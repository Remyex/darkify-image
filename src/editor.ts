import {
	App,
	Editor,
	MarkdownFileInfo,
	MarkdownView,
	Menu,
	MenuItem,
	TFile,
} from 'obsidian';
import { ParsedLink, extractLinks, isExternalUrl } from './links';
import { CONTEXT_MENU_SPECS, ImageAction, SUPPORTED_EXTENSIONS } from './types';

type MenuItemWithSubmenu = MenuItem & {
	setSubmenu?: () => Menu;
};

export interface EditorLinksResult {
	links: ParsedLink[];
	baseOffset: number;
	fromSelection: boolean;
}

export function getLinksFromEditor(editor: Editor): EditorLinksResult {
	const selection = editor.getSelection();
	if (selection) {
		const from = editor.getCursor('from');
		const to = editor.getCursor('to');
		const selectedLinks = extractLinks(selection);

		if (selectedLinks.length > 0) {
			return {
				links: selectedLinks,
				baseOffset: editor.posToOffset(from),
				fromSelection: true,
			};
		}

		// Obsidian may auto-select the word under the pointer on right-click.
		// If a single-line selection contains no complete link, check if it sits inside one.
		if (from.line === to.line) {
			const lineText = editor.getLine(from.line);
			const enclosingLink = extractLinks(lineText).find(
				(link) => link.start <= from.ch && to.ch <= link.end,
			);
			if (enclosingLink) {
				return {
					links: [enclosingLink],
					baseOffset: editor.posToOffset({ line: from.line, ch: 0 }),
					fromSelection: false,
				};
			}
		}

		return {
			links: [],
			baseOffset: editor.posToOffset(from),
			fromSelection: true,
		};
	}

	const cursor = editor.getCursor();
	const lineText = editor.getLine(cursor.line);
	const lineLinks = extractLinks(lineText);
	const linkAtCursor = lineLinks.find(
		(link) => link.start <= cursor.ch && cursor.ch <= link.end,
	);

	if (!linkAtCursor) {
		return { links: [], baseOffset: 0, fromSelection: false };
	}

	return {
		links: [linkAtCursor],
		baseOffset: editor.posToOffset({ line: cursor.line, ch: 0 }),
		fromSelection: false,
	};
}

export function hasSupportedLocalImage(
	app: App,
	editor: Editor,
	sourcePath: string,
): boolean {
	const { links } = getLinksFromEditor(editor);
	return links.some((link) => {
		if (isExternalUrl(link.imagePath)) return false;
		const file = app.metadataCache.getFirstLinkpathDest(link.imagePath, sourcePath);
		return file instanceof TFile && SUPPORTED_EXTENSIONS.has(file.extension.toLowerCase());
	});
}

export function registerEditorContextMenu(
	app: App,
	menu: Menu,
	editor: Editor,
	ctx: MarkdownView | MarkdownFileInfo,
	onRunAction: (action: ImageAction, replaceLink: boolean) => void,
): void {
	const sourcePath = ctx.file?.path || '';
	if (!hasSupportedLocalImage(app, editor, sourcePath)) {
		return;
	}

	menu.addItem((item) => {
		const submenuItem = item as MenuItemWithSubmenu;
		if (typeof submenuItem.setSubmenu === 'function') {
			item.setTitle('Darkify Image').setIcon('contrast').setSection('action');
			const submenu = submenuItem.setSubmenu();
			let addedSeparator = false;

			for (const spec of CONTEXT_MENU_SPECS) {
				if (!spec.replaceLink && !addedSeparator) {
					submenu.addSeparator();
					addedSeparator = true;
				}
				submenu.addItem((subItem) => {
					subItem.setTitle(spec.name).onClick(() => {
						onRunAction(spec.action, spec.replaceLink);
					});
				});
			}
			return;
		}

		// Fallback for Obsidian versions prior to 1.6 without submenu support
		item.setTitle('Darkify Image').setIsLabel(true).setSection('action');
		for (const spec of CONTEXT_MENU_SPECS) {
			menu.addItem((fallbackItem) => {
				fallbackItem
					.setTitle(spec.name)
					.setSection('action')
					.onClick(() => {
						onRunAction(spec.action, spec.replaceLink);
					});
			});
		}
	});
}
