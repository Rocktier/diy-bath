# 任务计划：VanityLab 参数化浴室柜画图工具

## 核心目标（Goal）
打造对标 SketchUp、但更简单、门槛更低的参数化浴室柜 3D 画图工具，聚焦**浴室柜定制出图与门店下单**。
- **战略路线**：国内市场优先。先跑通 **A 阶段（门店现场出图 + 确认单 + 准确拆单 BOM）**，再叠 **B 阶段（经销商 SaaS）**。
- **产品定位**：Web 先行（零构建、零外网依赖、PWA 可离线），兼顾桌面 Electron 打包与移动端触控。

## 当前阶段（Current Phase）
**阶段 58：行业严苛标准与 SketchUp 对标体检 → 待修复（待下一位 Agent 接手）**

已完成按行业定制工艺标准与 SketchUp 交互标准的全面代码审查，定位出 P0 运行时崩溃/图单不一致/假参数、P1 行业工艺与 SketchUp 核心交互缺口、P2 工程与导出体验问题，详见 [HANDOFF.md](./HANDOFF.md) 与 [findings.md](./findings.md)。

## 待办修复路线（Backlog）

### P0 · 阻断级 Bug 与数据一致性（必须立即修复）
- [ ] 修复 `buildLensPanel` 中 `ledBasic()` 未定义导致的除雾开关崩溃（`web/index.html:1171`）
- [ ] 修复 `animateFronts()` 中 `dropPanel`（下翻面板）绕 Y 轴错误旋转的问题（`web/index.html:2115`）
- [ ] 消除假参数：`basinDepth`（盆胆深度）、`drainOffset`（排水口偏移）、`handleHole`（拉手孔距）接入 3D 建模与校验（`web/index.html:426,433-434,860-970`）
- [ ] 修复纯开门主柜（`doorCount > 0 && drawerCount === 0`）柜体画成实心块的问题，改为板式空心围框与内部空间（`web/index.html:867-874`）
- [ ] 修复 `setParam` 强制互斥 `drawerCount` 与 `doorCount` 导致用户无法在 UI 中组合门+抽屉（`split` 布局）的问题（`web/index.html:1534-1535`）
- [ ] 修复 `compilePanels()` 中带开放格镜柜的 `Mirror doors` 宽度未扣除 `openW` 的图单不一致错误（`web/index.html:2000-2003`）
- [ ] 修复 BOM CSV 导出表头与内容单位错配（inch 模式仍输出 mm）及中文模式下第一列仍为英文的问题（`web/index.html:2024,2329`）

### P1 · 行业定制标准与 SketchUp 核心体验缺口
- [ ] 补全浴室柜行业结构：台下盆真实盆胆深度（防抽屉穿模）、背板/上抽 U 型下水避让槽、可配台面厚度与外探/挡水条开关
- [ ] 补全 BOM 拆单明细：板件拆解（侧板/顶底板/背板/层板/封边）、五金（合页/吊码/拉手规则）、侧柜（`shelf`）门板与五金、镜柜开放格/智能镜/防雾膜
- [ ] 补全 SketchUp 核心能力：
  - 正/侧/俯视图切换为**正交投影（OrthographicCamera）**，消除透视变形
  - 修复 `updateDimensions()` 在 `rot = 90/270` 时尺寸线与模型错位的问题，并增加组件间距/离地/离台面净距标注
  - 优化 3D 拖拽：支持墙面组件垂直（Y 轴）调节、主柜移动时关联镜柜/镜片随动对齐、支持数字键盘直接输入精确尺寸/位移
  - 完善渲染模式与 PNG 导出：自动隐藏 `selectionBox`、`collisionGroup` 与参考线

### P2 · 工程架构与代码健康度
- [ ] 清理 `DEFAULTS.vanity` 残留死字段（`deskSide`/`deskShare`/`deskTop`）与重复 `<style>`/`<script>` 结构
- [ ] 评估将 2391 行单文件 `web/index.html` 按 ES Modules 拆分为 `state`、`schema`、`geometry`、`bom`、`dimensions`、`ui`（保持零构建原生 ESM，不引入 bundler）

## 历史里程碑归档（阶段 1–57 · complete）
- **阶段 1–5**：原型验证、Three.js 参数化柜体、`web/_serve.js` 本地服务。
- **阶段 6–9**：SketchUp 初轮对标（撤销栈、碰撞检测、尺寸标注）、开合动画、多方案 `localStorage`、PWA/Electron 打包、真实台面开孔与 PBR 材质。
- **阶段 10–17**：品牌预设库（免责合规）、52 张本地 PBR 贴图、中英双语、Three.js 依赖完全本地化（零外网）、`grill-me` 战略定案与多端目录占位。
- **阶段 36–57**：`cabinetMetrics()` 单一数据源、镜柜形态（开放格/拱形/智能镜）、异形镜片、子母抽/门抽分区、Grok 复核（启动页、常用/高级属性、确认单与微信分享图）。

## 关键架构与工作规范
1. **零外网零构建**：所有 Three.js 依赖与贴图均在 `web/vendor/` 与 `web/assets/` 本地化，直接通过 `node web/_serve.js` 即可运行。
2. **单一数据源**：3D 几何（`buildVanity`/`buildMirror`）、约束校验（`validate`）、尺寸标注（`updateDimensions`）与拆单 BOM（`compilePanels`）必须共享同一套计算口径，禁止各自硬编码。
3. **交接纪律**：每次完成修改并验证后，精简更新本台账与 `progress.md`，并在 `HANDOFF.md` 中更新已解决项与最新状态。
