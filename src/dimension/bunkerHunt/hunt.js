// 💥 Bunker Hunt 主控（Issue #38 第 3a 階段）：🚂 火車 → 🌲 Bunker Grounds（📡 搵 + 🪏 掘）→ 💥 Bunker 入面（打嘢、Boss、卡、寶庫、面板、走！）→ 爆炸
// dimension.js 叫呢度；唔 import dimension.js。數值喺 src/data/bunkerHunt.js；API 見 src/dimension/API.md「第 3a 階段」。
//
// const hunt = createBunkerHunt(ctx)
//   ctx = { scene, view, mainCamera, controls, play, banner, toast, hudRoot, isMobile, renderer, compileTarget, fps, face, fx, snow, sky,
//           lights: { hemi, sun, playerLight, fountainLight, portalLight }, fade(fn, label), setWhere(w), setPlace(text), village, gunner }
//   hunt.board('grounds' | 'village')          // 上車（村月台 / 森林月台）
//   hunt.update(dt, time, input, pressed, keys) // S.where = 'train' | 'grounds' | 'bunker' 先叫
//   hunt.prompt（{ html, action } 或 null，dimension.js 撳 E 叫 action）、hunt.place（左上角字）
//   hunt.cutscene(onDone) / hunt.cine / hunt.cineUpdate(dt, time, pressed)
//   hunt.stop()                                 // 出 Dimension：收晒（拆 Bunker、還原燈）
//   hunt.debug（game.dim.hunt）

import * as THREE from 'three';
import './hunt.css';
import { state, save } from '../../state.js';
import { addSounds } from '../../sound.js';
import { touchInput } from '../../player.js';
import { rng } from '../kit.js';
import { buildGrounds, EDGE } from './grounds.js';
import { createRide } from './ride.js';
import { buildBunkerMap } from './bunkerMap.js';
import { createFighters } from './fighters.js';
import { createTools } from './tools.js';
import { createGunnerScene } from './gunnerScene.js';
import { buildHollyTrain } from '../../winterModels.js';
import { createBurstFx } from '../fx.js';
import { gunnerSave, addBountyPoints, coreMult, chipMult, BOUNTY_PER_BOSS } from '../../data/gunnerShop.js'; // 🛒 Part 3b：⚡／💾 倍數、🎯 100 分送 Experiment
import { ICE_MONSTERS } from '../../data/iceMonsters.js';
import { VILLAGE_TRAIN, STATION_BACK } from '../shape.js';
import {
  HUNT_BUNKERS, HUNT_RESET_MINUTES, HUNT_MIN_GAP, PLAYER_HP, PLAYER_REGEN, SHOVEL, LOOT,
  COCOA_CHANCE, COCOA_HP, MINIONS, MINION, BOSS_HP, BOSS_CORES, VAULT_LOOT, ESCAPE_SECONDS, TRAIN_RIDE, BUNKER_TYPES, THEME_MINIONS,
} from '../../data/bunkerHunt.js';
import { WILD_WEAPONS } from '../../data/wilderness.js';
import { DIM_HIT_GEARS, buildHitGearModel, hitGearWeaponId, ownsGear } from '../hitGearModels.js'; // 🔨🏏🧤 Bunker 入面都用得（Issue #38 2026-12-12）
import { detectorStats, shovelStats } from '../../data/villageTrade.js'; // 🛡️ Issue #41：Warden Trader 升級

addSounds({
  kdhBeep1: (t, { tone }) => tone(660, t, 0.07, { type: 'square', vol: 0.05 }),
  kdhBeep2: (t, { tone }) => tone(990, t, 0.06, { type: 'square', vol: 0.06 }),
  kdhBeep3: (t, { tone }) => tone(1480, t, 0.05, { type: 'square', vol: 0.07 }),
  kdhFound: (t, { arp }) => arp(t, [1046, 1318, 1568, 2093, 2637], 0.05, { type: 'square', vol: 0.08 }),
  kdhDig: (t, { noise }) => {
    noise(t, 0.18, { vol: 0.35, freq: 700, type: 'lowpass' });
    noise(t + 0.05, 0.2, { vol: 0.15, freq: 2200, type: 'bandpass', q: 0.6 });
  },
  kdhReveal: (t, { tone, arp, noise }) => {
    noise(t, 0.6, { vol: 0.3, freq: 500, type: 'lowpass' });
    tone(130, t, 0.6, { type: 'square', vol: 0.08, slide: 0.6 });
    arp(t + 0.35, [392, 523, 659, 784], 0.08, { type: 'triangle', vol: 0.12 });
  },
  kdhSwing: (t, { noise }) => noise(t, 0.14, { vol: 0.12, freq: 1300, type: 'bandpass', q: 0.9 }),
  kdhThunk: (t, { noise, tone }) => {
    noise(t, 0.12, { vol: 0.3, freq: 900, type: 'lowpass' });
    tone(180, t, 0.1, { type: 'square', vol: 0.06, slide: 0.6 });
  },
  kdhClang: (t, { tone, noise }) => {
    noise(t, 0.1, { vol: 0.2, freq: 3000, type: 'bandpass' });
    tone(880, t, 0.25, { type: 'triangle', vol: 0.08, slide: 0.98 });
  },
  kdhBreak: (t, { noise, arp }) => {
    noise(t, 0.35, { vol: 0.4, freq: 1100, type: 'lowpass' });
    arp(t + 0.05, [784, 988, 1318], 0.05, { type: 'triangle', vol: 0.08 });
  },
  kdhPling: (t, { tone }) => tone(1760 + Math.random() * 400, t, 0.07, { type: 'triangle', vol: 0.05 }),
  kdhHurt: (t, { tone, noise }) => {
    noise(t, 0.2, { vol: 0.25, freq: 600, type: 'lowpass' });
    tone(220, t, 0.2, { type: 'sawtooth', vol: 0.07, slide: 0.6 });
  },
  kdhKO: (t, { tone }) => {
    tone(440, t, 0.25, { type: 'triangle', vol: 0.1, slide: 0.7 });
    tone(330, t + 0.25, 0.25, { type: 'triangle', vol: 0.1, slide: 0.7 });
    tone(220, t + 0.5, 0.6, { type: 'triangle', vol: 0.1, slide: 0.6 });
  },
  kdhKeycard: (t, { arp }) => arp(t, [880, 1175, 1568, 2349], 0.07, { type: 'square', vol: 0.08 }),
  kdhVault: (t, { noise, tone, arp }) => {
    noise(t, 1.4, { vol: 0.2, freq: 300, type: 'lowpass' });
    tone(70, t, 1.4, { type: 'sawtooth', vol: 0.06, slide: 1.5 });
    arp(t + 1.1, [523, 784, 1046], 0.08, { type: 'triangle', vol: 0.1 });
  },
  kdhBigLoot: (t, { arp }) => {
    arp(t, [523, 659, 784, 1046, 1318, 1568, 2093, 2637], 0.06, { type: 'triangle', vol: 0.13 });
    arp(t + 0.5, [1046, 1318, 1568, 2093], 0.09, { type: 'square', vol: 0.05 });
  },
  kdhAlarm: (t, { tone }) => {
    tone(880, t, 0.25, { type: 'square', vol: 0.06, slide: 1.4 });
    tone(1240, t + 0.3, 0.25, { type: 'square', vol: 0.06, slide: 0.7 });
  },
  kdhBoom: (t, { noise, tone }) => {
    noise(t, 2.2, { vol: 0.7, freq: 180, type: 'lowpass' });
    noise(t, 0.4, { vol: 0.4, freq: 1500, type: 'bandpass', q: 0.4 });
    tone(45, t, 1.6, { type: 'sine', vol: 0.4, slide: 0.5 });
  },
  kdhBounty: (t, { arp, tone }) => {
    arp(t, [784, 988, 1175, 1568], 0.08, { type: 'square', vol: 0.08 });
    tone(196, t, 0.8, { type: 'triangle', vol: 0.1, slide: 2 });
  },
  kdhCocoa: (t, { arp }) => arp(t, [659, 880, 1046], 0.07, { type: 'sine', vol: 0.12 }),
});

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const ri = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
const PERIOD = () => HUNT_RESET_MINUTES * 60000;
const epochNow = () => Math.floor(Date.now() / PERIOD());
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmtT = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ---------- 存檔（dimension.js dimSave() 都會叫）----------
// 🛡️ Issue #41：Warden Trader 嘅更好工具（data/villageTrade.js；等級存喺 state.krampusDim.detectorLv / shovelLv）
const detNow = () => detectorStats(state.krampusDim?.detectorLv);
const shovelNow = () => shovelStats(state.krampusDim?.shovelLv);
const digHits = () => shovelNow().digs;
export function huntSave() {
  if (!state.krampusDim || typeof state.krampusDim !== 'object') state.krampusDim = {};
  const d = gunnerSave(state); // 🛒 Part 3b 嘅 bounty、bountyProgress、cores、chips、coreLevel…
  d.gunnerMet ??= false; // 睇咗 Gunner 嘅短片未
  d.detector ??= false; // 📡 Signal Detector
  d.shovel ??= false; // 🪏 鏟
  d.cores ??= 0; // ⚡ Cores
  d.chips ??= 0; // 💾 Chips
  d.bounty ??= 0; // 🎯 Bounty Points（每打贏一隻 Boss +1）
  d.huntEpoch ??= 0; // 而家係邊一輪（每 30 分鐘一輪）
  d.huntSalt ??= 0; // 控制面板「即刻重設」用
  if (!Array.isArray(d.raided)) d.raided = []; // 今輪炸咗嘅 Bunker（index）
  if (!Array.isArray(d.dug)) d.dug = []; // 今輪掘咗出嚟（未炸）
  d.bunkersRaided ??= 0; // 總共炸咗幾多個
  d.bossesBeaten ??= 0;
  d.rides ??= 0; // 坐咗幾多次火車
  d.perfectRides ??= 0;
  return d;
}

export function createBunkerHunt(ctx) {
  const { scene, view, mainCamera, play, fps, lights } = ctx;
  const mobile = () => !!ctx.isMobile?.();
  const tools = createTools(view);
  for (const g of DIM_HIT_GEARS) { const m = buildHitGearModel(g); tools.addGear(g, m, m.userData.kind); }
  const fx = createBurstFx(scene, 500, { size: 0.13 }); // 細粒火花（鏟、戰利品、掘）；大爆炸照用 ctx.fx
  let G = null; // 🌲 森林（第一次去先起）
  let ride = null;
  let map = null; // 💥 而家入咗嘅 Bunker
  let F = null; // 👑 Boss + 小冰怪
  let cine = null; // 🎬 Gunner 短片
  let layout = []; // 今輪 20 個 Bunker：[{ lx, lz, type }]
  let layoutKey = '';
  const progress = new Map(); // 每個 Bunker 入面做到邊（記喺記憶體，重設先清）
  const R = {
    where: null, hp: PLAYER_HP, hurtT: 9, invuln: 0, shake: 0, kick: 0, detOn: false, beepT: 0, found: -1, digN: 0, digCd: 0,
    trendT: 0, lastPct: -1, trend: 0, blastT: -1, blastI: -1, alarmT: -1, sirenT: 0, bunkerI: -1, inBoss: false, koT: -1, lastStep: 0,
    swingQ: 0, regenT: 0, arrival: null, rideDone: null, summary: null, perfect: false, hurtFlash: 0, flashRed: 0,
  };
  const P = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };

  // ---------- 🚂 村月台停住嘅火車（第一次就起）----------
  const vTrain = buildHollyTrain('HOLLY EXPRESS');
  vTrain.position.set(VILLAGE_TRAIN.x, 0.02, VILLAGE_TRAIN.z);
  vTrain.rotation.y = -PI / 2;
  vTrain.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  scene.add(vTrain);

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.className = 'kdh';
  hud.hidden = true;
  hud.innerHTML = `
    <div class="kdh-hurt"></div><div class="kdh-alarmfx"></div>
    <div class="kdh-stats glass"><span class="c">⚡ <b>0</b></span><span class="h">💾 <b>0</b></span><span class="b">🎯 <b>0</b></span></div>
    <div class="kdh-timer glass"></div>
    <div class="kdh-ride glass"><div class="t">🚂 HOLLY TRAIN</div><div class="track"><i></i><span class="me">🚂</span><span class="end">🌲</span></div><div class="sub"></div></div>
    <div class="kdh-det"><i class="arr" hidden><svg viewBox="0 0 48 48" width="48" height="48"><path d="M6 17h20V7l18 17-18 17V31H6z" fill="currentColor" stroke="#0b1326" stroke-width="3" stroke-linejoin="round"/></svg></i><div class="ring"><b>??%</b><small></small></div><span class="m" hidden></span></div>
    <div class="kdh-hp glass"><div class="lbl">❤️</div><div class="bar"><i></i></div><div class="n"></div></div>
    <div class="kdh-boss"><div class="name"></div><div class="bar"><i class="lag"></i><i class="fill"></i></div></div>
    <div class="kdh-obj glass"></div>
    <div class="kdh-alarm"><b>⚠️ SELF-DESTRUCT</b><span></span><small>RUN TO THE EXIT LADDER!</small></div>
    <div class="kdh-pops"></div>
    <div class="kdh-tools"><button data-t="detector"><kbd>1</kbd><span class="e">📡</span><small>Detector</small></button><button data-t="shovel"><kbd>2</kbd><span class="e">🪏</span><small>Shovel</small></button>${DIM_HIT_GEARS.map((g, i) => `<button data-t="${g}" hidden><kbd>${i + 3}</kbd><span class="e">${WILD_WEAPONS[hitGearWeaponId(g)].emoji}</span><small>${WILD_WEAPONS[hitGearWeaponId(g)].name}</small></button>`).join('')}</div>
    <div class="kdh-btns">
      <button class="det">📡<small>DETECTOR</small></button><button class="swing">🪏<small>SWING</small></button>
    </div>
    <div class="kdh-ridebtns"><button data-k="left">◀</button><button data-k="jump">⬆<small>JUMP</small></button><button data-k="duck">⬇<small>DUCK</small></button><button data-k="right">▶</button></div>`;
  ctx.hudRoot.appendChild(hud);
  const $ = (s) => hud.querySelector(s);
  const H = {
    stats: $('.kdh-stats'), cores: $('.kdh-stats .c b'), chips: $('.kdh-stats .h b'), bounty: $('.kdh-stats .b b'),
    timer: $('.kdh-timer'), ride: $('.kdh-ride'), rideFill: $('.kdh-ride i'), rideMe: $('.kdh-ride .me'), rideEnd: $('.kdh-ride .end'), rideSub: $('.kdh-ride .sub'), rideT: $('.kdh-ride .t'),
    det: $('.kdh-det'), detPct: $('.kdh-det b'), detSub: $('.kdh-det small'), detRing: $('.kdh-det .ring'), detArr: $('.kdh-det .arr'), detM: $('.kdh-det .m'),
    hp: $('.kdh-hp'), hpFill: $('.kdh-hp i'), hpN: $('.kdh-hp .n'), boss: $('.kdh-boss'), bossName: $('.kdh-boss .name'), bossFill: $('.kdh-boss .fill'), bossLag: $('.kdh-boss .lag'),
    obj: $('.kdh-obj'), alarm: $('.kdh-alarm'), alarmT: $('.kdh-alarm span'), hurt: $('.kdh-hurt'), alarmFx: $('.kdh-alarmfx'), pops: $('.kdh-pops'),
    tools: $('.kdh-tools'), toolDet: $('.kdh-tools [data-t="detector"]'), toolShovel: $('.kdh-tools [data-t="shovel"]'),
    toolGears: DIM_HIT_GEARS.map((g) => [g, $(`.kdh-tools [data-t="${g}"]`)]),
    btns: $('.kdh-btns'), btnDet: $('.kdh-btns .det'), btnSwing: $('.kdh-btns .swing'), rideBtns: $('.kdh-ridebtns'),
  };
  const touch = { tool: null, det: false, swing: false, left: false, right: false, jump: false, duck: false, duckHeld: false };
  H.btnDet.addEventListener('pointerdown', (e) => { e.preventDefault(); touch.det = true; });
  H.btnSwing.addEventListener('pointerdown', (e) => { e.preventDefault(); touch.swing = true; });
  // 🧰 工具欄：1 = 📡、2 = 🪏（撳／tap 都得）
  for (const b of hud.querySelectorAll('.kdh-tools button')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); touch.tool = b.dataset.t; });
  }
  for (const b of hud.querySelectorAll('.kdh-ridebtns button')) {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touch[b.dataset.k] = true;
      if (b.dataset.k === 'duck') touch.duckHeld = true;
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { if (b.dataset.k === 'duck') touch.duckHeld = false; });
  }
  let statsShown = { c: -1, h: -1, b: -1 };
  function drawStats() {
    const d = huntSave();
    for (const [k, el, v] of [['c', H.cores, d.cores], ['h', H.chips, d.chips], ['b', H.bounty, d.bounty]]) {
      if (statsShown[k] === v) continue;
      if (statsShown[k] >= 0 && v > statsShown[k]) {
        el.parentElement.classList.remove('bump');
        void el.offsetWidth;
        el.parentElement.classList.add('bump');
      }
      statsShown[k] = v;
      el.textContent = v.toLocaleString();
    }
  }
  // 彈出字（跟住 3D 位置）
  const pops = [];
  function pop(x, y, z, text, cls = '') {
    let p = pops.find((q) => q.t <= 0);
    if (!p) {
      if (pops.length > 18) return;
      const el = document.createElement('div');
      el.className = 'kdh-pop';
      H.pops.appendChild(el);
      p = { el, t: 0 };
      pops.push(p);
    }
    p.el.className = `kdh-pop ${cls}`;
    p.el.textContent = text;
    p.t = 1.0;
    p.p = new THREE.Vector3(x, y, z);
    p.dx = (Math.random() - 0.5) * 30;
  }
  const _pv = new THREE.Vector3();
  function updatePops(dt) {
    for (const p of pops) {
      if (p.t <= 0) { p.el.style.display = 'none'; continue; }
      p.t -= dt;
      _pv.copy(p.p).project(view);
      const vis = _pv.z < 1 && p.t > 0;
      p.el.style.display = vis ? 'block' : 'none';
      if (!vis) continue;
      const k = 1 - p.t;
      p.el.style.transform = `translate(${(_pv.x * 0.5 + 0.5) * window.innerWidth + p.dx * k}px, ${(-_pv.y * 0.5 + 0.5) * window.innerHeight - k * 70}px) translate(-50%, -50%) scale(${k < 0.15 ? 0.6 + k * 2.7 : 1})`;
      p.el.style.opacity = String(Math.min(1, p.t * 3));
    }
  }

  // ---------- ⚡💾 飛埋嚟嘅寶物（pool）----------
  const flyGeoCore = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8);
  const flyGeoChip = new THREE.BoxGeometry(0.26, 0.04, 0.2);
  const flyMatCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.5, 0.35), toneMapped: false });
  const flyMatChip = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.8, 1.2), toneMapped: false });
  const flyers = [];
  function spawnFly(x, y, z, kind, n) {
    for (let k = 0; k < Math.min(n, 14); k++) {
      let f = flyers.find((q) => !q.on && q.kind === kind);
      if (!f) {
        if (flyers.length > 90) return;
        const m = new THREE.Mesh(kind === 'core' ? flyGeoCore : flyGeoChip, kind === 'core' ? flyMatCore : flyMatChip);
        scene.add(m);
        f = { m, kind, on: false };
        flyers.push(f);
      }
      f.on = true;
      f.t = 0;
      f.m.visible = true;
      f.m.position.set(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6);
      const a = Math.random() * PI * 2;
      f.v = new THREE.Vector3(Math.cos(a) * 3, 4 + Math.random() * 4, Math.sin(a) * 3);
      f.delay = k * 0.03;
    }
  }
  let plingCd = 0;
  function updateFlyers(dt) {
    plingCd -= dt;
    for (const f of flyers) {
      if (!f.on) continue;
      if ((f.delay -= dt) > 0) continue;
      f.t += dt;
      if (f.t < 0.35) {
        f.v.y -= 14 * dt;
        f.m.position.addScaledVector(f.v, dt);
      } else {
        _pv.set(view.position.x, view.position.y - 0.5, view.position.z);
        const d = _pv.sub(f.m.position);
        const L = d.length();
        f.m.position.addScaledVector(d.normalize(), Math.min(L, dt * (10 + f.t * 30)));
        if (L < 0.5 || f.t > 2) {
          f.on = false;
          f.m.visible = false;
          if (plingCd <= 0) { play('kdhPling'); plingCd = 0.05; }
        }
      }
      f.m.rotation.x += dt * 9;
      f.m.rotation.y += dt * 7;
    }
  }
  function reward(x, y, z, cores, chips, label = true) {
    const d = huntSave();
    cores = Math.round(cores * coreMult(state)); // ⚡ Multi Core（Gunner's Shop）
    chips = Math.round(chips * chipMult(state)); // 💾 Multi Chips
    d.cores += cores;
    d.chips += chips;
    save();
    if (cores) spawnFly(x, y, z, 'core', cores);
    if (chips) spawnFly(x, y, z, 'chip', chips);
    if (label && (cores || chips)) pop(x, y + 0.8, z, `${cores ? `+${cores} ⚡` : ''}${cores && chips ? '  ' : ''}${chips ? `+${chips} 💾` : ''}`, 'loot');
    if (R.summary) {
      R.summary.cores += cores;
      R.summary.chips += chips;
    }
    return [cores, chips];
  }

  // ---------- 🧭 箭咀 + 💳 卡 + 光柱 ----------
  const arrow = new THREE.Group();
  {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.2, 0.4), toneMapped: false });
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), mat);
    head.rotation.x = PI / 2;
    head.position.z = 0.2;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.32), mat);
    tail.position.z = -0.08;
    arrow.add(head, tail);
    arrow.visible = false;
    scene.add(arrow);
  }
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 12, 12, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 0.4), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beacon.visible = false;
  scene.add(beacon);
  const card = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 2.8), toneMapped: false }));
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    stripe.position.z = -0.1;
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.2, 0.4), toneMapped: false }));
    chip.position.set(-0.18, 0, 0.08);
    card.add(body, stripe, chip);
    card.scale.setScalar(1.4);
    card.visible = false;
    scene.add(card);
  }

  // ---------- 今輪 20 個 Bunker ----------
  function ensureGrounds() {
    if (G) return G;
    G = buildGrounds(scene, { mobile: mobile() });
    ride ||= createRide(scene, { mobile: mobile(), play, fx: ctx.fx });
    return G;
  }
  function refreshLayout(force = false) {
    ensureGrounds();
    const d = huntSave();
    const ep = epochNow();
    let changed = false;
    if (d.huntEpoch !== ep) {
      const had = d.huntEpoch;
      d.huntEpoch = ep;
      d.raided = [];
      d.dug = [];
      save();
      changed = had !== 0;
    }
    const key = `${ep}:${d.huntSalt}`;
    if (key === layoutKey && !force) return changed;
    layoutKey = key;
    progress.clear();
    const r = rng(ep * 7919 + d.huntSalt * 104729 + 17);
    layout = [];
    let tries = 0;
    while (layout.length < HUNT_BUNKERS && tries++ < 6000) {
      const lx = r.range(-EDGE + 15, EDGE - 15);
      const lz = r.range(-EDGE + 15, EDGE - 15);
      if (!G.canBunker(lx, lz)) continue;
      if (layout.some((p) => Math.hypot(p.lx - lx, p.lz - lz) < HUNT_MIN_GAP)) continue;
      layout.push({ lx, lz });
    }
    const perm = [...BUNKER_TYPES.keys()];
    for (let i = perm.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    layout.forEach((p, i) => { p.type = BUNKER_TYPES[perm[i % perm.length]]; });
    G.setBunkers(layout);
    for (let i = 0; i < layout.length; i++) G.hatch(i, d.raided.includes(i) ? 'crater' : d.dug.includes(i) ? 'open' : 'hidden');
    R.found = -1;
    R.digN = 0;
    G.mound(-1, 0);
    return changed;
  }
  const bunkerWorld = (i) => ({ x: G.origin.x + layout[i].lx, z: G.origin.z + layout[i].lz, y: G.bunkers[i].y });

  // ---------- 燈 / 霧 ----------
  const saved = {};
  function saveLights() {
    if (saved.done) return;
    saved.done = true;
    saved.l = ['playerLight', 'fountainLight', 'portalLight'].map((k) => [k, lights[k].color.getHex(), lights[k].distance, lights[k].decay]);
  }
  function restoreLights() {
    if (!saved.done) return;
    saved.done = false;
    for (const [k, c, dist, dec] of saved.l) {
      lights[k].color.setHex(c);
      lights[k].distance = dist;
      lights[k].decay = dec;
    }
  }
  const fogGround = new THREE.Color(0x6a5f92); // 🎨 2026-12-10：藍紫少少（雪地唔會成片粉紫）
  function setOutdoor(time) {
    scene.fog.color.copy(fogGround);
    scene.fog.near = 38;
    scene.fog.far = mobile() ? 165 : 215;
    if (G) G.fogFar = scene.fog.far;
    lights.hemi.color.set(0xdfe3ff);
    lights.hemi.groundColor.set(0x4a3f66);
    lights.hemi.intensity = 1.2;
    lights.sun.color.set(0xffd6e2);
    lights.sun.intensity = 1.0;
    lights.playerLight.intensity = 0;
    lights.fountainLight.intensity = 0;
    lights.portalLight.intensity = 0;
    ctx.sky.visible = true;
    ctx.sky.material.uniforms.uTime.value = time;
    ctx.sky.position.copy(view.position);
    ctx.snow.points.visible = true;
    ctx.snow.points.material.opacity = 0.9;
    view.far = scene.fog.far + 20;
    view.updateProjectionMatrix();
  }

  // ---------- 🚂 上車 ----------
  function board(dir) {
    go(() => {
      ensureGrounds();
      leaveBunkerQuiet();
      G.group.visible = false;
      ctx.setWhere('train');
      R.where = 'train';
      ride.start(dir);
      mainCamera.rotation.set(-0.08, 0, 0, 'YXZ');
      R.rideDone = null;
      huntSave().rides++;
      save();
      tools.set({ detector: false, shovel: false });
      R.detOn = false;
      H.rideT.textContent = dir === 'grounds' ? '🚂 HOLLY TRAIN → 🌲 BUNKER GROUNDS' : '🚂 HOLLY TRAIN → 🏘️ SNOWY VILLAGE';
      H.rideEnd.textContent = dir === 'grounds' ? '🌲' : '🏘️';
      warmGrounds();
    }, dir === 'grounds' ? '🚂 All aboard!' : '🚂 Back to the village!');
    later(1.2, () => ctx.banner('🚂 ALL ABOARD!', mobile() ? 'Dodge with ◀ ▶ • ⬆ jump • ⬇ duck' : 'A / D = switch tracks • SPACE = jump • S / C = duck', { color: '#ffe08a', glow: 'rgba(255,190,60,.85)', time: 3 }));
  }
  let warmed = false;
  function warmGrounds() {
    if (warmed || !ctx.renderer?.compileAsync) return;
    warmed = true;
    const was = G.group.visible;
    G.group.visible = true;
    view.updateMatrixWorld();
    const r = ctx.renderer;
    const before = r.getRenderTarget();
    r.setRenderTarget(ctx.compileTarget?.() || null);
    r.compileAsync(scene, view).catch(() => {});
    r.setRenderTarget(before);
    G.group.visible = was;
  }
  function arriveGrounds() {
    go(() => {
      ride.stop();
      ensureGrounds();
      refreshLayout();
      G.group.visible = true;
      ctx.setWhere('grounds');
      R.where = 'grounds';
      fps.place(G.station.x, G.station.y, G.station.z);
      ctx.face(-0.4);
      R.hp = PLAYER_HP;
      tools.set({ detector: R.detOn && huntSave().detector, shovel: huntSave().shovel && !R.detOn });
      const d = huntSave();
      later(0.6, () => ctx.banner('🌲 BUNKER GROUNDS', `${HUNT_BUNKERS - d.raided.length} bunkers hidden • they move every ${HUNT_RESET_MINUTES} min`, { color: '#b9ffcf', glow: 'rgba(60,255,140,.8)', time: 3 }));
      if (R.perfect) later(3.4, () => ctx.toast(`🏆 Perfect ride! +${TRAIN_RIDE.perfectCores} ⚡ Cores`, 3.5));
      if (d.detector) later(R.perfect ? 7.2 : 3.6, () => ctx.toast(mobile() ? '📡 Tap DETECTOR to find a bunker. Walk where the % goes UP!' : '📡 Press F for your Signal Detector. Walk where the % goes UP!', 5));
    });
  }
  function arriveVillage() {
    go(() => {
      ride.stop();
      if (G) G.group.visible = false;
      hud.hidden = true; // 村入面唔使 Bunker HUD（hunt.update 喺村唔會叫）
      ctx.setWhere('village');
      R.where = null;
      tools.hide();
      fps.place(STATION_BACK.x, 0.5, STATION_BACK.z);
      ctx.face(STATION_BACK.rotY);
      ctx.backToVillage();
      later(0.5, () => ctx.banner('🏘️ SNOWY VILLAGE', 'Talk to 💥 Gunner any time!', { color: '#ffe08a', glow: 'rgba(255,190,60,.85)', time: 2.4 }));
    });
  }

  // ---------- 🪏 掘 ----------
  function dig(i) {
    if (R.digCd > 0) return;
    R.digCd = 0.3;
    R.detOn = false; // 收埋 📡、拎出 🪏
    tools.set({ detector: false, shovel: true });
    tools.dig();
    const b = bunkerWorld(i);
    R.digN++;
    play('kdhDig');
    fx.burst(b.x, b.y + 0.3, b.z, { n: 26, color: [0.75, 0.55, 0.4], speed: 4, up: 6, life: 1, floor: b.y });
    fx.burst(b.x, b.y + 0.3, b.z, { n: 14, color: [1.6, 1.7, 1.9], speed: 3, up: 5, life: 0.8, floor: b.y });
    R.shake = Math.max(R.shake, 0.25);
    G.mound(i, R.digN / digHits(), fps.pos.x, fps.pos.z);
    pop(b.x, b.y + 1.5, b.z, `🪏 ${R.digN}/${digHits()}`, 'dig');
    if (R.digN >= digHits()) {
      const d = huntSave();
      if (!d.dug.includes(i)) d.dug.push(i);
      save();
      G.hatch(i, 'open');
      G.marker(-1, 0);
      G.mound(i, 1, fps.pos.x, fps.pos.z);
      R.found = -1;
      R.digN = 0;
      play('kdhReveal');
      R.shake = 0.8;
      ctx.fx.burst(b.x, b.y + 0.5, b.z, { n: 70, color: [1.6, 1.7, 1.9], speed: 7, up: 8, life: 1.3, floor: b.y });
      const t = layout[i].type;
      ctx.banner('💥 BUNKER FOUND!', `${t.emoji} ${t.name} • Press E to go inside!`, { color: '#ffd36b', glow: 'rgba(255,170,40,.9)', time: 3.2, shake: true });
    }
  }

  // ---------- 💥 入 Bunker ----------
  function progOf(i) {
    const k = `${layoutKey}:${i}`;
    if (!progress.has(k)) progress.set(k, { broken: new Set(), bossDead: false, card: 'none', cardPos: null, vault: false, pile: false, panel: false, minionsDead: 0 });
    return progress.get(k);
  }
  function enterBunker(i) {
    go(() => {
      const type = layout[i].type;
      saveLights();
      map = buildBunkerMap(scene, type);
      F ||= createFighters(scene, { play, fx: ctx.fx, popup: pop });
      F.clear();
      const pr = progOf(i);
      R.bunkerI = i;
      R.summary = { cores: 0, chips: 0, name: type.name, emoji: type.emoji };
      for (const k of pr.broken) if (map.loot[k]) map.breakLoot(map.loot[k]);
      if (!pr.bossDead) {
        F.spawnBoss(ICE_MONSTERS[type.boss], { x: map.boss.x, z: map.boss.z, hp: Math.round(BOSS_HP * type.hpMul), name: type.bossName, damage: 0.85 + type.hpMul * 0.15 });
      }
      const mins = THEME_MINIONS[type.theme] || ['iceSkeleton'];
      const nMin = Math.max(0, Math.min(map.minionSpots.length, ri(MINIONS)) - pr.minionsDead);
      for (let k = 0; k < nMin; k++) F.spawnMinion(ICE_MONSTERS[mins[k % mins.length]], map.minionSpots[k].x, map.minionSpots[k].z);
      if (pr.vault) map.vaultDoor.open();
      map.vaultDoor.unlocked = pr.vault || pr.card === 'have';
      if (pr.pile) map.pile.take();
      if (pr.panel) { map.panel.hp = 0; map.panel.dead = true; map.smashPanel(1); }
      ctx.setWhere('bunker');
      R.where = 'bunker';
      if (G) G.group.visible = false;
      fps.place(map.entry.x, 0, map.entry.z);
      ctx.face(0);
      R.hp = PLAYER_HP;
      R.inBoss = false;
      R.alarmT = -1;
      R.koT = -1;
      tools.equip(R.bunkerGear && ownsGear(state, R.bunkerGear) ? R.bunkerGear : 'shovel'); // 🔨🏏🧤 上次揀咗嘅 Gear
      R.detOn = false;
      // 燈：頭燈（暖白）+ Boss 房燈（主題色）+ 寶庫燈（金）
      lights.playerLight.color.setHex(0xfff1d6);
      lights.playerLight.distance = 20;
      lights.playerLight.decay = 1.3;
      lights.fountainLight.color.setHex(map.theme.light);
      lights.fountainLight.distance = 26;
      lights.fountainLight.position.set(map.boss.x, 6, map.boss.z);
      lights.portalLight.color.setHex(0xffd27a);
      lights.portalLight.distance = 18;
      lights.portalLight.position.set(map.vault.x, 4, map.vault.z);
      ctx.sky.visible = false;
      ctx.snow.points.visible = false;
      scene.fog.color.setHex(map.theme.fog);
      scene.fog.near = 16;
      scene.fog.far = 95;
      // 入面光啲（唔好黑到睇唔到嘢）
      lights.hemi.color.set(0xfff4e6);
      lights.hemi.groundColor.set(0x5a5a70);
      lights.hemi.intensity = 1.6;
      lights.sun.color.set(0xffffff);
      lights.sun.intensity = 0.5;
      view.far = 140;
      view.updateProjectionMatrix();
      later(0.5, () => ctx.banner(`${type.emoji} ${type.name.toUpperCase()}`, pr.bossDead ? 'Welcome back!' : `Smash the loot 🪏 • Beat the boss 👑 ${type.bossName}`, { color: '#ffe0e0', glow: 'rgba(255,60,90,.85)', time: 3 }));
      if (!huntSave().bossesBeaten && !pr.bossDead) later(3.6, () => ctx.toast(mobile() ? '🪏 Tap SWING to smack crates, barrels and presents!' : '🪏 Click (or F) to swing your shovel at crates, barrels and presents!', 4.5));
      // ⚡ 新 Bunker 嘅 shader 喺背景編譯
      if (ctx.renderer?.compileAsync) {
        const rr = ctx.renderer;
        const before = rr.getRenderTarget();
        rr.setRenderTarget(ctx.compileTarget?.() || null);
        rr.compileAsync(scene, view).catch(() => {});
        rr.setRenderTarget(before);
      }
    }, `${layout[i].type.emoji} Going down...`);
  }
  // 拆 Bunker（唔播嘢）
  function leaveBunkerQuiet() {
    if (!map) return;
    map.dispose();
    map = null;
    F?.clear();
    arrow.visible = false;
    beacon.visible = false;
    card.visible = false;
    restoreLights();
    H.alarm.classList.remove('on');
    hud.classList.remove('alarm');
  }
  function exitBunker(how) {
    const i = R.bunkerI;
    const pr = progOf(i);
    const key = layoutKey;
    const sum = R.summary;
    if (how !== 'ko') play('kdhSwing');
    go(() => {
      leaveBunkerQuiet();
      ensureGrounds();
      const moved = refreshLayout() || key !== layoutKey;
      G.group.visible = true;
      ctx.setWhere('grounds');
      R.where = 'grounds';
      R.alarmT = -1;
      R.hp = PLAYER_HP;
      tools.set({ detector: false, shovel: huntSave().shovel });
      if (moved) {
        fps.place(G.station.x, G.station.y, G.station.z);
        later(0.4, () => ctx.banner('🔄 THE BUNKERS MOVED!', `It's a new round: ${HUNT_BUNKERS} new bunkers are hidden!`, { color: '#b9e6ff', glow: 'rgba(60,180,255,.85)', time: 3.4 }));
        return;
      }
      const b = bunkerWorld(i);
      // 企喺 hatch 前面 9 米，望住佢
      let a = Math.atan2(G.station.x - b.x, G.station.z - b.z);
      let px = b.x + Math.sin(a) * 12, pz = b.z + Math.cos(a) * 12;
      if (Math.abs(px - G.origin.x) > EDGE || Math.abs(pz - G.origin.z) > EDGE) { a += PI; px = b.x + Math.sin(a) * 12; pz = b.z + Math.cos(a) * 12; }
      fps.place(px, G.groundAt(px, pz), pz);
      ctx.face(Math.atan2(px - b.x, pz - b.z));
      if (how === 'escape') {
        const d = huntSave();
        if (!d.raided.includes(i)) d.raided.push(i);
        d.dug = d.dug.filter((x) => x !== i);
        d.bunkersRaided++;
        save();
        R.blastT = 1.1;
        R.blastI = i;
        mainCamera.rotation.x = 0.12;
        later(0.3, () => ctx.toast('😮 Get back! It is going to blow...', 1.4));
        R.lastSummary = sum;
      } else if (how === 'ko') {
        later(0.4, () => ctx.banner('😵 KNOCKED OUT!', 'You keep the loot you found. Try again!', { color: '#ffb3c0', glow: 'rgba(255,60,90,.85)', time: 3 }));
      } else {
        later(0.4, () => ctx.toast(pr.bossDead ? '🪜 You climbed out. The bunker is still there!' : '🪜 You climbed out. The boss is still down there...', 3.4));
      }
    }, how === 'escape' ? '🏃 ESCAPE!' : how === 'ko' ? '😵' : '🪜');
  }

  // ---------- ⬛ 轉場（一次一個，唔好撳兩下 E 入兩次）----------
  function go(fn, label) {
    if (R.busy) return;
    R.busy = true;
    ctx.fade(() => {
      R.busy = false;
      fn();
    }, label);
  }

  // ---------- ⏲️ 遲啲做 ----------
  const timers = [];
  function later(sec, fn) {
    timers.push({ t: sec, fn });
  }

  // ---------- 🪏 揮鏟（Bunker 入面）----------
  const _f = new THREE.Vector3();
  // 手上嘅嘢嘅數值：🪏 = SHOVEL；🔨🏏🧤 = WILD_WEAPONS（同 Wilderness 一樣）
  function heldWeapon() {
    const g = tools.held;
    if (!DIM_HIT_GEARS.includes(g)) return null;
    const w = WILD_WEAPONS[hitGearWeaponId(g)];
    return g === 'plasmaHammer' ? { ...w, arc: Math.PI } : w; // 🔨 Bunker 細：一鎚震晒身邊一圈
  }
  function swingBunker() {
    const gw = heldWeapon();
    if (!tools.swing(gw ? gw.cooldown : 0.3)) return;
    const reach = gw ? gw.reach : SHOVEL.reach;
    play('kdhSwing');
    view.getWorldDirection(_f);
    const lx = _f.x, lz = _f.z;
    const fl = Math.hypot(lx, lz) || 1;
    const dx = lx / fl, dz = lz / fl;
    const px = fps.pos.x, pz = fps.pos.z;
    let any = false;
    const yaw = Math.atan2(dx, dz);
    // 📦 戰利品
    for (let k = 0; k < map.loot.length; k++) {
      const o = map.loot[k];
      if (o.broken) continue;
      const ox = o.x - px, oz = o.z - pz;
      const d = Math.hypot(ox, oz);
      if (d > reach + o.r) continue;
      let off = Math.atan2(ox, oz) - yaw;
      while (off > PI) off -= PI * 2;
      while (off < -PI) off += PI * 2;
      if (Math.abs(off) > 0.95 && d > o.r + 0.5) continue;
      any = true;
      o.hp -= gw === null ? 1 : Math.max(1, Math.round(gw.damage / 40)); // 大力嘅 Gear 打爛得快啲
      const def = LOOT[o.type];
      fx.burst(o.x, 0.8, o.z, { n: 12, color: o.type === 'computer' || o.type === 'safe' ? [2.6, 2.2, 0.8] : [1.3, 1.0, 0.7], speed: 4, up: 4, life: 0.5 });
      if (o.hp <= 0) {
        map.breakLoot(o);
        progOf(R.bunkerI).broken.add(k);
        play('kdhBreak');
        fx.burst(o.x, 0.6, o.z, { n: 34, color: o.type === 'present' ? [2.4, 0.6, 0.5] : o.type === 'barrel' ? [0.6, 1.8, 2.4] : [1.2, 0.85, 0.55], speed: 6, up: 6, life: 0.9 });
        reward(o.x, 0.6, o.z, ri(def.cores), ri(def.chips));
        if (o.type === 'crate' && Math.random() < COCOA_CHANCE) {
          R.hp = Math.min(PLAYER_HP, R.hp + COCOA_HP);
          play('kdhCocoa');
          later(0.25, () => pop(o.x, 1.8, o.z, `☕ Hot Cocoa! +${COCOA_HP} ❤️`, 'cocoa'));
        }
        R.shake = Math.max(R.shake, 0.2);
      } else {
        map.hitLoot(o);
        play(o.type === 'computer' || o.type === 'safe' || o.type === 'barrel' ? 'kdhClang' : 'kdhThunk');
      }
    }
    // 👾 怪
    const hits = F.swing(px, pz, dx, dz, reach, gw ? gw.damage : SHOVEL.damage * shovelNow().damage, gw); // 🪏 × Warden 鏟
    if (tools.held === 'plasmaHammer') {
      // 🔨 震地
      fx.burst(px + dx * 2, 0.3, pz + dz * 2, { n: 60, color: [1.6, 0.8, 2.8], speed: 9, up: 5, life: 0.8 });
      R.shake = Math.max(R.shake, 0.6);
    }
    const tag = { frostBat: '🧊 FROZEN!', runeBat: '💫 DIZZY!', frostGlove: '🧤 FLUNG!' }[tools.held];
    for (const h of hits) {
      any = true;
      play('kdhIceHit');
      if (tag && !h.dead && !h.who.boss) pop(h.x, h.y + 1.6, h.z, tag, 'gear');
      fx.burst(h.x - dx * 0.6, h.y, h.z - dz * 0.6, { n: h.crit ? 30 : 16, color: h.crit ? [2.8, 2.3, 0.5] : [1.4, 2.2, 2.8], speed: h.crit ? 7 : 5, up: 3, life: 0.5 });
      pop(h.x, h.y + 0.8, h.z, h.crit ? `CRIT! ${h.dmg}` : `${h.dmg}`, h.crit ? 'crit' : 'dmg');
      R.kick = h.crit ? 0.06 : 0.035;
    }
    // 💻 秘密面板
    const pn = map.panel;
    if (!pn.dead && map.vaultDoor.opened && Math.hypot(pn.x - px, pn.z - pz) < reach + 2.4) {
      any = true;
      pn.hp--;
      play('kdhClang');
      fx.burst(pn.x - (pn.x - pn.front.x) * 0.4, 2.2, pn.z - (pn.z - pn.front.z) * 0.4, { n: 40, color: [2.8, 2.4, 0.8], speed: 7, up: 5, life: 0.6 });
      map.smashPanel(1 - pn.hp / pn.max);
      pop(pn.x, 3.4, pn.z, pn.hp > 0 ? `💻 ${pn.max - pn.hp}/${pn.max}` : '💥 SMASHED!', 'dig');
      R.shake = Math.max(R.shake, 0.3);
      if (pn.hp <= 0) panelSmashed();
    }
    if (any) R.shake = Math.max(R.shake, 0.12);
  }
  function panelSmashed() {
    const pr = progOf(R.bunkerI);
    map.panel.dead = true;
    pr.panel = true;
    map.smashPanel(1);
    play('kdhBoom');
    ctx.fx.burst(map.panel.x, 2.5, map.panel.z, { n: 120, color: [2.8, 1.6, 0.4], speed: 10, up: 7, life: 1.2 });
    R.shake = 1.2;
    R.alarmT = ESCAPE_SECONDS;
    R.sirenT = 0;
    ctx.banner('⚠️ SELF-DESTRUCT!', `You have ${ESCAPE_SECONDS} seconds! RUN to the exit ladder! 🏃`, { color: '#ff8a8a', glow: 'rgba(255,40,40,.95)', time: 3.2, shake: true });
  }

  // ---------- 每格：🚂 ----------
  function trainFrame(dt, time, keys, pressed) {
    R.prompt = null;
    const has = (...c) => c.some((k) => pressed.has(k));
    const input = {
      left: has('KeyA', 'ArrowLeft') || touch.left || (touchInput.x < -0.6 && !R.stickL),
      right: has('KeyD', 'ArrowRight') || touch.right || (touchInput.x > 0.6 && !R.stickR),
      jump: has('Space', 'KeyW', 'ArrowUp') || touch.jump || (touchInput.jump && !R.jumpWas),
      duck: has('KeyS', 'ArrowDown', 'KeyC', 'ControlLeft') || touch.duck,
      duckHeld: keys.has('KeyS') || keys.has('ArrowDown') || keys.has('KeyC') || keys.has('ControlLeft') || touch.duckHeld,
    };
    R.stickL = touchInput.x < -0.6;
    R.stickR = touchInput.x > 0.6;
    R.jumpWas = touchInput.jump;
    if (ctx.locked) Object.assign(input, { left: false, right: false, jump: false, duck: false });
    const ev = ride.update(dt, time, input);
    if (ev?.type === 'bump') {
      const what = ev.need === 'duck' ? '⬇ DUCK under branches!' : ev.need === 'jump' ? '⬆ JUMP over fallen trees!' : ev.kind.startsWith('mon') ? '◀ ▶ Switch tracks to dodge monsters!' : '◀ ▶ Switch tracks!';
      ctx.banner('💥 BUMP!', what, { color: '#ffb3c0', glow: 'rgba(255,60,90,.8)', time: 1.3, shake: true });
      R.hurtFlash = 0.6;
    } else if (ev?.type === 'dodge' && ev.streak && ev.streak % 5 === 0) {
      ctx.toast(`🔥 ${ev.streak} in a row! Nice driving!`, 1.6);
    } else if ((ev?.type === 'arrive' || ev?.type === 'stopped') && !R.rideDone) {
      R.rideDone = ev;
      R.perfect = ev.perfect;
      const d = huntSave();
      if (ev.perfect) {
        d.perfectRides++;
        if (ride.dir === 'grounds') {
          d.cores += TRAIN_RIDE.perfectCores;
        }
        save();
      }
      play('kdhChoo');
      ctx.banner(ride.dir === 'grounds' ? '🌲 NEXT STOP: BUNKER GROUNDS!' : '🏘️ NEXT STOP: SNOWY VILLAGE!', `Dodged ${ride.dodged} • Bumps ${ride.bumps}${ev.perfect ? ' • PERFECT! 🏆' : ''}`, { color: '#ffe08a', glow: 'rgba(255,190,60,.85)', time: 2.6 });
      later(1.8, () => (ride.dir === 'grounds' ? arriveGrounds() : arriveVillage()));
    }
    ride.camera(view, mainCamera, time);
    view.fov += (78 + (ride.slow > 0 ? -4 : 4) - view.fov) * Math.min(1, dt * 3);
    view.updateProjectionMatrix();
    // HUD
    const k = ride.progress;
    H.rideFill.style.width = `${k * 100}%`;
    H.rideMe.style.left = `${k * 100}%`;
    H.rideSub.innerHTML = `<span>✅ Dodged ${ride.dodged}</span><span>💥 Bumps ${ride.bumps}</span><span>${Math.max(0, Math.round(ride.length * (1 - k)))} m</span>`;
    ctx.setPlace('🚂 Holly Train');
    return null;
  }

  // ---------- 每格：🌲 ----------
  function groundsFrame(dt, time, input, pressed) {
    if (refreshLayout()) {
      play('kdhReveal');
      ctx.banner('🔄 BUNKERS RESET!', `${HUNT_BUNKERS} new bunkers are hidden in the forest!`, { color: '#b9e6ff', glow: 'rgba(60,180,255,.85)', time: 3.4 });
    }
    const d = huntSave();
    move(dt, input, (x, z, r) => G.near(x, z, r), G.groundAt);
    // 邊界
    const lx = fps.pos.x - G.origin.x, lz = fps.pos.z - G.origin.z;
    if (Math.abs(lx) > EDGE || Math.abs(lz) > EDGE) {
      fps.pos.x = G.origin.x + clamp(lx, -EDGE, EDGE);
      fps.pos.z = G.origin.z + clamp(lz, -EDGE, EDGE);
      if (!R.edgeToast) {
        R.edgeToast = true;
        ctx.toast('⛰️ The mountains are too steep! The bunkers are all inside the forest.', 3);
        later(6, () => (R.edgeToast = false));
      }
    }
    // 🧰 換工具：1 = 📡、2 = 🪏、F = 轉（一次淨係拎一樣）
    let wantTool = null;
    if (!ctx.locked) {
      if (pressed.has('Digit1') || touch.tool === 'detector') wantTool = 'detector';
      else if (pressed.has('Digit2') || touch.tool === 'shovel') wantTool = 'shovel';
      else if (pressed.has('KeyF') || touch.det) wantTool = R.detOn ? 'shovel' : 'detector';
    }
    if (wantTool === 'detector' && !R.detOn) {
      if (!d.detector) ctx.toast('📡 You need the Signal Detector! Talk to 💥 Gunner in the village.', 3);
      else {
        R.detOn = true;
        play('kdhBeep2');
      }
    } else if (wantTool === 'shovel' && R.detOn) {
      R.detOn = false;
      play('kdhSwing');
      if (!d.shovel) ctx.toast('🪏 You need a shovel! Talk to 💥 Gunner in the village.', 3);
    }
    tools.set({ detector: R.detOn && d.detector, shovel: d.shovel && !R.detOn });
    // 最近嘅 Bunker（已經搵到 100% 嘅：唔使拎住 📡 都照樣掘得）
    let best = -1, bd = 1e9;
    for (let i = 0; i < layout.length; i++) {
      if (G.bunkers[i].mode !== 'hidden') continue;
      const b = bunkerWorld(i);
      const dd = Math.hypot(b.x - fps.pos.x, b.z - fps.pos.z);
      if (dd < bd) { bd = dd; best = i; }
    }
    const det = detNow(); // 📡 Warden 升級：range／dig 遠啲、Lv2 有箭咀、Lv3 有米數
    const pct = best < 0 ? 0 : bd <= det.dig ? 100 : clamp(Math.round(100 * (1 - (bd - det.dig) / (det.range - det.dig))), 0, 99);
    const heat = pct / 100;
    if (R.detOn && d.detector) {
      if (pct >= 100 && R.found !== best) {
        R.found = best;
        R.digN = 0;
        play('kdhFound');
        ctx.banner('📡 100%!', mobile() ? 'A bunker is RIGHT HERE! Tap 🪏 DIG!' : 'A bunker is RIGHT HERE! Switch to your 🪏 shovel (2) and DIG! (E / click)', { color: '#ffd36b', glow: 'rgba(255,170,40,.9)', time: 2.6, shake: true });
      }
      // 嘟嘟聲：越近越快
      R.beepT -= dt;
      if (pct > 0 && R.beepT <= 0) {
        R.beepT = 1.3 - 1.2 * heat ** 1.3;
        play(heat > 0.75 ? 'kdhBeep3' : heat > 0.4 ? 'kdhBeep2' : 'kdhBeep1');
        tools.blink(true);
        H.detRing.classList.remove('ping');
        void H.detRing.offsetWidth;
        H.detRing.classList.add('ping');
      } else if (R.beepT < 0.9) tools.blink(false);
      // 熱定冷？（每秒比一次）
      R.trendT -= dt;
      if (R.trendT <= 0) {
        R.trendT = 0.8;
        R.trend = R.lastPct < 0 ? 0 : Math.sign(pct - R.lastPct);
        R.lastPct = pct;
      }
    }
    if (R.found >= 0 && G.bunkers[R.found]?.mode !== 'hidden') R.found = -1;
    if (R.found >= 0) {
      const b = bunkerWorld(R.found);
      if (Math.hypot(b.x - fps.pos.x, b.z - fps.pos.z) > 14) { R.found = -1; R.digN = 0; G.mound(-1, 0); }
    }
    tools.signal(best < 0 ? -1 : pct, heat, R.found >= 0 && bd <= det.dig + 1.2);
    G.marker(R.found, R.found >= 0 ? 1 : 0, time, fps.pos);
    // HUD 📡
    H.det.hidden = !(R.detOn && d.detector);
    if (!H.det.hidden) {
      const c = new THREE.Color().setHSL(0.6 - heat * 0.6, 1, 0.55);
      H.det.style.setProperty('--h', `#${c.getHexString()}`);
      H.det.style.setProperty('--k', String(heat));
      H.detPct.textContent = best < 0 ? '—' : R.found >= 0 ? 'DIG!' : `${pct}%`;
      H.detSub.textContent = best < 0 ? 'All bunkers found!' : R.found >= 0 ? '🪏 right here!' : pct === 0 ? '❄️ no signal...' : R.trend > 0 ? '🔥 warmer!' : R.trend < 0 ? '❄️ colder...' : '📡 signal';
      // 🧭 Issue #41：Aurora Tracker（Lv2+）箭咀指住最近嘅 Bunker（有訊號先有）；Warden's Eye（Lv3）仲有米數
      const showArr = det.arrow && best >= 0 && pct > 0 && R.found < 0;
      H.detArr.hidden = !showArr;
      if (showArr) {
        const b = bunkerWorld(best);
        view.getWorldDirection(_f);
        const rel = Math.atan2(b.x - fps.pos.x, -(b.z - fps.pos.z)) - Math.atan2(_f.x, -_f.z); // 0 = 正前面，+ = 右邊
        H.detArr.style.transform = `translateX(-50%) rotate(${(rel * 180) / Math.PI - 90}deg)`;
      }
      H.detM.hidden = !(det.metres && best >= 0 && pct > 0);
      if (!H.detM.hidden) H.detM.textContent = `${Math.round(bd)} m`;
    }
    // 互動
    let it = null;
    if (R.found >= 0) {
      const b = bunkerWorld(R.found);
      if (Math.hypot(b.x - fps.pos.x, b.z - fps.pos.z) < det.dig + 1.4) {
        if (!d.shovel) it = { html: '🪏 You need a shovel! Talk to Gunner.', action: null };
        else it = { html: `<kbd>E</kbd> 🪏 DIG! <small>(${R.digN}/${digHits()})</small>`, action: () => dig(R.found), dig: true };
      }
    }
    if (!it) {
      for (let i = 0; i < layout.length; i++) {
        if (G.bunkers[i].mode !== 'open') continue;
        const b = bunkerWorld(i);
        if (Math.hypot(b.x - fps.pos.x, b.z - fps.pos.z) < 2.8) {
          const t = layout[i].type;
          it = { html: `<kbd>E</kbd> ⬇ Go inside: ${t.emoji} ${esc(t.name)}`, action: () => enterBunker(i) };
          break;
        }
      }
    }
    if (!it && Math.hypot(G.trainBoard.x - fps.pos.x, G.trainBoard.z - fps.pos.z) < 4.2) it = { html: '<kbd>E</kbd> 🚂 Ride back to the Snowy Village', action: () => board('village') };
    R.prompt = it;
    // 揮鏟（掘緊 = 掘；其他 = 雪花）
    if ((pressed.has('Swing') || touch.swing) && !ctx.locked) {
      if (it?.dig) it.action();
      else if (R.detOn && d.shovel) { R.detOn = false; play('kdhSwing'); } // 拎住 📡 撳揮 = 換返 🪏
      else if (d.shovel && !R.detOn && tools.swing()) {
        play('kdhSwing');
        view.getWorldDirection(_f);
        const x = fps.pos.x + _f.x * 1.6, z = fps.pos.z + _f.z * 1.6;
        fx.burst(x, G.groundAt(x, z) + 0.2, z, { n: 12, color: [1.6, 1.7, 1.9], speed: 3, up: 4, life: 0.6, floor: G.groundAt(x, z) });
      }
    }
    R.digCd -= dt;
    // 💥 爆炸
    if (R.blastT > 0 && (R.blastT -= dt) <= 0) {
      const i = R.blastI;
      const b = bunkerWorld(i);
      G.blast(i);
      G.hatch(i, 'crater');
      G.mound(-1, 0);
      play('kdhBoom');
      R.shake = 2.2;
      for (const [c, n, sp] of [[[2.8, 1.4, 0.3], 120, 14], [[2.8, 2.6, 2.0], 60, 18], [[0.6, 0.55, 0.6], 80, 8], [[1.6, 1.7, 1.9], 90, 12]]) ctx.fx.burst(b.x, b.y + 2, b.z, { n, color: c, speed: sp, up: 12, life: 1.8, floor: b.y });
      const s = R.lastSummary || { cores: 0, chips: 0, name: '', emoji: '💥' };
      later(0.5, () => {
        play('kdhBounty');
        ctx.banner('💥 BUNKER DESTROYED!', `${s.emoji} ${s.name} • +${s.cores} ⚡ • +${s.chips} 💾 • 🎯 ${huntSave().bounty} Bounty`, { color: '#ffd36b', glow: 'rgba(255,120,40,.95)', time: 4.2, shake: true });
      });
      const left = HUNT_BUNKERS - huntSave().raided.length;
      later(4.8, () => ctx.toast(left ? `📡 ${left} bunkers left this round! Find the next one!` : `🏆 You blew up ALL ${HUNT_BUNKERS} bunkers! New ones come in ${fmtT((epochNow() + 1) * PERIOD() - Date.now())}`, 4.5));
    }
    // HUD
    const nextMs = (epochNow() + 1) * PERIOD() - Date.now();
    H.timer.innerHTML = `🔄 Bunkers reset in <b>${fmtT(nextMs)}</b> <span>•</span> 💥 <b>${HUNT_BUNKERS - d.raided.length}</b>/${HUNT_BUNKERS} left`;
    ctx.setPlace("🌲 Bunker Grounds • Krampus' Dimension");
    G.update(dt, time, view.position);
    return null;
  }

  // ---------- 每格：💥 Bunker ----------
  function bunkerFrame(dt, time, input, pressed) {
    const pr = progOf(R.bunkerI);
    const ko = R.koT >= 0;
    if (!ko) move(dt, input, (x, z, r) => map.near(x, z, r), null);
    // 唔好行入冰怪身入面（推返出嚟）
    for (const f of F.list) {
      if (f.dead) continue;
      const dx = fps.pos.x - f.x, dz = fps.pos.z - f.z;
      const d = Math.hypot(dx, dz);
      const min = f.rad + 0.45;
      if (d < min && d > 1e-4) {
        fps.pos.x = f.x + (dx / d) * min;
        fps.pos.z = f.z + (dz / d) * min;
      }
    }
    P.x = fps.pos.x; P.y = fps.pos.y; P.z = fps.pos.z; P.vx = fps.vel.x; P.vz = fps.vel.z;
    if ((pressed.has('Digit1') || touch.tool === 'detector') && !ctx.locked) ctx.toast('📡 No signal down here! Use your 🪏 shovel.', 2.2);
    // 🔨🏏🧤 2 = 🪏、3–6 = Hit Gears（有先用到）
    if (!ctx.locked && !ko) {
      if (pressed.has('Digit2') || touch.tool === 'shovel') { tools.equip('shovel'); R.bunkerGear = null; }
      DIM_HIT_GEARS.forEach((g, i) => {
        if (!pressed.has(`Digit${i + 3}`) && touch.tool !== g) return;
        const w = WILD_WEAPONS[hitGearWeaponId(g)];
        if (!ownsGear(state, g)) { ctx.toast(g === 'plasmaHammer' ? "🔨 Buy the Plasma Hammer in 🔫 Gunner's Shop!" : `${w.emoji} Make the ${w.name} at the 🔨 Sacrifice Anvil in the ❄️ Ice Forge!`, 3); return; }
        if (tools.held !== g) {
          tools.equip(g);
          R.bunkerGear = g;
          play('kdhSwing');
          ctx.toast(`${w.emoji} ${w.name}: ${{ plasmaHammer: 'SMASH everything around you!', frostBat: 'hits FREEZE monsters!', runeBat: 'hits make monsters DIZZY!', frostGlove: 'punch monsters FAR away!' }[g]}`, 2.2);
        }
      });
    }
    if ((pressed.has('Swing') || pressed.has('KeyF') || touch.swing) && !ctx.locked && !ko) swingBunker();
    map.update(dt, time);
    // 👑 入 Boss 房
    const inBoss = Math.hypot(fps.pos.x - map.boss.x, fps.pos.z - map.boss.z) < map.boss.r && Math.abs(fps.pos.x - map.boss.x) < map.boss.r && Math.abs(fps.pos.z - map.boss.z) < map.boss.r;
    if (inBoss && !R.inBoss && F.boss && !F.boss.dead && !F.boss.awake) {
      F.wake();
      play('kdhRoar');
      R.shake = 0.8;
      ctx.banner(`👑 ${F.boss.name.toUpperCase()}`, 'Hit it with your shovel! Watch the RED circles!', { color: '#ff9a9a', glow: 'rgba(255,40,60,.95)', time: 2.8, shake: true });
    }
    R.inBoss = inBoss;
    // 怪
    const evs = ko ? [] : F.update(dt, time, P, (x, z, r) => map.near(x, z, r));
    for (const e of evs) {
      if (e.type === 'hurt' && R.invuln <= 0 && R.koT < 0 && !ctx.god) {
        R.hp -= e.dmg;
        R.invuln = 0.55;
        R.hurtT = 0;
        R.hurtFlash = 1;
        R.shake = Math.max(R.shake, e.big ? 0.9 : 0.45);
        play('kdhHurt');
        const l = Math.hypot(e.kx, e.kz) || 1;
        fps.vel.x += (e.kx / l) * (e.big ? 12 : 6);
        fps.vel.z += (e.kz / l) * (e.big ? 12 : 6);
        if (e.big) { fps.vel.y = 5; fps.onGround = false; }
        pop(fps.pos.x, fps.pos.y + 2.2, fps.pos.z, `-${e.dmg} ❤️`, 'hurt');
        if (R.hp <= 0) {
          R.hp = 0;
          R.koT = 1.4;
          play('kdhKO');
          ctx.banner('😵 KNOCKED OUT!', 'Back to the surface...', { color: '#ffb3c0', glow: 'rgba(255,60,90,.85)', time: 1.6, shake: true });
        }
      } else if (e.type === 'minionDead') {
        pr.minionsDead++;
        reward(e.x, 1, e.z, ri(MINION.cores), 0);
      } else if (e.type === 'enrage') {
        ctx.banner(`😡 ${F.boss.name.toUpperCase()} IS ANGRY!`, 'Faster attacks! It called for help!', { color: '#ff7a7a', glow: 'rgba(255,40,40,.95)', time: 2.4, shake: true });
        R.shake = 0.9;
      } else if (e.type === 'summon') {
        const mins = THEME_MINIONS[map.type.theme] || ['iceSkeleton'];
        for (let k = 0; k < 2; k++) {
          const a = Math.random() * PI * 2;
          const m = F.spawnMinion(ICE_MONSTERS[mins[k % mins.length]], map.boss.x + Math.cos(a) * 5, map.boss.z + Math.sin(a) * 5);
          m.awake = true;
          m.state = 'chase';
          ctx.fx.burst(m.x, 1, m.z, { n: 30, color: [1.3, 2.0, 2.8], speed: 5, up: 5, life: 0.8 });
        }
      } else if (e.type === 'slam') {
        R.shake = Math.max(R.shake, 0.7);
      } else if (e.type === 'bossDead') {
        pr.bossDead = true;
        pr.card = 'dropped';
        pr.cardPos = { x: e.x, z: e.z };
        const d = huntSave();
        const got = addBountyPoints(state, BOUNTY_PER_BOSS); // 🎯 到 100 自動送 Experiment（gunnerShop.js）
        d.bossesBeaten++;
        save();
        if (got.reward) later(3.8, () => { play('kdhBigLoot'); ctx.banner('🧪 BOUNTY REWARD!', `${got.reward} joined you! (Eternal) • it is in your pets`, { color: '#b3ffcf', glow: 'rgba(60,255,140,.95)', time: 4.5, shake: true }); });
        R.shake = 1.6;
        reward(e.x, 2.5, e.z, ri(BOSS_CORES), 0);
        play('kdhBounty');
        ctx.banner(`🎯 +${BOUNTY_PER_BOSS} BOUNTY POINT!`, `${map.type.bossName} shattered! 💳 Grab the KEYCARD!`, { color: '#ffe066', glow: 'rgba(255,200,40,.95)', time: 3.4, shake: true });
      }
    }
    // 😵 暈低
    if (R.koT >= 0) {
      R.koT -= dt;
      if (R.koT < 0 && !R.koDone) {
        R.koDone = true;
        exitBunker('ko');
        later(1, () => (R.koDone = false));
      }
    }
    // 💳 卡
    card.visible = pr.card === 'dropped';
    if (card.visible) {
      card.position.set(pr.cardPos.x, 1.1 + Math.sin(time * 3) * 0.15, pr.cardPos.z);
      card.rotation.set(0.3, time * 2.5, 0);
      if (Math.hypot(fps.pos.x - pr.cardPos.x, fps.pos.z - pr.cardPos.z) < 1.8) {
        pr.card = 'have';
        map.vaultDoor.unlocked = true;
        play('kdhKeycard');
        fx.burst(pr.cardPos.x, 1.1, pr.cardPos.z, { n: 40, color: [0.5, 2.4, 2.8], speed: 5, up: 4, life: 0.8 });
        ctx.banner('💳 KEYCARD!', 'Follow the arrow to the SECRET VAULT! ➜', { color: '#9ff3ff', glow: 'rgba(60,220,255,.9)', time: 2.8 });
      }
    }
    // 互動
    let it = null;
    const rd = map.vaultDoor.reader;
    if (!pr.vault && Math.hypot(fps.pos.x - rd.x, fps.pos.z - rd.z) < 3.4) {
      it = pr.card === 'have'
        ? { html: '<kbd>E</kbd> 💳 Swipe the keycard', action: () => {
          pr.vault = true;
          map.vaultDoor.open();
          play('kdhVault');
          R.shake = 0.5;
          ctx.banner('🔐 VAULT OPEN!', 'The BIG LOOT is inside! 💰', { color: '#ffe066', glow: 'rgba(255,200,40,.95)', time: 2.4 });
        } }
        : { html: pr.bossDead ? '💳 Pick up the keycard first!' : `🔒 Locked • Beat 👑 ${esc(map.type.bossName)} for the keycard`, action: null };
    }
    if (Math.hypot(fps.pos.x - map.ladder.x, fps.pos.z - map.ladder.z) < 2.2) {
      it = R.alarmT > 0
        ? { html: '<kbd>E</kbd> 🪜 CLIMB OUT! 🏃', action: () => { R.alarmT = -1; exitBunker('escape'); } }
        : { html: '<kbd>E</kbd> 🪜 Climb out (leave the bunker)', action: () => exitBunker('leave') };
    }
    R.prompt = it;
    // 💰 寶庫大獎
    if (pr.vault && !pr.pile && Math.hypot(fps.pos.x - map.pile.x, fps.pos.z - map.pile.z) < 5) {
      pr.pile = true;
      map.pile.take();
      const [c, h] = reward(map.pile.x, 1.2, map.pile.z, ri(VAULT_LOOT.cores), ri(VAULT_LOOT.chips), false);
      pop(map.pile.x, 2.6, map.pile.z, `💰 +${c} ⚡  +${h} 💾`, 'big');
      ctx.fx.burst(map.pile.x, 1, map.pile.z, { n: 140, color: [2.8, 2.2, 0.5], speed: 9, up: 9, life: 1.4 });
      play('kdhBigLoot');
      R.shake = 0.6;
      ctx.banner('💰 BIG LOOT!', 'Now SMASH the secret panel! 💻🪏', { color: '#ffe066', glow: 'rgba(255,200,40,.95)', time: 2.8, shake: true });
    }
    // ⚠️ 自爆倒數
    if (R.alarmT > 0) {
      R.alarmT -= dt;
      R.sirenT -= dt;
      if (R.sirenT <= 0) {
        R.sirenT = 1;
        play('kdhAlarm');
      }
      if (Math.random() < dt * 1.4) {
        R.shake = Math.max(R.shake, 0.35);
        const a = Math.random() * PI * 2;
        ctx.fx.burst(fps.pos.x + Math.cos(a) * 6, 5, fps.pos.z + Math.sin(a) * 6, { n: 16, color: [2.8, 1.6, 0.4], speed: 3, up: 1, life: 0.9 });
      }
      lights.fountainLight.color.setHex(0xff2020);
      lights.fountainLight.position.set(fps.pos.x, 5, fps.pos.z - 4);
      lights.fountainLight.intensity = 14 * (0.5 + 0.5 * Math.sin(time * 9));
      H.alarmT.textContent = fmtT(R.alarmT * 1000);
      if (R.alarmT <= 0) {
        R.alarmT = -1;
        ctx.banner('💥 BOOM!', 'You got blasted out! (The bunker still blew up!)', { color: '#ffd36b', glow: 'rgba(255,120,40,.95)', time: 2.4, shake: true });
        exitBunker('escape');
      }
    } else {
      lights.fountainLight.intensity = F.boss && !F.boss.dead ? 10 : 4;
    }
    H.alarm.classList.toggle('on', R.alarmT > 0);
    hud.classList.toggle('alarm', R.alarmT > 0);
    // 🧭 箭咀：Boss 死咗之後跟住條路（卡 → 讀卡機 → 寶庫 → 面板 → 梯）
    let target = null;
    if (R.alarmT > 0) target = map.ladder;
    else if (pr.card === 'dropped') target = pr.cardPos;
    else if (pr.card === 'have' && !pr.vault) target = rd;
    else if (pr.vault && !pr.pile) target = map.pile;
    else if (pr.pile && !pr.panel) target = map.panel.front;
    arrow.visible = !!target;
    beacon.visible = !!target && !(R.alarmT > 0);
    if (target) {
      const step = map.nextStep(fps.pos.x, fps.pos.z, target.x, target.z);
      view.getWorldDirection(_f);
      _f.y = 0;
      _f.normalize();
      arrow.position.set(view.position.x + _f.x * 1.3, view.position.y - 0.42, view.position.z + _f.z * 1.3);
      arrow.lookAt(step.x, arrow.position.y, step.z);
      arrow.scale.setScalar(1 + Math.sin(time * 6) * 0.08);
      beacon.position.set(target.x, 6, target.z);
      beacon.material.opacity = 0.14 + Math.sin(time * 4) * 0.05;
    }
    // ❤️ 回血
    R.invuln = Math.max(0, R.invuln - dt);
    R.hurtT += dt;
    if (R.hurtT > 4 && R.hp < PLAYER_HP && R.koT < 0) R.hp = Math.min(PLAYER_HP, R.hp + PLAYER_REGEN * dt);
    // HUD
    H.hpFill.style.width = `${(R.hp / PLAYER_HP) * 100}%`;
    H.hp.classList.toggle('low', R.hp < PLAYER_HP * 0.3);
    H.hpN.textContent = Math.ceil(R.hp);
    const b = F.boss;
    H.boss.hidden = !(b && b.awake && !b.dead) && !(b && b.dead && R.bossLagK > 0.01);
    if (b) {
      const k = b.hp / b.max;
      R.bossLagK = R.bossLagK == null ? k : R.bossLagK + (k - R.bossLagK) * Math.min(1, dt * 2.5);
      H.bossName.textContent = `👑 ${b.name}${b.enraged ? ' 😡' : ''}`;
      H.bossFill.style.width = `${k * 100}%`;
      H.bossLag.style.width = `${R.bossLagK * 100}%`;
    }
    const lootLeft = map.loot.filter((o) => !o.broken).length;
    const step = (done, text) => `<div class="${done ? 'done' : ''}">${done ? '✅' : '⬜'} ${text}</div>`;
    const objHtml = `<div class="h">${map.type.emoji} ${esc(map.type.name)}</div>${step(lootLeft === 0, `🪏 Smash loot (${map.loot.length - lootLeft}/${map.loot.length})`)}${step(pr.bossDead, `👑 Beat ${esc(map.type.bossName)}`)}${step(pr.card === 'have' || pr.vault, '💳 Get the keycard')}${step(pr.vault, '🔐 Open the vault')}${step(pr.panel, '💻 Smash the secret panel')}${step(false, R.alarmT > 0 ? '🏃 <b>ESCAPE!</b>' : '🪜 Get out!')}`;
    if (objHtml !== R.objHtml) { R.objHtml = objHtml; H.obj.innerHTML = objHtml; }
    ctx.setPlace(`💥 ${map.type.name} • Bunker`);
    return null;
  }

  // ---------- 行路 + 鏡頭（森林 / Bunker）----------
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');
  function move(dt, input, near, groundAt) {
    const ev = fps.update(dt, input, near, { speedMul: 1, groundAt });
    for (const e of ev) {
      if (e === 'step' && performance.now() - R.lastStep > 180) {
        R.lastStep = performance.now();
        play('kdStep');
      } else if (e === 'jump') play('kdJump');
    }
  }
  function camera(dt) {
    view.position.set(fps.pos.x, fps.pos.y + fps.eyeY, fps.pos.z);
    view.quaternion.copy(mainCamera.quaternion);
    const hs = Math.hypot(fps.vel.x, fps.vel.z);
    if (fps.onGround && hs > 0.5) {
      view.position.y += Math.sin(fps.bob * 2) * 0.04 * Math.min(1, hs / 6);
      _e.setFromQuaternion(mainCamera.quaternion, 'YXZ');
      view.position.x += Math.cos(fps.bob) * 0.025 * Math.min(1, hs / 6) * Math.cos(_e.y);
    }
    if (R.kick > 0) {
      view.rotateX(-R.kick);
      R.kick = Math.max(0, R.kick - dt * 0.4);
    }
    if (R.shake > 0) {
      view.position.x += (Math.random() - 0.5) * R.shake * 0.3;
      view.position.y += (Math.random() - 0.5) * R.shake * 0.3;
      view.rotateZ((Math.random() - 0.5) * R.shake * 0.02);
    }
    const fovT = 80 * (fps.sprinting ? 1.1 : 1);
    view.fov += (fovT - view.fov) * Math.min(1, dt * 8);
    view.updateProjectionMatrix();
  }

  // ---------- 對外 ----------
  function update(dt, time, input, pressed, keys) {
    for (let i = timers.length - 1; i >= 0; i--) {
      if ((timers[i].t -= dt) <= 0) {
        const fn = timers[i].fn;
        timers.splice(i, 1);
        fn();
      }
    }
    R.shake = Math.max(0, R.shake - dt * 2.4);
    const where = R.where;
    if (where === 'train') {
      setOutdoor(time);
      view.far = 260;
      view.updateProjectionMatrix();
      trainFrame(dt, time, keys, pressed);
      ctx.sky.position.copy(view.position);
      ctx.snow.update(time, view.position.x, view.position.y - 2, view.position.z);
    } else if (where === 'grounds') {
      setOutdoor(time);
      groundsFrame(dt, time, input, pressed);
      camera(dt);
      ctx.sky.position.copy(view.position);
      ctx.snow.update(time, view.position.x, fps.pos.y, view.position.z);
    } else if (where === 'bunker' && map) {
      bunkerFrame(dt, time, input, pressed);
      camera(dt);
    }
    tools.tier(state.krampusDim?.detectorLv, state.krampusDim?.shovelLv); // 🛡️ Issue #41：升級咗嘅樣
    tools.update(dt, time, Math.min(1, Math.hypot(fps.vel.x, fps.vel.z) / 6));
    fx.update(dt);
    updateFlyers(dt);
    updatePops(dt);
    // HUD 顯示邊啲
    const d = huntSave();
    hud.hidden = !R.where;
    hud.dataset.where = R.where || '';
    H.timer.hidden = R.where !== 'grounds';
    H.ride.hidden = R.where !== 'train';
    H.hp.hidden = R.where !== 'bunker';
    H.obj.hidden = R.where !== 'bunker';
    if (R.where !== 'bunker') H.boss.hidden = true;
    if (R.where !== 'grounds') H.det.hidden = true;
    H.btns.hidden = !mobile() || !(R.where === 'grounds' || R.where === 'bunker');
    H.btnDet.hidden = true; // 📡 而家用工具欄（1 / 2）
    const showTools = (R.where === 'grounds' || R.where === 'bunker') && (d.detector || d.shovel);
    H.tools.hidden = !showTools;
    if (showTools) {
      const held = tools.held;
      H.toolDet.hidden = !d.detector;
      H.toolShovel.hidden = !d.shovel;
      H.toolDet.classList.toggle('on', held === 'detector');
      H.toolShovel.classList.toggle('on', held === 'shovel');
      H.toolDet.classList.toggle('locked', R.where === 'bunker');
      H.toolShovel.classList.toggle('dig', R.where === 'grounds' && R.found >= 0 && held === 'detector');
      for (const [g, el] of H.toolGears) {
        el.hidden = R.where !== 'bunker' || !ownsGear(state, g);
        el.classList.toggle('on', held === g);
      }
    }
    const swingIcon = DIM_HIT_GEARS.includes(tools.held) ? WILD_WEAPONS[hitGearWeaponId(tools.held)].emoji : '🪏';
    const swingHtml = R.prompt?.dig ? '🪏<small>DIG!</small>' : `${swingIcon}<small>SWING</small>`;
    if (H.btnSwing.innerHTML !== swingHtml) H.btnSwing.innerHTML = swingHtml;
    H.rideBtns.hidden = !mobile() || R.where !== 'train';
    R.hurtFlash = Math.max(0, R.hurtFlash - dt * 2.2);
    H.hurt.style.opacity = String(Math.max(R.hurtFlash * 0.8, R.where === 'bunker' && R.hp < PLAYER_HP * 0.3 ? 0.35 + 0.15 * Math.sin(time * 6) : 0));
    drawStats();
    for (const k of Object.keys(touch)) if (k !== 'duckHeld') touch[k] = k === 'tool' ? null : false;
  }

  // 🎬 Gunner 短片
  function cutscene(onDone) {
    cine ||= createGunnerScene({ scene, view, hudRoot: ctx.hudRoot, play, gunner: ctx.gunner });
    // ⚡ 森林喺短片嗰陣起（遲啲上車唔使等）
    setTimeout(() => ensureGrounds(), 400);
    cine.start(onDone);
  }

  // 出 Dimension
  function stop() {
    if (map) {
      if (R.alarmT > 0) {
        // 走緊佬就出咗去：都當炸咗
        const d = huntSave();
        if (!d.raided.includes(R.bunkerI)) d.raided.push(R.bunkerI);
        d.dug = d.dug.filter((x) => x !== R.bunkerI);
        d.bunkersRaided++;
        save();
      }
      leaveBunkerQuiet();
    }
    ride?.stop();
    if (G) G.group.visible = false;
    tools.hide();
    R.where = null;
    R.busy = false;
    R.alarmT = -1;
    R.blastT = -1;
    R.prompt = null;
    timers.length = 0;
    hud.hidden = true;
    view.far = 420;
    view.updateProjectionMatrix();
    G?.marker(-1, 0);
    for (const f of flyers) { f.on = false; f.m.visible = false; }
  }

  // ---------- 測試 / 控制面板 ----------
  function goGrounds() {
    ensureGrounds();
    refreshLayout();
    if (map) leaveBunkerQuiet();
    ride?.stop();
    G.group.visible = true;
    ctx.setWhere('grounds');
    R.where = 'grounds';
    fps.place(G.station.x, G.station.y, G.station.z);
    ctx.face(-0.4);
  }
  function nearest() {
    if (R.where !== 'grounds') goGrounds();
    let best = -1, bd = 1e9;
    for (let i = 0; i < layout.length; i++) {
      if (G.bunkers[i].mode === 'crater') continue;
      const b = bunkerWorld(i);
      const dd = Math.hypot(b.x - fps.pos.x, b.z - fps.pos.z);
      if (dd < bd) { bd = dd; best = i; }
    }
    if (best < 0) return -1;
    const b = bunkerWorld(best);
    fps.place(b.x + 2, G.groundAt(b.x + 2, b.z), b.z);
    ctx.face(PI / 2);
    return best;
  }
  function resetNow() {
    const d = huntSave();
    d.huntSalt++;
    d.raided = [];
    d.dug = [];
    save();
    if (G) refreshLayout(true);
  }

  return {
    board, update, stop, cutscene,
    get where() { return R.where; },
    get prompt() { return R.prompt; },
    get cine() { return !!cine?.active; },
    cineUpdate: (dt, time, pressed) => cine?.update(dt, time, pressed),
    get busyAnim() { return R.blastT > 0; },
    goGrounds, nearest, resetNow,
    debug: {
      get R() { return R; }, get G() { return G; }, get map() { return map; }, get F() { return F; }, get ride() { return ride; }, get layout() { return layout; },
      grounds: goGrounds, nearest, resetNow,
      board: (dir = 'grounds') => board(dir),
      finishRide() { if (ride && R.where === 'train') ride.skip(); },
      found() { const i = nearest(); if (i >= 0) { R.found = i; R.detOn = true; } return i; },
      dig() { if (R.found < 0) this.found(); for (let k = 0, n = digHits(); k < n; k++) { R.digCd = 0; dig(R.found); } },
      enter(i) { const k = i ?? layout.findIndex((_, j) => G.bunkers[j].mode === 'open'); if (k >= 0) enterBunker(k); return k; },
      killBoss() { if (F?.boss && !F.boss.dead) { F.wake(); F.damage(F.list.find((f) => f.boss), 99999, fps.pos.x, fps.pos.z); } },
      tpBoss() { if (map) { fps.place(map.boss.x, 0, map.boss.z + 6); ctx.face(0); } },
      card() { const pr = progOf(R.bunkerI); if (pr.card === 'dropped') { fps.place(pr.cardPos.x, 0, pr.cardPos.z + 1); } },
      reader() { if (map) { const r = map.vaultDoor.reader; fps.place(r.x, 0, r.z); } },
      vault() { if (map) { fps.place(map.pile.x, 0, map.pile.z + 3); } },
      panel() { if (map) { fps.place(map.panel.front.x, 0, map.panel.front.z); const pn = map.panel; ctx.face(Math.atan2(-(pn.x - pn.front.x), -(pn.z - pn.front.z))); } },
      smash() { if (map && !map.panel.dead) { map.vaultDoor.open(); progOf(R.bunkerI).vault = true; map.panel.hp = 0; panelSmashed(); } },
      ladder() { if (map) { fps.place(map.ladder.x, 0, map.ladder.z - 1.5); } },
      escape() { if (map) exitBunker('escape'); },
      hp(n) { R.hp = n; },
      loot() { if (map) return map.loot.length; },
    },
  };
}
