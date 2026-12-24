// 核心引擎自动化单元测试（node --test web/tests/core.test.js）
import test from 'node:test';
import assert from 'node:assert/strict';

import { formatDim, parseDimInput } from '../src/core/units.js';
import { DEFAULTS, STYLE_COLLECTIONS } from '../src/core/schema.js';
import { cabinetMetrics, mirrorLayout, mirrorWidths, moduleYRange, footprint, collisionIds } from '../src/core/metrics.js';
import { validateModule } from '../src/core/validate.js';
import { compileBOM, computeQuote, buildBomCSV } from '../src/core/bom.js';
import { exportDXF } from '../src/core/dxf.js';
import { sanitizeState } from '../src/core/state.js';
import { canUse, normalizeTier, watermarkText, planCards, FEATURES } from '../src/core/entitlement.js';
import { templateFor, templateOptions, templateFooter } from '../src/core/quote-template.js';
import { detectEdition, isCloudEdition, isOfflineEdition, EDITION_GLOBAL } from '../src/core/edition.js';
import { encodeLicense, verifyLicense, licenseTier, licensePlanLabel, canReceiveUpdate, decodeLicense } from '../src/core/license.js';
import { resolveVCBValue, computeClearances } from '../src/core/vcb.js';

test('公英制与美标分数英寸换算解析', () => {
  assert.equal(formatDim(900, 'mm'), '900 mm');
  assert.equal(formatDim(914.4, 'in'), '36.00 in');
  assert.equal(formatDim(914.4, 'frac'), '36"');
  assert.equal(formatDim(927.1, 'frac'), '36 1/2"');
  assert.equal(parseDimInput('36 1/2', 'frac'), 927);
  assert.equal(parseDimInput('36 1/2"', 'mm'), 927);
  assert.equal(parseDimInput('900mm', 'frac'), 900);
  assert.equal(parseDimInput('3/4"', 'mm'), 19);
});

test('风格库已彻底剥离第三方海外卫浴品牌商标名', () => {
  const forbidden = ['kohler', 'toto', 'roca', 'hansgrohe', 'grohe', 'dornbracht', 'villeroy'];
  const serialized = JSON.stringify(STYLE_COLLECTIONS).toLowerCase();
  for (const brand of forbidden) {
    assert.equal(serialized.includes(brand), false, `不应包含第三方商标名: ${brand}`);
  }
});

test('cabinetMetrics 与 moduleYRange 共享动态 counterThick 与美式前框口径', () => {
  const v = { id: 1, type: 'vanity', params: { ...DEFAULTS.vanity, width: 1000, height: 600, topHeight: 850, counterThick: 40, overhang: 'none', carcassStyle: 'faceFrame' }, pos: { x: 0, z: 0 } };
  const M = cabinetMetrics(v.params);
  assert.equal(M.counterW, 1000);
  assert.equal(M.counterD, 520);
  assert.equal(M.counterThick, 40);
  assert.equal(M.isFaceFrame, true);
  assert.equal(M.faceW, 1000 - 76);

  const yr = moduleYRange(v);
  assert.equal(yr.y1, 250);
  assert.equal(yr.y2, 890); // 850 + 40
});

test('开放格镜柜 BOM 镜门宽与 mirrorLayout 单一口径完全一致', () => {
  const m = { id: 2, type: 'mirror', params: { ...DEFAULTS.mirror, width: 1000, doors: 2, openSide: 'left', openShare: 0.3 }, pos: { x: 0, z: 0 } };
  const ML = mirrorLayout(m.params);
  const expectedWidths = mirrorWidths(m.params, 2, ML.doorW).map(w => Math.round(w));
  const bom = compileBOM([m], 'zh');
  const doorRows = bom.rows.filter(r => r.part === 'Mirror door');
  assert.equal(doorRows.length, 2);
  assert.equal(doorRows[0].size.startsWith(String(expectedWidths[0])), true);
});

test('工厂拆单 BOM 与动态报价计算及 CSV 导出正确', () => {
  const v = { id: 1, type: 'vanity', params: { ...DEFAULTS.vanity, width: 1200, basinCount: 2, faucetCount: 'two', drawerCount: 2 }, pos: { x: 0, z: 0 } };
  const bom = compileBOM([v], 'zh');
  assert.ok(bom.totalAreaSqm > 1.5, '主柜展开面积应大于 1.5㎡');
  assert.ok(bom.totalEdgeM > 5, '封边长度应大于 5m');
  assert.ok(bom.rows.some(r => r.part === 'Side panel'), '必须拆出左右侧板板件');

  const quote = computeQuote([v], { currency: 'CNY', markup: 1.2 }, bom);
  assert.ok(quote.retailTotal > quote.costTotal);
  const csv = buildBomCSV([v], 'zh', { currency: 'CNY' });
  assert.ok(csv.includes('柜体侧板'));
  assert.ok(csv.includes('零售总价'));
});

test('约束校验能检测盆胆过深、包管柱干涉并一键修复消除', () => {
  const v = { id: 1, type: 'vanity', params: { ...DEFAULTS.vanity, width: 900, drawerCount: 2, basinDepth: 260, counterThick: 20 }, pos: { x: 0, z: 0 } };
  const issues = validateModule(v);
  const depthIssue = issues.find(i => i.fix && i.fix.basinDepth !== undefined);
  assert.ok(depthIssue, 'basinDepth=260 应触发避让冲突警告');
  v.params.basinDepth = depthIssue.fix.basinDepth;
  const after = validateModule(v).filter(i => i.fix && i.fix.basinDepth !== undefined);
  assert.equal(after.length, 0, '一键修复后盆胆冲突警告应彻底消除');

  // 包管柱检测
  const pipeIssues = validateModule(
    { id: 3, type: 'vanity', params: { ...DEFAULTS.vanity, width: 1000 }, pos: { x: -500, z: -20 } },
    { wallLeft: true, roomWidth: 2000, pipeCorner: 'left', pipeW: 200, pipeD: 200 }
  );
  assert.ok(pipeIssues.some(i => i.msg.includes('pipe chase')));
});

test('DXF 2D CAD 导出包含标准头部、图层与实体', () => {
  const v = { id: 1, type: 'vanity', params: { ...DEFAULTS.vanity, width: 900 }, pos: { x: 0, z: -30 } };
  const dxf = exportDXF([v], 'TestSuite');
  assert.ok(dxf.includes('AC1009'));
  assert.ok(dxf.includes('OUTLINE'));
  assert.ok(dxf.includes('HOLES'));
  assert.ok(dxf.includes('EOF'));
});

test('旋转 footprint 与 3D 碰撞检测准确', () => {
  const a = { id: 1, type: 'vanity', params: { ...DEFAULTS.vanity, width: 900, depth: 500, rot: 90 }, pos: { x: 0, z: 0 } };
  const b = { id: 2, type: 'mirror', params: { ...DEFAULTS.mirror, bottomHeight: 1100 }, pos: { x: 0, z: 0 } };
  assert.deepEqual(footprint(a), { w: 500, d: 900 });
  assert.equal(collisionIds([a, b]).size, 0, '垂直上下叠放的镜柜与主柜不应误报碰撞');
});

test('SaaS 权益分层：体验版带水印，导购解锁分享，门店解锁云同步与成本', () => {
  assert.equal(normalizeTier('unknown'), 'trial');
  assert.equal(canUse('trial', FEATURES.pdf), true);
  assert.equal(canUse('trial', FEATURES.share), false);
  assert.equal(canUse('guide', FEATURES.share), true);
  assert.equal(canUse('guide', FEATURES.cloud), false);
  assert.equal(canUse('store', FEATURES.cloud), true);
  assert.equal(canUse('store', FEATURES.cost), true);
  assert.ok(watermarkText('trial', 'zh').includes('体验版'));
  assert.equal(watermarkText('store', 'zh'), '');
  const cards = planCards('en');
  assert.deepEqual(cards.map(c => c.id), ['trial', 'guide', 'store']);
  assert.ok(cards[1].price.includes('599'));
});

test('门店报价模板：配置、双语名称与备注由单一数据源驱动', () => {
  assert.equal(templateFor('bogus').id, 'standard');
  assert.equal(templateFor('store').showBom, false);
  assert.equal(templateFor('factory').showQuote, false);
  assert.deepEqual(templateOptions('zh').map(o => o.id), ['standard', 'store', 'factory']);
  assert.ok(templateFooter('store', 'zh').includes('30 天'));
  assert.ok(templateFooter('store', 'en').includes('30 days'));
});

test('发行版识别：默认国内云版，注入后切换海外离线版', () => {
  assert.equal(detectEdition(), 'cn_saas');
  assert.equal(isCloudEdition('cn_saas'), true);
  assert.equal(isOfflineEdition(EDITION_GLOBAL), true);
  globalThis.__VANITYLAB_EDITION__ = EDITION_GLOBAL;
  assert.equal(detectEdition(), EDITION_GLOBAL);
  delete globalThis.__VANITYLAB_EDITION__;
});

test('离线 License：Ed25519 验签、到期与篡改检测', async () => {
  const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const pubB64u = btoa(String.fromCharCode(...pub)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const payload = { tier: 'store', edition: 'global_pro', exp: Date.now() + 86400000 };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const sig = new Uint8Array(await crypto.subtle.sign('Ed25519', kp.privateKey, bytes));
  const license = encodeLicense(payload, sig);

  const ok = await verifyLicense(license, pubB64u);
  assert.equal(ok.ok, true);
  assert.equal(licenseTier(ok.payload), 'store');
  assert.equal(decodeLicense(license).payload.tier, 'store');

  const expired = await verifyLicense(license, pubB64u, Date.now() + 172800000);
  assert.equal(expired.reason, 'expired');

  const bad = encodeLicense(payload, new Uint8Array(sig.length));
  assert.equal((await verifyLicense(bad, pubB64u)).reason, 'bad_signature');
  assert.equal((await verifyLicense(license, '')).reason, 'no_license_or_key');
});

test('sanitizeState 单一入口：共享给设计器与只读分享页', () => {
  let n = 10;
  const doc = sanitizeState({ modules: [{ id: 1, type: 'vanity', params: { width: 99999 }, pos: { x: 0, z: 0 } },
    { id: 2, type: 'nope' }] }, () => n++);
  assert.equal(doc.modules.length, 1);
  assert.equal(doc.modules[0].params.width, 2000, '应按 SCHEMAS 上限收敛');
  assert.equal(doc.pricing.templateId, 'standard');
  assert.equal(doc.room.wallStyle, 'tile');
});

test('买断制 License：永久可用 + updatesUntil 更新期判定（A4）', async () => {
  const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const pubB64u = btoa(String.fromCharCode(...pub)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const now = Date.now();
  const payload = { v: 2, plan: 'pro', edition: 'global_pro', updatesUntil: now - 1000 }; // 更新期已过，但无 exp
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const sig = new Uint8Array(await crypto.subtle.sign('Ed25519', kp.privateKey, bytes));
  const license = encodeLicense(payload, sig);

  const res = await verifyLicense(license, pubB64u, now);
  assert.equal(res.ok, true, '买断版更新期过后仍应永久可用');
  assert.equal(res.updatesActive, false);
  assert.equal(canReceiveUpdate(res.payload, now), false);
  assert.equal(canReceiveUpdate(res.payload, now - 5000), true);
  assert.equal(licenseTier(res.payload), 'store');
  assert.ok(licensePlanLabel(res.payload, 'en').includes('Perpetual'));
});

test('SketchUp VCB 动态数值解析与卷尺净距计算', () => {
  assert.equal(resolveVCBValue('1050', 900, 'mm'), 1050);
  assert.equal(resolveVCBValue('+50', 900, 'mm'), 950);
  assert.equal(resolveVCBValue('-120', 900, 'mm'), 780);
  assert.equal(resolveVCBValue('36 1/2"', 900, 'mm'), 927);
  assert.equal(resolveVCBValue('+1/2"', 900, 'frac'), 913);

  const vanity = { id: 1, type: 'vanity', params: { ...DEFAULTS.vanity, width: 1000, height: 600, topHeight: 850 }, pos: { x: 0, z: 0 } };
  const shelf = { id: 2, type: 'shelf', params: { ...DEFAULTS.shelf, width: 350, height: 1500 }, pos: { x: 755, z: 0 } };
  const mirror = { id: 3, type: 'mirror', params: { ...DEFAULTS.mirror, width: 1000, bottomHeight: 1100 }, pos: { x: 0, z: 0 } };
  const cls = computeClearances(vanity, [vanity, shelf, mirror], { wallLeft: true, wallRight: true, roomWidth: 2200 });
  assert.equal(cls.find(c => c.kind === 'leftWall')?.gap, 600);
  assert.equal(cls.find(c => c.kind === 'rightWall')?.gap, 600);
  assert.equal(cls.find(c => c.kind === 'neighbor')?.gap, 80, '主柜右缘(500)到侧柜左缘(580)净距应为80mm，且忽略正上方镜柜');
});
