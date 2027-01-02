// 🐉 New Year 2027 龍 v2（Issue #41，2027-01-02 小朋友：「THE DRAGON EVENT LOOK UGLY」）—— 全部原創設計
//
// buildWisherDragon()：（舊 Dragon Wisher；而家 Wisher 係 🧙 Wishing Master 老伯伯，呢條龍縮細做佢嘅龍仔拍檔）翡翠綠 + 金色嘅東方長龍（冇翼），成條身盤喺圓台上面兜一個圈、身上一波波咁郁，
//   頭抬高望住你、鹿角金角、長龍鬚、白鬍鬚、紅金色火焰鬃毛、背脊一排火焰鰭，前爪捧住一粒會發光轉嘅「願望明珠」。
// buildMountDragon()：🐲 騎嘅龍 = 紅金色嘅西方飛龍：流線型身、一對大翼（翼骨 + 翼膜，拍翼時手肘會屈）、向後彎嘅角、
//   背脊金刺、尾尖有葉形尾鰭，馬鞍喺背（鞍面高 MOUNT_SEAT）。
//
// 點樣做到「一條身」郁得順：條身係一條「脊骨管」（spineBody）：每格計一次脊骨上面 N 個點 → 每個點一圈頂點（橢圓切面），
//   上面係鱗片色、肚係金色（頂點色），鱗片花紋係 canvas 貼圖，鱗片邊會發微光（emissiveMap）。幾百個頂點，CPU 計好平。
//   鰭／刺用 InstancedMesh（一個 draw call），頭入面唔郁嘅零件按物料焊埋（bakeGroup）。冇 PointLight（發光 + Bloom）。
// 兩條龍都面向 -z；每個 build 回傳 { group, animate(t, opts) }。

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const TAU = PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

// ---------------- 🎨 貼圖：鱗片（灰階，乘頂點色）+ 鱗片邊發光 ----------------
let SCALE_TEX = null;
function scaleTextures() {
  if (SCALE_TEX) return SCALE_TEX;
  const S = 128;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return c;
  };
  const base = mk();
  const glow = mk();
  const b = base.getContext('2d');
  const g = glow.getContext('2d');
  b.fillStyle = '#6a6a6a';
  b.fillRect(0, 0, S, S);
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  const rows = 4;
  const cols = 4;
  const w = S / cols;
  const h = S / rows;
  // 由下面畫上去：上一行鱗片蓋住下一行嘅頂（好似魚鱗）
  for (let r = rows; r >= -1; r--) {
    for (let cI = -1; cI <= cols; cI++) {
      const x = cI * w + (r % 2 ? w / 2 : 0) + w / 2;
      const y = r * h;
      const grd = b.createRadialGradient(x, y - h * 0.1, 1, x, y, w * 0.62);
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(0.55, '#d8d8d8');
      grd.addColorStop(0.85, '#9a9a9a');
      grd.addColorStop(1, '#4a4a4a');
      b.fillStyle = grd;
      b.beginPath();
      b.moveTo(x - w * 0.55, y - h * 0.2);
      b.quadraticCurveTo(x - w * 0.55, y + h * 0.95, x, y + h * 1.05);
      b.quadraticCurveTo(x + w * 0.55, y + h * 0.95, x + w * 0.55, y - h * 0.2);
      b.closePath();
      b.fill();
      b.strokeStyle = '#3a3a3a';
      b.lineWidth = 2.5;
      b.stroke();
      // 發光：鱗片邊一條幼光
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x - w * 0.5, y + h * 0.35);
      g.quadraticCurveTo(x - w * 0.48, y + h * 0.95, x, y + h * 1.0);
      g.quadraticCurveTo(x + w * 0.48, y + h * 0.95, x + w * 0.5, y + h * 0.35);
      g.stroke();
    }
  }
  const mkTex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  SCALE_TEX = { map: mkTex(base, true), glow: mkTex(glow, true) };
  return SCALE_TEX;
}

let GLOW_TEX = null;
function glowTex() {
  if (GLOW_TEX) return GLOW_TEX;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 64, 64);
  GLOW_TEX = new THREE.CanvasTexture(c);
  return GLOW_TEX;
}

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
function mesh(parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}
const piv = (parent, x = 0, y = 0, z = 0) => {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
};
// 一個 group 入面「直接」嘅 mesh：同一隻物料嘅焊做一舊（唔郁嘅零件），少好多 draw call
function bakeGroup(group) {
  const byMat = new Map();
  for (const o of [...group.children]) {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep) continue;
    o.updateMatrix();
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(o.matrix);
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
    group.remove(o);
  }
  for (const [mat, list] of byMat) {
    const m = new THREE.Mesh(list.length > 1 ? mergeGeometries(list) : list[0], mat);
    m.castShadow = true;
    group.add(m);
  }
}

// 兩點之間擺一舊「骨」（圓柱，y 軸 = 由 a 去 b）
function placeSeg(o, a, b, r = null) {
  _v.subVectors(b, a);
  const len = _v.length() || 0.001;
  o.position.copy(a).addScaledVector(_v, 0.5);
  o.quaternion.setFromUnitVectors(UP, _v.multiplyScalar(1 / len));
  if (r !== null) o.scale.set(r, len, r);
  else o.scale.y = len;
}

// ---------------- 🦴 脊骨管（一條郁得嘅身）----------------
// rings：幾多圈；seg：每圈幾多點；prof(s) → [闊, 高]；col(s, a) → THREE.Color（a = 切面角，-PI/2 = 肚）
function spineBody({ rings, seg = 14, prof, back, belly, mat, vRepeat = 1 }) {
  const n = rings * (seg + 1);
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const col = new Float32Array(n * 3);
  const idx = [];
  const cBack = new THREE.Color(back);
  const cBelly = new THREE.Color(belly);
  const cc = new THREE.Color();
  for (let i = 0; i < rings; i++) {
    const s = i / (rings - 1);
    for (let j = 0; j <= seg; j++) {
      const k = i * (seg + 1) + j;
      const a = (j / seg) * TAU - PI / 2; // j = 0 → 肚
      uv[k * 2] = (j / seg) * 4;
      uv[k * 2 + 1] = s * rings * 0.25 * vRepeat;
      const bellyK = THREE.MathUtils.smoothstep(-Math.sin(a), 0.25, 0.75); // 肚嗰邊 = 1
      cc.copy(cBack).lerp(cBelly, bellyK);
      col[k * 3] = cc.r;
      col[k * 3 + 1] = cc.g;
      col[k * 3 + 2] = cc.b;
      if (i < rings - 1 && j < seg) {
        const a0 = k;
        const a1 = k + 1;
        const b0 = k + seg + 1;
        const b1 = b0 + 1;
        idx.push(a0, b0, a1, a1, b0, b1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  const body = new THREE.Mesh(geo, mat);
  body.castShadow = true;
  body.frustumCulled = false; // 每格改頂點：bounding sphere 唔準
  const P = Array.from({ length: rings }, () => new THREE.Vector3());
  const T = Array.from({ length: rings }, () => new THREE.Vector3());
  const N = Array.from({ length: rings }, () => new THREE.Vector3(0, 1, 0));
  const B = Array.from({ length: rings }, () => new THREE.Vector3(1, 0, 0));
  const W = new Float32Array(rings);
  const H = new Float32Array(rings);
  for (let i = 0; i < rings; i++) [W[i], H[i]] = prof(i / (rings - 1));
  const cosA = [];
  const sinA = [];
  for (let j = 0; j <= seg; j++) {
    const a = (j / seg) * TAU - PI / 2;
    cosA.push(Math.cos(a));
    sinA.push(Math.sin(a));
  }
  // P 已經填好（由叫嘅人）→ 計框架 + 頂點
  function update() {
    for (let i = 0; i < rings; i++) {
      const a = P[Math.max(0, i - 1)];
      const b = P[Math.min(rings - 1, i + 1)];
      T[i].subVectors(b, a).normalize();
      // 「上」= 世界向上投影落切面（肚向地）；差唔多垂直嗰陣用返上一圈
      const d = T[i].dot(UP);
      if (Math.abs(d) < 0.96) N[i].copy(UP).addScaledVector(T[i], -d).normalize();
      else if (i > 0) N[i].copy(N[i - 1]).addScaledVector(T[i], -N[i - 1].dot(T[i])).normalize();
      B[i].crossVectors(T[i], N[i]).normalize();
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j <= seg; j++) {
        const k = (i * (seg + 1) + j) * 3;
        const x = cosA[j] * W[i];
        const y = sinA[j] * H[i];
        pos[k] = P[i].x + B[i].x * x + N[i].x * y;
        pos[k + 1] = P[i].y + B[i].y * x + N[i].y * y;
        pos[k + 2] = P[i].z + B[i].z * x + N[i].z * y;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { body, P, T, N, B, W, H, rings, update };
}

// 背脊一排鰭（InstancedMesh）：每個鰭喺脊骨上面，塊鰭企喺「前後 + 上」嗰個平面
function finGeometry(kind = 'flame') {
  const s = new THREE.Shape();
  if (kind === 'flame') {
    s.moveTo(-0.5, 0);
    s.quadraticCurveTo(-0.45, 0.55, -0.05, 1.0);
    s.quadraticCurveTo(0.05, 0.6, 0.2, 0.72);
    s.quadraticCurveTo(0.25, 0.35, 0.5, 0);
  } else { // spike（西方龍嘅刺）
    s.moveTo(-0.45, 0);
    s.quadraticCurveTo(-0.1, 0.4, 0.25, 1.0);
    s.quadraticCurveTo(0.2, 0.45, 0.45, 0);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -0.03);
  return g;
}
function finRow(count, mat, kind) {
  const im = new THREE.InstancedMesh(finGeometry(kind), mat, count);
  im.castShadow = true;
  im.frustumCulled = false;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return im;
}
// 擺第 k 塊鰭：脊骨第 i 圈，高 size（塊鰭 x = 向後）
const _X = new THREE.Vector3();
function setFin(im, k, sp, i, size, lean = 0.35, lift = 0.85) {
  _X.copy(sp.T[i]).multiplyScalar(-1); // 向尾
  _w.copy(sp.N[i]).addScaledVector(_X, lean).normalize(); // 向後斜少少
  _v.crossVectors(_X, _w).normalize();
  _X.crossVectors(_w, _v).normalize();
  _m.makeBasis(_X, _w, _v);
  _m.scale(_s.set(size, size, 1));
  _m.setPosition(sp.P[i].x + sp.N[i].x * sp.H[i] * lift, sp.P[i].y + sp.N[i].y * sp.H[i] * lift, sp.P[i].z + sp.N[i].z * sp.H[i] * lift);
  im.setMatrixAt(k, _m);
}

// 一條龍鬚（幾節，每節一個 pivot，郁起嚟好似喺水入面飄）
function whisker(parent, mat, len, n, dir) {
  const segs = [];
  let p = parent;
  const geo = new THREE.CylinderGeometry(0.018, 0.026, 1, 5).translate(0, 0.5, 0);
  for (let k = 0; k < n; k++) {
    const pv = piv(p, 0, k === 0 ? 0 : len / n, 0);
    const m = mesh(pv, geo, mat, 0, 0, 0, 1 - k * 0.12, len / n, 1 - k * 0.12);
    m.castShadow = false;
    segs.push(pv);
    p = pv;
  }
  segs[0].rotation.set(dir.x, dir.y, dir.z);
  return segs;
}

// ======================================================================
// 🐉 DRAGON WISHER（翡翠東方龍）
// ======================================================================
export function buildWisherDragon() {
  const tex = scaleTextures();
  const M = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, map: tex.map, emissive: 0xffd36b, emissiveMap: tex.glow, emissiveIntensity: 0.55, roughness: 0.38, metalness: 0.3 }),
    jade: std(0x17a870, { roughness: 0.4, metalness: 0.25, emissive: 0x0b5a3a, emissiveIntensity: 0.25 }),
    jadeDark: std(0x0c6b47, { roughness: 0.45, metalness: 0.2 }),
    gold: std(0xffc94a, { metalness: 0.8, roughness: 0.25, emissive: 0x8a5a00, emissiveIntensity: 0.45 }),
    goldGlow: std(0xffe08a, { metalness: 0.5, roughness: 0.3, emissive: 0xffb300, emissiveIntensity: 1.1 }),
    fin: std(0xff6a3d, { roughness: 0.45, emissive: 0xff3d00, emissiveIntensity: 0.55, side: THREE.DoubleSide }),
    mane: std(0xff4d2e, { roughness: 0.5, emissive: 0xd81b00, emissiveIntensity: 0.5 }),
    maneGold: std(0xffb74d, { roughness: 0.45, emissive: 0xff8f00, emissiveIntensity: 0.55 }),
    beard: std(0xfff8e7, { roughness: 0.85, emissive: 0x3a3a30, emissiveIntensity: 0.2 }),
    eye: std(0xfff3a0, { emissive: 0xffc400, emissiveIntensity: 2.6 }),
    pupil: std(0x150800, { roughness: 0.2 }),
    teeth: std(0xfffdf5, { roughness: 0.3 }),
    mouth: std(0x7a1020, { roughness: 0.6 }),
    claw: std(0xfff1c4, { metalness: 0.4, roughness: 0.3 }),
    pearl: new THREE.MeshStandardMaterial({ color: 0xfff7e0, emissive: 0xffd9a0, emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.1 }),
  };
  const G = {
    ball: new THREE.SphereGeometry(1, 18, 14),
    ballLo: new THREE.SphereGeometry(1, 10, 8),
    cone: new THREE.ConeGeometry(1, 1, 10),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
    box: new THREE.BoxGeometry(1, 1, 1),
  };
  const group = new THREE.Group();
  const RINGS = 70;
  const NECK = 0.2; // s < NECK = 頸
  const prof = (s) => {
    let r;
    if (s < 0.05) r = 0.4 + (s / 0.05) * 0.06;
    else if (s < 0.24) r = 0.46 + ((s - 0.05) / 0.19) * 0.32;
    else r = 0.78 * Math.pow(Math.max(0, 1 - (s - 0.24) / 0.76), 0.8) + 0.06; // max：浮點數唔好變負（pow → NaN）
    return [r, r * 1.1];
  };
  const sp = spineBody({ rings: RINGS, seg: 16, prof, back: 0x19b377, belly: 0xffd25e, mat: M.body });
  group.add(sp.body);

  // 背脊火焰鰭（由頸到尾）+ 尾尖火焰毛
  const FIN_IDX = [];
  for (let i = 3; i < RINGS - 3; i += 2) FIN_IDX.push(i); // 每 2 圈一塊
  const fins = finRow(FIN_IDX.length, M.fin, 'flame');
  fins.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FIN_IDX.length * 3), 3);
  FIN_IDX.forEach((i, k) => fins.setColorAt(k, new THREE.Color().setHSL(0.03 + (k / FIN_IDX.length) * 0.09 + (k % 2) * 0.03, 1, 0.62)));
  group.add(fins);
  const tailTuft = new THREE.Group();
  group.add(tailTuft);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    mesh(tailTuft, G.cone, k % 2 ? M.maneGold : M.mane, Math.cos(a) * 0.12, 0.35, Math.sin(a) * 0.12, 0.16, 0.9, 0.16, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
  }
  mesh(tailTuft, G.cone, M.maneGold, 0, 0.55, 0, 0.2, 1.2, 0.2);
  bakeGroup(tailTuft);

  // ---- 🐲 頭（面向 -z）----
  const head = new THREE.Group();
  head.scale.setScalar(1.4);
  group.add(head);
  const skull = piv(head);
  mesh(skull, G.ball, M.jade, 0, 0.05, 0.05, 0.52, 0.46, 0.6);
  mesh(skull, G.ball, M.jade, 0, 0.0, -0.55, 0.38, 0.27, 0.62); // 鼻樑
  mesh(skull, G.ball, M.jadeDark, 0, 0.13, -0.6, 0.26, 0.12, 0.5); // 鼻背
  mesh(skull, G.ball, M.gold, 0, -0.02, -1.08, 0.24, 0.16, 0.14); // 鼻頭
  for (const s of [-1, 1]) {
    mesh(skull, G.ballLo, M.pupil, s * 0.11, 0.02, -1.18, 0.05, 0.04, 0.04); // 鼻孔
    mesh(skull, G.ball, M.jadeDark, s * 0.25, 0.26, -0.25, 0.2, 0.09, 0.3, 0.25, s * 0.25, 0); // 眉骨
    mesh(skull, G.ball, M.eye, s * 0.3, 0.16, -0.32, 0.11, 0.1, 0.09);
    mesh(skull, G.ball, M.pupil, s * 0.36, 0.16, -0.36, 0.025, 0.08, 0.025); // 豎瞳
    mesh(skull, G.cone, M.gold, s * 0.34, 0.33, -0.15, 0.06, 0.32, 0.06, -0.9, 0, s * 0.5); // 眉毛金刺
    // 上唇金邊 + 獠牙
    mesh(skull, G.box, M.gold, s * 0.2, -0.16, -0.7, 0.05, 0.05, 0.62, 0, s * -0.12, 0);
    mesh(skull, G.cone, M.teeth, s * 0.2, -0.27, -0.88, 0.04, 0.18, 0.04, PI, 0, 0);
    mesh(skull, G.cone, M.teeth, s * 0.22, -0.25, -0.55, 0.03, 0.12, 0.03, PI, 0, 0);
    // 🦌 鹿角金角：主枝 + 兩個叉
    const horn = piv(skull, s * 0.24, 0.36, 0.22);
    horn.rotation.set(0.95, s * 0.2, s * -0.38);
    mesh(horn, G.cone, M.gold, 0, 0.45, 0, 0.08, 0.95, 0.08);
    mesh(horn, G.cyl, M.gold, 0, 0.2, 0, 0.085, 0.42, 0.085);
    mesh(horn, G.cone, M.gold, s * 0.12, 0.42, 0.02, 0.045, 0.42, 0.045, 0, 0, s * -0.9);
    mesh(horn, G.cone, M.gold, s * -0.02, 0.66, -0.1, 0.04, 0.34, 0.04, -0.8, 0, s * 0.3);
    mesh(horn, G.cone, M.goldGlow, 0, 0.94, 0, 0.03, 0.12, 0.03);
    // 🔥 腮邊鬃毛（紅 + 金，向後）
    for (let k = 0; k < 4; k++) {
      mesh(skull, G.cone, k % 2 ? M.maneGold : M.mane, s * (0.42 + k * 0.03), -0.05 + k * 0.12, 0.25 + k * 0.08, 0.1, 0.75 - k * 0.08, 0.1, PI / 2 + 0.25 + k * 0.15, 0, s * (0.6 - k * 0.05));
    }
  }
  // 頭頂鬃毛
  for (let k = 0; k < 5; k++) mesh(skull, G.cone, k % 2 ? M.maneGold : M.mane, (k - 2) * 0.09, 0.42, 0.38 + Math.abs(k - 2) * 0.04, 0.11, 0.8, 0.11, PI / 2 + 0.55, 0, (k - 2) * 0.12);
  // 額頭金色寶石
  mesh(skull, G.ballLo, M.goldGlow, 0, 0.32, -0.42, 0.08, 0.06, 0.08);
  bakeGroup(skull);
  // 下巴（會郁）+ 白鬍鬚
  const jaw = piv(head, 0, -0.16, -0.05);
  mesh(jaw, G.ball, M.jade, 0, -0.08, -0.5, 0.3, 0.12, 0.6);
  mesh(jaw, G.ball, M.mouth, 0, 0.0, -0.5, 0.24, 0.06, 0.52);
  mesh(jaw, G.ball, M.gold, 0, -0.16, -0.45, 0.2, 0.06, 0.45); // 下巴金鱗
  for (const s of [-1, 1]) mesh(jaw, G.cone, M.teeth, s * 0.18, 0.08, -0.82, 0.035, 0.14, 0.035);
  for (let k = 0; k < 3; k++) mesh(jaw, G.cone, M.beard, (k - 1) * 0.08, -0.42, -0.3 + Math.abs(k - 1) * 0.05, 0.07, 0.62 - Math.abs(k - 1) * 0.14, 0.07, PI - 0.35, 0, (k - 1) * 0.15);
  bakeGroup(jaw);
  // 長龍鬚（金色發光）
  const whiskers = [-1, 1].map((s) => {
    const root = piv(head, s * 0.2, -0.06, -0.95);
    return { s, segs: whisker(root, M.goldGlow, 2.4, 6, new THREE.Vector3(-0.6, 0, s * -1.2)) };
  });

  // ---- 🦶 四隻腳（每格對準：前腳捧住明珠、後腳踩住圓台）----
  const legs = [];
  const LEG_AT = [0.25, 0.25, 0.6, 0.6];
  LEG_AT.forEach((at, k) => {
    const side = k % 2 ? 1 : -1;
    const upper = mesh(group, G.cyl, M.jade, 0, 0, 0, 0.17, 1, 0.17);
    const lower = mesh(group, G.cyl, M.jade, 0, 0, 0, 0.13, 1, 0.13);
    const elbow = mesh(group, G.ball, M.jadeDark, 0, 0, 0, 0.19);
    const hand = new THREE.Group();
    group.add(hand);
    mesh(hand, G.ball, M.jade, 0, 0, 0, 0.2, 0.14, 0.22);
    for (let c = 0; c < 4; c++) {
      const a = ((c - 1.5) / 1.5) * 0.7;
      mesh(hand, G.cone, M.claw, Math.sin(a) * 0.15, -0.05, -0.18 - Math.cos(a) * 0.05, 0.04, 0.24, 0.04, -PI / 2 - 0.5, a, 0);
    }
    mesh(hand, G.cone, M.mane, 0, 0.08, 0.16, 0.08, 0.35, 0.08, PI / 2 + 0.4, 0, 0); // 腳踭火焰毛
    bakeGroup(hand);
    legs.push({ at, side, front: k < 2, upper, lower, elbow, hand, i: Math.round(at * (RINGS - 1)) });
  });

  // ---- 🔮 願望明珠（發光 + 火焰光暈）----
  const pearl = new THREE.Group();
  group.add(pearl);
  const orb = mesh(pearl, G.ball, M.pearl, 0, 0, 0, 0.42);
  orb.userData.keep = true;
  const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 6, 40), M.goldGlow);
  pearl.add(swirl);
  const swirl2 = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.025, 6, 40), M.goldGlow);
  swirl2.rotation.x = PI / 2;
  pearl.add(swirl2);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd27a, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(2.6);
  pearl.add(halo);
  const flames = [];
  for (let k = 0; k < 6; k++) {
    const f = mesh(pearl, G.cone, M.maneGold, 0, 0, 0, 0.09, 0.5, 0.09);
    f.castShadow = false;
    flames.push(f);
  }

  // ---- 🐍 脊骨形狀（本地座標，原點 = 圓台面中心）----
  const Hd = new THREE.Vector3();
  const coil = (u, t, out) => {
    const R = 3.1 - 1.3 * u;
    const a = -PI / 2 - u * 1.9 * PI;
    const hump = 0.5 * Math.sin(u * 4.5 * PI - t * 1.4) * (1 - u * 0.55);
    const y = 0.55 + 2.9 * Math.pow(Math.max(0, 1 - u), 1.5) + hump;
    return out.set(Math.cos(a) * R, y, Math.sin(a) * R);
  };
  const C0 = new THREE.Vector3();
  const C1 = new THREE.Vector3();
  const cp1 = new THREE.Vector3();
  const cp2 = new THREE.Vector3();
  const look = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const lm = new THREE.Matrix4();
  const hip = new THREE.Vector3();
  const elb = new THREE.Vector3();
  const tgt = new THREE.Vector3();
  const wrist = new THREE.Vector3();
  let lastT = -1;

  function shape(t) {
    coil(0, t, C0);
    coil(0.02, t, C1);
    const dir = _v.subVectors(C0, C1).normalize();
    Hd.set(Math.sin(t * 0.6) * 0.25, 6.0 + Math.sin(t * 0.9) * 0.22, -4.3);
    cp1.copy(Hd).add(_w.set(0, -1.3, 0.8));
    cp2.copy(C0).addScaledVector(dir, 1.6);
    for (let i = 0; i < RINGS; i++) {
      const s = i / (RINGS - 1);
      const P = sp.P[i];
      if (s <= NECK) {
        const b = s / NECK;
        const ib = 1 - b;
        P.set(0, 0, 0).addScaledVector(Hd, ib * ib * ib).addScaledVector(cp1, 3 * ib * ib * b).addScaledVector(cp2, 3 * ib * b * b).addScaledVector(C0, b * b * b);
      } else coil((s - NECK) / (1 - NECK), t, P);
      // 防止插落圓台
      P.y = Math.max(P.y, sp.H[i] + 0.04);
    }
    sp.update();
  }

  // opts.look = 本地座標嘅目標（玩家）→ 個頭望住佢（限角度）
  function animate(t, opts = {}) {
    if (t === lastT) return;
    lastT = t;
    shape(t);
    // 鰭：前面大、尾細；輕輕擺
    FIN_IDX.forEach((i, k) => setFin(fins, k, sp, i, (0.22 + sp.W[i] * 0.75) * (1 + Math.sin(t * 3 + k * 0.7) * 0.08), 0.45, 0.8));
    fins.instanceMatrix.needsUpdate = true;
    // 尾尖
    const L = RINGS - 1;
    tailTuft.position.copy(sp.P[L]);
    tailTuft.quaternion.setFromUnitVectors(UP, _v.copy(sp.T[L]));
    // 頭：由頸嘅方向 + 望住目標
    fwd.subVectors(sp.P[0], sp.P[3]).normalize();
    if (opts.look) look.subVectors(opts.look, Hd).normalize();
    else look.set(Math.sin(t * 0.3) * 0.35, -0.12, -1).normalize();
    look.y = THREE.MathUtils.clamp(look.y, -0.45, 0.3);
    if (look.z > -0.2) look.z = -0.2; // 唔好扭到後面
    fwd.lerp(look.normalize(), 0.92).normalize();
    head.position.copy(Hd);
    lm.lookAt(Hd, _w.copy(Hd).add(fwd), UP);
    _q.setFromRotationMatrix(lm);
    head.quaternion.slerp(_q, opts.snap ? 1 : 0.12);
    jaw.rotation.x = 0.08 + (Math.max(0, Math.sin(t * 0.55)) ** 10) * 0.32;
    whiskers.forEach(({ s, segs }) => segs.forEach((p, k) => {
      if (k === 0) return;
      p.rotation.x = Math.sin(t * 1.7 - k * 0.7 + s) * 0.28;
      p.rotation.z = s * 0.12 + Math.cos(t * 1.3 - k * 0.6) * 0.16;
    }));
    // 明珠：浮喺心口前面
    pearl.position.set(Math.sin(t * 0.8) * 0.12, 3.5 + Math.sin(t * 1.6) * 0.15, -4.75);
    orb.rotation.y = t * 0.8;
    swirl.rotation.set(t * 0.9, t * 1.3, 0);
    swirl2.rotation.set(PI / 2 + Math.sin(t) * 0.3, 0, t * 1.1);
    halo.material.opacity = 0.7 + Math.sin(t * 2.2) * 0.15;
    flames.forEach((f, k) => {
      const a = t * 1.5 + (k / flames.length) * TAU;
      const lift = (t * 0.9 + k / flames.length) % 1;
      f.position.set(Math.cos(a) * 0.42, 0.1 + lift * 0.5, Math.sin(a) * 0.42);
      f.scale.set(0.09 * (1 - lift), 0.5 * (1 - lift * 0.6), 0.09 * (1 - lift));
    });
    // 腳
    for (const lg of legs) {
      const i = lg.i;
      hip.copy(sp.P[i]).addScaledVector(sp.B[i], lg.side * sp.W[i] * 0.85).addScaledVector(sp.N[i], -sp.H[i] * 0.25);
      if (lg.front) tgt.copy(pearl.position).addScaledVector(sp.B[i], lg.side * 0.38).add(_w.set(0, -0.1, 0.25));
      else tgt.copy(hip).addScaledVector(sp.B[i], lg.side * 0.5).setY(0.12);
      _v.subVectors(tgt, hip);
      const dist = Math.min(_v.length(), 1.55);
      _v.normalize();
      wrist.copy(hip).addScaledVector(_v, dist);
      elb.copy(hip).addScaledVector(_v, dist * 0.5).addScaledVector(sp.N[i], 0.28).addScaledVector(sp.B[i], lg.side * 0.18);
      placeSeg(lg.upper, hip, elb, 0.17);
      placeSeg(lg.lower, elb, wrist, 0.13);
      lg.elbow.position.copy(elb);
      lg.hand.position.copy(wrist);
      lm.lookAt(wrist, _w.copy(wrist).add(_v), UP);
      lg.hand.quaternion.setFromRotationMatrix(lm);
    }
  }
  animate(0.001, { snap: true });
  group.traverse((o) => {
    if (o.isMesh && !o.isSprite) o.castShadow = o.castShadow !== false;
  });
  return { group, animate, head, pearl };
}

// ======================================================================
// 🐲 騎嘅龍（紅金色西方飛龍）
// ======================================================================
export const MOUNT_SEAT = 2.28; // 馬鞍面離龍嘅原點（腳底）幾高
export function buildMountDragon() {
  const tex = scaleTextures();
  const M = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, map: tex.map, emissive: 0xffb74d, emissiveMap: tex.glow, emissiveIntensity: 0.45, roughness: 0.4, metalness: 0.3 }),
    red: std(0xc9302c, { roughness: 0.42, metalness: 0.25, emissive: 0x4a0a06, emissiveIntensity: 0.3 }),
    redDark: std(0x7a1410, { roughness: 0.5 }),
    gold: std(0xffc94a, { metalness: 0.8, roughness: 0.25, emissive: 0x8a5a00, emissiveIntensity: 0.45 }),
    goldGlow: std(0xffe08a, { metalness: 0.5, roughness: 0.3, emissive: 0xffa000, emissiveIntensity: 1.2 }),
    horn: std(0x2b1d1a, { roughness: 0.35, metalness: 0.3 }),
    spike: std(0xffc94a, { metalness: 0.7, roughness: 0.3, emissive: 0xff8f00, emissiveIntensity: 0.5, side: THREE.DoubleSide }),
    eye: std(0xfff59d, { emissive: 0xffd600, emissiveIntensity: 2.6 }),
    pupil: std(0x120600),
    teeth: std(0xfffdf5, { roughness: 0.3 }),
    membrane: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, emissive: 0xff6d00, emissiveIntensity: 0.25 }),
    leather: std(0x5d2e14, { roughness: 0.75 }),
    cloth: std(0x1f4fbf, { roughness: 0.6, emissive: 0x0a1a50, emissiveIntensity: 0.3 }),
  };
  const G = {
    ball: new THREE.SphereGeometry(1, 16, 12),
    cone: new THREE.ConeGeometry(1, 1, 10),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
    box: new THREE.BoxGeometry(1, 1, 1),
  };
  const group = new THREE.Group();
  const RINGS = 56;
  // s：0 = 頭（頸頂），~0.22 = 膊頭，~0.45 = 屁股，1 = 尾尖
  const prof = (s) => {
    let w;
    let h;
    if (s < 0.2) { w = 0.3 + (s / 0.2) * 0.3; h = w * 1.1; }
    else if (s < 0.42) { const k = (s - 0.2) / 0.22; w = 0.6 + Math.sin(k * PI) * 0.12; h = 0.66 + Math.sin(k * PI) * 0.08; }
    else { const k = (s - 0.42) / 0.58; w = 0.58 * Math.pow(Math.max(0, 1 - k), 1.1) + 0.05; h = w * 1.05; }
    return [w, h];
  };
  const sp = spineBody({ rings: RINGS, seg: 14, prof, back: 0xd23a2e, belly: 0xffc659, mat: M.body });
  group.add(sp.body);
  const SPK = [];
  for (let i = 2; i < RINGS - 2; i += 2) SPK.push(i);
  const spikes = finRow(SPK.length, M.spike, 'spike');
  group.add(spikes);

  // ---- 頭（面向 -z）----
  const head = new THREE.Group();
  group.add(head);
  const skull = piv(head);
  mesh(skull, G.ball, M.red, 0, 0.04, 0.05, 0.36, 0.32, 0.46);
  mesh(skull, G.ball, M.red, 0, -0.02, -0.42, 0.25, 0.19, 0.5);
  mesh(skull, G.ball, M.redDark, 0, 0.1, -0.45, 0.16, 0.09, 0.42);
  mesh(skull, G.ball, M.gold, 0, -0.1, -0.3, 0.22, 0.1, 0.55); // 下顎金鱗
  for (const s of [-1, 1]) {
    mesh(skull, G.ball, M.eye, s * 0.2, 0.12, -0.2, 0.085, 0.06, 0.09, 0, s * 0.3, 0);
    mesh(skull, G.ball, M.pupil, s * 0.245, 0.12, -0.23, 0.02, 0.055, 0.02);
    mesh(skull, G.ball, M.redDark, s * 0.18, 0.2, -0.18, 0.13, 0.05, 0.2, 0.2, s * 0.3, 0); // 眉
    mesh(skull, G.ball, M.pupil, s * 0.08, 0.02, -0.88, 0.03, 0.025, 0.03); // 鼻孔
    mesh(skull, G.cone, M.teeth, s * 0.13, -0.15, -0.72, 0.03, 0.12, 0.03, PI, 0, 0);
    mesh(skull, G.cone, M.teeth, s * 0.15, -0.15, -0.52, 0.025, 0.09, 0.025, PI, 0, 0);
    // 向後彎嘅角（三節）
    const horn = piv(skull, s * 0.17, 0.24, 0.12);
    horn.rotation.set(-1.15, s * 0.35, 0);
    let hp = horn;
    for (let k = 0; k < 3; k++) {
      mesh(hp, G.cyl, M.horn, 0, 0.18, 0, 0.075 - k * 0.02, 0.38, 0.075 - k * 0.02);
      hp = piv(hp, 0, 0.36, 0);
      hp.rotation.x = 0.35;
    }
    mesh(hp, G.cone, M.goldGlow, 0, 0.12, 0, 0.03, 0.26, 0.03);
    // 細角 + 腮刺
    mesh(skull, G.cone, M.horn, s * 0.3, 0.1, 0.2, 0.04, 0.32, 0.04, -1.5, 0, s * 0.7);
    for (let k = 0; k < 3; k++) mesh(skull, G.cone, M.spike, s * (0.32 - k * 0.02), -0.08 - k * 0.07, 0.15 + k * 0.08, 0.035, 0.3, 0.035, -1.4, 0, s * (0.9 - k * 0.1));
  }
  bakeGroup(skull);
  const jaw = piv(head, 0, -0.14, -0.02);
  mesh(jaw, G.ball, M.red, 0, -0.04, -0.42, 0.2, 0.08, 0.46);
  mesh(jaw, G.ball, M.gold, 0, -0.08, -0.35, 0.16, 0.05, 0.4);
  for (const s of [-1, 1]) mesh(jaw, G.cone, M.teeth, s * 0.12, 0.06, -0.7, 0.025, 0.1, 0.025);
  bakeGroup(jaw);

  // ---- 翼 ----
  // 內翼膜跟膊頭（sh），外翼膜 + 手指骨跟手肘（el）；拍翼 = 轉 sh，外面屈少少 = 轉 el
  const wings = [];
  const memGeo = (pts, colIn, colOut) => {
    // pts：[x, z] 多邊形（扇形，由第一點向外），頂點色由內（近身）到外
    const pos = [];
    const col = [];
    const cI = new THREE.Color(colIn);
    const cO = new THREE.Color(colOut);
    const maxR = Math.max(...pts.map(([x, z]) => Math.hypot(x, z)));
    for (let k = 1; k < pts.length - 1; k++) {
      for (const p of [pts[0], pts[k], pts[k + 1]]) {
        pos.push(p[0], 0, p[1]);
        const c = cI.clone().lerp(cO, Math.hypot(p[0], p[1]) / maxR);
        col.push(c.r, c.g, c.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  const bone = new THREE.CylinderGeometry(0.045, 0.07, 1, 6).translate(0, 0.5, 0).rotateZ(-PI / 2); // 沿 +x
  for (const s of [-1, 1]) {
    const sh = piv(group, s * 0.42, 0, 0);
    const shM = piv(sh);
    shM.scale.set(s * 1.45, 1.45, 1.45); // 大翼 // 鏡像：模型一律向 +x 起
    const arm = mesh(shM, bone, M.red, 0, 0, 0, 1.7, 1.4, 1.4, 0, 0.35, 0);
    arm.castShadow = true;
    const inner = new THREE.Mesh(memGeo([[0, 0.05], [0, 1.15], [0.6, 1.2], [1.2, 0.9], [1.6, 0.45], [1.55, -0.4]], 0x8e1a12, 0xd84315), M.membrane);
    shM.add(inner);
    const el = piv(shM, 1.6, 0, -0.56);
    el.rotation.y = 0.35;
    mesh(el, bone, M.red, 0, 0, 0, 1.6, 1.2, 1.2, 0, -0.35, 0);
    mesh(el, G.ball, M.gold, 0, 0, 0, 0.1);
    const fingerEnds = [[3.1, 0.2], [2.9, 1.0], [2.2, 1.65], [1.2, 1.9]];
    for (const [fx, fz] of fingerEnds) {
      const f = mesh(el, bone, M.goldGlow, 0, 0, 0, Math.hypot(fx, fz) * 0.98, 0.55, 0.55);
      f.rotation.y = -Math.atan2(fz, fx);
    }
    mesh(el, G.cone, M.horn, 1.42, 0.02, -0.52, 0.05, 0.32, 0.05, 0, 0, -PI / 2); // 翼爪
    const outer = new THREE.Mesh(memGeo([[0, 0], [1.55, -0.5], [3.1, 0.2], [2.5, 0.75], [2.9, 1.0], [2.0, 1.25], [2.2, 1.65], [1.2, 1.5], [1.2, 1.9], [0.2, 1.55], [-0.1, 0.5]], 0xb71c1c, 0xffa726), M.membrane);
    el.add(outer);
    wings.push({ s, sh, el });
  }

  // ---- 腳（飛嘅時候收埋）----
  const legs = [];
  for (const [at, side] of [[0.25, -1], [0.25, 1], [0.44, -1], [0.44, 1]]) {
    const L = piv(group);
    const thigh = mesh(L, G.ball, M.red, 0, -0.2, 0, 0.24, 0.4, 0.28);
    thigh.castShadow = true;
    const shin = piv(L, 0, -0.5, 0.05);
    mesh(shin, G.cyl, M.red, 0, -0.25, 0, 0.11, 0.5, 0.11);
    const foot = piv(shin, 0, -0.52, 0);
    mesh(foot, G.ball, M.redDark, 0, 0, -0.08, 0.14, 0.09, 0.2);
    for (let c = -1; c <= 1; c++) mesh(foot, G.cone, M.teeth, c * 0.07, -0.02, -0.28, 0.03, 0.14, 0.03, -PI / 2, 0, 0);
    bakeGroup(foot);
    legs.push({ L, shin, i: Math.round(at * (RINGS - 1)), side });
  }
  // 尾鰭（葉形）
  const tailFin = new THREE.Group();
  group.add(tailFin);
  {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.55, 0.35, 0, 1.1);
    s.quadraticCurveTo(-0.55, 0.35, 0, 0);
    const g = new THREE.ShapeGeometry(s, 8);
    const f = new THREE.Mesh(g, M.spike);
    f.rotation.x = -PI / 2; // 平放（沿尾巴方向）
    const f2 = new THREE.Mesh(g, M.spike);
    f2.rotation.set(-PI / 2, 0, PI / 2);
    f2.scale.setScalar(0.6);
    tailFin.add(f, f2);
  }

  // ---- 馬鞍 ----
  const saddle = new THREE.Group();
  group.add(saddle);
  mesh(saddle, G.box, M.leather, 0, -0.05, 0, 0.78, 0.12, 0.95);
  mesh(saddle, G.box, M.cloth, 0, -0.16, 0, 1.36, 0.05, 0.7);
  mesh(saddle, G.box, M.gold, 0, 0.06, -0.5, 0.52, 0.2, 0.08);
  mesh(saddle, G.box, M.gold, 0, 0.04, 0.5, 0.6, 0.14, 0.06);
  for (const s of [-1, 1]) mesh(saddle, G.box, M.gold, s * 0.66, -0.2, 0, 0.04, 0.3, 0.6);
  bakeGroup(saddle);

  // ---- 形狀 ----
  const SEAT_S = 0.3; // 鞍喺脊骨邊度
  const fwd = new THREE.Vector3();
  const lm = new THREE.Matrix4();
  let lastT = -1;
  function shape(t, fly) {
    for (let i = 0; i < RINGS; i++) {
      const s = i / (RINGS - 1);
      const P = sp.P[i];
      if (s < 0.22) { // 頸：由膊頭向前 + 向上彎
        const k = 1 - s / 0.22;
        P.set(Math.sin(t * 1.1) * 0.08 * k, 1.5 + k * k * 1.1 + Math.sin(t * 2.2) * 0.04 * k, -0.9 - k * 2.2);
      } else if (s < 0.45) { // 身
        const k = (s - 0.22) / 0.23;
        P.set(0, 1.5 + Math.sin(t * 5.5) * 0.03 * fly, -0.9 + k * 2.1);
      } else { // 尾：擺
        const k = (s - 0.45) / 0.55;
        P.set(Math.sin(t * 2.0 - k * 3.2) * 0.55 * k, 1.5 - k * 0.35 + Math.sin(t * 2.6 - k * 4) * 0.12 * k, 1.2 + k * 4.8);
      }
    }
    sp.update();
  }
  function animate(t, fly = 1) {
    if (t === lastT) return;
    lastT = t;
    shape(t, fly);
    SPK.forEach((i, k) => {
      const s = i / (RINGS - 1);
      const gap = Math.abs(s - SEAT_S) < 0.07; // 鞍嗰度冇刺
      setFin(spikes, k, sp, i, gap ? 0.001 : 0.28 + sp.W[i] * 0.55, 0.6, 0.92);
    });
    spikes.instanceMatrix.needsUpdate = true;
    // 頭
    fwd.subVectors(sp.P[0], sp.P[2]).normalize();
    fwd.y = Math.min(fwd.y, 0.25);
    fwd.normalize();
    head.position.copy(sp.P[0]).addScaledVector(fwd, 0.12);
    lm.lookAt(head.position, _w.copy(head.position).add(fwd), UP);
    head.quaternion.setFromRotationMatrix(lm);
    jaw.rotation.x = 0.05 + (Math.max(0, Math.sin(t * 0.8)) ** 8) * 0.35;
    // 馬鞍
    const si = Math.round(SEAT_S * (RINGS - 1));
    saddle.position.copy(sp.P[si]).addScaledVector(sp.N[si], sp.H[si] + 0.06);
    saddle.quaternion.setFromUnitVectors(UP, sp.N[si]);
    // 翼：拍（落翼快、起翼慢）
    const ph = t * 5.2;
    const flap = fly ? Math.sin(ph) + 0.25 * Math.sin(2 * ph) : 0;
    const wi = Math.round(0.24 * (RINGS - 1));
    for (const w of wings) {
      w.sh.position.copy(sp.P[wi]).addScaledVector(sp.B[wi], w.s * sp.W[wi] * 0.7).addScaledVector(sp.N[wi], sp.H[wi] * 0.55);
      w.sh.rotation.set(0, 0, w.s * (fly ? 0.18 + flap * 0.62 : 0.9));
      w.el.rotation.z = fly ? -0.12 - Math.max(0, -flap) * 0.35 : 0.6;
      w.el.rotation.y = 0.35 + (fly ? Math.cos(ph) * 0.12 : 0.9);
    }
    // 腳：收埋向後
    for (const lg of legs) {
      const i = lg.i;
      lg.L.position.copy(sp.P[i]).addScaledVector(sp.B[i], lg.side * sp.W[i] * 0.75).addScaledVector(sp.N[i], -sp.H[i] * 0.35);
      lg.L.rotation.x = fly ? 0.95 + Math.sin(t * 2 + i) * 0.06 : 0;
      lg.shin.rotation.x = fly ? -1.1 : -0.2;
    }
    const L = RINGS - 1;
    tailFin.position.copy(sp.P[L]);
    tailFin.quaternion.setFromUnitVectors(_w.set(0, 0, -1), _v.copy(sp.T[L]));
  }
  animate(0.001, 1);
  // 鞍面高度對返 MOUNT_SEAT
  group.updateMatrixWorld(true);
  return { group, animate, head };
}
