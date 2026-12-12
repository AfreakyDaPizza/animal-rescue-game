// 🧱 方塊（Roblox）Boss 工具（Issue #38，2026-12-12：Mega Digger + Ice Mammoth 重做用）
// 小朋友要方塊款：全部用直角 BoxGeometry（唔用圓角），細節靠多啲細方塊 + 像素紋理（刮花、警告斜紋）
// - B(parent, w, h, d, mat, x, y, z, rx, ry, rz)：加一嚿方塊（geometry 共用）
// - pivot(parent, x, y, z)：關節
// - bakeDirect(p)：將 p「直屬」嘅唔郁 mesh 按物料焊埋（子 pivot 唔郁）→ 少好多 draw call
// - std / glow：物料；scratchTex() 刮花灰白紋理（顏色照 color 乘）、hazardTex() 黑黃斜紋、textTex(text) 字牌
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const geos = new Map();
export function boxGeo(w, h, d) {
  const k = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
  if (!geos.has(k)) geos.set(k, new THREE.BoxGeometry(w, h, d));
  return geos.get(k);
}
export function B(parent, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}
export function pivot(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
export const glow = (color, k = 2.5, o = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.35, ...o });

// 像素紋理（NearestFilter：方塊遊戲款）
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let _scratch = null;
// 刮花 + 污漬（淺灰底，乘落原本顏色）
export function scratchTex() {
  return (_scratch ??= canvasTex(32, 32, (g, w, h) => {
    const r = rnd(7);
    g.fillStyle = '#f4f4f4';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const v = 228 + Math.floor(r() * 27);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1 + Math.floor(r() * 2), 1);
    }
    for (let i = 0; i < 7; i++) { // 刮痕（斜線，淺色）
      let x = Math.floor(r() * w), y = Math.floor(r() * h);
      const dx = r() < 0.5 ? 1 : -1, n = 3 + Math.floor(r() * 6);
      g.fillStyle = 'rgb(255,255,255)';
      for (let k = 0; k < n; k++) g.fillRect((x += dx) & 31, (y += 1) & 31, 1, 1);
    }
    for (let i = 0; i < 3; i++) { // 污漬
      g.fillStyle = 'rgba(90,80,70,0.18)';
      g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 2 + Math.floor(r() * 3), 1 + Math.floor(r() * 2));
    }
  }));
}
let _hazard = null;
// 黑黃警告斜紋
export function hazardTex() {
  return (_hazard ??= (() => {
    const t = canvasTex(32, 8, (g, w, h) => {
      g.fillStyle = '#ffc400';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1b1b1b';
      for (let x = -h; x < w + h; x += 8) for (let y = 0; y < h; y++) g.fillRect(x + y, y, 4, 1);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    return t;
  })());
}
// 字牌（例如 Boss 編號）
export function textTex(text, bg = '#1d1d1d', fg = '#ffc400') {
  return canvasTex(64, 16, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = 'bold 13px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 1);
  });
}

// 焊埋 p 直屬嘅 mesh（唔包子 pivot；skip 入面嘅唔焊）
export function bakeDirect(p, skip = new Set()) {
  const buckets = new Map();
  const victims = [];
  for (const c of p.children) {
    if (!c.isMesh || skip.has(c)) continue;
    c.updateMatrix();
    const key = c.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { material: c.material, geos: [] });
    const geo = c.geometry.clone();
    geo.applyMatrix4(c.matrix);
    buckets.get(key).geos.push(geo);
    victims.push(c);
  }
  for (const v of victims) v.removeFromParent();
  for (const { material, geos: list } of buckets.values()) {
    const m = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list), material);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
  }
  return p;
}

let _fur = null;
// 毛毛（直間 + 深淺，乘落原本顏色）
export function furTex() {
  return (_fur ??= canvasTex(16, 16, (g, w, h) => {
    const r = rnd(11);
    g.fillStyle = '#e2e2e2';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const len = 3 + Math.floor(r() * 7);
      const y0 = Math.floor(r() * h);
      const v = r() < 0.5 ? 255 : 185 + Math.floor(r() * 30);
      g.fillStyle = `rgb(${v},${v},${v})`;
      for (let k = 0; k < len; k++) g.fillRect(x, (y0 + k) % h, 1, 1);
    }
  }));
}
