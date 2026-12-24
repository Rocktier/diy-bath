// 零依赖本地开发服务器：静态文件 + 阶段 61P 服务端权益校验 API（.data 文件存储）。
// 注意：生产请用 Cloudflare Workers / 阿里云轻量 + Postgres + 微信 OAuth + 支付回调；
// 本文件把「前端门禁仅作体验」补成服务端二次校验，便于本地闭环验收与生产对齐。
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
// 与前端共用同一份权益内核（Node 24 支持 require(esm)），杜绝两套口径漂移
const { TIERS, canUse } = require('./src/core/entitlement.js');
const root = __dirname;
const port = +(process.env.PORT || 8765);
const dataDir = process.env.VANITYLAB_DATA_DIR || path.join(root, '.data');
const storeFile = path.join(dataDir, 'store.json');
const TOKEN_TTL = 7 * 24 * 3600 * 1000;      // 会话 7 天
const SHARE_TTL = 72 * 3600 * 1000;          // 分享默认 72 小时
const SHARE_TTL_MAX = 720 * 3600 * 1000;     // 分享最长 30 天
fs.mkdirSync(dataDir, { recursive: true });
let store = { users: {}, tokens: {}, projects: {}, shares: {} };
try { store = Object.assign(store, JSON.parse(fs.readFileSync(storeFile, 'utf8'))); } catch (e) {}
const persist = () => fs.writeFileSync(storeFile, JSON.stringify(store));

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'
};

function tokenOf(req, url) {
  const h = req.headers.authorization || '';
  return (h.startsWith('Bearer ') ? h.slice(7) : '') || url.searchParams.get('token') || '';
}
// token 记录 { uid, expiresAt }，过期立即失效并清理
function userIdOf(token) {
  const rec = store.tokens[token];
  if (!rec) return '';
  const uid = typeof rec === 'string' ? rec : rec.uid;
  const exp = typeof rec === 'object' ? rec.expiresAt : 0;
  if (exp && exp < Date.now()) { delete store.tokens[token]; persist(); return ''; }
  return uid || '';
}
function requireFeature(token, feature) {
  const id = userIdOf(token);
  const tier = store.users[id]?.tier || 'trial';
  return canUse(tier, feature) ? { id, tier } : null;
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function body(req) {
  return new Promise((resolve, reject) => {
    let s = '', n = 0;
    req.on('data', c => { n += c.length; if (n > 8e6) { reject(new Error('too large')); req.destroy(); } else s += c; });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(e); } });
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:8765');
  let p = decodeURIComponent(url.pathname);

  // ---------- SaaS API ----------
  if (p.startsWith('/api/')) {
    const token = tokenOf(req, url);
    if (p === '/api/health' && req.method === 'GET') return json(res, 200, { ok: true, phase: 61 });
    if (p === '/api/auth/mock' && req.method === 'POST') {
      try {
        const b = await body(req);
        const tier = ['trial', 'guide', 'store'].includes(b.tier) ? b.tier : 'trial';
        const t = 'dev-' + crypto.randomBytes(12).toString('hex');
        const id = 'u-' + crypto.randomBytes(6).toString('hex');
        const expiresAt = Date.now() + TOKEN_TTL;
        store.tokens[t] = { uid: id, expiresAt };
        store.users[id] = { tier, since: Date.now() };
        persist();
        return json(res, 200, { ok: true, token: t, expiresAt,
          user: { id, tier }, features: TIERS[tier].features });
      } catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
    }
    if (p === '/api/me' && req.method === 'GET') {
      const id = userIdOf(token);
      return json(res, 200, id
        ? { ok: true, user: { id, tier: store.users[id]?.tier || 'trial' },
            features: TIERS[store.users[id]?.tier || 'trial'].features,
            expiresAt: store.tokens[token]?.expiresAt || 0 }
        : { ok: false, error: 'unauthorized' });
    }
    // 服务端权益查询：前端门禁仅作体验，真实门禁以本接口/各 API 的二次校验为准
    if (p === '/api/entitlement' && req.method === 'GET') {
      const id = userIdOf(token), tier = store.users[id]?.tier || 'trial';
      return json(res, 200, { ok: true, tier, features: TIERS[tier].features,
        expiresAt: store.tokens[token]?.expiresAt || 0 });
    }
    if (p === '/api/subscribe' && req.method === 'POST') {
      const id = userIdOf(token);
      if (!id) return json(res, 401, { ok: false, error: 'unauthorized' });
      try {
        const b = await body(req);
        if (!['trial', 'guide', 'store'].includes(b.tier)) return json(res, 400, { ok: false, error: 'bad tier' });
        store.users[id].tier = b.tier; persist();
        return json(res, 200, { ok: true, tier: b.tier, features: TIERS[b.tier].features });
      } catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
    }
    if (p === '/api/projects' && (req.method === 'GET' || req.method === 'POST')) {
      const auth = requireFeature(token, 'cloud');
      if (!auth) return json(res, 403, { ok: false, error: 'cloud sync requires store tier', code: 'ENTITLEMENT' });
      if (req.method === 'GET') {
        return json(res, 200, { ok: true, projects: store.projects[auth.id] || [],
          updatedAt: store.projects[auth.id + ':at'] || 0 });
      }
      try {
        const b = await body(req);
        if (!Array.isArray(b.projects)) return json(res, 400, { ok: false, error: 'bad projects' });
        store.projects[auth.id] = b.projects;
        store.projects[auth.id + ':at'] = Date.now();
        persist();
        return json(res, 200, { ok: true, updatedAt: store.projects[auth.id + ':at'] });
      } catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
    }
    if (p === '/api/shares' && req.method === 'POST') {
      const auth = requireFeature(token, 'share');
      if (!auth) return json(res, 403, { ok: false, error: 'share requires guide tier', code: 'ENTITLEMENT' });
      try {
        const b = await body(req);
        const ttl = Math.max(3600 * 1000, Math.min(SHARE_TTL_MAX, (+b.ttlHours || 72) * 3600 * 1000));
        const id = crypto.randomBytes(12).toString('hex');
        const now = Date.now();
        store.shares[id] = { data: b.data, owner: auth.id, createdAt: now, expiresAt: now + ttl };
        persist();
        return json(res, 200, { ok: true, id, expiresAt: now + ttl, url: `/share.html?id=${id}` });
      } catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
    }
    const m = p.match(/^\/api\/shares\/([a-zA-Z0-9_-]+)$/);
    if (m) {
      const s = store.shares[m[1]];
      if (req.method === 'DELETE') {
        const id = userIdOf(token);
        if (!s) return json(res, 404, { ok: false, error: 'not found' });
        if (s.owner !== id) return json(res, 403, { ok: false, error: 'not owner' });
        delete store.shares[m[1]]; persist();
        return json(res, 200, { ok: true });
      }
      if (req.method === 'GET') {
        if (!s) return json(res, 404, { ok: false, error: 'not found' });
        if (s.expiresAt && s.expiresAt < Date.now()) {
          delete store.shares[m[1]]; persist();
          return json(res, 410, { ok: false, error: 'share expired' });
        }
        return json(res, 200, { ok: true, data: s.data, createdAt: s.createdAt, expiresAt: s.expiresAt });
      }
    }
    if (p === '/api/logout' && req.method === 'POST') {
      if (token) delete store.tokens[token];
      persist();
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { ok: false, error: 'no such api' });
  }

  // ---------- 静态文件 ----------
  if (p === '/') p = '/index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root + path.sep) || file.startsWith(dataDir + path.sep) || file === dataDir) { res.writeHead(403); return res.end('no'); }
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(d);
  });
}).listen(port, '127.0.0.1', () => console.log('serving on ' + port));
