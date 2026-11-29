// 🚂 Holly Train Station v2（Issue #25，小朋友 2026-11-29：「make the Holly Train Station actually look good」）
// 一個真係似樣嘅聖誕火車站：
//   - 月台：紅磚邊 + 石板面 + 黃色安全線 + 中間闊石級（上車位）
//   - 成條月台有上蓋：綠色鑄鐵柱（金色托架）+ 人字紅屋頂 + 紅白波浪簷邊 + 厚雪 + 花環彩燈 + 吊燈籠
//   - 車站大樓：紅磚牆、石基、白色窗框（暖黃窗）、綠門 + 花環、雪屋頂、煙囪（會出煙）
//   - 🕰️ 鐘樓：四面大鐘（行真時間）、鐘樓頂尖屋頂 + 金星 + 金鐘
//   - 「HOLLY TRAIN STATION」大招牌、🎟️ 售票亭、📋 DEPARTURES 告示板（下一班車倒數）、長櫈、燈柱、聖誕樹盆、行李 + 禮物
// 用法（winterHub.js）：buildHollyStation({ root, live, bulbs, scene, swag }) → { station, update }
//   station：{ train, boardSpot, setOpen(open), isHere(), setDepartures({ open, left, next }) }

import * as THREE from 'three';
import { HOLLY_STATION } from './hubShape.js';
import { addCollider, addPlatform } from './world.js';
import { makeSign, THEMES } from './signs.js';
import { tiledBox } from './biomeArt.js';
import { M, GLOW, add, box, rbox, cyl, sphere, seeded, glowTexture, buildPresent, buildHollyTrain, wreath, GOLD } from './winterModels.js';

const PI = Math.PI;

// ---------- 紋理 ----------
function canvasTex(w, h, draw, nearest = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (nearest) t.magFilter = THREE.NearestFilter;
  t.anisotropy = 8;
  return t;
}
// 紅磚（每格 = 1 米）
const brickTex = (base = [178, 70, 52]) => canvasTex(64, 64, (ctx) => {
  ctx.fillStyle = '#d8cfc2';
  ctx.fillRect(0, 0, 64, 64);
  const r = seeded(31);
  for (let row = 0; row < 8; row++) {
    const off = row % 2 ? 8 : 0;
    for (let col = -1; col < 4; col++) {
      const k = 0.85 + r() * 0.3;
      ctx.fillStyle = `rgb(${Math.round(base[0] * k)},${Math.round(base[1] * k)},${Math.round(base[2] * k)})`;
      ctx.fillRect(col * 16 + off + 1, row * 8 + 1, 14, 6);
    }
  }
});
// 石板（月台面）
const slabTex = () => canvasTex(64, 64, (ctx) => {
  ctx.fillStyle = '#8f877c';
  ctx.fillRect(0, 0, 64, 64);
  const r = seeded(8);
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 2; x++) {
      const l = 178 + r() * 26;
      ctx.fillStyle = `rgb(${l},${l - 6},${l - 14})`;
      ctx.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
    }
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(Math.floor(r() * 32) * 2, Math.floor(r() * 32) * 2, 2 + Math.floor(r() * 3) * 2, 2);
  }
});
// 木板（售票亭）
const plankTex = (base = [122, 74, 44]) => canvasTex(64, 64, (ctx) => {
  const r = seeded(5);
  for (let i = 0; i < 8; i++) {
    const k = 0.85 + r() * 0.3;
    ctx.fillStyle = `rgb(${Math.round(base[0] * k)},${Math.round(base[1] * k)},${Math.round(base[2] * k)})`;
    ctx.fillRect(i * 8, 0, 8, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(i * 8, 0, 1, 64);
  }
});
// 屋瓦（紅）
const shingleTex = (c1 = '#a3201c', c2 = '#7f1512') => canvasTex(64, 64, (ctx) => {
  ctx.fillStyle = c2;
  ctx.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 8; row++)
    for (let col = -1; col < 5; col++) {
      ctx.fillStyle = (row + col) % 3 ? c1 : '#b52a22';
      ctx.beginPath();
      const x = col * 16 + (row % 2 ? 8 : 0);
      ctx.fillRect(x + 1, row * 8, 14, 6);
    }
});

const tiled = (w, h, d, unit) => tiledBox(w, h, d, unit);

// 📋 DEPARTURES 告示板（深藍底 + 金框 + 琥珀色點陣字）
function departuresBoard(w, h) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = Math.round((640 * h) / w);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.5 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  let last = '';
  function draw({ open, left, next, clock }) {
    const ctx = c.getContext('2d');
    const W = c.width;
    const H = c.height;
    const key = JSON.stringify([open, left, next, clock]);
    if (key === last) return;
    last = key;
    ctx.fillStyle = '#0b1530';
    ctx.fillRect(0, 0, W, H);
    // 標題條（紅）
    ctx.fillStyle = '#b71c1c';
    ctx.fillRect(0, 0, W, 78);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(0, 74, W, 5);
    ctx.font = '900 40px "Trebuchet MS", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff8e1';
    ctx.fillText('🚂 DEPARTURES', 18, 40);
    ctx.textAlign = 'right';
    ctx.font = '800 34px "Courier New", monospace';
    ctx.fillStyle = '#ffe082';
    ctx.fillText(clock || '', W - 22, 42);
    // 欄名
    ctx.textAlign = 'left';
    ctx.font = '700 24px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#90caf9';
    ctx.fillText('TIME', 26, 108);
    ctx.fillText('TO', 176, 108);
    ctx.fillText('STATUS', 466, 108);
    ctx.fillStyle = 'rgba(144,202,249,0.35)';
    ctx.fillRect(20, 124, W - 40, 2);
    // 行（點陣風：琥珀色）
    const rowY = [168, 232];
    const amber = '#ffb300';
    const rows = open
      ? [[clock || 'NOW', 'HOLLY VILLAGE', 'BOARDING', '#69f0ae'], [next || '', 'HOLLY VILLAGE', 'ON TIME', amber]]
      : [[next || '', 'HOLLY VILLAGE', 'ON TIME', amber], [next ? '' : '', 'SNOWY PEAKS', '❄ EXPRESS', '#80d8ff']];
    rows.forEach(([tm, to, stt, col], i) => {
      ctx.font = '800 30px "Courier New", monospace';
      ctx.fillStyle = amber;
      ctx.fillText(tm, 22, rowY[i]);
      ctx.fillStyle = '#fff3c4';
      ctx.fillText(to, 176, rowY[i]);
      ctx.fillStyle = col;
      ctx.font = '800 26px "Courier New", monospace';
      ctx.fillText(stt, 466, rowY[i]);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(20, rowY[i] + 28, W - 40, 2);
    });
    // 倒數大字
    ctx.fillStyle = open ? '#1b5e20' : '#3e2723';
    ctx.fillRect(0, H - 92, W, 92);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(0, H - 92, W, 4);
    ctx.textAlign = 'center';
    const msg = open ? `ALL ABOARD! Leaves in ${left}` : `Next train in ${left}`;
    let fs = 46;
    ctx.font = `900 ${fs}px "Trebuchet MS", system-ui, sans-serif`;
    while (ctx.measureText(msg).width > W - 40 && fs > 20) ctx.font = `900 ${(fs -= 2)}px "Trebuchet MS", system-ui, sans-serif`;
    ctx.fillStyle = open ? '#b9f6ca' : '#fff8e1';
    ctx.fillText(msg, W / 2, H - 44);
    t.needsUpdate = true;
  }
  return { mesh, draw };
}

// 🕰️ 鐘面（canvas）
function clockFaceTex() {
  return canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(64, 64, 62, 0, PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3e2723';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#3e2723';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ['XII', 'III', 'VI', 'IX'].forEach((n, i) => {
      const a = (i / 4) * PI * 2 - PI / 2;
      ctx.fillText(n, 64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46);
    });
    for (let i = 0; i < 12; i++) {
      if (i % 3 === 0) continue;
      const a = (i / 12) * PI * 2;
      ctx.fillRect(64 + Math.cos(a) * 48 - 2, 64 + Math.sin(a) * 48 - 2, 4, 4);
    }
  }, false);
}

export function buildHollyStation({ root, live, bulbs, scene, swag }) {
  const S = HOLLY_STATION;
  const TX = S.trackX;
  const z0 = S.z0;
  const z1 = S.z1;
  const north = 6.5; // 北面隧道（圍牆）
  const south = 42.2; // 南面隧道
  const snow = M(0xf4f9ff, { roughness: 0.9 });
  const stone = new THREE.MeshStandardMaterial({ map: slabTex(), roughness: 0.9 });
  const stoneDark = M(0x7d736a, { roughness: 0.9 });
  const brick = new THREE.MeshStandardMaterial({ map: brickTex(), roughness: 0.85 });
  const cream = M(0xfff1d6, { roughness: 0.8 });
  const iron = M(0x1f5a32, { roughness: 0.45, metalness: 0.35 });
  const ironD = M(0x163f24, { roughness: 0.5, metalness: 0.35 });
  const gold = M(GOLD, { metalness: 0.6, roughness: 0.3, emissive: 0x5d3a00, emissiveIntensity: 0.35 });
  const red = M(0xc62828, { roughness: 0.55 });
  const white = M(0xfafafa, { roughness: 0.6 });
  const roofMat = new THREE.MeshStandardMaterial({ map: shingleTex(), roughness: 0.75 });
  const wood = new THREE.MeshStandardMaterial({ map: plankTex(), roughness: 0.85 });
  const woodD = M(0x5d3a1f, { roughness: 0.85 });
  const warm = GLOW(0xffd27a, 1.25);
  const garland = M(0x1e6b35, { roughness: 0.9 });

  // ================= 路軌（碎石 + 枕木 + 兩條路軌）+ 兩頭隧道 =================
  add(root, box(2.8, 0.12, south - north), M(0x7d7a78, { roughness: 1 }), TX, 0.06, (north + south) / 2, false);
  const sl = new THREE.InstancedMesh(box(2.1, 0.1, 0.32), M(0x5a3b22, { roughness: 0.9 }), Math.ceil((south - north) / 0.75));
  const mx = new THREE.Matrix4();
  let k = 0;
  for (let zz = north + 0.3; zz < south; zz += 0.75) {
    mx.makeTranslation(TX, 0.15, zz);
    sl.setMatrixAt(k++, mx);
  }
  sl.count = k;
  sl.receiveShadow = true;
  live.add(sl);
  for (const s of [-0.72, 0.72]) add(root, box(0.11, 0.14, south - north), M(0x9aa5ad, { metalness: 0.7, roughness: 0.35 }), TX + s, 0.27, (north + south) / 2, false);
  const tunnelStone = new THREE.MeshStandardMaterial({ map: brickTex([150, 140, 128]), roughness: 0.9 });
  for (const [zz, face] of [[north + 0.6, 1], [south - 0.6, -1]]) {
    add(root, tiled(4.8, 0.7, 1.5, 1), tunnelStone, TX, 4.35, zz);
    for (const s of [-1, 1]) add(root, tiled(0.95, 4.4, 1.5, 1), tunnelStone, TX + s * 1.9, 2.2, zz);
    add(root, box(2.9, 4.0, 0.2), M(0x0d0f14, { roughness: 1 }), TX, 2.0, zz - face * 0.55, false);
    add(root, rbox(5.1, 0.45, 1.8, 0.4), snow, TX, 4.85, zz, false);
    wreath(root, TX, 3.65, zz + face * 0.78, 0.6, face > 0 ? 0 : PI);
    const wire = [];
    swag(new THREE.Vector3(TX - 2.3, 4.05, zz + face * 0.78), new THREE.Vector3(TX + 2.3, 4.05, zz + face * 0.78), 0.4, 0.35, bulbs, wire);
  }

  // ================= 月台 =================
  const px0 = S.platformX - 1.4;
  const px1 = S.platformX + 1.4;
  const ph = 0.42;
  const zm = (z0 + z1) / 2;
  const L = z1 - z0;
  add(root, tiled(px1 - px0, ph, L, 1), brick, (px0 + px1) / 2, ph / 2, zm); // 紅磚邊
  add(root, tiled(px1 - px0 + 0.16, 0.1, L + 0.16, 2), stone, (px0 + px1) / 2, ph + 0.03, zm, false); // 石板面
  add(root, box(0.32, 0.02, L), M(0xffd600, { roughness: 0.6 }), px1 - 0.3, ph + 0.09, zm, false); // 黃色安全線
  add(root, box(0.1, 0.04, L + 0.16), stoneDark, px0 - 0.03, ph + 0.06, zm, false);
  addPlatform({ minX: px0, maxX: px1, minZ: z0, maxZ: z1 }, ph);
  // 兩頭斜坡 + 西邊中間闊石級（上車位）
  for (const zz of [z0 - 0.45, z1 + 0.45]) {
    add(root, tiled(px1 - px0, ph * 0.5, 0.9, 1), stone, (px0 + px1) / 2, ph * 0.25, zz);
    addPlatform({ minX: px0, maxX: px1, minZ: zz - 0.45, maxZ: zz + 0.45 }, ph * 0.5);
  }
  const stepZ0 = S.boardZ - 2.6;
  const stepZ1 = S.boardZ + 2.6;
  add(root, tiled(0.9, ph * 0.5, stepZ1 - stepZ0, 1), stone, px0 - 0.45, ph * 0.25, (stepZ0 + stepZ1) / 2);
  addPlatform({ minX: px0 - 0.9, maxX: px0, minZ: stepZ0, maxZ: stepZ1 }, ph * 0.5);
  // 紅地氈（上車位）
  add(root, box(2.2, 0.02, 3.2), M(0xb71c1c, { roughness: 0.95 }), S.platformX - 0.1, ph + 0.1, S.boardZ, false);
  add(root, box(2.3, 0.015, 3.3), gold, S.platformX - 0.1, ph + 0.092, S.boardZ, false);

  // ================= 月台上蓋：鑄鐵柱 + 人字屋頂 + 紅白波浪簷 + 雪 + 花環彩燈 + 吊燈籠 =================
  const cz0 = z0 + 0.8;
  const cz1 = z1 - 0.8;
  const CL = cz1 - cz0;
  const colX = S.platformX - 0.3;
  const roofY = ph + 3.7;
  const lanterns = [];
  for (let zz = cz0 + 0.6; zz <= cz1 - 0.5; zz += (CL - 1.1) / 5) {
    add(root, box(0.26, 0.24, 0.26), ironD, colX, ph + 0.12, zz);
    add(root, cyl(0.1, 0.12, roofY - ph - 0.2, 8), iron, colX, (roofY + ph) / 2, zz);
    add(root, box(0.3, 0.12, 0.3), gold, colX, roofY - 0.25, zz, false);
    // 托架（兩邊斜撐）
    for (const s of [-1, 1]) {
      const br = add(root, box(1.5, 0.08, 0.08), iron, colX + s * 0.62, roofY - 0.5, zz, false);
      br.rotation.z = s * 0.42;
      add(root, sphere(0.07, 6, 5), gold, colX + s * 1.25, roofY - 0.22, zz, false);
    }
    // 柱上紅白螺旋 + 冬青
    for (let j = 0; j < 7; j++) add(root, box(0.24, 0.09, 0.24), j % 2 ? white : red, colX, ph + 0.5 + j * 0.42, zz, false).rotation.y = j * 0.35;
    wreath(root, colX - 0.14, ph + 2.6, zz, 0.22, -PI / 2);
  }
  // 屋頂兩塊斜板（瓦）+ 雪
  const roofW = 2.55;
  for (const s of [-1, 1]) {
    const cx = colX + s * 1.1;
    const pl = add(root, tiled(roofW, 0.16, CL + 0.6, 1), roofMat, cx, roofY + 0.32, (cz0 + cz1) / 2);
    pl.rotation.z = -s * 0.3;
    const sn = add(root, rbox(roofW - 0.1, 0.16, CL + 0.5, 0.4), snow, cx - s * 0.03, roofY + 0.45, (cz0 + cz1) / 2, false);
    sn.rotation.z = -s * 0.3;
    // 紅白波浪簷邊（一嚿嚿吊落嚟）
    const ex = colX + s * (1.1 + Math.cos(0.3) * roofW / 2);
    const ey = roofY + 0.32 - Math.sin(0.3) * roofW / 2;
    for (let zz = cz0 - 0.2; zz <= cz1 + 0.2; zz += 0.36) {
      const v = add(root, rbox(0.06, 0.34, 0.34, 0.45), Math.round((zz - cz0) / 0.36) % 2 ? white : red, ex, ey - 0.2, zz, false);
      v.rotation.z = -s * 0.05;
    }
    add(root, box(0.16, 0.18, CL + 0.6), garland, ex + s * 0.05, ey - 0.02, (cz0 + cz1) / 2, false);
    // 簷邊彩燈
    const wire = [];
    for (let zz = cz0 - 0.2; zz < cz1; zz += 2.2) swag(new THREE.Vector3(ex + s * 0.1, ey - 0.1, zz), new THREE.Vector3(ex + s * 0.1, ey - 0.1, Math.min(cz1 + 0.2, zz + 2.2)), 0.28, 0.3, bulbs, wire);
  }
  // 屋脊（金邊）+ 兩頭三角牆（紅 + 白邊）
  add(root, box(0.22, 0.2, CL + 0.7), gold, colX, roofY + 0.72, (cz0 + cz1) / 2, false);
  for (const zz of [cz0 - 0.3, cz1 + 0.3]) {
    const tri = new THREE.Shape();
    tri.moveTo(-2.3, 0);
    tri.lineTo(2.3, 0);
    tri.lineTo(0, 0.72);
    tri.closePath();
    const g = add(root, new THREE.ExtrudeGeometry(tri, { depth: 0.12, bevelEnabled: false }), red, colX, roofY - 0.05, zz - 0.06, false);
    g.position.z = zz - 0.06;
    wreath(root, colX, roofY + 0.25, zz + (zz < zm ? -0.1 : 0.18), 0.26, zz < zm ? PI : 0);
  }
  // 吊燈籠（柱與柱中間）
  for (let i = 0; i < 5; i++) {
    const zz = cz0 + 0.6 + ((i + 0.5) * (CL - 1.1)) / 5;
    const g = new THREE.Group();
    g.position.set(colX, roofY - 0.35, zz);
    live.add(g);
    add(g, box(0.03, 0.5, 0.03), ironD, 0, -0.25, 0, false);
    add(g, box(0.4, 0.08, 0.4), ironD, 0, -0.52, 0, false);
    add(g, rbox(0.3, 0.42, 0.3, 0.2), warm, 0, -0.78, 0, false);
    add(g, cyl(0.02, 0.24, 0.16, 4), ironD, 0, -0.48, 0, false).rotation.y = PI / 4;
    add(g, box(0.36, 0.06, 0.36), ironD, 0, -1.0, 0, false);
    lanterns.push(g);
  }
  // 長櫈（月台東面向路軌）
  for (const zz of [z0 + 3, S.boardZ - 5, S.boardZ + 5, z1 - 3]) {
    const bx = px0 + 0.55;
    add(root, tiled(0.55, 0.08, 2.0, 1), wood, bx + 0.05, ph + 0.5, zz);
    add(root, tiled(0.08, 0.5, 2.0, 1), wood, bx - 0.22, ph + 0.82, zz);
    for (const s of [-0.85, 0.85]) {
      add(root, box(0.5, 0.48, 0.08), ironD, bx, ph + 0.25, zz + s, false);
      add(root, box(0.08, 0.5, 0.08), ironD, bx - 0.22, ph + 0.62, zz + s, false);
    }
    add(root, rbox(0.46, 0.08, 1.7, 0.4), snow, bx + 0.05, ph + 0.58, zz, false);
  }
  // 行李 + 禮物（月台北面）
  {
    const lx = px0 + 0.7;
    const lz = z0 + 1.2;
    add(root, rbox(0.8, 0.55, 0.5, 0.2), M(0x6d4c41), lx, ph + 0.28, lz);
    add(root, rbox(0.62, 0.45, 0.42, 0.2), M(0x1565c0), lx + 0.05, ph + 0.78, lz + 0.03);
    add(root, box(0.3, 0.06, 0.08), M(0x3e2723), lx, ph + 1.04, lz);
    const p = buildPresent(2, 0.55);
    p.position.set(lx + 0.75, ph + 0.05, lz + 0.2);
    live.add(p);
  }

  // ================= 🏛️ 車站大樓 + 🕰️ 鐘樓 =================
  const hx = 24.0; // 大樓中心
  const hz = 37.2;
  const hw = 6.2; // x 闊
  const hd = 8.0; // z 深
  const wallH = 4.4;
  add(root, tiled(hw, wallH, hd, 1), brick, hx, wallH / 2, hz);
  add(root, tiled(hw + 0.2, 0.6, hd + 0.2, 1), new THREE.MeshStandardMaterial({ map: brickTex([140, 132, 120]), roughness: 0.9 }), hx, 0.3, hz, false); // 石基
  add(root, box(hw + 0.22, 0.2, hd + 0.22), cream, hx, wallH, hz, false); // 白簷線
  add(root, box(hw + 0.16, 0.12, hd + 0.16), cream, hx, 2.35, hz, false); // 中間白線
  // 屋頂：人字（沿 z），兩塊瓦 + 厚雪 + 吊雪
  for (const s of [-1, 1]) {
    const pl = add(root, tiled(hw / 2 + 1.0, 0.24, hd + 1.0, 1), roofMat, hx + s * (hw / 4 + 0.2), wallH + 1.05, hz);
    pl.rotation.z = -s * 0.62;
    const sn = add(root, rbox(hw / 2 + 0.85, 0.22, hd + 0.85, 0.4), snow, hx + s * (hw / 4 + 0.16), wallH + 1.25, hz, false);
    sn.rotation.z = -s * 0.62;
    for (let zz = hz - hd / 2; zz <= hz + hd / 2; zz += 0.9) add(root, rbox(0.22, 0.28 + ((zz * 7) % 3) * 0.08, 0.5, 0.45), snow, hx + s * (hw / 2 + 0.72), wallH + 0.28, zz, false); // 簷邊雪
  }
  // 兩頭三角牆（磚）
  for (const zz of [hz - hd / 2 - 0.01, hz + hd / 2 + 0.01]) {
    const tri = new THREE.Shape();
    tri.moveTo(-hw / 2, 0);
    tri.lineTo(hw / 2, 0);
    tri.lineTo(0, 2.1);
    tri.closePath();
    const g = add(root, new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), M(0xb5523b, { roughness: 0.85 }), hx, wallH + 0.1, zz - 0.05, false);
    g.position.z = zz - 0.05;
  }
  // 圓窗（南面三角牆）
  add(root, cyl(0.55, 0.55, 0.12, 16), cream, hx, wallH + 0.9, hz + hd / 2 + 0.06, false).rotation.x = PI / 2;
  add(root, cyl(0.42, 0.42, 0.14, 16), warm, hx, wallH + 0.9, hz + hd / 2 + 0.07, false).rotation.x = PI / 2;
  // 煙囪（會出煙）
  const chim = new THREE.Vector3(hx - 1.4, wallH + 3.2, hz + 2.4);
  add(root, tiled(0.8, 2.4, 0.8, 1), brick, chim.x, wallH + 1.9, chim.z);
  add(root, box(1.0, 0.2, 1.0), cream, chim.x, wallH + 3.15, chim.z, false);
  add(root, rbox(0.95, 0.22, 0.95, 0.4), snow, chim.x, wallH + 3.3, chim.z, false);
  // 西面（向 Hub 中間）：正門 + 拱窗 + 雨篷 + 招牌
  const wx = hx - hw / 2;
  const arched = (x, y, z, face, w = 1.0, h = 1.5) => {
    // 窗框 + 暖黃窗 + 十字窗格 + 窗台雪（face：-1 = 向 -x、+1 = 向 +x）
    add(root, box(0.12, h + 0.2, w + 0.2), cream, x + face * 0.04, y, z, false);
    add(root, box(0.12, 0.3, w + 0.2), cream, x + face * 0.04, y + h / 2 + 0.2, z, false);
    add(root, box(0.1, h, w), warm, x + face * 0.08, y, z, false);
    add(root, box(0.12, h, 0.06), cream, x + face * 0.1, y, z, false);
    add(root, box(0.12, 0.06, w), cream, x + face * 0.1, y + 0.15, z, false);
    add(root, rbox(0.3, 0.12, w + 0.3, 0.4), snow, x + face * 0.15, y - h / 2 - 0.08, z, false);
  };
  for (const zz of [hz - 2.6, hz + 2.6]) {
    arched(wx, 1.55, zz, -1);
    arched(wx, 3.45, zz, -1, 0.9, 1.0);
  }
  arched(wx, 3.45, hz, -1, 1.2, 1.0);
  // 門（雙門，綠 + 金把手 + 花環）
  add(root, box(0.14, 2.5, 1.9), cream, wx - 0.05, 1.25 + 0.05, hz, false);
  for (const s of [-1, 1]) {
    add(root, tiled(0.1, 2.2, 0.82, 1), M(0x1b5e20, { roughness: 0.6 }), wx - 0.1, 1.15, hz + s * 0.43, false);
    add(root, box(0.12, 0.8, 0.5), warm, wx - 0.13, 1.6, hz + s * 0.43, false);
    add(root, sphere(0.06, 6, 5), gold, wx - 0.18, 1.1, hz + s * 0.12, false);
  }
  wreath(root, wx - 0.2, 2.55, hz, 0.34, -PI / 2);
  // 石級
  add(root, tiled(1.4, 0.16, 2.6, 1), stone, wx - 0.7, 0.08, hz);
  add(root, tiled(0.8, 0.32, 2.4, 1), stone, wx - 0.4, 0.16, hz);
  // 雨篷（紅白間條）
  for (let i = 0; i < 8; i++) {
    const a = add(root, box(1.3, 0.08, 0.36), i % 2 ? white : red, wx - 0.62, 2.95, hz - 1.26 + i * 0.36, false);
    a.rotation.z = 0.32;
  }
  for (const s of [-1, 1]) {
    add(root, box(0.08, 0.6, 0.08), ironD, wx - 1.15, 2.55, hz + s * 1.2, false);
    add(root, sphere(0.09, 8, 6), gold, wx - 1.15, 2.88, hz + s * 1.2, false);
  }
  // 大招牌（門頂，向西）
  const name = makeSign([{ text: '🚂 HOLLY TRAIN STATION', size: 0.42 }], 5.6, 0.95, THEMES.green);
  name.position.set(wx - 0.18, wallH - 0.15, hz);
  name.rotation.y = -PI / 2;
  live.add(name);
  add(root, box(0.12, 1.1, 5.8), gold, wx - 0.1, wallH - 0.15, hz, false);
  // 簷邊花環 + 彩燈（西面、北面）
  add(root, box(0.2, 0.22, hd + 0.3), garland, wx - 0.16, wallH - 0.15 + 0.7, hz, false);
  {
    const w1 = [];
    for (let zz = hz - hd / 2; zz < hz + hd / 2 - 0.1; zz += 2) swag(new THREE.Vector3(wx - 0.3, wallH + 0.5, zz), new THREE.Vector3(wx - 0.3, wallH + 0.5, zz + 2), 0.3, 0.3, bulbs, w1);
    for (let xx = hx - hw / 2; xx < hx + hw / 2 - 0.1; xx += 2.07) swag(new THREE.Vector3(xx, wallH + 0.5, hz - hd / 2 - 0.3), new THREE.Vector3(xx + 2.07, wallH + 0.5, hz - hd / 2 - 0.3), 0.3, 0.3, bulbs, w1);
  }
  // 東面（月台嗰邊）：售票窗 + 窗
  add(root, box(0.12, 1.2, 1.8), cream, hx + hw / 2 + 0.04, 1.7, hz, false);
  add(root, box(0.1, 1.0, 1.6), warm, hx + hw / 2 + 0.08, 1.7, hz, false);
  add(root, tiled(0.6, 0.1, 2.0, 1), wood, hx + hw / 2 + 0.3, 1.15, hz, false);
  for (const zz of [hz - 2.6, hz + 2.6]) arched(hx + hw / 2, 1.55, zz, 1);
  // 北面（向告示板）兩隻窗
  for (const xx of [hx - 1.4, hx + 1.4]) {
    add(root, box(1.2, 1.7, 0.12), cream, xx, 1.6, hz - hd / 2 - 0.04, false);
    add(root, box(1.0, 1.5, 0.1), warm, xx, 1.6, hz - hd / 2 - 0.08, false);
    add(root, box(0.06, 1.5, 0.12), cream, xx, 1.6, hz - hd / 2 - 0.1, false);
    add(root, rbox(1.3, 0.12, 0.3, 0.4), snow, xx, 0.72, hz - hd / 2 - 0.16, false);
  }
  for (let i = 0; i < 4; i++) addCollider(hx, hz - hd / 2 + 1 + i * 2, 3.2);

  // ---- 🕰️ 鐘樓（大樓西北角，向西／北都見到）----
  const tx = hx - hw / 2 + 0.9;
  const tz = hz - hd / 2 + 0.9;
  const TW = 2.4;
  const TH = 9.2;
  add(root, tiled(TW, TH, TW, 1), brick, tx, TH / 2, tz);
  add(root, tiled(TW + 0.2, 0.6, TW + 0.2, 1), stoneDark, tx, 0.3, tz, false);
  for (const y of [wallH, TH - 2.4, TH]) add(root, box(TW + 0.24, 0.2, TW + 0.24), cream, tx, y, tz, false);
  // 鐘面（四面）
  const faceMat = new THREE.MeshStandardMaterial({ map: clockFaceTex(), emissive: 0xfff3c4, emissiveIntensity: 0.45, roughness: 0.5 });
  const hands = [];
  const clockY = TH - 1.2;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2;
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    const fx = tx + nx * (TW / 2 + 0.02);
    const fz = tz + nz * (TW / 2 + 0.02);
    const rim = add(root, cyl(0.95, 0.95, 0.12, 24), gold, fx, clockY, fz, false);
    rim.rotation.set(PI / 2, 0, 0);
    rim.rotation.y = 0;
    rim.lookAt(fx + nx, clockY, fz + nz);
    rim.rotateX(PI / 2);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.82, 24), faceMat);
    face.position.set(fx + nx * 0.08, clockY, fz + nz * 0.08);
    face.rotation.y = a;
    live.add(face);
    const hg = new THREE.Group();
    hg.position.set(fx + nx * 0.11, clockY, fz + nz * 0.11);
    hg.rotation.y = a;
    live.add(hg);
    const hh = new THREE.Group();
    hg.add(hh);
    add(hh, box(0.08, 0.42, 0.03), M(0x212121), 0, 0.18, 0, false);
    const mh = new THREE.Group();
    mh.position.z = 0.03;
    hg.add(mh);
    add(mh, box(0.05, 0.64, 0.03), M(0xb71c1c), 0, 0.29, 0, false);
    add(hg, sphere(0.07, 8, 6), gold, 0, 0, 0.05, false);
    hands.push({ hh, mh });
    // 鐘下面花環
    wreath(root, tx + nx * (TW / 2 + 0.08), TH - 2.75, tz + nz * (TW / 2 + 0.08), 0.32, a);
  }
  // 鐘樓頂：鐘亭（四條柱 + 金鐘）+ 尖屋頂 + 雪 + 金星
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(root, box(0.26, 1.5, 0.26), cream, tx + dx * (TW / 2 - 0.15), TH + 0.75, tz + dz * (TW / 2 - 0.15));
  add(root, box(TW + 0.3, 0.22, TW + 0.3), cream, tx, TH + 1.55, tz, false);
  const bellG = new THREE.Group();
  bellG.position.set(tx, TH + 1.4, tz);
  live.add(bellG);
  add(bellG, cyl(0.25, 0.48, 0.65, 12), gold, 0, -0.4, 0, false);
  add(bellG, sphere(0.1, 8, 6), gold, 0, -0.78, 0, false);
  const spire = add(root, cyl(0.02, 1.95, 2.8, 4), roofMat, tx, TH + 3.05, tz);
  spire.rotation.y = PI / 4;
  const spireSnow = add(root, cyl(0.6, 1.98, 0.9, 4), snow, tx, TH + 1.98, tz, false);
  spireSnow.rotation.y = PI / 4;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), GLOW(0xffd54f, 2.2));
  star.position.set(tx, TH + 4.75, tz);
  star.scale.set(1, 1.5, 0.5);
  live.add(star);
  add(root, box(0.08, 0.5, 0.08), gold, tx, TH + 4.35, tz, false);
  addCollider(tx, tz, 1.6);

  // ================= 🎟️ 售票亭（月台石級前面）=================
  {
    const bx = 25.0;
    const bz = 27.0; // 上車石級前面（西北）
    const g = new THREE.Group();
    g.position.set(bx, 0, bz);
    root.add(g);
    add(g, tiled(1.8, 2.3, 1.8, 1), wood, 0, 1.15, 0);
    add(g, box(1.9, 0.12, 1.9), M(0x1b5e20), 0, 0.06, 0, false);
    add(g, box(1.95, 0.14, 1.95), red, 0, 2.3, 0, false);
    // 售票窗（向西）+ 櫃枱
    add(g, box(0.08, 0.8, 1.2), warm, -0.92, 1.55, 0, false);
    add(g, box(0.1, 0.1, 1.3), cream, -0.94, 1.98, 0, false);
    add(g, tiled(0.4, 0.08, 1.3, 1), wood, -1.05, 1.12, 0, false);
    // 屋頂（四角尖）+ 雪
    const r1 = add(g, cyl(0.02, 1.6, 1.0, 4), roofMat, 0, 2.85, 0);
    r1.rotation.y = PI / 4;
    const r2 = add(g, cyl(0.5, 1.62, 0.32, 4), snow, 0, 2.55, 0, false);
    r2.rotation.y = PI / 4;
    add(g, sphere(0.14, 8, 6), gold, 0, 3.4, 0, false);
    const tk = makeSign([{ text: '🎟️ TICKETS', size: 0.34 }, { text: 'Free for everyone!', size: 0.16, color: '#fff59d' }], 1.6, 0.7, THEMES.red);
    tk.position.set(bx - 0.98, 2.62, bz);
    tk.rotation.y = -PI / 2;
    live.add(tk);
    wreath(g, 0, 1.6, 0.93, 0.25, 0);
    addCollider(bx, bz, 1.1);
  }

  // ================= 📋 DEPARTURES 告示板（向西北：由 Hub 中間行過嚟就見到）=================
  const board = departuresBoard(3.8, 2.4);
  const bx = 25.4;
  const bz = 20.6;
  const boardG = new THREE.Group();
  boardG.position.set(bx, 0, bz);
  boardG.rotation.y = -PI / 2 - 0.45;
  root.add(boardG);
  for (const s of [-1, 1]) {
    add(boardG, cyl(0.09, 0.12, 4.2, 8), ironD, s * 2.05, 2.1, -0.05);
    add(boardG, sphere(0.14, 8, 6), gold, s * 2.05, 4.28, -0.05, false);
  }
  add(boardG, box(4.2, 2.8, 0.14), M(0x2a1a0e), 0, 2.55, -0.12, false); // 背板（木）
  add(boardG, box(4.2, 0.12, 0.2), gold, 0, 3.98, -0.06, false);
  add(boardG, box(4.2, 0.12, 0.2), gold, 0, 1.13, -0.06, false);
  add(boardG, rbox(4.5, 0.3, 0.5, 0.4), red, 0, 4.15, -0.08);
  add(boardG, rbox(4.4, 0.18, 0.55, 0.4), snow, 0, 4.36, -0.08, false);
  wreath(boardG, 0, 4.15, 0.2, 0.3, 0);
  board.mesh.position.set(0, 2.55, -0.04);
  boardG.add(board.mesh);
  boardG.remove(board.mesh);
  boardG.updateMatrixWorld(true);
  board.mesh.position.applyMatrix4(boardG.matrixWorld);
  board.mesh.rotation.y = boardG.rotation.y;
  live.add(board.mesh);
  {
    const w = [];
    swag(new THREE.Vector3(-2.05, 4.05, 0.22).applyMatrix4(boardG.matrixWorld), new THREE.Vector3(2.05, 4.05, 0.22).applyMatrix4(boardG.matrixWorld), 0.12, 0.3, bulbs, w);
  }
  addCollider(new THREE.Vector3(-2.05, 0, 0).applyMatrix4(boardG.matrixWorld).x, new THREE.Vector3(-2.05, 0, 0).applyMatrix4(boardG.matrixWorld).z, 0.3);
  addCollider(new THREE.Vector3(2.05, 0, 0).applyMatrix4(boardG.matrixWorld).x, new THREE.Vector3(2.05, 0, 0).applyMatrix4(boardG.matrixWorld).z, 0.3);

  // ================= 燈柱 + 聖誕樹盆（大樓門口、月台入口）=================
  const lampPost = (x, z, h = 3.4) => {
    add(root, box(0.36, 0.3, 0.36), ironD, x, 0.15, z);
    add(root, cyl(0.07, 0.09, h, 8), ironD, x, h / 2, z);
    add(root, box(0.9, 0.06, 0.06), ironD, x, h - 0.1, z, false);
    for (const s of [-1, 1]) {
      add(root, rbox(0.28, 0.4, 0.28, 0.2), warm, x + s * 0.42, h - 0.42, z, false);
      add(root, cyl(0.02, 0.22, 0.14, 4), ironD, x + s * 0.42, h - 0.15, z, false).rotation.y = PI / 4;
      add(root, rbox(0.3, 0.08, 0.3, 0.4), snow, x + s * 0.42, h - 0.04, z, false);
    }
    add(root, sphere(0.1, 8, 6), gold, x, h + 0.08, z, false);
    for (const s of [-1, 1]) add(root, box(0.24, 0.16, 0.06), M(0x1e7a3a), x + s * 0.12, h - 0.9, z, false).rotation.z = s * 0.4;
    add(root, box(0.12, 0.12, 0.12), red, x, h - 0.9, z, false);
    addCollider(x, z, 0.25);
  };
  lampPost(wx - 1.8, hz - 2.2);
  lampPost(wx - 1.8, hz + 2.2);
  lampPost(px0 - 1.2, stepZ0 - 0.6);
  lampPost(px0 - 1.2, stepZ1 + 0.6);
  const potTree = (x, z) => {
    add(root, rbox(0.8, 0.6, 0.8, 0.2), red, x, 0.3, z);
    add(root, box(0.86, 0.1, 0.86), gold, x, 0.58, z, false);
    for (let i = 0; i < 3; i++) {
      const c = add(root, cyl(0.05, 0.6 - i * 0.15, 0.7, 7), M(0x1f7a44, { flatShading: true }), x, 1.0 + i * 0.45, z);
      c.rotation.y = i * 0.4;
    }
    add(root, sphere(0.1, 8, 6), GLOW(0xffd54f, 2), x, 2.15, z, false);
    addCollider(x, z, 0.45);
  };
  potTree(wx - 1.4, hz - 1.4);
  potTree(wx - 1.4, hz + 1.4);

  // ================= 🚂 火車（到站／開走）=================
  const train = buildHollyTrain();
  const clip = [new THREE.Plane(new THREE.Vector3(0, 0, 1), -(north + 0.2)), new THREE.Plane(new THREE.Vector3(0, 0, -1), south - 0.2)];
  train.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map((m) => Object.assign(m.clone(), { clippingPlanes: clip, clipShadows: true })) : Object.assign(o.material.clone(), { clippingPlanes: clip, clipShadows: true });
    o.onBeforeRender = (renderer) => (renderer.localClippingEnabled = true);
  });
  train.rotation.y = PI; // 車頭向 +z（由北面隧道入、南面隧道出）
  const stopFront = z1 - 1.6;
  const railY = 0.34;
  train.position.set(TX, railY, stopFront);
  train.visible = false;
  scene.add(train);
  // 蒸氣（一嚿嚿白雲）：火車 + 大樓煙囪
  const puffMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
  const puffs = Array.from({ length: 44 }, () => {
    const sp = new THREE.Sprite(puffMat.clone());
    sp.visible = false;
    scene.add(sp);
    return { sp, life: 0, max: 1, v: new THREE.Vector3(), size: 1, grey: false };
  });
  let puffI = 0;
  const puff = (p, big = 1, grey = false) => {
    const P = puffs[puffI++ % puffs.length];
    P.sp.position.copy(p);
    P.life = 0;
    P.max = 1.4 + Math.random() * 0.8 * big;
    P.v.set((Math.random() - 0.5) * 0.8 * big, 1.4 + Math.random() * 1.2, (Math.random() - 0.5) * 0.8 * big);
    P.size = 0.9 * big;
    P.sp.material.color.setHex(grey ? 0xcfd8dc : 0xffffff);
    P.sp.visible = true;
  };
  const st = { open: false, phase: 'gone', t: 0, puffT: 0, chimT: 0 };
  const ARRIVE = 3.6;
  const LEAVE = 3.8;
  const DIST = 32;
  const chimneyWorld = new THREE.Vector3();
  const fmtClock = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const station = {
    train,
    boardSpot: { x: S.platformX, z: S.boardZ },
    setOpen(open) {
      if (open === st.open) return;
      st.open = open;
      if (open && (st.phase === 'gone' || st.phase === 'leaving')) {
        st.phase = 'arriving';
        st.t = 0;
        train.visible = true;
      } else if (!open && (st.phase === 'here' || st.phase === 'arriving')) {
        st.phase = 'leaving';
        st.t = 0;
      }
    },
    isHere: () => st.phase === 'here',
    setDepartures({ open, left, next }) {
      board.draw({ open, left, next, clock: fmtClock() });
    },
    setBoardText() {}, // 舊 API（而家用 setDepartures）
  };
  station.setDepartures({ open: false, left: '--:--', next: ':00' });
  const update = (dt, time) => {
    // 時鐘行真時間
    const now = new Date();
    const hA = ((now.getHours() % 12) + now.getMinutes() / 60) / 12;
    const mA = (now.getMinutes() + now.getSeconds() / 60) / 60;
    for (const h of hands) {
      h.hh.rotation.z = -hA * PI * 2;
      h.mh.rotation.z = -mA * PI * 2;
    }
    // 吊燈籠輕輕擺、金鐘擺、金星轉
    lanterns.forEach((g, i) => (g.rotation.x = Math.sin(time * 1.3 + i) * 0.06));
    bellG.rotation.z = Math.sin(time * 2.1) * (st.phase === 'arriving' ? 0.35 : 0.06);
    star.rotation.y = time * 0.9;
    // 大樓煙囪出煙（慢慢）
    st.chimT -= dt;
    if (st.chimT <= 0) {
      st.chimT = 1.1;
      puff(chim, 0.9, true);
    }
    // 火車
    let speed = 0;
    if (st.phase === 'arriving') {
      st.t += dt;
      const kk = Math.min(1, st.t / ARRIVE);
      const e = 1 - (1 - kk) ** 3;
      train.position.z = stopFront - DIST * (1 - e);
      speed = (DIST * 3 * (1 - kk) ** 2) / ARRIVE;
      if (kk >= 1) {
        st.phase = 'here';
        train.updateMatrixWorld(true);
        chimneyWorld.copy(train.userData.chimney).applyMatrix4(train.matrixWorld);
        for (let i = 0; i < 6; i++) puff(chimneyWorld, 1.8);
      }
    } else if (st.phase === 'leaving') {
      st.t += dt;
      const kk = Math.min(1, st.t / LEAVE);
      train.position.z = stopFront + DIST * kk * kk;
      speed = (DIST * 2 * kk) / LEAVE;
      if (kk >= 1) {
        st.phase = 'gone';
        train.visible = false;
      }
    }
    if (train.visible) {
      train.userData.animate(time, speed);
      st.puffT -= dt;
      if (st.puffT <= 0) {
        st.puffT = speed > 0.5 ? 0.12 : 0.7;
        train.updateMatrixWorld(true);
        chimneyWorld.copy(train.userData.chimney).applyMatrix4(train.matrixWorld);
        puff(chimneyWorld, speed > 0.5 ? 1.3 : 0.8);
      }
    }
    for (const P of puffs) {
      if (!P.sp.visible) continue;
      P.life += dt;
      const kk = P.life / P.max;
      if (kk >= 1) {
        P.sp.visible = false;
        continue;
      }
      P.sp.position.addScaledVector(P.v, dt);
      const s = P.size * (1 + kk * 2.2);
      P.sp.scale.set(s, s, 1);
      P.sp.material.opacity = 0.75 * (1 - kk);
    }
  };
  return { station, update };
}
