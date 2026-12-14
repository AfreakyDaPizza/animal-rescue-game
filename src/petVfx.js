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
import * as THREE from 'three';

export const STEP = 1, LAND = 2, JUMP = 3, SIG_START = 4, SIG = 5, HAPPY = 6, SWIM = 7, FLY = 8, SHIMMER = 9, BIGLAND = 10;

// 圖集格（4 × 2）
const F_PUFF = 0, F_SPARK = 1, F_HEART = 2, F_STAR = 3, F_RING = 4, F_WISP = 5, F_SNOW = 6, F_DROP = 7;

const ST = 16; // 每粒幾多個數：x y z vx vy vz age life s0 s1 r g b frame grav add | (第 17 個) rot spin 用另一個 array
let MAXP = 700;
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
  cv.height = C * 2;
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
    return texture2D(map, vec2((col + uv.x) / 4.0, 1.0 - (row + uv.y) / 2.0));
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
  for (let i = 0; i < MAXR; i++) R.push({ age: 0, life: 1, r0: 1, r1: 2, x: 0, y: 0, z: 0, follow: null, oy: 0, cr: 1, cg: 1, cb: 1, a: 1, pulse: 0 });
  applyRate();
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
  for (const r of R) r.follow = null;
  if (geo) geo.setDrawRange(0, 0);
  if (rings) rings.count = 0;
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
  ROT[n * 2] = rot;
  ROT[n * 2 + 1] = spin;
  n++;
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

export function petFx(g, ev, A) {
  if (!pts || rate === 0 || !active) return;
  if (!where(g, A)) return;
  const x = ex, y = ey, z = ez, h = eh;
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
    pts.visible = rings.visible = false;
    return;
  }
  pts.visible = rings.visible = true;
  tNow += dt;
  if (camera) {
    camera.getWorldPosition(_cam);
    camera.updateMatrixWorld();
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frus.setFromProjectionMatrix(_pm);
    frusOk = true;
  }
  if (viewH) pts.material.uniforms.uH.value = viewH;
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
    S[o + 6] = age;
    const drag = Math.max(0, 1 - dt * 2.2);
    S[o + 3] *= drag;
    S[o + 5] *= drag;
    S[o + 4] = S[o + 4] * Math.max(0, 1 - dt * 0.8) + S[o + 14] * dt;
    S[o] += S[o + 3] * dt;
    S[o + 1] += S[o + 4] * dt;
    S[o + 2] += S[o + 5] * dt;
    ROT[i * 2] += ROT[i * 2 + 1] * dt;
    const k = age / life;
    const fade = (k < 0.12 ? k / 0.12 : 1) * (k > 0.55 ? (1 - k) / 0.45 : 1);
    P[i * 3] = S[o];
    P[i * 3 + 1] = S[o + 1];
    P[i * 3 + 2] = S[o + 2];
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

// 測試用
export const petVfxStats = () => ({ particles: n, rings: nr, rate, level, mobile, userOn, active, ground });
