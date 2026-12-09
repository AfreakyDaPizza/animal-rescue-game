// 🌲 THE WILDERNESS 地圖（Issue #38 第 4 階段）：好似 ❄️ Winter Tundra（src/tundraArt.js 個樣：厚雪、深灰藍石崖 + 雪頂 + 藍冰面 + 冰柱、
//   結冰湖、發光冰水晶、深綠雪松、北極光），但係大好多（600 × 600 米）。中間：🗿 召喚圈（5 個 Boss 雕像 + 祭壇）。
//   南邊入口：黑黑嘅森林小路（入場動畫行過）→ 🧔 Mr Survivo 營地（營火、帳篷）→ ⬅ 返村木拱門。
// 擺喺 WILD（shape.js，x −6000）；本地 (0, 0) = 召喚圈中心。
//
// ⚡ 效能：地形切 5 × 5 塊（遠過霧就收埋）；樹／石 InstancedMesh（每塊一個）；石崖／水晶每塊 merge 做 2 個 mesh；
//   唔加燈（dimension.js 嗰 3 盞借用）；撞牆淨係樹幹、大石、石崖、雕像（boxGrid）。
//
// const M = buildWildMap(scene, { mobile })
//   M.group、M.groundAt(wx, wz)、M.near(x, z, r)、M.origin、M.edge、M.canSpawn(lx, lz)
//   M.statues[i] = { kind, x, z, y, front: { x, z }, glow（自己物料）}、M.altar = { x, z, y }、M.arenaR、M.gate（返村）、M.entry、M.survivo
//   M.barrier(on)（打 Boss 嗰陣嘅極光牆）、M.sky、M.update(dt, time, camPos, fogFar)

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mats, plainSign, rng, boxGrid } from '../kit.js';
import { WILD, WILD_ENTRY, WILD_GATE, WILD_SURVIVO } from '../shape.js';
import { WILD_SIZE, WILD_TREES, WILD_BOSS_ORDER, WILD_BOSSES } from '../../data/wilderness.js';
import { buildStatueGeo } from './wildModels.js';

const PI = Math.PI;
const HALF = WILD_SIZE / 2;
const CELL = 5;
const N = WILD_SIZE / CELL; // 120 格
const CHUNK = 24;
const NC = N / CHUNK; // 5 × 5 塊
export const WILD_EDGE = HALF - 28; // 行得到最遠（再出就係高山）
export const ARENA_R = 34; // 召喚圈（石地）半徑
export const BARRIER_R = 40; // 打 Boss 嗰陣嘅極光牆
const STATUE_R = 24;

// ---------- 雜訊 ----------
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  let fx = x - i, fy = y - j;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const EN = WILD_ENTRY;
// 🧊 結冰湖（本地座標）
const R0 = rng(8181);
export const PONDS = [];
for (let tries = 0; PONDS.length < 8 && tries < 400; tries++) {
  const lx = R0.range(-WILD_EDGE + 40, WILD_EDGE - 40);
  const lz = R0.range(-WILD_EDGE + 40, WILD_EDGE - 70);
  const r = 14 + R0() * 14;
  if (Math.hypot(lx, lz) < ARENA_R + 40 + r) continue;
  if (Math.hypot(lx - EN.x, lz - EN.z) < 60 + r) continue;
  if (PONDS.some((p) => Math.hypot(p.lx - lx, p.lz - lz) < p.r + r + 30)) continue;
  PONDS.push({ lx, lz, r });
}
// 🪨 石崖（一排排方塊石 + 雪頂 + 藍冰面）
export const CLIFFS = [];
for (let tries = 0; CLIFFS.length < 26 && tries < 900; tries++) {
  const lx = R0.range(-WILD_EDGE + 20, WILD_EDGE - 20);
  const lz = R0.range(-WILD_EDGE + 20, WILD_EDGE - 20);
  const d = Math.hypot(lx, lz);
  if (d < ARENA_R + 45) continue;
  if (Math.hypot(lx - EN.x, lz - EN.z) < 55) continue;
  if (Math.abs(lx) < 16 && lz > 40) continue; // 入口去中間條路
  if (PONDS.some((p) => Math.hypot(p.lx - lx, p.lz - lz) < p.r + 16)) continue;
  if (CLIFFS.some((c) => Math.hypot(c.lx - lx, c.lz - lz) < 34)) continue;
  CLIFFS.push({ lx, lz, rot: R0() * PI, len: 14 + R0() * 16, h: 7 + R0() * 9, seed: Math.floor(R0() * 1e6) });
}
const pondDist = (lx, lz) => {
  let best = 1e9;
  for (const p of PONDS) best = Math.min(best, Math.hypot(lx - p.lx, lz - p.lz) - p.r);
  return best;
};
// 入口條路（由南邊森林 → 營地 → 中間召喚圈）：|x| 細 + z 喺 30 → HALF
const pathDist = (lx, lz) => (lz > 20 ? Math.abs(lx - Math.sin(lz / 45) * 6 * smooth(240, 120, lz)) : 99);

function rawHeight(lx, lz) {
  const n1 = noise(lx / 110 + 21, lz / 110 + 3);
  const n2 = noise(lx / 40 + 5, lz / 40 + 17);
  const n3 = noise(lx / 13 + 2, lz / 13 + 8);
  let h = 16 * n1 ** 1.5 + 5 * n2 + 0.8 * n3;
  const r = Math.max(Math.abs(lx), Math.abs(lz));
  const e = smooth(WILD_EDGE - 20, HALF, r);
  h += e * e * 55 + e * 14 * noise(lx / 22, lz / 22);
  return h;
}
const CENTER_H = rawHeight(0, 0);
const ENTRY_H = rawHeight(EN.x, EN.z);
function height(lx, lz) {
  let h = rawHeight(lx, lz);
  // 召喚圈 + 入口營地整平
  h += (CENTER_H - h) * smooth(ARENA_R + 26, ARENA_R + 4, Math.hypot(lx, lz));
  h += (ENTRY_H - h) * smooth(38, 18, Math.hypot(lx - EN.x, lz - EN.z));
  // 入口條路：平啲
  const pd = pathDist(lx, lz);
  if (pd < 12) h += (rawHeight(0, lz) * 0.4 + ENTRY_H * 0.6 - h) * smooth(12, 4, pd) * smooth(30, 60, lz) * 0.6;
  // 結冰湖：挖低做平面
  for (const p of PONDS) {
    const d = Math.hypot(lx - p.lx, lz - p.lz);
    if (d < p.r + 10) h += (rawHeight(p.lx, p.lz) - 1.2 - h) * smooth(p.r + 10, p.r - 1, d);
  }
  return h + 2;
}

export function buildWildMap(scene, { mobile = false } = {}) {
  const GX = WILD.x;
  const GZ = WILD.z;
  const group = new THREE.Group();
  group.name = 'wilderness';
  group.visible = false;
  scene.add(group);
  const M = mats();

  // ================= 高度表 =================
  const V = N + 1;
  const H = new Float32Array(V * V);
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) H[j * V + i] = height(-HALF + i * CELL, -HALF + j * CELL);
  const hAt = (i, j) => H[Math.min(V - 1, Math.max(0, j)) * V + Math.min(V - 1, Math.max(0, i))];
  const localGround = (lx, lz) => {
    const gx = Math.min(N - 1e-4, Math.max(0, (lx + HALF) / CELL));
    const gz = Math.min(N - 1e-4, Math.max(0, (lz + HALF) / CELL));
    const i = Math.floor(gx), j = Math.floor(gz);
    const fx = gx - i, fz = gz - j;
    const h00 = hAt(i, j), h10 = hAt(i + 1, j), h01 = hAt(i, j + 1), h11 = hAt(i + 1, j + 1);
    if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
    return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  };
  const groundAt = (wx, wz) => localGround(wx - GX, wz - GZ);
  const slopeAt = (lx, lz) => Math.hypot(localGround(lx + 2, lz) - localGround(lx - 2, lz), localGround(lx, lz + 2) - localGround(lx, lz - 2)) / 4;

  // ================= 地形（5 × 5 塊，雪 → 藍影 → 石）=================
  const chunks = [];
  const snowC = new THREE.Color(0.95, 0.97, 1.0);
  const blueC = new THREE.Color(0.74, 0.83, 0.97);
  const rockC = new THREE.Color(0.42, 0.47, 0.57);
  const _c = new THREE.Color();
  for (let cj = 0; cj < NC; cj++) {
    for (let ci = 0; ci < NC; ci++) {
      const vs = CHUNK + 1;
      const pos = new Float32Array(vs * vs * 3);
      const nor = new Float32Array(vs * vs * 3);
      const col = new Float32Array(vs * vs * 3);
      const uv = new Float32Array(vs * vs * 2);
      for (let j = 0; j < vs; j++) {
        for (let i = 0; i < vs; i++) {
          const gi = ci * CHUNK + i, gj = cj * CHUNK + j;
          const lx = -HALF + gi * CELL, lz = -HALF + gj * CELL;
          const k = j * vs + i;
          const h = hAt(gi, gj);
          pos.set([GX + lx, h, GZ + lz], k * 3);
          const nx = hAt(gi - 1, gj) - hAt(gi + 1, gj);
          const nz = hAt(gi, gj - 1) - hAt(gi, gj + 1);
          const nl = Math.hypot(nx, 2 * CELL, nz);
          nor.set([nx / nl, (2 * CELL) / nl, nz / nl], k * 3);
          const slope = Math.hypot(nx, nz) / (2 * CELL);
          _c.copy(snowC).lerp(blueC, smooth(0.5, 1, noise(lx / 30, lz / 30)) * 0.5 + smooth(8, 0, pondDist(lx, lz)) * 0.4);
          _c.lerp(rockC, smooth(0.5, 0.9, slope));
          const v = 0.95 + hash(gi * 1.7, gj * 2.3) * 0.08;
          col.set([_c.r * v, _c.g * v, _c.b * v], k * 3);
          uv.set([lx / 4, lz / 4], k * 2);
        }
      }
      const idx = [];
      for (let j = 0; j < CHUNK; j++) {
        for (let i = 0; i < CHUNK; i++) {
          const v00 = j * vs + i, v10 = v00 + 1, v01 = v00 + vs, v11 = v01 + 1;
          idx.push(v00, v01, v10, v10, v01, v11);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, M.snow);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      chunks.push({ cx: GX - HALF + (ci + 0.5) * CHUNK * CELL, cz: GZ - HALF + (cj + 0.5) * CHUNK * CELL, objs: [mesh] });
    }
  }
  const chunkOf = (lx, lz) => {
    const ci = Math.min(NC - 1, Math.max(0, Math.floor((lx + HALF) / (CHUNK * CELL))));
    const cj = Math.min(NC - 1, Math.max(0, Math.floor((lz + HALF) / (CHUNK * CELL))));
    return cj * NC + ci;
  };

  // ---------- 一塊塊合併（vertex colour）----------
  const parts = Array.from({ length: NC * NC }, () => ({ rock: [], glow: [] }));
  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  function put(list, geo, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
    g.applyMatrix4(_m4);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    _c.set(color);
    for (let i = 0; i < n; i++) _c.toArray(arr, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    list.push(g);
  }
  const BOXG = new THREE.BoxGeometry(1, 1, 1);
  const CONEG = new THREE.ConeGeometry(1, 1, 4).rotateY(PI / 4);
  const OCTG = new THREE.OctahedronGeometry(1, 0);
  const boxes = [];

  // ================= 🪨 石崖（深灰藍石 + 厚雪頂 + 藍冰面 + 冰柱）=================
  for (const c of CLIFFS) {
    const r = rng(c.seed);
    const P = parts[chunkOf(c.lx, c.lz)];
    const ca = Math.cos(c.rot), sa = Math.sin(c.rot);
    const n = Math.round(c.len / 4.5);
    for (let k = 0; k < n; k++) {
      const t = (k - (n - 1) / 2) * 4.5;
      const lx = c.lx + ca * t, lz = c.lz - sa * t;
      const gy = localGround(lx, lz);
      const h = c.h * (0.55 + 0.45 * Math.sin((k / Math.max(1, n - 1)) * PI)) * (0.8 + r() * 0.4);
      const w = 5 + r() * 2.5, d = 5 + r() * 3;
      const wx = GX + lx, wz = GZ + lz;
      put(P.rock, BOXG, r() > 0.5 ? 0x5b6b82 : 0x6d7c93, wx, gy + h / 2 - 1, wz, w, h + 2, d, 0, c.rot + (r() - 0.5) * 0.2, 0);
      put(P.rock, BOXG, 0x7d8ca3, wx + (r() - 0.5) * 1.5, gy + h - 0.2 + 1.3, wz + (r() - 0.5) * 1.5, w * 0.6, 2.6, d * 0.6, 0, c.rot + 0.4, 0);
      put(P.rock, BOXG, 0xf4f9ff, wx, gy + h + 0.15, wz, w + 0.5, 0.7, d + 0.5, 0, c.rot + (r() - 0.5) * 0.2, 0); // 雪頂
      put(P.rock, BOXG, 0xf4f9ff, wx + 0.4, gy + h + 2.6 + 0.1, wz, w * 0.6 + 0.3, 0.5, d * 0.6 + 0.3, 0, c.rot + 0.4, 0);
      // 藍冰面（向一邊）+ 冰柱
      if (r() > 0.35) {
        const side = r() > 0.5 ? 1 : -1;
        const fx = wx - sa * side * (d / 2 + 0.05), fz = wz - ca * side * (d / 2 + 0.05);
        put(P.glow, BOXG, 0x9fd8ff, fx, gy + h * 0.45, fz, w * 0.7, h * 0.75, 0.3, 0, c.rot, 0);
        for (let q = 0; q < 4; q++) {
          const tt = (q - 1.5) * (w / 5);
          put(P.glow, CONEG, 0xcff3ff, fx + ca * tt, gy + h - 0.6 - r() * 0.6, fz - sa * tt, 0.28, 1.4 + r() * 1.6, 0.28, PI, 0, 0);
        }
      }
      // 撞牆（軸對齊：用大過少少嘅正方）
      const rad = Math.max(w, d) * 0.5;
      boxes.push({ x0: wx - rad, x1: wx + rad, y0: gy - 2, y1: gy + h + 3, z0: wz - rad, z1: wz + rad });
    }
  }

  // ================= 💎 發光冰水晶（一叢叢）=================
  {
    const r = rng(5151);
    let placed = 0;
    for (let tries = 0; placed < 46 && tries < 900; tries++) {
      const lx = r.range(-WILD_EDGE + 10, WILD_EDGE - 10);
      const lz = r.range(-WILD_EDGE + 10, WILD_EDGE - 10);
      if (Math.hypot(lx, lz) < ARENA_R + 8 || pathDist(lx, lz) < 6 || Math.hypot(lx - EN.x, lz - EN.z) < 25) continue;
      const gy = localGround(lx, lz);
      const P = parts[chunkOf(lx, lz)];
      const colr = [0x22aaff, 0x3d6bff, 0x9b5cff, 0x40e0ff][placed % 4];
      const n = 3 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) {
        const a = r() * PI * 2;
        const d = k ? 0.6 + r() * 1.4 : 0;
        const h = (k ? 1.2 + r() * 1.6 : 2.8 + r() * 1.5);
        put(P.glow, OCTG, colr, GX + lx + Math.cos(a) * d, gy + h * 0.35, GZ + lz + Math.sin(a) * d, 0.35 + r() * 0.25, h, 0.35 + r() * 0.25, (r() - 0.5) * 0.5, r() * PI, (r() - 0.5) * 0.5);
      }
      boxes.push({ x0: GX + lx - 1, x1: GX + lx + 1, y0: gy - 1, y1: gy + 3, z0: GZ + lz - 1, z1: GZ + lz + 1 });
      placed++;
    }
  }

  // ================= 🧊 結冰湖 =================
  const iceMat = new THREE.MeshStandardMaterial({ color: 0x9fd6ff, roughness: 0.05, metalness: 0.35, emissive: 0x0d47a1, emissiveIntensity: 0.3 });
  {
    const geos = [];
    for (const p of PONDS) {
      const y = localGround(p.lx, p.lz) + 0.06;
      const g = new THREE.CircleGeometry(p.r + 1.5, 28).rotateX(-PI / 2);
      g.translate(GX + p.lx, y, GZ + p.lz);
      geos.push(g);
      // 冰裂紋（細條發光）
      const r = rng(Math.floor(p.r * 100));
      const P = parts[chunkOf(p.lx, p.lz)];
      for (let k = 0; k < 7; k++) {
        const a = r() * PI * 2, d = r() * p.r * 0.7, l = 3 + r() * 6;
        put(P.glow, BOXG, 0xcff3ff, GX + p.lx + Math.cos(a) * d, y + 0.03, GZ + p.lz + Math.sin(a) * d, l, 0.04, 0.12, 0, r() * PI, 0);
      }
    }
    const pond = new THREE.Mesh(mergeGeometries(geos), iceMat);
    pond.matrixAutoUpdate = false;
    group.add(pond);
  }

  // ================= 🌲 樹（InstancedMesh）+ 石 =================
  const treeGeo = (() => {
    const list = [];
    const add = (g, c, ry = 0, x = 0, y = 0, z = 0) => put(list, g, c, x, y, z, 1, 1, 1, 0, ry, 0);
    const _list = list;
    void _list;
    const tb = (w, h, d, c, ry, y) => put(list, BOXG, c, 0, y, 0, w, h, d, 0, ry, 0);
    tb(0.55, 2.2, 0.55, 0x4a3426, 0, 0.7);
    const tiers = [[3.6, 1.4, 1.5], [2.9, 1.3, 2.85], [2.2, 1.2, 4.05], [1.4, 1.1, 5.15]];
    tiers.forEach(([w, h, y], k) => {
      tb(w, h, w, k % 2 ? 0x27604a : 0x1d4a3a, (k % 2) * PI / 4, y + h / 2);
      tb(w * 0.88, 0.28, w * 0.88, 0xf4f9ff, (k % 2) * PI / 4, y + h + 0.1);
      for (const s of [-1, 1]) tb(0.5, 0.3, 0.5, 0xf4f9ff, (k % 2) * PI / 4, y + h * 0.5 + s * 0.01); // 少少雪
    });
    put(list, CONEG, 0xf4f9ff, 0, 6.6, 0, 0.6, 0.9, 0.6);
    void add;
    return mergeGeometries(list);
  })();
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const rockGeo = (() => {
    const g = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set(g.attributes.normal.getY(i) > 0.55 ? [0.96, 0.98, 1] : [0.36, 0.42, 0.52], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  })();
  {
    const r = rng(7373);
    const want = mobile ? Math.round(WILD_TREES * 0.5) : WILD_TREES;
    const per = Array.from({ length: NC * NC }, () => []);
    const rocks = Array.from({ length: NC * NC }, () => []);
    const okTree = (lx, lz) => {
      if (Math.hypot(lx, lz) < ARENA_R + 14) return false;
      if (Math.hypot(lx - EN.x, lz - EN.z) < 20) return false;
      if (pathDist(lx, lz) < 5.5) return false;
      if (pondDist(lx, lz) < 3) return false;
      if (CLIFFS.some((c) => Math.hypot(c.lx - lx, c.lz - lz) < c.len / 2 + 5)) return false;
      return true;
    };
    const addTree = (lx, lz, s) => {
      per[chunkOf(lx, lz)].push([lx, localGround(lx, lz) - 0.3, lz, s, r() * PI]);
      if (Math.max(Math.abs(lx), Math.abs(lz)) < WILD_EDGE + 4) boxes.push({ x0: GX + lx - 0.45 * s, x1: GX + lx + 0.45 * s, y0: localGround(lx, lz) - 2, y1: localGround(lx, lz) + 8, z0: GZ + lz - 0.45 * s, z1: GZ + lz + 0.45 * s });
    };
    // 🌑 入口嘅黑森林：條路兩邊好密
    for (let k = 0; k < (mobile ? 140 : 240); k++) {
      const lz = r.range(EN.z + 8, HALF - 2);
      const side = r() > 0.5 ? 1 : -1;
      const lx = side * (5 + r() ** 1.4 * 50);
      if (pathDist(lx, lz) < 5) continue;
      addTree(lx, lz, 1.0 + r() * 0.8);
    }
    let placed = 0;
    for (let tries = 0; placed < want && tries < want * 8; tries++) {
      const lx = r.range(-HALF + 4, HALF - 4);
      const lz = r.range(-HALF + 4, HALF - 4);
      const dense = noise(lx / 55 + 30, lz / 55 + 2);
      if (dense < 0.45 && r() > 0.2) continue;
      if (!okTree(lx, lz)) continue;
      addTree(lx, lz, 0.8 + r() * 0.9);
      placed++;
    }
    for (let i = 0; i < (mobile ? 140 : 260); i++) {
      const lx = r.range(-HALF + 4, HALF - 4);
      const lz = r.range(-HALF + 4, HALF - 4);
      if (Math.hypot(lx, lz) < ARENA_R + 6 || pathDist(lx, lz) < 4 || pondDist(lx, lz) < 1) continue;
      const s = 0.5 + r() ** 2 * 2.4;
      rocks[chunkOf(lx, lz)].push([lx, localGround(lx, lz) + s * 0.2, lz, s, r() * PI]);
      if (s > 1.2) boxes.push({ x0: GX + lx - s * 0.8, x1: GX + lx + s * 0.8, y0: localGround(lx, lz) - 1, y1: localGround(lx, lz) + s * 1.1, z0: GZ + lz - s * 0.8, z1: GZ + lz + s * 0.8 });
    }
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    for (let c = 0; c < NC * NC; c++) {
      for (const [list, geo, isRock] of [[per[c], treeGeo, false], [rocks[c], rockGeo, true]]) {
        if (!list.length) continue;
        const im = new THREE.InstancedMesh(geo, treeMat, list.length);
        list.forEach(([lx, y, lz, s, ry], k) => {
          q.setFromEuler(e.set(isRock ? ry * 0.5 : 0, ry, 0));
          if (isRock) sc.set(s * 1.2, s * 0.8, s);
          else sc.set(s, s * (0.9 + (k % 5) * 0.06), s);
          m4.compose(v.set(GX + lx, y, GZ + lz), q, sc);
          im.setMatrixAt(k, m4);
        });
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        group.add(im);
        chunks[c].objs.push(im);
      }
    }
  }
  // 每塊嘅石崖 + 發光嘢
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  const glowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.1, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.55, transparent: true, opacity: 0.92 });
  // 發光：emissive 用返 vertex colour（onBeforeCompile 將 emissive × vColor）
  glowMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor.rgb;');
  };
  glowMat.customProgramCacheKey = () => 'wildGlowVC';
  for (let c = 0; c < NC * NC; c++) {
    for (const [list, mat] of [[parts[c].rock, rockMat], [parts[c].glow, glowMat]]) {
      if (!list.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.matrixAutoUpdate = false;
      mesh.geometry.computeBoundingSphere();
      group.add(mesh);
      chunks[c].objs.push(mesh);
    }
  }

  // ================= 🗿 召喚圈：石地 + 符文圈 + 5 個雕像 + 祭壇 + 火炬石 =================
  const CY = localGround(0, 0);
  const CX = GX, CZ = GZ;
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6f7787, roughness: 0.9, flatShading: true });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x3f4654, roughness: 0.9, flatShading: true });
  {
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R, ARENA_R + 1.5, 1.2, 48), stoneDark);
    floor.position.set(CX, CY - 0.45, CZ);
    group.add(floor);
    // 石磚（一圈圈）
    const tiles = [];
    for (let ring = 0; ring < 4; ring++) {
      const rr = 7 + ring * 7;
      const n = 10 + ring * 8;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * PI * 2 + ring * 0.3;
        put(tiles, BOXG, k % 3 ? 0x7c8596 : 0x6a7282, CX + Math.cos(a) * rr, CY + 0.17, CZ + Math.sin(a) * rr, 4.6, 0.12, 3.2 + ring * 0.6, 0, -a, 0);
      }
    }
    const tm = new THREE.Mesh(mergeGeometries(tiles), rockMat);
    group.add(tm);
  }
  // 發光符文圈（每格轉 + 閃；召喚嗰陣好光）
  const runeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.9, 0.25), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const runeRing = new THREE.Group();
  {
    const r1 = new THREE.Mesh(new THREE.RingGeometry(29.2, 30, 64).rotateX(-PI / 2), runeMat);
    const r2 = new THREE.Mesh(new THREE.RingGeometry(16.5, 17.1, 48).rotateX(-PI / 2), runeMat);
    runeRing.add(r1, r2);
    // 符文細格
    const g = [];
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * PI * 2;
      const b = new THREE.PlaneGeometry(k % 2 ? 0.5 : 1.0, 1.4).rotateX(-PI / 2).rotateY(-a);
      b.translate(Math.cos(a) * 26.5, 0, Math.sin(a) * 26.5);
      g.push(b);
    }
    runeRing.add(new THREE.Mesh(mergeGeometries(g), runeMat));
    // 五邊形 + 由祭壇射去 5 個雕像嘅光線（唔用五角星：兒童遊戲，避開「pentagram」）
    const star = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2 - PI / 2;
      const spoke = new THREE.PlaneGeometry(0.45, 14).rotateX(-PI / 2).rotateY(-a + PI / 2);
      spoke.translate(Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5);
      star.push(spoke);
    }
    for (let k = 0; k < 5; k++) {
      const a0 = (k / 5) * PI * 2 - PI / 2;
      const a1 = (((k + 1) % 5) / 5) * PI * 2 - PI / 2;
      const x0 = Math.cos(a0) * 17, z0 = Math.sin(a0) * 17, x1 = Math.cos(a1) * 17, z1 = Math.sin(a1) * 17;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const p = new THREE.PlaneGeometry(0.45, len).rotateX(-PI / 2).rotateY(-Math.atan2(z1 - z0, x1 - x0) + PI / 2);
      p.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      star.push(p);
    }
    runeRing.add(new THREE.Mesh(mergeGeometries(star), runeMat));
    runeRing.position.set(CX, CY + 0.26, CZ);
    group.add(runeRing);
  }
  // 🗿 雕像（Krampus 喺北邊，面向入口）
  const statues = [];
  const statueStone = new THREE.MeshStandardMaterial({ color: 0x9aa3b2, roughness: 0.85, flatShading: true });
  const STAT_COL = { krampus: [2.6, 0.5, 0.2], snowman: [0.5, 1.6, 2.8], toxin: [0.6, 2.8, 0.3], titan: [2.8, 1.6, 0.2], aurora: [0.6, 2.6, 1.6] };
  WILD_BOSS_ORDER.forEach((kind, i) => {
    const a = -PI / 2 + (i / WILD_BOSS_ORDER.length) * PI * 2; // 第一個 = 北（−z）
    const lx = Math.cos(a) * STATUE_R, lz = Math.sin(a) * STATUE_R;
    const wx = CX + lx, wz = CZ + lz;
    const sg = buildStatueGeo(kind);
    const target = 5.2;
    const sc = target / sg.height;
    const holder = new THREE.Group();
    holder.position.set(wx, CY + 1.6, wz);
    holder.rotation.y = Math.atan2(-lx, -lz); // 面向中間
    holder.scale.setScalar(sc);
    const sm = new THREE.Mesh(sg.stone, statueStone);
    holder.add(sm);
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(...STAT_COL[kind]).multiplyScalar(0.5), toneMapped: false });
    if (sg.glow) holder.add(new THREE.Mesh(sg.glow, glow));
    group.add(holder);
    // 石台 + 牌
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 1.6, 8), stoneMat);
    ped.position.set(wx, CY + 0.8, wz);
    group.add(ped);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(2.66, 2.66, 0.22, 8), glow);
    band.position.set(wx, CY + 1.3, wz);
    group.add(band);
    // 5 個放礦石嘅細凹位（亮起 = 放咗）
    const slots = [];
    for (let k = 0; k < 5; k++) {
      const aa = holder.rotation.y + (k - 2) * 0.32;
      const s = new THREE.Mesh(OCTG, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.12, 0.08), toneMapped: false }));
      s.scale.set(0.2, 0.32, 0.2);
      s.position.set(wx + Math.sin(aa) * 2.75, CY + 1.0, wz + Math.cos(aa) * 2.75);
      group.add(s);
      slots.push(s);
    }
    const info = WILD_BOSSES[kind];
    const sign = plainSign(4.2, 0.9, [`${info.emoji} ${info.name}`], { bg: '#1a1020', border: `#${new THREE.Color(...STAT_COL[kind]).multiplyScalar(0.35).getHexString()}`, glow: 1.3 });
    sign.position.set(wx + Math.sin(holder.rotation.y) * 3.1, CY + 0.95, wz + Math.cos(holder.rotation.y) * 3.1);
    sign.rotation.y = holder.rotation.y;
    sign.scale.setScalar(0.8);
    group.add(sign);
    boxes.push({ x0: wx - 2.6, x1: wx + 2.6, y0: CY - 1, y1: CY + 8, z0: wz - 2.6, z1: wz + 2.6 });
    statues.push({ kind, i, x: wx, z: wz, y: CY, holder, glow, band, slots, base: new THREE.Color(...STAT_COL[kind]), front: { x: CX + Math.cos(a) * (STATUE_R - 4.5), z: CZ + Math.sin(a) * (STATUE_R - 4.5) }, lit: 0 });
  });
  // 🔥 祭壇（中間）：三層石 + 火盆 + 一粒大火礦
  const altarFire = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.9, 0.2), toneMapped: false });
  const altarCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.8), toneMapped: false });
  const altar = new THREE.Group();
  {
    const a1 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.8, 8), stoneDark);
    a1.position.y = 0.4;
    const a2 = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.4, 0.8, 8), stoneMat);
    a2.position.y = 1.2;
    const a3 = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.1, 1.4, 8), stoneDark);
    a3.position.y = 2.3;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.3, 0.6, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x2b2b30, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide }));
    bowl.position.y = 3.3;
    altar.add(a1, a2, a3, bowl);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2;
      const f = new THREE.Mesh(CONEG, altarFire);
      f.position.set(Math.cos(a) * 0.9, 3.7, Math.sin(a) * 0.9);
      f.scale.set(0.35, 1.2, 0.35);
      f.userData = { a, k };
      altar.add(f);
    }
    const core = new THREE.Mesh(OCTG, altarCore);
    core.position.y = 4.9;
    core.scale.set(0.7, 1.1, 0.7);
    core.name = 'core';
    altar.add(core);
    altar.position.set(CX, CY, CZ);
    group.add(altar);
    boxes.push({ x0: CX - 3.4, x1: CX + 3.4, y0: CY - 1, y1: CY + 2.6, z0: CZ - 3.4, z1: CZ + 3.4 });
  }
  // 🗿 一圈火炬石（r 31）
  const torchFire = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.2, 0.3), toneMapped: false });
  {
    const tg = [];
    const fg = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * PI * 2 + PI / 10;
      const x = CX + Math.cos(a) * 31.5, z = CZ + Math.sin(a) * 31.5;
      if (Math.abs(a - PI / 2) < 0.2) continue; // 南邊留路口
      put(tg, BOXG, 0x5d6573, x, CY + 1.8, z, 1.2, 3.6, 1.2, 0, a, 0);
      put(tg, BOXG, 0xf4f9ff, x, CY + 3.75, z, 1.4, 0.3, 1.4, 0, a, 0);
      put(fg, OCTG, 0xffffff, x, CY + 4.5, z, 0.35, 0.7, 0.35);
      boxes.push({ x0: x - 0.7, x1: x + 0.7, y0: CY - 1, y1: CY + 4, z0: z - 0.7, z1: z + 0.7 });
    }
    group.add(new THREE.Mesh(mergeGeometries(tg), rockMat));
    group.add(new THREE.Mesh(mergeGeometries(fg), torchFire));
  }
  // 🌌 極光牆（打 Boss 嗰陣）
  const barrierMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uO: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `uniform float uTime; uniform float uO; varying vec2 vUv;
      void main(){
        float band = 0.5 + 0.5 * sin(vUv.x * 120.0 + uTime * 2.0 + sin(vUv.y * 6.0 + uTime) * 2.0);
        float fade = smoothstep(1.0, 0.1, vUv.y) * smoothstep(0.0, 0.08, vUv.y);
        vec3 col = mix(vec3(0.2, 1.6, 0.9), vec3(1.2, 0.4, 2.0), 0.5 + 0.5 * sin(vUv.x * 18.0 + uTime * 0.7));
        gl_FragColor = vec4(col * (0.6 + band), (0.18 + 0.35 * band) * fade * uO);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  });
  const barrier = new THREE.Mesh(new THREE.CylinderGeometry(BARRIER_R, BARRIER_R, 14, 64, 1, true), barrierMat);
  barrier.position.set(CX, CY + 6, CZ);
  barrier.visible = false;
  group.add(barrier);
  let barrierOn = false;

  // ================= 🏕️ Mr Survivo 營地 + ⬅ 返村拱門 =================
  const EX = GX + EN.x, EZ = GZ + EN.z, EY = localGround(EN.x, EN.z);
  const camp = new THREE.Group();
  const flames = [];
  {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.9, flatShading: true });
    const canvas = new THREE.MeshStandardMaterial({ color: 0x9e6b3a, roughness: 1, flatShading: true });
    // 營火
    const fx = WILD_SURVIVO.x - 3.2, fz = WILD_SURVIVO.z + 1.8;
    const fy = localGround(fx, fz);
    for (let k = 0; k < 5; k++) {
      const log = new THREE.Mesh(BOXG, wood);
      log.scale.set(0.3, 0.3, 1.6);
      log.position.set(GX + fx, fy + 0.2, GZ + fz);
      log.rotation.y = (k / 5) * PI;
      camp.add(log);
    }
    for (let k = 0; k < 8; k++) {
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stoneDark);
      st.position.set(GX + fx + Math.cos(k * 0.8) * 1.0, fy + 0.12, GZ + fz + Math.sin(k * 0.8) * 1.0);
      camp.add(st);
    }
    for (let k = 0; k < 5; k++) {
      const f = new THREE.Mesh(CONEG, new THREE.MeshBasicMaterial({ color: new THREE.Color(...[[2.8, 1.0, 0.2], [2.8, 1.8, 0.3], [3, 2.5, 1]][k % 3]), toneMapped: false }));
      f.position.set(GX + fx + (k ? Math.cos(k * 1.6) * 0.3 : 0), fy + 0.6, GZ + fz + (k ? Math.sin(k * 1.6) * 0.3 : 0));
      f.userData = { y: fy + 0.6, s: k ? 0.35 : 0.55, k };
      camp.add(f);
      flames.push(f);
    }
    // 帳篷
    const tx = WILD_SURVIVO.x + 4.5, tz = WILD_SURVIVO.z - 3.5;
    const tent = new THREE.Mesh(new THREE.ConeGeometry(3, 3.6, 4), canvas);
    tent.position.set(GX + tx, localGround(tx, tz) + 1.8, GZ + tz);
    tent.rotation.y = PI / 4 + 0.3;
    camp.add(tent);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.0), new THREE.MeshBasicMaterial({ color: 0x1a1008 }));
    door.position.set(GX + tx - 1.25, localGround(tx, tz) + 1.0, GZ + tz + 1.25);
    door.rotation.y = -PI / 4 + 0.3;
    camp.add(door);
    boxes.push({ x0: GX + tx - 2.2, x1: GX + tx + 2.2, y0: EY - 1, y1: EY + 3, z0: GZ + tz - 2.2, z1: GZ + tz + 2.2 });
    // 木箱 + 柴堆
    for (const [x, z, s] of [[WILD_SURVIVO.x + 1.8, WILD_SURVIVO.z - 1.6, 0.9], [WILD_SURVIVO.x + 2.6, WILD_SURVIVO.z - 0.8, 0.7]]) {
      const c = new THREE.Mesh(BOXG, wood);
      c.scale.setScalar(s);
      c.position.set(GX + x, localGround(x, z) + s / 2, GZ + z);
      camp.add(c);
    }
    // 歡迎牌
    const sign = plainSign(6.6, 1.9, ['🌲 THE WILDERNESS', 'Defeat monsters • find 🔥 ore', 'Summon BOSSES in the middle!'], { bg: '#0e1a2a', border: '#8fd8ff', color: '#e8f6ff' });
    sign.position.set(EX - 7, EY + 3.2, EZ - 4);
    sign.rotation.y = 0.5;
    camp.add(sign);
    for (const dx of [-2.9, 2.9]) {
      const p = new THREE.Mesh(BOXG, wood);
      p.scale.set(0.3, 3, 0.3);
      p.position.set(EX - 7 + dx * Math.cos(0.5), EY + 1.4, EZ - 4 - dx * Math.sin(0.5));
      camp.add(p);
    }
    // 指住中間嘅路牌
    const arrow = plainSign(3.6, 0.9, ['🗿 SUMMONING CIRCLE ⬆'], { bg: '#2a1408', border: '#ffb35c', color: '#ffe8cc' });
    arrow.position.set(EX - 3.5, EY + 2.2, EZ - 12);
    camp.add(arrow);
    const ap = new THREE.Mesh(BOXG, wood);
    ap.scale.set(0.25, 2.2, 0.25);
    ap.position.set(EX - 3.5, EY + 1.0, EZ - 12.1);
    camp.add(ap);
    // ⬅ 返村木拱門
    const gx = GX + WILD_GATE.x, gz = GZ + WILD_GATE.z, gy = localGround(WILD_GATE.x, WILD_GATE.z);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(BOXG, wood);
      post.scale.set(0.8, 5, 0.8);
      post.position.set(gx + s * 3.6, gy + 2.3, gz);
      camp.add(post);
      const cap = new THREE.Mesh(BOXG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }));
      cap.scale.set(1, 0.25, 1);
      cap.position.set(gx + s * 3.6, gy + 4.9, gz);
      camp.add(cap);
      boxes.push({ x0: gx + s * 3.6 - 0.5, x1: gx + s * 3.6 + 0.5, y0: gy - 1, y1: gy + 5, z0: gz - 0.5, z1: gz + 0.5 });
    }
    const beam = new THREE.Mesh(BOXG, wood);
    beam.scale.set(8.4, 0.6, 0.6);
    beam.position.set(gx, gy + 4.4, gz);
    camp.add(beam);
    const back = plainSign(5.2, 1.0, ['⬅ SNOWY VILLAGE'], { bg: '#2a1408', border: '#ffd24d', color: '#fff3d0' });
    back.position.set(gx, gy + 3.6, gz - 0.35);
    back.rotation.y = PI;
    camp.add(back);
    const back2 = plainSign(5.2, 1.0, ['🌲 THE WILDERNESS'], { bg: '#0e2416', border: '#8dff9f', color: '#e3ffe8' });
    back2.position.set(gx, gy + 3.6, gz + 0.35);
    camp.add(back2);
    // 拱門外面一片黑霧（行入去 = 返村）
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4), new THREE.MeshBasicMaterial({ color: 0x0b1020, transparent: true, opacity: 0.55, depthWrite: false }));
    mist.position.set(gx, gy + 2, gz + 0.6);
    mist.rotation.y = PI;
    camp.add(mist);
    group.add(camp);
  }

  // ================= 🌌 天空：冷藍夜空 + 北極光（同 Tundra 一樣冷）=================
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `uniform float uTime; varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 col = mix(vec3(0.42, 0.52, 0.72), vec3(0.12, 0.2, 0.42), smoothstep(0.0, 0.3, h));
        col = mix(col, vec3(0.02, 0.04, 0.12), smoothstep(0.3, 0.9, h));
        float az = atan(d.z, d.x);
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float band = 0.28 + fi * 0.1 + 0.07 * sin(az * 2.0 + uTime * 0.1 + fi * 2.3) + 0.03 * sin(az * 6.0 - uTime * 0.17);
          float k = exp(-pow((h - band) * 10.0, 2.0)) * (0.5 + 0.5 * noise(vec2(az * 5.0 + uTime * 0.25, fi * 3.0)));
          float curtain = 0.55 + 0.45 * sin(az * 46.0 + noise(vec2(az * 9.0, uTime * 0.2)) * 7.0);
          vec3 c = fi < 0.5 ? vec3(0.15, 1.0, 0.55) : fi < 1.5 ? vec3(0.2, 0.75, 1.0) : vec3(0.7, 0.3, 1.0);
          col += c * k * curtain * 0.85;
        }
        vec2 sp = vec2(az * 90.0, h * 160.0);
        vec2 cell = floor(sp);
        vec2 off = vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.6 + 0.2;
        float st = step(0.965, hash(cell)) * smoothstep(0.16, 0.0, length(fract(sp) - off)) * smoothstep(0.1, 0.5, h) * (0.55 + 0.45 * sin(uTime * 2.0 + hash(cell) * 20.0));
        col += vec3(st);
        vec3 md = normalize(vec3(-0.5, 0.35, -0.8));
        float mdot = dot(d, md);
        col += vec3(1.8, 1.9, 2.1) * smoothstep(0.9978, 0.9988, mdot);
        col += vec3(0.25, 0.32, 0.5) * pow(max(0.0, mdot), 40.0);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  sky.visible = false;
  scene.add(sky);

  const near = boxGrid(boxes, 16);

  // ---------- 每格 ----------
  let fogFar = 200;
  let t0 = 0;
  const W = {
    group, sky, groundAt, localGround, slopeAt, near, boxes, statues,
    origin: { x: GX, z: GZ },
    edge: WILD_EDGE,
    arenaR: ARENA_R,
    barrierR: BARRIER_R,
    center: { x: CX, z: CZ, y: CY },
    altar: { x: CX, z: CZ, y: CY, group: altar },
    entry: { x: EX, z: EZ, y: EY },
    gate: { x: GX + WILD_GATE.x, z: GZ + WILD_GATE.z },
    survivo: { x: GX + WILD_SURVIVO.x, z: GZ + WILD_SURVIVO.z, y: localGround(WILD_SURVIVO.x, WILD_SURVIVO.z), rotY: WILD_SURVIVO.rotY },
    runeMat,
    set fogFar(v) { fogFar = v; },
    // 怪可以喺呢度出（唔喺召喚圈、營地、湖、石崖入面、太斜）
    canSpawn(lx, lz) {
      if (Math.max(Math.abs(lx), Math.abs(lz)) > WILD_EDGE - 8) return false;
      if (Math.hypot(lx, lz) < BARRIER_R + 12) return false;
      if (Math.hypot(lx - EN.x, lz - EN.z) < 48) return false;
      if (pondDist(lx, lz) < 2) return false;
      if (slopeAt(lx, lz) > 0.6) return false;
      if (CLIFFS.some((c) => Math.hypot(c.lx - lx, c.lz - lz) < c.len / 2 + 5)) return false;
      return true;
    },
    barrier(on) { barrierOn = on; },
    get barrierOn() { return barrierOn; },
    update(dt, time, cam) {
      t0 = time;
      for (const c of chunks) {
        const vis = Math.hypot(c.cx - cam.x, c.cz - cam.z) < fogFar + 90;
        for (const o of c.objs) o.visible = vis;
      }
      sky.material.uniforms.uTime.value = time;
      sky.position.copy(cam);
      runeRing.rotation.y = time * 0.05;
      // 火（營火、祭壇）
      for (const f of flames) {
        const u = f.userData;
        const k = 1 + Math.sin(time * 11 + u.k * 2) * 0.18 + Math.sin(time * 6.3 + u.k) * 0.1;
        f.scale.set(u.s * 0.7, u.s * 1.6 * k, u.s * 0.7);
        f.position.y = u.y + (k - 1) * 0.2;
      }
      for (const f of altar.children) {
        if (!f.userData || f.userData.a == null) continue;
        const k = 1 + Math.sin(time * 9 + f.userData.k) * 0.2;
        f.scale.set(0.35, 1.2 * k, 0.35);
      }
      const core = altar.getObjectByName('core');
      core.rotation.y = time * 1.2;
      core.position.y = 4.9 + Math.sin(time * 2) * 0.2;
      // 雕像：lit（0..1）= 召喚緊 / 揀中咗
      for (const s of statues) {
        const k = 0.5 + s.lit * 1.6 + Math.sin(time * 3 + s.i) * 0.1;
        s.glow.color.copy(s.base).multiplyScalar(k);
      }
      // 極光牆
      const u = barrierMat.uniforms;
      u.uTime.value = time;
      u.uO.value += ((barrierOn ? 1 : 0) - u.uO.value) * Math.min(1, dt * 3);
      barrier.visible = u.uO.value > 0.01;
    },
    get time() { return t0; },
  };
  return W;
}
