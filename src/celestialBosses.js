// ⚔️🌠 Issue #38：兩個新生態區嘅 Boss（方塊風，同其他 Boss 一樣嘅 rig：{ g, root, legs, arms, head, torso }）
// - ⚔️ Fallen Archon（Godfall）：白金盔甲騎士、T 字發光面罩、斷咗嘅光環、背後六塊雲石翼、破爛金邊披風、右手一把發光聖劍
// - 🌠 Meteor Colossus（Starfall）：深藍隕石巨人、身上發光裂紋、胸口一粒星核（外圈轉緊）、水晶膊頭、兩隻隕石拳頭、身邊轉圈嘅細隕石
// 全部面向 -z；bosses.js animateRig 郁手腳，g.userData.extra(t) 郁光同轉圈嘅嘢
import * as THREE from 'three';
import { box, pivot, material } from './modelKit.js';

const PI = Math.PI;
const glowM = (color, k = 1.6) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.35 });
function mbox(parent, w, h, d, m, x, y, z, round = 0.18) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m;
  return mesh;
}
function mesh(parent, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = true;
  parent.add(o);
  return o;
}

// ================= ⚔️ Fallen Archon =================
export function buildFallenArchonRig() {
  const WHITE = material(0xf4f1ea, { metalness: 0.55, roughness: 0.3 });
  const WHITE2 = material(0xdcd6c8, { metalness: 0.5, roughness: 0.35 });
  const GOLD = material(0xffc63d, { metalness: 0.85, roughness: 0.25, emissive: 0x6a3f00, emissiveIntensity: 0.3 });
  const DARK = material(0x3a3226, { roughness: 0.7 });
  const CLOTH = material(0xfbf6e6, { roughness: 0.85, side: THREE.DoubleSide });
  const eyeM = glowM(0xfff2b0, 3);
  const coreM = glowM(0xffd36b, 2.2);
  const haloM = glowM(0xffd36b, 2.4);
  const bladeM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: 1.6, metalness: 0.6, roughness: 0.15 });
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  // 腳
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.32, 1.75, 0);
    mbox(hip, 0.5, 0.8, 0.55, WHITE, 0, -0.4, 0);
    mbox(hip, 0.56, 0.2, 0.6, GOLD, 0, -0.82, 0); // 膝甲
    mbox(hip, 0.46, 0.75, 0.5, WHITE2, 0, -1.25, 0);
    mbox(hip, 0.55, 0.18, 0.78, GOLD, 0, -1.66, -0.1); // 鞋
    return hip;
  });
  // 身：胸甲 + 金邊 + 太陽核心
  const torso = pivot(root, 0, 1.75, 0);
  mbox(torso, 1.05, 0.5, 0.65, GOLD, 0, 0.15, 0); // 腰帶
  mbox(torso, 1.25, 1.2, 0.75, WHITE, 0, 0.95, 0);
  mbox(torso, 1.32, 0.14, 0.8, GOLD, 0, 1.52, 0);
  mbox(torso, 0.14, 1.1, 0.8, GOLD, 0, 0.95, -0.01);
  const core = mesh(torso, new THREE.OctahedronGeometry(0.22, 0), coreM, 0, 1.05, -0.42);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    mesh(torso, new THREE.BoxGeometry(0.05, 0.22, 0.04), coreM, Math.cos(a) * 0.33, 1.05 + Math.sin(a) * 0.33, -0.4, 0, 0, a - PI / 2);
  }
  // 戰裙（金白相間嘅甲片）
  for (let i = 0; i < 7; i++) mbox(torso, 0.2, 0.55, 0.1, i % 2 ? GOLD : WHITE2, -0.6 + i * 0.2, -0.25, -0.33, 0.1);
  // 披風（一片片，尾段爛咗）
  const cape = pivot(torso, 0, 1.45, 0.42);
  const capeParts = [];
  for (let i = 0; i < 5; i++) {
    const p = pivot(cape, -0.5 + i * 0.25, 0, 0);
    const len = 2.3 - (i % 2) * 0.35 - Math.abs(i - 2) * 0.1;
    mbox(p, 0.27, len, 0.05, CLOTH, 0, -len / 2, 0, 0.1);
    mbox(p, 0.27, 0.08, 0.07, GOLD, 0, -len + 0.06, 0, 0.1);
    capeParts.push(p);
  }
  // 背後六塊雲石／金翼（扇形）
  const wings = [-1, 1].map((s) => {
    const w = pivot(torso, s * 0.35, 1.3, 0.5);
    for (let k = 0; k < 6; k++) {
      const f = pivot(w, 0, 0, 0);
      f.rotation.z = s * (0.25 + k * 0.22);
      f.rotation.y = s * -0.35;
      mbox(f, 0.22, 1.5 + k * 0.18 - (k > 3 ? (k - 3) * 0.3 : 0), 0.06, k % 2 ? GOLD : WHITE, s * 0.1, 0.8 + k * 0.05, 0, 0.3);
    }
    return w;
  });
  // 頭盔：T 字面罩發光 + 頂羽冠
  const head = pivot(torso, 0, 1.85, 0);
  mbox(head, 0.72, 0.75, 0.75, WHITE, 0, 0.3, 0);
  mbox(head, 0.78, 0.12, 0.8, GOLD, 0, 0.58, 0);
  mbox(head, 0.5, 0.09, 0.05, eyeM, 0, 0.34, -0.39);
  mbox(head, 0.09, 0.3, 0.05, eyeM, 0, 0.2, -0.39);
  for (let i = 0; i < 5; i++) mbox(head, 0.08, 0.35 + (2 - Math.abs(i - 2)) * 0.12, 0.25, GOLD, 0, 0.8 + (2 - Math.abs(i - 2)) * 0.05, 0.25 - i * 0.12, 0.2);
  // 斷咗嘅光環（兩段弧）
  const halo = pivot(head, 0, 1.15, 0.12);
  halo.rotation.x = PI / 2 - 0.25;
  mesh(halo, new THREE.TorusGeometry(0.62, 0.06, 6, 30, PI * 0.8), haloM, 0, 0, 0);
  mesh(halo, new THREE.TorusGeometry(0.62, 0.06, 6, 20, PI * 0.6), haloM, 0, 0, 0, 0, 0, PI * 1.05);
  // 膊甲（大金）
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 0.82, 1.35, 0);
    mbox(sh, 0.62, 0.45, 0.72, GOLD, s * 0.08, 0.12, 0);
    mbox(sh, 0.5, 0.15, 0.6, WHITE, s * 0.08, 0.38, 0);
    mbox(sh, 0.38, 0.75, 0.42, WHITE, 0, -0.45, 0);
    mbox(sh, 0.42, 0.2, 0.46, GOLD, 0, -0.85, 0);
    mbox(sh, 0.36, 0.6, 0.4, WHITE2, 0, -1.2, 0);
    mbox(sh, 0.36, 0.3, 0.36, DARK, 0, -1.55, -0.02); // 手
    return sh;
  });
  // 右手聖劍（劍尖向上斜）
  const sword = pivot(arms[1], 0, -1.55, -0.1);
  sword.rotation.x = -0.4;
  mbox(sword, 0.14, 0.4, 0.14, DARK, 0, 0.0, 0);
  mbox(sword, 0.8, 0.12, 0.2, GOLD, 0, 0.25, 0);
  mbox(sword, 0.18, 2.6, 0.06, bladeM, 0, 1.6, 0, 0.1);
  mesh(sword, new THREE.ConeGeometry(0.13, 0.4, 4), bladeM, 0, 3.08, 0, 0, PI / 4);
  mesh(sword, new THREE.OctahedronGeometry(0.12, 0), eyeM, 0, 0.25, -0.12);
  // 左手一個圓盾（太陽紋）
  const shield = pivot(arms[0], -0.25, -1.1, -0.1);
  shield.rotation.y = -0.4;
  mesh(shield, new THREE.CylinderGeometry(0.62, 0.62, 0.12, 24), WHITE, 0, 0, 0, PI / 2, 0, PI / 2);
  mesh(shield, new THREE.TorusGeometry(0.6, 0.05, 6, 24), GOLD, 0, 0, 0, 0, PI / 2, 0);
  mesh(shield, new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), coreM, -0.02, 0, 0, PI / 2, 0, PI / 2);
  // 身邊飄浮嘅金色羽毛
  const N = 8;
  const feathers = Array.from({ length: N }, (_, i) => mesh(g, new THREE.BoxGeometry(0.08, 0.35, 0.02), i % 2 ? haloM : WHITE, 0, 0, 0));
  g.userData.extra = (t) => {
    eyeM.emissiveIntensity = 2.4 + Math.sin(t * 4) * 0.8;
    coreM.emissiveIntensity = 1.8 + Math.sin(t * 3) * 0.6;
    bladeM.emissiveIntensity = 1.3 + Math.sin(t * 5) * 0.4;
    core.rotation.y = t * 2;
    halo.rotation.z = t * 0.6;
    capeParts.forEach((p, i) => (p.rotation.x = 0.15 + Math.sin(t * 2.2 + i * 0.7) * 0.12));
    wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * (0.1 + Math.sin(t * 1.5) * 0.12)));
    feathers.forEach((f, i) => {
      const a = t * 0.8 + (i / N) * PI * 2;
      f.position.set(Math.cos(a) * 1.7, 1.2 + ((t * 0.3 + i / N) % 1) * 3.4, Math.sin(a) * 1.7);
      f.rotation.set(t + i, t * 1.3, i);
    });
  };
  return { g, root, legs, arms, head, torso };
}

// ================= 🌠 Meteor Colossus =================
export function buildMeteorColossusRig() {
  const ROCK = material(0x262b5c, { flatShading: true, roughness: 0.85 });
  const ROCK2 = material(0x1a1d45, { flatShading: true, roughness: 0.9 });
  const ROCK3 = material(0x3a3f7a, { flatShading: true, roughness: 0.8 });
  const crackM = glowM(0x7fe9ff, 2);
  const crack2 = glowM(0xc39bff, 2);
  const coreM = glowM(0xffffff, 3);
  const eyeM = glowM(0x9ff3ff, 3.2);
  const crystalM = new THREE.MeshStandardMaterial({ color: 0x8fe9ff, emissive: 0x2ab7e6, emissiveIntensity: 1.2, roughness: 0.15, flatShading: true });
  const crystalV = new THREE.MeshStandardMaterial({ color: 0xd1b3ff, emissive: 0x7c4dff, emissiveIntensity: 1.2, roughness: 0.15, flatShading: true });
  const fistGlow = glowM(0xffb86b, 2.2);
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const crack = (parent, w, h, x, y, z, rz = 0, m = crackM) => mesh(parent, new THREE.BoxGeometry(w, h, 0.04), m, x, y, z, 0, 0, rz);
  // 腳（粗石柱）
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.42, 1.6, 0);
    mbox(hip, 0.62, 0.9, 0.62, ROCK, 0, -0.45, 0, 0.12);
    mbox(hip, 0.7, 0.75, 0.68, ROCK2, 0, -1.2, 0, 0.12);
    mbox(hip, 0.78, 0.22, 0.9, ROCK3, 0, -1.5, -0.08, 0.12);
    crack(hip, 0.05, 0.6, 0.12, -0.5, -0.32, 0.3);
    crack(hip, 0.05, 0.45, -0.1, -1.15, -0.35, -0.4, crack2);
    return hip;
  });
  // 身：大石胸 + 一粒星核（外圈轉）+ 裂紋
  const torso = pivot(root, 0, 1.6, 0);
  mbox(torso, 1.3, 0.55, 0.85, ROCK2, 0, 0.2, 0, 0.12);
  mbox(torso, 1.7, 1.35, 1.0, ROCK, 0, 1.1, 0, 0.12);
  mbox(torso, 1.4, 0.5, 0.9, ROCK3, 0, 1.85, 0.05, 0.12);
  const coreG = pivot(torso, 0, 1.15, -0.52);
  mesh(coreG, new THREE.IcosahedronGeometry(0.3, 1), coreM, 0, 0, 0);
  const coreRing = mesh(coreG, new THREE.TorusGeometry(0.46, 0.04, 6, 32), crackM, 0, 0, 0);
  const coreRing2 = mesh(coreG, new THREE.TorusGeometry(0.56, 0.03, 6, 32), crack2, 0, 0, 0);
  for (const [w, h, x, y, rz, m] of [[0.05, 0.7, -0.45, 1.3, 0.5, crackM], [0.05, 0.5, 0.5, 0.85, -0.6, crack2], [0.05, 0.45, 0.35, 1.55, 0.3, crackM], [0.05, 0.4, -0.5, 0.7, -0.3, crack2]]) crack(torso, w, h, x, y, -0.51, rz, m);
  // 背脊一排水晶
  for (let i = 0; i < 5; i++) mesh(torso, new THREE.ConeGeometry(0.16 + (i % 2) * 0.06, 0.8 + (2 - Math.abs(i - 2)) * 0.3, 6), i % 2 ? crystalV : crystalM, -0.5 + i * 0.25, 2.1, 0.42, -0.5, 0, (i - 2) * 0.2);
  // 頭：細細嘅石頭 + 一條發光眼縫 + 水晶皇冠
  const head = pivot(torso, 0, 2.15, -0.05);
  mbox(head, 0.75, 0.6, 0.7, ROCK3, 0, 0.28, 0, 0.15);
  mbox(head, 0.55, 0.1, 0.05, eyeM, 0, 0.32, -0.36);
  for (let i = 0; i < 5; i++) mesh(head, new THREE.ConeGeometry(0.09, 0.35 + (2 - Math.abs(i - 2)) * 0.18, 5), i % 2 ? crystalV : crystalM, -0.28 + i * 0.14, 0.72 + (2 - Math.abs(i - 2)) * 0.07, 0, 0, 0, (i - 2) * 0.25);
  // 膊頭：水晶叢
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 1.05, 1.55, 0);
    mbox(sh, 0.8, 0.6, 0.85, ROCK3, s * 0.1, 0.05, 0, 0.15);
    for (let k = 0; k < 3; k++) mesh(sh, new THREE.ConeGeometry(0.14, 0.7 + k * 0.2, 6), k % 2 ? crystalV : crystalM, s * (0.05 + k * 0.18), 0.55 + k * 0.05, -0.1 + k * 0.12, 0, 0, -s * (0.2 + k * 0.25));
    mbox(sh, 0.5, 0.85, 0.52, ROCK, 0, -0.55, 0, 0.12);
    crack(sh, 0.04, 0.5, 0, -0.55, -0.27, 0.2, s > 0 ? crackM : crack2);
    mbox(sh, 0.46, 0.65, 0.48, ROCK2, 0, -1.2, 0, 0.12);
    // 隕石拳頭：一嚿大石 + 發光裂紋 + 熱光
    const fist = pivot(sh, 0, -1.75, -0.05);
    mesh(fist, new THREE.DodecahedronGeometry(0.48, 0), ROCK3, 0, 0, 0, 0.3, 0.2, 0);
    mesh(fist, new THREE.DodecahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffb86b, emissive: 0xff8a3d, emissiveIntensity: 1.4, transparent: true, opacity: 0.28, flatShading: true }), 0, 0, 0, 1, 0.4, 0.2);
    mesh(fist, new THREE.BoxGeometry(0.6, 0.04, 0.04), fistGlow, 0, 0.05, -0.42, 0, 0, 0.4);
    return sh;
  });
  // 身邊轉圈嘅細隕石（有尾）
  const orbit = pivot(g, 0, 2.4, 0);
  const rocks = [];
  for (let i = 0; i < 6; i++) {
    const p = pivot(orbit, 0, 0, 0);
    mesh(p, new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.06, 0), ROCK3, 0, 0, 0);
    mesh(p, new THREE.IcosahedronGeometry(0.1 + (i % 3) * 0.04, 0), i % 2 ? crackM : crack2, 0, 0, 0);
    const tail = mesh(p, new THREE.ConeGeometry(0.1, 0.7, 6, 1, true), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x9fe6ff : 0xd1b3ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, 0.4, -PI / 2);
    rocks.push({ p, tail, r: 1.6 + (i % 3) * 0.3, s: 0.8 + i * 0.15, y: (i - 2.5) * 0.45 });
  }
  g.userData.extra = (t) => {
    const k = Math.sin(t * 3);
    crackM.emissiveIntensity = 1.8 + k * 0.6;
    crack2.emissiveIntensity = 1.8 - k * 0.6;
    eyeM.emissiveIntensity = 2.6 + Math.sin(t * 5) * 0.8;
    coreM.emissiveIntensity = 2.5 + Math.sin(t * 2) * 0.8;
    coreRing.rotation.set(t * 1.2, t * 0.8, 0);
    coreRing2.rotation.set(-t * 0.7, 0, t);
    rocks.forEach((o, i) => {
      const a = t * o.s + i * 1.05;
      o.p.position.set(Math.cos(a) * o.r, o.y + Math.sin(t * 1.4 + i) * 0.2, Math.sin(a) * o.r);
      o.p.rotation.y = -a; // 尾巴跟住轉圈方向
    });
  };
  return { g, root, legs, arms, head, torso };
}
