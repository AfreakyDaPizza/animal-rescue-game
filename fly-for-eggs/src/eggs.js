// 🥚 蛋嘅樣（雲上、拎住、地塊都用）+ 孵出邊隻寵物
import * as THREE from 'three';
import { RARITIES, rarityOf, rarityIndex, BIOMES, EGG_KG, EGG_KG_BIOME, KG_MONEY_MIN, KG_MONEY_MAX } from './data/balance.js';
import { PETS } from './data/pets.js';
import { eggGeometry } from './hub.js';

const texCache = new Map();
function eggTexture(r) {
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
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  texCache.set(r.id, t);
  return t;
}

const geoCache = new Map();
const matCache = new Map();
// 一隻蛋：高大約 2.5 × size 米；Rare 或以上會發光
export function makeEgg(rarity, size = 0.55) {
  const r = rarityOf(rarity);
  const tier = rarityIndex(rarity);
  if (!geoCache.has(size)) geoCache.set(size, eggGeometry(size));
  if (!matCache.has(r.id)) {
    matCache.set(r.id, new THREE.MeshStandardMaterial({ map: eggTexture(r), roughness: 0.45, metalness: tier >= 4 ? 0.4 : 0.05, emissive: new THREE.Color(r.color), emissiveIntensity: tier >= 2 ? 0.12 + tier * 0.06 : 0 }));
  }
  const g = new THREE.Group();
  const m = new THREE.Mesh(geoCache.get(size), matCache.get(r.id));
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
  const list = PETS[biome.id]?.[egg.rarity] || PETS.forest.Common;
  const name = list[Math.floor(Math.random() * list.length)];
  const size = 0.8 + 0.6 * egg.kgP; // 大細 0.8–1.4
  const kgMul = KG_MONEY_MIN + (KG_MONEY_MAX - KG_MONEY_MIN) * egg.kgP; // 錢 ×0.8–1.6
  return { kind: 'pet', name, rarity: egg.rarity, biome: biome.id, kg: egg.kg, kgP: egg.kgP, size: Math.round(size * 100) / 100, money: biome.money * rarityOf(egg.rarity).money * kgMul };
}
