# 法律与合规说明 / Legal & Trademark Compliance

## 零第三方商标声明 / Zero Third-Party Trademarks

自 **v1.0（阶段 60 架构重塑）** 起，VanityLab Studio 已**彻底移除所有第三方卫浴品牌商标名**，全部风格方案库均采用独立原创的建筑与室内设计流派命名（`Nordic Minimal`、`Japandi Wood`、`Architectural Dark`、`American Shaker`）：

- **不含**任何外部品牌商标名、产品系列名、Logo、照片或官方 CAD 数据。
- 所有 3D 几何均为通用参数化数学建模生成；所有 PBR 纹理均由 `tools/gen-textures.js` 或前端 Canvas 程序化生成。
- 满足 Apple App Store（Guideline 5.2.1）、Google Play、Microsoft Store 及全球独立买断发行的知识产权合规要求。

## 商业化发布前核查清单 / Pre-Release Checklist

1. 国内 SaaS 版：准备 ICP 备案（Web 端）、软件著作权登记（微信支付/应用市场必需）、隐私政策与用户协议。
2. 海外买断版：接入 Merchant of Record（如 Lemon Squeezy / Paddle）自动处理全球 VAT/销售税与合规发票；macOS 发布包完成 Developer ID 签名与 Apple Notarization 公证。
3. 开源许可：Three.js 遵循 MIT License，发布包的 About 页面应保留 MIT 版权声明。
4. 阶段 61 本地开发版：`/api/auth/mock` 仅用于演示，不收集真实身份信息；`web/.data/` 中的方案与分享 JSON 属本地模拟数据，禁止部署到公网。生产环境必须实现微信 OAuth 的用户授权、隐私政策告知、分享链接有效期与访问权限控制（含失效/撤销），并在服务端二次校验订阅权益。
