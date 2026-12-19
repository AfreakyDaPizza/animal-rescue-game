// 🌿 RUNE OF THE WILD 樣（Issue #41：「a new rune called rune of the wild it makes the golems look like buffed and having
//   different types of rune combined」）
// addWildLook(g, info, gi)：喺 buildGolemModel 砌好嘅 Golem 上面加：
//   - 青苔藤蔓盔甲：一條藤螺旋咁纏住個身 + 葉仔 + 膊頭／頭頂青苔
//   - 心口一排 5 粒唔同顏色嘅發光符文石（🪵🟠⚙️🧱🧊 全部符文夾埋）+ 中間一粒 🌿 + 背脊 5 色符文紋
//   - 頭頂葉仔皇冠 + 5 色小花
//   - 腳下柔光變綠色
// 大細（WILD_SIZE）由 runeGolems.js 放大（userData.scaleMul）。
// 效能：藤／葉／青苔／花全部用頂點顏色焊做一個 mesh（每個關節一個）；發光符文石一個 mesh；柔光借返原本嗰塊（換物料）
//   → 最多加 3 個 mesh；原本已經好多 mesh 嘅樣（例如 King）皇冠改放膊頭，加 2 個 → 全部 ≤ 40。

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { softDot } from './runeArt.js';

const PI = Math.PI;
const TAU = PI * 2;
const MESH_BUDGET = 40;
let M = null;
function mats() {
  if (M) return M;
  M = {
    plant: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true, emissive: 0x123a0c, emissiveIntensity: 0.35 }),
    inlay: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), // 頂點顏色 > 1 → bloom 發光
    aura: new THREE.MeshBasicMaterial({ map: softDot(), color: new THREE.Color(0.45, 1.6, 0.35), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  return M;
}
const VINE = new THREE.Color(0x2e7d32);
const LEAF = new THREE.Color(0x7ccf45);
const MOSS = new THREE.Color(0x4f8f2a);
// 🪵🟠⚙️🧱🧊 嘅發光色（同 data/runeForge.js RUNES glow 一樣）+ 🌿
const RUNE_HEX = ['#ffcc80', '#ffab40', '#80d8ff', '#ff8a65', '#18ffff'];
const RUNE_GLOWS = RUNE_HEX.map((c) => new THREE.Color(c).multiplyScalar(2.2));
const RUNE_FLAT = RUNE_HEX.map((c) => new THREE.Color(c));
const WILD_GLOW = new THREE.Color('#76ff03').multiplyScalar(2.4);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
// 砌一件（Golem 座標）+ 染色
function piece(geo, color, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  _m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
  g.applyMatrix4(_m);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
// 一個關節直接擁有嘅 mesh（唔計子關節）嘅框（Golem 座標）
function ownBox(joint) {
  const box = new THREE.Box3();
  for (const c of joint.children) if (c.isMesh) box.expandByObject(c);
  return box;
}
// Golem 座標嘅一堆嘢 → joint 本地座標，焊做一個 mesh
function attach(joint, list, mat, name) {
  if (!list.length) return;
  const geo = mergeGeometries(list);
  list.forEach((x) => x.dispose());
  geo.applyMatrix4(_m.copy(joint.matrixWorld).invert());
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.castShadow = mat === M.plant;
  joint.add(mesh);
}

export function addWildLook(g, info, gi = 0) {
  const W = mats();
  const J = g.userData.joints || {};
  const body = J.body || J.root;
  if (!body) return g;
  g.updateMatrixWorld(true);
  const bb = ownBox(body);
  if (bb.isEmpty()) return g;
  let meshes = 0;
  g.traverse((o) => { if (o.isMesh) meshes++; });
  const head = J.head && !ownBox(J.head).isEmpty() && meshes + 3 <= MESH_BUDGET ? J.head : null; // 夠位先喺個頭加皇冠
  const c = bb.getCenter(new THREE.Vector3());
  const sz = bb.getSize(new THREE.Vector3());
  const rx = sz.x * 0.52 + 0.03;
  const rz = sz.z * 0.52 + 0.03;
  const r = (k) => {
    const v = Math.sin((gi + 1) * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const plant = [];

  // ---- 🌿 藤：螺旋纏身 + 葉仔 ----
  const pts = [];
  const turns = 2.2;
  const y0 = bb.min.y + sz.y * 0.08;
  const y1 = bb.max.y - sz.y * 0.05;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * turns * TAU + gi;
    pts.push(new THREE.Vector3(c.x + Math.cos(a) * rx, y0 + (y1 - y0) * t, c.z + Math.sin(a) * rz));
  }
  plant.push(piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, Math.max(0.018, sz.y * 0.035), 5, false), VINE, 0, 0, 0));
  for (let i = 3; i < 40; i += 4) {
    const p = pts[i];
    const a = (i / 40) * turns * TAU + gi;
    plant.push(piece(new THREE.OctahedronGeometry(0.06, 0), LEAF, p.x + Math.cos(a) * 0.04, p.y + 0.03, p.z + Math.sin(a) * 0.04, 0.6, -a, 0.8, [1, 0.35, 1.7]));
  }
  // 青苔：頂 + 兩邊膊頭（+ 細葉芽）
  for (const [dx, k] of [[0, 1], [-0.32, 0.8], [0.32, 0.8]]) {
    plant.push(piece(new THREE.SphereGeometry(Math.max(sz.x, 0.3) * 0.2 * k, 7, 5), MOSS, c.x + dx * sz.x, bb.max.y - 0.02, c.z + (r(dx) - 0.5) * sz.z * 0.3, 0, r(dx + 3), 0, [1.4, 0.38, 1.1]));
  }
  for (let i = 0; i < 4; i++) plant.push(piece(new THREE.ConeGeometry(0.035, 0.12, 4), LEAF, c.x + (r(i + 9) - 0.5) * sz.x * 0.8, bb.max.y + 0.05, c.z + (r(i + 4) - 0.5) * sz.z * 0.6, (r(i) - 0.5) * 0.6, 0, (r(i + 2) - 0.5) * 0.6));

  // ---- 👑 葉仔皇冠 + 5 色小花：放喺個頭（冇位就放膊頭）----
  const crownOn = head || body;
  const hb = head ? ownBox(head) : new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(c.x, bb.max.y + 0.02, c.z), new THREE.Vector3(sz.x * 0.6, 0.1, sz.z * 0.6));
  const hc = hb.getCenter(new THREE.Vector3());
  const hs = hb.getSize(new THREE.Vector3());
  const crown = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    crown.push(piece(new THREE.ConeGeometry(0.04, 0.16, 4), LEAF, hc.x + Math.cos(a) * hs.x * 0.42, hb.max.y + 0.05, hc.z + Math.sin(a) * hs.z * 0.42, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5));
  }
  crown.push(piece(new THREE.TorusGeometry(Math.max(hs.x, hs.z) * 0.44, 0.025, 4, 14), VINE, hc.x, hb.max.y - 0.01, hc.z, PI / 2));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    crown.push(piece(new THREE.SphereGeometry(0.03, 6, 4), RUNE_FLAT[i], hc.x + hs.x * 0.22 + Math.cos(a) * 0.04, hb.max.y + 0.06, hc.z + Math.sin(a) * 0.04));
  }
  if (head) attach(head, crown, W.plant, 'wildCrown');
  else plant.push(...crown);
  attach(body, plant, W.plant, 'wildPlant');

  // ---- 💎 心口 5 色符文石（全部符文夾埋）+ 中間一粒 🌿 + 背脊 5 色符文紋 ----
  const inlay = [];
  const fz = bb.min.z - 0.02;
  const cy = c.y + sz.y * 0.05;
  const span = Math.min(sz.x * 0.36, 0.24);
  RUNE_GLOWS.forEach((col, i) => {
    const a = PI * (0.15 + (i / 4) * 0.7);
    inlay.push(piece(new THREE.OctahedronGeometry(0.036, 0), col, c.x - Math.cos(a) * span, cy + Math.sin(a) * span * 0.55 - span * 0.25, fz, 0, 0, 0, [1, 1.4, 0.6]));
  });
  inlay.push(piece(new THREE.OctahedronGeometry(0.05, 0), WILD_GLOW, c.x, cy - span * 0.42, fz - 0.005, 0, 0, PI / 4, [1, 1, 0.6]));
  for (let i = 0; i < 5; i++) inlay.push(piece(new THREE.BoxGeometry(0.05, 0.05, 0.02), RUNE_GLOWS[i], c.x, bb.min.y + sz.y * (0.25 + i * 0.13), bb.max.z + 0.012, 0, 0, PI / 4));
  attach(body, inlay, W.inlay, 'wildInlay');

  // ---- 腳下柔光：變綠（借返原本嗰塊，唔加 mesh）----
  const aura = g.children.find((o) => o.name === 'aura');
  if (aura) {
    aura.material = W.aura;
    aura.scale.multiplyScalar(1.25);
  }
  g.userData.wild = true;
  return g;
}
