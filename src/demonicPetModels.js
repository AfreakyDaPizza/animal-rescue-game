// 😈 Witch Tower 獎品寵物模型（小朋友 Issue #11）
//   Demonic Chest：Imp（Common）、Toro（Rare）、Demonic Whale（Epic）、Skeleton Horseman（Legendary）、Lava Cerberus（Mythic）
//   新蛋：🌋 Lava Bloom（Legendary）、🎃 Pumpkgrim（Mythic，南瓜頭死神）+ 兩款蛋（buildDemonicEgg）
//   😈 Demonic Chest 個箱（buildDemonicChest，chests.js 用）
// 風格：同 echoPetModels.js／meteorPetModels.js 一樣（圓角方塊 + 大眼 + 深色描邊），主題係「可愛小惡魔」：
//   炭黑／深紅身 + 發光熔岩裂紋 + 細細對角 + 火，大眼、面紅、細牙仔；唔恐怖、唔血腥
// 全部面向 -z；回傳 Group：userData.animate(time, moving)、userData.height、userData.move

import * as THREE from 'three';
import { V, M, GLOW, B, S, pivot, cone, cyl, torus, limb, tube, bigEyes, smile, shape, rig, outline, pumpkin, carvedFace } from './echoPetModels.js';
import { glowMat, crack } from './meteorPetModels.js';
import { rarityInfo } from './data/balance.js';
import { win, ramp, moves } from './petMoves.js'; // 🐾 Issue #39：簽名動作
import { box, ball } from './modelKit.js';
import { quad, headBox, eyes2, blush2, mouth, earRound, earPoint, nm, SIDE, longTail } from './animals30.js'; // Issue #39 第 3 階段：Toro／Cerberus 公仔款
import { cone as cone3 } from './animals20v3.js';
import { hoofed } from './rodeoModels.js';

const PI = Math.PI;
// 顏色
export const CHAR = 0x2b1a1d; // 炭黑（帶少少紅）
export const CHAR2 = 0x1a0f12;
export const RED = 0xd32f2f;
export const RED2 = 0x9a1b1b;
export const LAVA = 0xff6d00;
export const EMBER = 0xffc400;
export const FIRE = 0xff3d00;
const HORN = 0xffe0b2;
const BONE = 0xf5ecd7;
const PINK = 0xff8a80;
const GOLD = 0xffd740;

const additive = (c, o = 0.3) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
// 每隻寵物自己一套火材質（一齊閃）
const fireSet = () => [glowMat(FIRE, 2.2, { transparent: true, opacity: 0.9 }), glowMat(LAVA, 2.8, { transparent: true, opacity: 0.92 }), glowMat(EMBER, 3.4)];

// 😈 細細隻彎角（底淺色，尖發光橙）；side = -1 左 / 1 右
export function horn(parent, x, y, z, s, side, { color = HORN, tip = LAVA, tipMat = null } = {}) {
  const p = pivot(parent, x, y, z);
  p.rotation.z = side * -0.35;
  cone(p, 0.07 * s, 0.17 * s, color, 0, 0.08 * s, 0, { roughness: 0.4 }, 12);
  const t = pivot(p, 0, 0.15 * s, 0);
  t.rotation.z = side * -0.65;
  cone(t, 0.045 * s, 0.15 * s, tip, 0, 0.065 * s, 0, tipMat || { ...GLOW(tip, 1.5) }, 10);
  return p;
}
// 🔥 一撮火（3 層：外紅、中橙、芯黃），向 +y；回傳 pivot（animate 用 scale.y 閃）
export function fireTuft(parent, x, y, z, s, mats) {
  const p = pivot(parent, x, y, z);
  [[0.13, 0.34, 0], [0.09, 0.26, 0.015], [0.055, 0.17, 0.03]].forEach(([r, h, dy], i) => {
    const zz = -i * 0.012 * s;
    S(p, r * s, r * 1.25 * s, r * s, LAVA, 0, (dy + r * 1.1) * s, zz, mats[i], { lo: true }); // 圓肚
    cone(p, r * 0.82 * s, h * 0.75 * s, LAVA, 0, (dy + r * 1.3 + h * 0.3) * s, zz, mats[i], 12); // 火尖
  });
  const glow = new THREE.Mesh(GLOW_BALL, FIRE_GLOW);
  glow.scale.setScalar(0.24 * s);
  glow.position.y = 0.18 * s;
  p.add(glow);
  return p;
}
const GLOW_BALL = new THREE.SphereGeometry(1, 12, 10);
const FIRE_GLOW = new THREE.MeshBasicMaterial({ color: 0xff6d00, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
// 可愛惡魔面：發光琥珀色大眼 + 笑口 + 一隻細牙 + 面紅
function demonFace(head, { dx, y, z, r, mouthY, mouthW = 0.05, blushX, iris = EMBER, fang = true }) {
  const eyes = bigEyes(head, dx, y, z, r, iris, { glow: true, glowI: 1.1 });
  smile(head, 0, mouthY, z - 0.005, mouthW, 0x2a0a0a, {}, 2.2);
  if (fang) {
    const f = cone(head, mouthW * 0.28, mouthW * 0.7, 0xffffff, mouthW * 0.5, mouthY - mouthW * 0.82, z - 0.012, { roughness: 0.2 }, 8);
    f.rotation.x = PI;
  }
  for (const s of [-1, 1]) S(head, r * 0.55, r * 0.32, r * 0.15, PINK, s * (blushX ?? dx * 1.45), y - r * 1.15, z + r * 0.1, { transparent: true, opacity: 0.8, emissive: PINK, emissiveIntensity: 0.35 }, { lo: true });
  return eyes;
}
// 🦇 細細蝙蝠翼（喺 XY 平面，向外伸）；side = -1 左 / 1 右
const WING = [[0, 0], [0.32, 0.3], [0.72, 0.4], [0.66, 0.14], [0.54, 0.04], [0.47, -0.12], [0.32, -0.04], [0.22, -0.17], [0.1, -0.05]];
export function batWing(parent, x, y, z, s, side, color = CHAR2, boneColor = RED2, { membrane = {}, bone = {} } = {}) {
  const p = pivot(parent, x, y, z);
  const w = shape(p, WING, 0.03, color, { roughness: 0.55, side: THREE.DoubleSide, ...membrane }, { smooth: false, key: 'dWing' });
  w.scale.set(side * s, s, s);
  outline(w, 0.04);
  limb(p, V(0, 0, 0), V(side * 0.72 * s, 0.4 * s, 0), 0.025 * s, boneColor, bone);
  limb(p, V(side * 0.36 * s, 0.22 * s, 0), V(side * 0.47 * s, -0.12 * s, 0), 0.016 * s, boneColor, bone);
  limb(p, V(side * 0.3 * s, 0.18 * s, 0), V(side * 0.22 * s, -0.17 * s, 0), 0.014 * s, boneColor, bone);
  return p;
}
// 熔岩裂紋（身側，rotation.y = PI/2 貼住 x 面）
function sideCracks(parent, xFace, list, mat) {
  for (const [y, z, len, rz] of list) crack(parent, xFace, y, z, len, rz, mat, 0.026).rotation.y = PI / 2;
}
// 光暈
function auraBall(parent, sx, sy, sz, color, o = 0.08) {
  const a = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), additive(color, o));
  a.scale.set(sx, sy, sz);
  parent.add(a);
  return a;
}
// 飄上去嘅火星（細方粒）：回傳 tick(t)
function embers(parent, n, w, h, y0, mat) {
  const bits = [];
  for (let i = 0; i < n; i++) {
    const m = B(parent, 0.045, 0.045, 0.045, EMBER, 0, 0, 0, mat, { r: 0.3 });
    m.castShadow = false;
    bits.push({ m, a: (i / n) * PI * 2 + i, k: i / n, r: w * (0.5 + ((i * 7) % 5) / 10) });
  }
  return (t) => {
    for (const b of bits) {
      const k = (b.k + t * 0.35) % 1;
      b.m.position.set(Math.cos(b.a + t * 0.5) * b.r, y0 + k * h, Math.sin(b.a + t * 0.5) * b.r);
      b.m.scale.setScalar(Math.max(0.01, 1 - k));
      b.m.rotation.set(t * 3 + b.a, t * 2, 0);
    }
  };
}

// =============== 😈 Imp（Common）===============
// 紅色細小鬼：大頭、細角、尖耳、黑色蝙蝠翼仔、尾巴尖係發光箭咀、頭頂一撮細火
function imp() {
  const g = new THREE.Group();
  const root = pivot(g);
  const lavaM = glowMat(LAVA, 2.2);
  const fire = fireSet();
  const body = pivot(root, 0, 0.42, 0);
  B(body, 0.4, 0.34, 0.32, RED2, 0, 0, 0, {}, { line: 0.08, r: 0.4 });
  S(body, 0.12, 0.11, 0.04, 0xff8a65, 0, -0.02, -0.16, {}, { lo: true }); // 肚
  // 腳（黑色細蹄）
  const legs = [-1, 1].map((s) => {
    const l = pivot(body, s * 0.11, -0.14, 0);
    B(l, 0.13, 0.18, 0.14, RED2, 0, -0.08, 0, {}, { line: 0.08, r: 0.4 });
    B(l, 0.15, 0.07, 0.17, CHAR, 0, -0.18, -0.01, {}, { r: 0.35 });
    return l;
  });
  const arms = [-1, 1].map((s) => {
    const a = pivot(body, s * 0.24, 0.06, 0);
    S(a, 0.07, 0.11, 0.07, RED, s * 0.03, -0.07, 0, {}, { line: 0.08 });
    return a;
  });
  // 頭
  const head = pivot(body, 0, 0.36, 0);
  B(head, 0.64, 0.54, 0.54, RED, 0, 0, 0, {}, { line: 0.08, r: 0.38 });
  B(head, 0.5, 0.1, 0.44, 0xef5350, 0, 0.24, 0, {}, { r: 0.4 });
  const eyes = demonFace(head, { dx: 0.14, y: 0.02, z: -0.27, r: 0.1, mouthY: -0.13, mouthW: 0.05 });
  for (const s of [-1, 1]) {
    horn(head, s * 0.18, 0.24, 0.02, 0.9, s);
    const ear = cone(head, 0.06, 0.2, RED, s * 0.36, 0.02, 0.02, {}, 10);
    ear.rotation.z = s * -1.25;
  }
  const flame = fireTuft(head, 0, 0.27, 0.06, 0.55, fire);
  // 翼
  const wings = [-1, 1].map((s) => batWing(body, s * 0.1, 0.1, 0.17, 0.5, s));
  // 尾（彎彎 + 發光箭咀）
  const tail = pivot(body, 0, -0.08, 0.15);
  tube(tail, [V(0, 0, 0), V(0, -0.06, 0.18), V(0, 0.06, 0.34), V(0, 0.2, 0.36)], 0.025, RED2, {});
  const tip = pivot(tail, 0, 0.21, 0.36);
  cone(tip, 0.07, 0.12, LAVA, 0, 0.04, 0, lavaM, 4);
  return rig(g, root, {
    gait: 'hop',
    // 🐾 簽名動作：後空翻 → 落地雙手舉高，頭頂把火「呼」一聲變大
    sig(t, k, p) {
      body.rotation.x = PI * 2 * ramp(p, 0.2, 0.6);
      body.position.y += 0.4 * win(p, 0.15, 0.65);
      const ta = win(p, 0.6, 0.97);
      flame.scale.multiplyScalar(1 + 1.0 * ta);
      arms.forEach((a, i) => (a.rotation.z += (i ? 1 : -1) * 1.0 * ta));
      wings.forEach((w, i) => (w.rotation.y += (i ? -1 : 1) * 0.4 * Math.sin(t * 24) * k));
    },
    jump(j) {
      legs.forEach((l) => (l.rotation.x += -0.6 * j));
      arms.forEach((a, i) => (a.rotation.z += (i ? 1 : -1) * 0.6 * j));
    },
    eyes, height: 1.15,
    tick(t, m) {
      const hop = Math.abs(Math.sin(t * 7)) * 0.08 * m;
      body.position.y = 0.42 + Math.sin(t * 2.2) * 0.03 + hop;
      body.rotation.z = Math.sin(t * 1.7) * 0.05;
      legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 7 + i * PI) * 0.5 * m));
      arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * (0.25 + Math.sin(t * 3 + i) * 0.25)));
      wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * (0.35 + Math.sin(t * 9) * 0.45)));
      tail.rotation.y = Math.sin(t * 2.5) * 0.4;
      head.rotation.z = Math.sin(t * 1.3) * 0.06;
      flame.scale.set(1, 0.85 + Math.sin(t * 11) * 0.18, 1);
      fire[1].emissiveIntensity = 2.5 + Math.sin(t * 8) * 0.5;
      lavaM.emissiveIntensity = 1.8 + Math.sin(t * 3) * 0.6;
    },
  });
}

// =============== 🐂 Toro（Rare）===============
// 熔岩公牛：炭黑身 + 熔岩裂紋、發光蹄、奶白色大角（尖發光）、金鼻環、背脊一排火、火尾尖、鼻孔噴火波波
// Issue #39 第 3 階段：方塊款 → 公仔款（animals30 quad()：大頭、發光琥珀大眼識眨、面紅、笑口），特徵同顏色照舊
// 簽名動作：準備衝 —— 前腳扒地、低頭用角對準、鼻孔噴大煙，再向前衝一小段
function toro() {
  const lavaM = glowMat(LAVA, 2.2);
  const hoofM = glowMat(FIRE, 1.8);
  const fire = fireSet();
  const puffM = additive(0xffccbc, 0.5);
  let P = null;
  let mane = [];
  let tailFire = null;
  const puffs = [];
  const g = quad({
    fur: CHAR, legH: 0.5, legW: 0.24, legPos: [0.27, -0.42, 0.42], legColor: CHAR,
    legOpts: { foot: FIRE, hoof: true, thigh: 0x3b2326 },
    body: { w: 0.92, h: 0.74, d: 1.25, y: 0.94 }, belly: 0x4a2c30,
    neck: [1.12, -0.62], headAt: [0.0, -0.18], walkSpeed: 7, amp: 0.45, height: 1.75, blink: 0.9, look: 0.25,
    more(p) {
      P = p;
      const B3 = p.B;
      box(p.root, 0.98, 0.52, 0.5, 0x3b2326, 0, B3.y + 0.12, B3.z - 0.36, 0.48); // 膊頭隆起
      for (const s of [-1, 1]) { // 熔岩裂紋（身兩邊）
        for (const [y, z, len, rz] of [[0.1, -0.2, 0.34, 0.5], [-0.08, 0.3, 0.3, -0.6], [0.16, 0.42, 0.18, 0.3]]) {
          const c = box(p.root, 0.02, len, 0.04, LAVA, s * (B3.w / 2 + 0.002), B3.y + y, B3.z + z, 0.3);
          c.material = lavaM;
          c.rotation.x = rz;
        }
      }
      mane = [-0.4, -0.12, 0.16].map((z, i) => fireTuft(p.root, 0, B3.y + B3.h / 2 - 0.04, B3.z + z, 0.78 - i * 0.12, fire)); // 背脊一排火
      longTail(p, B3.y + 0.18, B3.z + B3.d / 2 - 0.05, 3, 0.15, 0.04, 0.035, () => CHAR, 0.55, 0.6);
      tailFire = fireTuft(p.tail[2], 0, 0, 0.12, 0.42, fire);
      tailFire.rotation.x = 1.6;
      box(p.neck, 0.62, 0.56, 0.5, CHAR, 0, -0.06, 0.1, 0.45);
      const H = headBox(p.head, 0.74, 0.64, 0.6, CHAR);
      const fz = H.fz(0, -0.14);
      box(p.head, 0.54, 0.32, 0.3, 0x5d4037, 0, -0.15, fz - 0.08, 0.45); // 口鼻
      for (const s of [-1, 1]) ball(p.head, 0.045, 0.035, 0.02, LAVA, s * 0.11, -0.1, fz - 0.235, lavaM); // 發光鼻孔
      const ring = torus(p.head, 0.075, 0.016, GOLD, 0, -0.24, fz - 0.22, { metalness: 0.8, roughness: 0.25 });
      ring.rotation.x = 0.25;
      mouth(p.head, 0, -0.25, fz - 0.235, 0.03, 0x2a0a0a);
      p.eyes = eyes2(p.head, H, 0.19, 0.08, 0.095, { iris: EMBER });
      blush2(p.head, H, 0.29, -0.06, 0.06);
      for (const s of [-1, 1]) {
        p.ears.push(earRound(p.head, s * 0.38, 0.12, H.z + 0.06, 0.09, CHAR, 0x8a4b4b, 'ear' + SIDE[(s + 1) / 2]));
        // 大角：打橫向外再向上，尖發光
        const h = pivot(p.head, s * 0.3, 0.24, H.z + 0.04);
        h.rotation.z = s * -1.25;
        cone3(h, 0.08, 0.26, HORN, 0, 0.12, 0);
        const t2 = pivot(h, 0, 0.23, 0);
        t2.rotation.z = s * 1.1;
        cone3(t2, 0.06, 0.2, HORN, 0, 0.08, 0);
        const tip = cone3(t2, 0.04, 0.1, LAVA, 0, 0.2, 0);
        tip.material = lavaM;
      }
      // 鼻孔噴嘅煙波波
      for (let i = 0; i < 4; i++) {
        const pf = pivot(p.head, 0, 0, 0);
        pf.add(new THREE.Mesh(GLOW_BALL, puffM));
        pf.children[0].scale.setScalar(0.06);
        puffs.push({ p: pf, k: i / 4, s: i % 2 ? 1 : -1, fz });
      }
      p.anim = (t) => {
        mane.forEach((f, i) => f.scale.set(1, 0.8 + Math.sin(t * 10 + i * 1.7) * 0.22, 1));
        tailFire.scale.set(1, 0.8 + Math.sin(t * 12) * 0.25, 1);
        for (const pf of puffs) {
          const k = (pf.k + t * 0.7) % 1;
          pf.p.position.set(pf.s * (0.11 + k * 0.08), -0.15 - k * 0.12, pf.fz - 0.26 - k * 0.4);
          pf.p.scale.setScalar(0.5 + k * 1.6);
        }
      };
    },
  });
  for (const l of P.legs) l.knee.traverse((o) => o.isMesh && o.material.color?.getHex() === FIRE && (o.material = hoofM)); // 發光蹄
  return moves(g, {
    // 🐾 簽名動作：準備衝 —— 前腳扒地、低頭用角對準、鼻孔噴大煙，再向前衝一小段
    sig(t, k, p) {
      const aim = win(p, 0.05, 0.9);
      P.legs[0].hip.rotation.x += -0.6 * Math.max(0, Math.sin(t * 12)) * win(p, 0.05, 0.5);
      P.neck.rotation.x += -0.35 * aim; // 負數 = 低頭用角對準
      for (const pf of puffs) pf.p.scale.multiplyScalar(1 + 0.8 * win(p, 0.2, 0.6));
      P.root.position.z = -0.6 * win(p, 0.55, 0.9);
      P.tail[0].rotation.y += 0.5 * Math.sin(t * 15) * aim;
    },
  });
}

// =============== 🐋 Demonic Whale（Epic）===============
// 深紅鯨魚：肚有發光熔岩坑紋、頭頂細角、背上細刺、噴氣孔噴火柱、尾會擺
function demonicWhale() {
  const g = new THREE.Group();
  const root = pivot(g);
  const lavaM = glowMat(LAVA, 2.2);
  const fire = fireSet();
  const body = pivot(root, 0, 1.0, 0);
  S(body, 0.78, 0.66, 1.35, RED2, 0, 0, 0, {}, { line: 0.04 });
  S(body, 0.62, 0.42, 1.18, 0x3b1d20, 0, -0.26, -0.05, {}, {}); // 肚（深色）
  // 肚嘅熔岩坑紋
  for (let i = 0; i < 6; i++) {
    const z = -0.75 + i * 0.27;
    const w = 0.85 * Math.sqrt(Math.max(0.1, 1 - (z / 1.25) ** 2));
    const st = B(body, w, 0.035, 0.05, LAVA, 0, -0.6 + Math.abs(z) * 0.12, z, lavaM, { r: 0.45 });
    st.castShadow = false;
  }
  // 身側裂紋
  for (const s of [-1, 1]) for (const [y, z, len, rz] of [[0.18, 0.15, 0.4, 0.5], [-0.05, 0.55, 0.3, -0.5]]) {
    const c = crack(body, s * 0.73, y, z, len, rz, lavaM, 0.03);
    c.rotation.y = PI / 2;
    c.rotation.x = s * 0.25;
  }
  const eyes = demonFace(body, { dx: 0.3, y: 0.12, z: -1.2, r: 0.12, mouthY: -0.2, mouthW: 0.12, blushX: 0.42 });
  for (const s of [-1, 1]) horn(body, s * 0.26, 0.52, -0.62, 1.4, s);
  // 背刺
  for (let i = 0; i < 4; i++) cone(body, 0.06, 0.18, CHAR, 0, 0.66 - Math.abs(i - 1) * 0.03, -0.1 + i * 0.25, {}, 8).rotation.x = 0.4;
  // 噴氣孔：火柱
  const spout = fireTuft(body, 0, 0.6, -0.42, 1.1, fire);
  const spout2 = fireTuft(spout, 0, 0.35, 0, 0.55, fire);
  // 鰭
  const fins = [-1, 1].map((s) => {
    const f = pivot(body, s * 0.66, -0.25, -0.35);
    B(f, 0.5, 0.06, 0.26, RED2, s * 0.24, 0, 0.05, {}, { line: 0.1, r: 0.45 });
    crack(f, s * 0.24, 0.035, 0.05, 0.3, PI / 2, lavaM, 0.02).rotation.x = PI / 2;
    return f;
  });
  // 尾
  const tail = pivot(body, 0, 0.05, 1.18);
  S(tail, 0.24, 0.2, 0.4, RED2, 0, 0, 0.18, {}, { line: 0.06 });
  const fluke = pivot(tail, 0, 0, 0.5);
  for (const s of [-1, 1]) {
    const lobe = B(fluke, 0.55, 0.06, 0.3, RED2, s * 0.26, 0, 0.06, {}, { line: 0.1, r: 0.45 });
    lobe.rotation.y = s * -0.35;
    const e = B(fluke, 0.4, 0.07, 0.04, LAVA, s * 0.3, 0, 0.2, lavaM, { r: 0.45 });
    e.rotation.y = s * -0.35;
  }
  const aura = auraBall(body, 1.0, 0.85, 1.6, FIRE, 0.06);
  return rig(g, root, {
    // 🐾 簽名動作：飛高打一個大翻身（barrel roll），之後背脊噴一柱大火
    sig(t, k, p) {
      body.rotation.z += PI * 2 * ramp(p, 0.15, 0.7);
      body.position.y += 0.5 * win(p, 0.1, 0.8);
      spout.scale.y *= 1 + 1.5 * win(p, 0.7, 1);
      tail.rotation.x += 0.3 * Math.sin(t * 8) * k;
    },
    jump(j) {
      fins.forEach((f, i) => (f.rotation.z += (i ? 1 : -1) * 0.5 * j));
    },
    eyes, height: 2.1, move: 'fly',
    tick(t, m) {
      body.position.y = 1.0 + Math.sin(t * 1.4) * 0.12;
      body.rotation.x = Math.sin(t * 1.4 + 1) * 0.05;
      tail.rotation.x = Math.sin(t * (2 + m * 2)) * 0.3;
      fluke.rotation.x = Math.sin(t * (2 + m * 2) - 0.8) * 0.3;
      fins.forEach((f, i) => (f.rotation.z = (i ? 1 : -1) * (-0.2 + Math.sin(t * 2.2) * 0.25)));
      spout.scale.set(1, 0.8 + Math.abs(Math.sin(t * 2.5)) * 0.5, 1);
      spout2.scale.set(1, 0.7 + Math.sin(t * 13) * 0.25, 1);
      lavaM.emissiveIntensity = 1.8 + Math.sin(t * 2.2) * 0.7;
      aura.material.opacity = 0.05 + Math.sin(t * 1.8) * 0.025;
    },
  });
}

// =============== 🏇 Skeleton Horseman（Legendary）===============
// 炭黑熔岩馬（火鬃、火尾、發光蹄、紅鞍金邊）+ 骷髏騎士（紅胸甲、紅披風熔岩邊、細角頭盔 + 火羽、揸住有火旗嘅長槍）
// Issue #39 第 3 階段：方塊款（151 件）→ 公仔款：馬用 rodeoModels 嘅 hoofed()（大眼識眨、面紅、長面），
//   騎士係大頭公仔骷髏（大圓頭骨、發光琥珀眼窩、牙仔笑口）
// 簽名動作：匹馬企起身（兩隻前腳踢踢），骷髏騎士舉高支槍
function skeletonHorseman() {
  const lavaM = glowMat(LAVA, 2.2);
  const hoofM = glowMat(FIRE, 1.8);
  const eyeM = glowMat(EMBER, 2.4);
  const fire = fireSet();
  const goldM = M(GOLD, { metalness: 0.7, roughness: 0.3, ...GLOW(0xffab00, 0.35) });
  let P = null;
  let mane = [];
  let tailFire = [];
  let rider = null;
  let torso = null;
  let cape = null;
  let armR = null;
  let lance = null;
  let flag = null;
  let flagFire = null;
  let plume = null;
  let skull = null;
  let riderEyes = [];
  const g = hoofed({
    key: 'skelhorse', fur: CHAR, legH: 1.0, legW: 0.2, legPos: [0.25, -0.58, 0.6],
    legOpts: { foot: FIRE, hoof: true, thigh: CHAR },
    body: { w: 0.8, h: 0.78, d: 1.62, y: 1.32 },
    neckAt: [1.55, -0.68], neckSegs: [[0.5, 0.72]], neckW: 0.42,
    head: { w: 0.52, h: 0.54, d: 0.58 }, muzzle: { w: 0.4, h: 0.34, d: 0.44, color: 0x3e2723 }, iris: EMBER, nose: LAVA, mouthC: 0x120606,
    ears: { w: 0.15, h: 0.26, inner: RED2, tilt: 0.15, x: 0.3, y: 0.42 },
    walkSpeed: 10, amp: 0.55, height: 2.55, blink: 0.8,
    more(p, H) {
      P = p;
      const B3 = p.B;
      mane = [0.05, 0.3, 0.55].map((y, i) => {
        const f = fireTuft(p.nks[0], 0, y, 0.2, 0.62 - i * 0.06, fire);
        f.rotation.x = -0.6;
        return f;
      }); // 火鬃
      const tl = pivot(p.root, 0, B3.y + 0.2, B3.z + B3.d / 2 - 0.04);
      tl.name = 'tail0';
      tailFire = [fireTuft(tl, 0, 0, 0, 0.75, fire), fireTuft(tl, 0, -0.1, 0.12, 0.6, fire)];
      tailFire.forEach((f) => (f.rotation.x = 1.9));
      p.tail = [tl];
      for (const s of [-1, 1]) { // 熔岩裂紋
        const c = box(p.root, 0.02, 0.32, 0.04, LAVA, s * (B3.w / 2 + 0.002), B3.y, B3.z + 0.25, 0.3);
        c.material = lavaM;
        c.rotation.x = 0.5 * s;
      }
      // 紅鞍 + 金邊
      const top = B3.y + B3.h / 2;
      box(p.root, 0.82, 0.07, 0.62, RED2, 0, top + 0.01, B3.z - 0.05, 0.3);
      box(p.root, 0.84, 0.03, 0.64, GOLD, 0, top - 0.02, B3.z - 0.05, 0.3).material = goldM;
      // ---- 骷髏騎士 ----
      rider = nm(pivot(p.root, 0, top + 0.04, B3.z - 0.05), 'rider');
      for (const s of [-1, 1]) { // 腳（跨喺馬兩邊）
        const th = pivot(rider, s * 0.14, 0.06, 0);
        th.rotation.z = s * 1.0;
        th.rotation.x = -0.2;
        cyl(th, 0.045, 0.045, 0.36, BONE, 0, -0.18, 0, {}, 8);
        const sh = pivot(th, 0, -0.36, 0);
        sh.rotation.z = -s * 1.0;
        cyl(sh, 0.04, 0.04, 0.32, BONE, 0, -0.16, 0, {}, 8);
        box(sh, 0.12, 0.08, 0.18, CHAR2, 0, -0.34, -0.03, 0.4); // 靴
      }
      torso = nm(pivot(rider, 0, 0.08, 0), 'torso');
      box(torso, 0.36, 0.14, 0.24, BONE, 0, 0.02, 0, 0.45); // 盤骨
      box(torso, 0.44, 0.38, 0.3, RED2, 0, 0.3, 0, 0.42); // 紅胸甲
      for (let i = 0; i < 3; i++) box(torso, 0.3 - i * 0.04, 0.035, 0.02, BONE, 0, 0.22 + i * 0.08, -0.155, 0.4); // 肋骨紋
      box(torso, 0.12, 0.12, 0.03, GOLD, 0, 0.42, -0.16, 0.4).material = goldM;
      cape = nm(pivot(torso, 0, 0.46, 0.15), 'cape');
      box(cape, 0.46, 0.62, 0.04, 0xb71c1c, 0, -0.3, 0, 0.3);
      box(cape, 0.48, 0.05, 0.06, LAVA, 0, -0.6, 0, 0.4).material = lavaM;
      const armL = nm(pivot(torso, -0.25, 0.42, 0), 'armL');
      armL.rotation.set(-0.7, 0, 0.2);
      cyl(armL, 0.04, 0.035, 0.38, BONE, 0, -0.19, 0, {}, 8);
      ball(armL, 0.055, 0.055, 0.055, BONE, 0, -0.4, 0);
      armR = nm(pivot(torso, 0.25, 0.42, 0), 'armR');
      armR.rotation.set(-0.9, 0, -0.15);
      cyl(armR, 0.04, 0.035, 0.36, BONE, 0, -0.18, 0, {}, 8);
      ball(armR, 0.055, 0.055, 0.055, BONE, 0, -0.38, 0);
      lance = nm(pivot(armR, 0, -0.38, 0), 'lance');
      lance.rotation.x = -0.15;
      cyl(lance, 0.03, 0.03, 1.1, 0x5d4037, 0, 0.3, 0, {}, 8);
      cone3(lance, 0.06, 0.18, GOLD, 0, 0.94, 0).material = goldM;
      flag = nm(pivot(lance, 0, 0.66, 0), 'flag');
      box(flag, 0.03, 0.22, 0.32, RED, 0, 0, 0.17, 0.3);
      flagFire = fireTuft(flag, 0.02, -0.06, 0.17, 0.26, fire);
      flagFire.rotation.z = -PI / 2;
      // 大圓頭骨：發光琥珀眼窩、細鼻、牙仔、頭盔（細角 + 火羽）
      skull = nm(pivot(torso, 0, 0.72, -0.02), 'skull');
      const SK = headBox(skull, 0.5, 0.46, 0.46, BONE, { y: 0, z: 0 });
      const fz = SK.fz(0, 0);
      box(skull, 0.32, 0.12, 0.3, BONE, 0, -0.24, -0.04, 0.45); // 下巴
      riderEyes = [-1, 1].map((s) => {
        ball(skull, 0.1, 0.11, 0.05, 0x1a0a0e, s * 0.11, 0.02, fz + 0.01);
        const e = nm(pivot(skull, s * 0.11, 0.015, fz - 0.035), 'eye' + SIDE[(s + 1) / 2]);
        ball(e, 0.055, 0.06, 0.03, EMBER, 0, 0, 0, eyeM);
        ball(e, 0.018, 0.018, 0.01, 0xffffff, 0.02, 0.025, -0.02, GLOW(0xffffff, 1));
        return e;
      });
      cone3(skull, 0.03, 0.05, 0x1a0a0e, 0, -0.08, fz).rotation.x = PI / 2; // 鼻
      for (let i = 0; i < 4; i++) box(skull, 0.04, 0.045, 0.02, 0xffffff, -0.06 + i * 0.04, -0.2, fz + 0.04, 0.3); // 牙仔
      const helm = pivot(skull, 0, 0.16, 0.01);
      box(helm, 0.52, 0.2, 0.5, 0x4a1418, 0, 0.06, 0.01, 0.45, { metalness: 0.4, roughness: 0.4 });
      for (const s of [-1, 1]) horn(helm, s * 0.19, 0.14, 0, 0.85, s);
      plume = fireTuft(helm, 0, 0.16, 0.05, 0.45, fire);
      p.anim = (t, m) => {
        mane.forEach((f, i) => f.scale.set(1, 0.8 + Math.sin(t * 11 + i * 2) * 0.22, 1));
        tailFire.forEach((f, i) => f.scale.set(1, 0.8 + Math.sin(t * 9 + i) * 0.25, 1));
        plume.scale.set(1, 0.8 + Math.sin(t * 12) * 0.2, 1);
        flagFire.scale.set(0.9, 0.9 * (0.8 + Math.sin(t * 10) * 0.2), 0.9);
        rider.position.y = top + 0.04 + Math.abs(Math.sin(t * 10 + 0.4)) * 0.04 * m;
        torso.rotation.z = Math.sin(t * 1.2) * 0.04;
        skull.rotation.y = Math.sin(t * 0.7) * 0.25;
        cape.rotation.x = -0.15 - m * 0.35 + Math.sin(t * 3) * 0.06;
        flag.rotation.y = Math.sin(t * 4) * 0.25;
        armR.rotation.x = -0.9;
        riderEyes.forEach((e) => (e.scale.y = Math.sin(t * 0.5) > 0.97 ? 0.2 : 1));
      };
    },
  });
  for (const l of P.legs) l.knee.traverse((o) => o.isMesh && o.material.color?.getHex() === FIRE && (o.material = hoofM)); // 發光蹄
  return moves(g, {
    // 🐾 簽名動作：匹馬企起身（兩隻前腳踢踢），骷髏騎士舉高支槍
    sig(t, k, p) {
      const w = win(p, 0.05, 0.75);
      const th = 0.42 * w;
      const r = P.root;
      r.rotation.x = th;
      r.position.y += 0.6 * Math.sin(th);
      P.legs[0].hip.rotation.x += -0.8 * Math.max(0, Math.sin(t * 10)) * w - 0.5 * w;
      P.legs[1].hip.rotation.x += -0.8 * Math.max(0, Math.sin(t * 10 + 1.5)) * w - 0.5 * w;
      P.neck.rotation.x += -0.3 * w;
      armR.rotation.x += -1.0 * w;
      cape.rotation.x += -0.4 * w;
    },
  });
}

// =============== 🐕 Lava Cerberus（Mythic）===============
// 三個頭嘅熔岩狗：炭黑身 + 熔岩裂紋、發光腳掌、背脊一排火、火尾尖；每個頭有金色尖刺頸圈、細彎角、紅色尖耳、伸出嚟嘅脷
// Issue #39 第 3 階段：方塊款（197 件）→ 公仔款（quad()；三個大圓頭、發光琥珀大眼識眨、面紅、笑口），特徵同顏色照舊
// 簽名動作：三個頭輪流抬頭嗥，最後一齊嗥
function lavaCerberus() {
  const lavaM = glowMat(LAVA, 2.2);
  const pawM = glowMat(FIRE, 1.9);
  const fire = fireSet();
  const goldM = M(GOLD, { metalness: 0.75, roughness: 0.25, ...GLOW(0xffab00, 0.35) });
  let P = null;
  let mane = [];
  let tailFire = null;
  const heads = [];
  // 一個狗頭（喺 parent 入面，k = 大細）
  const dogHead = (p, parent, k, hi) => {
    const H = headBox(parent, 0.66 * k, 0.58 * k, 0.56 * k, CHAR);
    const fz = H.fz(0, -0.12 * k);
    box(parent, 0.38 * k, 0.24 * k, 0.28 * k, 0x5d4037, 0, -0.13 * k, fz - 0.08 * k, 0.45); // 嘴
    ball(parent, 0.065 * k, 0.05 * k, 0.045 * k, 0x1a0a0e, 0, -0.05 * k, fz - 0.22 * k); // 鼻
    mouth(parent, 0, -0.2 * k, fz - 0.215 * k, 0.03 * k, 0x2a0a0a);
    const tongue = nm(pivot(parent, 0.03 * k, -0.24 * k, fz - 0.17 * k), 'tongue' + hi);
    box(tongue, 0.09 * k, 0.03 * k, 0.14 * k, 0xff5c8a, 0, 0, -0.05 * k, 0.45);
    tongue.rotation.x = 0.7;
    const eyes = eyes2(parent, H, 0.16 * k, 0.07 * k, 0.085 * k, { iris: EMBER });
    blush2(parent, H, 0.25 * k, -0.06 * k, 0.05 * k);
    const c = box(parent, 0.3 * k, 0.025 * k, 0.04 * k, LAVA, 0, 0.2 * k, H.fz(0, 0.2 * k) - 0.004, 0.3); // 額頭熔岩紋
    c.material = lavaM;
    for (const s of [-1, 1]) {
      horn(parent, s * 0.16 * k, 0.27 * k, H.z + 0.06 * k, 0.75 * k, s);
      p.ears.push(earPoint(parent, s * 0.27 * k, 0.2 * k, H.z + 0.05 * k, 0.17 * k, 0.26 * k, RED2, 0xff8a80, 'ear' + hi + SIDE[(s + 1) / 2], { tilt: 0.45, key: 'cerb' + hi }));
    }
    p.eyes.push(...eyes);
    return { tongue };
  };
  // 金色尖刺頸圈
  const collar = (parent, k) => {
    const col = torus(parent, 0.24 * k, 0.045 * k, GOLD, 0, 0, 0, goldM);
    col.rotation.x = PI / 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      const sp = cone3(parent, 0.035 * k, 0.09 * k, GOLD, Math.cos(a) * 0.27 * k, 0, Math.sin(a) * 0.27 * k);
      sp.material = goldM;
      sp.rotation.set(Math.sin(a) * PI / 2, 0, -Math.cos(a) * PI / 2);
    }
  };
  const g = quad({
    fur: CHAR, legH: 0.5, legW: 0.25, legPos: [0.3, -0.42, 0.44], legColor: CHAR,
    legOpts: { foot: FIRE, toes: 0xffffff, thigh: 0x3b2326 },
    body: { w: 1.0, h: 0.74, d: 1.28, y: 0.92 }, belly: 0x4a2c30,
    neck: [1.16, -0.6], headAt: [0.1, -0.16], walkSpeed: 7.5, amp: 0.45, height: 1.85, blink: 1.7, look: 0.2,
    more(p) {
      P = p;
      const B3 = p.B;
      for (const s of [-1, 1]) for (const [y, z, len, rz] of [[0.1, -0.2, 0.34, 0.6], [-0.1, 0.25, 0.3, -0.5], [0.18, 0.42, 0.2, 0.2]]) {
        const c = box(p.root, 0.02, len, 0.04, LAVA, s * (B3.w / 2 + 0.002), B3.y + y, B3.z + z, 0.3);
        c.material = lavaM;
        c.rotation.x = rz;
      }
      mane = [[-0.25, -0.3], [0.25, -0.3], [0, -0.05], [0, 0.25]].map(([x, z], i) => fireTuft(p.root, x, B3.y + B3.h / 2 - 0.05, B3.z + z, 0.72 - i * 0.08, fire));
      longTail(p, B3.y + 0.2, B3.z + B3.d / 2 - 0.05, 3, 0.15, 0.07, 0.06, () => CHAR, -0.5, -0.4);
      tailFire = fireTuft(p.tail[2], 0, 0, 0.14, 0.55, fire);
      tailFire.rotation.x = 1.3;
      // 中間個頭（quad 個 neck／head）
      box(p.neck, 0.5, 0.5, 0.46, CHAR, 0, -0.08, 0.08, 0.45);
      const cc = pivot(p.neck, 0, -0.06, 0.06);
      collar(cc, 1);
      heads.push({ neck: p.neck, ...dogHead(p, p.head, 1, 0), ry: 0, seed: 0 });
      // 兩邊兩個頭（細少少，向外望）
      for (const s of [-1, 1]) {
        const neck = nm(pivot(p.root, s * 0.42, B3.y + 0.22, B3.z - B3.d / 2 + 0.1), 'neck' + SIDE[(s + 1) / 2]);
        const ry = -s * 0.45;
        neck.rotation.y = ry;
        box(neck, 0.42, 0.44, 0.42, CHAR, 0, 0.06, -0.06, 0.45);
        const cs = pivot(neck, 0, 0.02, -0.06);
        collar(cs, 0.85);
        const h = nm(pivot(neck, 0, 0.26, -0.22), 'head' + SIDE[(s + 1) / 2]);
        heads.push({ neck, h, ...dogHead(p, h, 0.85, s < 0 ? 1 : 2), ry, seed: s < 0 ? 2.1 : 4.2 });
      }
      p.anim = (t) => {
        mane.forEach((f, i) => f.scale.set(1, 0.8 + Math.sin(t * 10 + i * 1.9) * 0.22, 1));
        tailFire.scale.set(1, 0.8 + Math.sin(t * 12) * 0.25, 1);
        for (const hd of heads) {
          hd.tongue.rotation.x = 0.7 + Math.sin(t * 9 + hd.seed) * 0.15;
          if (!hd.h) continue;
          hd.neck.rotation.x = Math.sin(t * 2 + hd.seed) * 0.1;
          hd.neck.rotation.y = hd.ry + Math.sin(t * 1.1 + hd.seed) * 0.15;
          hd.h.rotation.z = Math.sin(t * 1.7 + hd.seed) * 0.1;
        }
      };
    },
  });
  for (const l of P.legs) l.knee.traverse((o) => o.isMesh && o.material.color?.getHex() === FIRE && (o.material = pawM)); // 發光腳掌
  return moves(g, {
    // 🐾 簽名動作：三個頭輪流抬頭嗥，最後一齊嗥
    sig(t, k, p) {
      heads.forEach((hd, i) => {
        const solo = win(p, 0.04 + i * 0.2, 0.3 + i * 0.2);
        const all = win(p, 0.66, 0.98);
        hd.neck.rotation.x += 0.7 * Math.max(solo, all); // 正數 = 抬頭
        hd.tongue.rotation.x += 0.5 * Math.max(solo, all);
      });
      P.tail[0].rotation.y += 0.4 * Math.sin(t * 14) * k;
      P.root.rotation.x = -0.06 * win(p, 0.66, 0.98);
    },
  });
}

// =============== 🌋 Lava Bloom（Legendary 蛋）===============
// 火山石盆仔（兩隻細腳）+ 一枝花：熔岩花瓣、中間係黃色笑臉；葉仔做手；火星飄上去
function lavaBloom() {
  const g = new THREE.Group();
  const root = pivot(g);
  const lavaM = glowMat(LAVA, 2.2);
  const petalM = [glowMat(FIRE, 1.1, { roughness: 0.35 }), glowMat(LAVA, 1.3, { roughness: 0.35 })];
  const tipM = glowMat(EMBER, 1.8, { roughness: 0.3 });
  const pot = pivot(root, 0, 0.32, 0);
  B(pot, 0.62, 0.42, 0.62, 0x3e2723, 0, 0, 0, {}, { line: 0.06, r: 0.3 });
  B(pot, 0.7, 0.1, 0.7, 0x4e342e, 0, 0.22, 0, {}, { line: 0.08, r: 0.4 });
  S(pot, 0.27, 0.04, 0.27, 0x1a0f0f, 0, 0.27, 0, {}, {}); // 泥
  for (const [x, z, l, rz] of [[-0.12, -0.315, 0.24, 0.5], [0.15, -0.315, 0.2, -0.6]]) crack(pot, x, -0.02, z, l, rz, lavaM, 0.024);
  sideCracks(pot, 0.315, [[0, 0.05, 0.22, 0.4]], lavaM);
  sideCracks(pot, -0.315, [[0.02, -0.08, 0.2, -0.5]], lavaM);
  const feet = [-1, 1].map((s) => {
    const f = pivot(pot, s * 0.16, -0.2, 0);
    B(f, 0.16, 0.12, 0.2, 0x2b1d1a, 0, -0.04, -0.02, {}, { line: 0.1, r: 0.4 });
    return f;
  });
  // 莖 + 葉手
  const stem = pivot(pot, 0, 0.26, 0);
  limb(stem, V(0, 0, 0), V(0, 0.62, 0), 0.05, 0x2e7d32, {}, 0.1);
  const leaves = [-1, 1].map((s) => {
    const l = pivot(stem, s * 0.04, 0.3, 0);
    const leaf = S(l, 0.17, 0.05, 0.09, 0x388e3c, s * 0.17, 0.04, 0, {}, { line: 0.08 });
    leaf.rotation.z = s * 0.35;
    crack(l, s * 0.17, 0.08, 0, 0.22, PI / 2 + s * 0.35, lavaM, 0.012);
    return l;
  });
  // 花頭（向 -z）
  const flower = pivot(stem, 0, 0.72, 0);
  const ringP = pivot(flower); // 花瓣圈（慢慢轉；笑臉唔轉）
  const petals = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    const p = pivot(ringP, 0, 0, 0.02);
    p.rotation.z = a;
    const big = i % 2 === 0;
    S(p, 0.11, big ? 0.24 : 0.2, 0.05, LAVA, 0, big ? 0.3 : 0.26, big ? 0.01 : 0.03, petalM[i % 2], { line: 0.06 });
    S(p, 0.05, 0.06, 0.04, EMBER, 0, big ? 0.49 : 0.42, 0, tipM, { lo: true });
    petals.push(p);
  }
  S(flower, 0.22, 0.22, 0.1, 0xffb300, 0, 0, -0.02, { ...GLOW(0xff8f00, 0.45) }, { line: 0.06 });
  const eyes = demonFace(flower, { dx: 0.08, y: 0.03, z: -0.1, r: 0.055, mouthY: -0.06, mouthW: 0.04, blushX: 0.13, iris: 0xff3d00, fang: false });
  for (const s of [-1, 1]) horn(flower, s * 0.1, 0.18, -0.02, 0.6, s, { color: 0x3e2723 });
  const sparks = embers(root, 9, 0.35, 1.4, 0.6, glowMat(EMBER, 3));
  const aura = auraBall(flower, 0.55, 0.55, 0.3, LAVA, 0.08);
  return rig(g, root, {
    gait: 'hop',
    // 🐾 簽名動作：花瓣圈轉到好快、朵花開到最大望天，盆仔彈一下
    sig(t, k, p) {
      ringP.rotation.z += PI * 4 * ramp(p, 0.1, 0.9);
      petals.forEach((pt) => {
        pt.scale.x = 1 + 0.3 * k;
        pt.scale.y *= 1 + 0.3 * k;
      });
      flower.rotation.x += -0.3 * k;
      pot.position.y += 0.15 * win(p, 0.7, 0.9);
      leaves.forEach((l, i) => (l.rotation.z += (i ? -1 : 1) * 0.6 * k));
    },
    jump(j) {
      leaves.forEach((l, i) => (l.rotation.z += (i ? -1 : 1) * 0.6 * j));
      feet.forEach((f) => (f.rotation.x += 0.5 * j));
    },
    eyes, height: 1.75,
    tick(t, m) {
      pot.position.y = 0.32 + Math.abs(Math.sin(t * 6)) * 0.05 * m;
      feet.forEach((f, i) => (f.rotation.x = Math.sin(t * 6 + i * PI) * 0.5 * m));
      stem.rotation.z = Math.sin(t * 1.3) * 0.08;
      stem.rotation.x = Math.sin(t * 1.7) * 0.05;
      ringP.rotation.z = t * 0.25;
      flower.rotation.x = Math.sin(t * 1.1) * 0.08;
      leaves.forEach((l, i) => (l.rotation.z = (i ? -1 : 1) * Math.sin(t * 2.4 + i) * 0.25));
      petals.forEach((p, i) => (p.scale.y = 1 + Math.sin(t * 3 + i) * 0.05));
      petalM[0].emissiveIntensity = 0.9 + Math.sin(t * 2) * 0.35;
      petalM[1].emissiveIntensity = 1.2 + Math.sin(t * 2 + 1.5) * 0.35;
      lavaM.emissiveIntensity = 1.8 + Math.sin(t * 2.6) * 0.6;
      aura.material.opacity = 0.07 + Math.sin(t * 2) * 0.03;
      sparks(t);
    },
  });
}

// =============== 🎃 Pumpkgrim（Mythic 蛋）===============
// 南瓜頭死神：飄喺半空嘅黑紫斗篷（爛爛衫腳）、帽兜入面係發光刻面南瓜頭、骨仔手、
// 糖果條紋手柄 + 發光紫橙鐮刀；身邊有鬼火
function pumpkgrim() {
  const g = new THREE.Group();
  const root = pivot(g);
  const CLOAK = 0x241433;
  const CLOAK2 = 0x160b22;
  const bladeM = glowMat(0xb388ff, 1.6, { roughness: 0.2, metalness: 0.3 });
  const edgeM = glowMat(LAVA, 2.6);
  const wispM = [additive(0xb388ff, 0.5), additive(LAVA, 0.5)];
  const body = pivot(root, 0, 0.75, 0);
  // 斗篷（上窄下闊）+ 爛爛衫腳
  cyl(body, 0.24, 0.5, 1.0, CLOAK, 0, 0.05, 0, {}, 10);
  const hem = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    const c = cone(body, 0.12, 0.3, CLOAK2, Math.cos(a) * 0.42, -0.55, Math.sin(a) * 0.42, {}, 6);
    c.rotation.x = PI;
    hem.push(c);
  }
  torus(body, 0.31, 0.04, LAVA, 0, 0.3, 0, edgeM).rotation.x = PI / 2; // 發光腰帶
  B(body, 0.12, 0.12, 0.05, GOLD, 0, 0.3, -0.27, { metalness: 0.7, roughness: 0.3 }, { r: 0.3 });
  // 帽兜
  const head = pivot(body, 0, 0.78, 0);
  S(head, 0.42, 0.44, 0.42, CLOAK, 0, 0.02, 0.06, {}, { line: 0.05 });
  cone(head, 0.2, 0.38, CLOAK, 0, 0.4, 0.2, {}, 10).rotation.x = 0.7;
  S(head, 0.34, 0.34, 0.06, 0x0b0612, 0, 0, -0.28, {}, {}); // 帽兜口（黑）
  const pk = pumpkin(head, 0.28, 0xff8f00, 0, -0.02, -0.22, { roughness: 0.45 }, { line: 0.04 });
  const face = carvedFace(pk, 0.27, 0, -0.25, EMBER, { inten: 3 });
  // 帽兜頂一對細角
  for (const s of [-1, 1]) horn(head, s * 0.22, 0.32, -0.05, 0.8, s, { color: 0x3a2350 });
  // 手：衫袖 + 骨仔手
  const armL = pivot(body, -0.3, 0.4, 0);
  limb(armL, V(0, 0, 0), V(-0.15, -0.3, -0.12), 0.09, CLOAK, {}, 0.06);
  S(armL, 0.06, 0.06, 0.06, BONE, -0.17, -0.36, -0.14, {}, { line: 0.1 });
  const armR = pivot(body, 0.3, 0.4, 0);
  limb(armR, V(0, 0, 0), V(0.18, -0.15, -0.2), 0.09, CLOAK, {}, 0.06);
  S(armR, 0.06, 0.06, 0.06, BONE, 0.2, -0.18, -0.24, {}, { line: 0.1 });
  // 鐮刀：糖果條紋手柄 + 紫色刀 + 橙色發光刀口
  const scythe = pivot(armR, 0.2, -0.18, -0.24);
  for (let i = 0; i < 8; i++) cyl(scythe, 0.03, 0.03, 0.2, i % 2 ? 0xffffff : 0xe53935, 0, -0.5 + i * 0.2, 0, { roughness: 0.3 }, 8);
  const top = pivot(scythe, 0, 1.08, 0);
  const blade = shape(top, [[0, 0], [-0.2, 0.12], [-0.5, 0.1], [-0.72, -0.08], [-0.52, -0.02], [-0.26, -0.04]], 0.03, 0xb388ff, bladeM, { smooth: true, key: 'pgBlade' });
  blade.rotation.y = PI / 2;
  outline(blade, 0.03);
  const edge = tube(top, [V(0, -0.02, 0.02), V(0, -0.04, 0.26), V(0, -0.02, 0.52), V(0, 0.08, 0.7)], 0.016, LAVA, edgeM, 16);
  edge.rotation.y = 0;
  S(top, 0.06, 0.06, 0.06, GOLD, 0, 0, 0, { metalness: 0.7, roughness: 0.3 }, { lo: true });
  // 鬼火（紫 + 橙）圍住轉
  const wisps = [0, 1, 2, 3].map((i) => {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), wispM[i % 2]);
    body.add(w);
    return w;
  });
  const aura = auraBall(body, 0.7, 1.1, 0.7, 0x7c4dff, 0.06);
  return rig(g, root, {
    // 🐾 簽名動作：舉高鐮刀喺手入面轉兩個圈，再成隻轉身
    sig(t, k, p) {
      armR.rotation.x = -1.4 * win(p, 0.05, 0.8);
      scythe.rotation.z += -PI * 4 * ramp(p, 0.15, 0.65);
      body.rotation.y = PI * 2 * ramp(p, 0.65, 0.95);
      for (const w of wisps) w.scale.multiplyScalar(1 + 0.6 * k);
    },
    jump(j) {
      armL.rotation.x += -0.6 * j;
    },
    eyes: [], height: 2.3, move: 'fly',
    tick(t, m) {
      body.position.y = 0.85 + Math.sin(t * 1.8) * 0.1;
      body.rotation.z = Math.sin(t * 1.2) * 0.05;
      body.rotation.x = m * 0.12;
      head.rotation.y = Math.sin(t * 0.8) * 0.2;
      hem.forEach((c, i) => (c.rotation.z = Math.sin(t * 3 + i) * 0.2));
      scythe.rotation.z = -0.15 + Math.sin(t * 1.4) * 0.08;
      armL.rotation.x = Math.sin(t * 1.6) * 0.2;
      face.eyes.forEach((e) => (e.material.emissiveIntensity = 2.6 + Math.sin(t * 4) * 0.6));
      edgeM.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.6;
      bladeM.emissiveIntensity = 1.3 + Math.sin(t * 2.2) * 0.4;
      wisps.forEach((w, i) => {
        const a = t * 1.3 + (i / 4) * PI * 2;
        w.position.set(Math.cos(a) * 0.7, -0.2 + Math.sin(t * 2 + i) * 0.25, Math.sin(a) * 0.7);
        w.scale.setScalar(0.8 + Math.sin(t * 5 + i) * 0.3);
      });
      aura.material.opacity = 0.05 + Math.sin(t * 2) * 0.025;
    },
  });
}

export const DEMONIC_MODELS = {
  Imp: imp,
  Toro: toro,
  'Demonic Whale': demonicWhale,
  'Skeleton Horseman': skeletonHorseman,
  'Lava Cerberus': lavaCerberus,
  'Lava Bloom': lavaBloom,
  Pumpkgrim: pumpkgrim,
};

// ======================== 🥚 Witch Tower 蛋（halloweenEggs.js 經 buildHalloweenEgg 用）========================
// 同 Halloween 蛋一樣嘅結構：蛋喺 y = 0.62（R 0.42、H 0.6）、地上一圈稀有度光環、Legendary 以上有光暈、animate(t) 搖一搖
function eggBase(rarity, baseColor, extra = {}) {
  const g = new THREE.Group();
  const egg = pivot(g, 0, 0.62, 0);
  S(egg, 0.42, 0.6, 0.42, baseColor, 0, 0, 0, extra, { line: 0.04 });
  const rc = new THREE.Color(rarityInfo(rarity).color);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.5, 32), new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -PI / 2;
  ring.position.y = 0.02;
  g.add(ring);
  const aura = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
  aura.scale.set(0.57, 0.78, 0.57);
  egg.add(aura);
  return { g, egg, ring, aura };
}
// 貼住蛋面放（a = 角度，h = -1..1 高度）
const onEgg = (a, h, push = 1.0) => {
  const k = Math.sqrt(Math.max(0, 1 - h * h));
  return [Math.sin(a) * 0.42 * k * push, h * 0.6 * push, -Math.cos(a) * 0.42 * k * push];
};
function finishEgg(parts, tick) {
  const { g, egg, ring, aura } = parts;
  g.userData.animate = (t) => {
    const w = Math.max(0, Math.sin(t * 1.8)) ** 4;
    egg.rotation.z = Math.sin(t * 14) * 0.12 * w;
    egg.position.y = 0.62 + Math.sin(t * 2) * 0.015;
    ring.material.opacity = 0.45 + Math.sin(t * 3) * 0.25;
    aura.material.opacity = 0.12 + Math.sin(t * 2.5) * 0.06;
    tick?.(t);
  };
  g.userData.height = 1.35;
  g.userData.move = 'walk';
  return g;
}

// 🌋 Lava Bloom 蛋：黑色火山石蛋 + 發光熔岩裂紋 + 頂上一朵細熔岩花
function lavaBloomEgg(rarity) {
  const parts = eggBase(rarity, 0x2b1d1a, { roughness: 0.8 });
  const { egg } = parts;
  const lavaM = glowMat(LAVA, 2.4);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + (i % 2) * 0.3;
    const h = ((i * 37) % 11) / 11 * 1.3 - 0.65;
    const [x, y, z] = onEgg(a, h, 1.01);
    const c = B(egg, 0.03, 0.2 + (i % 3) * 0.05, 0.02, LAVA, x, y, z, lavaM, { r: 0.45 });
    c.lookAt(x * 3, y * 3 + 0.62, z * 3);
    c.rotateZ((i % 2 ? 1 : -1) * 0.5);
  }
  const top = pivot(egg, 0, 0.58, 0);
  const petals = [];
  for (let i = 0; i < 6; i++) {
    const p = pivot(top, 0, 0, 0);
    p.rotation.y = (i / 6) * PI * 2;
    const pe = S(p, 0.06, 0.03, 0.14, LAVA, 0, 0.04, 0.1, glowMat(i % 2 ? FIRE : LAVA, 1.6), { lo: true });
    pe.rotation.x = -0.5;
    petals.push(p);
  }
  S(top, 0.06, 0.05, 0.06, EMBER, 0, 0.07, 0, glowMat(EMBER, 2.6), { lo: true });
  return finishEgg(parts, (t) => {
    lavaM.emissiveIntensity = 1.8 + Math.sin(t * 2.5) * 0.8;
    top.rotation.y = t * 0.6;
  });
}
// 🎃 Pumpkgrim 蛋：南瓜坑紋橙蛋 + 發光刻面 + 頂上黑色細帽兜 + 一把細鐮刀插住
function pumpkgrimEgg(rarity) {
  const parts = eggBase(rarity, 0xf57c00, { roughness: 0.45 });
  const { egg } = parts;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const m = S(egg, 0.17, 0.59, 0.3, i % 2 ? 0xef6c00 : 0xfb8c00, Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14, { roughness: 0.45 });
    m.rotation.y = -a;
  }
  const face = carvedFace(egg, 0.34, 0.02, -0.43, EMBER, { inten: 3 });
  const hood = pivot(egg, 0, 0.42, 0.04);
  S(hood, 0.3, 0.18, 0.3, 0x241433, 0, 0, 0, {}, { line: 0.06 });
  cone(hood, 0.16, 0.3, 0x241433, 0, 0.2, 0.08, {}, 10).rotation.x = 0.6;
  const sc = pivot(egg, 0.32, 0.1, 0.1);
  sc.rotation.z = -0.4;
  for (let i = 0; i < 4; i++) cyl(sc, 0.018, 0.018, 0.12, i % 2 ? 0xffffff : 0xe53935, 0, i * 0.12, 0, {}, 6);
  const bl = B(sc, 0.3, 0.06, 0.02, 0xb388ff, -0.12, 0.48, 0, glowMat(0xb388ff, 1.6), { r: 0.45 });
  bl.rotation.z = 0.3;
  return finishEgg(parts, (t) => {
    face.eyes.forEach((e) => (e.material.emissiveIntensity = 2.4 + Math.sin(t * 4) * 0.6));
  });
}
export const DEMONIC_EGGS = { 'Lava Bloom': lavaBloomEgg, Pumpkgrim: pumpkgrimEgg };
export const buildDemonicEgg = (name, rarity) => DEMONIC_EGGS[name]?.(rarity) || null;

// ======================== 😈 Demonic Chest（chests.js 開箱動畫用）========================
// 黑曜石箱 + 紅色發光間條 + 熔岩裂紋 + 蓋上一對細角 + 前面可愛骷髏鎖；回傳 { g, lid, base, glowMat, innerGlow }
export function buildDemonicChest() {
  const g = new THREE.Group();
  const glowM = glowMat(FIRE, 2.2);
  const lavaM = glowMat(LAVA, 2.4);
  const base = pivot(g, 0, 0.32, 0);
  B(base, 1.0, 0.6, 0.7, CHAR2, 0, 0, 0, {}, { line: 0.05, r: 0.1 });
  B(base, 1.01, 0.05, 0.71, 0x4a1418, 0, -0.12, 0, {}, { r: 0.3 });
  for (const x of [-0.38, 0.38]) B(base, 0.1, 0.62, 0.72, FIRE, x, 0, 0, glowM, { r: 0.2 });
  crack(base, -0.18, -0.04, -0.356, 0.18, 0.7, lavaM, 0.022);
  crack(base, 0.17, 0.0, -0.356, 0.16, -0.5, lavaM, 0.022);
  crack(base, 0.0, -0.18, -0.356, 0.12, 1.2, lavaM, 0.02);
  for (const x of [-0.5, 0.5]) for (const z of [-0.35, 0.35]) B(base, 0.12, 0.12, 0.12, GOLD, x, -0.26, z, { metalness: 0.75, roughness: 0.25 }, { r: 0.35 });
  const lid = pivot(g, 0, 0.62, 0.35);
  const lidBody = pivot(lid, 0, 0, -0.35);
  B(lidBody, 1.04, 0.22, 0.74, CHAR2, 0, 0.11, 0, {}, { line: 0.05, r: 0.2 });
  const arch = cyl(lidBody, 0.37, 0.37, 1.03, CHAR2, 0, 0.2, 0, {}, 24);
  arch.rotation.z = PI / 2;
  arch.scale.set(0.45, 1, 1);
  for (const x of [-0.38, 0.38]) {
    const band = cyl(lidBody, 0.38, 0.38, 0.11, FIRE, x, 0.2, 0, glowM, 24);
    band.rotation.z = PI / 2;
    band.scale.set(0.47, 1, 1.02);
  }
  for (const s of [-1, 1]) horn(lidBody, s * 0.3, 0.33, 0, 1.6, s);
  // 骷髏鎖（可愛）
  const lock = pivot(lidBody, 0, 0.02, -0.39);
  B(lock, 0.2, 0.18, 0.06, BONE, 0, 0, 0, {}, { line: 0.08, r: 0.4 });
  for (const s of [-1, 1]) S(lock, 0.035, 0.04, 0.02, EMBER, s * 0.045, 0.02, -0.035, lavaM, { lo: true });
  for (let i = 0; i < 3; i++) B(lock, 0.025, 0.03, 0.02, 0x1a0a0e, -0.03 + i * 0.03, -0.06, -0.032, {}, { r: 0.3 });
  const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), additive(LAVA, 0.9));
  innerGlow.rotation.x = -PI / 2;
  innerGlow.position.y = 0.61;
  g.add(innerGlow);
  return { g, lid, base, glowMat: glowM, innerGlow };
}
