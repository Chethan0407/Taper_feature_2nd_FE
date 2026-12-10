# Desktop app (Tauri)

The desktop app is this same Vue frontend in a native window (Tauri 2). The
backend stays on the server; the app calls it over HTTPS.

## One-time setup

- Rust: https://rustup.rs (`rustc --version` should work)
- Xcode Command Line Tools on macOS (`xcode-select --install`)

## Commands

| Command | What it does |
|---|---|
| `npm run desktop:dev` | Opens the app window on top of the Vite dev server (hot reload, uses the local `/api` proxy) |
| `npm run desktop:build` | Builds the installer for the current OS (`.dmg`/`.app` on macOS, `.msi`/`.exe` on Windows) |

Output: `src-tauri/target/release/bundle/`.

## Which backend it talks to

`npm run desktop:build` builds the web assets with `--mode desktop`, which reads
`.env.desktop` (`VITE_API_ORIGIN=https://tapeoutops.com`). Override for one build:

```bash
VITE_API_ORIGIN=http://localhost:8000 npm run desktop:build
```

Relative `/api/...` calls are pointed at that origin by
`src/utils/apiOriginShim.ts`; the web build leaves `VITE_API_ORIGIN` empty, so
the website is unchanged.

The backend must allow the app's origins in CORS: `tauri://localhost` (macOS/Linux)
and `http://tauri.localhost` (Windows). See `app/main.py` in the backend repo.

## Distributing

Unsigned builds work on the machine that built them. To hand the app to others
without OS warnings:

- macOS: sign and notarize with an Apple Developer ID ($99/year).
- Windows: sign with a code-signing certificate (otherwise SmartScreen warns).

Each OS builds its own installer; build the Windows one on Windows (or in CI).
