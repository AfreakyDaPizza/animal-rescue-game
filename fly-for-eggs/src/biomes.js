// ☁️ 生態區（通用）：每區一疊浮雲（越高越遠）、雲上出蛋（越高越稀有）、頂雲 = Boss 竇、去下一區嘅閘（要 Jump Power）
// Biome 1 🌳 Forest、2 🏜️ Dusty Dunes、3 🍄 The Hollow；美術喺 forest.js／dunes.js／hollow.js
// ⚡ 手機：每區全部唔郁嘅嘢（雲、島、樹、招牌框）焊做幾舊；離鏡頭太遠（上下）嘅區成區收埋
import * as THREE from 'three';
import { BIOMES, BIOME_CLOUDS, BIOME_ODDS, GATE_ABOVE, EGG_SPAWN_SECONDS, EGG_STAY_SECONDS } from './data/balance.js';
import { box, mat, makeSign, mergeStatic, polar, rand } from './kit.js';
import { addPlatform } from './world.js';
import { makeEgg, makeBeam, rollRarity, rollEggKg } from './eggs.js';
import { luckyOdds } from './boosts.js';
import { cloudGeometry, cloudMat, forestTop, lionDen } from './forest.js';
import { DUNES_CLOUD_STYLE, dunesTop, pharaohTemple, dunesGate, dunesSky, DUNES_PARTICLES } from './dunes.js';
import { HOLLOW_CLOUD_STYLE, hollowTop, wardenGrove, hollowGate, hollowSky, HOLLOW_PARTICLES } from './hollow.js';
import { ABYSS_CLOUD_STYLE, abyssTop, leviathanPalace, abyssGate, abyssSky, ABYSS_PARTICLES } from './abyss.js';
import { FROSTY_CLOUD_STYLE, frostyTop, yetiThrone, frostyGate, frostySky, FROSTY_PARTICLES } from './frosty.js';
import { MOLTEN_CLOUD_STYLE, moltenTop, colossusCrater, moltenGate, moltenSky, MOLTEN_PARTICLES } from './molten.js';
import { TOXIC_CLOUD_STYLE, toxicTop, dragonLair, toxicGate, toxicSky, TOXIC_PARTICLES } from './toxic.js';
import { PEAKS_CLOUD_STYLE, peaksTop, wyvernAerie, peaksGate, peaksSky, PEAKS_PARTICLES } from './dragonPeaks.js';
import { MIDAS_CLOUD_STYLE, midasTop, midasHoard, midasGate, midasSky, MIDAS_PARTICLES } from './dragonMidas.js';

// 每區嘅美術
const ART = {
  forest: { cloud: {}, top: forestTop, bossTop: lionDen, signBg: '#1b5e20', signEdge: '#b9f6ca', particles: { color: 0x9ccc65, size: 0.35, count: 160, drift: 'fall' } },
  dunes: { cloud: DUNES_CLOUD_STYLE, top: dunesTop, bossTop: pharaohTemple, gate: dunesGate, sky: dunesSky, signBg: '#8d5a1e', signEdge: '#ffe0a3', particles: DUNES_PARTICLES },
  hollow: { cloud: HOLLOW_CLOUD_STYLE, top: hollowTop, bossTop: wardenGrove, gate: hollowGate, sky: hollowSky, signBg: '#311b92', signEdge: '#b388ff', particles: HOLLOW_PARTICLES },
  abyss: { cloud: ABYSS_CLOUD_STYLE, top: abyssTop, bossTop: leviathanPalace, gate: abyssGate, sky: abyssSky, signBg: '#0d3b66', signEdge: '#80deea', particles: ABYSS_PARTICLES, isle: 0xe8d9a8, beam: 0x4dd0e1 },
  frosty: { cloud: FROSTY_CLOUD_STYLE, top: frostyTop, bossTop: yetiThrone, gate: frostyGate, sky: frostySky, signBg: '#1565c0', signEdge: '#e3f2fd', particles: FROSTY_PARTICLES, isle: 0xf4f9ff, beam: 0xb3e5fc },
  molten: { cloud: MOLTEN_CLOUD_STYLE, top: moltenTop, bossTop: colossusCrater, gate: moltenGate, sky: moltenSky, signBg: '#4a0e00', signEdge: '#ffab40', particles: MOLTEN_PARTICLES, isle: 0x3d3330, beam: 0xff6d00 },
  toxic: { cloud: TOXIC_CLOUD_STYLE, top: toxicTop, bossTop: dragonLair, gate: toxicGate, sky: toxicSky, signBg: '#1b3d0a', signEdge: '#b2ff59', particles: TOXIC_PARTICLES, isle: 0x4a4632, beam: 0x76ff03 },
  peaks: { cloud: PEAKS_CLOUD_STYLE, top: peaksTop, bossTop: wyvernAerie, gate: peaksGate, sky: peaksSky, signBg: '#263245', signEdge: '#9fe8ff', particles: PEAKS_PARTICLES, isle: 0x808897, beam: 0x40c4ff },
  midas: { cloud: MIDAS_CLOUD_STYLE, top: midasTop, bossTop: midasHoard, gate: midasGate, sky: midasSky, signBg: '#6d4c00', signEdge: '#ffe57f', particles: MIDAS_PARTICLES, isle: 0xfbf6ea, beam: 0xffc400 },
};
const cloudMats = new Map();
function cloudMatFor(style) {
  if (!style.emissive) return cloudMat;
  if (!cloudMats.has(style.emissive)) cloudMats.set(style.emissive, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, emissive: style.emissive, emissiveIntensity: 0.5 }));
  return cloudMats.get(style.emissive);
}

// 鎖住嘅閘（下一區未做／未夠 Jump Power）：大拱門 + 光幕 + 招牌
function plainGate(p, color) {
  const st = mat(color, { flat: true });
  box(p, 1.4, 7, 1.4, st, -3, 3.5, 0);
  box(p, 1.4, 7, 1.4, st, 3, 3.5, 0);
  box(p, 8, 1.4, 1.6, st, 0, 7.4, 0);
}

export function createBiomes(scene) {
  const W = { list: [], openUpTo: 0 };
  let prevTop = null;
  BIOMES.forEach((def, b) => {
    const layout = BIOME_CLOUDS[def.id];
    const art = ART[def.id];
    // 呢區未做：喺上一區頂放個「Coming soon」閘就停
    if (!layout || !def.open) {
      if (prevTop) W.list[W.list.length - 1].nextGate = buildGate(scene, W.list[W.list.length - 1], def, b, prevTop, null);
      prevTop = null;
      return;
    }
    const B = { def, b, art, group: new THREE.Group(), clouds: [], eggs: [], spawnT: 1 + b, gate: null, nextGate: null, y0: layout[0].y, y1: layout[layout.length - 1].y };
    scene.add(B.group);
    const stat = new THREE.Group();
    const cm = cloudMatFor(art.cloud);
    layout.forEach((c, i) => {
      const p = polar(c.angle, c.dist);
      const R = c.size;
      const g = new THREE.Group();
      g.position.set(p.x, c.y, p.z);
      const cloud = new THREE.Mesh(cloudGeometry(R, b * 50 + i + 1, art.cloud), cm);
      cloud.position.y = -0.9;
      cloud.castShadow = true;
      g.add(cloud);
      art.top(g, R, i, layout.length);
      if (i === layout.length - 1) art.bossTop(g, R);
      const sign = makeSign([{ text: `${def.emoji} ${i + 1}`, size: 74 }], { w: 1.8, h: 1.1, bg: art.signBg, border: art.signEdge, px: 256 });
      sign.position.set(0, 2.2, R * 0.86);
      g.add(sign);
      box(g, 0.15, 1.7, 0.15, mat(0x5d4037), 0, 0.85, R * 0.84);
      stat.add(g);
      // 🐛 Issue #41：以前淨係島頂（0.86 R）先企得；雲嘅棉花伸出去成 1.2 R → 企喺棉花上面其實當半空，跳就用咗一次 Jumps
      const plat = addPlatform({ x: p.x, z: p.z, r: R * 1.2, top: c.y, kind: 'cloud', ref: i, biome: b });
      B.clouds.push({ i, x: p.x, z: p.z, y: c.y, R, plat, egg: null });
    });
    if (art.sky) art.sky(stat, B.y0, B.y1);
    mergeStatic(stat);
    B.group.add(stat);
    const top = B.clouds[B.clouds.length - 1];
    B.home = new THREE.Vector3(top.x, top.y, top.z);
    // 去呢區嘅閘（喺上一區頂）
    if (prevTop) B.gate = buildGate(scene, W.list[W.list.length - 1], def, b, prevTop, art.gate);
    // 粒子：沙／孢子／樹葉
    B.particles = makeParticles(art.particles, B.y0 - 10, B.y1 + 10);
    B.group.add(B.particles);
    W.list.push(B);
    prevTop = top;
  });
  // 🐦 Forest 嘅雀仔
  const F = W.list[0];
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, -0.9, 0.25, -0.1, 0, 0, -0.2, 0, 0, 0.3, 0.9, 0.25, -0.1, 0, 0, -0.2], 3));
  birdGeo.computeVertexNormals();
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x37474f, side: THREE.DoubleSide }), 14);
  birds.frustumCulled = false;
  F.group.add(birds);
  F.birds = { mesh: birds, list: Array.from({ length: 14 }, (_, k) => ({ r: rand(25, 60), y: rand(20, 110), sp: rand(0.15, 0.3) * (k % 2 ? 1 : -1), a: rand(0, 6.28), flap: rand(0, 6) })) };
  // 唔郁嘅細雲（Forest 裝飾）
  const deco = new THREE.Group();
  for (let k = 0; k < 16; k++) {
    const p = polar(rand(0, 360), rand(55, 110));
    const c = new THREE.Mesh(cloudGeometry(rand(5, 10), 100 + k), cloudMat);
    c.position.set(p.x, rand(25, 140), p.z);
    deco.add(c);
  }
  mergeStatic(deco);
  F.group.add(deco);
  return W;
}

// 閘：喺 below（下面嗰區）最高嗰朵雲再高 GATE_ABOVE 米，自己一朵細雲（企得，休息站）
function buildGate(scene, below, def, b, prevTop, gateArt) {
  const gp = polar(below.def.id === 'forest' ? 0 : b * 77, 30);
  const y = prevTop.y + GATE_ABOVE;
  const g = new THREE.Group();
  g.position.set(gp.x, y, gp.z);
  const style = ART[def.id]?.cloud || DUNES_CLOUD_STYLE;
  const c = new THREE.Mesh(cloudGeometry(7, 40 + b, style), cloudMatFor(style));
  c.position.y = -0.9;
  g.add(c);
  const d = new THREE.Group();
  const isle = new THREE.Mesh(new THREE.CylinderGeometry(6, 5, 0.8, 16), mat(ART[def.id]?.isle ?? (def.id === 'hollow' ? 0x3f6b3a : def.id === 'dunes' ? 0xf2d49b : 0x90a4ae), { flat: true }));
  isle.position.y = -0.4;
  d.add(isle);
  if (gateArt) gateArt(d);
  else plainGate(d, 0x546e7a);
  mergeStatic(d);
  g.add(d);
  const barrier = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 7), new THREE.MeshBasicMaterial({ color: ART[def.id]?.beam ?? (def.id === 'hollow' ? 0xb388ff : 0xffab40), transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  barrier.position.y = 3.6;
  g.add(barrier);
  const sign = makeSign([{ text: `${def.emoji} ${def.name}`, size: 60 }, { text: `🔒 Needs ⚡ ${def.needJump} Jump Power`, size: 38, color: '#ffe082' }, { text: def.open ? 'Fill your ⚡ on the trampoline!' : 'Coming in a later update!', size: 30, color: '#ffcc80' }], { w: 6, h: 2.4, bg: '#3e2723', border: '#ffcc80' });
  sign.position.set(0, 12.2, 0);
  g.add(sign);
  g.rotation.y = Math.atan2(prevTop.x - gp.x, prevTop.z - gp.z);
  below.group.add(g);
  // 光頂：鎖住嗰陣你飛唔上去（main.js 用 ceil）
  const roof = new THREE.Mesh(new THREE.RingGeometry(8, 110, 48, 1), new THREE.MeshBasicMaterial({ color: ART[def.id]?.beam ?? (def.id === 'hollow' ? 0xb388ff : 0xffcc80), transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  roof.rotation.x = -Math.PI / 2;
  roof.position.set(gp.x, y + 9, gp.z);
  below.group.add(roof);
  addPlatform({ x: gp.x, z: gp.z, r: 8, top: y, kind: 'gate', ref: b });
  return { def, b, g, barrier, sign, roof, x: gp.x, y, z: gp.z, ceil: y + 9, open: false };
}

function makeParticles({ color, size, count }, y0, y1) {
  const pos = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(5, 70);
    pos[k * 3] = Math.cos(a) * r;
    pos[k * 3 + 1] = rand(y0, y1);
    pos[k * 3 + 2] = Math.sin(a) * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.85, depthWrite: false }));
  p.frustumCulled = false;
  p.userData.range = [y0, y1];
  return p;
}

// 呢區開咗未（夠 Jump Power）
export const biomeUnlocked = (B, jumpPower) => B.b === 0 || jumpPower >= B.def.needJump;

// 出蛋：未夠 maxEggs 就搵一朵冇蛋嘅雲
export function spawnEgg(B, cloudIndex = -1, rarity = null) {
  const free = B.clouds.filter((c) => !c.egg);
  if (!free.length && cloudIndex < 0) return null;
  const c = cloudIndex >= 0 ? B.clouds[cloudIndex] : free[Math.floor(Math.random() * free.length)];
  if (c.egg) removeEgg(B, c.egg);
  const rar = rarity || rollRarity(luckyOdds(BIOME_ODDS[B.def.id](c.i))); // 🍀 Egg Luck／✨ Divine 加成（boosts.js）
  const g = new THREE.Group();
  const a = rand(0, Math.PI * 2);
  const r = rand(0, c.R * 0.3);
  g.position.set(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r);
  const egg = makeEgg(rar, 0.55);
  g.add(egg);
  const beam = makeBeam(rar, 12 + Math.min(c.i, 10) * 2);
  g.add(beam);
  B.group.add(g);
  const e = { B, cloud: c, rarity: rar, biome: B.def.id, g, egg, beam, born: performance.now() / 1000, ...rollEggKg(rar, B.def.id) };
  c.egg = e;
  B.eggs.push(e);
  return e;
}
export function removeEgg(B, e) {
  e.g.removeFromParent();
  e.beam.geometry.dispose();
  e.cloud.egg = null;
  B.eggs = B.eggs.filter((x) => x !== e);
}
// 🌗 日夜轉：全部蛋換過一批新嘅
export function refreshEggs(W, jumpPower) {
  for (const B of W.list) {
    for (const e of [...B.eggs]) removeEgg(B, e);
    if (!biomeUnlocked(B, jumpPower)) continue;
    for (let k = 0; k < B.def.maxEggs; k++) spawnEgg(B);
    B.spawnT = EGG_SPAWN_SECONDS;
  }
}
export const allEggs = (W) => W.list.flatMap((B) => B.eggs);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _p = new THREE.Vector3();
// 每格：出蛋、蛋轉、閘、粒子、雀；viewY = 鏡頭高度（太遠嘅區收埋）
export function updateBiomes(W, t, dt, { paused = false, viewY = 0, jumpPower = 0 } = {}) {
  for (const B of W.list) {
    const unlocked = biomeUnlocked(B, jumpPower);
    B.group.visible = viewY > B.y0 - 170 && viewY < B.y1 + 200;
    if (!paused && unlocked) {
      B.spawnT -= dt;
      if (B.spawnT <= 0) {
        B.spawnT = EGG_SPAWN_SECONDS;
        if (B.eggs.length < B.def.maxEggs) spawnEgg(B);
      }
      for (const e of [...B.eggs]) if (t - e.born > EGG_STAY_SECONDS) removeEgg(B, e);
    }
    for (const G of [B.gate, B.nextGate]) {
      if (!G) continue;
      G.open = G.def.open && jumpPower >= G.def.needJump;
      G.barrier.visible = !G.open;
      G.roof.visible = !G.open;
      G.barrier.material.opacity = 0.25 + Math.sin(t * 2) * 0.1;
      G.roof.material.opacity = 0.08 + Math.sin(t * 1.5) * 0.04;
    }
    if (!B.group.visible) continue;
    for (const e of B.eggs) {
      e.egg.rotation.y = t * 1.2;
      e.egg.position.y = 0.15 + Math.abs(Math.sin(t * 2 + e.cloud.i)) * 0.25;
      if (e.egg.userData.ring) e.egg.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.1);
      e.beam.material.opacity = 0.2 + Math.sin(t * 2.5 + e.cloud.i) * 0.08;
    }
    const pp = B.particles.geometry.attributes.position;
    const [y0, y1] = B.particles.userData.range;
    const drift = B.art.particles.drift;
    for (let k = 0; k < pp.count; k++) {
      let y = pp.getY(k);
      if (drift === 'fall') y -= dt * (0.8 + (k % 5) * 0.2);
      else if (drift === 'rise') y += dt * (0.6 + (k % 5) * 0.15);
      else {
        // 沙捲：圍住中間轉
        const x = pp.getX(k);
        const z = pp.getZ(k);
        const a = dt * (0.25 + (k % 4) * 0.05);
        pp.setX(k, x * Math.cos(a) - z * Math.sin(a));
        pp.setZ(k, x * Math.sin(a) + z * Math.cos(a));
        y += Math.sin(t + k) * dt * 0.8;
      }
      if (y < y0) y = y1;
      if (y > y1) y = y0;
      pp.setY(k, y);
      if (drift !== 'swirl') pp.setX(k, pp.getX(k) + Math.sin(t + k) * dt * 0.5);
    }
    pp.needsUpdate = true;
  }
  const F = W.list[0];
  if (F.group.visible) {
    const Bd = F.birds;
    Bd.list.forEach((b, k) => {
      b.a += b.sp * dt;
      _p.set(Math.cos(b.a) * b.r, b.y + Math.sin(t * 0.5 + k) * 2, Math.sin(b.a) * b.r);
      _e.set(0, -b.a + (b.sp > 0 ? 0 : Math.PI), 0);
      _q.setFromEuler(_e);
      _s.set(1, 0.6 + Math.abs(Math.sin(t * 8 + b.flap)) * 0.6, 1);
      _m.compose(_p, _q, _s);
      Bd.mesh.setMatrixAt(k, _m);
    });
    Bd.mesh.instanceMatrix.needsUpdate = true;
  }
}

// 最近嘅蛋（拎得到）
export function nearestEgg(W, pos, maxD = 2.6) {
  let best = null;
  let bd = maxD;
  for (const B of W.list) {
    if (pos.y < B.y0 - 20 || pos.y > B.y1 + 20) continue;
    for (const e of B.eggs) {
      const d = Math.hypot(pos.x - e.g.position.x, pos.z - e.g.position.z);
      if (d < bd && Math.abs(pos.y - e.g.position.y) < 2.5) {
        bd = d;
        best = e;
      }
    }
  }
  return best;
}

// 而家喺邊一區（高度）
export function biomeAt(W, y) {
  let cur = null;
  for (const B of W.list) if (y >= B.y0 - 25) cur = B;
  return y < 6 ? null : cur || W.list[0];
}
