// 💥 Krampus' Dimension 第 3 部分：🔫 Gunner 嘅店嘅獎品模型（小朋友 Issue #38）
// 數值／價錢喺 src/data/gunnerShop.js；呢度淨係「樣」：
//   🐾 寵物（BOUNTY_MODELS）：🧪 Experiment #102（冰龍長毛象，Mythic，蛋孵）、💥 #001 The Abomination（冰晶長毛象）、
//      #002 Hydra Aurora（五頭北極光九頭蛇）、#003 Yeti Duke（有角嘅雪人公爵）—— 參考小朋友張圖嘅原創方塊設計
//   🥚 buildExperiment102Egg()：實驗室冰蛋艙（寶箱流程用：{ g, lid, glowMat, innerGlow }）
//   🧑 RANGER_OUTFITS（Bounty Ranger、Core Bot Ranger）：rangerOutfits.js 用佢自己嘅 kit 砌（registerBountyOutfits）
//   🦹 setBossBounty／animateBounty：Boss 變通緝犯（黑帽、頸巾、頭頂 WANTED 海報）
//   🎨 GUNNER_PLOT_SKINS：Bounty／Core／Yeti 地塊皮膚（plotSkins.js 加入）
//   💎 GUNNER_GEAR_ART：Wanted Shard、Plasma Hammer、Icey Heart、Multi Core／Chips、#102 蛋 嘅圖示 + 手上 3D（gearArt.js 加入）
//   📜 buildWantedAura(e, kit)：📜 WANTED 變異特效（fireAura.js BUILD.wanted 叫）
//   🔨 createPlasmaFling(scene)：Plasma Hammer 打飛動物嘅拋物線動畫（main.js 之後接）
// 全部面向 -z；寵物回傳 Group：userData.animate(time, moving)、userData.height、userData.move
// 發光用 emissive（唔加燈），Bloom 會令佢哋閃。
//
// ⚠️ 唔可以 import fireAura.js／gearArt.js／rangerOutfits.js／plotSkins.js／cowboyBossSkin.js（佢哋 import 呢度 → 循環）

import * as THREE from 'three';
import { box, pivot } from '../../modelKit.js';
import { short } from '../../format.js';
import { fur as furTex, scales as scaleTex, circuit as circuitTex, softDot } from '../../rangerTextures.js';
import { B, GX, GZ, M, PI as KPI, PILLAR_X, R as PLOT_R, RB, archRing, blob, circle, gatePillars, glowM, greeters, inDisc, postsAt, put, railsBetween, ringPoints, rnd, star as starPath } from '../../plotSkinKit.js';

const PI = Math.PI;
const TAU = PI * 2;

// ============================================================================================
// 🧰 共用
// ============================================================================================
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
function buildAbomination() {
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
  return g;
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
function buildExperiment102() {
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
  // 冰霧呼吸
  const breath = sparkles(head, 22, [0xe1f5fe, 0x80d8ff, 0xffffff], 0.22, (i, t) => {
    const k = (t * 0.6 + hash(i)) % 1;
    const a = hash(i + 4) * TAU;
    const on = Math.sin(t * 0.8) > 0.3 ? 1 : 0;
    return [Math.cos(a) * k * 0.25, -0.35 - k * 0.3 + Math.sin(a) * k * 0.15, -1.1 - k * 1.1, on * Math.sin(k * PI) * 0.8];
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
  return g;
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
function buildHydraAurora() {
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
  // 北極光簾（頭上一層會流動嘅光點）
  const aur = sparkles(root, 90, AURORA, 0.34, (i, t) => {
    const band = i % 3;
    const u = hash(i) * 2 - 1;
    const x = u * 2.0;
    const z = -0.2 + (band - 1) * 0.5 + Math.sin(u * 3 + t * 0.8 + band * 2) * 0.35;
    const y = 4.3 + hash(i + 7) * 1.1 + Math.sin(u * 4 - t * 1.4 + band) * 0.12;
    return [x, y, z, (0.25 + 0.6 * Math.max(0, Math.sin(t * (0.6 + hash(i + 2)) + u * 4 + band * 1.7))) * (1 - hash(i + 7) * 0.6)];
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
  return g;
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
function buildYetiDuke() {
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
  return g;
}
const _v = new THREE.Vector3();

// animalModels.js 用（名 → 整模型）
export const BOUNTY_MODELS = {
  'Experiment #102': buildExperiment102,
  'The Abomination': buildAbomination,
  'Hydra Aurora': buildHydraAurora,
  'Yeti Duke': buildYetiDuke,
};

// ============================================================================================
// 🖼️ Canvas 小工具（WANTED 海報、#102 牌、圖示）
// ============================================================================================
const canTex = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
const mkCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
// 📜 WANTED 海報（舊紙 + 釘 + 頭像剪影 + 賞金）。face：'boss'（有角 + 面巾）／'yeti'／'krampus'／'robot'；name = 下面嗰行字
export function drawWantedPoster(ctx, w, h, { face = 'boss', name = 'BOSS', reward = 'REWARD: 1 BOUNTY' } = {}) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#f3dfb0');
  g.addColorStop(0.5, '#e8cc8f');
  g.addColorStop(1, '#d4ad6a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = `rgba(120,80,30,${0.05 + hash(i) * 0.08})`;
    ctx.beginPath();
    ctx.arc(hash(i + 1) * w, hash(i + 2) * h, 2 + hash(i + 3) * w * 0.06, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,50,15,0.55)';
  ctx.lineWidth = w * 0.035;
  ctx.strokeRect(w * 0.02, h * 0.015, w * 0.96, h * 0.97);
  ctx.fillStyle = '#3e2410';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(w * 0.2)}px Georgia, "Times New Roman", serif`;
  ctx.fillText('WANTED', w / 2, h * 0.12);
  const fx = w * 0.18;
  const fy = h * 0.21;
  const fw = w * 0.64;
  const fh = h * 0.46;
  ctx.fillStyle = 'rgba(80,45,15,0.18)';
  ctx.fillRect(fx, fy, fw, fh);
  ctx.strokeStyle = '#3e2410';
  ctx.lineWidth = w * 0.015;
  ctx.strokeRect(fx, fy, fw, fh);
  ctx.save();
  ctx.beginPath();
  ctx.rect(fx, fy, fw, fh);
  ctx.clip();
  ctx.translate(w / 2, fy + fh * 0.58);
  ctx.fillStyle = '#3e2410';
  const r = fw * 0.24;
  ctx.fillRect(-r * 1.7, r * 0.9, r * 3.4, r * 1.2); // 膊頭
  if (face === 'robot') {
    ctx.fillRect(-r, -r, r * 2, r * 1.9);
    ctx.fillStyle = '#f3dfb0';
    ctx.fillRect(-r * 0.7, -r * 0.45, r * 1.4, r * 0.32);
    ctx.fillStyle = '#3e2410';
    ctx.fillRect(-r * 0.06, -r * 1.6, r * 0.12, r * 0.6);
    ctx.beginPath();
    ctx.arc(0, -r * 1.65, r * 0.18, 0, TAU);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 1.1, 0, 0, TAU);
    ctx.fill();
    if (face === 'boss' || face === 'krampus') {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.45, -r * 0.8);
        ctx.quadraticCurveTo(s * r * 1.4, -r * 1.2, s * r * 1.05, -r * 1.75);
        ctx.lineTo(s * r * 0.85, -r * 1.15);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (face === 'yeti') {
      for (let i = 0; i < 9; i++) {
        const a = PI + (i / 8) * PI;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.05, r * 0.28, 0, TAU);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#f3dfb0';
    for (const s of [-1, 1]) ctx.fillRect(s * r * 0.45 - r * 0.17, -r * 0.25, r * 0.34, r * 0.18);
    if (face === 'boss') {
      ctx.fillStyle = '#8e1b10';
      ctx.beginPath();
      ctx.moveTo(-r * 1.02, r * 0.1);
      ctx.lineTo(r * 1.02, r * 0.1);
      ctx.lineTo(0, r * 0.95);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#3e2410';
  let fs = Math.round(w * 0.1);
  ctx.font = `800 ${fs}px Georgia, "Times New Roman", serif`;
  const nm = name.toUpperCase().slice(0, 22);
  while (fs > 8 && ctx.measureText(nm).width > w * 0.9) ctx.font = `800 ${--fs}px Georgia, "Times New Roman", serif`;
  ctx.fillText(nm, w / 2, h * 0.75);
  ctx.fillStyle = '#7a1c0c';
  fs = Math.round(w * 0.075);
  ctx.font = `800 ${fs}px Georgia, "Times New Roman", serif`;
  while (fs > 8 && ctx.measureText(reward).width > w * 0.9) ctx.font = `800 ${--fs}px Georgia, "Times New Roman", serif`;
  ctx.fillText(reward, w / 2, h * 0.86);
  ctx.fillStyle = '#5d4037';
  for (const [px, py] of [[0.08, 0.04], [0.92, 0.04], [0.5, 0.965]]) {
    ctx.beginPath();
    ctx.arc(w * px, h * py, w * 0.022, 0, TAU);
    ctx.fill();
  }
}
const posterCache = new Map();
export function posterTex(face = 'boss', name = 'BOSS', reward = 'REWARD: 1 BOUNTY') {
  const key = `${face}|${name}|${reward}`;
  if (posterCache.has(key)) return posterCache.get(key);
  if (typeof document === 'undefined') return null;
  const c = mkCanvas(160, 220);
  drawWantedPoster(c.getContext('2d'), 160, 220, { face, name, reward });
  const t = canTex(c);
  posterCache.set(key, t);
  return t;
}

// ============================================================================================
// 🥚 EXPERIMENT #102 EGG：實驗室冰蛋艙 —— 六角金屬底座（黃黑警告帶、#102 牌、喉管）+ 玻璃管 + 入面一隻
//    結晶冰蛋（發光裂紋、冰晶）+ 頂蓋（會開：寶箱流程用 lid）+ 發光圈
// 回傳 { g, lid, base, glowMat, innerGlow }（同 src/chests.js 嘅寶箱一樣），g.userData.animate(t)
// ============================================================================================
let hazardTex = null;
function hazardStripes() {
  if (hazardTex || typeof document === 'undefined') return hazardTex;
  const c = mkCanvas(128, 16);
  const x = c.getContext('2d');
  x.fillStyle = '#212121';
  x.fillRect(0, 0, 128, 16);
  x.fillStyle = '#ffca28';
  for (let i = -2; i < 12; i++) {
    x.beginPath();
    x.moveTo(i * 16, 16);
    x.lineTo(i * 16 + 8, 16);
    x.lineTo(i * 16 + 16, 0);
    x.lineTo(i * 16 + 8, 0);
    x.fill();
  }
  hazardTex = canTex(c);
  hazardTex.wrapS = THREE.RepeatWrapping;
  hazardTex.repeat.set(3, 1);
  return hazardTex;
}
export function buildExperiment102Egg() {
  const g = new THREE.Group();
  const steel = metalM(0xa7b6bf, { roughness: 0.4, metalness: 0.45 });
  const steelD = metalM(0x546e7a, { roughness: 0.5, metalness: 0.45 });
  const hazard = std(0xffffff, { map: hazardStripes(), roughness: 0.6 });
  const glowMat = glow(0x18ffff, 2.0);
  const glass = new THREE.MeshStandardMaterial({ color: 0xc8f0ff, emissive: 0x29b6f6, emissiveIntensity: 0.25, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const shell = std(0xe9f6ff, { roughness: 0.25, emissive: 0x4fc3f7, emissiveIntensity: 0.25, flatShading: true });
  const crack = glow(0x40c4ff, 2.6);
  const ice = iceM(0xd6f5ff, 0x4fc3f7, 0.5, 0.92);
  const base = pivot(g, 0, 0, 0);
  const cyl = (parent, r1, r2, h, m, y, seg = 6) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m);
    mesh.position.y = y;
    mesh.rotation.y = PI / 6;
    parent.add(mesh);
    return mesh;
  };
  cyl(base, 0.6, 0.66, 0.12, steelD, 0.06);
  cyl(base, 0.55, 0.6, 0.24, steel, 0.24);
  const band = cyl(base, 0.585, 0.585, 0.09, hazard, 0.24, 6);
  band.geometry = new THREE.CylinderGeometry(0.585, 0.585, 0.09, 6, 1, true);
  cyl(base, 0.5, 0.5, 0.05, glowMat, 0.38, 24);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.8, 24, 1, true), glass);
  tube.position.y = 0.8;
  base.add(tube);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + PI / 2;
    mbox(base, 0.06, 0.82, 0.06, steel, Math.cos(a) * 0.44, 0.8, Math.sin(a) * 0.44, 0.3);
  }
  // 冰蛋（浮下浮下、慢慢轉）
  const eggP = pivot(base, 0, 0.8, 0);
  const egg = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), shell);
  egg.scale.set(1, 1.32, 1);
  eggP.add(egg);
  const zig = [[0.0, 0.3, -0.2], [0.07, 0.16, -0.245], [-0.04, 0.03, -0.255], [0.05, -0.1, -0.245], [-0.02, -0.24, -0.18]];
  for (let i = 0; i < zig.length - 1; i++) {
    const [x0, y0, z0] = zig[i];
    const [x1, y1, z1] = zig[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const c = mbox(eggP, 0.035, len + 0.02, 0.03, crack, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0.3);
    c.rotation.z = -Math.atan2(x1 - x0, y1 - y0);
  }
  for (const [x, y, z, r] of [[0.16, 0.12, 0.17, 0.05], [-0.19, -0.05, 0.12, 0.045], [0.21, -0.12, -0.1, 0.04], [-0.12, 0.25, 0.1, 0.035]]) {
    const o = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), crack);
    o.position.set(x, y, z);
    eggP.add(o);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    crystal(base, Math.cos(a) * 0.24, 0.4, Math.sin(a) * 0.24, 0.05, 0.12 + hash(i) * 0.12, ice, Math.sin(a) * 0.5, -Math.cos(a) * 0.5);
  }
  const innerGlow = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), new THREE.MeshBasicMaterial({ color: 0x84ffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  innerGlow.position.y = 0.8;
  base.add(innerGlow);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), std(0xffffff, { map: labTagTexture(), roughness: 0.4 }));
  tag.position.set(0, 0.24, -0.525);
  tag.rotation.y = PI;
  base.add(tag);
  // 兩邊喉管
  for (const s of [-1, 1]) {
    mbox(base, 0.08, 0.7, 0.08, steelD, s * 0.62, 0.62, 0.15, 0.4);
    mbox(base, 0.16, 0.08, 0.08, steelD, s * 0.56, 0.95, 0.15, 0.4);
    mbox(base, 0.14, 0.1, 0.12, glowMat, s * 0.62, 0.45, 0.15, 0.3);
  }
  // 頂蓋（後面做鉸）
  const lid = pivot(g, 0, 1.2, 0.45);
  const lidBody = pivot(lid, 0, 0, -0.45);
  cyl(lidBody, 0.5, 0.5, 0.05, glowMat, 0.0, 24);
  cyl(lidBody, 0.56, 0.6, 0.16, steel, 0.1);
  cyl(lidBody, 0.4, 0.52, 0.1, steelD, 0.23);
  const lband = cyl(lidBody, 0.605, 0.605, 0.06, hazard, 0.1);
  lband.geometry = new THREE.CylinderGeometry(0.605, 0.605, 0.06, 6, 1, true);
  mbox(lidBody, 0.05, 0.22, 0.05, steelD, 0.2, 0.38, 0.1, 0.3);
  const bulbM = glow(0xff5252, 2.2);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bulbM);
  bulb.position.set(0.2, 0.52, 0.1);
  lidBody.add(bulb);
  for (let i = 0; i < 4; i++) mbox(lidBody, 0.26, 0.03, 0.05, steelD, -0.05, 0.29, -0.16 + i * 0.09, 0.3);
  g.userData.animate = (t) => {
    eggP.position.y = 0.8 + Math.sin(t * 1.8) * 0.03;
    eggP.rotation.y = t * 0.6;
    eggP.rotation.z = Math.sin(t * 1.1) * 0.1;
    crack.emissiveIntensity = 2.0 + Math.sin(t * 3) * 0.9;
    bulbM.emissiveIntensity = Math.sin(t * 5) > 0 ? 2.6 : 0.4;
  };
  g.userData.animate(0);
  g.userData.height = 1.5;
  return { g, lid, base, glowMat, innerGlow };
}
// 🧪 #102 蛋：寶箱流程（src/chests.js CHEST_TYPES.experiment102Egg）開出嚟嘅嘢
export const rollExperiment102Egg = () => ({ name: 'Experiment #102', rarity: 'Mythic' });
// ============================================================================================
// 🔨 PLASMA HAMMER（手上 3D）：深色金屬柄（纏住握把）+ 大鎚頭，中間一粒會跳嘅紫／青色等離子核心、
//    兩邊電圈、鎚面發光、細電火花
// ============================================================================================
export function buildPlasmaHammerModel() {
  const g = new THREE.Group();
  const spin = pivot(g);
  const dark = metalM(0x37474f, { metalness: 0.5, roughness: 0.45 });
  const steel = metalM(0xb0bec5, { metalness: 0.5, roughness: 0.35 });
  const grip = std(0x4e342e, { roughness: 0.9 });
  const plasma = glow(0xb388ff, 2.6, { flatShading: true });
  const plasma2 = glow(0x18ffff, 2.4);
  // 柄（直，喺 y 軸，握把喺下面）
  mbox(spin, 0.07, 0.9, 0.07, dark, 0, -0.15, 0, 0.4);
  for (let i = 0; i < 5; i++) mbox(spin, 0.09, 0.05, 0.09, grip, 0, -0.5 + i * 0.08, 0, 0.4);
  mbox(spin, 0.11, 0.07, 0.11, steel, 0, -0.62, 0, 0.4);
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), plasma2);
  pommel.position.y = -0.69;
  spin.add(pommel);
  // 鎚頭
  const head = pivot(spin, 0, 0.36, 0);
  mbox(head, 0.56, 0.24, 0.24, dark, 0, 0, 0, 0.2);
  for (const s of [-1, 1]) {
    mbox(head, 0.1, 0.32, 0.32, steel, s * 0.3, 0, 0, 0.2); // 鎚面
    mbox(head, 0.03, 0.24, 0.24, plasma2, s * 0.36, 0, 0, 0.3); // 發光鎚面
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 18), plasma);
    coil.position.x = s * 0.16;
    coil.rotation.y = PI / 2;
    head.add(coil);
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), plasma);
  head.add(core);
  const shellM = new THREE.MeshBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), shellM);
  head.add(shell);
  const sparks = sparkles(head, 14, [0xb388ff, 0x18ffff, 0xffffff], 0.08, (i, t) => {
    const a = hash(i) * TAU + t * (4 + hash(i + 1) * 4);
    const k = (t * 2 + hash(i + 2)) % 1;
    const r = 0.18 + k * 0.22;
    return [Math.cos(a) * r * 0.6 + (hash(i + 5) - 0.5) * 0.5, Math.sin(a) * r, Math.sin(a * 1.3) * r, (1 - k) * (Math.sin(t * 20 + i) > 0 ? 1 : 0.3)];
  });
  spin.rotation.z = -0.2;
  g.userData.animate = (t) => {
    core.rotation.set(t * 2.2, t * 3.1, 0);
    const k = 0.5 + 0.5 * Math.sin(t * 9) * Math.sin(t * 3.3);
    plasma.emissiveIntensity = 2.0 + k * 1.6;
    plasma2.emissiveIntensity = 1.8 + Math.sin(t * 4) * 0.6;
    shell.scale.setScalar(1 + k * 0.25);
    shellM.opacity = 0.2 + k * 0.25;
    sparks(t);
    g.position.y = (g.userData.baseY ?? 0) + Math.sin(t * 2.4) * 0.03;
  };
  g.userData.animate(0);
  return g;
}

// 🧪 #102 蛋：手上（細）
function buildEggHandModel() {
  const e = buildExperiment102Egg();
  const g = new THREE.Group();
  e.g.scale.setScalar(0.42);
  e.g.position.y = -0.3;
  g.add(e.g);
  g.userData.animate = (t) => {
    e.g.userData.animate(t);
    e.g.rotation.y = Math.sin(t * 0.8) * 0.4;
    g.position.y = (g.userData.baseY ?? 0) + Math.sin(t * 2.4) * 0.03;
  };
  return g;
}

// ============================================================================================
// 💎 Gear 圖示（gearArt.js 嘅 STYLES／MOTIFS 加入；畫布 256×256，水晶中心 (128, 122)，水晶高 200）
// ============================================================================================
function sparkle2(c, x, y, r, color) {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.shadowColor = color;
  c.shadowBlur = r;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - PI / 2;
    const rr = i % 2 ? r * 0.28 : r;
    c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
  c.restore();
}
function starShape(c, x, y, r1, r2, n = 5, rot = -PI / 2) {
  c.beginPath();
  for (let i = 0; i <= n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU;
    const r = i % 2 ? r2 : r1;
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
}
// 警長星（金 + 圓點尖）
function sheriffStar(c, x, y, r) {
  c.save();
  c.shadowColor = '#ffd54f';
  c.shadowBlur = 14;
  starShape(c, x, y, r, r * 0.5, 6);
  const gr = c.createLinearGradient(x - r, y - r, x + r, y + r);
  gr.addColorStop(0, '#fff8d0');
  gr.addColorStop(0.5, '#ffc93c');
  gr.addColorStop(1, '#b07800');
  c.fillStyle = gr;
  c.fill();
  c.shadowBlur = 0;
  c.lineWidth = 3;
  c.strokeStyle = '#6d4a00';
  c.stroke();
  c.fillStyle = '#ffe082';
  for (let i = 0; i < 6; i++) {
    const a = -PI / 2 + (i / 6) * TAU;
    c.beginPath();
    c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.13, 0, TAU);
    c.fill();
    c.stroke();
  }
  c.beginPath();
  c.arc(x, y, r * 0.28, 0, TAU);
  c.fillStyle = '#b07800';
  c.fill();
  c.restore();
}
export const GUNNER_GEAR_STYLES = {
  wanted: { body: ['#fff3c4', '#ffb300', '#7a4a00'], glow: '#ffca28', accent: '#5d4037', motif: 'wanted' }, // 📜 Wanted Shard
  plasmaHammer: { body: ['#ede7f6', '#b388ff', '#311b92'], glow: '#b388ff', accent: '#18ffff', motif: 'plasmaHammer', noShard: true, model: buildPlasmaHammerModel }, // 🔨
  egg102: { body: ['#e1f5fe', '#4fc3f7', '#01579b'], glow: '#4fc3f7', accent: '#18ffff', motif: 'egg102', noShard: true, model: buildEggHandModel }, // 🧪
};
export const GUNNER_GEAR_MOTIFS = {
  // 📜 水晶入面一張 WANTED 海報 + 前面一粒警長星
  wanted: {
    back(c) {
      const r = (i) => hash(i + 40);
      for (let i = 0; i < 8; i++) sparkle2(c, 22 + r(i) * 212, 22 + r(i + 9) * 212, 4 + r(i + 3) * 6, i % 2 ? '#ffd54f' : '#ffffff');
    },
    inside(c) {
      c.save();
      c.translate(-30, -62);
      drawWantedPoster(c, 60, 84, { face: 'boss', name: '', reward: '' });
      c.restore();
    },
    front(c) {
      sheriffStar(c, 172, 176, 34);
    },
  },
  // 🔨 Plasma Hammer：斜斜一支鎚 + 紫色等離子光 + 電弧
  plasmaHammer: {
    front(c) {
      c.save();
      c.translate(128, 132);
      c.rotate(-0.6);
      // 柄
      c.fillStyle = '#37474f';
      c.fillRect(-8, -20, 16, 120);
      c.fillStyle = '#5d4037';
      for (let i = 0; i < 5; i++) c.fillRect(-10, 50 + i * 10, 20, 6);
      // 鎚頭
      c.fillStyle = '#455a64';
      c.strokeStyle = '#1c262b';
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(-70, -70, 140, 52, 10);
      c.fill();
      c.stroke();
      for (const s of [-1, 1]) {
        c.fillStyle = '#b0bec5';
        c.beginPath();
        c.roundRect(s > 0 ? 56 : -84, -80, 28, 72, 8);
        c.fill();
        c.stroke();
        c.save();
        c.shadowColor = '#18ffff';
        c.shadowBlur = 18;
        c.fillStyle = '#84ffff';
        c.fillRect(s > 0 ? 82 : -88, -72, 6, 56);
        c.restore();
      }
      // 等離子核心
      c.save();
      c.shadowColor = '#b388ff';
      c.shadowBlur = 30;
      const gr = c.createRadialGradient(0, -44, 2, 0, -44, 30);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.4, '#ea80fc');
      gr.addColorStop(1, '#651fff');
      c.fillStyle = gr;
      c.beginPath();
      c.arc(0, -44, 26, 0, TAU);
      c.fill();
      c.restore();
      // 電弧
      c.strokeStyle = '#e1bee7';
      c.lineWidth = 3;
      c.shadowColor = '#b388ff';
      c.shadowBlur = 10;
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        let x = 0;
        let y = -44;
        c.moveTo(x, y);
        const a = (k / 4) * TAU + 0.4;
        for (let j = 0; j < 4; j++) {
          x += Math.cos(a) * 14 + (hash(k * 7 + j) - 0.5) * 14;
          y += Math.sin(a) * 14 + (hash(k * 5 + j + 3) - 0.5) * 14;
          c.lineTo(x, y);
        }
        c.stroke();
      }
      c.restore();
      for (let i = 0; i < 7; i++) sparkle2(c, 24 + hash(i + 70) * 208, 24 + hash(i + 80) * 208, 4 + hash(i + 90) * 6, i % 2 ? '#18ffff' : '#ea80fc');
    },
  },
  // 🧪 #102 蛋艙（細）
  egg102: {
    front(c) {
      c.save();
      c.translate(128, 132);
      const metal = (x, y, w, h, col) => {
        c.fillStyle = col;
        c.strokeStyle = '#1c262b';
        c.lineWidth = 4;
        c.beginPath();
        c.roundRect(x, y, w, h, 10);
        c.fill();
        c.stroke();
      };
      metal(-70, 60, 140, 40, '#78909c');
      metal(-62, -96, 124, 30, '#78909c');
      c.fillStyle = '#ffca28';
      for (let i = 0; i < 7; i++) c.fillRect(-64 + i * 20, 70, 9, 20);
      // 玻璃
      c.fillStyle = 'rgba(178,235,255,0.35)';
      c.fillRect(-54, -66, 108, 126);
      c.strokeStyle = 'rgba(255,255,255,0.8)';
      c.lineWidth = 3;
      c.strokeRect(-54, -66, 108, 126);
      // 蛋
      c.save();
      c.shadowColor = '#40c4ff';
      c.shadowBlur = 26;
      const gr = c.createRadialGradient(-10, -20, 4, 0, 0, 50);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.6, '#b3e5fc');
      gr.addColorStop(1, '#4fc3f7');
      c.fillStyle = gr;
      c.beginPath();
      c.ellipse(0, 0, 34, 46, 0, 0, TAU);
      c.fill();
      c.restore();
      c.strokeStyle = '#18ffff';
      c.lineWidth = 4;
      c.shadowColor = '#18ffff';
      c.shadowBlur = 12;
      c.beginPath();
      c.moveTo(-4, -44);
      c.lineTo(8, -20);
      c.lineTo(-6, 0);
      c.lineTo(8, 18);
      c.lineTo(-2, 40);
      c.stroke();
      c.restore();
      for (let i = 0; i < 6; i++) sparkle2(c, 24 + hash(i + 30) * 208, 24 + hash(i + 31) * 208, 4 + hash(i + 32) * 6, i % 2 ? '#18ffff' : '#ffffff');
    },
  },
};
// 🛒 店舖細圖示（唔係 Gear 嘅嘢：💗 Icey Heart、⚡ Multi Core、💾 Multi Chips、🎯／⚡／💾 貨幣）→ data URL
const iconCache = new Map();
export function gunnerIconUrl(id) {
  if (iconCache.has(id)) return iconCache.get(id);
  if (typeof document === 'undefined') return null;
  const c = mkCanvas(128, 128);
  const x = c.getContext('2d');
  x.translate(64, 64);
  const halo = (col) => {
    const gr = x.createRadialGradient(0, 0, 4, 0, 0, 64);
    gr.addColorStop(0, `${col}88`);
    gr.addColorStop(1, `${col}00`);
    x.fillStyle = gr;
    x.fillRect(-64, -64, 128, 128);
  };
  if (id === 'iceyHeart') {
    halo('#4fc3f7');
    x.save();
    x.shadowColor = '#40c4ff';
    x.shadowBlur = 18;
    x.beginPath();
    x.moveTo(0, 40);
    x.bezierCurveTo(-60, 0, -40, -52, 0, -22);
    x.bezierCurveTo(40, -52, 60, 0, 0, 40);
    const gr = x.createLinearGradient(-30, -40, 30, 40);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.5, '#80d8ff');
    gr.addColorStop(1, '#0288d1');
    x.fillStyle = gr;
    x.fill();
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,0.85)';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(-6, -18);
    x.lineTo(6, -2);
    x.lineTo(-4, 12);
    x.lineTo(4, 26);
    x.stroke();
  } else if (id === 'multiCore' || id === 'cores') {
    halo('#ffd740');
    x.save();
    x.shadowColor = '#ffd740';
    x.shadowBlur = 20;
    const gr = x.createRadialGradient(-8, -8, 2, 0, 0, 34);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.5, '#ffe57f');
    gr.addColorStop(1, '#ff9100');
    x.fillStyle = gr;
    x.beginPath();
    for (let i = 0; i < 6; i++) x.lineTo(Math.cos(i * PI / 3) * 34, Math.sin(i * PI / 3) * 34);
    x.closePath();
    x.fill();
    x.restore();
    x.strokeStyle = '#5d4037';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(6, -24);
    x.lineTo(-10, 4);
    x.lineTo(4, 4);
    x.lineTo(-6, 26);
    x.stroke();
    if (id === 'multiCore') {
      x.fillStyle = '#ffffff';
      x.font = '900 26px Arial, sans-serif';
      x.textAlign = 'center';
      x.strokeStyle = '#3e2723';
      x.lineWidth = 5;
      x.strokeText('x1.5', 30, 50);
      x.fillText('x1.5', 30, 50);
    }
  } else if (id === 'multiChips' || id === 'chips') {
    halo('#69f0ae');
    x.fillStyle = '#1b5e20';
    x.strokeStyle = '#0b2e0f';
    x.lineWidth = 4;
    x.beginPath();
    x.roundRect(-34, -34, 68, 68, 8);
    x.fill();
    x.stroke();
    x.fillStyle = '#ffd54f';
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      x.fillRect(-26 + i * 12, s * 34 - (s > 0 ? 0 : 10), 6, 10);
      x.fillRect(s * 34 - (s > 0 ? 0 : 10), -26 + i * 12, 10, 6);
    }
    x.save();
    x.shadowColor = '#69f0ae';
    x.shadowBlur = 16;
    x.fillStyle = '#212121';
    x.fillRect(-18, -18, 36, 36);
    x.fillStyle = '#69f0ae';
    x.fillRect(-10, -10, 20, 20);
    x.restore();
    if (id === 'multiChips') {
      x.fillStyle = '#ffffff';
      x.font = '900 26px Arial, sans-serif';
      x.textAlign = 'center';
      x.strokeStyle = '#0b2e0f';
      x.lineWidth = 5;
      x.strokeText('x1.5', 30, 50);
      x.fillText('x1.5', 30, 50);
    }
  } else if (id === 'bounty') {
    halo('#ffca28');
    sheriffStar(x, 0, 0, 44);
  } else {
    iconCache.set(id, null);
    return null;
  }
  const url = c.toDataURL('image/png');
  iconCache.set(id, url);
  return url;
}

// ============================================================================================
// 📜 WANTED 變異特效（fireAura.js BUILD.wanted 叫：buildWantedAura(e, { cloud, flush, cnt, pal, popIn })）
//    頭頂一張 WANTED 海報（慢慢搖、啵一聲彈出嚟）+ 上面一粒轉緊嘅金色警長星 + 地上一圈金色繩圈（似套索）+ 金色閃閃
// e：fireAura 嘅 entry（c 中心、s 大細、minY/maxY、R 半徑、g 掛特效嘅 group、seed）
// ============================================================================================
const starGeoCache = { g: null };
function sheriffStarGeo() {
  if (starGeoCache.g) return starGeoCache.g;
  const s = new THREE.Shape();
  for (let i = 0; i < 12; i++) {
    const a = PI / 2 + (i / 12) * TAU;
    const r = i % 2 ? 0.5 : 1;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 });
  geo.translate(0, 0, -0.09);
  starGeoCache.g = geo;
  return geo;
}
const WANTED_MAT = {};
function wantedMats() {
  if (WANTED_MAT.star) return WANTED_MAT;
  WANTED_MAT.star = new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffa000, emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.25 });
  WANTED_MAT.poster = new THREE.MeshStandardMaterial({ map: posterTex('boss', 'BAD PET', 'REWARD: $$$'), side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: posterTex('boss', 'BAD PET', 'REWARD: $$$'), emissiveIntensity: 0.25 });
  WANTED_MAT.rope = new THREE.MeshStandardMaterial({ color: 0xe0b276, emissive: 0x8d5a1a, emissiveIntensity: 0.4, roughness: 0.9 });
  WANTED_MAT.posterGeo = new THREE.PlaneGeometry(0.73, 1);
  WANTED_MAT.ringGeo = new THREE.TorusGeometry(1, 0.035, 6, 48);
  return WANTED_MAT;
}
export function buildWantedAura(e, K) {
  const M2 = wantedMats();
  const top = new THREE.Group();
  const size = Math.max(0.25 * e.s, Math.min(e.R * 0.9, 0.75 * e.s));
  const poster = new THREE.Mesh(M2.posterGeo, M2.poster);
  poster.scale.setScalar(size);
  poster.rotation.y = PI; // 寵物面向 -z：海報字要向前
  const star = new THREE.Mesh(sheriffStarGeo(), M2.star);
  star.scale.setScalar(size * 0.22);
  star.position.y = size * 0.72;
  top.add(poster, star);
  e.g.add(top);
  const ring = new THREE.Mesh(M2.ringGeo, M2.rope);
  ring.rotation.x = PI / 2;
  ring.scale.setScalar(e.R * 0.95);
  e.g.add(ring);
  const glints = K.cloud(e, 22, 'star', true, { colors: K.pal(0xffd740, 0xffc400, 0xffffff, 0xffab40) });
  e.g.add(glints.pts);
  const born = { t: null };
  return {
    anchor: glints.pts,
    secondary: [top, ring],
    big: [ring], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋地上金繩圈
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : K.popIn(t - born.t);
      top.position.set(e.c.x, e.maxY + size * 0.62 + Math.sin(t * 2 + e.seed * 6) * 0.04 * e.s, e.c.z);
      top.scale.setScalar(pop);
      top.rotation.y = Math.sin(t * 0.8 + e.seed * 9) * 0.6;
      poster.rotation.z = Math.sin(t * 1.7 + e.seed * 4) * 0.06;
      star.rotation.y = t * 2.4;
      ring.position.set(e.c.x, e.minY + 0.03 * e.s, e.c.z);
      ring.rotation.z = t * 0.6;
      ring.scale.setScalar(e.R * 0.95 * pop);
      M2.star.emissiveIntensity = 0.7 + Math.abs(Math.sin(t * 3)) * 0.6;
      const n = K.cnt(22, mul);
      const S = glints.seeds;
      for (let i = 0; i < n; i++) {
        const u = (t * (0.25 + S[i * 4] * 0.3) + S[i * 4 + 1]) % 1;
        const a = S[i * 4 + 2] * TAU + t * 0.7;
        const rr = e.R * (0.5 + S[i * 4 + 3] * 0.6);
        glints.pos[i * 3] = e.c.x + Math.cos(a) * rr;
        glints.pos[i * 3 + 1] = e.minY + u * (e.maxY - e.minY + size * 1.4);
        glints.pos[i * 3 + 2] = e.c.z + Math.sin(a) * rr;
        glints.size[i] = 0.1 * e.s;
        glints.alpha[i] = Math.sin(u * PI) * (0.5 + 0.5 * Math.abs(Math.sin(t * 6 + i)));
      }
      K.flush(glints, n);
    },
  };
}

// ============================================================================================
// 🧑 護林員皮膚（rangerOutfits.js 嘅 OUTFITS 加入：Object.assign(OUTFITS, bountyOutfits(K))）
//    K = rangerOutfits.js 自己嘅工具 { mat, glow, glowF, metal, tex, decal, T, ARMS, LEGS, belt, gloves, boots, cape, particles, hair, SKIN }
//    座標見 rangerOutfits.js 頂（torso 腳底 = 0、身 y 0.9–1.8、前面 z -0.225；head 中心 0 ±0.33）
// ============================================================================================
export function bountyOutfits(K) {
  const { mat, glowF, metal, tex, T, ARMS, LEGS, belt, gloves, boots, cape, particles, hair, SKIN } = K;
  return {
    // 🤠 BOUNTY RANGER：雪地賞金獵人 —— 深啡長褸（白毛領、褸尾會擺）、黑闊邊帽（帽邊積雪、銀扣帽帶）、紅頸巾遮口、
    //    心口金色 BOUNTY 星章、斜孭皮帶（金幣）、背後一張 WANTED 海報、腰間套索、毛邊皮手套、毛靴 + 馬刺；落雪粒子
    bountyRanger: {
      body: {
        shirt: { map: T.plaid(0x37474f, 0x1c262b, 0x90a4ae) }, sleeve: { map: T.leather(0x5a3a22) },
        pants: { map: T.fabric(0x3e4a5c, 1.4) }, shoes: { c: 0x3e2716 }, skin: { c: SKIN },
      },
      face: { brows: 0x3e2723 },
      build(k) {
        const coat = tex(T.leather(0x5a3a22), { roughness: 0.8 });
        const coatD = tex(T.leather(0x3e2716), { roughness: 0.85 });
        const furW = tex(T.fur(0xf1f4f7, 0xffffff, 0xb0bec5), { roughness: 1 });
        const hatM = tex(T.leather(0x2b2420), { roughness: 0.7 });
        const snow = mat(0xf7fbff, { roughness: 0.9, emissive: 0xd8ecff, emissiveIntensity: 0.12 });
        const red = tex(T.fabric(0xb71c1c, 1.2));
        const gold = metal(0xffc107, 0.3);
        const silver = metal(0xcfd8dc, 0.3);
        const rope = tex(T.fabric(0xd7a86e, 1.6), { roughness: 0.95 });
        const poster = mat(0xffffff, { map: posterTex('boss', 'KRAMPUS', 'REWARD: 100 BOUNTY'), roughness: 0.85 });
        hair(k, mat(0x3e2723));
        // 闊邊帽：帽簷（兩邊微翹）+ 帽頂 + 銀扣帶 + 帽邊積雪
        k.box('head', 1.1, 0.045, 1.1, hatM, 0, 0.35, 0, null, 0.4);
        for (const s of [-1, 1]) k.box('head', 0.22, 0.045, 1.04, hatM, s * 0.47, 0.39, 0, [0, 0, s * 0.45], 0.4);
        k.box('head', 0.62, 0.36, 0.64, hatM, 0, 0.55, 0.02, null, 0.22);
        k.box('head', 0.2, 0.08, 0.52, hatM, 0, 0.72, 0.04, null, 0.3);
        k.box('head', 0.64, 0.08, 0.66, mat(0x111111), 0, 0.41, 0.02, null, 0.2);
        for (const x of [-0.2, 0, 0.2]) k.cyl('head', 0.035, 0.035, 0.02, silver, x, 0.41, -0.335, [PI / 2, 0, 0], 10);
        k.box('head', 0.66, 0.05, 0.6, snow, 0, 0.74, 0.04, null, 0.45); // 帽頂積雪
        k.box('head', 0.9, 0.035, 0.18, snow, 0, 0.385, -0.42, null, 0.45); // 帽簷前面積雪
        // 紅頸巾：遮住個口 + 頸圈 + 後面一個結
        k.box('head', 0.7, 0.22, 0.7, red, 0, -0.2, 0, null, 0.3);
        k.cone('head', 0.2, 0.22, red, 0, -0.36, -0.33, [PI, 0, 0], 3);
        // 長褸：前面兩幅（中間開）、兩邊、背 + 白毛大領 + 一排銅鈕
        for (const s of [-1, 1]) {
          k.box('torso', 0.27, 1.2, 0.05, coat, s * 0.3, 1.22, -0.25);
          k.box('torso', 0.05, 1.2, 0.5, coat, s * 0.45, 1.22, 0);
          k.box('torso', 0.06, 1.2, 0.06, coatD, s * 0.17, 1.22, -0.26, null, 0.3);
          for (const y of [1.6, 1.4, 1.2]) k.ball('torso', 0.028, gold, s * 0.22, y, -0.28);
          k.box('torso', 0.2, 0.06, 0.06, coatD, s * 0.3, 1.0, -0.28, null, 0.3); // 袋蓋
        }
        k.box('torso', 0.94, 1.0, 0.05, coat, 0, 1.32, 0.255);
        k.box('torso', 1.02, 0.24, 0.66, furW, 0, 1.86, 0.02, null, 0.45);
        for (const s of [-1, 1]) k.box('torso', 0.24, 0.42, 0.1, furW, s * 0.22, 1.62, -0.27, [0, 0, s * 0.2], 0.45); // 毛翻領
        // 褸尾（會擺）
        cape(k, coat, { w: 0.94, h: 0.72, y: 0.84, z: 0.27, rest: 0.05 });
        // BOUNTY 星章 + 斜孭皮帶（金幣）
        k.star('torso', 0.085, gold, -0.27, 1.5, -0.3, null, 0.03);
        k.at(0, 1.35, -0.29, [0, 0, -0.75], () => {
          k.box('torso', 0.12, 1.25, 0.04, coatD, 0, 0, 0, null, 0.3);
          for (let i = 0; i < 6; i++) k.cyl('torso', 0.035, 0.035, 0.02, gold, 0, -0.45 + i * 0.18, -0.025, [PI / 2, 0, 0], 10);
        });
        // 背後 WANTED 海報（釘喺褸背）
        k.box('torso', 0.54, 0.72, 0.02, coatD, 0, 1.36, 0.285, null, 0.2);
        k.add('torso', new THREE.PlaneGeometry(0.5, 0.68), poster, 0, 1.36, 0.298);
        // 皮帶 + 銀扣 + 腰間套索
        belt(k, coatD, silver, { y: 0.97, h: 0.12 });
        for (let i = 0; i < 3; i++) k.torus('torso', 0.16 - i * 0.012, 0.03, rope, -0.52 - i * 0.012, 0.9, 0.0, [0, PI / 2, 0]);
        // 衫袖：褸袖 + 毛袖口
        for (const [b] of ARMS) {
          k.box(b, 0.39, 0.7, 0.39, coat, 0, -0.3, 0, null, 0.25);
          k.box(b, 0.42, 0.1, 0.42, coatD, 0, 0.02, 0, null, 0.25);
        }
        gloves(k, tex(T.leather(0x6d4c41)), furW, { big: 0.02 });
        // 毛靴 + 馬刺
        boots(k, tex(T.leather(0x3e2716)), { h: 0.36, cuff: furW, sole: mat(0x1b120b) });
        for (const [b] of LEGS) {
          k.box(b, 0.04, 0.04, 0.12, silver, 0, -0.82, 0.25, null, 0.3);
          k.star(b, 0.06, silver, 0, -0.82, 0.33, [0, PI / 2, 0], 0.02);
        }
        particles(k, { n: 16, colors: [0xffffff, 0xe1f5fe, 0xffd740], mode: 'fall', speed: 0.22, size: 0.08, r: [0.9, 1.2, 0.9], c: [0, 1.6, 0] });
      },
    },
    // 🤖 CORE BOT RANGER：發光 Core + Chip 砌成嘅方塊機械人 —— 方頭盔（青色發光眼罩、天線頂一粒會閃嘅 Core）、
    //    心口一粒轉緊嘅大 Core（框 + 光圈）、膊頭 Chip、背後三格電池、手臂光環、噴射靴（青色火）
    coreBotRanger: {
      body: {
        shirt: { map: T.circuit(0x1f2a36, 0x18ffff), em: 0x18ffff, emMap: T.circuit(0x1f2a36, 0x18ffff, { glowOnly: true }), ei: 0.9, metal: 0.4, rough: 0.35 },
        sleeve: { map: T.brushed(0x78909c), metal: 0.25, rough: 0.4 },
        pants: { map: T.brushed(0x607d8b), metal: 0.25, rough: 0.45 }, shoes: { c: 0x37474f, metal: 0.2 }, skin: { c: 0xb0bec5, metal: 0.25, rough: 0.35 },
      },
      face: { hide: true },
      build(k) {
        const steel = mat(0xcfd8dc, { metalness: 0.35, roughness: 0.35 });
        const steelD = mat(0x607d8b, { metalness: 0.3, roughness: 0.45 });
        const pcb = mat(0x1b5e20, { roughness: 0.6 });
        const pins = metal(0xffd54f, 0.3);
        const cyan = glowF(0x18ffff, 2.2);
        const amber = glowF(0xffd740, 2.0);
        const visor = glowF(0x18ffff, 2.6);
        // 方頭盔 + 眼罩 + 兩粒眼 + 耳螺絲 + 天線
        k.box('head', 0.76, 0.72, 0.76, steel, 0, 0.02, 0, null, 0.15);
        k.box('head', 0.66, 0.2, 0.04, mat(0x0b1218), 0, 0.06, -0.385, null, 0.2);
        k.box('head', 0.6, 0.12, 0.03, visor, 0, 0.06, -0.402, null, 0.3);
        k.box('head', 0.7, 0.06, 0.7, steelD, 0, 0.39, 0, null, 0.2);
        k.box('head', 0.3, 0.12, 0.04, steelD, 0, -0.2, -0.385, null, 0.2); // 口格
        for (let i = 0; i < 4; i++) k.box('head', 0.03, 0.08, 0.02, cyan, -0.09 + i * 0.06, -0.2, -0.41, null, 0.3);
        for (const s of [-1, 1]) {
          k.cyl('head', 0.1, 0.1, 0.06, steelD, s * 0.4, 0.05, 0, [0, 0, PI / 2], 8);
          k.cyl('head', 0.05, 0.05, 0.03, amber, s * 0.44, 0.05, 0, [0, 0, PI / 2], 8);
        }
        k.cyl('head', 0.025, 0.025, 0.35, steelD, 0.18, 0.58, 0.05, null, 6);
        const ant = k.group('head', 0.18, 0.8, 0.05);
        k.ico(ant, 0.08, amber, 0, 0, 0);
        // 心口大 Core（框 + 會轉嘅晶體）
        k.box('torso', 0.48, 0.48, 0.06, steelD, 0, 1.45, -0.25, null, 0.2);
        k.torus('torso', 0.19, 0.03, steel, 0, 1.45, -0.285, null);
        const core = k.group('torso', 0, 1.45, -0.32);
        k.ico(core, 0.15, cyan, 0, 0, 0);
        // 膊頭甲 + Chip
        for (const [b, s] of ARMS) {
          k.box(b, 0.46, 0.16, 0.46, steel, s * 0.02, 0.08, 0, null, 0.2);
          k.box(b, 0.04, 0.24, 0.3, pcb, s * 0.235, -0.12, 0, null, 0.1);
          for (let i = 0; i < 3; i++) k.box(b, 0.02, 0.03, 0.03, pins, s * 0.255, -0.04 - i * 0.08, 0.12, null, 0.2);
          k.box(b, 0.02, 0.1, 0.1, cyan, s * 0.255, -0.12, -0.05, null, 0.2);
          k.box(b, 0.4, 0.06, 0.4, cyan, 0, -0.5, 0, null, 0.3); // 手臂光環
        }
        gloves(k, steelD, steel);
        // 背後電池（三格會閃）
        k.box('torso', 0.6, 0.62, 0.22, steelD, 0, 1.38, 0.34, null, 0.15);
        const cells = [-1, 0, 1].map((i) => {
          const m = glowF(i ? 0x18ffff : 0x69f0ae, 2);
          k.box('torso', 0.14, 0.44, 0.04, m, i * 0.18, 1.38, 0.46, null, 0.3);
          return m;
        });
        // 腰帶：一排 Chip
        belt(k, steelD, steel, { y: 0.97, h: 0.12 });
        for (let i = 0; i < 5; i++) k.box('torso', 0.11, 0.07, 0.02, pcb, -0.3 + i * 0.15, 0.97, -0.262, null, 0.1);
        // 膝甲 + 噴射靴
        for (const [b] of LEGS) k.box(b, 0.42, 0.16, 0.08, steel, 0, -0.38, -0.2, null, 0.25);
        boots(k, steelD, { h: 0.3, cuff: steel, sole: cyan });
        particles(k, { n: 18, colors: [0x18ffff, 0x84ffff, 0xffffff], mode: 'fall', speed: 0.9, size: 0.1, r: [0.3, 0.18, 0.25], c: [0, 0.0, 0] });
        particles(k, { n: 10, colors: [0x18ffff, 0xffd740], mode: 'orbit', speed: 0.8, size: 0.07, r: [0.75, 0.5, 0.75], c: [0, 1.4, 0] });
        k.fx((t) => {
          core.rotation.set(t * 1.3, t * 2.1, 0);
          cyan.emissiveIntensity = 1.8 + Math.sin(t * 3) * 0.6;
          visor.emissiveIntensity = 2.2 + (Math.sin(t * 0.9) > 0.97 ? -1.8 : Math.sin(t * 5) * 0.3); // 間中眨眼
          amber.emissiveIntensity = Math.sin(t * 4) > 0 ? 2.4 : 0.6;
          ant.position.y = 0.8 + Math.sin(t * 2) * 0.02;
          cells.forEach((m, i) => (m.emissiveIntensity = 1.2 + Math.max(0, Math.sin(t * 2.5 - i * 0.9)) * 1.6));
        });
      },
    },
  };
}
// ============================================================================================
// 🦹 BOUNTY BOSS SKIN：Boss 變通緝犯 —— 原本頂帽收埋 → 黑色闊邊 outlaw 帽（銀扣帶）+ 紅色頸巾遮口
//    + 斜孭子彈帶（金色「賞金」金幣）+ 頭頂浮住一張 WANTED 海報（有 Boss 名、慢慢搖）+ 海報頂一粒轉緊嘅警長星
// 用法（cowboyBossSkin.js）：setBossBounty(b, true/false)；animateBounty(b, time)；state.bossSkins[biome] = 'bounty'
// b = { group, rig: { head, torso, arms, legs, yeti? }, info: { name, speed }, label, biome, mode }
// ============================================================================================
const BM = {};
function bountyMats() {
  if (BM.hat) return BM;
  BM.hat = std(0x1f1a17, { roughness: 0.75 });
  BM.band = std(0x0d0d0d, { roughness: 0.6 });
  BM.silver = std(0xcfd8dc, { metalness: 0.6, roughness: 0.3, emissive: 0x37474f, emissiveIntensity: 0.3 });
  BM.red = std(0xb71c1c, { roughness: 0.85 });
  BM.dots = std(0xffffff, { roughness: 0.8 });
  BM.leather = std(0x4e342e, { roughness: 0.85 });
  BM.gold = std(0xffc93c, { metalness: 0.7, roughness: 0.3, emissive: 0x6b4a00, emissiveIntensity: 0.5 });
  BM.box = new THREE.BoxGeometry(1, 1, 1);
  BM.cyl = new THREE.CylinderGeometry(1, 1, 1, 16);
  BM.coin = new THREE.CylinderGeometry(1, 1, 1, 10);
  BM.tri = new THREE.ConeGeometry(1, 1, 3);
  BM.brim = (() => {
    const g = new THREE.CylinderGeometry(1, 1, 0.06, 28);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.max(0, Math.abs(p.getX(i)) - 0.45) ** 2 * 0.8);
    g.computeVertexNormals();
    return g;
  })();
  return BM;
}
const bAdd = (parent, geo, m, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
};
function partBox(part) {
  const mesh = part.isMesh ? part : part.children.find((c) => c.isMesh);
  if (!mesh?.geometry) return new THREE.Box3().setFromObject(part);
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox.clone();
  return mesh === part ? bb : bb.applyMatrix4(mesh.matrix);
}
function buildBountyDecor(b) {
  const M2 = bountyMats();
  const { rig } = b;
  b.group.updateMatrixWorld(true);
  const parts = [];
  const hidden = [];
  let poster = null;
  let star = null;
  if (rig.head) {
    const head = rig.head;
    for (const ch of head.children) {
      if (ch.isMesh && ch.position.y > 0.28 && ch.visible && !ch.userData.bountyDecor) {
        ch.visible = false;
        hidden.push(ch);
      }
    }
    const H = partBox(head);
    const c = H.getCenter(new THREE.Vector3());
    const s = H.getSize(new THREE.Vector3());
    const w = Math.max(s.x, s.z);
    const g = new THREE.Group();
    head.add(g);
    // 闊邊 outlaw 帽
    const hat = new THREE.Group();
    hat.position.set(c.x, H.max.y - s.y * 0.04, c.z);
    hat.rotation.set(-0.08, 0, 0.1);
    g.add(hat);
    bAdd(hat, M2.brim, M2.hat, 0, 0, 0, w * 0.95, w * 0.95, w * 0.95);
    bAdd(hat, M2.cyl, M2.hat, 0, w * 0.22, 0, w * 0.42, w * 0.42, w * 0.4);
    bAdd(hat, M2.box, M2.band, 0, w * 0.39, 0, w * 0.18, w * 0.08, w * 0.55); // 頂凹
    bAdd(hat, M2.cyl, M2.band, 0, w * 0.06, 0, w * 0.43, w * 0.09, w * 0.41);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI - PI;
      bAdd(hat, M2.coin, M2.silver, Math.cos(a) * w * 0.43, w * 0.06, Math.sin(a) * w * 0.41, w * 0.045, w * 0.015, w * 0.045, PI / 2, 0, -a - PI / 2);
    }
    // 紅頸巾（面下半 + 前面三角 + 白點）
    const front = H.min.z;
    bAdd(g, M2.box, M2.red, c.x, H.min.y + s.y * 0.26, c.z, s.x * 1.06, s.y * 0.36, s.z * 1.06);
    const tri = bAdd(g, M2.tri, M2.red, c.x, H.min.y - s.y * 0.02, front - s.z * 0.02, s.x * 0.45, s.y * 0.4, s.z * 0.06, PI, 0, 0);
    tri.rotation.y = PI / 3;
    for (const [dx, dy] of [[-0.25, 0.3], [0.2, 0.22], [0, 0.12], [0.32, 0.36], [-0.12, 0.38]]) bAdd(g, M2.box, M2.dots, c.x + dx * s.x, H.min.y + dy * s.y, front - s.z * 0.035, s.x * 0.04, s.x * 0.04, s.x * 0.01);
    parts.push(g);
    // 📜 WANTED 海報（頭頂浮住）+ 警長星
    const pt = posterTex('boss', b.info?.name || 'BOSS', 'REWARD: 1 BOUNTY');
    const pm = new THREE.MeshStandardMaterial({ map: pt, emissive: 0xffffff, emissiveMap: pt, emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.8 });
    // 有名牌（Boss 頭頂嗰塊字）：海報擺喺名牌上面，唔好遮住啲字；冇就跟住個頭
    const overLabel = b.label && b.label.parent === b.group;
    const pw = overLabel ? 1.5 : w * 1.3;
    poster = new THREE.Group();
    if (overLabel) {
      poster.position.set(0, b.label.position.y + pw * 1.05, 0);
      b.group.add(poster);
    } else {
      poster.position.set(c.x, H.max.y + w * 1.55, c.z);
      head.add(poster);
    }
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(pw, pw * 1.375), pm);
    sheet.rotation.y = PI;
    poster.add(sheet);
    star = new THREE.Mesh(sheriffStarGeo(), M2.gold);
    star.scale.setScalar(pw * 0.2);
    star.position.y = pw * 0.95;
    poster.add(star);
    poster.userData.base = poster.position.y;
    poster.userData.amp = pw * 0.06;
    parts.push(poster);
  }
  // 人形 Boss：斜孭子彈帶（金幣）
  if (rig.torso && rig.arms?.length) {
    const T = partBox(rig.torso);
    const tc = T.getCenter(new THREE.Vector3());
    const ts = T.getSize(new THREE.Vector3());
    const g = new THREE.Group();
    g.position.copy(tc);
    rig.torso.add(g);
    const L = Math.hypot(ts.x, ts.y) * 1.02;
    const ang = Math.atan2(ts.x, ts.y);
    for (const zs of [-1, 1]) {
      const strap = new THREE.Group();
      strap.position.z = zs * ts.z * 0.52;
      strap.rotation.z = zs * ang;
      g.add(strap);
      bAdd(strap, M2.box, M2.leather, 0, 0, 0, ts.x * 0.16, L, ts.z * 0.06);
      if (zs < 0) for (let i = 0; i < 7; i++) bAdd(strap, M2.coin, M2.gold, 0, -L * 0.4 + i * L * 0.13, -ts.z * 0.04, ts.x * 0.055, ts.z * 0.03, ts.x * 0.055, PI / 2, 0, 0);
    }
    parts.push(g);
  }
  return { parts, hidden, poster, star };
}
export function setBossBounty(b, on) {
  if (!!b.bountySkin === on) return;
  b.bountySkin = on;
  if (on) {
    b.bountyDecor = buildBountyDecor(b);
    b.bountyDecor.parts.forEach((p) => p.traverse((o) => (o.userData.bountyDecor = true)));
  } else {
    b.bountyDecor?.parts.forEach((p) => p.removeFromParent());
    b.bountyDecor?.hidden.forEach((m) => (m.visible = true));
    b.bountyDecor = null;
  }
  b.label?.userData.setLines?.([
    { text: `${on ? '📜 WANTED ' : ''}BOSS: ${b.info.name}`, color: on ? '#ffca28' : '#ff5252' },
    { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' },
  ]);
}
// 每格：海報上下浮 + 搖、星轉
export function animateBounty(b, time) {
  const d = b.bountyDecor;
  if (!d?.poster) return;
  d.poster.position.y = d.poster.userData.base + Math.sin(time * 1.6) * d.poster.userData.amp;
  d.poster.rotation.y = Math.sin(time * 0.7) * 0.5;
  d.poster.rotation.z = Math.sin(time * 1.3) * 0.05;
  d.star.rotation.y = time * 2.5;
}

// ============================================================================================
// 🎨 PLOT SKINS（plotSkins.js 加入）：每款 { build() → { root, anim? }, floor(ctx, rand, glowOnly), seed, look, ring }
//    座標同 plotSkinsWinter.js 一樣（地塊本地，閘口喺北 -z；floor 用「米」畫，中心 0,0）
//    🪧 Bounty：木地板 + 雪 + 中間金色警長星；木欄柱釘住 WANTED 海報、每隔幾條一盞油燈；閘口「BOUNTY」招牌；門口兩個雪桶
//    🔋 Core：深色科技地磚 + 發光電路；金屬柱頂發光 Core、柱之間能量光欄；閘口兩條大 Core 塔
//    🦶 Yeti：雪地 + 藍影 + 一行大雪人腳印；冰石欄（積雪 + 冰柱）；閘口冰洞石拱門（冰柱吊落嚟）；門口兩個冰雪人像
// ============================================================================================
let signTexCache = null;
function bountySignTex() {
  if (signTexCache || typeof document === 'undefined') return signTexCache;
  const c = mkCanvas(256, 64);
  const x = c.getContext('2d');
  x.fillStyle = '#6d4426';
  x.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 6; i++) {
    x.fillStyle = `rgba(40,20,8,${0.15 + hash(i) * 0.15})`;
    x.fillRect(0, i * 11 + 2, 256, 2);
  }
  x.strokeStyle = '#3e2410';
  x.lineWidth = 6;
  x.strokeRect(3, 3, 250, 58);
  x.fillStyle = '#ffd54f';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '900 40px Georgia, "Times New Roman", serif';
  x.strokeStyle = '#3e2410';
  x.lineWidth = 6;
  x.strokeText('★ BOUNTY ★', 128, 34);
  x.fillText('★ BOUNTY ★', 128, 34);
  signTexCache = canTex(c);
  return signTexCache;
}
const FACES = ['boss', 'yeti', 'krampus', 'robot'];
const NAMES = ['KRAMPUS', 'YETI', 'ICE GOLEM', 'SNOW BOT'];
function bountySkin() {
  const root = new THREE.Group();
  const wood = M(0x7a4f2c, { roughness: 0.9 });
  const woodD = M(0x5a3a1e, { roughness: 0.95 });
  const snow = M(0xf7fbff, { roughness: 0.9 });
  const iron = M(0x37474f, { roughness: 0.5, metalness: 0.4 });
  const flame = glowM(0xffa726, 2.2);
  const posters = FACES.map((f, i) => M(0xffffff, { map: posterTex(f, NAMES[i], 'REWARD: 1 BOUNTY'), roughness: 0.85, side: THREE.DoubleSide }));
  const pts = ringPoints(1.7);
  postsAt(root, pts, (g, p) => {
    put(g, RB(0.24, 1.6, 0.24, 0.04), wood, 0, 0.8, 0);
    put(g, RB(0.3, 0.08, 0.3, 0.03), snow, 0, 1.63, 0);
    put(g, new THREE.ConeGeometry(0.06, 0.18, 4), woodD, 0, 1.72, 0, PI / 4);
    // 海報：向內（+z 係向外 → 貼喺 -z 面）
    if (p.k % 2 === 0) {
      const pm = put(g, new THREE.PlaneGeometry(0.5, 0.69), posters[p.k % 4], 0, 1.0, -0.125, PI);
      pm.rotation.z = (hash(p.k) - 0.5) * 0.15;
    }
    if (p.k % 4 === 1) {
      // 油燈
      put(g, B(0.04, 0.2, 0.04), iron, 0, 1.45, -0.2);
      put(g, RB(0.2, 0.05, 0.2, 0.02), iron, 0, 1.38, -0.28);
      put(g, RB(0.16, 0.05, 0.16, 0.02), iron, 0, 1.12, -0.28);
      put(g, B(0.13, 0.2, 0.13), flame, 0, 1.25, -0.28);
    }
  });
  railsBetween(root, pts, (g, len) => {
    for (const y of [0.45, 0.95]) put(g, RB(len + 0.1, 0.16, 0.07, 0.02), y > 0.5 ? wood : woodD, 0, y, 0);
    put(g, B(len, 0.04, 0.1), snow, 0, 1.04, 0);
    const x = put(g, B(len * 0.95, 0.07, 0.05), woodD, 0, 0.7, 0.04);
    x.rotation.z = Math.atan2(0.5, len) * 0.9;
  });
  gatePillars(root, (g) => {
    put(g, RB(0.42, 4.2, 0.42, 0.05), wood, 0, 2.1, 0);
    put(g, RB(0.5, 0.1, 0.5, 0.04), snow, 0, 4.25, 0);
    put(g, new THREE.PlaneGeometry(0.38, 0.52), posters[0], 0, 1.6, 0.215);
    put(g, new THREE.PlaneGeometry(0.38, 0.52), posters[1], 0, 1.6, -0.215, PI);
    put(g, RB(0.24, 0.06, 0.24, 0.02), iron, 0, 3.15, 0.33);
    put(g, RB(0.2, 0.06, 0.2, 0.02), iron, 0, 2.85, 0.33);
    put(g, B(0.16, 0.24, 0.16), flame, 0, 3.0, 0.33);
  });
  // 招牌（閘口頂）
  const sign = new THREE.Group();
  sign.position.set(GX, 0, GZ);
  root.add(sign);
  put(sign, RB(PILLAR_X * 2 + 0.6, 0.2, 0.24, 0.04), woodD, 0, 3.95, 0);
  const sm = M(0xffffff, { map: bountySignTex(), roughness: 0.8 });
  put(sign, RB(PILLAR_X * 2 - 0.2, 0.75, 0.1, 0.03), wood, 0, 3.4, 0);
  put(sign, new THREE.PlaneGeometry(PILLAR_X * 2 - 0.3, 0.68), sm, 0, 3.4, -0.06, PI);
  put(sign, new THREE.PlaneGeometry(PILLAR_X * 2 - 0.3, 0.68), sm, 0, 3.4, 0.06);
  for (const s of [-1, 1]) put(sign, B(0.04, 0.4, 0.04), iron, s * (PILLAR_X - 0.5), 3.85, 0);
  put(sign, RB(PILLAR_X * 2 + 0.6, 0.08, 0.3, 0.03), snow, 0, 4.08, 0);
  // 門口兩個雪桶（貼住海報）
  greeters(root, (g, s) => {
    const barrel = new THREE.CylinderGeometry(0.42, 0.36, 0.95, 12);
    put(g, barrel, wood, 0, 0.48, 0);
    for (const y of [0.18, 0.78]) put(g, new THREE.CylinderGeometry(0.43, 0.43, 0.06, 12), iron, 0, y, 0);
    put(g, new THREE.CylinderGeometry(0.4, 0.42, 0.12, 12), snow, 0, 1.0, 0);
    put(g, new THREE.PlaneGeometry(0.4, 0.55), posters[s > 0 ? 2 : 3], 0, 0.5, 0.43);
  });
  return {
    root,
    anim(t) {
      flame.emissiveIntensity = 1.8 + Math.sin(t * 9) * 0.3 + Math.sin(t * 23) * 0.2;
    },
  };
}
function coreSkin() {
  const root = new THREE.Group();
  const steel = M(0x78909c, { roughness: 0.4, metalness: 0.35 });
  const steelD = M(0x37474f, { roughness: 0.5, metalness: 0.3 });
  const core = glowM(0x18ffff, 2.2, { flatShading: true });
  const core2 = glowM(0xffd740, 2.0, { flatShading: true });
  const beam = M(0x18ffff, { emissive: 0x18ffff, emissiveIntensity: 1.8, transparent: true, opacity: 0.55, depthWrite: false });
  const ringM = glowM(0x18ffff, 1.6);
  const pcb = M(0x1b5e20, { roughness: 0.6 });
  const pts = ringPoints(1.8);
  postsAt(root, pts, (g, p) => {
    put(g, new THREE.CylinderGeometry(0.2, 0.26, 0.2, 6), steelD, 0, 0.1, 0);
    put(g, new THREE.CylinderGeometry(0.14, 0.17, 1.3, 6), steel, 0, 0.85, 0);
    put(g, new THREE.CylinderGeometry(0.18, 0.18, 0.06, 6), ringM, 0, 0.55, 0);
    put(g, new THREE.CylinderGeometry(0.22, 0.16, 0.14, 6), steelD, 0, 1.55, 0);
    const c = put(g, new THREE.OctahedronGeometry(0.2, 0), p.k % 3 === 1 ? core2 : core, 0, 1.85, 0);
    c.scale.y = 1.4;
    put(g, B(0.03, 0.4, 0.2), pcb, 0, 0.9, -0.16);
  });
  railsBetween(root, pts, (g, len) => {
    put(g, B(len, 0.08, 0.16), steelD, 0, 0.04, 0);
    for (const y of [0.55, 1.05]) put(g, B(len, 0.05, 0.05), beam, 0, y, 0);
  });
  gatePillars(root, (g) => {
    put(g, new THREE.CylinderGeometry(0.5, 0.6, 0.35, 6), steelD, 0, 0.18, 0);
    put(g, new THREE.CylinderGeometry(0.3, 0.36, 3.6, 6), steel, 0, 2.1, 0);
    for (const y of [1.0, 2.0, 3.0]) put(g, new THREE.TorusGeometry(0.42, 0.05, 6, 20), ringM, 0, y, 0, 0, PI / 2);
    put(g, new THREE.CylinderGeometry(0.44, 0.3, 0.3, 6), steelD, 0, 4.05, 0);
    const c = put(g, new THREE.OctahedronGeometry(0.42, 0), core, 0, 4.7, 0);
    c.scale.y = 1.35;
  });
  archRing(root, beam, PILLAR_X, 4.1, 0.08);
  greeters(root, (g) => {
    put(g, RB(0.7, 0.5, 0.7, 0.06), steelD, 0, 0.25, 0);
    put(g, RB(0.5, 0.06, 0.5, 0.02), ringM, 0, 0.52, 0);
    const c = put(g, new THREE.IcosahedronGeometry(0.28, 0), core2, 0, 0.95, 0);
    c.scale.y = 1.2;
  });
  return {
    root,
    anim(t) {
      core.emissiveIntensity = 1.8 + Math.sin(t * 2.4) * 0.7;
      core2.emissiveIntensity = 1.7 + Math.sin(t * 2.4 + 2) * 0.7;
      beam.opacity = 0.4 + Math.abs(Math.sin(t * 3)) * 0.35;
      ringM.emissiveIntensity = 1.2 + Math.sin(t * 6) * 0.5;
    },
  };
}
function yetiSkin() {
  const root = new THREE.Group();
  const rock = M(0xa9bccf, { roughness: 0.95, flatShading: true });
  const rockD = M(0x8aa0b6, { roughness: 0.95, flatShading: true });
  const snow = M(0xf7fbff, { roughness: 0.9 });
  const ice = M(0xbfe9ff, { roughness: 0.1, emissive: 0x29b6f6, emissiveIntensity: 0.35, transparent: true, opacity: 0.88, flatShading: true });
  const iceGlow = glowM(0x80deea, 1.2, { flatShading: true });
  const fur = M(0xeef6ff, { roughness: 0.95 });
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => {
    const h = 1.1 + hash(p.k * 3) * 0.7;
    const r = put(g, new THREE.IcosahedronGeometry(0.42, 0), p.k % 2 ? rock : rockD, 0, h * 0.42, 0, hash(p.k) * 3);
    r.scale.set(1, h * 1.1, 0.9);
    put(g, new THREE.IcosahedronGeometry(0.3, 0), snow, 0, h * 0.85, 0, hash(p.k + 1) * 3).scale.set(1.1, 0.45, 1);
    if (p.k % 3 === 0) {
      const c = put(g, new THREE.OctahedronGeometry(0.13, 0), iceGlow, 0.18, h * 0.7, -0.25);
      c.scale.y = 2.2;
    }
  });
  railsBetween(root, pts, (g, len) => {
    put(g, RB(len + 0.15, 0.55, 0.42, 0.12), ice, 0, 0.28, 0);
    put(g, RB(len + 0.1, 0.1, 0.46, 0.04), snow, 0, 0.6, 0);
    for (let i = 0; i < 3; i++) {
      const ic = put(g, new THREE.ConeGeometry(0.05, 0.22 + hash(i + len) * 0.15, 5), ice, (i - 1) * len * 0.3, 0.45, -0.23, 0, PI);
      ic.rotation.x = PI;
    }
  });
  // 冰洞石拱門
  gatePillars(root, (g) => {
    for (let i = 0; i < 4; i++) {
      const r = put(g, new THREE.IcosahedronGeometry(0.6 - i * 0.06, 0), i % 2 ? rock : rockD, (hash(i) - 0.5) * 0.2, 0.5 + i * 1.0, 0, i);
      r.scale.y = 1.2;
    }
    put(g, new THREE.IcosahedronGeometry(0.45, 0), snow, 0, 4.1, 0, 2).scale.set(1.2, 0.5, 1.1);
  });
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * PI;
    const r = put(root, new THREE.IcosahedronGeometry(0.5, 0), i % 2 ? rock : rockD, GX + Math.cos(a) * (PILLAR_X + 0.1), 3.9 + Math.sin(a) * (PILLAR_X * 0.6), GZ, i);
    r.scale.set(1, 0.9, 1);
    put(root, new THREE.IcosahedronGeometry(0.36, 0), snow, GX + Math.cos(a) * (PILLAR_X + 0.1), 4.3 + Math.sin(a) * (PILLAR_X * 0.6), GZ, i + 1).scale.set(1.2, 0.4, 1.1);
    if (i > 0 && i < 8) {
      const ic = put(root, new THREE.ConeGeometry(0.09, 0.5 + hash(i) * 0.4, 5), ice, GX + Math.cos(a) * (PILLAR_X - 0.2), 3.5 + Math.sin(a) * (PILLAR_X * 0.6) - 0.3, GZ);
      ic.rotation.x = PI;
    }
  }
  // 門口兩個冰雪人像（細 Yeti：身 + 頭 + 角 + 發光眼）
  greeters(root, (g) => {
    put(g, RB(0.9, 0.3, 0.9, 0.08), rockD, 0, 0.15, 0);
    put(g, RB(0.7, 0.85, 0.55, 0.2), fur, 0, 0.75, 0);
    put(g, RB(0.5, 0.45, 0.45, 0.15), fur, 0, 1.4, 0);
    for (const s of [-1, 1]) {
      put(g, RB(0.2, 0.6, 0.22, 0.08), fur, s * 0.45, 0.72, 0);
      const horn = put(g, new THREE.ConeGeometry(0.07, 0.3, 5), ice, s * 0.2, 1.72, 0, 0, 0, -s * 0.5);
      horn.castShadow = true;
      put(g, B(0.08, 0.05, 0.02), iceGlow, s * 0.1, 1.45, 0.23);
    }
  });
  return {
    root,
    anim(t) {
      iceGlow.emissiveIntensity = 1.0 + Math.sin(t * 1.6) * 0.4;
      ice.emissiveIntensity = 0.3 + Math.sin(t * 1.2) * 0.08;
    },
  };
}
const FLOORS = {
  // 🪧 木地板（一條條）+ 邊位積雪 + 中間金色警長星 + 一圈套索
  bounty(ctx, rand) {
    const R = PLOT_R;
    ctx.fillStyle = '#7a5232';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    const W = 0.55;
    for (let y = -R, row = 0; y < R; y += W, row++) {
      for (let x = -R - (row % 2) * 1.3; x < R; ) {
        const len = rnd(rand, 1.6, 3.4);
        const shade = 90 + Math.floor(rand() * 40);
        ctx.fillStyle = `rgb(${shade + 30},${Math.floor(shade * 0.66)},${Math.floor(shade * 0.36)})`;
        ctx.fillRect(x + 0.02, y + 0.02, len - 0.04, W - 0.04);
        ctx.fillStyle = 'rgba(40,20,8,0.25)';
        for (let k = 0; k < 3; k++) ctx.fillRect(x + rand() * len, y + 0.1 + rand() * (W - 0.2), rnd(rand, 0.3, 0.9), 0.025);
        ctx.fillStyle = '#3e2410';
        for (const ex of [x + 0.12, x + len - 0.12]) for (const ey of [y + 0.12, y + W - 0.12]) {
          circle(ctx, ex, ey, 0.03);
          ctx.fill();
        }
        x += len;
      }
    }
    // 邊位積雪
    for (let i = 0; i < 90; i++) {
      const a = rand() * KPI * 2;
      const d = R - rnd(rand, 0.1, 1.3);
      ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.85)' : 'rgba(210,228,245,0.8)';
      blob(ctx, rand, Math.cos(a) * d, Math.sin(a) * d, rnd(rand, 0.3, 0.8));
    }
    // 套索圈
    ctx.strokeStyle = '#d7a86e';
    ctx.lineWidth = 0.12;
    ctx.setLineDash([0.25, 0.08]);
    circle(ctx, 0, 0, 2.6);
    ctx.stroke();
    ctx.setLineDash([]);
    // 金星
    ctx.fillStyle = '#b07800';
    starPath(ctx, 0, 0, 1.75, 0.85, 6);
    ctx.fill();
    ctx.fillStyle = '#ffc93c';
    starPath(ctx, 0, 0, 1.55, 0.75, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe082';
    for (let i = 0; i < 6; i++) {
      const a = -KPI / 2 + (i / 6) * KPI * 2;
      circle(ctx, Math.cos(a) * 1.65, Math.sin(a) * 1.65, 0.2);
      ctx.fill();
    }
    ctx.fillStyle = '#b07800';
    circle(ctx, 0, 0, 0.45);
    ctx.fill();
  },
  // 🔋 深色科技地磚 + 發光電路（glowOnly：淨係畫發光嘅線）
  core(ctx, rand, glowOnly) {
    const R = PLOT_R;
    ctx.fillStyle = glowOnly ? '#000' : '#16202b';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    const T = 1.2;
    if (!glowOnly) {
      for (let x = -R; x < R; x += T) for (let y = -R; y < R; y += T) {
        ctx.fillStyle = (Math.floor(x / T) + Math.floor(y / T)) % 2 ? '#1d2a38' : '#223142';
        ctx.fillRect(x + 0.03, y + 0.03, T - 0.06, T - 0.06);
      }
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 40; i++) {
      let x = Math.round(rnd(rand, -R, R) / T) * T;
      let y = Math.round(rnd(rand, -R, R) / T) * T;
      ctx.strokeStyle = i % 5 === 0 ? '#ffd740' : '#18ffff';
      ctx.lineWidth = 0.07;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        if (rand() < 0.5) x += (rand() < 0.5 ? -1 : 1) * T * Math.ceil(rand() * 2);
        else y += (rand() < 0.5 ? -1 : 1) * T * Math.ceil(rand() * 2);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      circle(ctx, x, y, 0.14);
      ctx.fill();
    }
    // 中間大 Core 圈
    ctx.strokeStyle = '#18ffff';
    ctx.lineWidth = 0.14;
    for (const r of [1.6, 2.4]) {
      circle(ctx, 0, 0, r);
      ctx.stroke();
    }
    ctx.fillStyle = glowOnly ? '#18ffff' : '#0e3a44';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * KPI / 3) * 1.1, Math.sin(i * KPI / 3) * 1.1);
    ctx.closePath();
    ctx.fill();
    if (!glowOnly) {
      ctx.strokeStyle = '#18ffff';
      ctx.lineWidth = 0.1;
      ctx.stroke();
    }
  },
  // 🦶 雪地 + 藍影 + 一行大 Yeti 腳印（由閘口行入去）+ 冰塊
  yeti(ctx, rand) {
    const R = PLOT_R;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.75, '#eef5fc');
    g.addColorStop(1, '#cfe0f0');
    ctx.fillStyle = g;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(160,190,225,0.18)' : 'rgba(255,255,255,0.7)';
      const [x, y] = inDisc(rand);
      blob(ctx, rand, x, y, rnd(rand, 0.5, 1.4));
    }
    // 冰塊
    for (let i = 0; i < 8; i++) {
      const [x, y] = inDisc(rand, R - 1.5);
      ctx.fillStyle = 'rgba(140,210,245,0.55)';
      ctx.beginPath();
      const n = 6;
      const r = rnd(rand, 0.5, 1.1);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * KPI * 2 + rand() * 0.4;
        ctx.lineTo(x + Math.cos(a) * r * rnd(rand, 0.7, 1), y + Math.sin(a) * r * rnd(rand, 0.7, 1));
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 0.04;
      ctx.stroke();
    }
    // 腳印：由北（-y，閘口）彎彎咁行去南
    const foot = (x, y, ang, left) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      if (left) ctx.scale(-1, 1);
      ctx.fillStyle = 'rgba(90,130,180,0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 0.1, 0.32, 0.5, 0, 0, KPI * 2);
      ctx.fill();
      for (let t = 0; t < 4; t++) {
        circle(ctx, -0.24 + t * 0.16, -0.5 - (t === 1 || t === 2 ? 0.05 : 0), 0.1);
        ctx.fill();
      }
      ctx.restore();
    };
    for (let i = 0; i < 12; i++) {
      const u = i / 11;
      const y = -R + 1.2 + u * (R * 2 - 2.4);
      const x = Math.sin(u * KPI * 1.5) * 2.2;
      const ang = Math.cos(u * KPI * 1.5) * 0.5 + KPI;
      foot(x + (i % 2 ? 0.45 : -0.45), y, ang, i % 2 === 0);
    }
  },
};
export const GUNNER_PLOT_SKINS = {
  bounty: { build: bountySkin, floor: FLOORS.bounty, seed: 381, look: { roughness: 0.85 }, ring: '#ffb300' },
  core: { build: coreSkin, floor: FLOORS.core, seed: 382, look: { roughness: 0.45, metalness: 0.2, glow: 1.4, glowMap: true }, ring: '#18ffff' },
  yeti: { build: yetiSkin, floor: FLOORS.yeti, seed: 383, look: { roughness: 0.95 }, ring: '#b3e5fc' },
};
// 揀皮膚面板用嘅資料（gunner: true → 鎖住時顯示「去 Gunner 嘅店買」）
export const GUNNER_PLOT_INFO = [
  { id: 'bounty', emoji: '🪧', name: 'Bounty', gunner: true, text: 'Snowy saloon boards, a wooden fence full of WANTED posters and lanterns.' },
  { id: 'core', emoji: '🔋', name: 'Core', gunner: true, text: 'A glowing tech floor with pulsing core pylons and energy beams.' },
  { id: 'yeti', emoji: '🦶', name: 'Yeti', gunner: true, text: 'An icy cave fence with icicles and giant yeti footprints in the snow.' },
];

// ============================================================================================
// 🔨 PLASMA HAMMER 打飛動物（main.js 之後接；用法同 🪢 Leash 差唔多）：
//   const fling = createPlasmaFling(scene)
//   fling.fling(w.group, fromVec3, toVec3, { onLand: () => { /* 當救援成功：rescue 返 Hub 嗰套 */ } })
//   每格：fling.update(dt)；fling.active = 仲有嘢喺天上飛
// 隻動物沿住一條高高嘅拋物線飛（轉圈 + 紫青色等離子尾巴），起飛嗰下地上有一圈爆開嘅光環
// ============================================================================================
export function createPlasmaFling(scene) {
  const flights = [];
  const N = 90;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const age = new Float32Array(N).fill(99);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const trail = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.7, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.frustumCulled = false;
  scene.add(trail);
  const C = [new THREE.Color(0xb388ff), new THREE.Color(0x18ffff), new THREE.Color(0xffffff)];
  let head = 0;
  const rings = [];
  const ringGeo = new THREE.TorusGeometry(1, 0.08, 6, 40);
  const LIFE = 0.8;
  function puff(p) {
    const i = head;
    head = (head + 1) % N;
    pos.set([p.x + (Math.random() - 0.5) * 0.6, p.y + (Math.random() - 0.5) * 0.6, p.z + (Math.random() - 0.5) * 0.6], i * 3);
    age[i] = 0;
  }
  return {
    get active() {
      return flights.length > 0;
    },
    fling(obj, from, to, { height = null, time = 1.7, onLand = null } = {}) {
      const dist = from.distanceTo(to);
      const ringM = new THREE.MeshBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      const ring = new THREE.Mesh(ringGeo, ringM);
      ring.rotation.x = PI / 2;
      ring.position.copy(from).setY(from.y + 0.2);
      scene.add(ring);
      rings.push({ ring, t: 0 });
      flights.push({ obj, from: from.clone(), to: to.clone(), h: height ?? Math.max(12, dist * 0.35), T: time, t: 0, onLand, spin: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 4) });
    },
    update(dt) {
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        f.t += dt;
        const u = Math.min(1, f.t / f.T);
        const p = _v.lerpVectors(f.from, f.to, u);
        p.y += 4 * f.h * u * (1 - u);
        f.obj.position.copy(p);
        f.obj.rotation.x = f.t * f.spin * 0.6;
        f.obj.rotation.z = f.t * f.spin * 0.25;
        for (let k = 0; k < 3; k++) puff(p);
        if (u >= 1) {
          f.obj.rotation.set(0, f.obj.rotation.y, 0);
          flights.splice(i, 1);
          f.onLand?.(f.obj);
        }
      }
      for (let i = 0; i < N; i++) {
        age[i] += dt;
        const k = Math.max(0, 1 - age[i] / LIFE);
        const c = C[i % 3];
        col.set([c.r * k, c.g * k, c.b * k], i * 3);
        if (k > 0) pos[i * 3 + 1] -= dt * 0.6;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.t += dt;
        const k = r.t / 0.6;
        r.ring.scale.setScalar(0.5 + k * 6);
        r.ring.material.opacity = Math.max(0, 0.9 * (1 - k));
        if (k >= 1) {
          r.ring.removeFromParent();
          r.ring.material.dispose();
          rings.splice(i, 1);
        }
      }
    },
    dispose() {
      trail.removeFromParent();
      geo.dispose();
      trail.material.dispose();
      for (const r of rings) r.ring.removeFromParent();
    },
  };
}

// 🐾 BOUNTY_MODELS_END
