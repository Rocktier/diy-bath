// 工厂板件级拆单引擎 + 门店实时动态报价引擎（纯函数，零 DOM/Three.js 依赖）
import { cabinetMetrics, mirrorLayout, mirrorWidths } from './metrics.js';
import { DEFAULT_PRICING, OPT_ZH } from './schema.js';

export const BOM_ZH = {
  'Side panel': '柜体侧板',
  'Top / Bottom panel': '柜体顶/底板',
  'Back panel': '柜体背板',
  'Face frame stile': '美式前框立挺',
  'Face frame rail': '美式前框横撑',
  'Internal shelf': '柜内活动层板',
  'Drawer front': '抽屉面板',
  'Drawer box side': '抽屉侧帮板',
  'Drawer box bottom': '抽屉底板',
  'Drawer box back': '抽屉后板',
  'Drawer slides': '缓冲三节导轨',
  'Door front': '柜门门板',
  'Drop panel': '下翻假抽面板',
  'Hinges': '液压缓冲铰链',
  'Wall brackets': '重型隐藏吊码',
  'Countertop': '定制台面',
  'Backsplash': '后挡水条',
  'Integrated basin': '台下/一体盆',
  'Vessel basin': '台上艺术盆',
  'Countertop cut-outs': '台面精工开孔',
  'Faucet': '冷热面盆龙头',
  'Support feet': '防潮支撑脚',
  'Handles': '拉手五金',
  'Mirror carcass': '镜柜箱体板件',
  'Mirror door': '银镜门片',
  'Open shelves': '开放格层板',
  'Partition panel': '开放格竖隔板',
  'Bottom shelf': '镜柜底部置物台',
  'Smart mirror module': '智能触控除雾数显',
  'LED lighting': 'LED 氛围灯带',
  'Mirror sheet': '异形无铜银镜',
  'Mirror frame': '金属/木质边框',
  'Defog film': '电热防雾膜',
  'Shelf side panel': '侧柜左右侧板',
  'Shelf top / bottom': '侧柜顶底板',
  'Shelf board': '侧柜层板',
  'Shelf back panel': '侧柜背板',
  'Shelf door': '侧柜门板'
};

export function bomPartLabel(part, lang = 'zh') {
  return lang === 'zh' ? (BOM_ZH[part] || part) : part;
}

/**
 * 工厂级板件与五金拆单（含每块板材面积 m² 与封边总长 m）
 */
export function compileBOM(modules, lang = 'zh') {
  const rows = [];
  let totalAreaSqm = 0;
  let totalEdgeM = 0;

  const edgeLabel = (code) => {
    if (lang === 'zh') return code;
    return ({ '4边封': '4-Side', '前边封': 'Front', '免封边': 'None' })[code] || code;
  };
  const addBoard = (part, w, h, t, qty, edgeCode = '4边封') => {
    const rw = Math.max(1, Math.round(w));
    const rh = Math.max(1, Math.round(h));
    const rt = Math.max(1, Math.round(t));
    const area = (rw * rh) / 1e6 * qty;
    totalAreaSqm += area;
    const edgeFactor = edgeCode === '4边封' ? 2 * (rw + rh) : edgeCode === '前边封' ? rh : (rw + rh);
    totalEdgeM += (edgeFactor / 1000) * qty;
    rows.push({
      category: 'board',
      part,
      size: `${rw}×${rh}×${rt}`,
      w: rw, h: rh, t: rt,
      qty,
      edge: edgeLabel(edgeCode),
      areaSqm: +area.toFixed(3)
    });
  };

  const addItem = (category, part, size, qty) => {
    rows.push({ category, part, size, qty, edge: '—', areaSqm: 0 });
  };

  for (const m of modules) {
    const p = m.params;
    if (m.type === 'vanity') {
      const M = cabinetMetrics(p);
      const T = M.T;
      // 1. 柜体真实板件拆单（直接用于开料）
      addBoard('Side panel', p.depth, p.height - 2 * T, T, 2, '前边封');
      addBoard('Top / Bottom panel', p.width, p.depth, T, 2, '前边封');
      addBoard('Back panel', p.width - 2 * T, p.height - 2 * T, 10, 1, '免封边');
      if (M.isFaceFrame) {
        addBoard('Face frame stile', M.frameStile, p.height, 20, 2, '4边封');
        addBoard('Face frame rail', p.width - 2 * M.frameStile, M.frameStile, 20, 2, '4边封');
      }
      if (p.drawerCount === 0 && p.doorCount > 0) {
        addBoard('Internal shelf', p.width - 2 * T, p.depth - 2 * T - 20, 16, 1, '前边封');
      }

      // 2. 抽屉（面板 + 五面盒体 + 导轨）
      if (p.drawerCount > 0) {
        const groups = {};
        for (let i = 0; i < p.drawerCount; i++) {
          const h = Math.round(M.drawerHs[i] || M.drawerH);
          groups[h] = (groups[h] || 0) + 1;
        }
        const bw = Math.max(80, Math.round(M.drawerW) - 2 * T - 10);
        const bd = Math.max(80, p.depth - 2 * T - 40);
        for (const hStr in groups) {
          const h = +hStr, cnt = groups[hStr];
          addBoard('Drawer front', M.drawerW, h, T, cnt, '4边封');
          addBoard('Drawer box side', bd, Math.max(60, h - 24), 12, cnt * 2, '前边封');
          addBoard('Drawer box bottom', bw, bd, 9, cnt, '免封边');
          addBoard('Drawer box back', bw, Math.max(60, h - 24), 12, cnt, '前边封');
          addItem('hardware', 'Drawer slides', lang === 'zh' ? `${bd} mm / 对` : `${bd} mm pair`, cnt);
        }
      }

      // 3. 门板 + 铰链
      if (p.doorCount > 0) {
        addBoard('Door front', M.doorW, M.faceH - (M.isFaceFrame ? 4 : 2 * T), T, p.doorCount, '4边封');
        addItem('hardware', 'Hinges', lang === 'zh' ? '105° 缓冲快装' : '105° Soft-Close', p.doorCount * 2);
      }
      if (p.dropPanel) {
        addBoard('Drop panel', M.faceW, 90, 14, 1, '4边封');
        addItem('hardware', 'Hinges', lang === 'zh' ? '下翻阻尼支撑' : 'Drop Stay Hinge', 2);
      }

      // 4. 台面、挡水条、台盆、龙头与开孔
      addItem('stone', 'Countertop', `${M.counterW}×${M.counterD}×${M.counterThick}`, 1);
      if (p.backsplash !== false) addItem('stone', 'Backsplash', `${M.counterW}×80×18`, 1);
      const bn = p.basinCount || 1;
      const bw = Math.round(M.basinR * 2), bd = Math.round(M.basinD * 2);
      const shapeName = lang === 'zh' ? (OPT_ZH[M.basinShape] || M.basinShape) : M.basinShape;
      if (p.basin === 'integrated') {
        addItem('basin', 'Integrated basin', lang === 'zh' ? `${shapeName} ${bw}×${bd}×深${p.basinDepth || 150}` : `${shapeName} ${bw}×${bd} D${p.basinDepth || 150}`, bn);
      } else if (p.basin === 'vessel') {
        addItem('basin', 'Vessel basin', lang === 'zh' ? `${shapeName} ${bw}×${bd}×高120` : `${shapeName} ${bw}×${bd} H120`, bn);
      }
      if (p.basin !== 'none') {
        const fc = (p.faucetCount === 'two' && bn === 2) ? 2 : 1;
        addItem('stone', 'Countertop cut-outs', lang === 'zh' ? `${shapeName} ${bw}×${bd} ×${bn} + 龙头孔Ø32 ×${fc}` : `${shapeName} ${bw}×${bd} ×${bn} + Ø32 ×${fc}`, 1);
        addItem('hardware', 'Faucet', lang === 'zh' ? (fc === 2 ? '双龙头套装' : '单龙头套装') : (fc === 2 ? 'Dual Faucet Set' : 'Single Faucet Set'), fc);
      }
      if (p.mount === 'floor') addItem('hardware', 'Support feet', `24×24×${M.feetH}`, 4);
      else addItem('hardware', 'Wall brackets', lang === 'zh' ? '承重≥120kg / 套' : 'Heavy-Duty 120kg', 2);

      const handleQty = (p.drawerCount || 0) + (p.doorCount || 0) + (p.dropPanel ? 1 : 0);
      if (p.handle && p.handle !== 'none' && handleQty > 0) {
        const hDesc = lang === 'zh' ? (OPT_ZH[p.handle] || p.handle) : p.handle;
        addItem('hardware', 'Handles', lang === 'zh' ? `${hDesc} 孔距${p.handleHole || 96}/长${p.handleLen || 128}` : `${hDesc} P${p.handleHole || 96}/L${p.handleLen || 128}`, handleQty);
      }
    } else if (m.type === 'mirror') {
      const ML = mirrorLayout(p);
      addBoard('Mirror carcass', p.depth, p.height, 15, 2, '前边封');
      addBoard('Mirror carcass', p.width, p.depth, 15, 2, '前边封');
      addBoard('Back panel', p.width - 20, p.height - 20, 9, 1, '免封边');
      for (const z of ML.zones) {
        if (z.cnt <= 0 || ML.doorW <= 120) continue;
        for (const w of mirrorWidths(p, z.cnt, ML.doorW)) {
          if (w > 0) {
            addItem('glass', 'Mirror door', `${Math.round(w)}×${p.height - 16}×5 银镜`, 1);
            addItem('hardware', 'Hinges', '镜门专用缓冲铰链', 2);
          }
        }
      }
      const oSide = ML.openSide;
      if (oSide !== 'none' || (p.open && !(p.doors || 0))) {
        const full = oSide === 'none';
        const ow = full ? p.width - 30 : ML.openW - 16;
        const shelvesPer = (oSide === 'archLeft' || oSide === 'archRight') ? 2 : 3;
        const zonesN = (full || ML.center) ? 1 : (ML.both ? 2 : 1);
        addBoard('Open shelves', ow, Math.min(p.depth * 0.65, 90), 12, shelvesPer * zonesN, '前边封');
        if (!full) {
          const divs = (ML.both || ML.center) ? 2 : 1;
          addBoard('Partition panel', p.depth, p.height - 20, 12, divs, '前边封');
        }
      }
      if (p.bottomShelf) addBoard('Bottom shelf', p.width - 20, Math.round(p.depth * 0.5), 12, 1, '前边封');
      if (p.smartMirror) addItem('elec', 'Smart mirror module', '时间温度显示 + 触控除雾', 1);
      if (p.led && p.lightStyle && p.lightStyle !== 'none') {
        const ls = lang === 'zh' ? (OPT_ZH[p.lightStyle] || p.lightStyle) : p.lightStyle;
        addItem('elec', 'LED lighting', `${ls} · 宽${p.ledWidth || 10}mm`, 1);
      }
    } else if (m.type === 'lens') {
      const sn = lang === 'zh' ? (OPT_ZH[p.shape] || p.shape) : p.shape;
      addItem('glass', 'Mirror sheet', `${p.width}×${p.height}×${p.depth} · ${sn}`, 1);
      addItem('hardware', 'Mirror frame', `${p.width + 18}×${p.height + 18}`, 1);
      if (p.led && p.lightStyle && p.lightStyle !== 'none') {
        const ls = lang === 'zh' ? (OPT_ZH[p.lightStyle] || p.lightStyle) : p.lightStyle;
        addItem('elec', 'LED lighting', `${ls} · 宽${p.ledWidth || 10}mm`, 1);
      }
      if (p.defog) addItem('elec', 'Defog film', '电热防雾膜 220V/12V', 1);
    } else {
      // shelf 侧柜
      const T = 18;
      const mode = p.openMode || 'full';
      addBoard('Shelf side panel', p.depth, p.height, T, 2, '前边封');
      addBoard('Shelf top / bottom', p.width, p.depth, T, 2, '前边封');
      addBoard('Shelf back panel', p.width - 2 * T, p.height - 2 * T, 9, 1, '免封边');
      if (p.shelves > 0) addBoard('Shelf board', p.width - 2 * T, p.depth - 14, 16, p.shelves, '前边封');
      if (mode === 'half') {
        const splitY = p.height * Math.min(0.7, Math.max(0.2, p.openFrom || 0.45));
        const leafW = Math.round((p.width - 2 * T - 4) / 2);
        const lh = Math.round(splitY - T);
        addBoard('Shelf top / bottom', p.width - 2 * T, p.depth - 2 * T, T, 1, '前边封');
        addBoard('Shelf door', leafW, lh, T, 2, '4边封');
        addItem('hardware', 'Hinges', '缓冲铰链', 4);
      } else if (mode === 'closed') {
        addBoard('Shelf door', p.width - 2 * T, p.height - 2 * T, T, 1, '4边封');
        addItem('hardware', 'Hinges', '缓冲铰链', 3);
      }
      if (p.mount === 'floor') addItem('hardware', 'Support feet', '24×24×20', 4);
    }
  }

  return {
    rows,
    totalAreaSqm: +totalAreaSqm.toFixed(2),
    totalEdgeM: +totalEdgeM.toFixed(1)
  };
}

/**
 * 门店实时动态报价引擎（支持按延米 / 按展开面积 + 零售/成本双口径）
 */
export function computeQuote(modules, pricing = DEFAULT_PRICING, bomResult = null) {
  const pr = { ...DEFAULT_PRICING, ...(pricing || {}) };
  const bom = bomResult || compileBOM(modules);
  const items = [];
  let costTotal = 0;

  for (const m of modules) {
    const p = m.params;
    if (m.type === 'vanity') {
      const wM = p.width / 1000;
      const cabCost = pr.mode === 'area'
        ? Math.round(bom.totalAreaSqm * pr.boardPerSqm)
        : Math.round(wM * pr.vanityPerM);
      items.push({ name: '主柜柜体', en: 'Vanity Carcass', qty: pr.mode === 'area' ? `${bom.totalAreaSqm}㎡` : `${wM.toFixed(2)}m`, cost: cabCost });
      costTotal += cabCost;

      const M = cabinetMetrics(p);
      const cCost = Math.round((M.counterW / 1000) * pr.counterPerM);
      items.push({ name: '定制台面与加工', en: 'Countertop & Cutout', qty: `${(M.counterW / 1000).toFixed(2)}m`, cost: cCost });
      costTotal += cCost;

      if (p.basin !== 'none') {
        const bn = p.basinCount || 1;
        const bCost = bn * pr.basinEach;
        const fc = (p.faucetCount === 'two' && bn === 2) ? 2 : 1;
        const fCost = fc * pr.faucetEach;
        items.push({ name: '台盆与下水器', en: 'Basin & Drain', qty: `${bn}套`, qtyEn: `${bn} set`, cost: bCost });
        items.push({ name: '冷热面盆龙头', en: 'Faucet Set', qty: `${fc}套`, qtyEn: `${fc} set`, cost: fCost });
        costTotal += bCost + fCost;
      }
      const hwSets = (p.drawerCount || 0) + (p.doorCount || 0);
      if (hwSets > 0) {
        const hwCost = hwSets * pr.hardwareSet;
        items.push({ name: '缓冲五金导轨/铰链', en: 'Soft-Close Hardware', qty: `${hwSets}组`, qtyEn: `${hwSets} sets`, cost: hwCost });
        costTotal += hwCost;
      }
    } else if (m.type === 'mirror') {
      const mCost = Math.round((p.width / 1000) * pr.mirrorPerM) + (p.smartMirror ? 450 : 0) + (p.led ? 220 : 0);
      items.push({ name: '收纳镜柜', en: 'Mirror Cabinet', qty: `${(p.width / 1000).toFixed(2)}m`, qtyEn: `${(p.width / 1000).toFixed(2)}m`, cost: mCost });
      costTotal += mCost;
    } else if (m.type === 'lens') {
      const lCost = pr.lensEach + (p.defog ? 180 : 0) + (p.led ? 160 : 0);
      items.push({ name: '智能镜片', en: 'Smart Mirror', qty: '1面', qtyEn: '1 pc', cost: lCost });
      costTotal += lCost;
    } else {
      const sArea = (p.width * p.height) / 1e6;
      const sCost = Math.round(Math.max(0.5, sArea) * pr.shelfPerSqm);
      items.push({ name: '侧边收纳柜', en: 'Side Cabinet', qty: `${sArea.toFixed(2)}㎡`, qtyEn: `${sArea.toFixed(2)}m²`, cost: sCost });
      costTotal += sCost;
    }
  }

  const rate = pr.currency === 'USD' ? 1 / 7.2 : 1;
  const markup = Math.max(0.5, Number(pr.markup) || 1);
  const retailTotal = Math.round(costTotal * markup * rate);
  const convertedCost = Math.round(costTotal * rate);

  return {
    currency: pr.currency,
    symbol: pr.currency === 'USD' ? '$' : '¥',
    costTotal: convertedCost,
    retailTotal,
    items: items.map(it => ({
      ...it,
      cost: Math.round(it.cost * rate),
      retail: Math.round(it.cost * markup * rate)
    })),
    totalAreaSqm: bom.totalAreaSqm,
    totalEdgeM: bom.totalEdgeM
  };
}

export function buildBomCSV(modules, lang = 'zh', pricing = null) {
  const bom = compileBOM(modules, lang);
  const head = lang === 'zh'
    ? '分类,部件,规格(mm),数量,封边,面积(㎡)\n'
    : 'Category,Part,Size(mm),Qty,Edge,Area(m2)\n';
  const lines = bom.rows.map(r =>
    `"${r.category}","${bomPartLabel(r.part, lang)}","${r.size}",${r.qty},"${r.edge}",${r.areaSqm || ''}`
  );
  if (pricing) {
    const q = computeQuote(modules, pricing, bom);
    lines.push('');
    lines.push(`"${lang === 'zh' ? '合计' : 'Summary'}","${lang === 'zh' ? '板材总面积' : 'Total Board Area'}","${bom.totalAreaSqm} m2",1,"${lang === 'zh' ? '封边' : 'Edge'} ${bom.totalEdgeM} m",""`);
    lines.push(`"${lang === 'zh' ? '报价' : 'Quote'}","${lang === 'zh' ? '零售总价' : 'Retail Total'}","${q.symbol}${q.retailTotal}",1,"",""`);
  }
  return '\uFEFF' + head + lines.join('\n');
}
