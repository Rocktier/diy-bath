# Agent 交接文档（HANDOFF）

> **更新日期**：2026-12-24  
> **当前阶段**：✅ **阶段 62–63（Tauri v2 / Capacitor 发行底座 + 离线 Ed25519 License）已落地并通过 13/13 单测与浏览器验收**（commit `fff89e9` / `9f20eed`，已推送）；生产支付、签名公证与原生桥接待接棒
> **上线前必读**：第 5 节「交付交代与风险清单」  
> **战略目标**：国内 SaaS（卫浴门店/源头厂订阅制）+ 国外买断制（macOS/Windows/iPad 独立软件），一套内核打穿 5 端。

---

## 1. 快速启动与验证命令

```bash
# 1. 运行核心内核单元测试（13/13 通过）
node --test web/tests/core.test.js

# 2. 启动本地零外网开发服务（默认 http://127.0.0.1:8765）
node web/_serve.js
```

---

## 2. 最新模块化架构地图（零构建原生 ES Modules）

```text
web/
├── index.html                  # 极简语义入口 + importmap 本地 Three.js r160
├── share.html                  # 只读 3D 分享页（/api/shares/:id 与 ?d= 离线）
├── styles/studio.css           # 亮/暗双主题、毛玻璃浮岛、iPad 自适应、账号与水印
├── src/
│   ├── app.js                  # 总控引擎（状态、历史栈、拖拽/Gizmo、三标签检查器、导出）
│   ├── share.js                # 只读分享页渲染入口
│   ├── core/                   # 纯函数业务逻辑（零 DOM / 零 Three.js，100% Node 可测）
│   │   ├── units.js / schema.js / metrics.js / validate.js / bom.js / dxf.js
│   │   ├── state.js            # 方案规范化单一入口（设计器与分享页共用）
│   │   ├── entitlement.js      # 三档权益与水印
│   │   ├── quote-template.js   # 三套报价/提案单模板
│   │   ├── edition.js          # cn_saas / global_pro 发行版识别
│   │   └── license.js          # WebCrypto Ed25519 离线 License 验签
│   ├── cloud/client.js         # 同源 /api 客户端 + 断网退化
│   ├── render/                 # studio / materials / geometry / dimensions
│   ├── ui/                     # icons / sheet / account
│   └── tools/license.mjs       # keygen / sign（私钥不入库）
├── _serve.js                   # 零依赖静态服务器 + 本地 SaaS API
├── tests/core.test.js          # Node 原生单元测试套件（13/13）
├── vendor/                     # 本地化 Three.js r160（零外网 CDN）
└── assets/textures/            # 52 张 512px 本地 PBR 贴图
desktop/                        # Tauri v2 壳（EDITION / LICENSE_PUB 注入）
capacitor.config.json, mobile/  # Capacitor iPad/Android 壳配置与说明
```

---

## 3. 架构铁律（后续开发不可破坏）

1. **零外网可独立运行**：核心逻辑与渲染不得依赖任何外部 CDN；海外买断端必须在完全断网环境下 100% 可用。
2. **单一数据源**：任何新增尺寸、结构或五金参数必须先更新 `core/schema.js` 与 `core/metrics.js`，再由 `geometry.js`、`validate.js`、`dimensions.js`、`bom.js`、`dxf.js` 共同读取，并补充 `tests/core.test.js` 用例。
3. **绝对零第三方商标**：禁止在预设库、代码或导出物中重新引入 Kohler / TOTO / Roca 等第三方卫浴品牌名。
4. **双语与三制单位同步**：新增参数/BOM 项须同时覆盖 `zh`/`en` 与 `mm`/`in`/`frac`（避免英文 PDF 漏出中文词）。

---

## 4. 商业化进度与接棒清单（阶段 61–63）

### 阶段 61 · 国内 SaaS 变现闭环 — ✅ 本地开发版完成
- 已落地（commit 见 progress.md 阶段 61）：
  - `core/entitlement.js` 三档权益（体验版带水印 / 导购版 ¥599 去水印+分享+全导出 / 门店版 ¥1,980 云同步+报价模板+成本），`core/quote-template.js` 三套模板，`core/state.js` 单一规范化入口。
  - `cloud/client.js` 同源 `/api` 客户端 + 断网退化；`_serve.js` 零依赖本地 API（mock 登录、订阅、云同步、分享），数据落 `web/.data/`（gitignore）。
  - 顶栏账号菜单、水印（提案单 / 长图 / PNG）、导出门禁、只读分享页 `share.html`（`/api/shares/:id` 与 `?d=` 离线两种）。
  - `sw.js` 排除 `/api/`，避免 Service Worker 缓存云端响应；默认展示方案在启动时写入当前方案，云同步不再上传空文档。
- 验收：`node --test web/tests/core.test.js` 11/11；真实浏览器验证 0 控制台错误，云同步 1 方案/2 组件，体验版水印、导购版门禁、门店版模板、在线/离线分享页均通过。
- **生产接棒（必须）**：把 mock 登录换成微信扫码 + 后端签名 token，把 `.data/store.json` 换成 Cloudflare Workers/D1 或轻量云 + Postgres，接支付回调与订阅到期校验；水印/权益必须服务端二次校验，前端门禁仅作体验。

### 阶段 62 · 国外买断制桌面发行（Tauri v2）— 进行中
- 在 `desktop/` 引入 **Tauri v2**（复用 `web/` 产物，包体 < 15MB，替代 Electron）；`macos/`、`windows/` 为平台说明指针。
- `EDITION=cn_saas | global_pro` 隔离：`core/edition.js` 读宿主注入的 `window.__VANITYLAB_EDITION__`（浏览器可用 `?edition=` 预览）。`global_pro` 隐藏云账号菜单、不发 `/api` 请求。
- **Ed25519 离线 License 已落地**：`core/license.js` 用 WebCrypto 验签/到期校验；`web/tools/license.mjs` 负责 keygen 与签发（私钥不入库）；账号菜单支持导入 License。支付与公钥注入由宿主完成。
- 待接棒：Lemon Squeezy / Paddle 支付回调、公钥注入构建脚本、macOS Developer ID 签名与 Notarization、商店材料。

### 阶段 63 · iPad 门店谈单版（Capacitor）— 进行中
- 在 `ios/`、`android/` 封装 Capacitor 壳（`capacitor.config.json` / `mobile/README.md`），针对 iPad 横屏 + Apple Pencil 优化双指缩放、手势防误触与离线相册直存高定提案长图。

### 鸿蒙端 — 主线跳过
- 由专门的鸿蒙 Agent 接手；交接文档：`C:\Users\Dang\Desktop\VanityLab-鸿蒙交接.md`（仅关键文件指针与铁律）。

---

## 5. 交付交代与风险清单（上线前必读，2026-12-24）

### 5.1 战略路线变化（需确认）
- 最早定为「纯画图工具、不做报价/计价、无后端、A 先 B 缓」。
- Gemini 阶段 60 已引入动态报价并改为「国内 SaaS + 国外买断」双轨；本轮用户确认接棒阶段 61 国内 SaaS，后续按 62–63 继续。
- 当前仓库已按新路线落地；若要退回纯画图定位，需明确回退范围。

### 5.2 可运行 ≠ 可上线
- **可运行**：`node web/_serve.js` 本地全功能；`node --test web/tests/core.test.js` 13/13、`node --test web/tests/api.test.js` 3/3；Chrome 0 控制台错误。
- **已完成服务端硬化（2026-12-27，`web/_serve.js`）**：
  - 服务端权益二次校验：直接 `require('./src/core/entitlement.js')` 共用单一口径，`/api/projects` 需 `cloud`、`/api/shares` 需 `share`，新增 `/api/entitlement` 与 403 `ENTITLEMENT` 错误码。
  - 会话 Token 带 7 天 `expiresAt`，过期即失效。
  - 只读分享链接带 TTL（默认 72h、上限 30 天，过期 410）与 `DELETE /api/shares/:id` 撤销（仅 owner，撤销后 404）；`cloud/client.js` 增加 `entitlement()` / `revokeShare()` / `ttlHours`。
  - `_serve.js` 支持 `PORT` 与 `VANITYLAB_DATA_DIR` 环境变量，便于隔离测试。
- **仍不可上线（必须生产化）**：
  - 登录仍是 `/api/auth/mock` 演示 token，存储仍是 `web/.data/store.json`；无微信扫码 OAuth、无支付回调、无订阅到期续费校验。
  - 体验版水印仍由前端绘制，生产需服务端出图/签名水印二次保障；生产云需独立鉴权与限流。
  - 国内 SaaS 需 ICP 备案、软著、隐私政策与用户协议（见 `web/LEGAL.md`）。

### 5.3 桌面 / 移动壳现状
- `desktop/`（Tauri v2）与 `capacitor.config.json` / `mobile/` / `ios/` / `android/` 仅为脚手架、配置与说明：未执行 `cargo` / `npm install`，未编译，未生成图标与原生工程，未签名/公证，未真机验证。
- `desktop/src-tauri/build.rs` 注入 `EDITION` 与可选 `VANITYLAB_LICENSE_PUB`；未注入公钥时 `global_pro` 按体验版处理；Ed25519 私钥不入库，由宿主保管。
- `web/package.json` 仍保留 Electron 脚本，且 `main.js` 通过 `file://` 加载 ESM 会受限；桌面发行以 `desktop/` 为准。
- Node 运行单测会有 `MODULE_TYPELESS_PACKAGE_JSON` 警告（`_serve.js`/`main.js` 为 CommonJS，`src/` 为 ESM）；不影响功能，贸然加 `"type":"module"` 会破坏这两个脚本。

### 5.4 本轮顺带修复的既有缺陷
- `mat()` 误收材质对象导致 4 处贴图 404；抽屉视图缺柜体围框/盒体/导轨与对应 BOM；`sw.js` 缓存 `/api` 导致云同步读到空响应；首屏默认方案未写入 `projects` 导致上传空文档；`sheet.js` 变量 TDZ；账号菜单选择器作用域错误导致体验版水印未初始化。
- 这些属于既有问题，非新增需求，已一并修复并纳入单测/浏览器验收。

### 5.5 本地环境
- 测试私钥、hosts 临时解析、`web/.data/` 与本地测试服务器均已清理并恢复；仓库工作区干净。
- 浏览器 profile 的 `localStorage` 可能残留本地演示会话（门店版），换机或上线演示前清一次即可。
- 鸿蒙端未写任何代码；交接文档在桌面 `C:\Users\Dang\Desktop\VanityLab-鸿蒙交接.md`。

### 5.6 下一步优先级建议
1. 生产云后端 + 微信登录 + 服务端权益校验（61P）。
2. 支付回调 + License 公钥注入生产构建 + 签名公证（62 收尾）。
3. Capacitor 原生相册与 iPad 真机验证（63 收尾）。
