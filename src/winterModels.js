// 🎄 Winter Event 模型（Issue #25 第 3 階段）：方塊 Roblox 風
//   buildPresent(i)          🎁 一份禮物（包裝紙 + 十字絲帶 + 蝴蝶結），i 揀顏色；大約 0.8 米
//   buildSleigh()            🛷 Santa 雪橇 + 4 隻鹿（兩對）+ 最前面一隻紅鼻發光帶頭鹿；面向 -z；userData.animate(time)
//   buildHollyTrain()        🚂 Holly 火車：蒸氣車頭 + 2 卡車廂；車頭向 -z；原點 = 車頭最前、車尾喺 +z（userData.length）
//                            userData.animate(time, speed) 轆轆轉；userData.chimney = 煙囪頂（本地座標）
//   buildTrainObstacle(kind) 🚧 小遊戲障礙物：'snowman'、'log'、'ice'、'gifts'、'rock'（一條線 ~1.6 米闊）
//   buildTrainScenery()      🌲 小遊戲兩邊嘅雪林（一段段循環）：{ group, update(z) }，三條線 x = -2.4、0、2.4，向 -z 行
// 唔用 PointLight：會發光嘅嘢用 emissive + Bloom

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const cache = new Map();
export const M = (color, extra = {}) => {
  const key = color + JSON.stringify(extra);
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra }));
  return cache.get(key);
};
export const GLOW = (color, k = 1.6) => M(color, { emissive: color, emissiveIntensity: k, roughness: 0.3 });
export function add(parent, geo, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const geoCache = new Map();
const G = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
};
export const box = (w, h, d) => G(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
export const rbox = (w, h, d, r = 0.18) => G(`r${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r));
export const cyl = (rt, rb, h, s = 10) => G(`c${rt}|${rb}|${h}|${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
export const sphere = (r, w = 10, h = 8) => G(`s${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
export function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}


// 一個 group 入面唔郁嘅 mesh（直屬 group 嘅 mesh，唔包 skip 入面嘅子 group）按物料焊埋 → 少好多 draw call
export function mergeStatic(group, skip = new Set()) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const victims = [];
  const visit = (o) => {
    for (const c of o.children) {
      if (skip.has(c)) continue;
      if (c.isMesh && !c.isInstancedMesh && !c.isSprite) {
        const key = c.material.uuid + '|' + c.castShadow;
        if (!buckets.has(key)) buckets.set(key, { material: c.material, castShadow: c.castShadow, geos: [] });
        let geo = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n);
        if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
        geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld));
        buckets.get(key).geos.push(geo);
        victims.push(c);
      }
      if (!c.isMesh) visit(c);
    }
  };
  visit(group);
  for (const v of victims) v.removeFromParent();
  for (const { material, castShadow, geos } of buckets.values()) {
    const m = new THREE.Mesh(mergeGeometries(geos), material);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);
  }
  return group;
}

// 顏色
export const XMAS_RED = 0xd32f2f;
export const XMAS_GREEN = 0x1b7a3a;
export const GOLD = 0xffc107;
const SNOW = () => M(0xf4f9ff, { roughness: 0.9 });
const goldMat = () => M(GOLD, { metalness: 0.55, roughness: 0.3, emissive: 0x7a4b00, emissiveIntensity: 0.25 });

// ======================== 🎁 禮物 ========================
const PRESENT_COLORS = [
  [0xe53935, 0xffd54f], // 紅 + 金
  [0x2e9d4f, 0xff5252], // 綠 + 紅
  [0x1e88e5, 0xf5f5f5], // 藍 + 白
  [0x8e24aa, 0xffd54f], // 紫 + 金
  [0xfafafa, 0xe53935], // 白 + 紅
  [0xffb300, 0xc62828], // 金 + 紅
  [0x00acc1, 0xfff59d], // 青 + 淺黃
];
// 包裝紙紋理（斜條／波點）
const paperTex = new Map();
function paper(base, i) {
  const key = base + '|' + (i % 3);
  if (paperTex.has(key)) return paperTex.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(base);
  ctx.fillStyle = '#' + col.getHexString();
  ctx.fillRect(0, 0, 64, 64);
  const light = col.clone().offsetHSL(0, 0, base === 0xfafafa ? -0.12 : 0.12);
  ctx.fillStyle = '#' + light.getHexString();
  if (i % 3 === 0) for (let k = -64; k < 64; k += 16) for (let y = 0; y < 64; y += 4) ctx.fillRect(k + y, y, 6, 4); // 斜條
  else if (i % 3 === 1) for (let y = 4; y < 64; y += 16) for (let x = 4; x < 64; x += 16) ctx.fillRect(x + ((y / 16) % 2) * 8, y, 6, 6); // 波點
  else for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) { ctx.fillRect(x + 6, y + 2, 4, 12); ctx.fillRect(x + 2, y + 6, 12, 4); } // 細星（十字）
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  paperTex.set(key, t);
  return t;
}
export function buildPresent(i = 0, size = 1) {
  const [col, rib] = PRESENT_COLORS[((i % PRESENT_COLORS.length) + PRESENT_COLORS.length) % PRESENT_COLORS.length];
  const g = new THREE.Group();
  const s = 0.8 * size;
  const h = s * (0.78 + (i % 3) * 0.08);
  const body = M(0xffffff, { map: paper(col, i), roughness: 0.6 });
  const ribbon = M(rib, { emissive: rib, emissiveIntensity: 0.18, roughness: 0.35, metalness: 0.2 });
  add(g, rbox(s, h, s, 0.08), body, 0, h / 2, 0);
  // 蓋（闊少少）
  add(g, rbox(s * 1.06, h * 0.2, s * 1.06, 0.1), body, 0, h * 0.92, 0);
  // 十字絲帶
  add(g, box(s * 1.08, h * 1.02, s * 0.17), ribbon, 0, h / 2 + 0.005, 0, false);
  add(g, box(s * 0.17, h * 1.02, s * 1.08), ribbon, 0, h / 2 + 0.005, 0, false);
  // 蝴蝶結：兩個圈 + 中間結 + 兩條尾
  const loop = G('bowLoop', () => new THREE.TorusGeometry(0.15, 0.05, 6, 14));
  for (const sd of [-1, 1]) {
    const l = add(g, loop, ribbon, sd * 0.13 * size, h + 0.12 * size, 0, false);
    l.scale.setScalar(size);
    l.rotation.set(0, 0, sd * 0.5);
    const tail = add(g, box(0.07 * size, 0.2 * size, 0.04 * size), ribbon, sd * 0.1 * size, h + 0.02 * size, 0.1 * size, false);
    tail.rotation.z = sd * 0.6;
  }
  add(g, box(0.12 * size, 0.12 * size, 0.12 * size), ribbon, 0, h + 0.08 * size, 0, false);
  mergeStatic(g);
  g.userData.height = h + 0.25 * size;
  g.userData.ribbon = ribbon;
  return g;
}

// ======================== 🦌 鹿（雪橇用）========================
function reindeer(lead = false) {
  const g = new THREE.Group();
  const fur = M(lead ? 0x8a5a36 : 0x7b4f2f, { roughness: 0.85 });
  const belly = M(0xd9b48a, { roughness: 0.9 });
  const dark = M(0x3e2a1c);
  const antler = M(0xd8c39a, { roughness: 0.8 });
  // 身（向 -z）
  add(g, rbox(0.62, 0.62, 1.35, 0.25), fur, 0, 1.05, 0);
  add(g, rbox(0.5, 0.2, 1.0, 0.3), belly, 0, 0.78, 0.02);
  add(g, rbox(0.42, 0.42, 0.42, 0.3), belly, 0, 1.13, 0.66); // 白屁股
  add(g, box(0.16, 0.18, 0.12), M(0xffffff), 0, 1.25, 0.74); // 尾
  // 頸 + 頭
  const neck = add(g, rbox(0.34, 0.7, 0.36, 0.25), fur, 0, 1.45, -0.6);
  neck.rotation.x = -0.45;
  const head = new THREE.Group();
  head.position.set(0, 1.82, -0.86);
  g.add(head);
  add(head, rbox(0.4, 0.38, 0.5, 0.3), fur, 0, 0, 0);
  add(head, rbox(0.3, 0.26, 0.3, 0.3), belly, 0, -0.05, -0.32); // 口鼻
  const nose = add(head, sphere(lead ? 0.1 : 0.07, 10, 8), lead ? GLOW(0xff1744, 3.2) : dark, 0, 0.0, -0.48, false);
  if (lead) {
    // 紅鼻光暈
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff3d3d, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(0.9, 0.9, 1);
    halo.position.copy(nose.position);
    head.add(halo);
  }
  for (const s of [-1, 1]) {
    add(head, box(0.07, 0.07, 0.03), dark, s * 0.13, 0.08, -0.26, false); // 眼
    const ear = add(head, box(0.2, 0.08, 0.1), fur, s * 0.27, 0.1, 0.08, false);
    ear.rotation.z = s * 0.4;
    // 鹿角：一支主枝 + 兩條分叉
    const a = new THREE.Group();
    a.position.set(s * 0.12, 0.18, 0.06);
    a.rotation.z = -s * 0.35;
    head.add(a);
    add(a, box(0.07, 0.55, 0.07), antler, 0, 0.27, 0, false);
    const b1 = add(a, box(0.06, 0.3, 0.06), antler, s * 0.12, 0.42, -0.04, false);
    b1.rotation.z = -s * 0.8;
    const b2 = add(a, box(0.06, 0.26, 0.06), antler, -s * 0.06, 0.5, -0.1, false);
    b2.rotation.set(-0.5, 0, s * 0.5);
    const b3 = add(a, box(0.06, 0.22, 0.06), antler, s * 0.1, 0.22, -0.08, false);
    b3.rotation.set(-0.4, 0, -s * 0.9);
  }
  // 頸帶 + 金鈴
  const collar = add(g, box(0.4, 0.1, 0.42), M(XMAS_RED), 0, 1.36, -0.46, false);
  collar.rotation.x = -0.45;
  for (const s of [-1, 0, 1]) add(g, sphere(0.06, 8, 6), goldMat(), s * 0.15, 1.27, -0.62, false);
  // 鞍帶（紅 + 金）
  add(g, box(0.66, 0.66, 0.16), M(XMAS_RED), 0, 1.06, -0.1, false);
  add(g, box(0.68, 0.06, 0.18), goldMat(), 0, 1.4, -0.1, false);
  // 腳（喺髖關節轉）
  const legs = [];
  for (const [lx, lz] of [[-0.2, -0.45], [0.2, -0.45], [-0.2, 0.45], [0.2, 0.45]]) {
    const p = new THREE.Group();
    p.position.set(lx, 0.9, lz);
    g.add(p);
    add(p, box(0.16, 0.5, 0.18), fur, 0, -0.25, 0, false);
    add(p, box(0.12, 0.36, 0.13), fur, 0, -0.64, 0.02, false);
    add(p, box(0.15, 0.1, 0.17), dark, 0, -0.85, 0, false); // 蹄
    legs.push(p);
  }
  g.userData.legs = legs;
  g.userData.head = head;
  return g;
}

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

// ======================== 🎅 Santa（坐喺雪橇）========================
function santa() {
  const g = new THREE.Group();
  const red = M(0xd2232a, { roughness: 0.75 });
  const fur = M(0xffffff, { roughness: 0.95 });
  const skin = M(0xf2c29b);
  const black = M(0x1a1a1a, { roughness: 0.5 });
  // 坐低：大肚
  add(g, rbox(0.95, 0.9, 0.8, 0.3), red, 0, 0.65, 0);
  add(g, box(0.97, 0.14, 0.82), black, 0, 0.5, 0, false); // 皮帶
  add(g, box(0.22, 0.18, 0.06), goldMat(), 0, 0.5, -0.42, false); // 金扣
  add(g, box(0.16, 0.9, 0.05), fur, 0, 0.66, -0.41, false); // 前面白毛邊
  // 大髀（坐）+ 靴
  for (const s of [-1, 1]) {
    add(g, rbox(0.34, 0.32, 0.6, 0.3), red, s * 0.22, 0.3, -0.42);
    add(g, rbox(0.3, 0.42, 0.3, 0.2), black, s * 0.22, 0.12, -0.8);
  }
  // 頭
  add(g, rbox(0.56, 0.5, 0.5, 0.3), skin, 0, 1.38, 0);
  add(g, rbox(0.62, 0.46, 0.3, 0.3), fur, 0, 1.2, -0.17); // 鬚
  add(g, box(0.4, 0.1, 0.08), fur, 0, 1.34, -0.28, false); // 鬍子
  add(g, sphere(0.08, 8, 6), M(0xf08a7a), 0, 1.42, -0.27, false); // 鼻
  for (const s of [-1, 1]) {
    add(g, box(0.08, 0.08, 0.03), black, s * 0.13, 1.5, -0.255, false);
    add(g, box(0.14, 0.05, 0.03), fur, s * 0.13, 1.58, -0.255, false); // 眉
  }
  // 帽：一級級變細 + 白毛邊 + 白波波（向後垂）
  add(g, rbox(0.64, 0.16, 0.58, 0.4), fur, 0, 1.64, 0);
  add(g, rbox(0.52, 0.3, 0.48, 0.25), red, 0, 1.84, 0.02);
  const tip = add(g, rbox(0.3, 0.3, 0.3, 0.25), red, 0, 2.02, 0.2);
  tip.rotation.x = 0.6;
  add(g, sphere(0.13, 10, 8), fur, 0, 1.98, 0.42);
  // 左手（向前拉韁繩）
  {
    const arm = add(g, rbox(0.24, 0.24, 0.6, 0.3), red, -0.55, 0.9, -0.25);
    arm.rotation.x = 0.3;
    add(g, box(0.26, 0.1, 0.1), fur, -0.55, 0.82, -0.52, false);
    add(g, rbox(0.2, 0.2, 0.2, 0.3), black, -0.5, 0.78, -0.62);
  }
  // 右手：會郁（拋禮物、揮手）→ 膊頭做轉軸；手掌位 userData.hand
  const sh = new THREE.Group();
  sh.position.set(0.55, 1.12, -0.05);
  g.add(sh);
  const up = add(sh, rbox(0.24, 0.62, 0.24, 0.3), red, 0, -0.28, 0);
  up.rotation.x = 0;
  add(sh, box(0.28, 0.1, 0.28), fur, 0, -0.56, 0, false);
  add(sh, rbox(0.22, 0.22, 0.22, 0.3), black, 0, -0.7, 0);
  const hand = new THREE.Object3D();
  hand.position.set(0, -0.72, 0);
  sh.add(hand);
  sh.rotation.x = 0.9; // 平時：手搭喺前面（正數 = 向前）
  g.userData.arm = sh;
  g.userData.hand = hand;
  g.userData.arms = true;
  return g;
}

// ======================== 🛷 雪橇 ========================
export function buildSleigh() {
  const root = new THREE.Group();
  const sleigh = new THREE.Group();
  root.add(sleigh);
  const red = M(0xc8102e, { roughness: 0.45, metalness: 0.1 });
  const gold = goldMat();
  const wood = M(0x5d3a1f);
  // 車身（向 -z）：底 + 兩邊 + 高椅背 + 前面捲起
  add(sleigh, rbox(1.9, 0.5, 2.6, 0.15), red, 0, 0.75, 0.2);
  for (const s of [-1, 1]) {
    add(sleigh, rbox(0.18, 0.75, 2.4, 0.3), red, s * 0.92, 1.25, 0.25);
    add(sleigh, box(0.08, 0.08, 2.4), gold, s * 1.02, 1.6, 0.25, false); // 金邊
    add(sleigh, box(0.08, 0.08, 2.5), gold, s * 0.96, 0.52, 0.2, false);
    // 金色捲花（一粒粒）
    for (let k = 0; k < 4; k++) add(sleigh, box(0.05, 0.16, 0.16), gold, s * 1.02, 1.12, -0.6 + k * 0.55, false).rotation.x = PI / 4;
  }
  add(sleigh, rbox(1.95, 1.25, 0.3, 0.25), red, 0, 1.45, 1.35); // 椅背
  add(sleigh, box(2.0, 0.1, 0.35), gold, 0, 2.1, 1.35, false);
  const front = add(sleigh, rbox(1.85, 0.5, 0.55, 0.3), red, 0, 1.15, -1.15);
  front.rotation.x = -0.6;
  const curl = add(sleigh, rbox(1.85, 0.35, 0.4, 0.4), red, 0, 1.5, -1.38);
  curl.rotation.x = -1.3;
  add(sleigh, box(1.9, 0.07, 0.07), gold, 0, 1.68, -1.5, false);
  add(sleigh, rbox(1.5, 0.25, 1.3, 0.3), M(0x1b5e20, { roughness: 0.9 }), 0, 1.05, 0.55); // 綠色坐墊
  // 金色雪橇腳（runner）+ 前面捲起
  for (const s of [-1, 1]) {
    add(sleigh, box(0.1, 0.08, 3.0), gold, s * 0.75, 0.04, 0.1, false);
    const c = add(sleigh, G('runnerCurl', () => new THREE.TorusGeometry(0.35, 0.05, 6, 12, PI * 1.2)), gold, s * 0.75, 0.38, -1.4, false);
    c.rotation.set(0, PI / 2, PI * 0.7);
    for (const z of [-0.7, 0.4, 1.3]) add(sleigh, box(0.08, 0.5, 0.08), gold, s * 0.75, 0.3, z, false);
  }
  // Santa
  const s = santa();
  s.scale.setScalar(1.3);
  s.position.set(-0.3, 0.85, 0.5);
  sleigh.add(s);
  // 禮物袋（後面）+ 走出嚟嘅禮物
  const sack = add(sleigh, rbox(0.9, 1.0, 0.85, 0.4), M(0x8d1a1a, { roughness: 0.95 }), 0.45, 1.45, 0.85);
  sack.rotation.y = 0.2;
  add(sleigh, box(0.5, 0.1, 0.5), M(0xffd54f), 0.45, 1.97, 0.85, false);
  [[0.25, 2.15, 0.75, 0], [0.62, 2.1, 0.95, 2], [0.4, 2.35, 0.95, 3]].forEach(([x, y, z, i]) => {
    const p = buildPresent(i, 0.45);
    p.position.set(x, y - 0.1, z);
    p.rotation.y = i;
    sleigh.add(p);
  });
  // 兩邊金鈴
  for (const sd of [-1, 1]) add(sleigh, sphere(0.1, 8, 6), gold, sd * 1.05, 1.0, -0.9, false);

  // 鹿：兩對 + 最前面一隻紅鼻帶頭鹿
  const deer = [];
  const spots = [[-0.6, -3.3], [0.6, -3.3], [-0.6, -5.4], [0.6, -5.4], [0, -7.5]];
  spots.forEach(([x, z], i) => {
    const d = reindeer(i === 4);
    d.position.set(x, 0.15, z);
    d.userData.phase = i * 0.9;
    root.add(d);
    deer.push(d);
  });
  // 韁繩（紅色 + 金鈴），由每隻鹿連返去雪橇前面
  const strap = M(0x9b1b1b, { roughness: 0.6 });
  const link = (a, b) => {
    const len = a.distanceTo(b);
    const m = add(root, box(0.06, 0.06, len), strap, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, false);
    m.lookAt(b);
    return m;
  };
  const hook = new THREE.Vector3(0, 1.25, -1.5);
  for (const d of deer) link(new THREE.Vector3(d.position.x, 1.35, d.position.z + 0.2), hook);
  // 中間一條長棍（兩對鹿中間）
  add(root, box(0.08, 0.08, 6.2), wood, 0, 1.0, -4.4, false);
  // 金色小鈴喺韁繩上
  for (let k = 0; k < 6; k++) add(root, sphere(0.07, 8, 6), gold, (k % 2 ? 0.3 : -0.3), 1.25, -2.0 - k * 0.9, false);

  // ⚡ Issue #38：每隻腳／個頭／Santa 隻手入面嘅細件都係跟住個轉軸一齊郁 → 轉軸入面都焊埋（樣一樣，少好多 draw call）
  for (const d of deer) {
    for (const l of d.userData.legs) mergeStatic(l);
    mergeStatic(d.userData.head);
  }
  mergeStatic(s.userData.arm);
  for (const d of deer) mergeStatic(d, new Set([...d.userData.legs, d.userData.head]));
  mergeStatic(s, new Set([s.userData.arm]));
  mergeStatic(sleigh, new Set([s]));
  mergeStatic(root, new Set([sleigh, ...deer]));
  root.userData.deer = deer;
  root.userData.sleigh = sleigh;
  root.userData.santa = s;
  root.userData.length = 9.5;
  root.userData.animate = (time) => {
    for (const d of deer) {
      const t = time * 9 + d.userData.phase;
      const [fl, fr, bl, br] = d.userData.legs;
      // 飛馳（gallop）：前腳一齊、後腳一齊
      fl.rotation.x = Math.sin(t) * 0.9;
      fr.rotation.x = Math.sin(t + 0.4) * 0.9;
      bl.rotation.x = Math.sin(t + PI) * 0.8;
      br.rotation.x = Math.sin(t + PI + 0.4) * 0.8;
      d.position.y = 0.15 + Math.abs(Math.sin(t)) * 0.18;
      d.rotation.x = Math.sin(t) * 0.08;
      d.userData.head.rotation.x = Math.sin(t + 1) * 0.12;
    }
    sleigh.position.y = Math.sin(time * 2.2) * 0.12;
    sleigh.rotation.z = Math.sin(time * 1.3) * 0.04;
    s.rotation.y = Math.sin(time * 0.8) * 0.15; // Santa 左望右望
  };
  // 🛷 停喺地上休息（Santa 坐喺雪橇度）：鹿企定、間中低頭食草／擰頭；Santa 間中揮手
  root.userData.rest = (time) => {
    deer.forEach((d, i) => {
      const t = time + d.userData.phase * 3;
      for (const l of d.userData.legs) l.rotation.x = 0;
      d.position.y = 0;
      d.rotation.x = 0;
      const graze = Math.max(0, Math.sin(t * 0.35 + i)) ** 6; // 間中低頭
      d.userData.head.rotation.x = 0.1 + graze * 0.9 + Math.sin(t * 1.3) * 0.04;
      d.userData.head.rotation.y = Math.sin(t * 0.5 + i) * 0.25 * (1 - graze);
    });
    sleigh.position.y = 0;
    sleigh.rotation.z = 0;
    s.rotation.y = Math.sin(time * 0.5) * 0.3;
    const wave = Math.max(0, Math.sin(time * 0.6)) ** 3;
    s.userData.arm.rotation.x = 0.9 + wave * 1.9;
    s.userData.arm.rotation.z = wave * (0.35 + Math.sin(time * 9) * 0.25);
  };
  // 🎁 拋禮物：k = 0 → 1（舉手向後 → 向前向上拋）
  root.userData.throwPose = (k) => {
    const L = THREE.MathUtils.lerp;
    s.userData.arm.rotation.x = k < 0.35 ? L(0.9, -0.8, k / 0.35) : k < 0.6 ? L(-0.8, 2.6, (k - 0.35) / 0.25) : L(2.6, 0.9, (k - 0.6) / 0.4);
    s.userData.arm.rotation.z = k < 0.6 ? 0.3 * Math.sin((k / 0.6) * Math.PI) : 0;
  };
  return root;
}

// ======================== 🚂 Holly 火車 ========================
function wreath(parent, x, y, z, r = 0.45, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);
  const greens = [M(0x1e6b35, { roughness: 0.9 }), M(0x2e8b47, { roughness: 0.9 })];
  const n = 14;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * PI * 2;
    const b = add(g, box(r * 0.42, r * 0.42, r * 0.25), greens[k % 2], Math.cos(a) * r, Math.sin(a) * r, 0, false);
    b.rotation.z = a + (k % 2) * 0.4;
    if (k % 3 === 0) add(g, sphere(r * 0.09, 6, 5), GLOW(0xff1744, 0.8), Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05, -r * 0.16, false);
  }
  // 紅蝴蝶結（底）
  const bow = M(0xe53935, { roughness: 0.4 });
  for (const s of [-1, 1]) {
    const l = add(g, box(r * 0.45, r * 0.3, r * 0.12), bow, s * r * 0.24, -r * 0.9, -r * 0.14, false);
    l.rotation.z = s * 0.35;
    const t = add(g, box(r * 0.12, r * 0.45, r * 0.08), bow, s * r * 0.14, -r * 1.2, -r * 0.14, false);
    t.rotation.z = s * 0.3;
  }
  add(g, box(r * 0.18, r * 0.18, r * 0.16), bow, 0, -r * 0.9, -r * 0.16, false);
  return g;
}
export { wreath };

function holly(parent, x, y, z, s = 1) {
  const leaf = M(0x1e7a3a, { roughness: 0.6 });
  for (const [a, dx] of [[0.5, -0.1], [-0.5, 0.1]]) {
    const l = add(parent, box(0.28 * s, 0.05 * s, 0.12 * s), leaf, x + dx * s, y, z, false);
    l.rotation.y = a;
  }
  for (let k = 0; k < 3; k++) add(parent, sphere(0.05 * s, 6, 5), GLOW(0xff1744, 0.7), x + (k - 1) * 0.05 * s, y + 0.05 * s, z + (k % 2) * 0.04 * s, false);
}

function wheelSet(parent, x, z, r, wheels) {
  const w = M(0xb71c1c, { roughness: 0.5, metalness: 0.2 });
  const hub = goldMat();
  for (const s of [-1, 1]) {
    const wh = new THREE.Group();
    wh.position.set(s * x, r, z);
    parent.add(wh);
    const d = add(wh, cyl(r, r, 0.18, 14), w, 0, 0, 0);
    d.rotation.z = PI / 2;
    const h = add(wh, cyl(r * 0.35, r * 0.35, 0.22, 8), hub, 0, 0, 0, false);
    h.rotation.z = PI / 2;
    for (let k = 0; k < 3; k++) {
      const sp = add(wh, box(0.2, r * 1.8, 0.07), hub, 0, 0, 0, false);
      sp.rotation.x = (k * PI) / 3;
    }
    mergeStatic(wh); // ⚡ lag v6（Issue #39）：一個轆 5 件 → 2 件（成個轆一齊轉，樣一樣）
    wheels.push(wh);
  }
}

function carriage(parent, z0, color, wheels, lights) {
  const L = 5.0;
  const g = new THREE.Group();
  g.position.z = z0;
  parent.add(g);
  const body = M(color, { roughness: 0.45, metalness: 0.1 });
  const trim = goldMat();
  const cream = M(0xfff3d6, { roughness: 0.7 });
  add(g, box(2.3, 0.3, L), M(0x222222), 0, 0.72, L / 2); // 底盤
  add(g, rbox(2.2, 1.9, L - 0.2, 0.06), body, 0, 1.85, L / 2);
  add(g, box(2.26, 0.12, L - 0.1), trim, 0, 0.95, L / 2, false);
  add(g, box(2.26, 0.12, L - 0.1), trim, 0, 2.62, L / 2, false);
  // 窗：暖黃色發光（夜晚好靚）
  const win = GLOW(0xffd27a, 0.9);
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) {
      add(g, box(0.06, 0.75, 0.95), win, s * 1.11, 1.95, 0.85 + k * 1.6, false);
      add(g, box(0.07, 0.1, 1.05), cream, s * 1.12, 2.38, 0.85 + k * 1.6, false);
      add(g, box(0.07, 0.1, 1.05), cream, s * 1.12, 1.53, 0.85 + k * 1.6, false);
    }
  // 屋頂（弧形）+ 雪
  add(g, rbox(2.5, 0.35, L + 0.1, 0.4), M(0x7a1515), 0, 2.95, L / 2);
  add(g, rbox(2.3, 0.18, L - 0.2, 0.5), SNOW(), 0, 3.18, L / 2, false);
  // 屋簷一條綠色花環 + 彩色燈
  for (const s of [-1, 1]) {
    add(g, box(0.14, 0.16, L), M(0x1e6b35, { roughness: 0.9 }), s * 1.2, 2.72, L / 2, false);
    for (let k = 0; k < 9; k++) lights.push([g, s * 1.25, 2.66, 0.3 + k * ((L - 0.6) / 8)]);
  }
  // 拐杖糖角柱（四個角，紅白間條）+ 紅白波浪簷
  const cr = M(0xe53935, { roughness: 0.45 });
  const cw = M(0xfafafa, { roughness: 0.45 });
  for (const sx of [-1, 1])
    for (const zz of [0.12, L - 0.12]) for (let k = 0; k < 8; k++) add(g, box(0.14, 0.22, 0.14), k % 2 ? cw : cr, sx * 1.1, 1.0 + k * 0.22 + 0.11, zz, false);
  for (const sx of [-1, 1]) for (let k = 0; k < Math.floor(L / 0.32); k++) add(g, rbox(0.05, 0.22, 0.3, 0.45), k % 2 ? cw : cr, sx * 1.27, 2.78, 0.16 + k * 0.32, false);
  // 兩頭：花環
  wreath(g, 0, 1.95, L + 0.02, 0.38, PI);
  // 轆
  wheelSet(g, 0.95, 1.0, 0.42, wheels);
  wheelSet(g, 0.95, L - 1.0, 0.42, wheels);
  // 連接器
  add(g, box(0.3, 0.2, 0.6), M(0x333333), 0, 0.75, L + 0.25, false);
  return L;
}

export function buildHollyTrain(plateText = 'HOLLY EXPRESS') {
  const root = new THREE.Group();
  const wheels = [];
  const lights = [];
  const red = M(0xc62828, { roughness: 0.4, metalness: 0.15 });
  const green = M(0x14532d, { roughness: 0.45, metalness: 0.1 });
  const black = M(0x1d1d1f, { roughness: 0.5, metalness: 0.3 });
  const gold = goldMat();
  // ---- 車頭（z 0 → 6）----
  const E = new THREE.Group();
  root.add(E);
  add(E, box(2.3, 0.35, 6), black, 0, 0.78, 3.0); // 底盤
  // 鍋爐（八角形圓筒，向 -z）
  const boiler = add(E, cyl(0.95, 0.95, 3.6, 8), red, 0, 1.95, 2.1);
  boiler.rotation.x = PI / 2;
  boiler.rotation.y = PI / 8;
  for (const z of [0.5, 1.5, 2.6, 3.7]) {
    const b = add(E, cyl(1.0, 1.0, 0.14, 8), gold, 0, 1.95, z, false);
    b.rotation.x = PI / 2;
    b.rotation.y = PI / 8;
  }
  // 鍋爐前面（黑面 + 花環 + 頭燈）
  const face = add(E, cyl(0.9, 0.9, 0.2, 8), black, 0, 1.95, 0.25);
  face.rotation.x = PI / 2;
  face.rotation.y = PI / 8;
  wreath(E, 0, 1.95, 0.1, 0.55, 0);
  const lamp = add(E, rbox(0.5, 0.45, 0.45, 0.2), gold, 0, 3.05, 0.55);
  add(E, box(0.34, 0.3, 0.05), GLOW(0xfff3b0, 3.0), 0, 3.05, 0.32, false);
  const lampHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe38a, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  lampHalo.scale.set(1.6, 1.6, 1);
  lampHalo.position.set(0, 3.05, 0.2);
  E.add(lampHalo);
  // 煙囪（喇叭形）
  add(E, cyl(0.32, 0.26, 1.0, 10), black, 0, 3.2, 1.0);
  add(E, cyl(0.5, 0.32, 0.45, 10), black, 0, 3.85, 1.0);
  add(E, cyl(0.52, 0.52, 0.1, 10), gold, 0, 4.1, 1.0, false);
  // 金色蒸氣圓頂 + 鈴
  add(E, sphere(0.38, 12, 8), gold, 0, 2.95, 2.3);
  add(E, cyl(0.2, 0.28, 0.35, 10), gold, 0, 3.0, 3.2);
  // 排障器（金色楔形）
  const cc = add(E, box(2.0, 0.6, 0.8), red, 0, 0.62, -0.2);
  cc.rotation.x = 0.55;
  for (let k = -3; k <= 3; k++) add(E, box(0.08, 0.62, 0.1), gold, k * 0.27, 0.64, -0.25, false).rotation.x = 0.55;
  // 鍋爐前面金星（發光）
  {
    const st = new THREE.Shape();
    for (let i = 0; i <= 10; i++) {
      const a = PI / 2 + (i * PI) / 5;
      const r = i % 2 ? 0.2 : 0.46;
      if (i === 0) st.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else st.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const sg = new THREE.ExtrudeGeometry(st, { depth: 0.08, bevelEnabled: false });
    const star = add(E, sg, GLOW(0xffd54f, 1.4), 0, 2.85, 0.05, false);
    star.rotation.y = PI;
  }
  // 司機室角柱：拐杖糖間條
  for (const sx of [-1, 1]) for (const zz of [3.95, 6.05]) for (let k = 0; k < 9; k++) add(E, box(0.14, 0.22, 0.14), k % 2 ? M(0xfafafa) : M(0xe53935), sx * 1.16, 1.1 + k * 0.22 + 0.11, zz, false);
  // 司機室（綠 + 金邊 + 紅頂鋪雪）
  add(E, rbox(2.3, 2.2, 2.1, 0.06), green, 0, 2.05, 5.0);
  add(E, box(2.36, 0.12, 2.16), gold, 0, 1.0, 5.0, false);
  add(E, box(2.36, 0.12, 2.16), gold, 0, 3.05, 5.0, false);
  for (const s of [-1, 1]) add(E, box(0.06, 0.8, 1.0), GLOW(0xffd27a, 0.9), s * 1.16, 2.35, 4.9, false);
  add(E, box(1.4, 0.8, 0.06), GLOW(0xffd27a, 0.9), 0, 2.35, 3.94, false);
  add(E, rbox(2.7, 0.3, 2.5, 0.4), red, 0, 3.3, 5.0);
  add(E, rbox(2.5, 0.18, 2.3, 0.5), SNOW(), 0, 3.5, 5.0, false);
  // 冬青裝飾（鍋爐兩邊）
  for (const s of [-1, 1]) {
    holly(E, s * 0.98, 2.6, 1.0, 1.4);
    holly(E, s * 0.98, 2.6, 3.0, 1.4);
    add(E, box(0.08, 0.14, 3.2), M(0x1e6b35, { roughness: 0.9 }), s * 0.96, 2.4, 2.1, false); // 綠花環條
  }
  // 名牌「HOLLY EXPRESS」（金底紅字）
  const plate = makePlate(plateText);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), plate);
    p.position.set(s * 1.17, 1.38, 5.0);
    p.rotation.y = s * PI / 2;
    E.add(p);
  }
  // 大轆
  wheelSet(E, 1.0, 1.2, 0.55, wheels);
  wheelSet(E, 1.0, 2.6, 0.55, wheels);
  wheelSet(E, 1.0, 4.9, 0.45, wheels);
  // 連桿（金，跟住大轆轉：animate 入面郁）
  const rods = [-1, 1].map((s) => {
    const r = new THREE.Group();
    E.add(r);
    add(r, box(0.07, 0.11, 1.55), gold, s * 1.13, 0, 1.9, false);
    add(r, sphere(0.08, 6, 5), gold, s * 1.13, 0, 1.2, false);
    add(r, sphere(0.08, 6, 5), gold, s * 1.13, 0, 2.6, false);
    return r;
  });
  for (const s of [-1, 1]) add(E, cyl(0.22, 0.22, 0.8, 10), black, s * 0.85, 0.75, 0.55, false).rotation.x = PI / 2; // 汽缸
  add(E, box(0.3, 0.2, 0.6), M(0x333333), 0, 0.75, 6.25, false);
  // ---- 兩卡車廂 ----
  // ---- 煤水車（綠 + 金邊，裝滿煤 + 禮物）----
  let z = 6.55;
  {
    const T = new THREE.Group();
    T.position.z = z;
    root.add(T);
    add(T, box(2.3, 0.3, 3.0), black, 0, 0.72, 1.5);
    add(T, rbox(2.2, 1.3, 2.9, 0.06), green, 0, 1.55, 1.5);
    add(T, box(2.26, 0.12, 2.96), gold, 0, 2.2, 1.5, false);
    add(T, box(2.26, 0.1, 2.96), gold, 0, 0.95, 1.5, false);
    for (let i = 0; i < 9; i++) add(T, new THREE.DodecahedronGeometry(0.32, 0), M(0x222222, { flatShading: true, roughness: 0.9 }), -0.7 + (i % 3) * 0.7, 2.25, 0.6 + Math.floor(i / 3) * 0.8);
    add(T, rbox(1.9, 0.18, 2.5, 0.5), SNOW(), 0, 2.48, 1.5, false);
    [[0.5, 2.55, 0.8, 1, 0.55], [-0.45, 2.6, 2.1, 4, 0.6], [0.35, 2.6, 2.3, 6, 0.45]].forEach(([x, y, zz, i, sc]) => {
      const p = buildPresent(i, sc);
      p.position.set(x, y, zz);
      p.rotation.y = i;
      T.add(p);
    });
    for (const sx of [-1, 1]) holly(T, sx * 1.12, 1.6, 1.5, 1.6);
    wheelSet(T, 0.95, 0.75, 0.42, wheels);
    wheelSet(T, 0.95, 2.25, 0.42, wheels);
    add(T, box(0.3, 0.2, 0.5), M(0x333333), 0, 0.75, 3.2, false);
    z += 3.45;
  }
  // ---- 三卡車廂（綠、紅、綠）----
  z += carriage(root, z, 0x1b6e3a, wheels, lights) + 0.5;
  z += carriage(root, z, 0xb71c1c, wheels, lights) + 0.5;
  z += carriage(root, z, 0x14532d, wheels, lights);
  // 屋簷彩燈（instanced：4 隻顏色輪住；每卡車自己一套，咁每卡車可以自己轉彎）
  const cols = [0xff1744, 0xffd600, 0x00e676, 0x2979ff];
  const bulbGeo = sphere(0.07, 6, 4);
  const bulbMats = cols.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 }));
  const byCar = new Map();
  lights.forEach((l, i) => {
    if (!byCar.has(l[0])) byCar.set(l[0], cols.map(() => []));
    byCar.get(l[0])[i % 4].push(l);
  });
  const mx = new THREE.Matrix4();
  for (const [g, per] of byCar)
    per.forEach((list, ci) => {
      const im = new THREE.InstancedMesh(bulbGeo, bulbMats[ci], list.length);
      list.forEach(([, x, y, zz], k) => im.setMatrixAt(k, mx.makeTranslation(x, y, zz)));
      g.add(im);
    });
  // 每卡車（車頭、煤水車、車廂）各自焊埋 → userData.cars：小遊戲用嚟逐卡跟住彎路擺
  const cars = root.children.filter((c) => c.isGroup);
  const skip = new Set([...wheels, ...rods]);
  for (const c of cars) mergeStatic(c, skip);
  root.userData.cars = cars.map((c, i) => ({ g: c, front: c.position.z, len: i === 0 ? 6.3 : c === cars[1] ? 3.2 : 5.0 }));
  root.userData.length = z;
  root.userData.chimney = new THREE.Vector3(0, 4.2, 1.0);
  root.userData.wheels = wheels;
  root.userData.animate = (time, speed = 0) => {
    for (const w of wheels) w.rotation.x -= speed * 0.016 / 0.5;
    const ang = wheels[0].rotation.x;
    rods.forEach((r) => r.position.set(0, 0.55 + Math.cos(ang) * 0.24, Math.sin(ang) * 0.24));
    bulbMats.forEach((m, i) => (m.emissiveIntensity = 1.4 + Math.max(0, Math.sin(time * 2.2 + i * 1.6)) * 1.6));
  };
  return root;
}

function makePlate(text) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffc107';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#8a5a00';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = '#b71c1c';
  ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.3, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.15 });
}

// ======================== ⛄ 雪人 ========================
export function snowman(parent, x, z, s = 1, rotY = 0, hatColor = 0x1a1a1a) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  g.scale.setScalar(s);
  parent.add(g);
  const snow = M(0xf6faff, { roughness: 0.95 });
  const coal = M(0x222222);
  add(g, rbox(1.4, 1.2, 1.4, 0.45), snow, 0, 0.6, 0);
  add(g, rbox(1.05, 0.95, 1.05, 0.45), snow, 0, 1.6, 0);
  add(g, rbox(0.8, 0.75, 0.8, 0.45), snow, 0, 2.42, 0);
  for (const sd of [-1, 1]) add(g, box(0.1, 0.1, 0.06), coal, sd * 0.17, 2.52, -0.4, false);
  const nose = add(g, cyl(0.0, 0.08, 0.45, 6), M(0xff7a1a), 0, 2.42, -0.6, false);
  nose.rotation.x = -PI / 2;
  for (let k = -2; k <= 2; k++) add(g, box(0.07, 0.07, 0.05), coal, k * 0.09, 2.27 - Math.abs(k) * -0.02 + (Math.abs(k) === 2 ? 0.04 : 0), -0.4, false);
  for (let k = 0; k < 3; k++) add(g, box(0.1, 0.1, 0.06), coal, 0, 1.35 + k * 0.25, -0.53, false);
  // 頸巾
  add(g, rbox(0.9, 0.18, 0.9, 0.4), M(XMAS_RED), 0, 2.07, 0);
  add(g, box(0.2, 0.55, 0.1), M(XMAS_RED), 0.25, 1.85, -0.46, false);
  // 帽
  add(g, cyl(0.45, 0.45, 0.06, 12), M(hatColor), 0, 2.8, 0);
  add(g, cyl(0.3, 0.3, 0.5, 12), M(hatColor), 0, 3.05, 0);
  add(g, cyl(0.31, 0.31, 0.1, 12), M(XMAS_RED), 0, 2.88, 0, false);
  // 樹枝手
  const twig = M(0x5d3a1f);
  for (const sd of [-1, 1]) {
    const a = add(g, box(0.07, 0.07, 1.0), twig, sd * 0.85, 1.75, 0, false);
    a.rotation.set(0, PI / 2, sd * 0.5);
  }
  return g;
}

// ======================== 🚧 小遊戲障礙物 ========================
export function buildTrainObstacle(kind = 'snowman') {
  const g = new THREE.Group();
  const snow = M(0xf6faff, { roughness: 0.95 });
  if (kind === 'snowman') {
    snowman(g, 0, 0, 0.9, PI, 0x1a1a1a);
  } else if (kind === 'log') {
    const bark = M(0x5d3a1f, { roughness: 0.95 });
    const ring = M(0xc9a26b);
    const l = add(g, cyl(0.45, 0.45, 1.9, 9), bark, 0, 0.45, 0);
    l.rotation.z = PI / 2;
    for (const s of [-1, 1]) {
      const r = add(g, cyl(0.38, 0.38, 0.04, 9), ring, s * 0.96, 0.45, 0, false);
      r.rotation.z = PI / 2;
    }
    add(g, rbox(1.6, 0.16, 0.5, 0.5), snow, 0, 0.9, 0, false);
    add(g, box(0.12, 0.5, 0.12), bark, 0.4, 1.05, 0.1, false).rotation.z = 0.5;
    add(g, box(0.3, 0.06, 0.2), M(0x2e7d32), 0.55, 1.28, 0.1, false);
  } else if (kind === 'ice') {
    const ice = M(0xbfe6ff, { roughness: 0.08, metalness: 0.1, emissive: 0x29b6f6, emissiveIntensity: 0.45, transparent: true, opacity: 0.88 });
    add(g, rbox(1.6, 1.4, 1.2, 0.1), ice, 0, 0.7, 0);
    add(g, rbox(0.8, 0.8, 0.8, 0.1), ice, 0.3, 1.75, 0.1).rotation.y = 0.5;
    add(g, rbox(1.5, 0.15, 1.1, 0.5), snow, 0, 1.43, 0, false);
    for (let k = 0; k < 4; k++) {
      const ic = add(g, cyl(0, 0.08, 0.4, 5), ice, -0.6 + k * 0.4, 0.2, -0.62, false);
      ic.rotation.x = PI;
    }
  } else if (kind === 'gifts') {
    [[0, 0, 0, 1.15, 0], [0.05, 0.92, 0.05, 0.85, 3], [-0.05, 1.6, 0, 0.6, 5]].forEach(([x, y, z, s, i]) => {
      const p = buildPresent(i, s * 1.6);
      p.position.set(x, y, z);
      p.rotation.y = i * 0.4;
      g.add(p);
    });
  } else {
    // rock
    const stone = M(0x6b7787, { roughness: 0.95, flatShading: true });
    const r1 = add(g, new THREE.DodecahedronGeometry(0.85, 0), stone, 0, 0.6, 0);
    r1.scale.set(1.0, 0.8, 0.9);
    add(g, new THREE.DodecahedronGeometry(0.5, 0), stone, 0.6, 0.35, 0.2);
    const cap = add(g, new THREE.DodecahedronGeometry(0.7, 0), snow, 0, 1.0, 0, false);
    cap.scale.set(1.05, 0.35, 0.95);
  }
  mergeStatic(g);
  g.userData.kind = kind;
  return g;
}

// ======================== 🌲 小遊戲雪林（循環）========================
function pine(parent, x, z, s, rand) {
  const dark = M(0x1d5a3a, { flatShading: true, roughness: 0.9 });
  const mid = M(0x26704a, { flatShading: true, roughness: 0.9 });
  const snow = M(0xf4f9ff, { roughness: 0.9 });
  add(parent, box(0.5 * s, 1.4 * s, 0.5 * s), M(0x4a3426), x, 0.7 * s, z, false);
  const tiers = 4;
  for (let k = 0; k < tiers; k++) {
    const w = (2.8 - k * 0.6) * s;
    const y = (1.4 + k * 1.05) * s;
    add(parent, box(w, 0.95 * s, w), k % 2 ? mid : dark, x, y + 0.45 * s, z, false).rotation.y = (k % 2) * PI / 4 + rand() * 0.2;
    add(parent, box(w * 0.86, 0.22 * s, w * 0.86), snow, x, y + 0.98 * s, z, false).rotation.y = (k % 2) * PI / 4;
  }
  add(parent, box(0.5 * s, 0.6 * s, 0.5 * s), snow, x, (1.4 + tiers * 1.05 + 0.2) * s, z, false);
}

export function buildTrainScenery() {
  const group = new THREE.Group();
  const CH = 40; // 每段幾長
  const N = 9;
  const chunks = [];
  const snowGround = M(0xeef5fc, { roughness: 0.95 });
  const ballast = M(0x8b8b92, { roughness: 1 });
  const sleeperM = M(0x5a3b22, { roughness: 0.9 });
  const rail = M(0xb0bec5, { metalness: 0.7, roughness: 0.3 });
  const shade = M(0xd6e4f3, { roughness: 0.95 });
  for (let c = 0; c < N; c++) {
    const g = new THREE.Group();
    const rand = seeded(100 + c * 17);
    add(g, box(160, 0.2, CH), snowGround, 0, -0.1, -CH / 2, false);
    // 三條路軌
    add(g, box(8.4, 0.12, CH), ballast, 0, 0.06, -CH / 2, false);
    const sleepers = new THREE.InstancedMesh(box(1.7, 0.12, 0.3), sleeperM, 3 * Math.floor(CH / 1.0));
    let k = 0;
    const mx = new THREE.Matrix4();
    for (const lx of [-2.4, 0, 2.4])
      for (let z = 0.5; z < CH; z += 1.0) {
        mx.makeTranslation(lx, 0.16, -z);
        sleepers.setMatrixAt(k++, mx);
      }
    g.add(sleepers);
    for (const lx of [-2.4, 0, 2.4]) for (const s of [-0.6, 0.6]) add(g, box(0.1, 0.14, CH), rail, lx + s, 0.28, -CH / 2, false);
    // 兩邊雪堤（高低起伏）+ 松樹 + 遠山
    for (const side of [-1, 1]) {
      for (let z = 2; z < CH; z += 6 + rand() * 4) {
        const b = add(g, rbox(1.8 + rand() * 1.6, 0.6 + rand() * 0.9, 2.4 + rand() * 2, 0.45), rand() < 0.5 ? snowGround : shade, side * (6.4 + rand() * 3), 0.2, -z, false);
        b.rotation.y = rand();
      }
      for (let i = 0; i < 9; i++) pine(g, side * (8 + rand() * 26), -rand() * CH, 0.9 + rand() * 0.9, rand);
      if (rand() < 0.6) {
        const hill = add(g, rbox(26 + rand() * 20, 6 + rand() * 8, 16, 0.3), snowGround, side * (48 + rand() * 12), 2, -CH / 2, false);
        hill.rotation.y = rand() * 0.4;
      }
      // 路邊燈柱（每段一支，暖黃燈）
      if (c % 2 === 0) {
        const lx = side * 4.6;
        add(g, box(0.16, 2.6, 0.16), M(0x2b2b2b), lx, 1.3, -CH / 2, false);
        add(g, rbox(0.42, 0.5, 0.42, 0.2), GLOW(0xffd27a, 1.6), lx, 2.75, -CH / 2, false);
      }
    }
    mergeStatic(g);
    g.position.z = -c * CH;
    group.add(g);
    chunks.push(g);
  }
  // 遠處雪山（跟住鏡頭，唔使循環）
  const far = new THREE.Group();
  const mtn = M(0xdbe7f5, { roughness: 1, flatShading: true });
  const mtnDark = M(0x9fb3cc, { roughness: 1, flatShading: true });
  const rand = seeded(9);
  for (let i = 0; i < 14; i++) {
    const s = 30 + rand() * 40;
    const m = add(far, new THREE.ConeGeometry(s, s * (0.8 + rand() * 0.5), 5), i % 3 ? mtn : mtnDark, (i - 7) * 32 + rand() * 10, s * 0.3, -260 - rand() * 60, false);
    m.rotation.y = rand();
  }
  mergeStatic(far);
  group.add(far);
  const update = (z) => {
    // z = 火車而家喺邊（負數越嚟越細）；過咗身後嘅段搬去最前面
    for (const g of chunks) {
      if (g.position.z - CH > z + 30) g.position.z -= N * CH;
    }
    far.position.z = z;
  };
  return { group, update, laneX: [-2.4, 0, 2.4] };
}
