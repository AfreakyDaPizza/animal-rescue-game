// ⚔️ Biome 9 Godfall（Issue #38，2026-12-11）：一個神跌落凡間嘅地方
// 小朋友：「make them look PEAK」→ 白金雲石廢墟、天上一個個斷咗嘅神聖光環、一把插喺發光大坑入面嘅巨型聖劍、
// 金色符文、由天射落嚟嘅光柱、金葉樹、飄浮小島。成個地方好光、好神聖。
// 唔郁嘅嘢全部焊埋（celestialKit.js makeChunks）；郁嘅（光環、小島、光柱、光粒）各自一兩件
// ⚠️ TITAN_PEAKS_SITE（biomeList.js）圓場半徑 r 入面唔放嘢：titan agent 嘅 Titan Peaks 活動用
import * as THREE from 'three';
import { ART_GODFALL_RECT as GODFALL_RECT, ART_GODFALL_GATE as GODFALL_GATE, ART_X as CELESTIAL_X, ART_TITAN_SITE as TITAN_PEAKS_SITE, GOD_FRAME, artToWorld } from './data/biomeList.js'; // 🎨 舊位置（美術座標）起，celestialWorld.js 成組搬去 Starfall 後面（Issue #41 2027-01-02）
import { mat, glow, additive, makeChunks, put, rng, marbleTexture, tileTexture, meadowTexture, runeTexture, beamTexture, motes, brokenHalo } from './celestialKit.js';
import { bakeStatic, addCollider as addWorldCollider } from './world.js';
const addCollider = (x, z, r) => addWorldCollider(...artToWorld(GOD_FRAME, x, z), r); // 美術座標 → 世界座標

const R = GODFALL_RECT;
const CX = CELESTIAL_X;
export const GOD_SWORD = { x: -128, z: -112, r: 14 }; // 聖劍大坑
export const GOD_DAIS = { x: CX, z: R.minZ + 18 }; // Boss 守喺度（bosses.js）
const PI = Math.PI;

export function buildGodfall(scene) {
  const C = makeChunks(scene, 60);
  const r = rng(2024);
  const updates = [];
  // ---- 物料 ----
  const marble = mat(0xffffff, { map: marbleTexture([1, 1]), roughness: 0.45 });
  const cream = mat(0xf3e9d2, { roughness: 0.7 });
  const creamDark = mat(0xd9ccb0, { roughness: 0.8 });
  const gold = mat(0xffc94a, { metalness: 0.75, roughness: 0.28, emissive: 0x7a4a00, emissiveIntensity: 0.25 });
  const goldGlow = glow(0xffd166, 1.6);
  const whiteGlow = glow(0xfff6dc, 1.8);
  const leafA = mat(0xffd54f, { emissive: 0xffa000, emissiveIntensity: 0.28, flatShading: true, roughness: 0.6 });
  const leafB = mat(0xfff0a6, { emissive: 0xffc107, emissiveIntensity: 0.22, flatShading: true, roughness: 0.6 });
  const leafC = mat(0xffb74d, { emissive: 0xff8f00, emissiveIntensity: 0.25, flatShading: true, roughness: 0.6 });
  const bark = mat(0xf5efe2, { roughness: 0.8 });
  const barkDark = mat(0xb9a98a, { roughness: 0.9 });
  const rock = mat(0xe8dcc0, { flatShading: true, roughness: 0.85 });
  const rockGold = mat(0xd8b26a, { flatShading: true, roughness: 0.6, metalness: 0.3 });
  const grass = mat(0xc4cd72, { flatShading: true, roughness: 0.9 });
  const steel = mat(0xf2f6ff, { metalness: 0.85, roughness: 0.18, emissive: 0x9fb8ff, emissiveIntensity: 0.12 });
  COL = { marble: mat(0xffffff, { map: marbleTexture([1, 2]), roughness: 0.45 }), gold };

  // ---- 地面 ----
  const W = R.maxX - R.minX + 60;
  const D = R.maxZ - R.minZ + 52; // 🌠 Issue #41：閘口外淨係 2 米（南面係峽谷，地板喺 celestialWorld.js）
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 1, D), new THREE.MeshStandardMaterial({ map: meadowTexture([W / 9, D / 9]), roughness: 0.95 }));
  floor.position.set((R.minX + R.maxX) / 2, -0.5, R.maxZ + 2 - D / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  // 中間雲石大道（金邊）
  const roadLen = 150;
  const road = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, roadLen), mat(0xffffff, { map: tileTexture([2, roadLen / 5]), roughness: 0.4 }));
  road.position.set(CX, 0.02, -2 - roadLen / 2);
  road.receiveShadow = true;
  scene.add(road);
  for (const s of [-1, 1]) put(C, new THREE.BoxGeometry(0.5, 0.14, roadLen), goldGlow, CX + s * 5.2, 0.05, -2 - roadLen / 2, 0, 0, 0, false);

  // ---- 🏔️ Titan Peaks 圓場（中間唔放嘢）----
  const T = TITAN_PEAKS_SITE;
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(T.r + 2, T.r + 2, 0.12, 64), mat(0xffffff, { map: tileTexture([6, 6]), roughness: 0.4 }));
  plaza.position.set(T.x, 0.06, T.z);
  plaza.receiveShadow = true;
  scene.add(plaza);
  for (const rr of [T.r + 1.4, T.r * 0.62]) {
    const ring = put(C, new THREE.TorusGeometry(rr, 0.22, 6, 72), goldGlow, T.x, 0.13, T.z, -PI / 2, 0, 0, false);
    ring.scale.z = 0.4;
  }
  // 圓場外圈 10 條柱（有啲斷咗）
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2 + 0.13;
    const x = T.x + Math.cos(a) * (T.r + 5);
    const z = T.z + Math.sin(a) * (T.r + 5);
    if (Math.abs(x - CX) < 7) continue; // 大道經過
    column(C, x, z, i % 3 === 1 ? 3 + r() * 3 : 11, i % 3 === 1);
  }

  // ---- 大道兩邊嘅柱廊（有啲斷咗、有啲有橫樑）----
  for (let z = -10; z > -150; z -= 10) {
    if (Math.abs(z - T.z) < T.r + 8) continue;
    const broken = [r() < 0.3, r() < 0.3];
    [-1, 1].forEach((s, k) => column(C, CX + s * 9, z, broken[k] ? 2.5 + r() * 5 : 10, broken[k]));
    if (!broken[0] && !broken[1] && r() < 0.6) {
      put(C, new THREE.BoxGeometry(21, 1.1, 1.6), marble, CX, 10.9, z);
      put(C, new THREE.BoxGeometry(21.4, 0.25, 1.8), gold, CX, 11.55, z, 0, 0, 0, false);
    }
    if (broken[0] || broken[1]) { // 跌咗落地嘅柱段
      const s = broken[0] ? -1 : 1;
      put(C, new THREE.CylinderGeometry(0.85, 0.85, 2.2, 14), marble, CX + s * (12 + r() * 3), 0.8, z + (r() - 0.5) * 4, 0, r() * PI, PI / 2);
    }
  }

  // ---- ⚔️ 聖劍大坑 ----
  swordCrater(C, scene, updates, { marble, gold, goldGlow, whiteGlow, rock, rockGold, steel });
  addCollider(GOD_SWORD.x, GOD_SWORD.z, 3.2);

  // ---- 👑 Boss 大理石台 + 光之王座 ----
  const Dz = GOD_DAIS;
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(15, 15.5, 0.14, 56), mat(0xffffff, { map: tileTexture([7, 7]), roughness: 0.4 }));
  dais.position.set(Dz.x, 0.07, Dz.z);
  dais.receiveShadow = true;
  scene.add(dais);
  put(C, new THREE.TorusGeometry(15.2, 0.3, 6, 80), goldGlow, Dz.x, 0.16, Dz.z, -PI / 2, 0, 0, false).scale.z = 0.35;
  throne(C, Dz.x, Dz.z - 12, { marble, gold, goldGlow, whiteGlow });

  // ---- 🗿 巨型雕像：跌落地嘅神像頭、地底伸出嚟嘅大手（托住金球）、跪低嘅天使 ----
  fallenHead(C, -64, -98, { marble, gold, cream, goldGlow });
  addCollider(-64, -98, 6);
  giantHand(C, -142, -140, { marble, gold, goldGlow, whiteGlow });
  addCollider(-142, -140, 4);
  for (const s of [-1, 1]) angel(C, CX + s * 13, -9, s, { marble, gold, goldGlow });

  // ---- 🏛️ 廢墟神殿（半截牆、拱門）----
  ruin(C, -146, -64, 0.3, { marble, gold, cream, creamDark });
  ruin(C, -56, -40, -0.4, { marble, gold, cream, creamDark });
  ruin(C, -60, -150, 0.2, { marble, gold, cream, creamDark });
  ruin(C, -146, -20, -0.2, { marble, gold, cream, creamDark });

  // ---- 🌳 金葉樹 + 金色花叢 ----
  const busy = (x, z) => Math.abs(x - CX) < 13 || Math.hypot(x - T.x, z - T.z) < T.r + 8 || Math.hypot(x - GOD_SWORD.x, z - GOD_SWORD.z) < GOD_SWORD.r + 4 || Math.hypot(x - Dz.x, z - Dz.z) < 18 || Math.hypot(x + 64, z + 98) < 10 || Math.hypot(x + 142, z + 140) < 7 || z > -5;
  let planted = 0;
  for (let n = 0; n < 400 && planted < 46; n++) {
    const x = R.minX + 4 + r() * (R.maxX - R.minX - 8);
    const z = R.minZ + 4 + r() * (R.maxZ - R.minZ - 10);
    if (busy(x, z)) continue;
    goldTree(C, x, z, 0.8 + r() * 0.7, r, { bark, barkDark, leaves: [leafA, leafB, leafC] });
    addCollider(x, z, 0.7);
    planted++;
  }
  for (let n = 0; n < 220; n++) {
    const x = R.minX + 3 + r() * (R.maxX - R.minX - 6);
    const z = R.minZ + 3 + r() * (R.maxZ - R.minZ - 6);
    if (Math.abs(x - CX) < 6.5 || Math.hypot(x - T.x, z - T.z) < T.r + 3) continue;
    const k = r();
    if (k < 0.55) put(C, new THREE.IcosahedronGeometry(0.5 + r() * 0.5, 0), k < 0.3 ? leafB : leafA, x, 0.3, z, r(), r(), 0); // 金色花叢
    else if (k < 0.8) put(C, new THREE.DodecahedronGeometry(0.4 + r() * 0.7, 0), rock, x, 0.2, z, r(), r(), r()); // 碎石
    else put(C, new THREE.ConeGeometry(0.12, 0.6, 5), whiteGlow, x, 0.3, z, 0, 0, 0, false); // 發光白花
  }

  // ---- 🏔️ 四周白金色懸崖（擋住外面）+ 遠處尖塔 ----
  cliffs(C, r, { cream, creamDark, rockGold, leafA, leafB, bark, goldGlow });

  // ---- 南面柱廊牆 + ⚔️ 大閘門（對住 🌗 大道）----
  southWall(C, { marble, gold, cream, goldGlow });
  gate(C, scene, updates, { marble, gold, goldGlow, whiteGlow });

  // ---- ✨ 地上發光符文 ----
  const runeMats = [0, 1, 2].map((i) => additive(0xffd76a, 0.85, { map: runeTexture('#ffe08a', 7 + i) }));
  const runeSpots = [[CX, -30, 4.2], [-74, -66, 3.5], [-130, -84, 3.5], [-76, -126, 3.2], [-136, -36, 3.2], [-60, -20, 2.8], [T.x, T.z, 7.5], [-112, -160, 3]];
  const runes = runeSpots.map(([x, z, s], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s * 2, s * 2), runeMats[i % 3]);
    m.rotation.x = -PI / 2;
    m.position.set(x, 0.16 + i * 0.002, z);
    scene.add(m);
    return m;
  });
  updates.push((t) => {
    runeMats.forEach((m, i) => (m.opacity = 0.55 + Math.sin(t * 1.6 + i * 2) * 0.3));
    runes.forEach((m, i) => (m.rotation.z = t * 0.08 * (i % 2 ? 1 : -1)));
  });

  // ---- ☀️ 由天射落嚟嘅光柱 ----
  const bTex = beamTexture();
  const beams = [[GOD_SWORD.x, GOD_SWORD.z, 7, 0xfff2c4], [Dz.x, Dz.z - 4, 6, 0xffe9a8], [-60, -70, 3, 0xfff6d8], [-146, -92, 3.4, 0xffe7a0], [-80, -146, 2.8, 0xfff6d8], [-124, -24, 3, 0xffeebb], [-70, -18, 2.4, 0xfff6d8]].map(([x, z, rad, c]) => {
    const m = additive(c, 0.42, { map: bTex });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.15, 170, 20, 1, true), m);
    b.position.set(x, 85, z);
    b.renderOrder = 2;
    scene.add(b);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(rad * 1.6, 32), additive(c, 0.35));
    pool.rotation.x = -PI / 2;
    pool.position.set(x, 0.18, z);
    scene.add(pool);
    return { m, pool };
  });
  updates.push((t) => beams.forEach((b, i) => {
    b.m.opacity = 0.32 + Math.sin(t * 0.9 + i * 1.7) * 0.1;
    b.pool.material.opacity = 0.25 + Math.sin(t * 0.9 + i * 1.7) * 0.1;
  }));

  // ---- 😇 天上斷咗嘅神聖光環（慢慢轉）----
  const haloMat = glow(0xffd36b, 1.7, { metalness: 0.5, roughness: 0.3 });
  const haloWhite = glow(0xfffbe8, 2.2);
  const halos = [[-72, 28, -100, 17, 0.9, 0.5], [CX, 24, -166, 12, 0.7, 0], [-140, 30, -60, 11, 0.6, 1.1], [-84, 34, -30, 9, 0.55, -0.6], [-126, 42, -128, 14, 0.75, 0.3]].map(([x, y, z, rad, tube, tilt], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(PI / 2 - 0.35 + tilt * 0.2, tilt, 0);
    g.add(brokenHalo(rad, tube, haloMat, 2 + (i % 2), 11 + i));
    const inner = brokenHalo(rad * 0.82, tube * 0.35, haloWhite, 3, 31 + i);
    g.add(inner);
    // 斷口飄出嚟嘅碎片
    for (let k = 0; k < 5; k++) {
      const f = new THREE.Mesh(new THREE.OctahedronGeometry(tube * (0.6 + (k % 3) * 0.3), 0), haloMat);
      const a = k * 1.3 + i;
      f.position.set(Math.cos(a) * (rad + 2 + k * 0.6), Math.sin(a) * (rad + 1.5), (k - 2) * 0.8);
      g.add(f);
    }
    scene.add(g);
    return { g, inner, spin: 0.05 + i * 0.015, y };
  });
  updates.push((t) => halos.forEach((h, i) => {
    h.g.rotation.z = t * h.spin * (i % 2 ? 1 : -1);
    h.inner.rotation.z = -t * h.spin * 2.4;
    h.g.position.y = h.y + Math.sin(t * 0.5 + i) * 0.8;
  }));

  // ---- 🏝️ 飄浮小島 ----
  const islands = [[-142, 22, -40, 7], [-62, 27, -128, 8], [-70, 19, -16, 5], [-148, 33, -150, 9], [-108, 40, -96, 6]].map(([x, y, z, s], i) => {
    const root = new THREE.Group();
    floatingIsland(root, s, rng(400 + i), { rock, rockGold, grass, bark, leafA, leafB, marble, gold });
    const g = new THREE.Group();
    bakeStatic(root, g);
    // 由島邊流落嚟嘅金光瀑布
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.35, s * 3.2), additive(0xffe7a0, 0.45, { map: bTex }));
    fall.position.set(s * 0.6, -s * 1.5, s * 0.3);
    fall.rotation.set(PI, -0.4, 0);
    g.add(fall);
    g.position.set(x, y, z);
    scene.add(g);
    return { g, y, fall };
  });
  updates.push((t) => islands.forEach((s, i) => {
    s.g.position.y = s.y + Math.sin(t * 0.4 + i * 1.9) * 1.2;
    s.g.rotation.y = Math.sin(t * 0.1 + i) * 0.15;
    s.fall.material.opacity = 0.35 + Math.sin(t * 2 + i) * 0.1;
  }));

  // ---- ✨ 金色光粒 ----
  const m1 = motes(320, { minX: R.minX, maxX: R.maxX, minZ: R.minZ, maxZ: R.maxZ }, { color: 0xffe28a, size: 0.55, h: 18, seed: 9 });
  scene.add(m1.points);
  updates.push(m1.update);

  C.bake();
  return (dt, t) => updates.forEach((u) => u(t, dt));
}

// 一條雲石柱：底座 + 坑紋柱身 + 金色柱頭；broken = 斷咗（頂係一嚿嚿參差）
let COL = null; // 柱用嘅物料（buildGodfall 設定）
function column(C, x, z, h, broken) {
  const { marble, gold } = COL;
  put(C, new THREE.BoxGeometry(2.4, 0.6, 2.4), marble, x, 0.3, z);
  put(C, new THREE.CylinderGeometry(1.0, 1.05, 0.35, 16), gold, x, 0.75, z);
  put(C, new THREE.CylinderGeometry(0.82, 0.9, h, 14), marble, x, 0.9 + h / 2, z);
  if (!broken) {
    put(C, new THREE.CylinderGeometry(1.15, 0.85, 0.5, 16), gold, x, 0.9 + h + 0.25, z);
    put(C, new THREE.BoxGeometry(2.3, 0.45, 2.3), marble, x, 0.9 + h + 0.72, z);
  } else {
    // 斷口：兩三嚿斜斜嘅碎塊
    put(C, new THREE.CylinderGeometry(0.6, 0.82, 0.9, 7), marble, x + 0.15, 0.9 + h + 0.3, z, 0.25, 0, 0.2);
    put(C, new THREE.DodecahedronGeometry(0.5, 0), marble, x - 0.3, 0.9 + h + 0.4, z + 0.2, 0.5, 0.2, 0.3);
  }
  addCollider(x, z, 1.2);
}

// 聖劍 + 發光大坑 + 裂紋 + 劍柄周圍轉嘅光環
function swordCrater(C, scene, updates, M) {
  const { x, z, r: cr } = GOD_SWORD;
  const r = rng(77);
  // 坑邊一圈碎石（向外翻）
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * PI * 2 + r() * 0.1;
    const rr = cr + (r() - 0.3) * 2.5;
    const s = 1 + r() * 1.8;
    put(C, new THREE.DodecahedronGeometry(s, 0), i % 4 ? M.rock : M.rockGold, x + Math.cos(a) * rr, s * 0.35, z + Math.sin(a) * rr, r() * 3, r() * 3, r() * 3);
  }
  // 坑底：發光金色（越近中間越光）
  const core = new THREE.Mesh(new THREE.CircleGeometry(cr - 1, 48), glow(0xffd166, 1.1));
  core.rotation.x = -PI / 2;
  core.position.set(x, 0.12, z);
  scene.add(core);
  const hot = new THREE.Mesh(new THREE.CircleGeometry(cr * 0.5, 40), additive(0xfff4c8, 0.75));
  hot.rotation.x = -PI / 2;
  hot.position.set(x, 0.2, z);
  scene.add(hot);
  // 向外爆開嘅發光裂紋
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2 + r() * 0.2;
    const len = 6 + r() * 12;
    const cx = x + Math.cos(a) * (cr + len / 2 - 2);
    const cz = z + Math.sin(a) * (cr + len / 2 - 2);
    put(C, new THREE.BoxGeometry(len, 0.08, 0.35 + r() * 0.3), M.goldGlow, cx, 0.1, cz, 0, -a, 0, false);
  }
  // 劍（斜斜插落地）：劍身菱形截面、中間金色發光血槽、大護手（翼形）、劍柄、劍首寶石
  const sword = new THREE.Group();
  // 劍身：四邊形錐（菱形截面，闊邊喺 x、薄邊喺 z），劍尖插喺地底
  const BLADE_TOP = 0.2;
  const BLADE_BOT = 3.3;
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(BLADE_TOP, BLADE_BOT, 34, 4), M.steel);
  blade.scale.z = 0.22;
  blade.position.y = 17 - 4;
  sword.add(blade);
  const bladeR = (y) => BLADE_BOT + ((BLADE_TOP - BLADE_BOT) * (y + 4)) / 34; // 喺高度 y 劍身半闊
  // 劍身中間一條金光（一條幼啲嘅菱形，兩面都凸出少少）
  const fuller = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.8, 28, 4), M.goldGlow);
  fuller.scale.z = 0.92;
  fuller.position.y = 15;
  sword.add(fuller);
  // 劍身上嘅符文（細白光方塊，貼住兩面、喺中間金光兩邊）
  for (let i = 0; i < 6; i++) {
    const y = 3 + i * 3.4;
    const r = bladeR(y);
    if (r < 1.5) continue;
    for (const s of [-1, 1]) for (const side of [-1, 1]) {
      const rn = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.08), M.whiteGlow);
      rn.position.set(side * 1.05, y, s * (0.22 * (r - 1.05) + 0.03));
      sword.add(rn);
    }
  }
  // 護手：中間一嚿 + 兩邊向上翹嘅翼
  const guardY = 30;
  const g0 = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, 2.2), M.gold);
  g0.position.y = guardY;
  sword.add(g0);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2 - k * 0.4, 1.2 - k * 0.15, 1.2), k % 2 ? M.marble : M.gold);
      wing.position.set(s * (3.6 + k * 2.4), guardY + 0.4 + k * k * 0.35, 0);
      wing.rotation.z = s * (0.15 + k * 0.12);
      sword.add(wing);
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.2, 5), M.gold);
    tip.position.set(s * 13.2, guardY + 4.4, 0);
    tip.rotation.z = -s * 0.9;
    sword.add(tip);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0), glow(0x9be7ff, 2.2));
  gem.position.set(0, guardY, 1.15);
  sword.add(gem);
  const gem2 = gem.clone();
  gem2.position.z = -1.15;
  sword.add(gem2);
  // 劍柄（金同白一圈圈）+ 劍首
  for (let i = 0; i < 7; i++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.9, 12), i % 2 ? M.gold : M.marble);
    ring.position.y = guardY + 1.6 + i * 0.85;
    sword.add(ring);
  }
  const pommel = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), M.gold);
  pommel.position.y = guardY + 8.2;
  sword.add(pommel);
  const pgem = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), M.whiteGlow);
  pgem.position.y = guardY + 9.8;
  sword.add(pgem);
  sword.position.set(x, 0, z);
  sword.rotation.set(0.08, PI / 2 - 0.3, -0.14); // 劍面向大道（東）
  sword.updateMatrixWorld(true);
  const along = (y) => new THREE.Vector3(0, y, 0).applyMatrix4(sword.matrixWorld); // 劍身上面某個高度喺世界嘅位
  C.add(sword);
  // 劍首周圍轉嘅光環（郁）+ 圍住劍身飄嘅符文圈
  const ringMat = glow(0xffe08a, 2.0);
  const orbit = new THREE.Group();
  orbit.position.copy(along(guardY + 8.2));
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.2, 6, 48), ringMat);
  orbit.add(r1);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.12, 6, 48), ringMat);
  orbit.add(r2);
  scene.add(orbit);
  const runeRing = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), additive(0xffd76a, 0.8, { map: runeTexture('#ffe9a6', 3) }));
  runeRing.position.copy(along(9));
  runeRing.rotation.x = -PI / 2;
  scene.add(runeRing);
  const runeRing2 = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), additive(0xffd76a, 0.6, { map: runeTexture('#fff2c8', 4) }));
  runeRing2.position.copy(along(19));
  runeRing2.rotation.x = -PI / 2;
  scene.add(runeRing2);
  updates.push((t) => {
    r1.rotation.set(t * 0.6, t * 0.4, 0);
    r2.rotation.set(-t * 0.35, 0, t * 0.5);
    runeRing.rotation.z = t * 0.2;
    runeRing2.rotation.z = -t * 0.3;
    runeRing.material.opacity = 0.6 + Math.sin(t * 2) * 0.2;
    hot.material.opacity = 0.6 + Math.sin(t * 1.3) * 0.15;
  });
}

// Boss 後面嘅光之王座（好大：背板 + 太陽圓盤 + 兩邊翼）
function throne(C, x, z, M) {
  const g = new THREE.Group();
  const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(16 - i * 3, 1, 8 - i * 1.6), i % 2 ? M.gold : M.marble, 0, 0.5 + i, -i * 0.8);
  add(new THREE.BoxGeometry(7, 3, 4), M.marble, 0, 4.5, -2);
  add(new THREE.BoxGeometry(7.6, 0.5, 4.4), M.gold, 0, 6.2, -2);
  add(new THREE.BoxGeometry(8, 16, 1.6), M.marble, 0, 11, -3.6);
  add(new THREE.BoxGeometry(8.6, 0.6, 2), M.gold, 0, 19.2, -3.6);
  // 太陽圓盤 + 光芒
  add(new THREE.CylinderGeometry(5, 5, 0.6, 40), M.goldGlow, 0, 21, -4.2, PI / 2);
  add(new THREE.CylinderGeometry(3.4, 3.4, 0.7, 40), M.whiteGlow, 0, 21, -3.9, PI / 2);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    const len = i % 2 ? 3.2 : 5;
    add(new THREE.BoxGeometry(0.6, len, 0.4), M.goldGlow, Math.cos(a) * (5.8 + len / 2), 21 + Math.sin(a) * (5.8 + len / 2), -4.4, 0, 0, a - PI / 2);
  }
  // 兩邊雲石翼（一排排羽毛）
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
    add(new THREE.BoxGeometry(1.4, 9 - k * 1.1, 0.8), k % 2 ? M.marble : M.gold, s * (5.4 + k * 1.6), 12 + k * 0.9, -3.4, 0, 0, s * (0.35 + k * 0.1));
  }
  // 兩支火盆（白火）
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.6, 0.8, 5, 10), M.marble, s * 10, 2.5, 3);
    add(new THREE.CylinderGeometry(1.4, 0.7, 1, 12), M.gold, s * 10, 5.4, 3);
    add(new THREE.OctahedronGeometry(1, 0), M.whiteGlow, s * 10, 6.6, 3);
  }
  g.position.set(x, 0, z);
  C.add(g);
  addCollider(x, z - 2, 5.5);
}

// 跌落地嘅巨型神像頭（打側瞓，戴住金色桂冠）
function fallenHead(C, x, z, M) {
  const g = new THREE.Group();
  const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    g.add(mesh);
  };
  add(new THREE.BoxGeometry(9, 10, 9), M.marble, 0, 4, 0); // 頭
  add(new THREE.BoxGeometry(7, 3, 8.6), M.cream, 0, -1.2, 0.2); // 下巴（埋咗落地）
  add(new THREE.BoxGeometry(1.6, 3, 2.2), M.marble, 0, 2.4, -5.4); // 鼻
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(2.4, 0.7, 0.4), M.cream, s * 2.2, 5.2, -4.6); // 合埋嘅眼
    add(new THREE.BoxGeometry(2.6, 0.5, 0.5), M.marble, s * 2.2, 6.4, -4.7); // 眉
  }
  add(new THREE.BoxGeometry(3.4, 0.5, 0.5), M.cream, 0, 0.6, -4.6); // 嘴
  // 桂冠（金葉一圈）
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    add(new THREE.BoxGeometry(1.6, 0.5, 0.9), M.gold, Math.cos(a) * 4.9, 8.4 + (i % 2) * 0.4, Math.sin(a) * 4.9, 0, -a, 0.4);
  }
  // 頭髮（一嚿嚿雲石卷）
  for (let i = 0; i < 10; i++) add(new THREE.DodecahedronGeometry(1.3, 0), M.marble, -3.5 + (i % 5) * 1.75, 9.2, 2 - Math.floor(i / 5) * 2.4);
  // 裂紋發光
  add(new THREE.BoxGeometry(0.2, 7, 0.2), M.goldGlow, 2.8, 4, -4.55, 0, 0, 0.4);
  add(new THREE.BoxGeometry(0.2, 4, 0.2), M.goldGlow, -1.5, 7, -4.55, 0, 0, -0.6);
  g.position.set(x, 1.2, z);
  g.rotation.set(0.1, 0.9, PI / 2 - 0.25);
  C.add(g);
}

// 由地底伸出嚟嘅巨型雲石手，托住一粒金球
function giantHand(C, x, z, M) {
  const g = new THREE.Group();
  const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(4.2, 9, 4.2), M.marble, 0, 4.5, 0); // 前臂
  add(new THREE.BoxGeometry(5, 0.8, 5), M.gold, 0, 7.6, 0); // 金手鈪
  add(new THREE.BoxGeometry(5.6, 3.6, 3.6), M.marble, 0, 10.4, 0.4); // 手掌
  for (let i = 0; i < 4; i++) { // 手指（向上彎）
    add(new THREE.BoxGeometry(1.15, 3.4, 1.2), M.marble, -2.1 + i * 1.4, 13.6, 1.4, -0.35, 0, 0);
    add(new THREE.BoxGeometry(1.05, 2, 1.1), M.marble, -2.1 + i * 1.4, 15.6, 2.4, -0.9, 0, 0);
  }
  add(new THREE.BoxGeometry(1.3, 3, 1.3), M.marble, 3.4, 12, 1.6, -0.4, 0, -0.7); // 拇指
  add(new THREE.IcosahedronGeometry(2.3, 1), M.goldGlow, 0, 13.6, -0.6);
  add(new THREE.IcosahedronGeometry(1.4, 1), M.whiteGlow, 0, 13.6, -0.6);
  for (let i = 0; i < 9; i++) add(new THREE.DodecahedronGeometry(1 + (i % 3) * 0.5, 0), M.marble, Math.cos(i) * 3.5, 0.3, Math.sin(i) * 3.5, i, i * 2, 0);
  g.position.set(x, 0, z);
  g.rotation.y = 0.7;
  C.add(g);
}

// 跪低嘅天使雕像（入閘兩邊）
function angel(C, x, z, s, M) {
  const g = new THREE.Group();
  const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    g.add(mesh);
  };
  add(new THREE.BoxGeometry(4, 1.2, 4), M.marble, 0, 0.6, 0);
  add(new THREE.BoxGeometry(4.3, 0.3, 4.3), M.gold, 0, 1.3, 0);
  add(new THREE.BoxGeometry(1.6, 1.4, 2.4), M.marble, 0, 2.1, 0.3); // 跪低嘅腳
  add(new THREE.BoxGeometry(1.6, 2.4, 1.3), M.marble, 0, 3.8, -0.1, 0.15); // 身
  add(new THREE.BoxGeometry(1.1, 1.1, 1.1), M.marble, 0, 5.6, -0.3); // 頭
  add(new THREE.TorusGeometry(0.75, 0.1, 6, 24), M.goldGlow, 0, 6.6, -0.2, PI / 2);
  add(new THREE.BoxGeometry(0.45, 1.8, 0.45), M.marble, 0, 3.9, -0.9, -0.9); // 雙手合十
  add(new THREE.BoxGeometry(0.5, 3.8, 0.4), M.gold, 0, 3.6, -1.6); // 劍（插喺前面）
  for (const w of [-1, 1]) for (let k = 0; k < 5; k++) {
    add(new THREE.BoxGeometry(0.4, 4.2 - k * 0.55, 1.1), M.marble, w * (0.9 + k * 0.42), 5 + k * 0.3, 0.6 + k * 0.25, 0.4, 0, w * (0.5 + k * 0.08));
  }
  g.position.set(x, 0, z);
  g.rotation.y = s > 0 ? -0.3 : 0.3;
  C.add(g);
  addCollider(x, z, 2.4);
}

// 半截神殿：兩三條柱 + 一截牆 + 跌咗嘅橫樑
function ruin(C, x, z, rot, M) {
  const g = new THREE.Group();
  const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    g.add(mesh);
  };
  add(new THREE.BoxGeometry(14, 0.8, 9), M.cream, 0, 0.4, 0);
  add(new THREE.BoxGeometry(14.4, 0.25, 9.4), M.gold, 0, 0.9, 0);
  const hs = [9, 6.5, 9, 3.5];
  hs.forEach((h, i) => {
    const px = -5.5 + i * 3.7;
    add(new THREE.CylinderGeometry(0.7, 0.78, h, 14), M.marble, px, 1 + h / 2, -3);
    if (h > 8) add(new THREE.BoxGeometry(1.8, 0.5, 1.8), M.gold, px, 1 + h + 0.25, -3);
  });
  add(new THREE.BoxGeometry(5, 1, 1.8), M.marble, -3.6, 10.8, -3); // 橫樑（淨返一截）
  add(new THREE.BoxGeometry(5.2, 0.3, 2), M.gold, -3.6, 11.4, -3);
  // 三角楣（斷咗一半）
  add(new THREE.BoxGeometry(4.6, 2.2, 1.4), M.marble, -4.2, 12.4, -3, 0, 0, 0.32);
  add(new THREE.BoxGeometry(9, 4, 1), M.creamDark, 1.5, 2.5, 3.2); // 半截牆
  add(new THREE.BoxGeometry(5, 2, 1), M.creamDark, -1.4, 5.4, 3.2);
  add(new THREE.CylinderGeometry(0.75, 0.75, 6, 14), M.marble, 4, 1.2, 1, 0, 0.4, PI / 2); // 跌咗嘅柱
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  C.add(g);
  addCollider(x, z, 6.5);
}

// 金葉樹：白色樹幹 + 兩三支分叉 + 一嚿嚿金色葉（方塊風）
function goldTree(C, x, z, s, r, M) {
  const g = new THREE.Group();
  const h = (4.5 + r() * 2.5) * s;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.45 * s, h, 7), M.bark);
  trunk.position.y = h / 2;
  g.add(trunk);
  // 白樺咁嘅深色紋
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.12, 0.5 * s), M.barkDark);
    band.position.set(0, h * (0.2 + i * 0.22), 0);
    band.rotation.y = i;
    g.add(band);
  }
  const tips = [[0, h + 0.6 * s, 0, 2.2]];
  for (let i = 0; i < 3; i++) {
    const a = r() * PI * 2;
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.18 * s, 2.4 * s, 5), M.bark);
    const by = h * (0.65 + r() * 0.2);
    br.position.set(Math.cos(a) * 0.8 * s, by + 0.7 * s, Math.sin(a) * 0.8 * s);
    br.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
    g.add(br);
    tips.push([Math.cos(a) * 1.8 * s, by + 1.6 * s, Math.sin(a) * 1.8 * s, 1.5]);
  }
  for (const [tx, ty, tz, k] of tips) {
    for (let j = 0; j < 3; j++) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry((0.9 + r() * 0.6) * s * k * 0.6, 0), M.leaves[Math.floor(r() * 3)]);
      leaf.position.set(tx + (r() - 0.5) * 1.6 * s, ty + (r() - 0.3) * 1.2 * s, tz + (r() - 0.5) * 1.6 * s);
      leaf.rotation.set(r() * 3, r() * 3, 0);
      g.add(leaf);
    }
  }
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  g.position.set(x, 0, z);
  C.add(g);
}

// 四周懸崖：一層層向外退嘅奶油色石 + 金色石紋，頂有金樹；再遠啲有好高嘅雲石尖塔
function cliffs(C, r, M) {
  const sides = [
    { from: [R.minX, R.maxZ - 2], to: [R.minX, R.minZ], out: [-1, 0] }, // 西
    { from: [R.maxX, R.maxZ - 2], to: [R.maxX, R.minZ], out: [1, 0] }, // 東
    { from: [R.minX - 4, R.minZ], to: [R.maxX + 4, R.minZ], out: [0, -1] }, // 北（後面）
  ];
  for (const sd of sides) {
    const [x1, z1] = sd.from;
    const [x2, z2] = sd.to;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.ceil(len / 9);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const cx = x1 + (x2 - x1) * k;
      const cz = z1 + (z2 - z1) * k;
      const seg = len / n + 1.5;
      let H = 14 + r() * 12;
      const along = sd.out[0] ? 'z' : 'x';
      for (let t = 0; t < 3; t++) {
        const depth = 5 + t * 6;
        const hh = H * (1 - t * 0.0) + t * 7;
        const ox = cx + sd.out[0] * (depth / 2 + t * 4);
        const oz = cz + sd.out[1] * (depth / 2 + t * 4);
        const w = along === 'z' ? depth : seg;
        const d = along === 'z' ? seg : depth;
        put(C, new THREE.BoxGeometry(w, hh, d), t === 1 ? M.creamDark : M.cream, ox + (r() - 0.5), hh / 2 - 0.5, oz + (r() - 0.5));
        put(C, new THREE.BoxGeometry(w + 0.3, 0.5, d + 0.3), M.rockGold, ox, hh * (0.45 + r() * 0.2), oz, 0, 0, 0, false); // 金色石紋
        if (t === 0 && r() < 0.55) { // 崖頂金樹
          const tx = cx + sd.out[0] * 2.5 + (along === 'x' ? (r() - 0.5) * 6 : 0);
          const tz = cz + sd.out[1] * 2.5 + (along === 'z' ? (r() - 0.5) * 6 : 0);
          const tree = new THREE.Group();
          const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 4, 6), M.bark);
          tr.position.y = 2;
          tree.add(tr);
          for (let j = 0; j < 3; j++) {
            const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 + r(), 0), j % 2 ? M.leafA : M.leafB);
            lf.position.set((r() - 0.5) * 1.5, 4.4 + j * 0.6, (r() - 0.5) * 1.5);
            tree.add(lf);
          }
          tree.position.set(tx, hh - 0.5, tz);
          C.add(tree);
        }
        H = hh;
      }
      // 金光瀑布（間中）
      if (r() < 0.12 && sd.out[1] === 0) {
        put(C, new THREE.BoxGeometry(0.3, H * 0.95, 3.2), glow(0xffe7a0, 1.2, { transparent: true, opacity: 0.7 }), cx + sd.out[0] * -0.2, H * 0.47, cz, 0, 0, 0, false);
      }
    }
  }
  // 遠處好高嘅雲石尖塔（填滿天際線）
  for (let i = 0; i < 16; i++) {
    const side = i % 3;
    const x = side === 0 ? R.minX - 40 - r() * 30 : side === 1 ? R.maxX + 30 + r() * 20 : R.minX + r() * (R.maxX - R.minX);
    const z = side === 2 ? R.minZ - 40 - r() * 30 : R.minZ + r() * (R.maxZ - R.minZ);
    const h = 40 + r() * 40;
    const w = 6 + r() * 6;
    put(C, new THREE.CylinderGeometry(w * 0.4, w, h, 6), M.cream, x, h / 2, z);
    put(C, new THREE.ConeGeometry(w * 0.45, 8, 6), M.rockGold, x, h + 4, z);
    put(C, new THREE.TorusGeometry(w * 0.55, 0.35, 6, 24), M.goldGlow, x, h * 0.8, z, PI / 2, 0, 0, false);
  }
}

// 南面（對住大道）：矮雲石牆 + 一排柱 + 頂嘅橫樑，中間留閘口
function southWall(C, M) {
  const z = R.maxZ - 0.3;
  const segs = [[R.minX, GODFALL_GATE.x - 7.5], [GODFALL_GATE.x + 7.5, R.maxX + 2]];
  for (const [a, b] of segs) {
    const len = b - a;
    put(C, new THREE.BoxGeometry(len, 3.2, 1.4), M.cream, (a + b) / 2, 1.6, z);
    put(C, new THREE.BoxGeometry(len, 0.35, 1.7), M.gold, (a + b) / 2, 3.3, z, 0, 0, 0, false);
    put(C, new THREE.BoxGeometry(len, 1.1, 1.8), M.marble, (a + b) / 2, 9.6, z);
    put(C, new THREE.BoxGeometry(len, 0.3, 2), M.gold, (a + b) / 2, 10.3, z, 0, 0, 0, false);
    for (let x = a + 2; x < b - 1; x += 6) {
      put(C, new THREE.CylinderGeometry(0.6, 0.65, 5.6, 12), M.marble, x, 6.1, z);
      put(C, new THREE.CylinderGeometry(0.85, 0.6, 0.4, 12), M.gold, x, 8.9, z, 0, 0, 0, false);
    }
  }
}

// ⚔️ 大閘門：兩條大方柱 + 拱頂 + 金翼 + 頂上光環（Boss 牌掛喺 beamY 10.6 上面：world.js addBossSign）
function gate(C, scene, updates, M) {
  const { x, z } = GODFALL_GATE;
  for (const s of [-1, 1]) {
    const px = x + s * 7.2;
    put(C, new THREE.BoxGeometry(4, 1.4, 4), M.marble, px, 0.7, z);
    put(C, new THREE.BoxGeometry(3, 9, 3), M.marble, px, 5.8, z);
    put(C, new THREE.BoxGeometry(3.4, 0.5, 3.4), M.gold, px, 1.6, z, 0, 0, 0, false);
    put(C, new THREE.BoxGeometry(0.4, 7, 0.2), M.goldGlow, px, 5.8, z + 1.55, 0, 0, 0, false);
    put(C, new THREE.BoxGeometry(3.6, 0.8, 3.6), M.gold, px, 10.4, z);
    // 金翼（柱頂向外展）
    for (let k = 0; k < 6; k++) put(C, new THREE.BoxGeometry(0.6, 6 - k * 0.7, 1.4), k % 2 ? M.marble : M.gold, px + s * (1.6 + k * 0.9), 12 + k * 0.5, z, 0, 0, -s * (0.5 + k * 0.12), false);
    addCollider(px, z, 2.2);
  }
  put(C, new THREE.BoxGeometry(18, 1.2, 3), M.marble, x, 10.0, z); // 橫樑（Boss 牌底座企喺上面）
  put(C, new THREE.BoxGeometry(18.4, 0.3, 3.2), M.gold, x, 10.7, z, 0, 0, 0, false);
  // 拱（半圓）
  const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.45, 8, 32, PI), M.gold);
  arch.position.set(x, 3.6, z + 1.6);
  C.add(arch);
  // 頂上一個轉緊嘅光環 + 太陽
  const halo = new THREE.Group();
  halo.add(new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.3, 8, 48), glow(0xffd36b, 2)));
  halo.add(new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 6, 40), glow(0xfffbe8, 2.2)));
  halo.position.set(x, 21.5, z - 0.4);
  scene.add(halo);
  updates.push((t) => (halo.rotation.z = t * 0.4));
}

// 飄浮小島（本地座標）：倒轉嘅石錐 + 草頂 + 金樹 + 一條斷柱
function floatingIsland(root, s, r, M) {
  const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    root.add(mesh);
  };
  add(new THREE.ConeGeometry(s, s * 1.7, 7), M.rock, 0, -s * 0.85, 0, PI);
  add(new THREE.ConeGeometry(s * 0.55, s * 1.1, 6), M.rockGold, s * 0.3, -s * 1.5, -s * 0.2, PI);
  add(new THREE.CylinderGeometry(s * 1.02, s, 0.6, 7), M.grass, 0, 0.3, 0);
  for (let i = 0; i < 3; i++) add(new THREE.DodecahedronGeometry(s * 0.12 + r() * 0.4, 0), M.rock, (r() - 0.5) * s * 1.2, 0.7, (r() - 0.5) * s * 1.2);
  add(new THREE.CylinderGeometry(0.25 * s * 0.3, 0.4 * s * 0.3, s * 0.7, 6), M.bark, -s * 0.2, s * 0.35 + 0.6, 0);
  for (let i = 0; i < 3; i++) add(new THREE.IcosahedronGeometry(s * 0.22 + r() * 0.3, 0), i % 2 ? M.leafA : M.leafB, -s * 0.2 + (r() - 0.5) * 1.2, s * 0.75 + 0.6 + i * 0.3, (r() - 0.5) * 1.2);
  add(new THREE.CylinderGeometry(0.4, 0.45, s * 0.5, 10), M.marble, s * 0.45, s * 0.25 + 0.6, s * 0.2);
  add(new THREE.BoxGeometry(1.1, 0.3, 1.1), M.gold, s * 0.45, s * 0.5 + 0.7, s * 0.2);
}
