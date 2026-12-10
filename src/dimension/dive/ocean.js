// 🌊 冰下海底 v3（Issue #38；2026-12-10 小朋友：「make it 3d the swimming and make it biggr with parkcore to dodge」）
// 3D 大海：由洞口向 -z 一路游、一路落，6 個地帶（每個樣都唔同）。淨係地形 + 美術 + 靜態撞牆；障礙物喺 obstacles.js，玩法喺 dive.js。
//
// 擺喺 Dimension 個 scene 好遠（shape.js OCEAN，x +1000）→ 村／Lab 喺鏡頭 far 之外。本地座標：洞口 (0, 0, 0)，冰底 y −1.2。
//   z +40 → −108   🫧 Icy Shallows（沙、拐杖糖珊瑚、浮冰；冰底 −1.2，海底 −18）
//   z −108 → −240  🍬 Candy Reef（粉紅沙、珊瑚、沉咗嘅聖誕樹 + 薑餅屋、兩道有窿嘅糖果閘）
//   z −240 → −372  🌿 Kelp Forest Maze（海草牆迷宮，頂係海草冠 −16；死路有 🎁，發光燈籠帶路）
//   z −372 → −508  ⚓ Shipwreck Graveyard（3 隻沉船、船艙入面有 🎁、冰刀輪閘）
//   z −508 → −650  ❄️ Frozen Trench（窄深坑、冰柱、冰隧道牆 z −600 → −628）
//   z −650 → −830  🌑 The Abyss（好黑；盡頭石牆紅光裂縫 → 🛷 Santa 沉咗嘅雪橇 + 🗝️）
// 地形 = 兩塊高度圖（海底 floorY + 天花 ceilY），兩邊升起做牆；KEYS 表每段 smoothstep。
//
// ⚡ 效能：每個地帶一個 Group（dive.js 按鏡頭 z 開關 → 一次最多畫 2–3 個地帶）；靜態嘢每個地帶用 kit.js createBuilder
//   合併（每種物料 1 個 draw call）；海草用 InstancedMesh（每地帶 1 個）；泡泡 + 海雪 + 呼吸泡 = 1 個 Points；冇新燈、冇影。
//
// const o = buildOcean(scene, { mobile })
//   o.group、o.zoneGroups（{ id: Group }）、o.solids（撞牆：o.pushOut(v, r) → 有冇撞到、o.hitsSolid(x, y, z, r)）
//   o.presents（[{ x, y, z, open }]）、o.openPresent(i)、o.pickups（[{ x, y, z, got }]）、o.takePickup(i)、o.vents（[{ x, y, z, r, top }]）
//   o.cave（{ x0, x1, y0, y1, z0, z1, crack: {x,y,z}, chest }）、o.inCave(v)、o.key（{ x, y, z, obj }）、o.hideKey(on)
//   o.maze（{ path: [{x,z}], ends: [...] }）、o.puff(x, y, z)、o.waterColor(y, out)、o.reset()、o.update(dt, time, cam, diver, deep, see)
// 模組 export：floorY(x, z)、ceilY(x, z)、halfW(z)、zoneIdAt(z)、ZONE_Z、ZONE_START、BOUNDS、HOLE_R

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBuilder, rng, dotTexture } from '../kit.js';

const PI = Math.PI;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (v, m) => ((v % m) + m) % m;

export const HOLE_R = 2.4;
export const BOUNDS = { zMax: 30, zMin: -826, x: 80 };
// 每個地帶嘅 z 範圍（z0 > z1，向 -z 游）
export const ZONE_Z = {
  shallows: [40, -108],
  reef: [-108, -240],
  kelp: [-240, -372],
  wrecks: [-372, -508],
  trench: [-508, -650],
  abyss: [-650, -840],
};
const ZONE_IDS = Object.keys(ZONE_Z);
export const zoneIdAt = (z) => ZONE_IDS.find((id) => z <= ZONE_Z[id][0] && z > ZONE_Z[id][1]) || (z > 0 ? 'shallows' : 'abyss');
// 🪢 Rud 條繩（每個地帶嘅起點；去過嘅地帶下次可以直接由呢度落水）
export const ZONE_START = {
  shallows: { x: 0, y: -2.5, z: 0 },
  reef: { x: 0, y: -12, z: -114 },
  kelp: { x: 0, y: -28, z: -244 },
  wrecks: { x: 0, y: -36, z: -378 },
  trench: { x: 0, y: -48, z: -514 },
  abyss: { x: 0, y: -90, z: -656 },
};

// ---------- 🏔️ 地形（z → 海底、天花、半闊）----------
const KEYS = [
  [44, -9, -1.2, 10],
  [28, -17, -1.2, 40],
  [-96, -19, -1.2, 40],
  [-120, -23, -4.5, 50],
  [-228, -36, -8, 50],
  [-252, -42, -16, 45],
  [-362, -44, -16, 45],
  [-386, -54, -20, 58],
  [-498, -58, -22, 58],
  [-522, -68, -30, 22],
  [-572, -86, -42, 22],
  [-598, -92, -60, 22],
  [-632, -95, -60, 22],
  [-650, -108, -58, 32],
  [-674, -124, -60, 58],
  [-780, -132, -74, 58],
  [-793, -132, -116, 15],
  [-818, -132, -116, 15],
  [-832, -112, -116, 2],
];
const PR = { f: 0, c: 0, w: 0 };
function prof(z) {
  if (z >= KEYS[0][0]) {
    PR.f = KEYS[0][1];
    PR.c = KEYS[0][2];
    PR.w = KEYS[0][3];
    return PR;
  }
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i];
    const b = KEYS[i + 1];
    if (z > b[0]) {
      const t = sm(a[0], b[0], z);
      PR.f = lerp(a[1], b[1], t);
      PR.c = lerp(a[2], b[2], t);
      PR.w = lerp(a[3], b[3], t);
      return PR;
    }
  }
  const l = KEYS[KEYS.length - 1];
  PR.f = l[1];
  PR.c = l[2];
  PR.w = l[3];
  return PR;
}
const bumpAmp = (z) => (z > -110 ? 0.8 : z > -240 ? 1.3 : z > -372 ? 0.9 : z > -508 ? 1.1 : z > -650 ? 1.8 : z > -790 ? 1.4 : 0.3);
const bumps = (x, z) => Math.sin(x * 0.19 + z * 0.07) * Math.cos(z * 0.15 - x * 0.06) + 0.5 * Math.sin(x * 0.47 + 1.3) * Math.sin(z * 0.41);
function wallE(x, z) {
  const s = x >= 0 ? 1 : -1;
  const w = PR.w + (PR.w > 16 ? 3 * Math.sin(z * 0.07 + s * 1.3) + 1.5 * Math.sin(z * 0.19 + s * 4) : 0.6 * Math.sin(z * 0.3 + s));
  return Math.abs(x) - w;
}
const rise = (e) => (e > 0 ? e * e * 0.32 + e * 1.7 : 0);
export function halfW(z) {
  return prof(z).w;
}
export function floorY(x, z) {
  prof(z);
  return PR.f + bumps(x, z) * bumpAmp(z) + rise(wallE(x, z));
}
export function ceilY(x, z) {
  prof(z);
  if (x * x + z * z < HOLE_R * HOLE_R) return 2; // 洞口
  const ice = PR.c > -50 && !(z < -252 && z > -362); // 冰底有少少凹凸；海草冠 / 石頂多啲
  const b = (Math.sin(x * 0.33 + z * 0.21) * Math.sin(z * 0.27 - x * 0.12)) * (ice ? 0.5 : 1.2);
  return PR.c - Math.abs(b) - rise(wallE(x, z));
}

// 🌊 水色（霧 + 天）：y = 深度（負數）
const WC = [
  [0, new THREE.Color(0.16, 0.56, 0.68)],
  [-20, new THREE.Color(0.07, 0.38, 0.52)],
  [-45, new THREE.Color(0.035, 0.22, 0.3)],
  [-60, new THREE.Color(0.02, 0.12, 0.22)],
  [-90, new THREE.Color(0.01, 0.05, 0.12)],
  [-130, new THREE.Color(0.004, 0.014, 0.04)],
];
function waterColor(y, out) {
  if (y >= WC[0][0]) return out.copy(WC[0][1]);
  for (let i = 0; i < WC.length - 1; i++) {
    if (y >= WC[i + 1][0]) return out.copy(WC[i][1]).lerp(WC[i + 1][1], (WC[i][0] - y) / (WC[i][0] - WC[i + 1][0]));
  }
  return out.copy(WC[WC.length - 1][1]);
}

// ---------- 細工具 ----------
// 幾何 + 頂點色（俾 InstancedMesh / 自己合併用）
function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color();
  if (Array.isArray(color)) for (let i = 0; i < n; i++) arr.set(color, i * 3);
  else {
    c.setHex(color);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const bxg = (w, h, d, x, y, z, color, { rx = 0, ry = 0, rz = 0 } = {}) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateZ(rz);
  g.rotateX(rx);
  g.rotateY(ry);
  g.translate(x, y, z);
  return colored(g, color);
};

// 🌿 搖嚟搖去（海草）：vertex shader 按高度推
const swayTime = { value: 0 };
function addSway(mat, k = 0.012) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSwayT = swayTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSwayT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float hh = max(position.y, 0.0);
          #ifdef USE_INSTANCING
            vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #else
            vec4 ip = vec4(0.0);
          #endif
          float ph = uSwayT * 1.1 + ip.x * 0.31 + ip.z * 0.23;
          transformed.x += sin(ph) * ${k.toFixed(4)} * hh * hh;
          transformed.z += cos(ph * 0.83 + 1.7) * ${(k * 0.7).toFixed(4)} * hh * hh;
        }`);
  };
  mat.customProgramCacheKey = () => `sway3d${k}`;
  return mat;
}

// ---------- 撞牆（box / sph / cyl），用 z 格仔（10 米）快啲搵 ----------
function createSolids() {
  const CELL = 10;
  const map = new Map();
  const all = [];
  const add = (s) => {
    all.push(s);
    let za;
    let zb;
    if (s.t === 'box') { za = s.z0; zb = s.z1; } else { za = s.z - s.r; zb = s.z + s.r; }
    for (let k = Math.floor(za / CELL); k <= Math.floor(zb / CELL); k++) {
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(s);
    }
    return s;
  };
  const near = (z, r) => {
    const out = [];
    for (let k = Math.floor((z - r) / CELL); k <= Math.floor((z + r) / CELL); k++) {
      const l = map.get(k);
      if (l) for (const s of l) if (!out.includes(s)) out.push(s);
    }
    return out;
  };
  // 圓形推出實心嘢；回傳有冇撞到（v 會改）
  const _n = new THREE.Vector3();
  function pushOne(s, v, r) {
    if (s.off) return false;
    if (s.t === 'box') {
      const cx = Math.min(Math.max(v.x, s.x0), s.x1);
      const cy = Math.min(Math.max(v.y, s.y0), s.y1);
      const cz = Math.min(Math.max(v.z, s.z0), s.z1);
      const dx = v.x - cx;
      const dy = v.y - cy;
      const dz = v.z - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r * r) return false;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        _n.set(dx / d, dy / d, dz / d);
        v.x = cx + _n.x * r;
        v.y = cy + _n.y * r;
        v.z = cz + _n.z * r;
      } else {
        // 中心入咗箱：搵最近嘅面推出去
        const o = [[v.x - s.x0, -1, 0, 0], [s.x1 - v.x, 1, 0, 0], [v.y - s.y0, 0, -1, 0], [s.y1 - v.y, 0, 1, 0], [v.z - s.z0, 0, 0, -1], [s.z1 - v.z, 0, 0, 1]];
        o.sort((a, b) => a[0] - b[0]);
        const [dd, sx, sy, sz] = o[0];
        v.x += sx * (dd + r);
        v.y += sy * (dd + r);
        v.z += sz * (dd + r);
        _n.set(sx, sy, sz);
      }
      return true;
    }
    if (s.t === 'sph') {
      const dx = v.x - s.x;
      const dy = v.y - s.y;
      const dz = v.z - s.z;
      const min = s.r + r;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= min * min || d2 < 1e-8) return false;
      const d = Math.sqrt(d2);
      _n.set(dx / d, dy / d, dz / d);
      v.set(s.x + _n.x * min, s.y + _n.y * min, s.z + _n.z * min);
      return true;
    }
    // cyl（企直）
    if (v.y < s.y0 - r || v.y > s.y1 + r) return false;
    const dx = v.x - s.x;
    const dz = v.z - s.z;
    const min = s.r + r;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min || d2 < 1e-8) return false;
    const d = Math.sqrt(d2);
    _n.set(dx / d, 0, dz / d);
    v.x = s.x + _n.x * min;
    v.z = s.z + _n.z * min;
    return true;
  }
  return {
    all, add, near,
    box: (x0, x1, y0, y1, z0, z1, extra = {}) => add({ t: 'box', x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), ...extra }),
    sph: (x, y, z, r) => add({ t: 'sph', x, y, z, r }),
    cyl: (x, z, r, y0, y1) => add({ t: 'cyl', x, y: (y0 + y1) / 2, z, r, y0, y1 }),
    normal: _n,
    pushOut(v, r) {
      let hit = false;
      for (const s of near(v.z, r + 1)) if (pushOne(s, v, r)) hit = true;
      return hit;
    },
    hits(x, y, z, r) {
      const v = new THREE.Vector3(x, y, z);
      for (const s of near(z, r + 1)) if (pushOne(s, v, r)) return true;
      return false;
    },
  };
}

// 🧱 有窿嘅牆（橫跨成個地帶闊度，由海底去到天花）：holes = [[cx, cy, w, h]]；回傳每塊箱（俾美術用）
function wallWithHoles(solids, z, thick, holes, { xMin = -80, xMax = 80, yMin = -200, yMax = 5 } = {}) {
  const boxes = [];
  const z0 = z - thick / 2;
  const z1 = z + thick / 2;
  const hs = [...holes].sort((a, b) => a[0] - b[0]);
  let x = xMin;
  for (const [cx, cy, w, h] of hs) {
    const hx0 = cx - w / 2;
    const hx1 = cx + w / 2;
    if (hx0 > x) boxes.push([x, hx0, yMin, yMax]);
    boxes.push([hx0, hx1, yMin, cy - h / 2]);
    boxes.push([hx0, hx1, cy + h / 2, yMax]);
    x = hx1;
  }
  if (x < xMax) boxes.push([x, xMax, yMin, yMax]);
  for (const [a, b, c, d] of boxes) solids.box(a, b, c, d, z0, z1);
  return { boxes, z0, z1 };
}

export function buildOcean(scene, { mobile = false } = {}) {
  const group = new THREE.Group();
  group.name = 'krampusOcean3D';
  group.visible = false;
  scene.add(group);
  const r = rng(3812);
  const solids = createSolids();
  const _c = new THREE.Color();
  const _c2 = new THREE.Color();
  const zoneGroups = {};
  const B = {};
  for (const id of ZONE_IDS) {
    const g = new THREE.Group();
    g.name = `dive-${id}`;
    group.add(g);
    zoneGroups[id] = g;
    B[id] = createBuilder();
  }
  const bz = (z) => B[zoneIdAt(z)];
  const kelpSpots = Object.fromEntries(ZONE_IDS.map((id) => [id, []]));
  const presents = [];
  const pickups = [];
  const vents = [];
  const addPresent = (x, z, y = null) => presents.push({ x, z, y: y ?? floorY(x, z) + 0.55, open: false, s: 0.95 + r() * 0.4, ry: r() * PI });
  const addVent = (x, z) => {
    const y = floorY(x, z);
    vents.push({ x, y, z, r: 2.6, top: ceilY(x, z) - 0.5 });
    const b = bz(z);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * PI * 2;
      b.geo('paint', new THREE.DodecahedronGeometry(0.8 + r() * 0.5, 0), x + Math.cos(a) * 1.7, y + 0.2, z + Math.sin(a) * 1.7, rockCol(y), { sy: 0.7, ry: r() * PI });
    }
    b.geo('glow', new THREE.CylinderGeometry(1.0, 1.2, 0.25, 12), x, y + 0.6, z, [0.4, 2.2, 2.6]);
  };
  // 🍭 一條弧形拐杖糖（a → b，中間拱起）
  const caneArc = (ax, ay, az, bx, by, bz2, n = 6, lift = 2) => {
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      pickups.push({ x: lerp(ax, bx, t), y: lerp(ay, by, t) + Math.sin(t * PI) * lift, z: lerp(az, bz2, t) });
    }
  };

  // ================= 🌌 水入面嘅「天」（跟鏡頭，.xyww）=================
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color() }, uTop: { value: 1 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uCol; uniform float uTop; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = uCol * mix(0.75, 1.0, smoothstep(-0.7, 0.1, d.y));
        col += uCol * 0.5 * smoothstep(0.2, 1.0, d.y) * uTop;
        vec2 p = d.xz / max(0.2, d.y) * 3.0;
        float c = sin(p.x * 2.1 + uTime * 0.9) * sin(p.y * 1.8 - uTime * 0.7) + sin((p.x + p.y) * 1.3 + uTime * 1.2);
        col += vec3(0.4, 0.8, 0.95) * pow(max(0.0, c * 0.5), 3.0) * smoothstep(0.45, 0.95, d.y) * uTop * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  group.add(sky);

  // ================= 🏔️ 地形（每個地帶：海底 + 天花，頂點色 flatShading）=================
  const floorMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
  const causticT = { value: 0 };
  floorMat.onBeforeCompile = (shader) => {
    shader.uniforms.uCT = causticT;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCW; uniform float uCT;')
      .replace('#include <fog_fragment>', `{
          // ✨ 海底光紋（淺水先有）
          vec2 q = vCW.xz * 0.32;
          float c1 = sin(q.x * 1.7 + uCT * 1.1 + sin(q.y * 1.3 + uCT * 0.7)) * sin(q.y * 1.5 - uCT * 0.9 + sin(q.x * 1.1 - uCT * 0.5));
          float k = pow(max(0.0, c1), 4.0) * 1.6;
          float shallow = smoothstep(-48.0, -14.0, vCW.y);
          gl_FragColor.rgb += vec3(0.35, 0.85, 1.0) * k * shallow * 0.35;
        }
        #include <fog_fragment>`);
  };
  floorMat.customProgramCacheKey = () => 'kdCaustic3d';
  // 天花：自己發少少光（冰透光 / 海草冠），顏色跟頂點色
  const ceilMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.35, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.32 });
  ceilMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');
  };
  ceilMat.customProgramCacheKey = () => 'kdCeil3d';

  const STEP = mobile ? 3.0 : 2.0;
  function terrain(id) {
    const [zA, zB] = ZONE_Z[id];
    let wMax = 0;
    for (let z = zA; z >= zB; z -= 4) wMax = Math.max(wMax, prof(z).w);
    const XW = Math.ceil((wMax + 18) / STEP) * STEP;
    const zs = [];
    for (let z = Math.ceil(zA / STEP) * STEP; z > zB - STEP; z -= STEP) zs.push(Math.max(z, zB));
    if (zs[0] < zA) zs.unshift(zA);
    const xs = [];
    for (let x = -XW; x <= XW + 1e-6; x += STEP) xs.push(x);
    const fp = [];
    const cp = [];
    const fc = [];
    const cc = [];
    const tri = (arr, col, a, b, c, isCeil) => {
      arr.push(...a, ...b, ...c);
      const x = (a[0] + b[0] + c[0]) / 3;
      const y = (a[1] + b[1] + c[1]) / 3;
      const z = (a[2] + b[2] + c[2]) / 3;
      // 斜度（法線 y）
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      ny /= nl;
      if (isCeil) ceilColor(x, y, z, -ny, r, _c);
      else floorColor(x, y, z, ny, r, _c);
      for (let k = 0; k < 3; k++) col.push(_c.r, _c.g, _c.b);
    };
    for (let j = 0; j < zs.length - 1; j++) {
      const za = zs[j];
      const zb = zs[j + 1];
      for (let i = 0; i < xs.length - 1; i++) {
        const xa = xs[i];
        const xb = xs[i + 1];
        const F = [[xa, floorY(xa, za), za], [xb, floorY(xb, za), za], [xb, floorY(xb, zb), zb], [xa, floorY(xa, zb), zb]];
        const C = [[xa, ceilY(xa, za), za], [xb, ceilY(xb, za), za], [xb, ceilY(xb, zb), zb], [xa, ceilY(xa, zb), zb]];
        // 兩塊夾埋（牆入面）：唔使畫
        const gap = Math.max(C[0][1] - F[0][1], C[1][1] - F[1][1], C[2][1] - F[2][1], C[3][1] - F[3][1]);
        if (gap < -3) continue;
        // 海底（法線向 +y；z 向 -z 遞減）
        tri(fp, fc, F[0], F[1], F[2], false);
        tri(fp, fc, F[0], F[2], F[3], false);
        // 天花（向下）；洞口唔畫
        const mx = (xa + xb) / 2;
        const mz = (za + zb) / 2;
        if (mx * mx + mz * mz < (HOLE_R + 0.2) ** 2) continue;
        tri(cp, cc, C[0], C[2], C[1], true);
        tri(cp, cc, C[0], C[3], C[2], true);
      }
    }
    const mk = (pos, col, mat) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.matrixAutoUpdate = false;
      zoneGroups[id].add(m);
      return m;
    };
    mk(fp, fc, floorMat);
    mk(cp, cc, ceilMat);
  }
  for (const id of ZONE_IDS) terrain(id);

  // ================= 共用小美術 =================
  const rockCol = (y) => _c2.setHex(0x8597ad).lerp(new THREE.Color(0x1f2940), sm(-16, -120, y)).getHex();
  const addRock = (x, z, s, { col = null, snow = false, solid = false } = {}) => {
    const y = floorY(x, z) + s * 0.3;
    const b = bz(z);
    b.geo('paint', new THREE.DodecahedronGeometry(s, 0), x, y, z, col ?? rockCol(y), { ry: r() * PI, sy: 0.6 + r() * 0.5, rx: r() * 0.4 });
    if (snow) b.geo('snow', new THREE.DodecahedronGeometry(s * 0.7, 0), x, y + s * 0.4, z, 0xffffff, { sy: 0.35 });
    if (solid && s > 1.6) solids.sph(x, y, z, s * 0.8);
  };
  const RED = 0xff2a3a;
  const WHITE = 0xfff4f4;
  const GREEN = 0x1fbf5a;
  const cane = (b, x, y, z, h, ry, s, cols = [RED, WHITE]) => {
    const seg = 0.3 * s;
    let i = 0;
    const ca = Math.cos(ry);
    const sa = Math.sin(ry);
    for (let t = 0; t < h; t += seg, i++) b.geo('paint', new THREE.BoxGeometry(0.26 * s, seg, 0.26 * s), x, y + t + seg / 2, z, cols[i % 2], { ry });
    const R = 0.42 * s;
    for (let k = 1; k <= 6; k++, i++) {
      const a = (k / 6) * PI;
      const u = R - R * Math.cos(a);
      const v = R * Math.sin(a);
      b.geo('paint', new THREE.BoxGeometry(0.26 * s, 0.26 * s, 0.26 * s), x + ca * u, y + h + v, z - sa * u, cols[i % 2], { ry, rz: a });
    }
  };
  const candyCoral = (x, z, s = 1) => {
    const y = floorY(x, z) - 0.2;
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) cane(bz(z), x + r.range(-0.9, 0.9) * s, y, z + r.range(-0.9, 0.9) * s, (1.2 + r() * 2.4) * s, r() * PI * 2, s, r() < 0.25 ? [GREEN, WHITE] : [RED, WHITE]);
  };
  const crystal = (x, z, s = 1, glowCol = [0.5, 1.9, 2.6], y0 = null, down = false) => {
    const y = y0 ?? floorY(x, z) - 0.2;
    const n = 3 + Math.floor(r() * 4);
    const b = bz(z);
    for (let i = 0; i < n; i++) {
      const len = (1 + r() * 2.6) * s;
      const tx = (r() - 0.5) * 1.0;
      const tz = (r() - 0.5) * 1.0;
      const ox = x + r.range(-0.7, 0.7) * s;
      const oz = z + r.range(-0.7, 0.7) * s;
      const dir = down ? -1 : 1;
      b.geo('ice', new THREE.CylinderGeometry(0.08 * s, 0.32 * s, len, 6), ox, y + (dir * len) / 2, oz, 0xbfeeff, { rz: tx, rx: tz + (down ? PI : 0) });
      if (r() < 0.7) b.geo('glow', new THREE.OctahedronGeometry(0.17 * s, 0), ox - Math.sin(tx) * len, y + dir * len * Math.cos(tx), oz + Math.sin(tz) * len, glowCol);
    }
  };
  const ORN = [[2.4, 0.3, 0.35], [0.35, 2.2, 0.6], [2.5, 1.9, 0.4], [0.5, 1.2, 2.6], [2.1, 0.4, 2.2]];
  const ornament = (x, z, s = 0.35) => bz(z).geo('glow', new THREE.IcosahedronGeometry(s, 1), x, floorY(x, z) + s * 0.4, z, r.pick(ORN).map((v) => v * 0.6));
  const blob = (x, z, s, cols = [0xe53950, 0x2fae66, 0xf06292, 0xffb74d]) => bz(z).geo('paint', new THREE.IcosahedronGeometry(s, 1), x, floorY(x, z) + s * 0.3, z, r.pick(cols), { sy: 0.7 });
  const star = (x, z) => {
    const y = floorY(x, z) + 0.12;
    const c = r.pick([0xffc23c, 0xff7043, 0xff4d6d]);
    const b = bz(z);
    const ry = r() * PI;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2 + ry;
      b.geo('paint', new THREE.BoxGeometry(0.55, 0.1, 0.16), x + Math.cos(a) * 0.24, y, z + Math.sin(a) * 0.24, c, { ry: -a });
    }
  };
  const TUBE = [[0.4, 2.2, 2.6], [1.6, 0.5, 2.6], [0.5, 2.6, 1.4], [2.6, 0.6, 1.6]];
  const tubeWorms = (x, z) => {
    const y = floorY(x, z) - 0.1;
    const c = r.pick(TUBE);
    const n = 3 + Math.floor(r() * 5);
    const b = bz(z);
    for (let k = 0; k < n; k++) {
      const ox = x + r.range(-0.9, 0.9);
      const oz = z + r.range(-0.9, 0.9);
      const h = 0.5 + r() * 1.8;
      b.geo('paint', new THREE.CylinderGeometry(0.07, 0.1, h, 5), ox, y + h / 2, oz, 0x2a3550);
      b.geo('glow', new THREE.SphereGeometry(0.14, 6, 4), ox, y + h + 0.05, oz, c);
    }
  };
  // 天花冰柱（裝飾）
  const icicleDeco = (x, z, len, col = 0xd6f4ff) => {
    const y = ceilY(x, z);
    bz(z).geo('ice', new THREE.ConeGeometry(0.22 + len * 0.08, len, 5), x, y - len / 2 + 0.15, z, col, { rx: PI });
  };
  const inPath = (x, z, pad = 6) => Math.abs(x) < pad && z < 5 && z > -12; // 洞口附近留空
  // 🌿 海草：kelp(x, z, scale, tint)
  const kelpAt = (x, z, k = 1, tint = 1, hMul = 1) => kelpSpots[zoneIdAt(z)].push([x, floorY(x, z) - 0.3, z, k, tint, hMul]);
  // 🎄 聖誕燈串 / 拐杖糖路標
  const glowBall = (x, y, z, col, s = 0.25) => bz(z).geo('glow', new THREE.IcosahedronGeometry(s, 0), x, y, z, col);

  // ================= 🫧 Icy Shallows =================
  {
    // 冰面上：雪 + 洞口冰邊（見到少少）
    const b = B.shallows;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * PI * 2;
      b.geo('ice', new THREE.DodecahedronGeometry(0.5 + r() * 0.4, 0), Math.cos(a) * (HOLE_R + 0.4), -0.6 + r() * 0.3, Math.sin(a) * (HOLE_R + 0.4), 0xe6f9ff, { sy: 0.6 });
    }
    for (let i = 0; i < (mobile ? 55 : 90); i++) {
      const x = r.range(-38, 38);
      const z = r.range(26, -106);
      if (inPath(x, z)) continue;
      const k = r();
      if (k < 0.25) candyCoral(x, z, 0.8 + r() * 0.8);
      else if (k < 0.45) crystal(x, z, 0.6 + r() * 0.8);
      else if (k < 0.6) star(x, z);
      else if (k < 0.75) ornament(x, z, 0.2 + r() * 0.3);
      else if (k < 0.85) blob(x, z, 0.4 + r() * 0.7);
      else addRock(x, z, 0.5 + r() * 1.6, { snow: r() < 0.4 });
    }
    for (let i = 0; i < (mobile ? 40 : 70); i++) icicleDeco(r.range(-40, 40), r.range(24, -106), 0.6 + r() * 2.2);
    for (let i = 0; i < (mobile ? 14 : 22); i++) {
      const cx = r.range(-34, 34);
      const cz = r.range(10, -104);
      if (inPath(cx, cz, 10)) continue;
      const n = 3 + Math.floor(r() * 5);
      for (let k = 0; k < n; k++) kelpAt(cx + r.range(-3, 3), cz + r.range(-3, 3), 0.7 + r() * 0.8);
    }
    // 🍭 由洞口斜斜落去嘅一條「路」（教你向前 + 向下游）
    caneArc(0, -4, -3, 0, -12, -26, 9, 1);
    caneArc(-14, -10, -40, -6, -12, -62, 6, 3);
    caneArc(18, -9, -78, 8, -14, -100, 6, 2);
    addVent(-12, -58);
    for (const [x, z] of [[-24, -12], [20, -30], [-30, -70], [28, -88], [6, -104]]) addPresent(x, z);
  }

  // ================= 🍬 Candy Reef =================
  const gates = [];
  {
    const b = B.reef;
    for (let i = 0; i < (mobile ? 80 : 130); i++) {
      const x = r.range(-48, 48);
      const z = r.range(-112, -236);
      const k = r();
      if (k < 0.35) candyCoral(x, z, 0.9 + r() * 1.1);
      else if (k < 0.55) blob(x, z, 0.5 + r() * 1.2, [0xff80ab, 0xf06292, 0xffab91, 0xce93d8, 0x80deea]);
      else if (k < 0.7) crystal(x, z, 0.7 + r() * 1.0, [2.4, 0.8, 1.6]);
      else if (k < 0.82) ornament(x, z, 0.25 + r() * 0.35);
      else if (k < 0.9) star(x, z);
      else addRock(x, z, 0.8 + r() * 2.2, { col: r.pick([0xd48aa0, 0xb07890, 0xe7b6c3]), solid: true });
    }
    for (let i = 0; i < (mobile ? 30 : 50); i++) icicleDeco(r.range(-50, 50), r.range(-110, -238), 0.6 + r() * 2.6, 0xffd6e4);
    for (let i = 0; i < (mobile ? 10 : 16); i++) {
      const cx = r.range(-44, 44);
      const cz = r.range(-115, -235);
      for (let k = 0; k < 4; k++) kelpAt(cx + r.range(-2.5, 2.5), cz + r.range(-2.5, 2.5), 0.8 + r() * 0.9, 1, 1.2);
    }
    // 🎄 沉咗嘅聖誕樹（斜咗）
    {
      const tx = -26;
      const tz = -128;
      const y0 = floorY(tx, tz) - 0.3;
      const tilt = -0.5;
      const ax = -Math.sin(tilt);
      const ay = Math.cos(tilt);
      b.geo('wood', new THREE.BoxGeometry(0.8, 2.2, 0.8), tx + ax * 1.1, y0 + ay * 1.1, tz, 0x6b4a33, { rz: tilt });
      for (const [rad, h, d] of [[3.6, 3.2, 2.2], [2.9, 3.0, 4.4], [2.1, 2.8, 6.4], [1.2, 2.3, 8.1]]) {
        b.geo('paint', new THREE.ConeGeometry(rad, h, 8), tx + ax * d, y0 + ay * d, tz, 0x1d5a40, { rz: tilt });
        for (let k = 0; k < 8; k++) {
          const a = r() * PI * 2;
          const dd = d - h * 0.3 + r() * h * 0.4;
          const rr = rad * 0.75;
          b.geo('glow', new THREE.IcosahedronGeometry(0.22, 0), tx + ax * dd + Math.cos(a) * rr * ay, y0 + ay * dd + Math.cos(a) * rr * ax, tz + Math.sin(a) * rr, r.pick(ORN));
        }
      }
      b.geo('glow', new THREE.OctahedronGeometry(0.8, 0), tx + ax * 9.8, y0 + ay * 9.8, tz, [3, 2.4, 0.6]);
      solids.cyl(tx + ax * 4, tz, 3.0, y0, y0 + 8);
    }
    // 🏠 沉咗嘅薑餅屋
    {
      const hx = 30;
      const hz = -178;
      const y0 = floorY(hx, hz) - 0.4;
      b.box('paint', hx - 4, hx + 4, y0, y0 + 5, hz - 3.5, hz + 3.5, 0xb86b34);
      for (const s of [-1, 1]) b.geo('paint', new THREE.BoxGeometry(9.4, 0.5, 5.2), hx, y0 + 6.3, hz + s * 1.9, 0xfff4f4, { rx: s * 0.75 });
      b.box('paint', hx - 1, hx + 1, y0, y0 + 2.6, hz + 3.5, hz + 3.7, 0x6b3a1a);
      for (const wx of [-2.4, 2.4]) b.box('glow', hx + wx - 0.7, hx + wx + 0.7, y0 + 2.4, y0 + 3.6, hz + 3.5, hz + 3.65, [2.4, 1.7, 0.5]);
      for (let k = 0; k < 10; k++) b.geo('glow', new THREE.SphereGeometry(0.2, 6, 4), hx - 4 + k * 0.9, y0 + 5.05, hz + 3.6, r.pick(ORN));
      solids.box(hx - 4, hx + 4, y0 - 2, y0 + 7.2, hz - 3.6, hz + 3.6);
    }
    // 🚧 兩道糖果閘（有窿嘅牆）—— 揀一個窿游過去！
    const candyWall = (z, holes) => {
      const w = wallWithHoles(solids, z, 2.4, holes);
      gates.push({ z, holes });
      for (const [x0, x1, y0, y1] of w.boxes) {
        // 美術：紅白間條（每 2 米一層），只畫喺地帶闊度入面
        const a = Math.max(x0, -62);
        const c = Math.min(x1, 62);
        if (c <= a) continue;
        const ya = Math.max(y0, floorY((a + c) / 2, z) - 3);
        const yb = Math.min(y1, ceilY((a + c) / 2, z) + 1);
        if (yb <= ya) continue;
        let k = Math.floor(ya / 2);
        for (let y = ya; y < yb; y += 2, k++) b.box('paint', a, c, y, Math.min(yb, y + 2), w.z0, w.z1, k % 2 ? RED : WHITE);
      }
      // 窿口：發光框
      for (const [cx, cy, hw, hh] of holes) {
        for (const [dx, dy, ww, h2] of [[0, hh / 2, hw + 0.6, 0.3], [0, -hh / 2, hw + 0.6, 0.3], [hw / 2, 0, 0.3, hh], [-hw / 2, 0, 0.3, hh]]) {
          b.box('glow', cx + dx - ww / 2, cx + dx + ww / 2, cy + dy - h2 / 2, cy + dy + h2 / 2, w.z1, w.z1 + 0.12, [2.6, 2.1, 0.5]);
        }
      }
    };
    candyWall(-152, [[-28, -14, 5, 5], [0, -20, 5, 5], [27, -11, 5, 4.5]]);
    candyWall(-208, [[-16, -26, 4.6, 4.6], [17, -15, 4.6, 4.6], [40, -27, 4, 4]]);
    caneArc(0, -16, -118, 0, -20, -146, 7, 2);
    caneArc(-25, -12, -160, -10, -24, -196, 7, 3);
    caneArc(20, -18, -214, 4, -28, -236, 6, 2);
    addVent(20, -136);
    addVent(-24, -226);
    for (const [x, z] of [[-40, -118], [44, -140], [-8, -170], [-44, -196], [8, -232], [46, -222]]) addPresent(x, z);
  }

  // ================= 🌿 Kelp Forest Maze =================
  const maze = { path: [], ends: [], cells: [] };
  {
    const b = B.kelp;
    const MX0 = -44;
    const MZ0 = -252;
    const CS = 11;
    const W = 8;
    const H = 10;
    const MZ1 = MZ0 - H * CS;
    const mr = rng(4711);
    // 牆：h[r][c] = 喺 row r 上面嘅橫牆（r = 0..H）、v[r][c] = col c 左邊嘅直牆（c = 0..W）
    const hw = Array.from({ length: H + 1 }, () => Array(W).fill(true));
    const vw = Array.from({ length: H }, () => Array(W + 1).fill(true));
    const seen = Array.from({ length: H }, () => Array(W).fill(false));
    const startC = 4;
    const stack = [[0, startC]];
    seen[0][startC] = true;
    while (stack.length) {
      const [rr, cc] = stack[stack.length - 1];
      const nb = [];
      if (rr > 0 && !seen[rr - 1][cc]) nb.push([rr - 1, cc, 'u']);
      if (rr < H - 1 && !seen[rr + 1][cc]) nb.push([rr + 1, cc, 'd']);
      if (cc > 0 && !seen[rr][cc - 1]) nb.push([rr, cc - 1, 'l']);
      if (cc < W - 1 && !seen[rr][cc + 1]) nb.push([rr, cc + 1, 'r']);
      if (!nb.length) { stack.pop(); continue; }
      const [nr, nc, d] = nb[Math.floor(mr() * nb.length)];
      if (d === 'u') hw[rr][cc] = false;
      if (d === 'd') hw[rr + 1][cc] = false;
      if (d === 'l') vw[rr][cc] = false;
      if (d === 'r') vw[rr][cc + 1] = false;
      seen[nr][nc] = true;
      stack.push([nr, nc]);
    }
    // 打通多幾個位（唔好太難）
    for (let i = 0; i < 9; i++) {
      if (mr() < 0.5) {
        const rr = 1 + Math.floor(mr() * (H - 1));
        hw[rr][Math.floor(mr() * W)] = false;
      } else {
        const cc = 1 + Math.floor(mr() * (W - 1));
        vw[Math.floor(mr() * H)][cc] = false;
      }
    }
    const exitC = 2 + Math.floor(mr() * 4);
    hw[0][startC] = false; // 入口
    hw[H][exitC] = false; // 出口
    const cellX = (c) => MX0 + (c + 0.5) * CS;
    const cellZ = (rr) => MZ0 - (rr + 0.5) * CS;
    // BFS：正確路線（俾發光燈籠）
    const prev = new Map();
    const q = [[0, startC]];
    prev.set('0,' + startC, null);
    while (q.length) {
      const [rr, cc] = q.shift();
      if (rr === H - 1 && cc === exitC) break;
      const go = [];
      if (rr > 0 && !hw[rr][cc]) go.push([rr - 1, cc]);
      if (rr < H - 1 && !hw[rr + 1][cc]) go.push([rr + 1, cc]);
      if (cc > 0 && !vw[rr][cc]) go.push([rr, cc - 1]);
      if (cc < W - 1 && !vw[rr][cc + 1]) go.push([rr, cc + 1]);
      for (const [a, c2] of go) {
        const k = a + ',' + c2;
        if (prev.has(k)) continue;
        prev.set(k, [rr, cc]);
        q.push([a, c2]);
      }
    }
    const onPath = new Set();
    let cur = [H - 1, exitC];
    while (cur) {
      onPath.add(cur.join(','));
      maze.path.unshift({ x: cellX(cur[1]), z: cellZ(cur[0]) });
      cur = prev.get(cur.join(','));
    }
    // 牆 → 撞牆箱 + 美術
    const T = 2.4;
    const wallSeg = (x0, x1, z0, z1) => {
      const xm = (x0 + x1) / 2;
      const zm = (z0 + z1) / 2;
      const y0 = floorY(xm, zm) - 2;
      const y1 = ceilY(xm, zm) + 1.5;
      solids.box(x0, x1, y0, y1, z0, z1);
      b.box('paint', x0 + 0.3, x1 - 0.3, y0, y1, Math.min(z0, z1) + 0.3, Math.max(z0, z1) - 0.3, 0x1f4d2a);
      // 一排排海草（遮住個芯）
      const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
      const gap = mobile ? 2.6 : 1.8;
      for (let t = 0; t <= len; t += gap) {
        for (const side of [-1, 1]) {
          if (mr() < 0.25) continue;
          const x = alongX ? Math.min(x0, x1) + t : xm + side * (T / 2 - 0.1);
          const z = alongX ? zm + side * (T / 2 - 0.1) : Math.min(z0, z1) + t;
          kelpSpots.kelp.push([x + (mr() - 0.5) * 0.4, floorY(x, z) - 0.5, z + (mr() - 0.5) * 0.4, 1.1 + mr() * 0.5, 0.8 + mr() * 0.3, (y1 - y0) / 7.2]);
        }
      }
    };
    for (let rr = 0; rr <= H; rr++) {
      for (let cc = 0; cc < W; cc++) {
        if (!hw[rr][cc]) continue;
        const z = MZ0 - rr * CS;
        wallSeg(MX0 + cc * CS - T / 2, MX0 + (cc + 1) * CS + T / 2, z + T / 2, z - T / 2);
      }
    }
    for (let rr = 0; rr < H; rr++) {
      for (let cc = 0; cc <= W; cc++) {
        if (!vw[rr][cc]) continue;
        const x = MX0 + cc * CS;
        wallSeg(x - T / 2, x + T / 2, MZ0 - rr * CS + T / 2, MZ0 - (rr + 1) * CS - T / 2);
      }
    }
    // 迷宮外面兩邊：實心
    solids.box(-90, MX0 - T / 2, -80, 0, MZ0 + 2, MZ1 - 2);
    solids.box(-MX0 + T / 2, 90, -80, 0, MZ0 + 2, MZ1 - 2);
    // 死路（三面牆、唔喺正路）→ 🎁；正路 → 🏮 發光燈籠
    for (let rr = 0; rr < H; rr++) {
      for (let cc = 0; cc < W; cc++) {
        const walls = (hw[rr][cc] ? 1 : 0) + (hw[rr + 1][cc] ? 1 : 0) + (vw[rr][cc] ? 1 : 0) + (vw[rr][cc + 1] ? 1 : 0);
        const x = cellX(cc);
        const z = cellZ(rr);
        maze.cells.push({ x, z });
        if (onPath.has(rr + ',' + cc)) {
          const y = floorY(x, z);
          b.geo('wood', new THREE.CylinderGeometry(0.12, 0.14, 3.2, 5), x + 3.6, y + 1.6, z + 3.6, 0x5d4037);
          b.geo('glow', new THREE.IcosahedronGeometry(0.45, 0), x + 3.6, y + 3.4, z + 3.6, [1.7, 1.2, 0.3]);
        } else if (walls === 3) {
          maze.ends.push({ x, z });
          addPresent(x, z);
          if (mr() < 0.5) caneArc(x - 2, floorY(x, z) + 3, z, x + 2, floorY(x, z) + 3, z, 4, 1);
        }
      }
    }
    // 海草冠（天花）吊落嚟嘅葉 + 發光豆
    for (let i = 0; i < (mobile ? 60 : 110); i++) {
      const x = r.range(-44, 44);
      const z = r.range(-244, -370);
      const y = ceilY(x, z);
      b.geo('paint', new THREE.BoxGeometry(0.5, 1.4 + r() * 2.5, 0.12), x, y - 1, z, r.pick([0x2f7d3a, 0x3f9a46, 0x24602c]), { ry: r() * PI, rz: (r() - 0.5) * 0.4 });
      if (r() < 0.35) b.geo('glow', new THREE.SphereGeometry(0.18, 6, 4), x, y - 2.2 - r() * 1.5, z, r.pick([[0.6, 2.4, 0.9], [2.4, 2.2, 0.5]]));
    }
    // 地下：海葵、石、發光菇
    for (let i = 0; i < (mobile ? 60 : 100); i++) {
      const c = r.pick(maze.cells);
      const x = c.x + r.range(-4, 4);
      const z = c.z + r.range(-4, 4);
      const k = r();
      if (k < 0.4) blob(x, z, 0.4 + r() * 0.7, [0x7cb342, 0xc0ca33, 0xff7043, 0xab47bc]);
      else if (k < 0.7) tubeWorms(x, z);
      else addRock(x, z, 0.5 + r() * 1.0, { col: 0x4a5a3a });
    }
    // 入口前面嘅大堂：海草 + 拐杖糖
    for (let i = 0; i < 18; i++) { const x = r.range(9, 40) * (r() < 0.5 ? -1 : 1); kelpAt(x, r.range(-242, -249), 1 + r() * 0.5, 1, 2.2); }
    caneArc(-6, -30, -241, 4, -32, -249, 5, 1.5);
    // 2 個氣泡泉（正路上）
    const pv = maze.path;
    for (const i of [Math.floor(pv.length * 0.35), Math.floor(pv.length * 0.75)]) addVent(pv[i].x - 3, pv[i].z - 3);
    // 出口後面
    caneArc(cellX(exitC), -34, MZ1 - 3, cellX(exitC) * 0.5, -40, MZ1 - 14, 5, 2);
    maze.entry = { x: cellX(startC), z: MZ0 + 2 };
    maze.exit = { x: cellX(exitC), z: MZ1 - 2 };
  }

  // ================= ⚓ Shipwreck Graveyard =================
  const wreckGate = { z: -462, wheels: [[0, -40, 9.5], [-32, -46, 9.5]], side: [44, -27, 3.4] };
  {
    const b = B.wrecks;
    const SAND = 0xa59b84;
    for (let i = 0; i < (mobile ? 50 : 90); i++) {
      const x = r.range(-54, 54);
      const z = r.range(-376, -504);
      const k = r();
      if (k < 0.3) addRock(x, z, 0.6 + r() * 2.0, { col: r.pick([0x6d6a62, 0x5a5850, 0x7d7a70]), solid: true });
      else if (k < 0.5) crystal(x, z, 0.6 + r() * 0.8, [0.6, 1.4, 2.6]);
      else if (k < 0.65) blob(x, z, 0.4 + r() * 0.6, [0x8d6e63, 0xa1887f, 0x6d4c41]);
      else if (k < 0.8) tubeWorms(x, z);
      else {
        // 金幣
        const y = floorY(x, z);
        for (let c = 0; c < 5; c++) b.geo('glow', new THREE.CylinderGeometry(0.18, 0.18, 0.06, 8), x + r.range(-1, 1), y + 0.07, z + r.range(-1, 1), [2.2, 1.7, 0.4], { rx: 0.3, rz: r() });
      }
    }
    for (let i = 0; i < (mobile ? 30 : 50); i++) icicleDeco(r.range(-56, 56), r.range(-376, -504), 0.8 + r() * 3);
    for (let i = 0; i < 8; i++) {
      const cx = r.range(-50, 50);
      const cz = r.range(-380, -500);
      for (let k = 0; k < 3; k++) kelpAt(cx + r.range(-2, 2), cz + r.range(-2, 2), 0.9 + r() * 0.6, 0.55, 1.3);
    }
    // 🚢 沉船：hull（左右 + 頭尾 + 底），頂開咗（游入船艙搵 🎁）
    const wreck = (cx, cz, len, wid, hgt, alongZ, stripe = RED) => {
      const y0 = floorY(cx, cz) - 1.2;
      const L2 = len / 2;
      const W2 = wid / 2;
      const T = 0.8;
      const box = (x0, x1, ya, yb, z0, z1, col) => {
        const X0 = alongZ ? cx + x0 : cx + z0;
        const X1 = alongZ ? cx + x1 : cx + z1;
        const Z0 = alongZ ? cz + z0 : cz + x0;
        const Z1 = alongZ ? cz + z1 : cz + x1;
        b.box('wood', Math.min(X0, X1), Math.max(X0, X1), y0 + ya, y0 + yb, Math.min(Z0, Z1), Math.max(Z0, Z1), col);
        solids.box(X0, X1, y0 + ya, y0 + yb, Z0, Z1);
      };
      box(-W2, -W2 + T, 0, hgt, -L2, L2, 0x6b4a33);
      box(W2 - T, W2, 0, hgt * 0.8, -L2, L2, 0x7a5638); // 一邊爛咗矮啲
      box(-W2, W2, 0, T, -L2, L2, 0x5a3d2a);
      box(-W2, W2, 0, hgt + 1.5, -L2, -L2 + T, 0x6b4a33); // 船頭（高啲）
      box(-W2, W2, 0, hgt * 0.7, L2 - T, L2, 0x6b4a33); // 船尾
      // 拐杖糖間條 + 發光船窗（美術）
      for (let k = 0; k < len / 2; k++) {
        const t = -L2 + 1 + k * 2;
        for (const s of [-1, 1]) {
          const x = alongZ ? cx + s * (W2 + 0.02) : cx + t;
          const z = alongZ ? cz + t : cz + s * (W2 + 0.02);
          b.geo('paint', new THREE.BoxGeometry(alongZ ? 0.1 : 1, 0.4, alongZ ? 1 : 0.1), x, y0 + hgt * 0.55, z, k % 2 ? stripe : WHITE);
          if (k % 3 === 1) b.geo('glow', new THREE.CylinderGeometry(0.35, 0.35, 0.1, 10), x, y0 + hgt * 0.32, z, [2.2, 1.6, 0.5], alongZ ? { rz: PI / 2 } : { rx: PI / 2 });
        }
      }
      // 斷咗嘅桅
      const mx = alongZ ? cx : cx + len * 0.15;
      const mz = alongZ ? cz + len * 0.15 : cz;
      b.geo('wood', new THREE.CylinderGeometry(0.3, 0.38, hgt * 2.2, 6), mx, y0 + hgt * 1.1, mz, 0x6b4a33, { rz: 0.25, rx: 0.15 });
      b.geo('paint', new THREE.BoxGeometry(alongZ ? 0.12 : 5, 4.5, alongZ ? 5 : 0.12), mx + 1.4, y0 + hgt * 1.5, mz, 0xe8e0d0, { rz: 0.2 });
      solids.cyl(mx, mz, 0.6, y0, y0 + hgt * 2.2);
      // 船艙入面：🎁 + 桶
      addPresent(cx + (alongZ ? 0 : -len * 0.25), cz + (alongZ ? -len * 0.25 : 0), y0 + T + 0.6);
      addPresent(cx + (alongZ ? 1 : len * 0.2), cz + (alongZ ? len * 0.2 : 1), y0 + T + 0.6);
      for (let k = 0; k < 4; k++) {
        const bx2 = cx + r.range(-W2 + 1.5, W2 - 1.5) * (alongZ ? 1 : 0) + (alongZ ? 0 : r.range(-L2 + 2, L2 - 2));
        const bz3 = cz + (alongZ ? r.range(-L2 + 2, L2 - 2) : r.range(-W2 + 1.5, W2 - 1.5));
        b.geo('wood', new THREE.CylinderGeometry(0.6, 0.6, 1.3, 8), bx2, y0 + T + 0.65, bz3, 0x8d6e63);
      }
      return { cx, cz, y0, hgt };
    };
    wreck(-26, -398, 26, 9, 7, true);
    wreck(30, -432, 30, 10, 8, false, GREEN);
    wreck(-30, -490, 24, 9, 7, false);
    // 📦 散落嘅木箱（FRAGILE）+ 舊錨（靜態）
    for (let i = 0; i < 14; i++) {
      const x = r.range(-50, 50);
      const z = r.range(-380, -500);
      if (Math.abs(z - wreckGate.z) < 6) continue;
      const s = 1.2 + r() * 1.2;
      const y = floorY(x, z) + s / 2 - 0.2;
      b.geo('wood', new THREE.BoxGeometry(s, s, s), x, y, z, 0xa1887f, { ry: r() * PI, rz: (r() - 0.5) * 0.3 });
      solids.sph(x, y, z, s * 0.6);
    }
    // ⚙️ 冰刀輪閘（牆 + 2 個圓窿：obstacles.js 擺轉緊嘅冰刀輪）+ 右上角秘密小窿（後面有 🎁 + 金環）
    {
      const z = wreckGate.z;
      const holes = wreckGate.wheels.map(([x, y, s]) => [x, y, s, s]);
      holes.push([wreckGate.side[0], wreckGate.side[1], wreckGate.side[2], wreckGate.side[2]]);
      const w = wallWithHoles(solids, z, 3, holes);
      for (const [x0, x1, y0, y1] of w.boxes) {
        const a = Math.max(x0, -66);
        const c = Math.min(x1, 66);
        if (c <= a) continue;
        const ya = Math.max(y0, floorY((a + c) / 2, z) - 3);
        const yb = Math.min(y1, ceilY((a + c) / 2, z) + 1);
        if (yb <= ya) continue;
        b.box('wood', a, c, ya, yb, w.z0, w.z1, 0x5d4a3a);
        // 鐵條 + 冰
        for (let y = Math.ceil(ya / 3) * 3; y < yb; y += 3) b.box('dark', a, c, y - 0.2, y + 0.2, w.z1, w.z1 + 0.15, 0x37474f);
      }
      for (const [x, y, s] of [...wreckGate.wheels, [wreckGate.side[0], wreckGate.side[1], wreckGate.side[2]]]) {
        const ring = new THREE.TorusGeometry(s * 0.72, 0.35, 6, 24);
        b.geo('glow', ring, x, y, w.z1 + 0.25, s > 5 ? [0.35, 1.2, 1.5] : [1.6, 1.2, 0.3]);
      }
      // 牆頂告示：⚠️ 冰刀
      b.geo('glow', new THREE.BoxGeometry(6, 1.2, 0.2), 0, -40 + 6.8, w.z1 + 0.2, [2.6, 0.7, 0.2]);
      addPresent(wreckGate.side[0] + 2, z - 9, ceilY(wreckGate.side[0], z - 9) - 3);
    }
    caneArc(-10, -38, -380, 0, -42, -410, 6, 2);
    caneArc(12, -40, -440, 4, -40, -456, 5, 1.5);
    caneArc(-20, -44, -470, -6, -48, -500, 6, 2);
    addVent(-36, -428);
    addVent(14, -448);
    addVent(30, -494);
  }

  // ================= ❄️ Frozen Trench =================
  const tunnel = { z0: -600, z1: -628, x: 0, y: -79, w: 4.6, h: 4.6 };
  {
    const b = B.trench;
    for (let i = 0; i < (mobile ? 50 : 90); i++) {
      const z = r.range(-510, -648);
      const x = r.range(-22, 22);
      const k = r();
      if (k < 0.35) crystal(x, z, 0.8 + r() * 1.4, r() < 0.5 ? [0.5, 1.9, 2.6] : [1.3, 0.6, 2.6]);
      else if (k < 0.6) tubeWorms(x, z);
      else addRock(x, z, 0.6 + r() * 1.8, { solid: true });
    }
    // 牆上嘅發光冰晶
    for (let i = 0; i < (mobile ? 40 : 70); i++) {
      const z = r.range(-512, -648);
      const s = r() < 0.5 ? -1 : 1;
      const w = halfW(z);
      const y = r.range(floorY(0, z) + 4, ceilY(0, z) - 4);
      b.geo('glow', new THREE.OctahedronGeometry(0.3 + r() * 0.5, 0), s * (w + 1.5 + r() * 2), y, z, r.pick([[0.5, 1.9, 2.6], [1.4, 0.6, 2.6], [0.6, 2.4, 1.8]]), { sy: 1.6 });
    }
    for (let i = 0; i < (mobile ? 50 : 90); i++) icicleDeco(r.range(-24, 24), r.range(-510, -648), 1 + r() * 3.5);
    // 🧊 冰隧道牆（中間一條方隧道；obstacles.js 管崩塌）
    {
      const T = tunnel;
      const w = wallWithHoles(solids, (T.z0 + T.z1) / 2, T.z0 - T.z1, [[T.x, T.y, T.w, T.h]]);
      for (const [x0, x1, y0, y1] of w.boxes) {
        const a = Math.max(x0, -40);
        const c = Math.min(x1, 40);
        if (c <= a) continue;
        b.box('ice', a, c, Math.max(y0, -112), Math.min(y1, -52), w.z0, w.z1, 0x8fd8ff);
      }
      // 入口 / 出口發光框 + ⚠️
      for (const zz of [T.z0 + 0.1, T.z1 - 0.1]) {
        b.box('glow', T.x - T.w / 2 - 0.4, T.x + T.w / 2 + 0.4, T.y + T.h / 2, T.y + T.h / 2 + 0.35, zz - 0.1, zz + 0.1, [0.3, 1.2, 1.5]);
        b.box('glow', T.x - T.w / 2 - 0.4, T.x + T.w / 2 + 0.4, T.y - T.h / 2 - 0.35, T.y - T.h / 2, zz - 0.1, zz + 0.1, [0.3, 1.2, 1.5]);
      }
      // 隧道入面地板（冰）
      b.box('ice', T.x - T.w / 2, T.x + T.w / 2, T.y - T.h / 2 - 0.3, T.y - T.h / 2, T.z1, T.z0, 0xbfefff);
    }
    caneArc(0, -60, -516, 0, -72, -545, 6, 2);
    caneArc(-8, -80, -560, 6, -82, -590, 6, 2);
    caneArc(0, -82, -632, 0, -92, -648, 5, 2);
    addVent(-10, -548);
    addVent(8, -594);
    addVent(-6, -640);
    for (const [x, z] of [[-16, -530], [17, -575], [-14, -642]]) addPresent(x, z);
  }

  // ================= 🌑 The Abyss + 🛷 秘密洞 =================
  const CAVE = { x0: -14, x1: 14, y0: -132, y1: -116, z0: -818, z1: -793, crack: { x: 10, y: -127.5, z: -789 } };
  {
    const b = B.abyss;
    for (let i = 0; i < (mobile ? 70 : 120); i++) {
      const x = r.range(-56, 56);
      const z = r.range(-652, -780);
      const k = r();
      if (k < 0.35) tubeWorms(x, z);
      else if (k < 0.55) crystal(x, z, 0.9 + r() * 1.8, [1.3, 0.6, 2.6]);
      else if (k < 0.7) blob(x, z, 0.5 + r() * 1.0, [0x4a3a8a, 0x2a2a5a, 0x6a1b9a]);
      else addRock(x, z, 0.8 + r() * 2.6, { col: 0x1d2236, solid: true });
    }
    // 🍄 發光菇（大）
    for (let i = 0; i < (mobile ? 12 : 20); i++) {
      const x = r.range(-50, 50);
      const z = r.range(-660, -775);
      const y = floorY(x, z);
      const h = 2 + r() * 4;
      const c = r.pick([[0.4, 2.0, 2.6], [2.2, 0.5, 2.4], [0.5, 2.6, 1.2]]);
      b.geo('paint', new THREE.CylinderGeometry(0.3, 0.45, h, 6), x, y + h / 2, z, 0x2a2f45);
      b.geo('glow', new THREE.SphereGeometry(1 + h * 0.25, 10, 5, 0, PI * 2, 0, PI / 2), x, y + h, z, c.map((v) => v * 0.6));
      solids.cyl(x, z, 0.6, y, y + h);
    }
    // 🧊 巨型冰柱（Rud：「red glow between giant ice pillars」）喺盡頭石牆前面
    for (const [x, h] of [[-40, 44], [-26, 34], [-4, 40], [20, 30], [33, 46], [48, 38]]) {
      const z = -784 + r.range(-1, 2);
      const y = floorY(x, z) - 1;
      b.geo('ice', new THREE.CylinderGeometry(1.2, 2.4, h, 6), x, y + h / 2, z, 0x9fd8ff);
      b.geo('glow', new THREE.OctahedronGeometry(0.6, 0), x, y + h + 0.3, z, [2.2, 0.5, 0.6]);
      solids.cyl(x, z, 2.0, y, y + h);
    }
    // 🪨 盡頭石牆（z −789 → −793）+ 🔴 裂縫（2.2 米闊）
    {
      const C = CAVE.crack;
      const w = wallWithHoles(solids, -791, 4, [[C.x, C.y, 2.4, 3.6]]);
      for (const [x0, x1, y0, y1] of w.boxes) {
        const a = Math.max(x0, -62);
        const c = Math.min(x1, 62);
        if (c <= a) continue;
        b.box('paint', a, c, Math.max(y0, -140), Math.min(y1, -66), w.z0, w.z1, 0x2a3550);
      }
      // 藍冰紋
      for (let i = 0; i < 24; i++) b.geo('ice', new THREE.BoxGeometry(0.25, 2 + r() * 5, 0.2), r.range(-55, 55), r.range(-128, -80), w.z1 + 0.1, 0x6fc8ff, { rz: (r() - 0.5) * 1.2 });
      // 紅光裂紋
      for (let k = 0; k < 12; k++) {
        const y = C.y + (k - 6) * 1.5 + (r() - 0.5) * 0.5;
        if (Math.abs(y - C.y) < 2) continue;
        b.geo('glow', new THREE.BoxGeometry(0.14, 1.3 + r(), 0.1), C.x + (r() - 0.5) * 2, y, w.z1 + 0.1, [2.6, 0.3, 0.32], { rz: (r() - 0.5) * 1.0 });
      }
      for (const dy of [-1.8, 1.8]) b.box('glow', C.x - 1.4, C.x + 1.4, C.y + dy - 0.1, C.y + dy + 0.1, w.z0, w.z1 + 0.12, [2.6, 0.35, 0.35]);
      for (const dx of [-1.2, 1.2]) b.box('glow', C.x + dx - 0.1, C.x + dx + 0.1, C.y - 1.8, C.y + 1.8, w.z0, w.z1 + 0.12, [2.6, 0.35, 0.35]);
    }
    // 洞入面：冰晶、金幣、禮物、雪橇、寶箱
    for (let i = 0; i < 14; i++) icicleDeco(r.range(-12, 12), r.range(-795, -816), 1 + r() * 2, 0x9fd8ff);
    const sx = -3;
    const sz = -806;
    const sy = floorY(sx, sz) + 0.2;
    const rot = { ry: 0.35 };
    b.geo('paint', new THREE.BoxGeometry(5.4, 1.8, 3.0), sx, sy + 1.4, sz, 0xb3122a, rot);
    b.geo('paint', new THREE.BoxGeometry(5.6, 0.35, 3.2), sx, sy + 2.4, sz, 0x7a0c1c, rot);
    b.geo('paint', new THREE.BoxGeometry(0.6, 2.4, 3.0), sx - 2.3, sy + 3.0, sz - 0.8, 0xb3122a, rot);
    for (const s of [-1, 1]) b.geo('glow', new THREE.BoxGeometry(6.6, 0.2, 0.2), sx, sy + 0.25, sz + s * 1.3, [1.8, 1.4, 0.4], rot);
    b.geo('paint', new THREE.SphereGeometry(1.4, 8, 6), sx + 0.6, sy + 3.0, sz - 0.2, 0x8d6e63); // Santa 個袋
    solids.box(sx - 3.4, sx + 3.4, sy - 1, sy + 3.2, sz - 2.4, sz + 2.4);
    for (let k = 0; k < 9; k++) {
      const gx = r.range(-11, 11);
      const gz = r.range(-796, -816);
      const s = 0.5 + r() * 0.5;
      b.geo('paint', new THREE.BoxGeometry(s, s, s), gx, floorY(gx, gz) + s / 2, gz, r.pick([0x2e7d32, 0x1565c0, 0x6a1b9a, 0xc62828]), { ry: r() * PI });
    }
    for (let i = 0; i < 26; i++) {
      const gx = r.range(-10, 10);
      const gz = r.range(-798, -815);
      b.geo('glow', new THREE.CylinderGeometry(0.18, 0.18, 0.05, 8), gx, floorY(gx, gz) + 0.06, gz, [2.2, 1.7, 0.4]);
    }
    const chX = 6;
    const chZ = -810;
    const chY = floorY(chX, chZ);
    b.geo('wood', new THREE.BoxGeometry(2.0, 1.2, 1.4), chX, chY + 0.6, chZ, 0x7b4a28);
    b.geo('glow', new THREE.BoxGeometry(2.04, 0.16, 1.44), chX, chY + 0.82, chZ, [1.9, 1.4, 0.4]);
    b.geo('wood', new THREE.BoxGeometry(2.0, 0.16, 1.4), chX, chY + 1.6, chZ - 0.7, 0x8b5a30, { rx: -1.0 });
    b.geo('glow', new THREE.BoxGeometry(1.6, 0.1, 1.0), chX, chY + 1.24, chZ, [2.6, 2.0, 0.5]);
    CAVE.chest = { x: chX, y: chY + 1.4, z: chZ };
    caneArc(-30, -100, -662, -10, -110, -690, 6, 3);
    caneArc(20, -108, -712, 30, -118, -740, 6, 3);
    caneArc(-10, -118, -752, 6, -124, -778, 6, 2);
    addVent(-30, -688);
    addVent(30, -736);
    addVent(-12, -772);
    for (const [x, z] of [[-48, -670], [44, -700], [-40, -748], [48, -770]]) addPresent(x, z);
  }

  // ================= 🪢 Rud 條繩（每個地帶起點：發光浮波）=================
  const ropes = {};
  for (const [id, s] of Object.entries(ZONE_START)) {
    if (id === 'shallows') continue;
    const b = B[id];
    const top = ceilY(s.x + 3, s.z);
    const len = top - (s.y - 1);
    b.geo('wood', new THREE.CylinderGeometry(0.08, 0.08, len, 5), s.x + 3, top - len / 2, s.z, 0xd7ccc8);
    b.geo('glow', new THREE.SphereGeometry(0.55, 10, 8), s.x + 3, s.y - 1, s.z, [1.6, 0.3, 0.25]);
    b.geo('glow', new THREE.TorusGeometry(0.6, 0.12, 6, 14), s.x + 3, s.y - 1, s.z, [1.5, 1.4, 1.4], { rx: PI / 2 });
    ropes[id] = { x: s.x + 3, y: s.y - 1, z: s.z };
  }

  // ================= 合併靜態嘢 =================
  for (const id of ZONE_IDS) B[id].build(zoneGroups[id]);

  // 🔴 裂縫紅光（加法）+ 🌑 秘密房黑幕（入咗去先淡出）
  const crackGlow = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), new THREE.MeshBasicMaterial({ map: dotTexture(), color: new THREE.Color(2.4, 0.25, 0.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
  crackGlow.position.set(CAVE.crack.x, CAVE.crack.y, CAVE.crack.z + 0.4);
  crackGlow.renderOrder = 6;
  zoneGroups.abyss.add(crackGlow);
  const inCave = (v) => v.x > CAVE.x0 - 2 && v.x < CAVE.x1 + 2 && v.y > CAVE.y0 - 2 && v.y < CAVE.y1 + 3 && v.z < CAVE.z1 && v.z > CAVE.z0 - 2;

  // ================= 🗝️ 鑰匙（自己郁：轉 + 浮）=================
  const key = new THREE.Group();
  {
    const gold = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 0.45), toneMapped: false });
    const gem = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.3, 0.4), toneMapped: false });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 6, 14), gold);
    bow.position.y = 0.55;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), gold);
    shaft.position.y = -0.05;
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.1), gold);
    t1.position.set(0.14, -0.38, 0);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.1), gold);
    t2.position.set(0.1, -0.2, 0);
    const g1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gem);
    g1.position.y = 0.55;
    const tree = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.0, 0.6), toneMapped: false }));
    tree.position.y = 1.0;
    key.add(bow, shaft, t1, t2, g1, tree);
    key.position.set(CAVE.chest.x, CAVE.chest.y + 0.8, CAVE.chest.z);
    key.scale.setScalar(1.8);
    zoneGroups.abyss.add(key);
  }

  // ================= 🌿 海草（每地帶一個 InstancedMesh，shader 搖）=================
  const kelpMat = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }));
  const kelpGlow = addSway(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const kelpGeo = (() => {
    const parts = [];
    const glowParts = [];
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const w = 0.34 - i * 0.025;
      const c = new THREE.Color(0x1e7a43).lerp(new THREE.Color(0x58c76a), i / segs).getHex();
      parts.push(bxg(w, 1.0, w * 0.7, Math.sin(i * 0.9) * 0.06, i * 1.0 + 0.5, 0, c));
      const s = i % 2 ? 1 : -1;
      parts.push(bxg(0.7, 0.14, 0.1, s * 0.38, i * 1.0 + 0.65, 0, c, { rz: s * 0.5, ry: i * 1.3 }));
    }
    glowParts.push(bxg(0.24, 0.24, 0.24, 0.3, 2.4, 0, [1.5, 0.25, 0.25], { ry: 0.7, rx: 0.7 }));
    glowParts.push(bxg(0.22, 0.22, 0.22, -0.3, 4.5, 0, [1.5, 1.15, 0.25], { ry: 0.7, rx: 0.7 }));
    glowParts.push(bxg(0.2, 0.2, 0.2, 0.25, 6.4, 0, [0.35, 0.8, 1.5], { ry: 0.7, rx: 0.7 }));
    return mergeGeometries([mergeGeometries(parts), mergeGeometries(glowParts)], true);
  })();
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    for (const id of ZONE_IDS) {
      const list = kelpSpots[id];
      if (!list.length) continue;
      const kelp = new THREE.InstancedMesh(kelpGeo, [kelpMat, kelpGlow], list.length);
      list.forEach(([x, y, z, k, tint, hMul], i) => {
        p.set(x, y, z);
        q.setFromEuler(e.set(0, r() * PI * 2, 0));
        s.set(k, k * (0.8 + r() * 0.6) * (hMul || 1), k);
        kelp.setMatrixAt(i, m.compose(p, q, s));
        kelp.setColorAt(i, c.setScalar(tint));
      });
      kelp.instanceMatrix.needsUpdate = true;
      kelp.computeBoundingSphere();
      zoneGroups[id].add(kelp);
    }
  }

  // ================= ☀️ 光柱（由洞口 / 冰縫射落嚟；淺水先有）=================
  let shafts;
  {
    const list = [];
    const shaft = (x, z, len, w0, w1, seed) => {
      for (const ry of [0, PI / 2]) {
        const g = new THREE.PlaneGeometry(1, 1, 1, 1);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const top = p.getY(i) > 0;
          p.setX(i, p.getX(i) * (top ? w0 : w1));
          p.setY(i, top ? 0 : -len);
        }
        g.rotateY(ry + seed);
        g.translate(x, ceilY(x, z) + 0.2, z);
        g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(p.count).fill(seed), 1));
        list.push(g);
      }
    };
    shaft(0, 0, 22, 4.6, 12, 0.3);
    for (let i = 0; i < (mobile ? 10 : 18); i++) shaft(r.range(-36, 36), r.range(20, -220), 14 + r() * 14, 1.2 + r() * 2, 4 + r() * 6, r() * 6);
    const geo = mergeGeometries(list);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uK: { value: 1 } },
      vertexShader: 'attribute float seed; varying vec2 vUv; varying float vSeed; void main(){ vUv = uv; vSeed = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `uniform float uTime; uniform float uK; varying vec2 vUv; varying float vSeed;
        void main() {
          float edge = sin(vUv.x * 3.14159);
          float fall = pow(vUv.y, 1.6);
          float sh = 0.6 + 0.4 * sin(uTime * 0.7 + vSeed * 5.0 + vUv.x * 6.0 - vUv.y * 2.0);
          float a = edge * edge * fall * sh * uK;
          gl_FragColor = vec4(vec3(0.5, 0.92, 1.0) * a * 0.1, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
    });
    shafts = new THREE.Mesh(geo, mat);
    shafts.frustumCulled = false;
    shafts.renderOrder = 5;
    group.add(shafts);
  }

  // ================= 🐠 魚群（裝飾，跟住鏡頭附近游）=================
  const fishGeo = mergeGeometries([
    bxg(0.55, 0.24, 0.12, 0, 0, 0, 0xffffff),
    bxg(0.2, 0.3, 0.05, -0.34, 0, 0, 0xdddddd),
    bxg(0.08, 0.08, 0.13, 0.17, 0.04, 0, 0x222222),
  ]);
  const SCHOOLS = mobile ? 3 : 5;
  const PER = mobile ? 9 : 12;
  const fish = new THREE.InstancedMesh(fishGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }), SCHOOLS * PER);
  const schools = [];
  const FC = [0xffd54f, 0x4fc3f7, 0xff8a80, 0xb2ff59, 0xe1bee7];
  for (let s = 0; s < SCHOOLS; s++) {
    const col = new THREE.Color(FC[s % FC.length]);
    schools.push({ x: 0, y: -8, z: -20 - s * 10, a: r() * PI * 2, sp: 1.8 + r() * 1.4, ph: r() * 10, reset: true, off: Array.from({ length: PER }, () => [r.range(-2.5, 2.5), r.range(-1.2, 1.2), r.range(-2.5, 2.5), r() * 6]) });
    for (let k = 0; k < PER; k++) fish.setColorAt(s * PER + k, col);
  }
  fish.frustumCulled = false;
  group.add(fish);

  // ================= 🎁 沉咗嘅禮物（E 開：🍭）=================
  const presentBox = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), presents.length);
  const ribbonGeo = mergeGeometries([new THREE.BoxGeometry(1.04, 1.04, 0.2), new THREE.BoxGeometry(0.2, 1.04, 1.04), new THREE.TorusGeometry(0.18, 0.06, 5, 10).translate(0.12, 0.6, 0), new THREE.TorusGeometry(0.18, 0.06, 5, 10).translate(-0.12, 0.6, 0)].map((g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }));
  const ribbons = new THREE.InstancedMesh(ribbonGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), presents.length);
  const PCOL = [0xd32f2f, 0x2e7d32, 0x1565c0, 0x7b1fa2, 0xf9a825];
  const RCOL = [[2.2, 1.7, 0.4], [2.4, 2.4, 2.4], [2.3, 0.4, 0.5]];
  presents.forEach((p, i) => {
    presentBox.setColorAt(i, new THREE.Color(r.pick(PCOL)));
    ribbons.setColorAt(i, new THREE.Color(...r.pick(RCOL)));
  });
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  function placePresent(i) {
    const p = presents[i];
    const k = p.open ? 0.0001 : p.s;
    _m.compose(_p.set(p.x, p.y + (p.open ? -500 : 0), p.z), _q.setFromEuler(_e.set(0.12, p.ry, 0.08)), _s.setScalar(k));
    presentBox.setMatrixAt(i, _m);
    ribbons.setMatrixAt(i, _m);
    presentBox.instanceMatrix.needsUpdate = true;
    ribbons.instanceMatrix.needsUpdate = true;
  }
  presentBox.frustumCulled = false;
  ribbons.frustumCulled = false;
  group.add(presentBox, ribbons);

  // ================= 🍭 浮喺水入面嘅拐杖糖（游過去就攞到）=================
  const caneGeo = (() => {
    const parts = [];
    for (let i = 0; i < 6; i++) parts.push(bxg(0.18, 0.2, 0.18, 0, -0.55 + i * 0.2, 0, i % 2 ? [2.4, 2.4, 2.4] : [2.6, 0.25, 0.3]));
    for (let k = 1; k <= 5; k++) {
      const a = (k / 5) * PI;
      parts.push(bxg(0.18, 0.18, 0.18, 0.24 - 0.24 * Math.cos(a), 0.62 + 0.24 * Math.sin(a), 0, k % 2 ? [2.4, 2.4, 2.4] : [2.6, 0.25, 0.3], { rz: a }));
    }
    return mergeGeometries(parts);
  })();
  // 唔好穿出地 / 天花
  for (const pk of pickups) pk.y = Math.min(ceilY(pk.x, pk.z) - 1.2, Math.max(floorY(pk.x, pk.z) + 1.4, pk.y));
  const canes = new THREE.InstancedMesh(caneGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), pickups.length);
  canes.frustumCulled = false;
  group.add(canes);

  // ================= 🫧 泡泡 + 海雪 + 氣泡泉 + 呼吸泡（1 個 Points）=================
  const NB = mobile ? 110 : 180; // 鏡頭附近升上去嘅泡
  const PV = mobile ? 18 : 28; // 每個氣泡泉
  const NV = vents.length * PV;
  const NS = mobile ? 200 : 340; // 海雪
  const NT = 50; // 呼吸泡
  const NP = NB + NV + NS + NT;
  const ppos = new Float32Array(NP * 3);
  const pcol = new Float32Array(NP * 3);
  const pseed = Array.from({ length: NP }, () => [Math.random(), Math.random(), Math.random(), 0.5 + Math.random()]);
  for (let i = 0; i < NP; i++) {
    const c = i < NB ? [0.7, 0.95, 1.05] : i < NB + NV ? [0.9, 1.6, 1.8] : i < NB + NV + NS ? [0.5, 0.6, 0.66] : [1.1, 1.4, 1.5];
    pcol.set(c, i * 3);
  }
  const trail = Array.from({ length: NT }, () => ({ x: 0, y: -999, z: 0, t: 9, vx: 0, vz: 0, ph: 0 }));
  let trailNext = 0;
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  pgeo.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
  const pts = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.26, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pts.frustumCulled = false;
  group.add(pts);

  // ---------- reset（每次落水）----------
  function reset() {
    presents.forEach((p, i) => {
      p.open = false;
      placePresent(i);
    });
    pickups.forEach((p) => (p.got = false));
    for (const t of trail) t.t = 9;
    for (const s of schools) s.reset = true;
  }
  reset();

  const O = {
    group, zoneGroups, solids, presents, pickups, vents, maze, gates, wreckGate, tunnel, ropes, cave: CAVE, inCave, waterColor,
    key: { x: key.position.x, y: key.position.y, z: key.position.z, obj: key },
    floorY, ceilY,
    pushOut: (v, rad) => solids.pushOut(v, rad),
    reset,
    openPresent(i) {
      presents[i].open = true;
      placePresent(i);
    },
    takePickup(i) {
      pickups[i].got = true;
    },
    hideKey(on) {
      key.visible = !on;
    },
    // 潛水員呼吸泡（dive.js 每隔一陣叫）
    puff(x, y, z, n = 3) {
      for (let k = 0; k < n; k++) {
        const t = trail[trailNext];
        trailNext = (trailNext + 1) % NT;
        t.x = x + (Math.random() - 0.5) * 0.2;
        t.y = y + k * 0.18;
        t.z = z + (Math.random() - 0.5) * 0.2;
        t.t = 0;
        t.vx = (Math.random() - 0.5) * 0.4;
        t.vz = (Math.random() - 0.5) * 0.4;
        t.ph = Math.random() * 6;
      }
    },
    // 按鏡頭 z 開關地帶（霧遮住咗嘅唔畫）
    cull(camZ, far) {
      for (const id of ZONE_IDS) {
        const [a, b] = ZONE_Z[id];
        zoneGroups[id].visible = camZ < a + far && camZ > b - far;
      }
    },
    // cam / diver = 本地 Vector3；deep = 0（水面）→ 1（最深）
    update(dt, time, cam, diver, deep) {
      swayTime.value = time;
      causticT.value = time;
      skyMat.uniforms.uTime.value = time;
      sky.position.copy(cam);
      waterColor(cam.y, skyMat.uniforms.uCol.value);
      skyMat.uniforms.uTop.value = 1 - sm(0.05, 0.4, deep);
      shafts.material.uniforms.uTime.value = time;
      shafts.material.uniforms.uK.value = 1 - sm(0.1, 0.35, deep);
      shafts.visible = cam.z > -260;
      // 🗝️
      key.rotation.y = time * 1.6;
      key.position.y = O.key.y + Math.sin(time * 2) * 0.15;
      crackGlow.material.opacity = 0.75 + 0.25 * Math.sin(time * 3.2);
      crackGlow.scale.setScalar(1 + 0.08 * Math.sin(time * 2.1));
      // 🐠 魚群：喺鏡頭附近游，太遠就喺前面再出現
      for (let s = 0; s < SCHOOLS; s++) {
        const sc = schools[s];
        const dx = sc.x - cam.x;
        const dz = sc.z - cam.z;
        if (sc.reset || dx * dx + dz * dz > 55 * 55) {
          sc.reset = false;
          const a = Math.random() * PI * 2;
          sc.x = cam.x + Math.cos(a) * 30;
          sc.z = cam.z + Math.sin(a) * 30;
          sc.a = a + PI + (Math.random() - 0.5);
          const f = floorY(sc.x, sc.z);
          const c = ceilY(sc.x, sc.z);
          sc.y = c - f > 6 ? lerp(f + 3, c - 3, Math.random()) : -999;
        }
        sc.a += Math.sin(time * 0.3 + sc.ph) * 0.2 * dt;
        sc.x += Math.cos(sc.a) * sc.sp * dt;
        sc.z += Math.sin(sc.a) * sc.sp * dt;
        for (let k = 0; k < PER; k++) {
          const o = sc.off[k];
          const wob = Math.sin(time * 2 + o[3] + sc.ph);
          _m.compose(
            _p.set(sc.x + o[0] + wob * 0.3, sc.y + o[1] + Math.sin(time * 1.3 + o[3]) * 0.4, sc.z + o[2]),
            _q.setFromEuler(_e.set(0, -sc.a + Math.sin(time * 6 + o[3]) * 0.25, 0)),
            _s.setScalar(1),
          );
          fish.setMatrixAt(s * PER + k, _m);
        }
      }
      fish.instanceMatrix.needsUpdate = true;
      // 🍭（淨係更新附近嘅）
      for (let i = 0; i < pickups.length; i++) {
        const p = pickups[i];
        const near = Math.abs(p.z - cam.z) < 110;
        if (!near && !p.dirty) continue;
        p.dirty = near;
        const k = p.got || !near ? 0.0001 : 1;
        _m.compose(_p.set(p.x, p.got ? -999 : p.y + Math.sin(time * 1.8 + i) * 0.2, p.z), _q.setFromEuler(_e.set(0, time * 1.5 + i, 0.3)), _s.setScalar(k * 1.25));
        canes.setMatrixAt(i, _m);
      }
      canes.instanceMatrix.needsUpdate = true;
      // 🫧 粒子
      let i = 0;
      for (; i < NB; i++) {
        const s = pseed[i];
        const H = 24;
        const x = cam.x + wrap(s[0] * 44 - cam.x, 44) - 22 + Math.sin(time * 1.3 + s[2] * 20) * 0.3;
        const z = cam.z + wrap(s[1] * 44 - cam.z, 44) - 22;
        let y = cam.y + wrap(s[2] * H + time * 1.6 * s[3] - cam.y, H) - H / 2;
        if (y > ceilY(x, z) - 0.2 || y < floorY(x, z)) y = -999;
        ppos[i * 3] = x;
        ppos[i * 3 + 1] = y;
        ppos[i * 3 + 2] = z;
      }
      for (; i < NB + NV; i++) {
        const s = pseed[i];
        const v = vents[Math.floor((i - NB) / PV)];
        if (Math.abs(v.z - cam.z) > 90) {
          ppos[i * 3 + 1] = -999;
          continue;
        }
        const H = v.top - v.y;
        const t = (s[2] * H + time * 3.2 * s[3]) % H;
        ppos[i * 3] = v.x + (s[0] - 0.5) * 1.8 + Math.sin(time * 3 + s[1] * 30) * 0.2 * (1 + t * 0.05);
        ppos[i * 3 + 1] = v.y + 0.6 + t;
        ppos[i * 3 + 2] = v.z + (s[1] - 0.5) * 1.8;
      }
      for (; i < NB + NV + NS; i++) {
        const s = pseed[i];
        const H = 30;
        ppos[i * 3] = cam.x + wrap(s[0] * 50 - cam.x + Math.sin(time * 0.2 + s[2] * 9) * 0.8, 50) - 25;
        ppos[i * 3 + 1] = cam.y + wrap(s[2] * H - time * 0.35 * s[3] - cam.y, H) - H / 2;
        ppos[i * 3 + 2] = cam.z + wrap(s[1] * 50 - cam.z, 50) - 25;
      }
      for (let k = 0; i < NP; i++, k++) {
        const t = trail[k];
        if (t.t < 2.6) {
          t.t += dt;
          t.y += (1.2 + t.t * 0.8) * dt;
          t.x += (t.vx + Math.sin(time * 5 + t.ph) * 0.3) * dt;
          t.z += t.vz * dt;
        }
        const alive = t.t < 2.6 && t.y < ceilY(t.x, t.z) - 0.1;
        ppos[i * 3] = t.x;
        ppos[i * 3 + 1] = alive ? t.y : -999;
        ppos[i * 3 + 2] = t.z;
      }
      pgeo.attributes.position.needsUpdate = true;
    },
  };
  return O;
}

// ---------- 🎨 地面 / 天花顏色（每個三角形一隻色；地帶交界溝埋）----------
const FC = {
  shallows: [new THREE.Color(0xe9dcb2), new THREE.Color(0x8fa3b8)],
  reef: [new THREE.Color(0xf2c2c4), new THREE.Color(0xc68a9c)],
  kelp: [new THREE.Color(0x6b7a3e), new THREE.Color(0x45543a)],
  wrecks: [new THREE.Color(0xb3a78c), new THREE.Color(0x66625a)],
  trench: [new THREE.Color(0x5a6f8c), new THREE.Color(0x2e3d5a)],
  abyss: [new THREE.Color(0x262c48), new THREE.Color(0x141a2c)],
};
const CC = {
  shallows: new THREE.Color(0xbfefff),
  reef: new THREE.Color(0xffd6e8),
  kelp: new THREE.Color(0x2f6b30),
  wrecks: new THREE.Color(0x8fc8e0),
  trench: new THREE.Color(0x6fb8e0),
  abyss: new THREE.Color(0x1a1f33),
};
const _a = new THREE.Color();
const _b = new THREE.Color();
function zoneBlend(z, table, idx, out) {
  // 交界 ±8 米溝色
  const id = zoneIdAt(z);
  const pick = (k) => (idx == null ? table[k] : table[k][idx]);
  out.copy(pick(id));
  const [z0, z1] = ZONE_Z[id];
  const i = ZONE_IDS.indexOf(id);
  if (z0 - z < 8 && i > 0) out.lerp(_b.copy(pick(ZONE_IDS[i - 1])), 0.5 * (1 - (z0 - z) / 8));
  else if (z - z1 < 8 && i < ZONE_IDS.length - 1) out.lerp(_b.copy(pick(ZONE_IDS[i + 1])), 0.5 * (1 - (z - z1) / 8));
  return out;
}
function floorColor(x, y, z, ny, r, c) {
  zoneBlend(z, FC, 0, c);
  zoneBlend(z, FC, 1, _a);
  c.lerp(_a, sm(0.85, 0.5, ny));
  const id = zoneIdAt(z);
  if (id === 'shallows' && ny > 0.9 && r() < 0.18) c.lerp(new THREE.Color(0xf2fbff), 0.55);
  if (id === 'reef' && r() < 0.08) c.lerp(new THREE.Color(0xffffff), 0.35);
  if (id === 'kelp' && r() < 0.15) c.lerp(new THREE.Color(0x3f7a2f), 0.5);
  if (id === 'abyss' && ny > 0.85 && r() < 0.07) c.lerp(new THREE.Color(0x4a3a8a), 0.6);
  if (id === 'trench' && ny < 0.6 && r() < 0.12) c.lerp(new THREE.Color(0x8fd8ff), 0.35);
  c.multiplyScalar(0.88 + r() * 0.2);
  return c;
}
function ceilColor(x, y, z, ny, r, c) {
  zoneBlend(z, CC, null, c);
  if (y < -45 && zoneIdAt(z) !== 'abyss') c.multiplyScalar(0.75);
  if (ny < 0.6) c.lerp(_a.setHex(0x40506a), 0.45); // 牆
  c.multiplyScalar(0.85 + r() * 0.25);
  return c;
}
