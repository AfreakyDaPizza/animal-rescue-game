// 🔮 符文美術工具（Issue #38 Ice Forge Rune 階段）：runeSky.js、runeForgeHall.js、runeGolems.js、runeCosmetics.js 共用
// - RUNE_GLYPHS：12 個古代符文（好似北歐 Futhark 字母）用直線畫，座標 -1…1（y 向上）
// - drawGlyph(ctx, i, x, y, size, color, glow)：喺 2D canvas 畫一個發光符文
// - glyphAtlas()：4×3 格嘅符文圖（白色 + 透明底，發光用 additive）→ THREE 貼圖，配 glyphUV(i) 用
// - runeCircleTexture(color)：一個魔法符文圈（地板、天空大圈用）
// - glyphGeometry(i, w, depth)：一個符文做成 3D 凸起嘅細方條（焊落石頭／Golem 身上發光）

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 每個符文 = 幾條直線 [x1, y1, x2, y2]
export const RUNE_GLYPHS = [
  [[-0.4, -1, -0.4, 1], [-0.4, 0.15, 0.45, 0.75], [-0.4, -0.35, 0.45, 0.25]], // ᚠ Fehu
  [[-0.45, -1, -0.45, 1], [-0.45, 1, 0.45, 0.45], [0.45, 0.45, 0.45, -1]], // ᚢ Uruz
  [[-0.35, -1, -0.35, 1], [-0.35, 0.55, 0.4, 0], [0.4, 0, -0.35, -0.55]], // ᚦ Thurisaz
  [[-0.4, -1, -0.4, 1], [-0.4, 1, 0.45, 0.5], [-0.4, 0.4, 0.45, -0.1]], // ᚨ Ansuz
  [[-0.4, -1, -0.4, 1], [-0.4, 1, 0.4, 0.5], [0.4, 0.5, -0.4, 0], [-0.4, 0, 0.45, -1]], // ᚱ Raido
  [[0.4, 1, -0.4, 0], [-0.4, 0, 0.4, -1]], // ᚲ Kenaz
  [[-0.6, 1, 0.6, -1], [0.6, 1, -0.6, -1]], // ᚷ Gebo
  [[-0.3, -1, -0.3, 1], [-0.3, 1, 0.4, 0.5], [0.4, 0.5, -0.3, 0]], // ᚹ Wunjo
  [[-0.45, -1, -0.45, 1], [0.45, -1, 0.45, 1], [-0.45, 0.35, 0.45, -0.35]], // ᚺ Hagalaz
  [[0, -1, 0, 1], [0, 0.2, -0.6, 1], [0, 0.2, 0.6, 1]], // ᛉ Algiz
  [[0.45, 1, -0.45, 0.35], [-0.45, 0.35, 0.45, -0.35], [0.45, -0.35, -0.45, -1]], // ᛊ Sowilo
  [[0, -1, 0, 1], [0, 1, -0.6, 0.35], [0, 1, 0.6, 0.35]], // ᛏ Tiwaz
];
export const GLYPH_COUNT = RUNE_GLYPHS.length;

export function drawGlyph(ctx, i, x, y, size, color = '#ffffff', glow = null, width = 0.16) {
  const g = RUNE_GLYPHS[((i % GLYPH_COUNT) + GLYPH_COUNT) % GLYPH_COUNT];
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = size * width;
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = size * 0.45;
  }
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of g) {
    ctx.moveTo(x1 * size * 0.5, -y1 * size * 0.5);
    ctx.lineTo(x2 * size * 0.5, -y2 * size * 0.5);
  }
  ctx.stroke();
  if (glow) ctx.stroke(); // 兩次：光暈濃啲
  ctx.restore();
}

const canvasTex = (c, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const mkCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

// 4 × 3 格符文圖（每格 128px）：白色發光符文，透明底
let atlas = null;
export function glyphAtlas() {
  if (atlas) return atlas;
  const c = mkCanvas(512, 384);
  const x = c.getContext('2d');
  for (let i = 0; i < GLYPH_COUNT; i++) {
    const cx = (i % 4) * 128 + 64;
    const cy = Math.floor(i / 4) * 128 + 64;
    drawGlyph(x, i, cx, cy, 78, 'rgba(255,255,255,0.55)', '#ffffff', 0.3);
    drawGlyph(x, i, cx, cy, 78, '#ffffff', null, 0.12);
  }
  atlas = canvasTex(c);
  return atlas;
}
// 第 i 個符文喺 atlas 嘅 UV（offset + repeat）
export const glyphUV = (i) => ({ ox: (i % 4) / 4, oy: 1 - (Math.floor(i / 4) + 1) / 3, rx: 1 / 4, ry: 1 / 3 });
// 一塊細方塊，UV 指住第 i 個符文
export function glyphPlane(i, size = 1) {
  const geo = new THREE.PlaneGeometry(size, size);
  const { ox, oy, rx, ry } = glyphUV(i);
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, ox + uv.getX(k) * rx, oy + uv.getY(k) * ry);
  return geo;
}

// 魔法符文圈：兩個圓 + 一圈符文 + 中間六角星
const circleCache = new Map();
export function runeCircleTexture(color = '#7fdcff', size = 512) {
  const key = `${color}|${size}`;
  if (circleCache.has(key)) return circleCache.get(key);
  const c = mkCanvas(size, size);
  const x = c.getContext('2d');
  const R = size / 2;
  x.translate(R, R);
  x.strokeStyle = color;
  x.shadowColor = color;
  x.shadowBlur = size * 0.03;
  x.lineWidth = size * 0.012;
  for (const r of [0.96, 0.8, 0.5]) {
    x.beginPath();
    x.arc(0, 0, R * r, 0, Math.PI * 2);
    x.stroke();
  }
  // 圈之間嘅符文
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    x.save();
    x.rotate(a);
    drawGlyph(x, i, 0, -R * 0.88, size * 0.1, color, color, 0.14);
    x.restore();
  }
  // 中間：雪花（6 條枝 + 細叉）——唔用六角星／五角星（兒童遊戲，避開宗教／神秘符號）
  x.lineWidth = size * 0.01;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    x.beginPath();
    x.moveTo(ca * R * 0.14, sa * R * 0.14);
    x.lineTo(ca * R * 0.5, sa * R * 0.5);
    for (const t of [0.28, 0.4]) {
      const bx = ca * R * t, by = sa * R * t;
      for (const s of [-1, 1]) {
        const b = a + s * 0.6;
        x.moveTo(bx, by);
        x.lineTo(bx + Math.cos(b) * R * 0.09, by + Math.sin(b) * R * 0.09);
      }
    }
    x.stroke();
  }
  drawGlyph(x, 9, 0, 0, size * 0.22, color, color, 0.12);
  const t = canvasTex(c);
  circleCache.set(key, t);
  return t;
}

// 一個符文做成 3D 細條（站喺 xy 平面，面向 +z；w = 符文闊度）
const glyphGeoCache = new Map();
export function glyphGeometry(i, w = 1, depth = 0.04, thick = 0.13) {
  const key = `${i}|${w}|${depth}|${thick}`;
  if (glyphGeoCache.has(key)) return glyphGeoCache.get(key);
  const parts = [];
  for (const [x1, y1, x2, y2] of RUNE_GLYPHS[((i % GLYPH_COUNT) + GLYPH_COUNT) % GLYPH_COUNT]) {
    const ax = x1 * w * 0.5;
    const ay = y1 * w * 0.5;
    const bx = x2 * w * 0.5;
    const by = y2 * w * 0.5;
    const len = Math.hypot(bx - ax, by - ay) + w * thick;
    const g = new THREE.BoxGeometry(len, w * thick, depth);
    g.rotateZ(Math.atan2(by - ay, bx - ax));
    g.translate((ax + bx) / 2, (ay + by) / 2, 0);
    parts.push(g);
  }
  const geo = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  glyphGeoCache.set(key, geo);
  return geo;
}

// 柔和圓點（粒子用）
let dot = null;
export function softDot() {
  if (dot) return dot;
  const c = mkCanvas(64, 64);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  dot = canvasTex(c);
  return dot;
}

// 石紋（灰石 + 罅）：Rune Giant、符文石、Golem 用
const stoneCache = new Map();
export function stoneTexture(base = '#8a94a6', seed = 3) {
  const key = `${base}|${seed}`;
  if (stoneCache.has(key)) return stoneCache.get(key);
  const c = mkCanvas(128, 128);
  const x = c.getContext('2d');
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.fillStyle = base;
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 140; i++) {
    const v = rnd();
    x.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.05 + rnd() * 0.1})` : `rgba(255,255,255,${0.04 + rnd() * 0.08})`;
    const w = 4 + rnd() * 14;
    x.fillRect(rnd() * 128, rnd() * 128, w, w * (0.5 + rnd()));
  }
  x.strokeStyle = 'rgba(0,0,0,0.25)';
  x.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    x.beginPath();
    let px = rnd() * 128;
    let py = rnd() * 128;
    x.moveTo(px, py);
    for (let k = 0; k < 4; k++) {
      px += (rnd() - 0.5) * 30;
      py += (rnd() - 0.5) * 30;
      x.lineTo(px, py);
    }
    x.stroke();
  }
  const t = canvasTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  stoneCache.set(key, t);
  return t;
}
