#!/usr/bin/env node
// Generate a PNG with site-palette gradient blobs + grain.
// Pure Node: zlib + hand-rolled PNG encoder. No deps.
//
// Usage:
//   node scripts/gen-image.mjs --seed=ana --out=/tmp/ana.png [--w=512] [--h=512] [--kind=avatar|photo]
//
// kind=avatar  → 512x512 square, softer
// kind=photo   → 1024x1024 square, more contrast + scanlines

import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ""), true];
  }),
);

const seed = String(args.seed ?? "default");
const kind = String(args.kind ?? "avatar");
const W = Number(args.w ?? (kind === "photo" ? 1024 : 512));
const H = Number(args.h ?? W);
const out = String(args.out ?? `/tmp/${seed}.png`);

// Palette pulled from apps/web/src/app.css (dark + light accents blended for vibrancy).
// Each user picks a deterministic subset based on seed.
const PALETTE = [
  [123,  95, 226], // accent purple (dark)
  [ 91,  42, 134], // accent purple (light)
  [255,  61, 127], // signal pink
  [200,  65,  43], // signal orange
  [233, 228, 218], // ink (warm cream)
  [ 18,  17,  22], // bg-elev (near-black)
  [ 64, 168, 152], // teal complement
  [186, 214,  78], // chartreuse complement
  [ 88, 132, 220], // soft blue complement
];

// --- seeded RNG (mulberry32) ----------------------------------------------
function hashSeed(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(hashSeed(seed));
const rand = () => rng();
const randRange = (lo, hi) => lo + (hi - lo) * rand();
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

// --- compose blobs --------------------------------------------------------
const N_BLOBS = 4 + Math.floor(rand() * 3); // 4–6 blobs
const blobs = [];
const used = new Set();
for (let i = 0; i < N_BLOBS; i++) {
  let idx;
  do { idx = Math.floor(rand() * PALETTE.length); } while (used.has(idx) && used.size < PALETTE.length);
  used.add(idx);
  blobs.push({
    color: PALETTE[idx],
    cx: randRange(-0.2, 1.2) * W,
    cy: randRange(-0.2, 1.2) * H,
    r:  randRange(0.45, 0.95) * Math.max(W, H),
    weight: randRange(0.7, 1.3),
  });
}

const grainAmp = kind === "photo" ? 22 : 14;
const scanline = kind === "photo";

// --- render to RGB buffer -------------------------------------------------
const rgb = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, wsum = 0;
    for (const blob of blobs) {
      const dx = x - blob.cx, dy = y - blob.cy;
      const d2 = dx * dx + dy * dy;
      // soft falloff: gaussian-ish via 1/(1+(d/r)^2)
      const w = blob.weight / (1 + d2 / (blob.r * blob.r));
      r += blob.color[0] * w;
      g += blob.color[1] * w;
      b += blob.color[2] * w;
      wsum += w;
    }
    r /= wsum; g /= wsum; b /= wsum;

    // grain
    const n = (rand() - 0.5) * 2 * grainAmp;
    r += n; g += n; b += n;

    // scanlines for photo posts
    if (scanline && y % 4 === 0) { r *= 0.92; g *= 0.92; b *= 0.92; }

    const i = (y * W + x) * 3;
    rgb[i]     = Math.max(0, Math.min(255, r | 0));
    rgb[i + 1] = Math.max(0, Math.min(255, g | 0));
    rgb[i + 2] = Math.max(0, Math.min(255, b | 0));
  }
}

// --- PNG encoder ----------------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;   // bit depth
ihdr[9] = 2;   // color type RGB
ihdr[10] = 0;  // compression
ihdr[11] = 0;  // filter
ihdr[12] = 0;  // interlace

// add filter byte (0 = none) per scanline
const stride = W * 3;
const raw = Buffer.alloc((stride + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (stride + 1)] = 0;
  rgb.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
}
const idatData = deflateSync(raw, { level: 6 });

const png = Buffer.concat([
  sig,
  chunk("IHDR", ihdr),
  chunk("IDAT", idatData),
  chunk("IEND", Buffer.alloc(0)),
]);

writeFileSync(out, png);
process.stdout.write(out + "\n");
