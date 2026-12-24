// ❄️ 冬天升級共用工具（Issue #41，小朋友 2026-12-24：Snowstorm／Winter Claws／Snow Lord／Winter Godlike）
// 雪花形狀、彎爪／角形狀、風帶（弧形光帶）、北極光 shader、冰柱、canvas 紋理
// 全部唔加燈：靠 emissive + bloom；形狀／物料盡量共用

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const rnd = (seed) => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

export function canvasTex(w, h, draw, { repeat = false, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---- 雪花（六支 + 每支兩對細枝）：一個 geometry ----
export function snowflakeGeometry(size = 1, thick = 0.08, depth = 0.06) {
  const parts = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const box = (len, w, x, y, rot) => {
    const g = new THREE.BoxGeometry(len, w, depth);
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), rot);
    p.set(x, y, 0);
    g.applyMatrix4(m.compose(p, q, s));
    parts.push(g);
  };
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    box(size, thick, ca * size * 0.5, sa * size * 0.5, a);
    for (const [d, l] of [[0.42, 0.32], [0.7, 0.2]]) {
      for (const sg of [-1, 1]) {
        const b = a + sg * 0.8;
        const bx = ca * size * d + Math.cos(b) * size * l * 0.5;
        const by = sa * size * d + Math.sin(b) * size * l * 0.5;
        box(size * l, thick * 0.8, bx, by, b);
      }
    }
  }
  const hex = new THREE.CylinderGeometry(size * 0.16, size * 0.16, depth * 1.4, 6);
  hex.rotateX(Math.PI / 2);
  parts.push(hex.toNonIndexed());
  const out = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  parts.forEach((g) => g.dispose());
  return out;
}

// ---- 彎爪／彎角：沿住一條弧，半徑由 r0 收到尖（向 +y 生，向 +x 彎）----
export function hornGeometry(len = 2, r0 = 0.3, curve = 1.2, segs = 12, radial = 6, flat = 1) {
  const pos = [];
  const idx = [];
  const R = len / Math.max(0.001, curve);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const th = t * curve;
    const cx = curve > 0.001 ? R * (1 - Math.cos(th)) : 0;
    const cy = curve > 0.001 ? R * Math.sin(th) : t * len;
    const nx = Math.cos(th); // 弧嘅法線（喺 xy 平面）
    const ny = -Math.sin(th);
    const r = i === segs ? 0.0005 : r0 * Math.pow(1 - t, 0.85);
    for (let j = 0; j < radial; j++) {
      const ph = (j / radial) * TAU;
      const u = Math.cos(ph) * r;
      const v = Math.sin(ph) * r * flat;
      pos.push(cx + nx * u, cy + ny * u, v);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = (i + 1) * radial + j;
      const d = (i + 1) * radial + ((j + 1) % radial);
      idx.push(a, c, b, b, c, d);
    }
  }
  // 底蓋
  const base = pos.length / 3;
  pos.push(0, 0, 0);
  for (let j = 0; j < radial; j++) idx.push(base, j, (j + 1) % radial);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  g.dispose();
  return ng;
}

// ---- 風帶：一條弧形光帶（uv.x 沿住條帶，兩頭淡出；uv.y 闊度）----
export function ribbonGeometry(r, arc, width, segs = 36, rise = 0, wobble = 0) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = t * arc;
    const rr = r + Math.sin(t * Math.PI * 2) * wobble;
    for (const s of [-1, 1]) {
      pos.push(Math.cos(a) * rr, t * rise + (s * width) / 2, Math.sin(a) * rr);
      uv.push(t, s > 0 ? 1 : 0);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
let streakTex = null;
export function streakTexture() {
  return (streakTex ??= canvasTex(256, 32, (g, w, h) => {
    const gx = g.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0, 'rgba(255,255,255,0)');
    gx.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gx.addColorStop(0.75, 'rgba(255,255,255,1)');
    gx.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gx;
    g.fillRect(0, 0, w, h);
    // 上下淡出（中間最光）
    g.globalCompositeOperation = 'destination-in';
    const gy = g.createLinearGradient(0, 0, 0, h);
    gy.addColorStop(0, 'rgba(0,0,0,0)');
    gy.addColorStop(0.5, 'rgba(0,0,0,1)');
    gy.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gy;
    g.fillRect(0, 0, w, h);
  }, { srgb: false }));
}

// ---- 柔和光暈 ----
let glowT = null;
export function glowTexture() {
  return (glowT ??= canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  }, { srgb: false }));
}

// ---- 雪花粒（粒子用）：細細粒六角星 ----
let flakeT = null;
export function flakeTexture() {
  return (flakeT ??= canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 3;
    g.translate(32, 32);
    for (let k = 0; k < 6; k++) {
      g.rotate(TAU / 6);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -26);
      g.moveTo(0, -14);
      g.lineTo(-6, -20);
      g.moveTo(0, -14);
      g.lineTo(6, -20);
      g.stroke();
    }
  }, { srgb: false }));
}

// ---- 符文（Winter Godlike）：自己作嘅冰符文，畫喺一行 ----
export function drawRune(g, cx, cy, s, seed) {
  const r = rnd(seed * 37 + 11);
  g.beginPath();
  g.moveTo(cx, cy - s);
  g.lineTo(cx, cy + s);
  const n = 2 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const y = cy - s + r() * s * 2;
    const dir = r() < 0.5 ? -1 : 1;
    g.moveTo(cx, y);
    g.lineTo(cx + dir * s * (0.4 + r() * 0.5), y + (r() - 0.5) * s * 0.9);
  }
  if (r() < 0.5) {
    g.moveTo(cx - s * 0.5, cy);
    g.lineTo(cx + s * 0.5, cy);
  }
  g.stroke();
  if (r() < 0.6) {
    g.beginPath();
    g.arc(cx, cy - s * 0.55, s * 0.18, 0, TAU);
    g.stroke();
  }
}

// 圓形法陣紋理：兩圈 + 符文 + 中間六角星／雪花（白色，物料顏色染）
export function circleTexture(seed = 1, { runes = 24, flake = true } = {}) {
  return canvasTex(512, 512, (g) => {
    g.translate(256, 256);
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    g.shadowColor = '#fff';
    g.shadowBlur = 8;
    g.lineWidth = 6;
    for (const rr of [246, 200]) {
      g.beginPath();
      g.arc(0, 0, rr, 0, TAU);
      g.stroke();
    }
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(0, 0, 186, 0, TAU);
    g.stroke();
    // 符文一圈
    g.lineWidth = 4;
    for (let k = 0; k < runes; k++) {
      const a = (k / runes) * TAU;
      g.save();
      g.rotate(a);
      drawRune(g, 0, -223, 13, seed * 100 + k);
      g.restore();
    }
    // 六角星
    g.lineWidth = 4;
    for (const off of [0, TAU / 12]) {
      g.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = off + (k / 6) * TAU;
        const p = [Math.cos(a) * 180, Math.sin(a) * 180];
        if (k) g.lineTo(...p);
        else g.moveTo(...p);
      }
      g.stroke();
    }
    if (flake) {
      g.lineWidth = 7;
      for (let k = 0; k < 6; k++) {
        g.save();
        g.rotate((k / 6) * TAU);
        g.beginPath();
        g.moveTo(0, -18);
        g.lineTo(0, -120);
        for (const [d, l] of [[55, 30], [90, 20]]) {
          g.moveTo(0, -d);
          g.lineTo(-l, -d - l);
          g.moveTo(0, -d);
          g.lineTo(l, -d - l);
        }
        g.stroke();
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, 18, 0, TAU);
      g.stroke();
    }
  }, { srgb: false });
}

// 符文柱（四面碑用）：每面一行直排符文；u 繞一圈 = 4 面
let runeColT = null;
export function runeColumnTexture() {
  return (runeColT ??= canvasTex(256, 512, (g, w, h) => {
    g.strokeStyle = '#fff';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.shadowColor = '#fff';
    g.shadowBlur = 6;
    for (let f = 0; f < 4; f++) {
      const cx = (f + 0.5) * (w / 4);
      for (let k = 0; k < 6; k++) drawRune(g, cx, 50 + k * 80, 20, 500 + f * 10 + k);
    }
  }, { srgb: false }));
}

// 符文帶（一行符文，橫向重複）
let runeBandT = null;
export function runeBandTexture() {
  return (runeBandT ??= canvasTex(512, 64, (g) => {
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.shadowColor = '#fff';
    g.shadowBlur = 6;
    for (let k = 0; k < 14; k++) drawRune(g, 18 + k * 36.5, 32, 17, 300 + k);
  }, { repeat: true, srgb: false }));
}

// ---- 🌌 北極光 shader（垂直光帶，會流動、波浪）----
const AURORA_VS = /* glsl */ `
  uniform float uTime;
  uniform float uWave;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    float w = sin(uv.x * 9.0 + uTime * 0.9) * 0.5 + sin(uv.x * 23.0 - uTime * 1.6) * 0.2;
    p += normal * w * uWave * (0.4 + uv.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const AURORA_FS = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uLow;
  uniform vec3 uMid;
  uniform vec3 uHigh;
  varying vec2 vUv;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  float noise(float x) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
  void main() {
    float y = vUv.y;
    // 垂直光束（一條條，慢慢移）
    float rays = noise(vUv.x * 38.0 + uTime * 0.6) * 0.6 + noise(vUv.x * 90.0 - uTime * 1.3) * 0.4;
    rays = pow(rays, 1.6);
    vec3 col = mix(uLow, uMid, smoothstep(0.1, 0.4, y));
    col = mix(col, uHigh, smoothstep(0.42, 0.8, y));
    float a = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.7, 1.0, y)) * 1.15;
    a *= smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
    a *= 0.35 + rays * 1.1;
    a *= 0.85 + 0.15 * sin(uTime * 2.0 + vUv.x * 12.0);
    gl_FragColor = vec4(col * (0.9 + rays * 0.8), a * uOpacity);
  }
`;
export function auroraMaterial({ low = 0x00e676, mid = 0x18ffff, high = 0xd500f9, opacity = 0.75, wave = 0.18, normal = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uWave: { value: wave },
      uLow: { value: new THREE.Color(low) },
      uMid: { value: new THREE.Color(mid) },
      uHigh: { value: new THREE.Color(high) },
    },
    vertexShader: AURORA_VS,
    fragmentShader: AURORA_FS,
    transparent: true,
    depthWrite: false,
    blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending, // normal：淺色（雪地）背景都睇到
    side: THREE.DoubleSide,
  });
}
// 北極光簾：一段弧形（開口圓柱），uv.x 沿住弧、uv.y 由下至上
export function auroraCurtain(r, h, arcStart, arc, mat, segs = 48) {
  const geo = new THREE.CylinderGeometry(r, r, h, segs, 6, true, arcStart, arc);
  const m = new THREE.Mesh(geo, mat);
  m.position.y = h / 2;
  m.renderOrder = 3;
  m.frustumCulled = false;
  m.userData.mmSkip = true;
  return m;
}

// ---- 粒子：雪（每粒有 seed；animate 自己計位置）----
export function snowPoints(n, size, color = 0xffffff, { map = flakeTexture(), opacity = 0.95, additiveBlend = true } = {}) {
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.PointsMaterial({ size, map, color, transparent: true, opacity, depthWrite: false, blending: additiveBlend ? THREE.AdditiveBlending : THREE.NormalBlending });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const r = rnd(n * 7 + Math.round(size * 1000));
  pts.userData.seeds = Array.from({ length: n }, () => [r(), r(), r(), r()]);
  return pts;
}
// 落雪：喺 (cx, cz) 半徑 radius 嘅圓柱入面由 top 跌到 bottom，左右飄
export function animateFall(pts, time, { cx = 0, cz = 0, radius = 3, top = 8, bottom = 0, speed = 0.12, drift = 0.4 } = {}) {
  const pos = pts.geometry.attributes.position.array;
  pts.userData.seeds.forEach(([a, b, c, d], i) => {
    const u = (c + time * speed * (0.6 + d * 0.8)) % 1;
    const ang = a * TAU;
    const rr = Math.sqrt(b) * radius;
    pos[i * 3] = cx + Math.cos(ang) * rr + Math.sin(time * 0.9 + i) * drift;
    pos[i * 3 + 1] = top - u * (top - bottom);
    pos[i * 3 + 2] = cz + Math.sin(ang) * rr + Math.cos(time * 0.7 + i * 1.3) * drift;
  });
  pts.geometry.attributes.position.needsUpdate = true;
}

// ---- 冰晶（六角柱 + 尖頂），stat group 入面 ----
export function iceCrystal(parent, mat, x, y, z, r, h, rx = 0, rz = 0, ry = 0) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, h, 6), mat);
  a.position.y = h / 2;
  const b = new THREE.Mesh(new THREE.ConeGeometry(r, r * 2.4, 6), mat);
  b.position.y = h + r * 1.2;
  for (const m of [a, b]) {
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
  }
  g.position.set(x, y, z);
  g.rotation.set(rx, ry, rz);
  parent.add(g);
  return g;
}
// 冰柱（向下嘅尖）
export function icicle(parent, mat, x, y, z, r, h) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mat);
  m.rotation.x = Math.PI;
  m.position.set(x, y - h / 2, z);
  parent.add(m);
  return m;
}

// ---- 紋理：霜花（白色線，透明底；鋪喺冰面上）----
export function frostFernTexture(seed = 3, size = 256, color = 'rgba(255,255,255,0.85)') {
  return canvasTex(size, size, (g) => {
    const r = rnd(seed);
    g.strokeStyle = color;
    g.lineCap = 'round';
    const branch = (x, y, a, len, depth) => {
      if (depth <= 0 || len < 3) return;
      const nx = x + Math.cos(a) * len;
      const ny = y + Math.sin(a) * len;
      g.lineWidth = Math.max(0.6, depth * 0.55);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      const steps = 3;
      for (let k = 1; k <= steps; k++) {
        const t = k / (steps + 1);
        const bx = x + (nx - x) * t;
        const by = y + (ny - y) * t;
        branch(bx, by, a - 0.9 + (r() - 0.5) * 0.2, len * 0.38, depth - 1);
        branch(bx, by, a + 0.9 + (r() - 0.5) * 0.2, len * 0.38, depth - 1);
      }
    };
    for (let k = 0; k < 9; k++) branch(r() * size, r() * size, r() * TAU, size * (0.18 + r() * 0.2), 3);
  }, { srgb: false });
}
