// 国内 SaaS 云客户端：同源 /api 优先，断网或本地无后端时自动退化为本地方案。
// 真实微信扫码与支付接入时，只需替换 loginMock / subscribe，业务层接口不变。
const SESSION_KEY = 'vanitylab-session-v2';
const LOCAL_SYNC_KEY = 'vanitylab-cloud-projects-v2';

export function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (s && typeof s === 'object') return { token: s.token || '', tier: s.tier || 'trial', user: s.user || '' };
  } catch (e) {}
  return { token: '', tier: 'trial', user: '' };
}

export function saveSession(s) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {}
}

export function clearSession() {
  try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
}

export class CloudClient {
  constructor(base = '/api') { this.base = base.replace(/\/$/, ''); }

  async request(path, { method = 'GET', body, token } = {}) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const r = await fetch(`${this.base}${path}`, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body)
      });
      if (!r.ok) return { ok: false, status: r.status };
      return await r.json();
    } catch (e) {
      return { ok: false, offline: true, error: String(e?.message || e) };
    }
  }

  // 开发模式登录；生产实现为微信扫码后把后端签发的 token 交给 saveSession()
  loginMock(tier) { return this.request('/auth/mock', { method: 'POST', body: { tier } }); }
  me(token) { return this.request('/me', { token }); }
  entitlement(token) { return this.request('/entitlement', { token }); }
  subscribe(token, tier) { return this.request('/subscribe', { method: 'POST', body: { tier }, token }); }
  pull(token) { return this.request('/projects', { token }); }
  push(token, projects) { return this.request('/projects', { method: 'POST', body: { projects }, token }); }
  createShare(token, data, ttlHours = 72) { return this.request('/shares', { method: 'POST', body: { data, ttlHours }, token }); }
  getShare(id) { return this.request(`/shares/${encodeURIComponent(id)}`); }
  revokeShare(token, id) { return this.request(`/shares/${encodeURIComponent(id)}`, { method: 'DELETE', token }); }

  shareUrl(id) { return `${location.origin}${location.pathname.replace(/index\.html$/, '')}share.html?id=${encodeURIComponent(id)}`; }

  // 无后端时也能生成只读链接：方案 JSON 直接编码进 URL（适合演示/小方案）
  localShareUrl(data) {
    const payload = btoa(encodeURIComponent(JSON.stringify(data)));
    return `${location.origin}${location.pathname.replace(/index\.html$/, '')}share.html?d=${encodeURIComponent(payload)}`;
  }

  pullLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_SYNC_KEY) || '[]'); } catch (e) { return []; }
  }
  pushLocal(projects) {
    try { localStorage.setItem(LOCAL_SYNC_KEY, JSON.stringify(projects)); return true; } catch (e) { return false; }
  }
}
