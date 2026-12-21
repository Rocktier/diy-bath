// 账号菜单：体验版 / 导购版 / 门店版 + 云同步 + 只读分享入口。
import { planCards, tierLabel, normalizeTier } from '../core/entitlement.js';

export function tierBadge(tier, lang = 'zh') {
  const t = normalizeTier(tier);
  return `<span class="tier-badge ${t}">${tierLabel(t, lang)}</span>`;
}

export function accountMenuHtml(session, lang = 'zh') {
  const zh = lang === 'zh';
  const signed = !!session.token;
  const plans = planCards(lang).map(p => `
    <button class="btn ghost plan ${p.id === normalizeTier(session.tier) ? 'on' : ''}" data-plan="${p.id}">
      <span><b>${p.name}</b><small>${p.note}</small></span><em>${p.price}</em>
    </button>`).join('');

  return `
    <div class="menu-row">
      <span>${zh ? '当前版本' : 'Current plan'}</span>${tierBadge(session.tier, lang)}
    </div>
    ${signed ? '' : `
      <div class="menu-row">
        <span>${zh ? '开发模式登录' : 'Dev sign-in'}</span>
        <select id="devTier"><option value="trial">${zh ? '体验版' : 'Trial'}</option>
          <option value="guide">${zh ? '导购版 ¥599/年' : 'Guide $599/yr'}</option>
          <option value="store">${zh ? '门店版 ¥1,980/年' : 'Store $1,980/yr'}</option></select>
      </div>
      <button class="btn primary" id="loginDev" style="width:100%;margin-bottom:8px">${zh ? '登录 / 开通' : 'Sign in / Upgrade'}</button>`}
    <div class="menu-divider"></div>
    <div class="sect">${zh ? '选择版本' : 'Choose your plan'}</div>
    <div class="plan-list">${plans}</div>
    <div class="menu-divider"></div>
    <button class="btn" id="cloudPush" style="width:100%;margin-bottom:6px">${zh ? '上传方案到云端' : 'Upload plans'}</button>
    <button class="btn" id="cloudPull" style="width:100%;margin-bottom:6px">${zh ? '从云端下载方案' : 'Download plans'}</button>
    <button class="btn" id="shareLink" style="width:100%;margin-bottom:6px">${zh ? '生成只读 3D 分享链接' : 'Read-only 3D link'}</button>
    ${signed ? `<button class="btn ghost" id="logoutBtn" style="width:100%">${zh ? '退出登录' : 'Sign out'}</button>` : ''}
  `;
}
