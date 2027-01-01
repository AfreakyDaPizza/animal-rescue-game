// 🐉🪙 Dragon Peaks + Dragon Midas 嘅原創寵物（小朋友 2027-01-01，Issue #41）
// 方塊風（同 Animal Rescue 寵物一樣 Roblox 款），每隻自己一套顏色 + 身形：
//   drake（四腳有翼龍）、wyvern（兩腳大翼龍，識飛）、lizard（冇翼蜥蜴）、griffin（鷹頭獅身）、
//   serpent（長條飛龍）、beetle（金甲蟲）、golem（金石人）
// ✨ Divine：白金身 + 頭頂光環 + 背後一對天使翼 + 閃光
//
// buildDragonPet(name) → THREE.Group（腳底 y = 0，面向 +z），userData：height、move、gait、animate(t, moving, state)
// 唔郁嘅零件喺每個轉軸入面焊埋（kit.js mergeStatic），所以每隻寵物得十零舊 mesh；userData.noMerge = true（唔使 animalMerge 再焊）
import * as THREE from 'three';
import { box, mat, mergeStatic } from './kit.js';
import { attachPetAnim, specialK } from '../../src/petAnim.js';

// c 身、b 肚、a 角／背刺、m 翼膜、e 眼、glow 發光色（0 = 冇）、gold = 金屬、crystal = 背脊水晶顏色、divine = ✨
const D = {
  // 🐉 Dragon Peaks
  'Pebble Drakeling': { plan: 'drake', c: 0x8d9aa6, b: 0xd7ccc8, a: 0x5d6b75, m: 0xb0bec5, e: 0xffca28, size: 0.8 },
  'Crag Lizard': { plan: 'lizard', c: 0x6d7b5a, b: 0xcfd8a0, a: 0x3e4a33, e: 0xff7043, size: 0.8 },
  'Windscale Whelp': { plan: 'wyvern', c: 0x4f83b8, b: 0xdff2ff, a: 0x1f4e79, m: 0x9fd3ff, e: 0xe1f5fe, size: 0.85 },
  'Peak Griffling': { plan: 'griffin', c: 0xb08a5a, b: 0xf5f0e1, a: 0xffb300, m: 0x8d6e63, e: 0xffd54f, size: 0.85 },
  'Stormhorn Drake': { plan: 'drake', c: 0x37474f, b: 0x90a4ae, a: 0xfff176, m: 0x546e7a, e: 0x40c4ff, glow: 0x40c4ff, horns: 'long', size: 1 },
  'Boulder Wyrmling': { plan: 'serpent', c: 0x7b6d62, b: 0xbcaaa4, a: 0x4e433b, m: 0x8d7b6f, e: 0xff8a65, size: 0.9 },
  'Skyridge Wyvern': { plan: 'wyvern', c: 0x2e5e4e, b: 0xc8e6c9, a: 0xe0e0e0, m: 0x66bb6a, e: 0xccff90, size: 1.05 },
  'Thunderclaw Griffin': { plan: 'griffin', c: 0x455a64, b: 0xeceff1, a: 0xffee58, m: 0x263238, e: 0x80d8ff, glow: 0xffee58, size: 1.05 },
  'Crystalspine Drake': { plan: 'drake', c: 0x5c6bc0, b: 0xc5cae9, a: 0x80deea, m: 0x7986cb, e: 0x18ffff, glow: 0x18ffff, crystal: 0x84ffff, size: 1.1 },
  'Cloudsplitter Serpent': { plan: 'serpent', c: 0xeceff1, b: 0x90caf9, a: 0x42a5f5, m: 0xbbdefb, e: 0x2979ff, glow: 0x40c4ff, wings: true, size: 1.1 },
  'Peakfire Elder': { plan: 'drake', c: 0x5d1f12, b: 0xffab40, a: 0x2b0f08, m: 0xbf360c, e: 0xffea00, glow: 0xff6d00, horns: 'ram', size: 1.25 },
  'Aurora Wyvern': { plan: 'wyvern', c: 0x1a237e, b: 0x69f0ae, a: 0xea80fc, m: 0x64ffda, e: 0xffffff, glow: 0x69f0ae, size: 1.2 },
  'Summit Sovereign': { plan: 'drake', c: 0xeef4fb, b: 0x9fc3e6, a: 0x5c7fa8, m: 0xcfe8ff, e: 0x00e5ff, glow: 0x80d8ff, crystal: 0xb3e5fc, horns: 'crown', size: 1.35 },
  'Celestial Skywyrm': { plan: 'serpent', c: 0xfffdf2, b: 0xffe9a8, a: 0xffd54f, m: 0xfff8e1, e: 0xffd740, glow: 0xffe082, wings: true, divine: true, size: 1.3 },
  // 🪙 Dragon Midas
  'Coin Beetle': { plan: 'beetle', c: 0xffc107, b: 0x6d4c00, a: 0xffe082, e: 0x3e2723, gold: true, size: 0.7 },
  'Gilded Gecko': { plan: 'lizard', c: 0xd4a017, b: 0xfff3c4, a: 0x8d6e00, e: 0x2e7d32, gold: true, size: 0.75 },
  'Goldleaf Drakeling': { plan: 'drake', c: 0x7cb342, b: 0xfff59d, a: 0xffc400, m: 0xffd54f, e: 0xffab00, size: 0.85 },
  'Nugget Golem': { plan: 'golem', c: 0xc9a227, b: 0x8d6e63, a: 0xfff176, e: 0x00e676, gold: true, size: 0.85 },
  'Jewel Serpent': { plan: 'serpent', c: 0x00897b, b: 0xffd54f, a: 0xff1744, m: 0x4db6ac, e: 0xff1744, glow: 0xff1744, size: 0.95 },
  'Crown Griffin': { plan: 'griffin', c: 0xfff3e0, b: 0xffffff, a: 0xffc400, m: 0xffd54f, e: 0x7c4dff, crown: true, size: 1 },
  'Hoard Wyvern': { plan: 'wyvern', c: 0x8d5a1e, b: 0xffd54f, a: 0xffc400, m: 0xc62828, e: 0xffea00, gold: true, size: 1.05 },
  'Chalice Golem': { plan: 'golem', c: 0xffd54f, b: 0x6a1b9a, a: 0xe040fb, e: 0xe040fb, glow: 0xe040fb, gold: true, size: 1.05 },
  'Gilded Drake': { plan: 'drake', c: 0xffb300, b: 0xfff8e1, a: 0x6d4c00, m: 0xd50000, e: 0xffffff, glow: 0xffab00, gold: true, horns: 'swept', size: 1.15 },
  'Ruby-Eye Wyrm': { plan: 'serpent', c: 0xffc400, b: 0xfff3c4, a: 0xd50000, m: 0xff8a80, e: 0xff1744, glow: 0xff1744, gold: true, wings: true, size: 1.15 },
  'Sovereign Goldwing': { plan: 'wyvern', c: 0xffd740, b: 0xffffff, a: 0x1a237e, m: 0xffe57f, e: 0x2962ff, glow: 0xffd740, gold: true, crown: true, size: 1.25 },
  'Treasure Titan': { plan: 'golem', c: 0xffc107, b: 0x3e2723, a: 0x00e5ff, e: 0x00e5ff, glow: 0x00e5ff, gold: true, crown: true, size: 1.3 },
  'Aurum Elder Dragon': { plan: 'drake', c: 0xffab00, b: 0xfff3c4, a: 0xffffff, m: 0xffd54f, e: 0xff1744, glow: 0xffc400, gold: true, crystal: 0xff1744, horns: 'crown', crown: true, size: 1.4 },
  'Divine Midas Dragon': { plan: 'drake', c: 0xfff8e1, b: 0xffe082, a: 0xffc400, m: 0xfffde7, e: 0xffd740, glow: 0xffe57f, gold: true, crystal: 0xfff59d, horns: 'crown', divine: true, size: 1.45 },
  'Halo Goldwyrm': { plan: 'serpent', c: 0xffe57f, b: 0xfffdf2, a: 0xffffff, m: 0xfff8e1, e: 0xffffff, glow: 0xfff3b0, gold: true, wings: true, divine: true, size: 1.4 },
};
export const DRAGON_PETS = D;
export const isDragonPet = (name) => !!D[name];

// ---------- 細工具 ----------
const pivots = [];
function pivot(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData.keep = true; // 焊嘅時候唔好焊入上一層
  parent.add(g);
  pivots.push(g);
  return g;
}
const M = (c, o = {}) => mat(c, { flat: true, ...o });
function mats(d) {
  const metal = d.gold ? 0.55 : 0.05;
  const rough = d.gold ? 0.35 : 0.75;
  return {
    c: M(d.c, { metal, rough }),
    b: M(d.b, { metal: metal * 0.6, rough }),
    a: M(d.a, { metal: 0.3, rough: 0.5, emissive: d.glow && !d.gold ? d.glow : 0, ei: 0.25 }),
    m: (() => {
      const k = `wing|${d.m}|${d.glow}`;
      if (!WING_MATS.has(k)) WING_MATS.set(k, new THREE.MeshStandardMaterial({ color: d.m ?? d.c, roughness: 0.7, side: THREE.DoubleSide, emissive: d.glow || 0, emissiveIntensity: d.glow ? 0.35 : 0, flatShading: true }));
      return WING_MATS.get(k);
    })(),
    e: M(d.e, { emissive: d.e, ei: 1.6 }),
    dark: M(0x1b1b1b),
    claw: M(0xf5f0e1),
    glow: d.glow ? M(d.glow, { emissive: d.glow, ei: 1.8 }) : null,
    crystal: d.crystal ? M(d.crystal, { emissive: d.crystal, ei: 1.2, rough: 0.2 }) : null,
    gold: M(0xffc400, { metal: 0.7, rough: 0.3, emissive: 0x6d4c00, ei: 0.3 }),
  };
}
const WING_MATS = new Map();

// 翼膜（平面，向 +x 伸，前邊向 +z）
const wingGeos = new Map();
function wingGeo(len, side) {
  const k = `${len}|${side}`;
  if (wingGeos.has(k)) return wingGeos.get(k);
  const s = new THREE.Shape();
  const L = len;
  s.moveTo(0, 0.12 * L);
  s.lineTo(0.45 * L, 0.32 * L);
  s.lineTo(1.0 * L, 0.42 * L);
  s.lineTo(0.86 * L, 0.02 * L);
  s.lineTo(0.7 * L, -0.2 * L);
  s.lineTo(0.56 * L, -0.08 * L);
  s.lineTo(0.38 * L, -0.3 * L);
  s.lineTo(0.24 * L, -0.12 * L);
  s.lineTo(0.05 * L, -0.24 * L);
  s.lineTo(0, -0.1 * L);
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(Math.PI / 2);
  g.scale(side, 1, 1); // 形狀 y 正 = 向前（+z）
  wingGeos.set(k, g);
  return g;
}
function addWing(parent, side, len, m, x, y, z) {
  const p = pivot(parent, x, y, z);
  p.userData.side = side;
  const mem = new THREE.Mesh(wingGeo(len, side), m.m);
  mem.castShadow = true;
  p.add(mem);
  // 骨：前邊（肩 → 腕 → 翼尖）+ 由腕伸出嘅三條指骨
  const bone = (x1, z1, x2, z2, t) => {
    const dx = (x2 - x1) * len * side;
    const dz = (z2 - z1) * len;
    box(p, Math.hypot(dx, dz), t, t, m.a, ((x1 + x2) / 2) * len * side, 0.03, ((z1 + z2) / 2) * len, { ry: Math.atan2(-dz, dx) });
  };
  bone(0, 0.12, 0.45, 0.32, 0.09);
  bone(0.45, 0.32, 1.0, 0.42, 0.07);
  for (const [ex, ez] of [[0.86, 0.02], [0.56, -0.08], [0.24, -0.12]]) bone(0.45, 0.32, ex, ez, 0.045);
  box(p, 0.08, 0.08, 0.2, m.claw, side * len * 0.45, 0.06, 0.36 * len); // 翼爪（腕）
  return p;
}
// 天使翼（Divine）：一層層羽毛
function addFeatherWing(parent, side, len, m, x, y, z) {
  const p = pivot(parent, x, y, z);
  p.userData.side = side;
  const white = M(0xfffdf2, { emissive: 0xfff3b0, ei: 0.5 });
  const gold = M(0xffd54f, { emissive: 0xffc400, ei: 0.5, metal: 0.4, rough: 0.35 });
  for (let i = 0; i < 6; i++) {
    const k = i / 5;
    const fl = len * (0.55 + 0.5 * Math.sin(k * Math.PI * 0.9));
    box(p, fl, 0.05, 0.16, i % 2 ? white : gold, side * (0.12 + k * len * 0.75 + fl * 0.15), 0.02 + k * 0.25 * len, -fl * 0.35, { ry: side * (0.9 - k * 0.7) });
  }
  box(p, len * 0.9, 0.1, 0.12, gold, side * len * 0.45, 0.12 * len, 0.05, { rz: side * 0.25 });
  return p;
}
function addHalo(parent, y, r) {
  const h = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.12, 6, 24), M(0xfff3b0, { emissive: 0xffd740, ei: 2.4 }));
  h.rotation.x = Math.PI / 2;
  h.position.y = y;
  h.castShadow = false;
  h.userData.keep = true; // 會郁（浮上浮落），唔焊
  parent.add(h);
  return h;
}
function addCrown(parent, y, w, m) {
  box(parent, w, 0.1, w, m.gold, 0, y, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    box(parent, 0.08, 0.2, 0.08, m.gold, Math.cos(a) * w * 0.45, y + 0.14, Math.sin(a) * w * 0.45);
  }
  box(parent, 0.1, 0.1, 0.1, M(0xff1744, { emissive: 0xd50000, ei: 1 }), 0, y + 0.05, w * 0.52);
}
function horns(head, kind, m, hw, hh) {
  const y = hh * 0.5;
  if (kind === 'ram') {
    for (const s of [-1, 1]) {
      box(head, 0.14, 0.14, 0.32, m.a, s * hw * 0.5, y, -0.1, { rx: 0.5 });
      box(head, 0.12, 0.3, 0.12, m.a, s * (hw * 0.5 + 0.1), y - 0.12, -0.28);
      box(head, 0.1, 0.1, 0.18, m.a, s * (hw * 0.5 + 0.12), y - 0.3, -0.18);
    }
  } else if (kind === 'long') {
    for (const s of [-1, 1]) box(head, 0.1, 0.1, 0.7, m.a, s * hw * 0.32, y + 0.08, -0.38, { rx: -0.45, ry: s * 0.15 });
  } else if (kind === 'crown') {
    for (let i = -2; i <= 2; i++) box(head, 0.08, 0.26 + (2 - Math.abs(i)) * 0.08, 0.08, m.a, i * hw * 0.18, y + 0.15, -0.15 - Math.abs(i) * 0.04, { rx: -0.35 });
  } else {
    for (const s of [-1, 1]) box(head, 0.1, 0.1, 0.45, m.a, s * hw * 0.32, y + 0.05, -0.26, { rx: -0.35, ry: s * 0.2 });
  }
}

// ---------- 龍頭 ----------
function dragonHead(neckTip, d, m, s, { beak = false } = {}) {
  const head = pivot(neckTip, 0, 0, 0);
  const hw = 0.5 * s;
  const hh = 0.42 * s;
  box(head, hw, hh, 0.5 * s, m.c, 0, 0, 0.05 * s);
  if (beak) {
    box(head, hw * 0.55, hh * 0.5, 0.32 * s, m.a, 0, -0.02 * s, 0.42 * s); // 鷹嘴
    box(head, hw * 0.35, hh * 0.35, 0.12 * s, m.a, 0, -0.12 * s, 0.56 * s, { rx: 0.6 });
    box(head, hw * 1.02, hh * 0.35, 0.32 * s, m.b, 0, -hh * 0.25, 0.02 * s); // 白色面
    for (const sd of [-1, 1]) box(head, 0.08 * s, 0.22 * s, 0.08 * s, m.b, sd * hw * 0.35, hh * 0.6, -0.15 * s, { rx: -0.4 }); // 羽耳
  } else {
    box(head, hw * 0.72, hh * 0.5, 0.42 * s, m.c, 0, 0.02 * s, 0.42 * s); // 長嘴
    box(head, 0.06 * s, 0.06 * s, 0.04 * s, m.dark, hw * 0.18, 0.1 * s, 0.63 * s); // 鼻孔
    box(head, 0.06 * s, 0.06 * s, 0.04 * s, m.dark, -hw * 0.18, 0.1 * s, 0.63 * s);
    horns(head, d.horns || 'swept', m, hw, hh);
    box(head, hw * 0.9, 0.08 * s, 0.08 * s, m.a, 0, hh * 0.42, 0.05 * s); // 眉骨
  }
  for (const sd of [-1, 1]) {
    box(head, 0.1 * s, 0.1 * s, 0.05 * s, m.e, sd * hw * 0.38, 0.05 * s, 0.31 * s);
    box(head, 0.04 * s, 0.1 * s, 0.03 * s, m.dark, sd * hw * 0.38, 0.05 * s, 0.34 * s);
  }
  const jaw = pivot(head, 0, -hh * 0.35, 0.18 * s);
  box(jaw, hw * 0.66, 0.12 * s, 0.42 * s, m.b, 0, -0.05 * s, 0.2 * s);
  if (!beak) for (const sd of [-1, 1]) box(jaw, 0.04 * s, 0.07 * s, 0.04 * s, m.claw, sd * hw * 0.24, 0.03 * s, 0.36 * s);
  if (d.crown) addCrown(head, hh * 0.5 + 0.08 * s, hw * 0.75, m);
  return { head, jaw, top: hh * 0.5 };
}

// ---------- 身形 ----------
function buildDrake(root, d, m, R, { wings = true, twoLegs = false, lizard = false, griffin = false } = {}) {
  const low = lizard ? 0.55 : 1;
  const H = (twoLegs ? 1.0 : 0.62) * low;
  const body = pivot(root, 0, H, 0);
  const bl = lizard ? 1.5 : 1.25;
  box(body, 0.78, 0.62 * (lizard ? 0.8 : 1), bl, m.c, 0, 0, 0);
  box(body, 0.6, 0.12, bl * 0.86, m.b, 0, -0.3 * (lizard ? 0.8 : 1), 0.02); // 肚
  if (twoLegs) body.rotation.x = -0.35;
  // 背刺／水晶
  for (let i = 0; i < 5; i++) {
    const z = bl * 0.38 - i * bl * 0.2;
    if (m.crystal) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.13 + (i % 2) * 0.05, 0), m.crystal);
      c.scale.y = 2;
      c.position.set(0, 0.38 + (i % 2) * 0.05, z);
      body.add(c);
    } else if (griffin) {
      box(body, 0.5, 0.08, 0.18, m.b, 0, 0.33, z, { rx: -0.3 }); // 羽
    } else box(body, 0.08, 0.2 - i * 0.02, 0.16, m.a, 0, 0.38, z, { rx: -0.4 });
  }
  if (d.glow && !griffin) for (const sd of [-1, 1]) box(body, 0.04, 0.3, bl * 0.6, m.glow, sd * 0.395, 0.02, 0, { shadow: false }); // 側面發光紋
  // 頸 + 頭
  const neck = pivot(body, 0, 0.18, bl * 0.42);
  box(neck, 0.38, 0.38, 0.5, m.c, 0, 0.18, 0.18, { rx: -0.6 });
  box(neck, 0.26, 0.1, 0.4, m.b, 0, 0.04, 0.24, { rx: -0.6 });
  const tip = pivot(neck, 0, 0.42, 0.34);
  const hd = dragonHead(tip, d, m, lizard ? 0.9 : 1, { beak: griffin });
  // 腳
  const legs = [];
  const legH = H - 0.02;
  const spots = twoLegs ? [[-0.3, -0.35], [0.3, -0.35]] : [[-0.34, bl * 0.34], [0.34, bl * 0.34], [-0.34, -bl * 0.32], [0.34, -bl * 0.32]];
  spots.forEach(([x, z], i) => {
    const L = pivot(root, x, H - 0.1, z);
    const th = twoLegs ? 0.34 : 0.26;
    box(L, th, legH * 0.62, th + 0.04, i < 2 && griffin ? m.a : m.c, 0, -legH * 0.3, 0);
    box(L, th * 0.82, legH * 0.42, th * 0.82, i < 2 && griffin ? m.a : m.c, 0, -legH * 0.72, 0.03);
    box(L, th + 0.06, 0.1, th + 0.16, m.c, 0, -legH + 0.06, 0.06);
    for (const cx of [-0.08, 0, 0.08]) box(L, 0.05, 0.06, 0.08, m.claw, cx, -legH + 0.05, th * 0.5 + 0.12);
    L.userData.phase = (i % 2 === 0) !== (i >= 2) ? 0 : Math.PI;
    legs.push(L);
  });
  // 尾
  const tail = [];
  let par = body;
  let z = -bl * 0.5;
  const n = lizard ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const seg = pivot(par, 0, i ? 0 : 0.02, z);
    const w = 0.36 - i * 0.08;
    const l = 0.5;
    box(seg, w, w, l, m.c, 0, 0, -l / 2);
    if (i < n - 1 && !griffin) box(seg, 0.06, 0.12, 0.14, m.a, 0, w / 2 + 0.04, -l / 2, { rx: -0.4 });
    tail.push(seg);
    par = seg;
    z = -l;
  }
  if (griffin) {
    box(par, 0.22, 0.22, 0.3, m.a, 0, 0, -0.6); // 尾毛球
  } else {
    box(par, 0.34, 0.06, 0.3, m.a, 0, 0, -0.62, { ry: Math.PI / 4 }); // 尾尖（鏟形）
    if (d.glow) box(par, 0.12, 0.12, 0.12, m.glow, 0, 0, -0.62, { shadow: false });
  }
  // 翼
  const wingList = [];
  if (wings) {
    const len = (twoLegs ? 1.5 : 1.15) * (d.plan === 'wyvern' ? 1.1 : 1);
    for (const sd of [-1, 1]) wingList.push(griffin ? addFeatherWing(body, sd, len * 0.9, m, sd * 0.36, 0.28, bl * 0.18) : addWing(body, sd, len, m, sd * 0.36, 0.3, bl * 0.18));
  }
  return { body, neck, head: hd.head, jaw: hd.jaw, legs, tail, wings: wingList, top: H + 0.9, twoLegs };
}

function buildSerpent(root, d, m) {
  const segs = [];
  let par = pivot(root, 0, 0.75, 0.9);
  const head = dragonHead(par, d, m, 1.05);
  par = root;
  const N = 8;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const w = 0.44 * (1 - k * 0.6);
    const seg = pivot(root, 0, 0.75, 0.55 - i * 0.42);
    box(seg, w, w, 0.46, m.c, 0, 0, 0);
    box(seg, w * 0.8, 0.08, 0.4, m.b, 0, -w / 2, 0);
    box(seg, 0.06, 0.18 * (1 - k * 0.5), 0.2, m.a, 0, w / 2 + 0.08, 0, { rx: -0.3 }); // 背鰭
    if (d.glow && i % 2 === 0) for (const sd of [-1, 1]) box(seg, 0.04, w * 0.5, 0.2, m.glow, sd * (w / 2 + 0.01), 0, 0, { shadow: false });
    seg.userData.base = seg.position.clone();
    segs.push(seg);
  }
  box(segs[N - 1], 0.3, 0.05, 0.32, m.a, 0, 0, -0.3, { ry: Math.PI / 4 });
  // 鬚
  for (const sd of [-1, 1]) box(head.head, 0.03, 0.03, 0.5, m.a, sd * 0.2, -0.05, 0.6, { ry: sd * 0.5, rx: 0.4 });
  const wings = [];
  if (d.wings) for (const sd of [-1, 1]) wings.push((d.divine ? addFeatherWing : addWing)(segs[1], sd, 0.8, m, sd * 0.2, 0.12, 0));
  return { segs, head: head.head, jaw: head.jaw, headPivot: head.head.parent, wings, top: 1.5 };
}

function buildBeetle(root, d, m) {
  const body = pivot(root, 0, 0.4, 0);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.c);
  shell.scale.set(1, 0.8, 1.25);
  shell.castShadow = true;
  body.add(shell);
  box(body, 0.04, 0.42, 1.36, m.b, 0, 0.2, 0, { shadow: false }); // 殼中線
  for (const [x, z] of [[0.25, 0.25], [-0.25, 0.1], [0.2, -0.3], [-0.22, -0.32]]) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10), m.gold);
    coin.position.set(x, 0.36 - Math.abs(z) * 0.2, z);
    coin.rotation.set(0.4 * Math.sign(z), 0, -0.5 * Math.sign(x));
    body.add(coin);
  }
  box(body, 0.9, 0.14, 1.2, m.b, 0, -0.02, 0);
  const head = pivot(body, 0, 0.02, 0.62);
  box(head, 0.44, 0.3, 0.3, m.b, 0, 0, 0.1);
  box(head, 0.08, 0.36, 0.08, m.a, 0, 0.26, 0.2, { rx: -0.5 }); // 角
  box(head, 0.16, 0.08, 0.08, m.a, 0, 0.42, 0.28);
  for (const sd of [-1, 1]) box(head, 0.08, 0.08, 0.04, m.e, sd * 0.14, 0.04, 0.26);
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const sd = i % 2 ? 1 : -1;
    const z = 0.35 - Math.floor(i / 2) * 0.35;
    const L = pivot(root, sd * 0.42, 0.34, z);
    box(L, 0.24, 0.06, 0.06, m.b, sd * 0.12, 0, 0, { rz: sd * -0.4 });
    box(L, 0.06, 0.3, 0.06, m.b, sd * 0.24, -0.16, 0);
    L.userData.phase = (i % 3) * 2.1;
    legs.push(L);
  }
  return { body, head, legs, top: 0.95 };
}

function buildGolem(root, d, m) {
  const body = pivot(root, 0, 1.0, 0);
  box(body, 0.95, 0.85, 0.6, m.c, 0, 0.1, 0);
  box(body, 0.7, 0.3, 0.5, m.b, 0, -0.42, 0); // 腰
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), m.glow || M(d.a, { emissive: d.a, ei: 1.5 }));
  gem.position.set(0, 0.16, 0.31);
  gem.scale.z = 0.6;
  body.add(gem);
  for (const [x, y] of [[-0.32, 0.4], [0.3, -0.1], [-0.25, -0.2], [0.34, 0.38]]) box(body, 0.16, 0.12, 0.08, m.gold, x, y, 0.3); // 金塊
  const head = pivot(body, 0, 0.55, 0.02);
  box(head, 0.5, 0.42, 0.46, m.c, 0, 0.2, 0);
  box(head, 0.36, 0.08, 0.05, m.e, 0, 0.24, 0.24); // 一條發光眼
  if (d.crown) addCrown(head, 0.46, 0.44, m);
  else box(head, 0.2, 0.12, 0.2, m.gold, 0.12, 0.46, -0.05);
  const arms = [];
  for (const sd of [-1, 1]) {
    const A = pivot(body, sd * 0.6, 0.35, 0);
    box(A, 0.3, 0.3, 0.32, m.b, 0, 0, 0);
    box(A, 0.28, 0.55, 0.3, m.c, sd * 0.04, -0.4, 0);
    box(A, 0.36, 0.3, 0.36, m.c, sd * 0.05, -0.78, 0.02);
    A.userData.side = sd;
    arms.push(A);
  }
  const legs = [];
  for (const sd of [-1, 1]) {
    const L = pivot(root, sd * 0.24, 0.5, 0);
    box(L, 0.32, 0.5, 0.36, m.c, 0, -0.22, 0);
    box(L, 0.38, 0.14, 0.46, m.b, 0, -0.44, 0.05);
    L.userData.phase = sd > 0 ? 0 : Math.PI;
    legs.push(L);
  }
  return { body, head, arms, legs, top: 2.1 };
}

// ---------- 主函數 ----------
export function buildDragonPet(name) {
  const d = D[name];
  const root = new THREE.Group();
  pivots.length = 0;
  const m = mats(d);
  let R;
  if (d.plan === 'serpent') R = buildSerpent(root, d, m);
  else if (d.plan === 'beetle') R = buildBeetle(root, d, m);
  else if (d.plan === 'golem') R = buildGolem(root, d, m);
  else R = buildDrake(root, d, m, null, { wings: d.plan !== 'lizard', twoLegs: d.plan === 'wyvern', lizard: d.plan === 'lizard', griffin: d.plan === 'griffin' });
  // ✨ Divine：光環 + 天使翼 + 閃光圈
  let halo = null;
  let sparks = null;
  if (d.divine) {
    halo = addHalo(pivot(R.head, 0, 0, 0), 0.55, 0.26);
    if (d.plan !== 'serpent' && R.body) {
      for (const sd of [-1, 1]) {
        const w = addFeatherWing(R.body, sd, 0.9, m, sd * 0.3, 0.42, -0.2);
        w.rotation.set(-0.3, sd * 0.5, sd * 0.5);
        R.angel = R.angel || [];
        R.angel.push(w);
      }
    }
    const pts = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      pts.set([Math.cos(a) * 0.9, 0.2 + (i % 4) * 0.35, Math.sin(a) * 0.9], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    sparks = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff3b0, size: 0.12, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    root.add(sparks);
  }
  // 焊：每個轉軸自己焊（轉軸標 keep，所以唔會焊埋落上一層）
  const all = [...pivots];
  mergeStatic(root);
  for (const p of all) mergeStatic(p);
  root.scale.setScalar(d.size || 1);
  const ud = root.userData;
  ud.height = R.top * (d.size || 1);
  ud.noMerge = true;
  ud.signature = true;
  ud.animalName = name;
  ud.petRarity = null;
  const flyer = d.plan === 'serpent' || d.plan === 'wyvern' || (d.divine && d.plan !== 'golem');
  ud.move = flyer ? 'fly' : 'walk';
  ud.gait = flyer ? 'fly' : d.plan === 'golem' ? 'waddle' : 'walk';
  if (d.plan === 'golem') ud.fidgets = ['look', 'wiggle', 'stretch', 'look', 'sniff'];
  const seed = Math.random() * 10;
  ud.animate = (t, moving = 0, info) => {
    const tt = t + seed;
    const sp = specialK(info);
    const mv = moving;
    if (R.legs) for (const L of R.legs) L.rotation.x = Math.sin(tt * 9 + L.userData.phase) * 0.55 * mv;
    if (R.tail) R.tail.forEach((s, i) => (s.rotation.y = Math.sin(tt * 2.2 - i * 0.7) * (0.25 + 0.15 * mv)), R.tail.forEach((s, i) => (s.rotation.x = 0.12 + Math.sin(tt * 1.6 - i) * 0.05)));
    if (R.neck) R.neck.rotation.x = Math.sin(tt * 1.3) * 0.06 - sp * 0.45;
    if (R.head && R.neck) R.head.rotation.x = Math.sin(tt * 1.1) * 0.06 - sp * 0.2;
    if (R.jaw) R.jaw.rotation.x = sp * 0.6 + Math.max(0, Math.sin(tt * 0.7) - 0.9) * 2;
    const flap = flyer || mv ? Math.sin(tt * (flyer ? 7 : 9)) : Math.sin(tt * 1.4) * 0.15;
    if (R.wings) for (const w of R.wings) {
      const sd = w.userData.side;
      w.rotation.z = sd * ((flyer || mv ? 0.25 : 0.6) + flap * (flyer ? 0.55 : mv ? 0.35 : 0.5) + sp * 0.5);
      w.rotation.y = flyer || mv ? sd * 0.15 : sd * 0.5 * (1 - sp); // 企定：翼半收（向後 + 向上），睇到翼膜
    }
    if (R.angel) for (const w of R.angel) w.rotation.z = w.userData.side * (0.5 + Math.sin(tt * 3) * 0.25);
    if (R.segs) {
      R.segs.forEach((s, i) => {
        s.position.x = s.userData.base.x + Math.sin(tt * 3 - i * 0.8) * 0.18 * (0.4 + i * 0.12);
        s.position.y = s.userData.base.y + Math.sin(tt * 2.4 - i * 0.9) * 0.22; // 上下波浪（好似喺空中游水）
        s.rotation.y = Math.cos(tt * 3 - i * 0.8) * 0.35;
      });
      R.headPivot.position.x = Math.sin(tt * 3 + 0.8) * 0.1;
      R.headPivot.rotation.x = -sp * 0.5;
    }
    if (R.arms) for (const A of R.arms) A.rotation.x = Math.sin(tt * 9 + (A.userData.side > 0 ? Math.PI : 0)) * 0.5 * mv - sp * 2.4 + Math.sin(tt * 1.2) * 0.05;
    if (d.plan === 'beetle' && R.head) R.head.rotation.x = Math.sin(tt * 4) * 0.08 - sp * 0.4;
    if (halo) halo.position.y = 0.55 + Math.sin(tt * 2) * 0.05;
    if (sparks) sparks.rotation.y = tt * 0.8;
  };
  ud.animate(0, 0, null);
  attachPetAnim(root);
  return root;
}
