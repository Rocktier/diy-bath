// 零依赖本地开发服务器：静态文件 + 阶段 61 SaaS API（内存 token + .data 文件存储）。
// 注意：生产请用 Cloudflare Workers / 阿里云轻量 + Postgres；本文件仅供本地闭环验收。
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = __dirname;
const dataDir = path.join(root, '.data');
const storeFile = path.join(dataDir, 'store.json');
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
function userIdOf(token) { return store.tokens[token] || ''; }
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
        store.tokens[t] = id; store.users[id] = { tier, since: Date.now() };
        persist();
        return json(res, 200, { ok: true, token: t, user: { id, tier } });
      } catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
    }
    if (p === '/api/me' && req.method === 'GET') {
      const id = userIdOf(token);
      return json(res, 200, id
        ? { ok: true, user: { id, tier: store.users[id]?.tier || 'trial' } }
        : { ok: false, error: 'unauthorized' });
    }
    if (p === '/api/subscribe' && req.method === 'POST') {
      const id = userIdOf(token);
      if (!id) return json(res, 401, { ok: false, error: 'unauthorized' });
      try {
        const b = await body(req);
        if (!['trial', 'guide', 'store'].includes(b.tier)) return json(res, 400, { ok: false, error: 'bad tier' });
        store.users[id].tier = b.tier; persist();
        return json(res, 200, { ok: true, tier: b.tier });
      } catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
    }
    if (p === '/api/projects' && req.method === 'GET') {
      const id = userIdOf(token);
      return json(res, 200, { ok: true, projects: id ? (store.projects[id] || []) : [], updatedAt: store.projects[id + ':at'] || 0 });
    }
    if (p === '/api/projects' && req.method === 'POST') {
      const id = userIdOf(token);
      if (!id) return json(res, 401, { ok: false, error: 'unauthorized' });
      try {
        const b = await body(req);
        if (!Array.isArray(b.projects)) return json(res, 400, { ok: false, error: 'bad projects' });
        store.projects[id] = b.projects;
        store.projects[id + ':at'] = Date.now();
        persist();
        return json(res, 200, { ok: true, updatedAt: store.projects[id + ':at'] });
      } catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
    }
    if (p === '/api/shares' && req.method === 'POST') {
      try {
        const b = await body(req);
        const id = crypto.randomBytes(8).toString('hex');
        store.shares[id] = { data: b.data, createdAt: Date.now() };
        persist();
        return json(res, 200, { ok: true, id, url: `/share.html?id=${id}` });
      } catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
    }
    const m = p.match(/^\/api\/shares\/([a-zA-Z0-9_-]+)$/);
    if (m && req.method === 'GET') {
      const s = store.shares[m[1]];
      return s ? json(res, 200, { ok: true, data: s.data, createdAt: s.createdAt })
        : json(res, 404, { ok: false, error: 'not found' });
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
  if (!file.startsWith(root) || file.startsWith(dataDir)) { res.writeHead(403); return res.end('no'); }
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(d);
  });
}).listen(8765, '127.0.0.1', () => console.log('serving on 8765'));
