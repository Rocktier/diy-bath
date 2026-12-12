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
