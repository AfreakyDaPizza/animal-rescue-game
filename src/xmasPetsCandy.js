// 🍭 Issue #41：Biome 12 Gumdrop Grove 嘅 6 隻糖果寵物（寵物號碼 14）
// 小朋友：「i dont want cute」→ 型、有細節、發光窄眼，唔要大眼／面珠／笑口
//   🐻 Gummy Cub（Common）：半透明紅色啫喱熊仔，入面有發光糖心，白糖爪；簽名「Jelly Wobble」：成隻啫喱咁震、壓扁拉長
//   🐑 Marshmallow Lamb（Rare）：烤棉花糖羊毛、朱古力色面、焦糖捲角；簽名「Puff Up」：羊毛膨脹到好大、浮起
//   🦚 Lollipop Peacock（Epic）：深藍綠糖衣孔雀，尾巴係一排漩渦波板糖；簽名「Swirl Fan」：開屏，每粒波板糖轉
//   🦦 Cocoa Otter（Legendary）：黑朱古力水獺 + 白朱古力淋面，揸住金色熱朱古力杯；簽名「Cocoa Float」：瞓低浮喺水面，棉花糖彈出嚟
//   🦌 Rock Candy Stag（Mythic）：紫黑糖身 + 發光冰糖水晶鹿角；簽名「Sugar Sparkle」：企起 → 踩地，水晶爆光 + 衝擊波
//   🐦‍🔥 Toffee Phoenix（Eternal）：金色太妃糖火鳳凰，翼係太妃糖火焰 + 彩色糖碎；簽名「Sprinkle Storm」：張翼升高，落彩虹糖碎雨
// 全部面向 -z、腳喺 y=0；小工具由 xmasPetsToy.js 嚟
import * as THREE from 'three';
import { material, slab } from './modelKit.js';
import { sp, bump, jumpK, smooth } from './petKit39.js';
import {
  GOLD, glowMat, metal, glossy, mesh, mbox, bl, cone, cyl, torus, tube, taper, ap, bakeAll, canvasTex, hash, particles, glowRing, shockRing, walkLegs, fierceEyes, eyeLife, geo,
} from './xmasPetsToy.js';

const PI = Math.PI;

// ---------- 波板糖 ----------
const swirlTexs = new Map();
function swirlTex(a, b) {
  const key = a + b;
  if (!swirlTexs.has(key)) {
    swirlTexs.set(key, canvasTex(128, (x) => {
      const img = x.createImageData(128, 128);
      const ca = new THREE.Color(a);
      const cb = new THREE.Color(b);
      for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
        const dx = i - 64;
        const dy = j - 64;
        const r = Math.hypot(dx, dy);
        const v = Math.sin(Math.atan2(dy, dx) * 2 + r * 0.22) > 0;
        const c = v ? ca : cb;
        const o = (j * 128 + i) * 4;
        img.data[o] = c.r * 255;
        img.data[o + 1] = c.g * 255;
        img.data[o + 2] = c.b * 255;
        img.data[o + 3] = 255;
      }
      x.putImageData(img, 0, 0);
    }));
  }
  return swirlTexs.get(key);
}
const lolliMats = new Map();
function lolliMat(a, b, glow = 0.25) {
  const key = a + b + glow;
  if (!lolliMats.has(key)) {
    const t = swirlTex(a, b);
    lolliMats.set(key, [
      material(b, { roughness: 0.15 }),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.12, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow }),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.12, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow }),
    ]);
  }
  return lolliMats.get(key);
}
// 波板糖：圓片面向 ±z，有支棍（沿 -y）；回傳轉軸（disc 自己 rotation.z 轉）
function lollipop(parent, r, stickL, mats, x = 0, y = 0, z = 0) {
  const p = ap(parent, x, y, z);
  cyl(p, 0.018 * (r / 0.15) + 0.006, 0.018 * (r / 0.15) + 0.006, stickL, 0xfff8ef, 0, -stickL / 2, 0, 6);
  const disc = new THREE.Mesh(geo(`lolli${r}`, () => new THREE.CylinderGeometry(r, r, r * 0.25, 24)), mats);
  disc.rotation.x = PI / 2;
  disc.castShadow = true;
  const spin = ap(p);
  spin.add(disc);
  p.userData.spin = spin;
  return p;
}
const SWIRLS = [['#ff1744', '#fff3f6'], ['#00e5ff', '#e8fffe'], ['#ffd600', '#ff6d00'], ['#d500f9', '#fbe9ff'], ['#00e676', '#f1fff6']];

// =================================================================
// 🐻 Gummy Cub（Common）
function gummyCub() {
  const g = new THREE.Group();
  const root = ap(g);
  const JELLY = new THREE.MeshStandardMaterial({ color: 0xff1744, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.72, emissive: 0x7a0010, emissiveIntensity: 0.5 });
  const CORE = glowMat(0xff8a80, 1.4);
  const SUGAR = material(0xffffff, { roughness: 0.3 });
  const body = ap(root, 0, 0.4, 0.04);
  bl(body, 0.3, 0.27, 0.38, JELLY);
  const core = bl(body, 0.15, 0.13, 0.2, CORE);
  core.userData.keep = true;
  const head = ap(root, 0, 0.64, -0.32);
  bl(head, 0.24, 0.21, 0.21, JELLY);
  const hc = bl(head, 0.1, 0.09, 0.09, CORE);
  hc.userData.keep = true;
  bl(head, 0.12, 0.08, 0.11, JELLY, 0, -0.07, -0.16);
  bl(head, 0.045, 0.03, 0.03, glossy(0x4a0010), 0, -0.04, -0.27);
  for (const s of [-1, 1]) {
    bl(head, 0.08, 0.08, 0.05, JELLY, s * 0.17, 0.17, 0.02);
    // 白糖粒（尖晶）
    for (let i = 0; i < 2; i++) {
      const c = cone(body, 0.03, 0.08, SUGAR, s * (0.12 + i * 0.08), 0.24 - i * 0.04, -0.1 + i * 0.2, 4);
      c.rotation.z = -s * 0.5;
    }
  }
  const E = fierceEyes(head, 0.08, 0.04, -0.195, 0.04, 0.015, 0xffea00, { slant: 0.35, k: 2.4, brow: JELLY });
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.17, 0.24, sz * 0.2);
    bl(l, 0.1, 0.14, 0.11, JELLY, 0, -0.1, 0);
    for (let i = -1; i <= 1; i++) cone(l, 0.018, 0.06, SUGAR, i * 0.04, -0.2, -0.1, 4).rotation.x = -PI / 2;
    return l;
  });
  bl(root, 0.06, 0.06, 0.06, JELLY, 0, 0.42, 0.42);
  const ring = glowRing(g, 0.6, 0xff1744, 0.25);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 11, 0.6);
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.7 : -0.7)));
    // 啫喱：行路時身同頭有少少延遲震
    const jig = Math.sin(t * 11) * 0.04 * moving + Math.sin(t * 3) * 0.015;
    root.scale.set(1 + jig, 1 - jig, 1 + jig);
    root.position.set(0, 0, 0);
    head.rotation.set(Math.sin(t * 11 - 0.6) * 0.06 * moving, Math.sin(t * 0.9) * 0.3 * (1 - moving), Math.sin(t * 1.3) * 0.05);
    body.rotation.z = Math.sin(t * 11 - 0.3) * 0.04 * moving;
    CORE.emissiveIntensity = 1.2 + 0.4 * Math.sin(t * 2.5);
    // 🍬 Jelly Wobble：壓扁 → 彈高拉長 → 左右大力震（好似啫喱），糖心大發光
    if (k >= 0) {
      const w = bump(k, 0.02, 0.98);
      const f = Math.sin(t * 22) * Math.exp(-((k * 3) % 1) * 2) * 0.28 * w;
      root.scale.set(1 + f, 1 - f * 1.2, 1 + f);
      root.position.y = Math.max(0, Math.sin(k * PI * 3)) * 0.18 * w;
      root.rotation.z = Math.sin(t * 15) * 0.15 * w;
      head.rotation.z += Math.sin(t * 15 - 1) * 0.25 * w;
      CORE.emissiveIntensity += w * 2;
      JELLY.emissiveIntensity = 0.5 + w * 0.6;
      ring.material.opacity = 0.25 + w * 0.4;
    } else {
      root.rotation.z = 0;
      JELLY.emissiveIntensity = 0.5;
      ring.material.opacity = 0.25;
    }
    eyeLife(E, t, 0.5, 2.4);
  };
  g.userData.height = 0.86;
  g.userData.move = 'walk';
  g.userData.gait = 'hop';
  g.userData.signature = true;
  bakeAll(g);
  return g;
}

// =================================================================
// 🐑 Marshmallow Lamb（Rare）
function marshmallowLamb() {
  const g = new THREE.Group();
  const root = ap(g);
  const CREAM = material(0xfff8ee, { roughness: 0.85 });
  const TOAST = material(0xe9bd85, { roughness: 0.8 });
  const PINK = material(0xffd6e4, { roughness: 0.85 });
  const COCOA = material(0x3b2418, { roughness: 0.6 });
  const CARAMEL = glowMat(0xe8a040, 0.35, { roughness: 0.25, metalness: 0.2 });
  const body = pivot0(root, 0, 0.62, 0.05);
  bl(body, 0.34, 0.3, 0.48, CREAM);
  // ☁️ 棉花糖羊毛（每粒一個轉軸，膨脹時一粒粒彈）
  const wool = ap(body);
  const puffs = [];
  const N = 26;
  for (let i = 0; i < N; i++) {
    const yv = 1 - (i + 0.5) / N; // 上半球
    const rr = Math.sqrt(1 - yv * yv);
    const a = i * 2.39996;
    const x = Math.cos(a) * rr * 0.34;
    const z = Math.sin(a) * rr * 0.5;
    const y = yv * 0.3 - 0.02;
    const p = ap(wool, x, y, z);
    p.lookAt(new THREE.Vector3(x * 3, y * 3 + 0.3, z * 3).add(wool.position));
    const m = cyl(p, 0.085, 0.085, 0.11, i % 3 === 0 ? PINK : CREAM, 0, 0, 0, 12);
    m.rotation.x = PI / 2;
    const top = cyl(p, 0.07, 0.085, 0.015, TOAST, 0, 0, 0.058, 12);
    top.rotation.x = PI / 2;
    p.userData.base = p.position.clone();
    puffs.push(p);
  }
  const head = ap(root, 0, 0.82, -0.48);
  mbox(head, 0.26, 0.3, 0.34, COCOA, 0, 0, 0, 0.35);
  mbox(head, 0.2, 0.18, 0.16, COCOA, 0, -0.06, -0.2, 0.35);
  for (let i = 0; i < 3; i++) {
    const tf = cyl(head, 0.07, 0.07, 0.09, i === 1 ? PINK : CREAM, (i - 1) * 0.09, 0.17, 0.02, 10);
    tf.rotation.z = (i - 1) * 0.4;
  }
  const E = fierceEyes(head, 0.08, 0.04, -0.171, 0.045, 0.016, 0xff4081, { slant: 0.3, k: 2.4, brow: COCOA });
  for (const s of [-1, 1]) {
    const ear = mbox(head, 0.16, 0.05, 0.08, COCOA, s * 0.18, 0.04, 0.02, 0.3);
    ear.rotation.z = s * -0.3;
    // 🌀 焦糖捲角
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * PI * 1.6;
      const r = 0.12 - i * 0.006;
      pts.push([s * (0.12 + i * 0.012), 0.08 + Math.sin(a) * r, 0.06 + -Math.cos(a) * r + 0.12]);
    }
    taper(head, pts, 0.05, 0.015, CARAMEL, 20, 8);
  }
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.18, 0.42, sz * 0.28);
    mbox(l, 0.1, 0.4, 0.11, COCOA, 0, -0.2, 0, 0.35);
    mbox(l, 0.12, 0.07, 0.13, CARAMEL, 0, -0.39, 0, 0.3);
    return l;
  });
  const tail = ap(root, 0, 0.72, 0.52);
  cyl(tail, 0.07, 0.07, 0.09, CREAM, 0, 0, 0.02, 10).rotation.x = 0.6;
  const sparkle = particles(g, 12, { color: 0xffd6e4, size: 0.07, r: 0.6, h: 1.2, y0: 0.4, speed: 0.4 });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 9, 0.5);
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.6 : -0.6)));
    root.position.set(0, 0, 0);
    head.position.set(0, 0.82, -0.48);
    head.rotation.set(Math.sin(t * 9) * 0.05 * moving, Math.sin(t * 0.8) * 0.3 * (1 - moving), 0);
    tail.rotation.y = Math.sin(t * 8) * 0.4;
    let puff = 0;
    // ☁️ Puff Up：羊毛一粒粒膨脹到好大（成隻變大波波）、浮起少少，角發光，再「噗」一聲縮返
    if (k >= 0) {
      puff = smooth(k / 0.35) * (1 - smooth((k - 0.8) / 0.18));
      root.position.y = puff * 0.25 + Math.sin(t * 3) * 0.04 * puff;
      head.rotation.x = -0.25 * puff;
      head.position.set(0, 0.82 + puff * 0.12, -0.48 - puff * 0.2);
      legs.forEach((l, i) => (l.rotation.x += Math.sin(t * 6 + i) * 0.3 * puff));
    }
    wool.scale.setScalar(1 + puff * 0.3);
    puffs.forEach((p, i) => {
      const s = 1 + puff * (0.45 + 0.15 * Math.sin(t * 7 + i)) + Math.sin(t * 2 + i) * 0.03;
      p.scale.setScalar(s);
      p.position.copy(p.userData.base).multiplyScalar(1 + puff * 0.2);
    });
    CARAMEL.emissiveIntensity = 0.35 + puff * 1.4;
    sparkle(t, 0.4 + puff * 0.6);
    eyeLife(E, t, 1.3, 2.4 + puff * 2);
  };
  g.userData.height = 1.05;
  g.userData.move = 'walk';
  g.userData.gait = 'hop';
  g.userData.signature = true;
  bakeAll(g);
  return g;
}
function pivot0(parent, x, y, z) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}

// =================================================================
// 🦚 Lollipop Peacock（Epic）
function lollipopPeacock() {
  const g = new THREE.Group();
  const root = ap(g);
  const TEAL = material(0x006d77, { roughness: 0.15, metalness: 0.3 });
  const BLUE = material(0x0d47a1, { roughness: 0.15, metalness: 0.3 });
  const GOLDM = metal(GOLD, { roughness: 0.25, emissive: 0x6b4a00, emissiveIntensity: 0.4 });
  const body = ap(root, 0, 0.78, 0.05);
  bl(body, 0.27, 0.3, 0.44, BLUE);
  bl(body, 0.2, 0.24, 0.2, TEAL, 0, 0.05, -0.28);
  for (const s of [-1, 1]) {
    const w = slab(body, [[0, 0.12], [0.35, 0.14], [0.7, 0.06], [0.9, -0.04], [0.5, -0.1], [0.1, -0.1]], 0.04, 0, { key: 'pcWing', bevel: 0.015, smooth: false, extra: TEAL });
    w.rotation.y = -PI / 2;
    w.position.set(s * 0.26, 0.02, -0.18);
    w.rotation.z = -0.15;
    tube(body, [[s * 0.285, 0.15, -0.15], [s * 0.29, 0.12, 0.2], [s * 0.27, 0.0, 0.6]], 0.015, GOLDM, { seg: 10, radial: 4 });
  }
  const neck = ap(root, 0, 0.95, -0.3);
  taper(neck, [[0, 0, 0], [0, 0.2, -0.08], [0, 0.42, -0.02]], 0.12, 0.07, BLUE, 12, 8);
  const head = ap(neck, 0, 0.5, -0.04);
  bl(head, 0.1, 0.1, 0.13, BLUE);
  bl(head, 0.06, 0.03, 0.06, material(0xffffff, { roughness: 0.3 }), 0, 0.0, -0.08).scale.set(0.11, 0.025, 0.06);
  const bk = cone(head, 0.03, 0.13, metal(0x37474f), 0, -0.02, -0.17, 5);
  bk.rotation.x = -PI / 2 - 0.15;
  const E = fierceEyes(head, 0.06, 0.02, -0.105, 0.03, 0.011, 0xffd740, { slant: 0.35, k: 2.4, brow: GOLDM });
  for (const e of E.eyes) e.rotation.y = (e.position.x > 0 ? -1 : 1) * 0.5;
  // 冠：3 支細波板糖
  const crest = [];
  for (let i = -1; i <= 1; i++) {
    const c = lollipop(head, 0.035, 0.18, lolliMat(...SWIRLS[(i + 3) % 5], 0.6), i * 0.035, 0.19, 0.02);
    c.rotation.z = -i * 0.3;
    c.rotation.y = PI / 2;
    crest.push(c);
  }
  // 🍭 尾巴：9 粒漩渦波板糖扇
  const fan = ap(root, 0, 0.8, 0.42);
  const arms = [];
  for (let i = 0; i < 9; i++) {
    const u = (i - 4) / 4;
    const ring = Math.abs(i - 4) % 2;
    const L = 1.15 - Math.abs(u) * 0.3 + ring * 0.1;
    const arm = ap(fan);
    arm.userData.u = u;
    const lp = lollipop(arm, 0.2 - Math.abs(u) * 0.03, L, lolliMat(...SWIRLS[i % 5], 0.35), 0, L, 0);
    arms.push({ arm, lp });
  }
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.11, 0.55, 0.05);
    cyl(l, 0.025, 0.025, 0.52, metal(0x78909c), 0, -0.27, 0, 6);
    for (const r of [-0.5, 0, 0.5]) {
      const toe = mbox(l, 0.025, 0.025, 0.12, metal(0x78909c), 0, -0.53, -0.05, 0.3);
      toe.rotation.y = r;
    }
    return l;
  });
  const sparkle = particles(g, 16, { colors: [0xff1744, 0x00e5ff, 0xffd600, 0xd500f9, 0x00e676], size: 0.08, r: 1.0, h: 2, y0: 0.3, speed: 0.3 });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    const w = t * 8;
    legs.forEach((l, i) => (l.rotation.x = Math.sin(w + i * PI) * 0.55 * moving + jk * 0.6));
    root.position.set(0, Math.abs(Math.sin(w)) * 0.03 * moving, 0);
    root.rotation.set(0, 0, 0);
    neck.rotation.x = Math.sin(w) * 0.12 * moving + Math.sin(t * 1.4) * 0.04;
    head.rotation.y = Math.sin(t * 0.9) * 0.4 * (1 - moving);
    crest.forEach((c, i) => (c.userData.spin.rotation.z = t * (1 + i * 0.3)));
    let open = 0;
    // 🍭 Swirl Fan：開屏（扇企起、散開），每粒波板糖轉，左右擺下身
    if (k >= 0) {
      open = smooth(k / 0.25) * (1 - smooth((k - 0.85) / 0.15));
      root.rotation.y = Math.sin(t * 3) * 0.25 * open;
      neck.rotation.x -= 0.15 * open;
    }
    fan.rotation.x = 1.25 * (1 - open) + 0.25 * open + Math.sin(t * 1.2) * 0.03;
    arms.forEach(({ arm, lp }, i) => {
      arm.rotation.z = -arm.userData.u * (0.25 + 0.95 * open);
      lp.userData.spin.rotation.z = t * (0.4 + open * 6) * (i % 2 ? 1 : -1);
      lp.scale.setScalar(0.75 + 0.25 * open);
    });
    sparkle(t, 0.3 + open * 0.7);
    eyeLife(E, t, 2.0, 2.4 + open * 1.5);
  };
  g.userData.height = 1.6;
  g.userData.move = 'walk';
  g.userData.signature = true;
  bakeAll(g);
  return g;
}

// =================================================================
// 🦦 Cocoa Otter（Legendary）
function cocoaOtter() {
  const g = new THREE.Group();
  const root = ap(g);
  const CHOC = material(0x3e2115, { roughness: 0.25, metalness: 0.1 });
  const MILK = material(0x8d5a3b, { roughness: 0.3 });
  const WHITE = material(0xfff3e0, { roughness: 0.25 });
  const GOLDM = metal(GOLD, { roughness: 0.25, emissive: 0x7a5200, emissiveIntensity: 0.5 });
  const COCOA = glowMat(0xff9e40, 0.9);
  const spine = ap(root, 0, 0.1, 0.22);
  bl(spine, 0.32, 0.56, 0.3, CHOC, 0, 0.5, 0);
  bl(spine, 0.22, 0.44, 0.1, MILK, 0, 0.5, -0.23);
  // 白朱古力淋面（背脊 + 兩邊）
  tube(spine, [[0, 1.0, 0.12], [0, 0.6, 0.29], [0, 0.15, 0.24]], 0.035, WHITE, { seg: 14, radial: 6 });
  for (const s of [-1, 1]) {
    tube(spine, [[s * 0.2, 0.95, 0.12], [s * 0.3, 0.65, 0.1], [s * 0.27, 0.4, 0.14]], 0.022, WHITE, { seg: 10, radial: 5 });
    bl(spine, 0.035, 0.05, 0.035, WHITE, s * 0.27, 0.38, 0.14);
  }
  const head = ap(spine, 0, 1.12, -0.02);
  bl(head, 0.25, 0.21, 0.24, CHOC);
  bl(head, 0.15, 0.09, 0.12, MILK, 0, -0.07, -0.18);
  bl(head, 0.05, 0.035, 0.035, glossy(0x111111), 0, -0.04, -0.3);
  for (const s of [-1, 1]) {
    bl(head, 0.06, 0.06, 0.04, CHOC, s * 0.21, 0.12, 0.04);
    for (let i = 0; i < 2; i++) {
      const wsk = mbox(head, 0.2, 0.01, 0.01, WHITE, s * 0.2, -0.08 + i * 0.04, -0.2, 0.3);
      wsk.rotation.z = s * (i - 0.5) * 0.3;
    }
  }
  const E = fierceEyes(head, 0.1, 0.05, -0.215, 0.05, 0.018, 0xff9100, { slant: 0.3, k: 2.6, brow: CHOC });
  // ☕ 熱朱古力杯（金色）+ 棉花糖
  const mug = ap(spine, 0, 0.62, -0.38);
  cyl(mug, 0.12, 0.1, 0.18, GOLDM, 0, 0, 0, 16);
  cyl(mug, 0.105, 0.105, 0.01, COCOA, 0, 0.085, 0, 16);
  torus(mug, 0.06, 0.018, GOLDM, 0.13, 0, 0).scale.set(1, 1.2, 1);
  const mallows = [0, 1, 2].map((i) => {
    const m = ap(mug, (i - 1) * 0.05, 0.1, (i % 2) * 0.03);
    mbox(m, 0.06, 0.06, 0.06, i === 1 ? material(0xffd6e4, { roughness: 0.8 }) : material(0xfffdf8, { roughness: 0.8 }), 0, 0, 0, 0.3);
    return m;
  });
  const steam = particles(mug, 10, { color: 0xffcc80, size: 0.07, r: 0.05, h: 0.45, y0: 0.1, speed: 0.6, swirl: 2 });
  const arms = [-1, 1].map((s) => {
    const a = ap(spine, s * 0.31, 0.86, -0.2);
    const ab = mbox(a, 0.09, 0.3, 0.1, CHOC, 0, -0.13, 0, 0.4);
    ab.rotation.x = 0.0;
    a.rotation.x = -0.75;
    a.rotation.z = s * -0.35;
    cone(a, 0.03, 0.06, WHITE, 0, -0.3, -0.02, 4).rotation.x = PI;
    return a;
  });
  const feet = [-1, 1].map((s) => {
    const f = ap(root, s * 0.16, 0.06, 0.0);
    mbox(f, 0.13, 0.08, 0.22, CHOC, 0, -0.01, -0.06, 0.4);
    return f;
  });
  const tail = ap(spine, 0, 0.05, 0.25);
  const tl = taper(tail, [[0, 0, 0], [0, -0.22, 0.3], [0, -0.32, 0.7]], 0.12, 0.04, CHOC, 12, 8);
  tl.scale.set(1.4, 0.6, 1);
  const ring = glowRing(g, 1.0, 0x40c4ff, 0.0);
  const ripple = shockRing(g, 0x80d8ff);
  const sparkle = particles(g, 14, { color: 0xffd180, size: 0.08, r: 0.8, h: 1.8, y0: 0.2, speed: 0.25 });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    let a = -1.25 * moving;
    let lift = 0;
    let headX = 0;
    let fl = 0;
    // 🛶 Cocoa Float：向後瞓低浮喺水面（一圈圈水紋），杯放喺肚，棉花糖一粒粒彈出嚟再跌返入杯
    if (k >= 0) {
      fl = smooth(k / 0.2) * (1 - smooth((k - 0.85) / 0.15));
      a = a * (1 - fl) + 0.75 * fl;
      lift = fl * (0.3 + Math.sin(t * 2.2) * 0.04);
      headX = -1.0 * fl;
      ripple(fl * (1 - ((t * 0.7) % 1)) * 0.7, 0.5 + ((t * 0.7) % 1) * 1.4);
    } else ripple(0, 0);
    spine.rotation.x = a;
    spine.rotation.z = Math.sin(t * 1.6) * 0.06 * fl + Math.sin(t * 8) * 0.06 * moving;
    root.position.set(0, lift + 0.24 * moving * (1 - fl), 0);
    head.rotation.x = -a * 0.9 + headX * 0.25 + Math.sin(t * 1.1) * 0.04;
    head.rotation.y = Math.sin(t * 0.8) * 0.3 * (1 - moving) * (1 - fl);
    tail.rotation.x = -a * 0.9;
    tail.rotation.y = Math.sin(t * (moving ? 8 : 2)) * 0.3;
    arms.forEach((ar, i) => (ar.rotation.x = -0.75 + Math.sin(t * 8 + i * PI) * 0.5 * moving));
    feet.forEach((f, i) => {
      f.rotation.x = Math.sin(t * 8 + i * PI) * 0.6 * moving - fl * 1.2;
      f.position.y = 0.06 + fl * 0.1;
    });
    mallows.forEach((m, i) => {
      const u = (t * 0.9 + i / 3) % 1;
      const h = fl > 0.1 ? Math.sin(u * PI) * 0.45 * fl : 0;
      m.position.y = 0.1 + h;
      m.rotation.set(u * 5 * fl, u * 3 * fl, 0);
    });
    COCOA.emissiveIntensity = 0.8 + 0.3 * Math.sin(t * 3) + fl;
    ring.material.opacity = fl * 0.45;
    steam(t);
    sparkle(t, 0.5 + fl * 0.5);
    eyeLife(E, t, 2.6, 2.6);
    void jk;
  };
  g.userData.height = 1.5;
  g.userData.move = 'swim';
  g.userData.signature = true;
  g.userData.specialDur = 3.8;
  bakeAll(g);
  return g;
}

// =================================================================
// 🦌 Rock Candy Stag（Mythic）
const crystalGeo = () => geo('rcCrystal', () => new THREE.OctahedronGeometry(1, 0));
function crystal(parent, s, m, x, y, z, rx = 0, rz = 0) {
  const c = mesh(parent, crystalGeo(), m, x, y, z);
  c.scale.set(s * 0.32, s, s * 0.32);
  c.rotation.set(rx, 0.4, rz);
  return c;
}
function rockCandyStag() {
  const g = new THREE.Group();
  const rearP = ap(g, 0, 0, 0.62);
  const root = ap(rearP, 0, 0, -0.62);
  const BODY = material(0x3a1d4f, { roughness: 0.2, metalness: 0.25 });
  const BODY_L = material(0x6a3a8c, { roughness: 0.25, metalness: 0.2 });
  const STICK = material(0xfff3e6, { roughness: 0.3 });
  const C = [glowMat(0x40e0ff, 1.4, { roughness: 0.1, transparent: true, opacity: 0.9 }), glowMat(0xff4fd8, 1.4, { roughness: 0.1, transparent: true, opacity: 0.9 }), glowMat(0xb388ff, 1.4, { roughness: 0.1, transparent: true, opacity: 0.9 })];
  const body = ap(root, 0, 1.55, 0);
  mbox(body, 0.66, 0.68, 1.5, BODY, 0, 0, 0, 0.4);
  bl(body, 0.3, 0.32, 0.26, BODY_L, 0, -0.05, -0.68);
  // 背脊水晶
  for (let i = 0; i < 5; i++) crystal(body, 0.22 - Math.abs(i - 2) * 0.03, C[i % 3], 0, 0.36, -0.5 + i * 0.25, 0.3, (i % 2 ? 1 : -1) * 0.2);
  // 白糖斑
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) bl(body, 0.05, 0.05, 0.03, STICK, s * 0.335, 0.12 - (i % 2) * 0.15, -0.5 + i * 0.2);
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(root, sx * 0.24, 1.35, sz * 0.58);
    mbox(l, 0.18, 0.7, 0.22, BODY, 0, -0.32, 0, 0.4);
    mbox(l, 0.12, 0.62, 0.14, BODY_L, 0, -0.9, 0, 0.4);
    crystal(l, 0.14, C[0], 0, -1.25, 0);
    return l;
  });
  const neck = ap(root, 0, 1.8, -0.65);
  mbox(neck, 0.34, 0.8, 0.38, BODY, 0, 0.3, -0.05, 0.4).rotation.x = -0.35;
  const head = ap(neck, 0, 0.75, -0.2);
  mbox(head, 0.36, 0.36, 0.44, BODY, 0, 0, 0, 0.35);
  mbox(head, 0.24, 0.22, 0.36, BODY_L, 0, -0.08, -0.3, 0.35);
  bl(head, 0.06, 0.045, 0.04, glossy(0xff1744), 0, -0.02, -0.48);
  const E = fierceEyes(head, 0.15, 0.06, -0.221, 0.06, 0.022, 0x40e0ff, { slant: 0.3, k: 2.8, brow: BODY_L });
  for (const s of [-1, 1]) {
    const ear = cone(head, 0.07, 0.26, BODY, s * 0.22, 0.16, 0.08, 4);
    ear.rotation.z = -s * 1.1;
  }
  // 💎 冰糖鹿角：糖棍 + 一嚿嚿水晶
  const antlers = [-1, 1].map((s) => {
    const a = ap(head, s * 0.1, 0.18, 0.05);
    a.rotation.z = -s * 0.45;
    a.rotation.x = 0.25;
    cyl(a, 0.03, 0.04, 0.9, STICK, 0, 0.45, 0, 6);
    const tines = [[0.3, 0.7], [0.55, -0.6], [0.8, 0.5]];
    tines.forEach(([h, ang], i) => {
      const tp = pivot0(a, 0, h, 0);
      tp.rotation.z = ang * s * -1;
      cyl(tp, 0.022, 0.022, 0.36, STICK, 0, 0.18, 0, 5);
      for (let j = 0; j < 3; j++) crystal(tp, 0.12 + (j === 0 ? 0.05 : 0), C[(i + j) % 3], (j - 1) * 0.05, 0.3 + j * 0.05, (j % 2) * 0.04, (j - 1) * 0.4, (j - 1) * 0.3);
    });
    for (let j = 0; j < 3; j++) crystal(a, 0.16, C[(j + 1) % 3], (j - 1) * 0.06, 0.95 + (j === 1 ? 0.08 : 0), 0, 0, (j - 1) * 0.5);
    return a;
  });
  const tail = ap(root, 0, 1.75, 0.75);
  cone(tail, 0.1, 0.3, BODY_L, 0, 0.05, 0.08, 5).rotation.x = 1.2;
  const sparkle = particles(g, 30, { colors: [0x40e0ff, 0xff4fd8, 0xb388ff, 0xffffff], size: 0.14, r: 1.4, h: 3.4, y0: 0.3, speed: 0.3 });
  const ring = glowRing(g, 1.8, 0xb388ff, 0.35);
  const shock = shockRing(g, 0x80f0ff);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    walkLegs(legs, t, moving, 7, 0.45);
    legs.forEach((l, i) => (l.rotation.x += jk * (i < 2 ? 0.6 : -0.6)));
    root.position.set(0, Math.abs(Math.sin(t * 7)) * 0.04 * moving, 0);
    neck.rotation.x = Math.sin(t * 7) * 0.05 * moving;
    head.rotation.set(0, Math.sin(t * 0.6) * 0.25 * (1 - moving), Math.sin(t * 0.9) * 0.04);
    tail.rotation.x = Math.sin(t * 5) * 0.2;
    antlers.forEach((a) => (a.rotation.y = 0));
    let rear = 0;
    let flash = 0;
    // ✨ Sugar Sparkle：前腳舉高企起 → 重重踩落地：水晶爆光、閃粉、地面衝擊波
    if (k >= 0) {
      rear = bump(k, 0.05, 0.6) ;
      const stomp = k > 0.5 ? Math.exp(-(k - 0.5) * 8) : 0;
      flash = rear * 0.6 + stomp * 2.5;
      legs[0].rotation.x -= rear * 1.0;
      legs[1].rotation.x -= rear * 0.8;
      neck.rotation.x -= rear * 0.3;
      head.rotation.x = 0.2 * rear;
      shock(stomp * 0.9, 0.6 + (1 - stomp) * 3);
    } else shock(0, 0);
    rearP.rotation.x = rear * 0.55;
    const pulse = 1.2 + 0.4 * Math.sin(t * 2.5);
    C.forEach((m, i) => (m.emissiveIntensity = pulse + Math.sin(t * 4 + i * 2) * 0.3 + flash * 2.5));
    sparkle(t * (1 + flash), 0.5 + Math.min(0.5, flash));
    ring.material.opacity = 0.3 + Math.min(0.5, flash * 0.3);
    eyeLife(E, t, 0.3, 2.8 + flash);
  };
  g.userData.height = 3.25;
  g.userData.move = 'walk';
  g.userData.fidgets = ['look', 'wiggle', 'sniff', 'look', 'stretch', 'shake'];
  g.userData.signature = true;
  g.userData.specialDur = 3.4;
  bakeAll(g);
  return g;
}

// =================================================================
// 🐦‍🔥 Toffee Phoenix（Eternal）
const FLAME = [[0, -0.07], [0.3, -0.15], [0.65, -0.13], [0.9, -0.05], [1.15, 0.07], [0.92, 0.05], [0.98, 0.16], [0.7, 0.16], [0.35, 0.13], [0, 0.07]];
const SPRINKLES = [0xff1744, 0x2979ff, 0x00e676, 0xffea00, 0xd500f9, 0xff9100];
function toffeePhoenix() {
  const g = new THREE.Group();
  const root = ap(g);
  const TOFFEE = new THREE.MeshStandardMaterial({ color: 0xd98a1c, emissive: 0xb35c00, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.35 });
  const CREAM = glowMat(0xffe0a3, 0.35, { roughness: 0.2 });
  const FL = [0x8a3b00, 0xc25e00, 0xe88a10, 0xffb52e, 0xffd77a].map((c) => glowMat(c, 0.7, { roughness: 0.2, metalness: 0.2 }));
  const SPR = SPRINKLES.map((c) => glowMat(c, 0.9));
  const GOLDM = metal(GOLD, { roughness: 0.2, emissive: 0x7a5200, emissiveIntensity: 0.6 });
  const body = ap(root, 0, 2.2, 0.1);
  bl(body, 0.55, 0.65, 0.85, TOFFEE);
  bl(body, 0.4, 0.5, 0.3, CREAM, 0, -0.08, -0.55);
  // 胸前焦糖滴
  for (let i = 0; i < 5; i++) {
    const d = cone(body, 0.06, 0.22, TOFFEE, (i - 2) * 0.14, -0.55 + Math.abs(i - 2) * 0.05, -0.5 + Math.abs(i - 2) * 0.08, 6);
    d.rotation.x = PI;
  }
  const head = ap(root, 0, 3.15, -0.55);
  bl(head, 0.36, 0.33, 0.42, TOFFEE);
  const bk = cone(head, 0.11, 0.42, GOLDM, 0, -0.08, -0.5, 6);
  bk.rotation.x = -PI / 2 - 0.35;
  const E = fierceEyes(head, 0.17, 0.06, -0.33, 0.09, 0.03, 0xfff176, { slant: 0.35, k: 3.2, brow: GOLDM });
  for (const e of E.eyes) e.rotation.y = (e.position.x > 0 ? -1 : 1) * 0.35;
  // 太妃糖火焰冠
  for (let i = 0; i < 5; i++) {
    const c = pivot0(head, (i - 2) * 0.08, 0.25, 0.15);
    c.rotation.set(0.5, PI / 2, PI / 2 - 0.2 + (i - 2) * 0.22);
    const f = slab(c, FLAME, 0.05, 0, { key: 'tpFlame', bevel: 0.015, extra: FL[2 + (i % 3)] });
    f.scale.set(1.0 - Math.abs(i - 2) * 0.18, 1.6, 1);
  }
  // 🔥 太妃糖火焰翼 + 彩色糖碎
  const wings = [-1, 1].map((s) => {
    const w = ap(root, s * 0.45, 2.55, 0.0);
    for (let i = 0; i < 7; i++) {
      const f = pivot0(w, 0, 0, 0);
      f.rotation.set(0, s > 0 ? -0.15 - i * 0.12 : PI + 0.15 + i * 0.12, 0.6 - i * 0.2);
      const L = 2.0 + i * 0.22 - (i > 4 ? (i - 4) * 0.45 : 0);
      const fe = slab(f, FLAME, 0.06, 0, { key: 'tpFlame', bevel: 0.015, extra: FL[Math.min(4, i)] });
      fe.scale.set(L, 1.9, 1);
      for (let j = 0; j < 2; j++) {
        const sp1 = mbox(f, 0.12, 0.035, 0.035, SPR[(i * 2 + j + (s > 0 ? 0 : 3)) % 6], L * (0.45 + j * 0.25), 0.04 * (j ? -1 : 1), 0.05, 0.4);
        sp1.rotation.z = (i + j) * 1.3;
      }
    }
    return { w, s };
  });
  // 長尾（焦糖絲帶）
  const tail = ap(root, 0, 2.0, 0.85);
  const tails = [-2, -1, 0, 1, 2].map((kk) => {
    const tp = ap(tail);
    const pts = [[0, 0, 0], [kk * 0.15, -0.3, 0.8], [kk * 0.45, -0.25, 1.7], [kk * 0.6, 0.25, 2.4]];
    taper(tp, pts, 0.14, 0.03, FL[Math.abs(kk) + 1], 14, 6);
    bl(tp, 0.08, 0.12, 0.08, SPR[(kk + 5) % 6], kk * 0.62, 0.3, 2.45);
    return tp;
  });
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.22, 1.6, 0.1);
    cyl(l, 0.06, 0.06, 0.9, GOLDM, 0, -0.45, 0, 6);
    for (const tx of [-1, 0, 1]) {
      const toe = cone(l, 0.04, 0.24, GOLDM, tx * 0.08, -0.88, -0.1, 5);
      toe.rotation.x = -PI / 2 - 0.3;
    }
    return l;
  });
  const sprinkleRain = particles(g, 60, { colors: SPRINKLES, size: 0.16, r: 3.2, h: 4.5, y0: 0, speed: 0.45, swirl: 0.3, mode: 'fall' });
  const embers = particles(g, 30, { color: 0xffb74d, size: 0.18, r: 1.8, h: 5, y0: 0.4, speed: 0.35, swirl: 1 });
  const ring = glowRing(g, 3.0, 0xffa000, 0.45);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    const fly = g.userData.flying;
    const flap = fly ? Math.sin(t * 7) * 0.55 : Math.sin(t * 1.8) * 0.1;
    let spread = 0;
    if (k >= 0) spread = smooth(k / 0.2) * (1 - smooth((k - 0.85) / 0.15));
    wings.forEach(({ w, s }) => {
      w.rotation.z = s * (0.15 + flap * (1 - spread) + spread * (0.75 + Math.sin(t * 9) * 0.2) + jk * 0.4);
      w.rotation.y = s * spread * 0.25;
    });
    legs.forEach((l, i) => (l.rotation.x = fly ? 0.9 : Math.sin(t * 8 + i * PI) * 0.45 * moving));
    // 🌈 Sprinkle Storm：張盡翼、升高、成身發光，彩虹糖碎好似落雨咁由翼跌落
    root.position.set(0, (fly ? 0 : 0.05 + Math.sin(t * 2) * 0.05) + Math.abs(Math.sin(t * 8)) * 0.04 * moving + spread * (0.8 + Math.sin(t * 3) * 0.1), 0);
    root.rotation.x = -spread * 0.15;
    head.rotation.set(-spread * 0.3, Math.sin(t * 0.9) * 0.3 * (1 - moving) * (1 - spread), 0);
    tail.rotation.x = Math.sin(t * 2.1) * 0.1 + spread * 0.25;
    tails.forEach((tp, i) => (tp.rotation.y = Math.sin(t * 1.7 + i) * 0.12));
    FL.forEach((m, i) => (m.emissiveIntensity = 0.6 + 0.3 * Math.sin(t * 5 + i * 1.3) + spread * 0.9));
    TOFFEE.emissiveIntensity = 0.45 + spread * 0.6;
    SPR.forEach((m, i) => (m.emissiveIntensity = 0.8 + 0.6 * Math.sin(t * 6 + i) + spread));
    sprinkleRain(t, 0.25 + spread * 0.75);
    embers(t * (1 + spread));
    ring.material.opacity = 0.4 + spread * 0.35;
    eyeLife(E, t, 1.9, 3.2 + spread * 2);
  };
  g.userData.height = 4.5;
  g.userData.move = 'fly';
  g.userData.signature = true;
  g.userData.specialDur = 3.8;
  bakeAll(g);
  return g;
}

export const CANDY_MODELS = {
  'Gummy Cub': gummyCub,
  'Marshmallow Lamb': marshmallowLamb,
  'Lollipop Peacock': lollipopPeacock,
  'Cocoa Otter': cocoaOtter,
  'Rock Candy Stag': rockCandyStag,
  'Toffee Phoenix': toffeePhoenix,
};
