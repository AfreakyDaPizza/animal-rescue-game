// 🧬 XENOARCH REX（Issue #25 小朋友：Fusion 寵物 = Glaciernorath（冰霸王龍）+ Royal Skywhale（世界鯨））
// 一隻好大嘅霸王龍身 + 鯨魚：成身鱗片、背上一排鯨魚背鰭、兩邊大鯨魚胸鰭、尾尾係鯨魚尾鰭（兩瓣）、
// 喉嚨同肚有鯨魚嘅坑紋（藍鯨嗰種）、頭頂有噴氣孔（間中噴雪霧）、紫色發光眼；青苔 + 冰嘅顏色（背脊上面長滿青苔同冰晶）
// 身邊有 5 個細細嘅浮島圍住轉：上面青苔草地 + 細樹 + 冰晶，下面石頭 + 吊住嘅冰柱（又青苔又冰）
// 骨架同行路方式跟 Glaciernorath（真恐龍咁行：盤骨擺、身反方向轉、腳踝屈）
// 動畫：浮島轉圈上落、鰭郁、呼吸、尾鰭上下擺（好似鯨魚游水）、頭四圍望；大約每 12 秒抬頭吼（下顎向下張大口）
// 面向 -z。回傳 Group：userData.animate(time, moving)、userData.height、userData.move

import * as THREE from 'three';
import { specialK } from './petAnim.js'; // 🐾 Issue #39：簽名動作
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, pivot, slab } from './modelKit.js';
import { roarNow, ROAR_EVERY } from './tundraPets.js'; // 吼聲同 Glaciernorath 共用（main.js 睇近唔近先出聲）

const PI = Math.PI;
const glowMat = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const skinMat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...extra });
const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra });
const iceMat = (color = 0x9fd8ff, k = 0.35, opacity = 0.92) => new THREE.MeshStandardMaterial({ color, emissive: 0x2196f3, emissiveIntensity: k, roughness: 0.12, metalness: 0.1, transparent: opacity < 1, opacity, flatShading: true });
function mbox(parent, w, h, d, m, x, y, z, round = 0.25) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m;
  return mesh;
}
const prismGeo = new THREE.CylinderGeometry(0.7, 1, 1, 6);
const prismTipGeo = new THREE.ConeGeometry(0.7, 0.8, 6);
function crystal(parent, x, y, z, r, len, m, rx = 0, rz = 0) {
  const p = pivot(parent, x, y, z);
  p.rotation.set(rx, 0, rz);
  const body = new THREE.Mesh(prismGeo, m);
  body.scale.set(r, len, r);
  body.position.y = len / 2;
  body.castShadow = true;
  p.add(body);
  const tip = new THREE.Mesh(prismTipGeo, m);
  tip.scale.set(r, r * 1.6, r);
  tip.position.y = len + r * 0.64;
  p.add(tip);
  return p;
}
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
// 細粒（雪花／孢子）一團，回傳 update(t, boost)
function sparkleCloud(parent, n, { color = 0xe1f5fe, size = 0.08, r = 1, h = 1.5, y0 = 0, speed = 0.4, swirl = 1 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: i * 2.399, k: (i * 0.618) % 1, s: 0.6 + ((i * 7) % 5) / 6, rr: 0.4 + ((i * 13) % 7) / 10 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, pm);
  pts.frustumCulled = false;
  parent.add(pts);
  return (t, boost = 0) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const k = (s.k + t * speed * s.s) % 1;
      const a = s.a + t * swirl * s.s;
      const rr = r * s.rr * (1 + boost * 0.8);
      pos[i * 3] = Math.cos(a) * rr;
      pos[i * 3 + 1] = y0 + k * h;
      pos[i * 3 + 2] = Math.sin(a) * rr;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

// ---- 焊埋（同一個 pivot、同一隻物料嘅細嘢合埋一個 mesh：鱗片、青苔、坑紋，唔會太多 draw call）----
function makeBatch() {
  const jobs = new Map(); // parent → Map(material → [geo])
  const tmp = new THREE.Object3D();
  return {
    add(parent, geo, m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      tmp.position.set(x, y, z);
      tmp.rotation.set(rx, ry, rz);
      tmp.scale.set(sx, sy, sz);
      tmp.updateMatrix();
      const g = (geo.index ? geo.toNonIndexed() : geo.clone());
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
      g.applyMatrix4(tmp.matrix);
      if (!jobs.has(parent)) jobs.set(parent, new Map());
      const byMat = jobs.get(parent);
      if (!byMat.has(m)) byMat.set(m, []);
      byMat.get(m).push(g);
    },
    flush() {
      for (const [parent, byMat] of jobs) for (const [m, geos] of byMat) {
        const mesh = new THREE.Mesh(mergeGeometries(geos), m);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
      }
      jobs.clear();
    },
  };
}
// 成個 group 入面唔郁嘅 mesh 焊埋（同物料一個 mesh）：浮島用，少好多 draw call
function bakeGroup(g) {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const byMat = new Map();
  const old = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal'].includes(name)) geo.deleteAttribute(name);
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(geo);
    old.push(o);
  });
  for (const o of old) o.removeFromParent();
  for (const c of [...g.children]) if (!c.isMesh) c.removeFromParent();
  for (const [m, geos] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}
const scaleGeo = new THREE.BoxGeometry(1, 1, 1);
const tuftGeo = new THREE.DodecahedronGeometry(1, 0);

// 鯨魚背鰭（側面形狀：前面圓、向後掃、後邊凹）
const DORSAL = [[0.6, 0], [0.45, 0.35], [0.15, 0.8], [-0.25, 1.15], [-0.62, 1.3], [-0.48, 1.0], [-0.5, 0.6], [-0.62, 0.2], [-0.6, 0]];
// 座頭鯨胸鰭（長、窄、前邊有一粒粒凸起）：x = 前後、y = 長度（向下）
const FLIPPER = [[0.32, 0.1], [0.44, -0.5], [0.46, -1.3], [0.36, -2.2], [0.18, -2.95], [-0.02, -3.2], [-0.12, -2.8], [-0.18, -1.9], [-0.26, -1.0], [-0.34, -0.3], [-0.3, 0.1]];
// 鯨魚尾鰭（兩瓣）：x = 左右、y = 前後（負 = 向後）
const FLUKE = [[0, 0.25], [0.5, 0.12], [1.3, -0.15], [2.05, -0.62], [2.2, -0.86], [1.75, -0.86], [1.05, -0.72], [0.38, -0.86], [0, -0.58], [-0.38, -0.86], [-1.05, -0.72], [-1.75, -0.86], [-2.2, -0.86], [-2.05, -0.62], [-1.3, -0.15], [-0.5, 0.12]];
// 頭後面嘅鰭冠（細啲，向後掃）
const CREST = [[0.45, 0], [0.3, 0.4], [-0.05, 0.75], [-0.55, 0.95], [-0.4, 0.6], [-0.45, 0.25], [-0.5, 0]];

// ================= 🏝️ 細浮島：上面青苔 + 細樹 + 冰晶，下面石 + 冰柱 =================
function floatingIsland(parent, r, seed, mats) {
  const g = pivot(parent);
  const rnd = (k) => hash(seed * 17 + k);
  // 上面青苔草地（凹凸）+ 草邊
  const top = new THREE.Mesh(tuftGeo, mats.moss);
  top.scale.set(r, r * 0.28, r * 0.92);
  top.position.y = 0.05;
  top.castShadow = true;
  g.add(top);
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.92, r * 0.22, 9), mats.moss2);
  grass.position.y = -r * 0.05;
  g.add(grass);
  // 泥 + 石（越落越窄）
  const dirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.62, r * 0.45, 9), mats.dirt);
  dirt.position.y = -r * 0.36;
  dirt.castShadow = true;
  g.add(dirt);
  const rockC = new THREE.Mesh(new THREE.ConeGeometry(r * 0.64, r * 1.35, 8), mats.rock);
  rockC.rotation.x = PI;
  rockC.position.y = -r * 1.25;
  rockC.castShadow = true;
  g.add(rockC);
  // 底下嘅冰：冰晶 + 冰柱
  crystal(g, 0, -r * 1.75, 0, r * 0.18, r * 0.7, mats.ice, PI);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + rnd(i);
    const rr = r * (0.4 + rnd(i + 9) * 0.35);
    const l = r * (0.35 + rnd(i + 3) * 0.55);
    const ic = new THREE.Mesh(new THREE.ConeGeometry(r * 0.07, l, 5), i % 2 ? mats.ice : mats.ice2);
    ic.rotation.x = PI;
    ic.position.set(Math.cos(a) * rr, -r * (0.55 + (0.62 - rr / r) * 1.2) - l / 2, Math.sin(a) * rr);
    g.add(ic);
  }
  // 上面：細松樹（頂有雪）或者圓樹
  const nTrees = 1 + Math.floor(rnd(4) * 2);
  for (let i = 0; i < nTrees; i++) {
    const a = rnd(10 + i) * PI * 2;
    const rr = r * (0.2 + rnd(20 + i) * 0.4);
    const tx = Math.cos(a) * rr;
    const tz = Math.sin(a) * rr;
    const s = r * (0.55 + rnd(30 + i) * 0.3);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.06, s * 0.08, s * 0.35, 5), mats.bark);
    trunk.position.set(tx, r * 0.2 + s * 0.15, tz);
    g.add(trunk);
    if ((seed + i) % 2) {
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(s * (0.36 - k * 0.09), s * 0.42, 7), mats.pine);
        c.position.set(tx, r * 0.2 + s * (0.42 + k * 0.24), tz);
        c.castShadow = true;
        g.add(c);
        const sn = new THREE.Mesh(new THREE.ConeGeometry(s * (0.2 - k * 0.05), s * 0.14, 7), mats.snow);
        sn.position.set(tx, r * 0.2 + s * (0.58 + k * 0.24), tz);
        g.add(sn);
      }
    } else {
      const ball = new THREE.Mesh(tuftGeo, mats.leaf);
      ball.scale.setScalar(s * 0.32);
      ball.position.set(tx, r * 0.2 + s * 0.5, tz);
      ball.castShadow = true;
      g.add(ball);
      const sn = new THREE.Mesh(tuftGeo, mats.snow);
      sn.scale.set(s * 0.22, s * 0.1, s * 0.22);
      sn.position.set(tx, r * 0.2 + s * 0.74, tz);
      g.add(sn);
    }
  }
  // 冰晶叢 + 發光細菇
  const ca = rnd(40) * PI * 2;
  for (let k = 0; k < 3; k++) crystal(g, Math.cos(ca) * r * 0.55 + (k - 1) * r * 0.1, r * 0.12, Math.sin(ca) * r * 0.55, r * 0.07, r * (0.3 + k * 0.12), k === 1 ? mats.glowIce : mats.ice, (k - 1) * 0.35, (k - 1) * 0.3);
  for (let k = 0; k < 3; k++) {
    const a = ca + PI + (k - 1) * 0.5;
    const m = new THREE.Mesh(new THREE.SphereGeometry(r * 0.08, 6, 4, 0, PI * 2, 0, PI / 2), mats.shroom);
    m.position.set(Math.cos(a) * r * 0.6, r * 0.2, Math.sin(a) * r * 0.6);
    g.add(m);
  }
  // 一細撮雪
  const drift = new THREE.Mesh(tuftGeo, mats.snow);
  drift.scale.set(r * 0.3, r * 0.08, r * 0.25);
  drift.position.set(-Math.cos(ca) * r * 0.45, r * 0.24, -Math.sin(ca) * r * 0.45);
  g.add(drift);
  return bakeGroup(g);
}

let rexCount = 0;
export function buildXenoarchRexModel() {
  const g = new THREE.Group();
  const S = 2.4; // 大過 Glaciernorath（2.2）少少
  const big = pivot(g);
  big.scale.setScalar(S);
  const root = pivot(big);
  const batch = makeBatch();

  // ---- 顏色：青苔綠藍身、冰白肚、鱗片兩隻綠藍、鰭半透明冰藍、紫色眼 ----
  const skin = skinMat(0x3a7d6c);
  const skinDark = skinMat(0x24584f);
  const skinBack = skinMat(0x3f6e43);
  const belly = skinMat(0xd6ecf6, { roughness: 0.45 });
  const pleat = skinMat(0xb2d3e6, { roughness: 0.45 });
  const scaleA = flat(0x479a7f, { roughness: 0.4, metalness: 0.15 });
  const scaleB = flat(0x35807a, { roughness: 0.4, metalness: 0.15 });
  const scaleC = flat(0x2b6a63, { roughness: 0.4, metalness: 0.15 });
  const scaleTop = flat(0x78bccb, { roughness: 0.3, metalness: 0.2 }); // 上面幾行：結咗霜嘅冰藍
  const scaleIce = new THREE.MeshStandardMaterial({ color: 0xa9daf0, roughness: 0.2, metalness: 0.2, flatShading: true, emissive: 0x1e5f8f, emissiveIntensity: 0.2 });
  const moss = flat(0x5e9c38);
  const moss2 = flat(0x86bf45);
  const mossDark = flat(0x3d6e2a);
  const ice = iceMat(0xa9e2ff, 0.4, 0.95);
  const iceGlow = glowMat(0x9ff4ff, 1.3);
  const snowPatch = flat(0xeef7ff);
  const icicleGeo = new THREE.ConeGeometry(0.045, 1, 5);
  const finMat = new THREE.MeshStandardMaterial({ color: 0x6cc9d6, roughness: 0.25, metalness: 0.1, emissive: 0x0e5866, emissiveIntensity: 0.35, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const finEdge = glowMat(0x5ff3ff, 1.6);
  const tooth = glowMat(0xf0fbff, 0.5, { flatShading: true });
  const eyeM = glowMat(0xc77dff, 3.4);
  const eyeCore = glowMat(0xf3e5ff, 4);
  const spotP = glowMat(0xb388ff, 2.0);
  const spotC = glowMat(0x40e0ff, 2.0);
  const mouthGlow = skinMat(0x2a1440, { emissive: 0x4a148c, emissiveIntensity: 0.3 }); // 口入面：深紫（唔好成塊發光）
  const tongue = skinMat(0x9c5fb5, { emissive: 0x4a148c, emissiveIntensity: 0.35 });
  const claw = flat(0xdcefff, { emissive: 0x2a6f9f, emissiveIntensity: 0.25 });
  const HIP = 4.0;

  // 鱗片：喺一個方塊嘅側面／頂鋪一行行菱形鱗（交錯），焊埋
  function scalesSide(p, s, x, yTop, yBot, z0, z1, size = 0.34, mats = [scaleA, scaleB], seed = 0) {
    size *= 0.78;
    let row = 0;
    for (let y = yTop; y > yBot; y -= size * 0.6, row++) {
      for (let z = z0 + (row % 2) * size * 0.5; z < z1; z += size * 0.92) {
        const i = row * 31 + Math.round(z * 10) + seed;
        const r = hash(i);
        const m = row < 2 ? (r < 0.6 ? scaleTop : scaleA) : r < 0.45 ? scaleA : r < 0.8 ? scaleB : scaleC;
        // 每塊鱗：菱形、下邊翹出少少（一塊疊一塊）、大細角度有少少唔同
        batch.add(p, scaleGeo, m, x + s * 0.035, y, z, PI / 4 + (hash(i + 7) - 0.5) * 0.25, 0, s * -0.12, 0.08, size * (0.68 + r * 0.12), size * (0.68 + r * 0.12));
        if (hash(i + 3) < 0.035) batch.add(p, scaleGeo, scaleIce, x + s * 0.07, y, z, PI / 4, 0, 0, 0.07, size * 0.45, size * 0.45); // 間中一塊結咗冰
      }
    }
  }
  function scalesTop(p, y, x0, x1, z0, z1, size = 0.36) {
    let row = 0;
    for (let z = z0; z < z1; z += size * 0.62, row++) {
      for (let x = x0 + (row % 2) * size * 0.5; x < x1; x += size * 0.95) batch.add(p, scaleGeo, hash(row * 17 + Math.round(x * 9)) < 0.5 ? scaleTop : scaleA, x, y + 0.03, z, 0, PI / 4, 0, size * 0.72, 0.09, size * 0.72);
    }
  }
  // 青苔一撮撮（背上）+ 細冰晶
  function mossBed(p, y, w, z0, z1, n, seed) {
    for (let i = 0; i < n * 2; i++) {
      const x = (hash(seed + i) - 0.5) * w;
      const z = z0 + hash(seed + i + 50) * (z1 - z0);
      const s = 0.09 + hash(seed + i + 90) * 0.15;
      const r = hash(seed + i + 130);
      const m = r < 0.38 ? moss : r < 0.66 ? mossDark : r < 0.88 ? moss2 : snowPatch; // 間中一撮雪
      batch.add(p, tuftGeo, m, x, y + s * 0.25, z, 0, hash(i) * 3, 0, s * (1 + r * 0.4), s * 0.45, s);
    }
  }
  // 背甲邊吊住嘅細冰柱（又青苔又冰）
  function icicleRow(p, x, y, z0, z1, step, seed) {
    for (let z = z0, i = 0; z < z1; z += step, i++) {
      const l = 0.12 + hash(seed + i) * 0.22;
      batch.add(p, icicleGeo, i % 3 ? ice : iceGlow, x, y - l / 2, z, PI, 0, 0, 1, l, 1);
    }
  }
  // 鯨魚坑紋（喉／肚底：一條條長長嘅淺色同深色）
  function pleats(p, y, w, z0, z1, k = 0.13) {
    let i = 0;
    for (let x = -w / 2; x <= w / 2 + 1e-6; x += k, i++) batch.add(p, scaleGeo, i % 2 ? pleat : belly, x, y, (z0 + z1) / 2, 0, 0, 0, k * 0.9, 0.08, z1 - z0);
  }
  // 發光斑點（好似深海魚／鯨魚身上嘅光點）
  const spot = (p, x, y, z, r, m) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), m);
    b.position.set(x, y, z);
    b.scale.x = 0.5;
    p.add(b);
    return b;
  };

  // ================= 盤骨 + 身 =================
  const pelvis = pivot(root, 0, HIP, 0.4);
  mbox(pelvis, 2.3, 1.85, 2.0, skin, 0, 0.05, 0, 0.3);
  mbox(pelvis, 1.9, 0.4, 1.8, skinBack, 0, 0.98, 0, 0.2);
  for (const s of [-1, 1]) {
    scalesSide(pelvis, s, s * 1.15, 0.75, -0.35, -0.85, 0.9, 0.34, [scaleA, scaleB], 7);
    mbox(pelvis, 0.22, 0.55, 1.7, belly, s * 1.06, -0.6, 0, 0.45);
  }
  scalesTop(pelvis, 1.18, -0.85, 0.85, -0.8, 0.85);
  for (const s of [-1, 1]) icicleRow(pelvis, s * 0.95, 0.8, -0.85, 0.85, 0.17, 220 + s);
  mossBed(pelvis, 1.2, 1.4, -0.6, 0.7, 10, 3);
  for (const s of [-1, 1]) crystal(pelvis, s * 0.5, 1.15, 0.2, 0.11, 0.45, ice, 0.2, s * -0.4);

  const torso = pivot(pelvis, 0, 0.15, -0.85);
  const chest = pivot(torso); // 呼吸
  mbox(chest, 2.35, 2.05, 1.85, skin, 0, 0, -0.8, 0.32); // 肚
  mbox(chest, 2.25, 2.3, 1.6, skin, 0, -0.1, -2.15, 0.32); // 胸（最深）
  mbox(chest, 1.85, 0.35, 3.1, skinBack, 0, 1.05, -1.45, 0.2); // 背
  mbox(chest, 1.95, 0.6, 3.25, belly, 0, -0.95, -1.45, 0.45); // 肚底（冰白）
  pleats(chest, -1.33, 1.55, -2.9, -0.1);
  for (const s of [-1, 1]) {
    scalesSide(chest, s, s * 1.18, 0.85, -0.4, -2.85, -0.1, 0.36, [scaleA, scaleB], 11 + s);
    mbox(chest, 0.24, 0.75, 2.95, belly, s * 1.06, -0.8, -1.45, 0.45); // 肚邊（白色過渡）
    // 側面發光斑點一行（紫 + 藍）
    for (let i = 0; i < 6; i++) spot(chest, s * 1.2, -0.45 + (i % 2) * 0.12, -0.35 - i * 0.45, 0.07, i % 2 ? spotC : spotP);
  }
  scalesTop(chest, 1.24, -0.85, 0.85, -2.9, -0.05);
  for (const s of [-1, 1]) icicleRow(chest, s * 0.9, 0.9, -2.85, -0.05, 0.17, 200 + s);
  mossBed(chest, 1.25, 1.55, -2.8, -0.1, 18, 21);
  for (let i = 0; i < 5; i++) crystal(chest, (hash(i + 5) - 0.5) * 1.1, 1.22, -0.4 - i * 0.55, 0.08, 0.3 + hash(i) * 0.3, ice, -0.2, (hash(i + 2) - 0.5) * 0.8);
  // 背上係一個細細嘅世界（世界鯨）：雪松仔 + 發光冰晶
  const pineM = flat(0x2e6b3a);
  const snowM = flat(0xf4f9ff);
  const barkM = flat(0x6d4c35);
  const backPine = (p, x, y, z, s) => {
    batch.add(p, new THREE.CylinderGeometry(0.03, 0.04, 0.2, 5), barkM, x, y + 0.08, z);
    for (let k = 0; k < 3; k++) {
      batch.add(p, new THREE.ConeGeometry(s * (0.2 - k * 0.05), s * 0.24, 7), pineM, x, y + 0.18 + s * k * 0.14, z);
      batch.add(p, new THREE.ConeGeometry(s * (0.11 - k * 0.03), s * 0.08, 7), snowM, x, y + 0.26 + s * k * 0.14, z);
    }
  };
  backPine(chest, 0.55, 1.22, -0.85, 1.0);
  backPine(chest, -0.5, 1.22, -1.85, 0.85);
  backPine(chest, 0.45, 1.22, -2.6, 0.7);
  backPine(pelvis, -0.45, 1.18, 0.35, 0.9);
  for (const [x, z, m] of [[-0.55, -0.9, 'c'], [0.5, -1.9, 'p'], [-0.35, -2.7, 'c']]) for (let k = 0; k < 3; k++) crystal(chest, x + (k - 1) * 0.1, 1.22, z + (k % 2) * 0.08, 0.05, 0.22 + k * 0.08, m === 'c' ? spotC : spotP, (k - 1) * 0.3, (k - 1) * 0.35);

  // ---- 背鰭：三塊大鯨魚背鰭（中間最大）+ 每塊有發光邊 ----
  const dorsals = [[-0.4, 0.75], [-1.35, 1.0], [-2.3, 0.82]].map(([z, k], i) => {
    const p = pivot(chest, 0, 1.2, z);
    p.scale.setScalar(k);
    slab(p, DORSAL, 0.14, 0, { plane: 'side', key: 'xr-dorsal', bevel: 0.04, extra: finMat });
    const rim = slab(p, DORSAL.map(([x, y]) => [x * 0.86 - 0.04, y * 0.86 + 0.03]), 0.17, 0, { plane: 'side', key: 'xr-dorsal-in', bevel: 0.01, extra: skinDark });
    rim.position.y = 0.02;
    // 鰭骨（發光線）
    for (let b = 0; b < 3; b++) {
      const bone = mbox(p, 0.05, 0.9 - b * 0.15, 0.05, finEdge, 0, 0.45, 0.1 - b * 0.22, 0.2);
      bone.rotation.x = 0.45 + b * 0.1;
    }
    return p;
  });

  // ---- 兩隻細細嘅霸王龍手（兩隻爪）----
  const arms = [-1, 1].map((s) => {
    const a = pivot(torso, s * 1.0, -0.6, -2.6);
    mbox(a, 0.34, 0.62, 0.36, skin, 0, -0.25, 0, 0.25);
    const fore = pivot(a, 0, -0.52, 0);
    fore.rotation.x = -0.9;
    mbox(fore, 0.28, 0.5, 0.3, skinDark, 0, -0.2, 0, 0.2);
    for (const c of [-1, 1]) crystal(fore, c * 0.07, -0.42, -0.02, 0.045, 0.16, claw, PI - 0.5);
    return { a, fore };
  });

  // ---- 兩隻大鯨魚胸鰭（喺身兩邊，一粒粒凸起，發光前邊）----
  const flippers = [-1, 1].map((s) => {
    const base = pivot(torso, s * 1.15, 0.0, -1.55);
    const p = pivot(base);
    p.rotation.y = s * -0.35; // 鰭面向上少少（前面睇唔會淨係一條棍）
    const fin = slab(p, FLIPPER, 0.16, 0, { plane: 'side', key: 'xr-flip', bevel: 0.05, extra: skin });
    const under = slab(p, FLIPPER.map(([x, y]) => [x * 0.8, y * 0.92 - 0.05]), 0.19, 0, { plane: 'side', key: 'xr-flip-u', bevel: 0.02, extra: belly });
    under.position.x = s * 0.01;
    // 前邊一粒粒凸起（座頭鯨）+ 發光
    for (let i = 0; i < 6; i++) {
      const y = -0.35 - i * 0.48;
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.11 - i * 0.008, 8, 6), i % 2 ? spotC : belly);
      k.position.set(0.44 - (i > 3 ? (i - 3) * 0.1 : 0), y, 0);
      fin.add(k);
    }
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.18), finEdge);
      st.position.set(-0.05, -0.6 - i * 0.6, 0);
      fin.add(st);
    }
    return { base, p, s };
  });

  // ================= 頸 + 頭 =================
  const neck = pivot(torso, 0, 0.4, -2.85);
  const neck1 = pivot(neck);
  neck1.rotation.x = 0.35;
  mbox(neck1, 1.75, 1.65, 1.1, skin, 0, 0.1, -0.35, 0.3);
  mbox(neck1, 1.35, 0.3, 1.0, skinBack, 0, 0.95, -0.35, 0.2);
  mbox(neck1, 1.3, 0.4, 1.0, belly, 0, -0.66, -0.35, 0.3);
  for (const s of [-1, 1]) scalesSide(neck1, s, s * 0.88, 0.75, -0.4, -0.85, 0.15, 0.3, [scaleA, scaleB], 31 + s);
  mossBed(neck1, 1.1, 1.0, -0.8, 0.1, 6, 41);
  const neck2 = pivot(neck1, 0, 0.15, -0.85);
  neck2.rotation.x = -0.25;
  mbox(neck2, 1.55, 1.45, 1.0, skin, 0, 0.05, -0.3, 0.3);
  mbox(neck2, 1.2, 0.28, 0.9, skinBack, 0, 0.82, -0.3, 0.2);
  mbox(neck2, 1.15, 0.5, 0.85, belly, 0, -0.6, -0.3, 0.3);
  pleats(neck2, -0.86, 1.0, -0.75, 0.15, 0.12);
  for (const s of [-1, 1]) scalesSide(neck2, s, s * 0.78, 0.65, -0.35, -0.75, 0.15, 0.28, [scaleA, scaleB], 51 + s);

  const head = pivot(neck2, 0, 0.12, -0.8);
  head.name = 'head';
  head.rotation.x = -0.1;
  // 頭骨：後面好深、口鼻長而闊（霸王龍）＋圓圓嘅鯨魚額頭
  mbox(head, 1.75, 1.5, 1.6, skin, 0, 0.12, -0.55, 0.3);
  mbox(head, 1.5, 1.1, 1.35, skin, 0, 0.0, -1.8, 0.3);
  mbox(head, 1.25, 0.8, 0.85, skin, 0, 0.05, -2.72, 0.4); // 鼻尖（圓）
  for (const s of [-1, 1]) mbox(head, 0.36, 0.22, 0.5, skinBack, s * 0.32, 0.5, -2.75, 0.45); // 鼻孔凸起
  mbox(head, 1.3, 0.3, 2.1, skinBack, 0, 0.62, -1.75, 0.25); // 頭頂
  scalesTop(head, 0.77, -0.5, 0.5, -2.6, -0.9, 0.28);
  // 鯨魚額頭隆起（melon）
  const melon = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), skin);
  melon.scale.set(0.7, 0.42, 0.9);
  melon.position.set(0, 0.62, -1.15);
  head.add(melon);
  // 噴氣孔（兩條縫）
  for (const s of [-1, 1]) mbox(head, 0.1, 0.06, 0.32, skinDark, s * 0.1, 1.03, -1.0, 0.3);
  for (const s of [-1, 1]) {
    scalesSide(head, s, s * 0.88, 0.62, 0.25, -0.75, 0.2, 0.24, [scaleA, scaleB], 61 + s); // 頭後面兩行細鱗（唔好遮住眼）
    mbox(head, 0.14, 0.16, 0.22, skinDark, s * 0.36, 0.3, -3.1, 0.3); // 鼻孔
    mbox(head, 0.22, 0.75, 0.7, skin, s * 0.86, -0.12, -0.2, 0.35); // 腮肌
    // 眉骨（向前凸，好兇）+ 紫色發光眼 + 白熱眼心
    const brow = pivot(head, s * 0.62, 0.78, -1.05);
    brow.rotation.set(-0.15, s * -0.2, s * -0.28);
    mbox(brow, 0.6, 0.3, 0.85, skinBack, 0, 0, 0, 0.3);
    batch.add(brow, tuftGeo, moss2, 0, 0.16, 0.1, 0, 0.4, 0, 0.22, 0.09, 0.3); // 眉上青苔
    crystal(brow, s * 0.14, 0.08, 0.3, 0.07, 0.32, ice, -1.1, s * -0.35);
    const socket = mbox(head, 0.1, 0.36, 0.62, skinDark, s * 0.86, 0.46, -1.02, 0.4); // 眼窩
    socket.rotation.y = s * 0.2;
    const eye = mbox(head, 0.1, 0.27, 0.48, eyeM, s * 0.9, 0.46, -1.04, 0.45); // 紫色發光眼
    eye.rotation.y = s * 0.2;
    const core = mbox(head, 0.06, 0.2, 0.08, eyeCore, s * 0.955, 0.46, -1.06, 0.4); // 白熱直瞳孔
    core.rotation.y = s * 0.2;
    // 眼下發光淚紋
    const tear = mbox(head, 0.05, 0.05, 0.5, spotP, s * 0.86, 0.3, -0.85, 0.3);
    tear.rotation.x = -0.4;
  }
  // 頭後面：兩塊鰭冠（向後掃）+ 中間一排細冰角
  const crests = [-1, 1].map((s) => {
    const p = pivot(head, s * 0.55, 0.75, 0.05);
    p.rotation.set(0.35, s * 0.25, s * -0.45);
    slab(p, CREST, 0.1, 0, { plane: 'side', key: 'xr-crest', bevel: 0.03, extra: finMat });
    mbox(p, 0.04, 0.7, 0.04, finEdge, 0, 0.38, 0.12, 0.2).rotation.x = 0.7;
    return p;
  });
  for (let i = 0; i < 3; i++) crystal(head, 0, 0.9, -0.2 + i * 0.3, 0.1, 0.5 - i * 0.1, ice, 0.6);
  // 上排冰牙
  for (let i = 0; i < 9; i++) batch.add(head, new THREE.ConeGeometry(0.07, 0.32, 5), tooth, -0.48 + i * 0.12, -0.6, -3.02, PI);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) batch.add(head, new THREE.ConeGeometry(0.07, 0.34 - i * 0.02, 5), tooth, s * 0.66, -0.6, -2.75 + i * 0.27, PI);
  // 下顎（大、重；喉底有鯨魚坑紋）
  const jaw = pivot(head, 0, -0.55, -0.3);
  mbox(jaw, 1.45, 0.55, 2.55, skin, 0, -0.2, -1.25, 0.25);
  mbox(jaw, 1.49, 0.26, 2.5, belly, 0, -0.36, -1.22, 0.35); // 下巴下半白色（好似鯨魚）
  mbox(jaw, 1.15, 0.07, 2.25, mouthGlow, 0, 0.09, -1.3, 0.1); // 口入面紫光
  mbox(jaw, 0.6, 0.16, 1.5, tongue, 0, 0.16, -1.15, 0.45); // 脷
  mbox(head, 1.2, 0.06, 2.3, mouthGlow, 0, -0.56, -1.8, 0.1); // 上顎
  pleats(jaw, -0.5, 1.2, -2.4, -0.1, 0.11);
  for (let i = 0; i < 8; i++) batch.add(jaw, new THREE.ConeGeometry(0.065, 0.28, 5), tooth, -0.42 + i * 0.12, 0.16, -2.45, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) batch.add(jaw, new THREE.ConeGeometry(0.065, 0.28, 5), tooth, s * 0.6, 0.16, -2.25 + i * 0.3, 0);
  // 噴氣：雪霧（間中噴）
  const sprayP = pivot(head, 0, 1.05, -1.0);
  const spray = sparkleCloud(sprayP, 36, { color: 0xe8fbff, size: 0.12, r: 0.25, h: 2.6, speed: 1.2, swirl: 3 });
  sprayP.visible = false;

  // ================= 兩隻趾行腳（同 Glaciernorath 一樣嘅骨架）=================
  const THIGH = 1.6;
  const SHIN = 1.55;
  const META = 1.0;
  const legs = [-1, 1].map((s) => {
    const thigh = pivot(pelvis, s * 1.1, -0.15, 0.1);
    mbox(thigh, 1.4, 2.0, 1.75, skin, 0, -0.6, -0.05, 0.32);
    mbox(thigh, 1.1, 0.95, 1.3, skinDark, 0, -1.4, 0.05, 0.25);
    scalesSide(thigh, s, s * 0.7, 0.2, -1.2, -0.8, 0.7, 0.32, [scaleA, scaleB, scaleA], 81 + s);
    for (let i = 0; i < 3; i++) spot(thigh, s * 0.72, -0.3 - i * 0.35, -0.5 + i * 0.4, 0.06, i % 2 ? spotC : spotP);
    const shin = pivot(thigh, 0, -THIGH, 0);
    mbox(shin, 0.78, SHIN + 0.2, 0.85, skin, 0, -SHIN / 2, 0.05, 0.22);
    mbox(shin, 0.6, SHIN * 0.5, 0.55, skinDark, 0, -SHIN * 0.3, 0.4, 0.25);
    scalesSide(shin, s, s * 0.39, -0.1, -1.4, -0.35, 0.45, 0.24, [scaleA, scaleB], 91 + s);
    const meta = pivot(shin, 0, -SHIN, 0);
    mbox(meta, 0.6, META + 0.15, 0.64, skin, 0, -META / 2, 0, 0.22);
    const foot = pivot(meta, 0, -META, 0);
    mbox(foot, 0.8, 0.26, 0.7, skinDark, 0, -0.06, -0.15, 0.22);
    [[-0.28, 0.58, -0.2], [0, 0.78, 0], [0.28, 0.58, 0.2]].forEach(([x, len, ry]) => {
      const toe = pivot(foot, x, -0.08, -0.4);
      toe.rotation.y = ry;
      mbox(toe, 0.24, 0.22, len, skin, 0, -0.03, -len / 2, 0.3);
      crystal(toe, 0, -0.05, -len, 0.075, 0.16, claw, -PI / 2 + 0.35);
    });
    // 腳面青苔
    batch.add(foot, tuftGeo, moss, 0, 0.1, 0.05, 0, 0.5, 0, 0.25, 0.1, 0.25);
    return { thigh, shin, meta, foot, s };
  });

  // ================= 尾：12 節（鱗 + 背上細背鰭）→ 鯨魚尾鰭 =================
  const tail = [];
  let tp = pivot(pelvis, 0, 0.2, 0.95);
  for (let i = 0; i < 12; i++) {
    const q = pivot(tp, 0, 0, i === 0 ? 0 : 0.5);
    const w = 1.9 - i * 0.125;
    mbox(q, w, w * 0.85, 0.62, i % 2 ? skin : skinBack, 0, 0, 0.25, 0.25);
    mbox(q, w * 0.72, 0.12, 0.55, belly, 0, -w * 0.42, 0.25, 0.3);
    if (i < 10) {
      for (const s of [-1, 1]) batch.add(q, scaleGeo, (i + (s > 0 ? 1 : 0)) % 2 ? scaleA : scaleB, s * (w / 2 + 0.02), 0.05, 0.25, PI / 4, 0, 0, 0.08, w * 0.42, w * 0.42);
      batch.add(q, scaleGeo, i % 2 ? scaleB : scaleA, 0, w * 0.43, 0.25, 0, PI / 4, 0, w * 0.35, 0.08, w * 0.35);
    }
    if (i % 2 === 0 && i < 9) mossBed(q, w * 0.43, w * 0.6, 0.05, 0.45, 3, 100 + i);
    if (i >= 1 && i <= 8 && i % 2 === 1) { // 細背鰭
      const f = pivot(q, 0, w * 0.4, 0.25);
      f.scale.setScalar(0.55 - i * 0.03);
      slab(f, DORSAL, 0.12, 0, { plane: 'side', key: 'xr-dorsal-s', bevel: 0.03, extra: finMat });
    }
    if (i % 3 === 1) for (const s of [-1, 1]) spot(q, s * (w / 2 + 0.02), -0.05, 0.25, 0.05, s > 0 ? spotP : spotC);
    tail.push(q);
    tp = q;
  }
  // 尾鰭（兩瓣，打橫）
  const flukeP = pivot(tp, 0, 0, 0.45);
  const fluke = slab(flukeP, FLUKE, 0.26, 0, { plane: 'flat', key: 'xr-fluke', bevel: 0.07, extra: skin });
  fluke.scale.setScalar(0.95);
  const flukeU = slab(flukeP, FLUKE.map(([x, y]) => [x * 0.9, y * 0.85 - 0.03]), 0.3, 0, { plane: 'flat', key: 'xr-fluke-u', bevel: 0.02, extra: belly });
  flukeU.scale.setScalar(0.95);
  flukeU.position.y = -0.04;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const r = mbox(flukeP, 0.6, 0.06, 0.05, finEdge, s * (0.45 + i * 0.55), 0.06, 0.25 + i * 0.12, 0.2);
    r.rotation.y = s * 0.5;
  }

  // ================= 🏝️ 圍住轉嘅浮島（又青苔又冰）=================
  const islandMats = {
    moss: flat(0x6aa83f), moss2: flat(0x4c8a32), dirt: flat(0x6b5a45), rock: flat(0x56657c), bark: flat(0x6d4c35),
    pine: flat(0x2e6b3a), leaf: flat(0x7cb342), snow: flat(0xf4f9ff), ice: iceMat(0xa9e2ff, 0.45, 0.95), ice2: iceMat(0xd9f4ff, 0.3, 0.9),
    glowIce: glowMat(0x7ff3ff, 1.8), shroom: glowMat(0xb388ff, 1.6),
  };
  const orbit = pivot(big, 0, HIP + 0.6, -0.2);
  const islands = [
    { r: 0.85, R: 5.4, y: 1.6, a: 0.2, sp: 0.22 },
    { r: 0.65, R: 5.9, y: 3.4, a: 1.5, sp: 0.22 },
    { r: 1.0, R: 6.2, y: -0.6, a: 2.7, sp: 0.22 },
    { r: 0.6, R: 5.2, y: 4.6, a: 3.9, sp: 0.22 },
    { r: 0.78, R: 6.0, y: 0.8, a: 5.1, sp: 0.22 },
  ].map((o, i) => ({ ...o, g: floatingIsland(orbit, o.r, i + 1, islandMats) }));
  // ================= 腳下：青苔 + 冰光圈、雪花同孢子 =================
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x64ffda, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring1 = new THREE.Mesh(new THREE.RingGeometry(3.3, 3.6, 48), ringMat);
  ring1.rotation.x = -PI / 2;
  ring1.position.y = 0.05;
  big.add(ring1);
  const ringMat2 = ringMat.clone();
  ringMat2.color.set(0xb388ff);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.32, 6), ringMat2);
  ring2.rotation.x = -PI / 2;
  ring2.position.y = 0.06;
  big.add(ring2);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2 + 0.2;
    if (i % 2) crystal(big, Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6, 0.07, 0.15 + (i % 3) * 0.1, ice, Math.sin(a) * 0.4, -Math.cos(a) * 0.4);
    else batch.add(big, tuftGeo, i % 4 ? moss : moss2, Math.cos(a) * 3.5, 0.04, Math.sin(a) * 3.5, 0, a, 0, 0.32, 0.1, 0.32);
  }
  const snowSwirl = sparkleCloud(pivot(big, 0, 0.1, 0), 46, { color: 0xd7f4ff, size: 0.07, r: 4.2, h: 6.5, speed: 0.18, swirl: 0.9 });
  const sporeSwirl = sparkleCloud(pivot(big, 0, 0.1, 0), 30, { color: 0xb9f6ca, size: 0.08, r: 3.4, h: 4.5, speed: 0.12, swirl: -0.6 });
  // 吼嗰陣口度噴出嘅冰 + 青苔碎
  const burstP = pivot(head, 0, -0.45, -3.1);
  burstP.rotation.x = -PI / 2 + 0.15;
  const burst = sparkleCloud(burstP, 40, { color: 0xe1d4ff, size: 0.15, r: 0.55, h: 3.4, speed: 1.4, swirl: 2.5 });
  const burst2 = sparkleCloud(burstP, 24, { color: 0x9cff9c, size: 0.12, r: 0.4, h: 3, speed: 1.2, swirl: -2 });
  burstP.visible = false;

  batch.flush();

  // ================= 動畫 =================
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const ROAR_LEN = 2.7;
  const T0 = 0.4, S0 = -0.95, M0 = 0.85;
  let lastCyc = null;
  let walkPhase = 0;
  let lastT = null;
  let age = 0;
  const phase = (rexCount++ * 5.3 + 6) % ROAR_EVERY;
  g.userData.animate = (t, moving, info) => {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    age += dt;
    const tt = age + phase;
    const cyc = Math.floor(tt / ROAR_EVERY);
    const into = tt - cyc * ROAR_EVERY;
    if (lastCyc !== null && cyc !== lastCyc) roarNow(g);
    lastCyc = cyc;
    g.userData.roarInto = into;
    const rearK = into < ROAR_LEN ? smooth(0, 0.7, into) * (1 - smooth(0.7, 1.05, into)) : 0;
    const lungeK = into < ROAR_LEN ? smooth(0.75, 1.05, into) * (1 - smooth(1.95, ROAR_LEN, into)) : 0;
    const openK = into < ROAR_LEN ? smooth(0.2, 0.85, into) * (1 - smooth(1.95, ROAR_LEN, into)) : 0;
    const shake = lungeK * Math.sin(t * 38) * 0.1 * (1 - smooth(1.2, 1.95, into));
    const roarAny = Math.max(rearK, lungeK);
    const m = moving * (1 - roarAny * 0.85);
    // ---- 行路（同 Glaciernorath 一樣）----
    walkPhase += dt * (3.0 * m + 0.0001);
    const w = walkPhase;
    for (const L of legs) {
      const ph = w + (L.s > 0 ? PI : 0);
      const sw = Math.sin(ph);
      const lift = Math.max(0, Math.cos(ph));
      const th = T0 + sw * 0.5 * m;
      const sh = S0 - lift * 0.75 * m - (1 - lift) * Math.max(0, -sw) * 0.15 * m;
      const me = M0 + lift * 0.55 * m + Math.max(0, -sw) * 0.25 * m;
      L.thigh.rotation.x = th;
      L.shin.rotation.x = sh;
      L.meta.rotation.x = me;
      L.foot.rotation.x = -(th + sh + me) + (Math.max(0, -sw) * 0.35 - lift * 0.15) * m;
    }
    const bob = Math.cos(w * 2) * 0.13 * m;
    const breathe = Math.sin(t * 1.3);
    root.position.y = bob - roarAny * 0.05;
    pelvis.rotation.z = Math.sin(w) * 0.06 * m;
    pelvis.rotation.y = Math.sin(w) * 0.09 * m;
    pelvis.rotation.x = rearK * 0.14 - lungeK * 0.03 + Math.sin(w * 2) * 0.02 * m;
    torso.rotation.y = -Math.sin(w) * 0.12 * m;
    torso.rotation.x = rearK * 0.12 - lungeK * 0.02;
    chest.scale.set(1 + breathe * 0.03, 1 + breathe * 0.04, 1);
    chest.position.y = breathe * 0.025;
    neck.rotation.x = Math.cos(w * 2) * 0.05 * m + rearK * 0.5 - lungeK * 0.02 + breathe * 0.015;
    neck.rotation.y = Math.sin(t * 0.4) * 0.35 * (1 - moving) * (1 - roarAny) + Math.sin(w) * 0.06 * m;
    head.rotation.x = -0.1 - Math.cos(w * 2) * 0.04 * m + rearK * 0.3 + lungeK * 0.22;
    head.rotation.y = shake + Math.sin(t * 0.65) * 0.12 * (1 - moving) * (1 - roarAny);
    head.rotation.z = shake * 0.6;
    // 下顎向 -z 伸出：rotation.x 正數會向上掀 → 用負數，向下張大口（小朋友之前報過 Glaciernorath 「upside down」）
    // 🦖 Issue #39 簽名動作：企定間中低頭嗅地（個頭左右掃），頭冠打開，最後「噴」一聲猛咁抬頭 + 尾大力擺一下
    const sniff = specialK(info, 0.18);
    const sP = sniff > 0 ? info.fk : 0;
    const snort = sniff > 0 ? Math.max(0, Math.sin(((sP - 0.72) / 0.16) * PI)) * (sP > 0.72 && sP < 0.88 ? 1 : 0) : 0;
    neck.rotation.x += -sniff * 0.45 * (1 - snort) + snort * 0.35;
    head.rotation.x += -sniff * 0.25 * (1 - snort);
    head.rotation.y += Math.sin(t * 2.6) * 0.45 * sniff * (1 - snort);
    jaw.rotation.x = -(openK * 0.95 + Math.max(0, Math.sin(t * 0.9)) ** 10 * 0.1 + snort * 0.4 + Math.abs(Math.sin(t * 14)) * 0.06 * sniff);
    arms.forEach(({ a, fore }, i) => {
      a.rotation.x = 0.35 + Math.sin(w + i * PI) * 0.12 * m + Math.sin(t * 1.3 + i) * 0.05 - lungeK * 0.4;
      a.rotation.z = (i ? 1 : -1) * (0.1 + roarAny * 0.35);
      fore.rotation.x = -0.9 - roarAny * 0.4;
    });
    // 胸鰭：向外向後擺（好似喺空氣中游水）；吼嗰陣張開
    for (const F of flippers) {
      const sw = Math.sin(t * 1.4 + (F.s > 0 ? 0 : 0.6)) * 0.12 + Math.sin(w) * 0.1 * m * F.s;
      F.base.rotation.set(0.55 + sw * 0.6 - roarAny * 0.3, F.s * 0.3, F.s * (1.0 + sw + roarAny * 0.45));
    }
    dorsals.forEach((d, i) => (d.rotation.z = Math.sin(t * 1.6 - i * 0.7) * 0.06 + Math.sin(w - i * 0.5) * 0.08 * m));
    crests.forEach((c, i) => (c.rotation.y = (i ? 1 : -1) * (0.25 + Math.sin(t * 2 + i) * 0.08 + openK * 0.3 + sniff * 0.35)));
    // 尾：左右擺 + 鯨魚尾鰭上下拍
    tail.forEach((q, i) => {
      q.rotation.y = -Math.sin(w - i * 0.35) * 0.05 * m + Math.sin(t * 0.8 - i * 0.4) * 0.035 * (1 - m) + Math.sin(sP * PI * 6 - i * 0.5) * 0.07 * sniff;
      q.rotation.x = (i < 3 ? -0.02 : 0.025) + Math.sin(t * 1.5 - i * 0.45) * 0.018 + Math.sin(w * 2 - i * 0.4) * 0.012 * m + rearK * (i < 4 ? -0.05 : 0.02) - lungeK * 0.015;
    });
    flukeP.rotation.x = Math.sin(t * 1.5 - 12 * 0.45) * 0.22 - rearK * 0.1;
    // 🐾 Issue #39：跳（自己彈／主人跳緊）= 腳縮埋、細手舉高、條尾翹起；開心 = 張口笑 + 頭冠打開
    const jk = info && typeof info === 'object' ? (info.jumpK >= 0 ? Math.sin(Math.min(1, info.jumpK) * PI) : info.state === 'air' ? 1 : 0) : 0;
    const hk = info && info.happyK >= 0 ? Math.sin(info.happyK * PI) : 0;
    if (jk + hk > 0) {
      for (const L of legs) {
        L.thigh.rotation.x -= jk * 0.45;
        L.shin.rotation.x += jk * 0.6;
      }
      arms.forEach(({ a }) => (a.rotation.x -= (jk + hk) * 0.6));
      tail.forEach((q, i) => (q.rotation.x -= jk * (i < 6 ? 0.025 : 0.01)));
      jaw.rotation.x -= hk * 0.3;
      crests.forEach((c, i) => (c.rotation.y += (i ? 1 : -1) * hk * 0.3));
    }
    // 浮島：圍住轉 + 上落 + 自己慢慢轉；吼嗰陣轉快啲、飛遠啲
    const spin = 1 + lungeK * 3;
    for (const isl of islands) {
      isl.ang = (isl.ang ?? isl.a) + dt * isl.sp * spin;
      const R = isl.R * (1 + lungeK * 0.18);
      isl.g.position.set(Math.cos(isl.ang) * R, isl.y + Math.sin(t * 0.9 + isl.a * 2) * 0.35, Math.sin(isl.ang) * R);
      isl.g.rotation.set(Math.sin(t * 0.7 + isl.a) * 0.06, -isl.ang * 0.6 + t * 0.1, Math.cos(t * 0.6 + isl.a) * 0.06);
    }
    // 噴氣孔：每 7 秒噴一次雪霧（唔吼嗰陣）
    const blowT = (tt + 3.5) % 7;
    sprayP.visible = blowT < 1.6 && roarAny < 0.05;
    if (sprayP.visible) spray(blowT, 0);
    // 發光
    const k = 1 + Math.max(openK, lungeK) * 0.9;
    eyeM.emissiveIntensity = (3.2 + Math.sin(t * 2.2) * 0.6) * k;
    eyeCore.emissiveIntensity = 3.5 + openK * 3;
    spotP.emissiveIntensity = (1.6 + Math.sin(t * 3) * 0.6) * k;
    spotC.emissiveIntensity = (1.6 + Math.sin(t * 3 + PI) * 0.6) * k;
    finEdge.emissiveIntensity = (1.4 + Math.sin(t * 2.4) * 0.4) * k;
    mouthGlow.emissiveIntensity = 0.3 + openK * 0.6;
    islandMats.glowIce.emissiveIntensity = 1.6 + Math.sin(t * 2.5) * 0.5;
    ring1.rotation.z = t * 0.3;
    ring2.rotation.z = -t * 0.5;
    ring1.scale.setScalar(1 + lungeK * 0.4 + Math.sin(t * 2) * 0.04);
    ring2.scale.setScalar(1 + lungeK * 0.6);
    ringMat.opacity = 0.4 + Math.sin(t * 2.5) * 0.1 + lungeK * 0.35;
    snowSwirl(t, lungeK);
    sporeSwirl(t, lungeK);
    burstP.visible = lungeK > 0.05;
    if (burstP.visible) {
      burst(into, lungeK);
      burst2(into * 0.9, lungeK);
    }
  };
  // 即刻吼（Fusion 出場動畫用）：將自己個鐘推到下一個吼嘅時間
  g.userData.roarNow = () => {
    age = Math.ceil((age + phase) / ROAR_EVERY) * ROAR_EVERY - phase - 0.001;
  };
  g.userData.move = 'walk';
  g.userData.height = 6.1 * S;
  g.userData.signature = true; // 🐾 Issue #39：嗅地 + 噴氣
  g.userData.fidgets = ['look', 'stretch', 'hop', 'look', 'wiggle'];
  return g;
}

export const FUSION_MODELS = { 'Xenoarch Rex': buildXenoarchRexModel };
