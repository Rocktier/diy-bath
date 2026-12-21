// 杂志画册级高定客户提案确认单 & 微信分享长图海报生成器（瑞士极简网格排版）
import { compileBOM, computeQuote, bomPartLabel } from '../core/bom.js';
import { formatDim } from '../core/units.js';
import { OPT_ZH } from '../core/schema.js';
import { templateFooter } from '../core/quote-template.js';

export function openProposalSheet({ shots, projectName, state, pricing, unit, lang, onToast, template = null, watermark = '' }) {
  const esc = s => String(s || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const accent = template?.accent || '#0f766e';
  const wm = esc(watermark);
  const bom = compileBOM(state.modules, lang);
  const quote = computeQuote(state.modules, pricing, bom);
  const v = state.modules.find(m => m.type === 'vanity');
  const studioName = esc(pricing?.studioName || 'VanityLab Studio');
  const studioPhone = esc(pricing?.studioPhone || '');

  const dims = v ? `${formatDim(v.params.width, unit)} × ${formatDim(v.params.depth, unit)} × ${formatDim(v.params.height, unit)}` : '—';
  const mount = v ? (lang === 'zh' ? (OPT_ZH[v.params.mount] || v.params.mount) : v.params.mount) : '—';
  const basin = v ? (v.params.basin === 'none' ? (lang === 'zh' ? '无盆' : 'None') : `${v.params.basinCount || 1}× ${lang === 'zh' ? (OPT_ZH[v.params.basin] || v.params.basin) : v.params.basin}`) : '—';
  const topY = v ? formatDim((v.params.mount === 'wall' ? (v.params.topHeight || 850) : v.params.height) + (v.params.counterThick || 26), unit) : '—';

  const quoteRows = quote.items.map(it =>
    `<tr><td>${esc(lang === 'zh' ? it.name : it.en)}</td><td>${esc(lang === 'zh' ? it.qty : (it.qtyEn || it.qty))}</td><td class="num">${quote.symbol}${it.retail.toLocaleString()}</td></tr>`
  ).join('');

  const bomRows = bom.rows.map(r =>
    `<tr><td>${esc(bomPartLabel(r.part, lang))}</td><td>${esc(r.size)}</td><td class="num">${r.qty}</td><td>${esc(r.edge)}</td></tr>`
  ).join('') || '<tr><td colspan="4">—</td></tr>';

  let notesHtml = (state.notes || []).length
    ? state.notes.map(n => `<li>${esc(n.text)}</li>`).join('')
    : `<li>${lang === 'zh' ? '以现场复尺与水电点位为准。' : 'Final dimensions subject to on-site verification.'}</li>`;
  if (template) notesHtml += `<li>${esc(templateFooter(template.id, lang))}</li>`;

  const html = `<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}"><head><meta charset="utf-8">
<title>${esc(projectName)} · ${lang === 'zh' ? '定制设计提案书' : 'Custom Vanity Proposal'}</title>
<style>
@page{size:A4;margin:12mm}
*{box-sizing:border-box}
body{margin:0 auto;max-width:190mm;font:12px/1.55 -apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;color:#141c1f;background:#fff}
.toolbar{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid #e4e9eb;margin-bottom:18px}
.toolbar .actions{display:flex;gap:8px}
.btn{border:1px solid #0f766e;background:#0f766e;color:#fff;border-radius:8px;padding:7px 14px;font-size:12px;font-weight:600;cursor:pointer}
.btn.sec{background:#fff;color:#0f766e}
.mast{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:14px;border-bottom:2px solid #141c1f;margin-bottom:16px}
.mast .kicker{font-size:10px;letter-spacing:1.8px;text-transform:uppercase;color:#0f766e;font-weight:700}
.mast h1{font-size:24px;margin:4px 0 0;letter-spacing:-0.6px}
.mast .studio{text-align:right;font-size:11px;color:#5d6b70}
.mast .studio b{display:block;font-size:13px;color:#141c1f}
.kpi{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:16px}
.kpi div{background:#f5f7f8;border-radius:8px;padding:8px 10px}
.kpi small{display:block;font-size:10px;color:#647378}
.kpi strong{font-size:13px;font-weight:700}
.kpi .price{background:#0f766e;color:#fff}
.kpi .price small{color:rgba(255,255,255,.78)}
.hero{width:100%;height:84mm;object-fit:contain;background:#f3f6f7;border-radius:10px;border:1px solid #e4e9eb}
.views{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}
figure{margin:0;border:1px solid #e4e9eb;border-radius:8px;padding:6px;background:#fafbfc;text-align:center}
figure img{width:100%;height:42mm;object-fit:contain}
figcaption{font-size:10px;color:#647378;font-weight:600;margin-top:4px;letter-spacing:.3px}
.two-col{display:grid;grid-template-columns:1fr 1.15fr;gap:16px;margin-top:18px}
h2{font-size:12px;letter-spacing:.6px;text-transform:uppercase;color:#0f766e;margin:0 0 8px;padding-bottom:4px;border-bottom:1px solid #e4e9eb}
table{width:100%;border-collapse:collapse;font-size:11px}
th,td{padding:5px 6px;border-bottom:1px solid #edf1f2;text-align:left}
th{color:#647378;font-weight:650;font-size:10px}
.num{text-align:right;font-variant-numeric:tabular-nums}
.total-row td{border-top:2px solid #141c1f;font-weight:750;font-size:12.5px;padding-top:7px}
ul.notes{margin:0;padding-left:16px;font-size:11px;color:#4a575c}
.sign{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:24px;padding-top:14px;border-top:1px solid #d7dfe2}
.sign div{font-size:11px;color:#5d6b70}
.sign span{display:block;height:24px;border-bottom:1px solid #96a4a9;margin-top:4px}
@media print{.toolbar{display:none}body{max-width:none}}
.sheet-wm{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;z-index:5;color:rgba(20,28,31,.10);font-size:46px;font-weight:800;letter-spacing:.18em;transform:rotate(-28deg);white-space:nowrap}
@media print{.sheet-wm{color:rgba(20,28,31,.16)}}
</style><style>
.mast .kicker,h2{color:${accent}}
.kpi .price,.btn{background:${accent};border-color:${accent}}
.mast{border-bottom-color:${accent}}
</style></head><body>
${wm ? `<div class="sheet-wm">${wm}</div>` : ''}
<div class="toolbar">
  <span style="font-size:12px;color:#647378">${lang === 'zh' ? '高定提案书预览（支持高清打印 / 存 PDF / 微信长图）' : 'Client Proposal Preview'}</span>
  <div class="actions">
    <button class="btn sec" onclick="sharePoster()">${lang === 'zh' ? '保存微信分享长图' : 'Download Share Card'}</button>
    <button class="btn" onclick="window.print()">${lang === 'zh' ? '打印 / 存为 PDF' : 'Print / Save PDF'}</button>
  </div>
</div>
<div class="mast">
  <div>
    <div class="kicker">BESPOKE BATHROOM SPECIFICATION</div>
    <h1>${esc(projectName)}</h1>
  </div>
  <div class="studio">
    <b>${studioName}</b>
    ${studioPhone ? `<div>${studioPhone}</div>` : ''}
    <div>${new Date().toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US')}</div>
  </div>
</div>
<div class="kpi">
  <div><small>${lang === 'zh' ? '主柜规格' : 'Vanity Size'}</small><strong>${esc(dims)}</strong></div>
  <div><small>${lang === 'zh' ? '台面总高' : 'Counter Top'}</small><strong>${esc(topY)}</strong></div>
  <div><small>${lang === 'zh' ? '安装方式' : 'Mount'}</small><strong>${esc(mount)}</strong></div>
  <div><small>${lang === 'zh' ? '台盆配置' : 'Basin'}</small><strong>${esc(basin)}</strong></div>
  <div class="price"><small>${lang === 'zh' ? '方案参考总价' : 'Est. Total'}</small><strong>${quote.symbol}${quote.retailTotal.toLocaleString()}</strong></div>
</div>
<img class="hero" src="${shots.persp}" alt="3D Render">
<div class="views">
  <figure><img src="${shots.front}"><figcaption>${lang === 'zh' ? '正视立面图 (正交)' : 'FRONT ELEVATION (ORTHO)'}</figcaption></figure>
  <figure><img src="${shots.side}"><figcaption>${lang === 'zh' ? '侧视剖面图 (正交)' : 'SIDE SECTION (ORTHO)'}</figcaption></figure>
  <figure><img src="${shots.top}"><figcaption>${lang === 'zh' ? '俯视开孔图 (正交)' : 'TOP PLAN (ORTHO)'}</figcaption></figure>
</div>
<div class="two-col">
  <div>
    ${template?.showQuote === false ? '' : `<h2>${lang === 'zh' ? '方案报价明细' : 'Quotation Breakdown'}</h2>
    <table>
      <thead><tr><th>${lang === 'zh' ? '项目' : 'Item'}</th><th>${lang === 'zh' ? '计量' : 'Unit'}</th><th class="num">${lang === 'zh' ? '小计' : 'Amount'}</th></tr></thead>
      <tbody>${quoteRows}
        <tr class="total-row"><td colspan="2">${lang === 'zh' ? '参考总价' : 'Total'}</td><td class="num">${quote.symbol}${quote.retailTotal.toLocaleString()}</td></tr>
      </tbody>
    </table>`}
    ${template?.showNotes === false ? '' : `<h2 style="margin-top:16px">${lang === 'zh' ? '工艺说明与备注' : 'Notes'}</h2>
    <ul class="notes">${notesHtml}</ul>`}
  </div>
  ${template?.showBom === false ? '' : `<div>
    <h2>${lang === 'zh' ? `工厂板件与五金清单 (${bom.totalAreaSqm}㎡ · 封边 ${bom.totalEdgeM}m)` : `Cut List & Hardware (${bom.totalAreaSqm}m²)`}</h2>
    <table>
      <thead><tr><th>${lang === 'zh' ? '部件' : 'Part'}</th><th>${lang === 'zh' ? '规格(mm)' : 'Size'}</th><th class="num">${lang === 'zh' ? '数量' : 'Qty'}</th><th>${lang === 'zh' ? '封边' : 'Edge'}</th></tr></thead>
      <tbody>${bomRows}</tbody>
    </table>
  </div>`}
</div>
<div class="sign">
  <div>${lang === 'zh' ? '客户确认签字' : 'Client Approval'}<span></span></div>
  <div>${lang === 'zh' ? '门店 / 设计师签章' : 'Designer / Studio'}<span></span></div>
  <div>${lang === 'zh' ? '确认日期' : 'Date'}<span></span></div>
</div>
<script>
function sharePoster(){
  const img=new Image();
  img.onload=function(){
    const c=document.createElement('canvas');c.width=900;c.height=1500;
    const x=c.getContext('2d');
    x.fillStyle='#ffffff';x.fillRect(0,0,900,1500);
    x.fillStyle='#0f766e';x.fillRect(0,0,900,10);
    x.fillStyle='#0f766e';x.font='700 18px sans-serif';x.fillText(${JSON.stringify(studioName.toUpperCase())},48,58);
    x.fillStyle='#141c1f';x.font='800 38px sans-serif';x.fillText(${JSON.stringify(projectName)},48,108);
    x.fillStyle='#647378';x.font='20px sans-serif';x.fillText(${JSON.stringify(`${dims}  ·  ${basin}  ·  ${mount}`)},48,144);
    const r=Math.min(804/img.width,680/img.height),w=img.width*r,h=img.height*r;
    x.fillStyle='#f3f6f7';x.fillRect(48,176,804,680);
    x.drawImage(img,48+(804-w)/2,176+(680-h)/2,w,h);
    x.fillStyle='#0f766e';x.fillRect(48,886,804,88);
    x.fillStyle='rgba(255,255,255,0.82)';x.font='18px sans-serif';x.fillText(${JSON.stringify(lang === 'zh' ? '方案参考总价' : 'Estimated Quote')},78,922);
    x.fillStyle='#ffffff';x.font='800 34px sans-serif';x.fillText(${JSON.stringify(`${quote.symbol}${quote.retailTotal.toLocaleString()}`)},78,958);
    x.fillStyle='#141c1f';x.font='700 22px sans-serif';x.fillText(${JSON.stringify(lang === 'zh' ? '主要配置与拆单清单' : 'Key Specifications')},48,1022);
    x.font='18px sans-serif';x.fillStyle='#3c494e';
    const items=${JSON.stringify(quote.items.map(i => `${lang === 'zh' ? i.name : i.en}  (${i.qty})   ${quote.symbol}${i.retail}`))};
    items.slice(0,9).forEach(function(line,idx){x.fillText('·  '+line,48,1064+idx*34);});
    ${wm ? `x.save();x.translate(450,750);x.rotate(-0.42);x.fillStyle='rgba(20,28,31,.12)';x.font='700 40px sans-serif';x.textAlign='center';x.fillText(${JSON.stringify(watermark)},0,0);x.restore();` : ''}
    x.fillStyle='#94a3a8';x.font='16px sans-serif';x.fillText(${JSON.stringify(`${studioName} ${studioPhone} · VanityLab Studio`)},48,1452);
    const a=document.createElement('a');a.download=${JSON.stringify(projectName)}+'-proposal.png';a.href=c.toDataURL('image/png');a.click();
  };
  img.src=document.querySelector('.hero').src;
}
<\/script></body></html>`;

  const w = window.open('', '_blank');
  if (w) {
    w.document.open(); w.document.write(html); w.document.close();
    if (onToast) onToast(lang === 'zh' ? '高定提案单已生成' : 'Proposal sheet ready');
    return;
  }
  let ov = document.getElementById('sheetOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'sheetOverlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#fff;display:flex;flex-direction:column';
    ov.innerHTML = `<div style="display:flex;gap:8px;align-items:center;padding:10px 14px;border-bottom:1px solid #dde4e6;background:#f8fafb">
      <b style="font-size:13px;color:#141c1f">${lang === 'zh' ? '高定客户提案单' : 'Client Proposal'}</b>
      <span style="flex:1"></span>
      <button id="sheetPrint" style="border:1px solid #0f766e;background:#0f766e;color:#fff;border-radius:7px;padding:6px 14px;cursor:pointer;font-size:12px;font-weight:600">${lang === 'zh' ? '打印 / 存 PDF' : 'Print / PDF'}</button>
      <button id="sheetClose" style="border:1px solid #c6d0d4;background:#fff;color:#141c1f;border-radius:7px;padding:6px 14px;cursor:pointer;font-size:12px">${lang === 'zh' ? '关闭' : 'Close'}</button>
    </div><iframe id="sheetFrame" style="flex:1;border:0;width:100%"></iframe>`;
    document.body.appendChild(ov);
    ov.querySelector('#sheetClose').onclick = () => ov.remove();
    ov.querySelector('#sheetPrint').onclick = () => {
      try { ov.querySelector('#sheetFrame').contentWindow.print(); } catch (e) {}
    };
  }
  ov.querySelector('#sheetFrame').srcdoc = html;
  if (onToast) onToast(lang === 'zh' ? '高定提案单已打开（应用内预览）' : 'Proposal opened');
}
