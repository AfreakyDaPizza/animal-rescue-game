// ❄️ 雪地 Hub（Issue #25 第 3 階段：Winter Event，12 月）
// 小朋友：「THE WHOLE MAP IS SNOWY」→ Hub 全部鋪雪：
//   1. 草地變雪地（換 Hub 草地個物料，保留牆邊陰影）
//   2. 所有焊埋咗嘅靜態嘢（world.js bakeStatic，userData.baked）向上嘅面鋪雪：屋頂、樹頂、牆頂、攤位頂
//      → 世界座標 shader（onBeforeCompile），淨係 Hub 個圓入面、地面 0.12 米以上；生態區唔郁
//   3. 落雪（喺 Hub 先見到）、牆頂彩燈（一閃一閃）、牆上花環、拐杖糖燈柱、雪人、禮物堆
//   4. 🎄 大聖誕樹（WINTER_TREE）+ 「CHRISTMAS CALENDAR」牌
//   5. 🚂 Holly Train Station（HOLLY_STATION，src/hollyStation.js）：月台上蓋、車站大樓 + 鐘樓、售票亭、DEPARTURES 告示板、火車到站／開走
// 冇 PointLight：發光嘅嘢全部用 emissive + Bloom
//
// main.js 用法：
//   const winter = buildWinterHub({ scene })
//   winter.update(dt, time, camera.position, inHub)
//   winter.tree     → { x, z, r }（撳 E 開聖誕月曆）
//   winter.station  → { setOpen(bool), setBoardText(lines), train, boardSpot: { x, z }, isHere() }

import * as THREE from 'three';
import { HUB, HUB_WALL_H, WINTER_TREE, HOLLY_STATION, PLOT, SANTA_REST, XMAS_SQUARE, JOLLY_STATION } from './hubShape.js';
import { HOLLY_TRAIN_ON } from './data/winter.js';
import { buildXmasSquare, HALL } from './xmasSquare.js'; // 🎄 Issue #33（Issue #38：變咗室內 Christmas Hall）
import { addCollider, addPlatform, bakeStatic, setBuildLift } from './world.js';
import { makeSign, dynamicSign, THEMES } from './signs.js';
import { buildHollyStation } from './hollyStation.js';
import { wallWreathSpots } from './hubWalls.js'; // 🏰 Issue #41：新圍牆掛花環嘅位
import { HUB_EXPANSION_ON, XMAS_HALL_ON, RING_DOORS, ringDoorPoint, DECK_Y } from './data/hubExpansion.js'; // 🎄 Issue #41：12 月 25 號擴建
import { buildRingSeasonBoard } from './hubExpansion.js';
import { M, GLOW, add, box, rbox, cyl, sphere, seeded, glowTexture, buildPresent, buildHollyTrain, snowman, wreath, GOLD } from './winterModels.js';

const PI = Math.PI;
const WALL_R = HUB.r - 0.62; // 圍牆內面（有少少位掛燈）
const WALL_TOP = HUB_WALL_H + 0.3;
const inHubXZ = (x, z, m = 0) => Math.hypot(x - HUB.cx, z - HUB.cz) < HUB.r + m && z > -1;

// ======================== 1. 雪地 ========================
function snowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const r = seeded(77);
  for (let y = 0; y < 128; y += 4)
    for (let x = 0; x < 128; x += 4) {
      const l = 244 - r() * 10;
      ctx.fillStyle = `rgb(${l - 4},${l},${Math.min(255, l + 8)})`;
      ctx.fillRect(x, y, 4, 4);
    }
  // 淺藍陰影（風吹嘅雪紋）
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = 'rgba(140,175,225,0.16)';
    const x = r() * 128;
    const y = r() * 128;
    for (let k = 0; k < 6; k++) ctx.fillRect(Math.floor((x + k * 6) / 4) * 4 % 128, Math.floor((y + k * 2) / 4) * 4 % 128, 8, 4);
  }
  const sparkles = [];
  for (let i = 0; i < 36; i++) sparkles.push([Math.floor(r() * 64) * 2, Math.floor(r() * 64) * 2]);
  ctx.fillStyle = '#ffffff';
  for (const [x, y] of sparkles) ctx.fillRect(x, y, 2, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.anisotropy = 8;
  const e = document.createElement('canvas');
  e.width = e.height = 128;
  const ex = e.getContext('2d');
  ex.fillStyle = '#000';
  ex.fillRect(0, 0, 128, 128);
  ex.fillStyle = '#bfe8ff';
  for (const [x, y] of sparkles) ex.fillRect(x, y, 2, 2);
  const et = new THREE.CanvasTexture(e);
  et.wrapS = et.wrapT = THREE.RepeatWrapping;
  et.magFilter = THREE.NearestFilter;
  return { map: t, emap: et };
}

// Hub 草地（hubFloor.js buildHubGrass：有頂點顏色、大細同 Hub 一樣）→ 換做雪
function snowGround(scene) {
  let grass = null;
  scene.traverse((o) => {
    if (grass || !o.isMesh || !o.geometry?.attributes?.color || !o.material?.vertexColors) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    if (Math.abs(b.max.x - b.min.x - HUB.r * 2) < 2 && Math.abs(b.max.y - b.min.y) < 0.01) grass = o;
  });
  const { map, emap } = snowTexture();
  map.repeat.set(1 / 1.5, 1 / 1.5); // 草地 uv = 4 米一格 → 雪 6 米一格
  emap.repeat.copy(map.repeat);
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, emissive: 0xffffff, emissiveMap: emap, emissiveIntensity: 0.5, roughness: 0.95 });
  if (grass) {
    grass.userData.preWinter = grass.material;
    grass.material = mat;
  }
  return mat;
}

// ======================== 2. 屋頂／樹頂鋪雪（shader）========================
const snowMats = new Map(); // 原本物料 → 有雪嘅複製
function snowify(m) {
  if (snowMats.has(m)) return snowMats.get(m);
  let out = m;
  const skip = !m || !m.isMeshStandardMaterial || m.transparent || (m.emissiveIntensity > 0.25 && m.emissive && m.emissive.getHex() !== 0) || m.userData?.noSnow;
  if (!skip) {
    out = m.clone();
    out.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSnowW;\nvarying vec3 vSnowN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnowW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSnowN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSnowW;\nvarying vec3 vSnowN;\nfloat snowHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            float hubD = length(vSnowW.xz - vec2(${HUB.cx.toFixed(2)}, ${HUB.cz.toFixed(2)}));
            float inHub = (1.0 - smoothstep(${(HUB.r + 1.5).toFixed(2)}, ${(HUB.r + 2.5).toFixed(2)}, hubD)) * step(-1.0, vSnowW.z);
            float up = smoothstep(0.45, 0.8, normalize(vSnowN).y);
            float h = step(0.12, vSnowW.y) * (1.0 - step(40.0, vSnowW.y));
            float n = snowHash(floor(vSnowW.xz * 6.0));
            float k = up * inHub * h * (0.88 + n * 0.12);
            vec3 snowCol = mix(vec3(0.86, 0.91, 0.98), vec3(0.97, 0.985, 1.0), n);
            diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, k);
          }`,
        );
    };
    out.customProgramCacheKey = () => 'winterSnow';
  }
  snowMats.set(m, out);
  return out;
}
function applySnow(scene) {
  scene.traverse((o) => {
    if (!o.isMesh || !o.userData.baked || o.userData.snowDone || o.userData.noSnow) return;
    o.userData.snowDone = true;
    // 淨係同 Hub 有交集嘅（生態區嗰啲 mesh 唔使改；shader 本身都會再檢查）
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    const hit = b.max.x > HUB.minX - 3 && b.min.x < HUB.maxX + 3 && b.max.z > HUB.minZ - 3 && b.min.z < HUB.maxZ + 3 && b.max.y > 0.12 && b.min.y < 40;
    if (!hit) return;
    o.material = snowify(o.material);
  });
}

// ======================== 3. 彩燈（instanced，4 隻顏色輪住閃）========================
const BULB_COLORS = [0xff2d55, 0xffd60a, 0x30d158, 0x0a84ff, 0xff9f0a];
function bulbSet(scene, points, size = 0.11) {
  const per = BULB_COLORS.map(() => []);
  points.forEach((p, i) => per[(i * 7 + (i >> 2)) % BULB_COLORS.length].push(p));
  const geo = new THREE.SphereGeometry(size, 7, 5);
  const mats = [];
  const mx = new THREE.Matrix4();
  BULB_COLORS.forEach((c, ci) => {
    const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2, roughness: 0.3 });
    m.userData.noSnow = true;
    mats.push(m);
    const im = new THREE.InstancedMesh(geo, m, Math.max(1, per[ci].length));
    per[ci].forEach((p, k) => {
      mx.makeTranslation(p.x, p.y, p.z);
      im.setMatrixAt(k, mx);
    });
    im.count = per[ci].length;
    im.frustumCulled = false;
    scene.add(im);
  });
  return (t) => mats.forEach((m, i) => (m.emissiveIntensity = 1.3 + (0.5 + 0.5 * Math.sin(t * (1.6 + i * 0.37) + i * 1.9)) * 2.0));
}
// 一條垂低咗嘅燈串（兩點之間），回傳燈泡位 + 電線點
function swag(a, b, sag, step, bulbs, wire) {
  const len = a.distanceTo(b);
  const n = Math.max(2, Math.round(len / step));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * PI) * sag;
    wire.push(p);
    if (i > 0 && i < n) bulbs.push(p.clone().add(new THREE.Vector3(0, -0.1, 0)));
  }
}

// ======================== 4. 🎄 聖誕樹 ========================
function starGeometry(r1, r2, depth) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = PI / 2 + (i * PI) / 5;
    const r = i % 2 ? r2 : r1;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: r2 * 0.25, bevelSegments: 1 });
  g.center();
  return g;
}

// 🎄 Christmas Plaza：圓形石板廣場（放射狀石磚 + 紅綠菱形馬賽克圈 + 金邊 + 薄雪），棵樹喺正中間
function plazaTexture() {
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d');
  const R = N / 2;
  const rand = seeded(1225);
  ctx.translate(R, R);
  // 底色（灰縫）
  ctx.fillStyle = '#8c8378';
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, PI * 2);
  ctx.fill();
  // 一圈圈放射石磚（錯縫）
  const rings = [[0.0, 0.3, 10], [0.3, 0.46, 18], [0.46, 0.6, 26], [0.6, 0.72, 34], [0.72, 0.8, 40], [0.9, 0.97, 56]];
  const stones = ['#d9d0c2', '#cfc5b5', '#e3dbcf', '#c8bca9', '#ddd4c6'];
  rings.forEach(([r0, r1, n], ri) => {
    for (let i = 0; i < n; i++) {
      const a0 = ((i + (ri % 2) * 0.5) / n) * PI * 2 + 0.012;
      const a1 = ((i + 1 + (ri % 2) * 0.5) / n) * PI * 2 - 0.012;
      ctx.beginPath();
      ctx.arc(0, 0, r1 * R - 1.5, a0, a1);
      ctx.arc(0, 0, r0 * R + 1.5, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = stones[Math.floor(rand() * stones.length)];
      ctx.fill();
    }
  });
  // 紅綠菱形馬賽克圈（0.8–0.9）+ 兩條金邊
  ctx.fillStyle = '#f3efe6';
  ctx.beginPath();
  ctx.arc(0, 0, 0.9 * R, 0, PI * 2);
  ctx.arc(0, 0, 0.8 * R, 0, PI * 2, true);
  ctx.fill();
  const nd = 36;
  for (let i = 0; i < nd; i++) {
    const a = (i / nd) * PI * 2;
    const rm = 0.85 * R;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(rm, 0);
    ctx.beginPath();
    ctx.moveTo(-0.045 * R, 0);
    ctx.lineTo(0, -0.055 * R);
    ctx.lineTo(0.045 * R, 0);
    ctx.lineTo(0, 0.055 * R);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#c62828' : '#2e7d32';
    ctx.fill();
    ctx.restore();
  }
  for (const rr of [0.8, 0.9]) {
    ctx.strokeStyle = '#e0a800';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, rr * R, 0, PI * 2);
    ctx.stroke();
  }
  // 外邊深色石框
  ctx.strokeStyle = '#5f564c';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 0, R - 5, 0, PI * 2);
  ctx.stroke();
  // 薄雪（一撻撻，外圈多啲）
  for (let i = 0; i < 260; i++) {
    const a = rand() * PI * 2;
    const d = Math.sqrt(rand()) * R * 0.98;
    const k = d / R;
    ctx.fillStyle = `rgba(250,252,255,${0.25 + k * 0.45})`;
    const w = 4 + rand() * 14 * (0.4 + k);
    ctx.fillRect(Math.cos(a) * d - w / 2, Math.sin(a) * d - w / 4, w, w / 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function buildPlaza(root) {
  const { x, z, plazaR } = WINTER_TREE;
  const disc = add(root, new THREE.CircleGeometry(plazaR, 72), new THREE.MeshStandardMaterial({ map: plazaTexture(), roughness: 0.9 }), x, 0.1, z, false);
  disc.rotation.x = -PI / 2;
  // 邊石（一圈矮石 + 雪）
  const curb = M(0x8a8075, { roughness: 0.9 });
  const n = 48;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2;
    const gd = Math.atan2(Math.sin(a - (WINTER_TREE.gateA ?? -PI / 2)), Math.cos(a - (WINTER_TREE.gateA ?? -PI / 2)));
    if (Math.abs(gd) * (plazaR + 0.1) < 2.6) continue; // 門口唔要邊石
    const b = add(root, box(1.16, 0.16, 0.34), i % 2 ? curb : M(0x9b9186, { roughness: 0.9 }), x + Math.cos(a) * (plazaR + 0.1), 0.08, z + Math.sin(a) * (plazaR + 0.1), false);
    b.rotation.y = -a + PI / 2;
  }
}

function buildTree(root, live, bulbs) {
  const { x, z, r, h } = WINTER_TREE;
  const rand = seeded(2512);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  root.add(g);
  const greens = [0x1f7a44, 0x238a4b, 0x1c6e3e].map((c) => M(c, { roughness: 0.8, flatShading: true, emissive: 0x0b3d1f, emissiveIntensity: 0.35 }));
  const snow = M(0xf4f9ff, { roughness: 0.9 });
  // 樹裙（紅 + 白毛邊）+ 樹幹 + 金色樹盆
  add(g, cyl(r * 0.92, r * 0.92, 0.1, 24), M(0xb71c1c, { roughness: 0.9 }), 0, 0.12, 0, false);
  add(g, cyl(r * 0.95, r * 0.95, 0.12, 24), M(0xfafafa, { roughness: 0.95 }), 0, 0.08, 0, false);
  add(g, box(1.3, 1.6, 1.3), M(0x5d3a1f, { roughness: 0.9 }), 0, 1.0, 0);
  add(g, rbox(2.0, 0.9, 2.0, 0.2), M(GOLD, { metalness: 0.5, roughness: 0.35 }), 0, 0.55, 0);
  add(g, box(2.06, 0.14, 2.06), M(0xc62828), 0, 0.85, 0, false);
  // 一層層：八角形「燈罩」形（下闊上窄、平面、flatShading），每層頂鋪雪 + 雪邊吊落少少；層與層重疊 → 經典聖誕樹剪影
  const TIERS = 6;
  const base = 1.4;
  const top = h - 1.2;
  const tierH = (top - base) / TIERS;
  const ornCols = [0xff1744, 0xffd600, 0x2979ff, 0xff4081, 0xeceff1, 0x00e5ff, 0xb388ff];
  const ornMats = ornCols.map((c) => GLOW(c, 0.6));
  const gold = M(GOLD, { metalness: 0.6, roughness: 0.3, emissive: 0x6d4300, emissiveIntensity: 0.3 });
  for (let k = 0; k < TIERS; k++) {
    const t = k / (TIERS - 1);
    const rb = THREE.MathUtils.lerp(r, 1.15, t); // 底半徑
    const rt = rb * 0.42; // 頂半徑
    const y = base + k * tierH * 0.98;
    const th = tierH * 1.55;
    const tier = add(g, new THREE.CylinderGeometry(rt, rb, th, 8, 1), greens[k % 3], 0, y + th / 2, 0);
    tier.rotation.y = (k % 2) * PI / 8;
    // 雪：頂一塊 + 斜面上半截薄薄一層（細少少嘅燈罩）
    const sn = add(g, new THREE.CylinderGeometry(rt * 0.98, rt * 1.55, th * 0.22, 8, 1), snow, 0, y + th - th * 0.11 + 0.02, 0, false);
    sn.rotation.y = tier.rotation.y;
    // 底邊吊雪（每個角一嚿）
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2 + tier.rotation.y + PI / 8;
      add(g, box(0.36, 0.2, 0.36), snow, Math.cos(a) * rb * 0.9, y + 0.12, Math.sin(a) * rb * 0.9, false).rotation.y = -a;
    }
    // 吊飾波波：底邊一圈 + 斜面中間一圈（錯開）
    const n = Math.max(6, Math.round(rb * 3.2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + k * 0.7;
      const big = (i % 3 === 0 ? 0.32 : 0.24) * (1 - t * 0.3);
      const o = add(g, sphere(big, 10, 8), ornMats[(i + k * 2) % ornMats.length], Math.cos(a) * (rb * 0.93 + big * 0.5), y + 0.05 - big * 0.6, Math.sin(a) * (rb * 0.93 + big * 0.5), false);
      add(g, box(0.08, 0.1, 0.08), gold, o.position.x, o.position.y + big + 0.02, o.position.z, false);
      if (i % 2 === 0 && k < TIERS - 1) {
        const a2 = a + PI / n;
        const rm = THREE.MathUtils.lerp(rb, rt, 0.5) * 1.02 + 0.12;
        add(g, sphere(big * 0.85, 10, 8), ornMats[(i + k * 2 + 3) % ornMats.length], Math.cos(a2) * rm, y + th * 0.5, Math.sin(a2) * rm, false);
      }
    }
    // 燈串：沿住斜面螺旋落
    const m2 = Math.round(rb * 9);
    for (let i = 0; i < m2; i++) {
      const f = i / m2;
      const a = f * PI * 2 + k;
      const hy = 0.25 + f * 0.45; // 喺斜面由下而上
      const rr = THREE.MathUtils.lerp(rb, rt, hy) + 0.1;
      bulbs.push(new THREE.Vector3(x + Math.cos(a) * rr, y + th * hy, z + Math.sin(a) * rr));
    }
  }
  // 金色星（會轉 + 發光暈）
  const star = new THREE.Mesh(starGeometry(1.15, 0.5, 0.3), new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffb300, emissiveIntensity: 1.6, metalness: 0.4, roughness: 0.25 }));
  star.position.set(x, h - 0.6, z);
  live.add(star);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe082, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(4.2, 4.2, 1);
  halo.position.copy(star.position);
  live.add(halo);
  // 樹下禮物
  const gifts = [[-2.7, 1.2, 1.1], [-2.4, -1.6, 0.9], [-3.3, -0.2, 1.3], [2.6, 1.9, 1.0], [2.9, -1.0, 1.2], [0.3, 3.1, 0.95], [-0.8, -3.1, 1.1], [1.6, -2.7, 0.8], [-1.6, 2.7, 0.75], [-3.6, 1.9, 0.7]];
  gifts.forEach(([gx, gz, s], i) => {
    const p = buildPresent(i, s);
    p.position.set(x + gx, 0.18, z + gz);
    p.rotation.y = rand() * PI;
    live.add(p);
  });
  // 一圈拐杖糖矮欄（北面留門口：向住 Safety Zoo／出世點）
  const R2 = r + 1.5;
  const gateA = WINTER_TREE.gateA ?? -PI / 2; // 門口方向
  const caneR = M(0xe53935, { roughness: 0.5 });
  const caneW = M(0xfafafa, { roughness: 0.5 });
  const ropeM = M(GOLD, { metalness: 0.5, roughness: 0.4 });
  const posts = 20;
  let prev = null;
  for (let i = 0; i <= posts; i++) {
    const a = gateA + (i / posts) * PI * 2; // 由門口開始轉一圈
    const open = i === 0 || i === posts || i === 1 || i === posts - 1; // 門口（gateA）
    const px = x + Math.cos(a) * R2;
    const pz = z + Math.sin(a) * R2;
    if (open && i !== 1 && i !== posts - 1) {
      prev = null;
      continue;
    }
    for (let k = 0; k < 4; k++) add(root, cyl(0.09, 0.09, 0.22, 8), k % 2 ? caneW : caneR, px, 0.11 + k * 0.22, pz, false);
    add(root, sphere(0.12, 8, 6), caneR, px, 0.95, pz, false);
    const cur = new THREE.Vector3(px, 0.75, pz);
    if (prev && i !== posts - 1) {
      const mid = prev.clone().add(cur).multiplyScalar(0.5);
      const len = prev.distanceTo(cur);
      const rope = add(root, box(0.05, 0.05, len), ropeM, mid.x, mid.y - 0.05, mid.z, false);
      rope.lookAt(cur.x, mid.y - 0.05, cur.z);
    }
    prev = i === posts - 1 ? null : cur;
  }
  // 門口兩支大拐杖糖（有鈎、掛金鈴）
  const gpx = -Math.sin(gateA); // 門口嘅橫向
  const gpz = Math.cos(gateA);
  for (const s of [-1, 1]) {
    const gx = x + Math.cos(gateA) * (R2 - 0.15) + s * 1.75 * gpx;
    const gz = z + Math.sin(gateA) * (R2 - 0.15) + s * 1.75 * gpz;
    for (let k = 0; k < 9; k++) add(root, box(0.3, 0.3, 0.3), k % 2 ? caneW : caneR, gx, 0.15 + k * 0.3, gz).rotation.y = k * 0.3;
    [[0, 2.95], [s * -0.2, 3.2], [s * -0.48, 3.28], [s * -0.72, 3.12], [s * -0.8, 2.86]].forEach(([dx, yy], i) => add(root, box(0.28, 0.28, 0.28), i % 2 ? caneW : caneR, gx + dx, yy, gz));
    add(root, sphere(0.13, 10, 8), M(GOLD, { metalness: 0.6, roughness: 0.3, emissive: 0x6d4300, emissiveIntensity: 0.4 }), gx + s * -0.8, 2.58, gz, false);
    for (const sd of [-1, 1]) add(root, box(0.3, 0.2, 0.08), M(0x1e7a3a), gx + sd * 0.2, 2.55, gz - 0.16, false).rotation.z = sd * 0.4;
    add(root, box(0.14, 0.14, 0.12), M(0xc62828), gx, 2.55, gz - 0.17, false);
  }
  // 「CHRISTMAS CALENDAR」牌：廣場西北邊，斜斜向住行過嚟嘅人（出世點嗰邊）
  const sign = makeSign([{ text: '🎄 CHRISTMAS CALENDAR', size: 0.3 }, { text: 'A gift every day in December!', size: 0.18 }, { text: 'Walk up and press E', size: 0.17, color: '#ffe082' }], 4.4, 1.7, THEMES.red);
  const sa = gateA - 0.78; // 門口左邊
  const sr = R2 + 1.45;
  const sx = x + Math.cos(sa) * sr;
  const sz = z + Math.sin(sa) * sr;
  const face = Math.atan2(Math.cos(sa), Math.sin(sa)); // 塊牌正面向外（離開樹）
  const signG = new THREE.Group();
  signG.position.set(sx, 0, sz);
  signG.rotation.y = face;
  root.add(signG);
  sign.position.set(0, 2.15, 0);
  live.add(sign);
  const wood = M(0x6d4c41, { roughness: 0.85 });
  for (const s of [-1, 1]) {
    add(signG, box(0.2, 3.1, 0.2), wood, s * 2.3, 1.55, -0.08);
    add(signG, box(0.32, 0.12, 0.32), snow, s * 2.3, 3.15, -0.08, false);
  }
  add(signG, box(4.6, 0.2, 0.22), snow, 0, 3.08, -0.05, false);
  add(signG, box(4.5, 1.8, 0.06), wood, 0, 2.15, -0.1, false); // 背板
  wreath(signG, 0, 3.4, 0.08, 0.3, 0);
  signG.updateMatrixWorld(true);
  sign.position.applyMatrix4(signG.matrixWorld);
  sign.rotation.y = face;
  addCollider(x, z, r * 0.9);
  return { star, halo };
}

// ======================== 5. 🚂 Holly Train Station（v2 喺 src/hollyStation.js）========================

// ======================== 5b. 🛷 Santa 休息位（雪橇停喺度；winterEvent.js 擺雪橇 + 牌）========================
function buildSantaCorner(root) {
  // Issue #34：成個休息位放喺一個放大咗（SANTA_REST.s）嘅 group 入面；colliders 換返世界座標
  const k = SANTA_REST.s || 1;
  const grp = new THREE.Group();
  grp.position.set(SANTA_REST.x, 0, SANTA_REST.z);
  grp.scale.setScalar(k);
  root.add(grp);
  const col = (px, pz, r) => addCollider(SANTA_REST.x + px * k, SANTA_REST.z + pz * k, r * k);
  const x = 0;
  const z = 0;
  const cz = z - 3.6; // 地氈中心（雪橇 + 鹿）
  const W = 4.4;
  const D = 13.2;
  const gold = M(GOLD, { metalness: 0.55, roughness: 0.35, emissive: 0x6d4300, emissiveIntensity: 0.3 });
  add(grp, rbox(W + 0.4, 0.06, D + 0.4, 0.4), gold, x, 0.1, cz, false);
  add(grp, rbox(W, 0.07, D, 0.4), M(0xb71c1c, { roughness: 0.95 }), x, 0.12, cz, false);
  for (let i = 0; i < 6; i++) add(grp, box(0.5, 0.075, 0.5), M(0xffd54f, { roughness: 0.8 }), x, 0.125, cz - D / 2 + 1.2 + i * 2.15, false).rotation.y = PI / 4; // 金色菱形
  // 四角燈柱（細拐杖糖）
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = x + dx * (W / 2 + 0.5);
    const pz = cz + dz * (D / 2 + 0.3);
    for (let k = 0; k < 7; k++) add(grp, box(0.2, 0.26, 0.2), M(k % 2 ? 0xfafafa : 0xe53935, { roughness: 0.5 }), px, 0.13 + k * 0.26, pz).rotation.y = k * 0.35;
    add(grp, rbox(0.34, 0.4, 0.34, 0.2), GLOW(0xffd27a, 2.0), px, 2.1, pz, false);
    add(grp, box(0.4, 0.08, 0.4), gold, px, 2.34, pz, false);
    add(grp, box(0.36, 0.1, 0.36), M(0xf4f9ff), px, 2.42, pz, false);
    col(px, pz, 0.22);
  }
  // 鹿嘅禾草（兩紮）+ 木槽 + 紅蘿蔔
  const hay = M(0xe3c16f, { roughness: 1 });
  const hayD = M(0xc9a24f, { roughness: 1 });
  for (const s of [-1, 1]) {
    const hx = x + s * (W / 2 + 1.5);
    const hz = cz - 3.2;
    add(grp, rbox(1.2, 0.8, 0.9, 0.2), hay, hx, 0.4, hz);
    add(grp, box(1.22, 0.08, 0.92), hayD, hx, 0.5, hz, false);
    add(grp, box(1.22, 0.08, 0.92), hayD, hx, 0.25, hz, false);
    add(grp, rbox(1.1, 0.12, 0.8, 0.4), M(0xf4f9ff), hx, 0.84, hz, false);
    col(hx, hz, 0.6);
  }
  const tx = x - W / 2 - 1.5;
  const tz = cz + 1.2;
  add(grp, box(0.9, 0.35, 1.6), M(0x6d4c41), tx, 0.3, tz);
  add(grp, box(0.7, 0.12, 1.4), hay, tx, 0.5, tz, false);
  for (let i = 0; i < 4; i++) {
    const c = add(grp, cyl(0.06, 0.0, 0.32, 6), M(0xff7a1a), tx - 0.2 + (i % 2) * 0.4, 0.6, tz - 0.5 + i * 0.32, false);
    c.rotation.z = PI / 2;
  }
  col(tx, tz, 0.6);
  // 「SANTA'S SLEIGH」牌嘅兩條柱（牌喺 winterEvent.js，會變字）
  const sx = x - 3.6 + 0.08;
  for (const s of [-1, 1]) {
    add(grp, box(0.18, 3.1, 0.18), M(0x6d4c41, { roughness: 0.85 }), sx, 1.55, z + 0.4 + s * 1.68);
    add(grp, box(0.3, 0.1, 0.3), M(0xf4f9ff), sx, 3.15, z + 0.4 + s * 1.68, false);
  }
  add(grp, box(0.06, 1.56, 3.26), M(0x6d4c41, { roughness: 0.85 }), sx + 0.04, 2.35, z + 0.4, false);
  col(sx, z + 0.4 - 1.68, 0.2);
  col(sx, z + 0.4 + 1.68, 0.2);
}

// ======================== 6. 其他裝飾 ========================
// 拐杖糖燈柱：紅白間條柱 + 鈎 + 金色燈籠（暖黃發光）+ 綠蝴蝶結
function candyLamp(root, x, z, face = 1) {
  const red = M(0xe53935, { roughness: 0.45 });
  const white = M(0xfafafa, { roughness: 0.45 });
  for (let k = 0; k < 10; k++) {
    const seg = add(root, box(0.26, 0.32, 0.26), k % 2 ? white : red, x, 0.16 + k * 0.32, z);
    seg.rotation.y = k * 0.35;
  }
  // 鈎（向 face 方向彎落嚟）
  const hk = [[0, 3.35, 0], [0.18, 3.55, 0], [0.42, 3.6, 0], [0.62, 3.48, 0], [0.7, 3.25, 0]];
  hk.forEach(([dx, y], i) => add(root, box(0.24, 0.24, 0.24), i % 2 ? white : red, x + dx * face, y, z));
  // 燈籠
  add(root, box(0.36, 0.08, 0.36), M(GOLD, { metalness: 0.5, roughness: 0.35 }), x + 0.7 * face, 3.05, z, false);
  add(root, rbox(0.3, 0.38, 0.3, 0.2), GLOW(0xffd27a, 2.0), x + 0.7 * face, 2.8, z, false);
  add(root, box(0.36, 0.06, 0.36), M(GOLD, { metalness: 0.5, roughness: 0.35 }), x + 0.7 * face, 2.58, z, false);
  // 綠蝴蝶結
  for (const s of [-1, 1]) add(root, box(0.28, 0.18, 0.08), M(0x1e7a3a), x + s * 0.17, 2.4, z, false).rotation.z = s * 0.4;
  add(root, box(0.12, 0.12, 0.12), M(0xc62828), x, 2.4, z, false);
  add(root, box(0.3, 0.1, 0.3), M(0xf4f9ff), x + 0.21 * face, 3.7, z, false); // 頂少少雪
  addCollider(x, z, 0.25);
}

export function buildWinterHub({ scene }) {
  const root = new THREE.Group(); // 唔郁 → 焊埋（唔再鋪雪：自己畫咗雪）
  const live = new THREE.Group(); // 會郁／唔焊
  scene.add(live);
  const bulbs = [];
  const wires = [];

  // 1) 雪地
  const groundMat = snowGround(scene);
  // 2) 鋪雪
  applySnow(scene);

  // 3) 牆頂燈串（沿住內面一段段垂低）
  const a0 = Math.asin(-HUB.cz / HUB.r);
  const a1 = PI - a0;
  const segs = 56;
  const ptAt = (a) => new THREE.Vector3(HUB.cx + Math.cos(a) * WALL_R, WALL_TOP - 0.1, HUB.cz + Math.sin(a) * WALL_R);
  for (let i = 0; i < segs; i++) {
    const aa = a0 + ((a1 - a0) * i) / segs;
    const ab = a0 + ((a1 - a0) * (i + 1)) / segs;
    const mid = ptAt((aa + ab) / 2);
    if (mid.z > HUB.cz && Math.abs(mid.x) < 5) continue; // 大門頂
    if (XMAS_HALL_ON && mid.x > 0 && mid.z > XMAS_SQUARE.openZ0 - 1 && mid.z < XMAS_SQUARE.openZ1 + 1) continue; // 🎄 Christmas Square 個大窿（Issue #33）
    if (HUB_EXPANSION_ON && RING_DOORS.some((door) => { const p = ringDoorPoint(door, HUB.r); return Math.hypot(mid.x - p.x, mid.z - p.z) < door.half + 1.6; })) continue; // 🎄 Issue #41：門口
    const wire = [];
    swag(ptAt(aa), ptAt(ab), 0.55, 0.42, bulbs, wire);
    wires.push(wire);
  }
  // 頂嗰條直牆（z ≈ 0，Hub 向生態區嗰邊）
  for (let x = -HUB.r + 2; x < HUB.r - 3; x += 3.4) {
    if (Math.abs(x + 1.7) < 5) continue; // 入口
    const wire = [];
    swag(new THREE.Vector3(x, WALL_TOP - 0.1, 0.62), new THREE.Vector3(x + 3.4, WALL_TOP - 0.1, 0.62), 0.55, 0.42, bulbs, wire);
    wires.push(wire);
  }
  // 牆上花環：Issue #41 新圍牆 → 掛喺冇旗嘅牆段中間（hubWalls.js wallWreathSpots），每隔兩個一個
  wallWreathSpots.forEach((w, k) => {
    if (k % 2) return;
    wreath(root, w.x, 3.9, w.z, 0.7, -w.a - PI / 2);
  });

  // 3b) 入口兩邊花圃：冬天冇花（收埋 hubPark.js 嘅花）→ 一堆堆雪 + 冬青（紅莓）
  scene.traverse((o) => {
    if (o.userData.hubFlowers) o.visible = false;
  });
  {
    const r = seeded(77);
    const drift = M(0xf6faff, { roughness: 0.95 });
    const holly = M(0x1b5e20, { roughness: 0.8 });
    const berry = GLOW(0xe53935, 0.6);
    for (const sgn of [-1, 1]) {
      add(root, rbox(2.8, 0.22, 6.8, 0.4), drift, sgn * 6.8, 0.11, 4.4);
      for (let i = 0; i < 0; i++) { // Issue #38 小朋友：「AT THE START OF THE HUB THERES TOO MUCH DECORATIONS」→ 唔再放雪堆（淨係留平嘅雪）
        const x = sgn * (5.9 + r() * 1.8);
        const z = 1.6 + r() * 5.6;
        const k = 0.5 + r() * 0.5;
        add(root, rbox(0.9 * k + 0.3, 0.45 * k + 0.15, 0.9 * k + 0.3, 0.45), drift, x, 0.25, z);
        if (i % 2 === 0) {
          add(root, box(0.34, 0.12, 0.2), holly, x + 0.15, 0.5 * k + 0.3, z - 0.1, false);
          add(root, box(0.2, 0.12, 0.34), holly, x - 0.12, 0.5 * k + 0.3, z + 0.08, false);
          add(root, sphere(0.07, 6, 4), berry, x, 0.5 * k + 0.4, z, false);
          add(root, sphere(0.07, 6, 4), berry, x + 0.1, 0.5 * k + 0.4, z + 0.08, false);
        }
      }
    }
  }

  // 🎄 Issue #41：12 月 25 號 Hub 擴建 → 聖誕樹、Santa、車站、Season 牌喺大木板地（DECK_Y 米高）上面：
  //    放入升高咗嘅 group（dRoot／dLive），起嘢嗰陣 addPlatform 自動加高度（setBuildLift）；燈泡另外一套（喺 dLive 入面畫）
  const deckLift = HUB_EXPANSION_ON ? DECK_Y : 0;
  const dRoot = new THREE.Group();
  dRoot.position.y = deckLift;
  root.add(dRoot);
  const dLive = new THREE.Group();
  dLive.position.y = deckLift;
  live.add(dLive);
  const dBulbs = deckLift ? [] : bulbs;
  // 4) 拐杖糖燈柱：Issue #41 Hub 入面條路改用新燈柱（hubDecor.js，12 月有紅白絲帶 + 花環），呢度淨係留聖誕樹廣場四角
  // 🎄 廣場四角拐杖糖燈柱（避開南北條路）
  for (const a of [PI * 0.2, PI * 0.8, PI * 1.2, PI * 1.8]) {
    const lr = WINTER_TREE.plazaR - 0.6;
    candyLamp(root, WINTER_TREE.x + Math.cos(a) * lr, WINTER_TREE.z + Math.sin(a) * lr, Math.cos(a) > 0 ? -1 : 1);
  }

  // 5) 雪人 + 禮物堆
  // 雪人：廣場門口兩邊（面向行過嚟嘅人）
  const snowAt = [];
  for (const [da, sc, col] of [[0.62, 1.05, undefined], [-0.62, 0.95, 0x1b5e20]]) {
    const a = (WINTER_TREE.gateA ?? -PI / 2) + da;
    const sx = WINTER_TREE.x + Math.cos(a) * (WINTER_TREE.plazaR + 1.3);
    const sz = WINTER_TREE.z + Math.sin(a) * (WINTER_TREE.plazaR + 1.3);
    snowman(root, sx, sz, sc, Math.atan2(-(sx - WINTER_TREE.x), -(sz - WINTER_TREE.z)), col); // 面向外（迎住行過嚟嘅人）
    snowAt.push([sx, sz, sc * 0.78]);
  }
  // Issue #38：入口前面嗰個雪人拎走咗（太多裝飾）
  for (const [sx, sz, cr] of snowAt) addCollider(sx, sz, cr);
  const pile = (x, z, n, seed) => {
    const r = seeded(seed);
    for (let i = 0; i < n; i++) {
      const p = buildPresent(i + seed, 0.7 + r() * 0.5);
      p.position.set(x + (r() - 0.5) * 1.6, 0.04, z + (r() - 0.5) * 1.6);
      p.rotation.y = r() * PI;
      live.add(p);
    }
  };
  pile(WINTER_TREE.x + Math.cos(0.5) * (WINTER_TREE.plazaR + 1.1), WINTER_TREE.z + Math.sin(0.5) * (WINTER_TREE.plazaR + 1.1) - 1.5, 3, 9); // 廣場東南
  // pile(-9.6, 54.2)：Issue #38 Krampus 傳送門搬咗嚟呢度附近 (-9.3, 56.5) → 拎走

  // 6) 🎄 聖誕樹（喺 Christmas Plaza 中間）
  buildPlaza(root);
  const tree = buildTree(root, live, bulbs); // 🎄 Issue #41（12-21）：聖誕樹留喺地面（一樓）
  setBuildLift(deckLift);
  buildSantaCorner(dRoot); // 🛷 Santa 休息位（擴建之後喺大木板地上面）
  const square = XMAS_HALL_ON ? buildXmasSquare({ root, live, bulbs, wires, swag, candyLamp }) : { update() {} }; // 🎄 Issue #33：Hub 東面嘅 Christmas Square（Issue #41：12 月 25 號擴建之後冇咗）
  if (HUB_EXPANSION_ON) buildRingSeasonBoard(dRoot); // ❄️ Season Pass 大牌搬咗去大木板地
  setBuildLift(0);
  // 7) 🚂 車站
  const S = HOLLY_TRAIN_ON ? buildHollyStation({ root, live, bulbs, scene, swag }) : { update() {}, station: null }; // 🚂 Issue #33：Holly Train 收咗
  // 🚂 Issue #33：Jolly Train（:25–:50 到站，載你去 ❄️ Snowy Bunker；時間表 + 上車喺 src/bunker/jollyTrain.js）
  const J = buildHollyStation({ root, live, bulbs, scene, swag }, { // 🚂 Issue #41（12-21）：Jolly Train 留喺地面（一樓）
    S: JOLLY_STATION, title: '🚂 JOLLY TRAIN', subtitle: 'To the ❄️ Snowy Bunker • every hour :25 - :50', dest: ['SNOWY BUNKER', 'FROZEN CITY', '❄ SURVIVAL'],
    plate: 'JOLLY EXPRESS', signX: JOLLY_STATION.platformX - 7.5, signZ: JOLLY_STATION.boardZ + 9,
  });

  setBuildLift(0);
  const twinkleDeck = deckLift ? bulbSet(dLive, dBulbs) : () => {};
  // 燈泡 + 電線
  const twinkle = bulbSet(live, bulbs);
  const wireGeo = new THREE.BufferGeometry();
  const wp = [];
  for (const w of wires) for (let i = 0; i < w.length - 1; i++) wp.push(w[i].x, w[i].y, w[i].z, w[i + 1].x, w[i + 1].y, w[i + 1].z);
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  live.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x1b3a26 })));

  // 焊埋（自己畫好雪，唔使 shader 再鋪）
  const bakeHost = new THREE.Group();
  bakeStatic(root, bakeHost);
  bakeHost.children.forEach((m) => (m.userData.noSnow = true));
  scene.add(bakeHost);
  // ⚡ lag v5／v6：bakeStatic 自己會排 queueStaticBatch（顏色／物料表焊法）

  // 8) 落雪（喺 Hub 先見到）
  const SN = 1600;
  const rand = seeded(5);
  const sp = new Float32Array(SN * 3);
  const seeds = Array.from({ length: SN }, () => {
    const a = rand() * PI * 2;
    const rr = Math.sqrt(rand()) * (HUB.r + 4);
    let x = HUB.cx + Math.cos(a) * rr;
    if (XMAS_HALL_ON && x > HALL.fx - 1.4) x = 2 * (HALL.fx - 1.4) - x; // 🏠 Issue #38：Christmas Hall 有屋頂，入面唔落雪
    return { x, z: Math.max(-2, HUB.cz + Math.sin(a) * rr), y: rand() * 26, s: 0.5 + rand() * 0.9, p: rand() * 6 };
  });
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false }));
  snowPts.frustumCulled = false;
  live.add(snowPts);

  let scanT = 0;
  let lastSnow = 0;
  const update = (dt, time, camPos, inHub = true) => {
    scanT -= dt;
    if (scanT <= 0) {
      scanT = 3;
      applySnow(scene); // 遲啲先焊嘅嘢都要鋪雪
      // 原本物料改咗色（例如 Safety Zoo 升級換圍欄色）：鋪雪嗰份跟返
      for (const [orig, snowy] of snowMats) {
        if (snowy === orig) continue;
        snowy.color.copy(orig.color);
        if (orig.emissive) snowy.emissive.copy(orig.emissive);
      }
    }
    const near = inHub || (camPos && (inHubXZ(camPos.x, camPos.z, 25) || (camPos.x > HUB.r && camPos.x < (XMAS_HALL_ON ? XMAS_SQUARE.maxX : 80) + 20 && camPos.z > -10 && camPos.z < 90)) && camPos.y < 40);
    live.visible = true;
    snowPts.visible = !!near;
    if (!near) return S.update(dt, time), J.update(dt, time); // 火車照行（唔見都要轉狀態）
    groundMat.emissiveIntensity = 0.4 + Math.sin(time * 1.7) * 0.15;
    twinkle(time);
    twinkleDeck(time);
    tree.star.rotation.y = time * 0.6;
    tree.halo.material.opacity = 0.6 + Math.sin(time * 2.0) * 0.15;
    S.update(dt, time);
    J.update(dt, time);
    square.update(dt, time);
    if (time - lastSnow < 1 / 40) return;
    const step = Math.min(0.2, time - lastSnow);
    lastSnow = time;
    for (let i = 0; i < SN; i++) {
      const s = seeds[i];
      s.y -= step * 1.6 * s.s;
      if (s.y < 0) s.y += 26;
      sp[i * 3] = s.x + Math.sin(time * 0.7 * s.s + s.p) * 1.2;
      sp[i * 3 + 1] = s.y;
      sp[i * 3 + 2] = s.z + Math.cos(time * 0.5 * s.s + s.p) * 1.2;
    }
    snowGeo.attributes.position.needsUpdate = true;
  };
  return { update, tree: { x: WINTER_TREE.x, z: WINTER_TREE.z, r: WINTER_TREE.r }, station: S.station, jolly: J.station };
}
