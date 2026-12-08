// Draws the app icon (a white "ground" arrow on the app's green) and writes PNG files to public/.
// Run once with: node scripts/make-icons.mjs
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const GREEN = [0x2f, 0x5d, 0x50];
const WHITE = [0xff, 0xff, 0xff];

function crc32(buffer) {
  let crc = ~0;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(size, rgb) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const rows = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    rows[y * (size * 3 + 1)] = 0;
    rgb.copy(rows, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Shapes are in a 0..1 box: an upward arrow (chevron + stem) over a base line.
function inside(x, y) {
  const stem = Math.abs(x - 0.5) <= 0.05 && y >= 0.3 && y <= 0.7;
  const dist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  };
  const left = dist(x, y, 0.5, 0.3, 0.28, 0.52) <= 0.05;
  const right = dist(x, y, 0.5, 0.3, 0.72, 0.52) <= 0.05;
  const base = Math.abs(y - 0.78) <= 0.04 && x >= 0.26 && x <= 0.74;
  return stem || left || right || base;
}

function render(size) {
  const rgb = Buffer.alloc(size * size * 3);
  const samples = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let covered = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const x = (px + (sx + 0.5) / samples) / size;
          const y = (py + (sy + 0.5) / samples) / size;
          if (inside(x, y)) covered++;
        }
      }
      const mix = covered / (samples * samples);
      for (let c = 0; c < 3; c++) {
        rgb[(py * size + px) * 3 + c] = Math.round(GREEN[c] * (1 - mix) + WHITE[c] * mix);
      }
    }
  }
  return rgb;
}

for (const size of [180, 192, 512]) {
  writeFileSync(
    new URL(`../public/icon-${size}.png`, import.meta.url),
    encodePng(size, render(size)),
  );
  console.log(`wrote public/icon-${size}.png`);
}
