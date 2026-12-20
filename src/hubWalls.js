// 🏰 Hub 新圍牆（Issue #41，2026-12-20 小朋友：「make the whole hub walls and decorations absolutely new without lag」）
// 樣：「Sanctuary Wall」石 + 木嘅保育區城牆，成個圓一樣：
//   底：深色石腳 → 中：石磚牆身 → 一條淺色石線 → 上：白灰木框（交叉木）→ 頂：青灰色瓦頂（有屋脊）
//   牆內面：每兩段一條石柱（柱面一粒發青光嘅符文石 + 一盞吊燈籠）、每四段一幅綠色 🐾 旗、隨機爬藤 + 細花、牆腳一圈花槽
//   牆外面：圓形石塔（白灰木框瞭望層、發光窗、青光符文環、尖瓦頂、金頂 + 細旗）；北面生態區入口兩邊兩座大塔
// 位置、高度（HUB_WALL_H = 7）、厚度（1 米）同舊牆一樣：撞牆（isWalkable 個圓）、閘口、Krampus 傳送門、
// Christmas Hall（喺牆頂再起）、12 月牆頂燈串全部唔使改。塔企喺牆外面（內面同牆面齊），唔會撞到 Hub 入面嘅嘢。
// 唔 lag：全部用 hubKit.js（一隻物料、每個區焊做一舊、冇 PointLight）。
//
// 用法（world.js）：const kit = buildHubWalls(scene, { westGateFill, addCollider }); buildHubDecor({ kit, addCollider }); kit.build(scene)
// winterHub.js 用 wallWreathSpots（冇旗嘅牆段，掛花環）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HUB, HUB_WALL_H, XMAS_SQUARE, LIBRARY, LUCK_MACHINE, TAME_AREA } from './hubShape.js';
import { WINTER_EVENT_ON } from './data/winter.js';
import { HUB_WEST_GATE, BIOME_HALF_W } from './data/biomeList.js';
import { KRAMPUS_PORTAL } from './krampusPortal.js';
import { createKit, look, PAT, hash01 } from './hubKit.js';
import { MINI_GYM } from './miniGymShape.js';
import { HUB_EXPANSION_ON, XMAS_HALL_ON, RING_DOORS, ringDoorPoint } from './data/hubExpansion.js'; // 🎄 Issue #41：12 月 25 號擴建 // 🍕 Issue #41：Mini Gym 後面唔放牆腳花槽

const H = HUB_WALL_H; // 7
const PI = Math.PI;

// ---- 樣（顏色、花紋）----
export const L = {
  footStone: look(0x6f665c, { r: 0.95, p: PAT.stone, s: 1.6 }),
  wallStone: look(0xbcae96, { r: 0.9, p: PAT.stone, s: 1.25 }),
  lightStone: look(0xe4d8c0, { r: 0.85, p: PAT.brick, s: 0.8 }),
  plaster: look(0xf3e8d0, { r: 0.9, p: PAT.plaster, s: 1 }),
  timber: look(0x5b3a22, { r: 0.8, p: PAT.wood, s: 0.6 }),
  roof: look(0x2f6266, { r: 0.7, p: PAT.roof, s: 0.75 }),
  ridge: look(0x3a281b, { r: 0.8, p: PAT.wood, s: 0.6 }),
  iron: look(0x2a2b30, { r: 0.45, m: 0.6 }),
  gold: look(0xffc23d, { r: 0.35, m: 0.7 }),
  lantern: look(0xffe0a3, { r: 0.4, e: 0xffb44d, ei: 2.4 }),
  window: look(0xffd38a, { r: 0.4, e: 0xffa940, ei: 1.8 }),
  rune: look(0x9ff8ff, { r: 0.3, e: 0x38e8ff, ei: 2.6 }),
  runeSlab: look(0x37464f, { r: 0.6, p: PAT.stone, s: 0.7 }),
  banner: look(0x1f6e47, { r: 0.95 }),
  bannerDark: look(0x14492f, { r: 0.95 }),
  white: look(0xfbf7ec, { r: 0.8 }),
  ivy: look(0x3f8f43, { r: 0.95, p: PAT.leaf, s: 0.5 }),
  ivyDark: look(0x2c6e35, { r: 0.95, p: PAT.leaf, s: 0.5 }),
  moss: look(0x547f3a, { r: 0.95, p: PAT.leaf, s: 0.6 }),
};
const FLOWERS = [0xff6b8a, 0xffd34d, 0xffffff, 0xb07cff, 0xff9f43, 0x7ec8ff].map((c) => look(c, { r: 0.7 }));

// ---- 牆內面唔放嘢嘅地方（貼住牆嘅攤位／傳送門）----
const AVOID = [
  { x: LIBRARY.x, z: LIBRARY.z, r: 7.2 },
  { x: LUCK_MACHINE.x, z: LUCK_MACHINE.z, r: 3.6 },
  { x: KRAMPUS_PORTAL.x, z: KRAMPUS_PORTAL.z, r: 6.8 },
];
const avoidInner = (x, z) => AVOID.some((a) => Math.hypot(x - a.x, z - a.z) < a.r) || (XMAS_HALL_ON && x > 27) || (HUB_EXPANSION_ON && RING_DOORS.some((door) => { const p = ringDoorPoint(door, HUB.r); return Math.hypot(x - p.x, z - p.z) < 5.5; })) || (x > MINI_GYM.minX - 3 && x < MINI_GYM.maxX && z > MINI_GYM.minZ - 1 && z < MINI_GYM.maxZ + 3); // 🍕 Mini Gym 背脊貼牆：唔好有燈籠／旗插落屋頂 // 🎄 Christmas Hall 喺東面牆頂
// 牆腳花槽：再避開 Training Zone／Shop Street 地磚、1 月嘅 🤠 Catch & Tame 牧場
const avoidBorder = (x, z) =>
  avoidInner(x, z) || (x > MINI_GYM.minX - 2.5 && x < MINI_GYM.maxX && z > MINI_GYM.minZ - 1 && z < MINI_GYM.maxZ + 2.5) || (x > -31 && x < -9 && z < 14.5) || (x > 7.5 && x < 27.5 && z < 10) || (!WINTER_EVENT_ON && x > TAME_AREA.minX - 1 && z > TAME_AREA.minZ - 1 && z < TAME_AREA.maxZ + 1);

// 每段牆屬邊個區（同一區焊做一舊）：圓心角度每 60° 一區（少啲 draw call；一區太細反而多咗）
const sectorOf = (x, z) => `w${Math.floor(((Math.atan2(z - HUB.cz, x - HUB.cx) + PI) * 180) / PI / 60)}`;

// 遲啲先起嘅唔郁嘅嘢（例如 miniGym.js，喺 main.js 起）：焊入嗰個方向嘅圍牆 mesh（同一隻物料），唔使多一個 draw call
// 搵唔到（例如名唔啱）就回傳 false，自己加返做一舊
export function absorbIntoHubWall(scene, geometry, x, z) {
  const host = scene.getObjectByName(`hubWall:${sectorOf(x, z)}`);
  if (!host) return false;
  const merged = mergeGeometries([host.geometry, geometry]);
  if (!merged) return false;
  host.geometry.dispose();
  host.geometry = merged;
  merged.computeBoundingSphere();
  return true;
}

export const wallWreathSpots = [];
// 🎄 Issue #41：牆上兩道門（出去外面嗰圈木地板）：呢個角度（弧度）係咪喺門入面
const doorAt = (a) => RING_DOORS.some((door) => {
  let d = a - (door.deg * PI) / 180;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return Math.abs(d) * HUB.r < door.half + 1.0;
});
// 門框：兩條石柱 + 木拱 + 瓦頂 + 燈籠（kit）
function doorArch(kit, door) {
  const a = (door.deg * PI) / 180;
  const ux = Math.cos(a);
  const uz = Math.sin(a);
  const tx = -uz;
  const tz = ux;
  const ry = Math.atan2(ux, uz); // 本地 +z = 向外
  const w = door.half + 1.0;
  const P = (along, side) => [HUB.cx + ux * along + tx * side, HUB.cz + uz * along + tz * side];
  for (const s of [-1, 1]) {
    const [x, z] = P(HUB.r, s * (w + 0.55));
    kit.box(1.5, 1.0, 1.9, x, 0.5, z, ry, L.footStone);
    kit.box(1.2, 7.4, 1.6, x, 4.2, z, ry, L.wallStone);
    kit.box(1.45, 0.3, 1.85, x, 7.95, z, ry, L.lightStone);
    kit.cone(1.1, 1.4, 4, x, 8.8, z, L.roof, ry + PI / 4);
    kit.sphere(0.2, x, 9.6, z, L.gold, 8, 6);
    for (const f of [-1, 1]) {
      const [lx, lz] = P(HUB.r + f * 1.15, s * (w + 0.55));
      kit.box(0.3, 0.42, 0.3, lx, 4.6, lz, ry, L.lantern);
      kit.cone(0.3, 0.24, 4, lx, 4.93, lz, L.iron, ry + PI / 4);
      const [rx, rz] = P(HUB.r + f * 0.85, s * (w + 0.55));
      kit.box(0.56, 0.74, 0.05, rx, 2.6, rz, ry, L.runeSlab);
      kit.box(0.07, 0.52, 0.04, rx + ux * f * 0.03, 2.6, rz + uz * f * 0.03, ry, L.rune);
    }
  }
  // 木拱（橫樑）+ 金邊
  const [bx, bz] = P(HUB.r, 0);
  kit.box(2 * w + 2.4, 0.6, 1.7, bx, 6.6, bz, ry, L.timber);
  kit.box(2 * w + 2.6, 0.12, 1.8, bx, 6.95, bz, ry, L.gold);
  kit.box(2 * w + 1.2, 1.0, 1.2, bx, 7.5, bz, ry, L.plaster);
  for (const s of [-1, 1]) kit.box(2 * w + 2.8, 0.14, 1.2, bx + ux * s * 0.5, 8.25, bz + uz * s * 0.5, ry, L.roof, s * 0.5);
} // { x, z, a }：冇旗嘅牆段中間（winterHub.js 掛花環）

// 一段牆：(x1,z1) → (x2,z2)，(nx,nz) = 向 Hub 嘅方向；i = 第幾段
// opts.roof = 有冇瓦頂（Christmas Hall 喺上面起就冇）；opts.detail = 內面柱／燈／旗；opts.border = 牆腳花槽
function wallSegment(kit, x1, z1, x2, z2, nx, nz, i, { roof = true, detail = true, border = true, extra = 0.15, wreaths = true } = {}) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const Lw = len + extra;
  const ry = -Math.atan2(dz, dx);
  const tx = dx / len;
  const tz = dz / len;
  const mx = (x1 + x2) / 2;
  const mz = (z1 + z2) / 2;
  const s = Math.sign((-tz) * nx + tx * nz) || 1; // 本地 +z 係咪向 Hub
  const at = (t, off) => [mx + tx * t + nx * off, mz + tz * t + nz * off]; // 沿牆 t 米、向 Hub off 米
  const B = (w, h, d, t, off, y, look, rx = 0, rz = 0) => {
    const [x, z] = at(t, off);
    return kit.box(w, h, d, x, y, z, ry, look, rx, rz);
  };
  // 牆身
  B(Lw + 0.02, 0.9, 1.5, 0, 0, 0.45, L.footStone);
  B(Lw, 4.65, 1.0, 0, 0, 0.9 + 4.65 / 2, L.wallStone);
  B(Lw + 0.04, 0.24, 1.3, 0, 0, 5.55, L.lightStone);
  B(Lw, 1.42, 0.86, 0, 0, 6.38, L.plaster);
  B(Lw + 0.05, 0.2, 1.06, 0, 0, H + 0.12, L.timber);
  // 白灰木框：兩面都有（外面都睇到）
  for (const side of [1, -1]) {
    const f = side * 0.45;
    B(Lw, 0.14, 0.08, 0, f, 5.74, L.timber);
    B(Lw, 0.14, 0.08, 0, f, 6.98, L.timber);
    const half = len / 2;
    for (const t of [-half + 0.12, 0, half - 0.12]) B(0.16, 1.2, 0.08, t, f, 6.36, L.timber);
    const dl = Math.hypot(half - 0.28, 1.08);
    const ang = Math.atan2(1.08, half - 0.28);
    B(dl, 0.11, 0.07, -half / 2, f + side * 0.01, 6.36, L.timber, 0, ang);
    B(dl, 0.11, 0.07, half / 2, f + side * 0.01, 6.36, L.timber, 0, -ang);
  }
  if (roof) {
    const sl = 0.52; // 斜度（弧度）
    for (const side of [1, -1]) B(Lw + 0.3, 0.12, 1.0, 0, side * 0.43, H + 0.22 + 0.25, L.roof, side * s * sl);
    B(Lw + 0.32, 0.13, 0.22, 0, 0, H + 0.74, L.ridge);
  }
  // 內面：石柱 + 符文 + 燈籠（每兩段，喺段頭）
  const [px, pz] = at(-len / 2, 0.7);
  const inner = detail && !avoidInner(px, pz);
  if (inner && i % 2 === 0) {
    const t = -len / 2;
    B(0.95, 4.6, 0.55, t, 0.72, 0.9 + 2.3, L.lightStone);
    B(1.15, 0.22, 0.78, t, 0.74, 5.48, L.lightStone);
    B(1.1, 0.9, 0.7, t, 0.8, 0.45, L.footStone);
    // 符文石
    B(0.56, 0.74, 0.05, t, 1.01, 2.7, L.runeSlab);
    B(0.07, 0.52, 0.04, t, 1.05, 2.7, L.rune);
    B(0.05, 0.3, 0.04, t - 0.1, 1.05, 2.85, L.rune, 0, 0.7);
    B(0.05, 0.3, 0.04, t + 0.1, 1.05, 2.55, L.rune, 0, 0.7);
    B(0.32, 0.05, 0.04, t, 1.05, 2.42, L.rune);
    // 吊燈籠
    B(0.08, 0.08, 0.62, t, 1.3, 4.55, L.iron);
    B(0.04, 0.22, 0.04, t, 1.58, 4.42, L.iron);
    const [lx, lz] = at(t, 1.58);
    kit.cone(0.27, 0.22, 4, lx, 4.27, lz, L.iron, ry + PI / 4);
    kit.box(0.27, 0.36, 0.27, lx, 3.98, lz, ry, L.lantern);
    kit.box(0.34, 0.06, 0.34, lx, 3.77, lz, ry, L.iron);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(0.05, 0.42, 0.05, t + a * 0.15, 1.58 + b * 0.15, 3.98, L.iron);
  }
  // 旗（每四段，喺段中間）／冇旗就留俾 12 月掛花環
  const [bx, bz] = at(0, 0.7);
  if (detail && !avoidInner(bx, bz)) {
    if (i % 4 === 1) {
      B(1.62, 0.07, 0.07, 0, 0.7, 7.0, L.gold);
      for (const e of [-0.81, 0.81]) B(0.12, 0.12, 0.12, e, 0.7, 7.0, L.gold);
      B(1.3, 2.7, 0.05, 0, 0.72, 5.65, L.banner);
      B(1.34, 0.1, 0.06, 0, 0.74, 6.82, L.gold);
      B(1.34, 0.1, 0.06, 0, 0.74, 4.42, L.gold);
      B(1.0, 2.2, 0.02, 0, 0.75, 5.7, L.bannerDark);
      // 燕尾
      for (const e of [-1, 1]) {
        const [cx, cz] = at(e * 0.33, 0.72);
        kit.add(new THREE.ConeGeometry(0.33, 0.5, 3), kit.mat(cx, 4.05, cz, ry, 0, PI, 1, 1, 0.15), L.banner);
      }
      // 白圓 + 金色 🐾
      const disc = (r, t, y, off, lk, sx = 1) => {
        const [cx, cz] = at(t, off);
        kit.add(new THREE.CylinderGeometry(r, r, 0.03, 14), kit.mat(cx, y, cz, ry, (s * PI) / 2, 0, sx, 1, 1), lk);
      };
      disc(0.4, 0, 5.85, 0.77, L.white);
      disc(0.15, 0, 5.76, 0.79, L.gold, 1.2);
      for (const [t, y] of [[-0.17, 5.95], [0.17, 5.95], [-0.065, 6.04], [0.065, 6.04]]) disc(0.065, t, y, 0.79, L.gold);
    } else if (wreaths) {
      const a = Math.atan2(bz - HUB.cz, bx - HUB.cx);
      wallWreathSpots.push({ x: HUB.cx + Math.cos(a) * (HUB.r - 0.57), z: HUB.cz + Math.sin(a) * (HUB.r - 0.57), a, i });
    }
  }
  // 爬藤（隨機）+ 細花
  if (detail) for (let k = 0; k < 2; k++) {
    const r = hash01(i, k);
    if (r > 0.6) continue;
    const t = (k ? 0.25 : -0.25) * len + (r - 0.3) * 0.8;
    const vh = 1.4 + r * 3.2;
    const w = 0.45 + r * 0.5;
    B(w, vh, 0.07, t, 0.54, 5.42 - vh / 2, k ? L.ivy : L.ivyDark);
    B(w + 0.3, 0.3, 0.12, t, 0.62, 5.5, L.ivy); // 搭喺石線上面
    for (let f = 0; f < 3; f++) B(0.12, 0.12, 0.06, t + (hash01(i, k + f * 3) - 0.5) * w, 0.59, 5.3 - hash01(i + 7, f) * vh, FLOWERS[(i + f + k) % FLOWERS.length]);
  }
  // 牆腳花槽
  const [fx, fz] = at(0, 1.5);
  if (border && !avoidBorder(fx, fz) && !avoidBorder(...at(-len / 2, 1.5)) && !avoidBorder(...at(len / 2, 1.5))) {
    B(Lw - 0.1, 0.34, 0.16, 0, 2.2, 0.17, L.lightStone);
    B(Lw - 0.1, 0.22, 1.4, 0, 1.48, 0.11, L.moss);
    for (let k = 0; k < 2; k++) {
      const r = hash01(i + 31, k);
      B(0.6 + r * 0.3, 0.5 + r * 0.25, 0.55, (k - 0.5) * len * 0.55, 1.3, 0.42, L.ivyDark);
    }
    for (let k = 0; k < 6; k++) B(0.15, 0.15, 0.15, ((k + 0.5) / 6 - 0.5) * (len - 0.3), 1.75 + hash01(i, k + 9) * 0.3, 0.3, FLOWERS[(i * 3 + k) % FLOWERS.length]);
  }
}

// 圓石塔：中心喺牆外（內面同牆內面齊），angle = 喺 Hub 圓心邊個方向
function tower(kit, cx, cz, { r = 2.0, h = 10, roofH = 4.4, big = false } = {}) {
  const inx = HUB.cx - cx;
  const inz = HUB.cz - cz;
  const d = Math.hypot(inx, inz);
  const ux = inx / d;
  const uz = inz / d;
  const ry = Math.atan2(ux, uz) - PI / 8; // 八角形其中一面向 Hub
  const ap = r * Math.cos(PI / 8);
  kit.cyl(r + 0.35, r + 0.5, 1.2, 8, cx, 0.6, cz, L.footStone, ry);
  kit.cyl(r, r + 0.06, h - 1.2, 8, cx, 1.2 + (h - 1.2) / 2, cz, L.wallStone, ry);
  kit.cyl(r + 0.14, r + 0.14, 0.24, 8, cx, 5.55, cz, L.lightStone, ry);
  kit.cyl(r + 0.03, r + 0.03, 0.17, 8, cx, 8.3, cz, L.rune, ry); // 青光符文環（牆頂上面睇到）
  kit.cyl(r + 0.2, r + 0.2, 0.3, 8, cx, h - 0.1, cz, L.lightStone, ry);
  // 白灰木框瞭望層
  const gR = r + 0.32;
  kit.cyl(gR, gR, 1.8, 8, cx, h + 0.9, cz, L.plaster, ry);
  for (const y of [h + 0.08, h + 1.78]) kit.cyl(gR + 0.06, gR + 0.06, 0.16, 8, cx, y, cz, L.timber, ry);
  for (let k = 0; k < 8; k++) {
    const a = ry + (k * PI) / 4; // 角位（CylinderGeometry 第 0 個頂點喺 +z）
    kit.box(0.18, 1.7, 0.18, cx + Math.sin(a) * (gR + 0.02), h + 0.9, cz + Math.cos(a) * (gR + 0.02), a, L.timber);
  }
  // 發光窗（向 Hub 三面 + 向外一面）
  const gAp = gR * Math.cos(PI / 8);
  for (const k of [-1, 0, 1, 4]) {
    const a = Math.atan2(ux, uz) + (k * PI) / 4;
    kit.box(0.55, 0.75, 0.06, cx + Math.sin(a) * (gAp + 0.03), h + 0.92, cz + Math.cos(a) * (gAp + 0.03), a, L.window);
    kit.box(0.7, 0.1, 0.1, cx + Math.sin(a) * (gAp + 0.06), h + 0.5, cz + Math.cos(a) * (gAp + 0.06), a, L.timber);
  }
  // 箭窗（向 Hub）
  for (const y of big ? [3.2, 7.4] : [7.2]) {
    const a = Math.atan2(ux, uz);
    kit.box(0.2, 0.95, 0.06, cx + Math.sin(a) * (ap + 0.02), y, cz + Math.cos(a) * (ap + 0.02), a, L.window);
  }
  // 瓦頂 + 金頂 + 細旗
  const top = h + 1.8;
  kit.cyl(gR + 0.75, gR + 0.75, 0.16, 8, cx, top + 0.05, cz, L.roof, ry);
  kit.cone(gR + 0.75, roofH, 8, cx, top + 0.13 + roofH / 2, cz, L.roof, ry);
  const apex = top + 0.13 + roofH;
  kit.sphere(0.24, cx, apex + 0.1, cz, L.gold, 8, 6);
  kit.cyl(0.07, 0.07, 1.6, 6, cx, apex + 0.8, cz, L.gold);
  const fa = Math.atan2(ux, uz) + PI / 2;
  kit.box(1.1, 0.55, 0.04, cx + Math.sin(fa) * 0.6, apex + 1.25, cz + Math.cos(fa) * 0.6, fa - PI / 2, L.banner);
  if (big) {
    // 大塔：向 Hub 掛一幅長旗（金邊 + 🐾）+ 兩盞燈籠
    const a = Math.atan2(ux, uz);
    const fx = cx + ux * (ap + 0.08);
    const fz = cz + uz * (ap + 0.08);
    kit.box(1.9, 0.09, 0.09, fx + ux * 0.05, h - 0.6, fz + uz * 0.05, a, L.gold);
    kit.box(1.6, 4.6, 0.05, fx, h - 0.6 - 2.3, fz, a, L.banner);
    kit.box(1.64, 0.12, 0.06, fx + ux * 0.02, h - 0.6 - 4.5, fz + uz * 0.02, a, L.gold);
    kit.add(new THREE.ConeGeometry(0.8, 0.6, 3), kit.mat(fx, h - 0.6 - 4.9, fz, a, 0, PI, 1, 1, 0.12), L.banner);
    const disc = (rr, ox, y, lk, sx = 1) => {
      const qx = fx + ux * 0.05 + Math.cos(a) * ox;
      const qz = fz + uz * 0.05 - Math.sin(a) * ox;
      kit.add(new THREE.CylinderGeometry(rr, rr, 0.03, 14), kit.mat(qx, y, qz, a, PI / 2, 0, sx, 1, 1), lk);
    };
    const ey = h - 2.6;
    disc(0.55, 0, ey, L.white);
    disc(0.2, 0, ey - 0.1, L.gold, 1.2);
    for (const [ox, oy] of [[-0.23, 0.15], [0.23, 0.15], [-0.09, 0.27], [0.09, 0.27]]) disc(0.085, ox, ey + oy, L.gold);
    for (const sgn of [-1, 1]) {
      const qx = fx + Math.cos(a) * sgn * 1.35;
      const qz = fz - Math.sin(a) * sgn * 1.35;
      kit.box(0.08, 0.08, 0.6, qx + ux * 0.3, 4.9, qz + uz * 0.3, a, L.iron);
      kit.box(0.3, 0.42, 0.3, qx + ux * 0.55, 4.45, qz + uz * 0.55, a, L.lantern);
      kit.cone(0.3, 0.24, 4, qx + ux * 0.55, 4.78, qz + uz * 0.55, L.iron, a + PI / 4);
    }
  }
}

// 生態區大門柱（中心 x, z；面向 +z = Hub）
function gatePier(kit, x, z) {
  kit.box(1.9, 0.9, 1.9, x, 0.45, z, 0, L.footStone);
  kit.box(1.4, 5.2, 1.4, x, 0.9 + 2.6, z, 0, L.wallStone);
  kit.box(1.62, 0.24, 1.62, x, 5.6, z, 0, L.lightStone);
  kit.box(1.3, 1.3, 1.3, x, 6.37, z, 0, L.plaster);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.box(0.16, 1.3, 0.16, x + a * 0.62, 6.37, z + b * 0.62, 0, L.timber);
  kit.box(1.5, 0.2, 1.5, x, 7.1, z, 0, L.timber);
  kit.cone(1.35, 1.5, 4, x, 7.95, z, L.roof, PI / 4);
  kit.sphere(0.16, x, 8.78, z, L.gold, 8, 6);
  // 兩面（向 Hub、向生態區）：符文石 + 燈籠
  for (const f of [1, -1]) {
    const fz = z + f * 0.71;
    kit.box(0.6, 0.78, 0.05, x, 2.7, fz + f * 0.01, 0, L.runeSlab);
    kit.box(0.08, 0.55, 0.04, x, 2.7, fz + f * 0.04, 0, L.rune);
    kit.box(0.36, 0.06, 0.04, x, 2.48, fz + f * 0.04, 0, L.rune);
    kit.box(0.05, 0.32, 0.04, x - 0.1, 2.86, fz + f * 0.04, 0, L.rune, 0, 0.7);
    kit.box(0.05, 0.32, 0.04, x + 0.1, 2.56, fz + f * 0.04, 0, L.rune, 0, 0.7);
    kit.box(0.08, 0.08, 0.6, x, 4.7, fz + f * 0.3, 0, L.iron);
    kit.box(0.3, 0.42, 0.3, x, 4.25, fz + f * 0.55, 0, L.lantern);
    kit.cone(0.3, 0.24, 4, x, 4.58, fz + f * 0.55, L.iron, PI / 4);
    kit.box(0.36, 0.06, 0.36, x, 4.02, fz + f * 0.55, 0, L.iron);
  }
}

// ================= 起晒成圈牆 =================
export function buildHubWalls(scene, { westGateFill, addCollider }) {
  const kit = createKit({ sectorOf, snow: WINTER_EVENT_ON });
  const westKit = createKit({ sectorOf: () => 'west', snow: WINTER_EVENT_ON });
  wallWreathSpots.length = 0;
  const topHalf = Math.sqrt(HUB.r ** 2 - HUB.cz ** 2); // 頂嗰條直線有幾闊（一半）
  // 頂嗰兩截直牆（z = 0，生態區通道兩邊）
  wallSegment(kit, -topHalf, 0, -BIOME_HALF_W, 0, 0, 1, 100, { detail: false, border: false, extra: 1 });
  wallSegment(kit, BIOME_HALF_W, 0, topHalf, 0, 0, 1, 101, { detail: false, border: false, extra: 1 });
  // 圓弧（同舊牆一樣：60 段，大門口、Christmas Square 大窿唔起；西閘嗰幾段放 westGateFill）
  const a0 = Math.asin(-HUB.cz / HUB.r);
  const a1 = PI - a0;
  const SEGMENTS = 60;
  const arc = (a) => [HUB.cx + Math.cos(a) * HUB.r, HUB.cz + Math.sin(a) * HUB.r];
  for (let i = 0; i < SEGMENTS; i++) {
    const [x1, z1] = arc(a0 + ((a1 - a0) * i) / SEGMENTS);
    const [x2, z2] = arc(a0 + ((a1 - a0) * (i + 1)) / SEGMENTS);
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    if (Math.abs(mx) < 3.2 && z1 > HUB.cz) continue; // 大門口
    if (XMAS_HALL_ON && mx > 0 && mz > XMAS_SQUARE.openZ0 && mz < XMAS_SQUARE.openZ1) continue; // 🎄 Christmas Square 個大窿
    if (HUB_EXPANSION_ON && doorAt(Math.atan2(mz - HUB.cz, mx - HUB.cx))) continue; // 🎄 Issue #41：出去外面木地板嘅門
    const d = Math.hypot(HUB.cx - mx, HUB.cz - mz);
    const nx = (HUB.cx - mx) / d;
    const nz = (HUB.cz - mz) / d;
    const west = mx < 0 && mz > HUB_WEST_GATE.z0 && mz < HUB_WEST_GATE.z1; // ⚔️🌠 西閘：未開先見到呢截牆
    const roof = !(XMAS_HALL_ON && mx > 27); // 🎄 Christmas Hall 喺呢幾段牆頂再起
    wallSegment(west ? westKit : kit, x1, z1, x2, z2, nx, nz, i, { roof, wreaths: !west });
  }
  // 🎄 Christmas Square 三幅牆（Christmas Hall 喺上面再起 → 冇瓦頂；室內柱 + 燈）；Issue #41 擴建之後冇咗
  if (XMAS_HALL_ON) {
    const Q = XMAS_SQUARE;
    const edgeX = (z) => HUB.cx + Math.sqrt(Math.max(0, HUB.r ** 2 - (z - HUB.cz) ** 2)) - 0.6;
    const walls = [
      [edgeX(Q.minZ), Q.minZ, Q.maxX, Q.minZ, 0, 1],
      [Q.maxX, Q.minZ, Q.maxX, Q.maxZ, -1, 0],
      [Q.maxX, Q.maxZ, edgeX(Q.maxZ), Q.maxZ, 0, -1],
    ];
    let k = 0;
    for (const [x1, z1, x2, z2, nx, nz] of walls) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.ceil(len / 6);
      for (let i = 0; i < n; i++) {
        const ax = x1 + ((x2 - x1) * i) / n;
        const az = z1 + ((z2 - z1) * i) / n;
        const bx = x1 + ((x2 - x1) * (i + 1)) / n;
        const bz = z1 + ((z2 - z1) * (i + 1)) / n;
        wallSegment(kit, ax, az, bx, bz, nx, nz, k++ * 2, { roof: false, detail: false, border: false });
      }
    }
  }
  // 塔：圓心角度（度）；閘口、Christmas Hall、Krampus 傳送門唔起
  const tAt = (deg, r = 2.0) => {
    const a = (deg * PI) / 180;
    const ap = r * Math.cos(PI / 8);
    const rr = HUB.r - 0.5 + ap + 0.05;
    return [HUB.cx + Math.cos(a) * rr, HUB.cz + Math.sin(a) * rr];
  };
  const towers = [-14, 12, 37, 60, 76, 126, 149, 171];
  for (const deg of towers) {
    const [cx, cz] = tAt(deg);
    if (XMAS_HALL_ON && cx > 25) continue; // 🎄 Christmas Hall
    if (Math.hypot(cx - KRAMPUS_PORTAL.x, cz - KRAMPUS_PORTAL.z) < 9) continue;
    if (HUB_EXPANSION_ON && RING_DOORS.some((door) => Math.abs(door.deg - deg) < 9)) continue; // 🎄 門口唔起塔
    tower(kit, cx, cz, { h: 10 + (deg % 3) * 0.6 });
    if (HUB_EXPANSION_ON && cx > 0) addCollider?.(cx, cz, 2.1); // 🎄 外面木地板行得到 → 塔要撞得到
  }
  if (HUB_EXPANSION_ON) for (const door of RING_DOORS) doorArch(kit, door);
  // 北面生態區入口兩邊兩座大塔（由出世點望過去，兩邊高高嘅守門塔）
  for (const sgn of [-1, 1]) {
    const cx = sgn * (BIOME_HALF_W + 2.6);
    const cz = -1.3;
    tower(kit, cx, cz, { r: 2.5, h: 12.5, roofH: 6, big: true });
    addCollider?.(cx, cz, 2.7);
  }
  // Biome 1 大門（由 Hub 行入生態區）兩條柱：石柱 + 木框 + 瓦頂 + 燈籠 + 符文（橫樑同 Boss 牌照舊喺 world.js addBanner）
  for (const sgn of [-1, 1]) gatePier(kit, sgn * (BIOME_HALF_W - 1.2), -0.5);
  westKit.build(westGateFill, { name: 'hubWallWest' });
  // 主體未焊：hubDecor.js 嘅裝飾加埋落同一個 kit（同一區嘅牆 + 裝飾焊做同一舊，draw call 再少啲），world.js 最後叫 kit.build
  return kit;
}
