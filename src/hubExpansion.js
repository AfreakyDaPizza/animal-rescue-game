// 🎄 DEC 25 HUB EXPANSION（Issue #41，2026-12-20 小朋友：「at the 25th of december will be the hub expansion update having a second floor
//    ... like the expansion is like O but the white lines are thicker」）
// Hub 圍牆外面東半邊一大圈木板地（RING，src/data/hubExpansion.js）：牆上開兩道石拱門（hubWalls.js doorArch）出去。
// 西邊係 Godfall／Starfall（1 月 3 號開）、北邊係生態區條路、南邊係大門後面嘅前院 → 個「O」喺嗰三度停咗，唔會擋路／偷入前院。
// 地板上面：🚂 Jolly Train 車站、🎄 大聖誕樹、🎰 Santa RNG、🛷 Santa 雪橇 + Parade、😈 Krampus 傳送門、🎮 小遊戲傳送門、
//          ❄️ Season Pass 大牌（全部只係改咗 hubShape.js／krampusPortal.js／miniFieldShape.js 嘅位置，原本嘅代碼照用）
//          🌟 Festive Star 廣場（空位，FESTIVE_STAR_SPOT，另一個 agent 做活動）、🥚🪽 Fly for Eggs 傳送門、📅 倒數大牌、🧝 小精靈
// 唔 lag：唔郁嘅（地板、欄杆、燈、花環、禮物、傳送門框、牌架）加入 hubWalls.js 嘅 kit，同新圍牆焊埋（唔使多 draw call）；
//          會郁嘅：倒數牌（每秒畫一次）、傳送門漩渦、小精靈（motionMerge 公仔模式，每隻焊做一舊）
//
// 用法：world.js：buildRingStatic(hubKit)（hubKit.build 之前）
//       main.js：const hubExp = createHubExpansion({ scene, play }); hubExp.interaction(pos)；hubExp.update(dt, time, camPos)
//       winterHub.js：buildRingSeasonBoard(root)（12 月）
import * as THREE from 'three';
import { RING, RING_SPOTS, RING_STAIRS, STAIR_STEPS, DECK_Y, FESTIVE_STAR_PLAZA as FESTIVE_STAR_SPOT, FLY_FOR_EGGS_URL, inRing, stairTopAt } from './data/hubExpansion.js';
import { look, PAT, hash01 } from './hubKit.js';
import { L } from './hubWalls.js';
import { addCollider, colliders } from './world.js';
import { makeSign, dynamicSign, THEMES } from './signs.js';
import { createTalk } from './speechBubble.js';
import { queueMotionMerge } from './motionMerge.js';
import { M, GLOW, add, rbox } from './winterModels.js';
import { save } from './state.js';

const PI = Math.PI;
const R = RING;
const D = {
  plank: look(0xa8743f, { r: 0.85, p: PAT.wood, s: 1 }),
  plankDark: look(0x7a5230, { r: 0.85, p: PAT.wood, s: 1 }),
  rail: look(0x5b3a22, { r: 0.8, p: PAT.wood, s: 0.6 }),
  red: look(0xc62828, { r: 0.5 }),
  green: look(0x1b5e20, { r: 0.8, p: PAT.leaf, s: 0.6 }),
  pine: look(0x1f5e34, { r: 0.95, p: PAT.leaf, s: 0.6 }),
  white: look(0xf5f7fb, { r: 0.7 }),
  goldGlow: look(0xffd54f, { r: 0.3, m: 0.4, e: 0xffb300, ei: 1.4 }),
  starGlow: look(0xfff6c4, { r: 0.3, e: 0xffe082, ei: 2.2 }),
  bulbs: [0xff2d55, 0xffd60a, 0x30d158, 0x0a84ff, 0xff9f0a].map((c) => look(c, { r: 0.3, e: c, ei: 2 })),
  present: [0xe53935, 0x1e88e5, 0x43a047, 0x8e24aa, 0xfdd835].map((c) => look(c, { r: 0.6 })),
  ribbon: look(0xffd54f, { r: 0.4, m: 0.3 }),
  portal: look(0x6ec6ff, { r: 0.2, e: 0x29b6f6, ei: 1.6 }),
  eggShell: look(0xfff3e0, { r: 0.5 }),
};
const polar = (a, r) => [R.cx + Math.cos(a) * r, R.cz + Math.sin(a) * r];
const angOf = (x, z) => Math.atan2(z - R.cz, x - R.cx);
// 塊地下面要留空（地面嘅路喺下面行）：生態區條路（北）、大門前院（南）、西閘外面（Godfall／Starfall）→ 唔起柱
const passageBelow = (x, z) => (z < 3 && Math.abs(x) < 48) || (z > 55 && Math.abs(x) < 28) || x < -34;

// ======================== 🪵 大木板地 + 樓梯 + 欄杆 + 燈 + 裝飾（焊入 hubKit）========================
export function buildRingStatic(kit) {
  // ---- 樓梯（地面 → 塊地；喺地面起，唔使 lift）----
  for (const st of RING_STAIRS) {
    const n = STAIR_STEPS;
    const len = (st.max - st.min) / n;
    const wd = st.w1 - st.w0;
    const wc = (st.w0 + st.w1) / 2;
    for (let k = 0; k < n; k++) {
      const top = ((k + 1) * DECK_Y) / n;
      const a = st.min + (k + 0.5) * len;
      const [x, z] = st.axis === 'x' ? [a, wc] : [wc, a];
      const [bw, bd] = st.axis === 'x' ? [len + 0.02, wd] : [wd, len + 0.02];
      kit.box(bw, top, bd, x, top / 2, z, 0, k % 2 ? D.plank : D.plankDark);
      kit.box(st.axis === 'x' ? 0.08 : wd, 0.05, st.axis === 'x' ? wd : 0.08, st.axis === 'x' ? a + len / 2 - 0.04 : wc, top + 0.01, st.axis === 'x' ? wc : a + len / 2 - 0.04, 0, D.goldGlow); // 金色級邊（易睇）
      // 兩邊扶手柱 + 扶手
      if (k % 3 === 0) for (const side of [st.w0 - 0.12, st.w1 + 0.12]) {
        const [px, pz] = st.axis === 'x' ? [a, side] : [side, a];
        kit.box(0.14, 1.1, 0.14, px, top + 0.55, pz, 0, D.rail);
      }
    }
    for (const side of [st.w0 - 0.12, st.w1 + 0.12]) {
      const run = st.max - st.min;
      const hyp = Math.hypot(run, DECK_Y);
      const ang = Math.atan2(DECK_Y, run);
      const mid = (st.min + st.max) / 2;
      const [x, z] = st.axis === 'x' ? [mid, side] : [side, mid];
      if (st.axis === 'x') kit.box(hyp, 0.12, 0.12, x, DECK_Y / 2 + 1.05, z, 0, D.red, 0, ang);
      else kit.box(0.12, 0.12, hyp, x, DECK_Y / 2 + 1.05, z, 0, D.red, -ang, 0);
    }
    // 地面嘅木板平台（門口 → 樓梯腳）
    const Lg = st.landing;
    kit.box(Lg.maxX - Lg.minX, 0.06, Lg.maxZ - Lg.minZ, (Lg.minX + Lg.maxX) / 2, 0.03, (Lg.minZ + Lg.maxZ) / 2, 0, D.plank);
  }

  // ---- 撐住塊地嘅柱（地面路過嘅位唔起）----
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * PI * 2;
    for (const r of [R.r1 - 1.2, (R.r0 + R.r1) / 2 + 2]) {
      const [x, z] = polar(a, r);
      if (passageBelow(x, z) || stairTopAt(x, z) >= 0) continue;
      kit.box(1.1, 0.5, 1.1, x, 0.25, z, -a, L.footStone);
      kit.box(0.7, DECK_Y - 0.6, 0.7, x, (DECK_Y - 0.6) / 2 + 0.3, z, -a, D.rail);
      kit.box(1.0, 0.4, 1.0, x, DECK_Y - 0.55, z, -a, D.rail);
    }
  }

  // ---- 以下全部喺塊地上面（y 由地板面計）----
  kit.setLift(DECK_Y);
  // 木板地：極座標格（樓梯窿唔鋪），面 + 底
  const NA = 240;
  const NR = 12;
  const top = [];
  const topUv = [];
  const bot = [];
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) {
    const a0 = (i / NA) * PI * 2;
    const a1 = ((i + 1) / NA) * PI * 2;
    const r0 = R.r0 + ((R.r1 - R.r0) * j) / NR;
    const r1 = R.r0 + ((R.r1 - R.r0) * (j + 1)) / NR;
    const [mx, mz] = polar((a0 + a1) / 2, (r0 + r1) / 2);
    if (!inRing(mx, mz, -0.3)) continue;
    const q = [[a0, r0], [a1, r0], [a1, r1], [a0, r1]].map(([a, r]) => [...polar(a, r), r / 1.6, (a * r) / 2.2]);
    for (const k of [0, 1, 2, 0, 2, 3]) {
      top.push(q[k][0], 0.01, q[k][1]);
      topUv.push(q[k][2], q[k][3]);
    }
    for (const k of [0, 2, 1, 0, 3, 2]) bot.push(q[k][0], -0.35, q[k][1]);
  }
  const sheet = (pos, uv, ny) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? ny : 0)), 3));
    return g;
  };
  // 每 60° 一舊（同圍牆嗰幾舊焊埋）：分開幾份加
  kit.add(sheet(top, topUv, 1), new THREE.Matrix4(), D.plank, 'w3');
  kit.add(sheet(bot, null, -1), new THREE.Matrix4(), D.plankDark, 'w3');
  // 外邊木條（由下面望到個邊）
  for (let i = 0; i < 120; i++) {
    const a = ((i + 0.5) / 120) * PI * 2;
    const [x, z] = polar(a, R.r1 - 0.05);
    kit.box(((PI * 2) / 120) * R.r1 + 0.1, 0.42, 0.2, x, -0.16, z, -a + PI / 2, D.rail);
  }

  // ---- 欄杆（外邊 + 內邊 + 樓梯窿）+ 燈柱 + 花環燈泡 ----
  const railAt = (x1, z1, x2, z2, lamp = false, bulbs = false, k = 0) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ry = -Math.atan2(z2 - z1, x2 - x1);
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    kit.box(len + 0.05, 0.1, 0.12, mx, 0.55, mz, ry, D.rail);
    kit.box(len + 0.08, 0.08, 0.18, mx, 1.08, mz, ry, D.red);
    kit.box(0.18, 1.15, 0.18, x1, 0.58, z1, ry, D.rail);
    if (lamp) {
      kit.box(0.5, 0.3, 0.5, x1, 0.15, z1, 0, L.footStone);
      kit.cyl(0.08, 0.1, 3.0, 6, x1, 1.6, z1, L.iron);
      kit.box(0.34, 0.48, 0.34, x1, 3.3, z1, 0, L.lantern);
      kit.cone(0.36, 0.3, 4, x1, 3.7, z1, L.iron, PI / 4);
      kit.add(new THREE.TorusGeometry(0.22, 0.07, 5, 10), kit.mat(x1, 2.3, z1, 0, PI / 2, 0), D.green);
    }
    if (bulbs) for (let b = 1; b < 4; b++) {
      const t = b / 4;
      kit.sphere(0.07, x1 + (x2 - x1) * t, 1.32 - Math.sin(t * PI) * 0.12, z1 + (z2 - z1) * t, D.bulbs[(k * 3 + b) % D.bulbs.length], 5, 4);
    }
  };
  for (const [r, n, lamps] of [[R.r1 - 0.35, 120, true], [R.r0 + 0.35, 72, false]]) {
    for (let i = 0; i < n; i++) {
      const [x1, z1] = polar((i / n) * PI * 2, r);
      const [x2, z2] = polar(((i + 1) / n) * PI * 2, r);
      railAt(x1, z1, x2, z2, lamps && i % 4 === 0, lamps, i);
    }
  }
  // 樓梯窿：兩條長邊 + 低嗰頭
  for (const st of RING_STAIRS) {
    const P = (a, b) => (st.axis === 'x' ? [a, b] : [b, a]);
    for (const w of [st.w0 - 0.2, st.w1 + 0.2]) {
      const n = 6;
      for (let k = 0; k < n; k++) railAt(...P(st.min + ((st.max - 0.6 - st.min) * k) / n, w), ...P(st.min + ((st.max - 0.6 - st.min) * (k + 1)) / n, w));
    }
    railAt(...P(st.min - 0.2, st.w0 - 0.2), ...P(st.min - 0.2, st.w1 + 0.2));
    // 樓梯頂：拱門 + 牌位
    const [ax, az] = P(st.max - 0.3, (st.w0 + st.w1) / 2);
    for (const w of [st.w0 - 0.35, st.w1 + 0.35]) {
      const [px, pz] = P(st.max - 0.3, w);
      kit.box(0.3, 3.2, 0.3, px, 1.6, pz, 0, D.rail);
      kit.ico(0.25, px, 3.35, pz, D.starGlow, 1, 0);
    }
    kit.box(st.axis === 'x' ? 0.3 : st.w1 - st.w0 + 1.2, 0.35, st.axis === 'x' ? st.w1 - st.w0 + 1.2 : 0.3, ax, 3.05, az, 0, D.red);
  }

  // ---- 🎄 細松樹（有燈 + 星）+ 禮物堆：成圈擺（避開每樣嘢）----
  const smallTree = (x, z, s = 1) => {
    kit.box(0.4 * s, 0.8 * s, 0.4 * s, x, 0.4 * s, z, 0, look(0x5d4037, { r: 0.9, p: PAT.wood, s: 0.5 }));
    [[2.4, 1.1, 1.2], [1.8, 1.0, 2.1], [1.1, 0.9, 2.9]].forEach(([w, h, y], i) => kit.box(w * s, h * s, w * s, x, y * s, z, i * 0.5, D.pine));
    for (let k = 0; k < 8; k++) {
      const a = k * 0.8;
      kit.sphere(0.1 * s, x + Math.cos(a) * (1.1 - (k % 3) * 0.3) * s, (1.1 + (k % 3) * 0.75) * s, z + Math.sin(a) * (1.1 - (k % 3) * 0.3) * s, D.bulbs[k % D.bulbs.length], 5, 4);
    }
    kit.ico(0.22 * s, x, 3.55 * s, z, D.starGlow, 1, 0);
  };
  const presents = (x, z, n, seed) => {
    for (let k = 0; k < n; k++) {
      const s = 0.45 + hash01(seed, k) * 0.4;
      const px = x + (hash01(k, seed) - 0.5) * 1.6;
      const pz = z + (hash01(seed + 3, k) - 0.5) * 1.6;
      const ry = hash01(k + 7, seed) * PI;
      kit.box(s, s * 0.8, s, px, s * 0.4, pz, ry, D.present[(seed + k) % D.present.length]);
      kit.box(s + 0.02, s * 0.8 + 0.02, 0.08, px, s * 0.4, pz, ry, D.ribbon);
      kit.box(0.08, s * 0.8 + 0.02, s + 0.02, px, s * 0.4, pz, ry, D.ribbon);
    }
  };
  const busy = [...Object.values(RING_SPOTS).map((p) => [p.x ?? p.cx ?? p.platformX, p.z ?? p.cz ?? p.boardZ]), [FESTIVE_STAR_SPOT.x, FESTIVE_STAR_SPOT.z], ...WORKBENCHES];
  let k2 = 0;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * PI * 2 + 0.05;
    const r = i % 2 ? R.r1 - 3.2 : R.r0 + 3.6;
    const [x, z] = polar(a, r);
    if (!inRing(x, z, 2) || busy.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 11)) continue;
    if (x > 52 && x < 66 && z > 2 && z < 46) continue; // 🚂 車站 + 路軌
    const below = passageBelow(x, z); // 下面係地面條路：唔放 collider（collider 唔分高低，會擋住下面）
    smallTree(x, z, 0.9 + (k2 % 3) * 0.15);
    if (below) colliders.push({ x, z, r: 1.1, minY: DECK_Y }); // 下面係地面條路：淨係喺塊地上面先撞到
    else addCollider(x, z, 1.1);
    presents(x + 1.6, z + 0.5, 2 + (k2 % 2), k2 + 2);
    k2++;
  }

  // ---- 🧝 小精靈工作枱 ----
  for (const [x, z, ry] of WORKBENCHES) {
    kit.box(2.2, 0.12, 1.0, x, 0.95, z, ry, D.rail);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const c = Math.cos(ry);
      const s = Math.sin(ry);
      kit.box(0.12, 0.9, 0.12, x + a * 0.95 * c + b * 0.4 * s, 0.45, z - a * 0.95 * s + b * 0.4 * c, ry, D.rail);
    }
    presents(x, z, 2, 11);
    kit.box(0.6, 0.45, 0.6, x + 0.4 * Math.cos(ry), 1.24, z - 0.4 * Math.sin(ry), ry + 0.3, D.present[1]);
    addCollider(x, z, 1.2);
  }

  // ---- 🌟 Festive Star 廣場：金色星星地磚 + 一圈星燈（中間留空俾活動）----
  {
    const F = FESTIVE_STAR_SPOT;
    kit.cyl(F.r, F.r, 0.05, 32, F.x, 0.09, F.z, look(0x2b3a67, { r: 0.6 }));
    kit.cyl(F.r + 0.25, F.r + 0.25, 0.04, 32, F.x, 0.075, F.z, D.goldGlow);
    const star = new THREE.Shape();
    for (let i = 0; i <= 10; i++) {
      const a = PI / 2 + (i * PI) / 5;
      const rr = i % 2 ? F.r * 0.32 : F.r * 0.8;
      if (i === 0) star.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else star.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    const sg = new THREE.ShapeGeometry(star);
    sg.rotateX(-PI / 2);
    kit.add(sg, kit.mat(F.x, 0.125, F.z), D.starGlow);
    { // 牌柱（塊牌喺 createHubExpansion）
      const a = angOf(F.x, F.z);
      kit.box(0.16, 1.9, 0.16, F.x - Math.cos(a) * (F.r + 1.6), 0.95, F.z - Math.sin(a) * (F.r + 1.6), 0, D.rail);
    }
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4;
      const x = F.x + Math.cos(a) * (F.r + 0.9);
      const z = F.z + Math.sin(a) * (F.r + 0.9);
      if (!inRing(x, z, 0.4)) continue;
      kit.cyl(0.12, 0.14, 1.6, 6, x, 0.8, z, L.iron);
      kit.ico(0.3, x, 1.85, z, D.starGlow, 1, a);
    }
  }

  // ---- 🥚🪽 Fly for Eggs 傳送門框：石台 + 金色圓框 + 頂上隻蛋 + 兩隻翼 ----
  {
    const P = RING_SPOTS.flyForEggs;
    const ry = faceHub(P);
    kit.cyl(2.6, 2.8, 0.3, 16, P.x, 0.15, P.z, L.footStone);
    kit.cyl(2.3, 2.3, 0.1, 16, P.x, 0.35, P.z, L.lightStone);
    kit.add(new THREE.TorusGeometry(1.9, 0.22, 8, 32), kit.mat(P.x, 2.45, P.z, ry), D.goldGlow);
    kit.add(new THREE.SphereGeometry(0.55, 12, 10), kit.mat(P.x, 4.75, P.z, ry, 0, 0, 1, 1.3, 1), D.eggShell);
    for (const s of [-1, 1]) {
      const c = Math.cos(ry);
      const sn = Math.sin(ry);
      for (let k = 0; k < 3; k++) {
        const ox = s * (0.7 + k * 0.38);
        kit.box(0.5, 0.18, 0.06, P.x + ox * c, 4.85 + k * 0.18 - k * k * 0.05, P.z - ox * sn, ry, D.white, 0, s * (0.35 + k * 0.15));
      }
    }
    addCollider(P.x - 2.1 * Math.cos(ry), P.z + 2.1 * Math.sin(ry), 0.4);
    addCollider(P.x + 2.1 * Math.cos(ry), P.z - 2.1 * Math.sin(ry), 0.4);
  }

  // ---- 📅 倒數大牌：兩條柱 + 頂（塊牌喺 createHubExpansion 畫）----
  {
    const C = RING_SPOTS.countdown;
    const ry = faceHub(C);
    const c = Math.cos(ry);
    const sn = Math.sin(ry);
    for (const s of [-1, 1]) {
      const x = C.x + s * 3.6 * c;
      const z = C.z - s * 3.6 * sn;
      kit.box(0.5, 6.4, 0.5, x, 3.2, z, ry, D.rail);
      kit.ico(0.3, x, 6.7, z, D.starGlow, 1, 0);
      addCollider(x, z, 0.4);
    }
    kit.box(7.8, 3.6, 0.2, C.x - sn * 0.14, 4.0, C.z - c * 0.14, ry, look(0x3e2723, { r: 0.8 }));
    kit.box(8.1, 0.25, 0.4, C.x, 5.95, C.z, ry, D.red);
  }
  kit.setLift(0);
}

// 面向 Hub 中間嘅角度（group 嘅 +z = 前面）
const faceHub = (P) => Math.atan2(R.cx - P.x, R.cz - P.z);
const WORKBENCHES = [[56, 60, 0.8], [38, 58, -0.6]];

// ======================== ❄️ Season Pass 大牌（由 xmasSquare.js 抄過嚟；Christmas Hall 冇咗）========================
export function buildRingSeasonBoard(root) {
  const B = RING_SPOTS.seasonBoard;
  const g = new THREE.Group();
  g.position.set(B.x, 0, B.z);
  g.rotation.y = faceHub(B) + PI;
  root.add(g);
  const ice = M(0x81d4fa, { roughness: 0.3, metalness: 0.2 });
  for (const s of [-1, 1]) {
    add(g, rbox(0.5, 4.6, 0.5, 0.25), ice, s * 2.3, 2.3, 0);
    add(g, new THREE.OctahedronGeometry(0.42, 0), GLOW(0xe1f5fe, 1.6), s * 2.3, 4.9, 0, false);
  }
  add(g, rbox(5.0, 2.6, 0.3, 0.12), M(0x0d47a1), 0, 3.0, 0);
  const sign = makeSign([{ text: '❄️ SEASON PASS', size: 0.4 }, { text: '30 tiers of rewards!', size: 0.24 }, { text: 'Press E', size: 0.22 }], 4.6, 2.2, THEMES.ice);
  sign.position.set(0, 3.0, -0.17);
  sign.rotation.y = PI;
  g.add(sign);
  g.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const p = new THREE.Vector3(s * 2.3, 0, 0).applyMatrix4(g.matrixWorld);
    addCollider(p.x, p.z, 0.4);
  }
}

// ======================== 🧝 小精靈 ========================
const ELF_LINES = [
  '🧝 Ho ho! Santa needs SO many presents this year!',
  '🎄 I put the star on top of the big tree. Did you see it?',
  '🚂 The Jolly Train comes every hour at :25. All aboard!',
  '🥚🪽 Psst… try the Fly for Eggs portal! It is a whole other game!',
  '🎰 Spin the Santa RNG Machine for Christmas pets!',
  '😈 Careful near the Krampus portal… brrr.',
  '🌟 Something sparkly is coming to the star plaza…',
  '🔨 Tap tap tap! Wrapping presents is hard work!',
];
const ELF_COLORS = [0x2e7d32, 0xc62828, 0x1565c0, 0x6a1b9a, 0xef6c00];
function buildElf(k) {
  const g = new THREE.Group();
  const mats = new Map();
  const mat = (c) => {
    if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
    return mats.get(c);
  };
  const box = (parent, w, h, d, c, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
    m.position.set(x, y, z);
    m.castShadow = false; // 細細隻，唔投影（少啲 draw call）
    parent.add(m);
    return m;
  };
  const suit = ELF_COLORS[k % ELF_COLORS.length];
  const hat = ELF_COLORS[(k + 1) % ELF_COLORS.length];
  const legs = [-1, 1].map((s) => {
    const p = new THREE.Group();
    p.position.set(s * 0.13, 0.5, 0);
    box(p, 0.18, 0.38, 0.2, 0xf5f5f5, 0, -0.2, 0); // 白白條紋襪（簡單：白色）
    box(p, 0.2, 0.12, 0.3, 0x3e2723, 0, -0.44, 0.04); // 鞋
    const tip = box(p, 0.08, 0.08, 0.1, 0xffd54f, 0, -0.4, 0.22); // 尖鞋頭（金鈴）
    tip.rotation.x = 0.3;
    g.add(p);
    return p;
  });
  box(g, 0.5, 0.5, 0.34, suit, 0, 0.78, 0); // 身
  box(g, 0.52, 0.08, 0.36, 0x212121, 0, 0.62, 0); // 皮帶
  box(g, 0.12, 0.1, 0.38, 0xffd54f, 0, 0.62, 0); // 金扣
  box(g, 0.56, 0.1, 0.4, 0xffffff, 0, 1.04, 0); // 白領
  const arms = [-1, 1].map((s) => {
    const p = new THREE.Group();
    p.position.set(s * 0.33, 0.98, 0);
    box(p, 0.14, 0.4, 0.16, suit, 0, -0.2, 0);
    box(p, 0.13, 0.1, 0.14, 0xffcc99, 0, -0.44, 0);
    g.add(p);
    return p;
  });
  const head = new THREE.Group();
  head.position.set(0, 1.1, 0);
  g.add(head);
  box(head, 0.4, 0.38, 0.36, 0xffcc99, 0, 0.2, 0);
  for (const s of [-1, 1]) {
    const ear = box(head, 0.06, 0.18, 0.08, 0xffcc99, s * 0.23, 0.24, 0);
    ear.rotation.z = -s * 0.7;
    box(head, 0.06, 0.06, 0.02, 0x1a1a1a, s * 0.09, 0.24, 0.185); // 眼
  }
  box(head, 0.08, 0.04, 0.02, 0xd84343, 0, 0.12, 0.185); // 口
  box(head, 0.44, 0.08, 0.4, 0xffffff, 0, 0.42, 0); // 帽邊
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 4), mat(hat));
  cone.position.set(0, 0.72, -0.04);
  cone.rotation.set(-0.35, PI / 4, 0);
  head.add(cone);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat(0xffffff));
  pom.position.set(0, 0.95, -0.15);
  head.add(pom);
  g.scale.setScalar(1.15);
  return { g, legs, arms, head };
}
// 行嘅路（世界座標，來回行）；working = 企喺工作枱前面做嘢
const ELF_PATHS = [
  { pts: [[40.6, 22.5], [40.6, 29.5]], speed: 1.2 },
  { pts: [[35.5, 61], [42, 62.5], [50, 63.5], [57, 55]], speed: 1.3 },
  { pts: [[45, -11.5], [54, -11.5]], speed: 1.1 },
  { work: WORKBENCHES[0] },
  { work: WORKBENCHES[1] },
];

// ======================== 會郁嘅：倒數牌、傳送門漩渦、小精靈 ========================
export function createHubExpansion({ scene, play = () => {} }) {
  const live = new THREE.Group();
  live.name = 'hubExpansionLive';
  scene.add(live);

  // ---- 📅 倒數大牌 ----
  const C = RING_SPOTS.countdown;
  const cd = dynamicSign(7.4, 3.3);
  cd.mesh.position.set(C.x, DECK_Y + 4.0, C.z);
  cd.mesh.rotation.y = faceHub(C);
  live.add(cd.mesh);
  const fmt = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    return d > 0 ? `${d}d ${h}h ${m}m ${String(ss).padStart(2, '0')}s` : `${h}h ${m}m ${String(ss).padStart(2, '0')}s`;
  };
  const countdownLines = (now = new Date()) => {
    const y = now.getFullYear();
    const eve = new Date(y, 11, 24);
    const xmas = new Date(y, 11, 25);
    const eveLine = now < eve ? `🎄 Christmas Eve in ${fmt(eve - now)}` : now < xmas ? "🎄 It's Christmas Eve!" : now.getMonth() === 11 ? '🎄 Merry Christmas!' : `🎄 Christmas Eve in ${fmt(new Date(y, 11, 24) - now)}`;
    const sunday = new Date(y, now.getMonth(), now.getDate() + ((7 - now.getDay()) % 7));
    const aaLine = now.getDay() === 0 ? '📢 Admin Abuse is TODAY! (Sunday)' : `📢 Next Admin Abuse in ${fmt(sunday - now)}`;
    const ny = new Date(Math.max(2027, y + (now.getMonth() === 11 ? 1 : 0)), 0, 1);
    const nyLine = y >= 2027 && now.getMonth() < 11 ? `🎆 Happy ${y}!` : `🎆 ${ny.getFullYear()} in ${fmt(ny - now)}`;
    return [
      { text: '⏰ COUNTDOWN', size: 0.16, color: '#ffeb3b' },
      { text: eveLine, size: 0.12 },
      { text: aaLine, size: 0.11 },
      { text: nyLine, size: 0.12 },
    ];
  };
  let cdT = 0;

  // ---- 🥚🪽 Fly for Eggs：漩渦 + 牌 ----
  const P = RING_SPOTS.flyForEggs;
  const swirlTex = (() => {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grd.addColorStop(0, '#fffde7');
    grd.addColorStop(0.4, '#81d4fa');
    grd.addColorStop(1, '#0d47a1');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    g.translate(s / 2, s / 2);
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.lineWidth = 5;
    for (let arm = 0; arm < 4; arm++) {
      g.beginPath();
      for (let t = 0; t < 1; t += 0.02) {
        const a = arm * (PI / 2) + t * PI * 2.2;
        const r = t * s * 0.48;
        if (t === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.75, 32), new THREE.MeshBasicMaterial({ map: swirlTex, side: THREE.DoubleSide, toneMapped: false }));
  swirl.position.set(P.x, DECK_Y + 2.45, P.z);
  swirl.rotation.y = faceHub(P);
  live.add(swirl);
  const flySign = makeSign([{ text: '🥚🪽 FLY FOR EGGS', size: 0.34 }, { text: 'A whole other game! Walk in + press E', size: 0.17 }], 4.6, 1.2, THEMES.blue);
  flySign.position.set(P.x, DECK_Y + 6.0, P.z);
  flySign.rotation.y = faceHub(P);
  live.add(flySign);

  // ---- 🌟 Festive Star 廣場牌 ----
  {
    const F = FESTIVE_STAR_SPOT;
    const sg = makeSign([{ text: '🌟 FESTIVE STAR PLAZA', size: 0.32 }, { text: 'Something sparkly lands here…', size: 0.18 }], 4.8, 1.2, THEMES.purple);
    const a = angOf(F.x, F.z);
    const [sx, sz] = [F.x - Math.cos(a) * (F.r + 1.6), F.z - Math.sin(a) * (F.r + 1.6)];
    sg.position.set(sx, DECK_Y + 2.4, sz);
    sg.rotation.y = Math.atan2(R.cx - sx, R.cz - sz);
    live.add(sg);
  }

  // ---- 🧝 小精靈 ----
  const elves = ELF_PATHS.map((path, k) => {
    const e = buildElf(k);
    live.add(e.g);
    queueMotionMerge(e.g, null, { rig: true, joints: 'groups', maxTries: 40 });
    const st = { e, path, seg: 0, t: hash01(k, 3), dir: 1, name: ['Jingle', 'Tinsel', 'Sprout', 'Pip', 'Holly'][k], line: k };
    if (path.work) {
      const [x, z, ry] = path.work;
      e.g.position.set(x - Math.sin(ry) * 1.1, DECK_Y, z - Math.cos(ry) * 1.1);
      e.g.rotation.y = ry;
    }
    return st;
  });
  const talk = createTalk({ scene, play, anchor: () => (talkTo ? talkTo.e.g.position.clone().add(new THREE.Vector3(0, 2.4, 0)) : null) });
  let talkTo = null;
  const nearElf = (pos, r = 2.8) => {
    let best = null;
    let bd = r;
    for (const el of elves) {
      const d = Math.hypot(pos.x - el.e.g.position.x, pos.z - el.e.g.position.z);
      if (d < bd) {
        bd = d;
        best = el;
      }
    }
    return best;
  };

  return {
    interaction(pos) {
      if (pos.y < DECK_Y + 0.5) return null; // 淨係喺大木板地上面先得（下面係地面）
      // 🥚🪽 Fly for Eggs
      if (Math.hypot(pos.x - P.x, pos.z - P.z) < 3.4) {
        return {
          prompt: '<kbd>E</kbd> 🥚🪽 Go play Fly for Eggs? (saves first)',
          action: () => {
            try {
              save();
            } catch {
              // 存唔到都照去
            }
            play('magic');
            setTimeout(() => (window.location.href = FLY_FOR_EGGS_URL), 250);
          },
        };
      }
      // 🧝 小精靈
      if (talk.on && talkTo) {
        if (talk.lineDone() && talk.atLast()) return { prompt: `<kbd>E</kbd> 👋 Bye, ${talkTo.name}!`, action: () => { talk.end(); talkTo = null; } };
        return { prompt: '<kbd>E</kbd> 💬 Next', action: () => talk.next() };
      }
      const el = nearElf(pos);
      if (el) {
        return {
          prompt: `<kbd>E</kbd> 🧝 Talk to ${el.name} the Elf`,
          action: () => {
            talkTo = el;
            el.line = (el.line + 3) % ELF_LINES.length;
            talk.start([`${el.name}: ${ELF_LINES[el.line]}`]);
          },
        };
      }
      return null;
    },
    update(dt, time, camPos) {
      if (talk.on && camPos && talkTo && Math.hypot(camPos.x - talkTo.e.g.position.x, camPos.z - talkTo.e.g.position.z) > 7) {
        talk.end();
        talkTo = null;
      }
      talk.update(dt);
      const near = !camPos || Math.hypot(camPos.x - R.cx, camPos.z - R.cz) < R.r1 + 60;
      cdT -= dt;
      if (cdT <= 0 && near) {
        cdT = 1;
        cd.draw(THEMES.red, countdownLines());
      }
      if (!near) return;
      swirl.rotation.z = -time * 1.2;
      for (const el of elves) {
        const { e, path } = el;
        if (path.work) {
          const k = Math.sin(time * 6 + el.line);
          e.arms[1].rotation.x = -1.2 + k * 0.5; // 敲敲敲
          e.arms[0].rotation.x = -0.6;
          e.head.rotation.x = 0.25;
          continue;
        }
        if (talkTo === el) {
          for (const p of [...e.legs, ...e.arms]) p.rotation.x *= 0.8;
          continue;
        }
        const a = path.pts[el.seg];
        const b = path.pts[el.seg + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        el.t += (dt * path.speed * el.dir) / len;
        if (el.t > 1) {
          if (el.seg + 2 < path.pts.length) {
            el.seg++;
            el.t = 0;
          } else {
            el.t = 1;
            el.dir = -1;
          }
        } else if (el.t < 0) {
          if (el.seg > 0) {
            el.seg--;
            el.t = 1;
          } else {
            el.t = 0;
            el.dir = 1;
          }
        }
        const p0 = path.pts[el.seg];
        const p1 = path.pts[el.seg + 1];
        e.g.position.set(p0[0] + (p1[0] - p0[0]) * el.t, DECK_Y + Math.abs(Math.sin(time * 9)) * 0.05, p0[1] + (p1[1] - p0[1]) * el.t);
        e.g.rotation.y = Math.atan2((p1[0] - p0[0]) * el.dir, (p1[1] - p0[1]) * el.dir);
        const sw = Math.sin(time * 9 + el.line) * 0.6;
        e.legs[0].rotation.x = sw;
        e.legs[1].rotation.x = -sw;
        e.arms[0].rotation.x = -sw;
        e.arms[1].rotation.x = sw;
      }
    },
  };
}
