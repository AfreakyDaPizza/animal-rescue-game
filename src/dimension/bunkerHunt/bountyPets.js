// 💥 Gunner 嘅店 Bounty Experiments 寵物 v2（Issue #39：小朋友「make all animals design better they're quite ugly」+
//    「make all pets have a custom animation」）
// 舊款係一舊舊方塊（Hydra 281 件）；而家同 animals30.js 一樣嘅軟軟公仔款：大頭、大眼（識眨，發光眼珠）、面紅、細笑口，
// 保留每隻嘅樣（顏色、冰晶、發光位、服裝），世界大細同以前差唔多（userData.height × scale）。
//   🧪 Experiment #102：藍色冰龍長毛象 BB —— 白鬃毛、冰翼、龍角、發光鼻尖、龍尾冰刺、實驗室頸圈 + #102 牌
//      簽名動作：大力拍翼飛起，噴一口冰霧
//   💥 #001 The Abomination：白藍長毛象 —— 背上一堆發光冰晶、發光頭帶 + 寶石、冰晶象牙、冰鼻尖
//      簽名動作：企起身（後腳）、舉鼻，再「嘭」一聲踏落地，冰晶爆光
//   🌈 #002 Hydra Aurora：深藍龍身 + 五條北極光色長頸、五個公仔龍頭（每個一隻色）
//      簽名動作：五個頭一個接一個仰天「嗷」，北極光閃晒
//   👑 #003 Yeti Duke：有冰羊角嘅雪人公爵 —— 金皇冠、藍絨披風（北極光內襯）、貂皮領、綬帶 + 勳章、權杖 + 發光水晶球
//      簽名動作：舉高權杖（水晶球爆光、閃粉轉快），另一隻手揮手打招呼
// 全部面向 -z；userData.animate(t, moving, info?)（info 係 petAnim.js 俾嘅：簽名動作／跳），userData.height、userData.move
// 轉軸有名（legFL…、neck、head、tail0…、wingL/R、trunk…、eyeL/R），俾 animalMerge 同共用動畫搵
// ⚠️ 唔可以 import rewardModels.js（佢 import 呢度）

import * as THREE from 'three';
import { box, pivot, ball } from '../../modelKit.js';
import { quad, headBox, eyes2, blush2, mouth, nm, SIDE } from '../../animals30.js';
import { cyl, cone, eye, blush, smile, blinkAt, bake, tailChain } from '../../animals20v3.js';
import { specialK, specialP } from '../../petAnim.js';
import { softDot } from '../../rangerTextures.js';

const PI = Math.PI;
const TAU = PI * 2;

// ---------- 共用 ----------
const glowMat = (c, k = 1.6, o = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3, ...o });
const iceMat = (k = 0.45) => new THREE.MeshStandardMaterial({ color: 0xc8f0ff, emissive: 0x29b6f6, emissiveIntensity: k, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.9, flatShading: true });
// 焊完（bake）之後，將某啲「記號色」嘅零件換做自己嘅發光／金屬物料（每隻寵物自己一份，會閃）
function swapMats(g, map) {
  g.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.material.color) return;
    const m = map[o.material.color.getHex()];
    if (m) o.material = m;
  });
}
const crystalBody = new THREE.CylinderGeometry(0.7, 1, 1, 6);
const crystalTip = new THREE.ConeGeometry(0.7, 0.9, 6);
// 一粒冰晶（六角柱 + 尖頂），由 (x,y,z) 向 +y 生
function crystal(parent, x, y, z, r, len, m, rx = 0, rz = 0) {
  const p = pivot(parent, x, y, z);
  p.rotation.set(rx, 0, rz);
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
// ✨ 發光粒子：place(i, t) → [x, y, z, 光度 0–1]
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
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      const c = cs[i % cs.length];
      col[i * 3] = c.r * a;
      col[i * 3 + 1] = c.g * a;
      col[i * 3 + 2] = c.b * a;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  };
}
const hash = (i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// 跳（0–1）
const jumpOf = (info) => (!info || typeof info !== 'object' ? 0 : info.jumpK >= 0 ? Math.sin(Math.min(1, info.jumpK) * PI) : info.state === 'air' ? 1 : 0);
const happyOf = (info) => (info && info.happyK >= 0 ? Math.sin(info.happyK * PI) : 0);
// 以後腳做軸企起身：root 轉 th，再推返上去（後腳唔會插落地）
function rearUp(p, th, zb) {
  p.root.rotation.x = th;
  p.root.position.y += zb * Math.sin(th);
  p.root.position.z = zb - zb * Math.cos(th);
  p.legs[2].hip.rotation.x -= th;
  p.legs[3].hip.rotation.x -= th;
}
// 象鼻：n 節（ball + cyl），最尾嗰節可以換做發光鼻尖；回傳 pivot list（名 trunk、trunk1…）
function trunkChain(head, y, z, R, colors, tipMat) {
  const segs = [];
  let parent = nm(pivot(head, 0, y, z), 'trunk');
  for (let i = 0; i < R.length - 1; i++) {
    const seg = i ? nm(pivot(parent, 0, -0.19, 0), 'trunk' + i) : parent;
    ball(seg, R[i], R[i], R[i], colors(i), 0, 0, 0);
    cyl(seg, R[i], R[i + 1], 0.2, colors(i), 0, -0.1, 0, 12);
    segs.push(seg);
    parent = seg;
  }
  if (tipMat) ball(parent, R[R.length - 1] * 1.15, 0.06, R[R.length - 1] * 1.15, 0, 0, -0.21, 0, tipMat);
  return segs;
}
const TRUNK_REST = [-0.05, 0.04, 0.1, 0.2, 0.42];
function animTrunk(segs, tt, moving, toot) {
  segs.forEach((seg, i) => {
    seg.rotation.x = TRUNK_REST[i] + Math.sin(tt * 1.6 - i * 0.55) * (0.07 + i * 0.03) * (1 - toot) + toot * (0.45 + i * 0.06 + Math.sin(tt * 9 - i) * 0.05);
    seg.rotation.z = Math.sin(tt * 1.1 - i * 0.4) * 0.05 * i + Math.sin(tt * 6.5 - i * 0.5) * 0.08 * i * moving;
  });
}
// 彎彎象牙（三節，向前向下再向上捲）；tipMat = 最尾一節（冰）
function tusk(head, s, y, z, len, color, tipMat) {
  const t1 = pivot(head, s * 0.24, y, z);
  t1.rotation.set(0.9, 0, s * 0.3);
  cyl(t1, 0.065, 0.06, len, color, 0, -len / 2, 0, 10);
  const t2 = pivot(t1, 0, -len, 0);
  t2.rotation.set(0.9, 0, s * -0.35);
  ball(t2, 0.058, 0.058, 0.058, color, 0, 0, 0);
  cyl(t2, 0.055, 0.045, len * 0.85, color, 0, -len * 0.42, 0, 10);
  const t3 = pivot(t2, 0, -len * 0.85, 0);
  t3.rotation.x = 0.8;
  if (tipMat) {
    const c = new THREE.Mesh(crystalTip, tipMat);
    c.scale.set(0.05, 0.24, 0.05);
    c.position.y = -0.1;
    c.rotation.x = PI;
    t3.add(c);
  } else cone(t3, 0.045, 0.18, color, 0, -0.08, 0).rotation.x = PI;
}

// ============================================================================================
// 💥 #001 THE ABOMINATION
// ============================================================================================
export function buildAbomination() {
  const FUR = 0xe3eef8;
  const FUR_B = 0xc3d6ea;
  const FUR_C = 0x9db8d6;
  const HOOF = 0x9fd8ff;
  const TUSK = 0xf4f1e6;
  const IRIS = 0x18fffe; // 記號色 → 發光眼珠
  const BAND = 0x18fffd; // 記號色 → 發光頭帶
  const core = glowMat(0x40c4ff, 2.0, { flatShading: true });
  const core2 = glowMat(0x7c9dff, 1.8, { flatShading: true });
  const ice = iceMat(0.5);
  const band = glowMat(0x18ffff, 2.2);
  const gem = glowMat(0x82b1ff, 2.6, { flatShading: true });
  const irisM = glowMat(0x4dd0e1, 1.1);
  const crystals = [];
  let gemMesh = null;
  let trunk = [];
  let mist = null;
  let tailP = null;
  const g = quad({
    fur: FUR, legH: 0.8, legW: 0.42, legPos: [0.4, -0.46, 0.52], legColor: FUR_B, legOpts: { foot: HOOF, toes: 0xe1f5fe, thigh: FUR, thick: 1.25 },
    body: { w: 1.25, h: 1.1, d: 1.6, y: 1.26 }, belly: FUR_C,
    neck: [1.5, -0.82], headAt: [0.06, -0.12], walkSpeed: 5.5, amp: 0.36, height: 2.6, blink: 0.7, look: 0.22,
    more(p) {
      const B = p.B;
      ball(p.root, 0.52, 0.36, 0.46, FUR, 0, 1.78, -0.3); // 膊頭峰
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ball(p.root, 0.1, 0.24, 0.22, i % 2 ? FUR_B : FUR, s * (B.w / 2 - 0.04), B.y - 0.5, -0.55 + i * 0.37); // 長毛團
      for (let i = 0; i < 3; i++) ball(p.root, 0.2, 0.22, 0.1, i % 2 ? FUR_B : FUR, -0.36 + i * 0.36, B.y - 0.48, B.d / 2 - 0.06);
      for (const l of p.legs) ball(l.hip, 0.3, 0.22, 0.3, FUR, 0, -0.38, 0); // 腳上毛袖
      // 背上發光冰晶群
      const CR = [[0, 1.98, -0.38, 0.17, 0.8, -0.15, 0], [-0.3, 1.86, -0.18, 0.12, 0.55, -0.05, 0.5], [0.3, 1.86, -0.18, 0.13, 0.62, -0.05, -0.5],
        [0, 1.82, 0.18, 0.14, 0.62, 0.15, 0], [-0.36, 1.68, 0.4, 0.1, 0.42, 0.25, 0.65], [0.36, 1.68, 0.4, 0.1, 0.45, 0.25, -0.65], [0, 1.72, 0.6, 0.09, 0.36, 0.5, 0]];
      CR.forEach(([x, y, z, r, len, rx, rz], i) => crystals.push(nm(crystal(p.root, x, y, z, r, len, i % 3 === 1 ? core2 : core, rx, rz), 'crystal' + i)));
      // 頭
      box(p.neck, 0.86, 0.8, 0.5, FUR, 0, -0.04, 0.1, 0.45);
      const H = headBox(p.head, 0.98, 0.9, 0.8, FUR);
      ball(p.head, 0.44, 0.3, 0.38, FUR, 0, 0.42, H.z + 0.04); // 圓圓高頭頂
      for (let i = 0; i < 5; i++) ball(p.head, 0.08, 0.14, 0.08, i % 2 ? 0xffffff : FUR_B, (i - 2) * 0.09, 0.66, H.z + 0.02 + (i % 2) * 0.05).rotation.set(-0.6, 0, (i - 2) * -0.3); // 頭頂軟毛
      box(p.head, 1.0, 0.08, 0.82, BAND, 0, 0.27, H.z, 0.45); // 發光頭帶
      gemMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), gem);
      gemMesh.scale.y = 1.4;
      gemMesh.position.set(0, 0.28, H.fz(0, 0.28) - 0.05);
      p.head.add(gemMesh);
      const fz = H.fz(0, 0);
      ball(p.head, 0.34, 0.28, 0.06, FUR_B, 0, -0.06, fz + 0.03); // 淺色面
      p.eyes = eyes2(p.head, H, 0.23, 0.05, 0.12, { iris: IRIS, lash: 0x5f7fa6, turn: 0.3 });
      blush2(p.head, H, 0.35, -0.13, 0.085);
      mouth(p.head, 0, -0.34, fz + 0.02, 0.045, 0x5f7fa6);
      for (const s of [-1, 1]) {
        const ear = nm(pivot(p.head, s * 0.49, 0.04, H.z + 0.12), 'ear' + SIDE[(s + 1) / 2]); // 細圓耳
        ball(ear, 0.08, 0.22, 0.2, FUR_B, 0, 0, 0);
        ball(ear, 0.03, 0.14, 0.13, 0xb8c9de, s * 0.05, -0.01, -0.02);
        p.ears.push(ear);
        tusk(p.head, s, -0.3, fz + 0.14, 0.32, TUSK, ice); // 冰晶象牙
      }
      trunk = trunkChain(p.head, -0.2, fz + 0.02, [0.18, 0.16, 0.14, 0.12, 0.1, 0.09], (i) => (i % 2 ? FUR_B : FUR), core);
      tailP = nm(pivot(p.root, 0, 1.5, 0.82), 'tail0');
      tailP.rotation.x = 0.4;
      cyl(tailP, 0.04, 0.035, 0.32, FUR_B, 0, -0.16, 0, 8);
      crystal(tailP, 0, -0.32, 0, 0.06, 0.18, core, PI, 0);
      p.tail = [tailP];
      // 冰霧（由背上冰晶升上去）
      mist = sparkles(p.root, 26, [0x84ffff, 0xb3e5fc, 0xffffff, 0x82b1ff], 0.3, (i, t) => {
        const k = (t * 0.18 + hash(i)) % 1;
        const a = hash(i + 9) * TAU;
        const r = 0.2 + hash(i + 3) * 0.55;
        return [Math.cos(a) * r, 2.0 + k * 1.6, 0.05 + Math.sin(a) * r * 1.3, Math.sin(k * PI) * 0.9];
      });
      p.anim = (tt, moving, info) => {
        const sk = specialK(info);
        const sp0 = specialP(info);
        const rear = sp0 < 0 ? 0 : Math.sin(Math.min(1, sp0 / 0.72) * PI) * sk; // 企起身再落返
        const stomp = sp0 > 0.66 && sp0 < 0.92 ? Math.sin(((sp0 - 0.66) / 0.26) * PI) : 0; // 踏地嗰下
        rearUp(p, rear * 0.42, 0.52);
        p.legs[0].hip.rotation.x -= rear * 0.7; // 前腳扒下扒下
        p.legs[1].hip.rotation.x -= rear * (0.5 + Math.sin(tt * 9) * 0.2);
        const toot = Math.max(rear, happyOf(info));
        p.neck.rotation.x -= toot * 0.3;
        animTrunk(trunk, tt, moving, toot);
        p.ears.forEach((e, i) => (e.rotation.y = (i ? -1 : 1) * Math.sin(tt * (2 + toot * 10)) * (0.1 + toot * 0.3)));
        core.emissiveIntensity = 2.0 + Math.sin(tt * 2.2) * 0.6 + stomp * 3;
        core2.emissiveIntensity = 1.8 + Math.sin(tt * 2.2 + 1.7) * 0.6 + stomp * 3;
        band.emissiveIntensity = 2.0 + Math.sin(tt * 3) * 0.6 + stomp * 2;
        irisM.emissiveIntensity = 1.0 + stomp * 1.5;
        gemMesh.rotation.y = tt * 1.5;
        crystals.forEach((c, i) => c.scale.setScalar(1 + Math.sin(tt * 1.6 + i) * 0.04 + stomp * 0.18));
        mist(tt * (1 + stomp * 2));
      };
    },
  });
  swapMats(g, { [IRIS]: irisM, [BAND]: band });
  g.userData.signature = true;
  g.userData.specialDur = 3.6;
  g.userData.fidgets = ['look', 'wiggle', 'sit', 'look', 'stretch']; // 大隻：唔轉圈唔彈
  g.scale.setScalar(2.8); // 同舊款差唔多高（~7 米）
  return g;
}

// ============================================================================================
// 🧪 EXPERIMENT #102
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
// 冰翼：骨 + 半透明膜（波浪邊），向外向後；回傳 pivot（rotation.z 拍）
const wingGeoCache = new Map();
function iceWing(parent, s, x, y, z, span, boneM, membraneM) {
  const root = nm(pivot(parent, x, y, z), 'wing' + (s < 0 ? 'L' : 'R'));
  const key = `${s}|${span}`;
  if (!wingGeoCache.has(key)) {
    const P = [[0, -0.08], [span * 0.45, -0.24], [span, -0.04], [span * 0.86, 0.36], [span * 0.7, 0.26], [span * 0.56, 0.68], [span * 0.4, 0.4], [span * 0.24, 0.72], [span * 0.1, 0.44], [0, 0.48]];
    const shape = new THREE.Shape();
    P.forEach(([px, pz], i) => (i ? shape.lineTo(px, pz) : shape.moveTo(px, pz)));
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(PI / 2);
    if (s < 0) geo.scale(-1, 1, 1);
    wingGeoCache.set(key, geo);
  }
  root.add(new THREE.Mesh(wingGeoCache.get(key), membraneM));
  const bone = (x0, z0, x1, z1, r) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const b = box(root, len, r, r, 0xe3f2fd, (s * (x0 + x1)) / 2, 0.02, (z0 + z1) / 2, 0.45);
    b.material = boneM;
    b.rotation.y = -Math.atan2(z1 - z0, s * (x1 - x0));
  };
  bone(0, -0.08, span * 0.45, -0.24, 0.1);
  bone(span * 0.45, -0.24, span, -0.04, 0.08);
  for (const [px, pz] of [[span * 0.86, 0.36], [span * 0.56, 0.68], [span * 0.24, 0.72]]) bone(span * 0.45, -0.24, px, pz, 0.045);
  return root;
}
export function buildExperiment102() {
  const HIDE = 0x5a8fd0;
  const HIDE_D = 0x3f6eb0;
  const MANE = 0xeef6ff;
  const BELLY = 0xd7ecff;
  const TUSK = 0xfafafa;
  const COLLAR = 0x546e7a;
  const IRIS = 0x80d8fe; // 記號色 → 發光眼珠
  const RING = 0x18fffc; // 記號色 → 頸圈發光線
  const glowIce = glowMat(0x4fc3f7, 2.0, { flatShading: true });
  const ice = iceMat(0.55);
  const boneM = new THREE.MeshStandardMaterial({ color: 0xe3f2fd, roughness: 0.4, emissive: 0x4fc3f7, emissiveIntensity: 0.25 });
  const membrane = new THREE.MeshStandardMaterial({ color: 0x80d8ff, emissive: 0x00b0ff, emissiveIntensity: 0.8, transparent: true, opacity: 0.78, side: THREE.DoubleSide, roughness: 0.2, depthWrite: false });
  const ring = glowMat(0x18ffff, 2.2);
  const irisM = glowMat(0x40c4ff, 1.0);
  let wings = [];
  let trunk = [];
  let breath = null;
  const g = quad({
    fur: HIDE, legH: 0.62, legW: 0.32, legPos: [0.3, -0.38, 0.42], legColor: HIDE, legOpts: { foot: HIDE_D, toes: 0xd6f5ff, thick: 1.2 },
    body: { w: 0.98, h: 0.86, d: 1.26, y: 0.98 }, belly: BELLY,
    neck: [1.18, -0.62], headAt: [0.08, -0.1], walkSpeed: 7, amp: 0.42, height: 1.9, blink: 2.1, look: 0.28, tailSpeed: 2.4,
    more(p) {
      const B = p.B;
      ball(p.root, 0.56, 0.36, 0.42, MANE, 0, 1.36, -0.32); // 膊頭白鬃毛
      for (let i = 0; i < 3; i++) ball(p.root, 0.16, 0.28, 0.14, MANE, -0.3 + i * 0.3, B.y + 0.12, -0.66); // 心口長毛
      for (let i = 0; i < 4; i++) ball(p.root, 0.12, 0.05, 0.14, HIDE_D, (i % 2 ? 0.16 : -0.16), B.y + 0.42, -0.05 + i * 0.16); // 背上龍鱗
      for (let i = 0; i < 4; i++) nm(crystal(p.root, 0, B.y + 0.4, 0.0 + i * 0.16, 0.06 - i * 0.008, 0.26 - i * 0.03, i % 2 ? ice : glowIce, 0.35, 0), 'spike' + i);
      for (const l of p.legs) ball(l.hip, 0.24, 0.16, 0.24, MANE, 0, -0.26, 0);
      wings = [-1, 1].map((s) => iceWing(p.root, s, s * 0.4, 1.42, -0.18, 1.55, boneM, membrane));
      // 龍尾（5 節 + 冰刺 + 發光尾尖）
      p.tail = tailChain(p.root, 0, 1.06, 0.6, 5, 0.22, 0.14, 0.05, (i) => (i % 2 ? HIDE_D : HIDE), -0.12);
      p.tail.forEach((t, i) => {
        nm(t, 'tail' + i);
        if (i % 2 === 0) crystal(t, 0, 0.1, 0.08, 0.035, 0.14, ice, 0.6, 0);
      });
      for (const s of [-1, 1]) crystal(p.tail[4], 0, 0, 0.18, 0.05, 0.24, glowIce, PI / 2, s * 0.6);
      // 頭
      box(p.neck, 0.7, 0.66, 0.44, HIDE, 0, -0.04, 0.08, 0.45);
      box(p.neck, 0.76, 0.12, 0.5, COLLAR, 0, -0.12, 0.06, 0.4, { metalness: 0.7, roughness: 0.3 }); // 實驗室頸圈
      box(p.neck, 0.78, 0.04, 0.52, RING, 0, -0.12, 0.06, 0.3);
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshStandardMaterial({ map: labTagTexture(), roughness: 0.4 }));
      tag.position.set(0, -0.3, -0.21);
      tag.rotation.set(0.15, PI, 0);
      p.neck.add(tag);
      const H = headBox(p.head, 0.84, 0.76, 0.68, HIDE);
      for (let i = 0; i < 3; i++) ball(p.head, 0.12, 0.16, 0.12, MANE, (i - 1) * 0.14, 0.42, H.z + 0.08 + Math.abs(i - 1) * 0.05); // 頭頂白毛
      const fz = H.fz(0, 0);
      ball(p.head, 0.3, 0.24, 0.06, 0x8fc4ff, 0, -0.05, fz + 0.03); // 淺色面
      p.eyes = eyes2(p.head, H, 0.2, 0.06, 0.11, { iris: IRIS, lash: HIDE_D, turn: 0.3 });
      blush2(p.head, H, 0.3, -0.1, 0.07);
      mouth(p.head, 0, -0.28, fz + 0.02, 0.04, HIDE_D);
      for (const s of [-1, 1]) {
        nm(crystal(p.head, s * 0.24, 0.34, H.z + 0.1, 0.06, 0.32, glowIce, 0.7, -s * 0.4), 'horn' + SIDE[(s + 1) / 2]); // 龍角
        const ear = nm(pivot(p.head, s * 0.42, 0.04, H.z + 0.1), 'ear' + SIDE[(s + 1) / 2]);
        ball(ear, 0.06, 0.16, 0.15, HIDE_D, 0, 0, 0);
        p.ears.push(ear);
        tusk(p.head, s, -0.26, fz + 0.12, 0.2, TUSK, ice);
      }
      trunk = trunkChain(p.head, -0.16, fz + 0.02, [0.14, 0.125, 0.11, 0.095, 0.08, 0.07], (i) => (i % 2 ? HIDE_D : HIDE), glowIce);
      // ❄️ 冰霧（由鼻尖噴出嚟）：平時間中噴少少，簽名動作大大口
      let puff = 0;
      breath = sparkles(trunk[trunk.length - 1], 20, [0xe1f5fe, 0x80d8ff, 0xffffff], 0.24, (i, t) => {
        const k = (t * 0.9 + hash(i)) % 1;
        const a = hash(i + 4) * TAU;
        return [Math.cos(a) * k * 0.2, -0.25 - k * 0.9, -k * 0.5 + Math.sin(a) * k * 0.15, puff * Math.sin(k * PI) * 0.9];
      });
      p.anim = (tt, moving, info) => {
        const sk = specialK(info);
        const jk = jumpOf(info);
        const fly = Math.max(sk, jk * 0.6);
        p.root.position.y += sk * (0.45 + Math.sin(tt * 6) * 0.06); // 飛起
        p.legs.forEach((l) => (l.hip.rotation.x += (l.front ? 0.4 : -0.3) * sk)); // 腳垂落嚟
        const flap = Math.sin(tt * (2.2 + moving * 3 + fly * 7));
        wings.forEach((w, i) => {
          const s = i ? 1 : -1;
          w.rotation.z = s * (0.55 + flap * (0.3 + fly * 0.3));
          w.rotation.y = s * -0.3;
          w.rotation.x = 0.25;
        });
        const toot = Math.max(sk, happyOf(info));
        p.neck.rotation.x -= toot * 0.2;
        animTrunk(trunk, tt, moving, toot);
        puff = Math.max(sk, Math.sin(tt * 0.8) > 0.6 ? 0.4 : 0);
        glowIce.emissiveIntensity = 1.8 + Math.sin(tt * 2.6) * 0.6 + sk;
        ring.emissiveIntensity = 2.0 + Math.sin(tt * 5) * 0.8;
        membrane.emissiveIntensity = 0.7 + Math.sin(tt * 1.8) * 0.2 + sk * 0.6;
        breath(tt);
      };
    },
  });
  swapMats(g, { [IRIS]: irisM, [RING]: ring });
  g.userData.signature = true;
  g.scale.setScalar(1.95); // 同舊款差唔多（~3.7 米）
  return g;
}

// ============================================================================================
// 🌈 #002 HYDRA AURORA
// ============================================================================================
const AURORA = [0x1de9b6, 0x18ffff, 0x448aff, 0x9c6cff, 0xf050ff];
export function buildHydraAurora() {
  const HIDE = 0x283593;
  const HIDE_D = 0x1a237e;
  const BELLY = 0xb3e5fc;
  const finMats = AURORA.map((c) => glowMat(c, 1.6, { flatShading: true, transparent: true, opacity: 0.92 }));
  const necks = [];
  let aur = null;
  const g = quad({
    fur: HIDE, legH: 0.56, legW: 0.34, legPos: [0.42, -0.4, 0.48], legColor: HIDE, legOpts: { foot: HIDE_D, thick: 1.25 },
    body: { w: 1.3, h: 0.95, d: 1.5, y: 0.96 }, belly: BELLY,
    neck: [1.2, -0.62], headAt: [0, 0], walkSpeed: 6, amp: 0.38, height: 2.6, blink: 0.4, look: 0.05, tailSpeed: 2,
    more(p) {
      const B = p.B;
      box(p.root, 1.1, 0.7, 0.6, HIDE, 0, 1.12, -0.6, 0.45); // 心口（頸生出嚟嘅位）
      for (let i = 0; i < 4; i++) box(p.root, 0.86, 0.04, 0.2, BELLY, 0, B.y - B.h * 0.5 + 0.05, -0.45 + i * 0.3, 0.3); // 肚紋
      for (let i = 0; i < 5; i++) nm(crystal(p.root, 0, B.y + 0.42, -0.42 + i * 0.24, 0.07, 0.36 - Math.abs(i - 2) * 0.05, finMats[i], 0.45, 0), 'fin' + i); // 背上北極光鰭
      p.tail = tailChain(p.root, 0, 1.0, 0.72, 5, 0.24, 0.18, 0.06, (i) => (i % 2 ? HIDE_D : HIDE), -0.1);
      p.tail.forEach((t, i) => nm(t, 'tail' + i));
      for (const s of [-1, 0, 1]) crystal(p.tail[4], s * 0.05, 0, 0.18, 0.05, 0.3, finMats[s + 2], PI / 2, s * 0.6);
      // 五條頸 + 五個公仔龍頭
      for (let n = 0; n < 5; n++) {
        const u = n / 2 - 1; // -1 … 1
        const color = AURORA[n];
        const base = nm(pivot(p.neck, u * 0.46, -0.05, 0.08 + Math.abs(u) * 0.14), 'neckBase' + n);
        base.rotation.z = -u * 0.62;
        const segs = [];
        let par = base;
        const L = n === 2 ? 0.46 : n % 2 ? 0.42 : 0.36;
        for (let i = 0; i < 3; i++) {
          const q = nm(pivot(par, 0, i ? L : 0, 0), `neck${n}_${i}`);
          const w = 0.19 - i * 0.02;
          ball(q, w, L * 0.75, w, i % 2 ? color : HIDE, 0, L * 0.5, 0);
          segs.push(q);
          par = q;
        }
        const head = nm(pivot(par, 0, L * 0.95, 0), 'head' + n);
        const k = n === 2 ? 1.15 : 1;
        const hs = pivot(head);
        hs.scale.setScalar(k);
        ball(hs, 0.27, 0.24, 0.26, color, 0, 0.06, -0.06); // 圓頭
        ball(hs, 0.17, 0.11, 0.18, color, 0, -0.02, -0.28); // 口鼻
        const jaw = nm(pivot(hs, 0, -0.08, -0.14), 'jaw' + n);
        ball(jaw, 0.15, 0.06, 0.17, BELLY, 0, -0.02, -0.14);
        const eyesN = [-1, 1].map((s, i) => nm(eye(hs, s * 0.13, 0.12, -0.24, 0.085, { iris: color, turn: 0.35 }), `eye${n}${SIDE[i]}`));
        for (const s of [-1, 1]) {
          blush(hs, s * 0.2, 0.0, -0.22, 0.045, s * -0.7);
          crystal(hs, s * 0.12, 0.24, 0.02, 0.035, 0.16, finMats[n], -0.5, -s * 0.4); // 細角
        }
        smile(hs, 0.035, 0.01, 0, -0.05, -0.45);
        necks.push({ base, segs, head, jaw, eyes: eyesN, u, phase: n * 1.37, n });
      }
      aur = sparkles(p.root, 46, AURORA, 0.3, (i, t) => {
        const band = i % 3;
        const uu = hash(i) * 2 - 1;
        const x = uu * 1.4;
        const z = -0.2 + (band - 1) * 0.35 + Math.sin(uu * 3 + t * 0.8 + band * 2) * 0.25;
        const y = 3.0 + hash(i + 7) * 0.7 + Math.sin(uu * 4 - t * 1.4 + band) * 0.1;
        return [x, y, z, (0.25 + 0.6 * Math.max(0, Math.sin(t * (0.6 + hash(i + 2)) + uu * 4 + band * 1.7))) * (1 - hash(i + 7) * 0.6) * (1 + boost)];
      });
      let boost = 0;
      p.anim = (tt, moving, info) => {
        const sp0 = specialP(info);
        const sk = specialK(info);
        const jk = jumpOf(info);
        for (const N of necks) {
          // 簽名動作：一個接一個仰天吼（每個頭自己一段時間）
          const w0 = 0.1 + N.n * 0.13;
          const roar = sp0 < 0 ? 0 : Math.max(0, Math.sin(Math.min(1, Math.max(0, (sp0 - w0) / 0.3)) * PI));
          N.base.rotation.x = 0.12 + Math.sin(tt * 1.1 + N.phase) * 0.06 + roar * 0.15 - jk * 0.25;
          N.segs.forEach((q, i) => {
            q.rotation.x = (i ? -0.22 : 0.05) + Math.sin(tt * 1.1 + N.phase - i * 0.6) * 0.07 * (1 + moving);
            q.rotation.z = Math.sin(tt * 0.9 + N.phase * 1.3 - i * 0.5) * 0.08;
          });
          N.head.rotation.x = 0.25 + Math.sin(tt * 1.3 + N.phase) * 0.1 - roar * 0.8;
          N.head.rotation.y = Math.sin(tt * 0.7 + N.phase * 2) * 0.4 * (1 - roar);
          N.jaw.rotation.x = Math.abs(Math.sin(tt * 1.6 + N.phase)) * 0.06 + roar * 0.6;
          // 眼唔眨（10 粒眼各自壓扁會令焊唔埋，多咗好多 draw call）
          finMats[N.n].emissiveIntensity = 1.4 + Math.sin(tt * 2 + N.n * 1.2) * 0.5 + roar * 2;
        }
        boost = sk * 1.5;
        aur(tt);
      };
    },
  });
  g.userData.signature = true;
  g.userData.specialDur = 3.6;
  g.userData.fidgets = ['look', 'wiggle', 'sit', 'look', 'stretch'];
  g.scale.setScalar(2.55); // 同舊款差唔多（~6.6 米）
  return g;
}

// ============================================================================================
// 👑 #003 YETI DUKE（企住行）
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
  x.fillStyle = '#ffffff';
  for (let i = 0; i < 40; i++) x.fillRect(hash(i) * 64, hash(i + 50) * 128, 1.5, 1.5);
  auroraTex = new THREE.CanvasTexture(c);
  auroraTex.colorSpace = THREE.SRGBColorSpace;
  return auroraTex;
}
export function buildYetiDuke() {
  const FUR = 0xeaf3fb;
  const FUR_B = 0xc9dbee;
  const SKIN = 0x7fa7d9;
  const SKIN_D = 0x4a6ea8;
  const GOLD = 0xffc93d; // 記號色 → 金屬金
  const VELVET = 0x1a237e;
  const ERMINE = 0xfafafa;
  const IRIS = 0x84fffe; // 記號色 → 發光眼珠
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.75, roughness: 0.3, emissive: 0x6b4a00, emissiveIntensity: 0.4 });
  const hornM = new THREE.MeshStandardMaterial({ color: 0xd9f2ff, emissive: 0x4fc3f7, emissiveIntensity: 0.35, roughness: 0.15 });
  const hornTip = glowMat(0x40c4ff, 2.2, { flatShading: true });
  const gem = glowMat(0x2979ff, 2.4, { flatShading: true });
  const orbM = glowMat(0x84ffff, 2.6, { flatShading: true, transparent: true, opacity: 0.95 });
  const irisM = glowMat(0x4dd0e1, 1.1);
  const lining = new THREE.MeshStandardMaterial({ color: 0xffffff, map: auroraLining(), emissive: 0xffffff, emissiveMap: auroraLining(), emissiveIntensity: 0.8, roughness: 0.6, side: THREE.DoubleSide });

  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  // 腳（短短胖胖）
  const legs = [-1, 1].map((s, i) => {
    const hip = nm(pivot(root, s * 0.27, 0.6, 0.02), 'leg' + SIDE[i]);
    box(hip, 0.4, 0.5, 0.42, FUR_B, 0, -0.26, 0, 0.45);
    ball(hip, 0.26, 0.16, 0.26, FUR, 0, -0.08, 0); // 毛邊
    box(hip, 0.38, 0.14, 0.52, SKIN_D, 0, -0.54, -0.06, 0.4); // 大腳板
    for (const tx of [-0.11, 0, 0.11]) cone(hip, 0.03, 0.09, 0xd9f2ff, tx, -0.56, -0.34).rotation.x = -PI / 2;
    return hip;
  });
  // 身
  const torso = nm(pivot(root, 0, 0, 0), 'torso');
  ball(torso, 0.62, 0.62, 0.52, FUR, 0, 1.12, 0);
  ball(torso, 0.4, 0.42, 0.2, FUR_B, 0, 1.08, -0.38); // 心口淺色毛
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) ball(torso, 0.16, 0.22, 0.14, FUR, s * (0.22 + i * 0.22), 0.6, -0.3 + i * 0.12); // 肚底毛團
  const sash = box(torso, 0.16, 1.0, 0.05, VELVET, 0, 1.1, -0.5, 0.3);
  sash.rotation.z = 0.62;
  const medal = nm(pivot(torso, -0.06, 1.12, -0.55), 'medal');
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gold);
  star.scale.set(1, 1, 0.35);
  medal.add(star);
  const mg = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), gem);
  mg.position.z = -0.03;
  medal.add(mg);
  // 貂皮領
  box(torso, 1.16, 0.22, 0.86, ERMINE, 0, 1.6, 0.02, 0.48);
  for (let i = 0; i < 7; i++) box(torso, 0.04, 0.07, 0.03, 0x212121, -0.42 + i * 0.14, 1.58 + (i % 2) * 0.05, -0.43, 0.3);
  // 披風（藍絨 + 北極光內襯 + 金邊）
  const cape = nm(pivot(torso, 0, 1.6, 0.4), 'cape');
  box(cape, 1.1, 1.36, 0.06, VELVET, 0, -0.68, 0.03, 0.2);
  const lin = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.28), lining);
  lin.position.set(0, -0.68, -0.005);
  lin.rotation.y = PI;
  cape.add(lin);
  box(cape, 1.14, 0.12, 0.1, ERMINE, 0, -1.36, 0.03, 0.4);
  for (const s of [-1, 1]) box(cape, 0.06, 1.32, 0.08, GOLD, s * 0.55, -0.68, 0.04, 0.3);
  // 手
  const arms = [-1, 1].map((s, i) => {
    const sh = nm(pivot(torso, s * 0.6, 1.42, 0), 'arm' + SIDE[i]);
    ball(sh, 0.24, 0.22, 0.24, FUR, 0, -0.02, 0); // 毛膊頭
    box(sh, 0.3, 0.62, 0.32, FUR_B, 0, -0.36, 0, 0.45);
    box(sh, 0.32, 0.1, 0.34, GOLD, 0, -0.6, 0, 0.35); // 金手鈪
    ball(sh, 0.18, 0.16, 0.18, SKIN_D, 0, -0.76, -0.02); // 手掌
    sh.rotation.z = s * 0.12;
    return sh;
  });
  // 權杖（右手）
  const scep = nm(pivot(arms[1], 0, -0.76, -0.08), 'scepter');
  scep.rotation.x = -0.35;
  cyl(scep, 0.04, 0.04, 1.2, GOLD, 0, 0.25, 0, 8);
  cyl(scep, 0.09, 0.06, 0.08, GOLD, 0, 0.86, 0, 10);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), orbM);
  orb.position.y = 1.02;
  scep.add(orb);
  for (let i = 0; i < 4; i++) crystal(scep, Math.cos((i * PI) / 2) * 0.09, 0.9, Math.sin((i * PI) / 2) * 0.09, 0.025, 0.13, hornM, Math.sin((i * PI) / 2) * 0.5, -Math.cos((i * PI) / 2) * 0.5);
  // 頭（大大個）
  const neck = nm(pivot(torso, 0, 1.68, -0.02), 'neck');
  const head = nm(pivot(neck), 'head');
  ball(head, 0.54, 0.5, 0.48, FUR, 0, 0.36, 0);
  ball(head, 0.34, 0.28, 0.12, SKIN, 0, 0.3, -0.4); // 藍面
  ball(head, 0.4, 0.1, 0.2, FUR, 0, 0.58, -0.36).rotation.x = 0.3; // 粗眉毛
  const eyes = [-1, 1].map((s, i) => nm(eye(head, s * 0.15, 0.38, -0.48, 0.1, { iris: IRIS, turn: 0.32, lash: SKIN_D }), 'eye' + SIDE[i]));
  for (const s of [-1, 1]) {
    blush(head, s * 0.27, 0.22, -0.43, 0.06, s * -0.7);
    cone(head, 0.022, 0.07, 0xffffff, s * 0.07, 0.17, -0.5); // 細獠牙（向上）
    for (let i = 0; i < 2; i++) ball(head, 0.1, 0.18, 0.14, FUR, s * (0.48 + i * 0.04), 0.2 - i * 0.12, -0.1 + i * 0.1).rotation.z = s * 0.35; // 面頰毛
  }
  ball(head, 0.07, 0.05, 0.05, SKIN_D, 0, 0.28, -0.52); // 鼻
  smile(head, 0.06, 0.014, 0, 0.2, -0.51, SKIN_D);
  // 冰羊角（6 節捲起，尖發光）
  for (const s of [-1, 1]) {
    let par = nm(pivot(head, s * 0.38, 0.62, 0.02), 'horn' + SIDE[(s + 1) / 2]);
    par.rotation.set(0, 0, -s * 0.9);
    for (let i = 0; i < 6; i++) {
      const q = i ? pivot(par, 0, 0.13, 0) : par;
      if (i) q.rotation.set(0.15, 0, -s * 0.5);
      const r = 0.1 - i * 0.012;
      const m = new THREE.Mesh(crystalBody, i >= 4 ? hornTip : hornM);
      m.scale.set(r, 0.15, r);
      m.position.y = 0.07;
      q.add(m);
      par = q;
    }
  }
  // 金皇冠 + 冰晶 + 寶石
  const crown = nm(pivot(head, 0, 0.84, 0), 'crown');
  box(crown, 0.5, 0.1, 0.44, GOLD, 0, 0, 0, 0.3);
  const crownGems = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + PI / 2;
    crystal(crown, Math.cos(a) * 0.2, 0.04, Math.sin(a) * 0.18, 0.045, i === 0 ? 0.26 : 0.16, hornM, Math.sin(a) * -0.15, Math.cos(a) * 0.15);
    const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), gem);
    gm.position.set(Math.cos(a) * 0.25, 0.0, Math.sin(a) * 0.23);
    crown.add(gm);
    crownGems.push(gm);
  }
  bake(g);
  swapMats(g, { [GOLD]: gold, [IRIS]: irisM });
  // 水晶球閃粉
  const _v = new THREE.Vector3();
  let fast = 0;
  const orbit = sparkles(root, 20, [0x84ffff, 0xffffff, 0x82b1ff, 0x64ffda], 0.2, (i, t) => {
    orb.updateWorldMatrix(true, false);
    const a = hash(i) * TAU + t * (1 + hash(i + 1)) * (1 + fast * 3);
    const r = 0.25 + hash(i + 2) * 0.25 + fast * 0.2;
    const pnt = _v.set(Math.cos(a) * r, Math.sin(t * 2 + i) * 0.2, Math.sin(a) * r).applyMatrix4(orb.matrixWorld);
    root.worldToLocal(pnt);
    return [pnt.x, pnt.y, pnt.z, (0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i))) * (1 + fast)];
  });
  g.userData.animate = (t, moving = 0, info) => {
    const sk = specialK(info);
    const sp0 = specialP(info);
    const jk = jumpOf(info);
    const hk = happyOf(info);
    const sp = 6;
    const a = Math.sin(t * sp);
    legs[0].rotation.x = a * 0.55 * moving - jk * 0.6;
    legs[1].rotation.x = -a * 0.55 * moving - jk * 0.3;
    torso.position.y = Math.abs(a) * 0.05 * moving + Math.sin(t * 1.6) * 0.02;
    torso.rotation.y = a * 0.06 * moving;
    torso.rotation.z = a * 0.05 * moving; // 胖胖咁左右擺
    // 左手：行路擺手 / 簽名動作揮手
    const wave = sk * (sp0 > 0.25 ? 1 : 0);
    arms[0].rotation.x = -a * 0.45 * moving + Math.sin(t * 1.6) * 0.05 + wave * 2.5 + jk * 1.2 + hk * 1.5;
    arms[0].rotation.z = -0.12 - wave * (0.3 + Math.sin(t * 10) * 0.35);
    // 右手：揸住權杖；簽名動作舉高
    const lift = sk;
    arms[1].rotation.x = a * 0.22 * moving + 0.1 + lift * 2.7 + jk * 0.8;
    arms[1].rotation.z = 0.12 + lift * 0.15;
    scep.rotation.x = -0.35 - lift * 2.6 - jk * 0.8; // 隻手舉起都係權杖頭向上
    cape.rotation.x = 0.12 + Math.sin(t * 2.1) * 0.04 + moving * 0.3 + jk * 0.4;
    head.rotation.y = Math.sin(t * 0.55) * 0.25 * (1 - moving) * (1 - sk);
    head.rotation.x = Math.sin(t * 1.6) * 0.04 - sk * 0.15;
    const bl = blinkAt(t, 1.3);
    eyes.forEach((e) => (e.scale.y = hk > 0.3 ? 0.3 : bl));
    fast = sk;
    hornTip.emissiveIntensity = 2.0 + Math.sin(t * 2.4) * 0.6;
    orbM.emissiveIntensity = 2.4 + Math.sin(t * 3) * 0.8 + sk * 3;
    orb.rotation.set(t * 0.8, t * 1.3 * (1 + sk * 4), 0);
    medal.rotation.y = Math.sin(t * 1.4) * 0.3;
    crownGems.forEach((m, i) => (m.rotation.y = t * 2 + i));
    gem.emissiveIntensity = 2.2 + Math.sin(t * 4) * 0.8;
    orbit(t);
  };
  g.userData.height = 2.62;
  g.userData.move = 'walk';
  g.userData.signature = true;
  g.userData.gait = 'waddle'; // 胖胖雪人公爵：左右搖住行
  g.scale.setScalar(2.05); // 同舊款差唔多（~5.4 米）
  return g;
}
