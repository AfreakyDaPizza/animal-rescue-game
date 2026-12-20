// 📦 Issue #41（聖誕更新第 2 部分）：Frostway Crate 7 隻寵物 + 3 隻遊蕩怪物 + 礦工 NPC + 礦井升降機
// 🎨 v2（2026-12-20，小朋友：「all of the new pets and monsters … is bad」「i dont want cute」）→ 全部重做：
//   雜訊雕出嚟嘅形狀、發光裂紋／鱗片紋理（emissiveMap）、金屬盔甲邊、窄長發光眼、簽名動作有特效。工具喺 src/fw2ExtrasKit.js
//   CRATE_MODELS：
//   🐸 Coalback Toad（Common）：煤炭蛤乸，成身發光熔岩裂紋、背脊三座冒煙火山口；簽名「Ember Puff」：喉囊谷到發光 → 噴火球
//   🦅 Wreathbound Hawk（Rare，飛）：冬青刀葉羽毛（金邊）、紅莓寶石胸甲、金鈎嘴；簽名「Holly Dive」：升高 → 收翼俯衝 → 開翼葉風暴
//   🐍 Garland Serpent（Epic）：長青針葉身 + 一路發光燈泡、金帶、蝮蛇頭 + 松針角冠；簽名「Light Coil」：捲起企頭 → 燈泡追住閃 → 向前咬
//   🐗 Sleighbreaker Boar（Legendary）：大駝峰、鐵甲背板（紅琺瑯 + 金鉚釘）、雪橇刀獠牙；簽名「Runner Charge」：扒地 → 低頭衝鋒
//   🐺 Hexbane Wolf（Mythic）：高瘦冰霜狼、冰晶鬃、爛詛咒波碎片皇冠（紫光）；簽名「Hexbreak Howl」：狼嚎，碎片爆開再返埋
//   🐻‍❄️ Yuleguard Behemoth（Eternal）：企起身嘅冰熊巨人、金邊鋼甲、冰拳、心口星核；簽名「Star Slam」：舉拳 → 砸地（衝擊波 + 冰碎）
//   🐉 Solstice Leviathan（Eternal 里程碑）：星空皮天空巨獸、極光鰭、冰晶皇冠；簽名「Aurora Surge」：昂首，極光鰭全開 + 星爆
//   MONSTER_MODELS（唔係寵物）：hexBauble／snarlLight／snowgrump，animate(t, moving 0–1, state)
//     state：undefined／'idle'／'walk'、'chase'、'hit'、'dead'、'windup'（撲埋嚟之前 ≈0.7 秒預警：縮低／後仰、震、眼 + 咒光變紅紫）
//     windup 進度：如果 g.userData.windupK 係數字（0–1）就用佢；冇就自己由入 'windup' 嗰刻計（0.7 秒去到 1）
//   buildMinerNpc()：🦡 Old Burrowby 老獾礦工；animate(t, talking)
//   buildMineElevator()：礦井鐵籠升降機（銅齒輪）；userData.setBroken(k)（壞咗 = 齒輪結冰）、animate(t)
// 全部面向 -z、腳喺 y = 0；發光用 emissive（冇 PointLight）；唔郁嘅細件 bakeAll() 焊埋
import * as THREE from 'three';
import { pivot, material } from './modelKit.js';
import { blink, sig, sp, bump, jumpK, smooth } from './petKit39.js';
import { metal, gear, shockRing, hash } from './xmasPetsToy.js';
import { finish, ap, bakeAll, mbox, bl, cone, cyl, torus, tube, taper, mesh, geo, ownGlow, fluffy, glossy, particles, glowRing, canvasTex, glare, whiskers } from './xmasPetsHamlet.js';
import {
  lump, latheY, bodyZ, horn, hornGeo, plate, plateGeo, curvePlateGeo, std, met, own, glowOwn, additive, crackMat, scaleTex, furTex, plateTex,
  dirtySnowTex, auroraFinTex, starHideTex, slitEyes, burst, orbitDots, lightCone, rnd,
} from './fw2ExtrasKit.js';

const PI = Math.PI;
const ramp = (p, a, b) => smooth((p - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// 冬青刀葉（尖、鋸齒邊）：x 0 → len，形狀喺 xy
function bladePts(w = 0.16, teeth = 4) {
  const top = [[0, 0]];
  for (let i = 1; i <= teeth * 2; i++) {
    const u = i / (teeth * 2 + 1);
    const r = Math.sin(Math.pow(u, 0.8) * PI) * w * (i % 2 ? 1.15 : 0.72);
    top.push([u, r]);
  }
  top.push([1, 0]);
  const bot = top.slice(1, -1).reverse().map(([x, y]) => [x, -y * 0.8]);
  return [...top, ...bot];
}
const BLADE = bladePts(0.15, 4);
const BLADE_SLIM = bladePts(0.09, 3);
// 一塊打橫嘅刀葉：由 (x,y,z) 指向 ang（0 = +x、正 = 向前 -z）；rz = 向上翹
function leaf(p, len, m, x, y, z, ang, { w = 1, rz = 0, key = 'b', pts = BLADE, depth = 0.016 } = {}) {
  const h = pivot(p, x, y, z);
  h.rotation.set(0, ang, rz);
  const o = mesh(h, plateGeo(key, pts, depth, 0.005), m);
  o.rotation.x = -PI / 2;
  o.scale.set(len, len * w, 1);
  return h;
}

// ======================================================================
// 🐸 Coalback Toad（Common）
// ======================================================================
function coalbackToad() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(1.45);
  const root = ap(sc);
  const COAL = crackMat('toad', { base: '#191615', spot: ['#2b2624', '#0d0b0b', '#3a322d'], n: 9, width: 1.5, seed: 4, steps: 7 }, 0xff5a14, 1.4, { roughness: 0.5, metalness: 0.25, flatShading: true });
  const COALD = std(0x131110, { roughness: 0.45, metalness: 0.4, flatShading: true });
  const ASH = std(0x3e3833, { roughness: 1, flatShading: true });
  const ember = glowOwn(0xff5a14, 2.4);
  const hot = glowOwn(0xffb24a, 3);
  const flat = (v) => {
    if (v.y < -0.04) v.y = -0.04 + (v.y + 0.04) * 0.35;
  };
  // 身：闊扁一嚿煤（一塊塊切面）+ 灰白肚
  const body = ap(root, 0, 0.25, 0.05);
  mesh(body, lump('toadBody', { sx: 0.36, sy: 0.22, sz: 0.42, seed: 2, amp: 0.13, detail: 2, flat: true, shape: flat }), COAL);
  mesh(body, lump('toadBelly', { sx: 0.3, sy: 0.08, sz: 0.34, seed: 5, amp: 0.08, detail: 1, flat: true }), ASH, 0, -0.07, -0.02);
  // 背脊：三座煤火山口（頂有熔岩）+ 一排黑曜石尖
  const vents = [[0, 0.17, 0.0, 0.09], [-0.15, 0.12, 0.13, 0.065], [0.14, 0.12, 0.15, 0.06]];
  vents.forEach(([x, y, z, r], i) => {
    const v = mesh(body, latheY('toadVent', [[1, 0], [0.9, 0.35], [0.55, 0.9], [0.42, 1], [0.3, 0.86]], { seg: 9, amp: 0.12, seed: 3, freq: 3 }), COALD, x, y - 0.02, z);
    v.scale.set(r, r * 1.3, r);
    v.rotation.set(i ? 0.25 : 0.1, 0, -x * 1.6);
    const c = cyl(body, r * 0.32, r * 0.32, 0.01, hot, x - x * 0.12, y + r * 1.22, z + 0.02, 8);
    c.rotation.set(i ? 0.25 : 0.1, 0, -x * 1.6);
  });
  for (let i = 0; i < 6; i++) {
    const z = -0.24 + i * 0.065;
    const s = horn(body, 'toadSp', [[0, 0, 0], [0, 0.05, 0.02], [0, 0.08, 0.05]], 0.022, COALD, 0.002, 5);
    s.position.set(0, 0.19 - Math.abs(z + 0.05) * 0.25, z);
    s.scale.setScalar(1 - i * 0.08);
  }
  // 頭：闊楔形 + 眉骨 + 熔岩眼
  const head = ap(root, 0, 0.3, -0.29);
  mesh(head, lump('toadHead', { sx: 0.27, sy: 0.12, sz: 0.2, seed: 7, amp: 0.1, detail: 2, flat: true, shape: flat }), COAL, 0, 0, -0.02);
  for (const s of [-1, 1]) {
    mesh(head, lump('toadEyeBump', { sx: 0.075, sy: 0.07, sz: 0.08, seed: 9, amp: 0.12, detail: 1, flat: true }), COALD, s * 0.13, 0.075, -0.04);
    const br = horn(head, 'toadBrow' + s, [[s * 0.06, 0.1, -0.12], [s * 0.13, 0.14, -0.1], [s * 0.2, 0.16, -0.02], [s * 0.23, 0.22, 0.06]], 0.03, COALD, 0.004, 6);
    br.castShadow = true;
  }
  const { eyes, mat: eyeM } = slitEyes(head, 0.13, 0.085, -0.115, 0.07, 0.022, 0xffa020, { slant: 0.32, turn: 0.5, k: 3.4 });
  // 下巴（開合）+ 口入面熔岩 + 發光唇線
  const jaw = ap(head, 0, -0.045, 0.05);
  mesh(jaw, lump('toadJaw', { sx: 0.25, sy: 0.06, sz: 0.19, seed: 11, amp: 0.08, detail: 1, flat: true }), COAL, 0, -0.02, -0.08);
  mesh(jaw, lump('toadMouth', { sx: 0.2, sy: 0.025, sz: 0.14, seed: 1, amp: 0.05, detail: 1 }), hot, 0, 0.022, -0.09);
  horn(head, 'toadLip', [[-0.25, -0.03, 0.02], [-0.18, -0.05, -0.12], [0, -0.06, -0.2], [0.18, -0.05, -0.12], [0.25, -0.03, 0.02]], 0.008, ember, 0.008, 5);
  // 喉囊（谷氣發光）
  const sacMat = own(0x2a1208, { emissive: 0xff4a10, emissiveIntensity: 0.5, roughness: 0.35 });
  const sac = ap(head, 0, -0.085, -0.06);
  mesh(sac, lump('toadSac', { sx: 0.13, sy: 0.075, sz: 0.11, amp: 0.05, detail: 2 }), sacMat);
  // 前腳（張開、發光爪）
  const front = [-1, 1].map((s) => {
    const l = ap(root, s * 0.21, 0.2, -0.17);
    horn(l, 'toadArm' + s, [[0, 0.02, 0], [s * 0.05, -0.08, -0.02], [s * 0.07, -0.18, -0.05]], 0.055, COAL, 0.04, 7);
    for (const k of [-1, 0, 1]) {
      horn(l, `toadF${s}${k}`, [[s * 0.07, -0.18, -0.05], [s * 0.07 + k * 0.05, -0.2, -0.11], [s * 0.07 + k * 0.07, -0.2, -0.15]], 0.02, COALD, 0.012, 5);
      cone(l, 0.012, 0.04, hot, s * 0.07 + k * 0.075, -0.2, -0.17, 5).rotation.x = -PI / 2;
    }
    return l;
  });
  // 後腳：粗大腿 + 長腳掌
  const back = [-1, 1].map((s) => {
    const l = ap(root, s * 0.27, 0.2, 0.2);
    mesh(l, lump('toadThigh', { sx: 0.11, sy: 0.12, sz: 0.19, seed: 13, amp: 0.12, detail: 1, flat: true }), COAL, s * 0.03, 0, -0.02);
    horn(l, 'toadShin' + s, [[s * 0.06, -0.06, 0.08], [s * 0.08, -0.15, 0.0], [s * 0.08, -0.18, -0.12]], 0.04, COAL, 0.03, 6);
    for (const k of [-1, 0, 1]) {
      horn(l, `toadB${s}${k}`, [[s * 0.08, -0.18, -0.12], [s * 0.08 + k * 0.05, -0.19, -0.2], [s * 0.08 + k * 0.08, -0.19, -0.26]], 0.022, COALD, 0.012, 5);
      cone(l, 0.013, 0.045, hot, s * 0.08 + k * 0.085, -0.19, -0.28, 5).rotation.x = -PI / 2;
    }
    return l;
  });
  // 特效：火山口煙、火球、火星爆、衝擊波
  const smoke = particles(root, 16, { color: 0xff7a2a, size: 0.08, r: 0.16, h: 0.8, y0: 0.42, speed: 0.32, swirl: 0.9, opacity: 0.85 });
  const fireball = ap(head, 0, -0.02, -0.25);
  const fbM = additive(0xff8a2a, 0.9);
  const fb = mesh(fireball, geo('fwFB', () => new THREE.IcosahedronGeometry(1, 2)), fbM);
  fb.userData.keep = true;
  const fbCore = mesh(fireball, geo('fwFB', () => new THREE.IcosahedronGeometry(1, 2)), additive(0xfff0a0, 1));
  fbCore.userData.keep = true;
  const sparks = burst(head, 30, { colors: [0xffd070, 0xff7a1a, 0xff3a0a], size: 0.16, reach: 1.7, dir: [0, 0.2, -1], spread: 0.55, gravity: 0.3 });
  const ring = shockRing(g, 0xff7a2a);
  glowRing(g, 0.85, 0xff5a1a, 0.3);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const jk = jumpK(info);
    const k = sp(info);
    const s = sig(info);
    const br = Math.sin(t * 2.1);
    const hop = Math.max(0, Math.sin(t * 7)) * moving;
    root.position.set(0, 0, 0);
    root.rotation.set(-hop * 0.15 - jk * 0.2, 0, 0);
    body.scale.set(1 + br * 0.015, 1 + br * 0.03, 1);
    back.forEach((l) => l.rotation.set(-hop * 0.8 - jk * 1.0, 0, 0));
    front.forEach((l) => l.rotation.set(hop * 0.3 + jk * 0.5, 0, 0));
    head.rotation.set(0, Math.sin(t * 0.6) * 0.12 * (1 - moving), 0);
    let inflate = 0, blast = 0, shot = -1;
    if (k >= 0) {
      inflate = ramp(k, 0.05, 0.4) * (1 - ramp(k, 0.45, 0.55));
      blast = bump(k, 0.42, 0.95);
      root.position.y -= inflate * 0.04;
      root.rotation.x += -blast * 0.3 + inflate * 0.08;
      head.rotation.x = -blast * 0.25;
      shot = ramp(k, 0.45, 0.85);
    }
    sac.scale.setScalar(1 + Math.max(0, Math.sin(t * 3.1)) * 0.15 + inflate * 0.9);
    sacMat.emissiveIntensity = 0.5 + inflate * 2.5 + blast;
    jaw.rotation.x = -blast * 0.6;
    const fl = 1 + Math.sin(t * 7) * 0.12 + Math.sin(t * 13) * 0.07;
    COAL.emissiveIntensity = (1.3 + s * 2.4 + inflate * 1.5) * fl;
    ember.emissiveIntensity = (2.2 + s * 2) * fl;
    hot.emissiveIntensity = 2.6 + s * 2.5;
    eyeM.emissiveIntensity = 3.2 + s * 3;
    smoke.update(t, 0.6 + s * 0.6);
    // 火球：張口嗰陣喺嘴前面整，向前飛
    fireball.visible = shot > 0 && shot < 1;
    if (fireball.visible) {
      fireball.position.set(0, -0.02 + shot * 0.1, -0.25 - shot * 1.6);
      const r = 0.06 + Math.sin(shot * PI) * 0.12;
      fb.scale.setScalar(r * 1.4);
      fbCore.scale.setScalar(r * 0.75);
      fb.rotation.set(t * 5, t * 3, 0);
      fbM.opacity = 0.85 * (1 - shot * 0.6);
    }
    sparks.update(k >= 0 ? ramp(k, 0.48, 1) : 0, 1);
    ring(blast * 0.8, 0.4 + (k >= 0 ? ramp(k, 0.42, 0.96) : 0) * 1.8);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', gait: 'hop', dur: 3 });
}

// ======================================================================
// 🦅 Wreathbound Hawk（Rare，飛）
// ======================================================================
function wreathboundHawk() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(1.5);
  const root = ap(sc, 0, 0.45, 0);
  const DARK = std(0x0f2f1e, { roughness: 0.35, metalness: 0.45 });
  const LEAF = std(0x1c6a3a, { roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide });
  const LEAF2 = std(0x2f8f4c, { roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide });
  const GOLD = met(0xd9a640, { roughness: 0.25 });
  const RIM = met(0xe8c060, { roughness: 0.3, side: THREE.DoubleSide });
  const berry = glowOwn(0xff1f3d, 2.2, { roughness: 0.15 });
  const plume = std(0xe8f2ec, { roughness: 0.5, side: THREE.DoubleSide });
  // 身（流線、胸挺）
  const body = ap(root);
  mesh(body, bodyZ('hawkBody', 0.62, (u) => 0.13 * Math.pow(Math.sin(PI * Math.min(1, u * 1.1 + 0.04)), 0.6) * (1 - u * 0.45), { ys: 1.05, drop: (u) => -u * 0.04 }), DARK);
  // 胸甲：金框 + 紅莓寶石
  const chest = pivot(body, 0, -0.02, -0.17);
  chest.rotation.x = 0.5;
  mesh(chest, plateGeo('hawkChest', [[-0.08, 0.06], [0.08, 0.06], [0.1, -0.02], [0, -0.13], [-0.1, -0.02]], 0.03, 0.01), GOLD, 0, 0, -0.06);
  for (const [x, y, r] of [[0, -0.01, 0.032], [-0.04, -0.045, 0.02], [0.04, -0.045, 0.02], [0, -0.08, 0.018]]) bl(chest, r, r, r * 0.7, berry, x, y, -0.085);
  // 背上一排刀葉（似盔甲）
  for (let i = 0; i < 5; i++) leaf(body, 0.16, LEAF2, 0, 0.11 - i * 0.008, -0.08 + i * 0.07, -PI / 2, { w: 0.9, rz: 0.15, key: 'hb' });
  // 頭 + 金鈎嘴 + 冠
  const neck = ap(root, 0, 0.06, -0.26);
  mesh(neck, lump('hawkNeck', { sx: 0.1, sy: 0.1, sz: 0.11, amp: 0.05 }), DARK, 0, 0.02, 0);
  // 頸上花環（刀葉 + 紅莓）
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    const l = leaf(neck, 0.08, i % 2 ? LEAF : LEAF2, Math.cos(a) * 0.1, -0.03 + Math.sin(a * 2) * 0.01, Math.sin(a) * 0.1, -a + PI * 0.6, { w: 1.2, rz: -0.4, key: 'hn' });
    l.rotation.order = 'YXZ';
    if (i % 3 === 0) bl(neck, 0.018, 0.018, 0.018, berry, Math.cos(a) * 0.115, -0.03, Math.sin(a) * 0.115);
  }
  const head = ap(neck, 0, 0.09, -0.06);
  mesh(head, lump('hawkHead', { sx: 0.085, sy: 0.08, sz: 0.11, amp: 0.06, shape: (v) => { if (v.y > 0.03) v.y = 0.03 + (v.y - 0.03) * 0.6; } }), DARK);
  // 眉骨（尖、向後）
  for (const s of [-1, 1]) horn(head, 'hawkBrow' + s, [[s * 0.03, 0.04, -0.09], [s * 0.065, 0.055, -0.04], [s * 0.08, 0.05, 0.04]], 0.018, GOLD, 0.004, 5);
  const { eyes, mat: eyeM } = slitEyes(head, 0.058, 0.02, -0.07, 0.045, 0.016, 0xff6a1a, { slant: 0.22, turn: 0.9, k: 3.2 });
  horn(head, 'hawkBeak', [[0, 0.01, -0.09], [0, 0.005, -0.15], [0, -0.025, -0.19], [0, -0.06, -0.185]], 0.032, GOLD, 0.003, 7);
  // 冠：三塊白霜刀葉向後掃
  for (let i = 0; i < 3; i++) {
    const c = leaf(head, 0.16 - i * 0.025, plume, (i - 1) * 0.025, 0.07 - i * 0.012, 0.0, -PI / 2 + (i - 1) * 0.15, { w: 0.8, rz: 0.35 - i * 0.08, key: 'hc', pts: BLADE_SLIM });
    c.rotation.order = 'YZX';
  }
  // 翼：兩節（膊 + 肘），刀葉羽毛 + 金邊（底下大少少嘅金葉 = 金邊）
  const wing = (s) => {
    const sh = ap(body, s * 0.1, 0.06, -0.08);
    sh.rotation.order = 'ZYX';
    horn(sh, 'hawkArm' + s, [[0, 0, 0], [s * 0.18, 0.02, -0.02], [s * 0.36, 0, 0]], 0.04, DARK, 0.025, 6);
    for (let i = 0; i < 5; i++) {
      const x = s * (0.04 + i * 0.07);
      const ang = s > 0 ? -1.5 + i * 0.05 : PI + 1.5 - i * 0.05;
      leaf(sh, 0.34 - i * 0.01, RIM, x, -0.006, 0.0, ang, { key: 'hwr', w: 1.08 });
      leaf(sh, 0.32 - i * 0.01, LEAF, x, 0.0, 0.0, ang, { key: 'hw' });
      leaf(sh, 0.16, LEAF2, x, 0.012, -0.01, s > 0 ? -1.3 : PI + 1.3, { key: 'hcov', w: 1.1 });
    }
    const el = ap(sh, s * 0.36, 0, 0);
    el.rotation.order = 'ZYX';
    horn(el, 'hawkHand' + s, [[0, 0, 0], [s * 0.18, 0.0, 0.0], [s * 0.3, -0.01, 0.03]], 0.025, DARK, 0.01, 5);
    for (let i = 0; i < 6; i++) {
      const x = s * (0.02 + i * 0.055);
      const a0 = -1.35 + i * 0.22;
      const ang = s > 0 ? a0 : PI - a0;
      const len = 0.38 + i * 0.05 - (i > 4 ? 0.06 : 0);
      leaf(el, len, RIM, x, -0.006, 0, ang, { key: 'hwr', w: 1.08 });
      leaf(el, len * 0.97, i % 2 ? LEAF : LEAF2, x, 0, 0, ang, { key: 'hw' });
    }
    for (let i = 0; i < 3; i++) bl(el, 0.016, 0.016, 0.016, berry, s * (0.05 + i * 0.09), 0.02, -0.025);
    return {
      set(flap, fold, tip = 0) {
        sh.rotation.set(0, -s * fold * 1.1, s * flap);
        el.rotation.set(0, -s * fold * 1.6, s * (tip + flap * 0.4));
      },
    };
  };
  const wings = [wing(-1), wing(1)];
  // 尾扇（5 塊長刀葉）
  const tail = ap(body, 0, 0.0, 0.28);
  for (let i = 0; i < 5; i++) {
    const a = PI / 2 + (i - 2) * 0.22;
    leaf(tail, 0.36, RIM, 0, -0.006, 0, -a, { key: 'hwr', w: 1.05, rz: 0.08 });
    leaf(tail, 0.35, i % 2 ? LEAF2 : LEAF, 0, 0, 0, -a, { key: 'hw', rz: 0.08 });
  }
  // 金爪
  const legs = [-1, 1].map((s) => {
    const l = ap(body, s * 0.06, -0.1, 0.05);
    horn(l, 'hawkLeg' + s, [[0, 0, 0], [0, -0.1, 0.01], [0, -0.17, -0.01]], 0.03, DARK, 0.02, 6);
    for (const k of [-1, 0, 1]) horn(l, `hawkT${k}`, [[0, -0.17, -0.01], [k * 0.03, -0.19, -0.05], [k * 0.04, -0.23, -0.07]], 0.012, GOLD, 0.002, 5);
    horn(l, 'hawkTb', [[0, -0.17, 0], [0, -0.2, 0.04], [0, -0.23, 0.05]], 0.012, GOLD, 0.002, 5);
    return l;
  });
  const leafStorm = burst(root, 34, { colors: [0x2f8f4c, 0x1c6a3a, 0xff1f3d, 0xffd070], size: 0.14, reach: 1.6, dir: [0, 0.2, 0], spread: 2.5, gravity: 0.5 });
  const trail = particles(root, 14, { color: 0xffd070, size: 0.06, r: 0.5, h: 0.4, y0: -0.1, speed: 0.4, swirl: 1.5, opacity: 0.8 });
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const fl = moving > 0.05 ? 1 : 0.55;
    const f = Math.sin(t * (moving ? 7 : 4.5));
    let flap = 0.15 + f * 0.6 * fl, fold = 0, tip = -f * 0.25;
    let y = Math.sin(t * 2) * 0.03, pitch = 0;
    if (k >= 0) {
      const rise = ramp(k, 0, 0.28), dive = ramp(k, 0.3, 0.52), pull = ramp(k, 0.55, 0.72), end = ramp(k, 0.8, 1);
      y += rise * 0.55 - dive * 0.75 + pull * 0.2 * (1 - end);
      y *= 1 - end * 0.9;
      pitch = -dive * 0.9 * (1 - pull) + pull * 0.35 * (1 - end);
      const fd = dive * (1 - pull);
      fold = fd * 0.8;
      flap = lerp(flap, k < 0.3 ? 0.2 + Math.sin(t * 14) * 0.8 : 0.85, s) * (1 - fd) + fd * 0.1;
    }
    root.position.set(0, 0.45 + y, 0);
    root.rotation.set(pitch + 0.12 * moving, 0, Math.sin(t * 1.3) * 0.05);
    wings.forEach((w) => w.set(flap, fold, tip));
    neck.rotation.set(-pitch * 0.4, Math.sin(t * 0.8) * 0.3 * (1 - moving), 0);
    head.rotation.set(0, Math.sin(t * 1.7 + 1) * 0.2 * (1 - moving), 0);
    tail.rotation.set(Math.sin(t * 2.2) * 0.08, 0, 0);
    legs.forEach((l) => l.rotation.set(0.5 * moving + (k >= 0 ? 0.6 * s : 0), 0, 0));
    berry.emissiveIntensity = 2 + Math.sin(t * 3) * 0.5 + s * 2;
    eyeM.emissiveIntensity = 3 + s * 3;
    leafStorm.update(k >= 0 ? ramp(k, 0.52, 1) : 0, 1);
    trail.update(t, 0.3 + s);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'fly', gait: 'fly', dur: 3.2 });
}

// ======================================================================
// 🐍 Garland Serpent（Epic）
// ======================================================================
const SERP_N = 13;
function garlandSerpent() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(1.35);
  const root = ap(sc);
  const PINE = std(0x123b24, { roughness: 0.75, flatShading: true });
  const PINE2 = std(0x1f5a32, { roughness: 0.7, flatShading: true });
  const { map: smap, emi: semi } = scaleTex('serp', { a: '#1f5a36', b: '#08180f', edge: '#9be08a' });
  const SCALE = new THREE.MeshStandardMaterial({ map: smap, emissive: 0x4fd08a, emissiveMap: semi, emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.3 });
  const GOLD = met(0xdcae4a, { roughness: 0.25 });
  const bulbCols = [0xff3040, 0xffc040, 0x30e0ff, 0xb050ff];
  const bulbMats = bulbCols.map((c) => glowOwn(c, 2.5, { roughness: 0.1 }));
  const FANG = std(0xf3ecd8, { roughness: 0.3 });
  const needleGeo = geo('serpNeedle', () => new THREE.ConeGeometry(0.012, 0.09, 4));
  const segs = [];
  let parent = root;
  const step = 0.12;
  for (let i = 0; i < SERP_N; i++) {
    const p = ap(parent, 0, i ? 0 : 0.11, i ? step : -0.1);
    const r = 0.1 * (1 - Math.pow(i / SERP_N, 1.6) * 0.75);
    mesh(p, lump('serpSeg', { sx: 1, sy: 0.9, sz: 1.2, seed: 4, amp: 0.1, detail: 1 }), SCALE).scale.setScalar(r);
    // 松針（一圈）
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * PI * 1.6 - PI * 0.3 + i * 0.6;
      const n = mesh(p, needleGeo, PINE, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.85 + r * 0.1, (j % 3) * 0.02 - 0.02);
      n.rotation.set(0.5, 0, a - PI / 2);
      n.scale.setScalar(r * 10);
    }
    // 金帶 + 燈泡
    const band = torus(p, r * 1.02, r * 0.1, GOLD, 0, 0, 0.05);
    band.scale.set(1, 0.92, 1);
    if (i % 1 === 0 && i < SERP_N - 1) {
      const bm = bulbMats[i % 4];
      const b = mesh(p, lump('serpBulb', { sx: 0.6, sy: 1, sz: 0.6, amp: 0, detail: 2 }), bm, 0, r * 1.05, 0.0);
      b.scale.setScalar(r * 0.42);
      cyl(p, r * 0.16, r * 0.16, r * 0.18, GOLD, 0, r * 0.88, 0, 6);
    }
    segs.push(p);
    parent = p;
  }
  // 頸（3 節，向前；企頭嗰陣向上屈）
  const necks = [];
  let np = root;
  for (let i = 0; i < 3; i++) {
    np = ap(np, 0, i ? 0 : 0.11, i ? -0.1 : -0.12);
    mesh(np, lump('serpSeg', { sx: 1, sy: 0.9, sz: 1.2, seed: 4, amp: 0.1, detail: 1 }), SCALE).scale.setScalar(0.095 - i * 0.004);
    torus(np, 0.095, 0.009, GOLD, 0, 0, 0.04);
    necks.push(np);
  }
  // 頭：蝮蛇三角頭 + 松針角冠 + 金鱗甲
  const head = ap(np, 0, 0.01, -0.08);
  mesh(head, lump('serpHead', { sx: 0.12, sy: 0.07, sz: 0.17, seed: 6, amp: 0.06, detail: 2, shape: (v) => { v.x *= 1 + Math.max(0, v.z) * 2.2; if (v.y < -0.02) v.y *= 0.6; } }), SCALE, 0, 0, -0.06);
  mesh(head, plateGeo('serpCap', [[-0.08, 0.1], [0.08, 0.1], [0.11, -0.05], [0.04, -0.14], [-0.04, -0.14], [-0.11, -0.05]], 0.02, 0.008), GOLD, 0, 0.065, -0.05).rotation.x = -PI / 2 + 0.12;
  for (let i = 0; i < 5; i++) {
    const s = i - 2;
    horn(head, 'serpCrown' + i, [[s * 0.03, 0.06, 0.0], [s * 0.045, 0.12 - Math.abs(s) * 0.02, 0.05], [s * 0.06, 0.16 - Math.abs(s) * 0.03, 0.12]], 0.016, i % 2 ? PINE2 : GOLD, 0.002, 5);
  }
  const { eyes, mat: eyeM } = slitEyes(head, 0.075, 0.03, -0.12, 0.05, 0.016, 0xffe040, { slant: 0.4, turn: 0.75, k: 3.4, brow: GOLD, browW: 1.3 });
  const jaw = ap(head, 0, -0.03, 0.02);
  mesh(jaw, lump('serpJaw', { sx: 0.1, sy: 0.025, sz: 0.15, seed: 3, amp: 0.05, detail: 1 }), SCALE, 0, -0.01, -0.08);
  for (const s of [-1, 1]) cone(head, 0.01, 0.06, FANG, s * 0.04, -0.06, -0.19, 5).rotation.x = PI;
  const tongue = ap(jaw, 0, 0.0, -0.18);
  horn(tongue, 'serpTongue', [[0, 0, 0], [0, 0, -0.06], [-0.02, 0, -0.1]], 0.006, glowOwn(0xff3060, 1.5), 0.002, 4);
  horn(tongue, 'serpTongue2', [[0, 0, -0.06], [0.02, 0, -0.1]], 0.005, glowOwn(0xff3060, 1.5), 0.002, 4);
  const lightBurst = burst(head, 26, { colors: bulbCols, size: 0.14, reach: 1.4, dir: [0, 0.1, -1], spread: 0.9 });
  const ring = shockRing(g, 0xffd040);
  glowRing(g, 0.9, 0x40ff90, 0.22);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const spd = moving ? 7 : 1.6;
    const amp = moving ? 0.38 : 0.16;
    let coil = 0, rear = 0, strike = 0;
    if (k >= 0) {
      coil = ramp(k, 0.0, 0.3) * (1 - ramp(k, 0.85, 1));
      rear = ramp(k, 0.15, 0.4) * (1 - ramp(k, 0.85, 1));
      strike = bump(k, 0.62, 0.82);
    }
    segs.forEach((p, i) => {
      const wav = Math.sin(t * spd - i * 0.7) * amp * (1 - coil);
      p.rotation.set(-coil * 0.03 * (i ? 1 : 0), wav + coil * 0.6, 0);
    });
    // 頸：行路跟住擺；企頭嗰陣一節節向上屈，咬嗰陣向前伸
    necks.forEach((p, i) => {
      const wav = Math.sin(t * spd + (i + 1) * 0.7) * amp * 0.8 * (1 - rear);
      p.rotation.set(rear * (i === 0 ? 0.9 : 0.45) - strike * (i === 0 ? 0.5 : 0.3), wav + Math.sin(t * 0.9 + i) * 0.12 * (1 - moving) * (1 - rear), 0);
    });
    head.rotation.set(-rear * 1.5 + strike * 0.7 + Math.sin(t * 1.3) * 0.05, Math.sin(t * 0.7) * 0.15 * rear, 0);
    jaw.rotation.x = strike * 0.8 + rear * 0.15;
    tongue.scale.setScalar(Math.max(0, Math.sin(t * 2.3)) > 0.85 ? 1 : 0.01);
    // 燈泡追住閃（簽名動作嗰陣一個接一個）
    bulbMats.forEach((m, j) => {
      const chase = (Math.sin(t * 9 - j * 1.6) + 1) / 2;
      m.emissiveIntensity = 1.8 + Math.sin(t * 2 + j) * 0.5 + s * (chase * 5);
    });
    SCALE.emissiveIntensity = 0.35 + s * 0.6;
    eyeM.emissiveIntensity = 3.2 + s * 3;
    lightBurst.update(k >= 0 ? ramp(k, 0.64, 1) : 0, 1);
    ring(strike, 0.5 + (k >= 0 ? ramp(k, 0.6, 1) : 0) * 1.5);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', gait: 'slither', dur: 3.6 });
}

// 一隻腳：大腿（hip 轉軸）+ 小腿（knee 轉軸）+ 腳掌；回傳 { hip, knee }
function limb(parent, x, y, z, up, lo, r, m, { mLo = m, foot, key = 'lb', bend = 0.04 } = {}) {
  const hip = ap(parent, x, y, z);
  horn(hip, `${key}U`, [[0, 0.02, 0], [0, -up * 0.5, -bend], [0, -up, 0]], r, m, r * 0.75, 8);
  const knee = ap(hip, 0, -up, 0);
  horn(knee, `${key}L`, [[0, 0.01, 0], [0, -lo * 0.5, bend * 0.6], [0, -lo, 0]], r * 0.72, mLo, r * 0.55, 8);
  if (foot) foot(knee, -lo);
  return { hip, knee };
}
// 弧形盔甲板（橫跨個背）：r = 半徑、w = 闊（沿 z）、arc = 包幾多
// axis 'z' = 橫跨個背（中間喺 +y）；'y' = 包住腳／手臂（中間喺 -z，即前面）
const arcGeo = (r, w, arc, axis = 'z', seg = 14) => geo(`fwArc${r}|${w}|${arc}|${axis}`, () => {
  const g = new THREE.CylinderGeometry(r, r, w, seg, 1, true, -arc / 2, arc);
  if (axis === 'z') g.rotateX(-PI / 2);
  else g.rotateY(PI);
  return g;
});
const arcMesh = (p, r, w, arc, m, x = 0, y = 0, z = 0) => {
  const o = mesh(p, arcGeo(r, w, arc), m, x, y, z);
  return o;
};

// ======================================================================
// 🐗 Sleighbreaker Boar（Legendary）
// ======================================================================
function sleighbreakerBoar() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(1.25);
  const root = ap(sc);
  const furT = furTex('boar', { base: '#3a2a20', dark: '#16100c', light: '#6a5240' });
  furT.repeat.set(3, 3);
  const FUR = M_('boarFur', () => new THREE.MeshStandardMaterial({ map: furT, roughness: 0.95 }));
  const DARK = std(0x1a120e, { roughness: 0.9 });
  const steelT = plateTex('boar', { base: '#4a525c', scratch: '#a8b0ba' });
  const STEEL = M_('boarSteel', () => new THREE.MeshStandardMaterial({ map: steelT, metalness: 0.8, roughness: 0.32, side: THREE.DoubleSide }));
  const RED = std(0x8e1020, { metalness: 0.5, roughness: 0.3, side: THREE.DoubleSide });
  const GOLD = met(0xd9a640, { roughness: 0.25 });
  const TUSK = met(0xc8ccd2, { roughness: 0.2 });
  const HOOF = std(0x111111, { roughness: 0.4, metalness: 0.3 });
  const runner = glowOwn(0xff1010, 1.2, { color: 0x9a0a0a });
  const by = 0.62;
  // 身：大駝峰（前面高大、後面細）
  const body = ap(root, 0, by, 0);
  mesh(body, bodyZ('boarBody', 1.15, (u) => (0.36 - u * 0.12) * Math.pow(Math.sin(PI * (0.06 + u * 0.9)), 0.45), { ys: 1.08, xs: 0.92, drop: (u) => Math.sin(PI * Math.min(1, u * 1.6)) * 0.08 - u * 0.06, amp: 0.05, seed: 2 }), FUR);
  // 背甲：4 塊弧形鋼板（紅琺瑯帶 + 金邊 + 金鉚釘）
  for (let i = 0; i < 4; i++) {
    const z = -0.32 + i * 0.22;
    const r = 0.38 - i * 0.03;
    const y = 0.1 + Math.sin(PI * Math.min(1, (z / 1.15 + 0.5) * 1.6)) * 0.08 - 0.02 * i;
    const p = pivot(body, 0, y, z);
    p.rotation.x = -0.12 + i * 0.06;
    arcMesh(p, r, 0.24, 2.3, STEEL);
    arcMesh(p, r + 0.008, 0.08, 2.0, RED);
    for (const e of [-1, 1]) arcMesh(p, r + 0.01, 0.022, 2.32, GOLD, 0, 0, e * 0.115);
    for (let j = -2; j <= 2; j++) {
      const a = j * 0.42;
      bl(p, 0.016, 0.016, 0.016, GOLD, Math.sin(a) * (r + 0.012), Math.cos(a) * (r + 0.012), 0.08);
    }
    // 背脊尖刺
    horn(p, 'boarSpk', [[0, 0, 0], [0, 0.08, 0.04], [0, 0.14, 0.11]], 0.035, DARK, 0.003, 6).position.y = r - 0.01;
  }
  // 頸毛（粗毛刺）
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 2.2;
    const s = horn(body, 'boarMane', [[0, 0, 0], [0, 0.1, 0.05], [0, 0.16, 0.14]], 0.03, DARK, 0.003, 5);
    s.position.set(Math.sin(a) * 0.3, 0.28 + Math.cos(a) * 0.05, -0.52);
    s.rotation.z = -a * 0.6;
  }
  // 頭
  const neck = ap(root, 0, by + 0.02, -0.55);
  const head = ap(neck, 0, -0.02, -0.08);
  mesh(head, lump('boarHead', { sx: 0.2, sy: 0.22, sz: 0.3, seed: 8, amp: 0.07, detail: 2, shape: (v) => { const f = 1 - Math.max(0, -v.z) * 1.6; v.x *= f; v.y = v.y * (0.7 + f * 0.3) - Math.max(0, -v.z) * 0.15; } }), FUR, 0, 0, -0.12);
  // 鋼面甲（額頭 → 鼻樑）+ 中間脊
  const face = pivot(head, 0, 0.1, -0.2);
  face.rotation.x = 0.5;
  mesh(face, plateGeo('boarFace', [[-0.15, 0.12], [0.15, 0.12], [0.12, -0.08], [0.05, -0.22], [-0.05, -0.22], [-0.12, -0.08]], 0.03, 0.01), STEEL).rotation.x = -PI / 2;
  mesh(face, plateGeo('boarFaceR', [[-0.025, 0.13], [0.025, 0.13], [0.012, -0.22], [-0.012, -0.22]], 0.05, 0.008), GOLD, 0, 0.02, 0).rotation.x = -PI / 2;
  horn(face, 'boarFaceSpk', [[0, 0, 0.06], [0, 0.08, 0.1], [0, 0.13, 0.17]], 0.03, GOLD, 0.003, 6);
  // 鼻（扁圓盤）+ 鼻孔
  const snout = cyl(head, 0.075, 0.08, 0.06, DARK, 0, -0.1, -0.4, 14);
  snout.rotation.x = PI / 2 - 0.2;
  for (const s of [-1, 1]) bl(head, 0.016, 0.022, 0.01, std(0x050505), s * 0.03, -0.1, -0.435);
  // 耳（向後尖）
  for (const s of [-1, 1]) {
    const e = mesh(head, plateGeo('boarEar', [[0, 0], [0.07, 0.03], [0.02, 0.18]], 0.02, 0.008), DARK, s * 0.13, 0.15, 0.02);
    e.rotation.set(-0.6, s * 0.5, -s * 0.4);
  }
  const { eyes, mat: eyeM } = slitEyes(head, 0.11, 0.03, -0.25, 0.05, 0.016, 0xffa020, { slant: 0.38, turn: 0.7, k: 3.4, brow: STEEL, browW: 1.4 });
  // 雪橇刀獠牙：由口邊向外 → 向上 → 向前捲（紅刀尖 + 金箍）
  for (const s of [-1, 1]) {
    horn(head, 'boarTusk' + s, [[s * 0.07, -0.13, -0.3], [s * 0.17, -0.12, -0.36], [s * 0.24, -0.02, -0.42], [s * 0.22, 0.12, -0.5], [s * 0.15, 0.2, -0.44]], 0.035, TUSK, 0.006, 8);
    horn(head, 'boarTuskTip' + s, [[s * 0.225, 0.08, -0.48], [s * 0.2, 0.15, -0.5], [s * 0.15, 0.2, -0.44]], 0.026, runner, 0.006, 6);
    torus(head, 0.04, 0.012, GOLD, s * 0.2, -0.08, -0.38).rotation.set(0.3, s * 0.9, 0);
  }
  const jaw = ap(head, 0, -0.16, -0.2);
  mesh(jaw, lump('boarJaw', { sx: 0.11, sy: 0.04, sz: 0.15, amp: 0.05, detail: 1 }), FUR, 0, 0, -0.06);
  // 腳：前腳戴鋼脛甲
  const legs = [];
  const knees = [];
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const front = sz < 0;
    const L = limb(root, sx * (front ? 0.2 : 0.18), by - 0.05, sz * (front ? 0.36 : 0.36), 0.28, 0.28, front ? 0.1 : 0.095, FUR, {
      mLo: DARK,
      key: front ? 'boarF' : 'boarB',
      foot: (k, y) => {
        mesh(k, lump('boarHoof', { sx: 0.06, sy: 0.04, sz: 0.075, amp: 0.05, detail: 1, flat: true }), HOOF, 0, y - 0.01, -0.02);
        if (front) {
          mesh(k, arcGeo(0.075, 0.18, 3.6, 'y'), STEEL, 0, y * 0.55, -0.005);
          torus(k, 0.07, 0.01, GOLD, 0, y * 0.2, 0).rotation.x = PI / 2;
        }
      },
    });
    if (!front) mesh(L.hip, lump('boarHam', { sx: 0.13, sy: 0.17, sz: 0.17, amp: 0.06, detail: 1 }), FUR, sx * 0.02, -0.05, 0.02);
    else mesh(L.hip, lump('boarSh', { sx: 0.12, sy: 0.16, sz: 0.14, amp: 0.06, detail: 1 }), FUR, sx * 0.03, -0.03, 0);
    legs.push(L.hip);
    knees.push(L.knee);
  });
  // 尾（短毛刺）
  const tail = ap(root, 0, by + 0.05, 0.56);
  horn(tail, 'boarTail', [[0, 0, 0], [0, -0.05, 0.06], [0, -0.14, 0.08]], 0.02, DARK, 0.01, 5);
  // 特效：鼻噴白氣、扒地塵、衝鋒雪浪、衝擊波
  const steam = burst(head, 14, { color: 0xdfe8f0, size: 0.12, reach: 0.5, dir: [0, -0.3, -1], spread: 0.4 });
  const dust = burst(root, 22, { color: 0xd8dde6, size: 0.18, reach: 0.8, dir: [0, 1, 0.3], spread: 0.9, gravity: 0.6 });
  dust.pts.position.set(0.2, 0.05, -0.36);
  const spray = burst(root, 36, { colors: [0xffffff, 0xcfe0ff, 0xff6060], size: 0.2, reach: 1.6, dir: [0, 0.6, 1], spread: 0.7, gravity: 1 });
  const ring = shockRing(g, 0xff5040);
  glowRing(g, 1.1, 0xff3a30, 0.22);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const jk = jumpK(info);
    let spd = 8, mv = moving, paw = 0, low = 0, dash = 0;
    if (k >= 0) {
      paw = k < 0.4 ? Math.max(0, Math.sin(k * PI * 7.5)) : 0;
      low = ramp(k, 0.3, 0.42) * (1 - ramp(k, 0.82, 0.95));
      dash = ramp(k, 0.45, 0.62) * (1 - ramp(k, 0.75, 1));
      mv = Math.max(mv, bump(k, 0.42, 0.8));
      spd = 8 + bump(k, 0.42, 0.8) * 8;
    }
    legs.forEach((l, i) => {
      const ph = i === 0 || i === 3 ? 0 : PI;
      l.rotation.set(Math.sin(t * spd + ph) * 0.5 * mv + jk * (i < 2 ? -0.7 : 0.8), 0, 0);
      const lift = Math.max(0, Math.cos(t * spd + ph)) * mv;
      knees[i].rotation.set(i < 2 ? -lift * 0.9 : lift * 0.7, 0, 0);
    });
    if (paw) {
      legs[1].rotation.x = -0.3 + Math.sin(k * PI * 15) * 0.6;
      knees[1].rotation.x = -0.7;
    }
    root.position.set(0, Math.abs(Math.cos(t * spd)) * 0.03 * mv - low * 0.06, -dash * 0.9);
    root.rotation.set(low * 0.12, 0, 0);
    body.rotation.set(0, 0, Math.sin(t * spd) * 0.02 * mv);
    body.scale.set(1, 1 + Math.sin(t * 1.6) * 0.015, 1);
    neck.rotation.set(low * 0.4 + Math.sin(t * spd * 2) * 0.04 * mv, Math.sin(t * 0.6) * 0.18 * (1 - mv) * (1 - low), 0);
    head.rotation.set(0, 0, 0);
    jaw.rotation.x = 0.1 + low * 0.25;
    tail.rotation.set(0, Math.sin(t * 9) * 0.4, 0);
    runner.emissiveIntensity = 1.2 + s * 2.5;
    eyeM.emissiveIntensity = 3.2 + s * 3;
    steam.update((t * 0.7) % 1, 0.4 + low);
    dust.update(paw ? (k * 7.5) % 1 : 0, paw ? 1 : 0);
    spray.update(k >= 0 ? ramp(k, 0.5, 1) : 0, 1);
    ring(bump(k, 0.6, 0.95), 0.5 + (k >= 0 ? ramp(k, 0.6, 0.95) : 0) * 2);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', fidgets: ['look'], dur: 3.4 });
}
// 本檔自己嘅物料 cache
const _m = new Map();
function M_(key, make) {
  if (!_m.has(key)) _m.set(key, make());
  return _m.get(key);
}

// ======================================================================
// 🐺 Hexbane Wolf（Mythic）
// ======================================================================
function hexbaneWolf() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(1.3);
  const root = ap(sc);
  const furT = furTex('wolf', { base: '#c9d1da', dark: '#7d8794', light: '#ffffff' });
  furT.repeat.set(3, 3);
  const FUR = M_('wolfFur', () => new THREE.MeshStandardMaterial({ map: furT, roughness: 0.9 }));
  const saddleT = furTex('wolfS', { base: '#3c4450', dark: '#1a1f27', light: '#6a7584' });
  const SADDLE = M_('wolfSad', () => new THREE.MeshStandardMaterial({ map: saddleT, roughness: 0.9 }));
  const DARK = std(0x161a20, { roughness: 0.6 });
  const ICE = std(0xbff4ff, { emissive: 0x5fdcff, emissiveIntensity: 0.9, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.88, flatShading: true });
  const GOLD = met(0xd9a640, { roughness: 0.25 });
  const HEX = own(0x22082e, { emissive: 0xb02cff, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.15, flatShading: true });
  const hexGlow = glowOwn(0xd04aff, 2.4);
  const FANG = std(0xf3efe6, { roughness: 0.3 });
  const by = 0.72;
  const body = ap(root, 0, by, 0);
  // 深胸、細腰
  mesh(body, bodyZ('wolfBody', 1.05, (u) => (0.29 - u * 0.12) * Math.pow(Math.sin(PI * (0.05 + u * 0.9)), 0.5), { ys: 1.25, xs: 0.82, drop: (u) => -Math.sin(PI * u) * 0.0 + (u < 0.4 ? -(0.4 - u) * 0.18 : 0) }), FUR);
  // 深色背鞍
  mesh(body, bodyZ('wolfSaddle', 0.75, (u) => 0.2 * Math.pow(Math.sin(PI * u), 0.5), { ys: 0.8, xs: 0.92 }), SADDLE, 0, 0.1, 0.08);
  // 冰晶鬃（頸 → 背脊），向後斜
  const cr = (p, key, h, r, x, y, z, rx, rz = 0) => {
    const o = mesh(p, lump('wolfCr', { sx: 0.35, sy: 1, sz: 0.35, amp: 0.05, detail: 0, flat: true }), ICE, x, y, z);
    o.scale.set(r, h, r);
    o.rotation.set(rx, 0, rz);
    return o;
  };
  for (let i = 0; i < 9; i++) {
    const z = -0.42 + i * 0.1;
    const h = 0.16 - i * 0.012;
    cr(body, 'm', h, 0.14, 0, 0.22 - Math.max(0, i - 3) * 0.015, z, 0.9);
    if (i < 4) for (const s of [-1, 1]) cr(body, 'm', h * 0.7, 0.12, s * 0.09, 0.18, z + 0.03, 0.9, -s * 0.6);
  }
  // 頸 + 頭
  const neck = ap(root, 0, by + 0.12, -0.45);
  mesh(neck, lump('wolfNeck', { sx: 0.15, sy: 0.2, sz: 0.17, amp: 0.05 }), FUR, 0, 0.06, -0.03).rotation.x = -0.6;
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) cr(neck, 'n', 0.14, 0.12, s * 0.09, 0.14 - i * 0.04, 0.06 + i * 0.03, 1.2, -s * 0.7);
  const head = ap(neck, 0, 0.2, -0.1);
  mesh(head, lump('wolfSkull', { sx: 0.13, sy: 0.12, sz: 0.15, seed: 5, amp: 0.05, detail: 2 }), FUR, 0, 0, 0.02);
  // 長口鼻
  mesh(head, lump('wolfMuzzle', { sx: 0.065, sy: 0.06, sz: 0.15, seed: 2, amp: 0.04, detail: 2, shape: (v) => { v.x *= 1 - Math.max(0, -v.z) * 2; } }), FUR, 0, -0.035, -0.16);
  bl(head, 0.03, 0.022, 0.025, DARK, 0, -0.015, -0.3);
  mesh(head, plateGeo('wolfMask', [[-0.09, 0.06], [0.09, 0.06], [0.04, -0.03], [0, -0.2], [-0.04, -0.03]], 0.02, 0.006), SADDLE, 0, 0.07, -0.08).rotation.x = -PI / 2 + 0.25;
  const { eyes, mat: eyeM } = slitEyes(head, 0.065, 0.025, -0.105, 0.05, 0.016, 0x9ff6ff, { slant: 0.36, turn: 0.6, k: 3.6, brow: SADDLE, browW: 1.4 });
  const jaw = ap(head, 0, -0.07, -0.06);
  mesh(jaw, lump('wolfJaw', { sx: 0.05, sy: 0.022, sz: 0.13, amp: 0.04, detail: 1 }), FUR, 0, 0, -0.1);
  for (const s of [-1, 1]) {
    cone(head, 0.011, 0.05, FANG, s * 0.03, -0.075, -0.26, 5).rotation.x = PI;
    const e = mesh(head, plateGeo('wolfEar', [[-0.05, 0], [0.05, 0], [0.012, 0.19]], 0.025, 0.01), SADDLE, s * 0.075, 0.1, 0.05);
    e.rotation.set(-0.25, s * 0.25, -s * 0.22);
  }
  // 爛詛咒波皇冠：金圈 + 一塊塊黑紫碎片（每塊自己轉軸，嚎嗰陣爆開）
  const crown = ap(head, 0, 0.17, 0.02);
  crown.rotation.x = -0.15;
  torus(crown, 0.12, 0.012, GOLD, 0, 0, 0).rotation.x = PI / 2;
  const shards = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const p = ap(crown, Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12);
    p.rotation.y = -a;
    const h = i % 2 ? 0.12 : 0.18;
    mesh(p, plateGeo('wolfShard' + (i % 3), [[-0.035, 0], [0.035, 0], [0.02 + (i % 3) * 0.01, h * 0.6], [0.0, h], [-0.025, h * 0.5]], 0.012, 0.004), HEX, 0, 0, 0).rotation.y = PI / 2;
    mesh(p, plateGeo('wolfShardG', [[-0.006, 0.01], [0.006, 0.01], [0.002, 0.09], [-0.002, 0.09]], 0.016, 0), hexGlow, 0, 0, 0).rotation.y = PI / 2;
    shards.push({ p, a, x: Math.cos(a) * 0.12, z: Math.sin(a) * 0.12 });
  }
  const crownOrb = orbitDots(crown, 12, { color: 0xd04aff, size: 0.05, r: 0.17, h: 0.03, y0: 0.08, speed: 1.2 });
  // 腳
  const legs = [];
  const knees = [];
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const front = sz < 0;
    const L = limb(root, sx * 0.13, by - 0.05, sz * 0.34, 0.33, 0.33, 0.07, FUR, {
      mLo: front ? FUR : SADDLE,
      key: front ? 'wolfF' : 'wolfB',
      bend: front ? 0.02 : -0.06,
      foot: (k, y) => {
        mesh(k, lump('wolfPaw', { sx: 0.05, sy: 0.03, sz: 0.065, amp: 0.04, detail: 1 }), FUR, 0, y, -0.025);
        for (const c of [-1, 0, 1]) cone(k, 0.008, 0.03, DARK, c * 0.025, y - 0.01, -0.09, 4).rotation.x = -PI / 2;
      },
    });
    if (!front) mesh(L.hip, lump('wolfHaunch', { sx: 0.1, sy: 0.17, sz: 0.14, amp: 0.05, detail: 1 }), FUR, 0, -0.06, 0.02);
    legs.push(L.hip);
    knees.push(L.knee);
  });
  // 毛尾 + 冰晶尾尖
  const tail = ap(root, 0, by + 0.12, 0.5);
  mesh(tail, lump('wolfTail', { sx: 0.075, sy: 0.075, sz: 0.24, seed: 7, amp: 0.15, detail: 2 }), FUR, 0, -0.08, 0.2).rotation.x = 0.6;
  cr(tail, 't', 0.12, 0.2, 0, -0.2, 0.38, 2.2);
  // 特效
  const frost = particles(root, 14, { color: 0x9ff6ff, size: 0.06, r: 0.4, h: 1.2, y0: 0.2, speed: 0.25, swirl: 0.6 });
  const hexBurst = burst(crown, 30, { colors: [0xd04aff, 0x9ff6ff, 0xffffff], size: 0.13, reach: 1.4, dir: [0, 1, 0], spread: 1.6 });
  const ring = shockRing(g, 0x9ff6ff);
  glowRing(g, 1.0, 0x6fe0ff, 0.25);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const jk = jumpK(info);
    const spd = 9;
    let sit = 0, howl = 0, blow = 0;
    if (k >= 0) {
      sit = ramp(k, 0.0, 0.25) * (1 - ramp(k, 0.85, 1));
      howl = ramp(k, 0.2, 0.4) * (1 - ramp(k, 0.75, 0.9));
      blow = bump(k, 0.35, 0.85);
    }
    legs.forEach((l, i) => {
      const ph = i === 0 || i === 3 ? 0 : PI;
      const back = i >= 2;
      l.rotation.set(Math.sin(t * spd + ph) * 0.55 * moving + jk * (back ? 0.8 : -0.7) + (back ? -sit * 1.4 : -sit * 0.45), 0, 0);
      const lift = Math.max(0, Math.cos(t * spd + ph)) * moving;
      knees[i].rotation.set(back ? lift * 0.8 + sit * 2.2 : -lift * 0.9, 0, 0);
    });
    root.position.set(0, Math.abs(Math.cos(t * spd)) * 0.03 * moving - sit * 0.2, sit * 0.08);
    root.rotation.set(sit * 0.45, 0, 0);
    body.rotation.set(0, 0, Math.sin(t * spd) * 0.02 * moving);
    body.scale.set(1, 1 + Math.sin(t * 1.7) * 0.014, 1);
    neck.rotation.set(howl * 0.6 + Math.sin(t * spd * 2) * 0.04 * moving, Math.sin(t * 0.7) * 0.25 * (1 - moving) * (1 - howl), 0);
    head.rotation.set(howl * 0.35, 0, Math.sin(t * 0.5) * 0.05 * (1 - moving));
    jaw.rotation.x = howl * (0.55 + Math.sin(t * 30) * 0.04);
    tail.rotation.set(-0.2 + sit * 0.9, Math.sin(t * (moving ? 7 : 2)) * 0.3, 0);
    crown.rotation.y = t * 0.4;
    shards.forEach((d, i) => {
      const out = blow * (0.25 + (i % 3) * 0.06);
      d.p.position.set(d.x * (1 + out * 8), out * 0.3 + Math.sin(t * 3 + i) * 0.01, d.z * (1 + out * 8));
      d.p.rotation.set(out * 3 * (i % 2 ? 1 : -1), -d.a + out * 4, 0);
    });
    HEX.emissiveIntensity = 0.6 + s * 1.5;
    hexGlow.emissiveIntensity = 2.4 + Math.sin(t * 4) * 0.5 + s * 3;
    ICE.emissiveIntensity = 0.9 + s * 1.2;
    eyeM.emissiveIntensity = 3.4 + s * 3;
    crownOrb.update(t, 0.7 + s);
    frost.update(t, 0.5 + s);
    hexBurst.update(k >= 0 ? ramp(k, 0.35, 0.9) : 0, 1);
    ring(bump(k, 0.35, 0.9), 0.4 + (k >= 0 ? ramp(k, 0.35, 0.9) : 0) * 2.2);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', dur: 3.6 });
}

// ======================================================================
// 🐻‍❄️ Yuleguard Behemoth（Eternal）
// ======================================================================
const STAR8 = (() => {
  const p = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2 + PI / 2;
    const r = i % 2 ? 0.42 : i % 4 === 0 ? 1 : 0.7;
    p.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return p;
})();
function yuleguardBehemoth() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(2.4);
  const root = ap(sc);
  const furT = furTex('beh', { base: '#e4e9ef', dark: '#a9b4c2', light: '#ffffff' });
  furT.repeat.set(3, 3);
  const FUR = M_('behFur', () => new THREE.MeshStandardMaterial({ map: furT, roughness: 0.92 }));
  const steelT = plateTex('beh', { base: '#2a3442', scratch: '#7d8ea4' });
  const STEEL = M_('behSteel', () => new THREE.MeshStandardMaterial({ map: steelT, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide }));
  const GOLD = met(0xe0ae48, { roughness: 0.22 });
  const ICE = std(0xc8f2ff, { emissive: 0x58c8ff, emissiveIntensity: 0.8, roughness: 0.05, transparent: true, opacity: 0.9, flatShading: true });
  const DARK = std(0x15181e, { roughness: 0.6 });
  const star = glowOwn(0xfff2c0, 3);
  const starRim = glowOwn(0xffc040, 2.2);
  const FANG = std(0xf2efe8, { roughness: 0.3 });
  const cr = (p, h, r, x, y, z, rx = 0, rz = 0) => {
    const o = mesh(p, lump('behCr', { sx: 0.35, sy: 1, sz: 0.35, amp: 0.06, detail: 0, flat: true }), ICE, x, y, z);
    o.scale.set(r, h, r);
    o.rotation.set(rx, 0, rz);
    return o;
  };
  // 腳（粗）
  const legs = [-1, 1].map((s) => {
    const L = limb(root, s * 0.2, 0.62, 0.05, 0.3, 0.3, 0.13, FUR, {
      key: 'behLeg',
      bend: -0.05,
      foot: (k, y) => {
        mesh(k, lump('behFoot', { sx: 0.13, sy: 0.06, sz: 0.17, amp: 0.06, detail: 1 }), FUR, 0, y + 0.02, -0.05);
        for (const c of [-1, 0, 1]) cr(k, 0.07, 0.25, c * 0.06, y + 0.01, -0.2, -1.4);
        mesh(k, arcGeo(0.115, 0.16, 3.4, 'y'), STEEL, 0, y * 0.5, -0.01);
      },
    });
    mesh(L.hip, lump('behThigh', { sx: 0.17, sy: 0.22, sz: 0.18, amp: 0.06, detail: 1 }), FUR, 0, -0.1, 0);
    return L;
  });
  // 盆骨 + 腰甲（鋼片裙）
  const hips = ap(root, 0, 0.66, 0.05);
  for (let i = 0; i < 5; i++) {
    const a = (i / 4 - 0.5) * 2.6;
    const p = mesh(hips, plateGeo('behTasset', [[-0.07, 0], [0.07, 0], [0.06, -0.2], [0, -0.25], [-0.06, -0.2]], 0.02, 0.008), STEEL, Math.sin(a) * 0.27, 0, -Math.cos(a) * 0.22);
    p.rotation.set(0.15, a, 0);
    const t = mesh(hips, plateGeo('behTassetG', [[-0.075, 0.01], [0.075, 0.01], [0.075, -0.02], [-0.075, -0.02]], 0.025, 0.004), GOLD, Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.23);
    t.rotation.set(0.15, a, 0);
  }
  // 身：駝背大熊身
  const torso = ap(hips, 0, 0.05, 0);
  mesh(torso, lump('behTorso', { sx: 0.36, sy: 0.42, sz: 0.3, seed: 3, amp: 0.06, detail: 2, shape: (v) => { if (v.y > 0) { v.x *= 1 + v.y * 0.6; v.z += v.y * 0.15; } } }), FUR, 0, 0.36, 0.02);
  // 胸甲 + 星核
  const chest = pivot(torso, 0, 0.44, -0.27);
  chest.rotation.x = 0.1;
  chest.scale.setScalar(0.78);
  mesh(chest, plateGeo('behChest', [[-0.3, 0.2], [0.3, 0.2], [0.33, 0.0], [0.2, -0.26], [0, -0.33], [-0.2, -0.26], [-0.33, 0]], 0.04, 0.015), STEEL);
  mesh(chest, plateGeo('behChestG', [[-0.3, 0.22], [0.3, 0.22], [0.35, 0.0], [0.21, -0.28], [0, -0.355], [-0.21, -0.28], [-0.35, 0]], 0.02, 0.006), GOLD, 0, 0, 0.012);
  mesh(chest, plateGeo('behStarRim', STAR8.map(([x, y]) => [x * 0.17, y * 0.17]), 0.03, 0.01), starRim, 0, -0.02, -0.03);
  const core = ap(chest, 0, -0.02, -0.05);
  mesh(core, plateGeo('behStar', STAR8.map(([x, y]) => [x * 0.12, y * 0.12]), 0.04, 0.01), star);
  // 背脊冰晶塔
  for (let i = 0; i < 6; i++) {
    const a = (i / 5 - 0.5) * 1.8;
    cr(torso, 0.3 - Math.abs(a) * 0.08, 0.2, Math.sin(a) * 0.22, 0.62 - Math.abs(a) * 0.1, 0.24, -0.5, -a * 0.6);
  }
  // 頭：熊頭 + 鋼盔 + 冰角
  const head = ap(torso, 0, 0.8, -0.18);
  head.scale.setScalar(1.2);
  mesh(head, lump('behHead', { sx: 0.17, sy: 0.15, sz: 0.17, seed: 9, amp: 0.05, detail: 2 }), FUR);
  mesh(head, lump('behSnout', { sx: 0.09, sy: 0.075, sz: 0.11, amp: 0.04, detail: 1 }), FUR, 0, -0.05, -0.15);
  bl(head, 0.035, 0.025, 0.025, DARK, 0, -0.02, -0.26);
  const helm = pivot(head, 0, 0.05, 0.0);
  mesh(helm, geo('behHelm', () => new THREE.SphereGeometry(0.18, 16, 8, 0, PI * 2, 0, PI * 0.48)), STEEL).scale.set(1.02, 0.85, 1.05);
  torus(helm, 0.175, 0.014, GOLD, 0, 0.0, 0).rotation.x = PI / 2;
  mesh(helm, plateGeo('behNasal', [[-0.03, 0.02], [0.03, 0.02], [0.012, -0.12], [-0.012, -0.12]], 0.03, 0.008), GOLD, 0, 0.0, -0.175);
  for (const s of [-1, 1]) {
    horn(helm, 'behHorn' + s, [[s * 0.13, 0.06, -0.02], [s * 0.24, 0.12, 0.0], [s * 0.28, 0.25, 0.05], [s * 0.24, 0.36, 0.12]], 0.04, ICE, 0.004, 7);
    const ear = bl(head, 0.045, 0.045, 0.03, FUR, s * 0.14, 0.13, 0.05);
  }
  cr(helm, 0.2, 0.25, 0, 0.17, -0.02, -0.15);
  const { eyes, mat: eyeM } = slitEyes(head, 0.07, 0.03, -0.155, 0.055, 0.016, 0x8ff0ff, { slant: 0.34, turn: 0.5, k: 3.6 });
  const jaw = ap(head, 0, -0.1, -0.06);
  mesh(jaw, lump('behJaw', { sx: 0.075, sy: 0.03, sz: 0.1, amp: 0.04, detail: 1 }), FUR, 0, 0, -0.08);
  for (const s of [-1, 1]) cone(head, 0.012, 0.05, FANG, s * 0.04, -0.105, -0.22, 5).rotation.x = PI;
  // 手：大肩甲 + 冰拳
  const arms = [-1, 1].map((s) => {
    const a = ap(torso, s * 0.42, 0.6, 0.0);
    const pa = pivot(a, s * 0.04, 0.06, 0);
    pa.rotation.z = -s * 0.35;
    mesh(pa, geo('behPaul', () => new THREE.SphereGeometry(0.2, 16, 8, 0, PI * 2, 0, PI * 0.5)), STEEL).scale.set(1, 0.7, 1.1);
    torus(pa, 0.198, 0.014, GOLD, 0, 0, 0).rotation.x = PI / 2;
    for (let i = 0; i < 3; i++) cr(pa, 0.2 - i * 0.04, 0.22, (i - 1) * 0.09, 0.12, (i - 1) * 0.04, -0.2, -s * (0.2 + i * 0.1) * (i - 1 || 1));
    horn(a, 'behUArm' + s, [[0, 0, 0], [s * 0.04, -0.2, 0], [s * 0.04, -0.36, 0.02]], 0.12, FUR, 0.1, 8);
    const el = ap(a, s * 0.04, -0.36, 0.02);
    horn(el, 'behFArm' + s, [[0, 0, 0], [0, -0.16, -0.02], [0, -0.3, 0]], 0.11, FUR, 0.12, 8);
    mesh(el, arcGeo(0.125, 0.2, 4.2, 'y'), STEEL, 0, -0.18, 0);
    torus(el, 0.125, 0.012, GOLD, 0, -0.08, 0).rotation.x = PI / 2;
    // 冰拳
    const fist = ap(el, 0, -0.38, 0);
    mesh(fist, lump('behFist', { sx: 0.14, sy: 0.13, sz: 0.15, seed: 4, amp: 0.12, detail: 1, flat: true }), ICE);
    for (let i = 0; i < 3; i++) cr(fist, 0.1, 0.22, (i - 1) * 0.07, -0.02, -0.13, -1.3);
    return { a, el, fist, s };
  });
  // 特效
  const snow = particles(root, 16, { color: 0xcff4ff, size: 0.05, r: 0.6, h: 1.6, y0: 0.2, speed: 0.2, swirl: 0.4 });
  const rays = orbitDots(core, 10, { color: 0xffe9a0, size: 0.08, r: 0.18, h: 0.02, speed: 1.5 });
  rays.pts.rotation.x = PI / 2;
  const iceBurst = burst(root, 36, { colors: [0xcff4ff, 0x7fdcff, 0xffffff, 0xffe080], size: 0.12, reach: 1.1, dir: [0, 1, -0.2], spread: 1.4, gravity: 0.6 });
  iceBurst.pts.position.set(0, 0.05, -0.45);
  const ring = shockRing(g, 0x8ff0ff);
  const ring2 = shockRing(g, 0xffd060);
  glowRing(g, 1.6, 0x6fd8ff, 0.25);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const spd = 4.5;
    let raise = 0, slam = 0, impact = 0;
    if (k >= 0) {
      raise = ramp(k, 0.05, 0.38) * (1 - ramp(k, 0.42, 0.5));
      slam = ramp(k, 0.42, 0.5) * (1 - ramp(k, 0.78, 0.98));
      impact = k > 0.5 ? ramp(k, 0.5, 1) : 0;
    }
    const sw = Math.sin(t * spd) * moving;
    legs.forEach((L, i) => {
      const ph = i ? PI : 0;
      L.hip.rotation.set(Math.sin(t * spd + ph) * 0.45 * moving - slam * 0.5, 0, 0);
      L.knee.rotation.set(Math.max(0, Math.cos(t * spd + ph)) * 0.6 * moving + slam * 0.8, 0, 0);
    });
    hips.position.set(0, 0.66 + Math.abs(Math.cos(t * spd)) * 0.03 * moving - slam * 0.1, 0.05);
    hips.rotation.set(0, sw * 0.08, 0);
    torso.rotation.set(0.12 * moving - raise * 0.2 + slam * 0.35, -sw * 0.12, Math.sin(t * spd) * 0.03 * moving);
    torso.scale.set(1 + Math.sin(t * 1.4) * 0.012, 1 + Math.sin(t * 1.4) * 0.02, 1);
    head.rotation.set(-raise * 0.3 + slam * 0.1, Math.sin(t * 0.5) * 0.2 * (1 - moving) * (1 - s), 0);
    jaw.rotation.x = 0.08 + raise * 0.5 + Math.sin(t * 1.4) * 0.03;
    arms.forEach(({ a, el, fist, s: sd }, i) => {
      const swing = Math.sin(t * spd + (i ? 0 : PI)) * 0.4 * moving;
      a.rotation.set(swing + raise * -2.7 + slam * -0.9, 0, sd * (0.18 - raise * 0.15));
      el.rotation.set(-0.35 - raise * 0.5 - slam * 0.3, 0, 0);
      fist.rotation.set(0, 0, 0);
    });
    const fl = 1 + Math.sin(t * 3) * 0.15;
    star.emissiveIntensity = (3 + raise * 5 + bump(k, 0.48, 0.7) * 6) * fl;
    starRim.emissiveIntensity = 2.2 + s * 2;
    core.rotation.z = t * 0.5;
    core.scale.setScalar(1 + raise * 0.3);
    ICE.emissiveIntensity = 0.8 + s * 1.2;
    eyeM.emissiveIntensity = 3.6 + s * 3;
    snow.update(t, 0.6);
    rays.update(t, 0.5 + raise * 1.5, 1 + raise);
    iceBurst.update(impact, 1);
    ring(impact > 0 ? 1 - impact : 0, 0.3 + impact * 3);
    ring2(impact > 0 ? (1 - impact) * 0.8 : 0, 0.2 + impact * 2);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', fidgets: ['look'], dur: 3.8 });
}

// ======================================================================
// 🐉 Solstice Leviathan（Eternal 里程碑）：星空皮天空巨獸 + 極光鰭 + 冰晶皇冠
// ======================================================================
let _curtain;
function curtainTex() {
  if (!_curtain) {
    _curtain = canvasTex(128, (x, s) => {
      const gr = x.createLinearGradient(0, 0, s, 0);
      gr.addColorStop(0, '#20ffb0');
      gr.addColorStop(0.35, '#22d4ff');
      gr.addColorStop(0.7, '#8a5bff');
      gr.addColorStop(1, '#ff4ad8');
      x.fillStyle = gr;
      x.fillRect(0, 0, s, s);
      x.globalCompositeOperation = 'destination-in';
      const v = x.createLinearGradient(0, 0, 0, s);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(0.5, 'rgba(0,0,0,0.55)');
      v.addColorStop(0.88, 'rgba(0,0,0,1)');
      v.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = v;
      x.fillRect(0, 0, s, s);
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 30; i++) {
        x.globalAlpha = 0.2 + hash(i + 4) * 0.45;
        x.fillRect(hash(i + 31) * s, 0, 1 + hash(i + 2) * 4, s);
      }
    });
    _curtain.wrapS = THREE.RepeatWrapping;
  }
  return _curtain;
}
const LEV_N = 11;
const LEV_FIN = [[0, 0], [0.15, 0.55], [0.3, 0.95], [0.55, 1.0], [0.62, 0.7], [0.8, 0.45], [1.0, 0.0]];
const LEV_WING = [[0, 0.12], [0.35, 0.22], [0.75, 0.2], [1.1, 0.05], [1.3, -0.15], [1.05, -0.2], [0.95, -0.42], [0.7, -0.38], [0.55, -0.6], [0.3, -0.45], [0, -0.25]];
const LEV_FLUKE = [[0, 0.05], [0.35, 0.12], [0.75, 0.38], [0.95, 0.45], [0.8, 0.1], [0.95, -0.25], [0.6, -0.12], [0.3, -0.06], [0, -0.04]];
function solsticeLeviathan() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(2.1);
  const root = ap(sc, 0, 1.05, -0.4);
  const { map: hm, emi: he } = starHideTex();
  const HIDE = M_('levHide', () => new THREE.MeshStandardMaterial({ map: hm, emissive: 0xbfe6ff, emissiveMap: he, emissiveIntensity: 1.2, roughness: 0.35, metalness: 0.35 }));
  const BELLY = met(0xcfd8ee, { roughness: 0.25, metalness: 0.7 });
  const GOLD = met(0xe6b850, { roughness: 0.22 });
  const ICE = std(0xd8f6ff, { emissive: 0x7fe0ff, emissiveIntensity: 1.1, roughness: 0.05, transparent: true, opacity: 0.92, flatShading: true });
  const line = glowOwn(0x5ff0ff, 2.2);
  const finT = auroraFinTex();
  const FIN = new THREE.MeshStandardMaterial({ map: finT, emissive: 0xffffff, emissiveMap: finT, emissiveIntensity: 1.1, roughness: 0.3, transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide });
  const segs = [];
  let par = root;
  const step = 0.27;
  const radius = (i) => 0.27 * (i < 3 ? 1 - i * 0.02 : 1 - Math.pow((i - 2) / (LEV_N - 2), 1.3) * 0.8);
  for (let i = 0; i < LEV_N; i++) {
    const p = ap(par, 0, 0, i ? step : 0);
    const r = radius(i);
    mesh(p, lump('levSeg2', { sx: 1, sy: 0.92, sz: 1.3, amp: 0.03, detail: 2 }), HIDE).scale.set(r, r, Math.max(r, 0.2));
    // 肚甲（金屬片）
    const b = mesh(p, plateGeo('levBelly', [[-0.7, 0.5], [0.7, 0.5], [0.55, -0.6], [0, -0.75], [-0.55, -0.6]], 0.15, 0.05), BELLY, 0, -r * 0.82, 0.02);
    b.rotation.x = -PI / 2;
    b.scale.set(r * 0.9, r * 1.05, r * 0.5);
    // 兩邊發光線
    for (const s of [-1, 1]) {
      const l = horn(p, 'levLine', [[0, 0, -0.5], [0, 0, 0], [0, 0, 0.5]], 0.05, line, 0.05, 4);
      l.position.set(s * r * 0.9, -r * 0.18, 0);
      l.scale.setScalar(r);
    }
    // 背鰭（極光）
    if (i > 0 && i < LEV_N - 1) {
      const f = mesh(p, curvePlateGeo('levFin', LEV_FIN, 0.01, 0), FIN, 0, r * 0.85, -r * 0.4);
      f.rotation.y = -PI / 2;
      f.scale.set(r * 2.4, r * (i < 4 ? 2.2 : 1.7), 1);
      f.userData.keep = true;
    }
    if (i % 2 === 1 && i < 8) for (const s of [-1, 1]) {
      const c = mesh(p, lump('levSpk', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), ICE, s * r * 0.45, r * 0.75, 0.0);
      c.scale.set(r * 0.5, r * 0.75, r * 0.5);
      c.rotation.set(1.0, 0, -s * 0.6);
    }
    segs.push(p);
    par = p;
  }
  // 胸鰭（大極光翼）+ 後細鰭
  const wing = (p, s, len, y, z) => {
    const w = ap(p, s * 0.2, y, z);
    w.rotation.order = 'ZYX';
    const a = pivot(w);
    a.rotation.set(0, s > 0 ? 0 : PI, 0);
    const f = mesh(a, curvePlateGeo('levWing', LEV_WING, 0.01, 0), FIN);
    f.rotation.x = -PI / 2;
    f.scale.set(len, len, 1);
    f.userData.keep = true;
    horn(w, 'levWBone' + s + len, [[0, 0, -0.02], [s * len * 0.4, 0.04, -len * 0.18], [s * len * 0.95, 0, -len * 0.06], [s * len * 1.28, -0.02, len * 0.14]], 0.04 * len + 0.01, GOLD, 0.005, 6);
    return w;
  };
  const wings = [wing(segs[1], -1, 1.2, -0.1, 0), wing(segs[1], 1, 1.2, -0.1, 0), wing(segs[6], -1, 0.45, -0.04, 0), wing(segs[6], 1, 0.45, -0.04, 0)];
  // 尾鰭
  const fluke = ap(segs[LEV_N - 1], 0, 0, 0.08);
  for (const s of [-1, 1]) {
    const a = pivot(fluke);
    a.rotation.set(0, -PI / 2, 0);
    const f = mesh(a, curvePlateGeo('levFluke', LEV_FLUKE, 0.01, 0), FIN);
    f.rotation.set(-PI / 2, 0, 0);
    f.scale.set(0.85, 0.85 * s, 1);
    f.userData.keep = true;
    horn(fluke, 'levFB' + s, [[0, 0, 0], [s * 0.25, 0, 0.3], [s * 0.4, 0, 0.75]], 0.03, GOLD, 0.004, 5);
  }
  // 頭：長頭 + 長下巴 + 冰晶皇冠 + 金額飾
  const neck = ap(root, 0, 0, -0.15);
  mesh(neck, lump('levSeg', { sx: 1, sy: 0.92, sz: 1.3, amp: 0.03, detail: 2 }), HIDE).scale.setScalar(0.25);
  const head = ap(neck, 0, 0.03, -0.2);
  head.scale.setScalar(1.25);
  mesh(head, lump('levHead', { sx: 0.2, sy: 0.14, sz: 0.4, seed: 3, amp: 0.04, detail: 3, shape: (v) => { const f = 1 - Math.max(0, -v.z - 0.05) * 1.3; v.x *= f; if (v.y > 0) v.y *= 0.7 + f * 0.3; } }), HIDE, 0, 0.02, -0.22);
  mesh(head, plateGeo('levBrowPlate', [[-0.13, 0.15], [0.13, 0.15], [0.09, -0.05], [0.025, -0.28], [-0.025, -0.28], [-0.09, -0.05]], 0.03, 0.01), GOLD, 0, 0.12, -0.15).rotation.x = -PI / 2 + 0.12;
  const jaw = ap(head, 0, -0.07, -0.02);
  mesh(jaw, lump('levJaw', { sx: 0.15, sy: 0.05, sz: 0.34, seed: 5, amp: 0.04, detail: 2, shape: (v) => { v.x *= 1 - Math.max(0, -v.z) * 1.4; } }), BELLY, 0, -0.02, -0.2);
  mesh(jaw, lump('levTongue', { sx: 0.1, sy: 0.02, sz: 0.25, amp: 0, detail: 1 }), line, 0, 0.025, -0.2);
  horn(head, 'levMouth', [[-0.15, -0.06, 0.0], [-0.1, -0.07, -0.3], [0, -0.07, -0.52], [0.1, -0.07, -0.3], [0.15, -0.06, 0.0]], 0.01, line, 0.01, 4);
  const { eyes, mat: eyeM } = slitEyes(head, 0.13, 0.06, -0.3, 0.075, 0.02, 0xfff3c0, { slant: 0.3, turn: 0.95, k: 4, brow: GOLD, browW: 1.3 });
  // 冰晶皇冠：兩支長角 + 一排細晶
  for (const s of [-1, 1]) {
    horn(head, 'levHorn' + s, [[s * 0.1, 0.12, -0.12], [s * 0.18, 0.22, 0.02], [s * 0.22, 0.3, 0.25], [s * 0.2, 0.34, 0.5]], 0.05, ICE, 0.004, 7);
    torus(head, 0.05, 0.012, GOLD, s * 0.11, 0.13, -0.1).rotation.set(PI / 2 - 0.5, 0, s * 0.4);
  }
  for (let i = 0; i < 5; i++) {
    const s = i - 2;
    const c = mesh(head, lump('levSpk', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), ICE, s * 0.045, 0.17 - Math.abs(s) * 0.015, -0.02 + Math.abs(s) * 0.02);
    c.scale.set(0.06, 0.16 - Math.abs(s) * 0.03, 0.06);
    c.rotation.set(-0.7, 0, -s * 0.25);
  }
  // 觸鬚（發光，向後飄）
  const whisk = [-1, 1].map((s) => {
    const w = ap(head, s * 0.09, -0.04, -0.45);
    horn(w, 'levWhisk' + s, [[0, 0, 0], [s * 0.15, -0.05, 0.15], [s * 0.25, 0.02, 0.45], [s * 0.3, -0.06, 0.8]], 0.018, line, 0.003, 5);
    return w;
  });
  // 特效：極光簾（兩條）、星塵、星爆、光環
  const CUR = new THREE.MeshBasicMaterial({ map: curtainTex(), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const curtains = [0, 1].map((i) => {
    const c = new THREE.Mesh(geo('levCurtain', () => new THREE.CylinderGeometry(1.15, 1.15, 0.6, 40, 1, true, 0, PI * 0.7)), CUR);
    c.position.set(0, 0.55 + i * 0.15, 0.9);
    c.userData.keep = true;
    root.add(c);
    return c;
  });
  const dust = orbitDots(root, 26, { color: 0xdff4ff, size: 0.08, r: 1.6, h: 0.35, y0: 0, speed: 0.35 });
  dust.pts.position.z = 0.9;
  const starBurst = burst(head, 40, { colors: [0xffffff, 0xfff3c0, 0x5ff0ff, 0xd04aff, 0x20ffb0], size: 0.16, reach: 2.4, dir: [0, 0.4, -1], spread: 1.6 });
  const ring = shockRing(g, 0x7ff0ff);
  glowRing(g, 2.2, 0x5fd8ff, 0.22);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const spd = moving ? 3.2 : 1.6;
    const amp = moving ? 0.1 : 0.06;
    let arch = 0, roar = 0;
    if (k >= 0) {
      arch = ramp(k, 0.0, 0.35) * (1 - ramp(k, 0.8, 1));
      roar = bump(k, 0.35, 0.85);
    }
    root.position.set(0, 1.05 + Math.sin(t * 1.1) * 0.06 + arch * 0.25, -0.4);
    root.rotation.set(arch * 0.3, 0, Math.sin(t * 0.7) * 0.04);
    segs.forEach((p, i) => {
      if (!i) return;
      p.rotation.set(Math.sin(t * spd - i * 0.6) * amp - arch * 0.06, Math.sin(t * spd * 0.5 - i * 0.5) * amp * 0.6, 0);
    });
    neck.rotation.set(arch * 0.25 + Math.sin(t * spd + 0.6) * amp * 0.5, Math.sin(t * 0.5) * 0.15 * (1 - moving), 0);
    head.rotation.set(arch * 0.2 - roar * 0.1, 0, 0);
    jaw.rotation.x = 0.06 + roar * 0.5 + Math.sin(t * 0.9) * 0.03;
    const fl = Math.sin(t * spd * 1.2);
    wings.forEach((w, i) => {
      const sd = i % 2 ? 1 : -1;
      const big = i < 2 ? 1 : 0.7;
      w.rotation.set(0, -sd * (0.25 - arch * 0.2), sd * (fl * 0.35 * big + 0.1 + arch * 0.4));
    });
    fluke.rotation.set(Math.sin(t * spd - LEV_N * 0.6) * 0.3, 0, 0);
    whisk.forEach((w, i) => w.rotation.set(Math.sin(t * 2 + i) * 0.2, Math.sin(t * 1.5 + i * 2) * 0.25, 0));
    curtains.forEach((c, i) => {
      c.rotation.y = t * (0.25 + i * 0.12) + i * 2;
      c.scale.set(1 + arch * 0.6 + i * 0.15, 1 + arch * 0.8, 1 + arch * 0.6 + i * 0.15);
    });
    CUR.opacity = 0.25 + Math.sin(t * 0.8) * 0.08 + s * 0.55;
    FIN.emissiveIntensity = 1.1 + Math.sin(t * 2) * 0.15 + s * 1.2;
    finT.offset.x = (t * 0.05) % 1;
    HIDE.emissiveIntensity = 1.2 + Math.sin(t * 1.7) * 0.2 + s * 1.2;
    line.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.4 + s * 2.5;
    ICE.emissiveIntensity = 1.1 + s * 1.5;
    eyeM.emissiveIntensity = 4 + s * 4;
    dust.update(t, 0.8 + s, 1 + arch * 0.5);
    starBurst.update(k >= 0 ? ramp(k, 0.38, 0.95) : 0, 1);
    ring(bump(k, 0.38, 0.95), 0.6 + (k >= 0 ? ramp(k, 0.38, 0.95) : 0) * 3);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'fly', gait: 'float', dur: 4 });
}

export const CRATE_MODELS = {
  'Coalback Toad': coalbackToad,
  'Wreathbound Hawk': wreathboundHawk,
  'Garland Serpent': garlandSerpent,
  'Sleighbreaker Boar': sleighbreakerBoar,
  'Hexbane Wolf': hexbaneWolf,
  'Yuleguard Behemoth': yuleguardBehemoth,
  'Solstice Leviathan': solsticeLeviathan,
};

// ======================================================================
// 👾 遊蕩怪物（唔係寵物）：animate(t, moving 0–1, state)
//   state：'idle'／'walk'／undefined = 遊蕩；'chase' = 追你；'hit' = 被打（彈後 + 閃白）；'dead' = 散開／塌落
//   'windup' = 撲埋嚟之前嘅預警（≈0.7 秒）：縮低／後仰、震、眼 + 咒光由紫變紅紫、腳下紅圈
//     進度 0 → 1：g.userData.windupK（數字就用佢）；冇就由第一格 'windup' 自己計（WINDUP_SECONDS 秒去到 1）
//   每隻自己一份會閃嘅物料（閃白／變紅唔會影響其他隻）
// ======================================================================
export const WINDUP_SECONDS = 0.7;
const HEX_C = new THREE.Color(0xb040ff);
const WARN_C = new THREE.Color(0xff0a30);
const stateOf = (s) => (typeof s === 'string' ? s : s && typeof s === 'object' && typeof s.state === 'string' ? s.state : 'idle');
function windupOf(g, t, st) {
  const ud = g.userData;
  if (st !== 'windup') {
    ud._wu0 = null;
    return 0;
  }
  if (typeof ud.windupK === 'number') return clamp01(ud.windupK);
  if (ud._wu0 == null || t < ud._wu0) ud._wu0 = t;
  return clamp01((t - ud._wu0) / WINDUP_SECONDS);
}
// 閃白（hit）
function flashMats(list, t, on) {
  const f = on ? 0.55 + 0.45 * Math.sin(t * 40) : 0;
  for (const m of list) {
    if (!m.userData.base) m.userData.base = { e: m.emissive.clone(), k: m.emissiveIntensity };
    if (on) {
      m.emissive.setRGB(f, f, f);
      m.emissiveIntensity = 1;
    } else {
      m.emissive.copy(m.userData.base.e);
      m.emissiveIntensity = m.userData.base.k;
    }
  }
}
// 發光物料：紫 → 紅紫（windup），k = 光度
function hexTint(m, base, w, k) {
  m.emissive.copy(base).lerp(WARN_C, w);
  m.color.copy(m.emissive);
  m.emissiveIntensity = k;
}
// 腳下預警紅圈（windup 先見到）
function warnRing(parent, r) {
  const m = new THREE.Mesh(geo('fwWarn', () => new THREE.RingGeometry(0.7, 1, 36)), additive(0xff1030, 0));
  m.rotation.x = -PI / 2;
  m.position.y = 0.04;
  m.scale.setScalar(r);
  m.userData.keep = true;
  m.visible = false;
  parent.add(m);
  return (w, t) => {
    m.visible = w > 0.01;
    m.material.opacity = w * (0.55 + 0.45 * Math.sin(t * 30));
    m.scale.setScalar(r * (1.25 - w * 0.35));
  };
}
const shake = (t, w, a = 0.03) => Math.sin(t * 63) * a * w;

// 🔮 hexBauble：爛咗頂嘅黑紫詛咒聖誕波小鬼（發光裂紋、碎玻璃邊、金線爪手、蜘蛛腳、碎片繞住轉）
function hexBauble() {
  const g = new THREE.Group();
  const root = ap(g);
  const body = ap(root, 0, 0.68, 0);
  const SHELL = crackMat('bauble', { base: '#1c0a28', spot: ['#2c1040', '#0c0414', '#3a1650'], line: '#ff6ae8', n: 12, width: 2, seed: 9 }, 0xd040ff, 1.6, { metalness: 0.65, roughness: 0.16 });
  const CAP = own(0x8a6a2e, { metalness: 0.8, roughness: 0.35 });
  const WIRE = own(0x2a2030, { metalness: 0.75, roughness: 0.3 });
  const GLASS = own(0x3a1050, { metalness: 0.4, roughness: 0.05, emissive: 0x6a1aa0, emissiveIntensity: 0.6, flatShading: true, side: THREE.DoubleSide });
  const core = glowOwn(0xc21aff, 2);
  const mouthM = glowOwn(0xff3ad8, 2.6);
  const R = 0.42;
  // 殼：頂爛咗（開口）+ 入面發光核
  mesh(body, geo('hbShell', () => new THREE.SphereGeometry(R, 26, 18, 0, PI * 2, PI * 0.2, PI * 0.8)), SHELL);
  mesh(body, geo('hbInner', () => new THREE.SphereGeometry(R * 0.97, 18, 12, 0, PI * 2, PI * 0.2, PI * 0.8)), own(0x12041c, { side: THREE.BackSide, emissive: 0x6a10a0, emissiveIntensity: 0.8 }));
  mesh(body, lump('hbCore', { sx: 0.25, sy: 0.25, sz: 0.25, amp: 0.15, detail: 1, flat: true }), core, 0, 0.12, 0);
  // 碎玻璃邊（一圈尖）
  const rimY = R * Math.cos(PI * 0.2), rimR = R * Math.sin(PI * 0.2);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + 0.3;
    const h = 0.05 + rnd(i + 3) * 0.08;
    const c = mesh(body, plateGeo('hbTooth', [[-0.04, 0], [0.04, 0], [0.005, 1]], 0.015, 0.003), GLASS, Math.cos(a) * rimR, rimY - 0.01, Math.sin(a) * rimR);
    c.scale.set(1, h, 1);
    c.rotation.set(0, -a + PI / 2, 0);
    c.rotation.order = 'YXZ';
    c.rotation.x = -0.3;
  }
  // 面：品紅窄眼 + 鋸齒裂口（貼殼面）
  const face = pivot(body, 0, 0, 0);
  const { eyes, mat: eyeM } = slitEyes(face, 0.14, 0.07, -R * 0.93, 0.09, 0.024, 0xff3ad8, { slant: 0.45, turn: 0.35, k: 3.2 });
  const mouth = mesh(face, plateGeo('hbMouth', [[-0.2, 0.03], [-0.14, -0.02], [-0.09, 0.025], [-0.04, -0.03], [0.01, 0.025], [0.06, -0.03], [0.11, 0.02], [0.16, -0.02], [0.2, 0.03], [0.16, -0.07], [0.1, -0.1], [0, -0.115], [-0.1, -0.1], [-0.16, -0.07]], 0.02, 0.004), mouthM, 0, -0.13, -R * 0.88);
  mouth.rotation.x = 0.35;
  // 爛金蓋（斜斜飄喺頂）+ 斷鈎
  const cap = ap(body, 0.05, R + 0.06, 0.02);
  cyl(cap, 0.1, 0.13, 0.1, CAP, 0, 0, 0, 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    cone(cap, 0.022, 0.05 + (i % 3) * 0.03, CAP, Math.cos(a) * 0.12, -0.07, Math.sin(a) * 0.12, 4).rotation.x = PI;
  }
  torus(cap, 0.05, 0.012, CAP, 0, 0.08, 0, PI * 1.3).rotation.set(0, 0.3, 0.4);
  // 金線爪手（兩隻）
  const arms = [-1, 1].map((s) => {
    const a = ap(body, s * R * 0.85, -0.02, -0.08);
    horn(a, 'hbArm' + s, [[0, 0, 0], [s * 0.14, 0.04, -0.05], [s * 0.22, -0.1, -0.12], [s * 0.2, -0.22, -0.2]], 0.022, CAP, 0.012, 6);
    for (const k of [-1, 0, 1]) horn(a, `hbClaw${s}${k}`, [[s * 0.2, -0.22, -0.2], [s * 0.2 + k * 0.04, -0.27, -0.24], [s * 0.2 + k * 0.05, -0.33, -0.22]], 0.011, WIRE, 0.002, 4);
    return a;
  });
  // 蜘蛛腳（四隻）
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(body, sx * 0.24, -0.28, sz * 0.15);
    horn(l, 'hbLeg' + sx, [[0, 0, 0], [sx * 0.16, 0.07, 0], [sx * 0.3, -0.12, 0], [sx * 0.34, -0.4, 0]], 0.034, WIRE, 0.01, 6);
    torus(l, 0.035, 0.01, CAP, sx * 0.17, 0.07, 0).rotation.y = PI / 2;
    return { l, sx, sz };
  });
  // 繞住轉嘅碎玻璃 + 咒文光點
  const orbit = ap(body);
  const shards = [0, 1, 2].map((i) => {
    const a = (i / 3) * PI * 2;
    const m = mesh(orbit, plateGeo('hbShard', [[-0.06, 0], [0.07, 0.02], [0.01, 0.16]], 0.015, 0.004), GLASS, Math.cos(a) * 0.62, 0.15 - i * 0.12, Math.sin(a) * 0.62);
    m.rotation.set(i, i * 2, 0.5);
    return m;
  });
  const runes = orbitDots(body, 14, { color: 0xd040ff, size: 0.09, r: 0.62, h: 0.12, speed: 1.2 });
  const warn = warnRing(g, 0.9);
  const pop = burst(body, 26, { colors: [0xd040ff, 0xff3ad8, 0x40104a], size: 0.14, reach: 1.2, dir: [0, 1, 0], spread: 2, gravity: 0.8 });
  bakeAll(g);
  const mats = [SHELL, CAP, WIRE];
  const blinkOff = Math.random() * 3;
  let deadT0 = null;
  g.userData.height = 1.3;
  g.userData.animate = (t, moving = 0, state) => {
    const st = stateOf(state);
    const w = windupOf(g, t, st);
    const chase = st === 'chase' ? 1 : 0;
    const mv = Math.max(moving, chase) * (1 - w);
    const dead = st === 'dead';
    const hit = st === 'hit';
    if (!dead) deadT0 = null;
    const sp2 = 6 + chase * 10;
    body.position.set(shake(t, w), 0.68 + Math.abs(Math.sin(t * sp2)) * 0.04 * mv + Math.sin(t * 2) * 0.02 - w * 0.2, 0);
    body.rotation.set(-0.3 * chase + Math.sin(t * sp2) * 0.04 * mv + w * 0.45, Math.sin(t * 0.8) * 0.2 * (1 - mv) * (1 - w), Math.sin(t * sp2 * 0.5) * 0.08 * mv + shake(t + 1, w, 0.06));
    body.scale.setScalar(1 + w * 0.08);
    cap.position.set(0.05, R + 0.06 + Math.sin(t * 3) * 0.02 + w * 0.08, 0.02);
    cap.rotation.set(0.25 + Math.sin(t * 2) * 0.1, t * 0.5, 0.3);
    legs.forEach(({ l, sx, sz }, i) => {
      const ph = t * sp2 * 1.4 + i * PI * 0.5;
      l.rotation.set(Math.sin(ph) * 0.4 * mv * -sz, sx * (sz < 0 ? -0.5 : 0.5) + Math.cos(ph) * 0.25 * mv, Math.max(0, Math.sin(ph)) * 0.35 * mv * -sx - sx * w * 0.5);
    });
    arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      a.rotation.set(Math.sin(t * sp2 + i * PI) * 0.4 * mv - w * 1.6 - chase * 0.6, 0, s * (Math.sin(t * 1.3 + i) * 0.1 - w * 0.5));
    });
    orbit.rotation.set(0.3, t * (1.2 + chase * 3 + w * 8), 0);
    orbit.scale.setScalar(1 + w * 0.4);
    let glow = 1 + chase * 0.5 + Math.sin(t * 5) * 0.15 + w * 1.5;
    if (hit) {
      body.rotation.x += 0.5;
      body.position.z += 0.15;
      body.position.y += 0.06;
    }
    let popK = 0;
    if (dead) {
      if (deadT0 == null) deadT0 = t;
      const d = clamp01((t - deadT0) / 0.5);
      popK = clamp01((t - deadT0) / 0.9);
      body.position.set(0, lerp(0.68, 0.22, d), 0);
      body.rotation.set(0.2, 0, d * 1.3);
      body.scale.set(1, 1 - d * 0.35, 1);
      cap.position.set(0.4, -0.15, -0.3);
      cap.rotation.set(1.3, 0, 0.7);
      legs.forEach(({ l, sx }) => l.rotation.set(0, 0, sx * 1.1));
      arms.forEach((a) => a.rotation.set(0.8, 0, 0));
      orbit.rotation.set(0, 0, 0);
      glow = 0.12;
    }
    hexTint(eyeM, HEX_C.clone().lerp(new THREE.Color(0xff3ad8), 0.6), w, (dead ? 0.2 : 3.2) * (1 + w));
    hexTint(mouthM, new THREE.Color(0xff3ad8), w, (dead ? 0.2 : 2.6) * (1 + w));
    hexTint(core, HEX_C, w, 2 * glow);
    runes.update(t, dead ? 0 : 0.7 + w, 1 + w * 0.3);
    runes.mat.color.copy(HEX_C).lerp(WARN_C, w);
    warn(w, t);
    pop.update(popK, dead ? 1 : 0);
    flashMats(mats, t, hit);
    if (!hit) {
      SHELL.emissive.copy(HEX_C).lerp(WARN_C, w);
      SHELL.emissiveIntensity = (dead ? 0.1 : 1.6 * glow) * (1 + w * 0.5);
    }
    if (!dead) blink(eyes, t, blinkOff);
  };
  g.userData.animate(0, 0);
  return g;
}

// 💡 snarlLight：一嚿打結嘅黑電線 + 一粒粒詛咒燈泡 + 籠住嘅大燈泡眼 + 六條電線腳（腳尖燈泡）
function bulbGeo() {
  return latheY('slBulb', [[0.001, -0.5], [0.35, -0.4], [0.5, -0.05], [0.42, 0.3], [0.2, 0.5], [0.001, 0.55]], { seg: 10 });
}
function snarlLight() {
  const g = new THREE.Group();
  const root = ap(g);
  const body = ap(root, 0, 0.78, 0);
  const CABLE = own(0x141816, { roughness: 0.4, metalness: 0.25 });
  const SOCK = own(0x3a3a34, { metalness: 0.8, roughness: 0.35 });
  const bulbCols = [0xb040ff, 0xff7a20, 0xff2a50, 0xb040ff];
  const bulbMats = bulbCols.map((c) => glowOwn(c, 2.2, { roughness: 0.1 }));
  const eyeM = glowOwn(0xff2a80, 3);
  const knot = (p, q, R, r) => geo(`slKnot${p}${q}${R}`, () => new THREE.TorusKnotGeometry(R, r, 110, 6, p, q));
  mesh(body, knot(2, 3, 0.25, 0.034), CABLE).rotation.set(0.4, 0, 0.2);
  mesh(body, knot(3, 5, 0.22, 0.026), CABLE).rotation.set(1.2, 0.6, 0);
  mesh(body, knot(2, 5, 0.18, 0.024), CABLE).rotation.set(-0.5, 1.4, 0.8);
  mesh(body, lump('slCore', { sx: 0.17, sy: 0.17, sz: 0.17, amp: 0.1, detail: 1 }), own(0x0a0a0c, { emissive: 0x4a1070, emissiveIntensity: 0.8 }));
  // 燈泡（插喺電線度，向外）
  const bulbs = [];
  for (let i = 0; i < 10; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 10);
    const th = i * 2.4;
    const n = new THREE.Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
    if (n.z < -0.6 && Math.abs(n.y) < 0.5) continue;
    const p = pivot(body, n.x * 0.27, n.y * 0.27, n.z * 0.27);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    cyl(p, 0.025, 0.03, 0.05, SOCK, 0, 0.02, 0, 6);
    const b = mesh(p, bulbGeo(), bulbMats[i % 4], 0, 0.09, 0);
    b.scale.setScalar(0.11);
    bulbs.push(b);
  }
  // 大燈泡眼（鐵籠 + 直瞳）
  const eye = ap(body, 0, 0.02, -0.3);
  const eb = mesh(eye, bulbGeo(), eyeM);
  eb.rotation.x = -PI / 2;
  eb.scale.setScalar(0.24);
  mesh(eye, plateGeo('slPupil', [[-0.012, -0.07], [0.012, -0.07], [0.02, 0], [0.012, 0.07], [-0.012, 0.07], [-0.02, 0]], 0.01, 0.003), std(0x050205), 0, 0, -0.12);
  for (let i = 0; i < 4; i++) {
    const c = torus(eye, 0.105, 0.007, SOCK, 0, 0, -0.03, PI);
    c.rotation.set(0, PI / 2, (i / 4) * PI);
  }
  cyl(eye, 0.06, 0.07, 0.06, SOCK, 0, 0, 0.11, 8).rotation.x = PI / 2;
  // 電線腳（六條，彎彎落地，腳尖燈泡）
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + PI / 6;
    const l = ap(body, Math.cos(a) * 0.15, -0.1, Math.sin(a) * 0.15);
    l.rotation.y = -a;
    horn(l, 'slLeg', [[0, 0, 0], [0.22, 0.12, 0], [0.42, 0.0, 0], [0.52, -0.38, 0], [0.56, -0.66, 0]], 0.022, CABLE, 0.018, 6);
    cyl(l, 0.026, 0.03, 0.05, SOCK, 0.56, -0.66, 0, 6);
    const tip = mesh(l, bulbGeo(), bulbMats[(i + 1) % 4], 0.56, -0.71, 0);
    tip.rotation.x = PI;
    tip.scale.setScalar(0.06);
    legs.push({ l, a, i });
  }
  // 電火花
  const sparks = burst(body, 22, { colors: [0xffe080, 0xb040ff, 0xffffff], size: 0.1, reach: 0.6, dir: [0, 1, 0], spread: 3 });
  const pop = burst(body, 28, { colors: [0xb040ff, 0xff7a20, 0xffffff], size: 0.14, reach: 1.3, dir: [0, 1, 0], spread: 2, gravity: 0.9 });
  const warn = warnRing(g, 1.0);
  bakeAll(g);
  const mats = [CABLE, SOCK];
  let deadT0 = null;
  g.userData.height = 1.25;
  g.userData.animate = (t, moving = 0, state) => {
    const st = stateOf(state);
    const w = windupOf(g, t, st);
    const chase = st === 'chase' ? 1 : 0;
    const mv = Math.max(moving, chase) * (1 - w);
    const dead = st === 'dead';
    const hit = st === 'hit';
    if (!dead) deadT0 = null;
    const sp2 = 7 + chase * 9;
    body.position.set(shake(t, w), 0.78 + Math.sin(t * sp2 * 2) * 0.02 * mv + Math.sin(t * 1.7) * 0.02 + w * 0.22, 0);
    body.rotation.set(-0.15 * chase + w * 0.55, Math.sin(t * 0.6) * 0.25 * (1 - mv) * (1 - w), Math.sin(t * sp2) * 0.05 * mv + shake(t + 2, w, 0.07));
    legs.forEach(({ l, a, i }) => {
      const ph = t * sp2 + i * (PI / 3) * 2;
      const front = Math.sin(a) < -0.2 ? 1 : 0;
      l.rotation.set(0, -a + Math.sin(ph) * 0.3 * mv, Math.max(0, Math.sin(ph)) * 0.4 * mv + w * (front ? 0.9 : -0.35) + (1 - mv) * Math.sin(t * 1.5 + i) * 0.05);
    });
    eye.rotation.set(Math.sin(t * 0.9) * 0.15 * (1 - w) - w * 0.4, Math.sin(t * 0.7) * 0.3 * (1 - mv) * (1 - w), 0);
    eye.scale.setScalar(1 + w * 0.25 + chase * 0.08);
    let glow = 1 + chase * 0.4;
    if (hit) {
      body.rotation.x += 0.5;
      body.position.z += 0.15;
    }
    let popK = 0;
    if (dead) {
      if (deadT0 == null) deadT0 = t;
      const d = clamp01((t - deadT0) / 0.5);
      popK = clamp01((t - deadT0) / 0.9);
      body.position.set(0, lerp(0.78, 0.2, d), 0);
      body.rotation.set(0.3 * d, 0, 0.4 * d);
      legs.forEach(({ l, a }) => l.rotation.set(0, -a, -0.75 * d));
      eye.rotation.set(0.6, 0, 0);
      glow = 0;
    }
    bulbMats.forEach((m, j) => {
      const fl = Math.sin(t * (13 + j * 3)) > -0.6 ? 1 : 0.2;
      const blinkW = Math.sin(t * 25 + j) > 0 ? 1 : 0.3;
      hexTint(m, new THREE.Color(bulbCols[j]), w, dead ? 0.05 : (2.2 * fl * glow) * (1 + w * 1.5) * (w > 0 ? blinkW : 1));
    });
    hexTint(eyeM, new THREE.Color(0xff2a80), w * 0.6, dead ? 0.1 : 3 * (1 + w * 1.2) * glow + Math.sin(t * 4) * 0.4);
    sparks.update(dead ? 0 : (t * (1.5 + w * 4)) % 1, dead ? 0 : 0.2 + chase * 0.4 + w);
    pop.update(popK, dead ? 1 : 0);
    warn(w, t);
    flashMats(mats, t, hit);
  };
  g.userData.animate(0, 0);
  return g;
}

// ❄️ snowgrump：污糟雪壯漢：駝背、長手（冰拳）、煤牙、紫色咒紋眼、背脊冰柱、插住煤同樹枝
function snowgrump() {
  const g = new THREE.Group();
  const root = ap(g);
  const snowT = dirtySnowTex();
  const SNOW = own(0xcfd0d8, { map: snowT, roughness: 0.95 });
  const COAL = own(0x0c0b0c, { roughness: 0.3, metalness: 0.35, flatShading: true });
  const ICE = own(0xbfe8ff, { emissive: 0x6a50ff, emissiveIntensity: 0.4, roughness: 0.08, transparent: true, opacity: 0.9, flatShading: true });
  const TWIG = own(0x3a2618, { roughness: 0.9 });
  const rune = glowOwn(0xb040ff, 2.2);
  // 腳（粗短）
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.24, 0.42, 0.05);
    mesh(l, lump('sgLeg', { sx: 0.17, sy: 0.24, sz: 0.18, seed: 3, amp: 0.15 }), SNOW, 0, -0.18, 0);
    mesh(l, lump('sgFoot', { sx: 0.17, sy: 0.08, sz: 0.22, seed: 5, amp: 0.15 }), SNOW, 0, -0.36, -0.05);
    return l;
  });
  // 身：駝背大嚿
  const torso = ap(root, 0, 0.5, 0.05);
  mesh(torso, lump('sgTorso', { sx: 0.42, sy: 0.5, sz: 0.36, seed: 7, amp: 0.14, detail: 3, shape: (v) => { if (v.y > 0) { v.x *= 1 + v.y * 1.3; v.z += v.y * 0.5; } else v.x *= 1 + v.y * 0.5; } }), SNOW, 0, 0.42, 0);
  // 心口咒紋（發光紫）
  const rp = pivot(torso, 0, 0.45, -0.37);
  rp.rotation.x = -0.25;
  for (const [pts, x, y, rz] of [
    [[[-0.02, 0], [0.02, 0], [0.015, 0.22], [-0.015, 0.22]], 0, -0.1, 0],
    [[[-0.015, 0], [0.015, 0], [0.012, 0.13], [-0.012, 0.13]], -0.06, 0.02, 0.9],
    [[[-0.015, 0], [0.015, 0], [0.012, 0.13], [-0.012, 0.13]], 0.06, 0.02, -0.9],
    [[[-0.012, 0], [0.012, 0], [0.01, 0.09], [-0.01, 0.09]], -0.05, -0.1, -0.7],
    [[[-0.012, 0], [0.012, 0], [0.01, 0.09], [-0.01, 0.09]], 0.05, -0.1, 0.7],
  ]) mesh(rp, plateGeo('sgRune' + pts[2][1], pts, 0.03, 0.005), rune, x, y, 0).rotation.z = rz;
  // 插住嘅煤 + 樹枝 + 背脊冰柱
  for (const [x, y, z, r] of [[-0.42, 0.8, 0.05, 0.07], [0.45, 0.75, 0.1, 0.06], [-0.2, 0.85, 0.28, 0.06], [0.22, 0.88, 0.3, 0.055], [0.0, 0.7, 0.42, 0.06]]) mesh(torso, lump('sgCoal', { sx: r, sy: r * 0.8, sz: r, amp: 0.2, detail: 0, flat: true }), COAL, x, y, z);
  for (const s of [-1, 1]) horn(torso, 'sgTwig' + s, [[s * 0.3, 0.7, 0.1], [s * 0.45, 0.85, 0.15], [s * 0.5, 1.0, 0.1], [s * 0.6, 1.05, 0.2]], 0.025, TWIG, 0.006, 5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 4 - 0.5) * 1.6;
    const c = mesh(torso, lump('sgIcicle', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), ICE, Math.sin(a) * 0.3, 0.82 - Math.abs(a) * 0.1, 0.3);
    c.scale.set(0.07, 0.2 - Math.abs(a) * 0.04, 0.07);
    c.rotation.set(-0.7, 0, -a * 0.5);
  }
  // 頭：陷落喺膊頭前面
  const head = ap(torso, 0, 0.66, -0.4);
  mesh(head, lump('sgHead', { sx: 0.25, sy: 0.2, sz: 0.22, seed: 11, amp: 0.13, detail: 2 }), SNOW);
  mesh(head, lump('sgBrow', { sx: 0.27, sy: 0.06, sz: 0.1, seed: 2, amp: 0.25, detail: 1, flat: true, shape: (v) => { v.y -= Math.abs(v.x) * -0.4; } }), ICE, 0, 0.08, -0.15);
  for (const s of [-1, 1]) {
    const c = mesh(head, lump('sgIcicle', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), ICE, s * 0.17, 0.13, -0.1);
    c.scale.set(0.05, 0.12, 0.05);
    c.rotation.set(-0.5, 0, -s * 0.7);
  }
  const { eyes, mat: eyeM } = slitEyes(head, 0.095, 0.03, -0.2, 0.08, 0.022, 0xb040ff, { slant: 0.5, turn: 0.4, k: 4 });
  // 口：黑口 + 煤牙
  mesh(head, lump('sgMaw', { sx: 0.16, sy: 0.08, sz: 0.08, amp: 0.1, detail: 1 }), own(0x120814, { emissive: 0x3a0a50, emissiveIntensity: 0.8 }), 0, -0.09, -0.16);
  for (let i = 0; i < 5; i++) {
    const c = mesh(head, lump('sgTooth2', { sx: 0.028, sy: 0.045, sz: 0.024, amp: 0.25, detail: 0, flat: true }), COAL, (i - 2) * 0.055, -0.06, -0.21 + Math.abs(i - 2) * 0.015);
    c.rotation.z = (i - 2) * 0.2;
  }
  const jaw = ap(head, 0, -0.12, -0.05);
  mesh(jaw, lump('sgJaw', { sx: 0.19, sy: 0.07, sz: 0.15, seed: 6, amp: 0.15, detail: 1 }), SNOW, 0, -0.03, -0.07);
  for (let i = 0; i < 4; i++) mesh(jaw, lump('sgTooth2', { sx: 0.028, sy: 0.045, sz: 0.024, amp: 0.25, detail: 0, flat: true }), COAL, (i - 1.5) * 0.06, 0.03, -0.19);
  // 長手 + 冰拳
  const arms = [-1, 1].map((s) => {
    const a = ap(torso, s * 0.55, 0.72, 0.0);
    mesh(a, lump('sgShoulder', { sx: 0.22, sy: 0.2, sz: 0.22, seed: 4, amp: 0.15 }), SNOW, 0, 0, 0);
    mesh(a, lump('sgUpper', { sx: 0.14, sy: 0.28, sz: 0.14, seed: 8, amp: 0.15 }), SNOW, s * 0.03, -0.27, 0);
    const el = ap(a, s * 0.04, -0.5, 0);
    mesh(el, lump('sgFore', { sx: 0.16, sy: 0.27, sz: 0.16, seed: 9, amp: 0.15 }), SNOW, 0, -0.2, 0);
    const fist = ap(el, 0, -0.46, 0);
    mesh(fist, lump('sgFist', { sx: 0.19, sy: 0.16, sz: 0.2, seed: 12, amp: 0.22, detail: 1, flat: true }), ICE);
    for (let i = 0; i < 3; i++) {
      const c = mesh(fist, lump('sgIcicle', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), ICE, (i - 1) * 0.07, 0.02, -0.15);
      c.scale.set(0.04, 0.09, 0.04);
      c.rotation.x = -1.4;
    }
    return { a, el, s };
  });
  const puff = burst(root, 30, { colors: [0xffffff, 0xc8ccd2, 0xb040ff], size: 0.18, reach: 1.2, dir: [0, 1, 0], spread: 2, gravity: 1 });
  puff.pts.position.y = 0.6;
  const warn = warnRing(g, 1.2);
  bakeAll(g);
  const mats = [SNOW, COAL, TWIG];
  const blinkOff = Math.random() * 3;
  let deadT0 = null;
  g.userData.height = 1.75;
  g.userData.animate = (t, moving = 0, state) => {
    const st = stateOf(state);
    const w = windupOf(g, t, st);
    const chase = st === 'chase' ? 1 : 0;
    const mv = Math.max(moving, chase) * (1 - w);
    const dead = st === 'dead';
    const hit = st === 'hit';
    if (!dead) deadT0 = null;
    const spd = 5 + chase * 4;
    legs.forEach((l, i) => l.rotation.set(Math.sin(t * spd + i * PI) * 0.5 * mv - w * 0.3, 0, 0));
    root.position.set(shake(t, w, 0.04), Math.abs(Math.sin(t * spd)) * 0.05 * mv - w * 0.08, 0);
    root.rotation.set(0, 0, 0);
    torso.position.set(0, 0.5, 0.05);
    torso.rotation.set(0.3 + chase * 0.25 - w * 0.6 + Math.sin(t * 1.3) * 0.02, Math.sin(t * spd) * 0.1 * mv, Math.sin(t * spd) * 0.06 * mv + shake(t + 3, w, 0.05));
    torso.scale.set(1 + Math.sin(t * 1.6) * 0.015, 1 + Math.sin(t * 1.6) * 0.025, 1);
    head.rotation.set(-chase * 0.15 + w * 0.3, Math.sin(t * 0.6) * 0.25 * (1 - mv) * (1 - w), 0);
    jaw.rotation.x = 0.3 + chase * 0.25 + w * 0.5 + Math.abs(Math.sin(t * 3)) * 0.05;
    arms.forEach(({ a, el, s }, i) => {
      const sw = Math.sin(t * spd + (i ? 0 : PI)) * 0.5 * mv;
      a.rotation.set(sw - chase * 0.5 - w * 2.6, 0, s * (0.15 + Math.sin(t * 1.2 + i) * 0.04 + w * 0.15));
      el.rotation.set(-0.3 - chase * 0.4 - w * 0.6, 0, 0);
    });
    let glow = 1 + chase * 0.4;
    if (hit) {
      torso.rotation.x -= 0.4;
      root.position.z += 0.15;
    }
    let popK = 0;
    if (dead) {
      if (deadT0 == null) deadT0 = t;
      const d = clamp01((t - deadT0) / 0.6);
      popK = clamp01((t - deadT0) / 1);
      torso.position.set(0, lerp(0.5, 0.05, d), 0.05);
      torso.scale.set(1 + d * 0.25, 1 - d * 0.55, 1 + d * 0.25);
      torso.rotation.set(0.3 * d, 0, 0);
      head.rotation.set(0.6 * d, 0, 0.3 * d);
      arms.forEach(({ a, s }) => a.rotation.set(-0.3, 0, s * 1.3 * d));
      legs.forEach((l) => l.rotation.set(0, 0, 0));
      glow = 0;
    }
    hexTint(eyeM, HEX_C, w, dead ? 0.1 : 4 * (1 + w * 1.2) * glow);
    hexTint(rune, HEX_C, w, dead ? 0.05 : (2.2 + Math.sin(t * 3) * 0.4) * (1 + w * 1.5) * glow);
    ICE.emissive.copy(new THREE.Color(0x6a50ff)).lerp(WARN_C, w);
    ICE.emissiveIntensity = dead ? 0.1 : 0.4 + w * 1.2;
    puff.update(popK, dead ? 1 : 0);
    warn(w, t);
    flashMats(mats, t, hit);
    if (!dead) blink(eyes, t, blinkOff);
  };
  g.userData.animate(0, 0);
  return g;
}

export const MONSTER_MODELS = { hexBauble, snarlLight, snowgrump };

// 預覽用：一開始就係 'chase'／'hit'／'dead'／'windup'（預覽工具唔識俾 state；windup 用 windupK = 0.85）
const forceState = (fn, st) => () => {
  const g = fn();
  const a = g.userData.animate;
  if (st === 'windup') g.userData.windupK = 0.85;
  g.userData.animate = (t, m) => (st === 'dead' ? (a(t - 2, 0, st), a(t, 0, st)) : a(t, st === 'chase' ? 1 : m, st));
  return g;
};
export const MONSTER_PREVIEW = {
  hexBaubleChase: forceState(hexBauble, 'chase'),
  hexBaubleWindup: forceState(hexBauble, 'windup'),
  hexBaubleHit: forceState(hexBauble, 'hit'),
  hexBaubleDead: forceState(hexBauble, 'dead'),
  snarlLightChase: forceState(snarlLight, 'chase'),
  snarlLightWindup: forceState(snarlLight, 'windup'),
  snarlLightHit: forceState(snarlLight, 'hit'),
  snarlLightDead: forceState(snarlLight, 'dead'),
  snowgrumpChase: forceState(snowgrump, 'chase'),
  snowgrumpWindup: forceState(snowgrump, 'windup'),
  snowgrumpHit: forceState(snowgrump, 'hit'),
  snowgrumpDead: forceState(snowgrump, 'dead'),
};

// ======================================================================
// 🦡 Old Burrowby：老雪地獾礦工（NPC）：矮壯、黑白面紋、灰鬚、頭燈頭盔、厚手套、膊頭托住鶴嘴鋤、補丁大褸
//    animate(t, talking)：企定呼吸 + 間中用鋤仔篤下膊頭；talking = 揮手講嘢、點頭、口郁
// ======================================================================
export function buildMinerNpc() {
  const g = new THREE.Group();
  const root = ap(g);
  const COAT = material(0x5c4a33, { roughness: 0.95 });
  const COAT2 = material(0x4a3b29, { roughness: 0.95 });
  const PANTS = material(0x3b3b42, { roughness: 0.9 });
  const BOOT = material(0x2b1e16, { roughness: 0.7 });
  const LEATHER = material(0x3a2618, { roughness: 0.7 });
  const STEEL = metal(0x8a9098);
  const BRASS = metal(0xc9a04a);
  const GREY = fluffy(0x8e8e8e), WHITE = fluffy(0xeeeae2), BLACK = fluffy(0x1d1d20), WHISK = fluffy(0xbdbdbd);
  const GLOVE = material(0x6b4226, { roughness: 0.8 });
  const HELM = material(0xa07c34, { metalness: 0.75, roughness: 0.42 });
  const STITCH = material(0xd8cfb0);
  // 腳 + 靴（鋼頭）
  const legs = [-1, 1].map((s) => {
    const l = ap(root, s * 0.15, 0.78, 0);
    mbox(l, 0.22, 0.5, 0.24, PANTS, 0, -0.25, 0, 0.3);
    mbox(l, 0.25, 0.24, 0.34, BOOT, 0, -0.64, -0.04, 0.3);
    mbox(l, 0.255, 0.07, 0.1, STEEL, 0, -0.69, -0.18, 0.35);
    mbox(l, 0.27, 0.05, 0.36, material(0x141110), 0, -0.755, -0.04, 0.2);
    return l;
  });
  // 身：補丁大褸 + 皮帶 + 袋
  const torso = ap(root, 0, 0.78, 0);
  mesh(torso, lump('bbCoat', { sx: 0.33, sy: 0.37, sz: 0.24, seed: 2, amp: 0.05, detail: 2, shape: (v) => { if (v.y < 0) { v.x *= 1 - v.y * 0.4; v.z *= 1 - v.y * 0.3; } if (v.y > 0.2) v.z += (v.y - 0.2) * 0.25; } }), COAT, 0, 0.36, 0);
  bl(torso, 0.27, 0.25, 0.14, COAT, 0, 0.24, -0.17);
  mbox(torso, 0.66, 0.24, 0.47, COAT2, 0, 0.0, 0, 0.3); // 褸腳
  mbox(torso, 0.67, 0.08, 0.49, LEATHER, 0, 0.13, 0, 0.3);
  mbox(torso, 0.1, 0.08, 0.03, BRASS, 0, 0.13, -0.33, 0.2);
  mbox(torso, 0.13, 0.14, 0.09, LEATHER, 0.26, 0.04, -0.2, 0.3);
  mbox(torso, 0.11, 0.12, 0.08, LEATHER, -0.29, 0.05, -0.1, 0.3);
  for (let i = 0; i < 3; i++) bl(torso, 0.022, 0.022, 0.015, BRASS, 0.04, 0.55 - i * 0.12, -0.3);
  const patches = [[0x7a3b2a, -0.15, 0.45, 0.14, 0.13, 0.25], [0x3d5a6e, 0.18, 0.28, 0.12, 0.11, -0.2], [0x8a7a4a, -0.2, 0.02, 0.12, 0.1, 0.1]];
  for (const [c, x, y, w, h, rz] of patches) {
    const p = pivot(torso, x, y, -0.235 - (y < 0.1 ? 0.01 : 0) - (y > 0.35 ? 0 : 0.0));
    p.rotation.z = rz;
    mbox(p, w, h, 0.02, material(c, { roughness: 1 }), 0, 0, 0, 0.2);
    for (const k of [-1, 1]) for (let j = 0; j < 3; j++) {
      mbox(p, 0.006, 0.03, 0.012, STITCH, k * w * 0.5, (j - 1) * h * 0.32, -0.006, 0.2);
      mbox(p, 0.03, 0.006, 0.012, STITCH, (j - 1) * w * 0.32, k * h * 0.5, -0.006, 0.2);
    }
  }
  const collar = torus(torso, 0.2, 0.06, GREY, 0, 0.66, -0.02);
  collar.rotation.x = PI / 2;
  collar.scale.set(1.3, 1, 1);
  // 頭：雕出嚟嘅老獾頭（黑底 + 中間白紋 + 灰白鬍鬚頰、濃眉、窄眼、左眼一條疤）
  const head = ap(torso, 0, 0.84, -0.04);
  mesh(head, lump('bbSkull', { sx: 0.17, sy: 0.15, sz: 0.17, seed: 3, amp: 0.05, detail: 2 }), BLACK);
  mesh(head, lump('bbMuzzle', { sx: 0.09, sy: 0.075, sz: 0.14, seed: 4, amp: 0.04, detail: 2, shape: (v) => { v.x *= 1 - Math.max(0, -v.z) * 2.2; v.y -= Math.max(0, -v.z) * 0.15; } }), BLACK, 0, -0.05, -0.16);
  mesh(head, lump('bbStripe', { sx: 0.052, sy: 0.155, sz: 0.19, seed: 5, amp: 0.03, detail: 2 }), WHITE, 0, 0.012, -0.02);
  mesh(head, lump('bbStripe2', { sx: 0.035, sy: 0.07, sz: 0.135, seed: 6, amp: 0.03, detail: 2, shape: (v) => { v.x *= 1 - Math.max(0, -v.z) * 2.2; v.y -= Math.max(0, -v.z) * 0.15; } }), WHITE, 0, -0.04, -0.17);
  for (const s of [-1, 1]) {
    mesh(head, lump('bbCheek', { sx: 0.075, sy: 0.08, sz: 0.1, seed: 7, amp: 0.18, detail: 1, flat: true }), WHISK, s * 0.12, -0.07, -0.06);
    mesh(head, lump('bbEar', { sx: 0.045, sy: 0.04, sz: 0.025, seed: 8, amp: 0.1, detail: 1 }), GREY, s * 0.13, 0.1, 0.06);
  }
  mesh(head, lump('bbBeard', { sx: 0.1, sy: 0.13, sz: 0.07, seed: 9, amp: 0.28, detail: 1, flat: true, shape: (v) => { if (v.y < 0) v.x *= 1 + v.y * 2.5; } }), WHISK, 0, -0.17, -0.12);
  bl(head, 0.035, 0.026, 0.028, glossy(0x111111), 0, -0.06, -0.3);
  const { eyes } = slitEyes(head, 0.075, 0.02, -0.15, 0.04, 0.014, 0xffb84d, { slant: 0.15, turn: 0.4, k: 2, brow: WHISK, browW: 1.8 });
  mesh(head, plateGeo('bbScar', [[-0.008, 0.06], [0.008, 0.06], [0.006, -0.06], [-0.006, -0.06]], 0.01, 0.003), material(0x8a6a66), -0.075, 0.025, -0.162).rotation.z = 0.35;
  whiskers(head, 0.06, -0.07, -0.27, 0.18, 0xbdbdbd);
  const jaw = ap(head, 0, -0.11, -0.14);
  mesh(jaw, lump('bbJaw', { sx: 0.06, sy: 0.022, sz: 0.08, amp: 0.05, detail: 1 }), WHITE, 0, 0, -0.04);
  // 頭盔 + 頭燈（燈光錐）
  const helm = pivot(head, 0, 0.12, 0.0);
  const dome = mesh(helm, geo('xxHelm', () => new THREE.SphereGeometry(0.2, 18, 8, 0, PI * 2, 0, PI / 2)), HELM);
  dome.scale.set(1, 0.75, 1.08);
  cyl(helm, 0.235, 0.245, 0.025, HELM, 0, 0, 0, 20);
  mbox(helm, 0.04, 0.035, 0.36, HELM, 0, 0.13, 0, 0.3);
  const lamp = pivot(helm, 0, 0.08, -0.19);
  cyl(lamp, 0.045, 0.05, 0.07, STEEL, 0, 0, 0, 10).rotation.x = PI / 2;
  cyl(lamp, 0.038, 0.038, 0.01, ownGlow(0xfff1b0, 3), 0, 0, -0.037, 12).rotation.x = PI / 2;
  const beam = cone(lamp, 0.22, 0.78, new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, -0.42, 16);
  beam.rotation.x = PI / 2;
  beam.userData.keep = true;
  beam.castShadow = false;
  // 手：厚手套
  const arms = [-1, 1].map((s) => {
    const a = ap(torso, s * 0.39, 0.6, 0);
    bl(a, 0.11, 0.1, 0.11, COAT, 0, 0, 0);
    mbox(a, 0.17, 0.36, 0.19, COAT, 0, -0.17, 0, 0.35);
    const el = ap(a, 0, -0.34, 0);
    mbox(el, 0.16, 0.24, 0.18, COAT, 0, -0.1, 0, 0.35);
    mbox(el, 0.2, 0.06, 0.22, GREY, 0, -0.22, 0, 0.35);
    const hand = ap(el, 0, -0.33, -0.01);
    mbox(hand, 0.18, 0.16, 0.2, GLOVE, 0, 0, 0, 0.4);
    mbox(hand, 0.06, 0.08, 0.07, GLOVE, -s * 0.09, 0.02, -0.06, 0.4);
    return { a, el, hand };
  });
  // 鶴嘴鋤（右手揸住，托喺膊頭）
  const pick = ap(arms[1].hand, 0, 0, 0);
  const WOOD = material(0x7a5432, { roughness: 0.8 });
  cyl(pick, 0.028, 0.028, 0.95, WOOD, 0, 0, -0.32, 8).rotation.x = PI / 2;
  const IRON = metal(0x5d6570, { roughness: 0.4 });
  taper(pick, [[0, 0.02, -0.78], [0, -0.14, -0.76], [0, -0.3, -0.68], [0, -0.42, -0.56]], 0.045, 0.01, IRON, 12, 6);
  taper(pick, [[0, 0.0, -0.78], [0, 0.14, -0.78], [0, 0.26, -0.73], [0, 0.34, -0.66]], 0.042, 0.012, IRON, 12, 6);
  mbox(pick, 0.08, 0.1, 0.1, IRON, 0, 0.0, -0.78, 0.3);
  const RIME = std(0xbfefff, { emissive: 0x4fc8ff, emissiveIntensity: 1.2, roughness: 0.05, transparent: true, opacity: 0.9, flatShading: true });
  for (let i = 0; i < 3; i++) {
    const c = mesh(pick, lump('bbRime', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), RIME, (i - 1) * 0.03, -0.38 + i * 0.02, -0.6);
    c.scale.set(0.03, 0.06, 0.03);
    c.rotation.set(0.6, 0, (i - 1) * 0.6);
  }
  // 腰間掛住嘅燈籠（暖光）+ 一袋發藍光嘅冰礦
  const lant = ap(torso, -0.3, 0.05, -0.2);
  cyl(lant, 0.05, 0.06, 0.02, BRASS, 0, 0.08, 0, 8);
  cyl(lant, 0.06, 0.05, 0.02, BRASS, 0, -0.07, 0, 8);
  cyl(lant, 0.042, 0.042, 0.12, ownGlow(0xffb050, 2.4), 0, 0, 0, 8);
  for (let i = 0; i < 4; i++) cyl(lant, 0.006, 0.006, 0.14, BRASS, Math.cos(i * PI / 2) * 0.05, 0, Math.sin(i * PI / 2) * 0.05, 4);
  torus(lant, 0.03, 0.006, BRASS, 0, 0.11, 0);
  for (let i = 0; i < 4; i++) {
    const c = mesh(torso, lump('bbRime', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true }), RIME, 0.24 + (i % 2) * 0.04, 0.14 + (i >> 1) * 0.02, -0.2 - i * 0.012);
    c.scale.set(0.03, 0.065, 0.03);
    c.rotation.set(0.2, 0, (i - 1.5) * 0.4);
  }
  bakeAll(g);
  const blinkOff = Math.random() * 3;
  g.userData.height = 1.95;
  g.userData.animate = (t, talking = 0) => {
    lant.rotation.set(Math.sin(t * 1.7) * 0.08, 0, Math.sin(t * 1.3) * 0.12);
    const tk = talking ? 1 : 0;
    const br = Math.sin(t * 1.7);
    torso.scale.set(1 + br * 0.012, 1 + br * 0.018, 1 + br * 0.012);
    torso.rotation.set(0, Math.sin(t * 0.4) * 0.05, 0);
    head.rotation.set(Math.sin(t * 4.2) * 0.06 * tk, Math.sin(t * 0.6) * 0.15 * (1 - tk) + Math.sin(t * 1.3) * 0.12 * tk, Math.sin(t * 0.9) * 0.04);
    jaw.rotation.x = -Math.abs(Math.sin(t * 11)) * 0.35 * tk;
    // 篤鋤仔：每 4.5 秒一下
    const c = (t % 4.5) / 4.5;
    const tap = bump(c, 0.0, 0.08) + bump(c, 0.08, 0.16) * 0.7;
    const R = arms[1];
    R.a.rotation.set(0.35, 0, 0.12);
    R.el.rotation.set(2.05 - tap * 0.35 * (1 - tk), 0, 0);
    R.hand.rotation.set(0.15, 0, 0);
    const L = arms[0];
    L.a.rotation.set(0.05 + Math.sin(t * 1.7) * 0.03 + tk * (0.75 + Math.sin(t * 2.6) * 0.25), 0, -0.08 - tk * (0.25 + Math.sin(t * 1.9) * 0.1));
    L.el.rotation.set(0.15 + tk * (0.9 + Math.sin(t * 3.4) * 0.35), 0, 0);
    L.hand.rotation.set(0, tk * Math.sin(t * 3.4) * 0.4, 0);
    blink(eyes, t, blinkOff);
  };
  g.userData.animate(0, 0);
  return g;
}

// ======================================================================
// 🛗 礦井升降機：開前面嘅鐵籠（約 3×3×3.4 米）+ 平台 + 頂上滑輪架、鋼纜、絞盤齒輪、拉桿
//    userData.setBroken(k)：k = 1 → 火花、吊住嘅斷鏈、紅燈；0 → 綠燈、齒輪轉
// ======================================================================
export function buildMineElevator() {
  const g = new THREE.Group();
  const IRON = metal(0x4c5159, { roughness: 0.5 });
  const IRON2 = metal(0x2f333a, { roughness: 0.55 });
  const RUST = material(0x6e4428, { roughness: 0.9, metalness: 0.3 });
  const CABLE = material(0x1a1a1c, { roughness: 0.5, metalness: 0.5 });
  const hazTex = canvasTex(64, (x, s) => {
    x.fillStyle = '#e2b11e';
    x.fillRect(0, 0, s, s);
    x.fillStyle = '#1b1b1b';
    for (let i = -2; i < 6; i++) {
      x.beginPath();
      x.moveTo(i * 16, s);
      x.lineTo(i * 16 + 8, s);
      x.lineTo(i * 16 + 8 + s, 0);
      x.lineTo(i * 16 + s, 0);
      x.fill();
    }
  });
  hazTex.wrapS = THREE.RepeatWrapping;
  hazTex.repeat.set(6, 1);
  const HAZ = new THREE.MeshStandardMaterial({ map: hazTex, roughness: 0.6 });
  const bx = (w, h, d, m, x, y, z, r = 0.08) => mbox(g, w, h, d, m, x, y, z, r);
  // 平台
  bx(3.3, 0.24, 3.3, IRON2, 0, 0.12, 0, 0.05);
  bx(3.05, 0.03, 3.05, IRON, 0, 0.25, 0, 0.1);
  bx(3.3, 0.1, 0.06, HAZ, 0, 0.18, -1.66, 0.1);
  // 籠：四條柱 + 頂框 + 頂板
  const H = 3.4, top = 0.25 + H;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(0.15, H, 0.15, IRON, sx * 1.5, 0.25 + H / 2, sz * 1.5);
  for (const sz of [-1, 1]) bx(3.15, 0.16, 0.16, IRON, 0, top, sz * 1.5);
  for (const sx of [-1, 1]) bx(0.16, 0.16, 3.15, IRON, sx * 1.5, top, 0);
  bx(3.0, 0.05, 3.0, IRON2, 0, top + 0.05, 0, 0.1);
  bx(3.15, 0.2, 0.08, HAZ, 0, top - 0.2, -1.55, 0.1); // 前面橫樑警告間條
  // 三邊鐵枝 + 橫杆（前面開）
  for (const y of [1.3, 2.5]) {
    bx(3.0, 0.07, 0.07, IRON, 0, y, 1.5);
    for (const sx of [-1, 1]) bx(0.07, 0.07, 3.0, IRON, sx * 1.5, y, 0);
  }
  for (let i = -4; i <= 4; i++) {
    cyl(g, 0.028, 0.028, H - 0.1, IRON, i * 0.33, 0.25 + H / 2, 1.5, 6);
    for (const sx of [-1, 1]) cyl(g, 0.028, 0.028, H - 0.1, IRON, sx * 1.5, 0.25 + H / 2, i * 0.33, 6);
  }
  // 摺埋喺左邊嘅前閘（交叉鐵枝）
  for (let i = 0; i < 4; i++) cyl(g, 0.025, 0.025, H - 0.3, RUST, -1.4 + i * 0.08, 0.25 + H / 2, -1.55, 6);
  for (let i = 0; i < 5; i++) {
    const d = cyl(g, 0.02, 0.02, 0.75, RUST, -1.28, 0.7 + i * 0.6, -1.56, 5);
    d.rotation.z = i % 2 ? 0.6 : -0.6;
  }
  // 籠頂吊纜位
  bx(0.5, 0.2, 0.5, IRON2, 0, top + 0.18, 0.4, 0.15);
  torus(g, 0.12, 0.03, IRON, 0, top + 0.36, 0.4).rotation.y = PI / 2;
  // 滑輪架（後面兩條高柱 + 頂樑 + 斜撐）
  const HF = 6.3;
  for (const sx of [-1, 1]) {
    bx(0.22, HF, 0.22, IRON, sx * 1.3, HF / 2, 1.9);
    const br = bx(0.12, 2.6, 0.12, IRON2, sx * 1.3, 1.25, 2.55);
    br.rotation.x = 0.5;
    const cr = bx(0.1, 2.9, 0.1, IRON2, 0, 1.4 + (sx > 0 ? 3 : 0) * 0.5, 1.9);
    cr.rotation.z = sx * 0.85;
  }
  bx(3.0, 0.26, 0.32, IRON, 0, HF, 1.9);
  for (const sx of [-1, 1]) bx(0.12, 0.12, 1.3, IRON, sx * 0.22, HF + 0.05, 1.25);
  // 滑輪（圍住 x 軸轉）
  const wheel = ap(g, 0, HF + 0.12, 0.85);
  torus(wheel, 0.45, 0.05, IRON).rotation.y = PI / 2;
  for (let i = 0; i < 3; i++) {
    const sp = mbox(wheel, 0.04, 0.9, 0.04, IRON2, 0, 0, 0, 0.2);
    sp.rotation.x = (i / 3) * PI;
  }
  cyl(wheel, 0.08, 0.08, 0.5, IRON2, 0, 0, 0, 10).rotation.z = PI / 2;
  // 鋼纜：滑輪前面垂直落籠頂；後面斜落絞盤
  cyl(g, 0.02, 0.02, HF + 0.12 - (top + 0.36), CABLE, 0, (HF + 0.12 + top + 0.36) / 2, 0.4, 6);
  tube(g, [[0, HF + 0.5, 0.95], [0, HF + 0.3, 1.5], [0, 2.5, 2.6], [0, 1.0, 2.75]], 0.02, CABLE, { seg: 12, radial: 5 });
  // 絞盤 + 齒輪
  const drum = ap(g, 0, 0.85, 2.85);
  cyl(drum, 0.32, 0.32, 1.1, RUST, 0, 0, 0, 16).rotation.z = PI / 2;
  for (const sx of [-1, 1]) cyl(drum, 0.42, 0.42, 0.06, IRON, sx * 0.56, 0, 0, 16).rotation.z = PI / 2;
  for (const sx of [-1, 1]) bx(0.12, 0.9, 0.5, IRON2, sx * 0.72, 0.45, 2.85);
  const g1 = gear(g, 0.5, IRON, 0.85, 0.85, 2.85, { teeth: 14, depth: 0.08, hubMat: IRON2 });
  g1.rotation.y = PI / 2;
  const BRASS = metal(0xd4a640, { roughness: 0.3 });
  const g2 = gear(g, 0.26, BRASS, 0.85, 0.85 + 0.7, 2.85, { teeth: 8, depth: 0.08, hubMat: IRON2 });
  g2.rotation.y = PI / 2;
  // 頂樑前面兩隻大銅齒輪（由前面睇到）
  const g3 = gear(g, 0.55, BRASS, -0.62, HF - 0.7, 1.72, { teeth: 16, depth: 0.1, hubMat: IRON2 });
  const g4 = gear(g, 0.34, BRASS, 0.2, HF - 0.42, 1.72, { teeth: 10, depth: 0.1, hubMat: IRON2 });
  // ❄️ 壞咗 = 齒輪結冰：冰殼、冰柱、霜（壞先見到）
  const FROST = new THREE.MeshStandardMaterial({ color: 0xd8f4ff, emissive: 0x6fc8ff, emissiveIntensity: 0.5, roughness: 0.05, transparent: true, opacity: 0.82, flatShading: true });
  const frost = ap(g);
  for (const [x, y, z, r] of [[-0.62, HF - 0.7, 1.72, 0.62], [0.2, HF - 0.42, 1.72, 0.4], [0.85, 0.85, 2.85, 0.55], [0.85, 1.55, 2.85, 0.32]]) {
    const c = mesh(frost, lump('elFrost', { sx: 1, sy: 1, sz: 0.25, seed: 3, amp: 0.22, detail: 1, flat: true }), FROST, x, y, z);
    c.scale.set(r, r, r);
    if (z > 2) c.rotation.y = PI / 2;
  }
  const icicles = [];
  for (let i = 0; i < 14; i++) {
    const x = -1.5 + (i / 13) * 3;
    const ic = mesh(frost, lump('elIcicle', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true, shape: (v) => { if (v.y > 0) v.y = 0; } }), FROST, x, top - 0.08, -1.5);
    ic.scale.set(0.06, 0.25 + rnd(i) * 0.45, 0.06);
    icicles.push(ic);
  }
  for (let i = 0; i < 6; i++) {
    const ic = mesh(frost, lump('elIcicle', { sx: 0.3, sy: 1, sz: 0.3, amp: 0.05, detail: 0, flat: true, shape: (v) => { if (v.y > 0) v.y = 0; } }), FROST, -1.2 + i * 0.5, HF - 0.14, 1.9);
    ic.scale.set(0.07, 0.3 + rnd(i + 20) * 0.4, 0.07);
  }
  // 拉桿（前面右邊嘅控制箱）
  bx(0.45, 1.0, 0.35, IRON2, 2.15, 0.5, -1.3);
  bx(0.5, 0.06, 0.4, IRON, 2.15, 1.02, -1.3);
  const lever = ap(g, 2.15, 1.05, -1.3);
  cyl(lever, 0.03, 0.03, 0.6, metal(0xa0a6ad), 0, 0.3, 0, 8);
  bl(lever, 0.06, 0.06, 0.06, glossy(0xc81e1e), 0, 0.62, 0);
  bx(0.18, 0.06, 0.06, IRON, 2.15, 1.07, -1.3);
  // 燈（前面頂 + 控制箱）
  const lampM = ownGlow(0x3dff6a, 2.2);
  bx(0.34, 0.24, 0.2, IRON2, 0, top + 0.3, -1.5, 0.2);
  bl(g, 0.16, 0.13, 0.08, lampM, 0, top + 0.3, -1.62);
  for (const sx of [-1, 1]) bl(g, 0.09, 0.09, 0.06, lampM, sx * 1.5, top - 0.25, -1.6);
  bl(g, 0.05, 0.05, 0.04, lampM, 2.15, 0.8, -1.49);
  // 壞咗：吊住嘅斷鏈（左前）
  const chainP = ap(g, -1.15, top - 0.1, -1.45);
  for (let i = 0; i < 8; i++) {
    const l = torus(chainP, 0.06, 0.018, RUST, 0, -i * 0.1, 0);
    l.rotation.y = i % 2 ? PI / 2 : 0;
  }
  bl(chainP, 0.09, 0.07, 0.04, RUST, 0, -0.84, 0);
  const sparks = particles(g, 26, { color: 0xffb030, size: 0.26, r: 0.35, h: 2.6, y0: top + 0.2, z0: 0.4, speed: 0.9, swirl: 2.4, mode: 'fall', opacity: 1 });
  const sparks2 = particles(g, 14, { color: 0xffd060, size: 0.2, r: 0.25, h: 0.9, y0: 0.9, z0: 0, speed: 1.4, swirl: 3, opacity: 1 });
  sparks2.pts.position.set(2.15, 0.2, -1.3);
  bakeAll(g);
  let broken = 0;
  const RED = new THREE.Color(0xff2a1a), GREEN = new THREE.Color(0x3dff6a);
  g.userData.height = HF + 0.6;
  g.userData.setBroken = (k) => {
    broken = Math.max(0, Math.min(1, +k || 0));
  };
  g.userData.animate = (t) => {
    const ok = 1 - broken;
    wheel.rotation.x = ok * t * 0.9 + broken * Math.sin(t * 23) * 0.04;
    drum.rotation.x = ok * -t * 0.9;
    g1.rotation.z = ok * t * 0.6 + broken * Math.sin(t * 17) * 0.05;
    g2.rotation.z = -ok * t * 0.6 * (0.5 / 0.26);
    g3.rotation.z = ok * t * 0.4 + broken * Math.sin(t * 19) * 0.02;
    g4.rotation.z = -ok * t * 0.4 * (0.55 / 0.34) - broken * Math.sin(t * 19) * 0.02;
    frost.visible = broken > 0.01;
    FROST.emissiveIntensity = 0.5 + Math.sin(t * 2) * 0.15;
    lever.rotation.x = lerp(-0.45, 0.5, broken);
    lampM.color.copy(GREEN).lerp(RED, broken);
    lampM.emissive.copy(lampM.color);
    const flick = broken > 0.5 ? (Math.sin(t * 9) > 0 ? 1 : 0.2) * (Math.sin(t * 31) > -0.7 ? 1 : 0.3) : 1;
    lampM.emissiveIntensity = 2.2 * flick;
    chainP.visible = broken > 0.01;
    chainP.rotation.set(Math.sin(t * 1.7) * 0.15, 0, Math.sin(t * 1.3) * 0.12);
    const burst = Math.max(0, Math.sin(t * 2.3)) * Math.max(0, Math.sin(t * 7.1 + 1));
    sparks.update(t, broken * (0.3 + burst));
    sparks2.update(t * 1.3, broken * (0.2 + (1 - burst) * 0.8));
  };
  g.userData.animate(0);
  return g;
}

// 預覽用：壞咗嘅升降機
export const EXTRA_PREVIEW = {
  elevatorBroken: () => {
    const g = buildMineElevator();
    g.userData.setBroken(1);
    return g;
  },
};
