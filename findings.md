# 调研与技术发现：VanityLab Studio

## 1. 商业定位与双轨策略
- **国内市场（SaaS 订阅制）**：切入卫浴门店「90 秒现场出图 + 实时报价 + 高定提案单 + 工厂开料拆单」，分导购版（¥599/年）、门店旗舰版（¥1,980/年）、源头工厂贴牌版（¥1.28万–2.98万/年）。
- **国外市场（买断制）**：瞄准痛恨 SketchUp/Chief Architect 订阅制的欧美独立厨卫设计师与木工，提供 Indie（\$89）/ Pro（\$199）买断 + 1 年免费更新，采用美标分数英寸（`35 7/16"`）、美式 Face-Frame 前框、DXF/CutList 导出与离线 License 激活。
- **跨端技术底座**：统一 `web/src/core` 与 `web/src/render` 内核 → Web/PWA/小程序（国内 SaaS）+ **Tauri v2**（macOS/Win <15MB 买断桌面端）+ **Capacitor**（iPad 谈单版/Android）。

## 2. 阶段 60 架构与渲染升级沉淀（2026-12-19）
- **模块架构**：已彻底告别 2,621 行单文件巨石，重构为 13 个高内聚原生 ES Module（`web/src/core/`、`web/src/render/`、`web/src/ui/`、`web/src/app.js` + `web/styles/studio.css` + `web/tests/core.test.js`），零外部构建依赖且天然兼容后续 Vite/Tauri 封装。
- **渲染画质跃迁**：
  - 使用 Three.js r160 内置 `PMREMGenerator` 从程序化柔光箱场景实时烘焙 `scene.environment` IBL + `ACESFilmicToneMapping`，彻底根治金属发黑与镜面扁平问题。
  - 台下盆/台上盆改为中空 `ExtrudeGeometry` 环壁 + 真下沉盆底 + 溢水环 + 盆底镀铬下水器，龙头改为 `TubeGeometry` 弧形鹅颈弯管。
  - 上层抽屉支持真实 U 型避让凹槽盒体；支持美式 Face-Frame 前框；支持 L/U 型瓷砖/微水泥/木饰面墙角、包管柱与水电角阀点位。
- **交互与标注**：
  - 放弃模糊的 Canvas Sprite 文字，改用每帧 3D→2D 投影的 **HTML Overlay 高清可点击尺寸胶囊**（支持点击直接敲 `1050` 或 `36 1/2"` 回车修改），配合 3D **Smart Gizmos** 边面推拉手柄直接缩放宽/深/高。
- **视觉实测踩坑记录**：
  - `doorFrame()` / `flutes()` 挂在柜门合页枢轴 `pv` 上时，必须传入门板中心偏移 `cx = x - hx`，否则线框会以合页为轴探出柜体外侧（已修复并经截图验收）。
  - 落地柜左侧无需同时叠加柜高与总高两根紧邻竖线；深度标注应抬升至台面顶面高度 `hi` 避开底部快捷条；镜底净距放于镜体右侧外沿避免遮挡鹅颈龙头。
- **合规与打包**：
  - 彻底清除 Kohler / TOTO / Roca / Hansgrohe / GROHE / Dornbracht / Villeroy & Boch 七大第三方商标名，全部替换为原创建筑风格流派。
  - 修复 `web/package.json` 遗漏 `vendor/**/*` 导致的桌面打包白屏问题。

## 3. 核心代码目录地图
| 路径 | 职责 |
|------|------|
| `web/index.html` | 极简语义入口（202 行） |
| `web/styles/studio.css` | 亮/暗双主题、毛玻璃浮岛、iPad/移动端自适应样式 |
| `web/src/core/units.js` | `mm` / `in` / 美标分数英寸 (`1/16"`) 格式化与解析 |
| `web/src/core/schema.js` | 参数 Schema、默认值、纯风格方案库、双语词典、房间/报价默认配置 |
| `web/src/core/metrics.js` | 单一数据源几何、台面、镜柜布局、碰撞与贴墙约束 |
| `web/src/core/validate.js` | 工艺校验（盆胆深度、双盆、门抽宽、靠墙外探、包管柱干涉）+ 自动修复 |
| `web/src/core/bom.js` | 工厂板件拆单（含展开面积与封边米数）+ 门店动态报价 + 中英 CSV |
| `web/src/core/dxf.js` | 零依赖 AutoCAD R12 2D 三视图与开孔 DXF 导出 |
| `web/src/render/studio.js` | 程序化摄影棚 IBL 环境、三点布光、建筑墙角、包管柱与水电点位 |
| `web/src/render/materials.js` | 真实物理镜面、镀铬/黄铜/陶瓷釉面 PBR 与本地 52 张贴图 |
| `web/src/render/geometry.js` | 真凹陷台盆、鹅颈龙头、U 型避让抽屉、美式前框、镜柜/异形镜/侧柜 |
| `web/src/render/dimensions.js` | 3D 尺寸线 + HTML Overlay 原地点击改尺寸 + Smart Gizmos 推拉手柄 |
| `web/src/ui/sheet.js` | 瑞士网格高定客户提案单 PDF 与微信分享长图海报 |
| `web/src/app.js` | 总控引擎（状态、历史栈、交互拖拽、三标签检查器、全格式导出） |
| `web/tests/core.test.js` | Node 原生核心逻辑自动化单测（13 项全通过） |

## 4. 阶段 61–63 商业化落地沉淀（2026-12-21）
- **新增模块**：`core/entitlement.js`（三档权益）、`core/quote-template.js`（三套模板）、`core/state.js`（设计器/分享页共用规范化）、`core/edition.js`（cn_saas / global_pro）、`core/license.js`（WebCrypto Ed25519）、`cloud/client.js`、`ui/account.js`、`share.html` + `share.js`、`tools/license.mjs`；底座 `desktop/`（Tauri v2）与 `capacitor.config.json` / `mobile/`。
- **踩坑记录**：
  - Service Worker 的 cache-first 会缓存 `/api/` GET，导致云同步读到旧空响应；`sw.js` 升 v4 并排除 `/api/`。
  - `sheet.js` 中 `const wm = esc(watermark)` 写在 `esc` 声明前会触发 TDZ ReferenceError；声明顺序必须先 `esc`。
  - 首屏默认展示方案原本只写 `state`、不写 `projects[0].data`，导致云同步上传空文档；启动时补 `save()`。
  - 账号菜单 `$a('#accountBody')` 在 `#accountBody` 内部再找自身返回 null；子元素查询才用 `$a()`，容器本身用 `$()`。
  - Tauri v2 无法给配置自动创建的窗口追加 `initializationScript`；正确做法是配置 `"create": false`，在 `setup()` 用 `WebviewWindowBuilder::from_config(...).initialization_script(...)` 构建主窗口，保证 edition 与公钥在页面脚本前注入。
  - Capacitor 不会把打包期 `EDITION` 带进 WebView，需原生在 document start 注入 `window.__VANITYLAB_EDITION__` 与 `window.__VANITYLAB_LICENSE_PUB__`。
- **鸿蒙端**：主线跳过，交接文档 `C:\Users\Dang\Desktop\VanityLab-鸿蒙交接.md`。
