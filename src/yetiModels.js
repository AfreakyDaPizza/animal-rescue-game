// 🦍 Yeti、🐋 Humpyeti、🧊 Icrohe 嘅 3D 樣（Issue #33，淨係模型；玩法喺 src/yetiQuest.js）
// 慣例同其他寵物一樣：面向 -z；userData.animate(t, moving)、userData.height、userData.move
// - buildYetiRig()／buildYetiModel()：Issue #38 重做嘅大隻方塊雪怪（見下面）；yetiAnimate／yetiPose 俾短片同 Boss 用
// - buildHumpyetiModel()：🐋 座頭鯨 + 🦍 Yeti（小朋友：「humpyeit (humpback yeti combined)」）：鯨魚身、白毛背、長白鰭、Yeti 個面同角，喺雪上面「游」
// - buildIcroheModel()：🧊 冰旅人 Icrohe（毛帽斗篷、冰藍披風、提燈、冰杖）

import * as THREE from 'three';
import { box, pivot, ball, cuteEyes, spike, material } from './modelKit.js';
import { glowTexture } from './winterModels.js';
import { eye, blinkAt } from './animals20v3.js'; // 🐾 Issue #39：識眨眼大眼
import { specialK, specialP } from './petAnim.js'; // 🐾 Issue #39：簽名動作
const nm = (o, n) => ((o.name = n), o);

const PI = Math.PI;
const glow = (c, k = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
const FUR = 0xf4f8fc;
const FUR2 = 0xdfe8f2;
const FUR3 = 0xc5d3e2;
const FACE = 0x5c8fc4; // 藍面
const FACE2 = 0x41709f;
const HORN = 0xcfe9ff;

// 一撮撮長毛（細長錐，向下）
function tufts(parent, n, rx, ry, rz, y, color, len = 0.35, seed = 1) {
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < n; i++) {
    const a = r() * PI * 2;
    const h = (r() - 0.5) * 2 * ry;
    const k = Math.sqrt(Math.max(0, 1 - (h / ry) ** 2));
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.13, len * (0.7 + r() * 0.6), 6), material(color));
    m.position.set(Math.cos(a) * rx * k * 1.04, y + h - 0.08, Math.sin(a) * rz * k * 1.04);
    m.rotation.set(PI + (r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5);
    parent.add(m);
  }
}

// ================= 🦍 YETI（Issue #38 重做：小朋友話「THE YETI LOOKS UGLY」）=================
// 方塊（Roblox）款大隻雪怪：一層層白／冰藍長毛（尖尖毛片）、好大嚿膊頭（頂住冰水晶）、駝背、長手大拳 + 冰爪、
// 藍色塊面 + 凸出嘅眉骨 + 發光冰藍眼、張得開嘅下顎（獠牙）、彎彎冰角、背脊一排發光冰水晶、口噴白霧
// buildYetiRig() → { g, root, legs, arms, elbows, hands, head, jaw, torso, fx(t), height }
//   同 bosses.js 嘅 rig 一樣用法（legs／arms 轉 x、root 彈、torso 呼吸、g.userData.extra(t) 郁眼／白霧／水晶）
//   面向 -z；rig 高 ≈ 5.2
// yetiAnimate(rig, t, moving)：行路／企定（短片、冰洞用）
// yetiPose(rig, name, k, side)：疊加動作（短片打交用）：'roar'、'windup'、'punch'、'raise'、'slam'、'grab'、'lift'、'throw'、'beat'、'brace'、'hit'
const Y_FUR = material(0xf2f6fb, { roughness: 0.92, flatShading: true });
const Y_FUR2 = material(0xdbe6f2, { roughness: 0.92, flatShading: true });
const Y_FUR3 = material(0xb7cde4, { roughness: 0.92, flatShading: true }); // 陰影位：冰藍
const Y_SKIN = 0x5b8fc9; // 藍面／手掌
const Y_SKIN2 = 0x3c6aa3;
const Y_SKIN3 = 0x9ec0e0; // 心口皮（淺藍灰）
const Y_ICE = new THREE.MeshStandardMaterial({ color: 0xcdeeff, emissive: 0x40b4ff, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.92, flatShading: true });
const Y_ICE2 = new THREE.MeshStandardMaterial({ color: 0x8fd8ff, emissive: 0x29a8ff, emissiveIntensity: 1.1, roughness: 0.1, flatShading: true });
const Y_MOUTH = material(0x1a1030);
const Y_TOOTH = material(0xf8fbff, { roughness: 0.3 });
const PYR = new THREE.ConeGeometry(1, 1, 4).rotateY(PI / 4); // 四方尖錐（毛片、爪、水晶）
const OCT = new THREE.OctahedronGeometry(1, 0);
function ymesh(parent, geo, m, x, y, z, sx = 1, sy = 1, sz = 1) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.castShadow = true;
  parent.add(o);
  return o;
}
// 一圈向下嘅尖毛片（裙邊）：圍住橢圓 rx × rz，喺高度 y；尖向下、微微向外
function fringe(parent, y, rx, rz, n, len, w = 0.32, seed = 1, front = true) {
  let s = seed * 97;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const mats = [Y_FUR, Y_FUR2, Y_FUR, Y_FUR3];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + r() * 0.2;
    const sa = Math.sin(a);
    if (!front && sa < -0.55) continue; // 唔好遮住塊面／心口
    const l = len * (0.75 + r() * 0.5);
    const m = ymesh(parent, PYR, mats[i % 4], Math.cos(a) * rx, y - l / 2, sa * rz, w, l, w * 0.55);
    m.rotation.set(PI + 0.28, -a - PI / 2, 0, 'YXZ'); // 尖向下、微微向外
  }
}
// 一行毛片（貼住一塊平面，例如背脊）
function shingles(parent, x0, x1, y, z, n, len, w, tilt = 0.25, seed = 2) {
  let s = seed * 31;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const mats = [Y_FUR, Y_FUR2, Y_FUR3];
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
    const l = len * (0.8 + r() * 0.45);
    const m = ymesh(parent, PYR, mats[i % 3], x, y - l / 2, z, w, l, w * 0.5);
    m.rotation.set(PI + (z > 0 ? -tilt : tilt), 0, (r() - 0.5) * 0.3);
  }
}

export function buildYetiRig() {
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const eyeM = new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x40e0ff, emissiveIntensity: 3.2, roughness: 0.2 });

  // ---- 腳：短粗、膝頭一圈毛、深藍大腳板 + 冰爪 ----
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.78, 1.55, 0.15);
    box(hip, 1.1, 1.05, 1.1, 0xf2f6fb, 0, -0.42, 0, 0.3);
    fringe(hip, -0.62, 0.6, 0.6, 9, 0.55, 0.3, 11 + s);
    box(hip, 0.95, 0.6, 0.95, 0xdbe6f2, 0, -1.05, 0, 0.3);
    box(hip, 1.2, 0.4, 1.5, Y_SKIN2, 0, -1.35, -0.2, 0.3);
    for (let c = -1; c <= 1; c++) {
      const cl = ymesh(hip, PYR, Y_ICE, c * 0.36, -1.42, -1.05, 0.13, 0.42, 0.13);
      cl.rotation.x = -PI / 2 - 0.2;
    }
    return hip;
  });

  // ---- 身：腰 + 大大個心口（駝背）+ 淺藍心口皮 + 一層層毛 ----
  const torso = pivot(root, 0, 1.55, 0.1);
  box(torso, 2.1, 0.95, 1.55, 0xdbe6f2, 0, 0.35, 0.05, 0.3);
  fringe(torso, 0.05, 1.1, 0.85, 16, 0.65, 0.34, 3);
  box(torso, 2.8, 1.75, 1.85, 0xf2f6fb, 0, 1.45, 0, 0.28);
  const hump = box(torso, 2.4, 1.0, 1.45, 0xf2f6fb, 0, 2.3, 0.4, 0.3);
  hump.rotation.x = 0.25;
  // 心口皮（兩嚿胸肌 + 腹）
  for (const s of [-1, 1]) box(torso, 1.0, 0.72, 0.3, Y_SKIN3, s * 0.52, 1.72, -0.86, 0.35);
  box(torso, 1.25, 0.7, 0.25, Y_SKIN3, 0, 1.0, -0.84, 0.35);
  box(torso, 0.06, 0.62, 0.05, 0x7a9cc0, 0, 1.0, -0.98, 0.2);
  // 毛：心口兩邊、背脊一行行
  fringe(torso, 2.2, 1.45, 0.98, 18, 0.7, 0.36, 5, false);
  fringe(torso, 1.15, 1.42, 0.96, 16, 0.6, 0.34, 7, false);
  for (let row = 0; row < 3; row++) shingles(torso, -1.1, 1.1, 2.55 - row * 0.65, 0.95 + row * 0.02, 7, 0.75, 0.36, 0.3, 9 + row);
  // 背脊：一排發光冰水晶（越上越大）
  const spine = [];
  for (let i = 0; i < 5; i++) {
    const k = 1 - i / 5;
    const cr = ymesh(torso, OCT, i % 2 ? Y_ICE2 : Y_ICE, (i % 2 ? 0.18 : -0.18), 2.75 - i * 0.42, 1.05 + i * 0.08, 0.22 * (0.6 + k * 0.5), 0.6 * (0.6 + k * 0.6), 0.2);
    cr.rotation.x = 0.7;
    spine.push(cr);
  }

  // ---- 膊頭：好大嚿毛 + 冰水晶 ----
  for (const s of [-1, 1]) {
    box(torso, 1.4, 1.15, 1.4, 0xf2f6fb, s * 1.55, 2.25, 0.05, 0.32);
    const sh = pivot(torso, s * 1.55, 1.85, 0.05);
    fringe(sh, 0, 0.72, 0.72, 10, 0.55, 0.3, 13 + s);
    for (let k = 0; k < 3; k++) {
      const cr = ymesh(torso, OCT, k === 1 ? Y_ICE2 : Y_ICE, s * (1.5 + k * 0.28), 2.95 + (k === 1 ? 0.25 : 0), -0.1 + (k - 1) * 0.35, 0.2, 0.55 + (k === 1 ? 0.25 : 0), 0.2);
      cr.rotation.z = -s * (0.35 + k * 0.2);
      cr.rotation.x = (k - 1) * 0.3;
    }
  }

  // ---- 手：膊頭 → 手肘 → 大拳頭（深藍）+ 冰爪；手好長（去到膝頭下面）----
  const elbows = [];
  const hands = [];
  const arms = [-1, 1].map((s) => {
    const shoulder = pivot(torso, s * 1.75, 2.15, 0.05);
    const splay = pivot(shoulder); // 微微向外（animateRig 淨係轉 x）
    splay.rotation.z = s * 0.14;
    box(splay, 1.0, 1.25, 1.0, 0xf2f6fb, 0, -0.55, 0, 0.32);
    const elbow = pivot(splay, 0, -1.1, 0);
    elbow.rotation.x = 0.22;
    box(elbow, 1.1, 1.2, 1.1, 0xf2f6fb, 0, -0.5, 0, 0.32);
    fringe(elbow, -0.75, 0.6, 0.6, 9, 0.5, 0.3, 17 + s);
    const hand = pivot(elbow, 0, -1.15, 0);
    box(hand, 1.15, 0.78, 1.12, Y_SKIN, 0, -0.32, 0, 0.3);
    for (let c = -1; c <= 1; c++) box(hand, 0.3, 0.22, 0.3, Y_SKIN2, c * 0.36, -0.35, -0.55, 0.35); // 指節
    box(hand, 0.32, 0.45, 0.32, Y_SKIN, -s * 0.5, -0.2, -0.38, 0.3); // 拇指
    for (let c = -1; c <= 1; c++) {
      const cl = ymesh(hand, PYR, Y_ICE, c * 0.36, -0.7, -0.5, 0.11, 0.48, 0.11);
      cl.rotation.x = 0.55;
    }
    elbows.push(elbow);
    hands.push(hand);
    return shoulder;
  });

  // ---- 頭：毛頭 + 藍面 + 眉骨 + 發光眼 + 下顎 + 獠牙 + 冰角 ----
  const head = pivot(torso, 0, 2.5, -0.8);
  head.scale.setScalar(1.18); // 大個頭（方塊公仔款）
  box(head, 1.5, 1.35, 1.4, 0xf2f6fb, 0, 0.38, 0.05, 0.3);
  fringe(head, 0.0, 0.8, 0.76, 13, 0.55, 0.3, 19, false); // 面珠墩 + 後尾毛
  for (let i = 0; i < 5; i++) {
    const tf = ymesh(head, PYR, i % 2 ? Y_FUR2 : Y_FUR, (i - 2) * 0.28, 1.15, 0.25 + Math.abs(i - 2) * 0.05, 0.22, 0.5, 0.14);
    tf.rotation.x = -0.6; // 頭頂一撮撮毛（向後）
  }
  box(head, 1.18, 0.95, 0.3, Y_SKIN, 0, 0.22, -0.62, 0.3); // 藍面
  box(head, 1.3, 0.26, 0.42, Y_SKIN2, 0, 0.6, -0.72, 0.35); // 眉骨（凸出嚟，眼喺陰影入面發光）
  for (const s of [-1, 1]) {
    const e = ymesh(head, new THREE.BoxGeometry(0.3, 0.14, 0.08), eyeM, s * 0.3, 0.42, -0.8);
    e.rotation.z = s * -0.22; // 嬲樣
    box(head, 0.12, 0.08, 0.04, 0xffffff, s * 0.3, 0.44, -0.84, 0.3).material = eyeM;
  }
  box(head, 0.4, 0.24, 0.22, Y_SKIN2, 0, 0.2, -0.84, 0.35); // 鼻
  for (const s of [-1, 1]) box(head, 0.08, 0.06, 0.04, 0x1a2a40, s * 0.1, 0.13, -0.96, 0.3); // 鼻窿
  box(head, 0.95, 0.2, 0.26, Y_SKIN, 0, 0.0, -0.8, 0.35); // 上唇
  ymesh(head, new THREE.BoxGeometry(0.85, 0.3, 0.45), Y_MOUTH, 0, -0.14, -0.6); // 口入面（張口先見）
  for (const s of [-1, 1]) {
    const f = ymesh(head, PYR, Y_TOOTH, s * 0.24, -0.16, -0.86, 0.07, 0.26, 0.07); // 上獠牙（向下）
    f.rotation.x = PI;
  }
  for (let k = -2; k <= 2; k++) if (k) box(head, 0.1, 0.1, 0.06, 0xf8fbff, k * 0.1, -0.08, -0.9, 0.3);
  const jaw = pivot(head, 0, -0.1, -0.3);
  box(jaw, 1.05, 0.36, 0.72, Y_SKIN, 0, -0.18, -0.32, 0.32);
  for (const s of [-1, 1]) {
    const f = ymesh(jaw, PYR, Y_TOOTH, s * 0.34, 0.12, -0.6, 0.09, 0.4, 0.09); // 下獠牙（向上）
    f.rotation.z = -s * 0.12;
  }
  fringe(jaw, -0.25, 0.5, 0.4, 9, 0.5, 0.26, 23); // 鬍鬚
  // 彎彎冰角（一節節，向外再向後向上彎）
  const horns = [];
  for (const s of [-1, 1]) {
    let p = pivot(head, s * 0.68, 0.85, 0.1);
    p.rotation.set(-0.15, 0, -s * 1.05);
    for (let i = 0; i < 6; i++) {
      const q = pivot(p, 0, i === 0 ? 0 : 0.34, 0);
      q.rotation.z = i === 0 ? 0 : s * 0.3;
      q.rotation.x = i === 0 ? 0 : -0.1;
      const w = 0.36 - i * 0.045;
      const m = ymesh(q, new THREE.BoxGeometry(1, 1, 1), i < 2 ? Y_ICE : Y_ICE2, 0, 0.18, 0, w, 0.42, w);
      horns.push(m);
      p = q;
    }
    const tip = ymesh(p, PYR, Y_ICE2, 0, 0.52, 0, 0.13, 0.42, 0.13);
    horns.push(tip);
  }
  // 頭頂細冰冠
  for (let k = -1; k <= 1; k++) ymesh(head, OCT, Y_ICE2, k * 0.3, 1.25 + (k ? 0 : 0.12), 0.05, 0.1, 0.32 + (k ? 0 : 0.1), 0.1).rotation.z = -k * 0.3;

  // ---- 口噴白霧（雪霧粒）----
  const BN = 22;
  const bpos = new Float32Array(BN * 3);
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  const breath = new THREE.Points(bgeo, new THREE.PointsMaterial({ color: 0xeaf6ff, size: 0.75, map: glowTexture(), transparent: true, opacity: 0.55, depthWrite: false }));
  breath.frustumCulled = false;
  breath.position.set(0, -0.1, -0.95);
  head.add(breath);
  // 身邊飄嘅雪粒（冷氣）
  const FN = 36;
  const fpos = new Float32Array(FN * 3);
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  const frost = new THREE.Points(fgeo, new THREE.PointsMaterial({ color: 0xb3e5fc, size: 0.3, map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  frost.frustumCulled = false;
  g.add(frost);

  const rig = { g, root, legs, arms, elbows, hands, head, jaw, torso, horns, eyeM, height: 5.2, breathBoost: 0 };
  rig.fx = (t) => {
    eyeM.emissiveIntensity = 2.8 + Math.sin(t * 3.2) * 0.7 + rig.breathBoost * 2;
    Y_ICE2.emissiveIntensity = 1.0 + Math.sin(t * 2) * 0.35;
    const boost = rig.breathBoost; // 吼嗰陣噴大啲
    for (let i = 0; i < BN; i++) {
      const k = (i / BN + t * (0.45 + boost * 0.8)) % 1;
      const puff = Math.sin(t * 1.1) > 0.2 || boost > 0 ? 1 : 0; // 一啖一啖噉呼
      bpos[i * 3] = Math.sin(i * 7.3) * (0.1 + k * (0.35 + boost * 0.5));
      bpos[i * 3 + 1] = -k * 0.35 + Math.cos(i * 3.1) * k * 0.15;
      bpos[i * 3 + 2] = -k * (1.1 + boost * 2.2) * puff - (puff ? 0 : 50);
    }
    bgeo.attributes.position.needsUpdate = true;
    breath.material.opacity = 0.35 + boost * 0.4;
    for (let i = 0; i < FN; i++) {
      const k = (i / FN + t * 0.08) % 1;
      const a = i * 2.39 + t * 0.6;
      const r = 2.0 + (i % 4) * 0.35;
      fpos[i * 3] = Math.cos(a) * r;
      fpos[i * 3 + 1] = 0.3 + k * 5;
      fpos[i * 3 + 2] = Math.sin(a) * r;
    }
    fgeo.attributes.position.needsUpdate = true;
  };
  g.userData.extra = rig.fx; // bosses.js animateRig 會叫
  g.userData.rig = rig;
  return rig;
}

// 行路／企定（bosses.js 唔用呢個；佢用 animateRig）
export function yetiAnimate(rig, t, moving) {
  const w = Math.sin(t * 4.2) * moving;
  rig.legs[0].rotation.x = w * 0.55;
  rig.legs[1].rotation.x = -w * 0.55;
  rig.arms[0].rotation.x = -w * 0.6 + Math.sin(t * 1.3) * 0.05 * (1 - moving);
  rig.arms[1].rotation.x = w * 0.6 + Math.sin(t * 1.3 + 1) * 0.05 * (1 - moving);
  rig.arms.forEach((a) => (a.rotation.z = 0));
  rig.elbows.forEach((e) => (e.rotation.x = 0.22 + moving * 0.25));
  rig.root.position.y = Math.abs(Math.sin(t * 4.2)) * 0.14 * moving;
  rig.root.rotation.x = -0.1 * moving;
  rig.torso.rotation.set(0, Math.sin(t * 4.2) * 0.08 * moving, 0);
  rig.torso.scale.y = 1 + Math.sin(t * 1.6) * 0.02; // 呼吸
  rig.head.rotation.set(Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.55) * 0.3 * (1 - moving), 0);
  rig.jaw.rotation.x = -0.08 - Math.max(0, Math.sin(t * 1.1)) * 0.12;
  rig.fx(t);
}

// 疊加動作：k 0 → 1 由而家嘅樣變做嗰個 pose；side = 邊隻手（-1 左、1 右）
const POSES = {
  roar: (s) => ({ a0: [0.4, -1.9], a1: [0.4, 1.9], e: [0.7, 0.7], torso: [0.3, 0], head: 0.55, jaw: -0.75, root: 0 }),
  beat: (s, t = 0) => ({ a0: [1.3, 0.55], a1: [1.3, -0.55], e: [1.9 + Math.sin(t * 18) * 0.4, 1.9 - Math.sin(t * 18) * 0.4], torso: [0.15, 0], head: 0.35, jaw: -0.6, root: 0 }),
  windup: (s) => ({ ...side(s, [-0.9, s * 0.5], [0.5, 0]), e: side2(s, 1.6, 0.6), torso: [0.15, s * 0.45], head: 0, jaw: -0.3, root: 0 }),
  punch: (s) => ({ ...side(s, [1.65, -s * 0.15], [-0.4, 0]), e: side2(s, 0.05, 0.6), torso: [-0.25, -s * 0.5], head: -0.1, jaw: -0.5, root: -0.15 }),
  raise: (s) => ({ a0: [2.9, 0.2], a1: [2.9, -0.2], e: [0.5, 0.5], torso: [0.35, 0], head: 0.45, jaw: -0.7, root: 0 }),
  slam: (s) => ({ a0: [1.1, 0.1], a1: [1.1, -0.1], e: [0.1, 0.1], torso: [-0.5, 0], head: -0.2, jaw: -0.6, root: -0.3 }),
  grab: (s) => ({ a0: [1.35, 0.25], a1: [1.35, -0.25], e: [0.35, 0.35], torso: [-0.2, 0], head: 0.1, jaw: -0.4, root: -0.15 }),
  lift: (s) => ({ a0: [3.0, 0.1], a1: [3.0, -0.1], e: [0.25, 0.25], torso: [0.4, 0], head: 0.5, jaw: -0.7, root: 0 }),
  throw: (s) => ({ a0: [0.8, 0.1], a1: [0.8, -0.1], e: [0.05, 0.05], torso: [-0.55, 0], head: -0.1, jaw: -0.8, root: -0.35 }),
  brace: (s) => ({ a0: [0.9, -0.5], a1: [0.9, 0.5], e: [1.2, 1.2], torso: [-0.15, 0], head: 0, jaw: -0.3, root: -0.2 }),
  hit: (s) => ({ a0: [-0.3, -0.9], a1: [-0.3, 0.9], e: [0.4, 0.4], torso: [0.5, s * 0.4], head: 0.5, jaw: -0.5, root: 0.2 }),
};
function side(s, mine, other) {
  return s < 0 ? { a0: mine, a1: other } : { a0: other, a1: mine };
}
function side2(s, mine, other) {
  return s < 0 ? [mine, other] : [other, mine];
}
export function yetiPose(rig, name, k = 1, s = 1, t = 0) {
  const p = POSES[name]?.(s, t);
  if (!p || k <= 0) return;
  const L = (a, b) => a + (b - a) * k;
  rig.arms.forEach((a, i) => {
    const [x, z] = p[`a${i}`];
    a.rotation.x = L(a.rotation.x, x);
    a.rotation.z = L(a.rotation.z, z);
  });
  rig.elbows.forEach((e, i) => (e.rotation.x = L(e.rotation.x, p.e[i])));
  rig.torso.rotation.x = L(rig.torso.rotation.x, p.torso[0]);
  rig.torso.rotation.y = L(rig.torso.rotation.y, p.torso[1]);
  rig.head.rotation.x = L(rig.head.rotation.x, p.head);
  rig.jaw.rotation.x = L(rig.jaw.rotation.x, p.jaw);
  rig.root.rotation.x = L(rig.root.rotation.x, p.root);
  rig.breathBoost = Math.max(rig.breathBoost, name === 'roar' || name === 'beat' ? k : 0);
}

// 舊 API（冰洞、王座、pet test）：一個 Group，userData.animate(t, moving)
export function buildYetiModel() {
  const rig = buildYetiRig();
  const g = rig.g;
  g.userData.animate = (t, moving) => {
    rig.breathBoost = Math.max(0, rig.breathBoost - 0.05);
    yetiAnimate(rig, t, moving);
  };
  g.userData.pose = (name, k, s, t) => yetiPose(rig, name, k, s, t);
  g.userData.rig = rig;
  g.userData.height = rig.height;
  g.userData.move = 'walk';
  return g;
}

// ================= 🐋 HUMPYETI（Legendary）=================
export function buildHumpyetiModel() {
  const g = new THREE.Group();
  const root = pivot(g, 0, 0.95, 0);
  const SKIN = 0x8fb0d0; // 鯨魚灰藍（淺啲，雪地見到）
  const BELLY = 0xe9f1f8;
  const eyeM = glow(0x40c4ff, 2.6);
  // 鯨魚身（長）
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.78, 0.68, 1.55, SKIN, 0, 0, 0);
  ball(body, 0.66, 0.42, 1.35, BELLY, 0, -0.3, -0.05); // 白肚
  for (let i = 0; i < 6; i++) box(body, 0.9 - Math.abs(i - 2.5) * 0.08, 0.025, 0.04, 0xb8c8d8, 0, -0.58, -0.9 + i * 0.3, 0.2); // 肚坑紋（座頭鯨）
  // 背：Yeti 白長毛
  ball(body, 0.64, 0.36, 1.32, FUR, 0, 0.42, 0.05);
  for (let i = 0; i < 7; i++) ball(body, 0.3, 0.2, 0.28, i % 2 ? FUR : FUR2, (i % 2 ? 1 : -1) * 0.18, 0.66, -0.9 + i * 0.3); // 背脊一撮撮白毛
  // 頭（前面 -z）：Yeti 面 + 角
  const head = pivot(body, 0, 0.15, -1.35);
  ball(head, 0.62, 0.55, 0.55, SKIN, 0, 0, 0);
  ball(head, 0.5, 0.38, 0.4, FUR, 0, 0.25, 0.05); // 毛頭頂
  ball(head, 0.36, 0.3, 0.15, FACE, 0, -0.02, -0.46); // 藍面
  ball(head, 0.4, 0.12, 0.3, BELLY, 0, -0.32, -0.25); // 下巴
  for (let k = 0; k < 4; k++) ball(head, 0.05, 0.05, 0.05, 0x3f5f80, (k - 1.5) * 0.18, 0.2, -0.42); // 座頭鯨嘅小凸點
  const hEyes = [-1, 1].map((s) => nm(eye(head, s * 0.15, 0.03, -0.58, 0.095, { iris: 0x29b6f6, turn: 0.2 }), s < 0 ? 'eyeL' : 'eyeR')); // 🐾 Issue #39：識眨眼
  const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeM);
  eyeGlow.position.set(0, 0.42, -0.4);
  head.add(eyeGlow);
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 6), glow(HORN, 0.5));
    h.position.set(s * 0.32, 0.5, 0.05);
    h.rotation.z = -s * 0.55;
    head.add(h);
  }
  // 長胸鰭（座頭鯨招牌，白色）
  const fins = [-1, 1].map((s) => {
    const f = pivot(body, s * 0.72, -0.15, -0.55);
    const m = ball(f, 0.95, 0.07, 0.25, BELLY, s * 0.9, 0, 0);
    m.rotation.y = s * 0.35;
    for (let k = 0; k < 4; k++) ball(f, 0.06, 0.05, 0.06, 0xb8c8d8, s * (0.4 + k * 0.38), 0.03, -0.12 + k * 0.03);
    return f;
  });
  // 尾 + 尾鰭
  const tail = pivot(body, 0, 0.05, 1.45);
  ball(tail, 0.4, 0.35, 0.65, SKIN, 0, 0, 0.3);
  const fluke = pivot(tail, 0, 0.05, 0.85);
  for (const s of [-1, 1]) {
    const f = ball(fluke, 0.6, 0.06, 0.3, SKIN, s * 0.48, 0, 0.12);
    f.rotation.y = -s * 0.35;
  }
  // 頭頂噴雪（細雪花）
  const spray = new THREE.Group();
  spray.position.set(0, 0.85, -1.0);
  body.add(spray);
  const flakes = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), glow(0xe1f5fe, 0.8));
    spray.add(m);
    flakes.push({ m, p: i / 10 });
  }
  // 🐾 Issue #39 簽名動作：座頭鯨跳出水（雪）—— 衝高、打個側身、尾鰭一拍，噴好大口雪；個眼識眨
  g.userData.animate = (t, moving, info) => {
    const k = specialP(info);
    const sg = specialK(info);
    const breach = k < 0 ? 0 : Math.sin(Math.min(1, Math.max(0, (k - 0.1) / 0.75)) * PI);
    const sp = moving ? 1 : 0.4;
    root.position.y = 0.95 + Math.sin(t * 2.2 * sp) * 0.18 + breach * 1.4; // 喺雪上面浮下浮下
    body.rotation.x = Math.sin(t * 2.2 * sp) * 0.08;
    tail.rotation.x = Math.sin(t * 2.2 * sp - 1) * 0.3;
    fluke.rotation.x = Math.sin(t * 2.2 * sp - 1.8) * 0.4;
    fins[0].rotation.z = Math.sin(t * 2.2 * sp) * 0.35;
    fins[1].rotation.z = -Math.sin(t * 2.2 * sp) * 0.35;
    for (const f of flakes) {
      const k = (t * 0.6 + f.p) % 1;
      f.m.position.set(Math.sin(f.p * 20) * k * 0.4, k * 1.2, Math.cos(f.p * 20) * k * 0.3);
      f.m.scale.setScalar(1 - k);
    }
    eyeM.emissiveIntensity = 2 + Math.sin(t * 3) * 0.6;
    body.rotation.x += breach * 0.6 * (k < 0.5 ? 1 : -1);
    body.rotation.z = breach * 0.9;
    fluke.rotation.x += breach * 0.8;
    fins.forEach((f, i) => (f.rotation.z += (i ? -1 : 1) * breach * 0.6));
    spray.scale.setScalar(1 + sg * 2);
    const bl = blinkAt(t, 1.1);
    hEyes.forEach((e) => (e.scale.y = bl));
  };
  g.userData.signature = true;
  g.userData.gait = 'swim';
  g.userData.height = 2.3;
  g.userData.move = 'walk';
  g.scale.setScalar(1.3);
  return g;
}

// ================= 🧊 ICROHE（冰旅人 NPC）=================
export function buildIcroheModel() {
  const g = new THREE.Group();
  const CLOAK = 0x4fa3d9;
  const CLOAK2 = 0x2f6f9f;
  const furM = 0xf1ece4;
  // 腳 + 靴
  for (const s of [-1, 1]) {
    box(g, 0.28, 0.75, 0.3, 0x5d4037, s * 0.17, 0.38, 0, 0.3);
    box(g, 0.32, 0.2, 0.42, 0x3e2723, s * 0.17, 0.1, -0.05, 0.4);
  }
  // 披風身
  const body = pivot(g, 0, 1.25, 0);
  box(body, 0.85, 1.05, 0.55, CLOAK, 0, 0, 0, 0.3);
  box(body, 0.95, 0.18, 0.6, furM, 0, -0.5, 0, 0.5); // 毛邊
  box(body, 0.9, 0.22, 0.6, furM, 0, 0.45, 0, 0.5); // 毛領
  box(body, 0.12, 0.9, 0.04, CLOAK2, 0, -0.05, -0.29, 0.2);
  for (let k = 0; k < 3; k++) box(body, 0.08, 0.08, 0.04, 0xffd54f, 0, 0.25 - k * 0.25, -0.31, 0.4); // 鈕
  // 頭 + 毛帽斗篷
  const head = pivot(g, 0, 2.05, 0);
  ball(head, 0.3, 0.32, 0.3, 0xe0b48a, 0, 0, 0);
  cuteEyes(head, 0.11, 0.03, -0.27, 0.11, { iris: 0x4fc3f7 });
  box(head, 0.3, 0.12, 0.1, 0xeeeeee, 0, -0.16, -0.26, 0.5); // 白鬍
  ball(head, 0.4, 0.42, 0.4, CLOAK2, 0, 0.06, 0.16); // 帽（喺個頭後面，唔遮面）
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 8, 20), material(furM));
  hoodRim.position.set(0, 0.02, -0.2);
  head.add(hoodRim);
  // 冰杖（右手）+ 提燈（左手）
  const staff = pivot(g, 0.55, 1.2, -0.1);
  box(staff, 0.08, 2.2, 0.08, 0x8d6e63, 0, 0, 0, 0.3);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), glow(0x80d8ff, 2));
  crystal.position.y = 1.25;
  staff.add(crystal);
  box(g, 0.18, 0.55, 0.2, CLOAK, 0.5, 1.4, 0, 0.3);
  box(g, 0.18, 0.55, 0.2, CLOAK, -0.5, 1.4, 0, 0.3);
  const lantern = pivot(g, -0.55, 0.95, -0.15);
  box(lantern, 0.22, 0.28, 0.22, 0x37474f, 0, 0, 0, 0.2);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), glow(0x80d8ff, 2.4));
  lantern.add(lamp);
  g.userData.animate = (t) => {
    crystal.rotation.y = t * 1.5;
    crystal.position.y = 1.25 + Math.sin(t * 2) * 0.05;
    lantern.rotation.z = Math.sin(t * 1.6) * 0.12;
    head.rotation.y = Math.sin(t * 0.5) * 0.25;
    body.position.y = 1.25 + Math.sin(t * 1.4) * 0.015;
  };
  g.userData.height = 2.6;
  return g;
}

export const YETI_MODELS = { Humpyeti: buildHumpyetiModel };
