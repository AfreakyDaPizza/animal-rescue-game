// 🏔️ Biome 5 Frosty Peaks 嘅美術：白冰雲、雪島、冰崖、雪松、冰晶、雪屋、雪人、冰刺；頂雲 = Grand Yeti 嘅冰王座
// 全部唔郁 → biomes.js 焊埋（雪花粒子喺 biomes.js 郁）
import * as THREE from 'three';
import { box, cyl, mat, rand } from './kit.js';

export const FROSTY_CLOUD_STYLE = { top: 0xffffff, bottom: 0x8fb8e8, flat: 0.6, emissive: 0x9fc6ee };
const SNOW = () => mat(0xf4f9ff, { flat: true });
const ICE = () => mat(0x9fe3ff, { flat: true, emissive: 0x2a8cc8, ei: 0.4, rough: 0.2 });
const ICE_DARK = () => mat(0x5f9fd0, { flat: true });

function snowPine(p, x, y, z, s = 1) {
  box(p, 0.5 * s, 1.6 * s, 0.5 * s, mat(0x5d4037), x, y + 0.8 * s, z);
  for (let k = 0; k < 4; k++) {
    const w = (3 - k * 0.65) * s;
    box(p, w, 0.8 * s, w, mat(0x1b5e20, { flat: true }), x, y + (1.6 + k * 0.8) * s, z, { ry: k * 0.4 });
    box(p, w * 0.9, 0.22 * s, w * 0.9, SNOW(), x, y + (2.0 + k * 0.8) * s, z, { ry: k * 0.4 });
  }
}
function crystal(p, x, y, z, s = 1) {
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5 * s), ICE());
    m.scale.set(0.6, 2.2, 0.6);
    m.position.set(x + Math.cos(k * 1.7) * 0.45 * s, y + 0.9 * s, z + Math.sin(k * 1.7) * 0.45 * s);
    m.rotation.set(Math.cos(k) * 0.35, k, Math.sin(k) * 0.35);
    m.castShadow = true;
    p.add(m);
  }
}
function igloo(p, x, y, z, ry) {
  const d = new THREE.Mesh(new THREE.SphereGeometry(1.8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), SNOW());
  d.position.set(x, y, z);
  p.add(d);
  const g = new THREE.Group();
  box(g, 1.2, 1.1, 1.4, SNOW(), 0, 0.55, 1.6);
  box(g, 0.8, 0.8, 0.2, mat(0x263238), 0, 0.45, 2.31);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
}
function snowman(p, x, y, z) {
  for (const [r, h] of [[0.75, 0.7], [0.55, 1.7], [0.4, 2.45]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), SNOW());
    b.position.set(x, y + h, z);
    p.add(b);
  }
  box(p, 0.12, 0.12, 0.5, mat(0xff7043), x, y + 2.45, z + 0.55);
  box(p, 0.6, 0.5, 0.6, mat(0x212121), x, y + 2.95, z);
}

export function frostyTop(p, R, i, n) {
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.7, 0.9, 16), SNOW());
  top.position.y = -0.45;
  top.receiveShadow = true;
  p.add(top);
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.15, R * 0.7, 8), ICE_DARK());
  cliff.position.y = -0.9 - R * 0.35;
  p.add(cliff);
  // 底下冰柱
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + i;
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.35, rand(1.5, 3.5), 5), ICE());
    ic.rotation.x = Math.PI;
    ic.position.set(Math.cos(a) * R * 0.6, -1.8, Math.sin(a) * R * 0.6);
    p.add(ic);
  }
  if (i === n - 1) return;
  const a0 = i * 1.4;
  const at = (k, r = 0.6) => [Math.cos(a0 + k * 2.1) * R * r, Math.sin(a0 + k * 2.1) * R * r];
  {
    const [x, z] = at(0);
    snowPine(p, x, 0, z, 0.8 + (i % 3) * 0.15);
  }
  const [x1, z1] = at(1, 0.55);
  if (i % 4 === 0) igloo(p, x1, 0, z1, -(a0 + 2.1));
  else if (i % 4 === 1) crystal(p, x1, 0, z1, 1.2);
  else if (i % 4 === 2) snowman(p, x1, 0, z1);
  else snowPine(p, x1, 0, z1, 0.6);
  const [x2, z2] = at(2, 0.6);
  crystal(p, x2, 0, z2, 0.7);
  for (let k = 0; k < 3; k++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(rand(0.5, 1), 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), SNOW());
    s.position.set(rand(-R, R) * 0.45, 0, rand(-R, R) * 0.45);
    s.scale.y = 0.5;
    p.add(s);
  }
}

// 👑 Grand Yeti 嘅冰王座：冰牆一圈 + 大冰晶 + 王座
export function yetiThrone(p, R) {
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * 0.25 + (k / 8) * Math.PI * 1.5;
    const h = 2.5 + (k % 3) * 1.4;
    box(p, 1.6, h, 1.2, k % 2 ? ICE() : ICE_DARK(), Math.cos(a) * R * 0.74, h / 2, Math.sin(a) * R * 0.74, { ry: -a });
  }
  box(p, 3, 1, 2.2, ICE_DARK(), 0, 0.5, -R * 0.45);
  box(p, 3, 4, 0.6, ICE(), 0, 2.5, -R * 0.45 - 1);
  crystal(p, -2, 4.4, -R * 0.45 - 1, 1);
  crystal(p, 2, 4.4, -R * 0.45 - 1, 1);
  snowPine(p, R * 0.5, 0, R * 0.35, 1.1);
  snowPine(p, -R * 0.5, 0, R * 0.35, 0.9);
}

export function frostyGate(p) {
  for (const s of [-1, 1]) {
    box(p, 1.6, 8, 1.6, ICE_DARK(), s * 3.4, 4, 0);
    crystal(p, s * 3.4, 8, 0, 1.1);
  }
  box(p, 8.6, 1.2, 1.6, ICE(), 0, 8.6, 0);
  snowman(p, -5.5, 0, 1.5);
}

// 天空：浮冰 + 遠處冰山
export function frostySky(p, y0, y1) {
  for (let k = 0; k < 18; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(55, 125);
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(rand(1.5, 4)), k % 3 ? ICE() : SNOW());
    m.scale.y = rand(0.6, 1.6);
    m.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    m.rotation.set(rand(0, 3), rand(0, 3), 0);
    p.add(m);
  }
  for (const [a, y] of [[1.2, y0 + 60], [4.1, y1 - 50]]) {
    const berg = new THREE.Mesh(new THREE.ConeGeometry(18, 34, 6), ICE_DARK());
    berg.position.set(Math.cos(a) * 150, y, Math.sin(a) * 150);
    p.add(berg);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(9, 12, 6), SNOW());
    cap.position.set(berg.position.x, y + 12, berg.position.z);
    p.add(cap);
  }
}
export const FROSTY_PARTICLES = { color: 0xffffff, size: 0.45, count: 300, drift: 'fall' };
