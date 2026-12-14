// 🎄 Winter Event 寵物模型（Issue #25 第 3 階段，2026-11-29）：方塊（Roblox）風格，同 tundraPets.js 一樣嘅做法
//   🦌 Festive Reindeer（Mythic，Santa Parade 禮物）、🎅 Santa（Legendary，Holly Train Mini Shop）
//   👑 Royal Chest 6 隻（跟小朋友張圖）：🃏 Jokur（Common）、🐺 Darkhowl（Rare）、🐂 Crusabull（Epic）、
//      🦘 Mystaroo（Legendary）、🐆 Frost Leopardess（Mythic）、🦁 The Golden Tyrant（Eternal）
//   + 👑 Royal Chest 個箱（chests.js 用：{ g, lid, base, glowMat, innerGlow }，同 buildMeteorChest 一樣）
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move
// 發光位全部用 emissive（冇 PointLight），Bloom 會令佢哋閃

import * as THREE from 'three';
import { box, pivot, material, cuteEyes, ball, slab, BLACK } from './modelKit.js';
import { quad, headBox, eyes2, blush2, mouth, earPoint, longTail, nm, SIDE, bigCat3, rosette } from './animals30.js';
import { seeded } from './animals20.js';
import { liveEyes, blink, sig, sp, bump, jumpK, puffs, happyK, smooth } from './petKit39.js'; // 🐾 Issue #39：識眨眼大眼 + 簽名動作 // 🐾 Issue #39 第 2 階段：公仔款
import { cyl } from './animals20v3.js';
import { moves, win } from './petMoves.js'; // 🐾 Issue #39：舊樣寵物加簽名動作
import { hoofed } from './rodeoModels.js';
import { XMAS_TRACK_MODELS } from './winterPets2.js'; // 🎅 Santa's Track 4 隻新寵物
import { XMAS_MICE_MODELS } from './xmasMice.js'; // 🐭 聖誕老鼠（Issue #26）

const PI = Math.PI;
const glowMat = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const metal = (color, extra = {}) => material(color, { metalness: 0.65, roughness: 0.3, ...extra });
const GOLD = 0xffc93c;
const GOLD_D = 0xc9902a;
// 用指定物料嘅方塊
function mbox(parent, w, h, d, m, x, y, z, round = 0.2) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m;
  return mesh;
}
function cone(parent, r, h, m, x, y, z, rx = 0, rz = 0, seg = 4) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m.isMaterial ? m : material(m, { flatShading: true }));
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, seg === 4 ? PI / 4 : 0, rz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
const gemGeo = new THREE.OctahedronGeometry(1, 0);
function gem(parent, s, m, x, y, z, sy = 1.3) {
  const mesh = new THREE.Mesh(gemGeo, m);
  mesh.scale.set(s, s * sy, s * 0.6);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
// 四隻腳行路（對角一齊）
function walkLegs(legs, t, moving, speed = 7, amp = 0.5) {
  const sw = Math.sin(t * speed) * amp * moving;
  legs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw));
}
// 會飄嘅閃粉（local 座標）
function sparkleCloud(parent, n, { color = 0xffffff, size = 0.08, r = 1, h = 1.5, y0 = 0, speed = 0.4, swirl = 1 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: i * 2.399, k: (i * 0.618) % 1, s: 0.6 + ((i * 7) % 5) / 6, rr: 0.4 + ((i * 13) % 7) / 10 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, pm);
  pts.frustumCulled = false;
  parent.add(pts);
  return (t) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const k = (s.k + t * speed * s.s) % 1;
      const a = s.a + t * swirl * s.s;
      pos[i * 3] = Math.cos(a) * r * s.rr;
      pos[i * 3 + 1] = y0 + k * h;
      pos[i * 3 + 2] = Math.sin(a) * r * s.rr;
    }
    geo.attributes.position.needsUpdate = true;
  };
}
// 地上一圈柔和光環（additive，唔撞嘢）
function glowRing(parent, r, color, opacity = 0.5) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -PI / 2;
  m.position.y = 0.03;
  parent.add(m);
  return m;
}
// 細鈴鐺（金色）：頂一粒環 + 圓身 + 底一條窿
function bell(parent, s, x, y, z, m = metal(GOLD)) {
  const p = pivot(parent, x, y, z);
  ball(p, s, s * 0.95, s, 0, 0, -s * 0.9, 0, m);
  box(p, s * 1.6, s * 0.25, s * 0.25, 0x3a2a10, 0, -s * 1.15, 0, 0.4);
  box(p, s * 0.5, s * 0.5, s * 0.2, GOLD_D, 0, 0, 0, 0.4);
  return p;
}

// ================= 🦌 Festive Reindeer（Mythic）=================
// Issue #39 第 2 階段：公仔款（大眼長眼睫毛、識眨眼、面紅）。發光紅鼻、大鹿角掛住金鈴 + 紅絲帶、紅色鞍布（金邊 + 冬青）、
// 頸圈一圈金鈴、白色胸毛、白襪、金色閃粉
function buildFestiveReindeer() {
  const FUR = 0x8a5733;
  const FUR_L = 0xb07a4f;
  const CREAM = 0xf3e6cf;
  const ANTLER = 0x8a6a48;
  const RED = 0xc62828;
  const GREEN = 0x1b7a3a;
  const GOLDM = metal(GOLD, { roughness: 0.3 });
  let sparkle = null;
  const bells = [];
  const g = hoofed({
    key: 'festive', fur: FUR, legH: 1.1, legW: 0.2, legPos: [0.28, -0.55, 0.58], legColor: FUR_L,
    legOpts: { foot: 0x2b1d14, hoof: true, socks: [[0.1, 0.28, CREAM]], thigh: FUR },
    body: { w: 0.86, h: 0.78, d: 1.6, y: 1.42 }, belly: CREAM,
    neckAt: [1.66, -0.68], neckSegs: [[0.45, 0.7]], neckW: 0.44,
    head: { w: 0.66, h: 0.62, d: 0.62 }, muzzle: { w: 0.46, h: 0.38, d: 0.42, color: FUR_L }, nose: false, iris: 0x5d4037, lash: 0x3e2723,
    eyeR: 0.1, eyeY: 0.14, ears: { w: 0.16, h: 0.28, inner: 0xe0a890, tilt: 1.15, x: 0.42, y: 0.18 },
    tail: { y: 1.7, z: 0.8, n: 1, seg: 0.12, r0: 0.08, r1: 0.08, colors: () => CREAM, first: -0.3, tuft: [0.12, 0.12, CREAM] },
    walkSpeed: 7, amp: 0.45, height: 3.2, blink: 0.4,
    more(p, H) {
      const NOSE = glowMat(0xff1744, 2.4);
      ball(p.head, 0.15, 0.14, 0.13, 0, 0, p.my + 0.03, p.mf - 0.02, NOSE); // 🔴 發光紅鼻
      ball(p.head, 0.05, 0.04, 0.03, 0, -0.05, p.my + 0.1, p.mf - 0.13, material(0xffcdd2, { emissive: 0xffffff, emissiveIntensity: 0.6 }));
      ball(p.head, 0.2, 0.08, 0.2, CREAM, 0, p.my - 0.16, p.mf + 0.16); // 白下巴
      const nk = p.nks[0];
      ball(nk, 0.24, 0.34, 0.14, CREAM, 0, 0.18, -0.2); // 白胸毛
      for (let i = 0; i < 3; i++) ball(nk, 0.08, 0.12, 0.07, CREAM, (i - 1) * 0.1, -0.06 - (i % 2) * 0.05, -0.27);
      // 🔔 頸圈：紅皮帶 + 一圈金鈴
      box(nk, 0.5, 0.1, 0.54, RED, 0, 0.42, 0, 0.4);
      for (const [x, z] of [[0, -0.28], [-0.22, -0.18], [0.22, -0.18]]) bells.push(bell(nk, 0.065, x, 0.37, z, GOLDM));
      // 🎀 紅色鞍布：金邊 + 冬青 + 紅莓
      box(p.root, 0.92, 0.08, 0.8, RED, 0, 1.83, 0.1, 0.35);
      const berry = glowMat(0xff1744, 0.6);
      for (const s of [-1, 1]) {
        box(p.root, 0.05, 0.4, 0.8, RED, s * 0.46, 1.62, 0.1, 0.3);
        mbox(p.root, 0.06, 0.06, 0.82, GOLDM, s * 0.47, 1.42, 0.1, 0.3);
        for (const r of [-0.6, 0.6]) box(p.root, 0.04, 0.1, 0.22, GREEN, s * 0.5, 1.64, 0.1 + r * 0.12, 0.3).rotation.x = r;
        for (let k = 0; k < 3; k++) ball(p.root, 0.04, 0.04, 0.04, 0, s * 0.52, 1.6 + (k % 2) * 0.05, 0.1 + (k - 1) * 0.045, berry);
      }
      // 🦌 大鹿角：主枝向上向外再向後，三條分叉；尖頭掛金鈴、角底紅絲帶
      const ant = (parent, len, r, rx, rz, y = 0) => {
        const a = pivot(parent, 0, y, 0);
        a.rotation.set(rx, 0, rz);
        cyl(a, r * 0.8, r, len, ANTLER, 0, len / 2, 0, 8);
        ball(a, r * 0.85, r * 0.85, r * 0.85, ANTLER, 0, len, 0);
        return a;
      };
      for (const s of [-1, 1]) {
        const a = nm(pivot(p.head, s * 0.16, 0.28, H.z + 0.1), 'antler' + SIDE[(s + 1) / 2]);
        a.rotation.set(-0.2, 0, s * -0.4);
        cyl(a, 0.07, 0.08, 0.06, RED, 0, 0.1, 0, 10); // 紅絲帶
        cyl(a, 0.05, 0.06, 0.5, ANTLER, 0, 0.25, 0, 8);
        const a2 = ant(a, 0.5, 0.05, 0.45, s * 0.2, 0.5);
        const a3 = ant(a2, 0.34, 0.04, 0.5, s * 0.35, 0.5);
        bell(a3, 0.06, 0, 0.42, 0, GOLDM);
        const t1 = ant(a, 0.3, 0.035, -0.6, s * -0.5, 0.3);
        bell(t1, 0.05, 0, 0.36, 0, GOLDM);
        ant(a2, 0.26, 0.032, -0.5, s * -0.6, 0.25);
        ant(a2, 0.22, 0.03, 0.2, s * 0.9, 0.42);
      }
      sparkle = sparkleCloud(p.g, 22, { color: 0xffe082, size: 0.09, r: 1.2, h: 3.0, y0: 0.2, speed: 0.25, swirl: 0.6 });
      // 🐾 Issue #39 簽名動作：紅鼻一閃一閃好光，甩頭搖響晒啲金鈴，再前腳一踢（好似準備拉雪橇起飛）
      p.anim = (t, moving, info) => {
        const s = sig(info);
        const k = sp(info);
        const toss = k < 0 ? 0 : bump(k, 0.1, 0.65);
        const kick = k < 0 ? 0 : bump(k, 0.6, 0.95);
        p.neck.rotation.x += toss * 0.35;
        p.neck.rotation.z += Math.sin(t * 13) * 0.22 * toss;
        p.legs[0].hip.rotation.x += kick * 1.0;
        p.legs[0].knee.rotation.x -= kick * 1.3;
        p.root.rotation.x = kick * 0.1;
        NOSE.emissiveIntensity = 2.4 + s * (2.5 + 2 * Math.sin(t * 18));
        bells.forEach((b, i) => (b.rotation.z = Math.sin(t * (9 + s * 14) + i) * (0.15 + moving * 0.3 + s * 0.5)));
        sparkle(t);
      };
    },
  });
  g.scale.setScalar(1.25);
  g.userData.signature = true;
  return g;
}


// ================= 🎅 Santa（Legendary）=================
function buildSanta() {
  const g = new THREE.Group();
  const root = pivot(g);
  const RED = 0xd32f2f;
  const RED_D = 0xa31f1f;
  const FUR = 0xf8f8f4;
  const SKIN = 0xf6c7a1;
  const BOOT = 0x1d1d1d;
  const SACK = 0x8d6e4a;
  const HIP_Y = 0.95;
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.22, HIP_Y, 0);
    box(hip, 0.32, 0.55, 0.34, RED, 0, -0.28, 0, 0.35);
    box(hip, 0.36, 0.12, 0.38, FUR, 0, -0.55, 0, 0.4); // 白毛邊
    box(hip, 0.34, 0.32, 0.38, BOOT, 0, -0.75, -0.02, 0.3);
    box(hip, 0.34, 0.12, 0.5, BOOT, 0, -0.86, -0.08, 0.3);
    return hip;
  });
  const body = pivot(root, 0, HIP_Y, 0);
  box(body, 0.95, 0.95, 0.75, RED, 0, 0.5, 0, 0.42); // 大肚
  box(body, 1.0, 0.16, 0.8, FUR, 0, 0.04, 0, 0.45); // 衫腳白毛
  box(body, 0.18, 0.85, 0.06, FUR, 0, 0.5, -0.38, 0.4); // 中間白毛
  box(body, 1.0, 0.16, 0.8, BOOT, 0, 0.38, 0, 0.3); // 黑腰帶
  mbox(body, 0.26, 0.22, 0.06, metal(GOLD), 0, 0.38, -0.41, 0.25); // 金扣
  box(body, 0.14, 0.1, 0.07, BOOT, 0, 0.38, -0.43, 0.25);
  for (const y of [0.62, 0.8]) box(body, 0.06, 0.06, 0.03, BOOT, 0, y, -0.42, 0.4); // 鈕
  box(body, 0.85, 0.2, 0.7, FUR, 0, 0.98, 0, 0.45); // 膊頭白毛領
  // 手（紅衫、白袖口、黑手套）
  const arms = [-1, 1].map((s) => {
    const sh = pivot(root, s * 0.58, HIP_Y + 0.88, 0);
    box(sh, 0.26, 0.6, 0.28, RED_D, 0, -0.25, 0, 0.4);
    box(sh, 0.3, 0.12, 0.32, FUR, 0, -0.55, 0, 0.45);
    box(sh, 0.24, 0.2, 0.24, BOOT, 0, -0.68, 0, 0.4);
    return sh;
  });
  // 頭
  const head = pivot(root, 0, HIP_Y + 1.32, -0.02);
  box(head, 0.62, 0.58, 0.58, SKIN, 0, 0, 0, 0.4);
  ball(head, 0.08, 0.07, 0.06, 0, 0, -0.04, -0.31, material(0xf19a83)); // 鼻
  for (const s of [-1, 1]) {
    ball(head, 0.07, 0.05, 0.03, 0, s * 0.2, -0.04, -0.28, material(0xff8a80)); // 面紅紅
    box(head, 0.14, 0.05, 0.05, FUR, s * 0.14, 0.14, -0.3, 0.4).rotation.z = s * -0.15; // 白眉
  }
  // 眼：Issue #39 改做識眨眼嘅大眼（藍色眼珠）
  const eyes = liveEyes(head, 0.14, 0.03, -0.29, 0.15, { iris: 0x4a8fd8 });
  // 大白鬍子（一嚿嚿）+ 鬚
  const beard = pivot(head, 0, -0.18, -0.12);
  box(beard, 0.68, 0.32, 0.4, FUR, 0, 0, 0, 0.45);
  box(beard, 0.56, 0.3, 0.36, FUR, 0, -0.24, -0.04, 0.45);
  box(beard, 0.36, 0.26, 0.3, 0xefefea, 0, -0.45, -0.06, 0.45);
  box(beard, 0.16, 0.14, 0.2, FUR, 0, -0.6, -0.08, 0.45);
  for (const s of [-1, 1]) {
    const m = box(head, 0.26, 0.1, 0.1, 0xfdfdfb, s * 0.13, -0.1, -0.33, 0.45);
    m.rotation.z = s * 0.25;
  }
  box(head, 0.12, 0.06, 0.04, 0x8b2c2c, 0, -0.17, -0.36, 0.4); // 嘴（笑）
  // 帽：白毛邊 + 紅帽 + 尖向後垂 + 白波波
  box(head, 0.72, 0.18, 0.68, FUR, 0, 0.3, 0, 0.45);
  box(head, 0.6, 0.24, 0.58, RED, 0, 0.48, 0.02, 0.4);
  const tip1 = pivot(head, 0, 0.56, 0.04);
  tip1.rotation.x = 0.5;
  box(tip1, 0.42, 0.3, 0.42, RED, 0, 0.12, 0, 0.4);
  const tip2 = pivot(tip1, 0, 0.26, 0);
  tip2.rotation.set(0.8, 0, 0.3);
  box(tip2, 0.26, 0.3, 0.26, RED, 0, 0.12, 0, 0.4);
  const pom = ball(tip2, 0.15, 0.15, 0.15, 0, 0, 0.34, 0, material(FUR, { roughness: 1 }));
  // 🎁 背住一個大袋，袋口冒出禮物
  const sack = pivot(root, 0, HIP_Y + 0.75, 0.55);
  box(sack, 0.9, 0.95, 0.6, SACK, 0, 0, 0.05, 0.48);
  box(sack, 0.8, 0.2, 0.5, 0x7a5c3c, 0, 0.42, 0.05, 0.45);
  box(sack, 0.4, 0.1, 0.4, 0xc9a26b, 0, 0.5, 0.05, 0.4); // 繩
  for (const [x, z, c, r, w] of [[-0.18, 0, 0x2e7d32, 0.3, 0.32], [0.16, 0.08, 0x1565c0, -0.25, 0.28], [0.02, -0.08, 0xfbc02d, 0.1, 0.24]]) {
    const gift = pivot(sack, x, 0.62, z);
    gift.rotation.set(0.1, r, r * 0.5);
    box(gift, w, w, w, c, 0, 0, 0, 0.2);
    box(gift, w + 0.02, w + 0.02, 0.06, 0xd32f2f, 0, 0, 0, 0.2);
    box(gift, 0.06, w + 0.02, w + 0.02, 0xd32f2f, 0, 0, 0, 0.2);
    box(gift, 0.1, 0.07, 0.07, 0xff5252, -0.06, w / 2 + 0.04, 0, 0.4).rotation.z = 0.5;
    box(gift, 0.1, 0.07, 0.07, 0xff5252, 0.06, w / 2 + 0.04, 0, 0.4).rotation.z = -0.5;
  }
  // 袋帶（斜過心口）
  const strap = box(body, 0.1, 1.2, 0.05, 0x5d4037, 0, 0.55, -0.4, 0.3);
  strap.rotation.z = 0.7;
  const sparkle = sparkleCloud(g, 14, { color: 0xffffff, size: 0.07, r: 1.0, h: 2.6, y0: 0.1, speed: 0.2, swirl: 0.5 });
  // 🐾 Issue #39 簽名動作「Ho ho ho!」：雙手揼住個大肚、頭向後仰、成個人笑到震；跳：雙手舉高
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const jk = jumpK(info);
    const sw = Math.sin(t * 7) * 0.5 * moving;
    legs[0].rotation.x = sw;
    legs[1].rotation.x = -sw;
    const wave = (1 - moving) * Math.max(0, Math.sin(t * 1.3)) * (1 - s);
    arms[0].rotation.x = -sw * 0.8 + s * 0.9 + jk * 2.6;
    arms[1].rotation.x = sw * 0.8 + wave * -2.2 + s * 0.9 + jk * 2.6; // 企定就揮手
    arms[0].rotation.z = s * 0.35 - jk * 0.3;
    arms[1].rotation.z = wave * 0.4 - s * 0.35 + jk * 0.3;
    legs.forEach((l, i) => (l.rotation.x -= jk * (i ? 0.2 : 0.7)));
    root.position.y = Math.abs(Math.sin(t * 7)) * 0.05 * moving + Math.abs(Math.sin(t * 16)) * 0.05 * s;
    root.rotation.z = Math.sin(t * 7) * 0.04 * moving + Math.sin(t * 2) * 0.03 * (1 - moving); // 搖下搖下（ho ho ho）
    body.scale.set(1 + Math.abs(Math.sin(t * 16)) * 0.04 * s, 1, 1 + Math.abs(Math.sin(t * 16)) * 0.04 * s);
    head.rotation.y = Math.sin(t * 0.8) * 0.15 * (1 - s);
    head.rotation.x = s * 0.3 + Math.sin(t * 16) * 0.05 * s;
    beard.rotation.x = Math.sin(t * 16) * 0.06 * s;
    blink(eyes, t, 0.3);
    tip1.rotation.x = 0.5 + Math.sin(t * 3) * 0.08;
    pom.position.y = 0.34 + Math.sin(t * 6) * 0.02;
    sack.rotation.z = Math.sin(t * 7) * 0.05 * moving;
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 2.9;
  g.userData.signature = true;
  g.userData.fidgets = ['look', 'wiggle', 'hop', 'look', 'stretch'];
  g.scale.setScalar(1.05);
  return g;
}

// ================= 🃏 Jokur（Common）：小丑猴仔，三尖鈴鐺帽、菱形格仔衫 =================
function buildJokur() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0x7b4f2c;
  const FACE = 0xe8c49a;
  const PURPLE = 0x6a1b9a;
  const YELLOW = 0xffc107;
  const GREEN = 0x2e7d32;
  const HIP_Y = 0.62;
  // 半邊紫半邊黃（小丑衫）＋ 菱形
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.15, HIP_Y, 0);
    box(hip, 0.2, 0.4, 0.22, s < 0 ? PURPLE : YELLOW, 0, -0.18, 0, 0.4);
    // 尖頭鞋
    box(hip, 0.2, 0.12, 0.3, s < 0 ? YELLOW : PURPLE, 0, -0.44, -0.04, 0.35);
    const toe = box(hip, 0.1, 0.1, 0.16, s < 0 ? YELLOW : PURPLE, 0, -0.4, -0.22, 0.4);
    toe.rotation.x = 0.6;
    bell(hip, 0.04, 0, -0.33, -0.28);
    return hip;
  });
  const body = pivot(root, 0, HIP_Y, 0);
  box(body, 0.26, 0.6, 0.42, PURPLE, -0.13, 0.28, 0, 0.35);
  box(body, 0.26, 0.6, 0.42, YELLOW, 0.13, 0.28, 0, 0.35);
  // 菱形（前面）
  for (const [x, y, c] of [[-0.13, 0.4, YELLOW], [0.13, 0.4, PURPLE], [-0.13, 0.15, YELLOW], [0.13, 0.15, PURPLE]]) {
    const d = box(body, 0.12, 0.12, 0.03, c, x, y, -0.215, 0.2);
    d.rotation.z = PI / 4;
  }
  // 領：一圈尖尖（白／紅）+ 小鈴
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const p = pivot(body, Math.sin(a) * 0.26, 0.6, -Math.cos(a) * 0.24);
    p.rotation.y = -a;
    const pt = box(p, 0.14, 0.05, 0.2, i % 2 ? 0xffffff : 0xe53935, 0, 0, -0.06, 0.3);
    pt.rotation.x = -0.35;
  }
  // 手（猴子長手，毛）
  const arms = [-1, 1].map((s) => {
    const sh = pivot(root, s * 0.33, HIP_Y + 0.52, 0);
    box(sh, 0.16, 0.36, 0.18, s < 0 ? YELLOW : PURPLE, 0, -0.14, 0, 0.4);
    box(sh, 0.13, 0.26, 0.15, FUR, 0, -0.42, 0, 0.4);
    box(sh, 0.15, 0.12, 0.15, FACE, 0, -0.58, 0, 0.4);
    return sh;
  });
  // 頭
  const head = pivot(root, 0, HIP_Y + 0.92, 0);
  box(head, 0.56, 0.5, 0.48, FUR, 0, 0, 0, 0.4);
  box(head, 0.46, 0.34, 0.06, FACE, 0, -0.04, -0.24, 0.45); // 面
  box(head, 0.3, 0.16, 0.14, FACE, 0, -0.14, -0.29, 0.45); // 嘴部
  for (const s of [-1, 1]) box(head, 0.03, 0.03, 0.02, 0x4e342e, s * 0.04, -0.09, -0.37, 0.4); // 鼻孔
  const eyes = liveEyes(head, 0.11, 0.04, -0.27, 0.14, { iris: 0x4e342e });
  for (const s of [-1, 1]) ball(head, 0.05, 0.03, 0.015, 0, s * 0.19, -0.08, -0.275, material(0xff8a80)); // 面紅紅
  // 頑皮笑容（歪嘴）
  const smile = box(head, 0.18, 0.04, 0.03, 0x4a1c1c, 0.02, -0.19, -0.37, 0.4);
  smile.rotation.z = -0.15;
  box(head, 0.05, 0.05, 0.03, 0xff8a80, 0.1, -0.2, -0.37, 0.4); // 吐舌仔
  for (const s of [-1, 1]) {
    const ear = pivot(head, s * 0.3, 0.0, 0.02);
    box(ear, 0.08, 0.2, 0.18, FUR, 0, 0, 0, 0.45);
    box(ear, 0.03, 0.13, 0.12, FACE, s * -0.03, 0, 0, 0.45);
    box(head, 0.1, 0.03, 0.03, 0x3e2723, s * 0.12, 0.15, -0.28, 0.4).rotation.z = s * 0.3; // 眉（頑皮）
  }
  // 🃏 小丑帽：帽邊 + 3 隻軟尖角，尾掛金鈴
  box(head, 0.6, 0.12, 0.52, YELLOW, 0, 0.27, 0, 0.35);
  box(head, 0.5, 0.16, 0.44, PURPLE, 0, 0.38, 0, 0.35);
  const horns = [];
  for (const [ang, c, lean] of [[-1, PURPLE, 0], [1, YELLOW, 0], [0, GREEN, 1]]) {
    const p = pivot(head, ang * 0.18, 0.42, lean * 0.05);
    p.rotation.set(lean * 0.5, 0, -ang * 0.9);
    const segs = [0.18, 0.15, 0.12, 0.09];
    let q = p;
    segs.forEach((w, i) => {
      const n = pivot(q, 0, i === 0 ? 0 : segs[i - 1] * 1.3, 0);
      n.rotation.z = i === 0 ? 0 : -ang * 0.45;
      if (lean && i) n.rotation.x = 0.45;
      box(n, w, w * 1.4, w, c, 0, (w * 1.3) / 2, 0, 0.35);
      q = n;
    });
    horns.push(p);
    bell(q, 0.07, 0, 0.2, 0);
  }
  // 長尾（彎彎捲起）
  const tail = pivot(root, 0, HIP_Y + 0.1, 0.22);
  let tp = tail;
  for (let i = 0; i < 7; i++) {
    const n = pivot(tp, 0, i === 0 ? 0 : 0.14, 0);
    n.rotation.x = i === 0 ? 1.2 : -0.32;
    box(n, 0.08, 0.16, 0.08, FUR, 0, 0.07, 0, 0.4);
    tp = n;
  }
  // 🐾 Issue #39 簽名動作：小丑側手翻（雙手打開、成個轉一圈，帽尖啲鈴亂咁搖）；跳：手腳打開好似星星
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const s = sig(info, 0.1);
    const jk = jumpK(info);
    const sw = Math.sin(t * 9) * 0.55 * moving;
    legs[0].rotation.x = sw;
    legs[1].rotation.x = -sw;
    arms[0].rotation.x = -sw + (1 - moving) * Math.sin(t * 3) * 0.3 * (1 - s);
    arms[1].rotation.x = sw - (1 - moving) * Math.sin(t * 3) * 0.3 * (1 - s);
    const spread = Math.max(s, jk);
    arms[0].rotation.z = -0.25 - spread * 2.4;
    arms[1].rotation.z = 0.25 + spread * 2.4;
    legs[0].rotation.z = -spread * 0.5;
    legs[1].rotation.z = spread * 0.5;
    root.position.y = Math.abs(Math.sin(t * (moving ? 9 : 3))) * (0.06 + 0.05 * (1 - moving)) * (1 - s); // 跳下跳下
    // 側手翻：圍住個身中間（離地 1 米）轉
    const a = k < 0 ? 0 : -PI * 2 * smooth((k - 0.2) / 0.6);
    const c = 1.0;
    root.rotation.z = a;
    root.position.x = c * Math.sin(a);
    root.position.y += c * (1 - Math.cos(a));
    head.rotation.z = Math.sin(t * 2.2) * 0.12;
    horns.forEach((h, i) => (h.rotation.y = Math.sin(t * (4 + s * 10) + i) * (0.15 + s * 0.3)));
    tail.rotation.z = Math.sin(t * 2) * 0.3;
    blink(eyes, t, 1.7);
  };
  g.userData.signature = true;
  g.userData.move = 'walk';
  g.userData.height = 2.0;
  g.scale.setScalar(1.15);
  return g;
}

// ================= 🐺 Darkhowl（Rare）：深灰紫狼，紫灰騎士盔甲 + 頭盔，心口紅寶石 =================
// Issue #39 第 2 階段：公仔款（大眼、紅色眼珠、識眨眼），盔甲用少啲大塊；企定間中抬頭嗥
function buildDarkhowl() {
  const FUR = 0x5a566b;
  const FUR_L = 0x8a86a0;
  const ARM = material(0x8c86a8, { metalness: 0.45, roughness: 0.35 });
  const ARM_D = material(0x5e5878, { metalness: 0.45, roughness: 0.4 });
  const ARM_L = material(0xd6d2ea, { metalness: 0.5, roughness: 0.25 });
  const RUBY = glowMat(0xff1744, 1.6, { roughness: 0.1 });
  const TRIM = material(0x7c4dff, { emissive: 0x7c4dff, emissiveIntensity: 0.6 });
  let ruby = null;
  let mist = null;
  const g = quad({
    fur: FUR, legH: 0.7, legW: 0.19, legPos: [0.22, -0.48, 0.48], legOpts: { foot: 0x403d4e, toes: 0xd7d2e8 },
    body: { w: 0.7, h: 0.64, d: 1.34, y: 1.0 }, belly: FUR_L,
    neck: [1.24, -0.66], headAt: [0.18, -0.16], walkSpeed: 9, amp: 0.55, height: 2.0, blink: 2.7, tailSpeed: 4,
    more(p) {
      const B = p.B;
      // 盔甲：背甲（三塊）+ 兩邊垂片 + 紫色發光邊
      for (let i = 0; i < 3; i++) {
        const m = box(p.root, 0.78, 0.16, 0.42, 0, 0, B.y + 0.3, -0.42 + i * 0.42, 0.4);
        m.material = i === 1 ? ARM : ARM_D;
        for (const s of [-1, 1]) mbox(p.root, 0.06, 0.38, 0.38, i === 1 ? ARM_D : ARM, s * 0.4, B.y + 0.06, -0.42 + i * 0.42, 0.35);
      }
      for (const s of [-1, 1]) mbox(p.root, 0.05, 0.05, 1.24, TRIM, s * 0.43, B.y - 0.14, 0, 0.4);
      for (const s of [-1, 1]) { // 尖肩甲
        mbox(p.root, 0.26, 0.24, 0.4, ARM, s * 0.4, B.y + 0.3, -0.5, 0.42);
        for (const k of [-1, 1]) cone(p.root, 0.06, 0.24, ARM_L, s * 0.46, B.y + 0.5, -0.5 + k * 0.12, 0, s * -0.5);
      }
      for (const l of p.legs) mbox(l.knee, 0.24, 0.24, 0.24, ARM, 0, -0.14, 0, 0.35); // 護脛
      // 頸 + 胸甲 + 紅寶石
      const nk = pivot(p.neck);
      nk.rotation.x = -0.35;
      box(nk, 0.56, 0.58, 0.48, FUR_L, 0, 0.1, 0, 0.45);
      mbox(nk, 0.6, 0.12, 0.52, ARM_D, 0, 0.22, 0, 0.4); // 頸甲
      mbox(p.root, 0.56, 0.5, 0.12, ARM, 0, B.y + 0.04, -0.72, 0.35);
      mbox(p.root, 0.3, 0.3, 0.04, ARM_L, 0, B.y + 0.06, -0.78, 0.2).rotation.z = PI / 4;
      ruby = gem(p.root, 0.15, RUBY, 0, B.y + 0.06, -0.82, 1.4);
      // 頭 + 騎士頭盔（面露出嚟）
      const H = headBox(p.head, 0.64, 0.56, 0.56, FUR);
      const fz = H.fz(0, -0.12);
      box(p.head, 0.28, 0.2, 0.34, FUR, 0, -0.13, fz - 0.13, 0.45); // 長口鼻
      box(p.head, 0.26, 0.07, 0.3, FUR_L, 0, -0.22, fz - 0.12, 0.45);
      ball(p.head, 0.07, 0.05, 0.05, 0x111111, 0, -0.06, fz - 0.31);
      mouth(p.head, 0, -0.19, fz - 0.29, 0.03, 0xd7d2e8);
      for (const s of [-1, 1]) cone(p.head, 0.025, 0.07, ARM_L, s * 0.08, -0.25, fz - 0.26, PI, 0); // 細尖牙
      p.eyes = eyes2(p.head, H, 0.15, 0.04, 0.075, { iris: 0xff3b3b, turn: 0.3 });
      blush2(p.head, H, 0.23, -0.1, 0.05);
      mbox(p.head, 0.7, 0.24, 0.6, ARM, 0, 0.24, H.z + 0.04, 0.42); // 頭盔頂
      mbox(p.head, 0.72, 0.05, 0.62, ARM_L, 0, 0.13, H.z + 0.04, 0.35);
      mbox(p.head, 0.08, 0.14, 0.58, ARM_L, 0, 0.38, H.z + 0.04, 0.45); // 頂脊
      mbox(p.head, 0.1, 0.24, 0.06, ARM_D, 0, 0.1, H.fz(0, 0.1) - 0.02, 0.4); // 鼻樑甲
      for (const s of [-1, 1]) {
        const ear = nm(pivot(p.head, s * 0.2, 0.32, H.z + 0.08), 'ear' + SIDE[(s + 1) / 2]); // 頭盔耳
        ear.rotation.z = s * -0.25;
        mbox(ear, 0.16, 0.08, 0.14, ARM, 0, 0, 0, 0.35);
        cone(ear, 0.09, 0.32, ARM_L, 0, 0.18, 0, 0, 0);
        p.ears.push(ear);
      }
      longTail(p, 1.12, 0.64, 4, 0.18, 0.12, 0.16, (i) => (i === 3 ? 0xb0aac4 : i % 2 ? FUR_L : FUR), 0.55);
      mist = sparkleCloud(p.g, 12, { color: 0xb388ff, size: 0.07, r: 0.9, h: 1.6, y0: 0.2, speed: 0.3, swirl: 0.8 });
      // 🐾 Issue #39 簽名動作：坐低、抬高頭大嗥一聲（耳仔向後、紫煙捲起、紅寶石好光）
      p.anim = (t, moving, info) => {
        const s = sig(info);
        p.neck.rotation.x -= (1 - moving) * Math.max(0, Math.sin(t * 0.5) - 0.85) * 5 * (1 - s); // 間中抬頭（嗥）
        p.neck.rotation.x += s * 0.55;
        p.head.rotation.z = Math.sin(t * 7) * 0.05 * s;
        p.root.rotation.x = s * 0.22; // 坐低（前高後低）
        p.root.position.y -= s * 0.08;
        p.legs.forEach((l) => !l.front && (l.hip.rotation.x += s * 0.9, l.knee.rotation.x -= s * 0.4));
        p.ears.forEach((e, i) => (e.rotation.x = s * 0.6));
        ruby.rotation.y = t * (1.5 + s * 6);
        RUBY.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.5 + s * 1.6;
        TRIM.emissiveIntensity = 0.6 + s * 1.2;
        mist(t * (1 + s));
      };
    },
  });
  g.scale.setScalar(1.3);
  g.userData.signature = true;
  return g;
}


// ================= 🐂 Crusabull（Epic）：白色長毛公牛，十字軍頭盔、金甲、紅披風 =================
function buildCrusabull() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0xefe9df;
  const FUR_D = 0xd8cfc0;
  const FUR_S = 0xc8bfae;
  const HORN = 0x3a302c;
  const GOLDM = metal(GOLD, { roughness: 0.28 });
  const GOLDD = metal(GOLD_D, { roughness: 0.35 });
  const SILVER = metal(0xdfe3ea, { roughness: 0.25 });
  const RED = 0xc62828;
  const BODY_Y = 1.35;
  const legs = [[-0.42, -0.6], [0.42, -0.6], [-0.42, 0.62], [0.42, 0.62]].map(([x, z]) => {
    const hip = pivot(root, x, BODY_Y - 0.35, z);
    box(hip, 0.38, 0.55, 0.4, FUR_D, 0, -0.2, 0, 0.4);
    mbox(hip, 0.4, 0.38, 0.42, GOLDM, 0, -0.62, 0, 0.3); // 金護腿
    mbox(hip, 0.42, 0.06, 0.44, GOLDD, 0, -0.44, 0, 0.3);
    const rg = gem(hip, 0.06, glowMat(0xff1744, 1.2), 0, -0.6, -0.22, 1.4);
    rg.rotation.y = 0;
    box(hip, 0.38, 0.14, 0.42, 0x2b211c, 0, -0.87, -0.02, 0.3); // 蹄
    return hip;
  });
  const body = pivot(root, 0, BODY_Y, 0);
  box(body, 1.15, 0.95, 1.75, FUR, 0, 0, 0, 0.42);
  box(body, 1.0, 0.5, 0.8, FUR, 0, 0.45, -0.45, 0.45); // 膊頭峰
  // 長毛（垂落）
  const strands = [];
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1;
    const z = -0.82 + (Math.floor(i / 2) / 14) * 1.64 + (hash(i * 3) - 0.5) * 0.04;
    const p = pivot(body, side * (0.56 + hash(i * 7) * 0.03), -0.15, z);
    p.rotation.set((hash(i * 5) - 0.5) * 0.2, 0, side * (0.1 + hash(i) * 0.1));
    const l = 0.38 + hash(i) * 0.26;
    box(p, 0.12, l, 0.2 + hash(i * 9) * 0.06, [FUR, FUR_D, FUR_S][Math.floor(hash(i + 4) * 3)], 0, -l / 2, 0, 0.45);
    box(p, 0.1, 0.14, 0.12, FUR_D, 0, -l - 0.04, 0, 0.45); // 尾段收尖
    strands.push(p);
  }
  // 金色胸甲 + 紅十字
  const plate = pivot(body, 0, 0.05, -0.88);
  mbox(plate, 0.95, 0.75, 0.12, GOLDM, 0, 0, 0, 0.3);
  mbox(plate, 0.99, 0.07, 0.14, GOLDD, 0, 0.36, 0, 0.3);
  box(plate, 0.14, 0.5, 0.04, RED, 0, 0, -0.07, 0.2);
  box(plate, 0.42, 0.14, 0.04, RED, 0, 0.08, -0.07, 0.2);
  // 紅披風：由膊頭披落去後面（薄、金邊、白十字）
  const cape = pivot(body, 0, 0.5, -0.08);
  box(cape, 1.2, 0.05, 1.05, RED, 0, 0.0, 0.5, 0.2); // 背上嘅布
  box(cape, 0.16, 0.06, 1.0, 0xffffff, 0, 0.01, 0.52, 0.2); // 白十字（背）
  box(cape, 0.6, 0.06, 0.14, 0xffffff, 0, 0.01, 0.3, 0.2);
  mbox(cape, 0.3, 0.12, 0.12, GOLDM, 0, 0.02, -0.12, 0.3); // 金扣
  const capeL = [-1, 1].map((s) => {
    const side = pivot(cape, s * 0.52, 0, 0.1);
    side.rotation.z = s * 0.06;
    box(side, 0.05, 0.42, 0.95, RED, s * 0.05, -0.2, 0.42, 0.2);
    mbox(side, 0.06, 0.05, 0.96, GOLDM, s * 0.05, -0.41, 0.42, 0.3);
    for (let k = 0; k < 4; k++) { // 尖尖布邊（金邊下面）
      const tab = box(side, 0.05, 0.16, 0.16, RED, s * 0.05, -0.47, 0.06 + k * 0.24, 0.2);
      tab.rotation.x = PI / 4;
      tab.scale.set(1, 0.9, 0.9);
    }
    box(side, 0.06, 0.26, 0.07, 0xffffff, s * 0.08, -0.2, 0.42, 0.2); // 白十字
    box(side, 0.06, 0.07, 0.22, 0xffffff, s * 0.08, -0.14, 0.42, 0.2);
    return side;
  });
  // 尾
  const tail = pivot(root, 0, BODY_Y + 0.3, 0.88);
  box(tail, 0.1, 0.6, 0.1, FUR_D, 0, -0.28, 0.04, 0.4);
  box(tail, 0.18, 0.22, 0.18, FUR, 0, -0.62, 0.04, 0.45);
  // 頭：十字軍頭盔
  const head = pivot(root, 0, BODY_Y + 0.15, -1.08);
  box(head, 0.7, 0.68, 0.62, FUR, 0, 0, 0, 0.4);
  box(head, 0.58, 0.36, 0.3, 0xd9b8a8, 0, -0.22, -0.34, 0.4); // 鼻
  for (const s of [-1, 1]) box(head, 0.07, 0.08, 0.03, 0x4e342e, s * 0.13, -0.18, -0.5, 0.3);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 14), GOLDM);
  ring.position.set(0, -0.3, -0.5);
  head.add(ring); // 金鼻環
  cuteEyes(head, 0.2, 0.02, -0.32, 0.12, { iris: 0x3e2723 });
  for (const s of [-1, 1]) box(head, 0.16, 0.05, 0.04, 0x5d4037, s * 0.2, 0.13, -0.32, 0.3).rotation.z = s * 0.3; // 嚴肅眉
  // 頭盔：銀色頂 + 金邊 + 前面紅十字
  mbox(head, 0.78, 0.3, 0.7, SILVER, 0, 0.32, 0.02, 0.35);
  mbox(head, 0.8, 0.07, 0.72, GOLDM, 0, 0.18, 0.02, 0.3);
  box(head, 0.1, 0.26, 0.04, RED, 0, 0.32, -0.34, 0.2);
  box(head, 0.26, 0.08, 0.04, RED, 0, 0.36, -0.34, 0.2);
  // 頭頂一撮長毛
  for (let i = 0; i < 4; i++) box(head, 0.13, 0.1, 0.08, FUR, (i - 1.5) * 0.13, 0.17, -0.34, 0.45);
  // 大彎角（深色，向外向上再向前）
  for (const s of [-1, 1]) {
    let p = pivot(head, s * 0.38, 0.22, 0.05);
    p.rotation.z = s * -1.45;
    const W = [0.22, 0.2, 0.18, 0.15, 0.12, 0.09];
    const C = [0xeadfc8, 0xd8c9ac, 0xb09d80, 0x7d6b58, 0x4a3d34, 0x2a221e];
    W.forEach((w, i) => {
      const q = pivot(p, 0, i === 0 ? 0 : 0.17, 0);
      q.rotation.set(i === 0 ? 0 : -0.12, 0, i === 0 ? 0 : s * 0.26);
      box(q, w, 0.22, w, C[i], 0, 0.1, 0, 0.42);
      if (i === 0) mbox(q, w + 0.05, 0.07, w + 0.05, GOLDM, 0, 0.04, 0, 0.3); // 角底金環
      p = q;
    });
  }
  for (const s of [-1, 1]) {
    const ear = pivot(head, s * 0.42, 0.02, 0.08);
    ear.rotation.z = s * -1.3;
    box(ear, 0.12, 0.26, 0.08, FUR_S, 0, 0.12, 0, 0.45);
  }
  // 🐾 Issue #39 簽名動作：前腳刨地三下、低頭擺角（準備衝鋒），鼻孔噴白氣，披風飄起；跳：四腳縮埋
  const snort = puffs(head, 0, -0.24, -0.55, { color: 0xffffff, n: 5, size: 0.08, reach: 0.7, spread: 0.18 });
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 6, 0.38);
    const paw = k < 0 ? 0 : bump(k, 0.08, 0.6);
    legs[0].rotation.x += -Math.max(0, Math.sin(t * 9)) * 0.9 * paw;
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? -0.6 : 0.6)));
    root.position.y = Math.abs(Math.sin(t * 6)) * 0.04 * moving;
    root.rotation.x = s * 0.06;
    head.rotation.x = Math.sin(t * 0.9) * 0.07 + (1 - moving) * 0.05 - s * 0.3;
    head.rotation.y = Math.sin(t * 0.6) * 0.15 * (1 - moving) * (1 - s) + Math.sin(t * 6) * 0.25 * (k > 0.55 ? s : 0);
    capeL.forEach((c, i) => (c.rotation.z = (i ? 1 : -1) * (0.06 + Math.sin(t * 3 + i) * 0.03 + moving * 0.1 + s * 0.25)));
    strands.forEach((p, i) => (p.rotation.x = Math.sin(t * 5 + i) * 0.08 * Math.max(moving, s)));
    tail.rotation.z = Math.sin(t * (2.4 + s * 8)) * 0.25;
    snort(t, k > 0.3 ? s : 0);
  };
  g.userData.signature = true;
  g.userData.move = 'walk';
  g.userData.height = 2.4;
  g.scale.setScalar(1.3);
  return g;
}

// ================= 🦘 Mystaroo（Legendary）：巫師袋鼠，紫袍、闊邊紫帽 + 金星、手揸法杖 + 粉紅魔法球 =================
function buildMystaroo() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0xd98b3a;
  const FUR_D = 0xb06a26;
  const CREAM = 0xf6d9a8;
  const PURPLE = 0x5e2a91;
  const PURPLE_D = 0x3f1a66;
  const GOLDM = metal(GOLD, { roughness: 0.3 });
  const ORB = glowMat(0xff6ad5, 2.4, { transparent: true, opacity: 0.9 });
  const HIP_Y = 0.85;
  // 大後腳（大腳板）
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.3, HIP_Y, 0.1);
    box(hip, 0.32, 0.5, 0.55, FUR, 0, -0.2, 0.05, 0.42); // 大髀
    const shin = pivot(hip, 0, -0.42, 0.22);
    box(shin, 0.2, 0.4, 0.22, FUR_D, 0, -0.15, 0, 0.4);
    box(shin, 0.24, 0.12, 0.52, FUR, 0, -0.38, -0.16, 0.42); // 長腳板
    for (const k of [-1, 1]) box(shin, 0.07, 0.07, 0.08, 0x6d4c2a, k * 0.06, -0.4, -0.43, 0.3); // 腳趾
    mbox(shin, 0.26, 0.08, 0.26, GOLDM, 0, -0.27, -0.02, 0.3); // 金腳環
    return { hip, shin };
  });
  // 粗尾（拖地）
  const tail = pivot(root, 0, HIP_Y - 0.05, 0.3);
  tail.rotation.x = 1.9;
  box(tail, 0.28, 0.6, 0.3, FUR, 0, 0.28, 0, 0.42);
  const tail2 = pivot(tail, 0, 0.55, 0);
  tail2.rotation.x = 0.2;
  box(tail2, 0.2, 0.6, 0.22, FUR_D, 0, 0.28, 0, 0.42);
  // 身（企直）+ 紫袍
  const body = pivot(root, 0, HIP_Y, 0);
  box(body, 0.7, 0.95, 0.55, FUR, 0, 0.45, 0, 0.42);
  box(body, 0.46, 0.7, 0.1, CREAM, 0, 0.4, -0.27, 0.45); // 肚
  box(body, 0.36, 0.26, 0.06, 0xe9c48c, 0, 0.18, -0.32, 0.45); // 育兒袋
  box(body, 0.3, 0.03, 0.03, 0xb07a3c, 0, 0.3, -0.35, 0.3);
  // 袍：兩邊 + 後面，前面開（見到肚），金邊
  // 袍：上身貼身（膊頭），下面散開（斗篷），前面開口見到個肚
  for (const s of [-1, 1]) {
    const flap = pivot(body, s * 0.33, 0.92, 0.02);
    flap.rotation.z = s * 0.12; // 向外散
    box(flap, 0.12, 1.05, 0.6, PURPLE, 0, -0.5, 0, 0.3);
    const front = pivot(flap, s * -0.04, 0, -0.3);
    front.rotation.y = s * 0.5;
    box(front, 0.16, 1.05, 0.06, PURPLE, s * -0.07, -0.5, 0, 0.3);
    mbox(front, 0.05, 1.05, 0.07, GOLDM, s * -0.15, -0.5, 0, 0.3); // 前面金邊
    mbox(flap, 0.14, 0.05, 0.62, GOLDM, 0, -1.02, 0, 0.3); // 袍腳金邊
  }
  const back = pivot(body, 0, 0.92, 0.32);
  back.rotation.x = 0.12;
  box(back, 0.76, 1.05, 0.1, PURPLE, 0, -0.5, 0, 0.3);
  mbox(back, 0.78, 0.05, 0.12, GOLDM, 0, -1.02, 0, 0.3);
  // 金色星星點綴
  for (const [x, y, z] of [[-0.43, 0.5, 0.1], [0.43, 0.2, -0.05], [0.0, 0.7, 0.36], [-0.2, 0.15, 0.36]]) {
    const st = box(body, 0.08, 0.08, 0.08, GOLD, x, y, z, 0.1, { emissive: GOLD, emissiveIntensity: 0.6 });
    st.rotation.z = PI / 4;
  }
  // 斗篷領 + 金扣
  box(body, 0.78, 0.14, 0.62, PURPLE_D, 0, 0.94, 0.02, 0.35);
  for (const s of [-1, 1]) box(body, 0.22, 0.1, 0.06, PURPLE_D, s * 0.16, 0.86, -0.3, 0.3).rotation.z = s * 0.5; // 領
  mbox(body, 0.11, 0.11, 0.05, GOLDM, 0, 0.85, -0.33, 0.3).rotation.z = PI / 4; // 金扣
  // 手：右手揸法杖 + 球；左手托住細光
  const arms = [-1, 1].map((s) => {
    const sh = pivot(root, s * 0.42, HIP_Y + 0.85, -0.05);
    box(sh, 0.2, 0.42, 0.22, PURPLE, 0, -0.16, 0, 0.35); // 袖
    mbox(sh, 0.22, 0.06, 0.24, GOLDM, 0, -0.36, 0, 0.3);
    box(sh, 0.14, 0.22, 0.14, FUR, 0, -0.45, 0, 0.4);
    return sh;
  });
  arms[1].rotation.x = -0.7;
  arms[0].rotation.x = -0.8;
  arms[0].rotation.z = -0.45;
  const staff = pivot(arms[1], 0, -0.55, 0);
  staff.rotation.x = 0.7;
  box(staff, 0.07, 1.7, 0.07, 0x5d3a1a, 0, 0.2, 0, 0.4);
  mbox(staff, 0.12, 0.1, 0.12, GOLDM, 0, 1.0, 0, 0.3);
  for (let i = 0; i < 4; i++) { // 金爪托住個球
    const cl = pivot(staff, 0, 1.05, 0);
    cl.rotation.y = (i / 4) * PI * 2;
    const c = mbox(cl, 0.04, 0.2, 0.04, GOLDM, 0.1, 0.1, 0, 0.3);
    c.rotation.z = -0.4;
  }
  const orb = ball(staff, 0.17, 0.17, 0.17, 0, 0, 1.22, 0, ORB);
  const orbHalo = ball(staff, 0.26, 0.26, 0.26, 0, 0, 1.22, 0, new THREE.MeshBasicMaterial({ color: 0xff80ab, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }));
  const handOrb = ball(arms[0], 0.1, 0.1, 0.1, 0, 0, -0.66, -0.06, glowMat(0xea80fc, 2.2));
  // 頭
  const head = pivot(root, 0, HIP_Y + 1.3, -0.06);
  box(head, 0.56, 0.5, 0.52, FUR, 0, 0, 0, 0.4);
  box(head, 0.34, 0.26, 0.3, CREAM, 0, -0.1, -0.32, 0.42); // 長嘴
  box(head, 0.13, 0.08, 0.05, 0x3e2723, 0, -0.02, -0.48, 0.3); // 鼻
  box(head, 0.12, 0.03, 0.03, 0x5d4037, 0, -0.16, -0.48, 0.3);
  const eyes = liveEyes(head, 0.14, 0.07, -0.26, 0.15, { iris: 0x6a1b9a });
  for (const s of [-1, 1]) ball(head, 0.05, 0.035, 0.02, 0, s * 0.21, -0.06, -0.27, material(0xff8a80));
  // 長耳（喺帽邊兩邊伸出嚟）
  for (const s of [-1, 1]) {
    const ear = pivot(head, s * 0.24, 0.22, 0.08);
    ear.rotation.z = s * -0.95;
    box(ear, 0.14, 0.42, 0.08, FUR, 0, 0.2, 0, 0.45);
    box(ear, 0.07, 0.3, 0.03, 0xf0b8a0, 0, 0.2, -0.04, 0.45);
  }
  // 🧙 闊邊巫師帽：闊邊 + 尖頂（屈少少）+ 金帶 + 金星
  const hat = pivot(head, 0, 0.3, 0.04);
  hat.rotation.x = -0.12;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 10), material(PURPLE_D));
  brim.castShadow = true;
  hat.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.32, 8), material(PURPLE));
  crown.position.y = 0.18;
  hat.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.35, 0.08, 8), GOLDM);
  band.position.y = 0.06;
  hat.add(band);
  const top = pivot(hat, 0, 0.32, 0);
  top.rotation.set(0.35, 0, 0.1);
  const tc = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 8), material(PURPLE));
  tc.position.y = 0.26;
  top.add(tc);
  const star = pivot(hat, 0, 0.2, -0.33);
  const starShape = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2 + PI / 2;
    const rr = i % 2 ? 0.06 : 0.14;
    starShape.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  slab(star, starShape, 0.04, GOLD, { key: 'mystaroo-star', smooth: false, extra: { emissive: GOLD, emissiveIntensity: 0.9, metalness: 0.5 } });
  const magic = sparkleCloud(staff, 14, { color: 0xff80ab, size: 0.07, r: 0.35, h: 0.6, y0: 1.0, speed: 0.5, swirl: 2 });
  // 🐾 Issue #39 簽名動作：舉高法杖畫個圈施法，魔法球越嚟越大、粉紅閃粉爆出嚟，最後一下大彈跳
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    // 跳跳跳（袋鼠）
    const ph = (t * 2.6) % 1;
    const big = k < 0 ? 0 : bump(k, 0.72, 0.98);
    const hop = Math.max(moving ? Math.sin(ph * PI) : Math.max(0, Math.sin(t * 1.7)) ** 8 * 0.4 * (1 - s), big * 1.6, jumpK(info));
    arms[1].rotation.x = -0.7 - s * 0.35 + Math.cos(t * 6) * 0.2 * s;
    arms[1].rotation.z = Math.sin(t * 6) * 0.25 * s;
    arms[0].rotation.z = -0.45 - s * 0.6;
    orb.scale.setScalar(0.17 * (1 + s * 0.4));
    blink(eyes, t, 2.2);
    root.position.y = hop * 0.45;
    legs.forEach(({ hip, shin }) => {
      hip.rotation.x = -hop * 0.5;
      shin.rotation.x = hop * 0.6;
    });
    tail.rotation.x = 1.9 - hop * 0.35;
    root.rotation.x = -hop * 0.1;
    head.rotation.z = Math.sin(t * 1.3) * 0.08;
    orb.scale.multiplyScalar(1 + Math.sin(t * 4) * 0.08);
    orbHalo.material.opacity = 0.2 + Math.sin(t * 4) * 0.08 + s * 0.15;
    orbHalo.scale.setScalar(0.26 * (1 + s * 0.5));
    ORB.emissiveIntensity = 2 + Math.sin(t * 4) * 0.6 + s * 2;
    handOrb.position.y = -0.66 + Math.sin(t * 3) * 0.04;
    star.rotation.y = Math.sin(t * 1.5) * 0.4;
    magic(t * (1 + s * 2));
  };
  g.userData.signature = true;
  g.userData.move = 'walk';
  g.userData.height = 2.9;
  g.scale.setScalar(1.15);
  return g;
}

// ================= 🐆 Frost Leopardess（Mythic）：雪豹女王，冰晶皇冠、冰藍頸鍊、腳環、冰光 =================
// Issue #39（2026-12-13）：公仔款（bigCat3：大頭大眼識眨、面紅、梅花斑、超長厚尾），冰晶皇冠 + 頸鍊 + 銀腳環照舊。
// 簽名動作：伏低扭屁股 → 撲出去 → 落地噴一圈霜
function buildFrostLeopardess() {
  const FUR = 0xeee4d2;
  const DARK = 0x6f6a66;
  const MID = 0xd6c9b2;
  const ICE = glowMat(0x7fd8ff, 1.3, { roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.92, flatShading: true });
  const ICE_DEEP = glowMat(0x2f8cff, 1.8, { roughness: 0.1 });
  const SILVER = metal(0xdbe7f5, { roughness: 0.2 });
  let sparkle = null;
  let ring = null;
  let frost = null;
  const g = bigCat3({
    key: 'frostleo', fur: FUR, belly: 0xfaf5ea, iris: 0x26c6da, pad: 0xfaf5ea, nose: 0xf48fb1, size: 1.75,
    tail: { n: 9, seg: 0.2, r0: 0.13, r1: 0.14, colors: (i) => (i === 8 || i % 3 === 2 ? DARK : FUR), bend: -0.16, first: 1.15 },
    more(p) {
      const H = p.H;
      const rand = seeded(77);
      for (const side of [-1, 1]) for (let i = 0; i < 10; i++) rosette(p.root, p.B, side, -0.38 + (i % 5) * 0.18 + (rand() - 0.5) * 0.04, i < 5 ? 0.14 : -0.12, 0.075, DARK, MID);
      for (let i = 0; i < 6; i++) rosette(p.root, p.B, 0, -0.3 + (i % 3) * 0.28, i < 3 ? -0.17 : 0.17, 0.07, DARK, MID);
      for (let i = 0; i < 8; i++) ball(p.head, 0.026, 0.026, 0.02, DARK, (rand() - 0.5) * 0.4, 0.2 + rand() * 0.1, H.fz(0, 0.24) - 0.004);
      // 女王眼線（眼角向上翹）
      for (const s of [-1, 1]) box(p.head, 0.12, 0.022, 0.02, 0x37474f, s * 0.3, 0.16, H.fz(0.3, 0.16) - 0.035, 0.3).rotation.z = s * -0.4;
      // 銀腳環 + 冰藍寶石（前腳）
      p.legs.forEach((l, i) => {
        ball(l.knee, 0.17, 0.08, 0.19, FUR, 0, -0.27, -0.03); // 大毛腳掌
        if (i < 2) {
          mbox(l.knee, 0.27, 0.06, 0.27, SILVER, 0, -0.1, 0, 0.3);
          gem(l.knee, 0.04, ICE_DEEP, 0, -0.1, -0.15, 1.3);
        }
      });
      // 💎 冰晶頸鍊：銀鏈 + 冰晶吊墜
      mbox(p.neck, 0.64, 0.07, 0.56, SILVER, 0, -0.14, 0.12, 0.3);
      gem(p.neck, 0.09, ICE_DEEP, 0, -0.3, -0.18, 1.6);
      for (const s of [-1, 1]) gem(p.neck, 0.05, ICE, s * 0.1, -0.26, -0.15, 1.6);
      for (const [x, z] of [[-0.24, -0.06], [0.24, -0.06], [-0.3, 0.14], [0.3, 0.14]]) gem(p.neck, 0.04, ICE, x, -0.2, z, 1.4);
      // 👑 冰晶皇冠：銀圈 + 一排冰晶尖（中間最高）+ 藍寶石
      const tiara = nm(pivot(p.head, 0, H.h / 2 - 0.02, H.z - 0.02), 'tiara');
      mbox(tiara, 0.5, 0.06, 0.4, SILVER, 0, 0, 0, 0.3);
      for (const [x, h] of [[-0.2, 0.16], [-0.1, 0.26], [0, 0.42], [0.1, 0.26], [0.2, 0.16]]) {
        const sp = new THREE.Mesh(gemGeo, ICE);
        sp.scale.set(0.055, h * 0.6, 0.04);
        sp.position.set(x, 0.03 + h * 0.5, -0.16);
        tiara.add(sp);
      }
      gem(tiara, 0.08, ICE_DEEP, 0, 0.07, -0.21, 1.3);
      // ❄️ 雪花閃粉 + 腳下藍光圈 + 簽名動作嘅霜（落地噴出嚟）
      sparkle = sparkleCloud(p.g, 18, { color: 0xb3e5fc, size: 0.05, r: 0.6, h: 1.3, y0: 0.05, speed: 0.3, swirl: 0.7 });
      ring = glowRing(p.g, 0.75, 0x4fc3f7, 0.45);
      ring.userData.keep = true;
      frost = puffs(p.head, 0, -0.15, H.fz(0, -0.15) - 0.05, { color: 0xb3e5fc, n: 6, size: 0.1, reach: 1.0 });
      p.anim = (t, moving, info) => {
        const s = sig(info);
        const k = sp(info);
        // 伏低（頭 30%）→ 扭屁股 → 撲（50–70%）→ 落地吹霜
        const crouch = k < 0 ? 0 : bump(k, 0.02, 0.55);
        const leap = k < 0 ? 0 : bump(k, 0.45, 0.72);
        p.root.position.y += leap * 0.45 - crouch * 0.14 * (1 - leap);
        p.root.position.z = -leap * 0.5;
        p.root.rotation.x = -crouch * 0.12 + leap * 0.22;
        p.root.rotation.y = Math.sin(t * 22) * 0.06 * crouch * (k < 0.45 ? 1 : 0); // 扭屁股
        if (leap > 0) p.legs.forEach((l) => (l.hip.rotation.x = (l.front ? 1.0 : -0.9) * leap));
        frost(t, k > 0.66 ? s : 0);
        ICE.emissiveIntensity = 1.1 + Math.sin(t * 2.5) * 0.4 + s * 1.2;
        ring.material.opacity = 0.35 + Math.sin(t * 2) * 0.1 + s * 0.3;
        ring.scale.setScalar(1 + (k > 0.6 ? s * 0.6 : 0));
        tiara.rotation.z = Math.sin(t * 1.3) * 0.03;
        sparkle(t);
      };
    },
  });
  g.userData.signature = true;
  g.userData.fidgets = ['look', 'stretch', 'sit', 'look', 'wiggle'];
  return g;
}

// ================= 🦁 The Golden Tyrant（Eternal）：大獅王，深紅鬃毛、金皇冠（紅寶石）、金甲、金光 =================
// Issue #39（2026-12-14）：小朋友話「don't need the cute version」→ 用返舊樣（8dc330d 之前），保留簽名動作：
// 企起身（後腳）大吼（下巴向下張開），鬃毛脹大，金光圈爆開
function buildGoldenTyrant() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0xd9a85b;
  const FUR_L = 0xedc888;
  const FUR_D = 0xb58440;
  const MANE = 0x9b1b1b;
  const MANE_D = 0x6e0f12;
  const MANE_L = 0xc62828;
  const GOLDM = metal(GOLD, { roughness: 0.25, emissive: 0x6b4a00, emissiveIntensity: 0.35 });
  const GOLDD = metal(GOLD_D, { roughness: 0.3 });
  const RUBY = glowMat(0xff1744, 1.5, { roughness: 0.1 });
  const BODY_Y = 1.3;
  const legs = [[-0.4, -0.65], [0.4, -0.65], [-0.4, 0.7], [0.4, 0.7]].map(([x, z], i) => {
    const hip = pivot(root, x, BODY_Y - 0.3, z);
    box(hip, 0.38, 0.6, 0.42, FUR, 0, -0.22, 0, 0.4);
    mbox(hip, 0.4, 0.34, 0.44, GOLDM, 0, -0.62, 0, 0.3); // 金護腿
    mbox(hip, 0.42, 0.06, 0.46, GOLDD, 0, -0.46, 0, 0.3);
    const rg = gem(hip, 0.07, RUBY, 0, -0.62, -0.23, 1.4);
    rg.userData.ruby = true;
    box(hip, 0.4, 0.16, 0.46, FUR_L, 0, -0.88, -0.03, 0.4); // 大掌
    for (const k of [-1, 0, 1]) box(hip, 0.06, 0.06, 0.06, 0xfff3e0, k * 0.11, -0.9, -0.27, 0.3);
    return hip;
  });
  const body = pivot(root, 0, BODY_Y, 0);
  box(body, 0.95, 0.85, 1.85, FUR, 0, 0, 0, 0.4);
  box(body, 0.8, 0.25, 1.5, FUR_L, 0, -0.35, 0, 0.45);
  // 金背甲 + 紅寶石菱形
  const saddle = pivot(body, 0, 0.44, 0.15);
  mbox(saddle, 1.02, 0.12, 0.95, GOLDM, 0, 0, 0, 0.3);
  for (const s of [-1, 1]) {
    mbox(saddle, 0.08, 0.45, 0.95, GOLDM, s * 0.51, -0.22, 0, 0.3);
    mbox(saddle, 0.09, 0.06, 0.97, GOLDD, s * 0.51, -0.44, 0, 0.3);
    const d = mbox(saddle, 0.04, 0.16, 0.16, RUBY, s * 0.56, -0.2, 0, 0.2);
    d.rotation.x = PI / 4;
    for (const z of [-0.32, 0.32]) mbox(saddle, 0.03, 0.06, 0.06, GOLDD, s * 0.56, -0.2, z, 0.3);
  }
  box(saddle, 0.14, 0.04, 0.8, MANE, 0, 0.07, 0, 0.3); // 中間紅布
  // 肩甲（金，帶尖）
  for (const s of [-1, 1]) {
    const pa = pivot(body, s * 0.5, 0.25, -0.62);
    mbox(pa, 0.24, 0.42, 0.5, GOLDM, 0, 0, 0, 0.35);
    mbox(pa, 0.26, 0.06, 0.52, GOLDD, 0, -0.2, 0, 0.3);
    gem(pa, 0.06, RUBY, s * 0.13, 0.03, 0, 1.3);
  }
  // 尾 + 紅毛球
  const tail = pivot(root, 0, BODY_Y + 0.25, 0.92);
  tail.rotation.x = 0.9;
  box(tail, 0.12, 0.12, 0.7, FUR_D, 0, 0, 0.32, 0.4);
  box(tail, 0.24, 0.24, 0.26, MANE, 0, 0.02, 0.72, 0.45);
  // 頭 + 大鬃毛
  const head = pivot(root, 0, BODY_Y + 0.4, -1.05);
  // 鬃毛：一大嚿圓角方塊 + 一圈向後擺嘅一撮撮（好似吹緊風）+ 頂同下巴長毛
  const mane = pivot(head, 0, -0.05, 0.12);
  box(mane, 1.2, 1.2, 0.6, MANE, 0, 0, 0.12, 0.3);
  box(mane, 1.0, 1.05, 0.7, MANE_D, 0, -0.05, 0.5, 0.3); // 後腦鬃（駁身）
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    const p = pivot(mane, Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.02);
    p.rotation.set(-Math.sin(a) * 0.45, Math.cos(a) * 0.45, 0); // 向外再向後
    box(p, 0.5, 0.5, 0.6, [MANE_L, MANE, MANE_D][i % 3], 0, 0, 0.2, 0.3);
  }
  for (let i = 0; i < 4; i++) box(mane, 0.26, 0.42, 0.3, i % 2 ? MANE_D : MANE_L, (i - 1.5) * 0.2, -0.62 - (i % 2) * 0.06, -0.05, 0.3); // 下巴鬃
  box(head, 0.66, 0.6, 0.55, FUR, 0, 0, -0.2, 0.4);
  box(head, 0.42, 0.3, 0.3, FUR_L, 0, -0.15, -0.52, 0.42); // 嘴部
  box(head, 0.2, 0.12, 0.08, 0x5d2a1a, 0, -0.04, -0.68, 0.35); // 鼻
  box(head, 0.06, 0.08, 0.03, 0x3e1a10, 0, -0.14, -0.68, 0.3);
  box(head, 0.22, 0.04, 0.03, 0x3e1a10, 0, -0.22, -0.67, 0.3);
  cuteEyes(head, 0.17, 0.08, -0.48, 0.11, { iris: 0xffb300 });
  for (const s of [-1, 1]) {
    box(head, 0.18, 0.05, 0.04, 0x8d5a2b, s * 0.17, 0.2, -0.48, 0.3).rotation.z = s * 0.28; // 王者眉
    const ear = pivot(head, s * 0.3, 0.3, -0.1);
    box(ear, 0.16, 0.16, 0.08, FUR, 0, 0, 0, 0.45);
    box(ear, 0.09, 0.09, 0.03, FUR_D, 0, 0, -0.04, 0.45);
  }
  // 吼嘅時候張開嘅下巴（平時收埋喺嘴部下面；向下打開）
  const jaw = pivot(head, 0, -0.26, -0.38);
  box(jaw, 0.34, 0.05, 0.26, 0x7a2a2a, 0, 0.0, -0.14, 0.4);
  box(jaw, 0.36, 0.07, 0.28, FUR_L, 0, -0.05, -0.14, 0.4);
  // 👑 金皇冠：圈 + 5 個尖 + 紅寶石
  const crown = pivot(head, 0, 0.4, -0.2);
  crown.scale.setScalar(1.25);
  mbox(crown, 0.6, 0.16, 0.5, GOLDM, 0, 0, 0, 0.25);
  mbox(crown, 0.62, 0.05, 0.52, GOLDD, 0, -0.08, 0, 0.3);
  for (const [x, z] of [[-0.24, -0.2], [0, -0.22], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]]) {
    cone(crown, 0.07, x === 0 ? 0.3 : 0.22, GOLDM, x, x === 0 ? 0.22 : 0.18, z, 0, 0);
    ball(crown, 0.035, 0.035, 0.035, 0, x, x === 0 ? 0.39 : 0.31, z, metal(GOLD));
  }
  gem(crown, 0.07, RUBY, 0, 0.01, -0.27, 1.3);
  for (const s of [-1, 1]) gem(crown, 0.045, RUBY, s * 0.18, 0.01, -0.26, 1.3);
  // ✨ 金光：閃粉 + 腳下金光圈
  const sparkle = sparkleCloud(g, 30, { color: 0xffd54f, size: 0.1, r: 1.6, h: 3.4, y0: 0.1, speed: 0.22, swirl: 0.5 });
  const ring = glowRing(g, 2.0, 0xffc107, 0.55);
  ring.userData.keep = true; // 簽名動作會放大，唔好焊
  g.userData.animate = (t, moving) => {
    walkLegs(legs, t, moving, 5.5, 0.38);
    root.position.y = Math.abs(Math.sin(t * 5.5)) * 0.05 * moving;
    const roar = (1 - moving) * Math.max(0, Math.sin(t * 0.45) - 0.9) * 10; // 間中抬頭（王者吼）
    head.rotation.x = Math.sin(t * 0.9) * 0.05 + roar * 0.35; // 正數 = 抬頭（以前反咗，變咗望地）
    head.rotation.y = Math.sin(t * 0.5) * 0.15 * (1 - moving);
    mane.scale.setScalar(1 + roar * 0.08);
    tail.rotation.y = Math.sin(t * 2) * 0.3;
    RUBY.emissiveIntensity = 1.3 + Math.sin(t * 3) * 0.5;
    ring.material.opacity = 0.45 + Math.sin(t * 2) * 0.12;
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 3.0;
  g.scale.setScalar(1.45);
  const BACK_Z = 0.7; // 後腳位置：企起身嘅軸
  return moves(g, {
    dur: 3.6,
    fidgets: ['look', 'sit', 'stretch', 'look', 'wiggle'],
    sig: (t, s, k) => {
      const rear = k < 0 ? 0 : win(k, 0.05, 0.85);
      const roar = k < 0 ? 0 : win(k, 0.25, 0.8);
      const a = rear * 0.45;
      root.rotation.x = a;
      root.position.y += BACK_Z * Math.sin(a);
      root.position.z = BACK_Z * (1 - Math.cos(a));
      legs[0].rotation.x += rear * (1.0 + Math.sin(t * 9) * 0.25 * roar);
      legs[1].rotation.x += rear * (1.0 + Math.sin(t * 9 + 1.5) * 0.25 * roar);
      legs[2].rotation.x -= rear * 0.45;
      legs[3].rotation.x -= rear * 0.45;
      head.rotation.x += roar * 0.3;
      head.rotation.y *= 1 - roar;
      jaw.rotation.x = -roar * 0.6;
      mane.scale.setScalar(1 + roar * 0.12 + Math.sin(t * 30) * 0.02 * roar);
      RUBY.emissiveIntensity += s * 1.5;
      ring.material.opacity += s * 0.35;
      ring.scale.setScalar(1 + roar * 0.7);
    },
    jump: (j) => {
      legs[0].rotation.x += j * 0.6;
      legs[1].rotation.x += j * 0.6;
      legs[2].rotation.x -= j * 0.6;
      legs[3].rotation.x -= j * 0.6;
      tail.rotation.x = 0.9 - j * 0.4;
    },
  });
}

export const WINTER_MODELS = {
  'Festive Reindeer': buildFestiveReindeer,
  Santa: buildSanta,
  Jokur: buildJokur,
  Darkhowl: buildDarkhowl,
  Crusabull: buildCrusabull,
  Mystaroo: buildMystaroo,
  'Frost Leopardess': buildFrostLeopardess,
  'The Golden Tyrant': buildGoldenTyrant,
  ...XMAS_TRACK_MODELS,
  ...XMAS_MICE_MODELS,
};

// ======================== 👑 Royal Chest ========================
// 紫紅絨布箱 + 金框、金角、皇冠徽章 + 寶石；蓋（lid）pivot 喺後面頂，同 buildMeteorChest 一樣
const additive = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
export function buildRoyalChest() {
  const g = new THREE.Group();
  const VELVET = 0x6a1b9a;
  const VELVET_D = 0x4a148c;
  const GOLDM = metal(GOLD, { roughness: 0.25 });
  const GOLDD = metal(GOLD_D, { roughness: 0.3 });
  const glowM = glowMat(0xffd54f, 2.0);
  const RUBY = glowMat(0xff1744, 1.4, { roughness: 0.1 });
  const SAPH = glowMat(0x2979ff, 1.4, { roughness: 0.1 });
  const base = pivot(g, 0, 0.32, 0);
  box(base, 1.0, 0.6, 0.7, VELVET, 0, 0, 0, 0.1);
  box(base, 1.01, 0.04, 0.71, VELVET_D, 0, -0.12, 0, 0.3);
  // 金框：四條直邊 + 頂底邊
  for (const x of [-0.5, 0.5]) for (const z of [-0.35, 0.35]) mbox(base, 0.1, 0.64, 0.1, GOLDM, x, 0, z, 0.3);
  for (const y of [-0.29, 0.27]) {
    mbox(base, 1.04, 0.07, 0.07, GOLDM, 0, y, -0.355, 0.3);
    mbox(base, 1.04, 0.07, 0.07, GOLDM, 0, y, 0.355, 0.3);
    for (const x of [-0.5, 0.5]) mbox(base, 0.07, 0.07, 0.74, GOLDM, x, y, 0, 0.3);
  }
  for (const x of [-0.25, 0.25]) mbox(base, 0.08, 0.6, 0.72, GOLDD, x, 0, 0, 0.3); // 金帶（發光由 glowM 負責）
  // 前面：皇冠徽章（金）+ 寶石
  const emblem = pivot(base, 0, 0.0, -0.37);
  mbox(emblem, 0.3, 0.12, 0.04, GOLDM, 0, -0.06, 0, 0.3);
  for (const x of [-0.12, 0, 0.12]) cone(emblem, 0.05, x === 0 ? 0.18 : 0.13, GOLDM, x, x === 0 ? 0.08 : 0.05, 0, 0, 0);
  gem(emblem, 0.04, RUBY, 0, -0.06, -0.03, 1.2);
  for (const s of [-1, 1]) gem(emblem, 0.03, SAPH, s * 0.1, -0.06, -0.03, 1.2);
  // 兩邊金手挽
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 12, PI), GOLDM);
    h.position.set(s * 0.52, 0.05, 0);
    h.rotation.set(0, PI / 2, PI);
    base.add(h);
  }
  // 蓋（pivot 喺後面頂）
  const lid = pivot(g, 0, 0.62, 0.35);
  const lidBody = pivot(lid, 0, 0, -0.35);
  box(lidBody, 1.04, 0.2, 0.74, VELVET, 0, 0.1, 0, 0.2);
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 1.03, 24), material(VELVET));
  arch.rotation.z = PI / 2;
  arch.scale.set(0.5, 1, 1);
  arch.position.y = 0.2;
  lidBody.add(arch);
  for (const x of [-0.5, -0.25, 0.25, 0.5]) {
    const inner = x === -0.25 || x === 0.25;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, inner ? 0.08 : 0.1, 24), inner ? glowM : GOLDM);
    band.rotation.z = PI / 2;
    band.scale.set(0.52, 1, 1.02);
    band.position.set(x, 0.2, 0);
    lidBody.add(band);
  }
  mbox(lidBody, 1.06, 0.07, 0.76, GOLDM, 0, 0.0, 0, 0.3);
  // 蓋頂：細皇冠
  const crown = pivot(lidBody, 0, 0.38, 0);
  mbox(crown, 0.34, 0.1, 0.26, GOLDM, 0, 0, 0, 0.3);
  for (const [x, z] of [[-0.13, -0.1], [0, -0.11], [0.13, -0.1], [-0.13, 0.1], [0.13, 0.1]]) cone(crown, 0.045, 0.16, GOLDM, x, 0.12, z, 0, 0);
  gem(crown, 0.045, RUBY, 0, 0.02, -0.14, 1.2);
  gem(crown, 0.05, SAPH, 0, 0.2, 0, 1.4);
  // 前面鎖
  const lock = pivot(lidBody, 0, 0.02, -0.39);
  mbox(lock, 0.18, 0.18, 0.06, GOLDM, 0, 0, 0, 0.3);
  gem(lock, 0.045, RUBY, 0, 0, -0.04, 1.2);
  // 裏面嘅光（開蓋先見到）
  const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), additive(0xffd54f, 0.9));
  innerGlow.rotation.x = -PI / 2;
  innerGlow.position.y = 0.61;
  g.add(innerGlow);
  return { g, lid, base, glowMat: glowM, innerGlow };
}
