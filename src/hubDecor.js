// 🌳 Hub 新裝飾（Issue #41，2026-12-20 小朋友：「make the whole hub walls and decorations absolutely new without lag」）
// 同新圍牆（hubWalls.js）一套樣：石 + 深色木 + 金 + 青光符文 + 暖黃燈籠
//   🌳 樹（綠橡樹、粉紅花樹、松樹；石樹圈 + 青苔）· 🏮 燈柱（12 月有紅白絲帶 + 花環）· 🪑 木櫈 · ⛲ Sanctuary Fountain
//   🗿 符文石碑（Sanctuary Stone）· 🌸 去大門條路兩邊嘅花槽 · 石像底座（犀牛、老虎）· 吊床兩棵樹
// 冇郁任何玩法嘅嘢（地塊、跑步機、繁殖機、攤位、Safety Zoo、NPC、傳送門、Christmas Square），全部擺喺路邊／草地，唔擋路。
// 唔 lag：同 hubWalls.js 一樣用 hubKit.js（一隻物料、每 20 米一舊、冇 PointLight）。
//
// 用法（world.js）：buildHubDecor(scene, { addCollider })
import * as THREE from 'three';
import { HUB, PLOT, PLOT_RING, TAME_AREA, MACHINE_SIGN, LUCK_MACHINE } from './hubShape.js';
import { MINI_PORTAL } from './miniFieldShape.js';
import { WINTER_EVENT_ON } from './data/winter.js';
import { KRAMPUS_PORTAL } from './krampusPortal.js';
import { RHINO_STATUE, TIGER_STATUE } from './statueButton.js';
import { HAMMOCK, DESK } from './hubPark.js';
import { createKit, look, PAT, hash01 } from './hubKit.js';
import { L } from './hubWalls.js';

const PI = Math.PI;
const D = {
  bark: look(0x6b4a2f, { r: 0.9, p: PAT.wood, s: 0.5 }),
  barkDark: look(0x4e3421, { r: 0.9, p: PAT.wood, s: 0.5 }),
  leaf: [look(0x2e7a3a, { r: 0.95, p: PAT.leaf, s: 0.7 }), look(0x43a047, { r: 0.95, p: PAT.leaf, s: 0.7 }), look(0x7bc96f, { r: 0.95, p: PAT.leaf, s: 0.7 })],
  blossom: [look(0xe86fa0, { r: 0.9, p: PAT.leaf, s: 0.7 }), look(0xf59cc0, { r: 0.9, p: PAT.leaf, s: 0.7 }), look(0xffd3e6, { r: 0.9, p: PAT.leaf, s: 0.7 })],
  pine: [look(0x1f5e34, { r: 0.95, p: PAT.leaf, s: 0.6 }), look(0x2b7a43, { r: 0.95, p: PAT.leaf, s: 0.6 })],
  seat: look(0x9c6b3e, { r: 0.8, p: PAT.wood, s: 0.5 }),
  water: look(0x2f9fd0, { r: 0.12, m: 0.25, e: 0x0b4f78, ei: 0.6 }),
  jet: look(0xdff7ff, { r: 0.2, e: 0x7fdcff, ei: 1.1 }),
  ribbon: look(0xd81b3a, { r: 0.5 }),
  holly: look(0x1b5e20, { r: 0.8 }),
  berry: look(0xff3040, { r: 0.4, e: 0xc4001c, ei: 1.2 }),
};
const FLOWERS = [0xff6b8a, 0xffd34d, 0xffffff, 0xb07cff, 0xff9f43, 0x7ec8ff].map((c) => look(c, { r: 0.7 }));

const sectorOf = (x, z) => `d${Math.floor(x / 20)},${Math.floor(z / 20)}`;

// ---------- 🌳 樹 ----------
// kind 0 = 綠橡樹、1 = 粉紅花樹、2 = 松樹；lantern = 樹枝吊盞燈籠
function tree(kit, x, z, s = 1, kind = 0, lantern = false) {
  const rot = hash01(x * 7.1, z * 3.3) * PI;
  kit.cyl(1.15 * s, 1.25 * s, 0.26, 8, x, 0.13, z, L.lightStone, rot);
  kit.cyl(0.98 * s, 0.98 * s, 0.28, 8, x, 0.15, z, L.moss, rot);
  if (kind === 2) {
    kit.box(0.5 * s, 2.2 * s, 0.5 * s, x, 1.1 * s, z, rot, D.barkDark);
    [[3.0, 1.3, 2.0], [2.3, 1.2, 3.1], [1.6, 1.1, 4.1], [0.8, 0.9, 4.9]].forEach(([w, h, y], i) => kit.box(w * s, h * s, w * s, x, y * s, z, rot + i * 0.45, D.pine[i % 2]));
    return;
  }
  const leaves = kind === 1 ? D.blossom : D.leaf;
  kit.box(0.62 * s, 3.8 * s, 0.62 * s, x, 1.9 * s, z, rot, D.bark);
  for (let k = 0; k < 4; k++) {
    const a = rot + (k * PI) / 2;
    kit.box(0.34 * s, 0.4 * s, 0.7 * s, x + Math.sin(a) * 0.45 * s, 0.32, z + Math.cos(a) * 0.45 * s, a, D.barkDark, -0.5); // 樹根
  }
  kit.box(0.28 * s, 1.3 * s, 0.28 * s, x + Math.cos(rot) * 0.55 * s, 3.4 * s, z - Math.sin(rot) * 0.55 * s, rot, D.bark, 0, -0.7); // 橫枝
  kit.box(3.6 * s, 1.7 * s, 3.6 * s, x, 4.6 * s, z, rot, leaves[0]);
  kit.box(2.8 * s, 1.4 * s, 2.8 * s, x + 0.35 * s, 5.8 * s, z + 0.2 * s, rot + 0.35, leaves[1]);
  kit.box(1.8 * s, 1.1 * s, 1.8 * s, x - 0.3 * s, 6.8 * s, z - 0.25 * s, rot + 0.7, leaves[2]);
  kit.box(1.5 * s, 1.0 * s, 1.5 * s, x + Math.cos(rot) * 1.6 * s, 4.1 * s, z - Math.sin(rot) * 1.6 * s, rot + 0.2, leaves[1]);
  if (lantern) {
    const lx = x - Math.cos(rot) * 1.5 * s;
    const lz = z + Math.sin(rot) * 1.5 * s;
    kit.box(0.04, 0.5, 0.04, lx, 3.8 * s - 0.25, lz, rot, L.iron);
    kit.cone(0.2, 0.16, 4, lx, 3.8 * s - 0.55, lz, L.iron, rot + PI / 4);
    kit.box(0.2, 0.28, 0.2, lx, 3.8 * s - 0.78, lz, rot, L.lantern);
  }
}

// ---------- 🏮 燈柱 ----------
function lamp(kit, x, z, face = 0) {
  kit.box(0.62, 0.36, 0.62, x, 0.18, z, face, L.footStone);
  kit.box(0.46, 0.3, 0.46, x, 0.5, z, face, L.lightStone);
  kit.cyl(0.08, 0.11, 2.9, 6, x, 2.1, z, L.iron);
  kit.cyl(0.14, 0.14, 0.1, 6, x, 1.2, z, L.gold);
  kit.cyl(0.14, 0.14, 0.1, 6, x, 3.45, z, L.gold);
  // 燈籠：鐵框 + 發光芯 + 尖頂 + 金頂
  kit.box(0.5, 0.07, 0.5, x, 3.56, z, face, L.iron);
  kit.box(0.34, 0.5, 0.34, x, 3.85, z, face, L.lantern);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const c = Math.cos(face);
    const s = Math.sin(face);
    kit.box(0.05, 0.56, 0.05, x + (a * c + b * s) * 0.2, 3.85, z + (-a * s + b * c) * 0.2, face, L.iron);
  }
  kit.cone(0.38, 0.3, 4, x, 4.26, z, L.iron, face + PI / 4);
  kit.sphere(0.07, x, 4.47, z, L.gold, 6, 4);
  if (WINTER_EVENT_ON) {
    // 🎄 12 月：紅白絲帶捲住支柱 + 細花環
    for (let k = 0; k < 7; k++) {
      const a = k * 1.2;
      kit.box(0.24, 0.07, 0.06, x + Math.cos(a) * 0.1, 0.95 + k * 0.33, z + Math.sin(a) * 0.1, -a, D.ribbon, 0, 0.45);
    }
    kit.add(new THREE.TorusGeometry(0.2, 0.07, 5, 10), kit.mat(x, 2.95, z, face, PI / 2, 0), D.holly);
    kit.box(0.16, 0.12, 0.1, x + Math.sin(face) * 0.26, 2.95, z + Math.cos(face) * 0.26, face, D.ribbon);
    kit.sphere(0.05, x + 0.18, 2.99, z + 0.1, D.berry, 5, 4);
    kit.sphere(0.05, x - 0.15, 2.99, z - 0.12, D.berry, 5, 4);
  }
}

// ---------- 🪑 木櫈（face = 櫈面向邊個方向，弧度：0 = +z）----------
function bench(kit, x, z, face) {
  const c = Math.cos(face);
  const s = Math.sin(face);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  for (const lx of [-0.75, 0.75]) {
    const [px, pz] = at(lx, 0);
    kit.box(0.2, 0.46, 0.62, px, 0.23, pz, face, L.lightStone);
    const [ax, az] = at(lx, -0.05);
    kit.box(0.08, 0.32, 0.5, ax, 0.72, az, face, L.iron);
  }
  for (const lz of [-0.18, 0, 0.18]) {
    const [px, pz] = at(0, lz);
    kit.box(1.9, 0.07, 0.16, px, 0.5, pz, face, D.seat);
  }
  for (const y of [0.78, 1.0]) {
    const [px, pz] = at(0, -0.33);
    kit.box(1.9, 0.14, 0.06, px, y, pz, face, D.seat, -0.15);
  }
  const [bx, bz] = at(0, -0.3);
  kit.box(0.12, 0.62, 0.08, bx, 0.75, bz, face, L.iron, -0.15);
}

// ---------- ⛲ Sanctuary Fountain ----------
function fountain(kit, x, z) {
  kit.cyl(2.75, 2.9, 0.22, 8, x, 0.11, z, L.footStone, PI / 8);
  kit.cyl(2.45, 2.55, 0.62, 8, x, 0.42, z, L.lightStone, PI / 8);
  kit.cyl(2.52, 2.52, 0.1, 8, x, 0.78, z, L.wallStone, PI / 8);
  kit.cyl(2.18, 2.18, 0.06, 16, x, 0.66, z, D.water);
  kit.cyl(0.45, 0.62, 1.5, 8, x, 1.4, z, L.wallStone, PI / 8);
  kit.cyl(1.2, 0.55, 0.4, 8, x, 2.25, z, L.lightStone, PI / 8);
  kit.cyl(1.02, 1.02, 0.05, 16, x, 2.43, z, D.water);
  kit.cyl(0.2, 0.28, 0.6, 8, x, 2.75, z, L.gold);
  kit.ico(0.32, x, 3.4, z, L.rune, 1.5);
  kit.cyl(0.07, 0.05, 1.0, 6, x, 3.0, z, D.jet);
  // 四條水柱跌落下面個池（靜止嘅水柱，用淺藍發光扮水）
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4 + PI / 8;
    const r = 1.24;
    kit.box(0.08, 1.7, 0.05, x + Math.cos(a) * r, 1.6, z + Math.sin(a) * r, -a + PI / 2, D.jet);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4;
    kit.box(0.5, 0.3, 0.5, x + Math.cos(a) * 2.5, 0.92, z + Math.sin(a) * 2.5, -a, L.lightStone);
    kit.box(0.28, 0.12, 0.28, x + Math.cos(a) * 2.5, 1.12, z + Math.sin(a) * 2.5, -a, FLOWERS[k % FLOWERS.length]);
  }
}

// ---------- 🗿 符文石碑 ----------
function runeStone(kit, x, z) {
  kit.box(2.5, 0.34, 2.5, x, 0.17, z, PI / 4, L.footStone);
  kit.box(1.9, 0.34, 1.9, x, 0.51, z, PI / 4, L.lightStone);
  kit.cyl(0.46, 0.66, 5.2, 4, x, 3.28, z, L.wallStone, 0);
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2 + PI / 4;
    for (let j = 0; j < 4; j++) {
      const y = 1.6 + j * 1.05;
      const rr = (0.66 - (0.2 * (y - 0.68)) / 5.2) * Math.SQRT1_2 + 0.02;
      kit.box(0.08, 0.6, 0.04, x + Math.sin(a) * rr, y, z + Math.cos(a) * rr, a, L.rune);
      kit.box(0.3, 0.06, 0.04, x + Math.sin(a) * rr, y + (j % 2 ? 0.2 : -0.2), z + Math.cos(a) * rr, a, L.rune);
    }
  }
  kit.cone(0.52, 0.8, 4, x, 6.3, z, L.gold);
  kit.ico(0.42, x, 7.35, z, L.rune, 1.6);
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2;
    kit.box(0.6, 0.5, 0.6, x + Math.cos(a) * 1.55, 0.6, z + Math.sin(a) * 1.55, a, L.ivyDark);
    kit.box(0.16, 0.16, 0.16, x + Math.cos(a) * 1.55, 0.92, z + Math.sin(a) * 1.55, a, FLOWERS[(k * 2) % FLOWERS.length]);
  }
}

// ---------- 🌸 長花槽（沿住一條直線；lamps = 喺花槽入面起燈柱嘅位置）----------
function flowerBed(kit, x, z1, z2, w = 1.1) {
  const len = z2 - z1;
  const zc = (z1 + z2) / 2;
  for (const sx of [-1, 1]) kit.box(0.14, 0.34, len, x + sx * (w / 2), 0.17, zc, 0, L.lightStone);
  for (const z of [z1, z2]) kit.box(w + 0.14, 0.34, 0.14, x, 0.17, z, 0, L.lightStone);
  kit.box(w - 0.1, 0.22, len - 0.1, x, 0.11, zc, 0, L.moss);
  const n = Math.floor(len / 1.8);
  for (let k = 0; k < n; k++) {
    const z = z1 + ((k + 0.5) / n) * len;
    if (k % 2 === 0) kit.box(0.7, 0.55, 0.7, x, 0.45, z, hash01(x, k) * 0.6, D.leaf[1]);
    else for (let f = 0; f < 4; f++) kit.box(0.16, 0.16, 0.16, x + (hash01(k, f) - 0.5) * 0.7, 0.3, z + (hash01(f, k) - 0.5) * 1.2, 0, FLOWERS[(k + f) % FLOWERS.length]);
  }
}

// ---------- 石像底座（犀牛、老虎；隻石像本身喺 hubPark.js）----------
function plinth(kit, x, z) {
  kit.box(3.0, 0.3, 3.0, x, 0.15, z, 0, L.footStone);
  kit.box(2.6, 0.95, 2.6, x, 0.77, z, 0, L.wallStone);
  kit.box(2.9, 0.18, 2.9, x, 1.25, z, 0, L.lightStone);
  for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    kit.box(a ? 0.04 : 0.9, 0.12, a ? 0.9 : 0.04, x + a * 1.31, 0.8, z + b * 1.31, 0, L.gold);
    kit.box(a ? 0.04 : 0.1, 0.4, a ? 0.1 : 0.04, x + a * 1.32, 0.8, z + b * 1.32, 0, L.rune);
  }
}

// ================= 起晒 =================
export function buildHubDecor(scene, { addCollider }) {
  const kit = createKit({ sectorOf, snow: WINTER_EVENT_ON });
  const col = (x, z, r) => addCollider?.(x, z, r);
  const tame = (x, z, m = 1.5) => !WINTER_EVENT_ON && x > TAME_AREA.minX - m && z > TAME_AREA.minZ - m && z < TAME_AREA.maxZ + m; // 🤠 1 月嘅牧場
  const ringS = PLOT.maxZ + PLOT_RING / 2 + 0.2;

  // 🏮 燈柱：入口條路同上面條橫路交界、橫路兩頭、去大門條路兩邊（12 月有紅白絲帶，取代以前嘅拐杖糖燈）
  const lamps = [[-3.4, 12.6], [3.4, 12.6], [-22, 12.6], [22, 12.6]];
  for (let z = ringS + 3.2; z < HUB.cz + HUB.r - 3; z += 6.5) for (const s of [-1, 1]) lamps.push([s * 3.4, z]);
  for (const [x, z] of lamps) {
    lamp(kit, x, z, 0);
    col(x, z, 0.32);
  }
  // 🌸 去大門條路兩邊花槽（取代舊樹籬；燈柱企喺花槽入面）
  for (const s of [-1, 1]) flowerBed(kit, s * 3.4, 44.4, 58.4);

  // 🪑 木櫈：Safety Zoo 外面條石路旁邊（面向地塊）
  for (const s of [-1, 1]) {
    bench(kit, s * 7.4, ringS + 2.3, PI);
    col(s * 7.4 - 0.5, ringS + 2.3, 0.45);
    col(s * 7.4 + 0.5, ringS + 2.3, 0.45);
  }
  if (!tame(12.6, 21, 0.5)) {
    bench(kit, 12.7, 20.5, -PI / 2);
    col(12.7, 20, 0.45);
    col(12.7, 21, 0.45);
  }

  // 石像底座
  for (const st of [RHINO_STATUE, TIGER_STATUE]) plinth(kit, st.x, st.z);

  // ⛲ Sanctuary Fountain（Hub 東南草地，Mini Game 傳送門東邊）+ 一張櫈
  const F = { x: 18, z: 48.5 };
  fountain(kit, F.x, F.z);
  col(F.x, F.z, 2.9);
  bench(kit, F.x + 4.7, F.z + 1.0, -PI / 2 - 0.2);
  col(F.x + 4.7, F.z + 1.0, 0.7);

  // 🗿 符文石碑（Hub 西南、Happy Machines 牌後面）
  const R = { x: -27, z: 43.5 };
  runeStone(kit, R.x, R.z);
  col(R.x, R.z, 1.4);

  // 吊床兩棵樹（位置同舊嘅一樣：Owner 瞓喺中間）
  tree(kit, HAMMOCK.x - 4, HAMMOCK.z, 1.0, 1, true);
  tree(kit, HAMMOCK.x + 4, HAMMOCK.z, 1.0, 0);

  // 🌳 樹：圍牆內邊一圈（下半部分）+ 幾棵擺喺石碑、噴水池旁邊；避開大門、吊床、傳送門、牌、牧場，互相隔開
  const avoid = [
    { x: HAMMOCK.x, z: HAMMOCK.z, r: 6.2 },
    { x: KRAMPUS_PORTAL.x, z: KRAMPUS_PORTAL.z, r: 7.5 },
    { x: MINI_PORTAL.x, z: MINI_PORTAL.z, r: 4.2 },
    { x: F.x, z: F.z, r: 5.2 },
    { x: F.x + 4.7, z: F.z + 1.0, r: 2.2 },
    { x: R.x, z: R.z, r: 3.6 },
    { x: MACHINE_SIGN.x, z: MACHINE_SIGN.z, r: 3.5 },
    { x: DESK.x, z: DESK.z, r: 2.5 },
    { x: -7.5, z: 46, r: 3 }, // 🌴 Owner's Garden 牌
    { x: LUCK_MACHINE.x, z: LUCK_MACHINE.z, r: 4.5 },
  ];
  const spots = [[-30.4, 40.8, 1], [-22.6, 41.6, 0], [15.2, 54.6, 1], [23.2, 44.4, 2], [-12.4, 41.2, 2]];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * PI * 2;
    const tx = HUB.cx + Math.cos(a) * (HUB.r - 4.2);
    const tz = HUB.cz + Math.sin(a) * (HUB.r - 4.2);
    if (tz > 40) spots.push([tx, tz, -1]);
  }
  const placed = [[HAMMOCK.x - 4, HAMMOCK.z], [HAMMOCK.x + 4, HAMMOCK.z], ...lamps];
  let k = 0;
  for (const [tx, tz, want] of spots) {
    if (Math.abs(tx) < 7.5 && tz > 40) continue; // 大門條路
    if (tame(tx, tz, 2)) continue;
    if (avoid.some((v) => Math.hypot(tx - v.x, tz - v.z) < v.r)) continue;
    if (placed.some(([px, pz]) => Math.hypot(tx - px, tz - pz) < 3.6)) continue;
    const kind = want >= 0 ? want : k % 3 === 1 ? 1 : k % 4 === 3 ? 2 : 0;
    tree(kit, tx, tz, 0.82 + hash01(tx, tz) * 0.25, kind, kind === 0 && k % 2 === 0);
    col(tx, tz, 0.55);
    placed.push([tx, tz]);
    k++;
  }

  const meshes = kit.build(scene, { name: 'hubDecor' });
  return { meshes, triangles: meshes.reduce((n, m) => n + m.geometry.attributes.position.count / 3, 0) };
}
