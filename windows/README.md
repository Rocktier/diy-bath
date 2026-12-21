# Windows

The Windows desktop app is built with **Tauri v2**. See [`../desktop/README.md`](../desktop/README.md)
for layout, commands, edition matrix and the list of unfinished release work.

Quick start (from a shell in the repository root):

```bat
cd desktop
npm install
npm run icon
npm run build:cn      :: or: npm run build:global
```

Platform notes:

- Build on Windows with MSVC Build Tools; WebView2 Runtime is preinstalled on
  Windows 11. The app window is 1440x900 with a 1024x700 minimum.
- `EDITION=cn_saas` keeps cloud/WeChat paths; `EDITION=global_pro` is intended
  to be fully offline with an Ed25519 license gate (not enabled yet: no key
  is issued/configured).
- **Not done yet**: code signing certificate + timestamped signing of the
  NSIS/WiX installers, SmartScreen reputation, and store submission. Concrete
  TODOs are in `../desktop/README.md`.
- Outputs land in `desktop/src-tauri/target/release/bundle/` (`.exe`, `.msi`).
