// 🗿 MINI RUNE GOLEM 模型 v2（小朋友 Issue #38 2026-12-11：「make the golems look better please … cool like the godfall stuff」）
// 50 隻 = 5 種物料 × 10 個樣（id／加成／價錢喺 data/runeForge.js，冇改）
// 每隻：大膊頭、大拳頭、發光符文眼、心口刻住發光符文（金邊）、身上有發光裂紋、細符文石圍住轉、腳下柔光
// 物料細節：🪵 木 = 樹皮紋、青苔、葉仔；🟠 銅 = 鉚釘鐵板、銅綠；⚙️ 鐵 = 螺絲、齒輪；🧱 泥 = 陶器花紋帶；🧊 冰 = 冰晶尖刺、半透明
// 樣（剪影要一眼分得出）：pebble = 細細隻大頭精靈、boulder = 大隻猩猩款巨人、totem = 浮住嘅三層圖騰、knight = 高高嘅騎士（盾 + 符文劍 + 披風）、
//   owl = 有翼貓頭鷹（會拍翼）、crab = 六隻腳蜘蛛蟹（大鉗）、mushroom = 圓碌碌蘑菇守衛、crystal = 浮住嘅水晶元素（拳頭冇駁住）、
//   lantern = 浮住嘅燈籠精靈（核心會轉）、king = 國王巨人（皇冠、鬍鬚、權杖、披風）
// 做法（效能）：makeRig() 每個關節（body／head／armL…）入面同一種物料焊做一個 mesh → 每隻大約 25–35 個 mesh；冇燈（全部 emissive + bloom）
// 用法：buildGolemModel(info) → Group（userData.animate(t, moving)：呼吸、眨眼、望嚟望去、行路擺手擺腳／浮、符文石轉）
// makeRig 都俾 runeForgeHall.js 嘅 Rune Giant 用

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glyphGeometry, softDot } from './runeArt.js';

const PI = Math.PI;
const TAU = PI * 2;

// ---------- 砌嘢工具（關節 + 物料焊埋）----------
// rig.joint(name, x, y, z, parent) → 呢個關節嘅砌嘢 api（座標用成隻嘢嘅座標，唔使自己減 pivot）
// rig.finish(mats) → { root, J: { name: Group } }；slot 名 = mats 入面嘅 key
const rbCache = new Map();
const rbox = (w, h, d, r) => {
  const rr = Math.max(0.004, Math.min(w, h, d) * r);
  const key = `${w}|${h}|${d}|${rr}`;
  if (!rbCache.has(key)) rbCache.set(key, new RoundedBoxGeometry(w, h, d, 2, rr));
  return rbCache.get(key);
};
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();
export function makeRig() {
  const joints = [];
  const byName = {};
  function api(j) {
    const put = (slot, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      tmpS.set(1, 1, 1);
      if (s != null) Array.isArray(s) ? tmpS.set(s[0], s[1], s[2]) : tmpS.setScalar(s);
      tmpM.compose(tmpV.set(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), tmpS);
      g.applyMatrix4(tmpM);
      (j.lists[slot] ??= []).push(g);
      return g;
    };
    return {
      put,
      // 圓角方塊（r = 圓角比例）
      box: (slot, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, r = 0.18) => put(slot, rbox(w, h, d, r), x, y, z, rx, ry, rz),
      cube: (slot, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => put(slot, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz),
      gem: (slot, r, x, y, z, sy = 1.6, rx = 0, rz = 0, ry = 0) => put(slot, new THREE.OctahedronGeometry(r, 0), x, y, z, rx, ry, rz, [1, sy, 1]),
      cone: (slot, r, h, x, y, z, rx = 0, rz = 0, n = 6, ry = 0) => put(slot, new THREE.ConeGeometry(r, h, n), x, y, z, rx, ry, rz),
      cyl: (slot, rt, rb, h, x, y, z, rx = 0, rz = 0, n = 8, ry = 0) => put(slot, new THREE.CylinderGeometry(rt, rb, h, n), x, y, z, rx, ry, rz),
      ball: (slot, r, x, y, z, s = null, seg = 10) => put(slot, new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), x, y, z, 0, 0, 0, s),
      torus: (slot, R, t, x, y, z, rx = 0, ry = 0, rz = 0, seg = 20, arc = TAU) => put(slot, new THREE.TorusGeometry(R, t, 5, seg, arc), x, y, z, rx, ry, rz),
      // 符文：預設面向 -z（Golem 望住 -z）
      glyph: (slot, i, w, x, y, z, ry = PI, depth = 0.035, thick = 0.14, rx = 0, rz = 0) => put(slot, glyphGeometry(i, w, depth, thick), x, y, z, rx, ry, rz),
    };
  }
  return {
    joint(name, x = 0, y = 0, z = 0, parent = 'root') {
      const j = { name, pivot: new THREE.Vector3(x, y, z), parent: name === 'root' ? null : parent, lists: {} };
      joints.push(j);
      byName[name] = j;
      return api(j);
    },
    has: (name) => !!byName[name],
    finish(mats, { shadow = true } = {}) {
      const J = {};
      for (const j of joints) {
        const g = new THREE.Group();
        g.name = j.name;
        const par = j.parent ? byName[j.parent] : null;
        g.position.copy(j.pivot);
        if (par) g.position.sub(par.pivot);
        g.userData.base = g.position.clone();
        for (const [slot, list] of Object.entries(j.lists)) {
          if (!mats[slot]) throw new Error(`rig: no material ${slot}`);
          const geo = mergeGeometries(list);
          list.forEach((x) => x.dispose());
          geo.translate(-j.pivot.x, -j.pivot.y, -j.pivot.z);
          const mesh = new THREE.Mesh(geo, mats[slot]);
          mesh.castShadow = shadow && !mats[slot].transparent && !mats[slot].isMeshBasicMaterial;
          mesh.name = slot;
          g.add(mesh);
        }
        J[j.name] = g;
      }
      for (const j of joints) if (j.parent) (J[j.parent] || J.root).add(J[j.name]);
      return { root: J.root, J };
    },
  };
}

// ---------- 物料貼圖（canvas 128，像素風）----------
function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
function texFrom(draw, seed) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  draw(x, rng(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  return t;
}
const PAINT = {
  // 🪵 樹皮：直紋 + 樹節
  wood(x, r) {
    x.fillStyle = '#8a5a33';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 26; i++) {
      x.fillStyle = r() < 0.5 ? `rgba(60,34,16,${0.25 + r() * 0.3})` : `rgba(190,140,90,${0.15 + r() * 0.2})`;
      const px = r() * 128;
      x.fillRect(px, 0, 2 + r() * 4, 128);
    }
    for (let i = 0; i < 4; i++) {
      const cx = r() * 128;
      const cy = r() * 128;
      x.strokeStyle = 'rgba(50,28,12,0.7)';
      x.lineWidth = 2;
      x.beginPath();
      x.ellipse(cx, cy, 5 + r() * 4, 9 + r() * 6, 0, 0, TAU);
      x.stroke();
      x.fillStyle = 'rgba(40,22,10,0.8)';
      x.fillRect(cx - 2, cy - 3, 4, 6);
    }
  },
  // 🟠 銅板：接縫 + 鉚釘 + 銅綠
  copper(x, r) {
    x.fillStyle = '#c8743a';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      x.fillStyle = r() < 0.5 ? 'rgba(120,50,15,0.18)' : 'rgba(255,190,120,0.16)';
      x.fillRect(r() * 128, r() * 128, 3 + r() * 8, 2 + r() * 4);
    }
    x.fillStyle = 'rgba(70,30,10,0.75)';
    x.fillRect(0, 0, 128, 3);
    x.fillRect(0, 62, 128, 3);
    x.fillRect(62, 0, 3, 128);
    for (const [px, py] of [[8, 10], [54, 10], [72, 10], [118, 10], [8, 54], [54, 54], [72, 74], [118, 74], [8, 118], [54, 118], [72, 118], [118, 118]]) {
      x.fillStyle = '#5d2a10';
      x.fillRect(px - 3, py - 3, 6, 6);
      x.fillStyle = '#ffcf9a';
      x.fillRect(px - 2, py - 2, 3, 3);
    }
    for (let i = 0; i < 7; i++) {
      x.fillStyle = `rgba(70,200,170,${0.35 + r() * 0.3})`;
      const px = r() * 128;
      const py = r() * 128;
      for (let k = 0; k < 6; k++) x.fillRect(px + (r() - 0.5) * 16, py + (r() - 0.5) * 16, 4 + r() * 6, 3 + r() * 5);
    }
  },
  // ⚙️ 鐵：拉絲 + 鐵板 + 六角螺絲
  iron(x, r) {
    x.fillStyle = '#7d8a96';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) {
      x.fillStyle = r() < 0.5 ? 'rgba(30,40,50,0.15)' : 'rgba(230,240,250,0.12)';
      x.fillRect(0, r() * 128, 128, 1);
    }
    x.fillStyle = 'rgba(25,32,40,0.8)';
    x.fillRect(0, 40, 128, 3);
    x.fillRect(0, 100, 128, 3);
    x.fillRect(44, 0, 3, 40);
    x.fillRect(90, 43, 3, 57);
    for (const [px, py] of [[8, 8], [36, 8], [56, 8], [120, 8], [8, 50], [80, 50], [100, 92], [16, 110], [120, 110]]) {
      x.fillStyle = '#26313b';
      x.beginPath();
      for (let k = 0; k < 6; k++) x.lineTo(px + Math.cos((k / 6) * TAU) * 4, py + Math.sin((k / 6) * TAU) * 4);
      x.fill();
      x.fillStyle = '#c9d6e2';
      x.fillRect(px - 1, py - 1, 2, 2);
    }
  },
  // 🧱 陶泥：上色花紋帶（三角、點點）
  clay(x, r) {
    x.fillStyle = '#b8664a';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 120; i++) {
      x.fillStyle = r() < 0.5 ? 'rgba(90,40,25,0.16)' : 'rgba(240,170,130,0.14)';
      x.fillRect(r() * 128, r() * 128, 2 + r() * 4, 2 + r() * 4);
    }
    x.fillStyle = '#3e1f15';
    x.fillRect(0, 18, 128, 6);
    x.fillRect(0, 104, 128, 6);
    x.fillStyle = '#f1dcb3';
    x.fillRect(0, 26, 128, 4);
    for (let i = 0; i < 8; i++) {
      x.beginPath();
      x.moveTo(i * 16, 50);
      x.lineTo(i * 16 + 8, 36);
      x.lineTo(i * 16 + 16, 50);
      x.fill();
    }
    x.fillStyle = '#3e1f15';
    for (let i = 0; i < 8; i++) x.fillRect(i * 16 + 6, 62, 4, 4);
    x.fillStyle = '#f1dcb3';
    for (let i = 0; i < 16; i++) x.fillRect(i * 8 + 2, 96, 3, 3);
  },
  // 🧊 冰：切面 + 霜點 + 入面嘅裂紋
  icy(x, r) {
    x.fillStyle = '#a9def2';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 18; i++) {
      x.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.12 + r() * 0.2})` : `rgba(60,150,200,${0.12 + r() * 0.15})`;
      x.beginPath();
      const cx = r() * 128;
      const cy = r() * 128;
      for (let k = 0; k < 4; k++) x.lineTo(cx + (r() - 0.5) * 50, cy + (r() - 0.5) * 50);
      x.fill();
    }
    x.strokeStyle = 'rgba(255,255,255,0.75)';
    x.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      x.beginPath();
      let px = r() * 128;
      let py = r() * 128;
      x.moveTo(px, py);
      for (let k = 0; k < 4; k++) x.lineTo((px += (r() - 0.5) * 34), (py += (r() - 0.5) * 34));
      x.stroke();
    }
    for (let i = 0; i < 50; i++) {
      x.fillStyle = 'rgba(255,255,255,0.8)';
      x.fillRect(r() * 128, r() * 128, 1.5, 1.5);
    }
  },
  // ✨ Star Ore（🌟 Issue #41 Festive Star）：午夜藍切面 + 金色礦脈 + 細細星點
  star(x, r) {
    x.fillStyle = '#1b2350';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 16; i++) {
      x.fillStyle = r() < 0.5 ? `rgba(70,90,190,${0.18 + r() * 0.2})` : `rgba(8,10,40,${0.2 + r() * 0.2})`;
      x.beginPath();
      const cx = r() * 128;
      const cy = r() * 128;
      for (let k = 0; k < 4; k++) x.lineTo(cx + (r() - 0.5) * 50, cy + (r() - 0.5) * 50);
      x.fill();
    }
    x.strokeStyle = 'rgba(255,205,90,0.85)';
    x.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      let px = r() * 128;
      let py = r() * 128;
      x.moveTo(px, py);
      for (let k = 0; k < 4; k++) x.lineTo((px += (r() - 0.5) * 30), (py += (r() - 0.5) * 30));
      x.stroke();
    }
    for (let i = 0; i < 40; i++) {
      x.fillStyle = r() < 0.7 ? 'rgba(255,255,255,0.85)' : 'rgba(255,215,90,0.9)';
      x.fillRect(r() * 128, r() * 128, 1.5, 1.5);
    }
  },
};

// ---------- 每種物料嘅一套物料（共用）----------
// glow 顏色：木改咗做青綠金（同銅分得開）
const PAL = {
  wood: { glow: '#8cff5a', glowK: 1.35, crackK: 1.6, dark: 0x4a2e17, trim: 0xffc93c, trimE: 0xa86a00, accent: 0x5f9a35, accentE: 0x1d3a0a, accentE2: 0.25, metal: 0, rough: 0.9 },
  copper: { glow: '#ffb347', glowK: 1.6, crackK: 1.8, dark: 0x5a260c, trim: 0xffd36b, trimE: 0xb06f00, accent: 0x3fbfa0, accentE: 0x0c4a3c, accentE2: 0.35, metal: 0.3, rough: 0.45 },
  iron: { glow: '#80d8ff', glowK: 1.9, crackK: 2.0, dark: 0x27313b, trim: 0xe8c068, trimE: 0x8a5a00, accent: 0x55636f, accentE: 0x000000, accentE2: 0, metal: 0.35, rough: 0.4 },
  clay: { glow: '#ff7a45', glowK: 1.7, crackK: 1.9, dark: 0x4a2216, trim: 0xffc93c, trimE: 0xa86a00, accent: 0xf1dcb3, accentE: 0x5a3a20, accentE2: 0.15, metal: 0, rough: 0.95 },
  star: { glow: '#ffd54f', glowK: 1.8, crackK: 1.9, dark: 0x0d1230, trim: 0xffd36b, trimE: 0xb07a00, accent: 0xfff3c4, accentE: 0xffc93c, accentE2: 0.8, metal: 0.25, rough: 0.35 }, // 🌟 Issue #41
  icy: { glow: '#3ff8ff', glowK: 1.5, crackK: 1.7, dark: 0x2c5d7a, trim: 0xe6f6ff, trimE: 0x4fc3f7, accent: 0xcff6ff, accentE: 0x40c4ff, accentE2: 0.7, metal: 0.1, rough: 0.12 },
};
export const golemGlowColor = (material) => (PAL[material] || PAL.wood).glow;
const matCache = new Map();
export function golemMats(material) {
  if (matCache.has(material)) return matCache.get(material);
  const p = PAL[material] || PAL.wood;
  const seed = Object.keys(PAL).indexOf(material) + 3;
  const map = texFrom(PAINT[material] || PAINT.wood, seed);
  const icy = material === 'icy';
  const glowC = new THREE.Color(p.glow);
  const out = {
    body: new THREE.MeshStandardMaterial({ color: 0xffffff, map, metalness: p.metal, roughness: p.rough, flatShading: icy, emissive: icy ? 0x2a8fc0 : 0x000000, emissiveIntensity: icy ? 0.35 : 0 }),
    dark: new THREE.MeshStandardMaterial({ color: p.dark, roughness: 0.85, metalness: p.metal * 0.5, flatShading: icy }),
    trim: new THREE.MeshStandardMaterial({ color: p.trim, metalness: 0.35, roughness: 0.3, emissive: p.trimE, emissiveIntensity: 0.55 }),
    accent: new THREE.MeshStandardMaterial({ color: p.accent, roughness: icy ? 0.08 : 0.8, metalness: material === 'iron' ? 0.4 : 0, emissive: p.accentE, emissiveIntensity: p.accentE2, flatShading: true, transparent: icy, opacity: icy ? 0.82 : 1 }),
    glow: new THREE.MeshStandardMaterial({ color: glowC, emissive: glowC, emissiveIntensity: p.glowK, roughness: 0.3 }),
    crack: new THREE.MeshBasicMaterial({ color: glowC.clone().multiplyScalar(p.crackK) }), // > 1 → bloom 發光
    eye: new THREE.MeshBasicMaterial({ color: glowC.clone().lerp(new THREE.Color(1, 1, 1), 0.45).multiplyScalar(2.6) }),
    aura: new THREE.MeshBasicMaterial({ map: softDot(), color: glowC, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }),
    // 🛒 Issue #41：Sky Emperor 坐嘅白雲（每種物料都係白色，淡淡發光）
    cloud: new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 1, emissive: 0x9fb4d8, emissiveIntensity: 0.35 }),
  };
  matCache.set(material, out);
  return out;
}

// ---------- 細部件 ----------
function seeded(seed) {
  return rng(seed + 7);
}
// 正面（-z）嘅發光裂紋：n 條，每條 3 段之字
function cracks(k, cx, cy, z, w, h, seed, n = 2, sz = 1) {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    let x = cx + (r() - 0.5) * w;
    let y = cy + (r() - 0.5) * h;
    let a = r() * TAU;
    for (let s = 0; s < 3; s++) {
      const len = (0.07 + r() * 0.07) * sz;
      a += (r() - 0.5) * 1.6;
      const nx = x + Math.cos(a) * len;
      const ny = y + Math.sin(a) * len;
      k.cube('crack', len + 0.02 * sz, 0.022 * sz, 0.02, (x + nx) / 2, (y + ny) / 2, z, 0, 0, a);
      x = nx;
      y = ny;
    }
  }
}
// 心口大符文：深色底板 + 發光符文 + 金色圓框 + 四粒金釘
function chestRune(k, gi, x, y, z, w) {
  k.box('dark', w * 1.3, w * 1.3, 0.05, x, y, z + 0.015, 0, 0, PI / 4, 0.15);
  k.glyph('glow', gi, w, x, y, z - 0.02, PI, 0.04, 0.15);
  k.torus('trim', w * 0.78, 0.024, x, y, z - 0.01, 0, 0, 0, 24);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    k.gem('trim', 0.03, x + Math.cos(a) * w * 0.78, y + Math.sin(a) * w * 0.78, z - 0.025, 1.4, 0, 0, a);
  }
}
// 拳頭：掌 + 四隻屈埋嘅手指 + 手指公 + 金手腕（手背一粒發光符文）
function fist(k, x, y, z, s = 1, gi = 0) {
  k.box('body', 0.28 * s, 0.24 * s, 0.26 * s, x, y + 0.02 * s, z + 0.02 * s, 0, 0, 0, 0.3);
  for (let i = 0; i < 4; i++) k.box('body', 0.068 * s, 0.11 * s, 0.1 * s, x + (i - 1.5) * 0.07 * s, y - 0.08 * s, z - 0.1 * s, 0.25, 0, 0, 0.35);
  for (let i = 0; i < 4; i++) k.box('dark', 0.06 * s, 0.03 * s, 0.03 * s, x + (i - 1.5) * 0.07 * s, y - 0.035 * s, z - 0.145 * s, 0, 0, 0, 0.3);
  k.box('body', 0.08 * s, 0.13 * s, 0.09 * s, x + (x > 0 ? -1 : 1) * 0.15 * s, y - 0.01 * s, z - 0.07 * s, 0, 0, (x > 0 ? 1 : -1) * 0.3, 0.35);
  k.box('trim', 0.31 * s, 0.07 * s, 0.29 * s, x, y + 0.14 * s, z + 0.02 * s, 0, 0, 0, 0.25);
  k.glyph('glow', gi + 7, 0.09 * s, x + (x > 0 ? 1 : -1) * 0.142 * s, y + 0.02 * s, z + 0.02 * s, x > 0 ? PI / 2 : -PI / 2, 0.02, 0.17);
}
// 鐵齒輪（面向 ±x）
function gear(k, x, y, z, r, side = 1) {
  k.cyl('trim', r, r, 0.04, x, y, z, 0, PI / 2, 12);
  k.cyl('dark', r * 0.35, r * 0.35, 0.06, x + side * 0.01, y, z, 0, PI / 2, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    k.cube('trim', 0.04, r * 0.32, r * 0.32, x, y + Math.cos(a) * r, z + Math.sin(a) * r, a, 0, 0);
  }
}
// 物料細節：喺一嚿嘢（中心 cx、頂 y、闊 w、深 d）上面加嘢
function matTop(k, m, cx, y, cz, w, d, seed = 1) {
  const r = seeded(seed * 13);
  if (m === 'wood') {
    k.box('accent', w * 0.92, 0.05, d * 0.85, cx, y + 0.012, cz, 0, 0, 0, 0.3); // 青苔
    for (let i = 0; i < 3; i++) k.box('accent', 0.07, 0.08, 0.07, cx + (r() - 0.5) * w * 0.8, y - 0.04, cz - d * 0.43, 0, 0, 0, 0.3); // 苔垂落
    // 葉仔芽
    const sx = cx + (r() - 0.5) * w * 0.4;
    k.cyl('dark', 0.012, 0.016, 0.12, sx, y + 0.08, cz, 0, 0, 5);
    for (const s of [-1, 1]) k.box('accent', 0.1, 0.02, 0.055, sx + s * 0.05, y + 0.13, cz, 0, s * 0.4, s * 0.5, 0.4);
  } else if (m === 'copper') {
    k.box('accent', w * 0.45, 0.03, d * 0.5, cx + (r() - 0.5) * w * 0.3, y + 0.008, cz + (r() - 0.5) * d * 0.2, 0, r(), 0, 0.3); // 銅綠
    for (let i = 0; i < 3; i++) k.ball('dark', 0.022, cx + (i - 1) * w * 0.32, y - 0.015, cz - d / 2 - 0.005, null, 6); // 鉚釘
  } else if (m === 'iron') {
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.cyl('dark', 0.025, 0.025, 0.03, cx + a * w * 0.36, y + 0.01, cz + b * d * 0.34, 0, 0, 6);
    k.box('accent', w * 0.7, 0.025, 0.05, cx, y + 0.01, cz, 0, 0, 0, 0.3);
  } else if (m === 'clay') {
    k.box('accent', w + 0.012, 0.035, d + 0.012, cx, y - 0.06, cz, 0, 0, 0, 0.1); // 花紋帶
    k.box('dark', w + 0.014, 0.022, d + 0.014, cx, y - 0.1, cz, 0, 0, 0, 0.1);
    for (let i = 0; i < 3; i++) k.cube('accent', 0.035, 0.035, 0.01, cx + (i - 1) * w * 0.3, y - 0.14, cz - d / 2 - 0.006, 0, 0, PI / 4);
  } else if (m === 'icy') {
    for (let i = 0; i < 3; i++) k.gem('accent', 0.045 + r() * 0.035, cx + (i - 1) * w * 0.3 + (r() - 0.5) * 0.04, y + 0.06 + r() * 0.04, cz + (r() - 0.5) * d * 0.4, 2.2, (r() - 0.5) * 0.5, (i - 1) * 0.35);
  }
}
// 頭頂裝飾（每種物料唔同）
function crest(k, m, x, y, z, s = 1) {
  if (m === 'wood') {
    k.cyl('dark', 0.018 * s, 0.025 * s, 0.18 * s, x, y + 0.08 * s, z, 0, 0.15, 5);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.3;
      k.box('accent', 0.13 * s, 0.025 * s, 0.07 * s, x + Math.cos(a) * 0.06 * s, y + 0.17 * s + i * 0.015, z + Math.sin(a) * 0.06 * s, 0, -a, 0.45, 0.4);
    }
    k.ball('glow', 0.025 * s, x, y + 0.2 * s, z, null, 6); // 細果
  } else if (m === 'copper') {
    k.cyl('trim', 0.015 * s, 0.02 * s, 0.2 * s, x, y + 0.1 * s, z, 0, 0, 6);
    k.ball('glow', 0.045 * s, x, y + 0.22 * s, z, null, 8); // 天線燈泡
    k.torus('dark', 0.05 * s, 0.01 * s, x, y + 0.17 * s, z, PI / 2, 0, 0, 10);
  } else if (m === 'iron') {
    gear(k, x, y + 0.06 * s, z, 0.09 * s);
  } else if (m === 'clay') {
    k.cyl('dark', 0.11 * s, 0.08 * s, 0.07 * s, x, y + 0.03 * s, z, 0, 0, 8);
    k.cyl('accent', 0.12 * s, 0.12 * s, 0.025 * s, x, y + 0.075 * s, z, 0, 0, 8);
    k.ball('glow', 0.04 * s, x, y + 0.1 * s, z, [1, 0.5, 1], 8);
  } else {
    k.gem('accent', 0.07 * s, x, y + 0.12 * s, z, 2.4);
    k.gem('accent', 0.045 * s, x - 0.07 * s, y + 0.07 * s, z + 0.02, 2, 0, 0.5);
    k.gem('accent', 0.045 * s, x + 0.07 * s, y + 0.07 * s, z - 0.01, 2, 0, -0.5);
  }
}
// 兩粒眼（放喺 eyes 關節：可以眨眼）
function eyePair(k, y, z, w = 0.1, h = 0.08, gap = 0.12) {
  for (const s of [-1, 1]) {
    k.cube('dark', w + 0.04, h + 0.04, 0.02, s * gap, y, z + 0.012);
    k.cube('eye', w, h, 0.03, s * gap, y, z);
  }
}
// 細符文石圍住轉（orbit 關節）
function orbiters(R, gi, y, r, n = 3, s = 1, parent = 'root') {
  const k = R.joint('orbit', 0, y, 0, parent);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    k.box('body', 0.09 * s, 0.12 * s, 0.05 * s, x, y + (i % 2) * 0.05, z, 0, -a + PI / 2, 0, 0.25);
    k.glyph('glow', gi + i, 0.07 * s, x + Math.cos(a) * 0.028 * s, y + (i % 2) * 0.05, z + Math.sin(a) * 0.028 * s, -a + PI / 2, 0.02, 0.17);
  }
}
// 一對腿（walk）：腿 + 深色鞋 + 金膝
function legs(R, m, hipY, gap, w, d, { knee = true, boot = 1 } = {}) {
  for (const [name, s] of [['legL', -1], ['legR', 1]]) {
    const k = R.joint(name, s * gap, hipY, 0, 'root');
    k.box('body', w, hipY * 0.9, d, s * gap, hipY * 0.5, 0, 0, 0, 0, 0.2);
    k.box('dark', w * 1.18 * boot, 0.09, d * 1.3 * boot, s * gap, 0.045, -d * 0.12, 0, 0, 0, 0.25);
    if (knee) k.box('trim', w * 0.7, w * 0.45, 0.05, s * gap, hipY * 0.55, -d / 2 - 0.01, 0, 0, 0, 0.3);
    if (m === 'icy') k.gem('accent', 0.04, s * (gap + w * 0.4), hipY * 0.6, 0.02, 2, 0, s * -0.6);
  }
}

// ---------- 10 個樣（高大約 0.8–1.5 米，望住 -z）----------
// 每個 fn(R, m, gi) 用 R.joint 砌；回傳 { mode: 'walk'|'hover'|'crawl', orbitY, auraR }
const SHAPES = {
  // 🪨 Pebble：細細隻大頭精靈（大眼、短腳、頭頂浮住一粒符文）
  pebble(R, m, gi) {
    legs(R, m, 0.18, 0.12, 0.15, 0.17, { knee: false });
    const b = R.joint('body', 0, 0.18, 0);
    b.box('body', 0.48, 0.34, 0.42, 0, 0.36, 0, 0, 0, 0, 0.35);
    b.box('trim', 0.5, 0.05, 0.44, 0, 0.22, 0, 0, 0, 0, 0.3);
    b.glyph('glow', gi, 0.14, 0, 0.37, -0.215);
    cracks(b, 0.1, 0.36, -0.212, 0.2, 0.15, gi, 1, 0.7);
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.25, 0.46, 0, 'body');
      a.box('body', 0.13, 0.17, 0.13, s * 0.3, 0.38, 0, 0, 0, s * 0.2, 0.3);
      a.box('trim', 0.14, 0.04, 0.14, s * 0.31, 0.44, 0, 0, 0, s * 0.2, 0.3);
      fist(a, s * 0.33, 0.26, -0.01, 0.55, gi);
    }
    const h = R.joint('head', 0, 0.52, 0, 'body');
    h.box('body', 0.56, 0.44, 0.5, 0, 0.75, 0, 0, 0, 0, 0.32);
    h.box('dark', 0.5, 0.07, 0.08, 0, 0.86, -0.245, 0, 0, 0, 0.3); // 眉
    h.box('dark', 0.14, 0.04, 0.03, 0, 0.62, -0.25, 0, 0, 0, 0.3); // 口
    matTop(h, m, 0, 0.97, 0, 0.5, 0.44, gi);
    cracks(h, -0.17, 0.7, -0.252, 0.12, 0.12, gi + 5, 1, 0.6);
    const e = R.joint('eyes', 0, 0.76, -0.255, 'head');
    eyePair(e, 0.76, -0.255, 0.12, 0.12, 0.12);
    // 頭頂浮住一粒大符文石
    const o = R.joint('orbit', 0, 1.18, 0, 'head');
    o.box('body', 0.12, 0.15, 0.06, 0, 1.18, 0, 0, 0, 0, 0.25);
    o.glyph('glow', gi + 2, 0.09, 0, 1.18, -0.035);
    o.glyph('glow', gi + 2, 0.09, 0, 1.18, 0.035, 0);
    o.torus('trim', 0.1, 0.012, 0, 1.18, 0, PI / 2, 0, 0, 16);
    return { mode: 'walk', auraR: 0.45, spinOrbit: 2.2 };
  },
  // 🗻 Boulder：大隻猩猩款巨人（大膊頭、長手大拳、細頭）
  boulder(R, m, gi) {
    legs(R, m, 0.3, 0.2, 0.24, 0.26);
    const b = R.joint('body', 0, 0.3, 0.04);
    b.box('dark', 0.62, 0.2, 0.46, 0, 0.36, 0.04, 0, 0, 0, 0.25);
    b.box('body', 0.86, 0.56, 0.6, 0, 0.66, 0.04, 0.15, 0, 0, 0.22);
    b.box('trim', 0.66, 0.05, 0.5, 0, 0.44, 0.04, 0, 0, 0, 0.2);
    chestRune(b, gi, 0, 0.68, -0.27, 0.22);
    cracks(b, 0, 0.6, -0.27, 0.6, 0.3, gi, 2);
    for (const s of [-1, 1]) {
      b.box('body', 0.4, 0.34, 0.48, s * 0.54, 0.88, 0.04, 0, 0, s * -0.15, 0.25);
      b.box('trim', 0.42, 0.05, 0.5, s * 0.55, 1.02, 0.04, 0, 0, s * -0.15, 0.25);
      matTop(b, m, s * 0.56, 1.05, 0.04, 0.34, 0.42, gi + s);
      if (m === 'iron') gear(b, s * 0.75, 0.86, 0.04, 0.1, s);
    }
    for (let i = 0; i < 3; i++) b.gem('dark', 0.07, (i - 1) * 0.2, 0.92 + (i % 2) * 0.04, 0.32, 1.6, -0.5); // 背脊石
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.62, 0.92, 0.02, 'body');
      a.box('body', 0.24, 0.36, 0.26, s * 0.68, 0.7, 0.02, 0, 0, s * 0.08, 0.25);
      a.box('trim', 0.27, 0.06, 0.29, s * 0.69, 0.57, 0.01, 0, 0, 0, 0.25);
      a.glyph('glow', gi + 3, 0.1, s * 0.82, 0.72, 0.02, s > 0 ? PI / 2 : -PI / 2);
      a.box('body', 0.28, 0.24, 0.3, s * 0.7, 0.42, -0.01, 0, 0, 0, 0.25);
      fist(a, s * 0.7, 0.2, -0.03, 1.3, gi);
    }
    const h = R.joint('head', 0, 0.98, -0.16, 'body');
    h.box('body', 0.4, 0.32, 0.34, 0, 1.08, -0.22, 0, 0, 0, 0.25);
    h.box('trim', 0.42, 0.06, 0.1, 0, 1.18, -0.38, 0, 0, 0, 0.3); // 金眉
    h.box('dark', 0.3, 0.09, 0.08, 0, 0.96, -0.38, 0, 0, 0, 0.3); // 下巴
    for (const s of [-1, 1]) h.cone('dark', 0.03, 0.08, s * 0.1, 0.92, -0.42, 0, 0, 4); // 獠牙
    crest(h, m, 0, 1.24, -0.22, 0.8);
    const e = R.joint('eyes', 0, 1.08, -0.395, 'head');
    eyePair(e, 1.08, -0.395, 0.08, 0.065, 0.09);
    orbiters(R, gi, 0.75, 0.75, 3, 1.1);
    return { mode: 'walk', auraR: 0.75, stomp: true };
  },
  // 🗿 Totem：浮住嘅三層圖騰（每層一張刻面，兩邊翼）
  totem(R, m, gi) {
    const b = R.joint('body', 0, 0.3, 0);
    b.cone('dark', 0.2, 0.26, 0, 0.17, 0, PI, 0, 4, PI / 4);
    b.box('body', 0.54, 0.34, 0.48, 0, 0.42, 0, 0, 0, 0, 0.12);
    b.box('trim', 0.56, 0.05, 0.5, 0, 0.27, 0, 0, 0, 0, 0.2);
    b.box('trim', 0.56, 0.05, 0.5, 0, 0.58, 0, 0, 0, 0, 0.2);
    b.box('dark', 0.3, 0.07, 0.03, 0, 0.36, -0.245, 0, 0, 0, 0.3); // 口
    for (let i = 0; i < 4; i++) b.cube('glow', 0.03, 0.04, 0.02, -0.1 + i * 0.066, 0.36, -0.258); // 牙
    for (const s of [-1, 1]) b.cube('glow', 0.09, 0.04, 0.02, s * 0.12, 0.47, -0.245);
    cracks(b, 0, 0.42, -0.243, 0.4, 0.2, gi, 1);
    const s2 = R.joint('seg2', 0, 0.6, 0, 'body');
    s2.box('dark', 0.48, 0.32, 0.44, 0, 0.77, 0, 0, 0, 0, 0.12);
    s2.box('trim', 0.5, 0.04, 0.46, 0, 0.92, 0, 0, 0, 0, 0.2);
    chestRune(s2, gi, 0, 0.77, -0.225, 0.13);
    for (const s of [-1, 1]) {
      s2.box('body', 0.36, 0.08, 0.2, s * 0.36, 0.84, 0, 0, 0, s * 0.35, 0.2); // 翼
      s2.box('body', 0.28, 0.07, 0.17, s * 0.42, 0.74, 0, 0, 0, s * 0.15, 0.2);
      s2.cube('glow', 0.06, 0.04, 0.12, s * 0.55, 0.92, 0, 0, 0, s * 0.35);
      s2.box('trim', 0.05, 0.1, 0.22, s * 0.21, 0.84, 0, 0, 0, s * 0.35, 0.2);
    }
    const h = R.joint('head', 0, 0.94, 0, 'seg2');
    h.box('body', 0.46, 0.32, 0.42, 0, 1.1, 0, 0, 0, 0, 0.12);
    h.box('dark', 0.44, 0.06, 0.07, 0, 1.18, -0.21, 0, 0, 0, 0.3);
    h.cone('dark', 0.05, 0.1, 0, 1.03, -0.23, -PI / 2, 0, 4); // 鼻
    for (const s of [-1, 1]) {
      h.cone('trim', 0.05, 0.3, s * 0.2, 1.36, 0, 0, s * -0.5, 4); // 角
      h.gem('glow', 0.03, s * 0.28, 1.5, 0, 1.6);
    }
    matTop(h, m, 0, 1.26, 0, 0.42, 0.38, gi);
    const e = R.joint('eyes', 0, 1.11, -0.215, 'head');
    eyePair(e, 1.11, -0.215, 0.1, 0.06, 0.11);
    const o = R.joint('orbit', 0, 1.6, 0, 'head');
    o.glyph('glow', gi + 1, 0.16, 0, 1.6, 0, PI, 0.03, 0.16);
    o.torus('trim', 0.13, 0.015, 0, 1.6, 0, 0, 0, 0, 20);
    return { mode: 'hover', auraR: 0.5, hoverY: 0.12, spinOrbit: 1.5 };
  },
  // 🛡️ Knight：高高嘅騎士（頭盔眼縫、膊甲、盾、符文劍、披風）
  knight(R, m, gi) {
    legs(R, m, 0.42, 0.13, 0.16, 0.2);
    const b = R.joint('body', 0, 0.42, 0);
    b.box('body', 0.46, 0.42, 0.32, 0, 0.66, 0, 0, 0, 0, 0.2);
    b.box('body', 0.56, 0.2, 0.36, 0, 0.86, 0, 0, 0, 0, 0.2);
    b.box('trim', 0.5, 0.05, 0.35, 0, 0.47, 0, 0, 0, 0, 0.2);
    b.box('dark', 0.42, 0.16, 0.05, 0, 0.39, -0.17, -0.15, 0, 0, 0.2); // 前裙甲
    b.box('trim', 0.42, 0.025, 0.055, 0, 0.32, -0.18, -0.15, 0, 0, 0.2);
    chestRune(b, gi, 0, 0.74, -0.18, 0.15);
    b.box('trim', 0.04, 0.38, 0.02, 0, 0.66, -0.19, 0, 0, 0, 0.2);
    cracks(b, 0.12, 0.6, -0.165, 0.12, 0.2, gi, 1, 0.7);
    const c = R.joint('cape', 0, 0.95, 0.2, 'body');
    c.box('dark', 0.5, 0.72, 0.035, 0, 0.6, 0.21, 0.08, 0, 0, 0.1);
    c.box('trim', 0.5, 0.035, 0.04, 0, 0.25, 0.24, 0.08, 0, 0, 0.1);
    c.glyph('glow', gi + 4, 0.18, 0, 0.62, 0.235, 0, 0.02, 0.15, 0.08);
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.32, 0.9, 0, 'body');
      a.box('body', 0.27, 0.15, 0.34, s * 0.35, 0.96, 0, 0, 0, s * -0.3, 0.25); // 膊甲
      a.box('trim', 0.28, 0.035, 0.35, s * 0.37, 0.9, 0, 0, 0, s * -0.3, 0.2);
      matTop(a, m, s * 0.36, 1.03, 0, 0.2, 0.3, gi + s);
      a.box('body', 0.13, 0.32, 0.15, s * 0.36, 0.72, 0, 0, 0, 0, 0.25);
      a.box('dark', 0.17, 0.15, 0.18, s * 0.36, 0.52, -0.01, 0, 0, 0, 0.25);
      a.box('trim', 0.18, 0.035, 0.19, s * 0.36, 0.6, -0.01, 0, 0, 0, 0.2);
    }
    // 盾（左手）
    const L = R.joint('shield', -0.46, 0.62, -0.04, 'armL');
    L.box('dark', 0.05, 0.44, 0.34, -0.47, 0.62, -0.04, 0, 0, 0, 0.2);
    L.box('trim', 0.06, 0.46, 0.04, -0.475, 0.62, -0.04, 0, 0, 0, 0.2);
    L.box('trim', 0.06, 0.04, 0.36, -0.475, 0.62, -0.04, 0, 0, 0, 0.2);
    L.cone('dark', 0.17, 0.12, -0.47, 0.36, -0.04, PI, 0, 4, PI / 4);
    L.glyph('glow', gi + 1, 0.15, -0.502, 0.68, -0.04, -PI / 2, 0.02, 0.16);
    // 符文劍（右手，劍尖向下向前）
    const S = R.joint('sword', 0.36, 0.5, -0.04, 'armR');
    S.box('trim', 0.22, 0.04, 0.05, 0.36, 0.44, -0.06, 0, 0, 0, 0.3); // 護手
    S.cyl('dark', 0.02, 0.02, 0.12, 0.36, 0.52, -0.06, 0, 0, 6);
    S.box('accent', 0.07, 0.46, 0.02, 0.36, 0.2, -0.06, 0, 0, 0, 0.15); // 劍身
    S.cube('crack', 0.016, 0.4, 0.026, 0.36, 0.22, -0.06);
    S.cone('accent', 0.05, 0.1, 0.36, -0.08, -0.06, PI, 0, 4, PI / 4);
    S.gem('glow', 0.03, 0.36, 0.59, -0.06, 1.3);
    const h = R.joint('head', 0, 0.97, 0, 'body');
    h.box('body', 0.32, 0.32, 0.32, 0, 1.13, 0, 0, 0, 0, 0.2);
    h.box('dark', 0.34, 0.09, 0.34, 0, 1.13, 0, 0, 0, 0, 0.15);
    h.box('trim', 0.05, 0.13, 0.36, 0, 1.33, 0, 0, 0, 0, 0.3); // 頂冠
    for (let i = 0; i < 3; i++) h.cube('dark', 0.025, 0.07, 0.02, (i - 1) * 0.06, 1.05, -0.165);
    for (const s of [-1, 1]) h.cone('trim', 0.035, 0.14, s * 0.19, 1.22, 0, 0, s * -1.0, 4);
    crest(h, m, 0, 1.38, 0.08, 0.7);
    const e = R.joint('eyes', 0, 1.13, -0.172, 'head');
    e.cube('eye', 0.24, 0.04, 0.03, 0, 1.13, -0.172);
    orbiters(R, gi, 0.9, 0.62);
    return { mode: 'walk', auraR: 0.5 };
  },
  // 🦉 Owl：有翼貓頭鷹（大圓眼、耳毛、拍翼、腳抓住粒符文石）
  owl(R, m, gi) {
    const b = R.joint('body', 0, 0.3, 0);
    b.box('body', 0.58, 0.62, 0.5, 0, 0.6, 0, 0, 0, 0, 0.4);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - (i % 2); j++) b.cube('dark', 0.08, 0.03, 0.02, -0.1 + j * 0.1 + (i % 2) * 0.05, 0.4 + i * 0.07, -0.252, 0, 0, (j % 2 ? 1 : -1) * 0.4);
    b.glyph('glow', gi, 0.13, 0, 0.66, -0.255);
    b.box('trim', 0.6, 0.04, 0.52, 0, 0.82, 0, 0, 0, 0, 0.3);
    cracks(b, 0, 0.55, -0.252, 0.4, 0.2, gi, 1, 0.7);
    for (const s of [-1, 1]) {
      b.box('dark', 0.07, 0.09, 0.12, s * 0.12, 0.29, -0.08, 0, 0, 0, 0.3);
      for (let i = 0; i < 3; i++) b.cone('trim', 0.015, 0.06, s * 0.12 + (i - 1) * 0.03, 0.24, -0.15, -0.4, 0, 4);
    }
    b.gem('glow', 0.07, 0, 0.2, -0.15, 1.3); // 抓住嘅符文石
    for (let i = 0; i < 3; i++) b.box('dark', 0.1, 0.03, 0.16, (i - 1) * 0.08, 0.38, 0.28, 0.6, (i - 1) * 0.3, 0, 0.3); // 尾
    for (const [name, s] of [['wingL', -1], ['wingR', 1]]) {
      const w = R.joint(name, s * 0.28, 0.82, 0.02, 'body');
      w.box('body', 0.08, 0.46, 0.34, s * 0.33, 0.6, 0.04, 0, 0, s * 0.12, 0.3);
      w.box('dark', 0.07, 0.2, 0.3, s * 0.36, 0.36, 0.06, 0, 0, s * 0.2, 0.3);
      w.box('trim', 0.09, 0.04, 0.35, s * 0.31, 0.8, 0.04, 0, 0, s * 0.12, 0.3);
      w.glyph('glow', gi + 2, 0.12, s * 0.375, 0.6, 0.04, s > 0 ? PI / 2 : -PI / 2, 0.02, 0.16);
      if (m === 'icy' || m === 'wood') w.gem('accent', 0.04, s * 0.38, 0.32, 0.12, 2.2, 0.4, s * 0.5);
    }
    const h = R.joint('head', 0, 0.86, 0, 'body');
    h.box('body', 0.6, 0.38, 0.48, 0, 1.03, 0, 0, 0, 0, 0.35);
    for (const s of [-1, 1]) {
      h.cyl('dark', 0.13, 0.13, 0.04, s * 0.14, 1.03, -0.24, PI / 2, 0, 12);
      h.torus('trim', 0.13, 0.018, s * 0.14, 1.03, -0.262, 0, 0, 0, 16);
      h.cone('body', 0.07, 0.22, s * 0.21, 1.27, 0.02, 0, s * -0.35, 4); // 耳毛
      h.cone('glow', 0.025, 0.08, s * 0.25, 1.37, 0.02, 0, s * -0.35, 4);
    }
    h.cone('trim', 0.045, 0.12, 0, 0.94, -0.27, PI, 0, 4, PI / 4); // 嘴
    matTop(h, m, 0, 1.22, 0.04, 0.4, 0.3, gi);
    const e = R.joint('eyes', 0, 1.03, -0.27, 'head');
    for (const s of [-1, 1]) e.cyl('eye', 0.075, 0.075, 0.03, s * 0.14, 1.03, -0.27, PI / 2, 0, 12);
    orbiters(R, gi, 0.6, 0.6, 3, 1, 'body');
    return { mode: 'hover', auraR: 0.5, hoverY: 0.2, wings: true };
  },
  // 🦀 Crab：六隻腳蜘蛛蟹（闊殼、大鉗、眼柄）
  crab(R, m, gi) {
    const b = R.joint('body', 0, 0.42, 0);
    b.box('body', 0.82, 0.3, 0.62, 0, 0.5, 0, 0, 0, 0, 0.35);
    b.box('dark', 0.66, 0.16, 0.5, 0, 0.34, 0, 0, 0, 0, 0.3);
    b.box('trim', 0.06, 0.06, 0.56, 0, 0.66, 0.02, 0, 0, 0, 0.3); // 殼脊
    for (const s of [-1, 1]) b.box('trim', 0.78, 0.04, 0.04, 0, 0.6, s * 0.25, 0, 0, 0, 0.3);
    for (let i = 0; i < 3; i++) b.cone(m === 'icy' ? 'accent' : 'dark', 0.05, 0.14, (i - 1) * 0.22, 0.69, 0.12, -0.3, 0, 4);
    b.box('dark', 0.44, 0.18, 0.04, 0, 0.47, -0.31, 0, 0, 0, 0.3);
    b.glyph('glow', gi, 0.13, 0, 0.47, -0.335);
    for (const sx of [-0.25, 0.22]) for (let k = 0; k < 2; k++) b.cube('crack', 0.12, 0.018, 0.02, sx + k * 0.08, 0.66, -0.05 + k * 0.08, -PI / 2, 0.6 * (k ? 1 : -1), 0);
    matTop(b, m, 0, 0.65, 0.05, 0.5, 0.36, gi);
    // 腳：legsA = 左前、右中、左後；legsB = 其餘（三腳步）
    const A = R.joint('legsA', 0, 0.45, 0, 'body');
    const Bk = R.joint('legsB', 0, 0.45, 0, 'body');
    [[-1, -0.18], [1, 0.04], [-1, 0.24]].forEach(([s, z]) => crabLeg(A, s, z));
    [[1, -0.18], [-1, 0.04], [1, 0.24]].forEach(([s, z]) => crabLeg(Bk, s, z));
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.3, 0.46, -0.26, 'body');
      a.box('body', 0.1, 0.1, 0.24, s * 0.38, 0.48, -0.38, 0, s * 0.3, 0, 0.3);
      a.box('body', 0.24, 0.2, 0.24, s * 0.46, 0.52, -0.56, 0, 0, 0, 0.3);
      a.box('trim', 0.25, 0.04, 0.25, s * 0.46, 0.43, -0.56, 0, 0, 0, 0.3);
      a.box('dark', 0.1, 0.07, 0.22, s * 0.52, 0.66, -0.66, 0.35, 0, s * 0.3, 0.3); // 鉗上
      a.box('dark', 0.1, 0.06, 0.18, s * 0.4, 0.62, -0.68, -0.15, 0, 0, 0.3);
      a.cube('glow', 0.03, 0.03, 0.14, s * 0.46, 0.62, -0.7);
    }
    const h = R.joint('head', 0, 0.62, -0.2, 'body');
    for (const s of [-1, 1]) {
      h.cyl('dark', 0.025, 0.03, 0.2, s * 0.13, 0.72, -0.22, 0, s * -0.15, 6);
      h.ball('body', 0.065, s * 0.15, 0.83, -0.23, null, 8);
    }
    const e = R.joint('eyes', 0, 0.83, -0.28, 'head');
    for (const s of [-1, 1]) e.cube('eye', 0.06, 0.06, 0.03, s * 0.15, 0.83, -0.285);
    return { mode: 'crawl', auraR: 0.65 };
  },
  // 🍄 Mushroom：圓碌碌蘑菇守衛（發光斑點大傘、短腳、細手）
  mushroom(R, m, gi) {
    legs(R, m, 0.18, 0.12, 0.15, 0.17, { knee: false });
    const b = R.joint('body', 0, 0.18, 0);
    b.box('body', 0.44, 0.48, 0.4, 0, 0.42, 0, 0, 0, 0, 0.35);
    b.box('trim', 0.46, 0.045, 0.42, 0, 0.24, 0, 0, 0, 0, 0.3);
    b.glyph('glow', gi, 0.13, 0, 0.36, -0.205);
    cracks(b, 0.1, 0.45, -0.202, 0.12, 0.1, gi, 1, 0.6);
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.22, 0.5, 0, 'body');
      a.box('body', 0.11, 0.2, 0.11, s * 0.27, 0.42, 0, 0, 0, s * 0.3, 0.3);
      fist(a, s * 0.31, 0.3, -0.01, 0.48, gi);
    }
    const h = R.joint('head', 0, 0.64, 0, 'body');
    h.cyl('dark', 0.5, 0.5, 0.05, 0, 0.7, 0, 0, 0, 10);
    h.cyl('body', 0.5, 0.56, 0.18, 0, 0.8, 0, 0, 0, 10);
    h.cyl('body', 0.34, 0.5, 0.16, 0, 0.97, 0, 0, 0, 10);
    h.cyl('body', 0.1, 0.34, 0.12, 0, 1.11, 0, 0, 0, 10);
    h.torus('trim', 0.535, 0.025, 0, 0.7, 0, PI / 2, 0, 0, 28);
    h.cyl('accent', 0.46, 0.46, 0.02, 0, 0.675, 0, 0, 0, 10); // 菌褶
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.3;
      h.ball('glow', 0.06, Math.cos(a) * 0.4, 0.92, Math.sin(a) * 0.4, [1, 0.55, 1], 8);
    }
    h.ball('glow', 0.075, 0, 1.16, 0, [1, 0.5, 1], 8);
    crest(h, m, 0.18, 1.04, 0.15, 0.7);
    const e = R.joint('eyes', 0, 0.58, -0.205, 'body');
    eyePair(e, 0.58, -0.205, 0.08, 0.08, 0.09);
    orbiters(R, gi, 0.5, 0.62);
    return { mode: 'walk', auraR: 0.55 };
  },
  // 💎 Crystal：浮住嘅水晶元素（心口一粒大水晶、拳頭冇駁住、下面有碎石轉）
  crystal(R, m, gi) {
    const rb = R.joint('rubble', 0, 0.25, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      rb.box('dark', 0.11, 0.09, 0.1, Math.cos(a) * 0.2, 0.22 + (i % 2) * 0.05, Math.sin(a) * 0.2, a, a, 0, 0.2);
    }
    rb.gem('glow', 0.05, 0, 0.2, 0, 1.5);
    const b = R.joint('body', 0, 0.45, 0);
    b.box('body', 0.52, 0.5, 0.42, 0, 0.66, 0, 0, 0, 0, 0.22);
    b.box('dark', 0.36, 0.14, 0.32, 0, 0.42, 0, 0, 0, 0, 0.25);
    b.cone('dark', 0.16, 0.18, 0, 0.3, 0, PI, 0, 4, PI / 4);
    b.torus('trim', 0.13, 0.025, 0, 0.68, -0.21, 0, 0, PI / 4, 4);
    b.gem('glow', 0.1, 0, 0.68, -0.22, 1.4);
    b.box('trim', 0.54, 0.04, 0.44, 0, 0.5, 0, 0, 0, 0, 0.2);
    cracks(b, 0, 0.68, -0.212, 0.42, 0.36, gi, 3);
    for (const s of [-1, 1]) {
      b.gem('glow', 0.07, s * 0.2, 0.98, 0.05, 2.4, 0.2, s * -0.4);
      b.gem('glow', 0.05, s * 0.12, 0.96, 0.18, 2.2, 0.5, s * -0.2);
      b.box('trim', 0.1, 0.05, 0.1, s * 0.2, 0.9, 0.05, 0, 0, s * -0.4, 0.3);
    }
    b.gem('glow', 0.09, 0, 1.02, 0.15, 2.6, 0.4);
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.48, 0.62, 0, 'body');
      a.box('body', 0.2, 0.22, 0.22, s * 0.46, 0.76, 0, 0, 0, s * -0.2, 0.25);
      a.gem('glow', 0.05, s * 0.5, 0.92, 0, 2, 0, s * -0.4);
      fist(a, s * 0.5, 0.48, -0.03, 0.95, gi);
      a.torus('glow', 0.14, 0.012, s * 0.5, 0.62, -0.03, PI / 2, 0, 0, 16);
    }
    const h = R.joint('head', 0, 0.92, 0, 'body');
    h.box('body', 0.32, 0.28, 0.3, 0, 1.03, -0.04, 0, 0, 0, 0.25);
    h.box('trim', 0.34, 0.04, 0.32, 0, 1.15, -0.04, 0, 0, 0, 0.25);
    crest(h, m, 0, 1.17, -0.04, 0.8);
    const e = R.joint('eyes', 0, 1.04, -0.195, 'head');
    eyePair(e, 1.04, -0.195, 0.08, 0.05, 0.08);
    orbiters(R, gi, 0.7, 0.55, 3, 1, 'body');
    return { mode: 'hover', auraR: 0.5, hoverY: 0.12, floatArms: true };
  },
  // 🏮 Lantern：浮住嘅燈籠精靈（燈籠框頭 + 會轉嘅發光核心、鏈尾）
  lantern(R, m, gi) {
    const b = R.joint('body', 0, 0.35, 0);
    b.cyl('body', 0.3, 0.16, 0.42, 0, 0.52, 0, 0, 0, 4, PI / 4);
    b.cyl('trim', 0.32, 0.32, 0.04, 0, 0.73, 0, 0, 0, 4, PI / 4);
    b.cyl('dark', 0.17, 0.17, 0.04, 0, 0.31, 0, 0, 0, 4, PI / 4);
    b.glyph('glow', gi, 0.11, 0, 0.43, -0.15, PI, 0.03, 0.15, -0.33);
    b.box('dark', 0.3, 0.05, 0.03, 0, 0.67, -0.205, -0.33, 0, 0, 0.3); // 眉
    for (let i = 0; i < 3; i++) b.torus('dark', 0.035, 0.012, 0, 0.26 - i * 0.06, 0, 0, i * PI / 2, 0, 8); // 鏈
    b.gem('glow', 0.04, 0, 0.06, 0, 1.6);
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.32, 0.62, 0, 'body');
      a.box('body', 0.1, 0.18, 0.1, s * 0.36, 0.56, 0, 0, 0, s * 0.35, 0.3);
      a.box('trim', 0.12, 0.03, 0.12, s * 0.37, 0.5, 0, 0, 0, s * 0.35, 0.3);
      fist(a, s * 0.42, 0.42, -0.02, 0.45, gi);
    }
    const h = R.joint('head', 0, 0.75, 0, 'body');
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) h.box('dark', 0.06, 0.42, 0.06, x, 0.98, z, 0, 0, 0, 0.2);
    h.box('trim', 0.5, 0.05, 0.5, 0, 0.77, 0, 0, 0, 0, 0.2);
    h.box('trim', 0.5, 0.05, 0.5, 0, 1.19, 0, 0, 0, 0, 0.2);
    h.cone('dark', 0.38, 0.22, 0, 1.32, 0, 0, 0, 4, PI / 4); // 屋頂
    h.torus('trim', 0.05, 0.015, 0, 1.47, 0, 0, 0, 0, 10);
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) h.cone('trim', 0.03, 0.08, x, 1.25, z, 0, 0, 4);
    crest(h, m, 0, 1.43, 0, 0.6);
    const c = R.joint('core', 0, 0.98, 0, 'head');
    c.gem('glow', 0.15, 0, 0.98, 0, 1.25);
    c.ball('crack', 0.07, 0, 0.98, 0, null, 8);
    c.torus('trim', 0.18, 0.014, 0, 0.98, 0, PI / 2, 0, 0, 18);
    c.torus('trim', 0.18, 0.014, 0, 0.98, 0, 0, 0, 0, 18);
    const e = R.joint('eyes', 0, 0.6, -0.2, 'body');
    for (const s of [-1, 1]) {
      e.cube('dark', 0.1, 0.09, 0.02, s * 0.075, 0.6, -0.19, -0.33);
      e.cube('eye', 0.07, 0.06, 0.03, s * 0.075, 0.6, -0.2, -0.33);
    }
    orbiters(R, gi, 0.98, 0.45, 3, 0.9, 'body');
    return { mode: 'hover', auraR: 0.45, hoverY: 0.15, core: true };
  },
  // 👑 King：國王巨人（皇冠、大鬍鬚、權杖、披風、毛領）
  king(R, m, gi) {
    legs(R, m, 0.4, 0.15, 0.2, 0.24);
    const b = R.joint('body', 0, 0.4, 0);
    b.box('body', 0.66, 0.54, 0.44, 0, 0.7, 0, 0, 0, 0, 0.22);
    b.box('trim', 0.68, 0.06, 0.46, 0, 0.47, 0, 0, 0, 0, 0.2);
    b.gem('glow', 0.04, 0, 0.47, -0.235, 1.3);
    b.box('dark', 0.56, 0.12, 0.42, 0, 0.98, 0.02, 0, 0, 0, 0.4); // 毛領
    chestRune(b, gi, 0, 0.72, -0.225, 0.17);
    cracks(b, 0, 0.66, -0.222, 0.5, 0.3, gi, 2);
    const c = R.joint('cape', 0, 1.0, 0.22, 'body');
    c.box('dark', 0.66, 0.8, 0.04, 0, 0.6, 0.24, 0.1, 0, 0, 0.1);
    c.box('trim', 0.66, 0.04, 0.045, 0, 0.2, 0.28, 0.1, 0, 0, 0.1);
    for (const s of [-1, 1]) c.box('trim', 0.04, 0.8, 0.045, s * 0.33, 0.6, 0.245, 0.1, 0, 0, 0.1);
    c.glyph('glow', gi + 5, 0.22, 0, 0.62, 0.27, 0, 0.02, 0.14, 0.1);
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.4, 0.92, 0, 'body');
      a.box('body', 0.3, 0.2, 0.34, s * 0.44, 0.96, 0, 0, 0, s * -0.2, 0.25);
      a.box('trim', 0.31, 0.04, 0.35, s * 0.45, 0.88, 0, 0, 0, s * -0.2, 0.2);
      matTop(a, m, s * 0.45, 1.06, 0, 0.24, 0.3, gi + s);
      a.box('body', 0.17, 0.3, 0.18, s * 0.46, 0.72, 0, 0, 0, 0, 0.25);
      fist(a, s * 0.46, 0.5, -0.02, 0.85, gi);
    }
    const sp = R.joint('scepter', 0.46, 0.5, -0.04, 'armR');
    sp.cyl('trim', 0.022, 0.022, 0.9, 0.46, 0.52, -0.12, 0, 0, 6);
    sp.gem('glow', 0.07, 0.46, 1.03, -0.12, 1.5);
    for (let i = 0; i < 4; i++) sp.cone('trim', 0.015, 0.12, 0.46 + Math.cos((i / 4) * TAU) * 0.05, 1.0, -0.12 + Math.sin((i / 4) * TAU) * 0.05, Math.sin((i / 4) * TAU) * 0.5, -Math.cos((i / 4) * TAU) * 0.5, 4);
    sp.ball('trim', 0.035, 0.46, 0.08, -0.12, null, 6);
    const h = R.joint('head', 0, 1.02, 0, 'body');
    h.box('body', 0.4, 0.34, 0.36, 0, 1.18, 0, 0, 0, 0, 0.22);
    h.box('dark', 0.4, 0.06, 0.07, 0, 1.25, -0.18, 0, 0, 0, 0.3); // 眉
    h.box('dark', 0.34, 0.2, 0.1, 0, 1.0, -0.17, 0, 0, 0, 0.3); // 鬍鬚
    h.box('dark', 0.16, 0.14, 0.08, 0, 0.86, -0.18, 0, 0, 0, 0.35);
    h.box('trim', 0.1, 0.035, 0.09, 0, 0.92, -0.18, 0, 0, 0, 0.3); // 鬍鬚金環
    if (m === 'icy') for (const s of [-1, 1]) h.gem('accent', 0.04, s * 0.1, 0.92, -0.2, 2.2, 0.3, s * 0.3);
    if (m === 'wood') h.box('accent', 0.3, 0.04, 0.08, 0, 1.08, -0.2, 0, 0, 0, 0.3);
    // 皇冠
    h.box('trim', 0.44, 0.08, 0.4, 0, 1.38, 0, 0, 0, 0, 0.2);
    for (const [x, z] of [[-0.18, -0.18], [0, -0.2], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18], [0, 0.2]]) h.cone('trim', 0.05, 0.16, x, 1.49, z, 0, 0, 4, PI / 4);
    for (const x of [-0.13, 0, 0.13]) h.gem('glow', 0.03, x, 1.38, -0.205, 1.3);
    const e = R.joint('eyes', 0, 1.19, -0.185, 'head');
    eyePair(e, 1.19, -0.185, 0.08, 0.06, 0.09);
    orbiters(R, gi, 1.0, 0.7);
    return { mode: 'walk', auraR: 0.6 };
  },

  // ================= 🛒 Issue #41：Village Trade 嘅 6 個新樣（Golem Villager 先有得換）=================
  // 🦖 Rex of Ruins：古廟爛石砌嘅恐龍（背脊插住斷柱、條尾一節節石柱、大口有牙）
  rex(R, m, gi) {
    legs(R, m, 0.36, 0.17, 0.2, 0.26);
    const b = R.joint('body', 0, 0.36, 0.05);
    b.box('body', 0.6, 0.46, 0.86, 0, 0.62, 0.05, -0.12, 0, 0, 0.2);
    b.box('dark', 0.46, 0.14, 0.7, 0, 0.4, -0.02, -0.12, 0, 0, 0.25); // 肚
    b.box('trim', 0.62, 0.05, 0.2, 0, 0.66, -0.3, -0.12, 0, 0, 0.2);
    b.box('trim', 0.62, 0.05, 0.2, 0, 0.6, 0.3, -0.12, 0, 0, 0.2);
    // 背脊：斷咗嘅古廟石柱（高低唔同）+ 石屑
    for (const [x, z, h] of [[-0.14, -0.18, 0.26], [0.12, 0.05, 0.34], [-0.1, 0.3, 0.2]]) {
      b.cyl('body', 0.07, 0.08, h, x, 0.86 + h / 2, z, 0, 0, 8);
      b.cyl('trim', 0.09, 0.09, 0.04, x, 0.87, z, 0, 0, 8);
      b.cyl('dark', 0.072, 0.072, 0.03, x, 0.86 + h, z, 0.25, 0.2, 7); // 斷口
    }
    for (const s of [-1, 1]) b.glyph('glow', gi + (s > 0 ? 2 : 4), 0.16, s * 0.305, 0.62, 0.05, s > 0 ? PI / 2 : -PI / 2);
    cracks(b, 0, 0.62, -0.38, 0.4, 0.25, gi, 2);
    matTop(b, m, 0, 0.84, 0.15, 0.4, 0.3, gi);
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.22, 0.62, -0.34, 'body');
      a.box('body', 0.09, 0.2, 0.1, s * 0.24, 0.52, -0.4, 0.5, 0, 0, 0.3);
      for (let i = 0; i < 2; i++) a.cone('trim', 0.02, 0.07, s * 0.24 + (i - 0.5) * 0.04, 0.42, -0.48, -1.1, 0, 4);
    }
    const t = R.joint('seg2', 0, 0.62, 0.45, 'body'); // 條尾（animate 會擺）
    for (let i = 0; i < 4; i++) {
      const k = 1 - i * 0.2;
      t.box('body', 0.34 * k, 0.28 * k, 0.24, 0, 0.6 - i * 0.07, 0.55 + i * 0.22, -0.25, 0, 0, 0.2);
      t.box('trim', 0.36 * k, 0.04, 0.04, 0, 0.6 - i * 0.07, 0.44 + i * 0.22, -0.25, 0, 0, 0.2);
    }
    t.gem('glow', 0.06, 0, 0.36, 1.32, 1.6, 1.2);
    t.cone('dark', 0.05, 0.12, 0, 0.78, 0.6, -0.4, 0, 4);
    const h = R.joint('head', 0, 0.84, -0.4, 'body');
    h.box('body', 0.4, 0.3, 0.42, 0, 0.98, -0.62, 0, 0, 0, 0.2);
    h.box('body', 0.34, 0.12, 0.26, 0, 0.9, -0.88, 0, 0, 0, 0.25); // 上顎
    h.box('dark', 0.3, 0.08, 0.24, 0, 0.8, -0.82, 0.18, 0, 0, 0.25); // 下顎
    for (let i = 0; i < 4; i++) h.cone('trim', 0.022, 0.06, (i - 1.5) * 0.07, 0.83, -0.97, PI, 0, 4);
    h.box('dark', 0.44, 0.06, 0.1, 0, 1.1, -0.8, 0, 0, 0, 0.3); // 眉骨
    h.glyph('glow', gi + 1, 0.1, 0, 1.06, -0.835);
    crest(h, m, 0, 1.13, -0.55, 0.9);
    const e = R.joint('eyes', 0, 1.02, -0.835, 'head');
    eyePair(e, 1.02, -0.835, 0.07, 0.06, 0.12);
    orbiters(R, gi, 0.95, 0.72, 3, 1.1);
    return { mode: 'walk', auraR: 0.75, stomp: true };
  },
  // 👑 Sky Emperor：坐喺一朵白雲上面嘅皇帝（金皇冠、大羽毛翼、浮住嘅拳頭）
  skyEmperor(R, m, gi) {
    const b = R.joint('body', 0, 0.3, 0);
    for (const [x, y, z, r] of [[0, 0.32, 0, 0.26], [-0.24, 0.28, 0.05, 0.19], [0.24, 0.28, 0.05, 0.19], [0, 0.27, -0.2, 0.18], [0.1, 0.25, 0.22, 0.17], [-0.12, 0.25, 0.2, 0.16]]) b.ball('cloud', r, x, y, z, [1, 0.7, 1], 9);
    b.box('body', 0.5, 0.48, 0.38, 0, 0.72, 0, 0, 0, 0, 0.25);
    b.box('trim', 0.52, 0.06, 0.4, 0, 0.52, 0, 0, 0, 0, 0.2);
    b.box('dark', 0.54, 0.1, 0.42, 0, 0.96, 0, 0, 0, 0, 0.35); // 領
    chestRune(b, gi, 0, 0.74, -0.195, 0.15);
    cracks(b, 0, 0.7, -0.193, 0.35, 0.25, gi, 1, 0.8);
    for (const s of [-1, 1]) b.box('trim', 0.18, 0.1, 0.3, s * 0.3, 0.94, 0, 0, 0, s * -0.3, 0.3); // 金膊頭
    for (const [name, s] of [['wingL', -1], ['wingR', 1]]) {
      const w = R.joint(name, s * 0.2, 0.86, 0.16, 'body');
      for (let i = 0; i < 4; i++) w.box(i === 0 ? 'trim' : 'body', 0.07, 0.5 - i * 0.08, 0.13, s * (0.32 + i * 0.12), 0.9 - i * 0.02, 0.2 + i * 0.02, 0, 0, s * (0.5 + i * 0.12), 0.4);
      w.glyph('glow', gi + 3, 0.11, s * 0.5, 0.92, 0.2, s > 0 ? PI / 2 : -PI / 2, 0.02, 0.16);
    }
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.36, 0.7, -0.05, 'body');
      fist(a, s * 0.4, 0.6, -0.08, 0.85, gi);
    }
    const h = R.joint('head', 0, 0.98, 0, 'body');
    h.box('body', 0.38, 0.32, 0.34, 0, 1.15, 0, 0, 0, 0, 0.25);
    h.box('dark', 0.3, 0.06, 0.06, 0, 1.22, -0.17, 0, 0, 0, 0.3);
    h.box('trim', 0.42, 0.07, 0.38, 0, 1.34, 0, 0, 0, 0, 0.2); // 皇冠底
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      h.cone('trim', 0.045, 0.18, Math.sin(a) * 0.15, 1.46, -Math.cos(a) * 0.15, 0, 0, 4, PI / 4);
      h.gem('glow', 0.028, Math.sin(a) * 0.15, 1.56, -Math.cos(a) * 0.15, 1.4);
    }
    h.gem('glow', 0.045, 0, 1.34, -0.2, 1.3);
    const e = R.joint('eyes', 0, 1.13, -0.175, 'head');
    eyePair(e, 1.13, -0.175, 0.075, 0.06, 0.08);
    orbiters(R, gi, 0.55, 0.62, 3, 1, 'body');
    return { mode: 'hover', auraR: 0.6, hoverY: 0.22, wings: true, floatArms: true };
  },
  // 👻 Shadow Swight：連帽斗篷嘅影子（友善嘅圓發光眼、破爛斗篷尾、浮住嘅長袖）
  swight(R, m, gi) {
    const b = R.joint('body', 0, 0.3, 0);
    b.put('dark', new THREE.CylinderGeometry(0.2, 0.42, 0.86, 10, 1, true), 0, 0.6, 0);
    b.cyl('dark', 0.2, 0.2, 0.05, 0, 1.03, 0, 0, 0, 10);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      b.cone('dark', 0.08, 0.22 + (i % 3) * 0.06, Math.sin(a) * 0.36, 0.12, Math.cos(a) * 0.36, PI, 0, 4); // 破爛斗篷尾
    }
    b.torus('trim', 0.27, 0.025, 0, 0.66, 0, PI / 2, 0, 0, 16); // 鏈腰帶
    b.gem('glow', 0.05, 0, 0.66, -0.29, 1.3);
    b.glyph('glow', gi, 0.16, 0, 0.84, -0.3, PI, 0.03, 0.15, -0.25);
    cracks(b, 0, 0.45, -0.35, 0.3, 0.2, gi, 2, 0.8);
    for (const s of [-1, 1]) b.box('body', 0.2, 0.1, 0.24, s * 0.2, 1.0, 0, 0, 0, s * -0.4, 0.3); // 膊頭甲
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.32, 0.9, 0, 'body');
      a.cone('dark', 0.1, 0.42, s * 0.36, 0.7, -0.04, 0, s * 0.25, 6);
      a.box('trim', 0.12, 0.04, 0.12, s * 0.4, 0.52, -0.05, 0, 0, 0, 0.3);
      for (let i = 0; i < 3; i++) a.cone('body', 0.022, 0.12, s * 0.4 + (i - 1) * 0.035, 0.44, -0.08, PI - 0.3, 0, 4);
    }
    const h = R.joint('head', 0, 1.02, 0, 'body');
    h.cone('dark', 0.26, 0.5, 0, 1.28, 0.03, -0.2, 0, 8); // 兜帽
    h.ball('dark', 0.23, 0, 1.15, 0, [1, 1, 1], 10);
    h.box('body', 0.3, 0.22, 0.05, 0, 1.14, -0.2, 0, 0, 0, 0.4); // 面具
    for (const s of [-1, 1]) h.cone('trim', 0.03, 0.12, s * 0.12, 1.3, -0.18, -0.4, s * -0.5, 4);
    const e = R.joint('eyes', 0, 1.15, -0.23, 'head');
    for (const s of [-1, 1]) e.cyl('eye', 0.05, 0.05, 0.03, s * 0.075, 1.15, -0.23, PI / 2, 0, 10);
    const o = R.joint('orbit', 0, 0.7, 0, 'root');
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      o.ball('glow', 0.045, Math.cos(a) * 0.55, 0.7 + (i % 2) * 0.12, Math.sin(a) * 0.55, null, 6);
      o.ball('crack', 0.022, Math.cos(a + 0.4) * 0.5, 0.62, Math.sin(a + 0.4) * 0.5, null, 5);
    }
    return { mode: 'hover', auraR: 0.5, hoverY: 0.28, floatArms: true, spinOrbit: 1.1 };
  },
  // 🛡️ Frost Warden：高大守衛（角頭盔、塔盾、提住燈籠嘅長杖、披風）
  frostWarden(R, m, gi) {
    legs(R, m, 0.42, 0.14, 0.18, 0.22);
    const b = R.joint('body', 0, 0.42, 0);
    b.box('body', 0.6, 0.56, 0.38, 0, 0.74, 0, 0, 0, 0, 0.18);
    b.box('trim', 0.62, 0.06, 0.4, 0, 0.48, 0, 0, 0, 0, 0.2);
    chestRune(b, gi, 0, 0.76, -0.195, 0.15);
    cracks(b, 0, 0.66, -0.193, 0.45, 0.25, gi, 2, 0.9);
    for (const s of [-1, 1]) {
      b.box('body', 0.26, 0.16, 0.34, s * 0.36, 1.0, 0, 0, 0, s * -0.25, 0.25);
      b.box('trim', 0.28, 0.04, 0.36, s * 0.37, 1.07, 0, 0, 0, s * -0.25, 0.2);
    }
    matTop(b, m, 0, 1.03, 0, 0.36, 0.3, gi);
    const c = R.joint('cape', 0, 1.02, 0.2, 'body');
    c.box('dark', 0.58, 0.78, 0.04, 0, 0.62, 0.22, 0.08, 0, 0, 0.1);
    c.box('trim', 0.58, 0.04, 0.045, 0, 0.24, 0.25, 0.08, 0, 0, 0.1);
    c.glyph('glow', gi + 5, 0.2, 0, 0.66, 0.25, 0, 0.02, 0.14, 0.08);
    // 左手：塔盾
    const aL = R.joint('armL', -0.36, 0.98, 0, 'body');
    aL.box('body', 0.16, 0.42, 0.18, -0.42, 0.78, 0, 0, 0, 0.1, 0.25);
    aL.box('body', 0.07, 0.66, 0.46, -0.56, 0.66, -0.06, 0, 0, 0, 0.15); // 盾
    aL.box('trim', 0.08, 0.7, 0.05, -0.565, 0.66, -0.3, 0, 0, 0, 0.1);
    aL.box('trim', 0.08, 0.05, 0.48, -0.565, 0.99, -0.06, 0, 0, 0, 0.1);
    aL.glyph('glow', gi + 2, 0.2, -0.6, 0.68, -0.06, -PI / 2);
    // 右手：長杖 + 燈籠
    const aR = R.joint('armR', 0.36, 0.98, 0, 'body');
    aR.box('body', 0.16, 0.42, 0.18, 0.42, 0.78, 0, 0, 0, -0.1, 0.25);
    aR.box('trim', 0.18, 0.06, 0.2, 0.44, 0.6, 0, 0, 0, 0, 0.25);
    const sp = R.joint('scepter', 0.45, 0.55, -0.06, 'armR');
    sp.cyl('trim', 0.022, 0.022, 1.1, 0.45, 0.62, -0.12, 0, 0, 6);
    sp.box('dark', 0.13, 0.17, 0.13, 0.45, 1.24, -0.12, 0, 0, 0, 0.2); // 燈籠框
    sp.ball('glow', 0.06, 0.45, 1.24, -0.12, null, 8);
    sp.cone('dark', 0.1, 0.08, 0.45, 1.36, -0.12, 0, 0, 4, PI / 4);
    const h = R.joint('head', 0, 1.06, 0, 'body');
    h.box('body', 0.36, 0.34, 0.34, 0, 1.23, 0, 0, 0, 0, 0.2);
    h.box('dark', 0.3, 0.07, 0.06, 0, 1.21, -0.17, 0, 0, 0, 0.3); // 頭盔隙
    h.box('trim', 0.38, 0.05, 0.36, 0, 1.39, 0, 0, 0, 0, 0.2);
    for (const s of [-1, 1]) {
      h.cone('trim', 0.045, 0.24, s * 0.22, 1.46, 0, 0, s * -0.6, 5); // 角
      h.cone('accent', 0.03, 0.12, s * 0.3, 1.58, 0, 0, s * -0.9, 4);
    }
    h.box('accent', 0.06, 0.16, 0.3, 0, 1.47, 0.02, 0, 0, 0, 0.4); // 頭盔冠
    const e = R.joint('eyes', 0, 1.21, -0.175, 'head');
    eyePair(e, 1.21, -0.175, 0.07, 0.04, 0.08);
    return { mode: 'walk', auraR: 0.55 };
  },
  // 🌋 Ember Colossus：迷你火山巨人（熔岩裂紋、膊頭火山口、身邊浮住啲石）
  ember(R, m, gi) {
    legs(R, m, 0.28, 0.2, 0.26, 0.28, { boot: 1.15 });
    const b = R.joint('body', 0, 0.28, 0.02);
    b.box('body', 0.86, 0.6, 0.62, 0, 0.62, 0.02, 0.1, 0, 0, 0.3);
    b.box('dark', 0.7, 0.18, 0.5, 0, 0.32, 0.02, 0, 0, 0, 0.3);
    b.box('trim', 0.72, 0.05, 0.52, 0, 0.42, 0.02, 0, 0, 0, 0.2);
    chestRune(b, gi, 0, 0.64, -0.3, 0.18);
    cracks(b, -0.2, 0.62, -0.3, 0.3, 0.4, gi, 3, 1.1);
    cracks(b, 0.22, 0.55, -0.3, 0.3, 0.3, gi + 3, 2, 1.1);
    for (const s of [-1, 1]) {
      b.cone('dark', 0.2, 0.26, s * 0.42, 1.0, 0.04, 0, s * -0.2, 7); // 火山口
      b.cyl('crack', 0.07, 0.09, 0.04, s * 0.44, 1.12, 0.04, 0, s * -0.2, 7); // 熔岩
      b.ball('glow', 0.05, s * 0.45, 1.18, 0.04, null, 6);
    }
    for (const [name, s] of [['armL', -1], ['armR', 1]]) {
      const a = R.joint(name, s * 0.54, 0.86, 0.02, 'body');
      a.box('body', 0.26, 0.32, 0.28, s * 0.6, 0.68, 0.02, 0, 0, s * 0.1, 0.3);
      cracks(a, s * 0.6, 0.68, -0.13, 0.15, 0.2, gi + s, 1, 0.8);
      fist(a, s * 0.62, 0.42, -0.02, 1.35, gi);
    }
    const h = R.joint('head', 0, 0.94, -0.12, 'body');
    h.box('body', 0.34, 0.26, 0.3, 0, 1.02, -0.16, 0, 0, 0, 0.3);
    h.box('dark', 0.38, 0.06, 0.08, 0, 1.11, -0.3, 0, 0, 0, 0.3);
    crest(h, m, 0, 1.15, -0.16, 0.8);
    const e = R.joint('eyes', 0, 1.02, -0.315, 'head');
    eyePair(e, 1.02, -0.315, 0.07, 0.05, 0.08);
    const r = R.joint('rubble', 0, 0.8, 0, 'root'); // 浮石（animate 會轉）
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      r.box('body', 0.12, 0.1, 0.11, Math.cos(a) * 0.72, 0.72 + (i % 2) * 0.18, Math.sin(a) * 0.72, a, a * 2, 0, 0.3);
      r.ball('glow', 0.03, Math.cos(a + 0.3) * 0.7, 0.86, Math.sin(a + 0.3) * 0.7, null, 5);
    }
    return { mode: 'walk', auraR: 0.75, stomp: true };
  },
  // 🐍 Crystal Serpent：盤住嘅水晶蛇（三圈身、背脊水晶、抬起嘅頭有水晶冠）
  serpent(R, m, gi) {
    const b = R.joint('body', 0, 0.1, 0);
    b.torus('body', 0.36, 0.12, 0, 0.12, 0.05, PI / 2, 0, 0, 18);
    b.torus('body', 0.26, 0.11, 0, 0.32, 0.05, PI / 2, 0, 0.4, 16);
    b.torus('trim', 0.36, 0.03, 0, 0.12, 0.05, PI / 2, 0, 0, 18, PI * 0.9);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      b.gem('accent', 0.05 + (i % 2) * 0.02, Math.cos(a) * 0.36, 0.26, 0.05 + Math.sin(a) * 0.36, 2.2, Math.sin(a) * 0.3, -Math.cos(a) * 0.3);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 1;
      b.glyph('glow', gi + i, 0.1, Math.cos(a) * 0.48, 0.12, 0.05 + Math.sin(a) * 0.48, -a + PI / 2, 0.02, 0.16);
    }
    cracks(b, 0, 0.12, -0.42, 0.3, 0.08, gi, 1, 0.7);
    const n = R.joint('seg2', 0, 0.36, 0.05, 'body'); // 抬起嘅上身（animate 會擺）
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const y = 0.42 + t * 0.62;
      const z = 0.05 - Math.sin(t * PI * 0.8) * 0.16;
      n.box('body', 0.2 - t * 0.04, 0.18, 0.2 - t * 0.04, 0, y, z, -0.2 + t * 0.4, 0, 0, 0.4);
      n.box('dark', 0.12, 0.12, 0.04, 0, y, z - 0.1 + t * 0.01, 0, 0, 0, 0.3); // 肚鱗
      if (i % 2 === 0) n.gem('accent', 0.04, 0, y + 0.02, z + 0.11, 2, 0.6);
    }
    const h = R.joint('head', 0, 1.08, -0.05, 'seg2');
    h.box('body', 0.3, 0.2, 0.36, 0, 1.12, -0.16, 0, 0, 0, 0.35);
    h.box('dark', 0.24, 0.06, 0.24, 0, 1.0, -0.2, 0.12, 0, 0, 0.3);
    for (const s of [-1, 1]) h.cone('trim', 0.018, 0.07, s * 0.06, 0.98, -0.3, PI, 0, 4); // 牙
    for (let i = 0; i < 5; i++) h.gem('accent', 0.045, (i - 2) * 0.07, 1.28 - Math.abs(i - 2) * 0.03, -0.05 + Math.abs(i - 2) * 0.02, 2.4, -0.3, (i - 2) * 0.25); // 水晶冠
    h.gem('glow', 0.045, 0, 1.24, -0.28, 1.4);
    const e = R.joint('eyes', 0, 1.15, -0.335, 'head');
    eyePair(e, 1.15, -0.335, 0.06, 0.05, 0.08);
    orbiters(R, gi, 0.45, 0.66, 3, 0.9);
    return { mode: 'hover', auraR: 0.6, hoverY: 0.05, spinOrbit: 1.6 };
  },
};
// 🌟 Issue #41 Festive Star：Star Monarch Golem（⭐ Star Forge 打）—— 細細個星礦君王：五角星皇冠、星斗篷、揸住星權杖、身邊三粒金星轉
function starGeo(r, depth = 0.04, inner = 0.45) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + PI / 2;
    const rr = i % 2 ? r * inner : r;
    if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: depth * 0.4, bevelThickness: depth * 0.4, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}
SHAPES.starMonarch = (R, m, gi) => {
  legs(R, m, 0.3, 0.15, 0.17, 0.2, { boot: 1.1 });
  const b = R.joint('body', 0, 0.3, 0);
  b.box('body', 0.56, 0.5, 0.42, 0, 0.6, 0, 0, 0, 0, 0.25); // 切面星礦身
  b.box('dark', 0.6, 0.12, 0.46, 0, 0.38, 0, 0, 0, 0, 0.2); // 腰帶
  b.box('trim', 0.62, 0.04, 0.48, 0, 0.45, 0, 0, 0, 0, 0.2);
  b.put('glow', starGeo(0.12, 0.04), 0, 0.64, -0.23, 0, PI, 0); // 心口大星
  b.torus('trim', 0.16, 0.02, 0, 0.64, -0.22, 0, 0, 0, 24);
  cracks(b, 0, 0.6, -0.215, 0.44, 0.3, gi, 2, 0.9);
  for (const s of [-1, 1]) {
    b.box('trim', 0.24, 0.1, 0.3, s * 0.36, 0.84, 0, 0, 0, s * -0.25, 0.3); // 金肩甲
    b.gem('accent', 0.05, s * 0.4, 0.92, 0, 2, 0, s * -0.4);
  }
  const c = R.joint('cape', 0, 0.84, 0.18, 'body'); // 星斗篷（animate 會擺）
  c.box('dark', 0.58, 0.66, 0.04, 0, 0.5, 0.24, 0.12, 0, 0, 0.15);
  c.box('trim', 0.6, 0.04, 0.05, 0, 0.18, 0.28, 0.12, 0, 0, 0.2);
  for (let i = 0; i < 5; i++) c.put('glow', starGeo(0.035, 0.02), ((i * 37) % 5 - 2) * 0.1, 0.32 + ((i * 53) % 4) * 0.12, 0.27, 0.12, 0, 0);
  for (const [name, s] of [['armL', -1], ['armR', 1]]) {
    const a = R.joint(name, s * 0.33, 0.8, 0, 'body');
    a.box('body', 0.15, 0.36, 0.17, s * 0.38, 0.62, 0, 0, 0, s * 0.08, 0.3);
    a.box('trim', 0.17, 0.05, 0.19, s * 0.39, 0.48, 0, 0, 0, 0, 0.3);
    fist(a, s * 0.4, 0.38, -0.01, 0.62, gi);
  }
  // ⭐ 權杖（右手）
  const sp = R.joint('scepter', 0.4, 0.36, -0.06, 'armR');
  sp.cyl('trim', 0.022, 0.022, 0.9, 0.4, 0.5, -0.1, 0, 0, 6);
  sp.put('glow', starGeo(0.1, 0.04), 0.4, 1.0, -0.1, 0, PI, 0);
  sp.torus('trim', 0.12, 0.012, 0.4, 1.0, -0.1, 0, 0, 0, 20);
  const h = R.joint('head', 0, 0.86, 0, 'body');
  h.box('body', 0.4, 0.34, 0.36, 0, 1.04, 0, 0, 0, 0, 0.25);
  h.box('dark', 0.32, 0.08, 0.05, 0, 1.06, -0.18, 0, 0, 0, 0.3); // 面罩隙
  h.box('trim', 0.44, 0.06, 0.4, 0, 1.23, 0, 0, 0, 0, 0.2); // 皇冠圈
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + PI / 2;
    h.cone('trim', 0.05, i === 0 ? 0.26 : 0.18, Math.cos(a) * 0.17, 1.33 + (i === 0 ? 0.04 : 0), Math.sin(a) * 0.16, 0, 0, 4); // 五個尖
  }
  h.put('glow', starGeo(0.07, 0.03), 0, 1.36, -0.2, 0, PI, 0); // 皇冠前面一粒星
  const e = R.joint('eyes', 0, 1.06, -0.2, 'head');
  eyePair(e, 1.06, -0.2, 0.07, 0.04, 0.08);
  // 身邊三粒金星
  const o = R.joint('orbit', 0, 0.7, 0, 'root');
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    o.put('glow', starGeo(0.07, 0.03), Math.cos(a) * 0.62, 0.7 + (i % 2) * 0.12, Math.sin(a) * 0.62, 0, -a + PI / 2, 0);
  }
  return { mode: 'walk', auraR: 0.6, spinOrbit: 1.4 };
};
export const TRADE_SHAPE_IDS = ['rex', 'skyEmperor', 'swight', 'frostWarden', 'ember', 'serpent']; // 🛒 Issue #41（runeGolems.js 用嚟計 gi）
function crabLeg(k, s, z) {
  k.box('body', 0.34, 0.1, 0.11, s * 0.5, 0.58, z, 0, 0, s * 0.5, 0.3);
  k.box('trim', 0.12, 0.12, 0.13, s * 0.66, 0.66, z, 0, 0, s * 0.5, 0.35);
  k.box('dark', 0.075, 0.5, 0.075, s * 0.8, 0.38, z, 0, 0, s * 0.42, 0.3);
  k.gem('glow', 0.035, s * 0.67, 0.66, z - 0.07, 1.3);
  k.cone('trim', 0.045, 0.14, s * 0.9, 0.1, z, PI, s * -0.42, 4);
}

// ---------- 砌一隻 ----------
export function buildGolemModel(info, gi = 0) {
  const R = makeRig();
  R.joint('root', 0, 0, 0);
  const spec = SHAPES[info.shape](R, info.material, gi) || {};
  const mats = golemMats(info.material);
  const { root, J } = R.finish(mats);
  const g = new THREE.Group();
  g.add(root);
  // 腳下柔光
  const aura = new THREE.Mesh(auraGeo, mats.aura);
  aura.name = 'aura'; // 共用 geometry：唔好 dispose
  aura.rotation.x = -PI / 2;
  aura.position.y = 0.015;
  aura.scale.setScalar((spec.auraR || 0.5) * 2.1);
  aura.renderOrder = 2;
  g.add(aura);
  const mode = spec.mode || 'walk';
  const hoverY = spec.hoverY ?? 0.15;
  const base = (n) => J[n]?.userData.base;
  const blinkSeed = (gi * 0.37) % 1;
  g.userData.info = info;
  g.userData.hover = mode === 'hover';
  g.userData.joints = J;
  g.userData.animate = (t, moving = 0) => {
    const idle = 1 - moving;
    const w = t * (mode === 'crawl' ? 11 : 8);
    const sw = Math.sin(w);
    const breathe = Math.sin(t * 2.1);
    // 全身
    if (mode === 'hover') {
      root.position.y = hoverY + Math.sin(t * 2.2) * 0.05;
      root.rotation.x = -moving * 0.22;
      root.rotation.z = Math.sin(t * 1.3) * 0.05;
    } else {
      const bob = mode === 'crawl' ? Math.abs(Math.sin(w)) * 0.025 : Math.abs(Math.cos(w)) * 0.06;
      root.position.y = bob * moving;
      root.rotation.z = (spec.stomp ? sw * 0.08 : sw * 0.04) * moving;
      root.rotation.x = -moving * 0.06;
    }
    if (J.body) {
      J.body.position.y = base('body').y + breathe * 0.008 * idle;
      J.body.scale.set(1 + breathe * 0.012 * idle, 1 + breathe * 0.01, 1 + breathe * 0.012 * idle);
    }
    // 腳
    if (J.legL) {
      J.legL.rotation.x = sw * 0.7 * moving;
      J.legR.rotation.x = -sw * 0.7 * moving;
    }
    if (J.legsA) {
      J.legsA.position.y = base('legsA').y + Math.max(0, sw) * 0.05 * moving;
      J.legsB.position.y = base('legsB').y + Math.max(0, -sw) * 0.05 * moving;
      J.legsA.rotation.y = sw * 0.14 * moving;
      J.legsB.rotation.y = -sw * 0.14 * moving;
    }
    // 手
    if (J.armL) {
      if (mode === 'hover') {
        const k = spec.floatArms ? 0.05 : 0.025;
        J.armL.position.y = base('armL').y + Math.sin(t * 2.2 + 1) * k;
        J.armR.position.y = base('armR').y + Math.sin(t * 2.2 + 2.4) * k;
        J.armL.rotation.x = -moving * 0.5 + Math.sin(t * 1.7) * 0.12;
        J.armR.rotation.x = -moving * 0.5 + Math.sin(t * 1.7 + 1) * 0.12;
      } else if (mode === 'crawl') {
        const snap = Math.max(0, Math.sin(t * 3.1)) ** 6;
        J.armL.rotation.x = -0.15 * snap + Math.sin(t * 1.4) * 0.06;
        J.armR.rotation.x = -0.15 * Math.max(0, Math.sin(t * 3.1 + 2)) ** 6 + Math.sin(t * 1.4 + 1) * 0.06;
        J.armL.rotation.y = sw * 0.15 * moving;
        J.armR.rotation.y = sw * 0.15 * moving;
      } else {
        J.armL.rotation.x = -sw * 0.65 * moving + Math.sin(t * 1.6) * 0.05 * idle;
        J.armR.rotation.x = sw * 0.65 * moving + Math.sin(t * 1.6 + 1) * 0.05 * idle;
        J.armL.rotation.z = -0.05 * idle + breathe * 0.03 * idle;
        J.armR.rotation.z = 0.05 * idle - breathe * 0.03 * idle;
      }
    }
    // 翼
    if (J.wingL) {
      const f = Math.sin(t * (5 + moving * 7));
      J.wingL.rotation.z = -(0.15 + f * (0.25 + moving * 0.25));
      J.wingR.rotation.z = 0.15 + f * (0.25 + moving * 0.25);
    }
    // 頭：企定就望嚟望去
    if (J.head) {
      J.head.rotation.y = Math.sin(t * 0.7) * 0.35 * idle + Math.sin(t * 0.23) * 0.15 * idle;
      J.head.rotation.x = Math.sin(t * 1.1) * 0.04 + moving * 0.05;
    }
    if (J.seg2) J.seg2.rotation.y = Math.sin(t * 1.2 + 1) * 0.25;
    if (J.cape) J.cape.rotation.x = -(0.05 + moving * 0.35 + Math.sin(t * 3) * 0.04);
    if (J.core) J.core.rotation.y = t * 1.8;
    if (J.rubble) J.rubble.rotation.y = -t * 0.9;
    if (J.orbit) {
      J.orbit.rotation.y = t * (spec.spinOrbit || 1.3);
      if (!spec.spinOrbit) J.orbit.position.y = base('orbit').y + Math.sin(t * 1.8) * 0.03;
    }
    // 眨眼（每 ~3.7 秒）
    if (J.eyes) {
      const b = (t * 0.27 + blinkSeed) % 1;
      J.eyes.scale.y = b < 0.035 ? 0.12 : 1;
    }
    // 腳下柔光一閃一閃
    aura.material.opacity = 0.22 + Math.sin(performance.now() * 0.002) * 0.06;
  };
  g.userData.animate(0.3, 0);
  return g;
}
const auraGeo = new THREE.PlaneGeometry(1, 1);
