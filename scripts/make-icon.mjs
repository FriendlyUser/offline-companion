import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Generates build/icon.png (256x256) with zero dependencies:
// a gradient blob face drawn pixel by pixel, encoded as a PNG by hand.
const SIZE = 256;

const crcTable = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function blend(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

// Gradient stops: purple -> teal
const C1 = [124, 108, 240];
const C2 = [43, 179, 163];
const FACE = [247, 234, 215];
const DARK = [38, 34, 46];
const PINK = [240, 150, 175];

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
let p = 0;
for (let y = 0; y < SIZE; y++) {
  raw[p++] = 0; // filter: none
  for (let x = 0; x < SIZE; x++) {
    const t = (x + y) / (SIZE * 2);
    let col = blend(C1, C2, Math.min(1, Math.max(0, t)));

    // Face: rounded blob-ish circle
    const dx = x - 128;
    const dy = y - 132;
    const dc = Math.sqrt(dx * dx + dy * dy);
    const wobble = 6 * Math.sin(Math.atan2(dy, dx) * 3);
    if (dc < 84 + wobble) col = FACE;

    // Ears for a hint of cat
    const earDist = (ex) => Math.hypot(x - ex, y - 52);
    if (dc >= 84 && (earDist(72) < 26 || earDist(184) < 26)) col = blend(C1, C2, t);

    // Eyes
    if (Math.hypot(x - 100, y - 124) < 10 || Math.hypot(x - 156, y - 124) < 10) col = DARK;
    // Eye highlights
    if (Math.hypot(x - 103, y - 120) < 3 || Math.hypot(x - 159, y - 120) < 3) col = [255, 255, 255];
    // Cheeks
    if (Math.hypot(x - 76, y - 150) < 12 || Math.hypot(x - 180, y - 150) < 12) {
      col = blend(col, PINK, 0.75);
    }
    // Smile: shallow arc
    if (x >= 112 && x <= 144) {
      const my = 150 + Math.round(9 * Math.sin((Math.PI * (x - 112)) / 32));
      if (Math.abs(y - my) <= 2) col = DARK;
    }

    raw[p++] = col[0];
    raw[p++] = col[1];
    raw[p++] = col[2];
    raw[p++] = 255;
  }
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
]);

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'build', 'icon.png');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log('wrote ' + out + ' (' + png.length + ' bytes)');