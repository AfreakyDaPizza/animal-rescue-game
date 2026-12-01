// 🚂 HOLLY TRAIN 無限小遊戲 v2（Issue #25，小朋友 2026-11-29：「more fun and ENDLESS」）
// - 路軌會彎、會上落斜、入隧道、過橋，兩邊係雪林、木屋、雪人、燈柱、聖誕拱門
// - 3 條路軌：A／D 或者 ← →（手機：兩邊大 ◀ ▶ 掣）轉路軌，閃障礙物；越行越快（TRAIN_SPEED_UP）
// - 路上有飄浮拐杖糖（+TRAIN_PICKUP_CANES 🍭）同間中一粒 ❤️（補返一粒心）
// - 每隔一段（TRAIN_FIRST_VILLAGE、TRAIN_VILLAGE_GAP）到一條村 → 火車停站 → onVillage() 開交易面板（winterEvent.js）
//   → 「Keep riding」繼續（無限）或者「Go home」返 Hub
// - 撞到 = 冇咗 1 粒 ❤️（TRAIN_HEARTS），撞完有 1.6 秒保護；冇晒 = 返 Hub（賺咗嘅 🍭 照俾）
// 路軌係一條「中線」：每 1 米一個樣本（位置 + 方向），3 條路軌 = 中線左右 ±2.4 米
// 佈景一段段（CH 米）砌，行過咗就拆走；佈景用 instancing（松樹、石、木屋…）

import * as THREE from 'three';
import { save } from './state.js';
import {
  TRAIN_HEARTS, TRAIN_DODGE_CANES, TRAIN_PICKUP_CANES, TRAIN_START_SPEED, TRAIN_MAX_SPEED, TRAIN_SPEED_UP,
  TRAIN_FIRST_VILLAGE, TRAIN_VILLAGE_GAP, TRAIN_VILLAGES,
} from './data/winter.js';
import { addCanes } from './winterCurrency.js';
import { M, GLOW, add, box, rbox, cyl, sphere, seeded, mergeStatic, glowTexture, buildPresent, buildHollyTrain, buildTrainObstacle, snowman, wreath, GOLD } from './winterModels.js';
import { makeSign, THEMES } from './signs.js';

const $ = (id) => document.getElementById(id);
const PI = Math.PI;
const LANES = [-2.4, 0, 2.4];
const KINDS = ['snowman', 'log', 'ice', 'gifts', 'rock'];
const CH = 30; // 每段佈景幾長（米）
const AHEAD = 190; // 砌到前面幾遠
const fmtM = (m) => `${Math.floor(m).toLocaleString()} m`;

const CSS = `
#ht-hud { position: fixed; inset: 0; z-index: 25; pointer-events: none; font: 900 18px/1.2 "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif; color: #fff; text-shadow: 0 2px 3px rgba(0,0,0,0.6); }
#ht-hud[hidden] { display: none; }
#ht-hud .top { position: absolute; top: calc(14px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; width: max-content; max-width: 96vw; }
#ht-hud .top span { padding: 6px 14px; border-radius: 999px; background: linear-gradient(180deg, rgba(198,40,40,0.92), rgba(127,0,0,0.92)); border: 3px solid #ffd54f; white-space: nowrap; }
#ht-hud .top span.g { background: linear-gradient(180deg, rgba(46,125,50,0.92), rgba(13,60,18,0.92)); }
#ht-hud .top span.b { background: linear-gradient(180deg, rgba(21,101,192,0.92), rgba(13,52,110,0.92)); }
#ht-hud .vil { position: absolute; top: calc(64px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); width: min(440px, 86vw); text-align: center; font-size: 14px; }
#ht-hud .bar { position: relative; margin-top: 4px; height: 14px; border-radius: 8px; background: rgba(0,0,0,0.45); border: 2px solid #fff; overflow: hidden; }
#ht-hud .bar i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: repeating-linear-gradient(-45deg, #ff1744 0 10px, #ffffff 10px 20px); }
#ht-hud .big { position: absolute; top: 32%; left: 50%; transform: translate(-50%, -50%); font-size: clamp(30px, 6.5vw, 68px); text-align: center; white-space: nowrap; }
#ht-hud .big.pop { animation: ht-pop 0.6s cubic-bezier(.2,1.6,.4,1); }
@keyframes ht-pop { from { transform: translate(-50%, -50%) scale(0.3); } to { transform: translate(-50%, -50%) scale(1); } }
#ht-hud .big.fade { opacity: 0; transition: opacity 0.5s; }
#ht-hud .help { position: absolute; bottom: calc(22px + env(safe-area-inset-bottom, 0px)); left: 50%; transform: translateX(-50%); font-size: 15px; padding: 5px 14px; border-radius: 999px; background: rgba(0,0,0,0.45); white-space: nowrap; }
#ht-hud .btn { position: absolute; bottom: calc(24px + env(safe-area-inset-bottom, 0px)); width: 92px; height: 92px; border-radius: 50%; display: none; align-items: center; justify-content: center; font-size: 40px;
  background: radial-gradient(circle at 40% 35%, #ff5252, #b71c1c); border: 4px solid #fff; box-shadow: 0 5px 0 rgba(0,0,0,0.3); pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; }
#ht-hud .btn.l { left: calc(22px + env(safe-area-inset-left, 0px)); }
#ht-hud .btn.r { right: calc(22px + env(safe-area-inset-right, 0px)); background: radial-gradient(circle at 40% 35%, #66bb6a, #1b5e20); }
#ht-hud .btn:active { transform: scale(0.92); }
body.mobile #ht-hud .btn { display: flex; }
body.mobile #ht-hud .help { bottom: calc(130px + env(safe-area-inset-bottom, 0px)); font-size: 12px; }
#ht-hud .stop { position: absolute; left: 50%; bottom: calc(26px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: none; flex-direction: column; align-items: center; gap: 10px; pointer-events: auto; }
#ht-hud .stop.on { display: flex; }
#ht-hud:has(.stop.on) .help, #ht-hud:has(.stop.on) .btn { display: none !important; }
#ht-hud .stop .row { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
#ht-hud .stop button { font: 900 17px/1.1 "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif; padding: 11px 18px; border-radius: 999px; border: 3px solid #fff; color: #fff; cursor: pointer; box-shadow: 0 4px 0 rgba(0,0,0,0.35); }
#ht-hud .stop button.trade { background: linear-gradient(180deg, #ffca28, #ff8f00); color: #4e342e; border-color: #5d4037; }
#ht-hud .stop button.go { background: linear-gradient(180deg, #43a047, #1b5e20); }
#ht-hud .stop button.home { background: linear-gradient(180deg, #e53935, #8e0000); }
#ht-hud .stop b { font-size: clamp(22px, 4vw, 34px); }
#ht-hurt { position: fixed; inset: 0; z-index: 6; pointer-events: none; opacity: 0; transition: opacity 0.15s; background: radial-gradient(ellipse at center, rgba(255,0,0,0) 45%, rgba(255,40,0,0.45) 80%, rgba(140,0,0,0.8) 100%); }
body.in-holly-train #hotbar-wrap, body.in-holly-train #hud-stats, body.in-holly-train #hud-location, body.in-holly-train #hud-buttons, body.in-holly-train #side-buttons, body.in-holly-train #side-box, body.in-holly-train #hud-timer, body.in-holly-train #event-banner, body.in-holly-train #hud-help, body.in-holly-train #hud-prompt, body.in-holly-train #crosshair, body.in-holly-train #tutorial, body.in-holly-train #tutorial-arrow, body.in-holly-train #sightings, body.in-holly-train #boost-chips, body.in-holly-train #winter-banner { visibility: hidden !important; }
body.in-holly-train #touch-ui { display: none !important; } /* 手機：搖桿／JUMP／USE 會遮住 ◀ ▶（Issue #26） */
body.in-holly-train:has(#panel:not([hidden])) #ht-hud .stop, body.in-holly-train:has(#panel:not([hidden])) #ht-hud .help { visibility: hidden; }
`;

// ---------- 紋理 ----------
function canvasTex(n, draw, rep = true) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  draw(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.anisotropy = 8;
  return t;
}
const snowTex = () => canvasTex(64, (ctx) => {
  const r = seeded(3);
  for (let y = 0; y < 64; y += 4)
    for (let x = 0; x < 64; x += 4) {
      const l = 238 - r() * 14;
      ctx.fillStyle = `rgb(${l - 6},${l},${Math.min(255, l + 10)})`;
      ctx.fillRect(x, y, 4, 4);
    }
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 20; i++) ctx.fillRect(Math.floor(r() * 32) * 2, Math.floor(r() * 32) * 2, 2, 2);
});
const gravelTex = () => canvasTex(32, (ctx) => {
  const r = seeded(9);
  for (let y = 0; y < 32; y += 2)
    for (let x = 0; x < 32; x += 2) {
      const l = 110 + r() * 50;
      ctx.fillStyle = `rgb(${l},${l - 4},${l - 8})`;
      ctx.fillRect(x, y, 2, 2);
    }
});
const stoneTex = () => canvasTex(64, (ctx) => {
  ctx.fillStyle = '#4a4440';
  ctx.fillRect(0, 0, 64, 64);
  const r = seeded(21);
  for (let row = 0; row < 4; row++)
    for (let col = -1; col < 3; col++) {
      const l = 90 + r() * 40;
      ctx.fillStyle = `rgb(${l},${l - 6},${l - 12})`;
      ctx.fillRect(col * 32 + (row % 2 ? 16 : 0) + 2, row * 16 + 2, 28, 12);
    }
});
const plankTex = () => canvasTex(32, (ctx) => {
  const r = seeded(4);
  for (let i = 0; i < 4; i++) {
    const k = 0.8 + r() * 0.35;
    ctx.fillStyle = `rgb(${Math.round(120 * k)},${Math.round(80 * k)},${Math.round(48 * k)})`;
    ctx.fillRect(0, i * 8, 32, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(0, i * 8, 32, 1);
  }
});
const iceTex = () => canvasTex(64, (ctx) => {
  ctx.fillStyle = '#9fd8f5';
  ctx.fillRect(0, 0, 64, 64);
  const r = seeded(12);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(r() * 64, r() * 64);
    ctx.lineTo(r() * 64, r() * 64);
    ctx.stroke();
  }
});

// ---------- 模板（一組唔郁嘅嘢焊埋 → 用 instancing 擺好多個）----------
function template(build) {
  const g = new THREE.Group();
  build(g);
  mergeStatic(g);
  return g.children.filter((c) => c.isMesh).map((m) => {
    m.geometry.userData.shared = true; // 模板：拆佈景時唔好 dispose
    return { geometry: m.geometry, material: m.material, castShadow: m.castShadow };
  });
}
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
function placeInstances(parent, tpl, list) {
  if (!list.length) return;
  for (const part of tpl) {
    const im = new THREE.InstancedMesh(part.geometry, part.material, list.length);
    list.forEach(({ x, y, z, yaw = 0, s = 1 }, i) => {
      _q.setFromEuler(_e.set(0, yaw, 0));
      im.setMatrixAt(i, _m4.compose(_p.set(x, y, z), _q, _s.setScalar(s)));
    });
    im.castShadow = part.castShadow;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    parent.add(im);
  }
}
function pineTpl(g) {
  const dark = M(0x1d5a3a, { flatShading: true, roughness: 0.9 });
  const mid = M(0x26704a, { flatShading: true, roughness: 0.9 });
  const snowM = M(0xf4f9ff, { roughness: 0.9 });
  add(g, box(0.5, 1.4, 0.5), M(0x4a3426), 0, 0.7, 0, false);
  for (let k = 0; k < 4; k++) {
    const w = 2.8 - k * 0.6;
    const y = 1.4 + k * 1.05;
    add(g, box(w, 0.95, w), k % 2 ? mid : dark, 0, y + 0.45, 0, false).rotation.y = (k % 2) * PI / 4;
    add(g, box(w * 0.86, 0.22, w * 0.86), snowM, 0, y + 0.98, 0, false).rotation.y = (k % 2) * PI / 4;
  }
  add(g, box(0.5, 0.6, 0.5), snowM, 0, 1.4 + 4 * 1.05 + 0.2, 0, false);
}
function lightsPineTpl(g) {
  pineTpl(g);
  const cols = [0xff1744, 0xffd600, 0x00e676, 0x2979ff];
  for (let i = 0; i < 16; i++) {
    const a = i * 1.7;
    const y = 1.8 + (i / 16) * 3.6;
    const r = 1.4 - (i / 16) * 1.0;
    add(g, sphere(0.12, 6, 4), GLOW(cols[i % 4], 2.2), Math.cos(a) * r, y, Math.sin(a) * r, false);
  }
  add(g, new THREE.OctahedronGeometry(0.35, 0), GLOW(0xffd54f, 2.4), 0, 6.3, 0, false);
}
function rockTpl(g) {
  const stone = M(0x6b7787, { roughness: 0.95, flatShading: true });
  const r1 = add(g, new THREE.DodecahedronGeometry(1.1, 0), stone, 0, 0.6, 0);
  r1.scale.set(1.2, 0.8, 1);
  add(g, new THREE.DodecahedronGeometry(0.6, 0), stone, 0.9, 0.35, 0.4);
  const cap = add(g, new THREE.DodecahedronGeometry(0.95, 0), M(0xf4f9ff, { roughness: 0.9, flatShading: true }), 0, 1.05, 0, false);
  cap.scale.set(1.15, 0.32, 0.95);
}
function cabinTpl(g) {
  const log = M(0x7a4a2b, { roughness: 0.9 });
  const logD = M(0x5d3a1f, { roughness: 0.9 });
  const snowM = M(0xf4f9ff, { roughness: 0.9 });
  add(g, box(4.2, 2.6, 3.4), log, 0, 1.3, 0);
  for (let i = 0; i < 6; i++) add(g, box(4.3, 0.08, 3.5), logD, 0, 0.3 + i * 0.42, 0, false);
  for (const s of [-1, 1]) {
    const r = add(g, box(2.7, 0.22, 4.2), M(0x8d2a1f, { roughness: 0.8 }), s * 1.05, 3.25, 0);
    r.rotation.z = -s * 0.62;
    const sn = add(g, box(2.6, 0.2, 4.1), snowM, s * 1.02, 3.42, 0, false);
    sn.rotation.z = -s * 0.62;
  }
  add(g, box(0.6, 1.4, 0.6), M(0x8d8378), 1.2, 3.9, -0.8);
  add(g, box(0.7, 0.18, 0.7), snowM, 1.2, 4.65, -0.8, false);
  for (const z of [-1.71, 1.71]) {
    add(g, box(0.9, 0.8, 0.05), GLOW(0xffcf70, 1.4), -0.9, 1.5, z, false);
    add(g, box(0.9, 0.8, 0.05), GLOW(0xffcf70, 1.4), 0.9, 1.5, z, false);
    add(g, box(1.0, 0.1, 0.1), snowM, -0.9, 1.05, z * 1.02, false);
    add(g, box(1.0, 0.1, 0.1), snowM, 0.9, 1.05, z * 1.02, false);
  }
  add(g, box(0.9, 1.7, 0.06), M(0x3e2723), 0, 0.85, 1.72, false);
  wreath(g, 0, 2.05, 1.76, 0.24, 0);
}
function lampTpl(g) {
  add(g, box(0.16, 2.8, 0.16), M(0x2b2b2b), 0, 1.4, 0);
  add(g, box(0.5, 0.08, 0.5), M(0x2b2b2b), 0, 3.25, 0, false);
  add(g, rbox(0.42, 0.5, 0.42, 0.2), GLOW(0xffd27a, 1.8), 0, 2.95, 0, false);
  add(g, box(0.46, 0.08, 0.46), M(0xf4f9ff), 0, 3.32, 0, false);
  for (const s of [-1, 1]) add(g, box(0.24, 0.16, 0.06), M(0x1e7a3a), s * 0.12, 2.4, 0.09, false).rotation.z = s * 0.4;
  add(g, box(0.1, 0.1, 0.08), M(0xc62828), 0, 2.4, 0.1, false);
}
function snowmanTpl(g) {
  snowman(g, 0, 0, 1, 0, 0xb71c1c);
}
function presentsTpl(g) {
  [[0, 0, 0, 1.0, 0], [0.75, 0, 0.3, 0.7, 2], [0.2, 0.9, 0.1, 0.6, 4], [-0.7, 0, -0.2, 0.65, 5]].forEach(([x, y, z, s, i]) => {
    const p = buildPresent(i, s);
    p.position.set(x, y, z);
    p.rotation.y = i * 0.6;
    g.add(p);
  });
}
function wallLampTpl(g) {
  add(g, box(0.12, 0.5, 0.3), M(0x2b2b2b), 0, 0, 0, false);
  add(g, rbox(0.3, 0.36, 0.3, 0.2), GLOW(0xffcf70, 2.2), 0, -0.05, 0, false);
}
function sleeperTpl(g) {
  add(g, box(1.7, 0.12, 0.3), M(0x5a3b22, { roughness: 0.9 }), 0, 0, 0, false);
}
function railPostTpl(g) {
  add(g, box(0.14, 1.1, 0.14), M(0x6d4c41), 0, 0.55, 0, false);
  add(g, box(0.2, 0.08, 0.2), M(0xf4f9ff), 0, 1.12, 0, false);
}
function pierTpl(g) {
  // 木橋墩（1 米高；用 scale y 拉長）
  const wood = M(0x5d3a1f, { roughness: 0.9 });
  for (const s of [-1, 1]) add(g, box(0.5, 1, 0.5), wood, s * 3.6, -0.5, 0, false);
  for (const s of [-1, 1]) {
    const b = add(g, box(0.18, 1.2, 0.18), wood, s * 1.8, -0.5, 0, false);
    b.rotation.z = s * 0.9;
  }
}
// 🍭 飄浮拐杖糖（收集）
function caneTpl(g) {
  const red = M(0xe53935, { roughness: 0.4, emissive: 0x5d0000, emissiveIntensity: 0.4 });
  const white = M(0xffffff, { roughness: 0.4, emissive: 0x666666, emissiveIntensity: 0.4 });
  for (let k = 0; k < 6; k++) add(g, cyl(0.11, 0.11, 0.2, 8), k % 2 ? white : red, 0, k * 0.2, 0, false);
  [[0.08, 1.22], [0.24, 1.36], [0.42, 1.34], [0.52, 1.18]].forEach(([x, y], i) => add(g, sphere(0.12, 8, 6), i % 2 ? white : red, x, y, 0, false));
}
function heartTpl(g) {
  const m = GLOW(0xff1744, 1.4);
  for (const s of [-1, 1]) add(g, sphere(0.3, 12, 10), m, s * 0.22, 0.2, 0, false);
  const c = add(g, new THREE.ConeGeometry(0.45, 0.6, 12), m, 0, -0.2, 0, false);
  c.rotation.x = PI;
}

// ---------- 掃一個截面沿住路軌（ribbon／管）----------
// profile = [[lat, up], ...]；sFrom..sTo，每 step 米一圈；hAt(s, lat) = 額外高度（例如峽谷）
function sweep(track, profile, sFrom, sTo, step, { uvU = 4, uvV = 4, hAt = null } = {}) {
  const rings = [];
  for (let s = sFrom; s <= sTo + 1e-6; s += step) rings.push(Math.min(s, sTo));
  if (rings[rings.length - 1] < sTo) rings.push(sTo);
  const n = profile.length;
  const pos = new Float32Array(rings.length * n * 3);
  const uv = new Float32Array(rings.length * n * 2);
  const f = { x: 0, y: 0, z: 0, rx: 0, rz: 0 };
  const plen = [0];
  for (let j = 1; j < n; j++) plen.push(plen[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  rings.forEach((s, i) => {
    track.frame(s, f);
    profile.forEach(([lat, up], j) => {
      const k = (i * n + j) * 3;
      const extra = hAt ? hAt(s, lat) : 0;
      pos[k] = f.x + f.rx * lat;
      pos[k + 1] = f.y + up + extra;
      pos[k + 2] = f.z + f.rz * lat;
      uv[(i * n + j) * 2] = plen[j] / uvU;
      uv[(i * n + j) * 2 + 1] = s / uvV;
    });
  });
  const idx = [];
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------- 路軌（中線）生成 ----------
function createTrack(seed) {
  const rand = seeded(seed);
  const T = { x: [0], y: [0], z: [0], yaw: [0], type: ['straight'], segs: [], villageStops: [], yawNow: 0, hNow: 0 };
  let nextVillage = TRAIN_FIRST_VILLAGE;
  let gapAdd = 0;
  let lastType = 'straight';
  function push(type, len, turn, climb) {
    const start = T.x.length - 1;
    const yaw0 = T.yawNow;
    const h0 = T.hNow;
    const seg = { type, start, len, turn, climb, end: start + len };
    for (let m = 1; m <= len; m++) {
      const u = m / len;
      const e = (1 - Math.cos(PI * u)) / 2;
      const yaw = yaw0 + turn * e;
      const i = T.x.length;
      T.x.push(T.x[i - 1] - Math.sin(yaw));
      T.z.push(T.z[i - 1] - Math.cos(yaw));
      T.y.push(h0 + climb * e);
      T.yaw.push(yaw);
      T.type.push(type);
    }
    T.yawNow = yaw0 + turn;
    T.hNow = h0 + climb;
    T.segs.push(seg);
    lastType = type;
    return seg;
  }
  function next() {
    const at = T.x.length - 1;
    if (at < 60) return push('straight', 60, 0, 0);
    // 🏘️ 就到村：直路 + 平路
    if (at + 140 >= nextVillage) {
      if (at < nextVillage - 70) return push('straight', nextVillage - 70 - at, 0, 0);
      const seg = push('village', 140, 0, 0);
      seg.stop = seg.start + 70;
      T.villageStops.push(seg.stop);
      gapAdd += 150;
      nextVillage = seg.stop + TRAIN_VILLAGE_GAP + gapAdd;
      return seg;
    }
    const r = rand();
    const sign = rand() < 0.5 ? -1 : 1;
    if (r < 0.14 && lastType !== 'tunnel' && lastType !== 'bridge') {
      push('straight', 12, 0, 0);
      return push('tunnel', 54 + Math.floor(rand() * 26), 0, 0);
    }
    if (r < 0.26 && lastType !== 'bridge' && lastType !== 'tunnel') {
      push('straight', 10, 0, 0);
      return push('bridge', 40 + Math.floor(rand() * 14), 0, 0);
    }
    if (r < 0.5) {
      // ⛰️ 上落斜（間中帶少少彎）
      let climb = (4 + rand() * 5) * (rand() < 0.5 ? -1 : 1);
      if (T.hNow + climb > 14 || T.hNow + climb < -6) climb = -climb;
      return push('hill', 70 + Math.floor(rand() * 40), (rand() - 0.5) * 0.6, climb);
    }
    if (r < 0.85) return push('curve', 70 + Math.floor(rand() * 50), sign * (0.6 + rand() * 0.7), 0);
    return push('straight', 30 + Math.floor(rand() * 40), 0, 0);
  }
  T.ensure = (s) => {
    while (T.x.length - 1 < s) next();
  };
  // 第 s 米：位置 + 右手方向（rx, rz）+ 方向（yaw）
  T.frame = (s, out) => {
    T.ensure(s + 2);
    const i = Math.max(0, Math.floor(s));
    const f = s - i;
    const a = i;
    const b = Math.min(i + 1, T.x.length - 1);
    out.x = T.x[a] + (T.x[b] - T.x[a]) * f;
    out.y = T.y[a] + (T.y[b] - T.y[a]) * f;
    out.z = T.z[a] + (T.z[b] - T.z[a]) * f;
    const yaw = T.yaw[a] + (T.yaw[b] - T.yaw[a]) * f;
    out.yaw = yaw;
    out.rx = Math.cos(yaw);
    out.rz = -Math.sin(yaw);
    out.slope = T.y[b] - T.y[a];
    return out;
  };
  T.typeAt = (s) => {
    T.ensure(s + 2);
    return T.type[Math.max(0, Math.min(T.type.length - 1, Math.round(s)))];
  };
  T.segAt = (s) => T.segs.find((g) => s >= g.start && s < g.end) || null;
  // 橋：峽谷有幾深（兩頭慢慢變深）
  T.ravine = (s) => {
    const g = T.segAt(s);
    if (!g || g.type !== 'bridge') return 0;
    const u = (s - g.start) / g.len;
    return 9 * Math.min(1, Math.min(u, 1 - u) * 6);
  };
  return T;
}

// =====================================================================
export function createHollyTrainGame({ play = () => {}, popup = () => {}, announce = () => {}, onVillage = () => {}, onFinish = () => {} } = {}) {
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  const hud = document.createElement('div');
  hud.id = 'ht-hud';
  hud.hidden = true;
  hud.innerHTML = `<div class="top"><span class="hearts"></span><span class="b dist"></span><span class="g canes"></span></div>
    <div class="vil"><div class="vtxt"></div><div class="bar"><i></i></div></div><div class="big"></div>
    <div class="help">⬅️ <b>A</b> / <b>D</b> ➡️ (or arrow keys) to switch tracks - dodge everything, grab the 🍭!</div><div class="btn l">◀</div><div class="btn r">▶</div>
    <div class="stop"><b class="vname"></b><div class="row"><button class="trade">🛍️ Trade (T)</button><button class="go">🚂 Keep riding (Space)</button><button class="home">🏠 Go home (H)</button></div></div>`;
  document.body.appendChild(hud);
  const hurt = document.createElement('div');
  hurt.id = 'ht-hurt';
  document.body.appendChild(hurt);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa9cdf0);
  scene.fog = new THREE.Fog(0xd6e6f5, 60, 175);
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x8fa3b8, 1.7));
  const sun = new THREE.DirectionalLight(0xfff3e0, 2.1);
  scene.add(sun);
  scene.add(sun.target);
  const view = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 500);
  window.addEventListener('resize', () => {
    view.aspect = window.innerWidth / window.innerHeight;
    view.updateProjectionMatrix();
  });
  const world = new THREE.Group();
  scene.add(world);

  // 物料（共用）
  const MAT = {
    snow: new THREE.MeshStandardMaterial({ map: snowTex(), roughness: 0.95 }),
    gravel: new THREE.MeshStandardMaterial({ map: gravelTex(), roughness: 1 }),
    rail: M(0xb0bec5, { metalness: 0.7, roughness: 0.3 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: 0.95, side: THREE.DoubleSide }),
    plank: new THREE.MeshStandardMaterial({ map: plankTex(), roughness: 0.9 }),
    ice: new THREE.MeshStandardMaterial({ map: iceTex(), roughness: 0.15, metalness: 0.1, emissive: 0x29b6f6, emissiveIntensity: 0.15 }),
    rock: M(0x7d8590, { roughness: 1, flatShading: true }),
    rockSnow: M(0xf4f9ff, { roughness: 0.9, flatShading: true }),
  };
  let TPL = null;
  const tpls = () =>
    (TPL ??= {
      pine: template(pineTpl), lightsPine: template(lightsPineTpl), rock: template(rockTpl), cabin: template(cabinTpl), lamp: template(lampTpl),
      snowman: template(snowmanTpl), presents: template(presentsTpl), wallLamp: template(wallLampTpl), sleeper: template(sleeperTpl),
      railPost: template(railPostTpl), pier: template(pierTpl), cane: template(caneTpl), heart: template(heartTpl),
    });

  // 落雪（跟住鏡頭）
  const SNOW_N = 700;
  const snowPos = new Float32Array(SNOW_N * 3);
  for (let i = 0; i < SNOW_N; i++) snowPos.set([(Math.random() - 0.5) * 70, Math.random() * 28, (Math.random() - 0.5) * 70], i * 3);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.2, transparent: true, opacity: 0.9, depthWrite: false }));
  snowPts.frustumCulled = false;
  scene.add(snowPts);
  // 遠山（跟住鏡頭）
  const far = new THREE.Group();
  {
    const mtn = M(0xdbe7f5, { roughness: 1, flatShading: true });
    const mtnD = M(0xa9bcd4, { roughness: 1, flatShading: true });
    const r = seeded(77);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * PI * 2;
      const s = 40 + r() * 50;
      const m = add(far, new THREE.ConeGeometry(s, s * (0.7 + r() * 0.5), 6), i % 3 ? mtn : mtnD, Math.cos(a) * 300, s * 0.25 - 12, Math.sin(a) * 300, false);
      m.rotation.y = r() * PI;
    }
    mergeStatic(far);
    scene.add(far);
  }
  // 蒸氣
  const puffMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
  const puffs = Array.from({ length: 30 }, () => {
    const sp = new THREE.Sprite(puffMat.clone());
    sp.visible = false;
    scene.add(sp);
    return { sp, life: 0, max: 1, v: new THREE.Vector3(), size: 1 };
  });
  let puffI = 0;
  const puff = (p, big = 1) => {
    const P = puffs[puffI++ % puffs.length];
    P.sp.position.copy(p);
    P.life = 0;
    P.max = 1.1 + Math.random() * 0.6;
    P.v.set((Math.random() - 0.5) * 0.8, 2 + Math.random(), (Math.random() - 0.5) * 0.8);
    P.size = 1.0 * big;
    P.sp.visible = true;
  };

  const G = {
    active: false, phase: 'idle', t: 0, s: 0, speed: 0, lane: 1, x: 0, hearts: TRAIN_HEARTS, canes: 0, banked: 0, dist: 0,
    obstacles: [], pickups: [], chunks: [], builtTo: 0, nextRow: 0, inv: 0, shake: 0, cars: null, train: null, track: null,
    village: 0, villagesVisited: 0, stopS: 0, rideId: 0, latHist: [], camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), dodged: 0,
  };

  // ---------- 佈景一段段砌 ----------
  const F = { x: 0, y: 0, z: 0, rx: 0, rz: 0, yaw: 0, slope: 0 };
  const F2 = { x: 0, y: 0, z: 0, rx: 0, rz: 0, yaw: 0, slope: 0 };
  const at = (s, lat, up = 0, out = {}) => {
    G.track.frame(s, F);
    out.x = F.x + F.rx * lat;
    out.y = F.y + up;
    out.z = F.z + F.rz * lat;
    out.yaw = F.yaw;
    return out;
  };
  const GROUND = [[-90, 7], [-34, 1.6], [-16, 0], [-11, 0], [-6, 0], [6, 0], [11, 0], [16, 0], [34, 1.6], [90, 7]];
  function buildChunk(a) {
    const T = G.track;
    const b = a + CH;
    T.ensure(b + 5);
    const g = new THREE.Group();
    const r = seeded(9137 + a * 7 + G.rideId * 13);
    const tp = tpls();
    // 雪地（橋：中間變峽谷）
    const hAt = (s, lat) => {
      const d = T.ravine(s);
      if (!d) return -0.06;
      const al = Math.abs(lat);
      return al <= 11 ? -d : -0.06;
    };
    g.add(new THREE.Mesh(sweep(T, GROUND, a, b, 2, { uvU: 6, uvV: 6, hAt }), MAT.snow));
    const segTypes = new Set();
    for (let s = a; s <= b; s += 5) segTypes.add(T.typeAt(s));
    const bridgeHere = segTypes.has('bridge');
    // 路基（碎石）或者橋面（木板）
    const isBridge = (s) => T.typeAt(s) === 'bridge';
    // 逐米分開：路基同橋面
    let s0 = a;
    while (s0 < b) {
      const br = isBridge(s0);
      let s1 = s0;
      while (s1 < b && isBridge(s1) === br) s1 += 1;
      s1 = Math.min(b, s1);
      if (s1 > s0) {
        if (br) {
          g.add(new THREE.Mesh(sweep(T, [[-5.4, -0.45], [-5.4, 0.08], [5.4, 0.08], [5.4, -0.45]], s0, s1, 1, { uvU: 2, uvV: 2 }), MAT.plank));
          g.add(new THREE.Mesh(sweep(T, [[-5.25, 1.0], [-5.25, 1.16], [-5.05, 1.16], [-5.05, 1.0]], s0, s1, 1), M(0x6d4c41)));
          g.add(new THREE.Mesh(sweep(T, [[5.05, 1.0], [5.05, 1.16], [5.25, 1.16], [5.25, 1.0]], s0, s1, 1), M(0x6d4c41)));
        } else g.add(new THREE.Mesh(sweep(T, [[-4.8, -0.05], [-4.3, 0.12], [4.3, 0.12], [4.8, -0.05]], s0, s1, 2, { uvU: 2, uvV: 2 }), MAT.gravel));
      }
      s0 = s1 === s0 ? s0 + 1 : s1;
    }
    // 6 條路軌
    for (const lx of LANES) for (const o of [-0.6, 0.6]) g.add(new THREE.Mesh(sweep(T, [[lx + o - 0.06, 0.18], [lx + o - 0.06, 0.32], [lx + o + 0.06, 0.32], [lx + o + 0.06, 0.18]], a, b, 2), MAT.rail));
    // 枕木
    const sl = [];
    for (let s = Math.ceil(a); s < b; s += 0.9) for (const lx of LANES) sl.push({ ...at(s, lx, 0.17) });
    placeInstances(g, tp.sleeper, sl);
    // 橋：欄杆柱 + 橋墩 + 冰河
    if (bridgeHere) {
      const posts = [];
      const piers = [];
      for (let s = Math.ceil(a); s < b; s += 2) if (isBridge(s)) for (const lx of [-5.15, 5.15]) posts.push(at(s, lx, 0));
      for (let s = Math.ceil(a / 6) * 6; s < b; s += 6) {
        const d = T.ravine(s);
        if (isBridge(s) && d > 1) {
          const p = at(s, 0, -0.45);
          piers.push(p);
          const pier = new THREE.Group();
          for (const part of tp.pier) pier.add(new THREE.Mesh(part.geometry, part.material));
          pier.position.set(p.x, p.y, p.z);
          pier.rotation.y = p.yaw;
          pier.scale.set(1, d, 1);
          g.add(pier);
        }
      }
      placeInstances(g, tp.railPost, posts);
      g.add(new THREE.Mesh(sweep(T, [[-11, 0], [11, 0]], a, b, 2, { uvU: 6, uvV: 6, hAt: (s) => (T.ravine(s) ? -T.ravine(s) + 0.1 : -5) }), MAT.ice));
    }
    // 隧道
    if (segTypes.has('tunnel')) {
      const seg = T.segs.find((sg) => sg.type === 'tunnel' && sg.end > a && sg.start < b);
      const ta = Math.max(a, seg.start);
      const tb = Math.min(b, seg.end);
      const arch = [[5.4, -0.1], [5.4, 4.2], [4.4, 5.8], [2.4, 6.7], [0, 7.0], [-2.4, 6.7], [-4.4, 5.8], [-5.4, 4.2], [-5.4, -0.1]];
      g.add(new THREE.Mesh(sweep(T, arch, ta, tb, 2, { uvU: 3, uvV: 3 }), MAT.stone));
      const lamps = [];
      for (let s = Math.ceil(ta / 8) * 8; s < tb; s += 8) for (const lx of [-5.25, 5.25]) lamps.push(at(s, lx, 3.6));
      placeInstances(g, tp.wallLamp, lamps);
      // 入口／出口：一層層嘅雪山石壁（有拱門窿）+ 每層頂有雪 + 花環 + 燈
      const rockCols = [0x7d8590, 0x6f7782, 0x8a929c, 0x757d88].map((c) => M(c, { roughness: 1, flatShading: true }));
      for (const ps of [seg.start, seg.end]) {
        if (ps < a || ps >= b) continue;
        const entry = ps === seg.start;
        const p = at(ps, 0, 0);
        const wall = new THREE.Group();
        wall.position.set(p.x, p.y, p.z);
        wall.rotation.y = p.yaw;
        g.add(wall);
        const rr = seeded(Math.floor(ps) * 3 + 1);
        const zOut = entry ? 1 : -1; // 外面（鏡頭嗰邊）
        // 一級級：越高越窄、越後（山嘅樣）
        const steps = [[64, 7.6, 0], [50, 5.0, 2.6], [36, 4.4, 5.6], [22, 4.0, 8.8], [10, 3.2, 12]];
        let y = 0;
        steps.forEach(([w, h, back], i) => {
          const z = -zOut * back;
          if (i === 0) {
            // 第一級：中間留拱門窿（闊 10.8、高 7.2）
            add(wall, box((w - 10.8) / 2, h, 3), rockCols[0], -(w + 10.8) / 4, h / 2, z);
            add(wall, box((w - 10.8) / 2, h, 3), rockCols[1], (w + 10.8) / 4, h / 2, z);
            add(wall, box(10.8, 0.6, 3), rockCols[2], 0, h - 0.3, z);
          } else add(wall, box(w, h, 3.4), rockCols[i % 4], (rr() - 0.5) * 3, y + h / 2, z);
          // 每級頂有雪（凸出少少）+ 幾嚿石仔
          add(wall, rbox(w + 0.6, 0.55, 3.9, 0.4), MAT.rockSnow, i ? (rr() - 0.5) * 3 : 0, y + h + 0.15, z, false);
          for (let k = 0; k < 3; k++) {
            const rk = add(wall, new THREE.DodecahedronGeometry(1 + rr() * 1.2, 0), rockCols[(k + i) % 4], (rr() - 0.5) * w * 0.9, y + h * (0.3 + rr() * 0.5), z + zOut * 1.8, true);
            if (i === 0 && Math.abs(rk.position.x) < 8) rk.position.x += Math.sign(rk.position.x || 1) * 8;
          }
          y += h;
        });
        // 石拱門框（深色）+ 頂嘅雪 + 花環 + 兩盞燈
        const fr = M(0x5f574f, { roughness: 0.9 });
        for (const sx of [-1, 1]) {
          add(wall, box(1.1, 7.4, 3.3), fr, sx * 5.95, 3.7, 0);
          add(wall, rbox(0.5, 0.6, 0.5, 0.2), GLOW(0xffd27a, 2), sx * 4.9, 5.6, zOut * 1.7, false);
        }
        add(wall, box(13, 1.1, 3.3), fr, 0, 7.6, 0);
        wreath(wall, 0, 7.6, zOut * 1.75, 0.85, entry ? 0 : PI);
        // 拱門頂一串彩燈
        const cols = [0xff1744, 0xffd600, 0x00e676, 0x2979ff];
        for (let i = 0; i < 12; i++) add(wall, sphere(0.15, 6, 4), GLOW(cols[i % 4], 2.2), -5.2 + i * 0.95, 7.0 - Math.sin((i / 11) * PI) * 0.4, zOut * 1.75, false);
      }
      // 隧道頂上面：一條雪山脊（由入口一直去到出口）
      if (seg.start >= a && seg.start < b) {
        const mid = at((seg.start + seg.end) / 2, 0, 0);
        const half = (seg.end - seg.start) / 2;
        const ridge = new THREE.Group();
        ridge.position.set(mid.x, mid.y, mid.z);
        ridge.rotation.y = mid.yaw;
        g.add(ridge);
        // 唔好有面橫過隧道入面：兩邊 + 頂分開砌
        for (const sx of [-1, 1]) add(ridge, box(18.4, 14, half * 2 - 6), MAT.rock, sx * 14.8, 7, 0, false);
        add(ridge, box(48, 6.6, half * 2 - 6), MAT.rock, 0, 10.7, 0, false);
        add(ridge, box(30, 6, half * 2 - 10), MAT.rock, 0, 16.5, 0, false);
        add(ridge, box(14, 4, half * 2 - 14), MAT.rock, 0, 21, 0, false);
        add(ridge, rbox(31, 0.8, half * 2 - 9, 0.3), MAT.rockSnow, 0, 19.7, 0, false);
        add(ridge, rbox(15, 0.8, half * 2 - 13, 0.3), MAT.rockSnow, 0, 23.2, 0, false);
        add(ridge, rbox(49, 0.8, half * 2 - 5, 0.3), MAT.rockSnow, 0, 14.2, 0, false);
      }
    }
    // 🏘️ 村莊
    if (segTypes.has('village')) buildVillageBits(g, a, b);
    // 兩邊佈景（唔喺隧道／峽谷／村莊）
    const pines = [];
    const lpines = [];
    const rocks = [];
    const cabins = [];
    const lamps = [];
    const snowmen = [];
    const gifts = [];
    for (let i = 0; i < 26; i++) {
      const s = a + r() * CH;
      const side = r() < 0.5 ? -1 : 1;
      const tpe = T.typeAt(s);
      if (tpe === 'tunnel' || tpe === 'village') continue;
      const minLat = T.ravine(s) ? 17 : 8;
      const lat = side * (minLat + r() * 36);
      const p = at(s, lat, 0);
      p.y += Math.abs(lat) > 16 ? ((Math.abs(lat) - 16) / 18) * 1.6 : 0;
      p.s = 0.8 + r() * 0.9;
      p.yaw = r() * PI * 2;
      (r() < 0.06 ? lpines : pines).push(p);
    }
    for (let i = 0; i < 4; i++) {
      const s = a + r() * CH;
      const tpe = T.typeAt(s);
      if (tpe === 'tunnel' || tpe === 'village' || T.ravine(s)) continue;
      const lat = (r() < 0.5 ? -1 : 1) * (6.5 + r() * 10);
      const p = at(s, lat, 0);
      p.s = 0.6 + r() * 0.8;
      p.yaw = r() * PI * 2;
      rocks.push(p);
    }
    if (r() < 0.3) {
      const s = a + r() * CH;
      if (!['tunnel', 'village'].includes(T.typeAt(s)) && !T.ravine(s)) {
        const side = r() < 0.5 ? -1 : 1;
        const p = at(s, side * (13 + r() * 8), 0);
        p.yaw = F.yaw + (side > 0 ? -PI / 2 : PI / 2) + (r() - 0.5) * 0.4;
        cabins.push(p);
        if (r() < 0.6) {
          const q = at(s + 4, side * (9.5 + r() * 2), 0);
          q.yaw = F.yaw + (side > 0 ? PI / 2 : -PI / 2);
          q.s = 0.8;
          snowmen.push(q);
        }
        if (r() < 0.6) gifts.push({ ...at(s - 3, side * 10.5, 0), s: 0.9 });
      }
    }
    // 燈柱：每 30 米一對（直路／彎路）
    for (let s = Math.ceil(a / 30) * 30; s < b; s += 30) {
      const tpe = T.typeAt(s);
      if (tpe === 'tunnel' || tpe === 'bridge' || tpe === 'village') continue;
      for (const side of [-1, 1]) lamps.push(at(s, side * 5.6, 0));
    }
    placeInstances(g, tp.pine, pines);
    placeInstances(g, tp.lightsPine, lpines);
    placeInstances(g, tp.rock, rocks);
    placeInstances(g, tp.cabin, cabins);
    placeInstances(g, tp.lamp, lamps);
    placeInstances(g, tp.snowman, snowmen);
    placeInstances(g, tp.presents, gifts);
    // 🎄 間中一個聖誕拱門（紅白柱 + 綠花環 + 彩燈）跨過路軌
    if (r() < 0.12) {
      const s = a + CH / 2;
      const tpe = T.typeAt(s);
      if (tpe === 'straight' || tpe === 'curve' || tpe === 'hill') g.add(festiveArch(at(s, 0, 0)));
    }
    world.add(g);
    return { a, b, g };
  }
  function festiveArch(p) {
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.yaw;
    const red = M(0xe53935, { roughness: 0.5 });
    const white = M(0xfafafa, { roughness: 0.5 });
    for (const sx of [-1, 1]) for (let k = 0; k < 14; k++) add(g, box(0.5, 0.5, 0.5), k % 2 ? white : red, sx * 5.6, 0.25 + k * 0.5, 0).rotation.y = k * 0.3;
    add(g, box(12, 0.7, 0.7), M(0x1e6b35, { roughness: 0.9 }), 0, 7.2, 0);
    const cols = [0xff1744, 0xffd600, 0x00e676, 0x2979ff];
    for (let i = 0; i < 18; i++) add(g, sphere(0.14, 6, 4), GLOW(cols[i % 4], 2.2), -5.4 + i * 0.64, 6.8, -0.4, false);
    wreath(g, 0, 7.2, -0.45, 0.6, PI);
    mergeStatic(g);
    return g;
  }
  function buildVillageBits(g, a, b) {
    const T = G.track;
    const seg = T.segs.find((sg) => sg.type === 'village' && sg.end > a && sg.start < b);
    if (!seg) return;
    const idx = T.villageStops.indexOf(seg.stop);
    const name = TRAIN_VILLAGES[idx % TRAIN_VILLAGES.length];
    const r = seeded(500 + idx * 31);
    const tp = tpls();
    // 月台（右邊），燈柱，雪人，禮物
    const pa = Math.max(a, seg.stop - 24);
    const pb = Math.min(b, seg.stop + 18);
    if (pb > pa) {
      g.add(new THREE.Mesh(sweep(T, [[4.3, 0], [4.3, 0.55], [9.5, 0.55], [9.5, 0]], pa, pb, 2, { uvU: 2, uvV: 2 }), MAT.plank));
      g.add(new THREE.Mesh(sweep(T, [[4.25, 0.56], [4.25, 0.6], [4.6, 0.6], [4.6, 0.56]], pa, pb, 2), M(0xffd600)));
    }
    const lamps = [];
    const houses = [];
    const pines = [];
    for (let s = Math.ceil(a / 10) * 10; s < b; s += 10) {
      if (s < seg.start || s > seg.end) continue;
      if (s > seg.stop - 24 && s < seg.stop + 18) lamps.push(at(s, 8.8, 0.55));
      else lamps.push(at(s, 5.6, 0));
      lamps.push(at(s, -5.6, 0));
    }
    for (let s = Math.ceil(a / 14) * 14; s < b; s += 14) {
      if (s < seg.start + 6 || s > seg.end - 6) continue;
      for (const side of [-1, 1]) {
        const p = at(s + (r() - 0.5) * 3, side * (15 + r() * 5), 0);
        p.yaw = F.yaw + (side > 0 ? -PI / 2 : PI / 2);
        houses.push(p);
        if (r() < 0.6) pines.push({ ...at(s + 6, side * (12 + r() * 3), 0), s: 0.9 });
      }
    }
    placeInstances(g, tp.lamp, lamps);
    placeInstances(g, tp.cabin, houses);
    placeInstances(g, tp.lightsPine, pines);
    // 大拱門 + 村名（喺停站位前面），大聖誕樹（月台後面）
    if (seg.stop + 16 >= a && seg.stop + 16 < b) {
      const p = at(seg.stop + 16, 0, 0);
      const arch = festiveArch(p);
      g.add(arch);
      const sign = makeSign([{ text: `🏘️ ${name}`, size: 0.5 }], 8, 1.3, THEMES.red);
      sign.position.set(p.x + Math.sin(p.yaw) * 0.5, p.y + 8.4, p.z + Math.cos(p.yaw) * 0.5);
      sign.rotation.y = p.yaw;
      g.add(sign);
    }
    if (seg.stop >= a && seg.stop < b) {
      const p = at(seg.stop + 4, 13.5, 0);
      const tree = new THREE.Group();
      tree.position.set(p.x, p.y, p.z);
      tree.scale.setScalar(1.8);
      for (const part of tp.lightsPine) tree.add(new THREE.Mesh(part.geometry, part.material));
      g.add(tree);
      const q = at(seg.stop - 6, 7.5, 0.55);
      const stall = new THREE.Group();
      stall.position.set(q.x, q.y, q.z);
      stall.rotation.y = q.yaw - PI / 2;
      g.add(stall);
      add(stall, box(2.4, 1.0, 1.2), M(0x6d4c41), 0, 0.5, 0);
      for (let i = 0; i < 6; i++) add(stall, box(0.4, 0.12, 2.6), i % 2 ? M(0xfafafa) : M(0xe53935), -1 + i * 0.4, 2.3, 0, false).rotation.x = 0.25;
      for (const sx of [-1, 1]) add(stall, box(0.12, 2.2, 0.12), M(0x5d3a1f), sx * 1.1, 1.1, -0.5);
      const gp = buildPresent(1, 0.5);
      gp.position.set(0.5, 1.0, 0);
      stall.add(gp);
      const sign = makeSign([{ text: '🛍️ TRADE', size: 0.5 }], 2.4, 0.6, THEMES.green);
      sign.position.set(0, 2.85, 0.05);
      sign.rotation.x = 0;
      stall.add(sign);
    }
  }

  // ---------- 火車 ----------
  function setupTrain() {
    if (G.train) return;
    G.train = buildHollyTrain();
    G.cars = G.train.userData.cars;
    for (const c of G.cars) {
      c.g.removeFromParent();
      world.add(c.g);
    }
  }
  const latAt = (s) => {
    // 舊位：火車頭行過嗰陣嘅左右位置（後面卡車跟住，好似蛇咁轉路軌）
    const h = G.latHist;
    for (let i = h.length - 1; i >= 0; i--) if (h[i][0] <= s) return h[i][1];
    return h.length ? h[0][1] : G.x;
  };
  const pf = {};
  const pr = {};
  function placeTrain(time) {
    for (const c of G.cars) {
      const sF = G.s - c.front;
      const sR = sF - c.len;
      at(sF, latAt(sF), 0.34, pf);
      at(sR, latAt(sR), 0.34, pr);
      c.g.position.set(pf.x, pf.y, pf.z);
      const dx = pf.x - pr.x;
      const dz = pf.z - pr.z;
      c.g.rotation.set(Math.atan2(pf.y - pr.y, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0, 'YXZ');
    }
    G.train.userData.animate?.(time, G.speed);
  }

  // ---------- 障礙物 + 收集 ----------
  function spawnRow(s) {
    const T = G.track;
    const tpe = T.typeAt(s);
    const two = tpe !== 'tunnel' && Math.random() < Math.min(0.5, 0.15 + G.dist / 6000);
    const free = Math.floor(Math.random() * 3);
    const lanes = two ? [0, 1, 2].filter((l) => l !== free) : [Math.floor(Math.random() * 3)];
    for (const l of lanes) {
      const kind = KINDS[Math.floor(Math.random() * KINDS.length)];
      const g = buildTrainObstacle(kind);
      const p = at(s, LANES[l], 0.05);
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = p.yaw + (Math.random() - 0.5) * 0.3;
      world.add(g);
      G.obstacles.push({ g, lane: l, s, hit: false, passed: false, row: s });
    }
    // 🍭 一行拐杖糖喺冇嘢嘅路軌（間中一粒 ❤️）
    const freeLanes = [0, 1, 2].filter((l) => !lanes.includes(l));
    if (freeLanes.length && Math.random() < 0.55) {
      const l = freeLanes[Math.floor(Math.random() * freeLanes.length)];
      const heart = G.hearts < TRAIN_HEARTS && Math.random() < 0.12;
      const n = heart ? 1 : 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) addPickup(s + 8 + i * 3.2, l, heart ? 'heart' : 'cane');
    }
  }
  function addPickup(s, lane, kind) {
    const tp = tpls();
    const g = new THREE.Group();
    for (const part of tp[kind]) g.add(new THREE.Mesh(part.geometry, part.material));
    const p = at(s, LANES[lane], kind === 'heart' ? 1.6 : 0.9);
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.yaw;
    g.scale.setScalar(kind === 'heart' ? 1.2 : 1);
    world.add(g);
    G.pickups.push({ g, s, lane, kind, y: p.y, taken: false });
  }
  function clearAll() {
    for (const o of G.obstacles) o.g.removeFromParent(), o.g.traverse((m) => m.isMesh && m.geometry.dispose());
    for (const p of G.pickups) p.g.removeFromParent();
    for (const c of G.chunks) disposeChunk(c);
    G.obstacles = [];
    G.pickups = [];
    G.chunks = [];
  }
  function disposeChunk(c) {
    c.g.removeFromParent();
    // 模板 geometry（shared）唔 dispose；其他（sweep、合併咗嘅拱門…）dispose（共用 cache 嘅 box 被 dispose 都冇問題：下次用會自動再上載）
    c.g.traverse((m) => {
      if (m.isInstancedMesh) m.dispose?.();
      else if (m.isMesh && m.geometry && !m.geometry.userData?.shared) m.geometry.dispose();
    });
  }

  // ---------- HUD ----------
  const big = hud.querySelector('.big');
  let sayTimer = 0;
  function say(text, hold = 1.1) {
    big.textContent = text;
    big.classList.remove('pop', 'fade');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => big.classList.add('fade'), hold * 1000);
    void big.offsetWidth;
    big.classList.add('pop');
  }
  const villageName = (i) => TRAIN_VILLAGES[i % TRAIN_VILLAGES.length];
  function renderHud() {
    hud.querySelector('.hearts').textContent = '❤️'.repeat(Math.max(0, G.hearts)) + '🖤'.repeat(Math.max(0, TRAIN_HEARTS - G.hearts));
    hud.querySelector('.dist').textContent = `📏 ${fmtM(G.dist)}`;
    hud.querySelector('.canes').textContent = `🍭 +${G.canes}`;
    const T = G.track;
    const stop = T?.villageStops[G.village];
    const prev = G.village > 0 ? T.villageStops[G.village - 1] : 0;
    let txt = '';
    let pct = 0;
    if (G.phase === 'village') txt = `🏘️ Welcome to ${villageName(G.village)}!`;
    else if (stop != null) {
      txt = `🏘️ Next stop: <b>${villageName(G.village)}</b> in ${fmtM(Math.max(0, stop - G.s))}`;
      pct = Math.min(100, ((G.s - prev) / Math.max(1, stop - prev)) * 100);
    } else txt = `🏘️ Next stop: <b>${villageName(G.village)}</b>`;
    hud.querySelector('.vtxt').innerHTML = txt;
    hud.querySelector('.bar i').style.width = `${pct}%`;
  }
  const stopBox = hud.querySelector('.stop');

  function move(d) {
    if (!G.active || (G.phase !== 'run' && G.phase !== 'count' && G.phase !== 'depart')) return;
    const n = Math.max(0, Math.min(2, G.lane + d));
    if (n !== G.lane) {
      G.lane = n;
      play('swoosh');
    }
  }
  window.addEventListener('keydown', (e) => {
    if (!G.active) return;
    const k = e.key.toLowerCase();
    if (G.phase === 'village') {
      const panelOpen = !$('panel')?.hidden;
      if (k === 't' && !panelOpen) onVillage(villageInfo()), e.preventDefault();
      else if ((k === ' ' || k === 'enter') && !panelOpen) resume(), e.preventDefault();
      else if (k === 'h' && !panelOpen) goHome(), e.preventDefault();
      return;
    }
    if (k === 'a' || k === 'arrowleft') move(-1), e.preventDefault();
    else if (k === 'd' || k === 'arrowright') move(1), e.preventDefault();
  }, true);
  const press = (d) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    move(d);
  };
  hud.querySelector('.btn.l').addEventListener('pointerdown', press(-1));
  hud.querySelector('.btn.r').addEventListener('pointerdown', press(1));
  hud.querySelector('.stop .trade').addEventListener('click', () => onVillage(villageInfo()));
  hud.querySelector('.stop .go').addEventListener('click', () => resume());
  hud.querySelector('.stop .home').addEventListener('click', () => goHome());

  const villageInfo = () => ({ name: villageName(G.village), index: G.village, key: `${G.rideId}:${G.village}` });

  // ---------- 開始／停站／繼續／結束 ----------
  function start() {
    if (G.active) return;
    clearAll();
    setupTrain();
    G.rideId = Date.now() % 100000;
    G.track = createTrack(G.rideId * 7 + 1);
    Object.assign(G, {
      active: true, phase: 'count', t: 0, s: 30, speed: 0, lane: 1, x: 0, hearts: TRAIN_HEARTS, canes: 0, banked: 0, dist: 0, builtTo: 0,
      nextRow: 30 + 75, inv: 0, shake: 0, village: 0, villagesVisited: 0, latHist: [], dodged: 0, lastCount: null,
    });
    G.startS = G.s;
    G.track.ensure(TRAIN_FIRST_VILLAGE + 400);
    while (G.builtTo < G.s + AHEAD) G.chunks.push(buildChunk(G.builtTo)), (G.builtTo += CH);
    G.camPos.set(0, 0, 0);
    hud.hidden = false;
    stopBox.classList.remove('on');
    document.body.classList.add('in-holly-train');
    renderHud();
    say('🚂 ALL ABOARD!');
    play('whistle');
  }
  function bank() {
    const add = G.canes - G.banked;
    if (add > 0) addCanes(add);
    G.banked = G.canes;
    save();
  }
  function arriveVillage() {
    G.phase = 'village';
    G.speed = 0;
    G.villagesVisited++;
    bank();
    stopBox.querySelector('.vname').textContent = `🏘️ ${villageName(G.village)}`;
    stopBox.classList.add('on');
    renderHud();
    say(`🏘️ ${villageName(G.village).toUpperCase()}!`, 2);
    play('tierUp');
    onVillage(villageInfo());
  }
  function resume() {
    if (!G.active || G.phase !== 'village') return;
    G.phase = 'depart';
    G.t = 0;
    G.village++;
    G.nextRow = G.s + 60;
    stopBox.classList.remove('on');
    if (!$('panel')?.hidden) document.getElementById('panel-close')?.click();
    say('🚂 Next stop: ' + villageName(G.village), 1.6);
    play('whistle');
    renderHud();
  }
  function goHome() {
    if (!G.active) return;
    if (!$('panel')?.hidden) document.getElementById('panel-close')?.click();
    finish('home');
  }
  function finish(reason) {
    G.active = false;
    G.phase = 'idle';
    hud.hidden = true;
    hurt.style.opacity = 0;
    stopBox.classList.remove('on');
    document.body.classList.remove('in-holly-train');
    bank();
    const sum = `📏 ${fmtM(G.dist)} · 🏘️ ${G.villagesVisited} village${G.villagesVisited === 1 ? '' : 's'} · 🍭 +${G.canes} Candy Canes`;
    if (reason === 'home') popup(`🚂 Back at the Hub! ${sum}`);
    else announce(`💥 The Holly Train crashed into the snow! ${sum}`);
    clearAll();
    onFinish(reason, { villages: G.villagesVisited, dist: G.dist });
  }

  // ---------- 每格 ----------
  const look = new THREE.Vector3();
  const camWant = new THREE.Vector3();
  const lookWant = new THREE.Vector3();
  const chim = new THREE.Vector3();
  let puffT = 0;
  function update(dt, time) {
    if (!G.active) return;
    dt = Math.min(dt, 0.05);
    G.t += dt;
    const T = G.track;
    const stop = T.villageStops[G.village];
    const target = Math.min(TRAIN_MAX_SPEED, TRAIN_START_SPEED + G.dist * TRAIN_SPEED_UP);
    if (G.phase === 'count') {
      const left = 3 - Math.floor(G.t);
      if (left !== G.lastCount) {
        G.lastCount = left;
        if (left > 0 && G.t > 0.6) say(String(left)), play('blip');
      }
      G.speed = Math.min(6, G.speed + dt * 3);
      if (G.t >= 3.4) {
        G.phase = 'run';
        say('GO! 🎄');
        play('ding');
      }
    } else if (G.phase === 'run' || G.phase === 'depart') {
      if (G.phase === 'depart') {
        G.speed = Math.min(target, G.speed + dt * 6);
        if (G.speed >= target - 0.1) G.phase = 'run';
      } else G.speed += (target - G.speed) * Math.min(1, dt * 2);
      // 就到村：慢慢停（剎車距離 v²/2a）
      if (stop != null) {
        const d = stop - G.s;
        if (d < 160 && d > 0) {
          const vMax = Math.sqrt(2 * 5.5 * Math.max(0, d)) + 0.5;
          if (G.speed > vMax) G.speed = vMax;
          if (d < 140 && !G.saidStop) (G.saidStop = true), say(`🏘️ ${villageName(G.village)} ahead!`, 1.6);
        }
        if (d <= 0.6) {
          G.s = stop;
          G.saidStop = false;
          arriveVillage();
        }
      }
      // 障礙物（唔喺村附近、唔喺開頭）
      while (G.nextRow < G.s + 120) {
        const s = G.nextRow;
        const nearStop = T.villageStops.some((v) => s > v - 170 && s < v + 50);
        if (!nearStop && T.typeAt(s) !== 'village') spawnRow(s);
        const gap = Math.max(G.speed * 1.25, 18) + Math.random() * Math.max(10, G.speed * 0.9);
        G.nextRow += gap;
      }
    } else if (G.phase === 'crash') {
      G.speed = Math.max(0, G.speed - dt * 30);
      G.endT += dt;
      if (G.endT > 2.2) return finish('crash');
    }
    G.s += G.speed * dt;
    if (G.phase !== 'village') G.dist = G.s - G.startS;
    G.x += (LANES[G.lane] - G.x) * Math.min(1, dt * 9);
    G.latHist.push([G.s, G.x]);
    while (G.latHist.length > 2 && G.latHist[0][0] < G.s - 40) G.latHist.shift();

    // 佈景：前面砌、後面拆
    while (G.builtTo < G.s + AHEAD) G.chunks.push(buildChunk(G.builtTo)), (G.builtTo += CH);
    while (G.chunks.length && G.chunks[0].b < G.s - 45) disposeChunk(G.chunks.shift());

    // 撞嘢？閃過？
    G.inv = Math.max(0, G.inv - dt);
    const rowsDone = new Map();
    for (const o of G.obstacles) {
      if (!o.hit && (G.phase === 'run' || G.phase === 'depart') && o.s > G.s - 1.2 && o.s < G.s + 1.6 && Math.abs(LANES[o.lane] - G.x) < 1.45) {
        o.hit = true;
        o.g.visible = false;
        if (G.inv <= 0) {
          G.hearts--;
          G.inv = 1.6;
          G.shake = 0.5;
          hurt.style.opacity = 1;
          setTimeout(() => (hurt.style.opacity = 0), 220);
          play('hit');
          renderHud();
          if (G.hearts <= 0) {
            G.phase = 'crash';
            G.endT = 0;
            say('💥 OH NO!', 3);
            play('heartLost');
          }
        }
      }
      if (!o.passed && o.s < G.s - 3) {
        o.passed = true;
        rowsDone.set(o.row, (rowsDone.get(o.row) || false) || o.hit);
      }
    }
    for (const [, anyHit] of rowsDone) {
      if (G.phase !== 'run' && G.phase !== 'depart') break;
      G.dodged++;
      if (!anyHit) {
        G.canes += TRAIN_DODGE_CANES;
        play('coin');
      }
    }
    G.obstacles = G.obstacles.filter((o) => (o.s < G.s - 30 ? (o.g.removeFromParent(), o.g.traverse((m) => m.isMesh && m.geometry.dispose()), false) : true));
    // 收集
    for (const p of G.pickups) {
      if (p.taken) continue;
      p.g.rotation.y += dt * 2.5;
      p.g.position.y = p.y + Math.sin(time * 3 + p.s) * 0.2;
      if (p.s > G.s - 1.5 && p.s < G.s + 2 && Math.abs(LANES[p.lane] - G.x) < 1.3 && G.phase !== 'crash') {
        p.taken = true;
        p.g.visible = false;
        if (p.kind === 'heart') {
          G.hearts = Math.min(TRAIN_HEARTS, G.hearts + 1);
          play('tierUp');
          say('❤️ +1', 0.8);
        } else {
          G.canes += TRAIN_PICKUP_CANES;
          play('coin');
        }
      }
    }
    G.pickups = G.pickups.filter((p) => (p.s < G.s - 20 ? (p.g.removeFromParent(), false) : true));
    if (Math.floor(G.t * 4) !== G.hudTick) (G.hudTick = Math.floor(G.t * 4)), renderHud();

    // 火車
    placeTrain(time);
    const blink = G.inv > 0 && Math.sin(time * 30) < 0;
    for (const c of G.cars) c.g.visible = !blink;
    // 蒸氣
    puffT -= dt;
    if (puffT <= 0) {
      puffT = G.speed > 1 ? Math.max(0.05, 0.6 - G.speed * 0.02) : 0.5;
      const e = G.cars[0].g;
      chim.set(0, 4.3, 1.0).applyMatrix4(e.matrixWorld);
      puff(chim, G.speed > 1 ? 1.3 : 0.8);
    }
    for (const P of puffs) {
      if (!P.sp.visible) continue;
      P.life += dt;
      const k = P.life / P.max;
      if (k >= 1) {
        P.sp.visible = false;
        continue;
      }
      P.sp.position.addScaledVector(P.v, dt);
      const s = P.size * (1 + k * 2.4);
      P.sp.scale.set(s, s, 1);
      P.sp.material.opacity = 0.75 * (1 - k);
    }

    // 鏡頭：火車後面高少少（跟住彎路，順滑）
    G.shake = Math.max(0, G.shake - dt);
    at(G.s - 15, G.x * 0.5, 8.2, camWant);
    at(G.s + 22, G.x * 0.55, 0.6, lookWant);
    const inTunnel = T.typeAt(G.s - 10) === 'tunnel' || T.typeAt(G.s) === 'tunnel';
    if (inTunnel) camWant.y -= 2.6; // 隧道入面鏡頭低啲（唔好穿頂）
    const k = G.camPos.lengthSq() === 0 ? 1 : Math.min(1, dt * 5);
    G.camPos.lerp(camWant, k);
    G.camLook.lerp(lookWant, G.camLook.lengthSq() === 0 ? 1 : Math.min(1, dt * 6));
    const sh = G.shake * 0.6;
    view.position.set(G.camPos.x + (Math.random() - 0.5) * sh, G.camPos.y + (Math.random() - 0.5) * sh, G.camPos.z);
    look.copy(G.camLook);
    view.lookAt(look);
    // 太陽、雪、遠山跟住
    at(G.s, 0, 0, pf);
    sun.position.set(pf.x + 30, pf.y + 50, pf.z + 20);
    sun.target.position.set(pf.x, pf.y, pf.z);
    far.position.set(pf.x, pf.y, pf.z);
    snowPts.position.set(view.position.x, pf.y, view.position.z);
    const sp = snowGeo.attributes.position.array;
    for (let i = 0; i < SNOW_N; i++) {
      sp[i * 3 + 1] -= dt * (2 + (i % 5) * 0.4);
      sp[i * 3] += Math.sin(time + i) * dt * 0.4;
      if (sp[i * 3 + 1] < -4) sp[i * 3 + 1] += 28;
    }
    snowGeo.attributes.position.needsUpdate = true;
  }

  return {
    get active() {
      return G.active;
    },
    get atVillage() {
      return G.active && G.phase === 'village';
    },
    scene,
    view,
    start,
    update,
    resume,
    goHome,
    stop: () => G.active && finish('home'),
    // 測試：跳去第 s 米
    jump(s) {
      if (!G.active) return;
      for (const o of G.obstacles) o.g.removeFromParent();
      for (const p of G.pickups) p.g.removeFromParent();
      G.obstacles = [];
      G.pickups = [];
      G.s = s;
      G.nextRow = s + 50;
      G.latHist = [];
      G.camPos.set(0, 0, 0);
      G.camLook.set(0, 0, 0);
    },
    debug: G,
  };
}
