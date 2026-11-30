// 🎅 Santa's Track 新寵物（Issue #25 第 3 階段，2026-11-29）：方塊（Roblox）風格，同 winterPets.js 一樣嘅做法
//   🍪 Gingerbread Pup（Rare）：薑餅狗仔，白色糖霜線、紅綠糖鈕、細紅頸巾
//   🐹 Elf Hamster（Epic）：精靈倉鼠，綠色尖帽（金鈴）、尖耳、紅白間條頸巾、捧住一份細禮物
//   🦊 Snow Fox（Legendary）：雪狐，好鬆嘅大白尾、紅色長頸巾（尾會飄）、雪花閃粉
//   🐧 Nutcracker Penguin（Mythic）：胡桃夾子企鵝，紅色軍裝 + 金鈕、高高黑帽 + 金徽、拎住金色指揮棒、會「咔咔」咬嘴
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move

import * as THREE from 'three';
import { box, pivot, material, cuteEyes, ball, BLACK } from './modelKit.js';

const PI = Math.PI;
const glowMat = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const metal = (color, extra = {}) => material(color, { metalness: 0.65, roughness: 0.3, ...extra });
const GOLD = 0xffc93c;
function mbox(parent, w, h, d, m, x, y, z, round = 0.2) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m;
  return mesh;
}
function walkLegs(legs, t, moving, speed = 7, amp = 0.5) {
  const sw = Math.sin(t * speed) * amp * moving;
  legs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw));
}
function sparkleCloud(parent, n, { color = 0xffffff, size = 0.08, r = 1, h = 1.5, y0 = 0, speed = 0.4, swirl = 1 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: i * 2.399, k: (i * 0.618) % 1, s: 0.6 + ((i * 7) % 5) / 6, rr: 0.4 + ((i * 13) % 7) / 10 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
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
function bell(parent, s, x, y, z) {
  const p = pivot(parent, x, y, z);
  ball(p, s, s * 0.95, s, 0, 0, -s * 0.9, 0, metal(GOLD));
  box(p, s * 1.4, s * 0.22, s * 0.22, 0x3a2a10, 0, -s * 1.15, 0, 0.4);
  return p;
}

// ================= 🍪 Gingerbread Pup（Rare）=================
function buildGingerbreadPup() {
  const g = new THREE.Group();
  const root = pivot(g);
  const COOKIE = 0xb86b2e;
  const COOKIE_D = 0x8f4f1e;
  const ICING = 0xfffdf6;
  const BODY_Y = 0.82;
  const icing = material(ICING, { roughness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.12 });
  const legs = [[-0.24, -0.38], [0.24, -0.38], [-0.24, 0.4], [0.24, 0.4]].map(([x, z]) => {
    const hip = pivot(root, x, BODY_Y - 0.12, z);
    box(hip, 0.26, 0.6, 0.28, COOKIE, 0, -0.32, 0, 0.4);
    mbox(hip, 0.28, 0.06, 0.3, icing, 0, -0.52, 0, 0.4); // 糖霜「襪」
    return hip;
  });
  const body = pivot(root, 0, BODY_Y, 0);
  box(body, 0.72, 0.6, 1.15, COOKIE, 0, 0.05, 0, 0.42);
  // 背上波浪糖霜線（兩條）+ 紅綠糖鈕
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1]) mbox(body, 0.06, 0.05, 0.14, icing, s * (0.2 + (i % 2) * 0.05), 0.36, -0.42 + i * 0.17, 0.4);
  }
  [[0, 0.37, -0.25, 0xe53935], [0, 0.37, 0.05, 0x43a047], [0, 0.37, 0.35, 0xe53935]].forEach(([x, y, z, c]) => ball(body, 0.08, 0.05, 0.08, c, x, y, z, { roughness: 0.25 }));
  // 頸巾（紅 + 白邊）+ 一粒鈴
  box(body, 0.66, 0.16, 0.36, 0xd32f2f, 0, 0.18, -0.55, 0.35);
  mbox(body, 0.68, 0.04, 0.38, icing, 0, 0.1, -0.55, 0.3);
  bell(body, 0.07, 0, 0.06, -0.75);
  // 尾（短短向上，尾尖有糖霜）
  const tail = pivot(root, 0, BODY_Y + 0.2, 0.55);
  tail.rotation.x = -0.7;
  box(tail, 0.14, 0.4, 0.14, COOKIE_D, 0, 0.18, 0, 0.4);
  mbox(tail, 0.16, 0.08, 0.16, icing, 0, 0.36, 0, 0.4);
  // 頭：大大個餅頭 + 糖霜笑口 + 糖霜眉 + 粉紅面珠
  const head = pivot(root, 0, BODY_Y + 0.48, -0.62);
  box(head, 0.74, 0.66, 0.6, COOKIE, 0, 0, 0, 0.42);
  box(head, 0.4, 0.28, 0.3, COOKIE_D, 0, -0.14, -0.36, 0.42); // 口鼻
  ball(head, 0.08, 0.07, 0.06, 0x3e2723, 0, -0.06, -0.52);
  // 糖霜笑口（一粒粒）
  for (let i = -2; i <= 2; i++) mbox(head, 0.06, 0.05, 0.03, icing, i * 0.07, -0.25 + Math.abs(i) * 0.03, -0.515, 0.4);
  cuteEyes(head, 0.17, 0.08, -0.31, 0.13, { iris: 0x3e2723 });
  for (const s of [-1, 1]) {
    mbox(head, 0.14, 0.04, 0.03, icing, s * 0.17, 0.22, -0.31, 0.4).rotation.z = s * -0.2;
    ball(head, 0.07, 0.05, 0.02, 0, s * 0.27, -0.08, -0.3, material(0xff8a80));
    // 垂耳（邊有糖霜）
    const ear = pivot(head, s * 0.38, 0.22, 0.02);
    ear.rotation.z = s * 0.35;
    box(ear, 0.16, 0.42, 0.26, COOKIE_D, 0, -0.18, 0, 0.42);
    mbox(ear, 0.17, 0.05, 0.27, icing, 0, -0.38, 0, 0.4);
  }
  // 頭頂一條糖霜波浪
  for (let i = -2; i <= 2; i++) mbox(head, 0.1, 0.05, 0.05, icing, i * 0.12, 0.31 + (i % 2) * 0.02, -0.2, 0.4);
  const sparkle = sparkleCloud(g, 10, { color: 0xffe0b2, size: 0.07, r: 0.9, h: 1.6, y0: 0.2, speed: 0.25, swirl: 0.6 });
  g.userData.animate = (t, moving) => {
    walkLegs(legs, t, moving, 9, 0.55);
    root.position.y = Math.abs(Math.sin(t * 9)) * 0.07 * moving + Math.abs(Math.sin(t * 2.2)) * 0.03 * (1 - moving);
    tail.rotation.z = Math.sin(t * (moving ? 16 : 9)) * 0.5; // 搖尾
    head.rotation.z = Math.sin(t * 1.4) * 0.12 * (1 - moving); // 側頭仔
    head.rotation.x = Math.sin(t * 9) * 0.05 * moving;
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 1.7;
  g.scale.setScalar(1.1);
  return g;
}

// ================= 🐹 Elf Hamster（Epic）=================
function buildElfHamster() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0xe0a060;
  const FUR_L = 0xfff1dc;
  const GREEN = 0x2e9e44;
  const GREEN_D = 0x1b7a30;
  const RED = 0xd32f2f;
  const BODY_Y = 0.62;
  const feet = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.22, 0.16, -0.05);
    box(p, 0.22, 0.14, 0.32, 0xc62828, 0, -0.06, -0.06, 0.4); // 紅色尖鞋
    const toe = box(p, 0.1, 0.1, 0.16, 0xc62828, 0, 0.0, -0.26, 0.4);
    toe.rotation.x = -0.6;
    ball(p, 0.04, 0.04, 0.04, 0, 0, 0.06, -0.33, metal(GOLD));
    return p;
  });
  const body = pivot(root, 0, BODY_Y, 0);
  box(body, 0.95, 0.85, 0.85, FUR, 0, 0, 0, 0.48); // 圓碌碌
  box(body, 0.66, 0.6, 0.2, FUR_L, 0, -0.06, -0.38, 0.45); // 白肚
  // 綠色精靈背心（鋸齒邊）+ 金扣腰帶
  box(body, 0.98, 0.36, 0.88, GREEN, 0, 0.1, 0.02, 0.42);
  box(body, 1.0, 0.1, 0.9, 0x1a1a1a, 0, -0.08, 0.02, 0.3);
  mbox(body, 0.16, 0.14, 0.05, metal(GOLD), 0, -0.08, -0.46, 0.25);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const tooth = box(body, 0.14, 0.14, 0.06, i % 2 ? RED : GREEN_D, Math.sin(a) * 0.48, -0.17, Math.cos(a) * 0.45, 0.2);
    tooth.rotation.set(0, a, PI / 4);
  }
  // 手 + 捧住一份細禮物
  const arms = [-1, 1].map((s) => {
    const p = pivot(body, s * 0.36, 0.08, -0.36);
    box(p, 0.16, 0.26, 0.16, FUR, 0, -0.1, -0.04, 0.45);
    return p;
  });
  const gift = pivot(body, 0, -0.08, -0.56);
  box(gift, 0.34, 0.3, 0.3, 0x1e88e5, 0, 0, 0, 0.2);
  box(gift, 0.36, 0.32, 0.07, 0xffd54f, 0, 0, 0, 0.2);
  box(gift, 0.07, 0.32, 0.32, 0xffd54f, 0, 0, 0, 0.2);
  for (const s of [-1, 1]) box(gift, 0.12, 0.08, 0.06, 0xffd54f, s * 0.07, 0.2, 0, 0.4).rotation.z = s * -0.5;
  // 頭（大大個，面珠肥肥）
  const head = pivot(root, 0, BODY_Y + 0.62, -0.05);
  box(head, 0.84, 0.66, 0.7, FUR, 0, 0, 0, 0.46);
  for (const s of [-1, 1]) ball(head, 0.2, 0.17, 0.16, FUR_L, s * 0.27, -0.14, -0.26); // 肥面珠
  box(head, 0.3, 0.16, 0.12, FUR_L, 0, -0.12, -0.36, 0.45);
  ball(head, 0.06, 0.045, 0.04, 0xf48fb1, 0, -0.06, -0.42);
  box(head, 0.12, 0.08, 0.03, 0xffffff, 0, -0.22, -0.4, 0.3); // 兩隻門牙
  box(head, 0.01, 0.08, 0.035, 0xbdbdbd, 0, -0.22, -0.41, 0.1);
  cuteEyes(head, 0.18, 0.06, -0.36, 0.13, { iris: 0x3e2723 });
  for (const s of [-1, 1]) ball(head, 0.06, 0.04, 0.02, 0, s * 0.3, -0.02, -0.33, material(0xff8a80));
  // 尖耳（精靈）
  for (const s of [-1, 1]) {
    const ear = pivot(head, s * 0.42, 0.12, 0.05);
    ear.rotation.z = s * -1.0;
    box(ear, 0.12, 0.34, 0.1, FUR, 0, 0.14, 0, 0.4);
    box(ear, 0.06, 0.22, 0.04, 0xf8bbd0, 0, 0.12, -0.05, 0.4);
  }
  // 紅白間條頸巾
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    box(root, 0.24, 0.14, 0.12, i % 2 ? 0xffffff : RED, Math.sin(a) * 0.36, BODY_Y + 0.38, Math.cos(a) * 0.34, 0.3).rotation.y = a;
  }
  const scarfTail = pivot(root, 0.22, BODY_Y + 0.35, -0.32);
  box(scarfTail, 0.14, 0.34, 0.06, RED, 0, -0.16, 0, 0.3);
  box(scarfTail, 0.14, 0.08, 0.07, 0xffffff, 0, -0.3, 0, 0.3);
  // 精靈帽：白毛邊 + 綠帽身（尖、向後彎）+ 金鈴
  box(head, 0.78, 0.13, 0.68, 0xfafafa, 0, 0.32, 0, 0.45);
  const hat1 = pivot(head, 0, 0.38, 0.02);
  box(hat1, 0.6, 0.3, 0.52, GREEN, 0, 0.14, 0, 0.4);
  const hat2 = pivot(hat1, 0, 0.28, 0.02);
  hat2.rotation.x = 0.45;
  box(hat2, 0.38, 0.3, 0.34, GREEN, 0, 0.14, 0, 0.4);
  const hat3 = pivot(hat2, 0, 0.28, 0);
  hat3.rotation.x = 0.6;
  box(hat3, 0.2, 0.3, 0.2, GREEN_D, 0, 0.14, 0, 0.4);
  const hb = bell(hat3, 0.08, 0, 0.42, 0);
  const sparkle = sparkleCloud(g, 14, { color: 0xb9f6ca, size: 0.07, r: 0.85, h: 1.8, y0: 0.2, speed: 0.3, swirl: 0.9 });
  g.userData.animate = (t, moving) => {
    const sw = Math.sin(t * 11) * 0.5 * moving;
    feet[0].rotation.x = sw;
    feet[1].rotation.x = -sw;
    root.position.y = Math.abs(Math.sin(t * 11)) * 0.08 * moving + Math.max(0, Math.sin(t * 3)) ** 8 * 0.18 * (1 - moving); // 企定就間中跳一跳
    body.rotation.z = Math.sin(t * 11) * 0.06 * moving;
    head.rotation.z = Math.sin(t * 1.6) * 0.08;
    hat2.rotation.x = 0.45 + Math.sin(t * 4) * 0.12;
    hat3.rotation.x = 0.6 + Math.sin(t * 4 - 0.6) * 0.2;
    hb.rotation.z = Math.sin(t * 12) * 0.35;
    arms.forEach((a, i) => (a.rotation.x = -0.5 + Math.sin(t * 2 + i) * 0.05));
    gift.position.y = -0.08 + Math.sin(t * 3) * 0.02;
    scarfTail.rotation.x = Math.sin(t * 5) * 0.2 + moving * 0.3;
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 2.0;
  g.scale.setScalar(1.05);
  return g;
}

// ================= 🦊 Snow Fox（Legendary）=================
function buildSnowFox() {
  const g = new THREE.Group();
  const root = pivot(g);
  const FUR = 0xf7fbff;
  const FUR_S = 0xdbe7f5; // 淺藍陰影
  const RED = 0xc62828;
  const RED_D = 0x9a1b1b;
  const BODY_Y = 0.95;
  const legs = [[-0.2, -0.45], [0.2, -0.45], [-0.2, 0.45], [0.2, 0.45]].map(([x, z]) => {
    const hip = pivot(root, x, BODY_Y - 0.15, z);
    box(hip, 0.2, 0.7, 0.22, FUR, 0, -0.35, 0, 0.4);
    box(hip, 0.22, 0.12, 0.26, FUR_S, 0, -0.72, -0.02, 0.4);
    return hip;
  });
  const body = pivot(root, 0, BODY_Y, 0);
  box(body, 0.6, 0.55, 1.25, FUR, 0, 0, 0, 0.45);
  box(body, 0.5, 0.2, 0.9, FUR_S, 0, -0.24, 0, 0.45);
  // 🧣 紅色長頸巾（白色流蘇）+ 兩條尾（飄）
  box(root, 0.6, 0.2, 0.56, RED, 0, BODY_Y + 0.24, -0.52, 0.4);
  box(root, 0.62, 0.05, 0.58, 0xffffff, 0, BODY_Y + 0.13, -0.52, 0.3);
  const scarf = [];
  for (const [s, len] of [[1, 0.9], [-1, 0.7]]) {
    const p = pivot(root, s * 0.2, BODY_Y + 0.25, -0.38);
    const seg1 = pivot(p, 0, 0, 0);
    box(seg1, 0.16, 0.06, len * 0.5, RED, 0, 0, len * 0.25, 0.3);
    const seg2 = pivot(seg1, 0, 0, len * 0.5);
    box(seg2, 0.16, 0.06, len * 0.5, RED_D, 0, 0, len * 0.25, 0.3);
    for (let k = 0; k < 3; k++) box(seg2, 0.03, 0.03, 0.12, 0xffffff, -0.05 + k * 0.05, 0, len * 0.5 + 0.05, 0.2);
    scarf.push({ seg1, seg2, s });
  }
  // 大鬆尾（一節節，尾尖淺藍）
  const tail = [];
  let tp = pivot(root, 0, BODY_Y + 0.12, 0.62);
  tp.rotation.x = -0.6;
  [[0.36, 0.42], [0.44, 0.42], [0.42, 0.4], [0.3, 0.34]].forEach(([w, l], i) => {
    const q = pivot(tp, 0, i === 0 ? 0 : 0.38, 0);
    q.rotation.x = i === 0 ? 0 : 0.28;
    box(q, w, l, w, i === 3 ? FUR_S : FUR, 0, l / 2, 0, 0.48);
    tail.push(q);
    tp = q;
  });
  // 頭：尖嘴 + 大尖耳
  const head = pivot(root, 0, BODY_Y + 0.5, -0.72);
  box(head, 0.62, 0.52, 0.52, FUR, 0, 0, 0, 0.42);
  for (const s of [-1, 1]) box(head, 0.2, 0.26, 0.2, FUR, s * 0.3, -0.12, 0.02, 0.45); // 面毛
  const snout = box(head, 0.3, 0.22, 0.36, FUR, 0, -0.1, -0.38, 0.42);
  snout.rotation.x = 0.08;
  ball(head, 0.07, 0.06, 0.05, BLACK, 0, -0.04, -0.57);
  cuteEyes(head, 0.15, 0.06, -0.27, 0.12, { iris: 0x4fc3f7 });
  for (const s of [-1, 1]) {
    const ear = pivot(head, s * 0.2, 0.22, 0.04);
    ear.rotation.z = s * -0.25;
    box(ear, 0.2, 0.36, 0.1, FUR, 0, 0.16, 0, 0.35);
    box(ear, 0.1, 0.24, 0.04, 0x90a4ae, 0, 0.14, -0.05, 0.35);
    ball(head, 0.05, 0.035, 0.02, 0, s * 0.24, -0.08, -0.27, material(0xffb3c1));
  }
  // ❄️ 雪花髮夾（藍色發光）
  const flake = pivot(head, -0.18, 0.28, -0.2);
  for (let i = 0; i < 3; i++) mbox(flake, 0.26, 0.05, 0.05, glowMat(0x80d8ff, 1.4), 0, 0, 0, 0.3).rotation.z = (i * PI) / 3;
  const sparkle = sparkleCloud(g, 18, { color: 0xb3e5fc, size: 0.09, r: 1.1, h: 2.4, y0: 0.1, speed: 0.22, swirl: 0.7 });
  g.userData.animate = (t, moving) => {
    walkLegs(legs, t, moving, 8, 0.5);
    root.position.y = Math.abs(Math.sin(t * 8)) * 0.05 * moving;
    tail.forEach((q, i) => (q.rotation.z = Math.sin(t * 2.4 - i * 0.6) * (0.12 + moving * 0.1)));
    head.rotation.y = Math.sin(t * 0.7) * 0.2 * (1 - moving);
    head.rotation.x = Math.sin(t * 1.1) * 0.05;
    for (const sc of scarf) {
      sc.seg1.rotation.x = -0.4 - moving * 0.6 + Math.sin(t * 6 + sc.s) * 0.12;
      sc.seg1.rotation.y = sc.s * 0.3 + Math.sin(t * 4) * 0.1;
      sc.seg2.rotation.x = Math.sin(t * 7 + sc.s) * 0.25;
    }
    flake.rotation.z = t * 0.8;
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 2.1;
  g.scale.setScalar(1.25);
  return g;
}

// ================= 🐧 Nutcracker Penguin（Mythic）=================
function buildNutcrackerPenguin() {
  const g = new THREE.Group();
  const root = pivot(g);
  const BLK = 0x20242c;
  const WHITE = 0xf8f8f4;
  const RED = 0xc62828;
  const RED_D = 0x9a1b1b;
  const GOLDM = metal(GOLD, { emissive: 0x6d4300, emissiveIntensity: 0.25 });
  const feet = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.22, 0.12, 0);
    box(p, 0.28, 0.1, 0.4, 0xff9800, 0, -0.06, -0.12, 0.35);
    box(p, 0.3, 0.24, 0.3, BLK, 0, 0.08, 0, 0.3); // 黑靴
    mbox(p, 0.32, 0.05, 0.32, GOLDM, 0, 0.2, 0, 0.3);
    return p;
  });
  const body = pivot(root, 0, 0.95, 0);
  box(body, 0.95, 1.15, 0.8, BLK, 0, 0, 0.05, 0.45);
  box(body, 0.66, 0.95, 0.12, WHITE, 0, -0.06, -0.36, 0.45); // 白肚
  // 紅色軍裝外套（前面開，露白肚）+ 金鈕 + 金肩章 + 白色交叉帶
  for (const s of [-1, 1]) {
    box(body, 0.2, 1.0, 0.82, RED, s * 0.4, -0.02, 0.05, 0.35);
    for (let k = 0; k < 3; k++) ball(body, 0.05, 0.05, 0.03, 0, s * 0.27, 0.28 - k * 0.24, -0.42, GOLDM);
  }
  box(body, 0.98, 0.2, 0.84, RED_D, 0, -0.5, 0.05, 0.3); // 衫腳
  mbox(body, 1.0, 0.06, 0.86, GOLDM, 0, -0.4, 0.05, 0.3);
  box(body, 0.98, 0.12, 0.84, BLK, 0, -0.25, 0.05, 0.3); // 黑腰帶
  mbox(body, 0.18, 0.15, 0.05, GOLDM, 0, -0.25, -0.38, 0.25);
  const sash = box(body, 0.12, 1.1, 0.05, WHITE, 0, 0.1, -0.43, 0.2);
  sash.rotation.z = 0.6;
  // 翼（紅袖 + 金肩章 + 白手套）；右翼拎住金色指揮棒
  const wings = [-1, 1].map((s) => {
    const p = pivot(body, s * 0.52, 0.38, 0.02);
    box(p, 0.18, 0.75, 0.42, RED, 0, -0.35, 0, 0.4);
    mbox(p, 0.3, 0.1, 0.48, GOLDM, s * 0.02, 0.02, 0, 0.3);
    for (let k = 0; k < 4; k++) mbox(p, 0.03, 0.16, 0.03, GOLDM, s * 0.12, -0.08, -0.15 + k * 0.1, 0.3);
    box(p, 0.2, 0.16, 0.3, WHITE, 0, -0.74, 0, 0.4);
    return p;
  });
  const baton = pivot(wings[1], 0, -0.78, -0.1);
  baton.rotation.x = -1.1;
  mbox(baton, 0.06, 0.7, 0.06, GOLDM, 0, 0.3, 0, 0.3);
  ball(baton, 0.08, 0.08, 0.08, 0, 0, 0.68, 0, glowMat(0xfff59d, 1.8));
  // 頭（黑）+ 白面 + 大黃嘴（上下兩塊：會咔咔咬）
  const head = pivot(root, 0, 1.85, -0.02);
  box(head, 0.78, 0.62, 0.66, BLK, 0, 0, 0, 0.45);
  box(head, 0.6, 0.42, 0.1, WHITE, 0, -0.04, -0.31, 0.45);
  cuteEyes(head, 0.15, 0.04, -0.37, 0.12, { iris: 0x3e2723 });
  for (const s of [-1, 1]) {
    ball(head, 0.07, 0.05, 0.02, 0, s * 0.24, -0.1, -0.36, material(0xff8a80));
    box(head, 0.14, 0.045, 0.03, BLK, s * 0.15, 0.17, -0.37, 0.3).rotation.z = s * -0.15; // 眉
  }
  box(head, 0.34, 0.1, 0.16, WHITE, 0, -0.24, -0.38, 0.4); // 胡桃夾子白鬍子
  const beakTop = pivot(head, 0, -0.1, -0.36);
  box(beakTop, 0.24, 0.1, 0.3, 0xffa000, 0, 0, -0.12, 0.35);
  const beakLow = pivot(head, 0, -0.16, -0.36);
  box(beakLow, 0.2, 0.08, 0.24, 0xff8f00, 0, -0.02, -0.1, 0.35);
  // 高高黑帽（胡桃夾子帽）+ 金帶 + 紅徽 + 白羽毛
  box(head, 0.7, 0.1, 0.62, GOLD, 0, 0.32, 0, 0.3);
  box(head, 0.62, 0.62, 0.56, BLK, 0, 0.66, 0, 0.3);
  mbox(head, 0.64, 0.08, 0.58, GOLDM, 0, 0.5, 0, 0.3);
  mbox(head, 0.64, 0.08, 0.58, GOLDM, 0, 0.9, 0, 0.3);
  mbox(head, 0.22, 0.26, 0.05, GOLDM, 0, 0.68, -0.29, 0.3);
  box(head, 0.12, 0.14, 0.04, RED, 0, 0.68, -0.31, 0.3);
  const plume = pivot(head, 0, 0.97, 0.05);
  box(plume, 0.14, 0.4, 0.14, WHITE, 0, 0.18, 0, 0.45);
  box(plume, 0.12, 0.2, 0.12, RED, 0, 0.42, 0.04, 0.45);
  // ✨ 金色 + 紅色閃粉
  const sparkle = sparkleCloud(g, 20, { color: 0xffe082, size: 0.09, r: 1.1, h: 2.8, y0: 0.1, speed: 0.25, swirl: 0.6 });
  const sparkle2 = sparkleCloud(g, 10, { color: 0xff5252, size: 0.07, r: 0.9, h: 2.6, y0: 0.2, speed: 0.3, swirl: -0.8 });
  g.userData.animate = (t, moving) => {
    const sw = Math.sin(t * 9) * 0.45 * moving;
    feet[0].rotation.x = sw;
    feet[1].rotation.x = -sw;
    root.rotation.z = Math.sin(t * 9) * 0.08 * moving + Math.sin(t * 1.6) * 0.03 * (1 - moving); // 企鵝擰下擰下
    root.position.y = Math.abs(Math.sin(t * 9)) * 0.04 * moving;
    // 咔咔咬（胡桃夾子）
    const chomp = Math.max(0, Math.sin(t * 6)) ** 4 * (1 - moving * 0.5);
    beakLow.rotation.x = chomp * 0.45;
    wings[0].rotation.z = -0.1 - Math.sin(t * 9) * 0.15 * moving;
    wings[1].rotation.z = 0.1 + Math.sin(t * 9) * 0.15 * moving;
    wings[1].rotation.x = (1 - moving) * Math.sin(t * 2.2) * 0.5; // 企定：揮指揮棒（好似指揮樂隊）
    plume.rotation.x = Math.sin(t * 5) * 0.12;
    sparkle(t);
    sparkle2(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 3.0;
  g.scale.setScalar(1.15);
  return g;
}

export const XMAS_TRACK_MODELS = {
  'Gingerbread Pup': buildGingerbreadPup,
  'Elf Hamster': buildElfHamster,
  'Snow Fox': buildSnowFox,
  'Nutcracker Penguin': buildNutcrackerPenguin,
};
