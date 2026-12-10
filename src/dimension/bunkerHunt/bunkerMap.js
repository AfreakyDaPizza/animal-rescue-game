// 💥 Bunker 入面（Issue #38 第 3a 階段）：一格格房（20 米）砌出嚟，20 款 = 10 個主題 × 2（BUNKER_TYPES 喺 src/data/bunkerHunt.js）
// 小朋友：「go inside ( 20 different variations) and then you'll see a lot of loot which you can smack it with your shovel to get cores and chips
//   defeat the boss to earn a keycard and follow the arrow to the secret panel get the big loot and smash the panel」
// 每次入 Bunker 先起，出返嚟 dispose()（物料用 kit.js mats() 共用，唔使 dispose；幾何會 dispose）。
// 擺喺 BUNKER_AT（shape.js，x +6000）。入口房 = (0, 0)，-z = 向前。地面 y = 0。
//
// const map = buildBunkerMap(scene, type)
//   map.boxes、map.near(x, z, r)            撞牆
//   map.entry = { x, z }（梯）、map.boss = { x, z, r }（Boss 房中心）、map.vault = { x, z }、map.vaultDoor（open(k)、opened、x、z）
//   map.panel = { x, y, z, hp, max, smash(k) }、map.pile = { x, z, take() }（大獎）
//   map.loot = [{ type, x, y, z, hp, max, broken }]、map.hitLoot(item) / map.breakLoot(item)
//   map.minionSpots = [{ x, z }]、map.cellOf(x, z)、map.nextStep(fromX, fromZ, toX, toZ) → { x, z }（箭咀跟住條路）
//   map.update(dt, time)、map.dispose()

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBuilder, plainSign, textSign, rng, boxGrid } from '../kit.js';
import { BUNKER_AT } from '../shape.js';
import { LOOT, LOOT_PER_ROOM, MINIONS, PANEL_HITS } from '../../data/bunkerHunt.js';
import { ensureBunkerMats, tbox, poster, POSTERS, pipes, vent, wallLamp, extinguisher } from './bunkerArt.js'; // 🎨 2026-12-10：牆／地紋理、水管、海報、牆燈

const PI = Math.PI;
export const C = 20; // 一格幾大
const HW = C / 2;
const WALL = 0.5;
const DOOR_W = 4.6;
const DOOR_H = 4.6;
const ROOM_H = 6.5;
const BOSS_H = 9.5;
const HALL_W = 3.2; // 走廊半闊

// ---------- 主題（樣）----------
// wall / floor = 牆／地顏色，floorKey / wallKey = kit.js 物料，glow = 燈色（> 1 = bloom），light = 燈（借 fountainLight）
// 2026-12-10：wallKey / floorKey 可以用 bunkerArt.js 嘅 bh_conc（石屎板）、bh_steel（鉚釘鐵板）、bh_tile（瓷磚）、bh_grate（防滑鐵地台）
//   accent = 牆腳嗰條油漆帶、pipe = 水管顏色、posters = 呢個主題貼邊幾款海報（bunkerArt.js atlas 0–7）
export const THEMES = {
  storage: { wall: 0xb5a796, wallKey: 'bh_conc', floor: 0x9a8f86, floorKey: 'wood', glow: [2.6, 1.5, 0.5], light: 0xffa24a, fog: 0x1a120c, accent: 0xb8452c, pipe: 0x8a5a3c, posters: [0, 3, 5, 2] },
  toxlab: { wall: 0xd8efe0, wallKey: 'bh_tile', floor: 0xb4c4b8, floorKey: 'bh_tile', glow: [0.6, 2.6, 0.5], light: 0x76ff03, fog: 0x0b1a0d, accent: 0x2e7d32, pipe: 0x5f8a50, posters: [1, 7, 4, 2] },
  armoury: { wall: 0xa9bccd, wallKey: 'bh_steel', floor: 0x9aa6b4, floorKey: 'bh_grate', glow: [0.5, 1.8, 2.8], light: 0x40c4ff, fog: 0x0b1420, accent: 0x1565c0, pipe: 0x56606c, posters: [4, 2, 6, 0] },
  candy: { wall: 0xffd6e4, wallKey: 'bh_tile', floor: 0xf3c1d0, floorKey: 'bh_tile', glow: [2.8, 0.7, 1.6], light: 0xff4fa0, fog: 0x200b14, accent: 0xe53935, pipe: 0xd81b60, posters: [3, 5, 2, 0] },
  icecave: { wall: 0xa8dcff, wallKey: 'ice', floor: 0xe8f4ff, floorKey: 'snow', glow: [0.5, 2.0, 2.8], light: 0x7fe8ff, fog: 0x0a1a2a, accent: 0x4fc3f7, pipe: 0x6f9fc0, posters: [2, 6] },
  generator: { wall: 0x767e8a, wallKey: 'bh_steel', floor: 0x808894, floorKey: 'bh_grate', glow: [2.8, 2.3, 0.4], light: 0xffd740, fog: 0x14130a, accent: 0xffb300, pipe: 0x9e7b1f, posters: [2, 4, 6, 5] },
  toys: { wall: 0xe9d6b8, wallKey: 'plaster', floor: 0xb58a62, floorKey: 'wood', glow: [2.6, 1.8, 0.8], light: 0xffc061, fog: 0x1a120a, accent: 0xc62828, pipe: 0x7a5a3c, posters: [3, 0, 5, 4] },
  coal: { wall: 0xa08262, wallKey: 'wood', floor: 0x7a7280, floorKey: 'cobble', glow: [2.8, 1.3, 0.3], light: 0xff8a30, fog: 0x120c08, accent: 0x4e342e, pipe: 0x5d4037, posters: [4, 2, 0] },
  globes: { wall: 0xddd6f2, wallKey: 'bh_conc', floor: 0xc8c0e0, floorKey: 'bh_tile', glow: [1.6, 0.8, 2.8], light: 0xb388ff, fog: 0x140c22, accent: 0x6a1b9a, pipe: 0x7e57c2, posters: [6, 5, 7, 3] },
  servers: { wall: 0x58606e, wallKey: 'bh_steel', floor: 0x5a626e, floorKey: 'bh_grate', glow: [0.4, 2.6, 1.2], light: 0x00e676, fog: 0x07140c, accent: 0x00c853, pipe: 0x37474f, posters: [6, 1, 7, 2] },
};

// ---------- 戰利品樣（共用幾何，InstancedMesh）----------
let LOOT_GEO = null;
function colored(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal'].includes(n)) g.deleteAttribute(n);
  const arr = new Float32Array(g.attributes.position.count * 3);
  const col = Array.isArray(c) ? c : new THREE.Color(c).toArray();
  for (let i = 0; i < g.attributes.position.count; i++) arr.set(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const bx = (w, h, d, x, y, z, c, ry = 0) => colored(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const cy = (r, h, x, y, z, c, seg = 10) => colored(new THREE.CylinderGeometry(r, r, h, seg).translate(x, y, z), c);
function lootGeos() {
  if (LOOT_GEO) return LOOT_GEO;
  const G = {};
  // 📦 木箱（K 字烙印）
  G.crate = {
    body: mergeGeometries([bx(1.2, 1.2, 1.2, 0, 0.6, 0, 0xa0703f), bx(1.26, 0.16, 1.26, 0, 0.1, 0, 0x6b4426), bx(1.26, 0.16, 1.26, 0, 1.1, 0, 0x6b4426), bx(0.16, 1.26, 1.26, -0.55, 0.6, 0, 0x6b4426), bx(0.16, 1.26, 1.26, 0.55, 0.6, 0, 0x6b4426), bx(0.5, 0.5, 0.05, 0, 0.6, 0.62, 0x3a2414)]),
    glow: mergeGeometries([bx(0.3, 0.3, 0.04, 0, 0.6, 0.65, [2.6, 0.6, 0.3])]),
  };
  // 🛢️ 鐵桶
  G.barrel = {
    body: mergeGeometries([cy(0.55, 1.4, 0, 0.7, 0, 0x3d6f8a), cy(0.58, 0.12, 0, 0.25, 0, 0x22303a), cy(0.58, 0.12, 0, 1.15, 0, 0x22303a), cy(0.5, 0.06, 0, 1.42, 0, 0x22303a)]),
    glow: mergeGeometries([cy(0.585, 0.18, 0, 0.7, 0, [0.4, 2.2, 2.6])]),
  };
  // 🎁 結冰禮物
  G.present = {
    body: mergeGeometries([bx(1.0, 0.9, 1.0, 0, 0.45, 0, 0xd32f2f), bx(1.06, 0.18, 0.18, 0, 0.45, 0, 0xffc107), bx(0.18, 0.92, 1.06, 0, 0.45, 0, 0xffc107), bx(1.1, 0.12, 1.1, 0, 0.95, 0, 0xe3f6ff)]),
    glow: mergeGeometries([bx(0.4, 0.25, 0.12, -0.12, 1.08, 0, [2.6, 2.1, 0.5], 0.6), bx(0.4, 0.25, 0.12, 0.12, 1.08, 0, [2.6, 2.1, 0.5], -0.6)]),
  };
  // 🖥️ 電腦（螢幕發光）
  G.computer = {
    body: mergeGeometries([bx(1.4, 0.9, 0.8, 0, 0.45, 0, 0x4a5260), bx(1.3, 0.9, 0.18, 0, 1.4, -0.2, 0x2a2f38), bx(0.2, 0.25, 0.2, 0, 0.98, -0.2, 0x2a2f38), bx(1.0, 0.06, 0.35, 0, 0.93, 0.15, 0x1d2128)]),
    glow: mergeGeometries([bx(1.12, 0.72, 0.04, 0, 1.4, -0.1, [0.3, 2.4, 1.2]), bx(0.12, 0.08, 0.04, 0.5, 0.6, 0.42, [2.6, 0.4, 0.3])]),
  };
  // 🔒 小保險箱
  G.safe = {
    body: mergeGeometries([bx(1.1, 1.2, 1.0, 0, 0.6, 0, 0x5f6b78), bx(0.9, 1.0, 0.06, 0, 0.62, 0.52, 0x4b5561), cy(0.18, 0.08, 0.2, 0.7, 0.56, 0x2a2f38)]),
    glow: mergeGeometries([bx(0.12, 0.12, 0.04, -0.3, 1.0, 0.56, [2.6, 2.2, 0.4])]),
  };
  for (const k of Object.keys(G)) for (const p of ['body', 'glow']) G[k][p].rotateY(0);
  // 每件嘢撞到嘅大細（半闊）
  G.crate.r = 0.75; G.barrel.r = 0.65; G.present.r = 0.65; G.computer.r = 0.8; G.safe.r = 0.7;
  LOOT_GEO = G;
  return G;
}
let LOOT_MATS = null;
const lootMats = () => (LOOT_MATS ||= {
  body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.2 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
});

// ---------- 畫面板螢幕 ----------
function panelScreen() {
  return textSign(3.4, 2.0, (ctx, W, H) => {
    ctx.fillStyle = '#05140a';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#3cff7a';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = '#3cff7a';
    ctx.font = `800 ${H * 0.16}px Fredoka, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText("K & T SECRET CONTROL", W / 2, H * 0.2);
    // Krampus 角 logo
    ctx.fillStyle = '#ff3d5a';
    ctx.beginPath();
    ctx.moveTo(W * 0.36, H * 0.78); ctx.lineTo(W * 0.3, H * 0.3); ctx.lineTo(W * 0.44, H * 0.62);
    ctx.moveTo(W * 0.64, H * 0.78); ctx.lineTo(W * 0.7, H * 0.3); ctx.lineTo(W * 0.56, H * 0.62);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.62, H * 0.14, 0, PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3cff7a';
    ctx.font = `700 ${H * 0.09}px Fredoka, system-ui, sans-serif`;
    ctx.fillText('ALL BUNKERS: ONLINE ▮', W / 2, H * 0.92);
  }, { glow: 1.6 });
}

export function buildBunkerMap(scene, type) {
  const T = THEMES[type.theme] || THEMES.storage;
  const r = rng(type.seed);
  const OX = BUNKER_AT.x;
  const OZ = BUNKER_AT.z;
  const group = new THREE.Group();
  group.name = `bunker-${type.id}`;
  scene.add(group);

  // ================= 佈局 =================
  const key = (i, j) => `${i},${j}`;
  const DIRS = [[0, 1], [1, 0], [-1, 0], [0, -1]]; // j+1 = 向前（-z）
  let cells, links, path, vaultCell, sides;
  for (let attempt = 0; attempt < 60; attempt++) {
    cells = new Map();
    links = new Set();
    const addCell = (i, j, kind) => cells.set(key(i, j), { i, j, kind, links: new Set() });
    const link = (a, b) => {
      links.add(`${key(a.i, a.j)}|${key(b.i, b.j)}`);
      links.add(`${key(b.i, b.j)}|${key(a.i, a.j)}`);
      a.links.add(key(b.i, b.j));
      b.links.add(key(a.i, a.j));
    };
    addCell(0, 0, 'entry');
    path = [cells.get(key(0, 0))];
    let ok = true;
    let last = [0, 1];
    for (let n = 0; n < type.rooms; n++) {
      const cur = path[path.length - 1];
      const opts = DIRS.slice(0, 3).filter(([di, dj]) => !cells.has(key(cur.i + di, cur.j + dj)) && Math.abs(cur.i + di) <= 3);
      if (!opts.length) { ok = false; break; }
      // 多數直行，有時轉彎
      let d = opts.find((o) => o[0] === last[0] && o[1] === last[1] && r() < 0.55) || opts[Math.floor(r() * opts.length)];
      if (n === 0) d = [0, 1];
      last = d;
      addCell(cur.i + d[0], cur.j + d[1], n === type.rooms - 1 ? 'boss' : 'room');
      const nx = cells.get(key(cur.i + d[0], cur.j + d[1]));
      link(cur, nx);
      path.push(nx);
    }
    if (!ok) continue;
    const boss = path[path.length - 1];
    const free = (c) => DIRS.filter(([di, dj]) => !cells.has(key(c.i + di, c.j + dj)));
    const vf = free(boss).sort((a, b) => (b[1] === last[1] && b[0] === last[0]) - (a[1] === last[1] && a[0] === last[0]));
    if (!vf.length) continue;
    addCell(boss.i + vf[0][0], boss.j + vf[0][1], 'vault');
    vaultCell = cells.get(key(boss.i + vf[0][0], boss.j + vf[0][1]));
    link(boss, vaultCell);
    // 旁邊加 1–2 間寶物房
    sides = [];
    const want = 1 + (r() < 0.6 ? 1 : 0);
    for (let k = 0; k < 12 && sides.length < want; k++) {
      const host = path[1 + Math.floor(r() * (path.length - 2))];
      if (!host || host.kind !== 'room') continue;
      const f = free(host).filter(([di, dj]) => !(di === 0 && dj === -1 && host.j === 0));
      if (!f.length) continue;
      const d = f[Math.floor(r() * f.length)];
      addCell(host.i + d[0], host.j + d[1], 'side');
      const sc = cells.get(key(host.i + d[0], host.j + d[1]));
      link(host, sc);
      sides.push(sc);
    }
    break;
  }
  // 走廊：兩邊直通、普通房，有時變走廊
  for (const c of cells.values()) {
    if (c.kind !== 'room' || c.links.size !== 2) continue;
    const ls = [...c.links].map((k) => k.split(',').map(Number));
    const straight = ls[0][0] === ls[1][0] || ls[0][1] === ls[1][1];
    if (straight && r() < 0.45) {
      c.kind = 'hall';
      c.axis = ls[0][0] === ls[1][0] ? 'z' : 'x';
    }
  }
  const center = (c) => ({ x: OX + c.i * C, z: OZ - c.j * C });

  // ================= 起 =================
  ensureBunkerMats();
  const B = createBuilder();
  const wallC = T.wall;
  const floorC = T.floor;
  const glow = T.glow;
  const decorR = rng(type.seed * 3 + 1);
  const minionSpots = [];
  const lootSpots = [];
  for (const c of cells.values()) {
    const { x: cx, z: cz } = center(c);
    const hgt = c.kind === 'boss' ? BOSS_H : c.kind === 'hall' ? 5 : ROOM_H;
    const hall = c.kind === 'hall';
    const xw = hall && c.axis === 'z' ? HALL_W : HW;
    const zw = hall && c.axis === 'x' ? HALL_W : HW;
    // 地 + 天花
    tbox(B, T.floorKey, cx - xw, cx + xw, -0.4, 0, cz - zw, cz + zw, floorC);
    tbox(B, 'bh_steel', cx - xw, cx + xw, hgt, hgt + 0.4, cz - zw, cz + zw, 0x4a4e58);
    // 四面牆（有門就開口）
    const sidesW = [
      { dir: [0, 1], a: 'x', at: cz - zw, span: [cx - xw, cx + xw] }, // 前（-z）
      { dir: [0, -1], a: 'x', at: cz + zw, span: [cx - xw, cx + xw] }, // 後（+z）
      { dir: [1, 0], a: 'z', at: cx + xw, span: [cz - zw, cz + zw] }, // 右（+x）
      { dir: [-1, 0], a: 'z', at: cx - xw, span: [cz - zw, cz + zw] }, // 左（-x）
    ];
    for (const s of sidesW) {
      const nb = key(c.i + s.dir[0], c.j + s.dir[1]);
      const door = c.links.has(nb);
      const t0 = s.at - WALL / 2, t1 = s.at + WALL / 2;
      const segs = door ? [[s.span[0], (s.span[0] + s.span[1]) / 2 - DOOR_W / 2], [(s.span[0] + s.span[1]) / 2 + DOOR_W / 2, s.span[1]]] : [s.span];
      const inward = s.dir[1] !== 0 ? s.dir[1] : -s.dir[0]; // 向房入面係 + 定 −
      for (const [u0, u1] of segs) {
        if (u1 - u0 < 0.05) continue;
        if (s.a === 'x') tbox(B, T.wallKey, u0, u1, 0, hgt, t0, t1, wallC, { col: true });
        else tbox(B, T.wallKey, t0, t1, 0, hgt, u0, u1, wallC, { col: true });
        // 牆腳油漆帶 + 踢腳板
        const f0 = s.at + inward * (WALL / 2), f1 = s.at + inward * (WALL / 2 + 0.04);
        const lo = Math.min(f0, f1), hi = Math.max(f0, f1);
        if (s.a === 'x') {
          B.box('paint', u0, u1, 0.95, 1.2, lo, hi, T.accent);
          B.box('dark', u0, u1, 0, 0.28, lo, hi + (inward > 0 ? 0.02 : 0), 0x2f333b);
        } else {
          B.box('paint', lo, hi, 0.95, 1.2, u0, u1, T.accent);
          B.box('dark', lo, hi + (inward > 0 ? 0.02 : 0), 0, 0.28, u0, u1, 0x2f333b);
        }
      }
      if (door) {
        const m = (s.span[0] + s.span[1]) / 2;
        // 門楣 + 黃黑門框
        if (s.a === 'x') {
          tbox(B, T.wallKey, m - DOOR_W / 2, m + DOOR_W / 2, DOOR_H, hgt, t0, t1, wallC, { col: true });
          B.box('hazard', m - DOOR_W / 2 - 0.25, m - DOOR_W / 2, 0, DOOR_H, t0 - 0.05, t1 + 0.05, 0xffffff);
          B.box('hazard', m + DOOR_W / 2, m + DOOR_W / 2 + 0.25, 0, DOOR_H, t0 - 0.05, t1 + 0.05, 0xffffff);
        } else {
          tbox(B, T.wallKey, t0, t1, DOOR_H, hgt, m - DOOR_W / 2, m + DOOR_W / 2, wallC, { col: true });
          B.box('hazard', t0 - 0.05, t1 + 0.05, 0, DOOR_H, m - DOOR_W / 2 - 0.25, m - DOOR_W / 2, 0xffffff);
          B.box('hazard', t0 - 0.05, t1 + 0.05, 0, DOOR_H, m + DOOR_W / 2, m + DOOR_W / 2 + 0.25, 0xffffff);
        }
      }
      // 牆腳線（發光）
      if (!hall) {
        if (s.a === 'x') B.box('glow', s.span[0], s.span[1], 0.02, 0.1, s.at - (s.dir[1] > 0 ? -0.3 : 0.3), s.at - (s.dir[1] > 0 ? -0.34 : 0.34), glow.map((v) => v * 0.5));
        else B.box('glow', s.at - (s.dir[0] > 0 ? 0.3 : -0.3) - 0.02, s.at - (s.dir[0] > 0 ? 0.3 : -0.3) + 0.02, 0.02, 0.1, s.span[0], s.span[1], glow.map((v) => v * 0.5));
      }
    }
    // 天花燈
    if (hall) {
      for (let k = -3; k <= 3; k += 2) {
        if (c.axis === 'z') B.box('glow', cx - 0.3, cx + 0.3, hgt - 0.08, hgt, cz + k * 2.5 - 1, cz + k * 2.5 + 1, glow);
        else B.box('glow', cx + k * 2.5 - 1, cx + k * 2.5 + 1, hgt - 0.08, hgt, cz - 0.3, cz + 0.3, glow);
      }
      // 走廊兩邊水管 + 電線 + 牆燈
      for (const s of [-1, 1]) {
        if (c.axis === 'z') {
          B.geo('dark', new THREE.CylinderGeometry(0.18, 0.18, C, 8), cx + s * (HALL_W - 0.4), hgt - 0.6, cz, s < 0 ? T.pipe : 0x5f6670, { rx: PI / 2 });
          B.geo('dark', new THREE.CylinderGeometry(0.06, 0.06, C, 5), cx + s * (HALL_W - 0.3), hgt - 1.05, cz, 0x1d1f24, { rx: PI / 2 });
          wallLamp(B, 'z', cz + s * 4, cx - s * (HALL_W - WALL / 2), 2.9, s, glow);
        } else {
          B.geo('dark', new THREE.CylinderGeometry(0.18, 0.18, C, 8), cx, hgt - 0.6, cz + s * (HALL_W - 0.4), s < 0 ? T.pipe : 0x5f6670, { rz: PI / 2 });
          B.geo('dark', new THREE.CylinderGeometry(0.06, 0.06, C, 5), cx, hgt - 1.05, cz + s * (HALL_W - 0.3), 0x1d1f24, { rz: PI / 2 });
          wallLamp(B, 'x', cx + s * 4, cz - s * (HALL_W - WALL / 2), 2.9, s, glow);
        }
      }
      // 地下兩條黃線
      for (const s of [-1, 1]) {
        if (c.axis === 'z') B.box('paint', cx + s * 1.6 - 0.06, cx + s * 1.6 + 0.06, 0.005, 0.02, cz - HW, cz + HW, 0xd4a72c);
        else B.box('paint', cx - HW, cx + HW, 0.005, 0.02, cz + s * 1.6 - 0.06, cz + s * 1.6 + 0.06, 0xd4a72c);
      }
    } else {
      for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
        B.box('glow', cx + a - 1.2, cx + a + 1.2, hgt - 0.08, hgt, cz + b - 0.3, cz + b + 0.3, glow);
        B.box('dark', cx + a - 1.35, cx + a + 1.35, hgt - 0.14, hgt - 0.02, cz + b - 0.42, cz + b - 0.3, 0x23262d); // 燈罩邊
        B.box('dark', cx + a - 1.35, cx + a + 1.35, hgt - 0.14, hgt - 0.02, cz + b + 0.3, cz + b + 0.42, 0x23262d);
      }
      // 天花樑
      for (const k of [-6, 0, 6]) B.box('dark', cx + k - 0.25, cx + k + 0.25, hgt - 0.6, hgt, cz - HW, cz + HW, 0x3a3e48);
      roomDetails(B, T, c, cx, cz, hgt, decorR);
    }
    // 裝飾 + 戰利品 + 怪
    if (c.kind === 'room' || c.kind === 'side' || c.kind === 'entry') decorate(B, T, type.theme, cx, cz, hgt, c, decorR);
    if (c.kind === 'boss') bossRoomDecor(B, T, cx, cz, hgt);
    if (c.kind === 'room' || c.kind === 'side' || c.kind === 'hall') {
      const n = c.kind === 'hall' ? 2 : LOOT_PER_ROOM[0] + Math.floor(decorR() * (LOOT_PER_ROOM[1] - LOOT_PER_ROOM[0] + 1)) + (c.kind === 'side' ? 3 : 0);
      for (let k = 0; k < n; k++) {
        const lx = hall && c.axis === 'z' ? decorR.range(-1.6, 1.6) : decorR.range(-6.2, 6.2);
        const lz = hall && c.axis === 'x' ? decorR.range(-1.6, 1.6) : decorR.range(-6.2, 6.2);
        if (Math.hypot(lx, lz) < 1.8 && c.kind !== 'hall') continue;
        lootSpots.push({ x: cx + lx, z: cz + lz, side: c.kind === 'side' });
      }
      if (c.kind === 'room') minionSpots.push({ x: cx + decorR.range(-3, 3), z: cz + decorR.range(-3, 3) });
    }
  }

  // ================= 🪜 入口（梯 + 光）=================
  const entry = center(path[0]);
  const ex = entry.x, ez = entry.z + 5;
  for (const s of [-1, 1]) B.box('dark', ex + s * 0.6 - 0.08, ex + s * 0.6 + 0.08, 0, ROOM_H, ez - 0.08, ez + 0.08, 0x8a929e);
  for (let y = 0.4; y < ROOM_H; y += 0.45) B.box('dark', ex - 0.6, ex + 0.6, y - 0.04, y + 0.04, ez - 0.06, ez + 0.06, 0x8a929e);
  B.box('glow', ex - 1.4, ex + 1.4, ROOM_H - 0.05, ROOM_H + 0.01, ez - 1.4, ez + 1.4, [2.4, 2.4, 2.6]); // 天井透光
  B.box('hazard', ex - 1.6, ex + 1.6, 0.005, 0.03, ez - 1.6, ez + 1.6, 0xffffff);
  const exitSign = plainSign(2.4, 0.7, ['⬆ EXIT'], { bg: '#0d2a12', border: '#69f0ae', color: '#c8ffd8' });
  exitSign.position.set(ex, 3.6, ez - 0.25);
  group.add(exitSign);
  const nameSign = plainSign(5.6, 1.1, [`${type.emoji} ${type.name.toUpperCase()}`], { bg: '#1a0a0e', border: '#ff5252', color: '#ffe0e0' });
  nameSign.position.set(entry.x, 4.6, entry.z - HW + 0.35);
  group.add(nameSign);

  // ================= 🔐 寶庫門 + 💻 秘密面板 + 💰 大獎 =================
  const bossC = path[path.length - 1];
  const bc = center(bossC);
  const vc = center(vaultCell);
  const ddx = Math.sign(vc.x - bc.x), ddz = Math.sign(vc.z - bc.z);
  const doorX = (bc.x + vc.x) / 2, doorZ = (bc.z + vc.z) / 2;
  const vaultDoor = new THREE.Group();
  {
    const steel = new THREE.MeshStandardMaterial({ color: 0x7a8696, roughness: 0.35, metalness: 0.75 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.4, DOOR_H + 0.2, 1.4), steel);
    slab.position.y = (DOOR_H + 0.2) / 2;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.12, 6, 16), new THREE.MeshStandardMaterial({ color: 0xffc107, metalness: 0.8, roughness: 0.3 }));
    wheel.position.set(0, 2.4, 0.75);
    const wheel2 = wheel.clone();
    wheel2.position.z = -0.75;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.42, 0.3, 1.42), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.3, 0.3), toneMapped: false }));
    stripe.position.y = 4.1;
    vaultDoor.add(slab, wheel, wheel2, stripe);
    vaultDoor.userData = { wheel, wheel2, stripe };
    vaultDoor.position.set(doorX, 0, doorZ);
    vaultDoor.rotation.y = ddx !== 0 ? PI / 2 : 0;
    group.add(vaultDoor);
  }
  const vdBox = ddx !== 0
    ? { x0: doorX - 0.9, x1: doorX + 0.9, y0: 0, y1: DOOR_H + 0.3, z0: doorZ - DOOR_W / 2 - 0.3, z1: doorZ + DOOR_W / 2 + 0.3 }
    : { x0: doorX - DOOR_W / 2 - 0.3, x1: doorX + DOOR_W / 2 + 0.3, y0: 0, y1: DOOR_H + 0.3, z0: doorZ - 0.9, z1: doorZ + 0.9 };
  // 讀卡機（門邊，喺 Boss 房嗰面）
  const readerPos = ddx !== 0
    ? { x: doorX - ddx * 0.7, z: doorZ + DOOR_W / 2 + 0.9 }
    : { x: doorX + DOOR_W / 2 + 0.9, z: doorZ - ddz * 0.7 };
  const reader = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.3), new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.5, metalness: 0.5 }));
    body.position.y = 1.5;
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.2, 0.2), toneMapped: false }));
    led.position.set(0, 1.78, 0.16);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0x050505 }));
    slot.position.set(0, 1.4, 0.16);
    reader.add(body, led, slot);
    reader.userData.led = led;
    reader.position.set(readerPos.x, 0, readerPos.z);
    reader.rotation.y = Math.atan2(bc.x - readerPos.x, bc.z - readerPos.z);
    group.add(reader);
  }
  // 💻 秘密面板（寶庫最入面嗰幅牆）
  const pdx = vc.x + ddx * (HW - 1.4), pdz = vc.z + ddz * (HW - 1.4);
  const panel = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 1.2), new THREE.MeshStandardMaterial({ color: 0x353b46, roughness: 0.4, metalness: 0.6 }));
    body.position.y = 1.9;
    const screen = panelScreen();
    screen.position.set(0, 2.4, 0.62);
    const btnMat = [new THREE.Color(2.6, 0.3, 0.3), new THREE.Color(0.3, 2.6, 0.5), new THREE.Color(2.6, 2.2, 0.3), new THREE.Color(0.3, 1.2, 2.8)].map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
    const desk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 1.6), new THREE.MeshStandardMaterial({ color: 0x23272f, roughness: 0.5, metalness: 0.5 }));
    desk.position.set(0, 0.95, 0.9);
    desk.rotation.x = 0.25;
    panel.add(body, screen, desk);
    for (let k = 0; k < 8; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.28), btnMat[k % 4]);
      b.position.set(-1.5 + k * 0.43, 1.15, 0.9);
      b.rotation.x = 0.25;
      panel.add(b);
    }
    // 兩條天線 + 紅燈
    for (const s of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), body.material);
      ant.position.set(s * 1.7, 4.3, 0);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), btnMat[0]);
      tip.position.set(s * 1.7, 5.05, 0);
      panel.add(ant, tip);
    }
    panel.userData = { screen, body };
    panel.position.set(pdx, 0, pdz);
    panel.rotation.y = Math.atan2(-ddx, -ddz);
    group.add(panel);
  }
  B.solid({ x0: pdx - 2.3, x1: pdx + 2.3, y0: 0, y1: 3.6, z0: pdz - 2.3, z1: pdz + 2.3 });
  // 💰 大獎（寶庫中間一堆）
  const pile = new THREE.Group();
  {
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc107, roughness: 0.3, metalness: 0.8, emissive: 0x6a4a00 });
    const pr = rng(type.seed + 7);
    const glowCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.6, 0.4), toneMapped: false });
    const glowChip = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.8, 1.2), toneMapped: false });
    const base = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 6, 0, PI * 2, 0, PI / 2), gold);
    base.scale.y = 0.5;
    pile.add(base);
    for (let k = 0; k < 26; k++) {
      const a = pr() * PI * 2, d = pr() * 1.8;
      const isCore = k % 2 === 0;
      const m = new THREE.Mesh(isCore ? new THREE.CylinderGeometry(0.28, 0.28, 0.12, 8) : new THREE.BoxGeometry(0.4, 0.06, 0.3), isCore ? glowCore : glowChip);
      m.position.set(Math.cos(a) * d, 0.9 - d * 0.35 + pr() * 0.3, Math.sin(a) * d);
      m.rotation.set(pr() * PI, pr() * PI, 0);
      pile.add(m);
    }
    for (let k = 0; k < 3; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), new THREE.MeshStandardMaterial({ color: [0xd32f2f, 0x2e7d32, 0x1565c0][k], roughness: 0.6 }));
      p.position.set(Math.cos(k * 2.1) * 1.6, 0.5, Math.sin(k * 2.1) * 1.6);
      p.rotation.y = k;
      pile.add(p);
    }
    pile.position.set(vc.x - ddx * 2, 0, vc.z - ddz * 2);
    group.add(pile);
  }

  // ================= 合併 =================
  const built = B.build(group);
  const boxes = [...B.boxes];
  const near0 = boxGrid(boxes, 10);

  // ================= 📦 戰利品（InstancedMesh）=================
  const LG = lootGeos();
  const LM = lootMats();
  const weights = type.theme === 'servers' || type.theme === 'toxlab' ? { crate: 2, barrel: 3, present: 1, computer: 4, safe: 1 }
    : type.theme === 'candy' || type.theme === 'toys' ? { crate: 3, barrel: 1, present: 4, computer: 1, safe: 1 }
      : type.theme === 'generator' ? { crate: 2, barrel: 4, present: 1, computer: 2, safe: 1 }
        : { crate: 4, barrel: 2, present: 2, computer: 1, safe: 1 };
  const wsum = Object.values(weights).reduce((a, b) => a + b, 0);
  const lr = rng(type.seed + 99);
  const loot = [];
  for (const s of lootSpots) {
    if (loot.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 1.8)) continue;
    let p = lr() * wsum;
    let t = 'crate';
    for (const [k, w] of Object.entries(weights)) { if ((p -= w) <= 0) { t = k; break; } }
    if (s.side && lr() < 0.35) t = 'safe';
    loot.push({ type: t, x: s.x, y: 0, z: s.z, ry: lr() * PI * 2, hp: LOOT[t].hp, max: LOOT[t].hp, broken: false, wob: 0, r: LG[t].r });
  }
  const inst = {};
  for (const t of Object.keys(LG)) {
    const list = loot.filter((o) => o.type === t);
    if (!list.length) continue;
    const body = new THREE.InstancedMesh(LG[t].body, LM.body, list.length);
    const gl = new THREE.InstancedMesh(LG[t].glow, LM.glow, list.length);
    list.forEach((o, k) => { o.inst = t; o.k = k; });
    inst[t] = { body, glow: gl, list };
    group.add(body, gl);
  }
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3();
  function setLoot(o) {
    const it = inst[o.inst];
    if (o.broken) _m.makeScale(0, 0, 0);
    else {
      const w = o.wob;
      _q.setFromEuler(_e.set(Math.sin(w * 30) * w * 0.25, o.ry, Math.cos(w * 26) * w * 0.25));
      _m.compose(_v.set(o.x, o.y, o.z), _q, _s.setScalar(1 + w * 0.25));
    }
    it.body.setMatrixAt(o.k, _m);
    it.glow.setMatrixAt(o.k, _m);
    it.body.instanceMatrix.needsUpdate = true;
    it.glow.instanceMatrix.needsUpdate = true;
  }
  for (const o of loot) setLoot(o);
  for (const t of Object.keys(inst)) { inst[t].body.computeBoundingSphere(); inst[t].glow.computeBoundingSphere(); }
  // 戰利品都撞得到（細箱）
  const lootBox = (o) => ({ x0: o.x - o.r * 0.8, x1: o.x + o.r * 0.8, y0: 0, y1: 1.1, z0: o.z - o.r * 0.8, z1: o.z + o.r * 0.8, loot: o });
  for (const o of loot) o.box = lootBox(o);

  // ================= 路（箭咀）=================
  const cellOf = (x, z) => {
    const i = Math.round((x - OX) / C);
    const j = Math.round(-(z - OZ) / C);
    return cells.get(key(i, j)) || null;
  };
  function nextStep(fx, fz, tx, tz) {
    const a = cellOf(fx, fz);
    const b = cellOf(tx, tz);
    if (!a || !b || a === b) return { x: tx, z: tz };
    // BFS
    const prev = new Map([[key(a.i, a.j), null]]);
    const q = [a];
    while (q.length) {
      const c = q.shift();
      if (c === b) break;
      for (const k of c.links) {
        if (prev.has(k)) continue;
        prev.set(k, c);
        q.push(cells.get(k));
      }
    }
    let c = b;
    let p = prev.get(key(c.i, c.j));
    while (p && p !== a) {
      c = p;
      p = prev.get(key(c.i, c.j));
    }
    // 去兩格中間嘅門口
    const ca = center(a), cb = center(c);
    return { x: (ca.x + cb.x) / 2, z: (ca.z + cb.z) / 2, door: true };
  }

  // ================= 每格 =================
  let doorK = 0;
  let doorWant = 0;
  let panelK = 0;
  const map = {
    group, type, theme: T, cells, boxes, entry: { x: ex, z: ez - 1.2 }, ladder: { x: ex, z: ez },
    boss: { x: bc.x, z: bc.z, r: HW - 0.6, h: BOSS_H },
    vault: { x: vc.x, z: vc.z, r: HW - 0.6 },
    vaultDoor: {
      x: doorX, z: doorZ, reader: readerPos,
      get opened() { return doorK > 0.6; },
      open() { doorWant = 1; },
      set unlocked(v) { reader.userData.led.material.color.setRGB(v ? 0.3 : 2.6, v ? 2.6 : 0.2, v ? 0.5 : 0.2); },
    },
    panel: { x: pdx, y: 2, z: pdz, hp: PANEL_HITS, max: PANEL_HITS, dead: false, front: { x: pdx - ddx * 2.6, z: pdz - ddz * 2.6 } },
    pile: { x: pile.position.x, z: pile.position.z, taken: false, take() { this.taken = true; } },
    loot, minionSpots: minionSpots.slice(0, MINIONS[1]),
    near(x, z, rr) {
      const list = near0(x, z, rr);
      if (doorK < 0.95) list.push(vdBox);
      for (const o of loot) if (!o.broken && Math.abs(o.x - x) < rr && Math.abs(o.z - z) < rr) list.push(o.box);
      return list;
    },
    cellOf, nextStep,
    hitLoot(o) {
      o.wob = 1;
      setLoot(o);
    },
    breakLoot(o) {
      o.broken = true;
      setLoot(o);
    },
    smashPanel(k) {
      panelK = k;
      if (k >= 1) {
        panel.userData.screen.material.color.setRGB(0.4, 0.1, 0.1);
        panel.rotation.z = 0.08;
        panel.position.y = -0.2;
      }
    },
    update(dt, time) {
      for (const o of loot) {
        if (o.wob > 0) {
          o.wob = Math.max(0, o.wob - dt * 3.5);
          setLoot(o);
        }
      }
      doorK += (doorWant - doorK) * Math.min(1, dt * 1.6);
      vaultDoor.position.y = doorK * (DOOR_H + 0.3);
      vaultDoor.userData.wheel.rotation.z = doorK * 8;
      vaultDoor.userData.wheel2.rotation.z = -doorK * 8;
      vaultDoor.userData.stripe.material.color.setRGB(doorWant ? 0.3 : 2.6, doorWant ? 2.6 : 0.3, 0.3);
      if (!this.pile.taken) pile.rotation.y = Math.sin(time * 0.6) * 0.08;
      pile.visible = !this.pile.taken;
      if (panelK > 0 && panelK < 1) panel.userData.screen.material.color.setScalar(1.6 * (0.6 + 0.4 * Math.sin(time * 40)));
    },
    dispose() {
      group.removeFromParent();
      for (const m of built) m.geometry.dispose();
      for (const t of Object.keys(inst)) { inst[t].body.dispose(); inst[t].glow.dispose(); }
      group.traverse((o) => {
        if (built.includes(o) || o.isInstancedMesh) return;
        if (o.isMesh) {
          o.geometry?.dispose?.();
          if (o.material?.map) o.material.map.dispose();
          if (o.material && !o.material.userData?.shared) o.material.dispose?.();
        }
      });
    },
  };
  return map;
}

// ---------- 🧰 每間房嘅細節：水管、抽氣口、牆燈、海報、地下黃線、滅火筒（唔擋門）----------
function roomDetails(B, T, c, cx, cz, h, r) {
  const walls = [
    { dir: [0, 1], along: 'x', at: cz - HW + WALL / 2, inward: 1 },
    { dir: [0, -1], along: 'x', at: cz + HW - WALL / 2, inward: -1 },
    { dir: [1, 0], along: 'z', at: cx + HW - WALL / 2, inward: -1 },
    { dir: [-1, 0], along: 'z', at: cx - HW + WALL / 2, inward: 1 },
  ];
  const mid = (w) => (w.along === 'x' ? cx : cz);
  const free = walls.filter((w) => !c.links.has(`${c.i + w.dir[0]},${c.j + w.dir[1]}`));
  const posters = T.posters || [2];
  free.forEach((w, k) => {
    const m = mid(w);
    const off = w.at + w.inward * 0.35;
    // 水管（第一幅冇門嘅牆）
    if (k === 0 && c.kind !== 'boss') pipes(B, w.along, m - HW + 1.2, m + HW - 1.2, off, h - 1.2, T.pipe, 0x6d7480, T.glow);
    // 抽氣口
    if (k === 1 || (k === 0 && c.kind === 'boss')) vent(B, w.along, m + (r() < 0.5 ? -3.5 : 3.5), w.at + w.inward * 0.01, h - 2.1, w.inward);
    // 海報（1–2 張）
    const n = c.kind === 'boss' ? 2 : 1 + (r() < 0.4 ? 1 : 0);
    for (let p = 0; p < n; p++) {
      const a = m + (n === 1 ? (r() - 0.5) * 4 : p ? 2.4 : -2.4);
      const i = posters[Math.floor(r() * posters.length)] % POSTERS;
      const big = c.kind === 'boss' ? 1.6 : 1;
      const ry = w.along === 'x' ? (w.inward > 0 ? 0 : PI) : w.inward > 0 ? PI / 2 : -PI / 2;
      const px = w.along === 'x' ? a : w.at + w.inward * 0.03;
      const pz = w.along === 'x' ? w.at + w.inward * 0.03 : a;
      poster(B, i, px, 2.6 * (c.kind === 'boss' ? 1.25 : 1), pz, 1.2 * big, 1.8 * big, ry);
    }
    // 牆燈
    wallLamp(B, w.along, m + (k % 2 ? 5.5 : -5.5), w.at, 3.4, w.inward, T.glow);
  });
  // 地下黃線（離牆 1.3 米一圈）+ 去水位
  const L = HW - 1.3;
  B.box('paint', cx - L, cx + L, 0.005, 0.02, cz - L - 0.06, cz - L + 0.06, 0xd4a72c);
  B.box('paint', cx - L, cx + L, 0.005, 0.02, cz + L - 0.06, cz + L + 0.06, 0xd4a72c);
  B.box('paint', cx - L - 0.06, cx - L + 0.06, 0.005, 0.02, cz - L, cz + L, 0xd4a72c);
  B.box('paint', cx + L - 0.06, cx + L + 0.06, 0.005, 0.02, cz - L, cz + L, 0xd4a72c);
  tbox(B, 'bh_grate', cx + 2.2, cx + 2.9, 0.005, 0.025, cz - 2.9, cz - 2.2, 0x4a5058);
  // 滅火筒（門口隔籬）
  if (c.kind === 'room' && r() < 0.6) extinguisher(B, cx - HW + 1.0, cz + HW - 1.0);
}

// ---------- 裝飾（每個主題自己一套）----------
function decorate(B, T, theme, cx, cz, h, c, r) {
  const isHall = c.kind === 'hall';
  if (isHall) return;
  // 揀幾個貼牆嘅位（唔擋門）
  const spots = [];
  for (const [ax, az, rot] of [[-7.6, -7.6, 0], [7.6, -7.6, 0], [-7.6, 7.6, 0], [7.6, 7.6, 0], [-7.8, -2.5, 1], [7.8, 2.5, 1], [-2.5, -7.8, 0], [2.5, 7.8, 0], [-7.8, 3, 1], [7.8, -3, 1]]) {
    if (Math.abs(ax) < 3.2 || Math.abs(az) < 3.2) {
      // 牆中間：可能係門
      const dir = Math.abs(ax) > Math.abs(az) ? [Math.sign(ax), 0] : [0, -Math.sign(az)];
      if (c.links.has(`${c.i + dir[0]},${c.j + dir[1]}`)) continue;
    }
    spots.push([cx + ax, cz + az, rot]);
  }
  const g = T.glow;
  for (const [x, z, rot] of spots) {
    const k = r();
    switch (theme) {
      case 'storage': {
        if (k < 0.5) {
          // 布袋堆
          for (let n = 0; n < 4; n++) B.geo('paint', new THREE.SphereGeometry(0.7, 7, 5), x + r.range(-0.8, 0.8), 0.5 + (n > 2 ? 0.8 : 0), z + r.range(-0.8, 0.8), 0x8d6e4a, { sy: 0.8 });
        } else {
          // 貨架 + 禮物
          B.box('wood', x - 1.2, x + 1.2, 0, 3, z - 0.5, z + 0.5, 0x6b4a33, { col: true });
          for (const y of [0.9, 1.9]) for (let n = -1; n <= 1; n++) B.box('paint', x + n * 0.7 - 0.28, x + n * 0.7 + 0.28, y, y + 0.55, z - 0.3, z + 0.3, [0xd32f2f, 0x2e7d32, 0x1565c0][(n + 2 + Math.round(y)) % 3]);
        }
        // 鐵鏈（吊喺天花）
        for (let y = h - 0.3; y > h - 3; y -= 0.35) B.box('dark', x - 0.06, x + 0.06, y - 0.15, y, z - 0.06, z + 0.06, 0x555a63);
        break;
      }
      case 'toxlab': {
        // 綠色發光大缸
        B.geo('dark', new THREE.CylinderGeometry(0.95, 0.95, 0.4, 10), x, 0.2, z, 0x3a4048);
        B.geo('glass', new THREE.CylinderGeometry(0.85, 0.85, 3, 10), x, 1.9, z, 0xbfffd0);
        B.geo('glow', new THREE.CylinderGeometry(0.7, 0.7, 2.2 + k, 10), x, 0.4 + (2.2 + k) / 2, z, [0.4, 2.4, 0.5]);
        B.geo('dark', new THREE.CylinderGeometry(0.95, 0.95, 0.4, 10), x, 3.6, z, 0x3a4048);
        B.geo('dark', new THREE.CylinderGeometry(0.12, 0.12, h - 3.8, 6), x, 3.8 + (h - 3.8) / 2, z, 0x5f6670);
        B.solid({ x0: x - 1, x1: x + 1, y0: 0, y1: 3.8, z0: z - 1, z1: z + 1 });
        break;
      }
      case 'armoury': {
        // 冰盾 + 冰矛架
        B.box('dark', x - 1.4, x + 1.4, 0, 2.6, z - 0.3, z + 0.3, 0x46505e, { col: true });
        for (let n = -1; n <= 1; n++) {
          if (k < 0.5) B.geo('ice', new THREE.CylinderGeometry(0.45, 0.45, 0.1, 10), x + n * 0.9, 1.6, z + 0.4, 0xbfe6ff, { rx: PI / 2 });
          else B.geo('ice', new THREE.ConeGeometry(0.12, 2.4, 5), x + n * 0.8, 1.4, z + 0.4, 0xbfe6ff);
        }
        B.box('glow', x - 1.4, x + 1.4, 2.6, 2.7, z - 0.32, z + 0.32, g);
        break;
      }
      case 'candy': {
        // 拐杖糖柱 + 大波板糖
        for (let y = 0; y < h; y += 0.6) B.geo('paint', new THREE.CylinderGeometry(0.45, 0.45, 0.6, 10), x, y + 0.3, z, (Math.round(y / 0.6) % 2) ? 0xffffff : 0xe53935);
        B.solid({ x0: x - 0.5, x1: x + 0.5, y0: 0, y1: h, z0: z - 0.5, z1: z + 0.5 });
        if (k < 0.5) {
          B.geo('paint', new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), x + 1.3, 1.1, z, 0xffffff);
          B.geo('glow', new THREE.CylinderGeometry(0.8, 0.8, 0.2, 14), x + 1.3, 2.6, z, [2.6, 0.6, 1.8], { rx: PI / 2 });
        }
        break;
      }
      case 'icecave': {
        // 冰柱（天花）+ 冰晶
        for (let n = 0; n < 4; n++) B.geo('ice', new THREE.ConeGeometry(0.35 + r() * 0.3, 1.5 + r() * 1.6, 5), x + r.range(-1.5, 1.5), h - 1, z + r.range(-1.5, 1.5), 0xd6f0ff, { rx: PI });
        for (let n = 0; n < 3; n++) B.geo('glow', new THREE.OctahedronGeometry(0.4 + r() * 0.5, 0), x + r.range(-1, 1), 0.5 + r() * 0.6, z + r.range(-1, 1), [0.5, 2.0, 2.8], { sy: 1.8, rz: r() * 0.6 });
        B.geo('ice', new THREE.DodecahedronGeometry(1.3, 0), x, 0.6, z, 0xbfe6ff, { sy: 0.8 });
        B.solid({ x0: x - 1.1, x1: x + 1.1, y0: 0, y1: 1.4, z0: z - 1.1, z1: z + 1.1 });
        break;
      }
      case 'generator': {
        // 大發電機（發光線圈）
        B.geo('dark', new THREE.CylinderGeometry(1.1, 1.1, 2.8, 10), x, 1.4, z, 0x4a515c);
        for (const y of [0.8, 1.5, 2.2]) B.geo('glow', new THREE.TorusGeometry(1.13, 0.08, 4, 16), x, y, z, g, { rx: PI / 2 });
        B.geo('dark', new THREE.CylinderGeometry(0.3, 0.3, h - 2.8, 6), x, 2.8 + (h - 2.8) / 2, z, 0x2a2f38);
        B.box('hazard', x - 1.4, x + 1.4, 0.01, 0.04, z - 1.4, z + 1.4, 0xffffff);
        B.solid({ x0: x - 1.2, x1: x + 1.2, y0: 0, y1: 2.8, z0: z - 1.2, z1: z + 1.2 });
        break;
      }
      case 'toys': {
        // 爛玩具：胡桃夾子兵 / 積木 / 熊仔頭
        if (k < 0.4) {
          B.box('paint', x - 0.35, x + 0.35, 0, 1.0, z - 0.25, z + 0.25, 0x1a237e);
          B.box('paint', x - 0.4, x + 0.4, 1.0, 2.0, z - 0.3, z + 0.3, 0xc62828);
          B.box('paint', x - 0.3, x + 0.3, 2.0, 2.6, z - 0.28, z + 0.28, 0xf1c7a0);
          B.box('paint', x - 0.34, x + 0.34, 2.6, 3.4, z - 0.32, z + 0.32, 0x111111);
          B.box('glow', x - 0.36, x + 0.36, 2.75, 2.85, z - 0.34, z + 0.34, [2.6, 2.0, 0.4]);
          B.solid({ x0: x - 0.45, x1: x + 0.45, y0: 0, y1: 3.4, z0: z - 0.4, z1: z + 0.4 });
        } else if (k < 0.75) {
          for (let n = 0; n < 5; n++) {
            const s = 0.5 + r() * 0.3;
            B.box('paint', x + r.range(-1, 1) - s / 2, x + r.range(-1, 1) + s / 2, n < 3 ? 0 : 0.6, (n < 3 ? 0 : 0.6) + s, z + r.range(-1, 1) - s / 2, z + r.range(-1, 1) + s / 2, [0xffb300, 0x43a047, 0x1e88e5, 0xe53935, 0x8e24aa][n]);
          }
        } else {
          B.geo('paint', new THREE.SphereGeometry(0.9, 8, 6), x, 0.8, z, 0x8d6e4a);
          for (const s of [-1, 1]) B.geo('paint', new THREE.SphereGeometry(0.3, 6, 4), x + s * 0.6, 1.55, z, 0x8d6e4a);
          B.solid({ x0: x - 0.9, x1: x + 0.9, y0: 0, y1: 1.6, z0: z - 0.9, z1: z + 0.9 });
        }
        break;
      }
      case 'coal': {
        // 礦坑木架 + 礦車 + 燈籠
        B.box('wood', x - 0.25, x + 0.25, 0, h, z - 0.25, z + 0.25, 0x6b4a33, { col: true });
        B.geo('glow', new THREE.BoxGeometry(0.3, 0.4, 0.3), x, 2.4, z + 0.4, [2.8, 1.4, 0.3]);
        if (k < 0.5) {
          const mx = x + (x > cx ? -1.6 : 1.6);
          B.box('dark', mx - 0.8, mx + 0.8, 0.3, 1.2, z - 0.6, z + 0.6, 0x5a5f68, { col: true });
          for (let n = 0; n < 5; n++) B.geo('paint', new THREE.DodecahedronGeometry(0.3, 0), mx + r.range(-0.5, 0.5), 1.3, z + r.range(-0.4, 0.4), 0x1b1b1f);
        }
        break;
      }
      case 'globes': {
        // 大雪球（玻璃 + 細雪地 + 細樹）
        B.geo('wood', new THREE.CylinderGeometry(1.0, 1.2, 0.8, 10), x, 0.4, z, 0x6b4a33);
        B.geo('snow', new THREE.CylinderGeometry(0.95, 0.95, 0.15, 10), x, 0.85, z, 0xffffff);
        B.geo('paint', new THREE.ConeGeometry(0.35, 0.9, 6), x, 1.35, z, 0x1f5a3f);
        B.geo('glass', new THREE.SphereGeometry(1.05, 12, 8), x, 1.65, z, 0xe8e0ff);
        B.geo('glow', new THREE.SphereGeometry(0.1, 6, 4), x, 1.85, z, g);
        B.solid({ x0: x - 1.1, x1: x + 1.1, y0: 0, y1: 2.7, z0: z - 1.1, z1: z + 1.1 });
        break;
      }
      case 'servers':
      default: {
        // 伺服器機櫃（閃燈）
        B.box('dark', x - 0.7, x + 0.7, 0, 3.2, z - 0.6, z + 0.6, 0x1d2128, { col: true });
        for (let y = 0.4; y < 3; y += 0.35) {
          const side = Math.abs(x - cx) > Math.abs(z - cz) ? (x > cx ? -1 : 1) : 0;
          const zs = side === 0 ? (z > cz ? -1 : 1) : 0;
          if (side) B.box('glow', x + side * 0.71 - 0.01, x + side * 0.71 + 0.01, y, y + 0.06, z - 0.4, z + 0.4, r() < 0.5 ? g : [2.6, 0.5, 0.3]);
          else B.box('glow', x - 0.4, x + 0.4, y, y + 0.06, z + zs * 0.61 - 0.01, z + zs * 0.61 + 0.01, r() < 0.5 ? g : [0.4, 1.2, 2.8]);
        }
        break;
      }
    }
  }
  // 地上警告字（地板 hazard 條）
  if (c.kind === 'entry') B.box('hazard', cx - 3, cx + 3, 0.005, 0.03, cz - 8.5, cz - 8, 0xffffff);
}

function bossRoomDecor(B, T, cx, cz, h) {
  // 圓形打鬥場：黃黑圈 + 四條大柱 + 頂上紅燈
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * PI * 2;
    B.geo('hazard', new THREE.BoxGeometry(1.4, 0.04, 0.5), cx + Math.cos(a) * 7.6, 0.02, cz + Math.sin(a) * 7.6, 0xffffff, { ry: -a + PI / 2 });
  }
  for (const [a, b] of [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]]) {
    B.box('dark', cx + a - 0.7, cx + a + 0.7, 0, h, cz + b - 0.7, cz + b + 0.7, 0x3a3e48, { col: true });
    B.box('glow', cx + a - 0.72, cx + a + 0.72, 3.2, 3.4, cz + b - 0.72, cz + b + 0.72, [2.6, 0.3, 0.3]);
  }
  B.box('glow', cx - 0.5, cx + 0.5, h - 0.1, h, cz - 0.5, cz + 0.5, [2.6, 0.3, 0.3]);
  B.geo('glow', new THREE.TorusGeometry(2.5, 0.06, 4, 24), cx, 0.03, cz, T.glow, { rx: PI / 2 });
}
