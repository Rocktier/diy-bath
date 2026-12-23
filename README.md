# VanityLab Studio

参数化浴室柜 3D 工作台（Web 先行，零构建原生 ES Modules + 本地 Three.js r160，零外网）。

## 目录

| 目录 | 内容 | 状态 |
|---|---|---|
| `web/` | Web 应用主体（13+ 模块、本地贴图与依赖、Node 单测） | 已实现，本地全功能可用 |
| `desktop/` | Tauri v2 桌面壳（`EDITION` 注入 + 离线 License） | 脚手架，未编译/签名 |
| `mobile/`, `ios/`, `android/` | Capacitor iPad/Android 壳说明与占位 | 脚手架，未生成原生工程 |
| `macos/`, `windows/` | 桌面平台说明指针 | 说明 |

## 快速开始

```bash
node web/_serve.js        # http://127.0.0.1:8765/index.html
node --test web/tests/core.test.js   # 13/13
```

浏览器可用 `?edition=global_pro` 预览海外离线买断版。

## 台账与交接

- `HANDOFF.md` — 架构铁律与阶段接棒清单
- `DISCLOSURE.md` — **交付交代与风险清单（上线前必读）**
- `task_plan.md`、`findings.md`、`progress.md` — 规划 / 调研 / 进度台账
- `web/README.md`、`desktop/README.md`、`mobile/README.md` — 各端详情
