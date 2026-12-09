// 🌠 STARFALL HEIGHTS（Issue #37，小朋友 2026-12）：跑步機／學生桌 Lv21 —— 最勁嗰級
// 「heights where stars fall」：
//  - 地上：兩級深藍星空八角台（金白色邊）+ 會轉嘅金色星座圈 + 一圈細水晶柱
//  - 後面：一大塊弧形夜空（銀河 + 星，喺日頭都見到）+ 一支好高嘅水晶尖塔（六角水晶 + 金台階），
//    塔頂一粒會轉嘅金色四角大星 + 星系漩渦；三個星座環（金環 + 星）圍住尖塔轉；一個金色月牙
//  - 螢幕／黑板：深藍星石柱 + 金箍 + 柱頂水晶 + 橫樑一排發光星
//  - 🌠 流星：幾粒流星由天上斜斜劃落嚟，撞落台度「爆」（星光 + 地上光圈）
//  - 三個浮空雲台（白雲 + 金台 + 水晶）上上落落；兩圈浮空星碎片圍住部機轉
//  - 前面：兩支星燈（金柱 + 會轉嘅星）+ 水晶堆；粒子：星塵慢慢升 + 閃
// 效能：唔郁嘅零件焊埋；細零件唔投影；冇 PointLight；粒子用 Points

import * as THREE from 'three';
import { PI, M, glowMat, additive, add, bake, mergeChildren, dotTexture, sparkTexture, makePoints } from './tierKit.js';

const GOLD = 0xffd54f;
const WHITE_GOLD = 0xfff3c4;
const STAR_BLUE = 0x82b1ff;

// hub.js applyTier：Lv21 跑步帶深藍會發光、扶手白金；學生桌變星空深藍木、黑板淡藍
export const STARFALL_LOOK = { belt: 0x1a2a7a, beltGlow: 0x1c2f8a, grip: WHITE_GOLD, wood: 0x1c2550, board: 0x9fb6ff };

// ---- 紋理：深藍星空機身 + 金邊 + 星座線 ----
let skinTex = null;
export function starfallTexture() {
  if (skinTex) return skinTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 128, 128);
  grd.addColorStop(0, '#0a1240');
  grd.addColorStop(0.5, '#16206a');
  grd.addColorStop(1, '#0c0a35');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  let s = 21;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  // 星座線
  g.strokeStyle = 'rgba(255,236,170,0.55)';
  g.lineWidth = 1;
  for (let k = 0; k < 3; k++) {
    let x = r() * 128;
    let y = r() * 128;
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < 4; i++) {
      x += (r() - 0.5) * 40;
      y += (r() - 0.5) * 40;
      g.lineTo(x, y);
      g.fillStyle = '#fff8e1';
      g.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    g.stroke();
  }
  // 星
  for (let i = 0; i < 90; i++) {
    g.fillStyle = ['#ffffff', '#fff3c4', '#82b1ff', '#e1bee7'][i % 4];
    const sz = r() < 0.12 ? 2 : 1;
    g.fillRect(r() * 128, r() * 128, sz, sz);
  }
  // 金邊面板
  g.strokeStyle = '#ffd54f';
  g.lineWidth = 2;
  g.strokeRect(2, 2, 124, 124);
  g.strokeStyle = 'rgba(255,213,79,0.5)';
  g.strokeRect(8, 8, 112, 112);
  skinTex = new THREE.CanvasTexture(c);
  skinTex.colorSpace = THREE.SRGBColorSpace;
  skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping;
  return skinTex;
}

// ---- 紋理：星座圈（白色，物料顏色染）----
let ringTex = null;
function constellationTexture() {
  if (ringTex) return ringTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  g.lineWidth = 4;
  for (const rr of [123, 100]) {
    g.beginPath();
    g.arc(0, 0, rr, 0, PI * 2);
    g.stroke();
  }
  // 刻度
  g.lineWidth = 3;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * PI * 2;
    const k = i % 4 ? 108 : 102;
    g.beginPath();
    g.moveTo(Math.cos(a) * k, Math.sin(a) * k);
    g.lineTo(Math.cos(a) * 118, Math.sin(a) * 118);
    g.stroke();
  }
  // 入面：12 個星座（點 + 線）
  let s = 9;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  g.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * PI * 2;
    const pts = Array.from({ length: 4 }, () => {
      const a = a0 + r() * 0.4;
      const rr = 40 + r() * 50;
      return [Math.cos(a) * rr, Math.sin(a) * rr];
    });
    g.beginPath();
    pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    for (const [x, y] of pts) g.fillRect(x - 3, y - 3, 6, 6);
  }
  // 中間四角星
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const rr = i % 2 ? 9 : 30;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  ringTex = new THREE.CanvasTexture(c);
  return ringTex;
}

// ---- 紋理：弧形夜空（上下透明、中間深藍紫 + 銀河 + 星）----
let skyTex = null;
function nightSkyTexture() {
  if (skyTex) return skyTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, 'rgba(6,8,40,0)');
  grd.addColorStop(0.15, 'rgba(8,10,48,0.95)');
  grd.addColorStop(0.55, 'rgba(30,14,84,0.97)');
  grd.addColorStop(0.85, 'rgba(14,30,100,0.75)');
  grd.addColorStop(1, 'rgba(14,30,100,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 256);
  // 銀河：斜斜一條光帶
  let s = 77;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 160; i++) {
    const t = r();
    const x = t * 512;
    const y = 200 - t * 150 + (r() - 0.5) * 50;
    const rad = 6 + r() * 16;
    const gg = g.createRadialGradient(x, y, 0, x, y, rad);
    gg.addColorStop(0, i % 3 ? 'rgba(180,160,255,0.12)' : 'rgba(255,230,180,0.12)');
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gg;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // 星（淨係中間有底色嗰度）
  for (let i = 0; i < 420; i++) {
    const y = 30 + r() * 200;
    g.fillStyle = ['#ffffff', '#fff3c4', '#b3c7ff', '#ffd1f5'][i % 4];
    const sz = r() < 0.08 ? 3 : r() < 0.3 ? 2 : 1;
    g.fillRect(r() * 512, y, sz, sz);
  }
  // 左右兩邊淡出（唔好見到硬邊）
  const fade = g.createLinearGradient(0, 0, 512, 0);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.2, 'rgba(0,0,0,1)');
  fade.addColorStop(0.8, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = fade;
  g.fillRect(0, 0, 512, 256);
  g.globalCompositeOperation = 'source-over';
  skyTex = new THREE.CanvasTexture(c);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.wrapS = THREE.RepeatWrapping;
  return skyTex;
}

// 四角星 shape（金色大星、星燈）
function starGeometry(rOut, rIn, depth) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 2;
    const rr = i % 2 ? rIn : rOut;
    if (i === 0) sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: rIn * 0.25, bevelSegments: 1 });
  geo.center();
  return geo;
}

// 水晶（六角柱 + 尖頂）
function crystal(stat, mat, x, y, z, r, h, rx = 0, rz = 0) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(r, r * 1.1, h, 6), mat, 0, h / 2, 0, false);
  add(g, new THREE.ConeGeometry(r, r * 2.2, 6), mat, 0, h + r * 1.1, 0, false);
  g.position.set(x, y, z);
  g.rotation.set(rx, 0, rz);
  stat.add(g);
  return g;
}

// 浮空雲台
function buildCloudPlatform(mats, r, seed) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(r, r * 0.85, 0.25, 8), mats.marble, 0, 0, 0, false);
  add(g, new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.08, 8), mats.gold, 0, 0.1, 0, false);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2 + seed;
    add(g, new THREE.IcosahedronGeometry(r * (0.4 + (k % 3) * 0.1), 0), mats.cloud, Math.cos(a) * r * 0.65, -0.3 - (k % 2) * 0.15, Math.sin(a) * r * 0.65, false);
  }
  const cr = add(g, new THREE.OctahedronGeometry(0.22), mats.crystal, 0, 0.62, 0, false);
  cr.scale.set(1, 2.4, 1);
  add(g, new THREE.OctahedronGeometry(0.12), mats.crystal, r * 0.45, 0.35, 0.1, false).scale.set(1, 2, 1);
  add(g, new THREE.OctahedronGeometry(0.1), mats.starGlow, -r * 0.5, 0.35, -0.1, false);
  return mergeChildren(g);
}

// 流星：頭（發光八面體）+ 兩塊交叉嘅尾巴
let trailTex = null;
function trailTexture() {
  if (trailTex) return trailTex;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 128, 0, 0);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,230,160,0.7)');
  grd.addColorStop(1, 'rgba(120,150,255,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(16, 128);
  g.lineTo(2, 100);
  g.lineTo(14, 0);
  g.lineTo(18, 0);
  g.lineTo(30, 100);
  g.closePath();
  g.fill();
  trailTex = new THREE.CanvasTexture(c);
  return trailTex;
}
function buildMeteor(mats) {
  const g = new THREE.Group();
  const head = add(g, new THREE.OctahedronGeometry(0.22), mats.meteorHead, 0, 0, 0, false);
  const tm = additive(0xffffff, 0.9, { map: trailTexture() });
  const geo = new THREE.PlaneGeometry(0.55, 3.4).translate(0, 1.6, 0); // 尾巴向 +y（之後轉去流星後面）
  for (const ry of [0, PI / 2]) add(g, geo, tm, 0, 0, 0, false).rotation.y = ry;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0xfff3c4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(1.1);
  g.add(glow);
  g.userData = { head, trailMat: tm };
  return g;
}

// 石門框：深藍星石柱 + 金箍 + 柱頂水晶 + 橫樑一排星
function buildGate(stat, mats, { cy, z, w, h }) {
  const px = w / 2 + 0.4;
  const top = cy + h / 2 + 0.25;
  for (const s of [-1, 1]) {
    add(stat, new THREE.BoxGeometry(0.55, top, 0.6), mats.body, s * px, top / 2, z);
    add(stat, new THREE.BoxGeometry(0.78, 0.26, 0.8), mats.gold, s * px, 0.13, z);
    for (const t of [0.3, 0.62]) add(stat, new THREE.BoxGeometry(0.66, 0.1, 0.7), mats.gold, s * px, top * t, z);
    add(stat, new THREE.BoxGeometry(0.05, top * 0.7, 0.05), mats.starGlow, s * px, top * 0.5, z + 0.31, false);
    crystal(stat, mats.crystal, s * px, top + 0.55, z, 0.2, 0.9);
    crystal(stat, mats.crystal, s * (px + 0.22), top + 0.5, z, 0.1, 0.5, 0, -s * 0.45);
  }
  add(stat, new THREE.BoxGeometry(w + 1.7, 0.5, 0.75), mats.body, 0, top + 0.25, z);
  add(stat, new THREE.BoxGeometry(w + 1.8, 0.1, 0.82), mats.gold, 0, top + 0.02, z);
  add(stat, new THREE.BoxGeometry(w + 1.8, 0.1, 0.82), mats.gold, 0, top + 0.5, z);
  for (let i = 0; i < 7; i++) {
    const st = add(stat, new THREE.OctahedronGeometry(i === 3 ? 0.2 : 0.11), i === 3 ? mats.gold : mats.starGlow, (i - 3) * 0.55, top + 0.26, z + 0.4, false);
    st.scale.z = 0.4;
  }
  return { top, px };
}

export function buildStarfallTier(group, kind = 'treadmill') {
  const table = kind === 'table';
  const GZ = table ? -2.6 : -3.3;
  const tex = starfallTexture();
  const mats = {
    body: M(0xffffff, { map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.3 }),
    navy: M(0x18225e, { roughness: 0.4, metalness: 0.4 }),
    marble: M(0xf5f3ff, { roughness: 0.45, emissive: 0x9fa8da, emissiveIntensity: 0.15 }),
    gold: M(0xffd54f, { metalness: 0.9, roughness: 0.22, emissive: 0x8a6000, emissiveIntensity: 0.7 }),
    crystal: M(0x9fc0ff, { roughness: 0.08, metalness: 0.2, emissive: 0x3d5afe, emissiveIntensity: 0.5, flatShading: true, transparent: true, opacity: 0.88 }),
    spire: M(0xa8c4ff, { roughness: 0.06, metalness: 0.25, emissive: 0x304ffe, emissiveIntensity: 0.45, flatShading: true }),
    starGlow: glowMat(WHITE_GOLD, 3),
    bigStar: M(0xffe082, { metalness: 0.6, roughness: 0.2, emissive: 0xffc400, emissiveIntensity: 2.6 }),
    moon: M(0xffe082, { roughness: 0.4, emissive: 0xffb300, emissiveIntensity: 1.0, flatShading: true }),
    cloud: M(0xe8eaf6, { roughness: 1, flatShading: true, emissive: 0x7986cb, emissiveIntensity: 0.12 }),
    meteorHead: glowMat(0xffffff, 5),
    shard: M(0xfff8e1, { emissive: GOLD, emissiveIntensity: 2.2, flatShading: true }),
    shardBlue: M(0xe3f2fd, { emissive: STAR_BLUE, emissiveIntensity: 2.2, flatShading: true }),
  };
  const stat = new THREE.Group();

  // ---- 地上：兩級深藍星空八角台 + 金白邊 + 一圈水晶柱 ----
  const pad1 = add(stat, new THREE.CylinderGeometry(3.85, 4.05, 0.18, 8), mats.body, 0, 0.09, -0.5);
  pad1.rotation.y = PI / 8;
  const pad2 = add(stat, new THREE.CylinderGeometry(3.4, 3.6, 0.12, 8), mats.navy, 0, 0.24, -0.5);
  pad2.rotation.y = PI / 8;
  const edge = add(stat, new THREE.TorusGeometry(4.05, 0.045, 4, 8), mats.starGlow, 0, 0.07, -0.5, false);
  edge.rotation.set(PI / 2, 0, PI / 8);
  const edge2 = add(stat, new THREE.TorusGeometry(3.6, 0.03, 4, 8), mats.gold, 0, 0.3, -0.5, false);
  edge2.rotation.set(PI / 2, 0, PI / 8);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * PI * 2 + PI / 12;
    if (Math.sin(a) > 0.45) continue; // 前面入口留空
    const x = Math.cos(a) * 3.75;
    const z = -0.5 + Math.sin(a) * 3.75;
    add(stat, new THREE.BoxGeometry(0.3, 0.3, 0.3), mats.gold, x, 0.3, z);
    crystal(stat, mats.crystal, x, 0.42, z, 0.12, 0.35 + (k % 3) * 0.2);
  }
  const ring = add(group, new THREE.CircleGeometry(3.35, 64), additive(GOLD, 0.65, { map: constellationTexture() }), 0, 0.32, -0.5, false);
  ring.rotation.x = -PI / 2;
  ring.renderOrder = 2;

  // ---- 後面：弧形夜空 ----
  const H = table ? 12.6 : 13.6;
  const skyMat = new THREE.MeshBasicMaterial({ map: nightSkyTexture(), transparent: true, side: THREE.BackSide, depthWrite: false, fog: false }); // 淨係前面睇到（後面行過嚟唔會見到一塊黑幕）
  const sky = add(group, new THREE.CylinderGeometry(7, 7, H + 3, 32, 1, true, PI * 0.56, PI * 0.88), skyMat, 0, (H + 3) / 2 + 0.3, GZ + 1.2, false);
  sky.scale.x = 0.74;
  sky.renderOrder = -1;

  // ---- 水晶尖塔 ----
  const SZ = GZ - 2.0;
  add(stat, new THREE.BoxGeometry(3.4, 0.6, 3.0), mats.body, 0, 0.3, SZ);
  add(stat, new THREE.BoxGeometry(2.6, 0.6, 2.3), mats.body, 0, 0.9, SZ);
  add(stat, new THREE.BoxGeometry(3.5, 0.1, 3.1), mats.gold, 0, 0.62, SZ, false);
  add(stat, new THREE.BoxGeometry(2.7, 0.1, 2.4), mats.gold, 0, 1.22, SZ, false);
  const spireH = H - 2.8;
  add(stat, new THREE.CylinderGeometry(0.7, 0.95, spireH, 6), mats.spire, 0, 1.2 + spireH / 2, SZ);
  add(stat, new THREE.ConeGeometry(0.7, 2.0, 6), mats.spire, 0, 1.2 + spireH + 1.0, SZ);
  for (const t of [0.22, 0.5, 0.78]) add(stat, new THREE.CylinderGeometry(0.82, 0.82, 0.16, 6), mats.gold, 0, 1.2 + spireH * t, SZ, false);
  // 尖塔腳嘅細水晶
  for (const [x, z, h, rz, rx] of [[-1.2, 0.3, 2.2, 0.35, 0.1], [1.25, 0.2, 2.6, -0.3, -0.1], [-0.9, -0.8, 1.6, 0.4, -0.3], [1.0, -0.8, 1.4, -0.45, -0.3], [0.2, 1.0, 1.2, 0.1, 0.4]]) {
    crystal(stat, mats.crystal, x, 1.1, SZ + z, 0.28, h, rx, rz);
  }
  const topY = 1.2 + spireH + 2.4;
  // 塔頂：金色四角大星 + 光暈 + 星系漩渦
  const bigStar = add(group, starGeometry(1.1, 0.32, 0.25), mats.bigStar, 0, topY, SZ, false);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: 0xfff3c4, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.copy(bigStar.position);
  halo.scale.setScalar(4.2);
  group.add(halo);

  // ---- 金色月牙（掛喺尖塔前面）----
  const moonY = table ? 8.4 : 9.1;
  const moon = add(group, new THREE.TorusGeometry(1.05, 0.34, 5, 14, PI * 1.25), mats.moon, -0.05, moonY, SZ + 1.2, false);
  moon.rotation.z = PI * 0.12;
  moon.userData.y = moonY;

  // ---- 星座環（三個，圍住尖塔轉）----
  const rings = [[2.0, 0.55, 0.3, 5], [2.7, -0.4, 0.5, 6], [3.3, 0.25, -0.45, 7]].map(([r, tx, tz, n], i) => {
    const tilt = new THREE.Group();
    tilt.position.set(0, (table ? 5.6 : 6.3) + i * 1.5, SZ);
    tilt.rotation.set(tx, 0, tz);
    const spin = new THREE.Group();
    tilt.add(spin);
    const tor = add(spin, new THREE.TorusGeometry(r, 0.035, 4, 48), mats.gold, 0, 0, 0, false);
    tor.rotation.x = PI / 2;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * PI * 2;
      const st = add(spin, new THREE.OctahedronGeometry(k % 2 ? 0.1 : 0.15), mats.starGlow, Math.cos(a) * r, 0, Math.sin(a) * r, false);
      st.scale.y = 1.6;
    }
    group.add(mergeChildren(tilt));
    spin.userData.speed = (i % 2 ? -1 : 1) * (0.35 + i * 0.12);
    return spin;
  });

  // ---- 石門框 ----
  const gateSpec = table ? { cy: 2.35, z: -1.62, w: 3.8, h: 2.3 } : { cy: 3.35, z: -2.9, w: 3.4, h: 2.15 };
  buildGate(stat, mats, gateSpec);

  // ---- 浮空雲台 ----
  const platforms = [
    [-4.3, table ? 6.0 : 6.7, GZ + 1.8, 0.85],
    [4.4, table ? 7.0 : 7.7, GZ + 1.2, 0.8],
    [-3.4, H - 1.0, GZ - 0.6, 0.65],
  ].map(([x, y, z, r], i) => {
    const p = buildCloudPlatform(mats, r, i);
    p.position.set(x, y, z);
    p.userData.y = y;
    p.userData.phase = i * 2.1;
    group.add(p);
    return p;
  });

  // ---- 浮空星碎片（兩圈）----
  const shardRings = [0, 1].map((i) => {
    const g = new THREE.Group();
    g.position.set(0, 0, -0.5);
    const n = 6;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * PI * 2 + i * 0.5;
      const r = 3.9 + i * 0.5;
      const sh = add(g, new THREE.OctahedronGeometry(0.16 + (k % 2) * 0.06), (k + i) % 2 ? mats.shard : mats.shardBlue, Math.cos(a) * r, 2.4 + i * 1.8 + Math.sin(k * 2) * 0.4, Math.sin(a) * r, false);
      sh.scale.y = 1.8;
      sh.rotation.z = k * 0.6;
    }
    group.add(mergeChildren(g));
    g.userData.speed = i ? -0.22 : 0.3;
    return g;
  });

  // ---- 前面：星燈 + 水晶堆 ----
  const lampStars = [];
  for (const s of [-1, 1]) {
    const x = s * 2.95;
    const z = 2.35;
    add(stat, new THREE.BoxGeometry(0.5, 0.3, 0.5), mats.body, x, 0.15, z);
    add(stat, new THREE.BoxGeometry(0.14, 1.9, 0.14), mats.gold, x, 1.1, z);
    add(stat, new THREE.BoxGeometry(0.4, 0.08, 0.4), mats.gold, x, 2.05, z, false);
    const st = add(group, starGeometry(0.34, 0.1, 0.08), mats.bigStar, x, 2.5, z, false);
    lampStars.push(st);
    for (const [dx, dz, h, rot] of [[0.6, -0.5, 0.7, 0.3], [0.85, -0.1, 0.45, -0.4], [0.45, -0.85, 0.4, 0.6]]) {
      crystal(stat, mats.crystal, x + s * dx, 0.05, z + dz, 0.13, h, 0, rot * s);
    }
  }
  const lampGlow = lampStars.map((st) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0xffe082, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.copy(st.position);
    sp.scale.setScalar(1.3);
    group.add(sp);
    return sp;
  });

  // ---- 🌠 流星 + 爆開 ----
  const meteors = [0, 1, 2, 3].map((i) => {
    const m = buildMeteor(mats);
    group.add(m);
    const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: 0xfff3c4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    group.add(burst);
    const shock = add(group, new THREE.RingGeometry(0.7, 0.85, 40), additive(GOLD, 0.8), 0, 0.36, 0, false);
    shock.rotation.x = -PI / 2;
    return { m, burst, shock, cycle: -1, from: new THREE.Vector3(), to: new THREE.Vector3(), offset: i * 0.83 };
  });

  // ---- 粒子：星塵升 + 塔頂星系漩渦 ----
  const ND = 44;
  const motes = makePoints(group, ND + 30, [WHITE_GOLD, 0xffffff, STAR_BLUE, 0xffd1f5], 0.2);

  const baked = bake(stat, group);
  group.userData = { ring, sky, skyMat, bigStar, halo, moon, rings, platforms, shardRings, lampStars, lampGlow, meteors, motes, ND, topY, SZ, GZ, H, baked, starGlow: mats.starGlow, crystal: mats.crystal, spire: mats.spire };
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();
export function animateStarfallTier(group, station, time) {
  const u = group.userData;
  const tw = 0.5 + 0.5 * Math.sin(time * 1.6);
  station.baseMat.emissiveIntensity = 0.5 + tw * 0.3;
  u.starGlow.emissiveIntensity = 2.2 + Math.sin(time * 3.1) * 0.9;
  u.crystal.emissiveIntensity = 0.4 + tw * 0.35;
  u.spire.emissiveIntensity = 0.35 + tw * 0.3;
  u.ring.rotation.z = -time * 0.12;
  u.ring.material.opacity = 0.5 + tw * 0.3;
  // 塔頂大星：轉 + 光暈一下下大
  u.bigStar.rotation.y = time * 0.9;
  u.bigStar.position.y = u.topY + Math.sin(time * 1.2) * 0.15;
  u.halo.position.y = u.bigStar.position.y;
  u.halo.scale.setScalar(3.8 + Math.sin(time * 2.4) * 0.6);
  u.halo.material.rotation = time * 0.2;
  u.moon.position.y = u.moon.userData.y + Math.sin(time * 0.7) * 0.18;
  u.moon.rotation.y = Math.sin(time * 0.4) * 0.25;
  u.rings.forEach((r) => (r.rotation.y = time * r.userData.speed));
  u.shardRings.forEach((g, i) => {
    g.rotation.y = time * g.userData.speed;
    g.position.y = Math.sin(time * 0.9 + i) * 0.25;
  });
  u.platforms.forEach((p) => {
    p.position.y = p.userData.y + Math.sin(time * 0.75 + p.userData.phase) * 0.3;
    p.rotation.y = time * 0.1 + p.userData.phase;
  });
  u.lampStars.forEach((st, i) => {
    st.rotation.y = time * 1.4 + i;
    u.lampGlow[i].material.opacity = 0.55 + Math.abs(Math.sin(time * 2 + i)) * 0.35;
  });
  // 🌠 流星：每粒 3.3 秒一轉 —— 頭 0.9 秒劃落嚟，之後爆開 1 秒
  const P = 3.3;
  for (const mt of u.meteors) {
    const t = time / P + mt.offset;
    const cyc = Math.floor(t);
    const k = (t - cyc) * P; // 秒
    if (cyc !== mt.cycle) {
      mt.cycle = cyc;
      let s = (cyc * 7919 + Math.round(mt.offset * 100)) % 233280;
      const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
      const a = r() * PI * 2;
      const rr = 1.6 + r() * 2.0;
      mt.to.set(Math.cos(a) * rr, 0.38, -0.5 + Math.sin(a) * rr * 0.9);
      const side = r() < 0.5 ? -1 : 1;
      mt.from.set(mt.to.x + side * (5 + r() * 3), 17 + r() * 4, mt.to.z - 2 - r() * 3);
      _d.subVectors(mt.from, mt.to).normalize();
      mt.m.quaternion.setFromUnitVectors(Y_AXIS, _d); // 尾巴指返去天上
    }
    const fall = 0.9;
    if (k < fall) {
      const f = k / fall;
      mt.m.visible = true;
      mt.m.position.lerpVectors(mt.from, mt.to, f * f * 0.3 + f * 0.7);
      mt.m.userData.trailMat.opacity = 0.9;
      mt.burst.visible = mt.shock.visible = false;
    } else {
      mt.m.visible = false;
      const b = (k - fall) / 1.0;
      const on = b < 1;
      mt.burst.visible = mt.shock.visible = on;
      if (on) {
        mt.burst.position.set(mt.to.x, mt.to.y + 0.4, mt.to.z);
        mt.burst.scale.setScalar(0.5 + Math.sin(Math.min(1, b * 2.5) * PI * 0.5) * 3.2);
        mt.burst.material.opacity = 1 - b;
        mt.burst.material.rotation = b * 1.5;
        mt.shock.position.set(mt.to.x, 0.36, mt.to.z);
        mt.shock.scale.setScalar(1 + b * 2.8);
        mt.shock.material.opacity = 0.85 * (1 - b);
      }
    }
  }
  // 星塵 + 漩渦
  const pos = u.motes.geometry.attributes.position.array;
  u.motes.userData.seeds.forEach(([a, b, c], i) => {
    if (i < u.ND) {
      const k = (time * (0.08 + b * 0.08) + c) % 1;
      const ang = a * PI * 2 + time * 0.1;
      const rr = 1 + b * 3.2;
      pos[i * 3] = Math.cos(ang) * rr;
      pos[i * 3 + 1] = 0.4 + k * 9;
      pos[i * 3 + 2] = -0.5 + Math.sin(ang) * rr * 0.9;
    } else {
      const ang = time * (0.9 + b * 0.5) + a * PI * 2;
      const rr = 0.9 + c * 1.6;
      pos[i * 3] = Math.cos(ang) * rr;
      pos[i * 3 + 1] = u.topY - 0.3 + (b - 0.5) * 0.6 + Math.sin(ang * 2) * 0.15;
      pos[i * 3 + 2] = u.SZ + Math.sin(ang) * rr;
    }
  });
  u.motes.geometry.attributes.position.needsUpdate = true;
}
