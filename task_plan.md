# 任务计划：VanityLab 参数化浴室柜画图工具

## 核心目标（Goal）
打造对标 SketchUp、但更简单、门槛更低的参数化浴室柜 3D 画图工具，聚焦**浴室柜定制出图与门店下单**。
- **战略路线**：国内市场优先。先跑通 **A 阶段（门店现场出图 + 确认单 + 准确拆单 BOM）**，再叠 **B 阶段（经销商 SaaS）**。
- **产品定位**：Web 先行（零构建、零外网依赖、PWA 可离线），兼顾桌面 Electron 打包与移动端触控。

## 当前阶段（Current Phase）
**阶段 59：R1–R8 全部修复完毕 · ✅ 复审通过 · 可进入 A 阶段门店实测**

上一轮退回的 8 项问题（`R1–R8`）及自复审/独立复审发现项（`N1–N3`、`F1–F2`、落地柜 `topY=hi`）已全部修复并验收，逐条记录见 [HANDOFF.md](./HANDOFF.md) 第 3 节。下一步：门店现场出图报价实测。

## 退回重修清单（R1–R8 · ✅ 全部清零）
- [x] **R1**：`snapshotViews()` 循环后 `setView(savedView)` 恢复 `activeCam`/`controls.object`，主画布不再卡死俯视图
- [x] **R2**：`barHandle()` 改 `mat(col||'chrome')`，缺 `hardware` 字段不崩溃
- [x] **R3**：台面关联构件统一 `topSurfaceY` 口径（读动态 `counterThick`），台下盆排水盖回到台面顶面可见位置
- [x] **R4**：`buildShelf()` 重构——结构只由 `openMode` 决定、`open` 只驱动动画；`half`=上开放+下双门（补下柜顶板）、`closed`=整扇门；门板/合页 BOM 行恒在；门板铰链符号改外开（原 `angle=-side*1.1` 开进柜体）；`DEFAULTS.shelf.open` 改 0
- [x] **R5**：正交视图无倾角、top `up=(0,0,-1)`、每次 `setView` 重置 `orthoCam.zoom=1`
- [x] **R6**：联动条件改 `!o.params.wLock`；墙面拖拽 `onMove` 移除 `renderProps()`，改局部同步输入框
- [x] **R7**：`validate()` 盆胆冲突改读动态 `counterThick`，fix 公式括号修正 `topSurfaceY-(topDrawerY-200)` 向下取整夹紧 80–260
- [x] **R8**：`drainOffset` 偏移统一命名 `dx`（左右 X 轴）；`setMode('render')` 隐藏 `collisionGroup`，退出经 `updateCollisions()` 恢复

## 已通过验收条目（阶段 58 首轮）
- [x] `ledBasic()` 未定义崩溃修复、下翻面板 X 轴动画、纯开门空心围框、`split` 门抽组合解除互斥、开放格镜柜 BOM 口径统一、CSV 导出单位语言统一、PNG 洁净导出、`DEFAULTS` 死字段清理。

## 关键架构与工作规范
1. **零外网零构建**：所有 Three.js 依赖与贴图均在 `web/vendor/` 与 `web/assets/` 本地化，直接通过 `node web/_serve.js` 运行。
2. **单一数据源**：`buildVanity`、`validate`、`updateDimensions`、`moduleYRange` 与 `compilePanels` 必须共享动态 `counterThick` / `topSurfaceY` 口径。
3. **交接纪律**：修复 `R1–R8` 并浏览器实测无误后，更新 `HANDOFF.md`、`task_plan.md` 与 `progress.md`。
