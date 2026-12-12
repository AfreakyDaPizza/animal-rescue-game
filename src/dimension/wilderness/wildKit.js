// 🧰 The Wilderness 模型工具（wildModels.js + wildBosses.js 共用）：形狀、物料 cache、砌方塊、merge、動畫曲線
// 2026-12-10 Issue #38 小朋友：「the boss a looks ugly make them moving animation and stuff」→ Boss 重做，工具抽出嚟呢度

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PI = Math.PI;
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const CONE4 = new THREE.ConeGeometry(1, 1, 4).rotateY(PI / 4);
export const OCTA = new THREE.OctahedronGeometry(1, 0);
export const ICO = new THREE.IcosahedronGeometry(1, 1);
export const ICO0 = new THREE.IcosahedronGeometry(1, 0);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
export const CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6);
export const DODE = new THREE.DodecahedronGeometry(1, 0);

// ---------- 物料（cache）----------
const MC = new Map();
export function sm(color, o = {}) {
  const k = `s${color}|${JSON.stringify(o)}`;
  if (!MC.has(k)) MC.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }));
  return MC.get(k);
}
// 發光（> 1 = Bloom）
export function gm(color, k = 2) {
  const key = `g${color}|${k}`;
  if (!MC.has(key)) MC.set(key, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false }));
  return MC.get(key);
}
// 每隻 Boss 自己一份嘅發光物料（第 2 階段會變色，唔可以共用 cache）
export function ownGlow(color, k = 2.4) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });
  m.userData.base = new THREE.Color(color);
  return m;
}
const _c1 = new THREE.Color();
// 發光物料：由平時色 → 嬲色（rage 0..1），亮度 k
export function setGlow(m, calm, angry, rage, k) {
  _c1.setHex(calm).lerp(_c2.setHex(angry), rage).multiplyScalar(k);
  m.color.copy(_c1);
}
const _c2 = new THREE.Color();
export const ICEM = () => sm(0xbfe9ff, { roughness: 0.1, metalness: 0.1, emissive: 0x2a8fd0, emissiveIntensity: 0.35, flatShading: true });

// ---------- 砌 ----------
export function P(parent, geo, mat, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
export const bx = (p, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => P(p, BOX, mat, x, y, z, w, h, d, rx, ry, rz);
export function pv(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
// 一條方塊由 a 去 b（手指、樹枝、鐵鏈、裂紋）
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
export function rod(parent, a, b, w, mat, d = w) {
  _a.set(...a);
  _b.set(...b);
  const len = _a.distanceTo(_b);
  const m = new THREE.Mesh(BOX, mat);
  m.scale.set(w, len, d);
  m.position.copy(_a).add(_b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(_up, _b.clone().sub(_a).normalize());
  parent.add(m);
  return m;
}
// 鋸齒裂紋（一串點）
export function crack(parent, pts, w, mat) {
  for (let i = 0; i < pts.length - 1; i++) rod(parent, pts[i], pts[i + 1], w, mat, w * 0.6);
}
// 一隻 keep（唔 merge，要自己郁／變色）
export const keep = (m) => {
  m.userData.keep = true;
  return m;
};

// ---------- 合併：每個節點入面同一物料嘅 mesh 變一個 ----------
export function mergeStatic(root, keepSet = new Set()) {
  const nodes = [];
  root.traverse((o) => { if (!o.isMesh && !o.isPoints) nodes.push(o); });
  for (const node of nodes) {
    const buckets = new Map();
    for (const c of node.children) {
      if (!c.isMesh || keepSet.has(c) || c.userData.keep || c.children.length || Array.isArray(c.material)) continue;
      if (!buckets.has(c.material)) buckets.set(c.material, []);
      buckets.get(c.material).push(c);
    }
    for (const [mat, list] of buckets) {
      if (list.length < 2) continue;
      // 有紋理（map）就留住 uv（2026-12-12 方塊紋理）
      const keepUv = !!mat.map && list.every((m) => m.geometry.attributes.uv);
      const geos = list.map((m) => {
        m.updateMatrix();
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && !(keepUv && name === 'uv')) g.deleteAttribute(name);
        g.applyMatrix4(m.matrix);
        return g;
      });
      const merged = new THREE.Mesh(mergeGeometries(geos), mat);
      for (const m of list) node.remove(m);
      node.add(merged);
    }
  }
  return root;
}
export const meshesOf = (g) => {
  const out = [];
  g.traverse((o) => { if (o.isMesh) out.push(o); });
  return out;
};

// ---------- 動畫曲線 ----------
export const ease = (k) => k * k * (3 - 2 * k);
export const clamp01 = (k) => (k < 0 ? 0 : k > 1 ? 1 : k);
export const mixv = (a, b, k) => a + (b - a) * k;
// 舊曲線（舉起 → 落手 → 收返）：雕像同舊 code 用
export const upOf = (k) => (k < 0.55 ? k / 0.55 : k < 0.75 ? 1 - ((k - 0.55) / 0.2) * 1.6 : -0.6 * (1 - (k - 0.75) / 0.25));
// 招式三拍：k 0–0.55 = 預備（w 由 0 → 1，越嚟越慢 = 儲力）→ 0.55–0.65 = 出手（好快：w → 0、s → 1）→ 0.65–1 = 收招（s 慢慢 → 0，有少少過頭）
//   用法：角度 = 平時 + w × 預備姿勢 + s × 出手姿勢
const BT = { w: 0, s: 0 };
export function beats(k) {
  if (!(k > 0)) { BT.w = 0; BT.s = 0; return BT; }
  if (k < 0.55) {
    const x = k / 0.55;
    BT.w = 1 - (1 - x) * (1 - x) * (1 - x);
    BT.s = 0;
  } else if (k < 0.65) {
    const x = (k - 0.55) / 0.1;
    BT.w = 1 - x * x;
    BT.s = x * x * (1 + 0.25 * Math.sin(x * PI));
  } else {
    const x = Math.min(1, (k - 0.65) / 0.35);
    BT.w = 0;
    BT.s = (1 - ease(x)) * (1 + 0.12 * Math.sin(x * PI));
  }
  return BT;
}
// 吼（roar）／ 變身（rage）／ 出場（rise）：0–0.3 吸氣縮埋 → 0.3–0.85 仰頭大吼（震）→ 收
export function roarCurve(k) {
  const inhale = k < 0.3 ? ease(k / 0.3) : k < 0.4 ? 1 - ease((k - 0.3) / 0.1) : 0;
  const out = k < 0.3 ? 0 : k < 0.4 ? ease((k - 0.3) / 0.1) : k < 0.85 ? 1 : 1 - ease((k - 0.85) / 0.15);
  return { inhale, out };
}
