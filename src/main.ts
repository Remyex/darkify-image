// noinspection JSUnusedGlobalSymbols,JSIgnoredPromiseFromCall
import {Plugin, TFile, MarkdownView, MarkdownFileInfo, Editor, Menu, MenuItem, Notice, EditorPosition} from "obsidian";
import {ParsedLink, buildLink, extractLinks, isExternalUrl, resolveRebuiltPath} from "./links";

const SUPPORTED_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp"]);

type ImageAction =
    | "removeBackground"
    | "removeWhiteBackground"
    | "invertColors"
    | "invertColorsPreserveHue";

type MenuItemWithSubmenu = MenuItem & {
    setSubmenu?: () => Menu;
};

interface ActionDescriptor {
    action: ImageAction;
    label: string;
    replaceLink: boolean;
}

const CONTEXT_MENU_ACTIONS: ActionDescriptor[] = [
    {action: "invertColors", label: "Invert colors (replace link)", replaceLink: true},
    {action: "invertColorsPreserveHue", label: "Invert colors, preserve hue (replace link)", replaceLink: true},
    {action: "removeBackground", label: "Remove black background (replace link)", replaceLink: true},
    {action: "removeWhiteBackground", label: "Remove white background (replace link)", replaceLink: true},
    {action: "invertColors", label: "Invert colors (create new version)", replaceLink: false},
    {action: "invertColorsPreserveHue", label: "Invert colors, preserve hue (create new version)", replaceLink: false},
    {action: "removeBackground", label: "Remove black background (create new version)", replaceLink: false},
    {action: "removeWhiteBackground", label: "Remove white background (create new version)", replaceLink: false},
];

export default class EditPicture extends Plugin {
    private isProcessing = false;

    async onload(): Promise<void> {
        this.addCommand({
            id: "remove-image-background-new-version",
            name: "Remove black background (create new version)",
            editorCallback: (editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                void this.handleImageProcessing(editor, ctx, "removeBackground");
            }
        });

        this.addCommand({
            id: "remove-image-background-replace-link",
            name: "Remove black background (replace link)",
            editorCallback: (editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                void this.handleImageProcessing(editor, ctx, "removeBackground", true);
            }
        });

        this.addCommand({
            id: "remove-white-background-new-version",
            name: "Remove white background (create new version)",
            editorCallback: (editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                void this.handleImageProcessing(editor, ctx, "removeWhiteBackground");
            }
        });

        this.addCommand({
            id: "remove-white-background-replace-link",
            name: "Remove white background (replace link)",
            editorCallback: (editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                void this.handleImageProcessing(editor, ctx, "removeWhiteBackground", true);
            }
        });

        this.addCommand({
            id: "invert-image-colors-new-version",
            name: "Invert colors (create new version)",
            editorCallback: (editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                void this.handleImageProcessing(editor, ctx, "invertColors");
            }
        });

        this.addCommand({
            id: "invert-image-colors-replace-link",
            name: "Invert colors (replace link)",
            editorCallback: (editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                void this.handleImageProcessing(editor, ctx, "invertColors", true);
            }
        });

        this.addCommand({
            id: "invert-image-colors-preserve-hue-new-version",
            name: "Invert colors, preserve hue (create new version)",
            editorCallback: (editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                void this.handleImageProcessing(editor, ctx, "invertColorsPreserveHue");
            }
        });

        this.addCommand({
            id: "invert-image-colors-preserve-hue-replace-link",
            name: "Invert colors, preserve hue (replace link)",
            editorCallback: (editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                void this.handleImageProcessing(editor, ctx, "invertColorsPreserveHue", true);
            }
        });

        this.registerEvent(
            this.app.workspace.on("editor-menu", (menu: Menu, editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                this.registerEditorContextMenu(menu, editor, ctx);
            })
        );
    }

    getLinksFromEditor(editor: Editor): {
        links: ParsedLink[];
        baseOffset: number;
        fromSelection: boolean;
    } {
        const selection = editor.getSelection();
        if (selection) {
            return {
                links: extractLinks(selection),
                baseOffset: editor.posToOffset(editor.getCursor("from")),
                fromSelection: true,
            };
        }

        const cursor = editor.getCursor();
        const lineText = editor.getLine(cursor.line);
        const lineLinks = extractLinks(lineText);
        const linkAtCursor = lineLinks.find(
            (link) => link.start <= cursor.ch && cursor.ch <= link.end
        );

        if (!linkAtCursor) {
            return {links: [], baseOffset: 0, fromSelection: false};
        }

        return {
            links: [linkAtCursor],
            baseOffset: editor.posToOffset({line: cursor.line, ch: 0}),
            fromSelection: false,
        };
    }

    hasSupportedLocalImage(editor: Editor, sourcePath: string): boolean {
        const {links} = this.getLinksFromEditor(editor);
        return links.some((link) => {
            if (isExternalUrl(link.imagePath)) return false;
            const file = this.app.metadataCache.getFirstLinkpathDest(link.imagePath, sourcePath);
            return file instanceof TFile && SUPPORTED_EXTENSIONS.has(file.extension.toLowerCase());
        });
    }

    registerEditorContextMenu(
        menu: Menu,
        editor: Editor,
        ctx: MarkdownView | MarkdownFileInfo
    ): void {
        const sourcePath = ctx.file?.path || "";
        if (!this.hasSupportedLocalImage(editor, sourcePath)) {
            return;
        }

        menu.addItem((item) => {
            const submenuItem = item as MenuItemWithSubmenu;
            if (typeof submenuItem.setSubmenu === "function") {
                item.setTitle("Darkify Image").setIcon("contrast").setSection("action");
                const submenu = submenuItem.setSubmenu();
                CONTEXT_MENU_ACTIONS.forEach((entry, index) => {
                    if (index === 4) submenu.addSeparator();
                    submenu.addItem((subItem) => {
                        subItem.setTitle(entry.label).onClick(() => {
                            void this.handleImageProcessing(editor, ctx, entry.action, entry.replaceLink);
                        });
                    });
                });
                return;
            }

            // Fallback for Obsidian versions prior to 1.6 without submenu support
            item.setTitle("Darkify Image").setIsLabel(true).setSection("action");
            for (const entry of CONTEXT_MENU_ACTIONS) {
                menu.addItem((fallbackItem) => {
                    fallbackItem
                        .setTitle(entry.label)
                        .setSection("action")
                        .onClick(() => {
                            void this.handleImageProcessing(editor, ctx, entry.action, entry.replaceLink);
                        });
                });
            }
        });
    }

    async handleImageProcessing(
        editor: Editor,
        ctx: MarkdownView | MarkdownFileInfo,
        action: ImageAction,
        replaceLink = false
    ): Promise<void> {
        if (this.isProcessing) {
            new Notice("Already processing an image. Please wait.");
            return;
        }

        const {links, baseOffset, fromSelection} = this.getLinksFromEditor(editor);
        if (links.length === 0) {
            new Notice(
                fromSelection
                    ? "No valid image link found in the selection."
                    : "Place the cursor inside an image link or select it."
            );
            return;
        }

        const sourceFile = ctx.file;
        const currentFilePath = sourceFile?.path || "";

        interface TargetItem {
            link: ParsedLink;
            file: TFile;
            startOffset: number;
            from: EditorPosition;
            to: EditorPosition;
        }

        const targets: TargetItem[] = [];
        let skippedCount = 0;
        let lastSkipMessage: string | null = null;

        for (const link of links) {
            if (isExternalUrl(link.imagePath)) {
                skippedCount++;
                lastSkipMessage = "Remote images are not supported. Only local vault images can be processed.";
                continue;
            }

            const file = this.app.metadataCache.getFirstLinkpathDest(link.imagePath, currentFilePath);
            if (!(file instanceof TFile)) {
                if (link.isEmbed) {
                    skippedCount++;
                    lastSkipMessage = `File not found in vault: ${link.imagePath}`;
                } else {
                    lastSkipMessage ??= `File not found in vault: ${link.imagePath}`;
                }
                continue;
            }

            const ext = file.extension.toLowerCase();
            if (!SUPPORTED_EXTENSIONS.has(ext)) {
                if (link.isEmbed) {
                    skippedCount++;
                    lastSkipMessage = "Unsupported format. Please use PNG, JPG, JPEG, or WebP.";
                } else {
                    lastSkipMessage ??= "Unsupported format. Please use PNG, JPG, JPEG, or WebP.";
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

        if (targets.length === 0) {
            new Notice(lastSkipMessage ?? "No valid image link found in the selection.");
            return;
        }

        const processedFiles = new Map<string, TFile>();
        const replacements: Array<{
            link: ParsedLink;
            startOffset: number;
            from: EditorPosition;
            to: EditorPosition;
            newLink: string;
        }> = [];
        let failedCount = 0;
        let lastErrorMessage: string | null = null;

        this.isProcessing = true;
        const progress: {notice: Notice | null} = {notice: null};
        const progressTimer = window.setTimeout(() => {
            const label = targets.length === 1 ? "Processing image..." : `Processing ${targets.length} images...`;
            progress.notice = new Notice(label, 0);
        }, 300);

        try {
            for (const target of targets) {
                try {
                    let createdFile = processedFiles.get(target.file.path);
                    if (!createdFile) {
                        const ext = target.file.extension.toLowerCase();
                        const arrayBuffer = await this.app.vault.readBinary(target.file);
                        const {buffer: processedBuffer, ext: actualExt} = await this.processImageNative(arrayBuffer, ext, action);
                        const newFilePath = this.generateNewFilePath(target.file, actualExt);
                        createdFile = await this.app.vault.createBinary(newFilePath, processedBuffer);
                        processedFiles.set(target.file.path, createdFile);
                    }

                    if (replaceLink) {
                        const rebuiltTarget = resolveRebuiltPath(
                            target.link.imagePath,
                            createdFile.name,
                            createdFile.path,
                            (candidate) => {
                                const resolved = this.app.metadataCache.getFirstLinkpathDest(candidate, currentFilePath);
                                return !resolved || resolved.path === createdFile.path;
                            }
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
                    const message = error instanceof Error ? error.message : String(error);
                    lastErrorMessage = message;
                    console.error("EditPicture error:", error);
                }
            }

            let skippedReplacements = 0;
            if (replaceLink && replacements.length > 0) {
                const activeEditor = this.app.workspace.activeEditor ?? this.app.workspace.getActiveViewOfType(MarkdownView);
                const sameContext = activeEditor?.editor === editor && activeEditor.file?.path === sourceFile?.path;
                replacements.sort((a, b) => b.startOffset - a.startOffset);

                for (const replacement of replacements) {
                    if (!sameContext || editor.getRange(replacement.from, replacement.to) !== replacement.link.raw) {
                        skippedReplacements++;
                        continue;
                    }
                    editor.replaceRange(replacement.newLink, replacement.from, replacement.to);
                }
            }

            const createdCount = processedFiles.size;
            if (createdCount === 0) {
                new Notice(`Error processing image: ${lastErrorMessage ?? "Unknown error"}`);
                return;
            }

            const issueParts: string[] = [];
            if (skippedCount > 0) issueParts.push(`${skippedCount} skipped`);
            if (failedCount > 0) issueParts.push(`${failedCount} failed`);
            if (skippedReplacements > 0) issueParts.push(`${skippedReplacements} link${skippedReplacements === 1 ? "" : "s"} not replaced because editor changed`);
            const suffix = issueParts.length > 0 ? ` (${issueParts.join(", ")})` : "";

            if (createdCount === 1) {
                const onlyFile = Array.from(processedFiles.values())[0];
                new Notice(`Image successfully processed: ${onlyFile?.name ?? ""}${suffix}`);
            } else {
                new Notice(`Processed ${createdCount} images${suffix}.`);
            }
        } finally {
            window.clearTimeout(progressTimer);
            progress.notice?.hide();
            this.isProcessing = false;
        }
    }

    getMimeType(ext: string): string {
        if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
        if (ext === "webp") return "image/webp";
        return "image/png";
    }

    getExtensionFromMime(mimeType: string, originalExt: string): string {
        if (mimeType === "image/webp") return "webp";
        if (mimeType === "image/jpeg") return originalExt === "jpeg" ? "jpeg" : "jpg";
        return "png";
    }

    async processImageNative(
        arrayBuffer: ArrayBuffer,
        originalExt: string,
        action: ImageAction
    ): Promise<{buffer: ArrayBuffer; ext: string}> {
        const mimeType = this.getMimeType(originalExt);
        const blob = new Blob([arrayBuffer], {type: mimeType});
        const url = URL.createObjectURL(blob);

        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url);
                let canvas: HTMLCanvasElement | null = null;
                const releaseCanvas = () => {
                    if (canvas) {
                        canvas.width = 0;
                        canvas.height = 0;
                        canvas = null;
                    }
                };

                try {
                    const width = img.naturalWidth;
                    const height = img.naturalHeight;
                    if (width === 0 || height === 0) {
                        reject(new Error("Image has invalid dimensions"));
                        return;
                    }

                    canvas = createEl("canvas");
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext("2d", {willReadFrequently: true});

                    if (!ctx) {
                        releaseCanvas();
                        reject(new Error("Could not create canvas context"));
                        return;
                    }

                    ctx.drawImage(img, 0, 0);
                    const imageData = ctx.getImageData(0, 0, width, height);
                    const data = imageData.data;

                    if (action === "invertColors") {
                        for (let i = 0; i < data.length; i += 4) {
                            if ((data[i + 3] ?? 0) === 0) continue;

                            const r = data[i] ?? 0;
                            const g = data[i + 1] ?? 0;
                            const b = data[i + 2] ?? 0;

                            data[i] = 255 - r;
                            data[i + 1] = 255 - g;
                            data[i + 2] = 255 - b;

                            for (let c = 0; c < 3; c++) {
                                let val = data[i + c] ?? 0;
                                val -= 12.75;
                                val = (val - 128) * 1.3 + 128;
                                data[i + c] = Math.max(0, Math.min(255, val));
                            }
                        }
                    } else if (action === "invertColorsPreserveHue") {
                        for (let i = 0; i < data.length; i += 4) {
                            if ((data[i + 3] ?? 0) === 0) continue;

                            const r = (data[i] ?? 0) / 255;
                            const g = (data[i + 1] ?? 0) / 255;
                            const b = (data[i + 2] ?? 0) / 255;

                            const [h, s, l] = this.rgbToHsl(r, g, b);
                            let invertedL = 1 - l;
                            invertedL -= 0.05;
                            invertedL = (invertedL - 0.5) * 1.3 + 0.5;
                            invertedL = Math.max(0, Math.min(1, invertedL));

                            const [nr, ng, nb] = this.hslToRgb(h, s, invertedL);
                            data[i] = Math.round(nr * 255);
                            data[i + 1] = Math.round(ng * 255);
                            data[i + 2] = Math.round(nb * 255);
                        }
                    } else if (action === "removeBackground") {
                        this.removeSolidBackground(data, 0, 45, 110);
                    } else if (action === "removeWhiteBackground") {
                        this.removeSolidBackground(data, 255, 45, 110);
                    }

                    ctx.putImageData(imageData, 0, 0);
                    const needsAlpha = action === "removeBackground" || action === "removeWhiteBackground";
                    const supportsAlpha = originalExt === "png" || originalExt === "webp";
                    const targetMime = needsAlpha && !supportsAlpha ? "image/png" : mimeType;

                    const quality = targetMime === "image/png" ? undefined : 0.92;

                    canvas.toBlob((outBlob) => {
                        releaseCanvas();
                        if (!outBlob) {
                            reject(new Error("Failed to encode image"));
                            return;
                        }
                        const actualExt = this.getExtensionFromMime(outBlob.type, originalExt);
                        outBlob.arrayBuffer()
                            .then((buffer) => resolve({buffer, ext: actualExt}))
                            .catch(reject);
                    }, targetMime, quality);
                } catch (error: unknown) {
                    releaseCanvas();
                    reject(error instanceof Error ? error : new Error(String(error)));
                }
            };

            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error("Failed to load image for processing"));
            };
            img.src = url;
        });
    }

    removeSolidBackground(
        data: Uint8ClampedArray,
        targetChannelValue: 0 | 255,
        innerTolerance: number,
        outerTolerance: number
    ): void {
        const innerSq = innerTolerance * innerTolerance;
        const outerSq = outerTolerance * outerTolerance;
        const featherRange = outerTolerance - innerTolerance;

        for (let i = 0; i < data.length; i += 4) {
            const alpha = data[i + 3] ?? 0;
            if (alpha === 0) continue;

            const dr = (data[i] ?? 0) - targetChannelValue;
            const dg = (data[i + 1] ?? 0) - targetChannelValue;
            const db = (data[i + 2] ?? 0) - targetChannelValue;
            const distanceSq = dr * dr + dg * dg + db * db;

            if (distanceSq <= innerSq) {
                data[i + 3] = 0;
            } else if (distanceSq < outerSq && featherRange > 0) {
                const factor = (Math.sqrt(distanceSq) - innerTolerance) / featherRange;
                data[i + 3] = Math.round(alpha * factor);
            }
        }
    }

    rgbToHsl(r: number, g: number, b: number): [number, number, number] {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const l = (max + min) / 2;

        if (max === min) return [0, 0, l];

        const d = max - min;
        const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        let h = 0;

        if (max === r) {
            h = (g - b) / d + (g < b ? 6 : 0);
        } else if (max === g) {
            h = (b - r) / d + 2;
        } else {
            h = (r - g) / d + 4;
        }

        return [h / 6, s, l];
    }

    hslToRgb(h: number, s: number, l: number): [number, number, number] {
        if (s === 0) return [l, l, l];

        const hueToChannel = (p: number, q: number, t: number): number => {
            let wrapped = t;
            if (wrapped < 0) wrapped += 1;
            if (wrapped > 1) wrapped -= 1;
            if (wrapped < 1 / 6) return p + (q - p) * 6 * wrapped;
            if (wrapped < 1 / 2) return q;
            if (wrapped < 2 / 3) return p + (q - p) * (2 / 3 - wrapped) * 6;
            return p;
        };

        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        return [
            hueToChannel(p, q, h + 1 / 3),
            hueToChannel(p, q, h),
            hueToChannel(p, q, h - 1 / 3),
        ];
    }

    generateNewFilePath(originalFile: TFile, targetExt: string): string {
        const parent = originalFile.parent;
        const ext = `.${targetExt}`;
        let coreBaseName = originalFile.basename;
        const match = coreBaseName.match(/_ep-v(\d+)$/);

        if (match) {
            coreBaseName = coreBaseName.substring(0, coreBaseName.length - match[0].length);
        }

        let highestVersion = 0;
        const prefix = `${coreBaseName}_ep-v`;

        if (parent) {
            for (const child of parent.children) {
                if (child instanceof TFile && child.extension.toLowerCase() === targetExt) {
                    if (child.basename.startsWith(prefix)) {
                        const versionStr = child.basename.substring(prefix.length);
                        const versionNum = parseInt(versionStr, 10);
                        if (!isNaN(versionNum) && versionNum > highestVersion) {
                            highestVersion = versionNum;
                        }
                    }
                }
            }
        }

        let nextVersion = highestVersion + 1;
        const parentPath = parent && !parent.isRoot() ? `${parent.path}/` : "";
        let newFilePath = "";

        while (true) {
            newFilePath = `${parentPath}${coreBaseName}_ep-v${nextVersion}${ext}`;
            const fileExistsInVault = this.app.vault.getAbstractFileByPath(newFilePath) != null;
            const fileExistsInParent = parent?.children.some((c) => c.name === `${coreBaseName}_ep-v${nextVersion}${ext}`) ?? false;

            if (!fileExistsInVault && !fileExistsInParent) {
                break;
            }
            nextVersion++;
        }

        return newFilePath;
    }
}
