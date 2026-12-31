import {
	App,
	Editor,
	EditorPosition,
	MarkdownFileInfo,
	MarkdownView,
	Notice,
	TFile,
	normalizePath,
} from 'obsidian';
import { getLinksFromEditor } from './editor';
import { processImage } from './imageProcessor';
import { ParsedLink, buildLink, isExternalUrl, resolveRebuiltPath } from './links';
import { findAvailableFileName, getCoreBaseName, isAlreadyExistsError } from './naming';
import { ImageAction, SUPPORTED_EXTENSIONS } from './types';

interface TargetItem {
	link: ParsedLink;
	file: TFile;
	startOffset: number;
	from: EditorPosition;
	to: EditorPosition;
}

interface PendingReplacement {
	link: ParsedLink;
	startOffset: number;
	from: EditorPosition;
	to: EditorPosition;
	newLink: string;
}

const PROGRESS_NOTICE_DELAY_MS = 300;
const MAX_SAVE_ATTEMPTS = 5;

export class ImageBatchProcessor {
	private isProcessing = false;

	constructor(private readonly app: App) {}

	async handleImageProcessing(
		editor: Editor,
		ctx: MarkdownView | MarkdownFileInfo,
		action: ImageAction,
		replaceLink = false,
	): Promise<void> {
		if (this.isProcessing) {
			new Notice('Already processing an image. Please wait.');
			return;
		}

		const { links, baseOffset, fromSelection } = getLinksFromEditor(editor);
		if (links.length === 0) {
			new Notice(
				fromSelection
					? 'No valid image link found in the selection.'
					: 'Place the cursor inside an image link or select it.',
			);
			return;
		}

		const sourceFile = ctx.file;
		const currentFilePath = sourceFile?.path || '';
		const { targets, skippedCount, lastSkipMessage } = this.collectTargets(
			editor,
			links,
			baseOffset,
			currentFilePath,
		);

		if (targets.length === 0) {
			new Notice(lastSkipMessage ?? 'No valid image link found in the selection.');
			return;
		}

		const processedFiles = new Map<string, TFile>();
		const replacements: PendingReplacement[] = [];
		let failedCount = 0;
		let lastErrorMessage: string | null = null;

		this.isProcessing = true;
		const progress: { notice: Notice | null } = { notice: null };
		const progressTimer = window.setTimeout(() => {
			const label =
				targets.length === 1
					? 'Processing image...'
					: `Processing ${targets.length} images...`;
			progress.notice = new Notice(label, 0);
		}, PROGRESS_NOTICE_DELAY_MS);

		try {
			for (const target of targets) {
				try {
					let createdFile = processedFiles.get(target.file.path);
					if (!createdFile) {
						const ext = target.file.extension.toLowerCase();
						const arrayBuffer = await this.app.vault.readBinary(target.file);
						const { buffer: processedBuffer, ext: actualExt } = await processImage(
							arrayBuffer,
							ext,
							action,
						);
						createdFile = await this.saveVersionedFile(
							target.file,
							actualExt,
							processedBuffer,
						);
						processedFiles.set(target.file.path, createdFile);
					}

					if (replaceLink) {
						const rebuiltTarget = resolveRebuiltPath(
							target.link.imagePath,
							createdFile.name,
							createdFile.path,
							(candidate) => {
								const resolved = this.app.metadataCache.getFirstLinkpathDest(
									candidate,
									currentFilePath,
								);
								return !resolved || resolved.path === createdFile.path;
							},
						);
						replacements.push({
							link: target.link,
							startOffset: target.startOffset,
							from: target.from,
							to: target.to,
							newLink: buildLink(target.link, rebuiltTarget),
						});
					}
				} catch (error: unknown) {
					failedCount++;
					lastErrorMessage = error instanceof Error ? error.message : String(error);
					console.error('Darkify Image error:', error);
				}
			}

			const skippedReplacements = replaceLink
				? this.applyReplacements(editor, sourceFile, replacements)
				: 0;

			this.showSummaryNotice(
				processedFiles,
				skippedCount,
				failedCount,
				skippedReplacements,
				lastErrorMessage,
			);
		} finally {
			window.clearTimeout(progressTimer);
			progress.notice?.hide();
			this.isProcessing = false;
		}
	}

	private collectTargets(
		editor: Editor,
		links: readonly ParsedLink[],
		baseOffset: number,
		currentFilePath: string,
	): { targets: TargetItem[]; skippedCount: number; lastSkipMessage: string | null } {
		const targets: TargetItem[] = [];
		let skippedCount = 0;
		let lastSkipMessage: string | null = null;

		for (const link of links) {
			if (isExternalUrl(link.imagePath)) {
				skippedCount++;
				lastSkipMessage =
					'Remote images are not supported. Only local vault images can be processed.';
				continue;
			}

			const file = this.app.metadataCache.getFirstLinkpathDest(link.imagePath, currentFilePath);
			if (!(file instanceof TFile)) {
				const msg = `File not found in vault: ${link.imagePath}`;
				if (link.isEmbed) {
					skippedCount++;
					lastSkipMessage = msg;
				} else {
					lastSkipMessage ??= msg;
				}
				continue;
			}

			const ext = file.extension.toLowerCase();
			if (!SUPPORTED_EXTENSIONS.has(ext)) {
				const msg = 'Unsupported format. Please use PNG, JPG, JPEG, or WebP.';
				if (link.isEmbed) {
					skippedCount++;
					lastSkipMessage = msg;
				} else {
					lastSkipMessage ??= msg;
				}
				continue;
			}

			const startOffset = baseOffset + link.start;
			targets.push({
				link,
				file,
				startOffset,
				from: editor.offsetToPos(startOffset),
				to: editor.offsetToPos(baseOffset + link.end),
			});
		}

		return { targets, skippedCount, lastSkipMessage };
	}

	private applyReplacements(
		editor: Editor,
		sourceFile: TFile | null,
		replacements: PendingReplacement[],
	): number {
		if (replacements.length === 0) return 0;

		const activeEditor =
			this.app.workspace.activeEditor ??
			this.app.workspace.getActiveViewOfType(MarkdownView);
		const sameContext =
			activeEditor?.editor === editor && activeEditor.file?.path === sourceFile?.path;
		replacements.sort((a, b) => b.startOffset - a.startOffset);

		let skippedReplacements = 0;
		for (const replacement of replacements) {
			if (
				!sameContext ||
				editor.getRange(replacement.from, replacement.to) !== replacement.link.raw
			) {
				skippedReplacements++;
				continue;
			}
			editor.replaceRange(replacement.newLink, replacement.from, replacement.to);
		}

		return skippedReplacements;
	}

	private showSummaryNotice(
		processedFiles: Map<string, TFile>,
		skippedCount: number,
		failedCount: number,
		skippedReplacements: number,
		lastErrorMessage: string | null,
	): void {
		const createdCount = processedFiles.size;
		if (createdCount === 0) {
			new Notice(`Error processing image: ${lastErrorMessage ?? 'Unknown error'}`);
			return;
		}

		const issueParts: string[] = [];
		if (skippedCount > 0) issueParts.push(`${skippedCount} skipped`);
		if (failedCount > 0) issueParts.push(`${failedCount} failed`);
		if (skippedReplacements > 0) {
			issueParts.push(
				`${skippedReplacements} link${skippedReplacements === 1 ? '' : 's'} not replaced because editor changed`,
			);
		}
		const suffix = issueParts.length > 0 ? ` (${issueParts.join(', ')})` : '';

		if (createdCount === 1) {
			const onlyFile = Array.from(processedFiles.values())[0];
			new Notice(`Image successfully processed: ${onlyFile?.name ?? ''}${suffix}`);
		} else {
			new Notice(`Processed ${createdCount} images${suffix}.`);
		}
	}

	private async saveVersionedFile(
		originalFile: TFile,
		targetExt: string,
		data: ArrayBuffer,
	): Promise<TFile> {
		const parent = originalFile.parent;
		const parentPath = parent && !parent.isRoot() ? `${parent.path}/` : '';
		const coreBaseName = getCoreBaseName(originalFile.basename);
		let nextVersion: number | undefined;

		for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS; attempt++) {
			const existingNames = parent ? parent.children.map((c) => c.name) : [];
			const { fileName, version } = findAvailableFileName(
				coreBaseName,
				targetExt,
				existingNames,
				nextVersion,
				(candidateName) => {
					const candidatePath = normalizePath(`${parentPath}${candidateName}`);
					return this.app.vault.getAbstractFileByPath(candidatePath) != null;
				},
			);
			const targetPath = normalizePath(`${parentPath}${fileName}`);

			try {
				return await this.app.vault.createBinary(targetPath, data);
			} catch (error: unknown) {
				if (!isAlreadyExistsError(error) || attempt === MAX_SAVE_ATTEMPTS - 1) {
					throw error;
				}
				nextVersion = version + 1;
			}
		}

		throw new Error('Could not find an available filename for the processed image.');
	}
}
