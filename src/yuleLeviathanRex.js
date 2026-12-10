// 🐲 ULTIMATE FUSION 寵物（Issue #38 小朋友 2026-12-10：「FUSING THE ABYSAL ICEJAW, THE GLACIERNORATH AND THE GRAND YULE MAMMOTH
//   TO MAKE THE ULTIMATE INSANE BEST PET」）—— 名喺 src/data/fusion.js 嘅 ULTIMATE_PET（暫時叫 Yule Leviathan Rex）
// 三隻溶埋一隻（方塊風格）：
//   🐉 Abyssal Icejaw：深藍冰晶龍鰻頭 + 會開合嘅大口（兩排冰牙、口入面發光）、冰晶角 + 腮扇、背脊一排冰晶刺、一節節鰻魚尾 + 冰刀尾鰭
//   ❄️ Glaciernorath：好大嘅冰甲身（背甲疊住、發光間條）、彎月形大角、冰爪
//   🦣 Grand Yule Mammoth：四隻粗腳 + 金腳環、彎彎象牙（金環 + 彩燈）、紅金鞍 + 流蘇、金波波、背上一棵冰晶聖誕樹 + 金星、尾尾金鈴
//   + 🌌 兩條極光絲帶圍住轉、金色光粒、雪、地上金光環
// 動畫：四隻腳行路、身上落、頸擺、鰻魚尾 S 形擺、口開合、彩燈閃、極光流動；大約每 12 秒抬頭吼（userData.roarNow() 即刻吼）
// 面向 -z。回傳 Group：userData.animate(time, moving)、userData.height、userData.move

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, pivot, material, ball } from './modelKit.js';
import { ULTIMATE_PET } from './data/fusion.js';

const PI = Math.PI;
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 7.3) * 43758.5453;
  return x - Math.floor(x);
};
const glowMat = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const iceMat = (color, k = 0.3, opacity = 1, emissive = 0x2196f3) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: k, roughness: 0.12, metalness: 0.1, transparent: opacity < 1, opacity, flatShading: true });
const metalMat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.25, ...extra });

const geos = new Map();
const geo = (key, make) => {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
};
function mesh(parent, g, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function mbox(parent, w, h, d, m, x, y, z, round = 0.2) {
  const o = box(parent, w, h, d, 0xffffff, x, y, z, round);
  o.material = m;
  return o;
}
const cone = (p, r, h, m, x, y, z, seg = 6) => mesh(p, geo(`co${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), m, x, y, z);
const torus = (p, r, t, m, x, y, z) => mesh(p, geo(`to${r}|${t}`, () => new THREE.TorusGeometry(r, t, 8, 24)), m, x, y, z);
const bl = (p, s, m, x, y, z) => ball(p, s, s, s, 0, x, y, z, m);
// 冰晶（六角柱 + 尖頂）：喺 pivot 度企起，rx／rz 斜
const prismGeo = new THREE.CylinderGeometry(0.7, 1, 1, 6);
const tipGeo = new THREE.ConeGeometry(0.7, 0.8, 6);
function crystal(parent, x, y, z, r, len, m, rx = 0, rz = 0) {
  const p = pivot(parent, x, y, z);
  p.rotation.set(rx, 0, rz);
  const b = mesh(p, prismGeo, m, 0, len / 2, 0);
  b.scale.set(r, len, r);
  const t = mesh(p, tipGeo, m, 0, len + r * 0.64, 0);
  t.scale.set(r, r * 1.6, r);
  return p;
}
// 由粗變幼嘅管（象牙、角）
function taper(p, pts, r0, r1, m, seg = 22, radial = 9) {
  const curve = new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a)));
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
// 彩燈：電線 + 燈膽
const BULBS = [0xff3b3b, 0x3dff7a, 0x3db8ff, 0xffd23d, 0xff5ef0];
function lightString(parent, pts, n, mats, wireM, r = 0.08) {
  const curve = new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a)));
  mesh(parent, new THREE.TubeGeometry(curve, pts.length * 8, 0.018, 4, false), wireM);
  const P = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    curve.getPointAt((i + 0.5) / n, P);
    ball(parent, r * 0.8, r * 1.2, r * 0.8, 0, P.x, P.y - r * 0.7, P.z, mats[i % mats.length]);
  }
}
// 光粒紋理
let _dot;
function dotTex() {
  if (_dot) return _dot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  _dot = new THREE.CanvasTexture(c);
  return _dot;
}
// 粒子：'rise' 向上飄、'fall' 落雪
function particles(parent, n, { color, size, r, h, y0 = 0, speed = 0.3, swirl = 0.6, mode = 'rise' }) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: hash(i + 1) * PI * 2, k: hash(i + 7), s: 0.6 + hash(i + 3) * 0.8, rr: 0.3 + 0.7 * Math.sqrt(hash(i + 11)) }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: dotTex(), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  parent.add(pts);
  return (t) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      let k = (s.k + t * speed * s.s) % 1;
      if (mode === 'fall') k = 1 - k;
      const a = s.a + t * swirl * s.s;
      pos[i * 3] = Math.cos(a) * r * s.rr;
      pos[i * 3 + 1] = y0 + k * h;
      pos[i * 3 + 2] = Math.sin(a) * r * s.rr * 1.3;
    }
    g.attributes.position.needsUpdate = true;
  };
}
// 🌌 極光絲帶（圓柱帶，波浪上落；綠 → 青 → 紫，會流動）
function auroraRibbon(parent, R, h, tilt, phase) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPh: { value: phase } },
    vertexShader: `uniform float uTime; uniform float uPh; varying vec2 vUv;
      void main(){ vUv = uv; vec3 p = position; float a = uv.x * 6.2832;
        p.y += sin(a * 3.0 + uTime * 1.3 + uPh) * 0.55 + sin(a * 5.0 - uTime * 0.9) * 0.2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uPh; varying vec2 vUv;
      void main(){
        float edge = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        float curtain = 0.55 + 0.45 * sin(vUv.x * 90.0 + uTime * 2.0 + uPh * 3.0);
        float wave = 0.5 + 0.5 * sin(vUv.x * 12.566 - uTime * 0.8 + uPh);
        vec3 col = mix(vec3(0.15, 1.6, 0.75), vec3(0.2, 0.9, 1.8), wave);
        col = mix(col, vec3(1.1, 0.35, 1.7), smoothstep(0.55, 1.0, vUv.y) * 0.8);
        gl_FragColor = vec4(col, edge * curtain * 0.55);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const p = pivot(parent);
  p.rotation.set(tilt, 0, tilt * 0.6);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h, 72, 1, true), mat);
  o.userData.keep = true;
  o.renderOrder = 2;
  p.add(o);
  return { p, mat };
}
const markAnim = (p) => ((p.userData.anim = true), p);
// 會郁嘅轉軸（bake 唔會焊落上一層）
function ap(parent, x = 0, y = 0, z = 0) {
  const p = pivot(parent, x, y, z);
  p.userData.anim = true;
  return p;
}
// 唔郁嘅 mesh 按物料焊做一件（手機輕啲）；ShaderMaterial／Points／userData.keep 唔焊
function bake(node) {
  const found = [];
  const walk = (o, m) => {
    for (const c of [...o.children]) {
      if (c.userData.anim) continue;
      c.updateMatrix();
      const cm = m.clone().multiply(c.matrix);
      if (c.isMesh) {
        if (!c.userData.keep && !c.children.length && !Array.isArray(c.material) && !c.material.isShaderMaterial && c.geometry.attributes.uv) found.push([c, cm]);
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
function bakeAll(g) {
  const list = [g];
  g.traverse((o) => o !== g && o.userData.anim && list.push(o));
  list.forEach(bake);
}

export function buildYuleLeviathanRexModel() {
  const g = new THREE.Group();
  const S = 1.45; // 成隻放大（最勁嘅寵物，大過 Glaciernorath 少少）
  const big = pivot(g);
  big.scale.setScalar(S);
  const root = ap(big);

  // ---- 物料（每隻自己一份：會閃）----
  const hide = new THREE.MeshStandardMaterial({ color: 0x2a6bb8, roughness: 0.3, metalness: 0.25 }); // 🐉 Icejaw 深藍皮
  const hideDark = new THREE.MeshStandardMaterial({ color: 0x163a72, roughness: 0.4, metalness: 0.2 });
  const belly = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.3 });
  const ice = iceMat(0x4f8fd6, 0.3); // ❄️ Glaciernorath 冰甲
  const ice2 = iceMat(0xa3d0f7, 0.25);
  const ice4 = iceMat(0x1f4b8a, 0.35);
  const crys = new THREE.MeshStandardMaterial({ color: 0xa8e8ff, emissive: 0x3aa8ff, emissiveIntensity: 0.55, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.88, flatShading: true });
  const neon = glowMat(0x18d6ff, 2.2);
  const eyeM = glowMat(0x2ef2ff, 2.6);
  const mouthGlow = glowMat(0x2b7dff, 1.6);
  const toothM = new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.15, emissive: 0x9fd8ff, emissiveIntensity: 0.3, flatShading: true });
  const gold = metalMat(0xffc93c, { emissive: 0x7a4a00, emissiveIntensity: 0.35 }); // 🦣 Yule 金
  const goldGlow = glowMat(0xffd54f, 1.4, { metalness: 0.5 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.35 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.6 });
  const redDark = new THREE.MeshStandardMaterial({ color: 0x8e1b1b, roughness: 0.7 });
  const wire = material(0x1b5e20);
  const lm = BULBS.map((c) => glowMat(c, 1.6));
  const starM = glowMat(0xffe57f, 2.2);

  // ---- 身（Glaciernorath 冰甲）----
  const BY = 3.2;
  const body = ap(root, 0, BY, 0);
  const chest = ap(body); // 呼吸
  mbox(chest, 3.0, 2.5, 4.6, ice, 0, 0, 0, 0.2);
  mbox(chest, 2.7, 0.5, 1.6, ice, 0, 1.25, -1.45, 0.25); // 膊頭隆起
  mbox(chest, 2.4, 0.2, 4.0, ice4, 0, -1.28, 0, 0.1); // 肚底
  for (let i = 0; i < 7; i++) mbox(chest, 2.2 - Math.abs(i - 3) * 0.1, 0.24, 0.5, i % 2 ? ice2 : belly, 0, -1.2, -1.8 + i * 0.6, 0.15); // 肚甲（鰻魚肚色）
  // 兩邊斜背甲 + 發光間條
  for (let i = 0; i < 6; i++) {
    const z = -1.9 + i * 0.76;
    for (const s of [-1, 1]) {
      const side = pivot(chest, s * 1.45, 0.75, z);
      side.rotation.z = s * 0.5;
      mbox(side, 0.36, 0.8, 0.7, ice2, 0, 0, 0, 0.12);
      mbox(side, 0.38, 0.07, 0.62, neon, 0, -0.42, 0, 0.08);
    }
    // 胸側肋骨紋
    if (i < 3) for (const s of [-1, 1]) mbox(chest, 0.06, 1.1, 0.09, neon, s * 1.52, -0.25, -1.7 + i * 0.45, 0.05).rotation.x = 0.35;
  }
  // 🧣 紅金鞍（兩邊垂落）+ 金流蘇 + 金星章
  const saddle = pivot(chest, 0, 1.3, 0.35);
  mbox(saddle, 3.2, 0.14, 2.3, red, 0, 0, 0, 0.3);
  for (const s of [-1, 1]) {
    mbox(saddle, 0.1, 1.35, 2.3, red, s * 1.6, -0.68, 0, 0.3);
    mbox(saddle, 0.12, 0.12, 2.34, gold, s * 1.61, -1.33, 0, 0.3);
    mbox(saddle, 0.12, 0.1, 2.34, gold, s * 1.61, -0.05, 0, 0.3);
    for (let i = 0; i < 9; i++) mesh(saddle, geo('tassel', () => new THREE.CylinderGeometry(0.035, 0.06, 0.28, 6)), gold, s * 1.63, -1.52, -1.05 + i * 0.26);
    // 金星章（四角星：兩個交叉嘅方塊）
    const medal = pivot(saddle, s * 1.69, -0.7, 0);
    for (const rz of [0, PI / 4]) mbox(medal, 0.08, 0.55, 0.55, goldGlow, 0, 0, 0, 0.1).rotation.x = rz;
    bl(medal, 0.14, glowMat(0xff3b3b, 1.5), s * 0.05, 0, 0);
    // 🎄 鞍邊掛金波波
    const ornCols = [gold, metalMat(0xe53935), metalMat(0x1e88e5), metalMat(0xcfd8dc), gold];
    for (let i = 0; i < 5; i++) {
      const z = -0.95 + i * 0.48;
      const drop = 0.25 + hash(i * 3 + (s > 0 ? 1 : 0)) * 0.3;
      mesh(saddle, geo('hook', () => new THREE.CylinderGeometry(0.012, 0.012, 1, 4)), gold, s * 1.66, -1.4 - drop / 2, z).scale.y = drop;
      mbox(saddle, 0.1, 0.07, 0.1, gold, s * 1.66, -1.42 - drop, z, 0.2);
      bl(saddle, 0.15, ornCols[i], s * 1.66, -1.58 - drop, z);
    }
  }
  // 背脊冰晶刺（Icejaw 款）：膊頭最大，後面留位俾聖誕樹
  const spines = [];
  [1.25, 1.55, 1.35, 1.0].forEach((len, i) => spines.push(markAnim(crystal(chest, 0, 1.4 + (i === 0 ? 0.15 : 0), -2.0 + i * 0.6, 0.2 - i * 0.015, len, i % 2 ? crys : neon, -0.3))));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) crystal(chest, s * 0.85, 1.25, -1.8 + i * 0.55, 0.1, 0.5, crys, -0.25, s * -0.55);
  // 背脊彩燈（兩條波浪）
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: 10 }, (_, i) => [s * (1.05 + Math.abs(Math.sin(i * 0.9)) * 0.1), 1.3 - Math.abs(Math.sin((i / 9) * PI * 3)) * 0.22, -2.1 + i * 0.5]);
    lightString(chest, pts, 13, lm, wire, 0.09);
  }
  // 🎄 背上一棵冰晶聖誕樹（Yule！）+ 金星 + 彩燈
  const tree = pivot(chest, 0, 1.4, 1.5);
  mesh(tree, geo('treePot', () => new THREE.CylinderGeometry(0.32, 0.4, 0.3, 10)), gold, 0, 0.15, 0);
  const tiers = [[0.95, 1.0, 0.75], [0.75, 0.9, 1.35], [0.52, 0.8, 1.9], [0.3, 0.6, 2.35]];
  for (const [r, h, y] of tiers) {
    cone(tree, r, h, crys, 0, y, 0, 8);
    cone(tree, r * 0.5, h * 0.28, ice2, 0, y + h * 0.36, 0, 8);
  }
  for (let i = 0; i < 12; i++) {
    const tier = tiers[i % 3];
    const a = i * 2.39;
    const rr = tier[0] * 0.6 + 0.05;
    bl(tree, 0.08, i % 2 ? gold : lm[i % 5], Math.cos(a) * rr, tier[2] - 0.1, Math.sin(a) * rr);
  }
  const treeStar = ap(tree, 0, 2.85, 0);
  for (const ry of [0, PI / 2]) {
    const st = pivot(treeStar);
    st.rotation.y = ry;
    for (const rz of [0, PI / 4]) mbox(st, 0.42, 0.42, 0.08, starM, 0, 0, 0, 0.15).rotation.z = rz;
  }

  // ---- 四隻腳（Mammoth 粗腳 + 冰甲 + 金腳環 + 冰爪）----
  const legs = [[-1.15, -1.55], [1.15, -1.55], [-1.15, 1.55], [1.15, 1.55]].map(([x, z], i) => {
    const l = ap(root, x, BY - 0.5, z);
    mbox(l, 1.05, 2.3, 1.1, i < 2 ? ice : ice, 0, -1.05, 0, 0.3);
    mbox(l, 1.12, 0.5, 1.15, ice2, 0, -0.35, 0, 0.25); // 大髀甲
    mbox(l, 1.1, 0.07, 1.14, neon, 0, -0.62, 0, 0.1);
    torus(l, 0.6, 0.07, gold, 0, -1.85, 0).rotation.x = PI / 2;
    for (let k = 0; k < 4; k++) bl(l, 0.08, goldGlow, Math.cos((k / 4) * PI * 2 + 0.8) * 0.62, -1.85, Math.sin((k / 4) * PI * 2 + 0.8) * 0.62);
    mbox(l, 0.9, 0.9, 0.06, ice4, 0, -1.25, -0.56, 0.1); // 前面深色冰甲
    for (let k = 0; k < 6; k++) { // 一撮撮冰晶毛（Mammoth 長毛 → 冰）
      const a = (k / 6) * PI * 2 + 0.3;
      crystal(l, Math.cos(a) * 0.5, -1.55, Math.sin(a) * 0.52, 0.06, 0.38, crys, PI - Math.sin(a) * 0.35, Math.cos(a) * 0.35);
    }
    mbox(l, 1.25, 0.45, 1.35, ice4, 0, -2.45, -0.05, 0.3);
    for (const c of [-1, 0, 1]) crystal(l, c * 0.36, -2.55, -0.72, 0.09, 0.32, crys, -PI / 2 - 0.2, 0);
    return l;
  });

  // 🔔 頸圈：紅絨 + 金邊 + 一圈金鈴（Yule！）
  const collar = pivot(chest, 0, 0.55, -2.25);
  collar.rotation.x = 0.55;
  torus(collar, 1.02, 0.17, red, 0, 0, 0);
  for (const dz of [-0.13, 0.13]) torus(collar, 1.02, 0.05, gold, 0, 0, dz);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    bl(collar, 0.16, i % 2 ? gold : goldGlow, Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0.12);
  }

  // ---- 頸（Icejaw 鰻魚頸：一節節，發光圈）----
  const segGeo = geo('ylrSeg', () => new THREE.SphereGeometry(1, 16, 12));
  const neck = ap(body, 0, 0.75, -2.25);
  neck.rotation.x = 0.55;
  const neckSegs = [];
  let np = neck;
  for (let i = 0; i < 3; i++) {
    const q = ap(np, 0, 0, i === 0 ? 0 : -0.62);
    const r = 0.95 - i * 0.08;
    mesh(q, segGeo, hide, 0, 0, -0.3).scale.set(r, r * 0.95, 0.5);
    mesh(q, segGeo, belly, 0, -r * 0.42, -0.3).scale.set(r * 0.72, r * 0.5, 0.45);
    torus(q, r * 0.95, 0.05, neon, 0, 0, -0.3).scale.set(1, 0.95, 1);
    crystal(q, 0, r * 0.85, -0.25, 0.13, 0.55, crys, -0.6, 0);
    neckSegs.push(q);
    np = q;
  }
  // ---- 頭（Icejaw 龍鰻頭 + Glaciernorath 彎月角 + Mammoth 象牙）----
  const head = ap(np, 0, 0.1, -0.75);
  head.rotation.x = -0.5;
  head.scale.setScalar(1.25);
  const headWrap = ap(head); // 吼嗰陣抬頭
  mbox(headWrap, 1.6, 1.25, 1.5, hide, 0, 0.1, -0.35, 0.25); // 頭骨後面
  mbox(headWrap, 1.3, 0.8, 1.7, hide, 0, -0.02, -1.75, 0.25); // 口鼻
  mbox(headWrap, 1.35, 0.22, 1.9, hideDark, 0, 0.45, -1.5, 0.15); // 額 + 鼻樑甲
  for (let i = 0; i < 4; i++) crystal(headWrap, 0, 0.55, -2.25 + i * 0.4, 0.1 + i * 0.015, 0.2, crys, 1.2, 0); // 鼻樑冰甲
  for (const s of [-1, 1]) {
    mbox(headWrap, 0.13, 0.13, 0.18, hideDark, s * 0.32, 0.18, -2.62, 0.2); // 鼻孔
    const eyeP = pivot(headWrap, s * 0.78, 0.3, -1.2);
    eyeP.rotation.y = s * 0.3;
    mbox(eyeP, 0.1, 0.26, 0.46, hideDark, 0, 0, 0, 0.3); // 眼眶
    mbox(eyeP, 0.1, 0.17, 0.36, eyeM, s * 0.03, 0, 0, 0.35); // 發光怒眼
    mbox(eyeP, 0.1, 0.12, 0.09, material(0x06182e), s * 0.05, 0, -0.05, 0.3); // 眼仁
    // 面頰發光間條（Glaciernorath）
    mbox(headWrap, 0.08, 0.06, 1.3, neon, s * 0.66, -0.2, -1.8, 0.1);
    mbox(headWrap, 0.08, 0.06, 0.9, neon, s * 0.81, -0.05, -0.55, 0.1);
    crystal(headWrap, s * 0.5, 0.52, -0.95, 0.08, 0.45, crys, -1.25, -s * 0.55); // 冰眉
    // 腮扇（Icejaw）
    const fan = pivot(headWrap, s * 0.78, 0.05, -0.3);
    fan.rotation.y = s * 0.3;
    for (let i = 0; i < 4; i++) crystal(fan, 0, 0, 0, 0.07, 0.75 - i * 0.1, crys, 1.4 + i * 0.15, -s * (1.1 + i * 0.22));
    // ❄️ Glaciernorath 彎月大角（冰 + 頂發光）
    taper(headWrap, [[s * 0.55, 0.6, -0.4], [s * 1.15, 1.2, -0.15], [s * 1.55, 1.95, -0.35], [s * 1.5, 2.6, -1.0], [s * 1.2, 2.85, -1.55]], 0.26, 0.04, ice2, 26, 8);
    crystal(headWrap, s * 0.42, 0.62, -0.25, 0.12, 1.0, crys, 1.0, -s * 0.3); // Icejaw 冰晶角
    // 🦣 Mammoth 彎彎象牙（金環 + 彩燈）
    const tusk = taper(headWrap, [[s * 0.5, -0.32, -1.3], [s * 0.82, -0.95, -1.75], [s * 0.92, -1.15, -2.5], [s * 0.65, -0.7, -3.15], [s * 0.38, -0.25, -3.1]], 0.2, 0.05, ivory, 28, 10);
    for (const u of [0.18, 0.4]) {
      const P = tusk.userData.curve.getPointAt(u);
      const T = tusk.userData.curve.getTangentAt(u);
      const rr = torus(headWrap, 0.2 - u * 0.12, 0.045, gold, P.x, P.y, P.z);
      rr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), T);
    }
    const lp = [];
    for (let i = 0; i <= 12; i++) {
      const u = 0.12 + (i / 12) * 0.72;
      const P = tusk.userData.curve.getPointAt(u);
      const a = i * 1.3;
      const r = 0.24 - u * 0.14;
      lp.push([P.x + Math.cos(a) * r, P.y + Math.sin(a) * r, P.z]);
    }
    lightString(headWrap, lp, 7, lm, wire, 0.065);
  }
  // 👑 金皇冠（兩隻角中間）
  const crown = pivot(headWrap, 0, 0.78, -0.55);
  mbox(crown, 1.0, 0.22, 0.8, gold, 0, 0, 0, 0.2);
  for (let i = 0; i < 5; i++) {
    const x = -0.4 + i * 0.2;
    cone(crown, 0.08, i === 2 ? 0.5 : 0.32, gold, x, 0.25 + (i === 2 ? 0.1 : 0), -0.35, 4);
    bl(crown, 0.06, i === 2 ? glowMat(0x40c4ff, 2.5) : glowMat(0xff3b3b, 1.6), x, 0.08, -0.42);
  }
  // 上排冰牙 + 口入面發光
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const bigT = i === 1 || i === 4;
    cone(headWrap, bigT ? 0.08 : 0.055, bigT ? 0.36 : 0.22, toothM, s * (0.5 - i * 0.05), -0.5, -1.1 - i * 0.28).rotation.x = PI;
  }
  mbox(headWrap, 1.0, 0.08, 1.6, mouthGlow, 0, -0.42, -1.75, 0.2);
  // 下顎（會開合）
  const jaw = ap(headWrap, 0, -0.42, -0.6);
  mbox(jaw, 1.15, 0.4, 2.0, hide, 0, -0.22, -1.15, 0.25);
  mbox(jaw, 0.95, 0.06, 1.7, mouthGlow, 0, 0.0, -1.15, 0.2);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const bigT = i === 2 || i === 5;
    cone(jaw, bigT ? 0.075 : 0.05, bigT ? 0.32 : 0.2, toothM, s * (0.44 - i * 0.045), 0.12, -0.55 - i * 0.28);
  }
  crystal(jaw, 0, -0.42, -1.9, 0.08, 0.35, crys, -2.4, 0); // 下巴冰鬚
  // 冰霧呼吸（口前面）
  const mistP = pivot(headWrap, 0, -0.35, -2.7);
  const mist = particles(mistP, 26, { color: 0xbfe9ff, size: 0.45, r: 0.35, h: 0.9, y0: -0.2, speed: 0.4, swirl: 0.5 });
  mistP.rotation.x = -PI / 2; // 向前噴

  // ---- 尾（Icejaw 鰻魚尾：一節節 S 形，冰刀尾鰭 + 金鈴）----
  const tailSegs = [];
  let tp = ap(body, 0, 0.2, 2.25);
  tp.rotation.x = 0.25;
  const N = 9;
  for (let i = 0; i < N; i++) {
    const q = ap(tp, 0, 0, i === 0 ? 0 : 0.62);
    const r = 0.85 - i * 0.075;
    mesh(q, segGeo, hide, 0, 0, 0.3).scale.set(r, r * 0.9, 0.45);
    mesh(q, segGeo, belly, 0, -r * 0.4, 0.3).scale.set(r * 0.75, r * 0.5, 0.4);
    torus(q, r * 0.92, 0.04, neon, 0, 0, 0.05).scale.set(1, 0.9, 1);
    crystal(q, 0, r * 0.8, 0.3, i % 2 ? 0.07 : 0.11, i % 2 ? 0.3 : 0.55 - i * 0.03, crys, 0.7, 0);
    tailSegs.push(q);
    tp = q;
  }
  tailSegs[0].rotation.x = -0.2;
  const fin = ap(tp, 0, 0, 0.7);
  crystal(fin, 0, 0.05, 0, 0.17, 1.15, crys, 1.0, 0);
  crystal(fin, 0, -0.05, 0, 0.14, 0.8, crys, 2.2, 0);
  for (const k of [-1, 1]) crystal(fin, k * 0.06, 0, 0.05, 0.1, 0.65, crys, 1.57, -k * 0.5);
  const bell = ap(fin, 0, -0.35, 0.1);
  torus(bell, 0.08, 0.03, gold, 0, 0, 0).rotation.y = PI / 2;
  bl(bell, 0.22, gold, 0, -0.24, 0);
  bl(bell, 0.06, redDark, 0, -0.46, 0);

  // ---- 🌌 極光 + ✨ 金粒 + ❄️ 雪 + 地上金光環 ----
  const auroraA = auroraRibbon(g, 7.2, 1.6, 0.18, 0);
  auroraA.p.position.y = 6.2;
  const auroraB = auroraRibbon(g, 5.6, 1.2, -0.28, 2.1);
  auroraB.p.position.y = 9.2;
  const sparks = particles(g, 46, { color: 0xffd740, size: 0.28, r: 5.5, h: 11, y0: 0.3, speed: 0.12, swirl: 0.3 });
  const motes = particles(g, 34, { color: 0x69f0ae, size: 0.32, r: 6.5, h: 9, y0: 1, speed: 0.08, swirl: -0.25 });
  const snow = particles(g, 40, { color: 0xffffff, size: 0.2, r: 6, h: 12, y0: 0.3, speed: 0.07, swirl: 0.2, mode: 'fall' });
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffd740, map: dotTex(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ringM);
  ring.rotation.x = -PI / 2;
  ring.position.y = 0.04;
  ring.scale.setScalar(7.5);
  ring.userData.keep = true;
  g.add(ring);

  // ---- 動畫 ----
  let roarAt = -99;
  let lastT = 0;
  g.userData.animate = (t, moving = 0) => {
    lastT = t;
    const sw = Math.sin(t * 3.2) * 0.32 * moving;
    legs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw));
    root.position.y = Math.abs(Math.sin(t * 3.2)) * 0.09 * moving;
    root.rotation.z = Math.sin(t * 1.6) * 0.02 * moving;
    chest.scale.set(1 + Math.sin(t * 1.4) * 0.012, 1 + Math.sin(t * 1.4) * 0.018, 1);
    // 吼：每 12 秒（或者 roarNow）→ 抬頭、張大口
    if ((t % 12) < 0.02 && t - roarAt > 6) roarAt = t;
    const rk = t - roarAt;
    const roar = rk < 0 || rk > 2.6 ? 0 : rk < 0.4 ? rk / 0.4 : rk < 2.0 ? 1 : 1 - (rk - 2.0) / 0.6;
    neckSegs.forEach((q, i) => {
      q.rotation.y = Math.sin(t * 0.9 - i * 0.5) * 0.12 * (1 - roar);
      q.rotation.x = (i ? -0.12 : 0) + Math.sin(t * 0.7 - i * 0.4) * 0.04 - roar * 0.12;
    });
    headWrap.rotation.x = roar * 0.35;
    head.rotation.y = Math.sin(t * 0.5) * 0.15 * (1 - moving) * (1 - roar);
    jaw.rotation.x = 0.08 + Math.abs(Math.sin(t * 0.8)) * 0.08 + roar * 0.55;
    mouthGlow.emissiveIntensity = 1.2 + roar * 3 + Math.sin(t * 2) * 0.2;
    const sp = 1.3 + moving;
    tailSegs.forEach((q, i) => {
      q.rotation.y = Math.sin(t * sp - i * 0.55) * 0.16;
      if (i) q.rotation.x = Math.sin(t * sp * 0.6 - i * 0.45) * 0.05 - 0.02;
    });
    fin.rotation.y = Math.sin(t * sp - N * 0.55) * 0.3;
    bell.rotation.z = Math.sin(t * 3) * 0.45;
    neon.emissiveIntensity = 1.8 + Math.sin(t * 2.2) * 0.7;
    eyeM.emissiveIntensity = 2.6 + Math.sin(t * 3.1) * 0.8 + roar * 2;
    crys.emissiveIntensity = 0.5 + Math.sin(t * 1.3) * 0.15;
    goldGlow.emissiveIntensity = 1.1 + Math.sin(t * 2.4) * 0.4;
    lm.forEach((m, i) => (m.emissiveIntensity = 0.4 + 1.6 * (0.5 + 0.5 * Math.sin(t * 2.5 + i * 2.1))));
    treeStar.rotation.y = t * 1.2;
    starM.emissiveIntensity = 1.8 + 0.8 * Math.sin(t * 3);
    spines.forEach((s, i) => s.scale.setScalar(1 + Math.sin(t * 2 - i * 0.6) * 0.05));
    auroraA.mat.uniforms.uTime.value = t;
    auroraB.mat.uniforms.uTime.value = t * 1.1;
    auroraA.p.rotation.y = t * 0.25;
    auroraB.p.rotation.y = -t * 0.32;
    ringM.opacity = 0.4 + 0.12 * Math.sin(t * 1.6);
    mist(t);
    sparks(t);
    motes(t);
    snow(t);
  };
  g.userData.roarNow = () => { roarAt = lastT; };
  g.userData.height = 7.4 * S;
  g.userData.move = 'walk';
  g.userData.animate(0, 0);
  bakeAll(g);
  return g;
}

export const ULTIMATE_MODELS = { [ULTIMATE_PET]: buildYuleLeviathanRexModel };
