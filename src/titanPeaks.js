// ⛰️ TITAN PEAKS（Issue #37，小朋友 2026-12）：跑步機／學生桌 Lv20
// 「colossal mountain of titans」—— 比 Lv19 Shadow Realm 再勁：
//  - 地上：兩級花崗岩八角台（金色礦脈會發光）+ 會轉嘅琥珀色符文圈 + 一圈金頂石碑
//  - 後面：一座方塊雪山（三排山峰，頂部積雪）+ 山入面刻住一個巨型泰坦石頭人頭
//    （金色皇冠、琥珀色眼會發光、方塊鬍鬚、兩邊石膊頭有雪）
//  - 螢幕／黑板：石門框（兩條石柱 + 金箍 + 橫樑上一排發光符文 + 中間琥珀寶石）
//  - 兩隻泰坦石拳由地上石堆伸出嚟揸住石門（金護腕 + 符文），每 ~7 秒「捏實」一下：
//    符文、眼同埋寶石一齊閃，地上一圈琥珀震波散開
//  - 四個浮空石島（有松樹／金礦／雪）上上落落；兩隻方塊老鷹喺山頂打圈（會拍翼）；山腰一圈雲
//  - 前面：兩個石火盆（琥珀火）+ 金礦水晶；粒子：琥珀火星升上去 + 雪花飄落
// 效能：唔郁嘅零件焊埋（每隻物料一個 mesh）；細零件唔投影；冇 PointLight；粒子用 Points

import * as THREE from 'three';
import { PI, M, glowMat, additive, add, bake, mergeChildren, dotTexture, makePoints } from './tierKit.js';
import { TITAN_ROAR_EVERY, TITAN_ROAR_SECONDS } from './data/balance.js';
import { addBoostFor, findBoost } from './boosts.js';
import { popup } from './hud.js';
import { play } from './sound.js';

const AMBER = 0xffab00;
const GOLD = 0xffc107;
const SNOW = 0xf4f8ff;

// hub.js applyTier：Lv20 跑步帶金石色、扶手金；學生桌變花崗岩、黑板羊皮紙色
export const TITAN_LOOK = { belt: 0x8a6a2a, beltGlow: 0x3a2400, grip: GOLD, wood: 0x6a6470, board: 0xe0c890 };

// ---- 紋理：灰色花崗岩 + 金色礦脈（發光）----
let graniteTex = null;
export function titanTexture() {
  if (graniteTex) return graniteTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#3c3a42';
  g.fillRect(0, 0, 128, 128);
  let s = 37;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  // 方塊石紋
  for (let i = 0; i < 90; i++) {
    const v = 50 + r() * 40;
    g.fillStyle = `rgba(${v},${v - 4},${v + 6},0.7)`;
    g.fillRect(Math.floor(r() * 16) * 8, Math.floor(r() * 16) * 8, 8 + Math.floor(r() * 2) * 8, 8);
  }
  // 石磚縫
  g.fillStyle = 'rgba(15,12,20,0.55)';
  for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 2);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) g.fillRect(((x * 48 + (y % 2) * 24) % 128), y * 32, 2, 32);
  // 金礦脈：外層暗金 + 內層亮金
  const veins = [];
  for (let i = 0; i < 5; i++) {
    let x = r() * 128;
    let y = r() * 128;
    const pts = [[x, y]];
    for (let k = 0; k < 7; k++) {
      x += (r() - 0.5) * 34;
      y += (r() - 0.2) * 22;
      pts.push([x, y]);
    }
    veins.push(pts);
  }
  for (const [w, col] of [[5, 'rgba(150,90,0,0.8)'], [2, '#ffd54f']]) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineJoin = 'round';
    for (const pts of veins) {
      g.beginPath();
      pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  }
  // 金粒
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? '#ffe082' : '#ffb300';
    g.fillRect(r() * 128, r() * 128, 2, 2);
  }
  graniteTex = new THREE.CanvasTexture(c);
  graniteTex.colorSpace = THREE.SRGBColorSpace;
  graniteTex.wrapS = graniteTex.wrapT = THREE.RepeatWrapping;
  graniteTex.magFilter = THREE.NearestFilter;
  return graniteTex;
}

// ---- 紋理：泰坦符文圈（白色，物料顏色染）----
let runeTex = null;
function runeTexture() {
  if (runeTex) return runeTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  g.strokeStyle = '#fff';
  g.lineCap = 'square';
  g.lineWidth = 5;
  for (const rr of [122, 92, 52]) {
    g.beginPath();
    g.arc(0, 0, rr, 0, PI * 2);
    g.stroke();
  }
  // 兩個方塊（八角星）
  g.lineWidth = 3;
  for (const rot of [0, PI / 4]) {
    g.save();
    g.rotate(rot);
    g.strokeRect(-64, -64, 128, 128);
    g.restore();
  }
  // 一圈方塊符文
  let s = 5;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  g.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i / 16) * PI * 2);
    g.translate(0, -107);
    const k = 7;
    g.beginPath();
    const kind = Math.floor(r() * 4);
    if (kind === 0) { g.moveTo(-k, -k); g.lineTo(-k, k); g.lineTo(k, k); }
    if (kind === 1) { g.moveTo(0, -k); g.lineTo(0, k); g.moveTo(-k, 0); g.lineTo(k, -k); }
    if (kind === 2) { g.moveTo(-k, k); g.lineTo(0, -k); g.lineTo(k, k); g.moveTo(-k * 0.5, 0); g.lineTo(k * 0.5, 0); }
    if (kind === 3) { g.moveTo(-k, -k); g.lineTo(k, -k); g.lineTo(-k, k); g.lineTo(k, k); }
    g.stroke();
    g.restore();
  }
  runeTex = new THREE.CanvasTexture(c);
  return runeTex;
}

// 方塊山峰：一層層方塊疊上去，越上越細，頂部積雪
function voxelPeak(stat, mats, x, z, w, d, h, steps, seed) {
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const lh = h / steps;
  let cx = x;
  for (let k = 0; k < steps; k++) {
    const t = k / steps;
    const sw = w * (1 - t * 0.82);
    const sd = d * (1 - t * 0.6);
    cx += (r() - 0.5) * w * 0.08;
    const snowy = t > 0.6;
    add(stat, new THREE.BoxGeometry(sw, lh, sd), snowy ? mats.snow : k % 3 === 1 ? mats.stoneDark : mats.stone, cx, lh * (k + 0.5), z);
    // 雪邊（雪線上下一層加一條雪）
    if (t > 0.45 && !snowy) add(stat, new THREE.BoxGeometry(sw * 0.7, lh * 0.25, sd + 0.06), mats.snow, cx + (r() - 0.5) * sw * 0.2, lh * (k + 0.9), z, false);
    // 旁邊突出嘅石塊
    if (k < steps - 2 && r() < 0.6) add(stat, new THREE.BoxGeometry(sw * 0.35, lh * 0.8, sd * 0.5), mats.stoneDark, cx + (r() < 0.5 ? -1 : 1) * sw * 0.45, lh * (k + 0.4), z + sd * 0.35, false);
  }
  // 山頂尖
  add(stat, new THREE.ConeGeometry(w * 0.13, lh * 1.2, 4), mats.snow, cx, h + lh * 0.55, z).rotation.y = PI / 4;
}

// ---- 巨型泰坦頭（皇冠 + 鬍鬚 + 膊頭）----
function buildTitanHead(mats) {
  const head = new THREE.Group();
  add(head, new THREE.BoxGeometry(2.5, 2.7, 2.1), mats.granite, 0, 0, 0);
  add(head, new THREE.BoxGeometry(2.8, 0.45, 0.6), mats.stoneDark, 0, 0.62, 1.0); // 眉骨
  add(head, new THREE.BoxGeometry(0.45, 0.8, 0.5), mats.granite, 0, -0.05, 1.18); // 鼻
  add(head, new THREE.BoxGeometry(1.0, 0.12, 0.1), mats.dark, 0, -0.75, 1.06, false); // 口
  for (const s of [-1, 1]) {
    add(head, new THREE.BoxGeometry(0.25, 0.8, 0.8), mats.granite, s * 1.36, 0.0, 0.0); // 耳
    add(head, new THREE.BoxGeometry(0.16, 0.5, 0.16), mats.gold, s * 1.36, -0.55, 0.2, false); // 金耳環
  }
  // 鬍鬚：一層層方塊（有金箍）
  add(head, new THREE.BoxGeometry(2.5, 0.7, 0.9), mats.stoneDark, 0, -1.55, 0.7);
  add(head, new THREE.BoxGeometry(1.8, 0.7, 0.8), mats.stoneDark, 0, -2.2, 0.75);
  add(head, new THREE.BoxGeometry(1.0, 0.6, 0.7), mats.stoneDark, 0, -2.8, 0.8);
  add(head, new THREE.BoxGeometry(1.15, 0.16, 0.82), mats.gold, 0, -2.55, 0.8, false);
  add(head, new THREE.BoxGeometry(1.95, 0.16, 0.92), mats.gold, 0, -1.9, 0.76, false);
  // 皇冠：金箍 + 五支尖 + 中間琥珀寶石
  add(head, new THREE.BoxGeometry(2.7, 0.45, 2.3), mats.gold, 0, 1.45, 0);
  for (let i = 0; i < 5; i++) {
    const x = -1.1 + i * 0.55;
    const h = i === 2 ? 1.3 : i % 2 ? 0.85 : 0.65;
    const spike = add(head, new THREE.ConeGeometry(0.24, h, 4), mats.gold, x, 1.67 + h / 2, 0.85);
    spike.rotation.y = PI / 4;
  }
  // 眼：琥珀色發光（會閃）
  const eyes = [-1, 1].map((s) => {
    const e = add(head, new THREE.BoxGeometry(0.52, 0.24, 0.1), mats.eye, s * 0.58, 0.28, 1.07, false);
    e.userData.keep = true;
    return e;
  });
  const gem = add(head, new THREE.OctahedronGeometry(0.28), mats.gem, 0, 1.45, 1.2, false);
  gem.scale.set(1, 1.3, 0.6);
  gem.userData.keep = true;
  // 額頭符文
  add(head, new THREE.BoxGeometry(0.12, 0.4, 0.06), mats.runeGlow, 0, 0.95, 1.06, false);
  head.userData = { eyes, gem };
  return head;
}

// ---- 泰坦石拳（由地上石堆伸出嚟，揸住石門柱）----
// 手指喺前面一節節疊落嚟（好似揸住條柱），拇指喺上面，金戒指
function buildFist(s, mats, L) {
  const arm = new THREE.Group(); // pivot 喺地面
  add(arm, new THREE.BoxGeometry(1.05, L, 1.05), mats.granite, 0, L / 2, 0);
  add(arm, new THREE.BoxGeometry(1.25, 0.6, 1.25), mats.gold, 0, L * 0.5, 0);
  add(arm, new THREE.BoxGeometry(1.2, 0.35, 1.2), mats.gold, 0, L * 0.8, 0);
  add(arm, new THREE.BoxGeometry(1.27, 0.06, 1.27), mats.runeGlow, 0, L * 0.5, 0, false);
  const fist = new THREE.Group();
  fist.position.y = L + 0.5;
  arm.add(fist);
  add(fist, new THREE.BoxGeometry(1.3, 1.35, 1.15), mats.granite, s * 0.05, 0, 0); // 手掌／手背
  for (let i = 0; i < 4; i++) {
    const y = 0.5 - i * 0.34;
    add(fist, new THREE.BoxGeometry(1.25, 0.3, 0.42), mats.stone, -s * 0.28, y, 0.62); // 手指（前面）
    add(fist, new THREE.BoxGeometry(0.42, 0.3, 0.5), mats.stone, -s * 0.78, y, 0.3); // 指頭包住條柱
    add(fist, new THREE.BoxGeometry(0.08, 0.32, 0.44), mats.gold, -s * 0.5, y, 0.64, false); // 金戒指
  }
  add(fist, new THREE.BoxGeometry(0.75, 0.32, 0.9), mats.stoneDark, -s * 0.2, 0.82, 0.3); // 拇指（喺上面）
  return arm;
}

// ---- 浮空石島 ----
function buildIsland(mats, kind, r) {
  const g = new THREE.Group();
  const rock = add(g, new THREE.ConeGeometry(r, r * 1.6, 5), mats.granite, 0, -r * 0.8, 0, false);
  rock.rotation.x = PI;
  add(g, new THREE.CylinderGeometry(r * 1.02, r * 0.95, 0.22, 5), kind === 'snow' ? mats.snow : mats.grass, 0, 0.05, 0, false);
  if (kind === 'pine' || kind === 'snow') {
    for (const [x, z, k] of [[-0.25, 0.1, 1], [0.3, -0.15, 0.8]]) {
      add(g, new THREE.BoxGeometry(0.12, 0.3 * k, 0.12), mats.trunk, x * r, 0.3 * k, z * r, false);
      add(g, new THREE.ConeGeometry(0.38 * k, 0.6 * k, 4), mats.pine, x * r, 0.6 * k, z * r, false);
      add(g, new THREE.ConeGeometry(0.28 * k, 0.5 * k, 4), kind === 'snow' ? mats.snow : mats.pine, x * r, 0.9 * k, z * r, false);
    }
  } else {
    for (const [x, z, h, rot] of [[0, 0, 0.9, 0], [0.3, 0.15, 0.55, 0.4], [-0.25, -0.1, 0.6, -0.5]]) {
      const cr = add(g, new THREE.OctahedronGeometry(0.2), mats.goldCrystal, x * r, 0.15 + h * 0.4, z * r, false);
      cr.scale.set(1, h * 2.4, 1);
      cr.rotation.z = rot;
    }
  }
  // 底下嘅細石（跟住浮）
  add(g, new THREE.BoxGeometry(0.25, 0.25, 0.25), mats.stoneDark, r * 0.4, -r * 1.9, 0.1, false);
  return mergeChildren(g);
}

// ---- 方塊老鷹 ----
function buildEagle(mats) {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.34, 0.3, 0.9), mats.feather, 0, 0, 0, false);
  add(g, new THREE.BoxGeometry(0.3, 0.3, 0.32), mats.snow, 0, 0.08, 0.55, false);
  add(g, new THREE.BoxGeometry(0.12, 0.1, 0.18), mats.gold, 0, 0.04, 0.78, false);
  add(g, new THREE.BoxGeometry(0.3, 0.06, 0.35), mats.snow, 0, 0, -0.58, false);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group();
    w.position.set(s * 0.15, 0.08, 0.05);
    add(w, new THREE.BoxGeometry(1.1, 0.06, 0.5), mats.feather, s * 0.55, 0, 0, false);
    add(w, new THREE.BoxGeometry(0.4, 0.05, 0.4), mats.feather, s * 1.25, 0, -0.08, false);
    g.add(w);
    return w;
  });
  g.userData.wings = wings;
  return mergeChildren(g);
}

// 石門框：兩條石柱 + 金箍 + 橫樑 + 一排符文 + 中間寶石
function buildGate(stat, mats, { cy, z, w, h }) {
  const px = w / 2 + 0.4;
  const top = cy + h / 2 + 0.25;
  for (const s of [-1, 1]) {
    add(stat, new THREE.BoxGeometry(0.62, top, 0.7), mats.granite, s * px, top / 2, z);
    add(stat, new THREE.BoxGeometry(0.85, 0.3, 0.9), mats.gold, s * px, 0.15, z);
    add(stat, new THREE.BoxGeometry(0.74, 0.18, 0.8), mats.gold, s * px, top * 0.35, z);
    add(stat, new THREE.BoxGeometry(0.06, top * 0.4, 0.06), mats.runeGlow, s * px, top * 0.62, z + 0.36, false);
  }
  add(stat, new THREE.BoxGeometry(w + 1.9, 0.6, 0.9), mats.granite, 0, top + 0.3, z);
  add(stat, new THREE.BoxGeometry(w + 2.0, 0.14, 0.96), mats.gold, 0, top + 0.02, z);
  add(stat, new THREE.BoxGeometry(w + 2.1, 0.14, 1.0), mats.gold, 0, top + 0.62, z);
  // 一排方塊符文（發光）
  for (let i = 0; i < 9; i++) {
    if (i === 4) continue;
    add(stat, new THREE.BoxGeometry(i % 2 ? 0.1 : 0.22, i % 2 ? 0.28 : 0.1, 0.04), mats.runeGlow, (i - 4) * 0.42, top + 0.3, z + 0.47, false);
  }
  // 頂兩角細雪山尖
  for (const s of [-1, 1]) {
    add(stat, new THREE.BoxGeometry(0.7, 0.4, 0.8), mats.granite, s * (px + 0.05), top + 0.82, z);
    add(stat, new THREE.BoxGeometry(0.5, 0.18, 0.6), mats.snow, s * (px + 0.05), top + 1.1, z, false);
  }
  return { top, px };
}

export function buildTitanTier(group, kind = 'treadmill') {
  const table = kind === 'table';
  const GZ = table ? -2.6 : -3.3;
  const tex = titanTexture();
  const mats = {
    granite: M(0xffffff, { map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.85 }),
    stone: M(0x7a7582, { roughness: 0.9, flatShading: true }),
    stoneDark: M(0x4a4652, { roughness: 0.9, flatShading: true }),
    dark: M(0x141018, { roughness: 1 }),
    snow: M(SNOW, { roughness: 0.9, emissive: 0x8899bb, emissiveIntensity: 0.08 }),
    gold: M(0xffc107, { metalness: 0.85, roughness: 0.28, emissive: 0x6a4000, emissiveIntensity: 0.55 }),
    goldCrystal: M(0xffd54f, { emissive: AMBER, emissiveIntensity: 1.6, flatShading: true }),
    runeGlow: glowMat(AMBER, 2),
    eye: glowMat(0xffd740, 3),
    gem: glowMat(0xff8f00, 3),
    grass: M(0x5c8f3a, { roughness: 1, flatShading: true }),
    pine: M(0x2e5d3a, { roughness: 1, flatShading: true }),
    trunk: M(0x5d4037, { roughness: 1 }),
    feather: M(0x5d4030, { roughness: 1 }),
    fire: glowMat(0xffb300, 3.2),
  };
  const stat = new THREE.Group();

  // ---- 地上：兩級花崗岩八角台 + 琥珀發光邊 + 金頂石碑 ----
  const pad1 = add(stat, new THREE.CylinderGeometry(3.85, 4.05, 0.18, 8), mats.granite, 0, 0.09, -0.5);
  pad1.rotation.y = PI / 8;
  const pad2 = add(stat, new THREE.CylinderGeometry(3.4, 3.6, 0.12, 8), mats.granite, 0, 0.24, -0.5);
  pad2.rotation.y = PI / 8;
  const edge = add(stat, new THREE.TorusGeometry(4.05, 0.04, 4, 8), mats.runeGlow, 0, 0.06, -0.5, false);
  edge.rotation.set(PI / 2, 0, PI / 8);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * PI * 2 + PI / 12;
    if (Math.sin(a) > 0.45) continue; // 前面入口留空
    const x = Math.cos(a) * 3.72;
    const z = -0.5 + Math.sin(a) * 3.72;
    add(stat, new THREE.BoxGeometry(0.32, 0.7, 0.32), mats.granite, x, 0.55, z);
    add(stat, new THREE.BoxGeometry(0.38, 0.12, 0.38), mats.gold, x, 0.96, z, false);
    add(stat, new THREE.BoxGeometry(0.12, 0.12, 0.12), mats.runeGlow, x, 1.08, z, false);
  }
  const rune = add(group, new THREE.CircleGeometry(3.35, 64), additive(AMBER, 0.7, { map: runeTexture() }), 0, 0.32, -0.5, false);
  rune.rotation.x = -PI / 2;
  rune.renderOrder = 2;

  // ---- 後面：方塊雪山（三排）----
  const H = table ? 12.2 : 13.2;
  voxelPeak(stat, mats, 0, GZ - 2.5, 6.2, 2.6, H, 9, 3);
  for (const s of [-1, 1]) {
    voxelPeak(stat, mats, s * 3.7, GZ - 1.9, 3.4, 2.2, H * 0.62, 6, 7 + s);
    voxelPeak(stat, mats, s * 4.9, GZ - 0.8, 1.9, 1.6, H * 0.36, 4, 19 + s);
  }

  // ---- 泰坦頭（刻喺山度）+ 膊頭 ----
  const headY = table ? 8.6 : 9.3;
  const head = buildTitanHead(mats);
  head.position.set(0, headY, GZ - 1.05);
  group.add(mergeChildren(head));
  for (const s of [-1, 1]) {
    add(stat, new THREE.BoxGeometry(2.0, 1.4, 1.9), mats.granite, s * 2.15, headY - 2.4, GZ - 1.4);
    add(stat, new THREE.BoxGeometry(1.7, 0.3, 1.6), mats.snow, s * 2.15, headY - 1.58, GZ - 1.4, false);
    add(stat, new THREE.BoxGeometry(2.05, 0.25, 0.1), mats.gold, s * 2.15, headY - 2.4, GZ - 0.44, false);
  }

  // ---- 石門框 ----
  const gateSpec = table ? { cy: 2.35, z: -1.62, w: 3.8, h: 2.3 } : { cy: 3.35, z: -2.9, w: 3.4, h: 2.15 };
  const gate = buildGate(stat, mats, gateSpec);
  const gem = add(group, new THREE.OctahedronGeometry(0.32), mats.gem, 0, gate.top + 0.3, gateSpec.z + 0.55, false);
  gem.scale.set(1, 1.25, 0.5);

  // ---- 兩隻泰坦石拳 ----
  const fists = [-1, 1].map((s) => {
    const baseX = s * 4.4;
    const baseZ = gateSpec.z + 0.1;
    const tx = s * (gate.px + 0.95);
    const ty = gateSpec.cy + 0.2;
    const dx = baseX - tx;
    const L = Math.hypot(dx, ty) / 0.88 - 0.5;
    const arm = buildFist(s, mats, L);
    arm.scale.setScalar(0.88);
    arm.position.set(baseX, 0, baseZ);
    arm.rotation.z = Math.atan2(dx, ty);
    arm.userData.baseZ = arm.rotation.z;
    group.add(mergeChildren(arm));
    // 地上石堆 + 琥珀裂口
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      const rk = add(stat, new THREE.DodecahedronGeometry(0.45 + (k % 3) * 0.12, 0), mats.stoneDark, baseX + Math.cos(a) * 0.85, 0.25, baseZ + Math.sin(a) * 0.7);
      rk.rotation.set(k, k * 2, 0);
    }
    const crack = add(group, new THREE.CircleGeometry(1.3, 24), additive(AMBER, 0.5, { map: dotTexture() }), baseX, 0.33, baseZ, false);
    crack.rotation.x = -PI / 2;
    return arm;
  });

  // ---- 浮空石島 ----
  const islands = [
    [-4.3, table ? 6.0 : 6.8, GZ + 2.0, 'pine', 0.85],
    [4.5, table ? 7.0 : 7.6, GZ + 1.4, 'gold', 0.8],
    [-3.0, H + 0.8, GZ - 0.2, 'snow', 0.7],
    [3.3, H + 0.2, GZ - 0.6, 'pine', 0.6],
  ].map(([x, y, z, k, r], i) => {
    const isl = buildIsland(mats, k, r);
    isl.position.set(x, y, z);
    isl.userData.y = y;
    isl.userData.phase = i * 1.7;
    group.add(isl);
    return isl;
  });

  // ---- 老鷹 ----
  const eagles = [0, 1].map(() => {
    const e = buildEagle(mats);
    group.add(e);
    return e;
  });
  const eagleCenter = new THREE.Vector3(0, H + 1.6, GZ - 1.2);

  // ---- 前面：石火盆 + 金礦水晶 ----
  const flames = [];
  for (const s of [-1, 1]) {
    const x = s * 2.95;
    const z = 2.35;
    add(stat, new THREE.BoxGeometry(0.6, 0.9, 0.6), mats.granite, x, 0.45, z);
    add(stat, new THREE.BoxGeometry(0.9, 0.25, 0.9), mats.gold, x, 1.0, z);
    add(stat, new THREE.BoxGeometry(0.7, 0.08, 0.7), mats.dark, x, 1.13, z, false);
    const f = add(group, new THREE.ConeGeometry(0.28, 0.7, 4), mats.fire, x, 1.5, z, false);
    const f2 = add(group, new THREE.ConeGeometry(0.16, 0.5, 4), glowMat(0xfff176, 3.5), x, 1.45, z, false);
    flames.push(f, f2);
    // 金礦水晶堆
    for (const [dx, dz, h, rot] of [[0.7, -0.5, 0.8, 0.3], [0.95, -0.15, 0.5, -0.4], [0.5, -0.85, 0.45, 0.6]]) {
      const cr = add(stat, new THREE.OctahedronGeometry(0.18), mats.goldCrystal, x + s * dx, h * 0.45 + 0.2, z + dz, false);
      cr.scale.set(1, h * 3, 1);
      cr.rotation.z = rot * s;
    }
  }

  // ---- 山腰雲（白色大粒）----
  const clouds = makePoints(group, 14, [0xffffff, 0xe3ecf7], 3.0, { additiveBlend: false, opacity: 0.42 });
  // ---- 粒子：琥珀火星（升）+ 雪花（落）----
  const NS = 36;
  const motes = makePoints(group, NS + 40, [AMBER, 0xffd54f], 0.22);
  const snowCol = new THREE.Color(0xffffff);
  for (let i = NS; i < NS + 40; i++) snowCol.toArray(motes.geometry.attributes.color.array, i * 3);

  // ---- 震波（每次捏拳）----
  const wave = add(group, new THREE.RingGeometry(0.85, 1.0, 48), additive(0xffc400, 0.8), 0, 0.36, -0.5, false);
  wave.rotation.x = -PI / 2;
  wave.visible = false;

  const baked = bake(stat, group);
  group.userData = { rune, head, gem, fists, islands, eagles, eagleCenter, flames, clouds, motes, NS, wave, baked, H, GZ, runeGlow: mats.runeGlow, eye: mats.eye, gemMat: mats.gem, goldCrystal: mats.goldCrystal };
}

export function animateTitanTier(group, station, time) {
  const u = group.userData;
  // 捏拳：每 7 秒一次
  // 🦁 吼緊（Issue #38）：2.4 秒，頭震 + 放大、拳捏實、眼爆光、震波
  const rk = R.roarAt >= 0 ? (time - R.roarAt) / 2.4 : 2;
  const roar = rk >= 0 && rk < 1 ? Math.sin(rk * PI) : 0;
  const ph = roar > 0 ? (time - R.roarAt) % 0.8 : time % 7;
  const squeeze = Math.max(roar, ph < 0.6 ? Math.sin((ph / 0.6) * PI) : 0);
  const flare = Math.max(squeeze, 0.5 + 0.5 * Math.sin(time * 1.3));
  station.baseMat.emissiveIntensity = 0.3 + flare * 0.3; // 金礦脈一下下光
  u.runeGlow.emissiveIntensity = 1.3 + flare * 1.5;
  u.eye.emissiveIntensity = 2 + flare * 3;
  u.gemMat.emissiveIntensity = 2 + squeeze * 4;
  u.goldCrystal.emissiveIntensity = 1.2 + Math.abs(Math.sin(time * 2)) * 0.8;
  u.rune.rotation.z = time * 0.15;
  u.rune.material.opacity = 0.5 + flare * 0.35;
  u.gem.rotation.y = time * 1.5;
  // 泰坦頭：慢慢擰、點下頭
  u.head.rotation.y = Math.sin(time * 0.3) * 0.12;
  u.head.rotation.x = Math.sin(time * 0.5) * 0.03 - squeeze * 0.05 - roar * 0.25; // 吼：抬頭
  u.head.rotation.z = roar * Math.sin(time * 40) * 0.05; // 吼：震
  u.head.scale.setScalar(1 + roar * 0.12);
  if (roar) u.eye.emissiveIntensity = 2 + roar * 8;
  // 石拳：輕輕擺 + 捏實
  u.fists.forEach((arm, i) => {
    const s = i ? 1 : -1;
    arm.rotation.z = arm.userData.baseZ + Math.sin(time * 0.6 + i) * 0.025 - s * squeeze * 0.04;
    arm.rotation.x = Math.sin(time * 0.45 + i * 2) * 0.03;
    arm.children.forEach((c) => c.isGroup && c.scale.setScalar(1 + squeeze * 0.1));
  });
  // 震波
  const wk = ph / 1.6;
  u.wave.visible = wk < 1;
  if (wk < 1) {
    u.wave.scale.setScalar(1 + wk * 4.5);
    u.wave.material.opacity = 0.85 * (1 - wk);
  }
  // 浮島
  u.islands.forEach((isl) => {
    isl.position.y = isl.userData.y + Math.sin(time * 0.8 + isl.userData.phase) * 0.3;
    isl.rotation.y = time * 0.12 + isl.userData.phase;
  });
  // 老鷹打圈
  u.eagles.forEach((e, i) => {
    const a = time * 0.35 + i * PI;
    const r = 4.2 + i * 1.2;
    e.position.set(u.eagleCenter.x + Math.cos(a) * r, u.eagleCenter.y + i * 1.1 + Math.sin(time * 0.7 + i) * 0.4, u.eagleCenter.z + Math.sin(a) * r * 0.75);
    e.rotation.set(0, -a, 0.3);
    const flap = Math.sin(time * 6 + i) * 0.45;
    e.userData.wings[0].rotation.z = flap;
    e.userData.wings[1].rotation.z = -flap;
  });
  u.flames.forEach((f, i) => f.scale.set(1, 0.8 + Math.abs(Math.sin(time * 8 + i * 1.3)) * 0.5, 1));
  // 雲：一圈圈慢慢轉
  const cp = u.clouds.geometry.attributes.position.array;
  u.clouds.userData.seeds.forEach(([a, b], i) => {
    const ang = a * PI * 2 + time * 0.05;
    const rr = 4.6 + b * 1.0;
    cp[i * 3] = Math.cos(ang) * rr;
    cp[i * 3 + 1] = u.H * 0.5 + b * 1.6;
    cp[i * 3 + 2] = u.GZ - 2.6 + Math.sin(ang) * rr * 0.45;
  });
  u.clouds.geometry.attributes.position.needsUpdate = true;
  // 火星升、雪落
  const pos = u.motes.geometry.attributes.position.array;
  u.motes.userData.seeds.forEach(([a, b, c], i) => {
    if (i < u.NS) {
      const k = (time * (0.16 + b * 0.12) + c) % 1;
      const ang = a * PI * 2;
      const rr = 0.8 + b * 2.8;
      pos[i * 3] = Math.cos(ang) * rr + Math.sin(time + i) * 0.2 * k;
      pos[i * 3 + 1] = 0.3 + k * 7;
      pos[i * 3 + 2] = -0.5 + Math.sin(ang) * rr * 0.9;
    } else {
      const k = (time * (0.07 + b * 0.05) + c) % 1;
      pos[i * 3] = (a - 0.5) * 10 + Math.sin(time * 0.8 + i) * 0.4;
      pos[i * 3 + 1] = u.H + 1 - k * (u.H + 0.5);
      pos[i * 3 + 2] = u.GZ + (c - 0.5) * 7;
    }
  });
  u.motes.geometry.attributes.position.needsUpdate = true;
}

// ================= 🦁 泰坦吼（Issue #38，小朋友：「THE TITAN ROARS AT YOU GIVE A BOOST」）=================
// 練緊 Lv20 Titan Peaks 跑步機／學生桌：每 TITAN_ROAR_EVERY 秒泰坦吼一聲 → 隨機 boost TITAN_ROAR_SECONDS 秒
// hub.js updateHub 每格叫：updateTitanRoar(dt, time, station 或 null)
const R = { timer: 0, roarAt: -1 };
export function updateTitanRoar(dt, time, station) {
  if (!station) return; // 落咗機：計時停（唔歸零，行開一陣返嚟照計）
  R.timer += dt;
  if (R.timer < TITAN_ROAR_EVERY) return;
  R.timer = 0;
  R.roarAt = time;
  play('roar');
  const ids = ['speed', 'money', 'treadmill', 'iq', 'table'];
  const id = ids[Math.floor(Math.random() * ids.length)];
  addBoostFor(id, TITAN_ROAR_SECONDS);
  const b = findBoost(id);
  popup(`🏔️ The TITAN ROARS at you! ${b.emoji} ${b.name} for ${TITAN_ROAR_SECONDS === 60 ? '1 minute' : `${TITAN_ROAR_SECONDS} s`}!`);
}
// 測試：import('/src/titanPeaks.js').then(m => m.titanDebug.now())（要企喺 Lv20 跑步機／學生桌上面）
export const titanDebug = { now: () => (R.timer = 1e9), get state() { return R; } };
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__titan = titanDebug; // 測試：__titan.now()
