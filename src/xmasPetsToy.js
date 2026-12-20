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
import { box, pivot, ball, material } from './modelKit.js';
import { TOY_V2 } from './fw2ToyPets.js'; // 🐉 Frostway v2 新樣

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
// 🐉 Frostway v2（2026-12-20）：6 隻寵物重做咗，搬咗去 fw2ToyPets.js（工具箱 fw2PetKit.js）
// 上面啲小工具照樣 export（xmasExtraModels.js 等檔仲用緊），唔好刪
export const TOYWORKS_MODELS = { ...TOY_V2 };
