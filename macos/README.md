# macOS

The macOS desktop app is built with **Tauri v2**. See [`../desktop/README.md`](../desktop/README.md)
for layout, commands, edition matrix and the list of unfinished release work.

Quick start (from the repository root):

```sh
cd desktop
npm install            # one time
npm run icon           # generate src-tauri/icons from ../web/icon.svg
npm run build:cn       # or: npm run build:global
```

Platform notes:

- Build on macOS with Xcode Command Line Tools installed. Choose a Universal
  (x86_64 + aarch64) target for the `global_pro` release.
- `EDITION=cn_saas` keeps cloud/WeChat paths; `EDITION=global_pro` is intended
  to be fully offline with an Ed25519 license gate (not enabled yet: no key
  is issued/configured).
- **Not done yet**: Developer ID Application signing, hardened runtime
  entitlements, Apple Notarization (`xcrun notarytool`) + stapling, and Mac App
  Store submission. Concrete TODOs are in `../desktop/README.md`.
- Outputs land in `desktop/src-tauri/target/release/bundle/` (`.app`, `.dmg`).
