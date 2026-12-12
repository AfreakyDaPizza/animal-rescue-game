// 🧱 Krampus' Dimension Boss「方塊 + 細節」工具（Issue #38，2026-12-12 小朋友：
//   「make the bosses in krampus' dimension look detailed like the mega digger boss」）
// 同 Mega Digger／Ice Mammoth 一樣嘅風格：全部直角方塊、像素紋理（刮花、毛、雪、冰、石、織紋）、每塊面有深色邊（一嚿嚿方塊感）
//
// - blockify(root)：將圓嘢（ICO／ICO0／DODE 波、CONE4 錐、OCTA 寶石、CYL 柱）換做「方塊版」geometry（一級級／十字方塊），
//   位置、大細、旋轉全部唔變 → 動畫、關節、打中範圍一樣
// - skin(root, pick)：普通物料（MeshStandardMaterial、唔透明、唔發光）換做有像素紋理嘅版本（cache，幾隻 Boss 共用）
//   pick(mat) → 紋理或者 null（唔換）；冇 pick 就自動揀（金屬 = 刮花鐵、粗糙 = 毛、其他 = 細粒）
// - 紋理：metalTex／grainTex／snowTex／iceTex／stoneTex／knitTex／robeTex／furEdgeTex；plateTex(text) 字牌
// - vox(p, w, h, d, mat, x, y, z)：方塊「圓波」（中間一舊 + 三條十字 = 似 Minecraft 個波）
// 效能：紋理每款一張（32 × 32 或者更細）；物料 cache；geometry 共用
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOX, CONE4, OCTA, ICO, ICO0, CYL, CYL6, DODE, P } from './wildKit.js';

// ---------- 方塊版 geometry ----------
function boxes(list) {
  return mergeGeometries(list.map(([w, h, d, x = 0, y = 0, z = 0]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)));
}
// 「波」（半徑 1）：5 層，每層係「八角」方塊（中間一舊 + 十字）→ 似 Minecraft 個波
const ballLayers = [];
for (const [y, h, r] of [[-0.82, 0.36, 0.56], [-0.46, 0.36, 0.88], [0, 0.56, 1], [0.46, 0.36, 0.88], [0.82, 0.36, 0.56]]) {
  ballLayers.push([2 * r * 0.78, h, 2 * r * 0.78, 0, y], [2 * r, h, 2 * r * 0.5, 0, y], [2 * r * 0.5, h, 2 * r, 0, y]);
}
export const VOX_BALL = boxes(ballLayers);
// 方塊波正面（+z）喺 (nx, ny)（-1..1）嘅表面 z（0..1）：貼住表面加裂紋／鈕用
export function voxZ(nx, ny) {
  const L = Math.abs(ny) < 0.28 ? 1 : Math.abs(ny) < 0.64 ? 0.88 : 0.56;
  const x = Math.abs(nx);
  return x < 0.25 * L * 2 ? L : x < 0.39 * L * 2 ? 0.78 * L : x < L ? 0.5 * L : 0;
}
// 一條裂紋（點係 [x, y]）貼住方塊波 (rx, ry, rz) 正面（中心 cy）；每段拆細，跟住樓梯
export function voxCrack(p, pts, rx, ry, rz, cy, w, mat, crackFn) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < 3; k++) {
      const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * (k / 3);
      const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (k / 3);
      out.push([x, y + cy, voxZ(x / rx, y / ry) * rz + 0.03]);
    }
  }
  const l = pts[pts.length - 1];
  out.push([l[0], l[1] + cy, voxZ(l[0] / rx, l[1] / ry) * rz + 0.03]);
  crackFn(p, out, w, mat);
}
// 錐（y -0.5..0.5，尖向 +y）：四級樓梯
export const STEP_SPIKE = boxes([[1.25, 0.25, 1.25, 0, -0.375], [0.9, 0.25, 0.9, 0, -0.125], [0.56, 0.25, 0.56, 0, 0.125], [0.26, 0.25, 0.26, 0, 0.375]]);
// 寶石（半徑 1，上下尖）
export const STEP_GEM = boxes([[0.34, 0.4, 0.34, 0, -0.8], [0.9, 0.4, 0.9, 0, -0.4], [1.3, 0.4, 1.3], [0.9, 0.4, 0.9, 0, 0.4], [0.34, 0.4, 0.34, 0, 0.8]]);
// 柱（半徑 1、高 1）：八角方塊
export const VOX_CYL = boxes([[1.7, 1, 1.7], [2, 1, 1.2], [1.2, 1, 2]]);
const SWAP = new Map([[ICO, VOX_BALL], [ICO0, VOX_BALL], [DODE, VOX_BALL], [CONE4, STEP_SPIKE], [OCTA, STEP_GEM], [CYL, VOX_CYL], [CYL6, VOX_CYL]]);
export function blockify(root) {
  root.traverse((o) => {
    if (o.isMesh && SWAP.has(o.geometry)) o.geometry = SWAP.get(o.geometry);
  });
  return root;
}
// 方塊波（直接加）
export const vox = (p, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => P(p, VOX_BALL, mat, x, y, z, w / 2, h / 2, d / 2, rx, ry, rz);
export const spikeB = (p, w, h, mat, x, y, z, rx = 0, ry = 0, rz = 0) => P(p, STEP_SPIKE, mat, x, y, z, w, h, w, rx, ry, rz);

// ---------- 像素紋理 ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
// 每塊面嘅深色邊（方塊感）+ 上邊光少少
function edge(g, w, h, dark = 150, light = 255) {
  g.fillStyle = grey(dark);
  g.fillRect(0, 0, w, 1);
  g.fillRect(0, h - 1, w, 1);
  g.fillRect(0, 0, 1, h);
  g.fillRect(w - 1, 0, 1, h);
  g.fillStyle = grey(light, 0.6);
  g.fillRect(1, 1, w - 2, 1);
}
function speckle(g, w, h, r, n, lo, hi, size = 1) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = grey(lo + Math.floor(r() * (hi - lo)));
    g.fillRect(Math.floor(r() * w), Math.floor(r() * h), size, size);
  }
}
const T = {};
// 🔩 刮花鐵（金屬）：細粒 + 斜刮痕 + 污漬 + 深色邊
export const metalTex = () => (T.metal ??= canvasTex(32, 32, (g, w, h) => {
  const r = rnd(21);
  g.fillStyle = grey(236);
  g.fillRect(0, 0, w, h);
  speckle(g, w, h, r, 90, 205, 255);
  for (let i = 0; i < 8; i++) {
    let x = Math.floor(r() * w), y = Math.floor(r() * h);
    const dx = r() < 0.5 ? 1 : -1, n = 3 + Math.floor(r() * 6);
    for (let k = 0; k < n; k++) { g.fillStyle = grey(255); g.fillRect((x += dx) & 31, (y += 1) & 31, 1, 1); }
  }
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(80,70,60,0.2)'; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 2 + Math.floor(r() * 4), 1 + Math.floor(r() * 2)); }
  edge(g, w, h, 140);
}));
// 細粒（普通表面）
export const grainTex = () => (T.grain ??= canvasTex(16, 16, (g, w, h) => {
  const r = rnd(5);
  g.fillStyle = grey(240);
  g.fillRect(0, 0, w, h);
  speckle(g, w, h, r, 40, 215, 255);
  edge(g, w, h, 170);
}));
// ❄️ 雪：白 + 淡藍影點 + 閃粉 + 邊
export const snowTex = () => (T.snow ??= canvasTex(32, 32, (g, w, h) => {
  const r = rnd(9);
  g.fillStyle = '#f7faff';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = r() < 0.5 ? '#dfe9f6' : '#eaf1fb'; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1 + Math.floor(r() * 2), 1); }
  for (let i = 0; i < 6; i++) { g.fillStyle = '#c9d8ec'; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 3, 2); }
  for (let i = 0; i < 10; i++) { g.fillStyle = '#ffffff'; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); }
  g.fillStyle = '#c3d3e8';
  g.fillRect(0, h - 2, w, 2);
  edge(g, w, h, 196);
}));
// 🧊 冰：斜白光紋 + 裂紋 + 邊
export const iceTex = () => (T.ice ??= canvasTex(32, 32, (g, w, h) => {
  const r = rnd(13);
  g.fillStyle = grey(222);
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) { // 斜光
    const x0 = Math.floor(r() * w);
    g.fillStyle = grey(255, 0.85);
    for (let k = 0; k < 14; k++) g.fillRect((x0 + k) & 31, (k * 2 + i * 7) & 31, 1, 2);
  }
  for (let i = 0; i < 3; i++) { // 裂紋
    let x = Math.floor(r() * w), y = Math.floor(r() * h);
    for (let k = 0; k < 9; k++) { g.fillStyle = grey(165); g.fillRect(x & 31, y & 31, 1, 1); x += r() < 0.5 ? 1 : -1; y += r() < 0.7 ? 1 : 0; }
  }
  speckle(g, w, h, r, 30, 230, 255);
  edge(g, w, h, 180, 255);
}));
// 🪨 石：一嚿嚿石磚 + 深色縫 + 粒
export const stoneTex = () => (T.stone ??= canvasTex(32, 32, (g, w, h) => {
  const r = rnd(17);
  g.fillStyle = grey(178);
  g.fillRect(0, 0, w, h);
  const rows = [0, 9, 17, 25, 32];
  for (let i = 0; i < rows.length - 1; i++) {
    let x = -Math.floor(r() * 8);
    while (x < w) {
      const bw = 7 + Math.floor(r() * 9);
      const v = 212 + Math.floor(r() * 40);
      g.fillStyle = grey(v);
      g.fillRect(x + 1, rows[i] + 1, bw - 1, rows[i + 1] - rows[i] - 1);
      g.fillStyle = grey(Math.min(255, v + 18));
      g.fillRect(x + 1, rows[i] + 1, bw - 1, 1);
      x += bw;
    }
  }
  speckle(g, w, h, r, 50, 185, 240);
  edge(g, w, h, 140);
}));
// 🧶 織紋（頸巾）：一行行 V 字
export const knitTex = () => (T.knit ??= canvasTex(16, 16, (g, w, h) => {
  g.fillStyle = grey(235);
  g.fillRect(0, 0, w, h);
  g.fillStyle = grey(190);
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { g.fillRect(x, y, 1, 2); g.fillRect(x + 1, y + 2, 1, 1); g.fillRect(x + 3, y, 1, 2); g.fillRect(x + 2, y + 2, 1, 1); }
  g.fillStyle = grey(255);
  g.fillRect(0, 7, w, 2);
  g.fillRect(0, 15, w, 1);
}));
// 👘 長袍布：細格 + 金邊花紋（淡）
export const robeTex = () => (T.robe ??= canvasTex(32, 32, (g, w, h) => {
  const r = rnd(29);
  g.fillStyle = grey(225);
  g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { g.fillStyle = grey(212); g.fillRect(0, y, w, 1); }
  speckle(g, w, h, r, 40, 200, 250);
  g.fillStyle = grey(255);
  for (let x = 2; x < w; x += 8) { g.fillRect(x, 3, 3, 1); g.fillRect(x + 1, 2, 1, 3); g.fillRect(x, h - 5, 3, 1); g.fillRect(x + 1, h - 6, 1, 3); }
  edge(g, w, h, 150);
}));
// 🐾 毛 + 邊（直間 + 深淺）
export const furEdgeTex = () => (T.fur ??= canvasTex(16, 16, (g, w, h) => {
  const r = rnd(11);
  g.fillStyle = grey(226);
  g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x++) {
    const len = 3 + Math.floor(r() * 7), y0 = Math.floor(r() * h);
    const v = r() < 0.5 ? 255 : 185 + Math.floor(r() * 30);
    g.fillStyle = grey(v);
    for (let k = 0; k < len; k++) g.fillRect(x, (y0 + k) % h, 1, 1);
  }
  g.fillStyle = grey(175);
  g.fillRect(0, h - 1, w, 1);
}));
// ⚠️ 黑黃警告斜紋（重複）
export const hazardTex2 = () => (T.haz ??= (() => {
  const t = canvasTex(32, 8, (g, w, h) => {
    g.fillStyle = '#ffc400';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1b1b';
    for (let x = -h; x < w + h; x += 8) for (let y = 0; y < h; y++) g.fillRect(x + y, y, 4, 1);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
})());
// 🔢 字牌（Boss 編號 / 警告字）
export function plateTex(text, bg = '#1d1d1d', fg = '#ffc400') {
  const key = `plate|${text}|${bg}|${fg}`;
  return (T[key] ??= canvasTex(64, 16, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.fillRect(1, 1, w - 2, 1);
    g.fillRect(1, h - 2, w - 2, 1);
    g.font = 'bold 11px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 1);
  }));
}
// 字牌物料（cache）
const PM = new Map();
export function plateMat(text, bg, fg) {
  const k = `${text}|${bg}|${fg}`;
  if (!PM.has(k)) PM.set(k, new THREE.MeshStandardMaterial({ map: plateTex(text, bg, fg), roughness: 0.5, emissive: 0xffffff, emissiveMap: plateTex(text, bg, fg), emissiveIntensity: 0.25 }));
  return PM.get(k);
}

// ---------- 換紋理 ----------
const SKIN = new Map();
const isGlow = (m) => m.isMeshBasicMaterial || (m.emissive && m.emissiveIntensity > 1.2 && m.emissive.getHex() !== 0);
export function autoTex(m) {
  if (m.metalness >= 0.45) return metalTex();
  if (m.roughness >= 0.95 && !m.flatShading) return furEdgeTex();
  return grainTex();
}
export function skin(root, pick = autoTex, skip = new Set()) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!m || Array.isArray(m) || skip.has(m) || !m.isMeshStandardMaterial || m.map || m.transparent || isGlow(m)) return;
    const tex = pick(m);
    if (!tex) return;
    const key = `${m.uuid}|${tex.uuid}`;
    let m2 = SKIN.get(key);
    if (!m2) {
      m2 = m.clone();
      m2.map = tex;
      SKIN.set(key, m2);
    }
    o.material = m2;
  });
  return root;
}
// 一舊物料直接加紋理（新開嘅物料用）
export const tmat = (color, tex, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, map: tex, ...o });
// 鉚釘一行
export function rivetRow(p, mat, x0, x1, y, z, n, s = 0.09) {
  for (let k = 0; k < n; k++) {
    const m = new THREE.Mesh(BOX, mat);
    m.scale.set(s, s, s * 0.6);
    m.position.set(n > 1 ? x0 + ((x1 - x0) * k) / (n - 1) : x0, y, z);
    p.add(m);
  }
}

// ---------- 會郁嘅細節 ----------
// 加多個每格叫嘅 fn（唔改原本嘅 animate）
export function withExtra(b, fn) {
  const base = b.animate;
  b.animate = (t, dt, A) => {
    base(t, dt, A);
    fn(t, dt, A || {});
  };
  return b;
}
// 方塊煙（排氣管）：pts = 出煙位（parent 本地），每個位 n 嚿；update(dt, rate, dark)
// 物料 opacity < 0.5 → 雕像唔會包埋（buildStatueGeo）
export function addSmoke(parent, pts, { n = 6, color = 0x6b6b6b, size = 0.26, rise = 2.2, drift = 0.8 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity: 0.45, depthWrite: false });
  const list = [];
  for (const p0 of pts) for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(BOX, mat);
    c.scale.setScalar(size);
    c.userData.keep = true;
    parent.add(c);
    list.push({ c, p0, k: i / n, spin: (i % 3) - 1 });
  }
  return {
    mat,
    update(dt, rate = 0.4, dark = 0) {
      mat.color.setHex(color).multiplyScalar(1 - dark * 0.45);
      for (const s of list) {
        s.k = (s.k + dt * rate) % 1;
        const k = s.k;
        s.c.position.set(s.p0[0] + Math.sin(k * 5 + s.spin) * 0.15 * k, s.p0[1] + k * rise, s.p0[2] - k * drift);
        s.c.scale.setScalar(size * (0.5 + k * 1.7));
        s.c.rotation.set(k * s.spin, k * 2 * s.spin, 0);
        s.c.visible = k < 0.96;
      }
    },
  };
}
