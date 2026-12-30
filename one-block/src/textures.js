// 🎨 Our own pixel art, drawn with code. 16x16 tiles packed into one atlas texture.
import * as THREE from 'three';
import { BLOCK_LIST } from './data/blocks.js';
import { ITEMS } from './data/items.js';

export const TILE = 16;
const COLS = 32; // v14: 32×32 tiles (room for the Cinderdeep + ice blocks)
const ATLAS = TILE * COLS;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

// ---------- painters: (p) where p.px(x,y,color), p.r() random ----------
function noise(p, pal) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, pick(p.r, pal));
}
function speckle(p, pal, n, size = 1) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(p.r() * (16 - size + 1));
    const y = Math.floor(p.r() * (16 - size + 1));
    const c = pick(p.r, pal);
    for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) p.px(x + a, y + b, c);
  }
}
function ore(p, base, gem) {
  noise(p, base);
  for (let i = 0; i < 5; i++) {
    const cx = 2 + Math.floor(p.r() * 11);
    const cy = 2 + Math.floor(p.r() * 11);
    p.px(cx, cy, gem[0]);
    p.px(cx + 1, cy, gem[1]);
    p.px(cx, cy + 1, gem[1]);
    if (p.r() < 0.6) p.px(cx + 1, cy + 1, gem[2]);
  }
}
function bricks(p, mortar, pal, bw = 8, bh = 4) {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const row = Math.floor(y / bh);
      const off = row % 2 ? bw / 2 : 0;
      const edge = y % bh === bh - 1 || (x + off) % bw === bw - 1;
      p.px(x, y, edge ? mortar : pick(p.r, pal));
    }
}
function planks(p, pal, dark) {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const row = Math.floor(y / 4);
      let c = pick(p.r, pal);
      if (y % 4 === 3) c = dark;
      if ((x + row * 5) % 16 === 0 && y % 4 !== 3) c = dark;
      p.px(x, y, c);
    }
}
function logTop(p, bark, rings) {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      let c = d > 6.5 ? pick(p.r, bark) : rings[Math.floor(d) % 2];
      if (d <= 6.5 && p.r() < 0.08) c = rings[2];
      p.px(x, y, c);
    }
}
function logSide(p, pal, dark) {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      let c = pick(p.r, pal);
      if (x % 4 === 0 && p.r() < 0.7) c = dark;
      p.px(x, y, c);
    }
}
function frame(p, c) {
  for (let i = 0; i < 16; i++) {
    p.px(i, 0, c);
    p.px(i, 15, c);
    p.px(0, i, c);
    p.px(15, i, c);
  }
}

// ---------- 🧰 workstation helpers (v11: per-face station art) ----------
const R = (p, x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) p.px(x, y, c); };
const BOX = (p, x0, y0, w, h, c) => { for (let x = x0; x < x0 + w; x++) { p.px(x, y0, c); p.px(x, y0 + h - 1, c); } for (let y = y0; y < y0 + h; y++) { p.px(x0, y, c); p.px(x0 + w - 1, y, c); } };
const SHADE = (p, x0, y0, w, h, hi, lo) => { for (let x = x0; x < x0 + w; x++) { p.px(x, y0, hi); p.px(x, y0 + h - 1, lo); } for (let y = y0; y < y0 + h; y++) { p.px(x0, y, hi); p.px(x0 + w - 1, y, lo); } };
const WOOD = ['#b48a5a', '#a98052', '#bb9262'], WOOD_D = '#6e5134', WOOD_DD = '#4f3824';
const STEEL = ['#5b616a', '#555b63', '#626872'], STEEL_D = '#363a40', STEEL_L = '#8d949e';
const OLIVE = ['#55633f', '#4f5c3a', '#5b6a44'], OLIVE_D = '#2f3822';
const BRASS = '#e0b04a', BRASS_D = '#a77b2a', COPPER = '#d0723a';
function tableSide(p, top, legs) { // a wooden table side: thick top board, two legs, dark gap under the top
  planks(p, WOOD, WOOD_D);
  R(p, 0, 0, 16, 3, top || '#8a6640'); for (let x = 0; x < 16; x++) p.px(x, 3, WOOD_DD);
  if (legs) { R(p, 0, 4, 2, 12, '#7a5a38'); R(p, 14, 4, 2, 12, '#7a5a38'); }
}
function stoneBricks(p) { bricks(p, '#4c4d50', ['#8b8c8f', '#7e7f82', '#96979a', '#85868a'], 8, 4); }
function metalCorners(p, c = '#9aa1aa', d = '#555b63') { for (const [x, y] of [[0, 0], [13, 0], [0, 13], [13, 13]]) { R(p, x, y, 3, 3, c); p.px(x + 1, y + 1, d); } }

const PAINT_DEEP = (p) => { noise(p, ['#2b2d36', '#30323c', '#262830', '#363846']); for (let y = 2; y < 16; y += 5) for (let x = 0; x < 16; x++) if (p.r() < 0.6) p.px(x, y, '#20222a'); speckle(p, ['#464a5a'], 6); };
const PAINT = {
  // 🏘️ v20 village blocks (our own pixel art)
  rail: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 1; y < 16; y += 4) R(p, 1, y, 14, 2, '#7a5a3a'); for (let y = 0; y < 16; y++) { p.px(3, y, '#9aa0a8'); p.px(12, y, '#9aa0a8'); p.px(4, y, '#6a7078'); p.px(11, y, '#6a7078'); } },
  railCurve: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let a = 0; a < 90; a += 3) { const r1 = 4, r2 = 12, c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); p.px(Math.round(15 - c * r1), Math.round(15 - s * r1), '#9aa0a8'); p.px(Math.round(15 - c * r2), Math.round(15 - s * r2), '#9aa0a8'); if (a % 18 === 0) for (let r = 2; r < 15; r++) p.px(Math.round(15 - c * r), Math.round(15 - s * r), '#7a5a3a'); } },
  boostRail: (p) => { PAINT.rail(p); for (let y = 0; y < 16; y += 2) { p.px(7, y, '#5a3a1a'); p.px(8, y, '#5a3a1a'); } for (let y = 0; y < 16; y++) { p.px(3, y, '#d9b43a'); p.px(12, y, '#d9b43a'); } },
  boostRailOn: (p) => { PAINT.boostRail(p); for (let y = 0; y < 16; y += 2) { p.px(7, y, '#ff4a2a'); p.px(8, y, '#ff7a3a'); } },
  sparkdust: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let i = 0; i < 16; i++) { p.px(i, 7, '#6a1a1a'); p.px(i, 8, '#5a1010'); p.px(7, i, '#6a1a1a'); p.px(8, i, '#5a1010'); } speckle(p, ['#7a2020'], 6); },
  sparkdustOn: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let i = 0; i < 16; i++) { p.px(i, 7, '#ff3a2a'); p.px(i, 8, '#ff7a4a'); p.px(7, i, '#ff3a2a'); p.px(8, i, '#ff7a4a'); } },
  lever: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); R(p, 4, 12, 8, 4, '#6a6c74'); for (let i = 0; i < 9; i++) p.px(9 - Math.floor(i / 2), 11 - i, '#7a5a3a'); },
  leverOn: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); R(p, 4, 12, 8, 4, '#6a6c74'); for (let i = 0; i < 9; i++) p.px(6 + Math.floor(i / 2), 11 - i, '#7a5a3a'); p.px(10, 3, '#ff4a2a'); },
  sparkButton: (p) => { noise(p, ['#7a7c84', '#6e7078', '#848690']); BOX(p, 0, 0, 16, 16, '#4a4c52'); },
  sparkButtonOn: (p) => { noise(p, ['#a05050', '#944848', '#aa5a5a']); BOX(p, 0, 0, 16, 16, '#4a4c52'); },
  pressurePlate: (p) => { noise(p, ['#7a7c84', '#727480', '#828490']); BOX(p, 1, 1, 14, 14, '#5a5c64'); },
  pressurePlateOn: (p) => { noise(p, ['#8a6a6a', '#806060', '#946e6e']); BOX(p, 1, 1, 14, 14, '#ff4a2a'); },
  signalTorch: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 6; y < 16; y++) { p.px(7, y, '#7a5a3a'); p.px(8, y, '#6a4a2a'); } R(p, 6, 3, 4, 3, '#ff3a2a'); p.px(7, 4, '#ffd27a'); },
  sparkLamp: (p) => { noise(p, ['#5a3a2a', '#4e3224', '#644232']); for (let i = 0; i < 16; i += 5) { R(p, i, 0, 1, 16, '#3a2418'); R(p, 0, i, 16, 1, '#3a2418'); } },
  sparkLampOn: (p) => { noise(p, ['#ffd27a', '#ffc94a', '#ffe08a']); for (let i = 0; i < 16; i += 5) { R(p, i, 0, 1, 16, '#c9882a'); R(p, 0, i, 16, 1, '#c9882a'); } },
  carpetRed: (p) => { noise(p, ['#a83232', '#9a2c2c', '#b43a3a']); BOX(p, 0, 0, 16, 16, '#e0c25a'); BOX(p, 2, 2, 12, 12, '#6a1a1a'); },
  flowerPot: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); R(p, 4, 10, 8, 6, '#a0522d'); R(p, 4, 10, 8, 1, '#c26a3a'); for (let y = 4; y < 10; y++) p.px(7, y, '#3f7a3a'); for (const [a, b] of [[6, 3], [8, 3], [7, 2], [7, 4]]) p.px(a, b, '#e86fd0'); p.px(7, 3, '#ffd23a'); },
  emeraldOre: (p) => { PAINT.slate(p); for (let i = 0; i < 4; i++) { const x = 2 + Math.floor(p.r() * 11), y = 2 + Math.floor(p.r() * 11); R(p, x, y, 2, 2, '#2fd66d'); p.px(x, y, '#b8ffd0'); p.px(x + 1, y + 1, '#138a3a'); } },
  pathTop: (p) => { noise(p, ['#9a7a4a', '#8f6f42', '#a4844f', '#86683c']); speckle(p, ['#6e5432', '#b8975e'], 14); },
  pathSide: (p) => { PAINT.loam(p); for (let x = 0; x < 16; x++) for (let y = 0; y < 3; y++) p.px(x, y, pick(p.r, ['#9a7a4a', '#8f6f42', '#a4844f'])); },
  bookshelf: (p) => { planks(p, ['#a8835a', '#9c7a52', '#b38d62'], '#6e5236'); const C = ['#8a2f2f', '#2f5a8a', '#3a7a3a', '#8a6a2a', '#5a3a7a', '#2a6a6a']; for (const y0 of [2, 9]) { R(p, 1, y0, 14, 5, '#3a2a1a'); for (let x = 1; x < 15; x++) { const h = 3 + Math.floor(p.r() * 2), c = pick(p.r, C); for (let y = y0 + 5 - h; y < y0 + 5; y++) p.px(x, y, c); if (p.r() < 0.3) x++; } } },
  lecternTop: (p) => { planks(p, ['#a8835a', '#9c7a52', '#b38d62'], '#6e5236'); R(p, 3, 4, 10, 8, '#efe4c8'); for (let y = 5; y < 11; y += 2) R(p, 4, y, 8, 1, '#8a7a60'); R(p, 7, 4, 2, 8, '#c9b48a'); },
  lecternSide: (p) => { planks(p, ['#a8835a', '#9c7a52', '#b38d62'], '#6e5236'); R(p, 6, 0, 4, 16, '#7a5c3d'); },
  anvilTop: (p) => { noise(p, ['#4a4c52', '#44464c', '#505258']); R(p, 1, 4, 14, 8, '#5c5e66'); speckle(p, ['#6a6c74'], 6); },
  anvilSide: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); R(p, 0, 1, 16, 5, '#4a4c52'); R(p, 5, 6, 6, 5, '#3e4046'); R(p, 2, 11, 12, 4, '#4a4c52'); R(p, 0, 1, 16, 1, '#6a6c74'); },
  // 🌿 v19 Lush Caves (our own pixel art)
  caveMoss: (p) => { noise(p, ['#4f8a34', '#5c9a3c', '#447a2c', '#66a646']); speckle(p, ['#7cbf52', '#3a6a26'], 18); for (let i = 0; i < 4; i++) p.px(Math.floor(p.r() * 16), Math.floor(p.r() * 16), '#9ad466'); },
  glowvine: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (const vx of [5, 10]) for (let y = 0; y < 16; y++) { const x = vx + (Math.floor(y / 4) % 2); p.px(x, y, pick(p.r, ['#3f7a36', '#4a8a3e', '#356a2e'])); if (y % 3 === 1) p.px(x + 1, y, '#5aa048'); } },
  glowvineBerry: (p) => { PAINT.glowvine(p); for (const [x, y] of [[4, 9], [11, 6], [6, 13], [10, 12], [5, 4]]) { p.px(x, y, '#ffd23a'); p.px(x + 1, y, '#ffb81f'); p.px(x, y + 1, '#ffb81f'); p.px(x + 1, y + 1, '#fff08a'); } },
  bloombushTop: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.r() < 0.08 ? null : pick(p.r, ['#4e8f3a', '#5aa046', '#43802f', '#66ac4e'])); },
  bloombushSide: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, (y > 11 && p.r() < 0.35) || p.r() < 0.07 ? null : pick(p.r, ['#4a8836', '#559842', '#3f7a2e'])); for (let x = 6; x < 10; x++) for (let y = 12; y < 16; y++) p.px(x, y, '#6b4a2a'); },
  bloombushFlowerTop: (p) => { PAINT.bloombushTop(p); for (let i = 0; i < 7; i++) { const x = 1 + Math.floor(p.r() * 13), y = 1 + Math.floor(p.r() * 13); p.px(x, y, '#e86fd0'); p.px(x + 1, y, '#f59ae0'); p.px(x, y + 1, '#c94fb4'); p.px(x + 1, y + 1, '#ffd2f4'); } },
  bloombushFlowerSide: (p) => { PAINT.bloombushSide(p); for (let i = 0; i < 5; i++) { const x = 1 + Math.floor(p.r() * 13), y = 1 + Math.floor(p.r() * 9); p.px(x, y, '#e86fd0'); p.px(x + 1, y, '#ffd2f4'); } },
  droopleaf: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); p.px(x, y, d > 7.8 ? null : d > 6.8 ? '#3e7a2a' : pick(p.r, ['#5fae3e', '#6bba48', '#58a238'])); } for (let i = 1; i < 15; i++) p.px(i, 7, '#4b8f30'); for (let i = 3; i < 13; i += 3) { p.px(i, 6, '#4b8f30'); p.px(i, 8, '#4b8f30'); } },
  droopleafStem: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 0; y < 16; y++) { p.px(7, y, '#4f8f36'); p.px(8, y, '#3f7a2c'); } for (const y of [4, 10]) { p.px(6, y, '#5fae3e'); p.px(9, y + 2, '#5fae3e'); } },
  /* 🗻 v41: Glitch Toon Block (bright flat cartoon squares, thick black outlines, a glitchy shifted stripe) + Gravemaw Grave */
  toonGlitch: (p) => { const C = ['#ff4fd8', '#4fe3ff', '#ffe94f', '#7dff6a']; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, C[((x >> 3) + (y >> 3) * 2 + (p.r() < 0.04 ? 1 : 0)) % 4]); for (let i = 0; i < 16; i++) { p.px(i, 0, '#111'); p.px(i, 15, '#111'); p.px(0, i, '#111'); p.px(15, i, '#111'); p.px(i, 7, '#1a1a1a'); p.px(7, i, '#1a1a1a'); } const gy = 3 + Math.floor(p.r() * 9); for (let x = 0; x < 16; x++) { p.px((x + 3) % 16, gy, C[(x >> 2) % 4]); p.px((x + 5) % 16, gy + 1, '#ffffff'); } for (const [x, y] of [[3, 3], [11, 11], [12, 4]]) { p.px(x, y, '#ffffff'); p.px(x + 1, y, '#111'); } },
  graveSide: (p) => { noise(p, ['#7c7f86', '#878a91', '#71747b', '#8f9299']); for (let x = 0; x < 16; x++) { p.px(x, 15, '#4a4d33'); p.px(x, 14, p.r() < 0.5 ? '#5a6a2e' : '#71747b'); } for (let x = 4; x < 12; x++) p.px(x, 2, '#5c5f66'); for (let y = 2; y < 12; y++) { p.px(3, y, '#5c5f66'); p.px(12, y, '#5c5f66'); } for (let x = 3; x < 13; x++) p.px(x, 12, '#5c5f66'); for (const [x, y] of [[6, 5], [9, 5]]) { p.px(x, y, '#2a2c30'); p.px(x, y + 1, '#2a2c30'); } for (let x = 6; x < 10; x++) p.px(x, 8, '#2a2c30'); p.px(7, 9, '#2a2c30'); p.px(8, 9, '#2a2c30'); for (const [x, y] of [[5, 10], [10, 4], [6, 11]]) p.px(x, y, '#5fd08a'); },
  graveTop: (p) => { noise(p, ['#6f7279', '#7c7f86', '#66696f']); for (let i = 0; i < 16; i++) { p.px(i, 0, '#55585e'); p.px(i, 15, '#55585e'); } speckle(p, ['#5a6a2e', '#4f8a3a'], 7); },
  // 🔩 v13: the Reinforcer's metal frame (drawn over any reinforced block)
  reinfFrame: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let i = 0; i < 16; i++) { for (const e of [0, 15]) { p.px(i, e, '#9aa3ad'); p.px(e, i, '#9aa3ad'); } for (const e of [1, 14]) { p.px(i, e, '#5d6670'); p.px(e, i, '#5d6670'); } } for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13], [7, 1], [1, 7], [14, 8], [8, 14]]) p.px(x, y, '#e0e6ec'); },
  // ⛏️ v13 deep layer
  deepstone: (p) => PAINT_DEEP(p),
  armsOre: (p) => { PAINT_DEEP(p); for (let i = 0; i < 5; i++) { const x = 2 + Math.floor(p.r() * 11), y = 2 + Math.floor(p.r() * 11); R(p, x, y, 2, 2, '#8fb8d8'); p.px(x, y, '#d8f0ff'); p.px(x + 1, y + 1, '#4a6a88'); } },
  emberiteOre: (p) => { PAINT_DEEP(p); for (let i = 0; i < 5; i++) { const x = 2 + Math.floor(p.r() * 11), y = 2 + Math.floor(p.r() * 11); R(p, x, y, 2, 2, '#ff7a1f'); p.px(x, y, '#ffe08a'); p.px(x + 1, y + 1, '#c0380c'); } },
  voidshardOre: (p) => { PAINT_DEEP(p); for (let i = 0; i < 4; i++) { const x = 2 + Math.floor(p.r() * 11), y = 2 + Math.floor(p.r() * 11); p.px(x, y, '#c58cff'); p.px(x + 1, y, '#8a4fd0'); p.px(x, y + 1, '#8a4fd0'); p.px(x + 1, y + 1, '#ffffff'); p.px(x - 1, y, '#5a2a90'); } },
  // ---- 🌍 v12 Wild World ----
  water: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, pick(p.r, ['#2f6fb8', '#3478c4', '#2a66ab', '#3b82cc'])); for (let i = 0; i < 6; i++) { const y = Math.floor(p.r() * 16), x = Math.floor(p.r() * 12); R(p, x, y, 4, 1, '#6fa8e0'); } },
  deepRock: (p) => { noise(p, ['#1d1d22', '#26262c', '#16161a', '#303036']); speckle(p, ['#45454d', '#0c0c0e'], 14, 2); },
  snowTop: (p) => { noise(p, ['#f4f8fc', '#eaf1f8', '#ffffff', '#e0e9f2']); speckle(p, ['#cad8e6'], 8); },
  snowSide: (p) => { PAINT.loam(p); for (let x = 0; x < 16; x++) { const h = 3 + Math.floor(p.r() * 3); for (let y = 0; y < h; y++) p.px(x, y, pick(p.r, ['#f4f8fc', '#e3ecf5'])); } },
  tallGrass: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let i = 0; i < 9; i++) { const x = 1 + Math.floor(p.r() * 14), h = 6 + Math.floor(p.r() * 8); for (let y = 16 - h; y < 16; y++) p.px(x + (y < 10 && i % 2 ? 1 : 0), y, pick(p.r, ['#4f8a3a', '#5a9a40', '#467d33', '#62a548'])); } },
  flowerRed: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 8; y < 16; y++) p.px(7, y, '#3f7a3a'); p.px(6, 12, '#4f8a3a'); p.px(8, 11, '#4f8a3a'); for (const [a, b] of [[7, 4], [6, 5], [8, 5], [7, 6], [6, 6], [8, 6], [7, 5]]) p.px(a, b, '#e0402a'); p.px(7, 5, '#ffd23a'); },
  flowerYellow: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 9; y < 16; y++) p.px(8, y, '#3f7a3a'); p.px(9, 12, '#4f8a3a'); R(p, 6, 5, 5, 4, '#ffd23a'); R(p, 7, 6, 3, 2, '#b07a1a'); },
  flowerBlue: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 7; y < 16; y++) p.px(7, y, '#3f7a3a'); for (const [a, b] of [[6, 6], [8, 6], [5, 8], [9, 8], [7, 9]]) { p.px(a, b, '#6aa8ff'); p.px(a, b + 1, '#3f6fd0'); } },
  pineLeaves: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.r() < 0.12 ? null : pick(p.r, ['#1f4a32', '#255638', '#1a3f2a', '#2c603f'])); },
  paleLogTop: (p) => logTop(p, ['#e6e2d6', '#d8d4c8'], ['#d9c49a', '#c8b285', '#a89064']),
  paleLogSide: (p) => { noise(p, ['#e8e4d8', '#dcd8cc', '#f0ece2']); for (let i = 0; i < 9; i++) { const x = Math.floor(p.r() * 14), y = Math.floor(p.r() * 16); R(p, x, y, 2 + Math.floor(p.r() * 2), 1, '#2a2622'); } },
  paleLeaves: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.r() < 0.18 ? null : pick(p.r, ['#7aa848', '#86b452', '#6c9a3e', '#94c060'])); },
  palePlanks: (p) => planks(p, ['#e3cf9a', '#d8c48e', '#ecd9a6'], '#a8935e'),
  duskLogTop: (p) => logTop(p, ['#2a1e14', '#33251a'], ['#6e5034', '#5e432b', '#4a3420']),
  duskLogSide: (p) => logSide(p, ['#33251a', '#2a1e14', '#3c2c1f'], '#1a120c'),
  duskLeaves: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.r() < 0.1 ? null : pick(p.r, ['#163a20', '#1c4526', '#10301a', '#22502c'])); },
  duskPlanks: (p) => planks(p, ['#4a3422', '#43301f', '#523a26'], '#2a1d12'),
  bogLogTop: (p) => logTop(p, ['#4a3a30', '#3f3128'], ['#8a5a4a', '#7a4f40', '#5e3c30']),
  bogLogSide: (p) => { logSide(p, ['#5a4636', '#4e3c2e', '#66503e'], '#33271d'); speckle(p, ['#4f7a3a', '#3f6a2e'], 8); },
  bogLeaves: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.r() < 0.2 ? null : pick(p.r, ['#4e6a2a', '#5a7830', '#445e24', '#667f38'])); },
  bogPlanks: (p) => planks(p, ['#8a5a4a', '#7e5242', '#966252'], '#4e3226'),
  pinePlanks: (p) => planks(p, ['#8a6539', '#7e5c33', '#946d40'], '#553c22'),
  stoneBrick: (p) => bricks(p, '#4f5054', ['#8b8c90', '#828387', '#94959a'], 8, 8),
  barbedWire: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let x = 0; x < 16; x++) { const y = 6 + Math.round(Math.sin(x * 0.8) * 1.5); p.px(x, y, '#9aa1aa'); p.px(x, y + 5, '#8a9199'); } for (const x of [2, 6, 10, 14]) { const y = 6 + Math.round(Math.sin(x * 0.8) * 1.5); p.px(x - 1, y - 1, '#c0c8d0'); p.px(x + 1, y + 1, '#c0c8d0'); p.px(x + 1, y - 1, '#c0c8d0'); p.px(x - 1, y + 1, '#c0c8d0'); } for (let y = 4; y < 16; y++) { p.px(0, y, '#6b4a2f'); p.px(15, y, '#6b4a2f'); } },
  barbedFence: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (const x of [1, 14]) R(p, x, 0, 2, 16, '#5d6670'); for (const y of [3, 8, 13]) for (let x = 1; x < 15; x++) p.px(x, y, '#9aa1aa'); for (const y of [3, 8, 13]) for (const x of [4, 8, 11]) { p.px(x, y - 1, '#d0d8e0'); p.px(x, y + 1, '#d0d8e0'); } },
  barbedFenceTop: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); R(p, 1, 1, 2, 2, '#5d6670'); R(p, 13, 13, 2, 2, '#5d6670'); R(p, 1, 13, 2, 2, '#5d6670'); R(p, 13, 1, 2, 2, '#5d6670'); },
  infTurretTop: (p) => { noise(p, ['#3a3f46', '#33383e']); BOX(p, 0, 0, 16, 16, '#1c1f23'); R(p, 5, 5, 6, 6, '#2a6a8a'); R(p, 7, 7, 2, 2, '#7fe6ff'); },
  infTurretSide: (p) => { noise(p, ['#3a3f46', '#33383e']); BOX(p, 0, 0, 16, 16, '#1c1f23'); R(p, 3, 6, 10, 4, '#2a6a8a'); for (let x = 4; x < 12; x += 2) p.px(x, 7, '#7fe6ff'); p.px(7, 12, '#7fe6ff'); p.px(8, 12, '#7fe6ff'); R(p, 6, 2, 4, 2, '#e8c84a'); },

  // 🪵 Workbench: a crafting grid on top, saw + hammer hanging on the side, a vise on the front
  benchTop: (p) => { planks(p, WOOD, WOOD_D); BOX(p, 0, 0, 16, 16, WOOD_DD); R(p, 2, 2, 12, 12, '#8c6a45'); for (let i = 2; i < 14; i++) { p.px(i, 6, WOOD_DD); p.px(i, 10, WOOD_DD); p.px(6, i, WOOD_DD); p.px(10, i, WOOD_DD); } BOX(p, 2, 2, 12, 12, WOOD_DD); p.px(4, 4, '#c9a06a'); p.px(12, 12, '#c9a06a'); p.px(8, 8, '#c9a06a'); },
  benchSide: (p) => { tableSide(p, null, true); R(p, 4, 6, 6, 3, '#c7ccd3'); for (let x = 4; x < 10; x += 2) p.px(x, 9, '#9aa0a8'); R(p, 10, 6, 2, 3, '#6b4a2f'); /* saw */ R(p, 11, 5, 1, 6, '#6b4a2f'); R(p, 10, 11, 3, 2, '#9aa0a8'); /* hammer */ },
  benchFront: (p) => { tableSide(p, null, true); R(p, 5, 5, 6, 4, STEEL[0]); SHADE(p, 5, 5, 6, 4, STEEL_L, STEEL_D); R(p, 7, 9, 2, 3, STEEL_D); R(p, 4, 11, 8, 1, '#b8bec6'); p.px(4, 11, '#e04a3a'); p.px(11, 11, '#e04a3a'); R(p, 3, 13, 10, 2, WOOD_D); p.px(8, 13, BRASS); },
  benchBottom: (p) => planks(p, WOOD, WOOD_D),
  // 🔥 Kiln: stone bricks, a chimney hole on top, an arched mouth on the front (it glows when smelting)
  kilnTop: (p) => { stoneBricks(p); R(p, 5, 5, 6, 6, '#2a2a2c'); BOX(p, 4, 4, 8, 8, '#5f6064'); R(p, 6, 6, 4, 4, '#141416'); p.px(7, 8, '#5a3a2a'); p.px(8, 7, '#6a4630'); },
  kilnSide: (p) => { stoneBricks(p); R(p, 0, 0, 16, 2, '#6c6d70'); for (let x = 0; x < 16; x++) p.px(x, 2, '#4c4d50'); },
  kilnFront: (p) => { stoneBricks(p); R(p, 0, 0, 16, 2, '#6c6d70'); R(p, 4, 7, 8, 8, '#151517'); R(p, 5, 6, 6, 1, '#151517'); for (let x = 4; x < 12; x += 2) p.px(x, 13, '#3a3a3c'); R(p, 5, 14, 6, 1, '#5a5a5c'); p.px(6, 13, '#7a7a7a'); BOX(p, 3, 5, 10, 11, '#5f6064'); },
  kilnFrontLit: (p) => { stoneBricks(p); R(p, 0, 0, 16, 2, '#6c6d70'); R(p, 4, 7, 8, 8, '#7a1e08'); R(p, 5, 6, 6, 1, '#7a1e08'); for (let y = 8; y < 15; y++) for (let x = 4; x < 12; x++) { const h = (y - 8) / 6 + (p.r() - 0.5) * 0.5; p.px(x, y, h > 0.75 ? '#fff1a0' : h > 0.45 ? '#ffb347' : h > 0.2 ? '#ff7a1f' : '#c8380c'); } for (let x = 4; x < 12; x += 2) p.px(x, 14, '#2a1a10'); BOX(p, 3, 5, 10, 11, '#9a6a4a'); p.px(3, 4, '#c98a5a'); p.px(12, 4, '#c98a5a'); },
  // 🔫 Gun Smith Table: steel top with a pistol outline, steel-banded drawers, a vise holding a barrel on the front
  gunsmithTop: (p) => { noise(p, STEEL); BOX(p, 0, 0, 16, 16, STEEL_D); for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) p.px(x, y, STEEL_L); R(p, 3, 5, 10, 2, '#22252a'); R(p, 12, 5, 1, 1, '#3b4046'); R(p, 4, 7, 3, 5, '#2e2a26'); R(p, 4, 7, 3, 1, '#22252a'); R(p, 7, 7, 1, 2, '#22252a'); R(p, 7, 9, 2, 1, '#22252a'); p.px(5, 9, '#6b5a48'); p.px(5, 10, '#6b5a48'); R(p, 10, 10, 3, 1, BRASS); R(p, 10, 12, 3, 1, BRASS); },
  gunsmithSide: (p) => { planks(p, ['#6b5a48', '#5e4f3f', '#73614d'], '#3e3328'); R(p, 0, 0, 16, 3, STEEL[0]); for (let x = 0; x < 16; x++) { p.px(x, 0, STEEL_L); p.px(x, 3, STEEL_D); } BOX(p, 2, 5, 12, 4, '#2e2620'); BOX(p, 2, 10, 12, 4, '#2e2620'); R(p, 7, 6, 2, 1, STEEL_L); R(p, 7, 11, 2, 1, STEEL_L); },
  gunsmithFront: (p) => { planks(p, ['#6b5a48', '#5e4f3f', '#73614d'], '#3e3328'); R(p, 0, 0, 16, 3, STEEL[0]); for (let x = 0; x < 16; x++) { p.px(x, 0, STEEL_L); p.px(x, 3, STEEL_D); } R(p, 3, 4, 5, 5, STEEL[1]); SHADE(p, 3, 4, 5, 5, STEEL_L, STEEL_D); R(p, 1, 6, 14, 1, '#2a2d31'); p.px(14, 6, '#111'); R(p, 5, 9, 1, 3, STEEL_D); R(p, 3, 12, 5, 1, STEEL_L); R(p, 10, 8, 4, 1, '#9aa0a8'); R(p, 10, 8, 1, 4, '#9aa0a8'); R(p, 13, 8, 1, 2, '#9aa0a8'); /* wrench */ },
  // 🧰 Ammo Table: olive metal, rows of brass rounds on top, a reloading press on the front
  ammoTop: (p) => { noise(p, OLIVE); BOX(p, 0, 0, 16, 16, OLIVE_D); for (const bx of [3, 6, 9, 12]) for (const by of [3, 7, 11]) { p.px(bx, by, BRASS); p.px(bx + 1, by, BRASS_D); p.px(bx, by + 1, BRASS_D); p.px(bx + 1, by + 1, '#7a5a1e'); } },
  ammoSide: (p) => { noise(p, OLIVE); BOX(p, 0, 0, 16, 16, OLIVE_D); R(p, 0, 0, 16, 2, '#3f4a2e'); R(p, 2, 6, 12, 5, '#e8c84a'); R(p, 3, 7, 10, 3, OLIVE_D); for (const x of [4, 7, 10]) { p.px(x, 8, BRASS); p.px(x + 1, 8, COPPER); } },
  ammoFront: (p) => { noise(p, OLIVE); BOX(p, 0, 0, 16, 16, OLIVE_D); R(p, 0, 0, 16, 2, '#3f4a2e'); R(p, 3, 4, 2, 9, STEEL_D); R(p, 3, 4, 7, 2, STEEL_D); R(p, 9, 3, 4, 1, '#c03a2a'); R(p, 12, 2, 2, 2, '#e05040'); R(p, 7, 8, 3, 1, STEEL_L); R(p, 8, 9, 1, 3, BRASS); p.px(8, 8, COPPER); R(p, 2, 13, 12, 1, STEEL[0]); for (const x of [11, 13]) { R(p, x, 10, 1, 3, BRASS); p.px(x, 9, COPPER); } },
  // 🔧 Attachment Table: grey work mat with a scope + laser on top, a pegboard of attachments on the front
  attTop: (p) => { noise(p, ['#4d6070', '#475a69', '#526677']); BOX(p, 0, 0, 16, 16, '#2c3640'); for (let i = 2; i < 15; i += 4) for (let j = 1; j < 15; j++) { p.px(i, j, '#43535f'); p.px(j, i, '#43535f'); } R(p, 3, 5, 9, 2, '#1c1f24'); R(p, 2, 4, 2, 4, '#262a30'); R(p, 11, 4, 2, 4, '#262a30'); p.px(2, 5, '#7fd7ff'); p.px(12, 5, '#7fd7ff'); R(p, 6, 4, 2, 1, '#262a30'); R(p, 9, 10, 4, 3, '#30353c'); p.px(12, 11, '#ff3a3a'); p.px(4, 11, '#ff3a3a'); },
  attSide: (p) => { tableSide(p, '#5b6873', true); BOX(p, 4, 7, 8, 4, WOOD_DD); R(p, 7, 8, 2, 1, STEEL_L); },
  attFront: (p) => { tableSide(p, '#5b6873', false); R(p, 1, 5, 14, 10, '#c7a57a'); for (let y = 6; y < 15; y += 2) for (let x = 2; x < 15; x += 2) p.px(x, y, '#8a6a45'); R(p, 2, 7, 5, 2, '#1c1f24'); p.px(2, 7, '#7fd7ff'); R(p, 3, 6, 1, 1, '#1c1f24'); R(p, 9, 6, 5, 2, '#2a2d31'); R(p, 9, 10, 3, 3, '#30353c'); p.px(10, 11, '#ff3a3a'); R(p, 3, 11, 4, 2, '#4a4f56'); },
  // 🛡️ Defence Bench: steel with a circuit board on top, hazard stripes on the sides, a control panel on the front
  defBenchTop: (p) => { noise(p, STEEL); BOX(p, 0, 0, 16, 16, STEEL_D); R(p, 3, 3, 10, 10, '#1f5a34'); BOX(p, 3, 3, 10, 10, '#174a2a'); for (const [x, y, w] of [[4, 5, 6], [6, 8, 6], [4, 11, 4]]) R(p, x, y, w, 1, BRASS); R(p, 9, 5, 1, 4, BRASS); R(p, 7, 9, 3, 2, '#111'); p.px(5, 7, '#ff3030'); p.px(11, 10, '#3aa0ff'); R(p, 0, 7, 3, 1, '#ff3030'); R(p, 13, 9, 3, 1, '#3aa0ff'); },
  defBenchSide: (p) => { noise(p, STEEL); BOX(p, 0, 0, 16, 16, STEEL_D); for (let y = 10; y < 15; y++) for (let x = 1; x < 15; x++) p.px(x, y, ((x + y) >> 1) % 2 ? '#1c1c1c' : '#f2c230'); R(p, 3, 3, 10, 4, STEEL[2]); SHADE(p, 3, 3, 10, 4, STEEL_L, STEEL_D); },
  defBenchFront: (p) => { noise(p, STEEL); BOX(p, 0, 0, 16, 16, STEEL_D); R(p, 2, 2, 8, 6, '#0d1a12'); for (let x = 3; x < 9; x++) p.px(x, 3 + (x % 3), '#3aff7a'); BOX(p, 1, 1, 10, 8, STEEL_L); for (const [i, c] of [[0, '#ff3030'], [1, '#ffd23a'], [2, '#3aff7a']]) { p.px(12, 2 + i * 2, c); p.px(13, 2 + i * 2, c); } for (let y = 11; y < 15; y++) for (let x = 1; x < 15; x++) p.px(x, y, ((x + y) >> 1) % 2 ? '#1c1c1c' : '#f2c230'); R(p, 3, 9, 2, 1, '#c03030'); R(p, 7, 9, 2, 1, '#3060c0'); },
  // 📦 Loot Crate: banded wooden crate with metal corners and a golden lock + emerald stamp
  crateTop: (p) => { planks(p, ['#9c6b3c', '#a77445', '#915f33'], '#5c3a1c'); BOX(p, 0, 0, 16, 16, '#3b2612'); for (let i = 1; i < 15; i++) { p.px(i, i, '#6e4524'); p.px(i, i + 1 > 14 ? i : i + 1, '#6e4524'); } metalCorners(p); },
  crateSide: (p) => { planks(p, ['#9c6b3c', '#a77445', '#915f33'], '#5c3a1c'); BOX(p, 0, 0, 16, 16, '#3b2612'); for (let i = 1; i < 15; i++) { p.px(i, 15 - i, '#6e4524'); p.px(i, 14 - i < 1 ? 1 : 14 - i, '#6e4524'); } metalCorners(p); },
  crateFront: (p) => { planks(p, ['#9c6b3c', '#a77445', '#915f33'], '#5c3a1c'); BOX(p, 0, 0, 16, 16, '#3b2612'); metalCorners(p); R(p, 0, 7, 16, 2, '#8a8f96'); R(p, 6, 5, 4, 5, '#e8b83a'); SHADE(p, 6, 5, 4, 5, '#fff0a0', '#9a6a1a'); p.px(7, 7, '#3b2612'); p.px(8, 7, '#3b2612'); p.px(7, 8, '#3b2612'); R(p, 6, 11, 4, 3, '#3cc070'); p.px(7, 12, '#9fffc0'); },
  // 🎖️ Ammo Box: olive steel can with a carry handle, a latch and a yellow stencil band
  ammoBoxTop: (p) => { noise(p, OLIVE); BOX(p, 0, 0, 16, 16, OLIVE_D); R(p, 1, 1, 14, 1, '#6a7a50'); R(p, 4, 6, 8, 1, '#1c1c1c'); R(p, 4, 7, 1, 2, '#1c1c1c'); R(p, 11, 7, 1, 2, '#1c1c1c'); R(p, 5, 7, 6, 1, '#2a2a2a'); R(p, 6, 11, 4, 2, '#8a939e'); },
  ammoBoxSide: (p) => { noise(p, OLIVE); BOX(p, 0, 0, 16, 16, OLIVE_D); R(p, 0, 2, 16, 1, '#3f4a2e'); R(p, 1, 6, 14, 4, '#e8c84a'); for (const x of [3, 6, 9, 12]) { R(p, x, 7, 1, 2, BRASS_D); p.px(x, 6, COPPER); } },
  ammoBoxFront: (p) => { noise(p, OLIVE); BOX(p, 0, 0, 16, 16, OLIVE_D); R(p, 0, 2, 16, 1, '#3f4a2e'); R(p, 6, 3, 4, 4, '#8a939e'); SHADE(p, 6, 3, 4, 4, '#c0c8d0', '#4a5058'); R(p, 1, 9, 14, 3, '#e8c84a'); for (let x = 2; x < 14; x += 3) R(p, x, 10, 2, 1, '#2f3822'); },

  turfTop: (p) => { noise(p, ['#4f8a3a', '#5a9a40', '#467d33', '#62a548', '#3f7230']); speckle(p, ['#7bbf55', '#2f5d26'], 10); },
  turfSide: (p) => {
    noise(p, ['#7a5536', '#6b4a2f', '#835c3b', '#5f4129']);
    for (let x = 0; x < 16; x++) {
      const h = 3 + Math.floor(p.r() * 3);
      for (let y = 0; y < h; y++) p.px(x, y, pick(p.r, ['#4f8a3a', '#5a9a40', '#467d33']));
    }
  },
  loam: (p) => { noise(p, ['#7a5536', '#6b4a2f', '#835c3b', '#5f4129']); speckle(p, ['#9a7550', '#4b331f'], 12); },
  cobble: (p) => {
    noise(p, ['#7d8186', '#6e7277', '#888c91']);
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(p.r() * 13), y = Math.floor(p.r() * 13);
      for (let a = 0; a < 4; a++) { p.px(x + a, y, '#55595e'); p.px(x, y + a, '#55595e'); p.px(x + a, y + 3, '#9a9ea3'); }
    }
  },
  slate: (p) => { noise(p, ['#5e646b', '#575d63', '#646a71', '#6b7178']); for (let y = 3; y < 16; y += 5) for (let x = 0; x < 16; x++) if (p.r() < 0.6) p.px(x, y, '#4b5056'); },
  gravel: (p) => { noise(p, ['#8a8580', '#77726e', '#99948e', '#6b6763']); speckle(p, ['#5a5653', '#aaa59f'], 18, 2); },
  sootOre: (p) => ore(p, ['#5e646b', '#575d63', '#646a71'], ['#18181c', '#2b2b30', '#3d3d44']),
  rustOre: (p) => ore(p, ['#5e646b', '#575d63', '#646a71'], ['#e0a070', '#b5714b', '#8a4f30']),
  copperOre: (p) => ore(p, ['#5e646b', '#575d63', '#646a71'], ['#f0a36a', '#d9824a', '#3fae8a']),
  goldOre: (p) => ore(p, ['#5e646b', '#575d63', '#646a71'], ['#fff2a0', '#f2c94c', '#b8860b']),
  sapling: (p) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null);
    for (let y = 9; y < 16; y++) { p.px(7, y, '#6b4a2f'); p.px(8, y, '#5a3d26'); }
    const g = ['#3f7a3a', '#4f8a3a', '#2f5a3c', '#62a548'];
    for (const [x, y, r] of [[8, 6, 3], [5, 8, 2], [11, 8, 2], [8, 3, 2]]) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r + 1) p.px(x + a, y + b, g[(x + y + a * 3 + b) & 3]);
  },
  glimmerOre: (p) => ore(p, ['#5e646b', '#575d63', '#646a71'], ['#fff2a0', '#ffd54a', '#d4a020']),
  gunmetalOre: (p) => ore(p, ['#3d4248', '#363a40', '#44494f'], ['#9fb1c2', '#6f8091', '#4b5a68']),
  driftLogTop: (p) => logTop(p, ['#6f5a46', '#5e4b3a'], ['#c9ab83', '#b89870', '#8f7356']),
  driftLogSide: (p) => logSide(p, ['#8a735c', '#7c6651', '#957e66'], '#5e4b3a'),
  driftPlanks: (p) => planks(p, ['#b38d62', '#a8835a', '#bd976b'], '#7a5c3d'),
  pineLogTop: (p) => logTop(p, ['#3e2c1e', '#4a3423'], ['#c79a62', '#b0864f', '#8a6539']),
  pineLogSide: (p) => logSide(p, ['#4a3423', '#3e2c1e', '#553c28'], '#2c1f15'),
  gloomleaf: (p) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.r() < 0.18 ? null : pick(p.r, ['#2f5a3c', '#376845', '#284d33', '#40744d']));
    speckle(p, ['#7b3fd1'], 3);
  },
  duneSand: (p) => { noise(p, ['#dcc58f', '#d2b981', '#e4cf9c', '#c9ae74']); speckle(p, ['#b89c63', '#efe0b6'], 12); },
  sandstoneTop: (p) => { noise(p, ['#d8bd85', '#cfb37a', '#e0c792']); frame(p, '#b89a62'); },
  sandstoneSide: (p) => { noise(p, ['#d8bd85', '#cfb37a', '#e0c792']); for (const y of [4, 10]) for (let x = 0; x < 16; x++) p.px(x, y, '#b89a62'); },
  clay: (p) => { noise(p, ['#9aa3ad', '#929ba5', '#a3acb6']); speckle(p, ['#7f8892'], 8); },
  cactusTop: (p) => { noise(p, ['#4c8a3f', '#447f38']); frame(p, '#2f5f27'); p.px(7, 7, '#e8d27a'); p.px(8, 8, '#e8d27a'); },
  cactusSide: (p) => { noise(p, ['#4c8a3f', '#447f38', '#55963f']); for (let y = 1; y < 16; y += 3) for (const x of [2, 7, 12]) p.px(x, y, '#e8e0b0'); for (let y = 0; y < 16; y++) { p.px(0, y, '#2f5f27'); p.px(15, y, '#2f5f27'); } },
  pumpkinTop: (p) => { noise(p, ['#d9771f', '#c96a18', '#e08328']); for (let y = 0; y < 16; y++) for (const x of [3, 8, 12]) p.px(x, y, '#a65412'); p.px(7, 7, '#4a6b2a'); p.px(8, 7, '#4a6b2a'); p.px(7, 8, '#4a6b2a'); },
  pumpkinFace: (p) => {
    noise(p, ['#d9771f', '#c96a18', '#e08328']);
    for (let y = 0; y < 16; y++) for (const x of [3, 12]) p.px(x, y, '#a65412');
    const glow = '#ffe066', dark = '#3a1d05';
    for (const [x, y] of [[4, 5], [5, 5], [5, 4], [10, 5], [11, 5], [10, 4]]) p.px(x, y, glow);
    for (let x = 4; x < 12; x++) p.px(x, 10, glow);
    for (const x of [5, 7, 9, 11]) p.px(x, 11, glow);
    for (const x of [4, 6, 8, 10]) p.px(x, 9, dark);
  },
  frostpack: (p) => { noise(p, ['#eef4fa', '#e3ecf5', '#f7fbff', '#d8e4ef']); speckle(p, ['#c4d4e4'], 10); },
  // 🏘️ v18 structures
  mossyCobble: (p) => { PAINT.cobble(p); for (let i = 0; i < 26; i++) { const x = Math.floor(p.r() * 16), y = Math.floor(p.r() * 16); p.px(x, y, pick(p.r, ['#4f7a3a', '#5e8a44', '#3e6a30'])); if (p.r() < 0.5) p.px(x + 1, y, '#4f7a3a'); } },
  monsterSpawner: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); BOX(p, 0, 0, 16, 16, '#24242a'); for (let i = 3; i < 16; i += 4) { R(p, i, 0, 1, 16, '#34343c'); R(p, 0, i, 16, 1, '#34343c'); } R(p, 6, 6, 4, 4, '#7a2a3a'); p.px(7, 7, '#ff5a6a'); },
  rail: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 1; y < 16; y += 4) R(p, 1, y, 14, 2, '#6b4a2f'); R(p, 3, 0, 2, 16, '#9aa0a8'); R(p, 11, 0, 2, 16, '#9aa0a8'); },
  // 🔥 v14b The Cinderdeep
  obsidite: (p) => { noise(p, ['#1a1024', '#140c1c', '#22142e', '#0f0a16']); for (let i = 0; i < 7; i++) { const x = Math.floor(p.r() * 14), y = Math.floor(p.r() * 14); p.px(x, y, '#5a3a86'); p.px(x + 1, y, '#3a2458'); } },
  cinderPortal: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = Math.sin((x + y * 0.6) * 0.9) + Math.cos((y - x * 0.5) * 0.8); p.px(x, y, a > 0.9 ? '#ffd27a' : a > 0.1 ? '#ff7a2a' : a > -0.7 ? '#c2361a' : '#7a1a3a'); } },
  cinderRock: (p) => { noise(p, ['#5a2a22', '#4e231d', '#64302a', '#45201b']); speckle(p, ['#7a3a2e', '#3a1814'], 10); },
  basaltTop: (p) => { noise(p, ['#3e3c42', '#36343a', '#46444a']); BOX(p, 1, 1, 14, 14, '#2a282e'); BOX(p, 4, 4, 8, 8, '#4e4c54'); },
  basaltSide: (p) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) p.px(x, y, x % 4 === 0 ? '#2a282e' : pick(p.r, ['#3e3c42', '#36343a', '#46444a'])); },
  gloomsand: (p) => { noise(p, ['#4a3a30', '#42332a', '#523f34', '#3a2d25']); for (let i = 0; i < 4; i++) { const x = 2 + Math.floor(p.r() * 11), y = 2 + Math.floor(p.r() * 11); p.px(x, y, '#20160f'); p.px(x + 1, y, '#20160f'); p.px(x, y + 1, '#20160f'); p.px(x + 1, y + 1, '#2a1e16'); } },
  lava: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = Math.sin(x * 0.7 + Math.sin(y * 0.5) * 2) + Math.cos(y * 0.6 + x * 0.2); p.px(x, y, a > 1.1 ? '#ffe27a' : a > 0.3 ? '#ffa02a' : a > -0.5 ? '#f05a12' : '#c2300c'); } },
  emberStemTop: (p) => { noise(p, ['#6a1e1e', '#5e1a1a']); BOX(p, 2, 2, 12, 12, '#9a3a22'); BOX(p, 5, 5, 6, 6, '#c2562a'); },
  emberStem: (p) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) p.px(x, y, (x + Math.floor(y / 3)) % 5 === 0 ? '#ff7a2a' : pick(p.r, ['#6a1e1e', '#5e1a1a', '#782424'])); },
  emberCap: (p) => { noise(p, ['#c2261a', '#b01f16', '#d4321f']); speckle(p, ['#ffb060', '#ffe08a'], 9, 2); },
  gloamStemTop: (p) => { noise(p, ['#1e3a4a', '#1a3242']); BOX(p, 2, 2, 12, 12, '#2a5a6a'); BOX(p, 5, 5, 6, 6, '#3aa8b0'); },
  gloamStem: (p) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) p.px(x, y, (x + Math.floor(y / 3)) % 5 === 0 ? '#4ae0d0' : pick(p.r, ['#1e3a4a', '#1a3242', '#244452'])); },
  gloamCap: (p) => { noise(p, ['#1a8a8a', '#167a7c', '#20a0a0']); speckle(p, ['#a0fff0', '#e0fffa'], 9, 2); },
  gleamrock: (p) => { noise(p, ['#e8c060', '#f0d070', '#d8a848']); for (let i = 0; i < 6; i++) { const x = Math.floor(p.r() * 14), y = Math.floor(p.r() * 14); R(p, x, y, 2, 2, '#fff4c0'); } speckle(p, ['#b07a28'], 8); },
  cindershardOre: (p) => { noise(p, ['#5a2a22', '#4e231d', '#64302a']); for (let i = 0; i < 5; i++) { const x = 2 + Math.floor(p.r() * 11), y = 2 + Math.floor(p.r() * 11); R(p, x, y, 2, 2, '#ff5a3a'); p.px(x, y, '#ffd0a0'); p.px(x + 1, y + 1, '#a02a1a'); } },
  duskforgeOreTop: (p) => { noise(p, ['#3a2a30', '#32242a', '#42303a']); BOX(p, 3, 3, 10, 10, '#6a4a5a'); speckle(p, ['#c08aa8'], 4); },
  duskforgeOre: (p) => { noise(p, ['#3a2a30', '#32242a', '#42303a']); for (let y = 0; y < 16; y += 3) for (let x = 0; x < 16; x++) if (p.r() < 0.5) p.px(x, y, '#5a3e4c'); speckle(p, ['#e0a8c8', '#8a5a74'], 7, 2); },
  cinderBrick: (p) => bricks(p, '#1a0e10', ['#3a1a1c', '#321618', '#42201f']),
  cinderSpawner: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); BOX(p, 0, 0, 16, 16, '#2a2a30'); for (let i = 3; i < 16; i += 4) { R(p, i, 0, 1, 16, '#3a3a42'); R(p, 0, i, 16, 1, '#3a3a42'); } R(p, 6, 6, 4, 4, '#ff7a2a'); p.px(7, 7, '#ffe08a'); },
  cinderChestTop: (p) => { planks(p, ['#3a1a1c', '#42201f', '#321618'], '#1a0e10'); BOX(p, 0, 0, 16, 16, '#120808'); metalCorners(p); },
  cinderChestSide: (p) => { planks(p, ['#3a1a1c', '#42201f', '#321618'], '#1a0e10'); BOX(p, 0, 0, 16, 16, '#120808'); metalCorners(p); R(p, 0, 6, 16, 1, '#c2562a'); },
  cinderChestFront: (p) => { planks(p, ['#3a1a1c', '#42201f', '#321618'], '#1a0e10'); BOX(p, 0, 0, 16, 16, '#120808'); metalCorners(p); R(p, 0, 6, 16, 1, '#c2562a'); R(p, 6, 5, 4, 5, '#ff9a3a'); SHADE(p, 6, 5, 4, 5, '#ffe08a', '#a0401a'); },
  // 🦇 v14 dripstone + ice
  stalastone: (p) => { noise(p, ['#8a7560', '#7f6b57', '#957f69', '#86715c']); for (let x = 0; x < 16; x += 3) { const o = Math.floor(p.r() * 4); for (let y = o; y < 16; y += 1) if (p.r() < 0.55) p.px(x, y, '#6f5c49'); } speckle(p, ['#a8917a'], 8); },
  stalactite: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 0; y < 15; y++) { const w = Math.max(1, Math.round(4 - y * 0.26)); for (let x = 8 - w; x < 8 + w; x++) p.px(x, y, x === 8 - w ? '#6f5c49' : x === 7 + w ? '#a8917a' : pick(p.r, ['#8a7560', '#957f69'])); } p.px(8, 15, '#bfe6ff'); },
  stalagmite: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 1; y < 16; y++) { const w = Math.max(1, Math.round(4 - (15 - y) * 0.26)); for (let x = 8 - w; x < 8 + w; x++) p.px(x, y, x === 8 - w ? '#6f5c49' : x === 7 + w ? '#a8917a' : pick(p.r, ['#8a7560', '#957f69'])); } },
  packedIce: (p) => { noise(p, ['#8fbbe8', '#86b3e2', '#9ac4ee']); for (let i = 0; i < 6; i++) { const x = Math.floor(p.r() * 14), y = Math.floor(p.r() * 14); p.px(x, y, '#d8ecff'); p.px(x + 1, y + 1, '#6f9cd0'); } for (let x = 0; x < 16; x++) if (p.r() < 0.4) p.px(x, Math.floor(p.r() * 16), '#b8d8f8'); },
  glacierIce: (p) => { noise(p, ['#5e9fe0', '#5596da', '#68a8e8', '#4d8ed2']); for (let i = 0; i < 3; i++) { let x = Math.floor(p.r() * 16), y = 0; while (y < 16) { p.px(x, y, '#a8d4ff'); y++; x += Math.floor(p.r() * 3) - 1; x = Math.max(0, Math.min(15, x)); } } },
  rimeIce: (p) => { noise(p, ['#9fd0ef', '#8fc4e8', '#acd9f4']); for (let i = 0; i < 4; i++) { const x = Math.floor(p.r() * 10); const y = Math.floor(p.r() * 14); for (let a = 0; a < 5; a++) p.px(x + a, y + (a % 2), '#e6f6ff'); } },
  voidstone: (p) => { noise(p, ['#1c1626', '#221a2e', '#171220', '#2a2138']); speckle(p, ['#4b2f73', '#6a42a3'], 7); },
  bonebrick: (p) => bricks(p, '#8e8676', ['#e2dccb', '#d6cfbd', '#ebe6d6']),
  ashBlock: (p) => { noise(p, ['#4a4846', '#55524f', '#403e3c', '#5d5a56']); speckle(p, ['#ff6b2b', '#c43d12'], 3); },
  glowshroom: (p) => { noise(p, ['#1f9e8f', '#22b3a1', '#1a8a7d']); speckle(p, ['#aef9ee', '#e6fffb'], 12, 2); },
  abyssCore: (p) => { noise(p, ['#12081d', '#1d0d2e', '#0d0616']); for (let i = 0; i < 6; i++) { const x = 2 + Math.floor(p.r() * 12), y = 2 + Math.floor(p.r() * 12); p.px(x, y, '#e2b8ff'); p.px(x + 1, y, '#b366ff'); p.px(x, y + 1, '#b366ff'); } },
  glass: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); frame(p, '#cfe8f0'); p.px(3, 3, '#ffffff'); p.px(4, 4, '#ffffff'); p.px(5, 5, '#ffffff'); p.px(4, 3, '#e8f6fa'); },
  laserTop: (p) => { noise(p, ['#3a3f46', '#33383e']); frame(p, '#22262b'); for (let a = 6; a < 10; a++) for (let b = 6; b < 10; b++) p.px(a, b, '#ff3030'); },
  laserSide: (p) => { noise(p, ['#3a3f46', '#33383e']); frame(p, '#22262b'); for (let a = 5; a < 11; a++) for (let b = 5; b < 11; b++) p.px(a, b, (a === 5 || a === 10 || b === 5 || b === 10) ? '#8a939e' : '#ff3030'); p.px(7, 7, '#ffd0d0'); },
  laserHotSide: (p) => { noise(p, ['#3a3f46', '#33383e']); frame(p, '#22262b'); for (let a = 5; a < 11; a++) for (let b = 5; b < 11; b++) p.px(a, b, (a === 5 || a === 10 || b === 5 || b === 10) ? '#c9a227' : '#ffa020'); p.px(7, 7, '#fff2b0'); },
  sentryTop: (p) => { noise(p, ['#4d5a3a', '#46532f']); frame(p, '#2a3020'); for (let i = 3; i < 13; i++) { p.px(i, 3, '#8a939e'); p.px(i, 12, '#8a939e'); } },
  sentrySide: (p) => { noise(p, ['#4d5a3a', '#46532f']); frame(p, '#2a3020'); for (let x = 2; x < 14; x += 3) for (let y = 2; y < 14; y += 11) p.px(x, y, '#c9c9c9'); for (let x = 4; x < 12; x++) for (let y = 6; y < 10; y++) p.px(x, y, (x + y) % 4 < 2 ? '#ffcc33' : '#222'); },
  teslaTop: (p) => { noise(p, ['#8a5a32', '#7a4f2b']); frame(p, '#4a2f18'); for (let a = 6; a < 10; a++) for (let b = 6; b < 10; b++) p.px(a, b, '#7fe6ff'); },
  teslaSide: (p) => { noise(p, ['#3a3f46', '#33383e']); for (let y = 1; y < 16; y += 3) for (let x = 2; x < 14; x++) p.px(x, y, '#c87a43'); frame(p, '#22262b'); },
  mineSide: (p) => { PAINT.turfSide(p); p.px(7, 9, '#8a939e'); p.px(8, 9, '#8a939e'); p.px(7, 10, '#3a3f46'); },
  doorTop: (p) => { noise(p, ['#5d6670', '#56606a']); frame(p, '#30363c'); },
  doorSide: (p) => { noise(p, ['#5d6670', '#56606a']); frame(p, '#30363c'); for (let y = 2; y < 14; y++) p.px(7, y, '#30363c'); for (let a = 10; a < 14; a++) for (let b = 6; b < 11; b++) p.px(a, b, '#1b1f23'); p.px(11, 7, '#6dff9e'); p.px(12, 7, '#6dff9e'); p.px(11, 9, '#ccc'); p.px(12, 9, '#ccc'); },
  doorOpen: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); frame(p, '#5d6670'); for (let y = 0; y < 16; y++) { p.px(1, y, '#30363c'); p.px(14, y, '#30363c'); } },
  motionLight: (p) => { noise(p, ['#fff2c0', '#ffe8a0', '#fff8d8']); frame(p, '#8a939e'); for (let i = 3; i < 13; i += 3) for (let j = 3; j < 13; j += 3) p.px(i, j, '#ffffff'); },
  radarTop: (p) => { noise(p, ['#5d6670', '#56606a']); frame(p, '#30363c'); for (let r = 2; r < 7; r += 2) for (let a = 0; a < 24; a++) p.px(Math.round(8 + Math.cos(a / 3.8) * r), Math.round(8 + Math.sin(a / 3.8) * r), '#6dff9e'); },
  radarSide: (p) => { noise(p, ['#5d6670', '#56606a']); frame(p, '#30363c'); for (let x = 3; x < 13; x++) p.px(x, 8, '#6dff9e'); p.px(5, 6, '#ff3030'); },
  hubButton: (p) => { PAINT.hubStone(p); for (let x = 6; x < 10; x++) for (let y = 6; y < 10; y++) p.px(x, y, (x === 6 || y === 6) ? '#ff8a8a' : '#c62f2f'); },
  camTop: (p) => { noise(p, ['#5d6670', '#56606a']); frame(p, '#30363c'); },
  camSide: (p) => { noise(p, ['#5d6670', '#56606a']); frame(p, '#30363c'); for (let x = 5; x < 11; x++) for (let y = 5; y < 11; y++) p.px(x, y, '#1b1f23'); p.px(7, 7, '#5ab0ff'); p.px(12, 3, '#ff3030'); },
  monTop: (p) => { noise(p, ['#2b2f36', '#33383e']); frame(p, '#1b1f23'); },
  monFront: (p) => { noise(p, ['#2b2f36', '#33383e']); for (let x = 2; x < 14; x++) for (let y = 2; y < 11; y++) p.px(x, y, (y % 3) ? '#1e3a2a' : '#2f5a3c'); p.px(3, 3, '#ff3030'); for (let x = 5; x < 11; x++) p.px(x, 13, '#8a939e'); },
  farmTop: (p) => { noise(p, ['#4a3220', '#553a25', '#3f2a1a']); for (let y = 1; y < 16; y += 4) for (let x = 0; x < 16; x++) p.px(x, y, '#2e1f12'); speckle(p, ['#6b4a2f'], 8); },
  bedTopFoot: (p) => { noise(p, ['#c62f2f', '#b52828', '#d13a3a']); for (let x = 0; x < 16; x++) { p.px(x, 0, '#8a1a1a'); p.px(x, 15, '#8a1a1a'); } for (let y = 3; y < 16; y += 5) for (let x = 0; x < 16; x++) p.px(x, y, '#a82424'); },
  bedTopHead: (p) => { noise(p, ['#c62f2f', '#b52828']); for (let x = 2; x < 14; x++) for (let y = 1; y < 7; y++) p.px(x, y, y === 1 ? '#ffffff' : '#ecebe6'); for (let x = 0; x < 16; x++) p.px(x, 15, '#8a1a1a'); },
  bedSide: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, y < 7 ? '#c62f2f' : y < 9 ? '#ecebe6' : '#8a6539'); },
  doorWoodUp: (p) => { planks(p, ['#9a7046', '#8a6539'], '#5a3d26'); frame(p, '#4a3020'); R(p, 3, 3, 10, 8, '#4a3020'); for (const [x, y] of [[4, 4], [9, 4], [4, 8], [9, 8]]) R(p, x, y, 3, 2, '#9fd4ea'); for (let y = 11; y < 16; y++) p.px(7, y, '#5a3d26'); },
  doorSideUp: (p) => { noise(p, ['#5d6670', '#56606a']); frame(p, '#30363c'); R(p, 4, 3, 8, 6, '#30363c'); R(p, 5, 4, 6, 4, '#2a4a5a'); p.px(6, 5, '#6fb0c8'); for (let y = 10; y < 16; y++) p.px(7, y, '#30363c'); for (const x of [2, 13]) for (const y of [3, 12]) p.px(x, y, '#8d949e'); },
  doorWoodTop: (p) => planks(p, ['#8a6539', '#7a5a33'], '#5a3d26'),
  doorWood: (p) => { planks(p, ['#9a7046', '#8a6539'], '#5a3d26'); frame(p, '#4a3020'); for (let y = 2; y < 14; y++) p.px(7, y, '#5a3d26'); p.px(11, 8, '#c9a227'); p.px(11, 9, '#c9a227'); },
  doorWoodOpen: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 0; y < 16; y++) { p.px(0, y, '#5a3d26'); p.px(1, y, '#8a6539'); p.px(15, y, '#5a3d26'); } },
  cacheTop: (p) => { noise(p, ['#2a1f3d', '#33264a']); frame(p, '#e0b84a'); for (let i = 3; i < 13; i++) { p.px(i, i, '#b366ff'); p.px(15 - i, i, '#b366ff'); } },
  cacheSide: (p) => { noise(p, ['#2a1f3d', '#33264a']); frame(p, '#e0b84a'); for (let y = 0; y < 16; y++) p.px(7, y, '#e0b84a'); for (let x = 6; x < 10; x++) for (let y = 6; y < 10; y++) p.px(x, y, '#ffd54a'); p.px(7, 8, '#2a1f3d'); },
  torchIcon: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null); for (let y = 6; y < 16; y++) { p.px(7, y, '#7a5c3d'); p.px(8, y, '#5c4329'); } p.px(7, 5, '#ffb347'); p.px(8, 5, '#ff8a1f'); p.px(7, 4, '#ffe066'); p.px(8, 4, '#ffb347'); p.px(7, 3, '#fff2b0'); },
  brick: (p) => bricks(p, '#c9b9a6', ['#a3483a', '#93402f', '#b05544']),
  nightstone: (p) => { bricks(p, '#1b1726', ['#3a3350', '#332d47', '#413a59']); speckle(p, ['#7a5cc0'], 3); },
  hubPlanks: (p) => planks(p, ['#6b4f74', '#614669', '#75577f'], '#3e2c46'),
  hubStone: (p) => { noise(p, ['#4c4f5e', '#454856', '#535767']); speckle(p, ['#3a6b52', '#2f5a45'], 14); },
  hubGem: (p) => { noise(p, ['#2fd6c8', '#25bfb2', '#3fe8da']); frame(p, '#e6fffb'); for (let i = 4; i < 12; i++) { p.px(i, 7, '#ffffff'); p.px(7, i, '#ffffff'); } },
  portalEasy: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.r() < 0.35 ? null : pick(p.r, ['#3cff8f', '#1fd66d', '#8dffbd'])); },
  portalHard: (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.r() < 0.35 ? null : pick(p.r, ['#ff3c3c', '#d61f1f', '#ff8d8d'])); },
};
for (const [nm, base] of [['rCobble', 'cobble'], ['rPlanks', 'driftPlanks'], ['rBrick', 'brick'], ['rGlass', 'glass']]) {
  PAINT[nm] = (p) => {
    PAINT[base](p);
    // iron frame + rivets on top
    for (let i = 0; i < 16; i++) { p.px(i, 0, '#9aa3ad'); p.px(i, 15, '#5d6670'); p.px(0, i, '#9aa3ad'); p.px(15, i, '#5d6670'); }
    for (let i = 1; i < 15; i++) { p.px(i, i, '#7d8691'); p.px(15 - i, i, '#7d8691'); }
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) p.px(x, y, '#e0e6ec');
  };
}
// 🌾 crop growth pictures: [crop][stage]
for (const [c, leaf, fruit] of [['wheat', '#6ba83a', '#e0c25a'], ['carrot', '#4f9a3a', '#f08a24'], ['potato', '#4a8a3a', '#c9a66b'], ['pumpkin', '#3f7a2a', '#e07a1a']]) {
  for (let st = 0; st < 4; st++) {
    PAINT[c + st] = (p) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null);
      const h = 3 + st * 4;
      for (const sx of [3, 7, 11]) for (let y = 15; y > 15 - h; y--) { p.px(sx + ((y + sx) % 3 === 0 ? 1 : 0), y, leaf); if (st > 0 && y % 3 === 0) p.px(sx + 1, y, leaf); }
      if (st === 3) {
        if (c === 'wheat') for (const sx of [3, 7, 11]) for (let y = 1; y < 5; y++) { p.px(sx, y, fruit); p.px(sx + 1, y + 1, fruit); }
        else if (c === 'pumpkin') for (let x = 5; x < 12; x++) for (let y = 10; y < 15; y++) p.px(x, y, (x + y) % 4 ? fruit : '#b85f14');
        else for (const sx of [4, 9]) for (let y = 13; y < 16; y++) { p.px(sx, y, fruit); p.px(sx + 1, y, fruit); }
      }
    };
  }
}
for (let k = 0; k < 5; k++) {
  PAINT['crack' + k] = (p) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, null);
    const lines = 2 + k * 2;
    for (let i = 0; i < lines; i++) {
      let x = 8, y = 8;
      const dx = p.r() * 2 - 1, dy = p.r() * 2 - 1;
      for (let s = 0; s < 3 + k * 1.5; s++) {
        x += dx * 1.3 + (p.r() - 0.5);
        y += dy * 1.3 + (p.r() - 0.5);
        p.px(Math.round(x), Math.round(y), 'rgba(0,0,0,0.75)');
      }
    }
  };
}

// ---------- atlas ----------
export const TILE_INDEX = {};
const tileCanvases = {};
let atlasCanvas = null;

function paintTile(name, seed) {
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const ctx = c.getContext('2d');
  const p = {
    r: rng(seed),
    px(x, y, col) {
      if (x < 0 || y < 0 || x > 15 || y > 15) return;
      if (col === null) ctx.clearRect(x, y, 1, 1);
      else { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
    },
  };
  PAINT[name](p);
  return c;
}

export function buildAtlas() {
  atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = atlasCanvas.height = ATLAS;
  const ctx = atlasCanvas.getContext('2d');
  let i = 0;
  for (const name of Object.keys(PAINT)) {
    const c = paintTile(name, 1000 + i * 77);
    tileCanvases[name] = c;
    TILE_INDEX[name] = i;
    ctx.drawImage(c, (i % COLS) * TILE, Math.floor(i / COLS) * TILE);
    i++;
  }
  const tex = new THREE.CanvasTexture(atlasCanvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// uv rect for a tile name: [u0, v0, u1, v1] (inset a hair to avoid bleeding)
export function tileUV(name) {
  const i = TILE_INDEX[name];
  const e = 0.02 / COLS;
  const u0 = (i % COLS) / COLS + e;
  const v1 = 1 - Math.floor(i / COLS) / COLS - e;
  return [u0, v1 - 1 / COLS + 2 * e, u0 + 1 / COLS - 2 * e, v1];
}
export const tileCanvas = (name) => tileCanvases[name];

// Single-tile textures (for the crack overlay)
export function tileTexture(name) {
  const t = new THREE.CanvasTexture(tileCanvases[name]);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- item pixel art ----------
const GRIDS = {
  pick: [
    '................',
    '....lmmmmm......',
    '...mMMMMMMmm....',
    '..mM.....hMMm...',
    '.mM.....hH.Mm...',
    '.m.....hH...Mm..',
    '......hH.....m..',
    '.....hH.........',
    '....hH..........',
    '...hH...........',
    '..hH............',
    '.hH.............',
    'hH..............',
    '................',
    '................',
    '................',
  ],
  axe: [
    '................',
    '.......lmm......',
    '......lmMMm.....',
    '.....lmMMMMm....',
    '.....mMMMMhm....',
    '......mMMhHm....',
    '.......mhH.m....',
    '.......hH.......',
    '......hH........',
    '.....hH.........',
    '....hH..........',
    '...hH...........',
    '..hH............',
    '.hH.............',
    '................',
    '................',
  ],
  sword: [
    '..............ll',
    '.............lmM',
    '............lmM.',
    '...........lmM..',
    '..........lmM...',
    '.........lmM....',
    '........lmM.....',
    '.......lmM......',
    '..dd..lmM.......',
    '...ddlmM........',
    '....dmM.........',
    '....hdd.........',
    '...hH.dd........',
    '..hH............',
    '.dH.............',
    '.dd.............',
  ],
  hoe: [
    '................',
    '.......lmmmm....',
    '.......mMMMhm...',
    '...........hH...',
    '..........hH....',
    '.........hH.....',
    '........hH......',
    '.......hH.......',
    '......hH........',
    '.....hH.........',
    '....hH..........',
    '...hH...........',
    '..hH............',
    '.dd.............',
    '................',
    '................',
  ],
  shovel: [
    '............lmm.',
    '...........lmMMm',
    '...........mMMMm',
    '............mMm.',
    '...........hm...',
    '..........hH....',
    '.........hH.....',
    '........hH......',
    '.......hH.......',
    '......hH........',
    '.....hH.........',
    '....hH..........',
    '...hH...........',
    '..dd............',
    '.dd.............',
    '................',
  ],
  stick: [
    '................',
    '................',
    '...........hH...',
    '..........hH....',
    '.........hH.....',
    '........hH......',
    '.......hH.......',
    '......hH........',
    '.....hH.........',
    '....hH..........',
    '...hH...........',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
};
const shade = (hex, f) => {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return '#' + c.getHexString();
};

// returns 16x16 array of colors (or null)
export function itemPixels(id) {
  const it = ITEMS[id];
  const out = Array.from({ length: 16 }, () => Array(16).fill(null));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < 16 && y < 16) out[y][x] = c; };
  if (it.block) {
    const b = BLOCK_LIST.find((x) => x.id === it.block);
    const d = tileCanvases[b.tiles[0]].getContext('2d').getImageData(0, 0, 16, 16).data;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4; if (d[i + 3] > 128) out[y][x] = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`; }
    return out;
  }
  const col = (it.armour && ARMOUR_ICON_COL[it.armour]) || it.color || '#ccc';
  const grid = GRIDS[it.icon];
  if (grid) {
    const map = { h: '#9a7046', H: '#6b4a2f', m: col, M: shade(col, 0.72), l: shade(col, 1.35), d: '#3e2c1e' };
    grid.forEach((row, y) => [...row].forEach((ch, x) => map[ch] && set(x, y, map[ch])));
    return out;
  }
  const r = rng(id.length * 131 + id.charCodeAt(0));
  const blob = (cx, cy, rx, ry, c, c2) => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + 0.3) + (y * y) / (ry * ry + 0.3) <= 1) set(cx + x, cy + y, y < 0 && x < 0 ? c2 : c);
  };
  switch (it.icon) {
    case 'lump': blob(8, 9, 5, 4, col, shade(col, 1.4)); for (let i = 0; i < 6; i++) set(4 + Math.floor(r() * 9), 6 + Math.floor(r() * 6), shade(col, 0.6)); break;
    case 'nugget': blob(6, 9, 3, 3, col, shade(col, 1.4)); blob(10, 7, 3, 2, shade(col, 0.85), shade(col, 1.3)); blob(10, 11, 2, 2, col, shade(col, 1.3)); break;
    case 'ingot':
      for (let y = 6; y < 12; y++) for (let x = 2 + (11 - y) / 2; x < 14 - (11 - y) / 2; x++) set(Math.round(x), y, y === 6 ? shade(col, 1.25) : y > 9 ? shade(col, 0.7) : col);
      break;
    case 'gem':
      for (let y = 3; y < 14; y++) { const w = y < 7 ? y - 2 : 13 - y; for (let x = 8 - w; x <= 8 + w; x++) set(x, y, x < 8 ? shade(col, 1.3) : shade(col, 0.8)); }
      set(7, 5, '#fff');
      break;
    case 'powder': blob(8, 11, 6, 3, col, shade(col, 1.6)); for (let i = 0; i < 8; i++) set(3 + Math.floor(r() * 11), 8 + Math.floor(r() * 6), '#8a8a8a'); break;
    case 'berry': blob(6, 10, 3, 3, col, shade(col, 1.5)); blob(10, 9, 3, 3, shade(col, 0.85), shade(col, 1.4)); set(8, 5, '#3f7230'); set(9, 4, '#3f7230'); set(7, 6, '#3f7230'); break;
    case 'spawnEgg': blob(8, 9, 4, 5, col, shade(col, 1.3)); for (const [a, b] of [[6, 7], [9, 6], [7, 11], [10, 10], [8, 9]]) { set(a, b, it.color2 || '#000'); set(a + 1, b, it.color2 || '#000'); } break; // 🥚 v21
    case 'egg': blob(8, 9, 4, 5, col, '#fffaf0'); set(6, 7, '#d8ccb0'); set(10, 11, '#d8ccb0'); break;
    case 'friedEgg': blob(8, 9, 6, 4, '#fbf6ea', '#ffffff'); blob(8, 9, 2, 2, '#ffc21f', '#ffe066'); break;
    case 'bottle': for (let y = 6; y < 15; y++) for (let x = 4; x < 12; x++) set(x, y, y < 8 ? '#cfe8f0' : col); for (let y = 2; y < 6; y++) for (let x = 6; x < 10; x++) set(x, y, '#cfe8f0'); set(6, 1, '#8a6539'); set(7, 1, '#8a6539'); set(8, 1, '#8a6539'); set(9, 1, '#8a6539'); break;
    case 'pie': blob(8, 9, 6, 4, '#d9771f', '#ffb347'); for (let x = 3; x < 14; x++) set(x, 12, '#8a5a2b'); break;
    case 'kit': for (let y = 4; y < 13; y++) for (let x = 2; x < 14; x++) set(x, y, y === 4 ? '#ffffff' : '#e9e9e9'); for (let i = 5; i < 12; i++) { set(i + 2, 8, '#d63a3a'); set(8, i, '#d63a3a'); } set(6, 3, '#777'); set(9, 3, '#777'); set(7, 2, '#777'); set(8, 2, '#777'); break;
    case 'ammo':
      for (const bx of [3, 7, 11]) { for (let y = 6; y < 14; y++) { set(bx, y, col); set(bx + 1, y, shade(col, 0.75)); } set(bx, 5, '#b87333'); set(bx + 1, 5, '#8a5524'); set(bx, 4, '#b87333'); set(bx, 14, shade(col, 0.6)); set(bx + 1, 14, shade(col, 0.6)); }
      break;
    case 'ammoLong':
      for (const bx of [4, 10]) { for (let y = 5; y < 15; y++) { set(bx, y, col); set(bx + 1, y, shade(col, 0.75)); } for (let y = 1; y < 5; y++) set(bx, y, '#b87333'); set(bx + 1, 3, '#8a5524'); set(bx + 1, 4, '#8a5524'); }
      break;
    case 'shell':
      for (const bx of [3, 9]) { for (let y = 3; y < 11; y++) for (let x = bx; x < bx + 4; x++) set(x, y, x === bx ? shade(col, 1.3) : col); for (let y = 11; y < 14; y++) for (let x = bx; x < bx + 4; x++) set(x, y, '#d4a83a'); }
      break;
    case 'striker': // 🔥 a steel loop + an ember stone
      for (let a = 0; a < 14; a++) { const t = a / 13 * Math.PI * 1.5 + 0.8; set(Math.round(6 + Math.cos(t) * 4), Math.round(8 + Math.sin(t) * 4), '#b8c0c8'); }
      blob(11, 10, 2, 3, col, shade(col, 1.5)); set(12, 6, '#ffe08a'); set(13, 5, '#fff4c0');
      break;
    case 'rod': for (let i = 0; i < 11; i++) { set(3 + i, 13 - i, col); set(4 + i, 13 - i, shade(col, 0.7)); } for (let i = 0; i < 4; i++) set(3 + i * 3, 13 - i * 3, '#fff0b0'); break;
    case 'vtool': // 🪄 v27 Villager Tool: a little clipboard with a green whistle clipped on
      for (let y = 3; y < 15; y++) for (let x = 3; x < 11; x++) set(x, y, x === 3 || y === 14 ? '#7a5530' : '#a8743f');
      for (let y = 5; y < 13; y++) for (let x = 4; x < 10; x++) set(x, y, '#f1ead6');
      for (const y of [7, 9, 11]) for (let x = 5; x < 9; x++) set(x, y, '#8a8f99');
      for (let x = 5; x < 9; x++) set(x, 3, '#c0c8d0'); set(6, 2, '#c0c8d0'); set(7, 2, '#c0c8d0');
      blob(12, 8, 2, 2, col, shade(col, 1.4)); for (let x = 9; x < 12; x++) set(x, 7, shade(col, 0.7)); set(13, 6, '#ffffff'); set(12, 11, '#2a2d31'); set(12, 12, '#2a2d31');
      break;
    case 'voidcore': // ⛏️ v37 a glowing purple core in a dark cage
      blob(8, 8, 4, 4, col, shade(col, 1.5)); set(7, 6, '#ffffff'); set(8, 7, '#f0e0ff');
      for (let i = 2; i < 14; i++) { set(i, 3, '#3a3446'); set(i, 13, '#3a3446'); set(3, i, '#3a3446'); set(13, i, '#3a3446'); }
      for (const [a, b] of [[3, 3], [13, 3], [3, 13], [13, 13]]) set(a, b, '#ff7a1f');
      break;
    case 'voidbore': // ⛏️ v37 Auto Miner: a dark handheld drill body, purple core window, spiral drill bit
      for (let x = 2; x < 9; x++) for (let y = 5; y < 10; y++) set(x, y, y === 5 ? '#5a5466' : '#2e2a38');
      for (let y = 10; y < 15; y++) for (let x = 3; x < 6; x++) set(x, y, '#3a3446');
      blob(5, 7, 1, 1, col, '#ffffff');
      for (let i = 0; i < 6; i++) { const w = Math.max(0, 2 - Math.floor(i / 2)); for (let y = 7 - w; y <= 7 + w; y++) set(9 + i, y, (i + y) % 2 ? '#c8d0dc' : '#7a8494'); }
      set(15, 7, col); set(14, 6, shade(col, 1.4));
      break;
    case 'mender': // 🪄 v50 Worldmender Wand: a wooden handle, a gold collar and a glowing teal crystal with a tiny block floating beside it
      for (let i = 0; i < 8; i++) { set(3 + i, 14 - i, '#8a5a2b'); set(4 + i, 14 - i, '#6b4422'); }
      for (const [x, y] of [[10, 6], [11, 6], [10, 7], [11, 5], [12, 6]]) set(x, y, '#ffd54a');
      for (const [x, y, c] of [[12, 4, col], [13, 3, col], [12, 3, shade(col, 1.4)], [13, 4, shade(col, 0.75)], [14, 2, shade(col, 1.6)], [11, 3, shade(col, 1.2)], [13, 2, '#ffffff'], [14, 3, col]]) set(x, y, c);
      for (let y = 9; y < 12; y++) for (let x = 11; x < 14; x++) set(x, y, y === 9 ? '#6fbf4a' : '#7a5232');
      set(10, 8, '#bfffe8'); set(14, 8, '#bfffe8'); set(3, 4, '#bfffe8'); set(5, 2, shade(col, 1.4));
      break;
    case 'blueprint': // 🏗️ v49E Structure Tool: a dark tablet with a glowing blueprint screen (grid + a little house) and a handle
      for (let y = 2; y < 12; y++) for (let x = 1; x < 15; x++) set(x, y, x === 1 || x === 14 || y === 2 || y === 11 ? '#1c2a44' : (x + y) % 4 === 0 ? '#2d74b8' : '#2563a6');
      for (let x = 2; x < 14; x++) { set(x, 2, '#3a4a66'); }
      for (let y = 3; y < 11; y++) for (const x of [5, 9]) set(x, y, '#3d8ad0');
      for (const [x, y] of [[7, 4], [6, 5], [8, 5], [5, 6], [9, 6], [5, 7], [9, 7], [5, 8], [9, 8], [5, 9], [6, 9], [7, 9], [8, 9], [9, 9], [7, 8], [7, 7]]) set(x, y, '#eaf8ff'); // the house outline
      set(7, 7, col); set(7, 8, col);
      for (let y = 12; y < 15; y++) for (let x = 6; x < 10; x++) set(x, y, y === 14 ? '#1c2a44' : '#3a4a66');
      set(12, 4, col); set(12, 5, shade(col, 1.4)); set(3, 9, col);
      break;
    case 'reinforcer': // 🔩 a rivet gun
      for (let x = 3; x < 13; x++) for (let y = 5; y < 9; y++) set(x, y, y === 5 ? shade(col, 1.3) : col);
      for (let y = 9; y < 14; y++) for (let x = 4; x < 7; x++) set(x, y, '#3a3f46');
      for (let x = 13; x < 15; x++) set(x, 7, '#c0c8d0');
      set(9, 6, '#ffffff'); set(11, 6, shade(col, 0.6));
      break;
    case 'att':
      for (let x = 2; x < 14; x++) for (let y = 6; y < 10; y++) set(x, y, y === 6 ? '#8a939e' : '#3a3f46');
      for (let x = 4; x < 12; x += 2) set(x, 10, '#2a2d31');
      for (let x = 6; x < 10; x++) for (let y = 3; y < 6; y++) set(x, y, col);
      set(7, 4, '#ffffff');
      break;
    case 'seeds': for (let i = 0; i < 9; i++) { const x = 3 + (i * 5) % 10, y = 4 + Math.floor(i / 3) * 3; set(x, y, col); set(x + 1, y, shade(col, 0.7)); } break;
    case 'carrot': for (let i = 0; i < 9; i++) { set(5 + i, 13 - i, col); set(6 + i, 13 - i, shade(col, 0.8)); } set(13, 3, '#4f9a3a'); set(14, 2, '#4f9a3a'); set(12, 2, '#4f9a3a'); break;
    case 'wheat': for (let y = 2; y < 15; y++) { set(7, y, col); set(9, y + 1 > 14 ? 14 : y, shade(col, 0.8)); if (y < 7) { set(6, y, col); set(10, y, col); } } break;
    case 'bread': blob(8, 9, 6, 3, col, shade(col, 1.3)); for (const x of [5, 8, 11]) set(x, 7, shade(col, 0.7)); break;
    case 'bed': for (let y = 7; y < 13; y++) for (let x = 1; x < 15; x++) set(x, y, y < 9 ? '#ecebe6' : y < 11 ? col : '#8a6539'); for (let x = 1; x < 6; x++) set(x, 6, '#ffffff'); break;
    case 'shieldIcon': for (let y = 2; y < 14; y++) { const w = y < 9 ? 5 : 5 - (y - 8); for (let x = 8 - w; x <= 7 + w; x++) set(x, y, (x === 7 || x === 8) ? shade(col, 0.7) : col); } set(7, 6, '#c62f2f'); set(8, 6, '#c62f2f'); break;
    case 'vest':
      for (let y = 2; y < 15; y++) for (let x = 3; x < 13; x++) {
        if (y < 5 && x > 5 && x < 10) continue;
        if (y < 3 && (x < 4 || x > 11)) continue;
        set(x, y, x === 7 || x === 8 ? shade(col, 0.7) : y > 11 ? shade(col, 0.85) : col);
      }
      for (let x = 4; x < 12; x++) set(x, 8, shade(col, 0.6));
      set(5, 10, shade(col, 1.4)); set(10, 10, shade(col, 1.4));
      break;
    case 'helmet':
      for (let y = 3; y < 12; y++) for (let x = 3; x < 13; x++) {
        const top = y < 5 && (x < 5 || x > 10);
        if (top) continue;
        if (y > 7 && x > 4 && x < 11) continue; // face opening
        set(x, y, y === 3 ? shade(col, 1.35) : x < 5 || y < 6 ? col : shade(col, 0.78));
      }
      for (let x = 5; x < 11; x++) set(x, 7, shade(col, 0.55));
      set(5, 4, shade(col, 1.5));
      break;
    case 'legs':
      for (let y = 2; y < 15; y++) for (let x = 3; x < 13; x++) {
        if (y > 5 && x > 6 && x < 9) continue; // gap between the legs
        set(x, y, y < 4 ? shade(col, 0.6) : x === 3 || x === 9 ? shade(col, 1.3) : y > 12 ? shade(col, 0.75) : col);
      }
      set(7, 3, '#d4a83a'); set(8, 3, '#d4a83a');
      break;
    case 'boots':
      for (const bx of [2, 9]) {
        for (let y = 5; y < 13; y++) for (let x = bx; x < bx + 4; x++) set(x, y, x === bx ? shade(col, 1.3) : col);
        for (let x = bx; x < bx + 6; x++) { set(x, 12, col); set(x, 13, shade(col, 0.5)); }
        set(bx + 1, 7, shade(col, 0.6)); set(bx + 1, 9, shade(col, 0.6));
      }
      break;
    case 'box':
      for (let y = 5; y < 14; y++) for (let x = 2; x < 14; x++) set(x, y, y === 5 ? shade(col, 1.3) : col);
      for (let x = 4; x < 12; x++) for (let y = 8; y < 11; y++) set(x, y, '#d8cfa0');
      for (let x = 5; x < 11; x += 2) set(x, 9, '#2a3020');
      set(7, 3, '#9aa0a6'); set(8, 3, '#9aa0a6'); set(6, 4, '#9aa0a6'); set(9, 4, '#9aa0a6');
      break;
    default: blob(8, 8, 5, 5, col, shade(col, 1.3));
  }
  if (it.armour) armourAccents(it, out, set);
  return out;
}
/* 🛡️ v45: each armour tier gets its own little details on the pixel picture (held / dropped 3D items) */
const ARMOUR_ICON_COL = { padded: '#8b5a32', duskforge: '#2e2238', glimmer: '#72e2ff' };
function armourAccents(it, out, set) {
  const on = (x, y) => !!out[y]?.[x];
  const each = (fn) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (on(x, y)) fn(x, y); };
  const t = it.armour, head = it.slot === 'head';
  if (t === 'padded') { each((x, y) => { if ((x + y) % 4 === 0 && on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1)) set(x, y, '#e6c890'); }); if (head) { set(5, 4, '#7fd8ef'); set(6, 4, '#7fd8ef'); set(9, 4, '#7fd8ef'); set(10, 4, '#7fd8ef'); for (let x = 3; x < 13; x++) if (on(x, 5)) set(x, 5, '#e9dcc0'); } }
  if (t === 'plate') { each((x, y) => { if (!on(x - 1, y) && on(x + 1, y) && y % 3 === 1) set(x + 1, y, '#4a525c'); }); if (head) { for (let x = 3; x < 13; x++) set(x, 8, '#d0d6dc'); for (let x = 4; x < 12; x++) set(x, 9, x === 7 || x === 8 ? '#aab3bd' : '#0d1015'); for (let y = 10; y < 12; y++) for (let x = 5; x < 11; x++) set(x, y, '#9aa3ad'); set(7, 2, '#e2e8ee'); set(8, 2, '#e2e8ee'); } }
  if (t === 'gilded') { const gem = it.slot === 'chest' ? [7, 6] : it.slot === 'legs' ? [5, 9] : it.slot === 'feet' ? [3, 9] : [7, 5]; set(gem[0], gem[1], '#e8203e'); set(gem[0] + 1, gem[1], '#ff5a74'); if (head) for (const [x, y] of [[7, 0], [8, 0], [8, 1], [9, 1], [7, 1], [7, 2], [8, 2], [10, 2]]) set(x, y, '#b3203c'); if (it.slot === 'chest') for (let y = 9; y < 15; y++) { set(3, y, '#b3203c'); set(12, y, '#b3203c'); } }
  if (t === 'glimmer') { each((x, y) => { if ((x * 3 + y * 5) % 11 === 0) set(x, y, '#ffffff'); else if ((x + y) % 5 === 0) set(x, y, '#c8f8ff'); }); if (head) for (const x of [4, 7, 8, 11]) { set(x, 1, '#c8f8ff'); set(x, 2, '#72e2ff'); } }
  if (t === 'duskforge') { let x = 6, y = 3; for (let i = 0; i < 12; i++) { if (on(x, y)) set(x, y, i % 3 ? '#ff7a1a' : '#ffc04a'); x += i % 2 ? 1 : -1; y++; } if (head) { for (const [hx, hy] of [[2, 3], [2, 2], [1, 1], [1, 0], [13, 3], [13, 2], [14, 1], [14, 0]]) set(hx, hy, hy === 0 ? '#ffb040' : '#5a4a50'); set(6, 9, '#ffb040'); set(9, 9, '#ffb040'); } }
  if (t === 'riot') { each((x, y) => { if (y === 8) set(x, y, '#c4ccd4'); }); if (head) for (let x = 5; x < 11; x++) { set(x, 9, '#3a5a8a'); set(x, 10, '#5a7aaa'); } }
}

const iconCache = {};
let gunIcons = {};
export function setGunIcons(map) { gunIcons = map; for (const k in map) delete iconCache[k]; }
/* 🛡️ v45: armour icons drawn from the 3D armour pieces (armourModels.js renderArmourIcons) */
let armourIcons = {};
export function setArmourIcons(map) { armourIcons = map; for (const k in map) delete iconCache[k]; }

// 🥚 v40: spawn eggs get a picture of their creature (eggIcons.js); until it is ready the plain egg (rawItemIcon) shows
let eggPortrait = null;
export function setEggPortraits(fn) { eggPortrait = fn; }
// data URL icon for an item (blocks = little 3D cube)
export function itemIcon(id) {
  if (iconCache[id]) return iconCache[id];
  const it = ITEMS[id];
  if (!it) return '';
  if (it.gun) return gunIcons[id] || '';
  if (it.attach && gunIcons['att:' + id]) return gunIcons['att:' + id];
  if (it.armour && armourIcons[id]) return (iconCache[id] = armourIcons[id]);
  if (it.spawnEgg && eggPortrait) { const u = eggPortrait(id); if (u) return (iconCache[id] = u); return rawItemIcon(id); }
  return (iconCache[id] = rawItemIcon(id));
}
const rawCache = {};
export function rawItemIcon(id) {
  if (rawCache[id]) return rawCache[id];
  const it = ITEMS[id];
  if (!it) return '';
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const b = it.block && BLOCK_LIST.find((x) => x.id === it.block);
  if (b && !b.torch && !b.cross && b.id !== 'glass') {
    const [topN, sideN] = [b.tiles[0], b.tiles[1] || b.tiles[0]];
    const top = tileCanvases[topN], side = tileCanvases[sideN], front = tileCanvases[b.tiles[3] || sideN];
    // top face
    ctx.save(); ctx.setTransform(1, 0.5, -1, 0.5, 16, 1); ctx.drawImage(top, 0, 0, 15, 15); ctx.restore();
    // left face
    ctx.save(); ctx.setTransform(1, 0.5, 0, 1, 1, 8.5); ctx.drawImage(front, 0, 0, 15, 15); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 0, 15, 15); ctx.restore();
    // right face
    ctx.save(); ctx.setTransform(1, -0.5, 0, 1, 16, 16); ctx.drawImage(side, 0, 0, 15, 15); ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(0, 0, 15, 15); ctx.restore();
  } else if (b) {
    ctx.drawImage(tileCanvases[b.tiles[0]], 0, 0, 32, 32);
  } else {
    const px = itemPixels(id);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (px[y][x]) { ctx.fillStyle = px[y][x]; ctx.fillRect(x * 2, y * 2, 2, 2); }
  }
  return (rawCache[id] = c.toDataURL());
}
