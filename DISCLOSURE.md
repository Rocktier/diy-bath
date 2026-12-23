# 交付交代与风险清单（2026-12-24）

## 1. 战略路线变化（需确认）
- 最早定为「纯画图工具、不做报价/计价、无后端、A 先 B 缓」。
- Gemini 阶段 60 已引入动态报价并改为「国内 SaaS + 国外买断」双轨；本轮你确认接棒阶段 61 国内 SaaS，后续按 62–63 继续。
- 当前仓库已按新路线落地；若要退回纯画图定位，需明确回退范围。

## 2. 可运行 ≠ 可上线
- **可运行**：`node web/_serve.js` 本地全功能；`node --test web/tests/core.test.js` 13/13；Chrome 0 控制台错误。
- **不可上线（必须生产化）**：
  - 登录是 `/api/auth/mock` 演示 token，存储是 `web/.data/store.json`；无微信扫码 OAuth、无支付回调、无订阅到期校验。
  - 前端权益门禁仅作体验，生产必须在服务端二次校验；体验版水印由前端绘制，可被绕过。
  - 只读分享链接当前无有效期、无访问权限与撤销机制，公网部署前必须补齐。
  - 国内 SaaS 需 ICP 备案、软著、隐私政策与用户协议（见 `web/LEGAL.md`）。

## 3. 桌面 / 移动壳现状
- `desktop/`（Tauri v2）与 `capacitor.config.json` / `mobile/` / `ios/` / `android/` 仅为脚手架、配置与说明：未执行 `cargo` / `npm install`，未编译，未生成图标与原生工程，未签名/公证，未真机验证。
- `desktop/src-tauri/build.rs` 注入 `EDITION` 与可选 `VANITYLAB_LICENSE_PUB`；未注入公钥时 `global_pro` 按体验版处理；Ed25519 私钥不入库，由宿主保管。
- `web/package.json` 仍保留 Electron 脚本，且 `main.js` 通过 `file://` 加载 ESM 会受限；桌面发行以 `desktop/` 为准。
- Node 运行单测会有 `MODULE_TYPELESS_PACKAGE_JSON` 警告（`_serve.js`/`main.js` 为 CommonJS，`src/` 为 ESM）；不影响功能，贸然加 `"type":"module"` 会破坏这两个脚本。

## 4. 本轮顺带修复的既有缺陷
- `mat()` 误收材质对象导致 4 处贴图 404；抽屉视图缺柜体围框/盒体/导轨与对应 BOM；`sw.js` 缓存 `/api` 导致云同步读到空响应；首屏默认方案未写入 `projects` 导致上传空文档；`sheet.js` 变量 TDZ；账号菜单选择器作用域错误导致体验版水印未初始化。
- 这些属于既有问题，非新增需求，已一并修复并纳入单测/浏览器验收。

## 5. 本地环境
- 测试私钥、hosts 临时解析、`web/.data/` 与本地测试服务器均已清理并恢复；仓库工作区干净。
- 浏览器 profile 的 `localStorage` 可能残留本地演示会话（门店版），换机或上线演示前清一次即可。
- 鸿蒙端未写任何代码；交接文档在桌面 `C:\Users\Dang\Desktop\VanityLab-鸿蒙交接.md`。

## 6. 下一步优先级建议
1. 生产云后端 + 微信登录 + 服务端权益校验（61P）。
2. 支付回调 + License 公钥注入生产构建 + 签名公证（62 收尾）。
3. Capacitor 原生相册与 iPad 真机验证（63 收尾）。
