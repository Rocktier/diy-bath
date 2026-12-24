// VanityLab Studio 总控引擎（原生 ES Module，零外部构建与 CDN 依赖）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

import {
  MATERIALS, DEFAULT_ROOM, DEFAULT_PRICING, DEFAULTS, SCHEMAS,
  STYLE_COLLECTIONS, TILES, I18N, MAT_ZH, LABEL_ZH, OPT_ZH, GROUP_ZH, TILE_ZH
} from './core/schema.js';
import {
  cabinetMetrics, footprint, moduleYRange, clampZ, collisionIds, mirrorWidthFor, mirrorBottomFor
} from './core/metrics.js';
import { formatDim, formatInputVal, parseDimInput } from './core/units.js';
import { resolveVCBValue } from './core/vcb.js';
import { validateModule } from './core/validate.js';
import { compileBOM, computeQuote, buildBomCSV, bomPartLabel } from './core/bom.js';
import { exportDXF } from './core/dxf.js';
import { sanitizeState as sanitizeCore } from './core/state.js';
import { canUse, watermarkText, tierLabel, FEATURES } from './core/entitlement.js';
import { detectEdition, isCloudEdition, isOfflineEdition } from './core/edition.js';
import { LICENSE_KEY, verifyLicense, licenseTier, publicKeyFromHost } from './core/license.js';
import { templateFor, templateFooter, templateOptions } from './core/quote-template.js';
import { CloudClient, loadSession, saveSession, clearSession } from './cloud/client.js';
import { accountMenuHtml } from './ui/account.js';
import { setupStudioLights, buildRoomGroup } from './render/studio.js';
import { texFor } from './render/materials.js';
import { buildModule, disposeGroup } from './render/geometry.js';
import { DimensionController } from './render/dimensions.js';
import { ICONS, iconForGroup } from './ui/icons.js';
import { openProposalSheet } from './ui/sheet.js';

const $ = s => document.querySelector(s);
const clone = o => JSON.parse(JSON.stringify(o));

const PROJECTS_KEY = 'vanitylab-projects-v2';
const PREFS_KEY = 'vanitylab-prefs-v2';

let lang = 'zh';
let unit = 'mm';       // 'mm' | 'in' | 'frac'
let theme = 'light';   // 'light' | 'dark'
let mode = 'design';   // 'design' | 'dim' | 'render'
let currentView = 'persp';
let rightTab = 'props'; // 'props' | 'room' | 'quote'
let activeCollection = STYLE_COLLECTIONS[0].id;

let projects = [], currentPid = null, pidSeq = 1;
const newPid = () => 'p' + Date.now().toString(36) + (pidSeq++);

const state = {
  modules: [],
  selectedId: null,
  dims: true,
  notes: [],
  room: clone(DEFAULT_ROOM),
  pricing: clone(DEFAULT_PRICING)
};

let uid = 1, history = [], hi = -1;
let renderer, scene, camera, orthoCam, activeCam, controls, root, roomGroup, collisionGroup, gridMesh, raycaster, floorPlane, centerGuide, axisGuide;
let dimCtrl = null;
let toastTimer = null;
let xrayOn = false;
let edgesOn = false;
let lockedAxis = null; // null | 'x' | 'z'（方向键推理轴锁定）
let vcbBuffer = '';
let vcbTargetKey = 'width';
let lastGizmoKey = null;
const xrayMatCache = new WeakMap();
const edition = detectEdition();
let session = isCloudEdition(edition) ? loadSession() : { token: '', tier: 'trial', user: 'license' };
let licenseOk = false;
const cloud = new CloudClient('/api');

const T = k => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
const L = (k, fallback) => lang === 'zh' ? (LABEL_ZH[k] || fallback || k) : (fallback || k);
const O = v => lang === 'zh' ? (OPT_ZH[v] || v) : v;

function safeSet(key, val) {
  try { localStorage.setItem(key, val); } catch (e) { console.warn('storage write failed', e); }
}

function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- 阶段 61：权益 / 账号 / 云同步 / 分享 ---------- */
function applyWatermark() {
  const el = $('#watermark');
  if (!el) return;
  const txt = watermarkText(session.tier, lang);
  el.textContent = txt;
  el.hidden = !txt;
}

function renderAccountMenu() {
  const el = $('#accountBody');
  if (!el) return;
  el.innerHTML = accountMenuHtml(session, lang, edition, licenseOk);
  wireAccountMenu();
}

function refreshAccount() {
  renderAccountMenu();
  applyWatermark();
  renderRightPanel();
}

async function applyLicense() {
  if (!isOfflineEdition(edition)) return;
  const text = localStorage.getItem(LICENSE_KEY) || '';
  const res = await verifyLicense(text, publicKeyFromHost());
  licenseOk = !!res.ok;
  session = { token: '', tier: licenseOk ? licenseTier(res.payload) : 'trial', user: 'license' };
  refreshAccount();
}

function requireFeature(feature) {
  if (canUse(session.tier, feature)) return true;
  toast(`${T('locked')} · ${tierLabel(session.tier, lang)} → ${tierLabel(feature === 'cloud' || feature === 'cost' || feature === 'template' ? 'store' : 'guide', lang)}`);
  if ($('#accountMenu')) $('#accountMenu').open = true;
  return false;
}

function wireAccountMenu() {
  const $a = s => $('#accountBody').querySelector(s);
  const importBtn = $a('#importLicense');
  if (importBtn) importBtn.onclick = () => $a('#licenseFile').click();
  const licenseFile = $a('#licenseFile');
  if (licenseFile) licenseFile.onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    localStorage.setItem(LICENSE_KEY, (await f.text()).trim());
    await applyLicense();
    toast(licenseOk ? (lang === 'zh' ? '离线授权已验证' : 'Offline license verified')
      : (lang === 'zh' ? '授权文件无效或已过期' : 'Invalid or expired license'));
  };
  const login = $a('#loginDev');
  if (login) login.onclick = async () => {
    const tier = $a('#devTier').value;
    const r = await cloud.loginMock(tier);
    session = r.ok ? { token: r.token, tier: r.user.tier, user: r.user.id } : { token: '', tier, user: 'local' };
    saveSession(session); refreshAccount();
    toast(r.ok ? (lang === 'zh' ? '已登录' : 'Signed in') : (lang === 'zh' ? '本地演示模式（无云端）' : 'Local demo mode'));
  };
  $a('#logoutBtn') && ($a('#logoutBtn').onclick = async () => {
    if (session.token) await cloud.request('/logout', { method: 'POST', token: session.token });
    clearSession(); session = loadSession(); refreshAccount();
    toast(lang === 'zh' ? '已退出' : 'Signed out');
  });
  $('#accountBody').querySelectorAll('[data-plan]').forEach(b => b.onclick = async () => {
    const tier = b.dataset.plan;
    if (session.token) {
      const r = await cloud.subscribe(session.token, tier);
      if (r.ok) session.tier = r.tier; else toast(lang === 'zh' ? '云端升级失败' : 'Upgrade failed');
    } else session.tier = tier;
    saveSession(session); refreshAccount();
  });
  const push = $a('#cloudPush');
  if (push) push.onclick = async () => {
    if (!requireFeature(FEATURES.cloud)) return;
    if (!session.token) return toast(lang === 'zh' ? '请先登录门店账号' : 'Sign in first');
    const r = await cloud.push(session.token, projects);
    if (r.ok) toast(T('cloudSynced'));
    else { cloud.pushLocal(projects); toast(lang === 'zh' ? '云端不可用，已本地备份' : 'Offline — saved locally'); }
  };
  const pull = $a('#cloudPull');
  if (pull) pull.onclick = async () => {
    if (!requireFeature(FEATURES.cloud)) return;
    if (!session.token) return toast(lang === 'zh' ? '请先登录门店账号' : 'Sign in first');
    const r = await cloud.pull(session.token);
    const incoming = r.ok ? r.projects : cloud.pullLocal();
    if (!incoming.length) return toast(lang === 'zh' ? '云端暂无方案' : 'No cloud plans');
    const byId = new Map(projects.map(p => [p.id, p]));
    incoming.forEach(p => { if (p?.id && Array.isArray(p.data?.modules)) byId.set(p.id, { ...p, data: sanitizeState(p.data) }); });
    projects = [...byId.values()];
    saveProjects(); renderProjectUI(); activateProject(currentPid && byId.has(currentPid) ? currentPid : projects[0].id);
    toast(r.ok ? T('cloudSynced') : (lang === 'zh' ? '已载入本地备份' : 'Loaded local backup'));
  };
  const share = $a('#shareLink');
  if (share) share.onclick = async () => {
    if (!requireFeature(FEATURES.share)) return;
    const payload = { name: projects.find(x => x.id === currentPid)?.name || 'VanityLab', data: clone(state) };
    let url;
    if (session.token) {
      const r = await cloud.createShare(session.token, payload);
      if (r.ok) url = cloud.shareUrl(r.id);
    }
    url = url || cloud.localShareUrl(payload);
    try {
      await navigator.clipboard.writeText(url);
      toast(lang === 'zh' ? '只读链接已复制' : 'Read-only link copied');
    } catch (e) {
      prompt(lang === 'zh' ? '复制只读 3D 链接：' : 'Copy read-only 3D link:', url);
    }
  };
}

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    if (p.lang === 'en' || p.lang === 'zh') lang = p.lang;
    if (['mm', 'in', 'frac'].includes(p.unit)) unit = p.unit;
    if (p.theme === 'dark' || p.theme === 'light') theme = p.theme;
  } catch (e) {}
}

function savePrefs() {
  safeSet(PREFS_KEY, JSON.stringify({ lang, unit, theme }));
}

/* ---------- 持久化与规范化 ---------- */
function sanitizeState(raw) { return sanitizeCore(raw, () => uid++); }

function loadProjects() {
  try {
    // 兼容迁移旧版 localStorage
    const rawV2 = localStorage.getItem(PROJECTS_KEY);
    const rawOld = localStorage.getItem('vanitylab-projects');
    const parsed = JSON.parse(rawV2 || rawOld || '[]');
    projects = Array.isArray(parsed)
      ? parsed.filter(p => p && typeof p === 'object' && Array.isArray(p.data?.modules))
        .map(p => ({ id: p.id || newPid(), name: p.name || '我的设计', data: sanitizeState(p.data) }))
      : [];
  } catch (e) { projects = []; }

  if (!projects.length) {
    projects = [{ id: newPid(), name: lang === 'zh' ? '极简悬空 900' : 'Pure Float 900', data: sanitizeState({}) }];
    saveProjects();
  }
}

function saveProjects() {
  safeSet(PROJECTS_KEY, JSON.stringify(projects));
}

function save() {
  const p = projects.find(x => x.id === currentPid);
  if (p) p.data = clone(state);
  saveProjects();
}

function pushHistory() {
  history = history.slice(0, hi + 1);
  history.push(clone(state));
  if (history.length > 60) history.shift();
  hi = history.length - 1;
  save();
  updateHistoryBtns();
}

function commit() {
  pushHistory();
  rebuildAll();
  renderRightPanel();
  updateHUD();
}

function undo() {
  if (hi <= 0) return;
  hi--;
  Object.assign(state, sanitizeState(history[hi]));
  rebuildAll();
  renderRightPanel();
  updateHUD();
  updateHistoryBtns();
}

function redo() {
  if (hi >= history.length - 1) return;
  hi++;
  Object.assign(state, sanitizeState(history[hi]));
  rebuildAll();
  renderRightPanel();
  updateHUD();
  updateHistoryBtns();
}

function updateHistoryBtns() {
  const u = $('#undo'), r = $('#redo');
  if (u) {
    u.disabled = hi <= 0;
    u.title = hi > 0 ? `${T('undo')} (${hi})` : T('undo');
  }
  if (r) r.disabled = hi >= history.length - 1;
}

/* ---------- 3D 场景与重建 ---------- */
function rebuildRoom() {
  if (!scene) return;
  if (roomGroup) {
    scene.remove(roomGroup);
    disposeGroup(roomGroup);
  }
  const vanity = state.modules.find(m => m.type === 'vanity');
  roomGroup = buildRoomGroup(state.room, vanity, mode, theme);
  scene.add(roomGroup);
  const bgHex = theme === 'dark' ? 0x161a1e : (state.room.wallStyle === 'microcement' ? 0xd9dddd : 0xe9eef0);
  scene.background = new THREE.Color(bgHex);
}

function updateCollisions() {
  if (collisionGroup) {
    scene.remove(collisionGroup);
    collisionGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    collisionGroup = null;
  }
  if (!scene || !root) return;
  const ids = collisionIds(state.modules);
  const g = new THREE.Group();
  for (const id of ids) {
    const c = root.children.find(x => x.userData.moduleId === id);
    if (c) g.add(new THREE.BoxHelper(c, 0xc0392b));
  }
  if (mode === 'render') g.visible = false;
  collisionGroup = g;
  scene.add(g);

  const warn = $('#warn');
  if (warn) {
    warn.hidden = !ids.size;
    warn.textContent = ids.size ? `⚠ ${ids.size} ${T('overlap')}` : '';
  }
}

function updateIssues() {
  const box = $('#issues');
  if (!box) return;
  const m = state.modules.find(x => x.id === state.selectedId);
  const list = m ? validateModule(m, state.room) : [];
  if (!list.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.innerHTML = `<b>⚠ ${list.length} ${T(list.length > 1 ? 'constraints' : 'constraint')}</b>` +
    list.map((v, i) => `<div class="issue"><span>${lang === 'zh' ? (v.z || v.msg) : v.msg}</span><button data-fix="${i}">${T('fix')}</button></div>`).join('');
  box.querySelectorAll('[data-fix]').forEach(b => {
    b.onclick = () => {
      const v = list[+b.dataset.fix];
      for (const k in v.fix) m.params[k] = v.fix[k];
      m.pos.z = clampZ(m, m.pos.z);
      commit();
      toast(lang === 'zh' ? '已自动按工艺规范修复' : 'Auto-fixed');
    };
  });
}

function rebuildAll() {
  if (!root) return;
  for (const c of [...root.children]) { root.remove(c); disposeGroup(c); }
  for (const m of state.modules) root.add(buildModule(m));
  rebuildRoom();
  applyVisualModes();
  updateSelection();
}

function rebuildModule(m) {
  if (!root) return;
  const i = root.children.findIndex(c => c.userData.moduleId === m.id);
  if (i < 0) return;
  const old = root.children[i], fresh = buildModule(m);
  root.remove(old); disposeGroup(old); root.add(fresh);
  applyVisualModes();
  updateSelection();
}

/* ---------- SketchUp 招牌能力：X-Ray 透视 + 建筑轮廓线 + 推理轴线 + VCB ---------- */
const xrayGhostMat = new THREE.MeshStandardMaterial({
  color: 0x8ea9b5, transparent: true, opacity: 0.24, depthWrite: false, roughness: 0.6
});
const edgeLineMat = new THREE.LineBasicMaterial({
  color: 0x0f171a, transparent: true, opacity: 0.86
});

function applyVisualModes() {
  if (!root) return;
  const showEdges = edgesOn || mode === 'dim';
  root.traverse(obj => {
    if (!obj.isMesh || obj.userData.isEdgeOverlay) return;
    // 1. X-Ray 透视：半透明柜体板件，保持盆胆/镀铬/水电件实体清晰
    if (xrayOn) {
      if (!xrayMatCache.has(obj)) xrayMatCache.set(obj, obj.material);
      const orig = xrayMatCache.get(obj);
      const isHighlight = orig && orig.metalness > 0.8;
      if (!isHighlight) {
        obj.material = xrayGhostMat;
        obj.castShadow = false;
      }
    } else if (xrayMatCache.has(obj)) {
      obj.material = xrayMatCache.get(obj);
      xrayMatCache.delete(obj);
      obj.castShadow = true;
    }

    // 2. SketchUp Crisp Architectural Edges 轮廓线
    const existing = obj.children.find(c => c.userData && c.userData.isEdgeOverlay);
    if (showEdges && !existing && obj.geometry) {
      const eg = new THREE.EdgesGeometry(obj.geometry, 20);
      const ls = new THREE.LineSegments(eg, edgeLineMat);
      ls.userData.isEdgeOverlay = true;
      obj.add(ls);
    } else if (!showEdges && existing) {
      obj.remove(existing);
      if (existing.geometry) existing.geometry.dispose();
    }
  });
  const xb = $('#xrayBtn'), eb = $('#edgesBtn');
  if (xb) xb.classList.toggle('on', xrayOn);
  if (eb) eb.classList.toggle('on', showEdges);
}

function toggleXray() {
  xrayOn = !xrayOn;
  applyVisualModes();
  toast(xrayOn
    ? (lang === 'zh' ? 'X-Ray 透视已开启：可检查盆胆/U型抽/水电避让' : 'X-Ray view ON')
    : (lang === 'zh' ? 'X-Ray 透视已关闭' : 'X-Ray view OFF'));
}

function toggleEdges() {
  edgesOn = !edgesOn;
  applyVisualModes();
  toast(edgesOn
    ? (lang === 'zh' ? '建筑轮廓线已开启' : 'Crisp edges ON')
    : (lang === 'zh' ? '建筑轮廓线已关闭' : 'Crisp edges OFF'));
}

function updateAxisGuide(axis, origin) {
  if (!scene) return;
  if (!axis) {
    if (axisGuide) axisGuide.visible = false;
    return;
  }
  const color = axis === 'x' ? 0xdc2626 : 0x16a34a;
  const pts = axis === 'x'
    ? [new THREE.Vector3(-4000, 12, origin.z), new THREE.Vector3(4000, 12, origin.z)]
    : [new THREE.Vector3(origin.x, 12, -400), new THREE.Vector3(origin.x, 12, 3200)];
  if (axisGuide) {
    scene.remove(axisGuide);
    axisGuide.geometry.dispose();
    axisGuide.material.dispose();
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  axisGuide = new THREE.Line(geo, new THREE.LineDashedMaterial({ color, dashSize: 30, gapSize: 18 }));
  axisGuide.computeLineDistances();
  scene.add(axisGuide);
}

function updateVCB() {
  const box = $('#vcbBox'), lbl = $('#vcbLabel'), val = $('#vcbVal');
  if (!box || !lbl || !val) return;
  const m = state.modules.find(x => x.id === state.selectedId);
  if (!m || mode === 'render') { box.hidden = true; return; }
  box.hidden = false;
  box.classList.toggle('typing', vcbBuffer.length > 0);
  if (lockedAxis) {
    lbl.textContent = lockedAxis === 'x'
      ? (lang === 'zh' ? '红轴 X 锁定' : 'Axis X (Red)')
      : (lang === 'zh' ? '绿轴 Z 锁定' : 'Axis Z (Green)');
    val.textContent = `X ${m.pos.x} · Z ${m.pos.z}`;
    return;
  }
  const key = lastGizmoKey || vcbTargetKey || 'width';
  const kName = L(key, key);
  lbl.textContent = kName;
  val.textContent = vcbBuffer.length ? vcbBuffer : formatDim(m.params[key] ?? m.params.width, unit);
}

function updateSelection() {
  if (dimCtrl) dimCtrl.rebuild(state, mode, unit, lang);
  updateCollisions();
  updateIssues();
  renderCtxBar();
}

function updateHUD() {
  const m = state.modules.find(x => x.id === state.selectedId);
  const selEl = $('#selInfo');
  if (selEl) {
    selEl.textContent = m
      ? `${T(m.type)} · ${formatDim(m.params.width, unit)} × ${formatDim(m.params.depth, unit)} × ${formatDim(m.params.height, unit)}`
      : T('noSel');
  }
  const q = computeQuote(state.modules, state.pricing);
  const qVal = $('#quoteTotalHud');
  if (qVal) qVal.textContent = `${q.symbol}${q.retailTotal.toLocaleString()}`;
  const qLbl = $('#quoteLabelHud');
  if (qLbl) qLbl.textContent = T('estTotal');
  updateIssues();
  renderCtxBar();
  updateVCB();
}

/* ---------- 相机与正交视图 ---------- */
function setView(v) {
  currentView = v;
  const box = new THREE.Box3().setFromObject(root);
  const c = box.isEmpty() ? new THREE.Vector3(0, 720, 0) : box.getCenter(new THREE.Vector3());
  const size = box.isEmpty() ? new THREE.Vector3(960, 1200, 560) : box.getSize(new THREE.Vector3());
  const max = Math.max(size.x, size.y, size.z, 760);
  const dist = max * 1.85;
  const dir = { persp: [0.78, 0.46, 1.32], front: [0, 0, 1], side: [1, 0, 0], top: [0, 1, 0] }[v];
  const ortho = v !== 'persp';
  activeCam = ortho ? orthoCam : camera;

  if (ortho) {
    const vp = $('#viewport');
    const asp = vp.clientWidth / Math.max(1, vp.clientHeight);
    const projH = v === 'top' ? size.z : size.y;
    const projW = v === 'side' ? size.z : size.x;
    const span = Math.max(500, projH * 1.38, projW * 1.38 / asp);
    orthoCam.left = -span * asp / 2;
    orthoCam.right = span * asp / 2;
    orthoCam.top = span / 2;
    orthoCam.bottom = -span / 2;
    orthoCam.position.copy(c).addScaledVector(new THREE.Vector3(...dir).normalize(), dist);
    orthoCam.up.set(0, v === 'top' ? 0 : 1, v === 'top' ? -1 : 0);
    orthoCam.zoom = 1;
    orthoCam.lookAt(c);
    orthoCam.updateProjectionMatrix();
  } else {
    camera.position.copy(c).addScaledVector(new THREE.Vector3(...dir).normalize(), dist);
  }
  controls.object = activeCam;
  controls.target.copy(c);
  controls.update();
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
}

function setMode(v) {
  mode = v;
  document.querySelectorAll('#modes button').forEach(b => b.classList.toggle('on', b.dataset.m === v));
  document.body.classList.toggle('mode-render', v === 'render');
  if (gridMesh) gridMesh.visible = v !== 'render';
  if (v === 'render') {
    if (collisionGroup) collisionGroup.visible = false;
  } else {
    updateCollisions();
  }
  rebuildRoom();
  applyVisualModes();
  if (dimCtrl) dimCtrl.rebuild(state, mode, unit, lang);
  renderCtxBar();
  updateVCB();
}

function withCleanScene(fn) {
  const hides = [collisionGroup, centerGuide, axisGuide, gridMesh].filter(Boolean);
  const states = hides.map(o => o.visible);
  hides.forEach(o => { o.visible = false; });
  if (dimCtrl) dimCtrl.setCleanHidden(true);
  try { return fn(); }
  finally {
    hides.forEach((o, i) => { o.visible = states[i]; });
    if (dimCtrl) dimCtrl.setCleanHidden(false);
  }
}

function snapshotViews() {
  const savedView = currentView;
  const savedPos = camera.position.clone();
  const savedTarget = controls.target.clone();
  const savedOrthoPos = orthoCam.position.clone();
  const savedOrthoZoom = orthoCam.zoom;
  const shots = {};

  withCleanScene(() => {
    for (const v of ['persp', 'front', 'side', 'top']) {
      setView(v);
      renderer.render(scene, activeCam);
      shots[v] = renderer.domElement.toDataURL('image/png');
    }
  });

  // 严格恢复主相机与控制器状态
  setView(savedView);
  camera.position.copy(savedPos);
  orthoCam.position.copy(savedOrthoPos);
  orthoCam.zoom = savedOrthoZoom;
  orthoCam.updateProjectionMatrix();
  controls.target.copy(savedTarget);
  controls.update();
  renderer.render(scene, activeCam);
  return shots;
}

/* ---------- 参数修改与联动 ---------- */
function followMirror(k, v) {
  for (const mm of state.modules) {
    if (mm.type !== 'mirror' && mm.type !== 'lens') continue;
    let n = null;
    if (k === 'width' && !mm.params.wLock) {
      n = mm.type === 'lens' ? Math.max(300, Math.min(1400, mirrorWidthFor(v))) : mirrorWidthFor(v);
    }
    if (k === 'topHeight' && !mm.params.bLock) n = mirrorBottomFor(v);
    if (n !== null && mm.params[k === 'width' ? 'width' : 'bottomHeight'] !== n) {
      mm.params[k === 'width' ? 'width' : 'bottomHeight'] = n;
      rebuildModule(mm);
    }
  }
}

function setParam(k, v, targetId = state.selectedId, rebuildInspector = false) {
  const m = state.modules.find(x => x.id === targetId);
  if (!m) return;
  const sf = (SCHEMAS[m.type] || []).find(x => x.k === k);
  if (sf && !sf.t && Number.isFinite(v)) v = Math.max(sf.min, Math.min(sf.max, v));

  if (k.startsWith('tune.')) {
    m.params.tune = m.params.tune || {};
    m.params.tune[k.slice(5)] = v;
    rebuildModule(m); save(); return;
  }

  m.params[k] = v;

  if (m.type === 'vanity' && k === 'basin') {
    const sh = m.params.basinShape;
    if (v === 'vessel' && !['square', 'round'].includes(sh)) m.params.basinShape = 'round';
    if (v === 'integrated' && !['roundRect', 'square', 'round', 'oval'].includes(sh)) m.params.basinShape = 'roundRect';
    rebuildInspector = true;
  }
  if (m.type === 'vanity' && k === 'frontLayout' && v === 'split') {
    if ((m.params.drawerCount || 0) === 0) m.params.drawerCount = 2;
    if ((m.params.doorCount || 0) === 0) m.params.doorCount = 1;
    rebuildInspector = true;
  }
  if ((m.type === 'mirror' || m.type === 'lens') && k === 'width') m.params.wLock = true;
  if ((m.type === 'mirror' || m.type === 'lens') && k === 'bottomHeight') m.params.bLock = true;

  if (k === 'material' || k === 'countertop') {
    const d = MATERIALS[v] || MATERIALS.white;
    m.params.tune = { r: d.r, m: d.m || 0, cc: d.cc || 0 };
  }
  if (m.params.frontLayout !== 'split') {
    if (k === 'drawerCount' && v > 0) m.params.doorCount = 0;
    if (k === 'doorCount' && v > 0) m.params.drawerCount = 0;
  }
  if (m.type === 'vanity' && (k === 'width' || k === 'topHeight')) followMirror(k, v);
  m.pos.z = clampZ(m, m.pos.z);

  rebuildModule(m);
  if (m.type === 'vanity') rebuildRoom();
  if (sf && sf.t === 'select') rebuildInspector = true;
  if (rebuildInspector && rightTab === 'props') renderRightPanel();
  if (rightTab === 'quote') renderRightPanel();
  updateHUD();
  save();
}

function toggleFronts() {
  const m = state.modules.find(x => x.id === state.selectedId);
  if (!m || m.params.open === undefined) return;
  if (m.type === 'shelf' && (m.params.openMode || 'full') === 'full') return;
  m.params.open = m.params.open ? 0 : 1;
  save();
  if (rightTab === 'props') renderRightPanel();
  renderCtxBar();
  toast(m.params.open ? T('openFronts') : T('closeFronts'));
}

/* ---------- 3D 交互：推拉手柄 + 墙面拖拽 + 地面拖拽 + 吸附 ---------- */
let downPt = null, drag = null;

function ndc(e) {
  const r = renderer.domElement.getBoundingClientRect();
  return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
}

function pickModule(e) {
  raycaster.setFromCamera(ndc(e), activeCam);
  const hits = raycaster.intersectObjects(root.children, true);
  if (hits.length) {
    let o = hits[0].object;
    while (o && !o.userData.moduleId) o = o.parent;
    return o ? o.userData.moduleId : null;
  }
  return null;
}

function snapCenterX(m, x) {
  let best = null, bd = 40;
  for (const o of state.modules) {
    if (o.id === m.id) continue;
    const d = Math.abs(x - o.pos.x);
    if (d < bd) { bd = d; best = o.pos.x; }
  }
  return best;
}

function updateCenterGuide(x) {
  if (!scene) return;
  if (!centerGuide) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2400, 0)]);
    centerGuide = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0x0f766e, dashSize: 22, gapSize: 14 }));
    centerGuide.computeLineDistances();
    scene.add(centerGuide);
  }
  if (x === null) { centerGuide.visible = false; return; }
  centerGuide.visible = true;
  centerGuide.position.set(x, 0, 0);
}

function onDown(e) {
  if (e.button !== 0) return;
  downPt = { x: e.clientX, y: e.clientY };

  // 1. 优先命中 Smart Gizmo 推拉手柄（Shapr3D/SketchUp 式原地调尺寸）
  if (mode === 'design' && dimCtrl) {
    const gizmos = dimCtrl.getGizmoMeshes();
    if (gizmos.length) {
      raycaster.setFromCamera(ndc(e), activeCam);
      const ghits = raycaster.intersectObjects(gizmos, false);
      if (ghits.length) {
        const gd = ghits[0].object.userData.gizmo;
        const m = state.modules.find(x => x.id === gd.moduleId);
        if (m) {
          const plane = gd.axis === 'y'
            ? new THREE.Plane(new THREE.Vector3(0, 0, 1), -(m.pos.z || 0))
            : floorPlane;
          const pt = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(plane, pt)) {
            drag = {
              mode: 'gizmo', id: m.id, axis: gd.axis, key: gd.key, sign: gd.sign,
              startPt: pt.clone(), startVal: m.params[gd.key], moved: false
            };
            controls.enabled = false;
            renderer.domElement.style.cursor = gd.axis === 'y' ? 'ns-resize' : 'ew-resize';
            return;
          }
        }
      }
    }
  }

  // 2. 命中模块本身
  const id = pickModule(e);
  if (id != null) {
    state.selectedId = id;
    updateSelection();
    if (rightTab === 'props') renderRightPanel();
    updateHUD();
    const m = state.modules.find(x => x.id === id);
    const wallDrag = (m.type === 'mirror' || m.type === 'lens') && (currentView === 'front' || e.shiftKey);
    raycaster.setFromCamera(ndc(e), activeCam);
    const pt = new THREE.Vector3();
    if (wallDrag) {
      const wp = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(m.pos.z || 0));
      if (raycaster.ray.intersectPlane(wp, pt)) {
        drag = { id, mode: 'wall', key: 'bottomHeight', y0: (m.params.bottomHeight || 1080) - pt.y, moved: false };
        controls.enabled = false;
        renderer.domElement.style.cursor = 'ns-resize';
      }
    } else if (raycaster.ray.intersectPlane(floorPlane, pt)) {
      drag = { id, mode: 'floor', ox: m.pos.x - pt.x, oz: m.pos.z - pt.z, moved: false };
      controls.enabled = false;
      renderer.domElement.style.cursor = 'grabbing';
    }
  }
}

function syncFieldDom(key, val) {
  const rng = document.querySelector(`#rightBody [data-k="${key}"]`);
  const num = document.querySelector(`#rightBody [data-num="${key}"]`);
  if (rng) rng.value = val;
  if (num) {
    num.value = formatInputVal(val, unit);
    const b = num.closest('.field')?.querySelector('label b');
    if (b) b.textContent = formatDim(val, unit);
  }
}

function onMove(e) {
  if (!drag) return;
  raycaster.setFromCamera(ndc(e), activeCam);
  const pt = new THREE.Vector3();
  const m = state.modules.find(x => x.id === drag.id);
  if (!m) return;

  if (drag.mode === 'gizmo') {
    const plane = drag.axis === 'y'
      ? new THREE.Plane(new THREE.Vector3(0, 0, 1), -(m.pos.z || 0))
      : floorPlane;
    if (!raycaster.ray.intersectPlane(plane, pt)) return;
    let delta = 0;
    if (drag.axis === 'x') delta = (pt.x - drag.startPt.x) * drag.sign * 2; // 保持中轴对称拉伸
    else if (drag.axis === 'z') delta = (pt.z - drag.startPt.z) * drag.sign;
    else delta = (pt.y - drag.startPt.y);

    const sf = (SCHEMAS[m.type] || []).find(f => f.k === drag.key);
    let nv = Math.round((drag.startVal + delta) / 10) * 10;
    if (sf) nv = Math.max(sf.min, Math.min(sf.max, nv));
    if (nv !== m.params[drag.key]) {
      drag.moved = true;
      lastGizmoKey = drag.key;
      setParam(drag.key, nv, m.id, false);
      syncFieldDom(drag.key, nv);
      updateVCB();
    }
    return;
  }

  if (drag.mode === 'wall') {
    const wp = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(m.pos.z || 0));
    if (!raycaster.ray.intersectPlane(wp, pt)) return;
    const sf = (SCHEMAS[m.type] || []).find(f => f.k === drag.key);
    let nv = Math.round((pt.y + drag.y0) / 10) * 10;
    if (sf) nv = Math.max(sf.min, Math.min(sf.max, nv));
    if (nv !== m.params[drag.key]) {
      m.params[drag.key] = nv;
      m.params.bLock = true;
      drag.moved = true;
      rebuildModule(m);
      updateHUD();
      save();
      syncFieldDom(drag.key, nv);
    }
    return;
  }

  if (!raycaster.ray.intersectPlane(floorPlane, pt)) return;
  let nx = lockedAxis === 'z' ? m.pos.x : Math.round((pt.x + drag.ox) / 10) * 10;
  const snapped = lockedAxis === 'z' ? null : snapCenterX(m, nx);
  if (snapped !== null) nx = snapped;
  updateCenterGuide(snapped);
  const rawNz = lockedAxis === 'x' ? m.pos.z : Math.round((pt.z + drag.oz) / 10) * 10;
  const nz = clampZ(m, rawNz);
  if (lockedAxis) updateAxisGuide(lockedAxis, m.pos);

  if (nx !== m.pos.x || nz !== m.pos.z) {
    const oldX = m.pos.x;
    m.pos.x = nx; m.pos.z = nz; drag.moved = true;
    rebuildModule(m);
    if (m.type === 'vanity') {
      for (const o of state.modules) {
        if (o.id === m.id || !['mirror', 'lens'].includes(o.type)) continue;
        if (!o.params.wLock && Math.abs(o.pos.x - oldX) < 5) {
          o.pos.x = nx; o.pos.z = clampZ(o, o.pos.z); rebuildModule(o);
        }
      }
      rebuildRoom();
    }
    updateHUD();
    save();
    const fx = document.querySelector('[data-pos="x"]'), fz = document.querySelector('[data-pos="z"]');
    if (fx) fx.value = nx;
    if (fz) fz.value = nz;
  }
}

function onUp(e) {
  renderer.domElement.style.cursor = '';
  if (drag) {
    const moved = drag.moved;
    drag = null;
    lockedAxis = null;
    updateAxisGuide(null);
    controls.enabled = true;
    downPt = null;
    updateCenterGuide(null);
    updateVCB();
    if (moved) {
      pushHistory();
      updateSelection();
      if (rightTab === 'quote') renderRightPanel();
    }
    return;
  }
  if (!downPt) return;
  const d = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
  downPt = null;
  if (d > 4) return;
  const id = pickModule(e);
  state.selectedId = id;
  updateSelection();
  if (rightTab === 'props') renderRightPanel();
  updateHUD();
}

function animateFronts() {
  if (!root) return;
  for (const g of root.children) {
    const m = state.modules.find(x => x.id === g.userData.moduleId);
    if (!m || !g.userData.fronts) continue;
    for (const f of g.userData.fronts) {
      if (f.type === 'drawer') {
        const target = f.base + (m.params.open ? f.travel : 0);
        f.pv.position.z += (target - f.pv.position.z) * 0.16;
      } else if (f.type === 'drop') {
        const target = m.params.open ? f.angle : 0;
        f.pv.rotation.x += (target - f.pv.rotation.x) * 0.16;
      } else {
        const target = m.params.open ? f.angle : 0;
        f.pv.rotation.y += (target - f.pv.rotation.y) * 0.16;
      }
    }
  }
}

/* ---------- 左侧组件库与风格库渲染 ---------- */
function renderLibrary() {
  // 1. 风格方案库（零第三方商标）
  const tabsEl = $('#styleTabs');
  const presetsEl = $('#stylePresets');
  const tabs = [...STYLE_COLLECTIONS.map(c => ({ id: c.id, n: lang === 'zh' ? c.zh : c.n })), { id: 'mine', n: T('mine') }];
  tabsEl.innerHTML = tabs.map(t => `<button data-c="${t.id}" class="${activeCollection === t.id ? 'on' : ''}">${t.n}</button>`).join('');
  tabsEl.querySelectorAll('button').forEach(b => {
    b.onclick = () => { activeCollection = b.dataset.c; renderLibrary(); };
  });

  const loadTpls = () => {
    try { const a = JSON.parse(localStorage.getItem('vanitylab-templates')); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  };
  const list = activeCollection === 'mine'
    ? loadTpls()
    : (STYLE_COLLECTIONS.find(c => c.id === activeCollection)?.presets || []);

  presetsEl.innerHTML = list.map((p, i) => `
    <div class="bcard" data-p="${i}">
      <b>${(lang === 'zh' ? (p.zh || p.n) : p.n).replace(/</g, '&lt;')}</b>
      <small>${(lang === 'zh' ? (p.dzh || p.d || '') : (p.d || '')).replace(/</g, '&lt;')}</small>
    </div>
  `).join('') || `<div class="stat-card"><small>${T('noTpl')}</small></div>`;

  presetsEl.querySelectorAll('.bcard').forEach(card => {
    card.onclick = () => {
      const p = list[+card.dataset.p];
      state.modules = p.items.map(it => {
        const mm = { id: uid++, type: it.t, params: { ...clone(DEFAULTS[it.t]), ...it.p }, pos: { x: it.x || 0, z: 0 } };
        mm.pos.z = clampZ(mm, it.z || 0);
        return mm;
      });
      state.selectedId = state.modules[0]?.id || null;
      commit();
      setView('persp');
      toast((lang === 'zh' ? (p.zh || p.n) : p.n) + (lang === 'zh' ? ' 已载入' : ' loaded'));
    };
  });

  if (activeCollection === 'mine') {
    const b = document.createElement('button');
    b.className = 'btn'; b.style.width = '100%'; b.style.marginTop = '4px'; b.textContent = T('saveTpl');
    b.onclick = () => {
      const n = prompt(lang === 'zh' ? '模板名称：' : 'Template name:', lang === 'zh' ? '我的定制模板' : 'Custom Suite');
      if (!n) return;
      const arr = loadTpls();
      arr.push({ n, d: `${state.modules.length} modules`, dzh: `${state.modules.length} 个组件`, items: state.modules.map(m => ({ t: m.type, x: m.pos.x, z: m.pos.z, p: clone(m.params) })) });
      safeSet('vanitylab-templates', JSON.stringify(arr));
      renderLibrary();
      toast(lang === 'zh' ? '已存为个人模板' : 'Template saved');
    };
    presetsEl.appendChild(b);
  }

  // 2. 参数化组件库
  const q = ($('#search').value || '').toLowerCase();
  let html = '';
  for (const grp of TILES) {
    const gTitle = lang === 'zh' ? (GROUP_ZH[grp.g] || grp.g) : grp.g;
    const items = grp.items.filter(it => {
      const name = lang === 'zh' ? (TILE_ZH[it.l] || it.l) : it.l;
      return name.toLowerCase().includes(q) || gTitle.toLowerCase().includes(q);
    });
    if (!items.length) continue;
    html += `<details class="grp"${q || grp.g === 'Cabinets' ? ' open' : ''}><summary>${gTitle}</summary>`;
    for (const it of items) {
      const name = lang === 'zh' ? (TILE_ZH[it.l] || it.l) : it.l;
      html += `<div class="tile" draggable="true" data-g="${grp.g}" data-i="${grp.items.indexOf(it)}">
        <i>${ICONS[it.ic] || iconForGroup(grp.g)}</i>
        <div><b>${name}</b><small>${it.s}</small></div>
      </div>`;
    }
    html += '</details>';
  }
  $('#library').innerHTML = html;
  document.querySelectorAll('.tile').forEach(el => {
    const getIt = () => clone(TILES.find(g => g.g === el.dataset.g).items[+el.dataset.i]);
    el.onclick = () => applyTile(getIt());
    el.ondragstart = e => e.dataTransfer.setData('text/plain', JSON.stringify({ g: el.dataset.g, i: +el.dataset.i }));
  });
}

function applyTile(it, dropX = null, dropZ = 0) {
  const cur = state.modules.find(m => m.id === state.selectedId);
  if (it.a === 'handle') {
    const v = (cur && cur.type === 'vanity') ? cur : state.modules.find(m => m.type === 'vanity');
    if (!v) return toast(lang === 'zh' ? '请先添加主柜' : 'Add a vanity first');
    v.params.handle = it.v;
    state.selectedId = v.id;
    commit(); return;
  }
  if (it.a === 'light') {
    const tgt = (cur && (cur.type === 'mirror' || cur.type === 'lens'))
      ? cur : state.modules.find(m => m.type === 'mirror' || m.type === 'lens');
    if (!tgt) return toast(lang === 'zh' ? '请先添加镜柜或镜片' : 'Add a mirror first');
    tgt.params.lightStyle = it.v;
    tgt.params.led = it.v !== 'none';
    state.selectedId = tgt.id;
    commit(); return;
  }
  // 同类型替换当前选中；否则追加
  if (cur && cur.type === it.t && dropX === null) {
    cur.params = { ...clone(DEFAULTS[it.t]), ...(it.p || {}) };
    cur.pos.z = clampZ(cur, cur.pos.z);
    commit();
    return;
  }
  const autoX = () => {
    if (!state.modules.length) return 0;
    if (it.t === 'mirror' || it.t === 'lens') {
      const v = state.modules.find(x => x.type === 'vanity');
      return v ? v.pos.x : 0;
    }
    const last = state.modules[state.modules.length - 1];
    return last.pos.x + Math.round((footprint(last).w || 500) / 50) * 50 + 80;
  };
  const m = {
    id: uid++,
    type: it.t,
    params: { ...clone(DEFAULTS[it.t]), ...(it.p || {}) },
    pos: { x: dropX !== null ? Math.round(dropX / 50) * 50 : autoX(), z: 0 }
  };
  m.pos.z = clampZ(m, dropZ);
  state.modules.push(m);
  state.selectedId = m.id;
  commit();
  setView(currentView);
}

/* ---------- 底部上下文快捷条 ---------- */
const cycle = (arr, cur) => arr[(Math.max(0, arr.indexOf(cur)) + 1) % arr.length];

function renderCtxBar() {
  const bar = $('#ctxbar');
  if (!bar) return;
  const m = state.modules.find(x => x.id === state.selectedId);
  if (!m || mode === 'render') { bar.classList.remove('show'); return; }

  let acts = [];
  if (m.type === 'vanity') {
    acts = [
      { t: '−50', a: 'w-' }, { t: '+50', a: 'w+' },
      { t: lang === 'zh' ? '换门抽' : 'Layout', a: 'layout' },
      { t: m.params.carcassStyle === 'faceFrame' ? (lang === 'zh' ? '切欧标无框' : 'Frameless') : (lang === 'zh' ? '切美式前框' : 'Face Frame'), a: 'carcass' },
      { t: lang === 'zh' ? '换台盆' : 'Basin', a: 'basin' },
      { t: m.params.open ? (lang === 'zh' ? '关门抽' : 'Close') : (lang === 'zh' ? '开门抽' : 'Open'), a: 'open' }
    ];
  } else if (m.type === 'mirror') {
    acts = [
      { t: `${m.params.doors} ${lang === 'zh' ? '门' : 'Doors'}`, a: 'doors' },
      { t: lang === 'zh' ? '换灯光' : 'Light', a: 'light' },
      { t: m.params.open ? (lang === 'zh' ? '关镜门' : 'Close') : (lang === 'zh' ? '开镜门' : 'Open'), a: 'open' }
    ];
  } else if (m.type === 'lens') {
    acts = [
      { t: lang === 'zh' ? '换造型' : 'Shape', a: 'shape' },
      { t: lang === 'zh' ? '换灯光' : 'Light', a: 'light' },
      { t: m.params.defog ? (lang === 'zh' ? '关除雾' : 'Defog Off') : (lang === 'zh' ? '开除雾' : 'Defog On'), a: 'defog' }
    ];
  } else {
    acts = [{ t: `${m.params.shelves} ${lang === 'zh' ? '层板' : 'Shelves'}`, a: 'shelves' }];
    if ((m.params.openMode || 'full') !== 'full') {
      acts.push({ t: m.params.open ? (lang === 'zh' ? '关门' : 'Close') : (lang === 'zh' ? '开门' : 'Open'), a: 'open' });
    }
  }

  bar.innerHTML = acts.map(x => `<button data-a="${x.a}">${x.t}</button>`).join('');
  bar.classList.add('show');
  bar.querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      const p = m.params;
      switch (b.dataset.a) {
        case 'w-': setParam('width', Math.max(450, p.width - 50), m.id, true); break;
        case 'w+': setParam('width', Math.min(2000, p.width + 50), m.id, true); break;
        case 'layout':
          if (p.frontLayout === 'split') { setParam('frontLayout', 'stack', m.id); setParam('drawerCount', 2, m.id, true); }
          else if (p.drawerCount > 0) { setParam('doorCount', 2, m.id, true); }
          else { setParam('frontLayout', 'split', m.id, true); }
          break;
        case 'carcass': setParam('carcassStyle', p.carcassStyle === 'faceFrame' ? 'frameless' : 'faceFrame', m.id, true); break;
        case 'basin': setParam('basin', cycle(['integrated', 'vessel', 'none'], p.basin), m.id, true); break;
        case 'doors': setParam('doors', (p.doors + 1) % 4, m.id, true); break;
        case 'light': {
          const nv = cycle(['top', 'back', 'ring', 'sides', 'front', 'none'], p.lightStyle);
          setParam('lightStyle', nv, m.id); setParam('led', nv !== 'none', m.id, true); break;
        }
        case 'shape': setParam('shape', cycle(['rect', 'circle', 'ellipse', 'capsule', 'arch'], p.shape), m.id, true); break;
        case 'defog': setParam('defog', !p.defog, m.id, true); break;
        case 'shelves': setParam('shelves', (p.shelves + 1) % 7, m.id, true); break;
        case 'open': toggleFronts(); return;
      }
      pushHistory();
    };
  });
}

/* ---------- 右侧三标签检查器（属性 / 空间墙体 / 报价与拆单） ---------- */
const COMMON_KEYS = {
  vanity: ['width', 'depth', 'height', 'carcassStyle', 'basin', 'drawerCount', 'doorCount', 'material', 'countertop'],
  mirror: ['width', 'height', 'doors', 'openSide', 'led', 'material'],
  shelf: ['width', 'height', 'shelves', 'mount', 'openMode', 'material'],
  lens: ['shape', 'width', 'height', 'led', 'lightStyle', 'frame']
};

function renderRightPanel() {
  document.querySelectorAll('#rightTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === rightTab));
  const box = $('#rightBody');
  if (rightTab === 'props') renderPropsTab(box);
  else if (rightTab === 'room') renderRoomTab(box);
  else renderQuoteTab(box);
}

function renderPropsTab(box) {
  const m = state.modules.find(x => x.id === state.selectedId);
  if (!m) {
    box.innerHTML = `
      <div class="stat-card" style="margin-bottom:12px">
        <small>${T('noSel')}</small>
        <div style="margin-top:6px;font-size:12px;color:var(--muted)">${lang === 'zh' ? '点击画布中任意柜体或镜柜，即可调整尺寸、材质、盆型与工艺。' : 'Select any module in the canvas to inspect dimensions, materials and joinery.'}</div>
      </div>
      <div class="sect">${lang === 'zh' ? '一键全套配色' : 'Quick Palette'}</div>
      ${[
        { n: '奶油暖白 + 原木', en: 'Cream & Oak', v: { material: 'cream', countertop: 'oak', handle: 'recessed' } },
        { n: '石墨灰 + 雅士白大理石', en: 'Graphite & Marble', v: { material: 'graphite', countertop: 'marble', handle: 'bar' } },
        { n: '曜石黑 + 微水泥极简', en: 'Obsidian Monolith', v: { material: 'black', countertop: 'concrete', handle: 'none' } },
        { n: '鼠尾草绿 + 黄铜五金', en: 'Sage & Brass', v: { material: 'sage', countertop: 'marble', hardware: 'brass', handle: 'knob' } }
      ].map((s, i) => `<div class="bcard" data-pal="${i}"><b>${lang === 'zh' ? s.n : s.en}</b></div>`).join('')}
    `;
    box.querySelectorAll('[data-pal]').forEach(el => {
      el.onclick = () => {
        const pal = [
          { material: 'cream', countertop: 'oak', handle: 'recessed' },
          { material: 'graphite', countertop: 'marble', handle: 'bar' },
          { material: 'black', countertop: 'concrete', handle: 'none' },
          { material: 'sage', countertop: 'marble', hardware: 'brass', handle: 'knob' }
        ][+el.dataset.pal];
        for (const mm of state.modules) {
          if (mm.params.material !== undefined && pal.material) mm.params.material = pal.material;
          if (mm.params.countertop !== undefined && pal.countertop) mm.params.countertop = pal.countertop;
          if (mm.params.handle !== undefined && pal.handle) mm.params.handle = pal.handle;
          if (mm.params.hardware !== undefined && pal.hardware) mm.params.hardware = pal.hardware;
        }
        commit();
      };
    });
    return;
  }

  const renderField = f => {
    if (f.show && !f.show(m.params)) return '';
    const v = m.params[f.k];
    if (f.t === 'bool') {
      return `<div class="field"><label class="chk"><input type="checkbox" data-k="${f.k}" ${v ? 'checked' : ''}>${L(f.k, f.l)}</label></div>`;
    }
    if (f.t === 'select') {
      const opts = typeof f.o === 'function' ? f.o(m.params) : f.o;
      if (f.k === 'material' || f.k === 'countertop' || f.k === 'frame') {
        const tintKey = f.k === 'countertop' ? 'counterTint' : 'tint';
        return `<div class="field"><label>${L(f.k, f.l)}<b>${lang === 'zh' ? (MAT_ZH[v] || v) : v}</b></label>
          <div class="swatches">${opts.map(o => `<button class="sw ${o === v ? 'on' : ''}" data-sw="${f.k}" data-v="${o}" title="${lang === 'zh' ? (MAT_ZH[o] || o) : o}" style="background-image:url(${texFor(o).image.toDataURL()})"></button>`).join('')}</div>
          ${f.k !== 'frame' ? `<div class="row" style="margin-top:6px"><input type="color" data-tint="${tintKey}" value="${m.params[tintKey] || '#ffffff'}" style="width:32px;height:24px;padding:0;border:1px solid var(--line);border-radius:6px;cursor:pointer"><span style="font-size:11px;color:var(--muted)">${T('customColor')}</span>${m.params[tintKey] ? `<button class="btn ghost" data-cleartint="${tintKey}" style="height:24px;margin-left:auto">${T('reset')}</button>` : ''}</div>` : ''}
        </div>`;
      }
      return `<div class="field"><label>${L(f.k, f.l)}</label><select data-k="${f.k}">${opts.map(o => `<option value="${o}" ${o === v ? 'selected' : ''}>${O(o)}</option>`).join('')}</select></div>`;
    }
    const isDim = !f.raw;
    const shown = isDim ? formatDim(v, unit) : (f.step < 1 ? Number(v).toFixed(2) : v);
    const inpVal = isDim ? formatInputVal(v, unit) : v;
    return `<div class="field"><label>${L(f.k, f.l)}<b>${shown}</b></label>
      <div class="row">
        <input type="range" data-k="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}" value="${v}">
        <input type="text" data-num="${f.k}" data-raw="${f.raw ? 1 : 0}" value="${inpVal}">
      </div></div>`;
  };

  const fields = SCHEMAS[m.type] || [];
  const commonSet = COMMON_KEYS[m.type] || [];
  const commonF = fields.filter(f => commonSet.includes(f.k));
  const advF = fields.filter(f => !commonSet.includes(f.k));

  let h = `<div class="sect" style="margin-top:2px">${T(m.type)} · #${m.id}</div>`;
  for (const f of commonF) h += renderField(f);

  h += `<details class="grp"><summary>${T('advanced')}</summary>`;
  for (const f of advF) h += renderField(f);
  h += '</details>';

  h += `<details class="grp"><summary>${T('placement')}</summary>
    <div class="row" style="margin-bottom:8px">
      <div class="field" style="flex:1;margin:0"><label>X (mm)</label><input type="number" data-pos="x" value="${m.pos.x}" step="10" style="width:100%"></div>
      <div class="field" style="flex:1;margin:0"><label>Z (mm)</label><input type="number" data-pos="z" value="${m.pos.z}" step="10" style="width:100%"></div>
    </div>
    <div class="field"><label>${T('rotation')}</label>
      <div class="seg" id="rotSeg" style="width:100%">${[0, 90, 180, 270].map(r => `<button style="flex:1" data-r="${r}" class="${r === (m.params.rot || 0) ? 'on' : ''}">${r}°</button>`).join('')}</div>
    </div>
  </details>`;

  if (m.params.open !== undefined && !(m.type === 'shelf' && (m.params.openMode || 'full') === 'full')) {
    h += `<button class="btn" id="openFronts" style="width:100%;margin-top:10px">${m.params.open ? T('closeFronts') : T('openFronts')}</button>`;
  }

  h += `<details class="grp"><summary>${T('notesTitle')}</summary>
    <div id="noteList" style="margin-bottom:6px">${(state.notes || []).map((n, i) => `<div class="row" style="justify-content:space-between;margin-bottom:4px;font-size:11.5px"><span>· ${n.text.replace(/</g, '&lt;')}</span><button class="btn ghost" data-dn="${i}" style="height:22px;padding:0 6px">×</button></div>`).join('')}</div>
    <div class="row"><input id="noteIn" type="text" placeholder="${lang === 'zh' ? '如：墙排离地 420' : 'e.g. Wall drain 420mm'}" style="flex:1;width:auto"><button class="btn" id="addNote">${T('addNote')}</button></div>
  </details>`;

  h += `<button class="btn danger" id="delComp" style="width:100%;margin-top:12px">${T('delComp')}</button>`;
  box.innerHTML = h;

  // 绑定事件
  box.querySelectorAll('[data-sw]').forEach(el => {
    el.onclick = () => { setParam(el.dataset.sw, el.dataset.v, m.id, true); pushHistory(); };
  });
  box.querySelectorAll('[data-tint]').forEach(el => {
    el.oninput = () => { m.params[el.dataset.tint] = el.value; rebuildModule(m); save(); };
    el.onchange = () => { pushHistory(); renderRightPanel(); };
  });
  box.querySelectorAll('[data-cleartint]').forEach(el => {
    el.onclick = () => { m.params[el.dataset.cleartint] = null; rebuildModule(m); pushHistory(); renderRightPanel(); };
  });
  box.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k;
    if (el.type === 'checkbox') el.onchange = () => { setParam(k, el.checked, m.id, true); pushHistory(); };
    else if (el.tagName === 'SELECT') el.onchange = () => { setParam(k, el.value, m.id, true); pushHistory(); };
    else {
      el.oninput = () => {
        const v = +el.value;
        setParam(k, v, m.id, false);
        const f = (SCHEMAS[m.type] || []).find(x => x.k === k);
        const num = box.querySelector(`[data-num="${k}"]`);
        const lbl = el.closest('.field')?.querySelector('label b');
        if (num) num.value = f?.raw ? v : formatInputVal(v, unit);
        if (lbl) lbl.textContent = f?.raw ? (f.step < 1 ? v.toFixed(2) : v) : formatDim(v, unit);
      };
      el.onchange = () => pushHistory();
    }
  });
  box.querySelectorAll('[data-num]').forEach(el => {
    el.onchange = () => {
      const k = el.dataset.num;
      const isRaw = el.dataset.raw === '1';
      const val = isRaw ? Number(el.value) : parseDimInput(el.value, unit);
      if (val === null || !Number.isFinite(val)) return;
      setParam(k, val, m.id, true);
      pushHistory();
    };
  });
  box.querySelectorAll('[data-pos]').forEach(el => {
    el.onchange = () => {
      const axis = el.dataset.pos;
      m.pos[axis] = axis === 'x' ? Math.round(+el.value / 10) * 10 : clampZ(m, Math.round(+el.value / 10) * 10);
      rebuildModule(m);
      if (m.type === 'vanity') rebuildRoom();
      pushHistory();
      updateHUD();
    };
  });
  box.querySelectorAll('#rotSeg button').forEach(b => {
    b.onclick = () => { m.params.rot = +b.dataset.r; m.pos.z = clampZ(m, m.pos.z); commit(); };
  });
  const ofBtn = $('#openFronts');
  if (ofBtn) ofBtn.onclick = toggleFronts;
  const addNoteBtn = $('#addNote');
  if (addNoteBtn) addNoteBtn.onclick = () => {
    const t = ($('#noteIn').value || '').trim();
    if (!t) return;
    state.notes.push({ text: t });
    commit();
  };
  box.querySelectorAll('[data-dn]').forEach(b => {
    b.onclick = () => { state.notes.splice(+b.dataset.dn, 1); commit(); };
  });
  $('#delComp').onclick = deleteSelected;
}

function renderRoomTab(box) {
  const r = state.room;
  box.innerHTML = `
    <div class="sect" style="margin-top:2px">${lang === 'zh' ? '浴室建筑墙面' : 'Architectural Walls'}</div>
    <div class="field"><label>${lang === 'zh' ? '背景墙材质' : 'Wall Surface'}</label>
      <select id="rmWallStyle">
        <option value="tile" ${r.wallStyle === 'tile' ? 'selected' : ''}>${lang === 'zh' ? '柔光大理石瓷砖 (600×300)' : 'Porcelain Tile'}</option>
        <option value="microcement" ${r.wallStyle === 'microcement' ? 'selected' : ''}>${lang === 'zh' ? '侘寂微水泥' : 'Microcement'}</option>
        <option value="wood" ${r.wallStyle === 'wood' ? 'selected' : ''}>${lang === 'zh' ? '暖橡木竖拼墙板' : 'Slatted Wood'}</option>
        <option value="white" ${r.wallStyle === 'white' ? 'selected' : ''}>${lang === 'zh' ? '美术馆极简白墙' : 'Gallery White'}</option>
      </select>
    </div>
    <div class="field"><label class="chk"><input type="checkbox" id="rmWallL" ${r.wallLeft ? 'checked' : ''}>${lang === 'zh' ? '启用左侧墙（L/U 型夹墙）' : 'Left Return Wall'}</label></div>
    <div class="field"><label class="chk"><input type="checkbox" id="rmWallR" ${r.wallRight ? 'checked' : ''}>${lang === 'zh' ? '启用右侧墙（L/U 型夹墙）' : 'Right Return Wall'}</label></div>
    ${(r.wallLeft || r.wallRight || r.pipeCorner !== 'none') ? `
      <div class="field"><label>${lang === 'zh' ? '左右墙净宽' : 'Alcove Width'}<b>${formatDim(r.roomWidth, unit)}</b></label>
        <input type="range" id="rmWidth" min="1000" max="3600" step="20" value="${r.roomWidth}">
      </div>` : ''}
    <div class="sect">${lang === 'zh' ? '墙角包管柱避让' : 'Corner Pipe Chase'}</div>
    <div class="field"><label>${lang === 'zh' ? '包管立柱位置' : 'Pipe Chase Position'}</label>
      <select id="rmPipe">
        <option value="none" ${r.pipeCorner === 'none' ? 'selected' : ''}>${lang === 'zh' ? '无包管柱' : 'None'}</option>
        <option value="left" ${r.pipeCorner === 'left' ? 'selected' : ''}>${lang === 'zh' ? '左上墙角包管柱' : 'Left Corner'}</option>
        <option value="right" ${r.pipeCorner === 'right' ? 'selected' : ''}>${lang === 'zh' ? '右上墙角包管柱' : 'Right Corner'}</option>
      </select>
    </div>
    ${r.pipeCorner !== 'none' ? `
      <div class="row" style="margin-bottom:10px">
        <div class="field" style="flex:1;margin:0"><label>${lang === 'zh' ? '柱宽' : 'W'}</label><input type="number" id="rmPipeW" value="${r.pipeW}" step="10" style="width:100%"></div>
        <div class="field" style="flex:1;margin:0"><label>${lang === 'zh' ? '柱深' : 'D'}</label><input type="number" id="rmPipeD" value="${r.pipeD}" step="10" style="width:100%"></div>
      </div>` : ''}
    <div class="sect">${lang === 'zh' ? '水电安装参考' : 'Plumbing Points'}</div>
    <div class="field"><label class="chk"><input type="checkbox" id="rmPlumb" ${r.showPlumbing !== false ? 'checked' : ''}>${lang === 'zh' ? '设计/施工图显示冷热角阀与排污口' : 'Show Supply Valves & Drain'}</label></div>
  `;

  const applyRoom = () => {
    rebuildRoom();
    if (dimCtrl) dimCtrl.rebuild(state, mode, unit, lang);
    updateIssues();
    save();
  };
  $('#rmWallStyle').onchange = e => { r.wallStyle = e.target.value; applyRoom(); };
  $('#rmWallL').onchange = e => { r.wallLeft = e.target.checked; applyRoom(); renderRightPanel(); };
  $('#rmWallR').onchange = e => { r.wallRight = e.target.checked; applyRoom(); renderRightPanel(); };
  $('#rmPipe').onchange = e => { r.pipeCorner = e.target.value; applyRoom(); renderRightPanel(); };
  $('#rmPlumb').onchange = e => { r.showPlumbing = e.target.checked; applyRoom(); };
  const rw = $('#rmWidth');
  if (rw) rw.oninput = e => { r.roomWidth = +e.target.value; applyRoom(); rw.previousElementSibling.querySelector('b').textContent = formatDim(r.roomWidth, unit); };
  const pw = $('#rmPipeW'), pd = $('#rmPipeD');
  if (pw) pw.onchange = e => { r.pipeW = Math.max(80, +e.target.value || 180); applyRoom(); };
  if (pd) pd.onchange = e => { r.pipeD = Math.max(80, +e.target.value || 180); applyRoom(); };
}

function renderQuoteTab(box) {
  const bom = compileBOM(state.modules, lang);
  const q = computeQuote(state.modules, state.pricing, bom);
  const pr = state.pricing;
  const tpl = templateFor(pr.templateId);
  const canCost = canUse(session.tier, FEATURES.cost);

  box.innerHTML = `
    <div class="summary-grid">
      <div class="stat-card" style="background:var(--accent-soft);border-color:var(--accent)">
        <small>${T('estTotal')}</small>
        <b style="color:var(--accent)">${q.symbol}${q.retailTotal.toLocaleString()}</b>
      </div>
      <div class="stat-card">
        <small>${T('totalArea')} / ${T('edgeLen')}</small>
        <b>${bom.totalAreaSqm}㎡ · ${bom.totalEdgeM}m</b>
      </div>
    </div>
    ${pr.showCost && canCost ? `<div class="stat-card" style="margin-bottom:10px"><small>${lang === 'zh' ? '内部成本底价参考' : 'Internal Cost Est.'}</small><b>${q.symbol}${q.costTotal.toLocaleString()} (${lang === 'zh' ? '毛利' : 'Margin'} ${q.symbol}${(q.retailTotal - q.costTotal).toLocaleString()})</b></div>` : ''}
    <div class="field"><label>${T('quoteTemplate')}</label>
      <select id="prTpl">${templateOptions(lang).map(o => `<option value="${o.id}" ${pr.templateId === o.id ? 'selected' : ''}>${o.name}</option>`).join('')}</select>
    </div>
    ${!canCost ? `<div class="menu-row" style="font-size:11px;opacity:.7">${lang === 'zh' ? '门店版解锁成本与毛利视图' : 'Cost & margin view requires Store plan'}</div>` : ''}
    <details class="grp"><summary>${lang === 'zh' ? '门店报价公式与抬头设置' : 'Pricing Formula & Studio Info'}</summary>
      <div class="row" style="margin-bottom:8px">
        <div class="field" style="flex:1;margin:0"><label>${lang === 'zh' ? '币种' : 'Currency'}</label>
          <select id="prCur"><option value="CNY" ${pr.currency === 'CNY' ? 'selected' : ''}>¥ CNY</option><option value="USD" ${pr.currency === 'USD' ? 'selected' : ''}>$ USD</option></select>
        </div>
        <div class="field" style="flex:1;margin:0"><label>${lang === 'zh' ? '计价口径' : 'Mode'}</label>
          <select id="prMode"><option value="linear" ${pr.mode === 'linear' ? 'selected' : ''}>${lang === 'zh' ? '按延米' : 'Linear m'}</option><option value="area" ${pr.mode === 'area' ? 'selected' : ''}>${lang === 'zh' ? '按展开面积' : 'Board m²'}</option></select>
        </div>
      </div>
      <div class="row" style="margin-bottom:8px">
        <div class="field" style="flex:1;margin:0"><label>${lang === 'zh' ? '柜体单价' : 'Unit Rate'}</label><input type="number" id="prRate" value="${pr.mode === 'area' ? pr.boardPerSqm : pr.vanityPerM}" step="50" style="width:100%"></div>
        <div class="field" style="flex:1;margin:0"><label>${lang === 'zh' ? '零售加价倍数' : 'Markup ×'}</label><input type="number" id="prMarkup" value="${pr.markup}" step="0.05" min="0.5" style="width:100%"></div>
      </div>
      <div class="field"><label>${lang === 'zh' ? '门店 / 工作室抬头（印于提案单）' : 'Studio Name (on PDF)'}</label><input type="text" id="prStudio" value="${(pr.studioName || '').replace(/"/g, '&quot;')}"></div>
      <div class="field"><label>${lang === 'zh' ? '联系电话' : 'Phone / Contact'}</label><input type="text" id="prPhone" value="${(pr.studioPhone || '').replace(/"/g, '&quot;')}"></div>
      <div class="field"><label class="chk"><input type="checkbox" id="prShowCost" ${pr.showCost ? 'checked' : ''}>${lang === 'zh' ? '显示内部成本底价与毛利' : 'Show Internal Cost'}</label></div>
    </details>
    ${tpl.showBom ? `<div class="sect">${lang === 'zh' ? '工厂级板件与五金拆单' : 'Factory Cut List & Hardware'}</div>
    <table>
      <thead><tr><th>${T('part')}</th><th>${T('size')}</th><th>${T('qty')}</th><th>${T('edge')}</th></tr></thead>
      <tbody>${bom.rows.map(r => `<tr><td>${bomPartLabel(r.part, lang)}</td><td>${r.size}</td><td>${r.qty}</td><td>${r.edge}</td></tr>`).join('')}</tbody>
    </table>` : ''}
  `;

  const syncPr = () => { save(); updateHUD(); renderRightPanel(); };
  $('#prTpl').onchange = e => {
    if (!requireFeature(FEATURES.template)) { e.target.value = pr.templateId; return; }
    pr.templateId = e.target.value; syncPr();
  };
  $('#prCur').onchange = e => { pr.currency = e.target.value; syncPr(); };
  $('#prMode').onchange = e => { pr.mode = e.target.value; syncPr(); };
  $('#prRate').onchange = e => {
    const v = Math.max(100, +e.target.value || 1000);
    if (pr.mode === 'area') pr.boardPerSqm = v; else pr.vanityPerM = v;
    syncPr();
  };
  $('#prMarkup').onchange = e => { pr.markup = Math.max(0.5, +e.target.value || 1); syncPr(); };
  $('#prStudio').onchange = e => { pr.studioName = e.target.value.trim() || 'VanityLab Studio'; save(); };
  $('#prPhone').onchange = e => { pr.studioPhone = e.target.value.trim(); save(); };
  $('#prShowCost').onchange = e => {
    if (e.target.checked && !requireFeature(FEATURES.cost)) { e.target.checked = false; return; }
    pr.showCost = e.target.checked; syncPr();
  };
}

/* ---------- 方案管理与语言/主题/单位切换 ---------- */
function renderProjectUI() {
  const sel = $('#projectSel');
  if (!sel) return;
  sel.innerHTML = projects.map(p => `<option value="${p.id}" ${p.id === currentPid ? 'selected' : ''}>${p.name.replace(/</g, '&lt;')}</option>`).join('');
}

function activateProject(id) {
  save();
  const p = projects.find(x => x.id === id);
  if (!p) return;
  currentPid = id;
  Object.assign(state, sanitizeState(p.data));
  uid = Math.max(1, ...state.modules.map(m => m.id + 1));
  history = [clone(state)]; hi = 0;
  rebuildAll();
  setView('persp');
  renderProjectUI();
  renderRightPanel();
  updateHUD();
  updateHistoryBtns();
}

function deleteSelected() {
  if (state.selectedId == null) return;
  state.modules = state.modules.filter(x => x.id !== state.selectedId);
  state.selectedId = null;
  commit();
}

function duplicateSelected() {
  const m = state.modules.find(x => x.id === state.selectedId);
  if (!m) return;
  const n = { ...clone(m), id: uid++, pos: { x: m.pos.x + footprint(m).w / 2 + 260, z: m.pos.z } };
  state.modules.push(n);
  state.selectedId = n.id;
  commit();
}

function applyLocaleAndTheme() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = T(el.dataset.i18n); });
  const srch = $('#search');
  if (srch) srch.placeholder = T('search');
  document.querySelectorAll('#langSeg button').forEach(b => b.classList.toggle('on', b.dataset.l === lang));
  document.querySelectorAll('#unitSeg button').forEach(b => b.classList.toggle('on', b.dataset.u === unit));
  document.querySelectorAll('#themeSeg button').forEach(b => b.classList.toggle('on', b.dataset.th === theme));
  renderLibrary();
  renderAccountMenu();
  applyWatermark();
  renderRightPanel();
  updateHUD();
  if (dimCtrl) dimCtrl.rebuild(state, mode, unit, lang);
  rebuildRoom();
}

/* ---------- 首次配置向导 ---------- */
const WIZ = { mount: 'wall', basin: '岩板台下盆', front: '双抽', mirror: '双门镜柜' };

function buildWizardSuite() {
  const width = Math.max(450, Math.min(2000, Math.round((+$('#qWidth').value || 900) / 10) * 10));
  const floor = WIZ.mount === 'floor';
  const two = WIZ.basin === '双盆' && width >= 1000;
  const basin = WIZ.basin === '岩板台上盆' ? 'vessel' : 'integrated';
  const countertop = WIZ.basin === '陶瓷台下盆' ? 'white' : 'stone';
  let drawerCount = 0, doorCount = 0, frontLayout = 'stack';
  if (WIZ.front === '双抽') drawerCount = 2;
  else if (WIZ.front === '双门') doorCount = 2;
  else if (WIZ.front === '一门双抽') { drawerCount = 2; doorCount = 1; frontLayout = 'split'; }
  else drawerCount = 3;

  const v = {
    id: uid++, type: 'vanity',
    params: {
      ...clone(DEFAULTS.vanity),
      width, depth: 520, height: floor ? 760 : 580,
      mount: floor ? 'floor' : 'wall', topHeight: 850,
      basin, basinCount: two ? 2 : 1, faucetCount: two ? 'two' : 'one',
      drawerCount, doorCount, frontLayout,
      handle: WIZ.front === '双门' ? 'bar' : 'recessed',
      material: 'white', countertop, counterThick: 20, floatLight: !floor
    },
    pos: { x: 0, z: 0 }
  };
  v.pos.z = clampZ(v, 0);
  const out = [v];

  if (WIZ.mirror === '双门镜柜' || WIZ.mirror === '单门镜柜') {
    const m = {
      id: uid++, type: 'mirror',
      params: { ...clone(DEFAULTS.mirror), width: mirrorWidthFor(width), doors: WIZ.mirror === '双门镜柜' ? 2 : 1, led: true, lightStyle: 'top', bottomHeight: mirrorBottomFor(850), material: 'white' },
      pos: { x: 0, z: 0 }
    };
    m.pos.z = clampZ(m, 0);
    out.push(m);
  } else if (WIZ.mirror === '圆镜') {
    const lw = Math.max(400, Math.min(900, Math.round(width * 0.68 / 10) * 10));
    const l = {
      id: uid++, type: 'lens',
      params: { ...clone(DEFAULTS.lens), shape: 'circle', width: lw, height: lw, frame: 'brass', led: true, lightStyle: 'ring', defog: true, bottomHeight: mirrorBottomFor(850) },
      pos: { x: 0, z: 0 }
    };
    l.pos.z = clampZ(l, 0);
    out.push(l);
  }

  if (WIZ.mount === 'shelf') {
    const s = {
      id: uid++, type: 'shelf',
      params: { ...clone(DEFAULTS.shelf), width: 350, height: 1560, depth: 350, shelves: 4, openMode: 'half', material: 'oak' },
      pos: { x: Math.round((width / 2 + 210) / 50) * 50, z: 0 }
    };
    s.pos.z = clampZ(s, 0);
    out.push(s);
  }
  return out;
}

/* ---------- 场景启动与事件总控 ---------- */
function initScene() {
  const vp = $('#viewport');
  const W = vp.clientWidth || window.innerWidth, H = vp.clientHeight || window.innerHeight;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, W / H, 1, 15000);
  orthoCam = new THREE.OrthographicCamera(-600, 600, 600, -600, 1, 15000);
  activeCam = camera;

  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W, H);
  vp.insertBefore(renderer.domElement, $('#loading'));

  setupStudioLights(scene, renderer);

  gridMesh = new THREE.GridHelper(6000, 60, 0xbfd0d4, 0xd8e1e4);
  gridMesh.position.y = 1;
  gridMesh.material.transparent = true;
  gridMesh.material.opacity = 0.42;
  scene.add(gridMesh);

  root = new THREE.Group();
  scene.add(root);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.target.set(0, 740, 0);

  raycaster = new THREE.Raycaster();
  floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  dimCtrl = new DimensionController({
    scene,
    overlayEl: $('#dimOverlay'),
    viewportEl: vp,
    onInlineEdit: (moduleId, key, mmVal) => {
      setParam(key, mmVal, moduleId, true);
      pushHistory();
      toast(`${L(key)} → ${formatDim(mmVal, unit)}`);
    }
  });

  $('#loading').style.display = 'none';

  new ResizeObserver(() => {
    const w = vp.clientWidth, h = vp.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const asp = w / h, sp = orthoCam.top - orthoCam.bottom;
    orthoCam.left = -sp * asp / 2;
    orthoCam.right = sp * asp / 2;
    orthoCam.updateProjectionMatrix();
    renderer.setSize(w, h);
  }).observe(vp);

  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('dblclick', e => {
    const id = pickModule(e);
    if (id != null) {
      state.selectedId = id;
      updateSelection();
      toggleFronts();
    }
  });
  renderer.domElement.addEventListener('dragover', e => e.preventDefault());
  renderer.domElement.addEventListener('drop', e => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('text/plain');
    if (!raw) return;
    const { g, i } = JSON.parse(raw);
    const it = clone(TILES.find(x => x.g === g).items[i]);
    raycaster.setFromCamera(ndc(e), activeCam);
    const pt = new THREE.Vector3();
    if (!it.a && raycaster.ray.intersectPlane(floorPlane, pt)) applyTile(it, pt.x, pt.z);
    else applyTile(it);
  });

  (function loop() {
    requestAnimationFrame(loop);
    animateFronts();
    controls.update();
    renderer.render(scene, activeCam);
    if (dimCtrl) dimCtrl.updateProjection(activeCam);
  })();
}

function stampWatermark(dataUrl, text) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      x.save();
      x.translate(c.width / 2, c.height / 2);
      x.rotate(-0.42);
      x.font = `700 ${Math.max(20, Math.round(c.width / 26))}px system-ui, sans-serif`;
      x.fillStyle = 'rgba(20,28,31,.17)';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, 0, 0);
      x.restore();
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function wireUI() {
  // 面板收起/展开（扩大画布占比至 95%）
  $('#toggleLeft').onclick = () => {
    $('#leftPanel').classList.toggle('collapsed');
    document.body.classList.toggle('left-collapsed');
  };
  $('#toggleRight').onclick = () => {
    $('#rightPanel').classList.toggle('collapsed');
    document.body.classList.toggle('right-collapsed');
  };

  // 右侧三标签
  $('#rightTabs').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    rightTab = b.dataset.tab;
    renderRightPanel();
  };
  $('#quoteHud').onclick = () => {
    rightTab = 'quote';
    $('#rightPanel').classList.remove('collapsed');
    document.body.classList.remove('right-collapsed');
    renderRightPanel();
  };

  // 模式与视角
  $('#modes').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); };
  $('#views').onclick = e => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); };
  $('#fit').onclick = () => setView(currentView);
  const xb = $('#xrayBtn'), eb = $('#edgesBtn');
  if (xb) xb.onclick = toggleXray;
  if (eb) eb.onclick = toggleEdges;
  $('#renderBgSeg').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    state.room.wallStyle = b.dataset.b;
    document.querySelectorAll('#renderBgSeg button').forEach(x => x.classList.toggle('on', x === b));
    rebuildRoom();
    save();
  };

  // 偏好设置：中/英 + mm/in/分数" + 亮/暗双主题
  $('#langSeg').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    lang = b.dataset.l;
    savePrefs();
    applyLocaleAndTheme();
  };
  $('#unitSeg').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    unit = b.dataset.u;
    savePrefs();
    applyLocaleAndTheme();
  };
  $('#themeSeg').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    theme = b.dataset.th;
    savePrefs();
    applyLocaleAndTheme();
  };

  // 搜索与历史
  $('#search').oninput = renderLibrary;
  $('#undo').onclick = undo;
  $('#redo').onclick = redo;
  $('#sceneBtn').onclick = () => { $('#start').hidden = false; };
  $('#startClose').onclick = () => { $('#start').hidden = true; };

  // 向导选项
  document.querySelectorAll('.opts').forEach(box => {
    box.onclick = e => {
      const b = e.target.closest('.opt');
      if (!b) return;
      WIZ[box.dataset.q] = b.dataset.v;
      box.querySelectorAll('.opt').forEach(x => x.classList.toggle('on', x === b));
    };
  });
  $('#widthChips').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    $('#qWidth').value = b.dataset.w;
    document.querySelectorAll('#widthChips button').forEach(x => x.classList.toggle('on', x === b));
  };
  $('#wizGen').onclick = () => {
    state.modules = buildWizardSuite();
    state.selectedId = state.modules[0]?.id || null;
    commit();
    setView('persp');
    $('#start').hidden = true;
    toast(lang === 'zh' ? '定制方案已生成' : 'Custom suite generated');
  };

  // 方案管理
  $('#projectSel').onchange = e => activateProject(e.target.value);
  $('#newProj').onclick = () => {
    const p = { id: newPid(), name: (lang === 'zh' ? '未命名方案 ' : 'Project ') + (projects.length + 1), data: sanitizeState({}) };
    projects.push(p); saveProjects(); activateProject(p.id);
    toast(lang === 'zh' ? '已新建空白方案' : 'Project created');
  };
  $('#saveAs').onclick = () => {
    const cur = projects.find(x => x.id === currentPid)?.name || 'VanityLab';
    const n = prompt(lang === 'zh' ? '另存方案为：' : 'Save copy as:', cur + (lang === 'zh' ? ' 副本' : ' Copy'));
    if (!n) return;
    const p = { id: newPid(), name: n, data: clone(state) };
    projects.push(p); saveProjects(); activateProject(p.id);
  };
  $('#renameProj').onclick = () => {
    const p = projects.find(x => x.id === currentPid);
    if (!p) return;
    const n = prompt(lang === 'zh' ? '重命名方案：' : 'Rename project:', p.name);
    if (!n) return;
    p.name = n; saveProjects(); renderProjectUI();
  };
  $('#delProj').onclick = () => {
    if (projects.length < 2) return toast(lang === 'zh' ? '至少保留一个方案' : 'Cannot delete last project');
    const p = projects.find(x => x.id === currentPid);
    if (!confirm(lang === 'zh' ? `删除方案“${p.name}”？` : `Delete "${p.name}"?`)) return;
    projects = projects.filter(x => x.id !== currentPid);
    saveProjects(); activateProject(projects[0].id);
  };
  $('#saveJson').onclick = () => {
    const name = projects.find(x => x.id === currentPid)?.name || 'vanitylab';
    downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), `${name}.json`);
    toast(lang === 'zh' ? 'JSON 方案已导出' : 'JSON exported');
  };
  $('#loadJson').onclick = () => $('#fileIn').click();
  $('#fileIn').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const s = JSON.parse(r.result);
        const clean = sanitizeState(s);
        if (!clean.modules.length) throw new Error('empty');
        Object.assign(state, clean);
        uid = Math.max(1, ...state.modules.map(m => m.id + 1));
        commit(); setView('persp');
        toast(lang === 'zh' ? '方案已导入' : 'Project loaded');
      } catch (err) { toast(lang === 'zh' ? '无效的 JSON 方案文件' : 'Invalid project JSON'); }
    };
    r.readAsText(f); e.target.value = '';
  };
  $('#clearAll').onclick = () => {
    if (!confirm(lang === 'zh' ? '清空当前所有组件？' : 'Clear all modules?')) return;
    state.modules = []; state.selectedId = null; commit();
  };

  // 全链路导出（PDF 高定提案单 / AutoCAD 2D DXF / 4K PNG / GLB / 拆单报价 CSV）
  const curName = () => projects.find(x => x.id === currentPid)?.name || 'VanityLab';
  $('#expSheet').onclick = () => {
    $('#exportMenu').open = false;
    openProposalSheet({
      shots: snapshotViews(), projectName: curName(), state, pricing: state.pricing, unit, lang,
      template: templateFor(state.pricing.templateId),
      watermark: watermarkText(session.tier, lang), onToast: toast
    });
  };
  $('#expDxf').onclick = () => {
    $('#exportMenu').open = false;
    const dxf = exportDXF(state.modules, curName());
    downloadBlob(new Blob([dxf], { type: 'application/dxf' }), `${curName()}-2D-CAD.dxf`);
    toast(lang === 'zh' ? 'CAD 二维施工图 (DXF) 已导出' : '2D DXF exported');
  };
  $('#expPng').onclick = async () => {
    $('#exportMenu').open = false;
    const vp = $('#viewport');
    const oldS = renderer.getSize(new THREE.Vector2()), oldPR = renderer.getPixelRatio();
    renderer.setPixelRatio(Math.min(devicePixelRatio * 2.5, 3));
    renderer.setSize(vp.clientWidth, vp.clientHeight, false);
    let data = withCleanScene(() => { renderer.render(scene, activeCam); return renderer.domElement.toDataURL('image/png'); });
    const mark = watermarkText(session.tier, lang);
    if (mark) data = await stampWatermark(data, mark);
    const a = document.createElement('a'); a.download = `${curName()}-studio.png`; a.href = data; a.click();
    renderer.setPixelRatio(oldPR); renderer.setSize(oldS.x, oldS.y, false); renderer.render(scene, activeCam);
    toast(lang === 'zh' ? '高清棚拍图 (PNG) 已导出' : 'HD Render exported');
  };
  $('#expGlb').onclick = () => {
    if (!requireFeature(FEATURES.glb)) return;
    $('#exportMenu').open = false;
    new GLTFExporter().parse(
      root,
      buf => { downloadBlob(new Blob([buf], { type: 'model/gltf-binary' }), `${curName()}.glb`); toast('GLB 已导出'); },
      err => toast('GLB error: ' + err.message),
      { binary: true }
    );
  };
  $('#expBom').onclick = () => {
    if (!requireFeature(FEATURES.csv)) return;
    $('#exportMenu').open = false;
    const csv = buildBomCSV(state.modules, lang, state.pricing);
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${curName()}-CutList-Quote.csv`);
    toast(lang === 'zh' ? '工厂开料与报价 CSV 已导出' : 'Cut List CSV exported');
  };

  // 全局 CAD 级快捷键（含 SketchUp 风格 VCB 盲敲数字 + 方向键推理锁轴 + K 键 X-Ray）
  document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();

    // 1. VCB 动态数值输入（选中组件时盲敲数字 / +/- / 分数 / 引号 + 回车直接改尺寸）
    const sel = state.modules.find(x => x.id === state.selectedId);
    if (sel && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (/^[0-9./"+-]$/.test(e.key) || (vcbBuffer.length > 0 && e.key === ' ')) {
        e.preventDefault();
        vcbBuffer += e.key;
        updateVCB();
        return;
      }
      if (vcbBuffer.length > 0 && e.key === 'Backspace') {
        e.preventDefault();
        vcbBuffer = vcbBuffer.slice(0, -1);
        updateVCB();
        return;
      }
      if (vcbBuffer.length > 0 && e.key === 'Enter') {
        e.preventDefault();
        const key = lastGizmoKey || vcbTargetKey || 'width';
        const targetMm = resolveVCBValue(vcbBuffer, sel.params[key] ?? sel.params.width, unit);
        vcbBuffer = '';
        if (targetMm !== null && targetMm > 0) {
          setParam(key, targetMm, sel.id, true);
          pushHistory();
          toast(`${L(key)} → ${formatDim(sel.params[key], unit)}`);
        }
        updateVCB();
        return;
      }
      if (vcbBuffer.length > 0 && e.key === 'Escape') {
        e.preventDefault();
        vcbBuffer = '';
        updateVCB();
        return;
      }
    }

    // 2. SketchUp 方向键推理轴锁定（拖拽时 → 锁红轴 X / ← 锁绿轴 Z）
    if (drag && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      const target = e.key === 'ArrowRight' ? 'x' : 'z';
      lockedAxis = lockedAxis === target ? null : target;
      if (sel) updateAxisGuide(lockedAxis, sel.pos);
      updateVCB();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicateSelected(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); }
    else if (e.key === ' ') { e.preventDefault(); toggleFronts(); }
    else if (k === 'k') { e.preventDefault(); toggleXray(); }
    else if (k === 'f') { e.preventDefault(); setView(currentView); }
    else if (k === 'r') {
      const m = state.modules.find(x => x.id === state.selectedId);
      if (m) { m.params.rot = ((m.params.rot || 0) + 90) % 360; m.pos.z = clampZ(m, m.pos.z); commit(); }
    } else if (e.key === 'Escape') {
      lockedAxis = null; updateAxisGuide(null);
      state.selectedId = null; updateSelection(); renderRightPanel(); updateHUD();
    }
  });
  window.addEventListener('pointerup', onUp);
}

/* ---------- 启动入口 ---------- */
try {
  loadPrefs();
  if (isOfflineEdition(edition)) applyLicense().catch(err => console.warn('license check failed', err));
  loadProjects();
  currentPid = projects[0].id;
  Object.assign(state, sanitizeState(projects[0].data));
  const fresh = !state.modules.length;
  if (fresh) {
    // 默认加载「北欧极简 900」展示棚拍级第一眼惊艳效果
    const p = STYLE_COLLECTIONS[0].presets[0];
    state.modules = p.items.map(it => {
      const mm = { id: uid++, type: it.t, params: { ...clone(DEFAULTS[it.t]), ...it.p }, pos: { x: it.x || 0, z: 0 } };
      mm.pos.z = clampZ(mm, it.z || 0);
      return mm;
    });
    state.selectedId = state.modules[0]?.id || null;
    save(); // 默认展示方案需写入当前方案，否则云同步上传的是空文档
  }
  uid = Math.max(1, ...state.modules.map(m => m.id + 1));
  history = [clone(state)]; hi = 0;

  initScene();
  wireUI();
  renderProjectUI();
  rebuildAll();
  setView('persp');
  applyLocaleAndTheme();
  setMode('design');
  updateHistoryBtns();

  if (window.innerWidth <= 1024) {
    $('#leftPanel').classList.add('collapsed');
    $('#rightPanel').classList.add('collapsed');
    document.body.classList.add('left-collapsed', 'right-collapsed');
  }
} catch (err) {
  const ld = $('#loading');
  if (ld) ld.textContent = 'Engine init failed: ' + err.message;
  console.error(err);
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
