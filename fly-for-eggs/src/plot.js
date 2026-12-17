// 🟫 你嘅地塊：放蛋 → 倒數孵化 → 寵物企喺度賺錢（$/s）
// 地塊 Lv1–10（Wood → Arch-Platinum）：邊框樣唔同、多啲位、孵得快啲（數值喺 data/balance.js PLOTS）
import * as THREE from 'three';
import { PLOTS, rarityOf } from './data/balance.js';
import { PET_EMOJI } from './data/pets.js';
import { state } from './state.js';
import { box, cyl, mat, makeLabel, makeSign, mergeStatic, short } from './kit.js';
import { PLOT_AT, interactables } from './hub.js';
import { addSolid } from './world.js';
import { makeEgg, hatchPet } from './eggs.js';
import { buildAnimalModel } from '../../src/animalModels.js';
import { queueAnimalMerge } from '../../src/animalMerge.js';

export const MAX_SLOTS = 12;
// 位：前面一行（近 Hub 中心）先，6 × 2
export const SLOT_POS = Array.from({ length: MAX_SLOTS }, (_, i) => ({
  x: PLOT_AT.x + 10 - (i % 6) * 4, // 由 Hub 中心望過去：1 號喺左邊
  z: PLOT_AT.z - 2.6 + Math.floor(i / 6) * 5.2,
}));

// 每級嘅樣：邊框顏色、柱、發光
const LOOKS = [
  { frame: 0x8d6e63, post: 0x6d4c41 },
  { frame: 0x9e9e9e, post: 0x757575, flat: true },
  { frame: 0xb0bec5, post: 0x78909c, metal: 0.8 },
  { frame: 0x546e7a, post: 0x37474f, metal: 0.7 },
  { frame: 0xffc107, post: 0xffa000, metal: 0.9, glow: 0xffe082 },
  { frame: 0x80deea, post: 0x4dd0e1, metal: 0.6, glow: 0x18ffff },
  { frame: 0x80cbc4, post: 0x2e7d32, metal: 0.4, glow: 0x69f0ae, leaves: true },
  { frame: 0x3e2723, post: 0x212121, glow: 0xff6d00, lava: true },
  { frame: 0x9e9d24, post: 0x455a64, metal: 0.7, glow: 0xc6ff00, leaves: true },
  { frame: 0xe3f2fd, post: 0x90a4ae, metal: 0.9, glow: 0x82b1ff, aurora: true },
];

export const plotSlots = () => PLOTS[state.plot - 1].slots;

export function createPlot(scene) {
  const root = new THREE.Group();
  scene.add(root);
  // 泥地
  const soil = new THREE.Mesh(new THREE.BoxGeometry(PLOT_AT.w, 0.3, PLOT_AT.d), mat(0x795548, { rough: 1 }));
  soil.position.set(PLOT_AT.x, 0.12, PLOT_AT.z);
  soil.receiveShadow = true;
  root.add(soil);
  const P = { root, frame: null, slots: [], glowMats: [], aurora: null, sign: null };
  // 位：石座
  for (let i = 0; i < MAX_SLOTS; i++) {
    const s = SLOT_POS[i];
    const g = new THREE.Group();
    g.position.set(s.x, 0.27, s.z);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.45, 0.3, 20), mat(0xd7ccc8));
    ped.position.y = 0.15;
    ped.receiveShadow = true;
    g.add(ped);
    const num = makeLabel([{ text: `${i + 1}`, size: 90, color: '#8d6e63' }], { width: 128, height: 128, scale: 0.7, bg: null });
    num.position.set(0, 0.75, 0);
    g.add(num);
    root.add(g);
    P.slots.push({ g, ped, num, content: null, key: '' });
  }
  addSolid(PLOT_AT.x, PLOT_AT.z, PLOT_AT.w, PLOT_AT.d, 0.3);
  interactables.push({ id: 'plot', x: PLOT_AT.x, z: PLOT_AT.z - PLOT_AT.d / 2 - 1.2, r: 6.5, text: '🟫 Your Plot' });
  interactables.push({ id: 'plot', x: PLOT_AT.x, z: PLOT_AT.z, r: 9, text: '🟫 Your Plot' });
  buildFrame(P);
  return P;
}

// 邊框（跟地塊等級換樣）
export function buildFrame(P) {
  if (P.frame) {
    P.root.remove(P.frame);
    P.frame.traverse((o) => o.isMesh && o.geometry !== undefined && o.userData.own && o.geometry.dispose());
  }
  const lv = state.plot;
  const L = LOOKS[lv - 1];
  const f = new THREE.Group();
  const fm = mat(L.frame, { metal: L.metal || 0, rough: L.metal ? 0.35 : 0.85, flat: L.flat, emissive: L.lava ? 0x3e0d00 : 0, ei: 0.6 });
  const pm = mat(L.post, { metal: L.metal || 0, rough: 0.6 });
  const { x, z, w, d } = PLOT_AT;
  const t = 0.5 + lv * 0.04;
  box(f, w + t, 0.5, t, fm, x, 0.25, z - d / 2);
  box(f, w + t, 0.5, t, fm, x, 0.25, z + d / 2);
  box(f, t, 0.5, d, fm, x - w / 2, 0.25, z);
  box(f, t, 0.5, d, fm, x + w / 2, 0.25, z);
  const ph = 1.2 + lv * 0.25;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(f, 0.8, ph, 0.8, pm, x + (sx * w) / 2, ph / 2, z + (sz * d) / 2);
  P.glowMats = [];
  if (L.glow) {
    const gm = new THREE.MeshStandardMaterial({ color: L.glow, emissive: L.glow, emissiveIntensity: 1.4, roughness: 0.3 });
    P.glowMats.push(gm);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), gm);
      orb.position.set(x + (sx * w) / 2, ph + 0.6, z + (sz * d) / 2);
      orb.userData.keep = true;
      orb.userData.own = true;
      f.add(orb);
    }
    // 發光邊
    const strip = box(f, w + t + 0.05, 0.08, t + 0.05, gm, x, 0.52, z - d / 2, { shadow: false });
    strip.userData.keep = true;
    const strip2 = box(f, w + t + 0.05, 0.08, t + 0.05, gm, x, 0.52, z + d / 2, { shadow: false });
    strip2.userData.keep = true;
  }
  if (L.leaves) {
    const lm = mat(0x43a047);
    for (let i = 0; i < 26; i++) {
      const k = i / 26;
      const side = i % 4;
      const px = side < 2 ? x - w / 2 + k * 4 * w - Math.floor(k * 4) * w : x + (side === 2 ? -w / 2 : w / 2);
      const pz = side === 0 ? z - d / 2 : side === 1 ? z + d / 2 : z - d / 2 + ((i * 7) % 11) * (d / 11);
      box(f, 0.5, 0.35, 0.5, lm, px, 0.62, pz, { ry: i });
    }
  }
  if (L.lava) {
    const lava = new THREE.MeshStandardMaterial({ color: 0xff6d00, emissive: 0xff3d00, emissiveIntensity: 1.6 });
    P.glowMats.push(lava);
    for (let i = 0; i < 10; i++) {
      const crack = box(f, 0.9 + (i % 3) * 0.5, 0.06, 0.14, lava, x - w / 2 + 1.5 + i * 2.3, 0.52, i % 2 ? z - d / 2 : z + d / 2, { ry: (i % 3) * 0.4, shadow: false });
      crack.userData.keep = true;
    }
  }
  if (L.aurora) {
    const au = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.62, w * 0.62, 3, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0x82b1ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    au.scale.z = d / w;
    au.position.set(x, 1.6, z);
    au.userData.keep = true;
    au.userData.own = true;
    f.add(au);
    P.aurora = au;
  } else P.aurora = null;
  // 招牌
  const s = makeSign([{ text: `🟫 Your Plot · Lv${lv} ${PLOTS[lv - 1].name}`, size: 54 }, { text: `${PLOTS[lv - 1].slots} slots · hatch ×${PLOTS[lv - 1].hatch} time · E to upgrade`, size: 32, color: '#ffe0b2' }], { w: 7.5, h: 1.5, bg: '#4e342e', border: '#ffcc80' });
  // 招牌喺後面嗰邊（唔好遮住啲蛋），字向住 Hub 中心
  s.position.set(x, ph + 2.6, z + d / 2 + 0.3);
  s.rotation.y = Math.PI;
  f.add(s);
  cyl(f, 0.14, 0.14, ph + 2, pm, x - 3.2, (ph + 2) / 2, z + d / 2 + 0.35, 6);
  cyl(f, 0.14, 0.14, ph + 2, pm, x + 3.2, (ph + 2) / 2, z + d / 2 + 0.35, 6);
  mergeStatic(f);
  P.frame = f;
  P.root.add(f);
  // 用唔到嘅位：收埋座
  P.slots.forEach((s2, i) => {
    const on = i < plotSlots();
    s2.ped.material = on ? mat(0xd7ccc8) : mat(0x6d4c41, { opacity: 0.5 });
    s2.num.visible = on && !state.slots[i];
  });
}

// 放蛋：第一個空位；回傳位號（-1 = 滿咗）
export function placeEgg(egg) {
  const n = plotSlots();
  for (let i = 0; i < n; i++) {
    if (state.slots[i]) continue;
    const time = rarityOf(egg.rarity).hatch * PLOTS[state.plot - 1].hatch;
    state.slots[i] = { kind: 'egg', rarity: egg.rarity, biome: egg.biome, placedAt: Date.now(), hatchAt: Date.now() + time * 1000 };
    return i;
  }
  return -1;
}
export const freeSlots = () => {
  let n = 0;
  for (let i = 0; i < plotSlots(); i++) if (!state.slots[i]) n++;
  return n;
};
export const moneyPerSecond = () => state.slots.reduce((a, s) => a + (s && s.kind === 'pet' ? s.money : 0), 0);

// 寵物模型：高度大約 h 米
function petModel(name, h) {
  const model = buildAnimalModel({ name });
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const k = h / Math.max(0.5, Math.max(size.y, size.x * 0.75, size.z * 0.75));
  model.scale.multiplyScalar(k);
  return model;
}

const fmtTime = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.ceil(s)}s`);

// 每格：同步模型（蛋／寵物）、倒數、孵化；回傳啱啱孵咗嘅寵物 list
export function updatePlot(P, t, dt, { hidePets = false, onHatch } = {}) {
  const now = Date.now();
  const hatchedNow = [];
  P.slots.forEach((S, i) => {
    let data = state.slots[i] || null;
    if (data && data.kind === 'egg' && now >= data.hatchAt) {
      data = hatchPet(data);
      state.slots[i] = data;
      state.hatched++;
      state.index[data.name] = (state.index[data.name] || 0) + 1;
      hatchedNow.push({ slot: i, pet: data });
    }
    const key = data ? `${data.kind}|${data.name || data.rarity}|${hidePets}` : '';
    if (key !== S.key) {
      if (S.content) {
        S.g.remove(S.content.g);
        S.content = null;
      }
      S.key = key;
      S.num.visible = !data && i < plotSlots();
      if (data && data.kind === 'egg') {
        const g = new THREE.Group();
        const egg = makeEgg(data.rarity, 0.5);
        egg.position.y = 0.3;
        g.add(egg);
        const label = makeLabel([{ text: '🥚 0s' }], { scale: 4 });
        label.position.y = 2.8;
        g.add(label);
        S.g.add(g);
        S.content = { g, egg, label };
      } else if (data && data.kind === 'pet') {
        const g = new THREE.Group();
        const r = rarityOf(data.rarity);
        let model = null;
        let spin = null;
        if (!hidePets) {
          model = petModel(data.name, 2.1 * data.size);
          spin = new THREE.Group(); // 轉身用外層（寵物動畫自己會寫 model 嘅 rotation）
          spin.position.y = 0.3;
          spin.add(model);
          g.add(spin);
          queueAnimalMerge(model);
        }
        const label = makeLabel([
          { text: `${PET_EMOJI[data.name] || '🐾'} ${data.name}`, size: 58 },
          { text: data.rarity, size: 48, color: r.color },
          { text: `$${short(data.money)}/s`, size: 60, color: '#76ff03' },
        ], { scale: 4.6, height: 230 });
        label.position.y = hidePets ? 1.5 : 2.1 * data.size + 1.7;
        g.add(label);
        S.g.add(g);
        S.content = { g, model, spin, label, yaw: Math.random() * 6, turnAt: 0 };
      }
    }
    const C = S.content;
    if (!C) return;
    if (data.kind === 'egg') {
      const left = Math.max(0, (data.hatchAt - now) / 1000);
      const total = Math.max(1, (data.hatchAt - data.placedAt) / 1000);
      const k = 1 - left / total;
      C.label.userData.set([{ text: `⏱️ ${fmtTime(left)}`, size: 70 }, { text: `${data.rarity} egg · ${Math.floor(k * 100)}%`, size: 44, color: rarityOf(data.rarity).color }]);
      // 就嚟孵：搖得越嚟越勁
      const shake = left < 5 ? 0.25 : left < 15 ? 0.1 : 0.03;
      C.egg.rotation.z = Math.sin(t * (left < 5 ? 22 : 6) + i) * shake;
      C.egg.position.y = 0.3 + Math.abs(Math.sin(t * 3 + i)) * (left < 5 ? 0.15 : 0.04);
      if (C.egg.userData.ring) C.egg.userData.ring.rotation.z = t;
    } else if (C.model) {
      // 寵物：企喺度做小動作，間中轉身
      if (t > C.turnAt) {
        C.turnAt = t + 3 + Math.random() * 5;
        C.yaw = Math.random() * Math.PI * 2;
      }
      let d = C.yaw - C.spin.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      C.spin.rotation.y += d * Math.min(1, dt * 3);
      C.model.userData.animate?.(t, 0, 'idle');
    }
  });
  // 發光邊閃下閃下
  for (const m of P.glowMats) m.emissiveIntensity = 1.2 + Math.sin(t * 2.4) * 0.4;
  if (P.aurora) {
    P.aurora.rotation.y = t * 0.2;
    P.aurora.material.opacity = 0.12 + Math.sin(t * 1.3) * 0.05;
  }
  for (const h of hatchedNow) onHatch?.(h);
  return hatchedNow;
}
