# 进度日志：VanityLab Studio

## 历史里程碑归档（阶段 1–59 · 2026-11-17 至 2026-12-12）
| 阶段范围 | 核心产出 | 关键提交 |
|---------|---------|---------|
| 阶段 1–17 | Three.js 单文件原型、SketchUp 初轮对标、本地 52 张 PBR 贴图与 Three.js 本地化（零外网）、多方案持久化 | — |
| 阶段 36–57 | `cabinetMetrics()` 单一数据源、全系列镜柜/异形镜、子母抽、Grok 复核落地 | `0ded387`, `7ea50fd`, `3074361` |
| 阶段 58–59 | 行业与 SketchUp 严苛体检、退回重修 `R1–R8` 及 `N1–N3`/`F1–F2` 清零复审通过 | `1bb84b5`, `ffe20cd`, `e39a1cd` |

---

## 会话：2026-12-19 · 阶段 60 Software Award 级内核与底座重构（✅ 验收通过）

### 1. 全维度评审与商业规划
- 按 Apple Design Award / Shapr3D / SketchUp 标准完成四维审计与「国内 SaaS + 国外买断制」跨客户端商业路线设计。

### 2. 底座与内核重塑执行
- **架构解耦**：将 2,621 行单文件 `web/index.html` 重构为 13 个纯净原生 ES Modules（`web/src/core/`、`web/src/render/`、`web/src/ui/`、`web/src/app.js`）+ `web/styles/studio.css`，入口精简至 202 行；新增 `web/tests/core.test.js`（`node --test` 8/8 通过）。
- **商业合规与打包修复**：彻底移除 7 个第三方卫浴商标名，改为原创建筑风格方案库；修复 `web/package.json` 遗漏 `vendor/**/*` 打包 Bug；更新 `web/sw.js` 为 `vanitylab-v3` 与 `web/LEGAL.md`。
- **渲染与几何跃迁**：新增程序化摄影棚 IBL（`PMREMGenerator`）与 `ACESFilmicToneMapping`、真物理反光镜面、中空真凹陷陶瓷盆体、鹅颈弧形龙头、上抽 U 型下水避让槽、美式 Face-Frame 前框、L/U 型建筑墙面、包管柱与水电点位。
- **交互与变现闭环**：实现 SketchUp/Shapr3D 级 Retina HTML Overlay 可点击原地修改尺寸胶囊、3D Smart Gizmos 边面推拉手柄、公英制+美标分数英寸（`1/16"`）、亮/暗双主题、极简 4 组顶栏、动态报价引擎、工厂板件拆单、AutoCAD R12 2D DXF 导出、瑞士网格高定客户提案单 PDF 与微信分享长图。

### 3. 真实浏览器双轮视觉与功能验收（`http://127.0.0.1:8765/`）
- **首轮实测**：0 Console Error / 0 404；验证 U 型抽屉开合、L 型左墙、实时报价与 23 行工厂开料表、Pro Dark + EN + 分数英寸 + American Shaker 36" 与提案单预览全部通过；抓出 3 项视觉/细节瑕疵（Shaker 门板线框以合页偏移居中、标注胶囊轻微重叠、英文 BOM 残留部分中文边封/五金词）。
- **二轮修复复测**：修复 `doorFrame`/`flutes` 居中偏移 `cx = x - hx`、重构标注位置消除一切重叠、补全英文 BOM 与报价表全量双语；复测截图（`final_step_64.png`）确认闭门严丝合缝、标注零重叠、0 报错通过验收。

---

## 会话：2026-12-21 · 阶段 61 国内 SaaS 闭环（本地开发版 · commit 22d1997，已推送）

- 拉取远端 `dc67f0d`（Gemini 阶段 60 模块化重构），按其 HANDOFF 接棒阶段 61；用户确认走国内 SaaS 路线。
- 新增纯内核：`core/entitlement.js`（三档权益与水印）、`core/quote-template.js`（三套报价模板）、`core/state.js`（设计器与分享页共用的规范化入口），并接入 `DEFAULT_PRICING.templateId` 与中英 I18N。
- 云客户端 `cloud/client.js`：同源 `/api` 优先，断网退化为 localStorage；`_serve.js` 增加零依赖本地 API（mock 登录/订阅/方案同步/分享/登出），数据写 `web/.data/`，新增 `.gitignore`。
- UI：顶栏账号菜单（套餐卡/登录/同步/分享）、体验版水印（提案单 PDF、微信长图、4K PNG 与画布）、GLB/CSV/成本/模板门禁；报价页模板切换；`share.html` + `share.js` 只读 3D 页（在线 `?id=` 与离线 `?d=` 两种）。
- 修复：`wireAccountMenu` 选择器作用域错误导致水印未初始化；`sheet.js` 变量 TDZ；`sw.js` 缓存 `/api/` 导致云同步读到空响应（改 v4 并排除 API）；启动时未把默认方案写入当前方案导致上传空文档。
- 验证：`node --test web/tests/core.test.js` 11/11；真实浏览器 0 控制台错误，云同步 1 方案/2 组件，体验版 PDF 带水印、导购版分享/门店版模板与成本权限、在线与离线只读分享页均通过。
- 生产接棒：mock 登录→微信扫码 + 服务端签名 token；`.data`→Workers/D1 或轻量云 + Postgres；支付回调与订阅到期；权益必须服务端二次校验（详见 HANDOFF.md）。

---

## 会话：2026-12-21 · 阶段 62–63 桌面 / iPad 发行底座（commit fff89e9，已推送）

### 阶段 62 · Tauri v2 + 离线 License
- `core/edition.js`：读宿主注入 `window.__VANITYLAB_EDITION__`，浏览器可用 `?edition=` 预览；`global_pro` 隐藏云菜单、不发 `/api`。
- `core/license.js`：WebCrypto Ed25519 验签与到期校验；`web/tools/license.mjs` 提供 keygen / sign（私钥仅环境变量或本地文件，已 gitignore）；账号菜单可导入 License 文件。
- `desktop/`：Tauri v2 壳（`frontendDist: ../web`、`devUrl: 127.0.0.1:8765`），`build.rs` 把 `EDITION` 与可选的 `VANITYLAB_LICENSE_PUB` 编译进二进制，`lib.rs` 用 `WebviewWindowBuilder::from_config(...).initialization_script()` 在文档启动前注入；`build.mjs` 暂存 web 产物并按 edition 构建；`macos/README.md`、`windows/README.md` 为平台指针。
- 待接棒：支付渠道密钥/webhook、公钥注入生产构建、Developer ID 签名与 Notarization、Windows 签名、商店材料。

### 阶段 63 · Capacitor iPad 壳
- `capacitor.config.json`（webDir `web`）、`mobile/README.md`、`mobile/EDITION.md`、`ios/README.md`、`android/README.md`；原生目录保留 `.gitkeep`。
- 待接棒：原生相册保存、iPad 真机手势/安全区验证、上架。

### 鸿蒙
- 按用户要求本轮跳过；交接文档已写到 `C:\Users\Dang\Desktop\VanityLab-鸿蒙交接.md`（仅关键文件指针与铁律）。

### 验证
- `node --test web/tests/core.test.js` 13/13；`?edition=global_pro` 浏览器实测：0 控制台错误、云按钮隐藏、License 导入入口可见、水印生效；Node 生成密钥对 / 浏览器侧 Ed25519 验签交叉通过。
- Tauri/Capacitor 壳仅完成配置与脚本，未执行 cargo/npm install，未做真机或签名验证。

---

## 会话：2026-12-24 · 交付交代补充（已并入 HANDOFF）
- 交付交代与风险清单直接写入 `HANDOFF.md`（战略变更、演示态登录与前端门禁不可上线、Tauri/Capacitor 未编译未真机、顺带修复的既有缺陷、本地环境清理与鸿蒙跳过）；删除独立的 `DISCLOSURE.md` 避免重复。
- 同步修正 `HANDOFF.md` 顶部日期/单测数/架构地图，以及根目录 `README.md` 的台账指针。

---

## 会话：2026-12-27 · 阶段 61P 服务端权益硬化（本地闭环，已推送）

拉取远端 `ffe20cd..17c2c8d`（8 提交，阶段 60–63 底座与交付交代；阶段 58–59 的 R1–R8 复审已由 `e39a1cd` 闭环）。按 HANDOFF §5.2 落地可本地完成的生产化前置项：

- **服务端权益二次校验**：`web/_serve.js` 通过 `require('./src/core/entitlement.js')`（Node 24 支持 require ESM）直接复用前端权益内核，杜绝两套口径漂移；`/api/projects` 需 `cloud`、`/api/shares` 需 `share`，新增 `/api/entitlement` 查询，拒绝时返回 403 `ENTITLEMENT`。
- **会话有效期**：token 由字符串改为 `{uid, expiresAt}`，7 天过期即失效并清理；`/api/me` 返回 `features` 与 `expiresAt`。
- **分享链接有效期与撤销**：`POST /api/shares` 支持 `ttlHours`（默认 72h、上限 30 天），过期 `GET` 返回 410 并清理；`DELETE /api/shares/:id` 仅 owner 可撤销，撤销后 404。`cloud/client.js` 补 `entitlement()` / `revokeShare()` / `ttlHours`。
- **可测性**：`_serve.js` 支持 `PORT` 与 `VANITYLAB_DATA_DIR` 环境变量；新增 `web/tests/api.test.js`（独立端口 + 临时目录，3 项覆盖三档权益门禁、token 过期、分享过期与撤销）。

验证：`node --test web/tests/core.test.js` 13/13、`node --test web/tests/api.test.js` 3/3；真实浏览器清 SW 缓存后 Studio 0 控制台错误；全流程实测体验版 403、门店版登录→云同步→建 2h 分享→撤销后 404 全通过。

仍待生产接棒：微信扫码 OAuth、支付回调、生产云数据库、服务端水印二次保障（详见 HANDOFF §5.2）。

---

## 会话：2026-12-22 · 拉取远端 `9f20eed`、审查隐患与写入全端方法论
- 先前本机未提交多端草稿已安全存入 `git stash`（`pre-pull-local-scaffolds-20261222`），fast-forward 拉取 `origin/main` @ `9f20eed`。
- 运行 `node --test web/tests/core.test.js`：**13/13 通过**。
- 严苛审查 `22d1997..9f20eed`，定位 **7 项隐患（`A1–A7`）**：Tauri 缺失实体图标文件、打包未按白名单排除 `_serve.js`/`tests/`、缺 `.github/workflows/` CI 工作流、买断 License `exp` 语义错位、`POST /api/shares` 缺鉴权与 `startsWith` 缺 `path.sep`、`csp: null`、Capacitor iOS `contentInset`/iPad 模式未优化。
- 按用户要求更新 [HANDOFF.md](./HANDOFF.md) 与 [task_plan.md](./task_plan.md)：明确鸿蒙本机不做（仅提供专职鸿蒙 Agent 指导建议），并写入 Phase A–D 详细可执行方法论。

---

## 会话：2026-12-24 · 阶段 64 清零 A1–A7 + SketchUp 4 大招牌能力（✅ 验收通过）
- **A1–A7 全量落地**：
  - `scripts/gen-icons.mjs` 生成 `desktop/src-tauri/icons/icon.png`（512×512）；
  - `scripts/sync-web.mjs` 白名单同步（含 `share.html`，排除 `_serve.js`/`tests/`/`tools/`）→ `dist-web/`；更新 `tauri.conf.json`、`desktop/scripts/build.mjs`、`capacitor.config.json`；
  - 新增 `.github/workflows/` 三条云端工作流（`ci-core.yml` / `build-desktop.yml` / `build-mobile.yml`，不含鸿蒙）；
  - 升级 `core/license.js` 为买断制「永久可用 + `updatesUntil`」语义并支持 `indie`/`pro`；
  - 与远端阶段 61P 合并保留 `_serve.js` 完整权益二次校验（Token TTL + 分享过期/撤销 + 12 字节随机 ID + `root + path.sep` 路径边界）；配置 Tauri 白名单 CSP；优化 iOS `contentInset: "never"` 与 iPad 桌面模式。
- **SketchUp 4 大招牌能力落地**：
  - 新增纯内核 `web/src/core/vcb.js`（VCB 绝对/增量/分数英寸解析 + 左右墙与相邻组件净距计算）；
  - 升级 `dimensions.js`（红/橙虚线净距卷尺推理胶囊 + 防重叠/防 `#ctxbar` 遮挡）、`app.js` / `index.html` / `studio.css`（VCB `#vcbBox` 盲敲数字、`#xrayBtn`/`K` 键 X 光透视、`#edgesBtn` 施工图黑色建筑轮廓线、方向键红绿推理锁轴）；
  - 升级 `web/sw.js` 为 `vanitylab-v5` 修复旧 HTML 缓存错位，并补 `applyRoom()` 触发 `dimCtrl.rebuild()`。
- **验证**：`node --test web/tests/core.test.js` **15/15 通过**、`node --test web/tests/api.test.js` **3/3 通过**；`node --check` 与 `sync-web.mjs --check`（9/9）全绿；真实浏览器多轮实测（0 控制台错误 / 0 失败请求 / 0 标注胶囊重叠）。
