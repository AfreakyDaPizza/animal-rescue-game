// 🌟 Issue #41：Festive Star Monarch 活動嘅 🎁 Festive Crate 三隻寵物（原創，小朋友：「i dont want cute」→ 威、型、有細節）
//   🌠 Star Wisher（Mythic，行）：瘦長嘅天星狼／山貓，深藍星空皮、頸邊浮住一圈金色星碎做鬃、三條拖住光嘅彗星尾、
//       頭頂一圈細金星皇冠、窄長發光眼。簽名「Wish Comet」：企起身 → 三條尾開扇 → 頭頂聚成一粒好光嘅星 → 射上天變彗星 → 爆開星光
//   🦕 Star Longneck（Mythic，行，大隻：頭大約 4 米高）：長頸天星巨龍（似蜥腳龍 + 長頸鹿），深色盔甲板、頸同背脊一路有發光星座線 + 星點、
//       細頭有一支星角、粗柱腳。簽名「Constellation Call」：頸升到最高 → 星點由頸底一粒粒亮上去 → 張口吼 → 一圈星光擴散
//   ❄️ Starfrost Immortal（Eternal，飛／浮）：冰星神龍：冰晶盔甲、星空翼膜 + 冰邊、冰星尖刺皇冠、心口一粒發光星核、
//       長尾尾尖一粒星形冰晶、身邊落霜。簽名「Immortal Nova」：雙翼包住自己 → 星核越嚟越光 → 雙翼一下打開 → 新星爆發 + 冰霜衝擊波
// 合約同 xmasExtraModels.js 嘅 Frostway 寵物一樣：面向 -z、腳喺 y = 0、userData.animate(t, moving, info)、finish() 焊埋唔郁嘅零件
// 發光用 emissive（冇 PointLight）；每隻會變光嘅物料自己一份（兩隻同時做簽名動作唔會互相影響）
import * as THREE from 'three';
import { pivot } from './modelKit.js';
import { blink, sig, sp, bump, jumpK, smooth } from './petKit39.js';
import { shockRing } from './xmasPetsToy.js';
import { finish, ap, mesh, cone, cyl, torus, particles, glowRing, taper } from './xmasPetsHamlet.js';
import { lump, bodyZ, horn, plateGeo, curvePlateGeo, std, met, own, glowOwn, additive, starHideTex, slitEyes, burst, orbitDots } from './fw2ExtrasKit.js';

const PI = Math.PI;
const ramp = (p, a, b) => smooth((p - a) / (b - a));

// 星形（n 角）：xy 平面，中心 0
function starPts(n, ri, ro) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * PI * 2 + PI / 2;
    const r = i % 2 ? ri : ro;
    p.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return p;
}
const starGeo = (key, n, ri, ro, depth = 0.03, bevel = 0.008) => plateGeo(`fs${key}`, starPts(n, ri, ro), depth, bevel);
// 星空皮（每隻自己一份物料，emissive 會變）
function hideMat(k = 1, tint = 0xcfe6ff) {
  const { map, emi } = starHideTex();
  return own(0xffffff, { map, emissive: tint, emissiveMap: emi, emissiveIntensity: k, roughness: 0.4, metalness: 0.3 });
}
// 腳：上下兩截（膝頭有轉軸）
function limb(parent, x, y, z, up, lo, r, m, { mLo = m, foot, key = 'fsl', bend = 0.04 } = {}) {
  const hip = ap(parent, x, y, z);
  horn(hip, `${key}U`, [[0, 0.02, 0], [0, -up * 0.5, -bend], [0, -up, 0]], r, m, r * 0.78, 8);
  const knee = ap(hip, 0, -up, 0);
  horn(knee, `${key}L`, [[0, 0.01, 0], [0, -lo * 0.5, bend * 0.6], [0, -lo, 0]], r * 0.74, mLo, r * 0.6, 8);
  if (foot) foot(knee, -lo);
  return { hip, knee };
}

// ======================================================================
// 🌠 Star Wisher（Mythic）
// ======================================================================
function starWisher() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(1.9);
  const root = ap(sc);
  const HIDE = hideMat(1.0);
  const DARK = std(0x070a1c, { roughness: 0.45, metalness: 0.45 });
  const GOLD = met(0xe6b850, { roughness: 0.22 });
  const goldGlow = glowOwn(0xffd36b, 1.6, { metalness: 0.4 });
  const COMET = additive(0x9fdcff, 0.5);
  const cometCore = glowOwn(0xe8f6ff, 2.4);
  const FANG = std(0xeef3ff, { roughness: 0.3 });
  const by = 0.74;
  const body = ap(root, 0, by, 0);
  // 深胸、細腰（貓科咁瘦長）
  mesh(body, bodyZ('swBody', 1.05, (u) => (0.25 - u * 0.09) * Math.pow(Math.sin(PI * (0.05 + u * 0.9)), 0.5), { ys: 1.2, xs: 0.8, drop: (u) => (u < 0.35 ? -(0.35 - u) * 0.15 : 0) }), HIDE);
  // 金色護胸 + 背脊金星釘
  mesh(body, plateGeo('swChest', [[-0.15, 0.12], [0.15, 0.12], [0.1, -0.1], [0, -0.22], [-0.1, -0.1]], 0.03, 0.01), GOLD, 0, -0.04, -0.43).rotation.x = 0.35;
  mesh(body, starGeo('swChestStar', 5, 0.025, 0.06, 0.02), goldGlow, 0, -0.03, -0.46).rotation.x = 0.35;
  for (let i = 0; i < 6; i++) {
    const s = mesh(body, starGeo('swStud', 4, 0.018, 0.05, 0.02), goldGlow, 0, 0.27 - Math.abs(i - 2) * 0.012, -0.32 + i * 0.13);
    s.rotation.x = -PI / 2;
  }
  // 腰間深色鞍帶（金邊）
  mesh(body, bodyZ('swSaddle', 0.4, (u) => 0.2 * Math.pow(Math.sin(PI * u), 0.4), { ys: 1.06, xs: 0.85 }), DARK, 0, 0.02, 0.12);
  torus(body, 0.21, 0.01, GOLD, 0, 0.02, -0.08).scale.set(0.82, 1.1, 1);
  // 頸 + 頭
  const neck = ap(root, 0, by + 0.12, -0.44);
  mesh(neck, lump('swNeck', { sx: 0.13, sy: 0.19, sz: 0.15, amp: 0.04 }), HIDE, 0, 0.06, -0.03).rotation.x = -0.6;
  const head = ap(neck, 0, 0.21, -0.1);
  mesh(head, lump('swSkull', { sx: 0.12, sy: 0.11, sz: 0.14, seed: 7, amp: 0.04, detail: 2 }), HIDE, 0, 0, 0.02);
  mesh(head, lump('swMuzzle', { sx: 0.06, sy: 0.055, sz: 0.13, seed: 3, amp: 0.03, detail: 2, shape: (v) => { v.x *= 1 - Math.max(0, -v.z) * 2; } }), HIDE, 0, -0.035, -0.15);
  mesh(head, lump('swNose', { sx: 0.028, sy: 0.02, sz: 0.022, amp: 0.02, detail: 1 }), DARK, 0, -0.015, -0.275);
  // 額頭金面甲
  mesh(head, plateGeo('swMask', [[-0.085, 0.06], [0.085, 0.06], [0.035, -0.04], [0, -0.19], [-0.035, -0.04]], 0.018, 0.006), GOLD, 0, 0.065, -0.08).rotation.x = -PI / 2 + 0.25;
  const { eyes, mat: eyeM } = slitEyes(head, 0.06, 0.025, -0.1, 0.048, 0.015, 0xfff0b0, { slant: 0.38, turn: 0.6, k: 3.8, brow: DARK, browW: 1.4 });
  const jaw = ap(head, 0, -0.065, -0.06);
  mesh(jaw, lump('swJaw', { sx: 0.045, sy: 0.02, sz: 0.12, amp: 0.03, detail: 1 }), HIDE, 0, 0, -0.09);
  for (const s of [-1, 1]) {
    cone(head, 0.01, 0.045, FANG, s * 0.028, -0.07, -0.24, 5).rotation.x = PI;
    // 尖耳（山貓毛簇 = 金尖）
    const e = ap(head, s * 0.07, 0.09, 0.04);
    e.rotation.set(-0.2, s * 0.25, -s * 0.2);
    mesh(e, plateGeo('swEar', [[-0.045, 0], [0.045, 0], [0.01, 0.17]], 0.024, 0.008), HIDE);
    mesh(e, plateGeo('swTuft', [[-0.012, 0.15], [0.012, 0.15], [0.002, 0.23]], 0.02, 0.004), goldGlow);
  }
  // 👑 細金星皇冠
  const crown = ap(head, 0, 0.14, 0.02);
  crown.rotation.x = -0.15;
  torus(crown, 0.105, 0.01, GOLD).rotation.x = PI / 2;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const st = mesh(crown, starGeo('swCrownStar', 5, 0.016, 0.04, 0.012), goldGlow, Math.cos(a) * 0.105, 0.045 + (i % 2) * 0.012, Math.sin(a) * 0.105);
    st.rotation.y = -a + PI / 2;
  }
  // ✨ 浮住嘅金星碎鬃（成圈慢慢轉）
  const mane = ap(neck, 0, 0.1, 0.02);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2;
    const r = 0.2 + (i % 3) * 0.025;
    const st = mesh(mane, starGeo('swMane' + (i % 2), 4, 0.02 + (i % 2) * 0.008, 0.06 + (i % 2) * 0.02, 0.02), i % 3 ? GOLD : goldGlow, Math.cos(a) * r, Math.sin(i * 1.7) * 0.05, Math.sin(a) * r);
    st.rotation.set(i * 0.7, -a, i * 0.4);
  }
  // 腳
  const legs = [];
  const knees = [];
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const front = sz < 0;
    const L = limb(root, sx * 0.12, by - 0.05, sz * 0.33, 0.34, 0.34, 0.062, HIDE, {
      mLo: DARK, key: front ? 'swF' : 'swB', bend: front ? 0.02 : -0.06,
      foot: (k, y) => {
        mesh(k, lump('swPaw', { sx: 0.05, sy: 0.03, sz: 0.06, amp: 0.03, detail: 1 }), DARK, 0, y, -0.02);
        torus(k, 0.042, 0.008, GOLD, 0, y + 0.06, 0).rotation.x = PI / 2;
      },
    });
    if (!front) mesh(L.hip, lump('swHaunch', { sx: 0.09, sy: 0.16, sz: 0.13, amp: 0.04, detail: 1 }), HIDE, 0, -0.06, 0.02);
    legs.push(L.hip);
    knees.push(L.knee);
  });
  // ☄️ 三條彗星尾
  const tails = [-1, 0, 1].map((s, i) => {
    const t = ap(root, s * 0.03, by + 0.1, 0.5);
    taper(t, [[0, 0, 0], [0, 0.1, 0.3], [0, 0.05, 0.65], [0, -0.05, 0.95]], 0.045, 0.012, HIDE, 16, 8);
    const glow = taper(t, [[0, 0, 0.25], [0, 0.07, 0.55], [0, 0.0, 0.85], [0, -0.1, 1.25]], 0.075, 0.004, COMET, 16, 8);
    glow.userData.keep = true;
    const tip = mesh(t, starGeo('swTailStar', 4, 0.025, 0.07, 0.02), cometCore, 0, -0.06, 0.97);
    tip.rotation.y = PI / 2;
    return { t, s, i };
  });
  // 🌟 願望之星（頭頂聚成 → 射上天）
  const wish = ap(root, 0, by + 1.0, -0.5);
  const WISH = glowOwn(0xfff4c8, 3.5);
  const WISH_HALO = additive(0xffe08a, 0.6);
  mesh(wish, starGeo('swWish', 5, 0.05, 0.13, 0.04), WISH).userData.keep = true;
  const halo = mesh(wish, lump('swHalo', { sx: 0.16, sy: 0.16, sz: 0.16, amp: 0, detail: 2 }), WISH_HALO);
  halo.userData.keep = true;
  const pop = ap(root, 0, by + 3.2, -0.5);
  const starBurst = burst(pop, 36, { colors: [0xffffff, 0xffe08a, 0x9fdcff, 0xff5a5a, 0x5aff9a], size: 0.14, reach: 1.6, dir: [0, 0.3, 0], spread: 2.4, gravity: 0.6 });
  const trail = particles(wish, 10, { color: 0xffe9a8, size: 0.08, r: 0.05, h: -0.8, speed: 1.4, swirl: 0.2 });
  const dust = orbitDots(root, 18, { color: 0xffe9a8, size: 0.06, r: 0.75, h: 0.25, y0: by, speed: 0.4 });
  const ring = shockRing(g, 0xffe08a);
  glowRing(g, 0.9, 0x8fb8ff, 0.22);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const jk = jumpK(info);
    const spd = 9;
    let rear = 0, form = 0, launch = 0, pk = 0;
    if (k >= 0) {
      rear = ramp(k, 0.0, 0.25) * (1 - ramp(k, 0.8, 1));
      form = ramp(k, 0.15, 0.45);
      launch = ramp(k, 0.5, 0.68);
      pk = k >= 0.66 ? ramp(k, 0.66, 1) : 0;
    }
    legs.forEach((l, i) => {
      const ph = i === 0 || i === 3 ? 0 : PI;
      const back = i >= 2;
      l.rotation.set(Math.sin(t * spd + ph) * 0.55 * moving + jk * (back ? 0.8 : -0.7) + (back ? rear * 0.5 : -rear * 0.9), 0, 0);
      const lift = Math.max(0, Math.cos(t * spd + ph)) * moving;
      knees[i].rotation.set(back ? lift * 0.8 + rear * 0.6 : -lift * 0.9 + rear * 1.1, 0, 0);
    });
    root.position.set(0, Math.abs(Math.cos(t * spd)) * 0.03 * moving + rear * 0.12, rear * 0.15);
    root.rotation.set(rear * 0.75, 0, 0);
    body.scale.set(1, 1 + Math.sin(t * 1.7) * 0.014, 1);
    neck.rotation.set(-rear * 0.35 + Math.sin(t * spd * 2) * 0.04 * moving, Math.sin(t * 0.7) * 0.25 * (1 - moving) * (1 - rear), 0);
    head.rotation.set(-rear * 0.45, 0, Math.sin(t * 0.5) * 0.05 * (1 - moving));
    jaw.rotation.x = bump(k, 0.4, 0.7) * 0.45;
    mane.rotation.y = t * 0.6 + s * t * 2;
    crown.rotation.y = Math.sin(t * 0.8) * 0.1;
    const fan = rear;
    tails.forEach(({ t: tp, s: sd, i }) => {
      tp.rotation.set(-0.25 - fan * 0.5 + Math.sin(t * 2 + i) * 0.08, sd * (0.22 + fan * 0.6) + Math.sin(t * (moving ? 6 : 1.8) + i * 1.3) * 0.18, 0);
    });
    // 願望之星：聚成 → 射上去 → 爆
    wish.visible = form > 0.01 && pk === 0;
    wish.scale.setScalar(Math.max(0.01, form * (1 + Math.sin(t * 14) * 0.08 * form)));
    wish.position.set(0, by + 1.0 + launch * 2.2, -0.5);
    wish.rotation.y = t * 3;
    WISH.emissiveIntensity = 3.5 + form * 4;
    WISH_HALO.opacity = 0.6 * form;
    trail.update(t, launch > 0 && launch < 1 ? 1 : 0);
    starBurst.update(pk, 1);
    ring(bump(k, 0.62, 0.95), 0.4 + (k >= 0 ? ramp(k, 0.62, 0.95) : 0) * 2.4);
    HIDE.emissiveIntensity = 1.0 + Math.sin(t * 1.6) * 0.15 + s * 1.3;
    goldGlow.emissiveIntensity = 1.6 + Math.sin(t * 3) * 0.3 + s * 2;
    cometCore.emissiveIntensity = 2.4 + Math.sin(t * 5) * 0.5 + s * 2;
    COMET.opacity = 0.4 + Math.sin(t * 4) * 0.08 + s * 0.35;
    eyeM.emissiveIntensity = 3.8 + s * 3;
    dust.update(t, 0.6 + s, 1 + rear * 0.4);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', dur: 3.6 });
}

// ======================================================================
// 🦕 Star Longneck（Mythic）
// ======================================================================
function starLongneck() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(0.96);
  const root = ap(sc);
  const HIDE = hideMat(0.7, 0xb8d4ff);
  const ARMOR = own(0x161b2e, { roughness: 0.35, metalness: 0.75, flatShading: true });
  const GOLD = met(0xd9a640, { roughness: 0.25 });
  const LINE = glowOwn(0x7fd8ff, 2.2);
  const HORN = glowOwn(0xffe08a, 2.4, { metalness: 0.3 });
  const by = 1.75;
  const body = ap(root, 0, by, 0.1);
  mesh(body, bodyZ('slBody', 2.3, (u) => 0.66 * Math.pow(Math.sin(PI * (0.04 + u * 0.92)), 0.55) * (1 - u * 0.15), { ys: 0.95, xs: 0.92, drop: (u) => Math.sin(PI * u) * 0.08 }), HIDE);
  // 背脊盔甲板（一塊塊深色金屬，金邊）+ 腰側盔甲
  const backNodes = [];
  for (let i = 0; i < 6; i++) {
    const z = -0.85 + i * 0.36;
    const h = 0.32 - Math.abs(i - 2) * 0.04;
    const p = mesh(body, plateGeo('slPlate', [[-0.22, 0], [0.22, 0], [0.12, 0.5], [0, 0.72], [-0.12, 0.5]], 0.06, 0.02), ARMOR, 0, 0.55 - Math.abs(i - 2.3) * 0.03, z);
    p.rotation.y = PI / 2;
    p.scale.set(1, h / 0.72 * 1.6, 1);
    for (const s of [-1, 1]) {
      const a = mesh(body, plateGeo('slSide', [[-0.2, -0.16], [0.2, -0.16], [0.24, 0.12], [0, 0.2], [-0.24, 0.12]], 0.05, 0.015), ARMOR, s * 0.6, 0.12, z);
      a.rotation.set(0, s * PI / 2, s * 0.35);
      mesh(body, plateGeo('slSideG', [[-0.2, 0.1], [0.2, 0.1], [0.2, 0.14], [-0.2, 0.14]], 0.055, 0), GOLD, s * 0.61, 0.13, z).rotation.set(0, s * PI / 2, s * 0.35);
    }
    if (i % 2 === 0) {
      const nm = glowOwn(0xfff2c0, 2);
      const n = mesh(body, starGeo('slNode', 4, 0.04, 0.11, 0.04), nm, 0.16, 0.62 - Math.abs(i - 2.3) * 0.03, z + 0.15);
      n.rotation.set(0, PI / 2, 0);
      backNodes.push(nm);
    }
  }
  // 背脊星座線（之字形）
  horn(body, 'slBackLine', [[0.16, 0.6, -0.7], [-0.14, 0.64, -0.3], [0.16, 0.62, 0.15], [-0.12, 0.58, 0.55], [0.14, 0.5, 0.95]], 0.018, LINE, 0.018, 5);
  // 腳：粗柱腳 + 金腳環 + 黑蹄
  const legs = [];
  const knees = [];
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
    const L = limb(root, sx * 0.42, by - 0.05, 0.1 + sz * 0.72, 0.86, 0.86, 0.21, HIDE, {
      mLo: HIDE, key: 'slLeg', bend: 0.05,
      foot: (k, y) => {
        cyl(k, 0.2, 0.24, 0.16, ARMOR, 0, y + 0.08, 0, 12);
        torus(k, 0.19, 0.025, GOLD, 0, y + 0.3, 0).rotation.x = PI / 2;
      },
    });
    mesh(L.hip, lump('slThigh', { sx: 0.3, sy: 0.42, sz: 0.32, amp: 0.05, detail: 1 }), HIDE, 0, -0.18, 0);
    mesh(L.hip, plateGeo('slKneePlate', [[-0.16, 0], [0.16, 0], [0.1, 0.26], [-0.1, 0.26]], 0.05, 0.015), ARMOR, 0, -0.9, -0.2).rotation.x = 0.15;
    legs.push(L.hip);
    knees.push(L.knee);
  });
  // 長頸：5 節，每節一粒星點（自己物料，順序亮）
  const neckSegs = [];
  const neckNodes = [];
  let par = ap(root, 0, by + 0.25, -0.95);
  mesh(par, lump('slNeckBase', { sx: 0.42, sy: 0.42, sz: 0.4, amp: 0.04, detail: 2 }), HIDE);
  neckSegs.push(par);
  const N = 5;
  for (let i = 0; i < N; i++) {
    const r = 0.3 - i * 0.035;
    const p = ap(par, 0, i ? 0.42 : 0.3, i ? -0.04 : -0.08);
    mesh(p, lump('slNeck', { sx: 1, sy: 1.25, sz: 1, amp: 0.04, detail: 2 }), HIDE, 0, 0.21, 0).scale.set(r, r * 1.1, r);
    // 頸後脊板
    const pl = mesh(p, plateGeo('slNeckPlate', [[-0.12, 0], [0.12, 0], [0, 0.26]], 0.04, 0.012), ARMOR, 0, 0.2, r * 0.85);
    pl.rotation.set(-0.9, PI / 2, 0);
    pl.rotation.order = 'YXZ';
    // 頸前星座線 + 星點
    horn(p, 'slNeckLine' + i, [[0, 0, -r * 0.92], [0, 0.21, -r * 0.98], [0, 0.42, -r * 0.88]], 0.014, LINE, 0.014, 4);
    const nm = glowOwn(0xfff2c0, 1.6);
    const n = mesh(p, starGeo('slNNode', 4, 0.03, 0.085, 0.03), nm, 0, 0.21, -r * 1.02);
    neckNodes.push(nm);
    n.userData.keep = false;
    neckSegs.push(p);
    par = p;
  }
  // 頭：細細個、長口、星角
  const head = ap(par, 0, 0.48, -0.04);
  mesh(head, lump('slSkull', { sx: 0.2, sy: 0.17, sz: 0.24, seed: 4, amp: 0.04, detail: 2 }), HIDE, 0, 0, 0);
  mesh(head, lump('slSnout', { sx: 0.13, sy: 0.1, sz: 0.2, seed: 6, amp: 0.03, detail: 2, shape: (v) => { v.x *= 1 - Math.max(0, -v.z) * 1.2; } }), HIDE, 0, -0.04, -0.24);
  mesh(head, plateGeo('slBrow', [[-0.17, 0.08], [0.17, 0.08], [0.1, -0.08], [0, -0.26], [-0.1, -0.08]], 0.03, 0.01), ARMOR, 0, 0.14, -0.05).rotation.x = -PI / 2 + 0.2;
  const { eyes, mat: eyeM } = slitEyes(head, 0.13, 0.05, -0.12, 0.075, 0.02, 0x9ff0ff, { slant: 0.3, turn: 0.75, k: 3.6, brow: ARMOR, browW: 1.3 });
  const jaw = ap(head, 0, -0.1, -0.02);
  mesh(jaw, lump('slJaw', { sx: 0.11, sy: 0.04, sz: 0.24, amp: 0.03, detail: 1, shape: (v) => { v.x *= 1 - Math.max(0, -v.z) * 1.2; } }), HIDE, 0, -0.01, -0.2);
  mesh(jaw, lump('slMouth', { sx: 0.08, sy: 0.015, sz: 0.18, amp: 0, detail: 1 }), LINE, 0, 0.03, -0.2);
  // 星角（中間）+ 兩支細側角
  horn(head, 'slStarHorn', [[0, 0.15, -0.1], [0, 0.32, -0.14], [0, 0.46, -0.08]], 0.045, HORN, 0.012, 7);
  const tipStar = mesh(head, starGeo('slHornStar', 5, 0.04, 0.1, 0.035), HORN, 0, 0.52, -0.06);
  tipStar.userData.keep = true;
  for (const s of [-1, 1]) horn(head, 'slSideHorn' + s, [[s * 0.12, 0.12, 0.05], [s * 0.2, 0.2, 0.15], [s * 0.22, 0.3, 0.3]], 0.03, GOLD, 0.004, 6);
  // 尾：4 節，越嚟越幼
  const tailSegs = [];
  let tp = ap(root, 0, by + 0.1, 1.25);
  for (let i = 0; i < 4; i++) {
    const r = 0.32 - i * 0.07;
    const p = ap(tp, 0, i ? -0.04 : 0, i ? 0.42 : 0);
    mesh(p, lump('slTail', { sx: 1, sy: 1, sz: 1.5, amp: 0.04, detail: 1 }), HIDE, 0, 0, 0.2).scale.setScalar(r);
    if (i < 3) mesh(p, starGeo('slTNode', 4, 0.025, 0.07, 0.03), LINE, 0, r * 0.9, 0.2).rotation.x = -PI / 2;
    tailSegs.push(p);
    tp = p;
  }
  // 特效
  const dust = orbitDots(root, 22, { color: 0xbfe6ff, size: 0.1, r: 1.6, h: 0.5, y0: by + 0.4, speed: 0.25 });
  const roarBurst = burst(head, 40, { colors: [0xffffff, 0xfff2c0, 0x7fd8ff, 0xff6a6a, 0x6aff9e], size: 0.22, reach: 3.4, dir: [0, 0.15, -1], spread: 2.2 });
  const ringBurst = burst(root, 48, { colors: [0xfff2c0, 0x7fd8ff], size: 0.24, reach: 4.2, dir: [0, 0.05, 0], spread: 6 });
  ringBurst.pts.position.y = 0.4;
  const ring = shockRing(g, 0x9fe4ff);
  glowRing(g, 2.0, 0x7fb8ff, 0.2);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const jk = jumpK(info);
    const spd = 4.2;
    let rise = 0, roar = 0;
    if (k >= 0) {
      rise = ramp(k, 0.0, 0.3) * (1 - ramp(k, 0.88, 1));
      roar = bump(k, 0.6, 0.9);
    }
    legs.forEach((l, i) => {
      const ph = i === 0 || i === 3 ? 0 : PI;
      l.rotation.set(Math.sin(t * spd + ph) * 0.3 * moving + jk * (i < 2 ? -0.3 : 0.3), 0, 0);
      knees[i].rotation.set(Math.max(0, Math.cos(t * spd + ph)) * 0.35 * moving * (i < 2 ? -1 : 1), 0, 0);
    });
    root.position.set(0, Math.abs(Math.cos(t * spd)) * 0.04 * moving, 0);
    root.rotation.set(0, 0, Math.sin(t * spd) * 0.015 * moving);
    body.scale.set(1, 1 + Math.sin(t * 1.2) * 0.012, 1);
    // 頸：平時向前彎少少，簽名動作升直
    neckSegs.forEach((p, i) => {
      if (!i) return p.rotation.set(-0.35 + rise * 0.3, Math.sin(t * 0.5) * 0.08 * (1 - moving), 0);
      p.rotation.set(-0.06 + rise * 0.09 + Math.sin(t * 1.1 - i * 0.5) * 0.03 + Math.sin(t * spd * 2) * 0.01 * moving, Math.sin(t * 0.45 - i * 0.4) * 0.05 * (1 - rise), 0);
    });
    head.rotation.set(0.25 - rise * 0.15 - roar * 0.5, Math.sin(t * 0.6) * 0.12 * (1 - moving), 0);
    jaw.rotation.x = roar * 0.6 + Math.sin(t * 0.9) * 0.02;
    tailSegs.forEach((p, i) => p.rotation.set(-0.1 + Math.sin(t * 1.2 - i * 0.6) * 0.05, Math.sin(t * (moving ? 3 : 1) - i * 0.7) * 0.15, 0));
    // 星點由頸底一粒粒亮上去（再到背脊）
    const lit = k >= 0 ? ramp(k, 0.15, 0.6) * (N + 1.5) : -1;
    neckNodes.forEach((m, i) => {
      const on = lit >= 0 ? Math.max(0, Math.min(1, lit - i)) * (1 - ramp(k, 0.9, 1)) : 0;
      m.emissiveIntensity = 1.6 + Math.sin(t * 2.4 + i * 0.8) * 0.4 + on * 8;
    });
    backNodes.forEach((m, i) => (m.emissiveIntensity = 2 + Math.sin(t * 2 + i) * 0.4 + s * 4));
    LINE.emissiveIntensity = 2.2 + Math.sin(t * 2.6) * 0.3 + s * 3;
    HORN.emissiveIntensity = 2.4 + Math.sin(t * 3.4) * 0.4 + roar * 6;
    HIDE.emissiveIntensity = 0.7 + s * 1.1;
    eyeM.emissiveIntensity = 3.6 + s * 3;
    dust.update(t, 0.5 + s, 1 + roar * 0.6);
    roarBurst.update(k >= 0 ? ramp(k, 0.62, 0.98) : 0, 1);
    ringBurst.update(k >= 0 ? ramp(k, 0.64, 1) : 0, 1);
    ring(bump(k, 0.62, 0.98), 0.8 + (k >= 0 ? ramp(k, 0.62, 0.98) : 0) * 5);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', dur: 4, fidgets: ['look', 'look', 'sniff', 'stretch'] });
}

// ======================================================================
// ❄️ Starfrost Immortal（Eternal）
// ======================================================================
// 翼膜外形（x = 向外、y = 向前；尾部波浪邊）
const SF_WING = [[0, 0.16], [0.45, 0.36], [0.95, 0.34], [1.45, 0.16], [1.75, -0.12], [1.42, -0.3], [1.2, -0.18], [0.95, -0.52], [0.7, -0.32], [0.45, -0.6], [0.22, -0.4], [0, -0.32]];
function starfrostImmortal() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(1.6);
  const root = ap(sc, 0, 1.2, 0);
  const HIDE = hideMat(1.1, 0xd8f0ff);
  const ICE = own(0xd8f6ff, { emissive: 0x7fe0ff, emissiveIntensity: 1.0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.92, flatShading: true });
  const FROST = std(0xeaf6ff, { roughness: 0.35, metalness: 0.55 });
  const GOLD = met(0xe6c070, { roughness: 0.22 });
  const CORE = glowOwn(0xffffff, 3, { roughness: 0.2 });
  const CORE_HALO = additive(0x9fe8ff, 0.5);
  const { map: wm, emi: we } = starHideTex();
  const MEMB = new THREE.MeshStandardMaterial({ map: wm, emissive: 0xbfe6ff, emissiveMap: we, emissiveIntensity: 1.2, roughness: 0.3, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const body = ap(root, 0, 0, 0);
  mesh(body, bodyZ('sfBody', 1.1, (u) => 0.3 * Math.pow(Math.sin(PI * (0.05 + u * 0.9)), 0.6) * (1 - u * 0.3), { ys: 1.15, xs: 0.9 }), HIDE);
  // 冰霜胸甲 + 心口星核
  mesh(body, lump('sfChestArmor', { sx: 0.26, sy: 0.24, sz: 0.14, amp: 0.05, detail: 1, flat: true }), FROST, 0, -0.04, -0.36);
  const core = ap(body, 0, -0.02, -0.5);
  mesh(core, starGeo('sfCore', 6, 0.05, 0.12, 0.05), CORE).userData.keep = true;
  const coreHalo = mesh(core, lump('sfCoreHalo', { sx: 0.15, sy: 0.15, sz: 0.15, amp: 0, detail: 2 }), CORE_HALO);
  coreHalo.userData.keep = true;
  torus(body, 0.13, 0.014, GOLD, 0, -0.02, -0.47);
  // 背脊冰晶尖刺 + 膊頭冰甲
  for (let i = 0; i < 6; i++) {
    const c = mesh(body, lump('sfSpike', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), ICE, 0, 0.3 - i * 0.015, -0.35 + i * 0.15);
    c.scale.set(0.08, 0.2 - i * 0.022, 0.08);
    c.rotation.x = 0.7;
  }
  for (const s of [-1, 1]) {
    const sh = mesh(body, lump('sfShoulder', { sx: 0.16, sy: 0.1, sz: 0.18, amp: 0.06, detail: 1, flat: true }), ICE, s * 0.22, 0.18, -0.22);
    sh.rotation.z = s * 0.4;
  }
  // 細後腳（收埋，飛緊）
  const legs = [-1, 1].map((s) => {
    const L = limb(root, s * 0.17, -0.12, 0.2, 0.26, 0.24, 0.06, HIDE, {
      mLo: FROST, key: 'sfLeg', bend: -0.06,
      foot: (k, y) => { for (const c of [-1, 0, 1]) cone(k, 0.012, 0.07, ICE, c * 0.03, y - 0.01, -0.05, 4).rotation.x = -PI / 2; },
    });
    return L;
  });
  // 頸（3 節）+ 頭
  const neckSegs = [];
  let par = body;
  for (let i = 0; i < 3; i++) {
    const p = ap(par, 0, i ? 0.13 : 0.12, i ? -0.1 : -0.48);
    mesh(p, lump('sfNeck', { sx: 1, sy: 1, sz: 1.2, amp: 0.04, detail: 2 }), HIDE).scale.setScalar(0.15 - i * 0.015);
    const c = mesh(p, lump('sfSpike', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), ICE, 0, 0.12, 0.03);
    c.scale.set(0.06, 0.12, 0.06);
    c.rotation.x = 0.8;
    neckSegs.push(p);
    par = p;
  }
  const head = ap(par, 0, 0.1, -0.1);
  mesh(head, lump('sfSkull', { sx: 0.15, sy: 0.12, sz: 0.3, seed: 9, amp: 0.04, detail: 3, shape: (v) => { const f = 1 - Math.max(0, -v.z - 0.05) * 1.2; v.x *= f; if (v.y > 0) v.y *= 0.7 + f * 0.3; } }), HIDE, 0, 0.02, -0.14);
  mesh(head, plateGeo('sfBrowPlate', [[-0.12, 0.12], [0.12, 0.12], [0.08, -0.05], [0.02, -0.24], [-0.02, -0.24], [-0.08, -0.05]], 0.03, 0.01), FROST, 0, 0.1, -0.08).rotation.x = -PI / 2 + 0.12;
  const jaw = ap(head, 0, -0.055, 0.0);
  mesh(jaw, lump('sfJaw', { sx: 0.11, sy: 0.04, sz: 0.25, seed: 2, amp: 0.03, detail: 2, shape: (v) => { v.x *= 1 - Math.max(0, -v.z) * 1.4; } }), FROST, 0, -0.015, -0.15);
  for (const s of [-1, 1]) cone(head, 0.01, 0.05, ICE, s * 0.05, -0.07, -0.33, 4).rotation.x = PI;
  const { eyes, mat: eyeM } = slitEyes(head, 0.095, 0.05, -0.2, 0.06, 0.018, 0xe8fbff, { slant: 0.34, turn: 0.85, k: 4, brow: FROST, browW: 1.3 });
  // 👑 冰星尖刺皇冠（扇形 7 支）+ 金冠圈
  torus(head, 0.11, 0.012, GOLD, 0, 0.12, 0.02).rotation.x = PI / 2 - 0.3;
  for (let i = 0; i < 7; i++) {
    const s = i - 3;
    const c = mesh(head, lump('sfCrown', { sx: 0.25, sy: 1, sz: 0.25, amp: 0.05, detail: 0, flat: true }), ICE, s * 0.04, 0.16 - Math.abs(s) * 0.012, 0.06 + Math.abs(s) * 0.015);
    c.scale.set(0.05, 0.2 - Math.abs(s) * 0.035, 0.05);
    c.rotation.set(-0.5, 0, -s * 0.3);
  }
  mesh(head, starGeo('sfCrownStar', 4, 0.02, 0.06, 0.02), CORE, 0, 0.13, -0.08).rotation.x = -0.3;
  // 長角（向後）
  for (const s of [-1, 1]) horn(head, 'sfHorn' + s, [[s * 0.08, 0.08, 0.0], [s * 0.14, 0.14, 0.15], [s * 0.16, 0.16, 0.35]], 0.03, FROST, 0.004, 6);
  // 🪽 翼：星空翼膜 + 冰前緣骨
  const wings = [-1, 1].map((s) => {
    const w = ap(body, s * 0.18, 0.22, -0.15);
    w.rotation.order = 'ZYX';
    const a = ap(w); // 轉軸（唔焊過去：負數 scale 留喺 render 先處理，唔會反面）
    a.scale.x = s;
    const f = mesh(a, curvePlateGeo('sfWing', SF_WING, 0.01, 0), MEMB);
    f.rotation.x = -PI / 2;
    f.scale.set(1.2, 1.2, 1);
    f.userData.keep = true;
    horn(a, 'sfWBone', [[0, 0, -0.18], [0.6, 0.05, -0.45], [1.2, 0.02, -0.4], [1.75, 0, -0.18], [2.1, -0.02, 0.14]], 0.04, ICE, 0.006, 6);
    horn(a, 'sfWFinger', [[1.15, 0.02, -0.4], [1.2, 0, 0.1], [1.15, 0, 0.6]], 0.018, FROST, 0.004, 5);
    horn(a, 'sfWFinger2', [[0.6, 0.04, -0.44], [0.6, 0.02, 0.1], [0.55, 0, 0.7]], 0.016, FROST, 0.004, 5);
    mesh(a, starGeo('sfWTip', 4, 0.02, 0.07, 0.02), CORE, 2.1, -0.02, 0.14).rotation.x = -PI / 2;
    return { w, s };
  });
  // 長尾 + 星形冰晶尾尖
  const tailSegs = [];
  let tp = ap(body, 0, -0.02, 0.5);
  for (let i = 0; i < 6; i++) {
    const r = 0.13 - i * 0.017;
    const p = ap(tp, 0, 0, i ? 0.22 : 0);
    mesh(p, lump('sfTail', { sx: 1, sy: 1, sz: 1.6, amp: 0.04, detail: 1 }), HIDE, 0, 0, 0.1).scale.setScalar(r);
    if (i % 2 === 0) {
      const c = mesh(p, lump('sfSpike', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), ICE, 0, r * 0.9, 0.1);
      c.scale.set(0.05, 0.09, 0.05);
      c.rotation.x = 0.9;
    }
    tailSegs.push(p);
    tp = p;
  }
  const tipStar = mesh(tp, starGeo('sfTailStar', 4, 0.05, 0.16, 0.06), ICE, 0, 0, 0.32);
  tipStar.rotation.y = PI / 2;
  mesh(tp, starGeo('sfTailStarG', 4, 0.02, 0.07, 0.065), CORE, 0, 0, 0.32).rotation.y = PI / 2;
  // 特效
  const frost = particles(root, 22, { color: 0xdff6ff, size: 0.07, r: 0.9, h: 1.6, y0: -1.0, speed: 0.22, swirl: 0.5, mode: 'fall' });
  const dust = orbitDots(root, 20, { color: 0xbfe6ff, size: 0.07, r: 1.1, h: 0.3, y0: 0, speed: 0.4 });
  const nova = burst(core, 48, { colors: [0xffffff, 0x9fe8ff, 0xfff2c0, 0xbfa0ff], size: 0.16, reach: 2.4, dir: [0, 0, -0.3], spread: 5 });
  const NOVA = additive(0xcff4ff, 0);
  const novaBall = mesh(core, lump('sfNova', { sx: 1, sy: 1, sz: 1, amp: 0, detail: 2 }), NOVA);
  novaBall.userData.keep = true;
  const ring = shockRing(g, 0xbff0ff);
  glowRing(g, 1.6, 0x8fd8ff, 0.22);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    let wrap = 0, charge = 0, snap = 0, nk = 0;
    if (k >= 0) {
      wrap = ramp(k, 0.0, 0.3) * (1 - ramp(k, 0.5, 0.56));
      charge = ramp(k, 0.15, 0.5) * (1 - ramp(k, 0.6, 0.8));
      snap = ramp(k, 0.5, 0.58) * (1 - ramp(k, 0.82, 1));
      nk = k >= 0.52 ? ramp(k, 0.52, 0.95) : 0;
    }
    root.position.set(0, 1.2 + Math.sin(t * 1.4) * 0.07 + snap * 0.15, 0);
    root.rotation.set(-moving * 0.12 + wrap * 0.1 - snap * 0.15, 0, Math.sin(t * 0.8) * 0.04);
    body.scale.set(1, 1 + Math.sin(t * 1.6) * 0.015, 1);
    const fl = Math.sin(t * (moving ? 5 : 2.6));
    wings.forEach(({ w, s: sd }) => {
      const flap = (fl * (moving ? 0.45 : 0.25) + 0.15) * (1 - wrap) * (1 - snap);
      w.rotation.set(wrap * 0.2, sd * (wrap * 1.25 - snap * 0.25), sd * (flap - wrap * 0.9 + snap * 0.65));
    });
    neckSegs.forEach((p, i) => p.rotation.set(-0.25 + Math.sin(t * 1.3 - i * 0.5) * 0.05 - snap * 0.12 + wrap * 0.1, Math.sin(t * 0.6 - i * 0.4) * 0.1 * (1 - moving), 0));
    head.rotation.set(0.15 - snap * 0.25 + wrap * 0.1, 0, 0);
    jaw.rotation.x = 0.05 + snap * 0.45;
    tailSegs.forEach((p, i) => p.rotation.set(Math.sin(t * 1.6 - i * 0.6) * 0.08 + 0.04, Math.sin(t * 1.1 - i * 0.7) * 0.14, 0));
    legs.forEach((L, i) => {
      L.hip.rotation.x = 0.7 + Math.sin(t * 1.4 + i) * 0.05;
      L.knee.rotation.x = -0.9;
    });
    core.rotation.z = t * 0.8;
    CORE.emissiveIntensity = 3 + Math.sin(t * 3) * 0.6 + charge * 9 + s * 2;
    CORE_HALO.opacity = 0.4 + charge * 0.5;
    coreHalo.scale.setScalar(1 + charge * 0.8 + Math.sin(t * 3) * 0.05);
    novaBall.scale.setScalar(0.1 + nk * 2.6);
    NOVA.opacity = nk > 0 ? (1 - nk) * 0.55 : 0;
    novaBall.visible = nk > 0.01;
    nova.update(nk, 1);
    ring(bump(k, 0.52, 0.98), 0.6 + (k >= 0 ? ramp(k, 0.52, 0.98) : 0) * 4.2);
    MEMB.emissiveIntensity = 1.2 + Math.sin(t * 2) * 0.15 + s * 1.2;
    HIDE.emissiveIntensity = 1.1 + s * 1.2;
    ICE.emissiveIntensity = 1.0 + Math.sin(t * 2.2) * 0.15 + s * 1.6;
    eyeM.emissiveIntensity = 4 + s * 4;
    frost.update(t, 0.7 + s);
    dust.update(t, 0.6 + s, 1 + snap * 0.6);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'fly', gait: 'float', dur: 4 });
}

export const FESTIVE_MODELS = { 'Star Wisher': starWisher, 'Star Longneck': starLongneck, 'Starfrost Immortal': starfrostImmortal };
