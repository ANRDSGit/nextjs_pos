# Desktop (Rust + Tauri) wrapper

This wraps the existing Next.js POS (`nextjs_pos/`) into a local desktop app.

## Prereqs

- Node.js + npm installed (the POS app is still a Next.js server)
- Rust toolchain installed
- Tauri CLI installed:

```bash
cargo install tauri-cli
```

## Dev (desktop)

From `nextjs_pos/desktop-tauri/src-tauri`:

```bash
cargo tauri dev
```

By default it starts the Next.js app on `http://127.0.0.1:3210`.

### Environment variables

- `POS_PORT` (default `3210`)
- `POS_NEXT_DIR` (optional) absolute path to the Next.js app directory

Example:

```bash
set POS_PORT=4010
cargo tauri dev
```

## Build (desktop)

This wrapper runs `npm run start` (which requires a prior `npm run build`) for non-debug builds.

1) Build Next.js once (from `nextjs_pos/`):

```bash
npm install
npm run build
```

2) Build the desktop app (from `nextjs_pos/desktop-tauri/src-tauri`):

```bash
cargo tauri build
```

## Windows installer (NSIS)

Build the installer from the repo root:

```powershell
npm run build:desktop:nsis
```

This uses Tauri's built-in Windows bundler to generate an NSIS `*-setup.exe` under:

- `nextjs_pos/desktop-tauri/dist/`

Notes:
- The Next.js app is bundled as a standalone runtime into `src-tauri/resources/nextapp` during packaging.
- On first launch (release builds), the app extracts bundled runtime resources into a writable folder under `app_data_dir()/runtime` and runs from there.
- If you place a portable Node runtime at `nextjs_pos/desktop-tauri/package/win/node/node.exe`, it will be bundled and used (so the installed app does not depend on system Node).
- The installed desktop app is self-contained and does not require a repo checkout.
