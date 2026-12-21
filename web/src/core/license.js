// 海外买断版离线 License：Ed25519 签名校验（WebCrypto，零第三方依赖）。
// 公钥由宿主注入 window.__VANITYLAB_LICENSE_PUB__；未注入时按体验版处理。
export const LICENSE_KEY = 'vanitylab-license-v2';

const enc = new TextEncoder();
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(pad + '='.repeat((4 - pad.length % 4) % 4));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};

export function encodeLicense(payload, sigBytes) {
  return `${b64u(enc.encode(JSON.stringify(payload)))}.${b64u(sigBytes)}`;
}

export function decodeLicense(text) {
  const [p, s] = String(text || '').split('.');
  if (!p || !s) throw new Error('malformed license');
  const payloadBytes = unb64u(p);
  return { payloadBytes, payload: JSON.parse(new TextDecoder().decode(payloadBytes)), sig: unb64u(s) };
}

export async function verifyLicense(text, publicKeyB64u, now = Date.now()) {
  if (!text || !publicKeyB64u) return { ok: false, reason: 'no_license_or_key' };
  try {
    const { payloadBytes, payload, sig } = decodeLicense(text);
    const key = await crypto.subtle.importKey('raw', unb64u(publicKeyB64u), { name: 'Ed25519' }, false, ['verify']);
    const valid = await crypto.subtle.verify('Ed25519', key, sig, payloadBytes);
    if (!valid) return { ok: false, reason: 'bad_signature' };
    if (payload.exp && now > payload.exp) return { ok: false, reason: 'expired', payload };
    return { ok: true, payload };
  } catch (e) {
    return { ok: false, reason: 'malformed', error: String(e?.message || e) };
  }
}

export function licenseTier(payload) {
  return payload?.tier === 'store' ? 'store' : payload?.tier === 'guide' ? 'guide' : 'trial';
}

export function licenseEdition(payload) {
  return payload?.edition === 'global_pro' ? 'global_pro' : 'cn_saas';
}

export function publicKeyFromHost() {
  return globalThis.__VANITYLAB_LICENSE_PUB__ || '';
}
