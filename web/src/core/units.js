// 公英制与美标木工分数英寸换算引擎（纯函数，零 DOM 依赖）
// 支持三种显示/输入模式：'mm' | 'in' | 'frac'（如 35 7/16"）

const MM_PER_INCH = 25.4;

function gcd(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y) { const t = y; y = x % y; x = t; }
  return x || 1;
}

/**
 * 将毫米格式化为带单位的字符串
 * @param {number} mm
 * @param {'mm'|'in'|'frac'} unit
 * @returns {string}
 */
export function formatDim(mm, unit = 'mm') {
  if (!Number.isFinite(mm)) return '0 mm';
  if (unit === 'mm') return `${Math.round(mm)} mm`;
  const inches = mm / MM_PER_INCH;
  if (unit === 'in') return `${inches.toFixed(2)} in`;
  // 美标木工分数英寸（精确到 1/16"）
  const sign = inches < 0 ? '-' : '';
  const absIn = Math.abs(inches);
  let whole = Math.floor(absIn);
  let sixteenths = Math.round((absIn - whole) * 16);
  if (sixteenths === 16) { whole += 1; sixteenths = 0; }
  if (sixteenths === 0) return `${sign}${whole}"`;
  const g = gcd(sixteenths, 16);
  const num = sixteenths / g, den = 16 / g;
  return whole > 0 ? `${sign}${whole} ${num}/${den}"` : `${sign}${num}/${den}"`;
}

/**
 * 将毫米格式化为表单输入框数值（不含单位后缀）
 */
export function formatInputVal(mm, unit = 'mm') {
  if (!Number.isFinite(mm)) return '0';
  if (unit === 'mm') return String(Math.round(mm));
  if (unit === 'in') return (mm / MM_PER_INCH).toFixed(2);
  return formatDim(mm, 'frac').replace(/"$/, '');
}

/**
 * 解析用户输入的尺寸字符串为毫米（支持 "900"、"900mm"、"35.5in"、"36 1/2"、"36-3/4\"" 等）
 * @param {string|number} raw
 * @param {'mm'|'in'|'frac'} defaultUnit
 * @returns {number|null} 毫米值，无法解析返回 null
 */
export function parseDimInput(raw, defaultUnit = 'mm') {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    return defaultUnit === 'mm' ? Math.round(raw) : Math.round(raw * MM_PER_INCH);
  }
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return null;

  const hasMm = /mm$/.test(s);
  const hasInch = /("|in|inch|inches)$/.test(s);
  const cleaned = s.replace(/(mm|inches|inch|in|")$/g, '').trim();

  // 分数格式："36 1/2"、"36-1/2" 或 "3/4"
  const fracMatch = cleaned.match(/^(-?\d+)\s*[\s-]\s*(\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    const sign = fracMatch[1].startsWith('-') ? -1 : 1;
    const whole = Math.abs(parseInt(fracMatch[1], 10));
    const num = parseInt(fracMatch[2], 10);
    const den = parseInt(fracMatch[3], 10);
    if (!den) return null;
    return Math.round(sign * (whole + num / den) * MM_PER_INCH);
  }
  const pureFrac = cleaned.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (pureFrac) {
    const num = parseInt(pureFrac[1], 10);
    const den = parseInt(pureFrac[2], 10);
    if (!den) return null;
    return Math.round((num / den) * MM_PER_INCH);
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  if (hasMm) return Math.round(num);
  if (hasInch || defaultUnit === 'in' || defaultUnit === 'frac') {
    return Math.round(num * MM_PER_INCH);
  }
  return Math.round(num);
}

/**
 * 按当前单位返回默认步进（毫米）
 */
export function unitStepMm(unit = 'mm') {
  return unit === 'mm' ? 10 : Math.round(MM_PER_INCH / 4); // ~6mm (1/4")
}
