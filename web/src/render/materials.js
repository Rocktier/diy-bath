// PBR 真实物理材质引擎：激活 IBL 镜面反射、高光金属与陶瓷釉面，兼容本地 52 张 512px PBR 贴图
import * as THREE from 'three';
import { MATERIALS } from '../core/schema.js';

const matCache = {};
const texCache = {};
const grayCache = {};
const pbrCache = {};
const variantCache = {};
const assetTex = {};

const HD_TEXTURES = typeof window !== 'undefined' && !(window.matchMedia && matchMedia('(max-width:900px)').matches);

let _activeTune = null;

export function setActiveTune(tune) {
  _activeTune = tune || null;
}

export function getCachedMaterials() {
  return [...Object.values(matCache), ...Object.values(variantCache)];
}

function loadAssetTex(k) {
  if (assetTex[k] || typeof window === 'undefined') return assetTex[k];
  const e = assetTex[k] = {};
  const loader = new THREE.TextureLoader();
  for (const ch of ['albedo', 'normal', 'roughness', 'ao']) {
    loader.load(`assets/textures/${k}_${ch}.png`, t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = ch === 'albedo' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      e[ch] = t;
      applyAssetTex(k);
    }, undefined, () => {});
  }
  return e;
}

function applyAssetTex(k) {
  const e = assetTex[k];
  if (!e) return;
  for (const m of getCachedMaterials()) {
    if (!m.userData || m.userData.texKey !== k) continue;
    if (e.albedo && !m.userData.tint) m.map = e.albedo;
    if (e.normal) m.normalMap = e.normal;
    if (e.roughness) m.roughnessMap = e.roughness;
    if (e.ao) m.aoMap = e.ao;
    m.needsUpdate = true;
  }
}

export function texFor(k) {
  if (texCache[k]) return texCache[k];
  const m = MATERIALS[k] || MATERIALS.white;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const col = '#' + m.c.toString(16).padStart(6, '0');
  ctx.fillStyle = col;
  ctx.fillRect(0, 0, 256, 256);

  if (k === 'oak' || k === 'walnut' || k === 'brass') {
    ctx.strokeStyle = k === 'walnut' ? 'rgba(35,18,8,.26)' : k === 'brass' ? 'rgba(80,58,18,.20)' : 'rgba(95,60,28,.18)';
    for (let i = 0; i < 72; i++) {
      ctx.globalAlpha = 0.22 + Math.random() * 0.45;
      ctx.lineWidth = Math.random() * 1.8 + 0.3;
      ctx.beginPath();
      let y = Math.random() * 256;
      ctx.moveTo(0, y);
      for (let x = 0; x <= 256; x += 14) ctx.lineTo(x, y + Math.sin(x / 28 + i) * 2.5 + (Math.random() - 0.5) * 1.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (k === 'stone' || k === 'marble' || k === 'terrazzo') {
    if (k === 'terrazzo') {
      for (let i = 0; i < 220; i++) {
        ctx.fillStyle = `rgba(${90 + (Math.random() * 120 | 0)},${90 + (Math.random() * 120 | 0)},${90 + (Math.random() * 120 | 0)},.32)`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 1 + Math.random() * 3.5, Math.random() * 3, 0, 7);
        ctx.fill();
      }
    }
    ctx.strokeStyle = k === 'marble' ? 'rgba(115,118,128,.24)' : 'rgba(130,130,135,.16)';
    for (let i = 0; i < 20; i++) {
      ctx.lineWidth = Math.random() * 2.6 + 0.4;
      ctx.beginPath();
      let y = Math.random() * 256;
      ctx.moveTo(0, y);
      for (let x = 0; x <= 256; x += 12) { y += (Math.random() - 0.5) * 11; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  texCache[k] = t;
  return t;
}

function grayTexFor(k) {
  if (grayCache[k]) return grayCache[k];
  const src = texFor(k).image;
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(src, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const l = a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114;
    a[i] = a[i + 1] = a[i + 2] = l;
  }
  ctx.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  grayCache[k] = t;
  return t;
}

function pbrFor(k) {
  if (pbrCache[k]) return pbrCache[k];
  const img = texFor(k).image, w = img.width, h = img.height;
  const src = img.getContext('2d').getImageData(0, 0, w, h).data;
  const lum = (x, y) => {
    x = (x + w) % w; y = (y + h) % h;
    const i = (y * w + x) * 4;
    return (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
  };
  const nc = document.createElement('canvas'), rc = document.createElement('canvas');
  nc.width = rc.width = w; nc.height = rc.height = h;
  const nctx = nc.getContext('2d'), rctx = rc.getContext('2d');
  const nd = nctx.createImageData(w, h), rd = rctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = lum(x + 1, y) - lum(x - 1, y), dy = lum(x, y + 1) - lum(x, y - 1);
      const i = (y * w + x) * 4, s = 1.25;
      let nx = -dx * s, ny = -dy * s, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      nd.data[i] = (nx * 0.5 + 0.5) * 255;
      nd.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      nd.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      nd.data[i + 3] = 255;
      const rv = Math.max(0.2, Math.min(1, lum(x, y) * 0.5 + 0.35)) * 255;
      rd.data[i] = rd.data[i + 1] = rd.data[i + 2] = rv;
      rd.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nd, 0, 0);
  rctx.putImageData(rd, 0, 0);
  const nt = new THREE.CanvasTexture(nc), rt = new THREE.CanvasTexture(rc);
  nt.colorSpace = rt.colorSpace = THREE.NoColorSpace;
  return pbrCache[k] = { normalMap: nt, roughnessMap: rt };
}

export function ledCore() {
  return matCache.ledCore || (matCache.ledCore = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff8eb,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    side: THREE.DoubleSide
  }));
}

export function ledEdge() {
  return matCache.ledEdge || (matCache.ledEdge = new THREE.MeshStandardMaterial({
    color: 0x677278,
    metalness: 0.5,
    roughness: 0.4,
    side: THREE.DoubleSide
  }));
}

export function mat(k, tint) {
  // 真实物理镜面：配合 Studio IBL 产生带微冷银灰通透层次的建筑玻璃反射
  if (k === 'mirrorG') {
    return matCache.mirrorG || (matCache.mirrorG = new THREE.MeshPhysicalMaterial({
      color: 0xd6e1e6,
      metalness: 0.94,
      roughness: 0.04,
      clearcoat: 0.9,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide
    }));
  }
  // 亮光镀铬（龙头、拉手、下水盖）
  if (k === 'chrome') {
    return matCache.chrome || (matCache.chrome = new THREE.MeshPhysicalMaterial({
      color: 0xf0f3f5,
      metalness: 0.96,
      roughness: 0.09,
      clearcoat: 0.4,
      envMapIntensity: 1.35
    }));
  }
  // 哑光深灰金属（导轨、暗拉手槽、脚垫）
  if (k === 'dark') {
    return matCache.dark || (matCache.dark = new THREE.MeshPhysicalMaterial({
      color: 0x2d3238,
      metalness: 0.45,
      roughness: 0.42,
      envMapIntensity: 0.9
    }));
  }
  // 高温釉面陶瓷（台下盆/台上艺术盆）
  if (k === 'basin') {
    return matCache.basin || (matCache.basin = new THREE.MeshPhysicalMaterial({
      color: 0xfbfbfa,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide
    }));
  }
  if (k === 'basinInner') {
    return matCache.basinInner || (matCache.basinInner = new THREE.MeshPhysicalMaterial({
      color: 0xf2f3f0,
      roughness: 0.18,
      clearcoat: 0.75,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.0,
      side: THREE.DoubleSide
    }));
  }

  const key = k + '|' + JSON.stringify(_activeTune || {}) + '|' + (tint || '');
  if (variantCache[key]) return variantCache[key];

  const m = MATERIALS[k] || MATERIALS.white;
  const pbr = pbrFor(k);
  const t = _activeTune || {};
  const mm = new THREE.MeshPhysicalMaterial({
    color: tint ? new THREE.Color(tint) : 0xffffff,
    map: tint ? grayTexFor(k) : texFor(k),
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: pbr.roughnessMap,
    roughness: t.r !== undefined ? t.r : m.r,
    metalness: t.m !== undefined ? t.m : (m.m || 0),
    clearcoat: t.cc !== undefined ? t.cc : (m.cc || 0),
    clearcoatRoughness: 0.22,
    envMapIntensity: m.m ? 1.3 : 0.85
  });
  mm.userData.texKey = k;
  mm.userData.tint = tint || null;
  variantCache[key] = mm;
  if (HD_TEXTURES) loadAssetTex(k);
  return mm;
}
