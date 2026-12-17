// 🍄 Biome 3 The Hollow 嘅美術：紫藍色暗雲、青苔島頂、會發光嘅大菇、空心樹樁、發光藤、水晶；
// 頂雲 = Mushroom Warden 嘅菇林。全部唔郁 → biomes.js 焊埋（孢子粒子喺 biomes.js 郁）
import * as THREE from 'three';
import { box, cyl, mat, rand } from './kit.js';

export const HOLLOW_CLOUD_STYLE = { top: 0x8c7fd0, bottom: 0x2a2150, flat: 0.55, emissive: 0x2a2060 };
const MOSS = () => mat(0x3f6b3a, { flat: true });
const MOSS2 = () => mat(0x557f3c, { flat: true });
const DIRT = () => mat(0x4a3550, { flat: true });
const BARK = () => mat(0x4e3b31, { flat: true });
const STEM = () => mat(0xe8dcc8, { flat: true });
const GLOWS = [0x18ffff, 0xd500f9, 0x76ff03, 0xff4081];
const capMat = (c) => mat(c, { emissive: c, ei: 0.9, rough: 0.5 });
const spotMat = () => mat(0xffffff, { emissive: 0xffffff, ei: 0.6 });

// 大菇：stem + 半球蓋 + 白點；蓋會發光
export function mushroom(p, x, y, z, s = 1, color = GLOWS[0], tilt = 0) {
  const g = new THREE.Group();
  cyl(g, 0.35 * s, 0.5 * s, 2.4 * s, STEM(), 0, 1.2 * s, 0, 8);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5 * s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat(color));
  cap.scale.y = 0.6;
  cap.position.y = 2.3 * s;
  cap.castShadow = true;
  g.add(cap);
  const gill = new THREE.Mesh(new THREE.CircleGeometry(1.45 * s, 12), mat(0xb39ddb));
  gill.rotation.x = Math.PI / 2;
  gill.position.y = 2.29 * s;
  g.add(gill);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + s;
    const r = 0.9 * s;
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.18 * s, 6, 4), spotMat());
    sp.position.set(Math.cos(a) * r, 2.3 * s + 0.55 * s, Math.sin(a) * r);
    g.add(sp);
  }
  g.position.set(x, y, z);
  g.rotation.z = tilt;
  p.add(g);
}
function smallShrooms(p, x, y, z, color) {
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7;
    const s = 0.22 + (k % 2) * 0.1;
    mushroom(p, x + Math.cos(a) * 0.7, y, z + Math.sin(a) * 0.7, s, color);
  }
}
// 空心樹樁（入面發光）
function hollowStump(p, x, y, z, s = 1) {
  const bark = BARK();
  for (let k = 0; k < 9; k++) {
    if (k === 4) continue; // 門口
    const a = (k / 9) * Math.PI * 2;
    const h = (2.6 + (k % 3) * 0.6) * s;
    box(p, 0.8 * s, h, 0.7 * s, bark, x + Math.cos(a) * 1.3 * s, y + h / 2, z + Math.sin(a) * 1.3 * s, { ry: -a });
  }
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.0 * s, 1.0 * s, 0.1, 12), mat(0xffd54f, { emissive: 0xffb300, ei: 1.4 }));
  glow.position.set(x, y + 0.06, z);
  p.add(glow);
  box(p, 0.3 * s, 0.3 * s, 0.3 * s, mat(0x76ff03, { emissive: 0x76ff03, ei: 1.5 }), x, y + 0.5 * s, z);
}
function crystal(p, x, y, z, c) {
  for (let k = 0; k < 3; k++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 + k * 0.12), mat(c, { emissive: c, ei: 1.2, rough: 0.2 }));
    m.scale.y = 2;
    m.position.set(x + (k - 1) * 0.35, y + 0.5 + k * 0.1, z + (k % 2) * 0.3);
    m.rotation.z = (k - 1) * 0.3;
    p.add(m);
  }
}

export function hollowTop(p, R, i, n) {
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.7, 0.9, 16), MOSS());
  top.position.y = -0.45;
  top.receiveShadow = true;
  p.add(top);
  const dirt = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.25, R * 0.6, 10), DIRT());
  dirt.position.y = -0.9 - R * 0.3;
  p.add(dirt);
  // 青苔堆
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + i;
    const d = new THREE.Mesh(new THREE.SphereGeometry(R * 0.16, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), MOSS2());
    d.scale.y = 0.5;
    d.position.set(Math.cos(a) * R * 0.62, -0.02, Math.sin(a) * R * 0.62);
    p.add(d);
  }
  // 掛落嚟嘅發光根／藤
  const vine = mat(0x2e7d32);
  const tipM = capMat(GLOWS[(i + 1) % 4]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + i * 0.4;
    const len = rand(2, 6);
    box(p, 0.16, len, 0.16, k % 2 ? vine : BARK(), Math.cos(a) * R * 0.72, -1 - len / 2, Math.sin(a) * R * 0.72, { shadow: false });
    box(p, 0.35, 0.35, 0.35, tipM, Math.cos(a) * R * 0.72, -1 - len, Math.sin(a) * R * 0.72, { shadow: false });
  }
  if (i === n - 1) return;
  const a0 = i * 1.7;
  const at = (k, r = 0.6) => [Math.cos(a0 + k * 2.1) * R * r, Math.sin(a0 + k * 2.1) * R * r];
  {
    const [x, z] = at(0);
    mushroom(p, x, 0, z, 0.9 + (i % 3) * 0.25, GLOWS[i % 4], (i % 2 ? 1 : -1) * 0.1);
  }
  const [x1, z1] = at(1, 0.55);
  if (i % 3 === 0) hollowStump(p, x1, 0, z1, 0.8);
  else if (i % 3 === 1) crystal(p, x1, 0, z1, GLOWS[(i + 2) % 4]);
  else mushroom(p, x1, 0, z1, 0.55, GLOWS[(i + 1) % 4], 0.15);
  const [x2, z2] = at(2, 0.6);
  smallShrooms(p, x2, 0, z2, GLOWS[(i + 3) % 4]);
}

// 🍄 Mushroom Warden 嘅菇林（頂雲）：一圈巨菇 + 空心大樹拱門
export function wardenGrove(p, R) {
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * 0.2 + (k / 6) * Math.PI * 1.6;
    mushroom(p, Math.cos(a) * R * 0.72, 0, Math.sin(a) * R * 0.72, 1.1 + (k % 3) * 0.35, GLOWS[k % 4], Math.cos(a) * 0.12);
  }
  hollowStump(p, 0, 0, -R * 0.5, 1.4);
  crystal(p, R * 0.3, 0, R * 0.4, 0xd500f9);
  crystal(p, -R * 0.35, 0, R * 0.35, 0x18ffff);
}

// 🍄 入 Hollow 嘅閘：兩棵扭曲大樹 + 菇拱門
export function hollowGate(p) {
  const bark = BARK();
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) box(p, 1.4 - k * 0.08, 1.5, 1.4 - k * 0.08, bark, s * (3.4 - k * 0.12), 0.75 + k * 1.45, 0, { rz: s * 0.08 });
    mushroom(p, s * 3.6, 8.5, 0.4, 0.5, GLOWS[s > 0 ? 0 : 1], s * 0.6);
  }
  box(p, 8, 1.2, 1.4, bark, 0, 9.2, 0);
  mushroom(p, 0, 9.6, 0, 0.9, GLOWS[1]);
  smallShrooms(p, -2, 0, 2, GLOWS[2]);
  smallShrooms(p, 2.2, 0, 2.2, GLOWS[3]);
}

// 天空裝飾：浮空菇島 + 發光燈籠石
export function hollowSky(p, y0, y1) {
  for (let k = 0; k < 14; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(65, 130);
    const isl = new THREE.Group();
    const base = new THREE.Mesh(new THREE.ConeGeometry(rand(2.5, 5), rand(4, 8), 6), DIRT());
    base.rotation.x = Math.PI;
    base.position.y = -2.5;
    isl.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.6, 8), MOSS());
    isl.add(top);
    mushroom(isl, 0, 0.3, 0, rand(0.7, 1.4), GLOWS[k % 4]);
    isl.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    p.add(isl);
  }
  for (let k = 0; k < 10; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(50, 100);
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.2), mat(GLOWS[k % 4], { emissive: GLOWS[k % 4], ei: 1.6 }));
    m.scale.y = 1.8;
    m.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
    p.add(m);
  }
}
export const HOLLOW_PARTICLES = { color: 0x80ffea, size: 0.45, count: 260, drift: 'rise' };
