# 进度日志：VanityLab

## 历史里程碑归档（阶段 1–57 · 2026-11-17 至 2026-12-01）
> 为保持台账精简可读，历史 57 轮迭代已合并归档；完整历史细节可通过 `git log` 追溯。

| 阶段范围 | 核心产出 | 关键提交 |
|---------|---------|---------|
| 阶段 1–5 | 需求调研、Three.js 单文件原型、`web/_serve.js` 本地静态服务 | 初期提交 |
| 阶段 6–9 | SketchUp 首轮对标（撤销栈、碰撞检测、尺寸标注）、开合动画、多方案持久化、PWA/Electron 打包、真实开孔与 PBR | — |
| 阶段 10–17 | 品牌预设与 `LEGAL.md` 免责合规、52 张本地 PBR 贴图、中英双语、Three.js 完全本地化（零外网）、`grill-me` 战略定案与多端目录占位 | — |
| 阶段 36–53 | `cabinetMetrics()` 单一数据源、镜柜开放格/拱形/智能镜、异形镜片、子母抽/门抽分区、空心抽屉柜与导轨、SketchUp 细线标注 | `0ded387`, `7ea50fd`, `02d4e87` |
| 阶段 57 | Grok 评估复核与 P0/P1/P2 落地（启动页优化、快捷条、常用/高级属性分层、确认单微信分享图、效果图背景切换） | `3074361` |

---

## 会话：2026-12-12 · 行业严苛标准与 SketchUp 对标全面体检

### 执行动作
1. 对照浴室柜定制行业工艺标准（结构、水电避让、台盆深度、拆单 BOM 一致性）与 SketchUp 交互标准（投影、直接操纵、标注、对齐、出图），全量审查了 `web/index.html`（2391 行）及 `web/package.json`。
2. 使用 `grep` 与源码逐段精读定位出 16 项具体问题（7 项 P0、7 项 P1、2 项 P2）。
3. 重构并精简三本台账（`task_plan.md`、`findings.md`、`progress.md`），消除 80KB+ 历史冗余上下文。
4. 新建交接文档 [HANDOFF.md](./HANDOFF.md)，提供精确行号定位、根因分析、修改方案与验收标准（DoD），供下一位 Agent 直接接手修复。

### 关键发现摘要
- **阻断 Bug**：`buildLensPanel` 调用未定义函数 `ledBasic()` 导致除雾崩溃；`animateFronts()` 错误按 Y 轴旋转下翻面板；纯开门柜体为实心块；门抽互斥锁死 `split` 布局；带开放格镜柜 BOM 宽度错算；BOM CSV 单位/语言错配；`basinDepth`/`drainOffset`/`handleHole` 为无实际几何效果的假参数。
- **SketchUp 与行业缺口**：三视图缺少正交投影、旋转 90°/270° 后标注错位、缺少盆胆下沉与下水避让表达、墙面组件缺少垂直拖拽与主柜联动、导出 PNG 未隐藏选中框。

### 下一步
由接手 Agent 按 [HANDOFF.md](./HANDOFF.md) 优先级依次修复 P0 → P1 → P2，每修完一组需在本地浏览器实测验证并更新台账。

## 阶段 58：HANDOFF 全量修复完成（2026-12-12）

按 HANDOFF.md 清单逐项修复 P0 → P1 → P2，全部在 `node web/_serve.js` + 浏览器逐项验证，控制台零错误。

**P0（7 项，全部修复）**：
1. `ledBasic()` → `ledCore()`，镜片除雾不再 ReferenceError 崩溃。
2. `animateFronts()` 显式区分 `drop`，下翻面板绕 X 轴翻，不再斜插进柜体。
3. `basinDepth`（台下盆向下延伸真实盆胆深度）、`drainOffset`（台面孔与排水盖同步移动）、`handleHole`（明装拉手双安装脚柱）三个假参数接入几何，validate 增加盆底与上抽屉冲突、杆长小于孔距校验；实测拖 basinDepth canvas 指纹变化。
4. 柜体一律空心板式围框（背板/顶底/两侧），纯开门柜加内部层板，开门见柜腔不是实心块。
5. `setParam` 与 `sync` 两处互斥都改成仅 stack 生效；split 允许门抽共存（实测门 2 + 抽 3），切 split 自动补齐 1 门 1 抽；`doorSide` 控制门区左右。
6. 抽出 `mirrorLayout()` / `mirrorWidths()` 作为单一口径，buildMirror 与 compilePanels 共用；开放格镜门总宽与 3D 严格一致，补开放格层板/隔板/底部置物台/智能镜 BOM 行。
7. BOM CSV 固定 mm 出图（拆单口径），表头不跟界面单位变；部件名按当前语言 `bomName()`；实测切 inch 后表头仍是 mm、中文部件名。

**P1（6 项，全部修复）**：
- 台下盆真实盆胆深度 + 上抽屉冲突校验；背板下水检修口示意。
- 台面厚度 `counterThick`、外探 `overhang`（零外探/标准）、挡水条 `backsplash` 开关，同步 BOM 与贴墙基准。
- 三视图改 `OrthographicCamera`，按投影方向定视锥（不再侧视缩成一条）；ResizeObserver 同步。
- `updateDimensions()` 用 `footprint()` 交换宽深，旋转标注不穿插；新增镜底到台面净距标注。
- 墙面组件在正视图/Shift 下按墙面平面求交竖直拖动改安装高度（10mm 吸附、schema 夹紧）；主柜水平移动时对齐的镜柜/镜片随动。
- 侧柜半开放/封闭门板建枢轴可开合，`mount` 落地脚垫，BOM 补门板/合页/支撑脚。
- 效果图/PNG 导出用 `withCleanScene()` 临时隐藏碰撞红框与对齐虚线（当前版本无选中框）。

**P2**：清理 `deskSide/deskShare/deskTop` 死字段，`underGlow` 点光源 120000→30000。模块化拆分评估后不做——单文件零构建是当前架构底线，拆模块会破坏该约束。

**验证**：50 个 tile、控制台 0 错误；正交三视图、确认单（684KB srcdoc）、PNG 导出（155KB dataURL）、CSV 内容、镜柜 BOM 均通过。task_plan 12 项勾选全部完成，HANDOFF 各问题标记已修复。

### 阶段 59：自动化自测发现并修复 NaN 几何（2026-12-12）

写页面内自动测试脚本（静态源码断言 + DOM 操作 + 截图字节指纹）逐项复验 15 项修复。
自测**发现一个手动验证漏掉的真 bug**：

- **现象**：选主柜后控制台刷 12 条 `BufferGeometry.computeBoundingBox/Sphere: NaN`，每次重建 +6 条。
- **定位**：动态 patch `THREE.BufferGeometry.prototype.setAttribute` 抓堆栈，指向
  `updateDimensions() → line()`。根因是阶段 58 新增的「镜底净距」标注直接写
  `line([mx,topY,...],[mx,y0,...])` 传裸数组，而 `line()` 内部 `setFromPoints`
  需要 `Vector3`——其它调用都先经 `V()` 转换，唯独这处漏了。
- **修复**：`line(V([...]),V([...]))`，NaN 警告归零。另清 `LABEL_ZH` 残留的 `deskSide` 映射。

**自测方法论教训**：
- 后台标签的 rAF 被节流，`drawImage(canvas)` / `toDataURL()` 读不到新帧，几何变化测不出——
  改用 harness 截图的**字节数**做指纹才可靠（basinDepth 150→260：106634→106575→110685）。
- 断言要按实际源码写（`,fp=footprint(m)` 而非 `const fp=footprint(m)`）；中文界面
  BOM 部件名是中文（`合页`），别拿英文名断言。
- 累积 19 个组件 + 旋转 90° 会让相机跟不上、画布空白——自测前清 localStorage 重来。

**最终：15/15 项通过，控制台零错误。**
