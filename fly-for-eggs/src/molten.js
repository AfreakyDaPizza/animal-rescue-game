// 🌋 Biome 6 Molten Hell 嘅美術：灰黑煙雲、玄武岩島、熔岩池、細火山、黑曜石尖刺、燒焦樹、骨頭；頂雲 = Lava Colossus 嘅火山口
// 全部唔郁 → biomes.js 焊埋（火星粒子喺 biomes.js 郁）
import * as THREE from 'three';
import { box, mat, rand } from './kit.js';

export const MOLTEN_CLOUD_STYLE = { top: 0x3b2c2a, bottom: 0x0c0606, flat: 0.5, emissive: 0x3a0e00 }; // 灰黑煙雲
const BASALT = () => mat(0x2b2422, { flat: true });
const BASALT2 = () => mat(0x3d3330, { flat: true });
const LAVA = () => mat(0xff6d00, { emissive: 0xff3d00, ei: 1.6, rough: 0.6 });
const OBSIDIAN = () => mat(0x1a1024, { flat: true, rough: 0.15, metal: 0.3 });

function lavaPool(p, x, y, z, r) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 12), LAVA());
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.05, z);
  p.add(m);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    box(p, 0.7, 0.35, 0.7, BASALT2(), x + Math.cos(a) * r, y + 0.15, z + Math.sin(a) * r, { ry: a });
  }
}
function volcano(p, x, y, z, s = 1) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.7 * s, 2.4 * s, 2.8 * s, 8), BASALT());
  c.position.set(x, y + 1.4 * s, z);
  c.castShadow = true;
  p.add(c);
  const lava = new THREE.Mesh(new THREE.CylinderGeometry(0.6 * s, 0.6 * s, 0.1, 8), LAVA());
  lava.position.set(x, y + 2.82 * s, z);
  p.add(lava);
  for (let k = 0; k < 3; k++) box(p, 0.25 * s, 1.4 * s, 0.12 * s, LAVA(), x + Math.cos(k * 2.1) * 1.3 * s, y + 1.2 * s, z + Math.sin(k * 2.1) * 1.3 * s, { ry: -k * 2.1, rz: 0.5 });
}
function spike(p, x, y, z, h) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.5, h, 5), OBSIDIAN());
  m.position.set(x, y + h / 2, z);
  m.rotation.z = rand(-0.2, 0.2);
  m.castShadow = true;
  p.add(m);
}
function deadTree(p, x, y, z, s = 1) {
  const w = mat(0x1b1210, { flat: true });
  box(p, 0.45 * s, 3 * s, 0.45 * s, w, x, y + 1.5 * s, z);
  box(p, 0.25 * s, 1.4 * s, 0.25 * s, w, x + 0.5 * s, y + 2.6 * s, z, { rz: -0.8 });
  box(p, 0.25 * s, 1.2 * s, 0.25 * s, w, x - 0.45 * s, y + 2.2 * s, z, { rz: 0.9 });
  box(p, 0.18 * s, 0.18 * s, 0.18 * s, LAVA(), x + 0.95 * s, y + 3.0 * s, z);
}

export function moltenTop(p, R, i, n) {
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.7, 0.9, 14), BASALT2());
  top.position.y = -0.45;
  top.receiveShadow = true;
  p.add(top);
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.2, R * 0.65, 8), BASALT());
  rock.position.y = -0.9 - R * 0.32;
  p.add(rock);
  // 底下滴熔岩
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + i;
    box(p, 0.3, rand(1, 2.6), 0.3, LAVA(), Math.cos(a) * R * 0.55, -2, Math.sin(a) * R * 0.55, { shadow: false });
  }
  // 裂紋
  for (let k = 0; k < 4; k++) box(p, rand(1.5, 3), 0.06, 0.18, LAVA(), rand(-R, R) * 0.45, 0.02, rand(-R, R) * 0.45, { ry: rand(0, 3), shadow: false });
  if (i === n - 1) return;
  const a0 = i * 2.3;
  const at = (k, r = 0.6) => [Math.cos(a0 + k * 2.1) * R * r, Math.sin(a0 + k * 2.1) * R * r];
  {
    const [x, z] = at(0);
    if (i % 2) volcano(p, x, 0, z, 0.8);
    else deadTree(p, x, 0, z, 1);
  }
  const [x1, z1] = at(1, 0.55);
  lavaPool(p, x1, 0, z1, R * 0.18);
  const [x2, z2] = at(2, 0.62);
  spike(p, x2, 0, z2, rand(2, 3.5));
  spike(p, x2 + 0.9, 0, z2 + 0.4, rand(1.2, 2));
}

// 🔥 Lava Colossus 嘅火山口
export function colossusCrater(p, R) {
  for (let k = 0; k < 10; k++) {
    const a = Math.PI * 0.2 + (k / 9) * Math.PI * 1.6;
    const h = 2 + (k % 3) * 1.2;
    box(p, 1.8, h, 1.4, k % 2 ? BASALT() : BASALT2(), Math.cos(a) * R * 0.76, h / 2, Math.sin(a) * R * 0.76, { ry: -a });
  }
  lavaPool(p, 0, 0, -R * 0.4, R * 0.25);
  volcano(p, R * 0.45, 0, R * 0.3, 1.2);
  spike(p, -R * 0.45, 0, R * 0.35, 4);
}

export function moltenGate(p) {
  for (const s of [-1, 1]) {
    box(p, 1.6, 8, 1.6, BASALT(), s * 3.4, 4, 0);
    spike(p, s * 3.4, 8, 0, 2.5);
    box(p, 0.25, 6, 0.1, LAVA(), s * 3.4, 4, 0.85, { shadow: false });
  }
  box(p, 8.6, 1.3, 1.6, OBSIDIAN(), 0, 8.6, 0);
}

export function moltenSky(p, y0, y1) {
  for (let k = 0; k < 16; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(55, 125);
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(1.5, 3.5)), k % 3 ? BASALT() : LAVA());
    m.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    m.rotation.set(rand(0, 3), rand(0, 3), 0);
    p.add(m);
  }
  for (const [a, y] of [[0.4, y0 + 80], [3.3, y1 - 60]]) {
    const v = new THREE.Group();
    volcano(v, 0, 0, 0, 8);
    v.position.set(Math.cos(a) * 160, y, Math.sin(a) * 160);
    p.add(v);
  }
}
export const MOLTEN_PARTICLES = { color: 0xffa040, size: 0.45, count: 260, drift: 'rise' };
