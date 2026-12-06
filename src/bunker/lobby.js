// ❄️ Snowy Bunker 大堂（Issue #33 小朋友：「you'll travel to the snowy bunker when you'll see something similar to the Halloween tower but
//   different so there will be a frozen stall, three platforms have from easy to hard, a class stall, and of course the train station to return」）
// 2026-12-06 小朋友：「MAKE THE BUNKER SMALLER WITH A ROOF ... THE CLASS STALL IS SOO UGLY」
//   → 細咗嘅室內碉堡大堂（長方形 48 × 44 米，天花 9.5 米高）：混凝土牆 + 柱、鋼樑天花、吊住嘅燈條、風喉、牆邊水管、結霜冰柱
//   北：🟢🟡🔴 三個難度台（發光圓台 + 冰拱門 + 牌），後面係去 Frozen City 嘅防爆大閘 → 企上去撳 E = 出發
//   西：🧊 Frozen Shop（冰屋攤位）；東：🎭 Class Stall（重做：霓虹招牌、條紋帳篷、10 個職業發光海報、櫃枱、兩個假人）
//   南：🚂 Jolly Train 月台（返 Hub），路軌兩頭入隧道
//   中間：作戰地圖枱（全息城市）+ 吊牌
// 效能：唔用 PointLight（燈 = emissive + Bloom）；唔郁嘅嘢 mergeStatic 焊埋；天花唔投影
// 用法：const lobby = buildLobby(scene) → { group, boxes, atmos, indoor, update(time), padAt(pos), nearShop(pos), nearClasses(pos), nearTrain(pos), setPadText(mode, best) }

import * as THREE from 'three';
import { BUNKER_LOBBY as L, LOBBY_PADS, LOBBY_SHOP, LOBBY_CLASSES, LOBBY_TRAIN, RUN_MODES } from './shape.js';
import { M, GLOW, add, box, cyl, sphere, seeded, mergeStatic, buildHollyTrain } from '../winterModels.js';
import { makeSign, dynamicSign, THEMES } from '../signs.js';
import { BUNKER_CLASSES, BUNKER_CLASS_ORDER } from '../data/bunkerClasses.js';

const PI = Math.PI;
const W = L.halfW; // 牆內面 x = ±W
const D = L.halfD; // 牆內面 z = ±D
const CEIL = L.ceil;
const FONT = "'Fredoka', 'Arial Rounded MT Bold', 'Segoe UI', sans-serif";

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// 方塊：每面 UV 按尺寸鋪（ux 米 = 一格闊，uy 米 = 一格高；頂／底面用 ux）
function panelBox(w, h, d, ux, uy = ux) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d / ux, h / uy], [d / ux, h / uy], [w / ux, d / ux], [w / ux, d / ux], [w / ux, h / uy], [w / ux, h / uy]];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
    }
  return g;
}

// 混凝土地（一格 = 4 米：2 米一條縫、污漬、刮痕）
const floorTex = () => canvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#6f7880';
  ctx.fillRect(0, 0, w, h);
  const r = seeded(5);
  for (let i = 0; i < 2600; i++) {
    const g = 90 + r() * 50;
    ctx.fillStyle = `rgba(${g},${g + 5},${g + 10},0.35)`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
  for (let i = 0; i < 7; i++) {
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 30 + r() * 60);
    gr.addColorStop(0, 'rgba(40,45,50,0.18)');
    gr.addColorStop(1, 'rgba(40,45,50,0)');
    ctx.save();
    ctx.translate(r() * w, r() * h);
    ctx.fillStyle = gr;
    ctx.fillRect(-90, -90, 180, 180);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(30,34,38,0.7)';
  for (const p of [0, 256]) {
    ctx.fillRect(0, p, w, 3);
    ctx.fillRect(p, 0, 3, h);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (const p of [3, 259]) {
    ctx.fillRect(0, p, w, 2);
    ctx.fillRect(p, 0, 2, h);
  }
});
// 牆：一格 = 4 米闊 × 全高（底：黃黑警告帶；中：混凝土板 + 螺絲；頂：結霜）
const wallTex = () => canvasTex(256, 608, (ctx, w, h) => {
  ctx.fillStyle = '#7d868e';
  ctx.fillRect(0, 0, w, h);
  const r = seeded(11);
  for (let i = 0; i < 2400; i++) {
    const g = 105 + r() * 50;
    ctx.fillStyle = `rgba(${g},${g + 4},${g + 10},0.35)`;
    ctx.fillRect(r() * w, r() * h, 2, 2);
  }
  // 混凝土板縫 + 螺絲
  ctx.fillStyle = 'rgba(35,40,46,0.55)';
  for (const y of [150, 300, 450]) ctx.fillRect(0, y, w, 3);
  ctx.fillRect(0, 0, 3, h);
  ctx.fillStyle = 'rgba(40,44,50,0.6)';
  for (const y of [150, 300, 450]) for (const x of [18, 128, 238]) {
    ctx.beginPath();
    ctx.arc(x, y + 14, 4, 0, PI * 2);
    ctx.fill();
  }
  // 漏水痕
  for (let i = 0; i < 6; i++) {
    const x = r() * w;
    const gr = ctx.createLinearGradient(0, 40, 0, 260 + r() * 200);
    gr.addColorStop(0, 'rgba(60,70,80,0.25)');
    gr.addColorStop(1, 'rgba(60,70,80,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x, 40, 6 + r() * 10, 420);
  }
  // 頂：霜
  const fr = ctx.createLinearGradient(0, 0, 0, 90);
  fr.addColorStop(0, 'rgba(230,244,255,0.95)');
  fr.addColorStop(1, 'rgba(230,244,255,0)');
  ctx.fillStyle = fr;
  ctx.fillRect(0, 0, w, 90);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = 'rgba(235,246,255,0.8)';
    ctx.fillRect(r() * w, 0, 2 + r() * 4, 20 + r() * 60);
  }
  // 底：警告帶
  const by = h - 52;
  ctx.fillStyle = '#1d1f22';
  ctx.fillRect(0, by, w, 40);
  ctx.fillStyle = '#f9a825';
  for (let x = -64; x < w + 64; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, by + 40);
    ctx.lineTo(x + 20, by + 40);
    ctx.lineTo(x + 60, by);
    ctx.lineTo(x + 40, by);
    ctx.fill();
  }
  ctx.fillStyle = '#555c63';
  ctx.fillRect(0, h - 12, w, 12);
});
// 天花：深色混凝土板
const ceilTex = () => canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#4a525a';
  ctx.fillRect(0, 0, w, h);
  const r = seeded(17);
  for (let i = 0; i < 1500; i++) {
    const g = 60 + r() * 40;
    ctx.fillStyle = `rgba(${g},${g + 5},${g + 10},0.4)`;
    ctx.fillRect(r() * w, r() * h, 2, 2);
  }
  ctx.fillStyle = 'rgba(20,24,28,0.7)';
  ctx.fillRect(0, 0, w, 3);
  ctx.fillRect(0, 0, 3, h);
});
// 觀察窗外面：暴風雪
const blizzardTex = () => canvasTex(256, 128, (ctx, w, h) => {
  const gr = ctx.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#9fb9d4');
  gr.addColorStop(1, '#e6f0fa');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(120,145,170,0.8)'; // 遠山
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 32) ctx.lineTo(x, 70 + Math.sin(x * 0.05) * 18 + (x % 64 ? 10 : 0));
  ctx.lineTo(w, h);
  ctx.fill();
  const r = seeded(23);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 260; i++) ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
}, false);
// 中間地圖枱：藍色格仔 + 紅色路線
const mapTex = () => canvasTex(256, 160, (ctx, w, h) => {
  ctx.fillStyle = '#04223f';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(79,195,247,0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 16) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.strokeStyle = '#ff5252';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(20, h - 20);
  ctx.bezierCurveTo(90, h - 30, 80, 40, 150, 60);
  ctx.lineTo(w - 24, 24);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#69f0ae';
  ctx.beginPath();
  ctx.arc(w - 24, 24, 9, 0, PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('SAFE ZONE', w - 110, 18);
}, false);

// 🎭 Class Stall 海報牆：10 個職業（5 × 2），每格：職業顏色 + emoji + 名 + 價錢
function classBoardTex() {
  return canvasTex(1280, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#2a0f45');
    bg.addColorStop(1, '#160826');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const rr = (x, y, ww, hh, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + ww, y, x + ww, y + hh, r);
      ctx.arcTo(x + ww, y + hh, x, y + hh, r);
      ctx.arcTo(x, y + hh, x, y, r);
      ctx.arcTo(x, y, x + ww, y, r);
      ctx.closePath();
    };
    const cw = 240;
    const ch = 236;
    BUNKER_CLASS_ORDER.forEach((id, i) => {
      const c = BUNKER_CLASSES[id];
      const x = 16 + (i % 5) * (cw + 16);
      const y = 14 + Math.floor(i / 5) * (ch + 14);
      // 光暈
      ctx.save();
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 22;
      rr(x, y, cw, ch, 22);
      const g = ctx.createLinearGradient(0, y, 0, y + ch);
      g.addColorStop(0, c.color);
      g.addColorStop(1, '#1b1030');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#ffffff';
      rr(x, y, cw, ch, 22);
      ctx.stroke();
      // 圓形底 + emoji
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(x + cw / 2, y + 86, 62, 0, PI * 2);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `88px ${FONT}`;
      ctx.fillText(c.emoji, x + cw / 2, y + 90);
      // 名
      let size = 34;
      ctx.font = `bold ${size}px ${FONT}`;
      while (ctx.measureText(c.name.toUpperCase()).width > cw - 20 && size > 18) ctx.font = `bold ${--size}px ${FONT}`;
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#120720';
      ctx.strokeText(c.name.toUpperCase(), x + cw / 2, y + 172);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(c.name.toUpperCase(), x + cw / 2, y + 172);
      // 價錢牌
      const price = c.cost ? `❄️ ${c.cost}` : 'FREE';
      ctx.font = `bold 24px ${FONT}`;
      const pw = ctx.measureText(price).width + 28;
      rr(x + cw / 2 - pw / 2, y + 196, pw, 32, 16);
      ctx.fillStyle = c.cost ? '#0d47a1' : '#2e7d32';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(price, x + cw / 2, y + 213);
    });
  }, false);
}
// 帳篷前面嘅花邊（紫白條紋，下面一個個半圓）
function valanceTex(n) {
  return canvasTex(1024, 96, (ctx, w, h) => {
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? '#fff3e0' : '#8e24aa';
      ctx.beginPath();
      ctx.moveTo(i * sw, 0);
      ctx.lineTo((i + 1) * sw, 0);
      ctx.lineTo((i + 1) * sw, h - sw / 2);
      ctx.arc(i * sw + sw / 2, h - sw / 2 - 2, sw / 2, 0, PI, false);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffc107';
    ctx.fillRect(0, 0, w, 8);
  }, false);
}

export function buildLobby(scene) {
  const group = new THREE.Group();
  const live = new THREE.Group(); // 會郁嘅嘢（唔焊）
  group.add(live);
  scene.add(group);
  const boxes = [];
  const solid = (x, z, w, d, h, y0 = 0, extra = {}) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1: y0 + h, ...extra });
  const rand = seeded(2026);
  const X = (dx) => L.x + dx;
  const Z = (dz) => L.z + dz;
  const T = LOBBY_TRAIN;
  const TRACK_Z = T.z + 4.5; // 路軌中線
  const TUN = { z0: TRACK_Z - 2.6, z1: TRACK_Z + 2.6, h: 5.4 }; // 東西牆隧道口

  const steel = M(0x3d4a55, { metalness: 0.6, roughness: 0.45 });
  const beamMat = M(0x8d7a3a, { metalness: 0.5, roughness: 0.5 }); // 舊黃色鋼樑
  const darkMat = M(0x1b2229, { roughness: 0.9 });
  const frost = M(0xe8f4ff, { roughness: 0.9 });
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0.1, emissive: 0x4fc3f7, emissiveIntensity: 0.3 });
  const hazard = M(0xf9a825, { roughness: 0.6 });
  const lamp = GLOW(0xe3f2ff, 1.5);
  const warm = GLOW(0xffe0a0, 1.6);

  // ---------- 地面 ----------
  const ft = floorTex();
  ft.repeat.set((2 * W) / 4, (2 * D) / 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 2, 2 * D + 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.85, metalness: 0.05 }));
  floor.rotation.x = -PI / 2;
  floor.position.set(L.x, 0, L.z);
  floor.receiveShadow = true;
  group.add(floor);
  // 地上黃線：中間集合區長方形
  const lineY = 0.015;
  for (const [x, z, w, d] of [[0, -11, 30, 0.25], [0, 7, 30, 0.25], [-15, -2, 0.25, 18], [15, -2, 0.25, 18]]) add(group, box(w, 0.02, d), hazard, X(x), lineY, Z(z), false);
  // 地上：去商店／職業攤嘅箭咀（三角形 = 細扁圓柱 3 邊）
  for (const [x, rot] of [[-13.4, -PI / 2], [13.4, PI / 2]])
    for (let k = 0; k < 2; k++) add(group, cyl(0.7, 0.7, 0.02, 3), hazard, X(x + (x < 0 ? -k * 1.4 : k * 1.4)), lineY, Z(1), false).rotation.y = rot;

  // ---------- 牆（4 面，混凝土板）+ 隧道口 ----------
  const wt = wallTex();
  const wallMat = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.92 });
  const wall = (x, z, w, d, h, y0 = 0) => {
    const m = new THREE.Mesh(panelBox(w, h, d, 4, CEIL), wallMat);
    m.position.set(X(x), y0 + h / 2, Z(z));
    m.castShadow = false;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const WT = 1.2; // 牆厚
  wall(0, -D - WT / 2, 2 * W + 2 * WT, WT, CEIL); // 北
  wall(0, D + WT / 2, 2 * W + 2 * WT, WT, CEIL); // 南
  for (const s of [-1, 1]) {
    const x = s * (W + WT / 2);
    // 隧道口南北兩邊 + 上面
    wall(x, (-D + TUN.z0 - L.z) / 2, WT, TUN.z0 - L.z + D, CEIL);
    wall(x, (D + TUN.z1 - L.z) / 2, WT, D - (TUN.z1 - L.z), CEIL);
    const lt = new THREE.Mesh(panelBox(WT, CEIL - TUN.h, TUN.z1 - TUN.z0, 4, CEIL), wallMat);
    lt.position.set(X(x), TUN.h + (CEIL - TUN.h) / 2, (TUN.z0 + TUN.z1) / 2);
    group.add(lt);
    // 隧道口黃黑框
    const fx = X(s * (W - 0.05));
    add(group, box(0.3, TUN.h + 0.4, 0.4), hazard, fx, (TUN.h + 0.4) / 2, TUN.z0 - 0.2, false);
    add(group, box(0.3, TUN.h + 0.4, 0.4), hazard, fx, (TUN.h + 0.4) / 2, TUN.z1 + 0.2, false);
    add(group, box(0.3, 0.4, TUN.z1 - TUN.z0 + 0.8), hazard, fx, TUN.h + 0.2, (TUN.z0 + TUN.z1) / 2, false);
    for (let k = 0; k < 6; k++) add(group, box(0.32, 0.4, 0.42), darkMat, fx, 0.6 + k * 0.95, TUN.z0 - 0.2, false);
    for (let k = 0; k < 6; k++) add(group, box(0.32, 0.4, 0.42), darkMat, fx, 0.6 + k * 0.95, TUN.z1 + 0.2, false);
    // 隧道入面（黑）：地、兩邊牆、頂、盡頭
    const tx0 = W + WT;
    const tl = 12;
    const tcx = X(s * (tx0 + tl / 2));
    add(group, box(tl, 0.1, TUN.z1 - TUN.z0), darkMat, tcx, 0.0, (TUN.z0 + TUN.z1) / 2, false);
    add(group, box(tl, TUN.h, 0.4), darkMat, tcx, TUN.h / 2, TUN.z0 - 0.2, false);
    add(group, box(tl, TUN.h, 0.4), darkMat, tcx, TUN.h / 2, TUN.z1 + 0.2, false);
    add(group, box(tl, 0.4, TUN.z1 - TUN.z0 + 0.8), darkMat, tcx, TUN.h + 0.2, (TUN.z0 + TUN.z1) / 2, false);
    add(group, box(0.4, TUN.h, TUN.z1 - TUN.z0), M(0x0b0f13), X(s * (tx0 + tl)), TUN.h / 2, (TUN.z0 + TUN.z1) / 2, false);
    for (let k = 0; k < 3; k++) add(group, box(0.2, 0.3, 0.1), GLOW(0xff6d00, 1.8), X(s * (tx0 + 2 + k * 3.5)), 3.4, TUN.z0 + 0.05, false); // 隧道入面細燈
    // 訊號燈
    add(group, box(0.5, 1.4, 0.4), darkMat, X(s * (W - 0.4)), TUN.h + 1.2, TUN.z0 - 0.7, false);
    add(group, sphere(0.15, 8, 6), GLOW(0x00e676, 2.2), X(s * (W - 0.62)), TUN.h + 1.5, TUN.z0 - 0.7, false);
    add(group, sphere(0.15, 8, 6), M(0x5d1010), X(s * (W - 0.62)), TUN.h + 0.95, TUN.z0 - 0.7, false);
  }
  // 撞牆（全部封住，連隧道口：月台／火車已經擋住）
  solid(L.x, Z(-D - 1), 2 * W + 4, 2, CEIL + 1);
  solid(L.x, Z(D + 1), 2 * W + 4, 2, CEIL + 1);
  solid(X(-W - 1), L.z, 2, 2 * D + 4, CEIL + 1);
  solid(X(W + 1), L.z, 2, 2 * D + 4, CEIL + 1);
  solid(L.x, L.z, 2 * W + 4, 2 * D + 4, 1, CEIL); // 天花（跳唔出去）

  // 柱：沿牆每 8 米一支（混凝土 + 黃黑腳 + 籠燈）
  const pillar = (x, z, nx, nz) => {
    const along = Math.abs(nx) > 0; // 東西牆
    const pw = along ? 0.7 : 1.1;
    const pd = along ? 1.1 : 0.7;
    add(group, box(pw, CEIL, pd), M(0x6b747c, { roughness: 0.9 }), X(x), CEIL / 2, Z(z), false);
    add(group, box(pw + 0.08, 0.9, pd + 0.08), hazard, X(x), 0.45, Z(z), false);
    add(group, box(pw + 0.1, 0.3, pd + 0.1), darkMat, X(x), 0.9, Z(z), false);
    // 籠燈
    const lx = x + nx * 0.55;
    const lz = z + nz * 0.55;
    add(group, box(0.5, 0.35, 0.5), darkMat, X(lx), 6.2, Z(lz), false);
    add(group, box(0.36, 0.28, 0.36), warm, X(lx + nx * 0.1), 5.95, Z(lz + nz * 0.1), false);
    for (const o of [-0.16, 0.16]) add(group, box(along ? 0.04 : 0.4, 0.32, along ? 0.4 : 0.04), darkMat, X(lx + nx * 0.25 + (along ? 0 : o)), 5.95, Z(lz + nz * 0.25 + (along ? o : 0)), false);
  };
  for (let x = -W + 4; x <= W - 4; x += 8) {
    if (Math.abs(x) === 12) pillar(x, -D + 0.35, 0, 1); // 北牆：中間係大閘、兩邊係觀察窗
    pillar(x, D - 0.35, 0, -1);
  }
  for (let z = -D + 6; z <= D - 6; z += 8) {
    if (z + L.z > TUN.z0 - 1.5 && z + L.z < TUN.z1 + 1.5) continue;
    pillar(-W + 0.35, z, 1, 0);
    pillar(W - 0.35, z, -1, 0);
  }

  // 牆邊水管（紅、藍、灰，沿 4 面牆，高處）
  const pipes = [[7.4, 0.18, M(0xb71c1c, { metalness: 0.4, roughness: 0.45 })], [7.9, 0.14, M(0x1565c0, { metalness: 0.4, roughness: 0.45 })], [8.4, 0.24, M(0x90a4ae, { metalness: 0.7, roughness: 0.35 })]];
  for (const [y, r, mat] of pipes) {
    for (const s of [-1, 1]) {
      add(group, cyl(r, r, 2 * W, 10), mat, L.x, y, Z(s * (D - 0.95)), false).rotation.z = PI / 2;
      add(group, cyl(r, r, 2 * D, 10), mat, X(s * (W - 0.95)), y, L.z, false).rotation.x = PI / 2;
    }
  }
  // 水管托架 + 掣盒
  for (let x = -W + 8; x <= W - 8; x += 8) for (const s of [-1, 1]) add(group, box(0.12, 1.4, 0.7), darkMat, X(x), 7.9, Z(s * (D - 0.65)), false);
  for (let z = -D + 2; z <= D - 2; z += 8) for (const s of [-1, 1]) add(group, box(0.7, 1.4, 0.12), darkMat, X(s * (W - 0.65)), 7.9, Z(z), false);

  // ---------- 天花：混凝土板 + 鋼樑 + 燈條 + 風喉 ----------
  const ct = ceilTex();
  const slab = new THREE.Mesh(panelBox(2 * W + 2 * WT, 0.6, 2 * D + 2 * WT, 4), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.95, emissive: 0xffffff, emissiveMap: ct, emissiveIntensity: 0.35 }));
  slab.position.set(L.x, CEIL + 0.3, L.z);
  slab.receiveShadow = true;
  group.add(slab);
  for (let z = -D + 4; z <= D - 4; z += 6) {
    add(group, box(2 * W, 0.7, 0.3), beamMat, L.x, CEIL - 0.35, Z(z), false); // 腹板
    add(group, box(2 * W, 0.1, 0.8), beamMat, L.x, CEIL - 0.7, Z(z), false); // 下翼
    for (const s of [-1, 1]) add(group, box(0.9, 1.2, 0.9), steel, X(s * (W - 0.45)), CEIL - 0.6, Z(z), false); // 托
  }
  // 吊燈條（兩條鋼樑中間）
  for (let z = -D + 7; z <= D - 4; z += 6) {
    for (const x of [-14, 0, 14]) {
      add(group, box(7, 0.22, 0.6), darkMat, X(x), CEIL - 1.5, Z(z), false);
      add(group, box(6.7, 0.06, 0.42), lamp, X(x), CEIL - 1.63, Z(z), false);
      for (const o of [-3, 3]) add(group, box(0.04, 1.4, 0.04), darkMat, X(x + o), CEIL - 0.75, Z(z), false);
    }
  }
  // 大風喉（沿 z，兩條）+ 出風口
  for (const x of [-7, 7]) {
    add(group, box(1.3, 1.0, 2 * D), M(0x9eaab4, { metalness: 0.6, roughness: 0.4 }), X(x), CEIL - 1.25, L.z, false);
    for (let z = -D + 3; z <= D - 3; z += 3) add(group, box(1.38, 1.06, 0.12), steel, X(x), CEIL - 1.25, Z(z), false); // 接口
    for (let z = -D + 5; z <= D - 5; z += 9) {
      add(group, box(0.9, 0.06, 0.9), darkMat, X(x), CEIL - 1.77, Z(z), false);
      for (let k = -2; k <= 2; k++) add(group, box(0.85, 0.04, 0.06), steel, X(x), CEIL - 1.8, Z(z + k * 0.16), false);
    }
  }
  // 冰柱（鋼樑下面，近牆）+ 牆邊雪堆
  for (let i = 0; i < 70; i++) {
    const zz = -D + 4 + Math.floor(rand() * 8) * 6;
    const xx = (rand() < 0.5 ? -1 : 1) * (W - 1 - rand() * 9);
    const len = 0.4 + rand() * 1.0;
    add(group, cyl(0.1 + rand() * 0.08, 0.005, len, 5), iceMat, X(xx), CEIL - 0.75 - len / 2, Z(zz + (rand() - 0.5) * 0.5), false);
  }
  for (let i = 0; i < 26; i++) {
    const side = Math.floor(rand() * 4);
    const t = rand() * 2 - 1;
    let x = side < 2 ? t * (W - 2) : (side === 2 ? -1 : 1) * (W - 0.9);
    let z = side < 2 ? (side === 0 ? -1 : 1) * (D - 0.9) : t * (D - 2);
    if (z + L.z > T.z - 2) continue; // 月台嗰邊唔要
    const k = 0.5 + rand() * 0.8;
    add(group, sphere(1, 10, 6), frost, X(x), 0, Z(z), false).scale.set(1.6 * k, 0.5 * k, 1.2 * k);
  }

  // ---------- 北牆：去 Frozen City 嘅防爆大閘 + 兩個觀察窗 ----------
  {
    const dz = Z(-D + 0.2);
    add(group, box(10, 7.6, 0.5), hazard, L.x, 3.8, dz, false);
    for (let k = 0; k < 9; k++) add(group, box(0.6, 0.6, 0.52), darkMat, X(-4.7 + 0), 0.5 + k * 0.85, dz, false);
    for (let k = 0; k < 9; k++) add(group, box(0.6, 0.6, 0.52), darkMat, X(4.7), 0.5 + k * 0.85, dz, false);
    for (const s of [-1, 1]) {
      add(group, box(4.2, 6.6, 0.4), M(0x607d8b, { metalness: 0.75, roughness: 0.35 }), X(s * 2.15), 3.3, dz + 0.3);
      for (let k = 0; k < 5; k++) add(group, box(3.6, 0.14, 0.1), steel, X(s * 2.15), 0.9 + k * 1.2, dz + 0.55, false);
      add(group, box(0.25, 1.6, 0.2), M(0xffc107, { metalness: 0.5 }), X(s * 0.5), 3.1, dz + 0.6, false); // 把手
    }
    add(group, box(0.12, 6.6, 0.42), darkMat, L.x, 3.3, dz + 0.32, false); // 中間縫
    add(group, box(0.9, 0.5, 0.4), GLOW(0xff1744, 2.4), X(-3.6), 7.0, dz + 0.4, false);
    add(group, box(0.9, 0.5, 0.4), GLOW(0x00e676, 2.4), X(3.6), 7.0, dz + 0.4, false);
    // 觀察窗（外面落緊雪）
    const bmat = new THREE.MeshBasicMaterial({ map: blizzardTex() });
    for (const s of [-1, 1]) {
      const wx = X(s * 19.5);
      add(group, box(6.4, 3.0, 0.5), darkMat, wx, 4.6, dz + 0.05, false);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.4), bmat);
      pane.position.set(wx, 4.6, dz + 0.32);
      group.add(pane);
      for (const o of [-1, 1]) add(group, box(0.12, 2.5, 0.12), steel, wx + o * 0.97, 4.6, dz + 0.36, false);
      add(group, box(6.0, 0.3, 0.3), frost, wx, 3.2, dz + 0.45, false); // 窗台積雪
    }
  }

  // ---------- 中間：作戰地圖枱 + 吊牌 ----------
  {
    const tx = L.x;
    const tz = Z(-2);
    add(group, box(4.6, 0.9, 2.8), M(0x607080, { metalness: 0.5, roughness: 0.45 }), tx, 0.45, tz);
    add(group, box(4.9, 0.12, 3.1), steel, tx, 0.96, tz);
    for (const s of [-1, 1]) add(group, box(4.62, 0.06, 0.04), GLOW(0x40c4ff, 1.6), tx, 0.75, tz + s * 1.41, false);
    for (const s of [-1, 1]) add(group, box(0.04, 0.06, 2.82), GLOW(0x40c4ff, 1.6), tx + s * 2.31, 0.75, tz, false);
    const map = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.7), new THREE.MeshBasicMaterial({ map: mapTex() }));
    map.rotation.x = -PI / 2;
    map.position.set(tx, 1.03, tz);
    group.add(map);
    // 全息城市（細方塊）
    const holo = new THREE.MeshBasicMaterial({ color: 0x29b6f6, transparent: true, opacity: 0.35, depthWrite: false });
    for (let i = 0; i < 14; i++) {
      const h = 0.15 + rand() * 0.6;
      add(group, box(0.3, h, 0.3), holo, tx - 1.8 + rand() * 3.6, 1.04 + h / 2, tz - 1 + rand() * 2, false);
    }
    solid(tx, tz, 4.9, 3.1, 1.02);
    // 吊牌（面向南：落車一眼見到）
    const hs = makeSign([{ text: '❄️ SNOWY BUNKER', size: 0.5 }, { text: 'Survive the Frozen City • reach the Safe Zone', size: 0.2, color: '#b3e5fc' }], 6.4, 1.5, THEMES.ice);
    hs.position.set(tx, 5.9, tz + 0.2);
    group.add(hs);
    add(group, box(6.6, 0.12, 0.12), steel, tx, 6.7, tz + 0.2, false);
    for (const o of [-2.8, 2.8]) add(group, box(0.05, CEIL - 6.7, 0.05), darkMat, tx + o, (CEIL + 6.7) / 2, tz + 0.2, false);
  }

  // ---------- 角落雜物：木箱、油桶、沙包、儲物櫃、發電機 ----------
  const crate = (x, z, s = 1.2, rot = 0, y = 0) => {
    add(group, box(s, s, s), M(0x8d6e47, { roughness: 0.95 }), X(x), y + s / 2, Z(z)).rotation.y = rot;
    add(group, box(s + 0.04, 0.12, s + 0.04), M(0x5d4630), X(x), y + s * 0.82, Z(z), false).rotation.y = rot;
    add(group, box(s + 0.04, 0.12, s + 0.04), M(0x5d4630), X(x), y + s * 0.18, Z(z), false).rotation.y = rot;
  };
  // 西北角
  crate(-21.5, -19.5, 1.4, 0.1);
  crate(-19.9, -19.6, 1.2, -0.2);
  crate(-21.4, -19.4, 1.1, 0.4, 1.4);
  crate(-21.6, -17.6, 1.2, 0.3);
  solid(X(-20.8), Z(-18.8), 3.4, 3.4, 2.5);
  // 東北角：油桶
  for (const [x, z, c] of [[21.6, -19.6, 0x1565c0], [20.5, -19.7, 0xc62828], [21.7, -18.4, 0x2e7d32], [20.4, -18.5, 0x1565c0]]) {
    add(group, cyl(0.45, 0.45, 1.2, 12), M(c, { metalness: 0.4, roughness: 0.5 }), X(x), 0.6, Z(z));
    add(group, cyl(0.47, 0.47, 0.06, 12), darkMat, X(x), 0.4, Z(z), false);
    add(group, cyl(0.47, 0.47, 0.06, 12), darkMat, X(x), 0.85, Z(z), false);
  }
  solid(X(21), Z(-19), 2.4, 2.4, 1.2);
  // 大閘兩邊沙包
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) for (let r = 0; r < 2; r++) add(group, box(1.3, 0.5, 0.7), M(r ? 0xb09670 : 0xbca37a, { roughness: 1 }), X(s * (6.2 + k * 1.25 + (r ? 0.6 : 0))), 0.25 + r * 0.5, Z(-D + 1.0), false).rotation.y = (rand() - 0.5) * 0.2;
  for (const s of [-1, 1]) solid(X(s * 7.6), Z(-D + 1.0), 4.4, 1.0, 1.0);
  // 西南：儲物櫃
  for (let k = 0; k < 5; k++) {
    const z = 10 + k * 0.9;
    add(group, box(0.6, 2.2, 0.86), M([0x546e7a, 0x607d8b][k % 2], { metalness: 0.5, roughness: 0.5 }), X(-W + 0.35), 1.1, Z(z));
    for (const y of [1.6, 1.75, 1.9]) add(group, box(0.04, 0.04, 0.6), darkMat, X(-W + 0.67), y, Z(z), false);
    add(group, box(0.05, 0.25, 0.06), M(0xcfd8dc, { metalness: 0.8 }), X(-W + 0.67), 1.1, Z(z + 0.3), false);
  }
  solid(X(-W + 0.35), Z(11.8), 0.7, 4.6, 2.2);
  // 東南：發電機（閃燈喺 live）
  add(group, box(1.8, 1.6, 3.0), M(0x2e7d32, { metalness: 0.3, roughness: 0.6 }), X(W - 1.2), 0.8, Z(11.8));
  add(group, box(1.9, 0.2, 3.1), darkMat, X(W - 1.2), 1.7, Z(11.8), false);
  for (let k = 0; k < 5; k++) add(group, box(0.05, 0.9, 0.12), darkMat, X(W - 2.12), 0.9, Z(10.8 + k * 0.4), false);
  const genLight = add(live, box(0.18, 0.18, 0.18), GLOW(0xff1744, 2.5), X(W - 2.15), 1.45, Z(13), false);
  solid(X(W - 1.2), Z(11.8), 1.9, 3.1, 1.8);
  // 牆上警告牌
  const warn = makeSign([{ text: '⚠️ AUTHORISED RANGERS ONLY', size: 0.36 }, { text: 'Keep the blast door shut!', size: 0.22, color: '#212121' }], 3.6, 0.9, { top: '#ffd54f', bottom: '#ffb300', border: '#212121', text: '#212121' });
  warn.position.set(X(-8.6), 3.4, Z(-D + 0.06));
  group.add(warn);
  const warn2 = warn.clone();
  warn2.position.set(X(8.6), 3.4, Z(-D + 0.06));
  group.add(warn2);

  // ---------- 🟢🟡🔴 難度台 ----------
  const pads = [];
  for (const p of LOBBY_PADS) {
    const m = RUN_MODES[p.mode];
    const col = new THREE.Color(m.color);
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    live.add(g);
    add(g, cyl(3.2, 3.5, 0.5, 32), M(0x455a64, { metalness: 0.5, roughness: 0.4 }), 0, 0.25, 0);
    const glow = add(g, cyl(2.7, 2.7, 0.08, 32), GLOW(col.getHex(), 1.6), 0, 0.52, 0, false);
    // 冰拱門
    for (const s of [-1, 1]) add(g, box(0.7, 5, 0.7), iceMat, s * 2.7, 2.5, -1.8);
    add(g, box(6.2, 0.8, 0.9), iceMat, 0, 5.2, -1.8);
    // 傳送光幕
    const veil = add(g, new THREE.PlaneGeometry(4.6, 4.4), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 2.7, -1.8, false);
    const sign = dynamicSign(5.2, 1.7);
    sign.mesh.position.set(0, 6.6, -1.8);
    g.add(sign.mesh);
    // 光柱（到天花為止）
    const beam = add(g, new THREE.CylinderGeometry(2.6, 2.6, CEIL - 0.5, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), 0, (CEIL - 0.5) / 2, 0, false);
    // 天花上面一圈燈（同色）
    add(g, new THREE.RingGeometry(2.5, 2.85, 40), GLOW(col.getHex(), 1.4), 0, CEIL - 0.02, 0, false).rotation.x = PI / 2;
    for (const s of [-1, 1]) solid(p.x + s * 2.7, p.z - 1.8, 0.8, 0.8, 5.6);
    pads.push({ ...p, g, glow, veil, sign, beam, col });
  }

  // ---------- 🧊 Frozen Shop（冰屋攤位，面向 +x）----------
  const shop = new THREE.Group();
  shop.position.set(LOBBY_SHOP.x, 0, LOBBY_SHOP.z);
  shop.rotation.y = PI / 2;
  group.add(shop);
  const ice = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.92, emissive: 0x4fc3f7, emissiveIntensity: 0.25 });
  add(shop, box(6, 1.1, 1.4), ice, 0, 0.55, 0.6); // 櫃枱
  add(shop, box(6.4, 0.2, 1.8), M(0xf5f9ff), 0, 1.2, 0.6);
  for (const s of [-1, 1]) add(shop, box(0.5, 3.6, 0.5), ice, s * 2.9, 1.8, -1.2);
  add(shop, box(7, 0.4, 3.6), M(0xf5f9ff), 0, 3.8, -0.2); // 雪頂
  for (let i = 0; i < 9; i++) add(shop, cyl(0.02, 0.12, 0.6 + rand() * 0.6, 6), ice, -3.2 + i * 0.8, 3.3, 1.5, false).rotation.x = PI; // 冰柱
  add(shop, box(6, 3.4, 0.3), M(0x0d47a1, { roughness: 0.7 }), 0, 1.7, -1.5);
  // 貨架上嘅嘢：發光碎片 + 冰球
  for (let i = 0; i < 5; i++) add(shop, new THREE.OctahedronGeometry(0.22), GLOW([0x64ffda, 0xb388ff, 0x40c4ff, 0x69f0ae, 0xea80fc][i], 1.4), -2 + i, 1.55, 0.6, false);
  const shopSign = makeSign([{ text: '🧊 FROZEN SHOP', size: 0.5 }, { text: 'Spend ❄️ Ice Balls + 🍭 Candy Canes', size: 0.2, color: '#e1f5fe' }], 5.4, 1.4, THEMES.ice);
  shopSign.position.set(0, 4.8, 0.2);
  shop.add(shopSign);
  solid(LOBBY_SHOP.x - 0.3, LOBBY_SHOP.z, 2.6, 6.6, 3.8);

  // ---------- 🎭 Class Stall（重做，面向 -x）----------
  // 本地座標：+z = 前面（向住玩家），x = 左右；group 轉 -90° 之後：本地 z → 世界 -x，本地 x → 世界 +z
  const cls = new THREE.Group();
  cls.position.set(LOBBY_CLASSES.x, 0, LOBBY_CLASSES.z);
  cls.rotation.y = -PI / 2;
  group.add(cls);
  const clsLive = new THREE.Group(); // 同一個位，會郁嘅嘢
  clsLive.position.copy(cls.position);
  clsLive.rotation.copy(cls.rotation);
  live.add(clsLive);
  const purple = M(0x4a148c, { roughness: 0.6 });
  const deep = M(0x241036, { roughness: 0.8 });
  const gold = M(0xffc107, { metalness: 0.6, roughness: 0.35 });
  const neonPink = GLOW(0xff4fd8, 2.2);
  const neonCyan = GLOW(0x40e0ff, 2.0);
  // 地台 + 地氈
  add(cls, box(9.2, 0.25, 3.9), deep, 0, 0.125, -0.45);
  add(cls, box(9.3, 0.05, 0.1), neonPink, 0, 0.26, 1.5, false);
  add(cls, box(7.6, 0.03, 2.9), gold, 0, 0.015, 3.0, false);
  add(cls, box(7.2, 0.04, 2.5), M(0x6a1b9a, { roughness: 0.95 }), 0, 0.03, 3.0, false);
  // 後牆 + 霓虹框 + 10 職業海報
  add(cls, box(8.6, 5.2, 0.35), deep, 0, 2.85, -2.1);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 3.12), new THREE.MeshBasicMaterial({ map: classBoardTex() }));
  board.position.set(0, 3.05, -1.9);
  cls.add(board);
  add(cls, box(8.1, 0.08, 0.08), neonPink, 0, 4.66, -1.88, false);
  add(cls, box(8.1, 0.08, 0.08), neonPink, 0, 1.44, -1.88, false);
  for (const s of [-1, 1]) add(cls, box(0.08, 3.3, 0.08), neonPink, s * 4.02, 3.05, -1.88, false);
  // 柱（金頂）
  for (const s of [-1, 1]) {
    add(cls, box(0.4, 4.4, 0.4), purple, s * 4.35, 2.45, 1.3);
    add(cls, box(0.4, 5.2, 0.4), purple, s * 4.35, 2.85, -2.1);
    add(cls, box(0.55, 0.25, 0.55), gold, s * 4.35, 4.7, 1.3, false);
    add(cls, box(0.55, 0.25, 0.55), gold, s * 4.35, 0.4, 1.3, false);
    add(cls, box(0.06, 3.6, 0.06), neonCyan, s * 4.35 - s * 0.23, 2.5, 1.52, false);
  }
  // 條紋帳篷（斜：後高前低）
  const N_STRIPE = 9;
  const stripeW = 9.4 / N_STRIPE;
  const awnLen = Math.hypot(4.0, 0.8);
  for (let i = 0; i < N_STRIPE; i++) {
    const s = add(cls, box(stripeW + 0.01, 0.12, awnLen), M(i % 2 ? 0xfff3e0 : 0x8e24aa, { roughness: 0.75 }), -4.7 + stripeW / 2 + i * stripeW, 5.05, -0.2, false);
    s.rotation.x = Math.atan2(0.8, 4.0);
  }
  const val = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 0.88), (() => { const vt = valanceTex(N_STRIPE * 2); return new THREE.MeshStandardMaterial({ map: vt, emissiveMap: vt, emissive: 0xffffff, emissiveIntensity: 0.3, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75 }); })());
  val.position.set(0, 4.22, 1.82);
  cls.add(val);
  for (const s of [-1, 1]) {
    const sv = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.88), val.material);
    sv.position.set(s * 4.7, 4.62, -0.2);
    sv.rotation.set(Math.atan2(0.8, 4.0) * 0, s * PI / 2, 0);
    cls.add(sv);
  }
  // 帳篷邊一串燈泡
  const bulbCols = [0xfff176, 0xff80ab, 0x80d8ff, 0xb9f6ca];
  for (let i = 0; i < 16; i++) add(cls, sphere(0.08, 8, 6), GLOW(bulbCols[i % 4], 2.4), -4.5 + i * 0.6, 4.62, 1.9, false);
  // 霓虹招牌（帳篷上面）
  add(cls, box(6.6, 1.75, 0.3), M(0x12081f), 0, 6.35, -1.95);
  const clsSign = makeSign([{ text: '🎭 CLASS STALL', size: 0.52 }, { text: '10 classes • pay with ❄️ Ice Balls', size: 0.22, color: '#ffe0f7' }], 6.0, 1.4, THEMES.purple);
  clsSign.position.set(0, 6.35, -1.78);
  cls.add(clsSign);
  add(cls, box(6.5, 0.07, 0.07), neonPink, 0, 7.2, -1.76, false);
  add(cls, box(6.5, 0.07, 0.07), neonPink, 0, 5.5, -1.76, false);
  for (const s of [-1, 1]) add(cls, box(0.07, 1.77, 0.07), neonPink, s * 3.22, 6.35, -1.76, false);
  for (const s of [-1, 1]) add(cls, new THREE.OctahedronGeometry(0.32), neonCyan, s * 3.75, 6.35, -1.8, false); // 兩邊星星
  for (const s of [-1, 1]) add(cls, box(0.05, CEIL - 7.2, 0.05), M(0x222222), s * 2.8, (CEIL + 7.2) / 2, -1.95, false); // 吊鏈
  // 櫃枱：深紫 + 金邊 + 10 粒職業色方塊 + 霓虹線
  add(cls, box(7.6, 1.1, 1.2), purple, 0, 0.8, 0.7);
  add(cls, box(8.0, 0.14, 1.5), M(0xe1bee7, { roughness: 0.25, metalness: 0.2 }), 0, 1.42, 0.7);
  add(cls, box(7.62, 0.06, 0.05), neonCyan, 0, 0.32, 1.31, false);
  add(cls, box(8.02, 0.05, 0.05), gold, 0, 1.34, 1.46, false);
  BUNKER_CLASS_ORDER.forEach((id, i) => add(cls, box(0.48, 0.48, 0.05), GLOW(new THREE.Color(BUNKER_CLASSES[id].color).getHex(), 0.7), -3.24 + i * 0.72, 0.83, 1.31, false));
  // 櫃枱上：收銀機（發光芒）+ 全息投影台
  add(cls, box(0.9, 0.35, 0.6), M(0x263238, { metalness: 0.5 }), 2.9, 1.66, 0.6);
  const scr = add(cls, box(0.8, 0.5, 0.05), neonCyan, 2.9, 2.05, 0.4, false);
  scr.rotation.x = -0.3;
  add(cls, cyl(0.42, 0.5, 0.18, 16), M(0x263238, { metalness: 0.6 }), -2.9, 1.58, 0.7);
  add(cls, cyl(0.34, 0.34, 0.03, 16), neonPink, -2.9, 1.68, 0.7, false);
  const holoMask = add(clsLive, new THREE.OctahedronGeometry(0.36), new THREE.MeshBasicMaterial({ color: 0xff80ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }), -2.9, 2.35, 0.7, false);
  const holoCone = add(clsLive, new THREE.CylinderGeometry(0.1, 0.34, 0.7, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), -2.9, 2.0, 0.7, false);
  holoCone.rotation.x = PI; // 細頭喺下面
  // 兩個假人（方塊人）：左 🥷 Ninja、右 🔥 Flamethrower
  const dummy = (sx, kind) => {
    const c = BUNKER_CLASSES[kind];
    const cc = new THREE.Color(c.color).getHex();
    const px = sx * 5.6;
    const pz = 0.9;
    add(cls, cyl(0.85, 0.95, 0.4, 20), deep, px, 0.2, pz);
    add(cls, cyl(0.88, 0.88, 0.06, 20), GLOW(cc, 1.6), px, 0.41, pz, false);
    const nm = makeSign([{ text: `${c.emoji} ${c.name.toUpperCase()}`, size: 0.55 }], 1.5, 0.32, THEMES.purple);
    nm.position.set(px, 0.2, pz + 0.97);
    cls.add(nm);
    const y0 = 0.44;
    if (kind === 'ninja') {
      const suit = M(0x311b92, { roughness: 0.7 });
      const black = M(0x1a1a24, { roughness: 0.7 });
      for (const s of [-1, 1]) add(cls, box(0.32, 0.8, 0.34), suit, px + s * 0.18, y0 + 0.4, pz);
      add(cls, box(0.74, 0.8, 0.42), suit, px, y0 + 1.2, pz);
      add(cls, box(0.76, 0.14, 0.44), M(0xd32f2f), px, y0 + 0.86, pz, false); // 腰帶
      for (const s of [-1, 1]) add(cls, box(0.24, 0.78, 0.26), suit, px + s * 0.5, y0 + 1.22, pz);
      add(cls, box(0.6, 0.6, 0.6), black, px, y0 + 1.92, pz);
      add(cls, box(0.62, 0.14, 0.1), M(0xffccaa), px, y0 + 1.98, pz + 0.27, false); // 眼位
      for (const s of [-1, 1]) add(cls, box(0.1, 0.08, 0.04), M(0x111111), px + s * 0.13, y0 + 1.98, pz + 0.33, false);
      add(cls, box(0.64, 0.1, 0.64), M(0xd32f2f), px, y0 + 2.14, pz, false); // 頭帶
      add(cls, box(0.08, 0.08, 0.5), M(0xd32f2f), px + 0.15, y0 + 2.1, pz - 0.5, false);
      // 背後兩把刀
      add(cls, box(0.06, 1.0, 0.06), M(0xcfd8dc, { metalness: 0.8 }), px - 0.1, y0 + 1.5, pz - 0.26, false).rotation.z = 0.5;
    } else {
      const suit = M(0xe64a19, { roughness: 0.6 });
      const dark = M(0x37474f, { metalness: 0.4 });
      for (const s of [-1, 1]) add(cls, box(0.32, 0.8, 0.34), dark, px + s * 0.18, y0 + 0.4, pz);
      add(cls, box(0.78, 0.82, 0.44), suit, px, y0 + 1.2, pz);
      add(cls, box(0.8, 0.12, 0.46), M(0xffc107), px, y0 + 1.45, pz, false); // 反光帶
      for (const s of [-1, 1]) add(cls, box(0.26, 0.8, 0.28), suit, px + s * 0.52, y0 + 1.22, pz);
      add(cls, box(0.6, 0.6, 0.6), M(0x455a64), px, y0 + 1.92, pz);
      for (const s of [-1, 1]) add(cls, cyl(0.12, 0.12, 0.06, 12), GLOW(0xffab40, 1.4), px + s * 0.14, y0 + 2.0, pz + 0.31, false).rotation.x = PI / 2; // 防毒面罩眼
      add(cls, cyl(0.12, 0.14, 0.22, 10), dark, px, y0 + 1.76, pz + 0.38, false).rotation.x = PI / 2;
      for (const s of [-1, 1]) add(cls, cyl(0.15, 0.15, 0.9, 12), M(0xc62828, { metalness: 0.5, roughness: 0.4 }), px + s * 0.18, y0 + 1.3, pz - 0.36); // 背後燃料罐
      add(cls, box(0.14, 0.14, 0.9), dark, px + 0.52, y0 + 0.85, pz + 0.4, false); // 噴火槍
      add(cls, box(0.1, 0.1, 0.1), GLOW(0xff6d00, 2.4), px + 0.52, y0 + 0.85, pz + 0.88, false);
    }
  };
  dummy(1, 'ninja'); // 本地 +x = 世界 +z（南）
  dummy(-1, 'flamethrower');
  // 撞：攤位（本地 z -2.3..1.5 → 世界 x -1.5..+2.3）+ 兩個假人
  solid(LOBBY_CLASSES.x + 0.4, LOBBY_CLASSES.z, 3.8, 9.6, 6);
  for (const s of [-1, 1]) solid(LOBBY_CLASSES.x - 0.9, LOBBY_CLASSES.z + s * 5.6, 2.0, 2.0, 2.6);

  // ---------- 🚂 返程月台（南）----------
  add(group, box(T.trackX1 - T.trackX0, 0.12, 3), M(0x4e4b49, { roughness: 1 }), L.x, 0.06, TRACK_Z, false);
  for (const s of [-0.72, 0.72]) add(group, box(T.trackX1 - T.trackX0, 0.14, 0.11), M(0x9aa5ad, { metalness: 0.7, roughness: 0.35 }), L.x, 0.27, TRACK_Z + s, false);
  const sleepers = new THREE.InstancedMesh(box(0.32, 0.1, 2.1), M(0x5a3b22, { roughness: 0.9 }), Math.ceil((T.trackX1 - T.trackX0) / 0.8));
  const mx = new THREE.Matrix4();
  let n = 0;
  for (let x = T.trackX0; x < T.trackX1; x += 0.8) sleepers.setMatrixAt(n++, mx.makeTranslation(x, 0.15, TRACK_Z));
  sleepers.count = n;
  group.add(sleepers);
  add(group, box(26, 0.9, 3.2), M(0xb0a99f, { roughness: 0.9 }), L.x, 0.45, T.z + 1.4); // 月台
  add(group, box(26, 0.05, 0.3), M(0xfdd835), L.x, 0.92, T.z + 2.85, false);
  boxes.push({ x0: L.x - 13, x1: L.x + 13, z0: T.z - 0.2, z1: T.z + 3.0, y0: 0, y1: 0.9 });
  // 月台上蓋（吊喺天花下面）
  for (const s of [-10, -3.5, 3.5, 10]) {
    add(group, cyl(0.12, 0.12, 4, 8), M(0x1f5a32, { metalness: 0.4 }), L.x + s, 2.9, T.z + 1.0);
    solid(L.x + s, T.z + 1.0, 0.3, 0.3, 4, 0.9);
  }
  add(group, box(25, 0.3, 4), M(0xc62828, { roughness: 0.6 }), L.x, 5.0, T.z + 1.6);
  add(group, box(25.4, 0.12, 4.3), M(0x1f5a32), L.x, 5.2, T.z + 1.6, false);
  for (let x = -11; x <= 11; x += 5.5) add(group, box(3.4, 0.05, 0.4), lamp, X(x), 4.83, T.z + 1.6, false); // 上蓋底燈
  const tSign = makeSign([{ text: '🚂 JOLLY TRAIN', size: 0.5 }, { text: 'Back to the Hub • press E', size: 0.22, color: '#fff59d' }], 5.2, 1.3, THEMES.green);
  tSign.position.set(L.x, 3.9, T.z - 0.6);
  tSign.rotation.y = PI;
  group.add(tSign);
  const train = buildHollyTrain('JOLLY EXPRESS');
  train.rotation.y = -PI / 2; // 車頭向 +x
  train.position.set(L.x + 10, 0.34, TRACK_Z);
  live.add(train);
  // 火車 + 路軌擋住
  boxes.push({ x0: L.x - W - 2, x1: L.x + W + 2, z0: T.z + 3.2, z1: Z(D + 1), y0: 0, y1: 4.5 });

  // 焊埋唔郁嘅嘢
  mergeStatic(group, new Set([live, floor]));

  // ---------- 燈光（室內：天光 + 一支由上面照落嚟嘅主燈）----------
  const hemi = new THREE.HemisphereLight(0xdcecff, 0x9aa6b2, 1.2);
  const sun = new THREE.DirectionalLight(0xf3f8ff, 1.35);
  sun.position.set(L.x + 8, 40, L.z + 12);
  sun.target.position.set(L.x, 0, L.z);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -W - 4, right: W + 4, top: D + 4, bottom: -D - 4, near: 1, far: 80 });
  group.add(hemi, sun, sun.target);

  const near = (pos, x, z, r) => Math.hypot(pos.x - x, pos.z - z) < r;
  return {
    group,
    boxes,
    indoor: true,
    atmos: { color: 0x1c2733, near: 38, far: 120 },
    lights: { hemi, sun },
    padAt: (pos) => pads.find((p) => near(pos, p.x, p.z, 3.1)) || null,
    nearShop: (pos) => near(pos, LOBBY_SHOP.x + 2.2, LOBBY_SHOP.z, 3.6),
    nearClasses: (pos) => near(pos, LOBBY_CLASSES.x - 2.4, LOBBY_CLASSES.z, 3.8),
    nearTrain: (pos) => pos.z > T.z - 3 && pos.z < T.z + 3.5 && Math.abs(pos.x - L.x) < 13,
    setPadText(mode, best, locked = '') {
      const p = pads.find((q) => q.mode === mode);
      const m = RUN_MODES[mode];
      p?.sign.draw({ top: m.color, bottom: '#102030', border: '#0b1520', text: '#ffffff' }, [
        { text: `${m.emoji} ${m.name.toUpperCase()} • ${m.km} KM`, size: 0.42 },
        { text: locked || (best ? `Best: reached ${best}` : 'Stand here + press E'), size: 0.2, color: '#e3f2fd' },
      ]);
    },
    update(time) {
      for (const p of pads) {
        p.glow.material.emissiveIntensity = 1.2 + Math.sin(time * 2 + p.x) * 0.5;
        p.veil.material.opacity = 0.18 + Math.sin(time * 3 + p.x) * 0.08;
        p.beam.rotation.y = time * 0.3;
      }
      holoMask.rotation.y = time * 1.6;
      holoMask.position.y = 2.35 + Math.sin(time * 2) * 0.08;
      genLight.visible = Math.sin(time * 5) > 0;
      train.userData.animate?.(time, 0);
    },
    dispose() {
      scene.remove(group);
    },
  };
}
