// SketchUp / Shapr3D 级双层交互标注与智能边面推拉手柄（Smart Gizmos）
// - 3D 精准尺寸线 + 延伸线 + 三角箭头
// - HTML Overlay 视网膜高清胶囊标注（点击尺寸数字直接原地输入修改！）
// - 选中组件左右/前侧/顶侧 3D 交互推拉手柄，直接拖拽缩放宽/深/高
import * as THREE from 'three';
import { cabinetMetrics, footprint, moduleYRange } from '../core/metrics.js';
import { formatDim, formatInputVal, parseDimInput } from '../core/units.js';
import { OPT_ZH } from '../core/schema.js';
import { computeClearances } from '../core/vcb.js';

export class DimensionController {
  constructor({ scene, overlayEl, viewportEl, onInlineEdit }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.viewportEl = viewportEl;
    this.onInlineEdit = onInlineEdit;
    this.dimGroup = null;
    this.gizmoGroup = null;
    this.anchors = []; // { pos: Vector3, el: HTMLElement }
    this.editingKey = null;
    this.visible = true;
  }

  clear() {
    if (this.dimGroup) {
      this.scene.remove(this.dimGroup);
      this.dimGroup.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      this.dimGroup = null;
    }
    if (this.gizmoGroup) {
      this.scene.remove(this.gizmoGroup);
      this.gizmoGroup.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      this.gizmoGroup = null;
    }
    if (!this.editingKey) {
      this.overlayEl.innerHTML = '';
      this.anchors = [];
    }
  }

  rebuild(state, mode, unit, lang) {
    this.clear();
    const showDims = mode === 'dim' || (mode === 'design' && state.dims !== false);
    this.visible = showDims;
    const m = state.modules.find(x => x.id === state.selectedId);
    if (!m) {
      this.overlayEl.innerHTML = '';
      this.anchors = [];
      return;
    }

    // 1. 设计模式智能推拉手柄（Smart Gizmos：宽/深/高直接拖拽）
    if (mode === 'design') {
      this._buildGizmos(m);
    }

    if (!showDims) {
      this.overlayEl.innerHTML = '';
      this.anchors = [];
      return;
    }

    // 2. SketchUp 风格 3D 尺寸线 + 高清 HTML 胶囊标签
    const p = m.params, ox = m.pos.x, oz = m.pos.z;
    const M = cabinetMetrics(p), fp = footprint(m);
    const W = fp.w, D = fp.d;
    const { y1: lo, y2: hi } = moduleYRange(m);
    const bodyH = p.height;
    const g = new THREE.Group();
    const OFF = 95, ZF = oz + D / 2 + OFF;
    const COL = 0x16786b;
    const EXT_COL = 0x93a5a8;

    const V = a => new THREE.Vector3(a[0], a[1], a[2]);
    const line = (a, b, col = COL) => {
      g.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([a, b]),
        new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: col === EXT_COL ? 0.55 : 0.92 })
      ));
    };
    const arrow = (tip, dir, perp, sz) => {
      const d = dir.clone().normalize();
      const pp = perp.clone().normalize().multiplyScalar(sz * 0.25);
      const ds = d.multiplyScalar(sz);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([
        ...tip.toArray(),
        ...tip.clone().add(ds).add(pp).toArray(),
        ...tip.clone().add(ds).sub(pp).toArray()
      ], 3));
      g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: COL, side: THREE.DoubleSide, depthTest: false })));
    };

    const addPill = (text, pos, editSpec = null) => {
      if (this.editingKey) return;
      const el = document.createElement('div');
      el.className = 'dim-pill' + (editSpec ? ' editable' : '');
      el.textContent = text;
      if (editSpec) {
        el.title = lang === 'zh' ? '点击原地修改尺寸' : 'Click to edit dimension';
        el.addEventListener('pointerdown', e => e.stopPropagation());
        el.addEventListener('click', e => {
          e.stopPropagation();
          this._openInlineEditor(el, editSpec, unit);
        });
      }
      this.overlayEl.appendChild(el);
      this.anchors.push({ pos: pos.clone(), el });
    };

    const dim = (a, b, perp, str, editSpec = null, extFromA = null, extFromB = null) => {
      const av = V(a), bv = V(b), pp = V(perp).normalize();
      if (extFromA) line(V(extFromA), av, EXT_COL);
      if (extFromB) line(V(extFromB), bv, EXT_COL);
      line(av, bv, COL);
      const dir = bv.clone().sub(av);
      if (dir.length() > 30) {
        arrow(av, dir, pp, 16);
        arrow(bv, dir.clone().negate(), pp, 16);
      }
      const mid = av.clone().add(bv).multiplyScalar(0.5);
      addPill(str, mid, editSpec);
    };

    const rotSwapped = ((p.rot || 0) % 180) !== 0;
    const widthKey = rotSwapped ? 'depth' : 'width';
    const depthKey = rotSwapped ? 'width' : 'depth';

    if (m.type === 'vanity') {
      // 主柜净宽（置于台面前上方，不遮挡龙头与盆胆）
      dim(
        [ox - W / 2, hi + OFF, ZF], [ox + W / 2, hi + OFF, ZF], [0, 1, 0],
        formatDim(W, unit), { moduleId: m.id, key: widthKey, val: p[widthKey] },
        [ox - W / 2, hi, oz + D / 2], [ox + W / 2, hi, oz + D / 2]
      );
      // 左侧高度标注：悬空柜标「柜高 + 总高」并错开 2.7*OFF；落地柜只标清晰柜高（避免两胶囊重叠）
      if (p.mount === 'wall') {
        dim(
          [ox - W / 2 - OFF, lo, oz + D / 2], [ox - W / 2 - OFF, lo + bodyH, oz + D / 2], [-1, 0, 0],
          formatDim(bodyH, unit), { moduleId: m.id, key: 'height', val: bodyH },
          [ox - W / 2, lo, oz + D / 2], [ox - W / 2, lo + bodyH, oz + D / 2]
        );
        dim(
          [ox - W / 2 - 2.7 * OFF, 0, oz + D / 2], [ox - W / 2 - 2.7 * OFF, hi, oz + D / 2], [-1, 0, 0],
          (lang === 'zh' ? '总高 ' : 'Top ') + formatDim(hi, unit),
          { moduleId: m.id, key: 'topHeight', val: p.topHeight || 850 }
        );
      } else {
        dim(
          [ox - W / 2 - OFF, 0, oz + D / 2], [ox - W / 2 - OFF, hi, oz + D / 2], [-1, 0, 0],
          (lang === 'zh' ? '总高 ' : 'H ') + formatDim(hi, unit),
          { moduleId: m.id, key: 'height', val: bodyH },
          [ox - W / 2, 0, oz + D / 2], [ox - W / 2, hi, oz + D / 2]
        );
      }
      // 深度标注抬升到台面齐平高度（彻底避开底部快捷条）
      dim(
        [ox + W / 2 + OFF, hi, oz - D / 2], [ox + W / 2 + OFF, hi, oz + D / 2], [0, 1, 0],
        formatDim(D, unit), { moduleId: m.id, key: depthKey, val: p[depthKey] },
        [ox + W / 2, hi, oz - D / 2], [ox + W / 2, hi, oz + D / 2]
      );
      // 施工图模式下展示台盆规格（设计模式保持画面极简，不遮挡鹅颈龙头）
      if (mode === 'dim' && p.basin !== 'none') {
        const bw = Math.round(M.basinR * 2), bd = Math.round(M.basinD * 2);
        const sName = lang === 'zh' ? (OPT_ZH[M.basinShape] || M.basinShape) : M.basinShape;
        addPill(`${sName} ${formatDim(bw, unit)}×${formatDim(bd, unit)}`, V([ox, hi + 205, oz - 20]));
      }
      // 镜底净距标注移至镜面右侧外沿，绝不遮挡龙头与盆体
      for (const mm of state.modules) {
        if (mm.id === m.id || !['mirror', 'lens'].includes(mm.type)) continue;
        const y0 = mm.params.bottomHeight || 1080;
        const gap = Math.round(y0 - hi);
        if (gap > 0 && gap < 900) {
          const mx = mm.pos.x + (mm.params.width || 600) / 2 + 56;
          const mz = mm.pos.z + 20;
          line(V([mx, hi, mz]), V([mx, y0, mz]), COL);
          addPill(
            (lang === 'zh' ? '镜底净距 ' : 'Gap ') + formatDim(gap, unit),
            V([mx + 30, hi + gap / 2, mz]),
            { moduleId: mm.id, key: 'bottomHeight', val: y0 }
          );
        }
      }
    } else {
      dim(
        [ox - W / 2, hi + OFF, ZF], [ox + W / 2, hi + OFF, ZF], [0, 1, 0],
        formatDim(W, unit), { moduleId: m.id, key: widthKey, val: p[widthKey] },
        [ox - W / 2, hi, oz + D / 2], [ox + W / 2, hi, oz + D / 2]
      );
      dim(
        [ox - W / 2 - OFF, lo, oz + D / 2], [ox - W / 2 - OFF, hi, oz + D / 2], [-1, 0, 0],
        formatDim(bodyH, unit), { moduleId: m.id, key: 'height', val: bodyH },
        [ox - W / 2, lo, oz + D / 2], [ox - W / 2, hi, oz + D / 2]
      );
      dim(
        [ox + W / 2 + OFF, lo + 20, oz - D / 2], [ox + W / 2 + OFF, lo + 20, oz + D / 2], [0, 1, 0],
        formatDim(D, unit), { moduleId: m.id, key: depthKey, val: p[depthKey] }
      );
    }

    // 自定义文字标注
    for (const nt of state.notes || []) {
      const p0 = V([ox + (nt.x || 0), lo + (nt.y || Math.round(bodyH * 0.6)), oz + (nt.z || D / 2)]);
      const p1 = V([p0.x + (nt.dx || 190), p0.y + 110, ZF]);
      line(p0, p1, 0x3b4d52);
      addPill(nt.text, p1);
    }

    // SketchUp 卷尺净距推理线（左墙 / 右墙 / 相邻侧柜实时间距）
    const clearances = computeClearances(m, state.modules, state.room);
    for (const cl of clearances) {
      const cCol = cl.kind === 'neighbor' ? 0xd97706 : 0xdc2626;
      const pA = V([cl.x1, cl.y, cl.z + 24]);
      const pB = V([cl.x2, cl.y, cl.z + 24]);
      const geo = new THREE.BufferGeometry().setFromPoints([pA, pB]);
      const ln = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: cCol, dashSize: 18, gapSize: 12 }));
      ln.computeLineDistances();
      g.add(ln);
      const mid = pA.clone().add(pB).multiplyScalar(0.5);
      const labelPrefix = cl.kind === 'leftWall'
        ? (lang === 'zh' ? '距左墙 ' : 'L-Wall ')
        : cl.kind === 'rightWall'
          ? (lang === 'zh' ? '距右墙 ' : 'R-Wall ')
          : (lang === 'zh' ? '净距 ' : 'Gap ');
      const el = document.createElement('div');
      el.className = 'dim-pill clearance';
      el.textContent = labelPrefix + formatDim(cl.gap, unit);
      this.overlayEl.appendChild(el);
      this.anchors.push({ pos: mid, el });
    }

    this.dimGroup = g;
    this.scene.add(g);
  }

  _buildGizmos(m) {
    const p = m.params, ox = m.pos.x, oz = m.pos.z;
    const fp = footprint(m);
    const { y1: lo, y2: hi } = moduleYRange(m);
    const cy = (lo + hi) / 2;
    const g = new THREE.Group();
    g.name = 'SmartGizmos';

    const rotSwapped = ((p.rot || 0) % 180) !== 0;
    const mkHandle = (pos, rotZ, rotX, color, axis, key, sign) => {
      const geo = new THREE.ConeGeometry(16, 44, 16);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88, depthTest: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      mesh.rotation.z = rotZ;
      mesh.rotation.x = rotX;
      mesh.renderOrder = 999;
      mesh.userData.gizmo = { moduleId: m.id, axis, key, sign };
      g.add(mesh);
    };

    // 左右拉宽手柄（翠青色）
    mkHandle([ox + fp.w / 2 + 44, cy, oz + fp.d / 2 * 0.4], -Math.PI / 2, 0, 0x16a085, 'x', rotSwapped ? 'depth' : 'width', 1);
    mkHandle([ox - fp.w / 2 - 44, cy, oz + fp.d / 2 * 0.4], Math.PI / 2, 0, 0x16a085, 'x', rotSwapped ? 'depth' : 'width', -1);
    // 前侧拉深手柄（琥珀蓝）
    mkHandle([ox, cy, oz + fp.d / 2 + 48], 0, Math.PI / 2, 0x2980b9, 'z', rotSwapped ? 'width' : 'depth', 1);
    // 顶部拉高手柄（暖金色）
    mkHandle([ox, hi + 44, oz], 0, 0, 0xd48c1c, 'y', 'height', 1);

    this.gizmoGroup = g;
    this.scene.add(g);
  }

  _openInlineEditor(el, editSpec, unit) {
    this.editingKey = editSpec.key;
    el.classList.add('editing');
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'dim-input';
    inp.value = formatInputVal(editSpec.val, unit);
    el.textContent = '';
    el.appendChild(inp);
    inp.focus();
    inp.select();

    const finish = (apply) => {
      if (!this.editingKey) return;
      this.editingKey = null;
      if (apply) {
        const mm = parseDimInput(inp.value, unit);
        if (mm !== null && mm > 0) {
          this.onInlineEdit(editSpec.moduleId, editSpec.key, mm);
          return;
        }
      }
      el.classList.remove('editing');
      el.textContent = formatDim(editSpec.val, unit);
    };

    inp.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    inp.addEventListener('blur', () => finish(true));
  }

  getGizmoMeshes() {
    return this.gizmoGroup ? this.gizmoGroup.children : [];
  }

  setCleanHidden(hidden) {
    if (this.dimGroup) this.dimGroup.visible = !hidden && this.visible;
    if (this.gizmoGroup) this.gizmoGroup.visible = !hidden;
    this.overlayEl.style.display = (!hidden && this.visible) ? 'block' : 'none';
  }

  /**
   * 每帧将 3D 锚点投影为高清 2D 屏幕坐标
   */
  updateProjection(camera) {
    if (!this.anchors.length || !this.visible) return;
    const w = this.viewportEl.clientWidth;
    const h = this.viewportEl.clientHeight;
    if (!w || !h) return;
    // 若底部悬浮快捷条（#ctxbar）可见，提前计算相对视口的安全避让区域
    let avoid = null;
    if (this._ctxBar === undefined) this._ctxBar = document.getElementById('ctxbar');
    if (this._ctxBar && this._ctxBar.classList.contains('show')) {
      const vpRect = this.viewportEl.getBoundingClientRect();
      const cbRect = this._ctxBar.getBoundingClientRect();
      if (cbRect.width > 0 && cbRect.height > 0) {
        avoid = {
          left: cbRect.left - vpRect.left - 8,
          right: cbRect.right - vpRect.left + 8,
          top: cbRect.top - vpRect.top - 8
        };
      }
    }
    const v = new THREE.Vector3();
    const primaryRects = [];
    const items = [];
    for (const a of this.anchors) {
      v.copy(a.pos).project(camera);
      if (v.z > 1 || v.z < -1) {
        a.el.style.opacity = '0';
        continue;
      }
      if (!a.hw && a.el.offsetWidth) {
        a.hw = a.el.offsetWidth * 0.5;
        a.hh = a.el.offsetHeight * 0.5;
      }
      const hw = a.hw || 44;
      const hh = a.hh || 12;
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      const isClearance = a.el.classList.contains('clearance');
      if (!isClearance) primaryRects.push({ x, y, hw, hh });
      items.push({ a, x, y, hw, hh, isClearance });
    }
    for (const it of items) {
      let y = it.y;
      // 净距胶囊若与主尺寸胶囊相交，顺延下移避开（仅动辅助净距标签，不偏移主尺寸）
      if (it.isClearance) {
        for (const p of primaryRects) {
          if (it.x + it.hw + 4 > p.x - p.hw && it.x - it.hw - 4 < p.x + p.hw &&
              y + it.hh + 4 > p.y - p.hh && y - it.hh - 4 < p.y + p.hh) {
            y = p.y + p.hh + it.hh + 8;
          }
        }
      }
      if (avoid && it.x + it.hw > avoid.left && it.x - it.hw < avoid.right && y + it.hh > avoid.top) {
        y = Math.max(it.hh + 8, avoid.top - it.hh);
      }
      it.a.el.style.opacity = '1';
      it.a.el.style.transform = `translate(-50%, -50%) translate(${it.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }
}
