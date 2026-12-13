// 🏔️ MOUNTAIN TITAN（Issue #38 小朋友 2026-12-11：「titan peaks event … rocks break through them to get the mountain titan
//   ( make it look good not blocky)」）—— Titan Peaks 活動（src/titanEvent.js）打爛石頭之後醒過嚟、跟你返屋企嘅 Eternal 寵物
// 「唔好方塊」：全部用圓碌碌、雕出嚟嘅石：Icosahedron／Lathe／Cone 加 3D 雜訊（fbm）推凹凸，再計平滑法線 → 好似真石雕
//   🗿 花崗岩身（平滑灰石紋 + 會發光嘅金礦脈：emissiveMap）、金色皇冠（尖頂 + 琥珀寶石）、琥珀色眼 + 心口一粒琥珀心
//   ⛰️ 兩邊膊頭係兩座雪山（青苔、雪頂）：左膊頭有個鷹巢 + 一隻坐喺度嘅老鷹；右膊頭有松樹 + 一條瀑布沿住手臂流落嚟
//   🪨 背脊一排石峰、石鬚、大石拳（指節 + 金護腕）、身邊慢慢轉嘅浮石（有金礦）、一隻老鷹喺頭頂打圈
// 動畫：呼吸、頭慢慢轉、手臂擺、浮石轉、瀑布流、老鷹拍翼；每 STOMP_EVERY 秒抬腳「踩」一下地（塵圈 + 眼／心／礦脈閃）
//   userData.roarNow()：即刻舉手吼一聲（titanEvent.js 醒嚟動畫用）；userData.setAwake(k)：0 = 石頭咁瞓住（唔發光）→ 1 = 醒晒
// 面向 -z。回傳 Group：userData.animate(time, moving)、userData.height、userData.move

import * as THREE from 'three';
import { specialK } from './petAnim.js'; // 🐾 Issue #39：簽名動作

const PI = Math.PI;
const S = 2.3; // 成隻放大（Eternal 大隻寵物，同 Xenoarch Rex 差唔多高）
const STOMP_EVERY = 9; // 秒
import { MOUNTAIN_TITAN } from './data/titan.js';
export { MOUNTAIN_TITAN };

// ---------- 3D 雜訊（凹凸石）----------
const h3 = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, k) => a + (b - a) * k;
  const c = (dx, dy, dz) => h3(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.13, y * 2.13, z * 2.13) * 0.28 + vnoise(x * 4.37, y * 4.37, z * 4.37) * 0.12;

// 平滑法線：同一個位置嘅頂點用同一條法線（冇咗一塊塊方塊面，但凹凸仲喺度）
function smoothNormals(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const acc = new Map();
  const key = (i) => `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    const a = acc.get(k) || [0, 0, 0];
    a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i);
    acc.set(k, a);
  }
  for (let i = 0; i < pos.count; i++) {
    const a = acc.get(key(i));
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    nor.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  return g;
}
// 將一個形狀嘅每個頂點沿住「由中心向外」方向推（雜訊），再放大縮細
function displace(g, { amp = 0.15, freq = 1.7, seed = 0, sx = 1, sy = 1, sz = 1, axisY = false }) {
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * freq + seed * 7.1, v.y * freq + seed * 3.3, v.z * freq - seed * 5.7) - 0.5;
    if (axisY) {
      // Lathe／Cone：淨係打橫推（唔好令頂底變形）
      const r = Math.hypot(v.x, v.z);
      if (r > 1e-4) {
        const k = 1 + amp * 2 * n;
        v.x *= k;
        v.z *= k;
      }
    } else v.multiplyScalar(1 + amp * 2 * n);
    p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
  }
  return smoothNormals(g);
}
const geos = new Map();
const cached = (key, make) => {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
};
// 一嚿圓石（半徑 1，sx/sy/sz 拉長）
export const rockGeo = (sx = 1, sy = 1, sz = 1, seed = 0, amp = 0.16, detail = 2) =>
  cached(`r${sx},${sy},${sz},${seed},${amp},${detail}`, () => displace(new THREE.IcosahedronGeometry(1, detail), { amp, seed, sx, sy, sz }));
// 一座尖山（圓錐 + 雜訊）
export const peakGeo = (r, h, seed = 0, amp = 0.22) =>
  cached(`p${r},${h},${seed},${amp}`, () => {
    const g = new THREE.ConeGeometry(r, h, 22, 8);
    // 尖頂歪少少（似真山）
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / h + 0.5;
      p.setX(i, p.getX(i) + y * y * r * 0.25);
    }
    return displace(g, { amp, freq: 2.4 / Math.max(r, 0.3), seed, axisY: true });
  });
// 車床形（身）：pts = [[半徑, 高度], ...]
const latheGeo = (key, pts, seed, amp, sz = 1) =>
  cached(`l${key}`, () => displace(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 36), { amp, freq: 2.2, seed, sz, axisY: true }));

// ---------- 紋理：平滑花崗岩 + 金礦脈（另一張發光圖淨係礦脈）----------
let texCache = null;
export function titanTextures() {
  if (texCache) return texCache;
  const N = 512;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    return c;
  };
  const base = mk();
  const glow = mk();
  const g = base.getContext('2d');
  const e = glow.getContext('2d');
  let s = 91;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  g.fillStyle = '#b2aeb6';
  g.fillRect(0, 0, N, N);
  // 柔和石斑（四邊重複畫 → 無縫）
  const wrap = (fn) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) fn(dx, dy); };
  for (let i = 0; i < 260; i++) {
    const x = r() * N, y = r() * N, rad = 12 + r() * 60;
    const tone = r();
    const col = tone < 0.4 ? `rgba(110,104,118,${0.12 + r() * 0.18})` : tone < 0.75 ? `rgba(176,170,166,${0.18 + r() * 0.2})` : `rgba(150,124,100,${0.15 + r() * 0.2})`;
    wrap((dx, dy) => {
      const grd = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
      grd.addColorStop(0, col);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
    });
  }
  // 花崗岩細點
  for (let i = 0; i < 9000; i++) {
    const v = r();
    g.fillStyle = v < 0.35 ? `rgba(60,56,66,${0.15 + r() * 0.25})` : v < 0.85 ? `rgba(210,205,200,${0.2 + r() * 0.3})` : `rgba(180,150,110,${0.3})`;
    g.fillRect(r() * N, r() * N, 1 + r() * 1.6, 1 + r() * 1.6);
  }
  // 裂紋（深色）
  g.strokeStyle = 'rgba(50,44,56,0.35)';
  g.lineWidth = 1.4;
  for (let i = 0; i < 18; i++) {
    let x = r() * N, y = r() * N;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.5) * 50;
      y += (r() - 0.5) * 50;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // 金礦脈：彎彎曲曲（bezier），底圖畫暗金 + 亮金，發光圖畫白色
  e.fillStyle = '#000';
  e.fillRect(0, 0, N, N);
  const veins = [];
  for (let i = 0; i < 7; i++) {
    let x = r() * N, y = r() * N;
    const pts = [[x, y]];
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.5) * 120;
      y += (r() - 0.3) * 90;
      pts.push([x, y]);
    }
    veins.push(pts);
    // 分叉
    const [bx, by] = pts[2 + Math.floor(r() * 3)];
    veins.push([[bx, by], [bx + (r() - 0.5) * 80, by + r() * 60], [bx + (r() - 0.5) * 140, by + r() * 120]]);
  }
  const stroke = (ctx, pts, w, col, blur = 0, glowCol = null) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.shadowBlur = blur;
    ctx.shadowColor = glowCol || col;
    wrap((dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0] + dx, pts[0][1] + dy);
      for (let k = 1; k < pts.length - 1; k++) {
        const mx = (pts[k][0] + pts[k + 1][0]) / 2, my = (pts[k][1] + pts[k + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[k][0] + dx, pts[k][1] + dy, mx + dx, my + dy);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last[0] + dx, last[1] + dy);
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
  };
  for (const pts of veins) {
    stroke(g, pts, 7, 'rgba(110,70,10,0.75)');
    stroke(g, pts, 3, '#ffcf4a', 6, '#ffb300');
    stroke(e, pts, 3.2, '#ffffff', 8, '#ffcc66');
  }
  // 金粒
  for (let i = 0; i < 160; i++) {
    const x = r() * N, y = r() * N, w = 1 + r() * 2;
    g.fillStyle = r() < 0.5 ? '#ffe082' : '#ffb300';
    g.fillRect(x, y, w, w);
    e.fillStyle = '#ffffff';
    e.fillRect(x, y, w, w);
  }
  const tex = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.5, 1.5);
    t.anisotropy = 4;
    return t;
  };
  texCache = { map: tex(base), glow: tex(glow) };
  texCache.map.colorSpace = THREE.SRGBColorSpace;
  return texCache;
}

// 瀑布紋理（白藍條紋，向下流）
let waterTex = null;
function waterTexture() {
  if (waterTex) return waterTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 64, 0);
  grd.addColorStop(0, 'rgba(160,220,255,0)');
  grd.addColorStop(0.2, 'rgba(170,225,255,0.75)');
  grd.addColorStop(0.5, 'rgba(225,245,255,0.95)');
  grd.addColorStop(0.8, 'rgba(170,225,255,0.75)');
  grd.addColorStop(1, 'rgba(160,220,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 256);
  let s = 3;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 70; i++) {
    const x = 8 + r() * 48;
    g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`;
    g.fillRect(x, r() * 256, 1.5 + r() * 2.5, 18 + r() * 50);
  }
  waterTex = new THREE.CanvasTexture(c);
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  return waterTex;
}
// 柔和圓點（光暈／塵）
let softTex = null;
export function softDot() {
  if (softTex) return softTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  softTex = new THREE.CanvasTexture(c);
  return softTex;
}

// 花崗岩物料（每隻自己一份：醒嚟／踩地閃光唔會影響其他隻）
export function graniteMat(tint = 0xffffff, glow = 0.9) {
  const t = titanTextures();
  return new THREE.MeshStandardMaterial({ color: tint, map: t.map, emissiveMap: t.glow, emissive: 0xffb300, emissiveIntensity: glow, roughness: 0.88, metalness: 0.04 });
}

function mesh(parent, geo, mat, x = 0, y = 0, z = 0, shadow = false) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  if (shadow) o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const pivotAt = (parent, x, y, z) => {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
};

// 🦅 老鷹（圓身、白頭、黃嘴、兩隻扁翼）
function buildEagle(mats) {
  const e = new THREE.Group();
  const body = mesh(e, rockGeo(0.11, 0.1, 0.22, 11, 0.02, 1), mats.brown);
  body.rotation.x = 0.15;
  mesh(e, rockGeo(0.085, 0.085, 0.09, 12, 0.02, 1), mats.white, 0, 0.07, -0.2);
  const beak = mesh(e, cached('beak', () => new THREE.ConeGeometry(0.03, 0.09, 10)), mats.beak, 0, 0.05, -0.31);
  beak.rotation.x = -PI / 2 - 0.4;
  const tail = mesh(e, rockGeo(0.1, 0.015, 0.12, 13, 0.02, 1), mats.white, 0, 0.01, 0.24);
  tail.rotation.x = -0.15;
  const wings = [-1, 1].map((k) => {
    const w = pivotAt(e, k * 0.08, 0.04, -0.02);
    const m = mesh(w, rockGeo(0.32, 0.018, 0.13, 14, 0.04, 1), mats.brown, k * 0.3, 0, 0.03);
    m.rotation.y = k * 0.12;
    mesh(w, rockGeo(0.14, 0.014, 0.08, 15, 0.04, 1), mats.dark, k * 0.56, 0, 0.06);
    return w;
  });
  e.userData.wings = wings;
  return e;
}

let titanCount = 0;
export function buildMountainTitanModel() {
  const g = new THREE.Group();
  const root = new THREE.Group();
  root.scale.setScalar(S);
  g.add(root);
  const mats = {
    stone: graniteMat(0xffffff, 0.9),
    stone2: graniteMat(0xd9cfc4, 0.9),
    dark: new THREE.MeshStandardMaterial({ color: 0x3a3540, roughness: 0.9 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffc83a, emissive: 0x8a5a00, emissiveIntensity: 0.45, metalness: 0.5, roughness: 0.3 }),
    amber: new THREE.MeshStandardMaterial({ color: 0xffb300, emissive: 0xffa000, emissiveIntensity: 2.6, roughness: 0.25 }),
    gem: new THREE.MeshStandardMaterial({ color: 0xff8f00, emissive: 0xff6f00, emissiveIntensity: 1.8, roughness: 0.15, transparent: true, opacity: 0.92 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xf6faff, roughness: 0.65, emissive: 0x334455, emissiveIntensity: 0.12 }),
    moss: new THREE.MeshStandardMaterial({ color: 0x5c8f3a, roughness: 1 }),
    moss2: new THREE.MeshStandardMaterial({ color: 0x3f7432, roughness: 1 }),
    pine: new THREE.MeshStandardMaterial({ color: 0x2f6b3f, roughness: 0.9 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x6d4c32, roughness: 1 }),
    brown: new THREE.MeshStandardMaterial({ color: 0x5d4030, roughness: 0.85 }),
    white: new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.7 }),
    beak: new THREE.MeshStandardMaterial({ color: 0xffc107, roughness: 0.5 }),
  };
  const glowParts = [];

  // ---------- 腳（髖關節 pivot：踩地動畫）----------
  const hips = [-1, 1].map((k) => {
    const hip = pivotAt(root, k * 0.6, 1.95, 0.05);
    mesh(hip, rockGeo(0.42, 0.5, 0.44, 20 + k, 0.14), mats.stone, 0, -0.35, 0, true); // 大髀
    mesh(hip, rockGeo(0.27, 0.24, 0.27, 22 + k, 0.2), mats.stone2, 0.02 * k, -0.8, -0.1); // 膝頭
    mesh(hip, rockGeo(0.33, 0.5, 0.35, 24 + k, 0.13), mats.stone, 0, -1.2, 0, true); // 小腿
    const knee = mesh(hip, cached('ring1', () => new THREE.TorusGeometry(0.31, 0.05, 10, 28)), mats.gold, 0, -1.35, 0);
    knee.rotation.x = PI / 2;
    mesh(hip, rockGeo(0.42, 0.22, 0.56, 26 + k, 0.12), mats.stone2, 0, -1.72, -0.12, true); // 腳掌
    for (let i = 0; i < 3; i++) mesh(hip, rockGeo(0.12, 0.11, 0.13, 28 + i + k, 0.2, 1), mats.stone, (i - 1) * 0.18, -1.76, -0.58); // 腳趾
    mesh(hip, rockGeo(0.2, 0.06, 0.2, 31 + k, 0.4, 1), mats.moss, -k * 0.15, -1.55, 0.15); // 腳邊青苔
    return hip;
  });

  // ---------- 身 ----------
  const body = pivotAt(root, 0, 0, 0);
  mesh(body, rockGeo(0.95, 0.45, 0.62, 40, 0.12), mats.stone2, 0, 2.05, 0.05, true); // 盤骨
  const belt = mesh(body, cached('belt', () => new THREE.TorusGeometry(0.86, 0.07, 12, 40)), mats.gold, 0, 2.22, 0.05);
  belt.rotation.x = PI / 2;
  belt.scale.set(1, 0.72, 1);
  const buckle = mesh(body, rockGeo(0.14, 0.14, 0.06, 41, 0.05, 1), mats.gold, 0, 2.22, -0.62);
  mesh(buckle, cached('gemS', () => new THREE.IcosahedronGeometry(0.06, 1)), mats.amber, 0, 0, -0.05);
  const chest = pivotAt(body, 0, 2.15, 0);
  const torso = mesh(chest, latheGeo('torso', [[0.01, 0], [0.8, 0.05], [0.92, 0.45], [1.12, 1.0], [1.18, 1.35], [1.02, 1.65], [0.62, 1.88], [0.01, 1.95]], 42, 0.07, 0.72), mats.stone, 0, 0, 0, true);
  torso.rotation.x = -0.06;
  // 胸肌 + 腹肌（圓石疊上去，似雕出嚟）
  for (const k of [-1, 1]) mesh(chest, rockGeo(0.5, 0.36, 0.26, 43 + k, 0.1), mats.stone2, k * 0.48, 1.22, -0.66);
  for (let i = 0; i < 3; i++) for (const k of [-1, 1]) mesh(chest, rockGeo(0.19, 0.14, 0.12, 46 + i * 2 + k, 0.15, 1), mats.stone, k * 0.2, 0.32 + i * 0.28, -0.66 + i * 0.01);
  // 💛 琥珀心（金框）
  const heart = mesh(chest, cached('heart', () => new THREE.IcosahedronGeometry(0.2, 1)), mats.amber, 0, 1.15, -0.86);
  const heartRing = mesh(chest, cached('ring2', () => new THREE.TorusGeometry(0.25, 0.045, 10, 30)), mats.gold, 0, 1.15, -0.84);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const ray = mesh(heartRing, cached('ray', () => new THREE.ConeGeometry(0.04, 0.16, 8)), mats.gold, Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0);
    ray.rotation.z = a - PI / 2;
  }
  const heartHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffb300, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
  heartHalo.scale.setScalar(0.9);
  heartHalo.position.set(0, 1.15, -0.95);
  chest.add(heartHalo);
  // 背脊一排石峰（有雪）
  [[0, 1.65, 0.55, 0.32, 0.8], [-0.42, 1.35, 0.62, 0.26, 0.6], [0.42, 1.35, 0.62, 0.26, 0.62], [0, 0.95, 0.72, 0.24, 0.5], [-0.3, 0.6, 0.68, 0.2, 0.4], [0.3, 0.6, 0.68, 0.2, 0.4]].forEach(([x, y, z, r, h], i) => {
    const p = mesh(chest, peakGeo(r, h, 50 + i), mats.stone2, x, y + h * 0.3, z, i < 3);
    p.rotation.x = 0.55;
    if (i < 3) {
      const cap = mesh(p, peakGeo(r * 0.45, h * 0.38, 56 + i, 0.15), mats.snow, r * 0.08, h * 0.32, 0);
      cap.scale.setScalar(1.05);
    }
  });

  // ---------- ⛰️ 膊頭雪山 ----------
  function shoulderMountain(k) {
    const sh = pivotAt(chest, k * 1.18, 1.55, 0.02);
    const main = mesh(sh, peakGeo(0.62, 1.15, 60 + k), mats.stone, 0, 0.45, 0, true);
    main.rotation.z = -k * 0.12;
    const cap = mesh(main, peakGeo(0.3, 0.5, 62 + k, 0.18), mats.snow, 0.08, 0.34, 0);
    cap.scale.set(1.08, 1, 1.08);
    const side = mesh(sh, peakGeo(0.38, 0.7, 64 + k), mats.stone2, k * 0.42, 0.2, 0.2, true);
    side.rotation.z = -k * 0.35;
    mesh(side, peakGeo(0.17, 0.28, 66 + k, 0.15), mats.snow, 0.05, 0.24, 0);
    const front = mesh(sh, peakGeo(0.3, 0.52, 68 + k), mats.stone, -k * 0.15, 0.12, -0.42);
    front.rotation.x = -0.3;
    mesh(sh, rockGeo(0.62, 0.32, 0.55, 70 + k, 0.12), mats.stone2, 0, -0.05, 0, true); // 膊頭底（接住手臂）
    // 青苔
    for (let i = 0; i < 4; i++) mesh(sh, rockGeo(0.22, 0.08, 0.2, 72 + i + k, 0.35, 1), i % 2 ? mats.moss : mats.moss2, Math.cos(i * 1.7) * 0.45, 0.12, Math.sin(i * 1.7) * 0.4);
    return sh;
  }
  const shL = shoulderMountain(-1);
  const shR = shoulderMountain(1);
  // 🌲 右膊頭松樹
  const pine = (parent, x, y, z, s) => {
    const t = pivotAt(parent, x, y, z);
    t.scale.setScalar(s);
    mesh(t, cached('trunk', () => new THREE.CylinderGeometry(0.03, 0.04, 0.16, 8)), mats.trunk, 0, 0.08, 0);
    for (let i = 0; i < 3; i++) mesh(t, cached(`pineC${i}`, () => new THREE.ConeGeometry(0.16 - i * 0.04, 0.22, 12)), mats.pine, 0, 0.2 + i * 0.12, 0);
    mesh(t, cached('pineSnow', () => new THREE.ConeGeometry(0.05, 0.08, 10)), mats.snow, 0, 0.52, 0);
    return t;
  };
  pine(shR, 0.42, 0.18, -0.3, 1.1);
  pine(shR, 0.62, 0.05, 0.05, 0.85);
  pine(shR, -0.3, 0.2, 0.42, 0.9);
  pine(shL, 0.35, 0.15, 0.4, 0.8);
  // 🪺 左膊頭鷹巢 + 一隻坐住嘅老鷹
  const nest = mesh(shL, cached('nest', () => displace(new THREE.TorusGeometry(0.2, 0.08, 10, 22), { amp: 0.3, freq: 6, seed: 3 })), mats.trunk, -0.48, 0.2, -0.22);
  nest.rotation.x = PI / 2;
  const sitter = buildEagle(mats);
  sitter.position.set(-0.48, 0.3, -0.22);
  sitter.rotation.y = 0.5;
  sitter.scale.setScalar(0.9);
  shL.add(sitter);
  sitter.userData.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * 1.1)); // 翼摺埋

  // ---------- 手臂 ----------
  const arms = [-1, 1].map((k) => {
    const sh = pivotAt(chest, k * 1.3, 1.45, 0.05);
    mesh(sh, rockGeo(0.36, 0.6, 0.38, 80 + k, 0.13), mats.stone, k * 0.08, -0.55, 0, true); // 上臂
    const elbow = pivotAt(sh, k * 0.12, -1.12, 0);
    mesh(elbow, rockGeo(0.26, 0.24, 0.26, 82 + k, 0.2), mats.stone2, 0, 0, 0.05);
    mesh(elbow, rockGeo(0.43, 0.58, 0.45, 84 + k, 0.12), mats.stone, 0, -0.5, 0, true); // 前臂（好粗）
    // 金護腕 + 琥珀寶石
    const brace = mesh(elbow, cached('brace', () => new THREE.CylinderGeometry(0.42, 0.45, 0.28, 32, 1, true)), mats.gold, 0, -0.62, 0);
    const braceEdge = mesh(elbow, cached('braceEdge', () => new THREE.TorusGeometry(0.44, 0.04, 8, 32)), mats.gold, 0, -0.49, 0);
    braceEdge.rotation.x = PI / 2;
    const braceEdge2 = braceEdge.clone();
    braceEdge2.position.y = -0.75;
    elbow.add(braceEdge2);
    mesh(elbow, cached('gemB', () => new THREE.IcosahedronGeometry(0.08, 1)), mats.amber, 0, -0.62, -0.45);
    // 石拳
    const fist = pivotAt(elbow, 0, -1.05, -0.02);
    mesh(fist, rockGeo(0.47, 0.42, 0.5, 86 + k, 0.12), mats.stone2, 0, 0, 0, true);
    for (let i = 0; i < 4; i++) mesh(fist, rockGeo(0.13, 0.13, 0.15, 88 + i + k * 5, 0.18, 1), mats.stone, (i - 1.5) * 0.21, -0.12, -0.42);
    mesh(fist, rockGeo(0.13, 0.2, 0.14, 95 + k, 0.18, 1), mats.stone, -k * 0.43, 0.05, -0.22); // 手指公
    return { sh, elbow, fist, k };
  });
  // 💧 瀑布：右膊頭雪山流落右手臂外面
  const water = new THREE.MeshBasicMaterial({ map: waterTexture(), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const fallGeo = cached('fall', () => {
    const geo = new THREE.PlaneGeometry(0.28, 1.9, 1, 12);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setZ(i, Math.pow((0.95 - y) / 1.9, 2) * 0.35); // 向外彎
    }
    geo.computeVertexNormals();
    return geo;
  });
  const fall = mesh(arms[1].sh, fallGeo, water, 0.5, -0.45, 0.06);
  fall.rotation.y = PI / 2;
  const splash = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xdff4ff, transparent: true, opacity: 0.7, depthWrite: false }));
  splash.scale.setScalar(0.5);
  splash.position.set(0.62, -1.4, 0.06);
  arms[1].sh.add(splash);

  // ---------- 頭 ----------
  const neck = pivotAt(chest, 0, 1.78, -0.12);
  mesh(neck, rockGeo(0.4, 0.3, 0.4, 100, 0.1), mats.stone2, 0, 0.05, 0);
  const head = pivotAt(neck, 0, 0.18, -0.05);
  mesh(head, rockGeo(0.52, 0.56, 0.52, 101, 0.1), mats.stone, 0, 0.42, 0, true);
  mesh(head, rockGeo(0.5, 0.13, 0.2, 102, 0.12), mats.stone2, 0, 0.6, -0.4); // 眉骨
  mesh(head, rockGeo(0.1, 0.17, 0.12, 103, 0.12, 1), mats.stone2, 0, 0.42, -0.53); // 鼻
  for (const k of [-1, 1]) mesh(head, rockGeo(0.2, 0.14, 0.14, 104 + k, 0.12, 1), mats.stone2, k * 0.3, 0.28, -0.38); // 面珠
  const eyes = [-1, 1].map((k) => mesh(head, cached('eye', () => new THREE.SphereGeometry(0.075, 16, 12)), mats.amber, k * 0.19, 0.49, -0.47));
  const eyeGlow = new THREE.SpriteMaterial({ map: softDot(), color: 0xffb300, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  eyes.forEach((e) => {
    const sp = new THREE.Sprite(eyeGlow);
    sp.scale.setScalar(0.42);
    sp.position.set(e.position.x, e.position.y, e.position.z - 0.04);
    head.add(sp);
  });
  // 口（一條發光琥珀線）
  const mouth = mesh(head, rockGeo(0.16, 0.025, 0.03, 107, 0.1, 1), mats.amber, 0, 0.2, -0.47);
  // 石鬚：一條條向下垂（有青苔）
  const beard = pivotAt(head, 0, 0.12, -0.33);
  [[0, 0, -0.08, 0.13, 0.5], [-0.17, 0.03, -0.04, 0.1, 0.4], [0.17, 0.03, -0.04, 0.1, 0.4], [-0.31, 0.08, 0.02, 0.08, 0.3], [0.31, 0.08, 0.02, 0.08, 0.3]].forEach(([x, y, z, r, h], i) => {
    const b = mesh(beard, peakGeo(r, h, 110 + i, 0.15), i % 2 ? mats.stone2 : mats.stone, x, y - h / 2, z);
    b.rotation.x = PI + 0.15;
  });
  mesh(beard, rockGeo(0.12, 0.05, 0.08, 116, 0.4, 1), mats.moss, 0.1, -0.05, -0.1);
  // 👑 金皇冠：一圈金帶 + 7 支尖（中間最高）+ 琥珀寶石
  const crown = pivotAt(head, 0, 0.86, 0.02);
  crown.rotation.x = -0.08;
  mesh(crown, cached('crownBand', () => new THREE.CylinderGeometry(0.44, 0.48, 0.16, 40, 1, true)), mats.gold, 0, 0, 0);
  const rim = mesh(crown, cached('crownRim', () => new THREE.TorusGeometry(0.48, 0.035, 8, 40)), mats.gold, 0, -0.08, 0);
  rim.rotation.x = PI / 2;
  const crownGems = [];
  for (let i = 0; i < 7; i++) {
    const a = -PI / 2 + ((i - 3) / 7) * PI * 2 * 0.95;
    const tall = i === 3 ? 0.42 : i === 2 || i === 4 ? 0.3 : 0.22;
    const sp = mesh(crown, cached(`spike${tall}`, () => new THREE.ConeGeometry(0.075, tall, 14)), mats.gold, Math.cos(a) * 0.45, 0.08 + tall / 2, Math.sin(a) * 0.45);
    sp.rotation.z = -Math.cos(a) * 0.12;
    sp.rotation.x = Math.sin(a) * 0.12;
    const gm = mesh(crown, cached('gemC', () => new THREE.OctahedronGeometry(0.06, 1)), mats.gem, Math.cos(a) * 0.46, 0.1 + tall + 0.03, Math.sin(a) * 0.46);
    crownGems.push(gm);
    mesh(crown, cached('gemS', () => new THREE.IcosahedronGeometry(0.06, 1)), mats.amber, Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48);
  }
  // 頭頂一點雪
  mesh(head, rockGeo(0.3, 0.07, 0.25, 118, 0.3, 1), mats.snow, -0.08, 0.86, 0.15);

  // ---------- 🪨 浮石（有金礦、有啲有松樹）----------
  const orbit = pivotAt(root, 0, 2.7, 0);
  const floaters = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const rad = 2.1 + (i % 2) * 0.35;
    const f = pivotAt(orbit, Math.cos(a) * rad, (i % 3 - 1) * 0.6, Math.sin(a) * rad);
    const sz = 0.16 + (i % 3) * 0.07;
    mesh(f, rockGeo(sz, sz * 0.8, sz, 130 + i, 0.22, 1), i % 2 ? mats.stone : mats.stone2);
    const tip = mesh(f, peakGeo(sz * 0.7, sz * 1.1, 140 + i), mats.stone2, 0, -sz * 0.9, 0);
    tip.rotation.x = PI;
    if (i % 3 === 0) pine(f, 0, sz * 0.6, 0, sz * 2.4);
    else if (i % 3 === 1) mesh(f, rockGeo(sz * 0.6, sz * 0.25, sz * 0.6, 150 + i, 0.2, 1), mats.snow, 0, sz * 0.65, 0);
    else mesh(f, cached('gemF', () => new THREE.OctahedronGeometry(0.07, 0)), mats.gem, 0, sz * 0.85, 0);
    floaters.push(f);
  }
  // 🦅 頭頂打圈嘅老鷹
  const flyer = buildEagle(mats);
  const flyPivot = pivotAt(root, 0, 5.4, 0);
  flyPivot.add(flyer);
  flyer.position.set(1.7, 0, 0);
  flyer.rotation.set(0, 0, 0.35); // 側身轉彎（面向 -z = 打圈方向）

  // ---------- 地上：琥珀光圈 + 踩地塵圈 ----------
  const ringMat = new THREE.MeshBasicMaterial({ map: softDot(), color: 0xffb300, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const glowDisc = mesh(root, cached('disc', () => new THREE.PlaneGeometry(3.6, 3.6)), ringMat, 0, 0.03, 0);
  glowDisc.rotation.x = -PI / 2;
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xc9b79a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const dust = mesh(root, cached('dust', () => new THREE.RingGeometry(0.6, 1.0, 40)), dustMat, 0, 0.06, 0);
  dust.rotation.x = -PI / 2;
  const puffs = [];
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xd8c8aa, transparent: true, opacity: 0, depthWrite: false }));
    root.add(p);
    puffs.push(p);
  }

  glowParts.push(mats.stone, mats.stone2);

  // ================= 動畫 =================
  let lastT = null;
  let age = 0;
  const phase = (titanCount++ * 3.1 + 2) % STOMP_EVERY;
  let roarT = -1; // 吼緊：秒
  let awake = 1;
  const smooth = (a, b, x) => {
    const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  g.userData.animate = (t, moving = 0, info) => {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    age += dt;
    const into = (age + phase) % STOMP_EVERY;
    // 🗿 Issue #39 簽名動作：企定間中抬頭、兩隻石拳輪流捶心口（好似大猩猩），每捶一下成身發光閃一閃
    const beat = specialK(info, 0.12);
    const thump = beat * Math.max(0, Math.sin(t * 8));
    if (roarT >= 0) roarT += dt;
    if (roarT > 3.2) roarT = -1;
    const roar = roarT >= 0 ? smooth(0, 0.5, roarT) * (1 - smooth(2.4, 3.2, roarT)) : 0;
    // 踩地：0–0.7 抬右腳，0.7–0.85 踩落，之後塵圈
    const lift = moving > 0.1 || roar > 0 ? 0 : smooth(0, 0.7, into) * (1 - smooth(0.7, 0.85, into));
    const impact = into > 0.8 && into < 2.2 && !moving ? (into - 0.8) / 1.4 : -1;
    const flare = impact >= 0 ? (1 - impact) : 0;

    // 行路：兩隻腳交替
    const walk = Math.sin(t * 3.2) * 0.35 * moving;
    hips[0].rotation.x = walk;
    hips[1].rotation.x = -walk - lift * 0.55;
    hips[1].rotation.z = lift * 0.06;
    body.rotation.z = lift * -0.04 + Math.sin(t * 3.2) * 0.02 * moving;
    body.position.y = -Math.abs(Math.sin(t * 3.2)) * 0.05 * moving + (impact >= 0 && impact < 0.1 ? -0.03 : 0);

    // 呼吸 + 頭
    const br = Math.sin(t * 1.15);
    chest.scale.set(1 + br * 0.015 + thump * 0.03, 1 + br * 0.02 + thump * 0.03, 1 + br * 0.015 + thump * 0.03);
    chest.rotation.x = -roar * 0.18;
    neck.rotation.y = Math.sin(t * 0.33) * 0.4 * (1 - roar) * awake;
    head.rotation.x = Math.sin(t * 0.5) * 0.05 - roar * 0.45 + lift * 0.15 - beat * 0.25;
    beard.rotation.x = Math.sin(t * 0.9) * 0.03;
    mouth.scale.y = 1 + roar * 6;

    // 手臂：慢慢擺；吼嘅時候舉高；踩地嘅時候揸拳
    arms.forEach(({ sh, elbow, fist, k }, i) => {
      const sw = Math.sin(t * (0.9 + moving * 2.3) + i * PI) * (0.06 + moving * 0.3);
      const hit = beat * (0.5 + 0.5 * Math.sin(t * 8 + i * PI)); // 左右輪流
      sh.rotation.x = sw - roar * 1.2 - hit * 1.1 - beat * 0.3;
      sh.rotation.z = -k * (0.12 + roar * 0.7 + lift * 0.15) + k * beat * 0.45;
      elbow.rotation.x = -0.25 - Math.abs(sw) * 0.4 - roar * 0.8 - beat * 1.2;
      fist.rotation.x = Math.sin(t * 1.3 + i) * 0.08;
      fist.scale.setScalar(1 + flare * 0.05);
    });
    // 🐾 Issue #39：跳 = 膝頭屈埋、雙拳舉高；開心 = 兩隻手舉高「萬歲」
    const jk = info && typeof info === 'object' ? (info.jumpK >= 0 ? Math.sin(Math.min(1, info.jumpK) * PI) : info.state === 'air' ? 1 : 0) : 0;
    const hk = info && info.happyK >= 0 ? Math.sin(info.happyK * PI) : 0;
    if (jk + hk > 0) {
      hips[0].rotation.x -= jk * 0.5;
      hips[1].rotation.x -= jk * 0.3;
      arms.forEach(({ sh, elbow, k }) => {
        sh.rotation.x -= (jk * 0.8 + hk * 2.2);
        sh.rotation.z += k * hk * 0.3;
        elbow.rotation.x += hk * 0.5;
      });
      head.rotation.x -= hk * 0.2;
    }

    // 發光
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
    const glowK = (0.55 + pulse * 0.45 + flare * 1.4 + roar * 1.5 + thump * 1.2) * awake;
    for (const m of glowParts) m.emissiveIntensity = glowK;
    mats.amber.emissiveIntensity = (2.2 + pulse * 0.8 + flare * 2 + roar * 3) * awake;
    mats.gem.emissiveIntensity = (1.4 + pulse * 0.6) * awake + 0.1;
    eyeGlow.opacity = 0.85 * awake * (0.8 + roar * 0.6);
    heartHalo.material.opacity = (0.5 + pulse * 0.3 + flare * 0.4) * awake;
    heartHalo.scale.setScalar(0.85 + pulse * 0.15 + roar * 0.4);
    heart.rotation.y = t * 0.8;
    crownGems.forEach((c, i) => (c.rotation.y = t * 1.5 + i));
    ringMat.opacity = (0.25 + pulse * 0.12 + flare * 0.3) * awake;

    // 浮石轉 + 上落（踩地嗰下跳一跳）
    orbit.rotation.y = t * 0.25;
    floaters.forEach((f, i) => {
      f.position.y = ((i % 3) - 1) * 0.6 + Math.sin(t * 1.1 + i * 1.3) * 0.12 + flare * 0.25 * Math.sin(i + 1);
      f.rotation.y = t * (0.4 + (i % 3) * 0.2);
    });

    // 瀑布流
    water.map.offset.y = (t * 1.3) % 1;
    splash.scale.setScalar(0.45 + Math.sin(t * 9) * 0.05);

    // 老鷹：一隻打圈拍翼，一隻喺巢度間中拍下翼
    flyPivot.rotation.y = t * 0.55;
    flyPivot.position.y = 5.4 + Math.sin(t * 0.7) * 0.25;
    const flap = Math.sin(t * 7) * 0.5 * (Math.sin(t * 0.9) > -0.2 ? 1 : 0.15);
    flyer.userData.wings[0].rotation.z = flap;
    flyer.userData.wings[1].rotation.z = -flap;
    const nestFlap = Math.max(0, Math.sin(t * 0.6) - 0.9) * 10;
    sitter.userData.wings[0].rotation.z = 1.1 - nestFlap * Math.abs(Math.sin(t * 9));
    sitter.userData.wings[1].rotation.z = -1.1 + nestFlap * Math.abs(Math.sin(t * 9));
    sitter.rotation.y = 0.5 + Math.sin(t * 0.4) * 0.6;

    // 塵圈 + 塵團
    if (impact >= 0) {
      dust.scale.setScalar(1 + impact * 2.6);
      dustMat.opacity = 0.55 * (1 - impact);
      puffs.forEach((p, i) => {
        const a = (i / puffs.length) * PI * 2;
        const d = 0.7 + impact * 1.8;
        p.position.set(0.6 + Math.cos(a) * d, 0.2 + impact * 0.5, Math.sin(a) * d);
        p.scale.setScalar(0.5 + impact * 0.9);
        p.material.opacity = 0.6 * (1 - impact);
      });
    } else if (dustMat.opacity) {
      dustMat.opacity = 0;
      puffs.forEach((p) => (p.material.opacity = 0));
    }
  };
  g.userData.roarNow = () => (roarT = 0);
  g.userData.signature = true; // 🐾 Issue #39：捶心口
  g.userData.fidgets = ['look', 'look', 'stretch', 'wiggle'];
  g.userData.setAwake = (k) => (awake = k);
  g.userData.height = 5.9 * S;
  g.userData.move = 'walk';
  g.userData.animate(0, 0);
  return g;
}

export const TITAN_MODELS = { [MOUNTAIN_TITAN]: buildMountainTitanModel };
