// ☄️ Meteoric Shop 寵物模型（小朋友 Issue #10）：Meteoric Soul、Meteor Elephant、Meteoric Walrus、
// Meteor Golem Bros、Meteor Dragon、Cosmic Arcadragon（Eternal）
// 風格：同 echoPetModels.js 一樣（圓角方塊 + 大眼 + 深色描邊），主題係「深藍隕石 + 發光藍水晶 + 星空」
// 全部面向 -z；回傳 Group：userData.animate(time, moving)、userData.height、userData.move
// meteorShop.js 都用呢度嘅 kit 整舖頭同 Meteoric Chest

import * as THREE from 'three';
import { win, ramp } from './petMoves.js'; // 🐾 Issue #39：簽名動作
import { box as BX, ball as ball3, slab } from './modelKit.js'; // Issue #39 第 3 階段：Meteor Elephant／龍公仔款
import { leg as leg3, walk as walk3, eye as eye3, blush as blush3, cyl as cyl3, cone as cone3, bake as bake3 } from './animals20v3.js';
import { headBox, eyes2, blush2, mouth } from './animals30.js';
import { V, M, GLOW, B, S, pivot, cone, cyl, torus, tube, limb, bigEyes, smile, shape, rig, outline } from './echoPetModels.js';

const PI = Math.PI;
// 顏色
export const ROCK = 0x2c3d73; // 深藍隕石
export const ROCK2 = 0x1f2a52; // 再深啲
export const ROCK3 = 0x4a63ad; // 淺啲（高光面）
export const CYAN = 0x40c4ff; // 水晶藍
export const ICE = 0xb3e5fc; // 冰白
export const AQUA = 0x18ffff;
export const VIOLET = 0x7c4dff;
export const PINK = 0xff80ab;

// 每隻寵物自己一份會郁嘅發光材質（cache 嗰啲係共用，唔可以逐隻閃）
export const glowMat = (c, i = 2.2, extra = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.25, ...extra });
const ghostMat = (c, o = 0.35) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });

// 💎 水晶（拉長嘅八面體，有描邊）
const OCTA = new THREE.OctahedronGeometry(1, 0);
export function crystal(parent, r, h, x, y, z, material, { rx = 0, rz = 0, line = 0.08 } = {}) {
  const m = new THREE.Mesh(OCTA, material);
  m.scale.set(r, h, r);
  m.position.set(x, y, z);
  m.rotation.set(rx, PI / 4, rz);
  m.castShadow = true;
  parent.add(m);
  if (line) outline(m, line);
  return m;
}
// 一撮水晶（中間大、兩邊細）
export function crystalCluster(parent, s, x, y, z, material, tilt = 0) {
  const p = pivot(parent, x, y, z);
  p.rotation.z = tilt;
  crystal(p, 0.09 * s, 0.26 * s, 0, 0.2 * s, 0, material);
  crystal(p, 0.06 * s, 0.17 * s, -0.11 * s, 0.12 * s, 0.03 * s, material, { rz: 0.5 });
  crystal(p, 0.055 * s, 0.15 * s, 0.1 * s, 0.1 * s, -0.04 * s, material, { rz: -0.55 });
  return p;
}
// 發光裂紋（一條細方條）
export function crack(parent, x, y, z, len, rz, material, thick = 0.022) {
  const m = B(parent, thick, len, thick, CYAN, x, y, z, material, { r: 0.45 });
  m.rotation.z = rz;
  return m;
}
// 細星星（四角星：兩粒拉扁嘅八面體）
export function starBit(parent, s, x, y, z, material) {
  const p = pivot(parent, x, y, z);
  for (const r of [0, PI / 2]) {
    const m = new THREE.Mesh(OCTA, material);
    m.scale.set(s * 0.35, s, s * 0.2);
    m.rotation.z = r;
    p.add(m);
  }
  return p;
}
// 彗星尾（一串越嚟越細、越嚟越透明嘅光波波）
function cometTail(parent, n, r0, dir, color) {
  const balls = [];
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), ghostMat(color, 0.55 * (1 - k)));
    m.scale.setScalar(r0 * (1 - k * 0.8));
    m.position.copy(dir.clone().multiplyScalar(i * r0 * 0.9));
    parent.add(m);
    balls.push(m);
  }
  return balls;
}
// 面（大眼 + 笑口 + 面紅）
function cuteFace(head, { dx, y, z, r, iris = CYAN, mouthY, mouthW = 0.05, blush = PINK, blushX }) {
  const eyes = bigEyes(head, dx, y, z, r, iris, { glow: true, glowI: 0.9 });
  smile(head, 0, mouthY, z - 0.005, mouthW, 0x0d1030, {}, 2.2);
  for (const s of [-1, 1]) S(head, r * 0.55, r * 0.32, r * 0.15, blush, s * (blushX ?? dx * 1.45), y - r * 1.15, z + r * 0.1, { transparent: true, opacity: 0.75, emissive: blush, emissiveIntensity: 0.4 }, { lo: true });
  return eyes;
}

// =============== ☄️ Meteoric Soul（Common）===============
// 細細粒隕石仔：圓角石頭身 + 藍色裂紋 + 大眼，頭頂一撮藍火，後面拖住彗星尾
function meteoricSoul() {
  const g = new THREE.Group();
  const root = pivot(g);
  const crackM = glowMat(CYAN, 2.4);
  const fireM = glowMat(AQUA, 3);
  const fireM2 = glowMat(ICE, 3.5);
  const body = pivot(root, 0, 0.5, 0);
  B(body, 0.66, 0.58, 0.58, ROCK, 0, 0, 0, {}, { line: 0.07, r: 0.32 });
  B(body, 0.5, 0.12, 0.45, ROCK3, 0, 0.27, 0.0, {}, { r: 0.4 }); // 頂嘅高光
  // 石坑
  for (const [x, y, s] of [[0.22, -0.12, 0.07], [-0.24, 0.1, 0.05], [0.25, 0.14, 0.04]]) S(body, s, s, s * 0.4, ROCK2, x, y, -0.29, {}, { lo: true });
  crack(body, -0.2, -0.13, -0.295, 0.16, 0.6, crackM);
  crack(body, 0.33, 0.02, 0.05, 0.2, -0.3, crackM).rotation.y = PI / 2;
  crack(body, -0.33, -0.05, 0.08, 0.18, 0.4, crackM).rotation.y = PI / 2;
  const eyes = cuteFace(body, { dx: 0.13, y: 0.02, z: -0.27, r: 0.095, mouthY: -0.12, mouthW: 0.045 });
  // 細手
  const arms = [-1, 1].map((s) => {
    const a = pivot(body, s * 0.34, -0.08, -0.02);
    S(a, 0.08, 0.1, 0.08, ROCK3, s * 0.03, -0.06, 0, {}, { line: 0.08 });
    return a;
  });
  // 頭頂藍火（3 條火舌）
  const flames = [[-0.12, 0.8], [0, 1.15], [0.12, 0.85]].map(([x, h], i) => {
    const f = pivot(body, x, 0.3, 0.04);
    S(f, 0.1 * h, 0.1 * h, 0.1 * h, AQUA, 0, 0.05, 0, fireM, { lo: true });
    cone(f, 0.095 * h, 0.3 * h, AQUA, 0, 0.2 * h, 0, fireM, 14);
    S(f, 0.05 * h, 0.05 * h, 0.05 * h, ICE, 0, 0.08, -0.02, fireM2, { lo: true });
    f.rotation.z = (1 - i) * 0.25;
    return f;
  });
  // 彗星尾（向後面 +z、向上少少）
  const tail = pivot(body, 0, 0.1, 0.3);
  const balls = cometTail(tail, 7, 0.17, V(0, 0.35, 1).normalize(), CYAN);
  // 光暈
  const aura = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), ghostMat(CYAN, 0.08));
  aura.scale.setScalar(0.62);
  body.add(aura);
  return rig(g, root, {
    gait: 'float',
    // 🐾 簽名動作：彗星衝刺 —— 飛高轉兩個圈，頭頂藍火燒到好大，雙手張開
    sig(t, k, p) {
      body.rotation.y = PI * 4 * ramp(p, 0.1, 0.7);
      body.position.y += 0.3 * win(p, 0.05, 0.85);
      flames.forEach((f) => (f.scale.y *= 1 + 1.2 * win(p, 0.3, 0.95)));
      arms.forEach((a, i) => (a.rotation.z += (i ? 1 : -1) * 0.9 * k));
      tail.rotation.x = 0.4 * win(p, 0.1, 0.7);
    },
    jump(j) {
      arms.forEach((a, i) => (a.rotation.z += (i ? 1 : -1) * 0.6 * j));
    },
    eyes, height: 1.15,
    tick(t, m) {
      body.position.y = 0.55 + Math.sin(t * 2.4) * 0.07 + Math.abs(Math.sin(t * 9)) * 0.05 * m;
      body.rotation.z = Math.sin(t * 1.6) * 0.06;
      body.rotation.x = m * 0.12;
      arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * (0.3 + Math.sin(t * 3 + i) * 0.3)));
      flames.forEach((f, i) => f.scale.set(1, 0.85 + Math.sin(t * 10 + i * 2.1) * 0.2, 1));
      fireM.emissiveIntensity = 2.6 + Math.sin(t * 7) * 0.6;
      crackM.emissiveIntensity = 1.8 + Math.sin(t * 2.5) * 0.8;
      tail.rotation.y = Math.sin(t * 2) * 0.25;
      balls.forEach((b, i) => (b.position.x = Math.sin(t * 4 - i * 0.7) * 0.03 * i));
      aura.material.opacity = 0.06 + Math.sin(t * 2.2) * 0.03;
    },
  });
}

// =============== 🐘 Meteor Elephant（Rare）===============
// 深藍隕石大象：發光藍裂紋、水晶象牙、大耳仔入面有發光紋、背上一撮水晶、鼻會捲
function meteorElephant() {
  // Issue #39 第 3 階段：方塊款 → 頭 20 隻大笨象（animals20v3 elephant3）嗰種公仔款：大圓頭、藍色發光大眼識眨、面紅、彎彎大耳；
  // 保留：深藍隕石皮、發光藍色裂紋、背上水晶、水晶象牙、發光鼻尖、尾尖水晶
  const g = new THREE.Group();
  const root = pivot(g);
  root.name = 'root';
  const crackM = glowMat(CYAN, 2.2);
  const crystM = glowMat(CYAN, 1.4, { roughness: 0.1, metalness: 0.1 });
  const tuskM = glowMat(ICE, 1.2, { roughness: 0.1 });
  const SC = 0.46; // 公仔大笨象（高 3.4）縮到 1.55
  const body = pivot(root, 0, 0, 0);
  body.name = 'body';
  body.scale.setScalar(SC);
  const legObjs = [[-0.58, -0.75], [0.58, -0.75], [-0.58, 0.78], [0.58, 0.78]].map(([x, z], i) => {
    const l = leg3(body, x, 1.6, z, 0.64, ROCK2, { thick: 1.12, toes: ICE, foot: ROCK3 });
    l.hip.name = 'leg' + ['FL', 'FR', 'BL', 'BR'][i];
    return l;
  });
  const legs = legObjs.map((l) => l.hip);
  BX(body, 2.0, 1.75, 2.5, ROCK, 0, 2.2, 0.02, 0.45);
  ball3(body, 0.85, 0.42, 0.95, ROCK3, 0, 2.95, -0.25); // 背脊（淺啲）
  for (const s of [-1, 1]) for (const [y, z, len, rz] of [[2.3, -0.4, 0.7, 0.5], [2.1, 0.5, 0.6, -0.6], [2.6, 0.2, 0.4, 0.2]]) {
    const c = BX(body, 0.04, len, 0.08, CYAN, s * 1.0, y, z, 0.3);
    c.material = crackM;
    c.rotation.x = rz;
  }
  crystalCluster(body, 2.8, 0, 3.15, 0.15, crystM).userData.noSaddle = true; // 騎嘅時候馬鞍喺背脊（唔好企喺水晶頂）
  crystalCluster(body, 1.8, -0.5, 3.0, 0.85, crystM, 0.3);
  crystalCluster(body, 1.7, 0.5, 3.0, -0.6, crystM, -0.3);
  const tail = pivot(body, 0, 2.55, 1.26);
  tail.name = 'tail0';
  tail.rotation.x = -0.35;
  cyl3(tail, 0.05, 0.04, 0.75, ROCK2, 0, -0.37, 0);
  crystal(tail, 0.1, 0.18, 0, -0.8, 0, crystM, { line: 0 });
  // 頭
  const neck = pivot(body, 0, 2.75, -1.22);
  const head = pivot(neck);
  head.name = 'head';
  const zf = -0.84;
  BX(head, 1.42, 1.36, 1.08, ROCK, 0, 0.05, -0.3, 0.46);
  for (const s of [-1, 1]) ball3(head, 0.36, 0.3, 0.32, ROCK3, s * 0.28, 0.6, -0.5); // 額頭兩嚿（淺啲）
  const eyes = [-1, 1].map((s, i) => {
    const e = eye3(head, s * 0.47, 0.16, zf + 0.06, 0.13, { iris: CYAN, turn: 0.35, lash: 0x0d1030 });
    e.name = 'eye' + 'LR'[i];
    return e;
  });
  for (const s of [-1, 1]) blush3(head, s * 0.56, -0.14, zf + 0.12, 0.1, s * -0.45);
  const hc = BX(head, 0.04, 0.3, 0.06, CYAN, 0.3, 0.42, zf + 0.12, 0.3); // 額頭裂紋
  hc.material = crackM;
  hc.rotation.z = 0.6;
  ball3(head, 0.16, 0.09, 0.1, 0xd88c8c, 0, -0.56, zf + 0.12); // 下唇
  const L = 1.2;
  const bend = (x, y) => 0.2 * Math.max(0, -x / L) ** 1.6 * L + 0.1 * ((y + L * 0.3) / L) ** 2;
  const cx = -L * 0.5;
  const cy = -L * 0.3;
  const EAR = [[0.05, 0.14], [-0.3, 0.38], [-0.76, 0.4], [-1.08, 0.18], [-1.2, -0.25], [-1.05, -0.66], [-0.8, -0.94], [-0.52, -1.26], [-0.32, -1.22], [-0.25, -0.84], [-0.1, -0.46], [0.05, -0.22]];
  const inner = EAR.map(([x, y]) => [cx + (x - cx) * 0.76, cy + (y - cy) * 0.76]);
  const ears = [-1, 1].map((s, i) => {
    const ear = pivot(head, s * 0.66, 0.3, -0.12);
    ear.name = 'ear' + 'LR'[i];
    const sc = pivot(ear);
    sc.scale.x = s;
    slab(sc, EAR, 0.08, ROCK, { plane: 'side', key: 'mele-ear', bevel: 0.04, bend });
    slab(sc, inner, 0.03, ROCK2, { plane: 'side', key: 'mele-in', bevel: 0.02, bend, x: 0.09 });
    const c = BX(sc, 0.03, 0.4, 0.05, CYAN, 0.11, -0.3, 0.45, 0.3); // 耳仔入面發光紋
    c.material = crackM;
    c.rotation.x = 0.7;
    return ear;
  });
  // 象鼻：4 節，鼻尖發光
  const R = [0.26, 0.22, 0.18, 0.15, 0.12];
  const trunk = [];
  let parent = pivot(head, 0, -0.22, zf + 0.08);
  for (let i = 0; i < 4; i++) {
    const seg = i ? pivot(parent, 0, -0.34, 0) : parent;
    seg.name = 'trunk' + i;
    ball3(seg, R[i], R[i], R[i], i % 2 ? ROCK3 : ROCK, 0, 0, 0);
    cyl3(seg, R[i], R[i + 1], 0.35, i % 2 ? ROCK3 : ROCK, 0, -0.175, 0);
    trunk.push(seg);
    parent = seg;
  }
  ball3(parent, 0.14, 0.08, 0.14, CYAN, 0, -0.36, 0, crackM); // 鼻尖發光
  // 水晶象牙
  for (const s of [-1, 1]) {
    const t1 = pivot(head, s * 0.32, -0.42, zf + 0.15);
    t1.rotation.set(0.75, 0, s * 0.14);
    cone3(t1, 0.09, 0.62, ICE, 0, -0.3, 0).material = tuskM;
  }
  bake3(g);
  return rig(g, root, {
    // 🐾 簽名動作：前腳抬起，象鼻捲高吹喇叭，大耳仔拍拍拍
    sig(t, k, p) {
      const w = win(p, 0.05, 0.85);
      trunk.forEach((tp, i) => (tp.rotation.x += (0.4 + 0.12 * i) * w + 0.06 * Math.sin(t * 16) * w));
      ears.forEach((e, i) => (e.rotation.y += (i ? 1 : -1) * 0.5 * Math.sin(t * 14) * w));
      neck.rotation.x = 0.2 * w;
      root.rotation.x += 0.18 * w;
      root.position.y += 0.42 * Math.sin(0.18 * w);
      legs[0].rotation.x += 0.6 * w;
      legs[1].rotation.x += 0.6 * w;
    },
    jump(j) {
      legs.forEach((l, i) => (l.rotation.x += (i < 2 ? 0.6 : -0.6) * j));
      trunk.forEach((tp) => (tp.rotation.x += 0.2 * j));
    },
    eyes, height: 1.55,
    tick(t, m) {
      walk3(legObjs, t, m, 6, 0.32);
      body.position.y = Math.abs(Math.sin(t * 6)) * 0.03 * m;
      ears.forEach((e, i) => (e.rotation.y = (i ? 1 : -1) * (0.45 + Math.sin(t * 2.2) * 0.18)));
      trunk.forEach((p, i) => (p.rotation.x = [0.12, 0.08, 0.14, 0.26][i] + Math.sin(t * 1.5 - i * 0.55) * (0.08 + i * 0.03)));
      head.rotation.z = Math.sin(t * 1.1) * 0.04;
      neck.rotation.y = Math.sin(t * 0.6) * 0.2 * (1 - m);
      tail.rotation.z = Math.sin(t * 3) * 0.3;
      crackM.emissiveIntensity = 1.8 + Math.sin(t * 2.4) * 0.8;
      crystM.emissiveIntensity = 1.2 + Math.sin(t * 3.1) * 0.5;
    },
  });
}

// =============== 🦭 Meteoric Walrus（Epic）===============
// 肥嘟嘟藍灰色海象：好長嘅發光水晶牙、胖面珠 + 鬚、背上一排水晶、身上有發光星星點
function meteoricWalrus() {
  const g = new THREE.Group();
  const root = pivot(g);
  const skin = 0x5865a8;
  const skin2 = 0x434e8c;
  const belly = 0x8fa3e0;
  const crystM = glowMat(CYAN, 1.5, { roughness: 0.1 });
  const tuskM = glowMat(ICE, 1.6, { roughness: 0.08 });
  const starM = glowMat(ICE, 2.5);
  const body = pivot(root, 0, 0.5, 0.1);
  B(body, 1.0, 0.82, 1.3, skin, 0, 0, 0, {}, { line: 0.05, r: 0.45 });
  B(body, 0.78, 0.5, 0.9, belly, 0, -0.18, -0.12, {}, { r: 0.45 });
  B(body, 0.62, 0.42, 0.5, skin2, 0, -0.05, 0.75, {}, { line: 0.07, r: 0.45 }); // 屁股
  // 背上一排水晶
  [[0, 0.42, -0.25, 1.0], [0, 0.42, 0.1, 1.2], [0, 0.38, 0.42, 0.9]].forEach(([x, y, z, s], i) => crystalCluster(body, s, x, y, z, crystM, (i - 1) * 0.15));
  // 星星點
  const stars = [[0.5, 0.15, -0.2], [0.5, -0.05, 0.25], [-0.5, 0.1, 0.0], [-0.5, -0.1, 0.35], [0.3, 0.38, 0.35]].map(([x, y, z]) => {
    const st = starBit(body, 0.07, x, y, z, starM);
    st.rotation.y = x > 0 ? PI / 2 : -PI / 2;
    return st;
  });
  // 前鰭
  const flips = [-1, 1].map((s) => {
    const f = pivot(body, s * 0.45, -0.3, -0.3);
    B(f, 0.42, 0.08, 0.26, skin2, s * 0.18, -0.06, 0, {}, { line: 0.12, r: 0.45 });
    return f;
  });
  // 尾鰭
  const tail = pivot(body, 0, -0.18, 1.0);
  for (const s of [-1, 1]) B(tail, 0.36, 0.07, 0.24, skin2, s * 0.17, 0, 0.08, {}, { line: 0.12, r: 0.45 }).rotation.y = s * 0.4;
  // 頭
  const head = pivot(body, 0, 0.38, -0.62);
  B(head, 0.72, 0.6, 0.6, skin, 0, 0, 0, {}, { line: 0.06, r: 0.42 });
  const eyes = cuteFace(head, { dx: 0.16, y: 0.1, z: -0.28, r: 0.075, mouthY: -0.24, mouthW: 0.035, blushX: 0.27 });
  // 胖面珠（兩粒）+ 鬚點 + 鼻
  for (const s of [-1, 1]) {
    S(head, 0.15, 0.12, 0.1, belly, s * 0.11, -0.1, -0.3, {}, { line: 0.06 });
    for (let i = 0; i < 3; i++) S(head, 0.012, 0.012, 0.01, 0x1a237e, s * (0.07 + (i % 2) * 0.06), -0.07 - Math.floor(i / 2) * 0.05, -0.395, {}, { lo: true });
  }
  S(head, 0.06, 0.045, 0.04, 0x1a1f3d, 0, -0.02, -0.38, { roughness: 0.15 });
  // 水晶長牙（向下）
  const tusks = [-1, 1].map((s) => {
    const tk = pivot(head, s * 0.1, -0.18, -0.3);
    const c = cone(tk, 0.045, 0.42, ICE, 0, -0.21, 0, tuskM, 8);
    c.rotation.x = PI;
    outline(c, 0.08);
    return tk;
  });
  return rig(g, root, {
    // 🐾 簽名動作：抬頭「嗚嗚」叫，雙鰭拍手拍拍拍，扭吓扭吓
    sig(t, k, p) {
      flips.forEach((f, i) => (f.rotation.z += (i ? 1 : -1) * 0.8 * Math.abs(Math.sin(t * 12)) * k));
      head.rotation.x += 0.4 * k;
      root.rotation.z += 0.15 * Math.sin(t * 6) * k;
      tail.rotation.x = -0.4 * k;
    },
    jump(j) {
      flips.forEach((f, i) => (f.rotation.z += (i ? 1 : -1) * 0.6 * j));
    },
    eyes, height: 1.3,
    tick(t, m) {
      const hop = Math.abs(Math.sin(t * 5)) * m;
      body.position.y = 0.5 + hop * 0.1 + Math.sin(t * 1.4) * 0.015;
      body.scale.set(1 + hop * 0.04, 1 - hop * 0.05, 1);
      body.rotation.x = Math.sin(t * 5) * 0.05 * m;
      flips.forEach((f, i) => (f.rotation.z = (i ? 1 : -1) * (-0.2 + Math.sin(t * (m ? 5 : 2) + i * PI) * (m ? 0.35 : 0.15))));
      tail.rotation.y = Math.sin(t * 2.5) * 0.25;
      head.rotation.z = Math.sin(t * 1.2) * 0.06;
      head.rotation.x = Math.sin(t * 0.8) * 0.05;
      tusks.forEach((tk) => (tk.rotation.x = Math.sin(t * 1.2) * 0.03));
      crystM.emissiveIntensity = 1.2 + Math.sin(t * 2.6) * 0.6;
      tuskM.emissiveIntensity = 1.3 + Math.sin(t * 3.2) * 0.5;
      stars.forEach((s, i) => s.scale.setScalar(0.8 + Math.max(0, Math.sin(t * 3 + i * 1.7)) * 0.5));
    },
  });
}

// =============== 🗿 Meteor Golem Bros（Legendary）===============
// 兩隻細隕石石人（一隻藍、一隻紫）手拖手：大頭、發光心核、頭頂水晶；行路一齊擺，間中擊掌
function golem(parent, x, { body: col, body2, light, core, scale }) {
  const p = pivot(parent, x, 0, 0);
  p.scale.setScalar(scale);
  const coreM = glowMat(core, 2.8);
  const crackM = glowMat(core, 2);
  const crystM = glowMat(core, 1.4, { roughness: 0.1 });
  const legs = [-1, 1].map((s) => {
    const hip = pivot(p, s * 0.15, 0.32, 0);
    B(hip, 0.2, 0.28, 0.22, body2, 0, -0.14, 0, {}, { line: 0.08 });
    B(hip, 0.24, 0.09, 0.27, col, 0, -0.29, -0.02, {}, { r: 0.35 });
    return hip;
  });
  const torso = pivot(p, 0, 0.6, 0);
  B(torso, 0.6, 0.46, 0.42, col, 0, 0, 0, {}, { line: 0.06, r: 0.3 });
  B(torso, 0.44, 0.1, 0.36, light, 0, 0.22, 0, {}, { r: 0.4 });
  const coreBall = S(torso, 0.07, 0.07, 0.04, 0xffffff, 0, 0.0, -0.215, coreM);
  torus(torso, 0.1, 0.018, core, 0, 0, -0.212, coreM);
  crack(torso, -0.2, -0.08, -0.213, 0.12, 0.5, crackM);
  crack(torso, 0.22, 0.1, -0.213, 0.1, -0.4, crackM);
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 0.36, 0.12, 0);
    B(sh, 0.2, 0.2, 0.22, body2, 0, 0, 0, {}, { line: 0.08 });
    B(sh, 0.16, 0.22, 0.18, col, 0, -0.2, 0, {}, { line: 0.08 });
    B(sh, 0.22, 0.18, 0.22, body2, 0, -0.38, -0.01, {}, { line: 0.08 });
    return sh;
  });
  const head = pivot(torso, 0, 0.47, -0.02);
  B(head, 0.56, 0.48, 0.46, col, 0, 0, 0, {}, { line: 0.06, r: 0.32 });
  B(head, 0.4, 0.08, 0.36, light, 0, 0.23, 0, {}, { r: 0.4 });
  const eyes = cuteFace(head, { dx: 0.12, y: 0.02, z: -0.225, r: 0.075, iris: core, mouthY: -0.13, mouthW: 0.04, blushX: 0.19 });
  crystalCluster(head, 0.9, 0.05, 0.22, 0.02, crystM, -0.2);
  return { p, legs, arms, torso, head, eyes, coreM, coreBall, crystM };
}
function meteorGolemBros() {
  const g = new THREE.Group();
  const root = pivot(g);
  const big = golem(root, -0.36, { body: ROCK, body2: ROCK2, light: ROCK3, core: CYAN, scale: 1.12 });
  const small = golem(root, 0.4, { body: 0x3d2f78, body2: 0x2b2056, light: 0x6650b8, core: 0xb388ff, scale: 0.95 });
  small.p.rotation.y = -0.15;
  big.p.rotation.y = 0.15;
  // 兩兄弟之間一粒浮住嘅細隕石（佢哋嘅「寵物」）
  const pebble = pivot(root, 0.02, 1.25, -0.05);
  B(pebble, 0.14, 0.12, 0.13, ROCK3, 0, 0, 0, {}, { line: 0.1, r: 0.35 });
  const pebbleTail = cometTail(pebble, 4, 0.07, V(0.3, 0.4, 1).normalize(), CYAN);
  return rig(g, root, {
    // 🐾 簽名動作：大佬將細佬托上膊頭，細佬喺上面揮手，之後放返落嚟
    sig(t, k, p) {
      const lift = win(p, 0.1, 0.9);
      small.p.position.x = 0.4 - 0.76 * lift;
      small.p.position.y += 1.15 * lift;
      small.p.position.z = 0.08 * lift;
      big.arms.forEach((a) => (a.rotation.x += -2.6 * lift));
      small.arms.forEach((a, i) => (a.rotation.z += (i ? 1 : -1) * (1.6 + 0.4 * Math.sin(t * 10)) * win(p, 0.25, 0.8)));
      small.legs.forEach((l) => (l.rotation.x += -0.8 * lift));
      pebble.position.x = 0.02 + 0.6 * lift;
    },
    jump(j) {
      [big, small].forEach((b) => {
        b.arms.forEach((a) => (a.rotation.x += -1.0 * j));
        b.legs[0].rotation.x += -0.5 * j;
        b.legs[1].rotation.x += 0.5 * j;
      });
    },
    eyes: [...big.eyes, ...small.eyes], height: 1.55,
    tick(t, m) {
      const five = (t % 6) > 5 && m < 0.5; // 間中擊掌
      [big, small].forEach((b, i) => {
        const ph = t * 6 + i * PI;
        const sw = Math.sin(ph) * 0.5 * m;
        b.legs[0].rotation.x = sw;
        b.legs[1].rotation.x = -sw;
        b.arms[0].rotation.x = -sw * 0.8 + Math.sin(t * 1.3 + i) * 0.06;
        b.arms[1].rotation.x = sw * 0.8 - Math.sin(t * 1.3 + i) * 0.06;
        b.p.position.y = Math.abs(Math.sin(ph)) * 0.05 * m + (five ? Math.sin((t % 1) * PI) * 0.08 : 0);
        b.torso.rotation.z = Math.sin(ph) * 0.06 * m + Math.sin(t * 0.9 + i) * 0.03;
        b.head.rotation.z = Math.sin(t * 1.4 + i * 2) * 0.08;
        b.coreM.emissiveIntensity = 2.2 + Math.sin(t * 3 + i) * 0.8;
        b.crystM.emissiveIntensity = 1.1 + Math.sin(t * 2.4 + i) * 0.5;
      });
      // 擊掌：大佬右手、細佬左手舉高
      if (five) {
        big.arms[1].rotation.set(0, 0, 2.4);
        small.arms[0].rotation.set(0, 0, -2.4);
      } else {
        big.arms[1].rotation.z = 0.12;
        small.arms[0].rotation.z = -0.12;
      }
      pebble.position.y = 1.25 + Math.sin(t * 2) * 0.08;
      pebble.rotation.set(t * 0.8, t * 1.2, 0);
      pebbleTail.forEach((b, i) => (b.material.opacity = 0.4 * (1 - i / 4) * (0.7 + Math.sin(t * 5) * 0.3)));
    },
  });
}

// =============== 🐉 龍嘅共用骨架 ===============
const WING = [[0, 0], [0.35, 0.3], [0.8, 0.5], [1.1, 0.42], [0.95, 0.12], [0.78, -0.02], [0.62, -0.14], [0.42, -0.04], [0.26, -0.18], [0.1, -0.06]];
function dragonRig(g, { body: col, body2, belly, wingCol, wingGlow, horn, crystal: crystC, s = 1, sparkles = 0 }) {
  // Issue #39 第 3 階段：方塊龍 → 公仔龍（大圓頭、發光大眼識眨、面紅、笑口、圓圓身、粗尾），水晶、星星、翼、彗星尾火照留
  const root = pivot(g);
  const bellyM = glowMat(belly, 0.9);
  const crystM = glowMat(crystC, 1.6, { roughness: 0.1 });
  const wingM = new THREE.MeshStandardMaterial({ color: wingCol, emissive: wingGlow, emissiveIntensity: 1.1, roughness: 0.35, side: THREE.DoubleSide });
  const starM = glowMat(0xffffff, 3);
  // 腳（大髀 + 小腿 + 腳掌 + 白爪）
  const legs = [[-0.24, -0.3], [0.24, -0.3], [-0.24, 0.32], [0.24, 0.32]].map(([x, z], i) => {
    const l = leg3(root, x * s, 0.45 * s, z * s, 0.19 * s, body2, { foot: col, toes: 0xe1f5fe, thick: 1.2 });
    l.hip.name = 'leg' + ['FL', 'FR', 'BL', 'BR'][i];
    return l.hip;
  });
  // 身：圓圓、肚皮發光
  const body = pivot(root, 0, 0.72 * s, 0);
  body.name = 'body';
  BX(body, 0.68 * s, 0.58 * s, 1.0 * s, col, 0, 0, 0, 0.46);
  BX(body, 0.5 * s, 0.12 * s, 0.82 * s, belly, 0, -0.25 * s, 0, 0.46).material = bellyM;
  // 背脊水晶
  const spikes = [];
  for (let i = 0; i < 4; i++) spikes.push(crystal(body, 0.07 * s, (0.16 - i * 0.02) * s, 0, 0.32 * s, (-0.3 + i * 0.22) * s, crystM, { line: 0 }));
  // 星星（Arcadragon：成身閃）
  const twinkles = [];
  for (let i = 0; i < sparkles; i++) {
    const side = i % 2 ? 1 : -1;
    const st = starBit(body, 0.05 * s, side * 0.345 * s, (-0.1 + ((i * 37) % 10) / 40) * s, (-0.4 + ((i * 53) % 10) / 12) * s, starM);
    st.rotation.y = side * PI / 2;
    st.userData.keep = true; // 每粒自己閃（唔好焊埋）
    twinkles.push(st);
  }
  // 翼
  const wings = [-1, 1].map((sd) => {
    const w = pivot(body, sd * 0.3 * s, 0.24 * s, -0.08 * s);
    w.name = 'wing' + (sd < 0 ? 'L' : 'R');
    w.rotation.x = -0.65; // 翼面向後向上斜：前面望都見到塊翼
    const arm = pivot(w);
    cyl3(arm, 0.035 * s, 0.05 * s, 0.85 * s, body2, sd * 0.42 * s, 0, -0.01 * s).rotation.z = PI / 2; // 翼骨（沿住翼前邊）
    const m = shape(arm, WING, 0.02, wingCol, wingM, { key: 'mtWing' });
    m.scale.set(sd * 0.95 * s, 0.95 * s, 1);
    m.rotation.x = PI / 2;
    m.position.set(0, 0.02 * s, 0.02 * s);
    for (const [x, z] of [[0.45, 0.25], [0.75, 0.3], [0.6, 0.05]]) {
      const st = starBit(arm, 0.045 * s, sd * x * s, 0.04 * s, z * s * -1 + 0.15 * s, starM);
      st.rotation.x = -PI / 2;
    }
    return w;
  });
  // 頸 + 大圓頭
  const neck = pivot(body, 0, 0.18 * s, -0.48 * s);
  neck.name = 'neck';
  BX(neck, 0.34 * s, 0.44 * s, 0.34 * s, col, 0, 0.14 * s, -0.04 * s, 0.46);
  BX(neck, 0.22 * s, 0.34 * s, 0.06 * s, belly, 0, 0.12 * s, -0.2 * s, 0.4).material = bellyM;
  const head = pivot(neck, 0, 0.44 * s, -0.12 * s);
  head.name = 'head';
  const H = headBox(head, 0.62 * s, 0.54 * s, 0.56 * s, col);
  const fz = H.fz(0, -0.1 * s);
  BX(head, 0.42 * s, 0.24 * s, 0.28 * s, body2, 0, -0.11 * s, fz - 0.08 * s, 0.46); // 口鼻
  for (const sd of [-1, 1]) ball3(head, 0.03 * s, 0.022 * s, 0.015 * s, crystC, sd * 0.09 * s, -0.05 * s, fz - 0.22 * s, crystM); // 鼻孔發光
  mouth(head, 0, -0.17 * s, fz - 0.215 * s, 0.028 * s, 0x0d1030);
  const eyes = eyes2(head, H, 0.15 * s, 0.07 * s, 0.09 * s, { iris: crystC });
  for (const e of eyes) e.children[1].material = glowMat(crystC, 0.8, { roughness: 0.15 }); // 眼珠發光
  blush2(head, H, 0.23 * s, -0.06 * s, 0.05 * s);
  for (const sd of [-1, 1]) {
    const h = pivot(head, sd * 0.16 * s, 0.24 * s, H.z + 0.1 * s);
    h.rotation.set(-0.6, 0, sd * -0.35);
    crystal(h, 0.06 * s, 0.2 * s, 0, 0.15 * s, 0, glowMat(horn, 1.4, { roughness: 0.1 }), { line: 0 });
    ball3(head, 0.05 * s, 0.07 * s, 0.05 * s, body2, sd * 0.3 * s, 0.12 * s, H.z + 0.12 * s); // 細耳
  }
  // 尾（5 節，圓圓粗尾）+ 尾尖彗星火
  const tail = [];
  let p = pivot(body, 0, 0.02 * s, 0.46 * s);
  for (let i = 0; i < 5; i++) {
    const r = (0.15 - i * 0.022) * s;
    const c = i % 2 ? body2 : col;
    ball3(p, r, r, r, c, 0, 0, 0);
    cyl3(p, r, r - 0.022 * s, 0.2 * s, c, 0, 0, 0.1 * s).rotation.x = PI / 2;
    p.name = 'tail' + i;
    tail.push(p);
    p = pivot(p, 0, 0, 0.2 * s);
  }
  const fireM = glowMat(crystC, 3);
  const flame = pivot(p, 0, 0, 0.02 * s);
  flame.name = 'flame';
  const fl = cone(flame, 0.09 * s, 0.32 * s, crystC, 0, 0, 0.12 * s, fireM, 12);
  fl.rotation.x = PI / 2;
  S(flame, 0.08 * s, 0.08 * s, 0.08 * s, ICE, 0, 0, 0, fireM, { lo: true });
  // 🐾 Issue #39：簽名動作噴嘅冰火（平時縮到睇唔到，dragonSig 先放大）
  const breath = pivot(head, 0, -0.1 * s, fz - 0.24 * s);
  breath.name = 'breath';
  [ICE, crystC, ICE, crystC].forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), ghostMat(c, 0.7 - i * 0.1));
    b.scale.setScalar((0.07 + i * 0.05) * s);
    b.position.z = -(0.06 + i * 0.17) * s;
    breath.add(b);
  });
  breath.scale.setScalar(0.001);
  return { root, legs, body, wings, neck, head, tail, flame, eyes, bellyM, crystM, twinkles, fireM, spikes, breath };
}
// 🐾 Issue #39：龍嘅簽名動作 —— 向後吸一啖氣、開翼，再向前噴冰火（breath 放大 + 閃下閃下）
function dragonSig(d, t, k, p) {
  const br = win(p, 0.3, 0.88);
  d.neck.rotation.x += 0.35 * win(p, 0.05, 0.32) - 0.2 * br; // 抬頭吸氣（正數 = 向上）→ 向前噴
  d.breath.scale.setScalar(0.001 + br * (1 + 0.15 * Math.sin(t * 30)));
  d.breath.rotation.z = t * 6 * (br > 0 ? 1 : 0);
  d.wings.forEach((w, i) => (w.rotation.z += (i ? -1 : 1) * -0.45 * win(p, 0.05, 0.92)));
  d.tail.forEach((tp, i) => (tp.rotation.x = -0.12 * br * (i + 1) * 0.4));
}
function dragonJump(d, j) {
  d.legs.forEach((l, i) => (l.rotation.x += (i < 2 ? -0.6 : 0.6) * j));
  d.wings.forEach((w, i) => (w.rotation.z += (i ? -1 : 1) * -0.4 * j));
}
function animateDragon(d, t, m, { fly = false, hover = 0 } = {}) {
  const sw = Math.sin(t * 6) * 0.4 * m;
  d.legs[0].rotation.x = fly ? 0.5 : sw;
  d.legs[3].rotation.x = fly ? 0.7 : sw;
  d.legs[1].rotation.x = fly ? 0.5 : -sw;
  d.legs[2].rotation.x = fly ? 0.7 : -sw;
  const flap = Math.sin(t * (fly ? 5 : 2.4));
  d.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * -(fly ? 0.45 + flap * 0.5 : 0.75 + flap * 0.15))); // 翼向上斜，前面望都見到
  d.root.position.y = hover + (fly ? Math.sin(t * 2.5) * 0.12 : Math.abs(Math.sin(t * 6)) * 0.04 * m);
  d.neck.rotation.x = Math.sin(t * 1.3) * 0.08;
  d.head.rotation.z = Math.sin(t * 1.1) * 0.07;
  d.tail.forEach((p, i) => (p.rotation.y = Math.sin(t * 2.2 - i * 0.6) * 0.18));
  d.flame.scale.set(1, 1, 0.85 + Math.sin(t * 12) * 0.2);
  d.fireM.emissiveIntensity = 2.6 + Math.sin(t * 9) * 0.6;
  d.bellyM.emissiveIntensity = 0.7 + Math.sin(t * 2) * 0.35;
  d.crystM.emissiveIntensity = 1.3 + Math.sin(t * 2.8) * 0.6;
  d.twinkles.forEach((s, i) => s.scale.setScalar(0.6 + Math.max(0, Math.sin(t * 3.5 + i * 1.3)) * 0.8));
}

// =============== 🐉 Meteor Dragon（Mythic）===============
function meteorDragon() {
  const g = new THREE.Group();
  const d = dragonRig(g, { body: 0x34509a, body2: ROCK, belly: CYAN, wingCol: 0x2a4bb0, wingGlow: 0x2979ff, horn: ICE, crystal: CYAN, s: 1.15, sparkles: 4 });
  // 身邊兩粒細隕石圍住轉
  const rocks = [0, 1].map((i) => {
    const p = pivot(d.root, 0, 1.1, 0);
    const r = B(p, 0.12, 0.1, 0.11, ROCK3, 0.9, 0, 0, {}, { line: 0.1, r: 0.35 });
    cometTail(r, 4, 0.06, V(0, 0, 1), CYAN);
    p.rotation.y = i * PI;
    return p;
  });
  bake3(g);
  return rig(g, d.root, {
    // 🐾 簽名動作：吸一啖氣 → 噴出藍色冰火，開翼
    sig(t, k, p) {
      dragonSig(d, t, k, p);
    },
    jump(j) {
      dragonJump(d, j);
    },
    eyes: d.eyes, height: 1.8,
    tick(t, m) {
      animateDragon(d, t, m);
      rocks.forEach((p, i) => {
        p.rotation.y = t * 1.2 + i * PI;
        p.position.y = 1.1 + Math.sin(t * 2 + i) * 0.15;
      });
    },
  });
}

// =============== 🌌 Cosmic Arcadragon（Eternal）===============
// 宇宙魔龍：星空紫藍色身（周身閃星）、水晶皇冠、大翼（紫 + 青光）、三個魔法符文圈圍住轉、兩粒細星球、光暈
function cosmicArcadragon() {
  const g = new THREE.Group();
  const d = dragonRig(g, { body: 0x4630b8, body2: 0x2c1d80, belly: 0x18ffff, wingCol: 0x5a2fd0, wingGlow: 0x7c4dff, horn: 0xffd740, crystal: 0x18ffff, s: 1.35, sparkles: 10 });
  const gold = glowMat(0xffd740, 1.6, { metalness: 0.6, roughness: 0.25 });
  // 水晶皇冠
  const crown = pivot(d.head, 0, 0.3 * 1.35, 0.02);
  torus(crown, 0.16, 0.025, 0xffd740, 0, 0, 0, gold).rotation.x = PI / 2;
  const crownM = glowMat(0x18ffff, 2, { roughness: 0.1 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    crystal(crown, 0.04, i === 0 ? 0.14 : 0.09, Math.sin(a) * 0.16, 0.08, -Math.cos(a) * 0.16, i === 0 ? glowMat(PINK, 2.4) : crownM, { line: 0.1 });
  }
  // 魔法符文圈（三個，唔同角度轉）
  const runeM = [0x18ffff, 0xb388ff, 0xffd740].map((c) => ghostMat(c, 0.75));
  const rings = runeM.map((rm, i) => {
    const p = pivot(d.root, 0, 1.15, 0.05);
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.15 + i * 0.12, 0.022, 8, 64), rm);
    p.add(r);
    // 符文（一粒粒細方塊）
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), rm);
      b.position.set(Math.cos(a) * (1.15 + i * 0.12), Math.sin(a) * (1.15 + i * 0.12), 0);
      b.rotation.z = a + PI / 4;
      p.add(b);
    }
    p.rotation.set(PI / 2 + (i - 1) * 0.5, i * 0.7, 0);
    return p;
  });
  // 兩粒細星球
  const planets = [[0x40c4ff, 0.11, true], [0xff80ab, 0.08, false]].map(([c, r, ring], i) => {
    const p = pivot(d.root, 0, 1.2, 0);
    const ball = S(p, r, r, r, c, 1.5, 0, 0, glowMat(c, 1.2), { line: 0.08 });
    if (ring) torus(ball, 1.6, 0.12, 0xffd740, 0, 0, 0, gold).rotation.x = 1.2;
    p.rotation.y = i * PI;
    return p;
  });
  // 光暈
  const aura = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), ghostMat(0x7c4dff, 0.08));
  aura.scale.set(1.3, 1.1, 1.6);
  aura.position.y = 1.1;
  d.root.add(aura);
  bake3(g);
  return rig(g, d.root, {
    // 🐾 簽名動作：吸一啖氣 → 噴出星空冰火，三個符文圈轉到好快
    sig(t, k, p) {
      dragonSig(d, t, k, p);
      rings.forEach((r, i) => (r.rotation.z += (i % 2 ? -1 : 1) * PI * 4 * ramp(p, 0.05, 0.95)));
    },
    jump(j) {
      dragonJump(d, j);
    },
    eyes: d.eyes, height: 2.3, move: 'fly',
    tick(t, m) {
      animateDragon(d, t, m, { fly: true, hover: 0.25 });
      rings.forEach((p, i) => (p.rotation.z = t * (0.4 + i * 0.25) * (i % 2 ? -1 : 1)));
      runeM.forEach((rm, i) => (rm.opacity = 0.5 + Math.sin(t * 2 + i * 2) * 0.25));
      planets.forEach((p, i) => {
        p.rotation.y = t * (0.8 + i * 0.5) + i * PI;
        p.position.y = 1.2 + Math.sin(t * 1.5 + i * 2) * 0.25;
      });
      crown.rotation.y = Math.sin(t * 0.8) * 0.15;
      aura.material.opacity = 0.06 + Math.sin(t * 1.8) * 0.03;
      aura.scale.set(1.3 + Math.sin(t * 2) * 0.05, 1.1, 1.6);
    },
  });
}

export const METEOR_MODELS = {
  'Meteoric Soul': meteoricSoul,
  'Meteor Elephant': meteorElephant,
  'Meteoric Walrus': meteoricWalrus,
  'Meteor Golem Bros': meteorGolemBros,
  'Meteor Dragon': meteorDragon,
  'Cosmic Arcadragon': cosmicArcadragon,
};
