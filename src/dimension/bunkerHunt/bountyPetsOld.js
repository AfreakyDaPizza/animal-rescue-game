// 💥 Gunner 嘅店 Bounty Experiments 寵物 —— 舊款（原創方塊設計，Issue #38）
// Issue #39（2026-12-14）：小朋友話呢 4 隻「don't need the cute version」→ 用返舊樣（commit c0631ed 之前嘅 rewardModels.js），
// 但保留公仔款嗰陣加嘅簽名動作／跳（用 petMoves.js 嘅 moves() 包住舊 animate，郁嘅都係舊 model 嘅轉軸）：
//   🧪 Experiment #102：大力拍冰翼飛起，噴一大口冰霧
//   💥 The Abomination：企起身（後腳）、舉鼻，再「嘭」一聲踏落地，冰晶爆光
//   🌈 Hydra Aurora：五個頭一個接一個仰天「嗷」（下巴向下張開）
//   👑 Yeti Duke：舉高權杖（水晶球爆光），另一隻手揮手
// 公仔款（bountyPets.js）留低冇用，小朋友改主意可以駁返。
// 全部面向 -z；寵物回傳 Group：userData.animate(time, moving, info)、userData.height、userData.move
// ⚠️ 唔可以 import rewardModels.js（佢 import 呢度）

import * as THREE from 'three';
import { box, pivot } from '../../modelKit.js';
import { fur as furTex, scales as scaleTex, softDot } from '../../rangerTextures.js';
import { moves, win, ramp } from '../../petMoves.js';

const PI = Math.PI;
const TAU = PI * 2;

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const glow = (color, k = 1.6, o = {}) => std(color, { emissive: color, emissiveIntensity: k, roughness: 0.3, ...o });
const iceM = (color = 0xbfe9ff, em = 0x29b6f6, k = 0.45, opacity = 0.9) => new THREE.MeshStandardMaterial({ color, emissive: em, emissiveIntensity: k, roughness: 0.08, metalness: 0.1, transparent: opacity < 1, opacity, flatShading: true });
const furM = (base, light, dark, o = {}) => std(0xffffff, { map: furTex(base, light, dark), roughness: 1, ...o });
const metalM = (color, o = {}) => std(color, { metalness: 0.75, roughness: 0.3, ...o });
function mbox(parent, w, h, d, m, x = 0, y = 0, z = 0, round = 0.2) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m;
  return mesh;
}
const crystalBody = new THREE.CylinderGeometry(0.7, 1, 1, 6);
const crystalTip = new THREE.ConeGeometry(0.7, 0.9, 6);
// 一粒冰晶（六角柱 + 尖頂），由 (x,y,z) 向 +y 生，rx/rz 斜
function crystal(parent, x, y, z, r, len, m, rx = 0, rz = 0, ry = 0) {
  const p = pivot(parent, x, y, z);
  p.rotation.set(rx, ry, rz);
  const b = new THREE.Mesh(crystalBody, m);
  b.scale.set(r, len, r);
  b.position.y = len / 2;
  b.castShadow = true;
  const t = new THREE.Mesh(crystalTip, m);
  t.scale.set(r, r * 1.6, r);
  t.position.y = len + r * 0.7;
  p.add(b, t);
  return p;
}
const coneGeo = new THREE.ConeGeometry(1, 1, 5);
function fang(parent, x, y, z, r, h, m, rx = PI, rz = 0) {
  const c = new THREE.Mesh(coneGeo, m);
  c.scale.set(r, h, r);
  c.position.set(x, y, z);
  c.rotation.set(rx, 0, rz);
  parent.add(c);
  return c;
}
// ✨ 一嚿發光粒子（加色）：place(i, t) → [x, y, z, 光度 0–1]；回傳 update(t)
function sparkles(parent, n, colors, size, place) {
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  parent.add(pts);
  const cs = colors.map((c) => new THREE.Color(c));
  return (t) => {
    for (let i = 0; i < n; i++) {
      const [x, y, z, a] = place(i, t);
      pos.set([x, y, z], i * 3);
      const c = cs[i % cs.length];
      col.set([c.r * a, c.g * a, c.b * a], i * 3);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  };
}
const hash = (i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function walkLegs(legs, t, moving, speed = 6, amp = 0.45) {
  for (const { hip, phase } of legs) hip.rotation.x = Math.sin(t * speed + phase) * amp * moving;
}
// 一嚿嚿吊落嚟嘅長毛（長毛象肚底／腳）
function fringe(parent, m, x0, x1, y, z, n, len, w = 0.2, side = 0) {
  const step = n > 1 ? Math.abs(x1 - x0) / (n - 1) : w;
  const ww = Math.max(w, step * 1.35); // 一嚿嚿重疊，似一條毛裙（唔係一排牙）
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    const h = hash(i * 1.7 + x0 * 7 + z * 3 + y);
    const l = len * (0.6 + h * 0.7);
    const tuft = pivot(parent, x0 + (x1 - x0) * u, y, z + (i % 2 ? 0.03 : -0.03));
    mbox(tuft, ww, l, ww * 0.8, m, 0, -l / 2, 0, 0.45);
    mbox(tuft, ww * 0.55, l * 0.35, ww * 0.5, m, (h - 0.5) * ww * 0.3, -l - l * 0.12, 0, 0.45); // 尖尖毛尾
    tuft.rotation.z = (hash(i * 3.1 + y) - 0.5) * 0.22 + side * 0.18;
  }
}
// 一條一節節嘅鏈（鼻、頸、尾、角）：每節 pivot 接住上一節；dir = 每節本地方向（向 -z）
function chain(parent, n, seg, build, x = 0, y = 0, z = 0) {
  const segs = [];
  let p = pivot(parent, x, y, z);
  for (let i = 0; i < n; i++) {
    build(p, i);
    segs.push(p);
    if (i < n - 1) p = pivot(p, 0, 0, -seg(i));
  }
  return segs;
}

// ============================================================================================
// 💥 #001 THE ABOMINATION：好大隻嘅冰晶長毛象 —— 白藍長毛、背上一大堆發光藍冰晶、額頭發光頭帶 + 寶石、
//    冰晶象牙、冰鼻尖、發光眼；行路踏地、鼻擺、冰晶一閃一閃、身邊冰霧升
// ============================================================================================
export function buildAbomination() {
  const S = 1.55;
  const g = new THREE.Group();
  const big = pivot(g);
  big.scale.setScalar(S);
  const root = pivot(big);
  const furA = furM(0xe3eef8, 0xffffff, 0x9fb8d6);
  const furB = furM(0xc3d6ea, 0xe8f2fb, 0x7f9bbd);
  const furC = furM(0x9db8d6, 0xcfe0f2, 0x5f7fa6);
  const ice = iceM(0xc8f0ff, 0x29b6f6, 0.5, 0.88);
  const core = glow(0x40c4ff, 2.2, { flatShading: true });
  const core2 = glow(0x7c9dff, 2.0, { flatShading: true });
  const hoof = iceM(0x9fd8ff, 0x1e88e5, 0.35, 1);
  const band = glow(0x18ffff, 2.6);
  const gem = glow(0x82b1ff, 3.0, { flatShading: true });
  const eyeM = glow(0x84ffff, 4.0);
  const tuskM = std(0xf4f1e6, { roughness: 0.35 });

  // ---- 四隻腳（粗柱 + 毛袖 + 冰蹄）----
  const legs = [];
  for (const [x, z, phase] of [[-0.64, -0.85, 0], [0.64, -0.85, PI], [-0.64, 0.95, PI], [0.64, 0.95, 0]]) {
    const hip = pivot(root, x, 1.35, z);
    mbox(hip, 0.62, 1.3, 0.62, furB, 0, -0.62, 0, 0.3);
    mbox(hip, 0.8, 0.55, 0.8, furA, 0, -0.35, 0, 0.4); // 大毛袖
    mbox(hip, 0.72, 0.24, 0.74, hoof, 0, -1.25, -0.02, 0.3);
    for (const tx of [-0.22, 0, 0.22]) mbox(hip, 0.16, 0.12, 0.08, ice, tx, -1.28, -0.38, 0.3);
    legs.push({ hip, phase });
  }
  // ---- 身：大毛身 + 膊頭駝峰 + 肚底長毛 ----
  const body = pivot(root, 0, 0, 0);
  mbox(body, 1.85, 1.6, 2.8, furA, 0, 2.15, 0.05, 0.3);
  mbox(body, 1.75, 0.8, 1.3, furA, 0, 3.0, -0.55, 0.4); // 駝峰
  mbox(body, 1.6, 0.5, 1.4, furB, 0, 2.95, 0.75, 0.4);
  mbox(body, 1.95, 0.5, 2.6, furB, 0, 1.55, 0.05, 0.35); // 肚（深啲）
  for (const s of [-1, 1]) {
    const side = pivot(body, s * 0.9, 0, 0);
    side.rotation.y = PI / 2;
    fringe(side, s > 0 ? furB : furC, -1.25, 1.3, 1.55, 0, 9, 0.85, 0.24, 0);
  }
  fringe(body, furC, -0.7, 0.7, 1.35, -1.25, 5, 0.5, 0.24);
  fringe(body, furC, -0.7, 0.7, 1.35, 1.3, 5, 0.45, 0.24);
  // 冰甲片（背脊）
  for (let i = 0; i < 5; i++) mbox(body, 1.1 - i * 0.08, 0.1, 0.42, ice, 0, 3.43 - i * 0.12, -0.95 + i * 0.5, 0.2).rotation.x = -0.12;
  // ---- 背上發光冰晶群 ----
  const crystals = [];
  const CR = [
    [0, 3.4, -0.85, 0.3, 1.5, -0.15, 0], [-0.45, 3.3, -0.6, 0.22, 1.1, -0.1, 0.45], [0.45, 3.3, -0.6, 0.24, 1.2, -0.05, -0.45],
    [0, 3.3, -0.2, 0.26, 1.25, 0.1, 0], [-0.55, 3.1, -0.05, 0.18, 0.8, 0.15, 0.7], [0.55, 3.1, -0.1, 0.19, 0.85, 0.1, -0.7],
    [-0.3, 3.2, 0.4, 0.2, 0.95, 0.25, 0.3], [0.3, 3.2, 0.45, 0.21, 1.0, 0.25, -0.3], [0, 3.15, 0.85, 0.18, 0.75, 0.4, 0],
    [-0.62, 2.9, 0.75, 0.14, 0.55, 0.3, 0.9], [0.62, 2.9, 0.7, 0.15, 0.6, 0.3, -0.9], [0, 3.05, 1.25, 0.13, 0.5, 0.6, 0],
  ];
  CR.forEach(([x, y, z, r, len, rx, rz], i) => {
    const c = crystal(body, x, y, z, r, len, i % 3 === 1 ? core2 : core, rx, rz, i * 0.4);
    crystal(c, 0, 0, 0, r * 1.35, len * 0.55, ice, 0, 0, 0.5); // 外層冰殼
    crystals.push(c);
  });
  // 腰兩邊細冰晶
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) crystal(body, s * 0.95, 2.5 + i * 0.12, -0.6 + i * 0.6, 0.1, 0.38, core, 0.2, -s * 1.25);
  // ---- 尾 ----
  const tail = pivot(body, 0, 2.6, 1.45);
  mbox(tail, 0.16, 0.6, 0.16, furB, 0, -0.3, 0.05, 0.4);
  crystal(tail, 0, -0.55, 0.05, 0.09, 0.28, core, PI, 0);
  // ---- 頭 ----
  const neck = pivot(root, 0, 2.8, -1.5);
  const head = pivot(neck, 0, 0, 0);
  mbox(head, 1.35, 1.25, 1.1, furA, 0, 0, -0.35, 0.32);
  mbox(head, 1.2, 0.55, 0.95, furA, 0, 0.62, -0.3, 0.45); // 頭頂圓頂
  mbox(head, 1.15, 0.5, 0.4, furB, 0, -0.3, -0.95, 0.3); // 口鼻位
  // 長毛鬃（由頭頂披落膊頭）
  for (let i = 0; i < 4; i++) mbox(head, 1.3 - i * 0.05, 0.45, 0.35, i % 2 ? furB : furA, 0, 0.7 - i * 0.2, 0.25 + i * 0.25, 0.45).rotation.x = -0.3;
  // 長毛「瀏海」
  // 耳（細，毛）
  for (const s of [-1, 1]) {
    const ear = pivot(head, s * 0.68, 0.15, -0.25);
    mbox(ear, 0.12, 0.55, 0.45, furB, s * 0.05, -0.1, 0, 0.35);
  }
  // 發光頭帶 + 寶石
  mbox(head, 1.42, 0.17, 1.18, band, 0, 0.5, -0.36, 0.25);
  const gemP = pivot(head, 0, 0.52, -0.99);
  const gemMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), gem);
  gemMesh.scale.y = 1.45;
  gemP.add(gemMesh);
  for (const s of [-1, 1]) mbox(head, 0.1, 0.1, 0.06, gem, s * 0.3, 0.52, -0.96, 0.3);
  // 冰眉 + 發光眼（每邊兩條斜縫）
  for (const s of [-1, 1]) {
    crystal(head, s * 0.33, 0.36, -0.92, 0.07, 0.32, ice, -1.2, -s * 1.2);
    for (let i = 0; i < 2; i++) {
      const e = mbox(head, 0.26 - i * 0.07, 0.07, 0.05, eyeM, s * (0.3 + i * 0.03), 0.25 - i * 0.1, -0.92, 0.3);
      e.rotation.z = s * 0.28;
    }
  }
  // 鼻（6 節，最後係冰）
  const trunk = chain(head, 8, (i) => 0.3 - i * 0.012, (p, i) => {
    const w = 0.44 - i * 0.032;
    if (i < 7) mbox(p, w, 0.3, w, i % 2 ? furB : furA, 0, 0, -0.13, 0.35);
    else crystal(p, 0, 0, -0.05, 0.11, 0.3, core, -PI / 2, 0);
  }, 0, -0.35, -1.1);
  trunk[0].rotation.x = -1.35;
  // 冰晶象牙（彎彎向前向上）
  const tusks = [];
  for (const s of [-1, 1]) {
    const segs = chain(head, 5, () => 0.34, (p, i) => {
      const r = 0.16 - i * 0.022;
      if (i < 3) mbox(p, r * 2, r * 2, 0.4, tuskM, 0, 0, -0.17, 0.45);
      else mbox(p, r * 2, r * 2, 0.4, ice, 0, 0, -0.17, 0.3);
      if (i === 4) crystal(p, 0, 0, -0.32, r * 0.8, 0.35, core, -PI / 2, 0);
    }, s * 0.5, -0.45, -1.0);
    segs[0].rotation.set(-0.75, s * 0.3, 0);
    for (let i = 1; i < 5; i++) segs[i].rotation.set(0.38, -s * 0.06, 0);
    tusks.push(...segs);
  }
  // ---- 冰霧（背上冰晶升上去）+ 呼氣 ----
  const mist = sparkles(root, 36, [0x84ffff, 0xb3e5fc, 0xffffff, 0x82b1ff], 0.32, (i, t) => {
    const k = (t * 0.18 + hash(i)) % 1;
    const a = hash(i + 9) * TAU;
    const r = 0.3 + hash(i + 3) * 0.8;
    return [Math.cos(a) * r, 3.4 + k * 2.4, -0.2 + Math.sin(a) * r * 1.3, Math.sin(k * PI) * 0.9];
  });
  root.position.y = 0;
  g.userData.animate = (t, moving = 0) => {
    walkLegs(legs, t, moving, 5, 0.38);
    body.position.y = Math.abs(Math.sin(t * 5)) * 0.06 * moving + Math.sin(t * 1.4) * 0.02;
    body.rotation.z = Math.sin(t * 2.5) * 0.02 * moving;
    neck.position.y = 2.8 + body.position.y;
    head.rotation.y = Math.sin(t * 0.6) * 0.16 * (1 - moving);
    head.rotation.x = Math.sin(t * 1.3) * 0.05 - 0.05;
    const stomp = Math.max(0, Math.sin(t * 0.7)) ** 8; // 間中舉起個鼻
    trunk.forEach((p, i) => (p.rotation.x = (i === 0 ? -1.35 : i > 4 ? 0.22 : 0.02) + stomp * (i === 0 ? 0.9 : 0.25) + Math.sin(t * 1.8 - i * 0.5) * 0.06));
    trunk.forEach((p, i) => i && (p.rotation.y = Math.sin(t * 1.3 - i * 0.4) * 0.06));
    tail.rotation.z = Math.sin(t * 3) * 0.3;
    core.emissiveIntensity = 2.0 + Math.sin(t * 2.2) * 0.8;
    core2.emissiveIntensity = 1.8 + Math.sin(t * 2.2 + 1.7) * 0.8;
    band.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.8;
    eyeM.emissiveIntensity = 3.5 + Math.sin(t * 4.1) * 1.2;
    gemMesh.rotation.y = t * 1.5;
    crystals.forEach((c, i) => (c.scale.y = 1 + Math.sin(t * 1.6 + i) * 0.04));
    mist(t);
  };
  g.userData.height = 4.7 * S;
  g.userData.move = 'walk';
  // 🐾 Issue #39 簽名動作：企起身（以後腳做軸）、前腳扒、舉鼻，再「嘭」踏落地，冰晶爆光
  const BACK_Z = 1.0;
  return moves(g, {
    dur: 3.6,
    fidgets: ['look', 'wiggle', 'sit', 'look', 'stretch'], // 大隻：唔轉圈唔彈
    sig: (t, k, p) => {
      const rear = p < 0 ? 0 : Math.sin(Math.min(1, p / 0.72) * PI) * k;
      const stomp = win(p, 0.66, 0.92);
      const a = rear * 0.42;
      root.rotation.x = a;
      root.position.set(0, BACK_Z * Math.sin(a), BACK_Z - BACK_Z * Math.cos(a));
      legs[0].hip.rotation.x += rear * 0.8;
      legs[1].hip.rotation.x += rear * (0.6 + Math.sin(t * 9) * 0.25);
      legs[2].hip.rotation.x -= rear * 0.35;
      legs[3].hip.rotation.x -= rear * 0.35;
      head.rotation.x += rear * 0.25;
      trunk[0].rotation.x += rear * 1.0;
      for (let i = 1; i < trunk.length; i++) trunk[i].rotation.x -= rear * 0.12;
      body.position.y -= stomp * 0.08;
      core.emissiveIntensity += stomp * 3;
      core2.emissiveIntensity += stomp * 3;
      band.emissiveIntensity += stomp * 2;
      crystals.forEach((c) => (c.scale.y += stomp * 0.18));
    },
    jump: (j) => {
      legs[0].hip.rotation.x += j * 0.6;
      legs[1].hip.rotation.x += j * 0.6;
      legs[2].hip.rotation.x -= j * 0.6;
      legs[3].hip.rotation.x -= j * 0.6;
      trunk[0].rotation.x += j * 0.5;
    },
  });
}

// ============================================================================================
// 🧪 EXPERIMENT #102：冰龍長毛象（Mythic，蛋孵）—— 藍色龍鱗長毛象身、白長毛鬃、一對半透明冰翼（會拍）、
//    龍角 + 細象牙 + 鼻、長龍尾（冰刺）、頸上一個實驗室發光頸圈 + 「102」牌、口噴冰霧
// ============================================================================================
let tagTex = null;
function labTagTexture() {
  if (tagTex || typeof document === 'undefined') return tagTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#eceff1';
  x.fillRect(0, 0, 128, 64);
  x.fillStyle = '#ffca28';
  for (let i = -2; i < 10; i++) {
    x.beginPath();
    x.moveTo(i * 16, 0);
    x.lineTo(i * 16 + 8, 0);
    x.lineTo(i * 16 - 4, 12);
    x.lineTo(i * 16 - 12, 12);
    x.fill();
  }
  x.fillStyle = '#263238';
  x.font = 'bold 40px Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('#102', 64, 40);
  tagTex = new THREE.CanvasTexture(c);
  tagTex.colorSpace = THREE.SRGBColorSpace;
  return tagTex;
}
// 一隻冰翼（骨 + 半透明膜，波浪邊）：橫住向外（s = -1 左／+1 右）、向後；回傳 pivot（rotation.z 拍）
function iceWing(parent, s, x, y, z, span, boneM, membraneM) {
  const root = pivot(parent, x, y, z);
  // 膜：喺 x-z 平面（x 向外，z 向後）
  const P = [[0, -0.1], [span * 0.45, -0.3], [span, -0.05], [span * 0.86, 0.45], [span * 0.7, 0.32], [span * 0.56, 0.85], [span * 0.4, 0.5], [span * 0.24, 0.9], [span * 0.1, 0.55], [0, 0.6]];
  const shape = new THREE.Shape();
  P.forEach(([px, pz], i) => (i ? shape.lineTo(px, pz) : shape.moveTo(px, pz)));
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(PI / 2); // (x, y) → (x, 0, y)
  if (s < 0) geo.scale(-1, 1, 1);
  const mem = new THREE.Mesh(geo, membraneM);
  root.add(mem);
  // 骨：前緣（兩節）+ 三條指骨去波浪尖
  const bone = (x0, z0, x1, z1, r) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const b = mbox(root, len, r, r, boneM, s * (x0 + x1) / 2, 0.02, (z0 + z1) / 2, 0.45);
    b.rotation.y = -Math.atan2(z1 - z0, s * (x1 - x0));
    return b;
  };
  bone(0, -0.1, span * 0.45, -0.3, 0.13);
  bone(span * 0.45, -0.3, span, -0.05, 0.1);
  for (const [px, pz] of [[span * 0.86, 0.45], [span * 0.56, 0.85], [span * 0.24, 0.9]]) bone(span * 0.45, -0.3, px, pz, 0.05);
  crystal(root, s * span, 0.02, -0.05, 0.06, 0.3, boneM, 0, -s * PI / 2); // 翼尖冰爪
  return root;
}
export function buildExperiment102() {
  const S = 1.25;
  const g = new THREE.Group();
  const big = pivot(g);
  big.scale.setScalar(S);
  const root = pivot(big);
  const hide = std(0xffffff, { map: scaleTex(0x5a8fd0, 0x8fc4ff, 0x2f5c9c, 40), roughness: 0.55 });
  const hideD = std(0xffffff, { map: scaleTex(0x3f6eb0, 0x6fa4e8, 0x23477d, 40), roughness: 0.55 });
  const mane = furM(0xeef6ff, 0xffffff, 0xa8c4e2);
  const belly = std(0xd7ecff, { roughness: 0.6 });
  const ice = iceM(0xd6f5ff, 0x4fc3f7, 0.55, 0.9);
  const glowIce = glow(0x4fc3f7, 2.2, { flatShading: true });
  const boneM = std(0xe3f2fd, { roughness: 0.4, emissive: 0x4fc3f7, emissiveIntensity: 0.25 });
  const membrane = new THREE.MeshStandardMaterial({ color: 0x80d8ff, emissive: 0x00b0ff, emissiveIntensity: 0.8, transparent: true, opacity: 0.78, side: THREE.DoubleSide, roughness: 0.2, depthWrite: false });
  const collar = metalM(0x546e7a);
  const ring = glow(0x18ffff, 2.6);
  const eyeM = glow(0x80d8ff, 3.6);
  const tuskM = std(0xfafafa, { roughness: 0.35 });
  const legs = [];
  for (const [x, z, phase] of [[-0.48, -0.6, 0], [0.48, -0.6, PI], [-0.48, 0.7, PI], [0.48, 0.7, 0]]) {
    const hip = pivot(root, x, 1.0, z);
    mbox(hip, 0.46, 1.0, 0.46, hide, 0, -0.48, 0, 0.3);
    mbox(hip, 0.56, 0.32, 0.56, mane, 0, -0.18, 0, 0.4);
    mbox(hip, 0.52, 0.16, 0.56, hideD, 0, -0.95, -0.04, 0.3);
    for (const tx of [-0.16, 0, 0.16]) fang(hip, tx, -0.95, -0.32, 0.05, 0.18, ice, -PI / 2);
    legs.push({ hip, phase });
  }
  const body = pivot(root);
  mbox(body, 1.4, 1.2, 2.1, hide, 0, 1.6, 0.05, 0.3);
  mbox(body, 1.25, 0.4, 1.9, belly, 0, 1.08, 0.05, 0.35);
  mbox(body, 1.5, 0.75, 0.95, mane, 0, 2.15, -0.55, 0.4); // 膊頭長毛
  fringe(body, mane, -0.6, 0.6, 1.85, -0.95, 5, 0.4, 0.2);
  // 背脊冰刺
  const spikes = [];
  for (let i = 0; i < 6; i++) spikes.push(crystal(body, 0, 2.15 - (i > 1 ? 0.15 : 0), -0.35 + i * 0.32, 0.09 - i * 0.006, 0.45 - i * 0.04, i % 2 ? ice : glowIce, 0.35, 0));
  // 冰翼
  const wings = [-1, 1].map((s) => iceWing(body, s, s * 0.55, 2.25, -0.25, 2.9, boneM, membrane));
  // 尾（長龍尾 + 冰刺 + 冰刀尾尖）
  const tailSegs = chain(body, 7, () => 0.34, (p, i) => {
    const w = 0.36 - i * 0.04;
    mbox(p, w, w, 0.38, i % 2 ? hideD : hide, 0, 0, 0.15, 0.35);
    if (i % 2 === 0) crystal(p, 0, w / 2, 0.1, 0.05, 0.22, ice, 0.6, 0);
    if (i === 6) for (const s of [-1, 1]) crystal(p, 0, 0, 0.3, 0.09, 0.45, glowIce, PI / 2, s * 0.6);
  }, 0, 1.6, 1.1);
  tailSegs.forEach((p, i) => i && (p.position.z = 0.34));
  tailSegs[0].rotation.x = 0.3;
  // 頭
  const neck = pivot(root, 0, 2.0, -1.05);
  const head = pivot(neck);
  mbox(head, 0.95, 0.85, 0.85, hide, 0, 0, -0.3, 0.3);
  mbox(head, 1.0, 0.35, 0.7, mane, 0, 0.45, -0.2, 0.45);
  mbox(head, 0.85, 0.3, 0.45, hideD, 0, -0.08, -0.72, 0.3); // 口鼻位
  // 龍角（向後彎）
  for (const s of [-1, 1]) {
    const h = crystal(head, s * 0.3, 0.55, -0.15, 0.09, 0.55, glowIce, 0.9, -s * 0.35);
    crystal(h, 0, 0.55, 0, 0.06, 0.35, ice, 0.5, 0);
    for (let i = 0; i < 3; i++) fang(head, s * 0.49, 0.15 - i * 0.14, -0.05 + i * 0.12, 0.05, 0.22, ice, 0, -s * 1.4);
  }
  // 眼（發光，龍眼）
  for (const s of [-1, 1]) {
    mbox(head, 0.2, 0.12, 0.05, eyeM, s * 0.25, 0.14, -0.74, 0.3).rotation.z = s * 0.22;
    mbox(head, 0.26, 0.06, 0.06, hideD, s * 0.25, 0.25, -0.75, 0.3).rotation.z = s * 0.35;
  }
  // 鼻 + 細象牙
  const trunk = chain(head, 5, () => 0.2, (p, i) => {
    const w = 0.3 - i * 0.035;
    mbox(p, w, 0.2, w, i % 2 ? hideD : hide, 0, -0.08, -0.1, 0.35);
    if (i === 4) mbox(p, w * 1.1, 0.08, w * 1.1, glowIce, 0, -0.18, -0.12, 0.3);
  }, 0, -0.2, -0.92);
  trunk[0].rotation.x = -0.95;
  for (const s of [-1, 1]) {
    const tk = chain(head, 3, () => 0.24, (p, i) => mbox(p, 0.11 - i * 0.02, 0.11 - i * 0.02, 0.28, i === 2 ? ice : tuskM, 0, 0, -0.12, 0.45), s * 0.3, -0.3, -0.75);
    tk[0].rotation.set(-0.8, s * 0.2, 0);
    tk[1].rotation.x = 0.5;
    tk[2].rotation.x = 0.5;
  }
  // 實驗室頸圈 + #102 牌
  mbox(root, 1.08, 0.2, 0.95, collar, 0, 1.92, -0.95, 0.25);
  mbox(root, 1.12, 0.07, 0.99, ring, 0, 1.92, -0.95, 0.25);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), std(0xffffff, { map: labTagTexture(), roughness: 0.4 }));
  tag.position.set(0, 1.72, -1.44);
  tag.rotation.y = PI;
  root.add(tag);
  mbox(root, 0.46, 0.25, 0.04, collar, 0, 1.72, -1.42, 0.2);
  // 冰霧呼吸（puff = 簽名動作嗰陣大大口）
  let puff = 0;
  const breath = sparkles(head, 22, [0xe1f5fe, 0x80d8ff, 0xffffff], 0.22, (i, t) => {
    const k = (t * 0.6 + hash(i)) % 1;
    const a = hash(i + 4) * TAU;
    const on = Math.max(Math.sin(t * 0.8) > 0.3 ? 1 : 0, puff);
    const far = 1 + puff * 1.4; // 簽名動作：噴遠啲、大啖啲
    return [Math.cos(a) * k * 0.25 * far, -0.35 - k * 0.3 + Math.sin(a) * k * 0.15 * far, -1.1 - k * 1.1 * far, on * Math.sin(k * PI) * 0.8];
  });
  g.userData.animate = (t, moving = 0) => {
    walkLegs(legs, t, moving, 6.5, 0.45);
    body.position.y = Math.abs(Math.sin(t * 6.5)) * 0.05 * moving + Math.sin(t * 1.5) * 0.02;
    const flap = Math.sin(t * (2.2 + moving * 3));
    wings.forEach((w, i) => {
      const s = i ? 1 : -1;
      w.rotation.z = s * (0.22 + flap * 0.4);
      w.rotation.y = s * -0.25;
    });
    tailSegs.forEach((p, i) => i && (p.rotation.y = Math.sin(t * 2.2 - i * 0.55) * 0.18));
    tailSegs.forEach((p, i) => i && (p.rotation.x = -0.07));
    head.rotation.y = Math.sin(t * 0.7) * 0.2 * (1 - moving);
    head.rotation.x = Math.sin(t * 1.2) * 0.05;
    trunk.forEach((p, i) => (p.rotation.x = (i === 0 ? -0.95 : 0.12) + Math.sin(t * 2.2 - i * 0.6) * 0.12));
    glowIce.emissiveIntensity = 1.9 + Math.sin(t * 2.6) * 0.7;
    ring.emissiveIntensity = 2.2 + Math.sin(t * 5) * 1.0;
    membrane.emissiveIntensity = 0.7 + Math.sin(t * 1.8) * 0.2;
    eyeM.emissiveIntensity = 3.2 + Math.sin(t * 3.7) * 0.8;
    breath(t);
  };
  g.userData.height = 3.0 * S;
  g.userData.move = 'walk';
  // 🐾 Issue #39 簽名動作：大力拍冰翼飛起、腳垂落嚟、舉頭噴一大口冰霧
  return moves(g, {
    sig: (t, k) => {
      root.position.y = k * (0.45 + Math.sin(t * 6) * 0.06);
      legs[0].hip.rotation.x += k * 0.4;
      legs[1].hip.rotation.x += k * 0.4;
      legs[2].hip.rotation.x -= k * 0.3;
      legs[3].hip.rotation.x -= k * 0.3;
      wings.forEach((w, i) => (w.rotation.z += (i ? 1 : -1) * k * (0.25 + Math.sin(t * 10) * 0.45)));
      head.rotation.x += k * 0.2;
      trunk[0].rotation.x += k * 0.6;
      puff = k;
      glowIce.emissiveIntensity += k;
      membrane.emissiveIntensity += k * 0.6;
    },
    jump: (j, t) => {
      legs[0].hip.rotation.x += j * 0.5;
      legs[1].hip.rotation.x += j * 0.5;
      legs[2].hip.rotation.x -= j * 0.5;
      legs[3].hip.rotation.x -= j * 0.5;
      wings.forEach((w, i) => (w.rotation.z += (i ? 1 : -1) * j * (0.2 + Math.sin(t * 12) * 0.4)));
    },
  });
}

// ============================================================================================
// 🐉 #002 HYDRA AURORA：五個頭嘅北極光九頭蛇 —— 深藍紫鱗身、背上北極光鰭、五條長頸（綠 → 青 → 藍 → 紫 → 粉紅），
//    每個頭自己郁（擺、望、間中張口）、頸有發光紋、頭頂冰晶角；身上有一條北極光簾粒子
// ============================================================================================
const AURORA = [0x1de9b6, 0x18ffff, 0x448aff, 0x9c6cff, 0xf050ff];
function hydraHead(p, color, k) {
  const skin = std(0xffffff, { map: scaleTex(color, 0xffffff, 0x1a2350, 14), roughness: 0.45, emissive: color, emissiveIntensity: 0.12 });
  const dark = std(new THREE.Color(color).multiplyScalar(0.35).getHex(), { roughness: 0.5 });
  const glowC = glow(color, 2.2, { flatShading: true });
  const eye = glow(0xffffff, 3.0);
  mbox(p, 0.5 * k, 0.42 * k, 0.6 * k, skin, 0, 0.02, -0.2 * k, 0.3);
  mbox(p, 0.36 * k, 0.22 * k, 0.5 * k, skin, 0, 0.0, -0.66 * k, 0.3); // 上顎
  mbox(p, 0.4 * k, 0.08 * k, 0.5 * k, glowC, 0, -0.12 * k, -0.6 * k, 0.3); // 口入面光
  const jaw = pivot(p, 0, -0.12 * k, -0.25 * k);
  mbox(jaw, 0.32 * k, 0.12 * k, 0.6 * k, dark, 0, -0.06 * k, -0.32 * k, 0.3);
  for (const s of [-1, 1]) {
    fang(p, s * 0.13 * k, -0.15 * k, -0.85 * k, 0.03 * k, 0.12 * k, std(0xffffff), PI);
    mbox(p, 0.1 * k, 0.07 * k, 0.04 * k, eye, s * 0.2 * k, 0.12 * k, -0.48 * k, 0.3).rotation.z = s * 0.3;
    mbox(p, 0.14 * k, 0.05 * k, 0.06 * k, dark, s * 0.19 * k, 0.19 * k, -0.47 * k, 0.3).rotation.z = s * 0.45;
    crystal(p, s * 0.16 * k, 0.18 * k, -0.05 * k, 0.06 * k, 0.4 * k, glowC, 1.0, -s * 0.35); // 角
    for (let i = 0; i < 3; i++) fang(p, s * 0.27 * k, 0.05 * k - i * 0.08 * k, 0.0 + i * 0.08 * k, 0.04 * k, 0.18 * k, glowC, 0, -s * 1.5); // 頰鰭
  }
  crystal(p, 0, 0.2 * k, 0.05 * k, 0.07 * k, 0.32 * k, glowC, 0.6, 0); // 頭冠
  return { jaw, glowC, eye, skin };
}
export function buildHydraAurora() {
  const S = 1.5;
  const g = new THREE.Group();
  const big = pivot(g);
  big.scale.setScalar(S);
  const root = pivot(big);
  const hide = std(0xffffff, { map: scaleTex(0x283593, 0x5c6bc0, 0x121858, 36), roughness: 0.5 });
  const hideD = std(0xffffff, { map: scaleTex(0x1a237e, 0x3949ab, 0x0d1240, 36), roughness: 0.5 });
  const belly = std(0xb3e5fc, { roughness: 0.5, emissive: 0x4fc3f7, emissiveIntensity: 0.1 });
  const claw = std(0xe0f7fa, { roughness: 0.3 });
  const legs = [];
  for (const [x, z, phase] of [[-0.75, -0.65, 0], [0.75, -0.65, PI], [-0.75, 0.8, PI], [0.75, 0.8, 0]]) {
    const hip = pivot(root, x, 0.85, z);
    mbox(hip, 0.5, 0.85, 0.55, hide, 0, -0.38, 0, 0.3);
    mbox(hip, 0.58, 0.2, 0.66, hideD, 0, -0.78, -0.06, 0.3);
    for (const tx of [-0.18, 0, 0.18]) fang(hip, tx, -0.8, -0.42, 0.05, 0.2, claw, -PI / 2);
    legs.push({ hip, phase });
  }
  const body = pivot(root);
  mbox(body, 1.85, 1.25, 2.4, hide, 0, 1.3, 0.1, 0.35);
  mbox(body, 1.55, 0.3, 2.1, belly, 0, 0.7, 0.1, 0.35);
  for (let i = 0; i < 5; i++) mbox(body, 1.5, 0.06, 0.3, belly, 0, 0.82, -0.75 + i * 0.4, 0.2); // 肚紋
  mbox(body, 1.7, 0.9, 0.9, hide, 0, 1.55, -0.95, 0.4); // 心口（頸生出嚟嘅位）
  // 背上北極光鰭（一排會閃嘅尖鰭，顏色由綠去粉紅）
  const finMats = AURORA.map((c) => glow(c, 1.8, { flatShading: true, transparent: true, opacity: 0.9 }));
  const fins = [];
  for (let i = 0; i < 7; i++) fins.push(crystal(body, 0, 1.9, -0.6 + i * 0.33, 0.1, 0.65 - Math.abs(i - 2) * 0.07, finMats[i % 5], 0.45, 0));
  // 尾
  const tail = chain(body, 7, () => 0.38, (p, i) => {
    const w = 0.55 - i * 0.065;
    mbox(p, w, w * 0.85, 0.44, i % 2 ? hideD : hide, 0, 0, 0.18, 0.35);
    crystal(p, 0, w * 0.4, 0.15, 0.05, 0.22, finMats[(i + 2) % 5], 0.6, 0);
    if (i === 6) for (const s of [-1, 0, 1]) crystal(p, s * 0.1, 0, 0.3, 0.08, 0.55, finMats[(s + 3) % 5], PI / 2, s * 0.6);
  }, 0, 1.25, 1.3);
  tail.forEach((p, i) => i && (p.position.z = 0.38));
  tail[0].rotation.x = 0.3;
  // 五條頸 + 頭：由心口扇形生出嚟
  const NECKS = 5;
  const necks = [];
  for (let n = 0; n < NECKS; n++) {
    const u = n / (NECKS - 1) - 0.5; // -0.5..0.5
    const color = AURORA[n];
    const neckSkin = std(0xffffff, { map: scaleTex(color, 0xffffff, 0x1a2350, 14), roughness: 0.45, emissive: color, emissiveIntensity: 0.1 });
    const stripe = glow(color, 1.8);
    const L = n === 2 ? 8 : n === 1 || n === 3 ? 7 : 6;
    const segs = chain(body, L, () => 0.3, (p, i) => {
      const w = 0.42 - i * 0.025;
      mbox(p, w, w, 0.36, neckSkin, 0, 0, -0.12, 0.4);
      mbox(p, w * 0.7, 0.04, 0.3, stripe, 0, w / 2, -0.12, 0.3); // 背紋
      mbox(p, w * 0.75, 0.04, 0.3, belly, 0, -w / 2, -0.12, 0.3);
    }, u * 1.45, 1.75 + (0.25 - Math.abs(u) * 0.4), -1.3);
    segs.forEach((p, i) => i && (p.position.z = -0.3));
    const headP = pivot(segs[segs.length - 1], 0, 0.05, -0.32);
    const k = n === 2 ? 1.45 : 1.25;
    const h = hydraHead(headP, color, k);
    necks.push({ segs, headP, ...h, u, phase: n * 1.37, L });
  }
  // 北極光簾（頭上一層會流動嘅光點；boost = 簽名動作閃晒）
  let boost = 0;
  const aur = sparkles(root, 90, AURORA, 0.34, (i, t) => {
    const band = i % 3;
    const u = hash(i) * 2 - 1;
    const x = u * 2.0;
    const z = -0.2 + (band - 1) * 0.5 + Math.sin(u * 3 + t * 0.8 + band * 2) * 0.35;
    const y = 4.3 + hash(i + 7) * 1.1 + Math.sin(u * 4 - t * 1.4 + band) * 0.12;
    return [x, y, z, (0.25 + 0.6 * Math.max(0, Math.sin(t * (0.6 + hash(i + 2)) + u * 4 + band * 1.7))) * (1 - hash(i + 7) * 0.6) * (1 + boost)];
  });
  g.userData.animate = (t, moving = 0) => {
    walkLegs(legs, t, moving, 5.5, 0.4);
    body.position.y = Math.abs(Math.sin(t * 5.5)) * 0.05 * moving + Math.sin(t * 1.2) * 0.025;
    for (const N of necks) {
      const raise = 0.55 - Math.abs(N.u) * 0.25; // 頸向上
      N.segs.forEach((p, i) => {
        const w = Math.sin(t * 1.1 + N.phase - i * 0.45);
        p.rotation.x = (i === 0 ? raise + 0.35 : 0.1 - (i > N.L - 3 ? 0.3 : 0)) + w * 0.06;
        p.rotation.y = (i === 0 ? -N.u * 1.3 : 0) + Math.sin(t * 0.9 + N.phase * 1.3 - i * 0.5) * 0.09;
      });
      N.headP.rotation.x = -0.35 + Math.sin(t * 1.3 + N.phase) * 0.12;
      N.headP.rotation.y = Math.sin(t * 0.7 + N.phase * 2) * 0.35;
      const roar = Math.max(0, Math.sin(t * 0.55 + N.phase * 1.9)) ** 10;
      N.jaw.rotation.x = -0.08 - Math.abs(Math.sin(t * 1.6 + N.phase)) * 0.08 - roar * 0.6;
      N.glowC.emissiveIntensity = 1.8 + Math.sin(t * 2.4 + N.phase) * 0.7 + roar * 2;
      N.eye.emissiveIntensity = 2.6 + roar * 3;
    }
    tail.forEach((p, i) => i && (p.rotation.y = Math.sin(t * 2 - i * 0.6) * 0.16));
    finMats.forEach((m, i) => (m.emissiveIntensity = 1.4 + Math.sin(t * 2 + i * 1.2) * 0.7));
    aur(t);
  };
  g.userData.height = 4.6 * S;
  g.userData.move = 'walk';
  // 🐾 Issue #39 簽名動作：五個頭一個接一個仰天「嗷」（下巴向下張大），北極光閃晒
  return moves(g, {
    dur: 3.6,
    fidgets: ['look', 'wiggle', 'sit', 'look', 'stretch'],
    sig: (t, k, p) => {
      necks.forEach((N, n) => {
        const w0 = 0.1 + n * 0.13;
        const roar = p < 0 ? 0 : Math.sin(Math.min(1, Math.max(0, (p - w0) / 0.3)) * PI);
        N.segs[0].rotation.x += roar * 0.2;
        N.headP.rotation.x += roar * 0.75;
        N.headP.rotation.y *= 1 - roar;
        N.jaw.rotation.x -= roar * 0.55;
        N.glowC.emissiveIntensity += roar * 2;
        N.eye.emissiveIntensity += roar * 3;
      });
      boost = k * 1.5;
    },
    jump: (j) => {
      legs[0].hip.rotation.x += j * 0.6;
      legs[1].hip.rotation.x += j * 0.6;
      legs[2].hip.rotation.x -= j * 0.6;
      legs[3].hip.rotation.x -= j * 0.6;
      necks.forEach((N) => (N.segs[0].rotation.x -= j * 0.2));
    },
  });
}

// ============================================================================================
// 👑 #003 YETI DUKE：有角嘅皇族雪人 —— 白藍長毛、一對大彎羊角（冰藍、角尖發光）、冰晶皇冠、
//    白毛（貂皮）領 + 深藍皇袍披風（入面係北極光）、金肩帶 + 發光勳章、右手冰晶權杖、發光藍眼
// ============================================================================================
let auroraTex = null;
function auroraLining() {
  if (auroraTex || typeof document === 'undefined') return auroraTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#0d1b4a');
  gr.addColorStop(0.35, '#1de9b6');
  gr.addColorStop(0.6, '#448aff');
  gr.addColorStop(0.85, '#b388ff');
  gr.addColorStop(1, '#0d1b4a');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 128);
  x.globalAlpha = 0.5;
  for (let i = 0; i < 40; i++) {
    x.fillStyle = '#ffffff';
    x.fillRect(hash(i) * 64, hash(i + 50) * 128, 1.5, 1.5);
  }
  auroraTex = new THREE.CanvasTexture(c);
  auroraTex.colorSpace = THREE.SRGBColorSpace;
  return auroraTex;
}
export function buildYetiDuke() {
  const S = 1.45;
  const g = new THREE.Group();
  const big = pivot(g);
  big.scale.setScalar(S);
  const root = pivot(big);
  const furA = furM(0xeaf3fb, 0xffffff, 0xa7c0dc);
  const furB = furM(0xc9dbee, 0xeef5fc, 0x86a2c4);
  const skin = std(0x7fa7d9, { roughness: 0.55 });
  const skinD = std(0x4a6ea8, { roughness: 0.6 });
  const hornM = iceM(0xd9f2ff, 0x4fc3f7, 0.35, 1);
  const hornTip = glow(0x40c4ff, 2.6, { flatShading: true });
  const eyeM = glow(0x84ffff, 4.0);
  const gold = metalM(0xffc93c, { emissive: 0x6b4a00, emissiveIntensity: 0.4 });
  const velvet = std(0x1a237e, { roughness: 0.85 });
  const velvetD = std(0x0d1452, { roughness: 0.9 });
  const lining = std(0xffffff, { map: auroraLining(), emissive: 0xffffff, emissiveMap: auroraLining(), emissiveIntensity: 0.9, roughness: 0.6, side: THREE.DoubleSide });
  const ermine = std(0xfafafa, { roughness: 0.95 });
  const ermSpot = std(0x212121);
  const gem = glow(0x2979ff, 2.6, { flatShading: true });
  const orbM = glow(0x84ffff, 3.0, { flatShading: true, transparent: true, opacity: 0.95 });
  // ---- 腳 ----
  const legs = [];
  for (const [x, phase] of [[-0.42, 0], [0.42, PI]]) {
    const hip = pivot(root, x, 1.05, 0.05);
    mbox(hip, 0.62, 1.0, 0.66, furB, 0, -0.45, 0, 0.35);
    mbox(hip, 0.72, 0.4, 0.74, furA, 0, -0.2, 0, 0.4);
    mbox(hip, 0.66, 0.16, 0.86, skinD, 0, -0.98, -0.1, 0.3); // 大腳板
    for (const tx of [-0.2, 0, 0.2]) fang(hip, tx, -0.98, -0.56, 0.05, 0.16, hornM, -PI / 2);
    legs.push({ hip, phase });
  }
  // ---- 身 ----
  const torso = pivot(root, 0, 0, 0);
  mbox(torso, 1.65, 1.45, 1.15, furA, 0, 1.78, 0, 0.35);
  mbox(torso, 1.0, 0.95, 0.1, furB, 0, 1.68, -0.56, 0.3); // 心口淺色毛
  fringe(torso, furA, -0.6, 0.6, 1.12, -0.45, 4, 0.28, 0.22);
  fringe(torso, furA, -0.6, 0.6, 1.12, 0.45, 4, 0.28, 0.22);
  // 金肩帶（斜）+ 勳章
  const sash = mbox(torso, 0.28, 1.75, 0.06, velvet, 0, 1.78, -0.6, 0.2);
  sash.rotation.z = 0.62;
  for (const s of [-1, 1]) {
    const e = mbox(torso, 0.05, 1.75, 0.07, gold, 0, 1.78, -0.61, 0.2);
    e.rotation.z = 0.62;
    e.position.x = s * 0.15 * Math.cos(0.62);
    e.position.y = 1.78 + s * 0.15 * Math.sin(0.62);
  }
  const medal = pivot(torso, -0.08, 1.78, -0.66);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), gold);
  star.scale.set(1, 1, 0.35);
  medal.add(star);
  const medalGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), gem);
  medalGem.position.z = -0.04;
  medal.add(medalGem);
  // 貂皮領（白 + 黑點）
  mbox(torso, 1.85, 0.32, 1.32, ermine, 0, 2.48, 0.02, 0.45);
  for (let i = 0; i < 9; i++) mbox(torso, 0.06, 0.1, 0.04, ermSpot, -0.8 + i * 0.2, 2.42 + (i % 2) * 0.08, -0.67, 0.3);
  // 皇袍披風（外深藍、入面北極光；會擺）
  const cape = pivot(torso, 0, 2.45, 0.6);
  mbox(cape, 1.7, 2.1, 0.08, velvet, 0, -1.05, 0.04, 0.15);
  const lin = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), lining);
  lin.position.set(0, -1.05, -0.005);
  lin.rotation.y = PI;
  cape.add(lin);
  mbox(cape, 1.76, 0.16, 0.14, ermine, 0, -2.1, 0.04, 0.4); // 底邊貂皮
  for (let i = 0; i < 6; i++) mbox(cape, 0.06, 0.09, 0.04, ermSpot, -0.7 + i * 0.28, -2.1, 0.12, 0.3);
  for (const s of [-1, 1]) mbox(cape, 0.08, 2.05, 0.1, gold, s * 0.85, -1.05, 0.05, 0.2);
  // ---- 手（長，雪人手）----
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = pivot(torso, s * 1.0, 2.3, 0);
    mbox(sh, 0.62, 0.55, 0.66, furA, 0, -0.1, 0, 0.45); // 毛膊頭
    mbox(sh, 0.48, 1.35, 0.52, furB, 0, -0.75, 0, 0.35);
    fringe(sh, furA, -0.15, 0.15, -0.9, 0.27, 2, 0.3, 0.16);
    mbox(sh, 0.5, 0.18, 0.54, gold, 0, -1.25, 0, 0.3); // 金手鐲
    mbox(sh, 0.5, 0.4, 0.5, skinD, 0, -1.55, -0.02, 0.35); // 手掌
    for (const tz of [-0.17, 0, 0.17]) fang(sh, s * 0.05, -1.78, tz - 0.08, 0.04, 0.14, hornM, PI);
    arms.push(sh);
  }
  // 右手權杖：金桿 + 冰晶球 + 細冰晶冠
  const scep = pivot(arms[1], 0, -1.55, -0.12);
  scep.rotation.x = -0.35;
  mbox(scep, 0.09, 1.9, 0.09, gold, 0, 0.35, 0, 0.4);
  mbox(scep, 0.18, 0.1, 0.18, gold, 0, 1.25, 0, 0.3);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), orbM);
  orb.position.y = 1.5;
  scep.add(orb);
  for (let i = 0; i < 4; i++) crystal(scep, Math.cos(i * PI / 2) * 0.14, 1.33, Math.sin(i * PI / 2) * 0.14, 0.04, 0.2, hornM, Math.sin(i * PI / 2) * 0.5, -Math.cos(i * PI / 2) * 0.5);
  // ---- 頭 ----
  const neck = pivot(torso, 0, 2.62, -0.05);
  const head = pivot(neck);
  mbox(head, 1.15, 1.02, 0.98, furA, 0, 0.45, 0, 0.35);
  mbox(head, 0.72, 0.6, 0.12, skin, 0, 0.33, -0.44, 0.3); // 面
  mbox(head, 0.95, 0.2, 0.3, furA, 0, 0.72, -0.4, 0.4); // 粗眉毛
  for (const s of [-1, 1]) {
    mbox(head, 0.18, 0.09, 0.04, eyeM, s * 0.17, 0.48, -0.51, 0.3).rotation.z = s * -0.18;
    fang(head, s * 0.1, 0.15, -0.5, 0.035, 0.1, std(0xffffff), 0); // 細獠牙（向上）
  }
  mbox(head, 0.36, 0.08, 0.04, skinD, 0, 0.2, -0.51, 0.3); // 口
  mbox(head, 0.2, 0.12, 0.1, skinD, 0, 0.36, -0.53, 0.35); // 鼻
  // 頰毛
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) mbox(head, 0.14, 0.3, 0.2, furA, s * (0.55 + i * 0.03), 0.2 - i * 0.12, -0.15 + i * 0.1, 0.4).rotation.z = s * 0.35;
  // 大彎羊角（每邊 7 節：向後 → 向下 → 向前捲）
  const hornSegs = [];
  for (const s of [-1, 1]) {
    const segs = chain(head, 8, () => 0.2, (p, i) => {
      const w = 0.28 - i * 0.025;
      mbox(p, w, w, 0.26, i >= 6 ? hornTip : hornM, 0, 0, -0.1, 0.35);
      if (i < 6 && i % 2 === 0) mbox(p, w * 1.08, 0.04, w * 1.08, std(0xa9d8f5, { roughness: 0.4 }), 0, 0, -0.02, 0.3); // 角紋
    }, s * 0.52, 0.82, 0.05);
    segs[0].rotation.set(PI / 2 + 0.15, s * 1.05, 0, 'YXZ');
    for (let i = 1; i < 8; i++) segs[i].rotation.set(0.52, 0, s * 0.06);
    hornSegs.push(...segs);
  }
  // 冰晶皇冠
  const crownP = pivot(head, 0, 0.92, 0);
  mbox(crownP, 0.74, 0.14, 0.66, gold, 0, 0, 0, 0.25);
  const crownGems = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + PI / 2;
    crystal(crownP, Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.27 - 0.02, 0.07, i === 0 ? 0.42 : 0.26, hornM, Math.sin(a) * -0.15, Math.cos(a) * 0.15);
    const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), gem);
    gm.position.set(Math.cos(a) * 0.37, 0.0, Math.sin(a) * 0.34);
    crownP.add(gm);
    crownGems.push(gm);
  }
  // 權杖光點（圍住個冰晶球轉）
  const orbit = sparkles(root, 26, [0x84ffff, 0xffffff, 0x82b1ff, 0x64ffda], 0.22, (i, t) => {
    orb.updateWorldMatrix(true, false);
    const a = hash(i) * TAU + t * (1 + hash(i + 1));
    const r = 0.35 + hash(i + 2) * 0.35;
    const p = _v.set(Math.cos(a) * r, Math.sin(t * 2 + i) * 0.3, Math.sin(a) * r).applyMatrix4(orb.matrixWorld);
    big.worldToLocal(p);
    return [p.x, p.y, p.z, 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i))];
  });
  g.userData.animate = (t, moving = 0) => {
    walkLegs(legs, t, moving, 6, 0.55);
    torso.position.y = Math.abs(Math.sin(t * 6)) * 0.06 * moving + Math.sin(t * 1.6) * 0.025;
    torso.rotation.y = Math.sin(t * 6) * 0.06 * moving;
    arms[0].rotation.x = -Math.sin(t * 6) * 0.5 * moving + Math.sin(t * 1.6) * 0.05;
    arms[1].rotation.x = Math.sin(t * 6) * 0.25 * moving - 0.1;
    arms[0].rotation.z = -0.12;
    arms[1].rotation.z = 0.12;
    cape.rotation.x = 0.12 + Math.sin(t * 2.1) * 0.04 + moving * 0.3;
    head.rotation.y = Math.sin(t * 0.55) * 0.25 * (1 - moving);
    head.rotation.x = Math.sin(t * 1.6) * 0.04;
    eyeM.emissiveIntensity = 3.4 + Math.sin(t * 3.3) * 1.0;
    hornTip.emissiveIntensity = 2.2 + Math.sin(t * 2.4) * 0.8;
    orbM.emissiveIntensity = 2.6 + Math.sin(t * 3) * 1.0;
    orb.rotation.set(t * 0.8, t * 1.3, 0);
    medal.rotation.y = Math.sin(t * 1.4) * 0.3;
    crownGems.forEach((m, i) => (m.rotation.y = t * 2 + i));
    gem.emissiveIntensity = 2.2 + Math.sin(t * 4) * 0.8;
    orbit(t);
  };
  g.userData.height = 3.75 * S;
  g.userData.move = 'walk';
  // 🐾 Issue #39 簽名動作：舉高權杖（水晶球爆光、轉快），另一隻手揮手打招呼；胖胖雪人公爵左右搖住行
  return moves(g, {
    gait: 'waddle',
    sig: (t, k, p) => {
      const wave = k * ramp(p, 0.2, 0.3);
      arms[0].rotation.x += wave * 2.5;
      arms[0].rotation.z -= wave * (0.3 + Math.sin(t * 10) * 0.35);
      arms[1].rotation.x += k * 2.6;
      arms[1].rotation.z += k * 0.15;
      scep.rotation.x = -0.35 - k * 2.5; // 隻手舉起都係權杖頭向上
      head.rotation.x += k * 0.15;
      head.rotation.y *= 1 - k;
      orbM.emissiveIntensity += k * 3;
      orb.rotation.y += Math.sin(t * 6) * k * 2;
    },
    jump: (j) => {
      legs[0].hip.rotation.x += j * 0.7;
      legs[1].hip.rotation.x -= j * 0.4;
      arms[0].rotation.x += j * 1.2;
      cape.rotation.x += j * 0.4;
    },
  });
}
const _v = new THREE.Vector3();
