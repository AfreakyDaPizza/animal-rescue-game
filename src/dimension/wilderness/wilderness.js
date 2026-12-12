// 🌲 THE WILDERNESS 主控（Issue #38 第 4 階段）：村閘 → 🎬 行入黑森林動畫 → 🧔 Mr Survivo → 👾 打冰怪（🪏 🏏 🔨）→ 🎁 跌嘢
//   → 🔥 Fire Summoner Ore → 🗿 中間雕像 / 祭壇召喚 👑 Boss（😈 Krampus 最常見）→ 🏆 大獎 + 🔥 Fire Ore（Gear）
// dimension.js 叫呢度；唔 import dimension.js。數值喺 src/data/wilderness.js；API 見 src/dimension/API.md「第 4 階段」。
//
// const wild = createWilderness(ctx)
//   ctx = { scene, view, mainCamera, controls, play, hudRoot, isMobile, renderer, compileTarget, fps, face, fx, snow, sky, lights,
//           banner, toast, fade(fn, label), setWhere(w), setPlace(t), backToVillage(), talk(npc, lines, onDone), talking, locked, god }
//   wild.enter()                                   // 由村閘行入去（黑幕 → 入場動畫）
//   wild.update(dt, time, input, pressed, keys)    // S.where === 'wild' 先叫
//   wild.prompt（{ html, action }）、wild.npc（Mr Survivo：dimension.js 嘅對話泡泡用）、wild.cine（入場動畫播緊）、wild.fighting
//   wild.stop()                                    // 出 Dimension：收晒（打緊 Boss = 退返礦石）
//   wild.debug（game.dim.w）

import * as THREE from 'three';
import './wild.css';
import { state, save } from '../../state.js';
import { addSounds } from '../../sound.js';
import { touchInput } from '../../player.js';
import { buildWildMap } from './wildMap.js';
import { createWildFoes } from './wildFoes.js';
import { buildSurvivo, buildBatModel, buildShovelModel, buildOreModel } from './wildModels.js';
import { buildPlasmaHammerModel } from '../bunkerHunt/rewardModels.js';
import { buildHitGearModel } from '../hitGearModels.js';
import { gunnerSave, coreMult, chipMult, grantBountyReward, giveExperiment102Egg } from '../../data/gunnerShop.js';
import { addCanes, addPetals } from '../../winterCurrency.js';
import { WILD_BACK } from '../shape.js';
import {
  WILD_PLAYER_HP, WILD_REGEN, WILD_WEAPONS, WILD_MONSTERS, WILD_MAX_MONSTERS, WILD_MAX_MONSTERS_PHONE, WILD_SPAWN_NEAR, WILD_RESPAWN, WILD_DROPS, WILD_ORE_RING_BONUS,
  WILD_ALTAR_COST, WILD_BOSSES, WILD_BOSS_ORDER, WILD_FIRE_ORE_GEAR, WILD_ROYAL_CHEST, WILD_EGG_102,
} from '../../data/wilderness.js';

addSounds({
  kdwWind: (t, { noise }) => { noise(t, 3.5, { vol: 0.22, freq: 420, type: 'bandpass', q: 0.4 }); noise(t + 1.2, 2.5, { vol: 0.15, freq: 700, type: 'bandpass', q: 0.6 }); },
  kdwHowl: (t, { tone }) => { tone(330, t, 1.6, { type: 'sine', vol: 0.07, slide: 1.5 }); tone(495, t + 0.6, 1.3, { type: 'sine', vol: 0.05, slide: 0.66 }); },
  kdwTitle: (t, { tone, arp, noise }) => {
    noise(t, 1.2, { vol: 0.25, freq: 250, type: 'lowpass' });
    tone(73, t, 1.6, { type: 'sawtooth', vol: 0.1, slide: 1.0 });
    arp(t + 0.3, [392, 466, 587, 784], 0.12, { type: 'triangle', vol: 0.12 });
  },
  kdwSwing: (t, { noise }) => noise(t, 0.16, { vol: 0.14, freq: 1500, type: 'bandpass', q: 0.9 }),
  kdwBonk: (t, { noise, tone }) => { noise(t, 0.12, { vol: 0.3, freq: 1200, type: 'bandpass' }); tone(420, t, 0.12, { type: 'square', vol: 0.06, slide: 0.6 }); },
  kdwHammer: (t, { noise, tone }) => {
    noise(t, 0.5, { vol: 0.5, freq: 260, type: 'lowpass' });
    tone(60, t, 0.45, { type: 'sine', vol: 0.32, slide: 0.5 });
    tone(880, t, 0.3, { type: 'sawtooth', vol: 0.05, slide: 0.4 });
  },
  kdwPick: (t, { tone }) => tone(1500 + Math.random() * 500, t, 0.06, { type: 'triangle', vol: 0.05 }),
  kdwOre: (t, { arp, tone }) => { arp(t, [523, 784, 1046, 1568, 2093], 0.06, { type: 'triangle', vol: 0.13 }); tone(130, t, 0.6, { type: 'sawtooth', vol: 0.06, slide: 2 }); },
  kdwTick: (t, { tone }) => tone(1200, t, 0.04, { type: 'square', vol: 0.05 }),
  kdwThunder: (t, { noise, tone }) => { noise(t, 1.8, { vol: 0.65, freq: 300, type: 'lowpass' }); noise(t, 0.2, { vol: 0.5, freq: 3000, type: 'highpass' }); tone(38, t, 1.4, { type: 'sine', vol: 0.35, slide: 0.6 }); },
  kdwVictory: (t, { arp }) => {
    arp(t, [523, 659, 784, 1046, 784, 1046, 1318, 1568], 0.1, { type: 'square', vol: 0.08 });
    arp(t + 0.9, [1046, 1318, 1568, 2093, 2637], 0.08, { type: 'triangle', vol: 0.12 });
  },
  kdwHurt: (t, { tone, noise }) => { noise(t, 0.2, { vol: 0.25, freq: 600, type: 'lowpass' }); tone(220, t, 0.2, { type: 'sawtooth', vol: 0.07, slide: 0.6 }); },
  kdwKO: (t, { tone }) => { tone(440, t, 0.25, { type: 'triangle', vol: 0.1, slide: 0.7 }); tone(330, t + 0.25, 0.25, { type: 'triangle', vol: 0.1, slide: 0.7 }); tone(220, t + 0.5, 0.6, { type: 'triangle', vol: 0.1, slide: 0.6 }); },
  kdwItem: (t, { arp }) => arp(t, [659, 880, 1046, 1318, 1760], 0.06, { type: 'triangle', vol: 0.13 }),
});

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const ri = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// 4–6 = Sacrifice Anvil 嘅 Gear（背包有先用到；Issue #38 2026-12-12「more gears that fight or hit you can use it in krampus' dimenoions」）
const WEAPON_IDS = ['shovel', 'bat', 'hammer', 'frostBat', 'runeBat', 'frostGlove'];
const GEAR_WEAPONS = new Set(['frostBat', 'runeBat', 'frostGlove']);
const BAT_LIKE = new Set(['bat', 'frostBat', 'runeBat']);
// 打中顏色 + 細字
const HIT_STYLE = {
  frostBat: { c: [1.0, 2.4, 2.8], tag: '🧊 FROZEN!' },
  runeBat: { c: [1.6, 1.2, 2.8], tag: '💫 DIZZY!' },
  frostGlove: { c: [0.6, 2.8, 2.8], tag: '🧤 FLUNG!' },
};

// ---------- 存檔（dimension.js dimSave() 都會叫）----------
export function wildSave() {
  if (!state.krampusDim || typeof state.krampusDim !== 'object') state.krampusDim = {};
  const d = gunnerSave(state);
  d.survivoMet ??= false; // 同 Mr Survivo 傾咗偈未
  d.bat ??= false; // 🏏 Candy Cane Bat（Mr Survivo 送）
  d.fireOre ??= 0; // 🔥 Fire Summoner Ore（召喚 Boss 用）
  d.wildVisits ??= 0;
  d.wildKills ??= 0; // 打散咗幾多隻冰怪
  d.oreFound ??= 0;
  d.bossesSummoned ??= 0;
  if (!d.bossWins || typeof d.bossWins !== 'object') d.bossWins = {}; // { krampus: 2, … }
  d.wildWeapon ??= 'bat';
  return d;
}
const hasGear = (type) => (state.gears || []).some((g) => g.type === type);
const hasHammer = () => hasGear('plasmaHammer');

export function createWilderness(ctx) {
  const { scene, view, mainCamera, play, fps, lights } = ctx;
  const mobile = () => !!ctx.isMobile?.();
  let M = null; // 🗺️ 地圖（第一次去先起）
  let F = null; // 👾 怪
  let survivo = null;
  const R = {
    on: false, hp: WILD_PLAYER_HP, hurtT: 9, invuln: 0, shake: 0, kick: 0, koT: -1, intro: null, spawnT: 0, weapon: 'bat',
    swingT: -1, hitAt: -1, hitDone: true, cd: 0, prompt: null, fight: null, summon: null, hurtFlash: 0, lastStep: 0, reward: null, edgeToast: 0,
  };
  const P = { x: 0, y: 0, z: 0, vx: 0, vz: 0, ground: 0, safe: false };

  // ================= HUD =================
  const hud = document.createElement('div');
  hud.className = 'kdh kdw';
  hud.hidden = true;
  hud.innerHTML = `
    <div class="kdh-hurt"></div>
    <div class="kdw-flash"></div>
    <div class="kdh-stats glass kdw-stats"><span class="c">⚡ <b>0</b></span><span class="h">💾 <b>0</b></span><span class="k">🍭 <b>0</b></span><span class="p">🌸 <b>0</b></span><span class="o">🔥 <b>0</b></span></div>
    <div class="kdh-hp glass"><div class="lbl">❤️</div><div class="bar"><i></i></div><div class="n"></div></div>
    <div class="kdh-boss"><div class="name"></div><div class="bar"><i class="lag"></i><i class="fill"></i></div><div class="kdw-phase"></div></div>
    <div class="kdw-goal glass"></div>
    <div class="kdw-weapons"></div>
    <div class="kdh-pops"></div>
    <div class="kdw-title"><div class="bar top"></div><div class="bar bot"></div><div class="big"></div><div class="small"></div><div class="skip">E / tap = skip ⏭</div></div>
    <div class="kdw-reward glass" hidden><div class="h">🏆 BOSS DEFEATED!</div><div class="list"></div><button class="ok">✨ AWESOME!</button></div>
    <div class="kdh-btns kdw-btns"><button class="sw">🔄<small>GEAR</small></button><button class="swing">⚔️<small>SWING</small></button></div>`;
  ctx.hudRoot.appendChild(hud);
  const $ = (s) => hud.querySelector(s);
  const H = {
    stats: { c: $('.kdw-stats .c b'), h: $('.kdw-stats .h b'), k: $('.kdw-stats .k b'), p: $('.kdw-stats .p b'), o: $('.kdw-stats .o b') },
    hp: $('.kdh-hp'), hpFill: $('.kdh-hp i'), hpN: $('.kdh-hp .n'), boss: $('.kdh-boss'), bossName: $('.kdh-boss .name'), bossFill: $('.kdh-boss .fill'), bossLag: $('.kdh-boss .lag'),
    phase: $('.kdw-phase'), goal: $('.kdw-goal'), weapons: $('.kdw-weapons'), pops: $('.kdh-pops'), hurt: $('.kdh-hurt'), flash: $('.kdw-flash'),
    title: $('.kdw-title'), titleBig: $('.kdw-title .big'), titleSmall: $('.kdw-title .small'), reward: $('.kdw-reward'), rewardList: $('.kdw-reward .list'), rewardOk: $('.kdw-reward .ok'),
    btns: $('.kdw-btns'), btnSw: $('.kdw-btns .sw'), btnSwing: $('.kdw-btns .swing'),
  };
  const touch = { swing: false, sw: false };
  H.btnSwing.addEventListener('pointerdown', (e) => { e.preventDefault(); touch.swing = true; });
  H.btnSw.addEventListener('pointerdown', (e) => { e.preventDefault(); touch.sw = true; });
  H.rewardOk.addEventListener('click', () => closeReward());
  H.weapons.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-w]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    pickWeapon(b.dataset.w);
  });
  let shown = {};
  function drawStats() {
    const d = wildSave();
    const vals = { c: d.cores, h: d.chips, k: state.candyCanes || 0, p: state.snowyPetals || 0, o: d.fireOre };
    for (const [k, v] of Object.entries(vals)) {
      if (shown[k] === v) continue;
      const el = H.stats[k];
      if (shown[k] != null && v > shown[k]) {
        el.parentElement.classList.remove('bump');
        void el.offsetWidth;
        el.parentElement.classList.add('bump');
      }
      shown[k] = v;
      el.textContent = v.toLocaleString();
    }
  }
  // 彈出字
  const pops = [];
  function pop(x, y, z, text, cls = '') {
    let p = pops.find((q) => q.t <= 0);
    if (!p) {
      if (pops.length > 22) return;
      const el = document.createElement('div');
      el.className = 'kdh-pop';
      H.pops.appendChild(el);
      p = { el, t: 0 };
      pops.push(p);
    }
    p.el.className = `kdh-pop ${cls}`;
    p.el.textContent = text;
    p.t = cls === 'big' ? 1.6 : 1.0;
    p.T = p.t;
    p.p = new THREE.Vector3(x, y, z);
    p.dx = (Math.random() - 0.5) * 34;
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
      const k = 1 - p.t / p.T;
      p.el.style.transform = `translate(${(_pv.x * 0.5 + 0.5) * window.innerWidth + p.dx * k}px, ${(-_pv.y * 0.5 + 0.5) * window.innerHeight - k * 80}px) translate(-50%, -50%) scale(${k < 0.12 ? 0.5 + k * 5 : 1})`;
      p.el.style.opacity = String(Math.min(1, p.t * 3));
    }
  }
  let titleTimer = 0;
  function titleCard(big, small = '', time = 3, cls = '') {
    H.titleBig.textContent = big;
    H.titleSmall.textContent = small;
    H.title.className = `kdw-title on ${cls}`;
    clearTimeout(titleTimer);
    titleTimer = setTimeout(() => H.title.classList.remove('on'), time * 1000);
  }
  let flashK = 0;

  // ================= 第一身武器 =================
  const hand = new THREE.Group();
  hand.name = 'kdwHand';
  hand.visible = false;
  view.add(hand);
  const pivot = new THREE.Group();
  hand.add(pivot);
  const W3 = {};
  W3.shovel = buildShovelModel();
  W3.shovel.scale.setScalar(1);
  W3.bat = buildBatModel();
  W3.bat.scale.setScalar(0.8);
  const hammerInner = buildPlasmaHammerModel();
  W3.hammer = new THREE.Group();
  W3.hammer.add(hammerInner);
  hammerInner.scale.setScalar(0.85); // 🔨 2026-12-10 小朋友：「its very tiny」→ 大鎚（以前 0.5）
  hammerInner.position.y = 0.42; // 手揸住握把（模型握把喺 y ≈ -0.5）
  // 🏏🧤 Sacrifice Gear：用返 sacrificeGear.js 嘅手上模型
  for (const id of GEAR_WEAPONS) W3[id] = buildHitGearModel(id);
  for (const k of WEAPON_IDS) {
    W3[k].traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    W3[k].visible = false;
    pivot.add(W3[k]);
  }
  function owned(id) {
    const d = wildSave();
    if (id === 'shovel') return !!d.shovel;
    if (id === 'bat') return !!d.bat;
    if (GEAR_WEAPONS.has(id)) return hasGear(id);
    return hasHammer();
  }
  function drawWeapons() {
    const html = WEAPON_IDS.map((id, i) => {
      const w = WILD_WEAPONS[id];
      const have = owned(id);
      if (!have && GEAR_WEAPONS.has(id)) return ''; // 冇嘅 Sacrifice Gear 唔使佔位
      return `<button data-w="${id}" class="${R.weapon === id ? 'on' : ''} ${have ? '' : 'locked'}"><kbd>${i + 1}</kbd><span class="e">${have ? w.emoji : '🔒'}</span><small>${esc(w.name)}</small></button>`;
    }).join('');
    if (html !== R.wHtml) { R.wHtml = html; H.weapons.innerHTML = html; }
  }
  function pickWeapon(id, quiet = false) {
    if (!owned(id)) {
      if (!quiet) {
        if (GEAR_WEAPONS.has(id)) ctx.toast(`${WILD_WEAPONS[id].emoji} Make the ${WILD_WEAPONS[id].name} at the 🔨 Sacrifice Anvil in the ❄️ Ice Forge!`, 3.2);
        else if (id === 'hammer') ctx.toast("🔨 Buy the Plasma Hammer in 🔫 Gunner's Shop (in the village)!", 3.2);
        else if (id === 'bat') ctx.toast('🏏 Talk to 🧔 Mr Survivo at the camp to get the Candy Cane Bat!', 3);
        else ctx.toast('🪏 Talk to 🧔 Mr Survivo: he has a spare shovel!', 3);
      }
      return false;
    }
    if (R.weapon !== id) {
      R.weapon = id;
      wildSave().wildWeapon = id;
      R.swingT = -1;
      R.equipK = 0;
      if (!quiet) {
        play('kdwSwing');
        const w = WILD_WEAPONS[id];
        if (GEAR_WEAPONS.has(id)) ctx.toast(`${w.emoji} ${w.name}: ${id === 'frostGlove' ? 'punch monsters FAR away!' : id === 'frostBat' ? 'hits FREEZE monsters!' : 'hits make monsters DIZZY!'}`, 2.2);
      }
    }
    return true;
  }
  function anyWeapon() {
    return WEAPON_IDS.find((id) => owned(id)) || null;
  }

  // ================= ⚡💾🍭🌸🔥 飛埋嚟嘅跌落嘢 =================
  const flyGeo = {
    cores: new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10),
    chips: new THREE.BoxGeometry(0.3, 0.05, 0.22),
    canes: new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6),
    petals: new THREE.OctahedronGeometry(0.2, 0),
  };
  const flyMat = {
    cores: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.5, 0.35), toneMapped: false }),
    chips: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.8, 1.2), toneMapped: false }),
    canes: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.4, 0.45), toneMapped: false }),
    petals: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.2, 2.0), toneMapped: false }),
  };
  const flyers = [];
  function spawnFly(x, y, z, kind, n) {
    for (let k = 0; k < Math.min(n, 12); k++) {
      let f = flyers.find((q) => !q.on && q.kind === kind);
      if (!f) {
        if (flyers.length > 110) return;
        const m = kind === 'ore' ? buildOreModel() : new THREE.Mesh(flyGeo[kind], flyMat[kind]);
        scene.add(m);
        f = { m, kind, on: false };
        flyers.push(f);
      }
      f.on = true;
      f.t = 0;
      f.m.visible = true;
      f.m.position.set(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6);
      f.m.scale.setScalar(kind === 'ore' ? 1.6 : 1);
      const a = Math.random() * PI * 2;
      f.v = new THREE.Vector3(Math.cos(a) * 3, 5 + Math.random() * 4, Math.sin(a) * 3);
      f.delay = k * 0.04;
      f.hold = kind === 'ore' ? 0.9 : 0.4; // 🔥 礦石喺空中停耐啲（好睇）
    }
  }
  let pickCd = 0;
  function updateFlyers(dt) {
    pickCd -= dt;
    for (const f of flyers) {
      if (!f.on) continue;
      if ((f.delay -= dt) > 0) continue;
      f.t += dt;
      if (f.t < f.hold) {
        f.v.y -= (f.kind === 'ore' ? 9 : 14) * dt;
        f.v.multiplyScalar(f.kind === 'ore' ? 1 - dt * 2 : 1);
        f.m.position.addScaledVector(f.v, dt);
        if (f.kind === 'ore') {
          f.m.scale.setScalar(1.6 + Math.sin(f.t * 12) * 0.2);
          if (Math.random() < dt * 25) ctx.fx.burst(f.m.position.x, f.m.position.y, f.m.position.z, { n: 2, color: [2.8, 1.0, 0.2], speed: 1, up: 1, life: 0.4 });
        }
      } else {
        _pv.set(view.position.x, view.position.y - 0.5, view.position.z);
        const d = _pv.sub(f.m.position);
        const L = d.length();
        f.m.position.addScaledVector(d.normalize(), Math.min(L, dt * (10 + f.t * 30)));
        if (L < 0.5 || f.t > 2.5) {
          f.on = false;
          f.m.visible = false;
          if (pickCd <= 0) { play('kdwPick'); pickCd = 0.05; }
        }
      }
      f.m.rotation.x += dt * 8;
      f.m.rotation.y += dt * 6;
    }
  }
  // 俾嘢（回傳真正俾咗幾多 + 用咩 emoji）
  function give(kind, n) {
    const d = wildSave();
    if (kind === 'cores') { n = Math.max(1, Math.round(n * coreMult(state))); d.cores += n; return [n, '⚡', 'cores']; }
    if (kind === 'chips') { n = Math.max(1, Math.round(n * chipMult(state))); d.chips += n; return [n, '💾', 'chips']; }
    if (kind === 'canes') { addCanes(n); return [n, '🍭', 'canes']; }
    if (kind === 'petals') {
      const got = addPetals(n);
      if (got > 0) return [got, '🌸', 'petals'];
      addCanes(n * 12); // 🌸 今季攞滿咗 → 換 🍭
      return [n * 12, '🍭', 'canes'];
    }
    if (kind === 'ore') { d.fireOre += n; d.oreFound += n; return [n, '🔥', 'ore']; }
    return [0, '', kind];
  }
  function rollDrop(f) {
    const ring = f.entry.ring || 1;
    const list = WILD_DROPS.map((x) => ({ ...x, w: x.id === 'ore' ? (f.minion ? 0 : x.weight * WILD_ORE_RING_BONUS[ring - 1]) : x.weight }));
    const tot = list.reduce((a, b) => a + b.w, 0);
    let r = Math.random() * tot;
    let pick = list[0];
    for (const x of list) { if ((r -= x.w) <= 0) { pick = x; break; } }
    const mul = pick.id === 'ore' ? 1 : [1, 1.5, 2][ring - 1];
    return { id: pick.id, n: Math.max(1, Math.round(ri(pick.amount) * mul)) };
  }
  function dropFrom(f, x, y, z) {
    const { id, n } = rollDrop(f);
    const [got, emoji, kind] = give(id, n);
    save();
    if (!got) return;
    spawnFly(x, y, z, kind, kind === 'ore' ? 1 : Math.min(8, got));
    if (kind === 'ore') {
      play('kdwOre');
      pop(x, y + 1.2, z, '🔥 FIRE SUMMONER ORE!', 'big');
      const d = wildSave();
      ctx.fx.burst(x, y, z, { n: 60, color: [2.8, 1.0, 0.2], speed: 6, up: 7, life: 1.2 });
      if (d.oreFound === 1) later(0.8, () => ctx.banner('🔥 FIRE SUMMONER ORE!', `Your first one! Collect ${WILD_ALTAR_COST} and take them to the 🗿 statues in the middle`, { color: '#ffb35c', glow: 'rgba(255,120,30,.95)', time: 4, shake: true }));
      else if (d.fireOre === WILD_ALTAR_COST) later(0.8, () => ctx.banner(`🔥 ${WILD_ALTAR_COST} ORES!`, 'You can SUMMON A BOSS! Go to the 🗿 circle in the middle', { color: '#ffb35c', glow: 'rgba(255,120,30,.95)', time: 4, shake: true }));
    } else pop(x, y + 0.8, z, `+${got} ${emoji}`, 'loot');
  }

  // ================= 🌲 入去 =================
  function ensure() {
    if (M) return M;
    M = buildWildMap(scene, { mobile: mobile() });
    F = createWildFoes(scene, { play, fx: ctx.fx, map: M, pop });
    survivo = buildSurvivo();
    survivo.g.position.set(M.survivo.x, M.survivo.y, M.survivo.z);
    survivo.g.rotation.y = M.survivo.rotY;
    survivo.g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    M.group.add(survivo.g);
    npc.x = M.survivo.x;
    npc.z = M.survivo.z;
    npc.headY = M.survivo.y + 2.9;
    return M;
  }
  const npc = { id: 'survivo', name: '🧔 Mr Survivo', x: 0, z: 0, headY: 2.9 + 0, lines: [] };
  let warmed = false;
  function warm() {
    if (warmed || !ctx.renderer?.compileAsync) return;
    warmed = true;
    const was = M.group.visible;
    M.group.visible = true;
    M.sky.visible = true;
    view.updateMatrixWorld();
    const r = ctx.renderer;
    const before = r.getRenderTarget();
    r.setRenderTarget(ctx.compileTarget?.() || null);
    r.compileAsync(scene, view).catch(() => {});
    r.setRenderTarget(before);
    M.group.visible = was;
    M.sky.visible = was;
  }
  function enter() {
    if (R.busy) return;
    R.busy = true;
    play('kdwWind');
    ctx.fade(() => {
      R.busy = false;
      ensure();
      warm();
      const d = wildSave();
      d.wildVisits++;
      save();
      M.group.visible = true;
      M.sky.visible = true;
      ctx.sky.visible = false;
      ctx.setWhere('wild');
      R.on = true;
      R.hp = WILD_PLAYER_HP;
      R.koT = -1;
      R.weapon = owned(d.wildWeapon) ? d.wildWeapon : anyWeapon() || 'bat';
      saveLights();
      fillMonsters(true);
      startIntro(!d.survivoMet);
      // 🏏🧤 有 Sacrifice Gear：話俾佢知喺度用得
      const gears = WEAPON_IDS.map((id, i) => [id, i]).filter(([id]) => GEAR_WEAPONS.has(id) && owned(id));
      if (gears.length && d.survivoMet) later(5, () => ctx.toast(`${gears.map(([id]) => WILD_WEAPONS[id].emoji).join('')} Your hit gears work here! ${mobile() ? 'Tap them on the gear bar' : `Press ${gears.map(([, i]) => i + 1).join(' ')}`} to fight with them.`, 4));
    }, '🌲 Into the woods...');
  }
  // 🎬 入場動畫：鏡頭自己行入黑森林，霧慢慢散 → 大字「THE WILDERNESS」
  function startIntro(long) {
    const T = long ? 7.5 : 4.2;
    R.intro = { t: 0, T, long, titled: false, howl: false };
    hand.visible = false;
    document.body.classList.add('kdw-cine');
    H.title.classList.add('cine');
  }
  function introFrame(dt, time, pressed) {
    const I = R.intro;
    I.t += dt;
    const k = Math.min(1, I.t / I.T);
    const z0 = M.origin.z + 296, z1 = M.entry.z + 4;
    const e = smooth(0, 1, k);
    const z = z0 + (z1 - z0) * (I.long ? e : 0.35 + e * 0.65);
    const x = M.origin.x + Math.sin(z * 0.05) * 1.2;
    const y = M.groundAt(x, z) + 1.65 + Math.sin(I.t * 5.5) * 0.05 * (1 - e);
    view.position.set(x, y, z);
    // 望前面（-z）、頭少少左右望（緊張）
    const look = Math.sin(I.t * 0.9) * 0.25 * (1 - k) + (k > 0.85 ? 0 : 0);
    view.rotation.set(-0.02 + Math.sin(I.t * 0.7) * 0.03, look, 0, 'YXZ');
    view.fov = 70 + 8 * e;
    view.updateProjectionMatrix();
    // 霧：好濃 → 散
    const f = smooth(0.15, 0.95, k);
    scene.fog.near = 2 + 26 * f;
    scene.fog.far = 18 + ((mobile() ? 150 : 200) - 18) * f;
    lights.hemi.intensity = 0.35 + 0.9 * f;
    if (!I.howl && I.t > I.T * 0.25) { I.howl = true; play('kdwHowl'); }
    if (!I.titled && k > (I.long ? 0.55 : 0.4)) {
      I.titled = true;
      play('kdwTitle');
      titleCard('🌲 THE WILDERNESS', "Krampus' Dimension • Part 4", I.long ? 3.6 : 2.6, 'show');
    }
    if (pressed.has('KeyE') || pressed.has('Swing') || pressed.has('Space') || touch.swing) I.t = Math.max(I.t, I.T);
    if (I.t >= I.T) endIntro();
  }
  // 第一次：望住 Mr Survivo；之後：望住北面（召喚圈）
  function faceSurvivoOrNorth() {
    if (!wildSave().survivoMet) ctx.face(Math.atan2(-(npc.x - fps.pos.x), -(npc.z - fps.pos.z)));
    else ctx.face(0);
  }
  function endIntro() {
    const I = R.intro;
    R.intro = null;
    document.body.classList.remove('kdw-cine');
    H.title.classList.remove('cine');
    if (!I.titled) titleCard('🌲 THE WILDERNESS', "Krampus' Dimension • Part 4", 2.4, 'show');
    fps.place(M.entry.x - 1, M.entry.y, M.entry.z + 4);
    faceSurvivoOrNorth();
    view.fov = 80;
    hand.visible = true;
    const d = wildSave();
    if (!d.survivoMet) later(1.2, () => ctx.toast('🧔 A man is waving at you by the campfire... Go and talk to him! (E)', 5));
    else later(1.0, () => ctx.toast(`🔥 ${d.fireOre} Fire Summoner Ore • Summon bosses at the 🗿 circle in the middle!`, 4));
  }

  // ================= 👾 出怪 =================
  function pickEntry(ring) {
    const list = WILD_MONSTERS.filter((m) => m.ring <= ring);
    const w = list.map((m) => m.weight * (m.ring === ring ? 1.6 : 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) if ((r -= w[i]) <= 0) return list[i];
    return list[0];
  }
  function spawnOne(near = true, around = fps.pos) {
    for (let tries = 0; tries < 20; tries++) {
      let lx, lz;
      if (near) {
        const a = Math.random() * PI * 2;
        const r = WILD_SPAWN_NEAR[0] + Math.random() * (WILD_SPAWN_NEAR[1] - WILD_SPAWN_NEAR[0]); // 近啲出：一行就撞到一大班
        lx = around.x - M.origin.x + Math.cos(a) * r;
        lz = around.z - M.origin.z + Math.sin(a) * r;
      } else {
        lx = (Math.random() - 0.5) * 2 * (M.edge - 10);
        lz = (Math.random() - 0.5) * 2 * (M.edge - 10);
      }
      if (!M.canSpawn(lx, lz)) continue;
      const dc = Math.hypot(lx, lz);
      const ring = dc < 120 ? 3 : dc < 200 ? 2 : 1;
      const f = F.spawnMonster(pickEntry(ring), M.origin.x + lx, M.origin.z + lz);
      if (f) f.spawnT = near ? 0.6 : 0.01;
      return f;
    }
    return null;
  }
  const cap = () => (mobile() ? Math.min(WILD_MAX_MONSTERS_PHONE, WILD_MAX_MONSTERS) : WILD_MAX_MONSTERS);
  function fillMonsters(first) {
    const n = F.monsters.filter((m) => !m.minion).length;
    for (let i = n; i < cap(); i++) {
      const f = spawnOne(true, first ? M.entry : fps.pos); // 第一次：圍住營地出（嗰陣你仲未企喺度）
      if (f && first) f.spawnT = 0.01;
    }
  }
  function manageMonsters(dt) {
    // 好遠又冇追緊你嘅怪：收返（循環再用）
    for (const f of [...F.monsters]) {
      if (f.minion || f.awake) continue;
      if (Math.hypot(f.x - fps.pos.x, f.z - fps.pos.z) > 165) {
        f.obj.removeFromParent();
        F.monsters.splice(F.monsters.indexOf(f), 1);
      }
    }
    if (R.fight) return;
    R.spawnT -= dt;
    if (R.spawnT <= 0) {
      R.spawnT = WILD_RESPAWN;
      if (F.monsters.filter((m) => !m.minion).length < cap()) spawnOne(true);
    }
  }

  // ================= ⚔️ 揮武器 =================
  const _f = new THREE.Vector3();
  function swing() {
    if (R.cd > 0 || R.swingT >= 0) return;
    const id = R.weapon;
    if (!owned(id)) {
      const any = anyWeapon();
      if (!any) { ctx.toast('🧔 Talk to Mr Survivo first: he gives you a weapon!', 3); return; }
      pickWeapon(any, true);
    }
    const w = WILD_WEAPONS[R.weapon];
    R.cd = w.cooldown;
    R.swingT = 0;
    R.hitAt = R.weapon === 'hammer' ? 0.26 : BAT_LIKE.has(R.weapon) ? 0.11 : R.weapon === 'frostGlove' ? 0.12 : 0.1;
    R.hitDone = false;
    play('kdwSwing');
  }
  function doHit() {
    const w = WILD_WEAPONS[R.weapon];
    view.getWorldDirection(_f);
    const fl = Math.hypot(_f.x, _f.z) || 1;
    const dx = _f.x / fl, dz = _f.z / fl;
    const hits = F.hit(fps.pos.x, fps.pos.y, fps.pos.z, dx, dz, w);
    if (R.weapon === 'hammer') {
      // 🔨 震地：前面一圈電漿波
      const sx = fps.pos.x + dx * 2.2, sz = fps.pos.z + dz * 2.2;
      const sy = M.groundAt(sx, sz);
      play('kdwHammer');
      ctx.fx.burst(sx, sy + 0.3, sz, { n: 70, color: [1.6, 0.8, 2.8], speed: 9, up: 5, life: 0.8, floor: sy });
      ctx.fx.burst(sx, sy + 0.3, sz, { n: 30, color: [0.4, 2.8, 2.8], speed: 12, up: 3, life: 0.5, floor: sy });
      F.shatter(sx, sy + 0.2, sz, 8, 0.8, 0xdfefff, 6);
      R.shake = Math.max(R.shake, 0.7);
      slamRing(sx, sy, sz, w.slam);
    }
    for (const h of hits) {
      play(h.f.isBoss ? 'kdwBonk' : 'kdwBonk');
      const c = h.crit ? [2.8, 2.3, 0.5] : HIT_STYLE[R.weapon]?.c || (R.weapon === 'hammer' ? [1.6, 0.8, 2.8] : R.weapon === 'bat' ? [2.8, 0.8, 0.8] : [1.4, 2.2, 2.8]);
      ctx.fx.burst(h.x - dx * 0.6, h.y, h.z - dz * 0.6, { n: h.crit ? 30 : 16, color: c, speed: h.crit ? 7 : 5, up: 3, life: 0.5 });
      pop(h.x, h.y + 0.8, h.z, h.crit ? `CRIT! ${h.dmg}` : `${h.dmg}`, h.crit ? 'crit' : 'dmg');
      // 🏏🧤 Sacrifice Gear：細字（Boss 唔會結冰／暈，淨係企唔穩快啲）
      const st = HIT_STYLE[R.weapon];
      if (st && !h.dead && !h.f.isBoss) pop(h.x, h.y + 1.6, h.z, st.tag, 'gear');
      if (R.weapon === 'frostGlove') ctx.fx.burst(h.x, h.y, h.z, { n: 26, color: [0.6, 2.8, 2.8], speed: 9, up: 4, life: 0.6 });
      R.kick = h.crit ? 0.07 : 0.04;
      R.shake = Math.max(R.shake, h.f.isBoss ? 0.25 : 0.15);
      R.hitStop = h.crit ? 0.07 : 0.035; // 打中「停一停」（好有力）
    }
    if (!hits.length && R.weapon !== 'hammer') {
      // 冇打中：鏟起啲雪
      const x = fps.pos.x + dx * 1.8, z = fps.pos.z + dz * 1.8;
      const gy = M.groundAt(x, z);
      if (fps.pos.y - gy < 1) ctx.fx.burst(x, gy + 0.2, z, { n: 8, color: [1.6, 1.7, 1.9], speed: 3, up: 3, life: 0.5, floor: gy });
    }
  }
  // 🔨 鎚嘅紫色電漿圈
  const slamRings = [];
  const slamGeo = new THREE.RingGeometry(0.85, 1, 40).rotateX(-PI / 2);
  function slamRing(x, y, z, R0) {
    let s = slamRings.find((q) => q.t >= 1);
    if (!s) {
      const m = new THREE.Mesh(slamGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.8, 2.8), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      scene.add(m);
      s = { m, t: 1 };
      slamRings.push(s);
    }
    s.t = 0;
    s.R = R0;
    s.m.position.set(x, y + 0.15, z);
    s.m.visible = true;
  }
  function updateSlamRings(dt) {
    for (const s of slamRings) {
      if (s.t >= 1) continue;
      s.t = Math.min(1, s.t + dt / 0.35);
      s.m.scale.setScalar(0.3 + s.t * s.R);
      s.m.material.opacity = 1 - s.t;
      if (s.t >= 1) s.m.visible = false;
    }
  }
  // 第一身動畫
  function updateHand(dt, time) {
    const d = wildSave();
    R.equipK = Math.min(1, (R.equipK ?? 1) + dt * 5);
    for (const id of WEAPON_IDS) W3[id].visible = id === R.weapon && owned(id);
    hand.visible = R.on && !R.intro && R.koT < 0 && !!anyWeapon();
    void d;
    const hs = Math.hypot(fps.vel.x, fps.vel.z);
    const bob = Math.sin(time * 9) * 0.014 * Math.min(1, hs / 6);
    // 揸喺右下角，頂部向前 + 少少向左斜（唔好遮住畫面中間）
    let px = 0.4, py = -0.5 + bob - (1 - R.equipK) * 0.5, pz = -0.7, rx = -0.55, ry = -0.15, rz = 0.3;
    if (R.weapon === 'hammer') { px = 0.5; py = -0.78 + bob - (1 - R.equipK) * 0.5; pz = -0.85; rx = -0.3; ry = -0.35; rz = 0.32; } // 🔨 大鎚：揸低啲、靠右，鎚頭喺右上角唔遮中間
    if (BAT_LIKE.has(R.weapon)) { px = 0.46; py = -0.5 + bob - (1 - R.equipK) * 0.5; rx = -0.95; rz = -0.15; }
    if (R.weapon === 'frostGlove') { px = 0.36; py = -0.42 + bob - (1 - R.equipK) * 0.5; pz = -0.62; rx = 0; ry = 0.15; rz = 0.1; } // 🧤 戴喺右手，拳頭向前
    if (R.swingT >= 0) {
      R.swingT += dt;
      const t = R.swingT;
      if (R.weapon === 'shovel') {
        if (t < 0.08) { const k = t / 0.08; rx += 0.9 * k; rz -= 0.5 * k; }
        else if (t < 0.2) { const k = (t - 0.08) / 0.12; rx += 0.9 - 2.6 * k; rz += -0.5 + 1.1 * k; px -= 0.2 * k; pz -= 0.15 * k; }
        else if (t < 0.4) { const k = (t - 0.2) / 0.2; rx += -1.7 * (1 - k); rz += 0.6 * (1 - k); px -= 0.2 * (1 - k); pz -= 0.15 * (1 - k); }
        else R.swingT = -1;
      } else if (BAT_LIKE.has(R.weapon)) {
        // 橫掃：由右邊大大下掃去左邊
        if (t < 0.07) { const k = t / 0.07; ry -= 0.9 * k; rz += 0.6 * k; px += 0.08 * k; }
        else if (t < 0.2) { const k = smooth(0, 1, (t - 0.07) / 0.13); ry += -0.9 + 2.6 * k; rz += 0.6 - 1.9 * k; px += 0.08 - 0.5 * k; pz -= 0.1 * Math.sin(k * PI); rx += 0.3 * Math.sin(k * PI); }
        else if (t < 0.45) { const k = (t - 0.2) / 0.25; ry += 1.7 * (1 - k); rz += -1.3 * (1 - k); px += -0.42 * (1 - k); }
        else R.swingT = -1;
      } else if (R.weapon === 'frostGlove') {
        // 🧤 拉後 → 一拳向前打出去 → 收返
        if (t < 0.06) { const k = t / 0.06; pz += 0.12 * k; px += 0.05 * k; }
        else if (t < 0.13) { const k = smooth(0, 1, (t - 0.06) / 0.07); pz += 0.12 - 0.55 * k; px += 0.05 - 0.25 * k; py += 0.08 * k; }
        else if (t < 0.4) { const k = (t - 0.13) / 0.27; pz -= 0.43 * (1 - k); px -= 0.2 * (1 - k); py += 0.08 * (1 - k); }
        else R.swingT = -1;
      } else {
        // 🔨 舉高（慢）→ 大力劈落 → 震 → 收返
        if (t < 0.19) { const k = smooth(0, 1, t / 0.19); rx += 1.2 * k; py += 0.2 * k; pz += 0.1 * k; }
        else if (t < 0.26) { const k = (t - 0.19) / 0.07; rx += 1.2 - 2.9 * k; py += 0.2 - 0.4 * k; pz += 0.1 - 0.35 * k; }
        else if (t < 0.75) { const k = (t - 0.26) / 0.49; rx += -1.7 * (1 - k); py += -0.2 * (1 - k); pz -= 0.25 * (1 - k); }
        else R.swingT = -1;
      }
      if (!R.hitDone && t >= R.hitAt) {
        R.hitDone = true;
        doHit();
      }
    }
    pivot.position.set(px, py, pz);
    pivot.rotation.set(rx, ry, rz);
    hammerInner.userData.animate?.(time);
    if (GEAR_WEAPONS.has(R.weapon)) W3[R.weapon].userData.animate(time);
  }

  // ================= 🗿 召喚 =================
  const crackGroup = new THREE.Group();
  const crackMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.0, 0.2), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  {
    const segs = [];
    for (let k = 0; k < 9; k++) {
      let a = (k / 9) * PI * 2, x = 0, z = 0;
      for (let s = 0; s < 6; s++) {
        const l = 2 + Math.random() * 2;
        a += (Math.random() - 0.5) * 0.8;
        const nx = x + Math.cos(a) * l, nz = z + Math.sin(a) * l;
        const g = new THREE.PlaneGeometry(0.35 - s * 0.04, l).rotateX(-PI / 2).rotateY(-a + PI / 2);
        g.translate((x + nx) / 2, 0, (z + nz) / 2);
        segs.push(g);
        x = nx;
        z = nz;
      }
    }
    const merged = new THREE.BufferGeometry();
    const geos = segs.map((g) => g.toNonIndexed());
    let n = 0;
    for (const g of geos) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3);
    let o = 0;
    for (const g of geos) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    crackGroup.add(new THREE.Mesh(merged, crackMat));
    crackGroup.visible = false;
    scene.add(crackGroup);
  }
  // ⚡ 閃電（一條條折線，每次重新砌）
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 3.0), toneMapped: false, transparent: true, opacity: 1, depthWrite: false });
  const bolts = [];
  function lightning(x0, y0, z0, x1, y1, z1) {
    const g = new THREE.Group();
    let px = x0, py = y0, pz = z0;
    const N = 9;
    for (let i = 1; i <= N; i++) {
      const k = i / N;
      const nx = x0 + (x1 - x0) * k + (i < N ? (Math.random() - 0.5) * 3 : 0);
      const ny = y0 + (y1 - y0) * k;
      const nz = z0 + (z1 - z0) * k + (i < N ? (Math.random() - 0.5) * 3 : 0);
      const len = Math.hypot(nx - px, ny - py, nz - pz);
      const m = new THREE.Mesh(BOLT_GEO, boltMat);
      m.position.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2);
      m.scale.set(0.25, len, 0.25);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx - px, ny - py, nz - pz).normalize());
      g.add(m);
      px = nx; py = ny; pz = nz;
    }
    scene.add(g);
    bolts.push({ g, t: 0 });
    play('kdwThunder');
    flashK = Math.max(flashK, 0.8);
    R.shake = Math.max(R.shake, 0.8);
    ctx.fx.burst(x1, y1 + 0.5, z1, { n: 50, color: [2.6, 2.6, 3.0], speed: 8, up: 6, life: 0.7 });
  }
  const BOLT_GEO = new THREE.BoxGeometry(1, 1, 1);
  function updateBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.t += dt;
      b.g.visible = Math.sin(b.t * 60) > -0.3;
      if (b.t > 0.45) {
        b.g.removeFromParent();
        bolts.splice(i, 1);
      }
    }
  }
  // 礦石飛去雕像／祭壇
  const oreFly = [];
  function flyOre(n, tx, ty, tz) {
    for (let i = 0; i < n; i++) {
      const m = buildOreModel();
      m.scale.setScalar(1.4);
      scene.add(m);
      oreFly.push({ m, t: -i * 0.12, x0: fps.pos.x, y0: fps.pos.y + 1.2, z0: fps.pos.z, tx, ty, tz });
    }
  }
  function updateOreFly(dt) {
    for (let i = oreFly.length - 1; i >= 0; i--) {
      const o = oreFly[i];
      o.t += dt;
      if (o.t < 0) { o.m.visible = false; continue; }
      o.m.visible = true;
      const k = Math.min(1, o.t / 0.55);
      o.m.position.set(o.x0 + (o.tx - o.x0) * k, o.y0 + (o.ty - o.y0) * k + Math.sin(k * PI) * 3, o.z0 + (o.tz - o.z0) * k);
      o.m.rotation.y += dt * 8;
      if (k >= 1) {
        ctx.fx.burst(o.tx, o.ty, o.tz, { n: 20, color: [2.8, 1.0, 0.2], speed: 4, up: 4, life: 0.6 });
        play('kdwTick');
        o.m.removeFromParent();
        oreFly.splice(i, 1);
      }
    }
  }
  function weightedBoss() {
    const tot = WILD_BOSS_ORDER.reduce((a, k) => a + WILD_BOSSES[k].weight, 0);
    let r = Math.random() * tot;
    for (const k of WILD_BOSS_ORDER) if ((r -= WILD_BOSSES[k].weight) <= 0) return k;
    return 'krampus';
  }
  function startSummon(mode, kind) {
    const d = wildSave();
    const cost = mode === 'altar' ? WILD_ALTAR_COST : WILD_BOSSES[kind].statueCost;
    if (d.fireOre < cost) {
      ctx.toast(`🔥 You need ${cost} Fire Summoner Ore (you have ${d.fireOre}). Defeat more monsters!`, 3.4);
      return;
    }
    d.fireOre -= cost;
    d.bossesSummoned++;
    save();
    const pick = mode === 'altar' ? weightedBoss() : kind;
    R.summon = { mode, pick, t: 0, cost, ticks: 0, lit: -1, bolted: false, cracked: false, spawned: false, statue: M.statues.find((s) => s.kind === (mode === 'altar' ? pick : kind)) };
    const tgt = mode === 'altar' ? M.altar : R.summon.statue;
    flyOre(cost, tgt.x, tgt.y + (mode === 'altar' ? 4.8 : 2), tgt.z);
    play('kdwItem');
    ctx.banner(mode === 'altar' ? '🔥 THE ALTAR AWAKENS!' : `🔥 ${WILD_BOSSES[kind].name}`, mode === 'altar' ? 'Which boss will it be?!' : 'The statue is waking up...', { color: '#ffb35c', glow: 'rgba(255,120,30,.95)', time: 2.4 });
    M.barrier(true);
    pushOut();
  }
  // 召喚嗰陣：冇 Boss 嘅 5 秒，你喺圈外就推入嚟（唔好喺牆外面卡住）
  function pushOut() {
    const c = M.center;
    const d = Math.hypot(fps.pos.x - c.x, fps.pos.z - c.z);
    if (d > M.barrierR - 1.2) {
      const k = (M.barrierR - 3) / d;
      fps.place(c.x + (fps.pos.x - c.x) * k, M.groundAt(c.x + (fps.pos.x - c.x) * k, c.z + (fps.pos.z - c.z) * k), c.z + (fps.pos.z - c.z) * k);
    }
  }
  function summonFrame(dt) {
    const S = R.summon;
    S.t += dt;
    const c = M.center;
    // 0.7–3.6 秒：輪盤（祭壇）／ 雕像慢慢亮
    if (S.mode === 'altar' && S.t > 0.7 && S.t < 3.6) {
      const spd = 14 * (1 - smooth(0.7, 3.6, S.t)) + 2.2;
      S.acc = (S.acc || 0) + dt * spd;
      const idx = Math.floor(S.acc) % M.statues.length;
      if (idx !== S.lit) {
        S.lit = idx;
        play('kdwTick');
      }
      for (const s of M.statues) s.lit = s.i === S.lit ? 1 : 0;
    } else if (S.t >= 3.6 && !S.locked) {
      S.locked = true;
      for (const s of M.statues) s.lit = s === S.statue ? 1.5 : 0;
      play('kdwTitle');
      const info = WILD_BOSSES[S.pick];
      titleCard(`${info.emoji} ${info.name}`, 'HAS BEEN SUMMONED!', 3.2, 'boss');
    } else if (S.mode === 'statue' && S.t <= 3.6) {
      S.statue.lit = smooth(0.4, 3.4, S.t) * 1.5;
      for (let k = 0; k < S.statue.slots.length; k++) S.statue.slots[k].material.color.setRGB(...(S.t > 0.6 + k * 0.12 ? [2.8, 1.0, 0.2] : [0.25, 0.12, 0.08]));
    }
    if (S.t > 3.9 && !S.bolted) {
      S.bolted = true;
      lightning(S.statue.x, S.statue.y + 40, S.statue.z, S.statue.x, S.statue.y + 3, S.statue.z);
      // Boss 出場位：喺祭壇前面、你望得到嘅地方（唔會企喺祭壇後面）
      S.spot = F.bossSpot(fps.pos.x, fps.pos.z);
      later(0.25, () => lightning(S.spot.x + 2, c.y + 40, S.spot.z + 3, S.spot.x, M.groundAt(S.spot.x, S.spot.z) + 0.5, S.spot.z));
    }
    if (S.t > 4.2 && !S.cracked) {
      S.cracked = true;
      crackGroup.visible = true;
      crackGroup.position.set(S.spot.x, M.groundAt(S.spot.x, S.spot.z) + 0.3, S.spot.z);
      play('kdwSlam');
    }
    if (crackGroup.visible) {
      const k = smooth(4.2, 5.2, S.t);
      crackGroup.scale.setScalar(0.2 + k);
      crackMat.opacity = Math.min(1, k * 1.5) * (S.spawned ? Math.max(0, 1 - (S.t - 6.2) / 2.5) : 1);
    }
    if (S.t > 4.8 && !S.spawned) {
      S.spawned = true;
      const b = F.spawnBoss(S.pick, S.spot);
      R.fight = { kind: S.pick, cost: S.cost, boss: b, t: 0 };
      R.shake = 1.2;
      ctx.fx.burst(S.spot.x, M.groundAt(S.spot.x, S.spot.z) + 0.5, S.spot.z, { n: 120, color: [2.8, 1.0, 0.2], speed: 10, up: 9, life: 1.3 });
    }
    if (S.t > 9) {
      crackGroup.visible = false;
      for (const s of M.statues) {
        s.lit = s === S.statue ? 0.6 : 0;
        for (const sl of s.slots) sl.material.color.setRGB(0.25, 0.12, 0.08);
      }
      R.summon = null;
    }
  }
  function endFight(won) {
    const f = R.fight;
    if (!f) return;
    R.fight = null;
    M.barrier(false);
    // 收埋細怪
    for (const m of [...F.monsters]) {
      if (!m.minion) continue;
      if (won) F.shatter(m.x, m.y + 1, m.z, 10, 1, m.def.tint || 0xbfe9ff, 5);
      m.obj.removeFromParent();
      F.monsters.splice(F.monsters.indexOf(m), 1);
    }
    F.clearBoss();
    for (const s of M.statues) s.lit = 0;
    if (!won) {
      // 打唔贏：礦石退返俾你
      wildSave().fireOre += f.cost;
      save();
    }
  }
  function bossWon(kind, x, y, z) {
    const info = WILD_BOSSES[kind];
    const d = wildSave();
    d.bossWins[kind] = (d.bossWins[kind] || 0) + 1;
    const lines = [];
    const rw = info.rewards;
    for (const [k, range] of [['cores', rw.cores], ['chips', rw.chips], ['canes', rw.canes], ['petals', rw.petals]]) {
      const [got, emoji, kk] = give(k, ri(range));
      if (got) {
        lines.push(`${emoji} +${got.toLocaleString()} ${kk === 'cores' ? 'Cores' : kk === 'chips' ? 'Chips' : kk === 'canes' ? 'Candy Canes' : 'Snowy Petals'}`);
        spawnFly(x, y + 3, z, kk, 10);
      }
    }
    state.gears ??= [];
    for (let i = 0; i < WILD_FIRE_ORE_GEAR; i++) state.gears.push({ type: 'fireOre' });
    lines.push(`🔥 +${WILD_FIRE_ORE_GEAR} FIRE ORE <small>(in your 🎒 Gears)</small>`);
    if (Math.random() < WILD_ROYAL_CHEST) { state.gears.push({ type: 'royalChest' }); lines.push('👑 ROYAL CHEST! <small>(in your 🎒 Gears)</small>'); }
    if (Math.random() < WILD_EGG_102) { giveExperiment102Egg(state, 1); lines.push('🧪 EXPERIMENT #102 EGG! <small>(in your 🎒 Gears)</small>'); }
    let pet = null;
    if (Math.random() < info.petChance) {
      pet = grantBountyReward(state);
      lines.push(`💥 ${pet.code} ${esc(pet.name).toUpperCase()} <b>(ETERNAL PET!)</b>`);
    }
    save();
    play('kdwVictory');
    R.reward = { t: 0 };
    H.rewardList.innerHTML = `<div class="who">${info.emoji} ${esc(info.name)} • win #${d.bossWins[kind]}</div>${lines.map((l) => `<div class="it">${l}</div>`).join('')}`;
    later(2.2, () => {
      H.reward.hidden = false;
      H.reward.classList.remove('pop');
      void H.reward.offsetWidth;
      H.reward.classList.add('pop');
    });
    titleCard('🏆 VICTORY!', `${info.name} shattered!`, 3, 'win');
    if (pet) later(5.5, () => ctx.banner('💥 ETERNAL PET!', `${pet.name} joined you! (it is in your pets)`, { color: '#b3ffcf', glow: 'rgba(60,255,140,.95)', time: 4.5, shake: true }));
    // 🎆 煙花
    for (let k = 0; k < 6; k++) later(0.3 + k * 0.35, () => {
      const a = Math.random() * PI * 2;
      const fx0 = M.center.x + Math.cos(a) * 14, fz0 = M.center.z + Math.sin(a) * 14;
      ctx.fx.burst(fx0, M.center.y + 12 + Math.random() * 6, fz0, { n: 70, color: [[2.8, 1.0, 0.2], [0.6, 2.8, 1.6], [2.6, 0.5, 2.4], [2.8, 2.6, 0.6]][k % 4], speed: 9, up: 3, life: 1.4, gravity: 4, floor: M.center.y });
      play('kdwTick');
    });
  }
  function closeReward() {
    H.reward.hidden = true;
    R.reward = null;
  }

  // ================= 燈 / 霧 =================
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
  const fogCol = new THREE.Color(0x6b80ad);
  function setOutdoor(time) {
    scene.fog.color.copy(fogCol);
    if (!R.intro) {
      scene.fog.near = 28;
      scene.fog.far = mobile() ? 150 : 200;
      lights.hemi.intensity = 1.25;
    }
    M.fogFar = scene.fog.far;
    lights.hemi.color.set(0xd2e4ff);
    lights.hemi.groundColor.set(0x4a5a78);
    lights.sun.color.set(0xe2ecff);
    lights.sun.intensity = 0.95;
    // 💡 借嗰 3 盞燈：祭壇火（橙）、營火（橙）、Boss（自己顏色）／你身邊
    const c = M.center;
    const nearAltar = Math.hypot(fps.pos.x - c.x, fps.pos.z - c.z) < 110;
    lights.fountainLight.color.setHex(0xff8a3d);
    lights.fountainLight.distance = 46;
    lights.fountainLight.decay = 1.2;
    lights.fountainLight.position.set(c.x, c.y + 6, c.z);
    lights.fountainLight.intensity = nearAltar ? 14 + Math.sin(time * 9) * 1.5 + (R.summon ? 10 : 0) : 0;
    const e = M.survivo;
    lights.portalLight.color.setHex(0xffa24d);
    lights.portalLight.distance = 18;
    lights.portalLight.decay = 1.4;
    lights.portalLight.position.set(e.x - 3.2, e.y + 1.4, e.z + 1.8);
    lights.portalLight.intensity = Math.hypot(fps.pos.x - e.x, fps.pos.z - e.z) < 60 ? 9 + Math.sin(time * 13) * 1.2 : 0;
    // Boss 自己嘅光（wildFoes 計：變身 / 輸咗會爆光）
    const BL = F.light;
    if (BL.on && BL.kind) {
      lights.playerLight.color.setHex({ krampus: 0xff3d00, snowman: 0x4fc3f7, toxin: 0x76ff03, titan: 0xffab00, aurora: 0x69f0ae }[BL.kind]);
      lights.playerLight.distance = 22 + Math.min(30, BL.k * 4);
      lights.playerLight.decay = 1.3;
      lights.playerLight.position.set(BL.x, BL.y, BL.z);
      lights.playerLight.intensity = 3 + BL.k * 10;
    } else lights.playerLight.intensity = 0;
    M.sky.visible = true;
    ctx.sky.visible = false;
    ctx.snow.points.visible = true;
    ctx.snow.points.material.opacity = 0.9;
    view.far = scene.fog.far + 25;
    view.updateProjectionMatrix();
  }

  // ================= ⏲️ =================
  const timers = [];
  const later = (sec, fn) => timers.push({ t: sec, fn });

  // ================= 💬 Mr Survivo =================
  function survivoLines() {
    const d = wildSave();
    if (!d.survivoMet) {
      return [
        "Whoa there, stranger! The name's Mr Survivo. I've lived out here for twenty winters! 🧔🔥",
        "This is THE WILDERNESS. Krampus and Dr Toxin let their ice monsters loose all over it. 👾",
        'Defeat them with your gears! 🪏 Shovel, 🏏 Bat, 🔨 Plasma Hammer. Press 1 2 3 to switch, and click to swing.',
        "Watch the ground! A RED circle means a monster is about to hit there. Jump or run out of it!",
        'Every monster drops something: ⚡ Cores, 💾 Chips, 🍭 Candy Canes, 🌸 Snowy Petals... or a rare 🔥 FIRE SUMMONER ORE!',
        `Bring ${WILD_ALTAR_COST} ores to the 🗿 statues in the middle. The altar wakes up a BOSS! Krampus shows up the most...`,
        "Here, take my old Candy Cane Bat. 🏏 It hits HARD. Now go! And don't get frostbite!",
      ];
    }
    const tips = [
      '🔥 The ore is easier to find near the middle. But the monsters there are tougher!',
      '🗿 Pick a statue to summon THAT boss (it costs a bit more ore), or use the altar for a surprise!',
      '💥 Big bosses get ANGRY at half health. Watch out for new attacks!',
      '🌊 When a boss sends out shockwave rings, JUMP over them with SPACE!',
      '🔨 The Plasma Hammer smashes everything around where it lands. Get it from Gunner!',
      '❤️ Stay away from monsters for a few seconds and your health comes back.',
    ];
    const wins = Object.values(d.bossWins).reduce((a, b) => a + b, 0);
    return [
      wins ? `${wins} boss${wins === 1 ? '' : 'es'} beaten! You're a real survivor! 💪` : `You have 🔥 ${d.fireOre} ore. Bring ${WILD_ALTAR_COST} to the middle!`,
      tips[(d.wildKills + d.wildVisits) % tips.length],
    ];
  }
  function talkSurvivo() {
    ctx.talk(npc, survivoLines(), metSurvivo);
  }
  // 傾完偈（第一次）：送 🏏（冇鏟再送 🪏）
  function metSurvivo() {
    {
      const d = wildSave();
      if (!d.survivoMet) {
        d.survivoMet = true;
        d.bat = true;
        const spare = !d.shovel;
        if (spare) d.shovel = true;
        save();
        pickWeapon('bat', true);
        R.equipK = 0;
        play('kdwItem');
        ctx.banner('🏏 CANDY CANE BAT!', spare ? '+ 🪏 a spare Shovel • Press 1 / 2 / 3 to switch gears' : 'Press 1 / 2 / 3 to switch gears', { color: '#ffd0d0', glow: 'rgba(255,60,90,.9)', time: 3.6, shake: true });
        later(4, () => ctx.toast('👾 Go and find some monsters! Follow the path north to the 🗿 summoning circle.', 5));
      }
    }
  }

  // ================= 每格 =================
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');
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
      R.kick = Math.max(0, R.kick - dt * 0.5);
    }
    if (R.shake > 0) {
      view.position.x += (Math.random() - 0.5) * R.shake * 0.3;
      view.position.y += (Math.random() - 0.5) * R.shake * 0.3;
      view.rotateZ((Math.random() - 0.5) * R.shake * 0.02);
    }
    if (R.koT >= 0) {
      // 暈低：慢慢跌落地
      const k = 1 - R.koT / 1.4;
      view.position.y -= k * 1.2;
      view.rotateZ(k * 0.9);
    }
    const fovT = 80 * (fps.sprinting ? 1.1 : 1);
    view.fov += (fovT - view.fov) * Math.min(1, dt * 8);
    view.updateProjectionMatrix();
  }
  function move(dt, input) {
    const ev = fps.update(dt, input, (x, z, r) => M.near(x, z, r), { speedMul: 1, groundAt: M.groundAt });
    for (const e of ev) {
      if (e === 'step' && performance.now() - R.lastStep > 180) {
        R.lastStep = performance.now();
        play('kdStep');
      } else if (e === 'jump') play('kdJump');
    }
    // 邊界
    const lx = fps.pos.x - M.origin.x, lz = fps.pos.z - M.origin.z;
    if (Math.abs(lx) > M.edge || Math.abs(lz) > M.edge) {
      fps.pos.x = M.origin.x + clamp(lx, -M.edge, M.edge);
      fps.pos.z = M.origin.z + clamp(lz, -M.edge, M.edge);
      if (R.edgeToast <= 0) {
        R.edgeToast = 6;
        ctx.toast('⛰️ The mountains are too steep! Turn back.', 2.6);
      }
    }
    // 打 Boss：出唔到極光牆
    if (M.barrierOn) {
      const c = M.center;
      const dx = fps.pos.x - c.x, dz = fps.pos.z - c.z;
      const d = Math.hypot(dx, dz);
      const lim = M.barrierR - 0.8;
      if (d > lim) {
        fps.pos.x = c.x + (dx / d) * lim;
        fps.pos.z = c.z + (dz / d) * lim;
        if (R.edgeToast <= 0) {
          R.edgeToast = 4;
          ctx.toast('🌌 The aurora wall is holding you in! Beat the boss!', 2.4);
        }
      }
    }
  }
  function hurt(e) {
    if (R.invuln > 0 || R.koT >= 0 || ctx.god || R.intro) return;
    R.hp -= e.dmg;
    R.invuln = 0.5;
    R.hurtT = 0;
    R.hurtFlash = 1;
    R.shake = Math.max(R.shake, e.big ? 0.9 : 0.45);
    play('kdwHurt');
    const l = Math.hypot(e.kx, e.kz) || 1;
    fps.vel.x += (e.kx / l) * (e.big ? 12 : 6);
    fps.vel.z += (e.kz / l) * (e.big ? 12 : 6);
    if (e.big) { fps.vel.y = 5; fps.onGround = false; }
    pop(fps.pos.x, fps.pos.y + 2.2, fps.pos.z, `-${e.dmg} ❤️`, 'hurt');
    if (R.hp <= 0) {
      R.hp = 0;
      R.koT = 1.4;
      play('kdwKO');
      ctx.banner('😵 KNOCKED OUT!', R.fight ? 'The boss went back into its statue. Your ore came back!' : 'Mr Survivo will drag you back to camp...', { color: '#ffb3c0', glow: 'rgba(255,60,90,.85)', time: 2.4, shake: true });
    }
  }
  function respawn() {
    ctx.fade(() => {
      endFight(false);
      R.summon = null;
      crackGroup.visible = false;
      for (const s of M.statues) s.lit = 0;
      F.clearFlying();
      R.hp = WILD_PLAYER_HP;
      R.koT = -1;
      R.invuln = 2;
      fps.place(M.entry.x - 1, M.entry.y, M.entry.z + 4);
      faceSurvivoOrNorth();
      later(0.5, () => ctx.toast('🧔 "Phew! I found you in the snow. Be careful out there!" (You kept all your loot)', 4.5));
    }, '😵');
  }

  function update(dt, time, input, pressed) {
    for (let i = timers.length - 1; i >= 0; i--) {
      if ((timers[i].t -= dt) <= 0) {
        const fn = timers[i].fn;
        timers.splice(i, 1);
        fn();
      }
    }
    if (!R.on || !M) return;
    R.shake = Math.max(0, R.shake - dt * 2.4);
    R.edgeToast -= dt;
    setOutdoor(time);
    const d = wildSave();
    if (R.intro) {
      introFrame(dt, time, pressed);
      M.update(dt, time, view.position);
      ctx.snow.update(time, view.position.x, view.position.y - 1.6, view.position.z);
      F.update(dt, time, { ...P, x: 1e6, z: 1e6, safe: true });
      survivo.animate(time, dt, {});
      hud.hidden = false;
      for (const el of [H.hp, H.goal, H.weapons, H.btns, H.boss]) el.hidden = true;
      $('.kdw-stats').hidden = true;
      R.prompt = null;
      touch.swing = touch.sw = false;
      updatePops(dt);
      return;
    }
    $('.kdw-stats').hidden = false;
    // 打中停一停
    if (R.hitStop > 0) { R.hitStop -= dt; dt *= 0.15; }
    const ko = R.koT >= 0;
    if (!ko && !ctx.talking) move(dt, input);
    else if (!ko) move(dt, { ...input, fwd: 0, side: 0, jumpPressed: false });
    // 武器
    if (!ctx.locked && !ko) {
      for (let i = 0; i < WEAPON_IDS.length; i++) if (pressed.has(`Digit${i + 1}`)) pickWeapon(WEAPON_IDS[i]);
      if (touch.sw) {
        const have = WEAPON_IDS.filter(owned);
        if (have.length) pickWeapon(have[(have.indexOf(R.weapon) + 1) % have.length]);
      }
      if ((pressed.has('Swing') || pressed.has('KeyF') || touch.swing) && !ctx.talking && !R.reward) swing();
    }
    R.cd -= dt;
    // 玩家位
    P.x = fps.pos.x; P.y = fps.pos.y; P.z = fps.pos.z; P.vx = fps.vel.x; P.vz = fps.vel.z;
    P.ground = M.groundAt(fps.pos.x, fps.pos.z);
    P.safe = Math.hypot(fps.pos.x - M.entry.x, fps.pos.z - M.entry.z) < 34 || ko;
    // 怪
    manageMonsters(dt);
    const evs = F.update(dt, time, P);
    for (const e of evs) {
      if (e.type === 'hurt') hurt(e);
      else if (e.type === 'shake') R.shake = Math.max(R.shake, e.k);
      else if (e.type === 'dead') {
        d.wildKills++;
        dropFrom(e.f, e.x, e.y, e.z);
      } else if (e.type === 'enrage') {
        const b = F.boss;
        ctx.banner(`😡 ${b.name} IS ANGRY!`, 'New attacks! Faster! Stay out of the RED!', { color: '#ff7a7a', glow: 'rgba(255,40,40,.95)', time: 2.6, shake: true });
        flashK = Math.max(flashK, 0.5);
      } else if (e.type === 'bossDead') {
        flashK = Math.max(flashK, 0.85);
        const kind = R.fight?.kind || e.kind;
        endFight(true);
        bossWon(kind, e.x, e.y, e.z);
      }
    }
    // 暈低
    if (R.koT >= 0) {
      R.koT -= dt;
      if (R.koT < 0 && !R.koDone) {
        R.koDone = true;
        respawn();
        later(1.2, () => (R.koDone = false));
      }
    }
    if (R.summon) summonFrame(dt);
    // 打緊 Boss 嘅時候唔好行出圈（召喚緊都係）
    // 💬 互動
    let it = null;
    const px = fps.pos.x, pz = fps.pos.z;
    if (!ko && !ctx.talking) {
      if (Math.hypot(px - npc.x, pz - npc.z) < 3.4) it = { html: `<kbd>E</kbd> 💬 Talk to Mr Survivo 🧔${d.survivoMet ? '' : ' <small>(he has a gift!)</small>'}`, action: talkSurvivo };
      else if (!R.fight && !R.summon) {
        const c = M.center;
        if (Math.hypot(px - c.x, pz - c.z) < 7.5) {
          it = { html: `<kbd>E</kbd> 🔥 Put ${WILD_ALTAR_COST} ore in the ALTAR <small>(random boss • you have ${d.fireOre})</small>`, action: () => startSummon('altar') };
        } else {
          for (const s of M.statues) {
            if (Math.hypot(px - s.front.x, pz - s.front.z) < 4.2 || Math.hypot(px - s.x, pz - s.z) < 4.6) {
              const info = WILD_BOSSES[s.kind];
              it = { html: `<kbd>E</kbd> 🗿 Summon ${info.emoji} ${esc(info.name)} <small>(🔥 ${info.statueCost} ore • you have ${d.fireOre})</small>`, action: () => startSummon('statue', s.kind) };
              break;
            }
          }
        }
      }
    }
    R.prompt = it;
    // ⬅ 返村拱門
    if (!ko && !R.fight && !R.summon && !R.busy && Math.hypot(px - M.gate.x, pz - M.gate.z) < 3.4 && pz > M.gate.z - 0.6) toVillage();
    // ❤️ 回血
    R.invuln = Math.max(0, R.invuln - dt);
    R.hurtT += dt;
    if (R.hurtT > 4 && R.hp < WILD_PLAYER_HP && R.koT < 0) R.hp = Math.min(WILD_PLAYER_HP, R.hp + WILD_REGEN * dt * (P.safe ? 3 : 1));
    // 世界
    M.update(dt, time, view.position);
    survivo.animate(time, dt, survivoLook(time));
    updateHand(dt, time);
    updateFlyers(dt);
    updateOreFly(dt);
    updateBolts(dt);
    updateSlamRings(dt);
    camera(dt);
    ctx.snow.update(time, view.position.x, fps.pos.y, view.position.z);
    updatePops(dt);
    // HUD
    hud.hidden = false;
    H.hp.hidden = false;
    H.weapons.hidden = !anyWeapon();
    drawWeapons();
    H.hpFill.style.width = `${(R.hp / WILD_PLAYER_HP) * 100}%`;
    H.hp.classList.toggle('low', R.hp < WILD_PLAYER_HP * 0.3);
    H.hpN.textContent = Math.ceil(R.hp);
    const b = F.boss;
    H.boss.hidden = !(b && (!b.dead || (R.bossLagK ?? 0) > 0.01));
    if (b) {
      const k = b.hp / b.max;
      R.bossLagK = R.bossLagK == null ? k : R.bossLagK + (k - R.bossLagK) * Math.min(1, dt * 2.5);
      const nm = `${b.emoji} ${b.name}${b.enraged ? ' 😡' : ''}`;
      if (H.bossName.textContent !== nm) H.bossName.textContent = nm;
      H.bossFill.style.width = `${k * 100}%`;
      H.bossLag.style.width = `${R.bossLagK * 100}%`;
      H.phase.textContent = b.enraged ? 'PHASE 2 • ANGRY!' : 'PHASE 1';
      if (b.dead && R.bossLagK < 0.01) R.bossLagK = null;
    } else R.bossLagK = null;
    const goal = !d.survivoMet ? '🧔 Talk to <b>Mr Survivo</b> at the campfire'
      : R.fight ? `👑 Beat <b>${esc(WILD_BOSSES[R.fight.kind].name)}</b>! Jump over rings, run out of the RED`
        : d.fireOre >= WILD_ALTAR_COST ? `🔥 <b>${d.fireOre}</b> ore! Go to the 🗿 circle in the middle and SUMMON!`
          : `👾 Defeat monsters for 🔥 ore <b>${d.fireOre}/${WILD_ALTAR_COST}</b>`;
    if (goal !== R.goalHtml) { R.goalHtml = goal; H.goal.innerHTML = goal; }
    H.goal.hidden = false;
    H.btns.hidden = !mobile();
    R.hurtFlash = Math.max(0, R.hurtFlash - dt * 2.2);
    H.hurt.style.opacity = String(Math.max(R.hurtFlash * 0.8, R.hp < WILD_PLAYER_HP * 0.3 ? 0.35 + 0.15 * Math.sin(time * 6) : 0));
    flashK = Math.max(0, flashK - dt * 3);
    H.flash.style.opacity = String(flashK);
    drawStats();
    const inArena = Math.hypot(px - M.center.x, pz - M.center.z) < M.barrierR + 4;
    ctx.setPlace(inArena ? '🗿 Summoning Circle • The Wilderness' : P.safe ? "🏕️ Mr Survivo's Camp • The Wilderness" : "🌲 The Wilderness • Krampus' Dimension");
    touch.swing = touch.sw = false;
  }
  function survivoLook(time) {
    const dx = fps.pos.x - npc.x, dz = fps.pos.z - npc.z;
    const d = Math.hypot(dx, dz);
    let look = 0;
    if (d < 10) {
      const a = Math.atan2(dx, dz) - M.survivo.rotY;
      look = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.9, 0.9);
    }
    const wd = wildSave();
    const wave = (d < 7 && !ctx.talking) || (!wd.survivoMet && d < 25) ? 1 : 0;
    R.waveK = (R.waveK || 0) + (wave - (R.waveK || 0)) * 0.08;
    void time;
    return { look, wave: R.waveK };
  }
  function toVillage() {
    if (R.busy) return;
    R.busy = true;
    play('kdwWind');
    ctx.fade(() => {
      R.busy = false;
      leaveQuiet();
      ctx.setWhere('village');
      fps.place(WILD_BACK.x, 0, WILD_BACK.z);
      ctx.face(WILD_BACK.rotY);
      ctx.backToVillage();
      later(0.4, () => ctx.banner('🏘️ SNOWY VILLAGE', 'Back from The Wilderness!', { color: '#ffe08a', glow: 'rgba(255,190,60,.85)', time: 2.4 }));
    }, '🏘️ Back to the village...');
  }
  // 收埋（唔播嘢）
  function leaveQuiet() {
    if (!M) return;
    if (R.fight) endFight(false);
    R.summon = null;
    if (R.intro) { R.intro = null; document.body.classList.remove('kdw-cine'); H.title.classList.remove('cine'); }
    crackGroup.visible = false;
    for (const s of M.statues) s.lit = 0;
    F.clear();
    M.group.visible = false;
    M.sky.visible = false;
    ctx.sky.visible = true;
    hand.visible = false;
    for (const f of flyers) { f.on = false; f.m.visible = false; }
    for (const o of oreFly) o.m.removeFromParent();
    oreFly.length = 0;
    for (const b of bolts) b.g.removeFromParent();
    bolts.length = 0;
    restoreLights();
    lights.playerLight.intensity = 0;
    hud.hidden = true;
    closeReward();
    H.title.classList.remove('on');
    R.on = false;
    R.prompt = null;
    save();
  }
  function stop() {
    leaveQuiet();
    timers.length = 0;
    R.busy = false;
    view.far = 420;
    view.updateProjectionMatrix();
  }

  // ---------- 測試 / 控制面板 ----------
  function goNow() {
    ensure();
    warm();
    M.group.visible = true;
    M.sky.visible = true;
    ctx.sky.visible = false;
    ctx.setWhere('wild');
    R.on = true;
    R.hp = WILD_PLAYER_HP;
    saveLights();
    fillMonsters(true);
    R.intro = null;
    fps.place(M.entry.x - 1, M.entry.y, M.entry.z + 4);
    faceSurvivoOrNorth();
    hand.visible = true;
  }
  return {
    enter, update, stop, goNow,
    get on() { return R.on; },
    get prompt() { return R.prompt; },
    get cine() { return !!R.intro; },
    get fighting() { return !!R.fight || !!R.summon; },
    get bossKind() { return R.fight?.kind || null; },
    npc,
    debug: {
      get R() { return R; }, get M() { return M; }, get F() { return F; },
      go: goNow,
      talk: () => talkSurvivo(),
      met: () => metSurvivo(),
      // 唔使等畫面：直接推遊戲時間（headless 測試用）
      adv(sec = 1, input = {}) {
        const inp = { fwd: 0, side: 0, sprint: false, jumpPressed: false, crouch: false, yaw: 0, ...input };
        for (let i = 0; i < sec / 0.05; i++) {
          R.advT = (R.advT || performance.now() / 1000) + 0.05;
          update(0.05, R.advT, inp, new Set());
          ctx.fx.update(0.05);
        }
        return { hp: Math.round(R.hp), boss: F?.boss ? [F.boss.state, Math.round(F.boss.hp)] : null, mons: F?.monsters.length };
      },
      survivo() { if (M) { fps.place(npc.x - Math.sin(M.survivo.rotY) * -2.2, M.survivo.y, npc.z - Math.cos(M.survivo.rotY) * -2.2); ctx.face(M.survivo.rotY); } },
      center() { if (M) { fps.place(M.center.x, M.center.y + 0.5, M.center.z + 12); ctx.face(0); } },
      ore(n = 20) { wildSave().fireOre += n; save(); },
      gear() { const d = wildSave(); d.survivoMet = d.bat = d.shovel = true; save(); },
      hammer() { if (!hasHammer()) { state.gears ??= []; state.gears.push({ type: 'plasmaHammer' }); save(); } },
      hitGears() { state.gears ??= []; for (const t of GEAR_WEAPONS) if (!hasGear(t)) state.gears.push({ type: t }); save(); }, // 🏏🧤 測試：俾晒 3 樣 Sacrifice Gear
      get weaponNow() { return R.weapon; },
      summon(kind = 'krampus') {
        if (!M || R.fight || R.summon) return false;
        const d = wildSave();
        if (d.fireOre < WILD_BOSSES[kind].statueCost) d.fireOre += WILD_BOSSES[kind].statueCost;
        if (Math.hypot(fps.pos.x - M.center.x, fps.pos.z - M.center.z) > M.barrierR - 2) { fps.place(M.center.x, M.center.y + 0.5, M.center.z + 14); ctx.face(0); }
        startSummon('statue', kind);
        return true;
      },
      altar() { const d = wildSave(); if (d.fireOre < WILD_ALTAR_COST) d.fireOre += WILD_ALTAR_COST; this.center(); startSummon('altar'); },
      killBoss() { const b = F?.boss; if (b && !b.dead && !b.dying) F.damage(b, 1e7, fps.pos.x, fps.pos.z); },
      hurtBoss(k = 0.55) { const b = F?.boss; if (b && !b.dead && !b.dying) F.damage(b, Math.round(b.max * k), fps.pos.x, fps.pos.z); },
      bossMove(m) { const b = F?.boss; if (b) { b.cd = 0; b.moveI = 0; b.ai = { ...b.ai, moves: [m], phase2: [m] }; } },
      spawn(id = 'snowWolf', dist = 8) {
        const entry = WILD_MONSTERS.find((x) => x.id === id) || WILD_MONSTERS[0];
        view.getWorldDirection(_f);
        return F.spawnMonster(entry, fps.pos.x + _f.x * dist, fps.pos.z + _f.z * dist);
      },
      killAll() { for (const f of F.monsters) F.damage(f, 1e6, fps.pos.x, fps.pos.z); },
      hp(n) { R.hp = n; },
      swing: () => swing(),
      weapon: (id) => pickWeapon(id),
      intro: (long = true) => { if (M && R.on) startIntro(long); },
    },
  };
}
