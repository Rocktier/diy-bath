# Agent 交接文档（HANDOFF）

> **更新日期**：2026-12-19  
> **当前阶段**：✅ **阶段 60（Software Award 级内核与底座重构）已完成并通过单测与真实浏览器双轮验收**  
> **战略目标**：国内 SaaS（卫浴门店/源头厂订阅制）+ 国外买断制（macOS/Windows/iPad 独立软件），一套内核打穿 5 端。

---

## 1. 快速启动与验证命令

```bash
# 1. 运行核心内核单元测试（8/8 通过）
node --test web/tests/core.test.js

# 2. 启动本地零外网开发服务（默认 http://127.0.0.1:8765）
node web/_serve.js
```

---

## 2. 最新模块化架构地图（零构建原生 ES Modules）

```text
web/
├── index.html                  # 202 行极简语义入口 + importmap 本地 Three.js r160
├── styles/studio.css           # Apple/Linear 风格亮/暗双主题、毛玻璃浮岛、iPad 自适应
├── src/
│   ├── app.js                  # 总控引擎（状态、历史栈、拖拽/Gizmo、三标签检查器、导出）
│   ├── core/                   # 纯函数业务逻辑（零 DOM / 零 Three.js，100% Node 可测）
│   │   ├── units.js            # mm / 小数 in / 美标分数英寸 (1/16") 格式化与解析
│   │   ├── schema.js           # 参数 Schema、原创风格方案库（零第三方商标）、双语词典
│   │   ├── metrics.js          # 单一数据源（柜体/台面/台盆/镜柜/碰撞/贴墙约束）
│   │   ├── validate.js         # 工艺约束与一键修复（含包管柱/侧墙外探检测）
│   │   ├── bom.js              # 工厂板件级拆单（含面积/封边）+ 延米/面积实时报价 + CSV
│   │   └── dxf.js              # 零依赖 AutoCAD R12 2D 三视图与开孔 DXF 导出
│   ├── render/                 # Three.js r160 摄影棚级渲染与交互层
│   │   ├── studio.js           # 程序化 PMREMGenerator IBL 环境 + 建筑墙角/包管柱/水电点位
│   │   ├── materials.js        # 真实物理镜面/金属/釉面陶瓷 PBR + 本地 52 张贴图
│   │   ├── geometry.js         # 真凹陷台盆、鹅颈龙头、U 型避让抽屉、美式 Face-Frame
│   │   └── dimensions.js       # 3D 标注线 + HTML Overlay 原地点击改尺寸 + Smart Gizmos
│   └── ui/
│       ├── icons.js            # 统一 1.4px 线性 SVG 图标库
│       └── sheet.js            # 瑞士网格高定客户提案单 PDF + 微信分享长图海报
├── tests/core.test.js          # Node 原生单元测试套件
├── vendor/                     # 本地化 Three.js r160（零外网 CDN）
└── assets/textures/            # 52 张 512px 本地 PBR 贴图
```

---

## 3. 架构铁律（后续开发不可破坏）

1. **零外网可独立运行**：核心逻辑与渲染不得依赖任何外部 CDN；海外买断端必须在完全断网环境下 100% 可用。
2. **单一数据源**：任何新增尺寸、结构或五金参数必须先更新 `core/schema.js` 与 `core/metrics.js`，再由 `geometry.js`、`validate.js`、`dimensions.js`、`bom.js`、`dxf.js` 共同读取，并补充 `tests/core.test.js` 用例。
3. **绝对零第三方商标**：禁止在预设库、代码或导出物中重新引入 Kohler / TOTO / Roca 等第三方卫浴品牌名。
4. **双语与三制单位同步**：新增参数/BOM 项须同时覆盖 `zh`/`en` 与 `mm`/`in`/`frac`（避免英文 PDF 漏出中文词）。

---

## 4. 下一阶段商业化接棒清单（阶段 61–63）

### 阶段 61 · 国内 SaaS 变现闭环
- 接入极轻云后端（如 Cloudflare Workers / 阿里云轻量 + Postgres）：账号/微信扫码登录、订阅权益鉴权（体验版水印 vs 导购版 ¥599/年 vs 门店版 ¥1,980/年）、门店报价单模板与方案云同步。
- 生成客户微信免安装只读 3D 分享链接（单 JSON 方案直出 3D 预览页，促成门店转介绍与签单）。

### 阶段 62 · 国外买断制桌面发行（Tauri v2）
- 在 `macos/` 与 `windows/` 引入 **Tauri v2**（复用 `web/` 产物，包体 < 15MB，替代臃肿 Electron）。
- 增加构建环境变量 `EDITION=cn_saas | global_pro` 隔离国内微信/云端模块与国外纯离线买断体验。
- 接入 **Lemon Squeezy / Paddle** 支付与 **Ed25519 离线签名 License Key** 验证（支持 Indie \$89 / Pro \$199 买断 + 1 年更新）。
- macOS Universal 包完成 Developer ID 签名与 Apple Notarization 公证，准备 Product Hunt 与 Mac App Store 首发。

### 阶段 63 · iPad 门店谈单版（Capacitor）
- 在 `ios/`、`android/` 封装 Capacitor 壳，针对 iPad 横屏 + Apple Pencil 优化双指缩放、手势防误触与离线相册直存高定提案长图。
