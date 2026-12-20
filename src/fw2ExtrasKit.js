// 🧰 Issue #41 Frostway v2：xmasExtraModels.js 專用小工具（雕石／雕雪、發光裂紋紋理、鱗片、盔甲板、爆散粒子、窄眼）
// 小朋友：「i dont want cute」→ 用雜訊雕出嚟嘅形狀 + 發光紋理（emissiveMap）+ 金屬邊，唔係一嚿嚿波波
// 冇自訂 shader（onBeforeCompile 會令 animalMerge 焊唔到）；冇 PointLight
import * as THREE from 'three';
import { geo, mesh, ap, canvasTex } from './xmasPetsHamlet.js';

const PI = Math.PI;

// ---------- 雜訊 ----------
const h3 = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
export function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, k) => a + (b - a) * k;
  const c = (dx, dy, dz) => h3(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.13, y * 2.13, z * 2.13) * 0.28 + vnoise(x * 4.37, y * 4.37, z * 4.37) * 0.12;
export const rnd = (i) => {
  const x = Math.sin(i * 91.345 + 7.13) * 43758.5453;
  return x - Math.floor(x);
};

// 平滑法線（同一位置用同一條法線）
export function smoothNormals(g0) {
  const g = g0.index ? g0.toNonIndexed() : g0;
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
// 由中心向外推（雜訊）；flat = 保留一塊塊（石／煤）
function displace(g, { amp = 0.15, freq = 1.7, seed = 0, sx = 1, sy = 1, sz = 1, flat = false, shape }) {
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * freq + seed * 7.1, v.y * freq + seed * 3.3, v.z * freq - seed * 5.7) - 0.5;
    v.multiplyScalar(1 + amp * 2 * n);
    v.set(v.x * sx, v.y * sy, v.z * sz);
    if (shape) shape(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  if (flat) {
    const out = g.index ? g.toNonIndexed() : g;
    out.computeVertexNormals();
    return out;
  }
  return smoothNormals(g);
}
// 雕出嚟嘅一嚿（半徑 1 → sx/sy/sz）；shape(v) 可以再改每個點
export const lump = (key, { sx = 1, sy = 1, sz = 1, seed = 0, amp = 0.16, detail = 2, freq = 1.7, flat = false, shape } = {}) =>
  geo(`fwL${key}`, () => displace(new THREE.IcosahedronGeometry(1, detail), { amp, seed, sx, sy, sz, freq, flat, shape }));
// 車床（沿 y 軸）：pts = [[半徑, y], ...]；sz = 前後壓扁；可加雜訊
export const latheY = (key, pts, { seg = 24, sx = 1, sz = 1, amp = 0, seed = 0, freq = 2 } = {}) =>
  geo(`fwY${key}`, () => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), seg);
    if (amp) return displace(g, { amp, seed, sx, sz, freq });
    g.scale(sx, 1, sz);
    g.computeVertexNormals();
    return g;
  });
// 沿 z 軸嘅身（車床再轉橫）：rf(u) 半徑，u 0（頭 -z）→ 1（尾 +z）；ys = 高扁；drop(u) = 上下位移
export const bodyZ = (key, len, rf, { n = 20, seg = 20, ys = 1, xs = 1, drop, amp = 0, seed = 0 } = {}) =>
  geo(`fwZ${key}`, () => {
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(Math.max(0.002, rf(i / n)), -len / 2 + (len * i) / n));
    const g = new THREE.LatheGeometry(pts, seg);
    g.rotateX(PI / 2); // y → z（u = 0 喺 -z）
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      const u = (z + len / 2) / len;
      let x = p.getX(i) * xs, y = p.getY(i) * ys;
      if (amp) {
        const k = 1 + amp * 2 * (fbm(x * 3 + seed, y * 3, z * 3) - 0.5);
        x *= k;
        y *= k;
      }
      p.setXYZ(i, x, y + (drop ? drop(u) : 0), z);
    }
    g.computeVertexNormals();
    return g;
  });
// 直企嘅錐形尖刺／角（彎）：沿住曲線，粗 → 尖
export function hornGeo(key, pts, r0, r1 = 0.002, radial = 8, seg = 14) {
  return geo(`fwH${key}`, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a)));
    const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
    const pos = g.attributes.position;
    const P = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, P);
      const r = r0 + (r1 - r0) * Math.pow(i / seg, 0.9);
      for (let j = 0; j <= radial; j++) {
        const k = i * (radial + 1) + j;
        v.fromBufferAttribute(pos, k).sub(P).multiplyScalar(r).add(P);
        pos.setXYZ(k, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    return g;
  });
}
export const horn = (p, key, pts, r0, m, r1, radial) => mesh(p, hornGeo(key, pts, r0, r1, radial), m);
// 尖角塊片（extrude，有 bevel，尖角）：pts 喺 xy 平面
export const plateGeo = (key, pts, depth = 0.04, bevel = 0.012) =>
  geo(`fwP${key}|${depth}|${bevel}`, () => {
    const s = new THREE.Shape();
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    g.computeVertexNormals();
    return g;
  });
export const plate = (p, key, pts, m, depth, bevel) => mesh(p, plateGeo(key, pts, depth, bevel), m);
// 平順曲線外形嘅塊片（splineThru）
export const curvePlateGeo = (key, pts, depth = 0.03, bevel = 0.01, bend) =>
  geo(`fwC${key}|${depth}`, () => {
    const v = pts.map(([a, b]) => new THREE.Vector2(a, b));
    const s = new THREE.Shape();
    s.moveTo(v[0].x, v[0].y);
    s.splineThru([...v.slice(1), v[0]]);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 1, curveSegments: 10 });
    g.translate(0, 0, -depth / 2);
    if (bend) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + bend(p.getX(i), p.getY(i)));
    }
    g.computeVertexNormals();
    return g;
  });

// ---------- 物料 ----------
const mats = new Map();
export const M = (key, make) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key);
};
export const std = (c, o = {}) => M(`s${c}${JSON.stringify(o)}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }));
export const met = (c, o = {}) => std(c, { metalness: 0.85, roughness: 0.3, ...o });
export const own = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
export const glowOwn = (c, k = 2, o = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.35, ...o });
export const additive = (c, op = 0.7, o = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });

// ---------- 紋理 ----------
const texs = new Map();
const T = (key, make) => {
  if (!texs.has(key)) texs.set(key, make());
  return texs.get(key);
};
function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}
function jagged(x, r, x0, y0, steps, step, ang) {
  x.beginPath();
  x.moveTo(x0, y0);
  let px = x0, py = y0, a = ang;
  for (let k = 0; k < steps; k++) {
    a += (r() - 0.5) * 1.3;
    px += Math.cos(a) * step * (0.6 + r() * 0.8);
    py += Math.sin(a) * step * (0.6 + r() * 0.8);
    x.lineTo(px, py);
  }
  x.stroke();
  return [px, py];
}
// 發光裂紋：回傳 { map, emi }；map = 底色斑紋 + 裂紋（亮色），emi = 黑底 + 白色裂紋（配 emissive 色）
export function crackTex(key, { base = '#1c1a1a', spot = ['#2c2928', '#121010'], line = '#ffb060', n = 14, width = 2.2, seed = 3, size = 256, steps = 9 } = {}) {
  return T(`crack${key}`, () => {
    const r = rng(seed);
    const paths = [];
    for (let i = 0; i < n; i++) paths.push([r() * size, r() * size, r() * PI * 2, 5 + Math.floor(r() * steps)]);
    const draw = (x, s, emi) => {
      x.fillStyle = emi ? '#000' : base;
      x.fillRect(0, 0, s, s);
      const rr = rng(seed + 11);
      if (!emi) for (let i = 0; i < 160; i++) {
        x.fillStyle = spot[i % spot.length];
        x.globalAlpha = 0.35 + rr() * 0.4;
        const w = 4 + rr() * 22;
        x.fillRect(rr() * s, rr() * s, w, w * (0.4 + rr()));
      }
      x.globalAlpha = 1;
      x.lineJoin = 'round';
      for (const [pass, w, a] of emi ? [[0, width * 3.2, 0.25], [1, width, 1]] : [[1, width, 1]]) {
        const r2 = rng(seed + 5);
        x.strokeStyle = emi ? `rgba(255,255,255,${a})` : line;
        x.lineWidth = w;
        for (const [x0, y0, a0, st] of paths) {
          const [ex, ey] = jagged(x, r2, x0, y0, st, size / 18, a0);
          if (pass && r2() < 0.6) jagged(x, r2, ex, ey, 3, size / 26, a0 + 1.2);
        }
      }
    };
    const map = canvasTex(size, (x, s) => draw(x, s, false));
    const emi = canvasTex(size, (x, s) => draw(x, s, true));
    for (const t of [map, emi]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return { map, emi };
  });
}
export function crackMat(key, opts, emissive, k = 2, extra = {}) {
  const { map, emi } = crackTex(key, opts);
  return new THREE.MeshStandardMaterial({ color: 0xffffff, map, emissive, emissiveMap: emi, emissiveIntensity: k, roughness: 0.7, ...extra });
}
// 鱗片紋理（一行行半圓鱗），edgeGlow = 鱗邊發光圖
export function scaleTex(key, { a = '#173a2a', b = '#0c2218', edge = '#3fbf8a', rows = 8, size = 256 } = {}) {
  return T(`scale${key}`, () => {
    const draw = (x, s, emi) => {
      x.fillStyle = emi ? '#000' : b;
      x.fillRect(0, 0, s, s);
      const w = s / rows;
      for (let j = -1; j <= rows; j++) for (let i = -1; i <= rows; i++) {
        const cx = (i + (j % 2 ? 0.5 : 0)) * w, cy = j * w * 0.62;
        if (!emi) {
          const gr = x.createRadialGradient(cx, cy - w * 0.1, 1, cx, cy, w * 0.62);
          gr.addColorStop(0, a);
          gr.addColorStop(1, b);
          x.fillStyle = gr;
        } else x.fillStyle = '#000';
        x.beginPath();
        x.arc(cx, cy, w * 0.55, 0, PI);
        x.fill();
        x.strokeStyle = emi ? '#fff' : edge;
        x.globalAlpha = emi ? 0.9 : 0.5;
        x.lineWidth = emi ? 1.5 : 1.2;
        x.beginPath();
        x.arc(cx, cy, w * 0.53, 0.15, PI - 0.15);
        x.stroke();
        x.globalAlpha = 1;
      }
    };
    const map = canvasTex(size, (x, s) => draw(x, s, false));
    const emi = canvasTex(size, (x, s) => draw(x, s, true));
    for (const t of [map, emi]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return { map, emi };
  });
}
// 毛紋（直條筆觸）
export function furTex(key, { base = '#d8dde4', dark = '#8a929c', light = '#ffffff', size = 128, n = 700 } = {}) {
  return T(`fur${key}`, () => {
    const t = canvasTex(size, (x, s) => {
      x.fillStyle = base;
      x.fillRect(0, 0, s, s);
      const r = rng(7);
      for (let i = 0; i < n; i++) {
        x.strokeStyle = r() < 0.5 ? dark : light;
        x.globalAlpha = 0.18 + r() * 0.3;
        x.lineWidth = 1 + r() * 1.2;
        const px = r() * s, py = r() * s, l = 4 + r() * 10;
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(px + (r() - 0.5) * 3, py + l);
        x.stroke();
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}
// 金屬板（刮花 + 鉚釘）
export function plateTex(key, { base = '#3a3f47', scratch = '#8a929c', size = 128 } = {}) {
  return T(`plate${key}`, () => {
    const t = canvasTex(size, (x, s) => {
      x.fillStyle = base;
      x.fillRect(0, 0, s, s);
      const r = rng(13);
      for (let i = 0; i < 70; i++) {
        x.strokeStyle = scratch;
        x.globalAlpha = 0.1 + r() * 0.25;
        x.lineWidth = 0.6 + r();
        const px = r() * s, py = r() * s, a = r() * PI;
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(px + Math.cos(a) * 14, py + Math.sin(a) * 14);
        x.stroke();
      }
      x.globalAlpha = 0.7;
      for (let i = 0; i < 8; i++) {
        x.fillStyle = '#111';
        x.beginPath();
        x.arc(8 + (i % 4) * 36, i < 4 ? 8 : s - 8, 3.2, 0, PI * 2);
        x.fill();
        x.fillStyle = scratch;
        x.beginPath();
        x.arc(7 + (i % 4) * 36, (i < 4 ? 8 : s - 8) - 1, 1.6, 0, PI * 2);
        x.fill();
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}
// 污糟雪（灰白 + 泥斑 + 煤灰點）
export function dirtySnowTex() {
  return T('dsnow', () => {
    const t = canvasTex(256, (x, s) => {
      x.fillStyle = '#c9ccd2';
      x.fillRect(0, 0, s, s);
      const r = rng(21);
      for (let i = 0; i < 120; i++) {
        const px = r() * s, py = r() * s, rad = 6 + r() * 30;
        const gr = x.createRadialGradient(px, py, 0, px, py, rad);
        const c = r() < 0.5 ? '120,110,100' : r() < 0.6 ? '240,244,250' : '80,78,84';
        gr.addColorStop(0, `rgba(${c},${0.25 + r() * 0.35})`);
        gr.addColorStop(1, `rgba(${c},0)`);
        x.fillStyle = gr;
        x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 900; i++) {
        x.fillStyle = r() < 0.5 ? 'rgba(40,36,40,0.5)' : 'rgba(255,255,255,0.6)';
        x.fillRect(r() * s, r() * s, 1.5, 1.5);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}
// 極光漸變（橫：綠 → 青 → 紫 → 品紅，上下淡出）
export function auroraFinTex() {
  return T('aurfin', () =>
    canvasTex(256, (x, s) => {
      const gr = x.createLinearGradient(0, 0, s, s * 0.3);
      gr.addColorStop(0, '#20ffb0');
      gr.addColorStop(0.35, '#22d4ff');
      gr.addColorStop(0.65, '#7a5cff');
      gr.addColorStop(1, '#ff4ad8');
      x.fillStyle = gr;
      x.fillRect(0, 0, s, s);
      const r = rng(33);
      for (let i = 0; i < 40; i++) {
        x.globalAlpha = 0.08 + r() * 0.18;
        x.fillStyle = '#ffffff';
        x.fillRect(r() * s, 0, 1 + r() * 3, s);
      }
      // 鰭骨
      x.globalAlpha = 0.3;
      x.strokeStyle = '#ffffff';
      x.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        x.beginPath();
        x.moveTo(0, s * 0.5);
        x.lineTo(s, (i / 8) * s);
        x.stroke();
      }
    })
  );
}
// 星空皮（深藍 + 星點 + 淡淡星雲）；emi 版淨係星
export function starHideTex() {
  return T('starhide', () => {
    const r0 = 41;
    const draw = (x, s, emi) => {
      x.fillStyle = emi ? '#000' : '#0b1236';
      x.fillRect(0, 0, s, s);
      const r = rng(r0);
      if (!emi) for (let i = 0; i < 20; i++) {
        const px = r() * s, py = r() * s, rad = 20 + r() * 50;
        const gr = x.createRadialGradient(px, py, 0, px, py, rad);
        gr.addColorStop(0, r() < 0.5 ? 'rgba(80,60,200,0.35)' : 'rgba(30,160,200,0.3)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gr;
        x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }
      const r2 = rng(r0 + 9);
      for (let i = 0; i < 140; i++) {
        const px = r2() * s, py = r2() * s, big = r2() < 0.1;
        x.fillStyle = r2() < 0.7 ? '#dff4ff' : '#ffe8a8';
        x.globalAlpha = 0.5 + r2() * 0.5;
        x.beginPath();
        x.arc(px, py, big ? 2 : 0.9, 0, PI * 2);
        x.fill();
      }
      x.globalAlpha = 1;
    };
    const map = canvasTex(256, (x, s) => draw(x, s, false));
    const emi = canvasTex(256, (x, s) => draw(x, s, true));
    for (const t of [map, emi]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return { map, emi };
  });
}

// ---------- 面：窄長發光眼（自己一份物料，可以閃／變色）----------
// 每隻眼 = 深眼窩（扁）+ 發光斜眼片（尖角）；回傳 { eyes: [轉軸], mat }
const EYE_PTS = [[-1, -0.05], [-0.35, 0.42], [0.55, 0.38], [1, 0.05], [0.4, -0.3], [-0.45, -0.32]];
export function slitEyes(head, dx, y, z, w, h, color, { slant = 0.3, turn = 0.35, k = 3, socket = 0x0a0808, brow = null, browW = 1.5, mat } = {}) {
  const m = mat || glowOwn(color, k);
  const eyes = [-1, 1].map((s) => {
    const e = ap(head, s * dx, y, z);
    e.rotation.set(0, -s * turn, s * slant);
    const sk = mesh(e, plateGeo('eyeSock', EYE_PTS, 0.02, 0.006), std(socket, { roughness: 0.8 }), 0, 0, 0.006);
    sk.scale.set(w * 0.62, h * 1.9, 1);
    const g = mesh(e, plateGeo('eyeGlow', EYE_PTS, 0.02, 0.004), m, 0, 0, -0.008);
    g.scale.set(w * 0.5, h * 1.1, 1);
    if (brow != null) {
      const b = mesh(e, plateGeo('eyeBrow', [[-1.1, 0.2], [1.1, 0.55], [1.0, 0.95], [-1.0, 0.6]], 0.05, 0.01), brow, 0, h * 0.35, 0.004);
      b.scale.set(w * 0.55 * browW, h * 1.2, 1);
    }
    return e;
  });
  return { eyes, mat: m };
}

// ---------- 特效 ----------
let _dot;
export function dotTex() {
  if (!_dot) {
    _dot = canvasTex(32, (x) => {
      const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 32, 32);
    });
  }
  return _dot;
}
// 爆散：n 粒由中心向外飛（k 0 → 1），dir = 主要方向（例如 [0,0,-1] 噴向前），spread = 散開幾多
export function burst(parent, n, { color = 0xffffff, colors, size = 0.12, reach = 1.5, dir = [0, 1, 0], spread = 1, gravity = 0, seed = 1 } = {}) {
  const pos = new Float32Array(n * 3);
  const vel = [];
  const d = new THREE.Vector3(...dir).normalize();
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3(rnd(i * 3 + seed) - 0.5, rnd(i * 3 + 1 + seed) - 0.5, rnd(i * 3 + 2 + seed) - 0.5).normalize().multiplyScalar(spread).add(d).normalize();
    vel.push(v.multiplyScalar(reach * (0.5 + rnd(i + 50 + seed) * 0.6)));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (colors) {
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      c.set(colors[i % colors.length]);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const pm = new THREE.PointsMaterial({ color: colors ? 0xffffff : color, vertexColors: !!colors, size, map: dotTex(), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, pm);
  pts.frustumCulled = false;
  parent.add(pts);
  const update = (k, power = 1) => {
    pts.visible = k > 0.001 && k < 0.999 && power > 0.01;
    if (!pts.visible) return;
    const e = 1 - Math.pow(1 - k, 2.2);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = vel[i].x * e;
      pos[i * 3 + 1] = vel[i].y * e - gravity * k * k;
      pos[i * 3 + 2] = vel[i].z * e;
    }
    g.attributes.position.needsUpdate = true;
    pm.opacity = power * Math.min(1, (1 - k) * 2.2);
    pm.size = size * (1 - k * 0.5);
  };
  update(0);
  return { update, pts };
}
// 繞住轉嘅光點環（光環／星塵）
export function orbitDots(parent, n, { color = 0xffffff, size = 0.1, r = 1, h = 0.3, y0 = 0, speed = 0.6, seed = 2 } = {}) {
  const pos = new Float32Array(n * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color, size, map: dotTex(), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, pm);
  pts.frustumCulled = false;
  parent.add(pts);
  const update = (t, power = 1, rMul = 1) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + t * speed * (0.7 + rnd(i + seed) * 0.6);
      const rr = r * rMul * (0.8 + rnd(i * 2 + seed) * 0.4);
      pos[i * 3] = Math.cos(a) * rr;
      pos[i * 3 + 1] = y0 + Math.sin(a * 2 + i) * h;
      pos[i * 3 + 2] = Math.sin(a) * rr;
    }
    g.attributes.position.needsUpdate = true;
    pm.opacity = 0.9 * power;
    pts.visible = power > 0.01;
  };
  update(0);
  return { update, pts, mat: pm };
}
// 光柱／光錐（加色，向上）
export function lightCone(parent, r, h, color, op = 0.5) {
  const m = additive(color, op);
  const o = new THREE.Mesh(geo(`fwCone${r}|${h}`, () => new THREE.CylinderGeometry(r * 0.15, r, h, 20, 1, true).translate(0, h / 2, 0)), m);
  o.userData.keep = true;
  parent.add(o);
  return o;
}
