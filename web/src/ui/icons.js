// 极简线性 SVG 图标库（统一 1.4px 精致描边）
const svg = (body, sz = 15) =>
  `<svg width="${sz}" height="${sz}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  cabinet: svg('<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M2 7h12M8 7v7"/>'),
  front: svg('<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M2 6h12M2 10h12"/>'),
  mirror: svg('<rect x="3" y="2" width="10" height="12" rx="4"/><path d="M8 2v12"/>'),
  handle: svg('<rect x="2" y="5" width="12" height="6" rx="3"/><path d="M5 8h6"/>'),
  cab1: svg('<rect x="2" y="6" width="12" height="8" rx="1.5"/><ellipse cx="8" cy="4.6" rx="4.4" ry="1.7"/><path d="M2 9.5h12"/>'),
  cab2: svg('<rect x="1.5" y="6" width="13" height="8" rx="1.5"/><ellipse cx="5" cy="4.6" rx="2.7" ry="1.5"/><ellipse cx="11" cy="4.6" rx="2.7" ry="1.5"/><path d="M1.5 9.5h13"/>'),
  floor: svg('<rect x="2" y="3" width="12" height="9" rx="1.5"/><path d="M4.5 12v2.5M11.5 12v2.5"/>'),
  oneTwo: svg('<rect x="2" y="3" width="12" height="11" rx="1.5"/><path d="M6.5 3v11M2 9h4.5"/>'),
  drawers: svg('<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M2 6h12M2 9.5h12"/>'),
  doors: svg('<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M8 2.5v11"/>'),
  open: svg('<path d="M2.5 2.5h11v11h-11z"/><path d="M2.5 6.2h11M2.5 9.8h11"/>'),
  tall: svg('<rect x="4" y="1.5" width="8" height="13" rx="1.5"/><path d="M4 5h8M4 8.5h8M4 12h8"/>'),
  mir2eq: svg('<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M8 2v12"/>'),
  mir2uneq: svg('<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M10.4 2v12"/>'),
  mir3: svg('<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M6.7 2v12M10.3 2v12"/>'),
  mirOpenL: svg('<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M6 2v12M6 6h8M6 10h8"/>'),
  mirOpenR: svg('<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M10 2v12M2 6h8M2 10h8"/>'),
  mirCenter: svg('<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M6 2v12M10 2v12M6 6h4M6 10h4"/>'),
  mirSmart: svg('<rect x="2" y="2" width="12" height="11" rx="1.5"/><rect x="4" y="9" width="5" height="2"/><circle cx="11" cy="10" r="1"/>'),
  lensRect: svg('<rect x="2" y="3" width="12" height="10" rx="2"/>'),
  lensCircle: svg('<circle cx="8" cy="8" r="6"/>'),
  lensOval: svg('<ellipse cx="8" cy="8" rx="4.6" ry="6.4"/>'),
  lensCapsule: svg('<rect x="4.5" y="1.5" width="7" height="13" rx="3.5"/>'),
  lensArch: svg('<path d="M3 14V7.5a5 5 0 0 1 10 0V14z"/>'),
  bar: svg('<path d="M4 5.5v5M12 5.5v5M4 8h8"/>'),
  recessed: svg('<rect x="2" y="4" width="12" height="8" rx="1.5"/><path d="M6 6.5h4M6 9.5h4"/>'),
  knob: svg('<circle cx="8" cy="8" r="3.2"/>'),
  none: svg('<rect x="2" y="4" width="12" height="8" rx="1.5"/><path d="M4.5 4.5l7 7"/>'),
  lightNone: svg('<circle cx="8" cy="8" r="6"/><path d="M5 11L11 5"/>'),
  lightTop: svg('<rect x="3" y="4" width="10" height="8" rx="1.5"/><path d="M5 2.5h6"/>'),
  lightBack: svg('<rect x="3" y="3" width="10" height="10" rx="1.5"/><path d="M1.5 5v6M14.5 5v6"/>'),
  lightRing: svg('<circle cx="8" cy="8" r="5.2"/><circle cx="8" cy="8" r="3.4"/>'),
  lightSides: svg('<rect x="5" y="3" width="6" height="10" rx="1.5"/><path d="M3 5v6M13 5v6"/>'),
  lightFront: svg('<rect x="3" y="3" width="10" height="8" rx="1.5"/><path d="M5 13h6"/>')
};

export function iconForGroup(g) {
  if (g.startsWith('Lighting')) return ICONS.lightTop;
  if (g.startsWith('Cabinets')) return ICONS.cabinet;
  if (g.startsWith('Fronts')) return ICONS.front;
  if (g.startsWith('Mirror') || g.startsWith('Lens')) return ICONS.mirror;
  return ICONS.handle;
}
