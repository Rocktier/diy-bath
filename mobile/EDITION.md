# 发行版（EDITION）在移动端的约定

## 两个版

- `cn_saas`（国内门店云版）：可用云账号/微信登录、`/api` 云同步、订阅权益（体验版/导购版/门店版水印门禁）、只读分享链接（`share.html`）。移动端走此版需要联网；断网时云接口不可用，按 web 现状退化为 localStorage。
- `global_pro`（海外买断版 / Offline Pro）：**必须保持离线**。不得发起 `/api`、微信登录、云同步、在线分享等任何网络请求；产品解锁走**离线 License Key**（Ed25519 签名校验，已落地于 `web/src/core/license.js` + `web/tools/license.mjs`）。业务上靠 `web/src/core/edition.js` 的 `isOfflineEdition()` / `isCloudEdition()` 隔离云模块。

## Capacitor 不会把构建环境变量带进 Web 代码

`EDITION=cn_saas|global_pro` 是打包期的 shell 变量。`npx cap sync` 只是把静态 `web/` 拷进原生工程的 `public/`，**不会**把 `EDITION` 注入页面；WebView 里也没有 `process.env`（Capacitor 不跑 DefinePlugin）。

所以移动端**不要依赖运行时读不到环境变量**。Web 侧统一以运行时全局为准——`web/src/core/edition.js` 的 `detectEdition()` 读取顺序是：

1. `window.__VANITYLAB_EDITION__`（原生注入；必须在页面脚本执行前设置）
   同时注入 `window.__VANITYLAB_LICENSE_PUB__`（base64url Ed25519 公钥；未注入时 `global_pro` 按体验版处理）
2. `?edition=global_pro` 查询参数（浏览器开发预览用；**不是安全边界**）
3. 回退：`cn_saas`

## 原生注入约定

`global_pro` 包：在 WebView 加载 `web/` 之前注入

```js
window.__VANITYLAB_EDITION__ = 'global_pro';
```

- iOS：用 `WKUserScript(source: ..., injectionTime: .atDocumentStart, forMainFrameOnly: true)` 加到 `WKUserContentController`，再加载 `capacitor://localhost`。
- Android：在 `WebView` 加载 URL 之前用 `evaluateJavascript`（或 `addJavascriptInterface`）在 `atDocumentStart` 时机注入。
- `cn_saas` 包可不注入，让 web 走默认回退；也可显式注入 `'cn_saas'` 以防查询参数误改。
- 未经注入时默认 `cn_saas`，是安全回退（离线版必须显式注入）。

## 注意事项

- 同一份 `web/` 静态产物服务两个版，区分靠运行时注入，不要把 `global_pro` 硬编码进 bundle。
- `?edition=global_pro` 只用于开发预览：`global_pro` 的完整约束（去掉网络调用、离线授权）最终要由原生注入 + 离线 License gate 共同保证，不能只靠这个标记。
- 离线 License gate（WebCrypto Ed25519 验签 + 到期校验 + 菜单导入）已在 Web 侧落地（`web/src/core/license.js`、`web/tools/license.mjs`）；移动端仍需原生注入公钥并完成真机激活测试，未注入公钥时按体验版处理。
- 服务端权益校验属 `cn_saas` 生产接棒项（微信签名 token / 后端二次校验水印与权益），移动端不承载该信任根。
