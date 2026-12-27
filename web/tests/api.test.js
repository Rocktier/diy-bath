// 阶段 61P：服务端权益校验、会话有效期、分享链接过期与撤销的自动化验收。
// 在独立端口与临时数据目录启动 _serve.js，不污染开发数据。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 18765;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'vl-api-'));
let child;

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/api/health`);
      if (r.ok) return;
    } catch (e) {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('server not ready');
}
async function api(p, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`http://127.0.0.1:${PORT}${p}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: r.status, json: await r.json() };
}

test.before(async () => {
  child = spawn(process.execPath, [path.join(__dirname, '..', '_serve.js')], {
    env: { ...process.env, PORT: String(PORT), VANITYLAB_DATA_DIR: DATA },
    stdio: 'ignore'
  });
  await waitReady();
});
test.after(() => {
  if (child) child.kill();
  try { fs.rmSync(DATA, { recursive: true, force: true }); } catch (e) {}
});

test('服务端权益校验：体验版不可云同步/建分享，导购可分享不可同步，门店全开', async () => {
  const trial = (await api('/api/auth/mock', { method: 'POST', body: { tier: 'trial' } })).json;
  const guide = (await api('/api/auth/mock', { method: 'POST', body: { tier: 'guide' } })).json;
  const store = (await api('/api/auth/mock', { method: 'POST', body: { tier: 'store' } })).json;

  assert.equal(trial.features.includes('share'), false);
  assert.equal((await api('/api/projects', { method: 'POST', token: trial.token, body: { projects: [] } })).status, 403);
  assert.equal((await api('/api/shares', { method: 'POST', token: trial.token, body: { data: {} } })).status, 403);

  assert.equal((await api('/api/shares', { method: 'POST', token: guide.token, body: { data: { modules: [] } } })).status, 200);
  assert.equal((await api('/api/projects', { method: 'POST', token: guide.token, body: { projects: [] } })).status, 403);

  assert.equal((await api('/api/projects', { method: 'POST', token: store.token, body: { projects: [{ id: 'p1' }] } })).status, 200);
  const pulled = await api('/api/projects', { token: store.token });
  assert.equal(pulled.json.projects.length, 1);
  const ent = await api('/api/entitlement', { token: store.token });
  assert.equal(ent.json.tier, 'store');
  assert.ok(ent.json.features.includes('cloud'));
});

test('会话 token 有有效期，过期后被服务端拒绝', async () => {
  const login = (await api('/api/auth/mock', { method: 'POST', body: { tier: 'store' } })).json;
  assert.ok(login.expiresAt > Date.now());
  assert.equal((await api('/api/me', { token: login.token })).status, 200);
  // 直接把该 token 的 expiresAt 改为过去，验证服务端拒绝并失效
  const file = path.join(DATA, 'store.json');
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  s.tokens[login.token].expiresAt = Date.now() - 1000;
  fs.writeFileSync(file, JSON.stringify(s));
  // 进程内 store 仍缓存旧对象，重启服务以读取过期 token
  child.kill();
  child = spawn(process.execPath, [path.join(__dirname, '..', '_serve.js')], {
    env: { ...process.env, PORT: String(PORT), VANITYLAB_DATA_DIR: DATA },
    stdio: 'ignore'
  });
  await waitReady();
  const me = await api('/api/me', { token: login.token });
  assert.equal(me.json.ok, false);
  assert.equal((await api('/api/projects', { method: 'POST', token: login.token, body: { projects: [] } })).status, 403);
});

test('分享链接支持有效期与撤销，过期返回 410、撤销后 404', async () => {
  const store = (await api('/api/auth/mock', { method: 'POST', body: { tier: 'store' } })).json;
  const created = (await api('/api/shares', {
    method: 'POST', token: store.token, body: { data: { name: '测试方案' }, ttlHours: 1 }
  })).json;
  assert.ok(created.expiresAt > Date.now());
  assert.equal((await api(`/api/shares/${created.id}`)).status, 200);

  // 另建一个分享并立即撤销
  const revoked = (await api('/api/shares', {
    method: 'POST', token: store.token, body: { data: { name: '撤销测试' } }
  })).json;
  assert.equal((await api(`/api/shares/${revoked.id}`, { method: 'DELETE', token: store.token })).status, 200);
  assert.equal((await api(`/api/shares/${revoked.id}`)).status, 404);

  // 把第一个分享改成已过期，重启服务验证 410
  const file = path.join(DATA, 'store.json');
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  s.shares[created.id].expiresAt = Date.now() - 1000;
  fs.writeFileSync(file, JSON.stringify(s));
  child.kill();
  child = spawn(process.execPath, [path.join(__dirname, '..', '_serve.js')], {
    env: { ...process.env, PORT: String(PORT), VANITYLAB_DATA_DIR: DATA },
    stdio: 'ignore'
  });
  await waitReady();
  assert.equal((await api(`/api/shares/${created.id}`)).status, 410);
});
