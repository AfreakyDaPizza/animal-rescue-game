// 其餘 30 隻動物（Biome 4–6：北極、熱帶雨林、高山）第三版：Issue #39 小朋友話「make all animals design better they're quite ugly」
// 風格同頭 20 隻（animals20v3.js，Issue #18）一樣：軟軟嘅方塊公仔、大頭、大眼（眼白 + 眼珠 + 兩粒反光，識眨眼）、
// 面紅紅、細細個笑口；每隻都有真實嘅特徵同花紋（北極熊長頸黑鼻、一角鯨螺旋長牙、帝企鵝黃色耳仔、海象長牙同鬚墊、
// 雪豹梅花斑同超長尾、眼鏡熊眼鏡紋、塞島猩猩面頰墊、穿山甲鱗片、高鼻羚羊……）
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving, state?)、userData.height（未計 g.scale）、userData.move
//   state（可以冇）：'idle' | 'walk' | 'jump' | 'air'（腳縮埋），或者 petAnim.js 俾嘅 info 物件（睇 info.jumpK／info.state）
// 轉軸有名（legFL/legFR/legBL/legBR、knee…、neck、head、tail0…、earL/earR、wingL/wingR、eyeL/eyeR、flipperL/R、trunk…），俾共用動畫搵
// 靜止嘅零件用 bake() 焊埋（每個轉軸入面同一隻色嘅焊成一舊），少啲 draw call；舊版（第二版）喺 git 歷史

import * as THREE from 'three';
import { box, pivot, ball, slab, material } from './modelKit.js';
import { sleek, noseIn, tailOut, smooth01, seeded } from './animals20.js';
import { biomeMoves } from './biomeMoves.js'; // 🐾 Issue #39：生態區動物簽名動作
import { cached, addMesh, cyl, cone, taperSlab, smile, blush, eye, blinkAt, bake, leg, walk, tailChain, sleekCuteEyes, sleekBlush, WING_ZONES, INK } from './animals20v3.js';

const PI = Math.PI;
const nm = (o, n) => ((o.name = n), o);
const SIDE = ['L', 'R'];
const LEG_NAMES = ['FL', 'FR', 'BL', 'BR'];
// 跳（腳縮埋）有幾多：0–1。第三個參數可以係字（'jump'／'air'）或者 petAnim.js 俾嘅 info { state, jumpK… }
const jumpOf = (s) => {
  if (!s) return 0;
  if (typeof s === 'string') return s === 'jump' || s === 'air' ? 1 : 0;
  if (s.jumpK >= 0) return Math.sin(Math.min(1, s.jumpK) * PI);
  return s.state === 'air' ? 1 : 0;
};

// ================= 工具 =================
// 圓角方塊（modelKit box）前面表面嘅 z：俾眼、鼻、面紅貼得啱
function frontOf(w, h, d, round, cx, cy, cz) {
  const R = Math.min(w, h, d) * round;
  const fx = w / 2 - R;
  const fy = h / 2 - R;
  const front = cz - d / 2;
  return (x, y) => {
    const dx = Math.max(0, Math.abs(x - cx) - fx);
    const dy = Math.max(0, Math.abs(y - cy) - fy);
    const q = dx * dx + dy * dy;
    return front + (q < R * R ? R - Math.sqrt(R * R - q) : R);
  };
}
// 大頭：圓角方塊，回傳 { fz(x, y) = 前面表面 z, w, h, d, y, z }
function headBox(head, w, h, d, color, { y = 0, z = -d * 0.3, round = 0.46 } = {}) {
  box(head, w, h, d, color, 0, y, z, round);
  return { fz: frontOf(w, h, d, round, 0, y, z), w, h, d, y, z };
}
// 一對大眼（貼喺 H 前面）；回傳兩個轉軸（眨眼用 scale.y）
function eyes2(head, H, dx, y, r, opts = {}) {
  return [-1, 1].map((s, i) => nm(eye(head, s * dx, y, H.fz(dx, y) - r * (opts.out ?? 0.45), r, { turn: 0.18, ...opts }), 'eye' + SIDE[i]));
}
function blush2(head, H, dx, y, r) {
  for (const s of [-1, 1]) blush(head, s * dx, y, H.fz(dx, y) - r * 0.12, r, s * -Math.min(0.9, dx / (H.w / 2) * 0.7));
}
// 細笑口（兩個半圓 = w 字口）
function mouth(head, x, y, z, r = 0.04, color = INK) {
  smile(head, r, r * 0.27, x - r, y, z, color);
  smile(head, r, r * 0.27, x + r, y, z, color);
}
// 鬚：每邊 n 條幼條
function whiskers(head, x, y, z, len, color = 0xf4f0e8, n = 3) {
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const w = box(head, len, 0.012, 0.012, color, s * (x + len / 2), y - i * 0.035, z, 0.3);
    w.rotation.z = s * (0.18 - i * 0.18);
    w.rotation.y = s * 0.25;
  }
}
// 耳：圓（ball）／尖（圓角三角形厚片）；回傳轉軸
function earRound(head, x, y, z, r, color, inner, name) {
  const e = nm(pivot(head, x, y, z), name);
  ball(e, r, r, r * 0.5, color, 0, 0, 0);
  if (inner) ball(e, r * 0.62, r * 0.62, r * 0.3, inner, 0, -r * 0.05, -r * 0.24);
  return e;
}
function earPoint(head, x, y, z, w, h, color, inner, name, { tilt = 0.25, back = null, key = '' } = {}) {
  const s = x < 0 ? -1 : 1;
  const e = nm(pivot(head, x, y, z), name);
  e.rotation.z = -s * tilt;
  const pts = [[-w / 2, 0], [-w * 0.3, h * 0.55], [0, h], [w * 0.3, h * 0.55], [w / 2, 0]];
  slab(e, pts, Math.max(0.04, w * 0.22), back ?? color, { key: `ep-${key}-${w.toFixed(2)}-${h.toFixed(2)}`, bevel: Math.min(0.03, w * 0.1) });
  if (inner) slab(e, pts.map(([a, b]) => [a * 0.6, b * 0.72 + h * 0.06]), 0.02, inner, { key: `epi-${key}-${w.toFixed(2)}-${h.toFixed(2)}`, bevel: 0.01, z: -Math.max(0.03, w * 0.13) });
  if (back) slab(e, pts.map(([a, b]) => [a * 0.92, b * 0.92]), 0.02, color, { key: `epb-${key}-${w.toFixed(2)}-${h.toFixed(2)}`, bevel: 0.01, z: -Math.max(0.02, w * 0.11) });
  return e;
}
// 身側貼花紋（扁扁嘅波波）：喺方塊身 (bw, bh, bd, by, bz) 表面；side = -1 左 / 1 右 / 0 背脊
function bodyDot(root, B, side, u, v, sx, sy, color, rot = 0) {
  // u：前(-0.5) → 後(0.5)；v：側面高度（-0.5 → 0.5）或者背脊上嘅左右；跟住圓角方塊嘅橫切面貼（唔會浮出嚟）
  const R = Math.min(B.w, B.h, B.d) * 0.45;
  const th = side > 0 ? v * 2.5 : side < 0 ? PI - v * 2.5 : PI / 2 - v * 2.1;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const m = ball(root, 0.012, sy, sx, color, Math.sign(c) * Math.max(0, B.w / 2 - R) + c * (R + 0.004), B.y + Math.sign(s) * Math.max(0, B.h / 2 - R) + s * (R + 0.004), B.z + u * B.d);
  m.rotation.order = 'ZXY';
  m.rotation.set(rot, 0, th);
  return m;
}
// 梅花斑：一圈 4 粒深色 + 中間深啲嘅底色
function rosette(root, B, side, u, v, r, dark, mid) {
  if (mid) bodyDot(root, B, side, u, v, r * 0.8, r * 0.75, mid);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * PI * 2 + 0.4;
    const du = (Math.cos(a) * r) / B.d;
    const dv = (Math.sin(a) * r) / (side ? B.h : B.w);
    bodyDot(root, B, side, u + du, v + dv, r * 0.42, r * 0.36, dark, a);
  }
}

// 名、眨眼、耳仔郁、尾擺、跳 —— 四隻腳動物共用
// o：legH 腳高、legW 腳闊、legPos [x, z前, z後]、legOpts（或者 (i) => opts）、body {w,h,d,y,z,round,color}、belly 肚色、
//    neck [y, z]、headAt [y, z]（頭轉軸喺頸轉軸邊度）、walkSpeed、amp、bob、height、tail（尾轉軸 list）、more(p)
function quad(o) {
  const fur = o.fur;
  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  const [lx, lzf, lzb] = o.legPos;
  const legs = [[-lx, lzf], [lx, lzf], [-lx, lzb], [lx, lzb]].map(([x, z], i) => {
    const lo = typeof o.legOpts === 'function' ? o.legOpts(i) : o.legOpts || {};
    const l = leg(root, x, i < 2 ? o.legH : o.legHB ?? o.legH, z, i < 2 ? o.legW : o.legWB ?? o.legW, o.legColor ?? fur, lo);
    nm(l.hip, 'leg' + LEG_NAMES[i]);
    nm(l.knee, 'knee' + LEG_NAMES[i]);
    return l;
  });
  const b = o.body;
  const B = { w: b.w, h: b.h, d: b.d, y: b.y, z: b.z ?? 0 };
  box(root, b.w, b.h, b.d, b.color ?? fur, 0, b.y, B.z, b.round ?? 0.45);
  if (o.belly) box(root, b.w * 0.82, b.h * 0.3, b.d * 0.84, o.belly, 0, b.y - b.h * 0.37, B.z, 0.45);
  const neck = nm(pivot(root, 0, o.neck[0], o.neck[1]), 'neck');
  const head = nm(pivot(neck, 0, o.headAt?.[0] ?? 0, o.headAt?.[1] ?? 0), 'head');
  const p = { g, root, B, legs, neck, head, eyes: [], ears: [], tail: [], anim: null };
  o.more(p);
  const earBase = p.ears.map((e) => e.rotation.z);
  const tailBase = p.tail.map((t) => t.rotation.x);
  const sp = o.walkSpeed ?? 7;
  const amp = o.amp ?? 0.45;
  const off = o.blink ?? 0;
  g.userData.animate = (t, moving, state) => {
    const jk = jumpOf(state);
    walk(legs, t, moving, sp, amp);
    root.position.y = Math.abs(Math.sin(t * sp)) * (o.bob ?? 0.05) * moving;
    neck.rotation.x = Math.sin(t * 2 + off) * 0.04 + Math.sin(t * sp * 2) * 0.025 * moving;
    neck.rotation.y = Math.sin(t * 0.7 + off) * (o.look ?? 0.3) * (1 - moving);
    neck.rotation.z = Math.sin(t * 0.9 + off) * 0.07 * (1 - moving);
    const flick = (t + off * 2) % 5.1 < 0.3 ? Math.sin(((t + off * 2) % 5.1) / 0.3 * PI) * 0.35 : 0;
    p.ears.forEach((e, i) => (e.rotation.z = earBase[i] + (i % 2 ? -1 : 1) * flick));
    p.tail.forEach((s, i) => {
      s.rotation.y = Math.sin(t * (o.tailSpeed ?? 3.5) - i * 0.5) * ((o.tailAmp ?? 0.12) + i * 0.05) * (1 + moving * 0.6);
      s.rotation.x = tailBase[i] - jk * 0.15;
    });
    const bl = blinkAt(t, off);
    p.eyes.forEach((e) => (e.scale.y = bl));
    p.anim?.(t, moving, state);
    if (jk > 0) {
      legs.forEach((l) => {
        l.hip.rotation.x += ((l.front ? 0.75 : -0.65) - l.hip.rotation.x) * jk;
        l.knee.rotation.x += ((l.front ? 0.2 : 0.7) - l.knee.rotation.x) * jk;
      });
      neck.rotation.x -= 0.12 * jk;
    }
  };
  g.userData.height = o.height;
  g.userData.move = 'walk';
  return bake(g);
}

// 貓科共用：大頭、白鬚墊、粉紅鼻、鬚、圓圓三角耳、長尾（花紋另外加）
function catHead(p, { w, h, d, fur, pad = 0xfaf6ee, nose = 0xd9837f, iris, earBack = null, earIn = 0xf3c1b8, chin = pad, key }) {
  const head = p.head;
  const H = headBox(head, w, h, d, fur);
  p.H = H;
  const fz = H.fz(0, -h * 0.2);
  for (const s of [-1, 1]) ball(head, w * 0.16, h * 0.16, d * 0.17, pad, s * w * 0.12, -h * 0.2, fz - d * 0.05); // 鬚墊
  ball(head, w * 0.13, h * 0.08, d * 0.1, chin, 0, -h * 0.34, fz + d * 0.02); // 下巴
  ball(head, w * 0.09, h * 0.065, d * 0.07, nose, 0, -h * 0.08, fz - d * 0.15); // 鼻
  mouth(head, 0, -h * 0.27, fz - d * 0.19, w * 0.045);
  whiskers(head, w * 0.2, -h * 0.17, fz - d * 0.08, w * 0.34);
  p.eyes = eyes2(head, H, w * 0.24, h * 0.06, Math.min(w, h) * 0.13, { iris, turn: 0.22 });
  blush2(head, H, w * 0.34, -h * 0.13, w * 0.07);
  for (const s of [-1, 1]) p.ears.push(earPoint(head, s * w * 0.32, h * 0.38, H.z + d * 0.05, w * 0.32, h * 0.38, fur, earIn, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.3, back: earBack, key }));
  return H;
}
// 長尾：n 節，colors(i)
function longTail(p, y, z, n, seg, r0, r1, colors, bend = -0.25, first = null) {
  p.tail = tailChain(p.root, 0, y, z, n, seg, r0, r1, colors, bend);
  if (first !== null) p.tail[0].rotation.x = first; // 第一節向下垂，之後慢慢翹起
  p.tail.forEach((t, i) => nm(t, 'tail' + i));
  return p.tail;
}

// ================= 🐻‍❄️ 北極 =================

// 北極熊：奶白色、長頸、細圓耳、長口鼻、大黑鼻、黑色腳底肉墊
function polarBear() {
  const fur = 0xf6f2e6;
  const cream = 0xece2c8;
  return quad({
    fur, legH: 0.84, legW: 0.46, legPos: [0.42, -0.62, 0.64], legOpts: { foot: cream, toes: 0x2b2622 },
    body: { w: 1.36, h: 1.18, d: 2.0, y: 1.3 }, belly: cream,
    neck: [1.62, -0.95], headAt: [0.06, -0.3], walkSpeed: 6.5, amp: 0.42, height: 2.05, blink: 0.4,
    more(p) {
      box(p.neck, 0.86, 0.82, 0.78, fur, 0, -0.06, 0.02, 0.45); // 長頸
      const H = headBox(p.head, 0.9, 0.78, 0.76, fur);
      const fz = H.fz(0, -0.14);
      box(p.head, 0.5, 0.36, 0.36, cream, 0, -0.15, fz - 0.1, 0.45); // 口鼻
      ball(p.head, 0.13, 0.09, 0.08, 0x1d1a19, 0, -0.04, fz - 0.28); // 大黑鼻
      ball(p.head, 0.04, 0.025, 0.02, 0xffffff, -0.04, -0.01, fz - 0.35, { emissive: 0xffffff, emissiveIntensity: 0.2 });
      mouth(p.head, 0, -0.24, fz - 0.27, 0.045);
      p.eyes = eyes2(p.head, H, 0.24, 0.1, 0.085, { iris: 0x2b1a12 });
      blush2(p.head, H, 0.33, -0.1, 0.075);
      for (const s of [-1, 1]) p.ears.push(earRound(p.head, s * 0.34, 0.36, H.z + 0.05, 0.13, fur, 0x5a4a44, 'ear' + SIDE[(s + 1) / 2]));
      const t = nm(pivot(p.root, 0, 1.5, 1.0), 'tail0');
      ball(t, 0.16, 0.14, 0.12, fur, 0, 0, 0.03);
      p.tail = [t];
    },
  });
}

// 北極狐：雪白鬆毛、細圓耳（保暖）、短口鼻、黑鼻、大毛尾
function arcticFox() {
  const fur = 0xfbfbf8;
  const shade = 0xe6e8ec;
  return quad({
    fur, legH: 0.38, legW: 0.17, legPos: [0.17, -0.3, 0.32], legOpts: { foot: shade },
    body: { w: 0.62, h: 0.56, d: 0.96, y: 0.6 }, belly: shade,
    neck: [0.82, -0.5], headAt: [0.06, -0.12], walkSpeed: 11, amp: 0.55, height: 1.2, blink: 1.3, tailSpeed: 3,
    more(p) {
      box(p.neck, 0.66, 0.5, 0.42, fur, 0, -0.1, 0.06, 0.48); // 頸毛
      const H = headBox(p.head, 0.66, 0.56, 0.5, fur);
      const fz = H.fz(0, -0.12);
      box(p.head, 0.28, 0.2, 0.22, fur, 0, -0.13, fz - 0.07, 0.45); // 短口鼻
      ball(p.head, 0.065, 0.045, 0.04, 0x1a1a1a, 0, -0.07, fz - 0.18);
      mouth(p.head, 0, -0.2, fz - 0.16, 0.03);
      for (const s of [-1, 1]) ball(p.head, 0.1, 0.13, 0.12, fur, s * 0.33, -0.12, H.z + 0.05); // 面毛
      p.eyes = eyes2(p.head, H, 0.17, 0.06, 0.075, { iris: 0x8a5a2c });
      blush2(p.head, H, 0.24, -0.08, 0.055);
      for (const s of [-1, 1]) p.ears.push(earPoint(p.head, s * 0.2, 0.22, H.z + 0.04, 0.2, 0.2, fur, 0xf3c6cf, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.35, key: 'afx' }));
      // 大毛尾：一嚿嚿越嚟越大，尖尖白色
      longTail(p, 0.66, 0.46, 4, 0.2, 0.17, 0.23, (i) => (i % 2 ? shade : fur), -0.25, 0.65);
      ball(p.tail[3], 0.23, 0.23, 0.28, fur, 0, 0, 0.26);
    },
  });
}

// 馴鹿：啡色身、白色長頸毛、白屁股白尾、白襪、深色面、大鹿角（前面有一塊「鏟」）
function caribou() {
  const fur = 0x7b5b3e;
  const dark = 0x4a3524;
  const mane = 0xf1ebe0;
  const antler = 0xe3d1a6;
  const ant = (parent, len, r, rx, rz, x = 0, y = 0, z = 0) => {
    const a = pivot(parent, x, y, z);
    a.rotation.set(rx, 0, rz);
    cyl(a, r * 0.8, r, len, antler, 0, len / 2, 0, 8);
    ball(a, r * 0.85, r * 0.85, r * 0.85, antler, 0, len, 0);
    return a;
  };
  return quad({
    fur, legH: 1.3, legW: 0.2, legPos: [0.28, -0.62, 0.62], legOpts: { foot: 0x1b1410, hoof: true, socks: [[0.14, 0.32, mane]], thigh: fur }, legColor: 0x5e4430,
    body: { w: 0.9, h: 0.86, d: 1.66, y: 1.66 }, belly: 0xd8ccb8,
    neck: [1.96, -0.74], headAt: [0.52, -0.28], walkSpeed: 7, amp: 0.4, height: 3.8, blink: 2.1,
    more(p) {
      ball(p.root, 0.38, 0.3, 0.06, mane, 0, 1.6, 0.8); // 白屁股
      box(p.root, 0.92, 0.3, 1.2, 0x8f6c4b, 0, 2.0, 0.08, 0.45); // 背淺啲
      const nk = pivot(p.neck);
      nk.rotation.x = -0.5;
      box(nk, 0.46, 0.9, 0.5, fur, 0, 0.3, 0, 0.42);
      box(nk, 0.52, 0.66, 0.36, mane, 0, 0.16, -0.12, 0.45); // 白色頸毛
      for (let i = 0; i < 4; i++) ball(p.root, 0.1, 0.16, 0.08, mane, (i - 1.5) * 0.12, 1.5 - (i % 2) * 0.06, -0.88); // 垂落嘅毛
      const H = headBox(p.head, 0.56, 0.56, 0.62, dark, { z: -0.12 });
      const fz = H.fz(0, -0.14);
      box(p.head, 0.4, 0.32, 0.32, 0x8b6c50, 0, -0.14, fz - 0.08, 0.45); // 淺色口鼻
      ball(p.head, 0.11, 0.07, 0.07, 0x16110e, 0, -0.05, fz - 0.24);
      mouth(p.head, 0, -0.24, fz - 0.23, 0.035);
      p.eyes = eyes2(p.head, H, 0.2, 0.08, 0.075, { iris: 0x2b1a12, lash: 0x1a120c, turn: 0.35 });
      blush2(p.head, H, 0.25, -0.08, 0.055);
      for (const s of [-1, 1]) {
        const e = earPoint(p.head, s * 0.3, 0.18, H.z + 0.06, 0.15, 0.24, fur, 0xd9b7a0, 'ear' + SIDE[(s + 1) / 2], { tilt: 1.15, key: 'cbu' });
        p.ears.push(e);
        // 鹿角：主枝向後再向前彎，上面分叉，前面一塊鏟
        const a = ant(p.head, 0.55, 0.05, -0.35, s * -0.35, s * 0.14, 0.26, H.z + 0.1);
        const a2 = ant(a, 0.55, 0.045, 0.75, s * 0.15, 0, 0.55, 0);
        ant(a2, 0.3, 0.035, 0.6, s * 0.4, 0, 0.5, 0);
        ant(a2, 0.26, 0.032, 0.8, s * -0.3, 0, 0.3, 0);
        ant(a, 0.24, 0.03, 1.4, 0, 0, 0.45, 0);
        const shovel = pivot(a, 0, 0.12, 0);
        shovel.rotation.x = -1.25;
        slab(shovel, [[-0.03, 0], [0.05, 0.1], [0.1, 0.24], [0.02, 0.3], [-0.1, 0.25], [-0.08, 0.1]], 0.035, antler, { key: 'cbu-shovel', bevel: 0.015 });
      }
      const t = nm(pivot(p.root, 0, 1.92, 0.84), 'tail0');
      t.rotation.x = 0.3;
      ball(t, 0.13, 0.16, 0.08, mane, 0, -0.1, 0.02);
      p.tail = [t];
    },
  });
}

// 雀（同 animals20v3 birdie 一樣嘅砌法，加：自己嘅嘴、圓面盤、毛腳／蹼腳）
function bird3(o) {
  const {
    key, body, chest = body, head: headC = body, wing = body, wingMid = wing, wingTip = wingMid, tail: tailC = wing, tailTip = tailC,
    iris = 0x2a1a10, eyeRing = null, eyeRingK = 1.45, eyeR = 0.08, legC = 0x7d7d7d, size = 1, tailLen = 0.5, tailW = 0.24, chunky = true,
    beakFn, feet = 'claw', more, bodyS = null, chestS = null, legLen = null, headR = null, headY = null,
  } = o;
  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  const legH = legLen ?? (chunky ? 0.24 : 0.32);
  const legs = [-1, 1].map((s, i) => {
    const hip = nm(pivot(root, s * 0.14, legH + 0.06, 0.02), 'leg' + SIDE[i]);
    if (feet === 'feather') {
      ball(hip, 0.11, 0.17, 0.11, chest, 0, -legH / 2 + 0.02, 0); // 毛毛腳（雪鴞）
      for (const tx of [-1, 0, 1]) ball(hip, 0.045, 0.04, 0.07, chest, tx * 0.055, -legH + 0.03, -0.08);
      for (const tx of [-1, 1]) cone(hip, 0.014, 0.05, 0x2b2b2b, tx * 0.055, -legH + 0.02, -0.15).rotation.x = -PI / 2;
    } else {
      ball(hip, 0.085, 0.08, 0.085, chest, 0, 0, 0);
      cyl(hip, 0.035, 0.03, legH, legC, 0, -legH / 2, 0, 8);
      if (feet === 'web') slab(hip, [[0, 0.02], [0.1, -0.16], [0.03, -0.12], [0, -0.17], [-0.03, -0.12], [-0.1, -0.16]], 0.03, legC, { plane: 'flat', key: 'web-foot', bevel: 0.012, y: -legH + 0.02 });
      else for (const [tx, tz, ry] of [[-0.035, -0.06, 0.3], [0.035, -0.06, -0.3], [-0.03, 0.05, -0.3], [0.03, 0.05, 0.3]]) box(hip, 0.04, 0.035, 0.12, legC, tx, -legH + 0.015, tz, 0.4).rotation.y = ry;
    }
    return hip;
  });
  // bodyS [闊, 高, 深]／chestS [闊, 高, 深, z]／headR／headY：可以自己定（Issue #39：海鸚唔好成粒波咁肥）
  const [bw, bh, bd] = bodyS ?? [chunky ? 0.42 : 0.33, chunky ? 0.42 : 0.4, chunky ? 0.42 : 0.36];
  const bodyY = legH + (bodyS ? bh * 0.86 : chunky ? 0.36 : 0.34);
  const torso = nm(pivot(root, 0, bodyY, 0), 'torso');
  ball(torso, bw, bh, bd, body, 0, 0, 0.03);
  const [cw, ch, cd, cz] = chestS ?? [bw * 0.82, chunky ? 0.34 : 0.32, 0.2, -0.17];
  ball(torso, cw, ch, cd, chest, 0, -0.03, cz);
  const hY = headY ?? (chunky ? 0.44 : 0.46);
  const head = nm(pivot(torso, 0, hY, -0.08), 'head');
  const hr = headR ?? (chunky ? 0.32 : 0.29);
  ball(head, hr, hr * 0.96, hr * 0.98, headC, 0, 0, 0);
  const eyes = [-1, 1].map((s, i) => nm(eye(head, s * hr * 0.42, 0.04, -hr * 0.84, eyeR, { iris, turn: 0.42, ring: eyeRing, ringK: eyeRingK }), 'eye' + SIDE[i]));
  for (const s of [-1, 1]) blush(head, s * hr * 0.66, -0.08, -hr * 0.62, 0.05, s * -0.75);
  beakFn(head, hr);
  const span = chunky ? 0.62 : 0.78;
  const chord = chunky ? 0.36 : 0.42;
  const wings = [-1, 1].map((s, i) => {
    const shoulder = nm(pivot(torso, s * bw * 0.86, 0.14, -0.08), 'wing' + SIDE[i]);
    const mir = pivot(shoulder);
    mir.scale.x = s;
    const A = nm(pivot(mir), 'wing' + SIDE[i] + '_a'); // 🐾 Issue #39：有名 → biomeMoves.js 打開翼
    const Bp = nm(pivot(A), 'wing' + SIDE[i] + '_b');
    [wing, wingMid, wingTip].forEach((c, k) => slab(Bp, WING_ZONES[k].map(([x, y]) => [x * span, y * chord]), 0.085 - k * 0.015, c, { plane: 'flat', key: `wg3-${key}-${k}`, bevel: 0.03 }));
    return { shoulder, A, B: Bp, s };
  });
  const tail = nm(pivot(torso, 0, -0.24, 0.26), 'tail0');
  const TL = tailLen;
  const TW = tailW;
  slab(tail, [[-TW / 2, 0.04], [TW / 2, 0.04], [TW * 0.42, -TL * 0.66], [-TW * 0.42, -TL * 0.66]], 0.05, tailC, { plane: 'flat', key: `tl3-${key}-a`, bevel: 0.02, smooth: false });
  slab(tail, [[-TW * 0.42, -TL * 0.62], [TW * 0.42, -TL * 0.62], [TW * 0.2, -TL * 0.92], [0, -TL], [-TW * 0.2, -TL * 0.92]], 0.065, tailTip, { plane: 'flat', key: `tl3-${key}-b`, bevel: 0.02 });
  const parts = { g, root, torso, head, hr, wings, tail, legs, eyes, animate: null };
  more?.(parts);
  const fold = (k) => wings.forEach(({ shoulder, A, B: Bp }) => {
    shoulder.rotation.x = 0.55 * k;
    A.rotation.y = (-PI / 2) * k;
    Bp.rotation.x = (PI / 2) * k;
  });
  g.scale.setScalar(size);
  g.userData.move = 'fly';
  g.userData.animate = (t, moving, state) => {
    const jk = jumpOf(state);
    const b = blinkAt(t, size * 3 + 0.7);
    eyes.forEach((e) => (e.scale.y = b));
    parts.animate?.(t, moving);
    if (g.userData.flying) {
      legs.forEach((l) => (l.rotation.x = 1.2));
      torso.rotation.x = -0.75;
      head.rotation.x = 0.7;
      head.rotation.y = 0;
      head.rotation.z = 0;
      fold(0.12);
      const f = Math.sin(t * 11);
      wings.forEach(({ shoulder, s }) => (shoulder.rotation.z = s * f * 0.75));
      tail.rotation.x = 0.15;
      root.position.y = Math.sin(t * 11 - 1) * 0.04;
      return;
    }
    const burst = jk > 0.2 || Math.max(0, Math.sin(t * 1.1)) > 0.92 ? 1 : 0;
    fold(1 - burst * 0.75);
    wings.forEach(({ shoulder, s }) => (shoulder.rotation.z = burst ? s * (0.4 + Math.sin(t * 22) * 0.4) : 0));
    torso.rotation.x = -0.12 + Math.sin(t * 2) * 0.025;
    torso.rotation.z = 0;
    head.rotation.x = 0.12;
    head.rotation.y = Math.sin(t * 1.7) * 0.5 * (1 - moving);
    head.rotation.z = Math.sin(t * 0.9) * 0.16;
    legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 10 + i * PI) * 0.6 * moving * (1 - jk) + jk * 0.5));
    root.position.y = Math.abs(Math.sin(t * 10)) * 0.05 * moving;
    tail.rotation.x = 0.75 + Math.sin(t * 2.5) * 0.05;
    tail.rotation.y = Math.sin(t * 2.5) * 0.08;
  };
  g.userData.height = bodyY + hY + hr;
  return bake(g);
}

// 雪鴞：白色圓碌碌、黑色橫斑、黃色大眼、圓面盤、細黑勾嘴（大部分收埋喺毛入面）、毛毛腳
function snowyOwl() {
  const W = 0xfbfbf6;
  const bar = 0x2e2a28;
  return bird3({
    key: 'owl', body: W, chest: 0xffffff, head: W, wing: W, wingMid: 0xf2f2ec, wingTip: 0xe9e9e2, tail: W, tailTip: 0xe9e9e2,
    iris: 0xf6c21a, eyeR: 0.095, size: 1.2, tailLen: 0.32, tailW: 0.34, feet: 'feather',
    beakFn(head, hr) {
      const z = -hr * 0.97;
      ball(head, hr * 0.28, hr * 0.24, 0.05, 0xffffff, 0, -0.06, z + 0.02); // 嘴邊白毛
      taperSlab(head, [[0, 0.05], [0.07, 0.03], [0.1, -0.04], [0.08, -0.09], [0.04, -0.05], [0, -0.03]], 0.07, 0x262626, { key: 'owl-beak', y: -0.07, z: z + 0.01 });
    },
    more({ torso, head, hr }) {
      ball(head, hr * 0.86, hr * 0.8, hr * 0.42, 0xffffff, 0, -0.01, -hr * 0.62); // 圓面盤
      const rand = seeded(13);
      for (let i = 0; i < 20; i++) { // 身上黑色細橫斑
        const a = (rand() - 0.5) * 2.6;
        const y = (rand() - 0.4) * 0.6;
        const k = Math.sqrt(Math.max(0, 1 - (y / 0.42) ** 2)) * 0.42;
        const m = box(torso, 0.1, 0.028, 0.03, bar, Math.sin(a) * k, y, Math.cos(a) * k + 0.03, 0.4);
        m.rotation.y = a;
      }
      for (let i = 0; i < 6; i++) box(head, 0.06, 0.02, 0.02, bar, (i - 2.5) * 0.08, hr * 0.62 - Math.abs(i - 2.5) * 0.03, hr * 0.5, 0.4).rotation.x = -0.6; // 頭頂後面斑點
    },
  });
}

// 北極海鸚（Issue #39 第 2 版：小朋友話新版「SOO FAT」→ 細細粒企直身）：黑背黑頸圈、細啲嘅白肚、灰白面、
// 橙藍黃三色三角大嘴、紅橙眼圈、紅橙色蹼腳
function atlanticPuffin() {
  return bird3({
    key: 'puffin', body: 0x1f1f22, chest: 0xffffff, head: 0x1f1f22, wing: 0x1f1f22, wingMid: 0x19191c, wingTip: 0x111113, tail: 0x1a1a1d,
    iris: 0x2a1a10, eyeRing: 0xe65a2b, eyeRingK: 1.35, eyeR: 0.075, legC: 0xff5a1f, size: 0.95, tailLen: 0.22, tailW: 0.2, feet: 'web',
    bodyS: [0.27, 0.38, 0.28], chestS: [0.21, 0.26, 0.12, -0.17], legLen: 0.18, headR: 0.27, headY: 0.4,
    beakFn(head, hr) {
      const z = -hr * 0.9;
      // 三角大嘴：藍灰底 + 橙色前半 + 黃色坑紋
      const pts = [[0, 0.15], [0.07, 0.14], [0.18, 0.05], [0.24, -0.04], [0.2, -0.09], [0.07, -0.13], [0, -0.12]];
      taperSlab(head, pts, 0.14, 0x4f6478, { key: 'pf2-beak-base', y: -0.05, z, taper: 0.45 });
      taperSlab(head, pts.map(([x, y]) => [x * 0.62 + 0.1, y * 0.86]), 0.115, 0xff6a13, { key: 'pf2-beak-tip', y: -0.05, z: z - 0.02, taper: 0.45 });
      for (const s of [-1, 1]) box(head, 0.012, 0.14, 0.05, 0xffd23a, s * 0.06, -0.06, z - 0.07, 0.4).rotation.y = s * 0.4;
      ball(head, 0.035, 0.018, 0.026, 0xffd23a, 0, -0.155, z + 0.03);
    },
    more({ torso, head, hr }) {
      // 灰白面（黑色頭冠留喺頭頂，下面黑頸圈 = 身嘅黑色）
      ball(head, hr * 0.9, hr * 0.7, hr * 0.6, 0xeeeeea, 0, -0.05, -hr * 0.38);
      for (const s of [-1, 1]) box(head, 0.09, 0.018, 0.018, 0x3a3a3e, s * hr * 0.62, 0.0, -hr * 0.72, 0.3).rotation.set(0, s * -0.7, s * -0.2); // 眼後面細紋
    },
  });
}

// 帝企鵝（Issue #39 第 2 版：小朋友話「SOO UGLY」→ 唔再高高瘦瘦）：矮矮肥肥嘅公仔企鵝、大頭大眼；
// 黑頭黑背、白肚、耳仔位鮮黃橙色一路淡落去心口變淡黃、幼長黑嘴（下嘴有一條橙粉紅）、短翼、黑腳橙腳趾
function penguin() {
  const blk = 0x1b1d24;
  const back = 0x262c3a;
  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  const feet = [-1, 1].map((s, i) => {
    const f = nm(pivot(root, s * 0.2, 0.05, -0.08), 'leg' + SIDE[i]);
    ball(f, 0.13, 0.05, 0.17, 0x23242b, 0, 0, -0.06);
    for (const tx of [-1, 0, 1]) ball(f, 0.04, 0.03, 0.06, 0xf0883a, tx * 0.075, -0.005, -0.2); // 橙腳趾
    return f;
  });
  const torso = nm(pivot(root, 0, 0.08, 0), 'torso');
  ball(torso, 0.58, 0.66, 0.52, back, 0, 0.62, 0.02); // 圓碌碌嘅身
  ball(torso, 0.5, 0.56, 0.36, 0xfbfbf6, 0, 0.55, -0.18); // 白肚
  ball(torso, 0.42, 0.24, 0.07, 0xfff1c4, 0, 0.98, -0.35); // 心口淡黃
  ball(torso, 0.3, 0.12, 0.08, 0xffe08a, 0, 1.1, -0.3); // 近頸位黃啲（漸變）
  const tail = nm(pivot(torso, 0, 0.12, 0.48), 'tail0');
  cone(tail, 0.12, 0.2, back, 0, 0, 0.05).rotation.x = PI / 2 + 0.6;
  // 大頭
  const head = nm(pivot(torso, 0, 1.38, -0.02), 'head');
  ball(head, 0.46, 0.43, 0.43, blk, 0, 0, 0);
  for (const s of [-1, 1]) {
    ball(head, 0.1, 0.17, 0.13, 0xffa21a, s * 0.4, -0.08, 0.04).rotation.z = s * 0.3; // 鮮黃橙耳仔位
    ball(head, 0.09, 0.16, 0.1, 0xffcf4a, s * 0.32, -0.3, -0.12).rotation.z = s * 0.45; // 淡落去心口
  }
  const eyes = [-1, 1].map((s, i) => nm(eye(head, s * 0.17, 0.06, -0.37, 0.105, { iris: 0x3a2618, turn: 0.35 }), 'eye' + SIDE[i]));
  for (const s of [-1, 1]) blush(head, s * 0.28, -0.1, -0.31, 0.06, s * -0.7);
  // 幼長黑嘴，微微向下彎；下嘴兩邊一條橙粉紅
  taperSlab(head, [[0, 0.045], [0.14, 0.03], [0.3, -0.035], [0.15, -0.02], [0, -0.035]], 0.09, blk, { key: 'pg2-beak-up', y: -0.1, z: -0.36 });
  taperSlab(head, [[0.02, -0.025], [0.2, -0.04], [0.1, -0.062], [0.02, -0.06]], 0.1, 0xf47c5c, { key: 'pg2-beak-lo', y: -0.1, z: -0.36, bevel: 0.012 });
  // 短翼
  const wings = [-1, 1].map((s, i) => {
    const w = nm(pivot(torso, s * 0.5, 0.98, 0.02), 'wing' + SIDE[i]);
    w.rotation.z = s * 0.18;
    const m = pivot(w);
    m.scale.x = s;
    slab(m, [[0, 0.02], [0.08, 0.02], [0.12, -0.2], [0.09, -0.42], [0.03, -0.45], [-0.02, -0.2]], 0.07, blk, { key: 'pg2-wing', bevel: 0.03, z: 0, plane: 'side' });
    return { w, s };
  });
  g.userData.animate = (t, moving, state) => {
    const jk = jumpOf(state);
    const sp = 7;
    torso.rotation.z = Math.sin(t * sp) * 0.12 * moving; // 搖下搖下咁行
    torso.rotation.x = Math.sin(t * 1.6) * 0.03;
    feet.forEach((f, i) => {
      f.rotation.x = Math.sin(t * sp + i * PI) * 0.4 * moving + jk * 0.4;
      f.position.y = 0.05 + Math.max(0, Math.sin(t * sp + i * PI)) * 0.06 * moving;
    });
    wings.forEach(({ w, s }) => (w.rotation.z = s * (0.18 + jk * 0.9 + Math.max(0, Math.sin(t * 1.3)) ** 6 * 0.6 + Math.sin(t * sp) * 0.1 * moving)));
    head.rotation.y = Math.sin(t * 0.8) * 0.4 * (1 - moving);
    head.rotation.x = Math.sin(t * 1.1) * 0.06;
    tail.rotation.y = Math.sin(t * sp) * 0.2 * moving;
    root.position.y = Math.abs(Math.sin(t * sp)) * 0.03 * moving;
    const b = blinkAt(t, 1.9);
    eyes.forEach((e) => (e.scale.y = b));
  };
  g.scale.setScalar(1.1);
  g.userData.height = 1.9;
  g.userData.move = 'walk';
  return bake(g);
}

// 鰭腳類（海豹、海象）：圓身分前後兩截（識似毛蟲咁弓起嚟行）、前鰭、後鰭
function pinniped({ skin, belly, len, w, h, headR, more, height }) {
  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  const fy = h * 0.5;
  ball(root, w * 0.5, h * 0.5, len * 0.32, skin, 0, fy, -len * 0.12); // 前身
  ball(root, w * 0.44, h * 0.18, len * 0.3, belly, 0, fy - h * 0.34, -len * 0.12);
  const back = nm(pivot(root, 0, fy, len * 0.1), 'hips');
  ball(back, w * 0.42, h * 0.42, len * 0.3, skin, 0, -h * 0.06, len * 0.16);
  ball(back, w * 0.36, h * 0.16, len * 0.26, belly, 0, -h * 0.34, len * 0.14);
  const tail = nm(pivot(back, 0, -h * 0.3, len * 0.44), 'tail0');
  const neck = nm(pivot(root, 0, fy + h * 0.32, -len * 0.38), 'neck');
  const head = nm(pivot(neck), 'head');
  const flippers = [-1, 1].map((s, i) => {
    const f = nm(pivot(root, s * w * 0.42, h * 0.16, -len * 0.22), 'flipper' + SIDE[i]);
    f.rotation.y = s * -0.3;
    const m = pivot(f);
    m.scale.x = s;
    return { f, m, s };
  });
  const p = { g, root, back, tail, neck, head, flippers, eyes: [], len, w, h };
  more(p);
  g.userData.animate = (t, moving, state) => {
    const jk = jumpOf(state);
    const sp = 3 + moving * 4;
    back.rotation.x = Math.sin(t * sp) * 0.12 * (0.3 + moving);
    root.position.y = Math.max(0, Math.sin(t * sp + 0.6)) * 0.07 * moving + jk * 0.1;
    tail.rotation.x = Math.sin(t * sp - 1) * 0.3;
    tail.rotation.y = Math.sin(t * 1.4) * 0.15 * (1 - moving);
    neck.rotation.x = Math.sin(t * sp + 1) * 0.07 - 0.05;
    neck.rotation.y = Math.sin(t * 0.6) * 0.3 * (1 - moving);
    flippers.forEach(({ f, s }) => {
      f.rotation.x = Math.sin(t * sp) * 0.4 * moving;
      f.rotation.z = s * (Math.sin(t * 1.2) * 0.06 + jk * 0.5);
    });
    const b = blinkAt(t, len);
    p.eyes.forEach((e) => (e.scale.y = b));
  };
  g.userData.height = height;
  g.userData.move = 'walk';
  return bake(g);
}

// 環斑海豹：灰色、背深色有淺色圈圈花紋、淺色肚、圓頭大黑眼、鬚、細鰭有爪
function ringedSeal() {
  const skin = 0x6f7680;
  const ring = 0xc9ced4;
  return pinniped({
    skin, belly: 0xdcdcd6, len: 1.9, w: 0.95, h: 0.78, height: 1.05,
    more({ root, back, tail, head, flippers, len, w, h, eyes }) {
      const rand = seeded(21);
      const ringGeo = cached('rs-ring', () => new THREE.TorusGeometry(0.07, 0.016, 5, 12));
      const put = (parent, x, y, z, rx, rz) => {
        const m = addMesh(parent, ringGeo, ring, x, y, z);
        m.rotation.set(rx, 0, rz);
      };
      for (let i = 0; i < 9; i++) { // 前身背上圈圈
        const a = (rand() - 0.5) * 2.2;
        const zz = -len * 0.12 + (rand() - 0.5) * len * 0.4;
        put(root, Math.sin(a) * w * 0.49, h * 0.5 + Math.cos(a) * h * 0.48, zz, PI / 2 - Math.cos(a) * 0.1, -a);
      }
      for (let i = 0; i < 8; i++) {
        const a = (rand() - 0.5) * 2.2;
        const zz = len * 0.16 + (rand() - 0.5) * len * 0.36;
        put(back, Math.sin(a) * w * 0.41, -h * 0.06 + Math.cos(a) * h * 0.41, zz, PI / 2, -a);
      }
      // 頭
      ball(head, 0.36, 0.33, 0.36, skin, 0, 0, -0.1);
      ball(head, 0.22, 0.16, 0.16, 0x9aa1a8, 0, -0.1, -0.38); // 口鼻
      for (const s of [-1, 1]) ball(head, 0.05, 0.035, 0.03, 0x24272b, s * 0.05, -0.04, -0.53); // 鼻窿
      mouth(head, 0, -0.16, -0.52, 0.035);
      whiskers(head, 0.12, -0.1, -0.48, 0.2, 0xe9e6dd);
      eyes.push(...[-1, 1].map((s, i) => nm(eye(head, s * 0.17, 0.08, -0.4, 0.1, { iris: 0x14100e, turn: 0.4 }), 'eye' + SIDE[i])));
      for (const s of [-1, 1]) blush(head, s * 0.25, -0.08, -0.36, 0.055, s * -0.7);
      for (const { m } of flippers) {
        slab(m, [[0, 0.06], [0.2, 0.05], [0.34, -0.06], [0.3, -0.14], [0.1, -0.12], [0, -0.07]], 0.06, 0x5a616a, { plane: 'flat', key: 'rs-ff', bevel: 0.025 });
        for (let k = 0; k < 3; k++) cone(m, 0.018, 0.06, 0x2b2b2b, 0.32 - k * 0.03, 0.02, -0.06 + k * 0.035).rotation.z = -PI / 2;
      }
      for (const s of [-1, 1]) slab(tail, [[0, 0.07], [0.15, 0.05], [0.3, -0.22], [0.2, -0.3], [0.06, -0.26], [-0.04, -0.12]], 0.05, 0x5a616a, { plane: 'flat', key: 'rs-rear', bevel: 0.02, x: s * 0.08 }).scale.x = s;
    },
  });
}

// 海象：胖嘟嘟粉啡色、皺皺頸、兩嚿大鬚墊 + 硬鬚、兩條長白象牙、粗前鰭、後鰭
function walrus() {
  const skin = 0xb57d5f;
  const pink = 0xd5a184;
  const dark = 0x8a5a43;
  return pinniped({
    skin, belly: pink, len: 3.0, w: 1.7, h: 1.5, height: 1.85,
    more({ root, back, tail, neck, head, flippers, eyes, len, h }) {
      for (let i = 0; i < 3; i++) ball(root, 0.66 - i * 0.04, 0.05, 0.22, dark, 0, h * 0.9 - i * 0.16, -len * 0.33 + i * 0.06).rotation.x = 0.9; // 頸皺摺
      ball(head, 0.5, 0.44, 0.46, skin, 0, 0, -0.1);
      for (const s of [-1, 1]) ball(head, 0.24, 0.22, 0.2, pink, s * 0.16, -0.18, -0.44); // 鬚墊
      ball(head, 0.14, 0.09, 0.09, dark, 0, -0.01, -0.52); // 鼻
      for (const s of [-1, 1]) ball(head, 0.035, 0.025, 0.02, 0x4e2f22, s * 0.05, 0.0, -0.6);
      for (let i = 0; i < 16; i++) {
        const s = i < 8 ? -1 : 1;
        const k = i % 8;
        box(head, 0.022, 0.022, 0.1, 0xf5e6c8, s * (0.07 + (k % 4) * 0.065), -0.13 - Math.floor(k / 4) * 0.1, -0.61 + (k % 4) * 0.025, 0.3).rotation.y = s * -0.3; // 硬鬚
      }
      eyes.push(...[-1, 1].map((s, i) => nm(eye(head, s * 0.23, 0.15, -0.48, 0.09, { iris: 0x2b1a12, turn: 0.45 }), 'eye' + SIDE[i])));
      for (const s of [-1, 1]) blush(head, s * 0.36, 0.0, -0.4, 0.06, s * -0.8);
      mouth(head, 0, -0.38, -0.5, 0.04, 0x5d3a2b);
      const tusk = cached('wal-tusk', () => new THREE.CylinderGeometry(0.078, 0.03, 0.85, 10));
      for (const s of [-1, 1]) {
        const t = nm(pivot(head, s * 0.13, -0.34, -0.5), 'tusk');
        t.rotation.set(-0.15, 0, s * 0.05);
        addMesh(t, tusk, material(0xfffbea, { roughness: 0.35 }), 0, -0.42, 0);
      }
      for (const { m } of flippers) {
        slab(m, [[0, 0.14], [0.3, 0.14], [0.62, 0.06], [0.7, -0.12], [0.5, -0.2], [0.2, -0.16], [0, -0.12]], 0.1, dark, { plane: 'flat', key: 'wal-front', bevel: 0.04 });
        for (let k = 0; k < 4; k++) ball(m, 0.04, 0.03, 0.05, 0x5d3e30, 0.6 - k * 0.02, 0.05, 0.08 - k * 0.07);
      }
      for (const s of [-1, 1]) slab(tail, [[0, 0.1], [0.22, 0.04], [0.4, -0.3], [0.3, -0.42], [0.08, -0.36], [-0.05, -0.15]], 0.07, dark, { plane: 'flat', key: 'wal-rear', bevel: 0.03, x: s * 0.14 }).scale.x = s;
      neck.position.y -= 0.1;
    },
  });
}

// 螺旋長牙（一角鯨）：圓錐 + 螺旋坑紋（一舊 geometry）
function spiralTusk(len, r) {
  return cached(`tusk|${len}|${r}`, () => {
    const g = new THREE.ConeGeometry(r, len, 16, 40, true);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + 0.16 * Math.sin(a * 2 + (y / len) * 40);
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
    return g;
  });
}

// 一角鯨：灰白身有深色斑點、背上冇鰭（一條細脊）、細圓頭、長長螺旋牙、尾鰭中間有凹位
function narwhal() {
  const skin = 0x7d8790;
  const len = 3.6;
  const w = 1.15;
  return sleek({
    skin, belly: 0xe9ecee, len, w, h: 1.0, n: 2.3, belt: -0.05,
    prof: (u) => [noseIn(u, 0.22) * tailOut(u, 0.5, 0.12), noseIn(u, 0.24) * tailOut(u, 0.45, 0.16), -0.05 * (1 - smooth01(0, 0.3, u))],
    extras({ head, dot, fin, tail }) {
      const rand = seeded(17);
      sleekCuteEyes(dot, 0.16, -0.05, 0.12, len, w / 2);
      sleekBlush(dot, 0.12, -0.42, 0.08);
      for (const side of [0, 1]) for (let k = 0; k < 9; k++) {
        const a = -0.62 + k * 0.035 + (k > 6 ? (k - 6) * 0.05 : 0);
        dot(0.03 + k * 0.011, side ? PI - a : a, 0.03, 0.02, 0.045, 0x3a4048, 0.004);
      }
      for (let i = 0; i < 46; i++) { // 深色斑點（背脊多啲）
        const sz = 0.05 + rand() * 0.07;
        dot(0.2 + rand() * 0.7, PI / 2 + (rand() - 0.5) * 2.6, sz, 0.008, sz * 1.4, 0x4a525b, -0.002);
      }
      for (let i = 0; i < 10; i++) dot(0.5 + i * 0.035, PI / 2, 0.05, 0.03, 0.06, 0x6a737c, 0.0); // 背脊細脊
      const t = nm(pivot(head, -0.06, 0.06, 0.02), 'tusk');
      t.rotation.x = -PI / 2 + 0.06;
      addMesh(t, spiralTusk(2.0, 0.065), material(0xf3ead2, { roughness: 0.35 }), 0, 1.0, 0);
      slab(tail, [[0, 0.08], [0.25, 0.02], [0.52, -0.16], [0.58, -0.34], [0.36, -0.3], [0.14, -0.2], [0, -0.14], [-0.14, -0.2], [-0.36, -0.3], [-0.58, -0.34], [-0.52, -0.16], [-0.25, 0.02]], 0.06, skin, { plane: 'flat', key: 'nw3-fluke', bevel: 0.03 });
      return fin(0.27, -0.5, [[0, 0.08], [0.22, 0.05], [0.36, -0.08], [0.26, -0.13], [0, -0.08]], { plane: 'flat', key: 'nw3-pec', mirror: true, rot: [0, -0.3, -0.5], depth: 0.05, color: 0x5d666f });
    },
  });
}

// 白鯨：全身雪白、大圓額頭（melon）、短嘴、笑笑口、冇背鰭（一條脊）、頸識轉（有皺摺）
function beluga() {
  const skin = 0xf3f5f4;
  const len = 3.4;
  const w = 1.25;
  const h = 1.05;
  return sleek({
    skin, belly: 0xe2e8ea, len, w, h, n: 2.2, belt: -0.3,
    prof: (u) => [noseIn(u, 0.14) * (0.75 + 0.25 * smooth01(0.1, 0.3, u)) * tailOut(u, 0.48, 0.12), noseIn(u, 0.12) * (0.9 + 0.1 * smooth01(0.12, 0.3, u)) * tailOut(u, 0.44, 0.16), -0.1 * (1 - smooth01(0, 0.25, u))],
    extras({ head, dot, fin, tail }) {
      ball(head, 0.44, 0.4, 0.38, skin, 0, 0.1, 0.36); // 大額頭（melon）
      ball(head, 0.2, 0.12, 0.16, 0xe8eceb, 0, -0.2, 0.08); // 短嘴
      sleekCuteEyes(dot, 0.17, -0.02, 0.12, len, w / 2, 0x2a3440);
      sleekBlush(dot, 0.13, -0.4, 0.09);
      for (const side of [0, 1]) for (let k = 0; k < 11; k++) {
        const a = -0.95 + k * 0.05 + (k > 7 ? (k - 7) * 0.07 : 0);
        dot(0.03 + k * 0.009, side ? PI - a : a, 0.03, 0.02, 0.045, 0x9aa6ae, 0.004);
      }
      for (let i = 0; i < 3; i++) for (let k = -5; k <= 5; k++) dot(0.24 + i * 0.025, PI / 2 + k * 0.22, 0.05, 0.008, 0.012, 0xd6dde0, 0.0); // 頸皺摺
      for (let i = 0; i < 12; i++) dot(0.48 + i * 0.03, PI / 2, 0.06, 0.03, 0.05, 0xe4e9ea, 0.0); // 背脊
      dot(0.13, PI / 2, 0.05, 0.02, 0.03, 0x9aa6ae, 0.01); // 噴氣孔
      slab(tail, [[0, 0.08], [0.24, 0.02], [0.48, -0.16], [0.5, -0.3], [0.3, -0.27], [0.1, -0.18], [0, -0.13], [-0.1, -0.18], [-0.3, -0.27], [-0.5, -0.3], [-0.48, -0.16], [-0.24, 0.02]], 0.06, skin, { plane: 'flat', key: 'bl3-fluke', bevel: 0.03 });
      return fin(0.28, -0.55, [[0, 0.1], [0.24, 0.07], [0.4, -0.06], [0.32, -0.16], [0, -0.1]], { plane: 'flat', key: 'bl3-pec', mirror: true, rot: [0, -0.3, -0.5], depth: 0.06 });
    },
  });
}

// ================= 🌴 熱帶雨林 =================

// 花紋帶：貼住圓角方塊（a = 半闊、b = 半高、R = 圓角）嘅橫切面，由角度 th0 去 th1（0 = 右邊、90° = 背脊），
// 兩頭收尖（似真老虎紋）；回傳一舊 mesh（喺 parent 嘅 xy 平面，沿 z 有 width 咁闊）
function stripeArc(parent, a, b, R, th0, th1, width, color, { x = 0, y = 0, z = 0, lift = 0.012, n = 18, taper = 0.85 } = {}) {
  const pos = [];
  const idx = [];
  const ia = Math.max(0, a - R);
  const ib = Math.max(0, b - R);
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const th = th0 + (th1 - th0) * f;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const px = Math.sign(c) * ia + c * (R + lift);
    const py = Math.sign(s) * ib + s * (R + lift);
    const hw = (width / 2) * (1 - taper * Math.abs(2 * f - 1) ** 3);
    const t = 0.012;
    pos.push(px + c * t, py + s * t, -hw, px + c * t, py + s * t, hw, px - c * 0.01, py - s * 0.01, -hw, px - c * 0.01, py - s * 0.01, hw);
    if (i) {
      const k = (i - 1) * 4;
      const q = i * 4;
      idx.push(k, q, k + 1, q, q + 1, k + 1); // 外面
      idx.push(k + 2, k, q + 2, k, q, q + 2); // 前邊
      idx.push(k + 1, q + 1, k + 3, q + 1, q + 3, k + 3); // 後邊
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return addMesh(parent, geo, color, x, y, z);
}
const DEG = PI / 180;
// 方塊身嘅花紋帶（B = quad 個身）
function bodyStripe(p, u, th0, th1, width, color, slant = 0) {
  const B = p.B;
  const R = Math.min(B.w, B.h, B.d) * 0.45;
  const m = stripeArc(p.root, B.w / 2, B.h / 2, R, th0 * DEG, th1 * DEG, width, color, { y: B.y, z: B.z + u * B.d });
  m.rotation.y = slant;
  return m;
}
// 大髀上面嘅橫紋（leg() 嘅大髀：tw × len*0.55 × tw*1.04，圓角 0.42）
function legStripes(l, w, len, color, n, thick = 1.15) {
  const tw = w * thick;
  for (let i = 0; i < n; i++) {
    const m = stripeArc(l.hip, tw / 2, (tw * 1.04) / 2, tw * 0.42, (i % 2 ? 200 : 20) * DEG, (i % 2 ? 340 : 160) * DEG, 0.05, color, { y: -len * 0.12 - i * len * 0.11, taper: 0.7, n: 10 });
    m.rotation.x = PI / 2;
  }
}

// 大貓：豹／虎／雪豹／南美山貓共用身形
function bigCat3({ key, fur, belly, iris, size = 1, tail: tl, earBack = null, pad, nose, legC, height = 1.62, more }) {
  const g = quad({
    fur, legH: 0.62, legW: 0.24, legPos: [0.22, -0.5, 0.5], legOpts: { foot: legC ?? fur, toes: pad ?? 0xfaf6ee }, legColor: legC ?? fur,
    body: { w: 0.7, h: 0.64, d: 1.4, y: 0.92 }, belly,
    neck: [1.12, -0.66], headAt: [0.14, -0.18], walkSpeed: 8, amp: 0.5, height, blink: size * 2.3, tailSpeed: 2.6, tailAmp: 0.1,
    more(p) {
      box(p.neck, 0.6, 0.56, 0.5, fur, 0, -0.1, 0.12, 0.45);
      catHead(p, { w: 0.84, h: 0.7, d: 0.64, fur, iris, earBack, pad, nose, key });
      longTail(p, 1.02, 0.66, tl.n, tl.seg, tl.r0, tl.r1, tl.colors, tl.bend ?? -0.2, tl.first ?? 1.2);
      more?.(p);
    },
  });
  g.scale.setScalar(size);
  return g;
}

// 遠東豹：淺金黃厚毛、大大粒疏落梅花斑（中間深啲）、長厚尾、黃綠眼
function amurLeopard() {
  const fur = 0xecbf7a;
  const dark = 0x2b1d14;
  const mid = 0xc98f4a;
  return bigCat3({
    key: 'amur', fur, belly: 0xfff4e2, iris: 0x9bbf3a,
    tail: { n: 7, seg: 0.2, r0: 0.11, r1: 0.1, colors: (i) => (i === 6 ? dark : fur) },
    more(p) {
      const rand = seeded(31);
      for (const side of [-1, 1]) for (let i = 0; i < 9; i++) rosette(p.root, p.B, side, -0.36 + (i % 5) * 0.18 + (rand() - 0.5) * 0.04, i < 5 ? 0.12 : -0.14, 0.085, dark, mid);
      for (let i = 0; i < 6; i++) rosette(p.root, p.B, 0, -0.3 + (i % 3) * 0.28, i < 3 ? -0.18 : 0.18, 0.08, dark, mid);
      for (let i = 0; i < 9; i++) ball(p.head, 0.03, 0.03, 0.02, dark, (rand() - 0.5) * 0.4, 0.22 + rand() * 0.1, -0.5 + rand() * 0.06); // 額頭細點
      for (const l of p.legs) for (const s of [-1, 1]) ball(l.hip, 0.015, 0.035, 0.035, dark, s * 0.14, -0.2 - (s + 1) * 0.04, 0.02);
      p.tail.forEach((t, i) => i < 6 && i % 2 === 0 && ball(t, 0.105, 0.04, 0.05, dark, 0, 0.08, 0.1));
    },
  });
}

// 蘇門答臘虎：深橙色、密密黑間紋、白肚、白眉白面頰、大大面頰毛（鬣毛）、黑耳背有白點、有環紋嘅尾
function sumatranTiger() {
  const fur = 0xe2702a;
  const blk = 0x1c1410;
  const W = 0xfbf6ee;
  return bigCat3({
    key: 'tiger', fur, belly: W, iris: 0xf2b11a, earBack: blk, size: 1.1,
    tail: { n: 7, seg: 0.2, r0: 0.1, r1: 0.085, colors: (i) => (i === 6 ? blk : i % 2 ? blk : fur) },
    more(p) {
      // 身上間紋：兩邊斜斜、背脊連埋
      for (let i = 0; i < 8; i++) {
        const u = -0.4 + i * 0.11;
        if (i % 2) bodyStripe(p, u, -35, 215, 0.05 + (i % 3) * 0.01, blk, (i % 4) * 0.04 - 0.06);
        else {
          bodyStripe(p, u, -40, 55, 0.055, blk, 0.12);
          bodyStripe(p, u + 0.02, 125, 220, 0.055, blk, -0.12);
        }
      }
      for (const l of p.legs) legStripes(l, 0.24, 0.62, blk, 3);
      const H = p.H;
      for (let i = 0; i < 3; i++) box(p.head, 0.035, 0.12 - i * 0.02, 0.03, blk, (i - 1) * 0.1, 0.25 - Math.abs(i - 1) * 0.03, H.fz(0, 0.25) - 0.005, 0.4); // 額頭紋
      for (const s of [-1, 1]) {
        ball(p.head, 0.09, 0.05, 0.03, W, s * 0.2, 0.2, H.fz(0.2, 0.2) + 0.005); // 白眉
        const r = ball(p.head, 0.14, 0.2, 0.14, W, s * 0.4, -0.15, H.z + 0.04); // 面頰毛
        r.rotation.z = s * -0.4;
        for (let k = 0; k < 2; k++) box(p.head, 0.1, 0.025, 0.02, blk, s * 0.43, -0.03 - k * 0.09, H.z - 0.1 + k * 0.02, 0.4).rotation.set(0, s * -0.5, s * 0.3);
        ball(p.ears[(s + 1) / 2], 0.05, 0.05, 0.02, W, 0, 0.1, 0.035); // 耳背白點
      }
    },
  });
}

// 猩猩／大猩猩共用：長手（前腳）、短腳、身向前傾、大頭、淺色面
// soft：圓啲嘅身／胸（唔使方方正正）；eyeK 眼大細；faceK／muzzleK 面同口鼻大細（Issue #39：蘇門答臘猩猩要可愛啲）
function ape3({ fur, furLight, face, faceLight, armH, armW, legH, body, headS, height, more, size = 1, look = 0.35, soft = false, eyeK = 0.1, faceK = 1, muzzleK = 1, brow = true }) {
  const g = quad({
    fur, legH: armH, legW: armW, legHB: legH, legWB: armW * 0.95, legPos: [body.w * 0.5, -body.d * 0.32, body.d * 0.32],
    legOpts: (i) => (i < 2 ? { foot: face, thick: 1.2 } : { foot: face, thick: 1.25 }),
    body: { w: body.w, h: body.h, d: body.d, y: body.y, color: fur, round: soft ? 0.5 : 0.45 }, belly: soft ? null : furLight,
    neck: [body.y + body.h * 0.62, -body.d * 0.42], headAt: [0.06, -0.12], walkSpeed: 5.5, amp: 0.4, height, look, blink: 0.9,
    more(p) {
      const chest = pivot(p.root, 0, body.y + body.h * 0.25, -body.d * 0.22);
      chest.rotation.x = -0.45;
      if (soft) {
        ball(chest, body.w * 0.58, body.h * 0.56, body.d * 0.4, fur, 0, 0, 0); // 圓胸膛
        ball(chest, body.w * 0.36, body.h * 0.4, 0.08, furLight, 0, -0.04, -body.d * 0.36);
      } else {
        box(chest, body.w * 1.08, body.h * 0.95, body.d * 0.62, fur, 0, 0, 0, 0.45); // 胸膛（向上）
        box(chest, body.w * 0.7, body.h * 0.6, 0.1, furLight, 0, -0.05, -body.d * 0.3, 0.45);
      }
      const hs = headS;
      const H = headBox(p.head, hs.w, hs.h, hs.d, fur);
      p.H = H;
      const fz = H.fz(0, -0.05);
      ball(p.head, hs.w * 0.36 * faceK, hs.h * 0.36 * faceK, hs.d * 0.18, face, 0, -hs.h * 0.02, fz + 0.04); // 面
      ball(p.head, hs.w * 0.26 * muzzleK, hs.h * 0.2 * muzzleK, hs.d * 0.2, faceLight, 0, -hs.h * 0.22, fz - 0.02); // 口
      for (const s of [-1, 1]) ball(p.head, 0.03, 0.025, 0.02, INK, s * 0.04, -hs.h * 0.12, fz - 0.08); // 鼻窿
      mouth(p.head, 0, -hs.h * 0.29, fz - 0.09, hs.w * 0.05);
      if (brow) box(p.head, hs.w * 0.56, hs.h * 0.08, 0.08, face, 0, hs.h * 0.13, fz + 0.01, 0.45); // 眉骨
      p.eyes = [-1, 1].map((s, i) => nm(eye(p.head, s * hs.w * (0.05 + eyeK), hs.h * 0.03, fz - 0.03, hs.w * eyeK, { iris: 0x3a2214, turn: 0.15 }), 'eye' + SIDE[i]));
      blush2(p.head, H, hs.w * 0.3, -hs.h * 0.12, hs.w * 0.07);
      for (const s of [-1, 1]) p.ears.push(earRound(p.head, s * hs.w * 0.5, 0, H.z + 0.05, hs.w * 0.09, face, null, 'ear' + SIDE[(s + 1) / 2]));
      more?.(p, H);
      p.anim = (t, moving) => {
        chest.rotation.x = -0.45 + Math.sin(t * 1.8) * 0.02;
      };
    },
  });
  g.scale.setScalar(size);
  return g;
}
// 手臂上長長嘅毛（猩猩）
function armHair(p, color, len) {
  for (const l of p.legs.slice(0, 2)) for (let k = 0; k < 3; k++) {
    const h = box(l.hip, 0.07, len, 0.14, color, (k - 1) * 0.08, -len * 0.55 - 0.05, 0.08, 0.45);
    h.rotation.x = 0.25;
  }
}

// 蘇門答臘猩猩（Issue #39 第 2 版：小朋友話「SO UGLY」→ 唔要大嚿鬍鬚、唔要方方正正）：淺肉桂橙色、一撮撮軟軟長毛
// （膊頭、手臂、頭頂）、淺色面大眼、細細個口鼻、長手；冇面頰墊（面頰墊淨係婆羅洲猩猩有）
function sumatranOrangutan() {
  const fur = 0xdc8a48;
  const hair = 0xeca162;
  return ape3({
    fur, furLight: 0xf0b27a, face: 0xe2b896, faceLight: 0xf1d2b8, armH: 1.36, armW: 0.24, legH: 0.68,
    body: { w: 0.84, h: 0.86, d: 0.9, y: 1.0 }, headS: { w: 0.72, h: 0.7, d: 0.6 }, height: 2.4,
    soft: true, eyeK: 0.12, faceK: 0.92, muzzleK: 0.78, brow: false,
    more(p, H) {
      // 手臂長毛：每隻手兩撮，向後飄
      for (const l of p.legs.slice(0, 2)) for (let k = 0; k < 2; k++) {
        const h = ball(l.hip, 0.1, 0.3, 0.12, hair, 0, -0.32 - k * 0.38, 0.1);
        h.rotation.x = 0.3;
      }
      // 膊頭兩邊長毛垂落嚟
      for (const s of [-1, 1]) ball(p.root, 0.16, 0.34, 0.24, hair, s * 0.4, 1.12, -0.18).rotation.z = s * 0.3;
      // 頭頂一撮軟毛 + 兩邊面毛
      ball(p.head, 0.16, 0.1, 0.16, hair, 0, 0.36, -0.12).rotation.x = -0.3;
      for (const s of [-1, 1]) ball(p.head, 0.09, 0.18, 0.12, hair, s * 0.36, -0.16, -0.12).rotation.z = s * 0.25;
      // 細細撮淺色下巴毛（唔係大嚿鬍鬚）
      ball(p.head, 0.08, 0.07, 0.06, 0xf3c08e, 0, -0.36, H.fz(0, -0.3) + 0.02);
    },
  });
}
// 婆羅洲猩猩：深紅啡色、大大塊面頰墊（成熟雄性）、喉囊
function borneanOrangutan() {
  const fur = 0x9a4318;
  return ape3({
    fur, furLight: 0xb75a26, face: 0x6a4a3c, faceLight: 0x8a6a58, armH: 1.32, armW: 0.27, legH: 0.7,
    body: { w: 0.92, h: 0.92, d: 0.95, y: 1.02 }, headS: { w: 0.74, h: 0.72, d: 0.6 }, height: 2.45,
    more(p, H) {
      armHair(p, 0xa84d1f, 0.6);
      const fz = H.fz(0, 0);
      ball(p.head, 0.46, 0.33, 0.05, 0x5c4034, 0, -0.03, fz + 0.035); // 大面頰墊（成塊面外面一圈）
      ball(p.head, 0.2, 0.16, 0.14, 0x7a5242, 0, -0.42, fz + 0.12); // 喉囊
    },
  });
}
// 山地大猩猩：黑色長厚毛、銀背、頭頂高（矢狀脊）、黑面大鼻窿、好大隻
function mountainGorilla() {
  const fur = 0x26262a;
  return ape3({
    fur, furLight: 0x3a3a3e, face: 0x2e2a2a, faceLight: 0x45403e, armH: 1.45, armW: 0.34, legH: 0.72,
    body: { w: 1.15, h: 1.05, d: 1.05, y: 1.08 }, headS: { w: 0.86, h: 0.86, d: 0.7 }, height: 2.75, size: 1.15,
    more(p, H) {
      ball(p.root, 0.56, 0.28, 0.5, 0xa9abb0, 0, 1.44, 0.14); // 銀背
      ball(p.head, 0.26, 0.24, 0.3, fur, 0, 0.4, -0.18); // 矢狀脊（頭頂高）
      const fz = H.fz(0, -0.1);
      ball(p.head, 0.15, 0.08, 0.06, 0x1a1818, 0, -0.08, fz - 0.06); // 大鼻
      for (const l of p.legs.slice(0, 2)) ball(l.hip, 0.2, 0.22, 0.2, fur, 0, -0.2, 0); // 粗手臂
    },
  });
}

// 犀牛（爪哇／蘇門答臘）：同黑犀牛一樣嘅公仔款；爪哇 = 一隻角 + 似盔甲嘅皮摺；蘇門答臘 = 兩隻角 + 紅啡色毛毛
function rhino3({ skin, dark, light, horns, hairy, folds, size, height }) {
  const horn = 0x9a8a72;
  const g = quad({
    fur: skin, legH: 0.92, legW: 0.46, legPos: [0.44, -0.66, 0.7], legOpts: { foot: dark, toes: 0xe2d6c6, hoof: true },
    body: { w: 1.5, h: 1.2, d: 2.2, y: 1.32 }, belly: light,
    neck: [1.5, -1.08], headAt: [0, -0.08], walkSpeed: 6.5, amp: 0.42, height, blink: 2.7, look: 0.25,
    more(p) {
      box(p.neck, 0.95, 0.9, 0.5, skin, 0, -0.02, 0.1, 0.45);
      const head = pivot(p.head);
      head.rotation.x = 0.2;
      head.scale.setScalar(1.12);
      box(head, 0.86, 0.8, 0.9, skin, 0, 0, -0.32, 0.45);
      box(head, 0.68, 0.6, 0.56, skin, 0, -0.12, -0.86, 0.45);
      if (horns === 1) cone(head, 0.15, 0.42, horn, 0, 0.42, -0.98).rotation.x = -0.25; // 爪哇：一隻細角
      else {
        cone(head, 0.15, 0.6, horn, 0, 0.48, -0.98).rotation.x = -0.28;
        cone(head, 0.1, 0.26, horn, 0, 0.42, -0.6).rotation.x = -0.1;
      }
      ball(head, 0.16, 0.05, 0.16, dark, 0, 0.2, -0.98);
      const lip = ball(head, 0.16, 0.12, 0.14, dark, 0, -0.33, -1.14); // 尖尖上唇
      lip.rotation.x = 0.3;
      cone(head, 0.06, 0.12, dark, 0, -0.42, -1.22).rotation.x = PI + 0.5;
      smile(head, 0.08, 0.014, 0, -0.38, -1.07);
      for (const s of [-1, 1]) {
        ball(head, 0.055, 0.075, 0.04, INK, s * 0.18, -0.06, -1.13);
        blush(head, s * 0.35, -0.2, -0.86, 0.08, s * -1.1);
        const ear = nm(pivot(head, s * 0.32, 0.4, -0.1), 'ear' + SIDE[(s + 1) / 2]);
        ear.rotation.z = s * -0.3;
        cyl(ear, 0.11, 0.07, 0.3, skin, 0, 0.15, 0);
        ball(ear, 0.07, 0.03, 0.07, 0xd9a3a0, 0, 0.3, -0.02);
        if (hairy) for (let k = 0; k < 4; k++) cone(ear, 0.03, 0.12, 0x4a2c1c, Math.cos(k * 1.6) * 0.06, 0.34, Math.sin(k * 1.6) * 0.06).rotation.z = Math.cos(k * 1.6) * 0.5; // 耳邊毛
        p.ears.push(ear);
      }
      p.eyes = [-1, 1].map((s, i) => nm(eye(head, s * 0.42, 0.06, -0.62, 0.085, { iris: 0x3a2618, turn: 0.75, lash: 0x2a2522 }), 'eye' + SIDE[i]));
      const B = p.B;
      const R = Math.min(B.w, B.h, B.d) * 0.45;
      if (folds) { // 盔甲皮摺：膊頭、屁股、頸各一條深色摺
        for (const [u, wd] of [[-0.25, 0.07], [0.28, 0.07]]) stripeArc(p.root, B.w / 2, B.h / 2, R, -50 * DEG, 230 * DEG, wd, dark, { y: B.y, z: B.z + u * B.d, taper: 0.3, lift: 0.02 });
        stripeArc(p.neck, 0.48, 0.45, 0.4, -40 * DEG, 220 * DEG, 0.06, dark, { y: -0.02, z: -0.1, taper: 0.3 });
        ball(p.root, 0.62, 0.28, 0.42, light, 0, 1.84, -0.6); // 膊頭「盔甲」
        ball(p.root, 0.6, 0.26, 0.38, light, 0, 1.84, 0.66);
        for (let i = 0; i < 18; i++) bodyDot(p.root, B, i % 2 ? 1 : -1, -0.38 + ((i * 11) % 13) * 0.06, ((i * 7) % 3 - 1) * 0.14, 0.035, 0.035, dark); // 鱗片紋
      } else ball(p.root, 0.6, 0.3, 0.6, skin, 0, 1.88, -0.55);
      if (hairy) {
        const rand = seeded(41);
        for (let i = 0; i < 22; i++) { // 毛毛
          const th = (rand() * 150 + 15) * DEG;
          const c = Math.cos(th);
          const s = Math.sin(th);
          const m = box(p.root, 0.03, 0.08, 0.03, 0x4a2c1c, Math.sign(c) * (B.w / 2 - R) + c * (R + 0.02), B.y + Math.sign(s) * (B.h / 2 - R) + s * (R + 0.02), (rand() - 0.5) * B.d * 0.7, 0.4);
          m.rotation.z = th - PI / 2 + 0.6;
        }
      }
      const tail = nm(pivot(p.root, 0, 1.66, 1.12), 'tail0');
      tail.rotation.x = -0.4;
      cyl(tail, 0.045, 0.035, 0.5, skin, 0, -0.25, 0);
      ball(tail, 0.06, 0.1, 0.06, 0x3e3a36, 0, -0.53, 0);
      p.tail = [tail];
    },
  });
  g.scale.setScalar(size);
  return g;
}

// 中南大羚（Saola，「亞洲獨角獸」）：朱古力色、兩隻又長又直嘅角向後、面上白色花紋、眼下大嗅腺、白襪、背脊黑線
function saola() {
  const fur = 0x5c3a24;
  const W = 0xf7f1e6;
  return quad({
    fur, legH: 1.02, legW: 0.19, legPos: [0.25, -0.5, 0.52], legOpts: { foot: 0x1d1410, hoof: true, socks: [[0.12, 0.26, W]] }, legColor: 0x4a2e1c,
    body: { w: 0.8, h: 0.78, d: 1.42, y: 1.34 }, belly: 0x7a5238,
    neck: [1.58, -0.66], headAt: [0.3, -0.22], walkSpeed: 7, amp: 0.42, height: 2.7, blink: 3.3,
    more(p) {
      ball(p.root, 0.06, 0.03, 0.42, 0x1e130c, 0, 1.725, 0); // 背脊黑線
      const nk = pivot(p.neck);
      nk.rotation.x = -0.6;
      box(nk, 0.4, 0.7, 0.42, fur, 0, 0.22, 0, 0.42);
      const H = headBox(p.head, 0.56, 0.54, 0.62, fur, { z: -0.12 });
      const fz = H.fz(0, -0.15);
      box(p.head, 0.38, 0.3, 0.3, 0x3e2618, 0, -0.15, fz - 0.07, 0.45); // 口鼻
      ball(p.head, 0.16, 0.08, 0.06, W, 0, -0.12, fz - 0.22); // 白鼻頭
      ball(p.head, 0.14, 0.05, 0.1, W, 0, -0.29, fz - 0.1); // 白下巴
      for (const s of [-1, 1]) ball(p.head, 0.03, 0.025, 0.02, INK, s * 0.05, -0.08, fz - 0.27);
      mouth(p.head, 0, -0.24, fz - 0.21, 0.03);
      p.eyes = eyes2(p.head, H, 0.19, 0.08, 0.075, { iris: 0x2b1a12, lash: 0x1a120c, turn: 0.35 });
      for (const s of [-1, 1]) {
        const st = box(p.head, 0.07, 0.03, 0.02, W, s * 0.18, 0.18, H.fz(0.18, 0.18) - 0.005, 0.4); // 白眉紋
        st.rotation.z = s * -0.2;
        box(p.head, 0.04, 0.24, 0.02, W, s * 0.1, -0.02, H.fz(0.1, 0) - 0.005, 0.4).rotation.z = s * 0.12; // 面中白紋
        ball(p.head, 0.07, 0.05, 0.04, 0x2a1810, s * 0.24, -0.06, H.fz(0.24, -0.06) - 0.01); // 嗅腺
        blush(p.head, s * 0.24, -0.15, H.fz(0.24, -0.15) - 0.01, 0.05, s * -0.6);
        p.ears.push(earPoint(p.head, s * 0.3, 0.16, H.z + 0.08, 0.16, 0.28, fur, 0xc79a80, 'ear' + SIDE[(s + 1) / 2], { tilt: 1.1, key: 'saola' }));
        // 長直角：向後斜，微微分開
        const hn = nm(pivot(p.head, s * 0.1, 0.26, H.z + 0.1), 'horn');
        hn.rotation.set(-0.72, 0, s * -0.05);
        cyl(hn, 0.025, 0.05, 0.78, 0x2a1d16, 0, 0.39, 0, 8);
        for (let k = 0; k < 3; k++) cyl(hn, 0.056, 0.056, 0.03, 0x3a2a20, 0, 0.08 + k * 0.08, 0, 8);
      }
      const t = nm(pivot(p.root, 0, 1.6, 0.74), 'tail0');
      t.rotation.x = 0.3;
      cyl(t, 0.05, 0.035, 0.36, fur, 0, -0.18, 0);
      ball(t, 0.06, 0.1, 0.06, 0x1e130c, 0, -0.38, 0);
      p.tail = [t];
    },
  });
}

// 穿山甲：一塊塊重疊嘅啡色鱗片（身同尾）、細細尖頭、淺色面、大爪、長尾
function pangolin() {
  const scale = 0x9a6a3e;
  const scale2 = 0x86582f;
  const skin = 0xd9b8a0;
  // 一塊鱗：圓角厚片（似指甲）
  const SC = [[-0.09, 0], [-0.08, 0.1], [0, 0.14], [0.08, 0.1], [0.09, 0]];
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  const plate = (parent, x, y, z, th, k, color, back = 0.5) => {
    // 直接放喺 parent 入面（唔使多個轉軸 → 同色嘅鱗可以焊埋一舊）
    const m = slab(parent, SC.map(([a, b]) => [a * k, b * k]), 0.03, color, { key: `pg-sc-${k.toFixed(2)}`, bevel: 0.015, x, y, z });
    m.quaternion.copy(qa.setFromAxisAngle(Z, th - PI / 2)).multiply(qb.setFromAxisAngle(X, -PI / 2 + back)); // 貼住身、微微翹起
    return m;
  };
  return quad({
    fur: skin, legH: 0.34, legW: 0.15, legPos: [0.2, -0.32, 0.36], legOpts: (i) => ({ foot: 0x6a4a36, thigh: scale }), legColor: skin,
    body: { w: 0.62, h: 0.56, d: 1.0, y: 0.54, color: scale }, belly: skin,
    neck: [0.6, -0.48], headAt: [0, -0.06], walkSpeed: 7, amp: 0.4, height: 0.9, blink: 0.6, tailSpeed: 2, tailAmp: 0.08, look: 0.4,
    more(p) {
      const B = p.B;
      const R = Math.min(B.w, B.h, B.d) * 0.45;
      for (let row = 0; row < 6; row++) for (let k = 0; k < 7; k++) {
        const th = (12 + k * 26 + (row % 2) * 13) * DEG;
        const c = Math.cos(th);
        const s = Math.sin(th);
        plate(p.root, Math.sign(c) * (B.w / 2 - R) + c * (R + 0.01), B.y + (B.h / 2 - R) * Math.sign(s) + s * (R + 0.01), -0.45 + row * 0.17, th, 1.05, (row + k) % 2 ? scale : scale2);
      }
      // 頭：細細、尖尖
      const head = p.head;
      ball(head, 0.2, 0.18, 0.22, skin, 0, 0, -0.06);
      const snout = cone(head, 0.12, 0.34, skin, 0, -0.04, -0.34);
      snout.rotation.x = -PI / 2;
      ball(head, 0.035, 0.03, 0.03, 0x4a2f22, 0, -0.04, -0.52);
      for (let k = 0; k < 3; k++) plate(head, 0, 0.17 - k * 0.0, 0.0 + k * 0.1, PI / 2, 0.8, k % 2 ? scale2 : scale, 0.45);
      p.eyes = [-1, 1].map((s, i) => nm(eye(head, s * 0.11, 0.05, -0.2, 0.06, { iris: 0x1a1210, turn: 0.55 }), 'eye' + SIDE[i]));
      for (const s of [-1, 1]) blush(head, s * 0.14, -0.06, -0.19, 0.04, s * -0.8);
      smile(head, 0.025, 0.007, 0, -0.1, -0.36);
      for (const l of p.legs) for (const tx of [-1, 0, 1]) { // 大爪
        const c = cone(l.knee, 0.022, l.front ? 0.12 : 0.07, 0xe8dcc8, tx * 0.045, -0.15, -0.1);
        c.rotation.x = -PI / 2 - 0.5;
      }
      // 長尾：每節都有鱗
      longTail(p, 0.5, 0.5, 6, 0.17, 0.2, 0.08, () => scale, 0.12);
      p.tail.forEach((t, i) => {
        const r = 0.2 - i * 0.022;
        for (const th of [40, 90, 140]) plate(t, Math.cos(th * DEG) * r, Math.sin(th * DEG) * r, 0.05, th * DEG, 0.9 - i * 0.07, (i + th) % 2 ? scale : scale2);
      });
    },
  });
}

// 懶猴：圓碌碌、灰啡鬆毛、超大圓眼（深啡色眼圈）、兩眼中間白色直紋、背脊深色線、細圓耳、慢慢行
function slowLoris() {
  const fur = 0xc8ad8e;
  const dark = 0x6a4a32;
  return quad({
    fur, legH: 0.34, legW: 0.15, legPos: [0.18, -0.2, 0.22], legOpts: { foot: 0xd9b8a0 },
    body: { w: 0.56, h: 0.52, d: 0.64, y: 0.56 }, belly: 0xe8d8c4,
    neck: [0.76, -0.3], headAt: [0.06, -0.08], walkSpeed: 3.5, amp: 0.35, height: 1.02, blink: 2.4, look: 0.45,
    more(p) {
      ball(p.root, 0.05, 0.03, 0.26, dark, 0, 0.815, 0.0); // 背脊深色線
      const H = headBox(p.head, 0.62, 0.56, 0.5, fur);
      p.eyes = eyes2(p.head, H, 0.15, 0.05, 0.11, { iris: 0x8a4a14, ring: dark, ringK: 1.45, out: 0.35 });
      box(p.head, 0.06, 0.3, 0.03, 0xfaf4ea, 0, 0.1, H.fz(0, 0.05) - 0.01, 0.45); // 白直紋
      const fz = H.fz(0, -0.14);
      ball(p.head, 0.12, 0.09, 0.08, 0xf3ebe0, 0, -0.15, fz - 0.03); // 白口鼻
      ball(p.head, 0.04, 0.03, 0.025, 0x7a4a3a, 0, -0.12, fz - 0.1);
      mouth(p.head, 0, -0.19, fz - 0.09, 0.022);
      blush2(p.head, H, 0.24, -0.12, 0.045);
      ball(p.head, 0.05, 0.03, 0.14, dark, 0, 0.275, H.z + 0.02); // 頭頂深色
      for (const s of [-1, 1]) p.ears.push(earRound(p.head, s * 0.26, 0.2, H.z + 0.1, 0.075, fur, 0xe6b8a0, 'ear' + SIDE[(s + 1) / 2]));
      const t = nm(pivot(p.root, 0, 0.62, 0.34), 'tail0');
      ball(t, 0.06, 0.06, 0.05, fur, 0, 0, 0.02);
      p.tail = [t];
    },
  });
}

// ================= 🏔️ 高山 =================

// 雪豹：淺灰奶白厚毛、深灰梅花圈、超長超厚尾（有深色環）、淺綠灰眼、大腳掌
function snowLeopard() {
  const fur = 0xe6e2d6;
  const dark = 0x4f4b48;
  const mid = 0xcfc8b8;
  return bigCat3({
    key: 'snowl', fur, belly: 0xfbfaf6, iris: 0x8fc4b0, pad: 0xfbfaf6, nose: 0xcf8f8f,
    tail: { n: 9, seg: 0.2, r0: 0.13, r1: 0.14, colors: (i) => (i === 8 || i % 3 === 2 ? dark : fur), bend: -0.16, first: 1.15 },
    more(p) {
      const rand = seeded(51);
      for (const side of [-1, 1]) for (let i = 0; i < 10; i++) rosette(p.root, p.B, side, -0.38 + (i % 5) * 0.18 + (rand() - 0.5) * 0.04, i < 5 ? 0.14 : -0.12, 0.075, dark, mid);
      for (let i = 0; i < 6; i++) rosette(p.root, p.B, 0, -0.3 + (i % 3) * 0.28, i < 3 ? -0.17 : 0.17, 0.07, dark, mid);
      for (let i = 0; i < 10; i++) ball(p.head, 0.028, 0.028, 0.02, dark, (rand() - 0.5) * 0.44, 0.2 + rand() * 0.12, -0.5 + rand() * 0.05);
      for (const l of p.legs) {
        for (const s of [-1, 1]) ball(l.hip, 0.015, 0.035, 0.035, dark, s * 0.14, -0.22, 0.02);
        ball(l.knee, 0.17, 0.08, 0.19, fur, 0, -0.27, -0.03); // 大毛腳掌
      }
    },
  });
}

// 南美山貓（安第斯山貓）：銀灰色、橙啡色斑紋、超長厚尾有 7 條深色環、面有深色紋
function andeanCat() {
  const fur = 0xc8c2b6;
  const spot = 0xa86a3a;
  const ring = 0x6a4a34;
  return bigCat3({
    key: 'andeancat', fur, belly: 0xf2f0ea, iris: 0xc8b23a, size: 0.6, height: 1.62,
    tail: { n: 8, seg: 0.22, r0: 0.14, r1: 0.15, colors: (i) => (i % 2 ? ring : fur), bend: -0.15, first: 1.1 },
    more(p) {
      for (let i = 0; i < 6; i++) {
        bodyStripe(p, -0.35 + i * 0.14, -30 + (i % 2) * 10, 40, 0.09, spot, 0.1);
        bodyStripe(p, -0.33 + i * 0.14, 140, 210 - (i % 2) * 10, 0.09, spot, -0.1);
      }
      for (const l of p.legs) legStripes(l, 0.24, 0.62, ring, 2);
      const H = p.H;
      for (const s of [-1, 1]) box(p.head, 0.03, 0.14, 0.02, ring, s * 0.12, 0.2, H.fz(0.12, 0.2) - 0.005, 0.4).rotation.z = s * 0.2; // 額紋
      for (const s of [-1, 1]) box(p.head, 0.12, 0.025, 0.02, ring, s * 0.33, -0.05, H.fz(0.33, -0.05) - 0.005, 0.4).rotation.set(0, s * -0.5, s * 0.25); // 面紋
    },
  });
}

// 眼鏡熊（安第斯熊）：黑色、眼周圍奶油色「眼鏡」紋、啡黃色口鼻、心口有奶油色圍兜
function andeanBear() {
  const fur = 0x1f1c1b;
  const cream = 0xe9d3a4;
  return quad({
    fur, legH: 0.72, legW: 0.4, legPos: [0.36, -0.5, 0.52], legOpts: { foot: 0x2a2624, toes: 0x6a5a4e },
    body: { w: 1.12, h: 1.0, d: 1.6, y: 1.1 },
    neck: [1.34, -0.78], headAt: [0.08, -0.22], walkSpeed: 6.5, amp: 0.42, height: 1.92, blink: 1.6,
    more(p) {
      box(p.neck, 0.8, 0.74, 0.5, fur, 0, -0.06, 0.08, 0.45);
      ball(p.root, 0.34, 0.32, 0.1, cream, 0, 1.0, -0.82).rotation.x = -0.2; // 心口圍兜
      const H = headBox(p.head, 0.9, 0.8, 0.72, fur);
      const fz = H.fz(0, -0.16);
      box(p.head, 0.42, 0.32, 0.3, 0xc9a774, 0, -0.17, fz - 0.07, 0.45); // 啡黃口鼻
      ball(p.head, 0.11, 0.075, 0.07, 0x1a1615, 0, -0.07, fz - 0.22);
      mouth(p.head, 0, -0.25, fz - 0.21, 0.04);
      p.eyes = eyes2(p.head, H, 0.21, 0.08, 0.085, { iris: 0x3a2214, ring: cream, ringK: 1.9, out: 0.35 });
      for (const s of [-1, 1]) {
        box(p.head, 0.06, 0.26, 0.03, cream, s * 0.13, -0.1, H.fz(0.13, -0.1) - 0.01, 0.45).rotation.z = s * -0.3; // 眼鏡紋落去口鼻
        p.ears.push(earRound(p.head, s * 0.34, 0.37, H.z + 0.05, 0.13, fur, 0x4a403a, 'ear' + SIDE[(s + 1) / 2]));
      }
      blush2(p.head, H, 0.36, -0.12, 0.07);
      const t = nm(pivot(p.root, 0, 1.3, 0.82), 'tail0');
      ball(t, 0.12, 0.1, 0.1, fur, 0, 0, 0.02);
      p.tail = [t];
    },
  });
}

// 埃塞俄比亞狼：鏽紅色、白喉白心口白肚、腳內白色、又長又幼嘅口鼻、高高尖耳、毛尾黑尖
function ethiopianWolf() {
  const fur = 0xc8622a;
  const W = 0xfbf3e8;
  return quad({
    fur, legH: 0.7, legW: 0.17, legPos: [0.2, -0.46, 0.46], legOpts: { foot: W, socks: [[0.08, 0.3, W]] },
    body: { w: 0.62, h: 0.6, d: 1.24, y: 0.98 }, belly: W,
    neck: [1.2, -0.62], headAt: [0.2, -0.16], walkSpeed: 10, amp: 0.55, height: 1.75, blink: 0.2, tailSpeed: 4,
    more(p) {
      const nk = pivot(p.neck);
      nk.rotation.x = -0.4;
      box(nk, 0.44, 0.56, 0.42, fur, 0, 0.12, 0, 0.45);
      box(nk, 0.36, 0.48, 0.16, W, 0, 0.06, -0.17, 0.45); // 白喉
      const H = headBox(p.head, 0.62, 0.56, 0.56, fur);
      const fz = H.fz(0, -0.12);
      box(p.head, 0.26, 0.2, 0.36, fur, 0, -0.12, fz - 0.14, 0.45); // 長口鼻
      box(p.head, 0.24, 0.08, 0.32, W, 0, -0.22, fz - 0.12, 0.45); // 白下巴
      ball(p.head, 0.065, 0.045, 0.045, 0x1a1210, 0, -0.06, fz - 0.33);
      mouth(p.head, 0, -0.18, fz - 0.3, 0.03);
      p.eyes = eyes2(p.head, H, 0.16, 0.08, 0.075, { iris: 0x8a5a1a, turn: 0.3 });
      blush2(p.head, H, 0.24, -0.06, 0.05);
      for (const s of [-1, 1]) {
        ball(p.head, 0.08, 0.06, 0.04, W, s * 0.17, -0.12, H.fz(0.17, -0.12) - 0.01); // 白面頰
        p.ears.push(earPoint(p.head, s * 0.18, 0.24, H.z + 0.06, 0.2, 0.34, fur, W, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.18, key: 'ewolf' }));
      }
      longTail(p, 1.08, 0.6, 4, 0.18, 0.1, 0.14, (i) => (i === 3 ? 0x1a1210 : i === 0 ? fur : 0xd8783e), 0.65);
      ball(p.tail[3], 0.12, 0.12, 0.16, 0x1a1210, 0, 0, 0.14);
    },
  });
}

// 山地侏儒袋貂：好細隻、灰啡色毛、淺色肚、大圓眼（深色眼圈）、粉紅大圓耳、又長又幼識捲嘅尾、粉紅手仔
function pygmyPossum() {
  const fur = 0x9a8a78;
  const pink = 0xeeaab0;
  return quad({
    fur, legH: 0.18, legW: 0.1, legPos: [0.13, -0.16, 0.18], legOpts: { foot: pink },
    body: { w: 0.42, h: 0.38, d: 0.52, y: 0.32 }, belly: 0xefe6da,
    neck: [0.46, -0.26], headAt: [0.06, -0.08], walkSpeed: 12, amp: 0.6, height: 0.68, blink: 2.9, tailSpeed: 2, tailAmp: 0.06, look: 0.5,
    more(p) {
      const H = headBox(p.head, 0.44, 0.38, 0.36, fur);
      p.eyes = eyes2(p.head, H, 0.1, 0.04, 0.075, { iris: 0x1a1210, ring: 0x5a4a3c, ringK: 1.35, out: 0.35 });
      const fz = H.fz(0, -0.08);
      ball(p.head, 0.09, 0.06, 0.07, 0xd8cbbb, 0, -0.09, fz - 0.03);
      ball(p.head, 0.03, 0.022, 0.02, 0xd36a7a, 0, -0.07, fz - 0.09);
      mouth(p.head, 0, -0.12, fz - 0.08, 0.016);
      whiskers(p.head, 0.06, -0.08, fz - 0.06, 0.14, 0x3a3028);
      blush2(p.head, H, 0.16, -0.07, 0.035);
      for (const s of [-1, 1]) p.ears.push(earRound(p.head, s * 0.18, 0.17, H.z + 0.04, 0.1, fur, pink, 'ear' + SIDE[(s + 1) / 2]));
      longTail(p, 0.3, 0.26, 7, 0.09, 0.035, 0.022, (i) => (i < 2 ? fur : 0xd9a8a0), -0.5, 0.75); // 尾尖捲起
    },
  });
}

// 金絲猴（Issue #39 第 2 版：小朋友話「SO UGLY」→ 唔再係一塊藍面貼喺條棍度）：圓圓公仔身、淺藍面 + 朝天鼻、
// 面同膊頭一圈金橙色蓬鬆長毛（似獅子鬃毛）、頭頂同背脊深啡、長尾
function snubMonkey() {
  const gold = 0xf2a53a;
  const goldL = 0xffc766;
  const brown = 0x7a4e2a;
  const blue = 0xa9d8f0;
  const g = quad({
    fur: gold, legH: 0.56, legW: 0.17, legHB: 0.5, legPos: [0.22, -0.26, 0.3], legOpts: { foot: 0x4a3a32, thick: 1.15 },
    body: { w: 0.62, h: 0.6, d: 0.78, y: 0.86, color: brown, round: 0.5 }, belly: goldL,
    neck: [1.12, -0.38], headAt: [0.14, -0.1], walkSpeed: 8, amp: 0.5, height: 1.95, blink: 0.8, tailSpeed: 2.2, tailAmp: 0.1,
    more(p) {
      // 膊頭金色蓬蓬長毛（披肩）
      ball(p.root, 0.42, 0.34, 0.36, gold, 0, 1.0, -0.26);
      for (const s of [-1, 1]) ball(p.root, 0.14, 0.3, 0.2, goldL, s * 0.34, 0.86, -0.22).rotation.z = s * 0.3;
      const H = headBox(p.head, 0.56, 0.54, 0.5, gold, { round: 0.5 });
      // 頭頂深啡色
      ball(p.head, 0.24, 0.12, 0.22, brown, 0, 0.26, H.z + 0.02);
      const fz = H.fz(0, -0.02);
      // 面周圍一圈金色蓬毛（鬃毛）
      for (let k = 0; k < 11; k++) {
        const a = -PI * 0.92 + (k / 10) * PI * 1.84; // 由左邊經下面去右邊（頭頂留畀深啡色）
        const r = 0.28;
        const m = ball(p.head, 0.12, 0.14, 0.11, gold, Math.sin(a) * r, -Math.cos(a) * r * 0.95 - 0.02, fz + 0.12);
        m.rotation.z = a;
      }
      ball(p.head, 0.22, 0.23, 0.08, blue, 0, -0.03, fz + 0.01); // 淺藍面
      p.eyes = [-1, 1].map((s, i) => nm(eye(p.head, s * 0.095, 0.04, fz - 0.05, 0.08, { iris: 0x3a2214, turn: 0.15 }), 'eye' + SIDE[i]));
      ball(p.head, 0.055, 0.04, 0.04, 0x86c2e2, 0, -0.07, fz - 0.07); // 朝天鼻
      for (const s of [-1, 1]) ball(p.head, 0.014, 0.018, 0.01, INK, s * 0.02, -0.05, fz - 0.105).rotation.x = -0.7; // 鼻窿向上
      ball(p.head, 0.08, 0.035, 0.04, 0xf2b5b5, 0, -0.16, fz - 0.04); // 粉紅嘴唇
      mouth(p.head, 0, -0.15, fz - 0.08, 0.022);
      for (const s of [-1, 1]) blush(p.head, s * 0.155, -0.09, fz - 0.03, 0.04, s * -0.3);
      for (const s of [-1, 1]) p.ears.push(earRound(p.head, s * 0.3, 0.04, H.z + 0.08, 0.055, gold, 0xe0b0a0, 'ear' + SIDE[(s + 1) / 2]));
      longTail(p, 0.95, 0.4, 6, 0.21, 0.075, 0.07, (i) => (i < 2 ? brown : gold), -0.1, 1.0); // 長尾：垂落再微微翹
    },
  });
  g.scale.setScalar(0.78);
  return g;
}

// 羚牛（金色羚牛）：金黃色粗壯身、深色大鼻（似駝鹿）、粗短角向外再向後向上彎、深色腳
function takin() {
  const gold = 0xd8b45a;
  const dark = 0x3a2c22;
  const horn = 0x2a2420;
  return quad({
    fur: gold, legH: 0.74, legW: 0.3, legPos: [0.34, -0.56, 0.58], legOpts: { foot: 0x1a1410, hoof: true, thigh: 0x8a6a3a }, legColor: dark,
    body: { w: 1.08, h: 0.96, d: 1.66, y: 1.16 }, belly: 0xc49a48,
    neck: [1.4, -0.86], headAt: [0, -0.22], walkSpeed: 6, amp: 0.4, height: 2.05, blink: 1.2, look: 0.25,
    more(p) {
      ball(p.root, 0.5, 0.3, 0.6, 0xe4c472, 0, 1.6, -0.4); // 膊頭隆起
      box(p.neck, 0.8, 0.76, 0.5, gold, 0, -0.06, 0.08, 0.45);
      const H = headBox(p.head, 0.8, 0.7, 0.66, gold);
      const fz = H.fz(0, -0.1);
      box(p.head, 0.6, 0.48, 0.42, dark, 0, -0.12, fz - 0.12, 0.45); // 深色大鼻（Roman nose）
      ball(p.head, 0.26, 0.14, 0.2, 0x2a1f18, 0, 0.0, fz - 0.24); // 隆起鼻樑
      for (const s of [-1, 1]) ball(p.head, 0.04, 0.05, 0.03, INK, s * 0.12, -0.14, fz - 0.33);
      mouth(p.head, 0, -0.29, fz - 0.32, 0.04, 0x6a5a4a);
      p.eyes = eyes2(p.head, H, 0.26, 0.12, 0.08, { iris: 0x3a2214, lash: dark, turn: 0.4 });
      blush2(p.head, H, 0.33, -0.05, 0.06);
      for (const s of [-1, 1]) {
        p.ears.push(earPoint(p.head, s * 0.42, 0.06, H.z + 0.08, 0.14, 0.22, gold, 0xc49a80, 'ear' + SIDE[(s + 1) / 2], { tilt: 1.5, key: 'takin' }));
        // 角：由頭頂向外 → 向後 → 向上
        const a = nm(pivot(p.head, s * 0.2, 0.32, H.z + 0.02), 'horn');
        a.rotation.set(0, 0, s * -1.35);
        ball(a, 0.12, 0.08, 0.12, horn, 0, 0, 0);
        cyl(a, 0.08, 0.1, 0.24, horn, 0, 0.12, 0, 10);
        const b2 = pivot(a, 0, 0.24, 0);
        b2.rotation.set(0.9, 0, s * 1.0);
        cyl(b2, 0.03, 0.075, 0.26, horn, 0, 0.13, 0, 10);
      }
      for (let i = 0; i < 6; i++) box(p.root, 0.14, 0.24, 0.12, 0xc9a24e, (i % 2 ? 1 : -1) * 0.5, 0.75, -0.6 + i * 0.24, 0.45); // 垂落嘅粗毛
      const t = nm(pivot(p.root, 0, 1.4, 0.84), 'tail0');
      t.rotation.x = 0.4;
      ball(t, 0.08, 0.14, 0.07, gold, 0, -0.1, 0.02);
      p.tail = [t];
    },
  });
}

// 比利牛斯山鼴鼠（Desman）：細細隻、深啡油亮毛、灰肚、長長識郁嘅喇叭鼻（尖端黑色）、細眼、大大蹼後腳、長尾
function desman() {
  const fur = 0x4e3a2e;
  const g = quad({
    fur, legH: 0.12, legW: 0.08, legPos: [0.14, -0.16, 0.2], legOpts: (i) => ({ foot: i < 2 ? 0x3a2c24 : 0x2a201a }),
    body: { w: 0.42, h: 0.34, d: 0.66, y: 0.26 }, belly: 0x9a9088,
    neck: [0.3, -0.34], headAt: [0, -0.06], walkSpeed: 13, amp: 0.6, height: 0.5, blink: 1.7, tailSpeed: 4, tailAmp: 0.1, look: 0.5,
    more(p) {
      const H = headBox(p.head, 0.36, 0.3, 0.32, fur);
      p.eyes = eyes2(p.head, H, 0.09, 0.05, 0.05, { iris: 0x1a1210, out: 0.35 });
      blush2(p.head, H, 0.13, -0.04, 0.03);
      whiskers(p.head, 0.05, -0.04, H.fz(0, -0.04) - 0.03, 0.12, 0xd8d0c4);
      // 喇叭鼻：兩節，會郁
      const s1 = nm(pivot(p.head, 0, -0.03, H.fz(0, -0.03) + 0.02), 'trunk');
      cyl(s1, 0.045, 0.05, 0.16, 0x5a463a, 0, 0, -0.08).rotation.x = PI / 2;
      const s2 = nm(pivot(s1, 0, 0, -0.16), 'trunk1');
      cyl(s2, 0.032, 0.045, 0.14, 0x6a4a40, 0, 0, -0.07).rotation.x = PI / 2;
      ball(s2, 0.04, 0.035, 0.03, 0x1a1210, 0, 0, -0.15);
      smile(p.head, 0.02, 0.006, 0, -0.1, H.fz(0, -0.1) - 0.005);
      // 大蹼後腳
      for (const l of p.legs.slice(2)) slab(l.knee, [[0, 0.04], [0.06, -0.06], [0.03, -0.14], [0, -0.1], [-0.03, -0.14], [-0.06, -0.06]], 0.025, 0xc49a8a, { plane: 'flat', key: 'dsm-foot', bevel: 0.01, y: -0.05, z: -0.02 });
      longTail(p, 0.22, 0.34, 6, 0.1, 0.045, 0.03, () => 0x2e241e, -0.05);
      p.tail.forEach((t) => ball(t, 0.02, 0.05, 0.02, 0xe8e0d6, 0, 0.04, 0.05)); // 尾上白毛
      p.anim = (t) => {
        s1.rotation.y = Math.sin(t * 3.1) * 0.35;
        s1.rotation.x = Math.sin(t * 2.3) * 0.2;
        s2.rotation.y = Math.sin(t * 4.3) * 0.4;
      };
    },
  });
  return g;
}

// 喜馬拉雅麝：灰啡色、冇角、雄性有兩隻白色長獠牙、大圓耳、後腳長過前腳（屁股高）、頸有淺色紋、短尾
function muskDeer() {
  const fur = 0x7a644e;
  const pale = 0xe8dcc8;
  return quad({
    fur, legH: 0.7, legHB: 0.86, legW: 0.15, legPos: [0.18, -0.36, 0.38], legOpts: { foot: 0x1d1612, hoof: true }, legColor: 0x5e4a38,
    body: { w: 0.56, h: 0.58, d: 1.0, y: 0.98 }, belly: 0xc8b8a0,
    neck: [1.06, -0.5], headAt: [0.24, -0.14], walkSpeed: 8, amp: 0.5, height: 1.6, blink: 2.6,
    more(p) {
      const nk = pivot(p.neck);
      nk.rotation.x = -0.45;
      box(nk, 0.34, 0.5, 0.34, fur, 0, 0.14, 0, 0.45);
      for (const s of [-1, 1]) box(nk, 0.06, 0.4, 0.06, pale, s * 0.08, 0.12, -0.16, 0.45); // 頸淺色紋
      const H = headBox(p.head, 0.5, 0.48, 0.5, fur);
      const fz = H.fz(0, -0.12);
      box(p.head, 0.28, 0.22, 0.24, 0x5a4636, 0, -0.13, fz - 0.07, 0.45);
      ball(p.head, 0.08, 0.055, 0.05, 0x1a1210, 0, -0.07, fz - 0.19);
      mouth(p.head, 0, -0.19, fz - 0.18, 0.026);
      for (const s of [-1, 1]) { // 白色獠牙（向下）
        const f = cone(p.head, 0.025, 0.2, 0xfffbf0, s * 0.07, -0.3, fz - 0.14);
        f.rotation.set(PI + 0.15, 0, s * -0.1);
      }
      p.eyes = eyes2(p.head, H, 0.15, 0.07, 0.075, { iris: 0x2b1a12, lash: 0x1a120c, turn: 0.3 });
      blush2(p.head, H, 0.21, -0.07, 0.05);
      for (const s of [-1, 1]) { // 大圓耳
        const e = nm(pivot(p.head, s * 0.2, 0.2, H.z + 0.06), 'ear' + SIDE[(s + 1) / 2]);
        e.rotation.z = s * -0.65;
        ball(e, 0.12, 0.17, 0.05, fur, 0, 0.13, 0);
        ball(e, 0.08, 0.12, 0.03, pale, 0, 0.13, -0.03);
        p.ears.push(e);
      }
      for (let i = 0; i < 8; i++) bodyDot(p.root, p.B, i % 2 ? 1 : -1, -0.3 + Math.floor(i / 2) * 0.18, 0.05 + (i % 3) * 0.1, 0.035, 0.035, pale); // 淺色細點
      const t = nm(pivot(p.root, 0, 1.3, 0.52), 'tail0');
      t.rotation.x = 0.3;
      ball(t, 0.06, 0.08, 0.05, fur, 0, -0.04, 0.02);
      p.tail = [t];
    },
  });
}

// 火山兔：好細隻、深啡色帶黑點、短圓耳、冇見尾巴、圓碌碌
function volcanoRabbit() {
  const fur = 0x5c4636;
  return quad({
    fur, legH: 0.14, legW: 0.11, legPos: [0.13, -0.16, 0.16], legOpts: (i) => ({ foot: 0x4a382c, thick: i < 2 ? 1.1 : 1.6 }),
    body: { w: 0.46, h: 0.44, d: 0.56, y: 0.3 }, belly: 0x9a846e,
    neck: [0.44, -0.24], headAt: [0.06, -0.06], walkSpeed: 12, amp: 0.55, bob: 0.08, height: 0.7, blink: 3.7, look: 0.4,
    more(p) {
      const rand = seeded(61);
      for (let i = 0; i < 14; i++) bodyDot(p.root, p.B, i % 3 - 1, (rand() - 0.5) * 0.8, (rand() - 0.5) * 0.6, 0.03, 0.03, 0x2a1e16);
      const H = headBox(p.head, 0.44, 0.4, 0.38, fur);
      p.eyes = eyes2(p.head, H, 0.11, 0.05, 0.075, { iris: 0x2a1a10, out: 0.4 });
      const fz = H.fz(0, -0.08);
      for (const s of [-1, 1]) ball(p.head, 0.06, 0.05, 0.05, 0x7a6450, s * 0.045, -0.1, fz - 0.02);
      ball(p.head, 0.03, 0.022, 0.02, 0xd8818a, 0, -0.06, fz - 0.06);
      mouth(p.head, 0, -0.13, fz - 0.06, 0.018);
      whiskers(p.head, 0.08, -0.09, fz - 0.04, 0.14, 0x2a201a);
      blush2(p.head, H, 0.16, -0.08, 0.035);
      for (const s of [-1, 1]) {
        const e = nm(pivot(p.head, s * 0.12, 0.17, H.z + 0.06), 'ear' + SIDE[(s + 1) / 2]); // 短圓耳
        e.rotation.z = s * -0.25;
        ball(e, 0.075, 0.08, 0.04, fur, 0, 0.06, 0);
        ball(e, 0.045, 0.05, 0.02, 0xc89a8a, 0, 0.06, -0.03);
        p.ears.push(e);
      }
      const t = nm(pivot(p.root, 0, 0.32, 0.28), 'tail0');
      ball(t, 0.04, 0.04, 0.03, fur, 0, 0, 0);
      p.tail = [t];
      p.anim = (t2, moving) => (p.root.rotation.x = -Math.sin(t2 * 12) * 0.08 * moving); // 跳下跳下
    },
  });
}

// 🐾 Issue #39（2026-12-14）：每隻自己嘅簽名動作 → src/biomeMoves.js
const withMoves = (list) => Object.fromEntries(Object.entries(list).map(([n, f]) => [n, () => biomeMoves(n, f())]));
export const ANIMALS_30 = withMoves({
  'Polar Bear': polarBear,
  Narwhal: narwhal,
  'Beluga Whale': beluga,
  'Ringed Seal': ringedSeal,
  'Emperor Penguin': penguin,
  'Arctic Fox': arcticFox,
  Caribou: caribou,
  'Snowy Owl': snowyOwl,
  Walrus: walrus,
  'Atlantic Puffin': atlanticPuffin,

  'Amur Leopard': amurLeopard,
  'Sumatran Tiger': sumatranTiger,
  'Sumatran Orangutan': sumatranOrangutan,
  'Bornean Orangutan': borneanOrangutan,
  'Mountain Gorilla': mountainGorilla,
  'Javan Rhino': () => rhino3({ skin: 0x8c8780, dark: 0x6a655f, light: 0x9e9991, horns: 1, folds: true, size: 1, height: 2.1 }),
  'Sumatran Rhino': () => rhino3({ skin: 0x8a5a3e, dark: 0x5d3a24, light: 0xa77a5c, horns: 2, hairy: true, size: 0.8, height: 2.1 }),
  Saola: saola,
  Pangolin: pangolin,
  'Slow Loris': slowLoris,

  'Snow Leopard': snowLeopard,
  'Andean Bear': andeanBear,
  'Ethiopian Wolf': ethiopianWolf,
  'Mountain Pygmy Possum': pygmyPossum,
  'Golden Snub-nosed Monkey': snubMonkey,
  Takin: takin,
  'Pyrenean Desman': desman,
  'Himalayan Musk Deer': muskDeer,
  'Andean Cat': andeanCat,
  'Volcano Rabbit': volcanoRabbit,
});

// 共用工具（Issue #39 第 2 階段：Catch & Tame／Tundra／Winter／Celestial 動物都用同一套公仔款）
export { jumpOf, nm, SIDE, frontOf, headBox, eyes2, blush2, mouth, whiskers, earRound, earPoint, bodyDot, rosette, quad, catHead, longTail, bird3, stripeArc, bodyStripe, legStripes, bigCat3, spiralTusk, DEG };
