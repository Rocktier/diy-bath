// 零依赖纯 JS AutoCAD R12 2D DXF 施工三视图导出引擎
// 生成包含正视立面图、俯视台面开孔图、侧视剖面图及标注图层的标准 DXF 文件

import { cabinetMetrics, basinHoles, moduleYRange, footprint } from './metrics.js';

export function exportDXF(modules, projectName = 'VanityLab') {
  const out = [];
  const push = (...args) => { for (const a of args) out.push(String(a)); };

  // DXF R12 标准头部 + 图层表
  push(
    0, 'SECTION', 2, 'HEADER',
    9, '$ACADVER', 1, 'AC1009',
    9, '$INSUNITS', 70, 4, // 4 = Millimeters
    0, 'ENDSEC',
    0, 'SECTION', 2, 'TABLES',
    0, 'TABLE', 2, 'LAYER', 70, 4,
    0, 'LAYER', 2, 'OUTLINE', 70, 0, 62, 7, 6, 'CONTINUOUS',
    0, 'LAYER', 2, 'HOLES', 70, 0, 62, 1, 6, 'CONTINUOUS',
    0, 'LAYER', 2, 'DETAIL', 70, 0, 62, 8, 6, 'CONTINUOUS',
    0, 'LAYER', 2, 'TEXT', 70, 0, 62, 3, 6, 'CONTINUOUS',
    0, 'ENDTAB',
    0, 'ENDSEC',
    0, 'SECTION', 2, 'ENTITIES'
  );

  const line = (x1, y1, x2, y2, layer = 'OUTLINE') => {
    push(0, 'LINE', 8, layer, 10, x1.toFixed(2), 20, y1.toFixed(2), 30, 0, 11, x2.toFixed(2), 21, y2.toFixed(2), 31, 0);
  };
  const rect = (x, y, w, h, layer = 'OUTLINE') => {
    line(x, y, x + w, y, layer);
    line(x + w, y, x + w, y + h, layer);
    line(x + w, y + h, x, y + h, layer);
    line(x, y + h, x, y, layer);
  };
  const circle = (cx, cy, r, layer = 'HOLES') => {
    push(0, 'CIRCLE', 8, layer, 10, cx.toFixed(2), 20, cy.toFixed(2), 30, 0, 40, r.toFixed(2));
  };
  const text = (x, y, str, h = 28, layer = 'TEXT') => {
    push(0, 'TEXT', 8, layer, 10, x.toFixed(2), 20, y.toFixed(2), 30, 0, 40, h, 1, String(str));
  };

  // 1. 正视立面图（原点 x=0, y=0，地面线 y=0）
  text(-400, 2150, `${projectName} - FRONT ELEVATION (mm)`, 42, 'TEXT');
  line(-1200, 0, 1200, 0, 'DETAIL'); // 地平线

  for (const m of modules) {
    const p = m.params;
    const fp = footprint(m);
    const { y1, y2 } = moduleYRange(m);
    const x0 = m.pos.x - fp.w / 2;

    if (m.type === 'vanity') {
      const M = cabinetMetrics(p);
      // 柜体
      rect(x0, y1, fp.w, p.height, 'OUTLINE');
      // 台面
      const cw = M.counterW;
      rect(m.pos.x - cw / 2, y1 + p.height, cw, M.counterThick, 'OUTLINE');
      if (p.backsplash !== false) {
        rect(m.pos.x - cw / 2, y2, cw, 80, 'DETAIL');
      }
      // 抽屉分隔线
      if (p.drawerCount > 0) {
        let cur = y1 + M.gD;
        for (let i = 0; i < p.drawerCount; i++) {
          const dh = M.drawerHs[i] || M.drawerH;
          rect(m.pos.x + M.drawerX - M.drawerW / 2, cur, M.drawerW, dh, 'DETAIL');
          cur += dh + M.gD;
        }
      }
      // 门板分隔线
      if (p.doorCount > 0) {
        const baseX = M.split ? m.pos.x + M.doorX : x0 + M.T + M.gDoor;
        for (let i = 0; i < p.doorCount; i++) {
          rect(baseX + i * (M.doorW + M.gDoor), y1 + M.T, M.doorW, p.height - 2 * M.T, 'DETAIL');
        }
      }
      text(m.pos.x - 100, y1 - 70, `W=${p.width} H=${p.height} TOP=${Math.round(y2)}`, 24, 'TEXT');
    } else {
      rect(x0, y1, fp.w, p.height, 'OUTLINE');
      text(m.pos.x - 80, y2 + 30, `${m.type.toUpperCase()} ${p.width}x${p.height}`, 24, 'TEXT');
    }
  }

  // 2. 俯视台面与开孔图（向右偏移 X = +2600mm）
  const topOffX = 2600, topOffY = 600;
  text(topOffX - 400, topOffY + 650, 'TOP PLAN & COUNTERTOP CUTOUTS (mm)', 42, 'TEXT');
  for (const m of modules) {
    const p = m.params;
    const fp = footprint(m);
    const cx = topOffX + m.pos.x;
    const cy = topOffY - m.pos.z;
    if (m.type === 'vanity') {
      const M = cabinetMetrics(p);
      rect(cx - M.counterW / 2, cy - M.counterD / 2, M.counterW, M.counterD, 'OUTLINE');
      rect(cx - fp.w / 2, cy - fp.d / 2, fp.w, fp.d, 'DETAIL');
      for (const h of basinHoles(p)) {
        const hx = cx + h.x;
        const hy = cy - h.z;
        if (h.r && !h.shape) {
          circle(hx, hy, h.r, 'HOLES');
        } else if (h.shape === 'round') {
          circle(hx, hy, h.w / 2, 'HOLES');
        } else if (h.w && h.d) {
          rect(hx - h.w / 2, hy - h.d / 2, h.w, h.d, 'HOLES');
        }
      }
      text(cx - 120, cy - M.counterD / 2 - 70, `TOP ${M.counterW}x${M.counterD}x${M.counterThick}`, 24, 'TEXT');
    } else {
      rect(cx - fp.w / 2, cy - fp.d / 2, fp.w, fp.d, 'DETAIL');
    }
  }

  // 3. 侧视剖面图（向下偏移 Y = -1400mm，深度方向映射为 X）
  const sideOffX = 0, sideOffY = -1400;
  text(sideOffX - 400, sideOffY + 2100, 'SIDE SECTION VIEW (mm)', 42, 'TEXT');
  line(-400, sideOffY, 1000, sideOffY, 'DETAIL');
  for (const m of modules) {
    const p = m.params;
    const fp = footprint(m);
    const { y1, y2 } = moduleYRange(m);
    const z0 = m.pos.z - fp.d / 2 + 300; // 靠墙面在 x=0
    rect(sideOffX + z0, sideOffY + y1, fp.d, y2 - y1, 'OUTLINE');
    text(sideOffX + z0 + fp.d + 30, sideOffY + (y1 + y2) / 2, `${m.type} D=${p.depth}`, 22, 'TEXT');
  }

  push(0, 'ENDSEC', 0, 'EOF');
  return out.join('\n') + '\n';
}
