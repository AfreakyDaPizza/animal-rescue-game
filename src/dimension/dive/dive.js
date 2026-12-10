// 🤿 潛水玩法 v3（Issue #38 第 2 階段；2026-12-10 小朋友：「make it 3d the swimming and make it biggr with parkcore to dodge and better geres」）
//   3D 自由游（第三身：鏡頭喺潛水員後面）、6 個地帶、障礙物（obstacles.js）、空氣、深度、野生潛水寵物、🥅 捉寵物小遊戲、
//   🎁 禮物、🍭 拐杖糖、🌟 金環、💨 Dash、🗝️ 秘密鑰匙 + 🪨 逃走
// 地圖喺 ocean.js（本地座標，洞口 (0, 0, 0)，向 -z 游 = 越去越深），障礙物 obstacles.js，數值 src/data/dive.js，
// 寵物模型 divePets.js（DIVE_MODELS），潛水員 diver.js。dimension.js 主控：入水／出水動畫、燈、霧切換。唔 import dimension.js。
//
// const dv = createDive({ scene, view, mainCamera, play, banner, toast, hudRoot, isMobile, renderer, compileTarget, lights })
//   dv.ensure() / dv.warm()     // 起海底（+ 背景預先編譯 shader）
//   dv.start(zoneId?)           // 落水：由洞口（或者去過嘅地帶 🪢 Rud 條繩）開始
//   dv.update(dt, time, input, pressed) → null | 'surface' | 'air'   // input = { fwd, side, up, down, dash, lock, surface }
//   dv.camera(view, dt)         // 第三身鏡頭（方向跟 mainCamera = 滑鼠／手機拖）
//   dv.stop()                   // 出水：收埋海底 + 還原燈 / 霧
//   dv.worldPos(v)、dv.zone、dv.depth、dv.summary、dv.prompt、dv.locked
//   dv.debug：zone(id)、tp(depth)、swim(x, y, z)、obstacle(kind, i)、advance(sec)、cave()、inCave()、escape()、spawn(name)、catchNow()、win()、key()、air(sec)、dash()、gear({...})

import * as THREE from 'three';
import { state, save } from '../../state.js';
import { addSounds } from '../../sound.js';
import { randomKg } from '../../data/animals.js';
import { rarityInfo, INDEX_NEW_SPECIES_REWARD } from '../../data/balance.js';
import { short } from '../../format.js';
import { DIVE_PETS, FISCH, ABYSSAL_ICEJAW } from '../../data/divePets.js';
import {
  DIVE_SUITS, DIVE_NETS, DIVE_TANKS, DIVE_FINS, DIVE_LIGHTS, DIVE_ZONES, DIVE_SPAWNS, DIVE_CATCH,
  DIVE_AIR_DEPTH_DRAIN, DIVE_AIR_VENT_REFILL, DIVE_AIR_WARN, DIVE_HIT_AIR, DIVE_HIT_PUSH, DIVE_HIT_SAFE, DIVE_DASH_TIME,
  DIVE_RING_CANES, DIVE_RING_AIR, DIVE_ESCAPE_TIME, DIVE_ESCAPE_CANES,
  DIVE_PRESENT_CANES, DIVE_PICKUP_CANES, DIVE_KEY_CANES, DIVE_BOOST_MAX,
} from '../../data/dive.js';
import { addCanes } from '../../winterCurrency.js';
import { DIVE_MODELS } from './divePets.js';
import { buildOcean, floorY, ceilY, zoneIdAt, ZONE_Z, ZONE_START, BOUNDS, HOLE_R } from './ocean.js';
import { createObstacles } from './obstacles.js';
import { buildDiver } from './diver.js';
import { OCEAN } from '../shape.js';
import { createBurstFx } from '../fx.js';
import './dive.css';

addSounds({
  kdSplash: (t, { noise, tone }) => {
    noise(t, 0.6, { vol: 0.45, freq: 900, type: 'lowpass' });
    noise(t + 0.05, 0.9, { vol: 0.25, freq: 2400, type: 'bandpass', q: 0.6 });
    tone(220, t, 0.4, { type: 'sine', vol: 0.1, slide: 0.4 });
  },
  kdBlub: (t, { tone }) => {
    tone(300 + Math.random() * 200, t, 0.12, { type: 'sine', vol: 0.06, slide: 2.2 });
    tone(500 + Math.random() * 300, t + 0.09, 0.1, { type: 'sine', vol: 0.05, slide: 2 });
  },
  kdNet: (t, { noise }) => noise(t, 0.25, { vol: 0.2, freq: 1200, type: 'bandpass', q: 0.8 }),
  kdHit: (t, { arp }) => arp(t, [784, 1046, 1318], 0.05, { type: 'triangle', vol: 0.12 }),
  kdMiss: (t, { tone }) => tone(200, t, 0.25, { type: 'square', vol: 0.07, slide: 0.6 }),
  kdCaught: (t, { arp, noise }) => {
    noise(t, 0.3, { vol: 0.2, freq: 1500, type: 'bandpass' });
    arp(t + 0.05, [523, 659, 784, 1046, 1318], 0.07, { type: 'triangle', vol: 0.14 });
  },
  kdBigCatch: (t, { arp, tone }) => {
    arp(t, [523, 659, 784, 1046, 1318, 1568, 2093], 0.08, { type: 'triangle', vol: 0.16 });
    tone(130, t, 1.2, { type: 'sawtooth', vol: 0.05, slide: 2 });
  },
  kdEscape: (t, { tone, noise }) => {
    noise(t, 0.3, { vol: 0.2, freq: 700, type: 'lowpass' });
    tone(500, t, 0.35, { type: 'triangle', vol: 0.08, slide: 0.4 });
  },
  kdPresent: (t, { arp }) => arp(t, [880, 1175, 1568, 2093], 0.05, { type: 'square', vol: 0.06 }),
  kdPick: (t, { tone }) => tone(1568 + Math.random() * 300, t, 0.08, { type: 'triangle', vol: 0.07 }),
  kdAirLow: (t, { tone }) => {
    tone(880, t, 0.12, { type: 'square', vol: 0.05 });
    tone(660, t + 0.15, 0.12, { type: 'square', vol: 0.05 });
  },
  kdRefill: (t, { tone }) => tone(400, t, 0.3, { type: 'sine', vol: 0.06, slide: 2 }),
  kdKey: (t, { arp, tone, noise }) => {
    noise(t, 1.2, { vol: 0.15, freq: 3000, type: 'bandpass', q: 0.5 });
    tone(110, t, 2.2, { type: 'sine', vol: 0.15, slide: 1.5 });
    arp(t + 0.3, [523, 784, 1046, 1318, 1568, 2093, 2637, 3136], 0.11, { type: 'triangle', vol: 0.14 });
    arp(t + 1.3, [1046, 1318, 1568, 2093], 0.16, { type: 'sine', vol: 0.12 });
  },
  kdZone: (t, { arp, tone }) => {
    tone(196, t, 0.9, { type: 'sine', vol: 0.08, slide: 0.7 });
    arp(t + 0.05, [392, 523, 659, 784], 0.09, { type: 'sine', vol: 0.09 });
  },
  // 💥 v3 障礙物
  kdDash: (t, { noise, tone }) => {
    noise(t, 0.35, { vol: 0.22, freq: 1800, type: 'bandpass', q: 0.7 });
    tone(300, t, 0.3, { type: 'sine', vol: 0.07, slide: 2.5 });
  },
  kdBonk: (t, { tone, noise }) => {
    noise(t, 0.25, { vol: 0.3, freq: 500, type: 'lowpass' });
    tone(160, t, 0.3, { type: 'square', vol: 0.08, slide: 0.5 });
  },
  kdZap: (t, { tone, noise }) => {
    noise(t, 0.3, { vol: 0.18, freq: 4000, type: 'highpass' });
    tone(880, t, 0.2, { type: 'sawtooth', vol: 0.06, slide: 0.3 });
  },
  kdPop: (t, { noise, arp }) => {
    noise(t, 0.2, { vol: 0.3, freq: 1500, type: 'bandpass', q: 0.6 });
    arp(t + 0.04, [1318, 1568, 2093], 0.04, { type: 'triangle', vol: 0.08 });
  },
  kdRing: (t, { arp }) => arp(t, [1046, 1318, 1568, 2093], 0.045, { type: 'sine', vol: 0.11 }),
  kdGeyser: (t, { noise }) => noise(t, 0.6, { vol: 0.2, freq: 900, type: 'bandpass', q: 0.4 }),
  kdCrack: (t, { noise }) => noise(t, 0.18, { vol: 0.14, freq: 3200, type: 'highpass' }),
  kdRumble: (t, { noise, tone }) => {
    noise(t, 1.0, { vol: 0.3, freq: 160, type: 'lowpass' });
    tone(55, t, 1.0, { type: 'sawtooth', vol: 0.06, slide: 0.8 });
  },
  kdSafe: (t, { arp }) => arp(t, [523, 659, 784, 1046, 1318, 1568], 0.07, { type: 'triangle', vol: 0.14 }),
});

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const RANK = { Common: 0, Rare: 1, Epic: 2, Legendary: 3, Mythic: 4, Eternal: 5 };
// 喺水入面幾大（寵物模型大約 1.5–3.6 米高）
const WILD_SCALE = {
  [FISCH]: 1.3, 'Candy Cane Shrimp': 1.4, 'Jingle Jellyfish': 1.2, 'Gingerbread Crab': 1.3, 'Elf Seal Pup': 1.35,
  'Ornament Pufferfish': 1.3, 'Snowflake Seahorse': 1.2, 'Present Turtle': 1.55, 'Wreath Octopus': 1.45,
  'Frosty Narwhal Calf': 1.9, 'Aurora Manta': 2.3, [ABYSSAL_ICEJAW]: 3.6,
};
const SWIM_SPEED = { Common: 1.8, Rare: 2.2, Epic: 2.5, Legendary: 2.8, Mythic: 3.0, Eternal: 2.6 };
const RAD = 0.75; // 潛水員（撞牆）
const FOV = 70;
const ZONE_DEPTH = { shallows: 0, reef: 20, kelp: 40, wrecks: 52, trench: 66, abyss: 110 };
const GAUGE_MAX = 135;
const UP = new THREE.Vector3(0, 1, 0);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- 存檔（dimension.js dimSave() 都會叫）----------
export function diveSave() {
  if (!state.krampusDim || typeof state.krampusDim !== 'object') state.krampusDim = {};
  const d = state.krampusDim;
  d.suit ??= 0; // DIVE_SUITS 第幾件（買咗最好嗰件）—— v1/v2 嘅存檔照用
  d.net ??= 0; // DIVE_NETS 第幾個
  d.tank ??= 0; // 🫧 v3：DIVE_TANKS
  d.fins ??= 0; // 🦶 v3：DIVE_FINS
  d.light ??= 0; // 🔦 v3：DIVE_LIGHTS
  d.zones ??= ['shallows']; // 🪢 v3：去過嘅地帶（下次可以由 Rud 條繩直接落）
  d.rings ??= 0; // 🌟 總共游過幾多個金環
  d.escaped ??= false; // 🪨 攞咗鑰匙之後逃出秘密洞
  d.dives ??= 0; // 落過幾多次水
  d.caught ??= 0; // 總共捉咗幾多隻
  d.firstFisch ??= false; // 捉咗第一條 Fisch 未（之前野生全部係 Fisch）
  d.secretKey ??= false; // 🗝️ 搵到 Secret Christmas Key 未
  d.rudMet ??= false; // 同 Rud 傾過偈未（第一次：講解）
  d.hintSeen ??= false; // Rud 講咗個秘密未
  d.bestDepth ??= 0; // 最深去到幾多米
  d.diveBoost ??= 1; // 💗 Icey Heart（Gunner 嘅店）：寵物運氣 + 🍭 倍數
  d.diveCaught ??= {}; // { 寵物名: 捉咗幾多隻 }
  if (!Array.isArray(d.zones)) d.zones = ['shallows'];
  // 舊存檔：Suit / Net 數目超出 → 夾返
  d.suit = clamp(d.suit | 0, 0, DIVE_SUITS.length - 1);
  d.net = clamp(d.net | 0, 0, DIVE_NETS.length - 1);
  return d;
}
// 💗 Icey Heart hook
export const diveBoost = () => clamp(Number(diveSave().diveBoost) || 1, 1, DIVE_BOOST_MAX);
const pick = (list, k) => list[clamp(diveSave()[k] | 0, 0, list.length - 1)];
export const suitOf = () => pick(DIVE_SUITS, 'suit');
export const netOf = () => pick(DIVE_NETS, 'net');
export const tankOf = () => pick(DIVE_TANKS, 'tank');
export const finsOf = () => pick(DIVE_FINS, 'fins');
export const lightOf = () => pick(DIVE_LIGHTS, 'light');
export const gearOf = () => {
  const d = diveSave();
  return { suit: d.suit | 0, tank: d.tank | 0, fins: d.fins | 0, net: d.net | 0, light: d.light | 0 };
};
export const zoneInfo = (id) => DIVE_ZONES.find((z) => z.id === id) || DIVE_ZONES[0];
export const zoneAtZ = (z) => zoneInfo(zoneIdAt(z));

export function createDive(ctx) {
  const { scene, view, mainCamera, play } = ctx;
  const mobile = () => !!ctx.isMobile?.();
  let O = null; // 海底（ensure() 先起）
  let OB = null; // 障礙物
  let fx = null;
  let diver = null;
  const OX = OCEAN.x;
  const OZ = OCEAN.z;

  // ---------- 狀態 ----------
  const p = new THREE.Vector3(); // 潛水員（本地座標）
  const vel = new THREE.Vector3();
  const D = {
    active: false, air: 45, airMax: 45, t: 0, lowCd: 0, blubCd: 0, inVent: false, refillCd: 0, puffCd: 0,
    summary: { pets: [], canes: 0, key: false, depth: 0, rings: 0, hits: 0 }, mg: null, target: null, prompt: null, spawnCd: 0, zoneId: '', moving: false,
    dashT: 0, dashCd: 0, safe: 0, hurt: 0, escape: null, look: new THREE.Vector3(0, 0, -1), dashDir: new THREE.Vector3(),
  };
  const CAM = { pos: new THREE.Vector3(), dist: 8, init: true, shake: 0, far: 80 };
  const pets = [];
  const pool = new Map();

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.className = 'kdv';
  hud.hidden = true;
  hud.innerHTML = `
    <div class="kdv-tint"></div>
    <div class="kdv-hurt"></div>
    <div class="kdv-cross"></div>
    <div class="kdv-air glass"><div class="lbl">🫧 AIR</div><div class="bar"><i></i></div><div class="sec"></div></div>
    <div class="kdv-dash glass"><div class="ring"><i></i></div><b>💨</b><small>DASH <kbd>Q</kbd></small></div>
    <div class="kdv-depth glass"><div class="num"></div><div class="gauge">${DIVE_ZONES.map((z) => `<span style="top:${(ZONE_DEPTH[z.id] / GAUGE_MAX) * 100}%">${z.emoji}</span>`).join('')}<b class="me">🤿</b></div><div class="zn"></div></div>
    <div class="kdv-bag glass"></div>
    <div class="kdv-esc" hidden></div>
    <div class="kdv-ret" hidden></div>
    <div class="kdv-tag" hidden></div>
    <div class="kdv-arrow" hidden><i>➜</i><b>🫧</b></div>
    <div class="kdv-zone" hidden><div class="em"></div><div class="nm"></div><div class="sub"></div></div>
    <div class="kdv-keys" hidden></div>
    <div class="kdv-catch glass" hidden><div class="t"></div><div class="bar"><i class="zone"></i><i class="needle"></i></div><div class="dots"></div><div class="hint">Press <kbd>E</kbd> / click / tap when the line is in the <b>GREEN</b>!</div></div>
    <div class="kdv-btns" hidden><button class="kdv-up">⬆<small>UP</small></button><button class="kdv-dn">⬇<small>DOWN</small></button><button class="kdv-dsh">💨<small>DASH</small></button></div>`;
  ctx.hudRoot.appendChild(hud);
  const $ = (s) => hud.querySelector(s);
  const H = {
    air: $('.kdv-air'), airFill: $('.kdv-air .bar i'), airSec: $('.kdv-air .sec'), depthNum: $('.kdv-depth .num'), me: $('.kdv-depth .me'), zn: $('.kdv-depth .zn'),
    bag: $('.kdv-bag'), ret: $('.kdv-ret'), tag: $('.kdv-tag'), catch: $('.kdv-catch'), catchT: $('.kdv-catch .t'), zone: $('.kdv-catch .zone'),
    needle: $('.kdv-catch .needle'), dots: $('.kdv-catch .dots'), tint: $('.kdv-tint'), arrow: $('.kdv-arrow'), arrowI: $('.kdv-arrow i'), arrowB: $('.kdv-arrow b'),
    card: $('.kdv-zone'), cardEm: $('.kdv-zone .em'), cardNm: $('.kdv-zone .nm'), cardSub: $('.kdv-zone .sub'), keys: $('.kdv-keys'),
    dash: $('.kdv-dash'), dashRing: $('.kdv-dash .ring i'), hurt: $('.kdv-hurt'), esc: $('.kdv-esc'), btns: $('.kdv-btns'), cross: $('.kdv-cross'),
  };
  H.catch.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    D.tapHit = true;
  });
  const touch = { up: false, down: false, dash: false };
  for (const [el, k] of [[$('.kdv-up'), 'up'], [$('.kdv-dn'), 'down'], [$('.kdv-dsh'), 'dash']]) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); touch[k] = true; });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => { if (k !== 'dash') touch[k] = false; });
  }

  // ---------- 起海底 ----------
  let warmed = false;
  function ensure() {
    if (O) return O;
    O = buildOcean(scene, { mobile: mobile() });
    O.group.position.set(OX, 0, OZ);
    OB = createObstacles(O, { mobile: mobile() });
    fx = createBurstFx(O.group, mobile() ? 300 : 520);
    fx.points.visible = false;
    diver = buildDiver();
    O.group.add(diver.group);
    return O;
  }
  // ⚡ 預先編譯海底啲 shader（喺 Rud 傾偈／揀嘢嗰陣做，落水唔會卡）
  function warm() {
    ensure();
    if (warmed || !ctx.renderer?.compileAsync) return;
    warmed = true;
    const was = O.group.visible;
    O.group.visible = true;
    for (const g of Object.values(O.zoneGroups)) g.visible = true;
    fx.points.visible = true;
    const tmp = [];
    for (const name of Object.keys(DIVE_MODELS)) {
      const obj = getModel(name);
      obj.position.set(0, -500, 0);
      tmp.push([name, obj]);
    }
    view.updateMatrixWorld();
    const r = ctx.renderer;
    const before = r.getRenderTarget();
    r.setRenderTarget(ctx.compileTarget?.() || null);
    r.compileAsync(scene, view).catch(() => {}).finally(() => {
      for (const [name, obj] of tmp) releaseModel(name, obj);
    });
    r.setRenderTarget(before);
    O.group.visible = was;
    fx.points.visible = was;
  }

  // ---------- 寵物 pool ----------
  function getModel(name) {
    const list = pool.get(name);
    let obj = list?.pop();
    if (!obj) {
      obj = DIVE_MODELS[name]();
      obj.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; });
      O.group.add(obj);
    }
    obj.visible = true;
    return obj;
  }
  function releaseModel(name, obj) {
    obj.visible = false;
    obj.scale.setScalar(1);
    if (!pool.has(name)) pool.set(name, []);
    pool.get(name).push(obj);
  }
  function removePet(pet) {
    const i = pets.indexOf(pet);
    if (i >= 0) pets.splice(i, 1);
    releaseModel(pet.name, pet.obj);
    if (D.target === pet) D.target = null;
  }

  // ---------- 地形 ----------
  const gapOk = (x, z, r = RAD) => ceilY(x, z) - floorY(x, z) > r * 2 + 0.3;
  function clampY(v, r) {
    const f = floorY(v.x, v.z) + r;
    const c = ceilY(v.x, v.z) - r;
    let hit = false;
    if (v.y < f) { v.y = f; hit = true; }
    if (v.y > c) { v.y = c; hit = true; }
    return hit;
  }
  const freeAt = (x, y, z, r) => gapOk(x, z, r) && y > floorY(x, z) + r && y < ceilY(x, z) - r && !O.solids.hits(x, y, z, r);

  // ---------- 出寵物 ----------
  const MAX_PETS = () => (mobile() ? 5 : 9); // ⚡ 每隻寵物 ~30 個 mesh
  function pickPet(zoneId) {
    const d = diveSave();
    if (!d.firstFisch) return FISCH; // 🐟 Rud：「你第一隻一定係 Fisch！」
    const table = DIVE_SPAWNS[zoneId] || DIVE_SPAWNS.shallows;
    const luck = netOf().luck * diveBoost();
    const icejawAlive = pets.some((q) => q.name === ABYSSAL_ICEJAW);
    const list = [];
    let sum = 0;
    for (const [name, w] of Object.entries(table)) {
      if (name === ABYSSAL_ICEJAW && (icejawAlive || zoneId !== 'abyss')) continue;
      const info = DIVE_PETS.find((q) => q.name === name);
      if (!info) continue;
      const k = w * luck ** Math.max(0, RANK[info.rarity] - 2);
      sum += k;
      list.push([name, k]);
    }
    let x = Math.random() * sum;
    for (const [name, k] of list) if ((x -= k) <= 0) return name;
    return list[0]?.[0] || FISCH;
  }
  function spawnPet(name, x, y, z) {
    const info = DIVE_PETS.find((q) => q.name === name);
    if (!info) return null;
    const obj = getModel(name);
    const scale = WILD_SCALE[name] || 1.2;
    obj.scale.setScalar(0.01);
    const pet = {
      name, info, obj, scale, rarity: info.rarity, home: new THREE.Vector3(x, y, z), pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(),
      target: new THREE.Vector3(x, y, z), speed: SWIM_SPEED[info.rarity] || 2, fleeT: 0, fleeCd: 0, held: false, gone: 0, born: 0,
      h: (obj.userData.height || 1.6) * scale, phase: Math.random() * 10, yaw: Math.random() * PI * 2,
    };
    pickTarget(pet);
    pets.push(pet);
    placePet(pet, 0);
    return pet;
  }
  function pickTarget(pet) {
    const R = pet.name === ABYSSAL_ICEJAW ? 16 : 9;
    const t = pet.target.set(pet.home.x + (Math.random() - 0.5) * R * 2, pet.home.y + (Math.random() - 0.5) * 6, pet.home.z + (Math.random() - 0.5) * R * 2);
    t.z = clamp(t.z, BOUNDS.zMin + 4, BOUNDS.zMax - 4);
    if (!gapOk(t.x, t.z, pet.h * 0.5)) t.set(pet.home.x, pet.home.y, pet.home.z);
    t.y = clamp(t.y, floorY(t.x, t.z) + 1.2 + pet.h * 0.4, ceilY(t.x, t.z) - 1.2 - pet.h * 0.3);
    if (O.inCave(t) || t.z < O.cave.crack.z + 1) t.copy(pet.home); // 🛷 秘密洞入面唔好有寵物
  }
  const _f = new THREE.Vector3();
  const _r = new THREE.Vector3();
  function trySpawn() {
    if (pets.length >= MAX_PETS()) return;
    const d = diveSave();
    mainCamera.getWorldDirection(_f);
    // 🐟 第一次：喺你前面放幾條 Fisch（容易捉）
    if (!d.firstFisch) {
      if (pets.length >= 3) return;
      for (let tries = 0; tries < 6; tries++) {
        const dist = 8 + Math.random() * 7;
        const x = p.x + _f.x * dist + (Math.random() - 0.5) * 6;
        const z = p.z + _f.z * dist + (Math.random() - 0.5) * 6;
        const y = clamp(p.y + _f.y * dist * 0.5 + (Math.random() - 0.5) * 3, floorY(x, z) + 2, ceilY(x, z) - 2);
        if (freeAt(x, y, z, 1.2)) { spawnPet(FISCH, x, y, z); return; }
      }
      return;
    }
    for (let tries = 0; tries < 8; tries++) {
      // 多數喺前面出（你望緊嘅方向）
      const a = Math.atan2(_f.z, _f.x) + (Math.random() - 0.5) * (Math.random() < 0.7 ? 1.8 : PI * 2);
      const dist = 16 + Math.random() * 14;
      const x = p.x + Math.cos(a) * dist;
      const z = clamp(p.z + Math.sin(a) * dist, BOUNDS.zMin + 3, BOUNDS.zMax - 3);
      const fy = floorY(x, z);
      const cy = ceilY(x, z);
      if (cy - fy < 5) continue;
      let y = clamp(p.y + (Math.random() - 0.5) * 14, fy + 2.2, cy - 2.2);
      const zid = zoneIdAt(z);
      const name = pickPet(zid);
      // 🐉 Icejaw：淨係 The Abyss 最深嘅黑暗位（貼近海底）
      if (name === ABYSSAL_ICEJAW) y = clamp(fy + 6, fy + 5, cy - 4);
      if (!freeAt(x, y, z, 1.6) || O.inCave(_r.set(x, y, z)) || z < O.cave.crack.z + 1) continue;
      spawnPet(name, x, y, z);
      return;
    }
  }

  // ---------- 寵物郁 ----------
  const _v = new THREE.Vector3();
  const _w = new THREE.Vector3();
  function placePet(pet, time) {
    const o = pet.obj;
    // ⚡ 太遠（霧後面）：唔畫、唔郁動畫
    o.visible = pet.pos.distanceToSquared(CAM.pos) < (CAM.far + pet.h) ** 2;
    if (!o.visible) return;
    o.position.set(pet.pos.x, pet.pos.y - pet.h * 0.5, pet.pos.z);
    const sp = pet.vel.length();
    if (sp > 0.25) {
      // 模型面向 -z
      const want = Math.atan2(-pet.vel.x, -pet.vel.z);
      let dy = want - pet.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      pet.yaw += dy * 0.1;
    }
    const pitch = clamp(sp > 0.2 ? Math.atan2(pet.vel.y, Math.hypot(pet.vel.x, pet.vel.z)) * 0.6 : 0, -0.55, 0.55);
    o.rotation.set(pitch, pet.yaw, pet.held ? Math.sin(time * 26) * 0.25 : 0, 'YXZ');
    o.userData.animate?.(time + pet.phase, Math.min(1, sp / 2));
  }
  function updatePets(dt, time) {
    for (let i = pets.length - 1; i >= 0; i--) {
      const pet = pets[i];
      pet.born += dt;
      if (pet.gone > 0) {
        pet.gone += dt;
        pet.pos.addScaledVector(pet.vel, dt);
        pet.obj.scale.setScalar(pet.scale * Math.max(0.01, 1 - pet.gone));
        placePet(pet, time);
        if (pet.gone > 1) removePet(pet);
        continue;
      }
      if (pet.caughtT != null) {
        // 捉到：吸入個網
        pet.caughtT += dt;
        const k = Math.min(1, pet.caughtT / 0.55);
        diver.netTip(_v);
        _v.x -= OX;
        _v.z -= OZ;
        pet.pos.lerp(_v, Math.min(1, k * 0.35 + 0.05));
        pet.obj.scale.setScalar(pet.scale * Math.max(0.01, 1 - k));
        placePet(pet, time);
        if (k >= 1) removePet(pet);
        continue;
      }
      if (pet.born < 0.5) pet.obj.scale.setScalar(pet.scale * Math.max(0.01, pet.born / 0.5));
      else if (pet.obj.scale.x !== pet.scale) pet.obj.scale.setScalar(pet.scale);
      const dp = pet.pos.distanceTo(p);
      if (dp > 62 && !pet.held) {
        removePet(pet);
        continue;
      }
      if (!pet.held) {
        pet.fleeCd -= dt;
        // 稀有啲嘅會閃開（Common 唔會）
        if (pet.fleeT <= 0 && pet.fleeCd <= 0 && dp < 3.6 && RANK[pet.rarity] >= 1 && D.mg?.pet !== pet) {
          pet.fleeT = 1.1 + RANK[pet.rarity] * 0.12;
          pet.fleeCd = 4.5 - netOf().slow * 4;
          _v.subVectors(pet.pos, p).setY(0).normalize().multiplyScalar(8);
          pet.target.copy(pet.pos).add(_v);
          pet.target.y = clamp(pet.pos.y + (Math.random() - 0.3) * 3, floorY(pet.target.x, pet.target.z) + 1.5, ceilY(pet.target.x, pet.target.z) - 1.5);
          play('kdBlub');
        }
        const fleeing = pet.fleeT > 0;
        pet.fleeT -= dt;
        _v.copy(pet.target).sub(pet.pos);
        const d = _v.length();
        if (d < 1.2 && !fleeing) pickTarget(pet);
        const sp = pet.speed * (fleeing ? 2.6 : 1) * (0.8 + 0.2 * Math.sin(time * 1.3 + pet.phase));
        _v.normalize().multiplyScalar(sp);
        _v.y += Math.sin(time * 1.7 + pet.phase) * 0.25;
        pet.vel.lerp(_v, Math.min(1, dt * (fleeing ? 4 : 1.4)));
        pet.pos.addScaledVector(pet.vel, dt);
        const r0 = pet.h * 0.4;
        if (!gapOk(pet.pos.x, pet.pos.z, r0)) {
          pet.pos.addScaledVector(pet.vel, -dt);
          pickTarget(pet);
        }
        clampY(pet.pos, 0.8 + r0);
        if (O.solids.pushOut(pet.pos, r0)) pickTarget(pet);
      } else {
        pet.vel.multiplyScalar(0.9);
      }
      placePet(pet, time);
    }
  }

  // ---------- 🥅 捉寵物小遊戲 ----------
  function startCatch(pet) {
    const c = DIVE_CATCH[pet.rarity] || DIVE_CATCH.Common;
    const n = netOf();
    D.mg = {
      pet, need: c.hits, hits: 0, misses: 0, allowed: n.misses, zoneW: Math.min(0.6, c.zone + n.zone), speed: c.speed * (1 - n.slow), needle: 0, dir: 1, zoneC: 0.5, flash: 0, wait: 0.25,
    };
    D.mg.zoneC = 0.25 + Math.random() * 0.5;
    pet.held = true;
    diver.swing();
    play('kdNet');
    fx.burst(pet.pos.x, pet.pos.y, pet.pos.z, { n: 16, color: [0.9, 1.4, 1.6], speed: 2.5, up: 1.5, gravity: -2, life: 0.8 });
    const ri = rarityInfo(pet.rarity);
    H.catchT.innerHTML = `🥅 CATCH THE <b style="color:${ri.color}">${esc(pet.info.emoji)} ${esc(pet.name.toUpperCase())}</b>! <small style="color:${ri.color}">${pet.rarity}</small>`;
    H.catch.hidden = false;
    H.catch.classList.remove('good', 'bad');
    drawCatch();
  }
  function drawCatch() {
    const m = D.mg;
    if (!m) return;
    H.zone.style.left = `${(m.zoneC - m.zoneW / 2) * 100}%`;
    H.zone.style.width = `${m.zoneW * 100}%`;
    H.needle.style.left = `${m.needle * 100}%`;
    let dots = '';
    for (let i = 0; i < m.need; i++) dots += `<span class="${i < m.hits ? 'on' : ''}">🐾</span>`;
    dots += '<em>';
    for (let i = 0; i < m.allowed; i++) dots += i < m.allowed - m.misses ? '💙' : '🖤';
    dots += '</em>';
    H.dots.innerHTML = dots;
  }
  function updateCatch(dt, hitK) {
    const m = D.mg;
    m.wait -= dt;
    m.needle += m.dir * m.speed * dt * 0.9;
    if (m.needle > 1) { m.needle = 2 - m.needle; m.dir = -1; }
    if (m.needle < 0) { m.needle = -m.needle; m.dir = 1; }
    if (hitK && m.wait <= 0) {
      m.wait = 0.18;
      if (Math.abs(m.needle - m.zoneC) <= m.zoneW / 2 + 0.01) {
        m.hits++;
        play('kdHit');
        H.catch.classList.remove('good', 'bad');
        void H.catch.offsetWidth;
        H.catch.classList.add('good');
        diver.swing();
        CAM.shake = Math.max(CAM.shake, 0.15);
        fx.burst(m.pet.pos.x, m.pet.pos.y, m.pet.pos.z, { n: 16, color: [0.8, 2.2, 1.2], speed: 3, up: 1, gravity: -1, life: 0.6 });
        if (m.hits >= m.need) return finishCatch(true);
        m.zoneC = clamp(m.zoneC + (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.3), m.zoneW / 2 + 0.02, 1 - m.zoneW / 2 - 0.02);
        m.speed *= 1.08;
      } else {
        m.misses++;
        play('kdMiss');
        H.catch.classList.remove('good', 'bad');
        void H.catch.offsetWidth;
        H.catch.classList.add('bad');
        if (m.misses >= m.allowed) return finishCatch(false);
      }
    }
    drawCatch();
  }
  function finishCatch(ok) {
    const m = D.mg;
    D.mg = null;
    H.catch.hidden = true;
    const pet = m.pet;
    pet.held = false;
    if (!ok) {
      play('kdEscape');
      ctx.toast(`💨 The ${pet.name} got away! Try again${netOf().id === 'rope' ? ' (a better net from Rud helps!)' : ''}`, 3);
      pet.gone = 0.001;
      _v.subVectors(pet.pos, p).normalize().multiplyScalar(10);
      pet.vel.copy(_v).setY(2);
      fx.burst(pet.pos.x, pet.pos.y, pet.pos.z, { n: 24, color: [0.9, 1.3, 1.5], speed: 3, up: 2, gravity: -2, life: 0.9 });
      return;
    }
    pet.caughtT = 0;
    diver.swing();
    givePet(pet.name, pet.pos);
  }
  function givePet(name, at = p) {
    const info = DIVE_PETS.find((q) => q.name === name);
    const d = diveSave();
    const kg = Math.max(0.1, Math.round(randomKg(info) * 10) / 10);
    state.pets.push({ name, biome: info.biome, kg, rarity: info.rarity, onPlot: false }); // ⚙️ 新寵物：state.js 會標 needsMachine
    let bonus = '';
    if (!state.indexFound.includes(name)) {
      state.indexFound.push(name);
      const reward = INDEX_NEW_SPECIES_REWARD[info.biome] || 0;
      state.money += reward;
      if (reward) bonus = ` 📖 NEW! +$${short(reward)}`;
    }
    d.caught++;
    d.diveCaught[name] = (d.diveCaught[name] || 0) + 1;
    const first = name === FISCH && !d.firstFisch;
    if (first) d.firstFisch = true;
    save();
    D.summary.pets.push(info.emoji);
    const ri = rarityInfo(info.rarity);
    const big = RANK[info.rarity] >= 3;
    play(big ? 'kdBigCatch' : 'kdCaught');
    CAM.shake = Math.max(CAM.shake, big ? 0.7 : 0.3);
    fx.burst(at.x, at.y, at.z, { n: big ? 70 : 36, color: big ? [2.6, 2.0, 0.5] : [0.8, 2.2, 2.6], speed: big ? 7 : 4.5, up: 3, gravity: -1.5, life: 1.2 });
    fx.burst(at.x, at.y, at.z, { n: 20, color: [2.4, 2.4, 2.4], speed: 2.5, up: 2, gravity: -2.5, life: 1.4 });
    ctx.banner(`${info.emoji} ${name.toUpperCase()}!`, `${info.rarity} • ${kg} kg • it's in your backpack!${bonus}`, { color: ri.color, glow: big ? 'rgba(255,215,64,.95)' : 'rgba(90,220,255,.85)', time: big ? 3.4 : 2.4, shake: big });
    if (first) setTimeout(() => ctx.toast("🤿 Rud: \"Your first FISCH! Told you! Now go deeper for rarer pets!\"", 5), 2400);
    if (name === ABYSSAL_ICEJAW) setTimeout(() => ctx.toast('🐉 THE KING OF THE FROZEN DEEP IS YOURS!!', 5), 2600);
    ctx.onCatch?.(name, info.rarity);
  }

  // ---------- 🗝️ 秘密鑰匙 + 🪨 逃走 ----------
  function takeKey() {
    const d = diveSave();
    if (d.secretKey) return;
    d.secretKey = true;
    const canes = Math.round(DIVE_KEY_CANES * diveBoost());
    addCanes(canes);
    D.summary.canes += canes;
    D.summary.key = true;
    save();
    O.hideKey(true);
    play('kdKey');
    const c = O.cave.chest;
    fx.burst(c.x, c.y + 0.6, c.z, { n: 120, color: [2.6, 2.0, 0.5], speed: 7, up: 3, gravity: -0.5, life: 2 });
    fx.burst(c.x, c.y + 0.6, c.z, { n: 60, color: [2.4, 0.4, 0.5], speed: 4, up: 4, gravity: -0.5, life: 1.6 });
    CAM.shake = 0.9;
    ctx.banner('🗝️ SECRET CHRISTMAS KEY!', `You found it! +${canes} 🍭 • Shh... don't tell anyone! 🤫`, { color: '#ffe066', glow: 'rgba(255,200,40,.95)', time: 3.6, shake: true });
    ctx.onKey?.();
    setTimeout(() => D.active && startEscape(), 3000);
  }
  function startEscape() {
    D.escape = { t: DIVE_ESCAPE_TIME };
    OB.quake(DIVE_ESCAPE_TIME);
    play('kdRumble');
    CAM.shake = 1;
    ctx.banner('🪨 THE CAVE IS SHAKING!', 'Swim back out through the red crack! QUICK! 🏃', { color: '#ff8a80', glow: 'rgba(255,60,60,.9)', time: 2.6, shake: true });
  }
  function updateEscape(dt) {
    const E = D.escape;
    if (!E) return;
    E.t -= dt;
    E.rumble = (E.rumble || 0) - dt;
    if (E.rumble <= 0) { play('kdRumble'); E.rumble = 1.6; }
    CAM.shake = Math.max(CAM.shake, 0.35);
    H.esc.hidden = false;
    H.esc.innerHTML = `🪨 ESCAPE THE CAVE! <b>${Math.ceil(Math.max(0, E.t))}</b>s`;
    const out = p.z > O.cave.crack.z + 1.5;
    if (out) {
      D.escape = null;
      OB.quake(0);
      H.esc.hidden = true;
      const d = diveSave();
      const first = !d.escaped;
      d.escaped = true;
      const canes = Math.round(DIVE_ESCAPE_CANES * diveBoost());
      addCanes(canes);
      D.summary.canes += canes;
      save();
      play('kdSafe');
      ctx.banner('🏃 YOU ESCAPED!', `Phew! +${canes} 🍭${first ? ' • Now swim home and tell Rud! 🤿' : ''}`, { color: '#b9f6ca', glow: 'rgba(80,255,160,.9)', time: 3.2 });
    } else if (E.t <= 0) {
      D.escape = null;
      OB.quake(0);
      H.esc.hidden = true;
      D.air = Math.max(1, D.air - D.airMax * 0.25);
      ctx.toast('😮‍💨 The shaking stopped... that was scary! (you lost some air)', 4);
    }
  }

  // ---------- 🗺️ 新地帶：大字卡 ----------
  function zoneCard(z) {
    H.cardEm.textContent = z.emoji;
    H.cardNm.textContent = z.name.toUpperCase();
    H.cardSub.textContent = z.sub || '';
    H.card.hidden = false;
    H.card.classList.remove('go');
    void H.card.offsetWidth;
    H.card.classList.add('go');
    clearTimeout(D.cardTimer);
    D.cardTimer = setTimeout(() => (H.card.hidden = true), 3200);
  }

  // ---------- 落水 / 出水 ----------
  const saved = {};
  function applyGear() {
    const g = gearOf();
    diver.setGear(g);
    D.airMax = suitOf().air + tankOf().air;
  }
  function start(zoneId = 'shallows') {
    ensure();
    const d = diveSave();
    if (!d.zones.includes(zoneId)) zoneId = 'shallows';
    d.dives++;
    save();
    applyGear();
    D.air = D.airMax;
    D.active = true;
    D.mg = null;
    D.target = null;
    D.spawnCd = 0.6;
    D.lowCd = 0;
    D.puffCd = 0.4;
    D.zoneId = '';
    D.dashT = 0;
    D.dashCd = 0;
    D.safe = 1.5;
    D.hurt = 0;
    D.escape = null;
    D.summary = { pets: [], canes: 0, key: false, depth: 0, rings: 0, hits: 0, zone: zoneId };
    for (const pet of [...pets]) removePet(pet);
    O.reset();
    OB.reset();
    O.hideKey(!!d.secretKey);
    const s = ZONE_START[zoneId];
    p.set(s.x, s.y, s.z);
    if (zoneId === 'shallows') {
      p.set(0.2, -1.6, 0);
      vel.set(0, -6.5, -1.2); // 撲通！插落水
    } else {
      vel.set(0, -3, -2);
      setTimeout(() => D.active && ctx.toast(`🪢 Rud lowered you on his rope straight to the ${zoneInfo(zoneId).name}!`, 3.5), 2900);
    }
    diver.setYaw(PI / 2);
    diver.group.position.copy(p);
    CAM.init = true;
    CAM.shake = 0.25;
    O.group.visible = true;
    fx.points.visible = true;
    fx.burst(p.x, p.y + 0.2, p.z, { n: 70, color: [1.0, 1.6, 1.8], speed: 3, up: 2.5, gravity: -3, life: 1.4, spread: 1.2 });
    hud.hidden = false;
    H.catch.hidden = true;
    H.card.hidden = true;
    H.esc.hidden = true;
    H.btns.hidden = !mobile();
    H.dash.classList.toggle('mob', mobile());
    touch.up = touch.down = touch.dash = false;
    H.keys.hidden = false;
    H.keys.innerHTML = mobile()
      ? '🕹️ Joystick = swim • drag = look • <b>UP/DOWN</b> • <b>💨 DASH</b> • <b>USE</b> = net'
      : '🖱️ Mouse = look • <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> swim • <kbd>Space</kbd> up • <kbd>Shift</kbd> down • <kbd>Q</kbd> dash • <kbd>E</kbd> / click = net • <kbd>R</kbd> = surface';
    clearTimeout(D.keysTimer);
    D.keysTimer = setTimeout(() => (H.keys.hidden = true), 11000);
    // 燈：借用 dimension.js 嘅 3 盞（唔加新燈 → 唔使重新編譯）
    const L = ctx.lights;
    saved.colors = ['playerLight', 'fountainLight', 'portalLight'].map((k) => [k, L[k].color.getHex(), L[k].distance, L[k].decay]);
    saved.sun = { pos: L.sun.position.clone(), target: L.sun.target.position.clone(), color: L.sun.color.getHex(), intensity: L.sun.intensity };
    saved.hemi = { color: L.hemi.color.getHex(), ground: L.hemi.groundColor.getHex(), intensity: L.hemi.intensity };
    L.playerLight.color.set(lightOf().color);
    L.playerLight.distance = lightOf().range;
    L.playerLight.decay = 1.1;
    L.fountainLight.decay = 1.3;
    L.portalLight.decay = 1.2;
    D.prevFog = { color: scene.fog.color.getHex(), near: scene.fog.near, far: scene.fog.far };
  }
  function stop() {
    if (!O) return;
    D.active = false;
    D.mg = null;
    D.escape = null;
    OB.quake(0);
    for (const pet of [...pets]) removePet(pet);
    O.group.visible = false;
    fx.points.visible = false;
    hud.hidden = true;
    H.tag.hidden = true;
    H.ret.hidden = true;
    clearTimeout(D.cardTimer);
    clearTimeout(D.keysTimer);
    const L = ctx.lights;
    for (const [k, c, dist, dec] of saved.colors || []) {
      L[k].color.setHex(c);
      L[k].distance = dist;
      L[k].decay = dec;
    }
    saved.colors = null;
    if (saved.sun) {
      L.sun.position.copy(saved.sun.pos);
      L.sun.target.position.copy(saved.sun.target);
      L.sun.target.updateMatrixWorld();
      L.sun.color.setHex(saved.sun.color);
      L.sun.intensity = saved.sun.intensity;
      L.hemi.color.setHex(saved.hemi.color);
      L.hemi.groundColor.setHex(saved.hemi.ground);
      L.hemi.intensity = saved.hemi.intensity;
      saved.sun = null;
    }
    if (D.prevFog) {
      scene.fog.color.setHex(D.prevFog.color);
      scene.fog.near = D.prevFog.near;
      scene.fog.far = D.prevFog.far;
      D.prevFog = null;
    }
    const d = diveSave();
    d.bestDepth = Math.max(d.bestDepth || 0, Math.round(D.summary.depth));
    save();
  }

  // ---------- 🎥 第三身鏡頭 ----------
  const _cf = new THREE.Vector3();
  const _ct = new THREE.Vector3();
  const _cd = new THREE.Vector3();
  const _cp = new THREE.Vector3();
  function camera(cam, dt) {
    if (!O) return;
    cam.quaternion.copy(mainCamera.quaternion);
    _cf.set(0, 0, -1).applyQuaternion(cam.quaternion);
    // 望住潛水員頭頂少少上面；捉緊 = 拉近
    _ct.copy(p).add(_cd.set(0, 1.25, 0));
    const want = D.mg ? 5.8 : mobile() ? 7.4 : 8.2;
    // 撞牆：由潛水員行出去，撞到就停
    let ok = 0.9;
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      const d = (want * i) / steps;
      _cp.copy(_ct).addScaledVector(_cf, -d);
      _cp.y += d * 0.08;
      if (!gapOk(_cp.x, _cp.z, 0.4) || _cp.y < floorY(_cp.x, _cp.z) + 0.4 || _cp.y > ceilY(_cp.x, _cp.z) - 0.4 || O.solids.hits(_cp.x, _cp.y, _cp.z, 0.35)) break;
      ok = d;
    }
    // 拉近要快、拉遠要慢
    const k = CAM.init ? 1 : ok < CAM.dist ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 2.2);
    CAM.dist += (ok - CAM.dist) * k;
    CAM.init = false;
    CAM.pos.copy(_ct).addScaledVector(_cf, -CAM.dist);
    CAM.pos.y += CAM.dist * 0.08;
    CAM.shake = Math.max(0, CAM.shake - dt * 1.6);
    const sh = CAM.shake * CAM.shake;
    const t = D.t;
    cam.position.set(OX + CAM.pos.x + Math.sin(t * 37) * sh * 0.4, CAM.pos.y + Math.cos(t * 41) * sh * 0.4 + Math.sin(t * 1.1) * 0.04, OZ + CAM.pos.z + Math.sin(t * 29) * sh * 0.3);
    cam.rotateZ(Math.sin(t * 0.8) * 0.012);
    const fov = FOV + (D.dashT > 0 ? 10 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 8);
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    diver.group.visible = CAM.dist > 1.5;
  }

  // ---------- 撞到嘢 ----------
  function getHit(kind, n) {
    D.safe = DIVE_HIT_SAFE;
    D.hurt = 1;
    const lose = DIVE_HIT_AIR * (1 - tankOf().armor);
    D.air = Math.max(0.5, D.air - lose);
    vel.addScaledVector(n, DIVE_HIT_PUSH);
    D.summary.hits++;
    CAM.shake = Math.max(CAM.shake, 0.6);
    play(kind === 'zap' ? 'kdZap' : 'kdBonk');
    const col = kind === 'zap' ? [2.4, 2.2, 0.6] : kind === 'icicle' || kind === 'tunnel' ? [1.4, 2.2, 2.6] : [2.6, 0.6, 0.5];
    fx.burst(p.x, p.y + 0.6, p.z, { n: 26, color: col, speed: 4, up: 2, gravity: -1, life: 0.7 });
    const words = { zap: '⚡ ZAP!', pop: '💥 POP!', anchor: '⚓ BONK!', wheel: '⚙️ OUCH!', icicle: '🧊 CRASH!', tunnel: '🧊 CRUNCH!', rock: '🪨 BONK!' };
    floatText(`${words[kind] || '💥 OUCH!'} −${Math.round(lose)}s 🫧`, '#ff8a80');
  }
  function floatText(t, color) {
    const el = document.createElement('div');
    el.className = 'kdv-float';
    el.style.color = color;
    el.textContent = t;
    hud.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  // ---------- 每格 ----------
  const hemiTop = new THREE.Color(0x9fe8ff);
  const hemiDeep = new THREE.Color(0x1a3466);
  const _fog = new THREE.Color();
  const _scr = new THREE.Vector3();
  const _old = new THREE.Vector3();
  let lastTagKey = '';
  const toScreen = (x, y, z, out) => out.set(OX + x, y, OZ + z).project(view);

  function update(dt, time, input, pressed) {
    if (!D.active) return null;
    const d = diveSave();
    D.t += dt;
    const useKey = pressed.has('KeyE'); // E／左撳／手機 USE
    const hitKey = useKey || pressed.has('Space') || D.tapHit; // 捉緊：Space、撳個條都得
    D.tapHit = false;
    let result = null;

    // ---- 游水（3D：鏡頭方向 + 上落）----
    const suit = suitOf();
    const fins = finsOf();
    const lock = !!D.mg || input.lock;
    mainCamera.getWorldDirection(_f);
    _r.crossVectors(_f, UP).normalize();
    const upK = (input.up || touch.up ? 1 : 0) - (input.down || touch.down ? 1 : 0);
    _w.set(0, 0, 0);
    if (!lock) {
      _w.addScaledVector(_f, input.fwd || 0).addScaledVector(_r, input.side || 0).addScaledVector(UP, upK);
      if (_w.lengthSq() > 1) _w.normalize();
      _w.multiplyScalar(suit.speed * fins.speedMul);
    }
    D.moving = _w.lengthSq() > 0.01;
    // 💨 Dash
    D.dashCd = Math.max(0, D.dashCd - dt);
    const wantDash = (pressed.has('KeyQ') || input.dash || touch.dash) && !lock;
    touch.dash = false;
    if (wantDash && D.dashCd <= 0) {
      D.dashT = DIVE_DASH_TIME;
      D.dashCd = fins.dashCd;
      D.dashDir.copy(D.moving ? _w : _f).normalize();
      play('kdDash');
      fx.burst(p.x, p.y, p.z, { n: 30, color: [0.9, 1.6, 1.9], speed: 3, up: 0.5, gravity: -1.5, life: 0.8 });
      O.puff(p.x, p.y, p.z, 6);
    } else if (wantDash && D.dashCd > 0) play('kdMiss');
    if (D.dashT > 0) {
      D.dashT -= dt;
      vel.lerp(_v.copy(D.dashDir).multiplyScalar(fins.dash), 1 - Math.exp(-dt * 14));
    } else {
      vel.lerp(_w, 1 - Math.exp(-dt * (D.moving ? 3.4 : 1.5)));
      if (!D.moving) vel.y += Math.sin(D.t * 1.3) * 0.06 * dt; // 浮浮地
    }

    // ---- 💥 障礙物（力、噴泉、撞）----
    const R = OB.update(dt, time, p, RAD);
    vel.addScaledVector(R.force, dt);
    if (R.launch && vel.y < R.launch) vel.y = R.launch;
    D.safe = Math.max(0, D.safe - dt);
    D.hurt = Math.max(0, D.hurt - dt * 2);
    if (R.hit && D.safe <= 0 && D.dashT <= 0 && !D.mg) getHit(R.hit.kind, R.hit.n);
    if (vel.lengthSq() > 34 * 34) vel.setLength(34);

    // ---- 移動 + 撞牆（快就分幾步）----
    const stepN = Math.max(1, Math.ceil((vel.length() * dt) / 0.6));
    const sdt = dt / stepN;
    let bumped = false;
    for (let s = 0; s < stepN; s++) {
      _old.copy(p);
      p.addScaledVector(vel, sdt);
      p.z = clamp(p.z, BOUNDS.zMin, BOUNDS.zMax);
      p.x = clamp(p.x, -BOUNDS.x, BOUNDS.x);
      if (!gapOk(p.x, p.z)) {
        // 牆：試吓淨係郁 x 或者 z（沿住牆滑）
        if (gapOk(_old.x, p.z)) p.x = _old.x;
        else if (gapOk(p.x, _old.z)) p.z = _old.z;
        else { p.x = _old.x; p.z = _old.z; }
        bumped = true;
      }
      const nearHole = p.x * p.x + p.z * p.z < (HOLE_R - 0.4) ** 2;
      const f = floorY(p.x, p.z) + RAD;
      const c = nearHole ? 0.4 : ceilY(p.x, p.z) - RAD;
      if (p.y < f) { p.y = f; if (vel.y < 0) vel.y *= 0.2; }
      if (p.y > c) { p.y = c; if (vel.y > 0) vel.y *= 0.2; }
      if (O.solids.pushOut(p, RAD)) bumped = true;
    }
    if (bumped) {
      // 撞牆：速度跟住變（唔好黐住）
      _v.subVectors(p, _old);
      if (_v.lengthSq() < 1e-6) vel.multiplyScalar(0.6);
    }
    const depth = Math.max(0, -p.y);
    D.summary.depth = Math.max(D.summary.depth, depth);
    const deepCam = clamp(-CAM.pos.y / 130, 0, 1);

    // ⬆ 返水面（喺洞口向上游）
    const nearHole = p.x * p.x + p.z * p.z < (HOLE_R - 0.4) ** 2;
    if (nearHole && p.y > -0.3 && !D.mg) result = 'surface';
    if (input.surface) result = 'surface';

    // ---- 🗺️ 新地帶 ----
    {
      const zid = zoneIdAt(p.z);
      if (zid !== D.zoneId) {
        const [z0] = ZONE_Z[zid];
        const inside = D.zoneId === '' || (p.z < z0 - 1.5 && p.z > ZONE_Z[zid][1] + 1.5); // 邊界附近唔好閃嚟閃去：入咗 1.5 米先算
        if (inside) {
          const was = D.zoneId;
          D.zoneId = zid;
          if (!d.zones.includes(zid)) {
            d.zones.push(zid);
            save();
            if (was) setTimeout(() => D.active && ctx.toast(`🪢 New! Next time Rud can lower you straight to the ${zoneInfo(zid).name}.`, 4), 3400);
          }
          if (was) {
            play('kdZone');
            zoneCard(zoneInfo(zid));
          } else {
            clearTimeout(D.cardTimer);
            D.cardTimer = setTimeout(() => D.active && D.zoneId === zid && zoneCard(zoneInfo(zid)), 2800);
          }
        }
      }
    }

    // ---- 🫧 空氣 ----
    D.inVent = false;
    for (const v of O.vents) {
      if (Math.abs(p.z - v.z) > v.r + 1) continue;
      if (Math.hypot(p.x - v.x, p.z - v.z) < v.r && p.y > v.y && p.y < v.top + 1) D.inVent = true;
    }
    const atHole = p.x * p.x + p.z * p.z < 16 && p.y > -4.5;
    if (D.inVent || atHole) {
      const before = D.air;
      D.air = Math.min(D.airMax, D.air + (atHole ? D.airMax : DIVE_AIR_VENT_REFILL) * dt);
      D.refillCd -= dt;
      if (D.air > before + 0.01 && D.refillCd <= 0) {
        play('kdRefill');
        D.refillCd = 0.9;
      }
    } else if (!D.mg) {
      D.air -= dt * (1 + depth * DIVE_AIR_DEPTH_DRAIN);
    }
    // 🌟 金環
    if (R.rings) {
      const canes = Math.round(DIVE_RING_CANES * R.rings * diveBoost());
      addCanes(canes);
      D.summary.canes += canes;
      D.summary.rings += R.rings;
      d.rings = (d.rings || 0) + R.rings;
      D.air = Math.min(D.airMax, D.air + DIVE_RING_AIR * R.rings);
      D.pickSave = true;
      play('kdRing');
      const g = R.ringAt;
      fx.burst(g.x, g.y, g.z, { n: 40, color: [2.6, 2.0, 0.5], speed: 4, up: 1, gravity: -0.5, life: 0.9, spread: 2 });
      floatText(`🌟 +${canes} 🍭  +${DIVE_RING_AIR}s 🫧`, '#ffe066');
    }
    // 障礙物嘅聲 / 粒子
    for (const e of R.events) {
      if (e === 'crack') play('kdCrack');
      else if (e === 'geyser') { play('kdGeyser'); O.puff(p.x, p.y - 1, p.z, 6); }
      else if (e === 'tunnelStart') {
        play('kdRumble');
        CAM.shake = Math.max(CAM.shake, 0.5);
        ctx.banner('🧊 THE TUNNEL IS CRACKING!', 'SWIM FAST! (press Q to dash 💨)', { color: '#b3f5ff', glow: 'rgba(80,200,255,.9)', time: 1.8 });
      } else if (e === 'tunnelOpen') ctx.toast('🧊 The ice tunnel froze back. Try again!', 2.5);
      else if (e === 'current' && !D.currentTold) { D.currentTold = true; ctx.toast('🌊 A strong current! Dash (Q) or find a calmer way.', 3); }
      else if (e.pop) {
        play('kdPop');
        fx.burst(e.x, e.y, e.z, { n: 60, color: [2.6, 0.5, 0.5], speed: 6, up: 1, gravity: -0.5, life: 1.0, spread: 1 });
        fx.burst(e.x, e.y, e.z, { n: 40, color: [2.6, 2.2, 0.6], speed: 5, up: 1, gravity: -0.5, life: 1.0, spread: 1 });
      } else if (e.shatter) {
        if (e.rock) play('kdBonk');
        else play('kdCrack');
        fx.burst(e.x, e.y, e.z, { n: 22, color: e.rock ? [0.9, 0.9, 1.1] : [1.4, 2.2, 2.6], speed: 4, up: 3, gravity: 6, life: 0.8, floor: -999 });
      } else if (e.thud) { play('kdBonk'); CAM.shake = Math.max(CAM.shake, 0.3); }
    }
    updateEscape(dt);
    const airK = clamp(D.air / D.airMax, 0, 1);
    if (airK < DIVE_AIR_WARN) {
      D.lowCd -= dt;
      if (D.lowCd <= 0) {
        play('kdAirLow');
        D.lowCd = 1.2 + airK * 4;
      }
    }
    if (D.air <= 0 && !result) {
      if (D.mg) finishCatch(false);
      result = 'air';
    }
    D.blubCd -= dt;
    if (D.blubCd <= 0) {
      play('kdBlub');
      D.blubCd = 2.5 + Math.random() * 3;
    }
    // 呼吸泡（由頭盔出）
    D.puffCd -= dt;
    if (D.puffCd <= 0) {
      D.puffCd = D.moving ? 0.55 : 0.9;
      O.puff(p.x, p.y + 1.4, p.z, D.moving ? 2 : 3);
    }

    // ---- 🐟 寵物 ----
    D.spawnCd -= dt;
    if (D.spawnCd <= 0) {
      D.spawnCd = 0.7;
      trySpawn();
    }
    updatePets(dt, time);

    // ---- 🎯 最近嘅寵物 + 互動 ----
    D.prompt = null;
    D.target = null;
    if (D.mg) {
      updateCatch(dt, hitKey);
    } else {
      const n = netOf();
      let best = null;
      let bestScore = 1e9;
      for (const pet of pets) {
        if (pet.gone || pet.caughtT != null || pet.born < 0.3) continue;
        _v.subVectors(pet.pos, p);
        const dist = _v.length();
        const reach = n.range + pet.h * 0.35;
        if (dist > reach) continue;
        const cos = dist > 0.01 ? _v.dot(_f) / dist : 1;
        if (cos < 0.15) continue; // 要望住佢（前面 ~80°）
        const score = dist / reach + (1 - cos) * 1.4;
        if (score < bestScore) {
          bestScore = score;
          best = pet;
        }
      }
      D.target = best;
      if (best) {
        const ri = rarityInfo(best.rarity);
        D.prompt = `<kbd>E</kbd> 🥅 Catch the <b style="color:${ri.color}">${esc(best.name)}</b>`;
        if (useKey) startCatch(best);
      } else {
        // 🎁 禮物 / 🗝️ 鑰匙
        let pi = -1;
        let pd = 3.2;
        O.presents.forEach((pr, i) => {
          if (pr.open || Math.abs(pr.z - p.z) > 4) return;
          const dd = Math.hypot(pr.x - p.x, pr.y - p.y, pr.z - p.z);
          if (dd < pd) { pd = dd; pi = i; }
        });
        const kp = O.key;
        const nearKey = !d.secretKey && Math.hypot(kp.x - p.x, kp.y - p.y, kp.z - p.z) < 3.8;
        if (nearKey) {
          D.prompt = '<kbd>E</kbd> 🗝️ Take the glowing key';
          if (useKey) takeKey();
        } else if (pi >= 0) {
          D.prompt = '<kbd>E</kbd> 🎁 Open the sunken present';
          if (useKey) {
            const pr = O.presents[pi];
            O.openPresent(pi);
            const [lo, hi] = DIVE_PRESENT_CANES;
            const canes = Math.round((lo + Math.random() * (hi - lo)) * diveBoost());
            addCanes(canes);
            D.summary.canes += canes;
            save();
            play('kdPresent');
            diver.swing();
            CAM.shake = Math.max(CAM.shake, 0.25);
            fx.burst(pr.x, pr.y + 0.4, pr.z, { n: 30, color: [2.4, 0.5, 0.5], speed: 3, up: 2, gravity: -1, life: 1 });
            fx.burst(pr.x, pr.y + 0.4, pr.z, { n: 20, color: [2.4, 2.4, 2.4], speed: 3, up: 2, gravity: -1, life: 1 });
            ctx.toast(`🎁 +${canes} 🍭 Candy Canes!`, 2);
          }
        } else if (useKey) {
          diver.swing(); // 空揮
          play('kdNet');
        }
      }
    }
    // 🍭 游過就攞
    for (let i = 0; i < O.pickups.length; i++) {
      const pk = O.pickups[i];
      if (pk.got || Math.abs(pk.z - p.z) > 2.5) continue;
      if (Math.abs(pk.x - p.x) < 1.9 && Math.abs(pk.y - p.y - 0.4) < 2.0) {
        O.takePickup(i);
        const c = Math.round(DIVE_PICKUP_CANES * diveBoost());
        addCanes(c);
        D.summary.canes += c;
        play('kdPick');
        fx.burst(pk.x, pk.y, pk.z, { n: 14, color: [2.4, 0.6, 0.6], speed: 2.2, up: 1, gravity: -1, life: 0.6 });
        D.pickSave = true;
      }
    }
    if (D.pickSave && !D.mg) {
      D.pickSave = false;
      save();
    }

    // ---- 🤿 潛水員 ----
    diver.group.position.set(p.x, p.y - 0.15, p.z);
    if (D.mg) D.look.subVectors(D.mg.pet.pos, p).normalize();
    else D.look.copy(_f);
    diver.update(dt, time, { vel, look: D.look, moving: D.moving || D.dashT > 0, catching: !!D.mg, dashing: D.dashT > 0, hurt: D.hurt });
    diver.glowNet(!!D.target);
    if (D.dashT > 0 && Math.random() < 0.5) O.puff(p.x - vel.x * 0.05, p.y, p.z - vel.z * 0.05, 1);

    // ---- 世界（光、霧、粒子）----
    const light = lightOf();
    const baseFar = (mobile() ? 72 : 92) * (1 - 0.62 * deepCam) * (1 + light.see * deepCam);
    CAM.far = baseFar;
    O.cull(CAM.pos.z, baseFar + 25);
    O.update(dt, time, CAM.pos, p, deepCam);
    fx.update(dt);
    O.waterColor(CAM.pos.y, _fog);
    scene.fog.color.copy(_fog);
    scene.fog.near = 2;
    scene.fog.far = baseFar;
    const L = ctx.lights;
    L.hemi.color.copy(hemiTop).lerp(hemiDeep, deepCam);
    L.hemi.groundColor.setHex(0x0b2433);
    L.hemi.intensity = 1.05 - 0.7 * deepCam;
    L.sun.color.setHex(0xbff3ff);
    L.sun.intensity = 0.95 * (1 - deepCam) + 0.08;
    L.sun.position.set(OX + p.x - 20, 60, OZ + p.z + 30);
    L.sun.target.position.set(OX + p.x, -20, OZ + p.z);
    L.sun.target.updateMatrixWorld();
    // 🔦 頭燈（越深越光，Dive Light 越好照得越遠）
    L.playerLight.intensity = 4 + 24 * deepCam;
    L.playerLight.distance = light.range;
    L.playerLight.position.set(OX + p.x + _f.x * 2, p.y + 1.6 + _f.y * 2, OZ + p.z + _f.z * 2);
    // 🔴 秘密洞紅光 / 最近嘅氣泡泉（青色）
    const caveD = Math.hypot(p.x - O.cave.crack.x, p.y - O.cave.crack.y, p.z - O.cave.crack.z);
    if (caveD < 90) {
      L.fountainLight.color.setHex(0xff4a3a);
      L.fountainLight.distance = 34;
      L.fountainLight.intensity = (d.secretKey ? 14 : 38) * (0.85 + 0.15 * Math.sin(time * 3));
      L.fountainLight.position.set(OX + O.cave.crack.x, O.cave.crack.y + 1, OZ + O.cave.crack.z - 6);
    } else {
      let bv = null;
      let bd = 60;
      for (const v of O.vents) {
        const dd = Math.hypot(v.x - p.x, v.z - p.z);
        if (dd < bd) { bd = dd; bv = v; }
      }
      L.fountainLight.color.setHex(0x6ff0ff);
      L.fountainLight.distance = 22;
      L.fountainLight.intensity = bv ? 16 * (0.85 + 0.15 * Math.sin(time * 2)) : 0;
      if (bv) L.fountainLight.position.set(OX + bv.x, bv.y + 2.5, OZ + bv.z);
    }
    // ☀️ 洞口光柱 / 🧊 隧道崩緊（紅）
    if (OB.tunnelState === 'collapsing' && Math.abs(p.z - O.tunnel.z0) < 50) {
      L.portalLight.color.setHex(0xff5040);
      L.portalLight.distance = 26;
      L.portalLight.intensity = 26 * (0.7 + 0.3 * Math.sin(time * 14));
      L.portalLight.position.set(OX + O.tunnel.x, O.tunnel.y, OZ + p.z);
    } else {
      L.portalLight.color.setHex(0x9ff0ff);
      L.portalLight.distance = 36;
      L.portalLight.intensity = p.z > -70 ? 16 * (1 - deepCam) : 0;
      L.portalLight.position.set(OX, -3, OZ);
    }

    // ---- HUD ----
    H.airFill.style.width = `${airK * 100}%`;
    H.air.classList.toggle('low', airK < DIVE_AIR_WARN);
    H.air.classList.toggle('vent', D.inVent || atHole);
    H.airSec.textContent = `${Math.ceil(Math.max(0, D.air))}s`;
    H.depthNum.textContent = `${Math.round(depth)} m`;
    H.me.style.top = `${clamp(depth / GAUGE_MAX, 0, 1) * 100}%`;
    const zz = zoneAtZ(p.z);
    if (H.zn.textContent !== zz.name) H.zn.textContent = zz.name;
    const dk = D.dashCd > 0 ? 1 - D.dashCd / fins.dashCd : 1;
    H.dashRing.style.setProperty('--k', String(dk));
    H.dash.classList.toggle('ready', dk >= 1);
    H.dash.classList.toggle('on', D.dashT > 0);
    const bag = `🎣 ${D.summary.pets.length ? D.summary.pets.slice(-8).join('') : '<small>no pets yet</small>'} <span>🍭 ${short(state.candyCanes || 0)}</span>${D.summary.rings ? ` <em>🌟 ${D.summary.rings}</em>` : ''}`;
    if (bag !== D.bagHtml) H.bag.innerHTML = D.bagHtml = bag;
    H.tint.style.opacity = String(0.12 + deepCam * 0.5);
    H.hurt.style.opacity = String(D.hurt * 0.7);
    H.cross.classList.toggle('on', !!D.target);
    // 目標寵物：名牌 + 圈
    const t = D.mg?.pet || D.target;
    if (t) {
      toScreen(t.pos.x, t.pos.y + t.h * 0.55 + 0.5, t.pos.z, _scr);
      const key = t.name + t.rarity;
      if (key !== lastTagKey) {
        const ri = rarityInfo(t.rarity);
        H.tag.innerHTML = `${esc(t.info.emoji)} ${esc(t.name)} <b style="color:${ri.color}">${t.rarity}</b>`;
        H.tag.style.borderColor = ri.color;
        H.ret.style.borderColor = ri.color;
        H.ret.style.color = ri.color;
        lastTagKey = key;
      }
      const front = _scr.z < 1;
      H.tag.hidden = !front;
      H.tag.style.left = `${(_scr.x * 0.5 + 0.5) * 100}%`;
      H.tag.style.top = `${(-_scr.y * 0.5 + 0.5) * 100}%`;
      toScreen(t.pos.x, t.pos.y, t.pos.z, _scr);
      const dist = Math.max(1, view.position.distanceTo(_v.set(OX + t.pos.x, t.pos.y, OZ + t.pos.z)));
      const sizePx = clamp((t.h * 1.4 / (dist * Math.tan(THREE.MathUtils.degToRad(view.fov / 2)) * 2)) * window.innerHeight, 40, 280);
      H.ret.hidden = !front;
      H.ret.style.left = `${(_scr.x * 0.5 + 0.5) * 100}%`;
      H.ret.style.top = `${(-_scr.y * 0.5 + 0.5) * 100}%`;
      H.ret.style.width = H.ret.style.height = `${sizePx}px`;
    } else {
      H.tag.hidden = true;
      H.ret.hidden = true;
    }
    // ⬆🫧 冇乜 air：箭咀指去最近嘅氣泡泉 / 洞口
    if (airK < 0.4 && !D.inVent && !atHole && !D.mg) {
      let best = { x: 0, y: -2, z: 0, d: Math.hypot(p.x, p.y + 2, p.z), hole: true };
      for (const v of O.vents) {
        const vy = clamp(p.y, v.y + 2, v.top - 1);
        const dd = Math.hypot(p.x - v.x, p.y - vy, p.z - v.z);
        if (dd < best.d) best = { x: v.x, y: vy, z: v.z, d: dd, hole: false };
      }
      toScreen(best.x, best.y, best.z, _scr);
      let sx = _scr.x;
      let sy = _scr.y;
      if (_scr.z > 1) { sx = -sx; sy = -sy; } // 喺後面
      const a = Math.atan2(-sy, sx * (window.innerWidth / Math.max(1, window.innerHeight)));
      const R0 = Math.min(window.innerWidth, window.innerHeight) * 0.22;
      H.arrow.hidden = false;
      H.arrow.style.left = `${window.innerWidth / 2 + Math.cos(a) * R0}px`;
      H.arrow.style.top = `${window.innerHeight / 2 + Math.sin(a) * R0}px`;
      H.arrowI.style.transform = `rotate(${a}rad)`;
      const lbl = `${best.hole ? '⬆ HOLE' : '🫧 AIR'} ${Math.round(best.d)}m`;
      if (H.arrowB.textContent !== lbl) H.arrowB.textContent = lbl;
    } else H.arrow.hidden = true;
    return result;
  }

  const NO_INPUT = { fwd: 0, side: 0, up: false, down: false, lock: false, surface: false };
  return {
    ensure, warm, start, stop, update, camera: (cam, dt) => camera(cam, dt),
    get active() { return D.active; },
    get locked() { return !!D.mg; },
    get prompt() { return D.prompt; },
    get summary() { return D.summary; },
    get air() { return D.air; },
    get depth() { return Math.max(0, -p.y); },
    get zone() { return zoneAtZ(p.z); },
    worldPos: (out) => out.set(OX + p.x, p.y, OZ + p.z),
    holeWorld: () => new THREE.Vector3(OX, 0, OZ),
    debug: {
      zone(id = 'abyss') {
        const s = ZONE_START[id] || ZONE_START.shallows;
        p.set(s.x, s.y, s.z);
        vel.set(0, 0, 0);
        CAM.init = true;
      },
      tp(depth = 100) {
        const id = depth > 100 ? 'abyss' : depth > 60 ? 'trench' : depth > 48 ? 'wrecks' : depth > 30 ? 'kelp' : depth > 14 ? 'reef' : 'shallows';
        this.zone(id);
      },
      swim(x, y, z) { p.set(x, y, z); vel.set(0, 0, 0); CAM.init = true; },
      // 去某個障礙物前面（kind: ring / floe / current / geyser / jelly / bomb / anchor / wheel / icicle / tunnel）
      obstacle(kind = 'anchor', i = 0, back = 7) {
        const l = OB.list.filter((o) => o.kind === kind);
        const o = l[Math.min(i, l.length - 1)];
        if (!o) return null;
        p.set(o.x, clamp(o.y, floorY(o.x, o.z + back) + 1.5, ceilY(o.x, o.z + back) - 1.5), o.z + back);
        vel.set(0, 0, 0);
        D.safe = 0;
        CAM.init = true;
        return o;
      },
      // ⏩ 時間快轉（冇輸入）
      advance(sec = 1, input = NO_INPUT) {
        const n = Math.ceil(sec / 0.05);
        for (let i = 0; i < n; i++) update(0.05, D.t + 0.05, input, new Set());
      },
      cave() { p.set(O.cave.crack.x, O.cave.crack.y, O.cave.crack.z + 6); vel.set(0, 0, 0); CAM.init = true; },
      inCave() { p.set(O.key.x - 2.6, O.key.y, O.key.z + 2.6); vel.set(0, 0, 0); CAM.init = true; },
      escape: startEscape,
      spawn(name = FISCH) {
        mainCamera.getWorldDirection(_f);
        const x = p.x + _f.x * 4;
        const z = p.z + _f.z * 4;
        const pet = spawnPet(name, x, clamp(p.y + _f.y * 4, floorY(x, z) + 1.5, ceilY(x, z) - 1.5), z);
        if (pet) pet.born = 1;
        return pet;
      },
      catchNow() { if (D.target && !D.mg) { startCatch(D.target); finishCatch(true); } },
      win() { if (D.mg) finishCatch(true); },
      key: takeKey,
      air(sec) { D.air = sec; },
      dash() { D.dashCd = 0; update(0.016, D.t, { ...NO_INPUT, dash: true }, new Set()); },
      gear(g = {}) {
        const dd = diveSave();
        for (const k of ['suit', 'tank', 'fins', 'net', 'light']) if (g[k] != null) dd[k] = g[k];
        if (diver) applyGear();
      },
      get pets() { return pets; },
      get mg() { return D.mg && { name: D.mg.pet.name, hits: D.mg.hits, need: D.mg.need, misses: D.mg.misses, needle: D.mg.needle, zoneC: D.mg.zoneC, zoneW: D.mg.zoneW }; },
      get target() { return D.target?.name || null; },
      get pos() { return p; },
      get vel() { return vel; },
      get cam() { return CAM; },
      get ocean() { return O; },
      get obstacles() { return OB; },
      get state() { return { air: D.air, airMax: D.airMax, safe: D.safe, dashT: D.dashT, dashCd: D.dashCd, zone: D.zoneId, escape: D.escape, hits: D.summary.hits, rings: D.summary.rings }; },
      get diver() { return diver; },
    },
  };
}
