// 💀 SHADOW REALM（Issue #21 留言，小朋友 2026-11-14）：跑步機／學生桌 Lv19 —— 最勁嗰級
//  「horrifying style」「no arch but spooky pirate claws will move」「change the treadmills tread colour and the handle」
//  「while running on track a phantom will spawn and it will give you a random boost for 1 min」
// 2026-11-29 重做（Issue #25：「please make the BEST TREADMILL AND IQ TABLE UPGRADE look better」）：
//  - 地上：兩級黑曜石八角台（血紅裂紋會一下下光）+ 兩圈會轉嘅發光符文圈 + 一圈細骷髏邊 + 貼地紫霧
//  - 兩隻巨型骷髏海盜爪：由地上裂開嘅黑石堆伸出嚟（紅色發光裂口），爛紅海盜袖 + 金邊 + 白花邊，
//    前臂兩條骨、一節節手指骨（會慢慢抓、突然「抓」一下），手指尖黑爪發紅光，兩隻手好似揸住個名牌；手腕有綠色鬼火
//  - 螢幕／黑板：肋骨框（兩邊彎彎肋骨）+ 頂部一條脊骨 + 大骷髏頭（三角海盜帽 + 骷髏骨頭徽、紅眼會發光、下巴會笑）
//    + 後面交叉骨 + 兩邊吊鐵鏈同綠色鬼燈籠
//  - 後面：幽靈海盜船桅杆 + 破爛黑帆（畫咗發紅光嘅骷髏，帆會隨風郁）+ 頂部海盜旗
//  - 頭頂：黑紫雷雲（入面一閃一閃）+ 紅色閃電劈落桅杆／爪
//  - 粒子：紅色火星升上去 + 綠色靈魂繞圈；前面一邊一個爆滿金幣嘅寶箱（發光）、一邊一個插咗落地嘅爛船錨 + 骷髏蠟燭
//  - 跑步帶血紅（會發光）、扶手骨白；學生桌烏木 + 暗紅黑板（hub.js applyTier 用 SHADOW_LOOK）
//  - 👻 幽靈：企喺 Lv19 機度練緊，每 SHADOW_PHANTOM_EVERY 秒由霧入面飄一隻出嚟飛向你，掂到你 = 隨機 1 分鐘 boost
// 效能：唔郁嘅零件全部焊埋（每隻物料一個 mesh）；冇 PointLight；粒子用 Points（一個 draw call）
// 數值（價錢、每秒幾多、幾耐出一隻幽靈）喺 src/data/balance.js 嘅 SHADOW_*

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHADOW_PHANTOM_EVERY, SHADOW_PHANTOM_SECONDS } from './data/balance.js';
import { addBoostFor, findBoost } from './boosts.js';
import { popup } from './hud.js';
import { play } from './sound.js';

const PI = Math.PI;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const glowMat = (color, k = 1) => M(color, { emissive: color, emissiveIntensity: k });
const additive = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });
const RED = 0xff1744;
const BONE = 0xe8dcc0;
const GHOST = 0x69f0ae;

function add(group, geometry, material, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  group.add(mesh);
  return mesh;
}
const tube = (pts, r, seg = 24, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p))), seg, r, rad, false);

// 焊埋：group 入面所有 mesh（連 sub-group）按物料焊成一個 mesh，放返落 parent（位置跟 group）
function bake(group, parent) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const m = new THREE.Matrix4();
  group.traverse((o) => {
    if (!o.isMesh) return;
    const key = `${o.material.uuid}|${o.castShadow}`;
    if (!buckets.has(key)) buckets.set(key, { material: o.material, castShadow: o.castShadow, list: [] });
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
    buckets.get(key).list.push(g);
  });
  const out = new THREE.Group();
  out.position.copy(group.position);
  out.quaternion.copy(group.quaternion);
  out.scale.copy(group.scale);
  for (const { material, castShadow, list } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    list.forEach((g) => g.dispose());
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  parent.add(out);
  return out;
}


// 會郁嘅零件：每個 pivot（Group）入面同一隻物料嘅 mesh 焊做一個（少啲 draw call，郁法唔變）
function mergeChildren(root) {
  const groups = [];
  root.traverse((o) => !o.isMesh && groups.push(o));
  for (const g of groups) {
    const buckets = new Map();
    for (const o of g.children) {
      if (!o.isMesh || o.children.length) continue;
      const key = `${o.material.uuid}|${o.castShadow}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(o);
    }
    for (const list of buckets.values()) {
      if (list.length < 2) continue;
      const geos = list.map((o) => {
        o.updateMatrix();
        const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
        if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
        return geo.applyMatrix4(o.matrix);
      });
      const mesh = new THREE.Mesh(mergeGeometries(geos), list[0].material);
      geos.forEach((x) => x.dispose());
      mesh.castShadow = list[0].castShadow;
      mesh.receiveShadow = true;
      list.forEach((o) => g.remove(o));
      g.add(mesh);
    }
  }
  return root;
}

// hub.js applyTier：Lv19 嘅跑步帶／扶手／書枱顏色
export const SHADOW_LOOK = { belt: 0x8b0000, beltGlow: 0x5a0000, grip: BONE, wood: 0x2a1a1a, board: 0x8a3a3a };

// ---- 紋理：黑色裂石 + 血紅裂紋 ----
let crackTex = null;
export function shadowTexture() {
  if (crackTex) return crackTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#141018';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(${40 + Math.random() * 30},${30 + Math.random() * 20},${45 + Math.random() * 30},0.6)`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 10, 4 + Math.random() * 10);
  }
  g.strokeStyle = '#ff1744';
  g.lineWidth = 2;
  let s = 11;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 6; i++) {
    let x = r() * 128;
    let y = r() * 128;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.5) * 30;
      y += (r() - 0.5) * 30;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  crackTex = new THREE.CanvasTexture(c);
  crackTex.colorSpace = THREE.SRGBColorSpace;
  crackTex.wrapS = crackTex.wrapT = THREE.RepeatWrapping;
  crackTex.magFilter = THREE.NearestFilter;
  return crackTex;
}

// ---- 紋理：符文圈（白色，用物料顏色染）----
let runeTex = null;
function runeTexture() {
  if (runeTex) return runeTex;
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const h = N / 2;
  g.translate(h, h);
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  g.lineCap = 'round';
  g.lineWidth = 6;
  for (const r of [h * 0.97, h * 0.74]) {
    g.beginPath();
    g.arc(0, 0, r, 0, PI * 2);
    g.stroke();
  }
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(0, 0, h * 0.92, 0, PI * 2);
  g.stroke();
  // 一粒粒符文（直線 + 斜線 + 細圈砌出嚟）
  let s = 7;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const n = 22;
  g.lineWidth = 5;
  for (let i = 0; i < n; i++) {
    g.save();
    g.rotate((i / n) * PI * 2);
    g.translate(0, -h * 0.835);
    const k = 15;
    g.beginPath();
    g.moveTo(0, -k);
    g.lineTo(0, k);
    const kind = Math.floor(r() * 5);
    if (kind === 0) { g.moveTo(0, -k); g.lineTo(k * 0.7, -k * 0.3); g.lineTo(0, k * 0.2); }
    if (kind === 1) { g.moveTo(-k * 0.7, -k * 0.6); g.lineTo(k * 0.7, k * 0.6); }
    if (kind === 2) { g.moveTo(-k * 0.6, 0); g.lineTo(k * 0.6, 0); g.moveTo(-k * 0.5, -k); g.lineTo(0, -k * 0.4); g.lineTo(k * 0.5, -k); }
    if (kind === 3) { g.moveTo(k * 0.6, -k); g.lineTo(-k * 0.2, 0); g.lineTo(k * 0.6, k); }
    if (kind === 4) { g.moveTo(-k * 0.6, k * 0.5); g.lineTo(0, -k * 0.2); g.lineTo(k * 0.6, k * 0.5); }
    g.stroke();
    if (r() < 0.4) { g.beginPath(); g.arc(0, -k - 7, 4, 0, PI * 2); g.fill(); }
    g.restore();
  }
  // 入面細細嘅骷髏骨頭圖案 ×4（唔用五角星）
  g.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate((i / 4) * PI * 2 + PI / 4);
    g.beginPath();
    g.moveTo(-h * 0.5, 0);
    g.lineTo(-h * 0.25, 0);
    g.stroke();
    g.beginPath();
    g.arc(-h * 0.58, 0, 8, 0, PI * 2);
    g.fill();
    g.restore();
  }
  runeTex = new THREE.CanvasTexture(c);
  runeTex.colorSpace = THREE.SRGBColorSpace;
  return runeTex;
}

// ---- 紋理：破爛黑帆（發紅光骷髏 + 交叉骨；透明窿 = 爛咗）----
let sailTex = null;
function sailTexture() {
  if (sailTex) return sailTex;
  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  // 布：深灰黑，有直紋同污漬
  g.fillStyle = '#1b1620';
  g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 16) {
    g.fillStyle = 'rgba(255,255,255,0.04)';
    g.fillRect(x, 0, 2, H);
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(${60 + Math.random() * 40},20,30,0.15)`;
    g.beginPath();
    g.arc(Math.random() * W, Math.random() * H, 6 + Math.random() * 18, 0, PI * 2);
    g.fill();
  }
  // 發光骷髏（紅色，喺 emissive 都用同一張圖）
  g.save();
  g.translate(W / 2, H * 0.46);
  g.shadowColor = '#ff1744';
  g.shadowBlur = 18;
  g.fillStyle = '#ff2a4a';
  g.beginPath();
  g.arc(0, -10, 40, 0, PI * 2);
  g.fill();
  g.fillRect(-24, 18, 48, 22);
  g.lineWidth = 14;
  g.strokeStyle = '#ff2a4a';
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-70, 50);
  g.lineTo(70, 100);
  g.moveTo(70, 50);
  g.lineTo(-70, 100);
  g.stroke();
  g.shadowBlur = 0;
  g.fillStyle = '#1b1620';
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.ellipse(sx * 15, -10, 11, 13, 0, 0, PI * 2);
    g.fill();
  }
  g.beginPath();
  g.moveTo(0, 6);
  g.lineTo(-6, 16);
  g.lineTo(6, 16);
  g.fill();
  for (let k = -2; k <= 2; k++) g.fillRect(k * 9 - 1.5, 24, 3, 14);
  g.restore();
  // 爛窿 + 爛邊（透明）
  g.globalCompositeOperation = 'destination-out';
  let s = 3;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 9; i++) {
    const x = r() * W;
    const y = r() * H;
    if (Math.hypot(x - W / 2, y - H * 0.5) < 80) continue;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) g.lineTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 30);
    g.fill();
  }
  g.beginPath(); // 下面爛布邊：一條條三角
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) g.lineTo(x, H - 10 - r() * 40), g.lineTo(x + 8, H);
  g.lineTo(W, H);
  g.fill();
  for (const sx of [0, W]) { // 兩邊少少爛
    g.beginPath();
    g.moveTo(sx, 0);
    for (let y = 0; y <= H; y += 20) g.lineTo(sx + (sx ? -1 : 1) * r() * 14, y);
    g.lineTo(sx, H);
    g.fill();
  }
  sailTex = new THREE.CanvasTexture(c);
  sailTex.colorSpace = THREE.SRGBColorSpace;
  return sailTex;
}

// ---- 圓形柔光點（粒子用）----
let dotTex = null;
function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

// ---- 💀 骷髏頭（三角海盜帽、紅眼、下巴會郁）----
function buildSkull(s = 1, hat = true) {
  const g = new THREE.Group();
  const bone = M(BONE, { roughness: 0.75 });
  const black = M(0x050505);
  const cranium = add(g, new THREE.SphereGeometry(0.42 * s, 20, 16), bone, 0, 0.02 * s, -0.02 * s);
  cranium.scale.set(1, 0.95, 1.02);
  add(g, new THREE.SphereGeometry(0.3 * s, 16, 12), bone, 0, -0.14 * s, 0.12 * s).scale.set(1.15, 0.8, 0.9); // 面頰
  for (const sx of [-1, 1]) add(g, new THREE.SphereGeometry(0.1 * s, 10, 8), bone, sx * 0.25 * s, -0.12 * s, 0.22 * s).scale.set(1, 0.7, 0.8); // 顴骨
  const eyes = [];
  const eyeMat = glowMat(RED, 3);
  for (const sx of [-1, 1]) {
    add(g, new THREE.SphereGeometry(0.13 * s, 12, 10), black, sx * 0.15 * s, 0.02 * s, 0.32 * s, false).scale.set(1, 1.05, 0.55);
    eyes.push(add(g, new THREE.SphereGeometry(0.055 * s, 10, 8), eyeMat, sx * 0.15 * s, 0.01 * s, 0.38 * s, false));
    add(g, new THREE.BoxGeometry(0.22 * s, 0.05 * s, 0.08 * s), bone, sx * 0.15 * s, 0.15 * s, 0.34 * s, false).rotation.z = sx * -0.25; // 眉骨（嬲嬲）
  }
  add(g, new THREE.ConeGeometry(0.06 * s, 0.13 * s, 3), black, 0, -0.13 * s, 0.38 * s, false).rotation.x = PI; // 鼻
  for (let k = -3; k <= 3; k++) add(g, new THREE.BoxGeometry(0.055 * s, 0.08 * s, 0.03 * s), bone, k * 0.062 * s, -0.27 * s, 0.33 * s - Math.abs(k) * 0.012 * s, false); // 上排牙
  // 下巴（pivot：耳仔位）
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.2 * s, 0);
  g.add(jaw);
  add(jaw, new THREE.BoxGeometry(0.46 * s, 0.12 * s, 0.36 * s), bone, 0, -0.14 * s, 0.1 * s);
  for (let k = -3; k <= 3; k++) add(jaw, new THREE.BoxGeometry(0.05 * s, 0.07 * s, 0.03 * s), bone, k * 0.058 * s, -0.06 * s, 0.27 * s - Math.abs(k) * 0.012 * s, false);
  if (hat) {
    const hatMat = M(0x141014, { roughness: 0.85 });
    const goldM = M(0xd4a62a, { metalness: 0.85, roughness: 0.3, emissive: 0x3a2600, emissiveIntensity: 0.4 });
    add(g, new THREE.SphereGeometry(0.42 * s, 18, 8, 0, PI * 2, 0, PI / 2), hatMat, 0, 0.26 * s, -0.02 * s).scale.y = 0.7;
    // 三角海盜帽：三邊向上摺嘅帽邊（兩個角喺前面兩邊）
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * PI * 2 + PI / 2;
      const flap = new THREE.Group();
      flap.position.set(Math.cos(a) * 0.36 * s, 0.3 * s, Math.sin(a) * 0.36 * s - 0.02 * s);
      flap.rotation.y = -a + PI / 2;
      g.add(flap);
      add(flap, new THREE.BoxGeometry(0.86 * s, 0.34 * s, 0.05 * s), hatMat, 0, 0.12 * s, 0).rotation.x = -0.35;
      add(flap, new THREE.BoxGeometry(0.88 * s, 0.04 * s, 0.065 * s), goldM, 0, 0.28 * s, -0.055 * s, false).rotation.x = -0.35;
    }
    // 帽前面細細骷髏 + 交叉骨徽（白色）
    const white = M(0xf5f0e0, { emissive: 0x332a20, emissiveIntensity: 0.5 });
    add(g, new THREE.SphereGeometry(0.07 * s, 10, 8), white, 0, 0.46 * s, 0.4 * s, false).scale.z = 0.4;
    for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.24 * s, 0.03 * s, 0.02 * s), white, 0, 0.39 * s, 0.4 * s, false).rotation.z = sx * 0.6;
    // 紅色羽毛（插喺帽側）
    const plume = add(g, new THREE.ConeGeometry(0.07 * s, 0.7 * s, 6), M(0xb71c1c, { emissive: 0x5a0000, emissiveIntensity: 0.6 }), 0.36 * s, 0.62 * s, -0.15 * s);
    plume.rotation.z = -0.7;
  }
  mergeChildren(g);
  g.userData = { eyes: [eyeMat], jaw };
  return g;
}

// ---- 🦴 巨型骷髏海盜爪（由地上裂開嘅黑石堆伸出嚟；正面 +z；side = 1 右手、-1 左手）----
function buildClaw(side, mats) {
  const root = new THREE.Group();
  const { bone, coat, coatDark, gold, lace, claw, rock, crackGlow } = mats;
  // 地上：一堆黑曜石碎（尖尖嘅）+ 紅光裂口
  const base = new THREE.Group();
  root.add(base);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2 + side;
    const h = 0.5 + ((k * 37) % 5) * 0.12;
    const sh = add(base, new THREE.ConeGeometry(0.28, h, 5), rock, Math.cos(a) * 0.72, h / 2 - 0.05, Math.sin(a) * 0.72);
    sh.rotation.set(Math.sin(a) * 0.45, k, -Math.cos(a) * 0.45);
  }
  // 爛海盜袖：喇叭形（Lathe）+ 金邊 + 白花邊 + 金鈕
  const sleeve = new THREE.LatheGeometry([[0.62, 0], [0.56, 0.25], [0.46, 0.7], [0.42, 1.05], [0.47, 1.25]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  add(base, sleeve, coat, 0, 0, 0).material.side = THREE.DoubleSide;
  add(base, new THREE.TorusGeometry(0.47, 0.07, 8, 18), gold, 0, 1.24, 0).rotation.x = PI / 2;
  add(base, new THREE.CylinderGeometry(0.52, 0.42, 0.18, 14, 1, true), lace, 0, 1.37, 0).material.side = THREE.DoubleSide;
  add(base, new THREE.TorusGeometry(0.5, 0.05, 6, 18), gold, 0, 0.32, 0).rotation.x = PI / 2;
  for (let k = 0; k < 3; k++) add(base, new THREE.SphereGeometry(0.07, 8, 6), gold, 0, 0.5 + k * 0.24, 0.47 - k * 0.015, false);
  for (let k = 0; k < 6; k++) { // 爛布條
    const a = (k / 6) * PI * 2 + 0.3;
    const rag = add(base, new THREE.BoxGeometry(0.16, 0.42, 0.03), coatDark, Math.cos(a) * 0.6, 0.12, Math.sin(a) * 0.6, false);
    rag.rotation.set(Math.sin(a) * 0.3, -a + PI / 2, 0);
  }
  // 前臂：兩條骨（兩頭有骨節）
  const arm = new THREE.Group();
  arm.position.y = 1.3;
  root.add(arm);
  for (const sx of [-1, 1]) {
    add(arm, new THREE.CylinderGeometry(0.1, 0.12, 1.5, 8), bone, sx * 0.14, 0.75, 0);
    add(arm, new THREE.SphereGeometry(0.16, 10, 8), bone, sx * 0.14, 1.5, 0, false);
  }
  // 手腕 + 手掌骨（pivot：手腕）
  const wrist = new THREE.Group();
  wrist.position.y = 1.55;
  arm.add(wrist);
  for (let k = 0; k < 5; k++) add(wrist, new THREE.SphereGeometry(0.1, 8, 6), bone, (k - 2) * 0.1, 0.08 + (k % 2) * 0.08, 0.02, false); // 腕骨
  // 四隻手指：掌骨（扇形散開）+ 3 節指骨 + 黑爪
  const fingers = [];
  for (let f = 0; f < 4; f++) {
    const fx = (f - 1.5) * 0.17;
    const spread = (f - 1.5) * -0.13;
    const meta = new THREE.Group();
    meta.position.set(fx * 0.5, 0.12, 0);
    meta.rotation.z = spread;
    wrist.add(meta);
    add(meta, new THREE.CylinderGeometry(0.06, 0.07, 0.62, 6), bone, 0, 0.31, 0);
    let parent = meta;
    const segs = [];
    for (let k = 0; k < 3; k++) {
      const seg = new THREE.Group();
      const len = [0.48, 0.38, 0.3][k];
      seg.position.y = k === 0 ? 0.64 : [0.48, 0.38][k - 1];
      parent.add(seg);
      add(seg, new THREE.SphereGeometry(0.095 - k * 0.01, 8, 6), bone, 0, 0, 0, false); // 骨節
      add(seg, new THREE.CylinderGeometry(0.058 - k * 0.008, 0.066 - k * 0.008, len, 6), bone, 0, len / 2, 0);
      if (k === 2) {
        const c = add(seg, new THREE.ConeGeometry(0.07, 0.4, 6), claw, 0, len + 0.15, 0.04);
        c.rotation.x = 0.35;
        add(seg, new THREE.ConeGeometry(0.03, 0.12, 6), crackGlow, 0, len + 0.26, 0.09, false).rotation.x = 0.35; // 爪尖紅光
      }
      segs.push(seg);
      parent = seg;
    }
    if (f === 1 && side > 0) add(segs[0], new THREE.TorusGeometry(0.075, 0.03, 6, 14), gold, 0, 0.16, 0, false).rotation.x = PI / 2; // 金戒指
    fingers.push(segs);
  }
  // 拇指
  const thumb = new THREE.Group();
  thumb.position.set(side * -0.3, 0.12, 0.05);
  thumb.rotation.z = side * 0.95;
  wrist.add(thumb);
  add(thumb, new THREE.CylinderGeometry(0.05, 0.06, 0.45, 6), bone, 0, 0.22, 0);
  add(thumb, new THREE.SphereGeometry(0.07, 8, 6), bone, 0, 0.46, 0, false);
  add(thumb, new THREE.ConeGeometry(0.05, 0.3, 6), claw, 0, 0.62, 0.02);
  root.userData = { base, arm, wrist, fingers, thumb };
  return mergeChildren(root);
}

// 骷髏蠟燭（3 支高矮唔同，有蠟淚）
function candleCluster(group, x, z, wax, flames, flameMat, rot = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  group.add(g);
  for (const [dx, dz, h] of [[0, 0, 0.7], [0.22, 0.12, 0.45], [-0.18, 0.16, 0.32]]) {
    add(g, new THREE.CylinderGeometry(0.075, 0.085, h, 8), wax, dx, h / 2, dz);
    add(g, new THREE.SphereGeometry(0.05, 6, 4), wax, dx + 0.06, h - 0.08, dz + 0.04, false).scale.y = 1.8; // 蠟淚
    flames.push({ x: x + dx * Math.cos(rot) + dz * Math.sin(rot), y: h + 0.1, z: z - dx * Math.sin(rot) + dz * Math.cos(rot) });
  }
  return g;
}

// ---- 螢幕框：肋骨 + 脊骨 + 大骷髏 + 交叉骨 + 鐵鏈鬼燈籠 ----
function buildRibFrame(group, stat, mats, { cy, z, w, h }) {
  const { bone, iron, gold } = mats;
  const W = w / 2;
  const H = h / 2;
  // 深色鐵框 + 金鉚釘（焊埋）
  for (const [x, y, ww, hh] of [[0, H, w + 0.36, 0.22], [0, -H, w + 0.36, 0.22], [-W, 0, 0.22, h + 0.3], [W, 0, 0.22, h + 0.3]]) add(stat, new THREE.BoxGeometry(ww, hh, 0.24), iron, x, cy + y, z);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(stat, new THREE.SphereGeometry(0.09, 8, 6), gold, sx * W, cy + sy * H, z + 0.13, false);
  // 兩邊彎彎肋骨（由框後面彎出嚟、尖頭向前）
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const y = cy + H - 0.3 - k * (h - 0.4) / 3.4;
    const out = 0.55 + Math.sin((k / 3) * PI) * 0.25;
    add(stat, tube([[s * (W - 0.05), y, z - 0.15], [s * (W + out * 0.7), y + 0.12, z - 0.05], [s * (W + out), y - 0.05, z + 0.3], [s * (W + out * 0.75), y - 0.28, z + 0.72]], 0.065, 16, 6), bone, 0, 0, 0);
  }
  // 頂：一條脊骨（一節節 + 向上嘅骨刺）
  const n = Math.round(w / 0.32);
  for (let k = 0; k <= n; k++) {
    const x = -W + (k / n) * w;
    add(stat, new THREE.CylinderGeometry(0.13, 0.13, 0.2, 10), bone, x, cy + H + 0.12, z + 0.05).rotation.z = PI / 2;
    const sp = add(stat, new THREE.ConeGeometry(0.06, 0.32 + (k % 2) * 0.14, 5), bone, x, cy + H + 0.38 + (k % 2) * 0.07, z + 0.02);
    sp.rotation.z = (x / W) * -0.35;
  }
  // 下面一排細骨刺向下
  for (let k = 0; k < 6; k++) {
    const x = -W + ((k + 0.5) / 6) * w;
    add(stat, new THREE.ConeGeometry(0.05, 0.3, 5), bone, x, cy - H - 0.24, z + 0.05).rotation.z = PI;
  }
  // 後面交叉大骨（skull 後面）
  for (const s of [-1, 1]) {
    const b = new THREE.Group();
    b.position.set(0, cy + H + 0.75, z - 0.2);
    b.rotation.z = s * 0.75;
    stat.add(b);
    add(b, new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8), bone, 0, 0, 0).rotation.z = PI / 2;
    for (const e of [-1, 1]) for (const d of [-1, 1]) add(b, new THREE.SphereGeometry(0.12, 8, 6), bone, e * 1.12, d * 0.08, 0);
  }
  // 大骷髏（會郁，唔焊）
  const skull = buildSkull(1.35);
  skull.position.set(0, cy + H + 0.75, z + 0.25);
  group.add(skull);
  // 兩邊吊鐵鏈 + 綠色鬼燈籠（會搖）
  const chainMat = M(0x5d5d5d, { metalness: 0.9, roughness: 0.4 });
  const lanternGlow = glowMat(GHOST, 2.6);
  const chains = [];
  for (const s of [-1, 1]) {
    const chain = new THREE.Group();
    chain.position.set(s * (W + 0.05), cy + H - 0.05, z + 0.3);
    group.add(chain);
    for (let k = 0; k < 6; k++) {
      const link = add(chain, new THREE.TorusGeometry(0.065, 0.02, 6, 10), chainMat, 0, -0.1 - k * 0.11, 0, false);
      link.rotation.y = k % 2 ? PI / 2 : 0;
    }
    const L = new THREE.Group();
    L.position.y = -0.85;
    chain.add(L);
    add(L, new THREE.CylinderGeometry(0.06, 0.16, 0.1, 6), iron, 0, 0.18, 0, false);
    add(L, new THREE.CylinderGeometry(0.13, 0.13, 0.28, 6, 1, true), M(0x2a2a2a, { wireframe: true }), 0, 0, 0, false);
    add(L, new THREE.SphereGeometry(0.08, 10, 8), lanternGlow, 0, 0, 0, false);
    add(L, new THREE.CylinderGeometry(0.16, 0.12, 0.08, 6), iron, 0, -0.17, 0, false);
    add(L, new THREE.SphereGeometry(0.24, 12, 8), additive(GHOST, 0.08), 0, 0, 0, false);
    chains.push(mergeChildren(chain));
  }
  return { skull, chains, lanternGlow };
}

// ---- ⛵ 幽靈船桅杆 + 破帆 + 海盜旗 ----
function buildMast(group, stat, mats, { z, top = 9.6 }) {
  const { wood, iron, rope } = mats;
  add(stat, new THREE.CylinderGeometry(0.13, 0.2, top, 10), wood, 0, top / 2, z);
  add(stat, new THREE.CylinderGeometry(0.09, 0.09, 5.2, 8), wood, 0, top - 2.0, z + 0.12).rotation.z = PI / 2; // 上面橫杆
  add(stat, new THREE.CylinderGeometry(0.08, 0.08, 4.4, 8), wood, 0, top - 5.1, z + 0.12).rotation.z = PI / 2; // 下面橫杆
  for (const s of [-1, 1]) add(stat, new THREE.SphereGeometry(0.11, 8, 6), iron, s * 2.6, top - 2.0, z + 0.12);
  // 瞭望台（細細個桶）
  add(stat, new THREE.CylinderGeometry(0.45, 0.35, 0.4, 12, 1, true), wood, 0, top - 1.2, z).material.side = THREE.DoubleSide;
  add(stat, new THREE.TorusGeometry(0.45, 0.04, 6, 16), iron, 0, top - 1.0, z).rotation.x = PI / 2;
  // 繩（由橫杆兩頭斜落地）
  for (const s of [-1, 1]) add(stat, tube([[s * 2.55, top - 2.0, z + 0.12], [s * 3.4, top * 0.45, z - 0.2], [s * 3.9, 0.1, z - 0.4]], 0.02, 10, 4), rope, 0, 0, 0, false);
  // 破帆（可以郁：每格郁 vertex）
  const sailGeo = new THREE.PlaneGeometry(4.9, 2.9, 10, 6);
  const sailMat = new THREE.MeshStandardMaterial({ map: sailTexture(), emissiveMap: sailTexture(), emissive: 0xffffff, emissiveIntensity: 0.55, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 });
  const sail = add(group, sailGeo, sailMat, 0, top - 3.55, z + 0.2, false);
  sail.userData.base = Float32Array.from(sailGeo.attributes.position.array);
  // 海盜旗（頂）
  const flagTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 80;
    const g = c.getContext('2d');
    g.fillStyle = '#0d0d0d';
    g.fillRect(0, 0, 128, 80);
    g.fillStyle = '#f2ede0';
    g.beginPath();
    g.arc(64, 34, 16, 0, PI * 2);
    g.fill();
    g.fillRect(55, 44, 18, 10);
    g.strokeStyle = '#f2ede0';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(36, 54); g.lineTo(92, 72); g.moveTo(92, 54); g.lineTo(36, 72);
    g.stroke();
    g.fillStyle = '#0d0d0d';
    g.beginPath(); g.arc(58, 33, 5, 0, PI * 2); g.arc(70, 33, 5, 0, PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const flagGeo = new THREE.PlaneGeometry(1.5, 0.95, 8, 2).translate(0.75, 0, 0);
  const flag = add(group, flagGeo, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 1 }), 0.1, top - 0.3, z, false);
  flag.userData.base = Float32Array.from(flagGeo.attributes.position.array);
  return { sail, flag };
}

// ---- 💰 寶箱（爆滿金幣，蓋打開）----
function buildChest(stat, mats, x, z, rot) {
  const { wood, iron, goldCoin } = mats;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  stat.add(g);
  add(g, new THREE.BoxGeometry(0.9, 0.5, 0.6), wood, 0, 0.25, 0);
  for (const sx of [-0.35, 0.35]) add(g, new THREE.BoxGeometry(0.06, 0.52, 0.62), iron, sx, 0.25, 0);
  add(g, new THREE.BoxGeometry(0.14, 0.16, 0.05), goldCoin, 0, 0.36, 0.31);
  const lid = new THREE.Group();
  lid.position.set(0, 0.5, -0.3);
  lid.rotation.x = -1.1;
  g.add(lid);
  add(lid, new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12, 1, false, 0, PI), wood, 0, 0, 0.3).rotation.z = PI / 2;
  // 金幣堆（凸出嚟）+ 散落地上
  add(g, new THREE.SphereGeometry(0.42, 14, 8, 0, PI * 2, 0, PI / 2), goldCoin, 0, 0.45, 0).scale.set(1, 0.45, 0.68);
  for (let k = 0; k < 9; k++) {
    const c = add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10), goldCoin, -0.5 + ((k * 37) % 10) / 9, 0.02 + (k % 3) * 0.015, 0.4 + ((k * 13) % 5) * 0.08);
    c.rotation.set((k % 3) * 0.2, k, (k % 2) * 0.3);
  }
  add(g, new THREE.OctahedronGeometry(0.09), M(0xff1744, { emissive: 0xd50000, emissiveIntensity: 1.4, flatShading: true }), 0.15, 0.62, 0.05);
  add(g, new THREE.OctahedronGeometry(0.08), M(0x69f0ae, { emissive: 0x00c853, emissiveIntensity: 1.4, flatShading: true }), -0.18, 0.6, -0.02);
  return g;
}

// ---- ⚓ 爛船錨（插咗落地）----
function buildAnchor(stat, mats, x, z, rot) {
  const { iron } = mats;
  const g = new THREE.Group();
  g.position.set(x, -0.15, z);
  g.rotation.set(0, rot, 0.28);
  stat.add(g);
  add(g, new THREE.CylinderGeometry(0.09, 0.09, 1.9, 8), iron, 0, 0.95, 0);
  add(g, new THREE.TorusGeometry(0.17, 0.05, 8, 16), iron, 0, 2.02, 0);
  add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), iron, 0, 1.6, 0).rotation.z = PI / 2;
  add(g, new THREE.TorusGeometry(0.55, 0.08, 8, 20, PI), iron, 0, 0.55, 0).rotation.z = PI;
  for (const s of [-1, 1]) add(g, new THREE.ConeGeometry(0.13, 0.32, 4), iron, s * 0.55, 0.62, 0).rotation.z = s * 0.4;
  return g;
}

// ================= 跑步機／學生桌 Lv19 =================
export function buildShadowTier(group, kind = 'treadmill') {
  const table = kind === 'table';
  const GZ = table ? -2.6 : -3.3;
  const crack = M(0xffffff, { map: shadowTexture(), emissiveMap: shadowTexture(), emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.85 });
  const mats = {
    bone: M(BONE, { roughness: 0.7 }),
    coat: M(0x6a0d1a, { roughness: 0.85 }),
    coatDark: M(0x3d060d, { roughness: 0.9 }),
    gold: M(0xd4a62a, { metalness: 0.85, roughness: 0.3, emissive: 0x3a2600, emissiveIntensity: 0.4 }),
    lace: M(0xf2ede0, { roughness: 1 }),
    claw: M(0x161012, { roughness: 0.3, metalness: 0.3 }),
    rock: M(0x1c1620, { roughness: 0.5, metalness: 0.3, flatShading: true }),
    crackGlow: glowMat(RED, 3),
    iron: M(0x2b2b30, { metalness: 0.8, roughness: 0.45 }),
    wood: M(0x2a1d18, { roughness: 0.95 }),
    rope: M(0x5d4a36, { roughness: 1 }),
    goldCoin: M(0xffc107, { metalness: 0.9, roughness: 0.25, emissive: 0x8a5a00, emissiveIntensity: 0.7 }),
    wax: M(0xe0d6b8, { roughness: 0.9 }),
  };
  const stat = new THREE.Group(); // 唔郁嘅：最後焊埋

  // ---- 地上：兩級黑曜石八角台 + 紅色發光邊 ----
  const pad1 = add(stat, new THREE.CylinderGeometry(3.75, 3.95, 0.16, 8), crack, 0, 0.08, -0.5);
  pad1.rotation.y = PI / 8;
  const pad2 = add(stat, new THREE.CylinderGeometry(3.35, 3.5, 0.12, 8), crack, 0, 0.22, -0.5);
  pad2.rotation.y = PI / 8;
  const edge = add(stat, new THREE.TorusGeometry(3.95, 0.035, 4, 8), mats.crackGlow, 0, 0.05, -0.5, false);
  edge.rotation.set(PI / 2, 0, PI / 8);
  // 一圈細骷髏（台邊）
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * PI * 2;
    if (Math.sin(a) > 0.55 && Math.abs(Math.cos(a)) < 0.55) continue; // 前面（跑步機入口）留空
    const sk = add(stat, new THREE.SphereGeometry(0.13, 10, 8), mats.bone, Math.cos(a) * 3.62, 0.27, -0.5 + Math.sin(a) * 3.62);
    sk.scale.set(1, 0.85, 1);
    add(stat, new THREE.SphereGeometry(0.035, 6, 4), mats.crackGlow, Math.cos(a) * 3.62 + Math.cos(a + 1.3) * 0.0, 0.29, -0.5 + Math.sin(a) * 3.74, false);
  }
  // 符文圈（兩圈，反方向轉）
  const runeA = add(group, new THREE.CircleGeometry(3.3, 64), additive(RED, 0.75, { map: runeTexture() }), 0, 0.3, -0.5, false);
  runeA.rotation.x = -PI / 2;
  const runeB = add(group, new THREE.CircleGeometry(2.05, 48), additive(0xb388ff, 0.45, { map: runeTexture() }), 0, 0.31, -0.5, false);
  runeB.rotation.x = -PI / 2;
  runeA.renderOrder = runeB.renderOrder = 2;

  // ---- 兩隻巨型骷髏海盜爪（揸住個名牌）----
  const clawZ = GZ + 0.55;
  const claws = [-1, 1].map((s) => {
    const c = buildClaw(s, mats);
    c.position.set(s * 3.45, 0, clawZ);
    c.scale.setScalar(table ? 1.3 : 1.5);
    c.rotation.set(0.05, -s * 0.45, s * 0.22);
    c.userData.baseRot = c.rotation.clone();
    group.add(c);
    // 地上紅光裂口
    const glow = add(group, new THREE.CircleGeometry(1.25, 24), additive(RED, 0.55, { map: dotTexture() }), s * 3.35, 0.32, clawZ, false);
    glow.rotation.x = -PI / 2;
    return c;
  });

  // ---- 螢幕框（肋骨 + 大骷髏）----
  const frame = table
    ? buildRibFrame(group, stat, mats, { cy: 2.35, z: -1.56, w: 3.9, h: 2.4 })
    : buildRibFrame(group, stat, mats, { cy: 3.35, z: -2.82, w: 3.5, h: 2.2 });

  // ---- 後面：幽靈船桅杆 + 破帆 ----
  const top = table ? 12.1 : 13.0;
  const mast = buildMast(group, stat, mats, { z: GZ - 0.9, top });

  // ---- 前面：寶箱 + 船錨 + 骷髏蠟燭 ----
  buildChest(stat, mats, -3.0, 2.0, 0.5);
  buildAnchor(stat, mats, 3.15, 1.9, -0.4);
  const flameSpots = [];
  for (const [x, z, r] of [[-2.25, 2.75, 0.3], [2.3, 2.75, -0.3], [-3.6, -2.2, 0.8], [3.6, -2.2, -0.8]]) {
    candleCluster(stat, x, z, mats.wax, flameSpots, null, r);
    const sk = buildSkull(0.26, false);
    sk.position.set(x + (x > 0 ? -0.32 : 0.32), 0.24, z + 0.12);
    sk.rotation.y = x > 0 ? -0.5 : 0.5;
    stat.add(sk);
  }
  const flameGeo = new THREE.ConeGeometry(0.06, 0.2, 8);
  const flameMat = glowMat(GHOST, 2.8);
  const flames = flameSpots.map((p) => add(group, flameGeo, flameMat, p.x, p.y, p.z, false));

  // ---- 頭頂：黑紫雷雲 + 紅閃電 ----
  const cloud = new THREE.Group();
  cloud.position.set(0, top + 1.2, GZ - 0.4);
  group.add(cloud);
  const cloudMat = M(0x241a2c, { roughness: 1, flatShading: true, emissive: 0x12001c, emissiveIntensity: 1 });
  const cloudStat = new THREE.Group();
  for (let k = 0; k < 18; k++) {
    const a = k * 2.4;
    const r = (k % 5) * 0.55;
    add(cloudStat, new THREE.IcosahedronGeometry(0.7 + ((k * 7) % 5) * 0.14, 1), cloudMat, Math.cos(a) * r * 1.5, Math.sin(k * 1.7) * 0.2 + (k % 3) * 0.1, Math.sin(a) * r * 0.7, false);
  }
  cloudStat.scale.set(1, 0.55, 1);
  cloud.add(cloudStat);
  const underGlow = add(cloud, new THREE.CircleGeometry(3.2, 32), additive(0xd500f9, 0.25, { map: dotTexture() }), 0, -0.45, 0, false);
  underGlow.rotation.x = PI / 2;
  // 閃電：一條條細方塊（每次閃重新砌）
  const boltMat = glowMat(0xff5c7a, 5);
  const boltGeo = new THREE.BoxGeometry(1, 1, 1);
  const bolt = new THREE.Group();
  for (let k = 0; k < 9; k++) {
    const seg = new THREE.Group();
    add(seg, boltGeo, boltMat, 0, 0, 0, false);
    bolt.add(seg);
  }
  group.add(bolt);
  bolt.visible = false;
  const boltTargets = [V3(0, top, GZ - 0.9), V3(-2.4, table ? 5.6 : 6.4, clawZ + 0.5), V3(2.4, table ? 5.6 : 6.4, clawZ + 0.5)];

  // ---- 粒子：紅色火星升上去 + 綠色靈魂繞圈 + 貼地紫霧 ----
  const NE = 46;
  const NS = 18;
  const N = NE + NS;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const seeds = Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random()]);
  const cA = new THREE.Color(0xff3d00);
  const cB = new THREE.Color(0xff1744);
  const cG = new THREE.Color(GHOST);
  for (let i = 0; i < N; i++) (i < NE ? (i % 2 ? cA : cB) : cG).toArray(col, i * 3);
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  pgeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const motes = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.24, map: dotTexture(), vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  motes.frustumCulled = false;
  group.add(motes);
  const NF = 16;
  const fpos = new Float32Array(NF * 3);
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3).setUsage(THREE.DynamicDrawUsage));
  const fog = new THREE.Points(fgeo, new THREE.PointsMaterial({ size: 2.6, map: dotTexture(), color: 0x6a1b9a, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
  fog.frustumCulled = false;
  group.add(fog);

  const baked = bake(stat, group);
  group.userData = { runeA, runeB, claws, frame, mast, flames, cloud, cloudMat, underGlow, bolt, boltTargets, boltSeed: -1, motes, seeds, NE, fog, GZ, baked, goldCoin: mats.goldCoin, crackGlow: mats.crackGlow };
}

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const _dir = new THREE.Vector3();
// 砌一條閃電：由雲底去 target（彎彎曲曲 9 段）
function shapeBolt(bolt, from, to, seed) {
  let s = seed * 9301 + 7;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const n = bolt.children.length;
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const p = from.clone().lerp(to, t);
    if (k > 0 && k < n) {
      p.x += (r() - 0.5) * 0.9;
      p.z += (r() - 0.5) * 0.5;
    }
    pts.push(p);
  }
  bolt.children.forEach((c, k) => {
    const a = pts[k];
    const b = pts[k + 1];
    const len = a.distanceTo(b);
    c.position.copy(a).add(b).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(Z_AXIS, _dir.subVectors(b, a).normalize());
    c.children[0].scale.set(0.09, 0.09, len);
  });
}

const _from = new THREE.Vector3();
export function animateShadowTier(group, station, time) {
  const u = group.userData;
  station.baseMat.emissiveIntensity = 0.35 + Math.max(0, Math.sin(time * 1.7)) * 0.4; // 紅裂紋一下下光
  u.crackGlow.emissiveIntensity = 2.2 + Math.max(0, Math.sin(time * 1.7)) * 2;
  u.runeA.rotation.z = time * 0.18;
  u.runeB.rotation.z = -time * 0.35;
  u.runeA.material.opacity = 0.55 + Math.sin(time * 2.2) * 0.2;
  u.goldCoin.emissiveIntensity = 0.5 + Math.abs(Math.sin(time * 2.5)) * 0.5;
  // 爪：手指慢慢抓埋、放開；每 ~6 秒「抓」一下快啲；成隻手慢慢擺
  u.claws.forEach((c, ci) => {
    const { arm, wrist, fingers, thumb } = c.userData;
    const t = time + ci * 1.7;
    const snap = Math.max(0, Math.sin(t * 1.05)) ** 6; // 突然抓
    const curl = 0.18 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.7)) + snap * 0.55;
    fingers.forEach((segs, f) => segs.forEach((seg, k) => (seg.rotation.x = curl * (0.7 + k * 0.25) * (0.9 + f * 0.06))));
    thumb.rotation.x = curl * 0.6;
    wrist.rotation.set(-0.25 + Math.sin(t * 0.5) * 0.12 - snap * 0.3, Math.sin(t * 0.3) * 0.25, Math.sin(t * 0.6) * 0.1);
    arm.rotation.set(Math.sin(t * 0.4) * 0.06 + snap * 0.08, 0, Math.sin(t * 0.45) * 0.05);
    c.rotation.z = c.userData.baseRot.z + Math.sin(t * 0.45) * 0.04;
  });
  // 大骷髏：紅眼一閃一閃 + 下巴笑（開合）+ 少少擰頭
  const sk = u.frame.skull.userData;
  sk.eyes[0].emissiveIntensity = 1.5 + Math.max(0, Math.sin(time * 3)) * 3;
  const laugh = (time % 7) < 1.4 ? Math.abs(Math.sin(time * 14)) : 0;
  sk.jaw.rotation.x = 0.06 + laugh * 0.32;
  u.frame.skull.rotation.z = Math.sin(time * 0.8) * 0.06;
  u.frame.skull.rotation.y = Math.sin(time * 0.37) * 0.15;
  u.frame.chains.forEach((ch, i) => (ch.rotation.z = Math.sin(time * 1.4 + i) * 0.14));
  u.frame.lanternGlow.emissiveIntensity = 1.3 + Math.sin(time * 6) * 0.4 + Math.sin(time * 17) * 0.2;
  u.flames.forEach((f, i) => f.scale.set(1, 0.8 + Math.abs(Math.sin(time * 9 + i * 2)) * 0.5, 1));
  // 帆同旗：隨風郁
  const sail = u.mast.sail;
  const sp = sail.geometry.attributes.position;
  const sb = sail.userData.base;
  for (let i = 0; i < sp.count; i++) {
    const x = sb[i * 3];
    const y = sb[i * 3 + 1];
    const k = (1.45 - y) / 2.9; // 0 頂 → 1 底
    sp.array[i * 3 + 2] = sb[i * 3 + 2] + (0.35 + 0.25 * Math.sin(time * 1.3 + x * 0.8)) * k * (1 - (x / 2.45) ** 2) + Math.sin(time * 3 + x * 2 + y) * 0.05 * k;
  }
  sp.needsUpdate = true;
  const flag = u.mast.flag;
  const fp = flag.geometry.attributes.position;
  const fb = flag.userData.base;
  for (let i = 0; i < fp.count; i++) {
    const x = fb[i * 3];
    fp.array[i * 3 + 2] = Math.sin(time * 5 - x * 3) * 0.14 * (x / 1.5);
    fp.array[i * 3 + 1] = fb[i * 3 + 1] - (x / 1.5) * 0.08;
  }
  fp.needsUpdate = true;
  // 雷雲 + 紅閃電：每 ~4.3 秒閃兩下，劈去桅杆或者其中一隻爪
  const cyc = Math.floor(time / 4.3);
  const ph = time % 4.3;
  const flash = ph < 0.14 || (ph > 0.24 && ph < 0.34);
  if (cyc !== u.boltSeed) {
    u.boltSeed = cyc;
    _from.set(((cyc * 7) % 5 - 2) * 0.5, u.cloud.position.y - 0.5, u.cloud.position.z);
    shapeBolt(u.bolt, _from, u.boltTargets[cyc % 3], cyc + 3);
  }
  u.bolt.visible = flash;
  u.cloudMat.emissive.setHex(flash ? 0x5a1040 : 0x12001c);
  u.underGlow.material.opacity = flash ? 0.6 : 0.2 + Math.sin(time * 1.5) * 0.06;
  u.cloud.rotation.y = Math.sin(time * 0.2) * 0.2;
  u.cloud.position.x = Math.sin(time * 0.3) * 0.3;
  // 粒子
  const pos = u.motes.geometry.attributes.position.array;
  for (let i = 0; i < u.seeds.length; i++) {
    const [a, b, c] = u.seeds[i];
    if (i < u.NE) {
      // 火星：由台上隨機位升上去，左右飄
      const k = (time * (0.18 + b * 0.12) + c) % 1;
      const ang = a * PI * 2;
      const rr = 0.8 + b * 2.6;
      pos[i * 3] = Math.cos(ang) * rr + Math.sin(time * 1.5 + i) * 0.25 * k;
      pos[i * 3 + 1] = 0.3 + k * 7.5;
      pos[i * 3 + 2] = -0.5 + Math.sin(ang) * rr * 0.9;
    } else {
      // 綠色靈魂：一圈圈繞住部機，上上落落
      const ang = time * (0.5 + b * 0.4) + a * PI * 2;
      const rr = 3.0 + c * 0.8;
      pos[i * 3] = Math.cos(ang) * rr;
      pos[i * 3 + 1] = 1.2 + b * 3 + Math.sin(time * 1.6 + i) * 0.5;
      pos[i * 3 + 2] = -0.5 + Math.sin(ang) * rr * 0.85;
    }
  }
  u.motes.geometry.attributes.position.needsUpdate = true;
  const fpos = u.fog.geometry.attributes.position.array;
  for (let i = 0; i < fpos.length / 3; i++) {
    const ang = (i / (fpos.length / 3)) * PI * 2 + time * 0.08 * (i % 2 ? 1 : -1);
    const rr = 2.2 + (i % 3) * 0.7 + Math.sin(time * 0.5 + i) * 0.3;
    fpos[i * 3] = Math.cos(ang) * rr;
    fpos[i * 3 + 1] = 0.55 + (i % 2) * 0.2;
    fpos[i * 3 + 2] = -0.5 + Math.sin(ang) * rr;
  }
  u.fog.geometry.attributes.position.needsUpdate = true;
}

// ---- 👻 幽靈（白色破布 + 紅眼 + 鐵鏈）----
export function buildPhantom() {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: 0xd9e4ff, transparent: true, opacity: 0.72, roughness: 0.9, emissive: 0x3a4a7a, emissiveIntensity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  add(g, new THREE.SphereGeometry(0.38, 16, 12), cloth, 0, 0.55, 0, false);
  // 兜帽
  const hood = add(g, new THREE.SphereGeometry(0.46, 16, 12, 0, PI * 2, 0, PI * 0.62), cloth, 0, 0.6, -0.04, false);
  hood.rotation.x = -0.25;
  const robe = add(g, new THREE.ConeGeometry(0.5, 1.2, 14, 1, true), cloth, 0, -0.05, 0, false);
  robe.rotation.x = PI;
  robe.position.y = 0.05;
  robe.scale.y = -1;
  const rags = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2;
    rags.push(add(g, new THREE.ConeGeometry(0.1, 0.4, 4), cloth, Math.cos(a) * 0.42, -0.72, Math.sin(a) * 0.42, false));
    rags[k].rotation.x = PI;
  }
  add(g, new THREE.SphereGeometry(0.3, 14, 10), M(0x05050a), 0, 0.55, 0.12, false).scale.set(1, 1.05, 0.7); // 兜帽入面黑麻麻
  for (const s of [-1, 1]) {
    add(g, new THREE.SphereGeometry(0.05, 8, 6), glowMat(RED, 4), s * 0.11, 0.6, 0.34, false);
    const arm = add(g, new THREE.ConeGeometry(0.1, 0.6, 6), cloth, s * 0.45, 0.25, 0.15, false);
    arm.rotation.set(-1.1, 0, -s * 0.6);
  }
  add(g, new THREE.TorusGeometry(0.16, 0.03, 6, 12), M(0x5d5d5d, { metalness: 0.9 }), 0, 0.12, 0.42, false);
  const halo = add(g, new THREE.SphereGeometry(0.9, 16, 12), additive(0x8c9eff, 0.12), 0, 0.2, 0, false);
  g.userData = { rags, halo };
  return g;
}

// ================= 👻 幽靈：練緊就會飄過嚟俾 boost =================
// 每格：updatePhantoms(hub, dt, time, station, px, pz)（hub.js updateHub 叫）
const P = { timer: 0, ghost: null, t: 0, from: new THREE.Vector3(), scene: null };
export function updatePhantoms(scene, dt, time, station, px, pz) {
  if (!P.ghost) {
    P.ghost = buildPhantom();
    P.ghost.visible = false;
    scene.add(P.ghost);
  }
  const g = P.ghost;
  if (!g.visible) {
    P.timer = station ? P.timer + dt : 0;
    if (P.timer < SHADOW_PHANTOM_EVERY) return;
    // 出現：喺機後面霧入面升起
    P.timer = 0;
    P.t = 0;
    const side = Math.random() < 0.5 ? -1 : 1;
    P.from.set(station.x + side * 3.4, 0.2, station.z - 2.5);
    g.position.copy(P.from);
    g.visible = true;
    play('spooky');
    popup('👻 A PHANTOM rises from the Shadow Realm...');
    return;
  }
  P.t += dt;
  const target = new THREE.Vector3(px, 1.4, pz);
  if (P.t < 1.2) {
    g.position.y = P.from.y + (P.t / 1.2) * 2.2; // 升起
  } else {
    const k = Math.min(1, (P.t - 1.2) / 2.2);
    const start = P.from.clone().setY(P.from.y + 2.2);
    g.position.lerpVectors(start, target, k * k);
    g.position.y += Math.sin(k * PI) * 1.0;
    if (k >= 1) {
      // 掂到你：隨機 1 分鐘 boost
      g.visible = false;
      const ids = ['speed', 'money', 'treadmill', 'iq', 'table'];
      const id = ids[Math.floor(Math.random() * ids.length)];
      addBoostFor(id, SHADOW_PHANTOM_SECONDS);
      const b = findBoost(id);
      play('magic');
      popup(`👻 The Phantom gave you ${b.emoji} ${b.name} for ${Math.round(SHADOW_PHANTOM_SECONDS / 60) === 1 ? '1 minute' : `${SHADOW_PHANTOM_SECONDS} s`}!`);
      return;
    }
  }
  g.lookAt(px, g.position.y, pz);
  g.userData.rags.forEach((r, i) => (r.rotation.z = Math.sin(time * 8 + i) * 0.3));
  g.userData.halo.material.opacity = 0.1 + Math.sin(time * 5) * 0.05;
}
// 測試：import('/src/shadowRealm.js').then(m => m.phantomDebug.now())（要企喺 Lv19 跑步機／學生桌上面）
export const phantomDebug = { now: () => (P.timer = 1e9), get state() { return P; } };
