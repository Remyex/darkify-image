import { Editor, MarkdownFileInfo, MarkdownView, Menu, Plugin } from 'obsidian';
import { registerEditorContextMenu } from './editor';
import { ImageBatchProcessor } from './processor';
import { COMMAND_SPECS } from './types';

export default class DarkifyImagePlugin extends Plugin {
	private processor!: ImageBatchProcessor;

	onload(): void {
		this.processor = new ImageBatchProcessor(this.app);

		for (const spec of COMMAND_SPECS) {
			this.addCommand({
				id: spec.id,
				name: spec.name,
				editorCallback: (editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
					void this.processor.handleImageProcessing(
						editor,
						ctx,
						spec.action,
						spec.replaceLink,
					);
				},
			});
		}

		this.registerEvent(
			this.app.workspace.on(
				'editor-menu',
				(menu: Menu, editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
					registerEditorContextMenu(
						this.app,
						menu,
						editor,
						ctx,
						(action, replaceLink) => {
							void this.processor.handleImageProcessing(
								editor,
								ctx,
								action,
								replaceLink,
							);
						},
					);
				},
			),
		);
	}
}
