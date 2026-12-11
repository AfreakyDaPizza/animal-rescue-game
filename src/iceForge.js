// ❄️ ICE FORGE（Issue #38，小朋友 2026-12-09：
//   「REPLACE THE RANGER GYM WITH THE NEW ICE FORGE (NOT UNLOCKED YET UNTIL THIS SUNDAY MAKE IT LOOK GOOD)」）
// 起喺以前 Ranger Gym（之前壓爛咗）個位：世界座標 x -15…15、z 101…127，大門 (0, 100) 向住前院（-z）
// 外面：冰藍石牆 + 冰柱角、積雪尖頂、屋簷冰條、山牆上面大「❄️ ICE FORGE」牌、
//       大門左邊石爐（藍色冰火）+ 煙囪沿牆起到屋頂以上（噴霜煙）、鐵砧（打出冰火花）、淬火水槽、
//       冰封武器架、冰晶簇、右邊仲起緊（棚架 + 冰磚，Collab Ranger 未救就困喺度：gymRuins.js）
// 🔒 ICE_FORGE_OPEN_DATE（本地日期）之前：大門有鐵鏈 + 發光鎖 + 「🔒 OPENS SUNDAY!」倒數牌，入唔到
//    提早開：state.iceForgeEarly（秘密控制台可以加）或者 game.iceForge.open()（開發用，唔存檔）
// 開咗門之後撳 E 會叫 forge.onEnter() → 🔮 Rune 階段（Issue #38）：src/runeForge.js 設定，傳送入大廳（runeForgeHall.js）見 🗿 Rune Giant
//
// 用法（gymRuins.js）：const forge = createIceForge(parent)；forge.update(dt, time, pos)；
//   forge.isOpen()、forge.doorPrompt()、forge.interaction(pos)、forge.cols（撞嘢，跟 Gym 出現先加）

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { makeSign, dynamicSign, THEMES } from './signs.js';
import { bakeStatic } from './world.js';
import { state } from './state.js';

export const ICE_FORGE_OPEN_DATE = '2026-12-11'; // 小朋友 2026-12-11：「open the forge」（本來星期日 12-13）
export const forgeFlags = { debug: false }; // game.iceForge.open()：唔理日子即刻開（唔存檔）

const openDate = () => {
  const [y, m, d] = ICE_FORGE_OPEN_DATE.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const isIceForgeOpen = (now = new Date()) => forgeFlags.debug || !!state.iceForgeEarly || now >= openDate();
export const iceForgeDateText = () => openDate().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export function iceForgeCountdown(now = new Date()) {
  const s = Math.max(0, Math.floor((openDate() - now) / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d >= 1) return `${d} day${d > 1 ? 's' : ''} ${h} h ${m} min`;
  return `${h} h ${m} min ${s % 60} s`;
}

// ---- 位置（世界座標）----
const FRONT = 100.8; // 前牆外面
const W2 = 15; // 半闊
const BACK = 127;
const WALL_H = 9;
const BASE = 0.6; // 石腳高
const DOOR_HALF = 3.4;
const DOOR_H = 6.2;
export const HEARTH = { x: -8.6, z: 99.4 }; // 石爐（大門左邊）
export const ANVIL = { x: -6.4, z: 95.6 };

const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const materials = new Map();
const mat = (color, extra = {}) => {
  const key = color + JSON.stringify(extra);
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra }));
  return materials.get(key);
};
const glow = (color, k = 2, extra = {}) => mat(color, { emissive: color, emissiveIntensity: k, ...extra });
function add(parent, geo, material, x, y, z, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rbox = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.18);
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let softDot = null;
const dotTexture = () =>
  (softDot ??= canvasTex(64, 64, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
  }));

// 冰藍石磚紋理（一格 = 2 米 × 1 米 嘅石，罅有霜）
let stoneTex = null;
function stoneTexture() {
  if (stoneTex) return stoneTex;
  stoneTex = canvasTex(256, 256, (g, w, h) => {
    const rnd = seeded(77);
    g.fillStyle = '#9fb7c8';
    g.fillRect(0, 0, w, h);
    const rows = 8;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? 32 : 0;
      for (let x = -64 + off; x < w; x += 64) {
        const v = 0.78 + rnd() * 0.22;
        g.fillStyle = `rgb(${Math.round(92 * v)},${Math.round(120 * v)},${Math.round(142 * v)})`;
        g.fillRect(x + 3, r * rh + 3, 58, rh - 6);
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.fillRect(x + 3, r * rh + 3, 58, 5); // 石頂少少光
        if (rnd() < 0.45) {
          g.fillStyle = 'rgba(225,245,254,0.55)'; // 霜
          g.fillRect(x + 6 + rnd() * 30, r * rh + 4, 8 + rnd() * 20, 3);
        }
      }
    }
    g.fillStyle = 'rgba(225,245,254,0.35)'; // 底部結霜
    g.fillRect(0, h - 10, w, 10);
  });
  stoneTex.magFilter = THREE.NearestFilter;
  return stoneTex;
}
const stoneMat = (rx, ry) => {
  const t = stoneTexture().clone();
  t.needsUpdate = true;
  t.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
};

// 冰晶簇：幾條長八面體，淺藍半透明 + 發光
function crystals(root, x, z, s = 1, seed = 1) {
  const rnd = seeded(seed * 97 + 13);
  const ice = glow(0x80deea, 0.55, { transparent: true, opacity: 0.85, roughness: 0.1, metalness: 0.1 });
  const ice2 = glow(0xb3e5fc, 0.4, { transparent: true, opacity: 0.8, roughness: 0.1 });
  for (let i = 0; i < 7; i++) {
    const h = (1.2 + rnd() * 2.4) * s * (i === 0 ? 1.4 : 1);
    const m = add(root, new THREE.OctahedronGeometry(0.5 * s, 0), i % 2 ? ice2 : ice, x + (rnd() - 0.5) * 1.6 * s, h * 0.35, z + (rnd() - 0.5) * 1.6 * s, false);
    m.scale.set(0.55 + rnd() * 0.3, h, 0.55 + rnd() * 0.3);
    m.rotation.set((rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7);
  }
}

// 冰封武器架：木架 + 劍、斧、鎚，全部包喺一舊透明冰入面
function weaponRack(root, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const wood = mat(0x5d4037);
  for (const s of [-1, 1]) add(g, box(0.22, 2.6, 0.22), wood, s * 1.5, 1.3, 0);
  for (const y of [0.5, 2.3]) add(g, box(3.3, 0.18, 0.3), wood, 0, y, 0);
  const steel = mat(0xcfd8dc, { metalness: 0.8, roughness: 0.25 });
  const iceBlade = glow(0x4fc3f7, 0.9, { metalness: 0.5, roughness: 0.2 });
  const grip = mat(0x3e2723);
  // 劍 ×2
  for (const [px, blade] of [[-0.9, iceBlade], [0.9, steel]]) {
    add(g, box(0.16, 1.7, 0.05), blade, px, 1.55, 0.1);
    add(g, box(0.6, 0.1, 0.12), mat(0xffd54f, { metalness: 0.7 }), px, 0.68, 0.1);
    add(g, box(0.1, 0.45, 0.1), grip, px, 0.42, 0.1);
  }
  // 斧
  add(g, box(0.1, 1.9, 0.1), grip, 0, 1.35, 0.12);
  add(g, box(0.55, 0.5, 0.06), iceBlade, 0.22, 2.0, 0.12);
  // 冰包住
  add(g, rbox(3.6, 2.9, 0.9), mat(0xb3e5fc, { transparent: true, opacity: 0.38, roughness: 0.05, metalness: 0.1, depthWrite: false }), 0, 1.45, 0.05, false);
  for (let i = 0; i < 6; i++) add(g, new THREE.ConeGeometry(0.07, 0.45, 5), glow(0xe1f5fe, 0.4), -1.6 + i * 0.64, 2.75, 0.4, false).rotation.x = Math.PI; // 冰條
  root.add(g);
}

export function createIceForge(parent) {
  const root = new THREE.Group();
  parent.add(root);
  const still = new THREE.Group(); // 唔郁：最後 bake
  const live = new THREE.Group();
  root.add(live);
  const updates = [];
  const rnd = seeded(4242);

  // ---- 地基：深色石台 + 前面兩級石級 ----
  const slate = mat(0x37474f, { roughness: 0.95 });
  const slateLite = mat(0x546e7a, { roughness: 0.9 });
  add(still, box(W2 * 2 + 1.6, BASE, BACK - FRONT + 1.6), slate, 0, BASE / 2, (FRONT + BACK) / 2);
  add(still, box(DOOR_HALF * 2 + 2, 0.3, 1.2), slateLite, 0, 0.15, FRONT - 0.9);
  // 雪地（前院）：門口前面一塊雪
  const snow = mat(0xf5fbff, { roughness: 1 });
  add(still, new THREE.CylinderGeometry(9, 9.5, 0.08, 40), snow, 0, 0.04, FRONT - 3.5, false).scale.z = 0.45;

  // ---- 牆：四邊石磚 + 腳線冰帶 ----
  // 前牆：大門位留個窿（開門見到入面藍光）
  for (const s of [-1, 1]) add(still, box(W2 - DOOR_HALF, WALL_H, 0.8), stoneMat(5.8, 4.5), s * (W2 + DOOR_HALF) / 2, BASE + WALL_H / 2, FRONT + 0.4);
  add(still, box(DOOR_HALF * 2, WALL_H - DOOR_H, 0.8), stoneMat(3.4, 1.4), 0, BASE + DOOR_H + (WALL_H - DOOR_H) / 2, FRONT + 0.4);
  add(still, box(W2 * 2, WALL_H, 0.8), stoneMat(15, 4.5), 0, BASE + WALL_H / 2, BACK - 0.4);
  for (const s of [-1, 1]) add(still, box(0.8, WALL_H, BACK - FRONT), stoneMat(13, 4.5), s * (W2 - 0.4), BASE + WALL_H / 2, (FRONT + BACK) / 2);
  const iceBand = glow(0x4dd0e1, 0.6, { roughness: 0.2 });
  add(still, box(W2 * 2 + 0.3, 0.35, 0.3), iceBand, 0, BASE + 0.4, FRONT - 0.05, false);
  add(still, box(W2 * 2 + 0.3, 0.35, 0.3), iceBand, 0, BASE + WALL_H - 0.5, FRONT - 0.05, false);
  // 四個角：透明冰柱（發光）
  const icePillar = glow(0x80deea, 0.45, { transparent: true, opacity: 0.9, roughness: 0.08, metalness: 0.15 });
  for (const sx of [-1, 1]) for (const z of [FRONT, BACK]) {
    add(still, rbox(1.5, WALL_H + 0.8, 1.5), icePillar, sx * W2, BASE + (WALL_H + 0.8) / 2, z, false);
    add(still, new THREE.OctahedronGeometry(0.75, 0), glow(0xe0f7fa, 1.2), sx * W2, BASE + WALL_H + 1.5, z, false).scale.y = 1.6;
  }
  // 窗：前牆兩個發光冰窗（有鐵框十字）
  for (const x of [-12.2, 9.4]) {
    add(still, box(2.4, 2.8, 0.2), glow(0x29b6f6, 1.1), x, BASE + 5.6, FRONT - 0.02, false);
    add(still, box(2.8, 0.22, 0.3), mat(0x263238, { metalness: 0.6 }), x, BASE + 7.05, FRONT - 0.08, false);
    add(still, box(2.8, 0.22, 0.3), mat(0x263238, { metalness: 0.6 }), x, BASE + 4.15, FRONT - 0.08, false);
    add(still, box(0.16, 2.8, 0.26), mat(0x263238, { metalness: 0.6 }), x, BASE + 5.6, FRONT - 0.08, false);
    add(still, box(2.8, 0.14, 0.26), mat(0x263238, { metalness: 0.6 }), x, BASE + 5.6, FRONT - 0.08, false);
    add(still, box(3, 0.25, 0.7), snow, x, BASE + 4.0, FRONT - 0.3, false); // 窗台積雪
  }

  // ---- 屋頂：前後向嘅尖頂（屋脊沿 z），深藍木瓦 + 厚積雪；前後山牆 ----
  const RISE = 5.6;
  const EAVE = W2 + 1.2;
  const slope = Math.atan2(RISE, EAVE);
  const roofLen = Math.hypot(EAVE, RISE) + 0.4;
  const top = BASE + WALL_H;
  const roofMat = mat(0x1a3a5c, { roughness: 0.85 });
  for (const s of [-1, 1]) {
    const p = add(still, box(roofLen, 0.55, BACK - FRONT + 2.6), roofMat, (s * EAVE) / 2, top + RISE / 2 + 0.1, (FRONT + BACK) / 2);
    p.rotation.z = -s * slope;
    const sn = add(still, box(roofLen - 0.3, 0.5, BACK - FRONT + 2.2), snow, (s * EAVE) / 2 - s * 0.08, top + RISE / 2 + 0.55, (FRONT + BACK) / 2, false);
    sn.rotation.z = -s * slope;
    // 瓦行（間條）
    for (let k = 1; k < 6; k++) {
      const d = (k / 6) * roofLen - roofLen / 2;
      const row = add(still, box(0.12, 0.16, BACK - FRONT + 2.62), mat(0x0d2840), (s * EAVE) / 2 + Math.cos(slope) * d * s, top + RISE / 2 + 0.38 + -Math.sin(slope) * d, (FRONT + BACK) / 2, false);
      row.rotation.z = -s * slope;
    }
  }
  add(still, box(0.9, 0.9, BACK - FRONT + 2.8), snow, 0, top + RISE + 0.45, (FRONT + BACK) / 2, false); // 屋脊積雪
  // 山牆（三角形）
  const tri = new THREE.Shape();
  tri.moveTo(-W2, 0);
  tri.lineTo(W2, 0);
  tri.lineTo(0, RISE - 0.1);
  tri.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(tri, { depth: 0.8, bevelEnabled: false });
  const gableMat = mat(0x2c4a63, { roughness: 0.9 });
  for (const z of [FRONT, BACK - 0.8]) add(still, gableGeo, gableMat, 0, top, z);
  // 前山牆上面嘅木交叉
  for (const a of [0.5, -0.5]) add(still, box(9.4, 0.32, 0.25), mat(0x4e342e), 0, top + 1.9, FRONT - 0.1, false).rotation.z = a;
  // 屋簷冰條（前後兩邊）
  const icicle = glow(0xe1f5fe, 0.5, { transparent: true, opacity: 0.92, roughness: 0.05 });
  for (const sx of [-1, 1]) {
    for (let z = FRONT - 1; z <= BACK + 1; z += 0.9) {
      const h = 0.5 + rnd() * 1.4;
      add(still, new THREE.ConeGeometry(0.14 + rnd() * 0.1, h, 5), icicle, sx * (EAVE - 0.1), top - 0.2 - h / 2, z, false).rotation.x = Math.PI;
    }
  }
  for (let x = -EAVE + 0.6; x <= EAVE - 0.6; x += 0.8) {
    // 前面：沿住斜屋頂邊
    const y = top + RISE * (1 - Math.abs(x) / EAVE) - 0.1;
    if (Math.abs(x) < 6.2 && y > top + 2.5) continue; // 大牌嗰度唔好遮住
    const h = 0.4 + rnd() * 1.1;
    add(still, new THREE.ConeGeometry(0.12 + rnd() * 0.08, h, 5), icicle, x, y - h / 2, FRONT - 1.05, false).rotation.x = Math.PI;
  }

  // ---- 大牌：「❄️ ICE FORGE」掛喺前山牆（發光冰框）----
  const signY = top + 2.3;
  add(still, rbox(11.6, 3, 0.5), mat(0x0d47a1, { roughness: 0.4 }), 0, signY, FRONT - 0.55);
  const frame = add(live, rbox(12, 3.4, 0.3), new THREE.MeshStandardMaterial({ color: 0x40c4ff, emissive: 0x40c4ff, emissiveIntensity: 1.4 }), 0, signY, FRONT - 0.45, false);
  const big = makeSign([{ text: '❄️ ICE FORGE ❄️', size: 0.58 }, { text: 'Frozen weapons · Frosty power', size: 0.2, color: '#e1f5fe' }], 11, 2.6, THEMES.ice);
  big.position.set(0, signY, FRONT - 0.85);
  big.rotation.y = Math.PI; // 面向 -z（前院）
  live.add(big);
  // 牌頂：交叉嘅鎚同冰劍
  const emblem = new THREE.Group();
  emblem.position.set(0, signY + 2.3, FRONT - 0.7);
  live.add(emblem);
  const hammer = new THREE.Group();
  add(hammer, box(0.22, 2.4, 0.22), mat(0x5d4037), 0, 0, 0);
  add(hammer, rbox(1.1, 0.6, 0.6), mat(0x90a4ae, { metalness: 0.8, roughness: 0.3 }), 0, 1.2, 0);
  hammer.rotation.z = 0.7;
  emblem.add(hammer);
  const sword = new THREE.Group();
  add(sword, box(0.26, 2.2, 0.08), glow(0x4fc3f7, 1.6), 0, 0.3, 0);
  add(sword, box(0.9, 0.16, 0.14), mat(0xffd54f, { metalness: 0.7 }), 0, -0.8, 0);
  add(sword, box(0.16, 0.6, 0.16), mat(0x3e2723), 0, -1.15, 0);
  sword.rotation.z = -0.7;
  emblem.add(sword);
  const flake = add(emblem, new THREE.OctahedronGeometry(0.45, 0), glow(0xe0f7fa, 2.2), 0, 0.1, -0.25, false);

  // ---- 大門：兩扇冰封鐵門 + 半圓冰拱 ----
  const doorZ = FRONT - 0.1;
  const inside = add(live, box(DOOR_HALF * 2 + 0.1, DOOR_H + 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x0288d1, emissive: 0x0288d1, emissiveIntensity: 0.9 }), 0, BASE + DOOR_H / 2, FRONT + 0.75, false); // 入面藍光（開門先見）
  const arch = add(still, new THREE.TorusGeometry(DOOR_HALF + 0.35, 0.45, 8, 28, Math.PI), glow(0x4dd0e1, 0.9, { roughness: 0.15 }), 0, BASE + DOOR_H, doorZ - 0.15, false);
  arch.scale.y = 0.7;
  add(still, new THREE.CircleGeometry(DOOR_HALF + 0.1, 28, 0, Math.PI), mat(0x263238, { metalness: 0.5, side: THREE.DoubleSide }), 0, BASE + DOOR_H, doorZ - 0.05, false).scale.y = 0.7;
  for (const s of [-1, 1]) {
    add(still, rbox(1, DOOR_H + 0.4, 1), icePillar, s * (DOOR_HALF + 0.45), BASE + (DOOR_H + 0.4) / 2, doorZ - 0.15, false);
    add(still, new THREE.ConeGeometry(0.55, 1.2, 6), glow(0xe0f7fa, 0.8), s * (DOOR_HALF + 0.45), BASE + DOOR_H + 1.1, doorZ - 0.15, false);
  }
  const doorMat = mat(0x37474f, { metalness: 0.65, roughness: 0.35 });
  const band = mat(0x90a4ae, { metalness: 0.85, roughness: 0.25 });
  const frost = mat(0xe1f5fe, { transparent: true, opacity: 0.45, roughness: 0.1, depthWrite: false });
  const doors = [-1, 1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(s * DOOR_HALF, BASE, doorZ);
    live.add(hinge);
    const w = DOOR_HALF;
    add(hinge, box(w, DOOR_H, 0.3), doorMat, -s * w / 2, DOOR_H / 2, 0);
    for (const y of [0.8, DOOR_H / 2, DOOR_H - 0.8]) add(hinge, box(w, 0.28, 0.36), band, -s * w / 2, y, 0, false);
    for (let i = 0; i < 4; i++) for (const y of [0.8, DOOR_H / 2, DOOR_H - 0.8]) add(hinge, new THREE.SphereGeometry(0.09, 6, 4), band, -s * (0.35 + i * 0.85), y, -0.2, false);
    add(hinge, box(w * 0.9, DOOR_H * 0.35, 0.05), frost, -s * w / 2, 0.9, -0.19, false); // 底下結霜
    add(hinge, new THREE.TorusGeometry(0.28, 0.06, 6, 14), band, -s * (w - 0.5), DOOR_H / 2 - 0.6, -0.25, false); // 門環
    return hinge;
  });

  // ---- 🔒 鎖：鐵鏈打交叉 + 發光大鎖 + 倒數牌 ----
  const lockG = new THREE.Group();
  live.add(lockG);
  const chainMat = mat(0x9e9e9e, { metalness: 0.85, roughness: 0.3 });
  const linkGeo = new THREE.TorusGeometry(0.17, 0.05, 5, 10);
  for (const [x1, y1, x2, y2] of [[-3.2, 5.8, 3.2, 1.0], [3.2, 5.8, -3.2, 1.0]]) {
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const l = add(lockG, linkGeo, chainMat, x1 + (x2 - x1) * k, BASE + y1 + (y2 - y1) * k, doorZ - 0.32, false);
      l.rotation.z = Math.atan2(y2 - y1, x2 - x1);
      l.rotation.x = i % 2 ? Math.PI / 2 : 0;
    }
  }
  const padlock = new THREE.Group();
  padlock.position.set(0, BASE + 3.4, doorZ - 0.5);
  lockG.add(padlock);
  add(padlock, rbox(1.1, 0.95, 0.4), mat(0x1565c0, { metalness: 0.7, roughness: 0.25 }), 0, 0, 0);
  add(padlock, new THREE.TorusGeometry(0.36, 0.1, 6, 16, Math.PI), mat(0xb0bec5, { metalness: 0.9, roughness: 0.2 }), 0, 0.45, 0);
  const keyhole = add(padlock, new THREE.CircleGeometry(0.13, 12), new THREE.MeshStandardMaterial({ color: 0x80ffff, emissive: 0x80ffff, emissiveIntensity: 3 }), 0, 0.05, -0.21, false);
  keyhole.rotation.y = Math.PI;
  add(padlock, box(0.08, 0.25, 0.02), glow(0x80ffff, 3), 0, -0.13, -0.21, false);
  // 倒數牌（掛喺鐵鏈上面，大門正中）
  const board = dynamicSign(6.2, 2.1);
  board.mesh.position.set(0, BASE + 5.5, doorZ - 0.62);
  board.mesh.rotation.y = Math.PI;
  lockG.add(board.mesh);
  for (const s of [-1, 1]) add(lockG, box(0.05, 0.7, 0.05), chainMat, s * 2.5, BASE + 6.75, doorZ - 0.55, false);
  // 門口前面兩支冰燈柱
  for (const s of [-1, 1]) {
    const x = s * (DOOR_HALF + 2.4);
    add(still, rbox(0.6, 0.5, 0.6), slate, x, 0.25, FRONT - 1.6);
    add(still, box(0.22, 3.2, 0.22), mat(0x263238, { metalness: 0.6 }), x, 1.8, FRONT - 1.6);
    add(still, rbox(0.75, 0.9, 0.75), glow(0x80deea, 1.8, { transparent: true, opacity: 0.9 }), x, 3.7, FRONT - 1.6, false);
    add(still, new THREE.ConeGeometry(0.62, 0.5, 4), mat(0x263238, { metalness: 0.6 }), x, 4.4, FRONT - 1.6).rotation.y = Math.PI / 4;
  }

  // ---- 🔥 石爐（藍色冰火）+ 沿牆起嘅煙囪 ----
  const H = HEARTH;
  const hearthStone = stoneMat(2, 2);
  add(still, box(4.4, 3.2, 2.4), hearthStone, H.x, 1.6, H.z);
  add(still, box(4.8, 0.4, 2.8), slate, H.x, 3.3, H.z);
  add(still, box(2.6, 1.7, 0.2), mat(0x050a10), H.x, 1.35, H.z - 1.15, false); // 爐口（黑）
  const archMouth = add(still, new THREE.TorusGeometry(1.3, 0.22, 6, 16, Math.PI), glow(0xff7043, 0.0, { color: 0x263238, metalness: 0.6 }), H.x, 2.2, H.z - 1.25, false);
  archMouth.scale.y = 0.5;
  // 爐罩（梯形）+ 煙囪
  const hood = add(still, new THREE.CylinderGeometry(1.0, 2.0, 2.2, 4), hearthStone, H.x, 4.6, H.z + 0.2);
  hood.rotation.y = Math.PI / 4;
  const CH_TOP = top + RISE + 3.2;
  add(still, box(2.0, CH_TOP - 5.6, 1.7), stoneMat(1, 7), H.x, 5.6 + (CH_TOP - 5.6) / 2, H.z + 0.4);
  add(still, box(2.5, 0.5, 2.2), slate, H.x, CH_TOP, H.z + 0.4);
  add(still, box(2.4, 0.3, 2.1), snow, H.x, CH_TOP + 0.38, H.z + 0.4, false);
  add(still, box(2.2, 0.25, 1.9), glow(0x00e5ff, 1.6), H.x, CH_TOP - 0.5, H.z + 0.4, false); // 煙囪頂冰光帶
  // 冰火：幾條錐形，閃下閃下
  const flames = [];
  const fireCols = [0x00e5ff, 0x40c4ff, 0xe0f7fa, 0x18ffff];
  for (let i = 0; i < 7; i++) {
    const f = add(live, new THREE.ConeGeometry(0.3 + (i % 3) * 0.08, 1, 6), new THREE.MeshBasicMaterial({ color: fireCols[i % 4], transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), H.x - 0.9 + i * 0.3, 0.9, H.z - 0.95, false);
    flames.push({ f, ph: i * 1.7, base: 0.7 + (i % 3) * 0.25 });
  }
  add(live, box(2.3, 0.25, 0.6), glow(0x00b8d4, 2.6), H.x, 0.35, H.z - 0.95, false); // 炭
  const fireLight = new THREE.PointLight(0x40c4ff, 26, 15, 1.6);
  fireLight.position.set(H.x, 1.8, H.z - 2.2);
  live.add(fireLight);
  // 風箱（爐右邊）
  const bellows = new THREE.Group();
  bellows.position.set(H.x - 2.9, 0.9, H.z - 0.4);
  live.add(bellows);
  add(bellows, box(0.9, 0.12, 1.6), mat(0x6d4c41), 0, 0.35, 0);
  add(bellows, box(0.9, 0.12, 1.6), mat(0x6d4c41), 0, -0.35, 0);
  const leather = add(bellows, box(0.8, 0.6, 1.4), mat(0x8d6e63), 0, 0, 0);
  add(still, box(0.2, 0.9, 0.2), mat(0x4e342e), H.x - 2.9, 0.45, H.z - 0.4);

  // ---- 🔨 鐵砧（樹頭上面）+ 發光冰錠 + 鎚仔 ----
  const A = ANVIL;
  add(still, new THREE.CylinderGeometry(0.75, 0.85, 0.9, 10), mat(0x6d4c41), A.x, 0.45, A.z);
  add(still, new THREE.CylinderGeometry(0.72, 0.72, 0.04, 10), mat(0xbcaaa4), A.x, 0.91, A.z, false);
  const anvilMat = mat(0x263238, { metalness: 0.8, roughness: 0.3 });
  add(still, box(0.7, 0.35, 0.5), anvilMat, A.x, 1.1, A.z);
  add(still, box(0.45, 0.35, 0.35), anvilMat, A.x, 1.4, A.z);
  add(still, box(1.4, 0.32, 0.6), anvilMat, A.x, 1.72, A.z);
  add(still, new THREE.ConeGeometry(0.26, 0.7, 4), anvilMat, A.x - 1.0, 1.74, A.z).rotation.z = Math.PI / 2;
  const ingot = add(live, box(0.6, 0.12, 0.22), new THREE.MeshStandardMaterial({ color: 0x80ffff, emissive: 0x80ffff, emissiveIntensity: 2.4 }), A.x + 0.1, 1.94, A.z, false);
  const smith = new THREE.Group(); // 自己郁嘅鎚（好似有隻隱形鐵匠喺度打）
  smith.position.set(A.x + 0.9, 1.95, A.z);
  live.add(smith);
  add(smith, box(0.12, 0.12, 1.1), mat(0x5d4037), 0, 0, 0.45);
  add(smith, rbox(0.3, 0.3, 0.5), mat(0x90a4ae, { metalness: 0.8, roughness: 0.3 }), -0.05, 0, 0, false).rotation.y = Math.PI / 2;
  smith.rotation.y = Math.PI / 2 + 0.3;
  // 淬火水槽（藍色發光水 + 霧）
  add(still, box(2.2, 0.8, 1.1), mat(0x4e342e), -10.6, 0.4, 97.2);
  add(still, box(2.0, 0.05, 0.9), glow(0x26c6da, 1.2, { transparent: true, opacity: 0.85 }), -10.6, 0.78, 97.2, false);

  // ---- 冰封武器架、冰晶 ----
  weaponRack(still, -14.7, 99.6, 0);
  crystals(still, -17.6, 96.6, 1.3, 1);
  crystals(still, 17.4, 99.2, 1.1, 5);
  crystals(still, 16.8, 129, 1.1, 2);
  crystals(still, -16.4, 128, 1, 3);

  // ---- 🚧 右邊仲起緊：棚架 + 冰磚 + 雪糕筒 + 牌 ----
  const scaffold = mat(0xffb300, { metalness: 0.4, roughness: 0.5 });
  const plank = mat(0x8d6e63);
  for (const x of [8.4, 11.8, 15.2]) for (const z of [99.6, 98.5]) add(still, box(0.18, 8.2, 0.18), scaffold, x, 4.1, z);
  for (const y of [2.8, 5.6, 8.1]) {
    add(still, box(7.2, 0.2, 1.3), plank, 11.8, y, 99.05);
    for (const z of [99.6, 98.5]) add(still, box(7, 0.08, 0.08), scaffold, 11.8, y + 1, z);
  }
  for (let i = 0; i < 3; i++) add(still, box(0.08, 3, 0.08), scaffold, 9.2 + i * 2.6, 4.2, 98.5, false).rotation.z = 0.75;
  // 冰磚（等住砌落牆）
  const iceBrick = glow(0x81d4fa, 0.35, { transparent: true, opacity: 0.85, roughness: 0.1 });
  for (const [x, y, z] of [[13, 0.45, 95.6], [14.1, 0.45, 95.6], [13.55, 1.35, 95.6], [15.2, 0.45, 95.6], [14.6, 1.35, 95.6], [11.9, 6.1, 99.05], [12.9, 6.1, 99.05]]) add(still, rbox(1, 0.85, 0.85), iceBrick, x, y, z, false);
  for (const [x, z] of [[10.2, 94.4], [17, 95.8]]) {
    add(still, new THREE.ConeGeometry(0.38, 1.0, 10), mat(0xff6d00), x, 0.5, z);
    add(still, new THREE.CylinderGeometry(0.25, 0.28, 0.14, 10), mat(0xffffff), x, 0.55, z, false);
  }
  const wip = makeSign([{ text: '🚧 UNDER CONSTRUCTION', size: 0.32 }, { text: 'Ice Forge workers only!', size: 0.22, color: '#fff8e1' }], 4.4, 1.3, THEMES.orange);
  wip.position.set(11.8, 4.3, 98.35);
  wip.rotation.y = Math.PI;
  live.add(wip);

  // ---- ❄️ 霜煙（煙囪噴出）+ 冰火花（鐵砧）+ 雪花 ----
  const smokeN = 70;
  const smokePos = new Float32Array(smokeN * 3);
  const smokeAge = new Float32Array(smokeN);
  const smokeTop = new THREE.Vector3(H.x, CH_TOP + 0.5, H.z + 0.4);
  const resetSmoke = (i, age = 0) => {
    smokeAge[i] = age;
    smokePos.set([smokeTop.x + (Math.random() - 0.5) * 0.8, smokeTop.y, smokeTop.z + (Math.random() - 0.5) * 0.8], i * 3);
  };
  for (let i = 0; i < smokeN; i++) {
    resetSmoke(i, Math.random() * 5);
    smokePos[i * 3 + 1] += smokeAge[i] * 1.4;
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ color: 0xe1f5fe, size: 2.6, map: dotTexture(), transparent: true, opacity: 0.55, depthWrite: false }));
  smoke.frustumCulled = false;
  live.add(smoke);
  const smoke2 = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ color: 0x80deea, size: 1.2, map: dotTexture(), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  smoke2.frustumCulled = false;
  live.add(smoke2);

  const sparkN = 30;
  const sparkPos = new Float32Array(sparkN * 3).fill(-999);
  const sparkVel = Array.from({ length: sparkN }, () => new THREE.Vector3());
  const sparkLife = new Float32Array(sparkN);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0x84ffff, size: 0.3, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sparks.frustumCulled = false;
  live.add(sparks);
  // 爐口飄出嚟嘅冰粒
  const emberN = 24;
  const emberPos = new Float32Array(emberN * 3);
  const resetEmber = (i, y = 0.8) => emberPos.set([H.x + (Math.random() - 0.5) * 2, y, H.z - 1.1 - Math.random() * 0.4], i * 3);
  for (let i = 0; i < emberN; i++) resetEmber(i, 0.8 + Math.random() * 3);
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xb2ebf2, size: 0.18, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  embers.frustumCulled = false;
  live.add(embers);

  let hitT = 0;
  let hitPhase = 0;
  updates.push((dt, time) => {
    // 冰火
    for (const { f, ph, base } of flames) {
      const k = base + Math.sin(time * 9 + ph) * 0.18 + Math.sin(time * 23 + ph * 2) * 0.08;
      f.scale.set(1, k * 1.5, 1);
      f.position.y = 0.4 + k * 0.75;
    }
    fireLight.intensity = 22 + Math.sin(time * 11) * 4 + Math.sin(time * 27) * 2;
    leather.scale.y = 0.75 + Math.sin(time * 1.6) * 0.25; // 風箱一吸一谷
    frame.material.emissiveIntensity = 1.2 + Math.sin(time * 2) * 0.4;
    flake.rotation.y = time * 1.2;
    keyhole.material.emissiveIntensity = 2.2 + Math.sin(time * 4) * 1;
    padlock.rotation.z = Math.sin(time * 1.3) * 0.06;
    // 霜煙
    for (let i = 0; i < smokeN; i++) {
      smokeAge[i] += dt;
      if (smokeAge[i] > 5) {
        resetSmoke(i);
        continue;
      }
      smokePos[i * 3 + 1] += (1.6 - smokeAge[i] * 0.15) * dt;
      smokePos[i * 3] += (Math.sin(time * 0.7 + i) * 0.4 + 0.5) * dt;
      smokePos[i * 3 + 2] += Math.cos(time * 0.5 + i * 1.3) * 0.4 * dt;
    }
    smokeGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < emberN; i++) {
      emberPos[i * 3 + 1] += (0.8 + (i % 4) * 0.3) * dt;
      emberPos[i * 3 + 2] -= 0.3 * dt;
      if (emberPos[i * 3 + 1] > 4.2) resetEmber(i);
    }
    emberGeo.attributes.position.needsUpdate = true;
    // 隱形鐵匠打鐵：每 1.6 秒鎚落去一下，彈冰火花
    hitT += dt;
    hitPhase = (hitT % 1.6) / 1.6;
    const lift = hitPhase < 0.75 ? Math.sin((hitPhase / 0.75) * Math.PI * 0.5) : 1 - (hitPhase - 0.75) / 0.25;
    smith.rotation.z = -lift * 1.1;
    smith.position.y = 1.95 + lift * 0.5;
    const prev = ((hitT - dt) % 1.6) / 1.6;
    if (prev > hitPhase) {
      ingot.material.emissiveIntensity = 4;
      for (let i = 0, k = 0; i < sparkN && k < 12; i++) {
        if (sparkLife[i] > 0) continue;
        sparkLife[i] = 0.4 + Math.random() * 0.5;
        sparkPos.set([A.x + 0.1, 2.0, A.z], i * 3);
        sparkVel[i].set((Math.random() - 0.5) * 4, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 4);
        k++;
      }
    }
    ingot.material.emissiveIntensity += (2.2 - ingot.material.emissiveIntensity) * Math.min(1, dt * 3);
    for (let i = 0; i < sparkN; i++) {
      if (sparkLife[i] <= 0) continue;
      sparkLife[i] -= dt;
      sparkVel[i].y -= 10 * dt;
      sparkPos[i * 3] += sparkVel[i].x * dt;
      sparkPos[i * 3 + 1] = Math.max(0.05, sparkPos[i * 3 + 1] + sparkVel[i].y * dt);
      sparkPos[i * 3 + 2] += sparkVel[i].z * dt;
      if (sparkLife[i] <= 0) sparkPos[i * 3 + 1] = -999;
    }
    sparkGeo.attributes.position.needsUpdate = true;
  });

  bakeStatic(still, root);

  // 撞嘢（前院行到嘅嘢；建築物本身喺前院外面，world.js 嘅 isWalkable 已經擋住）
  const cols = [
    { x: H.x - 1.3, z: H.z - 0.3, r: 1.3 },
    { x: H.x + 1.3, z: H.z - 0.3, r: 1.3 },
    { x: H.x - 2.9, z: H.z - 0.4, r: 0.8 },
    { x: A.x, z: A.z, r: 0.95 },
    { x: -10.6, z: 97.2, r: 1.0 },
    { x: -14.7, z: 99.6, r: 1.7 },
    { x: -17.6, z: 96.6, r: 1.5 },
    { x: 17.4, z: 99.2, r: 1.3 },
    { x: 8.4, z: 99.1, r: 0.7 },
    { x: 11.8, z: 99.1, r: 0.7 },
    { x: 15.2, z: 99.1, r: 0.7 },
    { x: 14.2, z: 95.6, r: 1.4 },
    { x: -DOOR_HALF - 2.4, z: FRONT - 1.6, r: 0.5 },
    { x: DOOR_HALF + 2.4, z: FRONT - 1.6, r: 0.5 },
  ];

  let doorOpen = 0;
  let wasOpen = null;
  const forge = {
    root,
    cols,
    onEnter: null, // TODO（等小朋友設計入面）：開咗門之後撳 E 叫呢個 function
    isOpen: () => isIceForgeOpen(),
    doorPrompt() {
      if (!isIceForgeOpen()) return `🔒 The ❄️ ICE FORGE opens on ${iceForgeDateText()}! (in ${iceForgeCountdown()})`;
      return '❄️ The ICE FORGE is open! The blacksmith is still unpacking... come back soon! 🔨';
    },
    // 開咗門：大門前面撳 E（有 onEnter 先有）
    interaction(pos) {
      if (!isIceForgeOpen() || !forge.onEnter) return null;
      if (Math.abs(pos.x) < 4.5 && pos.z > FRONT - 8 && pos.z < FRONT + 1) return { prompt: '<kbd>E</kbd> ❄️ Enter the ICE FORGE', action: () => forge.onEnter() };
      return null;
    },
    update(dt, time, pos) {
      const open = isIceForgeOpen();
      if (open !== wasOpen) {
        wasOpen = open;
        lockG.visible = !open;
      }
      // 門：開咗就半開（見到入面藍光）；鎖住就閂實
      const near = open && pos && Math.abs(pos.x) < 9 && pos.z > FRONT - 14 && pos.z < FRONT + 2;
      doorOpen += ((open ? (near ? 1 : 0.25) : 0) - doorOpen) * Math.min(1, dt * 2.5);
      doors[0].rotation.y = doorOpen * 1.2;
      doors[1].rotation.y = -doorOpen * 1.2;
      inside.material.emissiveIntensity = 0.6 + doorOpen * 1.4;
      if (!open) {
        board.draw(THEMES.ice, [
          { text: '🔒 OPENS SUNDAY!', size: 0.44 },
          { text: `⏳ ${iceForgeCountdown()}`, size: 0.27, color: '#fff59d' },
        ]);
      }
      updates.forEach((u) => u(dt, time));
    },
  };
  return forge;
}
