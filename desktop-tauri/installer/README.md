# NSIS installer (Windows) (legacy)

This folder contains a legacy custom NSIS script.

The preferred flow now uses Tauri's built-in Windows bundler (NSIS) via `cargo tauri build`, driven by:

- `nextjs_pos/desktop-tauri/scripts/package-win.ps1`

## Prereqs

- NSIS installed (provides `makensis.exe`)
- Rust toolchain
- Node.js + npm

## Build the installer (preferred)

From the repo root (`d:/POS/furniture_shop`):

```powershell
./nextjs_pos/desktop-tauri/scripts/package-win.ps1
```

This will:

1) Build the Next.js app in `output: "standalone"` mode
2) Copy the minimal runtime into `nextjs_pos/desktop-tauri/package/win/nextapp`
3) Run `cargo tauri build` to generate an NSIS `*-setup.exe`
4) Copy the setup exe into `nextjs_pos/desktop-tauri/dist/`

## Notes

- If you want the installed app to be fully self-contained (no system Node required), drop a portable Node runtime at:
  - `nextjs_pos/desktop-tauri/package/win/node/node.exe`
  and it will be bundled and used automatically.
