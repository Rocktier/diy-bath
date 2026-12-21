# Android 壳（Capacitor）

`npx cap add android` 后会在本目录生成 Android Studio / Gradle 工程。当前仓库 `android/` 里只有 `.gitkeep` 占位，**未生成原生工程**。

## 平台要点

- 打开方式：`npx cap open android`（或 Android Studio 打开 `android/`）；首次需 Gradle Sync，JDK 17 + Android SDK。
- `applicationId` 为 `com.vanitylab.studio`（来自 `capacitor.config.json` 的 `appId`）。`minSdkVersion` / `targetSdkVersion` 取 Capacitor v6 默认建议值，真机适配后再调整。
- 横屏：`android/app/src/main/AndroidManifest.xml` 的 activity 设 `android:screenOrientation="sensorLandscape"`（或 `landscape`），并加 `android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"`，避免旋转时 WebView 重建丢状态。
- 安全区：`capacitor.config.json` 的 `server.androidScheme = "https"`；viewport 加 `viewport-fit=cover`，UI 用 `env(safe-area-inset-*)` 适配刘海/挖孔与手势导航条。
- 手势：画布 `touch-action: none`，双指缩放由应用内实现；手写笔按 `pointerType === 'pen'` 与手指区分；详见 `../mobile/README.md`。
- 相册直存：需 `MediaStore` 写入权限 + 原生插件，**尚未实现**。
- 签名 / Google Play 上架：**未做**。
