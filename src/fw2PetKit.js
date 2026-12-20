// 🐉 Issue #41 Frostway v2：寵物 v2 工具箱（Clockwork Toyworks + Gumdrop Grove 共用）
// 小朋友：「all of the new pets ... is bad」「i dont want cute」→ 型、有細節、發光窄眼、有特效
// 呢個檔自己一套（唔 import xmasPetsToy.js，免得循環 import）：
//   形狀：orb（高解像度波波）、latheY（車床形）、bone／strut（膠囊骨）、crystal（六角水晶）、plate（擠出片）、ring
//   物料：brass()／steel()／ironSeam(glow)／lacquer(color)／porcelain()／candyGlass(color)／gummy(color)／choc()／glow(c,k)
//   特效：fx(parent, n, {...}) 一個 Points（每粒有大細 + 透明度）→ steam()／burst()／swirl()／sparkle()
//         shock(parent, color, {vertical}) 擴散光圈、halo(parent, r, color) 地面光環
//   面：glare(head, dx, y, z, w, h, color) 兩隻眼一齊一個轉軸（眨眼 = scale.y），連發光暈
//   腳：leg(parent, x, y, z, {...}) → { hip, knee }；gait4(legs, t, moving, ...) 對角步
//   完成：finish(g, { move, gait, dur, height, fidgets }) 焊埋 + 量高度
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
export const TAU = PI * 2;

// ---------- 基本 ----------
const geoCache = new Map();
export const geo = (key, make) => {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
};
const matCache = new Map();
export const cmat = (key, make) => {
  let m = matCache.get(key);
  if (!m) matCache.set(key, (m = make()));
  return m;
};
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
export const glow = (c, k = 1.6, o = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.35, ...o });
export function mesh(parent, geometry, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geometry, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}
export function pv(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}
// 會郁嘅轉軸（焊嘢時唔會焊過佢）
export function ap(parent, x = 0, y = 0, z = 0) {
  const p = pv(parent, x, y, z);
  p.userData.anim = true;
  return p;
}
const rot = (o, rx = 0, ry = 0, rz = 0) => (o.rotation.set(rx, ry, rz), o);
export { rot };

// ---------- 形狀 ----------
const hiBall = new THREE.SphereGeometry(1, 26, 18);
const loBall = new THREE.SphereGeometry(1, 12, 8);
export function orb(p, sx, sy, sz, m, x = 0, y = 0, z = 0, lo = false) {
  const o = mesh(p, lo || Math.max(sx, sy, sz) < 0.08 ? loBall : hiBall, m, x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
}
// 車床形（沿 y 轉）：pts = [[r, y], ...] 由下至上
export function latheGeo(key, pts, seg = 22) {
  return geo(`lt${key}|${seg}`, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), seg));
}
export function latheY(p, key, pts, m, x = 0, y = 0, z = 0, seg = 22) {
  return mesh(p, latheGeo(key, pts, seg), m, x, y, z);
}
// 膠囊骨（由 0 向下，長 len）：r0 頂、r1 底
export function boneGeo(r0, r1, len, seg = 10) {
  return geo(`bn${r0.toFixed(3)}|${r1.toFixed(3)}|${len.toFixed(3)}|${seg}`, () => {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * (PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.0001, r1 * Math.sin(a)), -len - r1 * Math.cos(a)));
    }
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * (PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.0001, r0 * Math.cos(a)), r0 * Math.sin(a)));
    }
    return new THREE.LatheGeometry(pts, seg);
  });
}
export function bone(p, r0, r1, len, m, x = 0, y = 0, z = 0) {
  return mesh(p, boneGeo(r0, r1, len), m, x, y, z);
}
// 兩點之間嘅骨
const _d = new THREE.Vector3();
const _down = new THREE.Vector3(0, -1, 0);
export function strut(p, a, b, r0, r1, m) {
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _d.length();
  const o = mesh(p, boneGeo(r0, r1, len), m, a[0], a[1], a[2]);
  o.quaternion.setFromUnitVectors(_down, _d.normalize());
  return o;
}
// 六角水晶（底喺 0、尖喺 y = 1；半徑 1）
const crystalG = (() => {
  const g = new THREE.LatheGeometry([[0, 0], [0.75, 0.04], [1, 0.16], [0.92, 0.72], [0, 1]].map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), 6).toNonIndexed();
  g.computeVertexNormals();
  return g;
})();
export function crystal(p, r, h, m, x = 0, y = 0, z = 0, rx = 0, rz = 0, ry = 0) {
  const o = mesh(p, crystalG, m, x, y, z);
  o.scale.set(r, h, r);
  o.rotation.set(rx, ry, rz);
  return o;
}
// 一揸水晶（向 dir 方向散開）
export function cluster(p, n, r, h, m, x, y, z, { seed = 1, spread = 0.6, tilt = 0, yaw = 0 } = {}) {
  const c = pv(p, x, y, z);
  c.rotation.set(tilt, yaw, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + hsh(seed + i) * 0.7;
    const k = i === 0 ? 0 : spread * (0.5 + hsh(seed + i * 3) * 0.5);
    const s = i === 0 ? 1 : 0.45 + hsh(seed + i * 7) * 0.4;
    crystal(c, r * s, h * s, m, Math.cos(a) * r * 0.8 * (i ? 1 : 0), 0, Math.sin(a) * r * 0.8 * (i ? 1 : 0), Math.sin(a) * k, -Math.cos(a) * k);
  }
  return c;
}
// 擠出片：pts 喺 xy（形狀），厚度沿 z；plane 'flat' = 打橫（形狀 y → -z）、'side' = 直企 yz（形狀 x → -z）
export function plateGeo(key, pts, depth, bevel = 0.01, smooth = false) {
  return geo(`pl${key}|${depth}|${bevel}`, () => {
    const s = new THREE.Shape();
    const v = pts.map(([a, b]) => new THREE.Vector2(a, b));
    s.moveTo(v[0].x, v[0].y);
    if (smooth) s.splineThru([...v.slice(1), v[0]]);
    else v.slice(1).forEach((q) => s.lineTo(q.x, q.y));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}
export function plate(p, key, pts, depth, m, x = 0, y = 0, z = 0, { plane = 'front', bevel = 0.01, smooth = false } = {}) {
  const o = mesh(p, plateGeo(key, pts, depth, bevel, smooth), m, x, y, z);
  if (plane === 'side') o.rotation.y = PI / 2;
  else if (plane === 'flat') o.rotation.x = -PI / 2;
  return o;
}
export function ring(p, r, t, m, x = 0, y = 0, z = 0, arc = TAU, seg = 28) {
  return mesh(p, geo(`rg${r}|${t}|${arc}|${seg}`, () => new THREE.TorusGeometry(r, t, 8, seg, arc)), m, x, y, z);
}
export function cyl(p, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 14) {
  return mesh(p, geo(`cy${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, x, y, z);
}
export function cone(p, r, h, m, x = 0, y = 0, z = 0, seg = 8) {
  return mesh(p, geo(`co${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), m, x, y, z);
}
export function bx(p, w, h, d, m, x = 0, y = 0, z = 0) {
  return mesh(p, geo(`bx${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), m, x, y, z);
}
// 管（沿幾點）：r 可以係 [r0, r1] 由粗變幼
const V3 = (a) => (a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]));
export function tube(p, pts, r, m, { seg = 20, radial = 8 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V3));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const [r0, r1] = Array.isArray(r) ? r : [r, r];
  const pos = g.attributes.position;
  const P = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, P);
    const rr = r0 + (r1 - r0) * (i / seg);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(P).multiplyScalar(rr).add(P);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return mesh(p, g, m);
}
// 齒輪（xy 平面，厚沿 z）
export function cogGeo(r, teeth = 12, depth = 0.06, hole = 0.35, spokes = 0) {
  return geo(`cog${r}|${teeth}|${depth}|${hole}|${spokes}`, () => {
    const s = new THREE.Shape();
    const ri = r * 0.82;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * TAU;
      const w = TAU / teeth;
      const pts = [[ri, a], [r, a + w * 0.18], [r, a + w * 0.42], [ri, a + w * 0.6]];
      pts.forEach(([rr, aa], j) => (i === 0 && j === 0 ? s.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr) : s.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr)));
    }
    s.closePath();
    if (spokes) {
      // 輻條之間挖窿
      for (let i = 0; i < spokes; i++) {
        const a0 = (i / spokes) * TAU + 0.18;
        const a1 = ((i + 1) / spokes) * TAU - 0.18;
        const h = new THREE.Path();
        h.absarc(0, 0, ri * 0.78, a0, a1, false);
        h.absarc(0, 0, r * 0.3, a1, a0, true);
        s.holes.push(h);
      }
    } else if (hole > 0) {
      const h = new THREE.Path();
      h.absarc(0, 0, r * hole, 0, TAU, true);
      s.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.25, bevelSize: r * 0.02, bevelSegments: 1, curveSegments: 10 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}
export function cog(parent, r, m, x = 0, y = 0, z = 0, { teeth = 12, depth = 0.06, hole = 0.35, spokes = 4, hub = null } = {}) {
  const p = ap(parent, x, y, z);
  mesh(p, cogGeo(r, teeth, depth, hole, spokes), m);
  if (hub) {
    rot(cyl(p, r * 0.26, r * 0.26, depth * 1.8, hub, 0, 0, 0, 12), PI / 2);
  }
  return p;
}

// ---------- 紋理 ----------
export function canvasTex(size, draw, { repeat = null } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}
export const hsh = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
function rnd(seed) {
  let s = seed;
  return () => hsh((s += 1.618));
}
// 金色花紋（捲捲）：畫喺 ctx 上
function filigree(x, S, col, seed, n = 10, lw = 3) {
  const r = rnd(seed);
  x.strokeStyle = col;
  x.lineWidth = lw;
  x.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const cx = r() * S;
    const cy = r() * S;
    const R = S * (0.05 + r() * 0.06);
    const dir = r() > 0.5 ? 1 : -1;
    x.beginPath();
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * PI * 3.2 * dir;
      const rr = R * (1 - k / 48);
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (k) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.stroke();
    // 尾巴
    x.beginPath();
    x.moveTo(cx + R, cy);
    x.quadraticCurveTo(cx + R * 2, cy + R * dir * 1.4, cx + R * 3, cy + R * 0.3 * dir);
    x.stroke();
  }
}
function brushed(x, S, a = 0.08, seed = 3) {
  const r = rnd(seed);
  for (let i = 0; i < S * 1.5; i++) {
    x.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`;
    x.fillRect(0, r() * S, S, 1 + r() * 1.5);
  }
}
function rivets(x, S, col, rows, cols, rad, off = 0) {
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const px = ((i + 0.5) / cols) * S;
    const py = ((j + 0.5) / rows) * S + off;
    x.fillStyle = 'rgba(0,0,0,0.45)';
    x.beginPath();
    x.arc(px + 1, py + 1.5, rad, 0, TAU);
    x.fill();
    x.fillStyle = col;
    x.beginPath();
    x.arc(px, py, rad, 0, TAU);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.7)';
    x.beginPath();
    x.arc(px - rad * 0.3, py - rad * 0.35, rad * 0.35, 0, TAU);
    x.fill();
  }
}
// 刻線（凹落去：深色 + 下面一條光線）
function engrave(x, S, lines, a = 0.5) {
  for (const [x0, y0, x1, y1] of lines) {
    x.strokeStyle = `rgba(0,0,0,${a})`;
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(x0 * S, y0 * S);
    x.lineTo(x1 * S, y1 * S);
    x.stroke();
    x.strokeStyle = `rgba(255,240,200,${a * 0.5})`;
    x.lineWidth = 1.5;
    x.beginPath();
    x.moveTo(x0 * S + 1, y0 * S + 2.5);
    x.lineTo(x1 * S + 1, y1 * S + 2.5);
    x.stroke();
  }
}
const GRID = (n) => {
  const L = [];
  for (let i = 1; i < n; i++) L.push([0, i / n, 1, i / n], [i / n, 0, i / n, 1]);
  return L;
};
// 🟨 黃銅：拉絲 + 刻線格 + 鉚釘 + 少少花紋
export function brass(tint = 0xd9a441, key = '') {
  return cmat(`brass${tint}${key}`, () => {
    const map = canvasTex(256, (x, S) => {
      const gr = x.createLinearGradient(0, 0, S, S);
      gr.addColorStop(0, '#fff1c8');
      gr.addColorStop(0.5, '#e8d2a0');
      gr.addColorStop(1, '#fff6dc');
      x.fillStyle = gr;
      x.fillRect(0, 0, S, S);
      brushed(x, S, 0.12, 5);
      engrave(x, S, GRID(2), 0.35);
      filigree(x, S, 'rgba(120,70,10,0.35)', 9, 6, 2);
      rivets(x, S, '#f7e1a6', 4, 4, 3.2, -S / 8 + 6);
    }, { repeat: [2, 2] });
    return new THREE.MeshStandardMaterial({ color: tint, map, metalness: 0.55, roughness: 0.32, emissive: tint, emissiveIntensity: 0.08 });
  });
}
// 🔩 鋼（深灰藍、拉絲、鉚釘）
export function steel(tint = 0x8794a3) {
  return cmat(`steel${tint}`, () => {
    const map = canvasTex(256, (x, S) => {
      x.fillStyle = '#e8edf2';
      x.fillRect(0, 0, S, S);
      brushed(x, S, 0.16, 11);
      engrave(x, S, [[0, 0.5, 1, 0.5], [0.5, 0, 0.5, 1]], 0.4);
      rivets(x, S, '#ffffff', 2, 2, 4, 0);
    }, { repeat: [2, 2] });
    return new THREE.MeshStandardMaterial({ color: tint, map, metalness: 0.6, roughness: 0.3 });
  });
}
// 🔥 鐵板 + 發光縫（爐火由罅隙透出嚟）：mat.emissiveIntensity 可以郁
export function ironSeam(glowC = 0xff6d00, base = 0x3b3f46, key = '') {
  return cmat(`iron${glowC}${base}${key}`, () => {
    const lines = [[0, 0.33, 1, 0.33], [0, 0.72, 1, 0.72], [0.3, 0, 0.3, 0.33], [0.75, 0, 0.75, 0.33], [0.55, 0.33, 0.55, 0.72], [0.12, 0.33, 0.12, 0.72], [0.4, 0.72, 0.4, 1], [0.9, 0.72, 0.9, 1]];
    const map = canvasTex(256, (x, S) => {
      x.fillStyle = '#c9ccd2';
      x.fillRect(0, 0, S, S);
      brushed(x, S, 0.14, 17);
      x.strokeStyle = '#1a1a1a';
      x.lineWidth = 5;
      for (const [a, b, c, d] of lines) {
        x.beginPath();
        x.moveTo(a * S, b * S);
        x.lineTo(c * S, d * S);
        x.stroke();
      }
      rivets(x, S, '#e0e0e0', 3, 6, 2.6, -S / 6 + 8);
    }, { repeat: [2, 2] });
    const em = canvasTex(256, (x, S) => {
      x.fillStyle = '#000';
      x.fillRect(0, 0, S, S);
      x.strokeStyle = '#fff';
      x.shadowColor = '#fff';
      x.shadowBlur = 6;
      x.lineWidth = 2.5;
      for (const [a, b, c, d] of lines) {
        x.beginPath();
        x.moveTo(a * S, b * S);
        x.lineTo(c * S, d * S);
        x.stroke();
      }
    }, { repeat: [2, 2] });
    return new THREE.MeshStandardMaterial({ color: base, map, metalness: 0.5, roughness: 0.42, emissive: glowC, emissiveMap: em, emissiveIntensity: 1.6 });
  });
}
// 🎨 漆面 + 金花紋（花紋自己少少發光）
export function lacquer(color = 0xb71c1c, gold = '#ffcf5a', key = '') {
  return cmat(`lac${color}${gold}${key}`, () => {
    const map = canvasTex(256, (x, S) => {
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, S, S);
      const gr = x.createLinearGradient(0, 0, 0, S);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(1, 'rgba(0,0,0,0.25)');
      x.fillStyle = gr;
      x.fillRect(0, 0, S, S);
      x.fillStyle = gold;
      x.fillRect(0, 0, S, 5);
      x.fillRect(0, S - 5, S, 5);
      filigree(x, S, gold, 21, 7, 3);
    }, { repeat: [2, 2] });
    const em = canvasTex(256, (x, S) => {
      x.fillStyle = '#000';
      x.fillRect(0, 0, S, S);
      x.fillStyle = '#fff';
      x.fillRect(0, 0, S, 5);
      x.fillRect(0, S - 5, S, 5);
      filigree(x, S, '#fff', 21, 7, 3);
    }, { repeat: [2, 2] });
    return new THREE.MeshStandardMaterial({ color, map, roughness: 0.16, metalness: 0.15, emissive: 0xffb300, emissiveMap: em, emissiveIntensity: 0.35 });
  });
}
// 🏺 瓷（白 + 金花紋）
export function porcelain(tint = 0xf6f2ea, key = '') {
  return cmat(`porc${tint}${key}`, () => {
    const map = canvasTex(256, (x, S) => {
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, S, S);
      filigree(x, S, '#d4a017', 33, 5, 2.5);
      filigree(x, S, '#3f6fd6', 41, 4, 1.6);
    }, { repeat: [2, 2] });
    return new THREE.MeshStandardMaterial({ color: tint, map, roughness: 0.12, metalness: 0.05 });
  });
}
// 🍬 硬糖玻璃（半透明 + 自己發少少光）
export function candyGlass(color, { op = 0.62, k = 0.35, key = '' } = {}) {
  return cmat(`cg${color}${op}${k}${key}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.06, metalness: 0.1, transparent: true, opacity: op, emissive: color, emissiveIntensity: k }));
}
// 🧊 糖水晶（平面反光）
export function sugarCrystal(color, k = 0.6) {
  return cmat(`sc${color}${k}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.2, flatShading: true, emissive: color, emissiveIntensity: k }));
}
// 🧸 啫喱（半透明 + 糖霜點點）
export function gummy(color, { op = 0.58, k = 0.25 } = {}) {
  return cmat(`gm${color}${op}${k}`, () => {
    const map = canvasTex(128, (x, S) => {
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, S, S);
      const r = rnd(77);
      for (let i = 0; i < 260; i++) {
        x.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`;
        x.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
      }
      const gr = x.createRadialGradient(S * 0.3, S * 0.3, 2, S * 0.5, S * 0.5, S * 0.7);
      gr.addColorStop(0, 'rgba(255,255,255,0.0)');
      gr.addColorStop(1, 'rgba(0,0,0,0.15)');
      x.fillStyle = gr;
      x.fillRect(0, 0, S, S);
    }, { repeat: [2, 2] });
    return new THREE.MeshStandardMaterial({ color, map, roughness: 0.08, transparent: true, opacity: op, emissive: color, emissiveIntensity: k });
  });
}
// 🍫 朱古力板（一格格，有坑邊）
export function choc(color = 0x4e2a17, key = '') {
  return cmat(`choc${color}${key}`, () => {
    const map = canvasTex(256, (x, S) => {
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, S, S);
      const n = 4;
      const c = S / n;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const px = i * c;
        const py = j * c;
        x.fillStyle = 'rgba(0,0,0,0.35)';
        x.fillRect(px, py, c, 6);
        x.fillRect(px, py, 6, c);
        x.fillStyle = 'rgba(255,230,200,0.35)';
        x.fillRect(px + 6, py + c - 7, c - 6, 4);
        x.fillRect(px + c - 7, py + 6, 4, c - 6);
        x.fillStyle = 'rgba(255,255,255,0.12)';
        x.fillRect(px + 14, py + 14, c - 28, c - 28);
      }
    }, { repeat: [2, 2] });
    return new THREE.MeshStandardMaterial({ color, map, roughness: 0.32, metalness: 0.05 });
  });
}
// 🍭 斜紋（糖柺杖／焦糖角）
export function stripes(a, b, key = '', { glowK = 0.2, n = 6 } = {}) {
  return cmat(`str${a}${b}${key}`, () => {
    const map = canvasTex(128, (x, S) => {
      x.fillStyle = a;
      x.fillRect(0, 0, S, S);
      x.fillStyle = b;
      for (let i = -n; i < n * 2; i++) {
        x.beginPath();
        x.moveTo(i * (S / n), 0);
        x.lineTo(i * (S / n) + S / n / 2, 0);
        x.lineTo(i * (S / n) + S / n / 2 + S, S);
        x.lineTo(i * (S / n) + S, S);
        x.fill();
      }
    }, { repeat: [1, 3] });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.14, metalness: 0.1, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glowK });
  });
}

// ---------- 特效：一個 Points，每粒有大細 + 透明度 ----------
const FX_VS = `
attribute float aSize; attribute float aAlpha; varying float vA;
void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float sc = length(modelMatrix[0].xyz);
  gl_PointSize = aSize * sc * (520.0 / max(0.1, -mv.z)); gl_Position = projectionMatrix * mv; }`;
const FX_FS = `
uniform vec3 uColor; uniform float uSoft; varying float vA;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(uSoft, 1.0, d)) * vA;
  if (a < 0.01) discard; gl_FragColor = vec4(uColor * (1.0 + (1.0 - d) * 0.6), a); }`;
export function fx(parent, n, { color = 0xffffff, additive = true, soft = 0.2 } = {}) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const alpha = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uSoft: { value: soft } },
    vertexShader: FX_VS,
    fragmentShader: FX_FS,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.userData.keep = true;
  parent.add(pts);
  return {
    pts,
    n,
    set(i, x, y, z, s, a) {
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      size[i] = s;
      alpha[i] = a;
    },
    flush() {
      g.attributes.position.needsUpdate = true;
      g.attributes.aSize.needsUpdate = true;
      g.attributes.aAlpha.needsUpdate = true;
    },
    color: m.uniforms.uColor.value,
  };
}
// 💨 蒸氣／煙：由 (x,y,z) 向 dir 噴，越飄越大越淡；回傳 (t, k)
export function steam(parent, x, y, z, { n = 10, color = 0xf2f5f8, size = 0.22, reach = 1.0, spread = 0.25, dir = [0, 1, 0], speed = 0.7, additive = false, grow = 2.2, alpha = 0.6 } = {}) {
  const F = fx(parent, n, { color, additive, soft: 0.05 });
  const d = new THREE.Vector3(...dir).normalize();
  return (t, k = 1) => {
    for (let i = 0; i < n; i++) {
      const u = (t * speed + i / n + hsh(i) * 0.3) % 1;
      const j = hsh(i * 3 + 1) - 0.5;
      const j2 = hsh(i * 5 + 2) - 0.5;
      const sp = spread * u;
      F.set(i, x + d.x * u * reach + j * sp * 2, y + d.y * u * reach + j2 * sp, z + d.z * u * reach + j2 * sp * 2,
        size * (0.4 + u * grow), k * alpha * (1 - u) * Math.min(1, u * 8));
    }
    F.flush();
  };
}
// 💥 爆開：n 粒由中心向外飛（k = 0 → 1 進度）；回傳 (k, t)
export function burst(parent, n, { color = 0xffd54f, size = 0.12, r = 1.5, x = 0, y = 0.5, z = 0, up = 0.6, gravity = 1.2, additive = true } = {}) {
  const F = fx(parent, n, { color, additive });
  const dirs = Array.from({ length: n }, (_, i) => {
    const a = hsh(i + 1) * TAU;
    const e = (hsh(i + 9) - 0.2) * up;
    const s = 0.5 + hsh(i + 5) * 0.5;
    return [Math.cos(a) * s, e + 0.3, Math.sin(a) * s];
  });
  return (k) => {
    for (let i = 0; i < n; i++) {
      const [dx, dy, dz] = dirs[i];
      const e = 1 - (1 - k) * (1 - k);
      const a = k <= 0 || k >= 1 ? 0 : Math.sin(Math.min(1, k * 1.3) * PI) * (1 - k * 0.5);
      F.set(i, x + dx * r * e, y + dy * r * e - gravity * k * k, z + dz * r * e, size * (1 - k * 0.5), a);
    }
    F.flush();
  };
}
// ✨ 繞圈閃粉（idle 魔法感）：回傳 (t, k)
export function swirl(parent, n, { color = 0xffd54f, size = 0.08, r = 1, h = 1.5, y0 = 0, speed = 0.3, spin = 0.8, additive = true, fall = false } = {}) {
  const F = fx(parent, n, { color, additive });
  return (t, k = 1) => {
    for (let i = 0; i < n; i++) {
      let u = (hsh(i + 7) + t * speed * (0.6 + hsh(i + 3) * 0.8)) % 1;
      if (fall) u = 1 - u;
      const a = hsh(i + 1) * TAU + t * spin * (0.6 + hsh(i + 3) * 0.8);
      const rr = r * (0.3 + 0.7 * Math.sqrt(hsh(i + 11)));
      const tw = 0.5 + 0.5 * Math.sin(t * 6 + i * 1.7);
      F.set(i, Math.cos(a) * rr, y0 + u * h, Math.sin(a) * rr, size * (0.6 + tw * 0.6), k * Math.sin(u * PI) * (0.5 + tw * 0.5));
    }
    F.flush();
  };
}
// 擴散光圈（地上；vertical = 直企面向 -z）：回傳 (k, r)
export function shock(parent, color, { vertical = false, y = 0.05, z = 0, width = 0.8 } = {}) {
  const m = new THREE.Mesh(geo(`shk${width}`, () => new THREE.RingGeometry(width, 1, 48)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  if (!vertical) m.rotation.x = -PI / 2;
  m.position.set(0, y, z);
  m.userData.keep = true;
  m.visible = false;
  parent.add(m);
  return (k, r) => {
    m.visible = k > 0.01;
    m.material.opacity = Math.min(1, k);
    m.scale.setScalar(Math.max(0.01, r));
  };
}
let _haloTex;
function haloTex() {
  if (!_haloTex) {
    _haloTex = canvasTex(64, (x) => {
      const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.3, 'rgba(255,255,255,0.5)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 64, 64);
    });
  }
  return _haloTex;
}
// 地面光環（平放）／發光暈（facing = 'z' 面向前）
export function halo(parent, r, color, opacity = 0.5, { facing = 'up', x = 0, y = 0.03, z = 0 } = {}) {
  const m = new THREE.Mesh(geo('haloPlane', () => new THREE.PlaneGeometry(2, 2)), new THREE.MeshBasicMaterial({ map: haloTex(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  if (facing === 'up') m.rotation.x = -PI / 2;
  else if (facing === 'z') m.rotation.y = PI;
  m.scale.setScalar(r);
  m.position.set(x, y, z);
  m.userData.keep = true;
  parent.add(m);
  return m;
}
// 魔法陣（地上；有刻度 + 符號環），回傳 mesh（rotation.z 轉）
export function sigil(parent, r, color, { opacity = 0.6, y = 0.04, teeth = false } = {}) {
  const tex = cmat(`sigil${teeth}`, () => canvasTex(256, (x, S) => {
    const c = S / 2;
    x.strokeStyle = '#fff';
    x.lineWidth = 4;
    x.beginPath();
    x.arc(c, c, c - 4, 0, TAU);
    x.stroke();
    x.lineWidth = 2;
    x.beginPath();
    x.arc(c, c, c - 22, 0, TAU);
    x.stroke();
    x.beginPath();
    x.arc(c, c, c * 0.45, 0, TAU);
    x.stroke();
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU;
      const l = i % 4 === 0 ? 16 : 7;
      x.beginPath();
      x.moveTo(c + Math.cos(a) * (c - 6), c + Math.sin(a) * (c - 6));
      x.lineTo(c + Math.cos(a) * (c - 6 - l), c + Math.sin(a) * (c - 6 - l));
      x.stroke();
    }
    if (teeth) {
      // 齒輪款
      x.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * TAU;
        const rr = i % 2 ? c * 0.62 : c * 0.7;
        x.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
      }
      x.stroke();
    } else {
      // 星形
      x.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i * 2 / 6) * TAU * 1.5;
        x.lineTo(c + Math.cos(a) * (c - 24), c + Math.sin(a) * (c - 24));
      }
      x.stroke();
    }
  }));
  const m = new THREE.Mesh(geo('haloPlane', () => new THREE.PlaneGeometry(2, 2)), new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.rotation.x = -PI / 2;
  m.scale.setScalar(r);
  m.position.y = y;
  m.userData.keep = true;
  parent.add(m);
  return m;
}

// ---------- 羽毛／刀片排 ----------
export const FEATHER2 = [[0, 0.035], [0.55, 0.05], [0.8, 0.02], [0.86, 0], [0.78, -0.03], [0.5, -0.045], [0, -0.03]];
export const FLAME = [[0, 0.04], [0.35, 0.07], [0.7, 0.05], [1, 0], [0.75, -0.02], [0.85, -0.07], [0.5, -0.06], [0.6, -0.1], [0.25, -0.06], [0, -0.04]];
// 一排羽毛（打橫 xz，向 side 方向伸出；i 越大越向後擺）
export function feathers(p, n, len, w, m, { fan = 0.9, z0 = 0, y = 0, step = 0.05, key = 'f', side = 1, start = 0, shape = FEATHER2, mats = null, shrink = 0.03 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = plate(p, `ft${key}${side}`, side > 0 ? shape : shape.map(([a, b]) => [-a, -b]), 0.02, mats ? mats[i % mats.length] : m, 0, y + i * 0.004, z0 + i * step, { plane: 'flat', bevel: 0.006 });
    f.scale.set(len * (1 - i * shrink), w / 0.09, 1);
    f.rotation.set(-PI / 2, 0, -side * (start + (i / Math.max(1, n - 1)) * fan));
    out.push(f);
  }
  return out;
}

// ---------- 面：窄窄發光嘅眼（兩隻一齊一個轉軸，眨眼 scale.y）----------
const SOCKET = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.7 });
export function glare(head, dx, y, z, w, h, color, { slant = 0.3, k = 2.6, halo: hk = 0.55, socket = SOCKET, pupil = false } = {}) {
  const E = ap(head, 0, y, z);
  const mat = glow(color, k);
  const hot = glow(0xffffff, k * 0.7);
  const hm = new THREE.MeshBasicMaterial({ map: haloTex(), color, transparent: true, opacity: hk, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const s of [-1, 1]) {
    const e = pv(E, s * dx, 0, 0);
    e.rotation.z = s * slant;
    orb(e, w * 1.35, h * 1.9, 0.03, socket, 0, 0, 0.01);
    orb(e, w, h, 0.03, mat, 0, 0, -0.008);
    if (pupil) orb(e, w * 0.18, h * 0.95, 0.02, socket, 0, 0, -0.03);
    else orb(e, w * 0.28, h * 0.4, 0.02, hot, s * w * 0.18, 0, -0.026);
    const hp = mesh(e, geo('haloPlane', () => new THREE.PlaneGeometry(2, 2)), hm, 0, 0, -0.04);
    hp.scale.set(w * 2.4, h * 4, 1);
    hp.castShadow = false;
  }
  return { eyes: [E], mat, base: k };
}
// 眨眼 + 光一閃一閃
export function eyeTick(E, t, off = 0, boost = 0) {
  const c = (t + off) % 4.7;
  const b = c < 0.14 ? 0.12 + (Math.abs(c - 0.07) / 0.07) * 0.88 : 1;
  for (const e of E.eyes) e.scale.y = b;
  E.mat.emissiveIntensity = E.base + 0.5 * Math.sin(t * 2.3 + off) + boost;
}

// ---------- 腳 ----------
// leg：hip（轉軸）→ 大腿骨 → knee（轉軸）→ 小腿骨 → foot(knee, y) 自己整腳掌
export function leg(parent, x, y, z, { up, low, r0, r1, r2, m, mLow = m, joint = null, foot = null, hip0 = 0, knee0 = 0 }) {
  const hip = ap(parent, x, y, z);
  bone(hip, r0, r1, up, m);
  const knee = ap(hip, 0, -up, 0);
  bone(knee, r1, r2, low, mLow);
  if (joint) orb(knee, r1 * 1.25, r1 * 1.25, r1 * 1.25, joint);
  if (foot) foot(knee, -low);
  hip.userData.r0 = hip0;
  knee.userData.r0 = knee0;
  hip.rotation.x = hip0;
  knee.rotation.x = knee0;
  return { hip, knee };
}
// 對角步：legs = [前左, 前右, 後左, 後右]
export function gait4(legs, t, moving, { speed = 7, amp = 0.45, lift = 0.7, still = 1 } = {}) {
  const ph = [0, PI, PI, 0];
  legs.forEach((L, i) => {
    const a = t * speed + ph[i];
    const back = i >= 2;
    L.hip.rotation.x = L.hip.userData.r0 + Math.sin(a) * amp * moving;
    const lf = Math.max(0, Math.cos(a)) * lift * moving;
    L.knee.rotation.x = L.knee.userData.r0 + (back ? lf * 0.8 : -lf);
  });
  void still;
}

// ---------- 焊埋（每個 ap 轉軸入面唔郁嘅 mesh 按物料焊做一件）----------
function bake(node) {
  const found = [];
  const walk = (o, m) => {
    for (const c of [...o.children]) {
      if (c.userData.anim) continue;
      c.updateMatrix();
      const cm = m.clone().multiply(c.matrix);
      if (c.isMesh) {
        if (!c.userData.keep && !c.children.length && !Array.isArray(c.material) && c.geometry.attributes.uv) found.push([c, cm]);
      } else if (!c.isPoints) walk(c, cm);
    }
  };
  walk(node, new THREE.Matrix4());
  if (found.length < 2) return;
  const buckets = new Map();
  for (const [c, m] of found) {
    if (!buckets.has(c.material.uuid)) buckets.set(c.material.uuid, { material: c.material, list: [] });
    const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.clearGroups();
    g.applyMatrix4(m);
    if (m.determinant() < 0) {
      // 反咗嘅（scale 負數）要倒轉三角形
      const p = g.attributes.position;
      const n = g.attributes.normal;
      const u = g.attributes.uv;
      for (let i = 0; i < p.count; i += 3) for (const a of [p, n, u]) {
        const s = a.itemSize;
        for (let j = 0; j < s; j++) {
          const t = a.array[(i + 1) * s + j];
          a.array[(i + 1) * s + j] = a.array[(i + 2) * s + j];
          a.array[(i + 2) * s + j] = t;
        }
      }
    }
    buckets.get(c.material.uuid).list.push(g);
    c.removeFromParent();
  }
  for (const { material: mat, list } of buckets.values()) {
    const o = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list), mat);
    o.castShadow = mat.blending !== THREE.AdditiveBlending && !(mat.transparent && mat.opacity < 0.5);
    o.receiveShadow = true;
    node.add(o);
  }
}
export function bakeAll(g) {
  const list = [g];
  g.traverse((o) => o !== g && o.userData.anim && list.push(o));
  list.forEach(bake);
}
// 完成：叫一次 animate（擺好姿勢）→ 焊埋 → 量高度
export function finish(g, { move = 'walk', gait, fidgets, dur = 3.4, height } = {}) {
  const ud = g.userData;
  ud.signature = true;
  ud.move = move;
  if (gait) ud.gait = gait;
  if (fidgets) ud.fidgets = fidgets;
  ud.specialDur = dur;
  ud.animate?.(0, 0, null);
  bakeAll(g);
  if (height) ud.height = height;
  else {
    g.updateMatrixWorld(true);
    const b = new THREE.Box3();
    g.traverse((o) => {
      if (!o.isMesh || !o.visible || o.userData.keep) return;
      b.expandByObject(o, false);
    });
    ud.height = +Math.max(0.3, b.max.y).toFixed(2);
  }
  return g;
}
