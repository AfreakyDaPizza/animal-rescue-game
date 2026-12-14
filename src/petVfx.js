// 🐾✨ Issue #39：寵物特效（小朋友：「And make the movement animation like beta d like better and add vfx to pets」）
//
// petAnim.js 每隻寵物個 animate 發生「事件」就叫 petFx(g, 事件, 多少)：
//   STEP 落腳（地上起少少塵／雪）、LAND 落地（一圈塵）、JUMP 起跳、SIG_START／SIG 簽名動作（閃光爆開 + 地上發光圈 + 一路有星星）、
//   HAPPY 開心（心心 + 星星）、SWIM 游水（水圈 + 水點）、FLY 飛（風絲）、SHIMMER Legendary 或以上（身邊間中閃一閃）
//
// 做法（好平）：
// - 全部粒子一個 THREE.Points（1 個 draw call）+ 地上圈一個 InstancedMesh（1 個 draw call）；一張 canvas 圖集（8 款：塵、閃、心、星、圈、風、雪、水點）
// - 「預乘 alpha」混色：每粒自己揀「加光」（閃光／星星）定「普通」（塵）→ 同一個 draw call 做晒兩種
// - 粒子池（Float32Array，死咗嗰粒用最尾嗰粒補位）：冇每格新物件；每格淨係上傳生緊嗰幾粒
// - 每隻寵物：淨係有事件嗰陣先檢查（喺唔喺主場景、有冇收埋（H）、喺唔喺畫面、離鏡頭幾遠），平時零成本
// - 畫質：最低（手機預設）= 冇；低 = 少一半；手機 = 再少；⚙️ Settings「🐾 Pet Effects」可以閂（localStorage animal-rescue-petfx）
// - main.js：initPetVfx(scene)、setPetVfxQuality(level, mobile)、setPetVfxGround('dust'|'snow')、每格 updatePetVfx(dt, camera, active)
//
// ✨ Eternal 專屬特效（2026-12-14，小朋友：「in the vfxs the eternals gets custom ones, glaciernorath has blue frost aurora
//    around it when it roars and when idle the blue aura swirls around it」）：
// - 每隻 Eternal 喺 src/data/eternalVfx.js 有一套（顏色、形狀、款式，小朋友可以自己改）；petAnim 每 0.15 秒叫 AURA（抱住都叫），
//   簽名動作用自己嘅爆開 + 地上衝擊波 + 北極光幕（代替普通嘅閃光）；冇簽名動作嘅 Eternal 開心（cheer）就當吼
// - 身邊轉嘅粒子「黐」住隻寵物（anchor：每格跟佢個 matrixWorld 郁），用極坐標（半徑、角度、角速度）→ 一路圍住佢轉，佢行都唔會甩低
// - 北極光／光環：一個開口圓筒 InstancedMesh（全部寵物一個 draw call，shader 畫光幕、光絲、旋渦），加光混色
// - 低畫質／手機：唔畫平時嗰個光環（淨係吼嗰陣先有光幕），粒子跟 rate 減
import * as THREE from 'three';
import { eternalVfxFor } from './data/eternalVfx.js';

export const STEP = 1, LAND = 2, JUMP = 3, SIG_START = 4, SIG = 5, HAPPY = 6, SWIM = 7, FLY = 8, SHIMMER = 9, BIGLAND = 10, AURA = 11;

// 圖集格（4 × 4）
const F_PUFF = 0, F_SPARK = 1, F_HEART = 2, F_STAR = 3, F_RING = 4, F_WISP = 5, F_SNOW = 6, F_DROP = 7;
const F_FLAKE = 8, F_FEATHER = 9, F_LEAF = 10, F_ROCK = 11, F_EYE = 12, F_BUBBLE = 13, F_BOLT = 14, F_ORB = 15;
const FRAME_OF = { puff: F_PUFF, spark: F_SPARK, heart: F_HEART, star: F_STAR, ring: F_RING, wisp: F_WISP, snow: F_SNOW, drop: F_DROP,
  flake: F_FLAKE, feather: F_FEATHER, leaf: F_LEAF, rock: F_ROCK, eye: F_EYE, bubble: F_BUBBLE, bolt: F_BOLT, orb: F_ORB };

// 每粒幾多個數：x y z vx vy vz age life s0 s1 r g b frame grav add | anchor(+1) 半徑 角度 角速度 半徑速度 (21) 留位
// （rot spin 用另一個 array）。anchor > 0 = 黐住隻寵物：x z 唔用，用 半徑／角度；y 係離佢腳底幾高
const ST = 22;
let MAXP = 1000;
const MAXR = 40;
let S = new Float32Array(MAXP * ST);
let ROT = new Float32Array(MAXP * 2); // rot, spin
let n = 0; // 生緊幾多粒
let pts = null, rings = null, geo = null, ringGeo = null;
let aPos, aCol, aSize, aMisc, rCol;
const R = []; // 地上圈：{ age, life, r0, r1, x, y, z, follow, cr, cg, cb, add, a }
let nr = 0;
let sceneRef = null;
let level = 3, mobile = false, userOn = true, active = true, ground = 'dust';
let rate = 1; // 畫質倍數（0 = 冇）
let maxDist = 42;
let tNow = 0;

try {
  userOn = localStorage.getItem('animal-rescue-petfx') !== '0';
} catch {
  // 記唔到：預設開
}

// ---- 圖集（canvas 畫）----
function atlas() {
  const C = 64;
  const cv = document.createElement('canvas');
  cv.width = C * 4;
  cv.height = C * 4;
  const x = cv.getContext('2d');
  const cell = (i, fn) => {
    x.save();
    x.translate((i % 4) * C + C / 2, Math.floor(i / 4) * C + C / 2);
    fn();
    x.restore();
  };
  const radial = (r, stops) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const [k, c] of stops) g.addColorStop(k, c);
    return g;
  };
  // 0 塵：軟波波（中間實啲）
  cell(F_PUFF, () => {
    x.fillStyle = radial(30, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]);
    x.beginPath();
    x.arc(0, 0, 30, 0, Math.PI * 2);
    x.fill();
  });
  // 1 閃：四角星 + 光暈
  cell(F_SPARK, () => {
    x.fillStyle = radial(14, [[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
    x.fillRect(-16, -16, 32, 32);
    x.fillStyle = '#fff';
    x.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 ? 4 : 30;
      x.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
    x.fill();
  });
  // 2 心
  cell(F_HEART, () => {
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(0, 22);
    x.bezierCurveTo(-34, -2, -18, -30, 0, -12);
    x.bezierCurveTo(18, -30, 34, -2, 0, 22);
    x.fill();
  });
  // 3 五角星
  cell(F_STAR, () => {
    x.fillStyle = '#fff';
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = i % 2 ? 11 : 27;
      x.lineTo(Math.sin(a) * r, -Math.cos(a) * r + 2);
    }
    x.fill();
  });
  // 4 圈（軟邊）
  cell(F_RING, () => {
    x.fillStyle = radial(31, [[0, 'rgba(255,255,255,0)'], [0.62, 'rgba(255,255,255,0)'], [0.82, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
    x.fillRect(-32, -32, 64, 64);
  });
  // 5 風絲：一條彎彎嘅幼線
  cell(F_WISP, () => {
    x.strokeStyle = 'rgba(255,255,255,0.95)';
    x.lineWidth = 4;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-26, 6);
    x.quadraticCurveTo(0, -12, 26, 2);
    x.stroke();
  });
  // 6 雪：細波波（邊實）
  cell(F_SNOW, () => {
    x.fillStyle = radial(22, [[0, 'rgba(255,255,255,1)'], [0.6, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
    x.beginPath();
    x.arc(0, 0, 22, 0, Math.PI * 2);
    x.fill();
  });
  // 7 水點
  cell(F_DROP, () => {
    x.fillStyle = radial(18, [[0, 'rgba(255,255,255,1)'], [0.7, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]);
    x.beginPath();
    x.moveTo(0, -20);
    x.quadraticCurveTo(16, 6, 0, 16);
    x.quadraticCurveTo(-16, 6, 0, -20);
    x.fill();
  });
  // 8 雪花（六條手臂）
  cell(F_FLAKE, () => {
    x.fillStyle = radial(16, [[0, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]);
    x.fillRect(-18, -18, 36, 36);
    x.strokeStyle = '#fff';
    x.lineCap = 'round';
    x.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      x.save();
      x.rotate((i / 6) * Math.PI * 2);
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(0, -27);
      x.moveTo(0, -14);
      x.lineTo(-7, -21);
      x.moveTo(0, -14);
      x.lineTo(7, -21);
      x.stroke();
      x.restore();
    }
  });
  // 9 羽毛
  cell(F_FEATHER, () => {
    x.rotate(0.5);
    const gr = x.createLinearGradient(0, -28, 0, 26);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0.35)');
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(0, -29);
    x.bezierCurveTo(15, -16, 13, 12, 0, 24);
    x.bezierCurveTo(-13, 12, -15, -16, 0, -29);
    x.fill();
    x.strokeStyle = 'rgba(160,160,160,0.9)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(0, -24);
    x.lineTo(0, 29);
    x.stroke();
  });
  // 10 葉（有葉脈）
  cell(F_LEAF, () => {
    x.rotate(-0.6);
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(0, -27);
    x.quadraticCurveTo(22, -4, 0, 25);
    x.quadraticCurveTo(-22, -4, 0, -27);
    x.fill();
    x.strokeStyle = 'rgba(120,120,120,1)';
    x.lineWidth = 2.5;
    x.beginPath();
    x.moveTo(0, -22);
    x.lineTo(0, 28);
    x.moveTo(0, -4);
    x.lineTo(8, -12);
    x.moveTo(0, 6);
    x.lineTo(-8, -2);
    x.stroke();
  });
  // 11 石（有光暗面）
  cell(F_ROCK, () => {
    const P = [[-20, -10], [-6, -24], [16, -19], [25, 2], [14, 21], [-12, 22], [-26, 6]];
    x.fillStyle = 'rgb(150,150,150)';
    x.beginPath();
    P.forEach(([a, b]) => x.lineTo(a, b));
    x.fill();
    x.fillStyle = 'rgb(235,235,235)';
    x.beginPath();
    [[-20, -10], [-6, -24], [16, -19], [4, -4], [-14, -2]].forEach(([a, b]) => x.lineTo(a, b));
    x.fill();
    x.fillStyle = 'rgb(95,95,95)';
    x.beginPath();
    [[4, -4], [25, 2], [14, 21], [-2, 10]].forEach(([a, b]) => x.lineTo(a, b));
    x.fill();
  });
  // 12 眼（白眼 + 黑瞳孔，用普通混色先見到黑）
  cell(F_EYE, () => {
    x.fillStyle = radial(30, [[0.5, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0)']]);
    x.fillRect(-32, -32, 64, 64);
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(-26, 0);
    x.quadraticCurveTo(0, -24, 26, 0);
    x.quadraticCurveTo(0, 24, -26, 0);
    x.fill();
    x.fillStyle = '#111';
    x.beginPath();
    x.ellipse(0, 0, 5, 11, 0, 0, Math.PI * 2);
    x.fill();
  });
  // 13 泡泡：圈 + 反光
  cell(F_BUBBLE, () => {
    x.fillStyle = radial(26, [[0, 'rgba(255,255,255,0.08)'], [0.78, 'rgba(255,255,255,0.25)'], [0.92, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
    x.beginPath();
    x.arc(0, 0, 26, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.95)';
    x.beginPath();
    x.ellipse(-9, -10, 6, 3.5, -0.7, 0, Math.PI * 2);
    x.fill();
  });
  // 14 閃電
  cell(F_BOLT, () => {
    const Z = [[-4, -30], [10, -8], [-2, -6], [12, 16], [2, 14], [8, 30]];
    x.lineJoin = 'round';
    x.lineCap = 'round';
    x.strokeStyle = 'rgba(255,255,255,0.35)';
    x.lineWidth = 11;
    x.beginPath();
    Z.forEach(([a, b]) => x.lineTo(a, b));
    x.stroke();
    x.strokeStyle = '#fff';
    x.lineWidth = 4;
    x.beginPath();
    Z.forEach(([a, b]) => x.lineTo(a, b));
    x.stroke();
  });
  // 15 光球：好實嘅中心 + 光暈
  cell(F_ORB, () => {
    x.fillStyle = radial(30, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
    x.beginPath();
    x.arc(0, 0, 30, 0, Math.PI * 2);
    x.fill();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

const FRAG_COMMON = /* glsl */ `
  uniform sampler2D map;
  vec4 cellTex(float frame, vec2 uv) {
    float col = mod(frame, 4.0);
    float row = floor(frame / 4.0);
    return texture2D(map, vec2((col + uv.x) / 4.0, 1.0 - (row + uv.y) / 4.0));
  }
`;

export function initPetVfx(scene) {
  if (pts) return;
  sceneRef = scene;
  const tex = atlas();
  geo = new THREE.BufferGeometry();
  aPos = new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3).setUsage(THREE.DynamicDrawUsage);
  aCol = new THREE.BufferAttribute(new Float32Array(MAXP * 4), 4).setUsage(THREE.DynamicDrawUsage);
  aSize = new THREE.BufferAttribute(new Float32Array(MAXP), 1).setUsage(THREE.DynamicDrawUsage);
  aMisc = new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aPos);
  geo.setAttribute('aCol', aCol);
  geo.setAttribute('aSize', aSize);
  geo.setAttribute('aMisc', aMisc);
  geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uH: { value: 800 } },
    vertexShader: /* glsl */ `
      uniform float uH;
      attribute vec4 aCol;
      attribute float aSize;
      attribute vec3 aMisc;
      varying vec4 vCol;
      varying vec3 vMisc;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uH * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z);
        vCol = aCol;
        vMisc = aMisc;
      }`,
    fragmentShader: /* glsl */ `
      ${FRAG_COMMON}
      varying vec4 vCol;
      varying vec3 vMisc;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float c = cos(vMisc.z), s = sin(vMisc.z);
        p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
        if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) discard;
        vec4 t = cellTex(vMisc.x, p);
        float a = t.a * vCol.a;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCol.rgb * t.rgb * a, a * (1.0 - vMisc.y)); // 預乘：add = 1 → 加光，0 → 普通
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 20;
  pts.name = 'petVfx';
  pts.userData.noShadow = true;
  scene.add(pts);

  // 地上圈：平放嘅 quad
  ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  rCol = new THREE.InstancedBufferAttribute(new Float32Array(MAXR * 4), 4).setUsage(THREE.DynamicDrawUsage);
  ringGeo.setAttribute('aCol', rCol);
  const rmat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex } },
    vertexShader: /* glsl */ `
      attribute vec4 aCol;
      varying vec4 vCol;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vCol = aCol;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${FRAG_COMMON}
      varying vec4 vCol;
      varying vec2 vUv;
      void main() {
        vec4 t = cellTex(${F_RING}.0, vec2(vUv.x, 1.0 - vUv.y));
        float a = t.a * vCol.a;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCol.rgb * a, 0.0); // 圈全部加光
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    side: THREE.DoubleSide,
  });
  rings = new THREE.InstancedMesh(ringGeo, rmat, MAXR);
  rings.count = 0;
  rings.frustumCulled = false;
  rings.renderOrder = 19;
  rings.name = 'petVfxRings';
  scene.add(rings);
  initBands(tex);
  for (let i = 0; i < MAXR; i++) R.push({ age: 0, life: 1, r0: 1, r1: 2, x: 0, y: 0, z: 0, follow: null, oy: 0, cr: 1, cg: 1, cb: 1, a: 1, pulse: 0 });
  applyRate();
}

// ---- ✨ Eternal：北極光幕／旋渦光環（開口圓筒，一個 InstancedMesh）----
const MAXB = 16;
const B = []; // { g, kind 0 = 平時光環／1 = 吼嘅光幕, age, life, seen, r, h, c1, c2, c3, alpha, twist, seed, a }
let nb = 0;
let bands = null, bC1, bC2, bC3;
function initBands() {
  const geo2 = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0);
  bC1 = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 4), 4).setUsage(THREE.DynamicDrawUsage);
  bC2 = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 4), 4).setUsage(THREE.DynamicDrawUsage);
  bC3 = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo2.setAttribute('bC1', bC1);
  geo2.setAttribute('bC2', bC2);
  geo2.setAttribute('bC3', bC3);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 bC1; // 底色 rgb + 光度
      attribute vec4 bC2; // 中間色 rgb + twist（0 = 光幕，>0 = 旋渦）
      attribute vec4 bC3; // 頂色 rgb + seed
      varying vec4 vC1;
      varying vec4 vC2;
      varying vec4 vC3;
      varying float vAng;
      varying float vY;
      void main() {
        vec3 p = position;
        float ang = atan(p.z, p.x);
        float curtain = bC2.w < 0.01 ? 1.0 : 0.0;
        // 光幕：上面散開 + 波浪摺；旋渦：貼身少少擺
        float wob = 1.0 + 0.07 * sin(ang * 6.0 + uTime * 1.4 + bC3.w * 6.0) + 0.04 * sin(ang * 11.0 - uTime * 2.1);
        float flare = 1.0 + p.y * mix(0.12, 0.38, curtain);
        p.xz *= wob * flare;
        p.y += curtain * 0.05 * sin(ang * 4.0 + uTime * 1.1 + bC3.w * 3.0) * p.y;
        vAng = ang;
        vY = position.y;
        vC1 = bC1; vC2 = bC2; vC3 = bC3;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec4 vC1;
      varying vec4 vC2;
      varying vec4 vC3;
      varying float vAng;
      varying float vY;
      void main() {
        float t = uTime + vC3.w * 17.0;
        float y = vY;
        float tw = vC2.w;
        float k, fy;
        if (tw > 0.01) {
          // 旋渦：斜斜嘅光帶一路轉上去
          float s = vAng * 3.0 + y * tw * 5.0 - t * 2.4;
          k = pow(0.5 + 0.5 * sin(s), 3.0) * 0.85 + 0.15 * (0.5 + 0.5 * sin(vAng * 7.0 - t * 1.3 + y * 4.0));
          fy = smoothstep(0.0, 0.2, y) * (1.0 - smoothstep(0.5, 1.0, y));
        } else {
          // 北極光幕：大摺 + 一條條直光絲，底最光、上面淡出
          float fold = sin(vAng * 5.0 + t * 0.6 + 1.7 * sin(vAng * 2.0 - t * 0.35));
          float rays = 0.5 + 0.5 * sin(vAng * 31.0 + 3.0 * sin(vAng * 4.0 + t * 0.9) + y * 1.5);
          k = (0.3 + 0.7 * pow(0.5 + 0.5 * fold, 2.0)) * (0.45 + 0.55 * rays);
          fy = smoothstep(0.0, 0.08, y) * pow(1.0 - y, 1.4);
        }
        float m = clamp(y * 1.6 + 0.12 * sin(vAng * 2.0 + t), 0.0, 2.0);
        vec3 col = m < 1.0 ? mix(vC1.rgb, vC2.rgb, m) : mix(vC2.rgb, vC3.rgb, m - 1.0);
        float a = vC1.w * k * fy;
        if (a < 0.003) discard;
        gl_FragColor = vec4(col * a, a * 0.7); // 加光 + 遮少少背景（白雪日頭都睇到顏色，唔會淨係變白）
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    side: THREE.DoubleSide,
  });
  bands = new THREE.InstancedMesh(geo2, mat, MAXB);
  bands.count = 0;
  bands.frustumCulled = false;
  bands.renderOrder = 18;
  bands.name = 'petVfxBands';
  bands.userData.noShadow = true;
  sceneRef.add(bands);
  for (let i = 0; i < MAXB; i++) B.push({ g: null, kind: 0, age: 0, life: 1, seen: 0, r: 1, h: 1, c1: [1, 1, 1], c2: [1, 1, 1], c3: [1, 1, 1], alpha: 1, twist: 0, seed: 0, a: 0 });
}
function band(g, kind, cfg, life, r, h) {
  let q = null;
  if (kind === 0) for (let i = 0; i < nb; i++) if (B[i].g === g && B[i].kind === 0) { q = B[i]; break; }
  if (q) {
    q.seen = tNow;
    q.r = r;
    q.h = h;
    return;
  }
  if (nb >= MAXB) return;
  q = B[nb++];
  q.g = g;
  q.kind = kind;
  q.age = 0;
  q.life = life;
  q.seen = tNow;
  q.r = r;
  q.h = h;
  const c = cfg.cols;
  q.c1 = c[0];
  q.c2 = c[Math.min(1, c.length - 1)];
  q.c3 = c[Math.min(2, c.length - 1)];
  q.alpha = cfg.alpha;
  q.twist = cfg.twist;
  q.seed = rnd();
  q.a = 0;
}

// ---- ✨ 黐住寵物嘅 anchor（粒子跟佢郁）----
const MAXA = 48;
const AX = new Float32Array(MAXA), AY = new Float32Array(MAXA), AZ = new Float32Array(MAXA), AT = new Float32Array(MAXA);
const AG = new Array(MAXA).fill(null);
const AL = new Uint8Array(MAXA); // 1 = 用緊
function anchorOf(g, A) {
  let i = A.vfxA;
  if (i !== undefined && AL[i] && AG[i] === g) {
    AT[i] = tNow;
    return i;
  }
  for (i = 0; i < MAXA; i++) if (!AL[i]) break;
  if (i >= MAXA) return -1;
  AL[i] = 1;
  AG[i] = g;
  AT[i] = tNow;
  AX[i] = ex;
  AY[i] = ey;
  AZ[i] = ez;
  A.vfxA = i;
  return i;
}

function applyRate() {
  // 最低畫質（手機預設）：冇；低：一半；手機：再細
  rate = !userOn || level <= 0 ? 0 : level === 1 ? 0.5 : level === 2 ? 0.8 : 1;
  if (mobile) rate *= 0.45;
  maxDist = level >= 3 ? 46 : level === 2 ? 38 : 26;
  if (rate === 0) clearPetVfx();
}

export function setPetVfxQuality(q, isMobile = false) {
  level = q;
  mobile = !!isMobile;
  applyRate();
}
export const petVfxEnabled = () => userOn;
export function setPetVfxEnabled(on) {
  userOn = !!on;
  try {
    localStorage.setItem('animal-rescue-petfx', userOn ? '1' : '0');
  } catch {
    // 記唔到唔緊要
  }
  applyRate();
}
let forcedGround = null; // 測試用：game.petVfxGround('dust'／'snow'／null)
export const setPetVfxGround = (kind) => (ground = forcedGround || (kind === 'snow' ? 'snow' : 'dust'));
export const debugPetVfxGround = (kind) => (forcedGround = kind || null, kind && (ground = kind));
// petAnim 用：而家有冇特效（冇就連事件都唔使計）
export const petVfxOn = () => rate > 0 && active && pts !== null;

export function clearPetVfx() {
  n = 0;
  nr = 0;
  nb = 0;
  for (const r of R) r.follow = null;
  for (const b of B) b.g = null;
  AL.fill(0);
  AG.fill(null);
  if (geo) geo.setDrawRange(0, 0);
  if (rings) rings.count = 0;
  if (bands) bands.count = 0;
}

// ---- 每隻寵物：可唔可以出特效（喺主場景、睇得到、近）----
const _frus = new THREE.Frustum();
const _pm = new THREE.Matrix4();
const _sph = new THREE.Sphere();
const _cam = new THREE.Vector3();
let frusOk = false;
// 俾 emit 用嘅暫存（唔使每次新物件）
let ex = 0, ey = 0, ez = 0, eh = 1;
function where(g, A) {
  // 每層都要見到，最頂係主場景（試行嘅後備模型、Index／縮圖嘅另一個場景都唔出）
  let o = g;
  for (let i = 0; i < 12 && o; i++) {
    if (!o.visible) return false;
    if (!o.parent) break;
    o = o.parent;
  }
  if (o !== sceneRef) return false;
  const e = g.matrixWorld.elements;
  ex = e[12];
  ey = e[13];
  ez = e[14];
  const sy = Math.hypot(e[4], e[5], e[6]); // 世界大細（y 軸長度）
  eh = Math.max(0.25, ((A ? A.h0 / A.s0 : 1) || 1) * sy);
  const dx = ex - _cam.x, dy = ey - _cam.y, dz = ez - _cam.z;
  const far = maxDist + eh * 0.6;
  if (dx * dx + dy * dy + dz * dz > far * far) return false;
  if (frusOk) {
    _sph.center.set(ex, ey + eh * 0.5, ez);
    _sph.radius = eh + 0.5;
    if (!_frus.intersectsSphere(_sph)) return false;
  }
  return true;
}

const rnd = Math.random;
function spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, frame, grav, add, rot = 0, spin = 0) {
  if (n >= MAXP) return;
  const o = n * ST;
  S[o] = x; S[o + 1] = y; S[o + 2] = z;
  S[o + 3] = vx; S[o + 4] = vy; S[o + 5] = vz;
  S[o + 6] = 0; S[o + 7] = life;
  S[o + 8] = s0; S[o + 9] = s1;
  S[o + 10] = r; S[o + 11] = g; S[o + 12] = b;
  S[o + 13] = frame; S[o + 14] = grav; S[o + 15] = add;
  S[o + 16] = 0;
  ROT[n * 2] = rot;
  ROT[n * 2 + 1] = spin;
  n++;
}
// 黐住 anchor ai 嘅粒子：半徑 r、角度 ang、離腳底高 y；w = 角速度、vr = 半徑速度
function spawnA(ai, r, ang, y, vy, w, vr, life, s0, s1, c, frame, grav, add, rot = 0, spin = 0) {
  if (n >= MAXP) return;
  spawn(0, y, 0, 0, vy, 0, life, s0, s1, c[0], c[1], c[2], frame, grav, add, rot, spin);
  const o = (n - 1) * ST;
  S[o + 16] = ai + 1;
  S[o + 17] = r;
  S[o + 18] = ang;
  S[o + 19] = w;
  S[o + 20] = vr;
}
function ring(x, y, z, r0, r1, life, cr, cg, cb, a, follow = null, pulse = 0) {
  if (nr >= MAXR) return;
  const q = R[nr++];
  q.x = x; q.y = y; q.z = z;
  q.r0 = r0; q.r1 = r1; q.life = life; q.age = 0;
  q.cr = cr; q.cg = cg; q.cb = cb; q.a = a;
  q.follow = follow;
  q.oy = follow ? y - follow.matrixWorld.elements[13] : 0;
  q.pulse = pulse;
}
// 幾多粒（跟畫質）：小數部分用機會率
const count = (k) => {
  const v = k * rate;
  const f = Math.floor(v);
  return f + (rnd() < v - f ? 1 : 0);
};

// 地面嘅顏色（塵／雪）
function dust(x, y, z, h, k, burst) {
  const snow = ground === 'snow';
  const c = count(k);
  const sz = Math.min(2.5, 0.3 + h * 0.2);
  for (let i = 0; i < c; i++) {
    const a = burst ? (i / Math.max(1, c)) * Math.PI * 2 + rnd() * 0.5 : rnd() * Math.PI * 2;
    const sp = (burst ? 1.1 : 0.45) * (0.6 + rnd() * 0.6) * Math.min(2.2, 0.6 + h * 0.3);
    const ox = Math.cos(a) * h * (burst ? 0.18 : 0.12);
    const oz = Math.sin(a) * h * (burst ? 0.18 : 0.12);
    const shade = 0.85 + rnd() * 0.15;
    if (snow) spawn(x + ox, y + 0.05, z + oz, Math.cos(a) * sp, 0.5 + rnd() * 0.7, Math.sin(a) * sp, 0.55 + rnd() * 0.35, sz * 0.8, sz * (burst ? 1.5 : 1.9), 0.97 * shade, 0.99 * shade, 1.0, rnd() < 0.5 ? F_SNOW : F_PUFF, -1.8, 0.45);
    else spawn(x + ox, y + 0.05, z + oz, Math.cos(a) * sp, 0.35 + rnd() * 0.45, Math.sin(a) * sp, 0.5 + rnd() * 0.35, sz * 0.8, sz * (burst ? 1.8 : 2.2), 0.72 * shade, 0.62 * shade, 0.48 * shade, F_PUFF, -0.4, 0);
  }
}

// 簽名動作／開心嘅顏色：暖金、粉紫、天藍輪住
const SIG_COLS = [
  [1, 0.85, 0.35],
  [1, 0.55, 0.95],
  [0.55, 0.85, 1],
];

// ---- ✨ Eternal 專屬（設定喺 src/data/eternalVfx.js）----
const rgbOf = (hex) => {
  const v = parseInt(String(hex).replace('#', ''), 16);
  const c = Number.isFinite(v) ? v : 0xffffff;
  return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
};
const layerOf = (L) => ({
  style: L.style || 'swirl',
  frames: (L.shapes || ['spark']).map((k) => FRAME_OF[k] ?? F_SPARK),
  cols: (L.colors || ['#ffffff']).map(rgbOf),
  amount: L.amount ?? 2,
  size: L.size ?? 1,
  add: L.glow === false ? 0 : 0.7, // 0.7 = 發光但遮少少背景（白雪地都見到顏色）
  slow: !!L.slow,
});
const bandOf = (b, twist) => (b ? { cols: (b.colors || ['#ffffff']).map(rgbOf), alpha: b.alpha ?? 0.5, twist: b.twist ?? twist } : null);
const compiled = new Map();
function compileEternal(cfg) {
  if (!cfg) return null;
  let c = compiled.get(cfg);
  if (c) return c;
  const r = cfg.roar || {};
  c = {
    aura: (cfg.aura || []).map(layerOf),
    band: bandOf(cfg.band, 1),
    burst: r.burst ? layerOf(r.burst) : null,
    ring: r.ring ? rgbOf(r.ring) : null,
    aurora: bandOf(r.aurora, 0),
    during: (r.during || []).map(layerOf),
  };
  compiled.set(cfg, c);
  return c;
}
// 呢隻寵物有冇 Eternal 特效（記低喺 petAnim 個 A，名／稀有度變咗先再搵）
export function eternalFxOf(g, A) {
  const ud = g.userData;
  if (A.etxN !== ud.animalName || A.etxR !== ud.petRarity) {
    A.etxN = ud.animalName;
    A.etxR = ud.petRarity;
    A.etx = compileEternal(eternalVfxFor(ud.animalName, ud.petRarity));
  }
  return A.etx;
}
const pick = (arr) => arr[(rnd() * arr.length) | 0];
// 身闊（÷ 身高）：第一次量一次個 box，之後跟 eh 縮放
const _box = new THREE.Box3();
function bodyR(g, A, h) {
  if (A.vfxRR === undefined) {
    _box.setFromObject(g);
    const sx = _box.max.x - _box.min.x, sz = _box.max.z - _box.min.z;
    A.vfxRR = _box.isEmpty() ? 0.5 : Math.min(1.4, Math.max(0.3, (Math.max(sx, sz) * 0.5) / h));
  }
  return Math.max(0.35, A.vfxRR * h);
}
// 一層粒子（黐住 anchor ai）；mul = 幾多倍
function emitLayer(L, ai, R, h, mul) {
  const k = count(L.amount * mul);
  const base = Math.min(3.4, 0.22 + h * 0.07) * L.size;
  for (let i = 0; i < k; i++) {
    const c = pick(L.cols), f = pick(L.frames);
    const ang = rnd() * Math.PI * 2;
    const spin = f === F_SPARK || f === F_STAR || f === F_FLAKE ? (rnd() - 0.5) * 3 : (rnd() - 0.5) * 1.5;
    const rot = rnd() * 6.3;
    const dirW = L.slow ? 0.45 : 1;
    switch (L.style) {
      case 'swirl': // 龍捲風咁轉住上
        spawnA(ai, R * (0.95 + rnd() * 0.2), ang, h * rnd() * 0.55, h * (0.28 + rnd() * 0.12), 2.1 * dirW, -R * 0.06, 1.8 + rnd() * 0.5, base * 0.55, base * 0.75, c, f, 0, L.add, rot, spin);
        break;
      case 'orbit': // 同一個高度轉圈
        spawnA(ai, R * (1.05 + rnd() * 0.25), ang, h * (0.3 + rnd() * 0.75), (rnd() - 0.5) * h * 0.08, (1 + rnd() * 0.3) * dirW, 0, 2.6 + rnd() * 0.8, base * 0.9, base * 0.8, c, f, 0, L.add, rot, spin);
        break;
      case 'rise': // 由身邊升上去
        spawnA(ai, R * (0.3 + rnd() * 0.75), ang, h * (0.1 + rnd() * 0.5), h * (0.22 + rnd() * 0.15) + 0.3, (rnd() - 0.5) * 0.6, R * 0.12, 1.7 + rnd() * 0.7, base * 0.8, base * (L.add ? 0.5 : 1.4), c, f, 0, L.add, rot, spin);
        break;
      case 'fall': // 由頭頂跌落嚟
        spawnA(ai, R * (0.2 + rnd() * 1.05), ang, h * (1.15 + rnd() * 0.35), -h * (0.3 + rnd() * 0.12) - 0.3, (rnd() - 0.5) * 0.8, 0, 2.2 + rnd() * 0.5, base * 0.8, base * 0.8, c, f, 0, L.add, rot, spin);
        break;
      case 'crackle': // 一閃即逝嘅電
        spawnA(ai, R * (0.25 + rnd() * 0.8), ang, h * (0.15 + rnd() * 0.8), 0, 0, 0, 0.16 + rnd() * 0.2, base * 1.3, base * 1.1, c, f, 0, L.add, rot, 0);
        break;
      case 'drift': // 雲／光慢慢飄
        spawnA(ai, R * (1.0 + rnd() * 0.35), ang, h * (0.2 + rnd() * 0.7), h * 0.03, 0.4 * dirW, R * 0.05, 2.8 + rnd() * 0.8, base * 0.8, base * 1.4, c, f, 0, L.add, rot, spin * 0.3);
        break;
    }
  }
}
// 吼：爆開 + 衝擊波 + 北極光幕（dur 秒）
function eternalRoar(E, g, A, x, y, z, h, dur) {
  const R = bodyR(g, A, h);
  const L = E.burst;
  if (L) {
    const k = count(L.amount);
    const sp0 = Math.min(3, 0.6 + h * 0.35);
    for (let i = 0; i < k; i++) {
      const c = pick(L.cols), f = pick(L.frames);
      const a = rnd() * Math.PI * 2;
      const u = rnd() * 1.6 - 0.6;
      const q = Math.sqrt(1 - Math.min(1, u * u));
      const sp = (1.6 + rnd() * 1.8) * sp0;
      spawn(x, y + h * 0.55, z, Math.cos(a) * q * sp, u * sp * 0.8 + 0.6, Math.sin(a) * q * sp, 0.9 + rnd() * 0.7, (0.6 + h * 0.13) * L.size, 0.12, c[0], c[1], c[2], f, -1, L.add, rnd() * 6, (rnd() - 0.5) * 6);
    }
  }
  const rc = E.ring || [0.6, 0.9, 1];
  ring(x, y + 0.05, z, R * 0.5, R * 2.6, 0.8, rc[0], rc[1], rc[2], 0.95);
  ring(x, y + 0.06, z, R * 0.3, R * 1.8, 0.55, 1, 1, 1, 0.5);
  ring(x, y + 0.04, z, R * 0.95, R * 1.1, dur, rc[0], rc[1], rc[2], 0.5, g, 1);
  if (E.aurora) band(g, 1, E.aurora, dur, R * 1.3, h * 1.75);
}

export function petFx(g, ev, A) {
  if (!pts || rate === 0 || !active) return;
  if (!where(g, A)) return;
  const x = ex, y = ey, z = ez, h = eh;
  const E = A && (ev === AURA || ev === SIG_START || ev === SIG || ev === HAPPY) ? eternalFxOf(g, A) : null;
  if (E) {
    if (ev === AURA) {
      const ai = anchorOf(g, A);
      if (ai < 0) return;
      AX[ai] = x;
      AY[ai] = y;
      AZ[ai] = z;
      const R = bodyR(g, A, h);
      for (const L of E.aura) emitLayer(L, ai, R, h, 0.7);
      if (E.band && level >= 2 && !mobile && !A.vfxHeld) band(g, 0, E.band, 1e9, R * 1.12, h * 1.2);
      return;
    }
    if (ev === SIG_START) return eternalRoar(E, g, A, x, y, z, h, A.durSpecial || 3.2);
    if (ev === SIG) {
      // 吼緊：平時嗰層多啲 + 吼專用嗰層（每格叫一次 → 用機會率）
      const ai = anchorOf(g, A);
      if (ai < 0) return;
      const R = bodyR(g, A, h);
      for (const L of E.during) emitLayer(L, ai, R, h, 0.09);
      for (const L of E.aura) emitLayer(L, ai, R, h, 0.05);
      return;
    }
    if (ev === HAPPY && !A.sig && !A.vfxHappyRoar) {
      A.vfxHappyRoar = true; // 冇簽名動作：開心就吼一次（一次開心只吼一次）
      eternalRoar(E, g, A, x, y, z, h, 1.6);
    }
  }
  switch (ev) {
    case STEP:
      dust(x, y, z, h, 3, false);
      break;
    case JUMP:
      dust(x, y, z, h, 4, true);
      break;
    case LAND:
      dust(x, y, z, h, 6, true);
      break;
    case BIGLAND:
      dust(x, y, z, h, 9, true);
      ring(x, y + 0.04, z, h * 0.2, h * 0.9, 0.45, 0.9, 0.85, 0.75, 0.35);
      break;
    case SIG_START: {
      const c = SIG_COLS[Math.floor(rnd() * 3)];
      const k = count(18);
      for (let i = 0; i < k; i++) {
        const a = rnd() * Math.PI * 2;
        const u = rnd() * 2 - 1;
        const sp = (1.4 + rnd() * 1.6) * Math.min(2.5, 0.6 + h * 0.35);
        const q = Math.sqrt(1 - u * u);
        spawn(x, y + h * 0.55, z, Math.cos(a) * q * sp, u * sp * 0.8 + 0.6, Math.sin(a) * q * sp, 0.7 + rnd() * 0.5, 0.6 + h * 0.12, 0.08, c[0], c[1], c[2], rnd() < 0.7 ? F_SPARK : F_STAR, -1.2, 1, rnd() * 6, (rnd() - 0.5) * 6);
      }
      ring(x, y + 0.05, z, h * 0.4, h * 1.4, 0.6, c[0], c[1], c[2], 0.9);
      ring(x, y + 0.04, z, h * 0.75, h * 0.85, 3.2, c[0], c[1], c[2], 0.55, g, 1); // 跟住隻寵物、一閃一閃嘅光圈（簽名動作期間）
      break;
    }
    case SIG: {
      const c = SIG_COLS[Math.floor(rnd() * 3)];
      if (rnd() < rate) {
        const a = rnd() * Math.PI * 2;
        const r = h * (0.35 + rnd() * 0.4);
        spawn(x + Math.cos(a) * r, y + h * (0.2 + rnd() * 0.8), z + Math.sin(a) * r, 0, 0.5 + rnd() * 0.6, 0, 0.6 + rnd() * 0.4, 0.45 + h * 0.08, 0.04, c[0], c[1], c[2], F_SPARK, 0, 1, rnd() * 6, (rnd() - 0.5) * 4);
      }
      break;
    }
    case HAPPY: {
      const k = count(7);
      for (let i = 0; i < k; i++) {
        const heart = i % 2 === 0;
        const a = rnd() * Math.PI * 2;
        const sp = 0.4 + rnd() * 0.6;
        const s = 0.45 + Math.min(0.6, h * 0.12);
        if (heart) spawn(x + Math.cos(a) * h * 0.2, y + h * 0.9, z + Math.sin(a) * h * 0.2, Math.cos(a) * sp, 1.2 + rnd() * 0.8, Math.sin(a) * sp, 1.1 + rnd() * 0.5, s * 0.5, s * 1.1, 1, 0.35 + rnd() * 0.25, 0.55 + rnd() * 0.2, F_HEART, -0.3, 0.55, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 1.2);
        else spawn(x + Math.cos(a) * h * 0.25, y + h * 0.8, z + Math.sin(a) * h * 0.25, Math.cos(a) * sp * 1.4, 1.6 + rnd() * 0.8, Math.sin(a) * sp * 1.4, 0.8 + rnd() * 0.4, s * 0.8, s * 0.3, 1, 0.9, 0.4, F_STAR, -2.2, 1, rnd() * 6, (rnd() - 0.5) * 5);
      }
      break;
    }
    case SWIM: {
      ring(x, y + 0.03, z, h * 0.25, h * 0.8, 0.9, 0.6, 0.85, 1, 0.45);
      const k = count(3);
      for (let i = 0; i < k; i++) {
        const a = rnd() * Math.PI * 2;
        spawn(x + Math.cos(a) * h * 0.2, y + 0.05, z + Math.sin(a) * h * 0.2, Math.cos(a) * 0.5, 1.4 + rnd(), Math.sin(a) * 0.5, 0.6, 0.12 + h * 0.03, 0.06, 0.65, 0.88, 1, F_DROP, -5, 0.6);
      }
      break;
    }
    case FLY: {
      if (rnd() < rate) {
        const side = rnd() < 0.5 ? -1 : 1;
        const e = g.matrixWorld.elements; // 身側（x 軸）同後面（+z）
        const sx = Math.hypot(e[0], e[1], e[2]) || 1;
        const bx = e[8] / sx, bz = e[10] / sx;
        spawn(x + (e[0] / sx) * side * h * 0.5 + bx * h * 0.3, y + h * (0.3 + rnd() * 0.4), z + (e[2] / sx) * side * h * 0.5 + bz * h * 0.3, bx * 1.5, 0.1, bz * 1.5, 0.55, 0.3 + h * 0.12, 0.5 + h * 0.2, 0.85, 0.95, 1, F_WISP, 0, 0.7, Math.atan2(bz, bx));
      }
      break;
    }
    case SHIMMER: {
      if (rnd() < rate) {
        const a = rnd() * Math.PI * 2;
        const r = h * (0.3 + rnd() * 0.3);
        const gold = rnd() < 0.6;
        spawn(x + Math.cos(a) * r, y + h * (0.25 + rnd() * 0.75), z + Math.sin(a) * r, 0, 0.25, 0, 0.9, 0.06, 0.35 + h * 0.06, gold ? 1 : 0.85, gold ? 0.88 : 0.9, gold ? 0.5 : 1, F_SPARK, 0, 1, rnd() * 6, 1.5);
      }
      break;
    }
  }
}

// ---- 每格：郁粒子 + 上傳 ----
export function updatePetVfx(dt, camera, isActive = true, viewH = 0) {
  if (!pts) return;
  active = !!isActive;
  if (!active || rate === 0) {
    if (n || nr) clearPetVfx();
    pts.visible = rings.visible = bands.visible = false;
    return;
  }
  pts.visible = rings.visible = bands.visible = true;
  tNow += dt;
  if (camera) {
    camera.getWorldPosition(_cam);
    camera.updateMatrixWorld();
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frus.setFromProjectionMatrix(_pm);
    frusOk = true;
  }
  if (viewH) pts.material.uniforms.uH.value = viewH;
  // ✨ anchors：跟住隻寵物；佢唔見咗／好耐冇出粒子就收（黐住佢嘅粒子一齊死）
  for (let a = 0; a < MAXA; a++) {
    if (!AL[a]) continue;
    const g = AG[a];
    let ok = tNow - AT[a] < 4;
    let o = g;
    for (let s = 0; ok && s < 12 && o; s++) {
      if (!o.visible) ok = false;
      else if (!o.parent) break;
      else o = o.parent;
    }
    if (!ok || o !== sceneRef) {
      AL[a] = 0;
      AG[a] = null;
      continue;
    }
    const e = g.matrixWorld.elements;
    AX[a] = e[12];
    AY[a] = e[13];
    AZ[a] = e[14];
  }
  const P = aPos.array, Cc = aCol.array, Z = aSize.array, M = aMisc.array;
  let i = 0;
  while (i < n) {
    const o = i * ST;
    const age = S[o + 6] + dt;
    const life = S[o + 7];
    if (age >= life) {
      // 死咗：最尾嗰粒補位
      n--;
      if (i !== n) {
        S.copyWithin(o, n * ST, n * ST + ST);
        ROT[i * 2] = ROT[n * 2];
        ROT[i * 2 + 1] = ROT[n * 2 + 1];
      }
      continue;
    }
    const an = S[o + 16];
    if (an > 0 && !AL[an - 1]) {
      S[o + 6] = life; // 隻寵物唔見咗：下一格收
      Cc[i * 4 + 3] = 0;
      i++;
      continue;
    }
    S[o + 6] = age;
    ROT[i * 2] += ROT[i * 2 + 1] * dt;
    const k = age / life;
    const fade = (k < 0.12 ? k / 0.12 : 1) * (k > 0.55 ? (1 - k) / 0.45 : 1);
    if (an > 0) {
      // 黐住寵物：轉圈（極坐標），y 係離佢腳底幾高
      const ai = an - 1;
      S[o + 18] += S[o + 19] * dt;
      S[o + 17] = Math.max(0, S[o + 17] + S[o + 20] * dt);
      S[o + 4] += S[o + 14] * dt;
      S[o + 1] += S[o + 4] * dt;
      const r = S[o + 17], ang = S[o + 18];
      P[i * 3] = AX[ai] + Math.cos(ang) * r;
      P[i * 3 + 1] = AY[ai] + S[o + 1];
      P[i * 3 + 2] = AZ[ai] + Math.sin(ang) * r;
    } else {
      const drag = Math.max(0, 1 - dt * 2.2);
      S[o + 3] *= drag;
      S[o + 5] *= drag;
      S[o + 4] = S[o + 4] * Math.max(0, 1 - dt * 0.8) + S[o + 14] * dt;
      S[o] += S[o + 3] * dt;
      S[o + 1] += S[o + 4] * dt;
      S[o + 2] += S[o + 5] * dt;
      P[i * 3] = S[o];
      P[i * 3 + 1] = S[o + 1];
      P[i * 3 + 2] = S[o + 2];
    }
    Cc[i * 4] = S[o + 10];
    Cc[i * 4 + 1] = S[o + 11];
    Cc[i * 4 + 2] = S[o + 12];
    Cc[i * 4 + 3] = fade * (S[o + 15] > 0.5 ? 1 : 0.75);
    Z[i] = S[o + 8] + (S[o + 9] - S[o + 8]) * Math.sqrt(k);
    M[i * 3] = S[o + 13];
    M[i * 3 + 1] = S[o + 15];
    M[i * 3 + 2] = ROT[i * 2];
    i++;
  }
  geo.setDrawRange(0, n);
  for (const a of [aPos, aCol, aSize, aMisc]) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, Math.max(1, n) * a.itemSize);
    a.needsUpdate = true;
  }
  // 圈
  const im = rings.instanceMatrix.array;
  const rc = rCol.array;
  let j = 0;
  while (j < nr) {
    const q = R[j];
    q.age += dt;
    let gone = q.age >= q.life;
    if (!gone && q.follow) {
      // 跟住隻寵物；佢唔見咗（收埋、離開場景）就收
      let o = q.follow, ok = true;
      for (let s = 0; s < 12 && o; s++) {
        if (!o.visible) { ok = false; break; }
        if (!o.parent) break;
        o = o.parent;
      }
      if (!ok || o !== sceneRef) gone = true;
      else {
        const e = q.follow.matrixWorld.elements;
        q.x = e[12];
        q.z = e[14];
        q.y = e[13] + q.oy;
      }
    }
    if (gone) {
      nr--;
      if (j !== nr) {
        R[j] = R[nr];
        R[nr] = q;
      }
      q.follow = null;
      continue;
    }
    const k = q.age / q.life;
    let r, a;
    if (q.pulse) {
      const e = Math.min(1, k / 0.12) * Math.min(1, (1 - k) / 0.15);
      r = q.r0 + (q.r1 - q.r0) * (0.5 + 0.5 * Math.sin(q.age * 5));
      a = q.a * e * (0.7 + 0.3 * Math.sin(q.age * 9));
    } else {
      const ek = 1 - (1 - k) * (1 - k); // 先快後慢
      r = q.r0 + (q.r1 - q.r0) * ek;
      a = q.a * (1 - k);
    }
    const o = j * 16;
    const d = r * 2;
    im[o] = d; im[o + 1] = 0; im[o + 2] = 0; im[o + 3] = 0;
    im[o + 4] = 0; im[o + 5] = 1; im[o + 6] = 0; im[o + 7] = 0;
    im[o + 8] = 0; im[o + 9] = 0; im[o + 10] = d; im[o + 11] = 0;
    im[o + 12] = q.x; im[o + 13] = q.y; im[o + 14] = q.z; im[o + 15] = 1;
    rc[j * 4] = q.cr;
    rc[j * 4 + 1] = q.cg;
    rc[j * 4 + 2] = q.cb;
    rc[j * 4 + 3] = a;
    j++;
  }
  updateBands(dt);
  rings.count = nr;
  if (nr) {
    rings.instanceMatrix.clearUpdateRanges();
    rings.instanceMatrix.addUpdateRange(0, nr * 16);
    rings.instanceMatrix.needsUpdate = true;
    rCol.clearUpdateRanges();
    rCol.addUpdateRange(0, nr * 4);
    rCol.needsUpdate = true;
  }
}

// ✨ Eternal 光環／北極光幕：跟住隻寵物、淡入淡出
function updateBands(dt) {
  bands.material.uniforms.uTime.value = tNow;
  const im = bands.instanceMatrix.array;
  const c1 = bC1.array, c2 = bC2.array, c3 = bC3.array;
  let j = 0;
  while (j < nb) {
    const q = B[j];
    q.age += dt;
    let gone = q.age >= q.life;
    let o = q.g;
    if (!gone) {
      for (let s = 0; s < 12 && o; s++) {
        if (!o.visible) { gone = true; break; }
        if (!o.parent) break;
        o = o.parent;
      }
      if (o !== sceneRef) gone = true;
    }
    let a = 0;
    if (!gone) {
      if (q.kind === 0) {
        const want = tNow - q.seen < 0.6 ? 1 : 0;
        q.a += (want - q.a) * Math.min(1, dt * 3);
        if (!want && q.a < 0.01) gone = true;
        a = q.a;
      } else a = Math.min(1, q.age / 0.35) * Math.min(1, (q.life - q.age) / 0.7);
    }
    if (gone) {
      nb--;
      if (j !== nb) {
        B[j] = B[nb];
        B[nb] = q;
      }
      q.g = null;
      continue;
    }
    const e = q.g.matrixWorld.elements;
    const k = j * 16;
    im[k] = q.r; im[k + 1] = 0; im[k + 2] = 0; im[k + 3] = 0;
    im[k + 4] = 0; im[k + 5] = q.h; im[k + 6] = 0; im[k + 7] = 0;
    im[k + 8] = 0; im[k + 9] = 0; im[k + 10] = q.r; im[k + 11] = 0;
    im[k + 12] = e[12]; im[k + 13] = e[13]; im[k + 14] = e[14]; im[k + 15] = 1;
    const m = j * 4;
    c1[m] = q.c1[0]; c1[m + 1] = q.c1[1]; c1[m + 2] = q.c1[2]; c1[m + 3] = q.alpha * a;
    c2[m] = q.c2[0]; c2[m + 1] = q.c2[1]; c2[m + 2] = q.c2[2]; c2[m + 3] = q.twist;
    c3[m] = q.c3[0]; c3[m + 1] = q.c3[1]; c3[m + 2] = q.c3[2]; c3[m + 3] = q.seed;
    j++;
  }
  bands.count = nb;
  if (nb) {
    bands.instanceMatrix.clearUpdateRanges();
    bands.instanceMatrix.addUpdateRange(0, nb * 16);
    bands.instanceMatrix.needsUpdate = true;
    for (const at of [bC1, bC2, bC3]) {
      at.clearUpdateRanges();
      at.addUpdateRange(0, nb * 4);
      at.needsUpdate = true;
    }
  }
}

// 測試用
export const petVfxStats = () => ({ particles: n, rings: nr, bands: nb, anchors: AL.reduce((a, b) => a + b, 0), rate, level, mobile, userOn, active, ground });
