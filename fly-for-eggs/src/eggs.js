// 🥚 蛋嘅樣（雲上、拎住、地塊都用）+ 孵出邊隻寵物
import * as THREE from 'three';
import { RARITIES, rarityOf, rarityIndex, BIOMES, EGG_KG, EGG_KG_BIOME, KG_MONEY_MIN, KG_MONEY_MAX, NY_PET_BONUS } from './data/balance.js';
import { PETS } from './data/pets.js';
import { eggGeometry } from './hub.js';

const texCache = new Map();
function eggTexture(r, pool) {
  if (pool) return festivalTexture(r);
  if (texCache.has(r.id)) return texCache.get(r.id);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = `#${r.egg.toString(16).padStart(6, '0')}`;
  g.fillRect(0, 0, 256, 256);
  const spot = `#${r.spots.toString(16).padStart(6, '0')}`;
  const tier = rarityIndex(r.id);
  // 越稀有花紋越多：斑點 → 條紋 → 星星
  for (let i = 0; i < 14 + tier * 4; i++) {
    g.fillStyle = spot;
    g.beginPath();
    g.ellipse(Math.random() * 256, 30 + Math.random() * 200, 8 + Math.random() * 14, 6 + Math.random() * 10, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  if (tier >= 2) {
    g.fillStyle = spot;
    for (const y of [90, 150]) g.fillRect(0, y, 256, 10 + tier * 2);
  }
  if (tier >= 3) {
    g.fillStyle = '#ffffff';
    g.font = '700 34px sans-serif';
    for (let i = 0; i < 8; i++) g.fillText('★', (i * 37) % 256, 60 + (i % 3) * 70);
  }
  if (r.divine) {
    // ✨ Divine：金色花紋帶 + 金星
    g.fillStyle = '#ffc400';
    for (const y of [40, 128, 210]) g.fillRect(0, y, 256, 6);
    g.font = '700 30px sans-serif';
    for (let i = 0; i < 10; i++) g.fillText('✦', (i * 53) % 256, 85 + (i % 2) * 85);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  texCache.set(r.id, t);
  return t;
}

// 🏮 節日蛋（🐉 Fly Event 🧧 Dragon Shop）：紅色 + 金色燈籠條紋 + 稀有度顏色嘅 ✦
function festivalTexture(r) {
  const key = `festival|${r.id}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = r.divine ? '#fff3c4' : '#c62828';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#ffc400';
  for (const y of [34, 124, 214]) g.fillRect(0, y, 256, 9);
  g.fillStyle = r.divine ? '#ff5252' : '#ffd740';
  for (let x = 0; x < 256; x += 32) {
    g.beginPath();
    g.moveTo(x, 124);
    g.lineTo(x + 16, 100);
    g.lineTo(x + 32, 124);
    g.fill();
  }
  g.font = '700 30px sans-serif';
  g.fillStyle = r.color;
  for (let i = 0; i < 8; i++) g.fillText('✦', (i * 37 + 8) % 256, 80 + (i % 2) * 96);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  texCache.set(key, t);
  return t;
}

const geoCache = new Map();
const matCache = new Map();
// 一隻蛋：高大約 2.5 × size 米；Rare 或以上會發光
export function makeEgg(rarity, size = 0.55, pool = null) {
  const r = rarityOf(rarity);
  const tier = rarityIndex(rarity);
  if (!geoCache.has(size)) geoCache.set(size, eggGeometry(size));
  const mk = pool ? `${r.id}|${pool}` : r.id;
  if (!matCache.has(mk)) {
    matCache.set(mk, new THREE.MeshStandardMaterial({ map: eggTexture(r, pool), roughness: 0.45, metalness: tier >= 4 ? 0.4 : 0.05, emissive: new THREE.Color(r.color), emissiveIntensity: r.divine ? 0.7 : tier >= 2 ? 0.12 + tier * 0.06 : 0 }));
  }
  const g = new THREE.Group();
  const m = new THREE.Mesh(geoCache.get(size), matCache.get(mk));
  m.castShadow = true;
  g.add(m);
  if (tier >= 1) {
    // 光圈（稀有度顏色）
    const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 1.5, size * 0.07, 6, 32), new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = size * 0.2;
    g.add(ring);
    g.userData.ring = ring;
  }
  if (r.divine) {
    // ✨ Divine：頭頂金光環 + 兩邊細天使翼
    const gold = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffd740, emissiveIntensity: 2.2 });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(size * 0.55, size * 0.07, 6, 28), gold);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = size * 2.95;
    g.add(halo);
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xfffdf2, emissive: 0xfff3b0, emissiveIntensity: 0.6, side: THREE.DoubleSide });
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(size * (0.9 - k * 0.2), size * 0.08, size * 0.28), wingMat);
        f.position.set(sd * (size * 0.95 + k * size * 0.08), size * (1.55 - k * 0.22), -size * 0.1);
        f.rotation.set(0, 0, sd * (0.55 - k * 0.25));
        g.add(f);
      }
    }
  }
  g.userData.egg = m;
  g.userData.rarity = rarity;
  g.userData.h = size * 2.5;
  return g;
}

// 雲上嘅蛋：光柱（遠處都見到）
export function makeBeam(rarity, h = 14) {
  const r = rarityOf(rarity);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, h, 10, 1, true), new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.y = h / 2;
  return m;
}

// 擲稀有度：odds = [Common, Uncommon, Rare, Epic, …]（%）
export function rollRarity(odds) {
  const total = odds.reduce((a, b) => a + b, 0);
  let x = Math.random() * total;
  for (let i = 0; i < odds.length; i++) {
    x -= odds[i];
    if (x < 0) return RARITIES[i].id;
  }
  return RARITIES[0].id;
}

// 🥚 蛋重量（小朋友：「THERE IS EGG KG BTW」）：{ kg, kgP }；kgP = 喺嗰種蛋入面幾重（0 = 最輕、1 = 最重）
export function rollEggKg(rarity, biomeId) {
  const bi = Math.max(0, BIOMES.findIndex((b) => b.id === biomeId));
  const base = (EGG_KG[rarity] || 2) * (1 + EGG_KG_BIOME * bi);
  const kgP = Math.random();
  return { kg: Math.round(base * (0.6 + kgP) * 10) / 10, kgP: Math.round(kgP * 1000) / 1000 };
}
export const kgText = (kg) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${kg >= 100 ? Math.round(kg) : kg.toFixed(1)} kg`);
// 舊嘢（未有 kg）：補返（寵物用返佢以前個 size 估）
export function ensureKg(item) {
  if (!item || item.kg !== undefined) return item;
  const r = rollEggKg(item.rarity, item.biome);
  if (item.kind === 'pet' && item.size) r.kgP = Math.max(0, Math.min(1, (item.size - 0.85) / 0.4));
  const bi = Math.max(0, BIOMES.findIndex((b) => b.id === item.biome));
  item.kgP = r.kgP;
  item.kg = Math.round((EGG_KG[item.rarity] || 2) * (1 + EGG_KG_BIOME * bi) * (0.6 + r.kgP) * 10) / 10;
  return item;
}
// 孵出寵物：{ kind: 'pet', name, rarity, biome, kg, kgP, size, money }；重量 = 蛋嘅重量，越重越大隻、錢多啲
export function hatchPet(egg) {
  ensureKg(egg);
  const biome = BIOMES.find((b) => b.id === egg.biome) || BIOMES[0];
  // 🏮 節日蛋（pool = 'festival'）：出節日寵物；錢跟 egg.biome（買蛋嗰陣你開咗最高嗰區）× NY_PET_BONUS
  const list = (egg.pool && PETS[egg.pool]?.[egg.rarity]) || PETS[biome.id]?.[egg.rarity] || PETS.forest.Common;
  const name = list[Math.floor(Math.random() * list.length)];
  const size = 0.8 + 0.6 * egg.kgP; // 大細 0.8–1.4
  const kgMul = KG_MONEY_MIN + (KG_MONEY_MAX - KG_MONEY_MIN) * egg.kgP; // 錢 ×0.8–1.6
  const pet = { kind: 'pet', name, rarity: egg.rarity, biome: biome.id, kg: egg.kg, kgP: egg.kgP, size: Math.round(size * 100) / 100, money: biome.money * rarityOf(egg.rarity).money * kgMul * (egg.pool ? NY_PET_BONUS : 1) };
  if (egg.pool) pet.pool = egg.pool;
  return pet;
}

// ✨ Divine 孵化：金光柱 + 擴散光環 + 金色閃粒（3 秒）；update(dt) 回傳 false = 完
export function divineBurst(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const add = (m) => (g.add(m), m);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, 40, 20, 1, true), beamMat));
  beam.position.y = 20;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd740, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring = add(new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 40), ringMat));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.2;
  const N = 90;
  const pos = new Float32Array(N * 3);
  const vel = [];
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2;
    pos.set([Math.cos(a) * 0.5, 1 + Math.random(), Math.sin(a) * 0.5], i * 3);
    vel.push([Math.cos(a) * (1 + Math.random() * 3), 3 + Math.random() * 6, Math.sin(a) * (1 + Math.random() * 3)]);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffe57f, size: 0.35, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  pts.frustumCulled = false;
  scene.add(g);
  let t = 0;
  return {
    update(dt) {
      t += dt;
      const k = t / 3;
      beamMat.opacity = 0.6 * Math.max(0, 1 - k) * (0.8 + Math.sin(t * 20) * 0.2);
      beam.scale.set(1 + k, 1, 1 + k);
      ring.scale.setScalar(1 + t * 7);
      ringMat.opacity = Math.max(0, 0.9 - t * 0.6);
      for (let i = 0; i < N; i++) {
        vel[i][1] -= 6 * dt;
        pos[i * 3] += vel[i][0] * dt;
        pos[i * 3 + 1] = Math.max(0.1, pos[i * 3 + 1] + vel[i][1] * dt);
        pos[i * 3 + 2] += vel[i][2] * dt;
      }
      pg.attributes.position.needsUpdate = true;
      pts.material.opacity = Math.max(0, 1 - k);
      if (k < 1) return true;
      scene.remove(g);
      g.traverse((o) => (o.geometry?.dispose(), o.material?.dispose()));
      return false;
    },
  };
}
