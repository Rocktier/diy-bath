// SketchUp 风格 VCB（Value Control Box / 动态数值框）解析与净距计算纯函数
import { parseDimInput } from './units.js';
import { moduleRect, moduleYRange } from './metrics.js';

/**
 * 解析 VCB 输入字符串，支持绝对值（"1050"、"36 1/2\""）和相对增量（"+50"、"-50"、"+1/2\""）
 * @param {string} raw
 * @param {number} currentMm 当前参数值（mm）
 * @param {'mm'|'in'|'frac'} defaultUnit
 * @returns {number|null} 目标毫米值
 */
export function resolveVCBValue(raw, currentMm, defaultUnit = 'mm') {
  const s = String(raw || '').trim();
  if (!s) return null;
  const isRel = s.startsWith('+') || s.startsWith('-');
  if (isRel) {
    const sign = s.startsWith('-') ? -1 : 1;
    const delta = parseDimInput(s.slice(1).trim(), defaultUnit);
    if (delta === null || !Number.isFinite(delta)) return null;
    return Math.round(currentMm + sign * delta);
  }
  return parseDimInput(s, defaultUnit);
}

/**
 * 计算选中组件到左墙、右墙与水平相邻组件的净距（用于 SketchUp 卷尺推理标注）
 * @returns {Array<{kind: 'leftWall'|'rightWall'|'neighbor', x1: number, x2: number, y: number, z: number, gap: number}>}
 */
export function computeClearances(selected, modules, room) {
  if (!selected) return [];
  const out = [];
  const r = moduleRect(selected);
  const yr = moduleYRange(selected);
  const yMid = Math.round((yr.y1 + yr.y2) / 2);
  const zFront = r.z2;

  // 1. 到左/右墙净距（置于靠背墙侧 r.z1 + 40、靠近底部 y = Math.max(45, yr.y1 + 45)，
  //    在 3D 透视视角下同时避开左侧总高标注与底部悬浮快捷条）
  const yWall = Math.max(45, yr.y1 + 45);
  const zWall = Math.round(r.z1 + 40);
  const halfRoom = (room?.roomWidth || 2200) / 2;
  if (room?.wallLeft) {
    const gap = Math.round(r.x1 - (-halfRoom));
    if (gap > 2) out.push({ kind: 'leftWall', x1: -halfRoom, x2: r.x1, y: yWall, z: zWall, gap });
  }
  if (room?.wallRight) {
    const gap = Math.round(halfRoom - r.x2);
    if (gap > 2) out.push({ kind: 'rightWall', x1: r.x2, x2: halfRoom, y: yWall, z: zWall, gap });
  }

  // 2. 到最近左/右相邻组件水平净距（须在垂直方向有重叠，避免主柜与正上方镜柜误算）
  let bestLeft = null, bestRight = null;
  for (const o of modules) {
    if (o.id === selected.id) continue;
    const or = moduleRect(o);
    const oy = moduleYRange(o);
    const overlapY = Math.min(yr.y2, oy.y2) - Math.max(yr.y1, oy.y1);
    if (overlapY <= 20) continue;
    if (or.x2 <= r.x1 + 1) {
      const gap = Math.round(r.x1 - or.x2);
      if (gap > 2 && (!bestLeft || gap < bestLeft.gap)) {
        bestLeft = { kind: 'neighbor', x1: or.x2, x2: r.x1, y: Math.round((Math.max(yr.y1, oy.y1) + Math.min(yr.y2, oy.y2)) / 2), z: Math.max(zFront, or.z2), gap };
      }
    } else if (or.x1 >= r.x2 - 1) {
      const gap = Math.round(or.x1 - r.x2);
      if (gap > 2 && (!bestRight || gap < bestRight.gap)) {
        bestRight = { kind: 'neighbor', x1: r.x2, x2: or.x1, y: Math.round((Math.max(yr.y1, oy.y1) + Math.min(yr.y2, oy.y2)) / 2), z: Math.max(zFront, or.z2), gap };
      }
    }
  }
  if (bestLeft) out.push(bestLeft);
  if (bestRight) out.push(bestRight);
  return out;
}
