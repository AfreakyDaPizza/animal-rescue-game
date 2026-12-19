// 🎄 Issue #41：聖誕世界 4 個生態區 Boss（原創設計，唔好抄其他遊戲）
// - 🎁 Springjack（Clockwork Toyworks）：巨型彈弓公仔箱：轆仔腳、大彈弓身、扭匙（喺箱側邊轉）、小丑帽笑面、彈弓手 + 拳擊手套
// - 🍬 Gumball Goliath（Gumdrop Grove）：會行嘅扭蛋機：玻璃波波頭（入面啲波波會震）、紅色機身 + 入錢位 + 會轉嘅搖手柄、糖果間手、軟糖膊頭
// - 🧌 Grumblefrost Troll（Hearthglow Hamlet）：藍毛雪怪（嬲嬲豬但可愛）、冰柱鬍鬚、補過嘅頸巾、右手揸住大雪鏟、大腳
// - 🐉 Glacius the Frost Dragon（Frostspire Citadel）：主角冰龍：四隻腳、長頸 + 長尾（一節節擺）、半透明冰晶翼、冰柱皇冠、藍眼、
//   霜毛、背脊冰晶、爪；身上 3 粒 Krampus 詛咒碎晶（rig.dragon.setCurse）
// rig 同其他 Boss 一樣：{ g, root, legs: [L, R], arms: [L, R], torso, head, labelY, starsY }，面向 -z、腳喺 y=0
// bosses.js animateRig 郁手腳／彈／傾／呼吸（torso.scale.y），g.userData.extra(t, moving, b) 郁其他嘢（moving > 0.8 = 追緊）
// 遊戲入面成隻放大 ×2.5，所以 rig 大約 5 單位高
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, pivot, ball, material } from './modelKit.js';

const PI = Math.PI;
const Y = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (k) => Math.max(0, Math.min(1, k));

// ---------- 共用 geometry ----------
const geos = new Map();
const G = (key, make) => {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
};
const f3 = (n) => n.toFixed(3);
const sphG = (seg = 16) => G('s' + seg, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)));
const icoG = (d = 1) => G('i' + d, () => new THREE.IcosahedronGeometry(1, d));
const cylG = (rt, rb, h, seg = 12, open = false) => G(`c${f3(rt)},${f3(rb)},${f3(h)},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
const coneG = (r, h, seg = 8) => G(`k${f3(r)},${f3(h)},${seg}`, () => new THREE.ConeGeometry(r, h, seg));
const torusG = (r, t, arc = PI * 2, seg = 24) => G(`t${f3(r)},${f3(t)},${f3(arc)},${seg}`, () => new THREE.TorusGeometry(r, t, 8, seg, arc));
const boxG = (w, h, d) => G(`b${f3(w)},${f3(h)},${f3(d)}`, () => new THREE.BoxGeometry(w, h, d));

class Helix extends THREE.Curve {
  constructor(r, h, turns, dir = 1) {
    super();
    Object.assign(this, { r, h, turns, dir });
  }
  getPoint(u, target = new THREE.Vector3()) {
    const a = u * this.turns * PI * 2;
    return target.set(Math.cos(a) * this.r, this.dir * u * this.h, Math.sin(a) * this.r);
  }
}
const helixG = (r, h, turns, tube, dir = 1) => G(`h${f3(r)},${f3(h)},${turns},${f3(tube)},${dir}`, () => new THREE.TubeGeometry(new Helix(r, h, turns, dir), Math.round(turns * 18), tube, 7, false));

// mesh：放喺 parent 入面
function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  parent.add(m);
  return m;
}
// 圓柱由 a 去 b（a 粗 r0、b 幼 r1）
function limb(parent, a, b, r0, r1, mat, seg = 8) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  const m = new THREE.Mesh(cylG(r1, r0, len, seg), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(Y, dir.normalize());
  m.castShadow = true;
  parent.add(m);
  return m;
}
// 尖角：底喺 pos，指向 dir
function spikeTo(parent, pos, dir, r, len, mat, seg = 5) {
  const d = dir.clone().normalize();
  const m = new THREE.Mesh(coneG(r, len, seg), mat);
  m.position.copy(pos).addScaledVector(d, len / 2);
  m.quaternion.setFromUnitVectors(Y, d);
  m.castShadow = true;
  parent.add(m);
  return m;
}
// 用 modelKit 圓角方塊，但用自己個物料
function rbox(parent, w, h, d, mat, x, y, z, round = 0.2) {
  const m = box(parent, w, h, d, 0xffffff, x, y, z, round);
  m.material = mat;
  return m;
}

// 焊：將 p「直屬」嘅 mesh 按物料焊做一舊（唔郁嘅零件用；減 draw call）
function bake(p) {
  const buckets = new Map();
  const victims = [];
  for (const c of p.children) {
    if (!c.isMesh || c.isPoints) continue;
    c.updateMatrix();
    let geo = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.clearGroups();
    geo.applyMatrix4(c.matrix);
    if (!buckets.has(c.material)) buckets.set(c.material, []);
    buckets.get(c.material).push(geo);
    victims.push(c);
  }
  for (const v of victims) v.removeFromParent();
  for (const [mat, list] of buckets) {
    const m = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
  }
  return p;
}

// ---------- 紋理 ----------
const texCache = new Map();
function canvasTex(key, w, h, draw, repeat = [1, 1]) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  texCache.set(key, t);
  return t;
}
// 糖果間（紅白斜紋）
const candyTex = () => canvasTex('candy', 64, 64, (g, w, h) => {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e53935';
  for (let i = -2; i < 4; i++) {
    g.beginPath();
    g.moveTo(i * 32, h);
    g.lineTo(i * 32 + 16, h);
    g.lineTo(i * 32 + 16 + 64, 0);
    g.lineTo(i * 32 + 64, 0);
    g.fill();
  }
}, [1, 2]);
// 頸巾（紅底綠間 + 白線）
const scarfTex = () => canvasTex('scarf', 64, 16, (g, w, h) => {
  g.fillStyle = '#c62828';
  g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) {
    g.fillStyle = '#2e7d32';
    g.fillRect(x, 0, 6, h);
    g.fillStyle = '#fff8e1';
    g.fillRect(x + 6, 0, 2, h);
  }
}, [4, 1]);
// 光點（噴霜／閃光粒子）
const dotTex = () => canvasTex('dot', 64, 64, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(220,245,255,0.8)');
  gr.addColorStop(1, 'rgba(160,220,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, w);
});

let _candyM = null;
let _scarfM = null;

// 細細個種子隨機數（每次砌出嚟一樣）
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ======================================================================
// 🎁 Springjack（小朋友：唔要可愛 → 有威脅感嘅發條公仔箱）
// ======================================================================
// 齒輪（有窿）
const gearG = (r, teeth, depth = 0.08) => G(`gear${f3(r)},${teeth},${f3(depth)}`, () => {
  const s = new THREE.Shape();
  const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * PI * 2;
    const rr = i % 4 < 2 ? r : r * 0.8;
    if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, r * 0.28, 0, PI * 2, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -depth / 2);
  return geo;
});

export function buildSpringjackRig() {
  const LAQ = material(0x6a0c16, { roughness: 0.3, metalness: 0.25 });
  const BRASS = material(0xc8952a, { metalness: 0.88, roughness: 0.26 });
  const IRON = material(0x2a2c33, { metalness: 0.75, roughness: 0.38 });
  const PANEL = material(0x1c1218, { roughness: 0.5, metalness: 0.2 });
  const PORC = material(0xeee8de, { roughness: 0.28 });
  const BLACK = material(0x0f0d12, { roughness: 0.45 });
  const GLOW = new THREE.MeshStandardMaterial({ color: 0xff3b1a, emissive: 0xff3b1a, emissiveIntensity: 2.6, roughness: 0.3 });
  const GOLDGLOW = material(0xffb21a, { emissive: 0xffa000, emissiveIntensity: 2.0, roughness: 0.3, metalness: 0.4 });

  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);

  // 腳：發條機械腳（活塞 + 齒輪膝 + 爪）
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.62, 0.95, 0);
    add(hip, cylG(0.18, 0.18, 0.2, 12), BRASS, 0, 0, 0, 0, 0, PI / 2);
    const knee = V(0, -0.45, -0.14);
    limb(hip, V(0, 0, 0), knee, 0.13, 0.11, IRON, 8);
    add(hip, gearG(0.17, 8), BRASS, s * 0.08, knee.y, knee.z, 0, PI / 2, 0);
    limb(hip, knee, V(0, -0.82, 0.04), 0.09, 0.08, BRASS, 8);
    rbox(hip, 0.44, 0.14, 0.62, IRON, 0, -0.88, -0.08, 0.2);
    for (let i = 0; i < 3; i++) spikeTo(hip, V((i - 1) * 0.15, -0.9, -0.36), V((i - 1) * 0.3, -0.3, -1), 0.06, 0.3, BRASS, 4);
    spikeTo(hip, V(0, -0.86, 0.22), V(0, -0.2, 1), 0.05, 0.22, BRASS, 4);
    bake(hip);
    return hip;
  });

  // 公仔箱：深紅漆 + 銅角甲 + 尖刺 + 黑色雕花板
  const crate = pivot(root, 0, 0, 0);
  const CY = 1.75;
  rbox(crate, 2.0, 1.6, 2.0, LAQ, 0, CY, 0, 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rbox(crate, 0.26, 1.7, 0.26, BRASS, sx * 0.98, CY, sz * 0.98, 0.15);
    spikeTo(crate, V(sx * 1.0, CY + 0.85, sz * 1.0), V(sx * 0.5, 1, sz * 0.5), 0.1, 0.45, BRASS, 4);
    spikeTo(crate, V(sx * 1.05, CY - 0.6, sz * 1.05), V(sx, -0.2, sz), 0.07, 0.3, BRASS, 4);
  }
  rbox(crate, 2.12, 0.14, 2.12, BRASS, 0, CY - 0.8, 0, 0.3);
  rbox(crate, 2.12, 0.14, 2.12, BRASS, 0, CY + 0.8, 0, 0.3);
  const face = (px, pz, ry) => {
    const p = pivot(crate, px, CY, pz);
    p.rotation.y = ry;
    rbox(p, 1.45, 1.15, 0.06, PANEL, 0, 0, 0, 0.2);
    for (const k of [0.95, 0.6]) { // 菱形銅框
      const r = 0.5 * k;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * PI * 2 + PI / 4;
        add(p, boxG(r * 1.42, 0.035, 0.04), BRASS, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, -0.04, 0, 0, a + PI / 2);
      }
    }
    for (const [dx, dy] of [[-0.62, -0.47], [0.62, -0.47], [-0.62, 0.47], [0.62, 0.47]]) add(p, sphG(8), BRASS, dx, dy, -0.04, 0, 0, 0, 0.05);
    for (const s of [-1, 1]) add(p, boxG(0.04, 0.9, 0.04), BRASS, s * 0.62, 0, -0.04);
    bake(p);
    return p;
  };
  face(0, -1.0, 0);
  face(1.0, 0, -PI / 2);
  face(-1.0, 0, PI / 2);
  face(0, 1.0, PI);
  bake(crate);
  // 前面中間：發光大齒輪（轉）
  const frontGear = pivot(root, 0, CY, -1.1);
  add(frontGear, gearG(0.36, 10, 0.06), GOLDGLOW, 0, 0, 0);
  add(frontGear, gearG(0.18, 6, 0.08), BRASS, 0, 0, -0.04);
  // 蓋：喺後面打開咗，內面有尖齒
  const lid = pivot(root, 0, CY + 0.88, 1.02);
  rbox(lid, 2.1, 0.12, 2.1, LAQ, 0, 0.06, -1.05, 0.3);
  rbox(lid, 2.16, 0.06, 2.16, BRASS, 0, -0.01, -1.05, 0.3);
  for (let i = 0; i < 5; i++) spikeTo(lid, V(-0.8 + i * 0.4, -0.02, -2.05), V(0, -1, -0.2), 0.06, 0.25, BRASS, 4);
  bake(lid);
  // 扭匙（箱右邊，繞 x 軸轉）
  const key = pivot(root, 1.1, CY, 0.1);
  add(key, cylG(0.08, 0.08, 0.5, 10), BRASS, 0.25, 0, 0, 0, 0, PI / 2);
  add(key, gearG(0.14, 6), BRASS, 0.08, 0, 0, 0, PI / 2, 0);
  add(key, boxG(0.12, 0.25, 0.1), BRASS, 0.55, 0, 0);
  for (const s of [-1, 1]) {
    add(key, icoG(0), BRASS, 0.6, s * 0.38, 0, 0, 0, 0, 0.1, 0.3, 0.05);
    spikeTo(key, V(0.6, s * 0.62, 0), V(0, s, 0), 0.06, 0.25, BRASS, 4);
  }
  bake(key);

  // 身：鐵彈弓 + 入面發光核心
  const torso = pivot(root, 0, CY + 0.8, 0);
  add(torso, gearG(0.66, 14, 0.1), BRASS, 0, 0.05, 0, PI / 2, 0, 0);
  const coil = pivot(torso, 0, 0, 0);
  add(coil, helixG(0.48, 1.3, 6, 0.1), IRON, 0, 0, 0);
  add(coil, cylG(0.1, 0.1, 1.3, 8), GLOW, 0, 0.65, 0);
  const COIL_H = 1.3;

  // 頭：瓷面小丑（窄眼發紅光、刀片領、尖帽）
  const head = pivot(torso, 0, COIL_H, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    spikeTo(head, V(Math.cos(a) * 0.3, 0.12, Math.sin(a) * 0.3), V(Math.cos(a), -0.15, Math.sin(a)), 0.16, 0.85, i % 2 ? BRASS : LAQ, 4);
    spikeTo(head, V(Math.cos(a + 0.22) * 0.25, 0.2, Math.sin(a + 0.22) * 0.25), V(Math.cos(a + 0.22), 0.15, Math.sin(a + 0.22)), 0.12, 0.55, BLACK, 4);
  }
  add(head, gearG(0.42, 10, 0.12), BRASS, 0, 0.2, 0, PI / 2, 0, 0);
  ball(head, 0.6, 0.74, 0.6, 0, 0, 0.92, 0, PORC);
  spikeTo(head, V(0, 0.5, -0.12), V(0, -1, -0.35), 0.24, 0.42, PORC, 8); // 尖下巴
  ball(head, 0.2, 0.1, 0.16, 0, -0.32, 0.72, -0.46, PORC); // 顴骨
  ball(head, 0.2, 0.1, 0.16, 0, 0.32, 0.72, -0.46, PORC);
  for (const s of [-1, 1]) {
    add(head, boxG(0.26, 0.07, 0.06), GLOW, s * 0.22, 1.0, -0.55, 0, s * 0.25, s * 0.28); // 斜窄眼
    add(head, boxG(0.36, 0.08, 0.08), BLACK, s * 0.22, 1.12, -0.54, 0, s * 0.25, s * 0.42); // 眉
    add(head, boxG(0.07, 0.22, 0.04), BLACK, s * 0.24, 0.82, -0.55, 0, s * 0.3, 0); // 眼下黑菱
    add(head, boxG(0.04, 0.04, 0.04), BLACK, s * 0.24, 0.68, -0.55, 0, 0, PI / 4);
  }
  add(head, torusG(0.3, 0.035, PI, 18), GLOW, 0, 0.72, -0.5, 0.35, 0, PI); // 發光闊笑
  for (let i = 0; i < 6; i++) add(head, boxG(0.025, 0.09, 0.05), BLACK, -0.22 + i * 0.088, 0.48 + Math.abs(i - 2.5) * 0.03, -0.55);
  // 帽：銅皇冠 + 三隻尖角
  add(head, cylG(0.56, 0.6, 0.2, 14), BRASS, 0, 1.55, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    spikeTo(head, V(Math.cos(a) * 0.56, 1.62, Math.sin(a) * 0.56), V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3), 0.05, 0.2, BRASS, 4);
  }
  bake(head);
  const bells = [];
  for (const [dir, mat] of [[V(-1, 0.85, 0.15), LAQ], [V(0, 1, 0.55), BLACK], [V(1, 0.85, 0.15), LAQ]]) {
    const horn = pivot(head, dir.x * 0.3, 1.62, dir.z * 0.15);
    const d = dir.clone().normalize();
    spikeTo(horn, V(0, 0, 0), d, 0.3, 1.25, mat, 6);
    const tip = d.clone().multiplyScalar(1.3);
    add(horn, icoG(0), BRASS, tip.x, tip.y, tip.z, 0, 0, 0, 0.14);
    for (const sd of [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0)]) spikeTo(horn, tip, sd, 0.04, 0.22, BRASS, 4);
    bake(horn);
    bells.push(horn);
  }

  // 手：鐵彈弓手 + 銅刺拳套；膊頭齒輪（轉）
  const gloves = [];
  const shGears = [];
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 0.72, COIL_H - 0.05, 0);
    const sg = pivot(sh, s * 0.12, 0.08, 0);
    sg.rotation.z = s * 0.4;
    add(sg, gearG(0.32, 9, 0.1), BRASS, 0, 0, 0, PI / 2, 0, 0);
    shGears.push(sg);
    const tilt = pivot(sh, 0, 0, 0);
    tilt.rotation.z = s * 0.55;
    add(tilt, helixG(0.13, 1.15, 7, 0.045, -1), IRON, 0, 0, 0);
    const glove = pivot(tilt, 0, -1.25, 0);
    add(glove, cylG(0.22, 0.26, 0.24, 8), IRON, 0, 0.36, 0);
    rbox(glove, 0.46, 0.52, 0.48, BRASS, 0, 0, 0, 0.18);
    rbox(glove, 0.5, 0.12, 0.52, IRON, 0, 0.18, 0, 0.3);
    for (let i = 0; i < 4; i++) spikeTo(glove, V(-0.16 + i * 0.105, -0.12, -0.22), V(0, -0.4, -1), 0.05, 0.22, BRASS, 4);
    spikeTo(glove, V(s * 0.24, 0, 0), V(s, 0, 0), 0.06, 0.25, BRASS, 4);
    bake(glove);
    gloves.push(glove);
    return sh;
  });

  g.userData.extra = (t, moving = 0, b) => {
    const chase = moving > 0.8 || b?.mode === 'chase' ? 1 : 0;
    const boing = 1 + Math.sin(t * (2.2 + chase * 5)) * (0.06 + chase * 0.12);
    coil.scale.y = boing;
    head.position.y = COIL_H * boing;
    arms.forEach((a) => (a.position.y = COIL_H * boing - 0.05));
    head.rotation.z = Math.sin(t * 1.3) * (0.14 + chase * 0.06); // 歪頭（詭異）
    head.rotation.y = Math.sin(t * 0.6) * 0.25 * (1 - chase);
    key.rotation.x = -t * (2.5 + chase * 7);
    frontGear.rotation.z = t * (1 + chase * 3);
    shGears.forEach((sg, i) => (sg.rotation.y = (i ? 1 : -1) * t * (1.5 + chase * 4)));
    lid.rotation.x = 1.95 + Math.sin(t * 3.1) * (0.05 + chase * 0.2);
    bells.forEach((h, i) => {
      h.rotation.z = Math.sin(t * 4 + i * 2) * (0.05 + chase * 0.1);
      h.rotation.x = Math.cos(t * 3.3 + i) * 0.06;
    });
    gloves.forEach((gl, i) => {
      const punch = chase ? Math.max(0, Math.sin(t * 7 + i * PI)) * 0.6 : Math.sin(t * 2 + i) * 0.04;
      gl.position.y = -1.25 - punch;
    });
    GLOW.emissiveIntensity = 2.2 + Math.sin(t * 5) * 0.5 + chase * 1.2;
  };
  g.userData.extra(0, 0);
  return { g, root, legs, arms, torso, head, labelY: 6.5, starsY: 5.9 };
}

// ======================================================================
// 🍬 Gumball Goliath（大隻裝甲扭蛋機器巨人）
// ======================================================================
export function buildGumballGoliathRig() {
  const RED = material(0xb71c2a, { metalness: 0.2, roughness: 0.32 });
  const STEEL = material(0xb8c2ca, { metalness: 0.55, roughness: 0.3 });
  const GUN = material(0x454a53, { metalness: 0.5, roughness: 0.4 });
  const CANDY = (_candyM ??= new THREE.MeshStandardMaterial({ map: candyTex(), roughness: 0.3, metalness: 0.2 }));
  const GLOW = new THREE.MeshStandardMaterial({ color: 0xff2d8a, emissive: 0xff2d8a, emissiveIntensity: 2.6, roughness: 0.3 });
  const GLASS = new THREE.MeshStandardMaterial({ color: 0xe0f4ff, transparent: true, opacity: 0.2, roughness: 0.03, metalness: 0.3, depthWrite: false });
  const DROP_G = new THREE.MeshStandardMaterial({ color: 0x3ddc63, transparent: true, opacity: 0.88, roughness: 0.25, emissive: 0x16a83a, emissiveIntensity: 0.7, flatShading: true });
  const DROP_P = new THREE.MeshStandardMaterial({ color: 0xb04cff, transparent: true, opacity: 0.88, roughness: 0.25, emissive: 0x7a1fd0, emissiveIntensity: 0.7, flatShading: true });
  const BALL_COLS = [0xff3b3b, 0xffd600, 0x43e05a, 0x2f8bff, 0xff4fd2, 0xff9100, 0xa35cff, 0x22e0e0];

  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);

  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.75, 1.45, 0);
    add(hip, sphG(12), GUN, 0, 0, 0, 0, 0, 0, 0.34);
    rbox(hip, 0.72, 0.72, 0.78, RED, 0, -0.32, 0, 0.12);
    rbox(hip, 0.5, 0.3, 0.2, STEEL, 0, -0.68, -0.4, 0.2);
    spikeTo(hip, V(0, -0.68, -0.48), V(0, 0, -1), 0.1, 0.25, STEEL, 4);
    add(hip, cylG(0.24, 0.28, 0.55, 10), GUN, 0, -0.95, 0);
    add(hip, cylG(0.12, 0.12, 0.6, 8), STEEL, s * 0.22, -0.9, 0.15);
    rbox(hip, 0.88, 0.32, 1.15, STEEL, 0, -1.29, -0.1, 0.18);
    for (let i = 0; i < 3; i++) rbox(hip, 0.25, 0.22, 0.3, GUN, (i - 1) * 0.29, -1.33, -0.7, 0.25);
    bake(hip);
    return hip;
  });

  const torso = pivot(root, 0, 1.45, 0);
  rbox(torso, 1.5, 0.4, 1.05, GUN, 0, 0.12, 0, 0.15);
  add(torso, cylG(1.3, 0.95, 1.9, 4), RED, 0, 1.25, 0, 0, PI / 4, 0, 1, 1, 0.78);
  rbox(torso, 1.25, 1.05, 0.1, STEEL, 0, 1.4, -0.66, 0.12).rotation.x = -0.09;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(torso, icoG(0), GUN, sx * 0.52, 1.4 + sy * 0.42, -0.74, 0, 0, 0, 0.06);
  add(torso, boxG(0.5, 0.09, 0.06), GLOW, 0, 1.68, -0.74, -0.09, 0, 0); // 入錢位（發光）
  rbox(torso, 0.7, 0.36, 0.1, GUN, 0, 1.12, -0.72, 0.2).rotation.x = -0.09;
  add(torso, boxG(0.6, 0.22, 0.04), GLOW, 0, 1.12, -0.77, -0.09, 0, 0);
  for (let i = 0; i < 6; i++) add(torso, boxG(0.04, 0.3, 0.06), STEEL, -0.25 + i * 0.1, 1.12, -0.8, -0.09, 0, 0); // 出糖口鐵柵
  // 背後兩條排氣管
  for (const s of [-1, 1]) {
    add(torso, cylG(0.13, 0.15, 1.0, 10), GUN, s * 0.45, 2.1, 0.7, -0.25, 0, 0);
    add(torso, cylG(0.17, 0.17, 0.1, 10), GLOW, s * 0.45, 2.6, 0.83, -0.25, 0, 0);
  }
  add(torso, cylG(0.82, 0.92, 0.32, 16), GUN, 0, 2.3, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    add(torso, boxG(0.12, 0.36, 0.12), STEEL, Math.cos(a) * 0.88, 2.3, Math.sin(a) * 0.88, 0, -a, 0);
  }
  // 軟糖肩甲：半透明發光糖 + 鋼邊 + 糖晶刺
  for (const s of [-1, 1]) {
    const m = s < 0 ? DROP_P : DROP_G;
    add(torso, cylG(0.42, 0.66, 0.55, 10), m, s * 1.32, 2.22, 0);
    add(torso, sphG(12), m, s * 1.32, 2.48, 0, 0, 0, 0, 0.42, 0.26, 0.42);
    add(torso, cylG(0.7, 0.7, 0.1, 14), STEEL, s * 1.32, 1.96, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + 0.4;
      spikeTo(torso, V(s * 1.32 + Math.cos(a) * 0.3, 2.45, Math.sin(a) * 0.3), V(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6), 0.07, 0.32, m, 4);
    }
  }
  bake(torso);
  // 側面搖手柄（右邊，繞 x 轉）
  const crank = pivot(torso, 0.86, 1.05, 0.1);
  add(crank, cylG(0.3, 0.3, 0.1, 14), STEEL, 0.05, 0, 0, 0, 0, PI / 2);
  add(crank, boxG(0.08, 0.6, 0.1), GUN, 0.12, 0.25, 0);
  add(crank, cylG(0.07, 0.07, 0.3, 8), GLOW, 0.25, 0.5, 0, 0, 0, PI / 2);
  bake(crank);

  // 頭：鋼籠玻璃波波 + 一粒粒扭蛋 + 發光眼罩
  const head = pivot(torso, 0, 2.45, 0);
  const dome = add(head, sphG(28), GLASS, 0, 0.95, 0, 0, 0, 0, 1.0);
  dome.renderOrder = 2;
  dome.castShadow = false;
  const cage = pivot(head, 0, 0.95, 0);
  for (let i = 0; i < 4; i++) add(cage, torusG(1.0, 0.045, PI, 24), STEEL, 0, 0, 0, 0, (i / 4) * PI, 0);
  add(cage, torusG(1.0, 0.06, PI * 2, 32), STEEL, 0, -0.15, 0, PI / 2, 0, 0);
  add(cage, cylG(0.3, 0.42, 0.22, 10), GUN, 0, 1.02, 0);
  spikeTo(cage, V(0, 1.1, 0), V(0, 1, 0), 0.12, 0.45, STEEL, 4);
  // 眼罩：鋼板 + 兩條嬲嬲發光眼
  rbox(cage, 1.3, 0.36, 0.2, GUN, 0, -0.25, -0.86, 0.2);
  for (const s of [-1, 1]) {
    add(cage, boxG(0.34, 0.09, 0.06), GLOW, s * 0.28, -0.22, -0.97, 0, 0, s * 0.22);
    spikeTo(cage, V(s * 0.62, -0.25, -0.75), V(s, 0.3, -0.4), 0.08, 0.3, STEEL, 4);
  }
  bake(cage);
  const jig = [0, 1, 2, 3].map(() => pivot(head, 0, 0, 0));
  const r = rng(41);
  let n = 0;
  for (let tries = 0; tries < 900 && n < 30; tries++) {
    const x = (r() * 2 - 1) * 0.72;
    const y = 0.2 + r() * 1.0;
    const z = (r() * 2 - 1) * 0.72;
    if (Math.hypot(x, y - 0.95, z) > 0.74) continue;
    const c = BALL_COLS[n % BALL_COLS.length];
    add(jig[n % 4], sphG(12), material(c, { roughness: 0.2, emissive: c, emissiveIntensity: 0.3 }), x, y, z, 0, 0, 0, 0.2);
    n++;
  }

  // 手：粗糖果間前臂 + 鋼手套
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 1.42, 1.95, 0);
    const tilt = pivot(sh, 0, 0, 0);
    tilt.rotation.z = s * 0.16;
    add(tilt, sphG(12), GUN, 0, 0, 0, 0, 0, 0, 0.36);
    add(tilt, cylG(0.26, 0.28, 0.7, 10), GUN, 0, -0.45, 0);
    add(tilt, sphG(12), STEEL, 0, -0.85, 0, 0, 0, 0, 0.3);
    add(tilt, cylG(0.44, 0.36, 1.0, 14), CANDY, 0, -1.4, 0);
    for (const y of [-1.0, -1.85]) add(tilt, cylG(0.46, 0.46, 0.1, 14), STEEL, 0, y, 0);
    rbox(tilt, 0.68, 0.62, 0.66, STEEL, 0, -2.2, 0, 0.18);
    for (let i = 0; i < 4; i++) add(tilt, icoG(0), GUN, -0.24 + i * 0.16, -2.38, -0.33, 0, 0, 0, 0.08);
    spikeTo(tilt, V(s * 0.34, -2.2, 0), V(s, 0, 0), 0.08, 0.3, STEEL, 4);
    bake(tilt);
    return sh;
  });

  g.userData.extra = (t, moving = 0, b) => {
    const chase = moving > 0.8 || b?.mode === 'chase' ? 1 : 0;
    crank.rotation.x = -t * (1.6 + chase * 6);
    const amp = 0.018 + chase * 0.06;
    const sp = 7 + chase * 10;
    jig.forEach((p, i) => {
      p.position.set(Math.sin(t * sp + i * 1.7) * amp, Math.abs(Math.sin(t * sp * 0.8 + i)) * amp * 1.4, Math.cos(t * sp * 1.1 + i * 2.3) * amp);
    });
    head.rotation.y = Math.sin(t * 0.7) * 0.15 * (1 - chase);
    GLOW.emissiveIntensity = 2.2 + Math.sin(t * 4) * 0.5 + chase * 1.2;
  };
  g.userData.extra(0, 0);
  return { g, root, legs, arms, torso, head, labelY: 6.6, starsY: 6.0 };
}

// ======================================================================
// 🧌 Grumblefrost Troll（兇猛大隻冰巨魔）
// ======================================================================
export function buildGrumblefrostRig() {
  const FUR = material(0x3f5f8e, { roughness: 0.95 });
  const FUR_D = material(0x263b5e, { roughness: 0.95 });
  const SKIN = material(0x6c88b0, { roughness: 0.7 });
  const DARK = material(0x101828, { roughness: 0.7 });
  const BONE = material(0xe6dfcc, { roughness: 0.45 });
  const SCARF = (_scarfM ??= new THREE.MeshStandardMaterial({ color: 0xa8a8a8, map: scarfTex(), roughness: 0.9 }));
  const PATCH = material(0x6d4c2f, { roughness: 0.9 });
  const WOOD = material(0x4e3020, { roughness: 0.8 });
  const IRON = material(0x4b5560, { metalness: 0.75, roughness: 0.4 });
  const STRAP = material(0x2b1d14, { roughness: 0.8 });
  const ICE = new THREE.MeshStandardMaterial({ color: 0xbff2ff, transparent: true, opacity: 0.88, roughness: 0.08, emissive: 0x3fbfff, emissiveIntensity: 0.9, flatShading: true });
  const EYE = new THREE.MeshStandardMaterial({ color: 0x9ff6ff, emissive: 0x5fe8ff, emissiveIntensity: 3.2 });

  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const iceCluster = (p, at, dir, size) => {
    const d = dir.clone().normalize();
    spikeTo(p, at, d, 0.14 * size, 0.75 * size, ICE, 5);
    spikeTo(p, at, d.clone().add(V(0.5, -0.1, 0.2)), 0.1 * size, 0.5 * size, ICE, 5);
    spikeTo(p, at, d.clone().add(V(-0.4, -0.15, -0.3)), 0.09 * size, 0.45 * size, ICE, 5);
  };

  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.72, 1.35, 0.25);
    ball(hip, 0.56, 0.72, 0.6, 0, 0, -0.32, 0, FUR);
    rbox(hip, 0.62, 0.6, 0.66, FUR_D, 0, -0.86, 0, 0.35);
    for (let i = 0; i < 4; i++) spikeTo(hip, V(Math.cos(i * 1.6) * 0.28, -0.75, Math.sin(i * 1.6) * 0.28), V(Math.cos(i * 1.6), -1.4, Math.sin(i * 1.6)), 0.1, 0.4, FUR_D, 4);
    rbox(hip, 0.86, 0.3, 1.15, SKIN, 0, -1.2, -0.15, 0.35);
    for (let i = 0; i < 3; i++) spikeTo(hip, V((i - 1) * 0.27, -1.25, -0.7), V((i - 1) * 0.2, -0.4, -1), 0.08, 0.32, BONE, 5);
    bake(hip);
    return hip;
  });

  const torso = pivot(root, 0, 1.35, 0.25);
  ball(torso, 1.1, 0.95, 0.92, 0, 0, 0.72, 0, FUR);
  ball(torso, 1.5, 1.05, 1.1, 0, 0, 1.6, -0.1, FUR);
  ball(torso, 1.3, 0.9, 1.0, 0, 0, 2.15, 0.4, FUR_D); // 駝背
  for (const s of [-1, 1]) {
    ball(torso, 0.72, 0.62, 0.72, 0, s * 1.22, 2.2, 0, FUR);
    iceCluster(torso, V(s * 1.25, 2.65, 0.1), V(s * 0.4, 1, 0.1), 1.3);
    for (let i = 0; i < 3; i++) spikeTo(torso, V(s * 1.35, 1.2 + i * 0.35, 0.2), V(s, -0.6, 0.3), 0.14, 0.5, FUR_D, 4); // 毛
  }
  for (let i = 0; i < 4; i++) iceCluster(torso, V((i % 2 ? 0.3 : -0.3), 2.75 - i * 0.3, 0.75 + i * 0.22), V(i % 2 ? 0.2 : -0.2, 1, 0.6), 1.1 - i * 0.12);
  // 破頸巾（補過）
  add(torso, torusG(0.72, 0.22, PI * 2, 24), SCARF, 0, 2.3, -0.35, PI / 2 + 0.25, 0, 0);
  rbox(torso, 0.32, 0.28, 0.08, PATCH, -0.42, 2.12, -1.04, 0.3);
  for (const [dx, dy] of [[-0.13, 0], [0.13, 0], [0, -0.11], [0, 0.11]]) add(torso, boxG(dx ? 0.03 : 0.1, dx ? 0.1 : 0.03, 0.03), DARK, -0.42 + dx, 2.12 + dy, -1.09);
  bake(torso);
  const tail = pivot(torso, 0.45, 2.05, -0.98);
  add(tail, boxG(0.38, 1.0, 0.08), SCARF, 0, -0.5, 0);
  for (let i = 0; i < 3; i++) spikeTo(tail, V(-0.12 + i * 0.12, -0.98, 0), V(0, -1, 0), 0.06, 0.22, SCARF, 4); // 爛邊
  bake(tail);

  // 頭：低頭向前、粗眉、發光眼、大下巴 + 獠牙
  const head = pivot(torso, 0, 2.3, -0.9);
  ball(head, 0.62, 0.55, 0.6, 0, 0, 0.28, 0.05, FUR);
  rbox(head, 1.0, 0.22, 0.4, FUR_D, 0, 0.42, -0.42, 0.4).rotation.x = 0.25;
  for (const s of [-1, 1]) add(head, boxG(0.42, 0.12, 0.2), DARK, s * 0.2, 0.42, -0.62, 0, 0, -s * 0.32);
  for (const s of [-1, 1]) add(head, sphG(10), EYE, s * 0.22, 0.3, -0.66, 0, 0, -s * 0.25, 0.12, 0.06, 0.06);
  ball(head, 0.22, 0.15, 0.18, 0, 0, 0.17, -0.68, SKIN);
  rbox(head, 0.82, 0.36, 0.6, SKIN, 0, -0.1, -0.42, 0.35);
  for (const s of [-1, 1]) {
    spikeTo(head, V(s * 0.26, 0.04, -0.7), V(s * 0.2, 1, -0.15), 0.08, 0.42, BONE, 6); // 獠牙
    spikeTo(head, V(s * 0.55, 0.38, 0.05), V(s, 0.35, 0.6), 0.16, 0.6, SKIN, 4); // 尖耳
  }
  for (let i = 0; i < 4; i++) add(head, boxG(0.07, 0.09, 0.05), BONE, -0.15 + i * 0.1, 0.06, -0.72); // 下排牙
  for (let i = 0; i < 6; i++) spikeTo(head, V(-0.4 + i * 0.16, 0.6 - Math.abs(i - 2.5) * 0.05, 0.15), V((i - 2.5) * 0.2, 0.8, 1), 0.12, 0.6, FUR_D, 4); // 毛
  iceCluster(head, V(0.15, 0.75, 0.0), V(0.2, 1, 0.3), 0.8);
  bake(head);
  // 冰柱鬍鬚（extra 會擺）
  const beard = pivot(head, 0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.12;
    const len = 0.85 - Math.abs(i - 3) * 0.13;
    spikeTo(beard, V(x, -0.26, -0.55 + Math.abs(x) * 0.3), V(x * 0.15, -1, 0.1), 0.08, len, ICE, 5);
  }
  bake(beard);

  // 手：好長好粗（似猩猩），冰護腕 + 爪；右手揸住大雪鏟（鐵鏟邊有鋸齒 + 冰）
  const arms = [-1, 1].map((s) => {
    const sh = pivot(torso, s * 1.45, 2.15, 0);
    const tilt = pivot(sh, 0, 0, 0);
    tilt.rotation.z = s * 0.14;
    ball(tilt, 0.5, 0.82, 0.5, 0, 0, -0.5, 0, FUR);
    rbox(tilt, 0.64, 0.85, 0.64, FUR, 0, -1.3, 0, 0.4);
    add(tilt, cylG(0.4, 0.44, 0.36, 6), ICE, 0, -1.45, 0);
    for (let i = 0; i < 3; i++) spikeTo(tilt, V(Math.cos(i * 2.1) * 0.38, -1.4, Math.sin(i * 2.1) * 0.38), V(Math.cos(i * 2.1), 0.5, Math.sin(i * 2.1)), 0.07, 0.3, ICE, 4);
    ball(tilt, 0.46, 0.4, 0.5, 0, 0, -1.95, -0.04, SKIN);
    for (let i = 0; i < 4; i++) spikeTo(tilt, V((i - 1.5) * 0.15, -2.1, -0.4), V(0, -0.6, -1), 0.06, 0.26, BONE, 5);
    if (s > 0) {
      const shovel = pivot(tilt, 0, -1.95, -0.05);
      shovel.rotation.x = 0.98;
      add(shovel, cylG(0.08, 0.08, 3.0, 8), WOOD, 0, -0.3, 0);
      for (const y of [0.4, -0.2, -0.9]) add(shovel, cylG(0.1, 0.1, 0.12, 8), STRAP, 0, y, 0);
      add(shovel, cylG(0.07, 0.07, 0.6, 8), IRON, 0, 1.22, 0, 0, 0, PI / 2);
      add(shovel, cylG(0.12, 0.1, 0.3, 8), IRON, 0, -1.75, 0);
      rbox(shovel, 1.15, 1.0, 0.08, IRON, 0, -2.35, 0.04, 0.12);
      for (const sx of [-1, 1]) rbox(shovel, 0.08, 1.0, 0.26, IRON, sx * 0.55, -2.35, -0.06, 0.3);
      for (let i = 0; i < 6; i++) spikeTo(shovel, V(-0.47 + i * 0.19, -2.82, 0.03), V(0, -1, 0), 0.07, 0.2, IRON, 4); // 鋸齒
      iceCluster(shovel, V(0.25, -2.25, -0.08), V(0.2, 0.2, -1), 0.7);
      iceCluster(shovel, V(-0.3, -2.5, -0.08), V(-0.3, 0.1, -1), 0.55);
      bake(shovel);
    }
    bake(tilt);
    return sh;
  });

  g.userData.extra = (t, moving = 0, b) => {
    const chase = moving > 0.8 || b?.mode === 'chase' ? 1 : 0;
    tail.rotation.x = Math.sin(t * 2.2) * 0.12 - 0.1 - chase * 0.35;
    tail.rotation.z = Math.sin(t * 1.6) * 0.1;
    head.rotation.y = chase ? Math.sin(t * 6) * 0.1 : Math.sin(t * 0.6) * 0.18;
    head.rotation.x = chase ? -0.12 : Math.sin(t * 1.1) * 0.04;
    ICE.emissiveIntensity = 0.8 + Math.sin(t * 3) * 0.3;
    EYE.emissiveIntensity = 3 + Math.sin(t * 4) * 0.6 + chase * 1.5;
    beard.rotation.z = Math.sin(t * 2.5) * 0.04;
  };
  g.userData.extra(0, 0);
  return { g, root, legs, arms, torso, head, labelY: 5.7, starsY: 5.1 };
}

// ======================================================================
// 🐉 Glacius the Frost Dragon
// ======================================================================
// rig.dragon：俾打 Boss 嘅邏輯叫（lead 寫）
//   setFly(k) 0..1：翼打開 + 拍（extra 入面郁）、腳收起
//   setBreath(k) 0..1：開口 + 噴霜（沿 -z，k=1 大約 12 單位長）
//   setTired(k) 0..1：頭垂到地、翼垂低、喘氣
//   setCurse(n)：n = 3..0 剩幾粒 Krampus 詛咒碎晶（0 = 胸口、1 = 頸、2 = 背；>= n 嘅收埋）；n > 0 身上有紅色裂紋
//   setFreed(k) 0..1：詛咒色走晒，冰變光藍白 + 閃閃
//   roar(k) 0..1：頭舉高 + 開大口
//   mouth / heart：Object3D（噴霜起點；胸口碎晶位置）
export function buildGlaciusRig() {
  // 每隻自己嘅物料（setCurse / setFreed 會改顏色，唔可以用共用 cache）
  const flat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.12, flatShading: true, ...o });
  const ICE = flat(0x8ccff7, { emissive: 0x123f6a, emissiveIntensity: 0.4 });
  const ICE_D = flat(0x4a8fd0, { emissive: 0x0c2c55, emissiveIntensity: 0.35 });
  const BELLY = flat(0xe2f5ff, { roughness: 0.3, emissive: 0x2a5a80, emissiveIntensity: 0.2 });
  const CRYSTAL = flat(0xc9f3ff, { transparent: true, opacity: 0.86, emissive: 0x4cc8ff, emissiveIntensity: 0.9, roughness: 0.08 });
  const BONE = flat(0xeaf6ff, { roughness: 0.35, emissive: 0x6aa8d8, emissiveIntensity: 0.25 });
  const MANE = flat(0xf3fbff, { roughness: 0.5, emissive: 0x9ad4f4, emissiveIntensity: 0.35 });
  const MOUTH = flat(0x1b3a66, { roughness: 0.6 });
  const MEMB = new THREE.MeshStandardMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.6, roughness: 0.1, metalness: 0.1, emissive: 0x2a8fe0, emissiveIntensity: 0.75, side: THREE.DoubleSide, depthWrite: false, flatShading: true });
  const EYE = new THREE.MeshStandardMaterial({ color: 0x8ff8ff, emissive: 0x6ff0ff, emissiveIntensity: 3.2, roughness: 0.2 });
  const CURSE = flat(0x5a0a3a, { emissive: 0xff1f6a, emissiveIntensity: 2.0, roughness: 0.15 });
  const CRACK = new THREE.MeshBasicMaterial({ color: 0xff2a6a, transparent: true, opacity: 0.9 });
  const BREATH_OUT = new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const BREATH_IN = new THREE.MeshBasicMaterial({ color: 0xeafcff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const look0 = { ice: ICE.color.clone(), iceE: ICE.emissive.clone(), iceD: ICE_D.color.clone(), cr: CRYSTAL.emissive.clone(), eye: EYE.emissive.clone() };

  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);
  const skip = (o) => ((o.userData.mmSkip = true), o);

  // ---------- 身 ----------
  const torso = pivot(root, 0, 2.4, 0);
  add(torso, icoG(1), ICE, 0, 0, 0, 0, 0, 0, 1.25, 1.1, 1.95);
  add(torso, icoG(1), ICE, 0, 0.15, -1.35, 0, 0, 0, 1.15, 1.15, 1.05);
  add(torso, icoG(1), ICE, 0, 0.05, 1.35, 0, 0, 0, 1.05, 1.0, 1.0);
  add(torso, icoG(1), ICE_D, 0, 0.52, 0.05, 0, 0, 0, 0.85, 0.62, 1.85);
  for (let i = 0; i < 7; i++) {
    const z = -1.9 + i * 0.55;
    add(torso, icoG(0), BELLY, 0, -0.98 + Math.abs(z + 0.2) * 0.06, z, 0, 0, 0, 0.78, 0.18, 0.33);
  }
  for (let i = 0; i < 7; i++) {
    const z = -1.7 + i * 0.55;
    const h = 0.75 + Math.sin((i / 6) * PI) * 0.35;
    spikeTo(torso, V(0, 0.95 + Math.sin((i / 6) * PI) * 0.15, z), V(0, 1, 0.45), 0.2, h, CRYSTAL, 4);
    if (i % 2 === 0) for (const s of [-1, 1]) spikeTo(torso, V(s * 0.45, 0.85, z + 0.1), V(s * 0.6, 1, 0.5), 0.1, 0.4, CRYSTAL, 4);
  }
  bake(torso);
  const heart = pivot(torso, 0, -0.05, -2.3); // 胸口（玩家打嘅碎晶）

  // ---------- 腳 ----------
  const knees = [];
  function makeLeg(parent, s, x, y, z, front) {
    const hip = pivot(parent, s * x, y, z);
    if (front) {
      add(hip, icoG(1), ICE, 0, -0.35, 0, 0, 0, 0, 0.48, 0.78, 0.55);
      add(hip, icoG(0), CRYSTAL, s * 0.35, 0.05, 0, 0, 0, s * 0.4, 0.22, 0.45, 0.3);
    } else {
      add(hip, icoG(1), ICE, 0, -0.3, 0.05, 0, 0, 0, 0.6, 0.85, 0.78);
    }
    bake(hip);
    const knee = pivot(hip, 0, front ? -1.0 : -0.95, front ? 0.05 : -0.2);
    const ank = front ? V(0, -0.85, -0.12) : V(0, -0.75, 0.35);
    limb(knee, V(0, 0.1, 0), ank, front ? 0.34 : 0.38, 0.24, ICE_D, 7);
    add(knee, icoG(1), ICE_D, ank.x, ank.y, ank.z, 0, 0, 0, 0.22);
    const foot = V(0, ank.y - 0.22, ank.z - 0.18);
    add(knee, icoG(1), ICE, foot.x, foot.y, foot.z, 0, 0, 0, 0.36, 0.17, 0.48);
    for (let i = 0; i < 3; i++) spikeTo(knee, V((i - 1) * 0.17, foot.y - 0.05, foot.z - 0.32), V((i - 1) * 0.25, -0.35, -1), 0.06, 0.28, BONE, 4);
    spikeTo(knee, V(0, foot.y, foot.z + 0.35), V(0, -0.2, 1), 0.05, 0.2, BONE, 4);
    bake(knee);
    knees.push({ knee, front });
    return hip;
  }
  const legs = [-1, 1].map((s) => makeLeg(root, s, 0.95, 2.15, 1.25, false));
  const arms = [-1, 1].map((s) => makeLeg(root, s, 0.88, 2.3, -1.35, true));

  // ---------- 頸（一節節） ----------
  const NECK_N = 5;
  const SEG = 0.72;
  const neck = [];
  let parent = pivot(torso, 0, 0.45, -2.0);
  const neckBase = parent;
  for (let i = 0; i < NECK_N; i++) {
    const p = i === 0 ? parent : pivot(parent, 0, 0, -SEG);
    const k = 1 - i * 0.06;
    add(p, icoG(1), ICE, 0, 0, -SEG / 2, 0, 0, 0, 0.48 * k, 0.5 * k, 0.64);
    add(p, icoG(1), BELLY, 0, -0.22 * k, -SEG / 2, 0, 0, 0, 0.32 * k, 0.27 * k, 0.56);
    spikeTo(p, V(0, 0.38 * k, -SEG / 2 + 0.05), V(0, 1, 0.5), 0.13, 0.55 - i * 0.04, CRYSTAL, 4);
    if (i >= 2) for (const s of [-1, 1]) spikeTo(p, V(s * 0.2, 0.32, -0.2), V(s * 0.7, 0.6, 0.9), 0.1, 0.5, MANE, 4); // 霜毛
    bake(p);
    neck.push(p);
    parent = p;
  }
  // ---------- 頭 ----------
  const head = pivot(parent, 0, 0, -SEG);
  const HS = 1.25; // 頭大啲（威啲）
  head.scale.setScalar(HS);
  add(head, icoG(1), ICE, 0, 0.05, -0.1, 0, 0, 0, 0.52, 0.44, 0.62);
  add(head, cylG(0.2, 0.34, 1.0, 6), ICE, 0, -0.02, -0.85, -PI / 2, 0, 0, 1.1, 1, 0.72);
  add(head, cylG(0.08, 0.16, 0.95, 5), ICE_D, 0, 0.2, -0.75, -PI / 2 - 0.12, 0, 0, 1, 1, 0.8); // 鼻樑
  add(head, icoG(0), MOUTH, 0, -0.2, -0.75, 0, 0, 0, 0.24, 0.05, 0.5);
  for (const s of [-1, 1]) {
    add(head, icoG(1), ICE_D, s * 0.26, 0.27, -0.33, 0, 0, s * 0.25, 0.17, 0.09, 0.36); // 眉骨
    add(head, sphG(12), EYE, s * 0.29, 0.13, -0.4, 0, s * 0.35, 0, 0.075, 0.085, 0.15); // 藍眼
    add(head, sphG(8), EYE, s * 0.09, 0.1, -1.33, 0, 0, 0, 0.035); // 鼻孔
    for (let i = 0; i < 3; i++) spikeTo(head, V(s * (0.21 - i * 0.03), -0.17, -1.05 + i * 0.22), V(0, -1, 0), 0.035, 0.16, BONE, 4);
    spikeTo(head, V(s * 0.4, -0.02, 0.0), V(s * 0.8, -0.1, 0.6), 0.1, 0.55, CRYSTAL, 4); // 面頰冰鰭
    spikeTo(head, V(s * 0.34, 0.22, -0.1), V(s * 0.22, 0.55, 0.85), 0.1, 1.45, CRYSTAL, 5); // 主角
    for (let j = 0; j < 3; j++) spikeTo(head, V(s * (0.13 + j * 0.13), 0.38 - j * 0.04, 0.05 + j * 0.05), V(s * (0.15 + j * 0.3), 1, 0.35 + j * 0.15), 0.06, 0.65 - j * 0.12, CRYSTAL, 4); // 冰柱皇冠
    spikeTo(head, V(s * 0.15, 0.3, 0.35), V(s * 0.4, -0.2, 1), 0.12, 0.7, MANE, 4);
  }
  spikeTo(head, V(0, 0.4, -0.05), V(0, 1, 0.15), 0.07, 0.75, CRYSTAL, 4);
  spikeTo(head, V(0, 0.35, 0.35), V(0, 0.3, 1), 0.14, 0.75, MANE, 4);
  bake(head);
  // 下巴（開口）
  const jaw = skip(pivot(head, 0, -0.18, -0.25));
  add(jaw, cylG(0.14, 0.27, 0.95, 6), ICE_D, 0, -0.06, -0.5, -PI / 2, 0, 0, 1, 1, 0.5);
  add(jaw, icoG(1), BELLY, 0, -0.1, -0.2, 0, 0, 0, 0.22, 0.1, 0.35);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) spikeTo(jaw, V(s * (0.15 - i * 0.03), 0.0, -0.8 + i * 0.25), V(0, 1, 0), 0.03, 0.13, BONE, 4);
  bake(jaw);
  const mouth = pivot(head, 0, -0.2, -1.3);

  // ---------- 噴霜 ----------
  const breath = skip(pivot(mouth, 0, 0, 0));
  const BL = 12;
  const cone1 = add(breath, cylG(0.06, 2.2, BL, 18, true), BREATH_OUT, 0, 0, -BL / 2, -PI / 2, 0, 0);
  const cone2 = add(breath, cylG(0.04, 1.0, BL * 0.9, 14, true), BREATH_IN, 0, 0, -BL * 0.45, -PI / 2, 0, 0);
  const flare = add(breath, icoG(1), BREATH_IN, 0, 0, -0.1, 0, 0, 0, 0.35);
  for (const m of [cone1, cone2, flare]) m.castShadow = false;
  const PN = 70;
  const ppos = new Float32Array(PN * 3);
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const PMAT = new THREE.PointsMaterial({ color: 0xdff6ff, size: 0.75, map: dotTex(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const parts = new THREE.Points(pgeo, PMAT);
  parts.frustumCulled = false;
  breath.add(parts);
  const prnd = rng(7);
  const pseed = Array.from({ length: PN }, () => [prnd(), prnd() * PI * 2, prnd()]);
  breath.visible = false;

  // ---------- 尾（一節節） ----------
  const TAIL_N = 8;
  const tail = [];
  parent = pivot(torso, 0, 0.15, 2.05);
  const TSEG = 0.62;
  for (let i = 0; i < TAIL_N; i++) {
    const p = i === 0 ? parent : pivot(parent, 0, 0, TSEG);
    const k = 1 - i / (TAIL_N + 1.5);
    add(p, icoG(1), ICE, 0, 0, TSEG / 2, 0, 0, 0, 0.45 * k, 0.42 * k, 0.45);
    add(p, icoG(1), BELLY, 0, -0.18 * k, TSEG / 2, 0, 0, 0, 0.3 * k, 0.24 * k, 0.38);
    spikeTo(p, V(0, 0.34 * k, TSEG / 2), V(0, 1, 0.6), 0.12 * k + 0.03, 0.5 * k + 0.12, CRYSTAL, 4);
    if (i === TAIL_N - 1) {
      // 尾尖：三塊冰晶刀
      spikeTo(p, V(0, 0, TSEG * 0.8), V(0, 0.1, 1), 0.16, 1.0, CRYSTAL, 4);
      for (const s of [-1, 1]) spikeTo(p, V(s * 0.06, 0.05, TSEG * 0.7), V(s * 0.8, 0.35, 0.8), 0.11, 0.7, CRYSTAL, 4);
    }
    bake(p);
    tail.push(p);
    parent = p;
  }

  // ---------- 翼（冰晶膜 + 骨） ----------
  // 翼本身座標：x = 向外、z = 向後
  function membrane(pts) {
    const pos = [];
    for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0].toArray(), ...pts[i].toArray(), ...pts[i + 1].toArray());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return geo;
  }
  const wings = [-1, 1].map((s) => {
    const rootW = skip(pivot(torso, s * 0.7, 0.85, -0.75));
    rootW.rotation.order = 'YXZ';
    const E = V(s * 2.0, 0.35, -0.15);
    const W = V(s * 1.9, 0.3, 0.25); // 相對手肘
    const F = [V(s * 1.7, -0.25, 1.3), V(s * 0.8, -0.45, 2.35), V(s * -0.5, -0.55, 2.7)];
    const T = V(s * 1.1, -0.45, 2.55); // 內塊後面
    limb(rootW, V(0, 0, 0), E, 0.15, 0.1, BONE, 7);
    add(rootW, icoG(1), BONE, 0, 0, 0, 0, 0, 0, 0.2);
    add(rootW, membrane([V(0, -0.05, 0), E, T, V(0, -0.35, 2.1)]), MEMB, 0, 0, 0).castShadow = false;
    bake(rootW);
    const elbow = pivot(rootW, E.x, E.y, E.z);
    elbow.rotation.order = 'YXZ';
    add(elbow, icoG(1), BONE, 0, 0, 0, 0, 0, 0, 0.14);
    limb(elbow, V(0, 0, 0), W, 0.1, 0.07, BONE, 7);
    add(elbow, icoG(1), BONE, W.x, W.y, W.z, 0, 0, 0, 0.11);
    F.forEach((f, i) => {
      const tip = W.clone().add(f);
      limb(elbow, W, tip, 0.065, 0.025, BONE, 6);
      spikeTo(elbow, tip, f, 0.05, 0.35 - i * 0.05, CRYSTAL, 4);
    });
    spikeTo(elbow, W, V(s * 0.6, 0.6, -0.5), 0.08, 0.5, CRYSTAL, 4); // 翼爪
    const Tl = T.clone().sub(E);
    add(elbow, membrane([V(0, 0, 0), W, W.clone().add(F[0]), W.clone().add(F[1]), W.clone().add(F[2]), Tl]), MEMB, 0, 0, 0).castShadow = false;
    // 膜上面嘅冰晶紋（細碎晶）
    for (let i = 0; i < 4; i++) {
      const a = W.clone().add(F[i % 3].clone().multiplyScalar(0.45 + (i % 2) * 0.15));
      add(elbow, icoG(0), CRYSTAL, a.x, a.y + 0.02, a.z, 0.3 * i, i, 0, 0.12, 0.04, 0.2);
    }
    bake(elbow);
    return { s, rootW, elbow };
  });

  // ---------- 詛咒碎晶 + 裂紋 ----------
  function shard(par, pos, dir, size) {
    const grp = skip(pivot(par, pos.x, pos.y, pos.z));
    grp.quaternion.setFromUnitVectors(Y, dir.clone().normalize());
    add(grp, icoG(0), CURSE, 0, size * 0.55, 0, 0, 0, 0, size * 0.28, size * 0.75, size * 0.28);
    add(grp, icoG(0), CURSE, size * 0.22, size * 0.35, 0.05, 0, 0, -0.5, size * 0.17, size * 0.5, size * 0.17);
    add(grp, icoG(0), CURSE, -size * 0.2, size * 0.3, -0.08, 0.3, 0, 0.55, size * 0.15, size * 0.42, size * 0.15);
    add(grp, icoG(0), CURSE, 0.05, size * 0.22, size * 0.2, -0.6, 0, 0.1, size * 0.12, size * 0.35, size * 0.12);
    bake(grp);
    return grp;
  }
  const shards = [
    shard(heart, V(0, 0, 0.1), V(0, -0.25, -1), 1.0), // 0 胸口
    shard(neck[1], V(0.25, 0.3, -0.35), V(0.5, 1, 0.1), 0.8), // 1 頸
    shard(torso, V(-0.3, 1.0, 0.55), V(-0.35, 1, 0.2), 0.9), // 2 背
  ];
  const cracks = skip(pivot(torso, 0, 0, 0));
  const ell = (phi, z) => {
    const q = Math.sqrt(Math.max(0, 1 - (z / 1.95) ** 2));
    return V(1.27 * Math.cos(phi) * q, 1.12 * Math.sin(phi) * q, z);
  };
  const cr = rng(19);
  for (let c = 0; c < 7; c++) {
    let phi = (c % 2 ? 0 : PI) + (cr() - 0.5) * 1.4;
    let z = -1.3 + cr() * 2.4;
    let prev = ell(phi, z);
    for (let k = 0; k < 4; k++) {
      phi += (cr() - 0.5) * 0.6;
      z += (cr() - 0.3) * 0.45;
      const next = ell(phi, z);
      limb(cracks, prev, next, 0.035, 0.03, CRACK, 4).castShadow = false;
      prev = next;
    }
  }
  bake(cracks);

  // ---------- 放咗之後嘅閃閃 ----------
  const SN = 46;
  const spos = new Float32Array(SN * 3);
  const sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  const SMAT = new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, map: dotTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparkles = new THREE.Points(sgeo, SMAT);
  sparkles.frustumCulled = false;
  sparkles.visible = false;
  skip(sparkles);
  torso.add(sparkles);
  const sr = rng(3);
  const sseed = Array.from({ length: SN }, () => [sr() * PI * 2, sr() * 2 - 1, sr(), sr()]);

  // ---------- 狀態 ----------
  const st = { fly: 0, breath: 0, tired: 0, roar: 0, curse: 3, freed: 0 };
  const C_CURSE = new THREE.Color(0xc23a8a);
  const C_FREE_ICE = new THREE.Color(0xd6f6ff);
  const C_FREE_E = new THREE.Color(0x58c8ff);
  const tmp = new THREE.Color();
  function applyLook() {
    const cursed = st.curse > 0 ? 1 - st.freed : 0;
    const f = st.freed;
    ICE.color.copy(look0.ice).lerp(tmp.set(0x9fb8f0), cursed * 0.35).lerp(C_FREE_ICE, f * 0.75);
    ICE.emissive.copy(look0.iceE).lerp(tmp.set(0x3a1040), cursed * 0.5).lerp(C_FREE_E, f * 0.5);
    ICE_D.color.copy(look0.iceD).lerp(tmp.set(0x6a5aa8), cursed * 0.35).lerp(tmp.set(0x8fdcff), f * 0.7);
    CRYSTAL.emissive.copy(look0.cr).lerp(tmp.set(0xffffff), f * 0.4);
    EYE.emissive.copy(look0.eye).lerp(C_CURSE, cursed * 0.55);
    EYE.color.copy(EYE.emissive);
    cracks.visible = cursed > 0.02;
    shards.forEach((sh, i) => (sh.visible = i < st.curse && f < 1));
    sparkles.visible = f > 0.01;
  }

  const REST = [0.6, 0.2, 0.05, -0.1, -0.2, -0.55]; // 最後一個 = 頭
  const ROAR = [0.95, 0.4, 0.2, 0.05, -0.05, -0.35];
  const BREATH = [0.42, 0.12, -0.05, -0.15, -0.25, -0.12];
  const TIRED = [-0.2, -0.3, -0.32, -0.25, -0.18, 1.0];
  const FLY = [0.3, 0.1, 0.0, -0.05, -0.08, -0.25];

  g.userData.extra = (t, moving = 0, b) => {
    const chase = moving > 0.8 || b?.mode === 'chase' ? 1 : 0;
    const { fly, breath: br, tired, roar } = st;
    // 頸 + 頭
    for (let i = 0; i <= NECK_N; i++) {
      let a = REST[i];
      a += (ROAR[i] - REST[i]) * roar + (BREATH[i] - REST[i]) * br + (TIRED[i] - REST[i]) * tired + (FLY[i] - REST[i]) * fly * (1 - br);
      a += Math.sin(t * 1.1 - i * 0.6) * 0.045 * (1 - tired) * (1 - br);
      if (i < NECK_N) neck[i].rotation.x = a;
      else head.rotation.x = a;
    }
    neckBase.rotation.y = Math.sin(t * 0.55) * 0.18 * (1 - br) * (1 - tired) * (1 - chase * 0.6);
    head.rotation.y = -neckBase.rotation.y * 0.6;
    head.rotation.z = Math.sin(t * 0.8) * 0.05 * (1 - br);
    // 下巴
    const pant = tired * (0.22 + Math.sin(t * 7) * 0.1);
    jaw.rotation.x = -Math.max(0.03 + Math.sin(t * 1.3) * 0.02 + chase * 0.08, br * 0.7, roar * 0.85, pant);
    // 喘氣：身大力起伏
    if (tired > 0) torso.scale.y *= 1 + Math.sin(t * 7) * 0.035 * tired;
    // 翼
    const spread = clamp01(Math.max(fly, roar * 0.75, chase * 0.2, tired * 0.45));
    const flap = fly * Math.sin(t * 6.5) * 0.6 + roar * Math.sin(t * 3) * 0.08 + Math.sin(t * 1.4) * 0.03;
    for (const w of wings) {
      const s = w.s;
      w.rootW.rotation.y = s * lerp(-1.15, 0.05, spread);
      w.rootW.rotation.z = s * (lerp(0.75, 0.12, spread) + flap - tired * 0.85);
      w.rootW.rotation.x = lerp(0.25, 0, spread) + tired * 0.15;
      w.elbow.rotation.y = s * lerp(2.25, 0.1, spread) + s * fly * Math.sin(t * 6.5 - 0.8) * 0.18;
      w.elbow.rotation.z = s * (lerp(-0.35, 0, spread) + fly * Math.sin(t * 6.5 - 0.6) * 0.25 - tired * 0.3);
    }
    // 腳：飛嗰陣收起（animateRig 已經擺咗 rotation.x，喺上面再拉）
    if (fly > 0) {
      for (const l of legs) l.rotation.x = lerp(l.rotation.x, -0.7, fly);
      for (const a of arms) a.rotation.x = lerp(a.rotation.x, 0.35, fly);
    }
    for (const { knee, front } of knees) knee.rotation.x = Math.sin(t * 1.2) * 0.02 + fly * (front ? -1.3 : 1.1) + tired * (front ? -0.15 : 0.1);
    // 尾
    tail.forEach((p, i) => {
      p.rotation.y = Math.sin(t * (1.4 + chase * 1.6) - i * 0.45) * (0.07 + chase * 0.08 + fly * 0.03);
      const base = i === 0 ? 0.35 : i < 4 ? 0.08 : -0.08;
      p.rotation.x = base * (1 - fly * 0.6) + tired * (i === 0 ? 0.2 : 0.04) + Math.sin(t * 1.1 - i * 0.5) * 0.025;
    });
    // 噴霜
    breath.visible = br > 0.01;
    if (!breath.visible) breath.scale.setScalar(0.001); // 收埋時細到冇（Box3 唔好計佢）
    else {
      breath.scale.set((0.35 + br * 0.65) / HS, (0.35 + br * 0.65) / HS, br / HS);
      const fl = 0.75 + Math.sin(t * 43) * 0.15 + Math.sin(t * 27) * 0.1;
      BREATH_OUT.opacity = 0.2 * fl * br;
      BREATH_IN.opacity = 0.42 * fl * br;
      cone1.rotation.y = t * 3;
      cone2.rotation.y = -t * 5;
      flare.scale.setScalar(0.3 + 0.08 * Math.sin(t * 31));
      PMAT.opacity = 0.9 * br;
      for (let i = 0; i < PN; i++) {
        const [o, a, r] = pseed[i];
        const u = (o + t * 1.6) % 1;
        const rad = u * 2.0 * (0.25 + r * 0.75);
        const aa = a + t * 2 + u * 3;
        ppos[i * 3] = Math.cos(aa) * rad;
        ppos[i * 3 + 1] = Math.sin(aa) * rad;
        ppos[i * 3 + 2] = -u * BL;
      }
      pgeo.attributes.position.needsUpdate = true;
    }
    // 詛咒：碎晶同裂紋一閃一閃
    if (st.curse > 0 && st.freed < 1) {
      CURSE.emissiveIntensity = 1.7 + Math.sin(t * 3.2) * 0.6;
      CRACK.opacity = (0.45 + Math.sin(t * 2.4) * 0.3) * (1 - st.freed);
    }
    EYE.emissiveIntensity = 3 + Math.sin(t * 2.5) * 0.4 - tired * 1.2 + chase * 0.6;
    // 放咗：閃閃
    if (sparkles.visible) {
      SMAT.opacity = st.freed * (0.65 + Math.sin(t * 9) * 0.3);
      for (let i = 0; i < SN; i++) {
        const [a, z, r, o] = sseed[i];
        const u = (o + t * 0.25) % 1;
        const rr = 1.5 + r * 0.6;
        spos[i * 3] = Math.cos(a + t * 0.4) * rr;
        spos[i * 3 + 1] = -0.8 + u * 3.2;
        spos[i * 3 + 2] = z * 2.6;
      }
      sgeo.attributes.position.needsUpdate = true;
    }
  };

  const dragon = {
    mouth,
    heart,
    setFly: (k) => (st.fly = clamp01(k)),
    setBreath: (k) => (st.breath = clamp01(k)),
    setTired: (k) => (st.tired = clamp01(k)),
    roar: (k = 1) => (st.roar = clamp01(k)),
    setCurse: (n) => {
      st.curse = Math.max(0, Math.min(3, Math.round(n)));
      applyLook();
    },
    setFreed: (k) => {
      st.freed = clamp01(k);
      applyLook();
    },
    state: st,
  };
  applyLook();
  g.userData.extra(0, 0);

  // 預覽用：'sig' = 飛 + 噴霜；'jump' = 攰；'roar'；'freed'；其他 = 平時
  const pose = (mode, t = 0) => {
    dragon.setFly(mode === 'sig' ? 1 : 0);
    dragon.setBreath(mode === 'sig' ? 1 : 0);
    dragon.setTired(mode === 'jump' ? 1 : 0);
    dragon.roar(mode === 'roar' ? 1 : 0);
    dragon.setCurse(mode === 'freed' ? 0 : mode === 'jump' ? 1 : 3);
    dragon.setFreed(mode === 'freed' ? 1 : 0);
    g.userData.extra(t, 0, { mode: 'guard' });
  };
  return { g, root, legs, arms, torso, head, neck, tail, dragon, pose, labelY: 7.0, starsY: 6.3 };
}
