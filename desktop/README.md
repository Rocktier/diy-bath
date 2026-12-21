# VanityLab Studio — desktop (Tauri v2)

Thin Tauri v2 shell that reuses the existing `web/` app. No web assets are
duplicated in git: `frontendDist` points at a staged `desktop/web/` created by
`scripts/build.mjs`, and `devUrl` points at the existing zero-dependency server
`web/_serve.js` on `http://127.0.0.1:8765`.

```
desktop/
  package.json              # scripts: dev, build, build:cn, build:global, icon
  scripts/build.mjs         # sets EDITION, stages ../web, runs `tauri dev|build`
  src-tauri/
    Cargo.toml              # tauri 2, product "VanityLab Studio", com.vanitylab.studio
    build.rs                # EDITION -> cargo:rustc-env=VANITYLAB_EDITION
    tauri.conf.json         # v2 config; window 1440x900, min 1024x700
    src/main.rs             # entry point -> lib::run()
    src/lib.rs              # builds main window with dynamic init script
    icons/README.md         # how to generate icons from ../web/icon.svg
```

## Prerequisites (one time, not done by this repo)

- Node 20+ and Rust 1.77.2+ (rustup).
- `cd desktop && npm install` — installs `@tauri-apps/cli` v2 and lets
  `scripts/build.mjs` find `node_modules/.bin/tauri` (no network at build time).
  Without it the script falls back to `npx --no-install tauri` and fails clearly.
- macOS: Xcode Command Line Tools. Windows: WebView2 Runtime (present on
  Windows 11) and MSVC Build Tools.
- Generate icons once: `npm run icon` (see `src-tauri/icons/README.md`).
  Bundling fails without the files listed in `tauri.conf.json`.

## Commands

Run from `desktop/`:

| Command | Effect |
| --- | --- |
| `npm run dev` | `EDITION=cn_saas`, starts `web/_serve.js`, opens `http://127.0.0.1:8765` |
| `npm run build` | same as `build:cn` |
| `npm run build:cn` | `EDITION=cn_saas` release bundle |
| `npm run build:global` | `EDITION=global_pro` release bundle |
| `npm run icon` | generates `src-tauri/icons/*` from `../web/icon.svg` |

`EDITION` can also be set manually, e.g. `EDITION=global_pro npm run build`.
`build.mjs` rejects any value other than `cn_saas` / `global_pro`.

Build natively on the target OS: `.dmg`/`.app` on macOS, `.msi`/`.exe` (NSIS)
on Windows. Cross-compiling signed bundles is out of scope.

## Edition matrix

| Edition | Intended market | Cloud / WeChat | Licensing | What the frontend should do |
| --- | --- | --- | --- | --- |
| `cn_saas` (default) | China SaaS | enabled (uses `/api` from `_serve.js` in dev; production backend is a TODO) | none at desktop level; web subscription entitlement applies | keep `cloud/client.js` active |
| `global_pro` | overseas one-time purchase | **disabled** — no API calls, local-only state | offline Ed25519 license gate (**not implemented yet**, see TODOs) | skip cloud client, require a valid license before export |

The window receives the edition as `window.__VANITYLAB_EDITION__` **before any
document script runs**. The web-side reader (`web/src/core/edition.js`) and
license verifier (`web/src/core/license.js`) are owned by the web worker; this
shell only supplies the globals. An optional base64url Ed25519 public key can
be injected as `window.__VANITYLAB_LICENSE_PUB__` by setting
`VANITYLAB_LICENSE_PUB` before the build; it is empty by default (the license
verifier then reports `no_license_or_key`). The edition is also available to
Rust as `env!("VANITYLAB_EDITION")`.

## How the edition is injected (compile-safe approach)

Tauri injects `initializationScript` at webview creation and offers no supported
way to append one to a window auto-created from `tauri.conf.json`. Therefore:

1. `build.rs` reads `EDITION`, validates it, and emits
   `cargo:rustc-env=VANITYLAB_EDITION=<edition>` plus `rerun-if-env-changed`.
   It also forwards the optional `VANITYLAB_LICENSE_PUB`.
2. `tauri.conf.json` declares the main window with `"create": false` (all size,
   title and a harmless static fallback `initializationScript` are still there).
   The static script only sets a default if the value is missing; it is not the
   authoritative value.
3. `src/lib.rs` `setup()` clones that window config and builds it with
   `WebviewWindowBuilder::from_config(app.handle(), &main_config)?
       .initialization_script(format!("window.__VANITYLAB_EDITION__ = {:?};",
                                      env!("VANITYLAB_EDITION")))
       .build()?;`

This is the pattern recommended by Tauri for a dynamic init script. Do **not**
switch the window back to `"create": true` without moving the injection into a
pre-navigation hook — calling `WebviewWindow::eval()` from `setup()` runs after
the document's module scripts and is too late for `web/src/app.js`.

## NOT implemented — concrete TODOs

- [ ] **Payment providers**: no Lemon Squeezy or Paddle account, API keys,
      product IDs, checkout URLs or webhook verification. Add them on the
      backend; never embed secrets in the Tauri binary. Map products to
      Indie $89 / Pro $199 (1 year of updates).
- [ ] **Offline license verification**: the web verifier exists, but there is
      no Ed25519 keypair, no issued license keys and no public key configured —
      the `VANITYLAB_LICENSE_PUB` injection is wired but unset by default.
      TODO: generate an Ed25519 keypair, keep the private key offline, ship only
      the public key via `VANITYLAB_LICENSE_PUB` in CI, define a signed payload
      (plan, seat, expiry, nonce), verify on activation and cache the result
      locally with tamper checks. Enforce the gate in `web/src/` for
      `global_pro`.
- [ ] **macOS Developer ID signing / Apple Notarization**: no signing identity,
      no `APPLE_SIGNING_IDENTITY`, no notarytool credentials, no hardened
      runtime entitlements. TODO: add a release workflow that signs the
      `.app`/`.dmg` with `Developer ID Application`, submits with
      `xcrun notarytool`, and staples the ticket; produce a Universal
      (x86_64 + aarch64) bundle.
- [ ] **Windows code signing**: no EV/OV certificate or `signCommand`. TODO:
      configure Tauri bundle signing and timestamping for the NSIS/WiX output.
- [ ] **Store submission**: no Product Hunt assets, no Mac App Store app
      record, no privacy policy URLs, no sandbox entitlements for MAS. TODO:
      prepare screenshots/copy, App Store Connect listing and MAS-specific
      build (sandbox + store signing differ from Developer ID).
- [ ] **Production SaaS backend**: `cn_saas` still relies on the mock API in
      `web/_serve.js`; replace with the production backend and server-side
      entitlement checks before release.

See `../HANDOFF.md` phase 62 for the originating requirement.
