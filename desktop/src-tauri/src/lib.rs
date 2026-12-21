use tauri::{Manager, WebviewWindowBuilder};

/// Start the app and build the single main window at runtime.
///
/// Why the window is built here instead of by `tauri.conf.json`:
/// Tauri injects `initializationScript` when a webview is created, and it does
/// not expose a way to append one to a window that was auto-created from
/// config. `tauri.conf.json` therefore declares the main window with
/// `"create": false`; this code clones that config and calls
/// `WebviewWindowBuilder::from_config(..).initialization_script(..)`, which is
/// the documented Tauri v2 pattern for a dynamic document-start script.
///
/// `VANITYLAB_EDITION` is a compile-time env var emitted by `build.rs` from the
/// `EDITION` environment variable (`cn_saas` by default, `global_pro` when
/// built with `npm run build:global`). `VANITYLAB_LICENSE_PUB` is an optional
/// compile-time base64url Ed25519 public key consumed by the offline license
/// gate in the web app.
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let main_config = app.config().app.windows[0].clone();
            let edition = env!("VANITYLAB_EDITION");
            let license_pub = env!("VANITYLAB_LICENSE_PUB");

            // `{:?}` on a &str produces a valid, escaped JS string literal.
            let init_script = format!(
                "window.__VANITYLAB_EDITION__ = {:?}; window.__VANITYLAB_LICENSE_PUB__ = {:?};",
                edition, license_pub
            );

            WebviewWindowBuilder::from_config(app.handle(), &main_config)?
                .initialization_script(init_script)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running VanityLab Studio");
}
