# Darkify Image

A lightweight, mobile-friendly Obsidian plugin that prepares images directly inside your notes — invert colors (classic RGB or hue-preserving) or remove black and white backgrounds without opening an external editor.

## Why use this?

Images with solid white backgrounds (such as math formulas, charts, or diagrams) can be visually jarring in Dark Mode, while dark-background images often look much cleaner once their black background is transparent. **Darkify Image** generates a processed copy next to your original file and can update your link in place — all locally inside Obsidian.

## Features

- **Classic RGB color inversion:** Inverts all color channels with brightness (`-0.05`) and contrast (`1.3`) tuning for crisp readability on black-and-white formulas, scans, and line art.
- **Hue-preserving color inversion:** Converts pixels to HSL, inverts only lightness with the same brightness and contrast tuning, and converts back — white becomes black and black becomes white while colored lines and legends (red, blue, green) keep their original hues.
- **Black and white background removal:** Threshold-based transparency with smooth edge feathering to avoid jagged halos around anti-aliased text and curves.
- **Transparent pixel preservation:** Fully transparent pixels (`alpha = 0`) are skipped during processing to prevent unwanted halos when images are scaled.
- **Smart format handling:**
  - Supports **`.png`**, **`.jpg`**, **`.jpeg`**, and **`.webp`**.
  - Removing a background from a JPEG automatically saves the result as **`.png`** to keep transparency.
  - Lossy formats (JPEG, WebP) encode at explicit `0.92` quality.
  - Output file extensions always match the actual encoded MIME type (if a platform such as older WebKit/iOS falls back from `image/webp` to `image/png`, the file is saved as **`.png`**).
- **Non-destructive versioning:** Originals are never overwritten. Outputs are saved in the same folder with a collision-resistant **`_dkf-vN`** suffix (for example `chart_dkf-v1.png`, `chart_dkf-v2.webp`) using global numbering per base name across extensions and case-insensitive collision checks.
- **Batch & cursor workflow:** Process a single link under your cursor, a partial word selection inside a link, or a multi-image selection processed sequentially to keep mobile memory usage low. Duplicate references to the same file create only one copy.
- **Rich link syntax support:** Works with wikilinks and Markdown links, preserving `#subpath` fragments (for example `#center`, `#invert`), dimensions (`|300`), titles, relative paths (`./`, `../`), CommonMark `<...>` destinations, spaces, parentheses, nested `[...]` in alt text, and full Markdown URL encoding. If a short wikilink would be ambiguous, it automatically falls back to the full vault path.
- **Safe link replacement:** Captures editor offsets before async image work and replaces links from end to start, preventing issues with duplicate links on the same line, `$` characters in filenames, or edits made while an image is processing.
- **Mobile compatible:** Built purely on the native HTML5 Canvas API with zero runtime dependencies, automatic Canvas buffer cleanup, and concurrency protection.

## How to use

You can run **Darkify Image** in any of three ways (in Markdown notes or Canvas cards):

1. **Cursor inside a link:** Place your cursor inside (or select a word inside) an image link such as `![[diagram.png]]` or `![alt](diagram.png)` and run a command from the Command Palette. When no text is selected and the cursor is outside any link, the plugin does not guess.
2. **Select one or more links:** Select a link or a block of text containing multiple image links to batch-process them all at once. Plain note links (such as `[see note](note.md)`) selected alongside images are skipped automatically.
3. **Editor context menu:** Open the context menu (right-click) on a supported local image link in the editor and select **Darkify Image**. On Obsidian `1.6+`, actions are grouped inside a submenu; older versions show flat menu items under a **Darkify Image** label.

> **Tip:** To choose between **replace link** and **create new version**:
> - **Replace link** saves the new file and updates your note link to point to it.
> - **Create new version** saves the new file next to the original without modifying your note.

## Commands

All 8 commands are available from the Command Palette (and can be assigned custom hotkeys in **Settings → Hotkeys**):

| Command | Action | Replaces link? |
|---|---|---|
| **Invert colors (replace link)** | Classic RGB inversion with contrast/brightness tuning | Yes |
| **Invert colors (create new version)** | Classic RGB inversion with contrast/brightness tuning | No |
| **Invert colors, preserve hue (replace link)** | HSL lightness inversion that keeps original hues | Yes |
| **Invert colors, preserve hue (create new version)** | HSL lightness inversion that keeps original hues | No |
| **Remove black background (replace link)** | Turns dark/black pixels transparent with edge feathering | Yes |
| **Remove black background (create new version)** | Turns dark/black pixels transparent with edge feathering | No |
| **Remove white background (replace link)** | Turns bright/white pixels transparent with edge feathering | Yes |
| **Remove white background (create new version)** | Turns bright/white pixels transparent with edge feathering | No |

### Which invert mode should I use?

- **Classic RGB inversion** works best for black-and-white formulas, scanned pages, and monochrome line drawings.
- **Preserve hue inversion** works best for colored charts, plots, diagrams, and legends where red, blue, or green lines must remain recognizable.

## Limitations

1. **Threshold-based background removal:** Background removal is not AI object detection. All pixels close to pure black or pure white become transparent, which works great for formulas, charts, and diagrams, but can create holes in dark shadows or bright highlights of photographs.
2. **Supported formats:** Only `.png`, `.jpg`, `.jpeg`, and `.webp` files are processed. Formats such as SVG, GIF, or BMP are ignored with a notice.
3. **Local vault files only:** Remote images (for example `https://...` or `data:` URLs) are not downloaded or processed.
4. **Output location:** Processed copies are always saved in the same folder as the original image.
5. **Editor links only:** Context menu actions apply to editor links (`editor-menu`), not directly to rendered `<img>` elements in Reading View.

## Compatibility

- **Obsidian:** `v1.1.0+` (desktop and mobile, iOS and Android).
- **Context submenu:** Native nested submenu requires Obsidian `v1.6+` (older versions automatically use a flat menu fallback).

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

- Operates **100% offline** with zero telemetry, analytics, network requests, or remote code execution.
- Reads and writes only image files and active editor notes inside your vault.

## Development

```bash
npm install
npm run dev    # watch mode with inline sourcemaps
npm run build  # type-check + production bundle (main.js)
npm run lint   # run ESLint (eslint-plugin-obsidianmd)
```

### Source structure

```text
src/
├── main.ts            # Plugin lifecycle, command and event registration
├── types.ts           # Supported formats, action types, command specs
├── links.ts           # Wikilink and Markdown link parser/builder
├── naming.ts          # Collision-resistant _dkf-vN versioning helpers
├── imageProcessor.ts  # Pixel transforms (RGB, HSL, feathering) and Canvas I/O
├── editor.ts          # Cursor/selection link lookup and context menu
└── processor.ts       # Batch orchestration, deduplication, safe replacement
```

## License

[MIT](LICENSE) — Copyright (C) 2026 Remyex.
