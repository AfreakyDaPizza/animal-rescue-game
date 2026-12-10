// 🌲 Bunker Grounds 美術（Issue #38，2026-12-10 小朋友：「the map is ugly」）
// 方塊風格嘅雪林零件：4 款樹（傳統松樹／高瘦雲杉／厚雪冷杉／結霜枯樹）、雪叢、倒咗嘅木、石、發光蘑菇、冰晶、
// 結冰湖紋理、Dr Toxin 營地、Krampus 營地、警告牌。全部係「頂點顏色 + 合併 geometry」→ 用 InstancedMesh 擺（少 draw call）。
//   treeGeos() → { pine, spruce, fir, dead }（底喺 y = 0，大約 6–8 米高）
//   propGeos() → { bush, log, rock, boulder, shroom, crystal, stump }
//   iceTexture()（湖／小溪）
//   buildToxinCamp(B, P, wy, r)、buildKrampusCamp(B, P, wy, r)  ← B = kit.js builder，P(ax, az) → 世界 [x, z]

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const _c = new THREE.Color();
// 一舊 geometry 染晒一隻色（頂點顏色）；c 可以係 [r,g,b]（> 1 = 發光）
function paint(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal'].includes(n)) g.deleteAttribute(n);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  if (Array.isArray(c)) for (let i = 0; i < n; i++) arr.set(c, i * 3);
  else {
    _c.setHex(c);
    for (let i = 0; i < n; i++) _c.toArray(arr, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const box = (w, h, d, x, y, z, c, ry = 0, rx = 0, rz = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), c);
function merged(parts) {
  const g = mergeGeometries(parts);
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.computeBoundingSphere();
  return g;
}

// ---------- 🌲 樹 ----------
let TREES = null;
export function treeGeos() {
  if (TREES) return TREES;
  const SNOW = 0xf4f9ff, SNOW2 = 0xdfeaf8;
  const TRUNK = 0x5a3d2b, TRUNK2 = 0x6e4a33;
  // 傳統松樹：4 層方塊，每層頂有雪，層與層轉 45°
  const pine = [box(0.6, 2.2, 0.6, 0, 1.1, 0, TRUNK)];
  [[3.6, 1.3, 1.5], [2.9, 1.25, 2.75], [2.15, 1.15, 3.95], [1.4, 1.05, 5.0]].forEach(([w, h, y], k) => {
    const ry = (k % 2) * PI / 4;
    pine.push(box(w, h, w, 0, y + h / 2, 0, k % 2 ? 0x3d8a5c : 0x2b7049, ry));
    pine.push(box(w * 0.9, 0.28, w * 0.9, 0, y + h + 0.1, 0, SNOW, ry));
    // 層邊吊落嚟嘅雪
    for (let s = 0; s < 4; s++) {
      const a = ry + (s / 4) * PI * 2 + PI / 4;
      pine.push(box(0.5, 0.35, 0.18, Math.cos(a) * w * 0.47, y + h - 0.05, Math.sin(a) * w * 0.47, SNOW2, -a));
    }
  });
  pine.push(box(0.6, 0.6, 0.6, 0, 6.3, 0, SNOW, PI / 4));
  // 高瘦雲杉：6 層細方塊
  const spruce = [box(0.45, 2.6, 0.45, 0, 1.3, 0, TRUNK2)];
  for (let k = 0; k < 6; k++) {
    const w = 2.5 - k * 0.36, h = 1.0, y = 1.4 + k * 1.05;
    spruce.push(box(w, h, w, 0, y + h / 2, 0, k % 2 ? 0x2f7a57 : 0x226446, (k % 2) * PI / 4));
    spruce.push(box(w * 0.75, 0.2, w * 0.75, 0, y + h + 0.05, 0, SNOW, (k % 2) * PI / 4));
  }
  spruce.push(box(0.36, 0.8, 0.36, 0, 8.0, 0, 0x226446));
  // 厚雪冷杉：矮肥，雪好厚（白多過綠）
  const fir = [box(0.7, 1.6, 0.7, 0, 0.8, 0, TRUNK)];
  [[4.2, 1.5, 1.0], [3.3, 1.4, 2.4], [2.3, 1.3, 3.7]].forEach(([w, h, y], k) => {
    const ry = k * 0.4;
    fir.push(box(w, h, w, 0, y + h / 2, 0, 0x37735a, ry));
    fir.push(box(w * 1.02, 0.55, w * 1.02, 0, y + h - 0.05, 0, SNOW, ry));
    fir.push(box(w * 0.7, 0.4, w * 0.7, 0, y + h + 0.4, 0, SNOW, ry + 0.3));
  });
  fir.push(box(1.0, 0.9, 1.0, 0, 5.4, 0, SNOW, 0.7));
  // 結霜枯樹：灰樹幹 + 斜枝 + 冰藍霜
  const DEAD = 0x6a625e, FROST = 0xcfe9ff;
  const dead = [box(0.5, 5.2, 0.5, 0, 2.6, 0, DEAD), box(0.62, 0.5, 0.62, 0, 0.25, 0, 0x4d4542)];
  [[1.8, 0.6, 0], [2.7, -0.7, 1.6], [3.5, 0.5, 3.1], [4.2, -0.5, 4.4], [2.2, 0.8, 5.0]].forEach(([y, rz, ry]) => {
    const len = 1.5 + Math.abs(rz) * 0.8;
    const dir = Math.sign(rz) || 1;
    dead.push(box(len, 0.22, 0.22, dir * len * 0.45, y + 0.4, 0, DEAD, ry, 0, rz * 0.6));
    dead.push(box(0.35, 0.12, 0.35, dir * len * 0.85, y + 0.4 + rz * 0.5, 0, FROST, ry));
  });
  dead.push(box(0.56, 0.2, 0.56, 0, 5.25, 0, FROST));
  TREES = { pine: merged(pine), spruce: merged(spruce), fir: merged(fir), dead: merged(dead) };
  return TREES;
}

// ---------- 🪨 其他零件 ----------
let PROPS = null;
export function propGeos() {
  if (PROPS) return PROPS;
  const SNOW = 0xf4f9ff;
  // 雪叢：幾舊綠方塊 + 雪頂
  const bush = [];
  for (const [x, z, s] of [[0, 0, 1], [0.7, 0.3, 0.75], [-0.6, 0.4, 0.7], [0.2, -0.6, 0.65]]) {
    bush.push(box(1.1 * s, 0.8 * s, 1.1 * s, x, 0.4 * s, z, 0x3a7553, x));
    bush.push(box(0.95 * s, 0.22 * s, 0.95 * s, x, 0.82 * s, z, SNOW, x));
  }
  // 倒咗嘅木（有雪 + 斷口）
  const log = [
    box(4.2, 0.7, 0.7, 0, 0.35, 0, 0x5e4330),
    box(4.0, 0.2, 0.55, 0, 0.78, 0, SNOW),
    box(0.05, 0.6, 0.6, 2.11, 0.35, 0, 0xc49a6c),
    box(0.05, 0.6, 0.6, -2.11, 0.35, 0, 0xc49a6c),
    box(0.8, 0.25, 0.25, 0.8, 0.6, 0.45, 0x5e4330, 0.6),
  ];
  // 石（多面體，上面有雪）
  const rockG = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
  rockG.computeVertexNormals();
  {
    const n = rockG.attributes.position.count;
    const arr = new Float32Array(n * 3);
    const nor = rockG.attributes.normal;
    for (let i = 0; i < n; i++) arr.set(nor.getY(i) > 0.55 ? [0.96, 0.98, 1] : nor.getY(i) > 0 ? [0.5, 0.51, 0.58] : [0.4, 0.4, 0.47], i * 3);
    rockG.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    rockG.deleteAttribute('uv');
  }
  const rock = merged([rockG]);
  // 大石堆：3 舊石 + 雪
  const boulder = merged([
    paint(new THREE.DodecahedronGeometry(1.6, 0).translate(0, 0.9, 0), 0x55565f),
    paint(new THREE.DodecahedronGeometry(1.1, 0).translate(1.6, 0.6, 0.6), 0x63636d),
    paint(new THREE.DodecahedronGeometry(0.9, 0).translate(-1.3, 0.5, -0.8), 0x4c4c55),
    box(2.0, 0.3, 1.8, 0.1, 2.25, 0.1, SNOW, 0.4),
    box(1.0, 0.22, 1.0, 1.6, 1.5, 0.6, SNOW, 0.2),
  ]);
  // 發光蘑菇（3 粒一叢，藍紫帽）
  const shroom = [];
  for (const [x, z, s, c] of [[0, 0, 1, [0.6, 0.9, 2.6]], [0.45, 0.25, 0.7, [1.8, 0.6, 2.6]], [-0.35, 0.3, 0.6, [0.5, 1.9, 2.6]]]) {
    shroom.push(box(0.14 * s, 0.6 * s, 0.14 * s, x, 0.3 * s, z, [0.9, 0.95, 1.1]));
    shroom.push(box(0.6 * s, 0.22 * s, 0.6 * s, x, 0.65 * s, z, c));
    shroom.push(box(0.36 * s, 0.14 * s, 0.36 * s, x, 0.82 * s, z, c));
  }
  // 冰晶叢（發光）
  const crystal = [];
  for (const [x, z, h, rz, rx] of [[0, 0, 2.0, 0, 0], [0.5, 0.2, 1.3, -0.4, 0.2], [-0.45, 0.25, 1.1, 0.45, -0.1], [0.1, -0.45, 0.9, 0.1, 0.5]]) {
    const g = new THREE.OctahedronGeometry(1, 0).scale(0.28, h / 2, 0.28).rotateX(rx).rotateZ(rz).translate(x, h * 0.42, z);
    crystal.push(paint(g, [0.55, 1.7, 2.6]));
  }
  // 樹樁（有雪）
  const stump = [box(0.8, 0.7, 0.8, 0, 0.35, 0, 0x5e4330), box(0.7, 0.04, 0.7, 0, 0.72, 0, 0xc49a6c), box(0.6, 0.16, 0.6, 0.05, 0.8, 0, SNOW)];
  PROPS = { bush: merged(bush), log: merged(log), rock, boulder, shroom: merged(shroom), crystal: merged(crystal), stump: merged(stump) };
  return PROPS;
}

// ---------- 🧊 結冰湖紋理（裂紋 + 氣泡 + 邊白）----------
let ICE = null;
export function iceTexture() {
  if (ICE) return ICE;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#9fd8f5');
  g.addColorStop(0.5, '#7cc2ea');
  g.addColorStop(1, '#a9def7');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // 深色水影
  for (let i = 0; i < 14; i++) {
    x.fillStyle = `rgba(40,110,170,${0.08 + r() * 0.1})`;
    x.beginPath();
    x.ellipse(r() * 256, r() * 256, 20 + r() * 40, 8 + r() * 20, r() * PI, 0, PI * 2);
    x.fill();
  }
  // 裂紋
  x.strokeStyle = 'rgba(235,250,255,0.85)';
  for (let i = 0; i < 16; i++) {
    x.lineWidth = 1 + r() * 1.5;
    x.beginPath();
    let px = r() * 256, py = r() * 256;
    x.moveTo(px, py);
    for (let k = 0; k < 6; k++) {
      px += (r() - 0.5) * 60;
      py += (r() - 0.5) * 60;
      x.lineTo(px, py);
    }
    x.stroke();
  }
  // 氣泡
  for (let i = 0; i < 60; i++) {
    x.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.5})`;
    x.fillRect(Math.floor(r() * 256), Math.floor(r() * 256), 2 + Math.floor(r() * 2), 2 + Math.floor(r() * 2));
  }
  // 風吹過嘅雪痕
  for (let i = 0; i < 20; i++) {
    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.fillRect(r() * 256, r() * 256, 20 + r() * 40, 2);
  }
  ICE = new THREE.CanvasTexture(c);
  ICE.colorSpace = THREE.SRGBColorSpace;
  ICE.wrapS = ICE.wrapT = THREE.RepeatWrapping;
  ICE.magFilter = THREE.NearestFilter;
  return ICE;
}

// ---------- 🧪 Dr Toxin 營地 ----------
// B = kit.js builder；P(ax, az) → [x, z] 世界座標（已經轉咗）；rot = 營地方向；wy = 地面
export function buildToxinCamp(B, P, wy, rot, r) {
  const GREEN = 0x3e6b2f, TENT = 0x5d7f3a, TENT2 = 0x4a6a2e;
  // 兩個軍綠帳篷（方塊 A 字）
  for (const [ax, az] of [[-4.2, -2.5], [3.8, -3.2]]) {
    const [x, z] = P(ax, az);
    B.geo('paint', new THREE.ConeGeometry(2.4, 2.4, 4), x, wy + 1.2, z, ax < 0 ? TENT : TENT2, { ry: -rot + PI / 4 });
    B.geo('dark', new THREE.BoxGeometry(0.9, 1.5, 0.1), x + Math.sin(rot) * 0, wy + 0.75, z, 0x1b2416, { ry: -rot });
    B.solid({ x0: x - 1.6, x1: x + 1.6, y0: wy - 1, y1: wy + 2.2, z0: z - 1.6, z1: z + 1.6 });
  }
  // 爛咗嘅鑽油塔（Dr Toxin 掘 Bunker 用）
  {
    const [x, z] = P(0, 3.5);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box('dark', x + dx * 1.1 - 0.12, x + dx * 1.1 + 0.12, wy, wy + 6.5, z + dz * 1.1 - 0.12, z + dz * 1.1 + 0.12, 0x5d6672);
    for (const y of [1.6, 3.2, 4.8]) {
      B.box('hazard', x - 1.25, x + 1.25, wy + y, wy + y + 0.18, z - 1.25, z - 1.05, 0xffffff);
      B.box('hazard', x - 1.25, x + 1.25, wy + y, wy + y + 0.18, z + 1.05, z + 1.25, 0xffffff);
    }
    B.box('dark', x - 1.4, x + 1.4, wy + 6.5, wy + 7.0, z - 1.4, z + 1.4, 0x3a3f48);
    B.geo('dark', new THREE.CylinderGeometry(0.22, 0.05, 4.5, 6), x, wy + 2.6, z, 0x9aa3ad);
    B.geo('glow', new THREE.BoxGeometry(0.35, 0.35, 0.35), x + 1.4, wy + 7.2, z, [0.6, 2.6, 0.4]);
    B.solid({ x0: x - 1.4, x1: x + 1.4, y0: wy - 1, y1: wy + 7, z0: z - 1.4, z1: z + 1.4 });
  }
  // 毒桶（發綠光）+ 實驗箱
  for (let k = 0; k < 6; k++) {
    const [x, z] = P(r.range(-5, 5), r.range(-1, 6));
    const lying = k % 3 === 2;
    B.geo('dark', new THREE.CylinderGeometry(0.45, 0.45, 1.1, 8), x, wy + (lying ? 0.45 : 0.55), z, GREEN, { rz: lying ? PI / 2 : 0, ry: r() * PI });
    B.geo('glow', new THREE.CylinderGeometry(0.47, 0.47, 0.14, 8), x, wy + (lying ? 0.45 : 0.75), z, [0.6, 2.4, 0.3], { rz: lying ? PI / 2 : 0, ry: r() * PI });
    if (lying) B.geo('glow', new THREE.CircleGeometry(1.1, 10), x + 0.8, wy + 0.06, z, [0.5, 1.6, 0.25], { rx: -PI / 2 }); // 漏出嚟
  }
  for (let k = 0; k < 4; k++) {
    const [x, z] = P(r.range(-6, 6), r.range(-6, -4));
    B.box('paint', x - 0.6, x + 0.6, wy, wy + 1.0, z - 0.6, z + 0.6, 0xd8dde3, { col: true });
    B.box('hazard', x - 0.62, x + 0.62, wy + 0.4, wy + 0.6, z - 0.62, z + 0.62, 0xffffff);
    B.box('snow', x - 0.62, x + 0.62, wy + 1.0, wy + 1.16, z - 0.62, z + 0.62, 0xffffff);
  }
  // 鐵絲網圍欄（一截截）
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * PI * 2;
    if (k === 2) continue; // 入口
    const [x, z] = P(Math.cos(a) * 8.5, Math.sin(a) * 8.5);
    B.box('dark', x - 0.08, x + 0.08, wy - 0.3, wy + 2.0, z - 0.08, z + 0.08, 0x6b7380);
    const [x2, z2] = P(Math.cos(a + (PI * 2) / 9) * 8.5, Math.sin(a + (PI * 2) / 9) * 8.5);
    for (const y of [0.7, 1.3, 1.9]) {
      const len = Math.hypot(x2 - x, z2 - z);
      B.geo('dark', new THREE.BoxGeometry(len, 0.04, 0.04), (x + x2) / 2, wy + y, (z + z2) / 2, 0x9aa3ad, { ry: -Math.atan2(z2 - z, x2 - x) });
    }
  }
}

// ---------- 😈 Krampus 營地 ----------
export function buildKrampusCamp(B, P, wy, rot, r) {
  const DARK = 0x3b2a26, RED = 0x8e1c24;
  // 尖木柵（一圈，有啲斷咗）
  for (let k = 0; k < 26; k++) {
    if (k % 9 === 4 || r() < 0.18) continue;
    const a = (k / 26) * PI * 2;
    const [x, z] = P(Math.cos(a) * 8, Math.sin(a) * 8);
    const h = 2.2 + r() * 1.2;
    B.box('wood', x - 0.28, x + 0.28, wy - 0.3, wy + h, z - 0.28, z + 0.28, DARK, { col: true });
    B.geo('dark', new THREE.ConeGeometry(0.32, 0.7, 4), x, wy + h + 0.35, z, 0x2a1d1a);
    B.box('snow', x - 0.3, x + 0.3, wy + h - 0.05, wy + h + 0.08, z - 0.3, z + 0.3, 0xffffff);
  }
  // 中間：熄咗嘅營火（餘燼發光）+ 石圈
  {
    const [x, z] = P(0, 0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2;
      B.geo('paint', new THREE.DodecahedronGeometry(0.35, 0), x + Math.cos(a) * 1.1, wy + 0.2, z + Math.sin(a) * 1.1, 0x5a5a63);
    }
    for (let k = 0; k < 4; k++) B.box('wood', x - 0.9, x + 0.9, wy + 0.1, wy + 0.3, z - 0.12, z + 0.12, 0x2a1b14, { ry: (k / 4) * PI });
    B.geo('glow', new THREE.CircleGeometry(0.75, 10), x, wy + 0.08, z, [2.6, 0.8, 0.15], { rx: -PI / 2 });
  }
  // 布袋（Krampus 嘅袋）+ 鐵鏈 + 紅旗（有角 logo 嘅色）
  for (let k = 0; k < 5; k++) {
    const [x, z] = P(r.range(-5.5, 5.5), r.range(-5.5, 5.5));
    if (Math.hypot(...P(0, 0).map((v, i) => v - [x, z][i])) < 2.2) continue;
    B.geo('paint', new THREE.SphereGeometry(0.8, 7, 5), x, wy + 0.6, z, 0x6e5233, { sy: 0.85 });
    B.box('dark', x - 0.15, x + 0.15, wy + 1.15, wy + 1.4, z - 0.15, z + 0.15, 0x3a2a1c);
  }
  for (const [ax, az] of [[-5, 4], [5, 4]]) {
    const [x, z] = P(ax, az);
    B.box('dark', x - 0.1, x + 0.1, wy - 0.3, wy + 5.2, z - 0.1, z + 0.1, 0x2a1d1a);
    B.geo('paint', new THREE.BoxGeometry(1.4, 2.2, 0.06), x + Math.cos(rot) * 0.75, wy + 3.9, z + Math.sin(rot) * 0.75, RED, { ry: -rot });
    B.geo('dark', new THREE.ConeGeometry(0.22, 0.6, 4), x + Math.cos(rot) * 0.4, wy + 4.2, z + Math.sin(rot) * 0.4, 0x1a1210, { ry: -rot, rz: 0.5 }); // 旗上嘅角
    B.geo('dark', new THREE.ConeGeometry(0.22, 0.6, 4), x + Math.cos(rot) * 1.1, wy + 4.2, z + Math.sin(rot) * 1.1, 0x1a1210, { ry: -rot, rz: -0.5 });
  }
  // 鐵籠（開咗門，入面冇嘢）
  {
    const [x, z] = P(4.5, -3.5);
    for (let k = 0; k < 7; k++) {
      const a = (k / 8) * PI * 2;
      B.box('dark', x + Math.cos(a) * 1.1 - 0.06, x + Math.cos(a) * 1.1 + 0.06, wy, wy + 2.2, z + Math.sin(a) * 1.1 - 0.06, z + Math.sin(a) * 1.1 + 0.06, 0x4a4f58);
    }
    B.geo('dark', new THREE.CylinderGeometry(1.25, 1.25, 0.2, 8), x, wy + 2.25, z, 0x3a3f48);
    B.geo('dark', new THREE.CylinderGeometry(1.25, 1.25, 0.2, 8), x, wy + 0.1, z, 0x3a3f48);
    B.box('snow', x - 1.1, x + 1.1, wy + 2.35, wy + 2.5, z - 1.1, z + 1.1, 0xffffff);
    B.solid({ x0: x - 1.3, x1: x + 1.3, y0: wy - 1, y1: wy + 2.4, z0: z - 1.3, z1: z + 1.3 });
  }
}
