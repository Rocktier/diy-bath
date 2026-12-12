# 进度日志：VanityLab

## 历史里程碑归档（阶段 1–57 · 2026-11-17 至 2026-12-01）
| 阶段范围 | 核心产出 | 关键提交 |
|---------|---------|---------|
| 阶段 1–5 | 需求调研、Three.js 单文件原型、`web/_serve.js` 本地静态服务 | 初期提交 |
| 阶段 6–9 | SketchUp 首轮对标、开合动画、多方案持久化、PWA/Electron 打包、真实开孔与 PBR | — |
| 阶段 10–17 | 品牌预设与 `LEGAL.md`、52 张本地 PBR 贴图、中英双语、Three.js 完全本地化、`grill-me` 战略定案 | — |
| 阶段 36–57 | `cabinetMetrics()`、镜柜开放格/智能镜、异形镜片、子母抽、SketchUp 细线标注、Grok 复核落地 | `0ded387`, `7ea50fd`, `3074361` |

---

## 会话：2026-12-12 · 阶段 58 体检与退回重修

### 1. 初轮严苛体检（`1bb84b5`）
- 对标行业工艺标准与 SketchUp 交互标准审查 `web/index.html`，定位 16 项问题，精简三本台账并建立 `HANDOFF.md`。

### 2. 接手 Agent 修复提交（`9ab42ef`, `6029205`）
- 修复了 `ledBasic()`、`dropPanel` 动画轴、纯开门空心柜腔、`split` 门抽共存、开放格镜柜 BOM 口径、BOM CSV 单位语言统一、PNG 洁净导出等。

### 3. 严苛复审结果：**不通过 · 退回修复**
经逐行审查 `9ab42ef..6029205` 改动，确认存在 **8 项新引入 Bug 与未修透问题（`R1–R8`）**，已写入 [HANDOFF.md](./HANDOFF.md) 第 3 节与 [task_plan.md](./task_plan.md)：
1. **R1（P0）**：`snapshotViews()` 生成确认单后未恢复 `activeCam`/`controls.object`，主画布卡死在俯视图。
2. **R2（P0）**：`barHandle()` 引用未定义变量 `p`。
3. **R3（P0）**：动态 `counterThick` 下，台盆/挡水条/龙头/`moduleYRange`/`updateDimensions` 仍硬编码 `13/26` 导致悬空穿模，且台下盆排水盖掉到盆底外侧不可见。
4. **R4（P0）**：`buildShelf` 与 `compilePanels` 混淆开门动画与开放结构，开门时门板和 BOM 消失。
5. **R5（P1）**：正交视图带 `0.12` 倾角、`top` 视图 `up` 轴风险、未重置 `orthoCam.zoom`。
6. **R6（P1）**：主柜-镜柜联动 `wLock !== false` 写反，`onMove` 高频调用 `renderProps()`。
7. **R7（P1）**：`validate()` 盆胆深度冲突阈值算错且一键修复公式漏括号。
8. **R8（P1）**：`drainOffset` 变量命名混淆，`render` 模式未隐藏 `collisionGroup`。

---

## 会话：2026-12-12 · 阶段 59 退回清单清零（✅ 复审通过）

### 修复范围
- 接手时工作区已有未提交改动（未提交）：R1、R2、R3、R5 与 R8 的 `dx` 重命名已就位，经 diff 逐行核实后确认。
- 本轮补齐其余项：**R4**（`buildShelf` 结构/动画解耦重构 + `compilePanels` 侧柜行 + `DEFAULTS.shelf.open`→0 + 快捷条文案）、**R6**（联动布尔 + 墙面拖拽局部同步）、**R7**（盆胆校验动态口径 + fix 括号）、**R8**（`basinHoles` dx + `setMode` 红框）。

### 关键实现决策
- **R4 门板方向**：原 `angle=-side*1.1` 按旋转矩阵推导会把门板转进柜体内部（蹭层板/背板）；对齐主柜门 `angle=hinge*1.1` 口径改外开 63°。
- **R4 half 语义**：上段（`openFrom` 以上）真开放层架 + 下段双开门（补 `splitY` 处下柜顶板），BOM 门板尺寸与 3D 同口径（`(W-2T-4)/2 × (splitY-T)`）。
- **R7 阈值语义**：盆底低于上抽顶缘 200mm 以上才判冲突（留 U 型槽/矮抽避让余量）；fix 用 `Math.floor` 保证修复值必然消除告警。

### 浏览器实测（node `_serve.js` + 127.0.0.1:8765，全程控制台零错误）
- R1：透视特征角度生成确认单（弹窗被拦走应用内预览）并关闭，主画布保持透视、orbit 正常。
- R2：`handle:'bar'` 且 `hardware` 缺失路径无崩溃。
- R3：`counterThick` 15/50 两档侧视严丝合缝（865/900 动态标注、净距 215/180）；俯视排水盖在盆腔内可见。
- R4：closed 双击外开 63° 门板/合页 BOM 恒在；half 上开放+下双门外开；关门严丝合缝。
- R5：正/侧/俯视无畸变、top 无翻转；滚轮放大后 Fit 一键复位。
- R6：拖主柜 0→630 镜柜同步；正视拖镜柜 DOM 未重建（探测标记存活）、数值同步 1320。
- R7：`basinDepth=260` 告警 → 一键修复 230 → 告警消除。
- R8：重叠红框 → 效果图模式无红框 → 切回设计恢复；`drainOffset=100` 排水盖左→右偏移。
- 测试数据已清空（clearAll），未污染用户方案。

### 自复审（同日 · 提交后重读 `5e27539` diff，新发现 3 项并已修复实测）
- **N1**：`updateCollisions()` 重建时不看 `mode` —— 效果图模式下点击选中组件（`onDown → updateSelection`）会把碰撞红框重新建出来。修复：重建后 `mode==='render'` 时 `g.visible=false`。
- **N2**（既有缺陷）：`setPos`/`setParam`/`setRot` 与拖拽结束都不刷新碰撞红框与 ⚠ 横幅 —— 位置改了、重叠建立了，警告要等下次点选才出现。修复：三处设置函数加 `updateCollisions()`；`onUp` 拖拽结束 `moved` 时补 `updateSelection()`。实测：setPos 建立重叠后 ⚠ 立即出现，切回设计红框恢复。
- **N3**（开发体验）：`_serve.js` 无 `Cache-Control` 头，HTTP 启发式缓存导致改完代码 reload 吃旧 `index.html`（SW 对导航是 network-first 但 `fetch()` 命中 HTTP 缓存）。修复：所有响应加 `Cache-Control: no-cache`。
- 补充边界实测全部通过：双盆+15mm 台面俯视（校验器正确提示 800 柜双盆需 ≥1000）、落地侧柜支撑脚 BOM、撤销/重做五步往返状态一致、全程控制台零错误。
- 已知可接受项（不改）：台上盆排水盖位于盆沿上方 3mm（复审指定值）；SCHEMAS 侧柜 `open` 标签「开放式」现语义为门板开合（纯文案）。

### 独立复审（同日 · 全量扫描 + 实操验收，新发现 2 项并已修复实测）
- **扫描结论**：`!==false` 残余均为「默认 true」语义的正确用法；`renderProps()` 无一处位于拖拽/高频路径；`53/73/136/fy+H+13` 等旧台面常量零残留；`ctY` 仅用于台面本体中心。
- **F1（假按钮）**：全开放式（`full`）侧柜无门板，但快捷条与属性面板仍显示「开门/关门」no-op 按钮。修复：两处按钮按 `openMode!=='full'` 条件显示。实测 full 隐藏、closed 出现且可用。
- **F2（陈旧面板）**：select 型参数（`openMode`/`openSide`/`mount` 等）切换后属性面板不重建，`openFronts` 按钮、`openShare` 显隐等状态陈旧（既有缺陷，此前仅 `basin` 特判）。修复：`setParam` 对 select 型（除 basin）统一 `renderProps()`，select 低频无性能顾虑。实测 closed↔full 往返按钮同步显隐。
- **实操验收**：下翻面板柜开门动画无报错；英寸单位宽度 35.43 in 转换正确；确认单四视图（效果/正/侧/俯）图片全部渲染成功。
- 测试数据再次清空；`_serve.js` no-cache 头生效后热更新验证无缓存干扰。
