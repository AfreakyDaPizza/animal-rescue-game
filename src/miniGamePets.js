// 🎮 Christmas 小遊戲寵物嘅 3D 樣（Issue #33；數值喺 src/data/miniGamePets.js）
// 🎅 Decorator Santa（Tree Decorator）、🦌 Reindeero and Santa（Santa Driver）、❄️ Snowdilo（Snowball Fight）、🌲 Taiga Golem（Catch & Tame 100 隻 Legendary）
// 全部面向 -z；userData.animate(t, moving)、userData.height、userData.move
import * as THREE from 'three';
import { beast } from './animals20.js';
import { box, pivot, ball, cuteEyes, material } from './modelKit.js';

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
  cuteEyes(head, 0.06, 0.04, -0.17, 0.07);
  box(head, 0.36, 0.06, 0.34, WHITE, 0, 0.14, 0, 0.45); // 帽邊
  const hat = pivot(head, 0, 0.17, 0);
  hat.rotation.z = 0.3;
  for (let i = 0; i < 3; i++) box(hat, 0.3 - i * 0.08, 0.12, 0.28 - i * 0.08, RED, 0, 0.07 + i * 0.1, 0, 0.3);
  ball(hat, 0.06, 0.06, 0.06, WHITE, 0, 0.38, 0);
  return { g, armL: arms[0], armR: arms[1], legs, head };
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
  g.userData.animate = (t, moving) => {
    s.legs[0].rotation.x = Math.sin(t * 8) * 0.5 * moving;
    s.legs[1].rotation.x = -s.legs[0].rotation.x;
    s.g.position.y = Math.abs(Math.sin(t * 8)) * 0.05 * moving;
    star.rotation.y = t * 2;
    s.armR.rotation.z = Math.sin(t * 2) * 0.15;
    balls.forEach((b, i) => (b.material.emissiveIntensity = 0));
    tstar.rotation.y = t * 1.5;
    s.head.rotation.y = Math.sin(t * 0.8) * 0.25;
  };
  g.userData.height = 1.75;
  g.userData.move = 'walk';
  g.scale.setScalar(1.4);
  return g;
}

// ================= 🦌 REINDEERO AND SANTA =================
function buildReindeero() {
  let saddle = null;
  let nose = null;
  const g = beast({
    legs: { x: 0.24, zf: -0.42, zb: 0.4, h: 0.72, w: 0.17, color: 0x8d5a3b, paw: 0x3e2723 },
    body: { w: 0.66, h: 0.56, d: 1.2, y: 0.98, color: 0x9c6644 },
    belly: 0xf3e5d0,
    head: { w: 0.42, h: 0.42, d: 0.48, y: 1.55, z: -0.72, color: 0x9c6644 },
    tail: { y: 1.12, w: 0.14, h: 0.14, d: 0.16, color: 0xf3e5d0 },
    eyeOpts: { iris: 0x5d4037 },
    extras(p) {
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
  g.userData.animate = (t, moving) => {
    prev(t, moving);
    if (saddle) {
      saddle.g.position.y = 1.0 + Math.abs(Math.sin(t * 9)) * 0.05 * moving;
      saddle.armR.rotation.x = -1.2 + Math.sin(t * 3) * 0.6; // 揮手
      saddle.armL.rotation.x = -0.8;
    }
    if (nose) nose.material.emissiveIntensity = 1.6 + Math.sin(t * 5) * 0.8;
  };
  g.userData.height = 2.6;
  g.scale.setScalar(1.3);
  return g;
}

// ================= ❄️ SNOWDILO（雪球殼穿山甲）=================
function buildSnowdilo() {
  let shell = null;
  const g = beast({
    legs: { x: 0.2, zf: -0.28, zb: 0.3, h: 0.22, w: 0.13, color: 0xc7b8a8, paw: 0x8d7b6b },
    body: { w: 0.5, h: 0.2, d: 0.8, y: 0.3, color: 0xd7ccc8 },
    head: { w: 0.28, h: 0.24, d: 0.36, y: 0.42, z: -0.5, color: 0xd7ccc8 },
    tail: { y: 0.3, w: 0.1, h: 0.08, d: 0.4, color: 0xd7ccc8, angle: 0.3 },
    eyeOpts: { iris: 0x4fc3f7 },
    walkSpeed: 12,
    extras(p) {
      // 雪球殼：一圈圈白色殼帶 + 冰藍間條
      shell = pivot(p.root, 0, 0.42, 0);
      for (let i = 0; i < 6; i++) {
        const z = -0.3 + i * 0.12;
        const r = 0.34 - Math.abs(i - 2.5) * 0.03;
        const band = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, PI * 2, 0, PI / 2), material(i % 2 ? 0xf4f9ff : 0xd6ecff));
        band.scale.set(1, 0.95, 0.38);
        band.position.z = z;
        shell.add(band);
      }
      for (let k = 0; k < 6; k++) {
        const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), glow(0x80d8ff, 1.2));
        fl.position.set((k % 2 ? 1 : -1) * 0.15, 0.27, -0.3 + k * 0.12);
        shell.add(fl);
      }
      // 長鼻 + 細耳
      box(p.head, 0.12, 0.1, 0.2, 0xc7b8a8, 0, -0.04, -0.24, 0.4);
      ball(p.head, 0.04, 0.03, 0.03, 0, 0, -0.03, -0.35, material(0x5d4037));
      for (const k of [-1, 1]) {
        const e = box(p.head, 0.07, 0.12, 0.04, 0xc7b8a8, k * 0.1, 0.15, 0.06, 0.4);
        p.ears.push(e);
      }
      // 頸巾（雪仗戰士）
      box(p.root, 0.36, 0.08, 0.32, 0x1e88e5, 0, 0.42, -0.36, 0.45);
    },
  });
  const prev = g.userData.animate;
  g.userData.animate = (t, moving) => {
    prev(t, moving);
    if (shell) shell.position.y = 0.42 + Math.abs(Math.sin(t * 12)) * 0.02 * moving;
  };
  g.userData.height = 0.75;
  g.scale.setScalar(1.6);
  return g;
}

// ================= 🌲 TAIGA GOLEM（石 + 青苔 + 結冰松樹）=================
function buildTaigaGolem() {
  const g = new THREE.Group();
  const root = pivot(g);
  const STONE = 0x6d7b86;
  const STONE2 = 0x56636d;
  const MOSS = 0x4f7d3a;
  const coreM = glow(0x69f0ae, 1.6);
  const body = pivot(root, 0, 2.2, 0);
  box(body, 1.8, 1.6, 1.2, STONE, 0, 0, 0, 0.15);
  box(body, 1.84, 0.4, 1.24, MOSS, 0, 0.7, 0, 0.2); // 青苔肩
  box(body, 1.0, 0.7, 0.2, STONE2, 0, 0.1, -0.62, 0.2);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), coreM);
  core.position.set(0, 0.15, -0.7);
  body.add(core);
  // 背上一排結冰松樹
  for (let i = 0; i < 5; i++) {
    const tr = pivot(body, -0.7 + i * 0.35, 0.85, 0.25 + (i % 2) * 0.2);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.28 - k * 0.07, 0.36, 7), material(k === 2 ? 0xe3f2fd : 0x1b5e20));
      c.position.y = 0.2 + k * 0.22 + (i % 2) * 0.1;
      tr.add(c);
    }
  }
  // 頭
  const head = pivot(body, 0, 1.15, -0.2);
  box(head, 0.8, 0.6, 0.7, STONE2, 0, 0, 0, 0.15);
  box(head, 0.84, 0.18, 0.74, MOSS, 0, 0.3, 0, 0.2);
  const eyeM = glow(0x69f0ae, 2.2);
  for (const k of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), eyeM);
    e.position.set(k * 0.18, 0.05, -0.36);
    head.add(e);
  }
  // 大手（石拳）
  const arms = [-1, 1].map((k) => {
    const a = pivot(body, k * 1.1, 0.5, 0);
    box(a, 0.55, 0.55, 0.55, MOSS, 0, 0, 0, 0.2);
    box(a, 0.48, 1.1, 0.48, STONE, 0, -0.8, 0, 0.15);
    box(a, 0.62, 0.55, 0.62, STONE2, 0, -1.5, 0, 0.15);
    for (let c = 0; c < 2; c++) {
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glow(0x80d8ff, 1.2));
      cr.position.set(k * 0.2, -0.5 - c * 0.5, -0.25);
      a.add(cr);
    }
    return a;
  });
  // 腳
  const legs = [-1, 1].map((k) => {
    const l = pivot(root, k * 0.5, 1.4, 0);
    box(l, 0.6, 1.4, 0.6, STONE2, 0, -0.7, 0, 0.15);
    box(l, 0.66, 0.2, 0.7, MOSS, 0, -0.1, 0, 0.2);
    return l;
  });
  g.userData.animate = (t, moving) => {
    const w = Math.sin(t * 3.5) * moving;
    legs[0].rotation.x = w * 0.35;
    legs[1].rotation.x = -w * 0.35;
    arms[0].rotation.x = -w * 0.4;
    arms[1].rotation.x = w * 0.4;
    body.rotation.z = w * 0.04;
    body.position.y = 2.2 + Math.abs(Math.sin(t * 3.5)) * 0.06 * moving;
    core.rotation.y = t * 1.5;
    coreM.emissiveIntensity = 1.3 + Math.sin(t * 2.5) * 0.6;
    eyeM.emissiveIntensity = 1.8 + Math.sin(t * 3) * 0.5;
    head.rotation.y = Math.sin(t * 0.6) * 0.2 * (1 - moving);
  };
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
