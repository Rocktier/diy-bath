# Icons

The app icon source is the existing SVG: `web/icon.svg` at the repository root
(from `desktop/`, that is `../web/icon.svg`). Generate every Tauri icon in one
step:

```sh
cd desktop
npm run icon
# equivalent: npx --no-install tauri icon ../web/icon.svg
```

`tauri icon` writes into this directory:

- `32x32.png`
- `128x128.png`
- `128x128@2x.png`
- `icon.png` (4096x4096, used for the ICNS/ICO conversion)
- `icon.icns` (macOS)
- `icon.ico` (Windows)
- `Square*.png` / `StoreLogo.png` (Windows Store, optional)

The first five entries in `bundle.icon` in `../tauri.conf.json` must exist or
`tauri build` fails. Generated PNG/ICNS/ICO files are intentionally not
committed; run `npm run icon` on each fresh checkout before bundling.

If you change `web/icon.svg`, rerun the command and rebuild.
