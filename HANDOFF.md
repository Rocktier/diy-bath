# Agent 交接文档（HANDOFF）

> **交接日期**：2026-12-12  
> **当前版本**：修复完成，见 progress.md 阶段 58（main）  
> **项目目标**：打造对标 SketchUp、但更简单低门槛的参数化浴室柜 3D 定制画图工具（Web 先行，聚焦门店出图、客户确认单与拆单 BOM）。  
> **交接目的**：按行业最严苛工艺标准与 SketchUp 交互标准完成全量体检；P0/P1/P2 修复已全部完成并验证，本文件保留问题清单与修复记录供后续参考。

---

## 1. 快速上手与运行环境

### 启动与验证
```bash
node web/_serve.js
```
- **零构建 / 零外网**：所有 Three.js 库与贴图均位于 `web/vendor/` 与 `web/assets/`，禁止引入需要联网的 CDN 链接。
- **核心代码位置**：当前所有业务逻辑均在单文件 `web/index.html`（2391 行）内。

### 代码区块索引（`web/index.html`）
| 行号范围 | 模块 | 说明 |
|---------|------|------|
| `9–204` | CSS 样式 | 布局、暗色/亮色面板、移动端抽屉 |
| `348–481` | `DEFAULTS` & `SCHEMAS` | 参数默认值、范围约束、i18n 标签映射 |
| `482–640` | `TILES` | 左侧组件库预设卡片 |
| `641–752` | PBR 材质引擎 | 本地贴图加载与 `MeshPhysicalMaterial` 缓存 |
| `753–1243` | 3D 几何引擎 | `cabinetMetrics()`, `buildVanity()`, `buildMirror()`, `buildLens()`, `buildShelf()` |
| `1306–1422` | 空间检测与标注 | `collisionIds()`, `updateDimensions()` |
| `1425–1550` | 状态与撤销栈 | `localStorage` 持久化、`pushHistory()`, `setParam()` |
| `1767–1968` | 约束与属性面板 | `validate()`, `renderProps()` |
| `1970–2025` | BOM 拆单引擎 | `compilePanels()`, `renderBOM()` |
| `2028–2195` | 相机、吸附与拖拽 | `init()`, `setView()`, `animateFronts()`, `onDown/onMove/onUp` |
| `2198–2290` | 客户确认单 | `snapshotViews()`, `openConfirmSheet()`（内嵌打印与微信分享图） |
| `2293–2389` | 事件绑定与启动 | 导出 PNG/GLB/CSV、快捷键、模式切换 `setMode()` |

---

## 2. 必须遵循的架构铁律（不可破坏）

1. **单一数据源**：3D 几何、约束校验（`validate`）、尺寸标注（`updateDimensions`）与 BOM 拆单（`compilePanels`）必须共用 `cabinetMetrics()` / `basinMetrics()` / `footprint()` 计算口径，严禁各自独立计算导致“图单不一致”。
2. **中轴线原则**：单柜组件以自身局部 `x = 0` 为中轴对称建模；靠墙约束由 `wallMounted()` + `anchorZ()` 统一控制。
3. **内存与性能**：重建模型必须经过 `disposeGroup()`；滑杆实时拖拽（`oninput`）不重建属性栏 DOM、不压入撤销栈，仅在 `onchange` / 松手时 `commit()`。
4. **双语与本地化**：界面必须同时兼容中文（默认）与英文（`setLang`），新增参数须同步补充 `LABEL_ZH`、`OPT_ZH`（如涉及）和 `BOM_ZH`。

---

## 3. 待修复问题清单（按优先级执行）

### P0 · 阻断级 Bug 与图单不一致（必须全部修复）

#### P0-1：`l ✅ 已修复edBasic()` 未定义导致镜片除雾开关运行时崩溃
- **位置**：`web/index.html:1171`（`buildLensPanel` 内）
- **现象**：在异形镜片（`lens`）中开启 `defog`（除雾）开关，调用了未定义的 `ledBasic()`，直接抛出 `ReferenceError: ledBasic is not defined`，场景崩溃。
- **修复**：改为调用已定义的 `ledCore()` 或专用除雾指示灯材质，并检查全文件是否还有其他未定义引用。
- **验收**：选中任意镜片打开“除雾”，控制台零报错，镜面右下角正确显示指示点与除雾示意层。

#### P0-2：`d ✅ 已修复ropPanel`（下翻面板）动画轴错误
- **位置**：`web/index.html:928`（建模）与 `web/index.html:2115-2118`（`animateFronts`）
- **现象**：`buildVanity` 给下翻面板压入 `{pv, type:'drop', angle:0.9}` 并设为 `pv.rotation.x = 0.9`，但 `animateFronts()` 的 `else` 分支对所有非 `drawer` 类型统一操作 `f.pv.rotation.y`，导致下一帧面板绕 Y 轴斜插进柜体。
- **修复**：在 `animateFronts()` 中显式区分 `f.type === 'drop'`，使其围绕 `rotation.x` 插值到目标角度。
- **验收**：开启 `dropPanel` 并触发“打开门/抽屉”动画，假抽面板应平稳绕顶边/底边向前下翻，不发生 Y 轴歪斜。

#### P0-3：消 ✅ 已修复除属性面板中的“假参数”（有滑块无几何效果）
- **位置**：
  - `basinDepth`（盆胆深度，`SCHEMAS.vanity:433`）
  - `drainOffset`（排水口偏移，`SCHEMAS.vanity:434`）
  - `handleHole`（拉手孔距，`SCHEMAS.vanity:426`）
- **现象**：用户在右侧调节这三个参数时，3D 模型没有任何变化。
- **修复**：
  1. `basinDepth`：在 `buildVanity()`（`:943, 950`）中，台下盆实体向下延伸真实高度（`basinDepth`，如 140–200mm），台上盆按合理比例体现高度，并在 `validate()` 中校验盆底是否与上层抽屉冲突。
  2. `drainOffset`：在 `basinHoles()` 与 `buildVanity()` 排水盖位置中读取 `p.drainOffset`（限制在合法盆内范围），同步移动排水孔与下水盖位置。
  3. `handleHole`：为 `bar` 明装长拉手增加两端的安装脚柱，脚柱间距由 `Math.min(p.handleHole, dw * 0.6)` 驱动（且校验 `handleLen >= handleHole`）。
- **验收**：拖动上述三个滑块，3D 视图实时响应变化。

#### P0-4：纯 ✅ 已修复开门浴室柜（`doorCount > 0 && drawerCount === 0`）柜体画成实心块
- **位置**：`web/index.html:867-874`
- **现象**：仅 `if (p.drawerCount > 0)` 建立了五面围框（背板/顶底板/左右侧板），纯开门柜体走了 `else mesh(rbox(W, H, D, 5)...)`，开门后内部是一整块实心木头。
- **修复**：无论抽屉还是开门柜，柜体均采用板式空心围框（侧板、顶底板、背板），开门后可看到内部空间（如有需要可加内部层板或下水避让示意）。
- **验收**：选择双门或三门浴室柜，点击“打开门”，内部为空心柜腔而非实心块。

#### P0-5：`s ✅ 已修复etParam` 强制互斥锁死“门+抽屉”混排（`split` 布局）
- **位置**：`web/index.html:1534-1535`
- **现象**：`if (k === 'drawerCount' && v > 0) m.params.doorCount = 0;` 和反向互斥逻辑导致用户在面板上只要调整抽屉数就会清零门数，永远无法自行配置 `frontLayout: 'split'`（一门双抽/门抽混排）。
- **修复**：当 `p.frontLayout === 'split'` 时允许 `drawerCount > 0` 与 `doorCount > 0` 共存；仅在 `frontLayout === 'stack'` 时保持互斥，或当用户切换 `frontLayout` 为 `split` 时自动补齐默认门/抽数（至少 1 门 1 抽）。同时支持 `doorSide` 控制门区在左还是在右（目前 `buildVanity` 与 `cabinetMetrics` 写死门在左、抽屉在右）。
- **验收**：在属性面板切换“门抽布局 = 分区（split）”，可自由调节门数与抽屉数并切换左右位置，无穿模。

#### P0-6：带 ✅ 已修复开放格镜柜的 BOM 镜门宽度错算（图单不一致）
- **位置**：`web/index.html:2000-2003`（`compilePanels`）对比 `:1059-1071`（`buildMirror`）
- **现象**：`buildMirror` 计算门区宽度 `doorW` 时扣除了开放格宽度 `openW` 及中间隔板间隙，但 `compilePanels()` 直接用 `p.width - 16 - gap*(n+1)` 算镜门宽度。只要镜柜带有左/右/双侧/中间开放格，BOM 表的镜门尺寸就比实际 3D 门片宽出一截。
- **修复**：抽取出统一的 `mirrorMetrics(p)` 辅助函数，让 `buildMirror()`、`validate()` 与 `compilePanels()` 共同调用，同时补全开放格层板、竖隔板与底部置物台的 BOM 行。
- **验收**：分别测试无开放格、单侧开放格、中间开放格镜柜，BOM 表镜门总宽与 3D 模型严格一致。

#### P0-7：B ✅ 已修复OM CSV 导出单位与语言错配
- **位置**：`web/index.html:2024`（`renderBOM`）与 `:2329`（`#bom` 点击事件）
- **现象**：切换到 `inch` 单位后，CSV 表头输出 `尺寸(inch)`，但单元格内容仍是 `mm` 字符串；中文模式下第一列部件名仍导出英文（`Carcass` 等）。
- **修复**：CSV 导出时复用当前 `unit` 转换尺寸格式（或统一按 `mm` 输出并把表头固定为 `mm` 以免误导工厂开料），同时部件名称使用 `bomName(r.part)` 遵循当前语言。
- **验收**：分别在 `zh/en` 与 `mm/in` 组合下导出 CSV，用表格软件打开核对表头与数值单位、语言完全一致。

---

### P1 · 行业定制标准与 SketchUp 核心体验升级

#### P1-1：浴 ✅ 已修复室柜水电与盆胆避让表达（行业核心刚需）
- **问题**：当前抽屉柜背板全封死、上抽屉全深度直通背板、台下盆底仅有 22mm。实际浴室柜上层抽屉必须避让下水管与陶瓷盆底（做 U 型避让或缩深）。
- **建议方案**：
  - 结合 P0-3 的真实 `basinDepth`，在 `validate()` 中检测上层抽屉顶面与盆底（`ctY - 13 - basinDepth`）是否冲突，给出警告与一键修复（如缩减抽屉深度或改为双门）。
  - 在台盆下方对应的背板区域保留标准下水检修/避让开口（或提供“墙排/地排”开关示意），提升专业出图可信度。

#### P1-2：台 ✅ 已修复面外探、厚度与挡水条可配置
- **位置**：`web/index.html:837, 933-936`
- **问题**：目前台面写死厚 `26mm`、宽 `+40mm`、深 `+20mm`，挡水条写死有且高 `80mm`。极简岩板一体盆或嵌入式靠墙柜往往要求“台面零外探（与柜同宽）”和“无挡水条”。
- **建议方案**：在 `vanity` 高级属性增加 `counterThick`（15–50mm）、`overhang`（无/标准 +20mm）或 `backsplash`（有/无）选项，并同步更新 `compilePanels()` 与 `backExtent()`。

#### P1-3：正 ✅ 已修复/侧/俯视图切换为正交投影（OrthographicCamera）
- **位置**：`web/index.html:2028-2040`（`setView`）与 `:2047`（`init`）
- **问题**：对标 SketchUp，前视/侧视/俯视立面图必须使用平行正交投影，当前全用透视相机（`PerspectiveCamera(45)`）导致确认单三视图存在透视畸变，无法用于直观比对尺寸。
- **建议方案**：初始化时同时准备 `perspCam` 与 `orthoCam`（或按当前视图动态切换 `activeCamera`），`persp` 用透视，`front`/`side`/`top` 自动切为正交相机并按包围盒尺寸计算 `left/right/top/bottom` 视锥；`ResizeObserver` 与 `OrbitControls` 同步适配当前相机。

#### P1-4：修 ✅ 已修复复旋转（`rot = 90/270`）后的尺寸标注错位 + 增加组件间距标注
- **位置**：`web/index.html:1351-1422`（`updateDimensions`）
- **问题**：旋转 90° 或 270° 后，`updateDimensions()` 仍使用未交换的 `p.width` 与 `p.depth`，导致标注线与柜体垂直穿插；同时缺少“镜柜底边到台面净距”、“相邻组件水平间距”等关键安装标注。
- **建议方案**：使用 `footprint(m)` 的 `{w, d}` 替代 `p.width/p.depth` 绘制外框尺寸；当存在主柜与镜柜/镜片时，在标注模式（`dim`）下自动补一条台面顶面到镜底的垂直净距线。

#### P1-5：完 ✅ 已修复善 3D 直接拖拽与主柜-镜柜联动
- **位置**：`web/index.html:2134-2170`（`onDown/onMove/onUp`）
- **问题**：
  1. 射线仅与地面 `y=0` 求交，墙面组件（镜柜/镜片）在正视图下拖拽极易飞走，且无法在画布中直接上下拖动调节安装高度（`topHeight`/`bottomHeight`）。
  2. 水平拖动主柜时，上方已吸附对齐的镜柜/镜片不会跟随移动。
- **建议方案**：
  - 墙面组件在 `front` 视图或按住 `Shift` 拖拽时切换为与墙面平面（`z = const`）求交，支持上下调整 `bottomHeight`/`topHeight`（10mm 吸附）并同步更新属性栏与历史栈。
  - 主柜水平移动时，若存在 X 轴原本与主柜对齐（`|mm.pos.x - oldX| < 5`）的镜柜/镜片，支持联动随动（或提供“联动对齐”开关）。

#### P1-6：补 ✅ 已修复全侧柜（`shelf`）开合动画、落地脚垫与 BOM 明细
- **位置**：`web/index.html:1184-1210`（`buildShelf`）与 `:2010-2015`（`compilePanels`）
- **问题**：侧柜半开放（`openMode === 'half'`）有门板但未写入 `g.userData.fronts`，无法开合；`compilePanels` 中 `shelf` 完全未输出门板与合页；缺少 `mount` 选项。
- **建议方案**：为侧柜封闭/半开放门板建立枢轴组并加入 `fronts`；在 `compilePanels` 中补全门板与拉手/合页行。

#### P1-7：效 ✅ 已修复果图模式与 PNG 导出洁净度
- **位置**：`web/index.html:2319-2327`（`#png`）与 `:2362-2373`（`setMode`）
- **问题**：`setMode('render')` 与导出高清 PNG 时，未隐藏 `selectionBox`（绿色选中框）、`collisionGroup`（红色碰撞框）与 `centerGuide`（对齐虚线）。
- **修复**：在 `render` 模式与 PNG 截图前后，统一临时隐藏上述辅助组并在截图后恢复。

---

### P2 · 工程架构与代码健康度

1. **清理死代码与重复标签**：
   - 移除 `DEFAULTS.vanity` 中未使用的 `deskSide`、`deskShare`、`deskTop` 字段（`:401`）。
   - 优化 `underGlow` 点光源强度（`:858`，`120000` 在部分角度过曝，建议调至 `20000–40000` 或改用面光/自发光贴图示意）。
2. **模块化拆分评估**：
   - `web/index.html` 已达 2391 行，建议在保持零构建（Native `<script type="module">`）的前提下，逐步拆分为 `web/src/schema.js`、`web/src/geometry.js`、`web/src/bom.js`、`web/src/dimensions.js`、`web/src/app.js`，降低后续维护与 AI 协作上下文负担。

---

## 4. 接手后执行建议与验收流程

1. **第一步**：先通读本文件第 3 节的 P0 清单，集中修复 `P0-1` 至 `P0-7`。
2. **第二步**：启动 `node web/_serve.js`，在浏览器中逐项实测：
   - 切换各种柜型（单抽/双抽/子母抽/纯开门/门抽分体）、台盆（台下/台上/无盆/单双盆）、镜柜（全镜门/单侧开放/中间开放）、异形镜片（开灯+除雾）。
   - 验证旋转 90°/270°、正/侧/俯视图、PNG/GLB/CSV 导出、客户确认单生成。
   - 检查浏览器 Console 零 `Error` / `ReferenceError`。
3. **第三步**：推进 P1 行业工艺与 SketchUp 正交/拖拽/标注升级。
4. **收尾纪律**：每完成一阶段修复，同步更新 `task_plan.md`、`progress.md` 与本 `HANDOFF.md` 的状态勾选。
