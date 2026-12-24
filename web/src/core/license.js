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
    // A4：买断制语义——仅当显式存在 exp 时按到期处理；若使用 updatesUntil 则软件永久可用，仅标记更新资格
    if (payload.exp && now > payload.exp) return { ok: false, reason: 'expired', payload };
    const updatesActive = payload.updatesUntil ? now <= payload.updatesUntil : true;
    return { ok: true, payload, updatesActive };
  } catch (e) {
    return { ok: false, reason: 'malformed', error: String(e?.message || e) };
  }
}

export function licenseTier(payload) {
  if (payload?.plan === 'pro' || payload?.tier === 'store') return 'store';
  if (payload?.plan === 'indie' || payload?.tier === 'guide') return 'guide';
  return 'trial';
}

export function licensePlanLabel(payload, lang = 'zh') {
  const plan = payload?.plan || (payload?.tier === 'store' ? 'pro' : payload?.tier === 'guide' ? 'indie' : 'trial');
  const map = {
    pro: { zh: 'Studio Pro 买断版', en: 'Studio Pro (Perpetual)' },
    indie: { zh: 'Indie 买断版', en: 'Indie (Perpetual)' },
    trial: { zh: '体验版', en: 'Trial' }
  };
  return (map[plan] || map.trial)[lang === 'zh' ? 'zh' : 'en'];
}

export function canReceiveUpdate(payload, appReleaseDateMs = Date.now()) {
  if (!payload) return false;
  if (!payload.updatesUntil) return true;
  return appReleaseDateMs <= payload.updatesUntil;
}

export function licenseEdition(payload) {
  return payload?.edition === 'global_pro' ? 'global_pro' : 'cn_saas';
}

export function publicKeyFromHost() {
  return globalThis.__VANITYLAB_LICENSE_PUB__ || '';
}
