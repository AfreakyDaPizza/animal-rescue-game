// 🪽 Fly for Eggs：背後對翼（10 級，小朋友原稿：Wood → Stone → Steel → Iron → Gold → Diamond → Wildlife → Molten → Doom → Arch-Platinum）
//
// buildWings(level) → THREE.Group：原點 = 背脊上面黐住嘅位（公仔面向 -z，背脊係 +z）；翼向 ±x 伸出、少少向後
// animateWings(wings, t, { flap, air, moving }) 每格叫：企定輕輕擺；半空打開啲；flap 0→1 = 用力拍一下（半空跳嗰陣）
//
// 做法：每邊翼 = 一個「膊頭」pivot → 內節骨 + 外節骨（有關節，拍翼時外節會屈），羽毛掛喺骨下面（geometry 頂部做原點，轉就係以頂為軸）
// 左邊 = 右邊鏡像（scale.x = -1），兩邊用同一套動畫數字
// 慳 draw call：每級物料／geometry 只整一次（cache）；每套翼 ≤ ~40 個 mesh；光環用 1 個 Points + 1 個 Sprite

import * as THREE from 'three';
import { WINGS } from './data/balance.js';
import { buildCelestialWings, animateCelestialWings, disposeCelestialWings } from '../../src/celestialWings.js'; // 🐉 Lv11／12（1 月 9 號更新）

const ICONS = ['🪵', '🪨', '⚙️', '🔩', '🥇', '💎', '🌿', '🌋', '🍃', '🌌', '🐉', '🌠'];
export const wingIcon = (level) => ICONS[clampLv(level) - 1];
const clampLv = (lv) => Math.max(1, Math.min(WINGS.length, Math.round(lv) || 1));

// ---------- 物料／geometry cache ----------
const matCache = new Map();
function mat(key, opts) {
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...opts }));
  return matCache.get(key);
}
const geoCache = new Map();
function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}
// 羽毛（方塊）：頂部做原點，向下掛
const featherBox = (w, l, d) => geo(`fb${w}|${l}|${d}`, () => new THREE.BoxGeometry(w, l, d).translate(0, -l / 2, 0));
// 羽毛（水晶）：四面錐，尖向下，壓扁
const featherCrystal = (w, l, d) =>
  geo(`fc${w}|${l}|${d}`, () => {
    const g = new THREE.ConeGeometry(w / 2, l, 4, 1);
    g.rotateY(Math.PI / 4);
    g.rotateX(Math.PI); // 尖向下
    g.scale(1, 1, d / w);
    g.translate(0, -l / 2, 0);
    return g;
  });
// 刀形羽毛（Gold／Doom／Arch-Platinum）：上闊下尖嘅五邊形板
const featherBlade = (w, l, d) =>
  geo(`fl${w}|${l}|${d}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, -l * 0.7);
    s.lineTo(0, -l);
    s.lineTo(-w / 2, -l * 0.72);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return g;
  });
const boneGeo = (len, h, d) => geo(`bn${len}|${h}|${d}`, () => new THREE.BoxGeometry(len, h, d).translate(len / 2, 0, 0));
const cube = (s) => geo(`cu${s}`, () => new THREE.BoxGeometry(s, s, s));

// 柔和光環貼圖（Sprite 用）
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

// ---------- 每級設定 ----------
// span = 一邊翼幾長；n = [內節羽毛, 外節羽毛]；len = [最短, 最長]；w／d = 羽毛闊／厚
// kind：box 方塊／crystal 水晶錐／blade 刀形；mats() 回傳 { bone, feathers: [..], accent, glow }
const LEVELS = [
  null,
  { // 1 Wood：木板 + 釘
    span: 1.15, n: [2, 3], len: [0.55, 0.95], w: 0.3, d: 0.06, kind: 'box', up: 0.3, bend: -0.25, tilt: 0.75,
    mats: () => ({ bone: mat('w1b', { color: 0x5d3a1f, roughness: 0.9 }), feathers: [mat('w1a', { color: 0xa47148, roughness: 0.85 }), mat('w1c', { color: 0x8d5a34, roughness: 0.85 })], accent: mat('w1n', { color: 0x9e9e9e, metalness: 0.45, roughness: 0.4 }) }),
    extra: 'nails',
  },
  { // 2 Stone：大嚿石板
    span: 1.2, n: [2, 2], len: [0.6, 1.0], w: 0.42, d: 0.16, kind: 'box', up: 0.25, bend: -0.2, tilt: 0.55, boneH: 0.24,
    mats: () => ({ bone: mat('w2b', { color: 0x616161, roughness: 0.95, flatShading: true }), feathers: [mat('w2a', { color: 0x9e9e9e, roughness: 0.95, flatShading: true }), mat('w2c', { color: 0x8a8a8a, roughness: 0.95, flatShading: true })], accent: mat('w2m', { color: 0x7cb342, roughness: 1 }) }),
    extra: 'pebbles',
  },
  { // 3 Steel：鉚釘鋼板
    span: 1.3, n: [2, 4], len: [0.55, 1.1], w: 0.26, d: 0.05, kind: 'box', up: 0.32, bend: -0.28, tilt: 0.85,
    mats: () => ({ bone: mat('w3b', { color: 0x90a4ae, metalness: 0.45, roughness: 0.35 }), feathers: [mat('w3a', { color: 0xcfd8dc, metalness: 0.45, roughness: 0.3 }), mat('w3c', { color: 0xb0bec5, metalness: 0.45, roughness: 0.3 })], accent: mat('w3r', { color: 0x546e7a, metalness: 0.45, roughness: 0.4 }) }),
    extra: 'rivets',
  },
  { // 4 Iron：深色厚鐵板 + 底邊鐵條
    span: 1.35, n: [2, 3], len: [0.65, 1.15], w: 0.34, d: 0.11, kind: 'box', up: 0.28, bend: -0.22, tilt: 0.7, boneH: 0.2,
    mats: () => ({ bone: mat('w4b', { color: 0x263238, metalness: 0.45, roughness: 0.5 }), feathers: [mat('w4a', { color: 0x5f7480, metalness: 0.45, roughness: 0.5 }), mat('w4c', { color: 0x4e626d, metalness: 0.45, roughness: 0.5 })], accent: mat('w4r', { color: 0x8d6e63, metalness: 0.45, roughness: 0.6 }) }),
    extra: 'rivets',
  },
  { // 5 Gold：金色羽毛（閃下閃下）
    span: 1.45, n: [3, 4], len: [0.55, 1.25], w: 0.22, d: 0.05, kind: 'blade', up: 0.35, bend: -0.3, tilt: 0.95,
    mats: () => ({ bone: mat('w5b', { color: 0xb8860b, metalness: 0.45, roughness: 0.3 }), feathers: [mat('w5a', { color: 0xffc107, metalness: 0.45, roughness: 0.22, emissive: 0x8a5a00, emissiveIntensity: 0.55 }), mat('w5c', { color: 0xffe082, metalness: 0.45, roughness: 0.22, emissive: 0x8a5a00, emissiveIntensity: 0.55 })] }),
    shimmer: 0.35,
  },
  { // 6 Diamond：水晶羽毛，發青光
    span: 1.55, n: [3, 4], len: [0.6, 1.35], w: 0.26, d: 0.12, kind: 'crystal', up: 0.35, bend: -0.3, tilt: 1.0,
    mats: () => ({ bone: mat('w6b', { color: 0xeceff1, metalness: 0.45, roughness: 0.2 }), feathers: [mat('w6a', { color: 0xb2ebf2, metalness: 0.3, roughness: 0.05, emissive: 0x00bcd4, emissiveIntensity: 0.6, transparent: true, opacity: 0.88, flatShading: true }), mat('w6c', { color: 0xe0f7fa, metalness: 0.3, roughness: 0.05, emissive: 0x00acc1, emissiveIntensity: 0.6, transparent: true, opacity: 0.88, flatShading: true })] }),
    shimmer: 0.45,
  },
  { // 7 Wildlife：綠色水晶 + 葉 + 青苔 + 花
    span: 1.65, n: [3, 4], len: [0.65, 1.4], w: 0.27, d: 0.12, kind: 'crystal', up: 0.35, bend: -0.3, tilt: 1.0,
    mats: () => ({ bone: mat('w7b', { color: 0x6d4c41, roughness: 0.9 }), feathers: [mat('w7a', { color: 0x69f0ae, metalness: 0.3, roughness: 0.1, emissive: 0x00c853, emissiveIntensity: 0.45, transparent: true, opacity: 0.9, flatShading: true }), mat('w7c', { color: 0xb9f6ca, metalness: 0.3, roughness: 0.1, emissive: 0x00a152, emissiveIntensity: 0.45, transparent: true, opacity: 0.9, flatShading: true })], accent: mat('w7l', { color: 0x43a047, roughness: 0.8 }), accent2: mat('w7f', { color: 0xff80ab, roughness: 0.6, emissive: 0x880e4f, emissiveIntensity: 0.3 }) }),
    shimmer: 0.4, extra: 'leaves',
  },
  { // 8 Molten：黑石 + 熔岩裂紋 + 火星
    span: 1.75, n: [3, 3], len: [0.7, 1.45], w: 0.32, d: 0.1, kind: 'box', up: 0.32, bend: -0.28, tilt: 0.9,
    mats: () => ({ bone: mat('w8b', { color: 0x1a0d0a, roughness: 0.95, flatShading: true }), feathers: [mat('w8a', { color: 0x2b1b17, roughness: 0.95, flatShading: true }), mat('w8c', { color: 0x3e2723, roughness: 0.95, flatShading: true })], glow: mat('w8g', { color: 0xff6d00, emissive: 0xff3d00, emissiveIntensity: 2.2, roughness: 0.5 }) }),
    extra: 'cracks', particles: { color: 0xff9100, count: 26, mode: 'rise' }, aura: 0xff5722, shimmer: 0.5,
  },
  { // 9 Doom：鑽石鋼 + 藤蔓 + 黃綠光環
    span: 1.85, n: [3, 3], len: [0.75, 1.55], w: 0.26, d: 0.07, kind: 'blade', up: 0.38, bend: -0.32, tilt: 1.05,
    mats: () => ({ bone: mat('w9b', { color: 0x455a64, metalness: 0.45, roughness: 0.3 }), feathers: [mat('w9a', { color: 0xb0bec5, metalness: 0.45, roughness: 0.25, emissive: 0x64dd17, emissiveIntensity: 0.25 }), mat('w9c', { color: 0xcfd8dc, metalness: 0.45, roughness: 0.25, emissive: 0x64dd17, emissiveIntensity: 0.25 })], glow: mat('w9g', { color: 0xc6ff00, emissive: 0xaeea00, emissiveIntensity: 1.8 }), accent: mat('w9v', { color: 0x558b2f, roughness: 0.8 }), accent2: mat('w9l', { color: 0x76ff03, roughness: 0.6, emissive: 0x33691e, emissiveIntensity: 0.5 }) }),
    extra: 'vines', particles: { color: 0xd4ff3a, count: 30, mode: 'swirl' }, aura: 0xb2ff59, shimmer: 0.6,
  },
  { // 10 Arch-Platinum：新形狀（兩層月牙刀羽）、Doom 鋼框、藍色極光、羽毛逐條郁
    span: 2.0, n: [3, 4], len: [0.8, 1.75], w: 0.24, d: 0.06, kind: 'blade', up: 0.6, bend: -0.15, tilt: 1.35, boneH: 0.16, row2: true,
    mats: () => ({ bone: mat('w10b', { color: 0x263238, metalness: 0.45, roughness: 0.25, emissive: 0x0d47a1, emissiveIntensity: 0.4 }), feathers: [mat('w10a', { color: 0xf0f6ff, metalness: 0.35, roughness: 0.15, emissive: 0x5c7cff, emissiveIntensity: 0.4 }), mat('w10c', { color: 0xd6e8ff, metalness: 0.35, roughness: 0.15, emissive: 0x5c7cff, emissiveIntensity: 0.4 })], feathers2: [mat('w10d', { color: 0x82b1ff, metalness: 0.45, roughness: 0.2, emissive: 0x304ffe, emissiveIntensity: 0.8 })], glow: mat('w10g', { color: 0x80d8ff, emissive: 0x40c4ff, emissiveIntensity: 2 }) }),
    extra: 'crest', particles: { color: 0x9fd8ff, count: 34, mode: 'swirl' }, aura: 0x448aff, ribbon: true, shimmer: 0.6, featherWave: true,
  },
];

// ---------- 砌一邊翼 ----------
function buildSide(cfg, M, mirror) {
  const side = new THREE.Group();
  side.scale.x = mirror ? -1 : 1;
  const pivot = new THREE.Group(); // 膊頭
  pivot.position.x = 0.12;
  side.add(pivot);
  const boneH = cfg.boneH || 0.13;
  const innerLen = cfg.span * 0.45;
  const outerLen = cfg.span * 0.55;
  const inner = new THREE.Mesh(boneGeo(innerLen, boneH, boneH * 0.9), M.bone);
  inner.castShadow = true;
  inner.rotation.z = cfg.up;
  pivot.add(inner);
  const joint = new THREE.Group(); // 關節（外節跟住佢屈）
  joint.position.x = innerLen;
  inner.add(joint);
  const outer = new THREE.Mesh(boneGeo(outerLen, boneH * 0.85, boneH * 0.8), M.bone);
  outer.castShadow = true;
  outer.rotation.z = cfg.bend;
  joint.add(outer);

  const feathers = [];
  const shapeOf = cfg.kind === 'crystal' ? featherCrystal : cfg.kind === 'blade' ? featherBlade : featherBox;
  const total = cfg.n[0] + cfg.n[1];
  const addRow = (count, row, matList, lenK, zOff) => {
    let k = 0;
    for (const [seg, segLen, segN, segBase] of [[inner, innerLen, cfg.n[0], 0], [outer, outerLen, cfg.n[1], cfg.n[0]]]) {
      for (let i = 0; i < segN; i++, k++) {
        if (k >= count) return;
        const u = (segBase + i + 0.5) / total; // 0 = 近身、1 = 翼尖
        const len = (cfg.len[0] + (cfg.len[1] - cfg.len[0]) * Math.pow(u, 0.8)) * lenK;
        // 翼骨本身有角度 → 羽毛要轉返，令佢哋大致向下、愈出愈向外散
        const segRot = seg === inner ? cfg.up : cfg.up + cfg.bend;
        const tilt = -segRot + cfg.tilt * Math.pow(u, 1.4) - 0.05;
        const m = new THREE.Mesh(shapeOf(cfg.w, +len.toFixed(2), cfg.d), matList[k % matList.length]);
        m.position.set(((i + 0.5) / segN) * segLen, -boneH * 0.3, zOff + (k % 2 ? 0.012 : -0.012));
        m.rotation.z = tilt;
        m.castShadow = row === 0;
        m.userData.base = { z: tilt, i: k + row * 10, len };
        seg.add(m);
        feathers.push(m);
      }
    }
  };
  addRow(total, 0, M.feathers, 1, 0);
  if (cfg.row2) addRow(cfg.n[0] + cfg.n[1] - 2, 1, M.feathers2, 0.62, 0.07); // 第二層短羽（Arch-Platinum 新形狀）

  // ---- 每級獨有嘅小裝飾 ----
  const add = (parent, g, m, x, y, z, rz = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.z = rz;
    parent.add(o);
    return o;
  };
  const tipOf = (f) => {
    // 羽毛中間偏下（喺羽毛自己個 local 計）
    const b = f.userData.base;
    return { x: f.position.x - Math.sin(b.z) * -b.len * 0.5, y: f.position.y - Math.cos(b.z) * b.len * 0.5 };
  };
  if (cfg.extra === 'nails' || cfg.extra === 'rivets') {
    // 每塊板頂一粒釘／鉚釘（兩面都見到）
    const s = cfg.extra === 'nails' ? 0.06 : 0.055;
    for (const f of feathers.slice(0, 6)) {
      const nail = new THREE.Mesh(geo(`nail${s}|${cfg.d}`, () => new THREE.BoxGeometry(s, s, cfg.d + 0.03)), M.accent);
      nail.position.set(0, -0.12, 0);
      f.add(nail);
    }
    if (cfg.extra === 'rivets' && cfg.boneH) {
      // Iron：底邊一條粗鐵條（橫跨外節羽毛）
      const band = add(outer, boneGeo(outerLen * 0.9, 0.08, cfg.d + 0.04), M.accent, 0.04, -0.55, 0, 0.05);
      band.castShadow = false;
    }
  }
  if (cfg.extra === 'pebbles') {
    add(joint, cube(0.2), M.bone, 0, 0.05, 0, 0.4);
    add(inner, geo('moss2', () => new THREE.BoxGeometry(0.3, 0.06, 0.2)), M.accent, innerLen * 0.5, boneH * 0.55, 0);
  }
  if (cfg.extra === 'leaves') {
    const leaf = geo('leaf7', () => new THREE.BoxGeometry(0.2, 0.06, 0.16));
    add(inner, leaf, M.accent, innerLen * 0.3, boneH * 0.6, 0.02, 0.3);
    add(outer, leaf, M.accent, outerLen * 0.4, boneH * 0.6, -0.02, -0.4);
    add(outer, leaf, M.accent, outerLen * 0.85, boneH * 0.5, 0.02, 0.6);
    add(joint, geo('moss7', () => new THREE.BoxGeometry(0.26, 0.2, 0.2)), M.accent, 0, 0, 0, 0.2);
    add(joint, cube(0.1), M.accent2, 0.02, 0.13, 0.08, 0.6); // 花
  }
  if (cfg.extra === 'cracks') {
    // 熔岩裂紋：每塊石羽毛中間一條發光幼條（厚過羽毛，前後都見到）
    for (const f of feathers) {
      const len = f.userData.base.len;
      const c = new THREE.Mesh(geo(`crack${len}|${cfg.d}`, () => new THREE.BoxGeometry(0.05, len * 0.7, cfg.d + 0.025).translate(0, -len * 0.45, 0)), M.glow);
      c.rotation.z = 0.08;
      f.add(c);
    }
  }
  if (cfg.extra === 'vines') {
    // 藤蔓：螺旋纏住兩節骨 + 兩塊發光葉
    const vine = (len, r) =>
      geo(`vine${len}|${r}`, () => {
        const pts = [];
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * Math.PI * 5;
          pts.push(new THREE.Vector3((i / 24) * len, Math.cos(a) * r, Math.sin(a) * r));
        }
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.025, 5);
      });
    add(inner, vine(innerLen, boneH * 0.7), M.accent, 0, 0, 0);
    add(outer, vine(outerLen, boneH * 0.65), M.accent, 0, 0, 0);
    const leaf = geo('leaf9', () => new THREE.BoxGeometry(0.18, 0.05, 0.14));
    add(inner, leaf, M.accent2, innerLen * 0.6, boneH * 0.7, 0.05, 0.4);
    add(outer, leaf, M.accent2, outerLen * 0.7, boneH * 0.6, -0.05, -0.5);
  }
  if (cfg.extra === 'crest') {
    // Arch-Platinum：關節一支向上嘅 Doom 鋼尖刺 + 發光邊（新翼形）
    const spike = add(joint, geo('spike10', () => new THREE.ConeGeometry(0.09, 0.55, 4).translate(0, 0.27, 0)), M.bone, 0, 0.05, 0, -0.5);
    spike.castShadow = true;
    add(outer, boneGeo(outerLen * 0.98, 0.04, 0.16), M.glow, 0, boneH * 0.45, 0);
    add(inner, boneGeo(innerLen * 0.98, 0.04, 0.16), M.glow, 0, boneH * 0.45, 0);
  }
  return { side, pivot, joint, feathers };
}

// ---------- 光環粒子 ----------
function buildParticles(p, spread) {
  const pos = new Float32Array(p.count * 3);
  const seeds = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    seeds[i * 3] = Math.random();
    seeds[i * 3 + 1] = Math.random();
    seeds[i * 3 + 2] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: p.color, size: 0.11, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  pts.userData = { seeds, mode: p.mode, spread };
  return pts;
}

// ---------- 極光帶（Arch-Platinum）----------
function buildRibbon(span) {
  const seg = 32;
  const g = new THREE.PlaneGeometry(span * 2.2, 0.5, seg, 1);
  const col = new Float32Array(g.attributes.position.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < g.attributes.position.count; i++) {
    const u = (g.attributes.position.getX(i) / (span * 2.2)) + 0.5;
    c.setHSL(0.55 + 0.2 * Math.sin(u * Math.PI * 2), 1, g.attributes.position.getY(i) > 0 ? 0.55 : 0.4);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.userData.base = Float32Array.from(g.attributes.position.array);
  m.position.set(0, 1.05, 0.4);
  m.frustumCulled = false;
  return m;
}

// ================= 主 API =================
// 🐉 Lv11 Aurora Dragon／Lv12 Celestial Dragon：src/celestialWings.js（同 Animal Rescue 共用）
const CUSTOM = { 11: 'aurora', 12: 'celestial' };
const CUSTOM_SCALE = { 11: 1.2, 12: 1.38 };
export function buildWings(level) {
  const lv = clampLv(level);
  if (CUSTOM[lv]) {
    const w = buildCelestialWings(CUSTOM[lv]);
    w.userData.level = lv;
    // Issue #41「IT LOOKS LIKE THE REST」：Lv11／12 大好多（一眼認得出），Lv12 仲有背後星環
    w.scale.setScalar(CUSTOM_SCALE[lv]);
    return w;
  }
  const cfg = LEVELS[lv];
  const M = cfg.mats();
  const root = new THREE.Group();
  root.name = `wings-${WINGS[lv - 1].name}`;
  root.userData.mmSkip = true; // Animal Rescue motionMerge 唔好焊
  root.userData.level = lv;
  // 背後一嚿細細嘅「背帶扣」，令對翼睇落黐住個人
  const mount = new THREE.Mesh(geo('mount', () => new THREE.BoxGeometry(0.4, 0.3, 0.12)), M.bone);
  mount.position.z = 0.02;
  root.add(mount);
  const R = buildSide(cfg, M, false);
  const L = buildSide(cfg, M, true);
  root.add(R.side, L.side);
  // 少少向後：兩邊翼根移後
  R.side.position.z = L.side.position.z = 0.05;
  const W = { lv, cfg, M, sides: [R, L], flapPhase: 0, spread: 0 };
  if (cfg.aura) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: cfg.aura, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.set(cfg.span * 3.2, cfg.span * 2.2, 1);
    sp.position.set(0, 0.1, 0.35);
    root.add(sp);
    W.aura = sp;
  }
  if (cfg.particles) {
    W.pts = buildParticles(cfg.particles, cfg.span);
    root.add(W.pts);
  }
  if (cfg.ribbon) {
    W.ribbon = buildRibbon(cfg.span);
    root.add(W.ribbon);
  }
  root.userData.wings = W;
  animateWings(root, 0);
  return root;
}

export function disposeWings(wings) {
  disposeCelestialWings(wings); // 普通翼嘅物料係共用 cache，唔使 dispose
}

export function animateWings(wings, t, { flap = 0, air = false, moving = 0, day = 1 } = {}) {
  if (wings?.userData?.cwings) return animateCelestialWings(wings, t, { flap, air, moving, day });
  const W = wings?.userData?.wings;
  if (!W) return;
  const { cfg, M } = W;
  // 打開幾多（平滑）：半空 = 1、地上 = 0
  W.spread += ((air ? 1 : 0) - W.spread) * 0.12;
  const s = W.spread;
  const breathe = Math.sin(t * 1.6) * 0.05;
  const f = Math.max(0, Math.min(1, flap));
  const beat = Math.sin(t * 17) * f; // 用力拍
  const glide = air ? Math.sin(t * 3.2) * 0.06 : 0;
  for (const S of W.sides) {
    // y：向後摺（負數 = 向 +z 背後）；z：向上抬
    S.pivot.rotation.y = -0.42 + s * 0.32 + moving * (1 - s) * -0.15;
    S.pivot.rotation.z = 0.22 + s * 0.15 + breathe + glide + beat * 0.6;
    S.pivot.rotation.x = -0.05 + s * 0.08;
    S.joint.rotation.z = -0.15 * (1 - s) + Math.sin(t * 17 - 0.7) * f * 0.45 + breathe * 0.6;
    if (cfg.featherWave) {
      // Arch-Platinum：每條羽毛自己郁（波浪 + 拍翼時散開）
      for (const fe of S.feathers) {
        const b = fe.userData.base;
        fe.rotation.z = b.z + Math.sin(t * 3.4 + b.i * 0.7) * 0.07 + f * 0.15 * Math.sin(t * 17 + b.i);
        fe.rotation.x = Math.sin(t * 2.6 + b.i * 1.1) * 0.12;
      }
    }
  }
  // 閃光（Lv5+）
  if (cfg.shimmer) {
    const k = 0.5 + 0.5 * Math.sin(t * 2.4);
    for (const m of M.feathers) m.emissiveIntensity = (m.userData.e0 ??= m.emissiveIntensity) * (1 - cfg.shimmer * 0.6 + cfg.shimmer * k);
    if (M.feathers2) for (const m of M.feathers2) m.emissiveIntensity = 0.5 + 0.5 * k + f;
    if (M.glow) M.glow.emissiveIntensity = (M.glow.userData.e0 ??= M.glow.emissiveIntensity) * (0.75 + 0.35 * Math.sin(t * 4.1) + f * 0.5);
  }
  if (W.aura) {
    W.aura.material.opacity = 0.32 + 0.14 * Math.sin(t * 2) + f * 0.25;
    const sc = 1 + 0.05 * Math.sin(t * 1.3) + s * 0.25;
    W.aura.scale.set(cfg.span * 3.2 * sc, cfg.span * 2.2 * sc, 1);
  }
  if (W.pts) {
    const { seeds, mode, spread } = W.pts.userData;
    const p = W.pts.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = seeds[i * 3], b = seeds[i * 3 + 1], c = seeds[i * 3 + 2];
      if (mode === 'rise') {
        // 火星：由翼底升上去
        const life = (t * (0.4 + c * 0.4) + a) % 1;
        const x = (b * 2 - 1) * spread * (1.1 + s * 0.4);
        p.setXYZ(i, x + Math.sin(t * 3 + i) * 0.08, -1.1 + life * 2.4, 0.15 + c * 0.25);
      } else {
        // 光點：圍住對翼打圈飄
        const ang = a * Math.PI * 2 + t * (0.5 + c * 0.6) * (i % 2 ? 1 : -1);
        const r = spread * (0.5 + b * 0.8) * (1 + s * 0.3);
        p.setXYZ(i, Math.cos(ang) * r, Math.sin(ang * 1.3) * 0.7 - 0.2 + Math.sin(t * 2 + i) * 0.1, 0.25 + Math.sin(ang) * 0.25 + c * 0.1);
      }
    }
    p.needsUpdate = true;
    W.pts.material.size = 0.1 + f * 0.06;
  }
  if (W.ribbon) {
    // 極光：波浪 + 顏色流動（透明度）
    const rb = W.ribbon;
    const p = rb.geometry.attributes.position;
    const base = rb.userData.base;
    const half = cfg.span * 1.1;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      const u = x / half; // -1 → 1
      const arc = -Math.pow(u, 2) * 0.9 + s * 0.15;
      p.setY(i, base[i * 3 + 1] + arc + Math.sin(t * 2.2 + u * 4) * 0.12);
      p.setZ(i, Math.sin(t * 1.7 + u * 3) * 0.1 + Math.abs(u) * 0.25);
    }
    p.needsUpdate = true;
    rb.material.opacity = 0.4 + 0.18 * Math.sin(t * 1.5) + f * 0.2;
  }
}
