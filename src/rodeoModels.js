// 🤠 Catch & Tame 動物模型（小朋友 Issue #16）第二版：Issue #39 小朋友話「make all animals design better they're quite ugly」
// 而家同 animals30.js（北極／熱帶／高山）一樣嘅軟軟方塊公仔款：大頭、大眼（眼白 + 眼珠 + 兩粒反光，識眨）、面紅、細笑口，
// 加每隻真實特徵（斑馬間紋連頸同腳、角馬鬍鬚彎角、疣豬獠牙肉疣企直尾、駝鳥長頸毛毛翼、長頸鹿斑塊 + 皮角、河馬大口鼻 + 頭頂眼、
// 獅子大鬃毛、獵豹淚痕、狐獴企起身睇水、駱駝駝峰 + 長眼睫毛、耳廓狐超大耳、沙漠龜殼紋、毒蜥珠珠皮、大羚羊長直角／螺旋角、
// 雪兔黑耳尖大腳、駝鹿掌形鹿角 + 大鼻 + 頸鈴、狼獾淺色帶、棕熊膊頭隆起、美洲野牛大毛膊頭 + 鬍鬚）
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving, state?)、userData.height（未計 g.scale）、userData.move
// RODEO_MODELS 俾 animalModels.js 嘅 buildAnimalModel 用（地塊、圖鑑、手上、Catch & Tame 野外都係呢啲樣）
// Catch & Tame：rodeo.js 用 userData.height 縮放到 info.h，人坐喺 h × info.seat（預設 0.72）→ 背脊高度要差唔多喺高度 0.72
// 騎寵物（riding.js / saddle.js）自己由上面射線搵背脊，唔使特別設定
// 有啲直接用返遊戲本身嘅（大象、犀牛、老虎、馴鹿）；🐎 馬（buildHorse）係你一開始騎嗰隻（自己有馬鞍，鞍面約 2.2 米）
// 舊版（方塊細眼）喺 git 歷史

import * as THREE from 'three';
import { box, pivot, ball, slab } from './modelKit.js';
import { seeded } from './animals20.js';
import { ANIMALS_20, cyl, cone, taperSlab, eye, blush, smile, blinkAt, bake, crest, addMesh, INK } from './animals20v3.js';
import {
  ANIMALS_30, jumpOf, nm, SIDE, headBox, eyes2, blush2, mouth, whiskers, earRound, earPoint, bodyDot, quad, longTail, bird3,
  stripeArc, bodyStripe, legStripes, bigCat3, spiralTusk, DEG,
} from './animals30.js';

const PI = Math.PI;
const BLK = 0x1c1a19;
const EARS = () => (s) => 'ear' + SIDE[(s + 1) / 2];

// ================= 工具 =================
// 有蹄動物（馬、斑馬、羚羊、駱駝、長頸鹿、駝鹿…）：quad + 斜頸（一節或者幾節）+ 長面（頭 + 口鼻）+ 尖耳 + 尾
// o.neckSegs = [[斜幾多（0 = 直企，PI/2 = 打橫向前）, 長度], ...]；o.head {w,h,d}；o.muzzle {w,h,d,color,y}
function hoofed(o) {
  const fur = o.fur;
  const segs = o.neckSegs;
  let hy = 0;
  let hz = 0;
  for (const [a, l] of segs) {
    hy += Math.cos(a) * l;
    hz -= Math.sin(a) * l;
  }
  return quad({
    fur, legH: o.legH, legW: o.legW, legPos: o.legPos, legOpts: o.legOpts ?? { foot: o.hoof ?? 0x2a1d14, hoof: true }, legColor: o.legColor,
    body: o.body, belly: o.belly,
    neck: o.neckAt, headAt: [hy, hz],
    walkSpeed: o.walkSpeed ?? 8, amp: o.amp ?? 0.42, height: o.height, blink: o.blink ?? 1, look: o.look ?? 0.25, tailSpeed: o.tailSpeed, tailAmp: o.tailAmp, bob: o.bob,
    more(p) {
      const nw = o.neckW;
      let y = 0;
      let z = 0;
      p.nks = segs.map(([a, l], i) => {
        const nk = pivot(p.neck, 0, y, z);
        nk.rotation.x = -a;
        box(nk, nw * (1 - i * 0.06), l + nw * 0.55, nw * (o.neckD ?? 1.1), o.neckColor ?? fur, 0, l / 2, 0, 0.45);
        y += Math.cos(a) * l;
        z -= Math.sin(a) * l;
        return nk;
      });
      const hd = o.head;
      if (o.headTilt) p.head.rotation.x = o.headTilt;
      const H = headBox(p.head, hd.w, hd.h, hd.d, o.headColor ?? fur, { z: hd.z ?? -hd.d * 0.15 });
      p.H = H;
      const mz = o.muzzle;
      const my = mz.y ?? -hd.h * 0.2;
      const fz = H.fz(0, my);
      box(p.head, mz.w, mz.h, mz.d, mz.color ?? fur, 0, my, fz - mz.d * 0.32, 0.45);
      const mf = fz - mz.d * 0.82; // 口鼻前面
      p.mf = mf;
      p.my = my;
      if (o.nose !== false) for (const s of [-1, 1]) ball(p.head, mz.w * 0.1, mz.h * 0.12, 0.03, o.nose ?? INK, s * mz.w * 0.22, my + mz.h * 0.12, mf + 0.01).rotation.z = s * 0.4; // 鼻窿
      mouth(p.head, 0, my - mz.h * 0.22, mf + 0.025, mz.w * 0.1, o.mouthC ?? INK);
      const er = o.eyeR ?? hd.w * 0.15;
      p.eyes = eyes2(p.head, H, hd.w * (o.eyeX ?? 0.3), hd.h * (o.eyeY ?? 0.12), er, { iris: o.iris ?? 0x2b1a12, lash: o.lash, turn: o.eyeTurn ?? 0.38, ring: o.eyeRing, ringK: o.ringK });
      blush2(p.head, H, hd.w * 0.36, -hd.h * 0.08, hd.w * 0.09);
      if (o.ears) {
        const e = o.ears;
        for (const s of [-1, 1]) p.ears.push(e.round
          ? earRound(p.head, s * hd.w * (e.x ?? 0.38), hd.h * (e.y ?? 0.4), H.z + 0.05, e.w, e.color ?? fur, e.inner, EARS(p)(s))
          : earPoint(p.head, s * hd.w * (e.x ?? 0.34), hd.h * (e.y ?? 0.38), H.z + (e.z ?? 0.06), e.w, e.h, e.color ?? fur, e.inner, EARS(p)(s), { tilt: e.tilt ?? 0.5, back: e.back, key: o.key }));
      }
      if (o.tail) {
        const t = o.tail;
        longTail(p, t.y, t.z, t.n, t.seg, t.r0, t.r1, t.colors, t.bend ?? 0.05, t.first ?? 1.2);
        if (t.tuft) ball(p.tail[t.n - 1], t.tuft[0], t.tuft[1], t.tuft[0], t.tuft[2], 0, 0, t.seg + t.tuft[1] * 0.5);
      }
      o.more?.(p, H);
    },
  });
}
// 頸上面嘅間紋（環，前面喉嚨留空）
function neckRings(nk, w, d, y, color, width = 0.05, from = -60, to = 240) {
  const m = stripeArc(nk, w / 2, d / 2, Math.min(w, d) * 0.45, from * DEG, to * DEG, width, color, { y, taper: 0.6, n: 12 });
  m.rotation.x = PI / 2;
  return m;
}
// 小腿上面嘅橫紋
function shinBands(l, w, ys, color) {
  for (const y of ys) box(l.knee, w * 1.08, 0.045, w * 1.08, color, 0, -y, 0, 0.3);
}
// 頸背嘅鬃毛（一排波波）
function maneRow(nk, len, nw, n, color, size = 1, colorB = null) {
  for (let i = 0; i < n; i++) ball(nk, 0.07 * size, 0.13 * size, 0.12 * size, colorB && i % 2 ? colorB : color, 0, len * (0.05 + (i / Math.max(1, n - 1)) * 0.95), nw * 0.52);
}
// 彎角（由頭頂向外，再向上）
function hornCurve(head, s, x, y, z, r, len1, len2, color, out = 1.35, up = 1.1, back = 0.25) {
  const a = nm(pivot(head, s * x, y, z), 'horn');
  a.rotation.set(0, 0, s * -out);
  ball(a, r * 1.15, r * 0.8, r * 1.15, color, 0, 0, 0);
  cyl(a, r * 0.85, r, len1, color, 0, len1 / 2, 0, 10);
  const b2 = pivot(a, 0, len1, 0);
  b2.rotation.set(back, 0, s * up);
  ball(b2, r * 0.85, r * 0.85, r * 0.85, color, 0, 0, 0);
  cone(b2, r * 0.85, len2, color, 0, len2 / 2, 0, 10);
  return a;
}

// ================= 🐎 馬（Catch & Tame 開場騎嗰隻）=================
const COATS = [
  { fur: 0x8d5a34, mane: 0x2b1a10, sock: 0xf2ebe0, blaze: 0xf2ebe0 },
  { fur: 0x3a2a20, mane: 0x15100c, sock: 0x3a2a20, blaze: 0xe8e0d4 },
  { fur: 0xd8c3a0, mane: 0xf5f0e6, sock: 0xf5f0e6, blaze: 0xf5f0e6 },
  { fur: 0xb06a32, mane: 0xf1e3c6, sock: 0xb06a32, blaze: 0xf1e3c6 },
];
export function buildHorse(coat = 0) {
  const c = COATS[coat % COATS.length];
  const g = hoofed({
    key: 'horse', fur: c.fur, legH: 1.3, legW: 0.22, legPos: [0.27, -0.68, 0.7],
    legOpts: { foot: 0x2a1d14, hoof: true, socks: c.sock !== c.fur ? [[0.12, 0.42, c.sock]] : [] },
    body: { w: 0.86, h: 0.86, d: 1.92, y: 1.7 },
    neckAt: [1.95, -0.78], neckSegs: [[0.5, 0.9]], neckW: 0.46,
    head: { w: 0.54, h: 0.56, d: 0.6 }, muzzle: { w: 0.42, h: 0.36, d: 0.48 }, iris: 0x4e342e, lash: 0x1a120c,
    ears: { w: 0.15, h: 0.26, inner: 0xe0c0a0, tilt: 0.15, x: 0.3, y: 0.42 },
    tail: { y: 1.98, z: 0.96, n: 4, seg: 0.22, r0: 0.1, r1: 0.13, colors: () => c.mane, first: 1.15, tuft: [0.14, 0.2, c.mane] },
    walkSpeed: 11, amp: 0.6, height: 3.0, blink: 0.6,
    more(p, H) {
      maneRow(p.nks[0], 0.95, 0.46, 6, c.mane, 1.1);
      ball(p.head, 0.14, 0.12, 0.12, c.mane, 0, 0.3, H.fz(0, 0.3) + 0.06); // 額毛
      box(p.head, 0.09, 0.32, 0.03, c.blaze, 0, 0.02, H.fz(0, 0.02) - 0.005, 0.45); // 白額紋
      // 🐴 馬鞍 + 腳踏 + 韁繩（鞍面約 2.2 米，rodeo.js HORSE_SEAT）
      box(p.root, 0.92, 0.06, 0.95, 0xc62828, 0, 2.14, -0.05, 0.25); // 鞍墊
      box(p.root, 0.72, 0.12, 0.78, 0x6d3b1c, 0, 2.2, -0.05, 0.35);
      box(p.root, 0.46, 0.2, 0.12, 0x6d3b1c, 0, 2.3, -0.42, 0.35); // 鞍頭
      box(p.root, 0.5, 0.16, 0.1, 0x6d3b1c, 0, 2.28, 0.32, 0.35); // 鞍尾
      for (const s of [-1, 1]) {
        box(p.root, 0.04, 0.58, 0.04, 0x3e2310, s * 0.47, 1.86, -0.05, 0.2);
        box(p.root, 0.14, 0.05, 0.16, 0xc9a227, s * 0.47, 1.55, -0.05, 0.3);
        box(p.head, 0.03, 0.03, 0.62, 0x3e2310, s * (p.H.w / 2 + 0.01), -0.12, -0.12, 0.2);
      }
      box(p.head, p.H.w + 0.05, 0.05, 0.05, 0x3e2310, 0, -0.12, p.mf + 0.22, 0.3); // 鼻帶
    },
  });
  return g;
}

// ================= 🦒 Savanna =================
// 斑馬：白身黑間紋（身、頸、腳、面）、黑口鼻、企企嘅黑白鬃、尾黑毛尾
function zebra() {
  const W = 0xf7f6f1;
  return hoofed({
    key: 'zebra', fur: W, legH: 1.16, legW: 0.2, legPos: [0.25, -0.6, 0.6], legOpts: { foot: BLK, hoof: true },
    body: { w: 0.84, h: 0.8, d: 1.7, y: 1.52 },
    neckAt: [1.76, -0.7], neckSegs: [[0.48, 0.74]], neckW: 0.42,
    head: { w: 0.52, h: 0.54, d: 0.58 }, muzzle: { w: 0.4, h: 0.34, d: 0.42, color: 0x2b2a2a }, nose: 0x0e0e0e, mouthC: 0x777777,
    ears: { w: 0.16, h: 0.3, inner: 0x3a3a3a, tilt: 0.2, x: 0.3, y: 0.42 }, lash: BLK,
    tail: { y: 1.72, z: 0.84, n: 3, seg: 0.2, r0: 0.05, r1: 0.05, colors: () => W, first: 1.2, tuft: [0.09, 0.18, BLK] },
    walkSpeed: 11, amp: 0.55, height: 2.6, blink: 1.4,
    more(p, H) {
      // 身上間紋：前面直、後面（屁股）斜
      for (let i = 0; i < 10; i++) {
        const u = -0.42 + i * 0.093;
        const sl = i > 6 ? (i - 6) * 0.18 : 0;
        if (i % 2) bodyStripe(p, u, -40, 220, 0.06, BLK, sl);
        else {
          bodyStripe(p, u, -30, 75, 0.065, BLK, sl);
          bodyStripe(p, u, 105, 210, 0.065, BLK, -sl);
        }
      }
      for (const l of p.legs) {
        legStripes(l, 0.2, 1.16, BLK, 3);
        shinBands(l, 0.2, [0.12, 0.24, 0.36, 0.48], BLK);
      }
      const nk = p.nks[0];
      for (let i = 0; i < 4; i++) neckRings(nk, 0.42, 0.46, 0.12 + i * 0.2, BLK, 0.06);
      // 企企嘅黑白鬃
      for (let i = 0; i < 7; i++) box(nk, 0.08, 0.2, 0.12, i % 2 ? BLK : W, 0, 0.02 + i * 0.14, 0.27, 0.4);
      // 面上間紋
      for (let i = 0; i < 3; i++) box(p.head, 0.04, 0.2 - i * 0.03, 0.02, BLK, (i - 1) * 0.1, 0.12, H.fz((i - 1) * 0.1, 0.12) - 0.004, 0.4);
      for (const s of [-1, 1]) for (let k = 0; k < 2; k++) box(p.head, 0.025, 0.2, 0.18, BLK, s * (H.w / 2 + 0.002), 0.04 - k * 0.15, H.z + 0.05, 0.4).rotation.x = 0.4;
    },
  });
}
// 角馬（藍角馬）：藍灰色、膊頭高、黑色鬃毛 + 長鬍鬚、黑面、牛角咁向外再向上彎、身前面有深色直紋、黑馬尾
function wildebeest() {
  const fur = 0x6f7684;
  const dark = 0x2e3038;
  return hoofed({
    key: 'gnu', fur, legH: 0.98, legW: 0.18, legPos: [0.26, -0.55, 0.55], legColor: 0x4a4d57,
    body: { w: 0.88, h: 0.9, d: 1.5, y: 1.36 },
    neckAt: [1.66, -0.72], neckSegs: [[0.95, 0.5]], neckW: 0.52, neckD: 1.0,
    head: { w: 0.56, h: 0.58, d: 0.58 }, headColor: dark, headTilt: -0.2, muzzle: { w: 0.46, h: 0.42, d: 0.5, color: 0x24262c }, iris: 0x3a2214,
    ears: { w: 0.15, h: 0.22, inner: 0x8a8f9a, tilt: 1.4, x: 0.42, y: 0.18 },
    tail: { y: 1.62, z: 0.76, n: 3, seg: 0.2, r0: 0.05, r1: 0.06, colors: () => dark, first: 1.25, tuft: [0.12, 0.26, BLK] },
    walkSpeed: 10, amp: 0.5, height: 2.25, blink: 2.2,
    more(p, H) {
      ball(p.root, 0.5, 0.34, 0.55, fur, 0, 1.72, -0.38); // 高膊頭
      for (let i = 0; i < 6; i++) { // 身前面深色直紋
        bodyStripe(p, -0.36 + i * 0.07, -30, 40, 0.035, 0x4a4f5a, 0.05);
        bodyStripe(p, -0.36 + i * 0.07, 140, 210, 0.035, 0x4a4f5a, -0.05);
      }
      for (let i = 0; i < 6; i++) box(p.root, 0.1, 0.18, 0.2, BLK, 0, 2.02 - i * 0.07, -0.6 + i * 0.16, 0.4); // 背上黑鬃
      maneRow(p.nks[0], 0.55, 0.52, 4, BLK, 1.1);
      for (let k = 0; k < 4; k++) ball(p.head, 0.07, 0.18, 0.08, BLK, (k - 1.5) * 0.08, -0.42 - (k % 2) * 0.04, H.z - 0.12); // 長鬍鬚
      for (let k = 0; k < 3; k++) ball(p.nks[0], 0.07, 0.16, 0.07, BLK, (k - 1) * 0.08, 0.3, -0.27); // 喉嚨毛
      for (const s of [-1, 1]) hornCurve(p.head, s, 0.18, 0.3, H.z + 0.02, 0.06, 0.24, 0.3, 0xd7ccc0, 1.45, 1.6, 0.3);
    },
  });
}
// 疣豬：灰啡色、大扁頭、闊豬鼻、向上彎嘅白獠牙、面上肉疣、背脊一排長鬃、走嗰陣企直嘅細尾（似支旗）
function warthog() {
  const skin = 0x8a776d;
  const mane = 0x4a3326;
  return hoofed({
    key: 'warthog', fur: skin, legH: 0.42, legW: 0.15, legPos: [0.22, -0.36, 0.38], legColor: 0x7a675e,
    body: { w: 0.72, h: 0.64, d: 1.12, y: 0.78 }, belly: 0x9a877c,
    neckAt: [0.86, -0.56], neckSegs: [[0.6, 0.08]], neckW: 0.5,
    head: { w: 0.68, h: 0.54, d: 0.56 }, headTilt: -0.12, muzzle: { w: 0.44, h: 0.3, d: 0.32, color: 0x9a8478, y: -0.16 }, nose: false,
    eyeY: 0.22, eyeX: 0.27, iris: 0x3a2214, ears: { w: 0.16, h: 0.22, inner: 0xd7a29a, tilt: 0.9, x: 0.36, y: 0.36 },
    walkSpeed: 14, amp: 0.55, height: 1.15, blink: 0.3,
    more(p, H) {
      // 豬鼻（圓碟）+ 鼻窿
      const disc = cyl(p.head, 0.16, 0.16, 0.05, 0xc29a8e, 0, p.my + 0.01, p.mf - 0.005, 16);
      disc.rotation.x = PI / 2;
      for (const s of [-1, 1]) ball(p.head, 0.035, 0.05, 0.02, INK, s * 0.06, p.my + 0.01, p.mf - 0.035);
      for (const s of [-1, 1]) {
        const t = pivot(p.head, s * 0.2, p.my - 0.02, p.mf + 0.12); // 大獠牙（向外再向上彎）
        t.rotation.set(-0.35, 0, s * -0.6);
        cyl(t, 0.032, 0.045, 0.16, 0xfff6e0, 0, 0.08, 0, 8);
        const t2 = pivot(t, 0, 0.16, 0);
        t2.rotation.z = s * 0.7;
        cone(t2, 0.032, 0.16, 0xfff6e0, 0, 0.08, 0, 8);
        ball(p.head, 0.07, 0.05, 0.07, 0x6e5c53, s * 0.3, 0.02, H.z - 0.14); // 肉疣（眼下）
        ball(p.head, 0.05, 0.04, 0.05, 0x6e5c53, s * 0.23, p.my + 0.12, p.mf + 0.16); // 肉疣（鼻邊）
      }
      for (let i = 0; i < 9; i++) { // 背脊長鬃
        const m = box(p.root, 0.08, 0.26 - Math.abs(i - 3) * 0.02, 0.1, mane, 0, 1.14, -0.5 + i * 0.11, 0.4);
        m.rotation.x = 0.4;
      }
      for (let i = 0; i < 3; i++) box(p.nks[0], 0.08, 0.22, 0.1, mane, 0, 0.1 + i * 0.05, 0.25 + i * 0.02, 0.4).rotation.x = 0.4;
      const t = nm(pivot(p.root, 0, 0.98, 0.56), 'tail0'); // 企直嘅尾
      t.rotation.x = -1.3;
      cyl(t, 0.025, 0.03, 0.5, skin, 0, 0, 0.25, 8).rotation.x = PI / 2;
      ball(t, 0.06, 0.06, 0.1, mane, 0, 0, 0.54);
      p.tail = [t];
    },
  });
}
// 駝鳥：黑色毛毛圓身、白色翼羽同尾羽、又長又幼嘅粉紅頸（底部有毛圈）、細圓頭大眼長眼睫毛、扁嘴、長腳兩隻腳趾
function ostrich() {
  const pink = 0xeeb3a2;
  const blackF = 0x23201f;
  const W = 0xfaf8f2;
  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  const legH = 1.25;
  const legs = [-1, 1].map((s, i) => {
    const hip = nm(pivot(root, s * 0.2, legH, 0.06), 'leg' + SIDE[i]);
    ball(hip, 0.14, 0.24, 0.17, pink, 0, -0.12, 0); // 光腳髀
    const knee = nm(pivot(hip, 0, -legH * 0.42, 0), 'knee' + SIDE[i]);
    cyl(knee, 0.055, 0.045, legH * 0.6, pink, 0, -legH * 0.29, 0, 8);
    box(knee, 0.12, 0.07, 0.26, pink, 0, -legH * 0.58 + 0.035, -0.08, 0.4); // 大腳趾
    box(knee, 0.07, 0.05, 0.15, pink, s * 0.08, -legH * 0.58 + 0.025, -0.04, 0.4);
    ball(knee, 0.03, 0.025, 0.03, 0x6a5a50, 0, -legH * 0.58 + 0.04, -0.21);
    return { hip, knee };
  });
  const bodyY = legH + 0.36;
  const torso = nm(pivot(root, 0, bodyY, 0.06), 'torso');
  ball(torso, 0.5, 0.42, 0.62, blackF, 0, 0, 0);
  for (let k = 0; k < 6; k++) ball(torso, 0.13, 0.1, 0.12, 0x2e2a28, Math.cos(k * 1.1) * 0.3, 0.3 + (k % 2) * 0.04, -0.3 + k * 0.12); // 毛毛
  const wings = [-1, 1].map((s, i) => {
    const w = nm(pivot(torso, s * 0.44, 0.08, -0.05), 'wing' + SIDE[i]);
    ball(w, 0.12, 0.3, 0.44, blackF, s * 0.04, -0.02, 0.05);
    ball(w, 0.1, 0.2, 0.22, W, s * 0.06, -0.1, 0.42); // 白色翼尖羽
    ball(w, 0.08, 0.14, 0.14, W, s * 0.07, -0.2, 0.26);
    return { w, s };
  });
  const tail = nm(pivot(torso, 0, 0.12, 0.56), 'tail0');
  tail.rotation.x = -0.5;
  ball(tail, 0.24, 0.2, 0.22, W, 0, 0.06, 0.12);
  for (const s of [-1, 1]) ball(tail, 0.12, 0.14, 0.16, W, s * 0.16, 0.12, 0.08);
  // 頸：兩節
  const neck = nm(pivot(torso, 0, 0.28, -0.44), 'neck');
  ball(neck, 0.22, 0.12, 0.2, blackF, 0, -0.06, 0.04); // 頸底毛圈
  ball(neck, 0.17, 0.1, 0.16, W, 0, 0.02, 0.0);
  const NL = 0.62;
  cyl(neck, 0.075, 0.095, NL, 0xe9b8a8, 0, NL / 2, 0, 10);
  const neck1 = nm(pivot(neck, 0, NL, 0), 'neck1');
  ball(neck1, 0.075, 0.075, 0.075, 0xe9b8a8, 0, 0, 0);
  cyl(neck1, 0.065, 0.075, NL, 0xe9b8a8, 0, NL / 2, 0, 10);
  const head = nm(pivot(neck1, 0, NL + 0.06, 0), 'head');
  ball(head, 0.17, 0.16, 0.19, 0xe9b8a8, 0, 0, 0);
  ball(head, 0.13, 0.06, 0.12, 0x6a5a50, 0, 0.13, 0.04); // 頭頂毛
  const eyes = [-1, 1].map((s, i) => nm(eye(head, s * 0.085, 0.03, -0.13, 0.065, { iris: 0x3a2214, turn: 0.5, lash: 0x1a120c }), 'eye' + SIDE[i]));
  for (const s of [-1, 1]) blush(head, s * 0.13, -0.05, -0.1, 0.035, s * -0.9);
  ball(head, 0.1, 0.035, 0.13, 0xd7a07a, 0, -0.05, -0.2); // 扁嘴
  ball(head, 0.09, 0.025, 0.11, 0xc48c66, 0, -0.08, -0.18);
  neck.rotation.x = 0.15;
  const parts = { torso, neck, neck1, head };
  g.userData.animate = (t, moving, state) => {
    const jk = jumpOf(state);
    const sp = 11;
    legs.forEach((l, i) => {
      const a = Math.sin(t * sp + i * PI);
      l.hip.rotation.x = a * 0.7 * moving * (1 - jk) + jk * 0.9;
      l.knee.rotation.x = Math.max(0, -a) * 0.9 * moving * (1 - jk) - jk * 1.5;
    });
    root.position.y = Math.abs(Math.sin(t * sp)) * 0.08 * moving;
    parts.torso.rotation.x = Math.sin(t * 2) * 0.02 + Math.sin(t * sp * 2) * 0.03 * moving;
    parts.neck.rotation.x = 0.15 + Math.sin(t * sp * 2) * 0.08 * moving - jk * 0.2 + Math.sin(t * 0.6) * 0.05 * (1 - moving);
    parts.neck1.rotation.x = -0.1 + Math.sin(t * sp * 2 + 0.6) * 0.08 * moving;
    parts.head.rotation.x = -0.05 - parts.neck.rotation.x * 0.6;
    parts.head.rotation.y = Math.sin(t * 1.4) * 0.5 * (1 - moving);
    parts.head.rotation.z = Math.sin(t * 0.9) * 0.12 * (1 - moving);
    const flap = Math.max(jk, Math.max(0, Math.sin(t * 0.9)) > 0.95 ? 1 : 0);
    wings.forEach(({ w, s }) => (w.rotation.z = s * (flap * (0.5 + Math.sin(t * 20) * 0.35) + Math.sin(t * sp) * 0.06 * moving)));
    tail.rotation.x = -0.5 + Math.sin(t * 3) * 0.06;
    const b = blinkAt(t, 2.4);
    eyes.forEach((e) => (e.scale.y = b));
  };
  g.userData.height = 3.0;
  g.userData.move = 'walk';
  return bake(g);
}
// 長頸鹿：金黃色、啡色大斑塊（身同頸）、短鬃、兩隻毛毛皮角（ossicone）、淺色口鼻、長尾黑毛尾
function giraffe() {
  const fur = 0xf2c47c;
  const spot = 0x9a5626;
  return hoofed({
    key: 'giraffe', fur, legH: 1.8, legW: 0.2, legPos: [0.27, -0.5, 0.52], legOpts: { foot: 0x3e2a1a, hoof: true, socks: [[0.12, 0.6, 0xfbeedd]] },
    body: { w: 0.92, h: 0.92, d: 1.45, y: 2.25 }, belly: 0xf8e2b8,
    neckAt: [2.55, -0.6], neckSegs: [[0.36, 2.05]], neckW: 0.38,
    head: { w: 0.48, h: 0.48, d: 0.56 }, muzzle: { w: 0.36, h: 0.3, d: 0.38, color: 0xe8b46c }, iris: 0x2b1a12, lash: 0x1a120c,
    ears: { w: 0.14, h: 0.24, inner: 0xe0b0a0, tilt: 1.25, x: 0.42, y: 0.22 },
    tail: { y: 2.5, z: 0.72, n: 4, seg: 0.22, r0: 0.04, r1: 0.04, colors: () => fur, first: 1.35, tuft: [0.07, 0.18, BLK] },
    walkSpeed: 6, amp: 0.4, height: 4.85, blink: 0.9, look: 0.2,
    more(p, H) {
      const rand = seeded(71);
      const B = p.B;
      for (const side of [-1, 1, 0]) for (let i = 0; i < (side ? 15 : 8); i++) {
        const u = -0.42 + (i % 5) * 0.21 + (rand() - 0.5) * 0.05;
        const v = side ? (Math.floor(i / 5) - 1) * 0.25 : (i % 2 ? 0.2 : -0.2);
        bodyDot(p.root, B, side, side ? u : -0.38 + Math.floor(i / 2) * 0.25, v, 0.075 + rand() * 0.03, 0.07 + rand() * 0.025, spot, rand() * PI);
      }
      const nk = p.nks[0];
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) ball(nk, 0.012, 0.09, 0.07, spot, s * 0.193, 0.15 + i * 0.29 + (s > 0 ? 0.1 : 0), (i % 2 ? 0.07 : -0.07)); // 頸斑（兩邊）
      for (let i = 0; i < 6; i++) ball(nk, 0.08, 0.08, 0.012, spot, (i % 2 ? 0.06 : -0.06), 0.3 + i * 0.3, 0.212); // 頸後
      for (let i = 0; i < 10; i++) box(nk, 0.06, 0.16, 0.08, 0x8a4a1e, 0, 0.1 + i * 0.2, 0.22, 0.4); // 短鬃
      for (const s of [-1, 1]) { // 皮角
        const o = pivot(p.head, s * 0.1, 0.28, H.z + 0.08);
        o.rotation.z = s * -0.15;
        cyl(o, 0.035, 0.045, 0.2, fur, 0, 0.1, 0, 8);
        ball(o, 0.055, 0.05, 0.055, 0x3e2a1a, 0, 0.21, 0);
      }
      ball(p.head, 0.05, 0.05, 0.05, 0xe8b46c, 0, 0.2, H.fz(0, 0.2) + 0.03); // 額頭小角
      for (let k = 0; k < 4; k++) ball(p.head, 0.035, 0.035, 0.015, spot, (k - 1.5) * 0.09, 0.13 + (k % 2) * 0.04, H.fz((k - 1.5) * 0.09, 0.13) - 0.005);
    },
  });
}
// 河馬：紫灰色大圓身、短腳、超大口鼻（大鼻窿喺頂）、眼同耳仔喺頭頂（浸水都睇到）、粉紅肚同嘴唇、兩隻細牙
function hippo() {
  const skin = 0x8c7b8e;
  const pinkS = 0xd9a6a6;
  return quad({
    fur: skin, legH: 0.52, legW: 0.4, legPos: [0.46, -0.66, 0.72], legOpts: { foot: 0x6d5f70, toes: 0xd8cbbd },
    body: { w: 1.44, h: 1.18, d: 2.1, y: 1.04 }, belly: pinkS,
    neck: [1.1, -1.0], headAt: [0, -0.06], walkSpeed: 7, amp: 0.38, height: 1.65, blink: 1.8, look: 0.2,
    more(p) {
      box(p.neck, 1.1, 0.9, 0.5, skin, 0, -0.05, 0.12, 0.45);
      const H = headBox(p.head, 1.0, 0.66, 0.72, skin, { y: 0.1 });
      const fz = H.fz(0, -0.1);
      box(p.head, 1.14, 0.6, 0.66, 0xa391a4, 0, -0.14, fz - 0.18, 0.45); // 大口鼻
      const mf = fz - 0.18 - 0.33;
      box(p.head, 0.86, 0.06, 0.04, pinkS, 0, -0.2, mf + 0.035, 0.45); // 嘴唇
      smile(p.head, 0.12, 0.016, 0, -0.14, mf + 0.012);
      for (const s of [-1, 1]) {
        ball(p.head, 0.14, 0.1, 0.14, 0xa391a4, s * 0.2, 0.17, mf + 0.18); // 鼻頂凸起
        ball(p.head, 0.05, 0.03, 0.04, INK, s * 0.2, 0.26, mf + 0.14).rotation.x = -0.5;
        box(p.head, 0.07, 0.1, 0.05, 0xfffcf2, s * 0.3, -0.26, mf + 0.08, 0.3); // 細牙
        ball(p.head, 0.15, 0.13, 0.15, skin, s * 0.28, 0.42, H.z - 0.08); // 眼凸起
        p.eyes.push(nm(eye(p.head, s * 0.28, 0.46, H.z - 0.2, 0.085, { iris: 0x3a2214, turn: 0.25 }), 'eye' + SIDE[(s + 1) / 2]));
        blush(p.head, s * 0.42, 0.0, mf + 0.18, 0.08, s * -0.6);
        p.ears.push(earRound(p.head, s * 0.38, 0.5, H.z + 0.18, 0.07, skin, pinkS, 'ear' + SIDE[(s + 1) / 2]));
      }
      const t = nm(pivot(p.root, 0, 1.3, 1.06), 'tail0');
      t.rotation.x = 0.7;
      box(t, 0.12, 0.06, 0.32, skin, 0, 0, 0.14, 0.4);
      p.tail = [t];
    },
  });
}
// 獅子（雄）：金黃色、啡色大鬃毛（圍住成個頭 + 頸）、白口、黑毛尾
function lion() {
  const fur = 0xdcaa62;
  const mane = 0x8a4a1c;
  const mane2 = 0xa8602a;
  return bigCat3({
    key: 'lion', fur, belly: 0xf2dcae, iris: 0xd08a10, size: 1.08, nose: 0x7a4a3a, pad: 0xfaf0dc, earIn: 0x8a5a3a,
    tail: { n: 6, seg: 0.2, r0: 0.07, r1: 0.06, colors: () => fur, bend: 0.05, first: 1.25 },
    more(p) {
      const H = p.H;
      ball(p.head, 0.66, 0.64, 0.36, mane, 0, -0.04, H.z + 0.2); // 大鬃毛
      for (let k = 0; k < 12; k++) { // 鬃毛邊（毛毛一嚿嚿）
        const a = (k / 12) * PI * 2;
        ball(p.head, 0.17, 0.17, 0.16, k % 2 ? mane : mane2, Math.cos(a) * 0.56, -0.04 + Math.sin(a) * 0.54, H.z + 0.08);
      }
      ball(p.neck, 0.5, 0.58, 0.5, mane, 0, -0.12, 0.1);
      ball(p.root, 0.44, 0.4, 0.36, mane2, 0, 1.04, -0.52); // 心口毛
      ball(p.tail[5], 0.1, 0.1, 0.16, 0x3a2414, 0, 0, 0.24); // 黑毛尾
    },
  });
}
const elephantA = () => ANIMALS_20['African Savanna Elephant']();
const rhino = () => ANIMALS_20['Black Rhinoceros']();
// 獵豹：修長金黃色、細細粒黑實心斑點、黑色淚痕（眼角落到口）、尾尾段黑環 + 白尾尖
function cheetah() {
  const fur = 0xe9b75a;
  return bigCat3({
    key: 'cheetah', fur, belly: 0xfff3dc, iris: 0xc98a10, size: 0.9, nose: 0x2b2b2b,
    tail: { n: 8, seg: 0.2, r0: 0.07, r1: 0.075, colors: (i) => (i === 7 ? 0xffffff : i > 3 && i % 2 ? BLK : fur), bend: -0.18, first: 1.25 },
    more(p) {
      const rand = seeded(81);
      for (const side of [-1, 1, 0]) for (let i = 0; i < (side ? 22 : 10); i++) {
        bodyDot(p.root, p.B, side, (rand() - 0.5) * 0.88, (rand() - 0.5) * (side ? 0.7 : 0.5), 0.035, 0.035, BLK);
      }
      for (const l of p.legs) for (let k = 0; k < 3; k++) for (const s of [-1, 1]) ball(l.hip, 0.012, 0.03, 0.03, BLK, s * 0.14, -0.08 - k * 0.1, (k % 2 ? 0.05 : -0.04));
      const H = p.H;
      for (const s of [-1, 1]) { // 淚痕
        const m = box(p.head, 0.035, 0.26, 0.02, BLK, s * 0.16, -0.12, H.fz(0.16, -0.12) - 0.006, 0.4);
        m.rotation.z = -s * 0.28;
      }
      for (let i = 0; i < 6; i++) ball(p.head, 0.025, 0.025, 0.015, BLK, (rand() - 0.5) * 0.36, 0.22 + rand() * 0.08, H.fz(0, 0.24) - 0.003);
    },
  });
}

// ================= 🐪 Desert =================
// 狐獴：沙色、背上深色橫紋、黑眼圈、細圓黑耳、尖口鼻、長尾黑尾尖；企定嘅時候間中企起身睇水
function meerkat() {
  const fur = 0xcfae82;
  const dark = 0x3e2a1a;
  const g = quad({
    fur, legH: 0.22, legW: 0.08, legPos: [0.1, -0.2, 0.2], legOpts: { foot: dark },
    body: { w: 0.32, h: 0.32, d: 0.66, y: 0.38 }, belly: 0xece0c6,
    neck: [0.5, -0.3], headAt: [0.08, -0.08], walkSpeed: 14, amp: 0.6, height: 0.8, blink: 3.1, look: 0.6, tailSpeed: 2, tailAmp: 0.08,
    more(p) {
      for (let i = 0; i < 5; i++) bodyStripe(p, -0.25 + i * 0.12, 45, 135, 0.035, 0x8a6a48);
      box(p.neck, 0.24, 0.24, 0.2, fur, 0, -0.04, 0.05, 0.45);
      const H = headBox(p.head, 0.32, 0.3, 0.3, fur);
      const fz = H.fz(0, -0.06);
      box(p.head, 0.14, 0.12, 0.16, 0xe0c8a0, 0, -0.06, fz - 0.05, 0.45); // 尖口鼻
      ball(p.head, 0.035, 0.025, 0.025, dark, 0, -0.03, fz - 0.13);
      mouth(p.head, 0, -0.1, fz - 0.12, 0.016);
      p.eyes = eyes2(p.head, H, 0.075, 0.03, 0.055, { iris: 0x2a1a10, ring: dark, ringK: 1.55, out: 0.3 });
      blush2(p.head, H, 0.12, -0.06, 0.03);
      for (const s of [-1, 1]) p.ears.push(earRound(p.head, s * 0.15, 0.04, H.z + 0.04, 0.045, dark, null, 'ear' + SIDE[(s + 1) / 2]));
      longTail(p, 0.36, 0.32, 4, 0.14, 0.04, 0.03, (i) => (i === 3 ? dark : fur), -0.15, 1.0);
      // 企起身睇水（以後腳做軸）
      const zb = 0.2;
      p.anim = (t, moving, state) => {
        const c = t % 9;
        const k = (1 - moving) * (c < 3.2 ? Math.min(1, c / 0.4, (3.2 - c) / 0.4) : 0) * (1 - jumpOf(state));
        if (k <= 0) return;
        const th = 1.15 * k;
        p.root.rotation.x = th;
        p.root.position.y += zb * Math.sin(th);
        p.root.position.z = zb - zb * Math.cos(th);
        p.neck.rotation.x -= th * 0.9; // 個頭照樣望前
        p.legs.forEach((l, i) => {
          if (i < 2) {
            l.hip.rotation.x = -0.6 * k;
            l.knee.rotation.x = 1.2 * k;
          } else l.hip.rotation.x = -th * 0.9;
        });
        p.tail[0].rotation.x = 1.0 - th * 0.85; // 尾貼地撐住
      };
    },
  });
  return g;
}
// 駱駝：長腳（膝頭有繭）、彎彎 S 形頸、垂垂嘅大嘴唇、長眼睫毛、細圓耳；單峰（Dromedary）或者雙峰（Bactrian，深色毛頂）
function camel(humps) {
  const fur = humps === 2 ? 0xa8794a : 0xd8b07a;
  const dark = humps === 2 ? 0x6d4c2e : 0xb08a58;
  return () => hoofed({
    key: 'camel' + humps, fur, legH: 1.42, legW: 0.19, legPos: [0.27, -0.6, 0.6], legOpts: { foot: 0x8a6a48, thick: 1.15 },
    body: { w: 0.88, h: 0.8, d: 1.7, y: 1.8 }, belly: humps === 2 ? 0x9a6c40 : 0xe8c690,
    neckAt: [1.92, -0.82], neckSegs: [[2.05, 0.55], [0.35, 0.78]], neckW: 0.34,
    head: { w: 0.44, h: 0.42, d: 0.5 }, muzzle: { w: 0.34, h: 0.3, d: 0.48, color: humps === 2 ? 0xc49a6a : 0xecc896 }, iris: 0x3a2214, lash: 0x1a120c,
    eyeY: 0.18, ears: { round: true, w: 0.06, inner: 0x8a6a48, x: 0.36, y: 0.36 },
    tail: { y: 1.95, z: 0.84, n: 3, seg: 0.18, r0: 0.045, r1: 0.04, colors: () => fur, first: 1.35, tuft: [0.07, 0.14, dark] },
    walkSpeed: 7, amp: 0.45, height: 2.7, blink: 1.1, look: 0.3,
    more(p, H) {
      if (humps === 1) {
        ball(p.root, 0.42, 0.42, 0.56, fur, 0, 2.2, -0.05);
      } else for (const z of [-0.4, 0.4]) {
        ball(p.root, 0.32, 0.4, 0.34, fur, 0, 2.18, z);
        ball(p.root, 0.24, 0.16, 0.26, dark, 0, 2.5, z); // 頂嘅深色毛
      }
      if (humps === 2) {
        ball(p.nks[0], 0.24, 0.3, 0.24, dark, 0, 0.3, -0.12); // 頸毛
        ball(p.head, 0.18, 0.1, 0.16, dark, 0, 0.24, H.z + 0.06);
      }
      for (const l of p.legs) ball(l.knee, 0.13, 0.11, 0.13, dark, 0, 0, 0); // 膝頭繭
      box(p.head, 0.22, 0.09, 0.2, humps === 2 ? 0xb08a5c : 0xdab884, 0, p.my - 0.18, p.mf + 0.12, 0.45); // 垂垂下唇
    },
  });
}
// 耳廓狐：奶油色、超大耳仔（粉紅內耳）、細細個面、黑鼻、大毛尾黑尾尖
function fennec() {
  const fur = 0xf1d9a8;
  return quad({
    fur, legH: 0.26, legW: 0.085, legPos: [0.11, -0.2, 0.22], legOpts: { foot: 0xe8c890 },
    body: { w: 0.36, h: 0.34, d: 0.62, y: 0.42 }, belly: 0xfffaf0,
    neck: [0.52, -0.3], headAt: [0.08, -0.08], walkSpeed: 14, amp: 0.6, height: 0.95, blink: 2.5, look: 0.5, tailSpeed: 3,
    more(p) {
      box(p.neck, 0.28, 0.26, 0.22, fur, 0, -0.05, 0.05, 0.45);
      const H = headBox(p.head, 0.4, 0.36, 0.34, fur);
      const fz = H.fz(0, -0.08);
      box(p.head, 0.16, 0.12, 0.16, 0xfffaf0, 0, -0.08, fz - 0.05, 0.45);
      ball(p.head, 0.04, 0.03, 0.03, BLK, 0, -0.05, fz - 0.13);
      mouth(p.head, 0, -0.11, fz - 0.12, 0.018);
      whiskers(p.head, 0.06, -0.07, fz - 0.09, 0.14, 0x5a4a3a);
      p.eyes = eyes2(p.head, H, 0.1, 0.03, 0.07, { iris: 0x3a2214 });
      blush2(p.head, H, 0.15, -0.07, 0.035);
      for (const s of [-1, 1]) p.ears.push(earPoint(p.head, s * 0.12, 0.12, H.z + 0.04, 0.24, 0.48, fur, 0xf6b8c4, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.42, key: 'fennec' }));
      longTail(p, 0.46, 0.32, 4, 0.13, 0.08, 0.11, (i) => (i % 2 ? 0xe8c890 : fur), -0.2, 0.9);
      ball(p.tail[3], 0.11, 0.11, 0.13, 0x3e2a1a, 0, 0, 0.14);
    },
  });
}
// 沙貓：淺沙色、好闊嘅大頭、耳仔打橫好闊好低、腳同尾有深色環、尾尖黑
function sandCat() {
  const fur = 0xdcc49a;
  const ring = 0x6a5038;
  return bigCat3({
    key: 'sandcat', fur, belly: 0xf6eedc, iris: 0x8fc04a, size: 0.5, nose: 0xd7a29a, earIn: 0xd8a890,
    tail: { n: 5, seg: 0.2, r0: 0.11, r1: 0.1, colors: (i) => (i === 4 ? BLK : i % 2 ? ring : fur), bend: -0.15, first: 1.15 },
    more(p) {
      p.ears.forEach((e, i) => {
        e.rotation.z *= 3.2; // 打橫嘅闊耳
        e.position.y -= 0.08;
        e.position.x *= 1.15;
      });
      for (const l of p.legs) legStripes(l, 0.24, 0.62, ring, 2);
      const H = p.H;
      for (const s of [-1, 1]) box(p.head, 0.12, 0.025, 0.02, 0xb07a4a, s * 0.32, -0.06, H.fz(0.32, -0.06) - 0.005, 0.4).rotation.set(0, s * -0.5, s * 0.25); // 面紋
      for (const s of [-1, 1]) ball(p.head, 0.14, 0.16, 0.12, 0xf0e4c8, s * 0.38, -0.14, H.z + 0.02); // 面頰毛
    },
  });
}
// 沙漠龜：高高圓拱嘅殼、一格格殼紋（淺色中間深色邊）、粗粗大象咁嘅腳、細細頭大眼
function tortoise() {
  const shellC = 0x7a5a32;
  const scute = 0xb48d56;
  const scuteIn = 0xcaa36a;
  const skin = 0xa8946e;
  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  const SY = 0.42;
  const A = 0.55;
  const Bh = 0.5;
  const C = 0.68;
  ball(root, A, Bh, C, shellC, 0, SY, 0);
  ball(root, A * 1.04, 0.12, C * 1.03, 0x5e4426, 0, SY - 0.02, 0); // 殼邊
  ball(root, A * 0.9, 0.1, C * 0.9, 0xd8c08a, 0, SY - 0.1, 0); // 肚殼
  const _p = new THREE.Vector3();
  const _n = new THREE.Vector3();
  const plate = (x, z, r, color, lift) => {
    const q = 1 - (x / A) ** 2 - (z / C) ** 2;
    if (q <= 0.02) return;
    _p.set(x, SY + Bh * Math.sqrt(q), z);
    _n.set(x / (A * A), (_p.y - SY) / (Bh * Bh), z / (C * C)).normalize();
    const m = ball(root, r, r * 0.92, 0.03, color, _p.x + _n.x * lift, _p.y + _n.y * lift, _p.z + _n.z * lift);
    m.lookAt(_p.x + _n.x * 2, _p.y + _n.y * 2, _p.z + _n.z * 2);
  };
  const cells = [[0, -0.38], [0, 0], [0, 0.38], [-0.3, -0.3], [-0.3, 0.05], [-0.3, 0.38], [0.3, -0.3], [0.3, 0.05], [0.3, 0.38], [-0.45, -0.05], [0.45, -0.05]];
  for (const [x, z] of cells) {
    plate(x, z, 0.16, scute, 0.006);
    plate(x, z, 0.09, scuteIn, 0.02);
  }
  const legs = [[-0.4, -0.36], [0.4, -0.36], [-0.4, 0.4], [0.4, 0.4]].map(([x, z], i) => {
    const hip = nm(pivot(root, x, 0.32, z), 'leg' + ['FL', 'FR', 'BL', 'BR'][i]);
    ball(hip, 0.14, 0.2, 0.14, skin, 0, -0.14, 0);
    for (const tx of [-1, 0, 1]) ball(hip, 0.03, 0.025, 0.03, 0x4e3e2a, tx * 0.06, -0.3, -0.12);
    return hip;
  });
  const neck = nm(pivot(root, 0, 0.36, -0.6), 'neck');
  cyl(neck, 0.1, 0.12, 0.3, skin, 0, 0.02, -0.08, 10).rotation.x = PI / 2 - 0.4;
  const head = nm(pivot(neck, 0, 0.1, -0.24), 'head');
  const H = headBox(head, 0.34, 0.3, 0.36, skin);
  const fz = H.fz(0, -0.06);
  for (const s of [-1, 1]) ball(head, 0.02, 0.015, 0.012, INK, s * 0.04, -0.02, fz - 0.005);
  mouth(head, 0, -0.08, fz + 0.005, 0.03);
  const eyes = eyes2(head, H, 0.09, 0.04, 0.065, { iris: 0x3a2214 });
  blush2(head, H, 0.13, -0.06, 0.035);
  const tail = nm(pivot(root, 0, 0.3, 0.66), 'tail0');
  cone(tail, 0.05, 0.14, skin, 0, 0, 0.05).rotation.x = PI / 2;
  g.userData.animate = (t, moving, state) => {
    const jk = jumpOf(state);
    legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 6 + (i === 0 || i === 3 ? 0 : PI)) * 0.45 * moving));
    root.rotation.z = Math.sin(t * 6) * 0.03 * moving;
    root.position.y = Math.abs(Math.sin(t * 6)) * 0.02 * moving;
    neck.position.z = -0.6 + Math.sin(t * 1.3) * 0.03 + jk * 0.22; // 跳 = 縮頭入殼
    head.rotation.y = Math.sin(t * 0.7) * 0.45 * (1 - moving);
    head.rotation.x = Math.sin(t * 1.1) * 0.08;
    legs.forEach((l) => l.scale.setScalar(1 - jk * 0.5));
    tail.rotation.y = Math.sin(t * 4) * 0.2;
    const b = blinkAt(t, 3.3);
    eyes.forEach((e) => (e.scale.y = b));
  };
  g.userData.height = 1.0;
  g.userData.move = 'walk';
  return bake(g);
}
// 毒蜥（Gila Monster）：一粒粒珠珠咁嘅皮，粉橙色同黑色花紋、粗粗短尾、闊頭、細腳，叉叉粉紅舌間中吐出嚟
function gila() {
  const orange = 0xf3a07c;
  const black = 0x2b1d1d;
  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  const segs = [];
  let parent = root;
  const rand = seeded(91);
  const W = [0.5, 0.54, 0.5, 0.4, 0.28, 0.17];
  for (let i = 0; i < 6; i++) { // 一節節身 + 尾
    const s = nm(pivot(parent, 0, i === 0 ? 0.26 : 0, i === 0 ? -0.36 : 0.32), i ? 'tail' + (i - 1) : 'spine');
    const w = W[i];
    box(s, w, 0.3 - i * 0.025, 0.4, i % 2 ? black : orange, 0, 0, 0.16, 0.48);
    for (let k = 0; k < 4; k++) ball(s, w * 0.16, 0.05, 0.08, i % 2 ? orange : black, (rand() - 0.5) * w * 0.6, 0.13 - i * 0.012, 0.05 + rand() * 0.22); // 花紋
    segs.push(s);
    parent = s;
  }
  const head = nm(pivot(segs[0], 0, 0.03, -0.04), 'head');
  const H = headBox(head, 0.44, 0.28, 0.4, black, { z: -0.16 });
  ball(head, 0.13, 0.04, 0.12, orange, 0, 0.13, -0.1);
  const fz = H.fz(0, -0.04);
  mouth(head, 0, -0.07, fz - 0.002, 0.035, 0x4a3030);
  for (const s of [-1, 1]) ball(head, 0.016, 0.012, 0.01, 0x777777, s * 0.06, 0.0, fz - 0.003);
  const eyes = [-1, 1].map((s, i) => nm(eye(head, s * 0.13, 0.1, H.fz(0.13, 0.1) + 0.02, 0.065, { iris: 0xd88a3a, turn: 0.35 }), 'eye' + SIDE[i]));
  for (const s of [-1, 1]) blush(head, s * 0.17, -0.03, H.fz(0.17, -0.03) - 0.005, 0.035, s * -0.6);
  const tongue = pivot(head, 0, -0.05, fz);
  for (const s of [-1, 1]) box(tongue, 0.03, 0.015, 0.12, 0xf06292, s * 0.02, 0, -0.06, 0.4).rotation.y = s * 0.2;
  const legs = [[0, -1, 0], [0, 1, PI], [2, -1, PI], [2, 1, 0]].map(([si, x, ph], i) => {
    const hip = nm(pivot(segs[si], x * 0.26, -0.04, si === 0 ? 0.12 : 0.18), 'leg' + ['FL', 'FR', 'BL', 'BR'][i]);
    hip.rotation.z = x * 0.6;
    box(hip, 0.12, 0.24, 0.12, black, 0, -0.1, 0, 0.45);
    ball(hip, 0.08, 0.05, 0.1, orange, 0, -0.22, -0.04);
    return { hip, ph, x };
  });
  g.userData.animate = (t, moving, state) => {
    const jk = jumpOf(state);
    segs.forEach((s, i) => (s.rotation.y = Math.sin(t * 9 - i * 0.8) * (0.08 + moving * 0.15) * (i ? 1 : 0.6)));
    for (const l of legs) {
      l.hip.rotation.x = Math.sin(t * 12 + l.ph) * 0.6 * moving;
      l.hip.rotation.z = l.x * (0.6 + jk * 0.6);
    }
    head.rotation.y = -segs[0].rotation.y + Math.sin(t * 0.7) * 0.3 * (1 - moving);
    const c = t % 3.7;
    tongue.scale.z = c < 0.5 ? Math.sin((c / 0.5) * PI) * (1 + Math.sin(t * 40) * 0.2) : 0.001;
    const b = blinkAt(t, 1.3);
    eyes.forEach((e) => (e.scale.y = b));
  };
  g.userData.height = 0.95; // 好扁好長：當佢高啲，放大嗰陣唔會變成 5 米長
  g.userData.move = 'walk';
  return bake(g);
}
// 大羚羊：阿拉伯大羚羊 = 雪白、黑色面紋同腳、長直黑角；旋角羚（Addax）= 奶白、額頭啡色毛、白色 X 面紋、螺旋長角
function oryx({ fur, horns, mask, twist = false }) {
  return () => hoofed({
    key: twist ? 'addax' : 'oryx', fur, legH: 0.88, legW: 0.15, legPos: [0.2, -0.48, 0.48],
    legOpts: { foot: 0x3e2a1a, hoof: true, socks: mask ? [[0.3, 0.42, mask]] : [] }, legColor: fur,
    body: { w: 0.66, h: 0.66, d: 1.3, y: 1.18 }, belly: 0xffffff,
    neckAt: [1.38, -0.58], neckSegs: [[0.42, 0.45]], neckW: 0.32,
    head: { w: 0.44, h: 0.44, d: 0.5 }, muzzle: { w: 0.3, h: 0.26, d: 0.32, color: fur }, iris: 0x2b1a12, lash: 0x1a120c,
    ears: { w: 0.13, h: 0.24, inner: 0xe8c8c0, tilt: 1.0, x: 0.38, y: 0.26 },
    tail: { y: 1.38, z: 0.64, n: 3, seg: 0.16, r0: 0.04, r1: 0.035, colors: () => fur, first: 1.3, tuft: [0.06, 0.14, mask || 0x8a6a4a] },
    walkSpeed: 11, amp: 0.48, height: 1.95, blink: twist ? 2.6 : 1.9,
    more(p, H) {
      if (mask) {
        for (const s of [-1, 1]) {
          box(p.head, 0.06, 0.3, 0.03, mask, s * 0.13, 0.0, H.fz(0.13, 0) - 0.006, 0.45).rotation.z = s * -0.12; // 面紋（穿過眼）
          ball(p.root, 0.012, 0.07, 0.48, mask, s * 0.335, 1.04, 0.0); // 身側深色帶
          ball(p.head, 0.012, 0.08, 0.14, mask, s * (H.w / 2 + 0.002), -0.05, H.z - 0.05);
        }
        ball(p.head, 0.11, 0.08, 0.04, mask, 0, p.my + 0.02, p.mf + 0.03); // 黑鼻頭
        ball(p.head, 0.09, 0.08, 0.03, mask, 0, 0.17, H.fz(0, 0.17) - 0.004); // 額頭
        for (const l of p.legs) ball(l.hip, 0.13, 0.18, 0.13, mask, 0, -0.38, 0);
      } else {
        ball(p.head, 0.16, 0.1, 0.12, 0x6a4a32, 0, 0.24, H.fz(0, 0.24) + 0.06); // 額頭啡色毛
        for (const s of [-1, 1]) box(p.head, 0.04, 0.3, 0.02, 0xffffff, s * 0.06, 0.04, H.fz(0.06, 0.04) - 0.005, 0.45).rotation.z = s * 0.6; // 白色 X
        ball(p.nks[0], 0.18, 0.22, 0.16, 0xc9b896, 0, 0.18, -0.08); // 頸毛
      }
      for (const s of [-1, 1]) {
        const hn = nm(pivot(p.head, s * 0.09, 0.22, H.z + 0.08), 'horn');
        if (twist) {
          hn.rotation.set(0.9, 0, s * -0.45);
          addMesh(hn, spiralTusk(0.78, 0.06), horns, 0, 0.39, 0);
        } else {
          hn.rotation.set(0.72, 0, s * -0.08);
          cyl(hn, 0.018, 0.04, 1.0, horns, 0, 0.5, 0, 8);
          for (let k = 0; k < 4; k++) cyl(hn, 0.045, 0.045, 0.03, 0x3a3a3a, 0, 0.08 + k * 0.08, 0, 8);
        }
      }
    },
  });
}
const arabianOryx = oryx({ fur: 0xf7f5f0, horns: 0x262626, mask: 0x3a2f2a });
const addax = oryx({ fur: 0xece4d4, horns: 0xd8c8a8, twist: true });

// ================= 🌲 Taiga =================
// 雪兔：冬天雪白、長耳黑耳尖、超大後腳（雪鞋）、粉紅鼻、跳跳紮
function snowshoeHare() {
  const fur = 0xf8f8f6;
  return quad({
    fur, legH: 0.18, legW: 0.11, legPos: [0.14, -0.18, 0.2], legOpts: (i) => ({ foot: 0xe4e6ea, thick: i < 2 ? 1.1 : 1.7 }),
    body: { w: 0.5, h: 0.48, d: 0.62, y: 0.38 }, belly: 0xffffff,
    neck: [0.56, -0.26], headAt: [0.06, -0.06], walkSpeed: 11, amp: 0.55, bob: 0.08, height: 0.9, blink: 0.7, look: 0.45,
    more(p) {
      for (const l of p.legs.slice(2)) ball(l.knee, 0.1, 0.05, 0.2, 0xe4e6ea, 0, -0.08, -0.08); // 雪鞋大腳
      const H = headBox(p.head, 0.46, 0.42, 0.4, fur);
      p.eyes = eyes2(p.head, H, 0.12, 0.05, 0.08, { iris: 0x4a3020, out: 0.4 });
      const fz = H.fz(0, -0.08);
      for (const s of [-1, 1]) ball(p.head, 0.065, 0.055, 0.05, 0xffffff, s * 0.05, -0.1, fz - 0.02);
      ball(p.head, 0.035, 0.025, 0.02, 0xf48fb1, 0, -0.06, fz - 0.06);
      mouth(p.head, 0, -0.13, fz - 0.06, 0.018);
      whiskers(p.head, 0.08, -0.09, fz - 0.04, 0.15, 0x9a9a9a);
      blush2(p.head, H, 0.17, -0.08, 0.04);
      for (const s of [-1, 1]) {
        const e = nm(pivot(p.head, s * 0.1, 0.18, H.z + 0.06), 'ear' + SIDE[(s + 1) / 2]); // 長耳
        e.rotation.z = s * -0.15;
        ball(e, 0.07, 0.24, 0.04, fur, 0, 0.2, 0);
        ball(e, 0.04, 0.17, 0.02, 0xf8c4d4, 0, 0.18, -0.03);
        ball(e, 0.05, 0.06, 0.042, 0x2b2b2b, 0, 0.4, 0); // 黑耳尖
        p.ears.push(e);
      }
      const t = nm(pivot(p.root, 0, 0.44, 0.32), 'tail0');
      ball(t, 0.07, 0.07, 0.06, fur, 0, 0, 0);
      p.tail = [t];
      p.anim = (t2, moving) => (p.root.rotation.x = -Math.sin(t2 * 11) * 0.1 * moving); // 跳下跳下
    },
  });
}
// 赤狐：橙紅色、白下巴白心口白尾尖、黑襪黑耳背、尖耳長口鼻、大毛尾
function redFox() {
  const fur = 0xe2672a;
  const W = 0xfbf3e8;
  const sock = 0x2b1d14;
  const g = quad({
    fur, legH: 0.4, legW: 0.16, legPos: [0.17, -0.3, 0.32], legOpts: { foot: sock, socks: [[0.04, 0.3, sock]] },
    body: { w: 0.6, h: 0.54, d: 1.0, y: 0.62 }, belly: W,
    neck: [0.82, -0.52], headAt: [0.08, -0.12], walkSpeed: 11, amp: 0.55, height: 1.2, blink: 0.5, tailSpeed: 3,
    more(p) {
      box(p.neck, 0.5, 0.44, 0.38, fur, 0, -0.08, 0.06, 0.48);
      ball(p.neck, 0.22, 0.24, 0.12, W, 0, -0.12, -0.16); // 白心口
      const H = headBox(p.head, 0.62, 0.52, 0.48, fur);
      const fz = H.fz(0, -0.12);
      box(p.head, 0.26, 0.18, 0.3, fur, 0, -0.12, fz - 0.1, 0.45); // 長口鼻
      box(p.head, 0.24, 0.07, 0.28, W, 0, -0.2, fz - 0.09, 0.45);
      ball(p.head, 0.055, 0.04, 0.04, 0x1a1a1a, 0, -0.07, fz - 0.25);
      mouth(p.head, 0, -0.17, fz - 0.23, 0.026);
      for (const s of [-1, 1]) ball(p.head, 0.1, 0.09, 0.06, W, s * 0.2, -0.14, H.fz(0.2, -0.14) + 0.01); // 白面頰
      p.eyes = eyes2(p.head, H, 0.16, 0.06, 0.072, { iris: 0xd08a10 });
      blush2(p.head, H, 0.23, -0.06, 0.05);
      for (const s of [-1, 1]) p.ears.push(earPoint(p.head, s * 0.18, 0.22, H.z + 0.04, 0.22, 0.28, fur, W, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.25, back: sock, key: 'redfox' }));
      longTail(p, 0.68, 0.48, 4, 0.2, 0.15, 0.2, (i) => (i % 2 ? 0xd85e22 : fur), -0.22, 0.7);
      ball(p.tail[3], 0.2, 0.2, 0.24, W, 0, 0, 0.24);
    },
  });
  g.scale.setScalar(0.8);
  return g;
}
// 灰狼：灰色厚毛、大頸毛、淺色面罩同肚、黃眼、尖耳、長口鼻、大毛尾深色尖
function greyWolf() {
  const fur = 0x8d9098;
  const light = 0xe4e2de;
  const dark = 0x4a4c52;
  const g = quad({
    fur, legH: 0.72, legW: 0.18, legPos: [0.21, -0.48, 0.48], legOpts: { foot: light, socks: [[0.06, 0.34, 0xc8c6c2]] },
    body: { w: 0.68, h: 0.64, d: 1.32, y: 1.0 }, belly: light,
    neck: [1.22, -0.64], headAt: [0.18, -0.16], walkSpeed: 10, amp: 0.55, height: 1.75, blink: 1.7, tailSpeed: 3.5,
    more(p) {
      ball(p.root, 0.42, 0.36, 0.3, 0x7a7d85, 0, 1.24, -0.5); // 膊頭毛
      ball(p.root, 0.12, 0.05, 0.5, dark, 0, 1.33, 0.05); // 背脊深色
      const nk = pivot(p.neck);
      nk.rotation.x = -0.35;
      box(nk, 0.56, 0.6, 0.5, fur, 0, 0.1, 0, 0.45);
      ball(nk, 0.3, 0.28, 0.18, light, 0, 0.02, -0.2); // 白頸
      for (const s of [-1, 1]) ball(nk, 0.12, 0.3, 0.24, 0x9a9da4, s * 0.28, 0.08, 0.02); // 頸毛
      const H = headBox(p.head, 0.66, 0.58, 0.58, fur);
      const fz = H.fz(0, -0.12);
      box(p.head, 0.3, 0.22, 0.36, light, 0, -0.13, fz - 0.14, 0.45); // 長口鼻（淺色）
      ball(p.head, 0.075, 0.05, 0.05, 0x1a1210, 0, -0.06, fz - 0.33);
      mouth(p.head, 0, -0.2, fz - 0.31, 0.032);
      ball(p.head, 0.16, 0.08, 0.04, light, 0, 0.06, H.fz(0, 0.06) + 0.01); // 淺色面罩
      for (const s of [-1, 1]) ball(p.head, 0.1, 0.09, 0.05, light, s * 0.19, -0.13, H.fz(0.19, -0.13) + 0.01);
      p.eyes = eyes2(p.head, H, 0.16, 0.08, 0.075, { iris: 0xe0a81a, turn: 0.3 });
      blush2(p.head, H, 0.25, -0.06, 0.05);
      for (const s of [-1, 1]) p.ears.push(earPoint(p.head, s * 0.19, 0.24, H.z + 0.06, 0.2, 0.3, fur, light, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.2, back: dark, key: 'gwolf' }));
      longTail(p, 1.1, 0.64, 4, 0.18, 0.11, 0.15, (i) => (i === 0 ? fur : 0x9a9da4), 0.6);
      ball(p.tail[3], 0.13, 0.13, 0.17, dark, 0, 0, 0.15);
    },
  });
  g.scale.setScalar(0.85);
  return g;
}
// 猞猁：淺灰啡、耳尖有黑毛簇、大大個面頰毛（黑白間）、短尾黑尾尖、大毛腳掌、淡淡斑點
function lynx() {
  const fur = 0xbca487;
  const dark = 0x6d5640;
  return bigCat3({
    key: 'lynx', fur, belly: 0xf2e9dc, iris: 0xb8c43a, size: 0.8, nose: 0xb87a70, earBack: 0x3a2e24,
    tail: { n: 2, seg: 0.12, r0: 0.11, r1: 0.12, colors: (i) => (i === 1 ? BLK : fur), bend: -0.3, first: 0.6 },
    more(p) {
      const rand = seeded(101);
      for (const side of [-1, 1]) for (let i = 0; i < 9; i++) bodyDot(p.root, p.B, side, (rand() - 0.5) * 0.8, (rand() - 0.5) * 0.6, 0.04, 0.035, dark);
      for (const e of p.ears) {
        cone(e, 0.03, 0.2, BLK, 0, 0.36, 0, 8); // 黑耳毛簇
      }
      const H = p.H;
      for (const s of [-1, 1]) {
        const r = ball(p.head, 0.15, 0.24, 0.14, 0xf0e6d6, s * 0.42, -0.2, H.z + 0.02); // 大面頰毛
        r.rotation.z = s * -0.35;
        box(p.head, 0.12, 0.025, 0.02, BLK, s * 0.4, -0.12, H.z - 0.12, 0.4).rotation.set(0, s * -0.6, s * 0.3);
      }
      for (const l of p.legs) ball(l.knee, 0.17, 0.08, 0.2, 0xe8dccb, 0, -0.27, -0.03); // 大毛腳掌
    },
  });
}
// 駝鹿：深啡色大隻、淺色長腳、膊頭隆起、大鼻（垂落嚟）、喉嚨頸鈴、闊闊嘅掌形鹿角
function moose() {
  const fur = 0x4a3326;
  const antler = 0xd8c39a;
  return hoofed({
    key: 'moose', fur, legH: 1.42, legW: 0.22, legPos: [0.3, -0.64, 0.66], legColor: 0x9a8670, legOpts: { foot: 0x2b1d14, hoof: true, thigh: fur },
    body: { w: 1.0, h: 1.0, d: 1.86, y: 1.9 }, belly: 0x3a281d,
    neckAt: [2.16, -0.86], neckSegs: [[0.95, 0.42]], neckW: 0.56, neckD: 1.0,
    head: { w: 0.54, h: 0.56, d: 0.55 }, headTilt: -0.15, muzzle: { w: 0.48, h: 0.44, d: 0.62, color: 0x5a4030, y: -0.16 }, iris: 0x2b1a12, lash: 0x1a120c,
    ears: { w: 0.16, h: 0.3, inner: 0x8a6a50, tilt: 1.25, x: 0.42, y: 0.24 },
    tail: { y: 2.1, z: 0.92, n: 1, seg: 0.12, r0: 0.07, r1: 0.07, colors: () => fur, first: 1.0 },
    walkSpeed: 7, amp: 0.4, height: 2.85, blink: 2.0, look: 0.2,
    more(p, H) {
      ball(p.root, 0.5, 0.36, 0.6, 0x3a281d, 0, 2.38, -0.48); // 膊頭隆起
      ball(p.head, 0.24, 0.14, 0.3, 0x5a4030, 0, p.my + 0.18, p.mf + 0.24); // 大鼻樑（垂落）
      const bell = pivot(p.head, 0, -0.32, H.z + 0.02); // 頸鈴
      ball(bell, 0.08, 0.2, 0.08, fur, 0, -0.12, 0);
      for (const s of [-1, 1]) {
        const a = nm(pivot(p.head, s * 0.2, 0.26, H.z + 0.12), 'antler' + SIDE[(s + 1) / 2]);
        a.rotation.set(0.35, 0, s * -1.1);
        cyl(a, 0.05, 0.06, 0.3, antler, 0, 0.15, 0, 8);
        const m = pivot(a, 0, 0.26, 0);
        m.scale.x = s;
        m.rotation.y = 0.35;
        slab(m, [[-0.08, 0], [0.1, -0.02], [0.4, 0.05], [0.55, 0.16], [0.62, 0.34], [0.5, 0.36], [0.46, 0.5], [0.36, 0.42], [0.3, 0.56], [0.2, 0.44], [0.1, 0.52], [0.0, 0.36], [-0.1, 0.4], [-0.14, 0.18]], 0.06, antler, { key: 'moose-palm', bevel: 0.025, x: 0.05 });
      }
    },
  });
}
// 狼獾：深啡色矮矮壯壯、兩邊淺啡色帶（喺屁股連埋）、額頭淺色帶、細圓耳、大爪、毛毛尾
function wolverine() {
  const fur = 0x3e2c22;
  const tan = 0xc9a26b;
  return quad({
    fur, legH: 0.3, legW: 0.15, legPos: [0.18, -0.28, 0.3], legColor: 0x2a1d16, legOpts: { foot: 0x1a120e, toes: 0xe8dcc8 },
    body: { w: 0.54, h: 0.46, d: 0.88, y: 0.52 },
    neck: [0.62, -0.44], headAt: [0.04, -0.1], walkSpeed: 12, amp: 0.5, height: 0.85, blink: 2.1, look: 0.4,
    more(p) {
      for (const s of [-1, 1]) ball(p.root, 0.012, 0.08, 0.38, tan, s * 0.274, 0.58, 0.04); // 兩邊淺色帶
      box(p.neck, 0.44, 0.38, 0.3, fur, 0, -0.04, 0.06, 0.45);
      const H = headBox(p.head, 0.5, 0.42, 0.42, fur);
      ball(p.head, 0.22, 0.06, 0.06, 0x9a8068, 0, 0.12, H.fz(0, 0.12) + 0.02); // 額頭淺色帶
      const fz = H.fz(0, -0.1);
      box(p.head, 0.24, 0.16, 0.16, 0x5a4030, 0, -0.1, fz - 0.05, 0.45);
      ball(p.head, 0.05, 0.035, 0.035, BLK, 0, -0.05, fz - 0.13);
      mouth(p.head, 0, -0.15, fz - 0.12, 0.022);
      p.eyes = eyes2(p.head, H, 0.12, 0.03, 0.065, { iris: 0x3a2214 });
      blush2(p.head, H, 0.18, -0.08, 0.04);
      for (const s of [-1, 1]) p.ears.push(earRound(p.head, s * 0.2, 0.17, H.z + 0.05, 0.065, fur, 0x7a6050, 'ear' + SIDE[(s + 1) / 2]));
      longTail(p, 0.6, 0.44, 3, 0.13, 0.11, 0.12, () => fur, -0.15, 0.7);
    },
  });
}
// 棕熊：啡色厚毛、膊頭大隆起、淺啡色口鼻、細圓耳、細尾
function brownBear() {
  const fur = 0x7a4e2c;
  const g = quad({
    fur, legH: 0.72, legW: 0.42, legPos: [0.38, -0.52, 0.54], legColor: 0x6a4224, legOpts: { foot: 0x4a2e18, toes: 0xe8dcc8 },
    body: { w: 1.16, h: 1.04, d: 1.66, y: 1.12 }, belly: 0x8a5c36,
    neck: [1.36, -0.8], headAt: [0.06, -0.22], walkSpeed: 6.5, amp: 0.42, height: 1.95, blink: 2.4,
    more(p) {
      ball(p.root, 0.5, 0.34, 0.48, 0x8a5a34, 0, 1.6, -0.42); // 膊頭隆起
      box(p.neck, 0.82, 0.76, 0.5, fur, 0, -0.06, 0.08, 0.45);
      const H = headBox(p.head, 0.92, 0.82, 0.74, fur);
      const fz = H.fz(0, -0.16);
      box(p.head, 0.46, 0.34, 0.32, 0xb08a60, 0, -0.17, fz - 0.08, 0.45); // 淺色口鼻
      ball(p.head, 0.12, 0.08, 0.07, 0x1a1615, 0, -0.07, fz - 0.24);
      mouth(p.head, 0, -0.26, fz - 0.23, 0.042);
      p.eyes = eyes2(p.head, H, 0.21, 0.09, 0.085, { iris: 0x3a2214 });
      blush2(p.head, H, 0.34, -0.12, 0.07);
      for (const s of [-1, 1]) p.ears.push(earRound(p.head, s * 0.35, 0.37, H.z + 0.05, 0.14, fur, 0x4a2e18, 'ear' + SIDE[(s + 1) / 2]));
      const t = nm(pivot(p.root, 0, 1.3, 0.86), 'tail0');
      ball(t, 0.12, 0.1, 0.1, fur, 0, 0, 0.02);
      p.tail = [t];
    },
  });
  g.scale.setScalar(0.94);
  return g;
}
// 美洲野牛：深啡色、超大毛毛膊頭同前腳、大頭低低、頭頂毛 + 長鬍鬚、短短黑彎角、後半身毛短啲
function bison() {
  const fur = 0x5a3a24;
  const shag = 0x6e4a2c;
  const dark = 0x2e1d14;
  return quad({
    fur, legH: 0.8, legW: 0.26, legPos: [0.33, -0.55, 0.62], legColor: 0x3a2618, legOpts: { foot: 0x1a120e, hoof: true },
    body: { w: 1.08, h: 0.98, d: 1.8, y: 1.3 },
    neck: [1.48, -0.98], headAt: [-0.12, -0.24], walkSpeed: 7, amp: 0.4, height: 2.05, blink: 1.5, look: 0.2,
    more(p) {
      ball(p.root, 0.68, 0.64, 0.66, shag, 0, 1.86, -0.42); // 大隆起
      ball(p.root, 0.64, 0.66, 0.5, shag, 0, 1.34, -0.72); // 心口毛
      for (const l of p.legs.slice(0, 2)) ball(l.hip, 0.24, 0.3, 0.24, shag, 0, -0.2, 0); // 毛毛前腳
      box(p.neck, 0.9, 0.86, 0.5, shag, 0, -0.02, 0.1, 0.45);
      const H = headBox(p.head, 0.7, 0.66, 0.6, dark);
      ball(p.head, 0.4, 0.26, 0.34, shag, 0, 0.3, H.z + 0.06); // 頭頂毛
      const fz = H.fz(0, -0.14);
      box(p.head, 0.46, 0.34, 0.28, 0x1f1510, 0, -0.16, fz - 0.06, 0.45);
      for (const s of [-1, 1]) ball(p.head, 0.035, 0.045, 0.02, INK, s * 0.1, -0.12, fz - 0.2);
      mouth(p.head, 0, -0.26, fz - 0.2, 0.04, 0x6a5a4a);
      for (let k = 0; k < 3; k++) ball(p.head, 0.09, 0.2, 0.09, shag, (k - 1) * 0.1, -0.46 - (k % 2) * 0.04, H.z - 0.16); // 長鬍鬚
      p.eyes = eyes2(p.head, H, 0.22, 0.06, 0.075, { iris: 0x3a2214, turn: 0.4 });
      blush2(p.head, H, 0.28, -0.1, 0.06);
      for (const s of [-1, 1]) {
        p.ears.push(earPoint(p.head, s * 0.38, 0.04, H.z + 0.1, 0.13, 0.18, dark, 0x8a6a50, 'ear' + SIDE[(s + 1) / 2], { tilt: 1.5, key: 'bison' }));
        hornCurve(p.head, s, 0.3, 0.18, H.z + 0.04, 0.05, 0.12, 0.16, 0x1a1a1a, 1.5, 1.7, 0.2);
      }
      const t = nm(pivot(p.root, 0, 1.6, 0.9), 'tail0');
      t.rotation.x = 1.0;
      cyl(t, 0.035, 0.035, 0.45, fur, 0, 0, 0.22, 8).rotation.x = PI / 2;
      ball(t, 0.07, 0.07, 0.12, dark, 0, 0, 0.48);
      p.tail = [t];
    },
  });
}
// 西伯利亞虎：借用蘇門答臘虎（animals30.js）放大少少
function siberianTiger() {
  const g = ANIMALS_30['Sumatran Tiger']();
  g.scale.multiplyScalar(1.12);
  return g;
}
const reindeer = () => ANIMALS_30.Caribou();
// 走鵑：啡色白色直紋、長尾、頭頂冠毛、眼後藍色同橙色皮、長尖嘴、跑得好快
function roadrunner() {
  const g = bird3({
    key: 'roadrunner', body: 0x7b6650, chest: 0xe8dcc4, head: 0x6e5a46, wing: 0x5d4a38, wingMid: 0x4e3d2e, wingTip: 0x3a2e22,
    tail: 0x4a3a2c, tailTip: 0xe8e0d0, iris: 0xe8a030, eyeR: 0.075, legC: 0x90a4ae, size: 1, tailLen: 0.95, tailW: 0.2, chunky: false,
    beakFn(head, hr) {
      taperSlab(head, [[0, 0.05], [0.18, 0.02], [0.32, -0.02], [0.18, -0.045], [0, -0.05]], 0.08, 0x37474f, { key: 'rr-beak', y: -0.04, z: -hr * 0.88 });
    },
    more({ torso, head, hr, tail }) {
      tail.userData.noSaddle = true; // 長尾唔好當背脊（馬鞍貼返喺身）
      crest(head, hr, 4, 0x3e2f22, 0x6e9ec8, 0.24, 0.5, 0.1);
      for (const s of [-1, 1]) {
        ball(head, 0.012, 0.05, 0.04, 0x4a8ad0, s * hr * 0.9, 0.04, 0.02); // 眼後藍色皮
        ball(head, 0.012, 0.035, 0.035, 0xe86a2a, s * hr * 0.88, 0.04, 0.09); // 橙色
      }
      const rand = seeded(111);
      for (let i = 0; i < 16; i++) { // 身上白色直紋
        const a = (rand() - 0.5) * 2.4;
        const y = (rand() - 0.3) * 0.5;
        const m = box(torso, 0.025, 0.1, 0.02, 0xf2ead8, Math.sin(a) * 0.34, y, Math.cos(a) * 0.33 + 0.03, 0.4);
        m.rotation.y = a;
      }
    },
  });
  g.userData.move = 'walk'; // 走鵑淨係喺地上跑
  return g;
}

// 共用（Issue #39 第 2 階段：Winter／Celestial 動物都用）
export { hoofed, hornCurve, maneRow, neckRings };

// ================= 名 → 模型 =================
export const RODEO_MODELS = {
  Zebra: zebra,
  Wildebeest: wildebeest,
  Warthog: warthog,
  Ostrich: ostrich,
  Giraffe: giraffe,
  Hippo: hippo,
  Rhino: rhino,
  Lion: lion,
  'African Elephant': elephantA,
  Cheetah: cheetah,
  Meerkat: meerkat,
  Roadrunner: roadrunner,
  Dromedary: camel(1),
  'Fennec Fox': fennec,
  'Sand Cat': sandCat,
  'Desert Tortoise': tortoise,
  'Gila Monster': gila,
  'Arabian Oryx': arabianOryx,
  Camel: camel(2),
  Addax: addax,
  'Snowshoe Hare': snowshoeHare,
  'Red Fox': redFox,
  Reindeer: reindeer,
  'Grey Wolf': greyWolf,
  Lynx: lynx,
  Moose: moose,
  Wolverine: wolverine,
  'Brown Bear': brownBear,
  Bison: bison,
  'Siberian Tiger': siberianTiger,
};
