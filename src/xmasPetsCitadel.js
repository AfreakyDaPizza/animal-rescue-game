// 🏰 Issue #41（聖誕更新第 2 部分）：Biome 14 Frostspire Citadel 嘅 6 隻寵物（寵物號碼 16）
// 🎨 小朋友：「i dont want cute」→ 威武款：正常比例、窄長發光眼、冰晶／金屬／發光細節
//   🦡 Frost Ferret（Common）：雪白長身鼬，冰藍發光爪／耳尖／尾尖、冰藍面罩；簽名「Zigzag Dash」之字衝 → 企起身
//   🦇 Crystal Bat（Rare）：冰晶翼膜 + 翼骨、大尖耳、尖牙；簽名「Ice Flip」翻轉倒吊
//   🌊 Frostbloom Seahorse（Epic）：結冰花瓣砌成嘅海馬（會浮）；簽名「Snowflake Swirl」轉圈 + 雪花環
//   🦄 Glacial Unicorn（Legendary）：冰晶鬃毛、水晶蹄、螺旋水晶角；簽名「Crystal Rear」企起 + 角射光柱
//   🐅 Aurora Sabertooth（Mythic）：深色劍齒虎 + 極光發光間條；簽名「Aurora Roar」大吼、間條閃
//   🐉 Rimecrown Drake（Eternal）：冰龍、冰柱皇冠、水晶翼；簽名「Frost Breath」開翼噴冰（puffs）
// 小工具同 xmasPetsHamlet.js 共用。全部面向 -z、腳喺 y = 0。
import * as THREE from 'three';
import { slab, pivot, material } from './modelKit.js';
import { blink, sig, sp, bump, jumpK, smooth, puffs } from './petKit39.js';
import {
  INK, ap, bl, mbox, cone, cyl, torus, tube, taper, glowMat, ownGlow, glossy, fluffy, ice, asMat, geo, mesh,
  particles, glowRing, glare, earCone, catHead, beast, chain, finish, lathe,
} from './xmasPetsHamlet.js';

const PI = Math.PI;
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
// 以地上一點（z = zb）做軸向後企起（θ > 0 = 前面抬高）
function rearAbout(root, zb, th) {
  root.rotation.x += th;
  root.position.y += zb * Math.sin(th);
  root.position.z += zb - zb * Math.cos(th);
}
// 一條「骨」（翼骨）：由 a 去 b（xz 平面）
function bone(parent, a, b, r, m) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = Math.hypot(dx, dz);
  const o = mbox(parent, L, r, r, m, (a[0] + b[0]) / 2, 0.01, (a[1] + b[1]) / 2, 0.4);
  o.rotation.y = -Math.atan2(dz, dx);
  return o;
}
// 膜翼（蝙蝠／龍）：形狀打橫（x = 向外、y = 向前）；回傳 { p, set(flap, fold, droop) }，同 makeWing 一樣
const BAT_WING = [[0, 0.06], [0.45, 0.13], [1.0, -0.02], [0.8, -0.2], [0.86, -0.47], [0.66, -0.4], [0.6, -0.64], [0.43, -0.42], [0.3, -0.53], [0.15, -0.32], [0, -0.26]];
const TIPS = [[1.0, -0.02], [0.86, -0.47], [0.6, -0.64], [0.3, -0.53]];
function membraneWing(parent, side, x, y, z, len, mem, boneM, { key = 'batW', shards = null } = {}) {
  const p = ap(parent, x, y, z);
  p.rotation.order = 'ZYX';
  const inner = pivot(p);
  if (side < 0) inner.rotation.y = PI;
  const sc = pivot(inner);
  sc.scale.set(len, len, len);
  slab(sc, BAT_WING, 0.012, 0, { key, plane: 'flat', bevel: 0.006, extra: asMat(mem), smooth: false });
  const W = [0.45, -0.13];
  bone(sc, [0, -0.06], W, 0.035, boneM);
  for (const t of TIPS) bone(sc, W, [t[0], -t[1]], 0.02, boneM);
  const claw = cone(sc, 0.02, 0.07, boneM, W[0], 0.02, W[1] - 0.04, 5);
  claw.rotation.x = -PI / 2;
  if (shards) for (let i = 0; i < 4; i++) {
    const u = 0.15 + i * 0.22;
    const c = cone(sc, 0.025, 0.1 + (i % 2) * 0.06, shards, u * (u < 0.45 ? 1 : 1), 0.03, -(u < 0.45 ? 0.06 + u * 0.15 : 0.13 - (u - 0.45) * 0.27) - 0.04, 5);
    c.rotation.x = -PI / 2 - 0.3;
  }
  return {
    p,
    set(flap, fold, droop = 0) {
      p.rotation.set(0, side * -fold * PI * 0.45, side * (flap * (1 - fold) + droop * fold));
    },
  };
}
// 六角雪花（slab 形狀）
function starPts(n, inner, outer = 1) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * PI * 2;
    const r = i % 2 ? inner : outer;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
const FLAKE = (() => {
  // 雪花：6 支有分叉嘅臂
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const R = (r, da) => [Math.cos(a + da) * r, Math.sin(a + da) * r];
    pts.push(R(0.16, -0.5), R(0.55, -0.07), R(0.62, -0.32), R(0.7, -0.08), R(1, -0.04), R(1, 0.04), R(0.7, 0.08), R(0.62, 0.32), R(0.55, 0.07), R(0.16, 0.5));
  }
  return pts;
})();
const PETAL = [[0, 0], [0.22, 0.2], [0.6, 0.26], [0.92, 0.14], [1.05, 0], [0.92, -0.14], [0.6, -0.26], [0.22, -0.2]];

// ======================================================================
// 🦡 Frost Ferret（Common）
// ======================================================================
function frostFerret() {
  const FUR = 0xf3f6f9, ICEB = 0x7fd0ff, MASK = 0x2a4f7a;
  const tipM = ice(ICEB, 1, 1.1);
  const p = beast({
    S: 1.6, len: 0.74, rF: 0.11, rB: 0.125, ys: 1.0, blunt: 0.3, legH: 0.12, legR: 0.026, pawW: 0.06, pawH: 0.03, pawD: 0.075,
    fur: FUR, shin: 0xdde8f2, paw: tipM, neckH: 0.07, neckF: 0.1, neckR: 0.075, walk: 13, stride: 0.75,
  });
  const { head, body } = p;
  // 頭：楔形 + 尖口鼻 + 冰藍面罩
  mbox(head, 0.15, 0.11, 0.15, FUR, 0, 0, 0, 0.35);
  const mz = cone(head, 0.055, 0.11, FUR, 0, -0.025, -0.11, 8);
  mz.rotation.x = -PI / 2;
  bl(head, 0.018, 0.015, 0.015, glossy(0x2a1a22), 0, -0.022, -0.165);
  mbox(head, 0.152, 0.03, 0.06, MASK, 0, 0.012, -0.05, 0.3);
  p.eyes = glare(head, 0.042, 0.012, -0.078, 0.02, 0.009, 0x9ff0ff, { brow: MASK, turn: 0.4, k: 3, browW: 1.6 });
  for (const s of [-1, 1]) {
    const e = ap(head, s * 0.055, 0.05, 0.03);
    bl(e, 0.03, 0.03, 0.015, FUR, 0, 0.012, 0);
    bl(e, 0.016, 0.016, 0.01, tipM, 0, 0.035, 0);
  }
  // 背脊幾粒細冰晶
  for (let i = 0; i < 4; i++) {
    const c = cone(body, 0.018, 0.06 + (i % 2) * 0.03, tipM, 0, 0.1 + (i === 1 || i === 2 ? 0.01 : 0), -0.15 + i * 0.09, 5);
    c.rotation.x = 0.4;
  }
  const tail = chain(p.tail, 3, 0.1, (s, i) => {
    s.rotation.x = i ? 0.12 : 0.2;
    mbox(s, 0.06 - i * 0.008, 0.06 - i * 0.008, 0.12, i === 2 ? tipM : FUR, 0, 0, 0.05, 0.45);
  });
  const tipC = cone(tail[2], 0.03, 0.12, tipM, 0, 0, 0.15, 6);
  tipC.rotation.x = PI / 2;
  p.anims.push((t, moving, info) => {
    tail.forEach((s, i) => (s.rotation.y = Math.sin(t * (moving ? 10 : 3) - i * 0.9) * (0.2 + moving * 0.15)));
    const k = sp(info);
    if (k < 0) return;
    // 之字衝（0–0.5）→ 企起身四圍望（0.45–0.95）
    const dash = bump(k, 0.0, 0.42);
    const zz = Math.sin(k * PI * 8);
    p.root.position.x = zz * 0.3 * dash;
    p.root.position.z = -dash * 0.4;
    p.root.rotation.y = Math.cos(k * PI * 8) * 0.7 * dash;
    p.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 26 + (i === 0 || i === 3 ? 0 : PI)) * 0.9 * dash));
    const stand = bump(k, 0.38, 0.98);
    rearAbout(p.root, 0.24, stand * 1.15);
    p.legs[0].rotation.x -= stand * 0.9;
    p.legs[1].rotation.x -= stand * 0.9;
    p.knees[0].rotation.x = -stand * 1.2;
    p.knees[1].rotation.x = -stand * 1.2;
    p.legs[2].rotation.x -= stand * 1.1;
    p.legs[3].rotation.x -= stand * 1.1;
    p.neck.rotation.x = -stand * 0.9;
    p.neck.rotation.y = Math.sin(t * 3) * 0.6 * stand;
    tail[0].rotation.x = 0.2 + stand * 1.0;
  });
  return finish(p.g, { move: 'walk', dur: 3.2 });
}

// ======================================================================
// 🦇 Crystal Bat（Rare）
// ======================================================================
function crystalBat() {
  const g = new THREE.Group();
  const FUR = 0x2a3350, CHEST = 0x8ea6c2, EAR = 0x1e2540;
  const memM = new THREE.MeshStandardMaterial({ color: 0x9fe6ff, emissive: 0x4ab8ff, emissiveIntensity: 0.55, transparent: true, opacity: 0.72, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide });
  const boneM = ice(0xe6f8ff, 1, 0.8);
  const CY = 0.5;
  const root = ap(g, 0, CY, 0);
  const body = ap(root);
  bl(body, 0.15, 0.19, 0.14, fluffy(FUR), 0, 0, 0);
  bl(body, 0.1, 0.13, 0.06, fluffy(CHEST), 0, -0.01, -0.1);
  const gem = cone(body, 0.04, 0.09, ice(0x9ff0ff, 1, 1.6), 0, 0.03, -0.16, 4);
  gem.rotation.x = -PI / 2;
  const head = ap(body, 0, 0.21, -0.03);
  bl(head, 0.13, 0.12, 0.12, fluffy(FUR), 0, 0, 0);
  const sn = mbox(head, 0.09, 0.06, 0.08, FUR, 0, -0.03, -0.1, 0.4);
  sn.rotation.x = 0.2;
  cone(head, 0.03, 0.06, EAR, 0, 0.01, -0.145, 3); // 鼻葉
  for (const s of [-1, 1]) {
    const f = cone(head, 0.012, 0.05, 0xf6f1e4, s * 0.025, -0.085, -0.12, 5);
    f.rotation.x = PI;
  }
  const eyes = glare(head, 0.05, 0.02, -0.11, 0.028, 0.012, 0x7ff6ff, { brow: EAR, turn: 0.35, k: 3.2 });
  const ears = [-1, 1].map((s) => {
    const e = earCone(head, s * 0.075, 0.07, 0.0, 0.07, 0.26, FUR, glowMat(0x5ac8ff, 0.9), 0.32);
    return e;
  });
  // 冰晶翼
  const wings = [-1, 1].map((s) => membraneWing(body, s, s * 0.1, 0.07, -0.02, 0.62, memM, boneM, { key: 'batWing' }));
  // 腳（吊住用嘅爪）
  const feet = [-1, 1].map((s) => {
    const f = ap(body, s * 0.07, -0.17, 0.03);
    cyl(f, 0.018, 0.014, 0.16, FUR, 0, -0.08, 0, 6);
    for (const k of [-1, 1]) cone(f, 0.01, 0.05, boneM, k * 0.015, -0.18, -0.01, 5).rotation.x = PI + 0.4;
    return f;
  });
  const frost = particles(root, 12, { color: 0xbff4ff, size: 0.06, r: 0.5, h: 0.8, y0: -0.4, speed: 0.4, swirl: 1.5, mode: 'fall' });
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const jk = jumpK(info);
    const fs = 9 + moving * 4;
    const f = Math.sin(t * fs);
    root.position.set(0, CY + Math.sin(t * fs - 0.6) * 0.04, 0);
    root.rotation.set(moving * 0.25, 0, Math.sin(t * 1.3) * 0.06);
    body.rotation.set(0, 0, 0);
    head.rotation.set(-moving * 0.2, Math.sin(t * 0.9) * 0.3 * (1 - moving), 0);
    let flap = 0.25 + f * 0.75;
    let fold = 0;
    ears.forEach((e, i) => (e.rotation.x = Math.sin(t * 2 + i) * 0.06));
    feet.forEach((ft) => (ft.rotation.x = 0.4 + moving * 0.4 + jk * 0.3));
    const k = sp(info);
    let s = 0;
    if (k >= 0) {
      s = sig(info);
      // Ice Flip：翻轉倒吊（翼包住身）→ 翻返
      const flip = smooth(k / 0.3) * (1 - smooth((k - 0.75) / 0.22));
      root.rotation.z = flip * PI + (k > 0.75 ? 0 : 0);
      root.rotation.x += Math.sin(flip * PI) * 0.6;
      const wrap = bump(k, 0.25, 0.8);
      fold = wrap * 0.75;
      flap = flap * (1 - wrap) - wrap * 0.7;
      feet.forEach((ft) => (ft.rotation.x = 0.4 - wrap * 0.4));
      head.rotation.x += wrap * 0.4;
      root.position.y += flip * 0.25;
    }
    wings.forEach((w) => w.set(flap, fold, -0.9));
    memM.emissiveIntensity = 0.55 + s * 0.9;
    frost.update(t, 0.35 + s);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'fly', gait: 'fly', dur: 3.2 });
}

// ======================================================================
// 🌊 Frostbloom Seahorse（Epic）：結冰花瓣海馬（浮喺半空）
// ======================================================================
function frostbloomSeahorse() {
  const g = new THREE.Group();
  const pinkM = ice(0xff9cc8, 0.92, 0.6);
  const blueM = ice(0x8fd4ff, 0.92, 0.65);
  const whiteM = ice(0xf6fbff, 0.95, 0.35);
  const bodyM = material(0xbcd6f2, { roughness: 0.2, metalness: 0.2, emissive: 0x5a8ccf, emissiveIntensity: 0.25 });
  const root = ap(g, 0, 0.15, 0);
  const sway = ap(root);
  // 身：S 形，由頸去尾（捲）
  const spine = [[0, 1.36, 0.02], [0, 1.18, -0.16], [0, 0.95, -0.2], [0, 0.72, -0.1], [0, 0.52, 0.04], [0, 0.36, 0.08], [0, 0.24, 0.0], [0, 0.22, -0.1], [0, 0.3, -0.14]];
  const body = taper(sway, spine, 0.2, 0.025, bodyM, 40, 12);
  const curve = body.userData.curve;
  // 花瓣鱗：沿住身向後疊
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  const petals = pivot(sway);
  let n = 0;
  for (let i = 0; i < 9; i++) {
    const u = 0.04 + i * 0.075;
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T);
    const r = 0.2 + (0.025 - 0.2) * u;
    for (const a of [-1.1, 0, 1.1]) {
      const pp = pivot(petals, P.x + Math.sin(a) * r * 0.9, P.y, P.z - Math.cos(a) * r * 0.9);
      pp.rotation.set(Math.atan2(T.z, T.y) * -1 + PI / 2 - 0.5, a, 0);
      const sl = slab(pp, PETAL, 0.02, 0, { key: 'sPetal', plane: 'side', bevel: 0.01, extra: n % 3 === 0 ? blueM : n % 3 === 1 ? pinkM : whiteM, bend: (x) => x * x * 0.1 });
      sl.scale.set(r * 2.1 + 0.05, r * 1.7 + 0.04, 1);
      sl.rotation.x = -PI / 2;
      n++;
    }
  }
  // 背鰭：一排花瓣扇（會擺）
  curve.getPointAt(0.3, P);
  const fin = ap(sway, 0, P.y + 0.02, P.z + 0.17);
  for (let i = 0; i < 5; i++) {
    const f = pivot(fin, 0, 0, 0);
    f.rotation.x = -0.9 + i * 0.35;
    const s = slab(f, PETAL, 0.015, 0, { key: 'sPetal2', plane: 'side', bevel: 0.008, extra: i % 2 ? pinkM : blueM });
    s.scale.set(0.36, 0.3, 1);
    s.rotation.x = -PI / 2;
    s.rotation.z = PI;
  }
  // 頭：長嘴 + 花瓣冠
  const head = ap(sway, 0, 1.42, -0.04);
  bl(head, 0.13, 0.15, 0.15, bodyM, 0, 0, 0);
  const snout = taper(head, [[0, -0.02, -0.08], [0, -0.07, -0.24], [0, -0.1, -0.38]], 0.06, 0.035, bodyM, 10, 8);
  snout.castShadow = true;
  torus(head, 0.035, 0.012, pinkM, 0, -0.1, -0.39).rotation.y = PI / 2;
  const eyes = glare(head, 0.085, 0.02, -0.07, 0.03, 0.013, 0xff9ad8, { brow: 0x7a8fb0, turn: 0.75, k: 3 });
  const crown = ap(head, 0, 0.12, 0.03);
  for (let i = 0; i < 6; i++) {
    const c = pivot(crown);
    c.rotation.set(-0.3 + Math.cos(i * 1.05) * 0.35, i * 1.05, 0);
    const s = slab(c, PETAL, 0.015, 0, { key: 'sPetal3', plane: 'side', bevel: 0.008, extra: i % 2 ? whiteM : pinkM });
    s.scale.set(0.26, 0.22, 1);
    s.rotation.x = -PI / 2 + 0.4;
  }
  bl(crown, 0.035, 0.035, 0.035, ice(0x9ff0ff, 1, 1.8), 0, 0.03, 0);
  // 胸鰭
  const pecs = [-1, 1].map((s) => {
    const pf = ap(sway, s * 0.17, 1.05, -0.12);
    const sl = slab(pf, PETAL, 0.012, 0, { key: 'sPetal4', plane: 'front', bevel: 0.006, extra: blueM });
    sl.scale.set(s * 0.16, 0.16, 1);
    return pf;
  });
  // 雪花環（Snowflake Swirl）
  const ring = ap(sway, 0, 0.8, -0.05);
  const flakeM = ice(0xe8fbff, 0.95, 1.4);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const f = slab(ring, FLAKE, 0.015, 0, { key: 'flake', plane: 'front', bevel: 0.006, extra: flakeM, smooth: false });
    f.scale.set(0.11, 0.11, 1);
    f.position.set(Math.cos(a) * 0.62, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.62);
    f.rotation.y = -a;
  }
  ring.visible = false;
  const snow = particles(sway, 18, { color: 0xffffff, size: 0.06, r: 0.7, h: 1.6, y0: 0, speed: 0.25, swirl: 1.6, mode: 'fall' });
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    root.position.set(0, 0.15 + Math.sin(t * 1.6) * 0.06, 0);
    root.rotation.set(moving * 0.18, 0, 0);
    sway.rotation.set(Math.sin(t * 1.2) * 0.05, 0, Math.sin(t * 0.9) * 0.05);
    head.rotation.set(Math.sin(t * 1.1) * 0.06, Math.sin(t * 0.6) * 0.2, 0);
    fin.rotation.set(0, Math.sin(t * (moving ? 18 : 8)) * 0.35, 0);
    pecs.forEach((pf, i) => (pf.rotation.y = Math.sin(t * 10 + i * PI) * 0.4));
    ring.visible = false;
    ring.scale.setScalar(0.001);
    let s = 0;
    const k = sp(info);
    if (k >= 0) {
      s = sig(info);
      root.rotation.y = smooth(k / 0.9) * PI * 4;
      root.position.y += s * 0.2;
      ring.visible = s > 0.03;
      ring.scale.setScalar(Math.max(0.001, s));
      ring.rotation.y = -t * 3;
      flakeM.emissiveIntensity = 1.2 + s * 1.5;
    }
    snow.update(t, 0.3 + s * 0.7, 1 + s * 0.5);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'fly', gait: 'float', fidgets: ['look'], dur: 3.2 });
}

// ======================================================================
// 🦄 Glacial Unicorn（Legendary）
// ======================================================================
function glacialUnicorn() {
  const FUR = 0xeef3fa, SHADE = 0xcfdcea, HOOF = 0x9fdcff;
  const crys = [ice(0x8fdcff, 0.9, 0.8), ice(0xc8b8ff, 0.9, 0.8), ice(0xe8fbff, 0.95, 0.6)];
  const p = beast({
    len: 1.35, rF: 0.36, rB: 0.33, ys: 1.12, legH: 1.0, legR: 0.055, pawW: 0.13, pawH: 0.12, pawD: 0.15,
    fur: FUR, leg: SHADE, shin: FUR, paw: ice(HOOF, 1, 1.0), neckH: 0.55, neckF: 0.26, neckR: 0.17, walk: 6.5, stride: 0.45,
  });
  const { head, neck, body } = p;
  // 馬頭
  mbox(head, 0.24, 0.26, 0.3, FUR, 0, 0, 0, 0.32);
  const mz = pivot(head, 0, -0.06, -0.14);
  mz.rotation.x = 0.35;
  mbox(mz, 0.18, 0.18, 0.4, FUR, 0, 0, -0.16, 0.35);
  for (const s of [-1, 1]) bl(mz, 0.025, 0.035, 0.02, 0x8a9ab4, s * 0.055, 0.0, -0.36);
  mbox(mz, 0.12, 0.05, 0.2, SHADE, 0, -0.08, -0.22, 0.3);
  p.eyes = glare(head, 0.115, 0.03, -0.1, 0.04, 0.017, 0x6ff0ff, { brow: 0x9fb2cc, turn: 0.9, k: 2.8 });
  for (const s of [-1, 1]) earCone(head, s * 0.08, 0.13, 0.06, 0.04, 0.14, FUR, SHADE, 0.12);
  // 水晶角（螺旋光線）
  const hornM = ownGlow(0xaef4ff, 1.4, { transparent: true, opacity: 0.92, roughness: 0.05 });
  const horn = ap(head, 0, 0.13, -0.1);
  horn.rotation.x = -0.55;
  cone(horn, 0.045, 0.6, hornM, 0, 0.3, 0, 8);
  const hel = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const r = 0.048 * (1 - u) + 0.004;
    hel.push([Math.cos(u * PI * 8) * r, u * 0.58, Math.sin(u * PI * 8) * r]);
  }
  tube(horn, hel, 0.008, glowMat(0xffffff, 2), { seg: 60, radial: 4 });
  // 光柱（Crystal Rear 先出）
  const beam = ap(horn, 0, 0.6, 0);
  const beamM = new THREE.MeshBasicMaterial({ color: 0x9ff0ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
  const bm = mesh(beam, geo('ubeam', () => new THREE.CylinderGeometry(0.05, 0.12, 2, 12, 1, true)), beamM, 0, 1, 0);
  bm.userData.keep = true;
  bm.castShadow = false;
  beam.visible = false;
  // 冰晶鬃毛（頸頂一排）+ 額毛
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const c = cone(neck, 0.05, 0.22 - u * 0.05, crys[i % 3], 0, 0.62 * (1 - u) * 0.85 + 0.05, 0.12 - u * 0.02 + (1 - u) * -0.12, 5);
    c.rotation.set(0.9 + u * 0.2, 0, (i % 2 ? 1 : -1) * 0.25);
  }
  cone(head, 0.04, 0.14, crys[1], 0.04, 0.12, 0.02, 5).rotation.set(-0.9, 0, -0.4);
  // 胸甲（霜銀 + 水晶）
  const armor = material(0xb8c8dc, { metalness: 0.75, roughness: 0.25 });
  const ch = pivot(body, 0, 0.05, -0.6);
  mbox(ch, 0.5, 0.3, 0.08, armor, 0, 0, 0, 0.3).rotation.x = 0.25;
  const gem = cone(ch, 0.06, 0.12, crys[0], 0, 0.02, -0.06, 4);
  gem.rotation.x = -PI / 2;
  // 水晶尾
  const tl = chain(p.tail, 3, 0.16, (s, i) => {
    s.rotation.x = i ? 0.25 : 0.7;
    for (let k = -1; k <= 1; k++) {
      const c = cone(s, 0.04, 0.24, crys[(i + k + 3) % 3], k * 0.04, 0, 0.1, 5);
      c.rotation.set(PI / 2, 0, 0);
    }
  });
  const sparkle = particles(head, 14, { color: 0xbff4ff, size: 0.08, r: 0.5, h: 1.0, y0: 0.2, speed: 0.5, swirl: 1.3 });
  p.anims.push((t, moving, info) => {
    const s = sig(info);
    tl.forEach((sg, i) => (sg.rotation.y = Math.sin(t * (moving ? 6 : 2) - i * 0.7) * 0.25));
    hornM.emissiveIntensity = 1.3 + Math.sin(t * 2.5) * 0.3 + s * 2.5;
    beam.visible = false;
    beam.scale.setScalar(0.001);
    const k = sp(info);
    if (k >= 0) {
      const rear = bump(k, 0.05, 0.92);
      rearAbout(p.root, 0.45, rear * 0.75);
      p.legs[0].rotation.x = -rear * 1.1 + Math.sin(t * 9) * 0.35 * rear;
      p.legs[1].rotation.x = -rear * 1.1 - Math.sin(t * 9) * 0.35 * rear;
      p.knees[0].rotation.x = -rear * 1.4;
      p.knees[1].rotation.x = -rear * 1.4;
      p.legs[2].rotation.x = -rear * 0.75;
      p.legs[3].rotation.x = -rear * 0.75;
      p.neck.rotation.x = -rear * 0.35;
      const sh = bump(k, 0.3, 0.85);
      beam.visible = sh > 0.03;
      beam.scale.setScalar(Math.max(0.001, sh));
      beamM.opacity = 0.65 * sh;
    }
    sparkle.update(t, 0.3 + s);
  });
  return finish(p.g, { move: 'walk', fidgets: ['look', 'sniff'], dur: 3.4 });
}

// ======================================================================
// 🐅 Aurora Sabertooth（Mythic）
// ======================================================================
function auroraSabertooth() {
  const FUR = 0x3a4258, LIGHT = 0xa9b3c6, DARK = 0x161a26;
  const p = beast({
    S: 2.4, len: 1.45, rF: 0.3, rB: 0.24, ys: 1.05, legH: 0.62, legR: 0.07, pawW: 0.2, pawH: 0.08, pawD: 0.24, pawRound: true,
    fur: FUR, paw: FUR, neckH: 0.16, neckF: 0.22, neckR: 0.23, walk: 6, stride: 0.45,
  });
  const { head, body, neck, legs, knees } = p;
  bl(body, 0.25, 0.18, 0.36, FUR, 0, 0.22, -0.4); // 肩膊
  bl(body, 0.2, 0.07, 0.55, LIGHT, 0, -0.27, -0.05); // 肚
  const { jaw, eyes } = catHead(head, { w: 0.44, h: 0.34, d: 0.42, fur: FUR, light: LIGHT, eyeC: 0x6dffb0, fang: 0, brow: DARK });
  p.eyes = eyes;
  // 劍齒（彎長牙）
  for (const s of [-1, 1]) {
    const f = taper(head, [[s * 0.07, -0.18, -0.29], [s * 0.075, -0.32, -0.29], [s * 0.065, -0.44, -0.24]], 0.03, 0.004, material(0xf4efe0, { roughness: 0.3 }), 10, 8);
    f.castShadow = true;
  }
  for (const s of [-1, 1]) earCone(head, s * 0.15, 0.15, 0.06, 0.06, 0.12, FUR, DARK, 0.4);
  // 頸毛：一圈尖毛
  for (let i = 0; i < 8; i++) {
    const a = (i / 7 - 0.5) * 2.6;
    const c = cone(neck, 0.06, 0.24, DARK, Math.sin(a) * 0.22, 0.1, Math.cos(a) * 0.02 + 0.04, 5);
    c.rotation.set(0.6, 0, -a * 0.6);
  }
  // 極光間條（每隻自己物料，吼時閃）
  const auroraCols = [0x3dffa0, 0x3de0ff, 0xb070ff];
  const am = auroraCols.map((c) => ownGlow(c, 1.4));
  const prof = (u) => (0.3 + (0.24 - 0.3) * smooth(u)) * Math.pow(Math.sin(PI * u), 0.42);
  for (let i = 0; i < 7; i++) {
    const u = 0.22 + i * 0.09;
    const z = -0.725 + u * 1.45;
    const r = prof(u) + 0.008;
    const pts = [];
    for (let j = 0; j <= 8; j++) {
      const a = -1.5 + (j / 8) * 3.0;
      pts.push([Math.sin(a) * r, Math.cos(a) * r * 1.05, z + Math.sin(a * 2) * 0.04 + (Math.abs(a) * 0.05)]);
    }
    tube(body, pts, 0.022, am[i % 3], { seg: 24, radial: 5 });
  }
  // 額頭 + 腳嘅間條
  for (let i = 0; i < 3; i++) mbox(head, 0.03, 0.1 - i * 0.02, 0.02, am[i % 3], (i - 1) * 0.06, 0.1, -0.212, 0.3);
  legs.forEach((l, i) => {
    for (let j = 0; j < 2; j++) {
      const r = torus(l, 0.11 - j * 0.01, 0.012, am[(i + j) % 3], 0, -0.1 - j * 0.1, 0);
      r.rotation.x = PI / 2;
    }
  });
  // 尾：深色 + 極光圈 + 發光尾尖
  const tl = chain(p.tail, 4, 0.17, (s, i) => {
    s.rotation.x = i ? 0.25 : 0.9;
    mbox(s, 0.075, 0.075, 0.19, FUR, 0, 0, 0.08, 0.4);
    torus(s, 0.045, 0.012, am[i % 3], 0, 0, 0.12);
  });
  cone(tl[3], 0.05, 0.16, am[2], 0, 0, 0.24, 6).rotation.x = PI / 2;
  const burst = particles(p.sc, 22, { color: 0x7dffd0, size: 0.1, r: 0.8, h: 1.4, y0: 0.4, speed: 0.6, swirl: 2.2 });
  glowRing(p.g, 2.1, 0x3dffc0, 0.25);
  p.anims.push((t, moving, info) => {
    const s = sig(info);
    tl.forEach((sg, i) => (sg.rotation.y = Math.sin(t * (moving ? 5 : 1.8) - i * 0.8) * 0.28));
    jaw.rotation.x = 0;
    am.forEach((m, i) => (m.emissiveIntensity = 1.2 + Math.sin(t * 1.5 + i * 2) * 0.4));
    const k = sp(info);
    if (k >= 0) {
      const roar = bump(k, 0.15, 0.9);
      const crouch = bump(k, 0.0, 0.35);
      jaw.rotation.x = -roar * 0.85;
      p.neck.rotation.x = -roar * 0.3 + crouch * 0.2;
      p.head.rotation.x = -roar * 0.25;
      p.root.position.y -= crouch * 0.05;
      p.root.rotation.x = -roar * 0.08;
      knees[0].rotation.x -= crouch * 0.4;
      knees[1].rotation.x -= crouch * 0.4;
      am.forEach((m, i) => (m.emissiveIntensity += roar * (2.5 + Math.max(0, Math.sin(t * 14 + i * 2.1)) * 2.5)));
    }
    burst.update(t * (1 + s), s * 1.2, 0.6 + s * 0.8);
  });
  return finish(p.g, { move: 'walk', dur: 3.2 });
}

// ======================================================================
// 🐉 Rimecrown Drake（Eternal）
// ======================================================================
function rimecrownDrake() {
  const SKIN = 0x8fb7df, BELLY = 0xe4f1fb, DARK = 0x3f5f86, GOLD = 0xe2b33c;
  const spikeM = ice(0xbff0ff, 0.95, 1.1);
  const p = beast({
    S: 2.8, len: 1.25, rF: 0.33, rB: 0.3, ys: 1.0, legH: 0.44, legR: 0.07, pawW: 0.17, pawH: 0.06, pawD: 0.22,
    fur: SKIN, leg: SKIN, paw: DARK, neckH: 0.46, neckF: 0.36, neckR: 0.15, walk: 5.5, stride: 0.4,
  });
  const { head, body, neck, legs, knees } = p;
  // 肚甲
  for (let i = 0; i < 5; i++) mbox(body, 0.32 - Math.abs(i - 2) * 0.03, 0.05, 0.18, BELLY, 0, -0.3 + Math.abs(i - 2) * 0.01, -0.4 + i * 0.2, 0.3);
  // 背脊冰晶
  for (let i = 0; i < 6; i++) {
    const c = cone(body, 0.05, 0.22 - Math.abs(i - 2) * 0.025, spikeM, 0, 0.33 - Math.abs(i - 2.5) * 0.015, -0.45 + i * 0.18, 5);
    c.rotation.x = 0.35;
  }
  for (let i = 0; i < 3; i++) {
    const c = cone(neck, 0.035, 0.14, spikeM, 0, 0.12 + i * 0.13, 0.12 - i * 0.12, 5);
    c.rotation.x = 0.6;
  }
  // 爪
  knees.forEach((kn, i) => {
    const lo = kn.children.find((c) => c.geometry?.type === 'CylinderGeometry');
    const y = lo ? lo.position.y * 2 - 0.04 : -0.2;
    for (const k of [-1, 0, 1]) cone(kn, 0.018, 0.08, 0xeaf6ff, k * 0.055, y, -0.15, 5).rotation.x = -PI / 2 - 0.2;
  });
  // 頭：頭殼 + 長口鼻 + 下顎 + 牙 + 後掃角
  mbox(head, 0.26, 0.2, 0.3, SKIN, 0, 0, 0, 0.3);
  mbox(head, 0.19, 0.12, 0.3, SKIN, 0, -0.03, -0.26, 0.3);
  for (const s of [-1, 1]) bl(head, 0.02, 0.015, 0.02, glowMat(0x9ff0ff, 2), s * 0.05, 0.02, -0.41);
  const jaw = ap(head, 0, -0.1, -0.08);
  mbox(jaw, 0.17, 0.06, 0.34, BELLY, 0, 0, -0.16, 0.3);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) cone(head, 0.012, 0.045, 0xf6faff, s * 0.07, -0.1, -0.2 - i * 0.07, 5).rotation.x = PI;
  p.eyes = glare(head, 0.09, 0.04, -0.151, 0.045, 0.018, 0xbff6ff, { brow: DARK, turn: 0.45, k: 3.2, angle: 0.5, browW: 1.9 });
  for (const s of [-1, 1]) {
    const h = taper(head, [[s * 0.1, 0.07, 0.08], [s * 0.15, 0.13, 0.24], [s * 0.17, 0.12, 0.42]], 0.04, 0.006, material(0xe6f2ff, { roughness: 0.3 }), 10, 8);
    h.castShadow = true;
    const fr = cone(head, 0.05, 0.16, spikeM, s * 0.14, -0.02, 0.06, 4);
    fr.rotation.set(0, 0, s * -1.6);
  }
  // 冰柱皇冠：金箍 + 7 條冰柱 + 寶石
  const crown = pivot(head, 0, 0.1, 0.0);
  const band = torus(crown, 0.15, 0.022, material(GOLD, { metalness: 0.85, roughness: 0.25 }), 0, 0, 0);
  band.rotation.x = PI / 2;
  band.scale.set(1, 1.2, 1);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2 + PI / 2;
    const tall = i === 0 ? 0.24 : 0.12 + (i % 2) * 0.05;
    cone(crown, 0.025, tall, spikeM, Math.cos(a) * 0.15, tall / 2, -Math.sin(a) * 0.18, 5);
  }
  bl(crown, 0.03, 0.03, 0.02, glowMat(0x4ad8ff, 2.2), 0, 0.03, -0.18);
  // 水晶膜翼
  const memM = new THREE.MeshStandardMaterial({ color: 0xa8e4ff, emissive: 0x3aa8ff, emissiveIntensity: 0.5, transparent: true, opacity: 0.75, roughness: 0.05, metalness: 0.25, side: THREE.DoubleSide });
  const wings = [-1, 1].map((s) => membraneWing(body, s, s * 0.22, 0.24, -0.25, 1.5, memM, material(0x6e93bd, { roughness: 0.4 }), { key: 'drakeWing', shards: spikeM }));
  // 尾：5 節 + 冰刀尾
  const tl = chain(p.tail, 5, (i) => 0.2 - i * 0.015, (s, i) => {
    s.rotation.x = i ? 0.12 : 0.45;
    const r = 0.13 - i * 0.022;
    mbox(s, r, r, 0.24, SKIN, 0, 0, 0.1, 0.4);
    const c = cone(s, 0.03, 0.1, spikeM, 0, r * 0.5, 0.1, 5);
    c.rotation.x = 0.4;
  });
  const blade = slab(tl[4], [[0, 0], [0.12, 0.08], [0.32, 0], [0.12, -0.08]], 0.03, 0, { key: 'drakeBlade', plane: 'flat', bevel: 0.01, extra: spikeM, smooth: false });
  blade.rotation.y = -PI / 2;
  blade.position.z = 0.18;
  const breath = puffs(head, 0, -0.06, -0.44, { color: 0xbff0ff, n: 8, size: 0.14, reach: 1.6, spread: 0.3 });
  const frost = particles(p.sc, 24, { color: 0xdff8ff, size: 0.1, r: 1.0, h: 1.8, y0: 0.1, speed: 0.3, swirl: 1.6, mode: 'fall' });
  glowRing(p.g, 3, 0x7fd8ff, 0.28);
  p.anims.push((t, moving, info, jk) => {
    const s = sig(info);
    const k = sp(info);
    tl.forEach((sg, i) => (sg.rotation.y = Math.sin(t * (moving ? 4 : 1.5) - i * 0.6) * 0.18));
    let flap = 0.15 + Math.sin(t * 5) * 0.25 * moving + jk * 0.6;
    let fold = 0.85 * (1 - moving * 0.6) * (1 - jk);
    jaw.rotation.x = 0;
    let br = 0;
    if (k >= 0) {
      const open = bump(k, 0.02, 0.98);
      fold *= 1 - open;
      flap += open * (0.5 + Math.sin(t * 4) * 0.25);
      const fire = bump(k, 0.28, 0.9);
      jaw.rotation.x = -fire * 0.6;
      p.neck.rotation.x = -open * 0.3 + fire * 0.35;
      p.head.rotation.x = fire * 0.15;
      rearAbout(p.root, 0.4, open * 0.22);
      legs[0].rotation.x -= open * 0.6;
      legs[1].rotation.x -= open * 0.6;
      knees[0].rotation.x -= open * 0.8;
      knees[1].rotation.x -= open * 0.8;
      br = fire;
    }
    wings.forEach((w) => w.set(flap, fold, -1.2));
    memM.emissiveIntensity = 0.5 + s * 0.8;
    breath(t, br);
    frost.update(t, 0.25 + s * 0.8, 1 + s * 0.4);
  });
  return finish(p.g, { move: 'fly', dur: 3.8 });
}

export const CITADEL_MODELS = {
  'Frost Ferret': frostFerret,
  'Crystal Bat': crystalBat,
  'Frostbloom Seahorse': frostbloomSeahorse,
  'Glacial Unicorn': glacialUnicorn,
  'Aurora Sabertooth': auroraSabertooth,
  'Rimecrown Drake': rimecrownDrake,
};
