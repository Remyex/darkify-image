export const SUPPORTED_EXTENSIONS: ReadonlySet<string> = new Set([
	'png',
	'jpg',
	'jpeg',
	'webp',
]);

export type ImageAction =
	| 'removeBackground'
	| 'removeWhiteBackground'
	| 'invertColors'
	| 'invertColorsPreserveHue';

export interface ProcessedImage {
	buffer: ArrayBuffer;
	ext: string;
}

export interface CommandSpec {
	id: string;
	name: string;
	action: ImageAction;
	replaceLink: boolean;
}

export const COMMAND_SPECS: readonly CommandSpec[] = [
	{
		id: 'remove-image-background-new-version',
		name: 'Remove black background (create new version)',
		action: 'removeBackground',
		replaceLink: false,
	},
	{
		id: 'remove-image-background-replace-link',
		name: 'Remove black background (replace link)',
		action: 'removeBackground',
		replaceLink: true,
	},
	{
		id: 'remove-white-background-new-version',
		name: 'Remove white background (create new version)',
		action: 'removeWhiteBackground',
		replaceLink: false,
	},
	{
		id: 'remove-white-background-replace-link',
		name: 'Remove white background (replace link)',
		action: 'removeWhiteBackground',
		replaceLink: true,
	},
	{
		id: 'invert-image-colors-new-version',
		name: 'Invert colors (create new version)',
		action: 'invertColors',
		replaceLink: false,
	},
	{
		id: 'invert-image-colors-replace-link',
		name: 'Invert colors (replace link)',
		action: 'invertColors',
		replaceLink: true,
	},
	{
		id: 'invert-image-colors-preserve-hue-new-version',
		name: 'Invert colors, preserve hue (create new version)',
		action: 'invertColorsPreserveHue',
		replaceLink: false,
	},
	{
		id: 'invert-image-colors-preserve-hue-replace-link',
		name: 'Invert colors, preserve hue (replace link)',
		action: 'invertColorsPreserveHue',
		replaceLink: true,
	},
];

export const CONTEXT_MENU_SPECS: readonly CommandSpec[] = [
	...COMMAND_SPECS.filter((spec) => spec.replaceLink).sort((a, b) => {
		const order: Record<ImageAction, number> = {
			invertColors: 0,
			invertColorsPreserveHue: 1,
			removeBackground: 2,
			removeWhiteBackground: 3,
		};
		return order[a.action] - order[b.action];
	}),
	...COMMAND_SPECS.filter((spec) => !spec.replaceLink).sort((a, b) => {
		const order: Record<ImageAction, number> = {
			invertColors: 0,
			invertColorsPreserveHue: 1,
			removeBackground: 2,
			removeWhiteBackground: 3,
		};
		return order[a.action] - order[b.action];
	}),
];
