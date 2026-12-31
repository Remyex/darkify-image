# Darkify Image

A lightweight, mobile-friendly Obsidian plugin that prepares images directly inside your notes — invert colors (classic RGB or hue-preserving) or remove black and white backgrounds without opening an external editor.

## Why use this?

When taking notes in Dark Mode, images with solid white backgrounds (such as math formulas, charts, or diagrams) can be visually jarring. On the flip side, dark images often benefit from having their black backgrounds turned transparent so they blend seamlessly with your theme.

**Darkify Image** lets you select an image link in your note, generate a Dark Mode-friendly copy without touching the original file, and optionally replace the link in place.

## Features

- **Invert colors:** Inverts image colors with brightness and contrast adjustments for Dark Mode readability (available in both classic RGB mode and a hue-preserving mode for colored charts and diagrams).
- **Remove black or white backgrounds:** Turns dark or bright pixels transparent with smooth edge feathering.
- **Smart format conversion:** Because JPEG does not support transparency, removing a background automatically saves the result as `.png`. If a platform cannot encode `.webp`, it safely falls back to `.png` so the file extension always matches the encoded data.
- **Non-destructive workflow:** Original files are never overwritten. Each output is saved next to the source with an automatic version suffix (e.g. `image_dkf-v1.png`, `image_dkf-v2.jpg`).
- **Optional link replacement:** Create only the new image file, or automatically update the selected Markdown or wikilink.
- **Batch selection support:** Select one image link or a block of text containing multiple image links to process them all sequentially (duplicate references to the same file create only one copy).
- **Mobile compatible:** Built with the native HTML5 Canvas API and zero runtime dependencies (`isDesktopOnly: false`).

## Limitations

1. **Supported formats:** `.png`, `.jpg`, `.jpeg`, and `.webp`. Formats like SVG, GIF, or BMP are not supported and are ignored.
2. **Threshold-based background removal:** Background removal is threshold-based rather than AI object detection — all pixels close to pure black or pure white become transparent. This works well for formulas, charts, and diagrams, but can create holes in dark shadows or bright highlights of photographs.

## Commands

Place the cursor inside an image link (e.g. `![[image.png]]` or `![alt](image.png)`), select one or more image links, or right-click a link and choose **Darkify Image**. Available commands in the Command Palette:

- **Remove black background (create new version)** — makes black pixels transparent and saves a new file.
- **Remove black background (replace link)** — makes black pixels transparent, saves a new file, and replaces the selected link.
- **Remove white background (create new version)** — makes white pixels transparent and saves a new file.
- **Remove white background (replace link)** — makes white pixels transparent, saves a new file, and replaces the selected link.
- **Invert colors (create new version)** — inverts colors (RGB) and saves a new file.
- **Invert colors (replace link)** — inverts colors (RGB), saves a new file, and replaces the selected link.
- **Invert colors, preserve hue (create new version)** — inverts lightness while keeping original hues and saves a new file.
- **Invert colors, preserve hue (replace link)** — inverts lightness while keeping original hues, saves a new file, and replaces the selected link.

## Installation

### Option A — BRAT (recommended)

1. Install and enable **[BRAT](https://github.com/TfTHacker/obsidian42-brat)** from **Settings → Community plugins**.
2. Open **Settings → BRAT → Add Beta plugin**.
3. Enter `https://github.com/Remyex/darkify-image` and select **Add Plugin**.
4. Enable **Darkify Image** in **Settings → Community plugins**.

### Option B — Manual installation

1. Download `main.js` and `manifest.json` from the latest [GitHub Release](https://github.com/Remyex/darkify-image/releases) (or build them locally with `npm run build`).
2. Copy both files into `<vault>/.obsidian/plugins/darkify-image/`.
3. Reload Obsidian and enable **Darkify Image** in **Settings → Community plugins**.

## Privacy & Network

- Operates **100% locally** with no telemetry, analytics, network requests, or remote code execution.
- Reads and writes only image files and active notes inside your vault.

## Development

```bash
npm install
npm run dev    # watch mode with inline sourcemaps
npm run build  # type-check + production bundle (main.js)
npm run lint   # run ESLint (eslint-plugin-obsidianmd)
```

## License

[MIT](LICENSE) — Copyright (C) 2026 Remyex.
