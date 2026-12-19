// Software Award 级程序化摄影棚 IBL 环境 + 浴室建筑空间与水电点位引擎（零外部 HDRI 资产）
import * as THREE from 'three';
import { D_WALL } from '../core/schema.js';

/**
 * 基于 PMREMGenerator 烘焙程序化室内摄影棚环境贴图（IBL）
 * 让金属龙头、黄铜拉手、镜面玻璃、陶瓷釉面、大理石清漆层产生真实高光与环境反射
 */
export function buildStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xdce2e6);

  // 顶部大型主柔光箱（提供高定产品棚拍顶面高光）
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  topBox.position.set(0, 8, 2);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  // 右前侧窗自然光（偏暖白，拉出立体明暗与镜面斜向柔光带）
  const keyWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff8ee, side: THREE.DoubleSide })
  );
  keyWindow.position.set(10, 3, 7);
  keyWindow.lookAt(0, 1, 0);
  envScene.add(keyWindow);

  // 左侧冷白补光条（压住暗面死黑，给镀铬龙头形成漂亮双高光边缘）
  const fillStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 11),
    new THREE.MeshBasicMaterial({ color: 0xe6f0f8, side: THREE.DoubleSide })
  );
  fillStrip.position.set(-11, 2.5, 5);
  fillStrip.lookAt(0, 1, 0);
  envScene.add(fillStrip);

  // 背面柔光板（保证镜面正视时亮度通透，带有精致的建筑空间纵深感）
  const frontBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 9),
    new THREE.MeshBasicMaterial({ color: 0xf1f4f6, side: THREE.DoubleSide })
  );
  frontBounce.position.set(0, 3, 14);
  frontBounce.lookAt(0, 2, 0);
  envScene.add(frontBounce);

  // 暖灰微反光地面（给柜底、金属下沿提供柔和的暖调环境反弹）
  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 28),
    new THREE.MeshBasicMaterial({ color: 0xbec5ca, side: THREE.DoubleSide })
  );
  floorBounce.position.set(0, -5, 0);
  floorBounce.rotation.x = -Math.PI / 2;
  envScene.add(floorBounce);

  // 两条高对比建筑窗格暗条（让镜面和镀铬产生高级的反射层次）
  const darkM = new THREE.MeshBasicMaterial({ color: 0x6f7b84, side: THREE.DoubleSide });
  for (const x of [-4.5, 4.5]) {
    const mullion = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 12), darkM);
    mullion.position.set(x, 3, 13.8);
    mullion.lookAt(x, 3, 0);
    envScene.add(mullion);
  }

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  envScene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  return rt.texture;
}

/**
 * 程序化建筑墙面纹理（瓷砖勾缝 / 微水泥 / 竖向木饰面 / 极简白墙）
 */
const wallTexCache = {};
function makeWallTexture(style) {
  if (wallTexCache[style]) return wallTexCache[style];
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');

  if (style === 'tile') {
    ctx.fillStyle = '#edf0f1';
    ctx.fillRect(0, 0, 512, 512);
    // 柔光大板岩板砖轻微石纹变化
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = `rgba(175,182,188,${Math.random() * 0.045})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 24, 2);
    }
    // 600x300 建筑感细缝
    ctx.strokeStyle = 'rgba(130,142,148,0.28)';
    ctx.lineWidth = 2;
    for (let y = 0; y <= 512; y += 128) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }
    for (let x = 0; x <= 512; x += 256) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
    }
  } else if (style === 'microcement') {
    ctx.fillStyle = '#d7dad9';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1800; i++) {
      const shade = 195 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 1},0.14)`;
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'wood') {
    ctx.fillStyle = '#c8b093';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = `rgba(92,62,36,${0.05 + (x % 64 ? 0.04 : 0)})`;
      ctx.fillRect(x, 0, 30, 512);
      ctx.fillStyle = 'rgba(72,48,28,0.22)';
      ctx.fillRect(x + 30, 0, 2, 512);
    }
  } else {
    ctx.fillStyle = '#f5f6f7';
    ctx.fillRect(0, 0, 512, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  wallTexCache[style] = tex;
  return tex;
}

/**
 * 创建摄影棚场景基础灯光与柔和接触地板
 */
export function setupStudioLights(scene, renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const envMap = buildStudioEnvMap(renderer);
  scene.environment = envMap;

  const hemi = new THREE.HemisphereLight(0xfafcff, 0xcbd1d6, 0.85);
  scene.add(hemi);

  // 主侧窗方向光（带柔和 PCF 阴影）
  const key = new THREE.DirectionalLight(0xfffaf2, 1.45);
  key.position.set(1100, 2100, 1450);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 200;
  key.shadow.camera.far = 6000;
  key.shadow.camera.left = -2200;
  key.shadow.camera.right = 2200;
  key.shadow.camera.top = 2400;
  key.shadow.camera.bottom = -1200;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 2.0;
  scene.add(key);

  // 左侧冷调补光（突出倒角与格栅立体感）
  const rim = new THREE.DirectionalLight(0xe6f0fa, 0.48);
  rim.position.set(-1400, 1200, 900);
  scene.add(rim);

  return { envMap, hemi, key, rim };
}

/**
 * 构建/更新浴室建筑环境组（主背墙、可选 L/U 型侧墙、包管立柱、地板与水电点位）
 */
export function buildRoomGroup(room, vanity, mode = 'design', theme = 'light') {
  const g = new THREE.Group();
  g.name = 'StudioRoom';

  const wallStyle = room?.wallStyle || 'tile';
  const wallTex = makeWallTexture(wallStyle);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: wallStyle === 'tile' ? 0.52 : wallStyle === 'microcement' ? 0.85 : 0.72,
    metalness: 0.02
  });

  const floorColor = theme === 'dark' ? 0x262b30 : (wallStyle === 'microcement' ? 0xc8cccb : 0xe4e8ea);
  const floorMat = new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.78, metalness: 0.02 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const rw = Math.max(1200, room?.roomWidth || 2200);
  const backW = (room?.wallLeft || room?.wallRight) ? rw : 8400;
  const wallH = 3200;

  // 主背墙
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(backW, wallH), wallMat);
  backWall.position.set(0, wallH / 2, -D_WALL);
  backWall.receiveShadow = true;
  g.add(backWall);

  // 极简踢脚线（提升建筑真实比例感）
  const skirtMat = new THREE.MeshStandardMaterial({ color: wallStyle === 'wood' ? 0x8f775d : 0xd5dbde, roughness: 0.65 });
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(backW, 65, 8), skirtMat);
  skirt.position.set(0, 32.5, -D_WALL + 4);
  skirt.receiveShadow = true;
  g.add(skirt);

  // L 型 / U 型侧墙
  const sideWallMat = wallMat.clone();
  sideWallMat.transparent = true;
  sideWallMat.opacity = 0.88;
  const sideD = 1800;
  if (room?.wallLeft) {
    const lw = new THREE.Mesh(new THREE.BoxGeometry(24, wallH, sideD), sideWallMat);
    lw.position.set(-rw / 2 - 12, wallH / 2, -D_WALL + sideD / 2);
    lw.receiveShadow = true;
    g.add(lw);
  }
  if (room?.wallRight) {
    const rwMesh = new THREE.Mesh(new THREE.BoxGeometry(24, wallH, sideD), sideWallMat);
    rwMesh.position.set(rw / 2 + 12, wallH / 2, -D_WALL + sideD / 2);
    rwMesh.receiveShadow = true;
    g.add(rwMesh);
  }

  // 墙角包管立柱（国内卫生间高频痛点，建筑实体示意）
  if (room?.pipeCorner && room.pipeCorner !== 'none') {
    const pw = room.pipeW || 180, pd = room.pipeD || 180;
    const px = room.pipeCorner === 'left' ? -rw / 2 + pw / 2 : rw / 2 - pw / 2;
    const pipeMesh = new THREE.Mesh(new THREE.BoxGeometry(pw, wallH, pd), wallMat);
    pipeMesh.position.set(px, wallH / 2, -D_WALL + pd / 2);
    pipeMesh.castShadow = true;
    pipeMesh.receiveShadow = true;
    g.add(pipeMesh);
  }

  // 水电角阀 + 墙排下水口点位示意（设计/施工图模式下可见，效果图模式自动隐藏）
  if (room?.showPlumbing !== false && mode !== 'render' && vanity) {
    const vx = vanity.pos.x || 0;
    const p = vanity.params;
    const fy = p.mount === 'wall' ? (p.topHeight || 850) - p.height : 0;
    const valveY = Math.max(380, Math.min(550, fy + 160));
    const drainY = Math.max(320, valveY - 70);

    const hotM = new THREE.MeshStandardMaterial({ color: 0xd9483b, metalness: 0.6, roughness: 0.3 });
    const coldM = new THREE.MeshStandardMaterial({ color: 0x2b7cd3, metalness: 0.6, roughness: 0.3 });
    const drainM = new THREE.MeshStandardMaterial({ color: 0x4b555c, metalness: 0.3, roughness: 0.5 });

    const mkPort = (r, mat, x, y) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 14, 18), mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, -D_WALL + 7);
      g.add(m);
    };
    const bn = p.basinCount || 1;
    const centers = bn === 2 ? [vx - p.width * 0.24, vx + p.width * 0.24] : [vx];
    for (const cx of centers) {
      mkPort(12, hotM, cx - 75, valveY);
      mkPort(12, coldM, cx + 75, valveY);
      mkPort(24, drainM, cx + (p.drainOffset || 0), drainY);
    }
  }

  return g;
}
