// 💥 Bunker 入面嘅美術（Issue #38，2026-12-10 小朋友：bunker 入面好似一個個灰色盒）
// canvas 像素紋理（同 src/biomeArt.js tiledBox 一樣：按世界尺寸鋪，唔會拉長）：
//   bh_conc 石屎牆板、bh_steel 鉚釘鐵板、bh_tile 白瓷磚、bh_grate 防滑鐵地台、bh_poster 海報（8 張一幅 atlas）
// 用法：ensureBunkerMats()（加入 kit.js mats() 嗰套共用物料，起一次就一直用）
//   tbox(B, key, x0, x1, y0, y1, z0, z1, color, { col, tile })  ← 好似 B.box，不過自己計世界 UV
//   poster(B, i, x, y, z, w, h, ry)                              ← 貼海報（atlas 第 i 張）
//   pipes(B, …)、vent(B, …)、wallLamp(B, …) 等細節

import * as THREE from 'three';
import { mats } from '../kit.js';

const PI = Math.PI;

function tex(w, h, draw, nearest = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (nearest) t.magFilter = THREE.NearestFilter;
  return t;
}
function rnd(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
function speck(ctx, w, h, n, cols, size, r) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = cols[Math.floor(r() * cols.length)];
    ctx.fillRect(Math.floor(r() * w), Math.floor(r() * h), size, size);
  }
}

// 石屎牆板（一格 = 2 × 2 米）：板縫、螺絲孔、水漬
function concTex() {
  const r = rnd(11);
  return tex(64, 64, (x, w, h) => {
    x.fillStyle = '#c4c4c8';
    x.fillRect(0, 0, w, h);
    speck(x, w, h, 500, ['#b7b7bc', '#cfcfd3', '#adadb3', '#d6d6da'], 1, r);
    x.fillStyle = '#8d8d94';
    x.fillRect(0, 0, w, 2);
    x.fillRect(0, 0, 2, h);
    x.fillStyle = '#dcdce0';
    x.fillRect(2, 2, w - 2, 1);
    x.fillStyle = '#7b7b82';
    for (const [a, b] of [[8, 8], [w - 10, 8], [8, h - 10], [w - 10, h - 10]]) x.fillRect(a, b, 2, 2);
    for (let i = 0; i < 4; i++) {
      x.fillStyle = 'rgba(90,80,70,0.18)';
      const sx = Math.floor(r() * w);
      x.fillRect(sx, Math.floor(r() * 20), 2, 18 + Math.floor(r() * 24));
    }
  });
}
// 鉚釘鐵板（一格 = 2 米）
function steelTex() {
  const r = rnd(23);
  return tex(64, 64, (x, w, h) => {
    x.fillStyle = '#b3bcc6';
    x.fillRect(0, 0, w, h);
    speck(x, w, h, 400, ['#a9b2bd', '#bec7d0', '#9ea8b3'], 1, r);
    x.fillStyle = '#6f7883';
    x.fillRect(0, 0, w, 3);
    x.fillRect(0, h / 2, w, 1);
    x.fillRect(0, 0, 3, h);
    x.fillStyle = '#d5dce3';
    x.fillRect(3, 3, w - 3, 1);
    x.fillStyle = '#5f6872';
    for (let i = 4; i < w; i += 8) { x.fillRect(i, 6, 2, 2); x.fillRect(i, h / 2 + 4, 2, 2); }
    x.strokeStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      const a = r() * w, b = r() * h;
      x.moveTo(a, b);
      x.lineTo(a + 8 + r() * 10, b + 3 + r() * 4);
      x.stroke();
    }
  });
}
// 白瓷磚（一格 = 2 米 = 4 × 4 塊）
function tileTex() {
  const r = rnd(37);
  return tex(64, 64, (x, w, h) => {
    x.fillStyle = '#9aa3a8';
    x.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const k = 0.92 + r() * 0.1;
        x.fillStyle = `rgb(${Math.round(240 * k)},${Math.round(244 * k)},${Math.round(246 * k)})`;
        x.fillRect(i * 16 + 1, j * 16 + 1, 15, 15);
        x.fillStyle = 'rgba(255,255,255,0.6)';
        x.fillRect(i * 16 + 2, j * 16 + 2, 6, 1);
        if (r() < 0.08) {
          x.fillStyle = 'rgba(60,60,70,0.5)';
          x.fillRect(i * 16 + 4, j * 16 + 6, 8, 1);
          x.fillRect(i * 16 + 9, j * 16 + 7, 1, 5);
        }
      }
    }
  });
}
// 防滑鐵地台（一格 = 2 米）
function grateTex() {
  return tex(64, 64, (x, w, h) => {
    x.fillStyle = '#8c949e';
    x.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) {
      for (let i = 0; i < 8; i++) {
        const ox = i * 8 + 1, oy = j * 8 + 3;
        x.fillStyle = '#b4bcc6';
        if ((i + j) % 2) x.fillRect(ox, oy, 5, 2);
        else x.fillRect(ox + 2, oy - 2, 2, 5);
        x.fillStyle = '#6c747e';
        if ((i + j) % 2) x.fillRect(ox, oy + 2, 5, 1);
        else x.fillRect(ox + 4, oy - 2, 1, 5);
      }
    }
    x.fillStyle = '#5b636c';
    x.fillRect(0, 0, w, 2);
    x.fillRect(0, 0, 2, h);
  });
}

// ---------- 🖼️ 海報 atlas（4 × 2 張，每張 128 × 192）----------
const PW = 128, PH = 192;
function posterAtlas() {
  return tex(PW * 4, PH * 2, (x) => {
    const F = 'Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif';
    const card = (i, bg, border, draw) => {
      const ox = (i % 4) * PW, oy = Math.floor(i / 4) * PH;
      x.save();
      x.translate(ox, oy);
      x.fillStyle = border;
      x.fillRect(0, 0, PW, PH);
      x.fillStyle = bg;
      x.fillRect(6, 6, PW - 12, PH - 12);
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      draw(x);
      // 釘
      x.fillStyle = '#d0d0d0';
      x.fillRect(PW / 2 - 3, 2, 6, 6);
      x.restore();
    };
    const text = (t, y, size, color, weight = 900) => {
      x.fillStyle = color;
      x.font = `${weight} ${size}px ${F}`;
      x.fillText(t, PW / 2, y);
    };
    const horns = (cx, cy, s, col) => {
      x.fillStyle = col;
      x.beginPath();
      x.arc(cx, cy, s, 0, PI * 2);
      x.fill();
      for (const k of [-1, 1]) {
        x.beginPath();
        x.moveTo(cx + k * s * 0.6, cy - s * 0.6);
        x.lineTo(cx + k * s * 1.4, cy - s * 1.9);
        x.lineTo(cx + k * s * 0.15, cy - s * 0.9);
        x.fill();
      }
    };
    // 0 WANTED
    card(0, '#e9d3a6', '#6b4a2b', () => {
      text('WANTED', 30, 26, '#3b2412');
      x.fillStyle = '#3b2412';
      x.fillRect(22, 48, PW - 44, 80);
      horns(PW / 2, 100, 22, '#c0392b');
      text('KRAMPUS', 148, 20, '#3b2412');
      text('REWARD: 1 🎯', 172, 13, '#7a1d12', 800);
    });
    // 1 DR TOXIN LABS
    card(1, '#14311c', '#76ff03', () => {
      text('DR TOXIN', 30, 17, '#b6ff6a');
      text('LABS', 54, 22, '#b6ff6a');
      x.strokeStyle = '#76ff03';
      x.lineWidth = 7;
      for (let k = 0; k < 3; k++) {
        const a = -PI / 2 + (k * PI * 2) / 3;
        x.beginPath();
        x.arc(PW / 2 + Math.cos(a) * 16, 112 + Math.sin(a) * 16, 16, 0, PI * 2);
        x.stroke();
      }
      x.fillStyle = '#14311c';
      x.beginPath();
      x.arc(PW / 2, 112, 8, 0, PI * 2);
      x.fill();
      text('Do NOT touch', 164, 13, '#d4ffb0', 700);
    });
    // 2 KEEP OUT
    card(2, '#ffc928', '#1d1d22', () => {
      for (let k = -2; k < 6; k++) {
        x.fillStyle = '#1d1d22';
        x.beginPath();
        x.moveTo(k * 32, 6); x.lineTo(k * 32 + 14, 6); x.lineTo(k * 32 + 44, 40); x.lineTo(k * 32 + 30, 40);
        x.fill();
      }
      text('⚠', 92, 52, '#1d1d22');
      text('KEEP', 136, 26, '#1d1d22');
      text('OUT!', 164, 26, '#1d1d22');
    });
    // 3 NAUGHTY LIST
    card(3, '#f6ecd6', '#8e1c24', () => {
      text('NAUGHTY', 26, 18, '#8e1c24');
      text('LIST', 46, 18, '#8e1c24');
      x.fillStyle = '#5a4a3a';
      for (let k = 0; k < 7; k++) x.fillRect(20, 66 + k * 16, 60 + ((k * 37) % 30), 4);
      x.fillStyle = '#c0392b';
      x.font = `900 30px ${F}`;
      x.fillText('✗', 102, 120);
    });
    // 4 SAFETY FIRST
    card(4, '#1565c0', '#e3f2fd', () => {
      text('SAFETY', 30, 22, '#ffffff');
      text('FIRST!', 54, 22, '#ffeb3b');
      x.fillStyle = '#ffeb3b';
      x.beginPath();
      x.arc(PW / 2, 116, 30, PI, 0);
      x.fill();
      x.fillRect(PW / 2 - 38, 114, 76, 8);
      text('Wear a helmet', 160, 13, '#ffffff', 700);
    });
    // 5 KRAMPUS CORP
    card(5, '#250a12', '#ff5252', () => {
      horns(PW / 2, 92, 28, '#ff5252');
      x.fillStyle = '#ffd600';
      x.fillRect(PW / 2 - 14, 86, 8, 6);
      x.fillRect(PW / 2 + 6, 86, 8, 6);
      text('KRAMPUS', 146, 20, '#ffd0d0');
      text('CORP.', 168, 16, '#ff8a8a');
    });
    // 6 BUNKER MAP（藍圖）
    card(6, '#0d3a66', '#90caf9', () => {
      x.strokeStyle = 'rgba(144,202,249,0.35)';
      x.lineWidth = 1;
      for (let k = 10; k < PW; k += 12) { x.beginPath(); x.moveTo(k, 8); x.lineTo(k, PH - 8); x.stroke(); }
      for (let k = 10; k < PH; k += 12) { x.beginPath(); x.moveTo(8, k); x.lineTo(PW - 8, k); x.stroke(); }
      x.strokeStyle = '#e3f2fd';
      x.lineWidth = 3;
      x.strokeRect(24, 50, 34, 30);
      x.strokeRect(58, 50, 40, 46);
      x.strokeRect(40, 96, 40, 40);
      x.fillStyle = '#ff5252';
      x.fillRect(64, 110, 8, 8);
      text('BUNKER #20', 26, 16, '#e3f2fd');
      text('TOP SECRET', 166, 14, '#ff8a8a', 800);
    });
    // 7 EXPERIMENT #102
    card(7, '#e0f7fa', '#00838f', () => {
      text('EXPERIMENT', 26, 15, '#006064');
      text('#102', 50, 24, '#006064');
      x.fillStyle = '#80deea';
      x.beginPath();
      x.ellipse(PW / 2, 112, 26, 34, 0, 0, PI * 2);
      x.fill();
      x.fillStyle = '#26c6da';
      for (const [a, b] of [[-8, -10], [10, 4], [-4, 18]]) { x.beginPath(); x.arc(PW / 2 + a, 112 + b, 5, 0, PI * 2); x.fill(); }
      text('Do not hatch!', 164, 13, '#006064', 700);
    });
  }, false);
}

let READY = false;
export function ensureBunkerMats() {
  if (READY) return;
  READY = true;
  const M = mats();
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const atlas = posterAtlas();
  Object.assign(M, {
    bh_conc: std({ map: concTex(), roughness: 0.92 }),
    bh_steel: std({ map: steelTex(), roughness: 0.45, metalness: 0.55 }),
    bh_tile: std({ map: tileTex(), roughness: 0.3, metalness: 0.05 }),
    bh_grate: std({ map: grateTex(), roughness: 0.5, metalness: 0.6 }),
    bh_poster: std({ map: atlas, roughness: 0.8, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.22 }),
  });
}
const TILE = { bh_conc: 2, bh_steel: 2, bh_tile: 2, bh_grate: 2 };

// 世界座標 UV（同 kit.js worldUV 一樣）
function worldUV(g, tile) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
// 好似 B.box，不過用 bh_* 紋理（世界 UV）；kit.js 嘅 key 就直接交返俾 B.box
export function tbox(B, key, x0, x1, y0, y1, z0, z1, color, { col = false } = {}) {
  if (!TILE[key]) return B.box(key, x0, x1, y0, y1, z0, z1, color, { col });
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  worldUV(g, TILE[key]);
  B.geo(key, g, 0, 0, 0, color);
  if (col) B.solid({ x0, x1, y0, y1, z0, z1 });
}

// 🖼️ 海報（atlas 第 i 張；ry = 面向）
const POSTER_GEO = [];
export function poster(B, i, x, y, z, w, h, ry) {
  if (!POSTER_GEO[i]) {
    const g = new THREE.PlaneGeometry(1, 1);
    const u0 = (i % 4) / 4, u1 = u0 + 1 / 4;
    const v1 = 1 - Math.floor(i / 4) / 2, v0 = v1 - 1 / 2;
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
    POSTER_GEO[i] = g;
  }
  B.geo('bh_poster', POSTER_GEO[i], x, y, z, 0xffffff, { ry, sx: w, sy: h });
}
export const POSTERS = 8;

// 水管（沿住一幅牆，兩條 + 托架 + 紅色閥門 + 落地嗰條 + 錶）
// 牆：along = 'x' 或 'z'，a0..a1 = 由邊到邊，at = 牆面位置（已經向房內移咗少少），y = 高度
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
const TOR = new THREE.TorusGeometry(1, 0.22, 5, 10);
export function pipes(B, along, a0, a1, at, y, colA, colB, glow) {
  const L = a1 - a0;
  const mid = (a0 + a1) / 2;
  const P = (a, yy, off = 0) => (along === 'x' ? [a, yy, at + off] : [at + off, yy, a]);
  const rot = along === 'x' ? { rz: PI / 2 } : { rx: PI / 2 };
  for (const [yy, rr, c] of [[y, 0.2, colA], [y - 0.55, 0.14, colB]]) {
    const [x, y2, z] = P(mid, yy);
    B.geo('dark', CYL, x, y2, z, c, { ...rot, sx: rr, sy: L, sz: rr });
  }
  for (let a = a0 + 1; a < a1 - 0.5; a += 3) {
    const [x, y2, z] = P(a, y - 0.25);
    B.geo('dark', new THREE.BoxGeometry(along === 'x' ? 0.14 : 0.5, 1.0, along === 'x' ? 0.5 : 0.14), x, y2, z, 0x2a2d35);
  }
  // 閥門
  const va = a0 + L * 0.3;
  {
    const [x, y2, z] = P(va, y, 0);
    B.geo('paint', TOR, x, y2 + 0.32, z, 0xc62828, { rx: PI / 2, sx: 0.28, sy: 0.28, sz: 0.28 });
    B.geo('dark', CYL, x, y2 + 0.16, z, 0x5d6672, { sx: 0.05, sy: 0.3, sz: 0.05 });
  }
  // 落地嗰條 + 錶
  {
    const da = a1 - 0.6;
    const [x, y2, z] = P(da, y / 2);
    B.geo('dark', CYL, x, y2, z, colA, { sx: 0.2, sy: y, sz: 0.2 });
    const [gx, gy, gz] = P(da - 0.5, 1.4);
    B.geo('dark', CYL, gx, gy, gz, 0x2a2d35, { ...(along === 'x' ? { rx: PI / 2 } : { rz: PI / 2 }), sx: 0.24, sy: 0.08, sz: 0.24 });
    B.geo('glow', CYL, gx, gy, gz, glow, { ...(along === 'x' ? { rx: PI / 2 } : { rz: PI / 2 }), sx: 0.17, sy: 0.1, sz: 0.17 });
  }
}
// 抽氣口（深色框 + 4 條百葉）
export function vent(B, along, a, at, y, inward) {
  const w = 1.4, h = 0.9;
  if (along === 'x') {
    B.box('dark', a - w / 2, a + w / 2, y - h / 2, y + h / 2, at - 0.06, at + 0.06, 0x30343c);
    for (let k = 0; k < 4; k++) B.box('dark', a - w / 2 + 0.1, a + w / 2 - 0.1, y - h / 2 + 0.12 + k * 0.2, y - h / 2 + 0.18 + k * 0.2, at + inward * 0.06, at + inward * 0.1, 0x6d7480);
  } else {
    B.box('dark', at - 0.06, at + 0.06, y - h / 2, y + h / 2, a - w / 2, a + w / 2, 0x30343c);
    for (let k = 0; k < 4; k++) B.box('dark', at + inward * 0.06, at + inward * 0.1, y - h / 2 + 0.12 + k * 0.2, y - h / 2 + 0.18 + k * 0.2, a - w / 2 + 0.1, a + w / 2 - 0.1, 0x6d7480);
  }
}
// 牆燈（發光 + 鐵籠）
export function wallLamp(B, along, a, at, y, inward, glow) {
  const o = inward * 0.2;
  if (along === 'x') {
    B.box('glow', a - 0.35, a + 0.35, y - 0.15, y + 0.15, at + o - 0.12, at + o + 0.12, glow);
    for (const d of [-0.36, 0, 0.36]) B.box('dark', a + d - 0.03, a + d + 0.03, y - 0.2, y + 0.2, at + o + inward * 0.14 - 0.02, at + o + inward * 0.14 + 0.02, 0x23262d);
    B.box('dark', a - 0.42, a + 0.42, y - 0.22, y - 0.17, at, at + o + inward * 0.16, 0x23262d);
  } else {
    B.box('glow', at + o - 0.12, at + o + 0.12, y - 0.15, y + 0.15, a - 0.35, a + 0.35, glow);
    for (const d of [-0.36, 0, 0.36]) B.box('dark', at + o + inward * 0.14 - 0.02, at + o + inward * 0.14 + 0.02, y - 0.2, y + 0.2, a + d - 0.03, a + d + 0.03, 0x23262d);
    B.box('dark', Math.min(at, at + o + inward * 0.16), Math.max(at, at + o + inward * 0.16), y - 0.22, y - 0.17, a - 0.42, a + 0.42, 0x23262d);
  }
}
// 滅火筒
export function extinguisher(B, x, z) {
  B.geo('paint', CYL, x, 0.55, z, 0xd32f2f, { sx: 0.18, sy: 0.9, sz: 0.18 });
  B.geo('dark', CYL, x, 1.08, z, 0x222222, { sx: 0.08, sy: 0.18, sz: 0.08 });
}
