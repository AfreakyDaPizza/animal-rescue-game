// 🔫 Snowy Bunker：手上拎住嘅槍／近戰／掟嘅嘢（Issue #33；家長 2026-12-05 批咗寫實槍）
// 小朋友：「make the reloads aims the guns more cooler and you can also add melees」
//   🎯 右鍵瞄準：槍移去正中，望落照門／紅點／全息；4x／8x 鏡 = 黑圈狙擊畫面（scopeOverlay）
//   🔄 換彈：彈匣款（除彈匣 → 左手攞新嗰個 → 插入 → 拉槍機）、霰彈一粒粒塞、雙管拗開、M249 開蓋換彈箱、弓搭箭、火焰槍換油缸
//   💥 後座力（槍跳 + 鏡頭跳）、槍口火光、彈殼飛出、曳光彈、打中火花／冰碎／彈孔
//   🔪 近戰：左鍵輕擊（左右交替揮），右鍵重擊（舉高 → 劈落）
//
// API（見 src/bunker/API.md 第 3 節）：
//   const hand = createGunHand({ camera, scene, play });
//   hand.equip(stack | null)          // 背包一格；stack.ammo（彈匣入面幾多粒）冇就當滿；換彈會改 stack.ammo
//   hand.update(dt, input, time)      // input = { fireHeld, firePressed, aimHeld, reloadPressed, moving, sprinting, sliding, airborne,
//                                     //           reserve(type) → n, takeAmmo(type, n) → 攞到幾多 }
//   hand.onShot  = ({ origin, dirs, damage, headMult, range, kind, gunId, suppressed }) => {}   // 每粒彈一個 dir；bunker.js 計打中
//   hand.onMelee = ({ origin, dir, range, arc, damage, heavy, weaponId }) => {}
//   hand.onThrow = ({ id, origin, velocity }) => {}   // bunker.js 自己減背包數量
//   hand.impact(point, normal, { monster })   // bunker.js 計完打中邊，叫返嚟整火花／冰碎／彈孔（曳光彈會飛到嗰度）
//   hand.takeKick() → { pitch, yaw }   // 呢格嘅鏡頭後座力（弧度，加落 bunker.js 自己嘅望向角度；正 pitch = 向上望）
//   hand.fovMul, hand.aiming, hand.reloading, hand.scopeOverlay, hand.spread（腰射準心闊度，弧度）, hand.info
//   hand.playUse(seconds, kind)   // 醫療／食嘢動畫（kind: 'heal'|'food'）；hand.cancelUse()
//   hand.dispose()
// ⚠️ 手上模型縮細咗 VIEW_SCALE 倍、放近鏡頭（咁先唔會插入牆）→ 拎住嘢嗰陣 camera.near 會設做 0.012（equip(null)／dispose 還原）

import * as THREE from 'three';
import { addSounds } from '../sound.js';
import { GUNS, MELEES, gunStats, CAMERA_KICK } from '../data/bunkerGuns.js';
import { ITEMS } from './items.js';
import { buildGunModel, shellCasing, buildThrowable } from './gunModels.js';

const PI = Math.PI;
const VIEW_SCALE = 0.35;
const NEAR = 0.012;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const seg = (p, a, b) => ease((p - a) / (b - a));
const bump = (p, a, m, b) => (p < a || p > b ? 0 : p < m ? ease((p - a) / (m - a)) : 1 - ease((p - m) / (b - m)));
const rand = (a, b) => a + Math.random() * (b - a);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------- 聲效 ----------------
addSounds({
  bkPistol: (t, { tone, noise }) => {
    noise(t, 0.14, { vol: 0.45, freq: 2200, q: 0.7, type: 'bandpass' });
    noise(t, 0.08, { vol: 0.3, freq: 5000, type: 'highpass' });
    tone(170, t, 0.09, { type: 'sawtooth', vol: 0.12, slide: 0.4 });
  },
  bkHeavyPistol: (t, { tone, noise }) => {
    noise(t, 0.28, { vol: 0.6, freq: 1500, q: 0.6, type: 'bandpass' });
    noise(t, 0.1, { vol: 0.35, freq: 4500, type: 'highpass' });
    tone(110, t, 0.2, { type: 'sawtooth', vol: 0.2, slide: 0.35 });
  },
  bkSmg: (t, { tone, noise }) => {
    noise(t, 0.09, { vol: 0.38, freq: 2600, q: 0.7, type: 'bandpass' });
    tone(150, t, 0.06, { type: 'square', vol: 0.08, slide: 0.5 });
  },
  bkRifle: (t, { tone, noise }) => {
    noise(t, 0.2, { vol: 0.5, freq: 2400, type: 'lowpass' });
    noise(t, 0.06, { vol: 0.3, freq: 6000, type: 'highpass' });
    tone(95, t, 0.14, { type: 'sawtooth', vol: 0.17, slide: 0.45 });
  },
  bkHeavyRifle: (t, { tone, noise }) => {
    noise(t, 0.26, { vol: 0.58, freq: 1900, type: 'lowpass' });
    noise(t, 0.07, { vol: 0.32, freq: 5200, type: 'highpass' });
    tone(75, t, 0.18, { type: 'sawtooth', vol: 0.22, slide: 0.4 });
  },
  bkLmg: (t, { tone, noise }) => {
    noise(t, 0.18, { vol: 0.5, freq: 2000, type: 'lowpass' });
    tone(85, t, 0.12, { type: 'sawtooth', vol: 0.18, slide: 0.5 });
  },
  bkShotgun: (t, { tone, noise }) => {
    noise(t, 0.45, { vol: 0.75, freq: 1400, type: 'lowpass' });
    noise(t, 0.09, { vol: 0.4, freq: 4000, type: 'highpass' });
    tone(60, t, 0.3, { type: 'sine', vol: 0.4, slide: 0.5 });
  },
  bkSniper: (t, { tone, noise }) => {
    noise(t, 0.08, { vol: 0.5, freq: 7000, type: 'highpass' });
    noise(t, 0.8, { vol: 0.65, freq: 1100, type: 'lowpass' });
    tone(55, t, 0.5, { type: 'sine', vol: 0.45, slide: 0.55 });
    noise(t + 0.25, 0.6, { vol: 0.12, freq: 600, type: 'lowpass' });
  },
  bkSuppressed: (t, { tone, noise }) => {
    noise(t, 0.08, { vol: 0.28, freq: 900, q: 1.2, type: 'bandpass' });
    tone(260, t, 0.04, { type: 'triangle', vol: 0.05, slide: 0.6 });
  },
  bkBow: (t, { tone, noise }) => {
    tone(190, t, 0.18, { type: 'triangle', vol: 0.2, slide: 0.6 });
    noise(t, 0.2, { vol: 0.15, freq: 3000, type: 'highpass' });
  },
  bkBowDraw: (t, { tone }) => tone(80, t, 0.45, { type: 'sawtooth', vol: 0.03, slide: 1.4 }),
  bkFlame: (t, { noise }) => {
    noise(t, 0.14, { vol: 0.16, freq: 650, type: 'lowpass' });
    noise(t, 0.1, { vol: 0.05, freq: 3000, type: 'bandpass' });
  },
  bkDry: (t, { tone }) => tone(2600, t, 0.025, { type: 'square', vol: 0.06 }),
  bkMagOut: (t, { tone, noise }) => {
    tone(700, t, 0.04, { type: 'square', vol: 0.06 });
    noise(t, 0.06, { vol: 0.12, freq: 2500, type: 'bandpass' });
  },
  bkMagIn: (t, { tone, noise }) => {
    noise(t, 0.04, { vol: 0.2, freq: 3500, type: 'bandpass' });
    tone(1100, t, 0.03, { type: 'square', vol: 0.08 });
    tone(520, t + 0.02, 0.05, { type: 'square', vol: 0.06 });
  },
  bkBoltBack: (t, { tone, noise }) => {
    noise(t, 0.05, { vol: 0.18, freq: 2000, type: 'bandpass' });
    tone(820, t, 0.04, { type: 'square', vol: 0.06, slide: 0.7 });
  },
  bkBoltFwd: (t, { tone, noise }) => {
    noise(t, 0.05, { vol: 0.22, freq: 2800, type: 'bandpass' });
    tone(1300, t, 0.03, { type: 'square', vol: 0.08 });
    tone(600, t + 0.02, 0.04, { type: 'square', vol: 0.05 });
  },
  bkShellIn: (t, { tone, noise }) => {
    noise(t, 0.05, { vol: 0.14, freq: 1800, type: 'bandpass' });
    tone(900, t + 0.02, 0.03, { type: 'triangle', vol: 0.06 });
  },
  bkPump: (t, { noise, tone }) => {
    noise(t, 0.08, { vol: 0.25, freq: 1600, type: 'bandpass' });
    tone(400, t, 0.05, { type: 'square', vol: 0.05 });
    noise(t + 0.14, 0.08, { vol: 0.28, freq: 2200, type: 'bandpass' });
    tone(700, t + 0.14, 0.04, { type: 'square', vol: 0.06 });
  },
  bkBreak: (t, { noise, tone }) => {
    noise(t, 0.06, { vol: 0.2, freq: 1400, type: 'bandpass' });
    tone(350, t, 0.06, { type: 'square', vol: 0.05 });
  },
  bkHiss: (t, { noise }) => noise(t, 0.5, { vol: 0.12, freq: 4000, type: 'highpass' }),
  bkSwing: (t, { noise }) => noise(t, 0.22, { vol: 0.2, freq: 1200, q: 0.8, type: 'bandpass' }),
  bkHeavySwing: (t, { noise, tone }) => {
    noise(t, 0.35, { vol: 0.28, freq: 700, q: 0.7, type: 'bandpass' });
    tone(110, t, 0.2, { type: 'triangle', vol: 0.06, slide: 0.6 });
  },
  bkEquip: (t, { noise, tone }) => {
    noise(t, 0.06, { vol: 0.1, freq: 1800, type: 'bandpass' });
    tone(500, t + 0.05, 0.04, { type: 'square', vol: 0.04 });
  },
  bkPin: (t, { tone }) => {
    tone(2400, t, 0.04, { type: 'triangle', vol: 0.06 });
    tone(1800, t + 0.05, 0.05, { type: 'triangle', vol: 0.05 });
  },
  bkThrow: (t, { noise }) => noise(t, 0.2, { vol: 0.15, freq: 900, type: 'bandpass' }),
  bkTink: (t, { tone }) => {
    tone(3200 + Math.random() * 900, t, 0.05, { type: 'sine', vol: 0.025 });
    tone(4600, t + 0.06, 0.03, { type: 'sine', vol: 0.012 });
  },
  bkImpact: (t, { noise }) => noise(t, 0.05, { vol: 0.08, freq: 3000, type: 'bandpass' }),
  bkIceHit: (t, { tone, noise }) => {
    noise(t, 0.06, { vol: 0.12, freq: 5000, type: 'highpass' });
    tone(2100, t, 0.05, { type: 'triangle', vol: 0.04, slide: 0.7 });
  },
});
const GUN_SOUND = { pistol: 'bkPistol', heavyPistol: 'bkHeavyPistol', smg: 'bkSmg', rifle: 'bkRifle', heavyRifle: 'bkHeavyRifle', lmg: 'bkLmg', shotgun: 'bkShotgun', sniper: 'bkSniper', bow: 'bkBow', flame: 'bkFlame' };

// ---------------- 貼圖 ----------------
function radialTex(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function flashTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.translate(64, 64);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 64);
  g.addColorStop(0, 'rgba(255,255,240,1)');
  g.addColorStop(0.2, 'rgba(255,220,120,0.95)');
  g.addColorStop(0.5, 'rgba(255,140,30,0.45)');
  g.addColorStop(1, 'rgba(255,80,0,0)');
  x.fillStyle = g;
  for (let i = 0; i < 7; i++) {
    x.rotate((PI * 2) / 7);
    x.beginPath();
    x.moveTo(-7, 0);
    x.lineTo(0, -60 + (i % 2) * 22);
    x.lineTo(7, 0);
    x.fill();
  }
  x.beginPath();
  x.arc(0, 0, 22, 0, PI * 2);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function emojiTex(emoji) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#e8eef5';
  x.fillRect(0, 0, 64, 64);
  x.font = '44px serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(emoji || '📦', 32, 36);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------- 姿勢 ----------------
// 鏡頭空間（真實米；x 右、y 上、-z 前）；rot = 歐拉角（弧度）
const HIP = {
  rifle: { p: [0.19, -0.205, -0.33], r: [0, 0.035, 0] },
  pistol: { p: [0.13, -0.16, -0.38], r: [0, 0.03, 0] },
  bow: { p: [-0.02, -0.11, -0.6], r: [0, 0.05, 0.3] },
  melee: { p: [0.2, -0.22, -0.3], r: [0.95, -0.2, -0.3] },
  throw: { p: [0.18, -0.17, -0.3], r: [0.2, 0, 0] },
  item: { p: [0.17, -0.18, -0.32], r: [0.25, -0.2, 0] },
};
const SPRINT = {
  rifle: { p: [-0.04, -0.06, 0.05], r: [-0.5, 0.62, 0.42] },
  pistol: { p: [0.0, -0.04, 0.06], r: [0.75, 0.1, 0.0] },
  bow: { p: [0.05, -0.06, 0.05], r: [-0.3, 0.6, 0.1] },
  melee: { p: [0.02, -0.04, 0.05], r: [0.35, 0.2, -0.1] },
  throw: { p: [0, -0.05, 0.05], r: [0.4, 0, 0] },
  item: { p: [0, -0.05, 0.05], r: [0.4, 0, 0] },
};
const PISTOLS = new Set(['glock', 'deagle']);
const TWO_HAND_MELEE = new Set(['bat', 'fireAxe', 'katana', 'sledgehammer']);
const STAB_MELEE = new Set(['knife']);
const BLADES = new Set(['knife', 'machete', 'katana']);
const CHOP_MELEE = new Set(['icePick', 'fireAxe', 'sledgehammer']);
const MELEE_SUPPORT = { bat: -0.12, fireAxe: -0.16, katana: -0.17, sledgehammer: -0.14 };

export function createGunHand({ camera, scene, play = () => {} }) {
  const hand = {
    onShot: null, onMelee: null, onThrow: null,
    fovMul: 1, aiming: false, reloading: false, scopeOverlay: false, spread: 0, info: null,
  };
  // ---- 場景物件 ----
  const holder = new THREE.Group();
  holder.scale.setScalar(VIEW_SCALE);
  holder.visible = false;
  camera.add(holder);
  if (!camera.parent) scene.add(camera);
  const rig = new THREE.Group();
  holder.add(rig);
  const flipper = new THREE.Group();
  flipper.rotation.y = PI;
  rig.add(flipper);
  const fx = new THREE.Group();
  fx.name = 'gunHandFx';
  scene.add(fx);
  const muzzleLight = new THREE.PointLight(0xffb347, 0, 9, 2);
  fx.add(muzzleLight);

  // 手（手套 + 衫袖）
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2c2d30, roughness: 0.85, metalness: 0.05 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2f4a66, roughness: 0.75, metalness: 0.05 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.95 });
  const gloveGeo = new THREE.BoxGeometry(0.052, 0.075, 0.085);
  const fingerGeo = new THREE.BoxGeometry(0.056, 0.03, 0.05);
  const armGeo = new THREE.CylinderGeometry(0.04, 0.052, 1, 14, 1, true).translate(0, 0.5, 0);
  const cuffGeo = new THREE.CylinderGeometry(0.047, 0.047, 0.05, 12).translate(0, 0.025, 0);
  const puffGeo = new THREE.TorusGeometry(0.044, 0.012, 6, 14).rotateX(PI / 2);
  function makeHand() {
    const g = new THREE.Group();
    const palm = new THREE.Mesh(gloveGeo, gloveMat);
    g.add(palm);
    const f = new THREE.Mesh(fingerGeo, gloveMat);
    f.position.set(0, -0.01, 0.045);
    g.add(f);
    g.traverse((m) => (m.frustumCulled = false));
    return g;
  }
  function makeArm() {
    const g = new THREE.Group();
    const a = new THREE.Mesh(armGeo, sleeveMat);
    const c = new THREE.Mesh(cuffGeo, cuffMat);
    g.add(a, c);
    // 羽絨褸一圈圈（似 puffer jacket）
    for (const y of [0.09, 0.17, 0.25, 0.33]) {
      const r = new THREE.Mesh(puffGeo, sleeveMat);
      r.position.y = y;
      g.add(r);
    }
    g.traverse((m) => (m.frustumCulled = false));
    g.userData.sleeve = a;
    return g;
  }
  const hands = { R: makeHand(), L: makeHand() };
  const arms = { R: makeArm(), L: makeArm() };
  holder.add(arms.R, arms.L);
  const SHOULDER = { R: V(0.34, -0.46, 0.12), L: V(-0.3, -0.46, 0.08) };

  // 槍口火（貼喺模型）
  const flashMat = new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  function makeFlash() {
    const g = new THREE.Group();
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), flashMat);
    g.add(front);
    for (const r of [0, PI / 2]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.28), flashMat);
      side.rotation.set(PI / 2, 0, r);
      side.position.z = 0.1;
      g.add(side);
    }
    g.visible = false;
    g.traverse((m) => (m.frustumCulled = false));
    return g;
  }

  // ---- 世界 FX pools ----
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const arrowTracerMat = new THREE.MeshBasicMaterial({ color: 0x5b4636 });
  const tracerGeo = new THREE.BoxGeometry(0.012, 0.012, 1).translate(0, 0, -0.5);
  const tracers = [];
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(tracerGeo, tracerMat);
    m.visible = false;
    m.frustumCulled = false;
    fx.add(m);
    tracers.push({ m, live: false, start: V(), dir: V(), cam: V(), camDir: V(), d: 0, max: 0, speed: 0, len: 0, born: 0 });
  }
  const sparkTex = radialTex([[0, 'rgba(255,255,230,1)'], [0.35, 'rgba(255,200,90,0.9)'], [1, 'rgba(255,120,0,0)']]);
  const puffTex = radialTex([[0, 'rgba(255,255,255,0.9)'], [0.5, 'rgba(220,235,255,0.4)'], [1, 'rgba(200,220,255,0)']]);
  const fireTex = radialTex([[0, 'rgba(255,255,220,1)'], [0.3, 'rgba(255,190,70,0.9)'], [0.65, 'rgba(255,90,20,0.5)'], [1, 'rgba(120,20,0,0)']]);
  const sparks = [];
  for (let i = 0; i < 90; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.visible = false;
    fx.add(s);
    sparks.push({ s, live: false, v: V(), life: 0, age: 0, size: 0, grav: 0, grow: 0 });
  }
  const chipGeo = new THREE.TetrahedronGeometry(0.035);
  const chipMat = new THREE.MeshStandardMaterial({ color: 0xcfeeff, emissive: 0x3a7fb0, emissiveIntensity: 0.4, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 });
  const chips = [];
  for (let i = 0; i < 70; i++) {
    const m = new THREE.Mesh(chipGeo, chipMat);
    m.visible = false;
    fx.add(m);
    chips.push({ m, live: false, v: V(), spin: V(), age: 0, life: 0 });
  }
  const holeMat = new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(10,10,12,1)'], [0.45, 'rgba(25,25,30,0.9)'], [0.7, 'rgba(80,80,90,0.35)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const holeGeo = new THREE.PlaneGeometry(0.07, 0.07);
  const holes = [];
  let holeNext = 0;
  for (let i = 0; i < 60; i++) {
    const m = new THREE.Mesh(holeGeo, holeMat.clone());
    m.visible = false;
    fx.add(m);
    holes.push({ m, age: 0 });
  }
  const casings = [];
  for (let i = 0; i < 30; i++) casings.push({ m: null, kind: '', live: false, v: V(), spin: V(), age: 0, floor: 0, landed: false });
  const flames = [];
  for (let i = 0; i < 140; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.visible = false;
    fx.add(s);
    flames.push({ s, live: false, v: V(), age: 0, life: 0 });
  }

  // ---- 狀態 ----
  const st = {
    stack: null, id: null, kind: 'none', def: null, stats: null, model: null, ud: null, flash: null, pose: 'rifle',
    aim: 0, sprint: 0, equip: 0, fireCd: 0, cycle: null, reload: null, slideT: 0, slideLock: false,
    heat: 0, kickTarget: { p: 0, y: 0 }, kickCur: { p: 0, y: 0 }, kickOut: { p: 0, y: 0 }, sinceShot: 9,
    recoilZ: 0, recoilX: 0, recoilY: 0, recoilRoll: 0,
    phase: 0, swayX: 0, swayY: 0, prevYaw: null, prevPitch: 0,
    melee: null, meleeSide: 1, throwA: null, use: null, draw: 0, drawSound: 0,
    flashT: 0, firingFlame: 0, aimWas: false, fireWasHeld: false, dryOnce: false, savedNear: null,
    lastTime: 0,
  };
  const tmpV = V();
  const tmpV2 = V();
  const camPos = V();
  const camFwd = V();
  const camRight = V();
  const camUp = V();
  const tmpM = new THREE.Matrix4();

  function setNear(on) {
    if (on && st.savedNear == null && camera.near > NEAR) {
      st.savedNear = camera.near;
      camera.near = NEAR;
      camera.updateProjectionMatrix();
    } else if (!on && st.savedNear != null) {
      camera.near = st.savedNear;
      st.savedNear = null;
      camera.updateProjectionMatrix();
    }
  }

  function clearModel() {
    if (st.model) {
      flipper.remove(st.model);
      st.model.traverse((m) => {
        // 幾何／材質係 gunModels.js 共用嘅（cache），唔好 dispose
      });
    }
    st.model = null;
    st.ud = null;
    st.flash = null;
  }

  // ================= equip =================
  hand.equip = (stack) => {
    if (stack && st.stack === stack && st.id === stack.id && st.attKey === JSON.stringify(stack.att || {})) return;
    clearModel();
    st.reload = null;
    st.cycle = null;
    st.melee = null;
    st.throwA = null;
    st.use = null;
    st.draw = 0;
    st.slideLock = false;
    st.stack = stack || null;
    st.id = stack?.id || null;
    st.attKey = JSON.stringify(stack?.att || {});
    if (!stack) {
      st.kind = 'none';
      holder.visible = false;
      setNear(false);
      hand.info = null;
      return;
    }
    const id = stack.id;
    if (GUNS[id]) {
      st.kind = 'gun';
      st.def = GUNS[id];
      st.stats = gunStats(id, stack.att || {});
      if (stack.ammo == null) stack.ammo = st.stats.mag;
      st.pose = id === 'bocek' ? 'bow' : PISTOLS.has(id) ? 'pistol' : 'rifle';
      st.model = buildGunModel(id, { attachments: stack.att || {} });
      st.ud = st.model.userData;
      st.flash = makeFlash();
      st.flash.position.copy(st.ud.muzzle);
      st.model.add(st.flash);
      if (st.ud.parts.slide && stack.ammo <= 0) st.slideLock = true;
      if (st.ud.parts.arrow) st.ud.parts.arrow.visible = stack.ammo > 0;
    } else if (MELEES[id]) {
      st.kind = 'melee';
      st.def = MELEES[id];
      st.stats = null;
      st.pose = 'melee';
      st.model = buildGunModel(id);
      st.ud = st.model.userData;
      if (BLADES.has(id)) st.model.rotation.z = -1.25; // 刀身塊面向住鏡頭（唔係得條邊）
    } else {
      const it = ITEMS[id];
      st.def = it || { name: id };
      st.stats = null;
      if (it?.kind === 'throwable') {
        st.kind = 'throw';
        st.pose = 'throw';
        st.model = buildThrowable(id);
      } else {
        st.kind = 'item';
        st.pose = 'item';
        st.model = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), [
          ...Array(4).fill(new THREE.MeshStandardMaterial({ color: 0xcfd8e3, roughness: 0.6 })),
          new THREE.MeshStandardMaterial({ map: emojiTex(it?.emoji), roughness: 0.6 }),
          new THREE.MeshStandardMaterial({ map: emojiTex(it?.emoji), roughness: 0.6 }),
        ]);
        box.position.set(0, 0.03, 0.02);
        st.model.add(box);
      }
      st.ud = { parts: {}, support: V(), sight: { y: 0, z: 0, relief: 0.2 }, muzzle: V(0, 0, 0.1) };
      st.model.userData = st.ud;
    }
    st.model.traverse((m) => (m.frustumCulled = false));
    flipper.add(st.model);
    st.model.add(hands.R, hands.L);
    holder.visible = true;
    st.equip = 0;
    st.aim = 0;
    setNear(true);
    play('bkEquip');
  };

  // ================= 射擊 =================
  function camBasis() {
    camera.updateMatrixWorld();
    camera.getWorldPosition(camPos);
    camFwd.set(0, 0, -1).transformDirection(camera.matrixWorld);
    camRight.set(1, 0, 0).transformDirection(camera.matrixWorld);
    camUp.set(0, 1, 0).transformDirection(camera.matrixWorld);
  }
  function modelToWorld(p, out) {
    st.model.updateWorldMatrix(true, false);
    return out.copy(p).applyMatrix4(st.model.matrixWorld);
  }
  function aimE() {
    return ease(st.aim);
  }
  function currentSpread(input) {
    const s = st.stats;
    const a = aimE();
    let k = lerp(s.spread, s.adsSpread, a);
    if (input.moving) k *= a > 0.5 ? 1.4 : 1.6;
    if (input.airborne) k *= 2.4;
    if (input.sliding) k *= 1.3;
    return k * (1 + st.heat * (a > 0.5 ? 0.6 : 1));
  }
  function shoot(input, power = 1) {
    const s = st.stats;
    const stack = st.stack;
    stack.ammo = Math.max(0, (stack.ammo || 0) - 1);
    st.fireCd = 60 / s.rpm;
    st.sinceShot = 0;
    camBasis();
    const spread = currentSpread(input) * (st.id === 'bocek' ? lerp(3, 1, power) : 1);
    const dirs = [];
    for (let i = 0; i < s.pellets; i++) {
      const r = Math.sqrt(Math.random()) * spread;
      const a = Math.random() * PI * 2;
      dirs.push(camFwd.clone().addScaledVector(camRight, Math.cos(a) * r).addScaledVector(camUp, Math.sin(a) * r).normalize());
    }
    const dmg = s.damage * (st.id === 'bocek' ? lerp(0.35, 1, power) : 1);
    hand.onShot?.({ origin: camPos.clone(), dirs, damage: dmg, headMult: s.headMult, range: s.range, kind: s.kind, gunId: st.id, suppressed: !!s.quiet });
    // ---- FX ----
    const muzzleW = modelToWorld(st.ud.muzzle, V());
    if (s.kind === 'fire') {
      for (let i = 0; i < 4; i++) spawnFlame(muzzleW, dirs[0], s.range);
      muzzleLight.color.setHex(0xff7a1a);
      muzzleLight.position.copy(muzzleW);
      muzzleLight.intensity = 3.2 + Math.random() * 1.4;
      st.firingFlame = 0.12;
      if (Math.random() < 0.6) play('bkFlame');
    } else {
      if (!s.quiet && s.kind !== 'arrow') {
        st.flashT = 0.055;
        st.flash.visible = true;
        st.flash.rotation.z = Math.random() * PI;
        const sc = (s.pellets > 1 ? 1.5 : st.pose === 'pistol' ? 0.8 : 1.1) * rand(0.85, 1.2);
        st.flash.scale.setScalar(sc);
        muzzleLight.color.setHex(0xffb347);
        muzzleLight.position.copy(muzzleW);
        muzzleLight.intensity = 6 * sc;
      }
      const nT = Math.min(dirs.length, 3);
      for (let i = 0; i < nT; i++) spawnTracer(muzzleW, camPos, dirs[i], s.range, s.kind === 'arrow');
      play(s.quiet ? 'bkSuppressed' : GUN_SOUND[s.sound] || 'bkRifle');
      // 彈殼：自動／半自動即刻飛；拉栓／泵動等拉嘅時候先飛
      if (st.ud.eject && !s.bolt && st.def.reloadStyle !== 'break') ejectCasing(s.pellets > 1 ? 'shell' : st.id === 'm249' || st.def.ammo === 'rifleAmmo' || st.def.ammo === 'sniperAmmo' ? 'big' : 'brass');
    }
    // ---- 後座力 ----
    const a = aimE();
    const kick = s.recoil * (CAMERA_KICK[st.id] || 0) * lerp(1, 0.6, a); // 📷 淨係 CAMERA_KICK 入面嘅槍先彈鏡頭
    st.kickTarget.p += kick * rand(0.85, 1.15);
    st.kickTarget.y += kick * rand(-0.45, 0.45);
    st.heat = Math.min(1.6, st.heat + (s.pellets > 1 ? 0.6 : 0.18));
    const vis = s.kind === 'fire' ? 0.15 : 1;
    st.recoilZ += (st.pose === 'pistol' ? 0.035 : 0.05) * vis * lerp(1, 0.6, a) * (s.pellets > 1 || s.sound === 'sniper' ? 1.8 : 1);
    st.recoilX += s.recoil * (st.pose === 'pistol' ? 3.2 : 1.6) * vis * lerp(1, 0.45, a);
    st.recoilY += rand(-1, 1) * s.recoil * 0.6 * vis;
    st.recoilRoll += rand(-1, 1) * s.recoil * 1.2 * vis;
    if (st.ud.parts.slide) {
      st.slideT = 0.08;
      if (stack.ammo <= 0) st.slideLock = true;
    }
    // 拉栓／泵動
    if (s.bolt > 0 && stack.ammo > 0) st.cycle = { t: -0.07, dur: s.bolt, type: st.ud.parts.pump ? 'pump' : 'bolt', s: {} };
    if (st.ud.parts.arrow && stack.ammo <= 0) st.ud.parts.arrow.visible = false;
  }

  // ================= 換彈 =================
  function startReload(input) {
    const s = st.stats;
    const stack = st.stack;
    if (st.reload || stack.ammo >= s.mag) return false;
    if ((input.reserve?.(st.def.ammo) || 0) <= 0) return false;
    const style = st.def.reloadStyle;
    const empty = stack.ammo <= 0;
    st.cycle = null;
    if (style === 'shell') st.reload = { style, t: 0, phase: 'enter', empty, n: 0, stop: false, shellT: 0, s: {} };
    else {
      let dur = s.reload * (empty ? 1 : 0.85);
      if (style === 'mag' && empty && (st.ud.parts.bolt || st.ud.parts.slide)) dur *= 1.1;
      st.reload = { style, t: 0, dur, empty, s: {} };
    }
    st.dryOnce = false;
    return true;
  }
  function giveAmmo(input, want) {
    const got = input.takeAmmo?.(st.def.ammo, want) || 0;
    st.stack.ammo = (st.stack.ammo || 0) + got;
    return got;
  }
  // 一次性事件（播聲 + 做嘢）：喺 p 過咗 at 就做一次
  const once = (r, key, p, at, fn) => {
    if (!r.s[key] && p >= at) {
      r.s[key] = true;
      fn();
    }
  };

  // ================= 拋彈殼 =================
  function ejectCasing(kind = 'brass', fromWorld = null) {
    if (!st.model) return;
    const c = casings.find((x) => !x.live) || casings[0];
    if (c.m && c.kind !== kind) {
      fx.remove(c.m);
      c.m = null;
    }
    if (!c.m) {
      c.m = shellCasing(kind);
      c.kind = kind;
      c.m.scale.setScalar(VIEW_SCALE);
      c.m.traverse((m) => (m.frustumCulled = false));
      fx.add(c.m);
    }
    const p = fromWorld || (st.ud.eject ? modelToWorld(st.ud.eject, V()) : modelToWorld(V(0, 0.05, 0.1), V()));
    camBasis();
    c.m.position.copy(p);
    c.m.rotation.set(Math.random() * PI, Math.random() * PI, 0);
    c.v.copy(camRight).multiplyScalar(rand(1.0, 1.6) * VIEW_SCALE * 2.2).addScaledVector(camUp, rand(1.2, 1.9) * VIEW_SCALE * 2.2).addScaledVector(camFwd, rand(-0.3, 0.2));
    c.spin.set(rand(-25, 25), rand(-25, 25), rand(-25, 25));
    c.age = 0;
    c.live = true;
    c.landed = false;
    c.m.visible = true;
    c.floor = camPos.y - 1.55;
  }

  // ================= 曳光彈 / FX =================
  function spawnTracer(muzzleW, origin, dir, range, arrow) {
    const t = tracers.find((x) => !x.live) || tracers[0];
    t.live = true;
    t.start.copy(muzzleW);
    t.cam.copy(origin);
    t.camDir.copy(dir);
    const far = tmpV.copy(origin).addScaledVector(dir, range);
    t.dir.copy(far).sub(muzzleW).normalize();
    t.max = far.distanceTo(muzzleW);
    t.d = 0;
    t.speed = arrow ? 140 : 420;
    t.len = arrow ? 0.75 : 3.2;
    t.born = performance.now();
    t.m.material = arrow ? arrowTracerMat : tracerMat;
    t.m.scale.set(arrow ? 0.5 : 1, arrow ? 0.5 : 1, t.len);
    t.m.visible = false;
  }
  function spawnSpark(p, v, { size = 0.06, life = 0.22, grav = 9, tex = sparkTex, add = true, color = 0xffffff, grow = 0 } = {}) {
    const s = sparks.find((x) => !x.live) || sparks[(Math.random() * sparks.length) | 0];
    s.live = true;
    s.s.position.copy(p);
    s.v.copy(v);
    s.age = 0;
    s.life = life;
    s.size = size;
    s.grav = grav;
    s.grow = grow;
    s.s.material.map = tex;
    s.s.material.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending;
    s.s.material.color.setHex(color);
    s.s.material.opacity = 1;
    s.s.scale.setScalar(size);
    s.s.visible = true;
  }
  function spawnChip(p, n) {
    const c = chips.find((x) => !x.live) || chips[(Math.random() * chips.length) | 0];
    c.live = true;
    c.m.position.copy(p);
    c.v.set(n.x * rand(1, 3) + rand(-1.5, 1.5), n.y * rand(1, 3) + rand(1, 3), n.z * rand(1, 3) + rand(-1.5, 1.5));
    c.spin.set(rand(-12, 12), rand(-12, 12), rand(-12, 12));
    c.age = 0;
    c.life = rand(0.5, 0.9);
    c.m.scale.setScalar(rand(0.5, 1.3));
    c.m.visible = true;
  }
  function spawnFlame(muzzleW, dir, range) {
    const f = flames.find((x) => !x.live) || flames[(Math.random() * flames.length) | 0];
    f.live = true;
    f.s.position.copy(muzzleW).addScaledVector(dir, rand(0, 0.3));
    const sp = rand(13, 17);
    f.v.copy(dir).multiplyScalar(sp).add(tmpV2.set(rand(-1, 1), rand(-0.6, 1.2), rand(-1, 1)));
    f.age = 0;
    f.life = (range / sp) * rand(0.75, 1.05);
    f.s.material.rotation = Math.random() * PI * 2;
    f.s.visible = true;
  }

  hand.impact = (point, normal, { monster } = {}) => {
    const p = V(point.x, point.y, point.z);
    const n = V(normal?.x || 0, normal?.y ?? 1, normal?.z || 0);
    // 曳光彈飛到呢度停
    const now = performance.now();
    for (const t of tracers) {
      if (!t.live || now - t.born > 150) continue;
      tmpV.copy(p).sub(t.cam).normalize();
      if (tmpV.dot(t.camDir) > 0.999) {
        t.dir.copy(p).sub(t.start).normalize();
        t.max = p.distanceTo(t.start);
        break;
      }
    }
    if (st.kind === 'gun' && st.stats?.kind === 'fire') return; // 火焰自己有粒子
    if (monster) {
      for (let i = 0; i < 6; i++) spawnChip(p, n);
      spawnSpark(p, V(0, 0.6, 0), { size: 0.35, life: 0.3, grav: 0, tex: puffTex, add: false, color: 0xe6f4ff, grow: 1.6 });
      for (let i = 0; i < 4; i++) spawnSpark(p, V(rand(-2, 2), rand(0, 3), rand(-2, 2)), { size: 0.08, life: 0.2, tex: puffTex, color: 0xaee3ff });
      play('bkIceHit');
    } else {
      for (let i = 0; i < 7; i++) spawnSpark(p, V(n.x * 3 + rand(-3, 3), n.y * 3 + rand(0, 3), n.z * 3 + rand(-3, 3)), { size: rand(0.03, 0.06), life: rand(0.12, 0.28) });
      spawnSpark(p, n.clone().multiplyScalar(0.5), { size: 0.18, life: 0.45, grav: -0.5, tex: puffTex, add: false, color: 0xbfc5cc, grow: 1.2 });
      const h = holes[holeNext++ % holes.length];
      h.m.position.copy(p).addScaledVector(n, 0.012);
      h.m.lookAt(tmpV.copy(h.m.position).add(n));
      h.m.rotation.z = Math.random() * PI;
      h.m.material.opacity = 1;
      h.m.scale.setScalar(st.stats?.pellets > 1 ? 0.6 : 1);
      h.m.visible = true;
      h.age = 0;
      if (Math.random() < 0.5) play('bkImpact');
    }
  };

  // ================= 醫療／食嘢動畫 =================
  hand.playUse = (seconds = 2, kind = 'heal') => {
    st.use = { t: 0, dur: seconds, kind };
  };
  hand.cancelUse = () => {
    st.use = null;
  };

  // ================= 鏡頭後座力 =================
  hand.takeKick = () => {
    const out = { pitch: st.kickOut.p, yaw: st.kickOut.y };
    st.kickOut.p = 0;
    st.kickOut.y = 0;
    return out;
  };

  // ================= 每格 =================
  const pose = { p: V(), r: V() };
  const addPose = (p, r, k = 1) => {
    if (p) pose.p.x += p[0] * k, pose.p.y += p[1] * k, pose.p.z += p[2] * k;
    if (r) pose.r.x += r[0] * k, pose.r.y += r[1] * k, pose.r.z += r[2] * k;
  };

  hand.update = (dt, input = {}, time = 0) => {
    dt = Math.min(dt, 0.05);
    updateFx(dt);
    // 鏡頭後座力（平滑去 target；停火之後慢慢回返）
    st.sinceShot += dt;
    const kp = st.kickCur.p;
    const ky = st.kickCur.y;
    st.kickCur.p += (st.kickTarget.p - st.kickCur.p) * Math.min(1, dt * 28);
    st.kickCur.y += (st.kickTarget.y - st.kickCur.y) * Math.min(1, dt * 28);
    if (st.sinceShot > 0.12) {
      const back = Math.min(1, dt * 5);
      st.kickTarget.p -= st.kickTarget.p * back * 0.85;
      st.kickTarget.y -= st.kickTarget.y * back * 0.85;
    }
    st.kickOut.p += st.kickCur.p - kp;
    st.kickOut.y += st.kickCur.y - ky;
    st.heat = Math.max(0, st.heat - dt * (st.sinceShot > 0.15 ? 3 : 0.8));

    if (st.kind === 'none' || !st.model) {
      hand.fovMul = 1;
      hand.aiming = false;
      hand.reloading = false;
      hand.scopeOverlay = false;
      hand.info = null;
      return;
    }
    st.equip = Math.min(1, st.equip + dt / 0.35);
    st.fireCd -= dt;
    st.slideT -= dt;
    if (st.flashT > 0) {
      st.flashT -= dt;
      if (st.flashT <= 0) st.flash.visible = false;
    }
    if (st.firingFlame > 0) st.firingFlame -= dt;
    muzzleLight.intensity *= Math.exp(-dt * (st.firingFlame > 0 ? 6 : 30));

    const aimPressed = input.aimHeld && !st.aimWas;
    st.aimWas = !!input.aimHeld;
    const ready = st.equip > 0.85 && !st.use;

    pose.p.set(0, 0, 0);
    pose.r.set(0, 0, 0);
    const P = st.ud.parts;
    const lh = { at: st.ud.support.clone(), show: true }; // 左手（模型空間）
    const rh = { at: V(0, 0, 0), show: true }; // 右手
    let partMag = null; // { off: Vector3（父空間位移）, rot, show }
    let boltZ = 0;
    let boltRot = 0;
    let pumpZ = 0;
    let coverRot = 0;
    let barrelsRot = 0;
    let shellPart = null;
    let aimBlock = false;

    // ======== 槍 ========
    if (st.kind === 'gun') {
      const s = st.stats;
      const R = st.reload;
      // 開火
      if (ready && st.id === 'bocek') {
        // 🏹 揸住拉弓，放手射
        if (!R && (st.stack.ammo || 0) > 0) {
          if (input.fireHeld) {
            if (st.draw === 0) play('bkBowDraw');
            st.draw = Math.min(1, st.draw + dt / 0.6);
          } else if (st.draw > 0) {
            if (st.draw > 0.15 && st.fireCd <= 0) shoot(input, st.draw);
            st.draw = 0;
          }
        } else st.draw = Math.max(0, st.draw - dt * 4);
        if ((st.stack.ammo || 0) <= 0 && !R) startReload(input);
      } else if (ready) {
        const trigger = s.auto ? input.fireHeld : input.firePressed;
        if (R && R.style === 'shell' && input.firePressed && st.stack.ammo > 0) R.stop = true; // 塞緊彈都可以停低開槍
        if (trigger && !R && !st.cycle && st.fireCd <= 0) {
          if ((st.stack.ammo || 0) > 0) shoot(input);
          else if (input.firePressed || !st.dryOnce) {
            play('bkDry');
            st.dryOnce = true;
            st.fireCd = 0.25;
            startReload(input);
          }
        }
        if (!input.fireHeld) st.dryOnce = false;
      }
      if (input.reloadPressed && ready && st.draw === 0) startReload(input);

      // ---- 換彈動畫 ----
      if (R) {
        aimBlock = true;
        const style = R.style;
        if (style === 'shell') {
          // 霰彈／Kar98k：一粒一粒塞
          const per = s.reload;
          R.t += dt;
          const isBolt = !!P.bolt;
          let tilt = 0;
          if (R.phase === 'enter') {
            const k = clamp(R.t / 0.28, 0, 1);
            tilt = ease(k);
            if (isBolt) {
              boltRot = -1.15 * seg(k, 0, 0.5);
              boltZ = -0.085 * seg(k, 0.45, 1);
              once(R, 'open', k, 0.5, () => play('bkBoltBack'));
            }
            if (k >= 1) {
              R.phase = 'load';
              R.t = 0;
            }
          } else if (R.phase === 'load') {
            tilt = 1;
            if (isBolt) {
              boltRot = -1.15;
              boltZ = -0.085;
            }
            const k = clamp(R.t / per, 0, 1);
            shellPart = { k, show: k < 0.8 };
            lh.at.set(P.shell ? P.shell.position.x : 0, (P.shell ? P.shell.position.y : 0) - 0.11 * (1 - seg(k, 0.1, 0.7)) - 0.03, (P.shell ? P.shell.position.z : 0.1) - 0.02);
            once(R, `in${R.n}`, k, 0.72, () => {
              play('bkShellIn');
              giveAmmo(input, 1);
            });
            if (k >= 1) {
              R.n++;
              R.t = 0;
              R.s = {};
              if (st.stack.ammo >= s.mag || (input.reserve?.(st.def.ammo) || 0) <= 0 || R.stop) {
                R.phase = 'exit';
              }
            }
          } else {
            const k = clamp(R.t / (R.empty && !isBolt ? 0.6 : 0.35), 0, 1);
            tilt = 1 - seg(k, 0.0, 0.5);
            if (isBolt) {
              boltRot = -1.15 * (1 - seg(k, 0.4, 0.8));
              boltZ = -0.085 * (1 - seg(k, 0.05, 0.4));
              once(R, 'close', k, 0.4, () => play('bkBoltFwd'));
            } else if (R.empty && P.pump) {
              pumpZ = -0.085 * bump(k, 0.4, 0.65, 0.95);
              once(R, 'rack', k, 0.4, () => play('bkPump'));
            }
            if (k >= 1) st.reload = null;
          }
          if (isBolt) addPose([0.02 * tilt, -0.02 * tilt, 0], [0.1 * tilt, -0.25 * tilt, -0.45 * tilt]);
          else addPose([-0.08 * tilt, 0.07 * tilt, 0.06 * tilt], [0.5 * tilt, 0.2 * tilt, 0.55 * tilt]);
        } else {
          R.t += dt;
          const p = clamp(R.t / R.dur, 0, 1);
          if (style === 'mag') {
            const tilt = seg(p, 0, 0.14) - seg(p, 0.86, 1);
            if (st.pose === 'pistol') addPose([-0.07 * tilt, 0.07 * tilt, 0.08 * tilt], [0.75 * tilt, 0.3 * tilt, 0.35 * tilt]);
            else addPose([-0.1 * tilt, 0.09 * tilt, 0.07 * tilt], [0.45 * tilt, 0.4 * tilt, 0.3 * tilt]);
            // 先拉出少少（睇到），跟住跌走；新彈匣由下面升上嚟
            const out = 0.25 * seg(p, 0.12, 0.2) + 0.75 * Math.pow(clamp((p - 0.2) / 0.13, 0, 1), 2);
            const inn = seg(p, 0.38, 0.6);
            const magOut = p < 0.35 ? out : 1 - inn;
            partMag = { d: magOut * 0.3, rot: magOut * 0.5, show: !(p > 0.33 && p < 0.37) };
            once(R, 'out', p, 0.14, () => play('bkMagOut'));
            if (p > 0.6 && p < 0.66) addPose([0, 0.012 * bump(p, 0.6, 0.62, 0.66), 0], [0.05 * bump(p, 0.6, 0.62, 0.66), 0, 0]);
            once(R, 'in', p, 0.6, () => {
              play('bkMagIn');
              giveAmmo(input, s.mag - st.stack.ammo);
            });
            // 左手：去彈匣 → 跟住落 → 攞新 → 插返
            const magBase = P.mag ? P.mag.position : V(0, -0.05, 0.15);
            const handOnMag = V(magBase.x + 0.0, magBase.y - 0.07 - magOut * 0.25, magBase.z + 0.01);
            const toMag = seg(p, 0.06, 0.14) * (1 - seg(p, 0.64, 0.76));
            lh.at.lerp(handOnMag, toMag);
            if (p > 0.31 && p < 0.4) lh.show = false;
            // 空倉：拉槍機／手槍滑套釋放
            if (R.empty) {
              if (P.bolt) {
                const pull = bump(p, 0.68, 0.75, 0.81);
                boltZ = -0.09 * pull;
                once(R, 'bb', p, 0.72, () => play('bkBoltBack'));
                once(R, 'bf', p, 0.79, () => play('bkBoltFwd'));
                const bp = P.bolt.position;
                lh.at.lerp(V(bp.x + 0.01, bp.y, bp.z - 0.02 + boltZ), bump(p, 0.62, 0.7, 0.86));
              }
              if (P.slide) {
                once(R, 'sr', p, 0.72, () => {
                  st.slideLock = false;
                  play('bkBoltFwd');
                });
              }
            }
          } else if (style === 'belt') {
            const tilt = seg(p, 0, 0.1) - seg(p, 0.9, 1);
            addPose([-0.03 * tilt, -0.03 * tilt, 0], [0.15 * tilt, 0.2 * tilt, 0.45 * tilt]);
            coverRot = 1.05 * (seg(p, 0.1, 0.22) - seg(p, 0.74, 0.82));
            once(R, 'co', p, 0.12, () => play('bkBreak'));
            const out = seg(p, 0.24, 0.42);
            const inn = seg(p, 0.46, 0.64);
            const magOut = p < 0.44 ? out : 1 - inn;
            partMag = { d: magOut * 0.32, rot: magOut * 0.3, show: !(p > 0.42 && p < 0.46) };
            once(R, 'out', p, 0.26, () => play('bkMagOut'));
            once(R, 'in', p, 0.64, () => {
              play('bkMagIn');
              giveAmmo(input, s.mag - st.stack.ammo);
            });
            once(R, 'cc', p, 0.81, () => play('bkBoltFwd'));
            const mb = P.mag.position;
            lh.at.lerp(V(mb.x + 0.02, mb.y - 0.08 - magOut * 0.3, mb.z), seg(p, 0.18, 0.24) * (1 - seg(p, 0.66, 0.7)));
            lh.at.lerp(V(0, 0.1, 0.18), bump(p, 0.68, 0.74, 0.86));
            if (R.empty && P.bolt) {
              boltZ = -0.08 * bump(p, 0.84, 0.88, 0.92);
              once(R, 'bb', p, 0.86, () => play('bkBoltBack'));
            }
          } else if (style === 'break') {
            barrelsRot = 0.6 * (seg(p, 0.0, 0.16) - seg(p, 0.76, 0.86));
            addPose([-0.04 * (seg(p, 0, 0.16) - seg(p, 0.8, 0.95)), 0.03, -0.05 * (seg(p, 0, 0.16) - seg(p, 0.8, 0.95))], [0.14 * seg(p, 0, 0.16) - 0.14 * seg(p, 0.76, 0.9) - 0.12 * bump(p, 0.84, 0.88, 0.96), 0.15 * (seg(p, 0, 0.16) - seg(p, 0.8, 0.95)), 0.3 * (seg(p, 0, 0.16) - seg(p, 0.8, 0.95))]);
            once(R, 'open', p, 0.08, () => play('bkBreak'));
            once(R, 'eject', p, 0.2, () => {
              const spent = 2 - Math.min(2, st.stack.ammo || 0);
              for (let i = 0; i < Math.max(1, spent); i++) ejectCasing('shell', modelToWorld(V((i ? 1 : -1) * 0.014, 0.06, 0.08), V()));
            });
            const k = seg(p, 0.3, 0.68);
            shellPart = { k, show: p > 0.28 && p < 0.7, from: V(0, 0.12, -0.05) };
            once(R, 's1', p, 0.5, () => play('bkShellIn'));
            once(R, 's2', p, 0.66, () => {
              play('bkShellIn');
              giveAmmo(input, s.mag - st.stack.ammo);
            });
            once(R, 'close', p, 0.84, () => play('bkBoltFwd'));
            lh.at.lerp(V(0, 0.08, 0.02), seg(p, 0.24, 0.32) * (1 - seg(p, 0.68, 0.76)));
          } else if (style === 'bow') {
            const k = seg(p, 0.05, 0.85);
            if (P.arrow) {
              P.arrow.visible = true;
              P.arrow.position.y = 0.02 - 0.22 * (1 - k);
              P.arrow.position.z = P.string.userData.rest - 0.1 * (1 - k);
            }
            once(R, 'in', p, 0.85, () => giveAmmo(input, 1));
          } else if (style === 'fuel') {
            const tilt = seg(p, 0, 0.12) - seg(p, 0.86, 1);
            addPose([-0.04 * tilt, -0.02 * tilt, 0], [0.1 * tilt, -0.35 * tilt, -0.4 * tilt]);
            const out = seg(p, 0.12, 0.33);
            const inn = seg(p, 0.37, 0.58);
            const magOut = p < 0.35 ? out : 1 - inn;
            partMag = { d: magOut * 0.3, side: magOut * 0.12, rot: magOut * 0.4, show: !(p > 0.33 && p < 0.37) };
            once(R, 'out', p, 0.14, () => play('bkMagOut'));
            once(R, 'in', p, 0.58, () => play('bkMagIn'));
            once(R, 'hiss', p, 0.64, () => {
              play('bkHiss');
              giveAmmo(input, s.mag - st.stack.ammo);
            });
            if (P.mag?.userData.valve) P.mag.userData.valve.rotation.y = PI * 4 * seg(p, 0.62, 0.8);
            const tb = P.mag.position;
            lh.at.lerp(V(tb.x + 0.04 + magOut * 0.12, tb.y - magOut * 0.28, tb.z), seg(p, 0.06, 0.12) * (1 - seg(p, 0.8, 0.88)));
          }
          if (p >= 1) st.reload = null;
        }
      }

      // ---- 拉栓／泵動循環 ----
      if (st.cycle && !st.reload) {
        const c = st.cycle;
        c.t += dt;
        const k = clamp(c.t / c.dur, 0, 1);
        if (c.t >= 0) {
          if (c.type === 'pump') {
            pumpZ = -0.085 * bump(k, 0.05, 0.45, 0.9);
            once(c, 'a', k, 0.05, () => play('bkPump'));
            once(c, 'e', k, 0.42, () => ejectCasing('shell'));
            addPose([0, -0.01 * bump(k, 0.05, 0.45, 0.9), 0.015 * bump(k, 0.05, 0.45, 0.9)], [0.06 * bump(k, 0.05, 0.45, 0.9), 0, 0.12 * bump(k, 0.05, 0.45, 0.9)]);
          } else {
            boltRot = -1.15 * (seg(k, 0.0, 0.22) - seg(k, 0.72, 0.9));
            boltZ = -0.085 * (seg(k, 0.22, 0.45) - seg(k, 0.5, 0.7));
            once(c, 'a', k, 0.25, () => play('bkBoltBack'));
            once(c, 'e', k, 0.42, () => ejectCasing('big'));
            once(c, 'b', k, 0.6, () => play('bkBoltFwd'));
            const w = bump(k, 0, 0.3, 1);
            addPose([0.01 * w, -0.015 * w, 0.01 * w], [0.05 * w, -0.1 * w, -0.22 * w]);
            if (P.bolt) {
              const bp = P.bolt.position;
              // 右手去拉栓（瞄準時唔使搵手：保持喺槍柄）
              rh.at.lerp(V(bp.x - 0.05, bp.y - 0.01, bp.z + boltZ), w * (st.aim > 0.5 ? 0.5 : 1));
            }
          }
        }
        if (k >= 1) st.cycle = null;
      }
      // 霰彈泵動：左手跟住泵
      if (P.pump) lh.at.z += pumpZ;
      // 弓：右手拉弦
      if (st.id === 'bocek') {
        const restZ = P.string.userData.rest;
        const nz = restZ - 0.42 * ease(st.draw);
        const pts = P.string.userData.line.geometry.attributes.position;
        pts.setXYZ(1, 0, 0.02, nz);
        pts.needsUpdate = true;
        if (P.arrow && !st.reload) {
          P.arrow.position.set(0, 0.02, nz);
        }
        rh.at.set(0, 0.02, nz - 0.03);
        rh.show = st.draw > 0.04; // 未拉弓：右手唔使喺度
        lh.at.set(-0.016, 0, 0.0);
        if (st.draw > 0) addPose([0, 0.01 * st.draw, 0.03 * st.draw], [0, 0, -0.1 * st.draw]);
      }
      // 手槍滑套
      if (P.slide) {
        const z = st.slideLock ? -0.035 : st.slideT > 0 ? -0.035 * Math.sin((1 - st.slideT / 0.08) * PI) : 0;
        P.slide.position.z = z;
      }
      // 火焰槍：油壓錶 + 小火苗閃
      if (P.gauge) P.gauge.userData.needle.rotation.y = lerp(1.2, -1.2, (st.stack.ammo || 0) / s.mag);
      if (P.pilot) P.pilot.scale.setScalar(0.85 + Math.sin(time * 40) * 0.12 + Math.random() * 0.1);
    }

    // ======== 近戰 ========
    if (st.kind === 'melee') {
      const d = st.def;
      if (!st.melee && ready) {
        if (aimPressed) st.melee = { t: 0, dur: (1 / d.speed) * 1.9, heavy: true, hit: false, side: 1, s: {} };
        else if (input.firePressed || (input.fireHeld && st.fireCd <= 0)) {
          st.meleeSide *= -1;
          st.melee = { t: 0, dur: 1 / d.speed, heavy: false, hit: false, side: st.meleeSide, s: {} };
        }
      }
      const m = st.melee;
      if (m) {
        m.t += dt;
        const p = clamp(m.t / m.dur, 0, 1);
        const stab = STAB_MELEE.has(st.id) && !m.heavy;
        const chop = m.heavy || CHOP_MELEE.has(st.id);
        const sd = m.side;
        if (stab) {
          const w = seg(p, 0, 0.3) - seg(p, 0.3, 0.45);
          const th = seg(p, 0.3, 0.45) * (1 - seg(p, 0.6, 1));
          addPose([0.02 * w - 0.12 * th, 0.03 * w + 0.03 * th, 0.06 * w - 0.22 * th], [-0.3 * w - 0.85 * th, 0.15 * th * sd, -0.4 * th]);
        } else if (chop) {
          const hold = m.heavy ? 0.45 : 0.3;
          const w = seg(p, 0, hold);
          const sw = seg(p, hold, hold + 0.18);
          const back = seg(p, hold + 0.3, 1);
          const up = w * (1 - sw);
          const down = sw * (1 - back);
          addPose([-0.05 * up - 0.12 * down, 0.14 * up - 0.06 * down, 0.08 * up - 0.12 * down], [0.75 * up - 1.6 * down, -0.2 * up + 0.1 * down, 0.4 * up - 0.2 * down]);
          if (m.heavy && p < hold) holder.position.set(rand(-1, 1) * 0.002 * w, rand(-1, 1) * 0.002 * w, 0);
        } else {
          const w = seg(p, 0, 0.28);
          const sw = seg(p, 0.28, 0.5);
          const back = seg(p, 0.55, 1);
          const up = w * (1 - sw);
          const acr = sw * (1 - back);
          if (sd > 0) addPose([0.08 * up - 0.34 * acr, 0.06 * up - 0.06 * acr, 0.05 * up - 0.14 * acr], [0.35 * up - 0.45 * acr, -0.55 * up + 1.25 * acr, -0.7 * up + 1.1 * acr]);
          else addPose([-0.2 * up + 0.1 * acr, 0.04 * up - 0.08 * acr, 0.02 * up - 0.14 * acr], [0.2 * up - 0.5 * acr, 0.9 * up - 0.9 * acr, 1.0 * up - 0.9 * acr]);
        }
        const hitAt = stab ? 0.38 : chop ? (m.heavy ? 0.45 : 0.3) + 0.12 : 0.4;
        const swingAt = stab ? 0.28 : chop ? (m.heavy ? 0.45 : 0.3) : 0.28;
        once(m, 'sw', p, swingAt, () => play(m.heavy ? 'bkHeavySwing' : 'bkSwing'));
        if (!m.hit && p >= hitAt) {
          m.hit = true;
          camBasis();
          hand.onMelee?.({ origin: camPos.clone(), dir: camFwd.clone(), range: d.range * (m.heavy ? 1.1 : 1), arc: d.arc, damage: d.damage * (m.heavy ? d.heavy : 1), heavy: m.heavy, weaponId: st.id });
        }
        if (p >= 1) {
          st.melee = null;
          holder.position.set(0, 0, 0);
          st.fireCd = 0.02;
        }
      }
      if (TWO_HAND_MELEE.has(st.id)) lh.at.set(0, 0, MELEE_SUPPORT[st.id]);
      else lh.show = false;
    }

    // ======== 掟嘢 ========
    if (st.kind === 'throw') {
      lh.show = false;
      if (!st.throwA && ready && input.firePressed && (st.stack?.n || 0) > 0) {
        st.throwA = { t: 0, s: {} };
        if (st.id === 'grenade') play('bkPin');
      }
      const T = st.throwA;
      if (T) {
        T.t += dt;
        const dur = st.id === 'poisonDart' ? 0.4 : 0.65;
        const p = clamp(T.t / dur, 0, 1);
        const w = seg(p, 0, 0.45);
        const th = seg(p, 0.45, 0.6) * (1 - seg(p, 0.75, 1));
        addPose([0.04 * w - 0.08 * th, 0.12 * w - 0.06 * th, 0.12 * w - 0.25 * th], [0.9 * w - 1.2 * th, 0, -0.2 * w]);
        once(T, 'go', p, 0.52, () => {
          camBasis();
          const speed = st.id === 'poisonDart' ? 42 : st.id === 'flare' ? 20 : 17;
          const vel = camFwd.clone().multiplyScalar(speed).addScaledVector(camUp, st.id === 'poisonDart' ? 0.5 : 3.2);
          hand.onThrow?.({ id: st.id, origin: camPos.clone().addScaledVector(camFwd, 0.5).addScaledVector(camRight, 0.15), velocity: vel });
          play('bkThrow');
        });
        st.model.visible = p < 0.55 || p > 0.9;
        if (p >= 1) {
          st.throwA = null;
          st.model.visible = (st.stack?.n || 0) > 0;
        }
      }
    }

    // ======== 物品 ========
    if (st.kind === 'item') lh.show = false;

    // ======== 用嘢（醫療／食） ========
    if (st.use) {
      st.use.t += dt;
      const p = clamp(st.use.t / st.use.dur, 0, 1);
      const w = seg(p, 0, 0.15) * (1 - seg(p, 0.88, 1));
      const wob = Math.sin(st.use.t * (st.use.kind === 'food' ? 14 : 9)) * w;
      addPose([-0.12 * w, 0.03 * w + wob * 0.01, 0.06 * w], [0.4 * w + wob * 0.08, 0.3 * w, wob * 0.15]);
      if (p >= 1) st.use = null;
    }

    // ======== 瞄準 ========
    const canAim = (st.kind === 'gun') && !aimBlock && !input.sprinting && !st.use && st.equip > 0.6;
    const adsTime = st.kind === 'gun' ? st.stats.adsTime : 0.2;
    st.aim = clamp(st.aim + (canAim && input.aimHeld ? 1 : -1) * dt / adsTime, 0, 1);
    const a = aimE();
    const sprintT = input.sprinting && !st.melee && !st.reload && !st.throwA && st.sinceShot > 0.25 && !st.use ? 1 : 0;
    st.sprint += (sprintT - st.sprint) * Math.min(1, dt * 9);

    // 基本姿勢：腰射 ↔ 瞄準
    const hip = HIP[st.pose] || HIP.rifle;
    let ads = null;
    if (st.kind === 'gun') {
      const sg = st.ud.sight;
      ads = { p: [0, -sg.y, sg.z - sg.relief], r: [0, 0, st.pose === 'bow' ? 0.0 : 0] };
    }
    const base = { p: V(...hip.p), r: V(...hip.r) };
    if (ads) {
      base.p.lerp(V(...ads.p), a);
      base.r.lerp(V(...ads.r), a);
    }
    // 衝刺
    const spr = SPRINT[st.pose] || SPRINT.rifle;
    base.p.addScaledVector(V(...spr.p), st.sprint);
    base.r.addScaledVector(V(...spr.r), st.sprint);
    // 行路搖
    const moving = !!input.moving && !input.airborne;
    st.phase += dt * (moving ? (input.sprinting ? 13 : 8.5) : 0);
    const amp = (moving ? (input.sprinting ? 1.7 : 1) : 0) * lerp(1, 0.12, a);
    const bobX = Math.sin(st.phase) * 0.011 * amp;
    const bobY = -Math.abs(Math.cos(st.phase)) * 0.012 * amp + Math.sin(time * 1.7) * 0.0018 * lerp(1, 0.25, a);
    // 擺動（轉頭時槍慢半拍）
    camBasis();
    const yaw = Math.atan2(-camFwd.x, -camFwd.z);
    const pitch = Math.asin(clamp(camFwd.y, -1, 1));
    if (st.prevYaw == null) st.prevYaw = yaw, st.prevPitch = pitch;
    let dy = yaw - st.prevYaw;
    if (dy > PI) dy -= PI * 2;
    if (dy < -PI) dy += PI * 2;
    const dp = pitch - st.prevPitch;
    st.prevYaw = yaw;
    st.prevPitch = pitch;
    const k = Math.min(1, dt * 9);
    st.swayX += (clamp(-dy * 2.2, -0.12, 0.12) - st.swayX) * k;
    st.swayY += (clamp(-dp * 2.2, -0.12, 0.12) - st.swayY) * k;
    const swayK = lerp(1, 0.2, a);
    // 後座力（視覺彈弓）
    const dec = Math.exp(-dt * 13);
    st.recoilZ *= dec;
    st.recoilX *= Math.exp(-dt * 11);
    st.recoilY *= dec;
    st.recoilRoll *= dec;
    // 拎出嚟
    const eq = 1 - ease(st.equip);

    rig.position.set(
      base.p.x + pose.p.x + bobX + st.swayX * 0.03 * swayK,
      base.p.y + pose.p.y + bobY + st.swayY * 0.03 * swayK - eq * 0.22 + (input.airborne ? 0.015 : 0),
      base.p.z + pose.p.z + st.recoilZ + eq * 0.05,
    );
    rig.rotation.set(
      base.r.x + pose.r.x + st.recoilX + st.swayY * 0.6 * swayK - eq * 0.7,
      base.r.y + pose.r.y + st.recoilY + st.swayX * 0.6 * swayK,
      base.r.z + pose.r.z + st.recoilRoll + (input.sliding ? -0.25 : 0) + bobX * 1.5,
    );

    // ---- 部件 ----
    if (P.mag) {
      const mb = P.mag.userData.base || (P.mag.userData.base = { p: P.mag.position.clone(), q: P.mag.quaternion.clone(), r: P.mag.rotation.x });
      if (partMag) {
        const down = V(0, -1, 0).applyQuaternion(mb.q);
        P.mag.position.copy(mb.p).addScaledVector(down, partMag.d);
        if (partMag.side) P.mag.position.x += partMag.side;
        P.mag.rotation.x = mb.r + (st.pose === 'pistol' ? 0 : partMag.rot);
        P.mag.visible = partMag.show;
      } else {
        P.mag.position.copy(mb.p);
        P.mag.rotation.x = mb.r;
        P.mag.visible = true;
      }
    }
    if (P.bolt) {
      const bb = P.bolt.userData.base || (P.bolt.userData.base = P.bolt.position.clone());
      P.bolt.position.z = bb.z + boltZ;
      if (P.bolt.userData.handle) P.bolt.rotation.z = boltRot;
    }
    if (P.pump) {
      const pb = P.pump.userData.base || (P.pump.userData.base = P.pump.position.clone());
      P.pump.position.z = pb.z + pumpZ;
    }
    if (P.cover) P.cover.rotation.x = coverRot;
    if (P.barrels) P.barrels.rotation.x = barrelsRot;
    if (P.shell) {
      const sb = P.shell.userData.base || (P.shell.userData.base = P.shell.position.clone());
      if (shellPart) {
        const from = shellPart.from || V(0, -0.12, -0.02);
        P.shell.position.copy(sb).addScaledVector(from, 1 - shellPart.k);
        P.shell.visible = shellPart.show;
        if (shellPart.from && P.shell.parent !== st.model) {
          // 雙管：粒彈喺槍管 group 入面 → 轉返模型空間
          P.shell.parent.updateMatrix();
          lh.at.copy(P.shell.position).applyMatrix4(P.shell.parent.matrix).add(V(0, 0.035, 0.03));
        } else if (shellPart.from) lh.at.copy(P.shell.position).add(V(0, 0.035, 0.03));
      } else {
        P.shell.position.copy(sb);
        P.shell.visible = st.def?.reloadStyle === 'break' ? (st.stack.ammo || 0) > 0 : false;
      }
    }

    // ---- 手 + 手臂 ----
    placeHand('R', rh.at, rh.show, true);
    placeHand('L', lh.at, lh.show && !(st.pose === 'pistol' && st.reload && st.reload.style === 'mag' && false), false);

    // ---- 狙擊鏡畫面 ----
    const overlay = st.kind === 'gun' && st.ud.overlay && a > 0.88 && !st.reload;
    hand.scopeOverlay = overlay;
    holder.visible = !overlay;
    arms.R.visible = arms.L.visible = !overlay && holder.visible;
    if (st.kind === 'gun') {
      const z = st.stats.zoom;
      hand.fovMul = st.ud.overlay ? (overlay ? 1 / z : lerp(1, 1 / 1.3, a)) : lerp(1, 1 / z, a);
    } else hand.fovMul = 1;
    hand.aiming = st.aim > 0.5;
    hand.reloading = !!st.reload;
    hand.spread = st.kind === 'gun' ? currentSpread(input) : 0;
    // 紅點／全息喺腰射時暗啲
    if (P.reticle) P.reticle.material.opacity = lerp(0.35, 1, a);

    // ---- info ----
    if (st.kind === 'gun') {
      const R = st.reload;
      hand.info = {
        kind: 'gun', id: st.id, name: st.def.name, inMag: st.stack.ammo || 0, mag: st.stats.mag, ammoType: st.def.ammo,
        reserve: input.reserve?.(st.def.ammo) || 0,
        reloading: R ? (R.style === 'shell' ? (R.phase === 'exit' ? 1 : (st.stack.ammo || 0) / st.stats.mag) : clamp(R.t / R.dur, 0, 1)) : null,
        drawing: st.id === 'bocek' ? st.draw : 0, cycling: !!st.cycle,
      };
    } else if (st.kind === 'melee') hand.info = { kind: 'melee', id: st.id, name: st.def.name, heavyReady: !st.melee };
    else hand.info = { kind: st.kind, id: st.id, name: st.def?.name || st.id, count: st.stack?.n || 0 };
  };

  // 手：模型空間嘅位 → 擺手套；手臂由手腕拉去膊頭（holder 空間）
  function placeHand(side, at, show, right) {
    const h = hands[side];
    const arm = arms[side];
    h.visible = show;
    arm.visible = show;
    if (!show) return;
    h.position.copy(at);
    if (st.kind === 'gun' && right && st.id !== 'bocek') {
      h.position.y -= 0.042;
      h.rotation.set(0.3, 0, 0);
    } else if (st.kind === 'gun' && st.id === 'bocek' && right) {
      h.rotation.set(0, 0, PI / 2);
    } else if (st.kind === 'gun' && !right) {
      h.position.y -= 0.03;
      h.rotation.set(0, 0, 0.25);
    } else {
      h.rotation.set(0, 0, 0);
    }
    // 手腕（模型空間）→ holder 空間
    rig.updateMatrix();
    flipper.updateMatrix();
    st.model.updateMatrix();
    tmpM.multiplyMatrices(rig.matrix, flipper.matrix).multiply(st.model.matrix);
    const wrist = V(h.position.x, h.position.y - 0.02, h.position.z - 0.05).applyMatrix4(tmpM);
    const sh = SHOULDER[side];
    const dir = tmpV.copy(sh).sub(wrist);
    const len = dir.length();
    arm.position.copy(wrist);
    arm.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    arm.userData.sleeve.scale.y = len;
  }

  // ================= 世界 FX 更新 =================
  function updateFx(dt) {
    for (const t of tracers) {
      if (!t.live) continue;
      t.d += t.speed * dt;
      const head = Math.min(t.d, t.max);
      const tail = Math.max(0, head - t.len);
      if (head - tail < 0.05 || t.d - t.len > t.max) {
        t.live = false;
        t.m.visible = false;
        continue;
      }
      t.m.visible = t.d > 0.6;
      t.m.position.copy(t.start).addScaledVector(t.dir, head);
      t.m.lookAt(tmpV.copy(t.start).addScaledVector(t.dir, tail));
      t.m.scale.z = head - tail;
    }
    for (const s of sparks) {
      if (!s.live) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.live = false;
        s.s.visible = false;
        continue;
      }
      s.v.y -= s.grav * dt;
      s.s.position.addScaledVector(s.v, dt);
      const k = s.age / s.life;
      s.s.material.opacity = 1 - k;
      s.s.scale.setScalar(s.size * (1 + s.grow * k));
    }
    for (const c of chips) {
      if (!c.live) continue;
      c.age += dt;
      if (c.age >= c.life) {
        c.live = false;
        c.m.visible = false;
        continue;
      }
      c.v.y -= 14 * dt;
      c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += c.spin.x * dt;
      c.m.rotation.y += c.spin.y * dt;
    }
    for (const h of holes) {
      if (!h.m.visible) continue;
      h.age += dt;
      if (h.age > 10) {
        h.m.material.opacity = Math.max(0, 1 - (h.age - 10) / 2);
        if (h.age > 12) h.m.visible = false;
      }
    }
    for (const c of casings) {
      if (!c.live) continue;
      c.age += dt;
      if (!c.landed) {
        c.v.y -= 9.8 * VIEW_SCALE * 2 * dt;
        c.m.position.addScaledVector(c.v, dt);
        c.m.rotation.x += c.spin.x * dt;
        c.m.rotation.z += c.spin.z * dt;
        if (c.age > 0.6) {
          c.landed = true;
          if (Math.random() < 0.7) play('bkTink');
        }
      }
      if (c.age > 0.75) {
        c.live = false;
        c.m.visible = false;
      }
    }
    for (const f of flames) {
      if (!f.live) continue;
      f.age += dt;
      if (f.age >= f.life) {
        f.live = false;
        f.s.visible = false;
        continue;
      }
      const k = f.age / f.life;
      f.v.multiplyScalar(Math.exp(-dt * 1.2));
      f.v.y += 3 * dt;
      f.s.position.addScaledVector(f.v, dt);
      f.s.scale.setScalar(0.12 + k * 1.3);
      f.s.material.opacity = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      f.s.material.color.setRGB(1, lerp(1, 0.45, k), lerp(0.85, 0.2, k));
    }
  }

  hand.dispose = () => {
    hand.equip(null);
    camera.remove(holder);
    scene.remove(fx);
    setNear(false);
  };
  hand.debug = { st, holder, rig, fx };
  return hand;
}
