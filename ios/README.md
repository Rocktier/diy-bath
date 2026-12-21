# iOS / iPadOS 壳（Capacitor）

`npx cap add ios` 后会在本目录生成 Xcode 工程 `ios/App/App.xcworkspace`。当前仓库 `ios/` 里只有 `.gitkeep` 占位，**未生成原生工程**。

## 平台要点

- 打开方式：`npx cap open ios`（或手动打开 `ios/App/App.xcworkspace`）。首次先 `cd ios/App && pod install`，务必开 `.xcworkspace` 而非 `.xcodeproj`。
- 部署目标：iPadOS 16+（与依赖对齐）；在 target → Signing & Capabilities 选 Team，Bundle Identifier 为 `com.vanitylab.studio`（与 `capacitor.config.json` 一致）。
- 横屏：Deployment Info → Device Orientation **只勾 Landscape Left / Right**；等价 `Info.plist` 中 `UISupportedInterfaceOrientations` 仅保留 `UIInterfaceOrientationLandscapeLeft/Right`。可选 `UIRequiresFullScreen = true` 避免分屏缩放画布。
- 安全区：`capacitor.config.json` 已设 `ios.contentInset = "always"`；`web/index.html` viewport 需加 `viewport-fit=cover`，UI 用 `env(safe-area-inset-*)` 留白（web 文件由 web owner 维护，此处不改）。
- Apple Pencil：按 `pointerType === 'pen'` 区分 Pencil 与手掌，画布 `touch-action: none`，双指缩放由应用内实现；详见 `../mobile/README.md`。
- 相册直存：需 `NSPhotoLibraryAddUsageDescription` 与原生插件，**尚未实现**。
- 签名 / 公证 / App Store 上架：**未做**。
