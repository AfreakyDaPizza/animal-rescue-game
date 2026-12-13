// ⚔️🌠 Issue #38（2026-12-11）：Godfall 同 Starfall 嘅 12 隻寵物（方塊／Roblox 風格，全部魔法動物）
// ⚔️ Godfall（白金、金光、光環）：Halo Lamb、Sunfeather Dove（飛）、Marble Lion、Gilded Stag、Seraph Griffin（飛）、Aurelion（飛，Eternal 太陽龍）
// 🌠 Starfall（深藍、星光、水晶）：Stardust Bunny、Comet Fox、Nebula Jelly（飄）、Constellation Wolf、Orbit Whale（飛）、Astraeus（飛，Eternal 星河龍）
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height（大約幾高，名牌用）、userData.move
import * as THREE from 'three';
import { box, pivot, material, cuteEyes, ball, slab } from './modelKit.js';
import { quad, bigCat3, headBox, eyes2, blush2, mouth, earPoint, bodyDot, bodyStripe, nm, SIDE } from './animals30.js'; // 🐾 Issue #39 第 2 階段：公仔款
import { cyl } from './animals20v3.js';
import { hoofed } from './rodeoModels.js';

const PI = Math.PI;
const glowMat = (color, k = 1.4, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const metal = (color, extra = {}) => material(color, { metalness: 0.75, roughness: 0.28, ...extra });
function mbox(parent, w, h, d, m, x, y, z, round = 0.2) {
  const mesh = box(parent, w, h, d, 0xffffff, x, y, z, round);
  mesh.material = m?.isMaterial ? m : material(m); // 俾咗顏色數字都得
  return mesh;
}
function mesh(parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = true;
  parent.add(o);
  return o;
}
function walkLegs(legs, t, moving, speed = 7, amp = 0.5) {
  const sw = Math.sin(t * speed) * amp * moving;
  legs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw));
}
// 一團會飄嘅光粒（local 座標）：回傳 update(t)
let dotTex = null;
function dot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}
function sparkles(parent, n, { color = 0xffe9a8, size = 0.12, r = 1, h = 1.5, y0 = 0, speed = 0.3, swirl = 0.6 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: i * 2.399, k: (i * 0.618) % 1, s: 0.6 + ((i * 7) % 5) / 6, rr: 0.4 + ((i * 13) % 7) / 10 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, map: dot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  parent.add(pts);
  return (t) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const k = (s.k + t * speed * s.s) % 1;
      const a = s.a + t * swirl * s.s;
      pos[i * 3] = Math.cos(a) * r * s.rr;
      pos[i * 3 + 1] = y0 + k * h;
      pos[i * 3 + 2] = Math.sin(a) * r * s.rr;
    }
    geo.attributes.position.needsUpdate = true;
  };
}
// 成隻寵物「提亮」：冇自己發光嘅物料加少少同色自發光（Godfall 白金唔會灰、Starfall 深藍喺夜晚都睇到）
// 用自己一份 clone（唔郁 modelKit 共用嘅物料），同一個物料 + k 共用
const liftCache = new Map();
function lift(g, k) {
  g.traverse((o) => {
    if (!o.isMesh || !o.material?.isMeshStandardMaterial) return;
    const m = o.material;
    if (m.emissive.getHex() !== 0 || m.transparent) return;
    const key = `${m.uuid}|${k}`;
    if (!liftCache.has(key)) {
      const c = m.clone();
      c.emissive.copy(m.color).multiplyScalar(k);
      liftCache.set(key, c);
    }
    o.material = liftCache.get(key);
  });
  return g;
}
// 光環（金）
function halo(parent, r, tube, m, y) {
  const p = pivot(parent, 0, y, 0);
  mesh(p, new THREE.TorusGeometry(r, tube, 8, 32), m, 0, 0, 0, PI / 2);
  return p;
}
// 羽毛翼（一排長方塊，扇形）：回傳 pivot
function featherWing(parent, s, x, y, z, n, len, colors, tipM) {
  const w = pivot(parent, x, y, z);
  for (let i = 0; i < n; i++) {
    const f = pivot(w, s * i * 0.06, 0, i * 0.1);
    f.rotation.z = s * (PI / 2 - 0.15 - i * 0.12);
    f.rotation.y = s * (0.1 + i * 0.09); // 向後掃，唔係扇咁
    const l = len * (1 - i * 0.1);
    const fw = Math.max(0.16, len * 0.2); // 長翼嘅羽毛闊啲
    box(f, fw, l, 0.05, colors[i % colors.length], 0, l / 2, 0, 0.35);
    if (tipM) mbox(f, fw + 0.01, l * 0.22, 0.06, tipM, 0, l * 0.9, 0, 0.35);
  }
  return w;
}

// Issue #39 第 2 階段：用顏色做嘅零件（quad／hoofed 只收顏色）焊完之後換返做金屬／發光物料
function swapMats(g, map) {
  g.traverse((o) => {
    if (!o.isMesh || !o.material?.color || o.material.emissive?.getHex()) return;
    const m = map[o.material.color.getHex()];
    if (m) o.material = m;
  });
  return g;
}

// ================= ⚔️ Halo Lamb（Common）=================
// Issue #39 第 2 階段：公仔款 BB 羊：一嚿嚿羊毛、大眼識眨、面紅、垂耳、金蹄、金鈴頸圈、頭頂轉緊嘅光環、金色閃粉
export function buildHaloLambModel() {
  const WOOL = 0xfbf8ef;
  const WOOL2 = 0xefe7d3;
  const FACE = 0xf2dcc0;
  const GOLDC = 0xffc94b; // 換做 GOLD 金屬
  const GOLD = metal(0xffc94a, { emissive: 0x6a4000, emissiveIntensity: 0.3 });
  const haloM = glowMat(0xffd36b, 2);
  let hp = null;
  let fx = null;
  const g = quad({
    fur: WOOL, legH: 0.44, legW: 0.13, legPos: [0.17, -0.24, 0.26], legColor: FACE, legOpts: { foot: GOLDC, hoof: true, thigh: WOOL2 },
    body: { w: 0.62, h: 0.54, d: 0.8, y: 0.74 },
    neck: [0.94, -0.38], headAt: [0.06, -0.08], walkSpeed: 9, amp: 0.5, bob: 0.07, height: 1.2, blink: 1.9, look: 0.45, tailSpeed: 8, tailAmp: 0.3,
    more(p) {
      const B = p.B;
      for (let i = 0; i < 14; i++) { // 一嚿嚿羊毛
        const a = i * 2.4;
        ball(p.root, 0.17, 0.16, 0.17, i % 3 ? WOOL : WOOL2, Math.cos(a) * 0.27, B.y + 0.04 + ((i * 0.37) % 1) * 0.22, Math.sin(a) * 0.34);
      }
      ball(p.neck, 0.26, 0.22, 0.2, WOOL, 0, -0.08, 0.06);
      const H = headBox(p.head, 0.44, 0.42, 0.4, FACE);
      for (let i = 0; i < 5; i++) ball(p.head, 0.1, 0.09, 0.1, i % 2 ? WOOL2 : WOOL, -0.14 + i * 0.07, 0.22, H.z + (i % 2) * 0.06); // 頭頂羊毛
      const fz = H.fz(0, -0.08);
      ball(p.head, 0.12, 0.08, 0.06, 0xf8e8d2, 0, -0.1, fz - 0.02);
      ball(p.head, 0.035, 0.025, 0.02, 0xe8a0a0, 0, -0.07, fz - 0.07);
      mouth(p.head, 0, -0.14, fz - 0.06, 0.02);
      p.eyes = eyes2(p.head, H, 0.11, 0.03, 0.075, { iris: 0x8d6e63, lash: 0x6d4c41 });
      blush2(p.head, H, 0.16, -0.08, 0.04);
      for (const s of [-1, 1]) p.ears.push(earPoint(p.head, s * 0.22, 0.04, H.z + 0.04, 0.12, 0.2, FACE, 0xf0b8b0, 'ear' + SIDE[(s + 1) / 2], { tilt: 1.9, key: 'hlamb' })); // 垂耳
      box(p.neck, 0.36, 0.06, 0.34, GOLDC, 0, -0.06, 0.02, 0.4); // 金頸圈 + 鈴
      ball(p.neck, 0.06, 0.06, 0.06, GOLDC, 0, -0.14, -0.2);
      hp = halo(p.head, 0.17, 0.025, haloM, 0.42);
      hp.userData.noSaddle = true;
      const t = nm(pivot(p.root, 0, B.y + 0.1, 0.44), 'tail0');
      ball(t, 0.1, 0.1, 0.1, WOOL, 0, 0, 0.04);
      p.tail = [t];
      fx = sparkles(p.g, 10, { color: 0xffe08a, size: 0.08, r: 0.6, h: 1.2, y0: 0.3 });
      p.anim = (tt) => {
        hp.rotation.y = tt * 1.6;
        hp.position.y = 0.42 + Math.sin(tt * 2) * 0.03;
        haloM.emissiveIntensity = 1.8 + Math.sin(tt * 3) * 0.4;
        fx(tt);
      };
    },
  });
  swapMats(g, { [GOLDC]: GOLD });
  g.scale.setScalar(1.35);
  lift(g, 0.16);
  return g;
}

// ================= ⚔️ Sunfeather Dove（Rare，飛）=================
export function buildSunfeatherDoveModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const W = 0xfdfbf5;
  const W2 = 0xf0e9da;
  const GOLDM = glowMat(0xffc94a, 0.8);
  const sunM = glowMat(0xffd36b, 1.8);
  const body = pivot(root, 0, 0, 0);
  ball(body, 0.22, 0.2, 0.32, W, 0, 0, 0);
  ball(body, 0.18, 0.16, 0.2, W2, 0, -0.05, -0.12);
  const head = pivot(body, 0, 0.14, -0.28);
  ball(head, 0.14, 0.14, 0.14, W, 0, 0, 0);
  cuteEyes(head, 0.07, 0.03, -0.13, 0.07, { iris: 0x5d4037 });
  mesh(head, new THREE.ConeGeometry(0.04, 0.12, 4), GOLDM, 0, -0.02, -0.18, -PI / 2);
  // 頭後面一圈太陽光芒
  const crest = pivot(head, 0, 0.02, 0.08);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * PI;
    mesh(crest, new THREE.BoxGeometry(0.03, 0.14, 0.02), sunM, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0, 0, 0, a - PI / 2);
  }
  const wings = [-1, 1].map((s) => ({ s, w: featherWing(body, s, s * 0.18, 0.06, -0.02, 5, 0.42, [W, W2], GOLDM) }));
  const tail = pivot(body, 0, 0.02, 0.28);
  for (let i = 0; i < 5; i++) {
    const f = pivot(tail, (i - 2) * 0.05, 0, 0);
    f.rotation.set(PI / 2 - 0.2, (i - 2) * 0.25, 0);
    box(f, 0.07, 0.3, 0.03, i % 2 ? W2 : W, 0, 0.15, 0, 0.4);
    mbox(f, 0.075, 0.07, 0.035, GOLDM, 0, 0.29, 0, 0.4);
  }
  const feet = [-1, 1].map((s) => {
    const f = pivot(body, s * 0.07, -0.16, 0.02);
    box(f, 0.03, 0.1, 0.03, 0xe0a060, 0, -0.05, 0, 0.3);
    return f;
  });
  const trail = pivot(root, 0, -0.2, 0.3);
  const fx = sparkles(trail, 14, { color: 0xffe08a, size: 0.08, r: 0.3, h: 0.8, speed: 0.6 });
  const FLY_Y = 1.6;
  g.userData.animate = (t) => {
    const flying = g.userData.flying !== false;
    root.position.y = flying ? FLY_Y + Math.sin(t * 2.2) * 0.12 : 0.24;
    wings.forEach(({ w, s }) => (w.rotation.z = flying ? s * (Math.sin(t * 9) * 0.7) : s * -1.3));
    feet.forEach((f) => (f.rotation.x = flying ? 0.7 : 0));
    head.rotation.y = Math.sin(t * 0.8) * 0.3;
    crest.rotation.z = Math.sin(t * 1.5) * 0.1;
    sunM.emissiveIntensity = 1.6 + Math.sin(t * 3) * 0.4;
    fx(t);
  };
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.scale.setScalar(1.6);
  g.userData.height = 2.0; // 未計 scale（animalModels 會乘）
  lift(g, 0.16);
  return g;
}

// ================= ⚔️ Marble Lion（Epic）：白雲石獅子 =================
// Issue #39 第 2 階段：公仔款（大眼金色眼珠、識眨眼、面紅），白雲石身、一層層金鬃毛、身上發金光嘅裂紋、金腰帶、金尾毛、頭頂光環
export function buildMarbleLionModel() {
  const MARBLE = 0xf4f0e6;
  const GOLDC = 0xffc63e;
  const GOLD2C = 0xffdf7b;
  const CRACKC = 0xffcf5b;
  const GOLD = metal(0xffc63d, { emissive: 0x7a4a00, emissiveIntensity: 0.35 });
  const GOLD2 = metal(0xffdf7a, { emissive: 0x8a5a00, emissiveIntensity: 0.3 });
  const crackM = glowMat(0xffcf5a, 1.6);
  const haloM = glowMat(0xffd36b, 2);
  let hp = null;
  let fx = null;
  let mane = null;
  const g = bigCat3({
    key: 'marblelion', fur: MARBLE, belly: 0xfbf8f0, iris: 0xe0a020, nose: 0x8d7d6a, pad: 0xfbf8f0, legC: MARBLE,
    tail: { n: 6, seg: 0.2, r0: 0.07, r1: 0.06, colors: () => MARBLE, bend: -0.12, first: 1.0 },
    more(p) {
      const H = p.H;
      mane = pivot(p.head, 0, -0.04, H.z + 0.12); // 一層層金鬃毛
      ball(mane, 0.6, 0.58, 0.3, GOLDC, 0, 0, 0.08);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * PI * 2;
        ball(mane, 0.16, 0.16, 0.15, k % 2 ? GOLDC : GOLD2C, Math.cos(a) * 0.52, Math.sin(a) * 0.5, -0.02);
      }
      ball(p.neck, 0.48, 0.54, 0.46, GOLDC, 0, -0.12, 0.1);
      bodyStripe(p, 0.05, -40, 220, 0.1, GOLDC); // 金腰帶
      bodyStripe(p, 0.12, -40, 220, 0.03, GOLD2C);
      for (const [s, u, y, h] of [[1, 0.25, 0.04, 0.3], [-1, -0.15, -0.04, 0.24], [1, -0.3, 0.1, 0.18]]) { // 發金光嘅裂紋
        const c = box(p.root, 0.02, h, 0.035, CRACKC, s * 0.355, p.B.y + y, p.B.z + u * p.B.d, 0.3);
        c.rotation.x = 0.4 * s;
      }
      ball(p.tail[5], 0.11, 0.11, 0.16, GOLDC, 0, 0, 0.24); // 金尾毛
      hp = halo(p.head, 0.24, 0.035, haloM, 0.62);
      hp.userData.noSaddle = true;
      fx = sparkles(p.g, 12, { color: 0xffe08a, size: 0.12, r: 0.6, h: 1.4, y0: 0.1 });
      p.anim = (tt) => {
        mane.rotation.z = Math.sin(tt * 1.5) * 0.05;
        hp.rotation.y = tt;
        crackM.emissiveIntensity = 1.4 + Math.sin(tt * 2 + 1) * 0.5;
        fx(tt);
      };
    },
  });
  swapMats(g, { [GOLDC]: GOLD, [GOLD2C]: GOLD2, [CRACKC]: crackM });
  g.scale.setScalar(2.1); // 以前 1.7 × 高 2.0 = 3.4 米，而家 1.62 × 2.1 ≈ 3.4 米
  lift(g, 0.16);
  return g;
}

// ================= ⚔️ Gilded Stag（Legendary）：金角白鹿 =================
// Issue #39 第 2 階段：公仔款（大眼長眼睫毛、識眨眼、面紅），雪白身、背上發光白點、發光金角（尖頭鑽石）、金蹄、頭頂光環、金色閃粉
export function buildGildedStagModel() {
  const F = 0xf7f1e3;
  const F2 = 0xe6dcc6;
  const HOOFC = 0xffc63f;
  const ANTC = 0xffd36c;
  const SPOTC = 0xfff2b1;
  const HOOF = metal(0xffc63d, { emissive: 0x6a4000, emissiveIntensity: 0.3 });
  const antM = glowMat(0xffd36b, 1.3, { metalness: 0.5 });
  const spotM = glowMat(0xfff2b0, 1.4);
  const haloM = glowMat(0xfff6d8, 2.2);
  let hp = null;
  let fx = null;
  const g = hoofed({
    key: 'gstag', fur: F, legH: 1.0, legW: 0.16, legPos: [0.2, -0.42, 0.42], legColor: F2, legOpts: { foot: HOOFC, hoof: true, thigh: F },
    body: { w: 0.6, h: 0.56, d: 1.16, y: 1.28 }, belly: 0xfffbf0,
    neckAt: [1.46, -0.48], neckSegs: [[0.42, 0.55]], neckW: 0.3,
    head: { w: 0.46, h: 0.44, d: 0.48 }, muzzle: { w: 0.3, h: 0.24, d: 0.3, color: F2 }, iris: 0x6d4c41, lash: 0x5d4037,
    ears: { w: 0.13, h: 0.24, inner: 0xf0c8c0, tilt: 1.1, x: 0.4, y: 0.24 },
    tail: { y: 1.48, z: 0.58, n: 1, seg: 0.1, r0: 0.06, r1: 0.06, colors: () => 0xffffff, first: -0.2, tuft: [0.09, 0.12, 0xffffff] },
    walkSpeed: 7, amp: 0.5, height: 2.1, blink: 1.4,
    more(p, H) {
      for (let i = 0; i < 7; i++) bodyDot(p.root, p.B, i % 3 - 1, -0.36 + i * 0.12, (i % 2 ? 0.18 : -0.12), 0.04, 0.04, SPOTC); // 發光白點
      for (const s of [-1, 1]) { // 金角：主枝 + 三條分叉 + 尖頭鑽石
        const ant = nm(pivot(p.head, s * 0.1, 0.2, H.z + 0.08), 'antler' + SIDE[(s + 1) / 2]);
        ant.rotation.set(-0.2, 0, s * -0.35);
        cyl(ant, 0.025, 0.035, 0.62, ANTC, 0, 0.31, 0, 8);
        for (let k = 0; k < 3; k++) {
          const br = pivot(ant, 0, 0.18 + k * 0.17, 0);
          br.rotation.set(k % 2 ? -0.7 : 0.2, 0, s * -(0.8 - k * 0.15));
          cyl(br, 0.018, 0.026, 0.3 - k * 0.04, ANTC, 0, (0.3 - k * 0.04) / 2, 0, 8);
        }
        mesh(ant, new THREE.OctahedronGeometry(0.05, 0), haloM, 0, 0.66, 0);
      }
      hp = halo(p.head, 0.3, 0.025, haloM, 0.8);
      hp.userData.noSaddle = true;
      fx = sparkles(p.g, 16, { color: 0xffe08a, size: 0.12, r: 1.0, h: 2.8, y0: 0.2 });
      p.anim = (tt) => {
        hp.rotation.y = tt * 0.8;
        antM.emissiveIntensity = 1.1 + Math.sin(tt * 2) * 0.35;
        fx(tt);
      };
    },
  });
  swapMats(g, { [HOOFC]: HOOF, [ANTC]: antM, [SPOTC]: spotM });
  g.scale.setScalar(2.0);
  lift(g, 0.16);
  return g;
}

// ================= ⚔️ Seraph Griffin（Mythic，飛）：鷹頭獅身、四隻翼 =================
export function buildSeraphGriffinModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const W = 0xfbf8f0;
  const W2 = 0xe9dfc9;
  const LION = 0xf3dcae;
  const GOLDM = metal(0xffc63d, { emissive: 0x7a4a00, emissiveIntensity: 0.4 });
  const tipM = glowMat(0xffd36b, 1.2);
  const eyeM = glowMat(0x7fd8ff, 2);
  const haloM = glowMat(0xffd36b, 2.2);
  const body = pivot(root, 0, 0, 0);
  box(body, 0.7, 0.62, 1.3, LION, 0, 0, 0.1, 0.42);
  box(body, 0.66, 0.58, 0.5, W, 0, 0.06, -0.42, 0.45); // 心口羽毛
  const legs = [[-0.24, -0.4, true], [0.24, -0.4, true], [-0.24, 0.55, false], [0.24, 0.55, false]].map(([x, z, eagle]) => {
    const hip = pivot(body, x, -0.2, z);
    box(hip, 0.2, 0.5, 0.22, eagle ? W2 : LION, 0, -0.25, 0, 0.35);
    mbox(hip, 0.22, 0.08, 0.28, GOLDM, 0, -0.5, -0.04, 0.3);
    return hip;
  });
  const head = pivot(body, 0, 0.48, -0.78);
  box(head, 0.42, 0.42, 0.44, W, 0, 0, 0, 0.42);
  mesh(head, new THREE.ConeGeometry(0.1, 0.3, 4), GOLDM, 0, -0.04, -0.32, -PI / 2 - 0.3, PI / 4);
  for (const s of [-1, 1]) {
    mbox(head, 0.1, 0.06, 0.04, eyeM, s * 0.13, 0.06, -0.22, 0.3);
    const tuft = pivot(head, s * 0.15, 0.2, 0.15);
    tuft.rotation.set(-0.6, 0, s * -0.4);
    box(tuft, 0.07, 0.3, 0.07, W2, 0, 0.14, 0, 0.4);
  }
  const hp = halo(head, 0.3, 0.035, haloM, 0.48);
  // 四隻翼：大翼兩隻 + 細翼兩隻（下面）
  const big = [-1, 1].map((s) => ({ s, w: featherWing(body, s, s * 0.32, 0.25, -0.2, 7, 1.5, [W, W2], tipM) }));
  const small = [-1, 1].map((s) => ({ s, w: featherWing(body, s, s * 0.32, 0.0, 0.35, 5, 0.9, [W2, W], tipM) }));
  const tail = pivot(body, 0, 0.05, 0.75);
  tail.rotation.x = 0.8;
  box(tail, 0.09, 0.8, 0.09, LION, 0, 0.4, 0, 0.4);
  mbox(tail, 0.2, 0.25, 0.2, GOLDM, 0, 0.85, 0, 0.45);
  const fx = sparkles(root, 18, { color: 0xfff0b0, size: 0.14, r: 1.2, h: 2.4, y0: -1.2 });
  const FLY_Y = 2.2;
  g.userData.animate = (t) => {
    const flying = g.userData.flying !== false;
    root.position.y = flying ? FLY_Y + Math.sin(t * 1.8) * 0.2 : 0.75;
    big.forEach(({ w, s }) => (w.rotation.z = flying ? s * Math.sin(t * 4.5) * 0.65 : s * -1.25));
    small.forEach(({ w, s }) => (w.rotation.z = flying ? s * Math.sin(t * 4.5 + 0.8) * 0.5 : s * -1.35));
    legs.forEach((l, i) => (l.rotation.x = flying ? (i < 2 ? -0.6 : 0.7) : 0));
    head.rotation.y = Math.sin(t * 0.6) * 0.25;
    tail.rotation.z = Math.sin(t * 2) * 0.3;
    hp.rotation.y = t;
    fx(t);
  };
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.scale.setScalar(2.6);
  g.userData.height = 2.9; // 未計 scale（animalModels 會乘）
  lift(g, 0.16);
  return g;
}

// ================= ⚔️ Aurelion（Eternal，飛）：跌落凡間嘅太陽龍，身邊轉住光環 =================
export function buildAurelionModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const S1 = material(0xfaf4e4, { roughness: 0.3, metalness: 0.3 });
  const S2 = material(0xe8dbbb, { roughness: 0.35, metalness: 0.35 });
  const GOLDM = metal(0xffc63d, { emissive: 0x8a5200, emissiveIntensity: 0.45 });
  const memM = new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffb300, emissiveIntensity: 0.55, side: THREE.DoubleSide, roughness: 0.4 });
  const coreM = glowMat(0xfff2b0, 2.6);
  const eyeM = glowMat(0xfff6d8, 3);
  const haloM = glowMat(0xffd36b, 2.2);
  const body = pivot(root, 0, 0, 0);
  box(body, 1.3, 1.2, 2.1, 0xffffff, 0, 0, 0, 0.42).material = S1;
  mbox(body, 1.0, 0.5, 1.7, S2, 0, -0.5, 0, 0.42);
  for (let i = 0; i < 6; i++) mbox(body, 0.18, 0.28, 0.2, GOLDM, 0, 0.66, -0.8 + i * 0.32, 0.3); // 背脊金刺
  const core = mesh(body, new THREE.OctahedronGeometry(0.28, 0), coreM, 0, -0.1, -1.07);
  // 頸（幾節）+ 頭
  const neck = [];
  let np = pivot(body, 0, 0.35, -0.95);
  const NECK_BEND = [0.45, 0.12, -0.2, -0.32]; // 先向上、再向前（S 形）
  for (let i = 0; i < 4; i++) {
    const p = pivot(np, 0, i ? 0.16 : 0, i ? -0.34 : 0);
    p.rotation.x = NECK_BEND[i];
    mbox(p, 0.6 - i * 0.05, 0.42, 0.55, i % 2 ? S2 : S1, 0, 0.16, -0.05, 0.4);
    mbox(p, 0.14, 0.2, 0.16, GOLDM, 0, 0.42, 0.1, 0.3);
    neck.push(p);
    np = p;
  }
  const head = pivot(np, 0, 0.12, -0.5);
  head.rotation.x = -0.05;
  mbox(head, 0.7, 0.55, 0.85, S1, 0, 0, -0.1, 0.38);
  mbox(head, 0.5, 0.32, 0.55, S2, 0, -0.15, -0.6, 0.35); // 口鼻
  const jaw = pivot(head, 0, -0.28, -0.25);
  mbox(jaw, 0.46, 0.14, 0.62, S2, 0, -0.04, -0.28, 0.35);
  for (const s of [-1, 1]) {
    mbox(head, 0.16, 0.08, 0.05, eyeM, s * 0.24, 0.1, -0.5, 0.3);
    for (let k = 0; k < 3; k++) { // 金角（向後彎）
      const h = pivot(head, s * (0.2 + k * 0.06), 0.25, 0.15 + k * 0.12);
      h.rotation.set(0.9 + k * 0.15, 0, s * -0.35);
      mesh(h, new THREE.ConeGeometry(0.08 - k * 0.015, 0.7 - k * 0.15, 5), GOLDM, 0, 0.32, 0);
    }
  }
  // 頭頂皇冠光環
  const crown = halo(head, 0.42, 0.05, haloM, 0.55);
  crown.rotation.x = 0.35;
  // 翼：骨（金）+ 膜（半透明金）
  const wings = [-1, 1].map((s) => {
    const w = pivot(body, s * 0.55, 0.45, -0.3);
    mbox(w, 3.6, 0.16, 0.16, GOLDM, s * 1.8, 0, 0, 0.3);
    mesh(w, new THREE.ConeGeometry(0.12, 0.6, 5), GOLDM, s * 3.85, 0.1, 0, 0, 0, -s * 1.2); // 翼尖爪
    const pts = [[0, 0.1], [3.6, 0.1], [4.3, -0.7], [3.4, -2.2], [2.5, -1.7], [1.6, -2.7], [0.8, -1.9], [0.1, -1.4]].map(([x, y]) => [s * x, y]);
    const m = slab(w, pts, 0.04, 0xffffff, { plane: 'flat', smooth: false, extra: memM, key: `aurelion-wing-${s}` });
    m.position.set(0, -0.02, -0.0);
    for (let k = 1; k <= 3; k++) mbox(w, 0.07, 0.07, 2.0 + k * 0.15, GOLDM, s * (0.8 + k * 0.85), 0, 0.95 + k * 0.08, 0.3);
    return { w, s };
  });
  const legs = [[-0.45, -0.6], [0.45, -0.6], [-0.45, 0.6], [0.45, 0.6]].map(([x, z]) => {
    const hip = pivot(body, x, -0.45, z);
    mbox(hip, 0.35, 0.6, 0.4, S1, 0, -0.3, 0, 0.35);
    mbox(hip, 0.38, 0.12, 0.5, GOLDM, 0, -0.62, -0.05, 0.3);
    return hip;
  });
  // 尾（好多節，尾尖係太陽刃）
  const tail = [];
  let tp = pivot(body, 0, 0.05, 1.0);
  for (let i = 0; i < 7; i++) {
    const p = pivot(tp, 0, 0, i ? 0.42 : 0);
    mbox(p, 0.5 - i * 0.05, 0.42 - i * 0.04, 0.48, i % 2 ? S2 : S1, 0, 0, 0.2, 0.4);
    if (i % 2 === 0) mbox(p, 0.1, 0.2, 0.14, GOLDM, 0, 0.26 - i * 0.02, 0.2, 0.3);
    tail.push(p);
    tp = p;
  }
  mesh(tp, new THREE.OctahedronGeometry(0.35, 0), coreM, 0, 0, 0.6);
  // 身後一個大太陽光環（兩層，反方向轉）
  const sun = pivot(root, 0, 0.8, 0.6);
  const r1 = mesh(sun, new THREE.TorusGeometry(1.8, 0.07, 8, 48), haloM);
  const r2 = mesh(sun, new THREE.TorusGeometry(2.2, 0.04, 6, 48), haloM);
  const rays = pivot(sun, 0, 0, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    mesh(rays, new THREE.ConeGeometry(0.08, 0.5, 4), coreM, Math.cos(a) * 2.0, Math.sin(a) * 2.0, 0, 0, 0, a - PI / 2);
  }
  const fx = sparkles(g, 24, { color: 0xffe08a, size: 0.2, r: 2.2, h: 4, y0: 0.5 });
  const FLY_Y = 2.6;
  g.userData.animate = (t) => {
    const flying = g.userData.flying !== false;
    root.position.y = flying ? FLY_Y + Math.sin(t * 1.4) * 0.25 : 1.2;
    wings.forEach(({ w, s }) => (w.rotation.z = flying ? s * (0.3 + Math.sin(t * 2.8) * 0.45) : s * 0.9));
    legs.forEach((l, i) => (l.rotation.x = flying ? 0.6 : Math.sin(t * 3 + i) * 0.05));
    neck.forEach((p, i) => (p.rotation.y = Math.sin(t * 0.8 - i * 0.4) * 0.08));
    jaw.rotation.x = Math.max(0, Math.sin(t * 0.9)) * 0.25;
    tail.forEach((p, i) => {
      p.rotation.y = Math.sin(t * 1.6 - i * 0.5) * 0.18;
      p.rotation.x = 0.04 + Math.sin(t * 1.2 - i * 0.4) * 0.05; // 尾微微向下垂
    });
    r1.rotation.z = t * 0.5;
    r2.rotation.z = -t * 0.35;
    rays.rotation.z = t * 0.2;
    crown.rotation.y = t;
    core.rotation.y = t * 2;
    coreM.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.6;
    fx(t);
  };
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.scale.setScalar(3.6);
  g.userData.height = 3.9; // 未計 scale（animalModels 會乘）
  lift(g, 0.16);
  return g;
}

// ================= 🌠 Stardust Bunny（Common）=================
export function buildStardustBunnyModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const F = 0x3f51b5;
  const F2 = 0x5c6bc0;
  const BELLY = 0xd1d9ff;
  const starM = glowMat(0xffffff, 2.2);
  const tipM = glowMat(0x7fe9ff, 1.8);
  const body = pivot(root, 0, 0.42, 0);
  ball(body, 0.32, 0.3, 0.38, F, 0, 0, 0.02);
  ball(body, 0.22, 0.22, 0.2, BELLY, 0, -0.04, -0.2);
  for (let i = 0; i < 9; i++) mesh(body, new THREE.OctahedronGeometry(0.035, 0), starM, Math.cos(i * 2.1) * 0.26, 0.12 + ((i * 0.37) % 1) * 0.12, 0.05 + Math.sin(i * 2.1) * 0.28);
  const legs = [[-0.14, -0.2], [0.14, -0.2], [-0.16, 0.2], [0.16, 0.2]].map(([x, z], i) => {
    const hip = pivot(root, x, 0.24, z);
    ball(hip, 0.09, 0.12, i < 2 ? 0.1 : 0.16, F2, 0, -0.12, i < 2 ? 0 : -0.04);
    return hip;
  });
  const head = pivot(root, 0, 0.72, -0.24);
  ball(head, 0.24, 0.22, 0.22, F, 0, 0, 0);
  ball(head, 0.12, 0.08, 0.06, BELLY, 0, -0.07, -0.18);
  cuteEyes(head, 0.1, 0.03, -0.19, 0.1, { iris: 0x4fc3f7 });
  ball(head, 0.035, 0.025, 0.02, 0xff9ec4, 0, -0.04, -0.22);
  const ears = [-1, 1].map((s) => {
    const e = pivot(head, s * 0.1, 0.16, 0.02);
    e.rotation.z = s * -0.15;
    box(e, 0.1, 0.42, 0.06, F2, 0, 0.21, 0, 0.45);
    box(e, 0.05, 0.3, 0.02, 0xb39ddb, 0, 0.19, -0.03, 0.45);
    mbox(e, 0.105, 0.1, 0.065, tipM, 0, 0.42, 0, 0.45);
    return e;
  });
  const tail = pivot(root, 0, 0.45, 0.36);
  ball(tail, 0.1, 0.1, 0.1, 0xffffff, 0, 0, 0, glowMat(0xe8f7ff, 1.2));
  const fx = sparkles(g, 12, { color: 0x9fe6ff, size: 0.08, r: 0.5, h: 1.0, y0: 0.2 });
  g.userData.animate = (t, moving) => {
    const hop = Math.abs(Math.sin(t * 8)) * (0.12 * moving + 0.02);
    root.position.y = hop;
    legs.forEach((l, i) => (l.rotation.x = (i < 2 ? 1 : -1) * Math.sin(t * 8) * 0.5 * moving));
    ears.forEach((e, i) => (e.rotation.x = Math.sin(t * 3 + i) * 0.15 - hop * 1.5));
    head.rotation.y = Math.sin(t * 0.9) * 0.2;
    tipM.emissiveIntensity = 1.5 + Math.sin(t * 4) * 0.5;
    fx(t);
  };
  g.userData.move = 'walk';
  g.scale.setScalar(1.6);
  g.userData.height = 1.0; // 未計 scale（animalModels 會乘）
  lift(g, 0.3);
  return g;
}

// ================= 🌠 Comet Fox（Rare）：尾巴係一條彗星 =================
export function buildCometFoxModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const F = 0x7a5ad6;
  const F2 = 0x5338a8;
  const W = 0xeef0ff;
  const starM = glowMat(0xffe58a, 2.4);
  const tailM = new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const legs = [[-0.14, -0.3], [0.14, -0.3], [-0.14, 0.3], [0.14, 0.3]].map(([x, z]) => {
    const hip = pivot(root, x, 0.48, z);
    box(hip, 0.12, 0.44, 0.12, F2, 0, -0.22, 0, 0.35);
    box(hip, 0.13, 0.08, 0.15, W, 0, -0.44, -0.01, 0.35);
    return hip;
  });
  const body = pivot(root, 0, 0.6, 0);
  box(body, 0.4, 0.36, 0.85, F, 0, 0, 0, 0.42);
  box(body, 0.32, 0.18, 0.6, W, 0, -0.14, -0.05, 0.42);
  const head = pivot(root, 0, 0.82, -0.48);
  box(head, 0.38, 0.32, 0.34, F, 0, 0, 0, 0.42);
  box(head, 0.18, 0.15, 0.24, W, 0, -0.07, -0.24, 0.4);
  box(head, 0.06, 0.05, 0.03, 0x1a1a1a, 0, -0.02, -0.37, 0.4);
  cuteEyes(head, 0.1, 0.04, -0.17, 0.09, { iris: 0x7fe9ff });
  for (const s of [-1, 1]) {
    const ear = pivot(head, s * 0.12, 0.16, 0.02);
    ear.rotation.z = s * -0.2;
    mesh(ear, new THREE.ConeGeometry(0.08, 0.26, 4), material(F), 0, 0.12, 0, 0, PI / 4);
    mesh(ear, new THREE.ConeGeometry(0.04, 0.16, 4), glowMat(0x7fe9ff, 1.3), 0, 0.1, -0.03, 0, PI / 4);
  }
  mesh(head, new THREE.OctahedronGeometry(0.05, 0), starM, 0, 0.12, -0.17); // 額頭星
  // 尾：幾節毛 + 尾尖彗星（發光頭 + 長長光尾）
  const tail = pivot(root, 0, 0.7, 0.42);
  tail.rotation.x = -0.9;
  box(tail, 0.18, 0.5, 0.18, F, 0, 0.22, 0, 0.45);
  box(tail, 0.2, 0.25, 0.2, W, 0, 0.55, 0, 0.45);
  const comet = pivot(tail, 0, 0.72, 0);
  mesh(comet, new THREE.IcosahedronGeometry(0.13, 1), starM);
  const streak = mesh(comet, new THREE.ConeGeometry(0.16, 1.4, 10, 1, true), tailM, 0, 0.75, 0);
  streak.castShadow = false;
  const fx = sparkles(comet, 14, { color: 0xbfefff, size: 0.08, r: 0.15, h: 1.2, speed: 0.8, swirl: 0.2 });
  g.userData.animate = (t, moving) => {
    walkLegs(legs, t, moving, 9, 0.6);
    root.position.y = Math.abs(Math.sin(t * 9)) * 0.04 * moving;
    head.rotation.y = Math.sin(t * 0.8) * 0.25 * (1 - moving);
    tail.rotation.z = Math.sin(t * 2.4) * 0.35;
    tail.rotation.x = -0.9 + Math.sin(t * 1.7) * 0.1;
    streak.material.opacity = 0.45 + Math.sin(t * 6) * 0.15;
    fx(t);
  };
  g.userData.move = 'walk';
  g.scale.setScalar(1.9);
  g.userData.height = 1.0; // 未計 scale（animalModels 會乘）
  lift(g, 0.3);
  return g;
}

// ================= 🌠 Nebula Jelly（Epic，飄）=================
export function buildNebulaJellyModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const bellM = new THREE.MeshStandardMaterial({ color: 0xb388ff, emissive: 0x7c4dff, emissiveIntensity: 0.8, transparent: true, opacity: 0.72, roughness: 0.15, side: THREE.DoubleSide });
  const innerM = glowMat(0x7fe9ff, 1.6, { transparent: true, opacity: 0.85 });
  const starM = glowMat(0xffffff, 2.4);
  const tentM = glowMat(0xd1b3ff, 1.2, { transparent: true, opacity: 0.85 });
  const bell = pivot(root, 0, 0, 0);
  mesh(bell, new THREE.SphereGeometry(0.6, 20, 12, 0, PI * 2, 0, PI / 2), bellM);
  mesh(bell, new THREE.TorusGeometry(0.58, 0.05, 8, 32), innerM, 0, 0.01, 0, PI / 2);
  mesh(bell, new THREE.SphereGeometry(0.28, 14, 10), innerM, 0, 0.18, 0);
  for (let i = 0; i < 10; i++) mesh(bell, new THREE.OctahedronGeometry(0.035, 0), starM, Math.cos(i * 2.3) * 0.35, 0.2 + ((i * 0.41) % 1) * 0.25, Math.sin(i * 2.3) * 0.35);
  cuteEyes(bell, 0.15, 0.22, -0.52, 0.12, { iris: 0x4fc3f7 });
  // 觸手（一串串小節，波浪咁郁）
  const tents = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2;
    let p = pivot(bell, Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
    const segs = [];
    for (let i = 0; i < 6; i++) {
      const s = pivot(p, 0, i ? -0.2 : 0, 0);
      mbox(s, 0.06, 0.2, 0.06, tentM, 0, -0.1, 0, 0.4);
      segs.push(s);
      p = s;
    }
    mesh(p, new THREE.OctahedronGeometry(0.05, 0), starM, 0, -0.22, 0);
    tents.push({ segs, a });
  }
  const fx = sparkles(g, 16, { color: 0xd1b3ff, size: 0.1, r: 0.7, h: 2.2, y0: 0.2, speed: 0.25 });
  const FLY_Y = 2.0;
  g.userData.animate = (t) => {
    const pulse = Math.sin(t * 2.2);
    root.position.y = FLY_Y + pulse * 0.18;
    bell.scale.set(1 + pulse * 0.06, 1 - pulse * 0.08, 1 + pulse * 0.06);
    tents.forEach(({ segs, a }, k) => segs.forEach((s, i) => {
      s.rotation.x = Math.sin(t * 2.2 - i * 0.6 + k) * 0.16 * Math.cos(a);
      s.rotation.z = Math.sin(t * 2.2 - i * 0.6 + k) * 0.16 * Math.sin(a);
    }));
    bellM.emissiveIntensity = 0.7 + pulse * 0.2;
    innerM.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.4;
    fx(t);
  };
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.scale.setScalar(1.8);
  g.userData.height = 2.6; // 未計 scale（animalModels 會乘）
  lift(g, 0.3);
  return g;
}

// ================= 🌠 Constellation Wolf（Legendary）：身上嘅星連成星座 =================
export function buildConstellationWolfModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const F = material(0x2e3f9e, { roughness: 0.5 });
  const F2 = material(0x4a5fc8, { roughness: 0.5 });
  const crystM = new THREE.MeshStandardMaterial({ color: 0x9fe6ff, emissive: 0x3fb8e6, emissiveIntensity: 1.1, flatShading: true, roughness: 0.15 });
  const starM = glowMat(0xffffff, 2.8);
  const lineM = glowMat(0x9fe6ff, 2.0);
  const eyeM = glowMat(0x7fe9ff, 3);
  const moonM = glowMat(0xe8ecff, 2);
  const legs = [[-0.2, -0.45], [0.2, -0.45], [-0.2, 0.45], [0.2, 0.45]].map(([x, z]) => {
    const hip = pivot(root, x, 0.85, z);
    mbox(hip, 0.2, 0.5, 0.22, F2, 0, -0.25, 0, 0.35);
    mbox(hip, 0.16, 0.38, 0.18, F, 0, -0.62, 0, 0.35);
    mbox(hip, 0.2, 0.08, 0.24, F2, 0, -0.82, -0.03, 0.3);
    return hip;
  });
  const body = pivot(root, 0, 1.0, 0);
  mbox(body, 0.6, 0.55, 1.3, F, 0, 0, 0, 0.4);
  mbox(body, 0.66, 0.62, 0.5, F2, 0, 0.05, -0.42, 0.42); // 胸毛
  // 星座：背脊上幾粒星，用光線連住
  const pts = [[0.18, 0.3, -0.45], [-0.1, 0.3, -0.15], [0.12, 0.3, 0.15], [-0.15, 0.3, 0.45], [0.31, 0.05, -0.1], [0.31, -0.05, 0.3], [-0.31, 0.0, 0.1]];
  pts.forEach(([x, y, z]) => mesh(body, new THREE.OctahedronGeometry(0.06, 0), starM, x, y, z));
  const link = (a, b) => {
    const [x1, y1, z1] = pts[a];
    const [x2, y2, z2] = pts[b];
    const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    const m = mesh(body, new THREE.BoxGeometry(0.02, 0.02, len), lineM, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    m.lookAt(body.localToWorld(new THREE.Vector3(x2, y2, z2)));
    m.castShadow = false;
  };
  // lookAt 用世界座標：之後再連（等 body 位置計好）
  // 鬃毛：一圈水晶碎
  for (let i = 0; i < 9; i++) {
    const a = -PI / 2 + (i / 8) * PI;
    mesh(body, new THREE.ConeGeometry(0.07, 0.45, 5), crystM, Math.cos(a) * 0.28, 0.32 + Math.sin(a) * 0.05, -0.55 + Math.abs(Math.cos(a)) * 0.1, -0.5, 0, -Math.cos(a) * 0.6);
  }
  const head = pivot(root, 0, 1.3, -0.78);
  mbox(head, 0.48, 0.44, 0.48, F, 0, 0, 0, 0.38);
  mbox(head, 0.26, 0.22, 0.3, F2, 0, -0.08, -0.34, 0.35);
  box(head, 0.1, 0.07, 0.05, 0x0a0a1a, 0, -0.02, -0.5, 0.4);
  for (const s of [-1, 1]) {
    mbox(head, 0.12, 0.06, 0.04, eyeM, s * 0.13, 0.07, -0.25, 0.3);
    const ear = pivot(head, s * 0.15, 0.22, 0.05);
    mesh(ear, new THREE.ConeGeometry(0.1, 0.3, 4), F2, 0, 0.12, 0, 0, PI / 4, s * -0.15);
  }
  mesh(head, new THREE.TorusGeometry(0.09, 0.025, 6, 16, PI * 1.2), moonM, 0, 0.16, -0.245, 0, 0, PI * 0.65); // 額頭月牙
  const tail = pivot(root, 0, 1.12, 0.66);
  tail.rotation.x = -0.7;
  mbox(tail, 0.18, 0.7, 0.18, F2, 0, 0.32, 0, 0.45);
  mesh(tail, new THREE.ConeGeometry(0.12, 0.4, 5), crystM, 0, 0.82, 0);
  const fx = sparkles(g, 16, { color: 0xbfefff, size: 0.11, r: 0.9, h: 2.2, y0: 0.3 });
  let linked = false;
  g.userData.animate = (t, moving) => {
    if (!linked) {
      linked = true;
      g.updateMatrixWorld(true);
      [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [1, 6]].forEach(([a, b]) => link(a, b));
    }
    walkLegs(legs, t, moving, 7, 0.55);
    root.position.y = Math.abs(Math.sin(t * 7)) * 0.05 * moving;
    head.rotation.y = Math.sin(t * 0.7) * 0.2 * (1 - moving);
    head.rotation.x = Math.sin(t * 0.5) * 0.06;
    tail.rotation.z = Math.sin(t * 2.2) * 0.3;
    starM.emissiveIntensity = 2.4 + Math.sin(t * 4) * 0.6;
    lineM.emissiveIntensity = 1.6 + Math.sin(t * 2) * 0.5;
    fx(t);
  };
  g.userData.move = 'walk';
  g.scale.setScalar(1.9);
  g.userData.height = 1.6; // 未計 scale（animalModels 會乘）
  lift(g, 0.3);
  return g;
}

// ================= 🌠 Orbit Whale（Mythic，飛）：帶住星球環嘅太空鯨 =================
export function buildOrbitWhaleModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const B = material(0x3049b0, { roughness: 0.4 });
  const B2 = material(0x4d6ad6, { roughness: 0.4 });
  const BELLY = material(0xc9d4ff, { roughness: 0.4 });
  const starM = glowMat(0xffffff, 2.4);
  const ringM = new THREE.MeshStandardMaterial({ color: 0xe1c4ff, emissive: 0x9c6bff, emissiveIntensity: 1.1, transparent: true, opacity: 0.75, side: THREE.DoubleSide, roughness: 0.3 });
  const moonM = glowMat(0x9fe6ff, 1.4);
  const body = pivot(root, 0, 0, 0);
  mbox(body, 1.2, 1.1, 2.6, B, 0, 0, 0, 0.45);
  mbox(body, 1.0, 0.45, 2.3, BELLY, 0, -0.42, -0.05, 0.45);
  for (let i = 0; i < 5; i++) mbox(body, 0.9, 0.04, 0.06, B2, 0, -0.62, -0.9 + i * 0.4, 0.3); // 肚坑紋
  mbox(body, 1.05, 0.9, 0.6, B, 0, 0.05, -1.4, 0.45); // 頭
  for (let i = 0; i < 18; i++) mesh(body, new THREE.OctahedronGeometry(0.045 + (i % 3) * 0.015, 0), starM, ((i * 37) % 9 - 4) * 0.12, 0.56, -1.2 + ((i * 0.53) % 1) * 2.4);
  cuteEyes(body, 0.45, -0.05, -1.72, 0.14, { iris: 0x4fc3f7 });
  // 胸鰭
  const fins = [-1, 1].map((s) => {
    const f = pivot(body, s * 0.6, -0.3, -0.6);
    mbox(f, 0.9, 0.08, 0.4, B2, s * 0.45, 0, 0, 0.4);
    return { f, s };
  });
  // 尾 + 尾鰭
  const tail = pivot(body, 0, 0.05, 1.25);
  mbox(tail, 0.7, 0.6, 0.9, B, 0, 0, 0.4, 0.45);
  const fluke = pivot(tail, 0, 0, 0.9);
  for (const s of [-1, 1]) {
    const p = pivot(fluke, s * 0.35, 0, 0.1);
    p.rotation.y = s * 0.35;
    mbox(p, 0.8, 0.08, 0.45, B2, s * 0.2, 0, 0.1, 0.4);
  }
  // 噴氣孔：細細光泉
  const spout = pivot(body, 0, 0.6, -0.9);
  const sp = sparkles(spout, 12, { color: 0x9fe6ff, size: 0.12, r: 0.15, h: 1.0, speed: 0.8, swirl: 0.3 });
  // 星球環（斜斜包住個身）+ 兩粒細月亮轉圈
  const orbit = pivot(root, 0, 0, 0);
  orbit.rotation.set(0.35, 0, 0.25);
  mesh(orbit, new THREE.RingGeometry(1.8, 2.3, 48), ringM, 0, 0, 0, PI / 2);
  mesh(orbit, new THREE.RingGeometry(2.4, 2.5, 48), ringM, 0, 0, 0, PI / 2);
  const moons = [0, 1].map((i) => mesh(orbit, new THREE.SphereGeometry(0.16 + i * 0.06, 12, 8), i ? moonM : starM));
  const FLY_Y = 3.0;
  g.userData.animate = (t) => {
    root.position.y = FLY_Y + Math.sin(t * 0.9) * 0.3;
    body.rotation.x = Math.sin(t * 0.9) * 0.06;
    tail.rotation.x = Math.sin(t * 1.8) * 0.2;
    fluke.rotation.x = Math.sin(t * 1.8 - 0.6) * 0.3;
    fins.forEach(({ f, s }) => (f.rotation.z = s * Math.sin(t * 1.8) * 0.3));
    moons.forEach((m, i) => {
      const a = t * (0.8 + i * 0.4) + i * PI;
      m.position.set(Math.cos(a) * (2.05 + i * 0.4), 0, Math.sin(a) * (2.05 + i * 0.4));
    });
    sp((t * 1.2) % 3 < 1.2 ? t : 0);
  };
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.scale.setScalar(3.0);
  g.userData.height = 4.0; // 未計 scale（animalModels 會乘）
  lift(g, 0.3);
  return g;
}

// ================= 🌠 Astraeus（Eternal，飛）：星河龍，身係一條銀河 =================
export function buildAstraeusModel() {
  const g = new THREE.Group();
  const root = pivot(g);
  const SK = material(0x2c3c9e, { roughness: 0.35, metalness: 0.2 });
  const SK2 = material(0x4254c4, { roughness: 0.35, metalness: 0.2 });
  const BELLY = glowMat(0x6f5bd6, 0.5);
  const starM = glowMat(0xffffff, 2.6);
  const crystM = new THREE.MeshStandardMaterial({ color: 0x9fe6ff, emissive: 0x2ab7e6, emissiveIntensity: 1.3, flatShading: true, roughness: 0.15 });
  const crystV = new THREE.MeshStandardMaterial({ color: 0xd1b3ff, emissive: 0x7c4dff, emissiveIntensity: 1.3, flatShading: true, roughness: 0.15 });
  const maneM = new THREE.MeshStandardMaterial({ color: 0xc39bff, emissive: 0x9c6bff, emissiveIntensity: 1.0, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const eyeM = glowMat(0xfff6d8, 3.2);
  const ringM = glowMat(0x9fe6ff, 2.2);
  // 頭
  const head = pivot(root, 0, 0.6, -1.6);
  mbox(head, 0.8, 0.6, 1.0, SK, 0, 0, 0, 0.38);
  mbox(head, 0.56, 0.34, 0.6, SK2, 0, -0.12, -0.65, 0.35);
  const jaw = pivot(head, 0, -0.3, -0.25);
  mbox(jaw, 0.5, 0.14, 0.75, SK2, 0, -0.04, -0.35, 0.35);
  for (const s of [-1, 1]) {
    mbox(head, 0.18, 0.08, 0.05, eyeM, s * 0.27, 0.1, -0.5, 0.3);
    const horn = pivot(head, s * 0.24, 0.28, 0.2);
    horn.rotation.set(0.8, 0, s * -0.3);
    mesh(horn, new THREE.ConeGeometry(0.1, 0.9, 6), s > 0 ? crystM : crystV, 0, 0.45, 0);
    mesh(horn, new THREE.ConeGeometry(0.06, 0.45, 6), s > 0 ? crystV : crystM, s * 0.1, 0.3, 0.1, 0, 0, s * -0.6);
    // 鬚（光帶）
    const wh = pivot(head, s * 0.28, -0.12, -0.8);
    slab(wh, [[0, 0], [s * 0.15, -0.3], [s * 0.4, -0.8], [s * 0.3, -0.85], [s * 0.05, -0.35]], 0.02, 0xffffff, { plane: 'front', extra: maneM, key: `astraeus-whisker-${s}` });
  }
  // 身：一節節（好似銀河），頭到尾波浪咁郁
  const segs = [];
  let p = pivot(root, 0, 0.6, -1.0);
  const N = 14;
  for (let i = 0; i < N; i++) {
    const s = pivot(p, 0, 0, i ? 0.55 : 0);
    const w = 0.75 - Math.max(0, i - 6) * 0.06;
    mbox(s, w, w * 0.9, 0.62, i % 2 ? SK2 : SK, 0, 0, 0.27, 0.42);
    mbox(s, w * 0.7, w * 0.25, 0.55, BELLY, 0, -w * 0.4, 0.27, 0.4);
    for (let k = 0; k < 3; k++) mesh(s, new THREE.OctahedronGeometry(0.03 + ((i + k) % 3) * 0.015, 0), starM, ((i * 3 + k * 5) % 7 - 3) * w * 0.12, w * 0.46, 0.1 + k * 0.15);
    if (i % 2 === 0 && i < 12) mesh(s, new THREE.ConeGeometry(0.08, 0.4 - i * 0.02, 5), i % 4 ? crystV : crystM, 0, w * 0.55, 0.27, -0.4);
    if (i < 5) { // 星雲鬃毛
      const mn = pivot(s, 0, w * 0.4, 0.3);
      slab(mn, [[-0.3, 0], [0.3, 0], [0.2, 0.5], [0, 0.75], [-0.2, 0.5]], 0.03, 0xffffff, { plane: 'side', extra: maneM, key: 'astraeus-mane' });
    }
    segs.push(s);
    p = s;
  }
  // 尾尖：一粒大星 + 彗星光尾
  mesh(p, new THREE.OctahedronGeometry(0.3, 0), starM, 0, 0, 0.75);
  const tailFx = sparkles(p, 18, { color: 0xbfefff, size: 0.12, r: 0.25, h: 1.5, speed: 0.6, swirl: 0.4 });
  // 前爪（兩隻）
  const claws = [-1, 1].map((s) => {
    const c = pivot(segs[1], s * 0.38, -0.25, 0.2);
    mbox(c, 0.16, 0.5, 0.16, SK2, 0, -0.25, 0, 0.35);
    mesh(c, new THREE.ConeGeometry(0.06, 0.18, 4), crystM, 0, -0.55, -0.06, PI);
    return c;
  });
  // 兩個星環圍住佢轉
  const rings = [0, 1].map((i) => {
    const r = pivot(root, 0, 0.6, 2.0);
    mesh(r, new THREE.TorusGeometry(2.6 + i * 0.6, 0.04, 6, 64), ringM);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      mesh(r, new THREE.OctahedronGeometry(0.1, 0), starM, Math.cos(a) * (2.6 + i * 0.6), Math.sin(a) * (2.6 + i * 0.6), 0);
    }
    return r;
  });
  const fx = sparkles(g, 26, { color: 0xd1b3ff, size: 0.18, r: 2.6, h: 4, y0: 0 });
  const FLY_Y = 3.0;
  g.userData.animate = (t) => {
    root.position.y = FLY_Y + Math.sin(t * 1.1) * 0.3;
    segs.forEach((s, i) => {
      s.rotation.y = Math.sin(t * 1.6 - i * 0.45) * 0.14;
      s.rotation.x = Math.sin(t * 1.1 - i * 0.35) * 0.07;
    });
    head.rotation.y = -segs[0].rotation.y * 0.5 + Math.sin(t * 0.7) * 0.1;
    jaw.rotation.x = Math.max(0, Math.sin(t * 0.8)) * 0.3;
    claws.forEach((c, i) => (c.rotation.x = Math.sin(t * 2 + i) * 0.3));
    rings[0].rotation.set(t * 0.3, t * 0.2, 0);
    rings[1].rotation.set(-t * 0.25, 0.6, t * 0.3);
    starM.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.5;
    fx(t);
    tailFx(t);
  };
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.scale.setScalar(3.4);
  g.userData.height = 3.8; // 未計 scale（animalModels 會乘）
  lift(g, 0.3);
  return g;
}

export const CELESTIAL_MODELS = {
  'Halo Lamb': buildHaloLambModel,
  'Sunfeather Dove': buildSunfeatherDoveModel,
  'Marble Lion': buildMarbleLionModel,
  'Gilded Stag': buildGildedStagModel,
  'Seraph Griffin': buildSeraphGriffinModel,
  Aurelion: buildAurelionModel,
  'Stardust Bunny': buildStardustBunnyModel,
  'Comet Fox': buildCometFoxModel,
  'Nebula Jelly': buildNebulaJellyModel,
  'Constellation Wolf': buildConstellationWolfModel,
  'Orbit Whale': buildOrbitWhaleModel,
  Astraeus: buildAstraeusModel,
};
