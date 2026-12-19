// 行业工艺与空间结构约束求解器（纯函数，含一键自动修复）
import { cabinetMetrics, mirrorLayout, mirrorWidths, moduleRect } from './metrics.js';
import { D_WALL } from './schema.js';

export function validateModule(m, room = null) {
  const p = m.params, out = [];
  if (m.type === 'vanity') {
    const M = cabinetMetrics(p), T = M.T, gD = M.gD;
    if (p.drawerCount > 0 && M.drawerW < 120) {
      out.push({
        msg: `Drawer face ${Math.round(M.drawerW)} mm < 120 mm min`,
        z: `抽屉面板 ${Math.round(M.drawerW)} mm 小于最小工艺宽 120 mm`,
        fix: { frontLayout: 'stack', drawerCount: Math.max(0, Math.floor((p.width - 2 * T) / (120 + gD)) - 1) }
      });
    }
    if (p.doorCount > 0 && M.doorW < 180) {
      out.push({
        msg: `Door leaf ${Math.round(M.doorW)} mm < 180 mm min`,
        z: `门板宽度 ${Math.round(M.doorW)} mm 小于最小工艺宽 180 mm`,
        fix: { frontLayout: 'stack', doorCount: Math.max(0, Math.floor((p.width - 2 * T) / (180 + M.gDoor)) - 1) }
      });
    }
    if (p.drawerCount === 2 && p.drawerSplit && Math.abs(p.drawerSplit - 0.5) > 0.01 && Math.min(...M.drawerHs) < 80) {
      out.push({
        msg: 'Sub-mother drawer height < 80 mm',
        z: '子母抽有一格高度不足 80 mm',
        fix: { drawerSplit: 0.5 }
      });
    }
    if (p.basin !== 'none') {
      const r = M.basinR, n = p.basinCount || 1;
      if (2 * r > p.width - 40) {
        out.push({ msg: 'Basin exceeds countertop width', z: '盆体超出台面安全宽度', fix: { basinW: Math.max(240, p.width - 100) } });
      }
      if (n === 2 && p.width * 0.48 < 2 * r + 40) {
        out.push({ msg: 'Two basins overlap', z: '双盆间距不足，存在重叠风险', fix: { basinCount: 1 } });
      }
      const fz = -(p.depth * 0.31 + 55);
      if (Math.abs(fz) + 16 > M.counterD / 2) {
        out.push({
          msg: 'Faucet hole outside countertop',
          z: '龙头开孔超出台面后沿',
          fix: { depth: Math.ceil((Math.abs(fz) + 26) * 2 / 10) * 10 }
        });
      }
      if (p.basin === 'integrated' && p.drawerCount > 0) {
        const fy0 = p.mount === 'wall' ? (p.topHeight || 850) - p.height : 0;
        const topSurfaceY = fy0 + p.height + M.counterThick;
        const bot = topSurfaceY - (p.basinDepth || 150);
        const topDrawerY = fy0 + p.height - M.gD;
        if (bot < topDrawerY - 200) {
          const safeDepth = Math.max(80, Math.min(260, Math.floor((topSurfaceY - (topDrawerY - 200)) / 10) * 10));
          out.push({
            msg: 'Basin depth exceeds U-cutout clearance',
            z: '盆胆过深超出上抽 U 型避让余量，需缩盆深或改开门',
            fix: { basinDepth: safeDepth }
          });
        }
      }
    }
    if (p.handle === 'bar' && (p.handleLen || 128) < (p.handleHole || 96)) {
      out.push({
        msg: 'Bar handle shorter than hole pitch',
        z: '明装拉手杆长小于安装孔距',
        fix: { handleLen: Math.max(128, (p.handleHole || 96) + 32) }
      });
    }
    if (p.mount === 'wall' && (p.topHeight || 850) - p.height < 100) {
      out.push({
        msg: 'Wall-hung clearance < 100 mm',
        z: '悬空柜底离地不足 100 mm，不便打扫与走地排',
        fix: { topHeight: p.height + 150 }
      });
    }
    if ((p.basinCount || 1) === 2 && p.width < 1000) {
      out.push({
        msg: 'Double basin requires ≥ 1000 mm width',
        z: '双盆主柜宽度建议 ≥ 1000 mm',
        fix: { basinCount: 1 }
      });
    }
    if (p.depth < 400) {
      out.push({ msg: 'Depth below 400 mm', z: '主柜深度建议 ≥ 400 mm', fix: { depth: 450 } });
    }
    // 夹墙/靠墙外探冲突提示
    if (room && (room.wallLeft || room.wallRight) && p.overhang !== 'none') {
      const halfRoom = (room.roomWidth || 2200) / 2;
      const rect = moduleRect(m);
      const nearLeft = room.wallLeft && (rect.x1 - 20 < -halfRoom + 2);
      const nearRight = room.wallRight && (rect.x2 + 20 > halfRoom - 2);
      if (nearLeft || nearRight) {
        out.push({
          msg: 'Countertop overhang hits side wall',
          z: '台面外探撞击侧墙，建议关闭外探（零外探）',
          fix: { overhang: 'none' }
        });
      }
    }
    // 墙角包管立柱碰撞提示
    if (room && room.pipeCorner && room.pipeCorner !== 'none') {
      const halfRoom = (room.roomWidth || 2200) / 2;
      const pw = room.pipeW || 180, pd = room.pipeD || 180;
      const px1 = room.pipeCorner === 'left' ? -halfRoom : halfRoom - pw;
      const px2 = px1 + pw;
      const pz1 = -D_WALL, pz2 = -D_WALL + pd;
      const rect = moduleRect(m);
      const ox = Math.min(rect.x2, px2) - Math.max(rect.x1, px1);
      const oz = Math.min(rect.z2, pz2) - Math.max(rect.z1, pz1);
      if (ox > 4 && oz > 4) {
        out.push({
          msg: 'Cabinet intersects corner pipe chase',
          z: `柜体与${room.pipeCorner === 'left' ? '左' : '右'}角包管立柱干涉（需移位或改窄避让）`,
          fix: { width: Math.max(450, Math.floor((p.width - ox - 10) / 10) * 10) }
        });
      }
    }
  }

  if (m.type === 'mirror') {
    if ((p.bottomHeight || 1080) < 800) {
      out.push({ msg: 'Mirror cabinet too low', z: '镜柜安装离地过低', fix: { bottomHeight: 1080 } });
    }
    const ML = mirrorLayout(p);
    for (const z of ML.zones) {
      if (z.cnt > 0 && ML.doorW > 0) {
        const ws = mirrorWidths(p, z.cnt, ML.doorW);
        if (Math.min(...ws) < 160) {
          out.push({
            msg: 'Mirror door too narrow (< 160 mm)',
            z: '镜门单扇过窄（< 160 mm），建议减少门数或减小开放格',
            fix: { doors: Math.max(1, (p.doors || 1) - 1) }
          });
          break;
        }
      }
    }
    if (p.depth < 100) {
      out.push({ msg: 'Mirror depth < 100 mm', z: '镜柜深度建议 ≥ 100 mm', fix: { depth: 120 } });
    }
  }

  if (m.type === 'lens' && p.height < p.width * 0.5) {
    out.push({ msg: 'Mirror sheet too flat', z: '镜片过扁，高度建议不低于宽度一半', fix: { height: Math.round(p.width * 0.6) } });
  }

  if (m.type === 'shelf' && p.shelves > 0 && p.height / (p.shelves + 1) < 150) {
    out.push({
      msg: 'Shelf spacing < 150 mm',
      z: '侧柜层板净距不足 150 mm',
      fix: { shelves: Math.max(0, Math.floor(p.height / 150) - 1) }
    });
  }
  return out;
}
