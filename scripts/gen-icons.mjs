// 產生 PWA 圖示（純 Node，無第三方依賴）：node scripts/gen-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const TEAL = [15, 118, 110];
const WHITE = [255, 255, 255];

function crc32(buf) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const PULSE = [
  [-0.95, 0.05],
  [-0.4, 0.05],
  [-0.22, -0.35],
  [0.05, 0.5],
  [0.25, -0.1],
  [0.4, 0.05],
  [0.95, 0.05],
];

function sample(size, px, py, maskable) {
  const s = size * (maskable ? 0.21 : 0.29);
  const x = (px - size / 2) / s;
  const y = -(py - (size / 2 + 0.08 * s)) / s;
  // 底色
  let color = TEAL;
  let alpha = 1;
  if (!maskable) {
    const r = size * 0.22;
    const cx = Math.min(Math.max(px, r), size - r);
    const cy = Math.min(Math.max(py, r), size - r);
    if (Math.hypot(px - cx, py - cy) > r) alpha = 0;
  }
  // 心形
  const heart = Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y < 0;
  if (heart) {
    color = WHITE;
    for (let i = 0; i < PULSE.length - 1; i++) {
      const d = distToSeg(x, y, PULSE[i][0], PULSE[i][1], PULSE[i + 1][0], PULSE[i + 1][1]);
      if (d < 0.075) color = TEAL;
    }
  }
  return [color[0], color[1], color[2], alpha];
}

function render(size, maskable) {
  const buf = Buffer.alloc(size * size * 4);
  const SS = 3;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const [cr, cg, cb, ca] = sample(size, x + (sx + 0.5) / SS, y + (sy + 0.5) / SS, maskable);
          r += cr * ca;
          g += cg * ca;
          b += cb * ca;
          a += ca;
        }
      }
      const o = (y * size + x) * 4;
      if (a > 0) {
        buf[o] = Math.round(r / a);
        buf[o + 1] = Math.round(g / a);
        buf[o + 2] = Math.round(b / a);
      }
      buf[o + 3] = Math.round((a / (SS * SS)) * 255);
    }
  }
  return encodePng(size, buf);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/192.png', render(192, false));
writeFileSync('public/icons/512.png', render(512, false));
writeFileSync('public/icons/maskable.png', render(512, true));
console.log('icons generated');
