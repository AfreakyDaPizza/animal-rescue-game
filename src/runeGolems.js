// 🗿 MINI RUNE GOLEMS（小朋友 Issue #38：「MINI RUNE GOLEMS THAT YOU CAN EQUIP TO FOLLOW YOU (PUT THE RUNES TO THE FORGER AND
//   YOU CAN MAKE 50 DIFF VARIATIONS FOR GOLEMS AND GOLEMS FOLLOW YOU AND CAN GIVE BOOSTS EACH OF THEM IS DIFFERENT)」）
// 50 隻 = 5 種物料（🪵 木／🟠 銅／⚙️ 鐵／🧱 泥／🧊 冰）× 10 個樣（Pebble、Boulder、Totem、Knight、Owl、Crab、Mushroom、Crystal、Lantern、King）
// 每隻一個加成（data/runeForge.js：樣決定加乜，物料決定幾勁）；最多 GOLEM_EQUIP_MAX 隻跟住你（同一種加成加埋）
// 存檔：state.golems = { owned: { id: 幾多隻 }, equipped: [id…], forged: 總共打咗幾多隻 }
//
// 用法（runeForge.js）：
//   buildGolem(id) → Group（userData.animate(t, moving)）；焊埋：每隻最多 3 個 mesh（身／發光／深色）
//   createGolemFollowers(scene) → { sync(), update(dt, time, { pos, feetY, yaw, visible }) }
//   golemPic(id) → HTML（細相，第一次影好先換）
//   forgeGolem(kind) → { id, dupe }（扣符文喺 runeForge.js 做）

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { state, save } from './state.js';
import { golemMult } from './aaBoost.js';
import { GOLEMS, golemInfo, GOLEM_EQUIP_MAX, GOLEM_SHAPES, GOLEM_BOOSTS, RUNE_IDS, runeInfo } from './data/runeForge.js';
import { glyphGeometry, stoneTexture } from './runeArt.js';
import { makeThumbRenderer } from './thumbRenderer.js';

const PI = Math.PI;

// ---------- 存檔 ----------
export function golemSave() {
  if (!state.golems || typeof state.golems !== 'object') state.golems = {};
  const g = state.golems;
  g.owned ??= {};
  g.equipped = Array.isArray(g.equipped) ? g.equipped.filter((id) => golemInfo(id) && g.owned[id]).slice(-GOLEM_EQUIP_MAX) : []; // 舊存檔（以前 3 隻）：留最新嗰隻
  g.forged ??= 0;
  return g;
}
export const golemsOwned = () => Object.keys(golemSave().owned).filter((id) => golemSave().owned[id] > 0 && golemInfo(id));

// 加成：每格（或者換裝備）計返 golemMult
export function applyGolemBoosts() {
  for (const k of Object.keys(golemMult)) golemMult[k] = 1;
  for (const id of golemSave().equipped) {
    const g = golemInfo(id);
    if (g) golemMult[g.boost] += g.pct / 100;
  }
}
export function golemBoostSummary() {
  const out = {};
  for (const id of golemSave().equipped) {
    const g = golemInfo(id);
    if (g) out[g.boost] = (out[g.boost] || 0) + g.pct;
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
  return { id: g.id, dupe };
}
export function equipGolem(id) {
  const s = golemSave();
  if (!s.owned[id] || s.equipped.includes(id)) return false;
  if (s.equipped.length >= GOLEM_EQUIP_MAX) s.equipped.shift(); // 滿咗：最舊嗰隻返屋企
  s.equipped.push(id);
  applyGolemBoosts();
  save();
  return true;
}
export function unequipGolem(id) {
  const s = golemSave();
  s.equipped = s.equipped.filter((x) => x !== id);
  applyGolemBoosts();
  save();
}

// ---------- 模型 ----------
// 物料：每種符文一套（共用 cache）
const MAT = {
  wood: { base: '#9a6a3f', metal: 0, rough: 0.85, dark: 0x4e3420 },
  copper: { base: '#c96a32', metal: 0.55, rough: 0.4, dark: 0x5d2a10 },
  iron: { base: '#8796a5', metal: 0.6, rough: 0.38, dark: 0x2f3a44 },
  clay: { base: '#b8664a', metal: 0, rough: 0.95, dark: 0x5a2a1c },
  icy: { base: '#b9e6f7', metal: 0.1, rough: 0.15, dark: 0x2c5d7a },
};
const matCache = new Map();
function mats(material) {
  if (matCache.has(material)) return matCache.get(material);
  const m = MAT[material];
  const r = runeInfo(material);
  const body = new THREE.MeshStandardMaterial({ color: 0xffffff, map: stoneTexture(m.base, RUNE_IDS.indexOf(material) + 2), metalness: m.metal, roughness: m.rough, flatShading: material === 'icy' });
  if (material === 'icy') {
    body.emissive = new THREE.Color(0x4fc3f7);
    body.emissiveIntensity = 0.25;
  }
  const glow = new THREE.MeshStandardMaterial({ color: r.glow, emissive: r.glow, emissiveIntensity: 2.2, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: m.dark, roughness: 0.8, metalness: m.metal * 0.5 });
  const out = { body, glow, dark };
  matCache.set(material, out);
  return out;
}

const rb = (w, h, d, r = 0.18) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r);
// 砌嘢：記低 [geometry, 'body'|'glow'|'dark']，最後同物料焊埋
function kit() {
  const list = { body: [], glow: [], dark: [] };
  const put = (which, geo, x, y, z, rx = 0, ry = 0, rz = 0, s = null) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s ? new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])) : new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    list[which].push(g);
  };
  return {
    box: (which, w, h, d, x, y, z, rx, ry, rz, r) => put(which, rb(w, h, d, r ?? 0.18), x, y, z, rx, ry, rz),
    cube: (which, w, h, d, x, y, z, rx, ry, rz) => put(which, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz),
    gem: (which, r, x, y, z, sy = 1.6, rx = 0, rz = 0) => put(which, new THREE.OctahedronGeometry(r, 0), x, y, z, rx, 0, rz, [1, sy, 1]),
    cone: (which, r, h, x, y, z, rx = 0, rz = 0, n = 6) => put(which, new THREE.ConeGeometry(r, h, n), x, y, z, rx, 0, rz),
    cyl: (which, rt, rbt, h, x, y, z, rx = 0, rz = 0, n = 8) => put(which, new THREE.CylinderGeometry(rt, rbt, h, n), x, y, z, rx, 0, rz),
    ball: (which, r, x, y, z, s = null) => put(which, new THREE.SphereGeometry(r, 10, 8), x, y, z, 0, 0, 0, s),
    glyph: (i, w, x, y, z, ry = PI) => put('glow', glyphGeometry(i, w, 0.035, 0.14), x, y, z, 0, ry, 0),
    finish(group, m) {
      for (const which of ['body', 'glow', 'dark']) {
        if (!list[which].length) continue;
        const mesh = new THREE.Mesh(mergeGeometries(list[which]), m[which]);
        mesh.castShadow = which === 'body';
        group.add(mesh);
        list[which].forEach((g) => g.dispose());
      }
    },
  };
}

// 眼：兩粒發光方塊（望住 -z）
const eyes = (k, y, z, w = 0.12, gap = 0.17, h = 0.08) => {
  for (const s of [-1, 1]) k.cube('glow', w, h, 0.04, s * gap, y, z);
};
// 細腳：兩嚿
const feet = (k, w = 0.22, gap = 0.18) => {
  for (const s of [-1, 1]) k.box('dark', w, 0.16, w * 1.15, s * gap, 0.08, -0.02);
};

// 每個樣點砌（高大約 1 米，望住 -z）；hover = 唔行路，浮住
const SHAPES = {
  pebble(k, gi) {
    k.box('body', 0.62, 0.55, 0.55, 0, 0.42, 0, 0, 0, 0, 0.4);
    k.box('body', 0.42, 0.34, 0.4, 0, 0.84, -0.02, 0, 0, 0, 0.4);
    eyes(k, 0.86, -0.22, 0.08, 0.1, 0.08);
    k.glyph(gi, 0.26, 0, 0.42, -0.28);
    for (const s of [-1, 1]) k.box('body', 0.14, 0.22, 0.14, s * 0.37, 0.4, 0, 0, 0, s * 0.3);
    feet(k, 0.18, 0.15);
  },
  boulder(k, gi) {
    k.box('body', 0.95, 0.72, 0.72, 0, 0.62, 0, 0, 0, 0, 0.3);
    k.box('body', 0.4, 0.3, 0.36, 0, 1.08, -0.08);
    eyes(k, 1.1, -0.27, 0.09, 0.09, 0.06);
    k.glyph(gi, 0.38, 0, 0.62, -0.37);
    for (const s of [-1, 1]) {
      k.box('body', 0.26, 0.6, 0.28, s * 0.6, 0.42, -0.02, 0, 0, s * 0.12);
      k.box('dark', 0.3, 0.18, 0.32, s * 0.64, 0.12, -0.04);
      k.gem('glow', 0.05, s * 0.3, 0.98, 0.1);
    }
    feet(k, 0.26, 0.24);
  },
  totem(k, gi) {
    for (let i = 0; i < 3; i++) {
      const y = 0.25 + i * 0.36;
      k.box(i === 1 ? 'dark' : 'body', 0.5 - i * 0.04, 0.34, 0.46 - i * 0.04, 0, y, 0, 0, 0, 0, 0.12);
      eyes(k, y + 0.04, -0.24 + i * 0.02, 0.08, 0.1, 0.05);
      k.cube('glow', 0.18, 0.03, 0.04, 0, y - 0.07, -0.24 + i * 0.02);
    }
    for (const s of [-1, 1]) k.box('body', 0.34, 0.08, 0.16, s * 0.32, 0.98, 0, 0, 0, s * 0.35);
    k.glyph(gi, 0.2, 0, 1.22, -0.05);
    k.gem('glow', 0.07, 0, 1.32, 0);
  },
  knight(k, gi) {
    k.box('body', 0.6, 0.56, 0.4, 0, 0.5, 0);
    k.box('body', 0.46, 0.42, 0.44, 0, 0.98, 0, 0, 0, 0, 0.12);
    k.cube('glow', 0.3, 0.06, 0.04, 0, 1.0, -0.23); // 頭盔眼縫
    k.cone('dark', 0.06, 0.26, 0, 1.3, 0, 0, 0, 4); // 頭盔尖
    for (const s of [-1, 1]) {
      k.box('dark', 0.24, 0.14, 0.4, s * 0.38, 0.8, 0, 0, 0, s * 0.25); // 膊甲
      k.box('body', 0.16, 0.42, 0.18, s * 0.38, 0.5, 0);
    }
    k.box('dark', 0.3, 0.42, 0.06, -0.42, 0.5, -0.18, 0, 0.3, 0); // 盾
    k.glyph(gi, 0.18, -0.42, 0.5, -0.22, PI + 0.3);
    k.glyph(gi + 3, 0.24, 0, 0.5, -0.21);
    feet(k, 0.2, 0.16);
  },
  owl(k, gi) {
    k.box('body', 0.62, 0.7, 0.55, 0, 0.62, 0, 0, 0, 0, 0.35);
    for (const s of [-1, 1]) {
      k.cyl('dark', 0.13, 0.13, 0.04, s * 0.15, 0.78, -0.28, PI / 2);
      k.cyl('glow', 0.07, 0.07, 0.05, s * 0.15, 0.78, -0.29, PI / 2);
      k.cone('body', 0.07, 0.22, s * 0.2, 1.05, 0, 0, s * -0.3, 4); // 耳毛
      k.box('body', 0.12, 0.44, 0.4, s * 0.36, 0.55, 0.02, 0, 0, s * 0.15); // 翼
    }
    k.cone('glow', 0.05, 0.1, 0, 0.66, -0.3, -PI / 2, 0, 4); // 嘴
    k.glyph(gi, 0.22, 0, 0.42, -0.28);
    for (const s of [-1, 1]) k.box('dark', 0.1, 0.08, 0.16, s * 0.12, 0.22, -0.08);
  },
  crab(k, gi) {
    k.box('body', 0.9, 0.36, 0.6, 0, 0.36, 0, 0, 0, 0, 0.3);
    for (const s of [-1, 1]) {
      k.cyl('dark', 0.03, 0.03, 0.22, s * 0.14, 0.62, -0.18);
      k.box('glow', 0.09, 0.09, 0.09, s * 0.14, 0.76, -0.18);
      k.box('body', 0.12, 0.12, 0.34, s * 0.5, 0.5, -0.24, -0.6, 0, 0); // 手臂
      k.box('body', 0.26, 0.2, 0.22, s * 0.56, 0.72, -0.42); // 鉗
      k.box('dark', 0.12, 0.08, 0.2, s * 0.62, 0.86, -0.44, 0, 0, s * 0.4); // 鉗口
      for (let i = 0; i < 3; i++) k.box('dark', 0.08, 0.22, 0.06, s * 0.44, 0.14, 0.18 - i * 0.16, 0, 0, s * 0.6);
    }
    k.glyph(gi, 0.22, 0, 0.36, -0.31);
  },
  mushroom(k, gi) {
    k.box('body', 0.42, 0.55, 0.4, 0, 0.34, 0, 0, 0, 0, 0.3);
    k.cyl('dark', 0.5, 0.58, 0.32, 0, 0.78, 0, 0, 0, 8); // 傘
    k.cyl('dark', 0.3, 0.5, 0.18, 0, 1.0, 0, 0, 0, 8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      k.ball('glow', 0.07, Math.cos(a) * 0.36, 0.94, Math.sin(a) * 0.36);
    }
    k.ball('glow', 0.08, 0, 1.12, 0);
    eyes(k, 0.46, -0.21, 0.07, 0.09, 0.07);
    k.glyph(gi, 0.14, 0, 0.26, -0.21);
    feet(k, 0.16, 0.12);
  },
  crystal(k, gi) {
    k.box('body', 0.56, 0.6, 0.48, 0, 0.6, 0, 0, 0, 0, 0.25);
    eyes(k, 0.72, -0.25, 0.09, 0.12, 0.07);
    k.glyph(gi, 0.2, 0, 0.5, -0.25);
    const spikes = [[0, 1.08, 0.02, 0.13, 2.2, 0, 0], [-0.18, 1.0, 0.08, 0.09, 1.8, 0, 0.4], [0.2, 0.98, 0.06, 0.1, 1.9, 0, -0.45], [0.08, 0.9, 0.26, 0.08, 1.6, 0.6, 0], [-0.1, 0.86, 0.24, 0.07, 1.6, 0.7, 0.3]];
    for (const [x, y, z, r, sy, rx, rz] of spikes) k.gem('glow', r, x, y, z, sy, rx, rz);
    for (const s of [-1, 1]) k.box('body', 0.14, 0.36, 0.16, s * 0.36, 0.58, 0, 0, 0, s * 0.2);
  },
  lantern(k, gi) {
    k.box('body', 0.5, 0.5, 0.44, 0, 0.45, 0, 0, 0, 0, 0.3);
    // 頭 = 燈籠：框 + 入面一粒發光核心
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.cube('dark', 0.05, 0.42, 0.05, x, 0.96, z);
    k.box('dark', 0.5, 0.06, 0.5, 0, 0.74, 0, 0, 0, 0, 0.2);
    k.box('dark', 0.5, 0.06, 0.5, 0, 1.18, 0, 0, 0, 0, 0.2);
    k.gem('glow', 0.14, 0, 0.96, 0, 1.4);
    k.ball('glow', 0.09, 0, 0.96, 0, [1, 1, 1]);
    k.cyl('dark', 0.03, 0.03, 0.16, 0, 1.28, 0); // 吊環
    k.cube('dark', 0.24, 0.04, 0.04, 0, 1.36, 0);
    eyes(k, 0.52, -0.23, 0.07, 0.1, 0.06);
    k.glyph(gi, 0.14, 0, 0.32, -0.23);
    for (const s of [-1, 1]) k.box('body', 0.12, 0.3, 0.14, s * 0.32, 0.42, 0, 0, 0, s * 0.25);
  },
  king(k, gi) {
    k.box('body', 0.66, 0.62, 0.48, 0, 0.5, 0, 0, 0, 0, 0.25);
    k.box('body', 0.46, 0.4, 0.42, 0, 1.0, 0);
    eyes(k, 1.04, -0.22, 0.09, 0.1, 0.07);
    k.box('dark', 0.3, 0.2, 0.08, 0, 0.84, -0.22); // 鬚
    // 皇冠
    k.box('glow', 0.5, 0.08, 0.46, 0, 1.24, 0, 0, 0, 0, 0.2);
    for (const [x, z] of [[-0.2, -0.2], [0, -0.21], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.cone('glow', 0.06, 0.18, x, 1.36, z, 0, 0, 4);
    k.gem('dark', 0.05, 0, 1.25, -0.24);
    // 披風
    k.box('dark', 0.7, 0.7, 0.06, 0, 0.55, 0.27, 0.12, 0, 0, 0.1);
    k.glyph(gi, 0.24, 0, 0.5, -0.25);
    for (const s of [-1, 1]) k.box('body', 0.16, 0.42, 0.18, s * 0.42, 0.52, 0, 0, 0, s * 0.15);
    feet(k, 0.2, 0.16);
  },
};
const HOVER = new Set(['owl', 'crystal', 'lantern']);

export function buildGolem(id) {
  const info = golemInfo(id) || GOLEMS[0];
  const g = new THREE.Group();
  const inner = new THREE.Group(); // 郁嘅部分（彈、擺）
  g.add(inner);
  const k = kit();
  const gi = GOLEM_SHAPES.findIndex((s) => s.id === info.shape) + RUNE_IDS.indexOf(info.material) * 2;
  SHAPES[info.shape](k, gi);
  k.finish(inner, mats(info.material));
  const hover = HOVER.has(info.shape);
  g.userData.info = info;
  g.userData.hover = hover;
  g.userData.animate = (t, moving) => {
    if (hover) {
      inner.position.y = 0.25 + Math.sin(t * 2.2) * 0.08;
      inner.rotation.z = Math.sin(t * 1.3) * 0.06;
      inner.rotation.x = moving * 0.18;
    } else {
      const hop = Math.abs(Math.sin(t * 8)) * 0.12 * moving;
      inner.position.y = hop;
      inner.rotation.z = Math.sin(t * 8) * 0.12 * moving + Math.sin(t * 1.5) * 0.02;
      const sq = 1 + Math.sin(t * 2.4) * 0.025 * (1 - moving);
      inner.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    }
  };
  return g;
}

// ---------- 跟住你 ----------
const SLOTS = [[-1.25, 1.3], [1.25, 1.3], [0, 2.3]]; // 你後面（本地 x, z；+z = 你後面）
const GOLEM_SCALE = 0.8;
export function createGolemFollowers(scene) {
  const live = []; // { id, g, x, z, y, yaw, moving }
  const root = new THREE.Group();
  root.name = 'runeGolems';
  scene.add(root);
  const api = {
    root,
    // from：新嚟嗰隻由邊度出現（例如 Rune Giant 個鐵砧頂：{ x, z, y }），之後自己行埋嚟
    sync(pos, from = null) {
      const want = golemSave().equipped;
      for (let i = live.length - 1; i >= 0; i--) {
        if (want.includes(live[i].id)) continue;
        live[i].g.removeFromParent();
        live.splice(i, 1);
      }
      for (const id of want) {
        if (live.some((l) => l.id === id)) continue;
        const g = buildGolem(id);
        g.scale.setScalar(GOLEM_SCALE);
        root.add(g);
        live.push({ id, g, x: from?.x ?? pos?.x ?? 0, z: from?.z ?? (pos?.z ?? 0) + 2, y: from?.y ?? 0, yaw: 0, moving: 0, pop: 0 });
      }
      applyGolemBoosts();
    },
    update(dt, time, { pos, feetY = 0, yaw = 0, visible = true }) {
      root.visible = visible;
      if (!visible) return;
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
        l.g.scale.setScalar(GOLEM_SCALE * Math.min(1, l.pop * 1.6) * pk);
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
function shoot(id) {
  setupPics();
  const g = buildGolem(id);
  g.userData.animate(0.3, 0);
  g.rotation.y = -0.35;
  S.add(g);
  R.render(S, C);
  const url = R.domElement.toDataURL('image/png');
  S.remove(g);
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
export function golemPic(id, { locked = false } = {}) {
  const info = golemInfo(id);
  const url = picCache.get(id);
  if (!url && !queue.includes(id)) {
    queue.push(id);
    if (!running) {
      running = true;
      requestAnimationFrame(step);
    }
  }
  const color = runeInfo(info.material).glow;
  return `<div class="golem-pic${locked ? ' locked' : ''}" data-golem-pic="${id}" style="--gc:${color}">${url ? `<img src="${url}" alt="">` : '<span>🗿</span>'}</div>`;
}
