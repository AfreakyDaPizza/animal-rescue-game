// 🏜️ Biome 2 Dusty Dunes 嘅美術：沙色扁雲、沙丘島頂、棕櫚樹、仙人掌、細金字塔、斷柱、沙獅石像、綠洲、陶罐；
// 頂雲 = Pyramid Pharaoh 嘅神殿（階梯金字塔 + 方尖碑）。全部唔郁 → biomes.js 焊埋
import * as THREE from 'three';
import { box, cyl, mat, rand } from './kit.js';

export const DUNES_CLOUD_STYLE = { top: 0xffe2a8, bottom: 0xc98a45, flat: 0.45, emissive: 0x5a3a14 };
const SAND = () => mat(0xf2d49b, { flat: true });
const SAND2 = () => mat(0xe3b873, { flat: true });
const STONE = () => mat(0xd8b27a, { flat: true });
const STONE_DARK = () => mat(0xb98b52, { flat: true });
const GOLD = () => mat(0xffc93c, { metal: 0.6, rough: 0.35, emissive: 0x5a3a00, ei: 0.5 });

export function palm(p, x, y, z, s = 1, lean = 0.2) {
  const trunk = mat(0x9c6b3f, { flat: true });
  const ring = mat(0x7a4f2a, { flat: true });
  let px = x;
  let py = y;
  for (let k = 0; k < 6; k++) {
    box(p, 0.55 * s, 0.75 * s, 0.55 * s, k % 2 ? ring : trunk, px, py + 0.37 * s, z, { rz: -lean });
    px += Math.sin(lean) * 0.7 * s;
    py += Math.cos(lean) * 0.7 * s;
  }
  const leaf = [mat(0x43a047, { flat: true }), mat(0x2e7d32, { flat: true })];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const L = 2.6 * s;
    box(p, L, 0.12 * s, 0.7 * s, leaf[k % 2], px + Math.cos(a) * L * 0.45, py + 0.1 * s - 0.25 * s, z + Math.sin(a) * L * 0.45, { ry: -a, rz: -0.35 });
  }
  for (let k = 0; k < 3; k++) box(p, 0.32 * s, 0.32 * s, 0.32 * s, mat(0x6d4c41), px + Math.cos(k * 2) * 0.35 * s, py - 0.3 * s, z + Math.sin(k * 2) * 0.35 * s);
}
function cactus(p, x, y, z, s = 1) {
  const g = mat(0x558b2f, { flat: true });
  box(p, 0.6 * s, 2.6 * s, 0.6 * s, g, x, y + 1.3 * s, z);
  box(p, 0.9 * s, 0.4 * s, 0.4 * s, g, x + 0.55 * s, y + 1.3 * s, z);
  box(p, 0.4 * s, 1 * s, 0.4 * s, g, x + 0.85 * s, y + 1.8 * s, z);
  box(p, 0.7 * s, 0.38 * s, 0.38 * s, g, x - 0.5 * s, y + 1.8 * s, z);
  box(p, 0.36 * s, 0.8 * s, 0.36 * s, g, x - 0.75 * s, y + 2.2 * s, z);
  box(p, 0.3 * s, 0.25 * s, 0.3 * s, mat(0xff80ab), x, y + 2.7 * s, z);
}
export function pyramid(p, x, y, z, s = 1, gold = true) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(2.2 * s, 2.4 * s, 4), STONE());
  m.position.set(x, y + 1.2 * s, z);
  m.rotation.y = Math.PI / 4;
  m.castShadow = true;
  p.add(m);
  if (gold) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.55 * s, 0.6 * s, 4), GOLD());
    c.position.set(x, y + 2.15 * s, z);
    c.rotation.y = Math.PI / 4;
    p.add(c);
  }
}
function column(p, x, y, z, h, broken) {
  const st = STONE();
  box(p, 1.1, 0.3, 1.1, STONE_DARK(), x, y + 0.15, z);
  cyl(p, 0.38, 0.42, h, st, x, y + 0.3 + h / 2, z, 8);
  if (!broken) box(p, 1.1, 0.35, 1.1, STONE_DARK(), x, y + 0.45 + h, z);
  else box(p, 0.7, 0.5, 0.7, st, x + 0.9, y + 0.25, z + 0.3, { ry: 0.6, rz: 1.2 });
}
// 🦁 沙獅石像（原創：方塊身 + 頭巾）
function sandLion(p, x, y, z, ry = 0) {
  const g = new THREE.Group();
  const st = STONE();
  const dk = STONE_DARK();
  box(g, 1.4, 0.9, 3, st, 0, 0.75, 0); // 身
  box(g, 1.6, 0.3, 3.4, dk, 0, 0.15, 0); // 座
  for (const sx of [-0.45, 0.45]) box(g, 0.4, 0.35, 1.2, st, sx, 0.45, 1.8); // 前爪
  box(g, 1.0, 1.0, 0.9, st, 0, 1.6, 1.2); // 頭
  box(g, 1.3, 1.0, 0.4, mat(0x3f6fb5, { flat: true }), 0, 1.75, 0.85); // 頭巾（藍）
  for (const sx of [-0.55, 0.55]) box(g, 0.3, 1.2, 0.35, mat(0xe0b64a, { flat: true }), sx, 1.4, 1.0); // 頭巾兩邊（金）
  box(g, 0.5, 0.25, 0.2, dk, 0, 1.4, 1.7); // 鼻
  box(g, 0.25, 0.25, 1.2, st, 0, 1.0, -1.8, { rx: -0.5 }); // 尾
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
}
function urns(p, x, y, z) {
  const clay = [mat(0xc0703a, { flat: true }), mat(0xa35a2c, { flat: true })];
  for (let k = 0; k < 3; k++) {
    const u = new THREE.Mesh(new THREE.SphereGeometry(0.35 + k * 0.05, 8, 6), clay[k % 2]);
    u.scale.y = 1.25;
    u.position.set(x + k * 0.7, y + 0.42, z + (k % 2) * 0.4);
    p.add(u);
    cyl(p, 0.16, 0.2, 0.25, clay[(k + 1) % 2], x + k * 0.7, y + 0.95, z + (k % 2) * 0.4, 8);
  }
}

// 雲頂：沙丘島
export function dunesTop(p, R, i, n) {
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.66, 0.9, 16), SAND());
  top.position.y = -0.45;
  top.receiveShadow = true;
  p.add(top);
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.66, R * 0.2, R * 0.55, 10), STONE_DARK());
  rock.position.y = -0.9 - R * 0.27;
  p.add(rock);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.6, R * 0.5, 0.5, 10), mat(0xc98f4f, { flat: true }));
  band.position.y = -1.6;
  p.add(band);
  // 沙丘起伏
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + i;
    const d = new THREE.Mesh(new THREE.SphereGeometry(R * 0.28, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), SAND2());
    d.scale.set(1.4, 0.35, 0.8);
    d.position.set(Math.cos(a) * R * 0.55, -0.05, Math.sin(a) * R * 0.55);
    d.rotation.y = a;
    p.add(d);
  }
  if (i === n - 1) return;
  const kind = i % 4;
  const a0 = i * 1.3;
  const at = (k, r = 0.6) => [Math.cos(a0 + k * 2.1) * R * r, Math.sin(a0 + k * 2.1) * R * r];
  {
    const [x, z] = at(0);
    palm(p, x, 0, z, 0.8 + (i % 3) * 0.12, 0.15 + (i % 2) * 0.15);
  }
  if (kind === 0) {
    const [x, z] = at(1);
    pyramid(p, x, 0, z, 0.9);
    const [x2, z2] = at(2, 0.55);
    cactus(p, x2, 0, z2, 0.8);
  } else if (kind === 1) {
    const [x, z] = at(1, 0.55);
    column(p, x, 0, z, 3.2, false);
    const [x2, z2] = at(1.35, 0.6);
    column(p, x2, 0, z2, 1.6, true);
    const [x3, z3] = at(2, 0.55);
    urns(p, x3, 0, z3);
  } else if (kind === 2) {
    const [x, z] = at(1.2, 0.5);
    sandLion(p, x, 0, z, -(a0 + 1.2 * 2.1) + Math.PI);
    const [x2, z2] = at(2.2, 0.6);
    cactus(p, x2, 0, z2, 0.7);
  } else {
    // 綠洲
    const [x, z] = at(1.3, 0.45);
    const water = new THREE.Mesh(new THREE.CircleGeometry(R * 0.25, 16), mat(0x29b6f6, { rough: 0.1, metal: 0.2, emissive: 0x0a3d5c, ei: 0.6 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(x, 0.04, z);
    p.add(water);
    palm(p, x + R * 0.28, 0, z, 0.7, -0.3);
    const [x2, z2] = at(2.3, 0.6);
    urns(p, x2, 0, z2);
  }
  // 細石 + 骨頭
  for (let k = 0; k < 4; k++) box(p, rand(0.3, 0.6), rand(0.2, 0.4), rand(0.3, 0.6), STONE_DARK(), rand(-R, R) * 0.5, 0.1, rand(-R, R) * 0.5, { ry: k });
}

// 👑 Pyramid Pharaoh 嘅神殿（頂雲）：四級階梯平台圍住、兩支方尖碑、金頂細金字塔
export function pharaohTemple(p, R) {
  const st = STONE();
  const dk = STONE_DARK();
  for (let k = 0; k < 3; k++) {
    const w = R * (1.4 - k * 0.25);
    const ang = (k * Math.PI) / 2;
    box(p, w, 0.5, 1.2, k % 2 ? st : dk, Math.cos(ang) * R * 0.66, 0.25, Math.sin(ang) * R * 0.66, { ry: -ang + Math.PI / 2 });
  }
  for (const s of [-1, 1]) {
    const x = s * R * 0.55;
    const z = -R * 0.35;
    box(p, 1.2, 0.5, 1.2, dk, x, 0.25, z);
    const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.55, 7, 4), st);
    ob.position.set(x, 4, z);
    ob.rotation.y = Math.PI / 4;
    ob.castShadow = true;
    p.add(ob);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 4), GOLD());
    tip.position.set(x, 7.9, z);
    tip.rotation.y = Math.PI / 4;
    p.add(tip);
  }
  pyramid(p, 0, 0, -R * 0.55, 1.4);
  palm(p, R * 0.6, 0, R * 0.35, 0.9, 0.25);
  palm(p, -R * 0.62, 0, R * 0.3, 0.8, -0.2);
}

// 🏜️ 入 Dunes 嘅閘：沙岩大拱門 + 兩隻沙獅
export function dunesGate(p) {
  const st = STONE();
  const dk = STONE_DARK();
  box(p, 1.6, 8, 1.6, st, -3.4, 4, 0);
  box(p, 1.6, 8, 1.6, st, 3.4, 4, 0);
  box(p, 9, 1.4, 2, dk, 0, 8.6, 0);
  box(p, 7, 0.6, 1.6, GOLD(), 0, 9.6, 0);
  const sun = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.3, 16), GOLD());
  sun.rotation.x = Math.PI / 2;
  sun.position.set(0, 10.8, 0);
  p.add(sun);
  sandLion(p, -5.6, 0, 1.5, 0);
  sandLion(p, 5.6, 0, 1.5, 0);
}

// 天空裝飾（唔企得）：浮石、遠處嘅浮空金字塔島
export function dunesSky(p, y0, y1) {
  const st = STONE();
  const dk = STONE_DARK();
  for (let k = 0; k < 18; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(60, 120);
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(1.5, 4)), k % 2 ? st : dk);
    m.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    m.rotation.set(rand(0, 3), rand(0, 3), 0);
    m.scale.y = 0.6;
    p.add(m);
  }
  for (const [a, r, y] of [[0.7, 140, y0 + 40], [3.6, 160, y1 - 30]]) {
    const isl = new THREE.Group();
    const base = new THREE.Mesh(new THREE.ConeGeometry(16, 18, 7), dk);
    base.rotation.x = Math.PI;
    base.position.y = -9;
    isl.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 1.2, 7), mat(0xf2d49b, { flat: true }));
    isl.add(top);
    pyramid(isl, 0, 0.6, 0, 5);
    palm(isl, 10, 0.6, 4, 1.6);
    isl.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    p.add(isl);
  }
}
export const DUNES_PARTICLES = { color: 0xffd27a, size: 0.4, count: 220, drift: 'swirl' };
