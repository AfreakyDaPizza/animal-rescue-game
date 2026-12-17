// 🌊 Biome 4 Abyssal Heights 嘅美術：「天上嘅深海」—— 深藍雲、珊瑚島、海草、貝殼、珍珠、沉船碎片、水母、氣泡；
// 頂雲 = Leviathan 嘅珊瑚宮。全部唔郁 → biomes.js 焊埋（氣泡粒子喺 biomes.js 郁）
import * as THREE from 'three';
import { box, cyl, mat, rand } from './kit.js';

export const ABYSS_CLOUD_STYLE = { top: 0x7fd6ff, bottom: 0x0d2f6b, flat: 0.5, emissive: 0x0b3a6a };
const SAND = () => mat(0xe8d9a8, { flat: true });
const ROCK = () => mat(0x23405e, { flat: true });
const CORALS = [0xff6f91, 0xffa94d, 0xb388ff, 0x4dd0e1, 0xff4081];
const glow = (c, ei = 1.1) => mat(c, { emissive: c, ei, rough: 0.4 });

// 珊瑚：分叉方塊
function coral(p, x, y, z, s, c) {
  const m = mat(c, { flat: true, emissive: c, ei: 0.25 });
  box(p, 0.35 * s, 1.6 * s, 0.35 * s, m, x, y + 0.8 * s, z);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.6;
    const h = (0.9 + (k % 2) * 0.5) * s;
    box(p, 0.25 * s, h, 0.25 * s, m, x + Math.cos(a) * 0.45 * s, y + 1.2 * s + h / 2, z + Math.sin(a) * 0.45 * s, { rx: Math.sin(a) * 0.4, rz: -Math.cos(a) * 0.4 });
    box(p, 0.3 * s, 0.3 * s, 0.3 * s, glow(c, 0.8), x + Math.cos(a) * 0.75 * s, y + 1.3 * s + h, z + Math.sin(a) * 0.75 * s);
  }
}
// 海草：一串串綠色方塊（擺動嘅感覺靠傾斜）
function kelp(p, x, y, z, h) {
  const m = mat(0x2e7d32, { flat: true });
  for (let k = 0; k < h; k++) box(p, 0.35, 0.9, 0.12, m, x + Math.sin(k * 0.8) * 0.25, y + 0.45 + k * 0.85, z, { rz: Math.sin(k * 0.8) * 0.25 });
}
function shell(p, x, y, z, s = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.6 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xffd1dc, { flat: true }));
  m.scale.set(1, 0.6, 1.2);
  m.position.set(x, y, z);
  p.add(m);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 10, 8), glow(0xffffff, 0.6));
  pearl.position.set(x, y + 0.2 * s, z + 0.2 * s);
  p.add(pearl);
}
function wreck(p, x, y, z, ry) {
  const wood = mat(0x5d4037, { flat: true });
  const g = new THREE.Group();
  box(g, 5, 1.2, 2, wood, 0, 0.6, 0, { rz: 0.15 });
  box(g, 0.3, 4, 0.3, wood, 0.5, 2.5, 0, { rz: -0.3 });
  box(g, 2, 1.4, 0.08, mat(0xeceff1), 0.9, 3, 0, { rz: -0.3 });
  for (let k = 0; k < 3; k++) box(g, 0.2, 0.8, 1.9, mat(0x3e2723), -1.8 + k * 1.4, 1.3, 0);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
}

export function abyssTop(p, R, i, n) {
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.7, 0.9, 16), SAND());
  top.position.y = -0.45;
  top.receiveShadow = true;
  p.add(top);
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.22, R * 0.6, 9), ROCK());
  rock.position.y = -0.9 - R * 0.3;
  p.add(rock);
  // 底下掛住發光珊瑚
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + i;
    box(p, 0.4, 1.2, 0.4, glow(CORALS[k % 5], 0.9), Math.cos(a) * R * 0.5, -1.6 - (k % 3) * 0.6, Math.sin(a) * R * 0.5, { shadow: false });
  }
  if (i === n - 1) return;
  const a0 = i * 1.9;
  const at = (k, r = 0.6) => [Math.cos(a0 + k * 2.1) * R * r, Math.sin(a0 + k * 2.1) * R * r];
  {
    const [x, z] = at(0);
    coral(p, x, 0, z, 0.9 + (i % 3) * 0.25, CORALS[i % 5]);
  }
  const [x1, z1] = at(1, 0.6);
  if (i % 3 === 0) kelp(p, x1, 0, z1, 4 + (i % 3));
  else if (i % 3 === 1) wreck(p, x1 * 0.8, 0, z1 * 0.8, i);
  else coral(p, x1, 0, z1, 0.7, CORALS[(i + 2) % 5]);
  const [x2, z2] = at(2, 0.6);
  shell(p, x2, 0.15, z2, 1 + (i % 2) * 0.3);
  kelp(p, x2 + 1.2, 0, z2 - 0.5, 3);
  for (let k = 0; k < 4; k++) box(p, rand(0.3, 0.7), rand(0.2, 0.5), rand(0.3, 0.7), ROCK(), rand(-R, R) * 0.5, 0.1, rand(-R, R) * 0.5, { ry: k });
}

// 🐉 Leviathan 嘅珊瑚宮：一圈高珊瑚柱 + 大貝殼
export function leviathanPalace(p, R) {
  for (let k = 0; k < 8; k++) {
    const a = Math.PI * 0.2 + (k / 7) * Math.PI * 1.6;
    coral(p, Math.cos(a) * R * 0.74, 0, Math.sin(a) * R * 0.74, 1.4 + (k % 3) * 0.4, CORALS[k % 5]);
  }
  shell(p, 0, 0.2, -R * 0.45, 3);
  kelp(p, R * 0.4, 0, R * 0.4, 7);
  kelp(p, -R * 0.45, 0, R * 0.3, 6);
}

// 🌊 入 Abyssal 嘅閘：兩條珊瑚柱 + 錨
export function abyssGate(p) {
  for (const s of [-1, 1]) {
    box(p, 1.4, 8, 1.4, ROCK(), s * 3.4, 4, 0);
    coral(p, s * 3.4, 8, 0, 1, CORALS[s > 0 ? 0 : 3]);
  }
  box(p, 8.4, 1.2, 1.4, ROCK(), 0, 8.6, 0);
  const anchor = mat(0x90a4ae, { metal: 0.4, rough: 0.4 });
  box(p, 0.4, 3, 0.4, anchor, 0, 6.2, 0.9);
  box(p, 2.4, 0.35, 0.35, anchor, 0, 4.8, 0.9);
  box(p, 0.35, 0.8, 0.35, anchor, -1.2, 5.2, 0.9, { rz: 0.5 });
  box(p, 0.35, 0.8, 0.35, anchor, 1.2, 5.2, 0.9, { rz: -0.5 });
}

// 天空：浮空水母（發光）+ 遠處嘅鯨魚剪影石
export function abyssSky(p, y0, y1) {
  for (let k = 0; k < 16; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(55, 120);
    const c = CORALS[k % 5];
    const bell = new THREE.Mesh(new THREE.SphereGeometry(rand(1.5, 3), 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(c, { emissive: c, ei: 0.9, opacity: 0.75 }));
    bell.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    p.add(bell);
    for (let t = 0; t < 4; t++) box(p, 0.15, rand(2, 4), 0.15, glow(c, 0.7), bell.position.x + (t - 1.5) * 0.6, bell.position.y - 2, bell.position.z, { shadow: false });
  }
}
export const ABYSS_PARTICLES = { color: 0xb3f5ff, size: 0.5, count: 240, drift: 'rise' };
