// 方案文档规范化：单一入口，设计器与只读分享页共用（零 DOM / 零 Three.js）。
import { DEFAULTS, SCHEMAS, DEFAULT_ROOM, DEFAULT_PRICING } from './schema.js';
import { clampZ } from './metrics.js';

export function normalizeModule(m, nextUid = () => 1) {
  if (!m || !DEFAULTS[m.type]) return null;
  const out = {
    id: Number.isFinite(m.id) ? m.id : nextUid(),
    type: m.type,
    params: { ...DEFAULTS[m.type], ...(m.params || {}) },
    pos: { x: Number(m.pos?.x) || 0, z: Number(m.pos?.z) || 0 }
  };
  for (const k in out.params) {
    const f = (SCHEMAS[m.type] || []).find(x => x.k === k);
    if (f && !f.t && Number.isFinite(out.params[k])) {
      out.params[k] = Math.max(f.min, Math.min(f.max, out.params[k]));
    }
  }
  out.pos.z = clampZ(out, out.pos.z);
  return out;
}

export function sanitizeState(raw, nextUid = () => 1) {
  return {
    modules: (Array.isArray(raw?.modules) ? raw.modules : [])
      .map(m => normalizeModule(m, nextUid)).filter(Boolean),
    selectedId: raw?.selectedId ?? null,
    dims: raw?.dims !== false,
    notes: Array.isArray(raw?.notes) ? raw.notes : [],
    room: { ...DEFAULT_ROOM, ...(raw?.room || {}) },
    pricing: { ...DEFAULT_PRICING, ...(raw?.pricing || {}) }
  };
}
