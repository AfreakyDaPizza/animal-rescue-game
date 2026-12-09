// 🧰 跑步機／學生桌升級外觀共用工具（Lv20 Titan Peaks、Lv21 Starfall Heights 用；Issue #37）
// 同 shadowRealm.js 一樣嘅做法：唔郁嘅零件焊埋（bake）、會郁嘅 pivot 入面同物料焊埋（mergeChildren）

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PI = Math.PI;
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
export const glowMat = (color, k = 1) => M(color, { emissive: color, emissiveIntensity: k });
export const additive = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });

export function add(group, geometry, material, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  group.add(mesh);
  return mesh;
}

function cleanGeo(o, matrix) {
  const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g.applyMatrix4(matrix);
}

// 焊埋：group 入面所有 mesh 按物料焊成一個 mesh，放返落 parent
export function bake(group, parent) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const m = new THREE.Matrix4();
  group.traverse((o) => {
    if (!o.isMesh) return;
    const key = `${o.material.uuid}|${o.castShadow}`;
    if (!buckets.has(key)) buckets.set(key, { material: o.material, castShadow: o.castShadow, list: [] });
    buckets.get(key).list.push(cleanGeo(o, m.multiplyMatrices(inv, o.matrixWorld)));
  });
  const out = new THREE.Group();
  out.position.copy(group.position);
  out.quaternion.copy(group.quaternion);
  out.scale.copy(group.scale);
  for (const { material, castShadow, list } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    list.forEach((g) => g.dispose());
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  parent.add(out);
  return out;
}

// 會郁嘅零件：每個 pivot 入面同一隻物料嘅 mesh 焊做一個（郁法唔變）
export function mergeChildren(root) {
  const groups = [];
  root.traverse((o) => !o.isMesh && groups.push(o));
  for (const g of groups) {
    const buckets = new Map();
    for (const o of g.children) {
      if (!o.isMesh || o.children.length || o.userData.keep) continue;
      const key = `${o.material.uuid}|${o.castShadow}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(o);
    }
    for (const list of buckets.values()) {
      if (list.length < 2) continue;
      const geos = list.map((o) => {
        o.updateMatrix();
        return cleanGeo(o, o.matrix);
      });
      const mesh = new THREE.Mesh(mergeGeometries(geos), list[0].material);
      geos.forEach((x) => x.dispose());
      mesh.castShadow = list[0].castShadow;
      mesh.receiveShadow = true;
      list.forEach((o) => g.remove(o));
      g.add(mesh);
    }
  }
  return root;
}

// 柔和圓點（粒子／光暈用）
let dotTex = null;
export function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

// 四角星光（星星爆開／閃光用）
let starTex = null;
export function sparkTexture() {
  if (starTex) return starTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.15, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  for (const rot of [0, PI / 2]) {
    g.save();
    g.translate(64, 64);
    g.rotate(rot);
    g.beginPath();
    g.moveTo(-62, 0);
    g.quadraticCurveTo(0, 5, 62, 0);
    g.quadraticCurveTo(0, -5, -62, 0);
    g.fill();
    g.restore();
  }
  starTex = new THREE.CanvasTexture(c);
  return starTex;
}

// 粒子雲：n 粒，每粒有自己 seed；顏色 list 輪住用
export function makePoints(group, n, colors, size, { additiveBlend = true, opacity = 0.95, map = dotTexture() } = {}) {
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const cs = colors.map((c) => new THREE.Color(c));
  for (let i = 0; i < n; i++) cs[i % cs.length].toArray(col, i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    size, map, vertexColors: true, transparent: true, opacity, depthWrite: false,
    blending: additiveBlend ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  pts.frustumCulled = false;
  pts.userData.seeds = Array.from({ length: n }, () => [Math.random(), Math.random(), Math.random()]);
  group.add(pts);
  return pts;
}
