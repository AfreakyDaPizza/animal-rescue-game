// 🎮 Christmas 小遊戲寵物嘅 3D 樣（Issue #33；數值喺 src/data/miniGamePets.js）
// 🎅 Decorator Santa（Tree Decorator）、🦌 Reindeero and Santa（Santa Driver）、❄️ Snowdilo（Snowball Fight）、🌲 Taiga Golem（Catch & Tame 100 隻 Legendary）
// 全部面向 -z；userData.animate(t, moving)、userData.height、userData.move
import * as THREE from 'three';
import { beast } from './animals20.js';
import { box, pivot, ball, cuteEyes, material } from './modelKit.js';
import { quad, headBox, eyes2, blush2, mouth, earPoint, longTail, SIDE, nm } from './animals30.js'; // 🐾 Issue #39 第 2 階段：Snowdilo 公仔款
import { liveEyes, blink, sig, sp, bump, jumpK, smooth } from './petKit39.js'; // 🐾 Issue #39：識眨眼大眼 + 簽名動作

const PI = Math.PI;
const glow = (c, k = 1.4) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.35 });
const RED = 0xd32f2f;
const WHITE = 0xfafafa;
const SKIN = 0xf1c8a8;
const GOLD = 0xffc93c;

// 細 Santa（企／坐都得）：回傳 { g, armL, armR, legs }
function miniSanta(parent, s = 1, sitting = false) {
  const g = pivot(parent);
  g.scale.setScalar(s);
  const legs = [-1, 1].map((k) => {
    const l = pivot(g, k * 0.13, 0.42, 0);
    box(l, 0.18, 0.3, 0.2, RED, 0, -0.15, 0, 0.3);
    box(l, 0.2, 0.12, 0.26, 0x1a1a1a, 0, -0.34, -0.03, 0.3);
    if (sitting) l.rotation.x = PI / 2.2;
    return l;
  });
  ball(g, 0.3, 0.3, 0.26, RED, 0, 0.62, 0); // 大肚
  box(g, 0.5, 0.08, 0.4, 0x1a1a1a, 0, 0.55, 0, 0.3); // 皮帶
  box(g, 0.1, 0.08, 0.05, GOLD, 0, 0.55, -0.2, 0.2);
  box(g, 0.14, 0.32, 0.06, WHITE, 0, 0.7, -0.25, 0.3); // 白毛
  const arms = [-1, 1].map((k) => {
    const a = pivot(g, k * 0.3, 0.78, 0);
    box(a, 0.13, 0.3, 0.14, RED, 0, -0.13, 0, 0.3);
    ball(a, 0.07, 0.07, 0.07, WHITE, 0, -0.3, 0);
    return a;
  });
  const head = pivot(g, 0, 1.02, 0);
  ball(head, 0.19, 0.19, 0.18, SKIN, 0, 0, 0);
  ball(head, 0.17, 0.14, 0.1, WHITE, 0, -0.1, -0.11); // 鬍
  ball(head, 0.04, 0.04, 0.04, 0xff8a80, 0, -0.01, -0.18);
  const eyes = liveEyes(head, 0.065, 0.04, -0.165, 0.085, { iris: 0x4a8fd8 });
  box(head, 0.36, 0.06, 0.34, WHITE, 0, 0.14, 0, 0.45); // 帽邊
  const hat = pivot(head, 0, 0.17, 0);
  hat.rotation.z = 0.3;
  for (let i = 0; i < 3; i++) box(hat, 0.3 - i * 0.08, 0.12, 0.28 - i * 0.08, RED, 0, 0.07 + i * 0.1, 0, 0.3);
  ball(hat, 0.06, 0.06, 0.06, WHITE, 0, 0.38, 0);
  return { g, armL: arms[0], armR: arms[1], legs, head, eyes };
}

// ================= 🎅 DECORATOR SANTA =================
function buildDecoratorSanta() {
  const g = new THREE.Group();
  const s = miniSanta(g, 1.2);
  // 舉高一粒金星（右手）
  s.armR.rotation.x = -2.6;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glow(GOLD, 1.8));
  star.position.set(0, -0.4, 0);
  s.armR.add(star);
  // 身上掛滿彩帶 + 波波
  const tinsel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 24), glow(0xffd740, 0.8));
  tinsel.position.y = 0.75 * 1.2;
  tinsel.rotation.x = PI / 2 + 0.3;
  g.add(tinsel);
  const cols = [0xe53935, 0x43a047, 0x1e88e5, 0xffd740, 0xab47bc];
  const balls = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: cols[i % 5], metalness: 0.5, roughness: 0.25 }));
    m.position.set(Math.cos(a) * 0.36, 0.72 * 1.2 + Math.sin(a * 2) * 0.04, Math.sin(a) * 0.32);
    g.add(m);
    balls.push(m);
  }
  // 拖住一細棵聖誕樹（左手邊）
  const tree = pivot(g, -0.55, 0, 0.05);
  box(tree, 0.08, 0.2, 0.08, 0x6d4c41, 0, 0.1, 0, 0.2);
  for (let k = 0; k < 3; k++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.28 - k * 0.07, 0.3, 7), material(0x2e7d32));
    c.position.y = 0.32 + k * 0.2;
    tree.add(c);
  }
  const tstar = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), glow(GOLD, 2));
  tstar.position.y = 0.85;
  tree.add(tstar);
  // 🐾 Issue #39 簽名動作：舉高粒金星轉一個圈跳一跳（好似放上樹頂），金星同彩帶爆光；跳：雙手舉高
  const starM = star.material;
  g.userData.animate = (t, moving, info) => {
    const sg = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    s.legs[0].rotation.x = Math.sin(t * 8) * 0.5 * moving;
    s.legs[1].rotation.x = -s.legs[0].rotation.x;
    s.g.position.y = Math.abs(Math.sin(t * 8)) * 0.05 * moving + (k < 0 ? 0 : bump(k, 0.4, 0.75)) * 0.35;
    s.g.rotation.y = k < 0 ? 0 : smooth((k - 0.1) / 0.6) * PI * 2;
    star.rotation.y = t * (2 + sg * 8);
    starM.emissiveIntensity = 1.8 + sg * 2.5;
    tinsel.material.emissiveIntensity = 0.8 + sg * 1.2;
    s.armR.rotation.z = Math.sin(t * 2) * 0.15;
    s.armL.rotation.x = -jk * 2.4 - sg * 0.6;
    blink(s.eyes, t, 0.5);
    balls.forEach((b, i) => (b.material.emissiveIntensity = 0));
    tstar.rotation.y = t * 1.5;
    s.head.rotation.y = Math.sin(t * 0.8) * 0.25;
  };
  g.userData.signature = true;
  g.userData.height = 1.75;
  g.userData.move = 'walk';
  g.scale.setScalar(1.4);
  return g;
}

// ================= 🦌 REINDEERO AND SANTA =================
function buildReindeero() {
  let saddle = null;
  let nose = null;
  let rd = null;
  let rdEyes = null;
  const g = beast({
    legs: { x: 0.24, zf: -0.42, zb: 0.4, h: 0.72, w: 0.17, color: 0x8d5a3b, paw: 0x3e2723 },
    body: { w: 0.66, h: 0.56, d: 1.2, y: 0.98, color: 0x9c6644 },
    belly: 0xf3e5d0,
    head: { w: 0.42, h: 0.42, d: 0.48, y: 1.55, z: -0.72, color: 0x9c6644 },
    tail: { y: 1.12, w: 0.14, h: 0.14, d: 0.16, color: 0xf3e5d0 },
    eyes: false,
    extras(p) {
      rd = p;
      rdEyes = liveEyes(p.head, 0.1, 0.05, -0.24, 0.11, { iris: 0x5d4037, lash: 0x3e2723 }); // 🐾 Issue #39：識眨眼
      // 紅鼻（發光）+ 鹿角
      nose = ball(p.head, 0.08, 0.08, 0.08, 0, 0, -0.06, -0.27, glow(0xff1744, 2));
      for (const k of [-1, 1]) {
        const a = pivot(p.head, k * 0.15, 0.2, 0.08);
        a.rotation.z = -k * 0.4;
        box(a, 0.07, 0.5, 0.07, 0x6d4c41, 0, 0.25, 0, 0.3);
        box(a, 0.06, 0.26, 0.06, 0x6d4c41, k * 0.12, 0.36, 0, 0.3).rotation.z = -k * 0.8;
        box(a, 0.06, 0.2, 0.06, 0x6d4c41, -k * 0.05, 0.42, 0.06, 0.3).rotation.x = 0.6;
      }
      for (const k of [-1, 1]) box(p.head, 0.16, 0.08, 0.06, 0x9c6644, k * 0.25, 0.12, 0.06, 0.4);
      // 頸圈鈴
      box(p.root, 0.5, 0.1, 0.5, RED, 0, 1.3, -0.62, 0.45);
      ball(p.root, 0.07, 0.07, 0.07, 0, 0, 1.22, -0.86, glow(GOLD, 0.6));
      // 馬鞍（紅 + 金邊）+ Santa 坐喺上面
      box(p.root, 0.72, 0.1, 0.6, RED, 0, 1.3, 0.1, 0.3);
      box(p.root, 0.74, 0.04, 0.62, GOLD, 0, 1.26, 0.1, 0.2);
      saddle = miniSanta(p.root, 0.95, true);
      saddle.g.position.set(0, 1.0, 0.18);
    },
  });
  const prev = g.userData.animate;
  // 🐾 Issue #39 簽名動作：馴鹿用後腳企起身（好似要起飛），Santa 雙手舉高大笑，紅鼻閃好光；跳：四腳縮埋
  g.userData.animate = (t, moving, info) => {
    const sg = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    prev(t, moving);
    const rear = k < 0 ? 0 : bump(k, 0.1, 0.8);
    rd.root.rotation.x = rear * 0.4;
    rd.root.position.z = rear * 0.25;
    rd.root.position.y += rear * 0.2;
    rd.legs.forEach((l, i) => (l.hip.rotation.x += (i < 2 ? 1.0 * rear + 0.6 * jk : -0.4 * rear - 0.6 * jk)));
    rd.neck.rotation.x += rear * 0.3;
    if (saddle) {
      saddle.g.position.y = 1.0 + Math.abs(Math.sin(t * 9)) * 0.05 * moving;
      saddle.armR.rotation.x = -1.2 + Math.sin(t * 3) * 0.6 - sg * 1.3; // 揮手
      saddle.armL.rotation.x = -0.8 - sg * 1.9;
      saddle.head.rotation.x = -sg * 0.25;
      blink(saddle.eyes, t, 2.3);
    }
    if (nose) nose.material.emissiveIntensity = 1.6 + Math.sin(t * 5) * 0.8 + sg * 3;
    blink(rdEyes, t, 0.4);
  };
  g.userData.signature = true;
  g.userData.height = 2.6;
  g.scale.setScalar(1.3);
  return g;
}

// ================= ❄️ SNOWDILO（雪球犰狳）=================
// Issue #39 第 2 階段：公仔款（大眼冰藍眼珠、識眨眼、面紅、笑口），一圈圈雪白／冰藍殼帶、殼上閃冰晶、長尖鼻、細耳、藍色頸巾、有環紋嘅尾
function buildSnowdilo() {
  const skin = 0xd7ccc8;
  const legC = 0xc7b8a8;
  let shell = null;
  const g = quad({
    fur: skin, legH: 0.22, legW: 0.12, legPos: [0.2, -0.26, 0.28], legColor: legC, legOpts: { foot: 0x8d7b6b, toes: 0xf4f9ff },
    body: { w: 0.52, h: 0.3, d: 0.8, y: 0.34 },
    neck: [0.4, -0.42], headAt: [0.02, -0.06], walkSpeed: 12, amp: 0.55, height: 0.75, blink: 0.9, look: 0.4, tailSpeed: 3,
    more(p) {
      shell = pivot(p.root, 0, 0.36, 0); // 雪球殼：一圈圈殼帶
      for (let i = 0; i < 6; i++) {
        const r = 0.36 - Math.abs(i - 2.5) * 0.035;
        ball(shell, r, r * 0.95, 0.09, i % 2 ? 0xf4f9ff : 0xd6ecff, 0, 0.02, -0.32 + i * 0.13);
      }
      ball(shell, 0.3, 0.29, 0.4, 0xd6ecff, 0, 0.0, 0.0); // 殼帶中間填滿
      const ice = glow(0x80d8ff, 1.2);
      for (let k = 0; k < 6; k++) {
        const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), ice);
        fl.position.set((k % 2 ? 1 : -1) * 0.15, 0.33, -0.32 + k * 0.13);
        shell.add(fl);
      }
      const H = headBox(p.head, 0.36, 0.32, 0.34, skin);
      const fz = H.fz(0, -0.07);
      box(p.head, 0.12, 0.1, 0.22, legC, 0, -0.07, fz - 0.08, 0.45); // 長尖鼻
      ball(p.head, 0.045, 0.035, 0.035, 0x5d4037, 0, -0.05, fz - 0.2);
      mouth(p.head, 0, -0.12, fz - 0.14, 0.016);
      p.eyes = eyes2(p.head, H, 0.09, 0.04, 0.065, { iris: 0x4fc3f7 });
      blush2(p.head, H, 0.13, -0.06, 0.03);
      for (const s of [-1, 1]) p.ears.push(earPoint(p.head, s * 0.12, 0.13, H.z + 0.05, 0.1, 0.14, legC, 0xe8b8b0, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.4, key: 'snowdilo' }));
      box(p.neck, 0.36, 0.08, 0.3, 0x1e88e5, 0, 0.0, 0.02, 0.45); // 頸巾（雪仗戰士）
      box(p.neck, 0.08, 0.16, 0.05, 0x1e88e5, 0.12, -0.08, -0.14, 0.4);
      longTail(p, 0.32, 0.42, 3, 0.14, 0.06, 0.035, (i) => (i % 2 ? 0xd6ecff : skin), -0.1, 0.3);
      // 🐾 Issue #39 簽名動作：縮埋做一粒雪球（頭、腳、尾收埋），向前碌一個圈再彈返出嚟
      p.anim = (t, moving, info) => {
        const k = sp(info);
        const curl = k < 0 ? 0 : bump(k, 0.02, 0.98);
        const a = k < 0 ? 0 : smooth((k - 0.2) / 0.6) * PI * 2;
        shell.position.y = 0.36 + Math.abs(Math.sin(t * 12)) * 0.02 * moving;
        shell.scale.setScalar(1 + curl * 0.15);
        p.neck.rotation.x += curl * 0.9;
        p.neck.position.z = -0.42 + curl * 0.18;
        p.legs.forEach((l) => (l.hip.scale.y = 1 - curl * 0.85));
        p.tail.forEach((q) => (q.rotation.x += curl * 0.8));
        p.root.rotation.x = -a;
        p.root.position.z = -0.36 * Math.sin(a);
        p.root.position.y += 0.36 * (1 - Math.cos(a)) + curl * 0.06;
        ice.emissiveIntensity = 1 + Math.sin(t * 3) * 0.4 + curl;
      };
    },
  });
  g.userData.signature = true;
  g.scale.setScalar(1.6);
  return g;
}

// ================= 🌲 TAIGA GOLEM（石 + 青苔 + 結冰松樹）=================
// Issue #39（2026-12-13）：公仔款石頭人 —— 圓圓嘅大石身、大頭、識眨眼嘅大眼（綠色發光眼珠）、青苔面紅、細笑口，
// 背上結冰松樹、心口綠色核心、手臂冰晶照舊。簽名動作：舉高一隻腳「咚」一聲跺落地，個身震、核心爆光、地上一圈衝擊波
function buildTaigaGolem() {
  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  const STONE = 0x7d8b96;
  const STONE2 = 0x63717b;
  const MOSS = 0x5a8f3e;
  const coreM = glow(0x69f0ae, 1.6);
  const body = nm(pivot(root, 0, 2.1, 0), 'torso');
  box(body, 1.7, 1.5, 1.2, STONE, 0, 0, 0, 0.42);
  box(body, 1.74, 0.42, 1.24, MOSS, 0, 0.62, 0, 0.42); // 青苔肩
  ball(body, 0.6, 0.5, 0.2, STONE2, 0, -0.05, -0.56); // 心口石板
  for (const [x, y, z, r] of [[0.55, -0.4, -0.5, 0.16], [-0.6, 0.2, -0.52, 0.12], [0.62, 0.3, 0.5, 0.14]]) ball(body, r, r * 0.8, r * 0.5, STONE2, x, y, z); // 石紋
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), coreM);
  core.position.set(0, 0.05, -0.72);
  core.userData.keep = true;
  body.add(core);
  // 背上一排結冰松樹
  for (let i = 0; i < 4; i++) {
    const tr = pivot(body, -0.6 + i * 0.4, 0.8, 0.25 + (i % 2) * 0.18);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.27 - k * 0.07, 0.36, 7), material(k === 2 ? 0xe3f2fd : 0x2e7d32));
      c.position.y = 0.2 + k * 0.22 + (i % 2) * 0.1;
      tr.add(c);
    }
  }
  // 大頭（圓圓）+ 青苔頭頂 + 大眼
  const head = nm(pivot(body, 0, 1.3, -0.22), 'head');
  box(head, 1.0, 0.82, 0.86, STONE2, 0, 0, 0, 0.46);
  box(head, 1.04, 0.22, 0.9, MOSS, 0, 0.36, 0, 0.42);
  for (let i = 0; i < 4; i++) ball(head, 0.1, 0.06, 0.1, MOSS, -0.33 + i * 0.22, 0.48, -0.2 + (i % 2) * 0.2); // 青苔一嚿嚿
  const eyes = liveEyes(head, 0.22, 0.04, -0.43, 0.24, { iris: 0x2ecc71 });
  for (const s of [-1, 1]) ball(head, 0.1, 0.06, 0.03, MOSS, s * 0.36, -0.14, -0.43); // 青苔面紅
  for (const s of [-1, 1]) ball(head, 0.06, 0.02, 0.02, 0x37474f, s * 0.06, -0.24, -0.44); // 細笑口
  ball(head, 0.1, 0.03, 0.02, 0x37474f, 0, -0.27, -0.44);
  // 大手（石拳）+ 冰晶
  const ICE = glow(0x80d8ff, 1.2);
  const arms = [-1, 1].map((k) => {
    const a = nm(pivot(body, k * 1.05, 0.45, 0), k < 0 ? 'armL' : 'armR');
    ball(a, 0.34, 0.32, 0.34, MOSS, 0, 0, 0);
    box(a, 0.46, 1.0, 0.46, STONE, 0, -0.72, 0, 0.42);
    ball(a, 0.36, 0.32, 0.36, STONE2, 0, -1.38, 0);
    for (let c = 0; c < 2; c++) {
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), ICE);
      cr.position.set(k * 0.18, -0.5 - c * 0.45, -0.22);
      a.add(cr);
    }
    return a;
  });
  // 粗短腳
  const legs = [-1, 1].map((k) => {
    const l = nm(pivot(root, k * 0.48, 1.4, 0), k < 0 ? 'legL' : 'legR');
    box(l, 0.62, 1.3, 0.62, STONE2, 0, -0.7, 0, 0.42);
    box(l, 0.7, 0.24, 0.8, STONE, 0, -1.28, -0.06, 0.42);
    ball(l, 0.36, 0.14, 0.36, MOSS, 0, -0.08, 0);
    return l;
  });
  // 衝擊波（跺腳先見）
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.1, 32), new THREE.MeshBasicMaterial({ color: 0xb2ffd6, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  wave.rotation.x = -PI / 2;
  wave.position.y = 0.05;
  wave.visible = false;
  wave.userData.keep = true;
  g.add(wave);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const w = Math.sin(t * 3.5) * moving;
    const lift = k < 0 ? 0 : bump(k, 0.05, 0.5);
    const slam = k < 0 ? 0 : Math.max(0, 1 - Math.abs(k - 0.5) / 0.08); // 落地嗰下
    const after = k < 0 ? 0 : Math.max(0, Math.min(1, (k - 0.5) / 0.4));
    legs[0].rotation.x = w * 0.35 + lift * 1.0 + jk * 0.4;
    legs[1].rotation.x = -w * 0.35 + jk * 0.4;
    arms[0].rotation.x = -w * 0.4 - lift * 0.6 + jk * -1.2;
    arms[1].rotation.x = w * 0.4 - lift * 0.6 + jk * -1.2;
    arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * (lift * 0.5 + jk * 0.3)));
    body.rotation.z = w * 0.04 - lift * 0.08 + Math.sin(t * 40) * 0.03 * slam;
    body.position.y = 2.1 + Math.abs(Math.sin(t * 3.5)) * 0.06 * moving - slam * 0.12;
    head.rotation.y = Math.sin(t * 0.6) * 0.2 * (1 - moving) * (1 - s);
    head.rotation.x = slam * 0.15;
    core.rotation.y = t * 1.5;
    coreM.emissiveIntensity = 1.3 + Math.sin(t * 2.5) * 0.6 + slam * 3 + s * 0.8;
    wave.visible = after > 0 && after < 1;
    wave.scale.setScalar(1 + after * 2.5);
    wave.material.opacity = 0.7 * (1 - after);
    blink(eyes, t, 1.9);
  };
  g.userData.signature = true;
  g.userData.fidgets = ['look', 'wiggle', 'look', 'stretch'];
  g.userData.height = 4.6;
  g.userData.move = 'walk';
  return g;
}

export const MINI_GAME_MODELS = {
  'Decorator Santa': buildDecoratorSanta,
  'Reindeero and Santa': buildReindeero,
  Snowdilo: buildSnowdilo,
  'Taiga Golem': buildTaigaGolem,
};
