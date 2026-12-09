// 😈 Krampus' Dimension 美術工具（Issue #38）：canvas 紋理、共用物料、合併幾何（Builder）、字牌、天空
// 全部即場畫（冇外部圖）。物料成個 Dimension 共用一套，世界起一次之後一直重用（入出幾多次都唔會再起 → 唔會漏）。
//
// Builder：收集晒啲方塊／形狀 → 每種物料合併做一個 Mesh（頂點顏色染色），所以成個 Lab 大約十幾個 draw call
//   B.box(key, x0, x1, y0, y1, z0, z1, color, { col })   ← AABB（世界座標）；col: true = 順手加撞牆箱
//   B.geo(key, geometry, x, y, z, color, { rx, ry, rz, sx, sy, sz })  ← 其他形狀（淨係樣）
//   B.solid({ x0, x1, y0, y1, z0, z1 })                   ← 淨係撞牆（冇樣）
//   B.build(parent) → 加晒 Mesh 入 parent；B.boxes = 撞牆箱（src/bunker/collide.js 格式）

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- 隨機（固定 seed） ----------
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

// ---------- 紋理 ----------
function tex(w, h, draw, { nearest = false, repeat = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (nearest) t.magFilter = THREE.NearestFilter;
  return t;
}
function speckle(ctx, w, h, n, colors, size, r) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)];
    ctx.fillRect(r() * w, r() * h, size, size);
  }
}

// 金屬牆板（一格 = 2 米）：鉚釘、接縫、霜
function metalTexture() {
  const r = rng(5);
  return tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c9ced6';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 900, ['#bfc5ce', '#d3d8df', '#b8bec8'], 2, r);
    ctx.fillStyle = '#8f97a3';
    ctx.fillRect(0, 0, w, 3);
    ctx.fillRect(0, 0, 3, h);
    ctx.fillStyle = '#e8edf3';
    ctx.fillRect(3, 3, w - 3, 2);
    ctx.fillStyle = '#7d8590';
    for (const [x, y] of [[10, 10], [w - 12, 10], [10, h - 12], [w - 12, h - 12]]) ctx.fillRect(x, y, 4, 4);
    // 霜（下面多啲）
    for (let i = 0; i < 400; i++) {
      const y = h - (r() ** 2) * h * 0.6;
      ctx.fillStyle = `rgba(240,248,255,${0.15 + r() * 0.4})`;
      ctx.fillRect(r() * w, y, 2 + r() * 3, 2 + r() * 3);
    }
  }, { nearest: true });
}

// 實驗室地板（一格 = 2 米）：防滑鋼板 + 結冰
function floorTexture() {
  const r = rng(9);
  return tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#aab2bd';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9aa2ad';
    for (let y = 4; y < h; y += 10) for (let x = (y / 10) % 2 ? 4 : 9; x < w; x += 10) ctx.fillRect(x, y, 5, 2);
    ctx.fillStyle = '#7f8792';
    ctx.fillRect(0, 0, w, 2);
    ctx.fillRect(0, 0, 2, h);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(225,242,255,${0.2 + r() * 0.35})`;
      const x = r() * w, y = r() * h, s = 6 + r() * 18;
      ctx.fillRect(x, y, s, s * 0.6);
    }
  }, { nearest: true });
}

// 黃黑警告斜紋
function hazardTexture() {
  return tex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#ffc928';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d1d22';
    for (let k = -2; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 32, 0);
      ctx.lineTo(k * 32 + 16, 0);
      ctx.lineTo(k * 32 + 16 + 64, 64);
      ctx.lineTo(k * 32 + 64, 64);
      ctx.fill();
    }
  }, { nearest: true });
}

// 雪地
function snowTexture() {
  const r = rng(13);
  return tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#eef3fb';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 1500, ['#e3eaf6', '#f8fbff', '#dde5f2', '#ffffff'], 2, r);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(200,212,235,0.35)';
      ctx.fillRect(r() * w, r() * h, 6 + r() * 10, 2);
    }
  });
}

// 木板（橫紋）
function woodTexture() {
  const r = rng(17);
  return tex(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y += 16) {
      const k = 0.85 + r() * 0.3;
      ctx.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(104 * k)},${Math.round(66 * k)})`;
      ctx.fillRect(0, y, w, 16);
      ctx.fillStyle = 'rgba(60,35,20,0.5)';
      ctx.fillRect(0, y + 15, w, 1);
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = 'rgba(90,60,35,0.35)';
        ctx.fillRect(r() * w, y + 2 + r() * 12, 10 + r() * 30, 1);
      }
      ctx.fillStyle = 'rgba(40,25,15,0.6)';
      ctx.fillRect(((y * 7) % w), y, 1, 15);
    }
  }, { nearest: true });
}

// 屋牆：灰泥 + 木框
function plasterTexture() {
  const r = rng(21);
  return tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#efe6d8';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 900, ['#e6dccc', '#f5ede1', '#dcd1bf'], 2, r);
    ctx.fillStyle = '#6b4a33';
    ctx.fillRect(0, 0, w, 8);
    ctx.fillRect(0, 0, 8, h);
    ctx.fillRect(w / 2 - 4, 0, 8, h);
  }, { nearest: true });
}

// 石仔路
function cobbleTexture() {
  const r = rng(25);
  return tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#6d6a78';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      for (let x = (y / 16) % 2 ? -8 : 0; x < w; x += 16) {
        const k = 0.8 + r() * 0.4;
        ctx.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(146 * k)},${Math.round(160 * k)})`;
        ctx.fillRect(x + 1, y + 1, 14, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(x + 1, y + 1, 14, 3); // 雪
      }
    }
  }, { nearest: true });
}

// 屋頂瓦（積雪）
function roofTexture() {
  const r = rng(29);
  return tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f4f8ff';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      for (let x = (y / 16) % 2 ? -8 : 0; x < w; x += 16) {
        if (r() < 0.45) {
          ctx.fillStyle = '#b9bccb';
          ctx.fillRect(x + 1, y + 8, 14, 7);
        }
      }
    }
    speckle(ctx, w, h, 300, ['#e6edf9', '#ffffff'], 3, r);
  }, { nearest: true });
}

// 傳送帶（箭咀向 +v；scroll offset.y 就郁）
export function conveyorTexture() {
  return tex(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2a2f38';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#363c47';
    for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 2);
    ctx.fillStyle = '#ffb020';
    for (const y0 of [16, 80]) {
      ctx.beginPath();
      ctx.moveTo(w / 2, y0 + 26);
      ctx.lineTo(w - 10, y0);
      ctx.lineTo(w - 10, y0 + 10);
      ctx.lineTo(w / 2, y0 + 36);
      ctx.lineTo(10, y0 + 10);
      ctx.lineTo(10, y0);
      ctx.fill();
    }
  }, { nearest: true });
}

// 圓點（粒子）
let _dot;
export function dotTexture() {
  if (_dot) return _dot;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  _dot = new THREE.CanvasTexture(c);
  return _dot;
}

// 地上警告圈（冰柱影）
export function ringTexture() {
  return tex(128, 128, (ctx, w) => {
    const C = w / 2;
    const g = ctx.createRadialGradient(C, C, 0, C, C, C);
    g.addColorStop(0, 'rgba(255,60,80,0.55)');
    g.addColorStop(0.7, 'rgba(255,40,60,0.25)');
    g.addColorStop(0.86, 'rgba(255,80,90,0.95)');
    g.addColorStop(1, 'rgba(255,80,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  }, { repeat: false });
}

// ---------- 物料（成個 Dimension 共用）----------
let MATS = null;
export function mats() {
  if (MATS) return MATS;
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  MATS = {
    metal: std({ map: metalTexture(), roughness: 0.5, metalness: 0.45 }),
    floor: std({ map: floorTexture(), roughness: 0.42, metalness: 0.35 }),
    paint: std({ roughness: 0.75, metalness: 0.05 }),
    dark: std({ roughness: 0.6, metalness: 0.5 }),
    hazard: std({ map: hazardTexture(), roughness: 0.6 }),
    ice: std({ roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.82, emissive: 0x16304a }),
    glass: std({ roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
    snow: std({ map: snowTexture(), roughness: 1 }),
    wood: std({ map: woodTexture(), roughness: 0.85 }),
    plaster: std({ map: plasterTexture(), roughness: 0.9 }),
    cobble: std({ map: cobbleTexture(), roughness: 0.9 }),
    roof: std({ map: roofTexture(), roughness: 0.95 }),
    // 發光：顏色 > 1 先會 bloom（main.js 門檻 1.05）→ toneMapped: false
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    flicker: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), // 閃燈（dimension.js 每格改 color）
  };
  return MATS;
}
// 用世界座標做 UV（每 tile 米一格）→ 唔同大細嘅箱紋理一樣密
const TEXTURED = new Set(['metal', 'floor', 'hazard', 'snow', 'wood', 'plaster', 'cobble', 'roof']);
const TILE = { metal: 2, floor: 2, hazard: 1, snow: 4, wood: 2, plaster: 3, cobble: 2, roof: 2 };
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

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _c = new THREE.Color();
export function createBuilder() {
  const buckets = new Map();
  const boxes = [];
  const add = (key, g, color) => {
    if (g.index) g = g.toNonIndexed();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (TEXTURED.has(key)) worldUV(g, TILE[key]);
    else if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    if (Array.isArray(color)) for (let i = 0; i < n; i++) arr.set(color, i * 3);
    else {
      _c.setHex(color ?? 0xffffff);
      for (let i = 0; i < n; i++) _c.toArray(arr, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(g);
  };
  const B = {
    boxes,
    box(key, x0, x1, y0, y1, z0, z1, color, { col = false, ...flags } = {}) {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      add(key, g, color);
      if (col) boxes.push({ x0, x1, y0, y1, z0, z1, ...flags });
    },
    geo(key, geo, x, y, z, color, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
      const g = geo.clone();
      _m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
      g.applyMatrix4(_m);
      add(key, g, color);
    },
    solid(b) {
      boxes.push({ ...b });
    },
    build(parent) {
      const M = mats();
      const out = [];
      for (const [key, list] of buckets) {
        const mesh = new THREE.Mesh(mergeGeometries(list), M[key]);
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        parent.add(mesh);
        out.push(mesh);
      }
      buckets.clear();
      return out;
    },
  };
  return B;
}

// ---------- 撞牆箱格仔（快啲搵附近）----------
export function boxGrid(boxes, cell = 12) {
  const map = new Map();
  const key = (i, j) => `${i},${j}`;
  for (const b of boxes) {
    for (let i = Math.floor(b.x0 / cell); i <= Math.floor(b.x1 / cell); i++) {
      for (let j = Math.floor(b.z0 / cell); j <= Math.floor(b.z1 / cell); j++) {
        const k = key(i, j);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(b);
      }
    }
  }
  const seen = new Set();
  return (x, z, r) => {
    const out = [];
    seen.clear();
    for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++) {
      for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++) {
        const list = map.get(key(i, j));
        if (!list) continue;
        for (const b of list) if (!seen.has(b)) { seen.add(b); out.push(b); }
      }
    }
    return out;
  };
}

// ---------- 字牌 ----------
export function textSign(w, h, draw, { glow = 1.3 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * h) / w);
  draw(canvas.getContext('2d'), canvas.width, canvas.height);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true }));
  m.material.color.setScalar(glow);
  return m;
}
// 一塊普通牌：底色 + 邊 + 一兩行字
export function plainSign(w, h, lines, { bg = '#14202e', border = '#7fdcff', color = '#ffffff', glow = 1.25, font = 'Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif' } = {}) {
  return textSign(w, h, (ctx, W, H) => {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(4, 4, W - 8, H - 8, H * 0.12);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(4, H * 0.05);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((ln, i) => {
      const big = i === 0;
      const size = big ? H * (n > 1 ? 0.34 : 0.5) : H * 0.2;
      ctx.font = `${big ? 800 : 600} ${size}px ${font}`;
      ctx.fillStyle = big ? color : '#d9ecff';
      const y = n === 1 ? H / 2 : big ? H * 0.38 : H * (0.62 + (i - 1) * 0.2);
      ctx.fillText(ln, W / 2, y, W * 0.9);
    });
  }, { glow });
}

// ---------- 漩渦物料（Dimension 嘅傳送門）----------
export function vortexMaterial({ a = [0.42, 0.04, 0.62], b = [1.5, 0.08, 0.12], aspect = 0.6 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFlare: { value: 0 }, uAspect: { value: aspect }, uA: { value: new THREE.Vector3(...a) }, uB: { value: new THREE.Vector3(...b) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uFlare; uniform float uAspect; uniform vec3 uA; uniform vec3 uB;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = vUv - 0.5; p.x *= uAspect;
        float r = length(p); float a = atan(p.y, p.x);
        float sw = a + r * 9.0 - uTime * 1.6;
        float n = noise(vec2(sw * 1.6, r * 6.0 - uTime)) * 0.6 + noise(vec2(a * 3.0 + uTime * 0.4, r * 14.0 - uTime * 1.5)) * 0.4;
        float arms = 0.5 + 0.5 * sin(sw * 3.0 + n * 3.0);
        float fall = smoothstep(0.6, 0.0, r);
        vec3 col = mix(vec3(0.03, 0.0, 0.06), uA, arms * (0.35 + 0.65 * fall) * (0.6 + 0.6 * n));
        col += uB * pow(arms * n, 2.0) * (0.35 + fall) * (1.0 + uFlare);
        col += vec3(1.8, 0.6, 1.4) * smoothstep(0.15, 0.0, r) * (0.8 + 0.2 * sin(uTime * 3.0)) * (1.0 + uFlare);
        float edge = min(min(vUv.x, 1.0 - vUv.x) * uAspect, min(vUv.y, 1.0 - vUv.y));
        col *= 0.35 + 0.65 * smoothstep(0.0, 0.1, edge);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
}

// ---------- 😈 Krampus 天空：紅紫漸變 + 北極光 + 星 + 紅月 ----------
export function krampusSky(radius = 900) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 horizon = vec3(0.62, 0.16, 0.30);
        vec3 mid = vec3(0.30, 0.07, 0.28);
        vec3 top = vec3(0.07, 0.02, 0.13);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.25, h));
        col = mix(col, top, smoothstep(0.25, 0.8, h));
        // 北極光：幾條波浪光帶（綠 + 紫）
        float az = atan(d.z, d.x);
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          float band = 0.32 + fi * 0.12 + 0.06 * sin(az * 3.0 + uTime * 0.12 + fi * 2.0) + 0.03 * sin(az * 7.0 - uTime * 0.2);
          float k = exp(-pow((h - band) * 13.0, 2.0)) * (0.55 + 0.45 * noise(vec2(az * 6.0 + uTime * 0.3, fi * 4.0)));
          float curtain = 0.6 + 0.4 * sin(az * 40.0 + noise(vec2(az * 10.0, uTime * 0.2)) * 6.0);
          col += (fi < 0.5 ? vec3(0.15, 0.95, 0.55) : vec3(0.75, 0.25, 0.95)) * k * curtain * 0.75;
        }
        // 星
        vec2 sp = vec2(az * 90.0, h * 160.0);
        vec2 cell = floor(sp);
        vec2 off = vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.6 + 0.2;
        float dotk = smoothstep(0.16, 0.0, length(fract(sp) - off));
        float st = step(0.97, hash(cell)) * dotk * smoothstep(0.1, 0.5, h) * (0.55 + 0.45 * sin(uTime * 2.0 + hash(cell) * 20.0));
        col += vec3(st);
        // 紅月（-z 方向偏右）
        vec3 md = normalize(vec3(0.35, 0.42, -0.84));
        float mdot = dot(d, md);
        col += vec3(1.6, 0.35, 0.3) * smoothstep(0.9975, 0.9985, mdot);
        col += vec3(0.6, 0.08, 0.1) * pow(max(0.0, mdot), 60.0) * 0.8;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}
