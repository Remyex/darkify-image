import type { ImageAction, ProcessedImage } from './types';

const INVERT_BRIGHTNESS_OFFSET = 12.75;
const INVERT_CONTRAST_FACTOR = 1.3;
const BG_INNER_TOLERANCE = 45;
const BG_OUTER_TOLERANCE = 110;
const LOSSY_ENCODE_QUALITY = 0.92;

export function getMimeType(ext: string): string {
	if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
	if (ext === 'webp') return 'image/webp';
	return 'image/png';
}

export function getExtensionFromMime(mimeType: string, originalExt: string): string {
	if (mimeType === 'image/webp') return 'webp';
	if (mimeType === 'image/jpeg') return originalExt === 'jpeg' ? 'jpeg' : 'jpg';
	return 'png';
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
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

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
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

function adjustInvertedChannel(channel: number): number {
	let val = 255 - channel - INVERT_BRIGHTNESS_OFFSET;
	val = (val - 128) * INVERT_CONTRAST_FACTOR + 128;
	return Math.max(0, Math.min(255, val));
}

function applyInvertColorsRgb(data: Uint8ClampedArray): void {
	for (let i = 0; i < data.length; i += 4) {
		if ((data[i + 3] ?? 0) === 0) continue;

		data[i] = adjustInvertedChannel(data[i] ?? 0);
		data[i + 1] = adjustInvertedChannel(data[i + 1] ?? 0);
		data[i + 2] = adjustInvertedChannel(data[i + 2] ?? 0);
	}
}

function applyInvertColorsPreserveHue(data: Uint8ClampedArray): void {
	for (let i = 0; i < data.length; i += 4) {
		if ((data[i + 3] ?? 0) === 0) continue;

		const r = (data[i] ?? 0) / 255;
		const g = (data[i + 1] ?? 0) / 255;
		const b = (data[i + 2] ?? 0) / 255;

		const [h, s, l] = rgbToHsl(r, g, b);
		let invertedL = 1 - l - 0.05;
		invertedL = (invertedL - 0.5) * INVERT_CONTRAST_FACTOR + 0.5;
		invertedL = Math.max(0, Math.min(1, invertedL));

		const [nr, ng, nb] = hslToRgb(h, s, invertedL);
		data[i] = Math.round(nr * 255);
		data[i + 1] = Math.round(ng * 255);
		data[i + 2] = Math.round(nb * 255);
	}
}

function applyRemoveSolidBackground(
	data: Uint8ClampedArray,
	targetChannelValue: 0 | 255,
	innerTolerance: number,
	outerTolerance: number,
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

export function applyPixelTransform(data: Uint8ClampedArray, action: ImageAction): void {
	switch (action) {
		case 'invertColors':
			applyInvertColorsRgb(data);
			break;
		case 'invertColorsPreserveHue':
			applyInvertColorsPreserveHue(data);
			break;
		case 'removeBackground':
			applyRemoveSolidBackground(data, 0, BG_INNER_TOLERANCE, BG_OUTER_TOLERANCE);
			break;
		case 'removeWhiteBackground':
			applyRemoveSolidBackground(data, 255, BG_INNER_TOLERANCE, BG_OUTER_TOLERANCE);
			break;
	}
}

export async function processImage(
	arrayBuffer: ArrayBuffer,
	originalExt: string,
	action: ImageAction,
): Promise<ProcessedImage> {
	const mimeType = getMimeType(originalExt);
	const blob = new Blob([arrayBuffer], { type: mimeType });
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
					reject(new Error('Image has invalid dimensions'));
					return;
				}

				canvas = createEl('canvas');
				canvas.width = width;
				canvas.height = height;
				const ctx = canvas.getContext('2d', { willReadFrequently: true });

				if (!ctx) {
					releaseCanvas();
					reject(new Error('Could not create canvas context'));
					return;
				}

				ctx.drawImage(img, 0, 0);
				const imageData = ctx.getImageData(0, 0, width, height);
				applyPixelTransform(imageData.data, action);
				ctx.putImageData(imageData, 0, 0);

				const needsAlpha = action === 'removeBackground' || action === 'removeWhiteBackground';
				const supportsAlpha = originalExt === 'png' || originalExt === 'webp';
				const targetMime = needsAlpha && !supportsAlpha ? 'image/png' : mimeType;
				const quality = targetMime === 'image/png' ? undefined : LOSSY_ENCODE_QUALITY;

				canvas.toBlob(
					(outBlob) => {
						releaseCanvas();
						if (!outBlob) {
							reject(new Error('Failed to encode image'));
							return;
						}
						const actualExt = getExtensionFromMime(outBlob.type, originalExt);
						outBlob
							.arrayBuffer()
							.then((buffer) => resolve({ buffer, ext: actualExt }))
							.catch(reject);
					},
					targetMime,
					quality,
				);
			} catch (error: unknown) {
				releaseCanvas();
				reject(error instanceof Error ? error : new Error(String(error)));
			}
		};

		img.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error('Failed to load image for processing'));
		};
		img.src = url;
	});
}
