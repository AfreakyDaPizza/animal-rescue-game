// 🪖 Issue #41：Biome 11 Clockwork Toyworks 嘅 6 隻發條玩具寵物（寵物號碼 13）
//   🪲 Tin Beetle（Common）：紅色鐵皮甲蟲 + 黃波點 + 背脊銅發條匙；簽名「Wind-up Zoom」：上鏈 → 原地打轉衝前衝後
//   🐧 Marching Penguin（Rare）：玩具樂隊企鵝：紅制服、金鈕、白交叉帶、高帽（shako）+ 白羽毛、肚前大鼓；簽名「Drum Roll」：狂打鼓
//   🐢 Gearback Tortoise（Epic）：龜殼係一個鐘（時針分針會行）+ 兩邊齒輪轉 + 頭頂銅眼鏡；簽名「Clockwork Spin」：縮埋入殼原地轉，指針狂轉
//   🦢 Music Box Swan（Legendary）：瓷白天鵝、金皇冠、粉紅芭蕾裙；簽名「Pirouette」：腳底升起音樂盒舞台，踮腳轉圈，音符飄
//   🐴 Rocking Stallion（Mythic）：油彩斑點木馬 + 彎彎搖椅底、紅鞍、金色毛冷馬鬃；簽名「Rocking Gallop」：狂搖 → 企起嘶叫
//   🦁 Gearmane Lion（Eternal）：大銅獅，鬃毛係兩層會轉嘅齒輪，心口發光時鐘，背脊兩支煙囱；簽名「Steam Roar」：張大口吼 + 噴蒸氣
// 全部面向 -z、腳喺 y=0；userData.animate(t, moving, info)、height、move、signature
// 下面嘅小工具（物料、形狀、焊埋、粒子、齒輪）都 export 俾 xmasPetsCandy.js 用（一樣嘅寫法，唔使抄兩次）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, pivot, ball, material, slab } from './modelKit.js';
import { liveEyes, blink, sig, sp, bump, jumpK, smooth, puffs } from './petKit39.js';

const PI = Math.PI;
export const GOLD = 0xffc93c;
export const BLUSH = 0xff8fa3;
const NOSE = 0x2a1a14;

// ---------- 物料 ----------
export const glowMat = (c, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.35, ...extra });
export const metal = (c, extra = {}) => material(c, { metalness: 0.7, roughness: 0.28, ...extra });
export const glossy = (c) => material(c, { roughness: 0.15 });
export const fluffy = (c) => material(c, { roughness: 0.95 });
export const asMat = (m) => (m?.isMaterial ? m : material(m));

// ---------- 形狀（共用 geometry）----------
const geoCache = new Map();
export const geo = (key, make) => {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
};
export function mesh(parent, geometry, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geometry, asMat(m));
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}
export const mbox = (p, w, h, d, m, x = 0, y = 0, z = 0, round = 0.25) => {
  const o = box(p, w, h, d, 0xffffff, x, y, z, round);
  o.material = asMat(m);
  return o;
};
const lowBall = new THREE.SphereGeometry(1, 10, 7);
export const bl = (p, sx, sy, sz, m, x = 0, y = 0, z = 0) => {
  const o = ball(p, sx, sy, sz, 0, x, y, z, asMat(m));
  if (Math.max(sx, sy, sz) < 0.1) o.geometry = lowBall;
  return o;
};
export const cone = (p, r, h, m, x = 0, y = 0, z = 0, seg = 12) => mesh(p, geo(`co${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), m, x, y, z);
export const cyl = (p, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 16) => mesh(p, geo(`cy${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, x, y, z);
export const torus = (p, r, t, m, x = 0, y = 0, z = 0, arc = PI * 2) =>
  mesh(p, geo(`to${r}|${t}|${arc}`, () => (r < 0.12 ? new THREE.TorusGeometry(r, t, 6, 14, arc) : new THREE.TorusGeometry(r, t, 8, 24, arc))), m, x, y, z);
const V = (a) => (a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]));
export function tube(p, pts, r, m, { seg = 24, radial = 6, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V), closed);
  const o = mesh(p, new THREE.TubeGeometry(curve, seg, r, radial, closed), m);
  o.userData.curve = curve;
  return o;
}
// 由粗變幼嘅管（頸、尾、角）
export function taper(p, pts, r0, r1, m, seg = 20, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const pos = g.attributes.position;
  const P = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, P);
    const r = r0 + (r1 - r0) * (i / seg);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(P).multiplyScalar(r).add(P);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  const o = mesh(p, g, m);
  o.userData.curve = curve;
  return o;
}
// 會郁嘅轉軸（bake 唔會焊落上一層）
export function ap(parent, x = 0, y = 0, z = 0) {
  const p = pivot(parent, x, y, z);
  p.userData.anim = true;
  return p;
}
// 焊埋：每個 ap 轉軸入面唔郁嘅 mesh 按物料焊做一件（userData.keep 嘅唔焊）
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
    buckets.get(c.material.uuid).list.push(g);
    c.removeFromParent();
  }
  for (const { material: mat, list } of buckets.values()) {
    const o = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list), mat);
    o.castShadow = true;
    o.receiveShadow = true;
    node.add(o);
  }
}
export function bakeAll(g) {
  const list = [g];
  g.traverse((o) => o !== g && o.userData.anim && list.push(o));
  list.forEach(bake);
}

// ---------- 紋理 ----------
export function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let _dot;
function dotTex() {
  if (!_dot) {
    _dot = canvasTex(32, (x) => {
      const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.8)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 32, 32);
    });
  }
  return _dot;
}
export const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
// 粒子：mode 'rise'（向上飄）／'fall'（跌落）；colors = 每粒唔同色（彩虹糖）
export function particles(parent, n, { color = 0xffffff, colors = null, size = 0.1, r = 1, h = 1.5, y0 = 0, speed = 0.35, swirl = 0.8, mode = 'rise', z0 = 0 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: hash(i + 1) * PI * 2, k: hash(i + 7), s: 0.6 + hash(i + 3) * 0.8, rr: 0.25 + 0.75 * Math.sqrt(hash(i + 11)) }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (colors) {
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      c.set(colors[i % colors.length]);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const pm = new THREE.PointsMaterial({ color: colors ? 0xffffff : color, vertexColors: !!colors, size, map: dotTex(), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, pm);
  pts.frustumCulled = false;
  parent.add(pts);
  const update = (t, k = 1) => {
    pm.opacity = 0.95 * k;
    pts.visible = k > 0.01;
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      let u = (s.k + t * speed * s.s) % 1;
      if (mode === 'fall') u = 1 - u;
      const a = s.a + t * swirl * s.s;
      pos[i * 3] = Math.cos(a) * r * s.rr;
      pos[i * 3 + 1] = y0 + u * h;
      pos[i * 3 + 2] = z0 + Math.sin(a) * r * s.rr;
    }
    g.attributes.position.needsUpdate = true;
  };
  update(0);
  return update;
}
let _ringTex;
export function glowRing(parent, r, color, opacity = 0.5) {
  if (!_ringTex) {
    _ringTex = canvasTex(64, (x) => {
      const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 64, 64);
    });
  }
  const m = new THREE.Mesh(geo('ringPlane', () => new THREE.PlaneGeometry(2, 2)), new THREE.MeshBasicMaterial({ map: _ringTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -PI / 2;
  m.scale.setScalar(r);
  m.position.y = 0.03;
  m.userData.keep = true;
  parent.add(m);
  return m;
}
// 衝擊波圈（地上擴散嘅光環，簽名動作用）
export function shockRing(parent, color) {
  const m = new THREE.Mesh(geo('shockRing', () => new THREE.RingGeometry(0.85, 1, 40)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  m.rotation.x = -PI / 2;
  m.position.y = 0.05;
  m.userData.keep = true;
  m.visible = false;
  parent.add(m);
  return (k, r) => {
    m.visible = k > 0.01;
    m.material.opacity = k;
    m.scale.setScalar(Math.max(0.01, r));
  };
}

// ---------- 面：窄窄發光嘅眼（小朋友：「i dont want cute」→ 唔要大眼、面珠、笑口）----------
// fierceEyes(head, dx, y, z, w, h, color)：z = 面嘅表面；每隻眼 = 深色眼窩 + 發光眼 + 眉骨（斜，似嬲）；回傳 { eyes, mat }
const EYE_SOCKET = material(0x111111, { roughness: 0.6 });
export function fierceEyes(head, dx, y, z, w = 0.1, h = 0.04, color = 0xffb300, { slant = 0.28, brow = null, k = 2.2, browW = 1.5 } = {}) {
  const mat = glowMat(color, k);
  const eyes = [-1, 1].map((s) => {
    const e = ap(head, s * dx, y, z);
    e.rotation.z = s * slant;
    bl(e, w * 1.3, h * 1.7, 0.03, EYE_SOCKET, 0, 0, 0.012);
    bl(e, w, h, 0.03, mat, 0, 0, -0.006);
    bl(e, w * 0.35, h * 0.55, 0.02, glowMat(0xffffff, k * 0.8), s * w * 0.15, 0, -0.022);
    if (brow) mbox(e, w * 2.4 * browW / 1.5, h * 1.1, 0.06, brow, 0, h * 1.6, 0.0, 0.3);
    return e;
  });
  return { eyes, mat };
}
// 眨眼（慢慢）+ 發光一閃一閃
export function eyeLife(E, t, off = 0, base = 2.2) {
  const c = (t + off) % 5.1;
  const b = c < 0.12 ? 0.15 + (Math.abs(c - 0.06) / 0.06) * 0.85 : 1;
  for (const e of E.eyes) e.scale.y = b;
  E.mat.emissiveIntensity = base + 0.5 * Math.sin(t * 2.3 + off);
}

// ---------- 舊嘅可愛面（唔再用，留俾其他人）----------
export function blush(head, dx, y, z, s = 1) {
  for (const k of [-1, 1]) bl(head, 0.075 * s, 0.045 * s, 0.02, material(BLUSH, { roughness: 0.8 }), k * dx, y, z);
}
// 笑口（向下彎嘅半圈）
export function smile(head, y, z, s = 1, col = NOSE) {
  const m = torus(head, 0.045 * s, 0.012 * s, col, 0, y, z, PI);
  m.rotation.z = PI;
  return m;
}
export function walkLegs(legs, t, moving, speed = 7, amp = 0.5) {
  const sw = Math.sin(t * speed) * amp * moving;
  legs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw));
}

// ---------- 齒輪 ----------
// gearGeo：喺 xy 平面嘅齒輪（厚度沿 z），r = 外半徑
export function gearGeo(r, teeth = 10, depth = 0.08, hole = 0.3) {
  return geo(`gear${r}|${teeth}|${depth}|${hole}`, () => {
    const s = new THREE.Shape();
    const ri = r * 0.8;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * PI * 2;
      const w = (PI * 2) / teeth;
      const pts = [[ri, a], [r, a + w * 0.15], [r, a + w * 0.45], [ri, a + w * 0.6]];
      pts.forEach(([rr, aa], j) => (i === 0 && j === 0 ? s.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr) : s.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr)));
    }
    s.closePath();
    if (hole > 0) {
      const h = new THREE.Path();
      h.absarc(0, 0, r * hole, 0, PI * 2, true);
      s.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.2, bevelSize: r * 0.02, bevelSegments: 1, curveSegments: 12 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}
// gear(parent)：回傳一個轉軸（rotation.z 轉），齒輪面向 z；中間有個軸心粒
export function gear(parent, r, m, x, y, z, { teeth = 10, depth = 0.08, hole = 0.3, hub = true, hubMat } = {}) {
  const p = ap(parent, x, y, z);
  mesh(p, gearGeo(r, teeth, depth, hole), m);
  if (hub) cyl(p, r * 0.22, r * 0.22, depth * 1.6, hubMat || m, 0, 0, 0, 10).rotation.x = PI / 2;
  return p;
}

// ---------- 鐘面紋理 ----------
const clockTexs = new Map();
export function clockTex(bg = '#fff6df', ink = '#5d3a1a', roman = false) {
  const key = bg + ink + roman;
  if (!clockTexs.has(key)) {
    clockTexs.set(key, canvasTex(256, (x) => {
      x.fillStyle = bg;
      x.beginPath();
      x.arc(128, 128, 126, 0, PI * 2);
      x.fill();
      x.strokeStyle = ink;
      x.lineWidth = 6;
      x.beginPath();
      x.arc(128, 128, 116, 0, PI * 2);
      x.stroke();
      x.fillStyle = ink;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * PI * 2;
        const big = i % 5 === 0;
        x.save();
        x.translate(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104);
        x.rotate(a);
        x.fillRect(big ? -4 : -1.5, big ? -10 : -5, big ? 8 : 3, big ? 20 : 10);
        x.restore();
      }
      x.font = 'bold 34px serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      const nums = roman ? ['XII', 'III', 'VI', 'IX'] : ['12', '3', '6', '9'];
      nums.forEach((n, i) => {
        const a = (i / 4) * PI * 2;
        x.fillText(n, 128 + Math.sin(a) * 74, 128 - Math.cos(a) * 74);
      });
    }));
  }
  return clockTexs.get(key);
}
// 鐘面（圓片面向 +y）+ 兩支指針（回傳 { hour, minute } 轉軸，rotation.y 轉）
export function clockFace(parent, r, x, y, z, { mat, hand = 0x3e2410, glow = 0 } = {}) {
  const p = pivot(parent, x, y, z);
  const face = mesh(p, geo(`clk${r}`, () => new THREE.CircleGeometry(r, 32)), mat || new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.4, emissive: glow ? 0xffffff : 0, emissiveMap: glow ? clockTex() : null, emissiveIntensity: glow }));
  face.rotation.x = -PI / 2;
  const hm = metal(hand, { roughness: 0.4 });
  const hour = ap(p, 0, 0.015, 0);
  mbox(hour, r * 0.09, 0.02, r * 0.5, hm, 0, 0, -r * 0.22, 0.3);
  const minute = ap(p, 0, 0.03, 0);
  mbox(minute, r * 0.06, 0.02, r * 0.78, hm, 0, 0, -r * 0.36, 0.3);
  bl(p, r * 0.08, 0.03, r * 0.08, metal(GOLD), 0, 0.04, 0);
  return { p, face, hour, minute };
}

// 音符（八分音符）：回傳轉軸
export function note(parent, s, m) {
  const p = ap(parent);
  bl(p, 0.09 * s, 0.065 * s, 0.04 * s, m, 0, 0, 0).rotation.z = 0.35;
  mbox(p, 0.025 * s, 0.32 * s, 0.025 * s, m, 0.075 * s, 0.16 * s, 0, 0.3);
  mbox(p, 0.12 * s, 0.035 * s, 0.025 * s, m, 0.12 * s, 0.29 * s, 0, 0.3).rotation.z = -0.5;
  return p;
}

// =================================================================
// 🪲 Tin Beetle（Common）
function tinBeetle() {
  const g = new THREE.Group();
  const root = ap(g);
  const TIN = metal(0xb71c1c, { metalness: 0.6, roughness: 0.25 });
  const DARK = metal(0x37474f, { metalness: 0.5, roughness: 0.35 });
  const YEL = metal(0xffd54f, { metalness: 0.4, roughness: 0.3 });
  const BRASS = metal(0xd4a24c);
  const body = pivot(root, 0, 0.3, 0.05);
  bl(body, 0.33, 0.25, 0.4, TIN, 0, 0.02, 0);
  mbox(body, 0.6, 0.14, 0.74, DARK, 0, -0.08, 0, 0.4);
  // 中間金坑（兩邊翼殼分界）+ 兩邊金間條 + 鉚釘
  const seam = [];
  for (let i = 0; i <= 8; i++) {
    const a = -1.25 + (i / 8) * 2.5;
    seam.push([0, 0.02 + 0.262 * Math.cos(a), 0.41 * Math.sin(a)]);
  }
  tube(body, seam, 0.018, YEL, { seg: 20, radial: 5 });
  for (const s of [-1, 1]) {
    tube(body, seam.map(([, y, z]) => [s * 0.2, y * 0.82 + 0.0, z * 0.92]), 0.012, YEL, { seg: 20, radial: 4 });
    for (const z of [-0.2, 0.05, 0.28]) bl(body, 0.022, 0.022, 0.022, YEL, s * 0.3, -0.04, z);
  }
  // 胸甲 + 向前嘅短角
  mbox(body, 0.5, 0.2, 0.18, DARK, 0, 0.06, -0.36, 0.35);
  const ph = cone(body, 0.05, 0.22, YEL, 0, 0.16, -0.48, 6);
  ph.rotation.x = -1.2;
  // 頭（楔形）+ 犀角 + 大顎
  const head = ap(root, 0, 0.28, -0.44);
  mbox(head, 0.36, 0.22, 0.24, DARK, 0, 0, 0, 0.3);
  mbox(head, 0.28, 0.12, 0.12, DARK, 0, -0.04, -0.14, 0.3);
  taper(head, [[0, 0.06, -0.12], [0, 0.18, -0.26], [0, 0.36, -0.27], [0, 0.46, -0.16]], 0.055, 0.012, BRASS, 14, 8);
  for (const s of [-1, 1]) {
    const m = taper(head, [[s * 0.1, -0.06, -0.14], [s * 0.13, -0.07, -0.26], [s * 0.04, -0.07, -0.34]], 0.03, 0.008, BRASS, 8, 6);
    void m;
  }
  const E = fierceEyes(head, 0.13, 0.04, -0.121, 0.055, 0.022, 0x76ff03, { slant: 0.3, brow: DARK });
  const ants = [-1, 1].map((s) => {
    const a = ap(head, s * 0.13, 0.08, -0.05);
    a.rotation.z = -s * 0.7;
    a.rotation.x = -0.3;
    cyl(a, 0.01, 0.01, 0.16, DARK, 0, 0.08, 0, 5);
    const tip = cyl(a, 0.008, 0.008, 0.12, DARK, 0, 0.18, -0.05, 5);
    tip.rotation.x = -1.0;
    bl(a, 0.022, 0.03, 0.022, YEL, 0, 0.21, -0.1);
    return a;
  });
  // 6 隻腳
  const legs = [];
  for (const s of [-1, 1]) for (const z of [-0.2, 0.05, 0.28]) {
    const l = ap(root, s * 0.27, 0.2, z);
    const inner = pivot(l);
    inner.rotation.z = s * 0.7;
    cyl(inner, 0.025, 0.02, 0.26, DARK, 0, -0.13, 0, 6);
    cone(inner, 0.025, 0.07, YEL, 0, -0.29, 0, 5).rotation.x = PI;
    legs.push(l);
  }
  // 🔑 背脊發條匙（向後上斜，沿匙柄轉）
  const keyBase = pivot(body, 0, 0.18, 0.3);
  keyBase.rotation.x = -0.9;
  const key = ap(keyBase);
  cyl(key, 0.025, 0.025, 0.2, BRASS, 0, 0, 0.1, 8).rotation.x = PI / 2;
  for (const s of [-1, 1]) {
    const loop = torus(key, 0.075, 0.025, BRASS, s * 0.08, 0, 0.24);
    loop.rotation.x = PI / 2;
    loop.scale.set(1, 1, 1);
  }
  bl(key, 0.04, 0.04, 0.04, BRASS, 0, 0, 0.21);
  const zoom = shockRing(g, 0xffd54f);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    legs.forEach((l, i) => {
      const ph = (i % 2 === (i < 3 ? 0 : 1) ? 0 : PI);
      l.rotation.x = Math.sin(t * 16 + ph) * 0.5 * moving + jk * (i % 3 === 0 ? 0.6 : -0.3);
      l.rotation.z = Math.cos(t * 16 + ph) * 0.15 * moving;
    });
    key.rotation.z = t * (1.2 + moving * 4);
    ants.forEach((a, i) => (a.rotation.x = Math.sin(t * 3 + i) * 0.2 - jk * 0.4));
    head.rotation.y = Math.sin(t * 0.8) * 0.2 * (1 - moving);
    root.position.y = Math.abs(Math.sin(t * 16)) * 0.015 * moving;
    // 🔑 Wind-up Zoom：頭 30% 上鏈（震震）→ 原地轉 3 個圈、衝前衝後 → 停低
    if (k >= 0) {
      const wind = bump(k, 0.0, 0.32);
      const go = smooth((k - 0.28) / 0.6);
      const zoomK = bump(k, 0.28, 0.95);
      key.rotation.z += wind * t * 14 + zoomK * t * 30;
      root.position.x = Math.sin(t * 60) * 0.012 * wind;
      root.rotation.y = go * PI * 6;
      root.position.z = -Math.sin(go * PI * 2) * 0.45 * zoomK;
      root.position.y += Math.abs(Math.sin(t * 40)) * 0.03 * zoomK;
      legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 40 + i) * 0.6 * zoomK + l.rotation.x * (1 - zoomK)));
      zoom(zoomK * 0.8, 0.5 + go * 0.6);
    } else zoom(0, 0);
    void s;
    eyeLife(E, t, 0.4);
  };
  g.userData.height = 0.75;
  g.userData.move = 'walk';
  g.userData.gait = 'walk';
  g.userData.signature = true;
  bakeAll(g);
  return g;
}

// =================================================================
// 🐧 Marching Penguin（Rare）
function marchingPenguin() {
  const g = new THREE.Group();
  const root = ap(g);
  const NAVY = material(0x22304f, { roughness: 0.5 });
  const RED = material(0xd32f2f, { roughness: 0.45 });
  const WH = material(0xfafafa, { roughness: 0.6 });
  const GOLDM = metal(GOLD, { roughness: 0.3 });
  const ORANGE = glossy(0xffa726);
  const body = ap(root, 0, 0.52, 0);
  bl(body, 0.31, 0.46, 0.3, RED, 0, 0, 0);
  bl(body, 0.2, 0.38, 0.1, WH, 0, -0.02, -0.235);
  // 燕尾（後面兩條尖尾）
  for (const s of [-1, 1]) {
    const tl = cone(body, 0.09, 0.4, RED, s * 0.1, -0.38, 0.22, 4);
    tl.rotation.x = PI - 0.35;
  }
  // 白交叉帶 + 金鈕 + 金肩章
  const sash = torus(body, 0.33, 0.025, GOLDM, 0, 0.02, 0);
  sash.rotation.set(PI / 2 - 0.1, 0.55, 0);
  sash.scale.set(1, 1.05, 1);
  for (const s of [-1, 1]) {
    const ep = pivot(body, s * 0.3, 0.24, -0.02);
    mbox(ep, 0.16, 0.05, 0.16, GOLDM, 0, 0, 0, 0.4);
    for (let i = -1; i <= 1; i++) cyl(ep, 0.012, 0.012, 0.06, GOLDM, i * 0.05, -0.05, -0.08, 5);
  }
  for (let i = 0; i < 3; i++) bl(body, 0.03, 0.03, 0.02, GOLDM, 0, 0.12 - i * 0.12, -0.345 + Math.abs(i - 1) * 0.01);
  const belt = torus(body, 0.27, 0.035, NAVY, 0, -0.26, 0); // 皮帶
  belt.rotation.x = PI / 2;
  mbox(body, 0.09, 0.07, 0.03, GOLDM, 0, -0.26, -0.29, 0.3);
  // 頭
  const head = ap(root, 0, 1.06, -0.02);
  bl(head, 0.24, 0.24, 0.25, NAVY, 0, 0, 0);
  // 皇帝企鵝嘅金色耳斑
  for (const s of [-1, 1]) {
    const ep = bl(head, 0.05, 0.12, 0.09, glowMat(0xffb300, 0.35), s * 0.2, -0.08, -0.02);
    ep.rotation.z = s * 0.3;
  }
  const E = fierceEyes(head, 0.095, 0.02, -0.215, 0.05, 0.018, 0x40c4ff, { slant: 0.32, brow: NAVY });
  const beak = cone(head, 0.045, 0.26, ORANGE, 0, -0.05, -0.32, 6);
  beak.rotation.x = -PI / 2 - 0.25;
  const beakL = cone(head, 0.03, 0.2, glossy(0x222222), 0, -0.08, -0.3, 6);
  beakL.rotation.x = -PI / 2 - 0.4;
  // 🎩 Shako 高帽
  const hat = ap(head, 0, 0.22, 0.01);
  hat.rotation.x = -0.08;
  cyl(hat, 0.2, 0.17, 0.36, NAVY, 0, 0.15, 0, 16);
  cyl(hat, 0.202, 0.202, 0.05, RED, 0, 0.32, 0, 16);
  torus(hat, 0.19, 0.02, GOLDM, 0, 0.0, 0).rotation.x = PI / 2;
  const visor = mbox(hat, 0.3, 0.025, 0.14, glossy(0x111111), 0, -0.01, -0.17, 0.3);
  visor.rotation.x = 0.25;
  const plate = slab(hat, [[0, 0.16], [0.05, 0.05], [0.12, 0.02], [0.06, -0.04], [0.08, -0.13], [0, -0.08], [-0.08, -0.13], [-0.06, -0.04], [-0.12, 0.02], [-0.05, 0.05]], 0.02, 0, { key: 'shakoStar', bevel: 0.01, smooth: false, extra: GOLDM });
  plate.position.set(0, 0.15, -0.2);
  plate.rotation.x = 0.1;
  const plume = ap(hat, 0, 0.36, 0);
  const pl = cone(plume, 0.06, 0.34, fluffy(0xffffff), 0, 0.17, 0.02, 8);
  pl.rotation.x = 0.15;
  bl(plume, 0.05, 0.05, 0.05, GOLDM, 0, 0.01, 0);
  // 🥁 大鼓（肚前）
  const drum = ap(root, 0, 0.42, -0.42);
  drum.rotation.x = -0.35;
  cyl(drum, 0.2, 0.2, 0.18, material(0x1e88e5, { roughness: 0.4 }), 0, 0, 0, 20);
  cyl(drum, 0.195, 0.195, 0.186, WH, 0, 0, 0, 20).scale.set(1.0, 1.0, 1.0);
  for (const y of [-0.09, 0.09]) torus(drum, 0.2, 0.02, GOLDM, 0, y, 0).rotation.x = PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const c = mbox(drum, 0.015, 0.2, 0.015, GOLDM, Math.cos(a) * 0.205, 0, Math.sin(a) * 0.205, 0.3);
    c.rotation.z = (i % 2 ? 1 : -1) * 0.45;
    c.rotation.y = -a;
  }
  // 鼓身藍色 + 頂白鼓皮：上面嗰個白 cyl 蓋住咗藍色，所以將藍色做闊少少
  drum.children[0].scale.set(1.04, 0.92, 1.04);
  // 翼（揸住鼓棍）
  const flips = [-1, 1].map((s) => {
    const f = ap(root, s * 0.32, 0.66, -0.04);
    f.rotation.z = s * 0.25;
    bl(f, 0.07, 0.24, 0.14, NAVY, 0, -0.18, 0);
    const stick = pivot(f, 0, -0.34, -0.06);
    stick.rotation.x = -1.2;
    stick.rotation.z = -s * 0.5;
    cyl(stick, 0.015, 0.015, 0.3, material(0xf5deb3), 0, 0.12, 0, 6);
    bl(stick, 0.035, 0.035, 0.035, WH, 0, 0.27, 0);
    return f;
  });
  // 腳
  const feet = [-1, 1].map((s) => {
    const f = ap(root, s * 0.13, 0.06, -0.08);
    mbox(f, 0.15, 0.06, 0.22, ORANGE, 0, -0.03, -0.04, 0.4);
    return f;
  });
  // 尾
  bl(root, 0.1, 0.06, 0.08, NAVY, 0, 0.18, 0.3);
  g.userData.animate = (t, moving, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const w = t * 8;
    root.rotation.set(0, 0, Math.sin(w) * 0.12 * moving);
    root.position.y = 0;
    feet.forEach((f, i) => {
      const ph = i ? PI : 0;
      f.position.y = 0.06 + Math.max(0, Math.sin(w + ph)) * 0.08 * moving + jk * 0.04;
      f.rotation.x = -Math.max(0, Math.sin(w + ph)) * 0.4 * moving;
    });
    // 企定：慢慢打拍子；行：步操擺手
    flips.forEach((f, i) => {
      const sgn = i ? 1 : -1;
      f.rotation.x = Math.max(0, Math.sin(t * 3 + i * PI)) * -0.35 * (1 - moving) + Math.sin(w + i * PI) * 0.35 * moving;
      f.rotation.z = sgn * (0.25 + jk * 0.8);
    });
    head.rotation.y = Math.sin(t * 0.9) * 0.2 * (1 - moving);
    head.rotation.z = Math.sin(t * 3) * 0.04;
    plume.rotation.x = Math.sin(t * 6) * 0.08 * (0.3 + moving);
    body.rotation.y = 0;
    // 🥁 Drum Roll：兩隻翼狂打鼓，帽頂羽毛彈，頭仰起，最後一下大力打
    if (k >= 0) {
      const roll = bump(k, 0.02, 0.85);
      const crash = bump(k, 0.8, 1);
      flips.forEach((f, i) => (f.rotation.x += (Math.sin(t * 45 + i * PI) * 0.45 - 0.45) * roll - crash * 0.9));
      drum.rotation.z = Math.sin(t * 45) * 0.04 * roll;
      plume.rotation.x += Math.sin(t * 30) * 0.3 * roll;
      head.rotation.x = -0.18 * roll;
      root.position.y = Math.abs(Math.sin(t * 22)) * 0.04 * roll + crash * 0.1;
      feet.forEach((f, i) => (f.position.y += Math.max(0, Math.sin(t * 11 + i * PI)) * 0.06 * roll));
    }
    void s;
    eyeLife(E, t, 1.1);
  };
  g.userData.height = 1.5;
  g.userData.move = 'walk';
  g.userData.gait = 'waddle';
  g.userData.signature = true;
  bakeAll(g);
  return g;
}

// =================================================================
// 🐢 Gearback Tortoise（Epic）
function gearbackTortoise() {
  const g = new THREE.Group();
  const root = ap(g);
  const SKIN = material(0x55704a, { roughness: 0.7 });
  const SKIN_D = material(0x3d5236, { roughness: 0.75 });
  const BRASS = metal(0xd4a24c);
  const COPPER = metal(0xc2673a);
  const BRONZE = metal(0x8d5b2a, { roughness: 0.4 });
  const shell = ap(root, 0, 0.5, 0.05);
  bl(shell, 0.8, 0.6, 0.95, BRASS, 0, 0, 0);
  mbox(shell, 1.62, 0.2, 1.9, BRONZE, 0, -0.06, 0, 0.45);
  // 殼邊一圈銅尖刺
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    if (Math.abs(Math.sin(a)) < 0.3 && Math.cos(a) > 0) continue;
    const sp = cone(shell, 0.07, 0.24, COPPER, Math.sin(a) * 0.9, -0.06, -Math.cos(a) * 1.05, 4);
    sp.rotation.set(-Math.cos(a) * PI / 2 * 0.9, 0, -Math.sin(a) * PI / 2 * 0.9);
  }
  // 殼面板塊坑（四條銅邊）
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4;
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const v = 0.45 + (j / 6) * 1.05;
      pts.push([Math.sin(a) * 0.8 * Math.sin(v), 0.6 * Math.cos(v), -Math.cos(a) * 0.95 * Math.sin(v)]);
    }
    tube(shell, pts, 0.025, COPPER, { seg: 12, radial: 4 });
  }
  // ⏰ 鐘面（殼頂）
  cyl(shell, 0.5, 0.56, 0.16, BRONZE, 0, 0.6, 0, 28);
  torus(shell, 0.5, 0.045, BRASS, 0, 0.68, 0).rotation.x = PI / 2;
  const faceMat = new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.4, emissive: 0xffffff, emissiveMap: clockTex(), emissiveIntensity: 0.15 });
  const clock = clockFace(shell, 0.48, 0, 0.685, 0, { mat: faceMat });
  // ⚙️ 兩邊齒輪
  const gears = [];
  for (const s of [-1, 1]) {
    const side = pivot(shell, s * 0.74, 0.12, 0);
    side.rotation.y = s * PI / 2;
    gears.push([gear(side, 0.26, COPPER, 0, 0.04, 0.02, { teeth: 10, hubMat: BRASS }), 1]);
    gears.push([gear(side, 0.16, BRASS, s * 0.34, 0.1, -0.02, { teeth: 8 }), -1.6]);
    gears.push([gear(side, 0.13, BRASS, -s * 0.3, 0.16, -0.06, { teeth: 7 }), -2]);
  }
  // 🏭 細煙囱
  cyl(shell, 0.06, 0.07, 0.3, BRONZE, 0.2, 0.55, 0.62, 10).rotation.x = 0.4;
  cyl(shell, 0.09, 0.07, 0.06, BRASS, 0.2, 0.69, 0.68, 10).rotation.x = 0.4;
  const steam = puffs(shell, 0.2, 0.74, 0.72, { color: 0x505050, n: 6, size: 0.1, reach: 0.9, spread: 0.2, name: 'steam' });
  steam.p = shell.children[shell.children.length - 1];
  shell.children[shell.children.length - 1].rotation.x = PI / 2 + 0.3;
  // 頭（頸 + 銅眼鏡）
  const neck = ap(root, 0, 0.68, -0.95);
  mbox(neck, 0.3, 0.28, 0.4, SKIN_D, 0, 0, 0.05, 0.45);
  const head = ap(neck, 0, 0.15, -0.3);
  mbox(head, 0.48, 0.38, 0.5, SKIN, 0, 0, 0, 0.3);
  // 鈎嘴（好似鱷龜）+ 銅頭盔 + 頭盔脊
  const bk = cone(head, 0.12, 0.26, BRONZE, 0, -0.06, -0.3, 4);
  bk.rotation.set(-PI / 2 - 0.5, PI / 4, 0);
  bk.scale.set(1.4, 1, 0.8);
  mbox(head, 0.52, 0.12, 0.46, BRASS, 0, 0.18, 0.02, 0.3);
  mbox(head, 0.06, 0.1, 0.44, COPPER, 0, 0.27, 0.02, 0.3);
  const E = fierceEyes(head, 0.15, 0.06, -0.251, 0.07, 0.026, 0xffea00, { slant: 0.3, brow: BRASS });
  // 腳
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.58, 0.42, sz * 0.58);
    mbox(l, 0.3, 0.42, 0.32, SKIN, 0, -0.2, 0, 0.45);
    mbox(l, 0.34, 0.08, 0.36, BRONZE, 0, -0.12, 0, 0.3);
    for (let i = -1; i <= 1; i++) cone(l, 0.035, 0.1, 0x2b2b2b, i * 0.09, -0.38, -0.18, 4).rotation.x = -PI / 2;
    return l;
  });
  const tail = ap(root, 0, 0.38, 0.95);
  cone(tail, 0.09, 0.22, SKIN_D, 0, 0, 0.08, 8).rotation.x = PI / 2;
  const ring = glowRing(g, 1.4, 0xffd54f, 0.0);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 5, 0.4);
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.5 : -0.5)));
    root.rotation.set(0, 0, Math.sin(t * 5) * 0.03 * moving);
    root.position.set(0, 0, 0);
    neck.position.z = -0.95;
    neck.scale.setScalar(1);
    head.rotation.y = Math.sin(t * 0.7) * 0.3 * (1 - moving);
    head.rotation.x = Math.sin(t * 5) * 0.05 * moving;
    tail.rotation.y = Math.sin(t * 4) * 0.4;
    clock.minute.rotation.y = -t * 0.8;
    clock.hour.rotation.y = -t * 0.07;
    gears.forEach(([gp, r]) => (gp.rotation.z = t * r * (0.6 + moving * 1.5)));
    legs.forEach((l) => (l.scale.setScalar(1)));
    let spin = 0;
    // ⚙️ Clockwork Spin：頭腳縮入殼 → 原地轉 2 個圈（指針狂轉、齒輪狂轉、鐘面發光、煙囱噴氣）→ 伸返出嚟
    if (k >= 0) {
      const tuck = smooth(k / 0.18) * (1 - smooth((k - 0.82) / 0.18));
      spin = smooth((k - 0.15) / 0.7);
      neck.position.z = -0.95 + tuck * 0.4;
      neck.scale.setScalar(1 - tuck * 0.25);
      legs.forEach((l) => l.scale.set(1, 1 - tuck * 0.6, 1));
      root.position.y = -tuck * 0.12 + Math.sin(spin * PI) * 0.15;
      root.rotation.y = spin * PI * 4;
      clock.minute.rotation.y -= tuck * t * 25;
      clock.hour.rotation.y -= tuck * t * 6;
      gears.forEach(([gp, r]) => (gp.rotation.z += t * r * 10 * tuck));
      faceMat.emissiveIntensity = 0.15 + tuck * 1.3;
      ring.material.opacity = tuck * 0.6;
      steam(t, tuck);
    } else {
      faceMat.emissiveIntensity = 0.15;
      ring.material.opacity = 0;
      steam(t, 0);
    }
    eyeLife(E, t, 2.2);
  };
  g.userData.height = 1.45;
  g.userData.move = 'walk';
  g.userData.fidgets = ['look', 'wiggle', 'sniff', 'look', 'stretch'];
  g.userData.signature = true;
  bakeAll(g);
  return g;
}

// =================================================================
// 🦢 Music Box Swan（Legendary）
function musicBoxSwan() {
  const g = new THREE.Group();
  const root = ap(g);
  const PORC = material(0xfffdf8, { roughness: 0.18 });
  const GOLDM = metal(GOLD, { roughness: 0.25, emissive: 0x6b4a00, emissiveIntensity: 0.4 });
  const PINK = material(0xf8bbd0, { roughness: 0.4 });
  const TUTU = new THREE.MeshStandardMaterial({ color: 0xff9ec7, roughness: 0.5, transparent: true, opacity: 0.75 });
  const GEM = glowMat(0xff4fa3, 1.4);
  const body = ap(root, 0, 0.72, 0.05);
  bl(body, 0.42, 0.36, 0.6, PORC, 0, 0, 0);
  // 尾羽向上翹
  for (let i = -1; i <= 1; i++) {
    const f = bl(body, 0.12, 0.08, 0.26, PORC, i * 0.12, 0.2, 0.55);
    f.rotation.x = 0.6;
    f.rotation.y = i * 0.3;
  }
  // 金色花紋腰帶 + 胸前寶石
  const band = torus(body, 0.4, 0.025, GOLDM, 0, -0.05, 0);
  band.rotation.x = PI / 2;
  band.scale.set(1.05, 1.5, 1);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    cone(body, 0.03, 0.09, GOLDM, Math.cos(a) * 0.42, -0.1, Math.sin(a) * 0.62, 4).rotation.x = PI;
  }
  const gm = cone(body, 0.06, 0.16, GEM, 0, 0.0, -0.6, 4);
  gm.scale.set(1, 1, 0.5);
  void TUTU;
  // 頸（S 形）+ 頭
  const neck = ap(root, 0, 0.82, -0.38);
  taper(neck, [[0, 0, 0], [0, 0.25, -0.18], [0, 0.55, -0.12], [0, 0.78, -0.18]], 0.13, 0.085, PORC, 18, 10);
  // 頸下金項圈
  const col = torus(neck, 0.15, 0.03, GOLDM, 0, 0.05, -0.02);
  col.rotation.x = PI / 2 - 0.5;
  const head = ap(neck, 0, 0.86, -0.2);
  bl(head, 0.13, 0.13, 0.19, PORC, 0, 0, 0);
  // 黑色面罩 + 長尖嘴
  bl(head, 0.11, 0.07, 0.1, glossy(0x161616), 0, -0.01, -0.13);
  const beak = cone(head, 0.05, 0.26, glossy(0xff7043), 0, -0.03, -0.3, 6);
  beak.rotation.x = -PI / 2 - 0.12;
  const E = fierceEyes(head, 0.07, 0.02, -0.195, 0.045, 0.016, 0xff4fd8, { slant: 0.35, brow: GOLDM, k: 2.8 });
  for (const e of E.eyes) e.rotation.y = (e.position.x > 0 ? -1 : 1) * 0.4;
  // 👑 細皇冠
  const crown = pivot(head, 0, 0.12, 0.02);
  crown.rotation.x = -0.2;
  cyl(crown, 0.08, 0.09, 0.04, GOLDM, 0, 0, 0, 12);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const h = i === 0 ? 0.2 : 0.12 - Math.abs(Math.sin(a / 2)) * 0.03;
    cone(crown, 0.02, h, GOLDM, Math.sin(a) * 0.08, 0.02 + h / 2, -Math.cos(a) * 0.08, 4);
  }
  bl(crown, 0.03, 0.045, 0.02, GEM, 0, 0.03, -0.09);
  // 翼：三片羽毛，金尖
  const FEATH = [[0, 0], [0.3, 0.13], [0.7, 0.13], [1.15, 0.02], [0.7, -0.06], [0.25, -0.09]];
  const wings = [-1, 1].map((s) => {
    const w = ap(root, s * 0.4, 0.8, -0.1);
    for (let i = 0; i < 4; i++) {
      const f = pivot(w);
      f.rotation.set(0, -PI / 2, 0.12 - i * 0.08);
      const L = 0.82 - i * 0.1;
      const fe = slab(f, FEATH, 0.035, 0, { key: 'swanFeather2', bevel: 0.012, smooth: false, extra: i === 0 ? GOLDM : PORC });
      fe.scale.set(L, 1.3 - i * 0.15, 1);
      fe.position.set(-0.08, -i * 0.05, s * 0.012 * i);
    }
    w.userData.s = s;
    return w;
  });
  // 腳
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.13, 0.42, 0.02);
    cyl(l, 0.03, 0.03, 0.38, material(0x37474f), 0, -0.2, 0, 6);
    const ft = mbox(l, 0.14, 0.03, 0.17, glossy(0xff8a65), 0, -0.4, -0.05, 0.4);
    ft.scale.x = 1;
    return l;
  });
  // 🎶 音樂盒舞台（簽名動作先升起）
  const stage = ap(g);
  cyl(stage, 0.72, 0.78, 0.24, PINK, 0, 0.12, 0, 28);
  for (const y of [0.02, 0.23]) torus(stage, y > 0.1 ? 0.72 : 0.78, 0.03, GOLDM, 0, y, 0).rotation.x = PI / 2;
  cyl(stage, 0.6, 0.6, 0.02, material(0xfff0f6, { roughness: 0.3 }), 0, 0.245, 0, 28);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    bl(stage, 0.04, 0.04, 0.02, GEM, Math.sin(a) * 0.76, 0.12, Math.cos(a) * 0.76);
  }
  // 發條匙喺舞台後面
  const sKey = ap(stage, 0, 0.12, 0.8);
  cyl(sKey, 0.025, 0.025, 0.14, GOLDM, 0, 0, 0.06, 8).rotation.x = PI / 2;
  for (const s of [-1, 1]) torus(sKey, 0.06, 0.02, GOLDM, s * 0.065, 0, 0.16).rotation.x = PI / 2;
  stage.scale.setScalar(0.001);
  stage.visible = false;
  // 音符
  const NOTE_C = [0xff6fb5, 0xffd54f, 0x80deea, 0xb39ddb, 0xff8a80, 0xa5d6a7];
  const notes = NOTE_C.map((c, i) => {
    const n = note(g, 1.1, glowMat(c, 1.6));
    n.userData.i = i;
    n.visible = false;
    return n;
  });
  const sparkle = particles(g, 18, { color: 0xffe082, size: 0.08, r: 0.8, h: 2, y0: 0.2, speed: 0.25, swirl: 0.6 });
  const ring = glowRing(g, 1.1, 0xff80c0, 0.35);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    const w = t * 8;
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, Math.sin(w) * 0.08 * moving);
    legs.forEach((l, i) => (l.rotation.x = Math.sin(w + i * PI) * 0.5 * moving + jk * 0.5));
    neck.rotation.x = Math.sin(t * 1.3) * 0.05 + Math.sin(w * 2) * 0.04 * moving;
    neck.rotation.z = Math.sin(t * 0.9) * 0.06;
    head.rotation.y = Math.sin(t * 0.8) * 0.35 * (1 - moving);
    head.rotation.x = 0;
    wings.forEach((wg) => {
      wg.rotation.set(0, 0, wg.userData.s * (Math.sin(t * 2) * 0.05 + jk * 0.9));
    });
    sparkle(t);
    let st = 0;
    // 🩰 Pirouette：音樂盒舞台升起 → 企上去踮腳轉 3 個圈，翼好似芭蕾手咁舉高，音符圍住飄
    if (k >= 0) {
      st = smooth(k / 0.15) * (1 - smooth((k - 0.88) / 0.12));
      const spin = smooth((k - 0.12) / 0.76);
      stage.visible = st > 0.01;
      stage.scale.setScalar(Math.max(0.001, st));
      stage.rotation.y = -t * 1.5;
      root.position.y = 0.25 * st + Math.sin(spin * PI) * 0.12;
      root.rotation.y = spin * PI * 6;
      wings.forEach((wg) => wg.rotation.set(-0.2 * st, 0, wg.userData.s * 1.25 * st));
      legs[0].rotation.x = 0.0;
      legs[1].rotation.x = -0.5 * st;
      neck.rotation.x = -0.12 * st;
      head.rotation.x = -0.2 * st;
      sparkle(t * 3);
    } else {
      stage.visible = false;
    }
    notes.forEach((n, i) => {
      n.visible = st > 0.02;
      if (!n.visible) return;
      const a = t * 1.4 + (i / notes.length) * PI * 2;
      const u = (t * 0.35 + i / notes.length) % 1;
      n.position.set(Math.cos(a) * 1.05, 0.6 + u * 1.6, Math.sin(a) * 1.05);
      n.rotation.y = -a;
      n.scale.setScalar(st * Math.sin(u * PI) * 1.2 + 0.001);
    });
    ring.material.opacity = 0.3 + 0.4 * st;
    eyeLife(E, t, 0.7, 2.6);
  };
  g.userData.height = 1.85;
  g.userData.move = 'walk';
  g.userData.gait = 'waddle';
  g.userData.signature = true;
  g.userData.specialDur = 3.6;
  bakeAll(g);
  return g;
}

// =================================================================
// 🐴 Rocking Stallion（Mythic）
let _dappleTex;
function dappleTex() {
  if (!_dappleTex) {
    _dappleTex = canvasTex(128, (x) => {
      x.fillStyle = '#f7f4ee';
      x.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 26; i++) {
        const r = 5 + hash(i + 50) * 7;
        x.fillStyle = `rgba(150,160,175,${0.35 + hash(i + 90) * 0.35})`;
        x.beginPath();
        x.arc(hash(i + 10) * 128, hash(i + 30) * 128, r, 0, PI * 2);
        x.fill();
      }
    });
  }
  return _dappleTex;
}
function rockingStallion() {
  const g = new THREE.Group();
  const R = 3.2;
  const rock = ap(g, 0, R, 0); // 搖嘅中心（搖椅底個圓心）
  const inner = ap(rock, 0, -R, 0);
  const COAT = new THREE.MeshStandardMaterial({ map: dappleTex(), roughness: 0.4 });
  const GREY = material(0x9aa3b0, { roughness: 0.5 });
  const WOOD = material(0xc62828, { roughness: 0.35 });
  const GOLDM = metal(GOLD, { roughness: 0.25, emissive: 0x7a5200, emissiveIntensity: 0.5 });
  const MANE = material(0xffb74d, { roughness: 0.85 });
  const MANE2 = material(0xff8a3d, { roughness: 0.85 });
  const BLUE = material(0x1e5bb8, { roughness: 0.5 });
  const STAR = glowMat(0xfff3b0, 1.8);
  // 🪵 搖椅底（兩條彎木 + 金邊 + 橫木）
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const a = -0.5 + (i / 10) * 1.0;
      pts.push([s * 0.5, R - R * Math.cos(a) + 0.07, R * Math.sin(a)]);
    }
    tube(inner, pts, 0.08, WOOD, { seg: 30, radial: 8 });
    tube(inner, pts.map(([x, y, z]) => [x + s * 0.08, y, z]), 0.025, GOLDM, { seg: 30, radial: 5 });
    for (const e of [0, 10]) {
      const [, y, z] = pts[e];
      const c = torus(inner, 0.1, 0.05, WOOD, s * 0.5, y + 0.09, z + (e ? 0.06 : -0.06));
      c.rotation.y = PI / 2;
    }
  }
  for (const z of [-1.25, 1.25]) {
    const y = R - Math.sqrt(R * R - z * z) + 0.07;
    mbox(inner, 1.0, 0.1, 0.14, WOOD, 0, y + 0.02, z, 0.3);
  }
  // 腳（斜斜企落搖椅底）
  const legs = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const hip = pivot(inner, sx * 0.32, 1.42, sz * 0.62);
    const dz = 0.33 * sz;
    const L = Math.hypot(dz, 1.2);
    hip.rotation.x = -Math.atan2(dz, 1.2) * -1 * -1;
    hip.rotation.x = Math.atan2(-dz, 1.2) * -1;
    mbox(hip, 0.24, L * 0.55, 0.26, COAT, 0, -L * 0.25, 0, 0.45);
    mbox(hip, 0.19, L * 0.5, 0.2, COAT, 0, -L * 0.68, 0, 0.45);
    mbox(hip, 0.23, 0.14, 0.24, GOLDM, 0, -L + 0.07, 0, 0.35);
    legs.push(hip);
  }
  // 身
  const body = pivot(inner, 0, 1.7, 0);
  mbox(body, 0.8, 0.72, 1.6, COAT, 0, 0, 0, 0.45);
  bl(body, 0.36, 0.34, 0.3, COAT, 0, 0.0, -0.72);
  // 鞍 + 毯
  mbox(body, 0.86, 0.06, 0.62, BLUE, 0, 0.37, 0.05, 0.3);
  mbox(body, 0.84, 0.36, 0.6, BLUE, 0, 0.18, 0.05, 0.2).scale.set(1.02, 1, 1);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const st = slab(body, [[0, 1], [0.25, 0.3], [0.95, 0.3], [0.4, -0.12], [0.6, -0.8], [0, -0.38], [-0.6, -0.8], [-0.4, -0.12], [-0.95, 0.3], [-0.25, 0.3]], 0.02, 0, { key: 'rsStar', bevel: 0.005, smooth: false, extra: GOLDM });
    st.scale.setScalar(0.06);
    st.rotation.y = s * PI / 2;
    st.position.set(s * 0.435, 0.12 + (i % 2) * 0.12, -0.15 + i * 0.2);
  }
  mbox(body, 0.5, 0.14, 0.5, WOOD, 0, 0.44, 0.05, 0.4);
  mbox(body, 0.42, 0.18, 0.1, WOOD, 0, 0.52, 0.28, 0.4);
  mbox(body, 0.18, 0.14, 0.12, WOOD, 0, 0.53, -0.18, 0.4);
  for (const s of [-1, 1]) {
    tube(body, [[s * 0.42, 0.42, 0.05], [s * 0.45, 0.1, 0.05], [s * 0.46, -0.2, 0.05]], 0.015, GOLDM, { seg: 6, radial: 4 });
    torus(body, 0.07, 0.018, GOLDM, s * 0.46, -0.28, 0.05).rotation.y = PI / 2;
  }
  // 頸 + 頭
  const neck = ap(inner, 0, 1.95, -0.62);
  const nb = mbox(neck, 0.46, 0.85, 0.5, COAT, 0, 0.32, -0.1, 0.45);
  nb.rotation.x = -0.45;
  const head = ap(neck, 0, 0.78, -0.35);
  mbox(head, 0.42, 0.46, 0.56, COAT, 0, 0.06, 0, 0.35);
  const muz = mbox(head, 0.36, 0.32, 0.56, GREY, 0, -0.1, -0.42, 0.35);
  muz.rotation.x = 0.12;
  for (const s of [-1, 1]) bl(head, 0.035, 0.05, 0.03, glossy(0x2b2b2b), s * 0.1, -0.1, -0.71);
  mbox(head, 0.3, 0.05, 0.4, glossy(0x2b2b2b), 0, -0.25, -0.45, 0.3); // 口
  // 側面發光眼
  const E = fierceEyes(head, 0.215, 0.1, -0.12, 0.07, 0.03, 0xffd54f, { slant: 0.25, brow: GOLDM, k: 2.6 });
  for (const e of E.eyes) e.rotation.y = (e.position.x > 0 ? -1 : 1) * (PI / 2 - 0.75);
  for (const s of [-1, 1]) {
    const e = cone(head, 0.07, 0.32, COAT, s * 0.14, 0.42, 0.12, 4);
    e.rotation.y = PI / 4;
    e.rotation.z = -s * 0.15;
    e.rotation.x = 0.2;
  }
  // 🛡️ 金面甲（額頭到鼻）+ 發光星寶石 + 額角
  const plate = slab(head, [[0, 0.32], [0.17, 0.22], [0.15, -0.1], [0.07, -0.42], [0, -0.48], [-0.07, -0.42], [-0.15, -0.1], [-0.17, 0.22]], 0.03, 0, { key: 'rsChamfron', bevel: 0.012, smooth: false, extra: GOLDM });
  plate.position.set(0, 0.06, -0.3);
  plate.rotation.x = -0.35;
  const star = slab(head, [[0, 1], [0.25, 0.3], [0.95, 0.3], [0.4, -0.12], [0.6, -0.8], [0, -0.38], [-0.6, -0.8], [-0.4, -0.12], [-0.95, 0.3], [-0.25, 0.3]], 0.03, 0, { key: 'rsStarB', bevel: 0.01, smooth: false, extra: STAR });
  star.scale.setScalar(0.08);
  star.position.set(0, 0.2, -0.33);
  star.rotation.x = -0.35;
  const horn = cone(head, 0.05, 0.3, GOLDM, 0, 0.36, -0.27, 6);
  horn.rotation.x = -0.6;
  // 馬勒（紅帶 + 金釘）
  mbox(head, 0.4, 0.06, 0.5, WOOD, 0, -0.04, -0.44, 0.3).rotation.x = 0.12;
  for (const s of [-1, 1]) bl(head, 0.04, 0.04, 0.04, GOLDM, s * 0.2, -0.05, -0.5);
  for (const s of [-1, 1]) tube(inner, [[s * 0.2, 2.55, -1.55], [s * 0.3, 2.3, -1.0], [s * 0.25, 2.25, -0.3]], 0.015, WOOD, { seg: 10, radial: 4 });
  // 🧶 馬鬃（毛冷一條條，會飄）
  const mane = [];
  for (let i = 0; i < 7; i++) {
    const m = ap(neck, 0, 0.3 + i * 0.1, 0.12 - i * 0.06);
    m.rotation.x = -0.45;
    const strand = cone(m, 0.13, 0.55 - Math.abs(i - 3) * 0.04, i % 2 ? MANE : MANE2, 0, 0.12, 0.2, 5);
    strand.rotation.set(1.1, 0, 0);
    strand.scale.set(0.55, 1, 1);
    for (const s of [-1, 1]) {
      const side = cone(m, 0.05, 0.36, i % 2 ? MANE2 : MANE, s * 0.12, -0.02, 0.18, 5);
      side.rotation.set(0.8, 0, s * 1.0);
    }
    mane.push(m);
  }
  const fore = ap(head, 0, 0.33, -0.12);
  for (let i = -1; i <= 1; i++) mbox(fore, 0.08, 0.22, 0.08, MANE, i * 0.08, 0.02, -0.06, 0.4).rotation.x = -0.5;
  mane.push(fore);
  // 尾
  const tail = ap(inner, 0, 1.85, 0.82);
  const tailStr = [];
  for (let i = 0; i < 5; i++) {
    const tp = ap(tail, (i - 2) * 0.06, 0, 0);
    tp.rotation.x = 0.5;
    tp.rotation.z = (i - 2) * 0.1;
    taper(tp, [[0, 0, 0], [0, -0.25, 0.25], [0, -0.7, 0.32], [0, -1.05, 0.28]], 0.06, 0.03, i % 2 ? MANE : MANE2, 10, 6);
    tailStr.push(tp);
  }
  const sparkle = particles(g, 30, { color: 0xffe066, size: 0.14, r: 1.6, h: 3.2, y0: 0.2, speed: 0.3, swirl: 0.7 });
  const ring = glowRing(g, 2.0, 0xffb74d, 0.4);
  const shock = shockRing(g, 0xffe082);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    let th = Math.sin(t * 1.4) * 0.04 * (1 - moving) + Math.sin(t * 6) * 0.2 * moving;
    let flutter = 0.15 + moving * 0.5;
    neck.rotation.x = Math.sin(t * 6) * 0.05 * moving;
    head.rotation.y = Math.sin(t * 0.8) * 0.2 * (1 - moving);
    head.rotation.x = 0;
    STAR.emissiveIntensity = 1.4 + 0.5 * Math.sin(t * 3);
    let burst = 0;
    // 🐎 Rocking Gallop：狂搖（好似跑緊）→ 向後企起嘶叫（星發光、金粉爆）→ 搖返定
    if (k >= 0) {
      const gal = bump(k, 0.0, 0.42) + bump(k, 0.72, 1) * 0.6;
      const rear = bump(k, 0.36, 0.78);
      th = th * (1 - gal - rear) + Math.sin(t * 11) * 0.32 * gal - rear * 0.42;
      flutter += gal * 1.2 + rear;
      neck.rotation.x += -0.35 * rear + Math.sin(t * 11) * 0.1 * gal;
      head.rotation.x = -0.3 * rear;
      head.rotation.y *= 1 - rear;
      STAR.emissiveIntensity += rear * 3;
      burst = rear;
      shock(bump(k, 0.7, 0.95) * 0.8, 1 + smooth((k - 0.7) / 0.25) * 2.2);
    } else shock(0, 0);
    th -= jk * 0.15;
    rock.rotation.x = th;
    rock.position.z = th * R * 0.5;
    mane.forEach((m, i) => (m.rotation.z = Math.sin(t * 9 + i * 0.8) * 0.12 * flutter));
    mane.forEach((m, i) => i < 7 && (m.rotation.x = -0.45 + Math.sin(t * 7 + i) * 0.1 * flutter));
    tailStr.forEach((tp, i) => {
      tp.rotation.x = 0.5 + Math.sin(t * 5 + i) * 0.12 * flutter;
      tp.rotation.y = Math.sin(t * 3 + i * 0.6) * 0.15 * flutter;
    });
    sparkle(t * (1 + burst * 2), 0.6 + burst * 0.4);
    ring.material.opacity = 0.35 + burst * 0.35;
    void legs;
    eyeLife(E, t, 1.6, 2.6);
  };
  g.userData.height = 3.0;
  g.userData.move = 'walk';
  g.userData.fidgets = ['look', 'wiggle', 'look', 'stretch', 'shake'];
  g.userData.signature = true;
  g.userData.specialDur = 3.6;
  bakeAll(g);
  return g;
}

// =================================================================
// 🦁 Gearmane Lion（Eternal）
function gearmaneLion() {
  const g = new THREE.Group();
  const root = ap(g);
  const BRASS = metal(0xd9a648, { metalness: 0.65, roughness: 0.3 });
  const BRASS_L = metal(0xf0c977, { metalness: 0.55, roughness: 0.3 });
  const BRONZE = metal(0x9c6b2f, { roughness: 0.35 });
  const COPPER = metal(0xc8703e, { roughness: 0.3 });
  const DARK = metal(0x4a3320, { roughness: 0.4 });
  const CHEST = new THREE.MeshStandardMaterial({ map: clockTex('#fff1c9', '#7a3e00', true), roughness: 0.35, emissive: 0xffc46b, emissiveMap: clockTex('#fff1c9', '#7a3e00', true), emissiveIntensity: 0.9 });
  const AMBER = glowMat(0xffb300, 1.6);
  // 身
  const body = ap(root, 0, 1.75, 0.2);
  mbox(body, 1.55, 1.3, 2.4, BRASS, 0, 0, 0, 0.42);
  mbox(body, 1.3, 0.25, 2.1, BRONZE, 0, 0.62, 0.05, 0.4); // 背脊板
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) bl(body, 0.06, 0.06, 0.06, BRONZE, s * 0.785, 0.35, -0.8 + i * 0.5);
  // 背脊尖刺（銅）
  for (let i = 0; i < 4; i++) cone(body, 0.1, 0.32, COPPER, 0, 0.82, -0.6 + i * 0.4, 4).rotation.y = PI / 4;
  for (let i = 0; i < 3; i++) mbox(body, 1.58, 0.07, 0.1, BRONZE, 0, 0.1, 0.35 + i * 0.3, 0.3);
  // ⏰ 心口發光時鐘
  const chestP = pivot(body, 0, 0.0, -1.22);
  chestP.rotation.x = PI / 2;
  cyl(chestP, 0.5, 0.52, 0.12, BRONZE, 0, 0.0, 0, 28);
  torus(chestP, 0.48, 0.05, BRASS_L, 0, -0.06, 0).rotation.x = PI / 2;
  const clock = clockFace(chestP, 0.46, 0, -0.065, 0, { mat: CHEST });
  clock.p.rotation.x = PI; // 面向 -z（翻轉，+y 面 → 向外）
  // 腳
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.55, 1.3, sz * 0.8 + 0.2);
    mbox(l, 0.55, 1.15, 0.58, BRASS, 0, -0.58, 0, 0.4);
    mbox(l, 0.6, 0.12, 0.62, BRONZE, 0, -0.35, 0, 0.3);
    const paw = mbox(l, 0.66, 0.26, 0.74, BRASS_L, 0, -1.17, -0.06, 0.45);
    void paw;
    for (let i = -1; i <= 1; i++) bl(l, 0.08, 0.07, 0.06, DARK, i * 0.18, -1.2, -0.43);
    return l;
  });
  // 頭
  const head = ap(root, 0, 3.05, -1.25);
  mbox(head, 1.2, 1.05, 1.1, BRASS_L, 0, 0.05, 0, 0.3);
  // 口鼻（向前凸、方方）+ 鼻樑 + 鼻
  mbox(head, 0.72, 0.42, 0.55, BRASS, 0, -0.28, -0.62, 0.3);
  mbox(head, 0.3, 0.5, 0.5, BRASS_L, 0, 0.05, -0.55, 0.3).rotation.x = 0.35;
  mbox(head, 0.34, 0.16, 0.14, DARK, 0, -0.1, -0.9, 0.35);
  // 眉骨（好重、斜）
  for (const s of [-1, 1]) {
    const br = mbox(head, 0.5, 0.14, 0.24, BRONZE, s * 0.3, 0.3, -0.5, 0.3);
    br.rotation.z = s * 0.28;
  }
  const E = fierceEyes(head, 0.3, 0.14, -0.555, 0.15, 0.06, 0xffab00, { slant: 0.28, k: 3 });
  // 上牙
  for (const s of [-1, 1]) cone(head, 0.06, 0.24, material(0xfff8e1, { roughness: 0.3 }), s * 0.24, -0.55, -0.78, 5).rotation.x = PI;
  const jaw = ap(head, 0, -0.5, -0.3);
  mbox(jaw, 0.66, 0.18, 0.58, BRASS, 0, -0.06, -0.3, 0.3);
  mbox(jaw, 0.5, 0.06, 0.44, glowMat(0xff6d00, 0.9), 0, 0.04, -0.3, 0.3); // 口入面發光（鍋爐）
  for (const s of [-1, 1]) cone(jaw, 0.045, 0.16, material(0xfff8e1, { roughness: 0.3 }), s * 0.22, 0.1, -0.52, 5);
  // 尖耳
  for (const s of [-1, 1]) {
    const ear = cone(head, 0.2, 0.42, BRASS_L, s * 0.45, 0.62, 0.1, 4);
    ear.rotation.set(0, PI / 4, -s * 0.3);
    bl(head, 0.05, 0.05, 0.05, AMBER, s * 0.45, 0.5, -0.05);
  }
  // ⚙️ 齒輪鬃毛：兩層 + 4 個細齒輪
  const maneBig = gear(head, 1.45, COPPER, 0, 0.05, 0.62, { teeth: 18, depth: 0.22, hole: 0.0, hub: false });
  const maneMid = gear(head, 1.12, BRASS_L, 0, 0.05, 0.48, { teeth: 14, depth: 0.2, hole: 0.0, hub: false });
  const maneGlow = torus(head, 1.2, 0.05, AMBER, 0, 0.05, 0.52);
  maneGlow.userData.keep = true;
  // 每隻齒輪上面嘅孔（裝飾圓釘）
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    bl(maneBig, 0.08, 0.08, 0.06, BRONZE, Math.cos(a) * 1.28, Math.sin(a) * 1.28, -0.12);
  }
  const smalls = [];
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i / 4) * PI * 2;
    smalls.push(gear(head, 0.38, BRASS, Math.cos(a) * 1.38, 0.05 + Math.sin(a) * 1.38, 0.36, { teeth: 9, depth: 0.14, hubMat: AMBER }));
  }
  // 🏭 背脊兩支煙囱 + 大發條匙
  const chim = [-1, 1].map((s) => {
    const c = pivot(body, s * 0.4, 0.7, 0.75);
    cyl(c, 0.14, 0.16, 0.7, BRONZE, 0, 0.35, 0, 12);
    cyl(c, 0.22, 0.15, 0.16, BRASS_L, 0, 0.75, 0, 12);
    torus(c, 0.16, 0.03, COPPER, 0, 0.2, 0).rotation.x = PI / 2;
    return puffs(c, 0, 0.85, 0, { color: 0x505050, n: 7, size: 0.15, reach: 2.2, spread: 0.35, name: 'steam' + s });
  });
  body.children.filter((c) => c.name && c.name.startsWith('steam')).forEach(() => {});
  body.traverse((o) => o.name && o.name.startsWith('steam') && (o.rotation.x = PI / 2));
  const keyP = pivot(body, 0, 0.1, 1.2);
  const key = ap(keyP);
  cyl(key, 0.07, 0.07, 0.4, BRASS_L, 0, 0, 0.2, 10).rotation.x = PI / 2;
  for (const s of [-1, 1]) torus(key, 0.2, 0.06, BRASS_L, s * 0.22, 0, 0.48).rotation.x = PI / 2;
  // 尾（銅管 + 尾尖齒輪）
  const tail = ap(root, 0, 2.1, 1.4);
  taper(tail, [[0, 0, 0], [0, 0.2, 0.5], [0, 0.8, 0.8], [0, 1.3, 0.65]], 0.12, 0.07, BRONZE, 16, 8);
  const tg = gear(tail, 0.22, BRASS_L, 0, 1.38, 0.62, { teeth: 8, depth: 0.1, hubMat: AMBER });
  tg.rotation.y = PI / 2;
  const roarSteam = puffs(head, 0, -0.45, -0.95, { color: 0xff9e40, n: 8, size: 0.22, reach: 2.6, spread: 0.4, name: 'roar' });
  const sparks = particles(g, 40, { color: 0xffc46b, size: 0.2, r: 2.4, h: 5, y0: 0.2, speed: 0.3, swirl: 0.6 });
  const ring = glowRing(g, 3.2, 0xffb300, 0.45);
  const shock = shockRing(g, 0xffd180);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 5, 0.35);
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.4 : -0.4)));
    root.rotation.set(0, 0, 0);
    root.position.set(0, Math.abs(Math.sin(t * 5)) * 0.06 * moving, 0);
    head.rotation.set(Math.sin(t * 5) * 0.03 * moving, Math.sin(t * 0.6) * 0.18 * (1 - moving), Math.sin(t * 0.8) * 0.04);
    jaw.rotation.x = Math.max(0, Math.sin(t * 0.5)) ** 8 * 0.25;
    maneBig.rotation.z = t * 0.3;
    maneMid.rotation.z = -t * 0.45;
    smalls.forEach((s, i) => (s.rotation.z = t * (i % 2 ? 1.2 : -1.2)));
    tg.rotation.z = t * 1.5;
    key.rotation.z = t * 0.8;
    clock.minute.rotation.y = -t * 0.6;
    clock.hour.rotation.y = -t * 0.05;
    tail.rotation.y = Math.sin(t * 1.6) * 0.3;
    tail.rotation.x = Math.sin(t * 1.1) * 0.08;
    CHEST.emissiveIntensity = 0.8 + 0.25 * Math.sin(t * 2.2);
    AMBER.emissiveIntensity = 1.4 + 0.4 * Math.sin(t * 3);
    let roar = 0;
    // 🦁 Steam Roar：吸氣（縮）→ 頭仰張大口吼，煙囱 + 口噴蒸氣，鬃毛狂轉，心口時鐘大發光，地面震波
    if (k >= 0) {
      const inhale = bump(k, 0.0, 0.3);
      roar = bump(k, 0.22, 0.95);
      root.position.y -= inhale * 0.15;
      root.position.z = inhale * 0.15 - roar * 0.1;
      head.rotation.x += inhale * 0.15 - roar * 0.35;
      jaw.rotation.x = roar * 0.75 + Math.sin(t * 30) * 0.04 * roar;
      maneBig.rotation.z += roar * t * 6;
      maneMid.rotation.z -= roar * t * 8;
      smalls.forEach((s, i) => (s.rotation.z += roar * t * (i % 2 ? 12 : -12)));
      CHEST.emissiveIntensity += roar * 2.5;
      AMBER.emissiveIntensity += roar * 2;
      legs[0].rotation.x -= roar * 0.15;
      legs[1].rotation.x -= roar * 0.15;
      shock(bump(k, 0.3, 0.9) * 0.7, 1.5 + smooth((k - 0.3) / 0.6) * 4);
    } else shock(0, 0);
    chim.forEach((c) => c(t, 0.25 + roar * 0.75));
    roarSteam(t, roar);
    sparks(t * (1 + roar * 2));
    ring.material.opacity = 0.4 + roar * 0.4;
    eyeLife(E, t, 0.9, 3 + roar * 3);
  };
  g.userData.height = 4.4;
  g.userData.move = 'walk';
  g.userData.fidgets = ['look', 'wiggle', 'sniff', 'look', 'stretch', 'shake'];
  g.userData.signature = true;
  g.userData.specialDur = 3.6;
  bakeAll(g);
  return g;
}

export const TOYWORKS_MODELS = {
  'Tin Beetle': tinBeetle,
  'Marching Penguin': marchingPenguin,
  'Gearback Tortoise': gearbackTortoise,
  'Music Box Swan': musicBoxSwan,
  'Rocking Stallion': rockingStallion,
  'Gearmane Lion': gearmaneLion,
};
