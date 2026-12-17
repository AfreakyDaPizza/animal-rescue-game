// ☢️ Biome 7 Toxic Wasteland 嘅美術：綠色毒霧雲、生鏽鐵島、毒水池、生鏽桶、爛喉管、枯樹、警告牌；頂雲 = Toxic Dragon 嘅廢鐵竇
// 全部唔郁 → biomes.js 焊埋（綠泡粒子喺 biomes.js 郁）
import * as THREE from 'three';
import { box, cyl, mat, rand } from './kit.js';

export const TOXIC_CLOUD_STYLE = { top: 0x8fc050, bottom: 0x141c0c, flat: 0.5, emissive: 0x1c3408 };
const DIRT = () => mat(0x4a4632, { flat: true });
const RUST = () => mat(0x8d4a24, { flat: true, rough: 0.9 });
const METAL = () => mat(0x5f6a66, { flat: true, metal: 0.4, rough: 0.5 });
const GOO = () => mat(0x76ff03, { emissive: 0x64dd17, ei: 1.4, rough: 0.3 });
const YELLOW = () => mat(0xffd600, { flat: true });

function barrel(p, x, y, z, tipped = false) {
  const g = new THREE.Group();
  cyl(g, 0.5, 0.5, 1.3, RUST(), 0, 0.65, 0, 10);
  cyl(g, 0.52, 0.52, 0.12, METAL(), 0, 0.3, 0, 10);
  cyl(g, 0.52, 0.52, 0.12, METAL(), 0, 1.0, 0, 10);
  cyl(g, 0.46, 0.46, 0.04, GOO(), 0, 1.31, 0, 10);
  box(g, 0.5, 0.3, 0.05, YELLOW(), 0, 0.66, 0.5);
  g.position.set(x, y, z);
  if (tipped) {
    g.rotation.z = Math.PI / 2;
    g.position.y += 0.5;
  }
  p.add(g);
}
function gooPool(p, x, y, z, r) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 12), GOO());
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.05, z);
  p.add(m);
}
function pipe(p, x, y, z, ry) {
  const g = new THREE.Group();
  const m = METAL();
  cyl(g, 0.35, 0.35, 3, m, 0, 1.5, 0, 8);
  const bend = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.2, 8), m);
  bend.rotation.z = Math.PI / 2;
  bend.position.set(1.1, 3, 0);
  g.add(bend);
  box(g, 0.25, 0.6, 0.25, GOO(), 2.2, 2.6, 0, { shadow: false });
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
}
function warnSign(p, x, y, z, ry) {
  const g = new THREE.Group();
  box(g, 0.15, 2, 0.15, METAL(), 0, 1, 0);
  const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 3), YELLOW());
  tri.rotation.x = Math.PI / 2;
  tri.position.set(0, 2.2, 0.1);
  g.add(tri);
  box(g, 0.12, 0.5, 0.05, mat(0x111111), 0, 2.25, 0.17);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
}
function deadTree(p, x, y, z) {
  const w = mat(0x3b3428, { flat: true });
  box(p, 0.4, 2.6, 0.4, w, x, y + 1.3, z, { rz: 0.1 });
  box(p, 0.2, 1.2, 0.2, w, x + 0.5, y + 2.2, z, { rz: -0.9 });
  box(p, 0.2, 1, 0.2, w, x - 0.4, y + 1.8, z, { rz: 0.8 });
}

export function toxicTop(p, R, i, n) {
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.7, 0.9, 14), DIRT());
  top.position.y = -0.45;
  top.receiveShadow = true;
  p.add(top);
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.2, R * 0.6, 8), RUST());
  rock.position.y = -0.9 - R * 0.3;
  p.add(rock);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + i;
    box(p, 0.25, rand(1.2, 3), 0.25, GOO(), Math.cos(a) * R * 0.55, -2, Math.sin(a) * R * 0.55, { shadow: false });
  }
  if (i === n - 1) return;
  const a0 = i * 2.1;
  const at = (k, r = 0.6) => [Math.cos(a0 + k * 2.1) * R * r, Math.sin(a0 + k * 2.1) * R * r];
  {
    const [x, z] = at(0);
    if (i % 3 === 0) pipe(p, x, 0, z, a0);
    else deadTree(p, x, 0, z);
  }
  const [x1, z1] = at(1, 0.55);
  gooPool(p, x1, 0, z1, R * 0.17);
  const [x2, z2] = at(2, 0.6);
  barrel(p, x2, 0, z2);
  barrel(p, x2 + 1.1, 0, z2 + 0.3, true);
  if (i % 2) warnSign(p, -x1 * 0.6, 0, -z1 * 0.6, a0);
}

// ☢️ Toxic Dragon 嘅廢鐵竇
export function dragonLair(p, R) {
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * 0.2 + (k / 8) * Math.PI * 1.6;
    const h = 1.8 + (k % 3) * 1.1;
    box(p, 1.8, h, 1.5, k % 2 ? RUST() : METAL(), Math.cos(a) * R * 0.76, h / 2, Math.sin(a) * R * 0.76, { ry: -a + (k % 2) * 0.3 });
  }
  gooPool(p, 0, 0, -R * 0.4, R * 0.26);
  pipe(p, R * 0.45, 0, R * 0.3, 1);
  for (let k = 0; k < 4; k++) barrel(p, -R * 0.5 + k * 0.9, 0, R * 0.4, k % 2 === 1);
  warnSign(p, R * 0.2, 0, R * 0.55, Math.PI);
}

export function toxicGate(p) {
  for (const s of [-1, 1]) {
    box(p, 1.6, 8, 1.6, RUST(), s * 3.4, 4, 0);
    barrel(p, s * 3.4, 8, 0);
  }
  box(p, 8.6, 1.2, 1.6, METAL(), 0, 8.6, 0);
  for (let k = 0; k < 5; k++) box(p, 1.2, 0.5, 0.05, k % 2 ? YELLOW() : mat(0x111111), -2.4 + k * 1.2, 7.7, 0.83, { shadow: false });
}

export function toxicSky(p, y0, y1) {
  for (let k = 0; k < 16; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(55, 125);
    const g = new THREE.Group();
    barrel(g, 0, 0, 0, k % 2 === 0);
    g.scale.setScalar(rand(1.5, 3));
    g.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    g.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    p.add(g);
  }
  for (let k = 0; k < 10; k++) {
    const a = rand(0, Math.PI * 2);
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(2, 5)), k % 2 ? RUST() : METAL());
    m.position.set(Math.cos(a) * rand(70, 140), rand(y0, y1), Math.sin(a) * rand(70, 140));
    p.add(m);
  }
}
export const TOXIC_PARTICLES = { color: 0x9dff4a, size: 0.5, count: 260, drift: 'rise' };
