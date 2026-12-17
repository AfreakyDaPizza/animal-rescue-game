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
import { petMoney, mutationText, decoratePet, animateWind } from './mutations.js';
import { plotSkinOf } from './indexRewards.js';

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
  // 位：石座
  for (let i = 0; i < MAX_SLOTS; i++) {
    const s = SLOT_POS[i];
    const g = new THREE.Group();
    g.position.set(s.x, 0.27, s.z);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.45, 0.3, 20), mat(0xd7ccc8));
    ped.position.y = 0.15;
    ped.receiveShadow = true;
    g.add(ped);
    // 座邊石圈 + 中間泥
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.13, 6, 24), mat(0xa1887f, { flat: true }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.32;
    g.add(rim);
    const dirt = new THREE.Mesh(new THREE.CircleGeometry(1.0, 18), mat(0x6d4c41, { rough: 1 }));
    dirt.rotation.x = -Math.PI / 2;
    dirt.position.y = 0.31;
    g.add(dirt);
    const num = makeLabel([{ text: `${i + 1}`, size: 90, color: '#8d6e63' }], { width: 128, height: 128, scale: 0.7, bg: null });
    num.position.set(0, 0.75, 0);
    g.add(num);
    root.add(g);
    P.slots.push({ g, ped, num, content: null, key: '' });
  }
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
  f.add(s);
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
export const moneyPerSecond = () => state.slots.reduce((a, s) => a + (s && s.kind === 'pet' ? petMoney(s) : 0), 0);

// 寵物模型：高度大約 h 米
export function petModel(name, h) {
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
    const key = data ? `${data.kind}|${data.name || data.rarity}|${hidePets}|${(data.mutations || []).join()}` : '';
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
          decoratePet(model, data); // 🌟 變異外觀
          spin = new THREE.Group(); // 轉身用外層（寵物動畫自己會寫 model 嘅 rotation）
          spin.position.y = 0.3;
          spin.add(model);
          g.add(spin);
          queueAnimalMerge(model);
        }
        const label = makeLabel([
          { text: `${PET_EMOJI[data.name] || '🐾'} ${data.name}`, size: 58 },
          { text: data.rarity, size: 48, color: r.color },
          { text: `${mutationText(data) ? `${mutationText(data)} ` : ''}$${short(petMoney(data))}/s`, size: 60, color: '#76ff03' },
        ], { scale: 4.6, height: 230 });
        label.position.y = hidePets ? 1.5 : 2.1 * data.size * ((data.mutations || []).includes('giant') ? 1.7 : 1) + 1.7;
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
      // 🐾 寵物：喺自己個座附近行嚟行去（行 → 停低做小動作 → 再行）；識飛嘅喺上面浮下浮下
      const flyer = C.model.userData.move === 'fly' || C.model.userData.flying;
      if (t > C.turnAt) {
        C.turnAt = t + 2.5 + Math.random() * 4;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.9;
        C.tx = Math.cos(a) * r;
        C.tz = Math.sin(a) * r;
      }
      const sp = C.spin.position;
      const dx = (C.tx ?? 0) - sp.x;
      const dz = (C.tz ?? 0) - sp.z;
      const dist = Math.hypot(dx, dz);
      const moving = dist > 0.05 ? 1 : 0;
      if (moving) {
        const step = Math.min(dist, dt * 0.7);
        sp.x += (dx / dist) * step;
        sp.z += (dz / dist) * step;
        C.yaw = Math.atan2(dx, dz);
      }
      let d = C.yaw - C.spin.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      C.spin.rotation.y += d * Math.min(1, dt * 4);
      sp.y = 0.3 + (flyer ? 1.2 + Math.sin(t * 1.6 + i) * 0.3 : 0);
      C.model.userData.animate?.(t, moving, flyer ? 'fly' : moving ? 'walk' : 'idle');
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
