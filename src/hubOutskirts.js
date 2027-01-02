// 🏞️ Hub 牆外風景（Issue #41，2026-12-20 小朋友：「make the outside of the gate look better as you can see the thing is whole open theres nothing to cover it」）
// 以前 Hub 圍牆外面（除咗南門外面嘅前院森林）係一片空，由閘口、牆頂、高處望出去見到天空色嘅「虛空」。
// 而家成個 Hub 外面一圈：
//   ⛰️ 起伏山丘（離牆越遠越高，頂係石色；12 月鋪雪）+ 🌲 森林帶（橡樹、松樹、前院巨型樹）
//   🏔️ 最遠一圈雪頂大山（霧入面嘅剪影）
//   🛤️ 南門外面條路兩邊加燈柱 + 路牌；前院森林（舊 hubPark.js 嘅樹）都焊埋落去
// 唔擋路：生態區通道 + 邊界山、南門前院 + 實驗室、12 月 Christmas Square、西閘外面 Celestial（開咗就收埋西邊）
// 全部唔投影（好大嘅嘢投影好貴）；全部焊做一舊 = 成個牆外 1 個 draw call（Celestial 開咗換一舊冇西邊嘅；最低畫質換一舊遠處少一半樹嘅）
//
// 用法（world.js）：const outskirts = buildHubOutskirts(scene); 每格 outskirts.update(celestialOpen)
//                     setOutskirtsQuality(level)（main.js applyQuality：最低畫質樹少一半）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HUB, XMAS_SQUARE } from './hubShape.js';
import { WINTER_EVENT_ON } from './data/winter.js';
import { HUB_EXPANSION_ON, XMAS_HALL_ON, RING } from './data/hubExpansion.js'; // 🎄 Issue #41
import { BIOME_HALF_W, ART_STARFALL_RECT as STARFALL_RECT } from './data/biomeList.js'; // 🌠 Issue #41：舊 Starfall 位（Hub 西南）；Starfall 而家喺雪原後面，呢度照舊唔放嘢
import { GYM_PORTAL } from './labShape.js';
import { createKit, look, PAT, hash01, kitMaterial, fillKitAttributes } from './hubKit.js';
import { L } from './hubWalls.js';

const PI = Math.PI;
const R0 = HUB.r + 0.3; // 地面由牆腳開始（石腳下面，唔會有縫）
const R1 = 168; // 山丘去到幾遠
const WEST_X = -38; // 西邊（x < 呢個）= Celestial 嗰邊：開咗 Godfall／Starfall 就收埋

// ---- 唔起山、唔種樹嘅平地（入面有其他嘢）----
const FLAT = [
  { minX: -BIOME_HALF_W - 20, maxX: BIOME_HALF_W + 20, minZ: -1000, maxZ: 3 }, // 生態區通道 + 邊界山
  { minX: -84, maxX: 84, minZ: HUB.cz + HUB.r - 4, maxZ: 205 }, // 南門前院、實驗室、前院森林
];
if (XMAS_HALL_ON) FLAT.push({ minX: XMAS_SQUARE.minX - 4, maxX: XMAS_SQUARE.maxX + 8, minZ: XMAS_SQUARE.minZ - 6, maxZ: XMAS_SQUARE.maxZ + 6 }); // 🎄 Christmas Square／Hall
const distRect = (r, x, z) => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const flatK = (x, z) => {
  let k = 1;
  if (HUB_EXPANSION_ON) { // 🎄 Issue #41：大木板地下面（同外面 14 米）要平
    const d = Math.hypot(x - RING.cx, z - RING.cz);
    k = Math.min(k, THREE.MathUtils.smoothstep(d - RING.r1, 0, 14));
  }
  for (const r of FLAT) k = Math.min(k, THREE.MathUtils.smoothstep(distRect(r, x, z), 2, 26));
  return k;
};
const noise = (x, z) => Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.05 - 0.7) * 0.5 + Math.sin(x * 0.11 + z * 0.07) * 0.3 + Math.sin(z * 0.13 - x * 0.05 + 2.1) * 0.2;
// 山丘高度（牆邊 0，越遠越高）
export function outskirtsHeight(x, z) {
  const d = Math.hypot(x - HUB.cx, z - HUB.cz);
  const ring = THREE.MathUtils.smoothstep(d, R0 + 6, R0 + 70);
  return ring * flatK(x, z) * (6 + 16 * (0.5 + 0.5 * noise(x, z)) + (d - R0) * 0.06) - 0.08;
}

// ---- 地面：極座標網（96 × 30），頂點色：草 → 深綠 → 石 ----
function groundGeometry(west) {
  const A = 120;
  const N = 34;
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  const grassA = new THREE.Color(0x6fae45);
  const grassB = new THREE.Color(0x3f7f35);
  const rock = new THREE.Color(0x8b8577);
  const vert = (i, j) => {
    const a = (i / A) * PI * 2;
    const r = R0 + (R1 - R0) * (j / N) ** 1.25;
    const x = HUB.cx + Math.cos(a) * r;
    const z = HUB.cz + Math.sin(a) * r;
    const h = outskirtsHeight(x, z);
    const n = hash01(i * 3.1, j * 1.7);
    c.copy(grassA).lerp(grassB, THREE.MathUtils.clamp(h / 14 + n * 0.25, 0, 1));
    c.lerp(rock, THREE.MathUtils.smoothstep(h, 15, 24) * 0.85);
    return [x, h, z, c.r, c.g, c.b];
  };
  for (let i = 0; i < A; i++) for (let j = 0; j < N; j++) {
    const ma = ((i + 0.5) / A) * PI * 2;
    const mx = HUB.cx + Math.cos(ma) * (R0 + 40);
    if ((mx < WEST_X) !== west) continue;
    const q = [vert(i, j), vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1)];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(q[k][0], q[k][1], q[k][2]);
      col.push(q[k][3], q[k][4], q[k][5]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return fillKitAttributes(g);
}

// ---- 樹款（每款一個 geometry，複製去每個位再焊埋）----
function treeGeometries(snow) {
  const mk = (fn) => {
    const k = createKit({ snow });
    fn(k);
    return k.geometry();
  };
  const bark = look(0x6b4a2f, { r: 0.9, p: PAT.wood, s: 0.5 });
  const leaf = [0x2e7a3a, 0x43a047, 0x7bc96f].map((c) => look(c, { r: 0.95, p: PAT.leaf, s: 0.8 }));
  const pine = [0x1f5e34, 0x2b7a43].map((c) => look(c, { r: 0.95, p: PAT.leaf, s: 0.7 }));
  return {
    oak: mk((k) => {
      k.box(0.7, 4.2, 0.7, 0, 2.1, 0, 0, bark);
      k.box(3.8, 1.9, 3.8, 0, 5.0, 0, 0, leaf[0]);
      k.box(2.9, 1.5, 2.9, 0.4, 6.4, 0.2, 0.35, leaf[1]);
      k.box(1.8, 1.1, 1.8, -0.3, 7.5, -0.2, 0.7, leaf[2]);
    }),
    pine: mk((k) => {
      k.box(0.55, 2.4, 0.55, 0, 1.2, 0, 0, bark);
      [[3.4, 1.4, 2.2], [2.6, 1.3, 3.4], [1.8, 1.2, 4.5], [0.9, 1.0, 5.4]].forEach(([w, h, y], i) => k.box(w, h, w, 0, y, 0, i * 0.45, pine[i % 2]));
    }),
    giant: mk((k) => {
      k.box(2.2, 22, 2.2, 0, 11, 0, 0, look(0x4e342e, { r: 0.9, p: PAT.wood, s: 1 }));
      k.box(11, 6, 11, 0, 23, 0, 0, leaf[0]);
      k.box(8, 4, 8, 1.5, 27.5, -1, 0, leaf[1]);
      k.box(5, 3, 5, -1.5, 30, 1.2, 0, leaf[2]);
    }),
  };
}

// 前院森林（以前喺 hubPark.js buildGate，用 tree()/giantTree()；位置一樣）
function yardTrees(add) {
  const x = 0;
  const z = HUB.cz + HUB.r;
  const gymClear = (tx, tz) => Math.hypot(tx - GYM_PORTAL.x, tz - GYM_PORTAL.z) < 5;
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const tx = x + side * (34 + ((i * 7) % 16));
    if (side < 0 && tx < STARFALL_RECT.maxX + 3) continue;
    const tz = z + 4 + i * 4.4;
    if (!gymClear(tx, tz)) add(i % 3 === 0 ? 'pine' : 'oak', tx, tz, 0, 0.9 + (i % 3) * 0.15);
  }
  let seed = 21;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const tx = x + side * (36 + rnd() * 34);
    const tz = z + 4 + rnd() * 124;
    const ts = 0.8 + rnd() * 0.6;
    const tk = rnd() < 0.5 ? 'pine' : 'oak';
    if (tx < STARFALL_RECT.maxX + 3 && tz < STARFALL_RECT.maxZ + 6) continue;
    if (!gymClear(tx, tz)) add(tk, tx, tz, 0, ts);
  }
  for (let tz = z + 2; tz <= z + 128; tz += 9) for (const side of [-1, 1]) {
    const gs = 1 + rnd() * 0.4;
    if (side < 0 && x - 72 < STARFALL_RECT.maxX + 3 && tz < STARFALL_RECT.maxZ + 6) continue;
    add('giant', x + side * 72, tz + (side > 0 ? 4 : 0), 0, gs);
  }
  for (let tx = x - 63; tx <= x + 63; tx += 9) {
    if (Math.abs(tx - x) <= 6) continue;
    const gs = 1 + rnd() * 0.4;
    if (!(tx < STARFALL_RECT.maxX + 3 && z + 128 < STARFALL_RECT.maxZ + 6)) add('giant', tx, z + 128, 0, gs);
  }
}

let quality = 3;
let refreshLand = () => {};
export function setOutskirtsQuality(level) {
  quality = level;
  refreshLand(); // 最低畫質：遠嗰半森林唔要（近嘅排先）
}

export function buildHubOutskirts(scene) {
  const snow = WINTER_EVENT_ON;
  const root = new THREE.Group();
  root.name = 'hubOutskirts';
  scene.add(root);
  const material = kitMaterial({ snow });

  // 2) 森林（樹款 geometry；位置）
  const geos = treeGeometries(snow);
  const lists = { oak: [], pine: [], giant: [] };
  const add = (kind, x, z, y = null, s = 1) => {
    if (HUB_EXPANSION_ON && kind !== 'giant' && Math.hypot(x - RING.cx, z - RING.cz) < 110) return; // 🎄 Issue #41（12-21）：小朋友話啲樹遮晒 → 大木板地附近唔種（樹搬咗上塊地嘅花槽）
    lists[kind].push([x, y ?? Math.max(0, outskirtsHeight(x, z)) - 0.15, z, s, hash01(x, z) * PI * 2, x < WEST_X]);
  };
  yardTrees(add);
  // 山丘上嘅樹：一圈圈，越遠越疏；平地（通道、前院、Christmas Square）唔種
  let n = 0;
  for (let k = 0; k < 2400 && n < 640; k++) {
    const a = hash01(k, 1) * PI * 2;
    const r = R0 + 8 + (R1 - R0 - 14) * Math.sqrt(hash01(k, 2));
    const x = HUB.cx + Math.cos(a) * r;
    const z = HUB.cz + Math.sin(a) * r;
    if (flatK(x, z) < 0.7) continue;
    const band = 0.5 + 0.5 * Math.sin(a * 5 + r * 0.05); // 一條條森林帶
    if (hash01(k, 3) > 0.25 + band * 0.75) continue;
    const roll = hash01(k, 4);
    add(roll < 0.45 ? 'pine' : 'oak', x, z, null, 0.85 + hash01(k, 5) * 0.6);
    n++;
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  // 山丘上嘅樹：近 Hub 嘅排先（最低畫質淨係要前面一半）
  const hillTrees = [...lists.oak.map((t) => ['oak', t]), ...lists.pine.map((t) => ['pine', t])];
  hillTrees.sort((p, o) => Math.hypot(p[1][0] - HUB.cx, p[1][2] - HUB.cz) - Math.hypot(o[1][0] - HUB.cx, o[1][2] - HUB.cz));

  // 3) 最遠一圈大山（雪頂）+ 南門外面條路嘅燈柱、路牌
  const kit = createKit({ snow });
  const rockA = look(0x7d7a70, { r: 0.95, p: PAT.stone, s: 6 });
  const rockB = look(0x6a675f, { r: 0.95, p: PAT.stone, s: 6 });
  const cap = look(0xf4f8ff, { r: 0.8 });
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * PI * 2 + hash01(i, 8) * 0.15;
    const r = 182 + hash01(i, 9) * 26;
    const x = HUB.cx + Math.cos(a) * r;
    const z = HUB.cz + Math.sin(a) * r;
    if (Math.abs(x) < 70 && z < 0) continue; // 生態區通道正前面唔起（望落去係生態區）
    if (Math.abs(x) < 100 && z > 150) continue; // 南面：實驗室後面、Boss Arena（z 268 起）嗰邊唔起
    const h = 48 + hash01(i, 10) * 40;
    const rad = 30 + hash01(i, 11) * 16;
    const ry = hash01(i, 12) * PI;
    kit.cone(rad, h, 7, x, h / 2 - 2, z, i % 2 ? rockA : rockB, ry);
    kit.cone(rad * 0.36, h * 0.36, 7, x, h - (h * 0.36) / 2 - 1.2, z, cap, ry);
    const r2 = rad * 0.7;
    const h2 = h * 0.62;
    kit.cone(r2, h2, 6, x + Math.cos(a + PI / 2) * rad * 0.8, h2 / 2 - 2, z + Math.sin(a + PI / 2) * rad * 0.8, i % 2 ? rockB : rockA, ry + 0.5);
    kit.cone(r2 * 0.34, h2 * 0.34, 6, x + Math.cos(a + PI / 2) * rad * 0.8, h2 - (h2 * 0.34) / 2 - 1.2, z + Math.sin(a + PI / 2) * rad * 0.8, cap, ry + 0.5);
  }
  // 南門外面：條路（去實驗室門口）+ 大草地（以前喺 hubPark.js buildGate，位置一樣）+ 燈柱 + 路牌
  const gz = HUB.cz + HUB.r;
  kit.box(6, 0.05, 38, 0, 0.02, gz + 19, 0, look(0x616161, { r: 0.6 }));
  {
    const gx0 = Math.max(-75, STARFALL_RECT.maxX + 2); // 🌠 西邊係 Starfall → 草地由佢東邊開始
    kit.box(75 - gx0, 0.5, 130, (gx0 + 75) / 2, -0.27, gz + 65, 0, look(0x689f38, { r: 0.6 }));
  }
  const lampAt = (x, z) => {
    kit.box(0.6, 0.36, 0.6, x, 0.18, z, 0, L.footStone, 0, 0, 'road');
    kit.cyl(0.08, 0.11, 2.9, 6, x, 2.1, z, L.iron, 0, 0, 0, 'road');
    kit.box(0.5, 0.07, 0.5, x, 3.56, z, 0, L.iron, 0, 0, 'road');
    kit.box(0.34, 0.5, 0.34, x, 3.85, z, 0, L.lantern, 0, 0, 'road');
    kit.cone(0.38, 0.3, 4, x, 4.26, z, L.iron, PI / 4, 0, 0, 'road');
  };
  for (let z = gz + 4; z < gz + 37; z += 8) for (const s of [-1, 1]) lampAt(s * 3.7, z);
  {
    const x = -4.6;
    const z = gz + 6.2;
    kit.box(0.2, 2.6, 0.2, x, 1.3, z, 0, L.timber, 0, 0, 'road');
    kit.box(1.9, 0.42, 0.08, x + 0.85, 2.25, z, -0.12, look(0xe8d3a8, { r: 0.8, p: PAT.wood, s: 0.5 }), 0, 0, 'road');
    kit.box(1.7, 0.42, 0.08, x + 0.75, 1.7, z, 0.2, look(0xe8d3a8, { r: 0.8, p: PAT.wood, s: 0.5 }), 0, 0, 'road');
    kit.cone(0.2, 0.25, 4, x + 1.95, 2.25, z, L.timber, PI / 4, 0, 0, 'road');
  }
  // 1) 全部焊做一舊（一個 draw call）：地面 + 山丘 + 森林 + 大山 + 南路燈柱 + 前院巨型樹
  //    （試過樹用 InstancedMesh：每款樹一個 draw call，仲要另外一舊西邊地面 → 焊埋更少；樣一樣）
  //    兩個情況要換一舊：Celestial 開咗（西邊唔要）、最低畫質（遠嗰半森林唔要）→ 用嗰陣先焊，焊完記住
  const fixedParts = kit.geometry();
  const treeGeo = (kind, [x, y, z, s, ry]) => geos[kind].clone().applyMatrix4(m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), sc.set(s, s, s)));
  const cache = new Map();
  const landGeometry = (withWest, lite) => {
    const key = `${withWest}|${lite}`;
    if (cache.has(key)) return cache.get(key);
    const parts = [groundGeometry(false), fixedParts];
    if (withWest) parts.push(groundGeometry(true));
    for (const t of lists.giant) parts.push(treeGeo('giant', t));
    const keep = lite ? Math.ceil(hillTrees.length * 0.5) : hillTrees.length;
    hillTrees.slice(0, keep).forEach(([kind, t]) => {
      if (withWest || !t[5]) parts.push(treeGeo(kind, t));
    });
    const g = mergeGeometries(parts.filter((p) => p.attributes.position.count));
    g.computeBoundingSphere();
    cache.set(key, g);
    return g;
  };
  const land = new THREE.Mesh(landGeometry(true, false), material);
  land.name = 'outskirtsLand';
  land.receiveShadow = true;
  land.castShadow = false;
  land.userData.noSnow = true;
  land.matrixAutoUpdate = false;
  root.add(land);
  let wantWest = true;
  refreshLand = () => {
    const g = landGeometry(wantWest, quality === 0);
    if (land.geometry !== g) land.geometry = g;
  };

  setOutskirtsQuality(quality);
  return {
    update(celestialOpen) {
      if (wantWest === !celestialOpen) return;
      wantWest = !celestialOpen;
      refreshLand();
    },
  };
}
