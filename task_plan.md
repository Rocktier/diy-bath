# 任务计划：VanityLab Studio 参数化浴室柜设计工作台

## 核心目标（Goal）
打造具备 **Software Award 级设计质感**、对标 SketchUp/Shapr3D 但门槛极低的垂直参数化浴室柜 3D 软件，采用「**国内 SaaS（门店/工厂订阅）+ 国外买断制（macOS/Windows/iPad 独立发行）**」双轨商业模式。

## 当前阶段（Current Phase）
**阶段 64：A1–A7 隐患全部清零 + SketchUp 4 大招牌能力落地（✅ 15/15 单测 + 浏览器双轮视觉验收通过）**

- **A1–A7 全部清零**：512px `icon.png` 主图标、`scripts/sync-web.mjs` 白名单 `dist-web/`、`.github/workflows/` 三条云端构建工作流（不加鸿蒙）、买断制 License `updatesUntil` 永久可用语义、`_serve.js` 分享接口鉴权与 `path.sep` 防穿越、桌面端 CSP 白名单、Capacitor iOS `contentInset: never` + iPad 桌面模式。
- **SketchUp 4 大招牌能力落地**：
  1. **VCB 动态数值输入栏**（右下角 `#vcbBox`，支持盲敲数字/`+`/`-`/分数英寸回车实时改宽/推拉参数）；
  2. **X-Ray 透视模式**（`#xrayBtn` / `K` 键，透视检查盆胆、U 型抽、滑轨与冷热水角阀/墙排下水口）；
  3. **Crisp Architectural Edges 建筑轮廓线稿**（`#edgesBtn`，施工图模式自动开启）；
  4. **智能推理锁轴与实时净距卷尺**（拖拽按 `→`/`←` 锁红/绿轴 + 左/右墙与相邻侧柜虚线净距标注）。
- **边界决定**：鸿蒙（HarmonyOS NEXT）主线与本机不做，仅保留指导性建议交由专职鸿蒙 Agent。

## 下一阶段待办（详见 HANDOFF.md Phase B–D）
- [ ] **Phase B（国内 SaaS 生产化）**：Workers/D1 或轻量云 + 微信登录支付 + 首批 10 家门店真单验证
- [ ] **Phase C（海外买断制 `global_pro`）**：Lemon Squeezy / Paddle + Webhook Ed25519 发码；macOS 签名公证；Product Hunt / YouTube 获客
- [ ] **Phase D（iOS / iPadOS & Android 谈单版）**：44pt 触控 / Apple Pencil、Capacitor 3 插件最小集、App Store 防拒清单
- [ ] **HarmonyOS NEXT**：主线不做（指导意见见 [HANDOFF.md](./HANDOFF.md) 第 4 节）

## 阶段 60 交付清单（✅ 全部完成）
- [x] **模块化内核（`web/src/core/`）**：拆分 `units.js`（mm/in/美标分数英寸）、`schema.js`（零第三方商标纯风格库）、`metrics.js`（单一数据源）、`validate.js`（含包管柱/靠墙校验）、`bom.js`（工厂板件拆单+延米/面积动态报价）、`dxf.js`（零依赖 AutoCAD R12 2D 三视图导出）
- [x] **自动化测试（`web/tests/core.test.js`）**：8 组核心单测 `node --test` 全通过
- [x] **摄影棚级渲染与真物理几何（`web/src/render/`）**：程序化 `PMREMGenerator` IBL 环境贴图、`ACESFilmicToneMapping`、真物理反光镜面与高光金属、真凹陷中空台下/台上盆、鹅颈弧形龙头、上抽屉 U 型下水避让槽、美式 Face-Frame 前框、L/U 型建筑瓷砖墙与包管柱+水电角阀点位
- [x] **SketchUp/Shapr3D 级原地交互（`web/src/render/dimensions.js`）**：Retina HTML Overlay 可点击原地修改尺寸胶囊（零重叠）+ 智能边面推拉手柄（Smart Gizmos）+ 快捷键（`Space`/`F`/`R`/`Delete`/`Cmd+Z`）
- [x] **Software Award 级 UI 与高定提案书（`web/styles/studio.css`, `web/src/ui/sheet.js`）**：极简 4 组顶栏、悬浮毛玻璃浮岛、亮/暗双主题、中英双语（EN 入口恢复）、瑞士网格高定客户提案单 PDF + 微信分享长图
- [x] **打包与合规修复**：补齐 `web/package.json` 缺失的 `vendor/**/*`/`src/**/*`/`styles/**/*`；升级 `web/sw.js` 为 `vanitylab-v3`；更新 `web/LEGAL.md` 零商标合规声明

## 下一阶段路线（阶段 61+ · 商业化变现）
- [x] **阶段 61（国内 SaaS 闭环 · 本地开发版）**：mock 登录/订阅 API、三档权益+水印、方案云同步、只读 3D 分享页（在线 `?id=` / 离线 `?d=`）、三套报价模板
- [ ] **阶段 61P（生产化）**：极轻云后端（账号/微信扫码、订阅支付回调、服务端权益校验）、方案与模板云存储、门店实测收费
  - [x] **服务端权益二次校验（本地闭环，2026-12-27）**：`_serve.js` 直接复用 `core/entitlement.js`，`/api/projects` 需 `cloud`、`/api/shares` 需 `share`，新增 `/api/entitlement`；Token 7 天有效期；分享支持 TTL 与撤销（3/3 API 单测 + 浏览器全流程通过）
  - [ ] 微信扫码 OAuth / 支付回调 / 生产云数据库 / 服务端水印二次校验
- [x] **阶段 62 底座（Tauri v2 + 离线 License）**：`desktop/` 壳与 `EDITION` 注入、`core/edition.js`、`core/license.js`、`web/tools/license.mjs`、账号菜单 License 导入
- [ ] **阶段 62 生产化**：Lemon Squeezy / Paddle 支付回调、公钥注入生产构建、macOS 签名+Notarization / Windows 签名、商店材料
- [x] **阶段 63 底座（Capacitor 配置与说明）**：`capacitor.config.json`、`mobile/`、`ios/`、`android/` 说明与占位
- [ ] **阶段 63 生产化**：`npx cap add` 原生工程、相册直存插件、Apple Pencil / 真机手势与安全区验证、上架

## 关键架构与工作规范
1. **零外网零构建**：继续保持原生 ES Modules + 本地 `web/vendor/`（Three.js r160），`node web/_serve.js` 开箱即跑，未来可零成本接入 Tauri / Capacitor / Vite。
2. **单一数据源**：3D 几何、`validateModule`、尺寸标注、DXF 2D 与 BOM 拆单统一依赖 `web/src/core/metrics.js`。
3. **测试先行**：修改 `web/src/core/` 后必须运行 `node --test web/tests/core.test.js` 全绿，界面改动须经真实浏览器零报错与视觉验收。
