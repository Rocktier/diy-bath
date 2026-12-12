# 任务计划：VanityLab 参数化浴室柜画图工具

## 核心目标（Goal）
打造对标 SketchUp、但更简单、门槛更低的参数化浴室柜 3D 画图工具，聚焦**浴室柜定制出图与门店下单**。
- **战略路线**：国内市场优先。先跑通 **A 阶段（门店现场出图 + 确认单 + 准确拆单 BOM）**，再叠 **B 阶段（经销商 SaaS）**。
- **产品定位**：Web 先行（零构建、零外网依赖、PWA 可离线），兼顾桌面 Electron 打包与移动端触控。

## 当前阶段（Current Phase）
**阶段 58：严苛复审不通过 → 退回修复 8 项回归与漏改问题**

上一轮修复（`9ab42ef`, `6029205`）经复审发现 8 项新引入 Bug 与未修透问题（确认单后主相机卡死、`barHandle` 引用未定义 `p`、动态台面厚度导致台盆/龙头/挡水条悬空错位、侧柜开门门板消失、正交视角与联动逻辑缺陷等）。详见 [HANDOFF.md](./HANDOFF.md) 第 3 节（`R1–R8`）。

## 退回重修清单（R1–R8 · 必须全部清零）
- [ ] **R1**：修复 `snapshotViews()` 截图后未恢复 `activeCam` 与 `controls.object` 导致主画布卡死俯视图的问题
- [ ] **R2**：修复 `barHandle()` 引用未定义变量 `p` 的潜在崩溃
- [ ] **R3**：修复引入 `counterThick` 后所有台面关联构件（台盆/排水盖/挡水条/龙头/`moduleYRange`/`updateDimensions`）仍硬编码 `13/26` 导致的悬空穿模，并恢复台下盆排水盖可见性
- [ ] **R4**：修复 `buildShelf` & `compilePanels` 将侧柜“开门动画”与“开放式结构”混用导致开门时门板和 BOM 消失的问题，修正 `half` 门板 3mm 偏差
- [ ] **R5**：修复正交投影 `front`/`side` 倾角、`top` 视图 `up` 轴及 `orthoCam.zoom` 未复位问题
- [ ] **R6**：修复 `onMove` 主柜-镜柜联动 `wLock !== false` 布尔写反，并移除墙面拖拽时的高频 `renderProps()` 调用
- [ ] **R7**：修复 `validate()` 盆胆深度冲突阈值算错（`>234mm`）与一键修复公式括号缺失
- [ ] **R8**：统一 `drainOffset` 偏移方向命名，并在 `setMode('render')` 隐藏 `collisionGroup` 红框

## 已通过验收条目（阶段 58 首轮）
- [x] `ledBasic()` 未定义崩溃修复、下翻面板 X 轴动画、纯开门空心围框、`split` 门抽组合解除互斥、开放格镜柜 BOM 口径统一、CSV 导出单位语言统一、PNG 洁净导出、`DEFAULTS` 死字段清理。

## 关键架构与工作规范
1. **零外网零构建**：所有 Three.js 依赖与贴图均在 `web/vendor/` 与 `web/assets/` 本地化，直接通过 `node web/_serve.js` 运行。
2. **单一数据源**：`buildVanity`、`validate`、`updateDimensions`、`moduleYRange` 与 `compilePanels` 必须共享动态 `counterThick` / `topSurfaceY` 口径。
3. **交接纪律**：修复 `R1–R8` 并浏览器实测无误后，更新 `HANDOFF.md`、`task_plan.md` 与 `progress.md`。
