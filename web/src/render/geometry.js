// 高精工业级 3D 参数化几何引擎：
// - 真实物理凹陷的台下盆/一体盆与薄边台上盆（非 2mm 假平面）
// - 优雅鹅颈弧形弯管龙头（TubeGeometry）
// - 上抽屉真实 U 型避让槽、美式 Face-Frame 前框、全系列镜柜/异形镜/侧柜
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cabinetMetrics, basinHoles, mirrorLayout, mirrorWidths } from '../core/metrics.js';
import { mat, ledCore, ledEdge, setActiveTune, getCachedMaterials } from './materials.js';

function rbox(w, h, d, r = 3.5) {
  return new RoundedBoxGeometry(
    Math.max(w, 1), Math.max(h, 1), Math.max(d, 1),
    3, Math.min(r, Math.min(w, h, d) / 2.2)
  );
}

function mesh(geo, m, x, y, z, parent) {
  if (geo.attributes.uv && !geo.attributes.uv2) geo.setAttribute('uv2', geo.attributes.uv);
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}

function roundRect(out, w, d, r, cx, cy) {
  const x = w / 2, y = d / 2, cr = Math.min(r, x - 1, y - 1);
  out.moveTo(cx - x + cr, cy - y);
  out.lineTo(cx + x - cr, cy - y);
  out.absarc(cx + x - cr, cy - y + cr, cr, -Math.PI / 2, 0, false);
  out.lineTo(cx + x, cy + y - cr);
  out.absarc(cx + x - cr, cy + y - cr, cr, 0, Math.PI / 2, false);
  out.lineTo(cx - x + cr, cy + y);
  out.absarc(cx - x + cr, cy + y - cr, cr, Math.PI / 2, Math.PI, false);
  out.lineTo(cx - x, cy - y + cr);
  out.absarc(cx - x + cr, cy - y + cr, cr, Math.PI, 1.5 * Math.PI, false);
  return out;
}

function makeBasinShape(shape, w, d, r, isPath = false) {
  const s = isPath ? new THREE.Path() : new THREE.Shape();
  if (shape === 'round') s.absarc(0, 0, w / 2, 0, Math.PI * 2, isPath);
  else if (shape === 'oval') s.absellipse(0, 0, w / 2, d / 2, 0, Math.PI * 2, isPath, 0);
  else roundRect(s, w, d, r, 0, 0);
  return s;
}

function cutCounter(W, D, th, holes) {
  const s = roundRect(new THREE.Shape(), W, D, 5, 0, 0);
  for (const o of holes) {
    if (o.shape === 'round') {
      const path = new THREE.Path();
      path.absarc(o.x, -o.z, o.w / 2, 0, Math.PI * 2, true);
      s.holes.push(path);
    } else if (o.shape === 'oval') {
      const path = new THREE.Path();
      path.absellipse(o.x, -o.z, o.w / 2, o.d / 2, 0, Math.PI * 2, true);
      s.holes.push(path);
    } else if (o.shape) {
      s.holes.push(roundRect(new THREE.Path(), o.w, o.d, o.r, o.x, -o.z));
    } else {
      const path = new THREE.Path();
      path.absarc(o.x, -o.z, o.r, 0, Math.PI * 2, true);
      s.holes.push(path);
    }
  }
  const g = new THREE.ExtrudeGeometry(s, {
    depth: th, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 2, curveSegments: 28
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -th / 2, 0);
  return g;
}

/**
 * 真实物理凹陷盆体构造器（外环壁 + 内凹腔底 + 溢水环 + 盆底镀铬下水盖）
 * @param {string} shape - 'roundRect' | 'square' | 'round' | 'oval'
 * @param {number} w - 外宽
 * @param {number} d - 外深
 * @param {number} h - 盆深/盆高
 * @param {number} r - 圆角半径
 * @param {number} wallT - 陶瓷壁厚
 */
function buildHollowBasin(g, shape, w, d, h, r, wallT, cx, topY, drainX, isVessel = false) {
  const outerW = w + (isVessel ? 0 : wallT * 2);
  const outerD = d + (isVessel ? 0 : wallT * 2);
  const innerW = Math.max(80, outerW - wallT * 2);
  const innerD = Math.max(80, outerD - wallT * 2);
  const innerR = Math.max(8, r - wallT * 0.6);

  // 1. 中空环壁（从盆底向上挤出到 topY）
  const wallShape = makeBasinShape(shape, outerW, outerD, r + (isVessel ? 0 : wallT * 0.5), false);
  const holePath = makeBasinShape(shape, innerW, innerD, innerR, true);
  wallShape.holes.push(holePath);
  const wallGeo = new THREE.ExtrudeGeometry(wallShape, {
    depth: h - 12,
    bevelEnabled: true,
    bevelThickness: isVessel ? 2.5 : 1.5,
    bevelSize: isVessel ? 1.8 : 1.2,
    bevelSegments: 3,
    curveSegments: 32
  });
  wallGeo.rotateX(-Math.PI / 2);
  mesh(wallGeo, mat('basin'), cx, topY - h + 12, 0, g);

  // 2. 真实下沉盆底板（位于腔体底部）
  const botShape = makeBasinShape(shape, outerW - 2, outerD - 2, r, false);
  const botGeo = new THREE.ExtrudeGeometry(botShape, {
    depth: 14, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 2, curveSegments: 28
  });
  botGeo.rotateX(-Math.PI / 2);
  mesh(botGeo, mat('basinInner'), cx, topY - h, 0, g);

  // 3. 盆底真实镀铬翻盖下水器（严格坐落在盆腔底面，随 drainOffset 左右移动）
  const drainY = topY - h + 16;
  mesh(new THREE.CylinderGeometry(20, 20, 3, 24), mat('chrome'), cx + drainX, drainY, 0, g);
  mesh(new THREE.CylinderGeometry(14, 14, 4, 20), mat('chrome'), cx + drainX, drainY + 1.5, 0, g);

  // 4. 盆壁后侧镀铬溢水环（细节真实感）
  const overflow = mesh(new THREE.CylinderGeometry(7, 7, 3, 16), mat('chrome'), cx, topY - Math.min(36, h * 0.28), -innerD / 2 + 1.5, g);
  overflow.rotation.x = Math.PI / 2;
}

/**
 * 优雅弧形鹅颈龙头（TubeGeometry 弯管 + 精致拔杆）
 */
function buildDesignerFaucet(g, x, topSurfaceY, fz, finish = 'chrome') {
  const fm = mat(finish === 'brass' ? 'brass' : 'chrome');
  // 底座法兰
  mesh(new THREE.CylinderGeometry(22, 26, 12, 24), fm, x, topSurfaceY + 6, fz, g);
  // 主阀体立柱
  mesh(new THREE.CylinderGeometry(16, 17, 118, 24), fm, x, topSurfaceY + 68, fz, g);
  // 优雅弧形出水鹅颈（CatmullRomCurve3）
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, topSurfaceY + 112, fz),
    new THREE.Vector3(x, topSurfaceY + 168, fz + 8),
    new THREE.Vector3(x, topSurfaceY + 186, fz + 52),
    new THREE.Vector3(x, topSurfaceY + 162, fz + 94),
    new THREE.Vector3(x, topSurfaceY + 132, fz + 104)
  ]);
  const spoutGeo = new THREE.TubeGeometry(curve, 24, 9.5, 16, false);
  mesh(spoutGeo, fm, 0, 0, 0, g);
  // 起泡器出水口
  mesh(new THREE.CylinderGeometry(11, 10, 8, 20), fm, x, topSurfaceY + 128, fz + 104, g);
  // 顶部极简拔杆手柄
  mesh(new THREE.CylinderGeometry(16, 16, 12, 20), fm, x, topSurfaceY + 134, fz, g);
  mesh(rbox(10, 6, 62, 3), fm, x, topSurfaceY + 141, fz + 22, g);
}

function flutes(pv, w, h, tint, cx = 0) {
  const n = Math.max(4, Math.min(18, Math.round(w / 42)));
  const step = w / (n + 1);
  const c = mat(tint || 'oak');
  for (let i = 1; i <= n; i++) {
    mesh(rbox(8, h - 18, 5, 2.5), c, cx - w / 2 + step * i, 0, 8, pv);
  }
}

function doorFrame(pv, w, h, tint, cx = 0) {
  const inset = Math.min(42, w * 0.14, h * 0.14);
  const fw = 12;
  const c = mat(tint || 'white');
  mesh(rbox(w - 2 * inset, h - 2 * inset, 3, 1.5), c, cx, 0, 6.2, pv);
  mesh(rbox(w, fw, 9, 2), c, cx, h / 2 - fw / 2, 7.5, pv);
  mesh(rbox(w, fw, 9, 2), c, cx, -h / 2 + fw / 2, 7.5, pv);
  mesh(rbox(fw, h - 2 * fw, 9, 2), c, cx - w / 2 + fw / 2, 0, 7.5, pv);
  mesh(rbox(fw, h - 2 * fw, 9, 2), c, cx + w / 2 - fw / 2, 0, 7.5, pv);
}

function barHandle(pv, x, y, z, span, pitch, col) {
  const m = mat(col === 'brass' ? 'brass' : 'chrome');
  const p2 = Math.max(16, Math.min(pitch || 96, span * 0.72));
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(4.5, 4.5, 16, 12), m, x + s * p2 / 2, y, z + 4, pv);
    leg.rotation.x = Math.PI / 2;
  }
  const bar = mesh(new THREE.CylinderGeometry(5, 5, span, 16), m, x, y, z + 13, pv);
  bar.rotation.z = Math.PI / 2;
}

function underGlow(g, W, D, fy) {
  mesh(rbox(W - 60, 8, 12, 2), ledCore(), 0, fy - 4, D / 2 - 40, g);
  const l = new THREE.PointLight(0xffe8c2, 18000, 650, 2);
  l.position.set(0, fy - 24, D / 2 - 35);
  g.add(l);
}

function buildVanity(p, g) {
  const W = p.width, D = p.depth, H = p.height;
  const fy = p.mount === 'wall' ? (p.topHeight || 850) - H : 0;
  const M = cabinetMetrics(p), T = M.T;
  const pm = mat(p.material, p.tint);

  // 1. 柜体空心板式围框（背板留水电避让口）
  const cutout = p.basin !== 'none';
  if (cutout) {
    const cw = Math.min(220, W * 0.34);
    const ch = Math.min(180, H * 0.42);
    const hy = fy + H * 0.52;
    const back = new THREE.Shape();
    back.moveTo(-W / 2 + T, fy + T);
    back.lineTo(W / 2 - T, fy + T);
    back.lineTo(W / 2 - T, fy + H - T);
    back.lineTo(-W / 2 + T, fy + H - T);
    back.closePath();
    const cut = new THREE.Path();
    const yLo = Math.max(fy + T + 16, hy - ch / 2);
    const yHi = Math.min(fy + H - T - 16, hy + ch / 2);
    if (yHi - yLo > 40) {
      cut.moveTo(-cw / 2, yLo); cut.lineTo(cw / 2, yLo);
      cut.lineTo(cw / 2, yHi); cut.lineTo(-cw / 2, yHi); cut.closePath();
      back.holes.push(cut);
    }
    mesh(new THREE.ExtrudeGeometry(back, { depth: 10, bevelEnabled: false }), pm, 0, 0, -D / 2, g);
  } else {
    mesh(rbox(W - 2 * T, H - 2 * T, 10, 1), pm, 0, fy + H / 2, -D / 2 + 5, g);
  }
  mesh(rbox(W, T, D, 1.5), pm, 0, fy + H - T / 2, 0, g);
  mesh(rbox(W, T, D, 1.5), pm, 0, fy + T / 2, 0, g);
  mesh(rbox(T, H - 2 * T, D, 1.5), pm, -W / 2 + T / 2, fy + H / 2, 0, g);
  mesh(rbox(T, H - 2 * T, D, 1.5), pm, W / 2 - T / 2, fy + H / 2, 0, g);

  // 美式 Face-Frame 前框（欧美买断制核心差异化结构）
  if (M.isFaceFrame) {
    const fs = M.frameStile;
    mesh(rbox(fs, H, 20, 2), pm, -W / 2 + fs / 2, fy + H / 2, D / 2 + 2, g);
    mesh(rbox(fs, H, 20, 2), pm, W / 2 - fs / 2, fy + H / 2, D / 2 + 2, g);
    mesh(rbox(W - 2 * fs, fs, 20, 2), pm, 0, fy + H - fs / 2, D / 2 + 2, g);
    mesh(rbox(W - 2 * fs, fs, 20, 2), pm, 0, fy + fs / 2, D / 2 + 2, g);
  }

  // 纯开门柜内部活动层板
  if (p.drawerCount === 0 && p.doorCount > 0) {
    mesh(rbox(W - 2 * T, 14, D - 2 * T - 24, 1), pm, 0, fy + H * 0.44, -8, g);
  }
  if (p.floatLight) underGlow(g, W, D, fy);

  const fz = D / 2 + (M.isFaceFrame ? 8 : 7);
  const fronts = [];

  // 2. 抽屉（含上抽屉真实 U 型下水避让槽 + 三节缓冲滑轨）
  if (p.drawerCount > 0) {
    const n = p.drawerCount, gap = M.gD, travel = Math.min(D * 0.56, 300);
    let cursor = fy + (M.isFaceFrame ? M.frameStile : 0) + gap;
    for (let i = 0; i < n; i++) {
      const dh = M.drawerHs[i] || M.drawerH;
      const y = cursor + dh / 2;
      cursor += dh + gap;

      const pv = new THREE.Group();
      pv.position.set(M.drawerX, y, fz);
      g.add(pv);

      mesh(rbox(M.drawerW, dh, 16, 3.5), pm, 0, 0, 0, pv);
      if (p.panelStyle === 'framed') doorFrame(pv, M.drawerW, dh, p.material);
      if (p.panelStyle === 'fluted') flutes(pv, M.drawerW, dh, p.material);

      // 抽屉盒体：最上层抽屉且有盆时构建 U 型下水避让凹槽
      const isTopDrawer = i === n - 1;
      const needUCut = isTopDrawer && p.basin !== 'none' && !M.split;
      const bw = Math.max(80, M.drawerW - 2 * T - 12);
      const bd = Math.max(80, D - 2 * T - 44);
      const bh = Math.max(48, dh - 24);
      const bz = -bd / 2 - 6;
      const bm = mat(p.material === 'white' ? 'cream' : p.material, p.tint);

      mesh(rbox(10, bh, bd, 1), bm, -bw / 2 + 5, -6, bz, pv);
      mesh(rbox(10, bh, bd, 1), bm, bw / 2 - 5, -6, bz, pv);
      if (needUCut && bw > 360) {
        const uW = Math.min(180, bw * 0.32), uD = Math.min(200, bd * 0.55);
        const sideW = (bw - uW) / 2;
        // 左/右底板 + 前底连板
        mesh(rbox(sideW, 9, bd, 1), bm, -bw / 2 + sideW / 2, -bh / 2 - 2, bz, pv);
        mesh(rbox(sideW, 9, bd, 1), bm, bw / 2 - sideW / 2, -bh / 2 - 2, bz, pv);
        mesh(rbox(uW, 9, bd - uD, 1), bm, 0, -bh / 2 - 2, -6 - (bd - uD) / 2, pv);
        // U 型避让内壁三面围合
        mesh(rbox(10, bh, uD, 1), bm, -uW / 2, -6, -bd + uD / 2 - 6, pv);
        mesh(rbox(10, bh, uD, 1), bm, uW / 2, -6, -bd + uD / 2 - 6, pv);
        mesh(rbox(uW + 10, bh, 10, 1), bm, 0, -6, -bd + uD - 6, pv);
        // 左右后板
        mesh(rbox(sideW, bh, 10, 1), bm, -bw / 2 + sideW / 2, -6, -bd - 6, pv);
        mesh(rbox(sideW, bh, 10, 1), bm, bw / 2 - sideW / 2, -6, -bd - 6, pv);
      } else {
        mesh(rbox(bw, 9, bd, 1), bm, 0, -bh / 2 - 2, bz, pv);
        mesh(rbox(bw, bh, 10, 1), bm, 0, -6, -bd - 6, pv);
      }

      // 缓冲三节导轨
      const rm = mat(p.hardware === 'brass' ? 'brass' : 'dark');
      const rz0 = -D / 2 + T + 8, rz1 = D / 2 - 10, rl = rz1 - rz0, rc = (rz0 + rz1) / 2;
      for (const s of [-1, 1]) {
        mesh(rbox(6, 10, rl, 1), rm, M.drawerX + s * (bw / 2 + 4), y - dh / 2 + 18, rc, g);
        mesh(rbox(5, 8, bd, 1), rm, s * (bw / 2 + 4), -dh / 2 + 18, bz, pv);
      }

      // 拉手
      const hSpan = Math.min(Math.max(p.handleLen || 128, p.handleHole || 96), M.drawerW * 0.65);
      if (p.handle === 'bar') barHandle(pv, 0, 0, 8, hSpan, p.handleHole, p.hardware);
      else if (p.handle === 'recessed') {
        const g45 = mesh(rbox(Math.min(p.handleHole || 96, M.drawerW * 0.45), 14, 4, 2), mat(p.hardware === 'brass' ? 'brass' : 'dark'), 0, dh / 2 - 10, 8, pv);
        if (p.grip45) g45.rotation.z = Math.PI / 4;
      } else if (p.handle === 'knob') {
        const k = mesh(new THREE.CylinderGeometry(11, 9, 18, 20), mat(p.hardware === 'brass' ? 'brass' : 'chrome'), 0, 0, 14, pv);
        k.rotation.x = Math.PI / 2;
      }

      pv.position.z = fz + (p.open ? travel : 0);
      fronts.push({ pv, type: 'drawer', base: fz, travel });
    }
  }

  // 3. 柜门
  if (p.doorCount > 0) {
    const n = p.doorCount, gap = M.gDoor, dw = M.doorW;
    const baseX = M.split ? M.doorX : -M.faceW / 2 + gap;
    const doorH = M.faceH - (M.isFaceFrame ? 8 : 2 * T);
    for (let i = 0; i < n; i++) {
      const x = baseX + dw / 2 + i * (dw + gap), y = fy + H / 2;
      const hinge = n === 1 ? (M.doorSide === 'right' ? 1 : -1) : (i % 2 ? 1 : -1);
      const hx = x + hinge * dw / 2;
      const angle = hinge * 1.1;
      const pv = new THREE.Group();
      pv.position.set(hx, y, fz);
      g.add(pv);
      mesh(rbox(dw, doorH, 16, 3.5), pm, x - hx, 0, 0, pv);
      if (p.panelStyle === 'framed') doorFrame(pv, dw, doorH, p.material, x - hx);
      if (p.panelStyle === 'fluted') flutes(pv, dw, doorH, p.material, x - hx);

      const hxr = x - hx + hinge * -dw * 0.34;
      const hSpan = Math.min(Math.max(p.handleLen || 128, p.handleHole || 96), dw * 0.55);
      if (p.handle === 'bar') barHandle(pv, hxr, 0, 8, hSpan, p.handleHole, p.hardware);
      else if (p.handle === 'recessed') {
        const g45 = mesh(rbox(14, Math.min(p.handleHole || 96, doorH * 0.45), 4, 2), mat(p.hardware === 'brass' ? 'brass' : 'dark'), hxr, 0, 8, pv);
        if (p.grip45) g45.rotation.z = Math.PI / 4;
      } else if (p.handle === 'knob') {
        const k = mesh(new THREE.CylinderGeometry(11, 9, 18, 20), mat(p.hardware === 'brass' ? 'brass' : 'chrome'), hxr, 0, 14, pv);
        k.rotation.x = Math.PI / 2;
      }
      pv.rotation.y = p.open ? angle : 0;
      fronts.push({ pv, type: 'door', angle });
    }
  }

  // 4. 下翻面板
  if (p.dropPanel) {
    const pv = new THREE.Group();
    pv.position.set(0, fy + H - 56, D / 2 + 8);
    g.add(pv);
    mesh(rbox(M.faceW, 86, 14, 3), pm, 0, 0, 0, pv);
    pv.rotation.x = p.open ? 0.88 : 0;
    fronts.push({ pv, type: 'drop', angle: 0.88 });
  }
  g.userData.fronts = fronts;

  // 5. 定制台面、挡水条、真凹陷陶瓷盆与鹅颈龙头（全基于动态 ct / topSurfaceY）
  const ct = M.counterThick || 26;
  const ctY = fy + H + ct / 2;
  const topSurfaceY = fy + H + ct;
  const bn = p.basinCount || 1;
  mesh(cutCounter(M.counterW, M.counterD, ct, basinHoles(p)), mat(p.countertop, p.counterTint), 0, ctY, 0, g);
  if (p.backsplash !== false) {
    mesh(rbox(M.counterW, 80, 16, 2.5), mat(p.countertop, p.counterTint), 0, topSurfaceY + 40, -M.counterD / 2 + 8, g);
  }

  const bx = i => bn === 1 ? 0 : (i === 0 ? -W * 0.24 : W * 0.24);
  const bw = M.basinR * 2, bd = M.basinD * 2, br = M.basinCorner;
  const dx = Math.max(-M.basinR + 30, Math.min(p.drainOffset || 0, M.basinR - 30));

  if (p.basin === 'integrated') {
    const dep = Math.max(90, p.basinDepth || 150);
    for (let i = 0; i < bn; i++) {
      buildHollowBasin(g, M.basinShape, bw, bd, dep, br, 12, bx(i), topSurfaceY - 1, dx, false);
    }
  } else if (p.basin === 'vessel') {
    for (let i = 0; i < bn; i++) {
      buildHollowBasin(g, M.basinShape, bw, bd, 126, br, 10, bx(i), topSurfaceY + 126, dx, true);
    }
  }

  if (p.basin !== 'none') {
    const fzF = -(D * 0.31 + 55);
    const fx = (p.faucetCount === 'two' && bn === 2) ? [bx(0), bx(1)] : [0];
    for (const x of fx) {
      buildDesignerFaucet(g, x, topSurfaceY, fzF, p.hardware);
    }
  }

  if (p.mount === 'floor') {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mesh(rbox(26, M.feetH, 26, 2), mat('dark'), sx * (W / 2 - 42), M.feetH / 2, sz * (D / 2 - 42), g);
      }
    }
  }
}

function ledBar(g, w, vertical, x, y, z, lw) {
  const core = lw || 10, edge = core + 4;
  const a = new THREE.Mesh(vertical ? rbox(edge, w + 6, 2, 1.5) : rbox(w + 6, edge, 2, 1.5), ledEdge());
  a.position.set(x, y, z);
  g.add(a);
  const b = new THREE.Mesh(vertical ? rbox(core, w, 4, 1) : rbox(w, core, 4, 1), ledCore());
  b.position.set(x, y, z + 2);
  g.add(b);
}

function addLightStyle(g, W, H, y, z, D, style, shape, lw) {
  if (!style || style === 'none') return;
  if (style === 'top') ledBar(g, W - 24, false, 0, y + H / 2 - 16, z + 4, lw);
  else if (style === 'front') ledBar(g, W * 0.8, false, 0, y - H / 2 + 16, z + 4, lw);
  else if (style === 'sides') {
    ledBar(g, H - 40, true, -W / 2 + 14, y, z + 4, lw);
    ledBar(g, H - 40, true, W / 2 - 14, y, z + 4, lw);
  } else if (style === 'ringRect') {
    for (const y2 of [H / 2 - 14, -H / 2 + 14]) mesh(rbox(W - 28, lw || 10, 4, 2), ledCore(), 0, y + y2, z + 5, g);
    for (const x2 of [-W / 2 + 14, W / 2 - 14]) mesh(rbox(lw || 10, H - 28, 4, 2), ledCore(), x2, y, z + 5, g);
  } else if (style === 'ring') {
    const r = Math.min(W, H) * 0.34;
    const o = new THREE.Mesh(new THREE.TorusGeometry(r, (lw || 10) * 0.55, 10, 56), ledCore());
    o.position.set(0, y, z + 6);
    g.add(o);
  } else if (style === 'back') {
    const s = lensShape(shape || 'rect', W + 22, H + 22);
    const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false, curveSegments: 32 }), ledCore());
    o.position.set(0, y, -D / 2 - 5);
    g.add(o);
  }
}

function addDoorLight(pv, dw, H, cx, style, lw, side) {
  if (!style || style === 'none' || style === 'top') return;
  const w = lw || 10;
  if (style === 'sides') {
    if (side <= 0) ledBar(pv, H - 40, true, cx - dw / 2 + 14, 0, 5, w);
    if (side >= 0) ledBar(pv, H - 40, true, cx + dw / 2 - 14, 0, 5, w);
  } else if (style === 'front') ledBar(pv, dw * 0.8, false, cx, -H / 2 + 16, 5, w);
  else if (style === 'ring') {
    const r = Math.min(dw, H) * 0.3;
    const o = new THREE.Mesh(new THREE.TorusGeometry(r, w * 0.5, 10, 48), ledCore());
    o.position.set(cx, 0, 7);
    pv.add(o);
  } else if (style === 'ringRect') {
    mesh(rbox(dw - 14, w, 4, 2), ledCore(), cx, H / 2 - 14, 5, pv);
    mesh(rbox(dw - 14, w, 4, 2), ledCore(), cx, -H / 2 + 14, 5, pv);
    mesh(rbox(w, H - 28, 4, 2), ledCore(), cx - dw / 2 + 14, 0, 5, pv);
    mesh(rbox(w, H - 28, 4, 2), ledCore(), cx + dw / 2 - 14, 0, 5, pv);
  } else if (style === 'back') {
    const o = new THREE.Mesh(rbox(dw - 10, H - 10, w / 2, 1), ledCore());
    o.position.set(cx, 0, -5);
    pv.add(o);
  }
}

function buildMirror(p, g) {
  const W = p.width, H = p.height, D = p.depth, y = (p.bottomHeight || 1080) + H / 2;
  const T = 12, pm = mat(p.material, p.tint);
  mesh(rbox(W, H, 9, 1.5), pm, 0, y, -D / 2 + 4.5, g);
  mesh(rbox(T, H, D, 1.5), pm, -W / 2 + T / 2, y, 0, g);
  mesh(rbox(T, H, D, 1.5), pm, W / 2 - T / 2, y, 0, g);
  mesh(rbox(W, T, D, 1.5), pm, 0, y + H / 2 - T / 2, 0, g);
  mesh(rbox(W, T, D, 1.5), pm, 0, y - H / 2 + T / 2, 0, g);

  const n = p.doors || 0, gap = 5, fronts = [];
  const ML = mirrorLayout(p);
  const oSide = ML.openSide, both = ML.both, center = ML.center;
  const arch = oSide === 'archLeft' || oSide === 'archRight';
  const openW = ML.openW, doorW = ML.doorW, zones = ML.zones;

  const addDoors = (zc, cnt) => {
    const widths = mirrorWidths(p, cnt, doorW);
    let cursor = -(doorW - 16) / 2 + gap;
    for (let i = 0; i < cnt; i++) {
      const dw = widths[i], x = zc + cursor + dw / 2;
      cursor += dw + gap;
      const hinge = i % 2 ? 1 : -1;
      const hx = x + hinge * dw / 2;
      const angle = hinge * 1.1;
      const pv = new THREE.Group();
      pv.position.set(hx, y, D / 2 + 3);
      g.add(pv);
      // 镜门底托板 + 真实银镜面
      mesh(rbox(dw, H - 14, 10, 2), pm, x - hx, 0, -3, pv);
      mesh(rbox(dw - 2, H - 16, 4, 1.5), mat('mirrorG'), x - hx, 0, 3, pv);
      const s = cnt === 1 ? 0 : (i === 0 ? -1 : (i === cnt - 1 ? 1 : 0));
      if (p.led) addDoorLight(pv, dw, H, x - hx, p.lightStyle || 'top', p.ledWidth, s);
      pv.rotation.y = p.open ? angle : 0;
      fronts.push({ pv, type: 'door', angle });
    }
  };

  for (const z of zones) if (z.cnt > 0 && doorW > 120) addDoors(z.cx, z.cnt);

  if (n > 0 && doorW > 120) {
    const id = D - 28;
    for (const z of zones) {
      if (z.cnt > 0) {
        for (const f of [0.32, 0.58, 0.80]) {
          mesh(rbox(doorW - 28, 10, id, 1.5), pm, z.cx, y - H / 2 + f * (H - 20), -4, g);
        }
        mesh(rbox(8, H * 0.34, id, 1.5), pm, z.cx, y + H * 0.2, -4, g);
      }
    }
  }

  if (oSide !== 'none' || (p.open && !n)) {
    const full = oSide === 'none';
    const ow = full ? W - 30 : openW - 16;
    const centers = full ? [0] : (both ? [-W / 2 + openW / 2, W / 2 - openW / 2] : (center ? [0] : [(oSide === 'left' || oSide === 'archLeft') ? -W / 2 + openW / 2 : W / 2 - openW / 2]));
    const sd = Math.min(D * 0.72, 95);
    for (const ocx of centers) {
      const fs = arch ? [0.30, 0.58] : [0.22, 0.48, 0.72];
      for (const f of fs) {
        const sy = y - H / 2 + f * (H - 20);
        mesh(rbox(ow, 12, sd, 1.5), pm, ocx, sy, D / 2 - sd / 2 - 4, g);
        if (p.led) ledBar(g, ow - 10, false, ocx, sy - 8, D / 2 - 10, p.ledWidth);
      }
      if (arch) {
        const at = new THREE.ExtrudeGeometry(lensShape('arch', ow + 10, (H - 20) * 0.42), { depth: 8, bevelEnabled: false, curveSegments: 28 });
        mesh(at, pm, ocx, y - H / 2 + (H - 20) * 0.78, D / 2 - sd / 2 - 6, g);
      }
    }
    if (!full) {
      const divs = both ? [-W / 2 + openW + 3, W / 2 - openW - 3] : (center ? [-openW / 2 - 3, openW / 2 + 3] : [(oSide === 'left' || oSide === 'archLeft') ? -W / 2 + openW + 3 : W / 2 - openW - 3]);
      for (const dx of divs) mesh(rbox(10, H - 16, D - 6, 1.5), pm, dx, y, 0, g);
    }
  }

  if (p.bottomShelf) {
    mesh(rbox(W - 16, 12, D * 0.55, 2), pm, 0, y - H / 2 - 12, D * 0.22, g);
    mesh(rbox(W - 16, 22, 6, 2), pm, 0, y - H / 2 - 2, D * 0.48, g);
  }
  if (p.smartMirror) {
    mesh(rbox(108, 40, 2, 2), mat('dark'), -W / 2 + 84, y - H / 2 + 72, D / 2 + 8, g);
    const btn = mesh(new THREE.CylinderGeometry(10, 10, 2, 24), ledCore(), W / 2 - 44, y - H / 2 + 64, D / 2 + 8, g);
    btn.rotation.x = Math.PI / 2;
  }

  g.userData.fronts = fronts;
  if (p.led && (p.lightStyle || 'top') === 'top') {
    ledBar(g, W - 24, false, 0, y + H / 2 - 14, D / 2 + 6, p.ledWidth);
  }
}

function lensShape(kind, W, H) {
  const s = new THREE.Shape(), w = W / 2, h = H / 2;
  if (kind === 'circle') s.absarc(0, 0, Math.min(w, h), 0, Math.PI * 2, false);
  else if (kind === 'ellipse') s.absellipse(0, 0, w, h, 0, Math.PI * 2, false, 0);
  else if (kind === 'capsule') {
    const r = Math.min(w, h / 2), st = h - r;
    s.moveTo(-w, -st); s.lineTo(w, -st);
    s.absarc(w, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(-w, st);
    s.absarc(-w, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  } else if (kind === 'notched') {
    const c = Math.min(70, w * 0.18, h * 0.18), r = 10;
    s.moveTo(-w + c + r, -h); s.lineTo(w - c - r, -h); s.quadraticCurveTo(w - c, -h, w - c, -h + c);
    s.lineTo(w - c, h - c - r); s.quadraticCurveTo(w - c, h - c, w - c - r, h - c);
    s.lineTo(-w + c + r, h - c); s.quadraticCurveTo(-w + c, h - c, -w + c, h - c - r);
    s.lineTo(-w + c, -h + c + r); s.quadraticCurveTo(-w + c, -h + c, -w + c - r, -h + c);
    s.lineTo(-w + c + r, -h);
  } else if (kind === 'arch') {
    const r = w;
    s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, h - r);
    s.absarc(0, h - r, r, 0, Math.PI, false);
    s.lineTo(-w, -h);
  } else {
    roundRect(s, W, H, Math.min(28, w * 0.25, h * 0.25), 0, 0);
  }
  return s;
}

function buildLensPanel(p, W, H, D, y, kind, host) {
  const geo = new THREE.ExtrudeGeometry(lensShape(kind, W, H), {
    depth: D * 0.45, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 2, curveSegments: 40
  });
  mesh(geo, mat('mirrorG'), 0, y, -D * 0.2, host);
  const fgeo = new THREE.ExtrudeGeometry(lensShape(kind, W + 16, H + 16), {
    depth: D * 0.65, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 2, curveSegments: 40
  });
  mesh(fgeo, mat(p.frame || 'graphite'), 0, y, -D / 2, host);
  if (p.led) addLightStyle(host, W, H, y, D * 0.25, D, p.lightStyle || 'top', kind, p.ledWidth);
  if (p.defog) {
    const fg = new THREE.ExtrudeGeometry(lensShape(kind, W - 16, H - 16), { depth: 1, bevelEnabled: false, curveSegments: 36 });
    mesh(fg, new THREE.MeshBasicMaterial({ color: 0xffe9c4, transparent: true, opacity: 0.05, depthWrite: false }), 0, y, D * 0.3 + 2, host);
    mesh(new THREE.SphereGeometry(4.5, 12, 12), ledCore(), W / 2 - 26, y - H / 2 + 26, D * 0.3 + 5, host);
  }
}

function buildLens(p, g) {
  const W = p.width, H = p.height, D = p.depth || 30, y = (p.bottomHeight || 1000) + H / 2, kind = p.shape || 'rect';
  const flip = Math.max(0, Math.min(60, p.flip || 0));
  if (flip > 0) {
    const pv = new THREE.Group();
    pv.position.set(0, p.bottomHeight || 1000, -D / 2);
    pv.rotation.x = -flip * Math.PI / 180;
    g.add(pv);
    buildLensPanel(p, W, H, D, H / 2, kind, pv);
  } else {
    buildLensPanel(p, W, H, D, y, kind, g);
  }
  g.userData.fronts = [];
}

function buildShelf(p, g) {
  const W = p.width, H = p.height, D = p.depth, T = 18, y = H / 2;
  const mode = p.openMode || 'full', half = mode === 'half', closed = mode === 'closed';
  const splitY = half ? H * Math.min(0.7, Math.max(0.2, p.openFrom || 0.45)) : 0;
  const pm = mat(p.material, p.tint);

  mesh(rbox(W, H, 10, 1.5), pm, 0, y, -D / 2 + 5, g);
  mesh(rbox(T, H, D, 1.5), pm, -W / 2 + T / 2, y, 0, g);
  mesh(rbox(T, H, D, 1.5), pm, W / 2 - T / 2, y, 0, g);
  mesh(rbox(W, T, D, 1.5), pm, 0, T / 2, 0, g);
  mesh(rbox(W, T, D, 1.5), pm, 0, H - T / 2, 0, g);
  if (half) mesh(rbox(W - 2 * T, T, D - 2 * T, 1.5), pm, 0, splitY - T / 2, 0, g);

  const n = p.shelves || 0;
  for (let i = 1; i <= n; i++) {
    mesh(rbox(W - 2 * T, 14, D - 14, 1.5), pm, 0, T + (H - 2 * T) * i / (n + 1), -2, g);
  }

  const fronts = [];
  if (half) {
    const leafW = (W - 2 * T - 4) / 2, lh = splitY - T, cy = (T + splitY) / 2;
    for (const [xc, h] of [[-(leafW + 4) / 2, -1], [(leafW + 4) / 2, 1]]) {
      const hx = xc + h * leafW / 2, pv = new THREE.Group();
      pv.position.set(hx, cy, D / 2 - 7);
      g.add(pv);
      mesh(rbox(leafW, lh, 15, 3), pm, xc - hx, 0, 0, pv);
      const angle = h * 1.1;
      pv.rotation.y = p.open ? angle : 0;
      fronts.push({ pv, type: 'door', angle });
    }
  } else if (closed) {
    const hx = W / 2 - T - 3, pv = new THREE.Group();
    pv.position.set(hx, y, D / 2 - 7);
    g.add(pv);
    mesh(rbox(W - 2 * T, H - 2 * T, 15, 3), pm, -hx, 0, 0, pv);
    const angle = 1.1;
    pv.rotation.y = p.open ? angle : 0;
    fronts.push({ pv, type: 'door', angle });
  }
  if (p.mount === 'floor') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      mesh(rbox(24, 20, 24, 2), mat('dark'), sx * (W / 2 - 40), 10, sz * (D / 2 - 40), g);
    }
  }
  g.userData.fronts = fronts;
}

export function buildModule(m) {
  const g = new THREE.Group();
  g.userData.moduleId = m.id;
  setActiveTune(m.params.tune || null);
  if (m.type === 'vanity') buildVanity(m.params, g);
  else if (m.type === 'mirror') buildMirror(m.params, g);
  else if (m.type === 'lens') buildLens(m.params, g);
  else buildShelf(m.params, g);
  setActiveTune(null);
  g.position.set(m.pos.x, 0, m.pos.z);
  g.rotation.y = (m.params.rot || 0) * Math.PI / 180;
  return g;
}

export function disposeGroup(g) {
  const cached = getCachedMaterials();
  g.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!cached.includes(m)) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    }
  });
}
