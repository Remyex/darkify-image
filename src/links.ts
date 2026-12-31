export interface ParsedLink {
	kind: 'markdown' | 'wiki';
	raw: string;
	start: number;
	end: number;
	isEmbed: boolean;
	imagePath: string;
	subpath: string;
	altText: string;
	trailing: string;
	angleBracketed: boolean;
}

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/g;
const EXTERNAL_URL_REGEX = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const MARKDOWN_TITLE_REGEX = /([ \t]+(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\((?:\\.|[^()\\])*\)))[ \t]*$/;

export function isExternalUrl(path: string): boolean {
	return EXTERNAL_URL_REGEX.test(path.trim());
}

export function encodeMarkdownPath(path: string): string {
	return path.replace(/[% #()[\]<>]/g, (ch) => {
		return `%${ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`;
	});
}

function stripZeroWidth(value: string): string {
	return value.replace(ZERO_WIDTH_REGEX, '').trim();
}

function splitSubpath(rawTarget: string): { path: string; subpath: string } {
	const cleaned = stripZeroWidth(rawTarget);
	const hashIndex = cleaned.indexOf('#');
	if (hashIndex === -1) {
		return { path: cleaned, subpath: '' };
	}
	return {
		path: cleaned.substring(0, hashIndex),
		subpath: cleaned.substring(hashIndex),
	};
}

function safeDecodeURIComponent(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

function parseWikiLinkAt(text: string, start: number): ParsedLink | null {
	let pos = start;
	const isEmbed = text[pos] === '!';
	if (isEmbed) pos++;

	if (text[pos] !== '[' || text[pos + 1] !== '[') {
		return null;
	}

	const contentStart = pos + 2;
	let closeIndex = -1;
	for (let i = contentStart; i < text.length - 1; i++) {
		const ch = text[i];
		if (ch === '\n' || ch === '\r') return null;
		if (ch === ']' && text[i + 1] === ']') {
			closeIndex = i;
			break;
		}
	}

	if (closeIndex === -1) return null;

	const inner = text.substring(contentStart, closeIndex);
	if (!inner.trim()) return null;

	const pipeIndex = inner.indexOf('|');
	const rawTarget = pipeIndex !== -1 ? inner.substring(0, pipeIndex) : inner;
	const trailing = pipeIndex !== -1 ? inner.substring(pipeIndex) : '';
	const { path: imagePath, subpath } = splitSubpath(rawTarget);
	if (!imagePath) return null;

	const end = closeIndex + 2;
	return {
		kind: 'wiki',
		raw: text.substring(start, end),
		start,
		end,
		isEmbed,
		imagePath,
		subpath,
		altText: '',
		trailing,
		angleBracketed: false,
	};
}

function parseMarkdownLinkAt(text: string, start: number): ParsedLink | null {
	let pos = start;
	const isEmbed = text[pos] === '!';
	if (isEmbed) pos++;

	if (text[pos] !== '[') return null;
	// Avoid matching inside a wikilink's opening `[[`
	if (text[pos + 1] === '[') return null;

	const altStart = pos + 1;
	let bracketDepth = 1;
	let altEnd = -1;

	for (let i = altStart; i < text.length; i++) {
		const ch = text[i];
		if (ch === '\n' || ch === '\r') return null;
		if (ch === '\\') {
			i++;
			continue;
		}
		if (ch === '[') {
			bracketDepth++;
		} else if (ch === ']') {
			bracketDepth--;
			if (bracketDepth === 0) {
				altEnd = i;
				break;
			}
		}
	}

	if (altEnd === -1 || text[altEnd + 1] !== '(') return null;

	const altText = text.substring(altStart, altEnd);
	const destOpen = altEnd + 1;
	let cursor = destOpen + 1;

	while (cursor < text.length && (text[cursor] === ' ' || text[cursor] === '\t')) {
		cursor++;
	}

	let rawTarget = '';
	let trailing = '';
	let angleBracketed = false;
	let closeParen = -1;

	if (text[cursor] === '<') {
		angleBracketed = true;
		const angleStart = cursor + 1;
		let angleEnd = -1;

		for (let i = angleStart; i < text.length; i++) {
			const ch = text[i];
			if (ch === '\n' || ch === '\r' || ch === '<') return null;
			if (ch === '\\') {
				i++;
				continue;
			}
			if (ch === '>') {
				angleEnd = i;
				break;
			}
		}

		if (angleEnd === -1) return null;

		rawTarget = text.substring(angleStart, angleEnd);
		let parenDepth = 1;
		for (let i = angleEnd + 1; i < text.length; i++) {
			const ch = text[i];
			if (ch === '\n' || ch === '\r') return null;
			if (ch === '\\') {
				i++;
				continue;
			}
			if (ch === '(') {
				parenDepth++;
			} else if (ch === ')') {
				parenDepth--;
				if (parenDepth === 0) {
					closeParen = i;
					break;
				}
			}
		}

		if (closeParen === -1) return null;
		trailing = text.substring(angleEnd + 1, closeParen);
	} else {
		let parenDepth = 1;
		for (let i = destOpen + 1; i < text.length; i++) {
			const ch = text[i];
			if (ch === '\n' || ch === '\r') return null;
			if (ch === '\\') {
				i++;
				continue;
			}
			if (ch === '(') {
				parenDepth++;
			} else if (ch === ')') {
				parenDepth--;
				if (parenDepth === 0) {
					closeParen = i;
					break;
				}
			}
		}

		if (closeParen === -1) return null;

		const insideParens = text.substring(destOpen + 1, closeParen);
		const titleMatch = insideParens.match(MARKDOWN_TITLE_REGEX);
		if (titleMatch && titleMatch.index !== undefined) {
			rawTarget = insideParens.substring(0, titleMatch.index);
			trailing = insideParens.substring(titleMatch.index);
		} else {
			rawTarget = insideParens;
		}
	}

	const { path: rawPath, subpath } = splitSubpath(rawTarget);
	const imagePath = safeDecodeURIComponent(rawPath);
	if (!imagePath) return null;

	const end = closeParen + 1;
	return {
		kind: 'markdown',
		raw: text.substring(start, end),
		start,
		end,
		isEmbed,
		imagePath,
		subpath,
		altText,
		trailing,
		angleBracketed,
	};
}

export function extractLinks(text: string): ParsedLink[] {
	const links: ParsedLink[] = [];
	let i = 0;

	while (i < text.length) {
		const ch = text[i];
		if (ch === '!' || ch === '[') {
			const parsed = parseWikiLinkAt(text, i) ?? parseMarkdownLinkAt(text, i);
			if (parsed) {
				links.push(parsed);
				i = parsed.end;
				continue;
			}
		}
		i++;
	}

	return links;
}

function getPathExtension(path: string): string {
	const lastSlash = path.lastIndexOf('/');
	const fileName = lastSlash !== -1 ? path.substring(lastSlash + 1) : path;
	const lastDot = fileName.lastIndexOf('.');
	if (lastDot <= 0) return '';
	return fileName.substring(lastDot + 1).toLowerCase();
}

export function pickTargetLink(
	links: ParsedLink[],
	supportedExtensions: ReadonlySet<string>,
): ParsedLink | null {
	if (links.length === 0) return null;

	const localSupported = links.find(
		(link) => !isExternalUrl(link.imagePath) && supportedExtensions.has(getPathExtension(link.imagePath)),
	);
	if (localSupported) return localSupported;

	const anyEmbed = links.find((link) => link.isEmbed);
	if (anyEmbed) return anyEmbed;

	return links[0] ?? null;
}

export function resolveRebuiltPath(
	originalImagePath: string,
	newFileName: string,
	newFilePath: string,
	isCandidateSafe: (candidate: string) => boolean,
): string {
	const lastSlash = originalImagePath.lastIndexOf('/');
	const candidate = lastSlash !== -1
		? `${originalImagePath.substring(0, lastSlash + 1)}${newFileName}`
		: newFileName;

	return isCandidateSafe(candidate) ? candidate : newFilePath;
}

export function buildLink(link: ParsedLink, targetPath: string): string {
	const excl = link.isEmbed ? '!' : '';

	if (link.kind === 'wiki') {
		return `${excl}[[${targetPath}${link.subpath}${link.trailing}]]`;
	}

	if (link.angleBracketed) {
		const safeTarget = targetPath.replace(/[<>]/g, (ch) =>
			`%${ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`,
		);
		return `${excl}[${link.altText}](<${safeTarget}${link.subpath}>${link.trailing})`;
	}

	return `${excl}[${link.altText}](${encodeMarkdownPath(targetPath)}${link.subpath}${link.trailing})`;
}
