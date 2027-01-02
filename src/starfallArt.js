// 🌠 Biome 10 Starfall（Issue #38，2026-12-11）：永遠係夜晚嘅星光之地
// 小朋友：「make them look PEAK」→ 深藍星空、成日有流星撞落嚟發光大坑、水晶尖塔、星座光環、星光樹、
// 飄浮星碎、會發光嘅星光青苔地。天空變夜晚喺 celestialWorld.js（applyCelestialLight + 星空）
// 唔郁嘅嘢焊埋（makeChunks）；流星、星座環、星碎（InstancedMesh）、光粒會郁
import * as THREE from 'three';
import { ART_STARFALL_RECT as STARFALL_RECT, ART_STARFALL_GATE as STARFALL_GATE, ART_X as CELESTIAL_X, STAR_FRAME, artToWorld } from './data/biomeList.js'; // 🎨 舊位置（美術座標）起，celestialWorld.js 成組轉 180° 搬去雪原後面（Issue #41 2027-01-02）
import { mat, glow, additive, makeChunks, put, rng, mossTexture, mossGlowTexture, runeTexture, beamTexture, motes, dotTexture } from './celestialKit.js';
import { addCollider as addWorldCollider } from './world.js';
const addCollider = (x, z, r) => addWorldCollider(...artToWorld(STAR_FRAME, x, z), r); // 美術座標 → 世界座標

const R = STARFALL_RECT;
const CX = CELESTIAL_X;
const PI = Math.PI;
export const STAR_SPIRE = { x: -132, z: 150 }; // 最高嗰座水晶尖塔
export const STAR_DAIS = { x: CX, z: R.maxZ - 18 }; // Boss 守喺度（bosses.js）
// 流星撞落嚟嘅大坑
export const STAR_CRATERS = [
  { x: -70, z: 62, r: 7 },
  { x: -138, z: 84, r: 8 },
  { x: -66, z: 128, r: 9 },
  { x: -118, z: 116, r: 6 },
  { x: -84, z: 168, r: 6.5 },
];

export function buildStarfall(scene) {
  const C = makeChunks(scene, 60);
  const r = rng(4242);
  const updates = [];
  // ---- 物料 ----
  const stone = mat(0x1d2150, { flatShading: true, roughness: 0.85 });
  const stoneDark = mat(0x12163a, { flatShading: true, roughness: 0.9 });
  const stoneLight = mat(0x2c3170, { flatShading: true, roughness: 0.8 });
  const cyan = glow(0x6fe8ff, 1.1, { flatShading: true, roughness: 0.15 });
  const violet = glow(0xb388ff, 1.1, { flatShading: true, roughness: 0.15 });
  const pink = glow(0xff9ee8, 1.0, { flatShading: true, roughness: 0.15 });
  const white = glow(0xf3f7ff, 2.0);
  const starGold = glow(0xffe58a, 2.0);
  const trunkM = mat(0x2a1f55, { roughness: 0.8, flatShading: true });
  const trunkM2 = mat(0x3a2b6e, { roughness: 0.8, flatShading: true });
  const leafCyan = glow(0x58d8ff, 0.9, { flatShading: true });
  const leafLav = glow(0xb69cff, 0.85, { flatShading: true });
  const leafTeal = glow(0x4fffd9, 0.8, { flatShading: true });
  const crystals = [cyan, violet, pink];

  // ---- 地面：星光青苔（自己有光點）----
  const W = R.maxX - R.minX + 60;
  const D = R.maxZ - R.minZ + 29; // 🌠 Issue #41：閘口外 26 米（樓梯下面、接住雪原島底）→ 北牆後 3 米（峽谷地板喺 celestialWorld.js）
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 1, D), new THREE.MeshStandardMaterial({ map: mossTexture([W / 10, D / 10]), emissiveMap: mossGlowTexture([W / 18, D / 18]), emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.95 }));
  floor.position.set((R.minX + R.maxX) / 2, -0.5, R.minZ - 26 + D / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  // ---- 星塵路：中間一條六角水晶磚路 ----
  const tileMats = [mat(0x1f2660, { emissive: 0x3949ab, emissiveIntensity: 0.3, roughness: 0.3, metalness: 0.3 }), mat(0x2a1f66, { emissive: 0x5e35b1, emissiveIntensity: 0.3, roughness: 0.3, metalness: 0.3 }), mat(0x1a2a66, { emissive: 0x1e88e5, emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.3 })];
  const hexGeo = new THREE.CylinderGeometry(1.42, 1.42, 0.14, 6);
  for (let z = R.minZ + 2; z < STAR_DAIS.z - 12; z += 2.7) {
    for (let k = -1; k <= 1; k++) {
      const x = CX + k * 2.75 + ((Math.round(z / 2.7) % 2) ? 1.37 : 0);
      if (Math.abs(x - CX) > 4.2) continue;
      put(C, hexGeo, tileMats[Math.floor(r() * 3)], x, 0.05, z, 0, PI / 6, 0, false);
    }
  }
  for (const s of [-1, 1]) put(C, new THREE.BoxGeometry(0.25, 0.1, STAR_DAIS.z - 12 - R.minZ), cyan, CX + s * 4.6, 0.06, (R.minZ + STAR_DAIS.z - 12) / 2, 0, 0, 0, false);

  // ---- 👑 Boss 星台 ----
  const Dz = STAR_DAIS;
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(15, 15.5, 0.16, 6), glow(0x1a237e, 0.4, { roughness: 0.25, metalness: 0.4 }));
  dais.position.set(Dz.x, 0.08, Dz.z);
  scene.add(dais);
  const daisRune = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), additive(0x8fd8ff, 0.7, { map: runeTexture('#9fe6ff', 21) }));
  daisRune.rotation.x = -PI / 2;
  daisRune.position.set(Dz.x, 0.2, Dz.z);
  scene.add(daisRune);
  updates.push((t) => (daisRune.rotation.z = t * 0.1));
  // 後面一個大大嘅月牙 + 星（Boss 背景）
  moonArch(C, Dz.x, Dz.z + 13, { stone, stoneLight, white, starGold, violet, cyan });

  // ---- 🗼 水晶尖塔（一叢叢）+ 最高嘅 Starfall Spire ----
  const spireSpots = [[-142, 40], [-56, 44], [-150, 64], [-52, 86], [-146, 122], [-54, 154], [-122, 60], [-80, 100], [-150, 176], [-58, 186], [-128, 186]];
  spireSpots.forEach(([x, z], i) => {
    crystalCluster(C, x, z, 0.7 + r() * 0.8, r, crystals, stoneDark);
    addCollider(x, z, 2.6);
  });
  bigSpire(C, scene, updates, STAR_SPIRE.x, STAR_SPIRE.z, { stone, stoneLight, cyan, violet, white });
  addCollider(STAR_SPIRE.x, STAR_SPIRE.z, 6);

  // ---- 🌳 星光樹 ----
  const busy = (x, z) => Math.abs(x - CX) < 9 || Math.hypot(x - Dz.x, z - Dz.z) < 18 || STAR_CRATERS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 4) || spireSpots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 6) || Math.hypot(x - STAR_SPIRE.x, z - STAR_SPIRE.z) < 12 || z < R.minZ + 6;
  let planted = 0;
  for (let n = 0; n < 500 && planted < 44; n++) {
    const x = R.minX + 4 + r() * (R.maxX - R.minX - 8);
    const z = R.minZ + 4 + r() * (R.maxZ - R.minZ - 8);
    if (busy(x, z)) continue;
    starTree(C, x, z, 0.8 + r() * 0.7, r, { trunkM, trunkM2, leaves: [leafCyan, leafLav, leafTeal], white });
    addCollider(x, z, 0.7);
    planted++;
  }
  // 細細嘅星花、發光菇、碎水晶
  for (let n = 0; n < 260; n++) {
    const x = R.minX + 3 + r() * (R.maxX - R.minX - 6);
    const z = R.minZ + 3 + r() * (R.maxZ - R.minZ - 6);
    if (Math.abs(x - CX) < 5.5) continue;
    const k = r();
    if (k < 0.35) {
      put(C, new THREE.CylinderGeometry(0.05, 0.06, 0.5, 4), trunkM2, x, 0.25, z, 0, 0, 0, false);
      put(C, new THREE.OctahedronGeometry(0.16 + r() * 0.1, 0), k < 0.18 ? white : starGold, x, 0.55, z, 0, r() * 3, 0, false);
    } else if (k < 0.6) {
      put(C, new THREE.CylinderGeometry(0.08, 0.1, 0.35, 6), mat(0xd1c4e9), x, 0.17, z, 0, 0, 0, false);
      put(C, new THREE.SphereGeometry(0.28, 8, 5, 0, PI * 2, 0, PI / 2), k < 0.48 ? leafCyan : leafLav, x, 0.32, z, 0, 0, 0, false);
    } else if (k < 0.85) {
      put(C, new THREE.OctahedronGeometry(0.3 + r() * 0.5, 0), crystals[Math.floor(r() * 3)], x, 0.2, z, r(), r(), r() * 0.5);
    } else put(C, new THREE.DodecahedronGeometry(0.5 + r() * 0.8, 0), stone, x, 0.2, z, r(), r(), r());
  }

  // ---- 🌠 流星大坑 ----
  STAR_CRATERS.forEach((c, i) => crater(C, scene, c, i, { stone, stoneDark, crystals }));

  // ---- 🏔️ 四周深藍水晶懸崖 + 遠山 ----
  cliffs(C, r, { stone, stoneDark, stoneLight, crystals });
  // ---- 北面水晶牆 + 🌙 閘門 ----
  northWall(C, { stone, stoneLight, cyan, violet });
  gate(C, scene, updates, { stone, stoneLight, cyan, violet, white, starGold });

  // ---- ⭐ 星座光環（飄喺半空，慢慢轉）----
  const constellations = [[-80, 18, 70, 7], [-128, 22, 100, 8], [CX, 26, 140, 9], [-70, 20, 174, 6.5], [-136, 16, 44, 5.5]].map(([x, y, z, rad], i) => {
    const g = constellationRing(rad, rng(70 + i));
    g.position.set(x, y, z);
    g.rotation.set(0.3 + i * 0.2, i, 0.2);
    scene.add(g);
    return { g, y };
  });
  updates.push((t) => constellations.forEach((c, i) => {
    c.g.rotation.y = t * 0.12 * (i % 2 ? 1 : -1) + i;
    c.g.position.y = c.y + Math.sin(t * 0.6 + i) * 0.7;
  }));

  // ---- 💎 飄浮星碎（一件 InstancedMesh）----
  const N = 110;
  const shardMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), glow(0xbfe9ff, 1.6, { flatShading: true }), N);
  const colors = [new THREE.Color(0x9fe6ff), new THREE.Color(0xd1b3ff), new THREE.Color(0xffd6f5), new THREE.Color(0xfff3c4)];
  const shards = Array.from({ length: N }, (_, i) => ({ x: R.minX + 6 + r() * (R.maxX - R.minX - 12), y: 3 + r() * 16, z: R.minZ + 6 + r() * (R.maxZ - R.minZ - 12), s: 0.25 + r() * 0.6, p: r() * 6 }));
  shards.forEach((s, i) => shardMesh.setColorAt(i, colors[i % 4]));
  shardMesh.instanceColor.needsUpdate = true;
  shardMesh.frustumCulled = false;
  scene.add(shardMesh);
  const dummy = new THREE.Object3D();
  updates.push((t) => {
    for (let i = 0; i < N; i++) {
      const s = shards[i];
      dummy.position.set(s.x, s.y + Math.sin(t * 0.8 + s.p) * 0.8, s.z);
      dummy.rotation.set(t * 0.5 + s.p, t * 0.7 + s.p, 0);
      dummy.scale.set(s.s * 0.6, s.s * 1.4, s.s * 0.6);
      dummy.updateMatrix();
      shardMesh.setMatrixAt(i, dummy.matrix);
    }
    shardMesh.instanceMatrix.needsUpdate = true;
  });

  // ---- ☄️ 流星：一粒粒由天跌落大坑，撞落地閃光 + 衝擊波 + 火花 ----
  meteors(scene, updates);

  // ---- ✨ 星光粒（慢慢升）----
  const m1 = motes(300, { minX: R.minX, maxX: R.maxX, minZ: R.minZ, maxZ: R.maxZ }, { color: 0x9fe6ff, size: 0.45, h: 16, seed: 17, speed: 0.06 });
  const m2 = motes(160, { minX: R.minX, maxX: R.maxX, minZ: R.minZ, maxZ: R.maxZ }, { color: 0xe1c4ff, size: 0.6, h: 10, seed: 23, speed: 0.05 });
  scene.add(m1.points, m2.points);
  updates.push(m1.update, m2.update);

  C.bake();
  return (dt, t) => updates.forEach((u) => u(t, dt));
}

// 一叢水晶：中間一支高、周圍幾支斜斜
const prismGeo = new THREE.CylinderGeometry(0.7, 1, 1, 6);
const tipGeo = new THREE.ConeGeometry(0.7, 1, 6);
function prism(parent, x, y, z, rad, len, m, rx = 0, rz = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  p.rotation.set(rx, 0, rz);
  const body = new THREE.Mesh(prismGeo, m);
  body.scale.set(rad, len, rad);
  body.position.y = len / 2;
  p.add(body);
  const tip = new THREE.Mesh(tipGeo, m);
  tip.scale.set(rad, rad * 1.8, rad);
  tip.position.y = len + rad * 0.9;
  p.add(tip);
  parent.add(p);
  return p;
}
function crystalCluster(C, x, z, s, r, crystals, base) {
  const g = new THREE.Group();
  const main = crystals[Math.floor(r() * 3)];
  prism(g, 0, 0, 0, 1.3 * s, (10 + r() * 14) * s, main);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + r();
    prism(g, Math.cos(a) * 1.4 * s, 0, Math.sin(a) * 1.4 * s, (0.5 + r() * 0.5) * s, (3 + r() * 7) * s, crystals[Math.floor(r() * 3)], Math.sin(a) * 0.45, -Math.cos(a) * 0.45);
  }
  for (let i = 0; i < 5; i++) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry((0.8 + r() * 0.8) * s, 0), base);
    rock.position.set((r() - 0.5) * 4 * s, 0.2, (r() - 0.5) * 4 * s);
    g.add(rock);
  }
  g.position.set(x, 0, z);
  g.rotation.y = r() * 6;
  C.add(g);
}

// 🗼 Starfall Spire：好高（60 米）嘅水晶塔，石底 + 一圈圈發光環（郁）
function bigSpire(C, scene, updates, x, z, M) {
  const g = new THREE.Group();
  const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    g.add(mesh);
  };
  add(new THREE.CylinderGeometry(7, 9, 6, 8), M.stone, 0, 3, 0);
  add(new THREE.CylinderGeometry(5.5, 7, 4, 8), M.stoneLight, 0, 8, 0);
  prism(g, 0, 9, 0, 3.2, 46, M.cyan);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    prism(g, Math.cos(a) * 4.2, 8, Math.sin(a) * 4.2, 1.1 + (i % 3) * 0.3, 10 + (i % 4) * 4, i % 2 ? M.violet : M.cyan, Math.sin(a) * 0.3, -Math.cos(a) * 0.3);
  }
  // 頂嘅星
  add(new THREE.OctahedronGeometry(3, 0), M.white, 0, 64, 0);
  g.position.set(x, 0, z);
  C.add(g);
  // 郁嘅光環
  const rings = [10, 22, 34, 46].map((y, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.5 - i * 0.8, 0.18, 6, 56), glow(i % 2 ? 0xd1b3ff : 0x9fe6ff, 2));
    ring.position.set(x, y + 9, z);
    scene.add(ring);
    return ring;
  });
  const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0xcff4ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  star.scale.setScalar(22);
  star.position.set(x, 64, z);
  scene.add(star);
  updates.push((t) => {
    rings.forEach((ring, i) => {
      ring.rotation.set(PI / 2 + Math.sin(t * 0.5 + i) * 0.25, 0, t * (0.3 + i * 0.1));
      ring.position.y = 19 + i * 12 + Math.sin(t * 0.8 + i) * 0.8;
    });
    star.material.opacity = 0.7 + Math.sin(t * 2.5) * 0.25;
  });
}

// 星光樹：彎彎深紫樹幹 + 一嚿嚿發光葉 + 吊住嘅星光果同垂落嘅光絲
function starTree(C, x, z, s, r, M) {
  const g = new THREE.Group();
  const h1 = (3 + r() * 1.5) * s;
  const lean = (r() - 0.5) * 0.4;
  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.5 * s, h1, 6), M.trunkM);
  t1.position.y = h1 / 2;
  t1.rotation.z = lean;
  g.add(t1);
  const topX = -Math.sin(lean) * h1;
  const h2 = (2.2 + r()) * s;
  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.32 * s, h2, 6), M.trunkM2);
  t2.position.set(topX - Math.sin(-lean) * h2 * 0.5, h1 + h2 * 0.45, 0);
  t2.rotation.z = -lean;
  g.add(t2);
  const cx = topX;
  const cy = h1 + h2;
  const leaf = M.leaves[Math.floor(r() * 3)];
  const leaf2 = M.leaves[Math.floor(r() * 3)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const rad = (1.1 + r() * 0.6) * s;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 0), i % 2 ? leaf : leaf2);
    m.position.set(cx + Math.cos(a) * 1.5 * s, cy + (r() - 0.2) * 1.1 * s, Math.sin(a) * 1.5 * s);
    m.rotation.set(r() * 3, r() * 3, 0);
    g.add(m);
  }
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 * s, 0), leaf);
  crown.position.set(cx, cy + 1.2 * s, 0);
  g.add(crown);
  // 垂落嘅光絲 + 星光果
  for (let i = 0; i < 7; i++) {
    const a = r() * PI * 2;
    const rr = (1.6 + r() * 1.2) * s;
    const len = (1.2 + r() * 2.2) * s;
    const strand = new THREE.Mesh(new THREE.BoxGeometry(0.06, len, 0.06), leaf);
    strand.position.set(cx + Math.cos(a) * rr, cy - 0.5 * s - len / 2, Math.sin(a) * rr);
    g.add(strand);
    const fruit = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 * s + 0.05, 0), M.white);
    fruit.position.set(strand.position.x, cy - 0.5 * s - len, strand.position.z);
    g.add(fruit);
  }
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  g.position.set(x, 0, z);
  g.rotation.y = r() * 6;
  C.add(g);
}

// 大坑：一圈深色碎石 + 發光坑底 + 插住嘅水晶（流星撞嘅位）
function crater(C, scene, c, i, M) {
  const r = rng(300 + i);
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * PI * 2 + r() * 0.2;
    const rr = c.r + (r() - 0.4) * 1.8;
    const s = 0.7 + r() * 1.3;
    put(C, new THREE.DodecahedronGeometry(s, 0), k % 3 ? M.stone : M.stoneDark, c.x + Math.cos(a) * rr, s * 0.3, c.z + Math.sin(a) * rr, r() * 3, r() * 3, r() * 3);
  }
  const col = [0x7fe9ff, 0xc39bff, 0xffa8ec][i % 3];
  const core = new THREE.Mesh(new THREE.CircleGeometry(c.r - 0.6, 40), mat(0x0d1030, { roughness: 0.9 })); // 燒黑咗嘅坑底
  core.rotation.x = -PI / 2;
  core.position.set(c.x, 0.08, c.z);
  scene.add(core);
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(c.r * 1.15, 40), additive(col, 0.7, { map: dotTexture() })); // 中間最光、出邊慢慢暗
  glowDisc.rotation.x = -PI / 2;
  glowDisc.position.set(c.x, 0.14, c.z);
  scene.add(glowDisc);
  // 坑底發光裂紋
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2 + r();
    const len = c.r * (0.6 + r() * 0.5);
    put(C, new THREE.BoxGeometry(len, 0.06, 0.18), glow(col, 1.6), c.x + Math.cos(a) * len * 0.5, 0.12, c.z + Math.sin(a) * len * 0.5, 0, -a, 0, false);
  }
  const hot = new THREE.Mesh(new THREE.CircleGeometry(c.r * 0.3, 32), additive(0xffffff, 0.6, { map: dotTexture() }));
  hot.rotation.x = -PI / 2;
  hot.position.set(c.x, 0.16, c.z);
  scene.add(hot);
  // 中間一嚿發光隕石 + 幾支水晶
  put(C, new THREE.DodecahedronGeometry(1.4, 0), M.stoneDark, c.x, 0.6, c.z, 0.4, 0.3, 0.2);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * PI * 2 + r();
    prismInto(C, c.x + Math.cos(a) * 1.6, c.z + Math.sin(a) * 1.6, 0.4 + r() * 0.3, 1.5 + r() * 2.5, M.crystals[(i + k) % 3], Math.sin(a) * 0.5, -Math.cos(a) * 0.5);
  }
  addCollider(c.x, c.z, 1.6);
}
function prismInto(C, x, z, rad, len, m, rx, rz) {
  const g = new THREE.Group();
  prism(g, 0, 0, 0, rad, len, m, rx, rz);
  g.position.set(x, 0, z);
  C.add(g);
}

// 四周懸崖（深藍石 + 發光水晶）+ 好遠嘅尖山
function cliffs(C, r, M) {
  const sides = [
    { from: [R.minX, R.minZ + 2], to: [R.minX, R.maxZ], out: [-1, 0], thin: false },
    { from: [R.maxX, R.minZ + 2], to: [R.maxX, R.maxZ], out: [1, 0], thin: true }, // 東邊貼住 Hub 同實驗室前院：薄（但高）
    { from: [R.minX - 4, R.maxZ], to: [R.maxX + 4, R.maxZ], out: [0, 1], thin: false },
  ];
  for (const sd of sides) {
    const [x1, z1] = sd.from;
    const [x2, z2] = sd.to;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.ceil(len / 8);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const cx = x1 + (x2 - x1) * k;
      const cz = z1 + (z2 - z1) * k;
      if (sd.out[1] && Math.abs(cx - CX) < 8) continue; // 🌠 Issue #41：後面懸崖中間開個峽谷（月牙石拱 → ⚔️ Godfall）
      const seg = len / n + 1.2;
      const nearHub = sd.thin;
      const along = sd.out[0] ? 'z' : 'x';
      const tiers = nearHub ? 1 : 3;
      let H = nearHub ? 20 + r() * 12 : 12 + r() * 12;
      for (let t = 0; t < tiers; t++) {
        const depth = nearHub ? 1.6 : 5 + t * 6;
        const hh = H + t * 8;
        const ox = cx + sd.out[0] * (depth / 2 + t * 4);
        const oz = cz + sd.out[1] * (depth / 2 + t * 4);
        const w = along === 'z' ? depth : seg;
        const d = along === 'z' ? seg : depth;
        put(C, new THREE.BoxGeometry(w, hh, d), t === 1 ? M.stoneDark : M.stone, ox + (r() - 0.5) * 0.6, hh / 2 - 0.5, oz + (r() - 0.5) * 0.6);
        put(C, new THREE.BoxGeometry(w + 0.3, 0.3, d + 0.3), M.crystals[(i + t) % 3], ox, hh * (0.3 + r() * 0.4), oz, 0, 0, 0, false); // 發光石紋
      }
      // 崖頂／崖邊水晶
      if (r() < 0.6) {
        const tx = cx + sd.out[0] * (nearHub ? 0.8 : 2.5);
        const tz = cz + sd.out[1] * 2.5;
        const g = new THREE.Group();
        for (let j = 0; j < 3; j++) prism(g, (r() - 0.5) * 2, 0, (r() - 0.5) * 2, 0.5 + r() * 0.6, 2 + r() * 5, M.crystals[Math.floor(r() * 3)], (r() - 0.5) * 0.7, (r() - 0.5) * 0.7);
        g.position.set(tx, H - 0.6, tz);
        C.add(g);
      }
    }
  }
  // 遠處尖山（深色剪影 + 發光尖）
  for (let i = 0; i < 18; i++) {
    const side = i % 3;
    const x = side === 0 ? R.minX - 40 - r() * 40 : side === 1 ? R.maxX + 40 + r() * 30 : R.minX + r() * (R.maxX - R.minX);
    const z = side === 2 ? R.maxZ + 40 + r() * 40 : R.minZ + 40 + r() * (R.maxZ - R.minZ - 40);
    if (side === 1 && z < 160) continue; // 東邊近 Hub／實驗室：唔放
    if (side === 2) continue; // 🌠 Issue #41：後面（北面）而家係 ⚔️ Godfall：唔放
    const h = 35 + r() * 45;
    const w = 10 + r() * 12;
    put(C, new THREE.ConeGeometry(w, h, 5), M.stoneDark, x, h / 2, z, 0, r() * 3, 0);
    put(C, new THREE.OctahedronGeometry(2 + r() * 2, 0), M.crystals[i % 3], x, h + 1, z, 0, 0, 0, false);
  }
}

// 北面（對住大道）：深色石牆 + 水晶城垛，中間留閘口
function northWall(C, M) {
  const z = R.minZ + 0.3;
  const segs = [[R.minX, STARFALL_GATE.x - 7.5], [STARFALL_GATE.x + 7.5, R.maxX]];
  for (const [a, b] of segs) {
    const len = b - a;
    put(C, new THREE.BoxGeometry(len, 4.2, 1.6), M.stone, (a + b) / 2, 2.1, z);
    put(C, new THREE.BoxGeometry(len, 0.25, 1.8), M.cyan, (a + b) / 2, 4.3, z, 0, 0, 0, false);
    for (let x = a + 1.5; x < b - 1; x += 4) {
      const g = new THREE.Group();
      prism(g, 0, 0, 0, 0.45, 1.6 + ((x * 7) % 3), (Math.round(x) % 2) ? M.violet : M.cyan);
      g.position.set(x, 4.3, z);
      C.add(g);
    }
  }
}

// 🌙 閘門：兩條黑曜石柱（頂有水晶）+ 拱 + 頂上月牙同星（Boss 牌掛喺 beamY 10.6）
function gate(C, scene, updates, M) {
  const { x, z } = STARFALL_GATE;
  for (const s of [-1, 1]) {
    const px = x + s * 7.2;
    put(C, new THREE.BoxGeometry(4, 1.4, 4), M.stoneLight, px, 0.7, z);
    put(C, new THREE.BoxGeometry(3, 9, 3), M.stone, px, 5.8, z);
    put(C, new THREE.BoxGeometry(0.35, 7, 0.2), M.cyan, px, 5.8, z - 1.55, 0, 0, 0, false);
    put(C, new THREE.BoxGeometry(3.6, 0.8, 3.6), M.stoneLight, px, 10.4, z);
    const g = new THREE.Group();
    prism(g, 0, 0, 0, 1.1, 5, s < 0 ? M.cyan : M.violet);
    prism(g, s * 1.2, 0, 0.4, 0.6, 3, M.violet, 0, -s * 0.4);
    prism(g, -s * 0.9, 0, -0.6, 0.5, 2.4, M.cyan, 0.3, s * 0.3);
    g.position.set(px, 10.8, z);
    C.add(g);
    addCollider(px, z, 2.2);
  }
  put(C, new THREE.BoxGeometry(18, 1.2, 3), M.stone, x, 10.0, z);
  put(C, new THREE.BoxGeometry(18.4, 0.25, 3.2), M.cyan, x, 10.7, z, 0, 0, 0, false);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.4, 8, 32, PI), M.violet);
  arch.position.set(x, 3.6, z - 1.6);
  C.add(arch);
  // 月牙 + 星（喺 Boss 牌上面）
  const moon = new THREE.Group();
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.7, 10, 40, PI * 1.25), M.white);
  crescent.rotation.z = PI * 0.62;
  moon.add(crescent);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), M.starGold);
  star.position.set(0.8, 0.5, 0);
  moon.add(star);
  moon.position.set(x, 22, z + 0.4);
  scene.add(moon);
  updates.push((t) => {
    moon.rotation.y = Math.sin(t * 0.5) * 0.4;
    star.rotation.y = t * 2;
  });
}

// Boss 後面：一個大石拱 + 大月牙 + 一圈星
function moonArch(C, x, z, M) {
  const g = new THREE.Group();
  const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    g.add(mesh);
  };
  // 🌠 Issue #41：月牙石拱而家係去 ⚔️ Godfall 嘅門口 → 底座變薄石板（行得過），淨係兩條柱撞到
  add(new THREE.BoxGeometry(22, 0.16, 6), M.stone, 0, 0.08, 1);
  add(new THREE.BoxGeometry(4, 0.05, 6.2), M.cyan, 0, 0.18, 1);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(4.2, 1.2, 4.2), M.stoneLight, s * 9, 0.6, 1);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(3, 20, 3), M.stone, s * 9, 10, 1);
    add(new THREE.BoxGeometry(0.3, 18, 0.2), M.cyan, s * 9, 10, -0.55);
  }
  add(new THREE.TorusGeometry(9, 1.2, 8, 40, PI), M.stoneLight, 0, 20, 1);
  add(new THREE.TorusGeometry(6, 1.6, 12, 48, PI * 1.25), M.white, 0, 16, 1, 0, 0, PI * 0.62); // 大月牙
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI;
    add(new THREE.OctahedronGeometry(0.7 + (i % 3) * 0.3, 0), i % 2 ? M.starGold : M.white, Math.cos(a) * 12, 20 + Math.sin(a) * 12, 1);
  }
  g.position.set(x, 0, z);
  C.add(g);
  for (const s of [-1, 1]) addCollider(x + s * 9, z + 1, 2.2);
}

// ⭐ 星座光環：一個幼環 + 入面幾粒星（連住條線）
function constellationRing(rad, r) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(rad, 0.09, 6, 64), glow(0x9fe6ff, 2)));
  g.add(new THREE.Mesh(new THREE.TorusGeometry(rad * 1.08, 0.04, 4, 64), glow(0xd1b3ff, 2)));
  const pts = [];
  const n = 6 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * PI * 2;
    const rr = rad * (0.15 + r() * 0.7);
    pts.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0));
  }
  pts.sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
  const starM = glow(0xfff6d6, 2.4);
  for (const p of pts) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 + r() * 0.2, 0), starM);
    s.position.copy(p);
    g.add(s);
  }
  const seg = [];
  for (let i = 0; i < pts.length - 1; i++) seg.push(pts[i], pts[i + 1]);
  seg.push(pts[pts.length - 1], pts[Math.floor(pts.length / 2)]);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(lines);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0x6f8cff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(rad * 2.6);
  g.add(halo);
  return g;
}

// ☄️ 流星：每個大坑輪流有一粒流星由天上斜斜飛落嚟撞落去（光頭 + 長尾 + 撞地閃光、衝擊波、火花）
// 仲有幾粒淨係喺天上劃過嘅流星（唔落地）
function meteors(scene, updates) {
  const bTex = beamTexture();
  const list = STAR_CRATERS.map((c, i) => {
    const g = new THREE.Group();
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), glow(0xffffff, 3));
    g.add(head);
    const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: [0x9fe6ff, 0xd1b3ff, 0xffc4f0][i % 3], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glowS.scale.setScalar(9);
    g.add(glowS);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 1.0, 34, 10, 1, true), additive([0xbfefff, 0xe1ccff, 0xffd6f5][i % 3], 0.7, { map: bTex }));
    tail.position.y = 17; // 尾向上（之後成組轉向流星飛嚟嘅方向）
    g.add(tail);
    g.visible = false;
    scene.add(g);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.6, 40), additive(0xcff4ff, 0.9));
    ring.rotation.x = -PI / 2;
    ring.position.set(c.x, 0.3, c.z);
    ring.visible = false;
    scene.add(ring);
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0xe9fbff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    flash.position.set(c.x, 2, c.z);
    flash.visible = false;
    scene.add(flash);
    // 火花
    const SP = 24;
    const sp = new Float32Array(SP * 3);
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sparks = new THREE.Points(sgeo, new THREE.PointsMaterial({ color: 0xe0f7ff, size: 0.7, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sparks.frustumCulled = false;
    sparks.visible = false;
    scene.add(sparks);
    const dirA = i * 1.9 + 0.4; // 由邊個方向飛落嚟
    const from = new THREE.Vector3(c.x + Math.cos(dirA) * 70, 120, c.z + Math.sin(dirA) * 70);
    const to = new THREE.Vector3(c.x, 0.8, c.z);
    // 尾巴指返去流星嚟嘅方向
    const dir = from.clone().sub(to).normalize();
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return { c, g, ring, flash, sparks, sp, sgeo, from, to, period: 7 + i * 1.3, phase: i * 2.1, seeds: Array.from({ length: SP }, (_, k) => [Math.cos(k * 2.4), Math.sin(k * 2.4), 0.5 + ((k * 37) % 10) / 10]) };
  });
  const FALL = 1.3;
  updates.push((t) => {
    for (const m of list) {
      const k = (t + m.phase) % m.period;
      if (k < FALL) {
        const f = k / FALL;
        m.g.visible = true;
        m.g.position.lerpVectors(m.from, m.to, f * f * 0.3 + f * 0.7);
      } else m.g.visible = false;
      const after = k - FALL; // 撞咗幾耐
      const on = after >= 0 && after < 1.6;
      m.ring.visible = m.flash.visible = m.sparks.visible = on;
      if (on) {
        const e = after / 1.6;
        m.ring.scale.setScalar(1 + e * m.c.r * 1.6);
        m.ring.material.opacity = 0.9 * (1 - e);
        m.flash.scale.setScalar(26 * (1 - e) + 4);
        m.flash.material.opacity = Math.max(0, 1 - e * 1.6);
        for (let i = 0; i < m.seeds.length; i++) {
          const [cx, sz, sp] = m.seeds[i];
          m.sp[i * 3] = m.c.x + cx * e * 9 * sp;
          m.sp[i * 3 + 1] = 0.5 + Math.sin(e * PI) * 6 * sp;
          m.sp[i * 3 + 2] = m.c.z + sz * e * 9 * sp;
        }
        m.sgeo.attributes.position.needsUpdate = true;
        m.sparks.material.opacity = 1 - e;
      }
    }
  });
  // 天上劃過嘅流星（唔落地）
  const sky = Array.from({ length: 7 }, (_, i) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.6, 30, 6, 1, true), additive(0xe8f7ff, 0.8, { map: bTex }));
    s.visible = false;
    scene.add(s);
    const a = i * 0.9;
    const y = 70 + (i % 4) * 14;
    const from = new THREE.Vector3(R.minX + ((i * 37) % 120), y, R.minZ + ((i * 61) % 170));
    const dir = new THREE.Vector3(Math.cos(a), -0.35, Math.sin(a)).normalize();
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
    return { s, from, dir, period: 3.5 + (i % 3) * 1.7, phase: i * 1.3 };
  });
  updates.push((t) => {
    for (const m of sky) {
      const k = (t + m.phase) % m.period;
      m.s.visible = k < 0.9;
      if (m.s.visible) m.s.position.copy(m.from).addScaledVector(m.dir, k * 90);
    }
  });
}
