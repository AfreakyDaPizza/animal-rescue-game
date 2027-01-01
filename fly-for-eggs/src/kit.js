// 🧰 細工具：方塊、物料、字牌（canvas sprite）、焊埋唔郁嘅零件（少 draw call，手機順啲）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const matCache = new Map();
// 同一隻顏色／設定共用一隻物料（焊嘅時候同物料先可以焊埋）
export function mat(color, { rough = 0.8, metal = 0, emissive = 0, ei = 1, flat = false, opacity = 1 } = {}) {
  const key = `${color}|${rough}|${metal}|${emissive}|${ei}|${flat}|${opacity}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: ei, flatShading: flat });
    if (opacity < 1) Object.assign(m, { transparent: true, opacity, depthWrite: false });
    matCache.set(key, m);
  }
  return m;
}

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
// 方塊：w×h×d，中心喺 (x, y, z)
export function box(parent, w, h, d, material, x = 0, y = 0, z = 0, { ry = 0, rx = 0, rz = 0, shadow = true } = {}) {
  const m = new THREE.Mesh(boxGeo, material);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function cyl(parent, rTop, rBot, h, material, x = 0, y = 0, z = 0, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// 焊埋：root 入面全部 Mesh（唔係 userData.keep）按物料焊做一舊，郁唔到但係快好多
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  const drop = [];
  root.traverse((o) => {
    if (!o.isMesh || o.userData.keep || o.isInstancedMesh || o.isSkinnedMesh) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (p.userData.keep) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const keepCol = !!o.material.vertexColors && g.attributes.color; // 雲用頂點顏色
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name) && !(keepCol && name === 'color')) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const key = o.material.uuid + (o.castShadow ? 's' : '');
    if (!groups.has(key)) groups.set(key, { mat: o.material, shadow: o.castShadow, geos: [] });
    groups.get(key).geos.push(g);
    drop.push(o);
  });
  for (const o of drop) o.removeFromParent();
  for (const { mat: m, shadow, geos } of groups.values()) {
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, m);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}

// 🪧 字牌（canvas → sprite／plane）。lines = [{ text, color, size }]
export function drawLabel(ctx, w, h, lines, { bg = 'rgba(14,24,48,0.82)', border = 'rgba(255,255,255,0.35)', radius = 26 } = {}) {
  ctx.clearRect(0, 0, w, h);
  if (bg) {
    ctx.fillStyle = bg;
    roundRect(ctx, 4, 4, w - 8, h - 8, radius);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = border;
    ctx.stroke();
  }
  const total = lines.reduce((a, l) => a + (l.size || 48) * 1.18, 0);
  let y = h / 2 - total / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const l of lines) {
    const size = l.size || 48;
    ctx.font = `700 ${size}px Fredoka, 'Trebuchet MS', system-ui, sans-serif`;
    ctx.lineWidth = size / 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(l.text, w / 2, y + size * 0.08, w - 30);
    ctx.fillStyle = l.color || '#fff';
    ctx.fillText(l.text, w / 2, y + size * 0.08, w - 30);
    y += size * 1.18;
  }
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 會更新嘅字牌 sprite（寵物 $/s、孵蛋倒數）：label.set(lines)
export function makeLabel(lines, { width = 512, height = 192, scale = 2.4, bg, border, fixed = false } = {}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, sizeAttenuation: !fixed }));
  sp.scale.set(scale, (scale * height) / width, 1);
  sp.renderOrder = 5;
  let lastKey = '';
  sp.userData.set = (ls) => {
    const key = JSON.stringify(ls);
    if (key === lastKey) return;
    lastKey = key;
    drawLabel(ctx, width, height, ls, { bg, border });
    tex.needsUpdate = true;
  };
  sp.userData.set(lines);
  return sp;
}

// 大招牌（平面，兩邊都睇到）：stalls 頂、Boss 牌、閘
export function makeSign(lines, { w = 4, h = 1.5, bg = '#3e2723', border = '#ffcc80', px = 512 } = {}) {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = Math.round((px * h) / w);
  const ctx = c.getContext('2d');
  drawLabel(ctx, c.width, c.height, lines, { bg, border, radius: 30 });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
  m.userData.keep = true; // 唔好焊（每個招牌自己一張圖）
  return m;
}

// 數字縮寫（1.2K、3.4M … Dc）
const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd'];
export function short(n) {
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '0';
  let v = Math.abs(n);
  if (v < 1000) return (n < 0 ? '-' : '') + (v < 10 && v % 1 ? v.toFixed(1) : Math.floor(v).toString());
  let i = 0;
  while (v >= 1000 && i < SUFFIXES.length - 1) {
    v /= 1000;
    i++;
  }
  const digits = v >= 100 ? 0 : v >= 10 ? 1 : 2;
  const text = (Math.floor(v * 10 ** digits) / 10 ** digits).toFixed(digits).replace(/\.0+$|(\.\d*?)0+$/, '$1');
  return (n < 0 ? '-' : '') + text + SUFFIXES[i];
}
export const money = (n) => `$${short(n)}`;

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
// 角度（度，0 = 北 = -z，順時針）→ x、z
export const polar = (deg, r) => ({ x: Math.sin((deg * Math.PI) / 180) * r, z: -Math.cos((deg * Math.PI) / 180) * r });
