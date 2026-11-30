// 🎨 Plot Skins 工具（plotSkins.js／plotSkinsWinter.js／plotSkinsIndex.js 共用）
// 座標：地塊本地（中心 = PLOT.cx/cz，y = 地面），閘口喺北邊（-z）
// - ringPoints(step)：圍欄一圈嘅柱位（閘口留空）；postsAt／railsBetween／gatePillars／greeters 擺嘢
// - bake(src, out)：唔郁嘅 mesh 每隻物料焊做一個
// - floorCanvas(size, paint, glowOnly, seed)：地板 canvas，用「米」做單位畫（中心 0,0；畫布頂 = 北）
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLOT } from './hubShape.js';

export const PI = Math.PI;
export const R = PLOT.r;
export const GATE_A = Math.atan2(PLOT.gateZ - PLOT.cz, PLOT.gateX - PLOT.cx); // 閘口方向（北，-z）
export const PILLAR_X = PLOT.gateWidth / 2 + 0.2; // 閘口兩條大柱（同原本一樣）
export const START = (PILLAR_X + 0.55) / R; // 第一條柱離閘口幾遠（角度）
export const ARC = PI * 2 - START * 2;
export const GX = PLOT.gateX - PLOT.cx; // 閘口（地塊本地座標）
export const GZ = PLOT.gateZ - PLOT.cz;

// ======================== 細工具 ========================
export const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
export const glowM = (color, k = 1.6, extra = {}) => M(color, { emissive: color, emissiveIntensity: k, roughness: 0.35, ...extra });
export const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const RB = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
export function put(parent, geo, mat, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 圍欄一圈嘅柱位（閘口留空）：{ a, x, z, rot（本地 +z 向外）}
export function ringPoints(step) {
  const n = Math.max(2, Math.round((R * ARC) / step));
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const a = GATE_A + START + (k / n) * ARC;
    pts.push({ k, a, x: Math.cos(a) * R, z: Math.sin(a) * R, rot: Math.atan2(Math.cos(a), Math.sin(a)) });
  }
  return pts;
}
// 兩點之間嘅橫欄：fn(item, len) 喺本地 x 軸方向起（中心 0）
export function railsBetween(root, pts, fn) {
  const L = { x: GX - PILLAR_X, z: GZ };
  const Rr = { x: GX + PILLAR_X, z: GZ };
  const chain = [Rr, ...pts, L];
  for (let i = 0; i < chain.length - 1; i++) {
    const p = chain[i];
    const q = chain[i + 1];
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const len = Math.hypot(dx, dz);
    const item = new THREE.Group();
    item.position.set((p.x + q.x) / 2, 0, (p.z + q.z) / 2);
    item.rotation.y = Math.atan2(-dz, dx);
    fn(item, len, i);
    root.add(item);
  }
}
// 每條柱：fn(item, p) 本地 +z 向外
export function postsAt(root, pts, fn) {
  for (const p of pts) {
    const item = new THREE.Group();
    item.position.set(p.x, 0, p.z);
    item.rotation.y = p.rot;
    fn(item, p);
    root.add(item);
  }
}
// 閘口兩條大柱：fn(item, side)（side -1 左、+1 右；本地 +z 向北／出面）
export function gatePillars(root, fn) {
  for (const s of [-1, 1]) {
    const item = new THREE.Group();
    item.position.set(GX + s * PILLAR_X, 0, GZ);
    item.rotation.y = PI; // +z 向北
    fn(item, s);
    root.add(item);
  }
}
// 閘口外面兩邊嘅「迎賓」裝飾（企喺石路上，可以行穿）
export function greeters(root, fn) {
  for (const s of [-1, 1]) {
    const item = new THREE.Group();
    item.position.set(GX + s * 2.85, 0, GZ - 0.75);
    item.rotation.y = PI + s * 0.35; // 向北，微微向住入口
    fn(item, s);
    root.add(item);
  }
}
// 拱門（半圓，喺閘口平面）
export function archRing(root, mat, radius, y, tube, z = GZ) {
  const t = put(root, new THREE.TorusGeometry(radius, tube, 8, 28, PI), mat, GX, y, z);
  return t;
}
// 唔郁嘅 mesh 焊埋：每隻物料一個 mesh
export function bake(src, out) {
  src.updateMatrixWorld(true);
  const buckets = new Map();
  src.traverse((o) => {
    if (!o.isMesh) return;
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(o.matrixWorld);
    buckets.get(o.material).push(g);
    o.geometry.dispose();
  });
  for (const [material, geos] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), material);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    mesh.userData.noSnow = true;
    out.add(mesh);
    geos.forEach((g) => g.dispose());
  }
  return out;
}

// ======================== 地板（canvas，用「米」做單位畫，中心 = 地塊中心）========================
// 畫布頂 = 北邊（閘口）。paint(ctx, rand, glowOnly)
export function floorCanvas(size, paint, glowOnly = false, seed = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const m = size / (R * 2);
  ctx.setTransform(m, 0, 0, m, size / 2, size / 2);
  paint(ctx, seeded(seed), glowOnly);
  return c;
}
export const circle = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, PI * 2);
};
export function blob(ctx, rand, x, y, r, n = 6) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rand() * PI * 2;
    const d = rand() * r * 0.6;
    ctx.moveTo(x + Math.cos(a) * d + r * 0.6, y + Math.sin(a) * d);
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.45 + rand() * 0.35), 0, PI * 2);
  }
  ctx.fill();
}
export function star(ctx, x, y, r1, r2, n = 5, rot = -PI / 2) {
  ctx.beginPath();
  for (let i = 0; i <= n * 2; i++) {
    const a = rot + (i / (n * 2)) * PI * 2;
    const r = i % 2 ? r2 : r1;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}
export function snowflake(ctx, x, y, r, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * PI * 2;
    const ex = x + Math.cos(a) * r;
    const ey = y + Math.sin(a) * r;
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    for (const f of [0.5, 0.75]) {
      const bx = x + Math.cos(a) * r * f;
      const by = y + Math.sin(a) * r * f;
      for (const s of [-1, 1]) {
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + s * 0.7) * r * 0.28, by + Math.sin(a + s * 0.7) * r * 0.28);
      }
    }
  }
  ctx.stroke();
}
export const rnd = (rand, a, b) => a + rand() * (b - a);
export const inDisc = (rand, max = R) => {
  const a = rand() * PI * 2;
  const d = Math.sqrt(rand()) * max;
  return [Math.cos(a) * d, Math.sin(a) * d];
};

