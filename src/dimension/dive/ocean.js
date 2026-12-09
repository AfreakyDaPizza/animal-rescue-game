// 🌊 冰下海底（Issue #38 第 2 階段）：Rud 帶你潛水嘅地方 —— 淨係美術 + 地形 + 撞牆，玩法喺 dive.js
// 小朋友：「you can go swimming in the cold ocean … dive down find custom christmas pets and try and find the secret christmas key」
//
// 喺 Dimension 個 scene 入面，但係擺喺好遠（shape.js OCEAN，x +1000）→ 村／Lab 喺鏡頭 far 之外，唔使畫。
// 座標：全部用「本地」座標（group.position = OCEAN），潛水洞喺 (0, 0, 0)，冰面 y = 0，越 -z 越深：
//   z +30 → -30   🫧 Icy Shallows（沙 + 海草 + 拐杖糖珊瑚，海底 -16）
//   z -30 → -75   🍬 Candy Reef（斜落去 -36，沉船、沉咗嘅聖誕樹）
//   z -75 → -190  ❄️ Frozen Trench（中間一條深坑 -62 → -88，兩邊石架 -32）
//   z -190 → -224 🌑 The Abyss（-110，好黑）：🛷 沉咗嘅雪橇 + 🗝️ 秘密鑰匙喺一圈冰柱入面（得一條紅光裂縫入得去）
//
// ⚡ 手機：靜態嘢全部合併（kit.js createBuilder，每種物料 1 個 draw call）；海草 / 拐杖糖 / 禮物 / 水母用 InstancedMesh；
//   泡泡 + 海雪 = 1 個 Points；冇新燈（用 dimension.js 原有 3 盞 PointLight 搬位）、冇影。
//
// const o = buildOcean(scene, { mobile })
//   o.group、o.floorY(x, z)、o.colliders（[{ x, z, r, y0, y1 }]）、o.roofs（[{ x, z, r, y }]）
//   o.presents（[{ x, y, z, open }]）、o.openPresent(i)、o.pickups（[{ x, y, z, got }]）、o.takePickup(i)、o.vents（[{ x, y, z, r }]）
//   o.cave = { x, y, z, r, crackX, crackZ }、o.key = { x, y, z, obj }、o.hideKey(on)
//   o.reset()（每次落水：禮物 / 拐杖糖返晒嚟）、o.update(dt, time, camLocal, depthK)、o.sky（跟鏡頭）、o.shafts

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

export const OCEAN_BOUNDS = { x: 56, zMax: 32, zMin: -226 };
export const HOLE_R = 2.4;

// ---------- 地形 ----------
function baseY(z) {
  if (z > -30) return -16;
  if (z > -75) return lerp(-16, -36, sm(-30, -75, z));
  if (z > -95) return lerp(-36, -62, sm(-75, -95, z));
  if (z > -190) return lerp(-62, -88, sm(-95, -190, z));
  return lerp(-88, -110, sm(-190, -208, z));
}
function halfW(z) {
  if (z > -75) return 80;
  if (z > -95) return lerp(80, 26, sm(-75, -95, z));
  if (z > -190) return 26;
  return lerp(26, 32, sm(-190, -205, z));
}
const bumps = (x, z) => 1.1 * Math.sin(x * 0.21 + z * 0.07) * Math.cos(z * 0.17 - x * 0.05) + 0.55 * Math.sin(x * 0.5 + 1.3) * Math.sin(z * 0.43);
export function floorY(x, z) {
  let y = baseY(z) + bumps(x, z);
  const e = Math.abs(x) - halfW(z);
  if (e > 0) {
    // 深坑兩邊：斜牆升返上石架（-32）
    const shelf = -32 + bumps(x * 1.3, z) * 1.4;
    y = Math.min(y + e * e * 0.45 + e * 2.2, Math.max(y, shelf));
  }
  const eo = Math.abs(x) - 50; // 最外面：冰崖（升到冰面）
  if (eo > 0) y += eo * eo * 0.7 + eo * 2;
  const eb = z - 26;
  if (eb > 0) y += eb * eb * 0.6 + eb * 2;
  const ef = -220 - z;
  if (ef > 0) y += ef * ef * 0.9 + ef * 3;
  return Math.min(y, -1.2);
}

// ---------- 細工具 ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// 由底望上去嘅冰：淺藍 + 裂紋 + 光斑
function iceUnderTexture() {
  const r = rng(808);
  return canvasTex(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#bff1ff');
    g.addColorStop(1, '#9ee3fb');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * h, 8 + r() * 30, 5 + r() * 16, r() * PI, 0, PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(70,150,190,0.55)';
    for (let i = 0; i < 18; i++) {
      ctx.lineWidth = 1 + r() * 2;
      ctx.beginPath();
      let x = r() * w;
      let y = r() * h;
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r() - 0.5) * 70;
        y += (r() - 0.5) * 70;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
}

// 🌿 搖嚟搖去（海草、水母鬚）：喺 vertex shader 按高度推 → 一個 uniform 搞掂，唔使逐格改 matrix
const swayTime = { value: 0 };
function addSway(mat, k = 0.022) {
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
          float ph = uSwayT * 1.15 + ip.x * 0.31 + ip.z * 0.23;
          transformed.x += sin(ph) * ${k.toFixed(4)} * hh * hh;
          transformed.z += cos(ph * 0.83 + 1.7) * ${(k * 0.7).toFixed(4)} * hh * hh;
        }`);
  };
  mat.customProgramCacheKey = () => `sway${k}`;
  return mat;
}

// 幾個 BoxGeometry 合埋（有頂點色、可以分 group）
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

export function buildOcean(scene, { mobile = false } = {}) {
  const group = new THREE.Group();
  group.name = 'krampusOcean';
  group.visible = false;
  scene.add(group);
  const r = rng(2412);
  const B = createBuilder();
  const colliders = [];
  const roofs = [];

  // ================= 🌌 水入面嘅「天」（跟住鏡頭，好似 krampusSky 咁用 .xyww）=================
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDeep: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uDeep; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 deepC = mix(vec3(0.02, 0.16, 0.22), vec3(0.004, 0.02, 0.045), uDeep);
        vec3 midC = mix(vec3(0.07, 0.42, 0.5), vec3(0.01, 0.05, 0.09), uDeep);
        vec3 topC = mix(vec3(0.45, 0.9, 0.95), vec3(0.03, 0.1, 0.16), uDeep);
        vec3 col = mix(deepC, midC, smoothstep(-0.6, 0.05, h));
        col = mix(col, topC, smoothstep(0.1, 0.95, h));
        // 上面一閃閃（水面光紋）
        vec2 p = d.xz / max(0.15, d.y) * 3.0;
        float c = sin(p.x * 2.1 + uTime * 0.9) * sin(p.y * 1.8 - uTime * 0.7) + sin((p.x + p.y) * 1.3 + uTime * 1.2);
        col += vec3(0.5, 0.9, 1.0) * pow(max(0.0, c * 0.5), 3.0) * smoothstep(0.35, 0.95, h) * (1.0 - uDeep) * 0.4;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  group.add(sky);

  // ================= 🏔️ 海底（一塊高度圖，頂點色，方塊感 flatShading）=================
  const W = 124;
  const L = 272;
  const zC = (OCEAN_BOUNDS.zMax + 8 + OCEAN_BOUNDS.zMin - 6) / 2;
  let floorGeo = new THREE.PlaneGeometry(W, L, mobile ? 50 : 70, mobile ? 110 : 150);
  floorGeo.rotateX(-PI / 2);
  floorGeo.translate(0, 0, zC);
  floorGeo = floorGeo.toNonIndexed();
  {
    const p = floorGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, floorY(p.getX(i), p.getZ(i)));
    floorGeo.computeVertexNormals();
    const n = floorGeo.attributes.normal;
    const col = new Float32Array(p.count * 3);
    const sand = new THREE.Color(0xe6d6a8);
    const sandDeep = new THREE.Color(0x6f7f95);
    const rock = new THREE.Color(0x5d7184);
    const rockDeep = new THREE.Color(0x1b2638);
    const snow = new THREE.Color(0xf2fbff);
    const c = new THREE.Color();
    // 每個三角形一隻色（flat）
    for (let t = 0; t < p.count; t += 3) {
      const y = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3;
      const ny = (n.getY(t) + n.getY(t + 1) + n.getY(t + 2)) / 3;
      const deep = sm(-14, -105, y);
      const steep = sm(0.85, 0.55, ny);
      c.copy(sand).lerp(sandDeep, deep);
      c.lerp(rock.clone().lerp(rockDeep, deep), steep);
      if (ny > 0.9 && y > -20 && r() < 0.18) c.lerp(snow, 0.6);
      const jit = 0.9 + r() * 0.18;
      c.multiplyScalar(jit);
      for (let k = 0; k < 3; k++) c.toArray(col, (t + k) * 3);
    }
    floorGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    floorGeo.deleteAttribute('uv');
  }
  // ✨ 海底光紋（caustics）：淺水先有，越深越淡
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
          vec2 q = vCW.xz * 0.32;
          float c1 = sin(q.x * 1.7 + uCT * 1.1 + sin(q.y * 1.3 + uCT * 0.7)) * sin(q.y * 1.5 - uCT * 0.9 + sin(q.x * 1.1 - uCT * 0.5));
          float k = pow(max(0.0, c1), 4.0) * 1.6;
          float shallow = smoothstep(-70.0, -14.0, vCW.y);
          gl_FragColor.rgb += vec3(0.35, 0.85, 1.0) * k * shallow * 0.45;
        }
        #include <fog_fragment>`);
  };
  floorMat.customProgramCacheKey = () => 'kdCaustic';
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.matrixAutoUpdate = false;
  group.add(floor);

  // ================= 🧊 冰面（由下面望上去）+ 潛水洞 =================
  const iceTex = iceUnderTexture();
  iceTex.repeat.set(W / 14, L / 14);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshBasicMaterial({ map: iceTex, color: 0xbfefff }));
  ceil.rotation.x = PI / 2;
  ceil.position.set(0, 0, zC);
  group.add(ceil);
  // 洞口：好光嘅圓 + 冰邊（一嚿嚿）
  B.geo('glow', new THREE.CircleGeometry(HOLE_R, 24), 0, -0.04, 0, [2.6, 3.0, 3.1], { rx: PI / 2 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    const s = 0.5 + r() * 0.5;
    B.geo('ice', new THREE.DodecahedronGeometry(s, 0), Math.cos(a) * (HOLE_R + 0.3), -0.25 - r() * 0.3, Math.sin(a) * (HOLE_R + 0.3), 0xe6f9ff, { sy: 0.6 });
  }
  // 冰面垂落嚟嘅冰柱（淺水區）
  for (let i = 0; i < (mobile ? 50 : 90); i++) {
    const x = r.range(-48, 48);
    const z = r.range(-150, 28);
    if (Math.hypot(x, z) < 5) continue;
    const len = 0.6 + r() * 2.8;
    B.geo('ice', new THREE.ConeGeometry(0.25 + r() * 0.35, len, 5), x, -len / 2, z, 0xd6f4ff, { rx: PI });
  }

  // ================= ☀️ 光柱（由冰洞／裂縫射落嚟）=================
  let shafts;
  {
    const list = [];
    const shaft = (x, z, len, w0, w1, tilt, seed) => {
      for (const ry of [0, PI / 2]) {
        const g = new THREE.PlaneGeometry(1, 1, 1, 1);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const top = p.getY(i) > 0;
          p.setX(i, p.getX(i) * (top ? w0 : w1));
          p.setY(i, top ? 0 : -len);
        }
        g.rotateZ(tilt);
        g.rotateY(ry + seed);
        g.translate(x, -0.1, z);
        g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(p.count).fill(seed), 1));
        list.push(g);
      }
    };
    shaft(0, 0, 34, 4.2, 10, 0.08, 0.3);
    shaft(0.5, -0.5, 26, 2.2, 6, -0.05, 1.7);
    for (let i = 0; i < (mobile ? 6 : 10); i++) shaft(r.range(-38, 38), r.range(-70, 24), 22 + r() * 18, 1.2 + r() * 1.6, 4 + r() * 5, (r() - 0.5) * 0.3, r() * 6);
    const geo = mergeGeometries(list);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uK: { value: 1 } },
      vertexShader: 'attribute float seed; varying vec2 vUv; varying float vSeed; void main(){ vUv = uv; vSeed = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `uniform float uTime; uniform float uK; varying vec2 vUv; varying float vSeed;
        void main() {
          float edge = sin(vUv.x * 3.14159);
          float fall = pow(vUv.y, 1.7);
          float sh = 0.65 + 0.35 * sin(uTime * 0.7 + vSeed * 5.0 + vUv.x * 6.0 - vUv.y * 2.0);
          float a = edge * edge * fall * sh * uK;
          gl_FragColor = vec4(vec3(0.5, 0.92, 1.0) * a * 0.42, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
    });
    shafts = new THREE.Mesh(geo, mat);
    shafts.frustumCulled = false;
    shafts.renderOrder = 5;
    group.add(shafts);
  }

  // 🛷 秘密洞位置（先定好：石／珊瑚／海草唔好生喺入面）
  const CAVE = { x: 17, z: -212, r: 5.6 };
  const clear = (x, z, pad = 2) => Math.hypot(x - CAVE.x, z - CAVE.z) > CAVE.r + pad && Math.hypot(x, z) > 7;

  // ================= 🪨 石 =================
  const rockCol = (y) => new THREE.Color(0x7d90a6).lerp(new THREE.Color(0x26324a), sm(-16, -100, y)).getHex();
  const addRock = (x, z, s, { sink = 0.35, col = true, snow = false } = {}) => {
    const y = floorY(x, z) + s * (1 - sink);
    B.geo('paint', new THREE.DodecahedronGeometry(s, 0), x, y, z, rockCol(y), { ry: r() * PI, sy: 0.6 + r() * 0.5, rx: r() * 0.4 });
    if (snow) B.geo('snow', new THREE.DodecahedronGeometry(s * 0.7, 0), x, y + s * 0.35, z, 0xffffff, { sy: 0.35 });
    if (col && s > 1.6) colliders.push({ x, z, r: s * 0.85, y0: y - s, y1: y + s * 0.7 });
  };
  for (let i = 0; i < (mobile ? 110 : 170); i++) {
    const z = r.range(-222, 26);
    const hw = Math.min(50, halfW(z));
    const edge = r() < 0.55;
    const x = edge ? (r() < 0.5 ? -1 : 1) * r.range(hw - 8, hw + 2) : r.range(-hw, hw);
    if (!clear(x, z, 2.5) || Math.hypot(x, z) < 8) continue;
    addRock(x, z, 0.6 + r() * (edge ? 3.6 : 1.8), { snow: z > -40 && r() < 0.3 });
  }

  // ================= 🍬 拐杖糖珊瑚 =================
  const RED = 0xff2a3a;
  const WHITE = 0xfff4f4;
  const GREEN = 0x1fbf5a;
  const cane = (x, y, z, h, ry, s, cols = [RED, WHITE]) => {
    const seg = 0.3 * s;
    let i = 0;
    const ca = Math.cos(ry);
    const sa = Math.sin(ry);
    for (let t = 0; t < h; t += seg, i++) B.geo('paint', new THREE.BoxGeometry(0.26 * s, seg, 0.26 * s), x, y + t + seg / 2, z, cols[i % 2], { ry });
    const R = 0.42 * s;
    for (let k = 1; k <= 6; k++, i++) {
      const a = (k / 6) * PI;
      const u = R - R * Math.cos(a);
      const v = R * Math.sin(a);
      B.geo('paint', new THREE.BoxGeometry(0.26 * s, 0.26 * s, 0.26 * s), x + ca * u, y + h + v, z - sa * u, cols[i % 2], { ry, rz: a });
    }
  };
  const candyCoral = (x, z, s = 1) => {
    const y = floorY(x, z) - 0.2;
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) cane(x + r.range(-0.8, 0.8) * s, y, z + r.range(-0.8, 0.8) * s, (1.2 + r() * 2.4) * s, r() * PI * 2, s, r() < 0.25 ? [GREEN, WHITE] : [RED, WHITE]);
  };
  // ❄️ 冰晶珊瑚（尖嘅一叢，頂發光）
  const crystalCoral = (x, z, s = 1, glowCol = [0.5, 1.9, 2.6]) => {
    const y = floorY(x, z) - 0.2;
    const n = 3 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const len = (1 + r() * 2.6) * s;
      const tx = (r() - 0.5) * 0.9;
      const tz = (r() - 0.5) * 0.9;
      const ox = x + r.range(-0.6, 0.6) * s;
      const oz = z + r.range(-0.6, 0.6) * s;
      B.geo('ice', new THREE.CylinderGeometry(0.08 * s, 0.32 * s, len, 6), ox + Math.sin(tz) * len * 0.5, y + len / 2, oz - Math.sin(tx) * len * 0.5, 0xbfeeff, { rx: tx, rz: tz });
      if (r() < 0.6) B.geo('glow', new THREE.OctahedronGeometry(0.16 * s, 0), ox + Math.sin(tz) * len, y + len, oz - Math.sin(tx) * len, glowCol);
    }
  };
  // 🎄 聖誕波（半埋喺沙度）
  const ORN = [[2.4, 0.3, 0.35], [0.35, 2.2, 0.6], [2.5, 1.9, 0.4], [0.5, 1.2, 2.6], [2.1, 0.4, 2.2]];
  const ornament = (x, z, s = 0.35) => B.geo('glow', new THREE.IcosahedronGeometry(s, 1), x, floorY(x, z) + s * 0.4, z, r.pick(ORN).map((v) => v * 0.6));
  // 🌸 腦珊瑚（紅 / 綠圓嚿）
  const blob = (x, z, s) => B.geo('paint', new THREE.IcosahedronGeometry(s, 1), x, floorY(x, z) + s * 0.3, z, r.pick([0xe53950, 0x2fae66, 0xf06292, 0xffb74d]), { sy: 0.7 });
  // ⭐ 海星
  const star = (x, z) => {
    const y = floorY(x, z) + 0.06;
    const ry = r() * PI;
    const c = r.pick([0xffc23c, 0xff7043, 0xff4d6d]);
    for (let k = 0; k < 5; k++) {
      const a = ry + (k / 5) * PI * 2;
      B.geo('paint', new THREE.BoxGeometry(0.5, 0.08, 0.16), x + Math.cos(a) * 0.22, y, z - Math.sin(a) * 0.22, c, { ry: a });
    }
  };
  for (let i = 0; i < (mobile ? 30 : 46); i++) {
    const z = r.range(-80, 22);
    const x = r.range(-44, 44);
    if (!clear(x, z)) continue;
    candyCoral(x, z, 0.8 + r() * 0.8);
  }
  for (let i = 0; i < (mobile ? 40 : 64); i++) {
    const z = r.range(-220, 20);
    const hw = Math.min(46, halfW(z) + (z < -80 ? 18 : 0));
    const x = r.range(-hw, hw);
    if (!clear(x, z)) continue;
    crystalCoral(x, z, 0.7 + r() * (z < -80 ? 1.4 : 0.9), z < -150 ? [1.3, 0.6, 2.6] : [0.5, 1.9, 2.6]);
  }
  for (let i = 0; i < (mobile ? 40 : 70); i++) {
    const z = r.range(-120, 24);
    const x = r.range(-46, 46);
    if (!clear(x, z, 1)) continue;
    if (r() < 0.4) ornament(x, z, 0.2 + r() * 0.3);
    else if (r() < 0.6) blob(x, z, 0.4 + r() * 0.8);
    else star(x, z);
  }

  // ✨ 深海發光生物（Trench + Abyss 好黑，靠佢哋發光）：管蟲 + 發光海葵
  const TUBE = [[0.4, 2.2, 2.6], [1.6, 0.5, 2.6], [0.5, 2.6, 1.4], [2.6, 0.6, 1.6]];
  for (let i = 0; i < (mobile ? 40 : 70); i++) {
    const z = r.range(-220, -85);
    const hw = halfW(z) - 2;
    const x = r.range(-hw, hw);
    if (!clear(x, z, 1)) continue;
    const y = floorY(x, z) - 0.1;
    const c = r.pick(TUBE);
    const n = 3 + Math.floor(r() * 5);
    for (let k = 0; k < n; k++) {
      const ox = x + r.range(-0.7, 0.7);
      const oz = z + r.range(-0.7, 0.7);
      const h = 0.5 + r() * 1.6;
      B.geo('paint', new THREE.CylinderGeometry(0.07, 0.1, h, 5), ox, y + h / 2, oz, 0x2a3550);
      B.geo('glow', new THREE.SphereGeometry(0.13, 6, 4), ox, y + h + 0.05, oz, c);
    }
  }

  // ================= 🚢 沉船（Candy Reef）=================
  {
    const sx = -27;
    const sz = -52;
    const y = floorY(sx, sz) - 0.6;
    const tilt = 0.22;
    for (let i = 0; i < 9; i++) {
      const z = sz - 6 + i * 1.5;
      const wdt = 2.2 - Math.abs(i - 4) * 0.22;
      for (const s of [-1, 1]) B.geo('wood', new THREE.BoxGeometry(0.3, 2.2, 1.45), sx + s * wdt * Math.cos(tilt), y + 1.1 + s * wdt * Math.sin(tilt), z, i % 3 === 1 ? 0x6b4a33 : 0x8a6247, { rz: tilt + s * 0.2 });
      B.geo('wood', new THREE.BoxGeometry(wdt * 2, 0.3, 1.45), sx, y + 0.1, z, 0x5e4330, { rz: tilt });
    }
    B.geo('wood', new THREE.CylinderGeometry(0.22, 0.28, 8, 6), sx + 1.8, y + 4.6, sz, 0x6b4a33, { rz: tilt + 0.35 });
    B.geo('paint', new THREE.BoxGeometry(0.1, 2.6, 3.2), sx + 2.6, y + 6.6, sz - 0.3, 0xe8e0d0, { rz: tilt + 0.35, ry: 0.3 });
    colliders.push({ x: sx, z: sz, r: 3.6, y0: y - 1, y1: y + 2.8 });
    // 船入面散出嚟嘅金幣 + 燈籠
    for (let i = 0; i < 14; i++) B.geo('glow', new THREE.CylinderGeometry(0.16, 0.16, 0.05, 8), sx + r.range(-3, 4), floorY(sx + 2, sz) + 0.05, sz + r.range(-5, 5), [2.2, 1.7, 0.4]);
  }

  // ================= 🎄 沉咗嘅聖誕樹（Candy Reef）=================
  {
    const tx = 22;
    const tz = -44;
    const y0 = floorY(tx, tz) - 0.3;
    const tilt = 0.5;
    const ax = Math.sin(tilt);
    const ay = Math.cos(tilt);
    B.geo('wood', new THREE.BoxGeometry(0.5, 1.6, 0.5), tx + ax * 0.8, y0 + ay * 0.8, tz, 0x6b4a33, { rz: -tilt });
    const tiers = [[2.6, 2.4, 1.6], [2.0, 2.2, 3.2], [1.4, 2.0, 4.6], [0.8, 1.6, 5.8]];
    for (const [rad, h, d] of tiers) {
      B.geo('paint', new THREE.ConeGeometry(rad, h, 7), tx + ax * d, y0 + ay * d, tz, 0x1d5a40, { rz: -tilt });
      for (let k = 0; k < 6; k++) {
        const a = r() * PI * 2;
        const dd = d - h * 0.3 + r() * h * 0.4;
        const rr = rad * (0.9 - (dd - d + h * 0.3) / h * 0.6);
        B.geo('glow', new THREE.IcosahedronGeometry(0.16, 0), tx + ax * dd + Math.cos(a) * rr * ay, y0 + ay * dd - Math.cos(a) * rr * ax, tz + Math.sin(a) * rr, r.pick(ORN));
      }
    }
    B.geo('glow', new THREE.OctahedronGeometry(0.55, 0), tx + ax * 7, y0 + ay * 7, tz, [3, 2.4, 0.6]);
    colliders.push({ x: tx + 1.5, z: tz, r: 2.2, y0: y0 - 1, y1: y0 + 6 });
  }

  // ================= 🫧 氣泡泉（補 air）=================
  const vents = [];
  for (const [x, z] of [[-14, -58], [16, -110], [-8, -158], [-12, -202]]) {
    const y = floorY(x, z);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2;
      B.geo('paint', new THREE.DodecahedronGeometry(0.9 + r() * 0.5, 0), x + Math.cos(a) * 1.4, y + 0.3, z + Math.sin(a) * 1.4, rockCol(y), { sy: 0.7 });
    }
    B.geo('glow', new THREE.CylinderGeometry(0.9, 1.1, 0.2, 10), x, y + 0.55, z, [0.4, 2.2, 2.6]);
    vents.push({ x, y, z, r: 2.6 });
  }

  // ================= 🛷🗝️ 秘密：沉咗嘅雪橇 + Secret Christmas Key（The Abyss 一圈冰柱入面）=================
  const caveY = floorY(CAVE.x, CAVE.z);
  CAVE.y = caveY;
  {
    // 13 條冰柱圍一圈，淨係留一條 ~1.6 米嘅裂縫（向 -x = 深坑中間）
    const N = 13;
    const gapA = PI;
    const gapHalf = 0.44;
    for (let i = 0; i < N; i++) {
      const a = gapA + gapHalf + (i / (N - 1)) * (PI * 2 - gapHalf * 2);
      const x = CAVE.x + Math.cos(a) * CAVE.r;
      const z = CAVE.z + Math.sin(a) * CAVE.r;
      const h = 12 + r() * 3;
      const y = floorY(x, z) - 0.5;
      B.geo('paint', new THREE.CylinderGeometry(1.3, 1.6, h, 6), x, y + h / 2, z, 0x1f2a40, { ry: r() });
      B.geo('ice', new THREE.CylinderGeometry(0.5, 1.0, h * 0.8, 6), x + Math.cos(a) * 0.7, y + h * 0.45, z + Math.sin(a) * 0.7, 0x9fd8ff, { rx: (r() - 0.5) * 0.2 });
      colliders.push({ x, z, r: 1.5, y0: y - 1, y1: y + h });
    }
    // 蓋（冰 + 石）
    const roofY = caveY + 11;
    B.geo('paint', new THREE.CylinderGeometry(CAVE.r + 1.8, CAVE.r + 1.2, 2.6, 13), CAVE.x, roofY + 1.3, CAVE.z, 0x1a2338);
    B.geo('ice', new THREE.ConeGeometry(CAVE.r + 1.4, 4, 13), CAVE.x, roofY + 4.4, CAVE.z, 0x8fd0ff);
    roofs.push({ x: CAVE.x, z: CAVE.z, r: CAVE.r + 1.6, y: roofY });
    // 裂縫：紅光（由入面透出嚟）
    const cx = CAVE.x - CAVE.r;
    const cz = CAVE.z;
    CAVE.crackX = cx;
    CAVE.crackZ = cz;
    for (let k = 0; k < 7; k++) B.geo('glow', new THREE.BoxGeometry(0.12, 1.2 + r() * 1.2, 0.12), cx + 0.3, caveY + 1 + k * 1.3, cz + (r() - 0.5) * 1.4, [2.6, 0.35, 0.35], { rz: (r() - 0.5) * 0.6 });
    // 🛷 雪橇（斜咗、半埋）
    const sy = caveY + 0.2;
    const sx = CAVE.x + 1.2;
    const sz = CAVE.z;
    const rot = { rz: 0.15, ry: 0.3 };
    B.geo('paint', new THREE.BoxGeometry(2.0, 1.1, 3.4), sx, sy + 1.0, sz, 0xb3122a, rot);
    B.geo('paint', new THREE.BoxGeometry(2.1, 0.25, 3.5), sx, sy + 1.6, sz, 0x7a0c1c, rot);
    B.geo('paint', new THREE.BoxGeometry(2.0, 1.4, 0.4), sx, sy + 2.0, sz + 1.4, 0xb3122a, rot);
    for (const s of [-1, 1]) {
      B.geo('glow', new THREE.BoxGeometry(0.14, 0.14, 4.2), sx + s * 0.9, sy + 0.2, sz - 0.2, [1.8, 1.4, 0.4], rot);
      B.geo('glow', new THREE.TorusGeometry(0.5, 0.07, 5, 10, PI), sx + s * 0.9, sy + 0.25, sz - 2.3, [1.8, 1.4, 0.4], { ry: PI / 2 + 0.3, rz: 0.15 });
    }
    // 散落嘅禮物 + 金鈴
    for (let k = 0; k < 6; k++) {
      const gx = CAVE.x + r.range(-3, 3);
      const gz = CAVE.z + r.range(-3, 3);
      const s = 0.4 + r() * 0.4;
      B.geo('paint', new THREE.BoxGeometry(s, s, s), gx, floorY(gx, gz) + s / 2, gz, r.pick([0x2e7d32, 0x1565c0, 0x6a1b9a, 0xc62828]), { ry: r() * PI });
    }
    // 寶箱（開咗蓋）
    const chX = CAVE.x - 1.6;
    const chZ = CAVE.z + 0.4;
    const chY = floorY(chX, chZ);
    B.geo('wood', new THREE.BoxGeometry(1.3, 0.8, 0.9), chX, chY + 0.4, chZ, 0x7b4a28);
    B.geo('glow', new THREE.BoxGeometry(1.34, 0.12, 0.94), chX, chY + 0.55, chZ, [1.9, 1.4, 0.4]);
    B.geo('wood', new THREE.BoxGeometry(1.3, 0.12, 0.9), chX, chY + 1.1, chZ + 0.55, 0x8b5a30, { rx: -1.1 });
    B.geo('glow', new THREE.BoxGeometry(1.1, 0.1, 0.7), chX, chY + 0.82, chZ, [2.6, 2.0, 0.5]); // 箱入面發金光
    CAVE.chest = { x: chX, y: chY + 1.0, z: chZ };
  }

  // ================= 合併靜態嘢 =================
  B.build(group);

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
    // 細細棵聖誕樹喺匙柄頂
    const tree = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.0, 0.6), toneMapped: false }));
    tree.position.y = 1.0;
    key.add(bow, shaft, t1, t2, g1, tree);
    key.position.set(CAVE.chest.x, CAVE.chest.y + 0.7, CAVE.chest.z);
    key.scale.setScalar(1.3);
    group.add(key);
  }

  // ================= 🌿 海草（InstancedMesh，shader 搖）+ 掛喺上面嘅聖誕波 =================
  const kelpMat = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }));
  const kelpGlow = addSway(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const kelpGeo = (() => {
    const parts = [];
    const glowParts = [];
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const w = 0.32 - i * 0.025;
      const c = new THREE.Color(0x1e7a43).lerp(new THREE.Color(0x58c76a), i / segs).getHex();
      parts.push(bxg(w, 0.95, w * 0.55, Math.sin(i * 0.9) * 0.06, i * 0.95 + 0.47, 0, c));
      // 葉（左右一塊塊）
      const s = i % 2 ? 1 : -1;
      parts.push(bxg(0.55, 0.12, 0.08, s * 0.32, i * 0.95 + 0.6, 0, c, { rz: s * 0.5 }));
    }
    // 聖誕波（紅 / 金 / 藍）
    glowParts.push(bxg(0.22, 0.22, 0.22, 0.3, 2.4, 0, [2.4, 0.35, 0.35], { ry: 0.7, rx: 0.7 }));
    glowParts.push(bxg(0.2, 0.2, 0.2, -0.3, 4.3, 0, [2.5, 1.9, 0.4], { ry: 0.7, rx: 0.7 }));
    glowParts.push(bxg(0.18, 0.18, 0.18, 0.25, 6.1, 0, [0.5, 1.3, 2.6], { ry: 0.7, rx: 0.7 }));
    const a = mergeGeometries(parts);
    const b = mergeGeometries(glowParts);
    const g = mergeGeometries([a, b], true); // 兩個 group → 兩隻物料
    return g;
  })();
  const kelpSpots = [];
  for (let i = 0; i < (mobile ? 22 : 36); i++) {
    // 一叢叢
    const cz = r.range(-150, 24);
    const hw = Math.min(46, halfW(cz) + (cz < -80 ? 14 : 0));
    const cx = r.range(-hw, hw);
    const n = 4 + Math.floor(r() * 6);
    for (let k = 0; k < n; k++) {
      const x = cx + r.range(-3, 3);
      const z = cz + r.range(-3, 3);
      if (clear(x, z, 1.5)) kelpSpots.push([x, z]);
    }
  }
  const kelp = new THREE.InstancedMesh(kelpGeo, [kelpMat, kelpGlow], kelpSpots.length);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    kelpSpots.forEach(([x, z], i) => {
      const k = 0.7 + r() * 1.0;
      p.set(x, floorY(x, z) - 0.2, z);
      q.setFromEuler(e.set(0, r() * PI * 2, 0));
      s.set(k, k * (0.8 + r() * 0.7), k);
      kelp.setMatrixAt(i, m.compose(p, q, s));
    });
    kelp.instanceMatrix.needsUpdate = true;
    kelp.computeBoundingSphere();
  }
  group.add(kelp);

  // ================= 🪼 發光水母（裝飾，InstancedMesh，自己浮）=================
  const jellyGeo = (() => {
    const dome = new THREE.SphereGeometry(0.6, 10, 6, 0, PI * 2, 0, PI / 2);
    const parts = [colored(dome, 0xffffff)];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      parts.push(bxg(0.05, 1.3, 0.05, Math.cos(a) * 0.35, -0.65, Math.sin(a) * 0.35, 0xffffff));
    }
    return mergeGeometries(parts);
  })();
  const jellyMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const JN = mobile ? 14 : 24;
  const jellies = new THREE.InstancedMesh(jellyGeo, jellyMat, JN);
  const jellyList = [];
  const JC = [[2.2, 0.5, 1.6], [0.4, 1.6, 2.4], [1.4, 0.5, 2.4], [0.5, 2.2, 1.2]];
  for (let i = 0; i < JN; i++) {
    const z = r.range(-215, 10);
    const hw = Math.min(40, halfW(z));
    const x = r.range(-hw, hw);
    const fy = floorY(x, z);
    jellyList.push({ x, z, y: r.range(fy + 3, Math.min(-3, fy + 18)), s: 0.6 + r() * 0.9, ph: r() * 10 });
    jellies.setColorAt(i, new THREE.Color(...r.pick(JC)));
  }
  jellies.frustumCulled = false;
  group.add(jellies);

  // ================= 🎁 沉咗嘅禮物（E 開：🍭）=================
  const presents = [];
  for (const [x, z] of [[6, 8], [-10, -6], [14, -18], [-22, 14], [-6, -36], [26, -62], [-34, -70], [8, -66], [-30, -110], [34, -140], [0, -128], [-6, -176], [-20, -214], [6, -196]]) {
    presents.push({ x, z, y: floorY(x, z) + 0.45, open: false, s: 0.8 + r() * 0.35, ry: r() * PI });
  }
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
    _m.compose(_p.set(p.x, p.y + (p.open ? -50 : 0), p.z), _q.setFromEuler(_e.set(0.12, p.ry, 0.08)), _s.setScalar(k));
    presentBox.setMatrixAt(i, _m);
    ribbons.setMatrixAt(i, _m);
    presentBox.instanceMatrix.needsUpdate = true;
    ribbons.instanceMatrix.needsUpdate = true;
  }
  presentBox.frustumCulled = false;
  ribbons.frustumCulled = false;
  group.add(presentBox, ribbons);

  // ================= 🍭 浮喺水入面嘅拐杖糖（游過去就攞到）=================
  const pickups = [];
  // 由洞口斜斜落去嘅一條「路」（教你向下游）+ 一叢叢
  for (let i = 0; i < 10; i++) pickups.push({ x: Math.sin(i * 0.7) * 3, y: -4 - i * 1.1, z: -2 - i * 2.4 });
  for (let c = 0; c < 9; c++) {
    const z = r.range(-205, 10);
    const hw = Math.min(40, halfW(z));
    const x = r.range(-hw, hw);
    const fy = floorY(x, z);
    const y = r.range(fy + 3, Math.min(-4, fy + 12));
    if (!clear(x, z, 3)) continue;
    for (let k = 0; k < 4; k++) pickups.push({ x: x + Math.cos(k * 1.6) * 1.6, y: y + k * 0.6, z: z + Math.sin(k * 1.6) * 1.6 });
  }
  const caneGeo = (() => {
    const parts = [];
    for (let i = 0; i < 6; i++) parts.push(bxg(0.16, 0.18, 0.16, 0, -0.5 + i * 0.18, 0, i % 2 ? [2.4, 2.4, 2.4] : [2.6, 0.25, 0.3]));
    for (let k = 1; k <= 5; k++) {
      const a = (k / 5) * PI;
      parts.push(bxg(0.16, 0.16, 0.16, 0.22 - 0.22 * Math.cos(a), 0.55 + 0.22 * Math.sin(a), 0, k % 2 ? [2.4, 2.4, 2.4] : [2.6, 0.25, 0.3], { rz: a }));
    }
    return mergeGeometries(parts);
  })();
  const canes = new THREE.InstancedMesh(caneGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), pickups.length);
  canes.frustumCulled = false;
  group.add(canes);

  // ================= 🫧 泡泡 + 海雪（1 個 Points）=================
  const NB = mobile ? 160 : 280; // 鏡頭附近升上去嘅泡泡
  const NV = vents.length * (mobile ? 24 : 40); // 氣泡泉
  const NS = mobile ? 220 : 380; // 海雪（白色細點慢慢跌）
  const NP = NB + NV + NS;
  const ppos = new Float32Array(NP * 3);
  const pcol = new Float32Array(NP * 3);
  const pseed = Array.from({ length: NP }, () => [Math.random(), Math.random(), Math.random(), 0.5 + Math.random()]);
  for (let i = 0; i < NP; i++) {
    const c = i < NB ? [0.75, 1.0, 1.1] : i < NB + NV ? [0.9, 1.5, 1.7] : [0.55, 0.65, 0.7];
    pcol.set(c, i * 3);
  }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  pgeo.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
  const pts = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.16, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pts.frustumCulled = false;
  group.add(pts);

  // ---------- reset（每次落水）----------
  function reset() {
    presents.forEach((p, i) => {
      p.open = false;
      placePresent(i);
    });
    pickups.forEach((p) => (p.got = false));
  }
  reset();

  const O = {
    group, sky, shafts, floorY, colliders, roofs, presents, pickups, vents, cave: CAVE,
    key: { x: key.position.x, y: key.position.y, z: key.position.z, obj: key },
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
    // camLocal = 鏡頭本地座標；deep = 0（水面）→ 1（最深）
    update(dt, time, cam, deep) {
      swayTime.value = time;
      causticT.value = time;
      skyMat.uniforms.uTime.value = time;
      skyMat.uniforms.uDeep.value = deep;
      sky.position.copy(cam);
      shafts.material.uniforms.uTime.value = time;
      shafts.material.uniforms.uK.value = 1 - sm(0.05, 0.45, deep);
      shafts.visible = deep < 0.5;
      // 🗝️
      key.rotation.y = time * 1.6;
      key.position.y = O.key.y + Math.sin(time * 2) * 0.15;
      // 🪼
      for (let i = 0; i < JN; i++) {
        const j = jellyList[i];
        const pulse = 1 + Math.sin(time * 2.2 + j.ph) * 0.12;
        _m.compose(_p.set(j.x + Math.sin(time * 0.3 + j.ph) * 1.5, j.y + Math.sin(time * 0.7 + j.ph) * 1.2, j.z), _q.setFromEuler(_e.set(Math.sin(time * 0.5 + j.ph) * 0.2, 0, 0)), _s.set(j.s * pulse, j.s / pulse, j.s * pulse));
        jellies.setMatrixAt(i, _m);
      }
      jellies.instanceMatrix.needsUpdate = true;
      // 🍭
      pickups.forEach((p, i) => {
        const k = p.got ? 0.0001 : 1;
        _m.compose(_p.set(p.x, p.got ? -999 : p.y + Math.sin(time * 1.8 + i) * 0.2, p.z), _q.setFromEuler(_e.set(0, time * 1.5 + i, 0.3)), _s.setScalar(k));
        canes.setMatrixAt(i, _m);
      });
      canes.instanceMatrix.needsUpdate = true;
      // 🫧 粒子
      for (let i = 0; i < NP; i++) {
        const s = pseed[i];
        let x;
        let y;
        let z;
        if (i < NB) {
          // 鏡頭附近 36 米方格，向上升（世界座標 wrap → 你游過會見到佢哋向後退）
          const H = 24;
          x = cam.x + wrap(s[0] * 36 - cam.x, 36) - 18 + Math.sin(time * 1.3 + s[2] * 20) * 0.3;
          z = cam.z + wrap(s[1] * 36 - cam.z, 36) - 18;
          y = cam.y + wrap(s[2] * H + time * 1.6 * s[3] - cam.y, H) - H / 2;
        } else if (i < NB + NV) {
          const v = vents[Math.floor((i - NB) / (NV / vents.length))];
          const H = Math.min(30, -v.y - 1);
          const t = (s[2] * H + time * 2.6 * s[3]) % H;
          x = v.x + (s[0] - 0.5) * 1.4 + Math.sin(time * 3 + s[1] * 30) * 0.15 * (1 + t * 0.05);
          z = v.z + (s[1] - 0.5) * 1.4;
          y = v.y + 0.6 + t;
        } else {
          const H = 20;
          x = cam.x + wrap(s[0] * 40 - cam.x, 40) - 20 + Math.sin(time * 0.2 + s[2] * 9) * 0.8;
          z = cam.z + wrap(s[1] * 40 - cam.z, 40) - 20;
          y = cam.y + wrap(s[2] * H - time * 0.35 * s[3] - cam.y, H) - H / 2;
        }
        ppos[i * 3] = x;
        ppos[i * 3 + 1] = Math.min(-0.3, y);
        ppos[i * 3 + 2] = z;
      }
      pgeo.attributes.position.needsUpdate = true;
    },
  };
  return O;
}
