// ❄️ Biome 8 Winter Tundra 嘅 8 隻寵物（小朋友 Issue #25，2026-11-29）：方塊（Roblox）風格
// 2026-11-29 第二版：小朋友話第一版「UGLY」→ 全部重做，多啲細節：幾隻色嘅毛（上光下深）、一撮撮長毛、
// 有形狀嘅耳／翼／羽毛（slab）、可愛嘅臉（眼有反光、眉、嘴）、發光位唔好太多
// Mammoth（Common）、Flurry Hare（Rare）、Frostwing Owl（Rare，識飛）、Tundra Ox（Epic）、Snowy Wyvern（Epic，識飛）、
// Glacier Emperor（Legendary）、Glacierhorn Rhino（Mythic，跟小朋友張圖：成隻冰晶）、
// Glaciernorath（Eternal，小朋友：係一隻好大好大嘅冰霸王龍（兩隻腳），跟張圖：六角形發光頭甲 + 鑽石、彎月形大角、
//   觸手、一排排冰牙、發光間條、冰爪、尖刺長尾；「crazy frozen effects」「sometimes roars like a king」）
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move

import * as THREE from 'three';
import { specialK } from './petAnim.js'; // 🐾 Issue #39：簽名動作
import { liveEyes, blink, sig, sp, bump, jumpK, smooth, puffs } from './petKit39.js'; // 🐾 Issue #39：識眨眼大眼 + 簽名動作
import { box, pivot, material, slab, cuteEyes, ball, BLACK } from './modelKit.js';
import { quad, headBox, eyes2, blush2, mouth, earPoint, nm, SIDE } from './animals30.js'; // 🐾 Issue #39 第 2 階段：Mammoth／Tundra Ox 公仔款
import { cyl, cone as cone3, INK } from './animals20v3.js';

const PI = Math.PI;
// 自己一份會閃嘅發光物料
const glowMat = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
// 冰晶物料（半透明、平面陰影，有少少自己發光）
const iceMat = (color = 0x9fd8ff, k = 0.35, opacity = 0.9, emissive = 0x2196f3) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: k, roughness: 0.12, metalness: 0.1, transparent: opacity < 1, opacity, flatShading: true });
function mbox(parent, w, h, d, m, x, y, z, round = 0.2) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m;
  return mesh;
}
function cone(parent, r, h, mOrColor, x, y, z, rx = 0, rz = 0, seg = 5) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mOrColor.isMaterial ? mOrColor : material(mOrColor, { flatShading: true }));
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}
const shardGeo = new THREE.OctahedronGeometry(1, 0);
function shard(parent, x, y, z, w, len, m, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(shardGeo, m.isMaterial ? m : material(m, { flatShading: true }));
  mesh.scale.set(w, len, w * 0.75);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
// 六角冰柱（水晶）：底喺 (x, y, z)，向 rot 方向生長
const prismGeo = new THREE.CylinderGeometry(0.7, 1, 1, 6);
const prismTipGeo = new THREE.ConeGeometry(0.7, 0.8, 6);
function crystal(parent, x, y, z, r, len, m, rx = 0, rz = 0) {
  const p = pivot(parent, x, y, z);
  p.rotation.set(rx, 0, rz);
  const body = new THREE.Mesh(prismGeo, m);
  body.scale.set(r, len, r);
  body.position.y = len / 2;
  body.castShadow = true;
  p.add(body);
  const tip = new THREE.Mesh(prismTipGeo, m);
  tip.scale.set(r, r * 1.6, r);
  tip.position.y = len + r * 0.64;
  p.add(tip);
  return p;
}
function walkLegs(legs, t, moving, speed = 7, amp = 0.5) {
  const sw = Math.sin(t * speed) * amp * moving;
  legs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw));
}
// 一圈長毛（長方形周圍一撮撮向下垂、尾向外翻、尾段收尖）：hw/hd = 半闊／半深，y = 由邊度垂落
// 每撮闊窄、長短、角度都唔同（唔好似琴鍵），一前一後兩層
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
function skirt(parent, hw, hd, y, len, w, colors, step = 0.2, tilt = 0.14, seed = 0) {
  const pts = [];
  for (let x = -hw; x <= hw + 1e-6; x += step) pts.push([x, -hd, 0, -1], [x, hd, 0, 1]);
  for (let z = -hd + step; z < hd - 1e-6; z += step) pts.push([-hw, z, -1, 0], [hw, z, 1, 0]);
  return pts.map(([x, z, nx, nz], i) => {
    const r1 = hash(i + seed);
    const r2 = hash(i * 3 + 7 + seed);
    const l = len * (0.85 + r1 * 0.3);
    const ww = w * (0.9 + r2 * 0.3);
    const out = (i % 2) * 0.03;
    const p = pivot(parent, x + nx * out, y, z + nz * out);
    p.rotation.set(-nz * (tilt + r2 * 0.04), 0, nx * (tilt + r2 * 0.04));
    const c = colors[(i + Math.floor(r1 * 2)) % colors.length];
    // 闊闊一片（疊住隔籬嗰片，好似瓦片）+ 尾段收尖
    const shingle = box(p, ww, l * 0.8, 0.14, c, 0, -l * 0.4, 0, 0.45);
    shingle.rotation.y = nx ? PI / 2 : 0;
    const tip = box(p, ww * 0.55, l * 0.3, 0.12, c, (r2 - 0.5) * 0.05, -l * 0.84, 0, 0.45);
    tip.rotation.y = shingle.rotation.y;
    return p;
  });
}
// 一團會飄嘅細粒（雪花／冰屑），local 座標；回傳 update(t, k)
function sparkleCloud(parent, n, { color = 0xe1f5fe, size = 0.08, r = 1, h = 1.5, y0 = 0, speed = 0.4, swirl = 1, down = false } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: i * 2.399, k: (i * 0.618) % 1, s: 0.6 + ((i * 7) % 5) / 6, rr: 0.4 + ((i * 13) % 7) / 10 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, pm);
  pts.frustumCulled = false;
  pts.castShadow = false;
  parent.add(pts);
  return (t, boost = 0) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const k = (s.k + t * speed * s.s) % 1;
      const a = s.a + t * swirl * s.s;
      const rr = r * s.rr * (1 + boost * 0.8);
      pos[i * 3] = Math.cos(a) * rr;
      pos[i * 3 + 1] = y0 + (down ? 1 - k : k) * h;
      pos[i * 3 + 2] = Math.sin(a) * rr;
    }
    geo.attributes.position.needsUpdate = true;
    pm.opacity = 0.85 + boost * 0.15;
  };
}
// 圓形外框（耳仔、腳掌）
const oval = (w, h, n = 10) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * PI * 2) * w, Math.sin((i / n) * PI * 2) * h]);

// ================= Mammoth（Common）：毛茸茸嘅長毛象 BB =================
// Issue #39 第 2 階段：改用 animals30.js 嘅公仔款（大頭大眼、識眨眼、面紅），長毛用幾嚿大毛團（焊埋）代替以前 100 幾條細毛
// 簽名動作：好似大象咁舉高象鼻「吹喇叭」，細耳仔拍下拍下
export function buildMammothModel() {
  const FUR = 0x8a5634;
  const FUR_D = 0x603a23;
  const FUR_L = 0xa8704a;
  const FUR_T = 0xc38c5e;
  const SKIN = 0x4a2f20;
  const TUSK = 0xfff3dc;
  const SNOW = 0xf7fbff;
  const REST = [-0.05, 0.04, 0.1, 0.2, 0.42];
  const g = quad({
    fur: FUR, legH: 0.74, legW: 0.38, legPos: [0.36, -0.42, 0.48], legColor: SKIN, legOpts: { foot: 0x3a2418, toes: TUSK, thigh: FUR_D, thick: 1.2 },
    body: { w: 1.12, h: 0.98, d: 1.44, y: 1.14 }, belly: FUR_D,
    neck: [1.36, -0.74], headAt: [0.06, -0.12], walkSpeed: 6.5, amp: 0.38, height: 2.0, blink: 1.1, look: 0.25,
    more(p) {
      const B = p.B;
      ball(p.root, 0.46, 0.34, 0.42, FUR_L, 0, 1.6, -0.3); // 膊頭峰
      ball(p.root, 0.3, 0.12, 0.3, FUR_T, 0, 1.86, -0.3);
      ball(p.root, 0.36, 0.09, 0.42, SNOW, 0, 1.66, 0.2); // 背上一堆雪
      ball(p.root, 0.2, 0.08, 0.2, SNOW, 0.12, 1.72, 0.05);
      ball(p.root, 0.18, 0.07, 0.16, SNOW, 0.05, 1.92, -0.32);
      // 長毛團：身兩邊、前後一嚿嚿垂落嚟（兩隻色，焊埋）
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) ball(p.root, 0.12, 0.34, 0.2, i % 2 ? FUR_D : 0x6e4329, s * (B.w / 2 - 0.02), B.y - 0.42, -0.56 + i * 0.28);
      for (let i = 0; i < 4; i++) ball(p.root, 0.2, 0.3, 0.12, i % 2 ? FUR_D : 0x6e4329, -0.36 + i * 0.24, B.y - 0.4, B.d / 2 - 0.04);
      for (const l of p.legs) ball(l.hip, 0.26, 0.2, 0.26, FUR, 0, -0.36, 0); // 腳上毛邊
      // 頭
      box(p.neck, 0.82, 0.74, 0.5, FUR, 0, -0.04, 0.1, 0.45);
      const H = headBox(p.head, 0.88, 0.84, 0.74, FUR);
      ball(p.head, 0.38, 0.28, 0.32, FUR_L, 0, 0.4, H.z + 0.04); // 圓圓高頭頂
      for (let i = 0; i < 5; i++) ball(p.head, 0.07, 0.13, 0.07, i % 2 ? FUR_T : FUR_L, (i - 2) * 0.08, 0.62, H.z + 0.02 + (i % 2) * 0.05).rotation.set(-0.6, 0, (i - 2) * -0.3); // 頭頂軟毛
      const fz = H.fz(0, 0);
      ball(p.head, 0.3, 0.28, 0.06, 0x9c6743, 0, -0.02, fz + 0.03); // 淺色面
      p.eyes = eyes2(p.head, H, 0.21, 0.1, 0.1, { iris: 0x4e342e, lash: SKIN, turn: 0.3 });
      blush2(p.head, H, 0.32, -0.08, 0.075);
      mouth(p.head, 0, -0.3, fz + 0.02, 0.04, SKIN);
      for (const s of [-1, 1]) {
        const ear = nm(pivot(p.head, s * 0.44, 0.06, H.z + 0.1), 'ear' + SIDE[(s + 1) / 2]); // 細圓耳（保暖）
        ball(ear, 0.07, 0.2, 0.18, FUR_D, 0, 0, 0);
        ball(ear, 0.03, 0.13, 0.12, 0x8c5a52, s * 0.05, -0.01, -0.02);
        p.ears.push(ear);
        // 長長彎象牙：向前向下再向上捲
        const t1 = nm(pivot(p.head, s * 0.24, -0.3, fz + 0.12), 'tusk');
        t1.rotation.set(0.9, 0, s * 0.3);
        ball(t1, 0.1, 0.08, 0.1, FUR_D, 0, 0.02, 0);
        cyl(t1, 0.07, 0.065, 0.3, TUSK, 0, -0.15, 0, 10);
        const t2 = pivot(t1, 0, -0.3, 0);
        t2.rotation.set(0.9, 0, s * -0.35);
        ball(t2, 0.062, 0.062, 0.062, TUSK, 0, 0, 0);
        cyl(t2, 0.06, 0.05, 0.26, TUSK, 0, -0.13, 0, 10);
        const t3 = pivot(t2, 0, -0.26, 0);
        t3.rotation.x = 0.8;
        ball(t3, 0.05, 0.05, 0.05, TUSK, 0, 0, 0);
        cone3(t3, 0.05, 0.2, TUSK, 0, -0.1, 0).rotation.x = PI;
      }
      // 象鼻：5 節（有毛），尾段向前捲，粉紅鼻尖
      const R = [0.17, 0.15, 0.13, 0.11, 0.09, 0.08];
      p.trunk = [];
      let parent = nm(pivot(p.head, 0, -0.18, fz + 0.02), 'trunk');
      for (let i = 0; i < 5; i++) {
        const seg = i ? nm(pivot(parent, 0, -0.19, 0), 'trunk' + i) : parent;
        ball(seg, R[i], R[i], R[i], i % 2 ? FUR : 0x92603c, 0, 0, 0);
        cyl(seg, R[i], R[i + 1], 0.2, i % 2 ? FUR : 0x92603c, 0, -0.1, 0, 12);
        if (i === 4) ball(seg, 0.09, 0.05, 0.09, 0xd99a90, 0, -0.21, 0);
        p.trunk.push(seg);
        parent = seg;
      }
      const t = nm(pivot(p.root, 0, 1.38, 0.74), 'tail0');
      t.rotation.x = 0.4;
      cyl(t, 0.035, 0.03, 0.3, FUR_D, 0, -0.15, 0, 8);
      ball(t, 0.08, 0.1, 0.08, SKIN, 0, -0.34, 0);
      p.tail = [t];
      p.anim = (tt, moving, info) => {
        const sp = specialK(info);
        const toot = Math.max(sp, info?.happyK >= 0 ? Math.sin(info.happyK * PI) : 0);
        p.neck.rotation.x -= toot * 0.25;
        p.trunk.forEach((seg, i) => {
          seg.rotation.x = REST[i] + Math.sin(tt * 1.6 - i * 0.55) * (0.07 + i * 0.03) * (1 - toot) + toot * (0.45 + i * 0.06 + Math.sin(tt * 9 - i) * 0.05);
          seg.rotation.z = Math.sin(tt * 1.1 - i * 0.4) * 0.05 * i + Math.sin(tt * 6.5 - i * 0.5) * 0.08 * i * moving;
        });
        p.ears.forEach((e, i) => (e.rotation.y = (i ? -1 : 1) * Math.sin(tt * (2 + toot * 10)) * (0.1 + toot * 0.3)));
      };
    },
  });
  g.userData.signature = true; // 🐾 Issue #39：簽名動作（舉鼻吹喇叭）
  g.scale.setScalar(1.9); // ❄️ 小朋友：Tundra 寵物要大隻啲
  return g;
}

// ================= Flurry Hare（Rare）：雪白北極兔，跳嗰陣有閃閃雪花 =================
export function buildFlurryHareModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const W = 0xf9fcff;
  const W2 = 0xe4edf6;
  const SH = 0xcbd9e8;
  const ICE = glowMat(0x7fd8ff, 0.9);
  const body = pivot(root, 0, 0.52, 0.05);
  body.rotation.x = -0.28; // 坐得高高（前面翹起）
  ball(body, 0.38, 0.37, 0.5, W, 0, 0, 0.04);
  ball(body, 0.3, 0.3, 0.36, W2, 0, -0.08, -0.14); // 肚
  ball(body, 0.32, 0.14, 0.42, SH, 0, -0.26, 0.04); // 底陰影
  for (let i = 0; i < 3; i++) ball(body, 0.12, 0.1, 0.08, W, (i - 1) * 0.11, -0.02 - (i % 2) * 0.05, -0.42); // 心口絨毛
  ball(body, 0.14, 0.14, 0.13, 0xffffff, 0, 0.12, 0.54); // 棉花尾
  // 頭
  const head = pivot(root, 0, 0.98, -0.33);
  ball(head, 0.28, 0.26, 0.27, W, 0, 0, 0);
  ball(head, 0.16, 0.12, 0.12, W2, 0, -0.1, -0.2); // 嘴
  for (const s of [-1, 1]) {
    ball(head, 0.14, 0.12, 0.12, W, s * 0.16, -0.08, -0.12); // 胖面珠
    for (let k = 0; k < 3; k++) cone(head, 0.035, 0.12, W, s * (0.27 + k * 0.01), -0.12 - k * 0.04, -0.08 + k * 0.03, 0, s * (1.3 + k * 0.2)); // 面頰絨毛尖
    box(head, 0.22, 0.012, 0.012, 0xb0bec5, s * 0.2, -0.1, -0.27, 0).rotation.z = s * (0.1 - 0.1); // 鬚
    box(head, 0.2, 0.012, 0.012, 0xb0bec5, s * 0.19, -0.13, -0.26, 0).rotation.z = s * -0.18;
    box(head, 0.07, 0.04, 0.02, 0xf8bbd0, s * 0.17, -0.07, -0.24, 0.45); // 面紅
  }
  box(head, 0.07, 0.05, 0.04, 0xf48fb1, 0, -0.04, -0.3, 0.4); // 鼻
  box(head, 0.02, 0.05, 0.02, 0x9e7a85, 0, -0.1, -0.3, 0.2);
  const eyes = liveEyes(head, 0.13, 0.05, -0.245, 0.14, { iris: 0x29b6f6 });
  // 長耳：白色 + 淺藍耳窩 + 冰藍發光耳尖，微微向後彎
  const EAR = [[0, 0], [0.1, 0.06], [0.12, 0.3], [0.1, 0.52], [0.05, 0.66], [0, 0.7], [-0.05, 0.66], [-0.1, 0.52], [-0.12, 0.3], [-0.1, 0.06]];
  const EAR_IN = EAR.map(([x, y]) => [x * 0.55, 0.06 + y * 0.78]);
  const EAR_TIP = [[0.1, 0.5], [0.06, 0.65], [0, 0.71], [-0.06, 0.65], [-0.1, 0.5], [0, 0.55]];
  const bend = (x, y) => 0.18 * y * y;
  const ears = [-1, 1].map((s) => {
    const ear = pivot(head, s * 0.11, 0.18, 0.05);
    ear.rotation.set(0.2, 0, s * -0.16);
    slab(ear, EAR, 0.06, W, { key: 'fh-ear', bevel: 0.025, bend });
    slab(ear, EAR_IN, 0.02, 0xc4e4fa, { key: 'fh-ear-in', bevel: 0.01, bend: (x, y) => bend(x, y) - 0.035 });
    slab(ear, EAR_TIP, 0.075, 0, { key: 'fh-ear-tip', bevel: 0.02, bend: (x, y) => bend(x, y), extra: ICE });
    return ear;
  });
  // 腳：前腳細、後腳大（長腳掌）
  const legs = [];
  for (const s of [-1, 1]) {
    const f = pivot(root, s * 0.15, 0.36, -0.3);
    box(f, 0.11, 0.34, 0.11, W, 0, -0.16, 0, 0.45);
    box(f, 0.13, 0.07, 0.17, W2, 0, -0.33, -0.03, 0.45);
    const b = pivot(root, s * 0.23, 0.42, 0.24);
    ball(b, 0.15, 0.2, 0.22, W, 0, -0.06, 0.02); // 大髀
    box(b, 0.15, 0.08, 0.44, W2, 0, -0.37, -0.1, 0.45); // 大後腳掌
    box(b, 0.13, 0.03, 0.3, SH, 0, -0.41, -0.08, 0.4);
    legs.push(f, b);
  }
  // 跳嗰陣嘅雪花（向下飄、跟身）
  const flakes = pivot(root, 0, 0.05, 0.25);
  const sparkle = sparkleCloud(flakes, 22, { color: 0xb3e5fc, size: 0.07, r: 0.6, h: 1.0, speed: 0.45, swirl: 0.6, down: true });
  g.userData.animate = (t, moving, info) => {
    const sg = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const hop = Math.max(0, Math.sin(t * 9)) * moving;
    root.position.y = hop * 0.32 + Math.abs(Math.sin(t * 2)) * 0.015;
    root.rotation.x = -hop * 0.22;
    legs.forEach((l, i) => (l.rotation.x = (i % 2 ? 0.7 : -0.5) * hop));
    ears.forEach((e, i) => (e.rotation.x = 0.2 + Math.sin(t * 3 + i) * 0.08 + hop * 0.35));
    head.rotation.y = Math.sin(t * 1.1) * 0.25 * (1 - moving);
    head.rotation.x = Math.max(0, Math.sin(t * 5)) ** 12 * 0.06; // 鼻郁郁
    sparkle(t, moving);
    ICE.emissiveIntensity = 0.7 + Math.sin(t * 3) * 0.3;
    // 🐰 簽名動作：後腳「咚咚」拍地兩下，再跳高、半空轉一個圈，雪花閃粉爆出嚟
    const thump = k < 0 ? 0 : bump(k, 0.02, 0.45);
    const leap = k < 0 ? 0 : bump(k, 0.45, 0.95);
    if (thump > 0) [1, 3].forEach((i) => (legs[i].rotation.x = Math.max(0, Math.sin(t * 14)) * 0.6 * thump));
    root.position.y += leap * 0.7;
    root.rotation.y = k < 0 ? 0 : smooth((k - 0.5) / 0.4) * Math.PI * 2;
    if (leap > 0) legs.forEach((l, i) => (l.rotation.x = (i % 2 ? -0.8 : 0.6) * leap));
    ears.forEach((e) => (e.rotation.x += leap * 0.5 + jk * 0.4));
    if (sg > 0) sparkle(t * 2, 1);
    blink(eyes, t, 0.9);
  };
  g.userData.move = 'walk';
  g.userData.height = 1.55;
  g.scale.setScalar(1.2); // ❄️ 小朋友：Tundra 寵物要大隻啲
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  return g;
}

// ================= Frostwing Owl（Rare，識飛）：雪鴞，冰晶翼尖、發冰藍光嘅眼 =================
export function buildFrostwingOwlModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const W = 0xf9fcff;
  const W2 = 0xe5edf5;
  const SPOT = 0x7b8fa6;
  const cryst = iceMat(0xbfeaff, 0.7, 0.9);
  const eyeM = glowMat(0x4fc3f7, 1.4);
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.44, 0.5, 0.4, W, 0, -0.02, 0.03);
  ball(body, 0.36, 0.42, 0.22, W2, 0, -0.06, -0.16); // 心口（胖胖）
  ball(body, 0.36, 0.14, 0.32, 0xd5e0ec, 0, -0.42, 0.03); // 底陰影
  // 心口 V 形斑紋（貼住個波波面）
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3 - (r % 2); c++) {
    const x = (c - (2 - (r % 2)) / 2) * 0.17;
    const y = 0.14 - r * 0.15;
    const z = -0.16 - 0.22 * Math.sqrt(Math.max(0, 1 - (x / 0.36) ** 2 - ((y + 0.06) / 0.42) ** 2)) - 0.005;
    for (const s of [-1, 1]) {
      const v = box(body, 0.06, 0.022, 0.02, SPOT, x + s * 0.025, y, z, 0.3);
      v.rotation.z = s * 0.5;
    }
  }
  const head = pivot(body, 0, 0.7, -0.02);
  box(head, 0.8, 0.62, 0.7, W, 0, 0, 0, 0.5);
  // 面盤：兩個圓碟（淺灰邊）
  for (const s of [-1, 1]) {
    ball(head, 0.2, 0.2, 0.05, 0xeef3f8, s * 0.17, 0.02, -0.34);
    ball(head, 0.12, 0.12, 0.03, 0, s * 0.17, 0.02, -0.375, eyeM); // 發光眼
    ball(head, 0.06, 0.07, 0.02, BLACK, s * 0.17, 0.01, -0.395);
    ball(head, 0.025, 0.025, 0.01, 0xffffff, s * 0.17 + 0.04, 0.06, -0.405);
    const brow = box(head, 0.2, 0.05, 0.05, 0xd2dce8, s * 0.17, 0.2, -0.36, 0.4);
    brow.rotation.z = s * -0.25;
    cone(head, 0.07, 0.18, W, s * 0.3, 0.33, -0.05, -0.3, s * -0.5); // 細耳羽
  }
  cone(head, 0.06, 0.14, 0x37474f, 0, -0.12, -0.38, -PI / 2 - 0.6, 0, 4); // 勾嘴
  for (let i = 0; i < 5; i++) box(head, 0.06, 0.025, 0.02, SPOT, -0.2 + i * 0.1, 0.28, -0.1 + (i % 2) * 0.12, 0.3); // 頭頂細斑
  // 翼：攤開 = 打橫（沿 x），收埋 = 垂落身邊
  const wings = [-1, 1].map((s) => {
    const w = pivot(body, s * 0.36, 0.25, 0.04);
    box(w, 0.8, 0.12, 0.7, W, s * 0.4, 0, 0.02, 0.45); // 覆羽
    box(w, 0.7, 0.06, 0.5, W2, s * 0.42, -0.06, 0.05, 0.45);
    for (let i = 0; i < 6; i++) box(w, 0.1, 0.03, 0.06, SPOT, s * (0.15 + i * 0.11), 0.065, -0.18 + (i % 3) * 0.16, 0.3);
    // 主羽：一條條，越出越長，冰晶尖
    for (let i = 0; i < 7; i++) {
      const len = 0.5 + i * 0.08;
      const f = pivot(w, s * (0.12 + i * 0.12), -0.01, 0.25);
      f.rotation.y = s * (0.2 - i * 0.08);
      box(f, 0.11, 0.05, len, i % 2 ? W2 : W, 0, 0, len / 2, 0.4);
      box(f, 0.11, 0.055, 0.06, SPOT, 0, 0.01, len * 0.6, 0.3);
      if (i >= 3) shard(f, 0, 0, len + 0.08, 0.05, 0.13, cryst, PI / 2);
    }
    shard(w, s * 0.98, 0, -0.08, 0.07, 0.22, cryst, 0, 0, s * PI / 2);
    shard(w, s * 0.9, 0, 0.14, 0.06, 0.17, cryst, 0, 0, s * PI / 2.3);
    return { w, s };
  });
  // 毛毛腳 + 黑爪
  const feet = [-1, 1].map((s) => {
    const f = pivot(body, s * 0.17, -0.46, -0.08);
    box(f, 0.18, 0.16, 0.22, W, 0, -0.04, 0, 0.45);
    for (let c = -1; c <= 1; c++) cone(f, 0.025, 0.1, 0x37474f, c * 0.055, -0.1, -0.13, -PI / 2);
    return f;
  });
  const tail = pivot(body, 0, -0.3, 0.38);
  for (let i = -2; i <= 2; i++) {
    const f = pivot(tail, i * 0.07, 0, 0);
    f.rotation.y = i * 0.15;
    box(f, 0.09, 0.04, 0.34, i % 2 ? W2 : W, 0, 0, 0.15, 0.4);
  }
  const trail = pivot(root, 0, -0.9, 0.25);
  const frost = sparkleCloud(trail, 16, { color: 0xb3e5fc, size: 0.06, r: 0.5, h: 0.9, speed: 0.5, swirl: 0.5, down: true });
  const FLY_Y = 1.35;
  g.userData.animate = (t, moving, info) => {
    const sg = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const flying = g.userData.flying !== false;
    if (flying) {
      root.position.y = FLY_Y + Math.sin(t * 2.6) * 0.15;
      wings.forEach(({ w, s }) => {
        w.rotation.z = s * (0.3 + Math.sin(t * 6) * 0.6);
        w.rotation.y = 0;
      });
      feet.forEach((f) => (f.rotation.x = 0.6));
      body.rotation.x = 0.12;
    } else {
      root.position.y = 0.62 + Math.abs(Math.sin(t * 6)) * 0.04 * moving;
      wings.forEach(({ w, s }) => {
        w.rotation.z = s * -1.35;
        w.rotation.y = s * -0.12;
      });
      feet.forEach((f) => (f.rotation.x = 0));
      body.rotation.x = 0;
    }
    head.rotation.y = Math.sin(t * 0.7) * 0.7 * (1 - moving * 0.5); // 貓頭鷹識轉頭
    head.rotation.z = Math.sin(t * 0.5) * 0.08;
    tail.rotation.x = Math.sin(t * 3) * 0.08;
    frost(t, flying ? 1 : 0);
    eyeM.emissiveIntensity = 1.2 + Math.sin(t * 2.5) * 0.35;
    // 🦉 簽名動作：個頭成個轉一圈，再兩隻冰晶大翼打開伸個懶腰，眼發光
    head.rotation.y += k < 0 ? 0 : smooth((k - 0.05) / 0.5) * Math.PI * 2;
    const spread = k < 0 ? 0 : bump(k, 0.5, 0.98);
    wings.forEach(({ w, s: ws }) => (w.rotation.z = w.rotation.z * (1 - spread) + ws * (0.2 + Math.sin(t * 10) * 0.15) * spread));
    eyeM.emissiveIntensity += sg * 1.2;
  };
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.userData.height = FLY_Y + 1.3;
  g.scale.setScalar(1.1); // ❄️ 小朋友：Tundra 寵物要大隻啲
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  return g;
}

// ================= Tundra Ox（Epic）：長毛麝牛，大角向下再向上翹（角尖結霜） =================
export function buildTundraOxModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0x4b3324;
  const FUR_D = 0x33231a;
  const FUR_M = 0x5e4230;
  const FUR_L = 0x7a5940;
  const SADDLE = 0xd9c5a0;
  const LEG = 0xd8ccb2;
  const HORN = 0xe9e0ca;
  const HORN_D = 0xb8ab90;
  const frost = iceMat(0xd6f2ff, 0.5, 0.95);
  const BODY_Y = 1.3;
  const legs = [[-0.4, -0.62], [0.4, -0.62], [-0.4, 0.66], [0.4, 0.66]].map(([x, z]) => {
    const hip = pivot(root, x, BODY_Y - 0.4, z);
    box(hip, 0.3, 0.8, 0.32, LEG, 0, -0.45, 0, 0.32);
    box(hip, 0.34, 0.14, 0.36, 0x2b1d14, 0, -0.84, -0.02, 0.3);
    box(hip, 0.04, 0.1, 0.1, 0x1a120c, 0, -0.84, -0.16, 0.2);
    return hip;
  });
  const body = pivot(root, 0, BODY_Y, 0);
  box(body, 1.25, 1.0, 1.9, FUR, 0, 0.1, 0, 0.38);
  box(body, 1.0, 0.45, 0.9, FUR_M, 0, 0.55, -0.55, 0.45); // 膊頭峰
  box(body, 0.92, 0.3, 0.85, SADDLE, 0, 0.6, 0.2, 0.45); // 淺色「馬鞍」
  box(body, 0.7, 0.18, 0.6, 0xe8dcc0, 0, 0.72, 0.2, 0.45);
  box(body, 0.5, 0.08, 0.45, 0xf7fbff, -0.05, 0.82, 0.25, 0.45); // 雪
  // 長毛裙：一條條長毛垂到差唔多落地，幾隻色
  const strands = skirt(body, 0.62, 0.95, 0.15, 1.0, 0.3, [FUR_D, FUR, FUR_D], 0.19, 0.05, 3);
  strands.push(...skirt(body, 0.65, 0.98, 0.6, 0.65, 0.32, [FUR, FUR_M, FUR], 0.21, 0.06, 77)); // 上層
  for (let i = 0; i < 9; i++) ball(body, 0.07, 0.03, 0.07, 0xf7fbff, (hash(i) - 0.5) * 1.1, 0.62 - hash(i + 9) * 0.1, (hash(i + 3) - 0.5) * 1.6); // 毛上面嘅雪花
  // 頭（低低哋向前）
  const head = pivot(root, 0, BODY_Y + 0.05, -1.1);
  box(head, 0.62, 0.66, 0.7, FUR, 0, 0, 0, 0.38);
  box(head, 0.5, 0.36, 0.34, 0x9a8a78, 0, -0.18, -0.34, 0.4); // 淺色嘴
  box(head, 0.36, 0.14, 0.06, 0x2a1d14, 0, -0.1, -0.52, 0.3); // 鼻
  for (const s of [-1, 1]) box(head, 0.06, 0.06, 0.03, 0x111111, s * 0.09, -0.1, -0.555, 0.3);
  cuteEyes(head, 0.24, 0.06, -0.36, 0.09, { iris: 0x5d4037 });
  for (let i = 0; i < 6; i++) { // 下巴長鬚
    const p = pivot(head, (i - 2.5) * 0.09, -0.3, -0.1 + (i % 2) * 0.1);
    box(p, 0.1, 0.5, 0.12, i % 2 ? FUR_D : FUR, 0, -0.22, 0, 0.45);
  }
  // 大角：頭頂一塊「boss」，兩邊沿面向下彎，再向外向上翹，角尖結霜
  box(head, 0.86, 0.2, 0.4, HORN, 0, 0.3, 0.04, 0.45);
  box(head, 0.56, 0.08, 0.34, HORN_D, 0, 0.4, 0.05, 0.45);
  for (const s of [-1, 1]) {
    let p = pivot(head, s * 0.4, 0.28, 0.04);
    p.rotation.z = s * -2.1; // 先向下
    [[0.25, 0.24], [0.21, 0.24], [0.18, 0.22], [0.14, 0.2]].forEach(([w, l], i) => {
      const q = pivot(p, 0, i === 0 ? 0 : 0.2, 0);
      q.rotation.z = i === 0 ? 0 : s * 0.75; // 慢慢彎返上
      box(q, w, l, w * 0.9, i % 2 ? HORN_D : HORN, 0, l / 2, 0, 0.4);
      p = q;
    });
    const tip = pivot(p, 0, 0.18, 0);
    tip.rotation.z = s * 0.4;
    mbox(tip, 0.11, 0.1, 0.1, frost, 0, 0.04, 0, 0.3);
    cone(tip, 0.06, 0.2, frost, 0, 0.18, 0, 0, 0, 6);
  }
  // 呼出嚟嘅白氣
  const breath = pivot(head, 0, -0.2, -0.6);
  breath.rotation.x = -PI / 2;
  const breathPuff = sparkleCloud(breath, 10, { color: 0xffffff, size: 0.13, r: 0.12, h: 0.4, speed: 0.6, swirl: 0.4 });
  const tail = pivot(root, 0, BODY_Y + 0.3, 0.96);
  box(tail, 0.14, 0.3, 0.12, FUR_D, 0, -0.15, 0.03, 0.4);
  g.userData.animate = (t, moving, info) => {
    const sg = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 6, 0.38);
    root.position.y = Math.abs(Math.sin(t * 6)) * 0.04 * moving;
    head.rotation.x = Math.sin(t * 0.9) * 0.08 + (1 - moving) * 0.06;
    head.rotation.y = Math.sin(t * 0.6) * 0.15 * (1 - moving);
    strands.forEach((p, i) => (p.rotation.y = Math.sin(t * 5 + i) * 0.06 * moving));
    body.rotation.z = Math.sin(t * 6) * 0.02 * moving;
    tail.rotation.z = Math.sin(t * 2.4) * 0.2;
    breathPuff(t, 0);
    // 🐂 簽名動作（樣唔變）：前腳刨地、低頭搖角，鼻噴一大口白氣
    const paw = k < 0 ? 0 : bump(k, 0.05, 0.55);
    legs[0].rotation.x += -Math.max(0, Math.sin(t * 9)) * 0.8 * paw;
    head.rotation.x -= sg * 0.25;
    head.rotation.y += Math.sin(t * 7) * 0.25 * (k > 0.5 ? sg : 0);
    strands.forEach((p2, i) => (p2.rotation.y += Math.sin(t * 9 + i) * 0.08 * sg));
    if (sg > 0) breathPuff(t * 2, sg);
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.5 : -0.5)));
  };
  g.userData.move = 'walk';
  g.userData.height = 2.35;
  g.scale.setScalar(1.3); // ❄️ 小朋友：Tundra 寵物要大隻啲
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  return g;
}

// ================= Snowy Wyvern（Epic，識飛）：白色雙腳飛龍，冰藍翼膜 =================
export function buildSnowyWyvernModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const W = 0xf4f9ff;
  const PALE = 0xd4eafb;
  const BLUE = 0x5aa9e6;
  const DEEP = 0x2f6fb3;
  const eyeM = glowMat(0x00e5ff, 1.6);
  const cryst = iceMat(0xb3e5fc, 0.55);
  const membrane = new THREE.MeshStandardMaterial({ color: 0x9fd6ff, emissive: 0x29b6f6, emissiveIntensity: 0.3, transparent: true, opacity: 0.78, side: THREE.DoubleSide, roughness: 0.25 });
  const membrane2 = new THREE.MeshStandardMaterial({ color: 0x5aa9e6, emissive: 0x1e88e5, emissiveIntensity: 0.25, transparent: true, opacity: 0.85, side: THREE.DoubleSide, roughness: 0.25 });
  const body = pivot(root, 0, 0, 0);
  box(body, 0.9, 0.85, 1.4, W, 0, 0, 0, 0.42);
  box(body, 1.0, 0.8, 0.7, W, 0, 0.05, -0.4, 0.45); // 心口
  box(body, 0.6, 0.06, 1.15, PALE, 0, 0.44, 0.05, 0.4);
  // 肚甲（一格格淺藍）
  for (let i = 0; i < 5; i++) box(body, 0.6 - i * 0.04, 0.12, 0.24, i % 2 ? PALE : 0xbfe0f8, 0, -0.42, -0.5 + i * 0.25, 0.4);
  for (let i = 0; i < 6; i++) shard(body, 0, 0.5, -0.6 + i * 0.25, 0.07, 0.16 - i * 0.01, cryst, -0.4);
  // 頸（3 節）+ 頭
  // 頸：6 節圓圓嘅（越上越幼、順滑咁彎向上），前面一條淺藍喉甲（2026-11-29 小朋友：以前似砌積木）
  const necks = [];
  let np = pivot(body, 0, 0.3, -0.62);
  [0.6, 0.54, 0.49, 0.45, 0.41, 0.38].forEach((w, i) => {
    const q = pivot(np, 0, i === 0 ? 0 : 0.11, i === 0 ? 0 : -0.15);
    q.rotation.x = 0.19;
    ball(q, w * 0.5, w * 0.52, 0.27, i % 2 ? PALE : W, 0, 0.06, -0.1);
    ball(q, w * 0.32, w * 0.2, 0.22, 0xbfe0f8, 0, -w * 0.38 + 0.06, -0.14);
    if (i % 2 === 0) shard(q, 0, w * 0.5 + 0.08, -0.08, 0.045, 0.11, cryst, -0.5);
    necks.push(q);
    np = q;
  });
  const head = pivot(np, 0, 0.1, -0.28);
  head.rotation.x = -1.14; // 頭擺返平
  box(head, 0.52, 0.42, 0.55, W, 0, 0, 0, 0.36);
  box(head, 0.4, 0.26, 0.48, W, 0, -0.06, -0.42, 0.36); // 嘴
  box(head, 0.36, 0.06, 0.42, BLUE, 0, 0.08, -0.4, 0.35); // 鼻樑藍紋
  for (const s of [-1, 1]) {
    mbox(head, 0.06, 0.1, 0.18, eyeM, s * 0.26, 0.06, -0.1, 0.3);
    box(head, 0.08, 0.05, 0.22, DEEP, s * 0.25, 0.15, -0.1, 0.3).rotation.z = s * 0.3; // 眉
    box(head, 0.04, 0.04, 0.03, 0x37474f, s * 0.08, 0.0, -0.67, 0.3); // 鼻孔
    shard(head, s * 0.16, 0.32, 0.24, 0.07, 0.34, cryst, -1.1, 0, s * -0.25); // 冰角
    shard(head, s * 0.24, 0.2, 0.3, 0.05, 0.22, cryst, -1.3, 0, s * -0.6);
    for (let i = 0; i < 3; i++) cone(head, 0.03, 0.09, 0xffffff, s * (0.06 + i * 0.07), -0.22, -0.6 + i * 0.1, PI);
  }
  const jaw = pivot(head, 0, -0.2, -0.12);
  box(jaw, 0.34, 0.1, 0.44, PALE, 0, -0.04, -0.28, 0.3);
  // 兩隻後腳（大髀、腳脛、爪）
  const legs = [-1, 1].map((s) => {
    const hip = pivot(body, s * 0.36, -0.3, 0.3);
    box(hip, 0.32, 0.5, 0.42, W, 0, -0.15, 0, 0.4);
    box(hip, 0.2, 0.36, 0.22, PALE, 0, -0.5, 0.08, 0.35);
    box(hip, 0.26, 0.1, 0.38, BLUE, 0, -0.7, -0.04, 0.3);
    for (let c = -1; c <= 1; c++) shard(hip, c * 0.08, -0.72, -0.26, 0.03, 0.07, cryst, -PI / 2);
    return hip;
  });
  // 尾（7 節）+ 冰晶尾鰭
  const tail = [];
  let tp = pivot(body, 0, 0.05, 0.68);
  for (let i = 0; i < 7; i++) {
    const p = pivot(tp, 0, 0, i === 0 ? 0 : 0.28);
    const w = 0.44 - i * 0.05;
    box(p, w, w * 0.88, 0.34, i % 2 ? PALE : W, 0, 0, 0.14, 0.3);
    if (i % 2 === 0) shard(p, 0, w * 0.45 + 0.05, 0.14, 0.04, 0.1, cryst, 0.4);
    tail.push(p);
    tp = p;
  }
  for (const s of [-1, 1]) shard(tp, s * 0.1, 0, 0.36, 0.06, 0.26, cryst, PI / 2, 0, s * 0.5);
  // 一對大翼：骨（白）+ 三條指骨 + 兩色翼膜
  const wings = [-1, 1].map((s) => {
    const w = pivot(body, s * 0.45, 0.35, -0.3);
    const P0 = [0, 0, 0];
    const P1 = [s * 1.2, 0.5, 0.15];
    const tips = [[s * 2.7, 0.2, 0.45], [s * 2.3, -0.05, 1.05], [s * 1.6, -0.12, 1.4]];
    const bone = (a, b, wd) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const m = box(w, wd, wd, len, W, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0.3);
      m.rotation.order = 'YXZ';
      m.rotation.set(-Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])), Math.atan2(b[0] - a[0], b[2] - a[2]), 0);
    };
    bone(P0, P1, 0.13);
    for (const tip of tips) bone(P1, tip, 0.06);
    const tri = (pts, m) => {
      const verts = [];
      for (let i = 1; i < pts.length - 1; i++) verts.push(...pts[0], ...pts[i], ...pts[i + 1]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      w.add(new THREE.Mesh(geo, m));
    };
    tri([P1, tips[0], tips[1], tips[2]], membrane);
    tri([P0, P1, tips[2], [s * 0.5, -0.05, 1.0], [0, -0.05, 0.6]], membrane2);
    shard(w, ...P1, 0.07, 0.16, cryst, 0, 0, s * -0.6);
    shard(w, ...tips[0], 0.06, 0.2, cryst, 0, 0, s * -1.2);
    return { w, s };
  });
  const snow = pivot(root, 0, -0.5, 0.3);
  const flurry = sparkleCloud(snow, 18, { color: 0xe1f5fe, size: 0.08, r: 1.3, h: 1.4, speed: 0.4, swirl: 1.2, down: true });
  const iceBreath = puffs(head, 0, -0.2, -0.45, { color: 0x80deea, n: 7, size: 0.09, reach: 1.3, spread: 0.18, name: 'iceBreath' }); // 🐾 Issue #39：噴冰
  const FLY_Y = 1.8;
  g.userData.animate = (t, moving, info) => {
    const sg = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const flying = g.userData.flying !== false;
    if (flying) {
      root.position.y = FLY_Y + Math.sin(t * 2.2) * 0.2;
      wings.forEach(({ w, s }) => (w.rotation.z = s * Math.sin(t * 4.5) * 0.6));
      legs.forEach((l) => (l.rotation.x = 0.8));
      body.rotation.x = -0.05;
    } else {
      root.position.y = 1.0 + Math.abs(Math.sin(t * 7)) * 0.05 * moving;
      wings.forEach(({ w, s }) => (w.rotation.z = s * (0.95 + Math.sin(t * 1.4) * 0.05)));
      legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 7 + i * PI) * 0.5 * moving));
      body.rotation.x = 0;
    }
    necks.forEach((q, i) => (q.rotation.x = 0.19 + Math.sin(t * 1.5 - i * 0.4) * 0.035));
    head.rotation.y = Math.sin(t * 0.8) * 0.2;
    jaw.rotation.x = -(Math.max(0, Math.sin(t * 0.6)) ** 8) * 0.5; // 負數 = 下顎向下張開（正數會向上撞入個頭）
    tail.forEach((p, i) => (p.rotation.y = Math.sin(t * 2.2 - i * 0.6) * 0.16));
    flurry(t, flying ? 0.6 : 0);
    eyeM.emissiveIntensity = 1.3 + Math.sin(t * 3) * 0.4;
    // 🐉 簽名動作：抬高頭吸一啖氣，再向前噴出一道冰霜（張大口），隻翼打開
    const inhale = k < 0 ? 0 : bump(k, 0.02, 0.35);
    const blow = k < 0 ? 0 : bump(k, 0.3, 0.95);
    necks.forEach((q) => (q.rotation.x += -inhale * 0.12 + blow * 0.05));
    head.rotation.x = -1.14 + inhale * 0.35 - blow * 0.1;
    jaw.rotation.x = Math.min(jaw.rotation.x, -blow * 0.6);
    iceBreath(t, blow);
    if (!g.userData.flying || g.userData.flying === false) wings.forEach(({ w, s: ws }) => (w.rotation.z += ws * -0.5 * blow));
    eyeM.emissiveIntensity += sg * 1.5;
  };
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.userData.height = FLY_Y + 1.7;
  g.scale.setScalar(1.85); // ❄️ 小朋友：Tundra 寵物要大隻啲
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  return g;
}

// ================= Glacier Emperor（Legendary）：皇帝企鵝之王，冰皇冠 + 冰藍披風 + 冰權杖 =================
export function buildGlacierEmperorModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const BLK = 0x1f2733;
  const BLK2 = 0x2c3746;
  const WHT = 0xf7fbff;
  const GOLD = 0xffb52e;
  const crownM = glowMat(0x80deea, 1.3, { flatShading: true });
  const gem = glowMat(0x2979ff, 2.0);
  const cape = new THREE.MeshStandardMaterial({ color: 0x3f8fd6, emissive: 0x0d47a1, emissiveIntensity: 0.25, roughness: 0.6, side: THREE.DoubleSide });
  const capeIn = new THREE.MeshStandardMaterial({ color: 0x1f4f8f, roughness: 0.7, side: THREE.DoubleSide });
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.56, 0.8, 0.5, BLK, 0, 0.95, 0.04);
  ball(body, 0.47, 0.72, 0.32, WHT, 0, 0.88, -0.18); // 白肚
  ball(body, 0.3, 0.16, 0.2, 0xfff0c4, 0, 1.5, -0.2); // 心口淡黃（上面少少）
  ball(body, 0.48, 0.2, 0.42, 0xdde6ef, 0, 0.35, -0.05); // 肚底陰影
  const head = pivot(body, 0, 1.78, -0.02);
  ball(head, 0.34, 0.32, 0.33, BLK, 0, 0, 0);
  ball(head, 0.24, 0.12, 0.2, BLK2, 0, 0.18, 0.02);
  for (const s of [-1, 1]) {
    ball(head, 0.09, 0.17, 0.08, GOLD, s * 0.25, -0.16, 0.02); // 橙黃耳斑
    ball(head, 0.06, 0.12, 0.05, 0xffd54f, s * 0.27, -0.24, -0.06);
    // 眼：窄啲、眼珠喺中間、上面一條平平（向中間少少低）嘅黑眉 → 有自信、似國王（以前似好擔心）
    ball(head, 0.065, 0.042, 0.03, 0xffffff, s * 0.13, 0.04, -0.27);
    ball(head, 0.034, 0.034, 0.02, BLACK, s * 0.125, 0.042, -0.29);
    ball(head, 0.011, 0.011, 0.01, 0xffffff, s * 0.125 + 0.012, 0.055, -0.3);
    const brow = box(head, 0.15, 0.035, 0.05, BLK2, s * 0.13, 0.088, -0.278, 0.4);
    brow.rotation.z = s * 0.18;
  }
  const beak = pivot(head, 0, -0.06, -0.26);
  beak.rotation.x = 0.15;
  box(beak, 0.1, 0.08, 0.34, BLK, 0, 0, -0.14, 0.35);
  box(beak, 0.07, 0.03, 0.22, 0xff8f3a, 0, -0.04, -0.13, 0.3); // 橙色嘴紋
  // 冰皇冠：金邊 + 一圈發光冰晶 + 前面大寶石
  const crownP = pivot(head, 0, 0.27, 0);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.09, 8), material(0xffd54f, { metalness: 0.7, roughness: 0.3 }));
  crownP.add(band);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    shard(crownP, Math.cos(a) * 0.19, 0.12 + (i % 2) * 0.04, Math.sin(a) * 0.19, 0.045, 0.12 + (i % 2) * 0.06, crownM);
  }
  const jewel = shard(crownP, 0, 0.05, -0.22, 0.06, 0.08, gem);
  // 披風（冰藍外、深藍裡，白貂毛領 + 黑點）
  const capeP = pivot(body, 0, 1.5, 0.3);
  const CAPE = [[-0.45, 0], [0.45, 0], [0.62, -0.7], [0.66, -1.3], [0.2, -1.38], [0, -1.33], [-0.2, -1.38], [-0.66, -1.3], [-0.62, -0.7]];
  const cbend = (x) => 0.25 * x * x;
  slab(capeP, CAPE, 0.04, 0, { key: 'emp-cape', bevel: 0.01, bend: cbend, extra: cape });
  slab(capeP, CAPE.map(([x, y]) => [x * 0.96, y * 0.98]), 0.02, 0, { key: 'emp-cape-in', bevel: 0.005, bend: (x) => cbend(x) - 0.03, extra: capeIn });
  box(capeP, 1.0, 0.14, 0.18, WHT, 0, 0, -0.03, 0.45); // 白毛領
  for (let i = 0; i < 5; i++) box(capeP, 0.05, 0.06, 0.04, BLK, -0.36 + i * 0.18, 0.0, -0.13, 0.3);
  for (let i = 0; i < 7; i++) box(capeP, 0.05, 0.08, 0.03, 0xbfe7ff, -0.55 + i * 0.18, -1.3 - (i % 2) * 0.03, 0.03 + 0.25 * ((-0.55 + i * 0.18) ** 2), 0.3); // 雪花邊
  // 翼（手）+ 腳
  const flippers = [-1, 1].map((s) => {
    const f = pivot(body, s * 0.5, 1.28, 0.02);
    box(f, 0.1, 0.7, 0.3, BLK, s * 0.04, -0.32, 0, 0.45);
    box(f, 0.105, 0.5, 0.06, WHT, s * 0.04, -0.36, -0.14, 0.4);
    return { f, s };
  });
  const feet = [-1, 1].map((s) => {
    const f = pivot(root, s * 0.2, 0.1, -0.12);
    box(f, 0.22, 0.08, 0.34, 0x37474f, 0, -0.05, -0.08, 0.4);
    return f;
  });
  // 冰權杖（右手）
  const scepter = pivot(flippers[1].f, 0.12, -0.6, -0.12);
  box(scepter, 0.05, 1.0, 0.05, 0xe1f5fe, 0, 0.2, 0, 0.3);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), material(0xffd54f, { metalness: 0.7, roughness: 0.3 }));
  knob.position.y = 0.72;
  scepter.add(knob);
  const orb = shard(scepter, 0, 0.88, 0, 0.1, 0.16, crownM);
  const sparkle = pivot(root, 0, 0.2, 0);
  const sparkles = sparkleCloud(sparkle, 18, { color: 0xb3e5fc, size: 0.08, r: 0.85, h: 2.1, speed: 0.25, swirl: 0.6 });
  g.userData.animate = (t, moving, info) => {
    const sg = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const waddle = Math.sin(t * 8) * moving;
    body.rotation.z = waddle * 0.14 + Math.sin(t * 1.2) * 0.02;
    feet.forEach((f, i) => (f.rotation.x = (i ? 1 : -1) * waddle * 0.4));
    root.position.y = Math.abs(waddle) * 0.04;
    flippers.forEach(({ f, s }) => (f.rotation.z = s * (0.18 + Math.abs(waddle) * 0.25 + (s < 0 ? Math.max(0, Math.sin(t * 0.7)) ** 6 * 0.6 : 0))));
    head.rotation.y = Math.sin(t * 0.6) * 0.25 * (1 - moving);
    head.rotation.x = -0.1; // 抬起頭（好有氣勢）
    capeP.rotation.x = 0.06 + Math.sin(t * 2) * 0.03 + moving * 0.15;
    crownM.emissiveIntensity = 1.1 + Math.sin(t * 3) * 0.35;
    jewel.rotation.y = t * 2;
    orb.rotation.y = t * 1.5;
    sparkles(t, 0);
    // 🐧 簽名動作：皇帝都要玩！伏低用個肚滑一段（披風飄起、皇冠好光），再企返起身
    const slide = k < 0 ? 0 : bump(k, 0.02, 0.85);
    root.rotation.x = -slide * 1.2;
    root.position.y += slide * 0.45;
    root.position.z = -Math.sin((k < 0 ? 0 : k) * Math.PI) * 0.9 * sg;
    head.rotation.x += slide * 0.9;
    flippers.forEach(({ f, s: fs }) => (f.rotation.z += fs * slide * 0.9));
    capeP.rotation.x += slide * 0.6;
    crownM.emissiveIntensity += sg * 1.2;
    flippers.forEach(({ f, s: fs }) => (f.rotation.z += fs * Math.abs(Math.sin(t * 18)) * 0.6 * jk));
  };
  g.userData.move = 'walk';
  g.userData.height = 2.4;
  g.scale.setScalar(1.25); // ❄️ 小朋友：Tundra 寵物要大隻啲
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  return g;
}

// ================= Glacierhorn Rhino（Mythic）：成隻冰晶犀牛（跟小朋友張圖）=================
// 第三版（小朋友：「very ugly」→ 全部重做）：大大嚿身、低頭、粗腳；由鼻尖向上掃嘅超大冰角 + 第二隻細角；
// 一塊塊厚冰甲（膊頭大肩甲、背甲、屁股甲），每塊有淺色凸起冰磚 + 發光藍色閃電裂紋；
// 每邊一隻兇兇嘅發光眼、冰牙大笑口、背脊一排冰刺、粗柱腳（一節節甲 + 大冰爪）、冷霧
export function buildGlacierhornRhinoModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const ice = iceMat(0x3f7fc8, 0.32, 1); // 身（深藍，好似厚冰）
  const plateM = iceMat(0x9ccdf6, 0.24, 1); // 甲（淺啲）
  const plateD = iceMat(0x2c5f9e, 0.3, 1); // 陰影位（肚、腳底）
  const stud = iceMat(0xeaf6ff, 0.3, 1, 0x90caf9); // 凸起冰磚
  const crack = glowMat(0x2ad4ff, 2.4);
  const eyeM = glowMat(0x9ff3ff, 3.2);
  const hornM = iceMat(0xdaf2ff, 0.5, 0.9, 0x4fc3f7);
  const fang = glowMat(0xf2fbff, 0.35, { flatShading: true });
  const BODY_Y = 1.32;

  // 一塊冰甲：厚身 + 頂面細一圈（似切咗角嘅寶石）+ 一格格凸起冰磚
  const plate = (p, w, h, d, x, y, z, { studs = [3, 2], m = plateM } = {}) => {
    const q = pivot(p, x, y, z);
    mbox(q, w, h, d, m, 0, 0, 0, 0.08);
    mbox(q, w * 0.86, h * 0.25, d * 0.86, m, 0, h * 0.55, 0, 0.1);
    const [nx, nz] = studs;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      if ((i * 7 + k * 3) % 5 === 4) continue;
      mbox(q, 0.15, 0.09, 0.15, stud, (i - (nx - 1) / 2) * (w * 0.78 / nx), h * 0.68 + 0.02, (k - (nz - 1) / 2) * (d * 0.78 / nz), 0.15);
    }
    return q;
  };
  // 發光閃電裂紋：喺一塊側面（x = 固定）上面畫一條之字
  const bolt = (p, x, y, z, pts) => {
    let [cy, cz] = [y, z];
    for (const [dy, dz] of pts) {
      const len = Math.hypot(dy, dz);
      const m = mbox(p, 0.035, 0.05, len + 0.04, crack, x, cy + dy / 2, cz + dz / 2, 0.1);
      m.rotation.x = Math.atan2(-dy, dz);
      cy += dy;
      cz += dz;
    }
  };

  // ---- 四隻粗柱腳：上節（甲）→ 冰箍 → 下節 → 腳掌 + 三隻大冰爪 ----
  const legs = [[-0.62, -0.82], [0.62, -0.82], [-0.6, 0.85], [0.6, 0.85]].map(([x, z]) => {
    const s = x < 0 ? -1 : 1;
    const hip = pivot(root, x, BODY_Y - 0.2, z);
    mbox(hip, 0.74, 0.6, 0.78, ice, 0, -0.18, 0, 0.1);
    mbox(hip, 0.84, 0.18, 0.88, plateM, 0, -0.48, 0, 0.08);
    mbox(hip, 0.68, 0.38, 0.72, plateD, 0, -0.72, 0, 0.1);
    mbox(hip, 0.8, 0.16, 0.86, plateM, 0, -0.95, -0.04, 0.08); // 腳掌
    for (let c = -1; c <= 1; c++) {
      const cl = crystal(hip, c * 0.24, -1.0, -0.4, 0.09, 0.18, hornM, -PI / 2 - 0.15);
      cl.rotation.z = c * 0.15;
    }
    bolt(hip, s * 0.38, 0.0, -0.12, [[-0.12, 0.1], [-0.1, -0.12], [-0.1, 0.08]]);
    return hip;
  });

  // ---- 身：大大嚿冰 + 深色肚 + 厚甲 ----
  const body = pivot(root, 0, BODY_Y, 0);
  mbox(body, 1.6, 1.3, 2.4, ice, 0, 0.15, 0.05, 0.1);
  mbox(body, 1.36, 0.3, 2.2, plateD, 0, -0.5, 0.05, 0.1); // 肚
  // 大肩甲（闊過個身、包住兩邊）
  const shoulder = plate(body, 1.9, 0.5, 1.0, 0, 0.62, -0.62, { studs: [5, 3] });
  for (const s of [-1, 1]) {
    // 肩甲兩邊斜斜向下（似盔甲肩膀），唔好遮住隻腳
    const side = pivot(body, s * 0.92, 0.5, -0.62);
    side.rotation.z = s * 0.75;
    mbox(side, 0.24, 0.62, 1.04, plateM, 0, 0, 0, 0.08);
    for (let k = 0; k < 3; k++) mbox(side, 0.09, 0.14, 0.14, stud, s * 0.14, 0.05, -0.32 + k * 0.32, 0.15);
    bolt(body, s * 1.04, 0.45, -0.95, [[-0.18, 0.14], [-0.15, -0.1], [-0.2, 0.16], [-0.14, -0.08]]);
  }
  // 背甲（兩塊疊住）+ 屁股甲
  plate(body, 1.55, 0.36, 0.7, 0, 0.75, 0.15, { studs: [4, 2] });
  plate(body, 1.6, 0.42, 0.8, 0, 0.66, 0.82, { studs: [4, 2] });
  for (const s of [-1, 1]) {
    const hp = pivot(body, s * 0.88, 0.5, 0.82);
    hp.rotation.z = s * 0.7;
    mbox(hp, 0.22, 0.55, 0.84, plateM, 0, 0, 0, 0.08);
    bolt(body, s * 0.77, 0.3, 0.3, [[-0.16, -0.14], [-0.12, 0.16], [-0.18, -0.1]]);
    bolt(body, s * 0.95, 0.4, 0.7, [[-0.2, 0.12], [-0.14, -0.14], [-0.16, 0.1]]);
  }
  // 背脊一排冰刺（膊頭最大，向後細）+ 肩甲兩邊兩支
  [0.62, 0.55, 0.46, 0.4, 0.34, 0.28].forEach((len, i) => crystal(body, 0, i < 2 ? 1.0 : 0.95, -0.85 + i * 0.36, 0.13 - i * 0.012, len, hornM, -0.4));
  for (const s of [-1, 1]) crystal(body, s * 0.7, 0.9, -0.72, 0.1, 0.38, hornM, -0.15, s * -0.55);

  // 粗頸（駁住頭同身，唔好似浮咗出嚟）
  mbox(root, 1.3, 1.05, 0.7, ice, 0, BODY_Y + 0.12, -1.15, 0.12);
  plate(root, 1.25, 0.25, 0.6, 0, BODY_Y + 0.72, -1.15, { studs: [3, 1] });
  // ---- 頭：低、向前，額有怒眉骨，頸後有冰盾 ----
  const head = pivot(root, 0, BODY_Y + 0.05, -1.4);
  head.scale.setScalar(1.3);
  mbox(head, 1.05, 0.9, 1.0, ice, 0, 0.05, -0.1, 0.1);
  mbox(head, 1.2, 0.55, 0.32, plateM, 0, 0.35, 0.38, 0.08); // 頸盾
  for (let i = 0; i < 4; i++) mbox(head, 0.14, 0.09, 0.14, stud, -0.42 + i * 0.28, 0.66, 0.38, 0.15);
  mbox(head, 0.92, 0.5, 0.75, plateM, 0, -0.08, -0.78, 0.08); // 口鼻（長、厚）
  mbox(head, 0.8, 0.14, 0.62, plateM, 0, 0.22, -0.78, 0.1); // 鼻樑
  for (let i = 0; i < 3; i++) mbox(head, 0.14, 0.08, 0.14, stud, (i - 1) * 0.24, 0.32, -0.62, 0.15);
  for (const s of [-1, 1]) {
    // 兇兇發光眼（斜） + 厚眉骨
    const eye = mbox(head, 0.05, 0.12, 0.26, eyeM, s * 0.53, 0.16, -0.38, 0.2);
    eye.rotation.x = s * 0 + 0.3;
    const brow = mbox(head, 0.14, 0.12, 0.42, plateM, s * 0.5, 0.32, -0.38, 0.08);
    brow.rotation.x = -0.32;
    bolt(head, s * 0.535, 0.06, -0.26, [[-0.14, 0.12], [-0.1, -0.1], [-0.12, 0.12]]); // 眼底發光裂紋
    crystal(head, s * 0.45, 0.42, 0.12, 0.09, 0.26, hornM, -0.3, s * -0.7); // 耳仔冰刺
    mbox(head, 0.22, 0.3, 0.4, plateM, s * 0.46, -0.1, -0.85, 0.08); // 面頰甲
  }
  // 大笑口：上排冰牙 + 兩邊大獠牙
  for (let i = 0; i < 7; i++) cone(head, 0.045, 0.16, fang, -0.33 + i * 0.11, -0.39, -1.16, PI);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) cone(head, 0.04, 0.14, fang, s * 0.44, -0.39, -1.02 + i * 0.13, PI);
    cone(head, 0.07, 0.3, fang, s * 0.36, -0.45, -1.08, PI + 0.2, s * 0.2); // 大獠牙
  }
  const jaw = pivot(head, 0, -0.38, -0.38);
  mbox(jaw, 0.86, 0.2, 0.8, plateD, 0, -0.08, -0.36, 0.08);
  mbox(jaw, 0.64, 0.05, 0.62, glowMat(0x1565c0, 1.0), 0, 0.04, -0.38, 0.1); // 口入面藍光
  for (let i = 0; i < 6; i++) cone(jaw, 0.04, 0.13, fang, -0.28 + i * 0.11, 0.1, -0.74, 0);
  // 超大冰角：由鼻尖向上向前掃（兩節：粗六角水晶 + 尖），入面一條發光線
  const hornBase = pivot(head, 0, 0.22, -1.05);
  hornBase.rotation.x = -0.35;
  const h1 = crystal(hornBase, 0, 0, 0, 0.3, 0.9, hornM, 0);
  mbox(h1, 0.07, 0.85, 0.07, crack, 0, 0.5, -0.2, 0.1);
  const h2 = crystal(h1, 0, 0.9, 0, 0.22, 0.85, hornM, -0.35); // 向前彎
  mbox(h2, 0.05, 0.8, 0.05, crack, 0, 0.45, -0.15, 0.1);
  for (const s of [-1, 1]) crystal(hornBase, s * 0.2, 0.15, 0.05, 0.1, 0.35, hornM, -0.1, s * -0.6); // 角底細水晶
  crystal(head, 0, 0.4, -0.45, 0.16, 0.45, hornM, -0.3); // 第二隻角
  // 尾
  const tail = pivot(root, 0, BODY_Y + 0.35, 1.25);
  mbox(tail, 0.26, 0.26, 0.5, plateM, 0, 0, 0.22, 0.1);
  crystal(tail, 0, 0, 0.45, 0.1, 0.22, hornM, PI / 2);
  // 冷霧（腳下慢慢升）+ 身邊幾粒冰屑
  const mist = pivot(root, 0, 0.05, 0);
  const mistUp = sparkleCloud(mist, 30, { color: 0xbbdefb, size: 0.3, r: 1.6, h: 1.2, speed: 0.16, swirl: 0.3 });
  const frost = pivot(root, 0, 0.6, 0);
  const frostUp = sparkleCloud(frost, 16, { color: 0xe1f5fe, size: 0.1, r: 1.3, h: 2.4, speed: 0.3, swirl: 0.7 });
  g.userData.animate = (t, moving, info) => {
    const sg = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 6, 0.4);
    root.position.y = Math.abs(Math.sin(t * 6)) * 0.05 * moving;
    const snort = Math.max(0, Math.sin(t * 0.5)) ** 10;
    head.rotation.x = Math.sin(t * 1.0) * 0.04 - snort * 0.22; // 間中抬頭嚇人
    jaw.rotation.x = -snort * 0.4; // 負數 = 向下張口
    head.rotation.y = Math.sin(t * 0.7) * 0.12 * (1 - moving);
    body.rotation.z = Math.sin(t * 6) * 0.015 * moving;
    shoulder.position.y = 0.62 + Math.sin(t * 1.6) * 0.01;
    tail.rotation.y = Math.sin(t * 2.5) * 0.3;
    crack.emissiveIntensity = 2.0 + Math.sin(t * 4) * 0.6 + (Math.sin(t * 13) > 0.92 ? 1.6 : 0); // 一閃一閃（似電）
    eyeM.emissiveIntensity = 2.8 + Math.sin(t * 2) * 0.5;
    mistUp(t, 0);
    frostUp(t, 0);
    // 🦏 簽名動作：前腳刨地三下、低頭、冰角同裂紋好光，鼻噴冷霧
    const paw = k < 0 ? 0 : bump(k, 0.05, 0.6);
    legs[0].rotation.x += -Math.max(0, Math.sin(t * 9)) * 0.8 * paw;
    head.rotation.x += sg * 0.25;
    head.rotation.y += Math.sin(t * 6) * 0.15 * (k > 0.55 ? sg : 0);
    crack.emissiveIntensity += sg * 2;
    eyeM.emissiveIntensity += sg * 1.5;
    if (sg > 0) mistUp(t * 2, sg);
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.45 : -0.45)));
  };
  g.userData.move = 'walk';
  g.userData.height = 2.95;
  g.scale.setScalar(1.5); // ❄️ 小朋友：Tundra 寵物要大隻啲（大約 4.5 高）
  g.userData.signature = true; // 🐾 Issue #39：簽名動作
  return g;
}

// ================= Glaciernorath（Eternal）：好大好大嘅冰霸王龍（跟小朋友張圖）=================
// 兩隻腳企、向前傾、大頭、細手、又長又重嘅尾。冰晶身 + 發光間條；六角形發光頭甲（中間鑽石）、
// 闊口滿晒冰牙、兩隻好大嘅彎月形冰角（發光間條）、頭兩邊嘅觸手（一圈圈發光吸盤）、冰爪、尾有尖刺。
// 「crazy frozen effects」：身邊轉嘅冰碎、雪花漩渦、腳下結冰光圈、冷霧
// 「sometimes roars like a king」：每 12 秒左右抬頭張大口吼一聲（冰碎爆開 + 光圈變大），有聲（main.js setRoarListener）
let roarListener = null;
export const setRoarListener = (fn) => (roarListener = fn); // fn(model)：model 開始吼（main.js 睇近唔近先出聲）
export const ROAR_EVERY = 12; // 秒
export const roarNow = (model) => roarListener?.(model); // 🧬 Xenoarch Rex（xenoarchRex.js）共用同一個吼聲

let glnCount = 0;
export function buildGlaciernorathModel() {
  // 第四版（小朋友：「animation sucks，要似真嘅恐龍」）：真嘅霸王龍身形 + 骨架
  // 條脊骨打橫、平衡喺盤骨上面；頭向前、低；尾打直向後做平衡；大盤骨 + 好粗嘅大髀；
  // 趾行腳（膝向前、腳踝向後屈、三隻大腳趾 + 一隻細後趾）；兩隻細細嘅兩指手；深頭骨 + 重下顎
  // 骨架：root（上下）→ pelvis（擺、轉、側）→ torso（反方向轉）→ neck → head → jaw；pelvis → 兩隻腳（thigh → shin → meta → foot）；pelvis → 尾（12 節）
  const g = new THREE.Group();
  const S = 2.2; // 成隻放大（最大隻寵物，大約 11.7 米高、26 米長）
  const big = pivot(g);
  big.scale.setScalar(S);
  const root = pivot(big);
  const ice = iceMat(0x4f8fd6, 0.3, 1);
  const ice2 = iceMat(0xa3d0f7, 0.22, 1);
  const ice3 = iceMat(0x2f66ad, 0.3, 1);
  const ice4 = iceMat(0x1f4b8a, 0.35, 1); // 最深（肚底、陰影位）
  const neon = glowMat(0x18d6ff, 2.4);
  const neon2 = glowMat(0x7fe9ff, 1.6);
  const tooth = glowMat(0xeaf8ff, 0.6, { flatShading: true });
  const sucker = glowMat(0x40c4ff, 2.0);
  const eyeM = glowMat(0x9ff4ff, 3.2);
  const HIP = 4.0; // 盤骨高（腳企直嗰陣；長腳）
  const stripe = (p, w, d, x, y, z) => mbox(p, w, 0.07, d, neon, x, y, z, 0.08); // 發光間條

  const pelvis = pivot(root, 0, HIP, 0.4);
  // ---- 盤骨 + 臀（好大好重）----
  mbox(pelvis, 2.1, 1.7, 1.9, ice, 0, 0.05, 0, 0.22);
  mbox(pelvis, 1.7, 0.35, 1.7, ice2, 0, 0.95, 0, 0.14); // 盤骨背甲
  stripe(pelvis, 1.75, 1.6, 0, 0.78, 0);
  for (const s of [-1, 1]) crystal(pelvis, s * 0.55, 1.05, 0.1, 0.13, 0.55, ice2, 0.15, s * -0.35);
  crystal(pelvis, 0, 1.1, 0.2, 0.18, 0.85, neon2, 0.2);

  // ---- 身（打橫，向前）：大肚 → 厚胸（低少少、好深）----
  const torso = pivot(pelvis, 0, 0.15, -0.8);
  const chest = pivot(torso); // 呼吸用（胸口一脹一縮）
  mbox(chest, 2.05, 1.85, 1.7, ice, 0, 0, -0.75, 0.22); // 肚
  mbox(chest, 1.95, 2.05, 1.5, ice, 0, -0.12, -2.05, 0.22); // 胸（最深）
  mbox(chest, 1.6, 0.18, 2.9, ice4, 0, -1.05, -1.4, 0.1); // 肚底
  for (let i = 0; i < 6; i++) mbox(chest, 1.45 - Math.abs(i - 2.5) * 0.08, 0.22, 0.4, i % 2 ? ice3 : ice2, 0, -1.0, -0.2 - i * 0.48, 0.12); // 肚甲
  // 背甲（一塊塊疊住，底邊發光）+ 背脊皇冠冰刺（膊頭最大）
  for (let i = 0; i < 5; i++) {
    const z = -0.2 - i * 0.55;
    mbox(chest, 1.7, 0.32, 0.62, ice2, 0, 0.98 + (i === 3 ? 0.05 : 0), z, 0.12);
    stripe(chest, 1.72, 0.56, 0, 0.82, z);
    for (const s of [-1, 1]) {
      const side = pivot(chest, s * 0.98, 0.55, z);
      side.rotation.z = s * 0.55;
      mbox(side, 0.3, 0.6, 0.58, ice2, 0, 0, 0, 0.1);
      stripe(side, 0.32, 0.5, 0, -0.3, 0);
    }
  }
  [0.75, 0.9, 1.1, 1.2, 1.0].forEach((len, i) => crystal(chest, 0, 1.12, -0.1 - i * 0.55, 0.16 + i * 0.01, len, i % 2 ? ice2 : neon2, -0.35));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) crystal(chest, s * 0.7, 1.0, -0.3 - i * 0.6, 0.09, 0.4, ice2, -0.2, s * -0.6);
  // 胸側肋骨紋（發光斜線）
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const r = mbox(chest, 0.06, 0.9, 0.08, neon, s * 1.0, -0.2, -1.2 - i * 0.4, 0.05);
    r.rotation.x = 0.35;
  }

  // ---- 兩隻細細嘅手（兩隻手指 + 冰爪）----
  const arms = [-1, 1].map((s) => {
    const a = pivot(torso, s * 0.95, -0.55, -2.45);
    mbox(a, 0.32, 0.6, 0.34, ice2, 0, -0.25, 0, 0.18);
    const fore = pivot(a, 0, -0.52, 0);
    fore.rotation.x = -0.9;
    mbox(fore, 0.26, 0.5, 0.28, ice3, 0, -0.2, 0, 0.15);
    for (const c of [-1, 1]) crystal(fore, c * 0.07, -0.42, -0.02, 0.045, 0.16, ice2, PI - 0.5);
    return { a, fore };
  });

  // ---- 頸（粗、S 形、向前向上）----
  const neck = pivot(torso, 0, 0.35, -2.7);
  const neck1 = pivot(neck);
  neck1.rotation.x = 0.35; // 向上抬
  mbox(neck1, 1.55, 1.5, 1.0, ice, 0, 0.1, -0.35, 0.2);
  mbox(neck1, 1.2, 0.26, 0.9, ice2, 0, 0.88, -0.35, 0.12);
  stripe(neck1, 1.22, 0.8, 0, 0.72, -0.35);
  const neck2 = pivot(neck1, 0, 0.15, -0.8);
  neck2.rotation.x = -0.25;
  mbox(neck2, 1.4, 1.35, 0.9, ice, 0, 0.05, -0.3, 0.2);
  mbox(neck2, 1.05, 0.24, 0.85, ice2, 0, 0.76, -0.3, 0.12);
  for (const s of [-1, 1]) crystal(neck2, s * 0.45, 0.78, -0.25, 0.09, 0.45, ice2, -0.3, s * -0.4);
  mbox(neck2, 1.0, 0.5, 0.8, ice4, 0, -0.55, -0.3, 0.15); // 喉

  // ---- 頭：深頭骨、長而厚嘅口鼻、粗眉骨、發光眼、六角頭甲 + 鑽石、冰皇冠、彎月角、兩排冰牙、重下顎 ----
  const head = pivot(neck2, 0, 0.1, -0.75);
  head.rotation.x = -0.1;
  mbox(head, 1.6, 1.4, 1.5, ice, 0, 0.1, -0.55, 0.18); // 頭骨後面（好深）
  mbox(head, 1.4, 1.05, 1.3, ice, 0, 0.0, -1.75, 0.18); // 口鼻
  mbox(head, 1.15, 0.6, 0.7, ice, 0, 0.12, -2.65, 0.2); // 鼻尖
  mbox(head, 1.1, 0.24, 1.9, ice2, 0, 0.6, -1.85, 0.12); // 鼻樑甲
  for (let i = 0; i < 4; i++) mbox(head, 0.18, 0.12, 0.18, ice2, 0, 0.77, -1.2 - i * 0.4, 0.15); // 鼻樑凸粒
  for (const s of [-1, 1]) {
    mbox(head, 0.12, 0.14, 0.2, ice4, s * 0.32, 0.3, -2.98, 0.2); // 鼻孔
    mbox(head, 0.2, 0.7, 1.2, ice2, s * 0.75, -0.05, -1.75, 0.12); // 面頰甲
    stripe(head, 0.22, 1.1, s * 0.75, -0.42, -1.75);
    mbox(head, 0.28, 0.85, 0.9, ice3, s * 0.8, 0.05, -0.45, 0.15); // 腮（下顎肌肉）
    // 粗眉骨（向前凸、斜斜，好兇）+ 下面發光眼
    const brow = pivot(head, s * 0.55, 0.72, -1.05);
    brow.rotation.set(-0.15, s * -0.2, s * -0.3);
    mbox(brow, 0.55, 0.28, 0.75, ice3, 0, 0, 0, 0.12);
    crystal(brow, s * 0.12, 0.08, 0.3, 0.07, 0.3, ice2, -1.1, s * -0.35);
    const eye = mbox(head, 0.1, 0.16, 0.34, eyeM, s * 0.79, 0.45, -1.05, 0.3);
    eye.rotation.y = s * 0.25;
  }
  // 六角形頭甲（額頭）+ 發光內框 + 鑽石
  const hex = pivot(head, 0, 0.88, -0.6);
  hex.rotation.x = -1.2;
  hex.scale.setScalar(0.8);
  const HEX = [[0, 0.62], [0.52, 0.31], [0.52, -0.31], [0, -0.62], [-0.52, -0.31], [-0.52, 0.31]];
  slab(hex, HEX, 0.16, 0, { key: 'gln-hex', bevel: 0.05, smooth: false, extra: ice2 });
  slab(hex, HEX.map(([x, y]) => [x * 0.7, y * 0.7]), 0.05, 0, { key: 'gln-hex2', bevel: 0.02, smooth: false, z: -0.11, extra: neon2 });
  const diamond = shard(hex, 0, 0, -0.22, 0.16, 0.22, neon, PI / 2, 0, 0);
  // 冰皇冠（頭頂後面一圈尖，中間最高）
  [[-0.6, 0.55, 0.55], [-0.32, 0.9, 0.28], [0, 1.25, 0], [0.32, 0.9, -0.28], [0.6, 0.55, -0.55]].forEach(([x, len, rz]) => crystal(head, x, 0.75, -0.1, 0.13, len, x === 0 ? neon2 : ice2, 0.45, rz));
  // 兩隻好大嘅彎月形冰角（向後掃）
  const CRES = [[0, 0], [0.2, 0.1], [0.35, 0.45], [0.38, 0.95], [0.25, 1.45], [-0.05, 1.85], [-0.4, 2.05], [-0.15, 1.6], [0, 1.15], [0.0, 0.7], [-0.12, 0.3]];
  const CRES_IN = [[0.12, 0.25], [0.24, 0.55], [0.26, 0.95], [0.16, 1.35], [-0.02, 1.65], [-0.2, 1.85], [-0.05, 1.5], [0.08, 1.1], [0.1, 0.65], [0.02, 0.35]];
  for (const s of [-1, 1]) {
    const base = pivot(head, s * 0.7, 0.65, 0.05);
    base.rotation.set(0.9, s * 0.3, s * -0.5);
    slab(base, CRES, 0.26, 0, { plane: 'side', key: 'gln-horn', bevel: 0.05, extra: ice2 });
    slab(base, CRES_IN, 0.3, 0, { plane: 'side', key: 'gln-horn-in', bevel: 0.02, extra: neon });
  }
  // 上排冰牙（外大內細）
  for (let i = 0; i < 9; i++) cone(head, 0.065, 0.3, tooth, -0.48 + i * 0.12, -0.52, -2.88, PI);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) cone(head, 0.065, 0.32 - i * 0.02, tooth, s * 0.6, -0.52, -2.65 + i * 0.27, PI);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) cone(head, 0.04, 0.18, tooth, s * 0.42, -0.5, -2.6 + i * 0.27, PI);
  // 下顎（大、重，向下張）
  const jaw = pivot(head, 0, -0.5, -0.3);
  mbox(jaw, 1.35, 0.5, 2.45, ice3, 0, -0.2, -1.2, 0.15);
  mbox(jaw, 1.05, 0.06, 2.15, glowMat(0x1565c0, 0.9), 0, 0.07, -1.25, 0.08); // 口入面藍光
  mbox(jaw, 0.9, 0.3, 0.5, ice4, 0, -0.45, -0.35, 0.12); // 下巴底
  for (let i = 0; i < 8; i++) cone(jaw, 0.06, 0.26, tooth, -0.42 + i * 0.12, 0.14, -2.35, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) cone(jaw, 0.06, 0.26, tooth, s * 0.56, 0.14, -2.15 + i * 0.3, 0);
  for (const s of [-1, 1]) stripe(jaw, 0.1, 2.0, s * 0.68, -0.25, -1.2);
  // 口角兩邊嘅觸手（每邊一條，一圈圈發光吸盤）
  const tentacles = [-1, 1].map((s) => {
    const base = pivot(head, s * 0.8, -0.45, -0.7);
    base.rotation.z = s * 1.9;
    base.rotation.x = -0.4;
    const segs = [];
    let p = base;
    for (let i = 0; i < 6; i++) {
      const q = pivot(p, 0, i === 0 ? 0 : 0.3, 0);
      const w = 0.3 - i * 0.04;
      mbox(q, w, 0.32, w, i % 2 ? ice : ice3, 0, 0.15, 0, 0.3);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.32, 0.016, 4, 10), sucker);
      ring.position.set(0, 0.15, -w * 0.52);
      q.add(ring);
      segs.push(q);
      p = q;
    }
    return { segs, s };
  });

  // ---- 兩隻趾行腳：大髀（向前）→ 腳脛（向後）→ 蹠骨（向前，腳踝向後屈）→ 腳掌（三大趾 + 細後趾）----
  const THIGH = 1.6;
  const SHIN = 1.55;
  const META = 1.0;
  const legs = [-1, 1].map((s) => {
    const thigh = pivot(pelvis, s * 1.0, -0.15, 0.1);
    mbox(thigh, 1.25, 1.9, 1.65, ice, 0, -0.6, -0.05, 0.25); // 好粗嘅大髀肌
    mbox(thigh, 1.0, 0.9, 1.25, ice3, 0, -1.4, 0.05, 0.2);
    mbox(thigh, 0.22, 1.0, 1.1, ice2, s * 0.6, -0.55, 0, 0.1); // 外側甲
    stripe(thigh, 0.24, 1.0, s * 0.6, -1.05, 0);
    for (let k = 0; k < 2; k++) crystal(thigh, s * 0.66, -0.15 - k * 0.45, -0.1 + k * 0.3, 0.08, 0.3, ice2, 0, s * -1.2);
    const shin = pivot(thigh, 0, -THIGH, 0);
    mbox(shin, 0.72, SHIN + 0.2, 0.8, ice3, 0, -SHIN / 2, 0.05, 0.16);
    mbox(shin, 0.55, SHIN * 0.5, 0.5, ice, 0, -SHIN * 0.3, 0.38, 0.2); // 小腿肌
    mbox(shin, 0.64, 0.07, 0.72, neon, 0, -SHIN * 0.6, 0.05, 0.08);
    crystal(shin, 0, -0.3, 0.35, 0.07, 0.3, ice2, PI / 2 - 0.4);
    const meta = pivot(shin, 0, -SHIN, 0);
    mbox(meta, 0.56, META + 0.15, 0.6, ice, 0, -META / 2, 0, 0.15);
    const foot = pivot(meta, 0, -META, 0);
    mbox(foot, 0.75, 0.24, 0.65, ice3, 0, -0.06, -0.15, 0.15);
    // 三隻向前嘅大腳趾（中間最長）+ 冰爪；一隻細後趾
    [[-0.27, 0.55, -0.2], [0, 0.75, 0], [0.27, 0.55, 0.2]].forEach(([x, len, ry]) => {
      const toe = pivot(foot, x, -0.08, -0.4);
      toe.rotation.y = ry;
      mbox(toe, 0.22, 0.2, len, ice, 0, -0.03, -len / 2, 0.2);
      crystal(toe, 0, -0.05, -len, 0.07, 0.15, ice2, -PI / 2 + 0.35);
    });
    crystal(foot, 0, 0.0, 0.2, 0.06, 0.2, ice2, PI / 2 - 0.2);
    return { thigh, shin, meta, foot, s };
  });

  // ---- 又粗又長嘅尾（12 節，打直向後做平衡）----
  const tail = [];
  let tp = pivot(pelvis, 0, 0.2, 0.9);
  for (let i = 0; i < 12; i++) {
    const q = pivot(tp, 0, 0, i === 0 ? 0 : 0.5);
    const w = 1.75 - i * 0.135;
    mbox(q, w, w * 0.85, 0.6, i % 2 ? ice : ice2, 0, 0, 0.25, 0.15);
    mbox(q, w * 0.75, 0.13, 0.52, ice2, 0, w * 0.45, 0.25, 0.1);
    mbox(q, w * 0.7, 0.1, 0.5, ice4, 0, -w * 0.42, 0.25, 0.1);
    mbox(q, w + 0.02, 0.06, 0.16, neon, 0, 0.05, 0.25, 0.08);
    crystal(q, 0, w * 0.46, 0.25, 0.07 + (12 - i) * 0.008, 0.36 - i * 0.015, i % 3 === 0 ? neon2 : ice2, 0.5);
    tail.push(q);
    tp = q;
  }
  crystal(tp, 0, 0, 0.45, 0.12, 0.6, neon2, PI / 2);

  // ---- 「crazy frozen effects」----
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const frostRing = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.5, 6), ringMat);
  frostRing.rotation.x = -PI / 2;
  frostRing.position.y = 0.04;
  big.add(frostRing);
  const frostRing2 = new THREE.Mesh(new THREE.RingGeometry(4.0, 4.15, 40), ringMat);
  frostRing2.rotation.x = -PI / 2;
  frostRing2.position.y = 0.05;
  big.add(frostRing2);
  const groundM = iceMat(0xd6f2ff, 0.5, 0.9);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2 + 0.3;
    crystal(big, Math.cos(a) * 3.3, 0, Math.sin(a) * 3.3, 0.07, 0.14 + (i % 3) * 0.1, groundM, Math.sin(a) * 0.4, -Math.cos(a) * 0.4);
  }
  const orbitMat = glowMat(0xb3ecff, 1.8, { flatShading: true, transparent: true, opacity: 0.9 });
  const orbit = pivot(big, 0, HIP + 0.3, 0);
  const chunks = Array.from({ length: 12 }, (_, i) => {
    const c = shard(orbit, 0, 0, 0, 0.1, 0.22, orbitMat);
    c.castShadow = false;
    return { c, a: (i / 12) * PI * 2, r: 3.6 + (i % 3) * 0.4, y: ((i * 0.37) % 1) * 2.4 - 0.9, sp: 0.8 + (i % 4) * 0.2 };
  });
  const swirl = sparkleCloud(pivot(big, 0, 0.1, 0), 50, { color: 0xb3e5fc, size: 0.07, r: 3.6, h: 5.5, speed: 0.22, swirl: 1.1 });
  const mist = sparkleCloud(pivot(big, 0, 0.05, 0), 16, { color: 0x5f9fd8, size: 0.24, r: 2.8, h: 0.8, speed: 0.15, swirl: 0.25 });
  // 吼嗰陣由口噴出嘅冰碎
  const burstP = pivot(head, 0, -0.4, -3.0);
  const burst = sparkleCloud(burstP, 40, { color: 0xffffff, size: 0.15, r: 0.5, h: 3.2, speed: 1.4, swirl: 2.5 });
  burstP.rotation.x = -PI / 2 + 0.15;
  burstP.visible = false;

  // ================= 動畫 =================
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const ROAR_LEN = 2.6;
  // 腳嘅基本角度（企定）：大髀向前、腳脛向後、蹠骨向前（腳踝向後屈）、腳掌平放
  const T0 = 0.4, S0 = -0.95, M0 = 0.85;
  let lastCyc = null;
  let walkPhase = 0;
  let lastT = null;
  let age = 0; // 自己計嘅時間：唔同地方叫 animate 用唔同時鐘（例如騎緊 time × 1.25、圖鑑自己個鐘），直接用 t 會令吼一開始就跳／重複
  const phase = (glnCount++ * 4.7) % ROAR_EVERY; // 每隻唔同時間吼（第一隻由 0 開始）
  g.userData.roarPhase = phase;
  g.userData.animate = (t, moving, info) => {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    // ❄️ Issue #39 簽名動作：企定間中觸手好似花咁打開轉圈、冰碎轉快啲飛遠啲、霜圈變大，個頭好奇咁側嚟側去
    const frost = specialK(info, 0.15);
    lastT = t;
    age += dt;
    // ---- 吼：每 ROAR_EVERY 秒一次（頭 2.6 秒）：抬頭向後仰 → 張大口 → 向前衝 + 擰頭 → 收返 ----
    const tt = age + phase;
    const cyc = Math.floor(tt / ROAR_EVERY);
    const into = tt - cyc * ROAR_EVERY;
    if (lastCyc !== null && cyc !== lastCyc && roarListener) roarListener(g);
    lastCyc = cyc;
    g.userData.roarInto = into; // 測試用：而家吼到第幾秒
    const rearK = into < ROAR_LEN ? smooth(0, 0.7, into) * (1 - smooth(0.7, 1.05, into)) : 0; // 仰後
    const lungeK = into < ROAR_LEN ? smooth(0.75, 1.05, into) * (1 - smooth(1.9, ROAR_LEN, into)) : 0; // 向前衝
    const openK = into < ROAR_LEN ? smooth(0.2, 0.85, into) * (1 - smooth(1.9, ROAR_LEN, into)) : 0; // 張口
    const shake = lungeK * Math.sin(t * 38) * 0.11 * (1 - smooth(1.2, 1.9, into));
    const roarAny = Math.max(rearK, lungeK);
    const m = moving * (1 - roarAny * 0.85);
    // ---- 行路：兩隻腳交替（大步、膝同腳踝屈）----
    walkPhase += dt * (3.2 * m + 0.0001);
    const w = walkPhase;
    for (const L of legs) {
      const ph = w + (L.s > 0 ? PI : 0);
      const sw = Math.sin(ph); // + = 隻腳向前
      const lift = Math.max(0, Math.cos(ph)); // 向前擺嗰陣提起
      const th = T0 + sw * 0.5 * m;
      const sh = S0 - lift * 0.75 * m - (1 - lift) * Math.max(0, -sw) * 0.15 * m;
      const me = M0 + lift * 0.55 * m + Math.max(0, -sw) * 0.25 * m; // 後面嗰隻腳：腳踝伸直、腳趾撐地
      L.thigh.rotation.x = th;
      L.shin.rotation.x = sh;
      L.meta.rotation.x = me;
      L.foot.rotation.x = -(th + sh + me) + (Math.max(0, -sw) * 0.35 - lift * 0.15) * m; // 腳掌平放；蹬地時腳跟提起
    }
    // 企定：盤骨高度跟住腳長計返（腳屈嗰陣盤骨低啲）
    const bob = Math.cos(w * 2) * 0.13 * m; // 每步盤骨上落兩次
    const breathe = Math.sin(t * 1.5);
    root.position.y = bob - roarAny * 0.05;
    pelvis.rotation.z = Math.sin(w) * 0.06 * m; // 側擺（企喺邊隻腳就向嗰邊）
    pelvis.rotation.y = Math.sin(w) * 0.09 * m; // 盤骨跟腳轉
    pelvis.rotation.x = rearK * 0.14 - lungeK * 0.03 + Math.sin(w * 2) * 0.02 * m;
    torso.rotation.y = -Math.sin(w) * 0.12 * m; // 身反方向轉（平衡）
    torso.rotation.x = rearK * 0.12 - lungeK * 0.02;
    chest.scale.set(1 + breathe * 0.025, 1 + breathe * 0.035, 1); // 呼吸：胸口一脹一縮
    chest.position.y = breathe * 0.02;
    // 頸同頭：行路時跟住步伐點頭；企定時慢慢四圍望；吼：仰後 → 向前衝 + 擰
    neck.rotation.x = Math.cos(w * 2) * 0.05 * m + rearK * 0.5 - lungeK * 0.02 + breathe * 0.015; // +x = 頭向上；衝前嗰陣頭打直向前（唔好跌落地）
    neck.rotation.y = Math.sin(t * 0.45) * 0.35 * (1 - moving) * (1 - roarAny) + Math.sin(w) * 0.06 * m;
    head.rotation.x = -0.1 - Math.cos(w * 2) * 0.04 * m + rearK * 0.3 + lungeK * 0.22; // 衝前：個頭抬平，見到張大口
    head.rotation.y = shake + Math.sin(t * 0.7) * 0.12 * (1 - moving) * (1 - roarAny);
    head.rotation.z = shake * 0.6 + Math.sin(t * 2.2) * 0.28 * frost;
    // 下顎向 -z 伸出：rotation.x 正數會將下顎向上掀入個頭（小朋友見到「upside down」）→ 用負數，向下張大口
    jaw.rotation.x = -(openK * 0.9 + Math.max(0, Math.sin(t * 0.9)) ** 10 * 0.12);
    // 細手：行路時輕輕擺；吼嗰陣張開
    arms.forEach(({ a, fore }, i) => {
      a.rotation.x = 0.35 + Math.sin(w + i * PI) * 0.12 * m + Math.sin(t * 1.3 + i) * 0.05 - lungeK * 0.4;
      a.rotation.z = (i ? 1 : -1) * (0.1 + roarAny * 0.35);
      fore.rotation.x = -0.9 - roarAny * 0.4;
    });
    for (const tl of tentacles) tl.segs.forEach((q, i) => {
      q.rotation.x = Math.sin(t * (2.2 + frost * 4) - i * 0.7 + (tl.s > 0 ? 1 : 0)) * (0.25 + frost * 0.15) - openK * 0.3 - frost * 0.25;
      q.rotation.z = tl.s * (0.12 + openK * 0.35 + frost * 0.5);
    });
    // 尾：打直向後；行路時同步伐相反咁左右擺（一節傳一節）；企定時慢慢擺；吼嗰陣翹高
    tail.forEach((q, i) => {
      q.rotation.y = -Math.sin(w - i * 0.35) * 0.05 * m + Math.sin(t * 0.8 - i * 0.4) * 0.035 * (1 - m);
      q.rotation.x = (i < 3 ? -0.02 : 0.025) + Math.sin(w * 2 - i * 0.4) * 0.012 * m + rearK * (i < 4 ? -0.05 : 0.02) - lungeK * 0.015;
    });
    // ---- 效果 ----
    const k = 1 + Math.max(openK, lungeK) * 0.8;
    neon.emissiveIntensity = (2.1 + Math.sin(t * 3.5) * 0.6) * k;
    neon2.emissiveIntensity = (1.4 + Math.sin(t * 2.5 + 1) * 0.4) * k;
    eyeM.emissiveIntensity = 3 + Math.sin(t * 2) * 0.6 + openK * 2;
    sucker.emissiveIntensity = 1.6 + Math.sin(t * 5) * 0.6;
    diamond.rotation.y = t * 1.5;
    frostRing.rotation.z = t * 0.5;
    frostRing.scale.setScalar(1 + lungeK * 0.35 + Math.sin(t * 2) * 0.05 + frost * 0.5);
    frostRing2.scale.setScalar(1 + lungeK * 0.6);
    ringMat.opacity = 0.45 + Math.sin(t * 3) * 0.1 + lungeK * 0.35;
    for (const c of chunks) {
      const a = c.a + t * c.sp * (1 + lungeK * 2) + frost * 1.4;
      const r = c.r * (1 + lungeK * 0.5 + frost * 0.4);
      c.c.position.set(Math.cos(a) * r, c.y + Math.sin(t * 1.5 + c.a) * 0.3, Math.sin(a) * r);
      c.c.rotation.set(t * 2 + c.a, t * 3, 0);
    }
    swirl(t, lungeK);
    mist(t, 0);
    burstP.visible = lungeK > 0.05;
    if (burstP.visible) burst(into, lungeK);
  };
  g.userData.move = 'walk';
  g.userData.height = 5.95 * S; // 大約 13
  g.userData.signature = true; // 🐾 Issue #39：觸手開花 + 霜圈
  g.userData.fidgets = ['look', 'stretch', 'hop', 'look', 'wiggle'];
  return g;
}

export const TUNDRA_MODELS = {
  Mammoth: buildMammothModel,
  'Flurry Hare': buildFlurryHareModel,
  'Frostwing Owl': buildFrostwingOwlModel,
  'Tundra Ox': buildTundraOxModel,
  'Snowy Wyvern': buildSnowyWyvernModel,
  'Glacier Emperor': buildGlacierEmperorModel,
  'Glacierhorn Rhino': buildGlacierhornRhinoModel,
  Glaciernorath: buildGlaciernorathModel,
};
