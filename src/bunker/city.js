// 🏙️ FROZEN CITY（Issue #33，小朋友 2026-12-05：「you arrive in a abandoned frozen city with tons of ice monsters …
//   reach to the safe zone by looting chests … 1km easy 5km medium and 10km hard … please make the map big and you can go in
//   broke(n) buildings, shops and raid stuff, lots (of) chests」）
//
// 一條好長嘅大街（-z = 向前），兩邊係入得去嘅大廈、店舖、貨倉、廢墟、停車場、廣場；每 CHUNK 米一段，跑到邊起到邊（固定 seed）
//   🚉 起點（z0 → z0 + 60）：Jolly Train 月台（路軌沿 x）、有蓋月台、「SAFE ZONE ➜ x km」大牌
//   🏢 大廈：1–3 層入得去（門口、樓梯、上面幾層），頂樓用外面嘅鐵梯（climb: true）爬上天台；天台有時有箱
//   🔫 槍舖（weapon 箱）、✚ 藥房（med）、🛒 超市（food）、📦 貨倉（ammo）、🏨 酒店／☕ Cafe／🏢 住宅（chest）
//   🚗 車（有啲冰封咗）、巴士、警車、軍車、路障、沙包、燒緊嘅油桶、冰晶、冰柱、雪堆、街燈、紅綠燈、十字路口
//   ⛑️ 終點：軍營大閘 + 探射燈塔 → 綠色 Safe Zone（直升機、帳篷、營火、綠光柱）
// 用法同 API：src/bunker/API.md 第 1 節。美術工具：src/bunker/cityArt.js
//
// 俾 bunker.js：
//   city.start = { x, y, z, rotY }   ← 落車企喺度（月台上面，望住 -z）
//   city.trainStop = { x, y, z, axis: 'x' } ← 火車停喺邊（路軌沿 x）
//   city.atmosphere = { fog, near, far, sky } ← 建議嘅霧／天空顏色
//   boss 箱：chest.kind === 'boss' 一開始 chest.locked = true；打低嗰段嘅 Boss 之後 bunker.js 設 chest.locked = false
//   梯（climb 箱）嘅頂 = 天台 + 0.3：爬到腳高過 box.y1 就向前推一下，就會企上天台

import * as THREE from 'three';
import { CITY, CHUNK, RUN_MODES, finishZ as finishZOf } from './shape.js';
import { raycastBoxes } from './collide.js';
import {
  rng, Builder, cityMaterials, disposeCityMaterials, textSign, PALETTE, SNOW, CONCRETE, DARK, RUST,
  car, tree, icicleRow, crystals, snowMound, streetLamp, jersey, sandbags, fireBarrel, chainFence,
} from './cityArt.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const CX = CITY.x;
const HW = CITY.halfW; // 70
const ROAD = 12; // 馬路半闊
const WALK = 16; // 行人路外邊
const FRONT = 17; // 大廈前面（離中線）
const FH = 4; // 一層幾高
const T = 0.35; // 牆厚
const PI = Math.PI;
const AHEAD = 4; // 前面起幾多段（2026-12-06「too laggy」：6 → 4；霧 + 鏡頭 far 大約 200 米，再遠都睇唔到）
const BEHIND = 2; // 後面留幾多段

// ---------------- 📦 物資箱模型 ----------------
const CHEST_LOOK = {
  chest: { w: 1.25, d: 0.78, h: 0.62, lidH: 0.26, body: 0x7b5233, band: 0x3a3f46, lid: 0x8a5d3b, gem: 0xffc44d },
  ammo: { w: 1.15, d: 0.6, h: 0.5, lidH: 0.16, body: 0x4b5d3a, band: 0x2e3a24, lid: 0x55683f, gem: 0x9cff57, stripe: 0xe6c229 },
  med: { w: 0.95, d: 0.62, h: 0.55, lidH: 0.18, body: 0xeeeeee, band: 0xbfbfbf, lid: 0xf6f6f6, gem: 0xff4d4d, cross: 0xd32f2f },
  food: { w: 1.0, d: 0.62, h: 0.58, lidH: 0.18, body: 0x2f7fc1, band: 0x1f5a8a, lid: 0xf1f1f1, gem: 0x6ee7ff },
  weapon: { w: 1.6, d: 0.58, h: 0.38, lidH: 0.16, body: 0x23262b, band: 0xe0782a, lid: 0x2b2f35, gem: 0xff6a2a },
  boss: { w: 1.7, d: 1.05, h: 0.85, lidH: 0.35, body: 0x5fb6f0, band: 0xe8f6ff, lid: 0x7fcaff, gem: 0x9ff3ff },
};
function chestModel(B, mats, kind, x, y, z, rotY) {
  const L = CHEST_LOOK[kind] || CHEST_LOOK.chest;
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const put = (geo, lx, ly, lz, color, key = 'solid') => B.geo(key, geo, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, rotY, color);
  put(new THREE.BoxGeometry(L.w, L.h, L.d), 0, L.h / 2, 0, L.body);
  for (const k of [-1, 1]) put(new THREE.BoxGeometry(0.08, L.h + 0.02, L.d + 0.02), k * (L.w / 2 - 0.18), L.h / 2, 0, L.band, 'metal');
  if (L.stripe) put(new THREE.BoxGeometry(L.w * 0.5, 0.1, 0.02), 0, L.h * 0.55, -L.d / 2 - 0.01, L.stripe);
  if (L.cross) {
    put(new THREE.BoxGeometry(0.3, 0.1, 0.02), 0, L.h * 0.55, -L.d / 2 - 0.01, L.cross);
    put(new THREE.BoxGeometry(0.1, 0.3, 0.02), 0, L.h * 0.55, -L.d / 2 - 0.01, L.cross);
  }
  if (kind === 'boss') for (const k of [-1, 1]) put(new THREE.OctahedronGeometry(0.22, 0), k * (L.w / 2 + 0.1), L.h * 0.6, 0, 0xbff4ff, 'crystal');
  // 蓋（自己一個 Group：鉸位喺後面頂；+rotation.x = 打開）
  const pivot = new THREE.Group();
  pivot.position.set(x + (L.d / 2) * s, y + L.h, z + (L.d / 2) * c);
  pivot.rotation.order = 'YXZ';
  pivot.rotation.y = rotY;
  const parts = [];
  const add = (geo, lx, ly, lz, color) => {
    geo.translate(lx, ly, lz);
    const n = geo.attributes.position.count;
    const col = new THREE.Color(color);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    parts.push(geo);
  };
  add(new THREE.BoxGeometry(L.w + 0.04, L.lidH, L.d + 0.04), 0, L.lidH / 2, -L.d / 2, L.lid);
  add(new THREE.BoxGeometry(L.w + 0.06, 0.06, L.d + 0.06), 0, L.lidH, -L.d / 2, kind === 'boss' ? 0xffffff : SNOW); // 蓋面積雪
  for (const k of [-1, 1]) add(new THREE.BoxGeometry(0.09, L.lidH + 0.02, L.d + 0.06), k * (L.w / 2 - 0.18), L.lidH / 2, -L.d / 2, L.band);
  if (L.cross) add(new THREE.BoxGeometry(0.35, 0.02, 0.1), 0, L.lidH + 0.04, -L.d / 2, L.cross);
  const lidGeo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  const lid = new THREE.Mesh(lidGeo, mats.solid);
  pivot.add(lid);
  const hw = Math.abs(c) * L.w / 2 + Math.abs(s) * L.d / 2;
  const hd = Math.abs(s) * L.w / 2 + Math.abs(c) * L.d / 2;
  B.solid({ x0: x - hw, x1: x + hw, y0: y, y1: y + L.h + L.lidH, z0: z - hd, z1: z + hd });
  return { pivot, top: y + L.h + L.lidH };
}

// ---------------- 牆（有門／窗窿） ----------------
// 沿 z 嘅牆：x 固定範圍 [x0,x1]；gaps = [{ a, b, ya, yb, glass }]（z 範圍）
function wallZ(B, key, x0, x1, y0, y1, za, zb, gaps, color) {
  const gs = [...gaps].sort((p, q) => p.a - q.a);
  let cur = za;
  const seg = (a, b, ya, yb) => b - a > 0.02 && yb - ya > 0.02 && B.box(key, x0, x1, ya, yb, a, b, color, { unit: 4, uOff: a / 4 });
  for (const g of gs) {
    seg(cur, g.a, y0, y1);
    seg(g.a, g.b, y0, g.ya);
    seg(g.a, g.b, g.yb, y1);
    if (g.glass) B.box('ice', x0 + (x1 - x0) * 0.4, x1 - (x1 - x0) * 0.4, g.ya, g.yb, g.a, g.b, 0xbfe6ff, { glass: true });
    cur = g.b;
  }
  seg(cur, zb, y0, y1);
}
// 沿 x 嘅牆：z 固定範圍 [z0,z1]；gaps = x 範圍
function wallX(B, key, z0, z1, y0, y1, xa, xb, gaps, color) {
  const gs = [...gaps].sort((p, q) => p.a - q.a);
  let cur = xa;
  const seg = (a, b, ya, yb) => b - a > 0.02 && yb - ya > 0.02 && B.box(key, a, b, ya, yb, z0, z1, color, { unit: 4, uOff: a / 4 });
  for (const g of gs) {
    seg(cur, g.a, y0, y1);
    seg(g.a, g.b, y0, g.ya);
    seg(g.a, g.b, g.yb, y1);
    if (g.glass) B.box('ice', g.a, g.b, g.ya, g.yb, z0 + (z1 - z0) * 0.4, z1 - (z1 - z0) * 0.4, 0xbfe6ff, { glass: true });
    cur = g.b;
  }
  seg(cur, xb, y0, y1);
}
// 矩形減去一個窿 → 最多 4 塊
function rectMinus(r, h) {
  if (!h || h.x1 <= r.x0 || h.x0 >= r.x1 || h.z1 <= r.z0 || h.z0 >= r.z1) return [r];
  const out = [];
  const hx0 = Math.max(h.x0, r.x0), hx1 = Math.min(h.x1, r.x1), hz0 = Math.max(h.z0, r.z0), hz1 = Math.min(h.z1, r.z1);
  if (hz0 > r.z0) out.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: hz0 });
  if (hz1 < r.z1) out.push({ x0: r.x0, x1: r.x1, z0: hz1, z1: r.z1 });
  if (hx0 > r.x0) out.push({ x0: r.x0, x1: hx0, z0: hz0, z1: hz1 });
  if (hx1 < r.x1) out.push({ x0: hx1, x1: r.x1, z0: hz0, z1: hz1 });
  return out;
}

// ---------------- 🏢 大廈 ----------------
const KIND_INFO = {
  apartment: { sign: 7, floors: [2, 3], extra: [0, 4], depth: [18, 28], chest: ['chest', 'chest', 'food', 'med'] },
  hotel: { sign: 4, floors: [3, 3], extra: [1, 5], depth: [20, 28], chest: ['chest', 'chest', 'med'] },
  cafe: { sign: 5, floors: [1, 2], extra: [0, 2], depth: [16, 22], chest: ['food', 'chest'] },
  gunshop: { sign: 0, floors: [1, 2], extra: [0, 2], depth: [18, 24], chest: ['weapon', 'ammo'] },
  pharmacy: { sign: 1, floors: [1, 2], extra: [0, 2], depth: [16, 22], chest: ['med', 'med'] },
  market: { sign: 2, floors: [1, 1], extra: [0, 1], depth: [22, 30], chest: ['food', 'food', 'chest'] },
};

function building(ctx, side, zMin, zMax, kind) {
  const { B, r, mats } = ctx;
  const info = KIND_INFO[kind];
  const depth = r.int(info.depth[0], info.depth[1]);
  const floors = r.int(info.floors[0], info.floors[1]);
  const extra = r.int(info.extra[0], info.extra[1]);
  const fx = CX + side * FRONT;
  const X = (u0, u1) => {
    const a = fx + side * u0, b = fx + side * u1;
    return a < b ? [a, b] : [b, a];
  };
  const color = r.pick(PALETTE.facade);
  const H = (floors + extra) * FH + 0.4; // 天台面
  const occ = []; // 擺咗嘢嘅地方 { u0, u1, z0, z1, f }
  const floorCol = { apartment: 0x7a6650, hotel: 0x6d4a4a, cafe: 0x8a6a4a, gunshop: 0x4a4e55, pharmacy: 0xd9dee2, market: 0xb8bcc0 }[kind];

  // 門口
  const dz = r.range(zMin + 3.5, zMax - 3.5);
  const door = { a: dz - 1.25, b: dz + 1.25, ya: 0, yb: 3.0 };
  const shopFront = kind !== 'apartment' && kind !== 'hotel';
  // 樓梯（後面）
  const laneA = [depth - T - 3.4, depth - T - 1.8];
  const laneB = [depth - T - 1.8, depth - T - 0.2];
  const s0 = zMin + T + 1.4;
  occ.push({ u0: laneA[0] - 0.4, u1: depth, z0: zMin, z1: s0 + 6.4, f: -1 });
  occ.push({ u0: 0, u1: 3.2, z0: dz - 2, z1: dz + 2, f: 0 });
  ctx.debug.push({ kind, side, zMin, zMax, depth, floors, extra, H, s0, laneA, laneB, fx });

  for (let f = 0; f < floors; f++) {
    const y0 = f * FH;
    const y1 = y0 + FH;
    // 前牆（向街）
    const gaps = [];
    if (f === 0) {
      gaps.push(door);
      if (shopFront) {
        if (door.a - (zMin + 1) > 1.5) gaps.push({ a: zMin + 1, b: door.a - 0.6, ya: 0.9, yb: 3.0, glass: true });
        if (zMax - 1 - (door.b + 0.6) > 1.5) gaps.push({ a: door.b + 0.6, b: zMax - 1, ya: 0.9, yb: 3.0, glass: true });
      }
    }
    const [fx0, fx1] = X(0, T);
    wallZ(B, 'facade', fx0, fx1, y0, y1, zMin, zMax, gaps, color);
    // 後牆
    const [bx0, bx1] = X(depth - T, depth);
    wallZ(B, 'facade', bx0, bx1, y0, y1, zMin, zMax, [], color);
    // 兩邊（有時有側門通後巷）
    const [sx0, sx1] = X(T, depth - T);
    const sideDoor = f === 0 && r.chance(0.5) ? [{ a: (sx0 + sx1) / 2 - 1.1, b: (sx0 + sx1) / 2 + 1.1, ya: 0, yb: 2.8 }] : [];
    wallX(B, 'facade', zMin, zMin + T, y0, y1, sx0, sx1, f === 0 ? [] : [], color);
    wallX(B, 'facade', zMax - T, zMax, y0, y1, sx0, sx1, sideDoor, color);
    // 地板
    const [ix0, ix1] = X(T, depth - T);
    const inner = { x0: ix0, x1: ix1, z0: zMin + T, z1: zMax - T };
    if (f === 0) {
      B.box('solid', ix0, ix1, 0, 0.04, inner.z0, inner.z1, floorCol, { col: false });
    } else {
      // 樓板：減去下面條樓梯嘅窿
      const lane = f === 1 ? laneA : laneB;
      const [hx0, hx1] = X(lane[0], lane[1]);
      const hole = f === 1 ? { x0: hx0, x1: hx1, z0: s0 + 1.0, z1: s0 + 4.8 } : { x0: hx0, x1: hx1, z0: s0, z1: s0 + 3.8 };
      for (const p of rectMinus(inner, hole)) B.box('solid', p.x0, p.x1, y0 - 0.3, y0, p.z0, p.z1, floorCol);
      // 欄杆（圍住個窿）
      const rail = 0x5b6168;
      const edgeU = lane[0];
      const [rx0, rx1] = X(edgeU - 0.08, edgeU);
      B.box('metal', rx0, rx1, y0, y0 + 1.0, hole.z0, hole.z1, rail);
      if (f === 1) {
        const [ax0, ax1] = X(lane[0], lane[1]);
        B.box('metal', ax0, ax1, y0, y0 + 1.0, hole.z0 - 0.08, hole.z0, rail);
        const [bx0r, bx1r] = X(lane[1], lane[1] + 0.08);
        if (floors < 3) B.box('metal', bx0r, bx1r, y0, y0 + 1.0, hole.z0, hole.z1, rail); // 冇第二條樓梯：另一邊都要欄杆
      } else {
        const [ax0, ax1] = X(lane[0], lane[1]);
        B.box('metal', ax0, ax1, y0, y0 + 1.0, hole.z1, hole.z1 + 0.08, rail);
      }
    }
    // 天花燈（店舖着；住宅一半一半）
    if (shopFront || r.chance(0.5)) {
      const n = Math.max(1, Math.floor((zMax - zMin) / 7));
      for (let i = 0; i < n; i++) {
        const lz = zMin + (i + 0.5) * ((zMax - zMin) / n);
        const [lx0, lx1] = X(depth * 0.3, depth * 0.3 + 1.6);
        B.box(r.chance(0.8) ? 'glow' : 'solid', lx0, lx1, y1 - 0.38, y1 - 0.3, lz - 0.3, lz + 0.3, kind === 'pharmacy' ? 0xeafff2 : 0xfff3d6, { col: false });
      }
    }
  }
  // 🪜 樓梯
  const step = (lane, i, yBase, dir) => {
    const [x0, x1] = X(lane[0], lane[1]);
    const za = dir > 0 ? s0 + i * 0.6 : s0 + 4.8 - (i + 1) * 0.6;
    B.box('solid', x0, x1, yBase, yBase + (i + 1) * 0.5, za, za + 0.6, i % 2 ? 0x6f6a64 : 0x77726b);
  };
  if (floors >= 2) for (let i = 0; i < 8; i++) step(laneA, i, 0, 1);
  if (floors >= 3) for (let i = 0; i < 8; i++) step(laneB, i, FH, -1);

  // 上面唔入得嘅樓層（實心）
  const E = floors * FH;
  if (extra > 0) {
    const [ex0, ex1] = X(0, depth);
    const [cx0, cx1] = X(T, depth - T);
    B.box('solid', cx0, cx1, E - 0.3, E, zMin + T, zMax - T, 0x5d6166); // 天花（唔好見到外牆窗）
    B.box('facade', ex0, ex1, E, H - 0.4, zMin, zMax, color, { unit: 4, uOff: zMin / 4 });
  }
  // 天台
  {
    const [rx0, rx1] = X(0, depth);
    B.box('solid', rx0, rx1, H - 0.4, H, zMin, zMax, 0x6e7378);
    B.box('solid', rx0, rx1, H, H + 0.14, zMin, zMax, SNOW, { col: false });
    // 女兒牆（梯嗰度留窿）
    const par = 0x8d9298;
    const [p0, p1] = X(0, 0.3);
    B.box('solid', p0, p1, H, H + 0.9, zMin, zMax, par);
    const [q0, q1] = X(depth - 0.3, depth);
    B.box('solid', q0, q1, H, H + 0.9, zMin, zMax, par);
    const [ladA, ladB] = X(1.2, 2.8);
    const [w0, w1] = X(0.3, depth - 0.3);
    wallX(B, 'solid', zMin, zMin + 0.3, H, H + 0.9, w0, w1, [{ a: ladA, b: ladB, ya: H, yb: H + 0.9 }], par);
    B.box('solid', w0, w1, H, H + 0.9, zMax - 0.3, zMax, par);
    // 天台：冷氣機、水塔、天線、有時有箱
    for (let i = 0; i < r.int(1, 3); i++) {
      const u = r.range(3, depth - 4), zz = r.range(zMin + 2, zMax - 2);
      const [a0, a1] = X(u, u + 1.6);
      B.box('metal', a0, a1, H, H + 1.1, zz - 0.7, zz + 0.7, 0x9aa0a6);
      B.box('solid', a0, a1, H + 1.1, H + 1.2, zz - 0.7, zz + 0.7, SNOW, { col: false });
    }
    if (r.chance(0.35)) {
      const u = depth * 0.6, zz = (zMin + zMax) / 2;
      const [wx] = X(u, u);
      for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box('metal', wx + ox * 1.2 - 0.1, wx + ox * 1.2 + 0.1, H, H + 3, zz + oz * 1.2 - 0.1, zz + oz * 1.2 + 0.1, 0x4a4f55, { col: false });
      B.geo('solid', new THREE.CylinderGeometry(1.7, 1.7, 2.6, 12), wx, H + 4.3, zz, 0, 0x7a5a42);
      B.geo('solid', new THREE.ConeGeometry(1.9, 1.0, 12), wx, H + 6.1, zz, 0, SNOW);
      B.solid({ x0: wx - 1.7, x1: wx + 1.7, y0: H + 3, y1: H + 5.6, z0: zz - 1.7, z1: zz + 1.7 });
    }
    if (r.chance(0.45)) {
      const [cx0, cx1] = X(depth * 0.45, depth * 0.45);
      ctx.chest(r.pick(['chest', 'ammo', 'weapon']), cx0, H, r.range(zMin + 2.5, zMax - 2.5), r.pick([0, PI / 2, PI, -PI / 2]));
    }
    // 向街嗰邊嘅冰柱
    const [ex] = X(-0.05, -0.05);
    icicleRow(B, r, ex, zMin + 0.3, ex, zMax - 0.3, H - 0.4, 1.4);
  }
  // 🪜 外面鐵梯（側牆 zMin 外面，貼近街）
  {
    const [lx0, lx1] = X(1.4, 2.6);
    const top = H + 0.3;
    B.solid({ x0: lx0, x1: lx1, y0: 0, y1: top, z0: zMin - 0.35, z1: zMin, climb: true });
    for (const lx of [lx0 + 0.05, lx1 - 0.05]) B.box('metal', lx - 0.05, lx + 0.05, 0, top + 0.9, zMin - 0.3, zMin - 0.2, 0x5a6068, { col: false });
    for (let y = 0.35; y < top; y += 0.4) B.box('metal', lx0, lx1, y, y + 0.05, zMin - 0.28, zMin - 0.22, 0x6a7078, { col: false });
  }
  // 招牌 + 檐篷
  {
    const face = side > 0 ? 'x-' : 'x+';
    const sx = fx - side * 0.06;
    const w = Math.min(zMax - zMin - 2, 8);
    B.sign(info.sign, sx, 3.75, (zMin + zMax) / 2, w, w / 8, face);
    if (shopFront) {
      const [a0, a1] = [Math.min(fx, fx - side * 1.6), Math.max(fx, fx - side * 1.6)];
      const stripe = r.pick([0xc0392b, 0x2e86c1, 0x27ae60, 0xd35400]);
      for (let zz = zMin + 0.5, k = 0; zz < zMax - 0.5; zz += 1, k++) B.box('solid', a0, a1, 3.05, 3.25, zz, Math.min(zz + 1, zMax - 0.5), k % 2 ? 0xf2f2f2 : stripe, { col: false });
      B.box('solid', a0, a1, 3.25, 3.4, zMin + 0.5, zMax - 0.5, SNOW, { col: false });
      const ex = fx - side * 1.6;
      icicleRow(B, r, ex, zMin + 0.6, ex, zMax - 0.6, 3.05, 0.8);
    }
  }

  // ---- 入面嘅嘢 ----
  const prop = (u0, u1, z0, z1, f, h, col, key = 'solid', opts = {}) => {
    const [a, b] = X(u0, u1);
    const y0 = f * FH + (opts.lift || 0);
    B.box(key, a, b, y0, y0 + h, z0, z1, col, { col: opts.col !== false });
    if (opts.occ !== false) occ.push({ u0, u1, z0, z1, f });
  };
  const free = (u0, u1, z0, z1, f, m = 0.6) => !occ.some((o) => (o.f === f || o.f === -1) && u0 < o.u1 + m && u1 > o.u0 - m && z0 < o.z1 + m && z1 > o.z0 - m);
  const placeChest = (ck, f) => {
    for (let k = 0; k < 24; k++) {
      const u = r.range(1.6, depth - 4.4);
      const z = r.range(zMin + 1.4, zMax - 1.4);
      if (!free(u - 0.9, u + 0.9, z - 0.9, z + 0.9, f)) continue;
      occ.push({ u0: u - 0.9, u1: u + 0.9, z0: z - 0.9, z1: z + 0.9, f });
      const [x] = X(u, u);
      const rot = r.pick([0, PI / 2, PI, -PI / 2]);
      ctx.chest(ck, x, f * FH, z, rot);
      return true;
    }
    return false;
  };
  const productColors = [0xd84343, 0x3f8fd8, 0xe6c229, 0x43b05c, 0xf08a24, 0xa95ad6, 0xeeeeee];
  if (kind === 'gunshop') {
    // 櫃位（中間有開口）+ 牆上槍架
    prop(5, 5.8, zMin + 1, dz - 1.5, 0, 1.05, 0x3a2f28);
    prop(5, 5.8, dz + 1.5, zMax - 1, 0, 1.05, 0x3a2f28);
    for (const zz of [zMin + T, zMax - T - 0.3]) {
      prop(6.5, depth - 4.5, Math.min(zz, zz + 0.3), Math.max(zz, zz + 0.3), 0, 2.4, 0x2b2b2e, 'solid', { lift: 0.6, col: false, occ: false });
      for (let u = 7; u < depth - 5; u += 1.2) prop(u, u + 0.9, zz - 0.02, zz + 0.32, 0, 0.12, 0x111214, 'metal', { lift: 1.2 + (Math.floor(u) % 2) * 0.6, col: false, occ: false });
    }
  } else if (kind === 'pharmacy') {
    for (let u = 6; u < depth - 5; u += 3.2) {
      prop(u, u + 0.8, zMin + 2, zMax - 2, 0, 1.8, 0xf0f0f0);
      for (let zz = zMin + 2.2; zz < zMax - 2.2; zz += 0.5) prop(u - 0.05, u + 0.85, zz, zz + 0.35, 0, 0.25, r.pick([0xffffff, 0x9fd8a8, 0xffb3b3, 0xa8d0ff]), 'solid', { lift: r.pick([0.4, 1.0, 1.5]), col: false, occ: false });
    }
    prop(2.5, 3.3, zMin + 1, dz - 1.6, 0, 1.0, 0xdfe6ea);
  } else if (kind === 'market') {
    for (let u = 4; u < depth - 5; u += 3.4) {
      prop(u, u + 1, zMin + 2, zMax - 2.4, 0, 1.9, 0x8d949b);
      for (let zz = zMin + 2.1; zz < zMax - 2.5; zz += 0.45) for (const lift of [0.3, 0.95, 1.55]) if (r.chance(0.75)) prop(u - 0.05, u + 1.05, zz, zz + 0.38, 0, 0.35, r.pick(productColors), 'solid', { lift, col: false, occ: false });
    }
    // 雪櫃（後牆，發藍光）
    prop(depth - T - 4.4, depth - T - 3.6, zMax - 8, zMax - 1, 0, 2.2, 0xdfe5ea);
    prop(depth - T - 4.45, depth - T - 4.4, zMax - 7.8, zMax - 1.2, 0, 1.8, 0x8fdcff, 'glow', { lift: 0.2, col: false, occ: false });
  } else if (kind === 'cafe') {
    for (let k = 0; k < 4; k++) {
      const u = r.range(3, depth - 6), zz = r.range(zMin + 2, zMax - 2);
      if (!free(u - 0.6, u + 0.6, zz - 0.6, zz + 0.6, 0)) continue;
      prop(u - 0.5, u + 0.5, zz - 0.5, zz + 0.5, 0, 0.8, 0x6b4a32);
    }
    prop(depth - 6, depth - 5.2, zMin + 1, zMin + 6, 0, 1.1, 0x4a3426);
  }
  // 住宅 / 樓上：梳化、床、枱
  for (let f = kind === 'apartment' || kind === 'hotel' ? 0 : 1; f < floors; f++) {
    for (let k = 0; k < 3; k++) {
      const u = r.range(2.5, depth - 6), zz = r.range(zMin + 2, zMax - 2);
      const t = r.pick(['sofa', 'bed', 'table']);
      const sz = t === 'bed' ? [2.1, 1.5] : t === 'sofa' ? [0.9, 2.2] : [1.2, 1.2];
      if (!free(u, u + sz[0], zz, zz + sz[1], f)) continue;
      const col = t === 'bed' ? 0xd9d2c4 : t === 'sofa' ? r.pick([0x7b3b3b, 0x3b5b7b, 0x5b6b3b]) : 0x6b4a32;
      prop(u, u + sz[0], zz, zz + sz[1], f, t === 'table' ? 0.8 : 0.6, col);
      if (t === 'bed') prop(u, u + 0.4, zz, zz + sz[1], f, 0.25, 0xffffff, 'solid', { lift: 0.6, col: false, occ: false });
    }
  }
  // 箱
  const want = kind === 'market' ? 3 : kind === 'hotel' ? 3 : floors >= 2 ? 2 : r.int(1, 2);
  for (let k = 0; k < want; k++) placeChest(info.chest[k % info.chest.length], r.int(0, floors - 1));
  // 刷怪點：地下中間
  ctx.spawns.push({ x: X(depth * 0.45, depth * 0.45)[0], z: (zMin + zMax) / 2, tier: 0, inside: true });
}

// 📦 貨倉：一層好高、捲閘、疊高嘅貨箱（爬得上）、彈藥箱
function warehouse(ctx, side, zMin, zMax) {
  const { B, r } = ctx;
  const depth = r.int(22, 32);
  const fx = CX + side * FRONT;
  const X = (u0, u1) => {
    const a = fx + side * u0, b = fx + side * u1;
    return a < b ? [a, b] : [b, a];
  };
  const HWH = 7.5;
  const color = r.pick([0x8a8f78, 0x7d8a96, 0x9b7a62, 0x6f7a6f]);
  const dz = (zMin + zMax) / 2 + r.range(-2, 2);
  const [fx0, fx1] = X(0, T);
  wallZ(B, 'facade', fx0, fx1, 0, HWH, zMin, zMax, [{ a: dz - 2.6, b: dz + 2.6, ya: 0, yb: 4.6 }], color);
  // 捲閘（拉起一半）
  const [g0, g1] = X(-0.05, 0.05);
  B.box('metal', g0, g1, 3.4, 4.6, dz - 2.6, dz + 2.6, 0x8a9096, { col: false });
  const [bx0, bx1] = X(depth - T, depth);
  wallZ(B, 'facade', bx0, bx1, 0, HWH, zMin, zMax, [], color);
  const [sx0, sx1] = X(T, depth - T);
  wallX(B, 'facade', zMin, zMin + T, 0, HWH, sx0, sx1, [], color);
  wallX(B, 'facade', zMax - T, zMax, 0, HWH, sx0, sx1, [{ a: (sx0 + sx1) / 2 - 1.2, b: (sx0 + sx1) / 2 + 1.2, ya: 0, yb: 2.8 }], color);
  const [ix0, ix1] = X(T, depth - T);
  B.box('solid', ix0, ix1, 0, 0.04, zMin + T, zMax - T, 0x6a6e72, { col: false });
  const [rx0, rx1] = X(0, depth);
  B.box('solid', rx0, rx1, HWH, HWH + 0.4, zMin, zMax, 0x5e6368);
  B.box('solid', rx0, rx1, HWH + 0.4, HWH + 0.6, zMin, zMax, SNOW, { col: false });
  // 天窗（透光）
  B.box('glow', ...X(depth * 0.3, depth * 0.3 + 1.2), HWH - 0.05, HWH, zMin + 2, zMax - 2, 0xcfe3f5, { col: false });
  B.box('glow', ...X(depth * 0.65, depth * 0.65 + 1.2), HWH - 0.05, HWH, zMin + 2, zMax - 2, 0xcfe3f5, { col: false });
  const [p0, p1] = X(0, 0.3);
  B.box('solid', p0, p1, HWH + 0.4, HWH + 1.2, zMin, zMax, 0x7d8288);
  B.sign(3, fx - side * 0.06, 5.3, (zMin + zMax) / 2, 7, 0.875, side > 0 ? 'x-' : 'x+');
  // 貨箱堆（樓梯咁：一級 ≤ 爬得上）
  const occ = [{ u0: 0, u1: 4, z0: dz - 3, z1: dz + 3 }];
  for (let k = 0; k < 7; k++) {
    const u = r.range(4.5, depth - 4), zz = r.range(zMin + 1.8, zMax - 1.8);
    if (occ.some((o) => u - 1.2 < o.u1 && u + 1.2 > o.u0 && zz - 1.2 < o.z1 && zz + 1.2 > o.z0)) continue;
    occ.push({ u0: u - 1.6, u1: u + 1.6, z0: zz - 1.6, z1: zz + 1.6 });
    const levels = r.int(1, 3);
    for (let l = 0; l < levels; l++) {
      const s = 1.2 - l * 0.15;
      const [c0, c1] = X(u - s / 2 + l * 0.2, u + s / 2 + l * 0.2);
      B.box('solid', c0, c1, l * 1.2, (l + 1) * 1.2, zz - s / 2, zz + s / 2, r.pick([0x8a6a45, 0x7a5a38, 0x5d6b45]));
    }
  }
  // 層架（高）
  const [h0, h1] = X(depth - T - 1.3, depth - T - 0.1);
  for (let l = 0; l < 3; l++) B.box('metal', h0, h1, l * 1.6 + 1.4, l * 1.6 + 1.55, zMin + 1.5, zMax - 1.5, 0x3d6fb0);
  B.solid({ x0: h0, x1: h1, y0: 0, y1: 4.75, z0: zMin + 1.5, z1: zMax - 1.5 });
  for (let k = 0; k < 2; k++) {
    const u = r.range(5, depth - 5), zz = r.range(zMin + 2, zMax - 2);
    if (occ.some((o) => u - 1 < o.u1 && u + 1 > o.u0 && zz - 1 < o.z1 && zz + 1 > o.z0)) continue;
    occ.push({ u0: u - 1, u1: u + 1, z0: zz - 1, z1: zz + 1 });
    ctx.chest(k === 0 ? 'ammo' : r.pick(['ammo', 'chest', 'weapon']), X(u, u)[0], 0, zz, r.pick([0, PI / 2]));
  }
  // 外面梯
  const [lx0, lx1] = X(1.4, 2.6);
  B.solid({ x0: lx0, x1: lx1, y0: 0, y1: HWH + 0.7, z0: zMin - 0.35, z1: zMin, climb: true });
  for (const lx of [lx0 + 0.05, lx1 - 0.05]) B.box('metal', lx - 0.05, lx + 0.05, 0, HWH + 1.4, zMin - 0.3, zMin - 0.2, 0x5a6068, { col: false });
  for (let y = 0.35; y < HWH + 0.6; y += 0.4) B.box('metal', lx0, lx1, y, y + 0.05, zMin - 0.28, zMin - 0.22, 0x6a7078, { col: false });
  if (r.chance(0.4)) ctx.chest('ammo', X(depth * 0.5, depth * 0.5)[0], HWH + 0.4, (zMin + zMax) / 2, 0);
  icicleRow(B, r, ...[X(-0.05, -0.05)[0]], zMin + 0.3, X(-0.05, -0.05)[0], zMax - 0.3, HWH, 1.6);
  ctx.spawns.push({ x: X(depth / 2, depth / 2)[0], z: (zMin + zMax) / 2, tier: 0, inside: true });
}

// 🏚️ 廢墟：崩咗嘅牆、瓦礫堆（爬得上）、燒剩嘅車
function ruin(ctx, side, zMin, zMax) {
  const { B, r } = ctx;
  const depth = r.int(16, 28);
  const fx = CX + side * FRONT;
  const X = (u0, u1) => {
    const a = fx + side * u0, b = fx + side * u1;
    return a < b ? [a, b] : [b, a];
  };
  const P = (u) => fx + side * u;
  const color = r.pick(PALETTE.facade);
  // 斷牆：沿四邊一段段，高低唔同
  const segs = [];
  for (let zz = zMin; zz < zMax - 0.5; zz += r.range(2, 4)) segs.push(['f', zz, Math.min(zz + r.range(1.5, 3.5), zMax)]);
  for (const [, a, b] of segs) {
    if (r.chance(0.3)) continue;
    const h = r.pick([1.0, 2.0, 3.0, 4.5, 6.5]);
    const [x0, x1] = X(0, T);
    B.box('facade', x0, x1, 0, h, a, b, color, { unit: 4, uOff: a / 4 });
    if (h > 3) B.box('solid', x0, x1, h, h + 0.12, a, b, SNOW, { col: false });
  }
  for (let u = 0; u < depth; u += r.range(2, 4)) {
    if (r.chance(0.35)) continue;
    const h = r.pick([1.0, 2.5, 4, 7.5]);
    const [x0, x1] = X(u, Math.min(u + r.range(1.5, 3.5), depth));
    B.box('facade', x0, x1, 0, h, zMin, zMin + T, color, { unit: 4, uOff: x0 / 4 });
  }
  const [bx0, bx1] = X(depth - T, depth);
  B.box('facade', bx0, bx1, 0, r.pick([3, 5, 8]), zMin, zMax, color, { unit: 4, uOff: zMin / 4 });
  // 半塊樓板（二樓剩低一截，爬瓦礫上去）
  const [s0, s1] = X(depth * 0.5, depth - T);
  B.box('solid', s0, s1, 3.7, 4.0, zMin + T, zMin + (zMax - zMin) * 0.5, 0x777b80);
  B.box('solid', s0, s1, 4.0, 4.12, zMin + T, zMin + (zMax - zMin) * 0.5, SNOW, { col: false });
  // 瓦礫堆（一級級：0.5 → 1.0 → 1.5 … 去到樓板）
  const pu = depth * 0.5 - 0.2;
  const pz = zMin + (zMax - zMin) * 0.3;
  for (let l = 0; l < 7; l++) {
    const s = 3.2 - l * 0.32;
    const [a, b] = X(pu - s, pu + 0.2);
    B.box('solid', a, b, l * 0.5, (l + 1) * 0.5 + 0.02, pz - s / 2, pz + s / 2, r.pick([0x8d8478, 0x7a7268, 0x9a9184]));
  }
  // 鋼筋
  for (let k = 0; k < 6; k++) {
    const x = P(r.range(1, depth - 1));
    B.geo('metal', new THREE.CylinderGeometry(0.03, 0.03, r.range(1, 2.5), 4), x, r.range(1, 4), r.range(zMin, zMax), 0, 0x5a3a2a, 1, 1, 1, r.range(-0.6, 0.6), r.range(-0.6, 0.6));
  }
  for (let k = 0; k < 6; k++) snowMound(B, r, P(r.range(1, depth - 2)), r.range(zMin + 1, zMax - 1), 0.8);
  if (r.chance(0.5)) car(B, r, P(depth * 0.3), (zMin + zMax) / 2 + 2, r.range(-0.3, 0.3) + PI / 2, 'sedan');
  if (r.chance(0.6)) ctx.chest(r.pick(['chest', 'ammo', 'food']), P(depth * 0.75), 4.0, zMin + (zMax - zMin) * 0.25, r.pick([0, PI]));
  if (r.chance(0.3)) crystals(B, r, P(depth * 0.3), zMax - 2.5, 1.2);
  ctx.spawns.push({ x: P(depth * 0.3), z: (zMin + zMax) / 2, tier: 0 });
}

// 🅿️ 停車場
function parking(ctx, side, zMin, zMax) {
  const { B, r } = ctx;
  const fx = CX + side * FRONT;
  const depth = r.int(20, 34);
  const X = (u) => fx + side * u;
  const [a0, a1] = [Math.min(X(0), X(depth)), Math.max(X(0), X(depth))];
  B.box('solid', a0, a1, -0.2, 0.01, zMin, zMax, 0x4a4f55, { col: false });
  for (let zz = zMin + 1; zz < zMax - 2; zz += 3) B.box('solid', Math.min(X(2), X(7)), Math.max(X(2), X(7)), 0.011, 0.02, zz, zz + 0.12, 0xd8dce0, { col: false });
  for (let zz = zMin + 2; zz < zMax - 2; zz += 3) if (r.chance(0.55)) car(B, r, X(4.5 + r.range(-0.3, 0.3)), zz + 1.4, PI / 2 + r.range(-0.15, 0.15), r.chance(0.2) ? 'suv' : 'sedan');
  if (r.chance(0.5)) {
    const tz = (zMin + zMax) / 2;
    car(B, r, X(depth - 6), tz, r.range(-0.1, 0.1), 'truck');
    ctx.chest('ammo', X(depth - 6), 0, tz + 5.0, 0);
  }
  const [k0, k1] = [Math.min(X(1), X(3)), Math.max(X(1), X(3))];
  B.box('solid', k0, k1, 0, 2.6, zMax - 3, zMax - 1, 0xd7c48e);
  B.box('solid', k0 - 0.1, k1 + 0.1, 2.6, 2.8, zMax - 3.1, zMax - 0.9, SNOW, { col: false });
  streetLamp(B, X(depth - 1), zMin + 2, -side, r.chance(0.6));
  for (let k = 0; k < 5; k++) snowMound(B, r, X(r.range(2, depth)), r.range(zMin, zMax), 1);
  ctx.spawns.push({ x: X(depth * 0.5), z: (zMin + zMax) / 2, tier: 0 });
}

// ⛲ 廣場：結冰噴水池、雕像、樹、長櫈
function plaza(ctx, side, zMin, zMax) {
  const { B, r } = ctx;
  const fx = CX + side * FRONT;
  const X = (u) => fx + side * u;
  const depth = 36;
  const [a0, a1] = [Math.min(X(0), X(depth)), Math.max(X(0), X(depth))];
  B.box('paving', a0, a1, -0.2, 0.02, zMin, zMax, 0xffffff, { col: false, unit: 4 });
  const cx = X(depth / 2), cz = (zMin + zMax) / 2;
  // 噴水池（矮牆 + 冰）
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * PI * 2;
    const px = cx + Math.cos(a) * 5, pz = cz + Math.sin(a) * 5;
    B.box('solid', px - 1.1, px + 1.1, 0, 0.7, pz - 1.1, pz + 1.1, 0xb7bcc2, { col: false });
  }
  B.solid({ x0: cx - 6, x1: cx + 6, y0: 0, y1: 0.7, z0: cz - 6, z1: cz + 6 });
  B.geo('ice', new THREE.CylinderGeometry(4.6, 4.6, 0.2, 24), cx, 0.6, cz, 0, 0xc8ecff);
  // 雕像（方塊人，舉住火炬）
  B.box('solid', cx - 1.2, cx + 1.2, 0.7, 2.4, cz - 1.2, cz + 1.2, 0x9fa6ad);
  B.box('metal', cx - 0.5, cx + 0.5, 2.4, 3.9, cz - 0.35, cz + 0.35, 0x5f8f86);
  B.box('metal', cx - 0.35, cx + 0.35, 3.9, 4.6, cz - 0.35, cz + 0.35, 0x5f8f86, { col: false });
  B.box('metal', cx + 0.5, cx + 0.8, 3.6, 5.2, cz - 0.15, cz + 0.15, 0x5f8f86, { col: false });
  B.geo('glow', new THREE.ConeGeometry(0.25, 0.6, 6), cx + 0.65, 5.5, cz, 0, 0x8fe7ff);
  B.box('solid', cx - 0.55, cx + 0.55, 4.6, 4.75, cz - 0.4, cz + 0.4, SNOW, { col: false });
  crystals(B, r, cx - 2.6, cz + 1.5, 0.8);
  crystals(B, r, cx + 2.2, cz - 2.2, 0.7);
  // 樹 + 長櫈
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 + 0.3;
    tree(B, r, cx + Math.cos(a) * 12, cz + Math.sin(a) * Math.min(12, (zMax - zMin) / 2 - 2), r.range(0.9, 1.3));
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * PI * 2 + PI / 4;
    const bx = cx + Math.cos(a) * 8, bz = cz + Math.sin(a) * 8;
    B.box('solid', bx - 1, bx + 1, 0.4, 0.55, bz - 0.3, bz + 0.3, 0x6b4a32);
    B.box('solid', bx - 1, bx + 1, 0.55, 0.65, bz - 0.3, bz + 0.3, SNOW, { col: false });
  }
  ctx.chest('chest', cx, 0.7, cz + 1.6, 0);
  ctx.spawns.push({ x: cx + 8, z: cz, tier: 0 }, { x: cx - 8, z: cz - 6, tier: 0 });
}

// 後巷：垃圾桶、雪堆、鐵絲網
function backyard(ctx, side, zMin, zMax, uFrom) {
  const { B, r } = ctx;
  const fx = CX + side * FRONT;
  const X = (u) => fx + side * u;
  for (let k = 0; k < 2; k++) {
    const u = r.range(uFrom + 1, HW - FRONT - 3), zz = r.range(zMin + 1, zMax - 1);
    if (r.chance(0.5)) {
      const [a, b] = [Math.min(X(u), X(u + 1.2)), Math.max(X(u), X(u + 1.2))];
      B.box('solid', a, b, 0, 1.3, zz - 0.9, zz + 0.9, 0x2f5d3a);
      B.box('solid', a - 0.05, b + 0.05, 1.3, 1.45, zz - 0.95, zz + 0.95, SNOW, { col: false });
    } else snowMound(B, r, X(u), zz, 1.3);
  }
}

// ---------------- 一段（CHUNK） ----------------
function laneFill(ctx, side, v0, v1, zTop) {
  // 由 v0 填到 v1（z = zTop - v）
  const { r } = ctx;
  let v = v0;
  while (v < v1 - 8) {
    let w = r.pick([16, 18, 20, 22, 24, 26]);
    if (v + w > v1 - 1) w = v1 - 1 - v;
    if (w < 12) break;
    const zMax = zTop - v;
    const zMin = zMax - w;
    const kind = ctx.special === 'plaza' && side === ctx.plazaSide && w >= 22 ? 'plaza' : r.weighted([['apartment', 26], ['hotel', 8], ['cafe', 9], ['gunshop', 10], ['pharmacy', 10], ['market', 9], ['warehouse', 9], ['ruin', 12], ['parking', 7]]);
    if (kind === 'plaza') {
      ctx.special = null;
      plaza(ctx, side, zMin, zMax);
    } else if (kind === 'warehouse') warehouse(ctx, side, zMin, zMax);
    else if (kind === 'ruin') ruin(ctx, side, zMin, zMax);
    else if (kind === 'parking') parking(ctx, side, zMin, zMax);
    else building(ctx, side, zMin, zMax, kind);
    backyard(ctx, side, zMin, zMax, 30);
    v += w;
    // 後巷（行得過）
    const alley = r.pick([4, 5, 6, 8]);
    if (v + alley < v1) {
      const za = zTop - v - alley, zb = zTop - v;
      for (let k = 0; k < 2; k++) if (r.chance(0.6)) snowMound(ctx.B, r, CX + side * r.range(FRONT + 2, FRONT + 20), r.range(za + 1, zb - 1), 0.8);
      ctx.spawns.push({ x: CX + side * r.range(FRONT + 3, FRONT + 14), z: (za + zb) / 2, tier: 0 });
    }
    v += alley;
  }
}

// 地面 + 行人路 + 邊界（每段都有）
function groundStrip(ctx, zA, zB, { noWalk = null } = {}) {
  const { B } = ctx;
  // 馬路
  B.box('road', CX - ROAD, CX + ROAD, -0.2, 0, zA, zB, 0xffffff, { col: false, unit: [24, 20], vOff: 0 });
  // 雪地（兩邊）
  B.box('snow', CX - HW - 60, CX - WALK, -0.2, 0, zA, zB, 0xffffff, { col: false, unit: 8 });
  B.box('snow', CX + WALK, CX + HW + 60, -0.2, 0, zA, zB, 0xffffff, { col: false, unit: 8 });
  // 行人路（noWalk = 十字路口嗰截冇）
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [CX - WALK, CX - ROAD] : [CX + ROAD, CX + WALK];
    const pieces = noWalk ? [[zA, noWalk[0]], [noWalk[1], zB]] : [[zA, zB]];
    for (const [a, b] of pieces) {
      if (b - a < 0.1) continue;
      B.box('paving', x0, x1, 0, 0.15, a, b, 0xffffff, { unit: 4 });
      const cx = s < 0 ? x1 : x0;
      B.box('solid', cx - 0.12, cx + 0.12, 0, 0.18, a, b, 0xd0d4d8, { col: false });
    }
  }
  // 邊界：鐵絲網 + 隱形高牆
  for (const s of [-1, 1]) {
    const x = CX + s * (HW - 1);
    chainFence(B, x, zA, x, zB, 3.2);
    B.solid({ x0: CX + s * HW - (s < 0 ? 1 : 0), x1: CX + s * HW + (s > 0 ? 1 : 0), y0: -1, y1: 80, z0: zA, z1: zB });
  }
}

// 遠景：兩邊好高嘅大廈（行唔到，霧入面）
function skyline(ctx, zA, zB) {
  const { B, r } = ctx;
  for (const s of [-1, 1]) {
    let z = zA;
    while (z < zB - 4) {
      const w = r.range(10, 22);
      const z1 = Math.min(z + w, zB);
      const d = r.range(14, 28);
      const x0 = CX + s * r.range(HW + 6, HW + 20);
      const h = r.pick([16, 24, 28, 36, 44, 56, 68]);
      const [a, b] = s < 0 ? [x0 - d, x0] : [x0, x0 + d];
      B.box('facade', a, b, 0, h, z, z1, r.pick(PALETTE.facade), { col: false, unit: 4, uOff: z / 4 });
      B.box('solid', a, b, h, h + 0.3, z, z1, SNOW, { col: false });
      if (h > 40 && r.chance(0.6)) {
        const ax = (a + b) / 2, az = (z + z1) / 2;
        B.box('metal', ax - 0.15, ax + 0.15, h, h + 8, az - 0.15, az + 0.15, 0x555b62, { col: false });
        B.box('glow', ax - 0.3, ax + 0.3, h + 8, h + 8.5, az - 0.3, az + 0.3, 0xff2a2a, { col: false });
      }
      z = z1 + r.range(2, 6);
    }
  }
}

// 大街上嘅嘢
function streetProps(ctx, zA, zB, { cars = true, lamps = true, roadblock = false } = {}) {
  const { B, r } = ctx;
  const taken = [];
  const okSpot = (x, z, rad) => !taken.some((t) => Math.abs(t.x - x) < t.r + rad && Math.abs(t.z - z) < t.r + rad);
  if (cars) {
    const n = r.int(3, 6);
    for (let k = 0; k < n; k++) {
      const kind = r.weighted([['sedan', 50], ['suv', 18], ['police', 9], ['bus', 6], ['truck', 6]]);
      const lane = r.pick([-8.5, -3, 3, 8.5]) + r.range(-1, 1);
      const len = kind === 'bus' ? 12 : kind === 'truck' ? 8 : 5;
      const z = r.range(zA + len / 2 + 1, zB - len / 2 - 1);
      if (!okSpot(CX + lane, z, len / 2 + 1)) continue;
      taken.push({ x: CX + lane, z, r: len / 2 + 1 });
      const rot = (lane < 0 ? PI : 0) + (r.chance(0.25) ? r.range(-0.7, 0.7) : r.range(-0.12, 0.12));
      car(B, r, CX + lane, z, rot, kind);
      if (kind === 'police' && r.chance(0.5)) ctx.chest('ammo', CX + lane + (lane < 0 ? 2.4 : -2.4), 0, z, PI / 2);
      if (kind === 'truck' && r.chance(0.6)) ctx.chest(r.pick(['ammo', 'weapon']), CX + lane, 0, z + (lane < 0 ? -5.4 : 5.4), 0);
    }
  }
  if (lamps) {
    for (const s of [-1, 1]) {
      for (let z = zA + (s < 0 ? 6 : 16); z < zB - 2; z += 20) streetLamp(B, CX + s * (ROAD + 1.2), z, -s, r.chance(0.55));
    }
  }
  // 消防栓、垃圾桶、長櫈、巴士站
  for (let k = 0; k < 3; k++) {
    const s = r.pick([-1, 1]);
    const x = CX + s * r.range(ROAD + 1.5, WALK - 0.6), z = r.range(zA + 1, zB - 1);
    const t = r.pick(['hydrant', 'bin', 'bench', 'mailbox']);
    if (t === 'hydrant') {
      B.box('solid', x - 0.2, x + 0.2, 0.15, 0.95, z - 0.2, z + 0.2, 0xc0392b);
      B.box('solid', x - 0.22, x + 0.22, 0.95, 1.05, z - 0.22, z + 0.22, SNOW, { col: false });
    } else if (t === 'bin') {
      B.geo('metal', new THREE.CylinderGeometry(0.35, 0.3, 1, 10), x, 0.65, z, 0, 0x4a5a4a);
      B.solid({ x0: x - 0.35, x1: x + 0.35, y0: 0, y1: 1.15, z0: z - 0.35, z1: z + 0.35 });
    } else if (t === 'mailbox') {
      B.box('solid', x - 0.3, x + 0.3, 0.15, 1.3, z - 0.3, z + 0.3, 0x2e5d9a);
      B.box('solid', x - 0.32, x + 0.32, 1.3, 1.42, z - 0.32, z + 0.32, SNOW, { col: false });
    } else {
      B.box('solid', x - 0.3, x + 0.3, 0.55, 0.65, z - 1, z + 1, 0x6b4a32);
      B.box('solid', x - 0.31, x + 0.31, 0.65, 0.72, z - 1, z + 1, SNOW, { col: false });
    }
  }
  // 雪堆、冰晶、燒緊嘅油桶
  for (let k = 0; k < r.int(4, 8); k++) snowMound(B, r, CX + r.range(-ROAD, ROAD), r.range(zA, zB), r.range(0.6, 1.2));
  for (let k = 0; k < r.int(0, 2); k++) {
    const x = CX + r.range(-10, 10), z = r.range(zA + 3, zB - 3);
    if (okSpot(x, z, 2)) {
      taken.push({ x, z, r: 2 });
      crystals(B, r, x, z, r.range(0.8, 1.5));
    }
  }
  if (r.chance(0.4)) {
    const x = CX + r.pick([-1, 1]) * r.range(ROAD + 1.5, WALK - 0.8), z = r.range(zA + 2, zB - 2);
    fireBarrel(B, x, z);
  }
  // 🚧 路障（一排橫跨馬路，留兩個窿）
  if (roadblock) {
    const z = (zA + zB) / 2 + r.range(-8, 8);
    const gapA = r.range(-9, -3), gapB = r.range(3, 9);
    for (let x = -ROAD + 1.5; x < ROAD - 1; x += 3.2) {
      if (Math.abs(x - gapA) < 2 || Math.abs(x - gapB) < 2) continue;
      if (r.chance(0.6)) jersey(B, CX + x, z, true, 3);
      else sandbags(B, r, CX + x, z, true, 3);
    }
    car(B, r, CX + r.pick([-6, 6]), z + 5, PI / 2 + r.range(-0.2, 0.2), 'police');
    fireBarrel(B, CX + gapA, z + 2.5);
    ctx.chest(r.pick(['ammo', 'weapon']), CX + r.pick([-10.5, 10.5]), 0, z - 2, PI / 2);
  }
}

function crossroad(ctx, zA, zB) {
  const { B, r } = ctx;
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [CX - HW, CX - ROAD] : [CX + ROAD, CX + HW];
    B.box('solid', x0, x1, -0.2, 0.005, zA, zB, 0x3f454c, { col: false });
    for (let k = 0; k < 6; k++) snowMound(B, r, r.range(x0, x1), r.range(zA, zB), 0.7);
    // 路尾：大雪堆 + 路障擋住
    const ex = CX + s * (HW - 4);
    jersey(B, ex, (zA + zB) / 2 - 3, false, 3);
    jersey(B, ex, (zA + zB) / 2 + 3, false, 3);
  }
  // 斑馬線
  for (const z of [zB - 1.5, zA + 1.5]) for (let x = -ROAD + 1; x < ROAD - 1; x += 1.6) B.box('solid', CX + x, CX + x + 0.8, 0.0, 0.012, z - 1.2, z + 1.2, 0xe4e8ec, { col: false });
  // 紅綠燈（四個角）
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = CX + sx * (ROAD + 1), z = sz < 0 ? zA - 1 : zB + 1;
    B.box('metal', x - 0.1, x + 0.1, 0, 5, z - 0.1, z + 0.1, 0x2d3238);
    const ax = x - sx * 3;
    B.box('metal', Math.min(x, ax), Math.max(x, ax), 4.8, 5, z - 0.08, z + 0.08, 0x2d3238, { col: false });
    B.box('solid', ax - 0.25, ax + 0.25, 3.7, 4.8, z - 0.25, z + 0.25, 0x1e2226, { col: false });
    const on = r.pick([0, 1, 2]);
    [0xff3030, 0xffb020, 0x30ff60].forEach((c, k) => B.box(on === k ? 'glow' : 'solid', ax - 0.14, ax + 0.14, 4.5 - k * 0.33, 4.72 - k * 0.33, z + sz * 0.26 - 0.02, z + sz * 0.26 + 0.02, on === k ? c : 0x333333, { col: false }));
  }
}

// ---------------- 🚉 起點 ----------------
function startArea(ctx, mode) {
  const { B, r, chunkGroup } = ctx;
  const z0 = CITY.z0;
  groundStrip(ctx, z0, z0 + 60);
  skyline(ctx, z0, z0 + 60);
  // 路軌（沿 x）
  const tz = z0 + 42;
  for (let x = CX - HW - 40; x < CX + HW + 40; x += 1.2) B.box('solid', x, x + 0.5, -0.05, 0.12, tz - 1.6, tz + 1.6, 0x4a3a2e, { col: false });
  for (const dz of [-0.75, 0.75]) B.box('metal', CX - HW - 40, CX + HW + 40, 0.12, 0.27, tz + dz - 0.06, tz + dz + 0.06, 0x8a9096, { col: false });
  B.box('solid', CX - HW - 40, CX + HW + 40, -0.2, 0.0, tz - 2.4, tz + 2.4, 0x6c6258, { col: false });
  // 月台
  const pz0 = z0 + 30, pz1 = z0 + 39.6;
  B.box('solid', CX - 26, CX + 26, 0, 0.6, pz0, pz1, 0xa3a8ad);
  B.box('solid', CX - 26, CX + 26, 0.6, 0.62, pz1 - 0.6, pz1, 0xf0c419, { col: false }); // 黃線
  B.box('solid', CX - 26, CX + 26, 0, 0.3, pz0 - 0.6, pz0, 0x979ca1); // 級
  // 上蓋
  for (const x of [-20, -12, -4, 4, 12, 20]) B.box('metal', CX + x - 0.2, CX + x + 0.2, 0.6, 5, pz0 + 3.5, pz0 + 3.9, 0x3f4a56);
  B.box('solid', CX - 26, CX + 26, 5, 5.35, pz0 + 0.5, pz1 + 0.8, 0x47525e);
  B.box('solid', CX - 26.1, CX + 26.1, 5.35, 5.6, pz0 + 0.4, pz1 + 0.9, SNOW, { col: false });
  icicleRow(B, r, CX - 25.5, pz0 + 0.5, CX + 25.5, pz0 + 0.5, 5, 1.3);
  icicleRow(B, r, CX - 25.5, pz1 + 0.8, CX + 25.5, pz1 + 0.8, 5, 1.3);
  for (let x = -20; x <= 20; x += 10) B.box('glow', CX + x - 1, CX + x + 1, 4.85, 5, pz0 + 3.2, pz0 + 4.2, 0xfff1d0, { col: false });
  for (const x of [-14, 14]) {
    B.box('solid', CX + x - 1.2, CX + x + 1.2, 1.05, 1.2, pz0 + 1.5, pz0 + 2.1, 0x6b4a32);
    B.box('solid', CX + x - 1.2, CX + x + 1.2, 0.6, 1.05, pz0 + 1.7, pz0 + 1.9, 0x3a3f46, { col: false });
  }
  fireBarrel(B, CX - 20, pz0 - 3);
  fireBarrel(B, CX + 20, pz0 - 3);
  // 車站名牌（掛喺上蓋下面）
  const st = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 1.08), new THREE.MeshBasicMaterial({ map: textSign([{ text: '❄️ FROZEN CITY STATION ❄️', size: 84 }], { h: 170, bg: '#0d1b2a', fg: '#b9e4ff', border: '#b9e4ff' }), toneMapped: false }));
  st.position.set(CX, 4.4, pz1 + 0.75); // 向住路軌：坐火車到嗰陣見到
  chunkGroup.add(st);
  ctx.disposables.push(st.geometry, st.material, st.material.map);
  // 起點箱
  ctx.chest('chest', CX - 6, 0.6, pz0 + 2.2, 0);
  ctx.chest('med', CX + 6, 0.6, pz0 + 2.2, 0);
  // 大牌：SAFE ZONE ➜ x km
  const km = RUN_MODES[mode].km;
  const bz = z0 + 10;
  for (const x of [-9, 9]) B.box('metal', CX + x - 0.25, CX + x + 0.25, 0, 7.6, bz - 0.25, bz + 0.25, 0x2e3640);
  B.box('solid', CX - 9.5, CX + 9.5, 7.55, 7.75, bz - 0.4, bz + 0.4, SNOW, { col: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(17, 4.6), new THREE.MeshBasicMaterial({
    map: textSign([{ text: `⛑ SAFE ZONE ➜ ${km} km`, size: 96 }, { text: 'Follow the road. Loot chests. Stay alive!', size: 44, color: '#e8f6ff' }, { text: '⚠ ICE MONSTERS AHEAD ⚠', size: 54, color: '#ff6b5b' }]),
    toneMapped: false, side: THREE.DoubleSide,
  }));
  sign.position.set(CX, 5.2, bz);
  chunkGroup.add(sign);
  ctx.disposables.push(sign.geometry, sign.material, sign.material.map);
  // 後面高牆
  B.box('solid', CX - HW - 40, CX + HW + 40, 0, 12, z0 + 58, z0 + 60, 0x6f767d);
  B.box('solid', CX - HW - 40, CX + HW + 40, 12, 12.4, z0 + 57.8, z0 + 60.2, SNOW, { col: false });
  B.solid({ x0: CX - HW - 40, x1: CX + HW + 40, y0: 0, y1: 80, z0: z0 + 58, z1: z0 + 60 });
  // 隧道口（左右）
  for (const s of [-1, 1]) {
    const x = CX + s * (HW + 6);
    B.box('solid', x - 4, x + 4, 0, 9, tz - 5, tz - 3.2, 0x6a6f75, { col: false });
    B.box('solid', x - 4, x + 4, 0, 9, tz + 3.2, tz + 5, 0x6a6f75, { col: false });
    B.box('solid', x - 4, x + 4, 6, 9, tz - 3.2, tz + 3.2, 0x6a6f75, { col: false });
    B.box('solid', x - 3.9, x + 3.9, 0, 6, tz - 3.2, tz + 3.2, 0x0b0d10, { col: false });
    icicleRow(B, r, x - 3.8, tz - 3.2, x - 3.8, tz + 3.2, 6, 1);
  }
  for (let k = 0; k < 10; k++) snowMound(B, r, CX + r.range(-HW, HW), z0 + r.range(1, 28), 1);
  for (const s of [-1, 1]) streetLamp(B, CX + s * (ROAD + 1.2), z0 + 22, -s, true);
  // 街兩邊：入口嘅細舖（唔使入）
  for (const s of [-1, 1]) {
    const fx = CX + s * FRONT;
    const [a, b] = s > 0 ? [fx, fx + 16] : [fx - 16, fx];
    B.box('facade', a, b, 0, 8, z0 + 2, z0 + 26, r.pick(PALETTE.facade), { unit: 4, uOff: (z0 + 2) / 4 });
    B.box('solid', a, b, 8, 8.2, z0 + 2, z0 + 26, SNOW, { col: false });
  }
}

// ---------------- ⛑️ 終點 ----------------
function finishArea(ctx, zTop, fz, mode) {
  const { B, r, chunkGroup, live } = ctx;
  const gateZ = fz + 25;
  const zEnd = fz - 50;
  groundStrip(ctx, zEnd, zTop, { noWalk: [zEnd, gateZ + 1] });
  skyline(ctx, zEnd, zTop);
  // 閘前：普通街
  if (zTop - (gateZ + 4) > 14) {
    laneFill(ctx, -1, 0, zTop - (gateZ + 4), zTop);
    laneFill(ctx, 1, 0, zTop - (gateZ + 4), zTop);
    streetProps(ctx, gateZ + 6, zTop, { roadblock: false });
  }
  // 閘牆（橫跨成個城市）
  const wallH = 9;
  const col = 0x6b7279;
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [CX - HW - 2, CX - 5.5] : [CX + 5.5, CX + HW + 2];
    B.box('solid', a, b, 0, wallH, gateZ - 1, gateZ + 1, col);
    B.box('solid', a, b, wallH, wallH + 0.3, gateZ - 1.1, gateZ + 1.1, SNOW, { col: false });
    // 鐵蒺藜
    for (let x = a; x < b; x += 0.6) B.geo('metal', new THREE.TorusGeometry(0.3, 0.025, 4, 8), x, wallH + 0.55, gateZ, PI / 2, 0x9aa1a8);
    // 警示條紋
    for (let x = a; x < b; x += 2) B.box('solid', x, x + 1, 1.5, 2.1, gateZ + 1, gateZ + 1.03, 0xf0c419, { col: false });
  }
  B.box('solid', CX - 5.5, CX + 5.5, 7.2, wallH, gateZ - 1, gateZ + 1, col); // 門頂
  // 打開咗嘅閘門（兩扇，向後）
  for (const s of [-1, 1]) B.box('metal', CX + s * 5.5 - 0.15, CX + s * 5.5 + 0.15, 0, 7, gateZ - 7, gateZ - 1, 0x4f5861);
  // SAFE ZONE 大招牌
  B.sign(6, CX, 8.1, gateZ + 1.06, 9, 1.125, 'z+');
  // 探射燈塔
  for (const s of [-1, 1]) {
    const tx = CX + s * 11, tz = gateZ + 3.5;
    for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) B.box('metal', tx + ox - 0.15, tx + ox + 0.15, 0, 10, tz + oz - 0.15, tz + oz + 0.15, 0x3e454d);
    B.solid({ x0: tx - 1.6, x1: tx + 1.6, y0: 0, y1: 10, z0: tz - 1.6, z1: tz + 1.6 });
    B.box('solid', tx - 2, tx + 2, 10, 12.4, tz - 2, tz + 2, 0x56606a);
    B.box('solid', tx - 2.2, tx + 2.2, 12.4, 12.8, tz - 2.2, tz + 2.2, SNOW, { col: false });
    B.box('glow', tx - 0.5, tx + 0.5, 11, 11.8, tz + 1.95, tz + 2.05, 0xfff7d6, { col: false });
    sandbags(B, r, tx, tz + 4, true, 4);
    // 探射燈光柱（會掃）
    const beamGeo = new THREE.ConeGeometry(4, 34, 16, 1, true);
    beamGeo.translate(0, -17, 0);
    beamGeo.rotateX(-PI / 2);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xfff3c8, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    beam.position.set(tx, 11.4, tz + 2);
    chunkGroup.add(beam);
    ctx.disposables.push(beamGeo, beam.material);
    const ph = s * 1.3;
    live.push((dt, t) => {
      beam.rotation.y = Math.sin(t * 0.45 + ph) * 0.7;
      beam.rotation.x = -0.32 + Math.sin(t * 0.3 + ph) * 0.08;
    });
  }
  // 閘前最後防線（Boss 戰場）
  for (const x of [-9, 9]) jersey(B, CX + x, gateZ + 12, true, 3);
  ctx.boss = { x: CX, z: gateZ + 18 };
  ctx.spawns.push({ x: CX - 8, z: gateZ + 20, tier: 0 }, { x: CX + 8, z: gateZ + 22, tier: 0 }, { x: CX, z: gateZ + 30, tier: 0 });
  // ---- 閘入面：軍營 ----
  const cz = fz;
  B.box('paving', CX - HW, CX + HW, -0.2, 0.03, zEnd, gateZ - 1, 0xffffff, { col: false, unit: 4 });
  // 綠色 Safe Zone 圈
  const ring = new THREE.Mesh(new THREE.RingGeometry(15.3, 16.2, 64), new THREE.MeshBasicMaterial({ color: 0x3dff8b, transparent: true, opacity: 0.85, toneMapped: false, side: THREE.DoubleSide }));
  ring.rotation.x = -PI / 2;
  ring.position.set(CX, 0.06, cz);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(15.3, 64), new THREE.MeshBasicMaterial({ color: 0x3dff8b, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  disc.rotation.x = -PI / 2;
  disc.position.set(CX, 0.05, cz);
  const wallGeo = new THREE.CylinderGeometry(16, 16, 6, 64, 1, true);
  const wallMat = new THREE.MeshBasicMaterial({ color: 0x3dff8b, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const ringWall = new THREE.Mesh(wallGeo, wallMat);
  ringWall.position.set(CX, 3, cz);
  const pillarGeo = new THREE.CylinderGeometry(1.4, 2.2, 160, 16, 1, true);
  const pillarMat = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const pillar = new THREE.Mesh(pillarGeo, pillarMat);
  pillar.position.set(CX, 80, cz);
  chunkGroup.add(ring, disc, ringWall, pillar);
  ctx.disposables.push(ring.geometry, ring.material, disc.geometry, disc.material, wallGeo, wallMat, pillarGeo, pillarMat);
  live.push((dt, t) => {
    const p = 0.5 + 0.5 * Math.sin(t * 2.2);
    wallMat.opacity = 0.08 + p * 0.1;
    pillarMat.opacity = 0.14 + p * 0.14;
    ring.material.opacity = 0.6 + p * 0.4;
  });
  // 直升機坪 + 直升機（螺旋槳轉）
  const hx = CX + 22, hz = cz - 8;
  B.geo('solid', new THREE.CylinderGeometry(7, 7, 0.2, 32), hx, 0.1, hz, 0, 0x3a4048);
  B.box('solid', hx - 2.2, hx - 1.4, 0.2, 0.23, hz - 3, hz + 3, 0xf0f0f0, { col: false });
  B.box('solid', hx + 1.4, hx + 2.2, 0.2, 0.23, hz - 3, hz + 3, 0xf0f0f0, { col: false });
  B.box('solid', hx - 1.4, hx + 1.4, 0.2, 0.23, hz - 0.4, hz + 0.4, 0xf0f0f0, { col: false });
  const heli = 0x3d4a35;
  B.box('solid', hx - 1.6, hx + 1.6, 0.9, 3.3, hz - 3, hz + 2.2, heli);
  B.box('solid', hx - 1.5, hx + 1.5, 1.4, 2.9, hz - 3.6, hz - 3, 0x223040, { col: false });
  B.box('solid', hx - 0.45, hx + 0.45, 2.2, 2.9, hz + 2.2, hz + 9, heli, { col: false });
  B.box('solid', hx - 0.1, hx + 0.1, 2.2, 4.2, hz + 8.4, hz + 9.2, heli, { col: false });
  for (const s of [-1, 1]) B.box('metal', hx + s * 1.3 - 0.1, hx + s * 1.3 + 0.1, 0.2, 0.35, hz - 3.2, hz + 2.4, 0x2a2e33, { col: false });
  B.box('solid', hx - 1.6, hx + 1.6, 3.3, 3.45, hz - 3, hz + 2.2, SNOW, { col: false });
  const rotor = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.5 });
  for (let k = 0; k < 4; k++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 6.5), bladeMat);
    blade.position.z = 3.25;
    const arm = new THREE.Group();
    arm.rotation.y = (k / 4) * PI * 2;
    arm.add(blade);
    rotor.add(arm);
    ctx.disposables.push(blade.geometry);
  }
  ctx.disposables.push(bladeMat);
  rotor.position.set(hx, 3.7, hz - 0.4);
  chunkGroup.add(rotor);
  live.push((dt) => (rotor.rotation.y += dt * 9));
  // 帳篷（暖光）、營火、旗、物資
  for (const [ox, oz] of [[-24, -4], [-24, 10], [-12, -24], [10, -26], [-30, -20]]) {
    const tx = CX + ox, tz = cz + oz;
    B.geo('solid', new THREE.ConeGeometry(4, 3.4, 4), tx, 1.7, tz, PI / 4, 0x5a6b48, 1, 1, 1.4);
    B.geo('solid', new THREE.ConeGeometry(4.05, 0.6, 4), tx, 3.1, tz, PI / 4, SNOW, 0.5, 1, 0.7);
    B.box('glow', tx - 0.8, tx + 0.8, 0, 1.6, tz + 2.75, tz + 2.85, 0xffb347, { col: false });
    B.solid({ x0: tx - 2.6, x1: tx + 2.6, y0: 0, y1: 2.6, z0: tz - 3.6, z1: tz + 2.6 });
  }
  const fx0 = CX - 8, fz0 = cz - 6;
  for (let k = 0; k < 6; k++) B.geo('solid', new THREE.BoxGeometry(1.1, 0.25, 0.3), fx0 + Math.cos(k) * 0.4, 0.15, fz0 + Math.sin(k) * 0.4, k, 0x5a3a24);
  const flameGeo = new THREE.ConeGeometry(0.6, 1.6, 7);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9a2a, toneMapped: false });
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.set(fx0, 0.95, fz0);
  chunkGroup.add(flame);
  ctx.disposables.push(flameGeo, flameMat);
  live.push((dt, t) => {
    flame.scale.set(1 + Math.sin(t * 13) * 0.1, 1 + Math.sin(t * 9.7) * 0.2, 1 + Math.cos(t * 11) * 0.1);
    flame.rotation.y = t * 2;
  });
  for (const [ox, oz] of [[-14, 12], [14, 12]]) {
    const px = CX + ox, pz = cz + oz;
    B.box('metal', px - 0.08, px + 0.08, 0, 8, pz - 0.08, pz + 0.08, 0x8a9096);
    B.box('solid', px + 0.08, px + 2.6, 6.4, 7.9, pz - 0.03, pz + 0.03, 0xf2f2f2, { col: false });
    B.box('solid', px + 0.9, px + 1.8, 6.95, 7.35, pz - 0.04, pz + 0.04, 0xd32f2f, { col: false });
    B.box('solid', px + 1.15, px + 1.55, 6.7, 7.6, pz - 0.04, pz + 0.04, 0xd32f2f, { col: false });
  }
  for (let k = 0; k < 6; k++) {
    const sx = CX + r.range(-32, -14), sz = cz + r.range(-30, -14);
    B.box('solid', sx - 0.6, sx + 0.6, 0, 1.2, sz - 0.6, sz + 0.6, r.pick([0x55683f, 0x4b5d3a]));
  }
  // 無線電塔（紅燈閃）
  const rtx = CX - 34, rtz = cz + 4;
  B.box('metal', rtx - 0.2, rtx + 0.2, 0, 22, rtz - 0.2, rtz + 0.2, 0x8a9096);
  const blinkMat = new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false });
  const blink = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), blinkMat);
  blink.position.set(rtx, 22.3, rtz);
  chunkGroup.add(blink);
  ctx.disposables.push(blink.geometry, blinkMat);
  live.push((dt, t) => (blink.visible = Math.sin(t * 4) > 0));
  // 射燈柱
  for (const [ox, oz] of [[-36, -36], [36, -36], [-36, 18], [36, 18]]) {
    const px = CX + ox, pz = cz + oz;
    B.box('metal', px - 0.15, px + 0.15, 0, 9, pz - 0.15, pz + 0.15, 0x50575f);
    B.box('glow', px - 0.8, px + 0.8, 9, 9.6, pz - 0.4, pz + 0.4, 0xf4fbff, { col: false });
  }
  // 後牆
  B.box('solid', CX - HW - 2, CX + HW + 2, 0, 9, zEnd, zEnd + 2, col);
  B.box('solid', CX - HW - 2, CX + HW + 2, 9, 9.3, zEnd - 0.1, zEnd + 2.1, SNOW, { col: false });
  B.solid({ x0: CX - HW - 2, x1: CX + HW + 2, y0: 0, y1: 80, z0: zEnd, z1: zEnd + 2 });
  // 終點獎勵箱（Safe Zone 入面，Boss 箱款）
  ctx.chest('boss', CX, 0.03, cz - 4, 0, { locked: false, finish: true });
  return { gateZ, zEnd };
}

// ---------------- 主程式 ----------------
export function createCity({ scene, mode = 'easy', seed = 1 }) {
  const mats = cityMaterials();
  const root = new THREE.Group();
  root.name = 'frozen-city';
  scene.add(root);
  const fz = finishZOf(mode);
  const km = RUN_MODES[mode].km;
  const N = Math.floor((km * 1000 - 30) / CHUNK); // 普通段 0..N-1；第 N 段 = 終點
  const chunks = new Map();
  const savedChests = new Map(); // id → chest（拆咗再起都保持開咗／入面啲嘢）
  const notify = [];
  const gemMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion(), _gp = new THREE.Vector3(), _gs = new THREE.Vector3(), _gy = new THREE.Vector3(0, 1, 0);

  const city = {
    root,
    mode,
    finishZ: fz,
    safeZone: { x: CX, z: fz, r: 16 },
    start: { x: CX, y: 0.6, z: CITY.z0 + 34, rotY: 0 },
    trainStop: { x: CX, y: 0, z: CITY.z0 + 42, axis: 'x' },
    atmosphere: { fog: 0xc3cfdc, near: 30, far: 240, sky: 0xb7c5d4 },
    chests: [],
    onChunk: null,
    lastIndex: N,
  };

  function buildChunk(index) {
    const r = rng((seed * 2654435761) ^ ((index + 7) * 40503));
    const B = new Builder();
    const group = new THREE.Group();
    const ctx = { B, r, mats, chunkGroup: group, spawns: [], boss: null, chests: [], live: [], disposables: [], debug: [], special: null, plazaSide: r.chance(0.5) ? 1 : -1 };
    let k = 0;
    ctx.chest = (kind, x, y, z, rotY, extra = {}) => {
      const id = `${index}:${k++}`;
      const m = chestModel(B, mats, kind, x, y, z, rotY);
      group.add(m.pivot);
      let c = savedChests.get(id);
      if (!c) {
        c = { id, x, y, z, kind, opened: false, items: null, rotY, ...(kind === 'boss' && !extra.finish ? { locked: true } : {}), ...extra };
        savedChests.set(id, c);
      }
      c._pivot = m.pivot;
      c._open = c.opened ? 1 : 0;
      m.pivot.rotation.x = c._open * 1.95;
      ctx.chests.push(c);
      return c;
    };
    let zTop, zBot;
    if (index < 0) {
      zTop = CITY.z0 + 60;
      zBot = CITY.z0;
      startArea(ctx, mode);
    } else if (index >= N) {
      zTop = CITY.z0 - N * CHUNK;
      const res = finishArea(ctx, zTop, fz, mode);
      zBot = res.zEnd;
    } else {
      zTop = CITY.z0 - index * CHUNK;
      zBot = zTop - CHUNK;
      const cross = index % 3 === 1 && index > 0;
      if (index % 7 === 4) ctx.special = 'plaza';
      groundStrip(ctx, zBot, zTop, cross ? { noWalk: [zTop - 38, zTop - 22] } : {});
      skyline(ctx, zBot, zTop);
      if (cross) {
        for (const s of [-1, 1]) {
          laneFill(ctx, s, 1, 21, zTop);
          laneFill(ctx, s, 39, 59, zTop);
        }
        crossroad(ctx, zTop - 38, zTop - 22);
        streetProps(ctx, zBot, zTop, { roadblock: false });
      } else {
        for (const s of [-1, 1]) laneFill(ctx, s, 1, 59, zTop);
        streetProps(ctx, zBot, zTop, { roadblock: index % 4 === 2 });
      }
      // 街上刷怪點
      const nStreet = 4 + Math.floor(index / 25);
      for (let i = 0; i < nStreet; i++) ctx.spawns.push({ x: CX + r.range(-10, 10), z: r.range(zBot + 3, zTop - 3), tier: 0 });
      if (index % 8 === 7) {
        ctx.boss = { x: CX + r.range(-4, 4), z: zTop - 30 };
        ctx.chest('boss', CX + r.pick([-1, 1]) * (ROAD + 2), 0.15, zTop - 30, PI / 2);
      }
    }
    const mesh = B.build(mats);
    group.add(mesh);
    // 💎 未開嘅箱：發光寶石（成段一個 InstancedMesh）
    let gems = null;
    if (ctx.chests.length) {
      gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), gemMat, ctx.chests.length);
      gems.frustumCulled = false;
      ctx.chests.forEach((c, i) => {
        c._gems = gems;
        c._gi = i;
        gems.setColorAt(i, new THREE.Color((CHEST_LOOK[c.kind] || CHEST_LOOK.chest).gem));
      });
      group.add(gems);
    }
    root.add(group);
    // 範圍（撞牆查詢用）
    let bz0 = zBot, bz1 = zTop;
    for (const b of B.boxes) {
      if (b.z0 < bz0) bz0 = b.z0;
      if (b.z1 > bz1) bz1 = b.z1;
    }
    // 刷怪點：唔好喺箱入面
    const frac = (CITY.z0 - (zTop + zBot) / 2) / (km * 1000);
    const lv = RUN_MODES[mode].levelMul;
    const tierBase = Math.max(1, Math.min(5, 1 + Math.floor(Math.max(0, frac) * 3 * Math.min(lv, 1.7) + (lv > 2 ? 1 : 0))));
    const spawns = [];
    for (const s of ctx.spawns) {
      const blocked = B.boxes.some((b) => b.y0 < 1.8 && b.y1 > 0.3 && s.x > b.x0 - 0.9 && s.x < b.x1 + 0.9 && s.z > b.z0 - 0.9 && s.z < b.z1 + 0.9);
      if (blocked) continue;
      spawns.push({ x: s.x, z: s.z, tier: Math.min(5, tierBase + (r.chance(0.2) ? 1 : 0)), inside: !!s.inside });
    }
    const chunk = {
      index, z0: zTop, z1: zBot, group, boxes: B.boxes, bz0, bz1, chests: ctx.chests,
      spawns: index < 0 ? [] : spawns, boss: ctx.boss, live: ctx.live, disposables: ctx.disposables, debug: ctx.debug,
    };
    chunks.set(index, chunk);
    if (index >= 0) notify.push(chunk);
    refreshChests();
    return chunk;
  }

  function disposeChunk(ch) {
    root.remove(ch.group);
    ch.group.traverse((o) => {
      if (o.isMesh || o.isPoints) o.geometry?.dispose();
    });
    for (const c of ch.chests) c._pivot = c._gems = null;
    for (const d of ch.disposables) d.dispose?.();
    chunks.delete(ch.index);
    refreshChests();
  }

  function refreshChests() {
    city.chests = [];
    for (const ch of chunks.values()) for (const c of ch.chests) city.chests.push(c);
  }

  const indexAt = (z) => Math.floor((CITY.z0 - z) / CHUNK);
  function wanted(playerZ) {
    const i = indexAt(playerZ);
    const lo = Math.max(-1, i - BEHIND);
    const hi = Math.min(N, i + AHEAD);
    return [lo, hi];
  }

  // ❄️ 落雪
  const FLAKES = 2600;
  const snowGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(FLAKES * 3);
  const sv = new Float32Array(FLAKES);
  const sr = rng(seed + 99);
  for (let i = 0; i < FLAKES; i++) {
    sp[i * 3] = CX + sr.range(-HW, HW);
    sp[i * 3 + 1] = sr.range(0, 30);
    sp[i * 3 + 2] = CITY.z0 + sr.range(-70, 70);
    sv[i] = sr.range(1.2, 2.6);
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snow = new THREE.Points(snowGeo, mats.flake);
  snow.frustumCulled = false;
  root.add(snow);

  // 一開始：起點 + 前面幾段（同步）
  for (let i = -1; i <= 3; i++) buildChunk(i);

  let lastZ = city.start.z;
  city.update = (playerZ, dt = 0.016, time = performance.now() / 1000) => {
    lastZ = playerZ;
    const [lo, hi] = wanted(playerZ);
    // 拆遠嘅
    for (const ch of [...chunks.values()]) if (ch.index < lo || ch.index > hi) disposeChunk(ch);
    // 每格最多起一段（最近嗰段先）
    let best = null;
    for (let i = lo; i <= hi; i++) if (!chunks.has(i) && (best === null || Math.abs(i - indexAt(playerZ)) < Math.abs(best - indexAt(playerZ)))) best = i;
    if (best !== null) buildChunk(best);
    // 通知 bunker.js（有新段）
    if (city.onChunk) while (notify.length) {
      const ch = notify.shift();
      if (chunks.get(ch.index) === ch) city.onChunk({ index: ch.index, z0: ch.z0, z1: ch.z1, spawns: ch.spawns, boss: ch.boss });
    }
    // 動畫
    for (const ch of chunks.values()) for (const fn of ch.live) fn(dt, time);
    for (const c of city.chests) {
      if (!c._pivot) continue;
      const target = c.opened ? 1 : 0;
      if (c._open !== target) {
        c._open += Math.sign(target - c._open) * Math.min(Math.abs(target - c._open), dt * 2.6);
        const k = c._open;
        c._pivot.rotation.x = (1 - (1 - k) ** 3) * 1.95 + Math.sin(k * PI) * 0.15;
      }
      if (c._gems) {
        const L = CHEST_LOOK[c.kind] || CHEST_LOOK.chest;
        const show = !c.opened && (!c.locked || Math.sin(time * 6) > 0);
        const k = c.kind === 'boss' ? 0.22 : 0.12;
        const ox = -(L.d / 2 + 0.03) * Math.sin(c.rotY), oz = -(L.d / 2 + 0.03) * Math.cos(c.rotY);
        _gp.set(c.x + ox, c.y + L.h + L.lidH + 0.18 + Math.sin(time * 3 + c.z) * 0.05, c.z + oz);
        _gq.setFromAxisAngle(_gy, time * 2 + c.x);
        _gs.set(show ? k : 0, show ? k * 1.5 : 0, show ? k : 0);
        c._gems.setMatrixAt(c._gi, _gm.compose(_gp, _gq, _gs));
        c._gems.instanceMatrix.needsUpdate = true;
      }
    }
    // 雪
    const zc = playerZ;
    for (let i = 0; i < FLAKES; i++) {
      let y = sp[i * 3 + 1] - sv[i] * dt;
      if (y < 0) y += 30;
      sp[i * 3 + 1] = y;
      sp[i * 3] += Math.sin(time * 0.7 + i) * 0.4 * dt + 0.35 * dt;
      if (sp[i * 3] > CX + HW) sp[i * 3] -= HW * 2;
      let z = sp[i * 3 + 2];
      if (z < zc - 70) z += 140;
      else if (z > zc + 70) z -= 140;
      sp[i * 3 + 2] = z;
    }
    snowGeo.attributes.position.needsUpdate = true;
  };

  city.boxesNear = (x, z, r = 1) => {
    const out = [];
    for (const ch of chunks.values()) {
      if (z + r < ch.bz0 || z - r > ch.bz1) continue;
      for (const b of ch.boxes) if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) out.push(b);
    }
    return out;
  };

  city.raycast = (o, d, max = 200, opts = {}) => {
    const ex = o.x + d.x * max, ez = o.z + d.z * max;
    const minX = Math.min(o.x, ex), maxX = Math.max(o.x, ex), minZ = Math.min(o.z, ez), maxZ = Math.max(o.z, ez);
    const minY = Math.min(o.y, o.y + d.y * max), maxY = Math.max(o.y, o.y + d.y * max);
    const list = [];
    for (const ch of chunks.values()) {
      if (maxZ < ch.bz0 || minZ > ch.bz1) continue;
      for (const b of ch.boxes) if (b.x1 >= minX && b.x0 <= maxX && b.z1 >= minZ && b.z0 <= maxZ && b.y1 >= minY && b.y0 <= maxY) list.push(b);
    }
    return raycastBoxes(o, d, max, list, opts);
  };

  city.openChest = (chest) => {
    if (!chest || chest.opened) return;
    chest.opened = true;
  };

  city.chunkAt = (z) => chunks.get(indexAt(z)) || null;
  city._chunks = chunks; // 測試用

  city.dispose = () => {
    for (const ch of [...chunks.values()]) disposeChunk(ch);
    root.remove(snow);
    snowGeo.dispose();
    gemMat.dispose();
    scene.remove(root);
    disposeCityMaterials();
  };

  return city;
}
