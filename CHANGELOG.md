# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-31

### Added

- **Color inversion commands:** Classic RGB inversion with brightness/contrast tuning and hue-preserving HSL lightness inversion (both with *create new version* and *replace link* variants).
- **Background removal commands:** Threshold-based black and white background removal with smooth edge feathering and automatic PNG conversion for JPEG inputs (both with *create new version* and *replace link* variants).
- **Format support:** Native HTML5 Canvas processing for `.png`, `.jpg`, `.jpeg`, and `.webp` with explicit `0.92` quality for lossy encoding and automatic output extension matching to the actual encoded MIME type (safe `.webp` → `.png` fallback on WebKit/iOS).
- **Editor integration:**
  - `editorCallback` commands supporting both Markdown notes and Canvas cards.
  - Link detection under the cursor without requiring manual text selection (plus enclosing link detection when a single word inside a link is selected or auto-selected on right-click).
  - Native **Darkify Image** editor context submenu (`editor-menu`) with flat fallback for Obsidian versions prior to 1.6.
  - Sequential batch processing for multi-link selections with per-source deduplication, progress notice for slow operations, and concurrency lock.
- **Robust link parsing & replacement:** Handles `#subpath` fragments, parentheses and spaces in filenames/folders, CommonMark angle-bracketed destinations (`<...>`), nested brackets in alt text, full Markdown URL encoding, relative path preservation, ambiguous wikilink protection, remote URL detection, and safe pre-captured offset-based replacement.
- **Non-destructive file naming:** Saves copies alongside the source using a collision-resistant `_dkf-vN` suffix with global numbering per base name, strict numeric parsing, case-insensitive collision checks, `normalizePath`, and retry handling on write collisions.
- **Mobile & project foundation:** Guaranteed Canvas buffer cleanup and `try/catch` error handling in `img.onload`, transparent pixel skipping to prevent scaling halos, modular TypeScript architecture, MIT license, EditorConfig, CI lint workflow, and draft release workflow with build provenance attestation.

[unreleased]: https://github.com/Remyex/darkify-image/compare/1.0.0...HEAD
[1.0.0]: https://github.com/Remyex/darkify-image/releases/tag/1.0.0
