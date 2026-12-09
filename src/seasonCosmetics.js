// ❄️ Seasonal Shop 外觀（Issue #25 第 2 階段）
// 🏃 Frozen Treadmill skin（小朋友：「treadmill + IQ table icy look」）：跑步機 + 學生桌變冰
//   - 每件 mesh 換做「冰版」物料（顏色推向冰藍、好光滑、霜紋、柔和冰光；本身發光嘅 LED 變冰青色），原本物料留低，閂嘅時候換返
//   - 加：頂部積雪、邊位吊冰柱、腳下霜地 + 冰晶、慢慢飄落嘅雪粉
//   - 任何等級都得：升級時 hub.js applyTier 會叫 station.onTier → 冰版物料跟住原本新顏色重新計
// 🌌 Aurora Plot skin：Safety Zoo 地面變打磨過嘅冰（淺藍、光滑、裂紋、閃粉）+ 上面幾條郁緊嘅北極光 + 幾粒浮動冰晶
//   - applyPlotSkin（升級地塊）完咗會叫 hub.plot.onSkin → 再鋪返冰；閂 = 換返原本紋理再叫 applyPlotSkin
//   - 冇 PointLight；全部自己發光 + Bloom；raycast 關咗（唔會擋任何嘢）
//
// main.js：
//   const seasonCos = createSeasonCosmetics({ scene, hub })
//   seasonCos.setFrozenTraining(on)、seasonCos.setAuroraPlot(on)（Aurora 由 hub.js applyPlotSkin 經 hub.plot.setAurora 控制）
//   seasonCos.update(dt, time, camPos, dayNight.blend)   // 每格（夜晚北極光光啲）

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { applyTier, applyPlotSkin } from './hub.js';
import { PLOT } from './hubShape.js';

const PI = Math.PI;
const ICE = new THREE.Color(0x8fd0f2); // 冰藍（唔好太白，唔係會灰灰白白）
const noRay = (o) => o.traverse((m) => (m.raycast = () => {}));

// ---------- 細工具 ----------
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// 冰裂紋（一條條分叉嘅線）
function cracks(ctx, w, h, rand, n, style, width) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  for (let i = 0; i < n; i++) {
    let x = rand() * w;
    let y = rand() * h;
    let a = rand() * PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 6 + Math.floor(rand() * 10);
    for (let k = 0; k < steps; k++) {
      a += (rand() - 0.5) * 1.1;
      x += Math.cos(a) * (6 + rand() * 14);
      y += Math.sin(a) * (6 + rand() * 14);
      ctx.lineTo(x, y);
      if (rand() < 0.18) {
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  }
}

// 霜紋（機身用：淺淺嘅羽毛狀冰花）
let frostTex = null;
function frostTexture() {
  if (frostTex) return frostTex;
  frostTex = canvasTex(256, 256, (ctx, w, h) => {
    const rand = seeded(91);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(150,200,235,${0.05 + rand() * 0.08})`;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 6 + rand() * 26, 0, PI * 2);
      ctx.fill();
    }
    // 冰花：中間一條 + 兩邊細枝
    for (let i = 0; i < 26; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const a = rand() * PI * 2;
      const len = 12 + rand() * 30;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      for (let k = 1; k < 5; k++) {
        const px = x + Math.cos(a) * len * (k / 5);
        const py = y + Math.sin(a) * len * (k / 5);
        const b = len * 0.28 * (1 - k / 6);
        for (const s of [-1, 1]) {
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(a + s * 0.7) * b, py + Math.sin(a + s * 0.7) * b);
        }
      }
      ctx.stroke();
    }
    cracks(ctx, w, h, rand, 8, 'rgba(120,180,225,0.35)', 1);
  });
  return frostTex;
}

// 打磨冰地（Aurora Plot）：淺藍漸變、大塊冰面、裂紋、閃粉
let iceFloor = null;
function iceFloorTextures() {
  if (iceFloor) return iceFloor;
  const rand = seeded(2026);
  const cr = [];
  for (let i = 0; i < 26; i++) cr.push(rand());
  const draw = (glow) => (ctx, w, h) => {
    const r = seeded(7);
    if (glow) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
    } else {
      const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.05, w / 2, h / 2, w * 0.55);
      g.addColorStop(0, '#e6f8ff');
      g.addColorStop(0.55, '#a9e2fa');
      g.addColorStop(1, '#6cc3ec');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // 大塊冰面（深淺）
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '60,150,215'},${0.08 + r() * 0.14})`;
        ctx.beginPath();
        const x = r() * w;
        const y = r() * h;
        ctx.moveTo(x, y);
        for (let k = 0; k < 6; k++) ctx.lineTo(x + (r() - 0.5) * 160, y + (r() - 0.5) * 160);
        ctx.closePath();
        ctx.fill();
      }
      // 雪花圖案（中間淡淡一粒大雪花）
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 9;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * PI * 2;
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 2);
        ctx.lineTo(w / 2 + Math.cos(a) * w * 0.3, h / 2 + Math.sin(a) * w * 0.3);
        for (const t of [0.45, 0.7]) {
          const px = w / 2 + Math.cos(a) * w * 0.3 * t;
          const py = h / 2 + Math.sin(a) * w * 0.3 * t;
          for (const s of [-1, 1]) {
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(a + s * 0.8) * w * 0.07, py + Math.sin(a + s * 0.8) * w * 0.07);
          }
        }
        ctx.stroke();
      }
    }
    // 裂紋（白邊 + 深藍中間；發光版 = 青色）
    const rc = seeded(31);
    if (glow) cracks(ctx, w, h, rc, 22, 'rgba(120,235,255,1)', 3);
    else {
      cracks(ctx, w, h, rc, 22, 'rgba(255,255,255,0.95)', 6);
      cracks(ctx, w, h, seeded(31), 22, 'rgba(30,110,180,0.9)', 2);
    }
    // 閃粉
    for (let i = 0; i < (glow ? 260 : 160); i++) {
      ctx.fillStyle = glow ? `rgba(220,250,255,${0.4 + r() * 0.6})` : 'rgba(255,255,255,0.9)';
      const s = 1 + r() * 2.5;
      ctx.fillRect(r() * w, r() * h, s, s);
    }
  };
  iceFloor = { map: canvasTex(512, 512, draw(false), false), emap: canvasTex(512, 512, draw(true), false) };
  return iceFloor;
}

// 柔和光圈（地上霜地、冰晶光暈）
let softTex = null;
function softTexture() {
  if (softTex) return softTex;
  softTex = canvasTex(128, 128, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  }, false);
  return softTex;
}

// ---------- 共用物料 ----------
const SNOW = new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.85, emissive: 0x9fc9e8, emissiveIntensity: 0.12 });
const ICICLE = new THREE.MeshStandardMaterial({ color: 0xd6f4ff, roughness: 0.05, metalness: 0.1, emissive: 0x6fd8ff, emissiveIntensity: 0.55, transparent: true, opacity: 0.85 });
const CRYSTAL = new THREE.MeshStandardMaterial({ color: 0xc9f1ff, roughness: 0.05, metalness: 0.2, emissive: 0x4fc3f7, emissiveIntensity: 0.9, flatShading: true, transparent: true, opacity: 0.9 });
for (const m of [SNOW, ICICLE, CRYSTAL]) m.userData.noSnow = true;
const geoCache = new Map();
const G = (key, make) => geoCache.get(key) || geoCache.set(key, make()).get(key);
const rbox = (w, h, d, r = 0.35) => G(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r));
function add(parent, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// 一條積雪：主體 + 幾嚿凸起（唔好平平哋）
function snowCap(parent, x, y, z, w, d, rand, h = 0.13) {
  add(parent, rbox(w, h, d, 0.45), SNOW, x, y + h / 2, z);
  const n = Math.max(1, Math.round(w / 0.6));
  for (let i = 0; i < n; i++) {
    const s = 0.5 + rand() * 0.5;
    const lw = Math.min(w * 0.4, 0.3 + rand() * 0.45);
    add(parent, rbox(lw, h * (0.8 + rand() * 0.6), d * (0.6 + rand() * 0.3), 0.5), SNOW, x - w / 2 + (i + 0.5) * (w / n) + (rand() - 0.5) * 0.2, y + h * (0.9 + s * 0.3), z + (rand() - 0.5) * d * 0.2);
  }
}
// 一排冰柱：由 (x0..x1, y, z) 吊落嚟（沿 x 方向）
function icicleRow(parent, x0, x1, y, z, rand, maxLen = 0.4, gap = 0.16) {
  const geo = G('icicle', () => new THREE.ConeGeometry(0.05, 1, 5));
  for (let x = x0; x <= x1; x += gap + rand() * gap * 0.8) {
    const len = 0.08 + rand() ** 1.6 * maxLen;
    const m = add(parent, geo, ICICLE, x, y - len / 2, z + (rand() - 0.5) * 0.03);
    m.scale.set(0.7 + rand() * 0.8, len, 0.7 + rand() * 0.8);
    m.rotation.x = PI; // 尖向下
  }
}
// 一叢冰晶（地上）
function crystalCluster(parent, x, z, s, rand) {
  const geo = G('crys', () => new THREE.OctahedronGeometry(0.5, 0));
  const n = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const h = (0.4 + rand() * 0.7) * s;
    const m = add(parent, geo, CRYSTAL, x + (rand() - 0.5) * 0.5 * s, h * 0.45, z + (rand() - 0.5) * 0.5 * s);
    m.scale.set(0.35 * s, h, 0.35 * s);
    m.rotation.set((rand() - 0.5) * 0.6, rand() * PI, (rand() - 0.5) * 0.6);
  }
}

// ======================== 🏃 Frozen Treadmill / Student Table ========================
// 每種站嘅裝飾位（本地座標，同 hub.js buildTreadmill／buildStudentTable 對返）
function buildIceDecor(kind) {
  const g = new THREE.Group();
  g.name = 'frozenDecor';
  const rand = seeded(kind === 'treadmill' ? 11 : 22);
  let corners;
  if (kind === 'treadmill') {
    snowCap(g, 0, 0.96, -2.8, 3.3, 1.1, rand); // 前面摩打蓋
    snowCap(g, 0, 4.43, -2.75, 3.45, 0.32, rand, 0.15); // 大屏幕頂
    snowCap(g, 0, 1.84, -2.55, 2.9, 0.24, rand, 0.08); // 扶手橫樑
    for (const s of [-1, 1]) snowCap(g, s * 1.38, 0.44, 0.1, 0.42, 5.5, rand, 0.06); // 兩邊踏腳位
    icicleRow(g, -1.55, 1.55, 0.92, -2.25, rand, 0.32); // 摩打蓋前面
    icicleRow(g, -1.6, 1.6, 2.28, -2.62, rand, 0.5, 0.14); // 屏幕底
    icicleRow(g, -1.3, 1.3, 1.66, -2.45, rand, 0.28, 0.2); // 扶手底
    for (const s of [-1, 1]) {
      const side = new THREE.Group();
      icicleRow(side, -2.5, 2.7, 0.36, 0, rand, 0.14, 0.22);
      side.rotation.y = PI / 2;
      side.position.x = s * 1.62;
      g.add(side);
    }
    corners = [[-2.0, -3.6], [2.0, -3.6], [-1.9, 2.8], [1.9, 2.8]];
  } else {
    // 書枱：前後兩條積雪（中間有電腦、書）
    snowCap(g, 0, 1.07, 0.6, 3.0, 0.22, rand, 0.08);
    snowCap(g, -0.2, 1.07, -0.6, 2.4, 0.22, rand, 0.08);
    snowCap(g, 0, 3.59, -1.5, 3.9, 0.36, rand, 0.15); // 黑板頂（喺 LED 條上面）
    snowCap(g, 0, 1.5, 1.72, 0.95, 0.2, rand, 0.08); // 櫈背
    snowCap(g, 0, 0.62, 1.3, 0.9, 0.8, rand, 0.06); // 櫈面
    for (const s of [-1, 1]) snowCap(g, s * 1.0, 0.88, 0, 0.8, 1.2, rand, 0.05); // 櫃桶頂（枱面下面，好少見到）
    icicleRow(g, -1.45, 1.45, 1.01, 0.74, rand, 0.38); // 書枱前邊
    icicleRow(g, -1.85, 1.85, 3.59, -1.3, rand, 0.4, 0.15); // 黑板頂前邊
    icicleRow(g, -1.55, 1.55, 1.16, -1.23, rand, 0.3, 0.18); // 粉筆槽
    corners = [[-2.2, -2.1], [2.2, -2.1], [-1.9, 1.9], [1.9, 1.6]];
  }
  for (const [x, z] of corners) crystalCluster(g, x, z, 0.9 + rand() * 0.4, rand);
  // 腳下霜地（柔和冰光）
  const frost = new THREE.Mesh(new THREE.CircleGeometry(kind === 'treadmill' ? 3.6 : 3.0, 40), new THREE.MeshBasicMaterial({ map: softTexture(), color: 0x9fe3ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }));
  frost.rotation.x = -PI / 2;
  frost.position.set(0, 0.1, kind === 'treadmill' ? -0.3 : 0);
  frost.renderOrder = 2;
  g.add(frost);
  g.userData.frost = frost;
  // 飄落嘅雪粉
  const N = 60;
  const pos = new Float32Array(N * 3);
  const sp = [];
  for (let i = 0; i < N; i++) {
    sp.push({ x: (rand() - 0.5) * 4.2, z: (rand() - 0.5) * 5.4 + (kind === 'treadmill' ? -0.5 : -0.4), y: rand() * 4.8, v: 0.25 + rand() * 0.35, ph: rand() * 6 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: softTexture(), color: 0xffffff, size: 0.16, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  g.add(pts);
  g.userData.flakes = { pts, sp };
  noRay(g);
  return g;
}

// 冰版物料：由原本物料計（每次升級後重新計，顏色跟返新等級）
function freezeInto(ice, orig) {
  ice.copy(orig);
  ice.userData = { ...orig.userData, noSnow: true };
  const glowy = orig.emissive && orig.emissiveIntensity * (orig.emissive.r + orig.emissive.g + orig.emissive.b) > 0.9 && !orig.map;
  const c = orig.color.clone();
  ice.color.copy(c.lerp(ICE, orig.map ? 0.5 : 0.68));
  ice.roughness = 0.12;
  ice.metalness = Math.min(0.35, (orig.metalness || 0) * 0.5 + 0.08);
  if (glowy) {
    // LED／霓虹：變冰青色，照樣發光
    ice.emissive.copy(orig.emissive).lerp(new THREE.Color(0x5ee7ff), 0.7);
    ice.emissiveIntensity = Math.max(1, orig.emissiveIntensity);
  } else {
    if (!orig.map) {
      ice.map = frostTexture();
      ice.emissiveMap = frostTexture();
    }
    ice.emissive.setHex(0x1f86c9);
    ice.emissiveIntensity = orig.map ? 0.25 : 0.38;
  }
  ice.needsUpdate = true;
}

function freezeStation(station) {
  const g = station.sparkles.parent;
  if (!station.ice) {
    station.ice = { swaps: new Map(), clones: new Map(), decor: buildIceDecor(station.kind) };
  }
  const I = station.ice;
  if (!I.decor.parent) g.add(I.decor);
  g.traverse((o) => {
    if (!o.isMesh || I.decor === o || isInside(o, I.decor) || o === station.video?.mesh || o === station.ring) return;
    const orig = I.swaps.get(o) || o.material;
    if (!orig?.isMeshStandardMaterial) return;
    if (!I.swaps.has(o)) I.swaps.set(o, orig);
    let ice = I.clones.get(orig);
    if (!ice) I.clones.set(orig, (ice = new THREE.MeshStandardMaterial()));
    o.material = ice;
  });
  for (const [orig, ice] of I.clones) freezeInto(ice, orig);
  // 地上光圈、閃粉：冰青色
  station.ringMat.color.setHex(0x9fe9ff);
  station.ring.visible = true;
  station.sparkles.material.color.setHex(0xe8fbff);
  station.sparkles.visible = true;
}
function isInside(o, root) {
  for (let p = o.parent; p; p = p.parent) if (p === root) return true;
  return false;
}
function thawStation(station) {
  const I = station.ice;
  if (!I) return;
  for (const [mesh, orig] of I.swaps) mesh.material = orig;
  I.swaps.clear();
  I.decor.removeFromParent();
  applyTier(station); // 光圈、閃粉等等變返原本等級嘅樣
}

// ======================== 🌌 Aurora Plot ========================
const AURORA_VERT = `
uniform float uTime;
uniform float uPhase;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  float w = sin(uv.x * 9.0 + uTime * 0.7 + uPhase) * 0.55 + sin(uv.x * 23.0 - uTime * 1.3 + uPhase * 2.0) * 0.18;
  p.z += w;            // 簾幕前後擺
  p.y += sin(uv.x * 5.0 + uTime * 0.5 + uPhase) * 0.35 * uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const AURORA_FRAG = `
uniform float uTime;
uniform float uPhase;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform float uAlpha;
uniform float uBright;
varying vec2 vUv;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  // 底邊光、向上淡出；一條條直紋閃
  float rays = 0.55 + 0.45 * sin(vUv.x * 120.0 + uTime * 2.0 + sin(vUv.x * 17.0 + uTime) * 3.0);
  rays *= 0.75 + 0.25 * sin(vUv.x * 41.0 - uTime * 1.1 + uPhase);
  float bottom = smoothstep(0.0, 0.06, vUv.y);
  float body = exp(-vUv.y * 2.6) * 0.85 + (1.0 - smoothstep(0.0, 0.16, vUv.y)) * 0.0;
  float edge = exp(-pow((vUv.y - 0.07) * 14.0, 2.0)) * 0.55; // 底邊一條光啲嘅帶
  float top = 1.0 - smoothstep(0.55, 1.0, vUv.y);
  float ends = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
  float a = bottom * top * ends * (body * rays + edge);
  vec3 col = mix(uA, uB, smoothstep(0.0, 0.55, vUv.y));
  col = mix(col, uC, smoothstep(0.5, 1.0, vUv.y));
  col = mix(col, uC, 0.35 * (0.5 + 0.5 * sin(vUv.x * 6.0 + uTime * 0.4 + uPhase)));
  gl_FragColor = vec4(col * a * uAlpha * uBright, a * uAlpha * uBright);
}`;

function buildAurora() {
  const g = new THREE.Group();
  g.name = 'auroraPlot';
  const cx = PLOT.cx;
  const cz = PLOT.cz;
  const ribbons = [];
  // 三條簾幕：沿住地塊上面嘅弧形（唔同高度、半徑、顏色）
  const specs = [
    { r: 7.2, y: 7.6, h: 5.0, a0: -2.6, a1: 0.5, A: 0x2bff7a, B: 0x10d9b4, C: 0x8a3dff, phase: 0, alpha: 1.4 },
    { r: 5.4, y: 8.8, h: 4.4, a0: 0.9, a1: 3.9, A: 0x52ff88, B: 0x1fbfff, C: 0xc840ff, phase: 2.1, alpha: 1.25 },
    { r: 8.6, y: 10.0, h: 4.0, a0: -0.9, a1: 2.3, A: 0x22f5b0, B: 0x4f6dff, C: 0xff5fcf, phase: 4.2, alpha: 1.0 },
  ];
  for (const s of specs) {
    const seg = 90;
    const geo = new THREE.PlaneGeometry(1, 1, seg, 6);
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      const a = s.a0 + (s.a1 - s.a0) * u;
      const rr = s.r + Math.sin(u * PI * 2.5 + s.phase) * 0.9;
      // 簾幕：x/z 沿住弧，y 向上；z 方向本地「前後」用 shader 擺（加落 z = 半徑方向近似）
      p.setXYZ(i, Math.cos(a) * rr, v * s.h, Math.sin(a) * rr);
    }
    geo.computeBoundingSphere();
    const mat = new THREE.ShaderMaterial({
      vertexShader: AURORA_VERT,
      fragmentShader: AURORA_FRAG,
      uniforms: { uTime: { value: 0 }, uPhase: { value: s.phase }, uA: { value: new THREE.Color(s.A) }, uB: { value: new THREE.Color(s.B) }, uC: { value: new THREE.Color(s.C) }, uAlpha: { value: s.alpha }, uBright: { value: 0.5 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(cx, s.y, cz);
    m.frustumCulled = false;
    m.renderOrder = 5;
    g.add(m);
    ribbons.push(m);
  }
  // 浮動冰晶（喺寵物頭上，慢慢轉 + 上落）
  const rand = seeded(5);
  const crystals = [];
  const cgeo = new THREE.OctahedronGeometry(0.5, 0);
  const halo = new THREE.SpriteMaterial({ map: softTexture(), color: 0x7fe6ff, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2 + rand() * 0.4;
    const r = PLOT.r * (0.45 + rand() * 0.4);
    const c = new THREE.Group();
    const m = new THREE.Mesh(cgeo, CRYSTAL);
    m.scale.set(0.45, 1.1, 0.45);
    c.add(m);
    const sp = new THREE.Sprite(halo);
    sp.scale.setScalar(1.15);
    c.add(sp);
    c.position.set(PLOT.cx + Math.cos(a) * r, 5.2 + rand() * 1.8, PLOT.cz + Math.sin(a) * r);
    c.userData.base = c.position.y;
    c.userData.ph = rand() * 6;
    g.add(c);
    crystals.push(c);
  }
  // 地面淡淡冰光（地塊邊一圈）
  const ring = new THREE.Mesh(new THREE.RingGeometry(PLOT.r - 0.6, PLOT.r + 0.2, 64), new THREE.MeshBasicMaterial({ color: 0x7ff3ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  ring.rotation.x = -PI / 2;
  ring.position.set(PLOT.cx, 0.09, PLOT.cz);
  g.add(ring);
  noRay(g);
  return { g, ribbons, crystals, ring };
}

// ======================== 🚀 ========================
export function createSeasonCosmetics({ scene, hub }) {
  const st = { frozen: false, aurora: false };
  let aurora = null;
  const plot = hub?.plot;
  const saved = plot ? { map: plot.grassMat.map, emissiveMap: plot.grassMat.emissiveMap, roughness: plot.grassMat.roughness, metalness: plot.grassMat.metalness, emissive: plot.grassMat.emissive.getHex(), emissiveIntensity: plot.grassMat.emissiveIntensity } : null;

  function iceFloorOn() {
    const m = plot.grassMat;
    const { map, emap } = iceFloorTextures();
    m.map = map;
    m.emissiveMap = emap;
    m.color.setHex(0xffffff);
    m.emissive.setHex(0x4fdcff);
    m.emissiveIntensity = 0.6;
    m.roughness = 0.08;
    m.metalness = 0.15;
    m.needsUpdate = true;
  }
  function iceFloorOff() {
    const m = plot.grassMat;
    m.map = saved.map;
    m.emissiveMap = saved.emissiveMap;
    m.roughness = saved.roughness;
    m.metalness = saved.metalness;
    m.emissive.setHex(saved.emissive);
    m.emissiveIntensity = saved.emissiveIntensity;
    m.needsUpdate = true;
    applyPlotSkin(hub); // 顏色跟返地塊等級（冬天照樣鋪雪）
  }

  // hub.js hooks：升級跑步機／學生桌（applyTier）、升級地塊（applyPlotSkin）之後叫返嚟
  for (const s of hub?.stations || []) s.onTier = (station) => st.frozen && freezeStation(station);
  if (plot) plot.onSkin = () => st.aurora && iceFloorOn();

  const api = {
    setFrozenTraining(on) {
      on = false; // Issue #38：小朋友話拎走跑步機／學生桌皮膚 → 永遠熄（買咗都唔再有效）
      if (on === st.frozen) return;
      st.frozen = on;
      for (const s of hub?.stations || []) (on ? freezeStation(s) : thawStation(s));
    },
    setAuroraPlot(on) {
      on = !!on;
      if (on === st.aurora || !plot) return;
      st.aurora = on;
      if (on) {
        aurora ??= buildAurora();
        scene.add(aurora.g);
        iceFloorOn();
      } else {
        aurora?.g.removeFromParent();
        iceFloorOff();
      }
    },
    // 🎨 Aurora 而家係 Plot Skins chooser 嘅一款（plotSkins.js）：applyPlotSkin 會叫 hub.plot.setAurora(on)
    // night：0 = 白天、1 = 夜晚（main.js 傳 dayNight.blend）；北極光夜晚先最光
    update(dt, time, camPos, night = 0) {
      if (st.frozen) {
        for (const s of hub.stations) {
          const d = s.ice?.decor;
          if (!d) continue;
          // 近先郁雪粉（遠就慳啲）
          const near = !camPos || Math.hypot(camPos.x - s.x, camPos.z - s.z) < 45;
          const f = d.userData.flakes;
          f.pts.visible = near;
          if (near) {
            const arr = f.pts.geometry.attributes.position.array;
            f.sp.forEach((p, i) => {
              p.y -= p.v * dt;
              if (p.y < 0.1) p.y = 4.8;
              arr[i * 3] = p.x + Math.sin(time * 0.8 + p.ph) * 0.25;
              arr[i * 3 + 1] = p.y;
              arr[i * 3 + 2] = p.z + Math.cos(time * 0.6 + p.ph) * 0.2;
            });
            f.pts.geometry.attributes.position.needsUpdate = true;
          }
          d.userData.frost.material.opacity = 0.45 + Math.sin(time * 1.3 + s.x) * 0.1;
        }
      }
      if (st.aurora && aurora) {
        const show = !camPos || Math.hypot(camPos.x - PLOT.cx, camPos.z - PLOT.cz) < 140;
        aurora.g.visible = show;
        if (!show) return;
        const bright = 0.45 + 0.6 * Math.min(1, Math.max(0, night));
        for (const r of aurora.ribbons) {
          r.material.uniforms.uTime.value = time;
          r.material.uniforms.uBright.value = bright;
        }
        aurora.crystals.forEach((c, i) => {
          c.position.y = c.userData.base + Math.sin(time * 0.9 + c.userData.ph) * 0.35;
          c.children[0].rotation.y = time * 0.6 + i;
        });
        aurora.ring.material.opacity = 0.28 + Math.sin(time * 1.1) * 0.08;
      }
    },
    get state() {
      return { ...st };
    },
  };
  if (plot) {
    plot.setAurora = (on) => api.setAuroraPlot(on);
    applyPlotSkin(hub); // 開機時已經著咗 Aurora → 即刻鋪
  }
  return api;
}
