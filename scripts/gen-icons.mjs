// 零依赖生成 512x512 RGBA PNG 品牌主图标（供 GitHub Actions `tauri icon` 派生全平台图标）
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outPath = path.join(root, 'desktop/src-tauri/icons/icon.png');

const W = 512, H = 512;
const raw = Buffer.alloc((W * 4 + 1) * H);

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (lenSq || 1)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function insideRoundedRect(x, y, w, h, r) {
  const cx = Math.max(r, Math.min(w - r, x));
  const cy = Math.max(r, Math.min(h - r, y));
  return Math.hypot(x - cx, y - cy) <= r;
}

for (let y = 0; y < H; y++) {
  const rowStart = y * (W * 4 + 1);
  raw[rowStart] = 0;
  for (let x = 0; x < W; x++) {
    const i = rowStart + 1 + x * 4;
    if (!insideRoundedRect(x, y, W, H, 108)) {
      raw[i] = raw[i + 1] = raw[i + 2] = raw[i + 3] = 0;
      continue;
    }
    const t = (x + y) / (W + H);
    let r = Math.round(15 + (11 - 15) * t);
    let g = Math.round(118 + (79 - 118) * t);
    let b = Math.round(110 + (74 - 110) * t);

    const d1 = distToSegment(x, y, 152, 162, 256, 366);
    const d2 = distToSegment(x, y, 360, 162, 256, 366);
    const dBar = distToSegment(x, y, 146, 134, 366, 134);
    const minD = Math.min(d1, d2);
    if (minD < 29.5 || dBar < 11.5) {
      const aV = minD < 28 ? 1 : Math.max(0, 1 - (minD - 28) / 1.5);
      const aB = dBar < 10 ? 0.65 : Math.max(0, 0.65 * (1 - (dBar - 10) / 1.5));
      const a = Math.max(aV, aB);
      r = Math.round(r * (1 - a) + 255 * a);
      g = Math.round(g * (1 - a) + 255 * a);
      b = Math.round(b * (1 - a) + 255 * a);
    }
    raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = 255;
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0))
]);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, png);
console.log(`Generated ${path.relative(root, outPath)} (${png.length} bytes, ${W}x${H})`);
