// ❄️ 雪地 Hub（Issue #25 第 3 階段：Winter Event，12 月）
// 小朋友：「THE WHOLE MAP IS SNOWY」→ Hub 全部鋪雪：
//   1. 草地變雪地（換 Hub 草地個物料，保留牆邊陰影）
//   2. 所有焊埋咗嘅靜態嘢（world.js bakeStatic，userData.baked）向上嘅面鋪雪：屋頂、樹頂、牆頂、攤位頂
//      → 世界座標 shader（onBeforeCompile），淨係 Hub 個圓入面、地面 0.12 米以上；生態區唔郁
//   3. 落雪（喺 Hub 先見到）、牆頂彩燈（一閃一閃）、牆上花環、拐杖糖燈柱、雪人、禮物堆
//   4. 🎄 大聖誕樹（WINTER_TREE）+ 「CHRISTMAS CALENDAR」牌
//   5. 🚂 Holly Train Station（HOLLY_STATION）：月台、路軌（北面隧道入、南面隧道出）、車站小屋、大時鐘、時間牌、火車到站／開走
// 冇 PointLight：發光嘅嘢全部用 emissive + Bloom
//
// main.js 用法：
//   const winter = buildWinterHub({ scene })
//   winter.update(dt, time, camera.position, inHub)
//   winter.tree     → { x, z, r }（撳 E 開聖誕月曆）
//   winter.station  → { setOpen(bool), setBoardText(lines), train, boardSpot: { x, z }, isHere() }

import * as THREE from 'three';
import { HUB, HUB_WALL_H, WINTER_TREE, HOLLY_STATION, PLOT } from './hubShape.js';
import { addCollider, addPlatform, bakeStatic } from './world.js';
import { makeSign, dynamicSign, THEMES } from './signs.js';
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
    if (Math.abs(Math.cos(a)) * (plazaR + 0.1) < 2.6) continue; // 南北條路入口唔要邊石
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
  const caneR = M(0xe53935, { roughness: 0.5 });
  const caneW = M(0xfafafa, { roughness: 0.5 });
  const ropeM = M(GOLD, { metalness: 0.5, roughness: 0.4 });
  const posts = 20;
  let prev = null;
  for (let i = 0; i <= posts; i++) {
    const a = -PI / 2 + (i / posts) * PI * 2; // 由正北開始轉一圈
    const open = i === 0 || i === posts || i === 1 || i === posts - 1; // 北面（-z）門口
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
  for (const s of [-1, 1]) {
    const gx = x + s * 1.75;
    const gz = z - R2 + 0.15;
    for (let k = 0; k < 9; k++) add(root, box(0.3, 0.3, 0.3), k % 2 ? caneW : caneR, gx, 0.15 + k * 0.3, gz).rotation.y = k * 0.3;
    [[0, 2.95], [s * -0.2, 3.2], [s * -0.48, 3.28], [s * -0.72, 3.12], [s * -0.8, 2.86]].forEach(([dx, yy], i) => add(root, box(0.28, 0.28, 0.28), i % 2 ? caneW : caneR, gx + dx, yy, gz));
    add(root, sphere(0.13, 10, 8), M(GOLD, { metalness: 0.6, roughness: 0.3, emissive: 0x6d4300, emissiveIntensity: 0.4 }), gx + s * -0.8, 2.58, gz, false);
    for (const sd of [-1, 1]) add(root, box(0.3, 0.2, 0.08), M(0x1e7a3a), gx + sd * 0.2, 2.55, gz - 0.16, false).rotation.z = sd * 0.4;
    add(root, box(0.14, 0.14, 0.12), M(0xc62828), gx, 2.55, gz - 0.17, false);
  }
  // 「CHRISTMAS CALENDAR」牌：廣場西北邊，斜斜向住行過嚟嘅人（出世點嗰邊）
  const sign = makeSign([{ text: '🎄 CHRISTMAS CALENDAR', size: 0.3 }, { text: 'A gift every day in December!', size: 0.18 }, { text: 'Walk up and press E', size: 0.17, color: '#ffe082' }], 4.4, 1.7, THEMES.red);
  const sa = -PI / 2 - 0.78; // 西北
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

// ======================== 5. 🚂 Holly Train Station ========================
function buildStation(root, live, bulbs, scene) {
  const S = HOLLY_STATION;
  const TX = S.trackX;
  const z0 = S.z0;
  const z1 = S.z1;
  const north = 6.5; // 北面隧道（圍牆）
  const south = 42.2; // 南面隧道
  const stone = M(0xb9b2a8, { roughness: 0.9 });
  const stoneDark = M(0x8d8378, { roughness: 0.9 });
  const snow = M(0xf4f9ff, { roughness: 0.9 });
  const wood = M(0x6d4c41, { roughness: 0.85 });
  // ---- 路軌（碎石 + 枕木 + 兩條路軌）----
  add(root, box(2.6, 0.12, south - north), M(0x7d7a78, { roughness: 1 }), TX, 0.06, (north + south) / 2, false);
  const sl = new THREE.InstancedMesh(box(2.1, 0.1, 0.32), M(0x5a3b22, { roughness: 0.9 }), Math.ceil((south - north) / 0.75));
  const mx = new THREE.Matrix4();
  let k = 0;
  for (let zz = north + 0.3; zz < south; zz += 0.75) {
    mx.makeTranslation(TX, 0.15, zz);
    sl.setMatrixAt(k++, mx);
  }
  sl.count = k;
  sl.receiveShadow = true;
  live.add(sl);
  for (const s of [-0.72, 0.72]) add(root, box(0.11, 0.14, south - north), M(0x9aa5ad, { metalness: 0.7, roughness: 0.35 }), TX + s, 0.27, (north + south) / 2, false);
  // ---- 隧道口（石拱 + 雪 + 花環），兩頭都有 ----
  for (const [zz, face] of [[north + 0.6, 1], [south - 0.6, -1]]) {
    add(root, box(4.6, 0.6, 1.4), stone, TX, 4.3, zz);
    for (const s of [-1, 1]) add(root, box(0.9, 4.3, 1.4), stone, TX + s * 1.85, 2.15, zz);
    add(root, box(2.9, 4.0, 0.2), M(0x0d0f14, { roughness: 1 }), TX, 2.0, zz - face * 0.55, false); // 黑窿
    add(root, rbox(4.9, 0.4, 1.7, 0.4), snow, TX, 4.75, zz, false);
    add(root, box(0.95, 0.12, 1.5), snow, TX - 1.85, 4.62, zz, false);
    wreath(root, TX, 3.6, zz + face * 0.75, 0.55, face > 0 ? 0 : PI);
    // 拱頂燈串
    const wire = [];
    swag(new THREE.Vector3(TX - 2.2, 4.0, zz + face * 0.75), new THREE.Vector3(TX + 2.2, 4.0, zz + face * 0.75), 0.4, 0.35, bulbs, wire);
  }
  // 路軌尾擋車器唔使（兩頭都係隧道）
  // ---- 月台（行得上去）----
  const px0 = S.platformX - 1.4;
  const px1 = S.platformX + 1.4;
  const ph = 0.42;
  add(root, box(px1 - px0, ph, z1 - z0), stone, (px0 + px1) / 2, ph / 2, (z0 + z1) / 2);
  add(root, box(px1 - px0 + 0.1, 0.08, z1 - z0 + 0.1), stoneDark, (px0 + px1) / 2, ph + 0.02, (z0 + z1) / 2, false);
  add(root, box(0.3, 0.02, z1 - z0), M(0xffd600, { roughness: 0.6 }), px1 - 0.3, ph + 0.065, (z0 + z1) / 2, false); // 黃色安全線
  addPlatform({ minX: px0, maxX: px1, minZ: z0, maxZ: z1 }, ph);
  // 兩頭斜坡（細石級）
  for (const zz of [z0 - 0.45, z1 + 0.45]) {
    add(root, box(px1 - px0, ph * 0.5, 0.9), stone, (px0 + px1) / 2, ph * 0.25, zz);
    addPlatform({ minX: px0, maxX: px1, minZ: zz - 0.45, maxZ: zz + 0.45 }, ph * 0.5);
  }
  // 月台雪堆（邊位）
  const rand = seeded(44);
  for (let i = 0; i < 9; i++) {
    const zz = z0 + 1 + rand() * (z1 - z0 - 2);
    const d = add(root, new THREE.DodecahedronGeometry(0.5, 0), snow, px0 + 0.35, ph + 0.05, zz, false);
    d.scale.set(1, 0.35, 1.6);
  }
  // ---- 月台上蓋（中間一段）：柱 + 紅屋頂 + 厚雪 + 彩燈 ----
  const cz0 = S.boardZ - 6;
  const cz1 = S.boardZ + 5;
  const postM = M(0x1b5e20, { roughness: 0.5, metalness: 0.2 });
  for (let zz = cz0; zz <= cz1 + 0.01; zz += (cz1 - cz0) / 3) {
    add(root, box(0.22, 3.4, 0.22), postM, px0 + 0.35, ph + 1.7, zz);
    add(root, box(0.3, 0.15, 0.3), M(GOLD, { metalness: 0.5, roughness: 0.4 }), px0 + 0.35, ph + 3.35, zz, false);
    // 柱上纏紅白
    for (let j = 0; j < 6; j++) add(root, box(0.25, 0.1, 0.25), M(j % 2 ? 0xfafafa : 0xe53935), px0 + 0.35, ph + 0.4 + j * 0.45, zz, false).rotation.y = j * 0.3;
  }
  const roof = add(root, box(3.8, 0.25, cz1 - cz0 + 1.6), M(0xa31515, { roughness: 0.6 }), S.platformX + 0.2, ph + 3.6, (cz0 + cz1) / 2);
  roof.rotation.z = -0.12;
  const rs = add(root, box(3.5, 0.18, cz1 - cz0 + 1.3), snow, S.platformX + 0.18, ph + 3.79, (cz0 + cz1) / 2, false);
  rs.rotation.z = -0.12;
  // 屋簷吊花環 + 燈
  const wire = [];
  for (const ex of [S.platformX - 1.6, S.platformX + 2.0]) {
    const ey = ph + 3.42 + (ex < S.platformX ? 0.22 : -0.24);
    add(root, box(0.16, 0.2, cz1 - cz0 + 1.5), M(0x1e6b35, { roughness: 0.9 }), ex, ey, (cz0 + cz1) / 2, false);
    for (let zz = cz0 - 0.6; zz < cz1 + 0.6; zz += 1.6) swag(new THREE.Vector3(ex, ey - 0.08, zz), new THREE.Vector3(ex, ey - 0.08, zz + 1.6), 0.25, 0.3, bulbs, wire);
  }
  // 長櫈（有雪）
  for (const zz of [cz0 + 1.6, cz1 - 1.6]) {
    add(root, box(0.6, 0.1, 2.0), wood, px0 + 0.55, ph + 0.5, zz);
    add(root, box(0.1, 0.5, 2.0), wood, px0 + 0.3, ph + 0.8, zz);
    for (const s of [-0.8, 0.8]) add(root, box(0.5, 0.5, 0.1), M(0x333333), px0 + 0.55, ph + 0.25, zz + s, false);
    add(root, box(0.5, 0.08, 1.6), snow, px0 + 0.55, ph + 0.59, zz, false);
  }
  // 月台燈柱（舊式路燈，暖黃）
  for (const zz of [z0 + 1.2, z1 - 1.2]) {
    add(root, box(0.16, 3.2, 0.16), M(0x222222, { metalness: 0.4 }), px0 + 0.4, ph + 1.6, zz);
    add(root, rbox(0.5, 0.6, 0.5, 0.2), GLOW(0xffd27a, 1.8), px0 + 0.4, ph + 3.45, zz, false);
    add(root, box(0.62, 0.12, 0.62), M(0x222222), px0 + 0.4, ph + 3.8, zz, false);
    add(root, box(0.5, 0.1, 0.5), snow, px0 + 0.4, ph + 3.9, zz, false);
  }
  // ---- 車站小屋（月台西面、南端）----
  const hx = px0 - 2.6;
  const hz = z1 - 4.2;
  const hw = 4.2;
  const hd = 6.0;
  const brick = M(0xb5523b, { roughness: 0.85 });
  const cream = M(0xfff1d6, { roughness: 0.8 });
  add(root, box(hw, 3.2, hd), brick, hx, 1.6, hz);
  add(root, box(hw + 0.1, 0.4, hd + 0.1), stoneDark, hx, 0.2, hz, false);
  add(root, box(hw + 0.12, 0.18, hd + 0.12), cream, hx, 3.2, hz, false);
  // 尖屋頂（兩塊斜板）+ 厚雪 + 煙囪
  for (const s of [-1, 1]) {
    const pl = add(root, box(hw / 2 + 0.9, 0.22, hd + 0.9), M(0x2e5d3a, { roughness: 0.7 }), hx + s * (hw / 4 + 0.15), 3.95, hz);
    pl.rotation.z = -s * 0.55;
    const sn = add(root, box(hw / 2 + 0.75, 0.2, hd + 0.75), snow, hx + s * (hw / 4 + 0.12), 4.13, hz, false);
    sn.rotation.z = -s * 0.55;
  }
  add(root, box(0.7, 1.6, 0.7), brick, hx + 0.9, 4.9, hz + 1.8);
  add(root, box(0.8, 0.2, 0.8), snow, hx + 0.9, 5.75, hz + 1.8, false);
  // 窗（暖黃）+ 門 + 售票窗（向西，即係向 Hub 中間）
  const win = GLOW(0xffd27a, 1.0);
  for (const zz of [hz - 1.8, hz + 1.8]) {
    add(root, box(0.08, 1.0, 1.0), win, hx - hw / 2 - 0.02, 1.9, zz, false);
    add(root, box(0.12, 0.12, 1.2), cream, hx - hw / 2 - 0.04, 2.45, zz, false);
    add(root, box(0.12, 0.12, 1.2), cream, hx - hw / 2 - 0.04, 1.35, zz, false);
    add(root, box(0.2, 0.15, 1.15), snow, hx - hw / 2 - 0.1, 2.55, zz, false);
  }
  add(root, box(0.1, 2.2, 1.2), M(0x1b5e20), hx - hw / 2 - 0.03, 1.1, hz, false); // 門
  add(root, sphere(0.07, 6, 5), M(GOLD, { metalness: 0.6 }), hx - hw / 2 - 0.1, 1.1, hz + 0.38, false);
  wreath(root, hx - hw / 2 - 0.12, 2.6, hz, 0.32, -PI / 2);
  // 月台嗰邊（東面）都有窗 + 售票窗
  add(root, box(0.08, 1.0, 1.6), win, hx + hw / 2 + 0.02, 1.9, hz, false);
  add(root, box(0.5, 0.1, 1.8), wood, hx + hw / 2 + 0.25, 1.35, hz, false);
  // 屋簷花環 + 燈（西面）
  const eaveW = [];
  swag(new THREE.Vector3(hx - hw / 2 - 0.3, 3.15, hz - hd / 2), new THREE.Vector3(hx - hw / 2 - 0.3, 3.15, hz), 0.35, 0.32, bulbs, eaveW);
  swag(new THREE.Vector3(hx - hw / 2 - 0.3, 3.15, hz), new THREE.Vector3(hx - hw / 2 - 0.3, 3.15, hz + hd / 2), 0.35, 0.32, bulbs, eaveW);
  add(root, box(0.2, 0.22, hd + 0.4), M(0x1e6b35, { roughness: 0.9 }), hx - hw / 2 - 0.15, 3.12, hz, false);
  // 屋頂大字牌「HOLLY STATION」（向西）
  const name = makeSign([{ text: '🚂 HOLLY STATION', size: 0.5 }], 4.6, 0.95, THEMES.green);
  name.position.set(hx - hw / 2 - 0.35, 3.75, hz);
  name.rotation.y = -PI / 2;
  live.add(name);
  addCollider(hx, hz - 1.6, 2.4);
  addCollider(hx, hz + 1.6, 2.4);
  // ---- 大時間牌（月台入口前面，向西）----
  const board = dynamicSign(4.4, 2.3);
  const bx = px0 - 1.5;
  const bz = S.boardZ - 7.6;
  board.mesh.position.set(bx, 2.6, bz);
  board.mesh.rotation.y = -PI / 2;
  live.add(board.mesh);
  for (const s of [-1, 1]) {
    add(root, box(0.22, 3.9, 0.22), M(0x1b5e20, { roughness: 0.5 }), bx + 0.1, 1.95, bz + s * 2.1);
    add(root, sphere(0.16, 8, 6), M(GOLD, { metalness: 0.5 }), bx + 0.1, 3.95, bz + s * 2.1, false);
  }
  add(root, box(0.3, 0.25, 4.7), M(0xa31515), bx + 0.1, 3.85, bz, false);
  add(root, box(0.36, 0.14, 4.6), snow, bx + 0.1, 4.03, bz, false);
  const wireB = [];
  swag(new THREE.Vector3(bx - 0.15, 3.75, bz - 2.2), new THREE.Vector3(bx - 0.15, 3.75, bz + 2.2), 0.3, 0.32, bulbs, wireB);
  addCollider(bx, bz - 2.1, 0.3);
  addCollider(bx, bz + 2.1, 0.3);
  // ---- 大時鐘（月台北端，柱上，兩面）----
  const clock = new THREE.Group();
  clock.position.set(S.platformX - 0.2, ph + 3.6, z0 + 0.8);
  live.add(clock);
  add(root, box(0.22, 3.4, 0.22), M(0x222222, { metalness: 0.4 }), S.platformX - 0.2, ph + 1.7, z0 + 0.8);
  add(clock, cyl(0.75, 0.75, 0.3, 20), M(GOLD, { metalness: 0.6, roughness: 0.3 }), 0, 0, 0).rotation.z = PI / 2;
  const hands = [];
  for (const s of [-1, 1]) {
    const face = add(clock, cyl(0.64, 0.64, 0.02, 20), M(0xfffbe8, { emissive: 0xfff3c4, emissiveIntensity: 0.35 }), s * 0.16, 0, 0, false);
    face.rotation.z = PI / 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      add(clock, box(0.03, i % 3 ? 0.06 : 0.12, 0.03), M(0x222222), s * 0.18, Math.cos(a) * 0.52, Math.sin(a) * 0.52, false).rotation.x = -a;
    }
    const hh = new THREE.Group();
    hh.position.x = s * 0.19;
    clock.add(hh);
    add(hh, box(0.04, 0.32, 0.06), M(0x222222), 0, 0.15, 0, false);
    const mh = new THREE.Group();
    mh.position.x = s * 0.2;
    clock.add(mh);
    add(mh, box(0.04, 0.5, 0.04), M(0xb71c1c), 0, 0.24, 0, false);
    hands.push({ hh, mh, s });
  }
  add(clock, box(0.4, 0.15, 1.7), snow, 0, 0.8, 0, false);
  add(clock, sphere(0.14, 8, 6), M(0xe53935), 0, 0.82, 0.7, false);
  // ---- 火車（到站／開走）----
  const train = buildHollyTrain();
  // 火車喺隧道入面嗰截唔好凸出圍牆外面：剪走北面隧道口以北、南面隧道口以南（世界座標 z）
  const clip = [new THREE.Plane(new THREE.Vector3(0, 0, 1), -(north + 0.2)), new THREE.Plane(new THREE.Vector3(0, 0, -1), south - 0.2)];
  train.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map((m) => Object.assign(m.clone(), { clippingPlanes: clip, clipShadows: true })) : Object.assign(o.material.clone(), { clippingPlanes: clip, clipShadows: true });
    o.onBeforeRender = (renderer) => (renderer.localClippingEnabled = true);
  });
  train.rotation.y = PI; // 車頭向 +z（由北面隧道入、南面隧道出）
  const L = train.userData.length;
  const stopFront = z1 - 2.2; // 停站：車頭位置
  const railY = 0.34;
  train.position.set(TX, railY, stopFront);
  train.visible = false;
  scene.add(train);
  // 蒸氣（一嚿嚿白雲）
  const puffMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
  const puffs = Array.from({ length: 36 }, () => {
    const sp = new THREE.Sprite(puffMat.clone());
    sp.visible = false;
    scene.add(sp);
    return { sp, life: 0, max: 1, v: new THREE.Vector3() };
  });
  let puffI = 0;
  const puff = (p, big = 1) => {
    const P = puffs[puffI++ % puffs.length];
    P.sp.position.copy(p);
    P.life = 0;
    P.max = 1.4 + Math.random() * 0.8 * big;
    P.v.set((Math.random() - 0.5) * 0.8 * big, 1.4 + Math.random() * 1.2, (Math.random() - 0.5) * 0.8 * big);
    P.size = 0.9 * big;
    P.sp.visible = true;
  };
  const st = { open: false, phase: 'gone', t: 0, puffT: 0 };
  const ARRIVE = 3.2;
  const LEAVE = 3.5;
  const DIST = 30;
  const chimneyWorld = new THREE.Vector3();
  const station = {
    train,
    boardSpot: { x: S.platformX, z: S.boardZ },
    setOpen(open) {
      if (open === st.open) return;
      st.open = open;
      if (open && (st.phase === 'gone' || st.phase === 'leaving')) {
        st.phase = 'arriving';
        st.t = 0;
        train.visible = true;
      } else if (!open && (st.phase === 'here' || st.phase === 'arriving')) {
        st.phase = 'leaving';
        st.t = 0;
      }
    },
    isHere: () => st.phase === 'here',
    setBoardText(lines) {
      const ls = (lines || []).map((l, i) => (typeof l === 'string' ? { text: l, size: i === 0 ? 0.24 : 0.17, color: i === 0 ? '#ffffff' : '#ffe082' } : l));
      board.draw(THEMES.red, [{ text: '🚂 HOLLY TRAIN', size: 0.2, color: '#c8e6c9' }, ...ls]);
    },
  };
  station.setBoardText(['NEXT TRAIN', 'every hour at :00']);
  const update = (dt, time) => {
    // 時鐘行真時間
    const now = new Date();
    const hA = ((now.getHours() % 12) + now.getMinutes() / 60) / 12;
    const mA = (now.getMinutes() + now.getSeconds() / 60) / 60;
    for (const h of hands) {
      h.hh.rotation.x = -h.s * hA * PI * 2;
      h.mh.rotation.x = -h.s * mA * PI * 2;
    }
    // 火車
    let speed = 0;
    if (st.phase === 'arriving') {
      st.t += dt;
      const k = Math.min(1, st.t / ARRIVE);
      const e = 1 - (1 - k) ** 3;
      train.position.z = stopFront - DIST * (1 - e);
      speed = (DIST * 3 * (1 - k) ** 2) / ARRIVE;
      if (k >= 1) {
        st.phase = 'here';
        train.updateMatrixWorld(true);
        chimneyWorld.copy(train.userData.chimney).applyMatrix4(train.matrixWorld);
        for (let i = 0; i < 6; i++) puff(chimneyWorld, 1.8);
      }
    } else if (st.phase === 'leaving') {
      st.t += dt;
      const k = Math.min(1, st.t / LEAVE);
      train.position.z = stopFront + DIST * k * k;
      speed = (DIST * 2 * k) / LEAVE;
      if (k >= 1) {
        st.phase = 'gone';
        train.visible = false;
      }
    }
    if (train.visible) {
      train.userData.animate(time, speed);
      st.puffT -= dt;
      if (st.puffT <= 0) {
        st.puffT = speed > 0.5 ? 0.12 : 0.7;
        train.updateMatrixWorld(true);
        chimneyWorld.copy(train.userData.chimney).applyMatrix4(train.matrixWorld);
        puff(chimneyWorld, speed > 0.5 ? 1.3 : 0.8);
      }
    }
    for (const P of puffs) {
      if (!P.sp.visible) continue;
      P.life += dt;
      const k = P.life / P.max;
      if (k >= 1) {
        P.sp.visible = false;
        continue;
      }
      P.sp.position.addScaledVector(P.v, dt);
      const s = P.size * (1 + k * 2.2);
      P.sp.scale.set(s, s, 1);
      P.sp.material.opacity = 0.75 * (1 - k);
    }
  };
  return { station, update, L };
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
  // 牆上花環（每隔一段，向 Hub 中間）
  for (let i = 1; i < 14; i++) {
    const a = a0 + ((a1 - a0) * (i + 0.5)) / 14;
    const p = ptAt(a);
    if (p.z > HUB.cz && Math.abs(p.x) < 6) continue;
    if (p.x > 31 && p.z > 5 && p.z < 44) continue; // 火車隧道附近
    wreath(root, HUB.cx + Math.cos(a) * (WALL_R + 0.05), 4.6, HUB.cz + Math.sin(a) * (WALL_R + 0.05), 0.75, -a - PI / 2);
  }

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
      for (let i = 0; i < 7; i++) {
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

  // 4) 拐杖糖燈柱：入口條路 + 去大門條路 + 上面條橫路
  const ringS = PLOT.maxZ + 1.5;
  for (const z of [2.5, 7.5, 12.6]) for (const s of [-1, 1]) candyLamp(root, s * 3.2, z, -s);
  for (let z = ringS + 3; z < HUB.cz + HUB.r - 4; z += 5.5) {
    if (Math.abs(z - WINTER_TREE.z) < WINTER_TREE.plazaR + 1.5) continue; // 🎄 廣場嗰段唔要（廣場自己有一圈）
    for (const s of [-1, 1]) candyLamp(root, s * 3.2, z, -s);
  }
  // 🎄 廣場四角拐杖糖燈柱（避開南北條路）
  for (const a of [PI * 0.2, PI * 0.8, PI * 1.2, PI * 1.8]) {
    const lr = WINTER_TREE.plazaR - 0.6;
    candyLamp(root, WINTER_TREE.x + Math.cos(a) * lr, WINTER_TREE.z + Math.sin(a) * lr, Math.cos(a) > 0 ? -1 : 1);
  }
  for (const x of [-22, -12, 12, 22]) candyLamp(root, x, 12.6, 1);

  // 5) 雪人 + 禮物堆
  // 雪人：廣場東西兩邊（向住廣場入口）
  snowman(root, 9.9, 40.8, 1.05, PI * 0.78);
  snowman(root, -9.9, 40.8, 0.95, PI * 1.22, 0x1b5e20);
  snowman(root, 12.6, 15.5, 0.9, PI * 0.6, 0xb71c1c);
  addCollider(9.9, 40.8, 0.8);
  addCollider(-9.9, 40.8, 0.75);
  addCollider(12.6, 15.5, 0.7);
  const pile = (x, z, n, seed) => {
    const r = seeded(seed);
    for (let i = 0; i < n; i++) {
      const p = buildPresent(i + seed, 0.7 + r() * 0.5);
      p.position.set(x + (r() - 0.5) * 1.6, 0.04, z + (r() - 0.5) * 1.6);
      p.rotation.y = r() * PI;
      live.add(p);
    }
  };
  pile(-4.8, 12.6, 4, 3);
  pile(11.4, 47.5, 3, 9);
  pile(-9.6, 54.2, 3, 12);

  // 6) 🎄 聖誕樹（喺 Christmas Plaza 中間）
  buildPlaza(root);
  const tree = buildTree(root, live, bulbs);
  // 7) 🚂 車站
  const S = buildStation(root, live, bulbs, scene);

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

  // 8) 落雪（喺 Hub 先見到）
  const SN = 1600;
  const rand = seeded(5);
  const sp = new Float32Array(SN * 3);
  const seeds = Array.from({ length: SN }, () => {
    const a = rand() * PI * 2;
    const rr = Math.sqrt(rand()) * (HUB.r + 4);
    return { x: HUB.cx + Math.cos(a) * rr, z: Math.max(-2, HUB.cz + Math.sin(a) * rr), y: rand() * 26, s: 0.5 + rand() * 0.9, p: rand() * 6 };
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
    const near = inHub || (camPos && inHubXZ(camPos.x, camPos.z, 25) && camPos.y < 40);
    live.visible = true;
    snowPts.visible = !!near;
    if (!near) return S.update(dt, time); // 火車照行（唔見都要轉狀態）
    groundMat.emissiveIntensity = 0.4 + Math.sin(time * 1.7) * 0.15;
    twinkle(time);
    tree.star.rotation.y = time * 0.6;
    tree.halo.material.opacity = 0.6 + Math.sin(time * 2.0) * 0.15;
    S.update(dt, time);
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
  return { update, tree: { x: WINTER_TREE.x, z: WINTER_TREE.z, r: WINTER_TREE.r }, station: S.station };
}
