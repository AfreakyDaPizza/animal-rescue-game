// 🪙 Biome 9 Dragon Midas 嘅美術（小朋友 2027-01-01）：金龍寶藏世界
// 每朵金雲上面 = 白雲石台 + 金邊，底下係一座倒轉金幣山；上面有金柱、開咗嘅寶箱、金葉樹、寶石、金杯、一疊疊金幣
// 頂雲 = Aurelion 嘅寶藏山（大金幣山、一圈金柱、大皇冠）；遠處浮住大金幣、金環、寶藏島；全部唔郁 → biomes.js 焊埋
import * as THREE from 'three';
import { box, cyl, mat, rand } from './kit.js';

export const MIDAS_CLOUD_STYLE = { top: 0xfff1c1, bottom: 0xc7861a, flat: 0.55, emissive: 0x5a3800 };
const GOLD = () => mat(0xffc107, { metal: 0.75, rough: 0.28, emissive: 0x4a3000, ei: 0.35 });
const GOLD_DARK = () => mat(0xc98a10, { metal: 0.7, rough: 0.35, emissive: 0x2a1800, ei: 0.3 });
const GOLD_LIGHT = () => mat(0xffe07a, { metal: 0.6, rough: 0.25, emissive: 0x6d4c00, ei: 0.35 });
const MARBLE = () => mat(0xf6ecd6, { rough: 0.45 });
const MARBLE_DARK = () => mat(0xe3d8c0, { rough: 0.5 });
const WOOD = () => mat(0x7a4a24, { flat: true });
const GEM = (k) => [mat(0xff1744, { emissive: 0xd50000, ei: 1.1, rough: 0.15, metal: 0.2 }), mat(0x00e676, { emissive: 0x00a152, ei: 1, rough: 0.15 }), mat(0x2979ff, { emissive: 0x1a3fcc, ei: 1.1, rough: 0.15 }), mat(0xe040fb, { emissive: 0x9c27b0, ei: 1, rough: 0.15 })][k % 4];

const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.07, 12);
function coin(p, x, y, z, rx = 0, rz = 0, s = 1) {
  const m = new THREE.Mesh(coinGeo, GOLD_LIGHT());
  m.scale.set(s, s, s);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  p.add(m);
}
function coinStack(p, x, y, z, n) {
  for (let k = 0; k < n; k++) coin(p, x + Math.sin(k * 2.3) * 0.03, y + 0.04 + k * 0.075, z + Math.cos(k * 1.7) * 0.03);
}
// 金幣山（半圓球，面頭散晒金幣）
function coinHill(p, x, y, z, r, seed = 1) {
  const h = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), GOLD());
  h.scale.y = 0.5;
  h.position.set(x, y, z);
  h.castShadow = true;
  p.add(h);
  let s = seed * 31 + 7;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const n = Math.round(6 + r * 5);
  for (let k = 0; k < n; k++) {
    const a = rnd() * Math.PI * 2;
    const q = Math.sqrt(rnd()) * 0.92;
    const hy = Math.sqrt(Math.max(0, 1 - q * q)) * r * 0.5;
    coin(p, x + Math.cos(a) * q * r, y + hy + 0.02, z + Math.sin(a) * q * r, (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.2);
  }
  if (r > 1.2) gemCluster(p, x + r * 0.2, y + r * 0.42, z - r * 0.1, 0.5, seed);
}
// 金柱（有坑紋 + 柱頭柱腳）
function pillar(p, x, y, z, h, broken = false) {
  box(p, 1.3, 0.35, 1.3, MARBLE_DARK(), x, y + 0.18, z);
  box(p, 1.05, 0.2, 1.05, GOLD(), x, y + 0.45, z);
  const hh = broken ? h * 0.6 : h;
  cyl(p, 0.42, 0.46, hh, MARBLE(), x, y + 0.55 + hh / 2, z, 12);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    box(p, 0.08, hh * 0.92, 0.08, GOLD(), x + Math.cos(a) * 0.44, y + 0.55 + hh / 2, z + Math.sin(a) * 0.44, { shadow: false });
  }
  if (!broken) {
    box(p, 1.1, 0.25, 1.1, GOLD(), x, y + 0.65 + hh, z);
    box(p, 1.35, 0.3, 1.35, MARBLE_DARK(), x, y + 0.92 + hh, z);
  } else box(p, 0.8, 0.2, 0.7, MARBLE(), x + 0.9, y + 0.1, z + 0.3, { ry: 0.6, rz: 0.2 });
}
// 開咗蓋嘅寶箱
function chest(p, x, y, z, ry) {
  const g = new THREE.Group();
  box(g, 1.5, 0.8, 1, WOOD(), 0, 0.4, 0);
  for (const sx of [-0.6, 0.6]) box(g, 0.12, 0.84, 1.04, GOLD(), sx, 0.42, 0);
  box(g, 1.54, 0.12, 1.04, GOLD(), 0, 0.78, 0);
  const lid = new THREE.Group();
  box(lid, 1.5, 0.45, 1, WOOD(), 0, 0.22, -0.5);
  box(lid, 1.54, 0.1, 1.04, GOLD(), 0, 0.42, -0.5);
  lid.position.set(0, 0.8, 0.5);
  lid.rotation.x = -1.9;
  g.add(lid);
  // 滿到瀉出嚟
  const heap = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), GOLD_LIGHT());
  heap.scale.set(1.15, 0.5, 0.75);
  heap.position.set(0, 0.8, 0);
  g.add(heap);
  gemCluster(g, 0.25, 0.95, 0.05, 0.3, 2);
  for (let k = 0; k < 6; k++) coin(g, -0.6 + k * 0.28, 0.04, 0.75 + Math.sin(k) * 0.2, 0.2, k);
  box(g, 0.2, 0.25, 0.06, GOLD_DARK(), 0, 0.6, 0.52);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
}
// 寶石堆
function gemCluster(p, x, y, z, s, seed = 0) {
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * s * (1 + (k % 2) * 0.5)), GEM(seed + k));
    m.scale.y = 1.6;
    m.position.set(x + Math.cos(k * 1.9 + seed) * 0.3 * s, y + 0.3 * s, z + Math.sin(k * 1.9 + seed) * 0.3 * s);
    m.rotation.set(Math.cos(k) * 0.4, k, Math.sin(k) * 0.4);
    m.castShadow = true;
    p.add(m);
  }
}
// 俾 Midas 摸過嘅金樹（金樹幹 + 一舊舊金葉）
function goldTree(p, x, y, z, s = 1) {
  box(p, 0.5 * s, 2.4 * s, 0.5 * s, GOLD_DARK(), x, y + 1.2 * s, z);
  box(p, 0.3 * s, 1.1 * s, 0.3 * s, GOLD_DARK(), x + 0.45 * s, y + 2.1 * s, z, { rz: -0.7 });
  box(p, 0.3 * s, 1 * s, 0.3 * s, GOLD_DARK(), x - 0.4 * s, y + 1.9 * s, z + 0.1 * s, { rz: 0.8 });
  const leaves = [GOLD(), GOLD_LIGHT(), mat(0xffd54f, { metal: 0.5, rough: 0.3, emissive: 0x8d6e00, ei: 0.4 })];
  for (let k = 0; k < 6; k++) {
    const w = (1.3 + (k % 3) * 0.35) * s;
    box(p, w, w * 0.8, w, leaves[k % 3], x + Math.cos(k * 1.3) * 0.8 * s, y + (2.8 + (k % 2) * 0.6) * s, z + Math.sin(k * 1.3) * 0.8 * s, { ry: k });
  }
  for (let k = 0; k < 3; k++) coin(p, x + Math.cos(k * 2.1) * 0.9 * s, y + 0.04, z + Math.sin(k * 2.1) * 0.9 * s, 0.1, k);
}
// 金杯
function goblet(p, x, y, z, s = 1) {
  cyl(p, 0.35 * s, 0.42 * s, 0.1 * s, GOLD(), x, y + 0.05 * s, z, 10);
  cyl(p, 0.08 * s, 0.1 * s, 0.6 * s, GOLD(), x, y + 0.4 * s, z, 8);
  cyl(p, 0.42 * s, 0.15 * s, 0.6 * s, GOLD(), x, y + 0.98 * s, z, 12);
  box(p, 0.14 * s, 0.14 * s, 0.06 * s, GEM(0), x, y + 0.98 * s, z + 0.3 * s);
}

export function midasTop(p, R, i, n) {
  // 頂：白雲石（金邊）
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.8, 0.9, 16), MARBLE());
  top.position.y = -0.45;
  top.receiveShadow = true;
  p.add(top);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.86, 0.14, 4, 24), GOLD());
  trim.rotation.x = Math.PI / 2;
  trim.position.y = -0.02;
  p.add(trim);
  const inlay = new THREE.Mesh(new THREE.RingGeometry(R * 0.32, R * 0.38, 24), GOLD());
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.y = 0.01;
  p.add(inlay);
  // 底：倒轉金幣山
  const under = new THREE.Mesh(new THREE.ConeGeometry(R * 0.82, R * 1.1, 12, 1), GOLD_DARK());
  under.rotation.x = Math.PI;
  under.position.y = -0.9 - R * 0.55;
  p.add(under);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + i;
    const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), GEM(k + i));
    gm.position.set(Math.cos(a) * R * 0.5, -1.5 - (k % 3) * 0.8, Math.sin(a) * R * 0.5);
    p.add(gm);
  }
  if (i === n - 1) return;
  const a0 = i * 2.3;
  const at = (k, r = 0.64) => [Math.cos(a0 + k) * R * r, Math.sin(a0 + k) * R * r];
  const kind = i % 4;
  {
    const [x, z] = at(0, 0.66);
    if (kind === 0 || kind === 2) pillar(p, x, 0, z, 4.2 + (i % 3), kind === 2);
    else goldTree(p, x, 0, z, 0.85);
  }
  {
    const [x, z] = at(2.1, 0.55);
    if (kind === 1) chest(p, x, 0, z, a0 + 2);
    else coinHill(p, x, 0, z, R * 0.2, i);
  }
  {
    const [x, z] = at(4.0, 0.6);
    if (kind === 3) chest(p, x, 0, z, a0);
    else if (i % 2) goblet(p, x, 0, z, 1.1);
    else goldTree(p, x, 0, z, 0.7);
    coinStack(p, x + 0.9, 0, z + 0.4, 3 + (i % 4));
  }
  const [gx, gz] = at(5.2, 0.5);
  gemCluster(p, gx, 0, gz, 0.8, i);
  for (let k = 0; k < 5; k++) {
    const [x, z] = at(1 + k * 1.2, 0.3 + (k % 2) * 0.35);
    coin(p, x, 0.04, z, 0, 0, 0.9);
  }
}

// 🪙 Aurelion 嘅寶藏山：一圈金柱 + 大金幣山 + 大皇冠 + 寶箱
export function midasHoard(p, R) {
  for (let k = 0; k < 8; k++) {
    const a = Math.PI * 0.2 + (k / 7) * Math.PI * 1.6;
    pillar(p, Math.cos(a) * R * 0.8, 0, Math.sin(a) * R * 0.8, 6.5, k === 3);
  }
  // 金幣山喺 Boss 後面（Boss 企喺中間，唔好俾金幣山遮住）
  coinHill(p, 0, 0, -R * 0.62, R * 0.26, 99);
  coinHill(p, R * 0.55, 0, -R * 0.2, R * 0.15, 17);
  coinHill(p, -R * 0.56, 0, -R * 0.15, R * 0.14, 23);
  // 大皇冠（打側擺喺金幣山上面）
  const crown = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xffc107, metalness: 0.75, roughness: 0.28, emissive: 0x4a3000, emissiveIntensity: 0.35, side: THREE.DoubleSide }));
  crown.add(ring);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.1, 4), GOLD());
    sp.position.set(Math.cos(a) * 1.5, 1.0, Math.sin(a) * 1.5);
    crown.add(sp);
    const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), GEM(k));
    gm.position.set(Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55);
    crown.add(gm);
  }
  crown.position.set(-R * 0.05, R * 0.13 + 1, -R * 0.62);
  crown.rotation.set(0.5, 0.3, 0.25);
  p.add(crown);
  chest(p, R * 0.3, 0, R * 0.45, Math.PI + 0.4);
  chest(p, -R * 0.35, 0, R * 0.48, Math.PI - 0.5);
  goblet(p, R * 0.05, 0, R * 0.6, 1.4);
}

// 🚪 閘：金拱門 + 金幣太陽 + 紅寶石
export function midasGate(p) {
  for (const s of [-1, 1]) pillar(p, s * 3.4, 0, 0, 7.2);
  box(p, 9, 0.8, 1.6, GOLD(), 0, 8.9, 0);
  box(p, 8.2, 0.5, 1.3, MARBLE_DARK(), 0, 9.55, 0);
  const sun = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 20), GOLD_LIGHT());
  sun.rotation.x = Math.PI / 2;
  sun.position.set(0, 10.6, 0);
  p.add(sun);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    box(p, 0.25, 0.7, 0.2, GOLD(), Math.cos(a) * 1.8, 10.6 + Math.sin(a) * 1.8, 0, { rz: a - Math.PI / 2 });
  }
  const ruby = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), GEM(0));
  ruby.position.set(0, 10.6, 0.3);
  p.add(ruby);
}

// ☁️ 遠處：浮空大金幣、金環、寶藏小島
export function midasSky(p, y0, y1) {
  const big = new THREE.CylinderGeometry(1, 1, 0.14, 24);
  for (let k = 0; k < 26; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(80, 160);
    const s = rand(3, 9);
    const m = new THREE.Mesh(big, k % 3 ? GOLD_LIGHT() : GOLD());
    m.scale.set(s, s, s);
    m.position.set(Math.cos(a) * r, rand(y0 - 20, y1 + 20), Math.sin(a) * r);
    m.rotation.set(Math.PI / 2 + rand(-0.6, 0.6), rand(0, 3), rand(-0.5, 0.5));
    p.add(m);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 6), GOLD_DARK());
    face.scale.set(s, s, s);
    face.position.copy(m.position);
    face.rotation.copy(m.rotation);
    p.add(face);
  }
  for (let k = 0; k < 8; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(110, 180);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rand(10, 20), 0.9, 6, 32), GOLD());
    ring.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    ring.rotation.set(rand(0, 3), rand(0, 3), 0);
    p.add(ring);
  }
  for (let k = 0; k < 10; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(70, 115);
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(4, 3, 1, 10), MARBLE());
    g.add(top);
    const foot = new THREE.Mesh(new THREE.ConeGeometry(3, 6, 10), GOLD_DARK());
    foot.rotation.x = Math.PI;
    foot.position.y = -3.5;
    g.add(foot);
    coinHill(g, 0, 0.5, 0, 2.2, k);
    if (k % 2) pillar(g, 2, 0.5, 1, 3.5, k % 4 === 1);
    g.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    p.add(g);
  }
}
export const MIDAS_PARTICLES = { color: 0xffe57f, size: 0.4, count: 280, drift: 'rise' };
