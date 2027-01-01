// 🟫 你嘅地塊：放蛋 → 倒數孵化 → 寵物喺地塊入面周圍行、賺錢（$/s）
// 小朋友 2026-12-18：蛋可以放喺地塊入面「任何位置」（企喺度撳 E，見到半透明預覽）；地塊等級 = 最多幾多隻蛋／寵物；
// 寵物成個地塊周圍行，行到撞到隻蛋就爬上去、吼一聲，再跳返落嚟
// 地塊 Lv1–10（Wood → Arch-Platinum）：邊框樣唔同、多啲位、孵得快啲（數值喺 data/balance.js PLOTS）
import * as THREE from 'three';
import { PLOTS, rarityOf } from './data/balance.js';
import { PET_EMOJI } from './data/pets.js';
import { state } from './state.js';
import { box, cyl, mat, makeLabel, makeSign, mergeStatic, short } from './kit.js';
import { PLOT_AT, interactables } from './hub.js';
import { play } from '../../src/sound.js';
import { addSolid } from './world.js';
import { makeEgg, hatchPet, ensureKg, kgText } from './eggs.js';
import { buildAnimalModel } from '../../src/animalModels.js';
import { buildDragonPet, isDragonPet } from './dragonPets.js';
import { queueAnimalMerge } from '../../src/animalMerge.js';
import { petMoney, mutationText, decoratePet, animateWind } from './mutations.js';
import { plotSkinOf } from './indexRewards.js';

export const MAX_SLOTS = 12;
const EGG_GAP = 1.9; // 蛋同蛋最少隔幾遠
const CLIMB_SECONDS = 2.6; // 寵物喺蛋上面企幾耐（連跳上跳落）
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
const FENCE_GAP = 1.3; // 圍欄離泥地幾遠
const GATE_W = 4.6; // 門口幾闊
// 招牌顏色（每級）：[底色, 邊／字色]
const PLOT_SIGN = [['#5d4037', '#ffcc80'], ['#616161', '#e0e0e0'], ['#455a64', '#cfd8dc'], ['#263238', '#b0bec5'], ['#8d6e00', '#ffe082'], ['#006064', '#84ffff'], ['#1b5e20', '#b9f6ca'], ['#3e1100', '#ffab40'], ['#33691e', '#eeff41'], ['#1a237e', '#82b1ff']];

export function createPlot(scene) {
  const root = new THREE.Group();
  scene.add(root);
  // 泥地
  const soil = new THREE.Mesh(new THREE.BoxGeometry(PLOT_AT.w, 0.3, PLOT_AT.d), new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 1 }));
  soil.position.set(PLOT_AT.x, 0.12, PLOT_AT.z);
  soil.receiveShadow = true;
  root.add(soil);
  const P = { root, soil, frame: null, slots: [], glowMats: [], aurora: null, sign: null };
  // 每樣嘢（蛋／寵物）一個 group，位置跟 state.slots[i].x／z（寵物會自己周圍行）
  for (let i = 0; i < MAX_SLOTS; i++) {
    const g = new THREE.Group();
    g.position.set(SLOT_POS[i].x, 0.27, SLOT_POS[i].z);
    root.add(g);
    P.slots.push({ g, content: null, key: '' });
  }
  // 👻 放蛋預覽（半透明蛋 + 圈：綠 = 放得、紅 = 唔得）
  const ghost = new THREE.Group();
  const gm = new THREE.MeshBasicMaterial({ color: 0x69f0ae, transparent: true, opacity: 0.45, depthWrite: false });
  const ge = makeEgg('Common', 0.5);
  ge.traverse((o) => o.isMesh && (o.material = gm));
  ghost.add(ge);
  const ring = new THREE.Mesh(new THREE.RingGeometry(EGG_GAP * 0.45, EGG_GAP * 0.55, 32), gm);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  ghost.add(ring);
  ghost.visible = false;
  root.add(ghost);
  P.ghost = { g: ghost, mat: gm };
  addSolid(PLOT_AT.x, PLOT_AT.z, PLOT_AT.w, PLOT_AT.d, 0.3);
  // 草邊 + 石仔路（門口入去）
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(PLOT_AT.w + 5, 0.1, PLOT_AT.d + 5), new THREE.MeshStandardMaterial({ color: 0x7cc95a, roughness: 1 }));
  P.lawn = lawn;
  lawn.position.set(PLOT_AT.x, 0.02, PLOT_AT.z);
  lawn.receiveShadow = true;
  root.add(lawn);
  for (let k = 0; k < 4; k++) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.12, 8), mat(0xbdb5a6, { flat: true }));
    st.position.set(PLOT_AT.x + (k % 2 ? 0.5 : -0.5), 0.08, PLOT_AT.z - PLOT_AT.d / 2 - 1.2 - k * 1.5);
    st.receiveShadow = true;
    root.add(st);
  }
  // 圍欄撞得到（跳得過）
  const fx = PLOT_AT.w / 2 + FENCE_GAP;
  const fz = PLOT_AT.d / 2 + FENCE_GAP;
  const T = 0.5;
  addSolid(PLOT_AT.x, PLOT_AT.z + fz, fx * 2, T, 1.45);
  addSolid(PLOT_AT.x - fx, PLOT_AT.z, T, fz * 2, 1.45);
  addSolid(PLOT_AT.x + fx, PLOT_AT.z, T, fz * 2, 1.45);
  const seg = fx - GATE_W / 2;
  addSolid(PLOT_AT.x - GATE_W / 2 - seg / 2, PLOT_AT.z - fz, seg, T, 1.45);
  addSolid(PLOT_AT.x + GATE_W / 2 + seg / 2, PLOT_AT.z - fz, seg, T, 1.45);
  interactables.push({ id: 'plot', x: PLOT_AT.x, z: PLOT_AT.z - PLOT_AT.d / 2 - 2.4, r: 5, text: '🟫 Your Plot' });
  interactables.push({ id: 'plot', x: PLOT_AT.x, z: PLOT_AT.z, r: 9, text: '🟫 Your Plot' });
  buildFrame(P);
  applyPlotSkin(P);
  return P;
}

// 🎨 地塊皮膚（📖 Index 獎勵）：泥地 + 草邊顏色、發光
export function applyPlotSkin(P) {
  const s = plotSkinOf(state.plotSkin);
  P.soil.material.color.setHex(s.soil);
  P.soil.material.emissive.setHex(s.glow || 0);
  P.soil.material.emissiveIntensity = s.glow ? 0.6 : 0;
  P.lawn.material.color.setHex(s.lawn);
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
  // 🪵 圍欄（小朋友：「wheres the fences?」）：一圈欄，前面中間留門口；跟地塊等級換物料
  const rail = mat(L.post, { metal: L.metal || 0, rough: 0.6 });
  const postM = mat(L.frame, { metal: L.metal || 0, rough: L.metal ? 0.35 : 0.8, flat: L.flat });
  const fx = w / 2 + FENCE_GAP;
  const fz = d / 2 + FENCE_GAP;
  const fenceLine = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 2));
    for (let k = 0; k <= n; k++) {
      const px = x0 + ((x1 - x0) * k) / n;
      const pz = z0 + ((z1 - z0) * k) / n;
      box(f, 0.28, 1.35, 0.28, postM, x + px, 0.68, z + pz);
      box(f, 0.4, 0.14, 0.4, rail, x + px, 1.4, z + pz);
    }
    const ry = -Math.atan2(z1 - z0, x1 - x0);
    for (const h of [0.55, 1.05]) box(f, len, 0.14, 0.12, rail, x + (x0 + x1) / 2, h, z + (z0 + z1) / 2, { ry });
  };
  fenceLine(-fx, fz, fx, fz); // 後
  fenceLine(-fx, -fz, -fx, fz); // 左
  fenceLine(fx, -fz, fx, fz); // 右
  fenceLine(-fx, -fz, -GATE_W / 2, -fz); // 前（門口兩邊）
  fenceLine(GATE_W / 2, -fz, fx, -fz);
  // 🚪 門口拱門 + 招牌（字向住 Hub 中心）
  const archH = 4.4 + lv * 0.15;
  for (const sx of [-1, 1]) {
    box(f, 0.7, archH, 0.7, pm, x + (sx * GATE_W) / 2, archH / 2, z - fz);
    box(f, 0.95, 0.35, 0.95, fm, x + (sx * GATE_W) / 2, archH + 0.15, z - fz);
  }
  box(f, GATE_W + 1.4, 0.4, 0.6, fm, x, archH - 0.2, z - fz);
  const look = PLOT_SIGN[lv - 1] || PLOT_SIGN[0];
  const s = makeSign([{ text: `🟫 MY PLOT`, size: 66 }, { text: `Lv${lv} ${PLOTS[lv - 1].name} · ${PLOTS[lv - 1].slots} slots · hatch ×${PLOTS[lv - 1].hatch}`, size: 32, color: look[1] }, { text: 'Press E here to upgrade', size: 28, color: '#ffffff' }], { w: 6.2, h: 2.1, bg: look[0], border: look[1] });
  s.position.set(x, archH + 1.35, z - fz - 0.05);
  s.rotation.y = Math.PI;
  s.material.transparent = true;
  f.add(s);
  P.sign = s; // 鏡頭太近就淡出（main.js），唔會遮住你
  mergeStatic(f);
  P.frame = f;
  P.root.add(f);
}

// 地塊入面（泥地，留少少邊）
const MARGIN = 1.1;
export const inPlot = (x, z, m = MARGIN) => Math.abs(x - PLOT_AT.x) < PLOT_AT.w / 2 - m && Math.abs(z - PLOT_AT.z) < PLOT_AT.d / 2 - m;
export const itemCount = () => state.slots.slice(0, plotSlots()).filter(Boolean).length;
export const freeSlots = () => plotSlots() - itemCount();
// 呢個位放唔放得蛋：喺地塊入面、未滿、唔好太近其他蛋 → { ok, why }
export function canPlaceAt(x, z) {
  if (!inPlot(x, z)) return { ok: false, why: 'Inside your plot only' };
  if (freeSlots() <= 0) return { ok: false, why: 'Plot full! Upgrade or sell a pet' };
  for (const s of state.slots) if (s && s.kind === 'egg' && Math.hypot(s.x - x, s.z - z) < EGG_GAP) return { ok: false, why: 'Too close to another egg' };
  return { ok: true };
}
// 自動揾一個位（喺地塊門口撳 E、或者由背包放）
function autoSpot() {
  for (let k = 0; k < 200; k++) {
    const x = PLOT_AT.x + (Math.random() - 0.5) * (PLOT_AT.w - MARGIN * 2);
    const z = PLOT_AT.z + (Math.random() - 0.5) * (PLOT_AT.d - MARGIN * 2);
    if (canPlaceAt(x, z).ok) return { x, z };
  }
  return null;
}
// 放蛋：at = { x, z }（冇就自動揾位）；回傳 index（-1 = 唔得）
export function placeEgg(egg, at = null) {
  if (freeSlots() <= 0) return -1;
  const spot = at && canPlaceAt(at.x, at.z).ok ? at : autoSpot();
  if (!spot) return -1;
  const n = plotSlots();
  for (let i = 0; i < n; i++) {
    if (state.slots[i]) continue;
    const time = rarityOf(egg.rarity).hatch * PLOTS[state.plot - 1].hatch;
    state.slots[i] = { kind: 'egg', rarity: egg.rarity, biome: egg.biome, kg: egg.kg, kgP: egg.kgP, ...(egg.pool ? { pool: egg.pool } : {}), placedAt: Date.now(), hatchAt: Date.now() + time * 1000, x: spot.x, z: spot.z };
    ensureKg(state.slots[i]);
    return i;
  }
  return -1;
}
// 由背包放寵物落地塊：揾個空位
export function placePet(pet) {
  if (freeSlots() <= 0) return -1;
  const n = plotSlots();
  for (let i = 0; i < n; i++) {
    if (state.slots[i]) continue;
    const spot = autoSpot() || { x: PLOT_AT.x, z: PLOT_AT.z };
    state.slots[i] = { ...pet, x: spot.x, z: spot.z };
    return i;
  }
  return -1;
}
// 每格：預覽（carry = 拎緊蛋；at = 玩家前面嘅位）
export function updateGhost(P, show, at) {
  P.ghost.g.visible = !!show;
  if (!show) return null;
  const r = canPlaceAt(at.x, at.z);
  P.ghost.g.position.set(at.x, 0.3, at.z);
  P.ghost.mat.color.setHex(r.ok ? 0x69f0ae : 0xff5252);
  P.ghost.mat.opacity = 0.35 + Math.sin(performance.now() / 200) * 0.1;
  return r;
}
export const moneyPerSecond = () => state.slots.reduce((a, s) => a + (s && s.kind === 'pet' ? petMoney(s) : 0), 0);

// 寵物模型：高度大約 h 米
export function petModel(name, h) {
  const model = isDragonPet(name) ? buildDragonPet(name) : buildAnimalModel({ name }); // 🐉🪙 原創龍寵物
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const k = h / Math.max(0.5, Math.max(size.y, size.x * 0.75, size.z * 0.75));
  model.scale.multiplyScalar(k);
  return model;
}

const fmtTime = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.ceil(s)}s`);

// 每格：同步模型（蛋／寵物）、倒數、孵化；回傳啱啱孵咗嘅寵物 list
export function updatePlot(P, t, dt, { hidePets = false, onHatch, viewer = null } = {}) {
  const now = Date.now();
  const hatchedNow = [];
  // 舊存檔：未有位置 → 用以前嘅格仔位
  state.slots.forEach((s, i) => {
    if (s) ensureKg(s);
    if (s && s.x === undefined) {
      s.x = SLOT_POS[i % MAX_SLOTS].x;
      s.z = SLOT_POS[i % MAX_SLOTS].z;
    }
  });
  const eggs = [];
  P.slots.forEach((S, i) => {
    const s = state.slots[i];
    if (s && s.kind === 'egg' && S.content?.egg) eggs.push({ i, x: s.x, z: s.z, S });
  });
  P.slots.forEach((S, i) => {
    let data = state.slots[i] || null;
    if (data && data.kind === 'egg' && now >= data.hatchAt) {
      data = { ...hatchPet(data), x: data.x, z: data.z };
      state.slots[i] = data;
      state.hatched++;
      state.index[data.name] = (state.index[data.name] || 0) + 1;
      hatchedNow.push({ slot: i, pet: data });
    }
    const key = data ? `${data.kind}|${data.name || data.rarity}|${hidePets}|${(data.mutations || []).join()}` : '';
    if (key !== S.key) {
      if (S.content) {
        S.g.remove(S.content.g);
        S.content = null;
      }
      S.key = key;
      if (data) S.g.position.set(data.x, 0.27, data.z);
      if (data && data.kind === 'egg') {
        const g = new THREE.Group();
        const egg = makeEgg(data.rarity, 0.5, data.pool);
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
          decoratePet(model, data); // 🌟 變異外觀
          spin = new THREE.Group(); // 轉身用外層（寵物動畫自己會寫 model 嘅 rotation）
          spin.position.y = 0.3;
          spin.add(model);
          g.add(spin);
          queueAnimalMerge(model);
        }
        const label = makeLabel([
          { text: `${PET_EMOJI[data.name] || '🐾'} ${data.name}`, size: 58 },
          { text: `${data.rarity} · ${kgText(data.kg || 0)}`, size: 46, color: r.color },
          { text: `${mutationText(data) ? `${mutationText(data)} ` : ''}$${short(petMoney(data))}/s`, size: 60, color: '#76ff03' },
        ], { scale: 4.6, height: 230 });
        label.position.y = hidePets ? 1.5 : 2.1 * data.size * ((data.mutations || []).includes('giant') ? 1.7 : 1) + 1.7;
        g.add(label);
        S.g.add(g);
        S.content = { g, model, spin, label, yaw: Math.random() * 6, turnAt: 0, climbCd: t + 3 + Math.random() * 4 };
      }
    }
    const C = S.content;
    if (!C) return;
    if (data.kind === 'egg') {
      const left = Math.max(0, (data.hatchAt - now) / 1000);
      const total = Math.max(1, (data.hatchAt - data.placedAt) / 1000);
      const k = 1 - left / total;
      C.label.userData.set([{ text: `⏱️ ${fmtTime(left)}`, size: 70 }, { text: `${data.rarity} egg · ${kgText(data.kg || 0)} · ${Math.floor(k * 100)}%`, size: 40, color: rarityOf(data.rarity).color }]);
      // 就嚟孵：搖得越嚟越勁；有寵物企喺上面：搖得勁啲
      const shake = left < 5 ? 0.25 : left < 15 ? 0.1 : C.riders ? 0.12 : 0.03;
      C.egg.rotation.z = Math.sin(t * (left < 5 || C.riders ? 22 : 6) + i) * shake;
      C.riders = 0;
      C.egg.position.y = 0.3 + Math.abs(Math.sin(t * 3 + i)) * (left < 5 ? 0.15 : 0.04);
      if (C.egg.userData.ring) C.egg.userData.ring.rotation.z = t;
    } else if (C.model) {
      // 🐾 寵物：成個地塊周圍行（S.g 就係佢嘅位置）；識飛嘅喺上面浮下浮下
      const flyer = C.model.userData.move === 'fly' || C.model.userData.flying;
      const pos = S.g.position;
      const sp = C.spin.position;
      let moving = 0;
      let animState = 'idle';
      if (C.climb) {
        // 🥚 爬上蛋 → 企喺頂吼 → 跳落嚟
        const k = (t - C.climb.t0) / CLIMB_SECONDS;
        const e = C.climb.egg;
        if (k >= 1 || !state.slots[e.i] || state.slots[e.i].kind !== 'egg') {
          C.climb = null;
          sp.y = 0.3;
          C.climbCd = t + 8 + Math.random() * 6;
          C.turnAt = 0;
        } else {
          const top = 0.3 + 1.3; // 蛋頂
          if (k < 0.18) {
            const q = k / 0.18;
            pos.x += (e.x - pos.x) * q;
            pos.z += (e.z - pos.z) * q;
            sp.y = 0.3 + (top - 0.3) * q + Math.sin(q * Math.PI) * 0.8;
            animState = 'jump';
          } else if (k < 0.82) {
            pos.x = e.x;
            pos.z = e.z;
            sp.y = top;
            animState = 'happy';
            if (!C.climb.roared) {
              C.climb.roared = true;
              C.model.userData.playFidget?.('special', t);
              if (!viewer || viewer.distanceTo(pos) < 22) play('yawn'); // 細聲啲嘅「吼」（唔用 Boss 嗰個大吼）
            }
            C.yaw += dt * 0.8;
          } else {
            const q = (k - 0.82) / 0.18;
            sp.y = top - (top - 0.3) * q + Math.sin(q * Math.PI) * 0.6;
            pos.x = e.x + C.climb.ox * q;
            pos.z = e.z + C.climb.oz * q;
            animState = 'jump';
          }
          e.S.content && (e.S.content.riders = 1);
        }
      } else {
        if (t > C.turnAt) {
          C.turnAt = t + 3 + Math.random() * 4;
          // 間中行去隻蛋度（想爬上去）；平時去地塊入面隨便一個位
          const egg = eggs.length && Math.random() < 0.35 ? eggs[Math.floor(Math.random() * eggs.length)] : null;
          if (egg) {
            C.tx = egg.x;
            C.tz = egg.z;
          } else {
            C.tx = PLOT_AT.x + (Math.random() - 0.5) * (PLOT_AT.w - 2.4);
            C.tz = PLOT_AT.z + (Math.random() - 0.5) * (PLOT_AT.d - 2.4);
          }
        }
        const dx = (C.tx ?? pos.x) - pos.x;
        const dz = (C.tz ?? pos.z) - pos.z;
        const dist = Math.hypot(dx, dz);
        moving = dist > 0.1 ? 1 : 0;
        if (moving) {
          const step = Math.min(dist, dt * 1.3);
          pos.x += (dx / dist) * step;
          pos.z += (dz / dist) * step;
          C.yaw = Math.atan2(dx, dz);
          animState = flyer ? 'fly' : 'walk';
        }
        sp.y = 0.3 + (flyer ? 1.2 + Math.sin(t * 1.6 + i) * 0.3 : 0);
        // 撞到蛋：爬上去（識飛嘅唔爬）
        if (!flyer && t > C.climbCd) {
          for (const e of eggs) {
            if (Math.hypot(e.x - pos.x, e.z - pos.z) < 1.0) {
              const a = Math.random() * Math.PI * 2;
              C.climb = { t0: t, egg: e, ox: Math.cos(a) * 1.3, oz: Math.sin(a) * 1.3, roared: false };
              break;
            }
          }
        }
      }
      let d = C.yaw - C.spin.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      C.spin.rotation.y += d * Math.min(1, dt * 4);
      C.model.userData.animate?.(t, moving, animState);
      animateWind(C.model, t);
    }
  });
  // 發光邊閃下閃下
  for (const m of P.glowMats) m.emissiveIntensity = 1.2 + Math.sin(t * 2.4) * 0.4;
  if (P.soil.material.emissiveIntensity > 0) P.soil.material.emissiveIntensity = 0.45 + Math.sin(t * 1.5) * 0.2;
  if (P.aurora) {
    P.aurora.rotation.y = t * 0.2;
    P.aurora.material.opacity = 0.12 + Math.sin(t * 1.3) * 0.05;
  }
  for (const h of hatchedNow) onHatch?.(h);
  return hatchedNow;
}
