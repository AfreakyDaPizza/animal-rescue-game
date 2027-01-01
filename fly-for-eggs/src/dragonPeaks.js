// 🐉 Biome 8 Dragon Peaks 嘅美術（小朋友 2027-01-01）：雲海上面嘅尖石山峰、龍巢、龍骨、龍鱗、風旗
// 每朵雲 = 一座倒轉嘅尖石山（頂平、積雪），上面有石尖、龍巢、骨、插喺地嘅鱗片、畀風吹彎嘅松樹、風旗
// 頂雲 = Stormcrag Wyvern 嘅風暴巢；遠處一圈雪頂大山 + 浮空石；全部唔郁 → biomes.js 焊埋（風粒子喺 biomes.js 郁）
import * as THREE from 'three';
import { box, mat, rand } from './kit.js';

export const PEAKS_CLOUD_STYLE = { top: 0xf3e9f7, bottom: 0x4b3f6e, flat: 0.5, emissive: 0x2a2248 };
const ROCK = () => mat(0x5b6270, { flat: true, rough: 0.95 });
const ROCK_DARK = () => mat(0x3c414d, { flat: true, rough: 0.95 });
const ROCK_LIGHT = () => mat(0x808897, { flat: true, rough: 0.9 });
const SNOW = () => mat(0xf6f8ff, { flat: true, rough: 0.8 });
const BONE = () => mat(0xe8e0c8, { flat: true, rough: 0.7 });
const TWIG = () => mat(0x6b4a2f, { flat: true });
const SCALE = (k) => [mat(0x40c4ff, { flat: true, emissive: 0x0277bd, ei: 0.6, rough: 0.3, metal: 0.4 }), mat(0x7e57c2, { flat: true, emissive: 0x4527a0, ei: 0.5, rough: 0.3, metal: 0.4 }), mat(0x26a69a, { flat: true, emissive: 0x00695c, ei: 0.5, rough: 0.3, metal: 0.4 })][k % 3];
const FLAG = (k) => mat([0xe53935, 0xffca28, 0x43a047, 0x1e88e5, 0xf5f5f5][k % 5], { flat: true });

// 有凹凸嘅石錐（尖石山、倒轉山腳都用）
const geoCache = new Map();
function jaggedCone(r, h, seg, seed, down = false) {
  const k = `${r.toFixed(2)}|${h.toFixed(2)}|${seg}|${seed}|${down}`;
  if (geoCache.has(k)) return geoCache.get(k);
  const g = new THREE.ConeGeometry(r, h, seg, 3);
  const pos = g.attributes.position;
  let s = seed * 7919 + 13;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const cache = new Map();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (!cache.has(key)) cache.set(key, [(rnd() - 0.5) * r * 0.35, (rnd() - 0.5) * h * 0.08, (rnd() - 0.5) * r * 0.35]);
    const [dx, dy, dz] = cache.get(key);
    const top = y > h / 2 - 0.01;
    pos.setXYZ(i, x + (top ? 0 : dx), y + (top ? 0 : dy), z + (top ? 0 : dz));
  }
  if (down) g.rotateX(Math.PI);
  g.computeVertexNormals();
  geoCache.set(k, g);
  return g;
}

// 石尖：高石錐 + 雪帽
function spire(p, x, y, z, h, seed, snow = true) {
  const r = h * 0.28;
  const m = new THREE.Mesh(jaggedCone(r, h, 6, seed), seed % 3 ? ROCK() : ROCK_DARK());
  m.position.set(x, y + h / 2, z);
  m.rotation.y = seed;
  m.castShadow = true;
  p.add(m);
  if (snow) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.3, 6), SNOW());
    c.position.set(x, y + h * 0.86, z);
    c.rotation.y = seed;
    p.add(c);
  }
}
// 龍巢：樹枝圈 + 鱗片 + 骨
function nest(p, x, y, z, s = 1) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1 * s, 0.38 * s, 5, 12), TWIG());
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, y + 0.3 * s, z);
  ring.castShadow = true;
  p.add(ring);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    box(p, 1.4 * s, 0.1 * s, 0.1 * s, TWIG(), x + Math.cos(a) * 1.1 * s, y + 0.55 * s, z + Math.sin(a) * 1.1 * s, { ry: -a + 1.2, rz: 0.3 });
  }
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.9 * s, 0.7 * s, 0.2 * s, 10), mat(0x8d6e4f, { flat: true }));
  floor.position.set(x, y + 0.12 * s, z);
  p.add(floor);
  for (let k = 0; k < 4; k++) scaleShard(p, x + Math.cos(k * 1.9) * 0.45 * s, y + 0.22 * s, z + Math.sin(k * 1.9) * 0.45 * s, 0.45 * s, k, 1.2);
  box(p, 0.9 * s, 0.12 * s, 0.12 * s, BONE(), x + 0.2 * s, y + 0.3 * s, z - 0.3 * s, { ry: 0.7 });
}
// 插喺地上嘅龍鱗（發光六角片）
const hexGeo = new THREE.CylinderGeometry(1, 1, 0.12, 6);
function scaleShard(p, x, y, z, s, k, tilt = 0.5) {
  const m = new THREE.Mesh(hexGeo, SCALE(k));
  m.scale.set(s, 1, s * 1.3);
  m.position.set(x, y + s * 0.6, z);
  m.rotation.set(Math.PI / 2 - tilt, k * 1.3, 0);
  m.castShadow = true;
  p.add(m);
}
// 龍骨：肋骨拱 + 脊骨
function ribs(p, x, y, z, ry, s = 1) {
  const g = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.2 * s * (1 - k * 0.1), 0.1 * s, 4, 10, Math.PI), BONE());
    arc.position.set(0, 0, -k * 0.55 * s);
    arc.castShadow = true;
    g.add(arc);
  }
  box(g, 0.2 * s, 0.2 * s, 3 * s, BONE(), 0, 1.15 * s, -1.1 * s, { rx: 0.08 });
  // 骷髏頭
  box(g, 0.8 * s, 0.6 * s, 0.9 * s, BONE(), 0, 0.35 * s, 0.9 * s, { rx: 0.2 });
  box(g, 0.5 * s, 0.3 * s, 0.7 * s, BONE(), 0, 0.2 * s, 1.6 * s, { rx: 0.2 });
  for (const sd of [-1, 1]) {
    box(g, 0.18 * s, 0.18 * s, 0.1 * s, mat(0x1b1b1b), sd * 0.22 * s, 0.45 * s, 1.36 * s);
    box(g, 0.1 * s, 0.1 * s, 0.8 * s, BONE(), sd * 0.3 * s, 0.75 * s, 0.5 * s, { rx: -0.6 });
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
}
// 畀風吹彎嘅松樹
function windPine(p, x, y, z, s = 1, ry = 0) {
  const g = new THREE.Group();
  box(g, 0.35 * s, 2.2 * s, 0.35 * s, TWIG(), 0, 1.1 * s, 0, { rz: -0.18 });
  for (let k = 0; k < 3; k++) {
    const w = (2.2 - k * 0.55) * s;
    box(g, w, 0.55 * s, w * 0.7, mat(0x2e4d3a, { flat: true }), 0.35 * s + k * 0.12 * s, (1.4 + k * 0.6) * s, 0, { rz: -0.15 });
    box(g, w * 0.7, 0.14 * s, w * 0.5, SNOW(), 0.2 * s + k * 0.12 * s, (1.72 + k * 0.6) * s, 0, { rz: -0.15 });
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
}
// 風旗：兩條柱中間一串彩色細旗
function flags(p, x1, z1, x2, z2, y, seed) {
  box(p, 0.12, 2.4, 0.12, TWIG(), x1, y + 1.2, z1);
  box(p, 0.12, 2.4, 0.12, TWIG(), x2, y + 1.2, z2);
  const n = 7;
  const ry = Math.atan2(-(z2 - z1), x2 - x1);
  for (let k = 0; k < n; k++) {
    const q = (k + 0.5) / n;
    const sag = Math.sin(q * Math.PI) * 0.45;
    box(p, 0.34, 0.42, 0.03, FLAG(k + seed), x1 + (x2 - x1) * q, y + 2.1 - sag, z1 + (z2 - z1) * q, { ry, rx: 0.25, shadow: false });
  }
}

export function peaksTop(p, R, i, n) {
  // 頂：平石台（八角）+ 邊位雪
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.74, 1, 8), ROCK_LIGHT());
  top.position.y = -0.5;
  top.rotation.y = i;
  top.receiveShadow = true;
  p.add(top);
  const snowCap = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.62, R * 0.66, 0.12, 8), SNOW());
  snowCap.position.y = 0.02;
  snowCap.rotation.y = i;
  snowCap.receiveShadow = true;
  p.add(snowCap);
  // 倒轉尖石山腳（穿過雲底）
  const foot = new THREE.Mesh(jaggedCone(R * 0.78, R * 1.6, 7, i + 3, true), ROCK());
  foot.position.y = -1 - R * 0.8;
  p.add(foot);
  const foot2 = new THREE.Mesh(jaggedCone(R * 0.32, R * 0.9, 5, i + 9, true), ROCK_DARK());
  foot2.position.set(R * 0.35, -1.5 - R * 0.6, -R * 0.2);
  p.add(foot2);
  if (i === n - 1) return;
  // 邊位石尖（唔擋中間，蛋喺中間出）
  const a0 = i * 1.7;
  const edge = (k, r = 0.68) => [Math.cos(a0 + k) * R * r, Math.sin(a0 + k) * R * r];
  for (let k = 0; k < 2 + (i % 2); k++) {
    const [x, z] = edge(k * 2.1 + 0.4, 0.74);
    spire(p, x, 0, z, rand(3.2, 5.5), i * 3 + k);
  }
  const [x1, z1] = edge(1.3, 0.55);
  const kind = i % 4;
  if (kind === 0) nest(p, x1, 0, z1, 0.9);
  else if (kind === 1) ribs(p, x1, 0, z1, a0, 0.8);
  else if (kind === 2) windPine(p, x1, 0, z1, 0.9, a0);
  else {
    const [x2, z2] = edge(2.6, 0.6);
    flags(p, x1, z1, x2, z2, 0, i);
  }
  const [x3, z3] = edge(3.6, 0.6);
  scaleShard(p, x3, 0, z3, 0.55, i);
  scaleShard(p, x3 + 0.7, 0, z3 - 0.3, 0.4, i + 1, 0.9);
  if (i % 3 === 1) windPine(p, -x3 * 0.9, 0, -z3 * 0.9, 0.7, a0 + 2);
  // 細石仔
  for (let k = 0; k < 3; k++) {
    const [x, z] = edge(4.5 + k * 0.5, 0.45 + k * 0.1);
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.25, 0.5)), ROCK_DARK());
    r.position.set(x, 0.15, z);
    p.add(r);
  }
}

// 🌩️ Stormcrag Wyvern 嘅風暴巢：一圈大石尖 + 大龍巢 + 大龍骨 + 水晶避雷針
export function wyvernAerie(p, R) {
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * 0.15 + (k / 8) * Math.PI * 1.7;
    spire(p, Math.cos(a) * R * 0.8, 0, Math.sin(a) * R * 0.8, 6 + (k % 3) * 2.2, 40 + k);
  }
  nest(p, 0, 0, -R * 0.35, 2.2);
  ribs(p, R * 0.42, 0, R * 0.1, 0.9, 1.3);
  const rod = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), mat(0x80d8ff, { emissive: 0x40c4ff, ei: 1.6, rough: 0.2 }));
  rod.scale.set(0.6, 3, 0.6);
  rod.position.set(-R * 0.5, 6.5, -R * 0.1);
  p.add(rod);
  spire(p, -R * 0.5, 0, -R * 0.1, 4, 77, false);
  for (let k = 0; k < 6; k++) scaleShard(p, Math.cos(k) * R * 0.4, 0, Math.sin(k) * R * 0.4 + 1, 0.7, k, 0.8);
  flags(p, -R * 0.2, R * 0.55, R * 0.25, R * 0.6, 0, 3);
}

// 🚪 閘：兩條龍頭石柱
export function peaksGate(p) {
  const eye = mat(0x80d8ff, { emissive: 0x40c4ff, ei: 2 });
  for (const s of [-1, 1]) {
    box(p, 1.8, 7, 1.8, ROCK(), s * 3.4, 3.5, 0);
    box(p, 2.2, 0.6, 2.2, ROCK_DARK(), s * 3.4, 0.3, 0);
    // 龍頭
    box(p, 1.6, 1.3, 2.4, ROCK_LIGHT(), s * 3.4, 7.7, 0.4);
    box(p, 1.1, 0.7, 1.2, ROCK_LIGHT(), s * 3.4, 7.5, 1.9);
    box(p, 0.3, 0.3, 0.1, eye, s * 3.4 + 0.45, 8.05, 1.62);
    box(p, 0.3, 0.3, 0.1, eye, s * 3.4 - 0.45, 8.05, 1.62);
    box(p, 0.25, 0.25, 1.6, BONE(), s * 3.4 + 0.5, 8.6, -0.5, { rx: -0.5 });
    box(p, 0.25, 0.25, 1.6, BONE(), s * 3.4 - 0.5, 8.6, -0.5, { rx: -0.5 });
    box(p, 1.3, 0.2, 1.3, SNOW(), s * 3.4, 8.45, 0);
  }
  box(p, 8.6, 0.9, 1.4, ROCK_DARK(), 0, 9.3, 0);
  flags(p, -2.6, 0.5, 2.6, 0.5, 6.2, 1);
}

// 🏔️ 遠處一圈雪頂大山 + 浮空石
export function peaksSky(p, y0, y1) {
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + rand(-0.15, 0.15);
    const r = rand(130, 190);
    const h = rand(70, 150);
    const y = y0 + (k % 4) * (y1 - y0) * 0.28 - 20;
    const m = new THREE.Mesh(jaggedCone(h * 0.45, h, 7, 100 + k), k % 2 ? ROCK() : ROCK_DARK());
    m.position.set(Math.cos(a) * r, y + h / 2, Math.sin(a) * r);
    p.add(m);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.2, h * 0.34, 7), SNOW());
    cap.position.set(Math.cos(a) * r, y + h * 0.86, Math.sin(a) * r);
    p.add(cap);
    const root = new THREE.Mesh(jaggedCone(h * 0.4, h * 0.7, 6, 200 + k, true), ROCK_DARK());
    root.position.set(Math.cos(a) * r, y - h * 0.35, Math.sin(a) * r);
    p.add(root);
  }
  for (let k = 0; k < 14; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(75, 120);
    const s = rand(2, 5);
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.8, s * 0.4, 7), ROCK_LIGHT());
    g.add(top);
    const foot = new THREE.Mesh(jaggedCone(s * 0.8, s * 2.2, 6, 300 + k, true), ROCK());
    foot.position.y = -s * 1.2;
    g.add(foot);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.92, s, 0.2, 7), SNOW());
    cap.position.y = s * 0.2;
    g.add(cap);
    g.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    p.add(g);
  }
}
export const PEAKS_PARTICLES = { color: 0xeef3ff, size: 0.45, count: 240, drift: 'swirl' };
