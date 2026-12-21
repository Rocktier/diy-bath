// 门店报价单模板：纯配置 + 纯函数。模板只改变提案单的呈现与开料表显隐，不改报价算法。
export const QUOTE_TEMPLATES = {
  standard: {
    id: 'standard', zh: '高定提案', en: 'Client Proposal',
    accent: '#0f766e', showBom: true, showQuote: true, showNotes: true,
    footerZh: '最终尺寸以现场复尺为准。本方案仅供客户确认。',
    footerEn: 'Final dimensions subject to on-site verification. For client confirmation only.'
  },
  store: {
    id: 'store', zh: '门店报价单', en: 'Store Quotation',
    accent: '#1d4ed8', showBom: false, showQuote: true, showNotes: true,
    footerZh: '报价有效期 30 天，含基础安装；拆单明细见随附 CSV。',
    footerEn: 'Valid 30 days, basic installation included. See CSV for cut list.'
  },
  factory: {
    id: 'factory', zh: '工厂拆单', en: 'Factory Cut List',
    accent: '#b45309', showBom: true, showQuote: false, showNotes: false,
    footerZh: '板件按封边标识加工；五金按规格请购。',
    footerEn: 'Machine panels per edge-band code; purchase hardware per spec.'
  }
};

export function normalizeTemplate(id) {
  return QUOTE_TEMPLATES[id] ? id : 'standard';
}

export function templateFor(id) {
  return QUOTE_TEMPLATES[normalizeTemplate(id)];
}

export function templateOptions(lang = 'zh') {
  return Object.values(QUOTE_TEMPLATES).map(t => ({ id: t.id, name: lang === 'zh' ? t.zh : t.en }));
}

export function templateFooter(id, lang = 'zh') {
  const t = templateFor(id);
  return lang === 'zh' ? t.footerZh : t.footerEn;
}
