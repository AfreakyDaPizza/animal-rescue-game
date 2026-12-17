// 🌳 Biome 1 Forest：Hub 上面 8 朵浮雲（越高越遠），雲上有草、樹、菇、藤；蛋喺雲上出（越高越稀有）
// 頂上：Tree Lion 嘅竇；再上面：去 Biome 2 嘅閘（要 Jump Power，第 1 階段鎖住）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BIOMES, FOREST_CLOUDS, FOREST_EGG_ODDS, EGG_SPAWN_SECONDS, EGG_STAY_SECONDS } from './data/balance.js';
import { box, cyl, mat, makeSign, mergeStatic, polar, rand } from './kit.js';
import { addPlatform } from './world.js';
import { makeEgg, makeBeam, rollRarity } from './eggs.js';

const BIOME = BIOMES[0];

// ☁️ 一朵雲：好多粒「棉花」焊埋一舊（一個 draw call）
function cloudGeometry(R, seed) {
  const parts = [];
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const n = 9 + Math.floor(R);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
    const rr = R * (0.55 + rnd() * 0.4);
    const size = R * (0.32 + rnd() * 0.22);
    const g = new THREE.IcosahedronGeometry(size, 1);
    g.scale(1, 0.62, 1);
    g.translate(Math.cos(a) * rr, -size * 0.35 - rnd() * 0.6, Math.sin(a) * rr);
    parts.push(g);
  }
  for (let i = 0; i < 4; i++) {
    const g = new THREE.IcosahedronGeometry(R * (0.45 + rnd() * 0.2), 1);
    g.scale(1, 0.55, 1);
    g.translate((rnd() - 0.5) * R * 0.6, -R * 0.35, (rnd() - 0.5) * R * 0.6);
    parts.push(g);
  }
  const geo = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  // 底部淡藍、頂白：寫落頂點顏色
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = Math.min(1, Math.max(0, (pos.getY(i) + R * 0.8) / (R * 0.8)));
    col[i * 3] = 0.78 + 0.22 * k;
    col[i * 3 + 1] = 0.85 + 0.15 * k;
    col[i * 3 + 2] = 0.97 + 0.03 * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
const cloudMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, emissive: 0xc8dcf0, emissiveIntensity: 0.45 }); // 有少少自己光：底部唔會黑到似石頭

// 方塊樹
function tree(parent, x, y, z, s = 1, kind = 0) {
  const trunk = mat(0x6d4c41);
  const L = [mat(0x2e7d32), mat(0x43a047), mat(0x66bb6a), mat(0x81c784)];
  box(parent, 0.7 * s, 2.6 * s, 0.7 * s, trunk, x, y + 1.3 * s, z);
  if (kind === 0) {
    box(parent, 3 * s, 2 * s, 3 * s, L[0], x, y + 3.2 * s, z);
    box(parent, 2 * s, 1.4 * s, 2 * s, L[1], x, y + 4.8 * s, z);
  } else if (kind === 1) {
    // 松樹
    for (let i = 0; i < 3; i++) box(parent, (2.8 - i * 0.8) * s, 1 * s, (2.8 - i * 0.8) * s, L[i % 2], x, y + (2.6 + i * 1) * s, z);
  } else {
    // 圓頂大樹 + 蘋果
    box(parent, 3.4 * s, 2.4 * s, 3.4 * s, L[2], x, y + 3.4 * s, z);
    for (let i = 0; i < 4; i++) box(parent, 0.35 * s, 0.35 * s, 0.35 * s, mat(0xe53935), x + Math.cos(i * 1.6) * 1.75 * s, y + 3 * s + (i % 2) * 0.6 * s, z + Math.sin(i * 1.6) * 1.75 * s);
  }
}

// 雲頂：草地島 + 裝飾
function islandTop(parent, R, i) {
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.7, 0.8, 18), mat(0x66bb6a, { flat: true }));
  grass.position.y = -0.4;
  grass.receiveShadow = true;
  parent.add(grass);
  const dirt = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.3, R * 0.5, 12), mat(0x8d6e63, { flat: true }));
  dirt.position.y = -0.8 - R * 0.25;
  parent.add(dirt);
  // 樹（避開中間，留位企同出蛋）
  const nTrees = i === 7 ? 0 : 1 + (i % 3);
  for (let k = 0; k < nTrees; k++) {
    const a = (k / nTrees) * Math.PI * 2 + i;
    tree(parent, Math.cos(a) * R * 0.62, 0, Math.sin(a) * R * 0.62, 0.55 + (i % 2) * 0.15, (i + k) % 3);
  }
  // 花、菇、石
  const fl = [mat(0xff80ab), mat(0xfff176), mat(0xffffff), mat(0xb388ff)];
  const stem = mat(0x2e7d32);
  for (let k = 0; k < 10; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(R * 0.35, R * 0.8);
    box(parent, 0.06, 0.4, 0.06, stem, Math.cos(a) * r, 0.2, Math.sin(a) * r, { shadow: false });
    box(parent, 0.24, 0.1, 0.24, fl[k % 4], Math.cos(a) * r, 0.42, Math.sin(a) * r, { shadow: false, ry: k });
  }
  for (let k = 0; k < 2; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(R * 0.4, R * 0.75);
    cyl(parent, 0.08, 0.1, 0.5, mat(0xfff8e1), Math.cos(a) * r, 0.25, Math.sin(a) * r, 6);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(k ? 0xe53935 : 0xff9800));
    cap.position.set(Math.cos(a) * r, 0.48, Math.sin(a) * r);
    parent.add(cap);
  }
  // 掛落嚟嘅藤
  const vine = mat(0x388e3c);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + i * 0.5;
    const len = rand(1.5, 4);
    box(parent, 0.18, len, 0.18, vine, Math.cos(a) * R * 0.8, -0.8 - len / 2, Math.sin(a) * R * 0.8, { shadow: false });
    box(parent, 0.4, 0.3, 0.4, mat(0x66bb6a), Math.cos(a) * R * 0.8, -0.8 - len, Math.sin(a) * R * 0.8, { shadow: false });
  }
}

// 🦁 Tree Lion 嘅竇（最高嗰朵雲）：大樹樁拱門
function lionDen(parent, R) {
  const bark = mat(0x5d4037, { flat: true });
  const moss = mat(0x7cb342, { flat: true });
  for (let k = 0; k < 10; k++) {
    const a = Math.PI * 0.25 + (k / 9) * Math.PI * 1.5;
    const h = 2.5 + Math.sin(k * 1.7) * 1.2 + (k % 2) * 1.2;
    box(parent, 1.4, h, 1.4, bark, Math.cos(a) * R * 0.72, h / 2, Math.sin(a) * R * 0.72, { ry: a });
    box(parent, 1.5, 0.3, 1.5, moss, Math.cos(a) * R * 0.72, h + 0.1, Math.sin(a) * R * 0.72, { ry: a });
  }
  tree(parent, -R * 0.55, 0, R * 0.3, 1.1, 2);
  tree(parent, R * 0.4, 0, -R * 0.55, 1.0, 1);
  // 骨頭 + 蛋殼（偷蛋賊會好驚！）
  for (let k = 0; k < 5; k++) box(parent, 0.5, 0.2, 0.3, mat(0xfff8e1), rand(-2, 2), 0.1, rand(-2, 2), { ry: k });
}

export function createForest(scene) {
  const F = { group: new THREE.Group(), clouds: [], eggs: [], spawnT: 2, gate: null, birds: null, leaves: null, lionHome: null };
  scene.add(F.group);
  FOREST_CLOUDS.forEach((c, i) => {
    const p = polar(c.angle, c.dist);
    const R = c.size;
    const g = new THREE.Group();
    g.position.set(p.x, c.y, p.z);
    const cloud = new THREE.Mesh(cloudGeometry(R, i + 1), cloudMat);
    cloud.position.y = -0.9;
    cloud.castShadow = true;
    cloud.receiveShadow = true;
    g.add(cloud);
    const deco = new THREE.Group();
    islandTop(deco, R, i);
    if (i === FOREST_CLOUDS.length - 1) lionDen(deco, R);
    // 雲編號牌
    const sign = makeSign([{ text: `☁️ ${i + 1}`, size: 80 }], { w: 1.6, h: 1.1, bg: '#1b5e20', border: '#b9f6ca', px: 256 });
    sign.position.set(0, 2.2, R * 0.86);
    deco.add(sign);
    box(deco, 0.15, 1.7, 0.15, mat(0x5d4037), 0, 0.85, R * 0.84);
    mergeStatic(deco);
    g.add(deco);
    F.group.add(g);
    const plat = addPlatform({ x: p.x, z: p.z, r: R * 0.86, top: c.y, kind: 'cloud', ref: i });
    F.clouds.push({ i, x: p.x, z: p.z, y: c.y, R, g, plat, egg: null });
  });
  const top = F.clouds[F.clouds.length - 1];
  F.lionHome = new THREE.Vector3(top.x, top.y, top.z);

  // 🏜️ 下一個生態區嘅閘（鎖住）：頂雲再高啲、再遠啲嘅細雲
  const gp = polar(FOREST_CLOUDS[FOREST_CLOUDS.length - 1].angle + 40, 30);
  const gateY = top.y + 12;
  const gate = new THREE.Group();
  gate.position.set(gp.x, gateY, gp.z);
  const gc = new THREE.Mesh(cloudGeometry(7, 42), cloudMat);
  gc.position.y = -0.9;
  gate.add(gc);
  const gd = new THREE.Group();
  const sand = mat(0xffcc80, { flat: true });
  const sand2 = mat(0xe6a85c, { flat: true });
  const grassTop = new THREE.Mesh(new THREE.CylinderGeometry(6, 5, 0.8, 16), sand);
  grassTop.position.y = -0.4;
  gd.add(grassTop);
  box(gd, 1.4, 7, 1.4, sand2, -3, 3.5, 0);
  box(gd, 1.4, 7, 1.4, sand2, 3, 3.5, 0);
  box(gd, 8, 1.4, 1.6, sand2, 0, 7.4, 0);
  box(gd, 2, 1.2, 2, sand, 0, 8.6, 0, { ry: Math.PI / 4 });
  mergeStatic(gd);
  gate.add(gd);
  const barrier = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 6.6), new THREE.MeshBasicMaterial({ color: 0xffab40, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  barrier.position.y = 3.4;
  gate.add(barrier);
  const next = BIOMES[1];
  const gs = makeSign([{ text: `${next.emoji} ${next.name}`, size: 60 }, { text: `🔒 Needs ⚡ ${next.needJump} Jump Power`, size: 38, color: '#ffe082' }, { text: 'Coming in the next update!', size: 30, color: '#ffcc80' }], { w: 6, h: 2.4, bg: '#6d4c41', border: '#ffcc80' });
  gs.position.set(0, 10.6, 0);
  gate.add(gs);
  gate.rotation.y = Math.atan2(top.x - gp.x, top.z - gp.z);
  F.group.add(gate);
  addPlatform({ x: gp.x, z: gp.z, r: 6, top: gateY, kind: 'gate' });
  F.gate = { g: gate, barrier, x: gp.x, y: gateY, z: gp.z, sign: gs };

  // 🐦 雀仔（一個 InstancedMesh）+ 🍃 樹葉（Points）
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, -0.9, 0.25, -0.1, 0, 0, -0.2, 0, 0, 0.3, 0.9, 0.25, -0.1, 0, 0, -0.2], 3));
  birdGeo.computeVertexNormals();
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x37474f, side: THREE.DoubleSide }), 14);
  birds.frustumCulled = false;
  F.group.add(birds);
  F.birds = { mesh: birds, list: Array.from({ length: 14 }, (_, k) => ({ r: rand(25, 60), y: rand(20, 110), sp: rand(0.15, 0.3) * (k % 2 ? 1 : -1), a: rand(0, 6.28), flap: rand(0, 6) })) };
  const NL = 160;
  const lp = new Float32Array(NL * 3);
  for (let k = 0; k < NL; k++) {
    lp[k * 3] = rand(-50, 50);
    lp[k * 3 + 1] = rand(5, 120);
    lp[k * 3 + 2] = rand(-50, 50);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const leaves = new THREE.Points(lg, new THREE.PointsMaterial({ color: 0x9ccc65, size: 0.35, transparent: true, opacity: 0.85, depthWrite: false }));
  leaves.frustumCulled = false;
  F.group.add(leaves);
  F.leaves = leaves;
  // 唔郁嘅細雲（裝飾，企唔到）
  for (let k = 0; k < 16; k++) {
    const p = polar(rand(0, 360), rand(55, 110));
    const c = new THREE.Mesh(cloudGeometry(rand(5, 10), 100 + k), cloudMat);
    c.position.set(p.x, rand(25, 140), p.z);
    F.group.add(c);
  }
  return F;
}

// 出蛋：未夠 maxEggs 就搵一朵冇蛋嘅雲
export function spawnEgg(F, cloudIndex = -1, rarity = null) {
  const free = F.clouds.filter((c) => !c.egg);
  if (!free.length) return null;
  const c = cloudIndex >= 0 ? F.clouds[cloudIndex] : free[Math.floor(Math.random() * free.length)];
  if (c.egg) removeEgg(F, c.egg);
  const rar = rarity || rollRarity(FOREST_EGG_ODDS[c.i]);
  const g = new THREE.Group();
  const a = rand(0, Math.PI * 2);
  const r = rand(0, c.R * 0.3);
  g.position.set(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r);
  const egg = makeEgg(rar, 0.55);
  g.add(egg);
  const beam = makeBeam(rar, 12 + c.i * 2);
  g.add(beam);
  F.group.add(g);
  const e = { cloud: c, rarity: rar, biome: BIOME.id, g, egg, beam, born: performance.now() / 1000 };
  c.egg = e;
  F.eggs.push(e);
  return e;
}
export function removeEgg(F, e) {
  e.g.removeFromParent();
  e.beam.geometry.dispose();
  e.cloud.egg = null;
  F.eggs = F.eggs.filter((x) => x !== e);
}

// 每格：出蛋、蛋轉、雀飛、樹葉跌
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _p = new THREE.Vector3();
export function updateForest(F, t, dt, { paused = false } = {}) {
  if (!paused) {
    F.spawnT -= dt;
    if (F.spawnT <= 0) {
      F.spawnT = EGG_SPAWN_SECONDS;
      if (F.eggs.length < BIOME.maxEggs) spawnEgg(F);
    }
    // 太耐冇人拎：消失（第度再出）
    for (const e of [...F.eggs]) if (t - e.born > EGG_STAY_SECONDS && !e.held) removeEgg(F, e);
  }
  for (const e of F.eggs) {
    e.egg.rotation.y = t * 1.2;
    e.egg.position.y = 0.15 + Math.abs(Math.sin(t * 2 + e.cloud.i)) * 0.25;
    if (e.egg.userData.ring) e.egg.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.1);
    e.beam.material.opacity = 0.2 + Math.sin(t * 2.5 + e.cloud.i) * 0.08;
  }
  F.gate.barrier.material.opacity = 0.25 + Math.sin(t * 2) * 0.1;
  const B = F.birds;
  B.list.forEach((b, k) => {
    b.a += b.sp * dt;
    _p.set(Math.cos(b.a) * b.r, b.y + Math.sin(t * 0.5 + k) * 2, Math.sin(b.a) * b.r);
    _e.set(0, -b.a + (b.sp > 0 ? 0 : Math.PI), 0);
    _q.setFromEuler(_e);
    const f = 0.6 + Math.abs(Math.sin(t * 8 + b.flap)) * 0.6;
    _s.set(1, f, 1);
    _m.compose(_p, _q, _s);
    B.mesh.setMatrixAt(k, _m);
  });
  B.mesh.instanceMatrix.needsUpdate = true;
  const lp = F.leaves.geometry.attributes.position;
  for (let k = 0; k < lp.count; k++) {
    let y = lp.getY(k) - dt * (0.8 + (k % 5) * 0.2);
    if (y < 1) y = 120;
    lp.setY(k, y);
    lp.setX(k, lp.getX(k) + Math.sin(t + k) * dt * 0.6);
  }
  lp.needsUpdate = true;
}

// 最近嘅蛋（拎得到）
export function nearestEgg(F, pos, maxD = 2.6) {
  let best = null;
  let bd = maxD;
  for (const e of F.eggs) {
    if (e.held) continue;
    const d = Math.hypot(pos.x - e.g.position.x, pos.z - e.g.position.z);
    if (d < bd && Math.abs(pos.y - e.g.position.y) < 2.5) {
      bd = d;
      best = e;
    }
  }
  return best;
}
