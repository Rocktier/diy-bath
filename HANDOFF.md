# Agent 交接文档（HANDOFF）

> **更新日期**：2026-12-19  
> **当前阶段**：✅ **阶段 62–63（Tauri v2 / Capacitor 发行底座 + 离线 Ed25519 License）已落地并通过 13/13 单测与浏览器验收**（commit `fff89e9` / `9f20eed`，已推送）；生产支付、签名公证与原生桥接待接棒
> **上线前必读**：`DISCLOSURE.md`（战略变更、演示态风险、未编译/未真机范围、既有缺陷修复与本地环境清理）  
> **战略目标**：国内 SaaS（卫浴门店/源头厂订阅制）+ 国外买断制（macOS/Windows/iPad 独立软件），一套内核打穿 5 端。

---

## 1. 快速启动与验证命令

```bash
# 1. 运行核心内核单元测试（8/8 通过）
node --test web/tests/core.test.js

# 2. 启动本地零外网开发服务（默认 http://127.0.0.1:8765）
node web/_serve.js
```

---

## 2. 最新模块化架构地图（零构建原生 ES Modules）

```text
web/
├── index.html                  # 202 行极简语义入口 + importmap 本地 Three.js r160
├── styles/studio.css           # Apple/Linear 风格亮/暗双主题、毛玻璃浮岛、iPad 自适应
├── src/
│   ├── app.js                  # 总控引擎（状态、历史栈、拖拽/Gizmo、三标签检查器、导出）
│   ├── core/                   # 纯函数业务逻辑（零 DOM / 零 Three.js，100% Node 可测）
│   │   ├── units.js            # mm / 小数 in / 美标分数英寸 (1/16") 格式化与解析
│   │   ├── schema.js           # 参数 Schema、原创风格方案库（零第三方商标）、双语词典
│   │   ├── metrics.js          # 单一数据源（柜体/台面/台盆/镜柜/碰撞/贴墙约束）
│   │   ├── validate.js         # 工艺约束与一键修复（含包管柱/侧墙外探检测）
│   │   ├── bom.js              # 工厂板件级拆单（含面积/封边）+ 延米/面积实时报价 + CSV
│   │   └── dxf.js              # 零依赖 AutoCAD R12 2D 三视图与开孔 DXF 导出
│   ├── render/                 # Three.js r160 摄影棚级渲染与交互层
│   │   ├── studio.js           # 程序化 PMREMGenerator IBL 环境 + 建筑墙角/包管柱/水电点位
│   │   ├── materials.js        # 真实物理镜面/金属/釉面陶瓷 PBR + 本地 52 张贴图
│   │   ├── geometry.js         # 真凹陷台盆、鹅颈龙头、U 型避让抽屉、美式 Face-Frame
│   │   └── dimensions.js       # 3D 标注线 + HTML Overlay 原地点击改尺寸 + Smart Gizmos
│   └── ui/
│       ├── icons.js            # 统一 1.4px 线性 SVG 图标库
│       └── sheet.js            # 瑞士网格高定客户提案单 PDF + 微信分享长图海报
├── tests/core.test.js          # Node 原生单元测试套件
├── vendor/                     # 本地化 Three.js r160（零外网 CDN）
└── assets/textures/            # 52 张 512px 本地 PBR 贴图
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
