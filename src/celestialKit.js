// ⚔️🌠 Issue #38：Godfall + Starfall 共用嘅小工具（物料、canvas 紋理、分區焊埋）
// 唔郁嘅嘢全部用 chunks.add() 放入「分區」（每 60 米一格），最後 chunks.bake() 每格焊做幾件
// → draw call 少，離遠嘅分區 areaCull 會成格唔畫（main.js）
import * as THREE from 'three';
import { bakeStatic } from './world.js';

const cache = new Map();
// 普通物料（同色同設定共用一份，焊嘅時候會併埋）
export function mat(color, extra = {}) {
  if (extra.map || extra.emissiveMap) return new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra }); // 有紋理：唔 cache（JSON 會好慢）
  const key = `${color}|${JSON.stringify(extra)}`;
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra }));
  return cache.get(key);
}
// 自己發光（Bloom 會發光）
export const glow = (color, k = 1.4, extra = {}) => mat(color, { emissive: color, emissiveIntensity: k, roughness: 0.4, ...extra });
// 唔受光（光柱、光暈）：加法混合
export function additive(color, opacity = 0.5, extra = {}) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, ...extra });
}

// ---- 分區焊埋 ----
export function makeChunks(scene, size = 60) {
  const roots = new Map();
  return {
    // obj 嘅 position 係世界座標（冇 parent）
    add(obj) {
      const key = `${Math.floor(obj.position.x / size)}|${Math.floor(obj.position.z / size)}`;
      if (!roots.has(key)) roots.set(key, new THREE.Group());
      roots.get(key).add(obj);
      return obj;
    },
    bake() {
      for (const root of roots.values()) {
        const host = new THREE.Group();
        scene.add(host);
        bakeStatic(root, host);
      }
      roots.clear();
    },
  };
}
// 快捷：一件 mesh 擺好位
export function put(chunks, geo, m, x, y, z, rx = 0, ry = 0, rz = 0, shadow = true) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return chunks.add(mesh);
}
// 一組（Group，世界座標）入面嘅嘢：焊之前會計埋 group 嘅位置
export function putGroup(chunks, group) {
  return chunks.add(group);
}

// ---- 固定隨機 ----
export function rng(seed) {
  let h = seed >>> 0 || 1;
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
}

// ---- canvas 紋理 ----
function canvasTex(size, draw, repeat = [1, 1], srgb = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// 雲石：白底 + 灰色同金色紋（柔柔哋）
export function marbleTexture(repeat = [1, 1], tint = '#f6f1e6') {
  return canvasTex(256, (g, S) => {
    g.fillStyle = tint;
    g.fillRect(0, 0, S, S);
    const r = rng(77);
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = `rgba(${200 + r() * 40},${190 + r() * 40},${170 + r() * 40},${0.08 + r() * 0.1})`;
      g.fillRect(r() * S, r() * S, 2 + r() * 6, 2 + r() * 6);
    }
    for (let v = 0; v < 9; v++) {
      let x = r() * S;
      let y = r() * S;
      const gold = v % 3 === 0;
      g.strokeStyle = gold ? 'rgba(214,166,58,0.55)' : 'rgba(150,140,130,0.35)';
      g.lineWidth = gold ? 1.4 : 1 + r() * 1.5;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 30; k++) {
        x += (r() - 0.3) * 14;
        y += (r() - 0.5) * 14;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, repeat);
}
// 雲石地磚：大格 + 金色坑紋
export function tileTexture(repeat = [1, 1]) {
  return canvasTex(256, (g, S) => {
    g.drawImage(marbleTexture().image, 0, 0);
    g.strokeStyle = '#d4a53a';
    g.lineWidth = 5;
    g.strokeRect(2.5, 2.5, S - 5, S - 5);
    g.strokeStyle = 'rgba(255,240,190,0.8)';
    g.lineWidth = 1.5;
    g.strokeRect(9, 9, S - 18, S - 18);
    // 中間一粒金色星
    g.fillStyle = 'rgba(214,166,58,0.8)';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = i % 2 ? 6 : 16;
      g.lineTo(S / 2 + Math.cos(a) * rr, S / 2 + Math.sin(a) * rr);
    }
    g.fill();
  }, repeat);
}
// ⚔️ 金色草原：淺金綠草 + 一點點金粒 + 小白花
export function meadowTexture(repeat = [1, 1]) {
  return canvasTex(256, (g, S) => {
    const grd = g.createLinearGradient(0, 0, S, S);
    grd.addColorStop(0, '#c9cf7a');
    grd.addColorStop(1, '#bcc56c');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    const r = rng(31);
    for (let i = 0; i < 2600; i++) {
      const c = r();
      g.fillStyle = c < 0.5 ? `rgba(150,170,70,${0.25 + r() * 0.3})` : c < 0.85 ? `rgba(225,215,120,${0.3 + r() * 0.3})` : 'rgba(255,236,160,0.7)';
      g.fillRect(r() * S, r() * S, 1 + r() * 2.5, 2 + r() * 4);
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = r() < 0.5 ? '#fffbe8' : '#ffe27a';
      g.beginPath();
      g.arc(r() * S, r() * S, 1.4 + r() * 1.2, 0, Math.PI * 2);
      g.fill();
    }
  }, repeat);
}
// 🌠 星光青苔：深藍綠底 + 一撻撻青苔
export function mossTexture(repeat = [1, 1]) {
  return canvasTex(256, (g, S) => {
    g.fillStyle = '#16244a';
    g.fillRect(0, 0, S, S);
    const r = rng(53);
    for (let i = 0; i < 160; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 6 + r() * 22;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.5 ? '40,90,120' : r() < 0.5 ? '50,60,130' : '30,110,110';
      grd.addColorStop(0, `rgba(${c},0.55)`);
      grd.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = `rgba(${60 + r() * 50},${90 + r() * 80},${140 + r() * 80},${0.15 + r() * 0.25})`;
      g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
    }
  }, repeat);
}
// 🌠 青苔上面嘅星光粒（做 emissiveMap：黑底 + 光點）
export function mossGlowTexture(repeat = [1, 1]) {
  return canvasTex(256, (g, S) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    const r = rng(91);
    for (let i = 0; i < 70; i++) {
      const x = r() * S;
      const y = r() * S;
      const c = r() < 0.6 ? '120,230,255' : r() < 0.6 ? '200,160,255' : '255,240,180';
      const rad = 0.6 + r() * 1.3;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad * 2.5);
      grd.addColorStop(0, `rgba(${c},1)`);
      grd.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grd;
      g.fillRect(x - rad * 3, y - rad * 3, rad * 6, rad * 6);
    }
  }, repeat);
}
// 符文（發光金字 / 星座字）：透明底
export function runeTexture(color = '#ffd76a', seed = 5) {
  return canvasTex(256, (g, S) => {
    const r = rng(seed);
    g.clearRect(0, 0, S, S);
    g.strokeStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 10;
    g.lineCap = 'round';
    const C = S / 2;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(C, C, S * 0.46, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.arc(C, C, S * 0.38, 0, Math.PI * 2);
    g.stroke();
    // 一圈細符文
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = C + Math.cos(a) * S * 0.42;
      const y = C + Math.sin(a) * S * 0.42;
      g.save();
      g.translate(x, y);
      g.rotate(a + Math.PI / 2);
      g.lineWidth = 2.5;
      g.beginPath();
      const k = Math.floor(r() * 4);
      if (k === 0) { g.moveTo(-5, -6); g.lineTo(0, 6); g.lineTo(5, -6); }
      else if (k === 1) { g.moveTo(0, -7); g.lineTo(0, 7); g.moveTo(-5, -2); g.lineTo(5, 2); }
      else if (k === 2) { g.arc(0, 0, 5, 0.3, Math.PI * 1.6); }
      else { g.moveTo(-5, 6); g.lineTo(-5, -6); g.lineTo(5, 0); g.lineTo(-5, 6); }
      g.stroke();
      g.restore();
    }
    // 中間大星／太陽
    g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? S * 0.12 : S * 0.3;
      g.lineTo(C + Math.cos(a) * rr, C + Math.sin(a) * rr);
    }
    g.stroke();
    g.beginPath();
    g.arc(C, C, S * 0.07, 0, Math.PI * 2);
    g.stroke();
  }, [1, 1]);
}
// 光柱用：由下而上慢慢淡出（白色，用 color 染色）
export function beamTexture() {
  return canvasTex(64, (g, S) => {
    const grd = g.createLinearGradient(0, S, 0, 0);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    // 兩邊淡（圓柱側面望落去似一條光）
    const side = g.createLinearGradient(0, 0, S, 0);
    side.addColorStop(0, 'rgba(0,0,0,0.6)');
    side.addColorStop(0.5, 'rgba(0,0,0,0)');
    side.addColorStop(1, 'rgba(0,0,0,0.6)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = side;
    g.fillRect(0, 0, S, S);
  }, [1, 1], false);
}
// 圓形光點（粒子用）
let dotTex = null;
export function dotTexture() {
  if (dotTex) return dotTex;
  dotTex = canvasTex(64, (g, S) => {
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.8)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }, [1, 1], false);
  return dotTex;
}

// 一團飄浮光粒（世界座標範圍入面慢慢升／轉）：回傳 { points, update(t) }
export function motes(n, rect, { color = 0xffe9a8, size = 0.5, y0 = 0.5, h = 14, speed = 0.08, seed = 3 } = {}) {
  const r = rng(seed);
  const base = Array.from({ length: n }, () => [rect.minX + r() * (rect.maxX - rect.minX), r(), rect.minZ + r() * (rect.maxZ - rect.minZ), r() * 6.28]);
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color, size, map: dotTexture(), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
  const points = new THREE.Points(geo, m);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((rect.minX + rect.maxX) / 2, y0 + h / 2, (rect.minZ + rect.maxZ) / 2), Math.hypot(rect.maxX - rect.minX, rect.maxZ - rect.minZ) / 2 + h);
  const update = (t) => {
    for (let i = 0; i < n; i++) {
      const b = base[i];
      const k = (b[1] + t * speed * (0.6 + (i % 5) * 0.12)) % 1;
      pos[i * 3] = b[0] + Math.sin(t * 0.5 + b[3]) * 1.5;
      pos[i * 3 + 1] = y0 + k * h;
      pos[i * 3 + 2] = b[2] + Math.cos(t * 0.4 + b[3]) * 1.5;
    }
    geo.attributes.position.needsUpdate = true;
  };
  update(0);
  return { points, update };
}

// 斷咗嘅光環（一段段弧，中間有缺口）
export function brokenHalo(radius, tube, m, gaps = 2, seed = 1) {
  const g = new THREE.Group();
  const r = rng(seed);
  const n = gaps + 1;
  let a = r() * 6.28;
  for (let i = 0; i < n; i++) {
    const len = (Math.PI * 2) / n - 0.25 - r() * 0.35;
    const arc = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, Math.max(12, Math.round((56 * len) / 6.28)), len), m);
    arc.rotation.z = a;
    g.add(arc);
    a += len + 0.25 + r() * 0.35;
  }
  return g;
}
