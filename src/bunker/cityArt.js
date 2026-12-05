// 🏙️ Frozen City 美術（Issue #33）：canvas 紋理、物料、幾何工具（city.js 用）
// 所有紋理即場畫（唔使外部圖）；物料全部共用（city.dispose() 先清）
//
// Builder：每段地圖收集晒啲方塊／形狀 → 每種物料合併做一個 Mesh（每段大約 8 個 draw call）
//   B.box(key, x0, x1, y0, y1, z0, z1, color, opts)  ← AABB 形式，同撞牆箱一模一樣（opts.col = false 就淨係樣）
//   B.geo(key, geometry, x, y, z, rotY, color, sx, sy, sz) ← 其他形狀（淨係樣）
//   B.solid({ x0, x1, y0, y1, z0, z1, ...flags })     ← 淨係撞牆（冇樣）

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- 隨機（固定 seed） ----------
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.int = (lo, hi) => Math.floor(lo + f() * (hi - lo + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  f.weighted = (pairs) => {
    let sum = 0;
    for (const [, w] of pairs) sum += w;
    let r = f() * sum;
    for (const [v, w] of pairs) if ((r -= w) <= 0) return v;
    return pairs[pairs.length - 1][0];
  };
  return f;
}

// ---------- 紋理 ----------
function tex(w, h, draw, { nearest = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (nearest) t.magFilter = THREE.NearestFilter;
  return t;
}
function speckle(ctx, w, h, n, colors, size = 2, r = Math.random) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)];
    ctx.fillRect(r() * w, r() * h, size, size);
  }
}

// 外牆：一格 = 4 米 × 4 米（一層），中間一隻窗（灰色底，用頂點顏色染色）
function facadeTexture() {
  const r = rng(77);
  return tex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d8d8d8';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 2600, ['#cfcfcf', '#e2e2e2', '#c4c4c4', '#dcdcdc'], 3, r);
    // 層與層之間嘅橫線（樓板邊）
    ctx.fillStyle = '#a9a9a9';
    ctx.fillRect(0, h - 14, w, 14);
    ctx.fillStyle = '#f4f8ff'; // 雪積喺樓板邊
    ctx.fillRect(0, h - 18, w, 5);
    // 窗
    const wx = 62, wy = 46, ww = 132, wh = 132;
    ctx.fillStyle = '#7d7d7d';
    ctx.fillRect(wx - 10, wy - 10, ww + 20, wh + 20); // 窗框
    const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
    g.addColorStop(0, '#1b2735');
    g.addColorStop(0.6, '#2f4459');
    g.addColorStop(1, '#9fb6cc');
    ctx.fillStyle = g;
    ctx.fillRect(wx, wy, ww, wh);
    // 結霜（窗角白色）
    for (let i = 0; i < 260; i++) {
      const cx = r() < 0.5 ? wx + r() * 30 : wx + ww - r() * 30;
      const cy = wy + wh - r() * 50;
      ctx.fillStyle = `rgba(235,245,255,${0.25 + r() * 0.5})`;
      ctx.fillRect(cx, cy, 3, 3);
    }
    // 窗格
    ctx.fillStyle = '#6f6f6f';
    ctx.fillRect(wx + ww / 2 - 4, wy, 8, wh);
    ctx.fillRect(wx, wy + wh / 2 - 4, ww, 8);
    // 反光
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.moveTo(wx + 10, wy + wh - 10);
    ctx.lineTo(wx + 60, wy + 10);
    ctx.lineTo(wx + 85, wy + 10);
    ctx.lineTo(wx + 35, wy + wh - 10);
    ctx.fill();
    // 窗台（積雪）
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(wx - 16, wy + wh + 10, ww + 32, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(wx - 16, wy + wh + 4, ww + 32, 7);
  });
}

// 馬路：u 橫跨成條路（24 米），v 每 24 米重複
function roadTexture() {
  const r = rng(91);
  return tex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#3b4148';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 9000, ['#353a40', '#41474e', '#2f3439', '#474d55'], 2, r);
    // 裂紋
    ctx.strokeStyle = 'rgba(20,22,26,0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      let x = r() * w, y = r() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (r() - 0.5) * 40;
        y += (r() - 0.5) * 40;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // 中間雙黃線
    ctx.fillStyle = '#d9b43a';
    ctx.fillRect(w / 2 - 9, 0, 6, h);
    ctx.fillRect(w / 2 + 3, 0, 6, h);
    // 白色虛線
    ctx.fillStyle = '#dfe3e6';
    for (const u of [0.25, 0.75]) for (let y = 0; y < h; y += 128) ctx.fillRect(u * w - 3, y + 20, 6, 64);
    // 路邊積雪（兩邊厚、中間薄）+ 車胎痕
    for (let i = 0; i < 2200; i++) {
      const edge = r() < 0.5 ? r() ** 2.2 * 0.22 : 1 - r() ** 2.2 * 0.22;
      ctx.fillStyle = `rgba(240,246,252,${0.35 + r() * 0.55})`;
      ctx.fillRect(edge * w, r() * h, 3 + r() * 6, 3 + r() * 6);
    }
    for (const u of [0.15, 0.35, 0.62, 0.86]) {
      ctx.fillStyle = 'rgba(230,238,246,0.22)';
      ctx.fillRect(u * w, 0, 22, h);
      ctx.fillStyle = 'rgba(40,45,50,0.45)';
      ctx.fillRect(u * w + 5, 0, 12, h);
    }
    // 結冰（淺藍反光）
    for (let i = 0; i < 6; i++) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
      g.addColorStop(0, 'rgba(190,225,255,0.45)');
      g.addColorStop(1, 'rgba(190,225,255,0)');
      ctx.save();
      ctx.translate(r() * w, r() * h);
      ctx.scale(1.8, 0.8);
      ctx.fillStyle = g;
      ctx.fillRect(-40, -40, 80, 80);
      ctx.restore();
    }
  });
}

// 雪地：每 8 米重複
function snowTexture() {
  const r = rng(5);
  return tex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eef3f9';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 3000, ['#e4ebf3', '#f7faff', '#dce5ef', '#ffffff'], 3, r);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(200,214,230,0.35)';
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * h, 10 + r() * 30, 4 + r() * 8, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// 行人路：方磚 + 雪
function pavingTexture() {
  const r = rng(13);
  return tex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9aa2aa';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = ['#a6adb5', '#9ba3ab', '#b0b7be'][Math.floor(r() * 3)];
        ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      }
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = `rgba(245,249,255,${0.4 + r() * 0.6})`;
      ctx.fillRect(r() * w, r() * h, 3 + r() * 5, 3 + r() * 5);
    }
  });
}

// 鐵絲網（alphaTest）
function fenceTexture() {
  return tex(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#c7cdd3';
    ctx.lineWidth = 3;
    for (let i = -64; i < 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 64, 64);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 64, 0);
      ctx.lineTo(i, 64);
      ctx.stroke();
    }
  });
}

// 招牌（一張大圖，每行一個招牌；SIGNS 個 index = 第幾行）
export const SIGNS = ['GUN SHOP', 'PHARMACY', 'SUPERMARKET', 'WAREHOUSE', 'HOTEL', 'CAFE', 'SAFE ZONE', 'APARTMENTS'];
const SIGN_STYLE = [
  { bg: '#1a0d0d', fg: '#ff3b30', glow: '#ff7b6b', icon: '🔫' },
  { bg: '#08180d', fg: '#33ff77', glow: '#9dffbd', icon: '✚' },
  { bg: '#0a1222', fg: '#43a7ff', glow: '#9bd0ff', icon: '🛒' },
  { bg: '#1c1708', fg: '#ffc928', glow: '#ffe38a', icon: '📦' },
  { bg: '#1d0a18', fg: '#ff5cc8', glow: '#ffb0e6', icon: '🛏' },
  { bg: '#1f1006', fg: '#ff9a3c', glow: '#ffc890', icon: '☕' },
  { bg: '#04170b', fg: '#3dff8b', glow: '#b6ffd2', icon: '⛑' },
  { bg: '#101826', fg: '#b9e4ff', glow: '#e8f6ff', icon: '🏢' },
];
function signAtlas() {
  return tex(1024, 1024, (ctx, w) => {
    SIGNS.forEach((text, i) => {
      const s = SIGN_STYLE[i];
      const y = i * 128;
      ctx.fillStyle = s.bg;
      ctx.fillRect(0, y, w, 128);
      ctx.strokeStyle = s.fg;
      ctx.lineWidth = 6;
      ctx.strokeRect(8, y + 8, w - 16, 112);
      ctx.font = 'bold 76px "Arial Black", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = s.glow;
      ctx.shadowBlur = 22;
      ctx.fillStyle = s.fg;
      ctx.fillText(`${s.icon} ${text}`, w / 2, y + 68);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillText(`${s.icon} ${text}`, w / 2, y + 66);
      // 積雪
      ctx.fillStyle = '#f2f7ff';
      for (let k = 0; k < 40; k++) ctx.fillRect(k * 26 + (k % 3) * 4, y + 4, 22, 6 + (k % 4) * 2);
    });
  });
}
export const signUV = (i) => ({ v0: 1 - (i + 1) / 8, v1: 1 - i / 8 });

// 一次性招牌（起點「SAFE ZONE ➜ 1 km」）
export function textSign(lines, { w = 1024, h = 512, bg = '#0b1a14', fg = '#3dff8b', border = '#3dff8b' } = {}) {
  const t = tex(w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = h / (lines.length + 1);
    lines.forEach((ln, i) => {
      ctx.font = `bold ${ln.size || 90}px "Arial Black", Arial, sans-serif`;
      ctx.shadowColor = ln.color || fg;
      ctx.shadowBlur = 24;
      ctx.fillStyle = ln.color || fg;
      ctx.fillText(ln.text, w / 2, step * (i + 1));
    });
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f2f7ff';
    for (let k = 0; k < 44; k++) ctx.fillRect(k * 24, 0, 20, 10 + (k % 5) * 3);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function flakeTexture() {
  const t = tex(32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });
  return t;
}

// ---------- 物料（共用） ----------
let MATS = null;
export function cityMaterials() {
  if (MATS) return MATS;
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, ...o });
  MATS = {
    solid: std({}),
    metal: std({ roughness: 0.45, metalness: 0.55 }),
    facade: std({ map: facadeTexture() }),
    road: std({ map: roadTexture(), roughness: 0.75 }),
    snow: std({ map: snowTexture(), roughness: 0.95 }),
    paving: std({ map: pavingTexture() }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    ice: std({ transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.1, depthWrite: false, emissive: 0x16384f, emissiveIntensity: 0.35 }),
    crystal: std({ transparent: true, opacity: 0.86, roughness: 0.12, metalness: 0.15, emissive: 0x2a7fb0, emissiveIntensity: 0.55 }),
    fence: new THREE.MeshStandardMaterial({ map: fenceTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6, vertexColors: true }),
    sign: new THREE.MeshBasicMaterial({ map: signAtlas(), toneMapped: false, vertexColors: true }),
    flake: new THREE.PointsMaterial({ map: flakeTexture(), size: 0.22, transparent: true, depthWrite: false, opacity: 0.9, color: 0xffffff }),
  };
  MATS.sign.map.wrapS = MATS.sign.map.wrapT = THREE.ClampToEdgeWrapping;
  return MATS;
}
export function disposeCityMaterials() {
  if (!MATS) return;
  for (const m of Object.values(MATS)) {
    m.map?.dispose();
    m.dispose();
  }
  MATS = null;
}

// ---------- 幾何 ----------
const _c = new THREE.Color();
function paint(geo, color) {
  _c.set(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = _c.r;
    arr[i * 3 + 1] = _c.g;
    arr[i * 3 + 2] = _c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
// 方塊 UV 跟尺寸（每 unit 米一格）；uOff/vOff 令相鄰嘅牆對齊
function scaleBoxUV(geo, w, h, d, unit, uOff = 0, vOff = 0) {
  const uv = geo.attributes.uv;
  const uu = Array.isArray(unit) ? unit[0] : unit;
  const vu = Array.isArray(unit) ? unit[1] : unit;
  for (let f = 0; f < 6; f++) {
    const su = (f < 2 ? d : w) / uu;
    const sv = (f === 2 || f === 3 ? d : h) / vu;
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * su + uOff, uv.getY(i) * sv + vOff);
    }
  }
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export class Builder {
  constructor() {
    this.parts = {};
    this.boxes = [];
  }
  push(key, geo) {
    (this.parts[key] ||= []).push(geo);
  }
  // AABB 方塊（同撞牆箱一樣大）
  box(key, x0, x1, y0, y1, z0, z1, color, o = {}) {
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (z1 < z0) [z0, z1] = [z1, z0];
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (w <= 0.001 || h <= 0.001 || d <= 0.001) return;
    const geo = new THREE.BoxGeometry(w, h, d);
    if (o.unit) scaleBoxUV(geo, w, h, d, o.unit, o.uOff || 0, o.vOff ?? y0 / (Array.isArray(o.unit) ? o.unit[1] : o.unit));
    geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.push(key, paint(geo, color));
    if (o.col !== false) this.solid({ x0, x1, y0, y1, z0, z1, climb: o.climb, noBullet: o.noBullet, glass: o.glass });
  }
  solid(b) {
    const box = { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: b.z0, z1: b.z1 };
    if (box.x1 < box.x0) [box.x0, box.x1] = [box.x1, box.x0];
    if (box.z1 < box.z0) [box.z0, box.z1] = [box.z1, box.z0];
    if (b.climb) box.climb = true;
    if (b.noBullet) box.noBullet = true;
    if (b.glass) box.glass = true;
    this.boxes.push(box);
    return box;
  }
  // 其他形狀（淨係樣）
  geo(key, geo, x, y, z, rotY = 0, color = 0xffffff, sx = 1, sy = 1, sz = 1, rotX = 0, rotZ = 0) {
    _e.set(rotX, rotY, rotZ);
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    geo.applyMatrix4(_m);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!geo.index) {
      const idx = [];
      for (let i = 0; i < geo.attributes.position.count; i++) idx.push(i);
      geo.setIndex(idx);
    }
    this.push(key, paint(geo, color));
  }
  // 喺 local 平面嘅矩形（貼牆招牌）：face = 'x+'|'x-'|'z+'|'z-'
  sign(i, cx, cy, cz, w, h, face) {
    const g = new THREE.PlaneGeometry(w, h);
    const { v0, v1 } = signUV(i);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) > 0.5 ? v1 : v0);
    const rot = { 'x+': Math.PI / 2, 'x-': -Math.PI / 2, 'z+': 0, 'z-': Math.PI }[face];
    this.geo('sign', g, cx, cy, cz, rot, 0xffffff);
  }
  // 合併 → 一個 Group
  build(mats) {
    const group = new THREE.Group();
    for (const [key, list] of Object.entries(this.parts)) {
      if (!list.length) continue;
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mats[key] || mats.solid);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      if (key === 'ice') mesh.renderOrder = 2;
      group.add(mesh);
    }
    this.parts = {};
    return group;
  }
}

// ---------- 細模型（全部加落 Builder） ----------
export const PALETTE = {
  facade: [0xa8665b, 0xc9b79c, 0x9aa3ad, 0x7fa3a8, 0x8b8f9c, 0xd8cfc0, 0x9c7b6a, 0x6f8a96, 0xb7a88f],
  car: [0x8b2e2e, 0x2e4a6b, 0x6b6b6b, 0xd0d0d0, 0x2f5d3a, 0xd4a017, 0x3c3c46, 0x7a3f6e, 0x4f6f86],
};
export const SNOW = 0xf4f8fd;
export const CONCRETE = 0xa7adb3;
export const DARK = 0x2a2e34;
export const RUST = 0x7a4a30;

// 汽車（中心 x,z；rotY 0 = 車頭向 -z）→ 回傳撞牆箱
export function car(B, r, x, z, rotY, kind = 'sedan') {
  const K = {
    sedan: { L: 4.4, W: 1.9, H: 1.45, cabin: 0.55 },
    suv: { L: 4.8, W: 2.0, H: 1.85, cabin: 0.62 },
    police: { L: 4.6, W: 1.95, H: 1.5, cabin: 0.55 },
    truck: { L: 7.5, W: 2.5, H: 3.0, cabin: 0.3 },
    bus: { L: 11.5, W: 2.6, H: 3.1, cabin: 1 },
  }[kind];
  const body = kind === 'police' ? 0xf0f0f0 : kind === 'truck' ? 0x4a5a3a : kind === 'bus' ? r.pick([0xd4a017, 0xb33a2e, 0x2e5d8a]) : r.pick(PALETTE.car);
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const put = (key, geo, lx, ly, lz, color, rx = 0, rz = 0) => B.geo(key, geo, x + lx * c + lz * s, ly, z - lx * s + lz * c, rotY, color, 1, 1, 1, rx, rz);
  const { L, W, H } = K;
  const icy = r.chance(0.35);
  if (kind === 'bus') {
    put('solid', new THREE.BoxGeometry(W, H - 0.5, L), 0, 0.5 + (H - 0.5) / 2, 0, body);
    put('solid', new THREE.BoxGeometry(W + 0.02, 0.9, L - 0.6), 0, 2.05, 0, 0x22303c); // 窗
    put('solid', new THREE.BoxGeometry(W + 0.1, 0.25, L + 0.05), 0, H + 0.1, 0, SNOW);
    put('glow', new THREE.BoxGeometry(1.6, 0.3, 0.05), 0, 2.75, -L / 2 - 0.02, 0xffb74d);
  } else if (kind === 'truck') {
    put('solid', new THREE.BoxGeometry(W, 1.9, 2.2), 0, 1.5, -L / 2 + 1.1, body); // 車頭
    put('solid', new THREE.BoxGeometry(W - 0.1, 0.7, 0.05), 0, 1.9, -L / 2 - 0.01, 0x22303c);
    put('solid', new THREE.BoxGeometry(W, 0.5, L - 2.3), 0, 0.85, 1.15, 0x3a4630); // 車斗
    put('solid', new THREE.BoxGeometry(W + 0.1, 1.9, L - 2.4), 0, 2.05, 1.15, 0x56664a); // 帆布
    put('solid', new THREE.BoxGeometry(W + 0.15, 0.2, L - 2.3), 0, 3.05, 1.15, SNOW);
    put('solid', new THREE.BoxGeometry(W + 0.05, 0.15, 2.1), 0, 2.5, -L / 2 + 1.1, SNOW);
  } else {
    put('solid', new THREE.BoxGeometry(W, 0.72, L), 0, 0.72, 0, body);
    const cl = L * K.cabin;
    put('solid', new THREE.BoxGeometry(W * 0.86, H - 1.08, cl), 0, 1.08 + (H - 1.08) / 2, 0.25, 0x263443);
    put('solid', new THREE.BoxGeometry(W * 0.88, 0.1, cl * 0.92), 0, H + 0.03, 0.25, SNOW);
    put('solid', new THREE.BoxGeometry(W * 0.95, 0.12, L * 0.24), 0, 1.13, -L * 0.36, SNOW); // 車頭積雪
    if (kind === 'police') {
      put('solid', new THREE.BoxGeometry(W + 0.01, 0.35, L * 0.4), 0, 0.75, 0.2, 0x1a1a1a);
      put('glow', new THREE.BoxGeometry(0.5, 0.16, 0.3), -0.3, H + 0.13, 0.25, 0xff2a2a);
      put('glow', new THREE.BoxGeometry(0.5, 0.16, 0.3), 0.3, H + 0.13, 0.25, 0x2a6bff);
    }
    if (r.chance(0.3)) for (const k of [-1, 1]) put('glow', new THREE.BoxGeometry(0.35, 0.16, 0.05), k * (W / 2 - 0.3), 0.85, -L / 2 - 0.01, 0xfff1c4);
    for (const k of [-1, 1]) put('glow', new THREE.BoxGeometry(0.3, 0.14, 0.05), k * (W / 2 - 0.3), 0.85, L / 2 + 0.01, 0xb0151b);
  }
  // 車轆
  const wheelGeo = () => new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10);
  const wz = kind === 'bus' ? [-L / 2 + 2, L / 2 - 2.2] : kind === 'truck' ? [-L / 2 + 1.2, L / 2 - 1.6] : [-L / 2 + 0.9, L / 2 - 0.9];
  for (const lz of wz) for (const k of [-1, 1]) put('solid', wheelGeo(), k * (W / 2 - 0.08), 0.38, lz, 0x18191c, 0, Math.PI / 2);
  // 冰封咗嘅車：成架車包住一層冰
  if (icy && kind !== 'bus' && kind !== 'truck') put('ice', new THREE.BoxGeometry(W + 0.5, H + 0.4, L + 0.5), 0, (H + 0.4) / 2, 0, 0xcfefff);
  // 撞牆箱 = 轉咗之後嘅外框
  const hw = Math.abs(c) * W / 2 + Math.abs(s) * L / 2;
  const hl = Math.abs(s) * W / 2 + Math.abs(c) * L / 2;
  const top = kind === 'bus' || kind === 'truck' ? H + 0.2 : H + 0.08;
  return B.solid({ x0: x - hw * 0.92, x1: x + hw * 0.92, y0: 0, y1: top, z0: z - hl * 0.95, z1: z + hl * 0.95 });
}

// 方塊結冰樹（樹幹撞得到）
export function tree(B, r, x, z, scale = 1) {
  const h = 3 * scale;
  B.box('solid', x - 0.25 * scale, x + 0.25 * scale, 0, h, z - 0.25 * scale, z + 0.25 * scale, 0x4b3a2e);
  const layers = 3;
  for (let i = 0; i < layers; i++) {
    const w = (2.6 - i * 0.7) * scale;
    const y = h - 0.4 * scale + i * 1.1 * scale;
    B.box('solid', x - w / 2, x + w / 2, y, y + 1 * scale, z - w / 2, z + w / 2, r.pick([0x2f5b45, 0x2a5040, 0x356550]), { col: false });
    B.box('solid', x - w / 2 - 0.05, x + w / 2 + 0.05, y + 0.85 * scale, y + 1.15 * scale, z - w / 2 - 0.05, z + w / 2 + 0.05, SNOW, { col: false });
  }
  if (r.chance(0.5)) icicleRow(B, r, x - 1.2 * scale, z - 1.3 * scale, x + 1.2 * scale, z - 1.3 * scale, h - 0.4 * scale, 0.5);
}

// 一排冰柱（由 (x0,z0) 去 (x1,z1)，喺 y 掛落嚟）
export function icicleRow(B, r, x0, z0, x1, z1, y, maxLen = 1.2) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(2, Math.floor(len / 0.45));
  for (let i = 0; i < n; i++) {
    if (r() < 0.3) continue;
    const t = (i + r() * 0.6) / n;
    const l = 0.25 + r() * maxLen;
    B.geo('ice', new THREE.ConeGeometry(0.07 + r() * 0.06, l, 5), x0 + (x1 - x0) * t, y - l / 2, z0 + (z1 - z0) * t, r() * 3, 0xd8f3ff, 1, 1, 1, Math.PI, 0);
  }
}

// 冰晶簇（大冰晶由地面生出嚟）→ 撞牆箱
export function crystals(B, r, x, z, size = 1) {
  const n = 4 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const h = (1.2 + r() * 2.8) * size;
    const a = r() * Math.PI * 2;
    const d = r() * 0.9 * size;
    B.geo('crystal', new THREE.OctahedronGeometry(0.5, 0), x + Math.cos(a) * d, h * 0.42, z + Math.sin(a) * d, r() * 3, r.pick([0x9fe3ff, 0x7fd0ff, 0xc8f1ff, 0xa8c8ff]), 0.5 * size, h, 0.5 * size, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5);
  }
  return B.solid({ x0: x - 1.1 * size, x1: x + 1.1 * size, y0: 0, y1: 2.6 * size, z0: z - 1.1 * size, z1: z + 1.1 * size });
}

// 雪堆（淨係樣；矮）
export function snowMound(B, r, x, z, s = 1) {
  B.geo('solid', new THREE.SphereGeometry(1, 8, 5), x, -0.1, z, r() * 3, SNOW, (1.2 + r()) * s, (0.35 + r() * 0.25) * s, (0.9 + r() * 0.7) * s);
}

// 街燈（on = 着緊）
export function streetLamp(B, x, z, facing, on) {
  B.box('metal', x - 0.12, x + 0.12, 0, 6, z - 0.12, z + 0.12, 0x3a3f46);
  const ax = x + facing * 1.2;
  B.box('metal', Math.min(x, ax), Math.max(x, ax), 5.8, 6.0, z - 0.08, z + 0.08, 0x3a3f46, { col: false });
  B.box(on ? 'glow' : 'solid', ax - 0.35, ax + 0.35, 5.55, 5.8, z - 0.25, z + 0.25, on ? 0xffe0a8 : 0x555a60, { col: false });
  B.box('solid', ax - 0.4, ax + 0.4, 6.0, 6.12, z - 0.3, z + 0.3, SNOW, { col: false });
}

// 混凝土路障（沿 x 或 z）
export function jersey(B, x, z, alongX, len = 3) {
  const hx = alongX ? len / 2 : 0.35, hz = alongX ? 0.35 : len / 2;
  B.box('solid', x - hx, x + hx, 0, 0.45, z - hz, z + hz, 0xb3b6b9);
  const ix = alongX ? hx : 0.18, iz = alongX ? 0.18 : hz;
  B.box('solid', x - ix, x + ix, 0.45, 1.05, z - iz, z + iz, 0xb3b6b9, { col: false });
  B.solid({ x0: x - hx, x1: x + hx, y0: 0, y1: 1.05, z0: z - hz, z1: z + hz });
  B.box('solid', x - ix - 0.01, x + ix + 0.01, 0.7, 0.85, z - iz - 0.01, z + iz + 0.01, 0xe8742a, { col: false });
  B.box('solid', x - ix, x + ix, 1.05, 1.15, z - iz, z + iz, SNOW, { col: false });
}

// 沙包牆
export function sandbags(B, r, x, z, alongX, len = 4) {
  const n = Math.max(2, Math.round(len / 0.9));
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < n - (row % 2); i++) {
      const t = -len / 2 + (i + 0.5 + (row % 2) * 0.5) * (len / n);
      const px = alongX ? x + t : x, pz = alongX ? z : z + t;
      B.geo('solid', new THREE.BoxGeometry(0.85, 0.32, 0.5), px, 0.16 + row * 0.32, pz, alongX ? 0 : Math.PI / 2, r.pick([0x9b8a62, 0x8f7f58, 0xa69468]));
    }
  const hx = alongX ? len / 2 : 0.3, hz = alongX ? 0.3 : len / 2;
  B.box('solid', x - hx, x + hx, 0.96, 1.08, z - hz, z + hz, SNOW, { col: false });
  B.solid({ x0: x - hx, x1: x + hx, y0: 0, y1: 1.08, z0: z - hz, z1: z + hz });
}

// 燒緊嘢嘅油桶（暖光）
export function fireBarrel(B, x, z) {
  B.geo('metal', new THREE.CylinderGeometry(0.4, 0.4, 1, 10), x, 0.5, z, 0, RUST);
  B.geo('glow', new THREE.ConeGeometry(0.3, 0.8, 6), x, 1.35, z, 0, 0xff8a2a);
  B.geo('glow', new THREE.ConeGeometry(0.18, 0.55, 6), x + 0.08, 1.3, z - 0.05, 1, 0xffd36a);
  B.solid({ x0: x - 0.4, x1: x + 0.4, y0: 0, y1: 1, z0: z - 0.4, z1: z + 0.4 });
}

// 鐵絲網（沿 x 或 z）；子彈穿過
export function chainFence(B, x0, z0, x1, z1, h = 3) {
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const g = new THREE.PlaneGeometry(len, h);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * len, uv.getY(k) * h);
  B.geo('fence', g, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, alongX ? 0 : Math.PI / 2, 0xcfd6dc);
  const n = Math.ceil(len / 3);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
    B.box('metal', px - 0.06, px + 0.06, 0, h + 0.1, pz - 0.06, pz + 0.06, 0x6d747c, { col: false });
  }
  // 頂嘅鐵蒺藜（螺旋）
  for (let i = 0; i < len; i += 0.6) {
    const t = i / len;
    B.geo('metal', new THREE.TorusGeometry(0.22, 0.02, 4, 8), x0 + (x1 - x0) * t, h + 0.25, z0 + (z1 - z0) * t, alongX ? Math.PI / 2 : 0, 0x9aa1a8);
  }
  B.solid({ x0: Math.min(x0, x1) - (alongX ? 0 : 0.1), x1: Math.max(x0, x1) + (alongX ? 0 : 0.1), y0: 0, y1: h + 0.5, z0: Math.min(z0, z1) - (alongX ? 0.1 : 0), z1: Math.max(z0, z1) + (alongX ? 0.1 : 0), noBullet: true });
}
