// 🤿 潛水玩法 2D 版（Issue #38 第 2 階段；小朋友：「make it 2d for the fishing」）：側面睇，上下左右游
//   空氣、深度、野生潛水寵物、🥅 捉寵物小遊戲、🎁 禮物、🍭 拐杖糖、🗝️ 秘密鑰匙
// 地圖喺 ocean.js（本地座標，洞口 (0, 0)，玩嘅平面 z = 0），數值喺 src/data/dive.js，寵物模型 divePets.js（DIVE_MODELS），潛水員 diver.js。
// dimension.js 主控：入水／出水動畫、燈、霧切換；呢度理水底下嘅嘢 + 鏡頭（側面跟住你，向游緊嘅方向望前少少）。唔 import dimension.js。
//
// const dv = createDive({ scene, view, mainCamera, play, banner, toast, hudRoot, isMobile, renderer, compileTarget, lights })
//   dv.ensure()                 // 起海底（第一次先起）
//   dv.warm()                   // 起海底 + 背景預先編譯 shader
//   dv.start()                  // 落水：重設禮物／拐杖糖，由洞口插落水
//   dv.update(dt, time, input, pressed) → null | 'surface' | 'air'   // input = { fwd, side, up, down, lock, surface }（dimension.js 計）
//   dv.camera(view, dt, time)   // 側面鏡頭（dimension.js diveFrame 每格叫）
//   dv.stop()                   // 出水：收埋海底 + 還原燈
//   dv.worldPos（潛水員世界座標）、dv.zone、dv.depth、dv.summary（今次潛水捉咗乜、幾多 🍭）
//   dv.prompt（html 或者 null）、dv.locked（捉緊寵物：唔郁）
//   dv.debug：tp(depth, x)、swim(x, y)、cave()、inCave()、spawn(name)、catchNow()、key()、air(sec)

import * as THREE from 'three';
import { state, save } from '../../state.js';
import { addSounds } from '../../sound.js';
import { randomKg } from '../../data/animals.js';
import { rarityInfo, INDEX_NEW_SPECIES_REWARD } from '../../data/balance.js';
import { short } from '../../format.js';
import { DIVE_PETS, FISCH, ABYSSAL_ICEJAW } from '../../data/divePets.js';
import {
  DIVE_SUITS, DIVE_NETS, DIVE_ZONES, DIVE_SPAWNS, DIVE_CATCH, DIVE_AIR_DEPTH_DRAIN, DIVE_AIR_VENT_REFILL, DIVE_AIR_WARN,
  DIVE_PRESENT_CANES, DIVE_PICKUP_CANES, DIVE_KEY_CANES, DIVE_BOOST_MAX,
} from '../../data/dive.js';
import { addCanes } from '../../winterCurrency.js';
import { DIVE_MODELS } from './divePets.js';
import { buildOcean, OCEAN_BOUNDS, HOLE_R } from './ocean.js';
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
});

addSounds({
  kdZone: (t, { arp, tone }) => {
    tone(196, t, 0.9, { type: 'sine', vol: 0.08, slide: 0.7 });
    arp(t + 0.05, [392, 523, 659, 784], 0.09, { type: 'sine', vol: 0.09 });
  },
});

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const RANK = { Common: 0, Rare: 1, Epic: 2, Legendary: 3, Mythic: 4, Eternal: 5 };
// 喺水入面幾大（寵物模型大約 1.5–3.6 米高）
const WILD_SCALE = {
  [FISCH]: 1.25, 'Candy Cane Shrimp': 1.35, 'Jingle Jellyfish': 1.15, 'Gingerbread Crab': 1.25, 'Elf Seal Pup': 1.3,
  'Ornament Pufferfish': 1.25, 'Snowflake Seahorse': 1.15, 'Present Turtle': 1.5, 'Wreath Octopus': 1.4,
  'Frosty Narwhal Calf': 1.8, 'Aurora Manta': 2.2, [ABYSSAL_ICEJAW]: 3.4,
};
const SWIM_SPEED = { Common: 1.6, Rare: 2.0, Epic: 2.3, Legendary: 2.5, Mythic: 2.8, Eternal: 2.4 };
const RADIUS = 0.55; // 潛水員（撞牆）
const CEIL = -1.2; // 冰底
const FOV = 50;
const ZONE_SUB = {
  shallows: 'Fisch and friends live here 🐟',
  reef: 'Rarer pets swim here! 🍬',
  trench: 'Epic and Legendary pets! ❄️',
  abyss: 'Mythic pets... and the Icejaw? 🐉',
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- 存檔（dimension.js dimSave() 都會叫）----------
export function diveSave() {
  if (!state.krampusDim || typeof state.krampusDim !== 'object') state.krampusDim = {};
  const d = state.krampusDim;
  d.suit ??= 0; // DIVE_SUITS 第幾件（買咗最好嗰件）
  d.net ??= 0; // DIVE_NETS 第幾個
  d.dives ??= 0; // 落過幾多次水
  d.caught ??= 0; // 總共捉咗幾多隻
  d.firstFisch ??= false; // 捉咗第一條 Fisch 未（之前野生全部係 Fisch）
  d.secretKey ??= false; // 🗝️ 搵到 Secret Christmas Key 未
  d.rudMet ??= false; // 同 Rud 傾過偈未（第一次：講解）
  d.hintSeen ??= false; // Rud 講咗個秘密未
  d.bestDepth ??= 0; // 最深去到幾多米
  d.diveBoost ??= 1; // 💗 Icey Heart（第 3 階段 Gunner 嘅店）：寵物運氣 + 🍭 倍數
  d.diveCaught ??= {}; // { 寵物名: 捉咗幾多隻 }
  return d;
}
// 💗 Icey Heart hook（Part 3）
export const diveBoost = () => clamp(Number(diveSave().diveBoost) || 1, 1, DIVE_BOOST_MAX);
export const suitOf = () => DIVE_SUITS[clamp(diveSave().suit | 0, 0, DIVE_SUITS.length - 1)];
export const netOf = () => DIVE_NETS[clamp(diveSave().net | 0, 0, DIVE_NETS.length - 1)];
export const zoneAt = (depth) => DIVE_ZONES.find((z) => depth >= z.from && depth < z.to) || DIVE_ZONES[DIVE_ZONES.length - 1];

export function createDive(ctx) {
  const { scene, view, play } = ctx;
  const mobile = () => !!ctx.isMobile?.();
  let O = null; // 海底（ensure() 先起）
  let fx = null;
  let diver = null;
  const OX = OCEAN.x;
  const OZ = OCEAN.z;

  // ---------- 狀態 ----------
  const p = new THREE.Vector3(); // 潛水員（本地座標，z = 0）
  const vel = new THREE.Vector3();
  const D = {
    active: false, air: 45, airMax: 45, t: 0, lowCd: 0, blubCd: 0, inVent: false, refillCd: 0, puffCd: 0,
    summary: { pets: [], canes: 0, key: false, depth: 0 }, mg: null, target: null, prompt: null, spawnCd: 0, zoneId: '', moving: false,
  };
  const CAM = { x: 0, y: -6, dist: 22, init: true, shake: 0 };
  const pets = [];
  const pool = new Map();

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.className = 'kdv kdv2d';
  hud.hidden = true;
  hud.innerHTML = `
    <div class="kdv-tint"></div>
    <div class="kdv-air glass"><div class="lbl">🫧 AIR</div><div class="bar"><i></i></div><div class="sec"></div></div>
    <div class="kdv-depth glass"><div class="num"></div><div class="gauge">${DIVE_ZONES.map((z) => `<span style="top:${(Math.min(z.from, 120) / 122) * 100}%">${z.emoji}</span>`).join('')}<b class="me">🤿</b></div><div class="zn"></div></div>
    <div class="kdv-bag glass"></div>
    <div class="kdv-ret" hidden></div>
    <div class="kdv-tag" hidden></div>
    <div class="kdv-arrow" hidden><i>➜</i><b>🫧</b></div>
    <div class="kdv-zone" hidden><div class="em"></div><div class="nm"></div><div class="sub"></div></div>
    <div class="kdv-keys" hidden></div>
    <div class="kdv-catch glass" hidden><div class="t"></div><div class="bar"><i class="zone"></i><i class="needle"></i></div><div class="dots"></div><div class="hint">Press <kbd>E</kbd> / click / tap when the line is in the <b>GREEN</b>!</div></div>`;
  ctx.hudRoot.appendChild(hud);
  const $ = (s) => hud.querySelector(s);
  const H = {
    air: $('.kdv-air'), airFill: $('.kdv-air .bar i'), airSec: $('.kdv-air .sec'), depthNum: $('.kdv-depth .num'), me: $('.kdv-depth .me'), zn: $('.kdv-depth .zn'),
    bag: $('.kdv-bag'), ret: $('.kdv-ret'), tag: $('.kdv-tag'), catch: $('.kdv-catch'), catchT: $('.kdv-catch .t'), zone: $('.kdv-catch .zone'),
    needle: $('.kdv-catch .needle'), dots: $('.kdv-catch .dots'), tint: $('.kdv-tint'), arrow: $('.kdv-arrow'), arrowI: $('.kdv-arrow i'), arrowB: $('.kdv-arrow b'),
    card: $('.kdv-zone'), cardEm: $('.kdv-zone .em'), cardNm: $('.kdv-zone .nm'), cardSub: $('.kdv-zone .sub'), keys: $('.kdv-keys'),
  };
  H.catch.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    D.tapHit = true;
  });

  // ---------- 起海底 ----------
  let warmed = false;
  function ensure() {
    if (O) return O;
    O = buildOcean(scene, { mobile: mobile() });
    O.group.position.set(OX, 0, OZ);
    fx = createBurstFx(O.group, mobile() ? 260 : 420);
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
    fx.points.visible = true;
    // 每款寵物起一隻先（之後由 pool 重用），一齊編譯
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

  // ---------- 撞石 ----------
  // 圓形（中心 x, y，半徑 rad）推出實心石；回傳有冇撞到
  function pushOut(v, rad) {
    let hit = false;
    for (const b of O.rects) {
      const cx = clamp(v.x, b.x0, b.x1);
      const cy = clamp(v.y, b.y0, b.y1);
      const dx = v.x - cx;
      const dy = v.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rad * rad) continue;
      hit = true;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        v.x = cx + (dx / d) * rad;
        v.y = cy + (dy / d) * rad;
      } else {
        // 中心入咗石：搵最近嘅邊推出去
        const opts = [[v.x - b.x0, -1, 0], [b.x1 - v.x, 1, 0], [v.y - b.y0, 0, -1], [b.y1 - v.y, 0, 1]].sort((a, c) => a[0] - c[0]);
        const [dd, sx, sy] = opts[0];
        v.x += sx * (dd + rad);
        v.y += sy * (dd + rad);
      }
    }
    return hit;
  }
  const inRock = (x, y, pad = 0) => O.rects.some((b) => x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad);
  // 秘密洞嗰嚿大石附近（寵物唔好入去）
  const caveBlock = (x, y) => x > 168 && y < -80;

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
      if (name === ABYSSAL_ICEJAW && icejawAlive) continue;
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
  function spawnPet(name, x, y) {
    const info = DIVE_PETS.find((q) => q.name === name);
    if (!info) return null;
    const obj = getModel(name);
    const scale = WILD_SCALE[name] || 1.2;
    obj.scale.setScalar(0.01);
    const face = x > p.x ? -1 : 1; // 由畫面邊游入嚟
    const z = (Math.random() - 0.5) * 1.2;
    const pet = {
      name, info, obj, scale, rarity: info.rarity, home: new THREE.Vector3(x, y, z), pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(face * 1.5, 0, 0),
      target: new THREE.Vector3(x, y, z), speed: SWIM_SPEED[info.rarity] || 2, fleeT: 0, fleeCd: 0, held: false, gone: 0, born: 0,
      h: (obj.userData.height || 1.6) * scale, phase: Math.random() * 10, face, yaw: face > 0 ? -PI / 2 - 0.3 : PI / 2 + 0.3,
    };
    // 第一次：home 移去潛水員前面（游埋嚟）
    pickTarget(pet);
    pets.push(pet);
    placePet(pet, 0);
    return pet;
  }
  function pickTarget(pet) {
    const R = pet.name === ABYSSAL_ICEJAW ? 16 : 10;
    const t = pet.target.set(pet.home.x + (Math.random() - 0.5) * R * 2, pet.home.y + (Math.random() - 0.5) * 6, pet.home.z);
    t.x = clamp(t.x, OCEAN_BOUNDS.xMin + 2, OCEAN_BOUNDS.xMax - 2);
    t.y = clamp(t.y, O.floorY(t.x) + 1.2 + pet.h * 0.4, -2.5);
    if (caveBlock(t.x, t.y)) t.y = -78;
  }
  function trySpawn() {
    if (pets.length >= MAX_PETS()) return;
    const d = diveSave();
    // 🐟 第一次：喺你前面放幾條 Fisch（容易捉）
    if (!d.firstFisch) {
      if (pets.length >= 3) return;
      const f = diver.face;
      const x = clamp(p.x + f * (7 + Math.random() * 8), OCEAN_BOUNDS.xMin + 3, OCEAN_BOUNDS.xMax - 3);
      const y = clamp(p.y + (Math.random() - 0.6) * 5, O.floorY(x) + 2, -3);
      if (!inRock(x, y, 1) && !caveBlock(x, y)) spawnPet(FISCH, x, y);
      return;
    }
    for (let tries = 0; tries < 8; tries++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = p.x + side * (17 + Math.random() * 13);
      if (x < OCEAN_BOUNDS.xMin + 2 || x > OCEAN_BOUNDS.xMax - 2) continue;
      const fy = O.floorY(x);
      if (fy > -4) continue;
      let y = clamp(p.y + (Math.random() - 0.5) * 18, fy + 2.2, -3);
      if (y < fy + 1.5) continue;
      const zone = zoneAt(-y);
      const name = pickPet(zone.id);
      // 🐉 Icejaw：淨係最深嘅黑暗位（貼近海底）
      if (name === ABYSSAL_ICEJAW) y = Math.max(fy + 5, Math.min(-84, y));
      if (inRock(x, y, 2) || caveBlock(x, y)) continue;
      spawnPet(name, x, y);
      return;
    }
  }

  // ---------- 寵物郁 ----------
  const _v = new THREE.Vector3();
  const _w = new THREE.Vector3();
  function placePet(pet, time) {
    const o = pet.obj;
    // ⚡ 鏡頭睇唔到：唔畫、唔郁動畫
    o.visible = Math.abs(pet.pos.x - CAM.x) < 40 && Math.abs(pet.pos.y - CAM.y) < 26;
    if (!o.visible) return;
    o.position.set(pet.pos.x, pet.pos.y - pet.h * 0.5, pet.pos.z);
    const sp = pet.vel.length();
    if (pet.vel.x > 0.35) pet.face = 1;
    else if (pet.vel.x < -0.35) pet.face = -1;
    // 側面睇：向左 / 向右，少少轉向鏡頭（見到隻面）
    const wantYaw = pet.face > 0 ? -PI / 2 - 0.3 : PI / 2 + 0.3;
    let dy = wantYaw - pet.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    pet.yaw += dy * 0.1;
    const pitch = clamp(sp > 0.2 ? Math.atan2(pet.vel.y, Math.abs(pet.vel.x)) * 0.6 : 0, -0.55, 0.55);
    o.rotation.set(pitch, pet.yaw, pet.held ? Math.sin(time * 26) * 0.25 : 0, 'YXZ');
    o.userData.animate?.(time + pet.phase, Math.min(1, sp / 2));
  }
  function updatePets(dt, time) {
    for (let i = pets.length - 1; i >= 0; i--) {
      const pet = pets[i];
      pet.born += dt;
      if (pet.gone > 0) {
        // 走甩咗：衝走 + 縮細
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
      // 出世：由細變大
      if (pet.born < 0.5) pet.obj.scale.setScalar(pet.scale * Math.max(0.01, pet.born / 0.5));
      else if (pet.obj.scale.x !== pet.scale) pet.obj.scale.setScalar(pet.scale);
      const dx = pet.pos.x - p.x;
      const dyy = pet.pos.y - p.y;
      const dp = Math.hypot(dx, dyy);
      if ((Math.abs(dx) > 48 || Math.abs(dyy) > 32) && !pet.held) {
        removePet(pet);
        continue;
      }
      if (!pet.held) {
        pet.fleeCd -= dt;
        // 稀有啲嘅會閃開（Common 唔會）
        if (pet.fleeT <= 0 && pet.fleeCd <= 0 && dp < 3.4 && RANK[pet.rarity] >= 1 && D.mg?.pet !== pet) {
          pet.fleeT = 1.1 + RANK[pet.rarity] * 0.12;
          pet.fleeCd = 4.5 - netOf().slow * 4;
          const s = dx >= 0 ? 1 : -1;
          pet.target.set(pet.pos.x + s * 8, clamp(pet.pos.y + (Math.random() - 0.3) * 3, O.floorY(pet.pos.x + s * 8) + 1.5, -2.5), pet.pos.z);
          play('kdBlub');
        }
        const fleeing = pet.fleeT > 0;
        pet.fleeT -= dt;
        _v.copy(pet.target).sub(pet.pos);
        _v.z = 0;
        const d = _v.length();
        if (d < 1.2 && !fleeing) pickTarget(pet);
        const sp = pet.speed * (fleeing ? 2.6 : 1) * (0.8 + 0.2 * Math.sin(time * 1.3 + pet.phase));
        _v.normalize().multiplyScalar(sp);
        _v.y += Math.sin(time * 1.7 + pet.phase) * 0.25; // 上上落落
        pet.vel.lerp(_v, Math.min(1, dt * (fleeing ? 4 : 1.4)));
        pet.pos.addScaledVector(pet.vel, dt);
        const fy = O.floorY(pet.pos.x) + 0.8 + pet.h * 0.4;
        if (pet.pos.y < fy) pet.pos.y = fy;
        if (pet.pos.y > -1.8) pet.pos.y = -1.8;
        if (pushOut(pet.pos, pet.h * 0.4)) pickTarget(pet);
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
    diver.setFace(pet.pos.x >= p.x ? 1 : -1);
    diver.swing();
    play('kdNet');
    fx.burst(pet.pos.x, pet.pos.y, 0.8, { n: 16, color: [0.9, 1.4, 1.6], speed: 2.5, up: 1.5, gravity: -2, life: 0.8 });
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
  function updateCatch(dt, hit) {
    const m = D.mg;
    m.wait -= dt;
    m.needle += m.dir * m.speed * dt * 0.9;
    if (m.needle > 1) { m.needle = 2 - m.needle; m.dir = -1; }
    if (m.needle < 0) { m.needle = -m.needle; m.dir = 1; }
    if (hit && m.wait <= 0) {
      m.wait = 0.18;
      if (Math.abs(m.needle - m.zoneC) <= m.zoneW / 2 + 0.01) {
        m.hits++;
        play('kdHit');
        H.catch.classList.remove('good', 'bad');
        void H.catch.offsetWidth;
        H.catch.classList.add('good');
        diver.swing();
        CAM.shake = Math.max(CAM.shake, 0.15);
        fx.burst(m.pet.pos.x, m.pet.pos.y, 0.8, { n: 16, color: [0.8, 2.2, 1.2], speed: 3, up: 1, gravity: -1, life: 0.6 });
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
      const s = pet.pos.x >= p.x ? 1 : -1;
      pet.vel.set(s * 10, 2, 0);
      fx.burst(pet.pos.x, pet.pos.y, 0.8, { n: 24, color: [0.9, 1.3, 1.5], speed: 3, up: 2, gravity: -2, life: 0.9 });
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
    fx.burst(at.x, at.y, 1, { n: big ? 70 : 36, color: big ? [2.6, 2.0, 0.5] : [0.8, 2.2, 2.6], speed: big ? 7 : 4.5, up: 3, gravity: -1.5, life: 1.2 });
    fx.burst(at.x, at.y, 1, { n: 20, color: [2.4, 2.4, 2.4], speed: 2.5, up: 2, gravity: -2.5, life: 1.4 });
    ctx.banner(`${info.emoji} ${name.toUpperCase()}!`, `${info.rarity} • ${kg} kg • it's in your backpack!${bonus}`, { color: ri.color, glow: big ? 'rgba(255,215,64,.95)' : 'rgba(90,220,255,.85)', time: big ? 3.4 : 2.4, shake: big });
    if (first) setTimeout(() => ctx.toast("🤿 Rud: \"Your first FISCH! Told you! Now go deeper for rarer pets!\"", 5), 2400);
    if (name === ABYSSAL_ICEJAW) setTimeout(() => ctx.toast('🐉 THE KING OF THE FROZEN DEEP IS YOURS!!', 5), 2600);
    ctx.onCatch?.(name, info.rarity);
  }

  // ---------- 🗝️ 秘密鑰匙 ----------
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
    fx.burst(c.x, c.y + 0.6, 0.5, { n: 120, color: [2.6, 2.0, 0.5], speed: 7, up: 3, gravity: -0.5, life: 2 });
    fx.burst(c.x, c.y + 0.6, 0.5, { n: 60, color: [2.4, 0.4, 0.5], speed: 4, up: 4, gravity: -0.5, life: 1.6 });
    CAM.shake = 0.9;
    ctx.banner('🗝️ SECRET CHRISTMAS KEY!', `You found it! +${canes} 🍭 • Shh... don't tell anyone! 🤫`, { color: '#ffe066', glow: 'rgba(255,200,40,.95)', time: 4.5, shake: true });
    setTimeout(() => ctx.toast('🤫 Rud will want to hear about this... (it opens something VERY special one day!)', 5.5), 4200);
    ctx.onKey?.();
  }

  // ---------- 🗺️ 新地帶：大字卡 ----------
  function zoneCard(z) {
    H.cardEm.textContent = z.emoji;
    H.cardNm.textContent = z.name.toUpperCase();
    H.cardSub.textContent = `${z.from}${z.to < 900 ? `–${z.to}` : '+'} m • ${ZONE_SUB[z.id] || ''}`;
    H.card.hidden = false;
    H.card.classList.remove('go');
    void H.card.offsetWidth;
    H.card.classList.add('go');
    clearTimeout(D.cardTimer);
    D.cardTimer = setTimeout(() => (H.card.hidden = true), 3200);
  }

  // ---------- 落水 / 出水 ----------
  const saved = {};
  function start() {
    ensure();
    const d = diveSave();
    d.dives++;
    save();
    const suit = suitOf();
    D.airMax = suit.air;
    D.air = suit.air;
    D.active = true;
    D.mg = null;
    D.target = null;
    D.spawnCd = 0.6;
    D.lowCd = 0;
    D.puffCd = 0.4;
    D.zoneId = '';
    D.zoneLock = 0;
    D.summary = { pets: [], canes: 0, key: false, depth: 0 };
    for (const pet of [...pets]) removePet(pet);
    O.reset();
    O.hideKey(!!d.secretKey);
    p.set(0.2, -1.6, 0);
    vel.set(1.2, -6.5, 0); // 撲通！插落水
    diver.setSuit(suit.color, netOf().color);
    diver.setFace(1);
    diver.group.position.copy(p);
    CAM.init = true;
    CAM.shake = 0.25;
    O.group.visible = true;
    fx.points.visible = true;
    fx.burst(0, -1.4, 0.6, { n: 70, color: [1.0, 1.6, 1.8], speed: 3, up: 2.5, gravity: -3, life: 1.4, spread: 1.2 });
    hud.hidden = false;
    H.catch.hidden = true;
    H.card.hidden = true;
    H.keys.hidden = false;
    H.keys.innerHTML = mobile() ? '🕹️ Joystick = swim • <b>USE</b> = net' : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows = swim • <kbd>E</kbd> / click = net • <kbd>R</kbd> = surface';
    clearTimeout(D.keysTimer);
    D.keysTimer = setTimeout(() => (H.keys.hidden = true), 9000);
    // 燈：借用 dimension.js 嘅 3 盞（唔加新燈 → 唔使重新編譯）
    const L = ctx.lights;
    saved.colors = ['playerLight', 'fountainLight', 'portalLight'].map((k) => [k, L[k].color.getHex(), L[k].distance, L[k].decay]);
    saved.sun = { pos: L.sun.position.clone(), target: L.sun.target.position.clone(), color: L.sun.color.getHex(), intensity: L.sun.intensity };
    saved.hemi = { color: L.hemi.color.getHex(), ground: L.hemi.groundColor.getHex(), intensity: L.hemi.intensity };
    L.playerLight.color.setHex(0xd8f8ff);
    L.playerLight.distance = 20;
    L.playerLight.decay = 1.2;
    L.fountainLight.color.setHex(0xff4a3a); // 🛷 秘密洞嘅紅光
    L.fountainLight.distance = 30;
    L.fountainLight.decay = 1.3;
    L.fountainLight.position.set(OX + 186, -110, OZ + 3);
    L.portalLight.color.setHex(0x9ff0ff); // 洞口射落嚟嘅光
    L.portalLight.distance = 36;
    L.portalLight.decay = 1.2;
    L.portalLight.position.set(OX, -3, OZ + 1.5);
    D.prevFog = { color: scene.fog.color.getHex(), near: scene.fog.near, far: scene.fog.far };
  }
  function stop() {
    if (!O) return;
    D.active = false;
    D.mg = null;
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

  // ---------- 🎥 側面鏡頭 ----------
  const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  function camera(cam, dt) {
    if (!O) return;
    const aspect = cam.aspect || 1.6;
    // 睇到大約 21 米高、最少 30 米闊（手機打直都睇到身邊）
    let dist = Math.max((mobile() ? 19 : 21) / 2 / TAN, 15 / (TAN * aspect));
    let tx = p.x + clamp(vel.x * 0.55, -5, 5);
    let ty = p.y + clamp(vel.y * 0.4, -3, 3);
    if (D.mg) {
      // 捉緊：拉近少少，鏡頭夾住你同隻寵物
      dist *= 0.8;
      tx = (p.x + D.mg.pet.pos.x) / 2;
      ty = (p.y + D.mg.pet.pos.y) / 2;
    }
    const halfH = dist * TAN;
    const halfW = halfH * aspect;
    const lo = OCEAN_BOUNDS.xMin - 8 + halfW;
    const hi = OCEAN_BOUNDS.xMax + 8 - halfW;
    tx = lo < hi ? clamp(tx, lo, hi) : (lo + hi) / 2;
    ty = clamp(ty, -126 + halfH, 6 - halfH); // 頂：見到少少冰面上面
    const k = CAM.init ? 1 : 1 - Math.exp(-dt * 3.2);
    CAM.x += (tx - CAM.x) * k;
    CAM.y += (ty - CAM.y) * k;
    CAM.dist += (dist - CAM.dist) * (CAM.init ? 1 : 1 - Math.exp(-dt * 2.5));
    CAM.init = false;
    CAM.shake = Math.max(0, CAM.shake - dt * 1.6);
    const sh = CAM.shake * CAM.shake;
    const t = D.t;
    const sx = Math.sin(t * 37) * sh * 0.5 + Math.sin(t * 0.7) * 0.08;
    const sy = Math.cos(t * 41) * sh * 0.5 + Math.sin(t * 0.9) * 0.1;
    cam.position.set(OX + CAM.x + sx, CAM.y + 0.9 + sy, OZ + CAM.dist);
    _v.set(OX + CAM.x + sx * 0.5, CAM.y + sy * 0.5, OZ);
    cam.up.set(0, 1, 0);
    cam.lookAt(_v);
    cam.rotateZ(Math.sin(t * 0.6) * 0.008);
    if (cam.fov !== FOV) {
      cam.fov = FOV;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  }

  // ---------- 每格 ----------
  const hemiTop = new THREE.Color(0x9fe8ff);
  const hemiDeep = new THREE.Color(0x1a3466);
  const _fog = new THREE.Color();
  const _scr = new THREE.Vector3();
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

    // ---- 游水（2D：左右 + 上落）----
    const suit = suitOf();
    const lock = !!D.mg || input.lock;
    const ix = clamp(input.side || 0, -1, 1);
    const iy = clamp((input.fwd || 0) + (input.up ? 1 : 0) - (input.down ? 1 : 0), -1, 1);
    _w.set(0, 0, 0);
    if (!lock) {
      _w.set(ix, iy, 0);
      if (_w.lengthSq() > 1) _w.normalize();
      _w.multiplyScalar(suit.speed);
    }
    D.moving = _w.lengthSq() > 0.01;
    vel.lerp(_w, 1 - Math.exp(-dt * (D.moving ? 3.4 : 1.5)));
    if (!D.moving) vel.y += Math.sin(D.t * 1.3) * 0.06 * dt; // 浮浮地
    const x0 = p.x;
    const f0 = O.floorY(x0);
    p.addScaledVector(vel, dt);
    p.z = 0;
    // 撞：邊界、海底（斜坡可以爬，懸崖擋住）、冰面、石
    p.x = clamp(p.x, OCEAN_BOUNDS.xMin, OCEAN_BOUNDS.xMax);
    let fy = O.floorY(p.x);
    if (p.y < fy + RADIUS && fy > f0 + Math.abs(p.x - x0) * 0.9 + 0.02 && p.y < fy + RADIUS - 0.05) {
      p.x = x0; // 懸崖：唔俾穿入去
      vel.x = 0;
      fy = f0;
    }
    if (p.y < fy + RADIUS) {
      p.y = fy + RADIUS;
      if (vel.y < 0) vel.y = 0;
    }
    const nearHole = Math.abs(p.x) < HOLE_R - 0.4;
    const ceilY = nearHole ? 0.4 : CEIL - RADIUS;
    if (p.y > ceilY) {
      p.y = ceilY;
      if (vel.y > 0) vel.y = 0;
    }
    if (pushOut(p, RADIUS)) {
      if (Math.abs(vel.x) > 0.5) vel.x *= 0.5;
      if (Math.abs(vel.y) > 0.5) vel.y *= 0.5;
    }
    const depth = Math.max(0, -p.y);
    D.summary.depth = Math.max(D.summary.depth, depth);
    const deepCam = clamp(-CAM.y / 112, 0, 1);

    // ⬆ 返水面（喺洞口向上游）
    if (nearHole && p.y > -0.3 && !D.mg) result = 'surface';
    if (input.surface) result = 'surface';

    // ---- 🗺️ 新地帶 ----
    {
      const z = zoneAt(depth);
      if (z.id !== D.zoneId) {
        // 喺邊界附近唔好閃嚟閃去：要入咗 1.5 米先算
        const inside = depth >= z.from + (z.from > 0 ? 1.5 : 0) || D.zoneId === '';
        if (inside) {
          const was = D.zoneId;
          D.zoneId = z.id;
          if (was) {
            play('kdZone');
            zoneCard(z);
          } else {
            clearTimeout(D.cardTimer);
            D.cardTimer = setTimeout(() => D.active && D.zoneId === z.id && zoneCard(z), 2800); // 等「UNDER THE ICE」大字走咗先
          }
        }
      }
    }

    // ---- 🫧 空氣 ----
    D.inVent = false;
    for (const v of O.vents) if (Math.abs(p.x - v.x) < v.r && p.y > v.y && p.y < v.top) D.inVent = true;
    const atHole = Math.abs(p.x) < 3.4 && p.y > -4.5;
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
      O.puff(p.x + diver.face * (D.moving ? 1.0 : 0.3), p.y + (D.moving ? 0.3 : 1.0), D.moving ? 2 : 3);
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
      const fx0 = p.x + diver.face * 0.8;
      for (const pet of pets) {
        if (pet.gone || pet.caughtT != null || pet.born < 0.3) continue;
        const dist = Math.hypot(pet.pos.x - fx0, pet.pos.y - p.y);
        const reach = n.range + pet.h * 0.35;
        if (dist > reach) continue;
        const behind = (pet.pos.x - p.x) * diver.face < -0.5 ? 0.6 : 0; // 前面嘅優先
        const score = dist / reach + behind;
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
        O.presents.forEach((pr, i) => { if (!pr.open && Math.abs(pr.x - p.x) < 2.6 && Math.abs(pr.y - p.y) < 2.6) pi = i; });
        const kp = O.key;
        const nearKey = !d.secretKey && Math.hypot(kp.x - p.x, kp.y - p.y) < 3.4;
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
            fx.burst(pr.x, pr.y + 0.4, 0.8, { n: 30, color: [2.4, 0.5, 0.5], speed: 3, up: 2, gravity: -1, life: 1 });
            fx.burst(pr.x, pr.y + 0.4, 0.8, { n: 20, color: [2.4, 2.4, 2.4], speed: 3, up: 2, gravity: -1, life: 1 });
            ctx.toast(`🎁 +${canes} 🍭 Candy Canes!`, 2);
          }
        } else if (useKey) {
          diver.swing(); // 空揮
          play('kdNet');
        }
      }
    }
    // 🍭 游過就攞
    O.pickups.forEach((pk, i) => {
      if (pk.got) return;
      if (Math.abs(pk.x - p.x) < 1.6 && Math.abs(pk.y - p.y) < 1.7) {
        O.takePickup(i);
        const c = Math.round(DIVE_PICKUP_CANES * diveBoost());
        addCanes(c);
        D.summary.canes += c;
        play('kdPick');
        fx.burst(pk.x, pk.y, 0.6, { n: 14, color: [2.4, 0.6, 0.6], speed: 2.2, up: 1, gravity: -1, life: 0.6 });
        D.pickSave = true;
      }
    });
    if (D.pickSave && !D.mg) {
      D.pickSave = false;
      save();
    }

    // ---- 🤿 潛水員 ----
    diver.group.position.copy(p);
    diver.update(dt, time, { vx: vel.x, vy: vel.y, moving: D.moving, catching: !!D.mg });
    diver.glowNet(!!D.target);

    // ---- 世界（光、霧、粒子）----
    O.update(dt, time, CAM, p, deepCam);
    fx.update(dt);
    O.waterColor(CAM.y, _fog);
    scene.fog.color.copy(_fog);
    scene.fog.near = CAM.dist * 0.9;
    scene.fog.far = CAM.dist + (mobile() ? 70 : 90) * (1 - 0.55 * deepCam);
    const L = ctx.lights;
    L.hemi.color.copy(hemiTop).lerp(hemiDeep, deepCam);
    L.hemi.groundColor.setHex(0x0b2433);
    L.hemi.intensity = 1.35 - 1.0 * deepCam;
    L.sun.color.setHex(0xbff3ff);
    L.sun.intensity = 1.1 * (1 - deepCam) + 0.08;
    L.sun.position.set(OX + CAM.x - 25, 70, OZ + 55);
    L.sun.target.position.set(OX + CAM.x, -20, OZ);
    L.sun.target.updateMatrixWorld();
    L.playerLight.intensity = 5 + 42 * deepCam;
    L.playerLight.position.set(OX + p.x + diver.face * 1.2, p.y + 0.9, OZ + 3);
    const caveD = Math.hypot(p.x - 186, p.y + 110);
    L.fountainLight.intensity = (d.secretKey ? 10 : 34) * (caveD < 75 ? 1 : 0) * (0.85 + 0.15 * Math.sin(time * 3));
    L.portalLight.intensity = 40 * (1 - deepCam);

    // ---- HUD ----
    H.airFill.style.width = `${airK * 100}%`;
    H.air.classList.toggle('low', airK < DIVE_AIR_WARN);
    H.air.classList.toggle('vent', D.inVent || atHole);
    H.airSec.textContent = `${Math.ceil(Math.max(0, D.air))}s`;
    H.depthNum.textContent = `${Math.round(depth)} m`;
    H.me.style.top = `${clamp(depth / 122, 0, 1) * 100}%`;
    const zz = zoneAt(depth);
    if (H.zn.textContent !== zz.name) H.zn.textContent = zz.name;
    const bag = `🎣 ${D.summary.pets.length ? D.summary.pets.slice(-8).join('') : '<small>no pets yet</small>'} <span>🍭 ${short(state.candyCanes || 0)}</span>`;
    if (bag !== D.bagHtml) H.bag.innerHTML = D.bagHtml = bag;
    H.tint.style.opacity = String(0.12 + deepCam * 0.55);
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
      H.tag.hidden = false;
      H.tag.style.left = `${(_scr.x * 0.5 + 0.5) * 100}%`;
      H.tag.style.top = `${(-_scr.y * 0.5 + 0.5) * 100}%`;
      toScreen(t.pos.x, t.pos.y, t.pos.z, _scr);
      const sizePx = clamp((t.h * 1.3 / (CAM.dist * TAN * 2)) * window.innerHeight, 40, 260);
      H.ret.hidden = false;
      H.ret.style.left = `${(_scr.x * 0.5 + 0.5) * 100}%`;
      H.ret.style.top = `${(-_scr.y * 0.5 + 0.5) * 100}%`;
      H.ret.style.width = H.ret.style.height = `${sizePx}px`;
    } else {
      H.tag.hidden = true;
      H.ret.hidden = true;
    }
    // ⬆🫧 冇乜 air：箭咀指去最近嘅氣泡泉 / 洞口
    if (airK < 0.4 && !D.inVent && !atHole && !D.mg) {
      let best = { x: 0, y: -1, d: Math.hypot(p.x, p.y + 1), hole: true };
      for (const v of O.vents) {
        const vy = clamp(p.y, v.y + 2, v.top - 2);
        const dd = Math.hypot(p.x - v.x, p.y - vy);
        if (dd < best.d) best = { x: v.x, y: vy, d: dd, hole: false };
      }
      toScreen(p.x, p.y, 0, _scr);
      const sx0 = (_scr.x * 0.5 + 0.5) * window.innerWidth;
      const sy0 = (-_scr.y * 0.5 + 0.5) * window.innerHeight;
      const a = Math.atan2(-(best.y - p.y), best.x - p.x); // 畫面角度（y 向下）
      H.arrow.hidden = false;
      H.arrow.style.left = `${sx0 + Math.cos(a) * 90}px`;
      H.arrow.style.top = `${sy0 + Math.sin(a) * 90}px`;
      H.arrowI.style.transform = `rotate(${a}rad)`;
      const lbl = best.hole ? '⬆ HOLE' : '🫧 AIR';
      if (H.arrowB.textContent !== lbl) H.arrowB.textContent = lbl;
    } else H.arrow.hidden = true;
    return result;
  }

  return {
    ensure, warm, start, stop, update, camera: (cam, dt) => camera(cam, dt),
    get active() { return D.active; },
    get locked() { return !!D.mg; },
    get prompt() { return D.prompt; },
    get summary() { return D.summary; },
    get air() { return D.air; },
    get depth() { return Math.max(0, -p.y); },
    get zone() { return zoneAt(Math.max(0, -p.y)); },
    worldPos: (out) => out.set(OX + p.x, p.y, OZ + p.z),
    holeWorld: () => new THREE.Vector3(OX, 0, OZ),
    debug: {
      tp(depth = 100, x) {
        const xx = x ?? (depth > 80 ? 160 : depth > 45 ? 125 : depth > 22 ? 70 : 12);
        p.set(xx, -Math.max(2, depth), 0);
        p.y = Math.max(p.y, O.floorY(p.x) + 1.5);
        vel.set(0, 0, 0);
        CAM.init = true;
      },
      swim(x, y) { p.set(x, y, 0); vel.set(0, 0, 0); CAM.init = true; },
      cave() { p.set(O.cave.crackX - 5, O.cave.crackY, 0); vel.set(0, 0, 0); CAM.init = true; },
      inCave() { p.set(O.key.x - 2.4, O.key.y, 0); vel.set(0, 0, 0); CAM.init = true; },
      spawn(name = FISCH) {
        const x = p.x + diver.face * 4;
        const pet = spawnPet(name, x, clamp(p.y, O.floorY(x) + 1.5, -2));
        if (pet) pet.born = 1;
        return pet;
      },
      catchNow() { if (D.target && !D.mg) { startCatch(D.target); finishCatch(true); } },
      win() { if (D.mg) finishCatch(true); },
      key: takeKey,
      air(sec) { D.air = sec; },
      get pets() { return pets; },
      get mg() { return D.mg && { name: D.mg.pet.name, hits: D.mg.hits, need: D.mg.need, misses: D.mg.misses, needle: D.mg.needle, zoneC: D.mg.zoneC, zoneW: D.mg.zoneW }; },
      get target() { return D.target?.name || null; },
      get pos() { return p; },
      get cam() { return CAM; },
      get ocean() { return O; },
    },
  };
}
