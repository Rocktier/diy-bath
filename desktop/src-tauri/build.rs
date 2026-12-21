fn main() {
    // EDITION is set by desktop/scripts/build.mjs (defaults to cn_saas).
    // It is compiled into the binary and read with env!("VANITYLAB_EDITION")
    // in src/lib.rs, which injects it as a document-start script.
    let edition = std::env::var("EDITION").unwrap_or_else(|_| "cn_saas".to_string());
    match edition.as_str() {
        "cn_saas" | "global_pro" => {}
        other => panic!("unsupported EDITION={other:?}; expected cn_saas or global_pro"),
    }
    println!("cargo:rustc-env=VANITYLAB_EDITION={edition}");
    println!("cargo:rerun-if-env-changed=EDITION");

    // Optional base64url Ed25519 public key for the global_pro offline license
    // gate. Empty by default; web/src/core/license.js treats it as "no key".
    let license_pub = std::env::var("VANITYLAB_LICENSE_PUB").unwrap_or_default();
    println!("cargo:rustc-env=VANITYLAB_LICENSE_PUB={license_pub}");
    println!("cargo:rerun-if-env-changed=VANITYLAB_LICENSE_PUB");

    tauri_build::build()
}
