// 🤿 潛水玩法（Issue #38 第 2 階段）：游水、空氣、深度、野生潛水寵物、🥅 捉寵物小遊戲、🎁 禮物、🍭 拐杖糖、🗝️ 秘密鑰匙
// 地圖喺 ocean.js（本地座標，洞口 (0, 0, 0)），數值喺 src/data/dive.js，寵物模型 divePets.js（DIVE_MODELS）。
// dimension.js 主控：入水／出水動畫、鏡頭、燈、霧切換；呢度淨係理水底下嘅嘢。唔 import dimension.js。
//
// const dv = createDive({ scene, view, mainCamera, play, banner, toast, hudRoot, isMobile, renderer, compileTarget, lights })
//   dv.ensure()                 // 起海底（第一次先起）+ 背景預先編譯 shader
//   dv.start()                  // 落水：重設禮物／拐杖糖，企喺洞口下面
//   dv.update(dt, time, input, pressed) → null | 'surface' | 'air'   // input = { fwd, side, up, down }（dimension.js 計）
//   dv.stop()                   // 出水：收埋海底 + 還原燈
//   dv.worldPos（鏡頭位，世界座標）、dv.place（Icy Shallows…）、dv.summary（今次潛水捉咗乜、幾多 🍭）
//   dv.prompt（{ html } 或者 null）、dv.locked（捉緊寵物：唔郁）
//   dv.debug：tp(depth)、spawn(name)、key()、air(sec)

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

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const RANK = { Common: 0, Rare: 1, Epic: 2, Legendary: 3, Mythic: 4, Eternal: 5 };
// 喺水入面幾大（寵物模型大約 1.5–3.6 米高）
const WILD_SCALE = {
  [FISCH]: 1.2, 'Candy Cane Shrimp': 1.3, 'Jingle Jellyfish': 1.1, 'Gingerbread Crab': 1.2, 'Elf Seal Pup': 1.3,
  'Ornament Pufferfish': 1.2, 'Snowflake Seahorse': 1.1, 'Present Turtle': 1.5, 'Wreath Octopus': 1.4,
  'Frosty Narwhal Calf': 1.8, 'Aurora Manta': 2.2, [ABYSSAL_ICEJAW]: 3.6,
};
const SWIM_SPEED = { Common: 1.6, Rare: 2.0, Epic: 2.3, Legendary: 2.5, Mythic: 2.8, Eternal: 2.4 };
const RADIUS = 0.42;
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
  const { scene, view, mainCamera, play } = ctx;
  const mobile = () => !!ctx.isMobile?.();
  let O = null; // 海底（ensure() 先起）
  let fx = null;
  const OX = OCEAN.x;
  const OZ = OCEAN.z;

  // ---------- 狀態 ----------
  const p = new THREE.Vector3(); // 潛水員（本地座標）
  const vel = new THREE.Vector3();
  const D = {
    active: false, air: 45, airMax: 45, t: 0, lowCd: 0, blubCd: 0, inVent: false, refillCd: 0,
    summary: { pets: [], canes: 0, key: false, depth: 0 }, mg: null, target: null, prompt: null, swingT: 0, spawnCd: 0,
  };
  const pets = [];
  const pool = new Map();

  // ---------- 🥅 第一身個網（掛喺鏡頭）----------
  const net = new THREE.Group();
  {
    const wood = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.9, 6), wood);
    pole.rotation.x = -1.0;
    pole.position.set(0, -0.05, 0.1);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.6, roughness: 0.3 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 6, 18), ringMat);
    ring.position.set(0, 0.32, -0.28);
    ring.rotation.x = -0.6;
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.34, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xe0f7fa, wireframe: true, transparent: true, opacity: 0.7 }));
    mesh.position.set(0, 0.2, -0.38);
    mesh.rotation.x = -0.6 + PI * 0.5;
    net.add(pole, ring, mesh);
    net.userData.ring = ringMat;
    net.position.set(0.42, -0.42, -0.85);
    net.visible = false;
    view.add(net);
  }

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.className = 'kdv';
  hud.hidden = true;
  hud.innerHTML = `
    <div class="kdv-tint"></div>
    <div class="kdv-air glass"><div class="lbl">🫧 AIR</div><div class="bar"><i></i></div><div class="sec"></div></div>
    <div class="kdv-depth glass"><div class="num"></div><div class="gauge">${DIVE_ZONES.map((z) => `<span style="top:${(Math.min(z.from, 110) / 112) * 100}%">${z.emoji}</span>`).join('')}<b class="me">🤿</b></div></div>
    <div class="kdv-bag glass"></div>
    <div class="kdv-ret"></div>
    <div class="kdv-tag" hidden></div>
    <div class="kdv-catch glass" hidden><div class="t"></div><div class="bar"><i class="zone"></i><i class="needle"></i></div><div class="dots"></div><div class="hint">Press <kbd>E</kbd> / click / tap when the line is in the <b>GREEN</b>!</div></div>
    <div class="kdv-btns"><button class="kdv-up">⬆<small>UP</small></button><button class="kdv-down">⬇<small>DOWN</small></button></div>`;
  ctx.hudRoot.appendChild(hud);
  const $ = (s) => hud.querySelector(s);
  const H = {
    air: $('.kdv-air'), airFill: $('.kdv-air .bar i'), airSec: $('.kdv-air .sec'), depthNum: $('.kdv-depth .num'), me: $('.kdv-depth .me'),
    bag: $('.kdv-bag'), ret: $('.kdv-ret'), tag: $('.kdv-tag'), catch: $('.kdv-catch'), catchT: $('.kdv-catch .t'), zone: $('.kdv-catch .zone'),
    needle: $('.kdv-catch .needle'), dots: $('.kdv-catch .dots'), btns: $('.kdv-btns'), tint: $('.kdv-tint'),
  };
  const touch = { up: false, down: false };
  for (const [el, k] of [[$('.kdv-up'), 'up'], [$('.kdv-down'), 'down']]) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); touch[k] = true; });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => (touch[k] = false));
  }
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
      obj.traverse((m) => { if (m.isMesh) m.castShadow = false; });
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

  // ---------- 出寵物 ----------
  const MAX_PETS = () => (mobile() ? 4 : 8); // ⚡ 每隻寵物 ~30 個 mesh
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
  function spawnPet(name, x, y, z) {
    const info = DIVE_PETS.find((q) => q.name === name);
    if (!info) return null;
    const obj = getModel(name);
    const scale = WILD_SCALE[name] || 1.2;
    obj.scale.setScalar(scale);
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
    const R = pet.name === ABYSSAL_ICEJAW ? 14 : 8;
    const t = pet.target.set(pet.home.x + (Math.random() - 0.5) * R * 2, pet.home.y + (Math.random() - 0.5) * 5, pet.home.z + (Math.random() - 0.5) * R * 2);
    t.x = clamp(t.x, -OCEAN_BOUNDS.x + 3, OCEAN_BOUNDS.x - 3);
    t.z = clamp(t.z, OCEAN_BOUNDS.zMin + 4, OCEAN_BOUNDS.zMax - 4);
    t.y = clamp(t.y, O.floorY(t.x, t.z) + 1.2 + pet.h * 0.4, -2.5);
  }
  function trySpawn() {
    if (pets.length >= MAX_PETS()) return;
    const d = diveSave();
    // 🐟 第一次：喺你前面放幾條 Fisch（容易捉）
    if (!d.firstFisch) {
      if (pets.length >= 3) return;
      const f = new THREE.Vector3();
      mainCamera.getWorldDirection(f);
      f.y = Math.min(f.y, -0.2);
      f.normalize();
      const dist = 7 + Math.random() * 6;
      const x = clamp(p.x + f.x * dist + (Math.random() - 0.5) * 6, -40, 40);
      const z = clamp(p.z + f.z * dist + (Math.random() - 0.5) * 6, -200, 20);
      const y = clamp(p.y + f.y * dist * 0.5, O.floorY(x, z) + 2, -3);
      spawnPet(FISCH, x, y, z);
      return;
    }
    for (let tries = 0; tries < 6; tries++) {
      const a = Math.random() * PI * 2;
      const dist = 14 + Math.random() * 18;
      const x = p.x + Math.cos(a) * dist;
      const z = p.z + Math.sin(a) * dist;
      if (Math.abs(x) > OCEAN_BOUNDS.x - 4 || z > OCEAN_BOUNDS.zMax - 4 || z < OCEAN_BOUNDS.zMin + 4) continue;
      const fy = O.floorY(x, z);
      if (fy > -4) continue;
      const y = clamp(p.y + (Math.random() - 0.5) * 14, fy + 2, -3);
      if (y < fy + 1.5) continue;
      const zone = zoneAt(-y);
      const name = pickPet(zone.id);
      // 🐉 Icejaw：淨係最深嘅黑暗位（貼近海底）
      if (name === ABYSSAL_ICEJAW) {
        spawnPet(name, x, Math.max(fy + 5, Math.min(-82, y)), z);
        return;
      }
      spawnPet(name, x, y, z);
      return;
    }
  }

  // ---------- 寵物郁 ----------
  const _v = new THREE.Vector3();
  function placePet(pet, time) {
    const o = pet.obj;
    // ⚡ 霧後面睇唔到：唔畫、唔郁動畫
    const far = scene.fog.far + pet.h;
    o.visible = Math.abs(pet.pos.x - p.x) < far && Math.abs(pet.pos.z - p.z) < far && pet.pos.distanceToSquared(p) < far * far;
    if (!o.visible) return;
    o.position.set(pet.pos.x, pet.pos.y - pet.h * 0.5, pet.pos.z);
    const sp = pet.vel.length();
    const wantYaw = sp > 0.15 ? Math.atan2(-pet.vel.x, -pet.vel.z) : pet.yaw;
    let dy = wantYaw - pet.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    pet.yaw += dy * 0.08;
    const pitch = clamp(sp > 0.2 ? Math.atan2(pet.vel.y, Math.hypot(pet.vel.x, pet.vel.z)) * 0.6 : 0, -0.5, 0.5);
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
        _v.set(0.4, -0.3, -1.2).applyQuaternion(mainCamera.quaternion).add(p);
        pet.pos.lerp(_v, k * 0.25);
        pet.obj.scale.setScalar(pet.scale * Math.max(0.01, 1 - k));
        placePet(pet, time);
        if (k >= 1) removePet(pet);
        continue;
      }
      const dp = pet.pos.distanceTo(p);
      if (dp > 50 && !pet.held) {
        removePet(pet);
        continue;
      }
      if (!pet.held) {
        pet.fleeCd -= dt;
        // 稀有啲嘅會閃開（Common 唔會）
        if (pet.fleeT <= 0 && pet.fleeCd <= 0 && dp < 3.2 && RANK[pet.rarity] >= 1 && D.mg?.pet !== pet) {
          pet.fleeT = 1.1 + RANK[pet.rarity] * 0.12;
          pet.fleeCd = 4.5 - netOf().slow * 4;
          _v.copy(pet.pos).sub(p).setY(0).normalize();
          pet.target.copy(pet.pos).addScaledVector(_v, 7);
          pet.target.y = clamp(pet.target.y + 1, O.floorY(pet.target.x, pet.target.z) + 1.5, -2.5);
          play('kdBlub');
        }
        const fleeing = pet.fleeT > 0;
        pet.fleeT -= dt;
        _v.copy(pet.target).sub(pet.pos);
        const d = _v.length();
        if (d < 1.2 && !fleeing) pickTarget(pet);
        const sp = pet.speed * (fleeing ? 2.6 : 1) * (0.8 + 0.2 * Math.sin(time * 1.3 + pet.phase));
        _v.normalize().multiplyScalar(sp);
        pet.vel.lerp(_v, Math.min(1, dt * (fleeing ? 4 : 1.4)));
        pet.pos.addScaledVector(pet.vel, dt);
        const fy = O.floorY(pet.pos.x, pet.pos.z) + 0.8 + pet.h * 0.4;
        if (pet.pos.y < fy) pet.pos.y = fy;
        if (pet.pos.y > -1.5) pet.pos.y = -1.5;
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
    D.swingT = 0.35;
    play('kdNet');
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
        fx.burst(m.pet.pos.x, m.pet.pos.y, m.pet.pos.z, { n: 14, color: [0.8, 2.2, 1.2], speed: 3, up: 1, gravity: -1, life: 0.6 });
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
      _v.copy(pet.pos).sub(p).normalize();
      pet.vel.copy(_v).multiplyScalar(9);
      return;
    }
    pet.caughtT = 0;
    D.swingT = 0.4;
    givePet(pet.name);
  }
  function givePet(name) {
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
    fx.burst(p.x, p.y - 0.3, p.z - 1, { n: big ? 60 : 30, color: big ? [2.6, 2.0, 0.5] : [0.8, 2.2, 2.6], speed: big ? 6 : 4, up: 2, gravity: -1.5, life: 1.1 });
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
    fx.burst(c.x, c.y + 0.6, c.z, { n: 120, color: [2.6, 2.0, 0.5], speed: 7, up: 3, gravity: -0.5, life: 2 });
    fx.burst(c.x, c.y + 0.6, c.z, { n: 60, color: [2.4, 0.4, 0.5], speed: 4, up: 4, gravity: -0.5, life: 1.6 });
    D.keyFlash = 1;
    ctx.banner('🗝️ SECRET CHRISTMAS KEY!', `You found it! +${canes} 🍭 • Shh... don't tell anyone! 🤫`, { color: '#ffe066', glow: 'rgba(255,200,40,.95)', time: 4.5, shake: true });
    setTimeout(() => ctx.toast('🤫 Rud will want to hear about this... (it opens something VERY special one day!)', 5.5), 4200);
    ctx.onKey?.();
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
    D.keyFlash = 0;
    D.summary = { pets: [], canes: 0, key: false, depth: 0 };
    for (const pet of [...pets]) removePet(pet);
    O.reset();
    O.hideKey(!!d.secretKey);
    p.set(0, -2.6, -0.5);
    vel.set(0, -2.5, -1.5);
    O.group.visible = true;
    fx.points.visible = true;
    net.visible = true;
    hud.hidden = false;
    H.catch.hidden = true;
    H.btns.hidden = !mobile();
    // 燈：借用 dimension.js 嘅 3 盞（唔加新燈 → 唔使重新編譯）
    const L = ctx.lights;
    saved.colors = ['playerLight', 'fountainLight', 'portalLight'].map((k) => [k, L[k].color.getHex(), L[k].distance, L[k].decay]);
    L.playerLight.color.setHex(0xcff6ff);
    L.playerLight.distance = 26;
    L.playerLight.decay = 1.3;
    L.fountainLight.color.setHex(0xff5a4a); // 🛷 秘密洞嘅紅光
    L.fountainLight.distance = 22;
    L.fountainLight.position.set(OX + O.cave.x, O.cave.y + 3, OZ + O.cave.z);
    L.portalLight.color.setHex(0x9ff0ff); // 洞口射落嚟嘅光
    L.portalLight.distance = 34;
    L.portalLight.decay = 1.2;
    L.portalLight.position.set(OX, -3, OZ);
    D.prevFog = { color: scene.fog.color.getHex(), near: scene.fog.near, far: scene.fog.far };
  }
  function stop() {
    if (!O) return;
    D.active = false;
    D.mg = null;
    for (const pet of [...pets]) removePet(pet);
    O.group.visible = false;
    fx.points.visible = false;
    net.visible = false;
    hud.hidden = true;
    H.tag.hidden = true;
    touch.up = touch.down = false;
    const L = ctx.lights;
    for (const [k, c, dist, dec] of saved.colors || []) {
      L[k].color.setHex(c);
      L[k].distance = dist;
      L[k].decay = dec;
    }
    if (D.prevFog) {
      scene.fog.color.setHex(D.prevFog.color);
      scene.fog.near = D.prevFog.near;
      scene.fog.far = D.prevFog.far;
    }
    const d = diveSave();
    d.bestDepth = Math.max(d.bestDepth || 0, Math.round(D.summary.depth));
    save();
  }

  // ---------- 每格 ----------
  const fogTop = new THREE.Color().setRGB(0.08, 0.42, 0.5);
  const fogDeep = new THREE.Color().setRGB(0.006, 0.025, 0.05);
  const hemiTop = new THREE.Color(0x8fe6ff);
  const hemiDeep = new THREE.Color(0x1a3d66);
  const _f = new THREE.Vector3();
  const _r = new THREE.Vector3();
  const _w = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let lastTagKey = '';

  function update(dt, time, input, pressed) {
    if (!D.active) return null;
    const d = diveSave();
    D.t += dt;
    const useKey = pressed.has('KeyE'); // E／左撳／手機 USE
    const hitKey = useKey || pressed.has('Space') || D.tapHit; // 捉緊：Space、撳個條都得
    D.tapHit = false;
    let result = null;

    // ---- 游水 ----
    const suit = suitOf();
    const lock = !!D.mg || input.lock;
    mainCamera.getWorldDirection(_f);
    _r.crossVectors(_f, UP).normalize();
    const up = (input.up || touch.up ? 1 : 0) - (input.down || touch.down ? 1 : 0);
    _w.set(0, 0, 0);
    if (!lock) {
      _w.addScaledVector(_f, input.fwd).addScaledVector(_r, input.side).addScaledVector(UP, up);
      if (_w.lengthSq() > 1) _w.normalize();
      _w.multiplyScalar(suit.speed);
    }
    vel.lerp(_w, 1 - Math.exp(-dt * (_w.lengthSq() > 0 ? 3.2 : 1.6)));
    if (_w.lengthSq() === 0) vel.y += Math.sin(D.t * 1.3) * 0.05 * dt; // 浮浮地
    p.addScaledVector(vel, dt);
    // 撞：邊界、海底、冰面、石、秘密洞
    p.x = clamp(p.x, -OCEAN_BOUNDS.x, OCEAN_BOUNDS.x);
    p.z = clamp(p.z, OCEAN_BOUNDS.zMin, OCEAN_BOUNDS.zMax);
    const fy = O.floorY(p.x, p.z) + 0.9;
    if (p.y < fy) {
      p.y = fy;
      if (vel.y < 0) vel.y = 0;
    }
    const nearHole = Math.hypot(p.x, p.z) < HOLE_R - 0.3;
    const ceilY = nearHole ? 0.2 : -1.1;
    if (p.y > ceilY) {
      p.y = ceilY;
      if (vel.y > 0) vel.y = 0;
    }
    for (const c of O.colliders) {
      if (p.y < c.y0 - RADIUS || p.y > c.y1 + RADIUS) continue;
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const dd = Math.hypot(dx, dz);
      const min = c.r + RADIUS;
      if (dd < min && dd > 1e-4) {
        p.x = c.x + (dx / dd) * min;
        p.z = c.z + (dz / dd) * min;
      }
    }
    for (const rf of O.roofs) {
      const dd = Math.hypot(p.x - rf.x, p.z - rf.z);
      if (dd > rf.r) continue;
      // 喺蓋下面 → 唔可以升穿；喺上面 → 唔可以跌落去
      if (p.y < rf.y && p.y > rf.y - 1.2) p.y = rf.y - 1.2;
      else if (p.y >= rf.y && p.y < rf.y + 3.6) p.y = rf.y + 3.6;
    }
    const depth = Math.max(0, -p.y);
    D.summary.depth = Math.max(D.summary.depth, depth);
    const deep = clamp(depth / 100, 0, 1);

    // ⬆ 返水面（喺洞口向上游）
    if (nearHole && p.y > -0.3 && !D.mg) result = 'surface';
    if (input.surface) result = 'surface';

    // ---- 🫧 空氣 ----
    D.inVent = false;
    for (const v of O.vents) if (Math.hypot(p.x - v.x, p.z - v.z) < v.r && p.y < v.y + 30) D.inVent = true;
    const atHole = Math.hypot(p.x, p.z) < 4 && p.y > -4;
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

    // ---- 🐟 寵物 ----
    D.spawnCd -= dt;
    if (D.spawnCd <= 0) {
      D.spawnCd = 0.7;
      trySpawn();
    }
    updatePets(dt, time);

    // ---- 🎯 瞄準 + 互動 ----
    D.prompt = null;
    D.target = null;
    if (D.mg) {
      updateCatch(dt, hitKey);
    } else {
      const n = netOf();
      let best = null;
      let bestScore = -1;
      for (const pet of pets) {
        if (pet.gone || pet.caughtT != null) continue;
        _v.copy(pet.pos).sub(p);
        const dist = _v.length();
        const reach = n.range + pet.h * 0.35;
        if (dist > reach) continue;
        const cos = _v.dot(_f) / Math.max(dist, 0.001);
        if (cos < 0.82 && dist > 1.6) continue;
        const score = cos - dist / reach * 0.3;
        if (score > bestScore) {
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
        // 🎁 禮物
        let pi = -1;
        O.presents.forEach((pr, i) => { if (!pr.open && Math.hypot(pr.x - p.x, pr.y - p.y, pr.z - p.z) < 2.8) pi = i; });
        const kp = O.key;
        const nearKey = !d.secretKey && Math.hypot(kp.x - p.x, kp.y - p.y, kp.z - p.z) < 3.2;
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
            fx.burst(pr.x, pr.y + 0.4, pr.z, { n: 30, color: [2.4, 0.5, 0.5], speed: 3, up: 2, gravity: -1, life: 1 });
            fx.burst(pr.x, pr.y + 0.4, pr.z, { n: 20, color: [2.4, 2.4, 2.4], speed: 3, up: 2, gravity: -1, life: 1 });
            ctx.toast(`🎁 +${canes} 🍭 Candy Canes!`, 2);
          }
        } else if (useKey) {
          D.swingT = 0.3; // 空揮
          play('kdNet');
        }
      }
    }
    // 🍭 游過就攞
    O.pickups.forEach((pk, i) => {
      if (pk.got) return;
      if (Math.abs(pk.x - p.x) < 1.6 && Math.abs(pk.y - p.y) < 1.8 && Math.abs(pk.z - p.z) < 1.6) {
        O.takePickup(i);
        const c = Math.round(DIVE_PICKUP_CANES * diveBoost());
        addCanes(c);
        D.summary.canes += c;
        play('kdPick');
        fx.burst(pk.x, pk.y, pk.z, { n: 12, color: [2.4, 0.6, 0.6], speed: 2, up: 1, gravity: -1, life: 0.6 });
        D.pickSave = true;
      }
    });
    if (D.pickSave && !D.mg) {
      D.pickSave = false;
      save();
    }

    // ---- 世界（光、霧、粒子）----
    O.update(dt, time, p, deep);
    fx.update(dt);
    scene.fog.color.copy(fogTop).lerp(fogDeep, Math.pow(deep, 0.7));
    scene.fog.near = 1;
    scene.fog.far = (mobile() ? 52 : 70) - 36 * deep;
    const L = ctx.lights;
    L.hemi.color.copy(hemiTop).lerp(hemiDeep, deep);
    L.hemi.groundColor.setHex(0x0b2433);
    L.hemi.intensity = 1.25 - 0.95 * deep;
    L.sun.color.setHex(0xaeefff);
    L.sun.intensity = 0.9 * (1 - deep);
    L.playerLight.intensity = 4 + 30 * deep;
    L.playerLight.position.set(OX + p.x + _f.x * 1.5, p.y + 1.2, OZ + p.z + _f.z * 1.5);
    const caveD = Math.hypot(p.x - O.cave.x, p.y - O.cave.y, p.z - O.cave.z);
    L.fountainLight.intensity = (d.secretKey ? 8 : 26) * (caveD < 60 ? 1 : 0) * (0.85 + 0.15 * Math.sin(time * 3));
    L.portalLight.intensity = 40 * (1 - deep);

    // ---- 🥅 網（第一身）----
    D.swingT = Math.max(0, D.swingT - dt);
    const sw = D.swingT > 0 ? Math.sin((1 - D.swingT / 0.35) * PI) : 0;
    net.position.set(0.42 - sw * 0.25, -0.42 + Math.sin(D.t * 2) * 0.02 + sw * 0.15, -0.85 - sw * 0.35);
    net.rotation.set(-sw * 0.9, sw * 0.5, Math.sin(D.t * 1.5) * 0.04);
    net.userData.ring.emissive?.setHex(D.target ? 0x664400 : 0x000000);

    // ---- HUD ----
    H.airFill.style.width = `${airK * 100}%`;
    H.air.classList.toggle('low', airK < DIVE_AIR_WARN);
    H.air.classList.toggle('vent', D.inVent || atHole);
    H.airSec.textContent = `${Math.ceil(Math.max(0, D.air))}s`;
    H.depthNum.textContent = `${Math.round(depth)} m`;
    H.me.style.top = `${clamp(depth / 112, 0, 1) * 100}%`;
    const bag = `🎣 ${D.summary.pets.length ? D.summary.pets.slice(-8).join('') : '<small>no pets yet</small>'} <span>🍭 ${short(state.candyCanes || 0)}</span>`;
    if (bag !== D.bagHtml) H.bag.innerHTML = D.bagHtml = bag;
    H.ret.classList.toggle('on', !!D.target);
    H.tint.style.opacity = String(0.15 + deep * 0.5);
    // 目標寵物頭頂牌
    if (D.target || D.mg) {
      const t = D.mg?.pet || D.target;
      _v.set(OX + t.pos.x, t.pos.y + t.h * 0.6 + 0.4, OZ + t.pos.z).project(view);
      const key = t.name + t.rarity;
      if (key !== lastTagKey) {
        const ri = rarityInfo(t.rarity);
        H.tag.innerHTML = `${esc(t.info.emoji)} ${esc(t.name)} <b style="color:${ri.color}">${t.rarity}</b>`;
        H.tag.style.borderColor = ri.color;
        lastTagKey = key;
      }
      H.tag.hidden = _v.z > 1;
      H.tag.style.left = `${(_v.x * 0.5 + 0.5) * 100}%`;
      H.tag.style.top = `${(-_v.y * 0.5 + 0.5) * 100}%`;
    } else H.tag.hidden = true;
    return result;
  }

  return {
    ensure, warm, start, stop, update,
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
      tp(depth = 100, z) {
        const zz = z ?? (depth > 80 ? -205 : depth > 45 ? -130 : depth > 22 ? -60 : 0);
        p.set(0, -Math.max(2, depth), zz);
        p.y = Math.max(p.y, O.floorY(p.x, p.z) + 1.5);
      },
      cave() { p.set(O.cave.x - O.cave.r - 3, O.cave.y + 2.5, O.cave.z); },
      inCave() { p.set(O.key.x - 2.2, O.key.y, O.key.z); },
      spawn(name = FISCH) {
        mainCamera.getWorldDirection(_f);
        return spawnPet(name, p.x + _f.x * 3, clamp(p.y + _f.y * 3, O.floorY(p.x + _f.x * 3, p.z + _f.z * 3) + 1.5, -2), p.z + _f.z * 3);
      },
      catchNow() { if (D.target && !D.mg) { startCatch(D.target); finishCatch(true); } },
      key: takeKey,
      air(sec) { D.air = sec; },
      get pets() { return pets; },
      get mg() { return D.mg && { name: D.mg.pet.name, hits: D.mg.hits, need: D.mg.need, misses: D.mg.misses, needle: D.mg.needle, zoneC: D.mg.zoneC, zoneW: D.mg.zoneW }; },
      get target() { return D.target?.name || null; },
      get pos() { return p; },
      get ocean() { return O; },
    },
  };
}
