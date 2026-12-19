// 单一数据源数学内核：3D 几何、校验、尺寸标注、DXF 2D 图纸与工厂拆单 BOM 均从此处取值
import { PANEL_T, D_WALL } from './schema.js';

export function basinMetrics(p) {
  const n = p.basinCount || 1;
  const vessel = p.basin === 'vessel';
  let shape = p.basinShape || 'roundRect';
  if (vessel && !['square', 'round'].includes(shape)) shape = 'round';
  if (!vessel && !['roundRect', 'square', 'round', 'oval'].includes(shape)) shape = 'roundRect';
  const maxW = (p.width - 100) / n - 20;
  const maxD = p.depth - 90;
  let w = Math.max(220, Math.min(p.basinW || 430, maxW));
  let d = Math.max(180, Math.min(p.basinD || 300, maxD));
  let r;
  if (shape === 'round') { w = d = Math.min(w, d); r = w / 2; }
  else if (shape === 'square') { w = d = Math.min(w, d); r = Math.min(vessel ? 24 : 30, w * 0.14); }
  else if (shape === 'oval') { r = Math.min(w, d) / 2; }
  else { r = Math.min(40, Math.min(w, d) * 0.14); }
  return { basinShape: shape, basinR: w / 2, basinD: d / 2, basinCorner: r };
}

export function cabinetMetrics(p) {
  const T = PANEL_T;
  const gD = 6;
  const gDoor = 4;
  const isFaceFrame = p.carcassStyle === 'faceFrame';
  const frameStile = isFaceFrame ? 38 : 0; // 美式前框立挺宽 38mm (1.5")
  const n = Math.max(1, p.drawerCount || 0);
  const nd = Math.max(1, p.doorCount || 0);
  const faceW = p.width - (isFaceFrame ? frameStile * 2 : 2 * T);
  const faceH = p.height - (isFaceFrame ? frameStile * 2 : 0);

  const split = p.frontLayout === 'split' && p.doorCount > 0 && p.drawerCount > 0;
  const doorSide = p.doorSide || 'left';
  const doorRight = split && doorSide === 'right';
  const doorShare = split ? Math.min(0.7, Math.max(0.3, p.doorShare || 0.45)) : 1;
  const doorZone = faceW * doorShare;
  const drawerZone = faceW - doorZone;

  const doorW = split ? (doorZone - gDoor * (nd + 1)) / nd : (faceW - gDoor * (nd + 1)) / nd;
  const drawerW = split ? drawerZone - gD * 2 : faceW;
  const drawerX = split ? (doorRight ? -doorZone / 2 : doorZone / 2) : 0;
  const doorX = split ? (doorRight ? faceW / 2 - doorZone + gDoor : -faceW / 2 + gDoor) : null;

  const drawerHs = [];
  if (p.drawerCount === 2 && p.drawerSplit && Math.abs(p.drawerSplit - 0.5) > 0.01) {
    const total = faceH - gD * 3;
    const upper = total * Math.min(0.75, Math.max(0.25, p.drawerSplit));
    drawerHs.push(total - upper, upper); // 下抽在 cursor 低处，上抽在高处
  } else {
    const dh = (faceH - gD * (n + 1)) / n;
    for (let i = 0; i < n; i++) drawerHs.push(dh);
  }

  const counterThick = p.counterThick || 26;
  const overhangX = p.overhang === 'none' ? 0 : 40;
  const overhangZ = p.overhang === 'none' ? 0 : 20;

  return {
    T, gD, gDoor, isFaceFrame, frameStile, faceW, faceH,
    drawerH: drawerHs[0], drawerHs, drawerW, drawerX,
    doorW, doorX, doorShare, split, doorSide,
    counterW: p.width + overhangX,
    counterD: p.depth + overhangZ,
    counterThick,
    feetH: 20,
    ...basinMetrics(p)
  };
}

export function basinHoles(p) {
  if (p.basin === 'none') return [];
  const M = cabinetMetrics(p);
  const n = p.basinCount || 1;
  const out = [];
  const bx = i => n === 1 ? 0 : (i === 0 ? -p.width * 0.24 : p.width * 0.24);
  const dx = Math.max(-M.basinR + 24, Math.min(p.drainOffset || 0, M.basinR - 24));
  if (p.basin === 'vessel') {
    for (let i = 0; i < n; i++) out.push({ x: bx(i) + dx, z: 0, r: 22, kind: 'drain' });
  } else {
    for (let i = 0; i < n; i++) {
      out.push({ x: bx(i), z: 0, shape: M.basinShape, w: M.basinR * 2, d: M.basinD * 2, r: M.basinCorner, kind: 'basin' });
    }
  }
  const fx = (p.faucetCount === 'two' && n === 2) ? [bx(0), bx(1)] : [0];
  const fz = -(p.depth * 0.31 + 55);
  for (const x of fx) out.push({ x, z: fz, r: 16, kind: 'faucet' });
  return out;
}

export function mirrorLayout(p) {
  const W = p.width, n = p.doors || 0;
  const oSide = p.openSide || 'none';
  const both = oSide === 'both';
  const center = oSide === 'center';
  const share = Math.max(0.15, Math.min(0.4, p.openShare || 0.25));
  const openW = oSide === 'none' ? 0 : Math.min(W * share, center ? W - 320 : (both ? (W - 280) / 2 : W - 300));
  const doorW = center
    ? (W - openW - 12) / 2
    : W - (both ? 2 * openW : openW) - (oSide === 'none' ? 0 : (both ? 12 : 6));
  const doorCX = oSide === 'none'
    ? 0
    : (both ? 0 : ((oSide === 'left' || oSide === 'archLeft') ? (openW + 6) / 2 : -(openW + 6) / 2));
  const zones = center
    ? [{ cx: -(openW + 12) / 2 - doorW / 2, cnt: Math.ceil(n / 2) }, { cx: (openW + 12) / 2 + doorW / 2, cnt: Math.floor(n / 2) }]
    : [{ cx: doorCX, cnt: n }];
  return { openSide: oSide, both, center, openW, doorW, doorCX, zones };
}

export function mirrorWidths(p, cnt, doorW) {
  const gap = 5, inner = doorW - 16 - gap * (cnt + 1), widths = [];
  if (cnt === 2) {
    const r = Math.min(0.75, Math.max(0.25, p.doorSplit || 0.5));
    widths.push(inner * r, inner * (1 - r));
  } else {
    for (let i = 0; i < cnt; i++) widths.push(cnt ? inner / cnt : 0);
  }
  return widths;
}

export function footprint(m) {
  const r = ((m.params.rot || 0) % 360 + 360) % 360;
  return (r === 90 || r === 270)
    ? { w: m.params.depth, d: m.params.width }
    : { w: m.params.width, d: m.params.depth };
}

export function moduleRect(m) {
  const f = footprint(m);
  return { x1: m.pos.x - f.w / 2, x2: m.pos.x + f.w / 2, z1: m.pos.z - f.d / 2, z2: m.pos.z + f.d / 2 };
}

export function moduleYRange(m) {
  const p = m.params;
  if (m.type === 'vanity') {
    const lo = p.mount === 'wall' ? (p.topHeight || 850) - p.height : 0;
    return { y1: lo, y2: lo + p.height + (p.counterThick || 26) };
  }
  if (m.type === 'mirror') {
    const lo = p.bottomHeight || 1080;
    return { y1: lo, y2: lo + p.height };
  }
  if (m.type === 'lens') {
    const lo = p.bottomHeight || 1000;
    return { y1: lo, y2: lo + p.height };
  }
  return { y1: 0, y2: p.height };
}

export function wallMounted(m) {
  return m.type === 'mirror' || m.type === 'lens' || (m.type === 'vanity' && m.params.mount === 'wall');
}

export function backExtent(m) {
  const d = footprint(m).d;
  if (m.type === 'vanity') return (d + (m.params.overhang === 'none' ? 0 : 20)) / 2;
  return d / 2;
}

export function anchorZ(m) {
  return -D_WALL + backExtent(m);
}

export function clampZ(m, z) {
  return wallMounted(m) ? anchorZ(m) : Math.max(anchorZ(m), z);
}

export function collisionIds(modules) {
  const ids = new Set();
  for (let i = 0; i < modules.length; i++) {
    for (let j = i + 1; j < modules.length; j++) {
      const a = moduleRect(modules[i]), b = moduleRect(modules[j]);
      const ay = moduleYRange(modules[i]), by = moduleYRange(modules[j]);
      const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
      const oz = Math.min(a.z2, b.z2) - Math.max(a.z1, b.z1);
      const oy = Math.min(ay.y2, by.y2) - Math.max(ay.y1, by.y1);
      if (ox > 10 && oz > 10 && oy > 10) {
        ids.add(modules[i].id);
        ids.add(modules[j].id);
      }
    }
  }
  return ids;
}

export const mirrorWidthFor = w => Math.max(250, Math.min(2000, Math.round(w / 10) * 10));
export const mirrorBottomFor = t => Math.max(800, Math.min(1800, Math.round((t + 230) / 10) * 10));
