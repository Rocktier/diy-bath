// 发行版识别：cn_saas = 国内云订阅版；global_pro = 海外离线买断版。
// 宿主（Tauri/Capacitor）可在页面脚本执行前注入 window.__VANITYLAB_EDITION__；
// 浏览器开发可用 ?edition=global_pro 预览；默认 cn_saas。
export const EDITION_CN = 'cn_saas';
export const EDITION_GLOBAL = 'global_pro';

export function detectEdition() {
  const injected = globalThis.__VANITYLAB_EDITION__;
  if (injected === EDITION_CN || injected === EDITION_GLOBAL) return injected;
  if (typeof location !== 'undefined' && typeof URLSearchParams !== 'undefined') {
    const q = new URLSearchParams(location.search).get('edition');
    if (q === EDITION_CN || q === EDITION_GLOBAL) return q;
  }
  return EDITION_CN;
}

export function isCloudEdition(edition) { return edition !== EDITION_GLOBAL; }
export function isOfflineEdition(edition) { return edition === EDITION_GLOBAL; }

export function editionLabel(edition, lang = 'zh') {
  return edition === EDITION_GLOBAL
    ? (lang === 'zh' ? '海外买断版' : 'Global Pro (offline)')
    : (lang === 'zh' ? '国内门店云版' : 'China SaaS');
}
