// 🛠️ Issue #41 Frostway v2：砌 Boss 用嘅工具（src/xmasBossModels.js 用）
// - kit(parent)：喺一個轉軸入面加零件，最後 done() 按物料焊做一舊（一個轉軸每種物料一個 mesh → 少 draw call）
// - 形狀：圓角方塊、lathe（轉出嚟）、粗幼漸變管（角、尾、爪）、彈弓、雜訊石、扁形狀（extrude）、
//   wrapFront：將扁嘅貼紙形狀（眼、口、裂紋）貼落橢圓表面前面
// - 紋理：canvasTex（有 cache）；粒子：makePoints（一舊 THREE.Points）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const PI = Math.PI;
export const TAU = PI * 2;
export const UP = new THREE.Vector3(0, 1, 0);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp01 = (k) => Math.max(0, Math.min(1, k));
export const smooth01 = (k) => ((k = clamp01(k)), k * k * (3 - 2 * k));
// 細細個種子隨機數（每次砌出嚟一樣）
export const rng = (seed) => () => ((seed = (seed * 16807 + 11) % 2147483647) / 2147483647);

// ---------- geometry cache ----------
const geos = new Map();
export const G = (key, make) => {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
};
const f3 = (n) => (+n).toFixed(3);

// ---------- 3D 雜訊 ----------
const h3 = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c = (dx, dy, dz) => h3(xi + dx, yi + dy, zi + dz);
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v), lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.13, y * 2.13, z * 2.13) * 0.28 + vnoise(x * 4.37, y * 4.37, z * 4.37) * 0.12;

// 平滑法線（同一個位置嘅頂點用同一條法線）
export function smoothNormals(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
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

// 雜訊石／毛團：icosahedron 推凹凸（flat = 一塊塊晶面）
export const rockG = (sx = 1, sy = 1, sz = 1, seed = 0, amp = 0.16, detail = 2, flat = false, freq = 1.8) =>
  G(`rock${f3(sx)},${f3(sy)},${f3(sz)},${seed},${f3(amp)},${detail},${flat},${f3(freq)}`, () => {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = fbm(v.x * freq + seed * 7.1, v.y * freq + seed * 3.3, v.z * freq - seed * 5.7);
      v.multiplyScalar(1 + (n - 0.5) * 2 * amp);
      p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    }
    if (flat) {
      const f = g.toNonIndexed();
      f.computeVertexNormals();
      return f;
    }
    return smoothNormals(g);
  });

// lathe：prof = [[r, y], ...]（由下至上），繞 y 軸
export const latheG = (key, prof, seg = 16) => G('lathe' + key + seg, () => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), seg));

// 粗幼漸變管：pts（Vector3 list，用 Catmull-Rom 曲線行），r(u) 或者 [r0, r1]
export function taperTube(pts, r = [0.1, 0.01], radial = 8, tubular = 24, { flatX = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const rf = typeof r === 'function' ? r : (u) => lerp(r[0], r[1], u);
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos = [];
  const uv = [];
  const idx = [];
  const P = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const u = i / tubular;
    curve.getPointAt(u, P);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const rr = rf(u);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU;
      const cx = Math.cos(a) * rr * flatX;
      const cy = Math.sin(a) * rr;
      pos.push(P.x + N.x * cx + B.x * cy, P.y + N.y * cx + B.y * cy, P.z + N.z * cx + B.z * cy);
      uv.push(j / radial, u);
    }
  }
  for (let i = 0; i < tubular; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  // 頭尾封口
  const capAt = (i, flip) => {
    const c = pos.length / 3;
    curve.getPointAt(i / tubular, P);
    pos.push(P.x, P.y, P.z);
    uv.push(0.5, i / tubular);
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      flip ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1);
    }
  };
  capAt(0, false);
  capAt(tubular, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 彈弓（沿 +y）
class Helix extends THREE.Curve {
  constructor(r, h, turns) {
    super();
    Object.assign(this, { r, h, turns });
  }
  getPoint(u, t = new THREE.Vector3()) {
    const a = u * this.turns * TAU;
    return t.set(Math.cos(a) * this.r, u * this.h, Math.sin(a) * this.r);
  }
}
export const helixG = (r, h, turns, tube) => G(`hx${f3(r)},${f3(h)},${turns},${f3(tube)}`, () => new THREE.TubeGeometry(new Helix(r, h, turns), Math.round(turns * 20), tube, 7, false));

// 扁形狀：pts = [[x, y], ...]，厚度 depth（z 由 -depth/2 去 depth/2）
export function shapeG(pts, depth = 0.1, bevel = 0, holes = []) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// 貼紙：扁形狀（xy，z = 0..depth）貼落橢圓 (rx, ry, rz)（中心 = 0）前面（-z），lift = 離表面幾遠
export function wrapFront(geo, rx, ry, rz, lift = 0.005, out = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const p = g.attributes.position;
  let zmin = Infinity;
  let zmax = -Infinity;
  for (let i = 0; i < p.count; i++) {
    zmin = Math.min(zmin, p.getZ(i));
    zmax = Math.max(zmax, p.getZ(i));
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const d = (p.getZ(i) - zmin) / Math.max(1e-6, zmax - zmin); // 0 = 入面，1 = 出面
    const q = Math.sqrt(Math.max(0.02, 1 - (x / rx) ** 2 - (y / ry) ** 2));
    p.setXYZ(i, x, y, -(rz * q + (lift + d * (zmax - zmin)) * out));
  }
  // z 反咗 → 三角形翻轉（唔係就變咗入面向外）
  for (const k of Object.keys(g.attributes)) {
    const a = g.attributes[k];
    const n = a.itemSize;
    for (let t = 0; t < a.count; t += 3)
      for (let c = 0; c < n; c++) {
        const i1 = (t + 1) * n + c;
        const i2 = (t + 2) * n + c;
        const tmp = a.array[i1];
        a.array[i1] = a.array[i2];
        a.array[i2] = tmp;
      }
  }
  g.computeVertexNormals();
  return g;
}

// ---------- kit：焊零件 ----------
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.clearGroups();
  return g;
}
export const rboxG = (w, h, d, r = 0.15) => G(`rb${f3(w)},${f3(h)},${f3(d)},${f3(r)}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r));
export const cylG = (rt, rb, h, seg = 12, open = false) => G(`cy${f3(rt)},${f3(rb)},${f3(h)},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
export const coneG = (r, h, seg = 6) => G(`co${f3(r)},${f3(h)},${seg}`, () => new THREE.ConeGeometry(r, h, seg));
export const sphG = (seg = 16) => G('sp' + seg, () => new THREE.SphereGeometry(1, seg, Math.max(6, Math.round(seg * 0.7))));
export const icoG = (d = 1) => G('ico' + d, () => new THREE.IcosahedronGeometry(1, d));
export const octG = () => G('oct', () => new THREE.OctahedronGeometry(1, 0));
export const torusG = (R, t, arc = TAU, seg = 24, tseg = 8) => G(`to${f3(R)},${f3(t)},${f3(arc)},${seg},${tseg}`, () => new THREE.TorusGeometry(R, t, tseg, seg, arc));

export function kit(parent) {
  const lists = new Map();
  const push = (mat, g) => {
    if (!mat) throw new Error('kit: no material');
    if (!lists.has(mat)) lists.set(mat, []);
    lists.get(mat).push(g);
    return g;
  };
  const put = (mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
    const g = prep(geo);
    Array.isArray(s) ? _s.set(s[0], s[1], s[2]) : _s.setScalar(s);
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s);
    g.applyMatrix4(_m);
    return push(mat, g);
  };
  // 用四元數擺（由 UP 轉去 dir）
  const putDir = (mat, geo, pos, dir, s = 1) => {
    const g = prep(geo);
    Array.isArray(s) ? _s.set(s[0], s[1], s[2]) : _s.setScalar(s);
    _m.compose(pos, _q.setFromUnitVectors(UP, dir.clone().normalize()), _s);
    g.applyMatrix4(_m);
    return push(mat, g);
  };
  const api = {
    put,
    putDir,
    raw: (mat, geo) => push(mat, prep(geo)), // 已經擺好位嘅 geometry
    box: (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, r = 0.15) => put(mat, rboxG(w, h, d, r), x, y, z, rx, ry, rz),
    cube: (mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => put(mat, G(`bx${f3(w)},${f3(h)},${f3(d)}`, () => new THREE.BoxGeometry(w, h, d)), x, y, z, rx, ry, rz),
    cyl: (mat, rt, rb, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 12) => put(mat, cylG(rt, rb, h, seg), x, y, z, rx, ry, rz),
    cone: (mat, r, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 6) => put(mat, coneG(r, h, seg), x, y, z, rx, ry, rz),
    ball: (mat, r, x, y, z, sx = 1, sy = sx, sz = sx, seg = 16, rx = 0, ry = 0, rz = 0) => put(mat, sphG(seg), x, y, z, rx, ry, rz, [r * sx, r * sy, r * sz]),
    ico: (mat, r, x, y, z, sx = 1, sy = sx, sz = sx, d = 1, rx = 0, ry = 0, rz = 0) => put(mat, icoG(d), x, y, z, rx, ry, rz, [r * sx, r * sy, r * sz]),
    gem: (mat, r, x, y, z, sy = 1.8, rx = 0, ry = 0, rz = 0) => put(mat, octG(), x, y, z, rx, ry, rz, [r, r * sy, r]),
    torus: (mat, R, t, x, y, z, rx = 0, ry = 0, rz = 0, arc = TAU, seg = 24) => put(mat, torusG(R, t, arc, seg), x, y, z, rx, ry, rz),
    // 圓柱由 a 去 b
    limb: (mat, a, b, r0, r1, seg = 8) => {
      const d = b.clone().sub(a);
      return putDir(mat, cylG(r1, r0, d.length(), seg), a.clone().addScaledVector(d, 0.5), d);
    },
    // 尖角：底喺 pos，指去 dir
    spike: (mat, pos, dir, r, len, seg = 5) => {
      const d = dir.clone().normalize();
      return putDir(mat, coneG(r, len, seg), pos.clone().addScaledVector(d, len / 2), d);
    },
    // 冰晶／糖晶：拉長八面體，底喺 pos，指去 dir
    crystal: (mat, pos, dir, r, len) => {
      const d = dir.clone().normalize();
      return putDir(mat, octG(), pos.clone().addScaledVector(d, len * 0.42), d, [r, len / 2, r]);
    },
    done(shadow = true) {
      const out = [];
      for (const [mat, list] of lists) {
        const m = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list), mat);
        m.castShadow = shadow && !mat.transparent && !mat.isMeshBasicMaterial;
        m.receiveShadow = !mat.transparent;
        parent.add(m);
        out.push(m);
      }
      lists.clear();
      return out;
    },
  };
  return api;
}

export function pivot(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}

// ---------- 紋理 ----------
const texCache = new Map();
export function canvasTex(key, w, h, draw, { repeat = [1, 1], nearest = false } = {}) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (nearest) t.magFilter = THREE.NearestFilter;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
// 數據紋理（emissiveMap 等，唔使 sRGB）
export function canvasData(key, w, h, draw, opts) {
  const t = canvasTex(key, w, h, draw, opts);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
// 柔和光點（粒子用）
export const dotTex = () => canvasTex('fw2dot', 64, 64, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,255,255,0.75)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, w);
});
// 煙／霧（軟啲、大啲）
export const puffTex = () => canvasTex('fw2puff', 64, 64, (g, w) => {
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const x = w / 2 + (r() - 0.5) * 22;
    const y = w / 2 + (r() - 0.5) * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, 14 + r() * 10);
    gr.addColorStop(0, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);
  }
});

// 粒子：n 粒，一舊 Points；回傳 { points, pos, geo, mat, seed }
export function makePoints(n, { color = 0xffffff, size = 0.5, map = dotTex(), opacity = 0.9, additive = true, seed = 1 } = {}) {
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, size, map, transparent: true, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.userData.mmSkip = true;
  const r = rng(seed);
  const s = Array.from({ length: n }, () => [r(), r(), r(), r()]);
  return { points, pos, geo, mat, seed: s, n };
}
