// 🌊 Krampus' Dimension 第 2 部分：凍冰冰嘅聖誕海底潛水寵物（小朋友設計 Part 2，Rud 帶路）
//   🐟 Fisch（第一隻搵到嘅）… 🐉 Abyssal Icejaw（最勁，Eternal，跟小朋友張圖：冰晶龍鰻）
// v2（Issue #38 留言 12:04「the pets are soo ugly」）：12 隻全部重做
//   - 唔再係一舊舊方塊：圓碌碌嘅身（波波／Lathe）、順滑嘅鰭（slab 曲線）、糖果拐杖／包裝紙／北極光 canvas 紋理
//   - 超大水汪汪眼（眼白 + 有色眼珠 + 黑瞳 + 兩粒反光，會眨眼）、面珠、細細笑口
//   - 每隻都有聖誕細節（聖誕帽、冬青、鈴鐺、禮物絲帶、花環、頸巾、彩燈、星星）
//   - 游水動畫：尾／鰭／觸手用一串轉軸（pivot）做波浪，全部淨係睇時間 t（同一個 t = 同一個樣）
//     → src/animalMerge.js 試行 animate() 就搵到邊啲零件會郁（焊咗照樣郁）；眨眼係壓扁 → 嗰粒眼自動用普通焊法
// 全部面向 -z、喺水入面浮住（userData.move = 'swim' → 地塊會喺上面飛圈圈）
// 每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move
// 發光位全部用 emissive（冇 PointLight），Bloom 會令佢哋閃
// 數據（稀有度、$/秒、kg）喺 src/data/divePets.js

import * as THREE from 'three';
import { pivot, material, ball, slab, BLACK } from '../../modelKit.js';
import { specialK, specialP } from '../../petAnim.js'; // 🐾 Issue #39：簽名動作

const PI = Math.PI;
const RED = 0xe0283a;
const DEEP_RED = 0xb3122a;
const WHITE = 0xfafafa;
const GOLD = 0xffc93c;
const HOLLY = 0x2e8b3e;
const BLUSH = 0xff8fa8;
const MOUTH = 0x5a1f2b;
const SHINE = { emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.1 };

// ---------- 共用工具 ----------
const geoCache = new Map();
const G = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
};
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat.isMaterial ? mat : material(mat));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
// 每隻寵物自己一份（會閃嘅）發光物料
const glow = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const shiny = (color, extra = {}) => material(color, { roughness: 0.28, ...extra });
const metal = (color, extra = {}) => material(color, { metalness: 0.7, roughness: 0.25, ...extra });
const fluffy = (color) => material(color, { roughness: 0.95 });
// 圓柱／錐（y 軸），可以畀 rotation
function cyl(parent, rTop, rBot, h, mat, x, y, z, seg = 14) {
  return mesh(parent, G(`cyl${rTop}|${rBot}|${h}|${seg}`, () => new THREE.CylinderGeometry(rTop, rBot, h, seg)), mat, x, y, z);
}
function cone(parent, r, h, mat, x, y, z, seg = 12) {
  return mesh(parent, G(`cone${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), mat, x, y, z);
}
function torus(parent, r, tube, mat, x, y, z, arc = PI * 2, seg = 28) {
  return mesh(parent, G(`tor${r}|${tube}|${arc}|${seg}`, () => new THREE.TorusGeometry(r, tube, 10, seg, arc)), mat, x, y, z);
}

// 👀 一粒大眼（向 -z 望）：眼白（有光澤）+ 有色眼珠 + 黑瞳 + 一大一細反光
//   yaw > 0 = 望向 -x（左眼向外少少）
function eye(parent, x, y, z, s, { iris = 0x3d2a1e, yaw = 0, pitch = 0, round = false } = {}) {
  const e = pivot(parent, x, y, z);
  e.rotation.set(pitch, yaw, 0);
  ball(e, s, s * 1.1, round ? s : s * 0.55, WHITE, 0, 0, 0, { roughness: 0.12 });
  const fz = round ? -s * 0.82 : -s * 0.38;
  ball(e, s * 0.74, s * 0.82, s * 0.3, iris, 0, -s * 0.06, fz, { roughness: 0.18 });
  ball(e, s * 0.46, s * 0.54, s * 0.26, BLACK, 0, -s * 0.1, fz - s * 0.12, { roughness: 0.1 });
  ball(e, s * 0.22, s * 0.22, s * 0.08, WHITE, s * 0.24, s * 0.26, fz - s * 0.34, SHINE);
  ball(e, s * 0.1, s * 0.1, s * 0.05, WHITE, -s * 0.2, -s * 0.34, fz - s * 0.36, SHINE);
  return e;
}
function eyes(parent, dx, y, z, s, spread = 0.3, opts = {}) {
  return [-1, 1].map((k) => eye(parent, k * dx, y, z, s, { ...opts, yaw: -k * spread }));
}
// 眨眼：大約每 4 秒眨一下（淨係睇 t）
function blinkK(t, seed = 0) {
  const ph = ((t * 0.26 + seed) % 1 + 1) % 1;
  return 1 - 0.88 * Math.max(0, 1 - Math.abs(ph - 0.03) / 0.03);
}
// 😊 笑口（半圓）
function smile(parent, x, y, z, r = 0.06, tube = 0.016, color = MOUTH) {
  const m = torus(parent, r, tube, material(color, { roughness: 0.4 }), x, y, z, PI, 16);
  m.rotation.z = PI;
  return m;
}
// 面珠
function cheeks(parent, dx, y, z, s = 0.06, yaw = 0.5) {
  for (const k of [-1, 1]) {
    const c = ball(parent, s, s * 0.6, 0.015, BLUSH, k * dx, y, z, { roughness: 0.7, transparent: true, opacity: 0.85 });
    c.rotation.y = -k * yaw;
  }
}

// 🎨 canvas 紋理（模組共用一份）
const texCache = new Map();
function canvasTex(key, w, h, draw, { repeat } = {}) {
  if (texCache.has(key)) return texCache.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
// 糖果拐杖斜紋（skip = [u0, u1] 呢段唔畫紋，例如個面）
function candyTex(key, { bg = '#fbfbf8', stripe = '#e0283a', n = 7, thin = true, skip = null } = {}) {
  return canvasTex(key, 256, 256, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.save();
    if (skip) {
      g.beginPath();
      g.rect(0, 0, skip[0] * w, h);
      g.rect(skip[1] * w, 0, w - skip[1] * w, h);
      g.clip();
    }
    const step = w / n;
    for (let i = -n; i < n * 2; i++) {
      const x = i * step;
      g.fillStyle = stripe;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + step * 0.42, 0);
      g.lineTo(x + step * 0.42 + w * 0.5, h);
      g.lineTo(x + w * 0.5, h);
      g.fill();
      if (thin) {
        g.fillStyle = 'rgba(46,139,62,0.9)';
        g.beginPath();
        g.moveTo(x + step * 0.6, 0);
        g.lineTo(x + step * 0.68, 0);
        g.lineTo(x + step * 0.68 + w * 0.5, h);
        g.lineTo(x + step * 0.6 + w * 0.5, h);
        g.fill();
      }
    }
    g.restore();
  });
}
const matCache = new Map();
const cachedMat = (key, make) => {
  if (!matCache.has(key)) matCache.set(key, make());
  return matCache.get(key);
};

// 🎅 聖誕帽（軟身、尖會擺）：回傳 { hat, tip }
function santaHat(parent, x, y, z, s = 1, { color = RED, trim = WHITE, tiltX = 0.2, tiltZ = 0.25 } = {}) {
  const hat = pivot(parent, x, y, z);
  hat.rotation.set(tiltX, 0, tiltZ);
  const brim = torus(hat, 0.2 * s, 0.075 * s, fluffy(trim), 0, 0, 0, PI * 2, 20);
  brim.rotation.x = PI / 2;
  cyl(hat, 0.12 * s, 0.21 * s, 0.24 * s, shiny(color, { roughness: 0.6 }), 0, 0.14 * s, 0);
  const tip = pivot(hat, 0, 0.25 * s, 0);
  const c = cone(tip, 0.12 * s, 0.3 * s, shiny(color, { roughness: 0.6 }), 0, 0.12 * s, 0);
  c.rotation.z = -0.25;
  ball(tip, 0.075 * s, 0.075 * s, 0.075 * s, trim, 0.07 * s, 0.27 * s, 0, { roughness: 0.95 });
  return { hat, tip };
}
// 🌿 冬青葉（兩塊 + 三粒紅莓）
function holly(parent, x, y, z, s = 1, ry = 0) {
  const h = pivot(parent, x, y, z);
  h.rotation.y = ry;
  const leaf = [[0, 0], [0.1, 0.06], [0.14, 0.02], [0.2, 0.08], [0.26, 0.03], [0.34, 0.06], [0.3, 0], [0.34, -0.06], [0.26, -0.03], [0.2, -0.08], [0.14, -0.02], [0.1, -0.06]];
  for (const k of [-1, 1]) {
    const l = slab(h, leaf, 0.02, 0, { key: 'dpHolly', smooth: false, bevel: 0.008, plane: 'flat', extra: shiny(HOLLY) });
    l.scale.setScalar(s);
    l.rotation.set(-PI / 2 + 0.35, k > 0 ? 0 : PI, 0);
  }
  for (const [bx, bz] of [[0, 0], [0.04, 0.05], [-0.04, 0.04]]) ball(h, 0.045 * s, 0.045 * s, 0.045 * s, RED, bx * s, 0.04 * s, bz * s, { roughness: 0.2 });
  return h;
}
// 💡 一圈彩燈（閃）
function lightRing(parent, n, r, y, k, anims) {
  const cols = [0xff5252, 0x69f0ae, 0x40c4ff, 0xffd740, 0xea80fc];
  const mats = cols.map((c) => glow(c, 1.5));
  const geo = G(`lr${k}`, () => new THREE.SphereGeometry(k, 10, 8));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2;
    mesh(parent, geo, mats[i % mats.length], Math.cos(a) * r, y, Math.sin(a) * r);
  }
  anims?.push((t) => mats.forEach((m, i) => (m.emissiveIntensity = 0.6 + 1.4 * Math.abs(Math.sin(t * 2.6 + i * 1.3)))));
}
// ✨ 細粒（雪花／泡泡／霧）：回傳 update(t)
let dotTex = null;
function softDot() {
  if (dotTex || typeof document === 'undefined') return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 32, 32);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}
function particles(parent, n, { color = 0xe1f5fe, size = 0.08, opacity = 0.9, place }) {
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, map: softDot(), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  parent.add(pts);
  return (t) => {
    for (let i = 0; i < n; i++) {
      const [x, y, z] = place(i, t);
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
    }
    geo.attributes.position.needsUpdate = true;
  };
}
// 浮喺水入面嘅骨架：root 上下浮；anims 每格叫
// 🐾 Issue #39：anims 收 (t, moving, info)：info 係 petAnim.js 俾嘅（簽名動作 specialK／specialP、跳 jumpK），可以冇
//   每隻都有自己嘅簽名動作（userData.signature = true）：Fisch 翻跟斗、蝦彈開、水母大脈衝、蟹拍鉗跳舞…
function floater(swimY, height) {
  const g = new THREE.Group();
  const root = pivot(g, 0, swimY, 0);
  const anims = [];
  g.userData.animate = (t, moving = 0, info) => {
    root.position.y = swimY + Math.sin(t * 1.6) * 0.08;
    for (const a of anims) a(t, moving, info);
  };
  g.userData.height = height;
  g.userData.move = 'swim';
  g.userData.signature = true;
  return { g, root, anims };
}
// 0 → 1（p 由 a 去到 b，順滑）；p < 0 = 冇做簽名動作 → 0
const ramp = (p, a = 0.15, b = 0.85) => {
  if (p < 0) return 0;
  const x = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
// 跳（0–1）：info.jumpK（自己彈）或者 'air'（主人跳緊）→ 鰭／觸手縮埋
const jumpOf = (info) => (!info || typeof info !== 'object' ? 0 : info.jumpK >= 0 ? Math.sin(Math.min(1, info.jumpK) * PI) : info.state === 'air' ? 1 : 0);
const TAU = PI * 2;
// 一串轉軸（尾／觸手）：每節 make(pivot, i)；回傳 pivots
function chain(parent, n, step, make, axis = 'z', x = 0, y = 0, z = 0) {
  const list = [];
  let p = parent;
  for (let i = 0; i < n; i++) {
    const q = i === 0 ? pivot(p, x, y, z) : pivot(p, axis === 'x' ? step : 0, axis === 'y' ? step : 0, axis === 'z' ? step : 0);
    make(q, i);
    list.push(q);
    p = q;
  }
  return list;
}

// 魚尾形（slab 'side'：形狀 x → 向前 -z，所以負 x = 向後）
const TAIL = [[0, 0.06], [-0.16, 0.2], [-0.36, 0.34], [-0.42, 0.26], [-0.32, 0.06], [-0.3, 0], [-0.32, -0.06], [-0.42, -0.26], [-0.36, -0.34], [-0.16, -0.2], [0, -0.06]];
const FIN = [[0.02, 0.1], [-0.1, 0.1], [-0.22, 0.04], [-0.26, -0.06], [-0.18, -0.1], [-0.04, -0.1], [0.02, -0.04]];
// 兩邊鰭（flat：向外 + 向後掃）；回傳 [pivot, k]，動畫郁 pivot.rotation.z（-k × 角度 = 向下）
function sideFin(parent, k, x, y, z, mat, s = 1, { sweep = 0.5, droop = 0.35, key = 'dpFin', shape = FIN } = {}) {
  const p = pivot(parent, x, y, z);
  p.rotation.z = -k * droop;
  const q = pivot(p, 0, 0, 0);
  q.rotation.y = k < 0 ? sweep : PI - sweep;
  const f = slab(q, shape, 0.04, 0, { plane: 'flat', key, extra: mat });
  f.scale.setScalar(s);
  return [p, k, droop];
}

// ================= 🐟 Fisch（Common：第一隻）=================
// 圓碌碌嘅糖果拐杖魚（紅白綠斜紋，個面白色）、超大眼、聖誕帽、冬青背鰭、紅色心形尾
function fisch() {
  const { g, root, anims } = floater(0.8, 1.6);
  const bodyM = cachedMat('fischBody', () => new THREE.MeshStandardMaterial({ map: candyTex('fisch', { skip: [0.66, 0.84], n: 6 }), roughness: 0.32 }));
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.44, 0.42, 0.52, 0, 0, 0, 0, bodyM);
  const eL = eyes(body, 0.18, 0.08, -0.4, 0.14, 0.42, { iris: 0x2a73c9 });
  smile(body, 0, -0.1, -0.5, 0.06);
  cheeks(body, 0.29, -0.06, -0.38, 0.065, 0.6);
  const { hat, tip } = santaHat(body, 0, 0.36, -0.04, 1.05, { tiltX: 0.25, tiltZ: -0.2 });
  holly(body, 0, 0.41, 0.2, 1.1, PI / 2);
  // 背鰭（紅，順滑）
  const dorsal = slab(body, [[0.12, 0], [0.04, 0.12], [-0.12, 0.16], [-0.22, 0.04], [-0.18, 0]], 0.04, 0, { plane: 'side', key: 'fischDorsal', extra: shiny(RED) });
  dorsal.position.set(0, 0.36, 0.22);
  // 尾（心形紅尾 + 白邊）
  const tail = pivot(body, 0, 0, 0.46);
  slab(tail, TAIL, 0.05, 0, { plane: 'side', key: 'dpTail', extra: shiny(RED) });
  ball(tail, 0.06, 0.1, 0.08, WHITE, 0, 0, 0.02);
  // 胸鰭
  const fins = [-1, 1].map((k) => sideFin(body, k, k * 0.38, -0.14, 0.04, shiny(RED), 0.85, { sweep: 0.9, droop: 0.7 }));
  // 🫧 簽名動作：開心翻個跟斗，再吹一串泡泡
  let bubOn = false;
  const bub = particles(root, 10, { color: 0xffffff, size: 0.13, opacity: 0.8, place: (i, t) => {
    const k = (i / 10 + t * 0.7) % 1;
    return bubOn ? [Math.sin(i * 2.3 + t * 3) * 0.08, -0.05 + k * 1.1, -0.6 - k * 0.2] : [0, 0, 0]; // 唔吹嗰陣收埋喺身入面
  } });
  anims.push((t, m, info) => {
    const sk = specialK(info);
    const flip = ramp(specialP(info), 0.2, 0.7);
    const jk = jumpOf(info);
    const sp = 5 + m * 4 + sk * 8;
    tail.rotation.y = Math.sin(t * sp) * 0.42;
    body.rotation.y = -Math.sin(t * sp) * 0.06;
    body.rotation.x = -flip * TAU;
    fins.forEach(([p, k, d]) => (p.rotation.z = -k * (d + Math.sin(t * 4.5 + k) * 0.3 + jk * 0.5)));
    tip.rotation.z = Math.sin(t * 2.2) * 0.25 + sk * Math.sin(t * 9) * 0.4;
    hat.rotation.y = Math.sin(t * 1.1) * 0.08;
    eL.forEach((e) => (e.scale.y = sk > 0.5 ? 0.25 : blinkK(t))); // 翻跟斗時眯埋眼笑
    bubOn = specialP(info) > 0.6;
    bub(t);
  });
  return g;
}

// ================= 🦐 Candy Cane Shrimp（Common）=================
// 一節節糖果拐杖間條身（向後彎，好似一支拐杖）、大頭大眼、長長觸鬚、扇尾、冬青頭飾
function candyCaneShrimp() {
  const { g, root, anims } = floater(0.8, 1.4);
  const segM = cachedMat('shrimpSeg', () => new THREE.MeshStandardMaterial({ map: candyTex('shrimp', { n: 4, thin: false }), roughness: 0.3 }));
  // 頭
  const head = pivot(root, 0, 0.06, -0.28);
  ball(head, 0.27, 0.25, 0.3, RED, 0, 0, 0, { roughness: 0.3 });
  ball(head, 0.2, 0.14, 0.22, WHITE, 0, -0.12, -0.08, { roughness: 0.35 });
  const eL = eyes(head, 0.13, 0.08, -0.22, 0.12, 0.38, { iris: 0x1f1f1f });
  smile(head, 0, -0.06, -0.29, 0.045, 0.013);
  cheeks(head, 0.2, -0.02, -0.22, 0.045, 0.6);
  const rost = cone(head, 0.04, 0.22, RED, 0, 0.12, -0.3);
  rost.rotation.x = -PI / 2 - 0.4;
  holly(head, 0.1, 0.24, 0.02, 0.8, 0.4);
  // 觸鬚（白，彎彎）
  const antGeo = G('shrimpAnt', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.16, -0.2), new THREE.Vector3(0, 0.22, -0.5), new THREE.Vector3(0, 0.1, -0.8)]), 16, 0.014, 5));
  const ants = [-1, 1].map((k) => {
    const p = pivot(head, k * 0.08, 0.14, -0.2);
    mesh(p, antGeo, WHITE);
    ball(p, 0.03, 0.03, 0.03, RED, 0, 0.1, -0.8);
    return [p, k];
  });
  // 身：6 節，越後越細、向下彎
  const segs = chain(head, 6, 0.2, (q, i) => {
    const w = 0.25 - i * 0.03;
    ball(q, w, w * 0.92, 0.15, 0, 0, 0, 0.08, segM);
    if (i < 4) for (const k of [-1, 1]) {
      const leg = cyl(q, 0.016, 0.012, 0.16, 0xffc2cc, k * w * 0.4, -w * 0.9, 0.06, 6);
      leg.rotation.z = k * 0.25;
    }
  }, 'z', 0, 0.02, 0.22);
  // 扇尾
  const fan = pivot(segs[5], 0, 0, 0.18);
  for (const a of [-0.55, 0, 0.55]) {
    const f = slab(fan, [[0, 0.03], [-0.12, 0.07], [-0.24, 0.06], [-0.22, -0.06], [-0.12, -0.07], [0, -0.03]], 0.025, 0, { plane: 'flat', key: 'shrimpFan', extra: shiny(a ? RED : WHITE) });
    f.rotation.z = a;
  }
  // 🦐 簽名動作：條尾一拍，成隻蝦向後彈開，再游返嚟
  anims.push((t, m, info) => {
    const p0 = specialP(info);
    const sk = specialK(info);
    const snap = p0 < 0 ? 0 : Math.max(0, Math.sin(Math.min(1, p0 / 0.5) * PI)); // 前半：縮埋彈開
    const sp = 3 + m * 3;
    segs.forEach((p, i) => (p.rotation.x = 0.32 + Math.sin(t * sp - i * 0.6) * 0.1 + snap * 0.55));
    root.position.z = (p0 < 0 ? 0 : Math.sin(Math.min(1, p0 / 0.9) * PI)) * 0.9 * sk;
    root.position.y += snap * 0.15;
    fan.rotation.x = 0.2 + Math.sin(t * sp - 4) * 0.25 + snap * 0.6;
    ants.forEach(([p, k]) => p.rotation.set(Math.sin(t * 2 + k) * 0.1, k * (0.35 + Math.sin(t * 1.7 + k) * 0.15), 0));
    head.rotation.x = -0.2 + Math.sin(t * 1.2) * 0.05;
    eL.forEach((e) => (e.scale.y = blinkK(t, 0.4)));
  });
  return g;
}

// ================= 🪼 Jingle Jellyfish（Rare）=================
// 半透明粉紅大傘（花邊 + 彩燈）、傘入面一個發光金鈴鐺、紅白綠金彩帶觸手 + 花邊口腕
function jingleJellyfish() {
  const { g, root, anims } = floater(1.5, 2.4);
  const bellMat = new THREE.MeshPhysicalMaterial({ color: 0xffb3d1, emissive: 0xff6fa8, emissiveIntensity: 0.35, roughness: 0.15, transmission: 0, side: THREE.DoubleSide, clearcoat: 0.6 });
  const prof = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * (PI / 2);
    prof.push(new THREE.Vector2(Math.sin(a) * 0.66 * (1 + 0.06 * Math.sin(a * 2)), Math.cos(a) * 0.6));
  }
  prof.push(new THREE.Vector2(0.62, -0.04));
  const dome = mesh(root, G('jellyDome', () => new THREE.LatheGeometry(prof, 32)), bellMat);
  // 花邊（一圈波波）
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    ball(dome, 0.16, 0.06, 0.12, 0xff7fb5, Math.cos(a) * 0.6, -0.05, Math.sin(a) * 0.6, { roughness: 0.25 }).rotation.y = -a;
  }
  lightRing(dome, 8, 0.5, 0.36, 0.035, anims);
  // 個面（傘前面）
  // Issue #39：個面推出傘面（以前眼一半埋咗入去，好似眯眼），眼大啲
  const face = pivot(dome, 0, 0.2, -0.66);
  face.rotation.x = -0.32;
  const eL = eyes(face, 0.2, 0.04, -0.02, 0.16, 0.4, { iris: 0x8e2e8f });
  smile(face, 0, -0.16, -0.03, 0.06);
  cheeks(face, 0.36, -0.1, 0.0, 0.07, 0.55);
  // 頂嘅細星
  const star = cone(dome, 0.06, 0.14, glow(GOLD, 1.2), 0, 0.66, 0, 5);
  // 金鈴鐺（傘入面）
  const bellP = pivot(root, 0, -0.02, 0);
  const goldM = glow(GOLD, 0.7, { metalness: 0.6, roughness: 0.25 });
  const bprof = [[0, 0.16], [0.08, 0.15], [0.12, 0.08], [0.15, -0.04], [0.21, -0.12], [0.2, -0.15], [0, -0.15]].map(([a, b]) => new THREE.Vector2(a, b));
  mesh(bellP, G('jellyBell', () => new THREE.LatheGeometry(bprof, 20)), goldM, 0, -0.12, 0);
  ball(bellP, 0.05, 0.05, 0.05, 0, 0, -0.3, 0, goldM);
  // 彩帶觸手（外圈 8 條）
  const cols = [GOLD, HOLLY, RED, GOLD];
  const candyM = cachedMat('jellyCandy', () => new THREE.MeshStandardMaterial({ map: candyTex('jelly', { n: 3, thin: false }), roughness: 0.3 }));
  const tents = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.2;
    const tm = i % 2 ? shiny(cols[(i >> 1) % 4], { metalness: 0.3 }) : candyM;
    tents.push(chain(root, 4, -0.24, (q, k) => {
      mesh(q, G(`jt4${k}`, () => new THREE.CapsuleGeometry(0.055 - k * 0.008, 0.19, 4, 10)), tm, 0, -0.12, 0);
    }, 'y', Math.cos(a) * 0.44, -0.04, Math.sin(a) * 0.44));
  }
  // 口腕（中間 4 條粉紅花邊）
  const frills = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + PI / 4;
    frills.push(chain(root, 3, -0.2, (q, k) => {
      ball(q, 0.07 - k * 0.01, 0.1, 0.035, 0xff9cc7, 0, -0.09, 0, { roughness: 0.3, transparent: true, opacity: 0.9 });
    }, 'y', Math.cos(a) * 0.14, -0.1, Math.sin(a) * 0.14));
  }
  // 🔔 簽名動作：幾下大脈衝向上衝、鈴鐺大力搖、成隻發光轉一圈
  anims.push((t, m, info) => {
    const sk = specialK(info);
    const sp = 2.4 + m * 2 + sk * 4;
    const pulse = Math.sin(t * sp);
    const big = 1 + sk * 1.6;
    dome.scale.set(1 + pulse * 0.05 * big, 1 - pulse * 0.07 * big, 1 + pulse * 0.05 * big);
    root.position.y += pulse * 0.07 * big + sk * 0.35;
    root.rotation.y = ramp(specialP(info)) * TAU;
    bellP.rotation.z = Math.sin(t * (4 + sk * 10)) * (0.3 + sk * 0.35);
    bellP.rotation.x = Math.cos(t * 3.3) * 0.15;
    tents.forEach((ch, i) => ch.forEach((q, k) => {
      q.rotation.x = Math.sin(t * sp - k * 0.7 + i) * (0.12 + k * 0.05);
      q.rotation.z = Math.cos(t * 2 - k * 0.6 + i * 1.3) * (0.1 + k * 0.04);
    }));
    frills.forEach((ch, i) => ch.forEach((q, k) => (q.rotation.x = Math.sin(t * 2.6 - k * 0.8 + i * 1.7) * 0.25)));
    bellMat.emissiveIntensity = 0.3 + 0.15 * (pulse + 1) + sk * 0.6;
    goldM.emissiveIntensity = 0.5 + 0.4 * Math.abs(Math.sin(t * 4));
    star.rotation.y = t * 1.5;
    eL.forEach((e) => (e.scale.y = blinkK(t, 0.7)));
  });
  return g;
}

// ================= 🦀 Gingerbread Crab（Rare）=================
// 圓圓薑餅殼 + 白色糖霜花邊、三粒軟糖鈕、眼柄頂大眼、糖霜笑口、會夾嘅大鉗
function gingerbreadCrab() {
  const { g, root, anims } = floater(0.75, 1.5);
  const BR = 0xb8743a;
  const BR2 = 0xa3622c;
  const shell = pivot(root, 0, 0, 0);
  const icing = material(WHITE, { roughness: 0.35 });
  ball(shell, 0.62, 0.36, 0.48, BR, 0, 0, 0, { roughness: 0.75 });
  // 糖霜花邊（波浪圈）
  const ring = torus(shell, 1, 0.03, icing, 0, 0.12, 0, PI * 2, 48);
  ring.rotation.x = PI / 2;
  ring.scale.set(0.56, 0.42, 1);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * PI * 2;
    ball(shell, 0.04, 0.03, 0.04, WHITE, Math.cos(a) * 0.6, 0.06, Math.sin(a) * 0.44, { roughness: 0.35 });
  }
  // 軟糖鈕（閃）
  [[RED, -0.2, 0.06], [HOLLY, 0, 0.12], [RED, 0.2, 0.06]].forEach(([c, x, z]) => ball(shell, 0.07, 0.06, 0.07, c, x, 0.29, z, { roughness: 0.15 }));
  // 糖霜笑口 + 面珠
  smile(shell, 0, 0.04, -0.47, 0.1, 0.022, WHITE);
  cheeks(shell, 0.3, 0.08, -0.41, 0.075, 0.5);
  // 眼柄 + 大圓眼
  const stalks = [-1, 1].map((k) => {
    const p = pivot(shell, k * 0.2, 0.24, -0.3);
    p.rotation.z = -k * 0.2;
    cyl(p, 0.04, 0.05, 0.2, BR2, 0, 0.1, 0, 8);
    const e = eye(p, 0, 0.3, 0, 0.15, { round: true, iris: 0x5b3418 });
    return [p, k, e];
  });
  // 鉗
  const arms = [];
  const claws = [-1, 1].map((k) => {
    const arm = pivot(shell, k * 0.5, -0.02, -0.22);
    arms.push([arm, k]);
    arm.rotation.y = -k * 0.4;
    const up = cyl(arm, 0.06, 0.07, 0.22, BR2, 0, 0, -0.1, 8);
    up.rotation.x = PI / 2;
    ball(arm, 0.16, 0.13, 0.17, BR, 0, 0.02, -0.3, { roughness: 0.7 }); // 鉗掌
    // 下面固定指 + 上面會郁嘅指（尖尖、中間有隙）
    const low = cone(arm, 0.06, 0.24, BR2, 0, -0.04, -0.5, 10);
    low.rotation.x = -PI / 2 - 0.15;
    const top = pivot(arm, 0, 0.06, -0.38);
    const tf = cone(top, 0.065, 0.28, BR, 0, 0.0, -0.13, 10);
    tf.rotation.x = -PI / 2 + 0.2;
    ball(top, 0.035, 0.02, 0.035, WHITE, 0, 0.04, -0.12, { roughness: 0.3 }); // 糖霜點
    torus(arm, 0.12, 0.018, icing, 0, 0.02, -0.2, PI * 2, 18); // 糖霜手鈪
    return top;
  });
  // 腳（3 對，兩節）
  const legs = [];
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) {
    const p = pivot(shell, k * 0.52, -0.08, 0.0 + i * 0.15);
    const a = cyl(p, 0.035, 0.04, 0.26, BR2, k * 0.12, 0, 0, 6);
    a.rotation.z = PI / 2 + k * 0.4;
    const b = cyl(p, 0.02, 0.035, 0.2, BR2, k * 0.26, -0.12, 0, 6);
    b.rotation.z = k * 0.4;
    legs.push([p, k, i]);
  }
  // 🦀 簽名動作：舉高兩隻鉗「咔咔」拍、打橫行跳舞
  anims.push((t, m, info) => {
    const sk = specialK(info);
    const jk = jumpOf(info);
    claws.forEach((c, i) => (c.rotation.x = -0.05 - Math.max(0, Math.sin(t * (2.6 + sk * 9) + i * (1.6 - sk * 1.6))) * 0.5));
    arms.forEach(([a, k]) => {
      a.rotation.x = -sk * 0.9 - jk * 0.4;
      a.rotation.z = k * sk * 0.5;
    });
    root.position.x = Math.sin(t * 5) * 0.22 * sk;
    legs.forEach(([p, k, i]) => (p.rotation.z = k * Math.sin(t * (5 + m * 4 + sk * 6) + i * 1.3) * 0.25 - k * jk * 0.4));
    stalks.forEach(([p, k, e], i) => {
      p.rotation.x = Math.sin(t * 1.6 + i) * 0.12;
      e.scale.y = blinkK(t, i * 0.02);
    });
    shell.rotation.z = Math.sin(t * 1.4) * 0.06;
  });
  return g;
}

// ================= 🦭 Elf Seal Pup（Rare）=================
// 白色毛毛豎琴海豹 BB：超大黑眼、粉紅鼻、綠色精靈帽 + 金鈴、尖耳、紅白間條頸巾
function elfSealPup() {
  const { g, root, anims } = floater(0.75, 1.7);
  const FUR = 0xf7f9fc;
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.46, 0.42, 0.62, 0, 0, 0, 0.1, fluffy(FUR));
  ball(body, 0.36, 0.22, 0.48, 0xe8eef5, 0, -0.22, 0.08, { roughness: 0.9 });
  const head = pivot(body, 0, 0.2, -0.46);
  ball(head, 0.42, 0.38, 0.38, 0, 0, 0, 0, fluffy(FUR));
  ball(head, 0.2, 0.13, 0.12, 0xffffff, 0, -0.1, -0.3, { roughness: 0.9 }); // 口鼻
  const eL = eyes(head, 0.16, 0.06, -0.29, 0.13, 0.4, { iris: 0x241a14 });
  ball(head, 0.055, 0.04, 0.04, 0x3a2a2a, 0, -0.05, -0.41, { roughness: 0.2 }); // 鼻
  smile(head, -0.035, -0.12, -0.4, 0.035, 0.01);
  smile(head, 0.035, -0.12, -0.4, 0.035, 0.01);
  cheeks(head, 0.27, -0.08, -0.28, 0.06, 0.6);
  for (const k of [-1, 1]) for (const a of [-0.15, 0.08]) {
    const w = cyl(head, 0.006, 0.006, 0.22, 0xc0c4cc, k * 0.2, -0.1 + a * 0.2, -0.36, 4);
    w.rotation.z = PI / 2 + k * a;
  }
  // 尖耳（粉紅內）
  for (const k of [-1, 1]) {
    const ear = pivot(head, k * 0.36, 0.1, 0.02);
    ear.rotation.z = -k * 1.1;
    cone(ear, 0.07, 0.24, FUR, 0, 0.1, 0, 8);
    cone(ear, 0.04, 0.16, 0xffc4d0, 0, 0.09, -0.03, 8);
  }
  // 精靈帽（綠 + 紅白邊 + 金鈴）
  const hat = pivot(head, 0, 0.3, 0.04);
  hat.rotation.set(0.25, 0, 0.15);
  const brim = torus(hat, 0.24, 0.07, material(RED, { roughness: 0.8 }), 0, 0, 0, PI * 2, 22);
  brim.rotation.x = PI / 2;
  cyl(hat, 0.14, 0.24, 0.22, shiny(HOLLY, { roughness: 0.6 }), 0, 0.12, 0);
  const tip = pivot(hat, 0, 0.22, 0);
  const tc = cone(tip, 0.14, 0.4, shiny(HOLLY, { roughness: 0.6 }), 0.02, 0.16, 0.06);
  tc.rotation.x = 0.5;
  const bellM = glow(GOLD, 0.5, { metalness: 0.6 });
  ball(tip, 0.07, 0.07, 0.07, 0, 0, 0.32, 0.2, bellM);
  // 頸巾（紅白間條）+ 一條尾
  const scarfM = cachedMat('sealScarf', () => new THREE.MeshStandardMaterial({ map: candyTex('scarf', { n: 10, thin: false, stripe: '#d81e34' }), roughness: 0.8 }));
  const scarf = torus(body, 0.34, 0.08, scarfM, 0, 0.12, -0.28, PI * 2, 24);
  scarf.rotation.x = PI / 2 - 0.25;
  const sTail = pivot(body, 0.2, 0.06, -0.48);
  const st = mesh(sTail, G('scarfEnd', () => new THREE.BoxGeometry(0.12, 0.3, 0.05)), scarfM, 0, -0.14, 0);
  st.rotation.z = 0.2;
  // 前鰭 + 後鰭
  const fl = [-1, 1].map((k) => sideFin(body, k, k * 0.38, -0.22, -0.1, fluffy(0xe4e9f0), 1.4, { sweep: 0.6, droop: 0.4 }));
  const rear = pivot(body, 0, -0.04, 0.66);
  for (const k of [-1, 1]) {
    const f = slab(rear, [[0, 0.04], [-0.2, 0.08], [-0.26, 0.02], [-0.24, -0.06], [0, -0.04]], 0.04, 0, { plane: 'flat', key: 'sealRear', extra: fluffy(0xe4e9f0) });
    f.rotation.z = k * 0.4;
  }
  // 🦭 簽名動作：喺水入面打個滾，再拍拍手（鰭）
  anims.push((t, m, info) => {
    const p0 = specialP(info);
    const sk = specialK(info);
    const roll = ramp(p0, 0.1, 0.55);
    const clap = p0 > 0.55 ? sk : 0;
    const sp = 3 + m * 3;
    fl.forEach(([p, k, d]) => (p.rotation.z = -k * (d + Math.sin(t * sp) * 0.35 * (1 - clap) - clap * (0.9 + Math.abs(Math.sin(t * 12)) * 0.5))));
    rear.rotation.x = Math.sin(t * sp) * 0.3;
    body.rotation.x = Math.sin(t * sp) * 0.04;
    body.rotation.z = roll * TAU;
    head.rotation.y = Math.sin(t * 0.8) * 0.18;
    head.rotation.z = Math.sin(t * 0.6) * 0.06;
    tip.rotation.x = Math.sin(t * 2.4) * 0.2;
    sTail.rotation.x = 0.3 + Math.sin(t * 3) * 0.2;
    bellM.emissiveIntensity = 0.4 + 0.5 * Math.abs(Math.sin(t * 3));
    eL.forEach((e) => (e.scale.y = blinkK(t, 0.15)));
  });
  return g;
}

// ================= 🐡 Ornament Pufferfish（Epic）=================
// 閃亮紅色聖誕波波（金色鋸齒帶 + 白點）、金蓋掛鈎、軟刺、大眼、嘟嘴，會間中吹脹
function ornamentPufferfish() {
  const { g, root, anims } = floater(1.0, 2.1);
  const tex = canvasTex('ornament', 256, 128, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ff4d5e');
    gr.addColorStop(0.5, '#d61a2f');
    gr.addColorStop(1, '#a50f22');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    // 金色鋸齒帶
    c.fillStyle = '#ffd24a';
    c.fillRect(0, h * 0.47, w, h * 0.06);
    c.beginPath();
    for (let i = 0; i <= 16; i++) {
      const x = (i / 16) * w;
      c.lineTo(x, i % 2 ? h * 0.4 : h * 0.47);
    }
    c.lineTo(w, h * 0.47);
    c.lineTo(0, h * 0.47);
    c.fill();
    c.beginPath();
    for (let i = 0; i <= 16; i++) {
      const x = (i / 16) * w;
      c.lineTo(x, i % 2 ? h * 0.6 : h * 0.53);
    }
    c.lineTo(w, h * 0.53);
    c.lineTo(0, h * 0.53);
    c.fill();
    // 白點（雪）
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 24; i++) {
      c.beginPath();
      c.arc((i * 53) % w, (i % 2 ? 0.25 : 0.75) * h + ((i * 7) % 9) - 4, 3, 0, PI * 2);
      c.fill();
    }
  });
  const shell = cachedMat('ornamentShell', () => new THREE.MeshStandardMaterial({ map: tex, metalness: 0.35, roughness: 0.16 }));
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.6, 0.6, 0.6, 0, 0, 0, 0, shell);
  // 軟刺
  const spikeM = material(0xffd6dc, { roughness: 0.4 });
  for (let i = 0; i < 30; i++) {
    const y = 1 - (i / 29) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.4;
    const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (dir.z < -0.55 || dir.y > 0.8) continue;
    const sp = cone(body, 0.035, 0.12, spikeM, dir.x * 0.62, dir.y * 0.62, dir.z * 0.62, 8);
    sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }
  // 金蓋 + 掛鈎
  const goldM = metal(GOLD);
  cyl(body, 0.15, 0.18, 0.16, goldM, 0, 0.64, 0, 16);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    ball(body, 0.03, 0.06, 0.03, 0, Math.cos(a) * 0.17, 0.58, Math.sin(a) * 0.17, goldM);
  }
  torus(body, 0.08, 0.018, goldM, 0, 0.8, 0, PI * 2, 16);
  // 面
  const eL = eyes(body, 0.22, 0.12, -0.53, 0.17, 0.4, { iris: 0x2a9d6a });
  const lips = torus(body, 0.06, 0.03, material(0xff8fa0, { roughness: 0.3 }), 0, -0.12, -0.6, PI * 2, 16);
  void lips;
  cheeks(body, 0.36, -0.06, -0.47, 0.08, 0.6);
  // 鰭 + 尾（金）
  const fins = [-1, 1].map((k) => sideFin(root, k, k * 0.58, -0.08, 0.05, shiny(GOLD, { metalness: 0.4 }), 1.1, { sweep: 0.8, droop: 0.2 }));
  const tail = pivot(root, 0, 0, 0.58);
  const tf = slab(tail, TAIL, 0.04, 0, { plane: 'side', key: 'dpTail', extra: shiny(GOLD, { metalness: 0.4 }) });
  tf.scale.setScalar(0.8);
  // 🎈 簽名動作：吹到好脹好脹、轉一圈，再「噗」一聲縮返
  anims.push((t, m, info) => {
    const p0 = specialP(info);
    const big = p0 < 0 ? 0 : p0 < 0.75 ? ramp(p0, 0.05, 0.4) : Math.max(0, 1 - (p0 - 0.75) / 0.1);
    const puff = Math.max(Math.max(0, Math.sin(t * 0.7)) ** 3 * 0.18, big * 0.55); // 間中吹脹
    body.scale.setScalar(1 + puff);
    body.rotation.y = Math.sin(t * 0.9) * 0.12 + ramp(p0, 0.35, 0.75) * TAU;
    fins.forEach(([p, k]) => (p.rotation.y = k * Math.sin(t * 7) * 0.5));
    tail.rotation.y = Math.sin(t * (5 + m * 3)) * 0.5;
    eL.forEach((e) => (e.scale.y = blinkK(t, 0.5)));
  });
  return g;
}

// ================= ❄️ Snowflake Seahorse（Epic）=================
// 冰藍色海馬：圓頭 + 長嘴、超大眼、頭頂發光雪花冠、肚有白色間紋、捲尾、透明背鰭（好快咁擺）
function snowflakeSeahorse() {
  const { g, root, anims } = floater(1.05, 2.6);
  const ICE = 0x7fd0f5;
  const BELLY = 0xe6f8ff;
  const iceM = shiny(ICE, { roughness: 0.3 });
  // 身（大肚）
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.27, 0.36, 0.26, 0, 0, 0.12, 0, iceM);
  ball(body, 0.2, 0.3, 0.14, BELLY, 0, 0.1, -0.15, { roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const r = torus(body, 0.15 - Math.abs(i - 1.5) * 0.02, 0.012, material(WHITE), 0, -0.08 + i * 0.13, -0.2, PI, 12);
    r.rotation.set(0, PI / 2, PI / 2);
    r.scale.set(1, 1, 0.6);
  }
  // 白點
  for (let i = 0; i < 6; i++) ball(body, 0.03, 0.03, 0.02, WHITE, (i % 2 ? 1 : -1) * 0.23, -0.02 + i * 0.07, 0.02 + (i % 3) * 0.05, { emissive: 0xffffff, emissiveIntensity: 0.3 });
  // 頭
  const head = pivot(body, 0, 0.52, -0.04);
  ball(head, 0.24, 0.23, 0.25, 0, 0, 0, 0, iceM);
  const snout = cyl(head, 0.06, 0.08, 0.28, iceM, 0, -0.06, -0.3, 12);
  snout.rotation.x = PI / 2 + 0.2;
  ball(head, 0.075, 0.065, 0.04, 0x4fb3e0, 0, -0.09, -0.44, { roughness: 0.3 });
  const eL = eyes(head, 0.16, 0.04, -0.14, 0.12, 0.7, { iris: 0x2457c5 });
  cheeks(head, 0.2, -0.08, -0.1, 0.05, 0.9);
  // 頭頂鰭（小冠）
  for (let i = 0; i < 3; i++) cone(head, 0.04, 0.12, iceM, 0, 0.24 - i * 0.02, 0.05 + i * 0.08, 6).rotation.x = 0.4;
  // 雪花冠（6 條發光臂）
  const crown = pivot(head, 0, 0.36, 0.02);
  const cm = glow(0xe8fbff, 1.4);
  for (let i = 0; i < 6; i++) {
    const arm = pivot(crown, 0, 0, 0);
    arm.rotation.z = (i / 6) * PI * 2;
    cyl(arm, 0.02, 0.02, 0.24, cm, 0, 0.12, 0, 6);
    for (const k of [-1, 1]) {
      const b = cyl(arm, 0.014, 0.014, 0.09, cm, k * 0.035, 0.18, 0, 6);
      b.rotation.z = -k * 0.8;
    }
  }
  ball(crown, 0.05, 0.05, 0.05, 0, 0, 0, 0, cm);
  // 背鰭（透明，擺好快）
  const dorsal = pivot(body, 0, 0.12, 0.24);
  slab(dorsal, [[0.15, 0], [0.1, 0.14], [-0.05, 0.16], [-0.16, 0.06], [-0.14, 0]], 0.02, 0, { plane: 'side', key: 'horseDorsal', extra: glow(0xc8f0ff, 0.4, { transparent: true, opacity: 0.75, side: THREE.DoubleSide }) }).rotation.set(0, PI / 2, PI / 2);
  // 捲尾（向前捲）
  const tail = chain(body, 9, -0.13, (q, i) => {
    const w = 0.2 - i * 0.018;
    ball(q, w, 0.12, w * 0.9, 0, 0, -0.06, 0, i % 2 ? material(BELLY, { roughness: 0.4 }) : iceM);
  }, 'y', 0, -0.16, 0.02);
  // ❄️ 簽名動作：雪花冠好快咁轉、發光，成隻上下彈跳跳舞，條尾捲實
  anims.push((t, m, info) => {
    const sk = specialK(info);
    const p0 = specialP(info);
    tail.forEach((q, i) => (q.rotation.x = (i < 2 ? 0.12 : 0.22 + i * 0.07) * (1 + sk * 0.5) + Math.sin(t * 1.5 - i * 0.4) * 0.06));
    dorsal.rotation.y = Math.sin(t * 12) * 0.35;
    crown.rotation.z = t * 0.8 + ramp(p0, 0.1, 0.9) * TAU * 3;
    head.rotation.x = Math.sin(t * 1.1) * 0.08 - sk * 0.2;
    body.rotation.z = Math.sin(t * 0.9) * 0.05 + Math.sin(t * 7) * 0.12 * sk;
    root.position.y += Math.abs(Math.sin(t * 7)) * 0.25 * sk;
    cm.emissiveIntensity = 1 + Math.sin(t * 2.5) * 0.5 + sk * 2;
    eL.forEach((e) => (e.scale.y = blinkK(t, 0.25)));
    void m;
  });
  return g;
}

// ================= 🐢 Present Turtle（Legendary）=================
// 海龜：個殼係一份軟綿綿嘅聖誕禮物（綠色雪花包裝紙 + 紅絲帶 + 大蝴蝶結 + 禮物牌）、大頭大眼、紅白頸巾
function presentTurtle() {
  const { g, root, anims } = floater(1.0, 2.4);
  const SKIN = 0x8fd16a;
  const skinM = shiny(SKIN, { roughness: 0.5 });
  const paper = canvasTex('giftPaper', 128, 128, (c, w, h) => {
    c.fillStyle = '#1f8a45';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 32 + (j % 2) * 16 + 8;
      const y = j * 32 + 8;
      for (let a = 0; a < 3; a++) {
        c.save();
        c.translate(x, y);
        c.rotate((a / 3) * PI);
        c.fillRect(-6, -1, 12, 2);
        c.restore();
      }
    }
    c.fillStyle = '#ffd24a';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      c.beginPath();
      c.arc(i * 32 + (j % 2 ? 0 : 16) + 8, j * 32 + 24, 2.5, 0, PI * 2);
      c.fill();
    }
  }, { repeat: [3, 2] });
  const paperM = cachedMat('turtlePaper', () => new THREE.MeshStandardMaterial({ map: paper, roughness: 0.55 }));
  const ribbonM = shiny(RED, { roughness: 0.35 });
  // 肚殼 + 禮物殼（圓角）
  ball(root, 0.66, 0.18, 0.76, 0xf3e6c4, 0, -0.2, 0, { roughness: 0.6 });
  const shell = pivot(root, 0, 0, 0);
  ball(shell, 0.72, 0.44, 0.82, 0, 0, 0.02, 0, paperM);
  // 絲帶（貼住殼嘅兩條弧）
  for (const rot of [0, PI / 2]) {
    const r = torus(shell, 1, 0.06, ribbonM, 0, 0.02, 0, PI, 36);
    r.rotation.y = rot;
    r.scale.set(rot ? 0.82 : 0.72, 0.45, 1);
    if (!rot) r.scale.set(0.73, 0.45, 1);
  }
  // 蝴蝶結
  const bow = pivot(shell, 0, 0.45, 0);
  for (const k of [-1, 1]) {
    const loop = torus(bow, 0.13, 0.05, ribbonM, k * 0.14, 0.08, 0, PI * 2, 16);
    loop.rotation.set(0, PI / 2, k * 0.5);
    loop.scale.set(1, 0.7, 1);
    const end = mesh(bow, G('bowEnd', () => new THREE.BoxGeometry(0.08, 0.04, 0.28)), ribbonM, k * 0.1, -0.02, 0.18);
    end.rotation.y = k * 0.4;
  }
  ball(bow, 0.08, 0.07, 0.08, DEEP_RED, 0, 0.06, 0, { roughness: 0.3 });
  // 禮物牌
  const tag = mesh(shell, G('giftTag', () => new THREE.BoxGeometry(0.2, 0.13, 0.02)), material(0xfff4d6), 0.42, 0.16, -0.66);
  tag.rotation.set(-0.5, 0.3, 0.25);
  // 頭
  const head = pivot(root, 0, 0.06, -0.78);
  ball(head, 0.34, 0.31, 0.34, 0, 0, 0.04, -0.18, skinM);
  const eL = eyes(head, 0.15, 0.1, -0.44, 0.13, 0.4, { iris: 0x2d5a1e });
  smile(head, 0, -0.06, -0.51, 0.07);
  cheeks(head, 0.24, -0.02, -0.42, 0.06, 0.6);
  const scarfM = cachedMat('sealScarf', () => new THREE.MeshStandardMaterial({ map: candyTex('scarf', { n: 10, thin: false, stripe: '#d81e34' }), roughness: 0.8 }));
  const scarf = torus(head, 0.25, 0.07, scarfM, 0, -0.08, 0.06, PI * 2, 22);
  scarf.rotation.x = PI / 2;
  // 鰭（槳形）
  const PADDLE = [[0.12, 0], [0.08, 0.1], [-0.1, 0.16], [-0.5, 0.12], [-0.7, 0.04], [-0.5, -0.04], [-0.1, -0.06]];
  const fl = [-1, 1].map((k) => sideFin(root, k, k * 0.6, -0.08, -0.38, skinM, 1, { sweep: 0.45, droop: 0.15, key: 'turtlePaddle', shape: PADDLE }));
  const bl = [-1, 1].map((k) => sideFin(root, k, k * 0.5, -0.12, 0.6, skinM, 0.5, { sweep: 1.0, droop: 0.15, key: 'turtlePaddle', shape: PADDLE }));
  cone(root, 0.08, 0.2, skinM, 0, -0.05, 0.84).rotation.x = PI / 2;
  // 🎁 簽名動作：縮頭縮手入禮物殼、個蝴蝶結轉兩轉，再彈返出嚟
  anims.push((t, m, info) => {
    const p0 = specialP(info);
    const hide = p0 < 0 ? 0 : p0 < 0.7 ? ramp(p0, 0.0, 0.2) : 1 - ramp(p0, 0.7, 0.82);
    const sp = 1.8 + m * 1.6;
    fl.forEach(([p, k, d]) => {
      p.rotation.z = -k * (d + Math.sin(t * sp) * 0.45 * (1 - hide));
      p.rotation.y = k * Math.cos(t * sp) * 0.25;
      p.scale.setScalar(1 - hide * 0.85);
    });
    bl.forEach(([p, k]) => {
      p.rotation.y = k * Math.sin(t * sp + 1) * 0.3;
      p.scale.setScalar(1 - hide * 0.85);
    });
    head.position.z = -0.78 + hide * 0.42;
    head.scale.setScalar(1 - hide * 0.35);
    head.rotation.y = Math.sin(t * 0.7) * 0.15;
    head.rotation.x = Math.sin(t * 0.9) * 0.05;
    bow.rotation.y = Math.sin(t * 1.2) * 0.12 + ramp(p0, 0.2, 0.7) * TAU * 2;
    bow.position.y = 0.45 + hide * Math.abs(Math.sin(t * 8)) * 0.08;
    eL.forEach((e) => (e.scale.y = blinkK(t, 0.6)));
  });
  return g;
}

// ================= 🐙 Wreath Octopus（Legendary）=================
// 粉紫色八爪魚：大圓頭 + 斑點、超大眼、頭頂戴住有彩燈 + 紅莓 + 蝴蝶結嘅花環、8 條捲尾觸手
function wreathOctopus() {
  const { g, root, anims } = floater(1.5, 2.8);
  const PUR = 0xb565d8;
  const purM = shiny(PUR, { roughness: 0.35 });
  const head = pivot(root, 0, 0.3, 0);
  ball(head, 0.6, 0.64, 0.58, 0, 0, 0.32, 0.06, purM);
  for (let i = 0; i < 9; i++) {
    const a = 0.8 + i * 0.55;
    ball(head, 0.07, 0.07, 0.03, 0xe6b8f5, Math.cos(a) * 0.5, 0.45 + Math.sin(i * 2.1) * 0.25, 0.06 + Math.sin(a) * 0.38, { roughness: 0.4 }).lookAt(0, 0.4, 0);
  }
  const eL = eyes(head, 0.22, 0.12, -0.46, 0.19, 0.38, { iris: 0x6a2c91 });
  smile(head, 0, -0.1, -0.52, 0.06);
  cheeks(head, 0.38, -0.02, -0.4, 0.08, 0.6);
  // 花環（頭頂斜戴）
  const wreath = pivot(head, 0, 0.84, 0.08);
  wreath.rotation.x = 0.28;
  const ring = torus(wreath, 0.38, 0.09, material(0x1d6b33, { roughness: 0.8 }), 0, 0, 0, PI * 2, 28);
  ring.rotation.x = PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    const l = ball(wreath, 0.13, 0.04, 0.08, i % 2 ? 0x2e8b3e : 0x3fa34f, Math.cos(a) * 0.38, 0.06, Math.sin(a) * 0.38, { roughness: 0.5 });
    l.rotation.y = -a + 0.6;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    ball(wreath, 0.045, 0.045, 0.045, RED, Math.cos(a) * 0.4, 0.12, Math.sin(a) * 0.4, { roughness: 0.2 });
  }
  lightRing(wreath, 10, 0.44, 0.08, 0.035, anims);
  const bowP = pivot(wreath, 0, 0.04, -0.46);
  for (const k of [-1, 1]) {
    const lp = torus(bowP, 0.07, 0.03, shiny(RED), k * 0.08, 0, 0, PI * 2, 12);
    lp.rotation.set(0, 0, k * 0.4);
    lp.scale.set(1.2, 0.8, 1);
  }
  ball(bowP, 0.04, 0.04, 0.04, DEEP_RED, 0, 0, 0);
  // 8 條觸手（漸細、尾捲起）
  const arms = [];
  const sucker = material(0xf6dcff, { roughness: 0.5 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 8;
    const base = pivot(root, Math.cos(a) * 0.32, 0.08, Math.sin(a) * 0.32);
    base.rotation.y = -a + PI / 2;
    arms.push(chain(base, 5, 0.2, (q, k) => {
      const w = 0.14 - k * 0.018;
      ball(q, w, w * 0.85, 0.13, 0, 0, 0, 0.09, purM);
      if (k % 2) ball(q, w * 0.38, w * 0.16, w * 0.38, 0, 0, -w * 0.75, 0.09, sucker);
    }));
  }
  // 🐙 簽名動作：八隻手張開成粒星星、一路揮手一路轉圈
  anims.push((t, m, info) => {
    const sk = specialK(info);
    const jk = jumpOf(info);
    const sp = 2 + m * 2 + sk * 3;
    arms.forEach((ch, i) => ch.forEach((q, k) => {
      q.rotation.x = (k === 0 ? 0.6 - sk * 0.75 + jk * 0.3 : (-0.05 - k * 0.06) * (1 - sk) + sk * 0.05) + Math.sin(t * sp - k * 0.6 + i * 0.8) * (0.18 + sk * 0.12);
      q.rotation.y = Math.cos(t * 1.4 - k * 0.5 + i) * 0.1;
    }));
    root.rotation.y = ramp(specialP(info), 0.15, 0.85) * TAU;
    root.position.y += sk * 0.25;
    head.scale.setScalar(1 + Math.sin(t * 2) * 0.025 + sk * 0.06);
    head.rotation.z = Math.sin(t * 0.8) * 0.05;
    wreath.rotation.y = Math.sin(t * 0.9) * 0.2;
    eL.forEach((e) => (e.scale.y = blinkK(t, 0.85)));
  });
  return g;
}

// ================= 🐋 Frosty Narwhal Calf（Mythic）=================
// 胖嘟嘟獨角鯨 BB：灰藍斑點皮 + 白肚、超大眼、發光冰晶螺旋長牙（有一個細雪花喺尖）、紅白頸巾、雪花閃閃
function frostyNarwhalCalf() {
  const { g, root, anims } = floater(1.0, 2.0);
  const SKIN = 0x8fb3c9;
  const skinM = shiny(SKIN, { roughness: 0.4 });
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.52, 0.48, 0.8, 0, 0, 0, 0, skinM);
  ball(body, 0.42, 0.3, 0.66, 0xf2f7fb, 0, -0.2, -0.04, { roughness: 0.45 });
  for (let i = 0; i < 12; i++) {
    const a = -0.6 + (i % 4) * 0.4;
    const z = -0.3 + Math.floor(i / 4) * 0.28;
    const k = Math.sqrt(Math.max(0, 1 - (z / 0.8) ** 2));
    ball(body, 0.05, 0.03, 0.06, 0x5e86a0, Math.sin(a) * 0.5 * k, Math.cos(a) * 0.46 * k, z, { roughness: 0.5 }).lookAt(0, 0, z);
  }
  const eL = eyes(body, 0.25, 0.04, -0.62, 0.14, 0.55, { iris: 0x245a8a });
  smile(body, 0, -0.12, -0.76, 0.08);
  cheeks(body, 0.36, -0.08, -0.56, 0.07, 0.7);
  // 冰牙（扭紋）
  const tuskM = glow(0xbfeaff, 1.1, { metalness: 0.2, roughness: 0.1 });
  const tusk = pivot(body, 0, 0.16, -0.72);
  tusk.rotation.x = -PI / 2 + 0.2;
  cone(tusk, 0.07, 1.1, tuskM, 0, 0.55, 0, 10);
  for (let k = 0; k < 6; k++) {
    const r = torus(tusk, 0.062 - k * 0.009, 0.014, glow(WHITE, 1.2), 0, 0.1 + k * 0.16, 0, PI * 2, 12);
    r.rotation.x = PI / 2 + 0.35;
  }
  const flake = pivot(tusk, 0, 1.12, 0); // 尖嘅細星
  const fm = glow(0xffffff, 1.8);
  ball(flake, 0.05, 0.05, 0.05, 0, 0, 0, 0, fm);
  // 🎅 聖誕帽（戴喺頭頂，冰牙後面）
  const { tip: hatTip } = santaHat(body, 0.06, 0.42, -0.36, 1.25, { tiltX: 0.45, tiltZ: -0.3 });
  // 胸鰭
  const fl = [-1, 1].map((k) => sideFin(body, k, k * 0.46, -0.24, -0.2, skinM, 1.25, { sweep: 0.8, droop: 0.5 }));
  // 尾 + 尾鰭（打橫）
  const tail = pivot(body, 0, 0.02, 0.68);
  ball(tail, 0.24, 0.2, 0.34, 0, 0, 0, 0.18, skinM);
  const fluke = pivot(tail, 0, 0, 0.46);
  const FLUKE = [[0, 0.06], [-0.2, 0.26], [-0.3, 0.42], [-0.2, 0.34], [-0.1, 0], [-0.2, -0.34], [-0.3, -0.42], [-0.2, -0.26], [0, -0.06]];
  slab(fluke, FLUKE.map(([a, b]) => [b, a]), 0.05, 0, { plane: 'flat', key: 'narFluke', extra: skinM });
  // 雪花閃閃
  const snow = particles(root, 16, { color: 0xe1f5fe, size: 0.12, place: (i, t) => {
    const k = (i / 16 + t * 0.15) % 1;
    const a = i * 2.4 + t * 0.6;
    return [Math.cos(a) * (0.8 + (i % 3) * 0.2), -0.4 + k * 1.6, Math.sin(a) * 1.1];
  } });
  // 🦄 簽名動作：好似陀螺咁打兩個轉、冰牙發好光
  anims.push((t, m, info) => {
    const sk = specialK(info);
    const sp = 2.2 + m * 2 + sk * 3;
    tail.rotation.x = Math.sin(t * sp) * 0.25;
    fluke.rotation.x = Math.sin(t * sp - 0.8) * 0.35;
    body.rotation.x = -Math.sin(t * sp) * 0.04 - sk * 0.25;
    body.rotation.z = ramp(specialP(info), 0.15, 0.85) * TAU * 2;
    fl.forEach(([p, k, d]) => (p.rotation.z = -k * (d + Math.sin(t * sp * 0.8) * 0.3)));
    hatTip.rotation.z = Math.sin(t * 2) * 0.25;
    tuskM.emissiveIntensity = 0.9 + Math.sin(t * 2.2) * 0.4 + sk * 2.2;
    fm.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.6;
    snow(t);
    eL.forEach((e) => (e.scale.y = blinkK(t, 0.33)));
  });
  return g;
}

// ================= 🌠 Aurora Manta（Mythic）=================
// 大魔鬼魚：深藍背上有北極光（綠→青→紫）發光紋，翼尖微微向上，白肚、可愛大眼 + 闊笑口、長尾 + 金星
function auroraManta() {
  const { g, root, anims } = floater(1.4, 2.0);
  const aur = canvasTex('aurora', 256, 256, (c, w, h) => {
    c.fillStyle = '#121a4a';
    c.fillRect(0, 0, w, h);
    const cols = ['#5dffb0', '#2ff3ff', '#8a63ff', '#ff7ce6'];
    c.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 4; s++) {
      for (let x = 0; x < w; x += 2) {
        const y = h * (0.2 + s * 0.18) + Math.sin(x * 0.03 + s * 1.7) * 18;
        const gr = c.createLinearGradient(0, y - 22, 0, y + 22);
        gr.addColorStop(0, 'rgba(0,0,0,0)');
        gr.addColorStop(0.5, cols[s]);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gr;
        c.globalAlpha = 0.8;
        c.fillRect(x, y - 22, 2, 44);
      }
    }
    c.globalAlpha = 1;
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 40; i++) c.fillRect((i * 97) % w, (i * 61) % h, 2, 2);
  }, { repeat: [0.6, 1.0] });
  if (aur) aur.offset.set(0, 0.5);
  const backM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: aur, emissive: 0xffffff, emissiveMap: aur, emissiveIntensity: 0.7, roughness: 0.35 });
  const bellyM = material(0xeef1ff, { roughness: 0.5 });
  const DARK = 0x16205a;
  // 身
  ball(root, 0.5, 0.17, 0.7, 0, 0, 0.02, 0, backM);
  ball(root, 0.46, 0.14, 0.64, 0, 0, -0.07, 0, bellyM);
  // 翼（上深藍北極光 + 下白）
  const WING = [[0, 0.55], [0.5, 0.42], [1.0, 0.16], [1.28, -0.06], [1.0, -0.18], [0.5, -0.28], [0, -0.42]];
  const wings = [-1, 1].map((k) => {
    const w = pivot(root, k * 0.3, 0, 0);
    const bend = (x) => x * x * 0.05;
    const pts = k > 0 ? WING : WING.map(([a, b]) => [-a, b]).reverse(); // 左翼 = 鏡像形狀（唔用負 scale）
    const side = k > 0 ? 'R' : 'L';
    slab(w, pts, 0.06, 0, { plane: 'flat', key: 'mantaWing' + side, bend, bevel: 0.03, extra: backM });
    const bot = slab(w, pts, 0.04, 0, { plane: 'flat', key: 'mantaWingB' + side, bend, bevel: 0.02, extra: bellyM });
    bot.position.y = -0.05;
    return [w, k];
  });
  // 頭鰭（兩隻捲捲角）
  for (const k of [-1, 1]) {
    const c = pivot(root, k * 0.36, 0, -0.66);
    const lobe = slab(c, [[0, 0.06], [0.2, 0.05], [0.26, 0], [0.2, -0.05], [0, -0.06]], 0.06, 0, { plane: 'side', key: 'mantaLobe', extra: material(DARK, { roughness: 0.4 }) });
    lobe.rotation.set(0.5, 0, 0);
  }
  // Issue #39：前面加個圓圓嘅面，眼大啲、正面望到，面紅 + 闊笑口
  ball(root, 0.42, 0.26, 0.3, 0, 0, 0.05, -0.5, backM);
  ball(root, 0.38, 0.16, 0.26, 0, 0, -0.06, -0.52, bellyM);
  const eL = eyes(root, 0.2, 0.17, -0.74, 0.15, 0.45, { iris: 0x2a2f9a, pitch: -0.1 });
  smile(root, 0, -0.03, -0.79, 0.09, 0.02);
  cheeks(root, 0.32, 0.04, -0.7, 0.065, 0.7);
  // 頭頂一粒發光小星（北極光公主）
  const crownStar = cone(root, 0.06, 0.16, glow(0xb2ff59, 1.4), 0, 0.33, -0.55, 5);
  // 長尾 + 金星
  const tail = chain(root, 4, 0.3, (q) => cyl(q, 0.03, 0.045, 0.32, material(DARK), 0, 0, 0.15, 6).rotation.x = PI / 2, 'z', 0, 0, 0.6);
  const starM = glow(GOLD, 1.6);
  const star = pivot(tail[3], 0, 0, 0.36);
  for (let i = 0; i < 5; i++) {
    const c = cone(star, 0.05, 0.16, starM, 0, 0, 0, 4);
    c.rotation.z = (i / 5) * PI * 2;
    c.position.set(-Math.sin((i / 5) * PI * 2) * 0.06, Math.cos((i / 5) * PI * 2) * 0.06, 0);
  }
  // 閃粉
  const glit = particles(root, 20, { color: 0xb2ff59, size: 0.1, place: (i, t) => {
    const k = (i / 20 + t * 0.2) % 1;
    return [Math.sin(i * 3.1) * 1.6, 0.15 + Math.sin(t * 2 + i) * 0.1, -0.6 + k * 2.4];
  } });
  // 🌌 簽名動作：大力拍翼、向後打個大空翻，北極光紋光晒
  anims.push((t, m, info) => {
    const sk = specialK(info);
    const loop = ramp(specialP(info), 0.2, 0.8);
    const sp = 1.6 + m * 1.4 + sk * 2.5;
    wings.forEach(([w, k]) => (w.rotation.z = k * Math.sin(t * sp) * (0.38 + sk * 0.3)));
    tail.forEach((q, i) => (q.rotation.y = Math.sin(t * sp - 1 - i * 0.5) * 0.18));
    root.rotation.x = Math.sin(t * sp) * 0.05 + loop * TAU;
    root.position.y += Math.sin(loop * PI) * 0.6;
    backM.emissiveIntensity = 0.55 + 0.35 * Math.abs(Math.sin(t * 1.3)) + sk * 0.8;
    star.rotation.z = t * 2;
    crownStar.rotation.y = t * 1.5;
    glit(t);
    eL.forEach((e) => (e.scale.y = blinkK(t, 0.1)));
  });
  return g;
}

// ================= 🐉 ABYSSAL ICEJAW（Eternal：最勁潛水寵物）=================
// 小朋友張圖：一條冰晶龍鰻。v2：更大隻、更清楚嘅輪廓（唔可愛，係型！）
//  - 深海藍身 + 半透明冰晶甲、每節之間發青光嘅縫
//  - 大頭：尖嘴、會開合嘅下顎 + 兩排冰牙、口入面發藍光、發光怒眼 + 冰眉
//  - 兩隻大冰晶角向後掃 + 腮邊冰扇、背脊一排冰晶刺、冰刀尾鰭
//  - 口前面一團冰霧、動畫：成條身 S 形游
const crystalBody = new THREE.CylinderGeometry(0.7, 1, 1, 6);
const crystalTip = new THREE.ConeGeometry(0.7, 0.9, 6);
function crystal(parent, x, y, z, r, len, m, rx = 0, rz = 0, ry = 0) {
  const p = pivot(parent, x, y, z);
  p.rotation.set(rx, ry, rz);
  const b = new THREE.Mesh(crystalBody, m);
  b.scale.set(r, len, r);
  b.position.y = len / 2;
  b.castShadow = true;
  p.add(b);
  const tip = new THREE.Mesh(crystalTip, m);
  tip.scale.set(r, r * 1.8, r);
  tip.position.y = len + r * 0.8;
  p.add(tip);
  return p;
}
function abyssalIcejaw() {
  const { g, root, anims } = floater(1.7, 3.6);
  const hide = material(0x1d5592, { roughness: 0.3, metalness: 0.25 });
  const hideDark = material(0x0e2448, { roughness: 0.4, metalness: 0.2 });
  const belly = material(0xbfe6ff, { roughness: 0.3 });
  const ice = new THREE.MeshStandardMaterial({ color: 0xa8e8ff, emissive: 0x3aa8ff, emissiveIntensity: 0.55, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.88, flatShading: true });
  const seam = glow(0x45f3ff, 2.4);
  const eyeM = glow(0x9ffcff, 3.2);
  const mouthGlow = glow(0x2b7dff, 1.6);
  const toothM = material(0xf4fbff, { roughness: 0.15, emissive: 0x9fd8ff, emissiveIntensity: 0.3 });

  // ---- 頭 ----
  const head = pivot(root, 0, 0.05, -0.1);
  head.scale.setScalar(1.35);
  ball(head, 0.5, 0.42, 0.62, 0, 0, 0.08, -0.4, hide);
  ball(head, 0.36, 0.22, 0.62, 0, 0, 0.06, -0.92, hide); // 嘴
  ball(head, 0.42, 0.14, 0.5, 0, 0, 0.42, -0.5, hideDark); // 額
  ball(head, 0.3, 0.12, 0.42, 0, 0, -0.14, -0.6, belly); // 喉
  // 頭頂冰甲
  for (let i = 0; i < 4; i++) crystal(head, 0, 0.44 - i * 0.02, -0.9 + i * 0.22, 0.08 + i * 0.012, 0.16, ice, 1.2, 0);
  // 怒眼 + 冰眉
  for (const k of [-1, 1]) {
    const e = ball(head, 0.1, 0.06, 0.14, 0, k * 0.36, 0.26, -0.72, eyeM);
    e.rotation.set(0, k * 0.35, k * -0.25);
    ball(head, 0.04, 0.05, 0.05, 0, k * 0.42, 0.26, -0.74, material(0x06182e));
    const brow = crystal(head, k * 0.3, 0.38, -0.56, 0.06, 0.34, ice, -1.3, -k * 0.5);
    void brow;
  }
  // 上排牙
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) {
    const big = i === 1 || i === 4;
    const tt = cone(head, big ? 0.06 : 0.04, big ? 0.24 : 0.15, toothM, k * (0.26 - i * 0.03), -0.06, -0.62 - i * 0.12, 6);
    tt.rotation.x = PI;
  }
  ball(head, 0.24, 0.05, 0.42, 0, 0, -0.04, -0.88, mouthGlow);
  // 下顎（會開合）
  const jaw = pivot(head, 0, -0.06, -0.3);
  ball(jaw, 0.3, 0.12, 0.62, 0, 0, -0.08, -0.55, hide);
  ball(jaw, 0.22, 0.04, 0.5, 0, 0, 0.0, -0.55, mouthGlow);
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) {
    const big = i === 2 || i === 5;
    cone(jaw, big ? 0.055 : 0.038, big ? 0.22 : 0.14, toothM, k * (0.22 - i * 0.025), 0.06, -0.3 - i * 0.12, 6);
  }
  crystal(jaw, 0, -0.16, -0.9, 0.06, 0.24, ice, -2.4, 0);
  // 大冰晶角 + 腮扇
  for (const k of [-1, 1]) {
    crystal(head, k * 0.28, 0.42, -0.2, 0.13, 1.25, ice, 1.15, -k * 0.35);
    crystal(head, k * 0.4, 0.26, -0.05, 0.09, 0.75, ice, 1.35, -k * 0.85);
    const fan = pivot(head, k * 0.46, 0.02, -0.15);
    fan.rotation.y = k * 0.3;
    for (let i = 0; i < 4; i++) crystal(fan, 0, 0, 0, 0.05, 0.5 - i * 0.06, ice, 1.4 + i * 0.15, -k * (1.1 + i * 0.22));
  }
  // 冰霧呼吸
  const mist = particles(head, 40, { color: 0xbfe9ff, size: 0.35, opacity: 0.55, place: (i, t) => {
    const k = (i / 40 + t * 0.35) % 1;
    const a = i * 2.39;
    const r = 0.08 + k * 0.6;
    return [Math.cos(a) * r, -0.05 + Math.sin(a) * r * 0.6 + k * 0.2, -1.35 - k * 1.3];
  } });

  // ---- 身（一節節，S 形郁）----
  const N = 9;
  const backSpikes = [];
  const segGeo = G('icejawSeg', () => new THREE.SphereGeometry(1, 16, 12));
  const segs = chain(root, N, 0.5, (q, i) => {
    const r = 0.46 - i * 0.038;
    const b = mesh(q, segGeo, hide, 0, 0, 0.25);
    b.scale.set(r, r * 0.92, 0.36);
    const bb = mesh(q, segGeo, belly, 0, -r * 0.4, 0.25);
    bb.scale.set(r * 0.78, r * 0.55, 0.32);
    const s = torus(q, r * 0.92, 0.028, seam, 0, 0, 0.0, PI * 2, 18);
    s.scale.set(1, 0.92, 1);
    const big = i % 2 === 0;
    backSpikes.push(crystal(q, 0, r * 0.82, 0.22, big ? 0.1 : 0.07, big ? 0.5 - i * 0.025 : 0.28, ice, 0.75, 0));
    if (i === 1 || i === 4) for (const k of [-1, 1]) crystal(q, k * r * 0.9, -r * 0.3, 0.2, 0.09, i === 1 ? 0.75 : 0.55, ice, 1.2, -k * 1.9);
  }, 'z', 0, 0, 0.3);
  // ---- 冰刀尾鰭 ----
  const tailP = pivot(segs[N - 1], 0, 0, 0.45);
  crystal(tailP, 0, 0.05, 0, 0.15, 0.95, ice, 1.0, 0);
  crystal(tailP, 0, -0.05, 0, 0.12, 0.65, ice, 2.2, 0);
  for (const k of [-1, 1]) crystal(tailP, k * 0.05, 0, 0.05, 0.08, 0.5, ice, 1.57, -k * 0.5);

  root.rotation.x = -0.05;
  // 🐉 簽名動作：成條身捲起、抬高個頭、張大口吼，冰縫同口一齊爆光
  anims.push((t, m, info) => {
    const sk = specialK(info);
    const sp = 1.4 + m * 1.2;
    segs.forEach((p, i) => {
      p.rotation.y = Math.sin(t * sp - i * 0.6) * 0.24 * (1 - sk) + sk * 0.3;
      p.rotation.x = Math.sin(t * sp * 0.6 - i * 0.5) * 0.06 + sk * (i < 3 ? -0.18 : 0.05);
    });
    tailP.rotation.y = Math.sin(t * sp - N * 0.55) * 0.35;
    head.rotation.y = -Math.sin(t * sp + 0.55) * 0.12 * (1 - sk);
    head.rotation.x = Math.sin(t * 0.6) * 0.05 - sk * 0.45 + sk * Math.sin(t * 30) * 0.03;
    const roar = Math.max(Math.max(0, Math.sin(t * 0.9)) ** 6, sk);
    jaw.rotation.x = 0.1 + Math.abs(Math.sin(t * 0.8)) * 0.1 + roar * 0.35 + sk * 0.25;
    mouthGlow.emissiveIntensity = 1.2 + roar * 2.5;
    seam.emissiveIntensity = 1.8 + Math.sin(t * 2.2) * 0.8 + sk * Math.abs(Math.sin(t * 12)) * 3;
    eyeM.emissiveIntensity = 2.6 + Math.sin(t * 3.1) * 0.9;
    ice.emissiveIntensity = 0.5 + Math.sin(t * 1.3) * 0.12;
    backSpikes.forEach((b, i) => b.scale.setScalar(1 + Math.sin(t * 2 - i * 0.6) * 0.05));
    mist(t);
  });
  return g;
}

export const DIVE_MODELS = {
  Fisch: fisch,
  'Candy Cane Shrimp': candyCaneShrimp,
  'Jingle Jellyfish': jingleJellyfish,
  'Gingerbread Crab': gingerbreadCrab,
  'Elf Seal Pup': elfSealPup,
  'Ornament Pufferfish': ornamentPufferfish,
  'Snowflake Seahorse': snowflakeSeahorse,
  'Present Turtle': presentTurtle,
  'Wreath Octopus': wreathOctopus,
  'Frosty Narwhal Calf': frostyNarwhalCalf,
  'Aurora Manta': auroraManta,
  'Abyssal Icejaw': abyssalIcejaw,
};
