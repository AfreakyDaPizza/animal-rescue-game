// 🐉🪽 Celestial Dragon Wings（Issue #41，小朋友 2027-01-01：「new wings new trail in rescue and fly」；1 月 9 號更新）
// Animal Rescue（背後裝飾）同 Fly for Eggs（Lv11 Aurora Dragon／Lv12 Celestial Dragon 翼）共用呢個檔 → 兩邊一模一樣，一對嘅
//
// buildCelestialWings(variant = 'celestial' | 'aurora', { quality }) → THREE.Group
//   原點 = 背脊黐住嘅位（公仔面向 -z，背脊 +z），同 fly-for-eggs/src/wings.js 一樣擺法：torso.add(w)；w.position.set(0, 1.55, 0.25)
// animateCelestialWings(root, t, { flap, air, moving })：flap 0→1 = 用力拍；air = 半空（打開），地上 = 摺埋喺背後
// disposeCelestialWings(root)：換走嗰陣叫（material 每對自己一份；geometry 每款共用，唔 dispose）
//
// 樣：龍翼（上臂 → 前臂 → 4 支指骨），中間係「星空膜」（ShaderMaterial：流動極光色帶、一閃一閃嘅星、細葉脈、發光後邊、
// 菲涅耳發光邊，膜會隨住拍翼波浪郁），後邊一排發光「星光羽」（InstancedMesh，shader 逐條擺），
// 金色發光骨線 + 關節寶石 + 背後新月徽、星塵粒子、背後光暈。每邊 ~7 個 mesh。
// 全部原創（名、樣）。

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V2 = (x, y) => new THREE.Vector2(x, y);

// ---------- 兩款顏色 ----------
export const WING_VARIANTS = {
  celestial: {
    name: 'Celestial Dragon',
    deep: 0x0b0630, a: 0x6a3cff, b: 0x3fd2ff, c: 0xff7ae6, star: 0xfff1b8, edge: 0xfff3c4,
    bone: 0x1a1d45, boneE: 0x2a1a6e, glow: 0xffc94d, gem: 0x9ff3ff, halo: 0x7c5cff, dust: [0xfff3c4, 0x9ff3ff, 0xd9b3ff, 0xffd166],
    plume: [0xffd98a, 0x8f7bff], spines: true, ring: true, // ring = 背後轉緊嘅星環（Celestial 獨有）
  },
  aurora: {
    name: 'Aurora Dragon',
    deep: 0x021a24, a: 0x1de9b6, b: 0x00b0ff, c: 0xd500f9, star: 0xe6fffa, edge: 0xc8fff0,
    bone: 0x24323a, boneE: 0x0d3b46, glow: 0x64ffda, gem: 0xea80fc, halo: 0x1de9b6, dust: [0xb9fff0, 0x64ffda, 0xea80fc, 0x80d8ff],
    plume: [0x9fffe0, 0xd37bff], spines: false,
  },
};

// ---------- 翼嘅形狀（右邊；x 向外、y 向上，單位米）----------
const R = V2(0, 0); // 膊頭
const E = V2(0.72, 0.46); // 手踭
const W = V2(1.55, 0.74); // 手腕
const TIPS = [V2(2.62, 1.12), V2(2.7, 0.24), V2(2.3, -0.56), V2(1.62, -1.0)]; // 4 支指骨尖
const WRIST = W;
const D = V2(0.86, -0.98); // 膜返到手踭下面
const B = V2(0.06, -0.86); // 貼身嘅底

// 一條「扇形」邊：由 center 望出去嘅一串點（有弧形凹位 = 龍翼扇邊）
function scallop(a, b, center, n, bow, trail, out) {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const inward = center.clone().sub(mid);
  for (let i = 1; i <= n; i++) {
    const s = i / n;
    const p = a.clone().lerp(b, s).addScaledVector(inward, bow * Math.sin(Math.PI * s));
    out.push({ p, trail: i === n ? 0.6 : trail });
  }
}

// 扇形膜 geometry：由 center（多邊形嘅一個角）向 chain 每一點拉 rings 圈 → 好多細三角（俾 shader 波浪郁）
// 屬性：aUV = (u 沿邊 0→1, v 由中心 0 → 邊 1)、aTrail = 呢度係唔係後邊（發光）
function fanGeometry(center, chain, rings, origin) {
  const pos = [];
  const uv = [];
  const trail = [];
  let total = 0;
  const lens = [0];
  for (let i = 1; i < chain.length; i++) lens.push((total += chain[i].p.distanceTo(chain[i - 1].p)));
  for (let i = 0; i < chain.length; i++) {
    const c = chain[i];
    for (let k = 0; k <= rings; k++) {
      const v = k / rings;
      const p = center.clone().lerp(c.p, v);
      // 膜向後鼓（camber）+ 越出越向後掃
      const z = 0.13 * Math.sin(Math.PI * v) * (0.6 + 0.4 * Math.sin(Math.PI * (lens[i] / total))) + Math.max(0, p.x) * 0.05;
      pos.push(p.x - origin.x, p.y - origin.y, z);
      uv.push(lens[i] / total, v);
      trail.push(c.trail * v);
    }
  }
  const idx = [];
  const S = rings + 1;
  for (let i = 0; i < chain.length - 1; i++) {
    for (let k = 0; k < rings; k++) {
      const a = i * S + k;
      const b = (i + 1) * S + k;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aTrail', new THREE.Float32BufferAttribute(trail, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// 一支骨（錐形圓柱）由 a 去 b（2D，z = 0），origin = 呢個 group 嘅原點
function boneGeo(a, b, r0, r1, origin, z = 0, seg = 6) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1);
  g.translate(0, len / 2, 0);
  g.rotateZ(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2);
  g.translate(a.x - origin.x, a.y - origin.y, z);
  return g;
}
function gemGeo(p, r, origin, z = 0) {
  const g = new THREE.OctahedronGeometry(r, 0);
  g.scale(1, 1.3, 0.8);
  g.translate(p.x - origin.x, p.y - origin.y, z);
  return g;
}
function spineGeo(a, b, n, h, origin) {
  // 前邊一排向上嘅水晶尖刺
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = (i + 0.6) / (n + 0.4);
    const p = a.clone().lerp(b, s);
    const g = new THREE.ConeGeometry(0.045, h * (1 - 0.35 * s), 4);
    g.translate(0, h * 0.5, 0);
    g.rotateZ(Math.atan2(b.y - a.y, b.x - a.x) - 0.55);
    g.translate(p.x - origin.x, p.y - origin.y, 0);
    out.push(g);
  }
  return out;
}

// ---------- geometry（每款共用，做一次）----------
let GEO = null;
function geometries() {
  if (GEO) return GEO;
  // 外膜（手踭 group 入面，原點 = E）：由手腕 W 扇出去 T1 → T2 → T3 → T4 → D → E
  const outerChain = [{ p: TIPS[0].clone(), trail: 0 }];
  for (let i = 0; i < 3; i++) scallop(TIPS[i], TIPS[i + 1], W, 7, 0.2, 1, outerChain);
  scallop(TIPS[3], D, W, 7, 0.16, 1, outerChain);
  for (let i = 1; i <= 4; i++) outerChain.push({ p: D.clone().lerp(E, i / 4), trail: 0 }); // 前臂下面（同內膜重疊少少，唔見縫）
  const outer = fanGeometry(W, outerChain, 9, E);
  // 內膜（膊頭 group，原點 = R）：由膊頭扇出去 E → D → B
  const innerChain = [{ p: E.clone(), trail: 0 }];
  for (let i = 1; i <= 4; i++) innerChain.push({ p: E.clone().lerp(D.clone().add(V2(0.04, 0)), i / 4), trail: 0 });
  scallop(D, B, R.clone().add(V2(0.3, 0.1)), 6, 0.14, 1, innerChain);
  const inner = fanGeometry(R, innerChain, 7, R);
  // 後邊星光羽嘅位（外膜後邊，每隔一點）
  const plumeSpots = [];
  for (let i = 1; i < outerChain.length - 4; i += 2) {
    const c = outerChain[i];
    if (c.trail < 0.9) continue;
    const dir = c.p.clone().sub(W).normalize();
    plumeSpots.push({ x: c.p.x - E.x, y: c.p.y - E.y, ang: Math.atan2(dir.y, dir.x) + Math.PI / 2 });
  }
  // 骨：上臂（膊頭 group）
  const upper = mergeGeometries([boneGeo(R, E, 0.085, 0.06, R), gemGeo(R.clone().add(V2(0.02, 0)), 0.08, R, 0)].map((g) => g.toNonIndexed()));
  // 骨：前臂 + 4 支指骨 + 拇指爪（手踭 group）
  const lowerParts = [boneGeo(E, W, 0.062, 0.05, E)];
  TIPS.forEach((t, i) => lowerParts.push(boneGeo(W, t, 0.045 - i * 0.004, 0.012, E)));
  const thumb = new THREE.ConeGeometry(0.05, 0.3, 5);
  thumb.translate(0, 0.15, 0);
  thumb.rotateZ(0.35);
  thumb.translate(W.x - E.x + 0.02, W.y - E.y + 0.05, -0.02);
  lowerParts.push(thumb);
  const lower = mergeGeometries(lowerParts.map((g) => g.toNonIndexed()));
  // 發光：骨上面兩面都有嘅幼金線 + 關節寶石
  const glowLower = [];
  for (const z of [0.045, -0.045]) {
    glowLower.push(boneGeo(E, W, 0.014, 0.012, E, z, 4));
    TIPS.forEach((t) => glowLower.push(boneGeo(W, W.clone().lerp(t, 0.92), 0.012, 0.004, E, z * 0.7, 4)));
  }
  glowLower.push(gemGeo(E, 0.075, E), gemGeo(W, 0.07, E));
  TIPS.forEach((t) => glowLower.push(gemGeo(t, 0.04, E)));
  const glowUpper = [boneGeo(R, E, 0.016, 0.014, R, 0.07, 4), boneGeo(R, E, 0.016, 0.014, R, -0.07, 4)];
  const spinesU = spineGeo(R, E, 3, 0.22, R);
  const spinesL = spineGeo(E, W, 3, 0.2, E);
  // 背帶扣 + 新月徽
  const mount = new THREE.BoxGeometry(0.46, 0.34, 0.12);
  const crescent = new THREE.TorusGeometry(0.17, 0.035, 8, 28, Math.PI * 1.35);
  crescent.rotateZ(Math.PI * 0.82);
  crescent.translate(0, 0.32, 0.08);
  const star = new THREE.OctahedronGeometry(0.06, 0);
  star.scale(1, 1.5, 0.5);
  star.translate(0.04, 0.32, 0.08);
  GEO = {
    outer, inner, plumeSpots, upper, lower,
    glowLower: mergeGeometries(glowLower.map((g) => g.toNonIndexed())),
    glowUpper: mergeGeometries(glowUpper.map((g) => g.toNonIndexed())),
    spinesU: mergeGeometries(spinesU.map((g) => g.toNonIndexed())),
    spinesL: mergeGeometries(spinesL.map((g) => g.toNonIndexed())),
    mount,
    crest: mergeGeometries([crescent.toNonIndexed(), star.toNonIndexed()]),
    plume: plumeGeometry(),
  };
  return GEO;
}

// 星光羽：上闊下尖嘅長葉（頂部做原點、向下掛）
function plumeGeometry() {
  const s = new THREE.Shape();
  const L = 0.62;
  const w = 0.075;
  s.moveTo(-w * 0.5, 0);
  s.quadraticCurveTo(-w * 1.3, -L * 0.45, 0, -L);
  s.quadraticCurveTo(w * 1.3, -L * 0.45, w * 0.5, 0);
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 6);
  const uv = g.attributes.uv;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (w * 1.3) * 0.5 + 0.5, -p.getY(i) / L);
  return g;
}

// ---------- shader ----------
const MEMBRANE_VS = /* glsl */ `
  attribute vec2 aUV;
  attribute float aTrail;
  uniform float uTime;
  uniform float uFlap;
  varying vec2 vUV;
  varying float vTrail;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vView;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vUV = aUV;
    vTrail = aTrail;
    vec3 p = position;
    // 膜波浪：由翼根向外傳，拍翼時鼓起
    float wave = sin(aUV.x * 11.0 - uTime * 3.6) * 0.035 + sin(aUV.x * 5.0 + uTime * 1.7) * 0.02;
    p.z += (wave + uFlap * 0.16 * sin(3.14159 * aUV.y)) * aUV.y;
    vPos = position;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const MEMBRANE_FS = /* glsl */ `
  uniform float uTime;
  uniform float uFlap;
  uniform float uSeed;
  uniform vec3 uDeep;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  uniform vec3 uStar;
  uniform vec3 uEdge;
  uniform float uDay;
  uniform float uGain;
  varying vec2 vUV;
  varying float vTrail;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vView;
  #include <common>
  #include <fog_pars_fragment>
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float stars(vec2 p, float scale, float thr) {
    vec2 g = p * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float r = h21(id + uSeed);
    if (r < thr) return 0.0;
    vec2 o = vec2(h21(id + 7.1), h21(id + 3.7)) - 0.5;
    float d = length(f - o * 0.6);
    float tw = 0.55 + 0.45 * sin(uTime * (2.0 + r * 4.0) + r * 40.0);
    float core = smoothstep(0.16, 0.0, d);
    float cross = smoothstep(0.03, 0.0, abs(f.x - o.x * 0.6)) * smoothstep(0.35, 0.0, abs(f.y - o.y * 0.6))
                + smoothstep(0.03, 0.0, abs(f.y - o.y * 0.6)) * smoothstep(0.35, 0.0, abs(f.x - o.x * 0.6));
    return (core + cross * 0.5) * tw;
  }
  void main() {
    float u = vUV.x;
    float v = vUV.y;
    // 極光色帶：沿住翼流動
    float flow = sin(u * 9.0 - uTime * 0.9 + v * 3.0) * 0.5 + 0.5;
    float flow2 = sin(u * 4.0 + uTime * 0.6 - v * 5.0 + vPos.x * 1.5) * 0.5 + 0.5;
    vec3 band = mix(uA, uB, flow);
    band = mix(band, uC, smoothstep(0.55, 1.0, flow2) * 0.65);
    vec3 col = mix(uDeep, band, smoothstep(0.05, 0.95, v) * 0.85 + 0.1);
    // 細葉脈（由手腕放射出去）
    float vein = smoothstep(0.045, 0.0, abs(fract(u * 18.0) - 0.5) - 0.44) * smoothstep(0.15, 0.6, v) * 0.35;
    col += band * vein;
    // 星
    float s = stars(vPos.xy, 9.0, 0.86) + stars(vPos.xy + 3.3, 17.0, 0.9) * 0.6;
    col += uStar * s * 1.6;
    // 後邊發光 + 菲涅耳邊
    float edge = smoothstep(0.9, 1.0, v) * vTrail;
    float pulse = 0.75 + 0.25 * sin(uTime * 3.0 - u * 12.0);
    col += uEdge * edge * (0.75 + uFlap * 0.5) * pulse;
    float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 2.0);
    col += band * fres * 0.6;
    // 流光：一條光由翼根掃去翼尖
    float sweep = smoothstep(0.08, 0.0, abs(fract(uTime * 0.25 + uSeed * 0.1) * 1.6 - 0.3 - u));
    col += uEdge * sweep * 0.5 * v;
    float alpha = clamp(0.72 + 0.22 * v + s * 0.3 + edge * 0.3 + fres * 0.15, 0.0, 1.0);
    // 日頭：深色部分唔好太透明（唔係會變「透明膠」），夜晚可以更亮
    col *= mix(1.25, 1.0, uDay) * uGain;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;
// 星光羽：InstancedMesh，每條自己擺（用 gl_InstanceID）
const PLUME_VS = /* glsl */ `
  uniform float uTime;
  uniform float uFlap;
  varying vec2 vUv;
  varying float vI;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    float i = float(gl_InstanceID);
    vI = i;
    vec3 p = position;
    // 以頂為軸擺：波浪 + 拍翼時散開
    float a = sin(uTime * 3.2 + i * 0.8) * 0.22 + uFlap * 0.35 * sin(uTime * 17.0 + i);
    float c = cos(a), s = sin(a);
    p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z + sin(uTime * 2.3 + i * 1.3) * 0.06 * uv.y);
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const PLUME_FS = /* glsl */ `
  uniform float uTime;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform float uGain;
  varying vec2 vUv;
  varying float vI;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    float along = vUv.y; // 0 = 頂、1 = 尖
    float across = abs(vUv.x - 0.5) * 2.0;
    float core = smoothstep(1.0, 0.0, across) * (1.0 - along * 0.6);
    float shimmer = 0.7 + 0.3 * sin(uTime * 5.0 - along * 10.0 + vI * 1.7);
    vec3 col = mix(uA, uB, along) * (0.55 + core * 0.8) * shimmer * uGain;
    float alpha = (0.3 + core * 0.6) * (1.0 - smoothstep(0.5, 1.0, along));
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;
// 星塵粒子（四角星形）
const DUST_VS = /* glsl */ `
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aSize;
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uScale;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.5, -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;
const DUST_FS = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    float core = smoothstep(0.22, 0.0, d);
    float cross = (smoothstep(0.06, 0.0, abs(p.x)) + smoothstep(0.06, 0.0, abs(p.y))) * smoothstep(0.5, 0.0, d);
    float a = (core + cross * 0.7) * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * (1.0 + core), a);
  }
`;
export { DUST_VS, DUST_FS };

const col3 = (hex) => new THREE.Color(hex);

function membraneMaterial(V, seed, gain) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uFlap: { value: 0 }, uSeed: { value: seed }, uDay: { value: 1 }, uGain: { value: gain },
      uDeep: { value: col3(V.deep) }, uA: { value: col3(V.a) }, uB: { value: col3(V.b) }, uC: { value: col3(V.c) },
      uStar: { value: col3(V.star) }, uEdge: { value: col3(V.edge) },
    }]),
    vertexShader: MEMBRANE_VS,
    fragmentShader: MEMBRANE_FS,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: true,
  });
}
function plumeMaterial(V, gain) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uFlap: { value: 0 }, uGain: { value: gain }, uA: { value: col3(V.plume[0]) }, uB: { value: col3(V.plume[1]) } }]),
    vertexShader: PLUME_VS,
    fragmentShader: PLUME_FS,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
}
export function dustMaterial(scale = 90) {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: { value: scale } },
    vertexShader: DUST_VS,
    fragmentShader: DUST_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

let glowTex = null;
export function softGlowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

// ---------- 一邊翼 ----------
function buildSide(V, G, FG, M, mirror, dustN) {
  const side = new THREE.Group();
  side.scale.x = mirror ? -1 : 1;
  const pivot = new THREE.Group();
  pivot.position.set(0.14, 0.05, 0.02);
  side.add(pivot);
  const mk = (g, m, parent, shadow = false) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = shadow;
    o.frustumCulled = false; // shader 郁頂點：bounding 唔準，唔好俾佢無端消失
    parent.add(o);
    return o;
  };
  mk(G.upper, M.bone, pivot, true);
  mk(G.glowUpper, M.glow, pivot);
  mk(FG.inner, M.membrane, pivot);
  if (V.spines) mk(G.spinesU, M.spine, pivot);
  const elbow = new THREE.Group();
  elbow.position.set(E.x, E.y, 0);
  pivot.add(elbow);
  mk(FG.lower, M.bone, elbow, true);
  mk(FG.glowLower, M.glow, elbow);
  mk(FG.outer, M.membrane, elbow);
  if (V.spines) mk(FG.spinesL, M.spine, elbow);
  let plumes = null;
  if (M.plume) {
    plumes = new THREE.InstancedMesh(G.plume, M.plume, G.plumeSpots.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    G.plumeSpots.forEach((s, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), s.ang - Math.PI / 2 + 0.15);
      const k = 0.75 + 0.5 * Math.sin((i / G.plumeSpots.length) * Math.PI);
      m4.compose(new THREE.Vector3(s.x, s.y, 0.08), q, new THREE.Vector3(1, k, 1));
      plumes.setMatrixAt(i, m4);
    });
    plumes.frustumCulled = false;
    elbow.add(plumes);
  }
  // 星塵：喺外膜上面出，慢慢飄向後、向下，一閃一閃
  let dust = null;
  if (dustN > 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustN * 3), 3));
    const cols = new Float32Array(dustN * 3);
    const c = new THREE.Color();
    for (let i = 0; i < dustN; i++) {
      c.setHex(V.dust[i % V.dust.length]);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('aColor', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(dustN), 1));
    const sizes = new Float32Array(dustN);
    for (let i = 0; i < dustN; i++) sizes[i] = 0.6 + Math.random() * 1.0;
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    dust = new THREE.Points(g, M.dust);
    dust.frustumCulled = false;
    dust.userData.seeds = Array.from({ length: dustN }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
    elbow.add(dust);
  }
  return { side, pivot, elbow, plumes, dust };
}


// ================= 🪽 摺翼 =================
// 好似真龍／蝙蝠咁摺：① 指骨（連膜）向後收埋貼住前臂（好似收扇）② 前臂喺手踭向後摺返貼住上臂 ③ 內膜收窄貼住上臂
// → 成隻翼變做一條窄窄嘅「收埋咗」翼，之後 pivot 將佢擺喺背脊（翼尖喺膊頭上面、向後斜）
// 做法：CPU 改每對翼自己嘅 geometry 頂點（foldXY），淨係 fold 值有變先改（起跳／落地嗰下半秒左右）
// FOLD = 摺埋時 pivot 嘅擺位（rz 向上抬、ry 向後、rx、s 縮細）；dev console 可以改 window.__cwFOLD 嚟試
export const FOLD = { rz: 0.28, ry: -0.8, rx: 0.12, s: 0.85, elbow: -2.72, fingers: 0.18, inner: 0.15 };
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__cwFOLD = FOLD;
const UP_ANG = Math.atan2(E.y, E.x); // 上臂方向
const PHI_E = Math.atan2(E.y - W.y, E.x - W.x); // 由手腕望返手踭
const TAU = Math.PI * 2;
// (x, y) = pivot 空間（elbow = false）或者手踭空間（elbow = true）；回傳 [x', y', 轉咗幾多度（俾法線用）]
const FOLD_OUT = [0, 0, 0];
function foldXY(x, y, k, elbow) {
  if (!elbow) {
    // 內膜：以膊頭為中心，角度收埋向上臂
    const r = Math.hypot(x, y);
    const th = Math.atan2(y, x);
    if (th >= UP_ANG || r < 1e-6) {
      FOLD_OUT[0] = x; FOLD_OUT[1] = y; FOLD_OUT[2] = 0;
      return FOLD_OUT;
    }
    const c = 1 - (1 - FOLD.inner) * k;
    const th2 = UP_ANG + (th - UP_ANG) * c;
    FOLD_OUT[0] = Math.cos(th2) * r; FOLD_OUT[1] = Math.sin(th2) * r; FOLD_OUT[2] = th2 - th;
    return FOLD_OUT;
  }
  // ① 指骨：以手腕為中心，角度收埋向「望返手踭」嗰個方向
  let qx = x + E.x - W.x;
  let qy = y + E.y - W.y;
  let d = 0;
  const r = Math.hypot(qx, qy);
  if (r > 1e-6) {
    let del = (((Math.atan2(qy, qx) - PHI_E) % TAU) + TAU) % TAU;
    if (del > Math.PI * 1.15) del -= TAU; // 拇指爪等：近手踭嗰邊
    d = del * (1 - (1 - FOLD.fingers) * k) - del;
    const cs = Math.cos(d), sn = Math.sin(d);
    const nx = qx * cs - qy * sn;
    qy = qx * sn + qy * cs;
    qx = nx;
  }
  // ② 前臂：以手踭為中心向後摺
  const a = FOLD.elbow * k;
  const px = qx + W.x - E.x;
  const py = qy + W.y - E.y;
  const cs = Math.cos(a), sn = Math.sin(a);
  FOLD_OUT[0] = px * cs - py * sn; FOLD_OUT[1] = px * sn + py * cs; FOLD_OUT[2] = d + a;
  return FOLD_OUT;
}
function foldGeometries(G, V) {
  const list = [];
  const add = (geo, elbow) => {
    const g = geo.clone();
    const e = { geometry: g, elbow, pos: Float32Array.from(g.attributes.position.array), nor: g.attributes.normal ? Float32Array.from(g.attributes.normal.array) : null };
    list.push(e);
    return g;
  };
  const FG = {
    inner: add(G.inner, false),
    lower: add(G.lower, true),
    glowLower: add(G.glowLower, true),
    outer: add(G.outer, true),
    spinesL: V.spines ? add(G.spinesL, true) : null,
    list,
  };
  return FG;
}
function applyFold(W, k) {
  for (const e of W.FG.list) {
    const P = e.geometry.attributes.position;
    const N = e.geometry.attributes.normal;
    const pa = P.array;
    const na = N?.array;
    for (let i = 0; i < P.count; i++) {
      const o = foldXY(e.pos[i * 3], e.pos[i * 3 + 1], k, e.elbow);
      pa[i * 3] = o[0];
      pa[i * 3 + 1] = o[1];
      // 摺埋嗰陣一層層疊（唔好 z-fight）：越出越向後少少
      pa[i * 3 + 2] = e.pos[i * 3 + 2] + (e.elbow ? 0.05 : 0.0) * k;
      if (na && e.nor) {
        const cs = Math.cos(o[2]), sn = Math.sin(o[2]);
        const nx = e.nor[i * 3], ny = e.nor[i * 3 + 1];
        na[i * 3] = nx * cs - ny * sn;
        na[i * 3 + 1] = nx * sn + ny * cs;
      }
    }
    P.needsUpdate = true;
    if (N) N.needsUpdate = true;
  }
  // 星光羽（InstancedMesh）：位置 + 角度跟住摺
  const G = geometries();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  for (const S of W.sides) {
    if (!S.plumes) continue;
    G.plumeSpots.forEach((sp, i) => {
      const o = foldXY(sp.x, sp.y, k, true);
      q.setFromAxisAngle(zAxis, sp.ang - Math.PI / 2 + 0.15 + o[2]);
      const kk = (0.75 + 0.5 * Math.sin((i / G.plumeSpots.length) * Math.PI)) * (1 - 0.35 * k);
      m4.compose(v.set(o[0], o[1], 0.08 + 0.05 * k), q, sc.set(1, kk, 1));
      S.plumes.setMatrixAt(i, m4);
    });
    S.plumes.instanceMatrix.needsUpdate = true;
  }
}

// ================= 主 API =================
// gain：整體光度（Animal Rescue 有 Bloom，用 0.8 唔好咁白）
export function buildCelestialWings(variant = 'celestial', { quality = 3, gain = 1 } = {}) {
  const V = WING_VARIANTS[variant] || WING_VARIANTS.celestial;
  const G = geometries();
  const low = quality <= 1;
  const M = {
    membrane: membraneMaterial(V, variant === 'aurora' ? 3.7 : 0.0, gain),
    bone: new THREE.MeshStandardMaterial({ color: V.bone, metalness: 0.7, roughness: 0.3, emissive: V.boneE, emissiveIntensity: 0.55 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(V.glow).multiplyScalar(1.15 * gain) }),
    spine: new THREE.MeshStandardMaterial({ color: V.gem, metalness: 0.2, roughness: 0.1, emissive: V.gem, emissiveIntensity: 0.9, transparent: true, opacity: 0.92 }),
    plume: low ? null : plumeMaterial(V, gain),
    dust: dustMaterial(),
  };
  const root = new THREE.Group();
  root.name = `wings-${V.name}`;
  root.userData.mmSkip = true; // Animal Rescue motionMerge 唔好焊（會郁）
  const mount = new THREE.Mesh(G.mount, M.bone);
  mount.position.z = 0.02;
  root.add(mount);
  const crest = new THREE.Mesh(G.crest, M.glow);
  root.add(crest);
  const dustN = low ? 8 : 22;
  // 🪽 摺翼（Issue #41「THE WINGS DONT FOLD」）：每對翼自己一份會變形嘅 geometry（兩邊共用，因為左邊係鏡像）
  const FG = foldGeometries(G, V);
  const Rt = buildSide(V, G, FG, M, false, dustN);
  const Lt = buildSide(V, G, FG, M, true, dustN);
  root.add(Rt.side, Lt.side);
  // 背後光暈
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softGlowTexture(), color: V.halo, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.set(0, 0.1, 0.45);
  halo.scale.set(5.5, 3.6, 1);
  root.add(halo);
  // 💫 星環（Celestial）：背後一個發光金環 + 8 粒星圍住轉
  let ring = null;
  if (V.ring) {
    ring = new THREE.Group();
    ring.position.set(0, 0.55, 0.42);
    const rm = M.glow;
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 6, 48), rm);
    torus.frustumCulled = false;
    ring.add(torus);
    const stars = new THREE.Group();
    const sg = new THREE.OctahedronGeometry(0.07, 0);
    sg.scale(1, 1.6, 0.5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(sg, i % 2 ? M.spine : rm);
      st.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0);
      st.rotation.z = a - Math.PI / 2;
      stars.add(st);
    }
    ring.add(stars);
    ring.userData = { torus, stars, sg };
    root.add(ring);
  }
  root.userData.cwings = { V, M, FG, sides: [Rt, Lt], halo, crest, ring, spread: 0, fold: -1, lastT: null, variant };
  animateCelestialWings(root, 0);
  return root;
}

const lerp = (a, b, k) => a + (b - a) * k;

export function animateCelestialWings(root, t, { flap = 0, air = false, moving = 0, day = 1 } = {}) {
  const W = root?.userData?.cwings;
  if (!W) return;
  const dt = W.lastT == null ? 0 : Math.max(0, Math.min(0.1, t - W.lastT));
  W.lastT = t;
  W.spread += ((air ? 1 : 0) - W.spread) * Math.min(1, dt * 7); // 大約 0.4 秒摺埋／打開（睇得到個動作）
  const s = W.spread;
  const f = Math.max(0, Math.min(1, flap));
  const breathe = Math.sin(t * 1.5) * 0.05;
  const beat = Math.sin(t * 15) * f;
  const glide = air ? Math.sin(t * 2.6) * 0.08 : 0;
  // 摺幾多（0 = 打開、1 = 摺埋）：smoothstep 令動作有頭有尾
  const k = 1 - s * s * (3 - 2 * s);
  if (Math.abs(k - W.fold) > 0.002 || (k === 0 && W.fold !== 0) || (k === 1 && W.fold !== 1)) {
    applyFold(W, k);
    W.fold = k;
  }
  const sm = 1 - k;
  for (const S of W.sides) {
    // 摺埋：成隻翼擺喺背脊（翼尖喺膊頭上面、向後斜）；打開：向兩邊伸、慢慢滑翔擺動
    S.pivot.rotation.order = 'YZX';
    S.pivot.rotation.y = lerp(FOLD.ry, -0.18, sm) + moving * k * 0.06 + beat * 0.12;
    S.pivot.rotation.z = lerp(FOLD.rz, 0.12, sm) + breathe * (0.4 + 0.6 * sm) + glide + beat * 0.55;
    S.pivot.rotation.x = lerp(FOLD.rx, -0.04, sm);
    S.pivot.scale.setScalar(lerp(FOLD.s, 1, sm));
    S.elbow.rotation.z = Math.sin(t * 15 - 0.8) * f * 0.12 + breathe * 0.3 * sm;
    if (S.dust) {
      const p = S.dust.geometry.attributes.position;
      const a = S.dust.geometry.attributes.aAlpha;
      const seeds = S.dust.userData.seeds;
      for (let i = 0; i < seeds.length; i++) {
        const [r0, r1, r2, r3] = seeds[i];
        const life = (t * (0.35 + r2 * 0.3) + r3) % 1;
        // 膜上面隨機一點（手腕扇形）
        const tip = TIPS[Math.floor(r0 * 4) % 4];
        const kk = 0.25 + r1 * 0.75;
        const o = foldXY(lerp(WRIST.x, tip.x, kk) - E.x, lerp(WRIST.y, tip.y, kk) - E.y, k, true);
        p.setXYZ(i, o[0] + Math.sin(t + i) * 0.05, o[1] - life * 0.5, 0.1 + life * 0.9);
        a.setX(i, Math.sin(Math.PI * life) * (0.55 + 0.45 * Math.sin(t * 7 + i * 3)) * (0.35 + 0.65 * s));
      }
      p.needsUpdate = true;
      a.needsUpdate = true;
    }
  }
  const M = W.M;
  M.membrane.uniforms.uTime.value = t;
  M.membrane.uniforms.uFlap.value = f;
  M.membrane.uniforms.uDay.value = day;
  if (M.plume) {
    M.plume.uniforms.uTime.value = t;
    M.plume.uniforms.uFlap.value = f;
  }
  M.bone.emissiveIntensity = 0.45 + 0.2 * Math.sin(t * 2.2) + f * 0.3;
  M.spine.emissiveIntensity = 0.7 + 0.4 * Math.sin(t * 3.1);
  W.halo.material.opacity = (0.22 + 0.1 * Math.sin(t * 1.8) + f * 0.2) * (0.45 + 0.55 * s);
  const hs = 1 + 0.06 * Math.sin(t * 1.3) + s * 0.35;
  W.halo.scale.set(5 * hs, 3.3 * hs, 1);
  W.crest.rotation.z = Math.sin(t * 1.2) * 0.08;
  if (W.ring) {
    W.ring.userData.stars.rotation.z = t * 0.6;
    W.ring.rotation.z = Math.sin(t * 0.7) * 0.1;
    W.ring.scale.setScalar((0.75 + 0.45 * s) * (1 + 0.04 * Math.sin(t * 2.4) + f * 0.12));
  }
}

export function disposeCelestialWings(root) {
  const W = root?.userData?.cwings;
  if (!W) return;
  for (const m of Object.values(W.M)) m?.dispose?.();
  W.halo.material.dispose();
  for (const S of W.sides) S.dust?.geometry.dispose();
  for (const g of W.FG.list) g.geometry.dispose();
  if (W.ring) {
    W.ring.userData.torus.geometry.dispose();
    W.ring.userData.sg.dispose();
  }
  root.userData.cwings = null;
}

export const isCelestialWings = (o) => !!o?.userData?.cwings;
