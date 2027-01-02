// 🐉 DRAGON NEW YEAR PLAZA（Issue #41，2027-01-02 小朋友：「THE DRAGON EVENT LOOK UGLY IT SHOULD BE WHERE THE CATCH AND TAME WAS」）
// 1 月（NY_PLAZA_ON，hubShape.js）Hub 東邊嘅 🤠 Catch & Tame 區收埋，變做呢個廣場（好似 12 月變聖誕區咁；2 月 Catch & Tame 返嚟）。
// 全部原創設計：
//   - ⛩️ 龍門牌坊（入口，x ≈ 14.6）：四條紅柱、兩層翹角瓦頂、「HAPPY NEW YEAR 2027」大牌
//   - 🐉 中間翡翠金圓台（DRAGON_PLAZA）：Wishing Master 老伯伯企喺上面（模型喺 wishingMaster.js，由 newYearEvent.js 擺）+ 祥雲
//   - 🏯 東邊貼牆嘅舞台亭（Pavilion）：紅柱、雙層翹角頂、金龍圓徽 + 「2027」、大鼓；行得上去（石級）
//   - 🏪 4 個攤位位（DRAGON_PLAZA_STALLS，金邊石板，之後起 Pet／Mutation／Gear／Wishing Shop）
//   - ⛲ 東北角金龍噴水池（龍口噴水）、🎆 南邊兩個煙花架（會放煙花，柔和唔閃）、🌸 兩棵梅花樹、🏮 石燈籠
//   - 🏮 一圈紅燈籠串（柱 + 線 + 燈籠）、🧧 六支直身掛旗（HAPPY / NEW YEAR / 2027 …）
// 唔 lag：唔郁嘅全部用 hubKit（同一隻物料、頂點色）焊做 1 舊；燈籠 = 1 個 InstancedMesh；煙花 + 噴水 = 各 1 個 Points；
//   掛旗一張 atlas 貼圖焊做 1 舊；冇 PointLight（發光 + Bloom）。離遠（> 130 米）或者喺第二度就唔郁。
// 用法（main.js）：const plaza = NY_PLAZA_ON ? createDragonPlaza({ scene }) : null; 每格 plaza?.update(dt, time, camPos, away)

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createKit, look, PAT } from './hubKit.js';
import { addCollider, addPlatform } from './world.js';
import { DRAGON_PLAZA as DP, TAME_AREA } from './hubShape.js';
import { DRAGON_PLAZA_STALLS } from './data/newYear.js';

const PI = Math.PI;
const TAU = PI * 2;
const C = {
  red: look(0xc41e1e, { r: 0.55 }),
  redDark: look(0x7f1010, { r: 0.7 }),
  gold: look(0xffc23d, { r: 0.3, m: 0.7, e: 0x7a4a00, ei: 0.6 }),
  goldGlow: look(0xffe08a, { r: 0.3, m: 0.4, e: 0xffb300, ei: 1.5 }),
  jade: look(0x1b9e6e, { r: 0.45, m: 0.2 }),
  roof: look(0x17805a, { r: 0.5, m: 0.15, p: PAT.roof, s: 0.8 }),
  roofDark: look(0x0f5a40, { r: 0.6 }),
  marble: look(0xf1ead8, { r: 0.55, p: PAT.stone, s: 1.2 }),
  stone: look(0xb9ad98, { r: 0.85, p: PAT.stone, s: 1 }),
  stoneDark: look(0x7d7364, { r: 0.9 }),
  floor: look(0xd9b98c, { r: 0.85, p: PAT.cobble, s: 1.1 }),
  floorRed: look(0xa5231f, { r: 0.75, p: PAT.brick, s: 0.9 }),
  carpet: look(0xb3121d, { r: 0.9 }),
  wood: look(0x6b3a1f, { r: 0.8, p: PAT.wood, s: 0.6 }),
  black: look(0x2a2320, { r: 0.6 }),
  white: look(0xfdf8ef, { r: 0.6 }),
  cloud: look(0xfff4dc, { r: 0.5, e: 0xffe9b0, ei: 0.25 }),
  water: look(0x4fc3f7, { r: 0.1, m: 0.2, e: 0x1565c0, ei: 0.6 }),
  bark: look(0x4e342e, { r: 0.9, p: PAT.wood, s: 0.5 }),
  blossom: [0xf8bbd0, 0xf48fb1, 0xfce4ec].map((c) => look(c, { r: 0.8, e: c, ei: 0.12 })),
  drum: look(0xd84315, { r: 0.6 }),
  skin: look(0xf3e3c3, { r: 0.8 }),
};
const SQ = Math.SQRT2;

// ---------- 🏯 翹角瓦頂（兩層斜面 + 金屋脊 + 四角金翹角）----------
function roof(kit, x, y, z, w, d, h, ry = 0) {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  kit.box(w + 0.9, 0.16, d + 0.9, x, y + 0.08, z, ry, C.redDark); // 簷底
  kit.box(w + 1.0, 0.1, d + 1.0, x, y + 0.2, z, ry, C.gold); // 金邊
  // 下層（闊、平啲）
  const low = new THREE.CylinderGeometry(0.62 * SQ, SQ, 1, 4, 1).rotateY(PI / 4);
  kit.add(low, kit.mat(x, y + 0.25 + h * 0.22, z, ry, 0, 0, (w + 1.0) / 2, h * 0.44, (d + 1.0) / 2), C.roof);
  // 上層（窄、斜啲）
  const up = new THREE.CylinderGeometry(0.16 * SQ, SQ, 1, 4, 1).rotateY(PI / 4);
  kit.add(up, kit.mat(x, y + 0.25 + h * 0.44 + h * 0.28, z, ry, 0, 0, ((w + 1.0) / 2) * 0.62, h * 0.56, ((d + 1.0) / 2) * 0.62), C.roof);
  // 屋脊 + 兩頭金捲
  const top = y + 0.25 + h;
  const long = w >= d;
  kit.box(long ? w * 0.34 : 0.22, 0.22, long ? 0.22 : d * 0.34, x, top, z, ry, C.gold);
  for (const k of [-1, 1]) {
    const [px, pz] = long ? at(k * w * 0.17, 0) : at(0, k * d * 0.17);
    kit.add(new THREE.TorusGeometry(0.28, 0.08, 6, 12, PI * 1.3), kit.mat(px, top + 0.3, pz, ry + (long ? 0 : PI / 2), 0, k > 0 ? 0 : PI), C.gold);
    kit.sphere(0.12, px, top + 0.62, pz, C.goldGlow, 8, 6);
  }
  kit.sphere(0.22, x, top + 0.28, z, C.goldGlow, 10, 8); // 中間火珠
  // 四角翹起
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [px, pz] = at(sx * (w + 1.0) / 2, sz * (d + 1.0) / 2);
    const a = Math.atan2(px - x, pz - z);
    kit.cone(0.16, 1.1, 6, px, y + 0.5, pz, C.gold, a, 0.95, 0);
    kit.sphere(0.1, px + Math.sin(a) * 0.45, y + 1.0, pz + Math.cos(a) * 0.45, C.goldGlow, 6, 5);
  }
}

// 一條紅柱（石座 + 金箍 + 金頂）
function pillar(kit, x, z, h, r = 0.28, y0 = 0) {
  kit.cyl(r * 1.55, r * 1.7, 0.45, 10, x, y0 + 0.22, z, C.stone);
  kit.cyl(r, r, h, 14, x, y0 + h / 2, z, C.red);
  for (const yy of [0.6, h - 0.5]) kit.cyl(r * 1.12, r * 1.12, 0.14, 14, x, y0 + yy, z, C.gold);
  kit.cyl(r * 1.25, r * 1.1, 0.22, 10, x, y0 + h + 0.05, z, C.gold);
}

// ---------- 🖼️ canvas 貼圖 ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const FONT = (px, w = 900) => `${w} ${px}px Fredoka, "Arial Rounded MT Bold", "Segoe UI Emoji", "Noto Color Emoji", Arial, sans-serif`;
function goldFrame(g, w, h, m = 14) {
  g.strokeStyle = '#ffd54f';
  g.lineWidth = 8;
  g.strokeRect(m, m, w - m * 2, h - m * 2);
  g.lineWidth = 3;
  g.strokeRect(m + 12, m + 12, w - m * 2 - 24, h - m * 2 - 24);
  // 角落雲紋
  g.fillStyle = '#ffd54f';
  for (const [x, y] of [[m + 6, m + 6], [w - m - 6, m + 6], [m + 6, h - m - 6], [w - m - 6, h - m - 6]]) {
    g.beginPath();
    g.arc(x, y, 12, 0, TAU);
    g.fill();
  }
}
function boardTexture(lines, w = 1024, h = 256, bg = ['#c62828', '#8e0000']) {
  return canvasTex(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, bg[0]);
    gr.addColorStop(1, bg[1]);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    goldFrame(g, w, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach(({ text, size, y, color = '#ffe082' }) => {
      g.font = FONT(size);
      g.lineWidth = size * 0.16;
      g.strokeStyle = '#4a0000';
      g.strokeText(text, w / 2, y * h);
      const tg = g.createLinearGradient(0, y * h - size / 2, 0, y * h + size / 2);
      tg.addColorStop(0, '#fff8e1');
      tg.addColorStop(0.5, color);
      tg.addColorStop(1, '#ffb300');
      g.fillStyle = tg;
      g.fillText(text, w / 2, y * h);
    });
  });
}
// 兩面都睇到嘅字牌（前面正、後面都正：兩塊背對背）
function textBoard(parent, tex, w, h, x, y, z, ry) {
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const geo = new THREE.PlaneGeometry(w, h);
  for (const k of [0, 1]) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry + k * PI;
    m.translateZ(0.13);
    parent.add(m);
  }
}

// ---------- 🏮 燈籠（InstancedMesh：紅身 + 金蓋 + 流蘇，頂點色，唔受光 = 好似著咗燈）----------
function lanternGeometry() {
  const parts = [];
  const paint = (g, hex) => {
    g = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(hex);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  paint(new THREE.SphereGeometry(0.34, 12, 9).scale(1, 0.85, 1), 0xff3b2f);
  // 幾條金色直紋
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    paint(new THREE.TorusGeometry(0.3, 0.012, 4, 16, PI).rotateZ(PI / 2).rotateY(a).scale(1.1, 0.95, 1.1), 0xffd54f);
  }
  paint(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 10).translate(0, 0.3, 0), 0xffc23d);
  paint(new THREE.CylinderGeometry(0.2, 0.16, 0.08, 10).translate(0, -0.3, 0), 0xffc23d);
  paint(new THREE.ConeGeometry(0.07, 0.32, 6).rotateX(PI).translate(0, -0.48, 0), 0xffb300);
  paint(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 4).translate(0, 0.42, 0), 0x3e2723);
  return mergeGeometries(parts);
}

// 下垂嘅線（兩點之間）：回傳 n 個點
function sag(a, b, n, dip) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * PI) * dip, a.z + (b.z - a.z) * t));
  }
  return out;
}

export function createDragonPlaza({ scene }) {
  const kit = createKit({ sectorOf: () => 'plaza' });
  const live = new THREE.Group();
  live.name = 'dragonPlazaLive';
  scene.add(live);
  const { cx, cz } = DP;
  const ARCH_X = TAME_AREA.minX + 0.6; // 龍門牌坊（舊圍欄入口）
  const ST = { x0: 29.8, x1: 35.6, z0: 24, z1: 32, y: 1.0 }; // 舞台亭

  // ================= 地面 =================
  kit.cyl(10.2, 10.2, 0.05, 48, cx + 1, 0.025, cz, C.stoneDark);
  kit.cyl(9.9, 9.9, 0.06, 48, cx + 1, 0.04, cz, C.floor);
  kit.cyl(7.0, 7.0, 0.065, 48, cx, 0.05, cz, C.floorRed);
  kit.add(new THREE.RingGeometry(6.75, 7.0, 64).rotateX(-PI / 2), kit.mat(cx, 0.09, cz), C.gold);
  // 紅地氈：龍門 → 圓台
  kit.box(cx - DP.daisR - ARCH_X - 0.4, 0.05, 2.6, (ARCH_X + cx - DP.daisR) / 2 - 0.2, 0.09, cz, 0, C.carpet);
  for (const s of [-1, 1]) kit.box(cx - DP.daisR - ARCH_X - 0.4, 0.055, 0.16, (ARCH_X + cx - DP.daisR) / 2 - 0.2, 0.1, cz + s * 1.3, 0, C.gold);

  // ================= 🐉 圓台（Wisher 企喺上面）=================
  const R = DP.daisR;
  kit.cyl(R + 0.7, R + 0.8, 0.32, 40, cx, 0.16, cz, C.marble); // 石級
  kit.cyl(R, R + 0.1, DP.daisY - 0.12, 40, cx, 0.32 + (DP.daisY - 0.32) / 2, cz, C.jade);
  kit.cyl(R + 0.12, R + 0.12, 0.14, 40, cx, DP.daisY - 0.05, cz, C.gold);
  kit.cyl(R - 0.15, R - 0.15, 0.06, 40, cx, DP.daisY + 0.01, cz, C.marble);
  kit.add(new THREE.RingGeometry(R - 1.1, R - 0.8, 48).rotateX(-PI / 2), kit.mat(cx, DP.daisY + 0.05, cz), C.goldGlow);
  for (let k = 0; k < 12; k++) { // 圓台側面金色雲紋
    const a = (k / 12) * TAU;
    kit.add(new THREE.TorusGeometry(0.22, 0.05, 5, 12, PI * 1.5), kit.mat(cx + Math.cos(a) * (R + 0.08), 0.6, cz + Math.sin(a) * (R + 0.08), PI / 2 - a), C.gold);
  }
  // ☁️ 祥雲（圓台腳）
  const cloud = (x, z, s, ry) => {
    for (const [dx, dy, r] of [[0, 0, 0.55], [0.6, 0.1, 0.45], [-0.6, 0.05, 0.42], [0.25, 0.42, 0.38], [-0.3, 0.38, 0.33]]) {
      kit.sphere(r * s, x + Math.cos(ry) * dx * s, 0.35 + dy * s, z - Math.sin(ry) * dx * s, C.cloud, 10, 8);
    }
    kit.add(new THREE.TorusGeometry(0.35 * s, 0.07 * s, 5, 14, PI * 1.6), kit.mat(x, 0.55 * s + 0.3, z, ry, 0, 0), C.gold);
  };
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.5;
    if (Math.cos(a) < -0.75) continue; // 前面（地氈嗰度）留空
    cloud(cx + Math.cos(a) * (R + 1.3), cz + Math.sin(a) * (R + 1.3), 1.1, -a);
  }
  addCollider(cx, cz, R + 0.4);

  // ================= 🏪 4 個攤位位（DRAGON_PLAZA_STALLS，data/newYear.js）=================
  // 之後另一個 agent 起 Pet／Mutation／Gear／Wishing Shop；而家淨係一塊金邊石板，其他嘢唔好擺入去。
  for (const s of DRAGON_PLAZA_STALLS) {
    const c = Math.cos(s.rotY), sn = Math.sin(s.rotY);
    kit.box(s.w + 0.3, 0.05, s.d + 0.3, s.x, 0.1, s.z, s.rotY, C.gold);
    kit.box(s.w, 0.06, s.d, s.x, 0.11, s.z, s.rotY, C.marble);
    // 前面一條紅邊（話俾人知攤位前面向邊）
    kit.box(s.w, 0.065, 0.22, s.x + sn * (s.d / 2 - 0.2), 0.115, s.z + c * (s.d / 2 - 0.2), s.rotY, C.red);
  }

  // ================= ⛩️ 龍門牌坊 =================
  {
    const x = ARCH_X;
    const mid = [cz - 2.3, cz + 2.3];
    const side = [cz - 4.6, cz + 4.6];
    for (const z of mid) { pillar(kit, x, z, 6.2, 0.32); addCollider(x, z, 0.5); }
    for (const z of side) { pillar(kit, x, z, 4.6, 0.26); addCollider(x, z, 0.45); }
    kit.box(0.5, 0.5, 5.4, x, 5.6, cz, 0, C.red); // 中間橫樑
    kit.box(0.56, 0.16, 5.6, x, 5.3, cz, 0, C.gold);
    kit.box(0.44, 0.36, 10.0, x, 4.15, cz, 0, C.red); // 長橫樑
    kit.box(0.5, 0.12, 10.2, x, 3.92, cz, 0, C.gold);
    for (const s of [-1, 1]) kit.box(0.4, 0.34, 2.3, x, 4.62, cz + s * 3.45, 0, C.jade); // 側邊雕花板
    roof(kit, x, 6.35, cz, 1.0, 5.8, 1.5, 0);
    for (const s of [-1, 1]) roof(kit, x, 4.8, cz + s * 3.45, 0.8, 2.4, 1.0, 0);
    // 石獅 → 原創「守門龍龜」細石像（兩邊）
    for (const s of [-1, 1]) {
      const zz = cz + s * 3.45;
      const xx = x - 1.3;
      kit.box(1.1, 0.7, 1.1, xx, 0.35, zz, 0, C.stone);
      kit.sphere(0.5, xx, 1.05, zz, C.gold, 10, 8, 0.7);
      kit.sphere(0.26, xx - 0.5, 1.2, zz, C.gold, 8, 6);
      kit.cone(0.06, 0.3, 5, xx - 0.55, 1.5, zz - 0.1, C.goldGlow, 0, 0, 0.3);
      kit.cone(0.06, 0.3, 5, xx - 0.55, 1.5, zz + 0.1, C.goldGlow, 0, 0, 0.3);
      addCollider(xx, zz, 0.7);
    }
    textBoard(live, boardTexture([{ text: 'HAPPY NEW YEAR 2027', size: 104, y: 0.42 }, { text: '🐉 DRAGON PLAZA 🐉', size: 56, y: 0.78, color: '#fff3c4' }], 1024, 300), 4.6, 1.35, x, 5.0, cz, -PI / 2);
    // 舊圍欄線：矮紅欄 + 金頂（入口兩邊）
    for (const [z0, z1] of [[TAME_AREA.minZ + 0.5, cz - 5.2], [cz + 5.2, TAME_AREA.maxZ - 0.8]]) {
      const n = Math.max(1, Math.round((z1 - z0) / 2.2));
      for (let i = 0; i <= n; i++) {
        const z = z0 + ((z1 - z0) * i) / n;
        kit.box(0.22, 1.0, 0.22, x, 0.5, z, 0, C.red);
        kit.sphere(0.15, x, 1.08, z, C.gold, 8, 6);
        addCollider(x, z, 0.2);
      }
      kit.box(0.12, 0.12, z1 - z0, x, 0.85, (z0 + z1) / 2, 0, C.gold);
      kit.box(0.1, 0.1, z1 - z0, x, 0.4, (z0 + z1) / 2, 0, C.redDark);
    }
  }

  // ================= 🏯 舞台亭（東邊）=================
  {
    const x = (ST.x0 + ST.x1) / 2;
    const w = ST.x1 - ST.x0;
    const d = ST.z1 - ST.z0;
    kit.box(w, ST.y, d, x, ST.y / 2, cz, 0, C.marble);
    kit.box(w + 0.1, 0.12, d + 0.1, x, ST.y, cz, 0, C.gold);
    kit.box(w - 0.3, 0.04, d - 0.3, x, ST.y + 0.07, cz, 0, C.wood);
    addPlatform({ minX: ST.x0, maxX: ST.x1, minZ: ST.z0, maxZ: ST.z1 }, ST.y + 0.08);
    // 石級（前面，西邊）
    for (let k = 0; k < 3; k++) {
      const top = ((k + 1) * (ST.y + 0.08)) / 4;
      const x0 = ST.x0 - (3 - k) * 0.45;
      kit.box(0.45, top, 4.2, x0 + 0.225, top / 2, cz, 0, C.marble);
      addPlatform({ minX: x0, maxX: x0 + 0.45, minZ: cz - 2.1, maxZ: cz + 2.1 }, top);
    }
    // 柱
    const H = 4.6;
    for (const px of [ST.x0 + 0.5, ST.x1 - 0.5]) {
      for (const pz of [ST.z0 + 0.5, ST.z1 - 0.5]) {
        pillar(kit, px, pz, H, 0.26, ST.y);
        addCollider(px, pz, 0.4);
      }
    }
    // 後牆（紅）+ 金龍圓徽
    kit.box(0.3, H, d - 1.2, ST.x1 - 0.5, ST.y + H / 2, cz, 0, C.redDark);
    kit.cyl(1.55, 1.55, 0.1, 40, ST.x1 - 0.68, ST.y + 2.7, cz, C.gold, 0, 0, PI / 2);
    kit.cyl(1.35, 1.35, 0.12, 40, ST.x1 - 0.7, ST.y + 2.7, cz, C.red, 0, 0, PI / 2);
    // 橫樑 + 掛飾
    kit.box(w, 0.42, 0.38, x, ST.y + H - 0.1, ST.z0 + 0.5, 0, C.red);
    kit.box(w, 0.42, 0.38, x, ST.y + H - 0.1, ST.z1 - 0.5, 0, C.red);
    kit.box(0.38, 0.42, d, ST.x0 + 0.5, ST.y + H - 0.1, cz, 0, C.red);
    kit.box(0.44, 0.14, d + 0.05, ST.x0 + 0.5, ST.y + H - 0.38, cz, 0, C.gold);
    for (let k = 0; k < 7; k++) { // 前面橫樑下嘅金色雕花
      const z = ST.z0 + 1.0 + (k * (d - 2)) / 6;
      kit.add(new THREE.TorusGeometry(0.2, 0.05, 5, 12, PI), kit.mat(ST.x0 + 0.5, ST.y + H - 0.55, z, PI / 2, 0, PI), C.gold);
    }
    roof(kit, x, ST.y + H + 0.1, cz, w, d, 2.0, 0);
    roof(kit, x, ST.y + H + 1.75, cz, w * 0.52, d * 0.52, 1.5, 0);
    // 🥁 大鼓（舞台左邊）+ 鼓架
    const dx = ST.x0 + 2.2;
    const dz = ST.z0 + 1.6;
    kit.cyl(0.75, 0.75, 0.9, 20, dx, ST.y + 1.35, dz, C.drum, 0, 0, PI / 2);
    for (const s of [-1, 1]) kit.cyl(0.78, 0.78, 0.06, 20, dx + s * 0.46, ST.y + 1.35, dz, C.skin, 0, 0, PI / 2);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; kit.sphere(0.04, dx + 0.47, ST.y + 1.35 + Math.sin(a) * 0.72, dz + Math.cos(a) * 0.72, C.gold, 5, 4); }
    for (const s of [-1, 1]) kit.box(0.12, 1.0, 0.12, dx, ST.y + 0.5, dz + s * 0.6, 0, C.wood);
    kit.box(0.12, 0.12, 1.3, dx, ST.y + 0.95, dz, 0, C.wood);
    // 🔔 銅鑼（右邊）
    const gz = ST.z1 - 1.6;
    for (const s of [-1, 1]) kit.box(0.12, 2.4, 0.12, dx, ST.y + 1.2, gz + s * 0.7, 0, C.wood);
    kit.box(0.14, 0.14, 1.6, dx, ST.y + 2.35, gz, 0, C.wood);
    kit.cyl(0.6, 0.6, 0.06, 24, dx, ST.y + 1.55, gz, C.gold, 0, 0, PI / 2);
    kit.cyl(0.25, 0.25, 0.08, 16, dx - 0.02, ST.y + 1.55, gz, C.goldGlow, 0, 0, PI / 2);
    textBoard(live, boardTexture([{ text: '2027', size: 150, y: 0.5 }], 512, 256, ['#b71c1c', '#6d0000']), 1.9, 0.95, ST.x1 - 0.82, ST.y + 2.7, cz, -PI / 2);
    textBoard(live, boardTexture([{ text: 'YEAR OF THE DRAGON WISHES', size: 64, y: 0.55 }], 1024, 160), 5.2, 0.8, ST.x0 + 0.3, ST.y + H - 0.1 + 0.05, cz, -PI / 2);
  }

  // ================= ⛲ 金龍噴水池（北）=================
  const FO = { x: 33.4, z: 16.8 }; // 東北角（中間留俾 4 個攤位 DRAGON_PLAZA_STALLS）
  {
    const { x, z } = FO;
    kit.cyl(2.7, 2.9, 0.7, 28, x, 0.35, z, C.stone);
    kit.cyl(2.78, 2.78, 0.12, 28, x, 0.72, z, C.gold);
    kit.cyl(2.45, 2.45, 0.05, 28, x, 0.6, z, C.water);
    kit.cyl(0.55, 0.7, 1.6, 12, x, 1.2, z, C.jade);
    kit.cyl(0.9, 0.9, 0.18, 16, x, 1.9, z, C.gold);
    // 龍頭石像（金）：面向南（圓台）
    const hx = x;
    const hz = z;
    kit.sphere(0.55, hx, 2.55, hz, C.gold, 12, 10, 1.1);
    kit.box(0.5, 0.36, 0.7, hx, 2.45, hz + 0.55, 0, C.gold);
    kit.sphere(0.12, hx - 0.2, 2.78, hz + 0.45, C.goldGlow, 6, 5);
    kit.sphere(0.12, hx + 0.2, 2.78, hz + 0.45, C.goldGlow, 6, 5);
    for (const s of [-1, 1]) kit.cone(0.08, 0.8, 6, hx + s * 0.28, 3.2, hz - 0.1, C.goldGlow, 0, -0.5, s * -0.4);
    for (let k = 0; k < 5; k++) kit.cone(0.1, 0.6, 5, hx + (k - 2) * 0.16, 2.85, hz - 0.45, C.red, 0, -1.0, (k - 2) * 0.2);
    addCollider(x, z, 3.0);
  }

  // ================= 🎆 煙花架（南）=================
  const LAUNCH = [{ x: cx - 2, z: TAME_AREA.maxZ - 5.2 }, { x: 31.6, z: 40.2 }];
  for (const L of LAUNCH) {
    kit.box(2.0, 0.35, 1.4, L.x, 0.18, L.z, 0.3, C.wood);
    for (let k = 0; k < 3; k++) {
      const ox = (k - 1) * 0.6;
      const tx = L.x + Math.cos(0.3) * ox;
      const tz = L.z - Math.sin(0.3) * ox;
      kit.cyl(0.22, 0.24, 1.3, 12, tx, 1.0, tz, k === 1 ? C.gold : C.red, 0, (k - 1) * 0.12, 0);
      kit.cyl(0.25, 0.25, 0.08, 12, tx, 0.75, tz, C.gold);
      kit.cyl(0.25, 0.25, 0.08, 12, tx, 1.5, tz, C.gold);
    }
    addCollider(L.x, L.z, 1.1);
  }

  // ================= 🌸 梅花樹 + 🏮 石燈籠 =================
  const tree = (x, z, s) => {
    kit.cyl(0.18 * s, 0.28 * s, 2.2 * s, 7, x, 1.1 * s, z, C.bark, 0, 0, 0.12);
    kit.cyl(0.1 * s, 0.16 * s, 1.5 * s, 6, x + 0.5 * s, 2.3 * s, z + 0.2 * s, C.bark, 0.4, 0, -0.6);
    kit.cyl(0.1 * s, 0.15 * s, 1.4 * s, 6, x - 0.45 * s, 2.2 * s, z - 0.25 * s, C.bark, -0.3, 0, 0.7);
    const blobs = [[0, 3.1, 0, 1.0], [0.9, 2.9, 0.3, 0.8], [-0.8, 2.8, -0.35, 0.78], [0.2, 3.6, -0.5, 0.7], [-0.3, 3.5, 0.6, 0.66], [0.6, 3.4, -0.8, 0.5]];
    blobs.forEach(([dx, dy, dz, r], k) => kit.ico(r * s, x + dx * s, dy * s, z + dz * s, C.blossom[k % 3], 0.85, k));
    addCollider(x, z, 0.5 * s);
  };
  tree(cx, TAME_AREA.minZ + 2.3, 1.0); // 北面兩個攤位中間
  tree(TAME_AREA.minX + 3.2, TAME_AREA.maxZ - 3.0, 0.95);
  const stoneLantern = (x, z) => {
    kit.box(0.7, 0.2, 0.7, x, 0.1, z, 0, C.stoneDark);
    kit.cyl(0.14, 0.18, 1.1, 8, x, 0.75, z, C.stone);
    kit.box(0.62, 0.52, 0.62, x, 1.55, z, 0, C.stone);
    kit.box(0.42, 0.36, 0.64, x, 1.55, z, 0, C.goldGlow);
    kit.box(0.64, 0.36, 0.42, x, 1.55, z, 0, C.goldGlow);
    kit.cone(0.62, 0.45, 4, x, 2.05, z, C.stoneDark, PI / 4);
    kit.sphere(0.1, x, 2.34, z, C.stone, 6, 5);
    addCollider(x, z, 0.45);
  };
  stoneLantern(ARCH_X + 2.6, cz - 3.6);
  stoneLantern(ARCH_X + 2.6, cz + 3.6);

  // ================= 🧧 燈籠柱 + 掛旗 =================
  const POLES = [
    { x: ARCH_X + 3.2, z: TAME_AREA.minZ + 1.5 },
    { x: cx + 5.5, z: TAME_AREA.minZ + 1.6 },
    { x: 34.6, z: 21.5 },
    { x: 34.2, z: 35.2 },
    { x: cx + 4.0, z: TAME_AREA.maxZ - 2.2 },
    { x: ARCH_X + 3.0, z: TAME_AREA.maxZ - 5.0 },
  ];
  const POLE_H = 5.6;
  for (const p of POLES) {
    kit.cyl(0.28, 0.34, 0.4, 8, p.x, 0.2, p.z, C.stone);
    kit.cyl(0.11, 0.13, POLE_H, 8, p.x, POLE_H / 2, p.z, C.red);
    kit.sphere(0.2, p.x, POLE_H + 0.15, p.z, C.goldGlow, 8, 6);
    kit.box(0.08, 0.08, 1.2, p.x, POLE_H - 0.35, p.z, 0, C.gold);
    addCollider(p.x, p.z, 0.3);
  }
  // 掛旗（一張 atlas：6 格）
  const FLAGS = ['HAPPY', 'NEW YEAR', '2027', '🐉', 'WISHES', '🏮'];
  const flagTex = canvasTex(1536, 512, (g, W, Hh) => {
    const cw = W / FLAGS.length;
    FLAGS.forEach((t, i) => {
      const x0 = i * cw;
      const gr = g.createLinearGradient(0, 0, 0, Hh);
      gr.addColorStop(0, '#d32f2f');
      gr.addColorStop(1, '#8e0000');
      g.fillStyle = gr;
      g.fillRect(x0, 0, cw, Hh);
      g.strokeStyle = '#ffd54f';
      g.lineWidth = 8;
      g.strokeRect(x0 + 10, 10, cw - 20, Hh - 20);
      g.save();
      g.translate(x0 + cw / 2, Hh / 2);
      g.rotate(t.length > 4 ? PI / 2 : 0);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const size = t.length > 4 ? 84 : t.length > 2 ? 84 : 140;
      g.font = FONT(size);
      g.fillStyle = '#ffe082';
      g.strokeStyle = '#4a0000';
      g.lineWidth = 10;
      g.strokeText(t, 0, 0);
      g.fillText(t, 0, 0);
      g.restore();
      // 流蘇
      g.fillStyle = '#ffd54f';
      for (let k = 0; k < 5; k++) g.fillRect(x0 + 24 + k * ((cw - 56) / 4), Hh - 34, 8, 30);
    });
  });
  {
    const geos = [];
    POLES.forEach((p, i) => {
      const a = Math.atan2(cx - p.x, cz - p.z); // 面向廣場中間
      const g = new THREE.PlaneGeometry(0.95, 2.6);
      const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / FLAGS.length);
      g.rotateY(a);
      g.translate(p.x + Math.sin(a) * 0.14, POLE_H - 1.75, p.z + Math.cos(a) * 0.14);
      geos.push(g);
    });
    const flags = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x5a0000, emissiveIntensity: 0.35 }));
    flags.castShadow = true;
    live.add(flags);
  }

  // ================= 🏮 燈籠串 =================
  const anchors = [
    new THREE.Vector3(ARCH_X, 5.6, cz - 4.6),
    ...POLES.slice(0, 2).map((p) => new THREE.Vector3(p.x, POLE_H - 0.3, p.z)),
    new THREE.Vector3(POLES[2].x, POLE_H - 0.3, POLES[2].z),
    new THREE.Vector3(ST.x0 + 0.5, ST.y + 4.8, ST.z0 + 0.5),
    new THREE.Vector3(ST.x0 + 0.5, ST.y + 4.8, ST.z1 - 0.5),
    new THREE.Vector3(POLES[3].x, POLE_H - 0.3, POLES[3].z),
    ...POLES.slice(4).map((p) => new THREE.Vector3(p.x, POLE_H - 0.3, p.z)),
    new THREE.Vector3(ARCH_X, 5.6, cz + 4.6),
  ];
  const wirePts = [];
  const lanternSpots = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    if (i === 4) continue; // 舞台前面兩條柱之間唔掛（遮住個徽）
    const a = anchors[i];
    const b = anchors[i + 1];
    const len = a.distanceTo(b);
    const pts = sag(a, b, 12, 0.6 + len * 0.04);
    for (let k = 0; k < pts.length - 1; k++) wirePts.push(pts[k], pts[k + 1]);
    const n = Math.max(2, Math.round(len / 1.7));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      lanternSpots.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * PI) * (0.6 + len * 0.04) - 0.55, a.z + (b.z - a.z) * t));
    }
  }
  // 兩條斜線：牌坊頂 → 舞台頂（喺 Wisher 兩邊，唔喺佢頭頂）
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(ARCH_X, 6.2, cz + s * 2.3);
    const b = new THREE.Vector3(ST.x0 + 0.5, ST.y + 4.9, cz + s * 3.5);
    const mid = new THREE.Vector3((a.x + b.x) / 2, 0, cz + s * 7.2); // 向外彎，避開 Wisher
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const it = 1 - t;
      const x = it * it * a.x + 2 * it * t * mid.x + t * t * b.x;
      const z = it * it * a.z + 2 * it * t * mid.z + t * t * b.z;
      const y = a.y + (b.y - a.y) * t - Math.sin(t * PI) * 0.9;
      pts.push(new THREE.Vector3(x, y, z));
    }
    for (let k = 0; k < pts.length - 1; k++) wirePts.push(pts[k], pts[k + 1]);
    for (let k = 2; k < 16; k += 2) lanternSpots.push(pts[k].clone().add(new THREE.Vector3(0, -0.55, 0)));
  }
  const wires = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wirePts), new THREE.LineBasicMaterial({ color: 0x3e2723 }));
  live.add(wires);
  const lanterns = new THREE.InstancedMesh(lanternGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }), lanternSpots.length);
  lanterns.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const M4 = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const S1 = new THREE.Vector3(1, 1, 1);
  const setLanterns = (t) => {
    lanternSpots.forEach((p, i) => {
      E.set(Math.sin(t * 1.3 + i * 0.9) * 0.08, i * 0.7 + t * 0.2, Math.cos(t * 1.1 + i) * 0.08);
      Q.setFromEuler(E);
      M4.compose(p, Q, S1.setScalar(i % 5 === 0 ? 1.25 : 1));
      lanterns.setMatrixAt(i, M4);
    });
    lanterns.instanceMatrix.needsUpdate = true;
  };
  setLanterns(0);
  lanterns.computeBoundingSphere();
  live.add(lanterns);

  // ================= 🎆 煙花 + ⛲ 噴水（Points）=================
  const glowMat = (extra = '') => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aColor; attribute float aAlpha; attribute float aSize; varying vec3 vC; varying float vA;
      void main() { vC = aColor; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * (300.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main() { vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; float k = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vC * (0.7 + k)${extra}, vA * k); }`,
  });
  const pointsOf = (n) => {
    const geo = new THREE.BufferGeometry();
    const arr = { pos: new Float32Array(n * 3), col: new Float32Array(n * 3), alpha: new Float32Array(n), size: new Float32Array(n) };
    geo.setAttribute('position', new THREE.BufferAttribute(arr.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(arr.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(arr.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(arr.size, 1).setUsage(THREE.DynamicDrawUsage));
    const pts = new THREE.Points(geo, glowMat());
    pts.frustumCulled = false;
    live.add(pts);
    return { geo, pts, ...arr, n, dirty: () => ['position', 'aColor', 'aAlpha', 'aSize'].forEach((k) => (geo.attributes[k].needsUpdate = true)) };
  };
  // 煙花：每個架輪住放（一發 = 火箭尾 + 爆開 70 粒）
  const PER = 70;
  const SHOTS = 4;
  const fw = pointsOf(SHOTS * (PER + 8));
  const PALS = [[0xff5252, 0xffd740], [0xffd740, 0xfff8e1], [0x69f0ae, 0xffd740], [0x40c4ff, 0xffffff], [0xff80ab, 0xffd740], [0xb388ff, 0xffe082]].map((p) => p.map((c) => new THREE.Color(c)));
  const shots = Array.from({ length: SHOTS }, (_, i) => ({ t0: -i * 0.9 - 0.3, dur: 3.2, L: LAUNCH[i % LAUNCH.length], pal: PALS[i % PALS.length], h: 16, seed: i, n: -1 }));
  const dirs = Array.from({ length: PER }, (_, j) => {
    const y = 1 - (2 * (j + 0.5)) / PER;
    const r = Math.sqrt(1 - y * y);
    const a = j * 2.39996;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
  // 噴水：龍口噴出一條弧
  const WN = 70;
  const wa = pointsOf(WN);
  const waterCol = new THREE.Color(0xb3e5fc);
  for (let i = 0; i < WN; i++) wa.col.set([waterCol.r, waterCol.g, waterCol.b], i * 3);

  kit.build(scene, { name: 'dragonPlaza' }); // 唔郁嘅全部焊做一舊
  let t = 0;
  return {
    update(dt, time, camPos, away = false) {
      if (away || (camPos && Math.hypot(camPos.x - cx, camPos.z - cz) > 130)) {
        fw.pts.visible = wa.pts.visible = false;
        return;
      }
      fw.pts.visible = wa.pts.visible = true;
      t += dt;
      setLanterns(time);
      // 🎆
      let k = 0;
      for (const s of shots) {
        let age = t - s.t0;
        if (age > s.dur + 1.2) {
          s.t0 = t + Math.random() * 0.8;
          s.n++;
          s.pal = PALS[(s.seed + s.n * 3) % PALS.length];
          s.h = 13 + Math.random() * 8;
          s.dx = (Math.random() - 0.5) * 6;
          s.dz = (Math.random() - 0.5) * 6;
          age = t - s.t0;
        }
        const up = 1.0; // 火箭升 1 秒
        const L = s.L;
        const bx = L.x + (s.dx || 0);
        const bz = L.z + (s.dz || 0);
        for (let j = 0; j < 8; j++) { // 火箭 + 尾
          const i = k++;
          const a = age - j * 0.03;
          const on = age >= 0 && a > 0 && a < up;
          const e = Math.min(1, Math.max(0, a / up));
          const ease = 1 - (1 - e) * (1 - e);
          fw.pos.set([L.x + (bx - L.x) * ease, 1.6 + (s.h - 1.6) * ease, L.z + (bz - L.z) * ease], i * 3);
          fw.col.set([1, 0.85, 0.5], i * 3);
          fw.alpha[i] = on ? 0.9 * (1 - j / 8) : 0;
          fw.size[i] = 0.9 - j * 0.08;
        }
        const b = age - up;
        for (let j = 0; j < PER; j++) {
          const i = k++;
          const on = b > 0 && b < s.dur;
          const d = dirs[j];
          const sp = 7.5 * (1 - Math.exp(-b * 2.2)) / 2.2 * 2.2;
          const fall = b > 0 ? 0.9 * b * b : 0;
          fw.pos.set([bx + d.x * sp, s.h + d.y * sp - fall, bz + d.z * sp], i * 3);
          const c = s.pal[j % 2];
          fw.col.set([c.r, c.g, c.b], i * 3);
          const fade = on ? Math.min(1, b * 6) * Math.max(0, 1 - b / s.dur) : 0;
          fw.alpha[i] = fade;
          fw.size[i] = 1.1 + (j % 3) * 0.25;
        }
      }
      fw.dirty();
      // ⛲
      for (let i = 0; i < WN; i++) {
        const ph = (time * 0.7 + i / WN) % 1;
        const sx = Math.sin(i * 12.9898) * 0.08;
        wa.pos.set([FO.x + sx, 2.45 + ph * 1.2 - ph * ph * 2.3, FO.z + 0.85 + ph * 1.6], i * 3);
        wa.alpha[i] = 0.55 * (1 - ph * 0.6);
        wa.size[i] = 0.55 + ph * 0.4;
      }
      wa.dirty();
    },
  };
}
