// 🌲 Bunker Grounds（Issue #38 第 3a 階段）：好大嘅雪林（640 × 640 米），有山、斜坡、結冰小溪、廢墟、舊木屋、月台
// 小朋友：「you'll be in a forest with hills and slopes the maps gigantic and each 30minutes resets all 20 bunkers」
// 擺喺 GROUNDS（shape.js，x +3000）；本地 (0, 0) = 森林中心，南邊 GROUNDS_STATION = 月台。
//
// ⚡ 效能：地形切 5 × 5 塊（每塊一個 mesh，鏡頭睇唔到就唔畫）；樹／石用 InstancedMesh（每塊地一個）；遠過霧嘅塊收埋。
//   唔加燈（dimension.js 嗰幾盞借用）。撞牆淨係樹幹 + 大石 + 廢墟（boxGrid）。
//
// const G = buildGrounds(scene, { mobile })
//   G.groundAt(wx, wz)        // 地面高度（同畫出嚟嘅三角形一模一樣）
//   G.near(wx, wz, r)          // 附近撞牆箱
//   G.canBunker(lx, lz)        // 呢度可唔可以埋 Bunker（唔喺樹、溪、月台、廢墟隔籬）
//   G.setBunkers(list)         // [{ lx, lz }] → 擺好 hatch／火山口嘅位
//   G.hatch(i, mode)           // mode: 'hidden' | 'open' | 'crater'
//   G.marker(i | -1, k)        // 100% 嗰陣：發光鏟 + 光柱（k = 0..1 動畫）
//   G.mound(i, k)              // 挖緊：雪堆 / 洞（k = 0..1）
//   G.blast(i)                 // 💥 爆炸動畫（G.update 入面郁）
//   G.update(dt, time, camPos)
//   G.station = { x, z, y }（世界座標，企喺月台）、G.trainBoard = { x, z }

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBuilder, mats, plainSign, rng, boxGrid } from '../kit.js';
import { GROUNDS, GROUNDS_STATION } from '../shape.js';
import { GROUNDS_SIZE, GROUNDS_TREES, HUNT_BUNKERS } from '../../data/bunkerHunt.js';
import { buildHollyTrain } from '../../winterModels.js';
import { treeGeos, propGeos, iceTexture, buildToxinCamp, buildKrampusCamp } from './groundsArt.js'; // 🎨 2026-12-10 小朋友：「the map is ugly」→ 重做

const PI = Math.PI;
const HALF = GROUNDS_SIZE / 2;
const CELL = 4;
const N = GROUNDS_SIZE / CELL; // 160 格
const CHUNK = 32; // 每塊 32 格 = 128 米
const NC = N / CHUNK; // 5 × 5 塊
export const EDGE = HALF - 22; // 行得到最遠（再出就係高山）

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

// 🏞️ 兩條結冰小溪（本地座標）
export const STREAMS = [
  { f: (z) => -70 + 55 * Math.sin(z / 75) + 18 * Math.sin(z / 23), df: (z) => (55 / 75) * Math.cos(z / 75) + (18 / 23) * Math.cos(z / 23), axis: 'z' },
  { f: (x) => -60 + 45 * Math.sin(x / 62 + 1) + 12 * Math.sin(x / 19), df: (x) => (45 / 62) * Math.cos(x / 62 + 1) + (12 / 19) * Math.cos(x / 19), axis: 'x' },
];
export function streamDist(lx, lz) {
  let best = 1e9;
  for (const s of STREAMS) {
    const d = s.axis === 'z' ? Math.abs(lx - s.f(lz)) / Math.sqrt(1 + s.df(lz) ** 2) : Math.abs(lz - s.f(lx)) / Math.sqrt(1 + s.df(lx) ** 2);
    if (d < best) best = d;
  }
  return best;
}

const ST = GROUNDS_STATION;
function rawHeight(lx, lz) {
  const n1 = noise(lx / 140 + 11, lz / 140 + 5);
  const n2 = noise(lx / 52 + 3, lz / 52 + 7);
  const n3 = noise(lx / 17 + 1, lz / 17 + 9);
  let h = 26 * n1 ** 1.6 + 7 * n2 + 1.1 * n3;
  // ⛰️ 山脊（尖少少嘅山頂線）
  h += 8 * (1 - Math.abs(2 * noise(lx / 95 + 30, lz / 95 + 12) - 1)) ** 3;
  const r = Math.max(Math.abs(lx), Math.abs(lz));
  const e = smooth(EDGE - 30, HALF, r);
  h += e * e * 48 + e * 12 * noise(lx / 25, lz / 25);
  return h;
}
const ST_H = rawHeight(ST.x, ST.z);
// 廢墟 + 🧪 Dr Toxin 營地 + 😈 Krampus 營地 + 舊木屋（地面整平少少）
const R0 = rng(3301);
const RUIN_KINDS = ['toxin', 'krampus', 'ruin', 'toxin', 'krampus', 'cabin', 'ruin', 'cabin', 'toxin', 'krampus', 'cabin'];
export const RUINS = [];
for (let i = 0; i < RUIN_KINDS.length; i++) {
  for (let k = 0; k < 80; k++) {
    const lx = R0.range(-EDGE + 30, EDGE - 30);
    const lz = R0.range(-EDGE + 30, EDGE - 60);
    if (Math.hypot(lx - ST.x, lz - ST.z) < 70 || streamDist(lx, lz) < 16) continue;
    if (RUINS.some((u) => Math.hypot(u.lx - lx, u.lz - lz) < 70)) continue;
    RUINS.push({ lx, lz, kind: RUIN_KINDS[i], rot: R0() * PI * 2 });
    break;
  }
}
// 🧊 結冰湖（平地，唔近月台／營地／小溪）
const R1 = rng(5150);
export const PONDS = [];
for (let k = 0; k < 400 && PONDS.length < 7; k++) {
  const lx = R1.range(-EDGE + 40, EDGE - 40);
  const lz = R1.range(-EDGE + 40, EDGE - 70);
  const r = R1.range(9, 17);
  if (Math.hypot(lx - ST.x, lz - ST.z) < 60 + r || streamDist(lx, lz) < 14 + r) continue;
  if (RUINS.some((u) => Math.hypot(u.lx - lx, u.lz - lz) < 24 + r)) continue;
  if (PONDS.some((p) => Math.hypot(p.lx - lx, p.lz - lz) < p.r + r + 40)) continue;
  PONDS.push({ lx, lz, r, y: rawHeight(lx, lz) + 0.6 });
}
export const pondAt = (lx, lz, pad = 0) => PONDS.find((p) => Math.hypot(lx - p.lx, lz - p.lz) < p.r + pad) || null;
// 🥾 踩出嚟嘅雪路（月台 → 森林中間 → 營地）
const TRAILS = [
  [[ST.x - 4, ST.z - 8], [8, 200], [-14, 130], [6, 60], [0, 0]],
  [[0, 0], [70, -60], [120, -140]],
  [[0, 0], [-80, -40], [-170, -70]],
  [[-14, 130], [-90, 150], [-180, 120]],
];
function trailDist(lx, lz) {
  let best = 1e9;
  for (const t of TRAILS) {
    for (let i = 0; i < t.length - 1; i++) {
      const [ax, az] = t[i], [bx, bz] = t[i + 1];
      const dx = bx - ax, dz = bz - az;
      const L = dx * dx + dz * dz;
      const u = Math.max(0, Math.min(1, ((lx - ax) * dx + (lz - az) * dz) / L));
      const d = Math.hypot(lx - ax - dx * u, lz - az - dz * u);
      if (d < best) best = d;
    }
  }
  return best;
}
function height(lx, lz) {
  let h = rawHeight(lx, lz);
  // 月台附近整平
  const ds = Math.hypot(lx - ST.x, lz - ST.z);
  h += (ST_H - h) * smooth(48, 22, ds);
  for (const r of RUINS) {
    const d = Math.hypot(lx - r.lx, lz - r.lz);
    if (d < 16) h += (rawHeight(r.lx, r.lz) - h) * smooth(16, 8, d);
  }
  // 小溪：挖低
  const sd = streamDist(lx, lz);
  h -= 1.7 * smooth(7.5, 2.2, sd);
  // 湖：中間平、邊慢慢落
  for (const p of PONDS) {
    const d = Math.hypot(lx - p.lx, lz - p.lz);
    if (d < p.r + 10) h += (p.y - 1.4 - h) * smooth(p.r + 10, p.r - 1, d);
  }
  return h + 2;
}

export function buildGrounds(scene, { mobile = false } = {}) {
  const GX = GROUNDS.x;
  const GZ = GROUNDS.z;
  const group = new THREE.Group();
  group.name = 'bunkerGrounds';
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
  const slopeAt = (lx, lz) => {
    const a = localGround(lx + 2, lz) - localGround(lx - 2, lz);
    const b = localGround(lx, lz + 2) - localGround(lx, lz - 2);
    return Math.hypot(a, b) / 4;
  };

  // ================= 地形（5 × 5 塊）=================
  // 🎨 一塊塊三角形（flat shading）各自一隻色：雪（光暗）、藍影凹位、石崖、森林地（松針）、小溪邊冰、踩出嚟嘅路、湖邊
  const chunks = [];
  const SNOW = [0.95, 0.97, 1.0], SHADE = [0.76, 0.84, 0.98], ROCK1 = [0.46, 0.46, 0.53], ROCK2 = [0.58, 0.56, 0.6], FLOOR = [0.8, 0.83, 0.88], NEEDLE = [0.47, 0.4, 0.35];
  const ICEBANK = [0.8, 0.9, 1.0], TRAIL = [0.83, 0.82, 0.86], DIRT = [0.52, 0.44, 0.4];
  const tmp = [0, 0, 0];
  const mixc = (a, b, k) => { tmp[0] = a[0] + (b[0] - a[0]) * k; tmp[1] = a[1] + (b[1] - a[1]) * k; tmp[2] = a[2] + (b[2] - a[2]) * k; return tmp; };
  function triColor(lx, lz, h, slope, seed) {
    const n = noise(lx / 22 + 50, lz / 22 + 60);
    const hs = hash(seed * 1.3 + 0.7, seed * 0.37 + 2.1);
    let c = [SNOW[0], SNOW[1], SNOW[2]];
    // 凹位 / 低地藍影
    const low = smooth(9, 2, h) * 0.55 + smooth(0.45, 0.25, n) * 0.25;
    c = [...mixc(c, SHADE, low)];
    // 森林地：灰白 + 少少松針
    const dense = noise(lx / 60 + 20, lz / 60 + 4);
    if (dense > 0.48) {
      c = [...mixc(c, FLOOR, Math.min(1, (dense - 0.48) * 2.2))];
      if (hs < (dense - 0.55) * 0.12) c = [...mixc(c, NEEDLE, 0.45)];
    }
    // 小溪 / 湖邊：冰藍
    const sd = streamDist(lx, lz);
    if (sd < 9) c = [...mixc(c, ICEBANK, smooth(9, 3, sd))];
    const p = pondAt(lx, lz, 5);
    if (p) c = [...mixc(c, [1, 1, 1], smooth(p.r + 5, p.r + 1, Math.hypot(lx - p.lx, lz - p.lz)) * 0.7)];
    // 踩出嚟嘅路
    const td = trailDist(lx, lz);
    if (td < 3.2) c = [...mixc(c, hs < 0.25 ? mixc(TRAIL, DIRT, 0.5) : TRAIL, smooth(3.2, 1.4, td))];
    // 斜 = 石崖（有雪粉）
    const rk = smooth(0.42, 0.7, slope);
    if (rk > 0) {
      const rock = hs < 0.5 ? ROCK1 : ROCK2;
      const dust = noise(lx / 6 + 9, lz / 6 + 3) > 0.62 && slope < 0.9 ? 0.55 : 0;
      c = [...mixc(c, mixc(rock, SNOW, dust), rk)];
    }
    // 每塊少少唔同（方塊感）
    const v = 0.955 + hs * 0.07 + (n - 0.5) * 0.05;
    return [c[0] * v, c[1] * v, c[2] * v];
  }
  for (let cj = 0; cj < NC; cj++) {
    for (let ci = 0; ci < NC; ci++) {
      const nt = CHUNK * CHUNK * 2;
      const pos = new Float32Array(nt * 9);
      const col = new Float32Array(nt * 9);
      const uv = new Float32Array(nt * 6);
      let t = 0;
      const put = (gi, gj, k) => {
        const lx = -HALF + gi * CELL, lz = -HALF + gj * CELL;
        pos.set([GX + lx, hAt(gi, gj), GZ + lz], k * 3);
        uv.set([lx / 4, lz / 4], k * 2);
      };
      for (let j = 0; j < CHUNK; j++) {
        for (let i = 0; i < CHUNK; i++) {
          const gi = ci * CHUNK + i, gj = cj * CHUNK + j;
          // 同 localGround 一樣嘅對角線：(00, 01, 10) + (10, 01, 11)
          for (const tri of [[[0, 0], [0, 1], [1, 0]], [[1, 0], [0, 1], [1, 1]]]) {
            let sx = 0, sz = 0, sh = 0;
            tri.forEach(([a, b], v) => {
              put(gi + a, gj + b, t * 3 + v);
              sx += -HALF + (gi + a) * CELL;
              sz += -HALF + (gj + b) * CELL;
              sh += hAt(gi + a, gj + b);
            });
            const cx = sx / 3, cz = sz / 3;
            const c = triColor(cx, cz, sh / 3, slopeAt(cx, cz), gi * 2 + (tri[2][0] === 1 && tri[2][1] === 1 ? 1 : 0) + gj * 977);
            for (let v = 0; v < 3; v++) col.set(c, (t * 3 + v) * 3);
            t++;
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.computeVertexNormals(); // 冇 index = 每塊三角形自己個法線（flat）
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, M.snow);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      const cx = GX - HALF + (ci + 0.5) * CHUNK * CELL;
      const cz = GZ - HALF + (cj + 0.5) * CHUNK * CELL;
      chunks.push({ cx, cz, objs: [mesh] });
    }
  }
  const chunkOf = (lx, lz) => {
    const ci = Math.min(NC - 1, Math.max(0, Math.floor((lx + HALF) / (CHUNK * CELL))));
    const cj = Math.min(NC - 1, Math.max(0, Math.floor((lz + HALF) / (CHUNK * CELL))));
    return cj * NC + ci;
  };

  // ================= 🧊 結冰小溪 + 結冰湖 =================
  const iceMat = new THREE.MeshStandardMaterial({ map: iceTexture(), vertexColors: true, roughness: 0.12, metalness: 0.15, emissive: 0x0c2a44, emissiveIntensity: 0.6 });
  {
    const geos = [];
    for (const s of STREAMS) {
      const pts = [];
      for (let t = -HALF + 6; t <= HALF - 6; t += 3) {
        const a = s.f(t);
        const lx = s.axis === 'z' ? a : t;
        const lz = s.axis === 'z' ? t : a;
        if (Math.max(Math.abs(lx), Math.abs(lz)) > EDGE + 6) continue;
        if (pondAt(lx, lz, 2)) continue;
        pts.push([lx, lz]);
      }
      const pos = [];
      const col = [];
      const uvs = [];
      let along = 0;
      for (let k = 0; k < pts.length - 1; k++) {
        const [x0, z0] = pts[k];
        const [x1, z1] = pts[k + 1];
        const dx = x1 - x0, dz = z1 - z0;
        const l = Math.hypot(dx, dz) || 1;
        if (l > 8) { along += l; continue; } // 跳過咗（湖）
        const px = (-dz / l) * 2.8, pz = (dx / l) * 2.8;
        const y0 = localGround(x0, z0) + 0.14, y1 = localGround(x1, z1) + 0.14;
        const q = [[x0 - px, y0, z0 - pz, 0, along], [x0 + px, y0, z0 + pz, 1, along], [x1 - px, y1, z1 - pz, 0, along + l], [x1 + px, y1, z1 + pz, 1, along + l]];
        for (const i of [0, 2, 1, 1, 2, 3]) {
          pos.push(GX + q[i][0], q[i][1], GZ + q[i][2]);
          col.push(1, 1, 1);
          uvs.push(q[i][3] * 0.7, q[i][4] / 8);
        }
        along += l;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.computeVertexNormals();
      geos.push(g);
    }
    // 湖：一塊圓冰（邊少少波浪）
    for (const p of PONDS) {
      const seg = 28;
      const pos = [], col = [], uvs = [];
      const rr = (a) => p.r + 0.6 + Math.sin(a * 3 + p.lx) * 0.8;
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * PI * 2, a1 = ((i + 1) / seg) * PI * 2;
        const pts = [[0, 0], [Math.cos(a1) * rr(a1), Math.sin(a1) * rr(a1)], [Math.cos(a0) * rr(a0), Math.sin(a0) * rr(a0)]];
        pts.forEach(([x, z], i2) => {
          pos.push(GX + p.lx + x, p.y + 0.62, GZ + p.lz + z);
          const e2 = i2 === 0 ? 0.88 : 1.08;
          col.push(e2, e2, e2);
          uvs.push((p.lx + x) / 10, (p.lz + z) / 10);
        });
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.computeVertexNormals();
      geos.push(g);
    }
    const ice = new THREE.Mesh(mergeGeometries(geos), iceMat);
    ice.matrixAutoUpdate = false;
    group.add(ice);
  }

  // ================= 🌲 樹（4 款，InstancedMesh，每塊地每款一個）+ 🪨 其他零件 =================
  const TG = treeGeos();
  const PG = propGeos();
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); // 蘑菇 / 冰晶（> 1 = bloom）
  const boxes = [];
  const treeSpots = new Map(); // 「有冇樹」格仔（10 米）：埋 Bunker 用
  const tkey = (lx, lz) => `${Math.floor(lx / 10)},${Math.floor(lz / 10)}`;
  const markSpot = (lx, lz) => treeSpots.set(tkey(lx, lz), (treeSpots.get(tkey(lx, lz)) || []).concat([[lx, lz]]));
  const nearCamp = (lx, lz, r) => RUINS.some((u) => Math.hypot(lx - u.lx, lz - u.lz) < r);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const tint = new THREE.Color();
  function instanced(list, geo, mat, perChunk, tintFn) {
    const groups = perChunk ? Array.from({ length: NC * NC }, () => []) : [list];
    if (perChunk) for (const it of list) groups[chunkOf(it[0], it[2])].push(it);
    groups.forEach((L, c) => {
      if (!L.length) return;
      const im = new THREE.InstancedMesh(geo, mat, L.length);
      L.forEach(([lx, y, lz, s, ry, sy = 1, tilt = 0], k) => {
        q.setFromEuler(e.set(tilt, ry, tilt * 0.6));
        m4.compose(v.set(GX + lx, y, GZ + lz), q, sc.set(s, s * sy, s));
        im.setMatrixAt(k, m4);
        if (tintFn) im.setColorAt(k, tintFn(tint, k, lx, lz));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      group.add(im);
      if (perChunk) chunks[c].objs.push(im);
    });
  }
  {
    const r = rng(9090);
    const want = mobile ? Math.round(GROUNDS_TREES * 0.5) : GROUNDS_TREES;
    const kinds = { pine: [], spruce: [], fir: [], dead: [] };
    let tries = 0;
    let placed = 0;
    while (placed < want && tries++ < want * 8) {
      const lx = r.range(-HALF + 4, HALF - 4);
      const lz = r.range(-HALF + 4, HALF - 4);
      const dense = noise(lx / 60 + 20, lz / 60 + 4);
      if (dense < 0.42 && r() > 0.22) continue;
      if (Math.hypot(lx - ST.x, lz - ST.z) < 34) continue;
      if (Math.abs(lx - ST.x - 5) < 6 && lz > ST.z) continue; // 路軌
      if (streamDist(lx, lz) < 6 || pondAt(lx, lz, 4) || trailDist(lx, lz) < 3.5) continue;
      if (nearCamp(lx, lz, 14)) continue;
      const hgt = localGround(lx, lz);
      const slope = slopeAt(lx, lz);
      // 揀款：高地多雲杉、斜坡多枯樹、密林多松樹、空曠多厚雪冷杉
      const k = r();
      const kind = slope > 0.6 && k < 0.45 ? 'dead' : hgt > 22 && k < 0.5 ? 'spruce' : dense > 0.6 ? (k < 0.6 ? 'pine' : 'spruce') : k < 0.45 ? 'fir' : k < 0.88 ? 'pine' : 'dead';
      const s = (kind === 'spruce' ? 0.85 : 0.8) + r() * 0.85;
      kinds[kind].push([lx, hgt - 0.3, lz, s, r() * PI * 2, 0.88 + r() * 0.24, kind === 'dead' ? (r() - 0.5) * 0.12 : 0]);
      markSpot(lx, lz);
      if (Math.max(Math.abs(lx), Math.abs(lz)) < EDGE + 4) boxes.push({ x0: GX + lx - 0.45 * s, x1: GX + lx + 0.45 * s, y0: hgt - 2, y1: hgt + 8, z0: GZ + lz - 0.45 * s, z1: GZ + lz + 0.45 * s });
      placed++;
    }
    const green = (c, k, lx, lz) => c.setRGB(1, 1, 1).multiplyScalar(0.82 + hash(lx * 0.31, lz * 0.17) * 0.3);
    instanced(kinds.pine, TG.pine, treeMat, true, green);
    instanced(kinds.spruce, TG.spruce, treeMat, true, green);
    instanced(kinds.fir, TG.fir, treeMat, true, green);
    instanced(kinds.dead, TG.dead, treeMat, true, null);
    // 🪨 石（細）+ 大石堆
    const rocks = [], boulders = [];
    for (let i = 0; i < (mobile ? 160 : 300); i++) {
      const lx = r.range(-HALF + 4, HALF - 4);
      const lz = r.range(-HALF + 4, HALF - 4);
      if (Math.hypot(lx - ST.x, lz - ST.z) < 30 || streamDist(lx, lz) < 4 || pondAt(lx, lz, 1)) continue;
      const s = 0.5 + r() ** 2 * 2.6;
      rocks.push([lx, localGround(lx, lz) + s * 0.2, lz, s, r() * PI, 0.75]);
      if (s > 1.2) {
        boxes.push({ x0: GX + lx - s * 0.8, x1: GX + lx + s * 0.8, y0: localGround(lx, lz) - 1, y1: localGround(lx, lz) + s * 1.1, z0: GZ + lz - s * 0.8, z1: GZ + lz + s * 0.8 });
        markSpot(lx, lz);
      }
    }
    for (let i = 0; i < (mobile ? 40 : 70); i++) {
      const lx = r.range(-EDGE, EDGE);
      const lz = r.range(-EDGE, EDGE);
      if (slopeAt(lx, lz) < 0.3 && r() < 0.7) continue; // 多數喺斜坡
      if (Math.hypot(lx - ST.x, lz - ST.z) < 40 || streamDist(lx, lz) < 6 || pondAt(lx, lz, 3) || nearCamp(lx, lz, 16) || trailDist(lx, lz) < 4) continue;
      const s = 0.8 + r() * 0.9;
      boulders.push([lx, localGround(lx, lz) - 0.3, lz, s, r() * PI * 2]);
      boxes.push({ x0: GX + lx - 2.2 * s, x1: GX + lx + 2.2 * s, y0: localGround(lx, lz) - 1, y1: localGround(lx, lz) + 2.4 * s, z0: GZ + lz - 2.2 * s, z1: GZ + lz + 2.2 * s });
      markSpot(lx, lz);
    }
    instanced(rocks, PG.rock, treeMat, true, null);
    instanced(boulders, PG.boulder, treeMat, false, null);
    // 🌿 雪叢、🪵 倒咗嘅木、樹樁（行得過，唔撞）
    const bushes = [], logs = [], stumps = [];
    for (let i = 0; i < (mobile ? 260 : 520); i++) {
      const lx = r.range(-EDGE, EDGE), lz = r.range(-EDGE, EDGE);
      if (Math.hypot(lx - ST.x, lz - ST.z) < 20 || streamDist(lx, lz) < 3 || pondAt(lx, lz, 1) || trailDist(lx, lz) < 2) continue;
      bushes.push([lx, localGround(lx, lz) - 0.1, lz, 0.7 + r() * 0.8, r() * PI * 2]);
    }
    for (let i = 0; i < (mobile ? 45 : 80); i++) {
      const lx = r.range(-EDGE, EDGE), lz = r.range(-EDGE, EDGE);
      if (Math.hypot(lx - ST.x, lz - ST.z) < 30 || streamDist(lx, lz) < 5 || pondAt(lx, lz, 2) || slopeAt(lx, lz) > 0.4 || nearCamp(lx, lz, 12)) continue;
      if (r() < 0.5) stumps.push([lx, localGround(lx, lz) - 0.1, lz, 0.8 + r() * 0.5, r() * PI]);
      else logs.push([lx, localGround(lx, lz) - 0.15, lz, 0.8 + r() * 0.4, r() * PI]);
    }
    instanced(bushes, PG.bush, treeMat, true, (c, k, lx, lz) => c.setRGB(1, 1, 1).multiplyScalar(0.85 + hash(lx, lz) * 0.25));
    instanced(logs, PG.log, treeMat, false, null);
    instanced(stumps, PG.stump, treeMat, false, null);
    // 🍄 發光蘑菇（密林入面一叢叢）+ 💎 冰晶（石崖 / 湖邊 / 小溪邊）
    const shrooms = [], crystals = [];
    for (let i = 0; i < (mobile ? 70 : 140); i++) {
      const lx = r.range(-EDGE, EDGE), lz = r.range(-EDGE, EDGE);
      if (noise(lx / 60 + 20, lz / 60 + 4) < 0.5 || streamDist(lx, lz) < 3 || pondAt(lx, lz, 1)) continue;
      shrooms.push([lx, localGround(lx, lz) - 0.05, lz, 0.7 + r() * 0.7, r() * PI * 2]);
    }
    for (let i = 0; i < (mobile ? 60 : 120); i++) {
      const lx = r.range(-EDGE, EDGE), lz = r.range(-EDGE, EDGE);
      const p = pondAt(lx, lz, 6);
      if (!p && slopeAt(lx, lz) < 0.45 && streamDist(lx, lz) > 9) continue;
      if (p && Math.hypot(lx - p.lx, lz - p.lz) < p.r + 1.5) continue;
      if (streamDist(lx, lz) < 3.5 || Math.hypot(lx - ST.x, lz - ST.z) < 30) continue;
      crystals.push([lx, localGround(lx, lz) - 0.1, lz, 0.7 + r() * 0.9, r() * PI * 2, 1, (r() - 0.5) * 0.3]);
    }
    instanced(shrooms, PG.shroom, glowMat, false, null);
    instanced(crystals, PG.crystal, glowMat, false, null);
  }

  // ================= 🏚️ 廢墟 + 舊木屋 + 🚂 月台 =================
  const B = createBuilder();
  const at = (lx, lz) => [GX + lx, localGround(lx, lz), GZ + lz];
  const rr = rng(4242);
  for (const u of RUINS) {
    const [wx, wy, wz] = at(u.lx, u.lz);
    const c = Math.cos(u.rot), s = Math.sin(u.rot);
    const P = (ax, az) => [wx + ax * c - az * s, wz + ax * s + az * c];
    if (u.kind === 'toxin' || u.kind === 'krampus') {
      // 🧪 Dr Toxin 營地 / 😈 Krampus 營地（groundsArt.js）+ 牌
      if (u.kind === 'toxin') buildToxinCamp(B, P, wy, u.rot, rr);
      else buildKrampusCamp(B, P, wy, u.rot, rr);
      const sign = plainSign(3.0, 1.2, u.kind === 'toxin' ? ['☣️ DR TOXIN CAMP', 'KEEP OUT! Toxic!'] : ["😈 KRAMPUS' CAMP", 'Naughty list only!'], u.kind === 'toxin'
        ? { bg: '#0f2410', border: '#76ff03', color: '#dfffd0' } : { bg: '#2a0d10', border: '#ff5252', color: '#ffd0d0' });
      const [sx2, sz2] = P(0, -9.6);
      sign.position.set(sx2, wy + 2.0, sz2);
      sign.rotation.y = -u.rot + PI;
      group.add(sign);
      B.box('wood', sx2 - 0.1, sx2 + 0.1, wy - 0.3, wy + 1.5, sz2 - 0.1, sz2 + 0.1, 0x6b4a33);
      continue;
    }
    if (u.kind === 'ruin') {
      // 爛石牆（四邊淨返一截截）+ 石柱 + 警告牌（Krampus／Dr Toxin 挖過）
      for (let k = 0; k < 10; k++) {
        const side = k % 4;
        const t = rr.range(-5, 5);
        const [ax, az] = side === 0 ? [t, -6] : side === 1 ? [t, 6] : side === 2 ? [-6, t] : [6, t];
        const [x, z] = P(ax, az);
        const h = 0.8 + rr() * 2.6;
        B.box('cobble', x - 0.9, x + 0.9, wy - 0.5, wy + h, z - 0.9, z + 0.9, 0xb8b6c6, { col: true });
        B.box('snow', x - 1, x + 1, wy + h, wy + h + 0.25, z - 1, z + 1, 0xffffff);
      }
      for (const [ax, az] of [[-6, -6], [6, 6], [-6, 6]]) {
        const [x, z] = P(ax, az);
        const h = 3 + rr() * 3;
        B.box('cobble', x - 0.7, x + 0.7, wy - 0.5, wy + h, z - 0.7, z + 0.7, 0xa8a6b8, { col: true });
      }
      // 發綠光嘅毒桶（Dr Toxin 留低）
      for (let k = 0; k < 3; k++) {
        const [x, z] = P(rr.range(-3, 3), rr.range(-3, 3));
        B.geo('dark', new THREE.CylinderGeometry(0.45, 0.45, 1.1, 8), x, wy + 0.4, z, 0x3d5a2a, { rz: k === 2 ? PI / 2 : 0 });
        B.geo('glow', new THREE.CylinderGeometry(0.47, 0.47, 0.14, 8), x, wy + (k === 2 ? 0.4 : 0.7), z, [0.6, 2.4, 0.3], { rz: k === 2 ? PI / 2 : 0 });
      }
      const sign = plainSign(2.6, 1.1, ['⚠️ KEEP OUT', '— K. & Dr T.'], { bg: '#2a0d10', border: '#ff5252', color: '#ffd0d0' });
      const [sx, sz] = P(0, -6.8);
      sign.position.set(sx, wy + 1.9, sz);
      sign.rotation.y = -u.rot + PI;
      group.add(sign);
      B.box('wood', sx - 0.1, sx + 0.1, wy - 0.3, wy + 1.4, sz - 0.1, sz + 0.1, 0x6b4a33);
    } else {
      // 舊木屋（Gunner 起俾人住，而家冇人）
      const W = 4.5, D = 3.6, Hh = 3.2;
      const corners = [[-W, -D], [W, -D], [W, D], [-W, D]];
      for (let k = 0; k < 4; k++) {
        const [ax0, az0] = corners[k];
        const [ax1, az1] = corners[(k + 1) % 4];
        for (let y = 0; y < Hh; y += 0.5) {
          const len = Math.hypot(ax1 - ax0, az1 - az0);
          const [mx, mz] = P((ax0 + ax1) / 2, (az0 + az1) / 2);
          const ang = Math.atan2(ax1 - ax0, az1 - az0) - u.rot;
          if (k === 2 && y < 2.2) continue; // 門口
          B.geo('wood', new THREE.CylinderGeometry(0.24, 0.24, len, 6), mx, wy + y + 0.25, mz, 0x8b6244, { rx: PI / 2, ry: ang });
        }
      }
      const [rx, rz] = P(0, 0);
      B.geo('roof', new THREE.ConeGeometry(Math.hypot(W, D) + 1, 2.4, 4), rx, wy + Hh + 1.2, rz, 0xffffff, { ry: PI / 4 - u.rot });
      for (const [ax, az] of corners) {
        const [x, z] = P(ax, az);
        B.solid({ x0: x - 0.6, x1: x + 0.6, y0: wy - 1, y1: wy + Hh, z0: z - 0.6, z1: z + 0.6 });
      }
      B.solid({ x0: Math.min(...corners.map(([a, b]) => P(a, b)[0])), x1: Math.max(...corners.map(([a, b]) => P(a, b)[0])), y0: wy + Hh - 0.2, y1: wy + Hh + 0.6, z0: Math.min(...corners.map(([a, b]) => P(a, b)[1])), z1: Math.max(...corners.map(([a, b]) => P(a, b)[1])) });
      // 窗（冇燈，冇人住）
      const [wx2, wz2] = P(-W - 0.05, 0);
      B.box('dark', wx2 - 0.3, wx2 + 0.3, wy + 1.2, wy + 2.1, wz2 - 0.6, wz2 + 0.6, 0x23262f);
    }
  }
  // 🚂 月台（南邊）+ 路軌（向南伸出森林）
  const [sx, sy, sz] = at(ST.x, ST.z);
  B.box('cobble', sx - 12, sx + 2, sy - 1, sy + 0.5, sz - 4, sz + 4, 0xc8c8d8, { col: true });
  B.box('hazard', sx + 1.5, sx + 2, sy + 0.5, sy + 0.52, sz - 4, sz + 4, 0xffffff);
  for (const dx of [4.2, 5.8]) B.box('dark', sx + dx - 0.07, sx + dx + 0.07, sy, sy + 0.18, sz - 14, GZ + HALF, 0x5d6672);
  for (let z = sz - 13; z < GZ + HALF; z += 1.2) B.box('wood', sx + 3.4, sx + 6.6, sy - 0.05, sy + 0.1, z - 0.2, z + 0.2, 0x5e4330);
  B.box('hazard', sx + 3.2, sx + 6.8, sy, sy + 1.2, sz - 14.4, sz - 14, 0xffffff, { col: true });
  for (const z of [sz - 3, sz + 3]) B.box('dark', sx - 2.2, sx - 1.9, sy + 0.5, sy + 4.4, z - 0.15, z + 0.15, 0x8b1e2e);
  B.box('roof', sx - 6, sx + 1.5, sy + 4.4, sy + 4.7, sz - 4.2, sz + 4.2, 0xffffff);
  B.box('glow', sx - 0.8, sx - 0.6, sy + 4.3, sy + 4.4, sz - 3.8, sz + 3.8, [2.6, 1.55, 0.55]);
  const stSign = plainSign(5.4, 1.2, ['🚂 HOLLY TRAIN', 'Back to the Snowy Village'], { bg: '#3a0d14', border: '#ffd24d', color: '#fff3d0' });
  stSign.position.set(sx - 1.85, sy + 3.3, sz);
  stSign.rotation.y = -PI / 2;
  group.add(stSign);
  const stSign2 = stSign.clone();
  stSign2.position.x = sx - 2.25;
  stSign2.rotation.y = PI / 2;
  group.add(stSign2);
  const welcome = plainSign(6.2, 1.5, ['🌲 BUNKER GROUNDS', '20 hidden bunkers • Use your 📡 detector!'], { bg: '#0e2416', border: '#8dff9f', color: '#e3ffe8' });
  welcome.position.set(sx - 5, sy + 3.0, sz - 9);
  group.add(welcome);
  B.box('wood', sx - 7.6, sx - 7.3, sy - 0.5, sy + 2.4, sz - 9.15, sz - 8.85, 0x6b4a33, { col: true });
  B.box('wood', sx - 2.7, sx - 2.4, sy - 0.5, sy + 2.4, sz - 9.15, sz - 8.85, 0x6b4a33, { col: true });
  // 🏮 月台細節：燈柱（暖光）、長櫈、木箱、雪人、雪路兩邊嘅細燈
  for (const z of [sz - 3.2, sz + 3.2]) {
    B.box('dark', sx - 10.6, sx - 10.4, sy + 0.5, sy + 3.6, z - 0.1, z + 0.1, 0x2a2d35);
    B.box('dark', sx - 10.8, sx - 10.2, sy + 3.6, sy + 3.75, z - 0.3, z + 0.3, 0x2a2d35);
    B.box('glow', sx - 10.75, sx - 10.25, sy + 3.0, sy + 3.55, z - 0.25, z + 0.25, [2.8, 1.8, 0.7]);
  }
  for (const z of [sz - 1.6, sz + 1.6]) {
    B.box('wood', sx - 8.2, sx - 6.2, sy + 0.9, sy + 1.05, z - 0.35, z + 0.35, 0x8b6244);
    B.box('wood', sx - 8.2, sx - 6.2, sy + 1.05, sy + 1.7, z + 0.28, z + 0.38, 0x8b6244);
    for (const x of [sx - 8.0, sx - 6.4]) B.box('dark', x - 0.06, x + 0.06, sy + 0.5, sy + 0.9, z - 0.3, z + 0.3, 0x2a2d35);
  }
  for (const [x, z, s] of [[sx - 11.2, sz - 5.2, 1.0], [sx - 10.0, sz - 5.4, 0.8], [sx - 10.6, sz - 5.3, 0.7]]) {
    const y0 = s === 0.7 ? sy + 0.5 + 1.0 : sy + 0.5;
    B.box('wood', x - s / 2, x + s / 2, y0, y0 + s, z - s / 2, z + s / 2, 0xa0703f, { col: s > 0.75 });
    B.box('snow', x - s / 2, x + s / 2, y0 + s, y0 + s + 0.1, z - s / 2, z + s / 2, 0xffffff);
  }
  {
    // ⛄ 雪人（月台前面）
    const x = sx - 14, z = sz - 7, y = localGround(x - GX, z - GZ);
    B.geo('snow', new THREE.SphereGeometry(1.0, 10, 8), x, y + 0.8, z, 0xffffff);
    B.geo('snow', new THREE.SphereGeometry(0.72, 10, 8), x, y + 2.15, z, 0xffffff);
    B.geo('snow', new THREE.SphereGeometry(0.5, 10, 8), x, y + 3.15, z, 0xffffff);
    B.geo('paint', new THREE.ConeGeometry(0.1, 0.5, 6), x, y + 3.15, z - 0.6, 0xff7a1a, { rx: -PI / 2 });
    for (const dx of [-0.17, 0.17]) B.box('dark', x + dx - 0.06, x + dx + 0.06, y + 3.27, y + 3.39, z - 0.5, z - 0.42, 0x111111);
    B.box('paint', x - 0.55, x + 0.55, y + 2.65, y + 2.85, z - 0.55, z + 0.55, 0xd32f2f);
    B.solid({ x0: x - 1, x1: x + 1, y0: y - 1, y1: y + 3.5, z0: z - 1, z1: z + 1 });
  }
  // 雪路兩邊細燈籠（由月台行入森林）
  {
    const t = TRAILS[0];
    for (let i = 0; i < t.length - 1 && i < 2; i++) {
      const [ax, az] = t[i], [bx, bz] = t[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      for (let d = 12; d < L; d += 16) {
        const u = d / L;
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (const side of [-1, 1]) {
          const lx = ax + (bx - ax) * u + nx * side * 3.6, lz = az + (bz - az) * u + nz * side * 3.6;
          const y = localGround(lx, lz);
          B.box('wood', GX + lx - 0.09, GX + lx + 0.09, y - 0.3, y + 1.4, GZ + lz - 0.09, GZ + lz + 0.09, 0x5e4330);
          B.box('glow', GX + lx - 0.2, GX + lx + 0.2, y + 1.4, y + 1.8, GZ + lz - 0.2, GZ + lz + 0.2, [2.8, 1.7, 0.6]);
        }
      }
    }
  }
  // ⚠️ 警告牌（雪路邊、湖邊）
  {
    const signs = [
      { at: TRAILS[0][2], lines: ['⚠️ DANGER!', 'Hidden bunkers ahead'], c: ['#2a1a06', '#ffb300', '#ffe9b0'] },
      { at: TRAILS[0][4], lines: ['📡 USE YOUR DETECTOR', 'Walk where the % goes UP'], c: ['#0e2416', '#8dff9f', '#e3ffe8'] },
      { at: TRAILS[1][1], lines: ['☣️ TOXIC ZONE', 'Dr Toxin was here'], c: ['#0f2410', '#76ff03', '#dfffd0'] },
      { at: TRAILS[2][1], lines: ["😈 KRAMPUS LAND", 'Turn back, Ranger!'], c: ['#2a0d10', '#ff5252', '#ffd0d0'] },
      { at: TRAILS[3][1], lines: ['🌲 DEEP FOREST', 'Stay on the path'], c: ['#0e2416', '#8dff9f', '#e3ffe8'] },
      ...PONDS.slice(0, 4).map((p) => ({ at: [p.lx + p.r + 3, p.lz], lines: ['❄️ THIN ICE!', 'No skating today'], c: ['#0b2030', '#7fdcff', '#e0f6ff'] })),
    ];
    for (const sg of signs) {
      const [lx, lz] = sg.at;
      const ox = lx + 3.2, oz = lz;
      const y = localGround(ox, oz);
      const m = plainSign(2.6, 1.0, sg.lines, { bg: sg.c[0], border: sg.c[1], color: sg.c[2] });
      m.position.set(GX + ox, y + 1.9, GZ + oz);
      m.rotation.y = Math.atan2(ST.x - ox, ST.z - oz) * 0.5;
      m.rotation.z = (hash(lx, lz) - 0.5) * 0.12; // 歪少少
      group.add(m);
      for (const s of [-1, 1]) B.box('wood', GX + ox + s * 1.1 - 0.08, GX + ox + s * 1.1 + 0.08, y - 0.3, y + 2.3, GZ + oz - 0.08, GZ + oz + 0.08, 0x5e4330);
    }
  }
  B.build(group);
  for (const b of B.boxes) boxes.push(b);
  // 停喺月台嘅火車（車頭向 -z = 入森林）
  const train = buildHollyTrain('HOLLY EXPRESS');
  train.position.set(sx + 5, sy + 0.05, sz - 12);
  train.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  group.add(train);
  boxes.push({ x0: sx + 3.6, x1: sx + 6.4, y0: sy - 1, y1: sy + 4, z0: sz - 12, z1: sz - 12 + (train.userData.length || 18) });
  // 邊界：再出就係高山（隱形牆）
  const near = boxGrid(boxes, 16);

  // ================= 💥 Bunker 樣（20 個，重用）=================
  const hatchProto = (() => {
    const g = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x6a7380, roughness: 0.45, metalness: 0.6 });
    const dirt = new THREE.MeshStandardMaterial({ color: 0x6d4c35, roughness: 1, flatShading: true });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.6, 6, 14), dirt);
    ring.rotation.x = -PI / 2;
    ring.position.y = 0.1;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.35, 16), new THREE.MeshBasicMaterial({ color: 0x050307 }));
    hole.rotation.x = -PI / 2;
    hole.position.y = 0.32;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.16, 6, 18), M.hazard);
    rim.rotation.x = -PI / 2;
    rim.position.y = 0.36;
    const lid = new THREE.Group();
    lid.position.set(0, 0.4, -1.4);
    const lidDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.18, 16), steel);
    lidDisc.position.set(0, 0, 1.35);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 5, 12), new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.5, metalness: 0.4 }));
    wheel.rotation.x = -PI / 2;
    wheel.position.set(0, 0.14, 1.35);
    lid.add(lidDisc, wheel);
    lid.rotation.x = -1.9; // 打開咗
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.3, 0.2), toneMapped: false }));
    lamp.position.set(1.6, 0.75, 0);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.12), steel);
    post.position.set(1.6, 0.35, 0);
    // 梯頂
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), steel);
    ladder.position.set(0, 0.45, 1.2);
    g.add(ring, hole, rim, lid, lamp, post, ladder);
    g.userData.lamp = lamp;
    g.userData.lid = lid;
    return g;
  })();
  const craterProto = (() => {
    const g = new THREE.Group();
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(4.2, 20), new THREE.MeshBasicMaterial({ color: 0x1a1210, transparent: true, opacity: 0.85, depthWrite: false }));
    scorch.rotation.x = -PI / 2;
    scorch.position.y = 0.12;
    const pit = new THREE.Mesh(new THREE.CircleGeometry(2.2, 16), new THREE.MeshBasicMaterial({ color: 0x050304 }));
    pit.rotation.x = -PI / 2;
    pit.position.y = 0.16;
    const rubble = [];
    const rb = rng(55);
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * PI * 2 + rb() * 0.3;
      const r = 2.6 + rb() * 1.2;
      const b = new THREE.BoxGeometry(0.4 + rb() * 0.6, 0.3 + rb() * 0.5, 0.4 + rb() * 0.6).toNonIndexed();
      b.rotateY(rb() * PI);
      b.translate(Math.cos(a) * r, 0.2, Math.sin(a) * r);
      rubble.push(b);
    }
    const rub = new THREE.Mesh(mergeGeometries(rubble), new THREE.MeshStandardMaterial({ color: 0x3b3438, roughness: 1, flatShading: true }));
    const ember = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.12, 4, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.7, 0.15), toneMapped: false }));
    ember.rotation.x = -PI / 2;
    ember.position.y = 0.18;
    g.add(scorch, pit, rub, ember);
    g.userData.ember = ember;
    return g;
  })();
  const bunkers = [];
  for (let i = 0; i < HUNT_BUNKERS; i++) {
    const h = hatchProto.clone();
    h.userData.lamp = h.children[4];
    h.userData.lid = h.children[3];
    h.visible = false;
    const c = craterProto.clone();
    c.userData.ember = c.children[3];
    c.visible = false;
    group.add(h, c);
    bunkers.push({ hatch: h, crater: c, lx: 0, lz: 0, y: 0, mode: 'hidden' });
  }
  // 100% 嘅發光鏟 + 光柱 + 地上圈
  const marker = new THREE.Group();
  {
    const gold = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 0.6), toneMapped: false });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 }));
    handle.position.y = 1.0;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.1), gold);
    grip.position.y = 1.72;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.06), gold);
    blade.position.y = 0.15;
    const sh = new THREE.Group();
    sh.add(handle, grip, blade);
    sh.rotation.z = 0.18;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 30, 12, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 0.4), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    beam.position.y = 15;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.75, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 0.4), transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false }));
    ring.rotation.x = -PI / 2;
    ring.position.y = 0.12;
    marker.add(sh, beam, ring);
    marker.userData = { sh, beam, ring };
    marker.visible = false;
    group.add(marker);
  }
  // 挖緊：雪 + 泥堆
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 6, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: 0x7a5a42, roughness: 1, flatShading: true }));
  mound.visible = false;
  group.add(mound);
  // 💥 爆炸（火球 + 衝擊波 + 煙）
  const boom = new THREE.Group();
  const fireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.5, 0.08), transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
  const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 1.8), transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
  const waveMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.8), transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const smokeMat = new THREE.MeshStandardMaterial({ color: 0x6a6070, roughness: 1, transparent: true, opacity: 0.85, depthWrite: false, flatShading: true });
  const fire = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), fireMat);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), coreMat);
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), waveMat);
  wave.rotation.x = -PI / 2;
  const smokes = Array.from({ length: 7 }, (_, k) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), smokeMat);
    m.userData = { a: (k / 7) * PI * 2, r: 1 + (k % 3), up: 5 + k * 1.4 };
    return m;
  });
  const lidFly = hatchProto.children[3].clone(); // 個蓋飛上天！
  boom.add(fire, core, wave, lidFly, ...smokes);
  boom.visible = false;
  group.add(boom);
  let boomT = -1;

  function setBunkers(list) {
    list.forEach((p, i) => {
      const b = bunkers[i];
      if (!b) return;
      b.lx = p.lx;
      b.lz = p.lz;
      b.y = localGround(p.lx, p.lz);
      b.hatch.position.set(GX + p.lx, b.y, GZ + p.lz);
      b.hatch.rotation.y = (i * 1.7) % (PI * 2);
      b.crater.position.copy(b.hatch.position);
      b.hatch.visible = b.crater.visible = false;
      b.mode = 'hidden';
    });
  }
  function hatch(i, mode) {
    const b = bunkers[i];
    if (!b) return;
    b.mode = mode;
    b.hatch.visible = mode === 'open';
    b.crater.visible = mode === 'crater';
  }

  // ---------- 每格 ----------
  const camL = new THREE.Vector2();
  let fogFar = 220;
  const G = {
    group, groundAt, localGround, slopeAt, near, boxes, bunkers, train,
    station: { x: sx - 4, y: sy + 0.5, z: sz },
    trainBoard: { x: sx + 1, z: sz },
    origin: { x: GX, z: GZ },
    set fogFar(v) { fogFar = v; },
    canBunker(lx, lz) {
      if (Math.max(Math.abs(lx), Math.abs(lz)) > EDGE - 12) return false;
      if (Math.hypot(lx - ST.x, lz - ST.z) < 45) return false;
      if (streamDist(lx, lz) < 8) return false;
      if (slopeAt(lx, lz) > 0.55) return false;
      if (RUINS.some((u) => Math.hypot(lx - u.lx, lz - u.lz) < 14)) return false;
      if (pondAt(lx, lz, 5)) return false;
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          const list = treeSpots.get(`${Math.floor(lx / 10) + a},${Math.floor(lz / 10) + b}`);
          if (list && list.some(([x, z]) => Math.hypot(x - lx, z - lz) < 4.5)) return false;
        }
      }
      return true;
    },
    setBunkers, hatch,
    marker(i, k = 1, time = 0, me = null) {
      const b = bunkers[i];
      marker.visible = !!b && k > 0;
      if (!marker.visible) return;
      marker.position.set(GX + b.lx, b.y, GZ + b.lz);
      const u = marker.userData;
      u.sh.position.y = 0.3 + Math.sin(time * 3) * 0.15;
      u.sh.rotation.y = time * 1.5;
      const near = me ? Math.hypot(me.x - marker.position.x, me.z - marker.position.z) : 99;
      u.beam.material.opacity = (0.16 + 0.08 * Math.sin(time * 5)) * Math.min(1, Math.max(0.15, (near - 2) / 6)); // 企喺光柱入面就淡啲
      u.ring.scale.setScalar(1 + 0.12 * Math.sin(time * 4));
    },
    mound(i, k, px, pz) {
      const b = bunkers[i];
      mound.visible = !!b && k > 0;
      if (!mound.visible) return;
      // 泥堆擺喺洞嘅另一邊（唔好遮住你）
      const wx = GX + b.lx, wz = GZ + b.lz;
      let a = px != null ? Math.atan2(wx - px, wz - pz) : 0;
      mound.position.set(wx + Math.sin(a) * 2.6, b.y - 0.2, wz + Math.cos(a) * 2.6);
      mound.scale.set(0.3 + k * 0.9, 0.2 + k * 0.8, 0.3 + k * 0.9);
    },
    blast(i) {
      const b = bunkers[i];
      if (!b) return;
      boom.position.set(GX + b.lx, b.y, GZ + b.lz);
      boom.visible = true;
      boomT = 0;
    },
    get blasting() { return boomT >= 0; },
    boom, // 測試用
    update(dt, time, cam) {
      // 遠過霧嘅塊收埋
      camL.set(cam.x, cam.z);
      for (const c of chunks) {
        const d = Math.hypot(c.cx - cam.x, c.cz - cam.z);
        const vis = d < fogFar + 95;
        for (const o of c.objs) o.visible = vis;
      }
      for (const b of bunkers) {
        if (b.hatch.visible) b.hatch.userData.lamp.visible = Math.sin(time * 6) > 0;
        if (b.crater.visible) b.crater.userData.ember.material.color.setRGB(2.0 + Math.sin(time * 3) * 0.5, 0.6, 0.12);
      }
      if (boomT >= 0) {
        boomT += dt;
        const t = boomT;
        const k = Math.min(1, t / 0.5);
        fire.scale.setScalar(1 + 5.5 * (1 - (1 - k) ** 3));
        fire.position.y = 2 + t * 4;
        fireMat.opacity = Math.max(0, 1 - Math.max(0, t - 0.4) / 1.1);
        core.scale.setScalar(Math.max(0.01, 3.6 * (1 - t / 0.6)));
        core.position.y = 2;
        coreMat.opacity = Math.max(0, 1 - t / 0.6);
        wave.scale.setScalar(1 + t * 42);
        wave.position.y = 0.6;
        waveMat.opacity = Math.max(0, 1 - t / 0.9);
        lidFly.position.set(Math.sin(t) * 2, 1 + t * 22 - t * t * 9, 0);
        lidFly.rotation.set(t * 9, t * 3, t * 5);
        lidFly.visible = lidFly.position.y > -2;
        for (const s of smokes) {
          const u = s.userData;
          const ks = Math.min(1, t / 1.2);
          s.position.set(Math.cos(u.a) * u.r * (1 + ks), 2 + u.up * ks + t * 1.5, Math.sin(u.a) * u.r * (1 + ks));
          s.scale.setScalar(1.2 + ks * 2.6);
        }
        smokeMat.opacity = 0.85 * Math.max(0, 1 - Math.max(0, t - 1.4) / 1.8);
        if (t > 3.3) {
          boom.visible = false;
          boomT = -1;
        }
      }
    },
  };
  return G;
}
