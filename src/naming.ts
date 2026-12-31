export const VERSION_SUFFIX_MARKER = '_dkf-v';
const VERSION_SUFFIX_REGEX = /_dkf-v(\d+)$/i;
const STRICT_DIGITS_REGEX = /^\d+$/;

function getBaseName(fileName: string): string {
	const lastDot = fileName.lastIndexOf('.');
	if (lastDot <= 0) return fileName;
	return fileName.substring(0, lastDot);
}

export function getCoreBaseName(baseName: string): string {
	const match = baseName.match(VERSION_SUFFIX_REGEX);
	if (!match) return baseName;
	return baseName.substring(0, baseName.length - match[0].length);
}

export function computeNextVersion(coreBaseName: string, existingFileNames: readonly string[]): number {
	const prefixLower = `${coreBaseName}${VERSION_SUFFIX_MARKER}`.toLowerCase();
	let highestVersion = 0;

	for (const fileName of existingFileNames) {
		const baseLower = getBaseName(fileName).toLowerCase();
		if (!baseLower.startsWith(prefixLower)) continue;

		const versionStr = baseLower.substring(prefixLower.length);
		if (!STRICT_DIGITS_REGEX.test(versionStr)) continue;

		const versionNum = Number.parseInt(versionStr, 10);
		if (versionNum > highestVersion) {
			highestVersion = versionNum;
		}
	}

	return highestVersion + 1;
}

export function findAvailableFileName(
	coreBaseName: string,
	targetExt: string,
	existingFileNames: readonly string[],
	startVersion?: number,
	isPathTaken?: (fileName: string) => boolean,
): { fileName: string; version: number } {
	const existingLower = new Set(existingFileNames.map((name) => name.toLowerCase()));
	const ext = targetExt.startsWith('.') ? targetExt : `.${targetExt}`;
	let version = startVersion ?? computeNextVersion(coreBaseName, existingFileNames);

	while (true) {
		const fileName = `${coreBaseName}${VERSION_SUFFIX_MARKER}${version}${ext}`;
		const nameTaken = existingLower.has(fileName.toLowerCase());
		const pathTaken = isPathTaken ? isPathTaken(fileName) : false;

		if (!nameTaken && !pathTaken) {
			return { fileName, version };
		}
		version++;
	}
}

export function isAlreadyExistsError(error: unknown): boolean {
	if (!(error instanceof Error)) return false;
	return error.message.toLowerCase().includes('already exists');
}
