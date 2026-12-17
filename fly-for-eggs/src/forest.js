// 🌳 Biome 1 Forest 嘅美術：雲頂草地島、方塊樹、菇、花、藤、Tree Lion 嘅竇（雲、蛋、閘喺 biomes.js 通用）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, cyl, mat, rand } from './kit.js';

// ☁️ 一朵雲：好多粒「棉花」焊埋一舊（一個 draw call）
// style：top／bottom = 頂同底嘅顏色、flat = 壓扁幾多（沙漠雲扁啲）
export function cloudGeometry(R, seed, style = {}) {
  const top = new THREE.Color().setHex(style.top ?? 0xffffff, THREE.LinearSRGBColorSpace); // 頂點顏色係 linear
  const bot = new THREE.Color().setHex(style.bottom ?? 0xc7d9f7, THREE.LinearSRGBColorSpace);
  const flat = style.flat ?? 0.62;
  const parts = [];
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const n = 9 + Math.floor(R);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
    const rr = R * (0.55 + rnd() * 0.4);
    const size = R * (0.32 + rnd() * 0.22);
    const g = new THREE.IcosahedronGeometry(size, 1);
    g.scale(1, flat, 1);
    g.translate(Math.cos(a) * rr, -size * 0.35 - rnd() * 0.6, Math.sin(a) * rr);
    parts.push(g);
  }
  for (let i = 0; i < 4; i++) {
    const g = new THREE.IcosahedronGeometry(R * (0.45 + rnd() * 0.2), 1);
    g.scale(1, 0.55, 1);
    g.translate((rnd() - 0.5) * R * 0.6, -R * 0.35, (rnd() - 0.5) * R * 0.6);
    parts.push(g);
  }
  const geo = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  // 底部淡藍、頂白：寫落頂點顏色
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = Math.min(1, Math.max(0, (pos.getY(i) + R * 0.8) / (R * 0.8)));
    col[i * 3] = bot.r + (top.r - bot.r) * k;
    col[i * 3 + 1] = bot.g + (top.g - bot.g) * k;
    col[i * 3 + 2] = bot.b + (top.b - bot.b) * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
export const cloudMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, emissive: 0xc8dcf0, emissiveIntensity: 0.45 }); // 有少少自己光：底部唔會黑到似石頭

// 方塊樹
export function tree(parent, x, y, z, s = 1, kind = 0) {
  const trunk = mat(0x6d4c41);
  const L = [mat(0x2e7d32), mat(0x43a047), mat(0x66bb6a), mat(0x81c784)];
  box(parent, 0.7 * s, 2.6 * s, 0.7 * s, trunk, x, y + 1.3 * s, z);
  if (kind === 0) {
    box(parent, 3 * s, 2 * s, 3 * s, L[0], x, y + 3.2 * s, z);
    box(parent, 2 * s, 1.4 * s, 2 * s, L[1], x, y + 4.8 * s, z);
  } else if (kind === 1) {
    // 松樹
    for (let i = 0; i < 3; i++) box(parent, (2.8 - i * 0.8) * s, 1 * s, (2.8 - i * 0.8) * s, L[i % 2], x, y + (2.6 + i * 1) * s, z);
  } else {
    // 圓頂大樹 + 蘋果
    box(parent, 3.4 * s, 2.4 * s, 3.4 * s, L[2], x, y + 3.4 * s, z);
    for (let i = 0; i < 4; i++) box(parent, 0.35 * s, 0.35 * s, 0.35 * s, mat(0xe53935), x + Math.cos(i * 1.6) * 1.75 * s, y + 3 * s + (i % 2) * 0.6 * s, z + Math.sin(i * 1.6) * 1.75 * s);
  }
}

// 雲頂：草地島 + 裝飾
export function forestTop(parent, R, i) {
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.7, 0.8, 18), mat(0x66bb6a, { flat: true }));
  grass.position.y = -0.4;
  grass.receiveShadow = true;
  parent.add(grass);
  const dirt = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.3, R * 0.5, 12), mat(0x8d6e63, { flat: true }));
  dirt.position.y = -0.8 - R * 0.25;
  parent.add(dirt);
  // 樹（避開中間，留位企同出蛋）
  const nTrees = i === 7 ? 0 : 1 + (i % 3);
  for (let k = 0; k < nTrees; k++) {
    const a = (k / nTrees) * Math.PI * 2 + i;
    tree(parent, Math.cos(a) * R * 0.62, 0, Math.sin(a) * R * 0.62, 0.55 + (i % 2) * 0.15, (i + k) % 3);
  }
  // 花、菇、石
  const fl = [mat(0xff80ab), mat(0xfff176), mat(0xffffff), mat(0xb388ff)];
  const stem = mat(0x2e7d32);
  for (let k = 0; k < 10; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(R * 0.35, R * 0.8);
    box(parent, 0.06, 0.4, 0.06, stem, Math.cos(a) * r, 0.2, Math.sin(a) * r, { shadow: false });
    box(parent, 0.24, 0.1, 0.24, fl[k % 4], Math.cos(a) * r, 0.42, Math.sin(a) * r, { shadow: false, ry: k });
  }
  for (let k = 0; k < 2; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(R * 0.4, R * 0.75);
    cyl(parent, 0.08, 0.1, 0.5, mat(0xfff8e1), Math.cos(a) * r, 0.25, Math.sin(a) * r, 6);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(k ? 0xe53935 : 0xff9800));
    cap.position.set(Math.cos(a) * r, 0.48, Math.sin(a) * r);
    parent.add(cap);
  }
  // 掛落嚟嘅藤
  const vine = mat(0x388e3c);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + i * 0.5;
    const len = rand(1.5, 4);
    box(parent, 0.18, len, 0.18, vine, Math.cos(a) * R * 0.8, -0.8 - len / 2, Math.sin(a) * R * 0.8, { shadow: false });
    box(parent, 0.4, 0.3, 0.4, mat(0x66bb6a), Math.cos(a) * R * 0.8, -0.8 - len, Math.sin(a) * R * 0.8, { shadow: false });
  }
}

// 🦁 Tree Lion 嘅竇（最高嗰朵雲）：大樹樁拱門
export function lionDen(parent, R) {
  const bark = mat(0x5d4037, { flat: true });
  const moss = mat(0x7cb342, { flat: true });
  for (let k = 0; k < 10; k++) {
    const a = Math.PI * 0.25 + (k / 9) * Math.PI * 1.5;
    const h = 2.5 + Math.sin(k * 1.7) * 1.2 + (k % 2) * 1.2;
    box(parent, 1.4, h, 1.4, bark, Math.cos(a) * R * 0.72, h / 2, Math.sin(a) * R * 0.72, { ry: a });
    box(parent, 1.5, 0.3, 1.5, moss, Math.cos(a) * R * 0.72, h + 0.1, Math.sin(a) * R * 0.72, { ry: a });
  }
  tree(parent, -R * 0.55, 0, R * 0.3, 1.1, 2);
  tree(parent, R * 0.4, 0, -R * 0.55, 1.0, 1);
  // 骨頭 + 蛋殼（偷蛋賊會好驚！）
  for (let k = 0; k < 5; k++) box(parent, 0.5, 0.2, 0.3, mat(0xfff8e1), rand(-2, 2), 0.1, rand(-2, 2), { ry: k });
}

