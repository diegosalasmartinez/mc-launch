// Writes build/icon.png (1024x1024) from the pixel-art mark in src/shared/brandMark.ts, so the app icon
// and the in-app logo can't drift apart. electron-builder turns it into the .ico / .icns / Linux icons.
// No image library: each 16x16 pixel becomes a 64x64 block in a hand-encoded PNG (zlib is in Node).
//
//   npm run icon
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { BRAND_PALETTE, BRAND_ROWS } from "../src/shared/brandMark.js";

const GRID = 16;
const SCALE = 64;
const SIZE = GRID * SCALE;
const OUT = new URL("../build/icon.png", import.meta.url);

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

// RGBA scanlines, each prefixed with filter type 0
const stride = SIZE * 4 + 1;
const raw = Buffer.alloc(stride * SIZE);
for (let y = 0; y < SIZE; y++) {
  const row = BRAND_ROWS[Math.floor(y / SCALE)] ?? "";
  raw[y * stride] = 0;
  for (let x = 0; x < SIZE; x++) {
    const [r, g, b] = rgb(BRAND_PALETTE[row.charAt(Math.floor(x / SCALE))] ?? "#000000");
    const o = y * stride + 1 + x * 4;
    raw[o] = r;
    raw[o + 1] = g;
    raw[o + 2] = b;
    raw[o + 3] = 255;
  }
}

const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0);
header.writeUInt32BE(SIZE, 4);
header[8] = 8; // bit depth
header[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
writeFileSync(OUT, png);
console.log(`wrote build/icon.png (${SIZE}x${SIZE}, ${png.length} bytes)`);
