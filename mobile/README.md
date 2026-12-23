# Mobile shell — Capacitor（iPad 门店谈单版）

阶段 63：把 `web/` 产物包成 Capacitor 壳，面向 **iPad 横屏 + Apple Pencil** 的门店贴身谈单场景（双指缩放、手势防误触、离线保存高定提案长图）。

本目录只放**壳的配置与流程文档**。真正的原生工程由 `npx cap add` 生成；当前 `ios/`、`android/` 里只有 `.gitkeep` 占位，**尚未生成任何原生项目**，也**未执行**下面的安装命令。

## 0. 前置条件

- Node 18+（建议 LTS）；从仓库根目录执行以下命令。
- iOS：Xcode + CocoaPods。Android：Android Studio + JDK 17 + Android SDK。
- 无外网环境下请自备 npm 离线缓存/镜像；本节命令是给将来接棒者执行的，不是已完成的动作。
- `web/` 使用原生 ES Modules + importmap，必须经 HTTP(S)/`capacitor://` 加载，**不能 `file://`**。Capacitor 的 WKWebView / Android WebView 用 `capacitor://`（iOS）与 `https://localhost`（Android）加载 `webDir`，因此 ESM 正常可用。

## 1. 安装依赖并生成原生壳

```bash
npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap add ios
npx cap add android
npx cap sync
npx cap open ios          # 打开 ios/App/App.xcworkspace（Xcode）
# npx cap open android    # 或打开 android/（Android Studio）
```

说明：

- 仓库根目录已有 `capacitor.config.json`（`appId: com.vanitylab.studio`，`appName: VanityLab`，`webDir: web`），**不要再运行 `npx cap init`**，否则会覆盖现有配置。
- `npx cap sync` 把 `web/` 全量拷进原生工程的 `public/`（iOS/Android），后续每次改完 `web/` 都要重新 `npx cap sync`。
- 修改原生配置（Info.plist / AndroidManifest / 权限）不需要重新 sync；修改 `web/` 需要。
- 首开 iOS 工程：进入 `ios/App` 执行 `pod install`，再打开 `.xcworkspace`（不要开 `.xcodeproj`）。

## 2. iPad 横屏

- iOS：Xcode target → Deployment Info → Device Orientation，**只勾 Landscape Left / Right**，取消 Portrait；等价做法是 `ios/App/App/Info.plist` 里 `UISupportedInterfaceOrientations` 仅保留 `UIInterfaceOrientationLandscapeLeft/Right`。如需避免 Split View 改变画布尺寸，可加 `UIRequiresFullScreen = true`。
- Android：`android/app/src/main/AndroidManifest.xml` 的 activity 设 `android:screenOrientation="sensorLandscape"`（或 `landscape`），并加 `android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"`，防止旋转时 WebView 重建丢状态。
- iPad 外接键盘/分屏会触发 resize，渲染层需监听 resize 重新计算画布尺寸。

## 3. 安全区（Safe Area）

- `capacitor.config.json` 已设 `ios.contentInset = "always"`，让内容渲染到安全区下面，再由 CSS 自己留白。
- 需要在 `web/index.html` 的 viewport meta 上加 `viewport-fit=cover`（该文件由 web 侧维护，此处不改；接棒时同步给 web owner）。
- 顶栏、底部工具坞用 `padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);` 避开刘海、圆角与 Home Indicator。
- 3D 画布尽量占满可用区域，但把可点控件移出左右安全区，避免被 Pencil/手掌误触。

## 4. Apple Pencil 与手势防误触

- Pencil 在浏览器里是 `pointerType === 'pen'` 的 PointerEvent；手掌/手指是 `touch`。**只把 pen 当作绘制/选择输入**，有活跃 pen 指针时忽略 `touch` 指针（palm rejection）。
- 画布/舞台 CSS 设 `touch-action: none`，阻止浏览器抢走双指缩放与滚动；**双指缩放由应用内按两指距离实现**（不靠 `user-scalable=no`），这样 Pencil 单击不会被当成双击缩放。
- 对会破坏方案的操作（删除组件、清空等）加确认或长按，减少贴身谈单时的误触。
- 双指缩放与单指旋转/拖拽要区分：两指同时接触只走缩放，单指或 pen 走原有交互。
- WKWebView 默认支持原生 pinch；若与应用内缩放冲突，在 iOS 侧调整 WKWebView 手势识别器代理，让应用内缩放优先。

## 5. 离线保存高定提案长图

- Web 端已能**纯前端离线生成**提案长图（微信长图 / PNG），不依赖 `/api`；这是离线保存的基础。
- 目标交互：一键「保存到相册」，把生成图写入 iPad / Android 相册。
- 计划（尚未接线）：web 暴露 `window.VanityLabNative.saveImage(dataUrlOrBlob)` → 原生解码 → iOS 写 `PHPhotoLibrary`、Android 写 `MediaStore`，用 Capacitor 插件承载（分享可用 `@capacitor/share`，直存相册用社区 Photos 插件或自写原生插件），并补 `NSPhotoLibraryAddUsageDescription` / Android 存储权限。
- 插件接好前的兜底：触发浏览器下载 PNG；但 WKWebView 对下载的支持需真机验证，可能只是新开预览页。
- 注意：`/api/*` 在本机设备上不可达。走 `global_pro` 版必须完全离线（见 `EDITION.md`）；`cn_saas` 的云同步/分享在离线时退化为 localStorage。

## 6. 尚未实现（NOT implemented）

- **原生分享面板 / 相册直存插件接线**：未安装任何 native 插件，`window.VanityLabNative` 桥尚未实现。
- **真机测试**：未在 iPad / Android 设备验证横屏、Pencil、缩放、相册保存。
- **App Store / Google Play 提交**：签名、Provisioning、公证、截图、审核材料均未完成。
- **原生工程生成**：仅 `.gitkeep` 占位，未运行 `npx cap add` / `pod install` / Gradle 构建。
- **global_pro 原生公钥注入与真机激活**：Web 侧 Ed25519 验签已落地（`web/src/core/license.js`），但移动端尚未注入 `window.__VANITYLAB_LICENSE_PUB__`，也未做离线激活真机测试（见 `EDITION.md`）。
