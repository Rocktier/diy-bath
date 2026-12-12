# Agent 交接文档（HANDOFF）

> **交接日期**：2026-12-12  
> **当前版本**：`ffe20cd` + 收口修复（`main`）  
> **复审状态**：✅ **阶段 59 复审通过 · 可进入 A 阶段门店实测**  
> **项目目标**：打造对标 SketchUp、但更简单低门槛的参数化浴室柜 3D 定制画图工具（Web 先行，聚焦门店出图、客户确认单与拆单 BOM）。

---

## 1. 快速上手与运行环境

```bash
node web/_serve.js
```
- **零构建 / 零外网**：所有 Three.js 库与贴图均位于 `web/vendor/` 与 `web/assets/`，禁止引入联网 CDN。
- **核心文件**：`web/index.html`（当前 2572 行）。

---

## 2. 必须遵循的架构铁律（不可破坏）

1. **单一数据源**：3D 几何、`validate()`、`updateDimensions()` 与 `compilePanels()` 必须共用同一套高度/厚度/门宽口径，**禁止改了动态参数（如 `counterThick`）却在下游继续硬编码旧常量（如 `13`、`26`、`53`、`73`）**。
2. **中轴线原则**：单柜组件以自身局部 `x = 0` 为中轴对称建模；靠墙约束由 `wallMounted()` + `anchorZ()` 统一控制。
3. **内存与性能**：`onMove` / `oninput` 拖拽期间**严禁调用 `renderProps()`** 重建右侧属性面板 DOM，仅更新数值或等 `onUp` / `onchange` 时刷新。
4. **双语与本地化**：新增或修改的参数须同步维护 `LABEL_ZH`、`OPT_ZH` 与 `BOM_ZH`。

---

## 3. 退回重修清单（Rework Checklist · ✅ 已于 2026-12-12 全部清零）

> 上一轮提交 `9ab42ef` / `6029205` 虽然完成了部分条目，但引入了多项新 Bug 与几何穿模，且部分校验与交互未修透。本轮已逐项修复并浏览器实测，验收记录附于每条之后。

### R1 · 【P0 阻断】`snapshotViews()` 截图后未恢复主相机与控制器，导致画面卡死俯视图
- **位置**：`web/index.html:2372-2386`
- **现象**：在透视视图点击「客户确认单」时，`snapshotViews()` 循环到最后一个 `top` 视图后，`activeCam` 与 `controls.object` 均留在了 `orthoCam`（俯视正交）。循环结束只恢复了 `camera.position` 与 `currentView`，未恢复 `activeCam` 与 `controls.object`，导致确认单生成后主画布永久卡死在俯视正交视图。
- **修复要求**：截图循环前保存 `savedView`（及 `savedPos`/`savedTarget`/`orthoCam.zoom`）；循环结束后调用 `setView(savedView)` 恢复相机与控制器，再覆写回 `savedPos` / `savedTarget` / `zoom` 并重新渲染。
- **验收**：在透视视图下生成确认单并关闭预览，主画布保持原透视视角且可正常拖拽旋转。
- ✅ **已修复并实测通过**：`snapshotViews()` 循环后 `setView(savedView)` 恢复 `activeCam`/`controls.object`，再覆写保存的相机位置与 `orthoCam.zoom`。实测：透视特征角度下生成确认单（弹窗被拦走应用内预览兜底）并关闭，主画布保持透视且 orbit 拖拽正常。

### R2 · 【P0 阻断】`barHandle()` 引用未定义变量 `p`
- **位置**：`web/index.html:869-870`
- **现象**：`function barHandle(pv,x,y,z,span,pitch,col){ const m=mat(col||p.hardware||'chrome'); ... }` —— 作用域内不存在 `p`。当 `col` 为 falsy 时直接抛出 `ReferenceError: p is not defined`。
- **修复要求**：改为 `mat(col || 'chrome')`。
- **验收**：全局检查所有辅助函数不得引用未传入的 `p`；加载缺少 `hardware` 字段的旧 JSON 方案不报错。
- ✅ **已修复并实测通过**：`barHandle()` 改为 `mat(col||'chrome')` 并加注释。实测：`handle:'bar'` 且 `hardware` 未定义的柜体走长拉手路径无报错，全程控制台零错误。

### R3 · 【P0 严重穿模】引入 `counterThick` 后，台盆/挡水条/龙头/净距仍硬编码 26mm 台面常量
- **位置**：
  - `buildVanity()`：`web/index.html:961-999`
  - `moduleYRange()`：`web/index.html:1369`
  - `updateDimensions()`：`web/index.html:1463`
- **现象**：`ctY = fy + H + (M.counterThick || 26) / 2` 已动态化，但后续构件全部硬编码了半厚 `13`（或全厚 `26`）：
  1. 台面顶面实际在 `topSurfaceY = fy + H + ct`（即 `ctY + ct/2`，其中 `ct = M.counterThick || 26`），但：
     - 挡水条（`:966`）写死 `ctY + 53`（应为 `topSurfaceY + 40`）
     - 台下盆（`:973`）写死 `ctY + 13 - dep/2`（应为 `topSurfaceY - dep/2`）
     - 台下盆内腔（`:975`）写死 `ctY + 12`（应为 `topSurfaceY - 1`）
     - **台下盆排水盖（`:977`）放到了 `ctY - 13 - dep + 6`（即实心盆底外面，俯视完全看不见！）**——应放在内腔底面可见位置（如 `topSurfaceY - 1` 上方，或做出真实下沉内腔后再放于内腔底）。
     - 台上盆（`:981`）写死 `ctY + 73`（应为 `topSurfaceY + 60`）与排水盖 `topSurfaceY + 123`
     - 龙头（`:992-997`）写死 `ctY + 7` 等（全部应改为相对 `topSurfaceY` 偏移）
  2. `moduleYRange()`（`:1369`）写死 `lo + p.height + 26`，`updateDimensions()`（`:1463`）写死 `(p.topHeight || 850) + 26`，未读 `M.counterThick`。
- **修复要求**：统一抽出 `ct = M.counterThick || 26` 与 `topSurfaceY = fy + H + ct`，上述全部构件、碰撞高度、镜底净距均基于 `topSurfaceY` 计算。
- **验收**：将 `counterThick` 分别调至 `15mm` 与 `50mm`，侧视与俯视下台盆、挡水条、龙头均严丝合缝贴合台面顶面，无悬空、无埋入、台下盆排水盖可见。
- ✅ **已修复并实测通过**：`buildVanity()` 统一 `ct/ctY/topSurfaceY` 口径；挡水条 `topSurfaceY+40`、台下盆 `topSurfaceY-dep/2`、内腔 `topSurfaceY-1`、排水盖 `topSurfaceY+1`（台面顶面可见）、台上盆 `topSurfaceY+60`、龙头全部相对 `topSurfaceY`；`moduleYRange()` 与 `updateDimensions()` 改读 `(p.counterThick||26)`。实测：15mm/50mm 两档侧视严丝合缝（总高标注 865/900 动态）、镜底净距 215/180 动态、俯视排水盖在盆腔内可见。

### R4 · 【P0 逻辑错乱】侧柜（`shelf`）把“开门动画 `open`”与“开放式结构 `openMode`”混用
- **位置**：`buildShelf()` `web/index.html:1241-1258` 与 `compilePanels()` `web/index.html:2120-2122`
- **现象**：封闭侧柜（`openMode === 'closed'`）在 `!p.open` 时才建门板；双击侧柜调用 `toggleFronts()` 把 `p.open` 改为 `1` 后，门板直接消失（变成全开放玻璃架），且 BOM 表中的门板与合页行同时消失。此外 `half` 模式下 `hx = side*(W/2 - T - 3)` 与门板居中偏移 `-hx` 存在 3mm 偏差，开门蹭侧板。
- **修复要求**：
  1. 明确区分「结构类型（`openMode`: `'full'` / `'half'` / `'closed'`，如保留布尔 `open` 需拆出 `doorOpen` 控制动画，或让 `toggleFronts` 控制独立的动画状态）」：无论门是开着还是关着，封闭/半开放侧柜的门板实体与 BOM 行**永远存在**，开合状态只改变门板旋转角度。
  2. 修正 `half` 与 `closed` 门板枢轴位置，保证关门时门板严丝合缝居中，开门时向外旋转不蹭侧板。
- **验收**：新建封闭/半开放侧柜，双击打开门板，门板绕外侧合页旋转 63° 露出内部层板，BOM 表中门板与合页数量不变。
- ✅ **已重构并实测通过**：`buildShelf()` 按 `openMode` 建结构、`p.open` 只驱动动画——`full`=全开放层架（镜面背衬条恒在）、`half`=上段开放层板+下段双开门（含下柜顶板分区）、`closed`=整扇门；门板实体恒建模。原 `angle=-side*1.1` 会把门转进柜体内部，改为 `h*1.1`/`+1.1` 外开（与主柜门同符号口径）。`compilePanels()` 门板/合页行只由 `openMode` 决定，背板恒在；`DEFAULTS.shelf.open` 改 `0`（新柜门默认关闭）。实测：closed 双击外开 63°、BOM 门板1+合页2 恒在；half 上开放+下双门外开，BOM 门板 130×612×18 ×2 + 合页 4；关门严丝合缝。

### R5 · 【P1 交互退化】正交投影（`orthoCam`）方向、俯视图 `up` 轴与 `zoom` 复位缺陷
- **位置**：`setView()` `web/index.html:2145-2164`
- **现象**：
  1. `front: [0, 0.12, 1]` 与 `side: [1, 0.12, 0]` 仍带有 `y = 0.12` 的俯角，不是严格平视的施工立面图。
  2. `top` 俯视图时 `orthoCam.up.set(0, 1, 0)` 与视线近乎平行，存在万向锁翻转风险。
  3. 切换视图或点 Fit 时未重置 `orthoCam.zoom = 1`，导致滚轮放大后无法一键复位。
- **修复要求**：正交模式下 `front` 方向用 `[0, 0, 1]`、`side` 用 `[1, 0, 0]`、`top` 用 `[0, 1, 0]`（配合 `orthoCam.up.set(0, 0, -1)`）；每次 `setView` 重置 `orthoCam.zoom = 1` 并 `updateProjectionMatrix()`。
- **验收**：正/侧/俯视无任何倾角畸变，滚轮缩放后点击 Fit 可立即完整居中取景。
- ✅ **已修复并实测通过**：`setView()` 正交方向无倾角、top 视图 `up=(0,0,-1)` 无翻转、每次重置 `zoom=1`。实测：侧/俯视截图中柜体线条水平垂直无畸变，俯视背板朝屏幕上方；滚轮放大后点「适应视图」立即复位完整取景。

### R6 · 【P1 逻辑反转 & 性能倒退】主柜-镜柜联动布尔值写反 + `onMove` 高频重建 DOM
- **位置**：`onMove()` `web/index.html:2305` 与 `web/index.html:2322`
- **现象**：
  1. `:2322` 写为 `if (o.params.wLock !== false && Math.abs(o.pos.x - oldX) < 5)`。`DEFAULTS.mirror.wLock` 默认是 `false`，导致默认镜柜**不跟随**主柜水平移动，反而锁定了宽度的才跟随。
  2. `:2305` 在墙面拖拽 `onMove` 中直接调用 `renderProps()`，违背拖拽期间不重建属性栏 DOM 的性能规范。
- **修复要求**：主柜水平移动时，对 X 轴原对齐的镜柜/镜片统一联动（或按正确语义判断）；`onMove` 中仅局部更新高度输入框的 `.value`（与 `:2327-2328` 的 `data-pos` 保持一致），严禁调用 `renderProps()`。
- **验收**：默认套件下左右拖动主柜，上方镜柜同步跟随移动；正视图上下拖动镜柜顺滑无卡顿，松手后属性栏数值同步。
- ✅ **已修复并实测通过**：联动条件改 `!o.params.wLock`；墙面拖拽 `onMove` 移除 `renderProps()`，改为局部同步 `[data-k]`/`[data-num]`/label。实测：拖主柜 x 0→630 镜柜同步 0→630；正视图拖镜柜 `bottomHeight` 实时变 1320 且属性面板 DOM 未重建（探测标记存活）、输入框数值同步。

### R7 · 【P1 校验无效】盆胆冲突公式算错且一键修复写反括号
- **位置**：`validate()` `web/index.html:1858-1861`
- **现象**：`bot < topDrawerY - 200` 等价于 `basinDepth > 234mm` 才报警（常规 150–180mm 永不触发，且未读 `counterThick`）；修复公式 `ct + 13 - topDrawerY - 200` 漏了括号导致结果恒为负数被夹成 `80`。
- **修复要求**：真实判断盆底 `bot = topSurfaceY - (p.basinDepth || 150)` 是否侵入上层抽屉净空（`topDrawerY = fy0 + p.height - M.gD`，上抽屉需要避让空间或底部高度约束），给出准确告警与正确带括号的 `fix` 公式。
- **验收**：在带抽屉柜体上把 `basinDepth` 调大到与上抽屉冲突区间时，正确弹出告警，点击「一键修复」后告警消除。
- ✅ **已修复并实测通过**：`validate()` 改用 `topSurfaceY = fy0 + p.height + (p.counterThick||26)` 与 `bot = topSurfaceY - basinDepth`；告警条件 `bot < topDrawerY - 200`（保留 U 型槽/矮抽避让余量）；fix 公式括号修正为 `topSurfaceY - (topDrawerY - 200)` 向下取整并夹紧 80–260，保证修复后确实消除。实测：`basinDepth=260` 触发告警，一键修复得 230、告警消失。

### R8 · 【P1 工艺/显示细节】`drainOffset` 变量命名与 `render` 模式红框残留
- **位置**：`basinHoles`（`:773`）、`buildVanity`（`:976, 982`）、`setMode()`（`:2543-2554`）
- **修复要求**：
  1. 确认 `drainOffset` 为左右偏移（X 轴）还是前后偏移（Z 轴），将误导性的变量名 `dz` 改为 `dx`（若为左右偏移），并同步检查文案描述。
  2. `setMode('render')` 时隐藏 `collisionGroup`（退出 `render` 模式时恢复 `updateCollisions()`），保证效果图模式下无红色碰撞框残留。
- ✅ **已修复并实测通过**：`basinHoles()` 与 `buildVanity()` 的偏移量统一命名 `dx`（左右 X 轴偏移），文案同步；`setMode('render')` 隐藏 `collisionGroup`、退出时 `updateCollisions()` 重建恢复。实测：`drainOffset=100` 俯视排水盖在盆腔内右偏；三组件重叠出现红框后切效果图无红框、切回设计红框恢复，全程控制台零错误。

---

## 4. 上一轮清单验收状态（2026-12-12 复审）

### 已通过验收
- `P0-1`：`ledBasic()` 未定义崩溃已修复（`:1213` 改用 `ledCore()`）。
- `P0-2`：`dropPanel` 动画轴错误已修复（`:2242-2245` 绕 X 轴旋转）。
- `P0-4`：纯开门浴室柜已改为空心围框 + 内部层板（`:883-904`）。
- `P0-5`：`split` 布局门抽互斥锁死已解除，支持 `doorSide` 左右互换（`:827-834, 1599, 2014`）。
- `P0-6`：开放格镜柜 BOM 与 3D 已统一用 `mirrorLayout()` / `mirrorWidths()` 计算（`:1075, 2088`）。
- `P0-7`：BOM CSV 导出单位（固定 mm）与语言已统一（`:2503-2509`）。
- `P1-7`：PNG 导出与确认单截图已接入 `withCleanScene()`（`:2366, 2497`）。
- `P2-1`：`DEFAULTS.vanity` 死字段清理 & `underGlow` 光强降至 `30000`。

### 未通过 / 被回归抵消（归入第 3 节 R1–R8）
- `P0-3`（假参数）：`barHandle` 存在 `p` 未定义风险（R2）；`drainOffset` 命名/台下盆排水盖不可见（R3/R8）；`basinDepth` 穿模校验失效（R7）。
- `P1-1` & `P1-2`（台面厚度/盆胆避让）：`counterThick` 导致台盆/挡水条/龙头全部错位悬空（R3）。
- `P1-3`（正交投影）：带俯角、`up` 轴风险、未重置 `zoom`（R5）+ 确认单后主相机卡死（R1）。
- `P1-4`（旋转标注与净距）：净距写死 `+26`（R3）。
- `P1-5`（拖拽与联动）：`wLock !== false` 写反、`onMove` 重建 DOM（R6）。
- `P1-6`（侧柜动画与 BOM）：门板与开放状态混淆导致门板消失（R4）。
