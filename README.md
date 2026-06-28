# markdown-mason-scripts

Curated, vetted script catalog for the [Obsidian Markdown Mason](https://github.com/MMoMM-org/obsidian-markdown-mason) plugin.

Markdown Mason fetches these scripts at a **build-time-pinned commit SHA** via
Obsidian's `requestUrl`, verifies each file against the `sha256:` checksum
declared in `index.json`, and only then materializes it into your vault. A moving
branch ref is never used — the plugin pins an exact, reviewed revision.

## Layout

Files are served as raw content at
`https://raw.githubusercontent.com/MMoMM-org/markdown-mason-scripts/<sha>/...`:

- `index.json` — the `CatalogIndex`: `schemaVersion`, `ref`, and a `scripts`
  record keyed by id. Each entry carries `id`, `version`, `checksum`
  (`sha256:<hex>` over the raw `.cjs` bytes), `path`, `name`, and `description`.
- `<id>.cjs` — one self-contained CommonJS envelope per script
  (`{ run, paste: { canHandle, priority } }`), no external dependencies.

## Integrity

Every `.cjs` is hashed (SHA-256 over the raw bytes) and the digest is recorded in
`index.json`. The plugin recomputes the hash after download and refuses to write
the file if it does not match. Do not edit a `.cjs` without regenerating its
checksum in `index.json`.

These artifacts are built from source in the plugin repository
(`catalog/` -> `npm run build:catalog`) and committed here verbatim.
