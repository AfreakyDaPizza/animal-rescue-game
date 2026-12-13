// ⚔️ GODFALL（小朋友 Issue #37）：「一個跌落凡間嘅神」—— 金色破碎神聖光環、插咗落隕石坑嘅天界斷劍、
// 白金雲石柱、浮住嘅金色符文、由天照落嚟嘅神光
// 1. 繁殖機 Lv8 Godfall：buildGodfallMachine() / animateGodfallMachine(g, time) / setGodfallFilled(g, n)
//    （同 alien.js 嘅母艦一樣：hub.js buildMachine 入面 add 落部機個 group，原點 = 部機底中間，正面 = -z）
//    部機上面中間 y 2.6–3.8 有個名牌 → 嗰度唔放實心嘢；大光環同斷劍喺後面（+z），三個祭壇喺前面（放 3 隻動物）
// 2. 地塊 Lv13 Godfall：godfallPlotPiece / buildGodfallFence / buildGodfallHalo / animateGodfallFence / animateGodfallHalo
//    （同 Futuristic 一樣用法；圍欄自己有閘口，hub.js 要收埋原本木圍欄）
// 效能：唔加燈（全部靠 emissive + bloom）；圍欄嘅柱／欄杆用 InstancedMesh；物料、形狀、貼圖共用

import * as THREE from 'three';

const TAU = Math.PI * 2;
const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...extra });
const additive = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });
const GOLD = 0xffc940;
const SUN = 0xfff1b8;

function add(group, geometry, material, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  group.add(mesh);
  return mesh;
}

// ---------- 貼圖（canvas 畫，唔使載圖）----------
function canvasTex(size, draw, { repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const TEX = {};
const rnd = (seed) => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
// 白色雲石 + 灰色／金色紋
function marbleTex() {
  return (TEX.marble ??= canvasTex(128, (ctx, n) => {
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, n, n);
    const r = rnd(11);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(${200 + r() * 40},${195 + r() * 40},${185 + r() * 40},0.35)`;
      ctx.fillRect(r() * n, r() * n, 3, 3);
    }
    for (let k = 0; k < 7; k++) {
      ctx.strokeStyle = k < 2 ? 'rgba(214,166,40,0.85)' : 'rgba(150,150,160,0.45)';
      ctx.lineWidth = k < 2 ? 1.6 : 1 + r();
      ctx.beginPath();
      let x = r() * n;
      let y = 0;
      ctx.moveTo(x, y);
      while (y < n) {
        x += (r() - 0.5) * 22;
        y += 8 + r() * 10;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, { repeat: true }));
}
// 太陽光芒（中間空心，光環後面用）
function raysTex() {
  return (TEX.rays ??= canvasTex(256, (ctx, n) => {
    const h = n / 2;
    ctx.translate(h, h);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU;
      const len = h * (i % 2 ? 0.7 : 0.98);
      const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      g.addColorStop(0.42, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.85)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      const w = i % 2 ? 0.035 : 0.06;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len);
      ctx.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len);
      ctx.closePath();
      ctx.fill();
    }
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 0.6);
    glow.addColorStop(0, 'rgba(255,255,255,0.0)');
    glow.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-h, -h, n, n);
  }));
}
// 柔光點
function glowTex() {
  return (TEX.glow ??= canvasTex(64, (ctx, n) => {
    const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
  }));
}
// 神聖符文（6 款，自己作嘅字）
function drawGlyph(ctx, cx, cy, s, seed) {
  const r = rnd(seed * 97 + 13);
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx, cy + s); // 主幹
  const branches = 2 + Math.floor(r() * 3);
  for (let b = 0; b < branches; b++) {
    const y = cy - s + (b + 0.5) * ((2 * s) / branches);
    const dir = r() < 0.5 ? -1 : 1;
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + dir * s * (0.45 + r() * 0.35), y + (r() - 0.5) * s * 0.8);
  }
  ctx.stroke();
  if (r() < 0.6) {
    ctx.beginPath();
    ctx.arc(cx, cy - s * (r() < 0.5 ? 0.55 : -0.55), s * 0.22, 0, TAU);
    ctx.stroke();
  }
  if (r() < 0.5) {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.5, cy + s * 0.7);
    ctx.lineTo(cx + s * 0.5, cy + s * 0.7);
    ctx.stroke();
  }
}
// ⚡ Issue #39（小朋友：「its actually the max upgrades look making it laggy」）：6 個符文砌埋一張圖（6 × 1 格），
// 繁殖機嘅 18 粒符文 Sprite（每粒一次 draw call，5 部機 = 90 次）→ 兩舊 Points（光環一舊、上升一舊），位置喺 GPU 跟時間計
function runeAtlas() {
  return (TEX.runeAtlas ??= (() => {
    const n = 64;
    const c = document.createElement('canvas');
    c.width = n * 6;
    c.height = n;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#fff';
    ctx.lineCap = 'round';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) drawGlyph(ctx, n * i + n / 2, n / 2, n * 0.32, i + 1);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })());
}
const _buf = new THREE.Vector2();
// mode 0 = 圍住光環轉（光環本地 XY 平面）；1 = 沿光柱升上天；樣子、速度同以前嘅 Sprite 一樣
function runePoints(count, mode, glyphOffset) {
  const geo = new THREE.BufferGeometry();
  const k = new Float32Array(count);
  const glyph = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    k[i] = i;
    glyph[i] = (i + glyphOffset) % 6;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aK', new THREE.BufferAttribute(k, 1));
  geo.setAttribute('aGlyph', new THREE.BufferAttribute(glyph, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uHalfH: { value: 360 }, uMap: { value: null }, uColor: { value: new THREE.Color(2.0, 1.5, 0.5) } }]),
    defines: { MODE: mode, COUNT: `${count}.0` },
    vertexShader: `
      attribute float aK; attribute float aGlyph;
      uniform float uTime; uniform float uHalfH;
      varying float vGlyph; varying float vAlpha;
      #include <fog_pars_vertex>
      void main() {
        float t = uTime; vec3 p; float size; vAlpha = 1.0; vGlyph = aGlyph;
        #if MODE == 0
          float a = t * 0.25 + aK / COUNT * 6.28318530718;
          float rr = 2.55 + sin(t * 1.5 + aK) * 0.06;
          p = vec3(cos(a) * rr, sin(a) * rr, 0.05);
          size = 0.42;
          vAlpha = 0.75 + 0.25 * sin(t * 2.0 + aK);
        #else
          float u = fract(t * 0.12 + aK / COUNT);
          float b = aK * 2.4 + t * 0.6;
          p = vec3(cos(b) * 0.75, 4.0 + u * 9.0, sin(b) * 0.75);
          size = 0.5 * sin(3.14159265 * u) + 0.05;
        #endif
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = size * projectionMatrix[1][1] * uHalfH / max(0.05, -mvPosition.z);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform vec3 uColor;
      varying float vGlyph; varying float vAlpha;
      #include <fog_pars_fragment>
      void main() {
        vec2 uv = vec2((vGlyph + gl_PointCoord.x) / 6.0, 1.0 - gl_PointCoord.y);
        vec4 tex = texture2D(uMap, uv);
        gl_FragColor = vec4(uColor * tex.rgb, tex.a * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
  });
  mat.uniforms.uMap.value = runeAtlas();
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; // 位置喺 shader 計
  pts.onBeforeRender = (renderer) => (mat.uniforms.uHalfH.value = renderer.getDrawingBufferSize(_buf).y * 0.5);
  return pts;
}

// 地塊地上嘅大神聖法陣（PlaneGeometry 2r × 2r 用）
function sigilTex() {
  return (TEX.sigil ??= canvasTex(512, (ctx, n) => {
    const h = n / 2;
    ctx.translate(h, h);
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 6;
    const ring = (f, w) => {
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(0, 0, h * f, 0, TAU);
      ctx.stroke();
    };
    ring(0.95, 5);
    ring(0.9, 2);
    ring(0.76, 2);
    ring(0.71, 4);
    // 外圈符文
    ctx.lineWidth = 3;
    for (let i = 0; i < 28; i++) {
      ctx.save();
      ctx.rotate((i / 28) * TAU);
      drawGlyph(ctx, 0, -h * 0.832, h * 0.045, i % 6 + 1);
      ctx.restore();
    }
    // 中間：八角星（兩個四方疊住）
    ctx.lineWidth = 3;
    for (const rot of [0, Math.PI / 4]) {
      ctx.save();
      ctx.rotate(rot);
      ctx.strokeRect(-h * 0.36, -h * 0.36, h * 0.72, h * 0.72);
      ctx.restore();
    }
    ring(0.2, 3);
    // 光芒
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.rotate((i / 16) * TAU);
      ctx.beginPath();
      ctx.moveTo(-h * 0.018, -h * 0.22);
      ctx.lineTo(0, -h * (i % 2 ? 0.44 : 0.62));
      ctx.lineTo(h * 0.018, -h * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }));
}

// ---------- 共用物料 ----------
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const marble = M(0xffffff, { map: marbleTex(), roughness: 0.35, metalness: 0.05 });
  MATS = {
    marble,
    gold: M(0xffc93c, { metalness: 0.35, roughness: 0.3, emissive: 0xb06f00, emissiveIntensity: 0.55 }),
    goldGlow: M(0xffe082, { emissive: 0xffb300, emissiveIntensity: 1.25, roughness: 0.3 }),
    whiteGlow: M(0xffffff, { emissive: 0xfff3d6, emissiveIntensity: 1.3, roughness: 0.2 }),
    blade: M(0xf2f5ff, { metalness: 0.85, roughness: 0.18, emissive: 0x9fb8ff, emissiveIntensity: 0.22 }),
    grip: M(0x4e342e, { roughness: 0.7 }),
    rock: M(0x5b4a3a, { roughness: 0.95, flatShading: true }),
    rockDark: M(0x3a2f26, { roughness: 1, flatShading: true }),
    crack: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.55, 0.45) }), // >1 → bloom
    beam: additive(SUN, 0.1),
    beamCore: additive(0xffe9a8, 0.16),
    groundGlow: additive(GOLD, 0.35, { map: glowTex() }),
    rays: new THREE.MeshBasicMaterial({ map: raysTex(), color: new THREE.Color(1.5, 1.0, 0.3), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    motes: new THREE.PointsMaterial({ map: glowTex(), color: new THREE.Color(1.8, 1.4, 0.6), size: 0.22, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  return MATS;
}

// 細細粒金光點（Points），由上面慢慢跌落嚟
function fallingMotes(n, radius, top, bottom, mat) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, () => [Math.random() * TAU, Math.sqrt(Math.random()) * radius, Math.random(), 0.6 + Math.random() * 0.8]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData = { seeds, top, bottom };
  return pts;
}
function animateMotes(pts, time, speed = 0.12) {
  const { seeds, top, bottom } = pts.userData;
  const pos = pts.geometry.attributes.position.array;
  seeds.forEach(([a, r, p, sp], i) => {
    const u = (p + time * speed * sp) % 1;
    pos[i * 3] = Math.cos(a + u * 2) * r;
    pos[i * 3 + 1] = top - u * (top - bottom);
    pos[i * 3 + 2] = Math.sin(a + u * 2) * r;
  });
  pts.geometry.attributes.position.needsUpdate = true;
}

// ---------- 天界斷劍（劍尖向下；原點 = 地面，劍身由 y = -0.8 去到 guardY）----------
function bladeGeo(y0, y1, w0, w1, tip) {
  const s = new THREE.Shape();
  if (tip) {
    s.moveTo(0, y0);
    s.lineTo(w0, y0 + 0.5);
  } else {
    s.moveTo(-w0 * 0.9, y0 - 0.02); // 爛口（由左去右）
    s.lineTo(-w0 * 0.3, y0 + 0.05);
    s.lineTo(w0 * 0.2, y0 - 0.06);
    s.lineTo(w0 * 0.9, y0);
  }
  s.lineTo(w1, y1);
  s.lineTo(-w1, y1);
  if (tip) s.lineTo(-w0, y0 + 0.5);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 1 });
  g.translate(0, 0, -0.035);
  return g;
}
function buildSword(scale = 1, { broken = true } = {}) {
  const m = mats();
  const sword = new THREE.Group();
  const guardY = 4.0;
  const breakY = 2.25;
  const parts = { shards: [] };
  let hilt = sword;
  if (broken) {
    // 斷開兩截：下截插喺地，上截（連劍柄）浮喺上面少少，中間一道金光裂縫 + 碎片
    add(sword, bladeGeo(-0.8, breakY, 0.26, 0.24, true), m.blade, 0, 0, 0);
    const upper = new THREE.Group();
    sword.add(upper);
    add(upper, bladeGeo(breakY + 0.16, guardY, 0.24, 0.21, false), m.blade, 0, 0, 0);
    add(upper, new THREE.BoxGeometry(0.06, guardY - breakY - 0.35, 0.2), m.goldGlow, 0, (guardY + breakY + 0.35) / 2, 0, false); // 血槽（金光）
    parts.upper = upper;
    add(sword, new THREE.BoxGeometry(0.06, breakY - 0.1, 0.2), m.goldGlow, 0, breakY / 2 + 0.05, 0, false);
    const crack = add(sword, new THREE.BoxGeometry(0.5, 0.05, 0.2), m.crack, 0, breakY + 0.08, 0, false);
    parts.crack = crack;
    const shardGeo = new THREE.TetrahedronGeometry(0.09);
    for (let k = 0; k < 4; k++) parts.shards.push(add(sword, shardGeo, m.blade, 0, breakY, 0, false));
    hilt = upper;
  } else {
    add(sword, bladeGeo(-0.8, guardY, 0.26, 0.21, true), m.blade, 0, 0, 0);
    add(sword, new THREE.BoxGeometry(0.06, guardY - 0.2, 0.2), m.goldGlow, 0, guardY / 2, 0, false);
  }
  // 護手：金色，兩邊翹起好似翼
  add(hilt, new THREE.BoxGeometry(1.25, 0.2, 0.28), m.gold, 0, guardY + 0.1, 0);
  for (const s of [-1, 1]) {
    const wing = add(hilt, new THREE.ConeGeometry(0.15, 0.7, 6), m.gold, s * 0.78, guardY + 0.3, 0);
    wing.rotation.z = -s * 0.9;
    add(hilt, new THREE.SphereGeometry(0.07, 8, 6), m.goldGlow, s * 0.66, guardY + 0.1, 0.15, false);
  }
  const gem = add(hilt, new THREE.OctahedronGeometry(0.17), m.whiteGlow, 0, guardY + 0.12, 0.13, false);
  gem.scale.set(1, 1.4, 0.6);
  // 劍柄 + 金圈 + 柄頭
  add(hilt, new THREE.CylinderGeometry(0.075, 0.085, 0.85, 8), m.grip, 0, guardY + 0.62, 0);
  for (const y of [0.35, 0.62, 0.89]) add(hilt, new THREE.TorusGeometry(0.085, 0.025, 6, 12), m.gold, 0, guardY + y, 0, false).rotation.x = Math.PI / 2;
  add(hilt, new THREE.OctahedronGeometry(0.17), m.goldGlow, 0, guardY + 1.18, 0, false).scale.y = 1.3;
  sword.scale.setScalar(scale);
  sword.userData = parts;
  return sword;
}

// ---------- 破碎神聖光環（喺 xy 平面，面向 -z / +z）----------
function buildBrokenHalo(radius, tube, { spikes = 22, gap = 0.85, fragments = 3 } = {}) {
  const m = mats();
  const halo = new THREE.Group();
  const spin = new THREE.Group(); // 成個光環慢慢擺
  halo.add(spin);
  const arc = TAU - gap;
  const main = add(spin, new THREE.TorusGeometry(radius, tube, 8, 72, arc), m.gold, 0, 0, 0, false);
  main.rotation.z = gap / 2 - Math.PI / 2; // 個缺口喺下面右少少
  main.rotation.z += 0.5;
  const inner = add(spin, new THREE.TorusGeometry(radius * 0.86, tube * 0.32, 6, 64, arc - 0.25), m.goldGlow, 0, 0, 0, false);
  inner.rotation.z = main.rotation.z + 0.12;
  // 光芒尖刺（淨係喺未斷嗰段）
  const spikeGeo = new THREE.ConeGeometry(tube * 0.9, radius * 0.24, 4);
  for (let k = 0; k < spikes; k++) {
    const a = main.rotation.z + ((k + 0.5) / spikes) * arc;
    const long = k % 2 === 0;
    const r = radius + tube + radius * (long ? 0.12 : 0.07);
    const sp = add(spin, spikeGeo, long ? m.gold : m.goldGlow, Math.cos(a) * r, Math.sin(a) * r, 0, false);
    sp.rotation.z = a - Math.PI / 2;
    sp.scale.y = long ? 1 : 0.6;
  }
  // 斷出嚟嘅碎片（浮喺缺口附近）
  const frags = [];
  for (let k = 0; k < fragments; k++) {
    const f = add(halo, new THREE.TorusGeometry(radius, tube * 0.9, 6, 8, gap / (fragments + 1.5)), m.gold, 0, 0, 0, false);
    frags.push({ f, k, a0: main.rotation.z - gap + (k + 0.8) * (gap / (fragments + 0.6)) });
  }
  // 後面嘅光芒
  const rays = add(halo, new THREE.PlaneGeometry(radius * 3.6, radius * 3.6), m.rays, 0, 0, -0.06, false);
  rays.renderOrder = 1;
  halo.userData = { spin, frags, rays, radius };
  return halo;
}
function animateBrokenHalo(halo, time) {
  const u = halo.userData;
  u.spin.rotation.z = Math.sin(time * 0.35) * 0.12;
  u.frags.forEach(({ f, k, a0 }) => {
    const drift = 0.18 + 0.08 * Math.sin(time * 1.3 + k * 2);
    const a = a0 + u.spin.rotation.z;
    f.rotation.z = a + Math.sin(time * 0.9 + k) * 0.05;
    f.position.set(Math.cos(a) * drift * u.radius * 0.6, Math.sin(a) * drift * u.radius * 0.6, Math.sin(time * 1.1 + k) * 0.08);
  });
  u.rays.rotation.z = time * 0.12;
  u.rays.material.opacity = 0.28 + 0.1 * Math.sin(time * 1.7);
}

// ---------- 雲石柱（broken = 斷咗，頂係爛口）----------
function buildPillar(group, x, z, h, { broken = false, r = 0.22 } = {}) {
  const m = mats();
  add(group, new THREE.BoxGeometry(r * 3.1, 0.22, r * 3.1), m.marble, x, 0.11, z);
  add(group, new THREE.CylinderGeometry(r * 1.25, r * 1.35, 0.16, 12), m.marble, x, 0.3, z);
  add(group, new THREE.TorusGeometry(r * 1.2, 0.035, 6, 16), m.gold, x, 0.4, z, false).rotation.x = Math.PI / 2;
  const shaftH = broken ? h : h - 0.55;
  add(group, new THREE.CylinderGeometry(r, r * 1.08, shaftH - 0.38, 12, 1), M(0xffffff, { map: marbleTex(), roughness: 0.35, flatShading: true }), x, 0.38 + (shaftH - 0.38) / 2, z);
  if (broken) {
    // 爛口：幾嚿尖石 + 一條金色裂紋光
    const top = 0.38 + (shaftH - 0.38);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4;
      const c = add(group, new THREE.ConeGeometry(r * 0.55, 0.2 + (k % 2) * 0.22, 4), m.marble, x + Math.cos(a) * r * 0.5, top + 0.08 + (k % 2) * 0.08, z + Math.sin(a) * r * 0.5);
      c.rotation.set(Math.sin(a) * 0.3, a, Math.cos(a) * 0.3);
    }
    add(group, new THREE.BoxGeometry(0.04, shaftH * 0.6, 0.04), m.crack, x + r * 0.98, 0.38 + shaftH * 0.55, z, false);
    return top + 0.35;
  }
  const capY = 0.38 + shaftH - 0.38;
  add(group, new THREE.TorusGeometry(r * 1.05, 0.045, 6, 16), m.gold, x, capY + 0.02, z, false).rotation.x = Math.PI / 2;
  add(group, new THREE.CylinderGeometry(r * 1.5, r * 1.05, 0.2, 12), m.marble, x, capY + 0.12, z);
  add(group, new THREE.BoxGeometry(r * 3.3, 0.16, r * 3.3), m.marble, x, capY + 0.3, z);
  add(group, new THREE.BoxGeometry(r * 3.4, 0.05, r * 3.4), m.gold, x, capY + 0.4, z, false);
  return capY + 0.42;
}

// ================= 1. 繁殖機 Lv8 Godfall =================
const CRATER_Z = 2.15; // 隕石坑 + 斷劍喺部機後面
export function buildGodfallMachine() {
  const m = mats();
  const g = new THREE.Group();
  // ---- 地上：發光神聖圈 ----
  const glow = add(g, new THREE.PlaneGeometry(6.2, 6.2), m.groundGlow, 0, 0.03, 0.5, false);
  glow.rotation.x = -Math.PI / 2;
  glow.renderOrder = 1;
  const sigil = add(g, new THREE.PlaneGeometry(4.6, 4.6), additive(GOLD, 0.55, { map: sigilTex() }), 0, 0.045, 0, false);
  sigil.rotation.x = -Math.PI / 2;
  sigil.renderOrder = 1;
  // ---- 後面：隕石坑 + 裂紋 + 碎石 ----
  const crater = new THREE.Group();
  crater.position.set(0, 0, CRATER_Z);
  g.add(crater);
  add(crater, new THREE.LatheGeometry([[1.8, 0], [1.6, 0.08], [1.3, 0.17], [1.05, 0.18], [0.7, 0.08], [0.35, 0.02]].map(([r, y]) => new THREE.Vector2(r, y)), 14), m.rock, 0, 0, 0);
  const hole = add(crater, new THREE.CircleGeometry(0.85, 16), m.rockDark, 0, 0.03, 0, false);
  hole.rotation.x = -Math.PI / 2;
  const pit = add(crater, new THREE.PlaneGeometry(2.4, 2.4), additive(0xffb300, 0.7, { map: glowTex() }), 0, 0.05, 0, false);
  pit.rotation.x = -Math.PI / 2;
  const cracks = [];
  const r = rnd(7);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + r() * 0.3;
    const len = 0.5 + r() * 0.9;
    // 坑邊上面一段 + 坑外面地上一段（金光裂紋）
    for (const [r0, l, y] of [[0.5, 0.9, 0.19], [1.75, len, 0.03]]) {
      const c = add(crater, new THREE.BoxGeometry(l, 0.03, 0.05), m.crack, Math.cos(a) * (r0 + l / 2), y, Math.sin(a) * (r0 + l / 2), false);
      c.rotation.y = -a;
      cracks.push(c);
    }
  }
  for (let k = 0; k < 7; k++) {
    const a = r() * TAU;
    const d = 1.6 + r() * 0.6;
    const rock = add(crater, new THREE.DodecahedronGeometry(0.12 + r() * 0.16, 0), k % 3 ? m.rock : m.marble, Math.cos(a) * d, 0.08, Math.sin(a) * d);
    rock.rotation.set(r() * 3, r() * 3, 0);
  }
  // ---- 天界斷劍（插喺坑中間，斜少少）----
  const sword = buildSword(1);
  sword.position.set(0, 0, CRATER_Z);
  sword.rotation.set(-0.1, 0, 0.09);
  g.add(sword);
  // ---- 大破碎光環（喺劍護手後面，框住部機個名牌）----
  const halo = buildBrokenHalo(1.95, 0.12);
  halo.position.set(0, 4.45, CRATER_Z + 0.15);
  g.add(halo);
  // ---- 白金雲石柱：後面兩條完整、前面兩條斷咗 ----
  const pillarTops = [];
  pillarTops.push([-2.3, buildPillar(g, -2.3, 1.75, 3.9), 1.75]);
  pillarTops.push([2.3, buildPillar(g, 2.3, 1.75, 3.9), 1.75]);
  pillarTops.push([-2.35, buildPillar(g, -2.35, -0.35, 1.7, { broken: true }), -0.35]);
  pillarTops.push([2.35, buildPillar(g, 2.35, -0.35, 2.3, { broken: true }), -0.35]);
  // 完整柱頂：金色火盆
  const flames = [];
  for (const [x, y, z] of pillarTops.slice(0, 2)) {
    add(g, new THREE.CylinderGeometry(0.3, 0.16, 0.2, 10), m.gold, x, y + 0.1, z);
    const f = add(g, new THREE.ConeGeometry(0.18, 0.55, 8), m.whiteGlow, x, y + 0.45, z, false);
    flames.push(f);
  }
  // 地上一嚿斷落嚟嘅柱
  const fallen = add(g, new THREE.CylinderGeometry(0.2, 0.22, 0.9, 12), m.marble, -2.15, 0.2, -1.25);
  fallen.rotation.set(0, 0.6, Math.PI / 2);
  // ---- 三個祭壇（放 3 隻動物）：前面半圈 ----
  const altars = [];
  for (const [ax, az] of [[-1.5, -1.3], [0, -1.95], [1.5, -1.3]]) {
    const a = new THREE.Group();
    a.position.set(ax, 0, az);
    g.add(a);
    add(a, new THREE.CylinderGeometry(0.3, 0.4, 0.5, 10), m.marble, 0, 0.25, 0);
    add(a, new THREE.CylinderGeometry(0.38, 0.38, 0.07, 10), m.gold, 0, 0.53, 0);
    const orbMat = M(0xfff3c4, { emissive: 0xffb300, emissiveIntensity: 0.35, roughness: 0.2 });
    const orb = add(a, new THREE.OctahedronGeometry(0.15), orbMat, 0, 0.95, 0, false);
    orb.scale.y = 1.5;
    const ring = add(a, new THREE.TorusGeometry(0.27, 0.025, 6, 24), m.gold, 0, 0.95, 0, false);
    const column = add(a, new THREE.CylinderGeometry(0.16, 0.26, 1.5, 12, 1, true), additive(SUN, 0.0), 0, 1.3, 0, false);
    altars.push({ orb, orbMat, ring, column });
  }
  // ---- 天降神光（由天上照落部機）----
  const beam = add(g, new THREE.CylinderGeometry(1.5, 1.0, 1, 24, 1, true), m.beam, 0, 0, 0, false);
  beam.scale.y = 26;
  beam.position.y = 1.7 + 13;
  const core = add(g, new THREE.CylinderGeometry(0.4, 0.28, 1, 16, 1, true), m.beamCore, 0, 0, 0, false);
  core.scale.y = 26;
  core.position.y = 1.7 + 13;
  // ---- 浮住嘅金色符文：一圈圍住光環轉 + 幾粒沿光柱升上天 ----
  const ringRunes = runePoints(12, 0, 0); // ⚡ Issue #39：以前 12 粒 Sprite
  halo.add(ringRunes);
  const risers = runePoints(6, 1, 3); // ⚡ 以前 6 粒 Sprite
  g.add(risers);
  // ---- 跌落嚟嘅金光點 ----
  const motes = fallingMotes(46, 1.4, 11, 0.4, m.motes);
  g.add(motes);
  g.userData = { sword, halo, ringRunes, risers, motes, beam, core, sigil, glow, cracks, pit, altars, flames, filled: 3 };
  return g;
}
// hub.js 想顯示放咗幾隻（0–3）就叫呢個：祭壇亮燈 + 光柱；唔叫就全部亮住
export function setGodfallFilled(g, n) {
  g.userData.filled = Math.max(0, Math.min(3, n | 0));
}
export function animateGodfallMachine(g, time) {
  const u = g.userData;
  // 斷劍上截浮下浮下，碎片圍住裂口轉
  const sp = u.sword.userData;
  if (sp.upper) {
    sp.upper.position.y = 0.06 + Math.sin(time * 1.4) * 0.05;
    sp.crack.material.color.setRGB(2.2 + Math.sin(time * 5) * 0.4, 1.55, 0.45);
    sp.shards.forEach((s, k) => {
      const a = time * 1.6 + (k / sp.shards.length) * TAU;
      s.position.set(Math.cos(a) * 0.42, 2.33 + Math.sin(time * 2 + k) * 0.08, Math.sin(a) * 0.3);
      s.rotation.set(time * 2 + k, time * 1.5, 0);
    });
  }
  animateBrokenHalo(u.halo, time);
  u.halo.position.y = 4.45 + Math.sin(time * 0.9) * 0.06;
  u.ringRunes.material.uniforms.uTime.value = time; // 符文位置喺 shader 計（runePoints）
  u.risers.material.uniforms.uTime.value = time;
  animateMotes(u.motes, time);
  u.beam.material.opacity = 0.035 + 0.012 * Math.sin(time * 1.6); // 5 部機排成一行，光柱疊埋會白晒 → 淡啲
  u.core.material.opacity = 0.06 + 0.02 * Math.sin(time * 2.3);
  u.sigil.rotation.z = time * 0.15;
  u.sigil.material.opacity = 0.45 + 0.15 * Math.sin(time * 2);
  u.pit.material.opacity = 0.55 + 0.2 * Math.sin(time * 3);
  u.cracks.forEach((c, k) => (c.scale.z = 0.6 + 0.8 * Math.abs(Math.sin(time * 2 - (k >> 1) * 0.7))));
  u.flames.forEach((f, k) => {
    f.scale.set(1 + Math.sin(time * 9 + k) * 0.1, 1 + Math.sin(time * 7 + k * 2) * 0.18, 1);
  });
  u.altars.forEach((a, k) => {
    const on = k < u.filled;
    a.orb.position.y = 0.95 + Math.sin(time * 2 + k) * 0.08;
    a.orb.rotation.y = time * 1.5;
    a.ring.rotation.set(Math.PI / 2 + Math.sin(time + k) * 0.5, time * 1.2 + k, 0);
    a.orbMat.emissiveIntensity = on ? 1.3 + Math.sin(time * 4 + k) * 0.3 : 0.25;
    a.column.material.opacity = on ? 0.14 + 0.05 * Math.sin(time * 3 + k) : 0;
    a.column.visible = on; // ⚡ Issue #39：透明度 0 都照畫（一次 draw call），冇動物就收埋
  });
}

// ================= 2. 地塊 Lv13 Godfall =================
// 圍欄入面嘅細裝飾（同 futurePlotPiece 一樣：piece(g, geo, mat, x, y, z)）
let PIECE = null;
export function godfallPlotPiece(piece, g, i) {
  const m = mats();
  PIECE ??= {
    stump: new THREE.CylinderGeometry(0.22, 0.26, 0.5, 10),
    base: new THREE.BoxGeometry(0.62, 0.12, 0.62),
    ring: new THREE.TorusGeometry(0.25, 0.03, 6, 18),
    gem: new THREE.OctahedronGeometry(0.15),
    bowl: new THREE.CylinderGeometry(0.22, 0.12, 0.14, 10),
    flame: new THREE.ConeGeometry(0.12, 0.36, 8),
  };
  piece(g, PIECE.base, m.marble, 0, 0.06, 0);
  if (i % 2 === 0) {
    // 斷柱仔 + 上面浮住一粒金寶石
    piece(g, PIECE.stump, m.marble, 0, 0.37, 0);
    piece(g, PIECE.ring, m.gold, 0, 0.62, 0).rotation.x = Math.PI / 2;
    piece(g, PIECE.gem, m.goldGlow, 0, 0.95, 0).scale.y = 1.6;
  } else {
    // 金色細火盆
    piece(g, PIECE.bowl, m.gold, 0, 0.19, 0);
    piece(g, PIECE.flame, m.whiteGlow, 0, 0.42, 0);
  }
}
const SWORD_Y = 5.3; // 閘口細劍：劍尖喺門楣上面少少
// gateA：閘口方向（atan2(z, x)）；gateHalf：閘口半闊（米）
export function buildGodfallFence(cx, cz, r, gateA, gateHalf) {
  const m = mats();
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  const gap = gateHalf / r;
  const arc = TAU - gap * 2;
  const ringAt = (y, tubeR, mat, rad = r) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(rad, tubeR, 6, 160, arc), mat);
    t.rotation.x = Math.PI / 2;
    t.rotation.z = gateA + gap;
    t.position.y = y;
    g.add(t);
    return t;
  };
  // 雲石底座 + 扶手 + 兩條金邊
  const baseMat = M(0xffffff, { map: marbleTex(), roughness: 0.4 });
  ringAt(0.13, 0.17, baseMat);
  ringAt(1.02, 0.09, baseMat);
  const goldBand = M(0xffd54f, { emissive: 0xffa000, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 });
  ringAt(0.93, 0.035, goldBand);
  ringAt(0.3, 0.03, goldBand);
  // 雲石欄杆柱仔（InstancedMesh，一個 draw call）
  const balGeo = new THREE.LatheGeometry([[0.0, 0], [0.09, 0], [0.09, 0.06], [0.05, 0.12], [0.07, 0.32], [0.1, 0.5], [0.06, 0.66], [0.045, 0.7], [0.08, 0.74], [0.0, 0.74]].map(([a, b]) => new THREE.Vector2(a, b)), 8);
  const nb = Math.floor((r * arc) / 0.42);
  const bal = new THREE.InstancedMesh(balGeo, baseMat, nb);
  const mx = new THREE.Matrix4();
  for (let k = 0; k < nb; k++) {
    const a = gateA + gap + ((k + 0.5) / nb) * arc;
    mx.makeTranslation(Math.cos(a) * r, 0.24, Math.sin(a) * r);
    bal.setMatrixAt(k, mx);
  }
  bal.castShadow = true;
  g.add(bal);
  // 大柱：每 ~3 米一條（InstancedMesh）+ 頂浮住細金光環
  const n = Math.round((r * arc) / 3);
  const plinth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 0.2, 0.56), baseMat, n + 1);
  const shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.19, 1.45, 10), M(0xffffff, { map: marbleTex(), roughness: 0.35, flatShading: true }), n + 1);
  const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.54, 0.16, 0.54), m.gold, n + 1);
  const gem = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13), m.goldGlow, n + 1);
  const halos = new THREE.InstancedMesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20, TAU - 0.9), m.goldGlow, n + 1); // 細破碎光環
  const posts = [];
  for (let k = 0; k <= n; k++) {
    const a = gateA + gap + (k / n) * arc;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    posts.push([x, z, a]);
    plinth.setMatrixAt(k, mx.makeTranslation(x, 0.1, z));
    shaft.setMatrixAt(k, mx.makeTranslation(x, 0.92, z));
    cap.setMatrixAt(k, mx.makeTranslation(x, 1.72, z));
    gem.setMatrixAt(k, mx.compose(new THREE.Vector3(x, 1.98, z), new THREE.Quaternion(), new THREE.Vector3(1, 1.5, 1)));
  }
  for (const im of [plinth, shaft, cap]) {
    im.castShadow = true;
    g.add(im);
  }
  g.add(gem, halos);
  // 閘口：兩條高雲石柱 + 上面一個大破碎金光環拱門 + 中間吊住一把細天界劍
  const gx = Math.cos(gateA) * r;
  const gz = Math.sin(gateA) * r;
  const side = new THREE.Vector3(-Math.sin(gateA), 0, Math.cos(gateA)); // 沿住圍欄方向
  const gate = new THREE.Group();
  gate.position.set(gx, 0, gz);
  gate.rotation.y = -gateA + Math.PI / 2; // gate 自己座標：x = 沿住圍欄，z = 向外
  g.add(gate);
  const span = gateHalf + 0.35;
  for (const s of [-1, 1]) buildPillar(gate, s * span, 0, 4.1, { r: 0.3 });
  add(gate, new THREE.BoxGeometry(span * 2 + 1.2, 0.3, 0.9), baseMat, 0, 4.25, 0);
  add(gate, new THREE.BoxGeometry(span * 2 + 1.3, 0.07, 0.95), m.gold, 0, 4.42, 0, false);
  const gateHalo = buildBrokenHalo(1.25, 0.09, { spikes: 16, gap: 0.7, fragments: 2 });
  gateHalo.position.set(0, 5.75, 0);
  gate.add(gateHalo);
  const sword = buildSword(0.42, { broken: false }); // 劍尖向下，穿過光環中間
  sword.position.set(0, SWORD_Y, 0.05);
  gate.add(sword);
  // 門口地上一道金光
  const gateGlow = add(gate, new THREE.PlaneGeometry(span * 2.4, 2.4), additive(GOLD, 0.45, { map: glowTex() }), 0, 0.05, 0, false);
  gateGlow.rotation.x = -Math.PI / 2;
  g.userData = { halos, posts, gateHalo, sword, goldBand, gem };
  return g;
}
// 地塊中間：大神聖法陣（慢慢轉）+ 兩條浮住嘅金環 + 跌落嚟嘅金光點
export function buildGodfallHalo(cx, cz, r) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  const sigil = new THREE.Mesh(new THREE.PlaneGeometry(r * 2 - 0.6, r * 2 - 0.6), additive(GOLD, 0.32, { map: sigilTex() }));
  sigil.rotation.x = -Math.PI / 2;
  sigil.position.y = 0.07;
  sigil.renderOrder = 1;
  g.add(sigil);
  const rings = [0, 1].map((k) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.75 - k * 0.2, 0.04, 6, 96, TAU - 0.6 - k * 0.5), additive(k ? SUN : GOLD, 0.6));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.3 + k * 0.15;
    g.add(ring);
    return ring;
  });
  const motes = fallingMotes(60, r - 0.8, 7, 0.2, mats().motes);
  g.add(motes);
  g.userData = { sigil, rings, motes };
  return g;
}
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const _mx = new THREE.Matrix4();
export function animateGodfallFence(g, time) {
  const u = g.userData;
  u.posts.forEach(([x, z], k) => {
    _e.set(Math.PI / 2 + Math.sin(time * 0.8 + k) * 0.25, 0, time * 0.9 + k);
    u.halos.setMatrixAt(k, _mx.compose(_v.set(x, 2.3 + Math.sin(time * 1.5 + k * 0.7) * 0.06, z), _q.setFromEuler(_e), _one));
  });
  u.halos.instanceMatrix.needsUpdate = true;
  u.goldBand.emissiveIntensity = 0.75 + Math.sin(time * 2) * 0.25;
  animateBrokenHalo(u.gateHalo, time);
  u.sword.position.y = SWORD_Y + Math.sin(time * 1.2) * 0.06;
}
export function animateGodfallHalo(g, time) {
  const u = g.userData;
  u.sigil.rotation.z = time * 0.05;
  u.sigil.material.opacity = 0.26 + 0.08 * Math.sin(time * 1.5);
  u.rings.forEach((r, k) => {
    r.rotation.z = (k ? -1 : 1) * time * 0.2;
    r.position.y = 0.3 + k * 0.15 + Math.sin(time * 1.5 + k) * 0.08;
    r.material.opacity = 0.45 + Math.sin(time * 2 + k) * 0.2;
  });
  animateMotes(u.motes, time, 0.08);
}
