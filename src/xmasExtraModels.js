// 📦 Issue #41（聖誕更新第 2 部分）：Frostway Crate 7 隻寵物 + 3 隻遊蕩怪物 + 礦工 NPC + 礦井升降機
// 🎨 小朋友：「i dont want cute」→ 全部威武款：窄長發光眼 + 眉、盔甲／水晶／金屬細節、發光部分、正常比例（冇大眼、冇面紅、冇笑口）
//   CRATE_MODELS：
//   🐸 Coalback Toad（Common）：煤炭蛤乸，背脊裂縫發紅光；簽名「Ember Puff」：喉嚨谷到發光 → 噴火星
//   🦅 Wreathbound Hawk（Rare，飛）：冬青葉羽毛、紅莓珠、頸上花環；簽名「Holly Dive」：升高 → 收翼俯衝 → 開翼拉返起
//   🐍 Garland Serpent（Epic）：長青花串做嘅蛇、一路有燈泡；簽名「Light Coil」：捲埋企起頭，燈泡追住閃
//   🐗 Sleighbreaker Boar（Legendary）：鐵甲野豬、雪橇刀獠牙、紅色雪橇刀；簽名「Runner Charge」：扒地 → 衝鋒
//   🐺 Hexbane Wolf（Mythic）：白灰狼、爛咗嘅詛咒聖誕波皇冠、冰霜火眼、冰晶鬃毛；簽名「Hexbreak Howl」：坐低狼嚎，皇冠碎片爆開
//   🐻‍❄️ Yuleguard Behemoth（Eternal）：企起身嘅冰熊巨人、金邊盔甲、心口星星核；簽名「Star Slam」：舉高雙拳 → 砸地
//   🐉 Solstice Leviathan（Eternal 里程碑）：天上長身巨獸、極光漸變鰭、水晶皇冠、星星眼；簽名「Aurora Surge」：昂首 + 極光帶
//   MONSTER_MODELS（唔係寵物）：hexBauble（爛咗嘅紫色聖誕波）、snarlLight（電線燈串怪）、snowgrump（污糟雪怪）
//     animate(t, moving 0–1, state 'idle'|'chase'|'hit'|'dead')
//   buildMinerNpc()：🦡 Old Burrowby 老雪地獾礦工；animate(t, talking)
//   buildMineElevator()：礦井鐵籠升降機；userData.setBroken(k)、animate(t)
// 全部面向 -z、腳喺 y = 0；發光用 emissive（冇 PointLight）；唔郁嘅細件 bakeAll() 焊埋
import * as THREE from 'three';
import { pivot, material, slab } from './modelKit.js';
import { blink, sig, sp, bump, jumpK, smooth } from './petKit39.js';
import { metal, gear, shockRing, hash } from './xmasPetsToy.js';
import {
  beast, glare, finish, chain, ap, bakeAll, mbox, bl, cone, cyl, torus, tube, taper, mesh, geo,
  glowMat, ownGlow, fluffy, glossy, ice, particles, glowRing, canvasTex, earCone, whiskers, INK,
} from './xmasPetsHamlet.js';

const PI = Math.PI;
const ramp = (p, a, b) => smooth((p - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;

// ---------- 共用小工具 ----------
const flatMat = (c, extra = {}) => material(c, { flatShading: true, roughness: 0.85, ...extra });
const chunkGeo = () => geo('xxChunk', () => new THREE.DodecahedronGeometry(1, 0));
const crystalGeo = () => geo('xxCrystal', () => new THREE.OctahedronGeometry(1, 0));
// 一嚿煤／石（多面體）
function chunk(p, sx, sy, sz, m, x, y, z, rx = 0, ry = 0) {
  const o = mesh(p, chunkGeo(), m, x, y, z);
  o.scale.set(sx, sy, sz);
  o.rotation.set(rx, ry, 0);
  return o;
}
// 水晶（拉長八面體）
function crystal(p, r, h, m, x, y, z, rx = 0, rz = 0) {
  const o = mesh(p, crystalGeo(), m, x, y, z);
  o.scale.set(r, h, r);
  o.rotation.set(rx, 0, rz);
  return o;
}
// 星形（xy 平面，厚度沿 z）
function starGeo(n, inner, outer, depth) {
  return geo(`xxStar${n}|${inner}|${outer}|${depth}`, () => {
    const s = new THREE.Shape();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * PI * 2 + PI / 2;
      const r = i % 2 ? inner : outer;
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.5, bevelSize: outer * 0.06, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}
// 冬青葉形（尖齒邊）；len = 長、w = 闊；形狀 x = 向外、y = 向前
function hollyPts(len = 1, w = 0.32, teeth = 3) {
  const pts = [[0, 0]];
  const n = teeth * 2;
  for (let i = 1; i <= n; i++) {
    const u = i / (n + 1);
    const r = Math.sin(u * PI) * w * (i % 2 ? 1.25 : 0.78);
    pts.push([u * len, r]);
  }
  pts.push([len, 0]);
  for (let i = n; i >= 1; i--) {
    const u = i / (n + 1);
    const r = Math.sin(u * PI) * w * (i % 2 ? 1.25 : 0.78);
    pts.push([u * len, -r]);
  }
  return pts;
}
const HOLLY_LEAF = hollyPts(1, 0.3, 3);
// 一塊冬青葉（plane flat，由 (0,0,0) 向 +x 伸）
function hollyLeaf(p, len, m, x = 0, y = 0, z = 0, ry = 0, rz = 0) {
  const h = pivot(p, x, y, z);
  h.rotation.set(0, ry, rz);
  const o = slab(h, HOLLY_LEAF, 0.02, 0, { key: 'xxHolly', plane: 'flat', bevel: 0.008, extra: m, smooth: false, bend: (a) => -a * a * 0.12 });
  o.scale.set(len, len, 1);
  return h;
}
// 翼（自己寫：左邊用 scale.x = -1 鏡像，物料要 DoubleSide）
function slabWing(parent, side, x, y, z, len, layers) {
  const p = ap(parent, x, y, z);
  p.rotation.order = 'ZYX';
  const inner = pivot(p);
  inner.scale.x = side;
  for (const L of layers) {
    const w = slab(inner, L.shape, L.depth ?? 0.03, 0, { key: L.key, plane: 'flat', bevel: L.bevel ?? 0.012, extra: L.m, smooth: L.smooth ?? false, bend: (a) => -a * a * 0.1 });
    w.scale.set(len * (L.s ?? 1), len * (L.s ?? 1), 1);
    w.position.set(L.x ?? 0, L.y ?? 0, L.z ?? 0);
  }
  return {
    p,
    inner,
    set(flap, fold, droop = 0) {
      p.rotation.set(0, side * -fold * PI * 0.45, side * (flap * (1 - fold) + droop * fold));
    },
  };
}
// 極光漸變紋理
let _aurora;
function auroraTex() {
  if (!_aurora) {
    _aurora = canvasTex(128, (x, s) => {
      const gr = x.createLinearGradient(0, s, s, 0);
      gr.addColorStop(0, '#2bffb0');
      gr.addColorStop(0.35, '#2ad8ff');
      gr.addColorStop(0.65, '#6a6bff');
      gr.addColorStop(1, '#d14dff');
      x.fillStyle = gr;
      x.fillRect(0, 0, s, s);
      x.globalAlpha = 0.25;
      for (let i = 0; i < 14; i++) {
        x.fillStyle = i % 2 ? '#ffffff' : '#a0fff0';
        x.fillRect(hash(i + 3) * s, 0, 1 + hash(i + 9) * 3, s);
      }
    });
    _aurora.wrapS = _aurora.wrapT = THREE.MirroredRepeatWrapping;
    _aurora.repeat.set(1.6, 1.6);
  }
  return _aurora;
}
function auroraMat(k = 1.3, op = 0.82) {
  const t = auroraTex();
  return new THREE.MeshStandardMaterial({ color: 0xffffff, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k, roughness: 0.3, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false });
}
// 極光帶：橫向漸變 + 上下淡出 + 直紋；幾何 = 波浪形長帶
let _ribbon;
function ribbonTex() {
  if (!_ribbon) {
    _ribbon = canvasTex(128, (x, s) => {
      const gr = x.createLinearGradient(0, 0, s, 0);
      gr.addColorStop(0, '#2bffb0');
      gr.addColorStop(0.4, '#2ad8ff');
      gr.addColorStop(0.7, '#8a5bff');
      gr.addColorStop(1, '#ff4de0');
      x.fillStyle = gr;
      x.fillRect(0, 0, s, s);
      x.globalCompositeOperation = 'destination-in';
      const v = x.createLinearGradient(0, 0, 0, s);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(0.55, 'rgba(0,0,0,0.6)');
      v.addColorStop(0.85, 'rgba(0,0,0,1)');
      v.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = v;
      x.fillRect(0, 0, s, s);
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 26; i++) {
        x.globalAlpha = 0.25 + hash(i + 4) * 0.4;
        x.fillRect(hash(i + 31) * s, 0, 1 + hash(i + 2) * 4, s);
      }
    });
  }
  return _ribbon;
}
const ribbonGeo = () =>
  geo('xxRibbon', () => {
    const g = new THREE.PlaneGeometry(1, 1, 16, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * PI * 2.2) * 0.12);
    g.computeVertexNormals();
    return g;
  });
// 星塵深藍身紋理
let _starSkin;
function starSkinTex() {
  if (!_starSkin) {
    _starSkin = canvasTex(128, (x, s) => {
      x.fillStyle = '#0d1640';
      x.fillRect(0, 0, s, s);
      for (let i = 0; i < 90; i++) {
        const r = hash(i + 50) < 0.85 ? 0.8 : 1.8;
        x.fillStyle = hash(i + 7) < 0.7 ? '#cfe8ff' : '#ffe6a0';
        x.globalAlpha = 0.5 + hash(i + 1) * 0.5;
        x.beginPath();
        x.arc(hash(i + 11) * s, hash(i + 23) * s, r, 0, PI * 2);
        x.fill();
      }
    });
    _starSkin.wrapS = _starSkin.wrapT = THREE.RepeatWrapping;
  }
  return _starSkin;
}

// ======================================================================
// 🐸 Coalback Toad（Common）：煤炭蛤乸，背脊一條條發光嘅火紅裂縫
// ======================================================================
function coalbackToad() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(1.35);
  const root = ap(sc);
  const COAL = material(0x1d1b1b, { roughness: 0.85, metalness: 0.15 });
  const COAL2 = flatMat(0x2e2a28, { metalness: 0.25, roughness: 0.6 });
  const ASH = material(0x55504c, { roughness: 1 });
  const ember = ownGlow(0xff4a0c, 1.6);
  const emberHot = ownGlow(0xffa63a, 2.4);
  const body = ap(root, 0, 0.27, 0.04);
  bl(body, 0.3, 0.19, 0.34, COAL, 0, 0, 0);
  bl(body, 0.27, 0.12, 0.28, ASH, 0, -0.08, -0.03);
  // 背脊煤塊
  const lumps = [[-0.12, -0.08, 0.06], [0.13, -0.05, 0.05], [0, 0.08, 0.07], [-0.16, 0.14, 0.05], [0.15, 0.16, 0.055], [0.02, -0.18, 0.05], [0.0, 0.24, 0.045]];
  const surf = (x, z, out = 1) => {
    const q = 1 - (x / 0.3) ** 2 - (z / 0.34) ** 2;
    return [x, 0.19 * Math.sqrt(Math.max(0, q)) * out, z];
  };
  lumps.forEach(([x, z, r], i) => {
    const [px, py, pz] = surf(x, z, 0.98);
    chunk(body, r * 1.2, r * 0.8, r, COAL2, px, py, pz, i * 0.7, i * 1.3);
  });
  // 發光裂縫（喺煤塊之間嘅鋸齒線）
  const cracks = [
    [[-0.04, -0.28], [-0.07, -0.18], [-0.02, -0.1], [-0.06, 0.0], [-0.02, 0.1], [-0.07, 0.2], [-0.03, 0.29]],
    [[0.06, -0.24], [0.09, -0.12], [0.05, -0.02], [0.08, 0.08], [0.06, 0.2]],
    [[-0.22, -0.05], [-0.15, 0.0], [-0.06, 0.0]],
    [[0.23, 0.04], [0.15, 0.08], [0.08, 0.08]],
  ];
  for (const c of cracks) tube(body, c.map(([x, z]) => surf(x, z, 1.03)), 0.011, ember, { seg: 18, radial: 4 });
  // 頭（闊扁）+ 頂上兩粒眼包
  const head = ap(root, 0, 0.3, -0.24);
  bl(head, 0.25, 0.11, 0.17, COAL, 0, 0, -0.02);
  for (const s of [-1, 1]) {
    bl(head, 0.075, 0.065, 0.075, COAL, s * 0.12, 0.085, -0.03);
    chunk(head, 0.05, 0.03, 0.05, COAL2, s * 0.13, 0.15, 0.0, 0.4, s);
  }
  const eyes = glare(head, 0.125, 0.095, -0.103, 0.048, 0.017, 0xff8a1a, { brow: 0x0c0b0b, turn: 0.45, k: 3, angle: 0.45 });
  // 口（下巴開合）+ 口入面發光
  const jaw = ap(head, 0, -0.035, 0.02);
  bl(jaw, 0.235, 0.06, 0.17, COAL, 0, -0.025, -0.05);
  bl(jaw, 0.2, 0.025, 0.13, emberHot, 0, 0.012, -0.06);
  mbox(head, 0.36, 0.012, 0.02, ember, 0, -0.04, -0.175, 0.3); // 口線
  // 喉囊（谷氣會發光）
  const sacMat = new THREE.MeshStandardMaterial({ color: 0x3a1a10, emissive: 0xff4a10, emissiveIntensity: 0.5, roughness: 0.4 });
  const sac = ap(head, 0, -0.085, -0.07);
  bl(sac, 0.13, 0.075, 0.1, sacMat, 0, 0, 0);
  // 前腳
  const front = [-1, 1].map((s) => {
    const l = ap(root, s * 0.2, 0.22, -0.16);
    l.rotation.z = s * 0.15;
    cyl(l, 0.06, 0.045, 0.2, COAL, 0, -0.1, 0, 8);
    bl(l, 0.07, 0.07, 0.07, COAL, 0, 0, 0);
    mbox(l, 0.11, 0.03, 0.1, COAL, s * 0.02, -0.205, -0.03, 0.4);
    for (const k of [-1, 0, 1]) cone(l, 0.012, 0.04, emberHot, s * 0.02 + k * 0.035, -0.205, -0.085, 5).rotation.x = -PI / 2;
    return l;
  });
  // 後腳（大腿 + 長腳掌）
  const back = [-1, 1].map((s) => {
    const l = ap(root, s * 0.25, 0.2, 0.18);
    bl(l, 0.1, 0.11, 0.18, COAL, s * 0.03, 0, -0.02);
    chunk(l, 0.05, 0.035, 0.06, COAL2, s * 0.1, 0.06, 0.0, 1, 2);
    mbox(l, 0.12, 0.035, 0.24, COAL, s * 0.06, -0.18, -0.06, 0.4);
    for (const k of [-1, 0, 1]) cone(l, 0.013, 0.045, emberHot, s * 0.06 + k * 0.04, -0.18, -0.19, 5).rotation.x = -PI / 2;
    return l;
  });
  const smoke = particles(root, 12, { color: 0xff7a2a, size: 0.07, r: 0.18, h: 0.7, y0: 0.38, speed: 0.3, swirl: 0.9, opacity: 0.85 });
  const puff = particles(head, 16, { color: 0xffa040, size: 0.15, r: 0.1, h: 0.6, y0: 0.15, z0: 0.05, speed: 1.4, swirl: 3, opacity: 0.95 });
  const ring = shockRing(g, 0xff7a2a);
  glowRing(g, 0.8, 0xff5a1a, 0.25);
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
    front.forEach((l, i) => (l.rotation.x = hop * 0.3 + jk * 0.5));
    head.rotation.set(0, Math.sin(t * 0.6) * 0.1 * (1 - moving), 0);
    let inflate = 0;
    let blast = 0;
    if (k >= 0) {
      inflate = ramp(k, 0.05, 0.35) * (1 - ramp(k, 0.45, 0.75));
      blast = bump(k, 0.38, 0.96);
      root.position.y -= ramp(k, 0, 0.3) * (1 - ramp(k, 0.4, 0.5)) * 0.04;
      root.rotation.x += -blast * 0.25;
      head.rotation.x = -blast * 0.2;
    }
    sac.scale.setScalar(1 + Math.max(0, Math.sin(t * 3.1)) * 0.18 + inflate * 0.7);
    sacMat.emissiveIntensity = 0.5 + inflate * 1.6 + blast * 0.8;
    jaw.rotation.x = -blast * 0.55;
    const fl = 1 + Math.sin(t * 7) * 0.12 + Math.sin(t * 13) * 0.06;
    ember.emissiveIntensity = (1.5 + s * 2.2) * fl;
    emberHot.emissiveIntensity = 2.2 + s * 2;
    smoke.update(t, 0.5 + s * 0.5);
    puff.update(t * 1.5, blast);
    puff.pts.rotation.x = -PI / 2;
    ring(blast * 0.8, 0.4 + (k >= 0 ? ramp(k, 0.38, 0.96) : 0) * 1.6);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', gait: 'hop', dur: 3 });
}

// ======================================================================
// 🦅 Wreathbound Hawk（Rare，飛）：冬青葉羽毛、紅莓珠、頸上花環
// ======================================================================
const HAWK_WING = [[0, 0.12], [0.32, 0.19], [0.66, 0.16], [0.96, 0.06], [1.12, -0.04], [1.0, -0.1], [0.97, -0.23], [0.87, -0.17], [0.8, -0.34], [0.69, -0.27], [0.6, -0.44], [0.49, -0.35], [0.4, -0.5], [0.29, -0.4], [0.18, -0.48], [0.08, -0.36], [0, -0.3]];
function wreathboundHawk() {
  const g = new THREE.Group();
  const S = 1.45;
  const sc = pivot(g);
  sc.scale.setScalar(S);
  const CY = 0.5;
  const root = ap(sc, 0, CY, 0);
  const GREEN = material(0x1d5c30, { roughness: 0.45, side: THREE.DoubleSide });
  const GREEN2 = material(0x2f8a45, { roughness: 0.4, side: THREE.DoubleSide });
  const DARK = material(0x16261b, { roughness: 0.6 });
  const GOLD = metal(0xd9a520);
  const berry = ownGlow(0xd8142a, 0.55, { roughness: 0.15 });
  const barTex = canvasTex(64, (x, s) => {
    x.fillStyle = '#efe6d2';
    x.fillRect(0, 0, s, s);
    x.fillStyle = '#5a3a24';
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      const cx = j * 16 + (i % 2) * 8 + 4, cy = i * 11 + 4;
      x.beginPath();
      x.moveTo(cx - 5, cy);
      x.lineTo(cx, cy + 4);
      x.lineTo(cx + 5, cy);
      x.lineTo(cx, cy + 2);
      x.fill();
    }
  });
  const CHEST = new THREE.MeshStandardMaterial({ map: barTex, roughness: 0.8 });
  const body = ap(root);
  bl(body, 0.18, 0.27, 0.2, GREEN, 0, 0, 0.02);
  bl(body, 0.14, 0.21, 0.09, CHEST, 0, -0.02, -0.12);
  // 背上冬青葉羽（疊住）
  for (let i = 0; i < 4; i++) {
    hollyLeaf(body, 0.22 - i * 0.02, GREEN2, (i % 2 ? 1 : -1) * 0.04, 0.12 - i * 0.07, 0.15, PI / 2 + (i % 2 ? 0.2 : -0.2), -0.9);
  }
  // 頭
  const head = ap(body, 0, 0.27, -0.05);
  bl(head, 0.11, 0.1, 0.13, DARK, 0, 0, 0);
  bl(head, 0.085, 0.06, 0.07, fluffy(0xefe6d2), 0, -0.04, -0.08);
  const beak = taper(head, [[0, 0.02, -0.1], [0, 0.0, -0.17], [0, -0.04, -0.21], [0, -0.08, -0.19]], 0.045, 0.006, glossy(0xe0a524), 10, 8);
  mbox(head, 0.06, 0.02, 0.05, glossy(0xb0801a), 0, -0.025, -0.13, 0.3);
  const eyes = glare(head, 0.06, 0.02, -0.105, 0.035, 0.014, 0xff3b1a, { brow: 0x0b120c, turn: 0.5, k: 3, angle: 0.42, browW: 2 });
  // 冠：三塊冬青葉向後掃 + 金色小珠
  const crest = ap(head, 0, 0.08, 0.04);
  for (const s of [-1, 0, 1]) hollyLeaf(crest, 0.2 - Math.abs(s) * 0.04, GREEN2, s * 0.03, 0, 0, PI / 2 + s * 0.35, 0.6);
  bl(crest, 0.025, 0.025, 0.025, berry, 0, 0.02, 0.01);
  // 頸上花環（綠葉圈 + 紅莓 + 金線）
  const wreath = pivot(body, 0, 0.19, -0.03);
  wreath.rotation.x = 0.35;
  torus(wreath, 0.115, 0.03, GREEN2).rotation.x = PI / 2;
  torus(wreath, 0.12, 0.008, GOLD).rotation.x = PI / 2;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    hollyLeaf(wreath, 0.08, GREEN, c * 0.11, 0.01, s * 0.11, -a + 0.6, 0.4);
    if (i % 2 === 0) bl(wreath, 0.022, 0.022, 0.022, berry, c * 0.135, 0.02, s * 0.135);
  }
  // 翼：主層深綠冬青齒 + 內層淺綠
  const wings = [-1, 1].map((s) => {
    const w = slabWing(body, s, s * 0.13, 0.12, -0.02, 0.64, [
      { shape: HAWK_WING, key: 'xxHawkW', m: GREEN },
      { shape: HAWK_WING, key: 'xxHawkW', m: GREEN2, s: 0.6, y: 0.03, z: -0.03 },
    ]);
    // 翼前緣嘅紅莓珠
    for (let i = 0; i < 5; i++) {
      const u = 0.12 + i * 0.17;
      bl(w.inner, 0.022, 0.022, 0.022, berry, u * 0.85, 0.035, -(0.12 + Math.sin(u * PI * 0.9) * 0.05) * 0.85 + 0.02);
    }
    return w;
  });
  // 尾：5 塊冬青葉扇
  const tail = ap(body, 0, -0.14, 0.13);
  for (let i = 0; i < 5; i++) hollyLeaf(tail, 0.34, i % 2 ? GREEN2 : GREEN, 0, 0, 0, -PI / 2 + (i - 2) * 0.28, 0);
  // 腳（金爪）
  const legs = [-1, 1].map((s) => {
    const l = ap(body, s * 0.06, -0.2, 0.0);
    cyl(l, 0.022, 0.016, 0.14, glossy(0xe0a524), 0, -0.07, 0, 8);
    for (const k of [-1, 0, 1]) cone(l, 0.01, 0.06, INK, k * 0.02, -0.15, -0.025, 5).rotation.x = -PI / 2 - 0.5;
    return l;
  });
  const leaves = particles(sc, 16, { color: 0x45d46a, size: 0.12, r: 0.25, h: 1.4, y0: 0.2, speed: 1.2, swirl: 1.5, opacity: 0.9 });
  const berries = particles(sc, 10, { color: 0xff2a3a, size: 0.1, r: 0.3, h: 1.4, y0: 0.2, speed: 1.0, swirl: -1.2, opacity: 0.95 });
  const ring = shockRing(g, 0xff3a3a);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const jk = jumpK(info);
    const k = sp(info);
    const s = sig(info);
    const fs = 7 + moving * 3;
    let flap = 0.2 + Math.sin(t * fs) * 0.7;
    let fold = 0;
    let y = CY + Math.sin(t * fs - 0.8) * 0.03;
    let pitch = -0.15 - moving * 0.7 - jk * 0.1;
    let tailX = 0.2 + moving * 0.5;
    let trail = 0;
    let rk = 0, rr = 0;
    if (k >= 0) {
      const rise = ramp(k, 0, 0.28);
      const dive = ramp(k, 0.3, 0.58);
      const pull = ramp(k, 0.6, 0.78);
      const settle = ramp(k, 0.82, 1);
      y += rise * 0.55 - dive * 0.75 + pull * 0.2 - settle * 0.0;
      y = lerp(y, CY, settle);
      fold = dive * (1 - pull);
      flap = lerp(flap, 0.9 + Math.sin(t * 14) * 0.4, rise * (1 - dive)) * (1 - fold) + pull * (1 - settle) * 0.6;
      pitch += dive * (1 - pull) * -1.1 + pull * (1 - settle) * 0.4;
      tailX += pull * 0.6 * (1 - settle);
      trail = bump(k, 0.28, 0.75);
      rk = bump(k, 0.56, 0.95);
      rr = 0.3 + ramp(k, 0.56, 0.95) * 1.6;
    }
    root.position.set(0, y, 0);
    root.rotation.set(pitch, 0, Math.sin(t * 1.1) * 0.06);
    head.rotation.set(-pitch * 0.6, Math.sin(t * 0.8) * 0.35 * (1 - moving) * (1 - s), 0);
    wings.forEach((w) => w.set(flap, fold, -0.3));
    tail.rotation.set(tailX, 0, 0);
    crest.rotation.x = -0.2 + Math.sin(t * 2) * 0.05 + fold * 0.3;
    legs.forEach((l) => (l.rotation.x = 0.3 + moving * 0.7 + fold * 0.6));
    berry.emissiveIntensity = 0.5 + s * 1.5 + Math.sin(t * 3) * 0.15;
    leaves.update(t, trail);
    berries.update(t, trail);
    leaves.pts.position.y = y - CY;
    berries.pts.position.y = y - CY;
    ring(rk * 0.8, rr);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'fly', gait: 'fly', dur: 3.2 });
}

// ======================================================================
// 🐍 Garland Serpent（Epic）：長青花串做嘅蛇，一路有燈泡
// ======================================================================
function garlandSerpent() {
  const g = new THREE.Group();
  const sc = pivot(g);
  sc.scale.setScalar(1.3);
  const N = 13, STEP = 0.125;
  const CORE = material(0x123820, { roughness: 0.8 });
  const NEEDLE = flatMat(0x1f6236, { roughness: 0.7 });
  const NEEDLE2 = flatMat(0x2d7d45, { roughness: 0.7 });
  const GOLD = metal(0xd9a520);
  const COLORS = [0xff2a2a, 0xffc23a, 0x35a8ff, 0x46ff7a];
  const bulbMats = [];
  const R = (i) => 0.035 + 0.11 * Math.pow(i / (N - 1), 0.6); // i = 0 尾、N-1 頸
  // 尾 → 頸，向 -z 行
  const root = ap(sc, 0, 0, 0.85);
  const segs = chain(root, N, -STEP, (s, i) => {
    const r = R(i);
    const lift = r - R(N - 1);
    bl(s, r, r * 0.92, STEP * 0.75, CORE, 0, lift, -STEP * 0.5);
    // 松針簇：一圈尖錐
    const nN = i < 3 ? 5 : 7;
    for (let j = 0; j < nN; j++) {
      const a = (j / nN) * PI * 2 + i * 0.5;
      if (Math.sin(a) < -0.6) continue; // 肚底唔使
      const c = cone(s, r * 0.32, r * 1.05, NEEDLE, Math.cos(a) * r * 0.85, lift + Math.sin(a) * r * 0.8, -STEP * 0.5, 4);
      c.rotation.set(0.5, 0, a - PI / 2);
    }
    // 金線
    const w = cyl(s, 0.008, 0.008, STEP * 1.05, GOLD, Math.cos(i * 1.1) * r * 0.95, lift + Math.abs(Math.sin(i * 1.1)) * r * 0.9, -STEP * 0.5, 5);
    w.rotation.x = PI / 2;
    // 燈泡（每節一粒，自己一份物料 → 追住閃）
    const m = ownGlow(COLORS[i % 4], 1.6);
    bulbMats.push(m);
    const a = i % 2 ? 0.7 : PI - 0.7;
    const bp = pivot(s, Math.cos(a) * r * 1.0, lift + Math.sin(a) * r * 1.0, -STEP * 0.5);
    bp.rotation.z = a - PI / 2;
    cyl(bp, 0.016, 0.016, 0.02, GOLD, 0, 0.01, 0, 6);
    bl(bp, 0.022 + r * 0.12, 0.04 + r * 0.2, 0.022 + r * 0.12, m, 0, 0.045 + r * 0.15, 0);
  });
  // 頭（扁楔形 + 松針頭冠 + 金冠尖）
  const head = ap(segs[N - 1], 0, 0, -STEP * 0.9);
  const HEAD = material(0x174a29, { roughness: 0.35, metalness: 0.2 });
  mbox(head, 0.2, 0.1, 0.24, HEAD, 0, 0.0, -0.08, 0.35);
  mbox(head, 0.13, 0.07, 0.14, HEAD, 0, -0.005, -0.22, 0.4);
  const jaw = ap(head, 0, -0.045, 0.0);
  mbox(jaw, 0.17, 0.035, 0.26, HEAD, 0, -0.012, -0.12, 0.35);
  mbox(jaw, 0.13, 0.012, 0.2, material(0x5a1020), 0, 0.008, -0.12, 0.3);
  for (const s of [-1, 1]) {
    const f = cone(head, 0.012, 0.06, material(0xf3efe2), s * 0.045, -0.07, -0.24, 6);
    f.rotation.x = PI;
  }
  const eyes = glare(head, 0.07, 0.035, -0.16, 0.04, 0.014, 0xd6ff3a, { brow: 0x0a1a0e, turn: 0.55, k: 3.2, angle: 0.5, browW: 2 });
  // 頭冠：兩邊松針向後掃 + 中間金尖
  for (let j = 0; j < 7; j++) {
    const a = (j - 3) * 0.35;
    const c = cone(head, 0.03, 0.2 - Math.abs(j - 3) * 0.02, j % 2 ? NEEDLE : NEEDLE2, Math.sin(a) * 0.1, 0.04 + Math.cos(a) * 0.02, 0.03, 4);
    c.rotation.set(-PI / 2 - 0.35, 0, -a * 0.9);
  }
  for (const k of [-1, 0, 1]) {
    const c = cone(head, 0.022, 0.12 - Math.abs(k) * 0.03, GOLD, k * 0.04, 0.07, -0.04 + Math.abs(k) * 0.03, 6);
    c.rotation.x = -0.5;
  }
  // 舌（開叉）
  const tongue = ap(head, 0, -0.03, -0.26);
  const TM = material(0xc81f2a);
  mbox(tongue, 0.012, 0.006, 0.08, TM, 0, 0, -0.04, 0.3);
  for (const s of [-1, 1]) mbox(tongue, 0.008, 0.005, 0.04, TM, s * 0.01, 0, -0.095, 0.3).rotation.y = s * 0.4;
  const twinkle = particles(sc, 14, { color: 0xffe07a, size: 0.08, r: 0.5, h: 1.0, y0: 0.05, speed: 0.4, swirl: 1.2, opacity: 0.9 });
  const ring = shockRing(g, 0xffd34a);
  glowRing(g, 1.0, 0x55ff88, 0.2);
  const UP = [0, 0, 0, 0, 0, 0, 0, 0, 0.15, 0.45, 0.6, 0.3, -0.35];
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const jk = jumpK(info);
    const spd = moving ? 7 : 1.6;
    const amp = 0.1 + moving * 0.22;
    const coil = k >= 0 ? ramp(k, 0.02, 0.3) * (1 - ramp(k, 0.82, 0.99)) : 0;
    let sx = 0, sy = 0;
    segs.forEach((sg, i) => {
      const wave = Math.sin(t * spd - i * 0.65) * amp * (0.4 + i / N);
      const ry = lerp(wave, i < 9 ? 0.62 : -0.25 * (i - 8), coil);
      const rx = UP[i] * (1 - moving * 0.6) + jk * (i > 7 ? 0.15 : 0) + coil * [0, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.45, 0.45, 0.2, -0.2][i];
      sg.rotation.set(rx, ry, 0);
      sx += rx;
      sy += ry;
    });
    head.rotation.set(-sx * 0.95, -sy * (0.35 + coil * 0.4) + Math.sin(t * 0.7) * 0.15 * (1 - moving), 0);
    jaw.rotation.x = -bump(k >= 0 ? k : 0, 0.35, 0.8) * 0.45 - (Math.max(0, Math.sin(t * 0.9) - 0.92) * 4);
    const fl = (t * 3) % 2.2;
    tongue.scale.z = fl < 0.35 ? Math.sin((fl / 0.35) * PI) * 1.2 + 0.01 : 0.01;
    tongue.rotation.x = Math.sin(t * 30) * 0.15;
    bulbMats.forEach((m, i) => {
      const idle = 1.2 + 0.6 * Math.sin(t * 2.5 + i * 1.7);
      const chase = Math.pow(Math.max(0, Math.sin(t * 9 - i * 0.9)), 4) * 4 + 0.3;
      m.emissiveIntensity = lerp(idle, chase, s);
    });
    twinkle.update(t, 0.25 + s * 0.8, 1 + s * 0.3);
    ring(bump(k >= 0 ? k : 0, 0.25, 0.7) * 0.6, 0.3 + (k >= 0 ? ramp(k, 0.25, 0.7) : 0) * 0.7);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', gait: 'slither', dur: 3.6 });
}

// ======================================================================
// 🐗 Sleighbreaker Boar（Legendary）：鐵甲野豬、雪橇刀獠牙、紅色雪橇刀
// ======================================================================
function sleighbreakerBoar() {
  const FUR = 0x3b2a22, FUR2 = 0x2a1d17, HOOF = 0x121010;
  const IRON = metal(0x5d6570, { roughness: 0.4 });
  const IRON2 = metal(0x3c424b, { roughness: 0.5 });
  const GOLD = metal(0xd9a520);
  const RED = material(0xb3141c, { metalness: 0.45, roughness: 0.25 });
  const runnerGlow = ownGlow(0xffb030, 0.0);
  const p = beast({
    S: 2.25, len: 0.78, rF: 0.27, rB: 0.22, ys: 1.05, legH: 0.22, legR: 0.045, pawW: 0.085, pawH: 0.05, pawD: 0.09,
    fur: FUR, leg: FUR2, paw: HOOF, neckH: 0.08, neckF: 0.12, neckR: 0.2, walk: 9, stride: 0.5,
  });
  const { head, body, neck, legs, knees } = p;
  // 頭：楔形 + 長鼻 + 鼻盤
  mbox(head, 0.28, 0.25, 0.3, FUR, 0, 0, -0.04, 0.3);
  const sn = pivot(head, 0, -0.05, -0.17);
  sn.rotation.x = 0.18;
  mbox(sn, 0.16, 0.13, 0.2, material(0x4d342a), 0, 0, -0.07, 0.35);
  const disc = cyl(sn, 0.075, 0.08, 0.03, material(0x3e2a28, { roughness: 0.5 }), 0, -0.005, -0.18, 14);
  disc.rotation.x = PI / 2;
  for (const s of [-1, 1]) bl(sn, 0.016, 0.022, 0.01, INK, s * 0.03, -0.005, -0.196);
  // 鐵頭盔（額前 + 鉚釘 + 中間一條脊）
  const helm = pivot(head, 0, 0.09, -0.05);
  helm.rotation.x = 0.25;
  mbox(helm, 0.3, 0.06, 0.26, IRON, 0, 0, 0, 0.3);
  mbox(helm, 0.04, 0.05, 0.28, GOLD, 0, 0.035, 0, 0.3);
  for (const s of [-1, 1]) for (const z of [-0.09, 0.07]) bl(helm, 0.016, 0.016, 0.016, GOLD, s * 0.12, 0.03, z);
  p.eyes = glare(head, 0.095, 0.02, -0.191, 0.04, 0.015, 0xff4a1a, { brow: 0x3c424b, turn: 0.45, k: 3, angle: 0.5, browW: 2 });
  for (const s of [-1, 1]) earCone(head, s * 0.11, 0.1, 0.08, 0.05, 0.11, FUR2, null, 0.6);
  // 雪橇刀獠牙（紅鐵 + 金尖，向前再向上捲）
  for (const s of [-1, 1]) {
    taper(head, [[s * 0.07, -0.1, -0.17], [s * 0.1, -0.13, -0.26], [s * 0.115, -0.1, -0.33], [s * 0.115, -0.03, -0.355], [s * 0.105, 0.03, -0.32]], 0.024, 0.008, material(0xe8dcc0, { roughness: 0.35 }), 16, 8);
    torus(head, 0.026, 0.008, RED, s * 0.1, -0.13, -0.26).rotation.y = PI / 2;
    bl(head, 0.014, 0.014, 0.014, GOLD, s * 0.105, 0.03, -0.32);
  }
  // 鬃毛（背脊一排黑尖）
  const MANE = flatMat(0x16100c);
  for (let i = 0; i < 9; i++) {
    const z = -0.34 + i * 0.075;
    const c = cone(body, 0.03, 0.14 - Math.abs(i - 2) * 0.008, MANE, 0, 0.27 + (i < 3 ? 0.02 : 0), z, 4);
    c.rotation.x = 0.55;
  }
  for (let i = 0; i < 4; i++) {
    const c = cone(neck, 0.03, 0.13, MANE, 0, 0.16 + i * 0.01, 0.02 - i * 0.04, 4);
    c.rotation.x = 0.6;
  }
  // 背甲：三塊疊住嘅鐵板 + 金邊 + 鉚釘
  for (let i = 0; i < 3; i++) {
    const pl = pivot(body, 0, 0.22 - Math.abs(i - 1) * 0.01, -0.2 + i * 0.2);
    pl.rotation.x = -0.12;
    mbox(pl, 0.42 - Math.abs(i - 1) * 0.03, 0.05, 0.2, IRON, 0, 0, 0, 0.3);
    mbox(pl, 0.44 - Math.abs(i - 1) * 0.03, 0.02, 0.025, GOLD, 0, 0.01, -0.1, 0.3);
    for (const s of [-1, 1]) bl(pl, 0.017, 0.017, 0.017, GOLD, s * 0.16, 0.03, 0.03);
  }
  // 兩邊側甲 + 紅色雪橇刀（前面向上捲）
  for (const s of [-1, 1]) {
    const sp2 = pivot(body, s * 0.245, 0.02, 0.0);
    sp2.rotation.z = s * 0.18;
    mbox(sp2, 0.04, 0.22, 0.46, IRON2, 0, 0, 0, 0.3);
    mbox(sp2, 0.05, 0.025, 0.48, GOLD, s * 0.005, 0.1, 0, 0.3);
    tube(body, [[s * 0.3, -0.1, 0.3], [s * 0.31, -0.12, 0.0], [s * 0.31, -0.12, -0.28], [s * 0.3, -0.07, -0.37], [s * 0.29, 0.0, -0.36]], 0.022, RED, { seg: 20, radial: 6 });
    tube(body, [[s * 0.31, -0.14, 0.28], [s * 0.315, -0.142, 0.0], [s * 0.315, -0.142, -0.28]], 0.012, runnerGlow, { seg: 6, radial: 4 });
    for (const z of [0.18, -0.2]) cyl(body, 0.012, 0.012, 0.08, IRON2, s * 0.29, -0.08, z, 6);
  }
  // 尾（短捲尾）
  tube(p.tail, [[0, 0, 0], [0, 0.05, 0.05], [0.03, 0.08, 0.02], [0, 0.06, -0.01]], 0.014, FUR2, { seg: 10, radial: 5 });
  const breath = particles(head, 10, { color: 0xeaf6ff, size: 0.1, r: 0.06, h: 0.25, y0: -0.08, z0: -0.3, speed: 1.2, swirl: 2, opacity: 0.6 });
  const sparks = particles(p.sc, 18, { color: 0xffb030, size: 0.09, r: 0.3, h: 0.5, y0: 0.02, z0: 0.35, speed: 1.4, swirl: 3, opacity: 0.95 });
  const ring = shockRing(p.g, 0xffc060);
  p.anims.push((t, moving, info) => {
    const k = sp(info);
    const s = sig(info);
    let charge = 0, paw = 0;
    if (k >= 0) {
      paw = bump(k, 0.02, 0.36);
      charge = ramp(k, 0.34, 0.5) * (1 - ramp(k, 0.8, 0.98));
      const gal = Math.sin(t * 16);
      legs[0].rotation.x += paw * (0.4 + Math.sin(t * 14) * 0.5);
      knees[0].rotation.x += -paw * 0.8;
      neck.rotation.x -= paw * 0.3 + charge * 0.45;
      legs.forEach((l, i) => (l.rotation.x += charge * gal * 0.7 * (i === 0 || i === 3 ? 1 : -1)));
      p.root.position.z -= charge * 0.35 - ramp(k, 0.8, 0.98) * 0;
      p.root.rotation.x = -charge * 0.08;
      p.root.position.y += Math.abs(gal) * 0.03 * charge;
    }
    runnerGlow.emissiveIntensity = charge * 3.2 + s * 0.4;
    breath.update(t, 0.25 + paw * 0.6 + charge * 0.4);
    sparks.update(t * 1.5, charge);
    ring(bump(k >= 0 ? k : 0, 0.4, 0.85) * 0.7, 0.5 + (k >= 0 ? ramp(k, 0.4, 0.85) : 0) * 1.4);
  });
  return finish(p.g, { move: 'walk', dur: 3.4 });
}

// ======================================================================
// 🐺 Hexbane Wolf（Mythic）：白灰狼、爛咗嘅詛咒聖誕波皇冠、冰霜火眼、冰晶鬃毛
// ======================================================================
function hexbaneWolf() {
  const FUR = 0xdfe3e8, FUR2 = 0xa9b2bd, DARK = 0x3b4350;
  const ICE = ice(0xbff0ff, 0.85, 0.7);
  const p = beast({
    S: 2.9, len: 0.86, rF: 0.21, rB: 0.17, ys: 1.15, legH: 0.42, legR: 0.046, pawW: 0.085, pawH: 0.045, pawD: 0.11,
    fur: FUR, leg: FUR2, paw: FUR2, neckH: 0.22, neckF: 0.14, neckR: 0.12, walk: 8.5, stride: 0.55,
  });
  const { head, body, neck, legs, knees } = p;
  bl(body, 0.15, 0.1, 0.36, fluffy(FUR2), 0, 0.15, 0.06); // 背上灰色鞍毛
  bl(body, 0.13, 0.08, 0.32, fluffy(0xf4f6f8), 0, -0.15, -0.05); // 肚
  // 頭：頭殼 + 長口鼻 + 下巴
  mbox(head, 0.24, 0.2, 0.24, FUR, 0, 0, 0, 0.32);
  const mz = pivot(head, 0, -0.035, -0.13);
  mz.rotation.x = 0.06;
  mbox(mz, 0.13, 0.1, 0.22, FUR, 0, 0.0, -0.08, 0.35);
  mbox(mz, 0.1, 0.05, 0.2, FUR2, 0, 0.045, -0.06, 0.3);
  bl(mz, 0.035, 0.028, 0.03, glossy(0x14161a), 0, 0.03, -0.195);
  const jaw = ap(head, 0, -0.08, -0.08);
  mbox(jaw, 0.11, 0.04, 0.2, FUR, 0, -0.01, -0.1, 0.35);
  mbox(jaw, 0.09, 0.015, 0.16, material(0x4a1020), 0, 0.012, -0.1, 0.3);
  for (const s of [-1, 1]) {
    const f = cone(head, 0.011, 0.05, material(0xf6f1e4), s * 0.04, -0.105, -0.26, 6);
    f.rotation.x = PI;
  }
  for (const s of [-1, 1]) {
    const c = cone(head, 0.05, 0.13, fluffy(FUR), s * 0.12, -0.06, 0.02, 5);
    c.rotation.z = s * -2.2; // 頰毛
  }
  p.eyes = glare(head, 0.065, 0.025, -0.121, 0.035, 0.013, 0x9ff6ff, { brow: DARK, turn: 0.42, k: 3.4, angle: 0.48, browW: 2 });
  // 冰霜火：眼尾兩條向後飄嘅藍白火
  const fireMat = ownGlow(0x6fe8ff, 2.2, { transparent: true, opacity: 0.85 });
  const flames = [-1, 1].map((s) => {
    const f = ap(head, s * 0.1, 0.035, -0.1);
    f.rotation.set(-1.25, s * -0.5, 0);
    cone(f, 0.018, 0.14, fireMat, 0, 0.07, 0, 6);
    return f;
  });
  const ears = [-1, 1].map((s) => earCone(head, s * 0.07, 0.08, 0.05, 0.055, 0.17, FUR, material(DARK), 0.18));
  // 冰晶鬃毛（頸 + 膊頭）
  for (let i = 0; i < 11; i++) {
    const a = (i - 5) * 0.3;
    crystal(neck, 0.045, 0.16 + (i % 3) * 0.045, ICE, Math.sin(a) * 0.12, 0.12 - Math.abs(i - 5) * 0.012, 0.02 + Math.cos(a) * 0.04, -0.9, -a * 0.8);
  }
  for (let i = 0; i < 6; i++) crystal(body, 0.03, 0.1 + (i % 2) * 0.04, ICE, (i % 2 ? 1 : -1) * 0.05, 0.22, -0.32 + i * 0.07, -0.8, (i % 2 ? -1 : 1) * 0.3);
  // 爛咗嘅詛咒聖誕波皇冠：金圈 + 5 塊紫色玻璃碎片（各自一個轉軸，嚎叫時爆開）
  const crown = ap(head, 0, 0.13, 0.0);
  crown.rotation.x = -0.12;
  const CG = metal(0x9a7a30, { roughness: 0.4 });
  torus(crown, 0.1, 0.014, CG).rotation.x = PI / 2;
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x3b1356, metalness: 0.5, roughness: 0.15, side: THREE.DoubleSide });
  const hexGlow = ownGlow(0xff2bd6, 1.8);
  const shards = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + 0.3;
    const sh = ap(crown, Math.cos(a) * 0.1, 0.04, Math.sin(a) * 0.1);
    sh.rotation.y = -a + PI / 2;
    const m = mesh(sh, geo(`xxShell${i % 2}`, () => new THREE.SphereGeometry(0.09, 10, 6, 0, 0.9 + (i % 2) * 0.3, 0.25, 1.1)), shellMat, 0, 0, 0);
    m.rotation.set(0, PI / 2, 0);
    mbox(sh, 0.012, 0.07, 0.012, hexGlow, 0, 0.0, 0.0, 0.3).rotation.z = 0.4;
    cone(sh, 0.012, 0.06, CG, 0, 0.07, 0, 4);
    shards.push({ sh, a });
  }
  const capM = ap(crown, 0, 0.05, 0);
  cyl(capM, 0.03, 0.035, 0.05, CG, 0, 0, 0, 8);
  bl(capM, 0.025, 0.025, 0.025, hexGlow, 0, 0.04, 0);
  // 尾（三節大毛尾 + 冰晶尾尖）
  const ts = chain(p.tail, 3, 0.15, (s, i) => {
    bl(s, 0.07 - i * 0.01, 0.07 - i * 0.01, 0.12, fluffy(i === 2 ? 0xf4f6f8 : FUR), 0, 0, 0.08);
  }, { z0: 0.02 });
  crystal(ts[2], 0.03, 0.1, ICE, 0, 0, 0.2, PI / 2, 0);
  const frost = particles(p.sc, 18, { color: 0x9ff6ff, size: 0.1, r: 0.6, h: 1.4, y0: 0.2, speed: 0.35, swirl: 1.3, opacity: 0.85 });
  const burst = particles(p.sc, 22, { color: 0xff6af0, size: 0.12, r: 0.5, h: 1.2, y0: 0.9, z0: -0.5, speed: 1.2, swirl: 3, opacity: 0.95 });
  const ring = shockRing(p.g, 0x7ff0ff);
  glowRing(p.g, 2.0, 0x7fe8ff, 0.25);
  p.anims.push((t, moving, info) => {
    const k = sp(info);
    const s = sig(info);
    let howl = 0, blow = 0;
    if (k >= 0) {
      const sit = bump(k, 0.02, 0.98);
      howl = ramp(k, 0.15, 0.35) * (1 - ramp(k, 0.82, 0.97));
      blow = ramp(k, 0.3, 0.5) * (1 - ramp(k, 0.75, 0.95));
      legs[2].rotation.x = legs[3].rotation.x = -sit * 0.75;
      knees[2].rotation.x = knees[3].rotation.x = sit * 1.3;
      p.root.rotation.x = sit * 0.3;
      p.root.position.y -= sit * 0.07;
      neck.rotation.x += howl * 0.7;
      head.rotation.x += howl * 0.5;
    }
    jaw.rotation.x = -howl * 0.5;
    ears.forEach((e, i) => (e.rotation.x = Math.max(0, Math.sin(t * 1.1 + i * 2) - 0.85) * 3 - howl * 0.4));
    flames.forEach((f, i) => f.scale.set(1, 0.8 + Math.abs(Math.sin(t * 9 + i * 2)) * 0.5 + s * 1.2, 1));
    fireMat.emissiveIntensity = 2.2 + s * 2;
    shards.forEach(({ sh, a }, i) => {
      const d = 0.1 + blow * 0.22;
      const aa = a + t * (0.3 + blow * 2.5);
      sh.position.set(Math.cos(aa) * d, 0.04 + Math.sin(t * 2 + i) * 0.01 + blow * 0.12, Math.sin(aa) * d);
      sh.rotation.set(blow * Math.sin(t * 5 + i) * 1.2, -aa + PI / 2, 0);
    });
    capM.position.y = 0.05 + blow * 0.2;
    hexGlow.color.setHex(blow > 0.3 ? 0x7ff6ff : 0xff2bd6);
    hexGlow.emissive.copy(hexGlow.color);
    hexGlow.emissiveIntensity = 1.6 + Math.sin(t * 4) * 0.4 + blow * 2;
    ts.forEach((sg, i) => (sg.rotation.x = -0.6 + i * 0.25 + moving * 0.25 - s * 0.2));
    frost.update(t, 0.35 + s * 0.6, 1 + s);
    burst.update(t * 1.3, blow);
    ring(bump(k >= 0 ? k : 0, 0.3, 0.85) * 0.8, 0.5 + (k >= 0 ? ramp(k, 0.3, 0.85) : 0) * 1.8);
  });
  return finish(p.g, { move: 'walk', dur: 3.6 });
}

// ======================================================================
// 🐻‍❄️ Yuleguard Behemoth（Eternal）：企起身嘅冰熊巨人、金邊盔甲、心口星星核
// ======================================================================
function yuleguardBehemoth() {
  const g = new THREE.Group();
  const S = 2.55;
  const sc = pivot(g);
  sc.scale.setScalar(S);
  const FUR = fluffy(0xe9eff5), FUR2 = fluffy(0xc5d3e0);
  const ARM = metal(0x34445e, { roughness: 0.35 });
  const ARM2 = metal(0x263248, { roughness: 0.45 });
  const GOLD = metal(0xffc23a, { roughness: 0.25 });
  const ICE = ice(0xaee8ff, 0.88, 0.8);
  const coreMat = ownGlow(0xfff0a0, 3);
  const coreHot = ownGlow(0xffffff, 3.5);
  const root = ap(sc);
  const hips = ap(root, 0, 0.56, 0.04);
  // 腳
  const legs = [-1, 1].map((s) => {
    const l = ap(hips, s * 0.2, 0, 0);
    mbox(l, 0.24, 0.32, 0.26, FUR, 0, -0.14, 0, 0.4);
    const kn = ap(l, 0, -0.3, 0);
    mbox(kn, 0.22, 0.2, 0.23, ARM, 0, -0.1, 0, 0.3);
    mbox(kn, 0.235, 0.03, 0.245, GOLD, 0, 0.0, 0, 0.3);
    mbox(kn, 0.235, 0.025, 0.245, GOLD, 0, -0.17, 0, 0.3);
    mbox(kn, 0.27, 0.07, 0.34, FUR2, 0, -0.225, -0.04, 0.4);
    for (const k of [-1, 0, 1]) cone(kn, 0.02, 0.07, ICE, k * 0.075, -0.235, -0.22, 5).rotation.x = -PI / 2;
    return { l, kn };
  });
  // 身
  const torso = ap(hips, 0, 0.02, 0);
  bl(torso, 0.44, 0.46, 0.36, FUR, 0, 0.42, 0.04);
  bl(torso, 0.34, 0.3, 0.3, FUR2, 0, 0.18, -0.02);
  mbox(torso, 0.62, 0.08, 0.5, ARM2, 0, 0.06, 0.02, 0.3); // 腰帶
  mbox(torso, 0.64, 0.025, 0.52, GOLD, 0, 0.1, 0.02, 0.3);
  // 胸甲 + 金邊
  const chest = pivot(torso, 0, 0.47, -0.27);
  chest.rotation.x = -0.12;
  mbox(chest, 0.56, 0.44, 0.1, ARM, 0, 0, 0, 0.25);
  mbox(chest, 0.58, 0.03, 0.12, GOLD, 0, 0.215, 0, 0.3);
  mbox(chest, 0.58, 0.03, 0.12, GOLD, 0, -0.215, 0, 0.3);
  for (const s of [-1, 1]) mbox(chest, 0.03, 0.44, 0.12, GOLD, s * 0.28, 0, 0, 0.3);
  // 星星核（凸出 + 金圈 + 光芒）
  const core = ap(chest, 0, 0.0, -0.06);
  torus(core, 0.11, 0.022, GOLD);
  mesh(core, starGeo(5, 0.045, 0.1, 0.03), coreMat, 0, 0, -0.01);
  bl(core, 0.04, 0.04, 0.025, coreHot, 0, 0, -0.03);
  const rays = ap(chest, 0, 0, -0.065);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const r = mbox(rays, 0.012, i % 2 ? 0.08 : 0.12, 0.01, coreMat, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0, 0.3);
    r.rotation.z = a - PI / 2;
  }
  // 背脊冰晶
  for (let i = 0; i < 5; i++) crystal(torso, 0.06, 0.2 + (i % 2) * 0.08, ICE, (i - 2) * 0.13, 0.75 - Math.abs(i - 2) * 0.08, 0.3, 0.6, -(i - 2) * 0.35);
  // 膊甲（金邊 + 冰晶尖）
  for (const s of [-1, 1]) {
    const pa = pivot(torso, s * 0.45, 0.76, 0.02);
    pa.rotation.z = -s * 0.35;
    mbox(pa, 0.32, 0.16, 0.36, ARM, 0, 0, 0, 0.35);
    mbox(pa, 0.34, 0.03, 0.38, GOLD, 0, -0.07, 0, 0.3);
    for (let i = 0; i < 3; i++) crystal(pa, 0.035, 0.12 + i * 0.03, ICE, s * (0.02 + i * 0.06), 0.12, (i - 1) * 0.09, 0, -s * 0.4);
  }
  // 手（長、拳頭有金護手）
  const arms = [-1, 1].map((s) => {
    const a = ap(torso, s * 0.52, 0.66, 0.02);
    mbox(a, 0.22, 0.4, 0.24, FUR, 0, -0.18, 0, 0.4);
    const el = ap(a, 0, -0.38, 0);
    mbox(el, 0.24, 0.3, 0.26, ARM, 0, -0.14, 0, 0.3);
    mbox(el, 0.255, 0.03, 0.275, GOLD, 0, -0.02, 0, 0.3);
    mbox(el, 0.255, 0.03, 0.275, GOLD, 0, -0.26, 0, 0.3);
    mbox(el, 0.27, 0.22, 0.28, FUR2, 0, -0.38, -0.01, 0.4);
    for (const k of [-1, 0, 1]) cone(el, 0.022, 0.08, ICE, k * 0.07, -0.47, -0.13, 5).rotation.x = -PI / 2 - 0.6;
    return { a, el };
  });
  // 頭
  const head = ap(torso, 0, 0.86, -0.16);
  mbox(head, 0.34, 0.28, 0.3, FUR, 0, 0, 0, 0.4);
  mbox(head, 0.19, 0.14, 0.17, FUR2, 0, -0.06, -0.2, 0.4);
  bl(head, 0.05, 0.035, 0.03, glossy(0x111418), 0, -0.02, -0.29);
  const jaw = ap(head, 0, -0.12, -0.1);
  mbox(jaw, 0.17, 0.05, 0.17, FUR2, 0, -0.01, -0.09, 0.35);
  mbox(jaw, 0.14, 0.015, 0.13, material(0x3a1020), 0, 0.02, -0.09, 0.3);
  for (const s of [-1, 1]) cone(head, 0.015, 0.05, material(0xf6f1e4), s * 0.06, -0.15, -0.27, 6).rotation.x = PI;
  for (const s of [-1, 1]) bl(head, 0.06, 0.06, 0.04, FUR, s * 0.15, 0.15, 0.04);
  const eyes = glare(head, 0.085, 0.04, -0.152, 0.045, 0.016, 0x6fd8ff, { brow: 0x263248, turn: 0.4, k: 3.6, angle: 0.5, browW: 2 });
  // 頭盔：額甲 + 金脊 + 冰晶冠
  const helm = pivot(head, 0, 0.12, -0.02);
  mbox(helm, 0.37, 0.08, 0.3, ARM, 0, 0, 0, 0.3);
  mbox(helm, 0.39, 0.025, 0.32, GOLD, 0, -0.04, 0, 0.3);
  mbox(helm, 0.04, 0.06, 0.32, GOLD, 0, 0.05, 0, 0.3);
  for (const k of [-1, 0, 1]) crystal(helm, 0.035, 0.12 - Math.abs(k) * 0.03, ICE, k * 0.1, 0.12, 0.02, -0.25, -k * 0.35);
  const snow = particles(sc, 24, { color: 0xffffff, size: 0.05, r: 0.8, h: 1.8, y0: 0.0, speed: 0.25, swirl: -1.0, mode: 'fall', opacity: 0.8 });
  const sparkle = particles(sc, 20, { color: 0xffd86a, size: 0.06, r: 0.35, h: 0.8, y0: 0.7, z0: -0.4, speed: 0.6, swirl: 2.2, opacity: 0.95 });
  const ring = shockRing(g, 0xffd86a);
  const ring2 = shockRing(g, 0x8fe8ff);
  glowRing(g, 3.0, 0xffd86a, 0.25);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const jk = jumpK(info);
    const k = sp(info);
    const s = sig(info);
    const ph = t * 5;
    const sw = Math.sin(ph) * 0.45 * moving;
    legs[0].l.rotation.x = sw - jk * 0.5;
    legs[1].l.rotation.x = -sw - jk * 0.5;
    legs.forEach((L, i) => (L.kn.rotation.x = Math.max(0, Math.cos(ph + (i ? PI : 0))) * 0.6 * moving + jk * 0.8));
    root.position.set(0, Math.abs(Math.sin(ph)) * 0.025 * moving, 0);
    root.rotation.set(0, 0, 0);
    hips.rotation.set(0, Math.sin(ph) * 0.06 * moving, Math.sin(ph) * 0.04 * moving);
    const br = Math.sin(t * 1.6);
    torso.rotation.set(-0.08 - moving * 0.08, -Math.sin(ph) * 0.08 * moving, 0);
    torso.scale.set(1 + br * 0.01, 1 + br * 0.015, 1 + br * 0.01);
    arms.forEach((A, i) => {
      A.a.rotation.set(-sw * 0.8 * (i ? -1 : 1) + 0.05, 0, (i ? 1 : -1) * (0.12 + br * 0.02) * -1);
      A.el.rotation.set(0.25 + moving * 0.2 + jk * 0.6, 0, 0);
    });
    head.rotation.set(0.05, Math.sin(t * 0.5) * 0.2 * (1 - moving), 0);
    jaw.rotation.x = 0;
    let flare = 0, slamK = 0;
    if (k >= 0) {
      const raise = ramp(k, 0.02, 0.36);
      const slam = ramp(k, 0.4, 0.52);
      const back = ramp(k, 0.8, 0.99);
      const up = raise * (1 - slam);
      const down = slam * (1 - back);
      arms.forEach((A) => {
        A.a.rotation.x += up * 2.9 + down * 1.25;
        A.a.rotation.z *= 1 - up * 0.8;
        A.el.rotation.x += up * 0.3 - down * 0.2;
      });
      torso.rotation.x += up * 0.22 - down * 0.45;
      head.rotation.x += -up * 0.2 + down * 0.15;
      jaw.rotation.x = -(up * 0.3 + down * 0.4);
      root.position.y -= down * 0.1;
      legs.forEach((L) => {
        L.l.rotation.x -= down * 0.45;
        L.kn.rotation.x += down * 0.7;
      });
      flare = up + down * 1.5;
      slamK = bump(k, 0.5, 0.98);
      ring(slamK, 0.3 + ramp(k, 0.5, 0.98) * 2.2);
      ring2(bump(k, 0.55, 0.99) * 0.8, 0.2 + ramp(k, 0.55, 0.99) * 1.6);
    } else {
      ring(0, 1);
      ring2(0, 1);
    }
    coreMat.emissiveIntensity = 2.6 + Math.sin(t * 2.4) * 0.6 + flare * 3;
    coreHot.emissiveIntensity = 3.2 + flare * 3;
    rays.rotation.z = t * 0.6;
    rays.scale.setScalar(1 + flare * 0.6);
    snow.update(t, 0.6);
    sparkle.update(t * (1 + s), 0.4 + flare, 1 + slamK * 3);
    blink(eyes, t, blinkOff);
  };
  return finish(g, { move: 'walk', fidgets: ['look'], dur: 3.8 });
}

// ======================================================================
// 🐉 Solstice Leviathan（Eternal 里程碑）：天上長身巨獸、極光漸變鰭、水晶皇冠、星星眼
// ======================================================================
const FIN_SHAPE = [[0, 0], [-0.08, 0.14], [-0.22, 0.32], [-0.36, 0.42], [-0.34, 0.3], [-0.42, 0.24], [-0.38, 0.12], [-0.46, 0.06], [-0.4, 0]];
const SIDE_FIN = [[0, 0.08], [0.3, 0.14], [0.62, 0.06], [0.9, -0.12], [0.78, -0.18], [0.7, -0.32], [0.55, -0.26], [0.42, -0.42], [0.3, -0.3], [0.14, -0.34], [0, -0.16]];
const FLUKE = [[0, 0.06], [0.22, 0.04], [0.46, 0.16], [0.62, 0.1], [0.55, -0.04], [0.62, -0.26], [0.4, -0.16], [0.2, -0.08], [0, -0.06]];
function solsticeLeviathan() {
  const g = new THREE.Group();
  const S = 2.0;
  const sc = pivot(g);
  sc.scale.setScalar(S);
  const N = 13, STEP = 0.16;
  const CY = 0.62;
  const skinT = starSkinTex();
  const SKIN = new THREE.MeshStandardMaterial({ map: skinT, emissiveMap: skinT, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.25 });
  const BELLY = metal(0xd8b25a, { roughness: 0.35 });
  const FIN = auroraMat(1.2, 0.82);
  const ICE = ice(0xcff6ff, 0.85, 1.1);
  const GOLD = metal(0xffc93c, { roughness: 0.25 });
  const starM = ownGlow(0xfff6d0, 3.4);
  const R = (i) => 0.17 * (1 - Math.pow(i / N, 1.2) * 0.8) * (i < 2 ? 0.9 + i * 0.05 : 1);
  const root = ap(sc, 0, CY, 0);
  const fins = [];
  const segs = chain(root, N, STEP, (s, i) => {
    const r = R(i);
    bl(s, r, r * 0.95, STEP * 0.85, SKIN, 0, 0, STEP * 0.5);
    bl(s, r * 0.72, r * 0.45, STEP * 0.72, BELLY, 0, -r * 0.58, STEP * 0.5);
    if (i % 2 === 0 && i < N - 1) {
      const f = slab(s, FIN_SHAPE, 0.012, 0, { key: 'xxLevFin', plane: 'side', bevel: 0.005, extra: FIN, smooth: true });
      f.scale.setScalar(r * 2.6);
      f.position.set(0, r * 0.75, STEP * 0.15);
      f.userData.keep = true;
      fins.push(f);
    }
  }, { z0: 0.12 });
  // 胸鰭（大翼鰭）+ 腹鰭
  const sideFins = [];
  for (const [i, len] of [[1, 1.0], [6, 0.6]]) {
    for (const s of [-1, 1]) {
      const w = slabWing(segs[i], s, s * R(i) * 0.7, -R(i) * 0.25, STEP * 0.4, len, [{ shape: SIDE_FIN, key: 'xxLevSide', m: FIN, depth: 0.012, bevel: 0.005, smooth: true }]);
      sideFins.push({ w, i, s });
    }
  }
  // 尾鰭
  const tailEnd = ap(segs[N - 1], 0, 0, STEP);
  for (const s of [-1, 1]) {
    const w = slabWing(tailEnd, s, 0, 0, 0.02, 0.9, [{ shape: FLUKE, key: 'xxLevFluke', m: FIN, depth: 0.012, bevel: 0.005, smooth: true }]);
    w.p.rotation.set(0, s * -0.9, 0);
  }
  // 頭
  const head = ap(root, 0, 0, 0);
  bl(head, 0.17, 0.15, 0.2, SKIN, 0, 0.01, -0.06);
  const snout = pivot(head, 0, -0.01, -0.2);
  mbox(snout, 0.2, 0.11, 0.26, SKIN, 0, 0.01, -0.08, 0.4);
  mbox(snout, 0.16, 0.03, 0.22, BELLY, 0, -0.04, -0.08, 0.3);
  const jaw = ap(head, 0, -0.07, -0.08);
  mbox(jaw, 0.17, 0.05, 0.3, SKIN, 0, -0.02, -0.16, 0.35);
  mbox(jaw, 0.14, 0.015, 0.26, material(0x3a1450), 0, 0.008, -0.16, 0.3);
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) cone(snout, 0.01, 0.04, material(0xf3f6ff), s * 0.07, -0.06, -0.18 + j * 0.06, 5).rotation.x = PI;
  const eyes = glare(head, 0.1, 0.05, -0.19, 0.05, 0.016, 0xffe27a, { brow: 0x8fe0ff, turn: 0.5, k: 3.6, angle: 0.4, browW: 2, socket: 0x05081a });
  // 額上星星眼
  const starEye = ap(head, 0, 0.1, -0.17);
  starEye.rotation.x = -0.5;
  mesh(starEye, starGeo(4, 0.018, 0.06, 0.012), starM, 0, 0, 0);
  bl(starEye, 0.02, 0.02, 0.012, ownGlow(0xffffff, 4), 0, 0, -0.008);
  // 水晶皇冠：金圈 + 7 支冰晶尖向後掃
  const crown = ap(head, 0, 0.1, 0.02);
  crown.rotation.x = 0.55;
  torus(crown, 0.13, 0.016, GOLD).rotation.x = PI / 2;
  const CICE = ice(0x8fe0ff, 0.9, 1.3);
  for (let i = 0; i < 7; i++) {
    const th = (i / 6) * PI;
    const hh = 0.07 + (3 - Math.abs(i - 3)) * 0.035;
    crystal(crown, 0.022, hh, CICE, Math.cos(th) * 0.13, hh * 0.8, Math.sin(th) * 0.09, 0, -Math.cos(th) * 0.45);
  }
  // 長鬚（極光色）
  for (const s of [-1, 1]) taper(snout, [[s * 0.08, -0.01, -0.16], [s * 0.2, -0.03, -0.12], [s * 0.32, -0.1, 0.0], [s * 0.38, -0.2, 0.18]], 0.012, 0.003, FIN, 14, 5);
  // 極光帶（簽名先出）
  const ribbonM = new THREE.MeshBasicMaterial({ map: ribbonTex(), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const ribbons = [];
  for (let i = 0; i < 3; i++) {
    const rb = mesh(root, ribbonGeo(), ribbonM, 0, 0.8, 0.6 + i * 0.5);
    rb.userData.keep = true;
    rb.scale.set(1.6, 0.7, 1);
    rb.visible = false;
    ribbons.push(rb);
  }
  const dust = particles(sc, 26, { color: 0x9ffff0, size: 0.07, r: 0.6, h: 1.4, y0: 0.0, z0: 1.0, speed: 0.3, swirl: 1.2, opacity: 0.85 });
  const dust2 = particles(sc, 20, { color: 0xd9a0ff, size: 0.07, r: 0.7, h: 1.5, y0: 0.0, z0: 0.6, speed: 0.25, swirl: -1.0, opacity: 0.85 });
  const ring = shockRing(g, 0x7fffe0);
  const blinkOff = Math.random() * 3;
  g.userData.animate = (t, moving = 0, info) => {
    const k = sp(info);
    const s = sig(info);
    const jk = jumpK(info);
    const spd = 1.6 + moving * 2.2;
    const amp = 0.1 + moving * 0.08;
    let rear = 0, roar = 0, curl = 0;
    if (k >= 0) {
      rear = ramp(k, 0.02, 0.3) * (1 - ramp(k, 0.8, 0.99));
      roar = bump(k, 0.25, 0.85);
      curl = rear;
    }
    root.position.set(0, CY + Math.sin(t * 1.2) * 0.05 + rear * 0.35 + jk * 0.15, 0);
    root.rotation.set(rear * 0.7 - moving * 0.05, Math.sin(t * 0.5) * 0.08 * (1 - moving), Math.sin(t * 0.9) * 0.05);
    segs.forEach((sg, i) => {
      sg.rotation.set(Math.sin(t * spd - i * 0.55) * amp - curl * (i < 6 ? 0.2 : -0.05), Math.sin(t * spd * 0.6 - i * 0.4) * 0.06, 0);
    });
    head.rotation.set(-rear * 0.35 + Math.sin(t * spd + 0.6) * 0.04, 0, 0);
    jaw.rotation.x = -roar * 0.5;
    sideFins.forEach(({ w, i, s: side }) => {
      w.set(Math.sin(t * (2 + moving * 2) - i * 0.4) * 0.35 + rear * 0.5 - 0.15, 0.15 - rear * 0.15, 0);
    });
    FIN.emissiveIntensity = 1.2 + Math.sin(t * 2) * 0.2 + s * 2.2;
    fins.forEach((f, i) => f.scale.y = f.scale.x * (1 + Math.sin(t * 3 - i) * 0.06 + s * 0.4));
    starM.emissiveIntensity = 3.2 + Math.sin(t * 3) * 0.6 + s * 3;
    starEye.rotation.z = t * 0.8;
    ribbonM.opacity = roar * 0.75;
    ribbons.forEach((rb, i) => {
      rb.visible = roar > 0.02;
      rb.position.set(Math.sin(t * 1.3 + i * 2) * 0.25, 0.55 + roar * 0.45 + i * 0.12, 0.4 + i * 0.55);
      rb.rotation.set(0, PI / 2 + Math.sin(t * 0.8 + i) * 0.4, Math.sin(t * 1.7 + i) * 0.2);
      rb.scale.set(1.4 + i * 0.3, 0.3 + roar * 0.8, 1);
    });
    dust.update(t * (1 + s * 1.5), 0.4 + s * 0.6, 1 + s);
    dust2.update(t * (1 + s * 1.5), 0.4 + s * 0.6, 1 + s);
    ring(bump(k >= 0 ? k : 0, 0.3, 0.9) * 0.7, 0.5 + (k >= 0 ? ramp(k, 0.3, 0.9) : 0) * 2.4);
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
// 👾 遊蕩怪物（唔係寵物）：animate(t, moving 0–1, state 'idle'|'chase'|'hit'|'dead')
//    hit = 向後彈 + 閃白；dead = 散開／塌落嘅姿勢；每隻自己一份物料（閃白唔會影響其他隻）
// ======================================================================
const stateOf = (s) => (typeof s === 'string' ? s : s && typeof s === 'object' && typeof s.state === 'string' ? s.state : 'idle');
const ownMat = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...extra });
// 閃白：hit 時一閃一閃
function flashMats(list, t, on) {
  const f = on ? 0.55 + 0.45 * Math.sin(t * 40) : 0;
  for (const m of list) {
    m.emissive.setRGB(f, f, f);
    m.emissiveIntensity = 1;
  }
}
// glare() 用 cache 物料 → 換做自己一份（死咗可以熄）
function ownEyes(eyes, c, k) {
  const m = ownGlow(c, k);
  eyes.forEach((e) => e.traverse((o) => o.isMesh && o.material.emissiveIntensity >= 1.5 && (o.material = m)));
  return m;
}

// 🔮 hexBauble：爛咗嘅深紫聖誕波小鬼：爛金屬蓋、爪腳、品紅色裂縫眼
function hexBauble() {
  const g = new THREE.Group();
  const root = ap(g);
  const body = ap(root, 0, 0.62, 0);
  const SHELL = ownMat(0x2a0f3a, { metalness: 0.55, roughness: 0.18, side: THREE.DoubleSide });
  const CAP = ownMat(0x7a6438, { metalness: 0.75, roughness: 0.45 });
  const LEG = ownMat(0x1a1420, { metalness: 0.6, roughness: 0.4 });
  const crackM = ownGlow(0xff2bd6, 2.2);
  const coreM = ownGlow(0xc21aff, 1.2);
  const R = 0.42;
  bl(body, R * 0.86, R * 0.86, R * 0.86, coreM, 0, 0, 0); // 入面發光核（裂開先見到）
  const surf = (x, y, out = 1.01) => [x, y, -Math.sqrt(Math.max(0, R * R - x * x - y * y)) * out];
  const halves = [-1, 1].map((s) => {
    const h = ap(body);
    mesh(h, geo('xxBaubleHalf' + s, () => new THREE.SphereGeometry(R, 22, 16, s > 0 ? PI / 2 : -PI / 2, PI)), SHELL);
    // 裂縫（喺殼面嘅鋸齒線）
    tube(h, [[s * 0.01, 0.4], [s * 0.07, 0.3], [s * 0.03, 0.2], [s * 0.1, 0.12]].map(([x, y]) => surf(x, y)), 0.01, crackM, { seg: 10, radial: 4 });
    tube(h, [[s * 0.22, 0.3], [s * 0.3, 0.18], [s * 0.27, 0.04], [s * 0.36, -0.08], [s * 0.3, -0.2]].map(([x, y]) => surf(x, y, 1.012)), 0.01, crackM, { seg: 12, radial: 4 });
    // 裂縫眼（鋸齒形）
    const eye = pivot(h, ...surf(s * 0.15, 0.07, 1.0));
    eye.rotation.set(-0.18, s * 0.38, s * -0.35);
    slab(eye, [[-0.09, 0.0], [-0.03, 0.035], [0.0, 0.012], [0.04, 0.04], [0.09, -0.005], [0.03, -0.02], [-0.01, -0.035], [-0.05, -0.012]], 0.02, 0, { key: 'xxBaubEye', plane: 'front', bevel: 0.004, extra: crackM, smooth: false }).scale.set(1.25, 1.6, 1);
    // 鋸齒裂口
    const mouth = pivot(h, ...surf(s * 0.005, -0.15, 1.0));
    mouth.rotation.set(0.36, s * 0.22, 0);
    slab(mouth, [[0, 0.015], [s * 0.05, -0.025], [s * 0.1, 0.015], [s * 0.15, -0.025], [s * 0.2, 0.012], [s * 0.19, -0.02], [s * 0.15, -0.065], [s * 0.1, -0.025], [s * 0.05, -0.065], [0, -0.025]], 0.02, 0, { key: 'xxBaubMouth' + s, plane: 'front', bevel: 0.004, extra: crackM, smooth: false });
    return h;
  });
  // 爛金屬蓋 + 斷咗嘅掛鈎
  const cap = ap(body, 0, R - 0.02, 0);
  cyl(cap, 0.12, 0.15, 0.12, CAP, 0, 0.05, 0, 12);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    const c = cone(cap, 0.025, 0.06 + (i % 3) * 0.03, CAP, Math.cos(a) * 0.13, 0.13, Math.sin(a) * 0.13, 4);
    c.rotation.z = Math.cos(a) * 0.3;
  }
  const hook = torus(cap, 0.06, 0.013, CAP, 0.02, 0.17, 0, PI * 1.2);
  hook.rotation.set(0, 0.3, 0.5);
  // 爪腳（四隻，似蜘蛛）
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const l = ap(body, sx * 0.24, -0.26, sz * 0.15);
    taper(l, [[0, 0, 0], [sx * 0.16, 0.06, 0], [sx * 0.28, -0.12, 0], [sx * 0.32, -0.36, 0]], 0.035, 0.012, LEG, 12, 6);
    cone(l, 0.014, 0.06, crackM, sx * 0.32, -0.38, 0, 5).rotation.x = PI;
    return { l, sx, sz };
  });
  // 兩塊碎殼繞住飛
  const orbit = ap(body);
  for (let i = 0; i < 2; i++) {
    const m = mesh(orbit, geo('xxShard', () => new THREE.SphereGeometry(0.12, 6, 4, 0, 1.1, 0.4, 0.9)), SHELL, (i ? 1 : -1) * 0.58, 0.2 - i * 0.3, 0);
    m.rotation.set(i, i * 2, 0.5);
  }
  bakeAll(g);
  const mats = [SHELL, CAP, LEG];
  g.userData.height = 1.25;
  g.userData.animate = (t, moving = 0, state) => {
    const st = stateOf(state);
    const chase = st === 'chase' ? 1 : 0;
    const mv = Math.max(moving, chase);
    const dead = st === 'dead';
    const hit = st === 'hit';
    const sp2 = 6 + chase * 10;
    body.position.set(0, 0.62 + Math.abs(Math.sin(t * sp2)) * 0.04 * mv + Math.sin(t * 2) * 0.02, 0);
    body.rotation.set(-0.25 * chase + Math.sin(t * sp2) * 0.04 * mv, Math.sin(t * 0.8) * 0.2 * (1 - mv), Math.sin(t * sp2 * 0.5) * 0.08 * mv);
    halves.forEach((h) => {
      h.position.set(0, 0, 0);
      h.rotation.set(0, 0, 0);
    });
    cap.position.set(0, R - 0.02, 0);
    cap.rotation.set(0, 0, 0);
    legs.forEach(({ l, sx, sz }, i) => {
      const ph = t * sp2 * 1.4 + i * PI * 0.5;
      l.rotation.set(Math.sin(ph) * 0.4 * mv * -sz, sx * (sz < 0 ? -0.5 : 0.5) + Math.cos(ph) * 0.25 * mv, Math.max(0, Math.sin(ph)) * 0.35 * mv * -sx);
    });
    orbit.rotation.set(0.3, t * (1.2 + chase * 3), 0);
    let glow = 1 + chase * 0.6 + Math.sin(t * 5) * 0.15;
    if (hit) {
      body.rotation.x += 0.45;
      body.position.z += 0.12;
      body.position.y += 0.05;
    }
    if (dead) {
      body.position.set(0, 0.32, 0);
      body.rotation.set(0.15, 0, 0);
      halves[0].position.set(-0.14, 0, 0);
      halves[0].rotation.set(0, 0.2, 0.9);
      halves[1].position.set(0.14, 0, 0);
      halves[1].rotation.set(0, -0.2, -0.9);
      cap.position.set(0.35, -0.22, -0.3);
      cap.rotation.set(1.2, 0, 0.6);
      legs.forEach(({ l, sx }) => l.rotation.set(0, 0, -sx * 1.2));
      orbit.rotation.set(0, 0, 0);
      glow = 0.15;
    }
    crackM.emissiveIntensity = 2.2 * glow;
    coreM.emissiveIntensity = 1.2 * glow * (dead ? 0.3 : 1);
    flashMats(mats, t, hit);
  };
  return g;
}

// 💡 snarlLight：一嚿亂糟糟嘅黑電線 + 一閃一閃嘅燈泡（有啲紅）+ 電線觸手腳 + 一粒大燈泡「眼」
function snarlLight() {
  const g = new THREE.Group();
  const root = ap(g);
  const body = ap(root, 0, 0.8, 0);
  const WIRE = ownMat(0x18221a, { roughness: 0.45, metalness: 0.3 });
  const SOCK = ownMat(0x2a2f2c, { metalness: 0.6, roughness: 0.4 });
  const knotGeo = (p, q) => geo(`xxKnot${p}${q}`, () => new THREE.TorusKnotGeometry(0.24, 0.022, 90, 5, p, q));
  [[2, 3, 0, 0], [3, 5, 1.1, 0.6], [2, 5, 0.5, 1.7]].forEach(([p, q, rx, ry], i) => {
    const m = mesh(body, knotGeo(p, q), WIRE);
    m.rotation.set(rx, ry, 0);
    m.scale.set(1.1, 0.95, 1.05 + i * 0.08);
  });
  // 燈泡：5 份物料（紅最多），一閃一閃
  const COLS = [0xff2020, 0xff2020, 0xffc23a, 0x3aa8ff, 0x46ff7a];
  const bulbMats = COLS.map((c) => ownGlow(c, 2));
  for (let i = 0; i < 14; i++) {
    const u = hash(i + 3) * 2 - 1;
    const a = hash(i + 17) * PI * 2;
    const r = Math.sqrt(1 - u * u);
    const d = new THREE.Vector3(Math.cos(a) * r, u * 0.85, Math.sin(a) * r);
    if (d.z < -0.6 && Math.abs(d.y) < 0.4) d.z = 0.2; // 前面留位俾大眼
    d.normalize();
    const bp = pivot(body, d.x * 0.3, d.y * 0.3, d.z * 0.3);
    bp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    cyl(bp, 0.018, 0.018, 0.03, SOCK, 0, 0.01, 0, 6);
    bl(bp, 0.024, 0.045, 0.024, bulbMats[i % bulbMats.length], 0, 0.055, 0);
  }
  // 大燈泡眼（C9 款）+ 直瞳 + 電線眉
  const eyeP = ap(body, 0, 0.04, -0.3);
  eyeP.rotation.x = -PI / 2;
  const eyeM = ownGlow(0xff5a2a, 2.6);
  cyl(eyeP, 0.07, 0.07, 0.07, SOCK, 0, 0.0, 0, 10);
  const bulb = ap(eyeP, 0, 0.04, 0);
  mesh(bulb, geo('xxC9', () => new THREE.LatheGeometry([[0.0, 0], [0.08, 0.0], [0.13, 0.08], [0.12, 0.17], [0.07, 0.25], [0.0, 0.27]].map(([x, y]) => new THREE.Vector2(x, y)), 14)), eyeM);
  mbox(bulb, 0.022, 0.012, 0.12, INK, 0, 0.27, 0, 0.3); // 直瞳（泡頂 = 正面）
  for (const s of [-1, 1]) tube(body, [[s * 0.02, 0.22, -0.36], [s * 0.1, 0.17, -0.37], [s * 0.2, 0.22, -0.3]], 0.018, WIRE, { seg: 6, radial: 4 });
  // 電線觸手腳 × 6
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + PI / 6;
    const l = ap(body, Math.cos(a) * 0.18, -0.16, Math.sin(a) * 0.18);
    taper(l, [[0, 0, 0], [0.18, -0.05, 0], [0.34, -0.32, 0.02], [0.4, -0.64, 0]], 0.026, 0.008, WIRE, 14, 5);
    bl(l, 0.02, 0.02, 0.02, bulbMats[i % 2 ? 0 : 2], 0.4, -0.64, 0);
    legs.push({ l, a });
  }
  // 拖住嘅插頭尾
  const plug = ap(body, 0, -0.05, 0.3);
  tube(plug, [[0, 0, 0], [0, -0.1, 0.18], [0.05, -0.35, 0.3], [0.03, -0.62, 0.38]], 0.014, WIRE, { seg: 10, radial: 4 });
  mbox(plug, 0.07, 0.1, 0.05, SOCK, 0.03, -0.68, 0.38, 0.2);
  for (const s of [-1, 1]) mbox(plug, 0.01, 0.05, 0.012, metal(0xc9b26a), 0.03 + s * 0.02, -0.75, 0.38, 0.2);
  bakeAll(g);
  const mats = [WIRE, SOCK];
  g.userData.height = 1.25;
  g.userData.animate = (t, moving = 0, state) => {
    const st = stateOf(state);
    const chase = st === 'chase' ? 1 : 0;
    const mv = Math.max(moving, chase);
    const dead = st === 'dead';
    const hit = st === 'hit';
    const spd = 5 + chase * 7;
    body.position.set(0, 0.8 + Math.sin(t * spd * 2) * 0.03 * mv + Math.sin(t * 1.6) * 0.02, 0);
    body.rotation.set(-0.2 * chase, Math.sin(t * 0.7) * 0.25 * (1 - mv), Math.sin(t * spd) * 0.06 * mv);
    legs.forEach(({ l, a }, i) => {
      const ph = t * spd + i * 2.1;
      l.rotation.set(0, -a + Math.sin(ph) * 0.3 * mv, Math.max(0, Math.sin(ph)) * 0.35 * mv + Math.sin(t * 1.5 + i) * 0.04);
    });
    plug.rotation.set(Math.sin(t * 2) * 0.1, Math.sin(t * 1.3) * 0.3, 0);
    bulb.scale.setScalar(1 + chase * 0.12 + Math.sin(t * 6) * 0.03 * chase);
    let eye = 2.4 + chase * 1.5 + Math.sin(t * 3) * 0.3;
    bulbMats.forEach((m, i) => {
      const on = Math.sin(t * (2.2 + i * 0.7 + chase * 6) + i * 1.9) > (chase ? -0.2 : 0.1);
      m.emissiveIntensity = on ? 2.2 : 0.15;
    });
    if (hit) {
      body.rotation.x += 0.4;
      body.position.z += 0.12;
      bulbMats.forEach((m) => (m.emissiveIntensity = 4));
    }
    if (dead) {
      body.position.set(0, 0.28, 0);
      body.rotation.set(0.25, 0, 0.15);
      legs.forEach(({ l, a }) => l.rotation.set(0, -a, 1.0));
      bulbMats.forEach((m) => (m.emissiveIntensity = 0.05));
      eye = 0.15;
    }
    eyeM.emissiveIntensity = eye;
    eyeM.color.setHex(dead ? 0x3a1a14 : 0xff5a2a);
    flashMats(mats, t, hit);
  };
  return g;
}

// ☃️ snowgrump：一嚿污糟雪 + 冰、駝背、煤炭牙、樹枝手、嬲嬲藍眼
function snowgrump() {
  const g = new THREE.Group();
  const root = ap(g);
  const dirtTex = canvasTex(64, (x, s) => {
    x.fillStyle = '#c9ccd0';
    x.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) {
      x.fillStyle = hash(i + 5) < 0.5 ? '#8f8a82' : '#a9a49c';
      x.globalAlpha = 0.3 + hash(i) * 0.5;
      x.beginPath();
      x.arc(hash(i + 9) * s, hash(i + 13) * s, 1 + hash(i + 21) * 3.5, 0, PI * 2);
      x.fill();
    }
  });
  const SNOW = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.95 });
  const SNOW2 = ownMat(0xa8a49d, { roughness: 1 });
  const COAL = flatMat(0x161414, { roughness: 0.6 });
  const TWIG = ownMat(0x4a3020, { roughness: 0.9 });
  const ICE = ice(0x9fd8ff, 0.85, 0.5);
  const body = ap(root);
  bl(body, 0.48, 0.5, 0.44, SNOW, 0, 0.7, 0.05);
  bl(body, 0.4, 0.3, 0.38, SNOW, 0, 0.38, 0.02);
  bl(body, 0.3, 0.28, 0.28, SNOW2, 0.12, 1.0, 0.25); // 駝背
  bl(body, 0.12, 0.1, 0.1, SNOW2, -0.3, 0.55, -0.3);
  bl(body, 0.1, 0.08, 0.1, SNOW2, 0.35, 0.82, -0.2);
  for (let i = 0; i < 5; i++) crystal(body, 0.06, 0.16 + (i % 2) * 0.08, ICE, (i - 2) * 0.12, 1.08 + (2 - Math.abs(i - 2)) * 0.06, 0.32, 0.6, -(i - 2) * 0.35);
  // 頭（駝向前）
  const head = ap(body, 0, 1.15, -0.25);
  bl(head, 0.32, 0.28, 0.3, SNOW, 0, 0, 0);
  const eyes = glare(head, 0.12, 0.05, -0.285, 0.06, 0.022, 0x48c8ff, { brow: SNOW2, turn: 0.35, k: 3.4, angle: 0.55, browW: 1.9 });
  const eyeMat = ownEyes(eyes, 0x48c8ff, 3.4);
  // 口：深色 + 煤炭牙（上下參差）
  const jaw = ap(head, 0, -0.1, -0.22);
  mbox(jaw, 0.3, 0.09, 0.08, ownMat(0x141016), 0, 0, -0.02, 0.4);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.045;
    chunk(jaw, 0.022, 0.03 + (i % 2) * 0.01, 0.02, COAL, x, 0.03, -0.06, i, i * 2);
    if (i % 2) chunk(jaw, 0.02, 0.028, 0.02, COAL, x + 0.02, -0.035, -0.06, i * 3, i);
  }
  crystal(head, 0.04, 0.12, ICE, -0.12, 0.25, 0.05, 0.2, 0.4);
  crystal(head, 0.03, 0.09, ICE, 0.1, 0.26, 0.08, 0.3, -0.5);
  // 樹枝手
  const arms = [-1, 1].map((s) => {
    const a = ap(body, s * 0.42, 0.85, -0.05);
    taper(a, [[0, 0, 0], [s * 0.22, -0.12, -0.05], [s * 0.36, -0.36, -0.1], [s * 0.42, -0.6, -0.12]], 0.04, 0.02, TWIG, 12, 6);
    taper(a, [[s * 0.25, -0.16, -0.06], [s * 0.36, -0.12, -0.12], [s * 0.42, -0.04, -0.12]], 0.014, 0.005, TWIG, 6, 4);
    for (const k of [-1, 0, 1]) taper(a, [[s * 0.42, -0.6, -0.12], [s * (0.42 + k * 0.06), -0.7, -0.16], [s * (0.43 + k * 0.1), -0.78, -0.14 - Math.abs(k) * 0.02]], 0.014, 0.004, TWIG, 6, 4);
    return a;
  });
  // 兩隻短雪腳
  const feet = [-1, 1].map((s) => {
    const f = ap(root, s * 0.2, 0.16, 0);
    bl(f, 0.16, 0.16, 0.18, SNOW2, 0, 0, -0.02);
    return f;
  });
  bakeAll(g);
  const mats = [SNOW, SNOW2, TWIG];
  const blinkOff = Math.random() * 3;
  g.userData.height = 1.55;
  g.userData.animate = (t, moving = 0, state) => {
    const st = stateOf(state);
    const chase = st === 'chase' ? 1 : 0;
    const mv = Math.max(moving, chase);
    const dead = st === 'dead';
    const hit = st === 'hit';
    const ph = t * (4.5 + chase * 3);
    const br = Math.sin(t * 1.8);
    root.scale.set(1, 1, 1);
    body.position.set(0, Math.abs(Math.sin(ph)) * 0.04 * mv, 0);
    body.rotation.set(-0.12 * chase + Math.sin(ph * 2) * 0.03 * mv, 0, Math.sin(ph) * 0.09 * mv);
    body.scale.set(1 + br * 0.015, 1 + br * 0.02, 1);
    feet.forEach((f, i) => f.position.set((i ? 1 : -1) * 0.2, 0.16 + Math.max(0, Math.sin(ph + i * PI)) * 0.08 * mv, Math.sin(ph + i * PI) * 0.12 * mv));
    arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      a.rotation.set(Math.sin(ph + i * PI) * 0.4 * mv + chase * 0.9 + Math.sin(t * 1.2 + i) * 0.05, 0, -s * (0.1 + chase * 0.2) + Math.sin(t * 9 + i) * 0.08 * chase);
    });
    head.rotation.set(0.05 * chase, Math.sin(t * 0.9) * 0.2 * (1 - mv), Math.sin(t * 2.6) * 0.06);
    jaw.position.y = -0.1 - Math.max(0, Math.sin(t * (chase ? 8 : 1.5))) * 0.03;
    let eye = 3.2 + chase * 1.2 + Math.sin(t * 2.2) * 0.3;
    if (hit) {
      body.rotation.x += 0.35;
      body.position.z += 0.12;
      head.rotation.x -= 0.2;
    }
    if (dead) {
      root.scale.set(1.3, 0.38, 1.3);
      body.rotation.set(0.1, 0, 0.12);
      arms.forEach((a, i) => a.rotation.set(0.4, 0, (i ? -1 : 1) * 1.1));
      head.rotation.set(0.5, 0.2, 0.2);
      eye = 0.1;
    }
    eyeMat.emissiveIntensity = eye;
    blink(eyes, t, blinkOff);
    flashMats(mats, t, hit);
  };
  return g;
}

export const MONSTER_MODELS = { hexBauble, snarlLight, snowgrump };

// 預覽用：一開始就係 'chase'／'hit'／'dead'（預覽工具唔識俾 state）
const forceState = (fn, st) => () => {
  const g = fn();
  const a = g.userData.animate;
  g.userData.animate = (t, m) => a(t, st === 'chase' ? 1 : m, st);
  return g;
};
export const MONSTER_PREVIEW = {
  hexBaubleChase: forceState(hexBauble, 'chase'),
  hexBaubleHit: forceState(hexBauble, 'hit'),
  hexBaubleDead: forceState(hexBauble, 'dead'),
  snarlLightChase: forceState(snarlLight, 'chase'),
  snarlLightHit: forceState(snarlLight, 'hit'),
  snarlLightDead: forceState(snarlLight, 'dead'),
  snowgrumpChase: forceState(snowgrump, 'chase'),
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
  const HELM = material(0xc98f22, { metalness: 0.3, roughness: 0.45 });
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
  mbox(torso, 0.62, 0.66, 0.44, COAT, 0, 0.33, 0, 0.35);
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
  // 頭：獾面（白面 + 兩條黑紋經過眼）
  const head = ap(torso, 0, 0.82, -0.04);
  // 獾面：黑底 + 中間一條白紋由鼻去到頭頂 + 白頰；眼喺黑紋入面
  mbox(head, 0.32, 0.28, 0.32, BLACK, 0, 0, 0, 0.4);
  mbox(head, 0.33, 0.2, 0.26, GREY, 0, -0.02, 0.05, 0.4); // 後腦灰毛（老咗）
  mbox(head, 0.1, 0.3, 0.335, WHITE, 0, 0.005, -0.005, 0.45);
  for (const s of [-1, 1]) mbox(head, 0.09, 0.12, 0.22, WHITE, s * 0.125, -0.08, -0.06, 0.45);
  const snt = pivot(head, 0, -0.06, -0.18);
  snt.rotation.x = 0.12;
  mbox(snt, 0.15, 0.11, 0.18, BLACK, 0, 0, -0.03, 0.4);
  mbox(snt, 0.08, 0.115, 0.185, WHITE, 0, 0.002, -0.03, 0.4);
  bl(head, 0.04, 0.03, 0.03, glossy(0x111111), 0, -0.05, -0.305);
  const eyes = glare(head, 0.088, 0.03, -0.162, 0.03, 0.011, 0xffb84d, { brow: 0xd5d5d5, turn: 0.3, k: 1.8, angle: 0.22, browW: 2.3, socket: 0x0a0a0a });
  whiskers(head, 0.07, -0.075, -0.29, 0.2, 0xbdbdbd);
  const beard = cone(head, 0.07, 0.16, WHISK, 0, -0.19, -0.18, 7);
  beard.rotation.x = PI + 0.25;
  for (const s of [-1, 1]) {
    bl(head, 0.055, 0.05, 0.03, GREY, s * 0.15, 0.1, 0.05);
    bl(head, 0.035, 0.03, 0.02, WHITE, s * 0.15, 0.1, 0.03);
  }
  const jaw = ap(head, 0, -0.125, -0.15);
  mbox(jaw, 0.1, 0.03, 0.12, WHITE, 0, 0, -0.04, 0.35);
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
  bakeAll(g);
  const blinkOff = Math.random() * 3;
  g.userData.height = 1.9;
  g.userData.animate = (t, talking = 0) => {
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
  const g2 = gear(g, 0.26, metal(0x8a6a30), 0.85, 0.85 + 0.7, 2.85, { teeth: 8, depth: 0.08, hubMat: IRON2 });
  g2.rotation.y = PI / 2;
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
