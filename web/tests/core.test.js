// 核心引擎自动化单元测试（node --test web/tests/core.test.js）
import test from 'node:test';
import assert from 'node:assert/strict';

import { formatDim, parseDimInput } from '../src/core/units.js';
import { DEFAULTS, STYLE_COLLECTIONS } from '../src/core/schema.js';
import { cabinetMetrics, mirrorLayout, mirrorWidths, moduleYRange, footprint, collisionIds } from '../src/core/metrics.js';
import { validateModule } from '../src/core/validate.js';
import { compileBOM, computeQuote, buildBomCSV } from '../src/core/bom.js';
import { exportDXF } from '../src/core/dxf.js';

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
