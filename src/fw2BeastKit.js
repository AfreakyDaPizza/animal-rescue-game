// 🐾 Issue #41 Frostway v2（2026-12-20）：Hearthglow Hamlet／Frostspire Citadel 寵物重做用嘅工具（威武款，唔係公仔款）
// - sculpt()：由一個球「雕」出身形（胸／腰／臀、頭骨、口鼻、眉骨），連 vertex color（毛尖結霜、肚白）
// - tubeR()：粗幼跟住一條函數嘅管（腳、頸、尾、角）；leg()：三節腳；quadBeast()：成隻四腳獸骨架 + 行路
// - crystalGeo()／shardCluster()：切面水晶（flat shading）；crystalMats()：發光核心 + 半透明冰殼
// - fierceEyes()：窄長杏仁發光眼 + 深色眼窩（眨眼 = scale.y）
// - prebake()：每個轉軸入面同一物料嘅 mesh 焊做一個（保留 vertex color），焊完 keep = true
// - shock()：衝擊波圈；burst()／orbit()：一個 THREE.Points 嘅火星／冰屑；flame()：加色火舌；beam()：光柱
// 全部面向 -z、腳喺 y = 0；冇 PointLight（發光用 emissive，遊戲有 Bloom）
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const V3 = (a) => (a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]));

// ---------- 數學 / 雜訊 ----------
export const hs = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const h3 = (x, y, z) => hs(x * 1.0 + y * 57.0 + z * 113.0);
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, k) => a + (b - a) * k;
  const c = (dx, dy, dz) => h3(ix + dx, iy + dy, iz + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z) => noise3(x, y, z) * 0.6 + noise3(x * 2.3, y * 2.3, z * 2.3) * 0.3 + noise3(x * 5.1, y * 5.1, z * 5.1) * 0.1;
export const gauss = (d2, s) => Math.exp(-d2 / (s * s));
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a, b, k) => a + (b - a) * k;
export const sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const arcK = (u) => (u <= 0 || u >= 1 ? 0 : 4 * u * (1 - u));
// 0 → 1 → 0（k 喺 a–b 之間）
export const bumpK = (k, a, b) => (k <= a || k >= b ? 0 : Math.sin(((k - a) / (b - a)) * PI));
// 喺 a–b 之間由 0 升到 1
export const rampK = (k, a, b) => sm((k - a) / (b - a));

// ---------- 物料 ----------
const mc = new Map();
const cache = (key, make) => {
  if (!mc.has(key)) mc.set(key, make());
  return mc.get(key);
};
export const gcache = cache;
// vertex color 物料（毛、鱗、羽）
export const vmat = (rough = 0.85, metal = 0, flat = false, extra = {}) =>
  cache(`vm${rough}|${metal}|${flat}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: rough, metalness: metal, flatShading: flat, ...extra }));
export const metalMat = (c, rough = 0.35, metal = 0.85, extra = {}) =>
  cache(`mt${c}|${rough}|${metal}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...extra }));
export const flatMat = (c, rough = 0.6, extra = {}) =>
  cache(`fl${c}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rough, flatShading: true, ...extra }));
export const smoothMat = (c, rough = 0.6, extra = {}) =>
  cache(`sm${c}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rough, ...extra }));
export const glow = (c, k = 2, extra = {}) =>
  cache(`gw${c}|${k}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.4, ...extra }));
// 每隻寵物自己一份（會改 emissiveIntensity）
export const ownGlowB = (c, k = 2, extra = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.4, ...extra });
// 加色（火焰、光柱、光環）：每次新一份（會改 opacity）
export const addMat = (c, op = 0.8) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
// 水晶：core = 發光內核、shell = 半透明切面冰殼、solid = 實心冰
export function crystalMats(c, { glowK = 1.6, shell = 0xe8f8ff, op = 0.45 } = {}) {
  return cache(`cr${c}|${glowK}|${shell}|${op}`, () => ({
    core: new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: glowK, roughness: 0.2, flatShading: true }),
    shell: new THREE.MeshStandardMaterial({ color: shell, emissive: c, emissiveIntensity: 0.3, roughness: 0.05, metalness: 0.2, flatShading: true, transparent: true, opacity: op, depthWrite: false }),
    solid: new THREE.MeshStandardMaterial({ color: shell, emissive: c, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.15, flatShading: true }),
  }));
}

// ---------- canvas 紋理 ----------
export function tex(key, size, draw, rep = [1, 1]) {
  return cache(`tx${key}|${rep}`, () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep[0], rep[1]);
    t.anisotropy = 4;
    return t;
  });
}
export const css = (c, k = 1) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
// 鐵板：刮花 + 邊位暗 + 鉚釘
export function ironTex(c = 0x3a3d44, rep = [1, 1]) {
  return tex(`iron${c}`, 128, (x, s) => {
    x.fillStyle = css(c);
    x.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      x.fillStyle = `rgba(${hs(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + hs(i + 9) * 0.07})`;
      x.fillRect(hs(i + 1) * s, hs(i + 2) * s, 1 + hs(i + 3) * 18, 1);
    }
    x.strokeStyle = css(c, 0.45);
    x.lineWidth = 6;
    x.strokeRect(0, 0, s, s);
    for (const [a, b] of [[12, 12], [s - 12, 12], [12, s - 12], [s - 12, s - 12]]) {
      x.fillStyle = css(c, 1.8);
      x.beginPath();
      x.arc(a, b, 5, 0, PI * 2);
      x.fill();
      x.fillStyle = css(c, 0.4);
      x.beginPath();
      x.arc(a + 1.5, b + 1.5, 3, 0, PI * 2);
      x.fill();
    }
  }, rep);
}
export const ironMat = (c = 0x3a3d44, rep = [1, 1]) => cache(`ironM${c}|${rep}`, () => new THREE.MeshStandardMaterial({ map: ironTex(c, rep), roughness: 0.45, metalness: 0.75 }));
// 冰面：裂紋 + 霜
export function frostTex(c = 0xcfeaff, rep = [1, 1]) {
  return tex(`frost${c}`, 128, (x, s) => {
    x.fillStyle = css(c);
    x.fillRect(0, 0, s, s);
    for (let i = 0; i < 28; i++) {
      x.strokeStyle = `rgba(255,255,255,${0.25 + hs(i + 2) * 0.5})`;
      x.lineWidth = 0.5 + hs(i) * 1.5;
      x.beginPath();
      let px = hs(i + 3) * s, py = hs(i + 5) * s;
      x.moveTo(px, py);
      for (let k = 0; k < 4; k++) {
        px += (hs(i * 7 + k) - 0.5) * 50;
        py += (hs(i * 11 + k) - 0.5) * 50;
        x.lineTo(px, py);
      }
      x.stroke();
    }
  }, rep);
}

// ---------- 雕形 ----------
// sculpt(fn, { seg, col })：fn(p, out) —— p = 單位球上一點（極點喺 ±z），out = 寫入最後位置
// col(p, q, c) → THREE.Color（可選）；回傳 BufferGeometry（冇 uv、法線冇接縫）
const _c = new THREE.Color();
export function sculpt(fn, { seg = [28, 18], col = null } = {}) {
  const base = new THREE.SphereGeometry(1, seg[0], seg[1]);
  base.rotateX(PI / 2); // 極點去 ±z（前後）
  base.deleteAttribute('uv');
  base.deleteAttribute('normal');
  const g = mergeVertices(base);
  const pos = g.attributes.position;
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  const colors = col ? new Float32Array(pos.count * 3) : null;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    q.copy(p);
    fn(p, q);
    pos.setXYZ(i, q.x, q.y, q.z);
    if (colors) {
      const c = col(p, q, _c);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
  }
  if (colors) g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
// 橢圓球（快捷）：半徑 rx ry rz，中心 (x,y,z)
export const ell = (rx, ry, rz, x = 0, y = 0, z = 0, extra = null) => (p, out) => {
  out.set(p.x * rx + x, p.y * ry + y, p.z * rz + z);
  if (extra) extra(p, out);
};
// 身軀：沿 z（前 = -len/2）；prof(u) → [半闊, 半高, y 偏移]，u 0 = 胸前、1 = 臀
export function torsoFn(len, prof, { blunt = 0.35 } = {}) {
  return (p, out) => {
    const u = (p.z + 1) / 2;
    const [rx, ry, oy] = prof(u);
    const rho = Math.hypot(p.x, p.y);
    const k = rho > 1e-5 ? Math.pow(rho, blunt) / rho : 0;
    out.set(p.x * k * rx, p.y * k * ry + oy, p.z * len * 0.5);
  };
}
// 毛色：底色 → 背脊深／肚白 → 毛尖結霜（noise）
export function furCol({ base, back = null, belly = null, frost = 0xf4fbff, frostK = 0.35, mottle = 0.18, stripe = null }) {
  const B = new THREE.Color(base), Kc = back != null ? new THREE.Color(back) : null, L = belly != null ? new THREE.Color(belly) : null, F = new THREE.Color(frost);
  return (p, q, c) => {
    c.copy(B);
    if (Kc) c.lerp(Kc, clamp01(p.y * 1.4));
    if (L) c.lerp(L, clamp01(-p.y * 1.8 - 0.15));
    if (stripe) stripe(p, q, c);
    const n = fbm(q.x * 9, q.y * 9, q.z * 9);
    c.multiplyScalar(1 - mottle + mottle * 2 * n);
    c.lerp(F, clamp01((p.y + 0.2) * frostK * (n > 0.55 ? 1.6 : 0.5)));
    return c;
  };
}
// 毛：沿法線方向加尖刺雜訊
export const furry = (amp = 0.04, freq = 7) => (p, out) => {
  const n = noise3(p.x * freq + 9, p.y * freq + 1, p.z * freq + 5);
  out.addScaledVector(p, (n * n - 0.25) * amp);
};
export const chainFn = (...fs) => (p, out) => {
  for (const f of fs) f(p, out);
};

const stripG = (g) => {
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g.index ? g.toNonIndexed() : g;
};
// 粗幼管：pts 一條線，rf(u) 半徑（可以係數字）；sx/sy 橫切面拉扁
export function tubeR(pts, rf, { seg = 16, radial = 10, sx = 1, sy = 1, closeEnds = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V3));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const pos = g.attributes.position;
  const P = new THREE.Vector3(), v = new THREE.Vector3(), T = new THREE.Vector3();
  const fr = curve.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    curve.getPointAt(u, P);
    const r = typeof rf === 'function' ? rf(u) : rf;
    const N = fr.normals[i], Bn = fr.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(P);
      const a = v.dot(N), b = v.dot(Bn);
      T.copy(N).multiplyScalar(a * r * sx).addScaledVector(Bn, b * r * sy).add(P);
      pos.setXYZ(k, T.x, T.y, T.z);
    }
  }
  g.computeVertexNormals();
  if (!closeEnds) return g;
  const caps = [];
  for (const u of [0, 1]) {
    const r = typeof rf === 'function' ? rf(u) : rf;
    if (r < 0.004) continue;
    const s = new THREE.SphereGeometry(r * Math.max(sx, sy), radial, 6);
    s.scale(sx / Math.max(sx, sy), sy / Math.max(sx, sy), 1);
    curve.getPointAt(u, P);
    s.translate(P.x, P.y, P.z);
    caps.push(s);
  }
  if (!caps.length) return g;
  return mergeGeometries([g, ...caps].map(stripG));
}
// 切面水晶：闊 r、高 h（底喺 0，尖向 +y）
export function crystalGeo(r, h, { sides = 6, base = 0.18, tip = 0.78 } = {}) {
  return cache(`cg${r}|${h}|${sides}|${base}|${tip}`, () => {
    const pts = [new THREE.Vector2(0.0001, 0), new THREE.Vector2(r * 0.7, h * base * 0.5), new THREE.Vector2(r, h * base), new THREE.Vector2(r * 0.92, h * tip), new THREE.Vector2(0.0001, h)];
    return new THREE.LatheGeometry(pts, sides).toNonIndexed();
  });
}
// 一束水晶（n 枝，向上散開；底喺 0）
export function shardCluster(n, r, h, seed = 1, spread = 0.5) {
  return cache(`sc${n}|${r}|${h}|${seed}|${spread}`, () => {
    const list = [];
    for (let i = 0; i < n; i++) {
      const s = i === 0 ? 1 : 0.45 + hs(seed * 13 + i) * 0.45;
      const g = crystalGeo(r * s, h * s, { sides: 5 + (i % 2) }).clone();
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((hs(seed + i * 3) - 0.5) * spread * 2 * (i ? 1 : 0.2), hs(seed + i) * PI, (hs(seed + i * 7) - 0.5) * spread * 2 * (i ? 1 : 0.2)));
      m.setPosition((hs(seed + i * 5) - 0.5) * r * 1.5 * (i ? 1 : 0), 0, (hs(seed + i * 9) - 0.5) * r * 1.5 * (i ? 1 : 0));
      g.applyMatrix4(m);
      list.push(g);
    }
    return mergeGeometries(list.map(stripG));
  });
}

// ---------- mesh 小工具 ----------
export function add(parent, geometry, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geometry, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = true;
  parent.add(o);
  return o;
}
// 會郁嘅轉軸（prebake／bakeAll 唔會跨過）
export function piv(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  p.userData.anim = true;
  parent.add(p);
  return p;
}
// 唔郁嘅細組（會焊埋入 parent）
export function grp(parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  p.rotation.set(rx, ry, rz);
  parent.add(p);
  return p;
}
// 一塊有厚度嘅 2D 形（xy 平面，厚度喺 z）
export function plate(pts, d, { bevel = 0.01, smooth = false, curveSeg = 6 } = {}) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  const v = pts.slice(1).map(([a, b]) => new THREE.Vector2(a, b));
  if (smooth) sh.splineThru([...v, new THREE.Vector2(pts[0][0], pts[0][1])]);
  else v.forEach((p) => sh.lineTo(p.x, p.y));
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 1, curveSegments: curveSeg });
  g.translate(0, 0, -d / 2);
  return g;
}
export const plateC = (key, pts, d, o) => cache(`pl${key}`, () => plate(pts, d, o));
// 每粒頂點上色：fn(q, c) —— q = 頂點位置
export function paint(geometry, fn) {
  const pos = geometry.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const q = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    q.fromBufferAttribute(pos, i);
    const c = fn(q, _c);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geometry;
}
// 上面 a → 下面 b（y 由 y0 去 y1），加雜訊
export const grad = (a, b, y0, y1, mottle = 0.12) => {
  const A = new THREE.Color(a), B = new THREE.Color(b);
  return (q, c) => {
    c.copy(A).lerp(B, clamp01((q.y - y0) / (y1 - y0)));
    c.multiplyScalar(1 - mottle + mottle * 2 * noise3(q.x * 11, q.y * 11, q.z * 11));
    return c;
  };
};
export const solid = (a, mottle = 0.12, f = 11) => {
  const A = new THREE.Color(a);
  return (q, c) => c.copy(A).multiplyScalar(1 - mottle + mottle * 2 * noise3(q.x * f, q.y * f, q.z * f));
};

// ---------- 面 ----------
const almond = (w, h, lift = 0.35) => [[-w, -h * 0.2], [-w * 0.4, h * 0.85], [w * 0.35, h * 0.9], [w, h * (0.2 + lift)], [w * 0.55, -h * 0.55], [-w * 0.3, -h * 0.75]];
// 窄長杏仁眼（斜向內下 = 威）：眼窩 + 發光眼 + 直瞳／亮心；回傳兩個轉軸（眨眼：scale.y）
export function fierceEyes(head, dx, y, z, w, h, color, { tilt = 0.32, yaw = 0.35, socket = 0x0c0a10, k = 2.6, core = 0xffffff, pupil = true } = {}) {
  const m = glow(color, k);
  const cm = glow(core, k * 0.8);
  return [-1, 1].map((s, i) => {
    const e = piv(head, s * dx, y, z);
    e.name = i ? 'eyeR' : 'eyeL';
    e.rotation.set(0, s * yaw, 0);
    const inner = new THREE.Group();
    inner.scale.x = -s; // 尖位向鼻
    inner.rotation.z = s * tilt;
    e.add(inner);
    add(inner, plateC(`eyS${w}|${h}`, almond(w * 1.35, h * 1.7), 0.012, { bevel: 0.004, smooth: true }), flatMat(socket, 0.9), 0, 0, 0.004);
    add(inner, plateC(`eyG${w}|${h}`, almond(w, h), 0.012, { bevel: 0.003, smooth: true }), m, 0, 0, -0.006);
    if (pupil) add(inner, plateC(`eyP${w}|${h}`, [[-w * 0.12, -h * 0.7], [w * 0.12, -h * 0.7], [w * 0.12, h * 0.75], [-w * 0.12, h * 0.75]], 0.006, { bevel: 0 }), flatMat(0x050307, 0.5), w * 0.1, 0, -0.014);
    else add(inner, plateC(`eyC${w}|${h}`, almond(w * 0.45, h * 0.4), 0.008, { bevel: 0, smooth: true }), cm, w * 0.1, 0, -0.012);
    return e;
  });
}
export function blinkEyes(eyes, t, off = 0, shut = 0) {
  const ph = (t + off) % 4.2;
  const b = Math.min(ph < 0.14 ? Math.abs(ph - 0.07) / 0.07 : 1, 1 - shut);
  for (const e of eyes) e.scale.y = Math.max(0.08, b);
}
// 喺 geometry 前面（-z）搵表面 z；surfaceY：由上面搵
const _ray = new THREE.Raycaster();
const _probe = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
export function surfaceZ(geometry, x, y) {
  const m = new THREE.Mesh(geometry, _probe);
  m.updateMatrixWorld();
  _ray.set(new THREE.Vector3(x, y, -50), new THREE.Vector3(0, 0, 1));
  const hit = _ray.intersectObject(m)[0];
  return hit ? hit.point.z : 0;
}
export function surfaceY(geometry, x, z) {
  const m = new THREE.Mesh(geometry, _probe);
  m.updateMatrixWorld();
  _ray.set(new THREE.Vector3(x, 50, z), new THREE.Vector3(0, -1, 0));
  const hit = _ray.intersectObject(m)[0];
  return hit ? hit.point.y : 0;
}
export function surfaceX(geometry, y, z) {
  const m = new THREE.Mesh(geometry, _probe);
  m.updateMatrixWorld();
  _ray.set(new THREE.Vector3(50, y, z), new THREE.Vector3(-1, 0, 0));
  const hit = _ray.intersectObject(m)[0];
  return hit ? hit.point.x : 0;
}

// ---------- 焊埋（保留 vertex color）----------
export function prebake(g) {
  const nodes = [g];
  g.traverse((o) => o !== g && o.userData.anim && nodes.push(o));
  for (const node of nodes) {
    const found = [];
    const walk = (o, m) => {
      for (const c of [...o.children]) {
        if (c.userData.anim) continue;
        c.updateMatrix();
        const cm = m.clone().multiply(c.matrix);
        if (c.isMesh) {
          if (!c.userData.keep && !c.children.length && !Array.isArray(c.material) && c.visible) found.push([c, cm]);
        } else if (!c.isPoints && !c.isSprite) walk(c, cm);
      }
    };
    walk(node, new THREE.Matrix4());
    const buckets = new Map();
    for (const [c, m] of found) {
      const key = c.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { mat: c.material, list: [] });
      buckets.get(key).list.push([c, m]);
    }
    for (const { mat, list } of buckets.values()) {
      const vc = !!mat.vertexColors;
      const geos = list.map(([c, m]) => {
        let x = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const n of Object.keys(x.attributes)) if (!['position', 'normal', 'uv', ...(vc ? ['color'] : [])].includes(n)) x.deleteAttribute(n);
        if (!x.attributes.uv) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2));
        if (vc && !x.attributes.color) x.setAttribute('color', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 3).fill(1), 3));
        x.clearGroups();
        x.applyMatrix4(m);
        // 鏡像（負 scale）焊入去之後三角形會反轉 → 調返轉次序，唔係會俾背面剔除睇唔到
        if (m.determinant() < 0) {
          for (const n of Object.keys(x.attributes)) {
            const a = x.attributes[n], is = a.itemSize, arr = a.array;
            for (let t = 0; t + 2 < a.count; t += 3) for (let k = 0; k < is; k++) {
              const i1 = (t + 1) * is + k, i2 = (t + 2) * is + k;
              const tmp = arr[i1];
              arr[i1] = arr[i2];
              arr[i2] = tmp;
            }
          }
        }
        c.removeFromParent();
        return x;
      });
      const o = new THREE.Mesh(geos.length === 1 ? geos[0] : mergeGeometries(geos), mat);
      o.castShadow = true;
      o.receiveShadow = true;
      o.userData.keep = true;
      node.add(o);
    }
  }
  g.traverse((o) => {
    if (o.isMesh) o.userData.keep = true;
  });
}

// ---------- VFX ----------
let _ringTex, _dot;
function ringTex() {
  if (!_ringTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 30, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.25)');
    g.addColorStop(0.88, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    _ringTex = new THREE.CanvasTexture(c);
  }
  return _ringTex;
}
function dotTex() {
  if (!_dot) {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
    _dot = new THREE.CanvasTexture(c);
  }
  return _dot;
}
// 衝擊波圈（平放）：set(k)：0 → 1 擴散淡出
export function shock(parent, color, { r = 1, y = 0.05, flat = true, x = 0, z = 0 } = {}) {
  const m = new THREE.MeshBasicMaterial({ map: ringTex(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const o = new THREE.Mesh(cache('shockPlane', () => new THREE.PlaneGeometry(2, 2)), m);
  if (flat) o.rotation.x = -PI / 2;
  o.position.set(x, y, z);
  o.userData.keep = true;
  o.visible = false;
  parent.add(o);
  return {
    o,
    set(k, power = 1) {
      o.visible = k > 0.001 && k < 0.999 && power > 0.01;
      o.scale.setScalar(Math.max(0.01, r * (0.15 + k * 0.85)));
      m.opacity = Math.sin(clamp01(k) * PI) * power;
    },
  };
}
// 柔和光暈片（地上 / 背後）
export function haloDisc(parent, r, color, op = 0.5, { x = 0, y = 0.03, z = 0, flat = true } = {}) {
  const m = new THREE.MeshBasicMaterial({ map: dotTex(), color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const o = new THREE.Mesh(cache('haloPlane', () => new THREE.PlaneGeometry(2, 2)), m);
  if (flat) o.rotation.x = -PI / 2;
  o.position.set(x, y, z);
  o.scale.setScalar(r);
  o.userData.keep = true;
  o.castShadow = false;
  parent.add(o);
  return o;
}
// 爆發粒子：由原點向外（dir 方向）不斷噴；update(t, k)：k = 力度（0 = 收埋）
export function burst(parent, n, { color = 0xffa040, size = 0.08, reach = 1, dir = [0, 1, 0], spread = 1, gravity = 0, x = 0, y = 0, z = 0, rate = 1.2, seed = 1 } = {}) {
  const pos = new Float32Array(n * 3);
  const D = new THREE.Vector3(...dir).normalize();
  const seeds = Array.from({ length: n }, (_, i) => {
    const v = new THREE.Vector3(hs(i * 3 + seed) - 0.5, hs(i * 3 + 2 + seed) - 0.5, hs(i * 3 + 3 + seed) - 0.5).normalize().multiplyScalar(spread).add(D).normalize();
    return { v, s: 0.6 + hs(i * 5 + seed) * 0.8, o: hs(i * 7 + seed) };
  });
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color, size, map: dotTex(), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geom, pm);
  pts.position.set(x, y, z);
  pts.frustumCulled = false;
  pts.visible = false;
  parent.add(pts);
  const update = (t, k) => {
    pts.visible = k > 0.02;
    if (!pts.visible) return;
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const u = (s.o + t * rate * s.s) % 1;
      const d = u * reach * s.s;
      pos[i * 3] = s.v.x * d;
      pos[i * 3 + 1] = s.v.y * d - gravity * u * u;
      pos[i * 3 + 2] = s.v.z * d;
    }
    geom.attributes.position.needsUpdate = true;
    pm.opacity = Math.min(1, k);
  };
  return { pts, update, mat: pm };
}
// 環繞粒子（光環／旋風）：繞 y 軸轉，h = 高度
export function orbit(parent, n, { color = 0xffffff, size = 0.06, r = 1, h = 1, y0 = 0, speed = 1, rise = 0.3, x = 0, z = 0 } = {}) {
  const pos = new Float32Array(n * 3);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color, size, map: dotTex(), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geom, pm);
  pts.position.set(x, 0, z);
  pts.frustumCulled = false;
  parent.add(pts);
  const update = (t, k, rMul = 1) => {
    pts.visible = k > 0.02;
    if (!pts.visible) return;
    for (let i = 0; i < n; i++) {
      const a = hs(i) * PI * 2 + t * speed * (0.6 + hs(i + 4) * 0.8);
      const u = (hs(i + 2) + t * rise * (0.5 + hs(i + 6))) % 1;
      const rr = r * rMul * (0.55 + hs(i + 8) * 0.45);
      pos[i * 3] = Math.cos(a) * rr;
      pos[i * 3 + 1] = y0 + u * h;
      pos[i * 3 + 2] = Math.sin(a) * rr;
    }
    geom.attributes.position.needsUpdate = true;
    pm.opacity = Math.min(1, k);
  };
  update(0, 1);
  return { pts, update, mat: pm };
}
// 火舌（加色錐，三層）：update(t, k)
export function flame(parent, { h = 0.5, r = 0.12, colors = [0xff3d00, 0xff9100, 0xffe082], x = 0, y = 0, z = 0 } = {}) {
  const g = piv(parent, x, y, z);
  const geom = cache(`flm${r}|${h}`, () => {
    const geo = new THREE.ConeGeometry(r, h, 10, 5, true);
    geo.translate(0, h / 2, 0);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const yy = p.getY(k) / h;
      p.setX(k, p.getX(k) * (1 - yy * 0.25) + Math.sin(yy * 5) * r * 0.3 * yy);
    }
    geo.computeVertexNormals();
    return geo;
  });
  const ms = colors.map((c, i) => {
    const o = add(g, geom, addMat(c, 0.75 - i * 0.08));
    o.userData.keep = true;
    o.castShadow = false;
    return o;
  });
  return {
    g,
    update(t, k = 1) {
      g.visible = k > 0.02;
      ms.forEach((o, i) => {
        const f = 1 + Math.sin(t * (13 + i * 5) + i) * 0.14 + Math.sin(t * 29 + i * 2) * 0.07;
        const s = (1 - i * 0.28) * k;
        o.scale.set(s, s * f * (1 + i * 0.12), s);
        o.rotation.y = t * (2 + i) * (i % 2 ? -1 : 1);
      });
    },
  };
}
// 光柱（直上）：set(k, t)
export function beam(parent, color, { r = 0.15, h = 4, x = 0, y = 0, z = 0 } = {}) {
  const m = addMat(color, 0);
  const o = add(parent, cache(`beam${r}|${h}`, () => {
    const g = new THREE.CylinderGeometry(r * 0.6, r, h, 12, 1, true);
    g.translate(0, h / 2, 0);
    return g;
  }), m, x, y, z);
  o.userData.keep = true;
  o.castShadow = false;
  o.visible = false;
  return {
    o,
    set(k, t = 0) {
      o.visible = k > 0.02;
      m.opacity = k * (0.55 + Math.sin(t * 30) * 0.1);
      o.scale.set(0.6 + k * 0.4, Math.max(0.01, k), 0.6 + k * 0.4);
    },
  };
}

// ---------- 腳 ----------
// 四腳行路；legs[i] = { hip, knee, ankle }，次序 FL FR BL BR
export function walkLegs(legs, t, moving, spd, amp, jk = 0, { knee = 0.9, crouch = 0 } = {}) {
  legs.forEach((l, i) => {
    const front = i < 2;
    const ph = i === 0 || i === 3 ? 0 : PI;
    const sw = Math.sin(t * spd + ph) * amp * moving;
    const lift = Math.max(0, Math.cos(t * spd + ph)) * moving;
    l.hip.rotation.set(sw + jk * (front ? -0.9 : 0.9) + (front ? -crouch * 0.4 : crouch * 0.6), 0, 0);
    if (front) l.knee.rotation.set(-lift * knee + jk * 1.2 + crouch * 0.5, 0, 0);
    else l.knee.rotation.set(lift * knee * 0.9 - jk * 0.8 - crouch * 1.0, 0, 0);
    if (l.ankle) l.ankle.rotation.set(front ? lift * 0.6 - crouch * 0.1 : -lift * 0.5 + jk * 0.6 + crouch * 0.5, 0, 0);
  });
}
const clawGeo = (pw) => cache(`claw${pw}`, () => new THREE.ConeGeometry(pw * 0.08, pw * 0.35, 5).rotateX(-PI / 2 - 0.4));
// 一隻腳：hip 喺 parent 嘅 (x, y, z)，腳底喺 parent y = 0
// o: { back, r:[大腿, 膝, 踝], paw:[闊, 高, 長], col(q, c), mat, pawMat, claws, clawMat, thighBulk, hoof }
export function leg(parent, x, y, z, o) {
  const H = y;
  const [r0, r1, r2] = o.r;
  const [pw, ph, pl] = o.paw;
  const m = o.mat ?? vmat(0.9);
  const hip = piv(parent, x, y, z);
  const col = o.col;
  // 上色用「地面座標」y（q.y + 嗰節嘅高度）
  const put = (p, g, mm = m, yo = 0) => add(p, col && mm.vertexColors ? paint(g, (q, c) => col(q.set(q.x, q.y + yo, q.z), c)) : g, mm);
  let knee, ankle, pawY, pawZ, ankleH;
  if (o.back) {
    const a = H * 0.4, b = H * 0.36, cH = H - a - b - ph;
    const kz = -a * 0.32, az = b * 0.42;
    put(hip, tubeR([[0, r0 * 0.3, 0.02], [0, -a * 0.5, kz * 0.6], [0, -a, kz]], (u) => mix(r0, r1, u), { seg: 8, radial: 9 }), m, H);
    if (o.thighBulk) put(hip, sculpt(ell(r0 * 0.95, a * 0.5, r0 * 1.15, 0, -a * 0.22, kz * 0.2 + 0.01), { seg: [12, 8] }), m, H);
    knee = piv(hip, 0, -a, kz);
    put(knee, tubeR([[0, 0, 0], [0, -b * 0.5, az * 0.5], [0, -b, az]], (u) => mix(r1, r2 * 1.05, u), { seg: 6, radial: 8 }), m, H - a);
    ankle = piv(knee, 0, -b, az);
    pawZ = -az * 0.25 - kz * 0.1;
    put(ankle, tubeR([[0, 0, 0], [0, -cH, pawZ]], (u) => mix(r2, r2 * 0.9, u), { seg: 4, radial: 8 }), m, H - a - b);
    pawY = -cH;
    ankleH = H - a - b;
  } else {
    const a = H * 0.5, b = H * 0.42, cH = H - a - b - ph;
    put(hip, tubeR([[0, r0 * 0.4, -0.01], [0, -a * 0.5, 0.01], [0, -a, 0.03]], (u) => mix(r0, r1, u) * (1 + 0.25 * Math.sin(u * PI)), { seg: 8, radial: 9 }), m, H);
    knee = piv(hip, 0, -a, 0.03);
    put(knee, tubeR([[0, 0, 0], [0, -b, -0.01]], (u) => mix(r1, r2, u), { seg: 5, radial: 8 }), m, H - a);
    ankle = piv(knee, 0, -b, -0.01);
    pawZ = -0.02;
    put(ankle, tubeR([[0, 0, 0], [0, -cH, pawZ]], r2, { seg: 3, radial: 8 }), m, H - a - b);
    pawY = -cH;
    ankleH = H - a - b;
  }
  if (o.hoof) {
    // 蹄：車床形（上窄下闊）+ 蹄冠
    add(ankle, cache(`hoof${pw}|${ph}`, () => new THREE.CylinderGeometry(pw * 0.36, pw * 0.5, ph, 10).translate(0, -ph / 2, 0)), o.pawMat ?? flatMat(0x2a2420, 0.4), 0, pawY, pawZ);
  } else {
    const ag = sculpt(ell(pw * 0.5, ph * 0.55, pl * 0.5, 0, -ph * 0.45, -pl * 0.18), { seg: [12, 8] });
    put(ankle, ag, o.pawMat ?? m, ankleH + pawY).position.set(0, pawY, pawZ);
    if (o.claws) for (const k of [-1, 0, 1]) add(ankle, clawGeo(pw), o.clawMat ?? flatMat(0x15110e, 0.4), k * pw * 0.28, pawY - ph * 0.75, pawZ - pl * 0.62);
  }
  return { hip, knee, ankle };
}
// 彎嘅角／尖牙：沿 pts 由粗 r0 變尖
export function horn(pts, r0, { r1 = 0.002, seg = 12, radial = 8, sx = 1, sy = 1 } = {}) {
  return tubeR(pts, (u) => mix(r0, r1, Math.pow(u, 0.8)), { seg, radial, closeEnds: false, sx, sy });
}

// 關鍵格插值：table = [[u, a, b, c...], ...]，回傳 smooth 插值後嘅 [a, b, c...]
export function keys(u, table) {
  if (u <= table[0][0]) return table[0].slice(1);
  for (let i = 1; i < table.length; i++) {
    if (u <= table[i][0]) {
      const A = table[i - 1], B = table[i];
      const k = sm((u - A[0]) / (B[0] - A[0]));
      return A.slice(1).map((v, j) => v + (B[j + 1] - v) * k);
    }
  }
  return table[table.length - 1].slice(1);
}
// 頭骨：闊 w、高 h、深 d；snout = 口鼻伸幾長、snoutY = 口鼻高低（-1..1）、brow = 眉骨、cheek = 腮闊、flat = 頭頂扁
export function skullFn({ w, h, d, snout = 0.1, snoutW = 0.45, snoutH = 0.35, snoutY = -0.35, brow = 0.03, cheek = 0.15, flat = 0.15, jowl = 0 }) {
  return (p, out) => {
    let x = (p.x * w) / 2, y = (p.y * h) / 2, z = (p.z * d) / 2;
    const front = clamp01(-p.z);
    const mz = gauss((p.x * p.x) / (snoutW * snoutW) + ((p.y - snoutY) * (p.y - snoutY)) / (snoutH * snoutH), 1);
    z -= mz * Math.pow(front, 1.2) * snout;
    y -= mz * front * snout * 0.15;
    const br = gauss((p.y - 0.3) * (p.y - 0.3), 0.18) * front * front * clamp01(Math.abs(p.x) * 3);
    z -= br * brow;
    y += br * brow * 0.4;
    x *= 1 + cheek * gauss((p.y + 0.15) * (p.y + 0.15), 0.45) * (1 - front * 0.5);
    if (p.y > 0) y *= 1 - flat * p.y;
    if (jowl) y -= jowl * gauss((p.y + 0.8) ** 2, 0.4) * clamp01(-p.z + 0.3);
    out.set(x, y, z);
  };
}

// ---------- 四腳獸 v2（雕出嚟嘅身 + 三節腳）----------
// o: { H 肩高, len 身長, prof [[u, 半闊, 半高, y偏移]...]（u 0 = 胸、1 = 臀）, col 毛色, fur 毛雜訊, flat,
//      legR:[大腿,膝,踝]（前）, legRB（後）, paw:[闊,高,長], pawB, legCol(q,c), claws, hoof, legMat, pawMat,
//      hipX, frontZ, backZ, neck:{ up, fwd, r0, r1 }, skull:{...skullFn}, headMat, walk, stride }
export function quadBeast(o) {
  const g = new THREE.Group();
  const root = piv(g);
  const H = o.H, len = o.len;
  const by = o.by ?? H + 0.02;
  const body = piv(root, 0, by, 0);
  const furM = o.mat ?? vmat(0.9, 0, !!o.flat);
  const bodyGeo = sculpt(chainFn(torsoFn(len, (u) => keys(u, o.prof), { blunt: o.blunt ?? 0.35 }), furry(o.fur ?? 0.03, o.furFreq ?? 8)), { seg: o.seg ?? [36, 22], col: o.col });
  const bodyMesh = add(body, bodyGeo, furM);
  const legs = [];
  const hx = o.hipX ?? 0.1;
  const fz = o.frontZ ?? -len * 0.3, bz = o.backZ ?? len * 0.32;
  [[-1, fz, 0], [1, fz, 0], [-1, bz, 1], [1, bz, 1]].forEach(([s, z, back]) => {
    legs.push(leg(root, s * (back ? (o.hipXB ?? hx) : hx), H, z, {
      back: !!back,
      r: back ? (o.legRB ?? o.legR) : o.legR,
      paw: back ? (o.pawB ?? o.paw) : o.paw,
      col: o.legCol, mat: o.legMat ?? furM, pawMat: o.pawMat, claws: o.claws, clawMat: o.clawMat, thighBulk: back && o.thighBulk, hoof: o.hoof,
    }));
  });
  const nk = o.neck ?? { up: 0.2, fwd: 0.1, r0: 0.1, r1: 0.08 };
  const nry = keys(0.05, o.prof)[1];
  const neck = piv(root, 0, by + nry * (nk.y ?? 0.35), -len / 2 + (nk.back ?? 0.08));
  const np = nk.pts ?? [[0, -0.02, 0.06], [0, nk.up * 0.55, -nk.fwd * 0.45], [0, nk.up, -nk.fwd]];
  const neckGeo = tubeR(np, (u) => mix(nk.r0, nk.r1, u), { seg: 10, radial: 12, sx: nk.sx ?? 1 });
  add(neck, paint(neckGeo, o.neckCol ?? ((q, c) => o.col(q.clone().normalize(), q, c))), furM);
  const head = piv(neck, 0, nk.up, -nk.fwd);
  const headGeo = sculpt(chainFn(skullFn(o.skull), furry(o.headFur ?? 0.012, 10)), { seg: [28, 20], col: o.headCol ?? o.col });
  add(head, headGeo, o.headMat ?? furM);
  const p = { g, root, body, bodyMesh, bodyGeo, legs, neck, head, headGeo, eyes: [], anims: [], tail: [], by, H, len, blinkOff: hs(len * 99) * 3, furM, walk: o.walk ?? 8, stride: o.stride ?? 0.5, crouch: 0, shut: 0 };
  p.headZ = (x, y) => surfaceZ(headGeo, x, y);
  g.userData.animate = (t, moving = 0, info) => {
    const jk = info && typeof info === 'object' && info.jumpK >= 0 ? Math.sin(Math.min(1, info.jumpK) * PI) : info === 'jump' || info === 'air' ? 1 : 0;
    p.crouch = 0;
    p.shut = 0;
    root.position.set(0, Math.abs(Math.cos(t * p.walk)) * 0.04 * moving * H, 0);
    root.rotation.set(0, 0, 0);
    body.rotation.set(Math.sin(t * p.walk * 2) * 0.02 * moving, 0, Math.sin(t * p.walk) * 0.02 * moving);
    bodyMesh.scale.set(1 + Math.sin(t * 1.7) * 0.015, 1 + Math.sin(t * 1.7) * 0.02, 1);
    neck.rotation.set(-jk * 0.2 + Math.sin(t * p.walk * 2) * 0.04 * moving, Math.sin(t * 0.55) * 0.25 * (1 - moving), 0);
    head.rotation.set(Math.sin(t * 0.8) * 0.04, Math.sin(t * 0.4 + 1) * 0.15 * (1 - moving), Math.sin(t * 0.5) * 0.05 * (1 - moving));
    p.tail.forEach((s, i) => s.rotation.set((s.userData.rx ?? 0) - jk * 0.15, Math.sin(t * (moving ? 7 : 1.8) - i * 0.6) * (moving ? 0.12 : 0.18), 0));
    for (const f of p.anims) f(t, moving, info, jk);
    walkLegs(legs, t, moving, p.walk, p.stride, jk, { crouch: p.crouch });
    if (p.after) p.after(t, moving, info, jk);
    blinkEyes(p.eyes, t, p.blinkOff, p.shut);
  };
  return p;
}
// 一條尾：n 節轉軸串住；make(seg, i) 砌嗰節，回傳 [dx, dy, dz] = 下一節由邊度開始
export function tailChain(parent, n, x0, y0, z0, make) {
  const segs = [];
  let cur = piv(parent, x0, y0, z0);
  for (let i = 0; i < n; i++) {
    const off = make(cur, i);
    segs.push(cur);
    if (i < n - 1) cur = piv(cur, off[0], off[1], off[2]);
  }
  return segs;
}
// 繞 (y = yb, z = zb) 呢條橫軸轉 θ（θ > 0 = 前面抬高）
export function pitchAbout(root, zb, yb, th) {
  const c = Math.cos(th), s = Math.sin(th);
  root.rotation.x += th;
  root.position.y += yb - yb * c + zb * s;
  root.position.z += zb - yb * s - zb * c;
}
