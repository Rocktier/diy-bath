# Agent 交接文档（HANDOFF）

> **更新日期**：2026-12-29  
> **当前基线**：`c80cd08`（阶段 61P 服务端权益硬化）+ **阶段 64（`A1–A7` 全清零 + SketchUp 4 大招牌能力）**  
> **测试状态**：`core.test.js` **15/15**、`api.test.js` **3/3**；浏览器多轮实测 0 报错  
> **战略目标**：国内 SaaS（卫浴门店/源头厂订阅制）+ 国外买断制（macOS/Windows/iPad 独立软件），一套内核打穿多端。  
> **分工边界**：
> - **鸿蒙（HarmonyOS NEXT）**：**主线与本机均不做开发/构建**，仅保留指导性建议（见第 4 节），交由**专职鸿蒙 Agent** 执行。
> - **其他端（Web/SaaS、macOS/Windows、iOS/Android、GitHub CI）**：Phase A（`A1–A7`）已全部落地，下一步按第 5 节 Phase B → D 与第 6 节 `M1–M6` 推进。

---

## 1. 快速启动与校验命令

```bash
# 核心逻辑与服务端 API 单元测试（core 15/15，api 3/3）
node --test web/tests/core.test.js
node --test web/tests/api.test.js

# 启动本地零外网开发服务 + 阶段 61 Mock SaaS API（http://127.0.0.1:8765）
node web/_serve.js

# 预览海外离线买断版（隐藏国内云账户，不请求 /api）
# 浏览器打开 http://127.0.0.1:8765/?edition=global_pro
```

---

## 2. 架构铁律（不可破坏）

```text
web/
├── index.html                  # 极简语义入口 + importmap 本地 Three.js r160
├── share.html                  # 只读 3D 分享页（/api/shares/:id 与 ?d= 离线）
├── styles/studio.css           # 亮/暗双主题、毛玻璃浮岛、iPad 自适应、账号与水印
├── src/
│   ├── app.js                  # 总控引擎（状态、历史栈、拖拽/Gizmo、VCB、X-Ray、线稿）
│   ├── share.js                # 只读分享页渲染入口
│   ├── core/                   # 纯函数业务逻辑（零 DOM / 零 Three.js，100% Node 可测）
│   │   ├── units.js / schema.js / metrics.js / validate.js / bom.js / dxf.js / vcb.js
│   │   ├── state.js            # 方案规范化单一入口（设计器与分享页共用）
│   │   ├── entitlement.js      # 三档权益与水印
│   │   ├── quote-template.js   # 三套报价/提案单模板
│   │   ├── edition.js          # cn_saas / global_pro 发行版识别
│   │   └── license.js          # WebCrypto Ed25519 离线买断 License（永久可用 + updatesUntil）
│   ├── cloud/client.js         # 同源 /api 客户端 + 断网退化
│   ├── render/                 # studio / materials / geometry / dimensions
│   ├── ui/                     # icons / sheet / account
│   └── tools/license.mjs       # keygen / sign（私钥不入库）
├── _serve.js                   # 零依赖静态服务器 + 阶段 61P 服务端权益 API
├── tests/core.test.js          # 核心单测（15/15）
├── tests/api.test.js           # API 权益/TTL/撤销单测（3/3）
├── vendor/                     # 本地化 Three.js r160（零外网 CDN）
└── assets/textures/            # 52 张 512px 本地 PBR 贴图
desktop/                        # Tauri v2 壳（EDITION / LICENSE_PUB 注入）
scripts/                        # sync-web.mjs（dist-web 白名单）/ gen-icons.mjs
capacitor.config.json, mobile/  # Capacitor iPad/Android 壳配置与说明
.github/workflows/              # ci-core / build-desktop / build-mobile（不含鸿蒙）
```

1. **单一真源（`web/`）**：所有客户端（Web/PWA、macOS、Windows、iOS/iPadOS、Android、HarmonyOS）必须共享同一份 `web/` 运行时资产（`index.html`、`share.html`、`manifest.webmanifest`、`icon.svg`、`sw.js`、`styles/`、`src/`、`vendor/`、`assets/`）。
2. **数据口径统一**：任何尺寸/结构/五金改动，先改 `web/src/core/schema.js` 与 `web/src/core/metrics.js`，再同步消费到 `geometry.js`、`validate.js`、`dimensions.js`、`bom.js`、`dxf.js`，并补齐 `web/tests/core.test.js`。
3. **零外网零第三方商标**：运行期禁止引入任何外部 CDN；严禁重新引入 Kohler / TOTO / Roca 等第三方卫浴品牌商标名。
4. **双语三制同步**：新增文案、参数、BOM 项、报价项须同步覆盖 `zh`/`en` 与 `mm`/`in`/`frac`。
5. **版本构建走 GitHub**：本机 macOS 不安装 Rust/Cargo、Xcode/CocoaPods、Android SDK/Gradle、DevEco 等重型编译环境，打包与 CI 统一交给 GitHub Actions。

---

## 3. 远端工作审查结论（针对 `22d1997..9f20eed`）

### 3.1 做得好的部分（已验收）
- **单测全绿（13/13）**：新增 `entitlement`、`quote-template`、`edition`、`license`（WebCrypto Ed25519 验签/过期/篡改）、`sanitizeState` 单一入口均通过 Node 原生测试。
- **双轨发行隔离清晰**：`core/edition.js` 用 `cn_saas | global_pro` 做环境隔离，`desktop/src-tauri/src/lib.rs` 通过 `WebviewWindowBuilder::initialization_script` 动态注入编译期环境变量，符合 Tauri v2 官方推荐写法。
- **分享页复用渲染内核**：`web/share.html` + `web/src/share.js` 复用 `sanitizeState`、`studio.js` 与 `geometry.js`，并支持在线（`/api/shares/:id`）与离线（`?d=`）双模式。

### 3.2 发现的 7 项隐患与改进点（阶段 64 已全部清零）

| 编号 | 级别 | 状态 | 位置 | 问题描述 | 落地结果 |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **A1** | P0 | ✅ | `desktop/src-tauri/icons/` | 目录里只有 `README.md`，缺少主图标文件，`tauri build` 会失败。 | 已新增零依赖 `scripts/gen-icons.mjs` 并生成 512×512 `desktop/src-tauri/icons/icon.png`（CI 内由 `tauri icon` 派生全尺寸）。 |
| **A2** | P0 | ✅ | `desktop/scripts/build.mjs` & `capacitor.config.json` | 打包把整个 `web/` 拷入包体，混入 `_serve.js`、`tests/`、`tools/`。 | 已新增 `scripts/sync-web.mjs` 白名单输出 `dist-web/`，Tauri `frontendDist` 与 Capacitor `webDir` 均指向 `dist-web/`。 |
| **A3** | P0 | ✅ | 仓库根目录 | 尚无 `.github/workflows/` CI 工作流。 | 已补齐 `ci-core.yml`、`build-desktop.yml`、`build-mobile.yml`（按分工不含鸿蒙）。 |
| **A4** | P1 | ✅ | `web/src/core/license.js` | 海外买断版 `exp` 到期锁死，不符合永久可用承诺。 | 已升级为永久买断语义（`plan: 'indie' \| 'pro'`、`updatesUntil`、`canReceiveUpdate()`、`licensePlanLabel()`），兼容旧 `exp`。 |
| **A5** | P1 | ✅ | `web/_serve.js` | `POST /api/shares` 缺鉴权且静态防穿越缺 `path.sep`。 | 已补齐 `Bearer` 鉴权（`401`）、拒绝 `trial`（`403 upgrade_required`）、12 字节随机 ID 及 `path.sep` 边界。 |
| **A6** | P1 | ✅ | `desktop/src-tauri/tauri.conf.json` | `security.csp: null` 关闭了桌面端 CSP。 | 已收口为最小白名单 CSP（兼顾 `srcdoc` 提案单与 `canvas.toDataURL` 色块）。 |
| **A7** | P2 | ✅ | `capacitor.config.json` | `ios.contentInset: "always"` 易出白边，未设 iPad 桌面模式。 | 已改为 `contentInset: "never"`、`preferredContentMode: "desktop"`、`allowsLinkPreview: false` 等。 |

---

## 4. HarmonyOS NEXT 专职 Agent 指导性建议（主线不做，仅供交接）

> 本仓库主线与本机 macOS **不执行**鸿蒙环境安装、编译或真机调试。请专职鸿蒙 Agent 按以下原则独立实现，**严禁分叉修改 `web/` 业务逻辑**。

### 4.1 架构选型建议
- **推荐形态**：Stage 模型 + ArkTS + **ArkWeb（`Web` 组件）**，一套 `deviceTypes: ["phone", "tablet", "2in1"]` 同步覆盖鸿蒙手机、平板（门店谈单主力）与鸿蒙 PC。
- **共享方式**：只消费 `web/` 运行时白名单文件，同步至 `entry/src/main/resources/rawfile/web/`（建议将同步后的生成副本加入 `.gitignore`，避免双份代码漂移）。

### 4.2 必须提前避开的 4 个技术深坑
1. **ES Modules 与 `<script type="importmap">` 的 CORS 限制（头号深坑）**：
   - `rawfile://` 或 `file://` 下直接加载 `<script type="module">` 和 `importmap` 会被内核以 CORS 策略拦截导致白屏。
   - **推荐解法**：在 `Index.ets` 中加载虚拟域名 `https://vanitylab.local/index.html`，通过 `.onInterceptRequest()` 拦截同源请求，用 `resourceManager.getRawFileContentSync('web' + relPath)` 返回 `WebResourceResponse`，并**精准设置 MIME**（`.js`/`.mjs` → `application/javascript`、`.html` → `text/html`、`.css` → `text/css`、`.json`/`.webmanifest` → `application/json`、`.svg` → `image/svg+xml`、`.png` → `image/png`）。
   - **兜底解法**：若特定鸿蒙系统版本拦截 `importmap` 仍异常，可在构建流水线增加一步轻量打包（如 esbuild/Vite）将 `web/src/app.js` 压为单个经典 IIFE `bundle.js`，不改动 `web/` 源码。
2. **WebGL2 / 阴影 / `localStorage` 权限开关**：
   - 必须开启：`javaScriptAccess(true)`、`domStorageAccess(true)`、`databaseAccess(true)`、`fileAccess(true)`、`imageAccess(true)`，关闭 `zoomAccess(false)`（防止双指缩放把 UI 壳放大，让 Three.js `OrbitControls` 接管双指手势）。
3. **文件导出与微信分享桥接（JSBridge）**：
   - Web 端的 `<a download>`、`window.open('', '_blank')`、`window.print()` 在 ArkWeb 中行为受限。
   - 建议在 ArkTS 侧通过 `javaScriptProxy` 注册轻量桥接对象（如 `window.__VANITYLAB_NATIVE__`），仅暴露 3 个原子能力：`saveFile(name, base64, mime)`（保存 PNG/PDF/DXF/CSV 到图库或文件管理器）、`shareImage(base64)`（调起系统分享面板）、`printHtml(html)`（调起打印或导出 PDF）。
   - Web 侧采用渐进增强检测（无 `__VANITYLAB_NATIVE__` 时照常走浏览器逻辑）。
4. **安全区与横竖屏**：
   - 平板与 2in1 默认横屏；避免在 `onConfigurationUpdate` 旋转时重建 WebView 实例，防止 3D 上下文丢失；底部安全区使用 `expandSafeArea` 或 CSS `env(safe-area-inset-bottom)` 适配。

### 4.3 鸿蒙专职 Agent 验收清单
- 冷启动 3 秒内渲染出「极简悬空 900」含 IBL 高光与真凹盆，控制台零 `CORS` / `MIME` / `importmap` 报错。
- 单指旋转、双指缩放、点击尺寸胶囊弹起软键盘改尺寸、开门抽动画 60fps 流畅。
- 多方案保存重启后仍存在（`localStorage` 持久化正常）。
- 导出提案单 PNG 长图可写入系统相册并分享；无任何第三方品牌商标。
- 独立于 GitHub hosted runner（受华为 SDK 许可限制），请在预装 Command Line Tools（`hvigorw` / `ohpm` / API 12+）的环境或自托管 Runner 执行打包签名。
- 另注：Windows 侧曾留有鸿蒙交接指针 `C:\Users\Dang\Desktop\VanityLab-鸿蒙交接.md`（仅关键文件指针与铁律）。

---

## 5. 其他平台下一步详细方法论（含交付交代与风险清单）

### 5.0 交付交代与上线前必读风险（并自 `c80cd08`）
- **战略路线**：已由早期「纯画图无报价」转为「国内 SaaS + 国外买断」双轨；若需回退定位须明确范围。
- **已完成服务端硬化（阶段 61P，`web/_serve.js`）**：共用 `entitlement.js` 二次校验（`/api/projects` 需 `cloud`、`/api/shares` 需 `share`、新增 `/api/entitlement` 与 403 `ENTITLEMENT`）；Token 7 天 TTL；分享链接 TTL（默认 72h/上限 30 天，过期 410）+ `DELETE /api/shares/:id` 撤销（仅 owner，撤销后 404）；支持 `PORT` / `VANITYLAB_DATA_DIR`。
- **仍不可直接上线**：登录仍为 `/api/auth/mock`，存储为 `web/.data/store.json`，无微信 OAuth/支付回调/订阅续费校验；体验版水印仍由前端绘制（生产需服务端二次保障）；国内 SaaS 需 ICP 备案、软著、隐私政策与用户协议（见 `web/LEGAL.md`）。
- **桌面 / 移动壳现状**：`desktop/` 与 `capacitor.config.json` 尚未在 CI 出包验证或签名公证；未注入 `VANITYLAB_LICENSE_PUB` 时 `global_pro` 按体验版处理；`web/package.json` 保留的 Electron 脚本因 `file://` 加载 ESM 受限，桌面发行以 `desktop/` 为准。
- **测试提示**：Node 运行单测会有 `MODULE_TYPELESS_PACKAGE_JSON` 警告（`_serve.js`/`main.js` 为 CommonJS），切勿贸然给 `web/package.json` 加 `"type": "module"`。

> 遵循「**单核多端、先收口地基、再跑通真钱、零过度工程**」原则，按 Phase A → B → C → D 严格推进。

### Phase A · 地基收口与 GitHub 全自动出包（1–2 天）
**方法论：先让流水线跑绿，再写新业务代码。**
1. **建立单一白名单同步管线（解决 A2）**：
   - 新增零依赖 `scripts/sync-web.mjs`，白名单只拷贝 `index.html`, `share.html`, `manifest.webmanifest`, `icon.svg`, `sw.js`, `styles/`, `src/`, `vendor/`, `assets/` → `dist-web/`。
   - 更新 `desktop/src-tauri/tauri.conf.json`（`frontendDist: "../../dist-web"`）与 `capacitor.config.json`（`webDir: "dist-web"`），彻底杜绝 `_serve.js` 和 `tests/` 进入安装包。
   - 注意同步更新 `desktop/src-tauri/tauri.conf.json` 的 `csp`（解决 A6）与 `capacitor.config.json` 的 `ios` 配置（解决 A7）。
2. **补齐主图标与自动化图标派生（解决 A1）**：
   - 在 `desktop/src-tauri/icons/` 放置一张 512×512 或 1024×1024 正方形 RGBA `icon.png`。
   - GitHub Actions 打包前统一执行 `npx tauri icon desktop/src-tauri/icons/icon.png --output desktop/src-tauri/icons`，无需把二进制多尺寸图标全提交进仓库。
3. **建立 3 条核心 GitHub Actions 工作流（解决 A3）**：
   - `ci-core.yml`（每次 push/PR，约 15 秒）：`node --test web/tests/core.test.js` + `node scripts/sync-web.mjs --check` + 配置文件 JSON/YAML 语法检查。
   - `build-desktop.yml`（`tag: v*` 或 `workflow_dispatch`）：矩阵 `macos-latest` + `windows-latest`，支持选择 `EDITION=global_pro | cn_saas`，产物上传 Artifacts 并自动创建 Draft Release。**排雷**：若 `tauri-action` 的 `projectPath` 设为 `desktop`，所有 `--config` 覆盖路径必须相对 `desktop/`。
   - `build-mobile.yml`（`tag: v*` 或 `workflow_dispatch`）：`ubuntu-latest` 出 Android Debug APK；`macos-latest` 出 iOS Simulator 验证包。**排雷**：若 `android/` 或 `ios/` 已含 `README.md` 等非空文件，执行 `npx cap add` 前必须先临时移出再拷回，避免 `platform already exists` 报错。
4. **验收门禁**：push 后 `ci-core.yml` 全绿；手动触发 `build-desktop.yml` 与 `build-mobile.yml` 至少各成功产出 1 个可下载 Artifact（`.dmg`、`.exe/.msi`、`.apk`、`.app`）。

### Phase B · 国内 SaaS 生产化与首波收款闭环（1–2 周）
**方法论：最小可收费后端 + 服务端强鉴权 + 用真客户验证报价表。**
1. **后端迁移（从 `_serve.js` → 无服务器轻量云）**：
   - 推荐 **Cloudflare Workers + D1（或阿里云轻量应用服务器 + Postgres/SQLite）**；保持 `web/src/cloud/client.js` 的 6 个 API 契约不变（`/auth`, `/me`, `/subscribe`, `/projects`, `/shares`, `/shares/:id`）。
   - **安全铁律（解决 A5）**：
     - 所有写操作（`POST /projects`, `POST /shares`）强制校验 JWT / HMAC 签名 Session；
     - 权益校验（是否去水印、能否建分享链接、能否读云端报价模板）**必须在服务端二次校验**，不能只信前端 `localStorage`；
     - 分享链接 `share.html` 的 ID 采用加密随机 128-bit（如 16 字节 hex），支持过期时间与撤回。
2. **微信生态接入方法论**：
   - 先用「**手机号验证码 / 微信扫码网页登录 + 微信 Native/JSAPI 支付回调**」跑通最小收款；回调幂等更新 `users.tier` 与 `expires_at`（用独立 `orders` 表记录流水，便于对账与退款）。
   - 针对体验版（¥0）：**允许画出完整惊艳 3D 图**（保证传播与上瘾），只在「无水印提案 PDF、高清无水印长图、只读 3D 分享链接、工厂拆单 CSV」上触发清晰温和的付费升级弹窗。
3. **门店落地验证方法论（先赚到前 10 个付费客户）**：
   - 在自家或合作门店用真实业主订单跑通「进店问尺寸 → 90 秒出 3D + 报价 → 发微信只读 3D 链接 + 提案长图 → 工厂按 CSV 开料无错」。
   - 记录每次“客户犹豫点 / 拆单偏差点 / 导购卡顿点”，按 **影响成交率 × 开发成本** 排序迭代，绝不盲目堆功能。
   - 获客杠杆：录制 10 条 45–60 秒“门店谈单实录对比”发抖音/视频号/小红书，并优先谈下 2–3 家佛山/中山/潮州小浴室柜厂做「定制贴牌版（¥12,800–29,800/年）」。

### Phase C · 海外买断制（`global_pro`）与 Tauri 桌面签名发布（2–3 周）
**方法论：反订阅情绪 + 零摩擦离线信任 + 全球合规代扣税。**
1. **重构买断 License 语义（解决 A4）**：
   - Payload 建议字段：`{ v: 2, edition: 'global_pro', plan: 'indie' | 'pro', email, issuedAt, updatesUntil, maxDevices: 3 }`。
   - **验签规则**：软件**永久可用**（不因 `updatesUntil` 过期锁死核心功能）；仅在检查新大版本更新（如 v2.0）时比对 `APP_RELEASE_DATE <= updatesUntil`，过期后继续流畅使用已购版本，老用户享 50% 折扣升级。
   - 保持 Ed25519 私钥绝对不入库（放支付 Webhook 环境变量或 GitHub Secret），仅将 Base64URL 公钥在构建时注入 `VANITYLAB_LICENSE_PUB`。
2. **收款与自动化发码闭环**：
   - 接入 **Lemon Squeezy** 或 **Paddle**（作为 Merchant of Record 自动代缴全球 VAT/消费税与开具正规发票）。
   - 流程：客户付款 → MoR Webhook 触发你的 Worker → 用 Ed25519 私钥签发 License Key → 邮件发送 + 购买成功页即刻展示 → 用户粘进客户端离线激活（全断网可用）。
3. **macOS 与 Windows 信任体系（不弹红框警告）**：
   - macOS：申请 Apple Developer（\$99/年）→ 配置 `APPLE_CERTIFICATE`、`APPLE_SIGNING_IDENTITY`、`APPLE_ID`、`APPLE_PASSWORD`、`APPLE_TEAM_ID` Secrets → `tauri-action` 自动完成 Developer ID 签名 + Apple Notarization 公证 + Staple。
   - Windows：初期可先发无签名包或使用 Azure Trusted Signing / OV 证书消除 SmartScreen 警告。
4. **冷启动获客**：
   - 英文独立落地页突出 3 个痛点对比（**One-time \$89/\$199 vs SketchUp \$349/yr**、**Fractional Inches + Face-Frame**、**Offline + DXF Cut List**）。
   - 联系 15–20 位 YouTube 欧美木工/浴室翻新博主（送 Pro License + 30% Affiliate 分佣）→ 配合 Product Hunt 首发与 Reddit (`r/woodworking`, `r/cabinetry`, `r/SketchUp`) 实录分享。

### Phase D · iOS / iPadOS & Android 门店谈单版打磨（2–3 周）
**方法论：把 iPad 横屏打造成“杀手级面谈道具”，而非把 PC 界面硬塞进手机。**
1. **触控与 Apple Pencil 交互标准**：
   - 最小可点击热区 ≥ `44×44 pt`（顶部图标、尺寸胶囊、快捷条按钮）。
   - 默认收起左右浮岛面板（画布占比 95%+），导购点哪调哪，客户一眼只看到惊艳的浴室柜本身。
   - 拖拽 3D 组件与双指旋转/缩放防冲突：单指点中选中组件/手柄时锁定 `OrbitControls`，抬起立即恢复。
2. **原生能力渐进增强（Capacitor 插件最小集）**：
   - 仅按需引入 3 个官方插件：`@capacitor/filesystem`、`@capacitor/share`、`@capacitor/status-bar`（分别解决导出保存、调起微信/AirDrop 分享提案长图、全屏沉浸状态栏）。
   - 保持 Web 端降级可用（未检测到 Capacitor 时继续走浏览器下载/预览）。
3. **提审防拒检查清单（App Store）**：
   - 确认包内零第三方品牌商标（已通过单测守卫）。
   - 补齐 `ITSAppUsesNonExemptEncryption = false` 与相册写入权限中文/英文说明（`NSPhotoLibraryAddUsageDescription`）。
   - 海外版遵循 **iOS App Store 内购（IAP）** 或 Reader/Companion 规则——**切忌在 iOS 包内直接放外部 Lemon Squeezy 付费链接**，避免因 Guideline 3.1.1 被拒审！
   - 准备 12.9" iPad 与 6.7" iPhone 棚拍级实机截图（建议深色 Pro + 浅色 Studio 各一组）。

### 通用工程方法论（贯穿 Phase A–D）
1. **每轮改动最小闭环**：`改动 core → 跑 node --test → 同步 dist-web → 浏览器/真机实测关键路径（0 console error）→ 提交`。
2. **严禁“假验证”**：凡涉及 3D 渲染、模态预览、导出、跨平台路径的改动，必须有**真实截图/产物下载/CI 绿灯**作为完成依据，禁止只看代码推测通过。
3. **功能做减法（反臃肿原则）**：在年净利润突破 ¥100 万之前，死守「**浴室柜定制一米宽、一万米深**」——任何要求扩去做衣柜、厨房橱柜、全屋漫游的需求一律压后，把盆胆、水电避让、包管柱、报价与拆单做到全球第一。

---

## 6. 差异化亮点挖掘与补强计划（对标 SketchUp / 酷家乐，执行 Agent 清单）

> 以下 6 项均已在代码中核实为「**底座已露头、但未做透**」的真护城河——做好即可与 SketchUp（懂 3D 不懂浴室柜工艺/BOM/报价）及酷家乐（重而慢、无离线买断、不直出开料 DXF）彻底拉开差距。按 **M1 → M6** 顺序执行。

### M1 · P0 · 修复面积报价重复计费 Bug + 补全工厂级 BOM（`web/src/core/bom.js`）
- **现状短板**：
  - **真 Bug**：`computeQuote()` 按面积计价（`bom.js:231`）直接乘 `bom.totalAreaSqm`，把镜柜/侧柜板材面积重复算进主柜里。
  - 上抽盒体仍按完整矩形开料（`bom.js:107-115`），**漏掉 U 型避让切口**与下水让位标识。
  - 缺少 **4×8 尺（1220×2440）板材排版张数/利用率估算**、**分材质汇总**、以及海外版 **分数英寸（`1/16"`）拆单导出**。
- **执行动作**：
  1. `compileBOM` 按 `moduleId` 返回单模块 `areaSqm`，`computeQuote` 改为只取当前主柜板面积。
  2. `basin === 'integrated' && drawerCount > 0` 时，首格抽屉拆出 `U-cutout` 槽位说明（宽×深）并计入加工备注。
  3. 新增 `estimateSheetUsage(bomRows, 1220, 2440, kerf = 4)`（简易货架排样估算所需整板张数与利用率 %）。
  4. CSV 导出支持 `unit` 参数（`mm` / `frac`）。
- **验收**：补 `bom.js` 单测覆盖「双柜按面积计价不重复」「U 型切口出现」「板材张数 > 0」；`node --test` 全绿。

### M2 · P0 · 零返工水电与开门干涉硬约束（`web/src/core/validate.js`）
- **现状短板**：
  - `studio.js` 已画水电点位，但 `validate.js` **未校验角阀/墙排下水口与抽屉、隔板、侧板的物理干涉**。
  - 未校验 **柜门开启弧线/抽屉拉出行程** 是否撞侧墙或包管柱。
  - 未校验 **高龙头与镜柜门开启高度** 冲突。
  - `pipeCorner` 一键修复只会暴力改窄宽度（`validate.js:113`），未提供「移位 / 改窄 / 后切角」选项。
- **执行动作**：
  1. 将 `room` 现有水电坐标抽到 `metrics.js` 单一真源，供 `studio.js`、`validate.js`、`dxf.js` 共用。
  2. 新增 3 条硬规则：`plumbingClash`（角阀/下水碰撞）、`doorSwingClash`（开门/抽屉撞墙或包管）、`faucetMirrorClash`（龙头顶撞镜门）。
  3. 包管柱与水电干涉返回多修复动作（如 `移位避让` / `改窄` / `改开门`）。
- **验收**：新增对应单测，至少覆盖 3 种干涉触发与一键修复后清零。

### M3 · P0 · 施工级 DXF 三视图升级（`web/src/core/dxf.js`）
- **现状短板**：
  - 正视/侧视仅画矩形外框 + 文本，**无标注线、无角阀与下水口定位圆、无包管切口、无盆底与 U 型抽避让剖面、无镜柜内构**。
  - `topOffX = 2600` / `sideOffY = -1400` 硬编码（`dxf.js:88, 114`），加侧柜或大尺寸双盆易重叠。
- **执行动作**：
  1. 新增 `PLUMBING` 与 `DIM` 图层，输出角阀（冷/热）+ 墙排下水口中心坐标及距地/距墙引出标注。
  2. 根据所有模块联合包围盒动态计算三视图偏移量（彻底杜绝撞图）。
  3. 正视补齐镜柜门缝/开放格/灯带；侧视补齐盆胆底面与 U 型抽让位线。
- **验收**：单测校验 DXF 包含 `PLUMBING`、`DIM` 图层且多模块包围盒不重叠；用真实免费 CAD 查看器或解析脚本核验实体坐标正确。

### M4 · P1 · 把只读分享页做成「微信成交利器」（`web/src/share.js` + `web/share.html`）
- **现状短板**：`share.js` 目前只是干巴巴的 3D 旋转空壳，丢失了尺寸胶囊、开关门抽、报价单摘要与客户确认入口。
- **执行动作**：
  1. 复用 `DimensionController`（只读态，禁用原地编辑）展示核心尺寸与左右墙净距。
  2. 增加底部极简 3 键：`开门抽演示`、`显示/隐藏尺寸`、`查看报价摘要`（复用 `quote-template.js`，仅显示零售价，绝不泄露成本/利润）。
  3. 支持 `?lang=zh|en` 与 `?unit=mm|frac`，国内体验版透传水印。
- **验收**：浏览器打开 `share.html?d=...` 验证 0 控制台报错、门抽动画流畅、报价摘要不含成本字段。

### M5 · P1 · 门店提案单补齐「水电交底卡 + 品牌白标」（`web/src/ui/sheet.js`）
- **现状短板**：已有 `客户确认签字` 栏与水印，但缺少门店白标（店名/电话/Logo）、3D 分享页二维码占位与独立水电定位交底表。
- **执行动作**：
  1. 在 `state` 或门店配置读取可选 `brand: { name, phone, address, logoDataUrl }`，渲染到提案单页眉与签章区。
  2. 提案单内新增「水电交底定位卡」表格（角阀距地/距中心、墙排下水、智能镜插座），直接从 M2 抽出的水电单一真源读取。
  3. 若当前存在分享链接，附带分享地址文本/本地零依赖二维码 SVG。
- **验收**：浏览器导出/预览提案单，核验页眉白标、水电定位数字与 3D 场景完全一致。

### M6 · P2 · 「填 3 个数自动出 3 套方案」+ 方案 A/B 实时比价
- **现状短板**：已有 `Smart Gizmos`、`VCB`、`X-Ray`、锁轴，但新手面对空场景仍要自己选预设并手调；门店谈单缺少「同一面墙切 2 套方案看差价」。
- **执行动作**：
  1. 极简入口：输入 `墙宽 / 下水距左墙 / 是否包管`（默认自动带出当前房间值），纯函数生成 3 套最优解（`经济实用` / `主推畅销` / `高定双盆或侧柜`），点击即切换。
  2. 增加 A/B 快照对比条：保存当前方案为 `A`，调整后实时显示 `B - A 差价` 与尺寸差异。
- **验收**：端到端浏览器实测「输入墙宽 1500 → 生成 3 套方案 → 均无 `validateModule` 红色干涉 → A/B 差价正确」。

### 交接注意
- 本地提交 `fd8c654`（阶段 64）因当前终端无法连通 `github.com` 尚未推送，执行 Agent 开工前可先检查网络并完成 `git push origin main`。
- 严格守住第 2 节铁律：零外部 CDN、零第三方商标、鸿蒙继续留给专职鸿蒙 Agent、每项改动先补 `web/tests/core.test.js`。
