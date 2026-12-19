# 任务计划：VanityLab Studio 参数化浴室柜设计工作台

## 核心目标（Goal）
打造具备 **Software Award 级设计质感**、对标 SketchUp/Shapr3D 但门槛极低的垂直参数化浴室柜 3D 软件，采用「**国内 SaaS（门店/工厂订阅）+ 国外买断制（macOS/Windows/iPad 独立发行）**」双轨商业模式。

## 当前阶段（Current Phase）
**阶段 60：Software Award 级内核与底座全面重构（✅ 已完成并经单测与真实浏览器视觉验收）**

已完成从 2,621 行单文件原型向 **13 模块零构建原生 ES Modules 商业级内核**的跃迁，核心指标、视觉渲染、原地交互、拆单报价、CAD DXF 导出、美标适配与商标合规已全部落地并通过自动化单测 + 浏览器双轮视觉验收。

## 阶段 60 交付清单（✅ 全部完成）
- [x] **模块化内核（`web/src/core/`）**：拆分 `units.js`（mm/in/美标分数英寸）、`schema.js`（零第三方商标纯风格库）、`metrics.js`（单一数据源）、`validate.js`（含包管柱/靠墙校验）、`bom.js`（工厂板件拆单+延米/面积动态报价）、`dxf.js`（零依赖 AutoCAD R12 2D 三视图导出）
- [x] **自动化测试（`web/tests/core.test.js`）**：8 组核心单测 `node --test` 全通过
- [x] **摄影棚级渲染与真物理几何（`web/src/render/`）**：程序化 `PMREMGenerator` IBL 环境贴图、`ACESFilmicToneMapping`、真物理反光镜面与高光金属、真凹陷中空台下/台上盆、鹅颈弧形龙头、上抽屉 U 型下水避让槽、美式 Face-Frame 前框、L/U 型建筑瓷砖墙与包管柱+水电角阀点位
- [x] **SketchUp/Shapr3D 级原地交互（`web/src/render/dimensions.js`）**：Retina HTML Overlay 可点击原地修改尺寸胶囊（零重叠）+ 智能边面推拉手柄（Smart Gizmos）+ 快捷键（`Space`/`F`/`R`/`Delete`/`Cmd+Z`）
- [x] **Software Award 级 UI 与高定提案书（`web/styles/studio.css`, `web/src/ui/sheet.js`）**：极简 4 组顶栏、悬浮毛玻璃浮岛、亮/暗双主题、中英双语（EN 入口恢复）、瑞士网格高定客户提案单 PDF + 微信分享长图
- [x] **打包与合规修复**：补齐 `web/package.json` 缺失的 `vendor/**/*`/`src/**/*`/`styles/**/*`；升级 `web/sw.js` 为 `vanitylab-v3`；更新 `web/LEGAL.md` 零商标合规声明

## 下一阶段路线（阶段 61+ · 商业化变现）
- [ ] **阶段 61（国内 SaaS 闭环）**：接入极轻云后端（账号/微信扫码、方案云同步、门店报价模板云端化、微信 3D 只读分享页）并启动首批门店实测收费
- [ ] **阶段 62（国外买断制与跨端发行）**：引入 Tauri v2 封装 macOS（签名+公证）/ Windows（<15MB 安装包），接入 Lemon Squeezy / Paddle + Ed25519 离线 License Key，上架独立站与 Mac App Store
- [ ] **阶段 63（iPad 谈单版）**：基于 Capacitor 封装 iPadOS/Android，适配 Apple Pencil 与门店贴身谈单场景

## 关键架构与工作规范
1. **零外网零构建**：继续保持原生 ES Modules + 本地 `web/vendor/`（Three.js r160），`node web/_serve.js` 开箱即跑，未来可零成本接入 Tauri / Capacitor / Vite。
2. **单一数据源**：3D 几何、`validateModule`、尺寸标注、DXF 2D 与 BOM 拆单统一依赖 `web/src/core/metrics.js`。
3. **测试先行**：修改 `web/src/core/` 后必须运行 `node --test web/tests/core.test.js` 全绿，界面改动须经真实浏览器零报错与视觉验收。
