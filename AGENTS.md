# Darkify Image — Obsidian community plugin

## Project overview

- Target: Obsidian Community Plugin (TypeScript → bundled JavaScript).
- Plugin ID: `darkify-image` (`Darkify Image`).
- Entry point: `src/main.ts` compiled to `main.js` and loaded by Obsidian.
- Required release artifacts: `main.js`, `manifest.json` (and optional `styles.css` if added later).
- Runtime dependencies: none (uses native HTML5 Canvas API, mobile-compatible).

## Environment & tooling

- Node.js: use current LTS (Node 20+ recommended).
- **Package manager: npm** (`package.json` and `package-lock.json`).
- **Bundler: esbuild** (`esbuild.config.mjs`).
- Types: `obsidian` type definitions.

### Install

```bash
npm install
```

### Dev (watch)

```bash
npm run dev
```

### Production build

```bash
npm run build
```

### Lint

```bash
npm run lint
```

- ESLint is configured with `eslint-plugin-obsidianmd`.
- Maintain **0 errors, 0 warnings** before every commit and release.
- A GitHub Action runs build and lint on Node 20, 22, and 24.

## File & folder conventions

- Source lives in `src/`. Keep `src/main.ts` focused on plugin lifecycle (`onload`, `onunload`, registering commands/settings).
- Split any file exceeding ~200–300 lines into cohesive modules.
- Formatting: UTF-8, `lf`, trailing newline, tabs (`tab_width = 4`), single quotes (`.editorconfig`).
- **Do not commit build artifacts**: never commit `node_modules/`, `main.js`, `*.map`, or `data.json`.
- If a hand-written `styles.css` is added without a CSS bundler, commit it to git (do not ignore it in `.gitignore`).

## Manifest & versioning rules

- `manifest.json`: keep `id` (`darkify-image`) stable after release; `author` is `Remyex`; `authorUrl` is `https://github.com/Remyex`.
- Keep `minAppVersion` at the lowest Obsidian version whose API the plugin actually uses.
- Bump versions with `npm version patch|minor|major` (uses `.npmrc` `tag-version-prefix=""` so tags have no leading `v`, and runs `version-bump.mjs` to update `manifest.json` and `versions.json`).
- Update `CHANGELOG.md` (Keep a Changelog 1.1.0 + SemVer 2.0.0) before every release.
- Release workflow creates a draft release with `main.js`, `manifest.json`, optional `styles.css`, and build provenance attestation.

## Coding conventions

- TypeScript with strict flags (`strict`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUncheckedIndexedAccess`).
- Prefer `async/await` and handle errors gracefully (especially file and mobile operations).
- Use Obsidian DOM helpers (`createEl`, `createDiv`, `createSpan`) instead of raw `document.createElement`.
- Always resolve links/paths relative to the target file (`sourcePath`).
- If settings are added, always deep-clone `DEFAULT_SETTINGS` on load (e.g. `structuredClone`) and validate/recover missing or corrupted fields.
- Register listeners/intervals with `this.registerEvent`, `this.registerDomEvent`, and `this.registerInterval` so unload/reload never leaks.
- Release temporary canvas buffers when done (`canvas.width = 0; canvas.height = 0`) to keep mobile memory usage low.

## Security, privacy & UX

- Operate 100% offline with zero telemetry, no remote code execution, and vault-only file access.
- Avoid Node/Electron APIs so `isDesktopOnly` stays `false`.
- UI copy (EN): sentence case, concise messages, **bold** for literal UI labels, "select" instead of "click", arrow paths like **Settings → Community plugins**.

## Git workflow

- Keep commits small and atomic using conventional prefixes (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`).
- Never push to GitHub without explicit confirmation.
- Never run `npm audit fix --force` blindly; verify with `npm run build && npm run lint` after any dependency change.

## References

- Obsidian sample plugin: https://github.com/obsidianmd/obsidian-sample-plugin
- API documentation: https://docs.obsidian.md
- Developer policies: https://docs.obsidian.md/Developer+policies
- Plugin guidelines: https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines
