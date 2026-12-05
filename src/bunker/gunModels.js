// 🔫 Snowy Bunker 寫實槍模型（Issue #33，小朋友：「make custom guns but make it look good not like the halloweens」）
// 數值：src/data/bunkerGuns.js；手上動畫：src/bunker/gunHand.js
//
// 座標（單位：米，真實大細）：原點 = 右手揸住嘅槍柄頂；+z = 槍口方向；+y = 上；
//   ⚠️ 射手嘅「右手邊」= -x（拋殼口、AK 拉機柄喺 -x）
//
// buildGunModel(id, { attachments }) → THREE.Group
//   id 可以係槍（GUNS）、近戰（MELEES）或者配件（ATTACHMENTS，淨係個配件）
//   group.userData = {
//     kind: 'gun'|'melee'|'attachment',
//     muzzle: Vector3（槍口）, eject: Vector3|null（拋殼口）, support: Vector3（左手位）,
//     sight: { y, z, relief }（瞄準線高度、後照門／鏡後面嘅 z、眼離幾遠）, optic: 配件 id|null, reticle: 'dot'|'holo'|null, overlay: bool,
//     parts: { mag, bolt, slide, pump, cover, barrels, string, arrow, tank, shell, gauge, pilot, flash }（有就有，動畫用）
//     length（槍長）
//   }
// gunIcon(id, att) → dataURL（背包圖，cache；手機借主 renderer，見 thumbRenderer.js）

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GUNS, MELEES, ATTACHMENTS } from '../data/bunkerGuns.js';
import { makeThumbRenderer } from '../thumbRenderer.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------- 材質（共用，有反光環境圖：金屬先睇得出係金屬） ----------------
let ENV = null;
function envTex() {
  if (ENV) return ENV;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#f4f8ff');
  gr.addColorStop(0.42, '#b9c6d6');
  gr.addColorStop(0.5, '#6f7b88');
  gr.addColorStop(0.62, '#3a4048');
  gr.addColorStop(1, '#16191d');
  x.fillStyle = gr;
  x.fillRect(0, 0, 256, 128);
  // 兩條光帶（影樓燈箱）：金屬邊會有一條亮線
  x.fillStyle = 'rgba(255,255,255,0.95)';
  x.fillRect(30, 18, 60, 14);
  x.fillRect(160, 26, 44, 10);
  x.fillStyle = 'rgba(190,220,255,0.6)';
  x.fillRect(110, 40, 30, 8);
  ENV = new THREE.CanvasTexture(c);
  ENV.mapping = THREE.EquirectangularReflectionMapping;
  ENV.colorSpace = THREE.SRGBColorSpace;
  return ENV;
}

function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 4;
  return t;
}
const rnd = (() => {
  let s = 12345;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
})();

const WOOD_TEX = () => canvasTex(256, 64, (x, w, h) => {
  x.fillStyle = '#8a4a22';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const y = rnd() * h;
    x.strokeStyle = `rgba(${40 + rnd() * 40},${15 + rnd() * 15},5,${0.15 + rnd() * 0.3})`;
    x.lineWidth = 0.6 + rnd() * 1.8;
    x.beginPath();
    x.moveTo(0, y);
    for (let k = 0; k <= 8; k++) x.lineTo((k / 8) * w, y + Math.sin(k * 1.3 + y) * 2.5);
    x.stroke();
  }
  for (let i = 0; i < 5; i++) {
    x.fillStyle = 'rgba(60,25,8,0.35)';
    x.beginPath();
    x.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 8, 2 + rnd() * 2, 0, 0, PI * 2);
    x.fill();
  }
});
const STIPPLE_TEX = () => canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#7a7a7a';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const v = 90 + rnd() * 80;
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(rnd() * w, rnd() * h, 1.2, 1.2);
  }
}, [3, 3]);
const WRAP_TEX = () => canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#1a1a22';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#d8c9a3';
  for (let i = 0; i < 2; i++) {
    x.beginPath();
    x.moveTo(w / 2, i * h / 2 + 4);
    x.lineTo(w - 6, i * h / 2 + h / 4);
    x.lineTo(w / 2, i * h / 2 + h / 2 - 4);
    x.lineTo(6, i * h / 2 + h / 4);
    x.closePath();
    x.fill();
  }
}, [1, 5]);
const HAZARD_TEX = () => canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#ffc107';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#111';
  for (let i = -2; i < 4; i++) {
    x.beginPath();
    x.moveTo(i * 24, 0);
    x.lineTo(i * 24 + 12, 0);
    x.lineTo(i * 24 + 12 + h, h);
    x.lineTo(i * 24 + h, h);
    x.fill();
  }
}, [2, 1]);
const HOLES_TEX = () => canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#2b2e33';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#050505';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    x.beginPath();
    x.arc(8 + c * 16 + (r % 2) * 8, 8 + r * 16, 4.5, 0, PI * 2);
    x.fill();
  }
}, [6, 2]);

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const env = envTex();
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1, ...o });
  const wood = WOOD_TEX();
  const stip = STIPPLE_TEX();
  MAT = {
    black: std({ color: 0x1e2023, metalness: 0.7, roughness: 0.38 }), // 烤藍鋼
    gunmetal: std({ color: 0x3b4046, metalness: 0.8, roughness: 0.33 }),
    anod: std({ color: 0x26292d, metalness: 0.55, roughness: 0.48 }), // 陽極氧化鋁（M4）
    steel: std({ color: 0xa3abb3, metalness: 0.92, roughness: 0.24 }),
    chrome: std({ color: 0xdde3ea, metalness: 1, roughness: 0.12 }),
    dark: std({ color: 0x0b0c0d, metalness: 0.3, roughness: 0.7 }),
    hood: std({ color: 0x15171a, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide }),
    poly: std({ color: 0x1f2124, metalness: 0.05, roughness: 0.72, envMapIntensity: 0.6 }),
    grip: std({ color: 0x232527, metalness: 0.02, roughness: 0.9, map: stip, envMapIntensity: 0.4 }),
    rubber: std({ color: 0x141414, metalness: 0, roughness: 0.95, envMapIntensity: 0.3 }),
    tan: std({ color: 0xc2a77a, metalness: 0.25, roughness: 0.55 }),
    tanPoly: std({ color: 0xb59b6e, metalness: 0.05, roughness: 0.75, envMapIntensity: 0.5 }),
    olive: std({ color: 0x55603a, metalness: 0.1, roughness: 0.62, envMapIntensity: 0.6 }),
    oliveSoft: std({ color: 0x4d5536, metalness: 0, roughness: 0.95, envMapIntensity: 0.3 }),
    wood: std({ color: 0xffffff, map: wood, metalness: 0.02, roughness: 0.48, envMapIntensity: 0.7 }),
    woodLight: std({ color: 0xf2d9ae, map: wood, metalness: 0, roughness: 0.55, envMapIntensity: 0.5 }),
    bakelite: std({ color: 0x6e2f17, metalness: 0.1, roughness: 0.42 }),
    brass: std({ color: 0xd4a94e, metalness: 0.95, roughness: 0.28 }),
    copper: std({ color: 0xb86b3a, metalness: 0.9, roughness: 0.3 }),
    shellRed: std({ color: 0xb3261e, metalness: 0.1, roughness: 0.45 }),
    red: std({ color: 0xb71c1c, metalness: 0.3, roughness: 0.45 }),
    orange: std({ color: 0xef6c00, metalness: 0.3, roughness: 0.45 }),
    yellow: std({ color: 0xffc107, metalness: 0.1, roughness: 0.55 }),
    hazard: std({ color: 0xffffff, map: HAZARD_TEX(), metalness: 0.2, roughness: 0.5 }),
    holes: std({ color: 0xffffff, map: HOLES_TEX(), metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }),
    wrap: std({ color: 0xffffff, map: WRAP_TEX(), metalness: 0, roughness: 0.85 }),
    gold: std({ color: 0xd8b04a, metalness: 1, roughness: 0.22 }),
    blade: std({ color: 0xd9e1e8, metalness: 1, roughness: 0.16, envMapIntensity: 1.4 }),
    bladeDark: std({ color: 0x3e4349, metalness: 0.85, roughness: 0.35 }),
    lens: std({ color: 0x0d2440, metalness: 1, roughness: 0.04, envMapIntensity: 1.8 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fd6ff, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.18, envMap: env, envMapIntensity: 1.5, depthWrite: false }),
    dot: new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: reticleTex('dot'), fog: false }),
    holoRet: new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: reticleTex('holo'), fog: false }),
    blueFlame: new THREE.MeshBasicMaterial({ color: 0x55aaff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    gaugeFace: new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.4 }),
    string: new THREE.LineBasicMaterial({ color: 0x222222 }),
  };
  return MAT;
}
function reticleTex(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (kind === 'dot') {
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.12, 'rgba(255,80,80,1)');
    g.addColorStop(0.3, 'rgba(255,0,0,0.25)');
    g.addColorStop(1, 'rgba(255,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  } else {
    x.strokeStyle = 'rgba(255,90,90,1)';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(32, 32, 22, 0, PI * 2);
    x.stroke();
    x.fillStyle = 'rgba(255,120,120,1)';
    x.beginPath();
    x.arc(32, 32, 3, 0, PI * 2);
    x.fill();
    for (const [a, b] of [[32, 4], [32, 60], [4, 32], [60, 32]]) x.fillRect(a - 1.5, b - 1.5, 3, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------- 幾何（cache，同一款嘅槍共用） ----------------
const GEO = new Map();
const cached = (key, make) => {
  let g = GEO.get(key);
  if (!g) GEO.set(key, (g = make()));
  return g;
};
const r3 = (n) => Math.round(n * 1e4) / 1e4;
const rboxG = (w, h, l, r) => cached(`rb${r3(w)},${r3(h)},${r3(l)},${r3(r)}`, () => new RoundedBoxGeometry(w, h, l, 2, r ?? Math.min(w, h, l) * 0.22));
const boxG = (w, h, l) => cached(`b${r3(w)},${r3(h)},${r3(l)}`, () => new THREE.BoxGeometry(w, h, l));
// 沿 z 嘅圓柱（rBack → rFront）
const cylG = (rB, rF, len, seg = 16, open = false) => cached(`c${r3(rB)},${r3(rF)},${r3(len)},${seg},${open}`, () => new THREE.CylinderGeometry(rF, rB, len, seg, 1, open).rotateX(PI / 2));
const sphG = (r, seg = 12) => cached(`s${r3(r)},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)));
// 側面輪廓（[z, y] 點）擠出 depth 闊（沿 x，置中）；holes = [[cz, cy, rz, ry]]
function profG(pts, depth, bevel = 0.003, holes = []) {
  return cached(`p${JSON.stringify(pts)}|${depth}|${bevel}|${JSON.stringify(holes)}`, () => {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    for (const [cz, cy, rz, ry] of holes) {
      const h = new THREE.Path();
      h.absellipse(cz, cy, rz, ry, 0, PI * 2, true);
      s.holes.push(h);
    }
    const d = Math.max(0.001, depth - bevel * 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, -d / 2);
    g.rotateY(-PI / 2);
    g.computeVertexNormals();
    return g;
  });
}
// Picatinny 導軌（底 + 一行一行凸起）合併成一個 geometry
function railG(len) {
  return cached(`rail${r3(len)}`, () => {
    const parts = [new THREE.BoxGeometry(0.021, 0.006, len).translate(0, 0.003, 0)];
    const n = Math.max(2, Math.floor(len / 0.01));
    for (let i = 0; i < n; i++) parts.push(new THREE.BoxGeometry(0.022, 0.004, 0.005).translate(0, 0.008, -len / 2 + (i + 0.5) * (len / n)));
    return mergeGeometries(parts);
  });
}

// 幫手：放 mesh
function mk(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = false;
  parent.add(m);
  return m;
}
const grp = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

// 彈匣：segs 段，每段向前彎 curve（弧度）；ext = 長啲；quick = 橙色拉帶
function curvedMag(parent, at, { w, h, l, segs, curve, mat, ext, quick, ribs = true }) {
  const M = mats();
  const g = grp(parent, ...at);
  const n = ext ? Math.round(segs * 1.5) : segs;
  let y = 0, z = 0, a = 0;
  for (let i = 0; i < n; i++) {
    const s = mk(g, rboxG(w, h * 1.04, l, Math.min(w, l) * 0.12), mat, 0, y - h / 2, z);
    s.rotation.x = -a;
    if (ribs && i % 2 === 1) mk(s, boxG(w * 1.08, h * 0.25, l * 0.7), mat, 0, 0, 0);
    y -= Math.cos(a) * h;
    z += Math.sin(a) * h;
    a += curve;
  }
  // 底板
  const base = mk(g, rboxG(w * 1.18, 0.012, l * 1.12, 0.004), M.black, 0, y - 0.004, z);
  base.rotation.x = -(a - curve);
  if (quick) mk(g, boxG(w * 0.5, 0.03, 0.01), M.orange, 0, y - 0.022, z + l * 0.2);
  return g;
}
function straightMag(parent, at, { w, h, l, mat, ext, quick, tilt = 0 }) {
  const M = mats();
  const g = grp(parent, ...at);
  const H = ext ? h * 1.5 : h;
  mk(g, rboxG(w, H, l, 0.003), mat, 0, -H / 2, 0);
  mk(g, rboxG(w * 1.15, 0.01, l * 1.1, 0.003), M.black, 0, -H - 0.003, 0);
  if (quick) mk(g, boxG(w * 0.5, 0.025, 0.008), M.orange, 0, -H - 0.016, l * 0.2);
  g.rotation.x = tilt;
  return g;
}
// 手槍柄、扳機
function triggerGuard(parent, z0, z1, y = -0.03, mat) {
  const M = mats();
  mk(parent, boxG(0.007, 0.006, z1 - z0), mat || M.black, 0, y, (z0 + z1) / 2);
  mk(parent, boxG(0.007, Math.abs(y) + 0.004, 0.006), mat || M.black, 0, y / 2, z1);
  mk(parent, boxG(0.004, 0.024, 0.006), M.steel, 0, y * 0.45, z0 + (z1 - z0) * 0.35, -0.35);
}
// 準星／照門：回傳 mesh 陣列（裝咗鏡就收埋）
function ironPost(parent, z, top, base = top - 0.03) {
  const M = mats();
  const arr = [];
  arr.push(mk(parent, boxG(0.018, top - base - 0.012, 0.016), M.black, 0, base + (top - base - 0.012) / 2, z));
  arr.push(mk(parent, boxG(0.003, 0.014, 0.003), M.black, 0, top - 0.007, z));
  arr.push(mk(parent, boxG(0.003, 0.016, 0.01), M.black, 0.01, top - 0.006, z));
  arr.push(mk(parent, boxG(0.003, 0.016, 0.01), M.black, -0.01, top - 0.006, z));
  return arr;
}
function ironNotch(parent, z, top, base = top - 0.02) {
  const M = mats();
  return [
    mk(parent, boxG(0.026, top - base - 0.008, 0.012), M.black, 0, base + (top - base - 0.008) / 2, z),
    mk(parent, boxG(0.009, 0.01, 0.01), M.black, 0.0085, top - 0.005, z),
    mk(parent, boxG(0.009, 0.01, 0.01), M.black, -0.0085, top - 0.005, z),
  ];
}

// ================= 槍 =================
// 每個 builder(g, o) → { muzzle:[x,y,z], eject:[..]|null, sight:{y,z}, rail:{y,z0,z1,add?}|null, under:{y,z}|null, support:[..], parts, irons, muzzleR }
const B = {};

B.akm = (g, o) => {
  const M = mats();
  mk(g, rboxG(0.05, 0.07, 0.38, 0.008), M.black, 0, 0.035, 0.13);
  mk(g, rboxG(0.047, 0.024, 0.3, 0.01), M.black, 0, 0.074, 0.11); // 防塵蓋
  mk(g, boxG(0.002, 0.018, 0.07), M.dark, -0.0255, 0.05, 0.19); // 拋殼口
  mk(g, boxG(0.003, 0.012, 0.1), M.gunmetal, -0.026, 0.062, 0.08, 0, 0, 0.05); // 保險掣
  for (let i = 0; i < 3; i++) mk(g, boxG(0.051, 0.004, 0.006), M.gunmetal, 0, 0.003, 0.0 + i * 0.12);
  const irons = ironNotch(g, 0.33, 0.1, 0.082);
  mk(g, boxG(0.03, 0.02, 0.05), M.black, 0, 0.083, 0.3);
  // 護木、導氣管、槍管
  mk(g, cylG(0.012, 0.012, 0.26), M.black, 0, 0.064, 0.53);
  mk(g, rboxG(0.044, 0.028, 0.19, 0.01), M.wood, 0, 0.067, 0.47);
  const lower = mk(g, rboxG(0.06, 0.056, 0.23, 0.014), M.wood, 0, 0.02, 0.455);
  for (const s of [-1, 1]) mk(lower, boxG(0.002, 0.006, 0.17), M.dark, s * 0.0305, -0.004, 0);
  mk(g, cylG(0.011, 0.011, 0.5), M.black, 0, 0.03, 0.57);
  mk(g, rboxG(0.03, 0.042, 0.03, 0.006), M.black, 0, 0.048, 0.665); // 導氣座
  mk(g, rboxG(0.024, 0.05, 0.04, 0.005), M.black, 0, 0.055, 0.76); // 準星座
  irons.push(...ironPost(g, 0.77, 0.1, 0.075));
  mk(g, cylG(0.016, 0.016, 0.05), M.black, 0, 0.03, 0.845); // 斜口制退器
  mk(g, boxG(0.034, 0.012, 0.02), M.dark, 0, 0.045, 0.862, 0.5);
  // 槍托
  mk(g, profG([[-0.02, 0.066], [-0.07, 0.064], [-0.4, 0.028], [-0.425, 0.024], [-0.425, -0.112], [-0.39, -0.118], [-0.09, -0.006], [-0.02, 0.0]], 0.042, 0.005), M.wood);
  mk(g, boxG(0.044, 0.14, 0.008), M.black, 0, -0.045, -0.428, 0.08);
  // 握把
  mk(g, profG([[-0.01, 0.0], [0.034, 0.0], [0.03, -0.02], [0.012, -0.11], [-0.026, -0.114], [-0.028, -0.1], [-0.014, -0.025]], 0.032, 0.004), M.bakelite);
  triggerGuard(g, 0.05, 0.13, -0.032);
  const bolt = grp(g, -0.027, 0.052, 0.255);
  mk(bolt, boxG(0.006, 0.014, 0.09), M.steel, 0, 0, -0.03);
  mk(bolt, cylG(0.006, 0.006, 0.03), M.steel, -0.012, 0, 0.012, 0, PI / 2);
  mk(bolt, sphG(0.008), M.steel, -0.027, 0, 0.012);
  const mag = curvedMag(g, [0, 0.0, 0.175], { w: 0.03, h: 0.042, l: 0.066, segs: 5, curve: 0.08, mat: M.bakelite, ext: o.extMag, quick: o.quickMag });
  return { muzzle: [0, 0.03, 0.872], eject: [-0.03, 0.05, 0.19], sight: { y: 0.1, z: 0.33 }, rail: { y: 0.086, z0: 0.0, z1: 0.24, add: true }, under: { y: -0.008, z: 0.48 }, support: [0, -0.005, 0.46], parts: { mag, bolt }, irons, muzzleR: 0.017 };
};

B.ak12 = (g, o) => {
  const M = mats();
  mk(g, rboxG(0.05, 0.07, 0.38, 0.008), M.black, 0, 0.035, 0.13);
  mk(g, rboxG(0.047, 0.022, 0.3, 0.008), M.anod, 0, 0.075, 0.11);
  mk(g, railG(0.3), M.anod, 0, 0.086, 0.13);
  mk(g, boxG(0.002, 0.018, 0.07), M.dark, -0.0255, 0.05, 0.19);
  mk(g, boxG(0.003, 0.012, 0.1), M.gunmetal, -0.026, 0.062, 0.08, 0, 0, 0.05);
  const hg = mk(g, rboxG(0.064, 0.072, 0.27, 0.01), M.poly, 0, 0.042, 0.465);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) mk(hg, boxG(0.002, 0.016, 0.03), M.dark, s * 0.0325, 0, -0.09 + i * 0.06);
  mk(g, railG(0.26), M.anod, 0, 0.078, 0.465);
  for (const s of [-1, 1]) mk(g, railG(0.1).clone().rotateZ(-s * PI / 2), M.anod, s * 0.033, 0.042, 0.53);
  mk(g, cylG(0.011, 0.011, 0.26), M.black, 0, 0.03, 0.69);
  mk(g, rboxG(0.03, 0.05, 0.03, 0.006), M.black, 0, 0.055, 0.73);
  const irons = [...ironNotch(g, 0.27, 0.118, 0.098), ...ironPost(g, 0.73, 0.118, 0.08)];
  const brake = mk(g, cylG(0.019, 0.019, 0.085, 12), M.black, 0, 0.03, 0.86);
  for (let i = 0; i < 3; i++) mk(brake, boxG(0.04, 0.006, 0.008), M.dark, 0, 0, -0.025 + i * 0.022);
  // 伸縮托
  mk(g, cylG(0.015, 0.015, 0.2), M.anod, 0, 0.045, -0.1);
  mk(g, profG([[-0.12, 0.07], [-0.36, 0.07], [-0.375, 0.06], [-0.375, -0.09], [-0.33, -0.095], [-0.2, 0.0], [-0.12, 0.02]], 0.044, 0.005, [[-0.27, 0.0, 0.05, 0.022]]), M.poly);
  mk(g, rboxG(0.046, 0.16, 0.014, 0.005), M.rubber, 0, -0.01, -0.38);
  mk(g, profG([[-0.01, 0.0], [0.034, 0.0], [0.03, -0.02], [0.012, -0.112], [-0.028, -0.116], [-0.03, -0.1], [-0.014, -0.025]], 0.032, 0.005), M.grip);
  triggerGuard(g, 0.05, 0.13, -0.032);
  const bolt = grp(g, -0.027, 0.052, 0.255);
  mk(bolt, boxG(0.006, 0.014, 0.09), M.steel, 0, 0, -0.03);
  mk(bolt, cylG(0.006, 0.006, 0.03), M.black, -0.012, 0, 0.012, 0, PI / 2);
  mk(bolt, sphG(0.008), M.black, -0.027, 0, 0.012);
  const mag = curvedMag(g, [0, 0.0, 0.175], { w: 0.031, h: 0.042, l: 0.066, segs: 5, curve: 0.075, mat: M.poly, ext: o.extMag, quick: o.quickMag });
  return { muzzle: [0, 0.03, 0.905], eject: [-0.03, 0.05, 0.19], sight: { y: 0.118, z: 0.27 }, rail: { y: 0.094, z0: 0.0, z1: 0.27 }, under: { y: 0.006, z: 0.47 }, support: [0, 0.005, 0.47], parts: { mag, bolt }, irons, muzzleR: 0.02 };
};

function arUpper(g, o, { mat = mats().anod, hgMat = mats().anod, len = 0.32, barrelEnd = 0.8 }) {
  const M = mats();
  mk(g, rboxG(0.044, 0.05, 0.25, 0.006), mat, 0, 0.05, 0.14);
  mk(g, rboxG(0.046, 0.046, 0.21, 0.007), mat, 0, 0.004, 0.11);
  mk(g, rboxG(0.04, 0.034, 0.072, 0.005), mat, 0, -0.012, 0.18); // 彈匣井
  mk(g, railG(0.25), mat, 0, 0.075, 0.14);
  mk(g, boxG(0.002, 0.02, 0.07), M.dark, -0.0225, 0.05, 0.15); // 拋殼口
  mk(g, cylG(0.008, 0.008, 0.03), M.steel, -0.024, 0.07, 0.04, 0, 0.3, 0); // forward assist
  const hgz = 0.265 + len / 2;
  const hg = mk(g, rboxG(0.058, 0.058, len, 0.012), hgMat, 0, 0.043, hgz);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) mk(hg, boxG(0.002, 0.014, 0.034), M.dark, s * 0.0295, 0, -len / 2 + 0.05 + i * (len - 0.1) / 3);
  for (let i = 0; i < 4; i++) mk(hg, boxG(0.03, 0.002, 0.034), M.dark, 0, -0.0295, -len / 2 + 0.05 + i * (len - 0.1) / 3);
  mk(g, railG(len), hgMat, 0, 0.072, hgz);
  const bLen = barrelEnd - (0.265 + len);
  mk(g, cylG(0.009, 0.009, bLen + 0.02), M.black, 0, 0.042, 0.265 + len + bLen / 2);
  const fh = mk(g, cylG(0.011, 0.011, 0.05, 12), M.black, 0, 0.042, barrelEnd + 0.025);
  for (let i = 0; i < 4; i++) mk(fh, boxG(0.0025, 0.024, 0.03), M.dark, 0, 0, 0.004).rotation.z = (i * PI) / 4;
  mk(g, profG([[-0.008, 0.0], [0.034, 0.0], [0.03, -0.02], [0.014, -0.108], [-0.026, -0.112], [-0.028, -0.098], [-0.014, -0.024]], 0.03, 0.004), M.grip);
  triggerGuard(g, 0.05, 0.13, -0.03, mat);
  const bolt = grp(g, 0, 0.071, 0.02);
  mk(bolt, boxG(0.012, 0.006, 0.07), M.anod, 0, 0, 0.0);
  mk(bolt, boxG(0.05, 0.007, 0.012), M.anod, 0, 0, -0.035);
  return { bolt, muzzleZ: barrelEnd + 0.05 };
}

B.m4a1 = (g, o) => {
  const M = mats();
  const { bolt, muzzleZ } = arUpper(g, o, { len: 0.3, barrelEnd: 0.8 });
  const irons = [];
  // 摺疊照門／準星（裝鏡就收埋）
  // 後照門：底座 + 兩隻耳 + 中間個窿（睇得穿）
  irons.push(mk(g, rboxG(0.03, 0.012, 0.022, 0.003), M.anod, 0, 0.09, 0.04));
  for (const s of [-1, 1]) irons.push(mk(g, rboxG(0.006, 0.03, 0.02, 0.002), M.anod, s * 0.012, 0.105, 0.04));
  irons.push(mk(g, new THREE.TorusGeometry(0.0055, 0.0022, 6, 14), M.black, 0, 0.108, 0.04));
  irons.push(mk(g, rboxG(0.024, 0.018, 0.025, 0.004), M.anod, 0, 0.088, 0.545), ...ironPost(g, 0.55, 0.108, 0.097));
  mk(g, cylG(0.016, 0.016, 0.26), M.anod, 0, 0.045, -0.12);
  mk(g, profG([[-0.16, 0.072], [-0.3, 0.072], [-0.31, 0.062], [-0.31, -0.07], [-0.27, -0.075], [-0.2, 0.0], [-0.16, 0.022]], 0.046, 0.006), M.poly);
  mk(g, rboxG(0.048, 0.15, 0.012, 0.004), M.rubber, 0, 0.0, -0.312);
  const mag = curvedMag(g, [0, -0.025, 0.18], { w: 0.025, h: 0.06, l: 0.068, segs: 3, curve: 0.06, mat: M.poly, ext: o.extMag, quick: o.quickMag });
  return { muzzle: [0, 0.042, muzzleZ], eject: [-0.025, 0.05, 0.15], sight: { y: 0.108, z: 0.04 }, rail: { y: 0.084, z0: 0.02, z1: 0.26 }, under: { y: 0.013, z: 0.44 }, support: [0, 0.012, 0.44], parts: { mag, bolt }, irons, muzzleR: 0.013 };
};

B.scar = (g, o) => {
  const M = mats();
  mk(g, rboxG(0.052, 0.068, 0.5, 0.008), M.tan, 0, 0.056, 0.22);
  mk(g, railG(0.48), M.tan, 0, 0.09, 0.22);
  for (const s of [-1, 1]) mk(g, railG(0.12).clone().rotateZ(-s * PI / 2), M.tan, s * 0.027, 0.05, 0.4);
  mk(g, rboxG(0.05, 0.044, 0.2, 0.008), M.poly, 0, 0.006, 0.11);
  mk(g, rboxG(0.042, 0.03, 0.07, 0.005), M.poly, 0, -0.01, 0.18);
  mk(g, boxG(0.002, 0.02, 0.07), M.dark, -0.0265, 0.05, 0.14);
  mk(g, cylG(0.009, 0.009, 0.27), M.black, 0, 0.045, 0.6);
  mk(g, rboxG(0.026, 0.03, 0.03, 0.005), M.black, 0, 0.055, 0.5);
  const br = mk(g, cylG(0.013, 0.013, 0.065, 12), M.black, 0, 0.045, 0.765);
  for (let i = 0; i < 3; i++) mk(br, boxG(0.03, 0.004, 0.007), M.dark, 0, 0.006, -0.018 + i * 0.018);
  const irons = [...ironNotch(g, 0.0, 0.118, 0.098), ...ironPost(g, 0.44, 0.118, 0.098)];
  mk(g, profG([[-0.03, 0.082], [-0.33, 0.088], [-0.345, 0.075], [-0.345, -0.068], [-0.3, -0.075], [-0.22, -0.02], [-0.1, 0.004], [-0.03, 0.004]], 0.046, 0.006, [[-0.2, 0.035, 0.08, 0.02]]), M.tanPoly);
  mk(g, rboxG(0.05, 0.16, 0.012, 0.004), M.rubber, 0, 0.005, -0.347);
  mk(g, profG([[-0.008, 0.0], [0.034, 0.0], [0.03, -0.02], [0.014, -0.108], [-0.026, -0.112], [-0.028, -0.098], [-0.014, -0.024]], 0.03, 0.004), M.grip);
  triggerGuard(g, 0.05, 0.13, -0.03, M.poly);
  const bolt = grp(g, 0.03, 0.065, 0.33);
  mk(bolt, rboxG(0.026, 0.012, 0.014, 0.004), M.black, 0.01, 0, 0);
  const mag = curvedMag(g, [0, -0.024, 0.18], { w: 0.025, h: 0.06, l: 0.068, segs: 3, curve: 0.06, mat: M.poly, ext: o.extMag, quick: o.quickMag });
  return { muzzle: [0, 0.045, 0.8], eject: [-0.03, 0.055, 0.14], sight: { y: 0.118, z: 0.0 }, rail: { y: 0.099, z0: 0.0, z1: 0.26 }, under: { y: 0.02, z: 0.38 }, support: [0, 0.022, 0.38], parts: { mag, bolt }, irons, muzzleR: 0.014 };
};

B.mp5 = (g, o) => {
  const M = mats();
  mk(g, cylG(0.027, 0.027, 0.34, 18), M.black, 0, 0.045, 0.15);
  mk(g, boxG(0.05, 0.02, 0.3), M.black, 0, 0.026, 0.14);
  mk(g, cylG(0.012, 0.012, 0.12), M.black, 0, 0.068, 0.37);
  mk(g, boxG(0.002, 0.016, 0.06), M.dark, -0.027, 0.05, 0.12);
  mk(g, profG([[0.29, 0.05], [0.43, 0.048], [0.44, 0.038], [0.43, 0.0], [0.3, -0.006], [0.29, 0.02]], 0.05, 0.008), M.poly);
  mk(g, cylG(0.009, 0.009, 0.09), M.black, 0, 0.045, 0.47);
  mk(g, cylG(0.012, 0.012, 0.035, 12), M.black, 0, 0.045, 0.505);
  for (let i = 0; i < 3; i++) mk(g, boxG(0.005, 0.005, 0.03), M.black, 0, 0.045 + Math.cos((i * 2 * PI) / 3) * 0.013, 0.505).position.x = Math.sin((i * 2 * PI) / 3) * 0.013;
  const irons = [];
  irons.push(mk(g, new THREE.TorusGeometry(0.014, 0.003, 8, 18), M.black, 0, 0.094, 0.44));
  irons.push(mk(g, boxG(0.003, 0.026, 0.006), M.black, 0, 0.086, 0.44));
  irons.push(mk(g, boxG(0.012, 0.022, 0.03), M.black, 0, 0.073, 0.44));
  // 後照門鼓：兩邊鼓身 + 中間個圈（睇得穿）
  for (const s of [-1, 1]) irons.push(mk(g, cylG(0.014, 0.014, 0.008, 14), M.black, s * 0.012, 0.088, 0.0, 0, PI / 2));
  irons.push(mk(g, new THREE.TorusGeometry(0.0055, 0.0024, 6, 14), M.black, 0, 0.094, 0.0));
  irons.push(mk(g, boxG(0.03, 0.008, 0.02), M.black, 0, 0.079, 0.0));
  mk(g, profG([[-0.02, 0.012], [0.03, 0.012], [0.03, -0.015], [0.012, -0.11], [-0.03, -0.115], [-0.035, -0.1], [-0.03, -0.0]], 0.034, 0.006), M.poly);
  triggerGuard(g, 0.04, 0.11, -0.028, M.poly);
  for (const s of [-1, 1]) mk(g, cylG(0.006, 0.006, 0.24), M.black, s * 0.019, 0.045, -0.14);
  mk(g, rboxG(0.052, 0.11, 0.022, 0.006), M.black, 0, 0.0, -0.26);
  mk(g, rboxG(0.05, 0.03, 0.05, 0.005), M.black, 0, 0.012, 0.19);
  const bolt = grp(g, 0.017, 0.068, 0.39);
  mk(bolt, boxG(0.006, 0.006, 0.03), M.black, 0, 0, 0);
  mk(bolt, boxG(0.006, 0.026, 0.008), M.black, 0.007, 0.01, 0.012, 0, 0, -0.6);
  const mag = curvedMag(g, [0, -0.005, 0.19], { w: 0.024, h: 0.05, l: 0.05, segs: 4, curve: 0.14, mat: M.black, ext: o.extMag, quick: o.quickMag, ribs: false });
  return { muzzle: [0, 0.045, 0.525], eject: [-0.03, 0.05, 0.12], sight: { y: 0.094, z: 0.0 }, rail: { y: 0.074, z0: 0.02, z1: 0.24, add: true }, under: { y: 0.0, z: 0.37 }, support: [0, 0.005, 0.37], parts: { mag, bolt }, irons, muzzleR: 0.013, relief: 0.2 };
};

B.bizon = (g, o) => {
  const M = mats();
  mk(g, rboxG(0.048, 0.064, 0.3, 0.007), M.black, 0, 0.034, 0.12);
  mk(g, rboxG(0.045, 0.02, 0.24, 0.008), M.gunmetal, 0, 0.068, 0.1);
  mk(g, cylG(0.011, 0.011, 0.26), M.black, 0, 0.035, 0.38);
  mk(g, cylG(0.015, 0.015, 0.03), M.black, 0, 0.035, 0.52);
  const irons = [...ironNotch(g, 0.24, 0.095, 0.075), ...ironPost(g, 0.47, 0.095, 0.05)];
  mk(g, profG([[-0.01, 0.0], [0.034, 0.0], [0.03, -0.02], [0.012, -0.11], [-0.026, -0.114], [-0.028, -0.1], [-0.014, -0.025]], 0.032, 0.004), M.poly);
  triggerGuard(g, 0.04, 0.1, -0.03);
  // 骨架托
  for (const y of [0.05, -0.02]) mk(g, boxG(0.01, 0.01, 0.27), M.black, -0.02, y, -0.15);
  mk(g, rboxG(0.03, 0.11, 0.014, 0.004), M.black, -0.02, 0.0, -0.285);
  const bolt = grp(g, -0.026, 0.05, 0.2);
  mk(bolt, cylG(0.006, 0.006, 0.03), M.steel, -0.012, 0, 0, 0, PI / 2);
  // 螺旋彈匣（大圓筒）
  const mag = grp(g, 0, -0.03, 0.11);
  mk(mag, cylG(0.033, 0.033, 0.33, 20), M.poly, 0, 0, 0.165);
  for (let i = 0; i < 9; i++) mk(mag, new THREE.TorusGeometry(0.0335, 0.003, 6, 20), M.dark, 0, 0, 0.03 + i * 0.034, 0, 0.12);
  mk(mag, cylG(0.034, 0.028, 0.02, 20), M.black, 0, 0, 0.335);
  return { muzzle: [0, 0.035, 0.535], eject: [-0.03, 0.05, 0.16], sight: { y: 0.095, z: 0.24 }, rail: { y: 0.078, z0: 0.0, z1: 0.2, add: true }, under: null, support: [0, -0.065, 0.32], parts: { mag, bolt }, irons, muzzleR: 0.016 };
};

B.uzi = (g, o) => {
  const M = mats();
  const rec = mk(g, rboxG(0.052, 0.07, 0.27, 0.008), M.black, 0, 0.04, 0.05);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) mk(rec, boxG(0.002, 0.03, 0.05), M.gunmetal, s * 0.027, 0.0, -0.08 + i * 0.07);
  mk(g, cylG(0.016, 0.016, 0.03, 14), M.gunmetal, 0, 0.032, 0.2);
  mk(g, cylG(0.008, 0.008, 0.07), M.black, 0, 0.032, 0.24);
  const irons = [...ironNotch(g, -0.07, 0.097, 0.075), ...ironPost(g, 0.17, 0.097, 0.075)];
  mk(g, profG([[-0.02, 0.006], [0.03, 0.006], [0.028, -0.13], [-0.024, -0.13]], 0.034, 0.006), M.poly);
  mk(g, boxG(0.006, 0.04, 0.01), M.gunmetal, 0, -0.03, -0.024);
  triggerGuard(g, 0.04, 0.11, -0.03);
  const bolt = grp(g, 0, 0.08, 0.13);
  mk(bolt, cylG(0.008, 0.008, 0.012, 10), M.steel, 0, 0.004, 0, -PI / 2);
  mk(bolt, boxG(0.008, 0.004, 0.06), M.dark, 0, -0.002, -0.03);
  const mag = grp(g, 0, 0.0, 0.004);
  const H = o.extMag ? 0.24 : 0.17;
  mk(mag, rboxG(0.022, H, 0.03, 0.003), M.black, 0, -H / 2, 0);
  mk(mag, rboxG(0.026, 0.012, 0.034, 0.003), M.black, 0, -H - 0.004, 0);
  if (o.quickMag) mk(mag, boxG(0.012, 0.025, 0.008), M.orange, 0, -H - 0.02, 0.006);
  return { muzzle: [0, 0.032, 0.275], eject: [-0.03, 0.06, 0.06], sight: { y: 0.097, z: -0.07 }, rail: null, under: null, support: [0, -0.02, 0.15], parts: { mag, bolt }, irons, muzzleR: 0.012 };
};

B.glock = (g, o) => {
  const M = mats();
  const slide = grp(g, 0, 0, 0);
  mk(slide, rboxG(0.026, 0.031, 0.19, 0.005), M.black, 0, 0.042, 0.07);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) mk(slide, boxG(0.001, 0.022, 0.0025), M.dark, s * 0.0132, 0.042, -0.015 + i * 0.006);
  mk(slide, boxG(0.001, 0.012, 0.04), M.dark, -0.0131, 0.05, 0.06);
  mk(slide, cylG(0.006, 0.006, 0.006), M.dark, 0, 0.038, 0.164);
  const irons = [...ironNotch(slide, -0.015, 0.064, 0.056), ...ironPost(slide, 0.155, 0.064, 0.056)];
  mk(g, rboxG(0.028, 0.022, 0.17, 0.005), M.poly, 0, 0.016, 0.065);
  mk(g, railG(0.04), M.poly, 0, -0.004, 0.12, PI);
  mk(g, profG([[-0.022, 0.01], [0.03, 0.01], [0.026, -0.012], [0.008, -0.108], [-0.034, -0.112], [-0.04, -0.098], [-0.032, 0.0]], 0.03, 0.005), M.grip);
  triggerGuard(g, 0.03, 0.09, -0.026, M.poly);
  const mag = grp(g, -0.01, -0.01, 0.002);
  mag.rotation.x = 0.33;
  const H = o.extMag ? 0.15 : 0.1;
  mk(mag, rboxG(0.02, H, 0.026, 0.003), M.black, 0, -H / 2, 0);
  mk(mag, rboxG(0.026, 0.01, 0.034, 0.003), M.poly, 0, -H - 0.004, 0);
  if (o.quickMag) mk(mag, boxG(0.012, 0.022, 0.008), M.orange, 0, -H - 0.016, 0.006);
  return { muzzle: [0, 0.038, 0.168], eject: [-0.015, 0.055, 0.06], sight: { y: 0.064, z: -0.015 }, rail: { y: 0.058, z0: 0.0, z1: 0.07, add: true, onSlide: true }, under: null, support: [0.006, -0.05, 0.005], parts: { mag, slide }, irons, muzzleR: 0.011 };
};

B.deagle = (g, o) => {
  const M = mats();
  const slide = grp(g, 0, 0, 0);
  mk(slide, rboxG(0.034, 0.036, 0.26, 0.006), M.chrome, 0, 0.05, 0.09);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) mk(slide, boxG(0.001, 0.026, 0.003), M.gunmetal, s * 0.0172, 0.05, -0.03 + i * 0.007);
  mk(g, rboxG(0.03, 0.02, 0.24, 0.004), M.chrome, 0, 0.077, 0.1);
  mk(g, railG(0.2), M.steel, 0, 0.087, 0.1);
  mk(g, cylG(0.008, 0.008, 0.006), M.dark, 0, 0.05, 0.221);
  const irons = [...ironNotch(slide, -0.03, 0.105, 0.092), ...ironPost(g, 0.21, 0.105, 0.095)];
  mk(g, rboxG(0.034, 0.026, 0.21, 0.005), M.chrome, 0, 0.02, 0.06);
  mk(g, boxG(0.012, 0.02, 0.01), M.steel, 0, 0.065, -0.048, -0.5);
  mk(g, profG([[-0.026, 0.01], [0.032, 0.01], [0.028, -0.012], [0.012, -0.115], [-0.036, -0.12], [-0.044, -0.104], [-0.036, 0.0]], 0.036, 0.006), M.rubber);
  triggerGuard(g, 0.03, 0.1, -0.03, M.chrome);
  const mag = grp(g, -0.012, -0.012, 0.002);
  mag.rotation.x = 0.3;
  const H = o.extMag ? 0.15 : 0.105;
  mk(mag, rboxG(0.022, H, 0.03, 0.003), M.steel, 0, -H / 2, 0);
  mk(mag, rboxG(0.028, 0.01, 0.036, 0.003), M.black, 0, -H - 0.004, 0);
  if (o.quickMag) mk(mag, boxG(0.012, 0.022, 0.008), M.orange, 0, -H - 0.016, 0.006);
  return { muzzle: [0, 0.05, 0.224], eject: [-0.018, 0.062, 0.07], sight: { y: 0.105, z: -0.03 }, rail: { y: 0.087, z0: 0.0, z1: 0.18 }, under: null, support: [0.008, -0.055, 0.005], parts: { mag, slide }, irons, muzzleR: 0.014 };
};

B.pump = (g, o) => {
  const M = mats();
  mk(g, rboxG(0.045, 0.07, 0.23, 0.008), M.black, 0, 0.032, 0.11);
  mk(g, boxG(0.002, 0.024, 0.07), M.dark, -0.023, 0.045, 0.12);
  mk(g, cylG(0.013, 0.013, 0.5), M.black, 0, 0.05, 0.475);
  mk(g, cylG(0.012, 0.012, 0.4), M.gunmetal, 0, 0.008, 0.425);
  mk(g, cylG(0.013, 0.013, 0.02), M.black, 0, 0.008, 0.63);
  mk(g, boxG(0.01, 0.045, 0.012), M.black, 0, 0.03, 0.625);
  const irons = [mk(g, sphG(0.0035, 8), M.brass, 0, 0.066, 0.715)];
  mk(g, profG([[0.0, 0.066], [-0.04, 0.066], [-0.4, 0.034], [-0.42, 0.028], [-0.43, -0.12], [-0.38, -0.125], [-0.09, -0.045], [-0.035, -0.055], [0.01, -0.005]], 0.042, 0.006), M.wood);
  mk(g, boxG(0.044, 0.155, 0.01), M.rubber, 0, -0.045, -0.432, 0.07);
  triggerGuard(g, 0.04, 0.12, -0.03);
  const pump = grp(g, 0, 0.008, 0.45);
  const fe = mk(pump, rboxG(0.05, 0.046, 0.16, 0.012), M.wood, 0, 0, 0);
  for (let i = 0; i < 6; i++) mk(fe, boxG(0.052, 0.04, 0.004), M.dark, 0, -0.004, -0.06 + i * 0.024);
  for (const s of [-1, 1]) mk(pump, boxG(0.003, 0.006, 0.22), M.steel, s * 0.016, 0.01, -0.15);
  const shell = grp(g, 0, -0.005, 0.12);
  mk(shell, cylG(0.0095, 0.0095, 0.05, 12), M.shellRed, 0, 0, 0.01);
  mk(shell, cylG(0.0105, 0.0105, 0.016, 12), M.brass, 0, 0, -0.02);
  shell.visible = false;
  return { muzzle: [0, 0.05, 0.725], eject: [-0.026, 0.045, 0.12], sight: { y: 0.068, z: 0.12 }, rail: { y: 0.067, z0: 0.03, z1: 0.2, add: true }, under: null, support: [0, -0.005, 0.45], parts: { pump, shell }, irons, muzzleR: 0.016 };
};

B.doubleBarrel = (g, o) => {
  const M = mats();
  mk(g, rboxG(0.052, 0.062, 0.11, 0.01), M.steel, 0, 0.025, 0.04);
  for (const s of [-1, 1]) mk(g, new THREE.TorusGeometry(0.014, 0.0012, 4, 14), M.gold, s * 0.0262, 0.025, 0.04, 0, PI / 2);
  mk(g, boxG(0.012, 0.006, 0.04), M.steel, 0, 0.059, 0.0, 0, 0.4);
  mk(g, profG([[0.0, 0.054], [-0.38, 0.032], [-0.4, 0.028], [-0.41, -0.1], [-0.36, -0.106], [-0.06, -0.03], [-0.01, -0.02]], 0.044, 0.006), M.wood);
  mk(g, boxG(0.046, 0.13, 0.01), M.rubber, 0, -0.035, -0.412, 0.07);
  triggerGuard(g, 0.02, 0.09, -0.03, M.steel);
  const barrels = grp(g, 0, 0.0, 0.095);
  for (const s of [-1, 1]) mk(barrels, cylG(0.0138, 0.0135, 0.6, 16), M.black, s * 0.0138, 0.045, 0.3);
  mk(barrels, boxG(0.01, 0.008, 0.6), M.black, 0, 0.061, 0.3);
  mk(barrels, rboxG(0.05, 0.036, 0.2, 0.01), M.wood, 0, 0.018, 0.13);
  const irons = [mk(barrels, sphG(0.0035, 8), M.brass, 0, 0.068, 0.59)];
  const shell = grp(barrels, 0, 0.045, 0.0);
  for (const s of [-1, 1]) {
    mk(shell, cylG(0.0125, 0.0125, 0.008, 12), M.brass, s * 0.0138, 0, 0.004);
  }
  return { muzzle: [0, 0.045, 0.695], eject: null, sight: { y: 0.068, z: 0.095 }, rail: null, under: null, support: [0, 0.0, 0.25], parts: { barrels, shell }, irons, muzzleR: 0.02 };
};

B.kar98k = (g, o) => {
  const M = mats();
  mk(g, profG([[0.62, 0.032], [0.24, 0.032], [0.2, 0.03], [-0.02, 0.028], [-0.06, 0.022], [-0.42, 0.004], [-0.44, 0.0], [-0.445, -0.125], [-0.39, -0.135], [-0.08, -0.05], [0.0, -0.04], [0.06, -0.03], [0.12, -0.04], [0.25, -0.018], [0.62, 0.006]], 0.044, 0.005), M.wood);
  mk(g, rboxG(0.032, 0.016, 0.26, 0.006), M.wood, 0, 0.046, 0.4);
  mk(g, cylG(0.017, 0.017, 0.24, 14), M.gunmetal, 0, 0.042, 0.08);
  mk(g, cylG(0.012, 0.011, 0.75), M.black, 0, 0.035, 0.57);
  for (const z of [0.38, 0.6]) mk(g, rboxG(0.05, 0.05, 0.016, 0.006), M.black, 0, 0.022, z);
  const irons = [...ironNotch(g, 0.25, 0.064, 0.044)];
  const hood = mk(g, cylG(0.011, 0.011, 0.03, 12, true), M.black, 0, 0.058, 0.92);
  hood.scale.y = 0.9;
  irons.push(hood, mk(g, boxG(0.003, 0.02, 0.004), M.black, 0, 0.054, 0.925));
  mk(g, boxG(0.026, 0.008, 0.07), M.black, 0, -0.03, 0.1);
  triggerGuard(g, 0.03, 0.09, -0.032);
  const bolt = grp(g, 0, 0.042, -0.035);
  mk(bolt, cylG(0.009, 0.009, 0.06, 12), M.steel, 0, 0, 0);
  const handle = grp(bolt, 0, 0, 0.012);
  mk(handle, cylG(0.0035, 0.0035, 0.05, 8), M.steel, -0.025, -0.01, 0, 0, PI / 2, 0.4);
  mk(handle, sphG(0.009, 10), M.steel, -0.048, -0.022, 0.0);
  bolt.userData.handle = handle;
  const shell = grp(g, 0, 0.06, 0.12);
  mk(shell, cylG(0.006, 0.004, 0.065, 8), M.brass, 0, 0, 0);
  shell.visible = false;
  return { muzzle: [0, 0.035, 0.95], eject: [-0.02, 0.05, 0.06], sight: { y: 0.064, z: 0.25 }, rail: { y: 0.06, z0: -0.02, z1: 0.2, add: true }, under: null, support: [0, 0.0, 0.42], parts: { bolt, shell }, irons, muzzleR: 0.014 };
};

B.awm = (g, o) => {
  const M = mats();
  mk(g, profG([[0.52, 0.03], [0.05, 0.03], [0.0, 0.05], [-0.46, 0.045], [-0.48, 0.04], [-0.48, -0.13], [-0.43, -0.14], [-0.16, -0.07], [-0.05, -0.115], [0.01, -0.115], [0.035, -0.03], [0.12, -0.035], [0.52, -0.02]], 0.05, 0.007, [[-0.1, -0.012, 0.035, 0.02]]), M.olive);
  mk(g, rboxG(0.05, 0.03, 0.14, 0.01), M.olive, 0, 0.07, -0.3);
  mk(g, cylG(0.021, 0.021, 0.28, 16), M.black, 0, 0.05, 0.14);
  mk(g, railG(0.26), M.black, 0, 0.069, 0.13);
  const bar = mk(g, cylG(0.014, 0.012, 0.72, 14), M.black, 0, 0.05, 0.64);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    mk(bar, boxG(0.003, 0.003, 0.4), M.gunmetal, Math.sin(a) * 0.012, Math.cos(a) * 0.012, -0.05);
  }
  const br = mk(g, cylG(0.021, 0.021, 0.085, 14), M.black, 0, 0.05, 1.04);
  for (let i = 0; i < 3; i++) mk(br, boxG(0.046, 0.008, 0.012), M.dark, 0, 0, -0.025 + i * 0.024);
  for (const s of [-1, 1]) mk(g, boxG(0.008, 0.008, 0.24), M.black, s * 0.014, -0.03, 0.4);
  triggerGuard(g, 0.04, 0.11, -0.035);
  const bolt = grp(g, 0, 0.05, 0.02);
  mk(bolt, cylG(0.011, 0.011, 0.07, 12), M.steel, 0, 0, -0.01);
  const handle = grp(bolt, 0, 0, 0.0);
  mk(handle, cylG(0.004, 0.004, 0.06, 8), M.steel, -0.03, -0.008, 0, 0, PI / 2, 0.3);
  mk(handle, sphG(0.013, 12), M.black, -0.06, -0.018, 0);
  bolt.userData.handle = handle;
  const mag = grp(g, 0, -0.02, 0.15);
  const H = o.extMag ? 0.08 : 0.055;
  mk(mag, rboxG(0.036, H, 0.09, 0.005), M.black, 0, -H / 2, 0);
  return { muzzle: [0, 0.05, 1.085], eject: [-0.025, 0.06, 0.08], sight: { y: 0.085, z: 0.0 }, rail: { y: 0.079, z0: 0.0, z1: 0.26 }, under: null, support: [0, -0.02, 0.36], parts: { mag, bolt }, irons: [], muzzleR: 0.022 };
};

B.m249 = (g, o) => {
  const M = mats();
  mk(g, rboxG(0.06, 0.085, 0.34, 0.008), M.black, 0, 0.035, 0.12);
  mk(g, boxG(0.002, 0.024, 0.08), M.dark, -0.0305, 0.04, 0.14);
  const cover = grp(g, 0, 0.078, 0.24);
  mk(cover, rboxG(0.058, 0.022, 0.2, 0.006), M.black, 0, 0.0, -0.1);
  mk(cover, railG(0.16), M.black, 0, 0.01, -0.1);
  const irons = [];
  irons.push(mk(cover, rboxG(0.026, 0.024, 0.016, 0.004), M.black, 0, 0.022, -0.17));
  mk(g, cylG(0.012, 0.012, 0.56), M.black, 0, 0.045, 0.57);
  mk(g, boxG(0.034, 0.01, 0.2), M.holes, 0, 0.062, 0.42);
  mk(g, cylG(0.01, 0.01, 0.32), M.black, 0, 0.012, 0.45);
  mk(g, rboxG(0.06, 0.05, 0.12, 0.012), M.poly, 0, 0.016, 0.35);
  for (const [x, z] of [[0.02, 0.45], [-0.02, 0.45]]) mk(g, boxG(0.006, 0.05, 0.006), M.black, x, 0.08, z);
  mk(g, boxG(0.046, 0.006, 0.05), M.black, 0, 0.104, 0.45);
  for (const s of [-1, 1]) mk(g, boxG(0.008, 0.008, 0.22), M.black, s * 0.012, -0.004, 0.56);
  irons.push(...ironPost(g, 0.77, 0.112, 0.06));
  mk(g, cylG(0.014, 0.014, 0.05, 12), M.black, 0, 0.045, 0.87);
  mk(g, profG([[-0.05, 0.07], [-0.42, 0.05], [-0.44, 0.05], [-0.44, -0.09], [-0.4, -0.1], [-0.12, -0.02], [-0.05, 0.0]], 0.044, 0.005, [[-0.27, -0.005, 0.1, 0.022]]), M.poly);
  mk(g, profG([[-0.008, 0.0], [0.034, 0.0], [0.03, -0.02], [0.014, -0.108], [-0.026, -0.112], [-0.028, -0.098], [-0.014, -0.024]], 0.03, 0.004), M.grip);
  triggerGuard(g, 0.04, 0.12, -0.03);
  const bolt = grp(g, -0.032, 0.04, 0.24);
  mk(bolt, boxG(0.02, 0.012, 0.016), M.steel, -0.01, 0, 0);
  const mag = grp(g, 0.03, -0.01, 0.12);
  mk(mag, rboxG(0.06, 0.1, 0.11, 0.012), M.oliveSoft, 0.02, -0.05, 0);
  mk(mag, boxG(0.062, 0.02, 0.112), M.olive, 0.02, -0.005, 0);
  for (let i = 0; i < 6; i++) mk(mag, cylG(0.004, 0.004, 0.03, 6), M.brass, 0.002 - i * 0.003, 0.012 + i * 0.008, -0.01, 0, PI / 2);
  return { muzzle: [0, 0.045, 0.9], eject: [-0.034, 0.03, 0.14], sight: { y: 0.112, z: 0.07 }, rail: { y: 0.098, z0: 0.08, z1: 0.22, onCover: true }, under: null, support: [0, 0.0, 0.35], parts: { mag, bolt, cover }, irons, muzzleR: 0.016 };
};

B.bocek = (g, o) => {
  const M = mats();
  // 弓身（直企）：揸住中間
  mk(g, profG([[0.02, 0.055], [0.065, 0.14], [0.08, 0.3], [0.055, 0.31], [0.035, 0.15], [-0.005, 0.07], [-0.03, 0.04], [-0.03, -0.04], [-0.005, -0.07], [0.035, -0.15], [0.055, -0.31], [0.08, -0.3], [0.065, -0.14], [0.02, -0.055]], 0.028, 0.004), M.poly, -0.016, 0, 0);
  mk(g, rboxG(0.03, 0.09, 0.04, 0.01), M.rubber, -0.016, 0, -0.008);
  mk(g, boxG(0.004, 0.03, 0.03), M.orange, -0.031, 0.18, 0.05);
  mk(g, boxG(0.004, 0.03, 0.03), M.orange, -0.031, -0.18, 0.05);
  const string = grp(g, 0, 0, 0);
  for (const s of [1, -1]) {
    const limbs = grp(g, -0.016, s * 0.3, 0.07);
    for (const x of [-0.01, 0.01]) {
      const l = mk(limbs, rboxG(0.008, 0.012, 0.2, 0.004), M.dark, x, s * 0.05, -0.08);
      l.rotation.x = s * 0.55;
    }
    mk(limbs, cylG(0.032, 0.032, 0.012, 20), M.orange, 0, s * 0.11, -0.16, 0, PI / 2);
    mk(limbs, cylG(0.008, 0.008, 0.018, 10), M.steel, 0, s * 0.11, -0.16, 0, PI / 2);
  }
  // 弦：用 Line（3 點：上滑輪、搭箭位、下滑輪）
  const sg = new THREE.BufferGeometry().setFromPoints([V(0, 0.44, -0.12), V(0, 0.02, -0.12), V(0, -0.44, -0.12)]);
  const line = new THREE.Line(sg, M.string);
  string.add(line);
  string.userData.line = line;
  string.userData.rest = -0.12;
  // 箭
  const arrow = grp(g, 0, 0.02, -0.12);
  mk(arrow, cylG(0.004, 0.004, 0.74, 8), M.dark, 0, 0, 0.37);
  mk(arrow, new THREE.ConeGeometry(0.009, 0.04, 4).rotateX(PI / 2), M.steel, 0, 0, 0.76);
  for (let i = 0; i < 3; i++) {
    const f = mk(arrow, boxG(0.001, 0.014, 0.06), i === 0 ? M.orange : M.poly, 0, 0, 0.05);
    f.rotation.z = (i * 2 * PI) / 3;
    f.geometry = boxG(0.001, 0.014, 0.06);
    f.position.set(Math.sin(f.rotation.z) * 0.008, Math.cos(f.rotation.z) * 0.008, 0.05);
  }
  // 瞄準器（3 粒光針）
  const sight = grp(g, 0, 0.075, 0.13);
  mk(sight, new THREE.TorusGeometry(0.018, 0.003, 6, 18), M.dark, 0, 0, 0);
  for (let i = 0; i < 3; i++) mk(sight, sphG(0.0022, 6), new THREE.MeshBasicMaterial({ color: [0x00ff66, 0xffee00, 0xff3355][i] }), 0, -0.008 + i * 0.008, 0);
  mk(g, boxG(0.012, 0.012, 0.13), M.dark, -0.012, 0.075, 0.07);
  return { muzzle: [0, 0.02, 0.78], eject: null, sight: { y: 0.075, z: -0.12 }, rail: null, under: null, support: [-0.016, 0, 0], parts: { string, arrow }, irons: [sight], muzzleR: 0.01, bow: true };
};

B.flamethrower = (g, o) => {
  const M = mats();
  mk(g, rboxG(0.07, 0.08, 0.3, 0.012), M.gunmetal, 0, 0.045, 0.08);
  for (const s of [-1, 1]) mk(g, boxG(0.002, 0.05, 0.2), M.hazard, s * 0.0355, 0.045, 0.08);
  mk(g, cylG(0.018, 0.018, 0.6, 14), M.black, 0, 0.055, 0.53);
  mk(g, cylG(0.034, 0.034, 0.36, 18, true), M.holes, 0, 0.055, 0.6);
  for (const z of [0.42, 0.78]) mk(g, cylG(0.036, 0.036, 0.012, 18), M.gunmetal, 0, 0.055, z);
  mk(g, cylG(0.022, 0.012, 0.05, 12), M.brass, 0, 0.055, 0.825);
  const pilot = mk(g, new THREE.ConeGeometry(0.008, 0.035, 8).rotateX(PI / 2), M.blueFlame, 0, 0.032, 0.86);
  mk(g, cylG(0.004, 0.004, 0.5, 6), M.copper, 0, 0.032, 0.6);
  mk(g, cylG(0.016, 0.016, 0.1, 10), M.rubber, 0, -0.04, 0.36, PI / 2);
  mk(g, profG([[-0.01, 0.005], [0.034, 0.005], [0.03, -0.02], [0.014, -0.108], [-0.026, -0.112], [-0.028, -0.098], [-0.014, -0.024]], 0.032, 0.004), M.grip);
  triggerGuard(g, 0.04, 0.12, -0.03);
  mk(g, cylG(0.015, 0.015, 0.16), M.black, 0, 0.045, -0.14);
  mk(g, rboxG(0.04, 0.1, 0.02, 0.006), M.rubber, 0, 0.02, -0.22);
  const irons = [...ironNotch(g, 0.0, 0.11, 0.085), ...ironPost(g, 0.6, 0.11, 0.088)];
  // 油缸（左邊 +x）
  const tank = grp(g, 0.07, 0.03, 0.06);
  mk(tank, cylG(0.045, 0.045, 0.24, 20), M.red, 0, 0, 0);
  mk(tank, sphG(0.045, 16), M.red, 0, 0, 0.12).scale.z = 0.5;
  mk(tank, sphG(0.045, 16), M.red, 0, 0, -0.12).scale.z = 0.5;
  mk(tank, cylG(0.046, 0.046, 0.04, 20), M.hazard, 0, 0, 0.03);
  const valve = mk(tank, new THREE.TorusGeometry(0.018, 0.004, 6, 16), M.steel, 0, 0.06, -0.06, PI / 2);
  mk(tank, cylG(0.004, 0.004, 0.02, 6), M.steel, 0, 0.05, -0.06, PI / 2);
  const hose = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.03, 0.12), V(-0.01, 0.06, 0.18), V(-0.04, 0.05, 0.22), V(-0.065, 0.04, 0.2)]), 12, 0.008, 6, false);
  mk(tank, hose, M.rubber);
  tank.userData.valve = valve;
  const gauge = grp(g, 0, 0.095, 0.12);
  mk(gauge, cylG(0.02, 0.02, 0.012, 16), M.steel, 0, 0, 0, -PI / 2);
  mk(gauge, cylG(0.017, 0.017, 0.002, 16), M.gaugeFace, 0, 0.0065, 0, -PI / 2);
  const needle = mk(gauge, boxG(0.002, 0.001, 0.014), M.red, 0, 0.008, 0.004);
  gauge.userData.needle = needle;
  return { muzzle: [0, 0.055, 0.87], eject: null, sight: { y: 0.11, z: 0.0 }, rail: null, under: null, support: [0, -0.04, 0.36], parts: { mag: tank, pilot, gauge }, irons, muzzleR: 0.024 };
};

// ================= 近戰（握把原點，沿 +z） =================
const MB = {};
MB.knife = (g) => {
  const M = mats();
  const h = mk(g, cylG(0.014, 0.013, 0.12, 12), M.rubber, 0, 0, -0.05);
  for (let i = 0; i < 5; i++) mk(h, cylG(0.0145, 0.0145, 0.004, 12), M.dark, 0, 0, -0.045 + i * 0.022);
  mk(g, cylG(0.012, 0.015, 0.012, 12), M.steel, 0, 0, -0.115);
  mk(g, rboxG(0.012, 0.05, 0.01, 0.003), M.steel, 0, 0, 0.012);
  mk(g, profG([[0.017, -0.013], [0.017, 0.017], [0.16, 0.017], [0.205, 0.0], [0.17, -0.013]], 0.004, 0.0012), M.blade);
  mk(g, boxG(0.0045, 0.006, 0.12), M.bladeDark, 0, 0.012, 0.08);
  return { tip: [0, 0, 0.2], length: 0.33 };
};
MB.crowbar = (g) => {
  const M = mats();
  mk(g, cylG(0.011, 0.011, 0.6, 8), M.red, 0, 0, 0.21);
  mk(g, boxG(0.024, 0.006, 0.05), M.steel, 0, 0.004, -0.1, 0.25);
  const hook = mk(g, new THREE.TorusGeometry(0.04, 0.011, 8, 16, PI * 1.15), M.red, 0, 0.04, 0.51, 0, PI / 2, -PI / 2);
  mk(hook, boxG(0.026, 0.006, 0.03), M.steel, 0.0, 0.04, 0.0);
  return { tip: [0, 0.08, 0.5], length: 0.68 };
};
MB.bat = (g) => {
  const M = mats();
  const pts = [[0.0, 0.0], [0.029, 0.0], [0.03, 0.012], [0.017, 0.03], [0.015, 0.25], [0.022, 0.42], [0.033, 0.66], [0.034, 0.8], [0.028, 0.84], [0.0, 0.845]].map(([r, y]) => new THREE.Vector2(r, y));
  mk(g, cached('batLathe', () => new THREE.LatheGeometry(pts, 18).rotateX(PI / 2)), M.woodLight, 0, 0, -0.07);
  mk(g, cylG(0.017, 0.016, 0.2, 14), M.rubber, 0, 0, 0.06);
  return { tip: [0, 0, 0.77], length: 0.85 };
};
MB.machete = (g) => {
  const M = mats();
  mk(g, rboxG(0.022, 0.03, 0.13, 0.008), M.poly, 0, 0, -0.04);
  mk(g, rboxG(0.012, 0.04, 0.008, 0.003), M.black, 0, -0.003, 0.03);
  mk(g, profG([[0.03, -0.016], [0.03, 0.018], [0.38, 0.036], [0.46, 0.012], [0.44, -0.028], [0.2, -0.026]], 0.003, 0.001), M.blade);
  return { tip: [0, 0, 0.45], length: 0.58 };
};
MB.icePick = (g) => {
  const M = mats();
  mk(g, rboxG(0.026, 0.034, 0.4, 0.008), M.black, 0, 0, 0.12);
  mk(g, rboxG(0.03, 0.038, 0.16, 0.01), M.rubber, 0, 0, -0.01);
  const head = grp(g, 0, 0, 0.32);
  mk(head, rboxG(0.03, 0.05, 0.04, 0.006), M.orange, 0, 0, 0);
  const spike = mk(head, new THREE.ConeGeometry(0.012, 0.16, 6), M.steel, 0, -0.1, 0.012, 0.18, 0, PI);
  spike.rotation.x = -0.25;
  mk(head, rboxG(0.03, 0.07, 0.012, 0.003), M.steel, 0, 0.055, 0.004, 0.1);
  return { tip: [0, -0.17, 0.34], length: 0.45 };
};
MB.fireAxe = (g) => {
  const M = mats();
  mk(g, cylG(0.016, 0.016, 0.74, 12), M.yellow, 0, 0, 0.26);
  mk(g, cylG(0.018, 0.018, 0.22, 12), M.rubber, 0, 0, -0.01);
  const head = grp(g, 0, 0, 0.6);
  mk(head, profG([[-0.03, 0.0], [0.03, 0.0], [0.05, 0.13], [-0.05, 0.13]], 0.022, 0.004), M.red);
  mk(head, boxG(0.012, 0.012, 0.1), M.steel, 0, 0.134, 0);
  mk(head, new THREE.ConeGeometry(0.014, 0.1, 4).rotateX(PI), M.red, 0, -0.06, 0);
  return { tip: [0, 0.14, 0.6], length: 0.75 };
};
MB.katana = (g) => {
  const M = mats();
  mk(g, rboxG(0.026, 0.034, 0.26, 0.012), M.wrap, 0, 0, -0.08);
  mk(g, rboxG(0.028, 0.036, 0.02, 0.008), M.gold, 0, 0, -0.215);
  mk(g, cylG(0.045, 0.045, 0.008, 20), M.gold, 0, 0, 0.055).scale.set(0.8, 1, 1);
  mk(g, rboxG(0.012, 0.03, 0.025, 0.003), M.gold, 0, 0, 0.07);
  const pts = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    pts.push([0.08 + t * 0.66, 0.014 + Math.pow(t, 2) * 0.05 + (t > 0.93 ? -(t - 0.93) * 0.2 : 0)]);
  }
  pts.push([0.76, 0.05]);
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    pts.push([0.08 + t * 0.66, -0.014 + Math.pow(t, 2) * 0.05 - (1 - t) * 0.002]);
  }
  mk(g, profG(pts.map(([a, b]) => [r3(a), r3(b)]), 0.005, 0.0015), M.blade);
  return { tip: [0, 0.05, 0.76], length: 1.0 };
};
MB.sledgehammer = (g) => {
  const M = mats();
  mk(g, cylG(0.017, 0.015, 0.84, 12), M.wood, 0, 0, 0.3);
  mk(g, rboxG(0.075, 0.18, 0.075, 0.01), M.gunmetal, 0, 0, 0.72);
  for (const s of [-1, 1]) mk(g, boxG(0.078, 0.008, 0.078), M.steel, 0, s * 0.088, 0.72);
  return { tip: [0, 0.09, 0.72], length: 0.85 };
};

// ================= 配件 =================
// 喺 parent 嘅 (0, y, z) 起（y = 導軌頂）；回傳 { centerY, rearZ, mesh }
function buildOptic(parent, id, y, z) {
  const M = mats();
  const g = grp(parent, 0, y, z);
  if (id === 'redDot') {
    mk(g, rboxG(0.026, 0.008, 0.04, 0.003), M.black, 0, 0.004, 0);
    mk(g, rboxG(0.03, 0.01, 0.044, 0.003), M.black, 0, 0.011, 0);
    mk(g, cylG(0.0145, 0.0145, 0.045, 18, true), M.hood, 0, 0.03, 0);
    for (const dz of [-0.0215, 0.0215]) mk(g, new THREE.TorusGeometry(0.0145, 0.0022, 6, 18), M.black, 0, 0.03, dz);
    mk(g, new THREE.CircleGeometry(0.0135, 18), M.glass, 0, 0.03, 0.012);
    mk(g, cylG(0.006, 0.006, 0.01, 10), M.black, -0.019, 0.03, 0.0, 0, PI / 2);
    mk(g, cylG(0.006, 0.006, 0.01, 10), M.black, 0, 0.047, 0.0, -PI / 2);
    const dot = mk(g, new THREE.PlaneGeometry(0.006, 0.006), M.dot, 0, 0.03, 0.0125);
    dot.rotation.y = PI;
    return { centerY: y + 0.03, rearZ: z - 0.022, reticle: dot };
  }
  if (id === 'holo') {
    mk(g, rboxG(0.03, 0.012, 0.08, 0.003), M.black, 0, 0.006, 0);
    mk(g, rboxG(0.034, 0.012, 0.03, 0.004), M.black, 0, 0.012, -0.02);
    for (const s of [-1, 1]) mk(g, rboxG(0.005, 0.04, 0.05, 0.002), M.black, s * 0.017, 0.032, 0.012);
    mk(g, rboxG(0.038, 0.006, 0.05, 0.002), M.black, 0, 0.054, 0.012);
    mk(g, new THREE.PlaneGeometry(0.03, 0.03), M.glass, 0, 0.033, 0.03);
    const ret = mk(g, new THREE.PlaneGeometry(0.022, 0.022), M.holoRet, 0, 0.033, 0.031);
    ret.rotation.y = PI;
    return { centerY: y + 0.033, rearZ: z - 0.03, reticle: ret };
  }
  const big = id === 'scope8x';
  const L = big ? 0.32 : 0.22;
  const r = big ? 0.017 : 0.015;
  const cy = 0.042;
  for (const dz of [-L * 0.22, L * 0.22]) {
    mk(g, boxG(0.024, 0.016, 0.022), M.black, 0, 0.008, dz);
    mk(g, new THREE.TorusGeometry(r + 0.002, 0.004, 6, 18), M.black, 0, cy, dz);
  }
  mk(g, cylG(r, r, L * 0.6, 20), M.black, 0, cy, 0);
  mk(g, cylG(r, big ? 0.03 : 0.024, 0.06, 20), M.black, 0, cy, L * 0.3 + 0.03);
  mk(g, cylG(big ? 0.03 : 0.024, big ? 0.03 : 0.024, 0.03, 20), M.black, 0, cy, L * 0.3 + 0.075);
  mk(g, new THREE.CircleGeometry((big ? 0.03 : 0.024) - 0.002, 20), M.lens, 0, cy, L * 0.3 + 0.091);
  mk(g, cylG(0.02, r, 0.04, 20), M.black, 0, cy, -L * 0.3 - 0.02);
  mk(g, cylG(0.021, 0.021, 0.04, 20), M.rubber, 0, cy, -L * 0.3 - 0.055);
  mk(g, new THREE.CircleGeometry(0.018, 20), M.lens, 0, cy, -L * 0.3 - 0.0755).rotation.y = PI;
  mk(g, cylG(0.009, 0.009, 0.018, 12), M.black, 0, cy + r + 0.008, 0, -PI / 2);
  mk(g, cylG(0.009, 0.009, 0.018, 12), M.black, -r - 0.008, cy, 0, 0, 0, PI / 2);
  if (big) mk(g, cylG(0.007, 0.007, 0.014, 10), M.red, r + 0.006, cy, 0, 0, 0, PI / 2);
  return { centerY: y + cy, rearZ: z - L * 0.3 - 0.075 };
}
function buildGrip(parent, id, y, z) {
  const M = mats();
  const g = grp(parent, 0, y, z);
  mk(g, rboxG(0.022, 0.008, 0.04, 0.003), M.black, 0, -0.004, 0);
  if (id === 'vGrip') {
    mk(g, cylG(0.014, 0.013, 0.085, 14), M.poly, 0, -0.05, 0, -PI / 2);
    for (let i = 0; i < 4; i++) mk(g, cylG(0.0145, 0.0145, 0.004, 14), M.dark, 0, -0.025 - i * 0.016, 0, -PI / 2);
    return [0, y - 0.05, z];
  }
  mk(g, profG([[-0.03, 0.0], [0.03, 0.0], [0.035, -0.006], [-0.02, -0.04], [-0.032, -0.036]], 0.024, 0.004), M.poly);
  return [0, y - 0.025, z - 0.01];
}
function buildMuzzle(parent, id, at, r) {
  const M = mats();
  const g = grp(parent, ...at);
  if (id === 'suppressor') {
    const R = Math.max(0.017, r * 1.15);
    mk(g, cylG(R, R, 0.17, 20), M.black, 0, 0, 0.085);
    mk(g, cylG(R * 0.9, R * 0.6, 0.012, 20), M.black, 0, 0, 0.176);
    for (const dz of [0.03, 0.14]) mk(g, cylG(R + 0.0008, R + 0.0008, 0.004, 20), M.gunmetal, 0, 0, dz);
    return 0.18;
  }
  const R = Math.max(0.014, r);
  const c = mk(g, cylG(R, R, 0.055, 14), M.gunmetal, 0, 0, 0.0275);
  for (let i = 0; i < 3; i++) mk(c, boxG(R * 1.2, 0.004, 0.008), M.dark, 0, R * 0.7, -0.015 + i * 0.015);
  return 0.055;
}
function buildMagAttachment(g, id) {
  const M = mats();
  const at = id === 'extMag' ? straightMag(g, [0, 0, 0], { w: 0.028, h: 0.08, l: 0.065, mat: M.poly, ext: true }) : straightMag(g, [0, 0, 0], { w: 0.028, h: 0.08, l: 0.065, mat: M.gunmetal, quick: true });
  at.position.y = 0.05;
}

// ================= 主函數 =================
export function buildGunModel(id, { attachments = {} } = {}) {
  const root = new THREE.Group();
  root.name = `gun:${id}`;
  const ud = { kind: 'gun', muzzle: V(), eject: null, support: V(), sight: { y: 0.08, z: 0, relief: 0.14 }, optic: null, reticle: null, overlay: false, parts: {}, length: 0.5 };
  root.userData = ud;
  if (MELEES[id]) {
    const r = (MB[id] || MB.knife)(root);
    ud.kind = 'melee';
    ud.tip = V(...r.tip);
    ud.length = r.length;
    ud.muzzle.copy(ud.tip);
    return root;
  }
  if (ATTACHMENTS[id]) {
    ud.kind = 'attachment';
    const a = ATTACHMENTS[id];
    if (a.slot === 'scope') buildOptic(root, id, 0, 0);
    else if (a.slot === 'grip') buildGrip(root, id, 0.05, 0);
    else if (a.slot === 'muzzle') buildMuzzle(root, id, [0, 0, -0.08], 0.016);
    else buildMagAttachment(root, id);
    return root;
  }
  const G = GUNS[id];
  const builder = B[id];
  if (!G || !builder) {
    // 唔知係咩：一個灰盒
    mk(root, rboxG(0.05, 0.08, 0.3, 0.01), mats().gunmetal, 0, 0.03, 0.1);
    ud.muzzle.set(0, 0.03, 0.26);
    return root;
  }
  const att = { ...attachments };
  if (!att.scope && G.scope) att.scope = G.scope;
  const ok = (slot) => att[slot] && ATTACHMENTS[att[slot]]?.slot === slot && (G.slots.includes(slot) || att[slot] === G.scope);
  const o = { extMag: ok('mag') && att.mag === 'extMag', quickMag: ok('mag') && att.mag === 'quickMag' };
  const r = builder(root, o);
  ud.muzzle.set(...r.muzzle);
  ud.eject = r.eject ? V(...r.eject) : null;
  ud.support.set(...r.support);
  ud.sight = { y: r.sight.y, z: r.sight.z, relief: r.relief || (r.bow ? 0.6 : id === 'glock' || id === 'deagle' ? 0.5 : 0.3) };
  ud.parts = r.parts || {};
  ud.length = r.muzzle[2] + 0.45;
  ud.bow = !!r.bow;
  // 🔭 鏡
  if (ok('scope') && r.rail) {
    const host = r.rail.onSlide ? r.parts.slide : r.rail.onCover ? r.parts.cover : root;
    const toHost = (z) => (r.rail.onCover ? z - 0.24 : z);
    const yHost = (y) => (r.rail.onCover ? y - 0.078 : y);
    let top = r.rail.y;
    if (r.rail.add) {
      const len = Math.max(0.08, r.rail.z1 - r.rail.z0);
      mk(host, rboxG(0.024, 0.008, len, 0.002), mats().black, 0, yHost(r.rail.y) + 0.004, toHost((r.rail.z0 + r.rail.z1) / 2));
      mk(host, railG(len), mats().black, 0, yHost(r.rail.y) + 0.007, toHost((r.rail.z0 + r.rail.z1) / 2));
      top = r.rail.y + 0.017;
    } else top = r.rail.y + 0.01;
    const isScope = att.scope === 'scope4x' || att.scope === 'scope8x';
    const zc = isScope ? (r.rail.z0 + r.rail.z1) / 2 : r.rail.z0 + (r.rail.z1 - r.rail.z0) * 0.35;
    const op = buildOptic(host, att.scope, yHost(top), toHost(zc));
    ud.sight = { y: op.centerY, z: op.rearZ, relief: isScope ? 0.09 : 0.24 };
    ud.optic = att.scope;
    ud.reticle = ATTACHMENTS[att.scope].reticle || null;
    ud.overlay = !!ATTACHMENTS[att.scope].overlay;
    ud.parts.reticle = op.reticle || null;
    for (const m of r.irons || []) m.visible = false;
  }
  // ✊ 握把
  if (ok('grip') && r.under) ud.support.set(...buildGrip(root, att.grip, r.under.y, r.under.z));
  // 🔇 槍口
  if (ok('muzzle')) {
    const len = buildMuzzle(root, att.muzzle, r.muzzle, r.muzzleR || 0.014);
    ud.muzzle.z += len;
    ud.suppressed = att.muzzle === 'suppressor';
    ud.length += len;
  }
  root.traverse((m) => {
    if (m.isMesh) m.frustumCulled = false;
  });
  return root;
}

// 一粒子彈殼／霰彈殼（gunHand.js 拋出去）
export function shellCasing(kind = 'brass') {
  const M = mats();
  if (kind === 'shell') {
    const g = new THREE.Group();
    mk(g, cylG(0.0095, 0.0095, 0.05, 10), M.shellRed, 0, 0, 0.008);
    mk(g, cylG(0.0105, 0.0105, 0.016, 10), M.brass, 0, 0, -0.022);
    return g;
  }
  return new THREE.Mesh(cylG(0.0045, 0.0042, kind === 'big' ? 0.05 : 0.022, 8), M.brass);
}
// 掟嘅嘢模型（拎喺手）
export function buildThrowable(id) {
  const M = mats();
  const g = new THREE.Group();
  if (id === 'grenade') {
    mk(g, sphG(0.032, 14), M.olive, 0, 0, 0).scale.set(1, 1.15, 1);
    mk(g, cylG(0.012, 0.012, 0.025, 10), M.gunmetal, 0, 0.042, 0, -PI / 2);
    mk(g, boxG(0.008, 0.06, 0.012), M.gunmetal, 0.0, 0.03, -0.018, 0.15);
    mk(g, new THREE.TorusGeometry(0.01, 0.0018, 5, 12), M.steel, 0.018, 0.048, 0, 0, PI / 2);
  } else if (id === 'flare') {
    mk(g, cylG(0.016, 0.016, 0.16, 12), M.red, 0, 0, 0, -PI / 2);
    mk(g, cylG(0.017, 0.017, 0.025, 12), M.dark, 0, 0.09, 0, -PI / 2);
    mk(g, boxG(0.034, 0.03, 0.002), M.yellow, 0, -0.02, 0.0165);
  } else {
    mk(g, cylG(0.003, 0.003, 0.1, 6), M.dark, 0, 0, 0);
    mk(g, new THREE.ConeGeometry(0.004, 0.025, 6).rotateX(PI / 2), M.steel, 0, 0, 0.06);
    for (let i = 0; i < 3; i++) mk(g, boxG(0.001, 0.012, 0.03), new THREE.MeshStandardMaterial({ color: 0x7cfc00 }), Math.sin(i * 2.1) * 0.005, Math.cos(i * 2.1) * 0.005, -0.04, 0, 0, i * 2.1);
  }
  return g;
}

// ================= 背包圖 =================
const ICON = new Map();
let iconR = null;
let iconScene = null;
const ICON_SIZE = 160;
export function gunIcon(id, att) {
  const key = `${id}|${att ? JSON.stringify(att) : ''}`;
  if (ICON.has(key)) return ICON.get(key);
  let url = '';
  try {
    if (!iconR) {
      iconR = makeThumbRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      iconR.setPixelRatio?.(1);
      iconR.setSize(ICON_SIZE, ICON_SIZE);
      iconR.outputColorSpace = THREE.SRGBColorSpace;
      iconR.toneMapping = THREE.ACESFilmicToneMapping;
      iconR.toneMappingExposure = 1.6;
      iconR.setClearColor(0x000000, 0);
      iconScene = new THREE.Scene();
      iconScene.add(new THREE.HemisphereLight(0xeaf2ff, 0x30343a, 1.6));
      const key1 = new THREE.DirectionalLight(0xffffff, 2.4);
      key1.position.set(-1, 1.2, 0.6);
      iconScene.add(key1);
      const rim = new THREE.DirectionalLight(0xbfdcff, 1.2);
      rim.position.set(-0.4, 0.3, -1.2);
      iconScene.add(rim);
    }
    const m = buildGunModel(id, { attachments: att || {} });
    const holder = new THREE.Group();
    holder.add(m);
    const kind = m.userData.kind;
    if (kind === 'melee') holder.rotation.x = -PI / 4;
    else if (kind === 'gun' && !m.userData.bow) holder.rotation.x = m.userData.length > 0.85 ? -0.5 : 0.05;
    if (m.userData.bow) holder.rotation.x = 0;
    iconScene.add(holder);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    const size = box.getSize(V());
    const c = box.getCenter(V());
    const half = Math.max(size.z, size.y) * 0.56 + 0.005;
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, 10);
    cam.position.set(c.x - 2, c.y + 0.25 * half, c.z);
    cam.lookAt(c.x, c.y, c.z);
    iconR.render(iconScene, cam);
    url = iconR.domElement.toDataURL('image/png');
    iconScene.remove(holder);
  } catch (e) {
    url = '';
  }
  ICON.set(key, url);
  return url;
}
