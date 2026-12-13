// 🎅 Santa's Track 新寵物（Issue #25 第 3 階段，2026-11-29）：方塊（Roblox）風格，同 winterPets.js 一樣嘅做法
//   🍪 Gingerbread Pup（Rare）：薑餅狗仔，白色糖霜線、紅綠糖鈕、細紅頸巾
//   🐹 Elf Hamster（Epic）：精靈倉鼠，綠色尖帽（金鈴）、尖耳、紅白間條頸巾、捧住一份細禮物
//   🦊 Snow Fox（Legendary）：雪狐，好鬆嘅大白尾、紅色長頸巾（尾會飄）、雪花閃粉
//   🐧 Nutcracker Penguin（Mythic）：胡桃夾子企鵝，紅色軍裝 + 金鈕、高高黑帽 + 金徽、拎住金色指揮棒、會「咔咔」咬嘴
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move

import * as THREE from 'three';
import { box, pivot, material, cuteEyes, ball, BLACK } from './modelKit.js';
import { quad, headBox, eyes2, blush2, mouth, earPoint, longTail, nm, SIDE } from './animals30.js'; // 🐾 Issue #39：公仔款
import { liveEyes, blink, sig, sp, bump, jumpK, puffs, smooth } from './petKit39.js'; // 🐾 Issue #39：識眨眼大眼 + 簽名動作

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
// Issue #39（2026-12-13）：公仔款狗仔（quad：大頭大眼識眨、面紅、垂耳），白色糖霜線、紅綠糖鈕、紅頸巾 + 金鈴照舊。
// 簽名動作：伏低擺「一齊玩啦」姿勢（前低後高）、狂咁搖尾，再追住自己條尾轉一個圈
function buildGingerbreadPup() {
  const COOKIE = 0xb86b2e;
  const COOKIE_D = 0x8f4f1e;
  const ICING = 0xfffdf6;
  const icing = material(ICING, { roughness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.12 });
  let sparkle = null;
  let jingle = null;
  const g = quad({
    fur: COOKIE, legH: 0.46, legW: 0.22, legPos: [0.2, -0.34, 0.36], legOpts: { foot: ICING, toes: COOKIE_D },
    body: { w: 0.7, h: 0.58, d: 1.02, y: 0.72 }, belly: 0xc98a4e,
    neck: [0.96, -0.52], headAt: [0.08, -0.12], walkSpeed: 10, amp: 0.55, height: 1.45, blink: 0.7, tailSpeed: 9, tailAmp: 0.4,
    more(p) {
      const B = p.B;
      // 背上波浪糖霜線（兩條）+ 紅綠糖鈕
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) mbox(p.root, 0.06, 0.04, 0.12, icing, s * (0.2 + (i % 2) * 0.04), B.y + B.h / 2 - 0.01, -0.36 + i * 0.145, 0.4);
      [[-0.22, 0xe53935], [0.06, 0x43a047], [0.32, 0xe53935]].forEach(([z, c]) => ball(p.root, 0.07, 0.045, 0.07, c, 0, B.y + B.h / 2 + 0.01, z, { roughness: 0.25 }));
      for (const l of p.legs) mbox(l.knee, 0.25, 0.04, 0.25, icing, 0, -0.08, 0, 0.4); // 糖霜「襪口」
      // 頭：大大個餅頭 + 糖霜笑口 + 糖霜眉
      box(p.neck, 0.5, 0.44, 0.4, COOKIE, 0, -0.08, 0.06, 0.45);
      const H = headBox(p.head, 0.78, 0.66, 0.6, COOKIE);
      const fz = H.fz(0, -0.14);
      box(p.head, 0.38, 0.26, 0.26, 0xc98a4e, 0, -0.15, fz - 0.06, 0.45); // 口鼻
      ball(p.head, 0.08, 0.06, 0.05, 0x3e2723, 0, -0.08, fz - 0.19);
      for (let i = -2; i <= 2; i++) mbox(p.head, 0.05, 0.04, 0.03, icing, i * 0.055, -0.25 + Math.abs(i) * 0.025, fz - 0.17, 0.4); // 糖霜笑口
      p.eyes = eyes2(p.head, H, 0.18, 0.06, 0.1, { iris: 0x3e2723, turn: 0.25 });
      blush2(p.head, H, 0.28, -0.1, 0.07);
      for (const s of [-1, 1]) mbox(p.head, 0.14, 0.035, 0.03, icing, s * 0.18, 0.21, H.fz(0.18, 0.21) - 0.02, 0.4).rotation.z = s * -0.2;
      for (let i = -2; i <= 2; i++) mbox(p.head, 0.1, 0.045, 0.05, icing, i * 0.12, 0.32 + (i % 2) * 0.02, H.z, 0.4); // 頭頂糖霜波浪
      // 垂耳（邊有糖霜）
      for (const s of [-1, 1]) {
        const ear = nm(pivot(p.head, s * 0.38, 0.2, H.z + 0.06), 'ear' + SIDE[(s + 1) / 2]);
        ear.rotation.z = s * 0.35;
        box(ear, 0.12, 0.32, 0.2, COOKIE_D, 0, -0.14, 0, 0.45);
        mbox(ear, 0.13, 0.04, 0.21, icing, 0, -0.29, 0, 0.4);
        p.ears.push(ear);
      }
      // 頸巾（紅 + 白邊）+ 一粒鈴
      box(p.neck, 0.58, 0.14, 0.5, 0xd32f2f, 0, 0.04, 0.06, 0.4);
      mbox(p.neck, 0.6, 0.035, 0.52, icing, 0, -0.03, 0.06, 0.3);
      jingle = bell(p.neck, 0.065, 0, -0.06, -0.22);
      // 短尾（向上，尾尖有糖霜）
      longTail(p, B.y + 0.18, B.d / 2 - 0.04, 2, 0.14, 0.07, 0.06, () => COOKIE_D, -0.5, -0.7);
      mbox(p.tail[1], 0.13, 0.08, 0.13, icing, 0, 0, 0.16, 0.4);
      sparkle = sparkleCloud(p.g, 10, { color: 0xffe0b2, size: 0.06, r: 0.7, h: 1.3, y0: 0.2, speed: 0.25, swirl: 0.6 });
      p.anim = (t, moving, info) => {
        const s = sig(info);
        const k = sp(info);
        const bow = k < 0 ? 0 : bump(k, 0.02, 0.6);
        const spin = k < 0 ? 0 : smooth((k - 0.55) / 0.4);
        p.root.rotation.x = -bow * 0.28; // 前低後高
        p.root.position.y -= bow * 0.06;
        p.legs.forEach((l) => l.front && ((l.hip.rotation.x += bow * 0.7), (l.knee.rotation.x -= bow * 0.9)));
        p.root.rotation.y = spin * PI * 2;
        p.root.position.y += Math.sin(spin * PI) * 0.18;
        p.tail.forEach((q) => (q.rotation.y += Math.sin(t * 30) * 0.5 * s));
        jingle.rotation.z = Math.sin(t * (5 + s * 12)) * 0.35;
        sparkle(t);
      };
    },
  });
  g.userData.signature = true;
  g.scale.setScalar(1.3);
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
  const eyes = liveEyes(head, 0.18, 0.06, -0.35, 0.17, { iris: 0x3e2723 });
  for (const s of [-1, 1]) ball(head, 0.07, 0.045, 0.02, 0, s * 0.31, -0.06, -0.33, material(0xff8a80));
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
  // 🐾 Issue #39 簽名動作：將份禮物拋上天、轉幾個圈、再接住（開心到面珠脹脹）；跳：雙手舉高
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const toss = k < 0 ? 0 : bump(k, 0.15, 0.85);
    const sw = Math.sin(t * 11) * 0.5 * moving;
    feet[0].rotation.x = sw;
    feet[1].rotation.x = -sw;
    root.position.y = Math.abs(Math.sin(t * 11)) * 0.08 * moving + Math.max(0, Math.sin(t * 3)) ** 8 * 0.18 * (1 - moving) * (1 - s); // 企定就間中跳一跳
    blink(eyes, t, 0.9);
    body.rotation.z = Math.sin(t * 11) * 0.06 * moving;
    head.rotation.z = Math.sin(t * 1.6) * 0.08;
    hat2.rotation.x = 0.45 + Math.sin(t * 4) * 0.12;
    hat3.rotation.x = 0.6 + Math.sin(t * 4 - 0.6) * 0.2;
    hb.rotation.z = Math.sin(t * 12) * 0.35;
    arms.forEach((a, i) => (a.rotation.x = -0.5 + Math.sin(t * 2 + i) * 0.05 - Math.max(jk, s) * 1.6));
    gift.position.y = -0.08 + Math.sin(t * 3) * 0.02 + toss * 1.3;
    gift.position.z = -0.56 + toss * 0.2;
    gift.rotation.set(toss * PI * 3, toss * PI * 2, 0);
    scarfTail.rotation.x = Math.sin(t * 5) * 0.2 + moving * 0.3;
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 2.0;
  g.userData.signature = true;
  g.scale.setScalar(1.05);
  return g;
}

// ================= 🦊 Snow Fox（Legendary）=================
// Issue #39（2026-12-13）：公仔款雪狐（quad：大頭大眼識眨、面紅、大尖耳、超鬆大白尾），紅色長頸巾（尾會飄）+ 雪花髮夾 + 閃粉照舊。
// 簽名動作：聽到雪下面有嘢 → 側頭聽 → 跳高、頭向下插落雪度（狐狸捉老鼠）→ 彈返出嚟，雪花四圍飛
function buildSnowFox() {
  const FUR = 0xf7fbff;
  const FUR_S = 0xdbe7f5; // 淺藍陰影
  const RED = 0xc62828;
  const RED_D = 0x9a1b1b;
  const scarf = [];
  let sparkle = null;
  let flake = null;
  let poof = null;
  const g = quad({
    fur: FUR, legH: 0.5, legW: 0.17, legPos: [0.18, -0.36, 0.38], legOpts: { foot: FUR_S },
    body: { w: 0.62, h: 0.56, d: 1.08, y: 0.76 }, belly: FUR_S,
    neck: [0.98, -0.55], headAt: [0.08, -0.12], walkSpeed: 10, amp: 0.55, height: 1.55, blink: 2.1, tailSpeed: 2.4, tailAmp: 0.14,
    more(p) {
      const B = p.B;
      box(p.neck, 0.64, 0.5, 0.42, FUR, 0, -0.08, 0.06, 0.48); // 頸毛
      const H = headBox(p.head, 0.68, 0.58, 0.52, FUR);
      const fz = H.fz(0, -0.12);
      box(p.head, 0.3, 0.2, 0.28, FUR, 0, -0.13, fz - 0.1, 0.45); // 尖口鼻
      ball(p.head, 0.065, 0.045, 0.04, 0x1a1a1a, 0, -0.07, fz - 0.24);
      mouth(p.head, 0, -0.2, fz - 0.2, 0.03);
      for (const s of [-1, 1]) ball(p.head, 0.11, 0.14, 0.13, 0xffffff, s * 0.34, -0.12, H.z + 0.05); // 面毛
      p.eyes = eyes2(p.head, H, 0.17, 0.06, 0.085, { iris: 0x4fc3f7, lash: 0x546e7a });
      blush2(p.head, H, 0.25, -0.08, 0.06);
      for (const s of [-1, 1]) p.ears.push(earPoint(p.head, s * 0.2, 0.24, H.z + 0.04, 0.22, 0.3, FUR, 0x90a4ae, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.3, key: 'sfx' }));
      // ❄️ 雪花髮夾（藍色發光，慢慢轉）
      flake = nm(pivot(p.head, -0.2, 0.26, H.fz(-0.2, 0.26) - 0.02), 'flake');
      const FL = glowMat(0x80d8ff, 1.4);
      for (let i = 0; i < 3; i++) mbox(flake, 0.22, 0.04, 0.04, FL, 0, 0, 0, 0.3).rotation.z = (i * PI) / 3;
      // 🧣 紅色長頸巾（白色流蘇）+ 兩條尾（飄）
      box(p.neck, 0.6, 0.16, 0.5, RED, 0, 0.02, 0.06, 0.4);
      box(p.neck, 0.62, 0.04, 0.52, 0xffffff, 0, -0.06, 0.06, 0.3);
      for (const [s, len] of [[1, 0.8], [-1, 0.6]]) {
        const seg1 = nm(pivot(p.neck, s * 0.18, 0.02, 0.2), 'scarf' + (s > 0 ? 'R' : 'L'));
        box(seg1, 0.14, 0.05, len * 0.5, RED, 0, 0, len * 0.25, 0.3);
        const seg2 = pivot(seg1, 0, 0, len * 0.5);
        box(seg2, 0.14, 0.05, len * 0.5, RED_D, 0, 0, len * 0.25, 0.3);
        for (let k = 0; k < 3; k++) box(seg2, 0.03, 0.03, 0.1, 0xffffff, -0.045 + k * 0.045, 0, len * 0.5 + 0.04, 0.2);
        scarf.push({ seg1, seg2, s });
      }
      // 超鬆大尾：一嚿嚿越嚟越大，尾尖淺藍
      longTail(p, B.y + 0.1, B.d / 2 - 0.02, 4, 0.22, 0.18, 0.26, (i) => (i % 2 ? FUR_S : FUR), -0.22, 0.7);
      ball(p.tail[3], 0.26, 0.26, 0.32, FUR, 0, 0, 0.28);
      ball(p.tail[3], 0.15, 0.15, 0.14, FUR_S, 0, 0.02, 0.56);
      sparkle = sparkleCloud(p.g, 16, { color: 0xb3e5fc, size: 0.06, r: 0.7, h: 1.6, y0: 0.1, speed: 0.22, swirl: 0.7 });
      poof = puffs(p.root, 0, 0.1, -1.0, { color: 0xffffff, n: 7, size: 0.13, reach: 0.4, spread: 0.6, name: 'snowPoof' });
      p.anim = (t, moving, info) => {
        const s = sig(info);
        const k = sp(info);
        const listen = k < 0 ? 0 : bump(k, 0.02, 0.4);
        const leap = k < 0 ? 0 : bump(k, 0.35, 0.7);
        const dive = k < 0 ? 0 : bump(k, 0.5, 0.92);
        p.head.rotation.z = Math.sin(t * 2.5) * 0.35 * listen;
        p.ears.forEach((e) => (e.rotation.x = -listen * 0.3));
        // 跳起（頭向上）→ 插落雪（頭向下）
        p.root.position.y += leap * 0.7 - dive * 0.25 * (1 - leap);
        p.root.position.z = -leap * 0.35 - dive * 0.3;
        p.root.rotation.x = leap * 0.4 * (k < 0.52 ? 1 : 0) - dive * 0.75;
        if (leap + dive > 0) p.legs.forEach((l) => (l.hip.rotation.x = (l.front ? 1.1 : -0.8) * Math.max(leap, dive)));
        poof(t, k > 0.62 ? s : 0);
        for (const sc of scarf) {
          sc.seg1.rotation.x = 0.75 - moving * 0.6 - leap * 0.6 + Math.sin(t * 6 + sc.s) * 0.12;
          sc.seg1.rotation.y = sc.s * 0.3 + Math.sin(t * 4) * 0.1;
          sc.seg2.rotation.x = Math.sin(t * 7 + sc.s) * 0.25;
        }
        flake.rotation.z = t * 0.8;
        sparkle(t);
      };
    },
  });
  g.userData.signature = true;
  g.userData.fidgets = ['look', 'hop', 'stretch', 'look', 'wiggle', 'sit'];
  g.scale.setScalar(1.7);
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
  const eyes = liveEyes(head, 0.15, 0.04, -0.36, 0.15, { iris: 0x3e2723 });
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
  // 🐾 Issue #39 簽名動作：原地踏步操兵（腳抬好高）、指揮棒轉圈、最後敬禮 + 「咔咔咔」連環咬
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const march = k < 0 ? 0 : bump(k, 0.02, 0.65);
    const salute = k < 0 ? 0 : bump(k, 0.6, 0.98);
    const sw = Math.sin(t * 9) * 0.45 * moving + Math.sin(t * 8) * 0.9 * march;
    feet[0].rotation.x = sw;
    feet[1].rotation.x = -sw;
    feet[0].position.y = 0.12 + Math.max(0, Math.sin(t * 8)) * 0.18 * march;
    feet[1].position.y = 0.12 + Math.max(0, -Math.sin(t * 8)) * 0.18 * march;
    blink(eyes, t, 2.6);
    root.rotation.z = Math.sin(t * 9) * 0.08 * moving + Math.sin(t * 1.6) * 0.03 * (1 - moving); // 企鵝擰下擰下
    root.position.y = Math.abs(Math.sin(t * 9)) * 0.04 * moving;
    // 咔咔咬（胡桃夾子）
    const chomp = Math.max(Math.max(0, Math.sin(t * 6)) ** 4 * (1 - moving * 0.5), Math.abs(Math.sin(t * 14)) * salute);
    beakLow.rotation.x = chomp * 0.45;
    wings[0].rotation.z = -0.1 - Math.sin(t * 9) * 0.15 * moving;
    wings[1].rotation.z = 0.1 + Math.sin(t * 9) * 0.15 * moving;
    wings[1].rotation.x = (1 - moving) * Math.sin(t * 2.2) * 0.5 * (1 - s); // 企定：揮指揮棒（好似指揮樂隊）
    wings[0].rotation.z += -salute * 2.3; // 敬禮（左翼舉到帽邊）
    wings[0].rotation.x = salute * 0.4;
    baton.rotation.y = march * t * 12;
    plume.rotation.x = Math.sin(t * 5) * 0.12;
    sparkle(t);
    sparkle2(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 3.0;
  g.userData.signature = true;
  g.scale.setScalar(1.15);
  return g;
}

export const XMAS_TRACK_MODELS = {
  'Gingerbread Pup': buildGingerbreadPup,
  'Elf Hamster': buildElfHamster,
  'Snow Fox': buildSnowFox,
  'Nutcracker Penguin': buildNutcrackerPenguin,
};
