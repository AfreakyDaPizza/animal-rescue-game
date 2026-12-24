// ❄️ 繁殖機 + 地塊冬天升級（Issue #41，小朋友 2026-12-24）
//   👑 SNOW LORD（繁殖機 Lv9、地塊 Lv14）：冰王座、浮住嘅冰皇冠、旗、水晶柱、皇家地氈
//   🌌 WINTER GODLIKE（繁殖機 Lv10、地塊 Lv15）：北極光簾、浮住嘅冰光環、發光符文、天降光柱、冰翼
// 用法同 godfall.js 一樣：
//   繁殖機：buildSnowLordMachine() / animateSnowLordMachine(g, time)；buildWinterGodMachine() / animateWinterGodMachine(g, time)
//           setWinterFilled(g, n)：放咗幾多隻（0–3）→ 前面三個冰座亮燈
//           （原點 = 部機底中間，正面 = -z；部機頂 y 2.6–3.8 有名牌 → 中間嗰度唔放實心嘢；左右唔好出 ±2.6，隔籬有另一部機）
//   地塊：snowLordPlotPiece / winterGodPlotPiece(piece, g, i)（圍欄內邊細裝飾）
//         buildSnowLordFence / buildWinterGodFence(cx, cz, r, gateA, gateHalf)（自己有閘口，hub.js 收埋木圍欄）
//         buildSnowLordCenter / buildWinterGodCenter(cx, cz, r)（地塊中間嘅法陣、北極光、落雪）
//         animateWinterPlot(g, time)：fence 同 center 都用呢個
// 效能：唔加燈；圍欄用 InstancedMesh；物料／形狀共用；北極光一隻 shader 物料（全部共用時間）

import * as THREE from 'three';
import { mergeChildren } from './tierKit.js';
import { TAU, rnd, canvasTex, snowflakeGeometry, hornGeometry, streakTexture, glowTexture, flakeTexture, snowPoints, animateFall, iceCrystal, icicle, circleTexture, runeBandTexture, runeColumnTexture, auroraMaterial, auroraCurtain, frostFernTexture } from './winterKit.js';

const PI = Math.PI;
const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...extra });
const additive = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });
function add(group, geometry, material, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  group.add(mesh);
  return mesh;
}
const ROYAL = 0x1e3a8a;
const SILVER = 0xdfe9f5;
const ICE_GLOW = 0x4fd8ff;
const AURORA_G = 0x00e676;
const AURORA_V = 0xb388ff;

// ---------- 紋理 ----------
// 皇家旗：深藍 + 銀邊 + 銀色雪花 + 皇冠，燕尾（透明）
let bannerT = null;
function bannerTexture() {
  return (bannerT ??= canvasTex(128, 256, (g, w, h) => {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, 0);
    g.lineTo(w, h);
    g.lineTo(w / 2, h - 46);
    g.lineTo(0, h);
    g.closePath();
    g.save();
    g.clip();
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#20408f');
    grd.addColorStop(1, '#0f1f55');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8f2ff';
    g.lineWidth = 8;
    g.stroke();
    g.restore();
    // 銀邊
    g.strokeStyle = '#cfe0f5';
    g.lineWidth = 3;
    g.strokeRect(10, 8, w - 20, 40);
    // 皇冠
    g.fillStyle = '#e3f2ff';
    g.beginPath();
    g.moveTo(34, 42);
    g.lineTo(34, 20);
    g.lineTo(48, 32);
    g.lineTo(64, 14);
    g.lineTo(80, 32);
    g.lineTo(94, 20);
    g.lineTo(94, 42);
    g.closePath();
    g.fill();
    // 雪花
    g.translate(w / 2, 125);
    g.strokeStyle = '#eaf6ff';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.shadowColor = '#7fdcff';
    g.shadowBlur = 8;
    for (let k = 0; k < 6; k++) {
      g.rotate(TAU / 6);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -42);
      g.moveTo(0, -22);
      g.lineTo(-12, -32);
      g.moveTo(0, -22);
      g.lineTo(12, -32);
      g.stroke();
    }
  }));
}
// 冰面（地塊／平台）
let iceGroundT = null;
function iceGroundTexture() {
  if (iceGroundT) return iceGroundT;
  const fern = frostFernTexture(91, 256, 'rgba(255,255,255,0.7)').image;
  iceGroundT = canvasTex(256, 256, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 256, 256);
    g.globalAlpha = 0.55;
    g.drawImage(fern, 0, 0);
    g.globalAlpha = 1;
  }, { repeat: true });
  return iceGroundT;
}
// 地氈：深藍 + 銀邊 + 細雪花
let carpetT = null;
function carpetTexture() {
  return (carpetT ??= canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#17307a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfe2ff';
    g.fillRect(0, 0, 6, h);
    g.fillRect(w - 6, 0, 6, h);
    g.fillStyle = '#7fb0ff';
    g.fillRect(9, 0, 2, h);
    g.fillRect(w - 11, 0, 2, h);
    g.fillStyle = 'rgba(220,240,255,0.8)';
    for (let y = 30; y < h; y += 60) {
      g.save();
      g.translate(w / 2, y);
      for (let k = 0; k < 3; k++) {
        g.rotate(PI / 3);
        g.fillRect(-1.5, -10, 3, 20);
      }
      g.restore();
    }
  }));
}

// ---------- 共用物料 ----------
let MATS = null;
function mats() {
  if (MATS) return MATS;
  MATS = {
    ice: M(0xc4ecff, { roughness: 0.05, metalness: 0.2, emissive: 0x2b8fd6, emissiveIntensity: 0.35, transparent: true, opacity: 0.85, flatShading: true }),
    iceSolid: M(0xd8f3ff, { roughness: 0.12, metalness: 0.15, emissive: 0x3aa0e0, emissiveIntensity: 0.28, flatShading: true }),
    snow: M(0xf6fbff, { roughness: 1, emissive: 0x9ecbea, emissiveIntensity: 0.1, flatShading: true }),
    silver: M(SILVER, { metalness: 0.85, roughness: 0.22, emissive: 0x4a6a90, emissiveIntensity: 0.25 }),
    royal: M(ROYAL, { roughness: 0.6, emissive: 0x0a1a50, emissiveIntensity: 0.3 }),
    carpet: M(0xffffff, { map: carpetTexture(), roughness: 0.9 }),
    iceGlow: M(0xe6fbff, { emissive: ICE_GLOW, emissiveIntensity: 2.2, roughness: 0.2 }),
    gem: M(0xd6f4ff, { emissive: 0x29b6f6, emissiveIntensity: 1.8, roughness: 0.1, flatShading: true }),
    crown: M(0xeaf8ff, { metalness: 0.6, roughness: 0.15, emissive: 0x7fd8ff, emissiveIntensity: 0.9, flatShading: true }),
    banner: new THREE.MeshStandardMaterial({ map: bannerTexture(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x0a1840, emissiveIntensity: 0.4 }),
    // Winter Godlike
    divine: M(0xf2fbff, { roughness: 0.15, metalness: 0.3, emissive: 0x9fe8ff, emissiveIntensity: 0.25, flatShading: true }),
    runeStone: M(0x2a3f6e, { roughness: 0.3, metalness: 0.4, emissive: 0x0d1d44, emissiveIntensity: 0.5, flatShading: true }),
    runeGlow: new THREE.MeshBasicMaterial({ map: runeBandTexture(), color: new THREE.Color(0.32, 0.9, 1.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    runeCol: new THREE.MeshBasicMaterial({ map: runeColumnTexture(), color: new THREE.Color(0.4, 1.0, 1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    halo: M(0xeafcff, { emissive: 0x5ad8f0, emissiveIntensity: 0.8, roughness: 0.1, metalness: 0.4, flatShading: true }),
    haloInner: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1.1, 1.25) }),
    feather: M(0xeaf8ff, { emissive: 0x7fd8ff, emissiveIntensity: 0.45, roughness: 0.1, transparent: true, opacity: 0.88, flatShading: true }),
    beam: additive(0xbff6ff, 0.07),
    beamCore: additive(0xe8feff, 0.12),
    motes: new THREE.PointsMaterial({ map: glowTexture(), color: new THREE.Color(0.9, 1.7, 2.0), size: 0.22, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    flakes: new THREE.PointsMaterial({ map: flakeTexture(), color: 0xffffff, size: 0.2, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  return MATS;
}
// 北極光物料（全部共用，時間一齊行）
let AUR = null;
const aurora = () => (AUR ??= auroraMaterial({ low: 0x00ff7f, mid: 0x00b8ff, high: 0xc040ff, opacity: 0.55, normal: true }));
let AUR_PLOT = null;
const auroraPlot = () => (AUR_PLOT ??= auroraMaterial({ low: AURORA_G, mid: 0x40c4ff, high: 0xea80fc, opacity: 0.45, wave: 0.3, normal: true }));

// 雪粒（喺圓柱入面落）
function makeFall(n, radius, top, bottom, cx = 0, cz = 0) {
  const pts = snowPoints(n, 0.2);
  pts.material.dispose();
  pts.material = mats().flakes;
  pts.userData.fall = { cx, cz, radius, top, bottom, speed: 0.1, drift: 0.3 };
  return pts;
}
// 光點（沿光柱升）
function makeRise(n, radius, top) {
  const pts = snowPoints(n, 0.22);
  pts.material.dispose();
  pts.material = mats().motes;
  pts.userData.rise = { radius, top };
  return pts;
}
function animateRise(pts, time) {
  const { radius, top } = pts.userData.rise;
  const pos = pts.geometry.attributes.position.array;
  pts.userData.seeds.forEach(([a, b, c], i) => {
    const t = (time * (0.08 + b * 0.06) + c) % 1;
    const ang = a * TAU + time * 0.4;
    const rr = radius * (0.3 + b * 0.7) * (1 - t * 0.4);
    pos[i * 3] = Math.cos(ang) * rr;
    pos[i * 3 + 1] = 0.3 + t * top;
    pos[i * 3 + 2] = Math.sin(ang) * rr;
  });
  pts.geometry.attributes.position.needsUpdate = true;
}

// 旗：會飄（頂點動畫；mmSkip = 唔好俾 motionMerge 焊）
function makeBanner(w, h) {
  const geo = new THREE.PlaneGeometry(w, h, 1, 12);
  geo.translate(0, -h / 2, 0); // 原點喺頂
  const m = new THREE.Mesh(geo, mats().banner);
  m.castShadow = true;
  m.userData.mmSkip = true;
  m.userData.base = Float32Array.from(geo.attributes.position.array);
  return m;
}
function waveBanner(m, time, phase = 0) {
  const pos = m.geometry.attributes.position;
  const b = m.userData.base;
  for (let i = 0; i < pos.count; i++) {
    const y = b[i * 3 + 1]; // 0 → -h
    const k = -y;
    pos.array[i * 3 + 2] = Math.sin(time * 2.2 + phase - k * 2.4) * 0.09 * k;
    pos.array[i * 3] = b[i * 3] + Math.sin(time * 1.5 + phase - k * 1.7) * 0.03 * k;
  }
  pos.needsUpdate = true;
  m.geometry.computeVertexNormals();
}

// 冰皇冠：一圈冰帶 + 8 支尖（高矮相間）+ 寶石
function buildIceCrown(scale = 1) {
  const m = mats();
  const g = new THREE.Group();
  const r = 0.62 * scale;
  add(g, new THREE.CylinderGeometry(r, r * 0.92, 0.32 * scale, 16, 1, true), m.crown, 0, 0, 0, false).material.side = THREE.DoubleSide;
  add(g, new THREE.TorusGeometry(r, 0.05 * scale, 5, 24), m.silver, 0, -0.16 * scale, 0, false).rotation.x = PI / 2;
  add(g, new THREE.TorusGeometry(r * 1.01, 0.04 * scale, 5, 24), m.silver, 0, 0.16 * scale, 0, false).rotation.x = PI / 2;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const h = (k % 2 ? 0.45 : 0.8) * scale;
    const sp = add(g, new THREE.ConeGeometry(0.11 * scale, h, 5), m.crown, Math.cos(a) * r, 0.16 * scale + h / 2, Math.sin(a) * r, false);
    sp.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
    if (!(k % 2)) add(g, new THREE.OctahedronGeometry(0.07 * scale), m.gem, Math.cos(a) * r * 1.0, 0.16 * scale + h + 0.06 * scale, Math.sin(a) * r, false);
    add(g, new THREE.OctahedronGeometry(0.07 * scale), m.gem, Math.cos(a + TAU / 16) * r * 1.03, 0, Math.sin(a + TAU / 16) * r * 1.03, false).scale.y = 1.4;
  }
  return mergeChildren(g);
}

// 三個冰座（放 3 隻動物）：前面半圈；回傳每個座嘅燈
function buildPedestals(g, glowMat) {
  const m = mats();
  const out = [];
  for (const [ax, az] of [[-1.45, -1.35], [0, -1.95], [1.45, -1.35]]) {
    const a = new THREE.Group();
    a.position.set(ax, 0, az);
    g.add(a);
    add(a, new THREE.CylinderGeometry(0.3, 0.4, 0.45, 6), m.iceSolid, 0, 0.22, 0);
    add(a, new THREE.CylinderGeometry(0.38, 0.38, 0.07, 6), m.silver, 0, 0.48, 0);
    const orbMat = M(0xe8f9ff, { emissive: glowMat, emissiveIntensity: 0.3, roughness: 0.15, flatShading: true });
    const orb = add(a, new THREE.OctahedronGeometry(0.15), orbMat, 0, 0.9, 0, false);
    orb.scale.y = 1.6;
    const ring = add(a, new THREE.TorusGeometry(0.26, 0.022, 6, 24), m.silver, 0, 0.9, 0, false);
    const column = add(a, new THREE.CylinderGeometry(0.15, 0.25, 1.5, 12, 1, true), additive(0xbff4ff, 0), 0, 1.25, 0, false);
    out.push({ orb, orbMat, ring, column });
  }
  return out;
}
function animatePedestals(list, filled, time) {
  list.forEach((a, k) => {
    const on = k < filled;
    a.orb.position.y = 0.9 + Math.sin(time * 2 + k) * 0.08;
    a.orb.rotation.y = time * 1.5;
    a.ring.rotation.set(PI / 2 + Math.sin(time + k) * 0.5, time * 1.2 + k, 0);
    a.orbMat.emissiveIntensity = on ? 1.5 + Math.sin(time * 4 + k) * 0.4 : 0.3;
    a.column.visible = on;
    a.column.material.opacity = on ? 0.14 + 0.05 * Math.sin(time * 3 + k) : 0;
  });
}
export function setWinterFilled(g, n) {
  g.userData.filled = Math.max(0, Math.min(3, n | 0));
}

// 冰台（部機底圈）：LatheGeometry 一圈凸起
function iceDais(g, r0, r1, h, mat) {
  const pts = [[r0, 0], [r1, 0], [r1, h * 0.7], [r1 - 0.08, h], [r0, h]].map(([x, y]) => new THREE.Vector2(x, y));
  return add(g, new THREE.LatheGeometry(pts, 12), mat, 0, 0, 0);
}

// ================= 👑 SNOW LORD（繁殖機 Lv9）=================
const THRONE_Z = 2.1;
export function buildSnowLordMachine() {
  const m = mats();
  const g = new THREE.Group();
  // ---- 地上：冰台 + 霜花法陣 + 地氈 ----
  iceDais(g, 1.5, 2.45, 0.14, m.iceSolid);
  add(g, new THREE.TorusGeometry(2.42, 0.03, 4, 48), m.iceGlow, 0, 0.13, 0, false).rotation.x = PI / 2;
  const sigil = add(g, new THREE.PlaneGeometry(5.2, 5.2), additive(0x7fdcff, 0.45, { map: circleTexture(21, { runes: 0 }) }), 0, 0.16, 0, false);
  sigil.rotation.x = -PI / 2;
  sigil.renderOrder = 1;
  const carpet = add(g, new THREE.BoxGeometry(1.15, 0.03, 1.5), m.carpet, 0, 0.02, -3.2);
  carpet.receiveShadow = true;
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.06, 0.05, 1.5), m.silver, s * 0.6, 0.03, -3.2, false);

  // ---- 後面：冰王座 ----
  const throne = new THREE.Group();
  throne.position.set(0, 0, THRONE_Z);
  g.add(throne);
  // 三級冰樓梯
  for (let k = 0; k < 3; k++) add(throne, new THREE.BoxGeometry(2.4 - k * 0.3, 0.22, 1.6 - k * 0.2), k % 2 ? m.snow : m.iceSolid, 0, 0.11 + k * 0.22, 0.1 + k * 0.05);
  // 座位 + 兩邊扶手（扶手頂有冰球）
  add(throne, new THREE.BoxGeometry(1.5, 0.35, 1.0), m.iceSolid, 0, 0.84, 0.15);
  add(throne, new THREE.BoxGeometry(1.35, 0.1, 0.9), m.royal, 0, 1.06, 0.12); // 藍色坐墊
  for (const s of [-1, 1]) {
    add(throne, new THREE.BoxGeometry(0.25, 0.55, 1.0), m.iceSolid, s * 0.82, 1.15, 0.15);
    add(throne, new THREE.BoxGeometry(0.32, 0.08, 1.06), m.silver, s * 0.82, 1.45, 0.15, false);
    add(throne, new THREE.IcosahedronGeometry(0.15, 0), m.gem, s * 0.82, 1.62, -0.3, false);
  }
  // 高椅背（半透明冰）+ 五支尖塔
  add(throne, new THREE.BoxGeometry(1.6, 2.6, 0.32), m.ice, 0, 2.3, 0.6);
  add(throne, new THREE.BoxGeometry(1.7, 0.08, 0.38), m.silver, 0, 1.05, 0.6, false);
  add(throne, new THREE.BoxGeometry(1.25, 2.0, 0.06), m.royal, 0, 2.2, 0.43); // 椅背藍絨
  for (const [x, h, r] of [[-0.75, 1.2, 0.16], [-0.38, 1.7, 0.18], [0, 2.4, 0.22], [0.38, 1.7, 0.18], [0.75, 1.2, 0.16]]) {
    add(throne, new THREE.CylinderGeometry(r, r * 1.1, h * 0.5, 6), m.ice, x, 3.6 + h * 0.25, 0.6, false);
    add(throne, new THREE.ConeGeometry(r, h * 0.7, 6), m.ice, x, 3.6 + h * 0.5 + h * 0.35, 0.6, false);
  }
  // 椅背中間：發光雪花紋章
  const crest = add(throne, snowflakeGeometry(0.5, 0.07, 0.05), m.iceGlow, 0, 3.15, 0.4, false);
  crest.rotation.y = PI;
  // 椅背邊吊住細冰柱
  for (let k = 0; k < 7; k++) icicle(throne, m.ice, -0.7 + k * (1.4 / 6), 3.6, 0.42, 0.04, 0.2 + (k % 3) * 0.12);

  // ---- 浮住嘅冰皇冠（王座上面）----
  const crown = buildIceCrown(1.1);
  crown.position.set(0, 6.3, THRONE_Z + 0.2);
  g.add(crown);
  const crownGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x9fe6ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  crownGlow.scale.setScalar(3.2);
  crownGlow.position.copy(crown.position);
  g.add(crownGlow);

  // ---- 旗：後面兩邊（銀旗桿 + 冰尖頂 + 飄嘅藍旗）----
  const banners = [];
  for (const s of [-1, 1]) {
    const x = s * 2.25;
    const z = 1.55;
    add(g, new THREE.CylinderGeometry(0.22, 0.28, 0.3, 6), m.iceSolid, x, 0.15, z);
    add(g, new THREE.CylinderGeometry(0.05, 0.06, 4.4, 8), m.silver, x, 2.5, z);
    add(g, new THREE.OctahedronGeometry(0.14), m.gem, x, 4.85, z, false).scale.y = 2;
    add(g, new THREE.BoxGeometry(1.0, 0.05, 0.05), m.silver, x - s * 0.42, 4.5, z, false);
    const b = makeBanner(0.85, 1.9);
    b.position.set(x - s * 0.42, 4.47, z);
    b.rotation.y = s > 0 ? -0.35 : 0.35;
    g.add(b);
    banners.push(b);
  }

  // ---- 水晶柱：前面兩邊（一堆六角冰晶 + 頂上浮住一粒會轉）----
  const floaters = [];
  for (const s of [-1, 1]) {
    const x = s * 2.3;
    const z = 0.05;
    add(g, new THREE.CylinderGeometry(0.42, 0.5, 0.3, 6), m.snow, x, 0.15, z);
    iceCrystal(g, m.ice, x, 0.25, z, 0.24, 2.0);
    iceCrystal(g, m.ice, x + s * 0.28, 0.25, z + 0.15, 0.14, 1.2, 0.1, -s * 0.3);
    iceCrystal(g, m.ice, x - s * 0.2, 0.25, z - 0.25, 0.12, 0.9, -0.3, s * 0.25);
    add(g, new THREE.BoxGeometry(0.05, 1.6, 0.05), m.iceGlow, x, 1.1, z, false);
    const f = add(g, new THREE.OctahedronGeometry(0.2), m.gem, x, 3.35, z, false);
    f.scale.y = 1.7;
    floaters.push(f);
  }
  // ---- 冰座 ----
  const pedestals = buildPedestals(g, 0x29b6f6);
  // ---- 落雪 ----
  const fall = makeFall(46, 2.6, 7, 0.2, 0, 0.6);
  g.add(fall);
  g.userData = { kind: 'snowlord', sigil, crown, crownGlow, banners, floaters, pedestals, fall, crest, filled: 3 };
  return g;
}
export function animateSnowLordMachine(g, time) {
  const u = g.userData;
  const m = mats();
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.6);
  u.crown.rotation.y = time * 0.5;
  u.crown.position.y = 6.3 + Math.sin(time * 1.2) * 0.12;
  u.crownGlow.position.y = u.crown.position.y;
  u.crownGlow.material.opacity = 0.5 + pulse * 0.35;
  m.crown.emissiveIntensity = 0.7 + pulse * 0.5;
  m.iceGlow.emissiveIntensity = 1.6 + pulse * 1.2;
  m.gem.emissiveIntensity = 1.4 + pulse * 0.9;
  u.sigil.rotation.z = time * 0.12;
  u.sigil.material.opacity = 0.35 + pulse * 0.2;
  u.banners.forEach((b, i) => waveBanner(b, time, i * 1.7));
  u.floaters.forEach((f, i) => {
    f.position.y = 3.35 + Math.sin(time * 1.5 + i * 2) * 0.12;
    f.rotation.y = time * 1.4;
  });
  animatePedestals(u.pedestals, u.filled, time);
  animateFall(u.fall, time, u.fall.userData.fall);
}

// ================= 🌌 WINTER GODLIKE（繁殖機 Lv10）=================
// 浮住嘅冰光環：外圈冰（12 支尖向外）+ 內圈光 + 符文帶
function buildIceHalo(radius, { spikes = 12, tube = 0.1 } = {}) {
  const m = mats();
  const g = new THREE.Group();
  const outer = new THREE.Group();
  add(outer, new THREE.TorusGeometry(radius, tube, 6, 48), m.halo, 0, 0, 0, false);
  for (let k = 0; k < spikes; k++) {
    const a = (k / spikes) * TAU;
    const len = (k % 2 ? 0.35 : 0.65) * radius;
    const sp = add(outer, new THREE.ConeGeometry(tube * 1.1, len, 5), m.halo, Math.cos(a) * (radius + len / 2), Math.sin(a) * (radius + len / 2), 0, false);
    sp.rotation.z = a - PI / 2;
  }
  g.add(outer);
  const inner = add(g, new THREE.TorusGeometry(radius * 0.82, tube * 0.35, 4, 48), m.haloInner, 0, 0, 0, false);
  const band = add(g, new THREE.RingGeometry(radius * 0.86, radius * 0.97, 64, 1), m.runeGlow, 0, 0, 0.02, false);
  // RingGeometry 嘅 uv 唔係沿住圈 → 自己改：u = 角度、v = 半徑
  const uv = band.geometry.attributes.uv;
  const p = band.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i));
    const rr = Math.hypot(p.getX(i), p.getY(i));
    uv.setXY(i, ((a / TAU + 1) % 1) * 4, (rr - radius * 0.86) / (radius * 0.11));
  }
  uv.needsUpdate = true;
  g.userData = { outer, inner, band };
  return mergeChildren(g);
}
function animateIceHalo(h, time, speed = 1) {
  h.userData.outer.rotation.z = time * 0.25 * speed;
  h.userData.band.rotation.z = -time * 0.18 * speed;
  h.userData.inner.scale.setScalar(1 + Math.sin(time * 2.4) * 0.03);
}
// 冰翼：一排拉長嘅冰羽（向上向外散開）
function buildIceWing(side) {
  const m = mats();
  const g = new THREE.Group();
  const geo = new THREE.OctahedronGeometry(0.2);
  for (let k = 0; k < 7; k++) {
    const a = 0.25 + k * 0.2; // 由向上到斜外
    const len = 1.0 + (k < 4 ? k * 0.28 : (6 - k) * 0.28 + 0.5);
    const f = add(g, geo, m.feather, 0, 0, 0, false);
    f.scale.set(0.55, len * 2.6, 0.18);
    f.position.set(side * Math.sin(a) * len * 0.5, Math.cos(a) * len * 0.5, -k * 0.02);
    f.rotation.z = -side * a;
  }
  return mergeChildren(g);
}
const HALO_Y = 4.75;
const HALO_Z = 1.7;
export function buildWinterGodMachine() {
  const m = mats();
  const g = new THREE.Group();
  // ---- 地上：冰台 + 符文法陣 ----
  iceDais(g, 1.5, 2.5, 0.16, m.divine);
  add(g, new THREE.TorusGeometry(2.47, 0.035, 4, 48), m.haloInner, 0, 0.15, 0, false).rotation.x = PI / 2;
  const sigil = add(g, new THREE.PlaneGeometry(5.4, 5.4), additive(0x8ff0ff, 0.55, { map: circleTexture(33, { runes: 28 }) }), 0, 0.18, 0, false);
  sigil.rotation.x = -PI / 2;
  sigil.renderOrder = 1;
  const sigil2 = add(g, new THREE.PlaneGeometry(3.2, 3.2), additive(AURORA_V, 0.4, { map: circleTexture(34, { runes: 16, flake: false }) }), 0, 0.19, 0, false);
  sigil2.rotation.x = -PI / 2;
  sigil2.renderOrder = 1;

  // ---- 四支符文冰碑（四角，頂上浮住冰晶）----
  const obelisks = [];
  for (const [x, z, h] of [[-2.15, 1.25, 3.0], [2.15, 1.25, 3.0], [-2.2, -1.2, 2.0], [2.2, -1.2, 2.0]]) {
    add(g, new THREE.BoxGeometry(0.62, 0.22, 0.62), m.divine, x, 0.11, z);
    const ob = add(g, new THREE.CylinderGeometry(0.16, 0.26, h, 4), m.runeStone, x, 0.22 + h / 2, z);
    ob.rotation.y = PI / 4;
    // 符文（四面發光）
    const rune = add(g, new THREE.CylinderGeometry(0.2, 0.28, h * 0.8, 4, 1, true), m.runeCol, x, 0.22 + h / 2, z, false);
    rune.rotation.y = PI / 4;
    const top = add(g, new THREE.OctahedronGeometry(0.17), m.halo, x, 0.22 + h + 0.4, z, false);
    top.scale.y = 1.8;
    obelisks.push({ top, y: 0.22 + h + 0.4 });
  }

  // ---- 北極光簾（後面一大塊 + 兩邊細塊）----
  const aur = aurora();
  const curtains = [
    auroraCurtain(2.9, 6.5, -PI * 0.36, PI * 0.72, aur),
    auroraCurtain(2.35, 5.0, -PI * 0.3, PI * 0.6, aur),
  ];
  curtains[0].position.z = 0.6;
  curtains[1].position.z = 0.4;
  curtains[1].position.y += 0.6;
  for (const c of curtains) g.add(c);

  // ---- 浮住嘅冰光環 + 冰翼（名牌後面上面）----
  const halo = buildIceHalo(1.4);
  halo.position.set(0, HALO_Y, HALO_Z);
  g.add(halo);
  const wings = [-1, 1].map((s) => {
    const w = buildIceWing(s);
    w.position.set(s * 0.6, HALO_Y - 0.6, HALO_Z + 0.25);
    g.add(w);
    return w;
  });
  const haloGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xaef4ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  haloGlow.position.set(0, HALO_Y, HALO_Z + 0.1);
  haloGlow.scale.setScalar(3.4);
  g.add(haloGlow);

  // ---- 天降光柱 ----
  const beam = add(g, new THREE.CylinderGeometry(1.6, 1.1, 1, 24, 1, true), m.beam, 0, 0, 0, false);
  beam.scale.y = 26;
  beam.position.y = 1.4 + 13;
  const core = add(g, new THREE.CylinderGeometry(0.45, 0.3, 1, 16, 1, true), m.beamCore, 0, 0, 0, false);
  core.scale.y = 26;
  core.position.y = 1.4 + 13;

  // ---- 浮空符文環（圍住部機，斜斜轉）----
  const runeRing = new THREE.Group();
  runeRing.position.set(0, 1.9, 0.2);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.32, 64, 1, true), m.runeGlow);
  band.material = m.runeGlow;
  runeRing.add(band);
  runeRing.rotation.set(0.12, 0, -0.08);
  band.userData.mmSkip = true;
  g.add(runeRing);

  const pedestals = buildPedestals(g, 0x84ffff);
  const rise = makeRise(50, 1.4, 10);
  g.add(rise);
  const fall = makeFall(30, 2.6, 7, 0.2, 0, 0.5);
  g.add(fall);
  g.userData = { kind: 'wintergod', sigil, sigil2, obelisks, curtains, halo, wings, haloGlow, beam, core, runeRing, pedestals, rise, fall, filled: 3 };
  return g;
}
export function animateWinterGodMachine(g, time) {
  const u = g.userData;
  const m = mats();
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.5);
  aurora().uniforms.uTime.value = time;
  u.sigil.rotation.z = time * 0.1;
  u.sigil2.rotation.z = -time * 0.22;
  u.sigil.material.opacity = 0.3 + pulse * 0.12;
  animateIceHalo(u.halo, time);
  u.halo.position.y = HALO_Y + Math.sin(time * 0.9) * 0.1;
  u.haloGlow.position.y = u.halo.position.y;
  u.haloGlow.material.opacity = 0.16 + pulse * 0.12;
  u.wings.forEach((w, i) => {
    const s = i ? 1 : -1;
    w.rotation.z = s * (Math.sin(time * 1.3) * 0.12 - 0.05);
    w.rotation.y = s * Math.sin(time * 1.3) * 0.15;
    w.position.y = u.halo.position.y - 0.6;
  });
  m.halo.emissiveIntensity = 0.6 + pulse * 0.45;
  m.runeGlow.opacity = 0.6 + 0.25 * Math.sin(time * 2.3);
  m.runeCol.opacity = m.runeGlow.opacity;
  m.feather.emissiveIntensity = 0.35 + pulse * 0.25;
  u.obelisks.forEach((o, i) => {
    o.top.position.y = o.y + Math.sin(time * 1.6 + i) * 0.1;
    o.top.rotation.y = time * 1.3 + i;
  });
  u.runeRing.rotation.y = time * 0.35;
  u.beam.material.opacity = 0.025 + 0.01 * Math.sin(time * 1.6);
  u.core.material.opacity = 0.045 + 0.015 * Math.sin(time * 2.3);
  animatePedestals(u.pedestals, u.filled, time);
  animateRise(u.rise, time);
  animateFall(u.fall, time, u.fall.userData.fall);
}

// ================= 地塊 =================
// 圍欄內邊細裝飾
let PIECE = null;
function pieceGeos() {
  return (PIECE ??= {
    base: new THREE.CylinderGeometry(0.34, 0.4, 0.14, 6),
    crys: new THREE.CylinderGeometry(0.1, 0.12, 0.7, 6),
    crysTop: new THREE.ConeGeometry(0.1, 0.26, 6),
    small: new THREE.CylinderGeometry(0.07, 0.08, 0.4, 6),
    smallTop: new THREE.ConeGeometry(0.07, 0.18, 6),
    pole: new THREE.CylinderGeometry(0.03, 0.035, 1.3, 6),
    pennant: new THREE.ConeGeometry(0.14, 0.45, 3),
    gem: new THREE.OctahedronGeometry(0.11),
    obelisk: new THREE.CylinderGeometry(0.08, 0.14, 0.9, 4),
    ring: new THREE.TorusGeometry(0.2, 0.022, 5, 18),
  });
}
export function snowLordPlotPiece(piece, g, i) {
  const m = mats();
  const P = pieceGeos();
  piece(g, P.base, m.snow, 0, 0.07, 0);
  if (i % 2 === 0) {
    // 冰晶群
    piece(g, P.crys, m.ice, 0, 0.5, 0);
    piece(g, P.crysTop, m.ice, 0, 0.98, 0);
    const a = piece(g, P.small, m.ice, 0.16, 0.32, 0.05);
    a.rotation.z = -0.35;
    const b = piece(g, P.small, m.ice, -0.14, 0.3, -0.06);
    b.rotation.z = 0.4;
    piece(g, P.gem, m.gem, 0, 1.3, 0).scale.y = 1.5;
  } else {
    // 銀桿 + 藍色三角旗
    piece(g, P.pole, m.silver, 0, 0.78, 0);
    const pen = piece(g, P.pennant, m.royal, 0.13, 1.25, 0);
    pen.rotation.z = -PI / 2;
    pen.scale.set(1, 1, 0.25);
    piece(g, P.gem, m.iceGlow, 0, 1.5, 0);
  }
}
export function winterGodPlotPiece(piece, g, i) {
  const m = mats();
  const P = pieceGeos();
  piece(g, P.base, m.divine, 0, 0.07, 0);
  if (i % 2 === 0) {
    const ob = piece(g, P.obelisk, m.runeStone, 0, 0.58, 0);
    ob.rotation.y = PI / 4;
    piece(g, P.gem, m.halo, 0, 1.25, 0).scale.y = 1.7;
    piece(g, P.ring, m.halo, 0, 1.25, 0).rotation.x = PI / 2;
  } else {
    piece(g, P.crys, m.divine, 0, 0.5, 0);
    piece(g, P.crysTop, m.divine, 0, 0.98, 0);
    piece(g, P.gem, m.haloInner, 0, 1.3, 0);
  }
}

// 圓形圍欄底：沿住個圓（閘口留空）放 InstancedMesh
function ringInstances(geo, mat, r, gateA, gap, step, y, { shadow = true, scaleY = 1, offsetA = 0, yaw = 0 } = {}) {
  const arc = TAU - gap * 2;
  const n = Math.max(1, Math.floor((r * arc) / step));
  const im = new THREE.InstancedMesh(geo, mat, n + 1);
  const mx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, scaleY, 1);
  const p = new THREE.Vector3();
  const list = [];
  for (let k = 0; k <= n; k++) {
    const a = gateA + gap + (k / n) * arc + offsetA;
    p.set(Math.cos(a) * r, y, Math.sin(a) * r);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + yaw); // yaw 0：本地 x 向外；-π/2：本地 x 沿住個圓
    im.setMatrixAt(k, mx.compose(p, q, s));
    list.push([p.x, p.z, a]);
  }
  im.castShadow = shadow;
  im.receiveShadow = true;
  return { im, list };
}
function ringTorus(g, r, gateA, gap, y, tube, mat) {
  const arc = TAU - gap * 2;
  const t = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 160, arc), mat);
  t.rotation.x = PI / 2;
  t.rotation.z = gateA + gap;
  t.position.y = y;
  g.add(t);
  return t;
}
// 閘口 group：x = 沿住圍欄，z = 向外
function gateGroup(g, r, gateA) {
  const gate = new THREE.Group();
  gate.position.set(Math.cos(gateA) * r, 0, Math.sin(gateA) * r);
  gate.rotation.y = -gateA + PI / 2;
  g.add(gate);
  return gate;
}

// 👑 Snow Lord 圍欄：冰磚矮牆 + 雪頂 + 水晶柱（每 ~3 米）+ 細旗 + 閘口冰塔 + 浮住嘅冰皇冠
export function buildSnowLordFence(cx, cz, r, gateA, gateHalf) {
  const m = mats();
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  const gap = gateHalf / r;
  // 冰磚（一格格，兩行錯開）
  const brick = new THREE.BoxGeometry(0.78, 0.36, 0.42);
  const b1 = ringInstances(brick, m.iceSolid, r, gateA, gap + 0.02, 0.82, 0.18, { yaw: -PI / 2 });
  const b2 = ringInstances(brick, m.iceSolid, r, gateA, gap + 0.05, 0.82, 0.55, { offsetA: 0.41 / r, yaw: -PI / 2 });
  g.add(b1.im, b2.im);
  ringTorus(g, r, gateA, gap + 0.03, 0.82, 0.2, m.snow).scale.z = 0.6; // 雪頂（扁）
  ringTorus(g, r - 0.24, gateA, gap + 0.03, 0.4, 0.025, m.iceGlow); // 內邊發光線
  // 水晶柱
  const crys = ringInstances(new THREE.CylinderGeometry(0.2, 0.24, 1.7, 6), m.ice, r, gateA, gap, 3, 0.85);
  const tips = ringInstances(new THREE.ConeGeometry(0.2, 0.55, 6), m.ice, r, gateA, gap, 3, 1.97, { shadow: false });
  const bases = ringInstances(new THREE.CylinderGeometry(0.34, 0.38, 0.3, 6), m.snow, r, gateA, gap, 3, 0.15);
  const gems = ringInstances(new THREE.OctahedronGeometry(0.12), m.gem, r, gateA, gap, 3, 2.5, { shadow: false, scaleY: 1.6 });
  g.add(crys.im, tips.im, bases.im, gems.im);
  // 細旗（每隔一條柱，向外掛）
  const flagGeo = new THREE.PlaneGeometry(0.5, 0.9);
  flagGeo.translate(0.25, -0.45, 0); // 旗邊貼住水晶柱，向外飄
  const flags = ringInstances(flagGeo, m.banner, r + 0.2, gateA, gap, 3, 2.05, { shadow: false });
  g.add(flags.im);
  // 閘口：兩座冰塔 + 橫樑 + 浮住嘅冰皇冠 + 大旗
  const gate = gateGroup(g, r, gateA);
  const span = gateHalf + 0.45;
  for (const s of [-1, 1]) {
    add(gate, new THREE.CylinderGeometry(0.6, 0.7, 0.4, 6), m.snow, s * span, 0.2, 0);
    add(gate, new THREE.CylinderGeometry(0.42, 0.5, 3.6, 6), m.iceSolid, s * span, 2.2, 0);
    add(gate, new THREE.CylinderGeometry(0.55, 0.55, 0.2, 6), m.silver, s * span, 4.05, 0, false);
    add(gate, new THREE.ConeGeometry(0.5, 1.6, 6), m.ice, s * span, 4.95, 0, false);
    add(gate, new THREE.OctahedronGeometry(0.16), m.gem, s * span, 5.95, 0, false).scale.y = 1.8;
    for (const [dx, dz, h] of [[0.5, 0.35, 0.9], [-0.45, 0.4, 0.7], [0.4, -0.45, 0.6]]) iceCrystal(gate, m.ice, s * span + dx * s, 0.1, dz, 0.13, h, dz * 0.4, -s * 0.35);
    add(gate, new THREE.BoxGeometry(0.06, 2.8, 0.06), m.iceGlow, s * span, 2.2, -0.48, false);
  }
  add(gate, new THREE.BoxGeometry(span * 2 + 0.6, 0.4, 0.8), m.iceSolid, 0, 4.0, 0);
  add(gate, new THREE.BoxGeometry(span * 2 + 0.7, 0.07, 0.86), m.silver, 0, 4.22, 0, false);
  for (let k = 0; k < 9; k++) icicle(gate, m.ice, -span + k * (span * 2 / 8), 3.8, -0.38, 0.05, 0.25 + (k % 3) * 0.15);
  const crown = buildIceCrown(1.0);
  crown.position.set(0, 5.1, 0);
  gate.add(crown);
  const crownGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x9fe6ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  crownGlow.position.set(0, 5.1, 0);
  crownGlow.scale.setScalar(2.4);
  gate.add(crownGlow);
  const glow = add(gate, new THREE.PlaneGeometry(span * 2.4, 2.4), additive(0x7fdcff, 0.4, { map: glowTexture() }), 0, 0.05, 0, false);
  glow.rotation.x = -PI / 2;
  g.userData = { kind: 'snowlord-fence', crown, crownGlow };
  return g;
}
// 👑 地塊中間：皇家霜花法陣 + 兩圈冰環 + 落雪
export function buildSnowLordCenter(cx, cz, r) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  const sigil = new THREE.Mesh(new THREE.PlaneGeometry(r * 2 - 0.8, r * 2 - 0.8), additive(0x8fe0ff, 0.3, { map: circleTexture(41, { runes: 0 }) }));
  sigil.rotation.x = -PI / 2;
  sigil.position.y = 0.07;
  sigil.renderOrder = 1;
  g.add(sigil);
  const rings = [0, 1].map((k) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.9 - k * 0.25, 0.04, 6, 96, TAU - 0.6 - k * 0.5), additive(k ? 0xffffff : 0x7fdcff, 0.55));
    ring.rotation.x = PI / 2;
    ring.position.y = 0.3 + k * 0.15;
    g.add(ring);
    return ring;
  });
  const fall = makeFall(80, r - 0.6, 8, 0.2);
  g.add(fall);
  g.userData = { kind: 'snowlord-center', sigil, rings, fall };
  return g;
}

// 🌌 Winter Godlike 圍欄：半透明冰欄杆（三條光欄）+ 符文碑（每 ~3 米，頂上浮細冰光環）+ 閘口大冰光環 + 光柱
export function buildWinterGodFence(cx, cz, r, gateA, gateHalf) {
  const m = mats();
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  const gap = gateHalf / r;
  ringTorus(g, r, gateA, gap, 0.12, 0.16, m.divine);
  ringTorus(g, r, gateA, gap, 1.0, 0.07, m.divine);
  ringTorus(g, r, gateA, gap, 0.45, 0.03, m.haloInner);
  ringTorus(g, r, gateA, gap, 0.75, 0.03, m.haloInner);
  // 冰欄杆柱仔
  const bal = ringInstances(new THREE.CylinderGeometry(0.05, 0.07, 0.85, 6), m.ice, r, gateA, gap, 0.45, 0.55);
  g.add(bal.im);
  // 符文碑
  const ob = ringInstances(new THREE.CylinderGeometry(0.14, 0.24, 1.9, 4), m.runeStone, r, gateA, gap, 3, 0.95);
  const obRune = ringInstances(new THREE.CylinderGeometry(0.17, 0.26, 1.5, 4, 1, true), m.runeCol, r, gateA, gap, 3, 0.95, { shadow: false });
  const obBase = ringInstances(new THREE.BoxGeometry(0.6, 0.2, 0.6), m.divine, r, gateA, gap, 3, 0.1);
  const obTop = ringInstances(new THREE.OctahedronGeometry(0.13), m.halo, r, gateA, gap, 3, 2.15, { shadow: false, scaleY: 1.7 });
  g.add(ob.im, obRune.im, obBase.im, obTop.im);
  // 碑頂浮住嘅細冰光環（會轉）
  const halos = new THREE.InstancedMesh(new THREE.TorusGeometry(0.24, 0.025, 5, 20), m.halo, ob.list.length);
  g.add(halos);
  // 閘口：兩支高符文碑 + 大冰光環 + 光柱
  const gate = gateGroup(g, r, gateA);
  const span = gateHalf + 0.45;
  for (const s of [-1, 1]) {
    add(gate, new THREE.BoxGeometry(0.9, 0.3, 0.9), m.divine, s * span, 0.15, 0);
    const o = add(gate, new THREE.CylinderGeometry(0.25, 0.42, 4.2, 4), m.runeStone, s * span, 2.4, 0);
    o.rotation.y = PI / 4;
    const rr = add(gate, new THREE.CylinderGeometry(0.29, 0.45, 3.6, 4, 1, true), m.runeCol, s * span, 2.4, 0, false);
    rr.rotation.y = PI / 4;
    add(gate, new THREE.OctahedronGeometry(0.22), m.halo, s * span, 4.9, 0, false).scale.y = 1.8;
  }
  const gateHalo = buildIceHalo(1.25, { spikes: 12, tube: 0.08 });
  gateHalo.position.set(0, 4.6, 0);
  gate.add(gateHalo);
  const haloGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xaef4ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  haloGlow.position.set(0, 4.6, 0);
  haloGlow.scale.setScalar(3.6);
  gate.add(haloGlow);
  const beam = add(gate, new THREE.CylinderGeometry(1.1, 0.9, 1, 20, 1, true), m.beam, 0, 0, 0, false);
  beam.scale.y = 18;
  beam.position.y = 9;
  const glow = add(gate, new THREE.PlaneGeometry(span * 2.4, 2.4), additive(0x8ff0ff, 0.45, { map: glowTexture() }), 0, 0.05, 0, false);
  glow.rotation.x = -PI / 2;
  g.userData = { kind: 'wintergod-fence', halos, posts: ob.list, gateHalo, haloGlow };
  return g;
}
// 🌌 地塊中間：符文法陣 + 一圈北極光簾 + 天上浮住嘅大冰光環 + 光點升
export function buildWinterGodCenter(cx, cz, r) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  const sigil = new THREE.Mesh(new THREE.PlaneGeometry(r * 2 - 0.8, r * 2 - 0.8), additive(0x8ff0ff, 0.32, { map: circleTexture(51, { runes: 36 }) }));
  sigil.rotation.x = -PI / 2;
  sigil.position.y = 0.07;
  sigil.renderOrder = 1;
  g.add(sigil);
  const curtain = auroraCurtain(r - 0.5, 4.2, 0, TAU, auroraPlot(), 96);
  curtain.position.y = 2.1 + 0.3;
  g.add(curtain);
  const halo = buildIceHalo(2.2, { spikes: 16, tube: 0.12 });
  halo.position.set(0, 9.5, 0);
  halo.rotation.x = -PI / 2; // 平放喺天上
  g.add(halo);
  const haloGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xaef4ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  haloGlow.position.set(0, 9.5, 0);
  haloGlow.material.opacity = 0.25;
  haloGlow.scale.setScalar(6);
  g.add(haloGlow);
  const rise = makeRise(70, r - 1, 9);
  g.add(rise);
  g.userData = { kind: 'wintergod-center', sigil, halo, haloGlow, rise };
  return g;
}

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const _mx = new THREE.Matrix4();
// 地塊圍欄／中間都用呢個
export function animateWinterPlot(g, time) {
  const u = g.userData;
  const m = mats();
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.6);
  switch (u.kind) {
    case 'snowlord-fence':
      u.crown.rotation.y = time * 0.5;
      u.crown.position.y = 5.1 + Math.sin(time * 1.2) * 0.1;
      u.crownGlow.material.opacity = 0.45 + pulse * 0.3;
      m.gem.emissiveIntensity = 1.4 + pulse * 0.9;
      m.iceGlow.emissiveIntensity = 1.6 + pulse * 1.2;
      break;
    case 'snowlord-center':
      u.sigil.rotation.z = time * 0.05;
      u.sigil.material.opacity = 0.24 + 0.1 * pulse;
      u.rings.forEach((r, k) => {
        r.rotation.z = (k ? -1 : 1) * time * 0.2;
        r.position.y = 0.3 + k * 0.15 + Math.sin(time * 1.5 + k) * 0.08;
      });
      animateFall(u.fall, time, u.fall.userData.fall);
      break;
    case 'wintergod-fence':
      u.posts.forEach(([x, z], k) => {
        _e.set(PI / 2 + Math.sin(time * 0.8 + k) * 0.3, 0, time * 0.9 + k);
        u.halos.setMatrixAt(k, _mx.compose(_v.set(x, 2.6 + Math.sin(time * 1.5 + k * 0.7) * 0.07, z), _q.setFromEuler(_e), _one));
      });
      u.halos.instanceMatrix.needsUpdate = true;
      animateIceHalo(u.gateHalo, time);
      u.haloGlow.material.opacity = 0.16 + pulse * 0.12;
      m.halo.emissiveIntensity = 0.6 + pulse * 0.45;
      m.runeGlow.opacity = 0.6 + 0.25 * Math.sin(time * 2.3);
      m.runeCol.opacity = m.runeGlow.opacity;
      break;
    case 'wintergod-center':
      auroraPlot().uniforms.uTime.value = time;
      u.sigil.rotation.z = -time * 0.04;
      u.sigil.material.opacity = 0.26 + 0.1 * pulse;
      animateIceHalo(u.halo, time, 0.6);
      u.halo.position.y = 9.5 + Math.sin(time * 0.8) * 0.2;
      u.haloGlow.position.y = u.halo.position.y;
      animateRise(u.rise, time);
      break;
    default:
  }
}
