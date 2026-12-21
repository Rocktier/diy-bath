# VanityLab Studio

参数化浴室柜 3D 工作台：原生 ES Modules + 本地 Three.js r160，零构建、零外网。内部 mm，界面中/英双语言，单位 mm / 小数英寸 / 美标分数英寸。两种发行版：`cn_saas`（国内云订阅）与 `global_pro`（海外离线买断，Ed25519 License）；浏览器开发可用 `?edition=global_pro` 预览。

## 运行

```bash
node web/_serve.js        # 从仓库根目录执行
# 打开 http://127.0.0.1:8765/index.html
```

必须用服务器访问（Chromium 禁止 `file://` 加载 ES Module）。`assets/textures/` 与 `vendor/` 全部本地化，断网可用。

## 阶段 61 · 国内 SaaS 闭环（本地开发版）

- **账号与权益**：顶栏「◎」打开账号菜单。开发模式可切换体验版 / 导购版（¥599/年）/ 门店版（¥1,980/年）；演示环境走 `/api/auth/mock` 与 `/api/subscribe`，真实微信扫码登录与支付待接生产后端。
- **水印**：体验版出图（提案单 PDF、微信长图、4K PNG）自动带水印；导购版起去水印。
- **云同步**：门店版可上传/下载方案到 `/api/projects`，数据落 `web/.data/store.json`（已 gitignore）。断网时自动退化为 localStorage 备份。
- **只读分享**：导购版起生成 `/share.html?id=…` 只读 3D 预览链接；无后端时用 `?d=` 把方案 JSON 编码进 URL，同样可离线打开。
- **报价模板**：报价页可切「高定提案 / 门店报价单 / 工厂拆单」，模板控制提案单的版式、报价明细与开料表显隐；成本与毛利视图仅门店版可用。

本地 API：`/api/health`、`/api/auth/mock`、`/api/me`、`/api/subscribe`、`/api/projects`、`/api/shares`、`/api/logout`。Service Worker 已排除 `/api/`，避免读到过期响应。

## 阶段 62 · 海外离线买断版

- `core/edition.js` 读宿主注入的 `window.__VANITYLAB_EDITION__`；`global_pro` 隐藏云账号菜单、不发 `/api` 请求。
- `core/license.js` 用 WebCrypto 校验 Ed25519 签名与有效期；公钥由宿主注入 `window.__VANITYLAB_LICENSE_PUB__`，未注入时按体验版处理。账号菜单可导入 license 文件。
- 签发工具：`node web/tools/license.mjs keygen [privateOut]` 与 `node web/tools/license.mjs sign --tier store --days 365`（私钥走环境变量或本地文件，不入库）。
- Tauri v2 壳在 `desktop/`；`EDITION=cn_saas|global_pro` 由 `desktop/scripts/build.mjs` 注入；`macos/`、`windows/` 是平台指针。支付、签名/公证、商店材料待接棒。

## 核心能力

- 组件库与风格方案库、拖入/数值定位/旋转、贴墙约束与碰撞检测。
- 三模式（设计 / 施工图 / 效果图）、正交三视图、点击尺寸原地修改、Smart Gizmo。
- 真实台面开孔、盆体/龙头/导轨/抽屉盒体几何、52 张本地 PBR 贴图、棚拍 IBL。
- 工厂级板件拆单 BOM、动态报价、AutoCAD R12 DXF、GLB、4K PNG、提案单 PDF、微信长图。
- 中英双语与三制单位；亮/暗双主题；多方案 localStorage 持久化与撤销重做。

## 架构

```
index.html              入口（importmap + 语义骨架）
share.html              只读 3D 分享页
styles/studio.css       亮/暗主题、浮岛面板、账号与水印样式
src/app.js              总控引擎
src/core/               纯函数内核（schema / units / metrics / validate / bom / dxf / state / entitlement / quote-template）
src/render/             studio / materials / geometry / dimensions
src/cloud/client.js     SaaS API 客户端（同源优先，离线退化）
src/ui/                 icons / sheet / account
tests/core.test.js      Node 原生单测（node --test）
```

铁律：核心逻辑零 DOM / 零 Three.js，全部可在 Node 单测；新参数先改 `core/schema.js` 与 `core/metrics.js`，再同步渲染、校验、BOM、DXF 与测试；不使用任何第三方卫浴品牌名；新增文案同步 `zh`/`en` 与 `mm`/`in`/`frac`。

## 验证

```bash
node --test web/tests/core.test.js   # 13/13
```

## 待办

- **61P 生产化**：微信扫码登录、云后端（Workers/D1 或轻量云 + Postgres）、支付回调与订阅到期、服务端权益校验。
- **62 收尾**：Lemon Squeezy / Paddle 支付、License 公钥注入构建、Developer ID 签名与 Notarization、Windows 代码签名、商店材料。
- **63 收尾**：Capacitor 原生相册保存、iPad 真机手势与安全区验证、上架。
- 鸿蒙端由专门 Agent 接手，本轮跳过；交接文档在桌面 `VanityLab-鸿蒙交接.md`。
- `web/package.json` 仍保留 Electron 脚本；`main.js` 在 `file://` 下加载 ESM 受限，桌面发行以 `desktop/` 的 Tauri 为准。
