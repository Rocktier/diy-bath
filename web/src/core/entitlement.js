// 国内 SaaS 权益层：纯函数，零 DOM / 零 Three.js，Node 可直接单测。
// 铁律：体验版可用全部出图能力但带水印；付费版按档解锁分享 / 云同步 / 模板 / 成本。
export const FEATURES = {
  pdf: 'pdf', dxf: 'dxf', png: 'png', json: 'json',
  glb: 'glb', csv: 'csv', share: 'share',
  noWatermark: 'noWatermark', template: 'template',
  cloud: 'cloud', cost: 'cost'
};

export const TIERS = {
  trial: {
    id: 'trial', zh: '体验版', en: 'Trial', priceCNY: 0,
    features: ['pdf', 'dxf', 'png', 'json'],
    noteZh: '全功能体验 · 出图带水印', noteEn: 'Full drawing tools with watermark'
  },
  guide: {
    id: 'guide', zh: '导购版', en: 'Guide', priceCNY: 599,
    features: ['pdf', 'dxf', 'png', 'json', 'glb', 'csv', 'share', 'noWatermark'],
    noteZh: '去水印 · 只读分享链接 · 完整导出', noteEn: 'No watermark · read-only share · full export'
  },
  store: {
    id: 'store', zh: '门店版', en: 'Store', priceCNY: 1980,
    features: ['pdf', 'dxf', 'png', 'json', 'glb', 'csv', 'share', 'noWatermark', 'template', 'cloud', 'cost'],
    noteZh: '方案云同步 · 门店报价模板 · 成本与毛利', noteEn: 'Cloud sync · store quote templates · cost & margin'
  }
};

export function normalizeTier(v) {
  return TIERS[v] ? v : 'trial';
}

export function canUse(tier, feature) {
  return TIERS[normalizeTier(tier)].features.includes(feature);
}

export function watermarkText(tier, lang = 'zh') {
  return canUse(tier, FEATURES.noWatermark) ? '' :
    (lang === 'zh' ? 'VanityLab · 体验版出图（含水印）' : 'VanityLab · TRIAL — watermarked preview');
}

export function tierLabel(tier, lang = 'zh') {
  const t = TIERS[normalizeTier(tier)];
  return lang === 'zh' ? t.zh : t.en;
}

export function planCards(lang = 'zh') {
  return ['trial', 'guide', 'store'].map(id => {
    const t = TIERS[id];
    return {
      id,
      name: lang === 'zh' ? t.zh : t.en,
      price: t.priceCNY ? `¥${t.priceCNY}${lang === 'zh' ? '/年' : '/yr'}` : (lang === 'zh' ? '免费' : 'Free'),
      note: lang === 'zh' ? t.noteZh : t.noteEn
    };
  });
}
