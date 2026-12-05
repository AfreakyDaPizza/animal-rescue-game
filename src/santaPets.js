// 🎰 Santa RNG Machine 嘅 20 隻新聖誕動物（Issue #33）：用 animals20.js 嘅 beast／bird／swimmer 起身形，再加聖誕配件
//   配件：🎅 聖誕帽、🧣 頸巾、🔔 鈴鐺、🦌 鹿角（可以發光）、💡 彩燈、🍬 間條
// 全部面向 -z。回傳 Group：userData.animate、userData.height、userData.move（由 animals20 處理）

import * as THREE from 'three';
import { beast, bird, swimmer } from './animals20.js';
import { box, pivot, ball, material } from './modelKit.js';

const glow = (c, k = 1.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.35 });
const RED = 0xd32f2f;
const WHITE = 0xfafafa;
const GOLD = 0xffc93c;
const GREEN = 0x2e7d32;

// 🎅 聖誕帽（貼喺個頭頂）
function santaHat(head, y, s = 1, color = RED, trim = WHITE, tilt = 0.25) {
  const h = pivot(head, 0, y, 0);
  h.rotation.z = tilt;
  box(h, 0.62 * s, 0.12 * s, 0.6 * s, trim, 0, 0, 0, 0.45);
  for (let i = 0; i < 3; i++) box(h, (0.5 - i * 0.14) * s, 0.2 * s, (0.48 - i * 0.13) * s, color, 0, (0.15 + i * 0.17) * s, i * 0.03 * s, 0.3);
  ball(h, 0.1 * s, 0.1 * s, 0.1 * s, trim, 0, 0.66 * s, 0.1 * s);
  return h;
}
function scarf(parent, y, z, w, color = RED, stripe = WHITE) {
  box(parent, w, 0.14, w * 0.9, color, 0, y, z, 0.45);
  box(parent, w * 1.02, 0.04, w * 0.92, stripe, 0, y, z, 0.3);
  const tail = box(parent, 0.14, 0.38, 0.05, color, w * 0.25, y - 0.2, z - w * 0.45, 0.4);
  tail.rotation.z = 0.15;
}
function bell(parent, y, z, s = 1) {
  ball(parent, 0.11 * s, 0.11 * s, 0.11 * s, 0, 0, y, z, glow(GOLD, 0.5));
}
function antlers(head, y, s = 1, color = 0x8d6e63, shine = false) {
  const mat = shine ? glow(color, 1.4) : material(color);
  for (const k of [-1, 1]) {
    const a = pivot(head, k * 0.18 * s, y, 0.05);
    a.rotation.z = -k * 0.35;
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.5 * s, 0.07 * s), mat);
    m1.position.y = 0.25 * s;
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.26 * s, 0.06 * s), mat);
    m2.position.set(k * 0.12 * s, 0.35 * s, 0);
    m2.rotation.z = -k * 0.8;
    a.add(m1, m2);
  }
}
function lights(parent, n, r, y, len = 1) {
  const cols = [0xff5252, 0x69f0ae, 0x40c4ff, 0xffd740, 0xea80fc];
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07 * len, 8, 6), glow(cols[i % cols.length], 1.6));
    m.position.set(Math.cos(a) * r, y + Math.sin(i * 1.7) * 0.1, Math.sin(a) * r * len);
    parent.add(m);
    list.push(m);
  }
  return list;
}
function sparkleAnim(g, list) {
  const prev = g.userData.animate;
  g.userData.animate = (t, moving) => {
    prev?.(t, moving);
    list.forEach((m, i) => (m.material.emissiveIntensity = 0.6 + 1.2 * Math.abs(Math.sin(t * 3 + i))));
  };
  return g;
}

// 細四腳獸（狗、貓、倉鼠、豬、刺蝟、兔、狐）
const small = (o) => beast({
  body: { w: o.w ?? 0.6, h: o.h ?? 0.5, d: o.d ?? 0.9, y: o.y ?? 0.6, color: o.fur },
  head: { w: o.hw ?? 0.58, h: o.hh ?? 0.5, d: o.hd ?? 0.52, y: (o.y ?? 0.6) + 0.3, z: -(o.d ?? 0.9) / 2 - 0.15, color: o.headColor ?? o.fur },
  legs: { w: 0.18, h: o.legH ?? 0.36, x: 0.2, zf: -0.28, zb: 0.28, color: o.leg ?? o.fur, paw: o.paw },
  tail: o.tail ?? { w: 0.14, h: 0.14, d: 0.35, y: (o.y ?? 0.6) + 0.1, color: o.fur, angle: -0.5 },
  belly: o.belly,
  walkSpeed: 11,
  extras: o.extras,
});

function jinglePup() {
  return small({ fur: 0xd7a36a, belly: 0xffe0b2, extras(p) {
    for (const k of [-1, 1]) box(p.head, 0.14, 0.26, 0.08, 0x8d5a2b, k * 0.3, 0.05, 0.05, 0.4).rotation.z = k * 0.5; // 垂耳
    box(p.head, 0.22, 0.16, 0.2, 0xffe0b2, 0, -0.1, -0.3, 0.4);
    box(p.neck, 0.5, 0.08, 0.46, RED, 0, -0.2, 0, 0.3);
    bell(p.neck, -0.3, -0.2);
  } });
}
function cocoaKitten() {
  return small({ fur: 0x8d6e63, belly: 0xd7ccc8, tail: { w: 0.1, h: 0.1, d: 0.6, y: 0.8, color: 0x8d6e63, angle: -1 }, extras(p) {
    for (const k of [-1, 1]) box(p.head, 0.14, 0.18, 0.08, 0x8d6e63, k * 0.19, 0.3, 0, 0.3).rotation.z = k * 0.2;
    scarf(p.neck, -0.2, 0, 0.5, GREEN, RED);
  } });
}
function frostyHamster() {
  return small({ fur: WHITE, w: 0.6, h: 0.5, d: 0.6, y: 0.4, legH: 0.2, hw: 0.6, hh: 0.5, belly: 0xfff3e0, tail: { w: 0.08, h: 0.08, d: 0.08, y: 0.4, color: WHITE }, extras(p) {
    for (const k of [-1, 1]) ball(p.head, 0.13, 0.13, 0.08, 0, k * 0.32, 0.05, 0, glow(0x80d8ff, 0.4)); // 耳罩
    box(p.head, 0.66, 0.05, 0.05, 0x80d8ff, 0, 0.26, 0, 0.3);
  } });
}
function peppermintPiglet() {
  const g = small({ fur: 0xf8bbd0, belly: 0xfce4ec, tail: { w: 0.06, h: 0.06, d: 0.2, y: 0.75, color: 0xf8bbd0, angle: -1.2 }, extras(p) {
    box(p.head, 0.26, 0.18, 0.1, 0xf48fb1, 0, -0.08, -0.3, 0.4); // 豬鼻
    for (let i = 0; i < 4; i++) box(p.root, 0.62, 0.52, 0.06, i % 2 ? WHITE : RED, 0, 0.6, -0.3 + i * 0.2, 0.2); // 糖果間條
    santaHat(p.head, 0.26, 0.6);
  } });
  return g;
}
function hollyHedgehog() {
  return small({ fur: 0x6d4c41, w: 0.7, h: 0.5, d: 0.8, y: 0.45, legH: 0.22, headColor: 0xd7ccc8, extras(p) {
    for (let i = 0; i < 16; i++) {
      const s = box(p.root, 0.08, 0.28, 0.08, 0x4e342e, (Math.random() - 0.5) * 0.6, 0.65 + Math.random() * 0.1, (Math.random() - 0.5) * 0.7, 0.2);
      s.rotation.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    }
    for (const k of [-1, 1]) box(p.root, 0.24, 0.04, 0.12, GREEN, k * 0.1, 0.85, 0, 0.3).rotation.y = k * 0.6;
    ball(p.root, 0.06, 0.06, 0.06, RED, 0, 0.9, 0);
  } });
}
function mittenBunny() {
  return small({ fur: WHITE, belly: 0xfce4ec, tail: { w: 0.2, h: 0.2, d: 0.2, y: 0.7, color: WHITE }, extras(p) {
    for (const k of [-1, 1]) {
      const e = box(p.head, 0.12, 0.5, 0.08, WHITE, k * 0.12, 0.45, 0, 0.4);
      e.rotation.z = k * 0.15;
    }
    p.legs.forEach((l) => box(l.hip, 0.22, 0.14, 0.22, RED, 0, -0.33, 0, 0.45)); // 手套腳
  } });
}
function ribbonFox() {
  return small({ fur: 0xef6c00, belly: WHITE, tail: { w: 0.2, h: 0.2, d: 0.6, y: 0.7, color: 0xef6c00, tip: WHITE, angle: -0.4 }, extras(p) {
    for (const k of [-1, 1]) box(p.head, 0.14, 0.22, 0.08, 0xef6c00, k * 0.19, 0.3, 0, 0.2);
    box(p.root, 0.64, 0.54, 0.1, GOLD, 0, 0.6, 0, 0.2); // 絲帶
    box(p.root, 0.1, 0.54, 0.94, GOLD, 0, 0.6, 0, 0.2);
    for (const k of [-1, 1]) box(p.root, 0.2, 0.14, 0.06, GOLD, k * 0.12, 0.92, 0, 0.4).rotation.z = k * 0.4;
  } });
}
function snowglobeOwl() {
  const g = bird({ body: 0xf5f5f5, belly: WHITE, wing: 0xe0e0e0, wingTip: 0x9e9e9e, beak: 0x424242, chunky: true, flightless: false, size: 1.1 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.22, roughness: 0.05 }));
  dome.position.y = 0.95;
  g.add(dome);
  const flakes = lights(g, 10, 0.75, 1, 1);
  flakes.forEach((m) => (m.material = glow(WHITE, 0.8)));
  return sparkleAnim(g, flakes);
}
function elfOtter() {
  return small({ fur: 0x6d4c41, belly: 0xbcaaa4, w: 0.55, d: 1.1, tail: { w: 0.16, h: 0.12, d: 0.6, y: 0.5, color: 0x6d4c41, angle: 0.1 }, extras(p) {
    santaHat(p.head, 0.26, 0.6, GREEN, RED, -0.3);
    bell(p.head, 0.92, 0.1, 0.6);
  } });
}
function gingerbreadGoat() {
  return beast({
    body: { w: 0.8, h: 0.7, d: 1.3, y: 1.1, color: 0xb86a2c },
    head: { w: 0.55, h: 0.55, d: 0.6, y: 1.5, z: -0.85, color: 0xb86a2c },
    legs: { w: 0.22, h: 0.8, x: 0.28, zf: -0.4, zb: 0.4, color: 0xb86a2c, paw: 0xfffaf0 },
    tail: { w: 0.12, h: 0.12, d: 0.2, y: 1.3, color: 0xfffaf0 },
    extras(p) {
      for (const k of [-1, 1]) box(p.head, 0.08, 0.36, 0.08, 0xfffaf0, k * 0.14, 0.38, 0.1, 0.3).rotation.x = 0.4; // 糖霜角
      for (let i = 0; i < 3; i++) ball(p.root, 0.07, 0.07, 0.04, [RED, GREEN, RED][i], 0, 1.2 - i * 0.18, -0.66);
      box(p.root, 0.82, 0.05, 1.32, 0xfffaf0, 0, 1.45, 0, 0.3);
    },
  });
}
function tinselPeacock() {
  const g = bird({ body: 0x1565c0, belly: 0x1e88e5, head: 0x1e88e5, wing: 0x2e7d32, wingTip: GOLD, tail: 0x2e7d32, tailTip: GOLD, crest: GOLD, tailLen: 1.4, size: 1.1 });
  const sp = lights(g, 9, 0.6, 1.2, 1.6);
  sp.forEach((m) => (m.position.z += 0.9));
  return sparkleAnim(g, sp);
}
function stockingSeal() {
  return swimmer({ skin: 0xb0bec5, belly: 0xeceff1, len: 2.2, w: 0.8, h: 0.7, whale: true, extras(p) {
    const h = santaHat(p.root, 0.42, 0.7, RED, WHITE, 0.4);
    h.position.z = -0.75;
  } });
}
function auroraReindeer() {
  const g = beast({
    body: { w: 0.9, h: 0.85, d: 1.6, y: 1.4, color: 0x8d6e63 },
    head: { w: 0.55, h: 0.55, d: 0.7, y: 1.95, z: -1.05, color: 0x8d6e63 },
    legs: { w: 0.22, h: 1.05, x: 0.3, zf: -0.5, zb: 0.5, color: 0x6d4c41, paw: 0x3e2723 },
    tail: { w: 0.18, h: 0.18, d: 0.18, y: 1.6, color: WHITE },
    belly: 0xd7ccc8,
    extras(p) {
      antlers(p.head, 0.25, 1.4, 0x69f0ae, true);
      ball(p.head, 0.1, 0.1, 0.1, 0, 0, -0.08, -0.38, glow(0xff1744, 1.5));
    },
    extraHeight: 0.8,
  });
  return g;
}
function candyCaneNarwhal() {
  return swimmer({ skin: 0x90a4ae, belly: 0xeceff1, len: 3.4, w: 1, h: 0.9, whale: true, extras(p) {
    for (let i = 0; i < 8; i++) {
      const seg = box(p.root, 0.1, 0.1, 0.26, i % 2 ? WHITE : RED, 0, 0.05, -1.75 - i * 0.24, 0.2);
      seg.scale.setScalar(1 - i * 0.07);
    }
  } });
}
function nutcrackerBear() {
  return beast({
    body: { w: 1.1, h: 1, d: 1.5, y: 1.2, color: RED },
    head: { w: 0.75, h: 0.7, d: 0.7, y: 1.95, z: -0.85, color: 0x5d4037 },
    legs: { w: 0.36, h: 0.75, x: 0.36, zf: -0.45, zb: 0.45, color: 0x1a237e, paw: 0x212121 },
    tail: { w: 0.16, h: 0.16, d: 0.16, y: 1.3, color: 0x5d4037 },
    extras(p) {
      box(p.head, 0.6, 0.5, 0.55, 0x212121, 0, 0.55, 0.05, 0.2); // 士兵高帽
      box(p.head, 0.62, 0.08, 0.57, GOLD, 0, 0.36, 0.05, 0.2);
      for (let i = 0; i < 3; i++) ball(p.root, 0.07, 0.07, 0.05, 0, 0, 1.45 - i * 0.22, -0.76, glow(GOLD, 0.4));
      box(p.root, 1.12, 0.12, 1.52, WHITE, 0, 1.15, 0, 0.2);
    },
    extraHeight: 0.6,
  });
}
function starlightSwan() {
  const g = bird({ body: WHITE, belly: WHITE, wing: 0xf5f5f5, wingTip: 0xffe082, beak: 0xff8f00, size: 1.2, flightless: false });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glow(0xfff176, 1.8));
  star.position.set(0, 2.2, 0);
  g.add(star);
  const prev = g.userData.animate;
  g.userData.animate = (t, m) => {
    prev(t, m);
    star.rotation.y = t * 2;
  };
  return g;
}
function mistletoeMoose() {
  return beast({
    body: { w: 1.3, h: 1.2, d: 2.2, y: 2, color: 0x4e342e },
    head: { w: 0.7, h: 0.75, d: 1.1, y: 2.5, z: -1.5, color: 0x5d4037 },
    legs: { w: 0.3, h: 1.6, x: 0.45, zf: -0.7, zb: 0.7, color: 0x3e2723 },
    tail: { w: 0.18, h: 0.18, d: 0.18, y: 2.2, color: 0x4e342e },
    extras(p) {
      for (const k of [-1, 1]) {
        const a = box(p.head, 1, 0.1, 0.55, 0xa1887f, k * 0.75, 0.5, 0.15, 0.3);
        a.rotation.z = k * 0.35;
        for (let i = 0; i < 3; i++) ball(p.head, 0.08, 0.08, 0.08, 0, k * (0.5 + i * 0.25), 0.3, 0.15, glow(0xf5f5f5, 0.6)); // 槲寄生果
        box(p.head, 0.14, 0.06, 0.22, GREEN, k * 0.6, 0.38, 0.15, 0.3);
      }
    },
    extraHeight: 0.6,
  });
}
function sleighBellLeopard() {
  return beast({
    body: { w: 0.7, h: 0.65, d: 1.5, y: 1, color: 0xeceff1 },
    head: { w: 0.55, h: 0.5, d: 0.55, y: 1.25, z: -0.95, color: 0xeceff1 },
    legs: { w: 0.22, h: 0.7, x: 0.25, zf: -0.5, zb: 0.5, color: 0xe0e0e0 },
    tail: { w: 0.22, h: 0.22, d: 1.2, y: 1.05, color: 0xeceff1, angle: -0.2 },
    walkSpeed: 10,
    extras(p) {
      for (let i = 0; i < 10; i++) ball(p.root, 0.07, 0.04, 0.07, 0x455a64, (Math.random() - 0.5) * 0.6, 1.33, (Math.random() - 0.5) * 1.3);
      box(p.neck, 0.6, 0.1, 0.56, RED, 0, -0.2, 0, 0.3);
      for (const k of [-1, 0, 1]) bell(p.neck, -0.32, -0.25 + k * 0.05, 0.8);
    },
  });
}
function northStarPhoenix() {
  const g = bird({ body: 0xff6f00, belly: 0xffca28, head: 0xffa000, wing: 0xff3d00, wingTip: 0xffea00, tail: 0xff3d00, tailTip: 0xffea00, crest: 0xffea00, tailLen: 1.2, size: 1.3, flightless: false });
  const fl = lights(g, 12, 0.7, 1.3, 1);
  fl.forEach((m, i) => (m.material = glow(i % 2 ? 0xff6d00 : 0xffea00, 1.6)));
  return sparkleAnim(g, fl);
}
function grandYuleMammoth() {
  const g = beast({
    body: { w: 2.4, h: 2.2, d: 3.4, y: 2.9, color: 0x6d4c41 },
    head: { w: 1.6, h: 1.6, d: 1.4, y: 3.5, z: -2.1, color: 0x795548 },
    legs: { w: 0.8, h: 2, x: 0.75, zf: -1.1, zb: 1.1, color: 0x5d4037, paw: 0x3e2723 },
    tail: { w: 0.24, h: 0.24, d: 0.5, y: 3.4, color: 0x5d4037 },
    walkSpeed: 5,
    extras(p) {
      for (const k of [-1, 1]) {
        const t = box(p.head, 0.22, 0.22, 1.4, WHITE, k * 0.55, -0.6, -0.9, 0.4);
        t.rotation.x = -0.6;
      }
      box(p.head, 0.4, 1.4, 0.4, 0x795548, 0, -1, -0.75, 0.3).rotation.x = 0.2; // 象鼻
      santaHat(p.head, 0.82, 2, RED, WHITE, 0.3);
    },
    extraHeight: 1.5,
  });
  const lt = lights(g, 22, 1.4, 4.1, 1.5);
  return sparkleAnim(g, lt);
}

export const SANTA_MODELS = {
  'Jingle Pup': jinglePup,
  'Cocoa Kitten': cocoaKitten,
  'Frosty Hamster': frostyHamster,
  'Peppermint Piglet': peppermintPiglet,
  'Holly Hedgehog': hollyHedgehog,
  'Mitten Bunny': mittenBunny,
  'Ribbon Fox': ribbonFox,
  'Snowglobe Owl': snowglobeOwl,
  'Elf Otter': elfOtter,
  'Gingerbread Goat': gingerbreadGoat,
  'Tinsel Peacock': tinselPeacock,
  'Stocking Seal': stockingSeal,
  'Aurora Reindeer': auroraReindeer,
  'Candy Cane Narwhal': candyCaneNarwhal,
  'Nutcracker Bear': nutcrackerBear,
  'Starlight Swan': starlightSwan,
  'Mistletoe Moose': mistletoeMoose,
  'Sleigh Bell Leopard': sleighBellLeopard,
  'North Star Phoenix': northStarPhoenix,
  'Grand Yule Mammoth': grandYuleMammoth,
};
