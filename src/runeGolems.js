// 🗿 MINI RUNE GOLEMS（小朋友 Issue #38：「MINI RUNE GOLEMS THAT YOU CAN EQUIP TO FOLLOW YOU (PUT THE RUNES TO THE FORGER AND
//   YOU CAN MAKE 50 DIFF VARIATIONS FOR GOLEMS AND GOLEMS FOLLOW YOU AND CAN GIVE BOOSTS EACH OF THEM IS DIFFERENT)」）
// 50 隻 = 5 種物料（🪵 木／🟠 銅／⚙️ 鐵／🧱 泥／🧊 冰）× 10 個樣（Pebble、Boulder、Totem、Knight、Owl、Crab、Mushroom、Crystal、Lantern、King）
// 每隻一個加成（data/runeForge.js：樣決定加乜，物料決定幾勁）；最多 GOLEM_EQUIP_MAX 隻跟住你（同一種加成加埋）
// 存檔：state.golems = { owned: { id: 幾多隻 }, equipped: [id…], forged: 總共打咗幾多隻, wild: { id: true }（🌿 Issue #41）}
// 🛒 Issue #41：Village Trade 嘅新 Golem（id 'trade-<樣>-<符文>'，data/villageTrade.js）同 Forge 嗰 50 隻一樣用；
//   🌿 Rune of the Wild：makeGolemWild(id) → 大啲、青苔藤蔓盔甲、心口 5 色符文 + 加成 × WILD_BOOST_MULT
//   golemVersion：有改（打／買／裝備／變 Wild）就 +1 → 所有 createGolemFollowers 自己 sync（Hub 同 Dimension 村各有一套）
//
// 用法（runeForge.js）：
//   buildGolem(id) → Group（userData.animate(t, moving)）；模型喺 golemModels.js
//   createGolemFollowers(scene) → { sync(), update(dt, time, { pos, feetY, yaw, visible }) }
//   golemPic(id) → HTML（細相，第一次影好先換）
//   forgeGolem(kind) → { id, dupe }（扣符文喺 runeForge.js 做）

import * as THREE from 'three';
import { state, save } from './state.js';
import { golemMult } from './aaBoost.js';
import { GOLEMS, golemInfo, GOLEM_EQUIP_MAX, GOLEM_SHAPES, GOLEM_BOOSTS, RUNE_IDS, runeInfo } from './data/runeForge.js';
import { buildGolemModel, TRADE_SHAPE_IDS } from './golemModels.js';
import { addWildLook } from './golemWild.js'; // 🌿 Issue #41：Rune of the Wild 嘅「加強版」樣
import { WILD_BOOST_MULT, WILD_SIZE } from './data/villageTrade.js';
import { makeThumbRenderer } from './thumbRenderer.js';

const PI = Math.PI;

// ---------- 存檔 ----------
export function golemSave() {
  if (!state.golems || typeof state.golems !== 'object') state.golems = {};
  const g = state.golems;
  g.owned ??= {};
  g.equipped = Array.isArray(g.equipped) ? g.equipped.filter((id) => golemInfo(id) && g.owned[id]).slice(-GOLEM_EQUIP_MAX) : []; // 舊存檔（以前 3 隻）：留最新嗰隻
  g.forged ??= 0;
  if (!g.wild || typeof g.wild !== 'object') g.wild = {}; // 🌿 Issue #41
  return g;
}
let golemVer = 0;
export const golemVersion = () => golemVer;
export const bumpGolems = () => { golemVer++; };
export const isWildGolem = (id) => !!golemSave().wild[id];
const pctOf = (id, g) => (isWildGolem(id) ? Math.round(g.pct * WILD_BOOST_MULT * 10) / 10 : g.pct);
export const golemPct = (id) => { const g = golemInfo(id); return g ? pctOf(id, g) : 0; };
// 🌿 變 Wild（扣嘢喺 trade 面板做）
export function makeGolemWild(id) {
  const s = golemSave();
  if (!s.owned[id] || s.wild[id]) return false;
  s.wild[id] = true;
  applyGolemBoosts();
  bumpGolems();
  return true;
}
// 🛒 買咗一隻（Village Trade）：同 forgeGolem 一樣入存檔，未夠位就自動跟住你
export function addGolem(id) {
  const g = golemInfo(id);
  if (!g) return null;
  const s = golemSave();
  const dupe = (s.owned[id] || 0) > 0;
  s.owned[id] = (s.owned[id] || 0) + 1;
  if (!dupe && s.equipped.length < GOLEM_EQUIP_MAX) s.equipped.push(id);
  applyGolemBoosts();
  bumpGolems();
  return { id, dupe };
}
export const golemsOwned = () => Object.keys(golemSave().owned).filter((id) => golemSave().owned[id] > 0 && golemInfo(id));

// 加成：每格（或者換裝備）計返 golemMult
export function applyGolemBoosts() {
  for (const k of Object.keys(golemMult)) golemMult[k] = 1;
  for (const id of golemSave().equipped) {
    const g = golemInfo(id);
    if (g) golemMult[g.boost] += pctOf(id, g) / 100;
  }
}
export function golemBoostSummary() {
  const out = {};
  for (const id of golemSave().equipped) {
    const g = golemInfo(id);
    if (g) out[g.boost] = (out[g.boost] || 0) + pctOf(id, g);
  }
  return Object.entries(out).map(([k, p]) => `${GOLEM_BOOSTS[k].emoji} ${GOLEM_BOOSTS[k].text(p)}`);
}

// 打一隻：kind = golem id（例如 'icy-king'，揀咗物料 + 樣 = 一定係嗰隻）、'wood'…'icy'（嗰種物料，隨機樣）或者 'mix'（50 隻入面隨機）
export function forgeGolem(kind, rand = Math.random) {
  const pool = golemInfo(kind) ? [golemInfo(kind)] : kind === 'mix' ? GOLEMS : GOLEMS.filter((g) => g.material === kind);
  const g = pool[Math.floor(rand() * pool.length)] || GOLEMS[0];
  const s = golemSave();
  const dupe = (s.owned[g.id] || 0) > 0;
  s.owned[g.id] = (s.owned[g.id] || 0) + 1;
  s.forged += 1;
  // 未夠位：自動跟住你
  if (!dupe && s.equipped.length < GOLEM_EQUIP_MAX) s.equipped.push(g.id);
  applyGolemBoosts();
  bumpGolems();
  return { id: g.id, dupe };
}
export function equipGolem(id) {
  const s = golemSave();
  if (!s.owned[id] || s.equipped.includes(id)) return false;
  if (s.equipped.length >= GOLEM_EQUIP_MAX) s.equipped.shift(); // 滿咗：最舊嗰隻返屋企
  s.equipped.push(id);
  applyGolemBoosts();
  bumpGolems();
  save();
  return true;
}
export function unequipGolem(id) {
  const s = golemSave();
  s.equipped = s.equipped.filter((x) => x !== id);
  applyGolemBoosts();
  bumpGolems();
  save();
}

// ---------- 模型（v2 喺 golemModels.js：關節 + 物料焊埋，每隻大約 25–35 個 mesh）----------
export function buildGolem(id, wild = isWildGolem(id)) {
  const info = golemInfo(id) || GOLEMS[0];
  const si = GOLEM_SHAPES.findIndex((s) => s.id === info.shape);
  const gi = (si >= 0 ? si : 10 + TRADE_SHAPE_IDS.indexOf(info.shape)) + RUNE_IDS.indexOf(info.material) * 2;
  const g = buildGolemModel(info, gi);
  if (wild) {
    addWildLook(g, info, gi);
    g.userData.scaleMul = WILD_SIZE;
  }
  return g;
}

// ---------- 跟住你 ----------
const SLOTS = [[-1.25, 1.3], [1.25, 1.3], [0, 2.3]]; // 你後面（本地 x, z；+z = 你後面）
const GOLEM_SCALE = 0.8;
export function createGolemFollowers(scene) {
  const live = []; // { id, g, wild, x, z, y, yaw, moving }
  let seenVer = -1;
  const root = new THREE.Group();
  root.name = 'runeGolems';
  scene.add(root);
  const api = {
    root,
    // from：新嚟嗰隻由邊度出現（例如 Rune Giant 個鐵砧頂：{ x, z, y }），之後自己行埋嚟
    sync(pos, from = null) {
      seenVer = golemVer;
      const want = golemSave().equipped;
      for (let i = live.length - 1; i >= 0; i--) {
        if (want.includes(live[i].id) && live[i].wild === isWildGolem(live[i].id)) continue; // 🌿 變咗 Wild = 換過隻樣
        live[i].g.removeFromParent();
        live.splice(i, 1);
      }
      for (const id of want) {
        if (live.some((l) => l.id === id)) continue;
        const g = buildGolem(id);
        g.scale.setScalar(GOLEM_SCALE);
        root.add(g);
        live.push({ id, g, wild: isWildGolem(id), x: from?.x ?? pos?.x ?? 0, z: from?.z ?? (pos?.z ?? 0) + 2, y: from?.y ?? 0, yaw: 0, moving: 0, pop: 0 });
      }
      applyGolemBoosts();
    },
    update(dt, time, { pos, feetY = 0, yaw = 0, visible = true }) {
      root.visible = visible;
      if (!visible) return;
      if (seenVer !== golemVer) api.sync(pos); // 🛒 Issue #41：第二套（Hub／Dimension 村）買咗／換咗 → 自己跟上
      const want = golemSave().equipped;
      live.sort((a, b) => want.indexOf(a.id) - want.indexOf(b.id));
      const s = Math.sin(yaw);
      const c = Math.cos(yaw);
      live.forEach((l, i) => {
        const [ox, oz] = SLOTS[i % SLOTS.length];
        // 鏡頭 yaw：望住 (-sin, -cos)；「後面」= (+sin, +cos)；「右」= (cos, -sin)
        const tx = pos.x + ox * c + oz * s;
        const tz = pos.z - ox * s + oz * c;
        const dx = tx - l.x;
        const dz = tz - l.z;
        const d = Math.hypot(dx, dz);
        if (d > 25) {
          l.x = tx;
          l.z = tz;
        } else if (d > 0.08) {
          const sp = Math.min(d, Math.max(2.5, d * 4) * dt);
          l.x += (dx / d) * sp;
          l.z += (dz / d) * sp;
        }
        const moving = Math.min(1, d / 0.6);
        l.moving += (moving - l.moving) * Math.min(1, dt * 6);
        // 行緊：面向行嘅方向；企定：望住你
        const face = l.moving > 0.3 ? Math.atan2(-dx, -dz) : Math.atan2(-(pos.x - l.x), -(pos.z - l.z));
        let diff = face - l.yaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        l.yaw += diff * Math.min(1, dt * 6);
        l.y += (feetY - l.y) * Math.min(1, dt * 8);
        l.pop = Math.min(1, l.pop + dt * 2.5);
        const pk = l.pop < 1 ? 1 + Math.sin(l.pop * PI) * 0.35 : 1;
        l.g.scale.setScalar(GOLEM_SCALE * (l.g.userData.scaleMul || 1) * Math.min(1, l.pop * 1.6) * pk);
        l.g.position.set(l.x, l.y, l.z);
        l.g.rotation.y = l.yaw; // 模型望住 -z（yaw = atan2(-dx, -dz)）
        l.g.userData.animate(time + i * 0.7, l.moving);
      });
    },
    get count() { return live.length; },
  };
  return api;
}

// ---------- 細相（面板用；同 animalPics.js 一樣慢慢影）----------
const picCache = new Map();
const queue = [];
let running = false;
let R = null;
let S = null;
let C = null;
function setupPics() {
  if (R) return;
  R = makeThumbRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.setPixelRatio(1);
  R.setSize(192, 192, false);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.setClearColor(0x000000, 0);
  S = new THREE.Scene();
  S.add(new THREE.HemisphereLight(0xffffff, 0x556677, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(2, 4, -4);
  S.add(sun);
  C = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  C.position.set(1.4, 1.35, -2.6);
  C.lookAt(0, 0.62, 0);
}
function shoot(key) {
  setupPics();
  const id = key.replace(/\|wild$/, '');
  const g = buildGolem(id, key.endsWith('|wild'));
  g.userData.animate(0.3, 0);
  g.rotation.y = -0.35;
  S.add(g);
  // 鏡頭跟大細對準（有啲高、有啲闊）
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const dist = Math.max(size.y, size.x * 0.9, 0.8) * 2.15;
  C.position.copy(c).add(new THREE.Vector3(0.45, 0.3, -1).normalize().multiplyScalar(dist));
  C.lookAt(c);
  R.render(S, C);
  const url = R.domElement.toDataURL('image/png');
  S.remove(g);
  g.traverse((o) => o.geometry && o.name !== 'aura' && o.geometry.dispose());
  return url;
}
function step() {
  const t0 = performance.now();
  while (queue.length && performance.now() - t0 < 12) {
    const id = queue.shift();
    let url = picCache.get(id);
    if (!url) {
      try {
        url = shoot(id);
      } catch (e) {
        console.warn('golem pic failed', id, e);
        continue;
      }
      picCache.set(id, url);
    }
    for (const el of document.querySelectorAll(`[data-golem-pic="${id}"]`)) el.innerHTML = `<img src="${url}" alt="">`;
  }
  if (queue.length) requestAnimationFrame(step);
  else running = false;
}
export function golemPic(id, { locked = false, wild = !locked && isWildGolem(id) } = {}) {
  const info = golemInfo(id);
  const key = wild ? `${id}|wild` : id; // 🌿 Wild 樣另外一張相
  const url = picCache.get(key);
  if (!url && !queue.includes(key)) {
    queue.push(key);
    if (!running) {
      running = true;
      requestAnimationFrame(step);
    }
  }
  const color = runeInfo(info.material).glow;
  return `<div class="golem-pic${locked ? ' locked' : ''}${wild ? ' wild' : ''}" data-golem-pic="${key}" style="--gc:${color}">${url ? `<img src="${url}" alt="">` : '<span>🗿</span>'}</div>`;
}
