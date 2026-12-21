// 离线 License 工具（阶段 62）：生成 Ed25519 密钥对、签发买断授权。
// 私钥只从环境变量或本地文件读取，绝不入库；公钥由宿主注入 window.__VANITYLAB_LICENSE_PUB__。
import fs from 'node:fs/promises';

const pubB64u = bytes => Buffer.from(bytes).toString('base64url');
const args = process.argv.slice(2);
const cmd = args[0];

async function privateKey() {
  const raw = process.env.VANITYLAB_LICENSE_PRIVATE;
  if (raw) return crypto.subtle.importKey('jwk', JSON.parse(raw), { name: 'Ed25519' }, false, ['sign']);
  const file = process.env.VANITYLAB_LICENSE_KEY_FILE;
  if (file) return crypto.subtle.importKey('jwk', JSON.parse(await fs.readFile(file, 'utf8')), { name: 'Ed25519' }, false, ['sign']);
  throw new Error('set VANITYLAB_LICENSE_PRIVATE (JWK JSON) or VANITYLAB_LICENSE_KEY_FILE');
}

if (cmd === 'keygen') {
  const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const out = args[1] || 'license-private.json';
  await fs.writeFile(out, JSON.stringify(priv), { mode: 0o600 });
  console.log('public key (inject into host):', pubB64u(pub));
  console.log('private key saved to:', out, '(do NOT commit)');
} else if (cmd === 'sign') {
  const tier = args.includes('--tier') ? args[args.indexOf('--tier') + 1] : 'store';
  const edition = args.includes('--edition') ? args[args.indexOf('--edition') + 1] : 'global_pro';
  const days = Number(args.includes('--days') ? args[args.indexOf('--days') + 1] : 365);
  const sub = args.includes('--sub') ? args[args.indexOf('--sub') + 1] : 'customer';
  const payload = { sub, tier, edition, iat: Date.now(), exp: Date.now() + days * 86400000 };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const key = await privateKey();
  const sig = new Uint8Array(await crypto.subtle.sign('Ed25519', key, bytes));
  console.log(`${Buffer.from(bytes).toString('base64url')}.${Buffer.from(sig).toString('base64url')}`);
} else {
  console.log('usage: node web/tools/license.mjs keygen [privateOut] | sign [--tier guide|store] [--edition global_pro] [--days 365] [--sub id]');
}
