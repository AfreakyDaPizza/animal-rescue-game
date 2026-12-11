// 🗿 RUNE GIANT FORGER v2（小朋友 Issue #38 2026-12-11：「make the forge golem and the hammer correctly and cool like the godfall stuff」）
// 好大隻、好威嘅符文石巨人：藍灰石身 + 金色護甲／臂環／皇冠、身上刻住發光符文線、石 + 冰晶鬍鬚（金鬍鬚環）、皮圍裙、
//   背後一個慢慢轉嘅破碎金色符文光環（Godfall 款）
// 🔨 大鎚：皮包住嘅柄（真係穿過拳頭，手指包住）、鋼 + 金鎚頭、兩邊發光符文、頂有冰晶；用 IK（兩節手臂）計 → 鎚面真係打中鐵砧上面嘅符文鐵錠
// 模型面向 +z（望住入嚟嘅玩家）；單位：巨人自己（runeForgeHall.js 放大 1.35 倍）
// 用法：const giant = buildRuneGiant(); giant.pose(lift, time, lookYaw)；giant.hitWorld(v) → 鎚面中間（世界座標）
// 效能：用 golemModels.js 嘅 makeRig（每個關節每種物料一個 mesh）；冇燈

import * as THREE from 'three';
import { makeRig } from './golemModels.js';
import { stoneTexture } from './runeArt.js';

const PI = Math.PI;
const TAU = PI * 2;

// ---------- 手臂／鎚嘅尺寸（IK 用）----------
const SH = { x: 2.75, y: 6.9, z: 0.3 }; // 右膊頭（揸鎚嗰隻）
const L1 = 2.4; // 膊頭 → 手踭
const L2 = 2.15; // 手踭 → 拳頭中間
const LH = 3.0; // 拳頭中間 → 鎚頭中間（柄長）
const HH = 0.95; // 鎚頭半高（鎚面離中間幾遠）
// 鐵錠頂（巨人座標；runeForgeHall.js 個鐵砧要擺返喺度）
export const GIANT_STRIKE = { x: SH.x, y: 2.78, z: 3.26 };
const A_REST = 0.2; // 打中嗰陣柄嘅角度（少少向下）
const A_UP = -2.2; // 舉到最高：柄向上向後
const F_UP = { y: 9.3, z: 0.2 };

function leatherTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#6b4128';
  x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 60; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(40,20,10,0.18)' : 'rgba(160,110,70,0.15)';
    x.fillRect(Math.random() * 64, Math.random() * 64, 3, 2);
  }
  x.fillStyle = '#e8c890';
  for (let i = 0; i < 64; i += 6) {
    x.fillRect(i, 4, 3, 1);
    x.fillRect(i, 59, 3, 1);
    x.fillRect(4, i, 1, 3);
    x.fillRect(59, i, 1, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
function tiled(tex, r) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(r, r);
  return t;
}

export function buildRuneGiant() {
  const runeC = new THREE.Color(0x6ee7ff);
  const mats = {
    stone: new THREE.MeshStandardMaterial({ map: tiled(stoneTexture('#7d8ea8', 41), 1), roughness: 0.85, color: 0xe2eaff }),
    stoneD: new THREE.MeshStandardMaterial({ map: tiled(stoneTexture('#4a566c', 42), 1), roughness: 0.9 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.35, roughness: 0.3, emissive: 0xb06f00, emissiveIntensity: 0.55 }),
    goldGlow: new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xffb300, emissiveIntensity: 1.3, roughness: 0.3 }),
    rune: new THREE.MeshStandardMaterial({ color: runeC, emissive: runeC, emissiveIntensity: 2.2, roughness: 0.3 }),
    crack: new THREE.MeshBasicMaterial({ color: runeC.clone().multiplyScalar(2.0) }),
    eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.6, 3.0) }),
    leather: new THREE.MeshStandardMaterial({ map: leatherTex(), roughness: 0.85 }),
    leatherD: new THREE.MeshStandardMaterial({ color: 0x3e2418, roughness: 0.9 }),
    crystal: new THREE.MeshStandardMaterial({ color: 0xbff3ff, emissive: 0x40c4ff, emissiveIntensity: 0.75, roughness: 0.08, flatShading: true, transparent: true, opacity: 0.88 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9fb0c2, metalness: 0.35, roughness: 0.28 }),
    hot: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, 0.7) }),
  };
  const R = makeRig();
  R.joint('root');
  // ---------- 腳（唔郁）----------
  const L = R.joint('legs', 0, 0, 0);
  for (const s of [-1, 1]) {
    const x = s * 1.3;
    L.box('stone', 1.5, 1.8, 1.6, x, 2.75, 0, 0, 0, 0, 0.18);
    L.box('stoneD', 1.4, 1.5, 1.5, x, 1.2, 0.05, 0, 0, 0, 0.18);
    L.box('gold', 1.15, 0.95, 0.3, x, 1.95, 0.85, -0.1, 0, 0, 0.25); // 膝甲
    L.glyph('rune', s > 0 ? 3 : 7, 0.5, x, 1.95, 1.02, 0, 0.06, 0.15, -0.1);
    L.box('stoneD', 1.8, 0.7, 2.3, x, 0.35, 0.2, 0, 0, 0, 0.15); // 靴
    L.box('gold', 1.82, 0.28, 0.4, x, 0.5, 1.22, 0, 0, 0, 0.2);
    L.box('gold', 1.6, 0.25, 1.6, x, 1.95 - 0.62, 0.05, 0, 0, 0, 0.15);
    for (let i = 0; i < 2; i++) L.gem('crystal', 0.22 + i * 0.06, x + s * (0.8 + i * 0.1), 0.6 + i * 0.25, -0.4 + i * 0.6, 2, 0, s * -0.5);
    L.cube('crack', 0.05, 0.7, 0.04, x - s * 0.3, 2.7, 0.81, 0, 0, 0.3);
  }
  // ---------- 身（呼吸）----------
  const B = R.joint('body', 0, 3.4, 0);
  B.box('stoneD', 3.9, 1.0, 2.6, 0, 3.6, 0, 0, 0, 0, 0.15);
  B.box('stone', 3.8, 1.5, 2.4, 0, 4.85, 0, 0, 0, 0, 0.2);
  B.box('stone', 4.6, 2.1, 2.8, 0, 6.4, 0, -0.04, 0, 0, 0.2);
  for (const s of [-1, 1]) {
    B.box('stone', 2.0, 1.2, 0.35, s * 1.05, 6.55, 1.42, -0.04, 0, 0, 0.2); // 胸甲
    B.box('gold', 2.05, 0.14, 0.4, s * 1.05, 7.12, 1.44, -0.04, 0, 0, 0.3);
    B.box('gold', 0.14, 1.2, 0.4, s * 2.03, 6.55, 1.44, -0.04, 0, 0, 0.3);
    for (let i = 0; i < 2; i++) B.box('stoneD', 1.6, 0.35, 0.2, s * 0.95, 4.45 + i * 0.5, 1.22, 0, 0, 0, 0.2); // 腹石
  }
  // 腰帶 + 金扣
  B.box('gold', 4.15, 0.45, 2.75, 0, 3.95, 0, 0, 0, 0, 0.15);
  B.box('goldGlow', 1.0, 0.8, 0.28, 0, 3.95, 1.42, 0, 0, 0, 0.2);
  B.glyph('rune', 9, 0.55, 0, 3.95, 1.58, 0, 0.06, 0.15);
  // 心口大符文 + 金圈（Godfall 款：外圈發光、八粒金釘）+ 對稱嘅符文線去兩邊胸甲
  const CY = 5.95;
  B.box('stoneD', 1.55, 1.55, 0.2, 0, CY, 1.5, 0, 0, PI / 4, 0.12);
  B.glyph('rune', 4, 1.05, 0, CY, 1.62, 0, 0.08, 0.14);
  B.torus('gold', 0.95, 0.08, 0, CY, 1.58, 0, 0, 0, 32);
  B.torus('goldGlow', 1.12, 0.035, 0, CY, 1.56, 0, 0, 0, 32);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    B.gem('goldGlow', 0.09, Math.cos(a) * 0.95, CY + Math.sin(a) * 0.95, 1.66, 1.6, 0, 0, a);
  }
  for (const s of [-1, 1]) {
    B.cube('rune', 0.75, 0.08, 0.06, s * 1.5, CY, 1.6); // 橫線
    B.cube('rune', 0.08, 0.7, 0.06, s * 1.85, CY + 0.35, 1.6);
    B.cube('rune', 0.5, 0.08, 0.06, s * 2.06, CY + 0.7, 1.6);
    B.glyph('rune', s > 0 ? 5 : 8, 0.42, s * 1.45, CY - 0.6, 1.6, 0, 0.05, 0.16);
  }
  for (const [x, y, a] of [[-1.7, 4.75, 0.6], [1.75, 4.6, -0.8]]) {
    for (let k = 0; k < 3; k++) B.cube('crack', 0.3, 0.05, 0.05, x + Math.cos(a + k * 0.7) * k * 0.2, y + Math.sin(a + k * 0.7) * k * 0.2, 1.22, 0, 0, a + k * 0.7);
  }
  // 膊甲（大石 + 金邊 + 冰晶）
  for (const s of [-1, 1]) {
    B.box('stoneD', 2.1, 1.45, 2.7, s * 2.75, 7.25, 0.1, 0, 0, s * -0.18, 0.22);
    B.box('gold', 2.2, 0.28, 2.8, s * 2.82, 6.6, 0.1, 0, 0, s * -0.18, 0.2);
    B.box('gold', 0.9, 0.3, 2.82, s * 2.3, 7.95, 0.1, 0, 0, s * -0.18, 0.2);
    B.glyph('goldGlow', s > 0 ? 1 : 10, 0.8, s * 3.86, 7.15, 0.1, s > 0 ? PI / 2 : -PI / 2, 0.08, 0.15);
    B.glyph('rune', s > 0 ? 2 : 6, 0.55, s * 2.75, 7.2, 1.47, 0, 0.06, 0.15);
    for (let i = 0; i < 3; i++) B.gem('crystal', 0.28 - i * 0.05, s * (2.9 + i * 0.3), 8.1 + (i === 0 ? 0.25 : 0), -0.6 + i * 0.6, 2.4, (i - 1) * 0.3, s * (-0.3 - i * 0.15));
  }
  // 皮圍裙（腰以下，金邊 + 金色符文；袋入面有鉗）
  B.box('leather', 2.6, 1.0, 0.14, 0, 4.1, 1.5, -0.02, 0, 0, 0.1);
  B.box('leather', 2.9, 1.9, 0.14, 0, 2.75, 1.68, -0.14, 0, 0, 0.1);
  B.box('gold', 2.95, 0.1, 0.18, 0, 1.82, 1.82, -0.14, 0, 0, 0.1);
  for (const s of [-1, 1]) B.box('gold', 0.1, 2.0, 0.18, s * 1.45, 2.75, 1.7, -0.14, 0, 0, 0.1);
  B.glyph('goldGlow', 11, 0.8, 0, 2.8, 1.78, 0, 0.05, 0.16, -0.14);
  B.box('leatherD', 0.8, 0.6, 0.12, -0.8, 4.05, 1.6, 0, 0, 0, 0.1); // 袋
  B.cyl('steel', 0.06, 0.06, 0.8, -0.65, 4.45, 1.64, 0, 0.15, 6); // 袋入面嘅鉗
  B.cyl('steel', 0.06, 0.06, 0.8, -0.95, 4.45, 1.64, 0, -0.15, 6);
  // ---------- 背後破碎符文光環（Godfall 款，慢慢轉）----------
  const HL = R.joint('halo', 0, 9.6, -1.9, 'body');
  HL.torus('gold', 3.3, 0.16, 0, 9.6, -1.9, 0, 0, 0.5, 64, TAU - 0.9);
  HL.torus('goldGlow', 2.9, 0.06, 0, 9.6, -1.9, 0, 0, 0.62, 56, TAU - 1.2);
  HL.torus('goldGlow', 3.75, 0.04, 0, 9.6, -1.9, 0, 0, 0.4, 64, TAU - 1.0);
  for (let i = 0; i < 14; i++) {
    const a = 0.5 + ((i + 0.5) / 14) * (TAU - 0.9);
    HL.cone(i % 2 ? 'goldGlow' : 'gold', 0.13, i % 2 ? 0.45 : 0.8, Math.cos(a) * 3.75, 9.6 + Math.sin(a) * 3.75, -1.9, 0, a - PI / 2, 4);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    HL.glyph('rune', i, 0.5, Math.cos(a) * 2.55, 9.6 + Math.sin(a) * 2.55, -1.9, 0, 0.05, 0.15, 0, a - PI / 2);
  }
  // ---------- 頭 ----------
  const H = R.joint('head', 0, 7.9, 0.3, 'body');
  H.box('stoneD', 1.6, 0.9, 1.6, 0, 8.0, 0.2, 0, 0, 0, 0.2);
  H.box('stone', 2.3, 2.2, 2.2, 0, 9.15, 0.4, 0, 0, 0, 0.22);
  H.box('stoneD', 2.5, 0.45, 0.6, 0, 9.7, 1.4, 0.15, 0, 0, 0.2); // 眉
  H.box('stone', 0.5, 0.75, 0.5, 0, 9.05, 1.6, 0, 0, 0, 0.25); // 鼻
  for (const s of [-1, 1]) H.box('stoneD', 0.3, 0.8, 0.7, s * 1.22, 9.1, 0.3, 0, 0, 0, 0.2); // 耳
  H.glyph('rune', 11, 0.38, 0, 10.0, 1.52, 0, 0.05, 0.16); // 額頭符文
  // 皇冠（金環 + 尖 + 冰晶 + 中間一粒符文寶石）
  H.box('gold', 2.45, 0.38, 2.35, 0, 10.15, 0.4, 0, 0, 0, 0.12);
  H.box('goldGlow', 2.47, 0.07, 2.37, 0, 10.02, 0.4, 0, 0, 0, 0.1);
  for (const [x, z, h] of [[-0.9, 1.55, 0.6], [-0.45, 1.58, 0.45], [0, 1.6, 0.85], [0.45, 1.58, 0.45], [0.9, 1.55, 0.6], [-1.2, 0.4, 0.5], [1.2, 0.4, 0.5], [0, -0.75, 0.5]]) H.cone('gold', 0.16, h, x, 10.34 + h / 2, z - 0.15, 0, 0, 4, PI / 4);
  for (const x of [-0.68, 0.68]) H.gem('crystal', 0.17, x, 10.65, 1.25, 2.4);
  H.gem('rune', 0.22, 0, 10.2, 1.62, 1.4);
  // 鬍鬚：石 + 冰晶，兩條金環辮
  H.box('stoneD', 2.1, 0.9, 0.8, 0, 8.3, 1.45, 0, 0, 0, 0.22);
  H.box('stoneD', 1.6, 0.8, 0.65, 0, 7.6, 1.62, 0.08, 0, 0, 0.22);
  H.box('stoneD', 0.9, 0.6, 0.55, 0, 7.05, 1.72, 0.12, 0, 0, 0.25);
  for (const s of [-1, 1]) {
    H.box('stoneD', 1.0, 0.32, 0.45, s * 0.55, 8.7, 1.72, 0, 0, s * -0.25, 0.3); // 鬚
    H.box('stoneD', 0.42, 1.1, 0.42, s * 0.85, 7.45, 1.62, 0, 0, s * -0.08, 0.25); // 辮
    H.box('gold', 0.52, 0.2, 0.52, s * 0.87, 7.0, 1.62, 0, 0, s * -0.08, 0.2);
    H.box('gold', 0.5, 0.16, 0.5, s * 0.84, 7.75, 1.62, 0, 0, s * -0.08, 0.2);
    H.gem('crystal', 0.16, s * 0.88, 6.72, 1.62, 2, PI, 0);
    H.gem('crystal', 0.15, s * 0.42, 7.3, 1.98, 2.2, 0.4, s * 0.3);
  }
  H.box('gold', 0.6, 0.16, 0.6, 0, 6.82, 1.74, 0.12, 0, 0, 0.2);
  H.gem('crystal', 0.2, 0, 6.5, 1.78, 2, PI, 0);
  H.cube('crack', 0.05, 0.4, 0.05, -0.75, 9.25, 1.52, 0, 0, -0.4);
  const E = R.joint('eyes', 0, 9.35, 1.52, 'head');
  for (const s of [-1, 1]) {
    E.box('stoneD', 0.62, 0.36, 0.1, s * 0.55, 9.35, 1.5, 0, 0, 0, 0.2);
    E.box('eye', 0.48, 0.22, 0.1, s * 0.55, 9.35, 1.55, 0, 0, s * -0.08, 0.3);
  }
  // ---------- 左手：揸拳叉住腰 ----------
  const AL = R.joint('armL', -2.9, 6.9, 0.2, 'body');
  AL.box('stone', 1.3, 2.4, 1.3, -3.3, 5.85, 0.25, 0, 0, -0.36, 0.22);
  AL.box('gold', 1.5, 0.42, 1.5, -3.36, 6.0, 0.25, 0, 0, -0.36, 0.15); // 臂環
  AL.glyph('rune', 5, 0.32, -3.35, 6.0, 1.02, 0, 0.05, 0.16, 0, -0.36);
  AL.box('stoneD', 1.25, 1.0, 1.25, -3.7, 4.8, 0.3, 0, 0, 0, 0.25); // 手踭
  AL.box('stone', 1.15, 1.9, 1.15, -3.0, 4.35, 0.55, 0, 0, 1.0, 0.22);
  AL.box('leather', 1.25, 1.0, 1.25, -2.8, 4.2, 0.6, 0, 0, 1.0, 0.12); // 護腕
  for (let i = 0; i < 3; i++) AL.gem('gold', 0.07, -2.95 + i * 0.25, 4.62 - i * 0.16, 1.24, 1, 0, 0, PI / 4);
  AL.box('stone', 1.2, 1.1, 1.25, -2.3, 3.85, 0.75, 0, 0, 0, 0.25); // 拳
  // ---------- 右手：揸鎚（IK：armR → fore → hammer）----------
  const AR = R.joint('armR', SH.x, SH.y, SH.z, 'root');
  AR.box('stoneD', 1.5, 1.3, 1.5, SH.x, SH.y - 0.3, SH.z, 0, 0, 0, 0.3); // 膊頭球
  AR.box('stone', 1.35, 2.5, 1.35, SH.x, SH.y - 1.25, SH.z, 0, 0, 0, 0.22);
  AR.box('gold', 1.55, 0.42, 1.55, SH.x, SH.y - 1.15, SH.z, 0, 0, 0, 0.15);
  AR.glyph('rune', 8, 0.32, SH.x, SH.y - 1.15, SH.z + 0.79, 0, 0.05, 0.16);
  AR.glyph('rune', 3, 0.32, SH.x + 0.79, SH.y - 1.15, SH.z, PI / 2, 0.05, 0.16);
  AR.cube('crack', 0.05, 0.6, 0.05, SH.x - 0.3, SH.y - 1.9, SH.z + 0.69, 0, 0, 0.4);
  const EY = SH.y - L1;
  const F = R.joint('fore', SH.x, EY, SH.z, 'armR');
  F.box('stoneD', 1.25, 1.0, 1.25, SH.x, EY, SH.z, 0, 0, 0, 0.3); // 手踭
  F.box('stone', 1.2, 2.0, 1.2, SH.x, EY - 1.0, SH.z, 0, 0, 0, 0.22);
  F.box('leather', 1.32, 1.1, 1.32, SH.x, EY - 1.15, SH.z, 0, 0, 0, 0.12);
  for (let i = 0; i < 3; i++) F.gem('gold', 0.07, SH.x - 0.3 + i * 0.3, EY - 1.15, SH.z + 0.68, 1, 0, 0, PI / 4);
  F.box('gold', 1.36, 0.16, 1.36, SH.x, EY - 0.58, SH.z, 0, 0, 0, 0.1);
  F.box('gold', 1.36, 0.16, 1.36, SH.x, EY - 1.72, SH.z, 0, 0, 0, 0.1);
  // 拳：手背喺柄上面，四隻手指沿住柄排（每隻由外面包落柄底），手指公由入面壓住
  const FY = EY - L2;
  F.box('stone', 1.2, 0.75, 1.3, SH.x, FY + 0.45, SH.z, 0, 0, 0, 0.25);
  for (let i = 0; i < 4; i++) {
    const z = SH.z - 0.48 + i * 0.32;
    F.box('stone', 0.42, 0.62, 0.3, SH.x + 0.42, FY + 0.02, z, 0, 0, 0, 0.3);
    F.box('stone', 0.62, 0.32, 0.3, SH.x + 0.08, FY - 0.32, z, 0, 0, 0, 0.3);
    F.box('stoneD', 0.08, 0.26, 0.26, SH.x + 0.64, FY + 0.18, z, 0, 0, 0, 0.3);
  }
  F.box('stone', 0.36, 0.36, 0.8, SH.x - 0.4, FY + 0.12, SH.z + 0.15, 0, 0, 0.3, 0.3); // 手指公
  // 鎚（原點 = 拳頭中間；柄沿 +z）
  const HM = R.joint('hammer', SH.x, FY, SH.z, 'fore');
  const hx = SH.x;
  const hy = FY;
  const hz = SH.z;
  HM.cyl('leatherD', 0.2, 0.2, 1.5, hx, hy, hz + 0.05, PI / 2, 0, 8); // 皮包柄
  HM.cyl('steel', 0.17, 0.17, LH - 0.5, hx, hy, hz + 0.8 + (LH - 0.5) / 2 - 0.3, PI / 2, 0, 8);
  for (const z of [-0.65, 0.75, 1.6, 2.3]) HM.cyl('gold', 0.23, 0.23, 0.14, hx, hy, hz + z, PI / 2, 0, 8);
  HM.gem('goldGlow', 0.3, hx, hy, hz - 0.95, 1.3, PI / 2); // 柄頭
  HM.cube('rune', 0.06, 0.06, 1.2, hx, hy + 0.17, hz + 1.5);
  // 鎚頭：鋼 + 金帶 + 金鎚面 + 兩邊符文 + 頂冰晶
  const z0 = hz + LH;
  HM.box('steel', 1.15, 1.9, 1.15, hx, hy, z0, 0, 0, 0, 0.12);
  HM.box('gold', 1.25, 0.26, 1.25, hx, hy + 0.5, z0, 0, 0, 0, 0.12);
  HM.box('gold', 1.25, 0.26, 1.25, hx, hy - 0.5, z0, 0, 0, 0, 0.12);
  HM.box('gold', 1.32, 0.16, 1.32, hx, hy - HH + 0.08, z0, 0, 0, 0, 0.1); // 鎚面
  HM.box('stoneD', 1.2, 0.06, 1.2, hx, hy - HH + 0.01, z0, 0, 0, 0, 0.1);
  for (const s of [-1, 1]) {
    HM.glyph('rune', s > 0 ? 9 : 4, 0.7, hx + s * 0.59, hy, z0, s * PI / 2, 0.05, 0.15);
    HM.box('gold', 0.06, 0.5, 0.5, hx + s * 0.6, hy, z0, 0, 0, 0, 0.2);
  }
  HM.glyph('rune', 11, 0.7, hx, hy, z0 + 0.59, 0, 0.05, 0.15);
  HM.glyph('rune', 2, 0.7, hx, hy, z0 - 0.59, PI, 0.05, 0.15);
  HM.gem('crystal', 0.35, hx, hy + 1.3, z0, 1.8);
  HM.gem('crystal', 0.2, hx + 0.3, hy + 1.1, z0 + 0.2, 1.8, 0.3, -0.4);
  HM.gem('crystal', 0.2, hx - 0.3, hy + 1.1, z0 - 0.2, 1.8, -0.3, 0.4);
  for (const s of [-1, 1]) HM.box('gold', 0.12, 0.7, 0.12, hx + s * 0.25, hy, z0 - 0.9, 0.5, 0, 0, 0.3); // 柄同鎚頭之間嘅金片

  const { root, J } = R.finish(mats, { shadow: false });
  const g = new THREE.Group();
  g.add(root);

  // ---------- IK ----------
  function solve(Fy, Fz, A) {
    let dy = Fy - SH.y;
    let dz = Fz - SH.z;
    let d = Math.hypot(dy, dz);
    const dMax = L1 + L2 - 0.02;
    const dMin = Math.abs(L1 - L2) + 0.05;
    if (d > dMax || d < dMin) {
      const k = Math.min(dMax, Math.max(dMin, d)) / (d || 1);
      dy *= k;
      dz *= k;
      d = Math.hypot(dy, dz);
    }
    const phi = Math.atan2(dz, -dy);
    const alpha = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const phi1 = phi - alpha;
    const ey = -L1 * Math.cos(phi1);
    const ez = L1 * Math.sin(phi1);
    const phi2 = Math.atan2(dz - ez, -(dy - ey));
    J.armR.rotation.x = -phi1;
    J.fore.rotation.x = phi1 - phi2;
    J.hammer.rotation.x = A + phi2;
  }
  // 打中嗰陣拳頭喺邊（由鐵錠頂倒計）
  const hcY = GIANT_STRIKE.y + HH * Math.cos(A_REST);
  const hcZ = GIANT_STRIKE.z + HH * Math.sin(A_REST);
  const F_REST = { y: hcY + LH * Math.sin(A_REST), z: hcZ - LH * Math.cos(A_REST) };
  const ease = (u) => u * u * (3 - 2 * u);
  return {
    g,
    J,
    mats,
    // lift 0 = 鎚面貼住鐵錠，1 = 舉到最高；look = 頭轉去邊（-1…1）
    pose(lift, time, look = 0) {
      const u = Math.max(0, Math.min(1.08, lift));
      const bulge = Math.sin(Math.min(1, u) * PI) * 2.3; // 行弧形（唔好穿過膊頭）
      const Fy = F_REST.y + (F_UP.y - F_REST.y) * u;
      const Fz = F_REST.z + (F_UP.z - F_REST.z) * u + bulge;
      solve(Fy, Fz, A_REST + (A_UP - A_REST) * ease(Math.min(1, u)) + Math.max(0, u - 1) * -1.2);
      const br = Math.sin(time * 1.4);
      J.body.position.y = J.body.userData.base.y + br * 0.04;
      J.body.rotation.x = -0.02 + u * -0.05;
      J.body.rotation.y = u * -0.08;
      J.head.rotation.y = look * 0.45 + Math.sin(time * 0.4) * 0.08;
      J.head.rotation.x = 0.1 - u * 0.12 + Math.sin(time * 0.7) * 0.03;
      J.armL.rotation.z = br * 0.02;
      J.halo.rotation.z = time * 0.12;
      J.eyes.scale.y = (time % 4.3) < 0.13 ? 0.12 : 1;
    },
    // 鎚面中間（giant.g 本地座標；要先 updateMatrixWorld）
    hitWorld(v) {
      return J.hammer.localToWorld(v.set(0, -HH, LH));
    },
  };
}
