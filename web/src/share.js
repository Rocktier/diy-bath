// 只读 3D 分享页：接收 /api/shares/:id 或 URL 内嵌 JSON，复用同一套渲染内核。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { sanitizeState } from './core/state.js';
import { setupStudioLights, buildRoomGroup } from './render/studio.js';
import { buildModule } from './render/geometry.js';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);

async function loadPayload() {
  const d = params.get('d');
  if (d) return JSON.parse(decodeURIComponent(atob(d)));
  const id = params.get('id');
  if (id) {
    const r = await fetch(`/api/shares/${encodeURIComponent(id)}`);
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'share not found');
    return j.data;
  }
  throw new Error('missing share payload');
}

try {
  const payload = await loadPayload();
  const doc = sanitizeState(payload.data || payload);
  $('#shareName').textContent = payload.name || '方案预览';
  document.title = `${payload.name || '方案'} · VanityLab 只读预览`;

  const vp = $('#shareView');
  const W = vp.clientWidth || innerWidth, H = vp.clientHeight || innerHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W, H);
  vp.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / H, 1, 15000);
  setupStudioLights(scene, renderer);

  const root = new THREE.Group();
  scene.add(root);
  doc.modules.forEach(m => root.add(buildModule(m)));

  const room = buildRoomGroup(doc.room || {}, doc.modules[0], 'design', 'light');
  scene.add(room);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.enablePan = false;

  const box = new THREE.Box3().setFromObject(root);
  const c = box.isEmpty() ? new THREE.Vector3(0, 720, 0) : box.getCenter(new THREE.Vector3());
  const size = box.isEmpty() ? new THREE.Vector3(960, 1200, 560) : box.getSize(new THREE.Vector3());
  const dist = Math.max(size.x, size.y, size.z, 760) * 1.85;
  camera.position.copy(c).addScaledVector(new THREE.Vector3(0.78, 0.46, 1.32).normalize(), dist);
  controls.target.copy(c);
  controls.update();

  new ResizeObserver(() => {
    const w = vp.clientWidth, h = vp.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  }).observe(vp);

  (function loop() { requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); })();
  $('#shareLoading').remove();
} catch (err) {
  const el = $('#shareLoading');
  if (el) el.textContent = (location.protocol === 'file:' ? '请通过本地服务器访问分享链接。' : '分享链接无效或已过期：' + err.message);
  console.error(err);
}
