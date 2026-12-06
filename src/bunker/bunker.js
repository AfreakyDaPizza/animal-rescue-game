// ❄️ SNOWY BUNKER 主控（Issue #33，小朋友 2026-12-05；家長 2026-12-05 批咗寫實槍）
// 「the jolly train … arrives each quarter :25 - 50 and you'll travel to the snowy bunker … so you arrive in a abandoned frozen city with
//   tons of ice monster … you'll have to reach to the safe zone by looting chests finding realistic guns … run to the safe zone
//   1km easy 5km medium and 10km hard …」
//
// 自己一個 THREE.Scene + 鏡頭（好似 Holly Train 小遊戲咁）：main.js 見到 bunker.active 就畫 bunker.scene / bunker.view，唔郁 Hub 嘅玩家。
// 轉頭照用 Hub 嘅滑鼠（player.controls 轉 ctx.mainCamera），呢度每格抄個方向。
//
// 兩個地方：
//   🏠 大堂（lobby.js）：難度台（E 出發）、🧊 Frozen Shop、🎭 Class Stall、🚂 返 Hub
//   🏙️ 結冰城市（city.js + monsters.js + gunHand.js + inventoryUI.js）：一局生存
//
// 存檔：state.iceBalls（❄️）、state.bunker = { cls, classes: [], best: { easy, medium, hard }（最遠幾多米）, wins: {}, runs, radioDone, perks: {} }
// 測試（console）：game.bunker.enter()、game.bunker.start('easy')、game.bunker.dist(900)、game.bunker.god = true、game.bunker.give('awm')、
//                  game.bunker.ice(5000)、game.bunker.win()、game.bunker.die()

import * as THREE from 'three';
import './bunker.css';
import { state, save } from '../state.js';
import { addSounds } from '../sound.js';
import { touchInput } from '../player.js';
import { addCanes, addPetals } from '../winterCurrency.js';
import { BUNKER_LOBBY, LOBBY_ARRIVE, CITY, RUN_MODES, RUN_MODE_ORDER, finishZ } from './shape.js';
import { raycastBoxes } from './collide.js';
import { ITEMS, LOOT_TABLES, syncWeaponItems } from './items.js';
import { GUNS, MELEES, ATTACHMENTS, AMMO_TYPES } from '../data/bunkerGuns.js';
import { BUNKER_CLASSES, BUNKER_CLASS_ORDER } from '../data/bunkerClasses.js';
import { FROZEN_SHOP, XMAS_CRATE, RUN_REWARDS, BUNKER_KO_KEEP, HUNGER_DRAIN, STARVE_DAMAGE } from '../data/frozenShop.js';
import { createFps } from './fps.js';
import { buildLobby } from './lobby.js';
import { createCity } from './city.js';
import { createIceMonsters } from './monsters.js';
import { createGunHand } from './gunHand.js';
import { createBunkerInventory } from './inventoryUI.js';
import { short } from '../format.js';

const PI = Math.PI;
const $ = (s, root = document) => root.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rand(a, b + 1));
const clamp = THREE.MathUtils.clamp;

addSounds({
  bkStep: (t, { noise }) => noise(t, 0.06, { vol: 0.05, freq: 900, type: 'lowpass' }),
  bkJump: (t, { noise }) => noise(t, 0.1, { vol: 0.06, freq: 600, type: 'lowpass' }),
  bkLand: (t, { noise, tone }) => { noise(t, 0.12, { vol: 0.1, freq: 400, type: 'lowpass' }); tone(80, t, 0.1, { type: 'sine', vol: 0.08 }); },
  bkSlide: (t, { noise }) => noise(t, 0.6, { vol: 0.07, freq: 2200, type: 'bandpass', q: 0.8 }),
  bkHurt: (t, { tone, noise }) => { tone(220, t, 0.15, { type: 'square', vol: 0.06, slide: 0.6 }); noise(t, 0.1, { vol: 0.08, freq: 800 }); },
  bkHeal: (t, { arp }) => arp(t, [523, 659, 784, 1046], 0.07, { type: 'sine', vol: 0.12 }),
  bkEat: (t, { noise }) => { for (let i = 0; i < 4; i++) noise(t + i * 0.13, 0.06, { vol: 0.07, freq: 1500, type: 'bandpass' }); },
  bkRadio: (t, { noise, tone }) => { noise(t, 0.18, { vol: 0.05, freq: 3000, type: 'bandpass', q: 2 }); tone(1200, t + 0.15, 0.05, { type: 'square', vol: 0.03 }); },
  bkChest: (t, { tone, noise }) => { noise(t, 0.15, { vol: 0.08, freq: 500 }); tone(300, t + 0.1, 0.25, { type: 'triangle', vol: 0.08, slide: 1.4 }); },
  bkIce: (t, { arp }) => arp(t, [1568, 2093], 0.05, { type: 'sine', vol: 0.07 }),
  bkWin: (t, { arp }) => arp(t, [523, 659, 784, 1046, 1318, 1568], 0.11, { type: 'triangle', vol: 0.18 }),
  bkDie: (t, { tone }) => { tone(330, t, 0.5, { type: 'sawtooth', vol: 0.08, slide: 0.4 }); tone(220, t + 0.3, 0.8, { type: 'sine', vol: 0.1, slide: 0.5 }); },
  bkBoom: (t, { noise, tone }) => { noise(t, 0.8, { vol: 0.3, freq: 300, type: 'lowpass' }); tone(60, t, 0.6, { type: 'sine', vol: 0.25, slide: 0.5 }); },
  bkAbility: (t, { arp, noise }) => { arp(t, [392, 587, 784], 0.06, { type: 'square', vol: 0.08 }); noise(t, 0.3, { vol: 0.06, freq: 2500, type: 'highpass' }); },
});

// ---------- 存檔 ----------
function B() {
  if (!state.bunker) state.bunker = {};
  const b = state.bunker;
  b.classes ??= ['starter'];
  b.cls ??= 'starter';
  b.best ??= {};
  b.wins ??= {};
  b.runs ??= 0;
  b.perks ??= {};
  state.iceBalls ??= 0;
  return b;
}

// ---------- 📦 抽 Loot ----------
function pickWeighted(list, w = (x) => x.weight ?? 1) {
  const total = list.reduce((s, x) => s + Math.max(0, w(x)), 0);
  let r = Math.random() * total;
  for (const x of list) if ((r -= Math.max(0, w(x))) <= 0) return x;
  return list[list.length - 1];
}
function rollSpecial(tag, lucky) {
  const luckW = (rarity) => (lucky ? { Common: 0.6, Uncommon: 1, Rare: 1.6, Epic: 2.2, Legendary: 3 }[rarity] || 1 : 1);
  if (tag === '@gun') {
    const [id] = pickWeighted(Object.entries(GUNS).filter(([, g]) => g.weight > 0), ([, g]) => g.weight * luckW(g.rarity));
    const g = GUNS[id];
    return { id, n: 1, ammo: Math.ceil(g.mag * rand(0.3, 1)), att: g.scope ? { scope: g.scope } : {} };
  }
  if (tag === '@melee') {
    const [id] = pickWeighted(Object.entries(MELEES).filter(([, m]) => (m.weight ?? 1) > 0), ([, m]) => (m.weight ?? 1) * luckW(m.rarity));
    return { id, n: 1 };
  }
  if (tag === '@attachment') {
    const [id] = pickWeighted(Object.entries(ATTACHMENTS).filter(([, a]) => (a.weight ?? 1) > 0), ([, a]) => (a.weight ?? 1) * luckW(a.rarity));
    return id ? { id, n: 1 } : null;
  }
  return null;
}
export function rollLoot(kind, { lucky = false, ammoFor = [], ammoMul = 1, lootMul = 1 } = {}) {
  const T = LOOT_TABLES[kind] || LOOT_TABLES.chest;
  let rolls = ri(T.rolls[0], T.rolls[1]);
  if (lucky) rolls += 1;
  rolls = Math.round(rolls * lootMul);
  const out = [];
  for (let i = 0; i < rolls; i++) {
    const [id, , a, b] = pickWeighted(T.table, (e) => e[1]);
    let st;
    if (id === '@ammo') {
      // 彈藥：一半機會係你身上槍嘅彈
      const types = Object.keys(AMMO_TYPES).filter((t) => t !== 'fuel');
      const t = ammoFor.length && Math.random() < 0.6 ? ammoFor[ri(0, ammoFor.length - 1)] : types[ri(0, types.length - 1)];
      st = { id: t, n: Math.max(1, Math.round(AMMO_TYPES[t].box * rand(0.7, 1.4) * ammoMul)) };
    } else if (id.startsWith('@')) st = rollSpecial(id, lucky);
    else st = { id, n: ri(a, b) };
    if (st && ITEMS[st.id]) out.push(st);
  }
  return out;
}

// 👀 視野（2026-12-06 Issue #33 小朋友：「add further fov」：72 → 85，睇得闊啲）
const BUNKER_FOV = 85;

export function createBunker(ctx) {
  const { mainCamera, controls, play, showLoading } = ctx;
  const popup = (t) => ctx.popup(t, { bunker: true });
  const announce = (t) => ctx.announce(t, { bunker: true });
  syncWeaponItems();
  const S = {
    active: false,
    where: 'off', // 'lobby' | 'run' | 'results'
    god: false,
    scene: new THREE.Scene(),
    view: new THREE.PerspectiveCamera(BUNKER_FOV, window.innerWidth / window.innerHeight, 0.05, 600),
  };
  const scene = S.scene;
  const view = S.view;
  scene.add(view);
  const SKY = new THREE.Color(0xbfd3e6);
  scene.background = SKY.clone();
  scene.fog = new THREE.Fog(SKY.getHex(), 40, 190);
  window.addEventListener('resize', () => {
    view.aspect = window.innerWidth / window.innerHeight;
    view.updateProjectionMatrix();
  });

  // 城市燈（跟住玩家，影先清楚）
  const runHemi = new THREE.HemisphereLight(0xd6e6ff, 0x6b7f99, 1.05);
  const runSun = new THREE.DirectionalLight(0xfff1e0, 1.4);
  // ⚡ 2026-12-06「too laggy」：城市 mesh 冇 receiveShadow，影係白做（每格多畫一次 2048 影圖）→ 熄咗
  runSun.castShadow = false;
  runSun.shadow.mapSize.set(1024, 1024);
  Object.assign(runSun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 160 });
  runSun.shadow.bias = -0.0006;
  const runLights = new THREE.Group();
  runLights.add(runHemi, runSun, runSun.target);
  runLights.visible = false;
  scene.add(runLights);

  // 落雪（跟住鏡頭）
  const SNOW_N = 1400;
  const snowPos = new Float32Array(SNOW_N * 3);
  const snowSeed = Array.from({ length: SNOW_N }, () => [rand(-40, 40), rand(0, 26), rand(-40, 40), rand(0.6, 1.4), rand(0, 6)]);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, opacity: 0.9, depthWrite: false }));
  snow.frustumCulled = false;
  scene.add(snow);

  // ---------- 模組 ----------
  const fps = createFps();
  let lobby = null;
  let city = null;
  let mobs = null;
  const hand = createGunHand({ camera: view, scene, play });
  const inv = createBunkerInventory({
    play,
    classId: () => B().cls,
    className: (id) => `${BUNKER_CLASSES[id]?.emoji || ''} ${BUNKER_CLASSES[id]?.name || id}`,
    mobile: () => !!ctx.isMobile?.(),
  });

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.id = 'bk-hud';
  hud.hidden = true;
  hud.innerHTML = `
    <div id="bk-scope"></div><div id="bk-hurt"></div><div id="bk-frost"></div>
    <div id="bk-cross"><i></i><i></i><i></i><i></i><i class="dot"></i></div><div id="bk-hit"></div>
    <div id="bk-lobby-top" class="glass"></div>
    <div id="bk-progress" class="glass"><div class="t"></div><div class="track"><i></i></div><div class="stats"></div></div>
    <div id="bk-vitals" class="glass">
      <div class="cls"><span class="cn"></span><span class="arm"></span></div>
      <div class="row"><span>❤️</span><div class="bar hp"><i></i></div><b class="hpn"></b></div>
      <div class="row"><span>🍗</span><div class="bar food"><i></i></div><b class="fn"></b></div>
    </div>
    <div id="bk-ammo" class="glass"><div class="n"></div><div class="name"></div><div class="rl"></div></div>
    <div id="bk-ability" class="glass"><span class="e"></span><div class="cd"></div><span class="souls"></span><span class="k">F</span></div>
    <div id="bk-radio" class="glass" hidden><span class="ic">📻</span><div class="who">RANGER HQ • WALKIE-TALKIE</div><div class="txt"></div><div class="more">E / click ▸</div></div>
    <div id="bk-prompt" class="glass" hidden></div>
    <div id="bk-use" hidden><i></i></div>
    <div id="bk-feed"></div>
    <button id="bk-giveup" class="glass" hidden>🏳️ Give up (keep half ❄️)</button>
    <div id="bk-touch" hidden>
      <button data-k="reload">🔄<br>RLD</button><button data-k="aim">🎯<br>AIM</button><button data-k="fire" class="fire">🔥<br>FIRE</button>
      <button data-k="inv">🎒<br>BAG</button><button data-k="slide">🛷<br>SLIDE</button><button data-k="use">✋<br>USE</button>
    </div>`;
  document.body.appendChild(hud);
  const H = {
    scope: $('#bk-scope', hud), hurt: $('#bk-hurt', hud), frost: $('#bk-frost', hud), cross: $('#bk-cross', hud), hit: $('#bk-hit', hud),
    lobbyTop: $('#bk-lobby-top', hud), progress: $('#bk-progress', hud), vitals: $('#bk-vitals', hud), ammo: $('#bk-ammo', hud),
    ability: $('#bk-ability', hud), radio: $('#bk-radio', hud), prompt: $('#bk-prompt', hud), use: $('#bk-use', hud), feed: $('#bk-feed', hud),
    giveup: $('#bk-giveup', hud), touch: $('#bk-touch', hud),
  };
  const feed = (text) => {
    const d = document.createElement('div');
    d.textContent = text;
    H.feed.prepend(d);
    setTimeout(() => d.remove(), 3000);
    while (H.feed.children.length > 6) H.feed.lastChild.remove();
  };
  let hitT = 0;
  const hitMarker = (kind) => {
    H.hit.className = `on ${kind || ''}`;
    hitT = kind === 'kill' ? 0.35 : 0.12;
  };

  // ---------- 輸入 ----------
  const keys = new Set();
  const pressed = new Set();
  let mouseL = false;
  let mouseR = false;
  let mouseLPressed = false;
  const touchBtn = { fire: false, aim: false };
  const gameKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'ControlLeft', 'KeyE', 'KeyF', 'KeyR', 'KeyQ', 'KeyG', 'KeyI', 'KeyP', 'KeyJ', 'KeyH', 'KeyB', 'KeyT', 'KeyM', 'KeyK', 'Tab', 'Backquote',
    'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  // capture：main.js 嘅快捷鍵（P、I、Q、Shift lock…）喺 Bunker 入面唔好做嘢
  window.addEventListener('keydown', (e) => {
    if (!S.active || panelOpen()) return;
    if (!gameKeys.has(e.code)) return;
    e.stopImmediatePropagation();
    if (e.code === 'Tab') e.preventDefault();
    if (inv.isOpen) {
      // 2026-12-06 Issue #33：唔使撳 ✕：E／Tab／`（同 Esc，inventoryUI 自己聽）再撳就閂；撳 WASD 行開都閂，即刻行得
      const walk = MOVE_KEYS.has(e.code) && !e.repeat;
      if (e.code === 'Tab' || e.code === 'Backquote' || (e.code === 'KeyE' && !e.repeat) || walk) closeInv();
      if (!walk) return; // 背包自己聽 R / F / 1–9
    }
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }, true);
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (S.active && gameKeys.has(e.code)) e.stopImmediatePropagation();
  }, true);
  // 2026-12-06 Issue #33「you cant rotate your camera in the 1 km zombie game」：
  //   Bunker 入面 Shift = 跑（main.js 嘅 Shift Lock 收咗），所以喺 Hub 熄咗 Shift Lock（freeMode）或者滑鼠鎖唔見咗
  //   （例如閂背包時鎖唔返）就冇辦法再鎖滑鼠 → 滑鼠轉唔到鏡頭、又射唔到。而家：撳畫面就鎖返；入大堂／開局都會鎖。
  const grabMouse = () => {
    if (controls.virtual || ctx.isMobile?.()) return;
    controls.freeMode = false;
    if (!controls.isLocked) controls.lock();
  };
  const onBunkerUi = (t) => !!t?.closest?.('button, input, a, #bk-radio, .bk-panel, #loading-screen, .bi-root');
  window.addEventListener('mousedown', (e) => {
    if (!S.active || inv.isOpen || panelOpen()) return;
    if (!controls.isLocked && !controls.virtual) {
      if (S.where === 'off' || controls.dragLook || onBunkerUi(e.target) || !document.getElementById('start')?.hidden) return;
      e.stopImmediatePropagation();
      grabMouse();
      return;
    }
    e.stopImmediatePropagation();
    if (e.button === 0) {
      mouseL = true;
      mouseLPressed = true;
    }
    if (e.button === 2) mouseR = true;
  }, true);
  // 卡機（城市好重，FPS 低）時 Chrome 會將幾下 mousemove 合埋一下：movementX 大過 MouseLook 嘅 MAX_MOUSE_JUMP（250）
  //   就會當「假大跳」丟咗 → 轉唔到頭。呢度用 getCoalescedEvents() 拆返逐下（逐下細 = 真嘅郁），自己轉。
  window.addEventListener('mousemove', (e) => {
    if (!S.active || !controls.isLocked || controls.virtual || controls.skip > 0) return;
    if (Math.abs(e.movementX) <= 250 && Math.abs(e.movementY) <= 250) return; // 正常：MouseLook 自己搞
    const parts = e.getCoalescedEvents?.() || [];
    if (parts.length < 2) return; // 真係得一下大跳 = Chrome 假嘢，MouseLook 會丟咗佢
    let dx = 0;
    let dy = 0;
    for (const p of parts) {
      if (Math.abs(p.movementX) > 250 || Math.abs(p.movementY) > 250) continue;
      dx += p.movementX;
      dy += p.movementY;
    }
    e.stopImmediatePropagation();
    controls.look(dx, dy, 0.0022); // = player.js MOUSE_SENSITIVITY（look() 會乘 sensMul）
  }, true);
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseL = false;
    if (e.button === 2) mouseR = false;
    if (S.active) e.stopImmediatePropagation();
  }, true);
  window.addEventListener('wheel', (e) => {
    if (!S.active || S.where !== 'run' || inv.isOpen) return;
    e.stopImmediatePropagation();
    inv.scroll(e.deltaY > 0 ? 1 : -1);
  }, { capture: true, passive: true });
  H.touch.addEventListener('pointerdown', (e) => {
    const k = e.target.closest('button')?.dataset.k;
    if (!k) return;
    e.preventDefault();
    if (k === 'fire') { touchBtn.fire = true; mouseLPressed = true; }
    else if (k === 'aim') touchBtn.aim = !touchBtn.aim;
    else if (k === 'reload') pressed.add('KeyR');
    else if (k === 'inv') openInv(null);
    else if (k === 'slide') pressed.add('KeyC');
    else if (k === 'use') pressed.add('KeyE');
  });
  H.touch.addEventListener('pointerup', (e) => {
    if (e.target.closest('button')?.dataset.k === 'fire') touchBtn.fire = false;
  });
  H.ability.addEventListener('pointerdown', () => pressed.add('KeyF'));
  H.giveup.addEventListener('click', () => endRun(false, true));
  H.radio.addEventListener('pointerdown', () => radioNext());

  // ---------- 面板（Shop / Classes / 結果）----------
  const panel = document.createElement('div');
  panel.className = 'bk-panel';
  panel.hidden = true;
  document.body.appendChild(panel);
  const panelOpen = () => !panel.hidden;
  let panelWalkAway = false; // 商店／職業攤：撳 WASD（行開）都會閂
  function showPanel(html, onClick, cardClass = '', { walkAway = false } = {}) {
    panel.innerHTML = `<div class="card ${cardClass}">${html}</div>`;
    panel.hidden = false;
    panelWalkAway = walkAway;
    ctx.quietUnlock?.();
    panel.onclick = (e) => {
      if (e.target === panel || e.target.closest('.close')) return closePanel();
      onClick?.(e);
    };
  }
  function closePanel() {
    if (panel.hidden) return;
    panel.hidden = true;
    play('click');
    if (!ctx.isMobile?.()) controls.freeMode = false;
    ctx.relock?.();
    S.afterPanel?.();
    S.afterPanel = null;
  }
  // 2026-12-06 Issue #33「you dont need to press x just close it without the x」：Esc／E／Tab 閂；商店／職業攤撳 WASD 行開都閂
  window.addEventListener('keydown', (e) => {
    if (!S.active || panel.hidden) return;
    const walk = panelWalkAway && MOVE_KEYS.has(e.code) && !e.repeat;
    if (e.code === 'Escape' || e.code === 'Tab' || (e.code === 'KeyE' && !e.repeat) || walk) {
      e.stopImmediatePropagation();
      e.preventDefault();
      closePanel();
      if (walk) keys.add(e.code); // 即刻行得
    }
  }, true);
  const money = () => `<span>❄️ ${short(state.iceBalls || 0)} Ice Balls</span><span>🍭 ${short(state.candyCanes || 0)} Candy Canes</span>`;

  // 🧊 Frozen Shop（2026-12-06 Issue #33 小朋友：「the shop ui in the bunker is ugly」→ 重做：分頁、大卡、價錢膠囊、大掣）
  const SHOP_TABS = [
    { id: 'all', emoji: '✨', name: 'All' },
    { id: 'gear', emoji: '💎', name: 'Shards', hint: 'Goes to 🎒 Inventory → Gears in the Hub' },
    { id: 'crate', emoji: '🎁', name: 'Crates', hint: 'Opens right away!' },
    { id: 'perk', emoji: '🎒', name: 'Run Supplies', hint: 'You start your NEXT run with these' },
  ];
  const SHOP_TAG = { gear: '💎 Shard', crate: '🎁 Opens now', perk: '🎒 Next run' };
  let shopTab = 'all';
  function openShop() {
    const b = B();
    const draw = () => {
      const scroll = panel.querySelector('.card')?.scrollTop || 0;
      const ice = state.iceBalls || 0;
      const canes = state.candyCanes || 0;
      const list = FROZEN_SHOP.filter((it) => shopTab === 'all' || it.kind === shopTab);
      const tabs = SHOP_TABS.map((t) => {
        const n = t.id === 'all' ? FROZEN_SHOP.length : FROZEN_SHOP.filter((it) => it.kind === t.id).length;
        return n ? `<button class="fs-tab ${shopTab === t.id ? 'on' : ''}" data-tab="${t.id}">${t.emoji} ${t.name} <i>${n}</i></button>` : '';
      }).join('');
      const ready = FROZEN_SHOP.filter((it) => it.kind === 'perk' && b.perks[it.id]);
      const readyBar = ready.length
        ? `<div class="fs-ready"><b>🎒 Packed for your next run:</b>${ready.map((it) => `<span>${it.emoji} ${it.name} ×${b.perks[it.id]}</span>`).join('')}</div>`
        : '';
      const cards = list.map((it) => {
        const have = it.kind === 'perk' ? b.perks[it.id] || 0 : 0;
        const full = it.kind === 'perk' && have >= it.max;
        const needIce = Math.max(0, it.ice - ice);
        const needCanes = Math.max(0, (it.canes || 0) - canes);
        const can = !needIce && !needCanes && !full;
        const price = [
          it.ice ? `<span class="fs-cost ${needIce ? 'short' : ''}">❄️ ${short(it.ice)}</span>` : '',
          it.canes ? `<span class="fs-cost ${needCanes ? 'short' : ''}">🍭 ${short(it.canes)}</span>` : '',
        ].join('');
        const pips = it.kind === 'perk'
          ? `<div class="fs-pips" title="Packed for next run">${Array.from({ length: it.max }, (_, i) => `<i class="${i < have ? 'on' : ''}"></i>`).join('')}<span>${have}/${it.max} packed</span></div>`
          : '';
        const isNew = /^NEW!/.test(it.desc);
        const desc = it.desc.replace(/^NEW!\s*/, '');
        const btn = full
          ? '<button class="fs-buy done" disabled>✔ Fully packed</button>'
          : can
            ? `<button class="fs-buy" data-buy="${it.id}">BUY</button>`
            : `<button class="fs-buy" disabled>Need ${[needIce ? `❄️ ${short(needIce)}` : '', needCanes ? `🍭 ${short(needCanes)}` : ''].filter(Boolean).join(' + ')} more</button>`;
        return `<div class="fs-card k-${it.kind} ${can ? 'can' : ''} ${full ? 'full' : ''}" data-id="${it.id}">
          ${isNew ? '<span class="fs-new">NEW!</span>' : ''}
          <div class="fs-icon"><span>${it.emoji}</span></div>
          <div class="fs-name">${it.name}</div>
          <div class="fs-tag">${SHOP_TAG[it.kind] || ''}</div>
          <div class="fs-desc">${desc}</div>
          ${pips}
          <div class="fs-price">${price}</div>
          ${btn}
        </div>`;
      }).join('');
      const hint = SHOP_TABS.find((t) => t.id === shopTab)?.hint;
      showPanel(`<div class="fs-head">
          <div class="fs-title"><h2>🧊 Frozen Shop</h2><div class="fs-sub">Spend the Ice Balls you get from ice monsters!</div></div>
          <div class="fs-wallet"><span class="fs-coin ice">❄️ <b>${short(ice)}</b><small>Ice Balls</small></span><span class="fs-coin cane">🍭 <b>${short(canes)}</b><small>Candy Canes</small></span></div>
          <button class="close" aria-label="Close">✕</button>
        </div>
        <div class="fs-tabs">${tabs}</div>
        ${hint ? `<div class="fs-hint">${hint}</div>` : ''}
        ${readyBar}
        <div class="fs-grid">${cards}</div>`, (e) => {
        const tab = e.target.closest('[data-tab]')?.dataset.tab;
        if (tab && tab !== shopTab) {
          shopTab = tab;
          play('click');
          return draw();
        }
        const id = e.target.closest('[data-buy]')?.dataset.buy;
        if (id && buy(id)) {
          draw();
          panel.querySelector(`.fs-card[data-id="${id}"]`)?.classList.add('bought');
        }
      }, 'fs-shop', { walkAway: true });
      const c = panel.querySelector('.card');
      if (c) c.scrollTop = scroll;
    };
    draw();
  }
  function buy(id) {
    const it = FROZEN_SHOP.find((x) => x.id === id);
    const b = B();
    if (!it || (state.iceBalls || 0) < it.ice || (state.candyCanes || 0) < it.canes) return false;
    state.iceBalls -= it.ice;
    state.candyCanes = (state.candyCanes || 0) - it.canes;
    if (it.kind === 'gear') {
      state.gears ??= [];
      state.gears.push({ type: it.gear });
      popup(`${it.emoji} You got a ${it.name}! Open 🎒 Inventory → Gears in the Hub to use it.`);
    } else if (it.kind === 'perk') {
      b.perks[it.id] = (b.perks[it.id] || 0) + 1;
      popup(`${it.emoji} ${it.name} ready for your next run!`);
    } else if (it.kind === 'crate') openXmasCrate();
    play('coin');
    save();
    return true;
  }
  function openXmasCrate(times = 1) {
    let canes = 0, petals = 0, ice = 0, aurora = 0;
    for (let i = 0; i < times; i++) {
      canes += ri(...XMAS_CRATE.canes);
      petals += ri(...XMAS_CRATE.petals);
      ice += ri(...XMAS_CRATE.ice);
      if (Math.random() < XMAS_CRATE.auroraChance) aurora++;
    }
    addCanes(canes);
    const gotPetals = addPetals(petals);
    state.iceBalls += ice;
    if (aurora) {
      state.gears ??= [];
      for (let i = 0; i < aurora; i++) state.gears.push({ type: 'shard_aurora' });
    }
    save();
    const txt = `🎁 Christmas Crate: +${canes} 🍭  +${typeof gotPetals === 'number' ? gotPetals : petals} 🌸  +${ice} ❄️${aurora ? `  +${aurora} 🌠 AURORA SHARD!` : ''}`;
    popup(txt);
    return { canes, petals, ice, aurora };
  }

  function openClasses() {
    const b = B();
    const draw = () => {
      const items = BUNKER_CLASS_ORDER.map((id) => {
        const c = BUNKER_CLASSES[id];
        const own = b.classes.includes(id);
        const sel = b.cls === id;
        const btn = sel ? '<button class="on" disabled>✔ Equipped</button>' : own ? `<button data-eq="${id}">Equip</button>` : `<button data-buy="${id}" ${(state.iceBalls || 0) >= c.cost ? '' : 'disabled'}>❄️ ${c.cost}</button>`;
        return `<div class="item ${sel ? 'sel' : ''}" style="border-left:4px solid ${c.color}"><div class="top"><span class="e">${c.emoji}</span>${c.name}</div>
          <div class="d">${c.desc}</div>
          <div class="stats"><span>❤️ ${c.hp}</span><span>👟 ${Math.round(c.speed * 100)}%</span>${c.armour ? `<span>🛡️ ${Math.round(c.armour * 100)}%</span>` : ''}${c.doubleJump ? '<span>🦘 Double jump</span>' : ''}</div>
          <div class="stats">${c.ability.emoji} <b>${c.ability.name}</b> (F, ${c.ability.cd}s): ${c.ability.desc}</div>${btn}</div>`;
      }).join('');
      showPanel(`<button class="close">✕</button><h2>🎭 Class Stall</h2><div class="sub">${money()}</div><div class="grid">${items}</div>`, (e) => {
        const eq = e.target.closest('[data-eq]')?.dataset.eq;
        const by = e.target.closest('[data-buy]')?.dataset.buy;
        if (eq) {
          b.cls = eq;
          play('click');
          save();
          draw();
        } else if (by) {
          const c = BUNKER_CLASSES[by];
          if ((state.iceBalls || 0) < c.cost) return;
          state.iceBalls -= c.cost;
          b.classes.push(by);
          b.cls = by;
          play('coin');
          popup(`${c.emoji} You unlocked the ${c.name} class!`);
          save();
          draw();
        }
      }, '', { walkAway: true });
    };
    draw();
  }

  // ---------- 📻 對講機 ----------
  let radioQ = [];
  let radioTyped = 0;
  let radioT = 0;
  function radio(lines) {
    radioQ.push(...lines);
    if (H.radio.hidden) radioNext(true);
  }
  function radioNext(first) {
    if (!first && radioTyped < (S.radioLine || '').length) {
      radioTyped = 1e9; // 打晒先
      return;
    }
    const line = radioQ.shift();
    if (!line) {
      H.radio.hidden = true;
      S.radioLine = '';
      return;
    }
    S.radioLine = line;
    radioTyped = 0;
    radioT = 7 + line.length * 0.03;
    H.radio.hidden = false;
    play('bkRadio');
  }

  // ---------- 一局嘅狀態 ----------
  const R = {
    mode: 'easy', hp: 100, maxHp: 100, food: 100, iceBalls: 0, kills: 0, souls: 0, cd: 0, startedAt: 0,
    regenLeft: 0, slowT: 0, slowMul: 1, hurtT: 0, invuln: 0, use: null, buff: {}, summons: [], walls: [], projectiles: [], fires: [],
    lucky: false, bestZ: 0,
  };
  const cls = () => BUNKER_CLASSES[B().cls] || BUNKER_CLASSES.starter;
  // ⚡ 手機或者畫質揀咗「低／最低」（G 掣，main.js 存喺 localStorage）
  const lowQuality = () => {
    if (ctx.isMobile?.()) return true;
    try {
      const q = localStorage.getItem('animal-rescue-quality');
      return q !== null && +q <= 1;
    } catch {
      return false;
    }
  };

  // 撞嘢：城市 / 大堂 + 自己起嘅牆
  const boxesNear = (x, z, r) => {
    const base = S.where === 'run' && city ? city.boxesNear(x, z, r) : lobby ? lobby.boxes : [];
    if (!R.walls.length) return base;
    return base.concat(R.walls.filter((w) => Math.abs(w.box.x0 - x) < r + 6 && Math.abs(w.box.z0 - z) < r + 6).map((w) => w.box));
  };
  const raycastWorld = (o, d, max, opts) => (city ? city.raycast(o, d, max, opts) : raycastBoxes(o, d, max, boxesNear(o.x, o.z, max), opts));

  const player = {
    pos: fps.pos,
    eye: new THREE.Vector3(),
    alive: true,
    stealth: 0,
    hurt(amount, { from, kind } = {}) {
      if (!S.active || S.where !== 'run' || !player.alive || S.god || R.invuln > 0) return;
      let k = 1 - Math.min(0.85, (cls().armour || 0) + inv.armourValue());
      // 🛡 副手防暴盾：前面嚟嘅打少 40%
      if (inv.data.offhand?.id === 'riotShield' && from) {
        const dx = from.x - fps.pos.x;
        const dz = from.z - fps.pos.z;
        const fx = -Math.sin(yaw());
        const fz = -Math.cos(yaw());
        if ((dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1) > 0.3) k *= 0.6;
      }
      const dmg = amount * k;
      R.hp -= dmg;
      inv.damageArmour(amount * 0.3);
      R.hurtT = Math.min(1, R.hurtT + 0.35 + amount / 60);
      play('bkHurt');
      if (R.use) cancelUse();
      if (R.hp <= 0) die(kind);
    },
    slow(seconds, mult = 0.5) {
      R.slowT = Math.max(R.slowT, seconds);
      R.slowMul = Math.min(R.slowMul, mult);
    },
  };
  const yaw = () => {
    _e.setFromQuaternion(mainCamera.quaternion, 'YXZ');
    return _e.y;
  };
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');

  // ---------- 入 / 出 ----------
  async function enter() {
    if (S.active) return;
    await showLoading('🚂 Riding the Jolly Train to the Snowy Bunker...', async () => {
      if (!lobby) lobby = buildLobby(scene);
      lobby.group.visible = true;
    }, 2.2, { theme: 'winter', title: '❄️ Snowy Bunker', kicker: 'Jolly Train to' });
    S.active = true;
    document.body.classList.add('in-bunker', 'in-rodeo');
    toLobby();
    grabMouse(); // Hub 熄咗 Shift Lock 都要鎖返滑鼠（Bunker 入面 Shift = 跑）
    play('whistle');
    if (!B().visited) {
      B().visited = true;
      save();
      announce('❄️ Welcome to the SNOWY BUNKER!');
      setTimeout(() => radio(['Ranger! Welcome to the Snowy Bunker. 🥶', 'Pick a class at the 🎭 Class Stall, buy supplies at the 🧊 Frozen Shop…', '…then stand on a glowing platform and press E to head into the Frozen City!']), 1200);
    }
  }
  function toLobby() {
    S.where = 'lobby';
    runLights.visible = false;
    lobby.group.visible = true;
    // 大堂而家係室內（有天花）：霧 / 背景用 lobby.atmos（深色）
    const atm = lobby.atmos || { color: SKY.getHex(), near: 60, far: 260 };
    scene.fog.color.setHex(atm.color);
    scene.background.setHex(atm.color);
    scene.fog.near = atm.near;
    scene.fog.far = atm.far;
    view.far = 600;
    view.updateProjectionMatrix();
    fps.place(LOBBY_ARRIVE.x, 0, LOBBY_ARRIVE.z);
    mainCamera.rotation.set(0, LOBBY_ARRIVE.rotY, 0, 'YXZ');
    hand.equip(null);
    inv.showHotbar(false);
    inv.close();
    H.giveup.hidden = true;
    for (const m of RUN_MODE_ORDER) {
      const best = B().best[m];
      lobby.setPadText(m, B().wins[m] ? `🏆 Reached the Safe Zone ×${B().wins[m]}` : best ? `${(best / 1000).toFixed(2)} km` : '');
    }
  }
  function leave() {
    if (S.where === 'run') endRun(false, true, true);
    showLoading('🚂 Riding the Jolly Train back to the Hub...', async () => {}, 1.6, { theme: 'winter' }).then(() => {
      S.active = false;
      S.where = 'off';
      hud.hidden = true;
      document.body.classList.remove('in-bunker', 'in-rodeo');
      controls.sensMul = 1;
      ctx.goHome?.();
    });
  }

  // ---------- 🏙️ 開始一局 ----------
  async function startRun(mode) {
    const c = cls();
    const b = B();
    R.mode = mode;
    await showLoading(`❄️ Entering the Frozen City (${RUN_MODES[mode].name}, ${RUN_MODES[mode].km} km)...`, async () => {
      lobby.group.visible = false;
      city?.dispose();
      mobs?.dispose();
      city = createCity({ scene, mode, seed: Math.floor(Math.random() * 1e9) });
      mobs = createIceMonsters({ scene, play, boxesNear, raycastWorld, onShake: (k) => (R.shake = Math.max(R.shake || 0, k)) });
      mobs.onKill = onKill;
      mobs.setArea?.({ x0: CITY.x - CITY.halfW, x1: CITY.x + CITY.halfW, zStart: CITY.z0, zEnd: finishZ(mode), mode }); // ♻️ 附近補怪
      city.onChunk = (chunk) => mobs.spawnForChunk(chunk, mode, Math.max(0, (CITY.z0 - chunk.z0) / 1000));
      city.update(CITY.z0, 0, 0);
    }, 2.4, { theme: 'winter', title: '🏙️ Frozen City', kicker: 'Survive and reach' });
    // 背包：清晒（Hub 嘅嘢唔會唔見，呢度係另一個背包）
    const start = c.start.map((s) => ({ ...s }));
    for (const [pid, n] of Object.entries(b.perks)) {
      const p = FROZEN_SHOP.find((x) => x.id === pid);
      for (let i = 0; i < n && p; i++) {
        if (p.give) start.push(...p.give.map((s) => ({ ...s })));
        if (p.ammo) {
          const gun = start.find((s) => GUNS[s.id]);
          if (gun) start.push({ id: GUNS[gun.id].ammo, n: GUNS[gun.id].mag * p.ammo });
        }
      }
    }
    // 🎚️ 難度（shape.js RUN_MODES）：Easy 開局多啲彈、繃帶、食物
    const rm = RUN_MODES[mode];
    start.push(...(rm.startBonus || []).map((s) => ({ ...s })));
    if (rm.ammoMags) {
      const gun = start.find((s) => GUNS[s.id]);
      if (gun) start.push({ id: GUNS[gun.id].ammo, n: GUNS[gun.id].mag * rm.ammoMags });
    }
    R.lucky = !!b.perks.luckyCharm;
    b.perks = {};
    for (const s of start) if (GUNS[s.id] && s.ammo == null) s.ammo = GUNS[s.id].mag;
    inv.reset(start);
    inv.select(0);
    const hp0 = c.hp + (RUN_MODES[mode].hpBonus || 0);
    Object.assign(R, { hp: hp0, maxHp: hp0, food: 100, iceBalls: 0, kills: 0, souls: 0, cd: 0, regenLeft: 0, slowT: 0, slowMul: 1, hurtT: 0, invuln: 2, use: null, buff: {}, startedAt: performance.now(), bestZ: CITY.z0 });
    clearRunStuff();
    S.where = 'run';
    player.alive = true;
    runLights.visible = true;
    const atm = city.atmosphere || {};
    scene.fog.color.setHex(atm.fog ?? SKY.getHex());
    scene.background.setHex(atm.sky ?? atm.fog ?? SKY.getHex());
    // ⚡ 效能（Issue #33「too laggy」）：霧收近啲 + 鏡頭 far 跟霧（霧外面嘅段、冰怪唔使畫）；手機／低畫質再近啲
    const low = lowQuality();
    scene.fog.near = atm.near ?? 35;
    scene.fog.far = Math.min(atm.far ?? 175, low ? 140 : 190);
    view.far = scene.fog.far + 10;
    view.updateProjectionMatrix();
    mobs.hideDist = low ? 95 : 140;
    const sp = city.start || { x: CITY.x, z: CITY.z0 + 8 };
    fps.place(sp.x, sp.y || 0, sp.z);
    mainCamera.rotation.set(0, sp.rotY || 0, 0, 'YXZ');
    grabMouse();
    inv.showHotbar(true);
    equipSelected(true);
    H.giveup.hidden = false;
    b.runs++;
    save();
    announce(`${RUN_MODES[mode].emoji} Reach the SAFE ZONE: ${RUN_MODES[mode].km} km!`);
    radioQ = [];
    H.radio.hidden = true;
    const lines = ['📻 Ranger, do you copy? The Frozen City is full of ICE MONSTERS. 🧊'];
    if (!b.radioDone) {
      lines.push(
        '🎒 Your backpack is EMPTY here. Don\'t worry: you get all your Hub stuff back after this run!',
        '📦 Search buildings and chests (E) for guns, ammo, food and bandages. Tab opens your backpack. Shift-click moves stuff fast.',
        '🍗 Watch your hunger! You don\'t heal by yourself: use bandages and med kits (click with them in your hand).',
        '🏃 Shift = sprint, Space = jump / climb up ledges, C = slide. Right-click = aim. R = reload. F = class ability.',
        `🏁 The SAFE ZONE is ${RUN_MODES[mode].km} km north. Good luck, Ranger! Over and out. 📻`,
      );
      b.radioDone = true;
      save();
    } else lines.push(`🏁 Safe Zone: ${RUN_MODES[mode].km} km north. Stay warm! Over.`);
    radio(lines);
  }

  function clearRunStuff() {
    for (const s of R.summons) scene.remove(s.g);
    for (const w of R.walls) scene.remove(w.mesh);
    for (const p of R.projectiles) scene.remove(p.mesh);
    for (const f of R.fires) scene.remove(f.mesh);
    R.summons = [];
    R.walls = [];
    R.projectiles = [];
    R.fires = [];
  }

  function onKill({ type, pos, iceBalls, boss }) {
    const n = Math.max(1, Math.round(iceBalls || 1));
    R.iceBalls += n;
    R.kills++;
    if (B().cls === 'necro') R.souls = Math.min(20, R.souls + (boss ? 5 : 1));
    play('bkIce');
    hitMarker('kill');
    feed(`${boss ? '👑 ' : ''}❄️ +${n}  ${type?.name || 'Ice monster'} shattered!`);
    if (boss) {
      announce(`👑 ${type?.name || 'Boss'} defeated!`);
      // 👑 打低 Boss = 附近個 Boss 箱解鎖（city.js：boss 箱一開始 locked）
      let bc = null;
      for (const c of city?.chests || []) if (c.kind === 'boss' && c.locked && (!bc || Math.hypot(c.x - pos.x, c.z - pos.z) < Math.hypot(bc.x - pos.x, bc.z - pos.z))) bc = c;
      if (bc) {
        bc.locked = false;
        feed('👑 The BOSS LOOT chest is unlocked!');
      }
    }
  }

  function die(kind) {
    if (!player.alive) return;
    player.alive = false;
    R.hp = 0;
    play('bkDie');
    endRun(false, false);
  }

  function endRun(won, gaveUp = false, silent = false) {
    if (S.where !== 'run') return;
    const b = B();
    const mode = R.mode;
    const dist = Math.max(0, CITY.z0 - R.bestZ);
    b.best[mode] = Math.max(b.best[mode] || 0, Math.min(dist, RUN_MODES[mode].km * 1000));
    let ice = R.iceBalls;
    const rw = RUN_REWARDS[mode];
    let extra = '';
    if (won) {
      b.wins[mode] = (b.wins[mode] || 0) + 1;
      ice += rw.ice;
      addCanes(rw.canes);
      addPetals(rw.petals);
      const crate = openXmasCrate(rw.crates);
      let aurora = Math.random() < rw.auroraChance;
      if (aurora) {
        state.gears ??= [];
        state.gears.push({ type: 'shard_aurora' });
      }
      extra = `<div>🍭 +${rw.canes + crate.canes}</div><div>🌸 +${rw.petals + crate.petals}</div><div>🎁 ${rw.crates} Christmas Crate${rw.crates > 1 ? 's' : ''}</div>${aurora || crate.aurora ? '<div>🌠 AURORA SHARD!</div>' : ''}`;
      ice += crate.ice;
      play('bkWin');
    } else ice = Math.floor(ice * BUNKER_KO_KEEP);
    state.iceBalls = (state.iceBalls || 0) + ice;
    save();
    hand.equip(null);
    inv.close();
    inv.showHotbar(false);
    clearRunStuff();
    mobs?.clear();
    S.where = 'results';
    H.giveup.hidden = true;
    radioQ = [];
    H.radio.hidden = true;
    if (silent) return finishResults();
    const mins = ((performance.now() - R.startedAt) / 60000).toFixed(1);
    const title = won ? '🏁 YOU REACHED THE SAFE ZONE!' : gaveUp ? '🏳️ You gave up' : '🥶 You froze...';
    showPanel(`<div class="big">${title}</div>
      <div class="sub" style="justify-content:center">${RUN_MODES[mode].emoji} ${RUN_MODES[mode].name} • ${(Math.min(dist, RUN_MODES[mode].km * 1000) / 1000).toFixed(2)} / ${RUN_MODES[mode].km} km • ${R.kills} ice monsters • ${mins} min</div>
      <div class="rewards" style="justify-content:center"><div>❄️ +${ice} Ice Balls${won ? '' : ' (half kept)'}</div>${extra}</div>
      <button class="ok">Back to the Bunker</button>`, (e) => {
      if (e.target.closest('.ok')) closePanel();
    });
    S.afterPanel = finishResults;
  }
  function finishResults() {
    city?.dispose();
    mobs?.dispose();
    city = null;
    mobs = null;
    toLobby();
  }

  // ---------- 背包 ----------
  let invAt = null; // 開箱嗰陣企喺邊（行開／俾怪撞開 > INV_WALK_AWAY 米就自動閂）
  const INV_WALK_AWAY = 3;
  function openInv(chest) {
    if (S.where !== 'run') return;
    ctx.quietUnlock?.();
    inv.open(chest);
    invAt = chest ? { x: fps.pos.x, z: fps.pos.z } : null;
    hand.equip(null);
  }
  // 2026-12-06 Issue #33「you cant rotate your camera」：以前用 E／Tab 閂背包淨係 inv.close()，冇叫 onClose →
  //   滑鼠鎖冇鎖返、又冇「Click to play」畫面 → 成局轉唔到鏡頭、射唔到。而家點樣閂都會鎖返滑鼠。
  function afterInvClose() {
    invAt = null;
    controls.freeMode = false;
    ctx.relock?.();
    equipSelected(true);
  }
  function closeInv() {
    if (!inv.isOpen) return;
    inv.close();
    afterInvClose();
  }
  inv.onClose = afterInvClose; // ✕／Esc（inventoryUI 自己閂咗先叫）
  inv.onSelect = () => equipSelected();
  inv.onChange = () => equipSelected();
  inv.onUse = (i) => {
    const st = inv.data.slots[i] ?? null;
    const it = st && ITEMS[st.id];
    if (!it || (it.kind !== 'heal' && it.kind !== 'food')) return;
    applyConsumable(it);
    inv.consume(i);
  };
  let equipped = null;
  function equipSelected(force) {
    if (S.where !== 'run' || inv.isOpen) return;
    const st = inv.selected();
    if (!force && st === equipped) return;
    equipped = st;
    hand.equip(st || null);
  }

  // ---------- 醫 / 食 ----------
  function applyConsumable(it) {
    const c = cls();
    if (it.kind === 'heal') {
      const mul = c.healMul || 1;
      if (it.heal) {
        const cap = it.maxTo ? (R.maxHp * it.maxTo) / 100 : R.maxHp;
        R.hp = Math.min(Math.max(R.hp, cap), R.hp + it.heal * mul);
        if (it.heal >= 100) R.hp = R.maxHp;
      }
      if (it.regen) R.regenLeft += it.regen * mul;
      play('bkHeal');
      feed(`${it.emoji} ${it.name}`);
    } else {
      R.food = Math.min(100, R.food + it.food);
      play('bkEat');
      feed(`${it.emoji} +${it.food} food`);
    }
  }
  function startUse(st, idx) {
    const it = ITEMS[st.id];
    R.use = { idx, id: st.id, t: 0, dur: it.use || 2 };
    H.use.hidden = false;
    hand.playUse?.(R.use.dur, it.kind === 'food' ? 'food' : 'heal');
  }
  function cancelUse() {
    R.use = null;
    H.use.hidden = true;
    hand.cancelUse?.();
  }

  // ---------- 🔫 射擊 ----------
  const _o = new THREE.Vector3();
  const _d = new THREE.Vector3();
  hand.onShot = ({ origin, dirs, damage, headMult, range, kind, gunId }) => {
    if (S.where !== 'run') return;
    const dmgMul = (R.buff.overclock > 0 ? 2 : 1);
    let any = null;
    for (const dir of dirs) {
      const w = raycastWorld(origin, dir, range, { bullets: true });
      const m = mobs?.raycast(origin, dir, w ? w.dist : range);
      if (m) {
        const fall = 1 - Math.max(0, (m.dist / range - 0.6)) * 0.8;
        const dmg = damage * fall * (m.head ? headMult || 1 : 1) * dmgMul;
        const res = mobs.damage(m.monster, dmg, { head: m.head, from: fps.pos, kind: kind || 'bullet' });
        hand.impact(m.point, null, { monster: m.monster });
        any = res?.killed ? 'kill' : m.head ? 'head' : any || 'hit';
      } else if (w) hand.impact(w.point, w.normal, {});
    }
    if (any) hitMarker(any === 'hit' ? '' : any);
  };
  hand.onMelee = ({ origin, dir, range, arc, damage, heavy }) => {
    if (!mobs) return;
    let hit = null;
    for (const m of mobs.inRadius(origin, range + 1.2)) {
      _d.set(m.pos.x - origin.x, 0, m.pos.z - origin.z);
      const dist = _d.length();
      if (dist > range + (m.radius || 0.8)) continue;
      _d.normalize();
      const flat = Math.hypot(dir.x, dir.z) || 1;
      const dot = (_d.x * dir.x + _d.z * dir.z) / flat;
      if (dot < Math.cos(arc)) continue;
      const res = mobs.damage(m, damage * (heavy ? 1 : 1) * (R.buff.overclock > 0 ? 1.5 : 1), { from: fps.pos, kind: 'melee' });
      hand.impact(new THREE.Vector3(m.pos.x, (m.pos.y || 0) + 1.2, m.pos.z), null, { monster: m });
      hit = res?.killed ? 'kill' : hit || 'hit';
    }
    if (hit) hitMarker(hit === 'hit' ? '' : hit);
  };
  hand.onThrow = ({ id, origin, velocity }) => {
    const it = ITEMS[id];
    const idx = inv.selectedIndex;
    const st = inv.data.slots[idx];
    if (!st || st.id !== id) return;
    inv.consume(idx);
    throwThing(id, origin, velocity, it);
  };

  // ---------- 掟嘅嘢 + 技能嘅彈 ----------
  const projGeo = { grenade: new THREE.SphereGeometry(0.12, 10, 8), flare: new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), poisonDart: new THREE.ConeGeometry(0.03, 0.25, 6), boulder: new THREE.IcosahedronGeometry(1.1, 1) };
  const projMat = { grenade: new THREE.MeshStandardMaterial({ color: 0x33691e, roughness: 0.6 }), flare: new THREE.MeshStandardMaterial({ color: 0xff5722, emissive: 0xff3d00, emissiveIntensity: 2 }), poisonDart: new THREE.MeshStandardMaterial({ color: 0x76ff03, emissive: 0x33691e }), boulder: new THREE.MeshStandardMaterial({ color: 0xf1f6fb, roughness: 0.9, flatShading: true }) };
  function throwThing(id, origin, velocity, it, extra = {}) {
    const mesh = new THREE.Mesh(projGeo[id] || projGeo.grenade, projMat[id] || projMat.grenade);
    mesh.position.copy(origin);
    mesh.castShadow = true;
    scene.add(mesh);
    R.projectiles.push({ id, mesh, vel: velocity.clone(), t: 0, fuse: it?.fuse ?? 2, it: it || {}, bounces: 0, hits: new Set(), ...extra });
  }
  function explode(p, at, radius, damage, kind = 'explosion') {
    if (!mobs) return;
    for (const m of mobs.inRadius(at, radius)) {
      const d = Math.hypot(m.pos.x - at.x, m.pos.z - at.z);
      mobs.damage(m, damage * (1 - (d / radius) * 0.5), { from: at, kind });
    }
    const d = Math.hypot(fps.pos.x - at.x, fps.pos.z - at.z);
    if (kind === 'explosion' && d < radius) player.hurt(damage * 0.35 * (1 - d / radius), { from: at, kind });
    boom(at, radius, kind === 'fire' ? 0xff6d00 : 0xffcc80);
  }
  const boomMat = new THREE.MeshBasicMaterial({ color: 0xffcc80, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
  function boom(at, r, color) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), boomMat.clone());
    m.material.color.setHex(color);
    m.position.copy(at);
    scene.add(m);
    R.fires.push({ mesh: m, t: 0, life: 0.45, r, kind: 'boom' });
    play('bkBoom');
  }
  function updateProjectiles(dt) {
    for (let i = R.projectiles.length - 1; i >= 0; i--) {
      const p = R.projectiles[i];
      p.t += dt;
      p.vel.y -= (p.id === 'poisonDart' ? 4 : 18) * dt;
      const prev = p.mesh.position.clone();
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 8;
      const pos = p.mesh.position;
      const rad = p.id === 'boulder' ? 1.1 : 0.15;
      // 撞怪
      if (p.id === 'poisonDart' || p.id === 'boulder') {
        for (const m of mobs?.inRadius(pos, rad + 1) || []) {
          if (p.hits.has(m)) continue;
          p.hits.add(m);
          if (p.id === 'poisonDart') {
            mobs.damage(m, p.it.damage || 18, { from: fps.pos, kind: 'bullet' });
            mobs.damage(m, p.it.poison || 40, { from: fps.pos, kind: 'poison', over: 5 });
            hitMarker('');
            p.dead = true;
            break;
          } else {
            mobs.damage(m, 35, { from: pos, kind: 'boulder' });
            hitMarker('');
          }
        }
      }
      // 撞地 / 撞牆
      const dir = p.mesh.position.clone().sub(prev);
      const len = dir.length();
      const hitW = len > 0 ? raycastWorld(prev, dir.normalize(), len + rad, {}) : null;
      if (hitW || pos.y < rad) {
        if (p.id === 'poisonDart') p.dead = true;
        else if (p.id === 'boulder') {
          p.bounces++;
          p.hits.clear();
          if (hitW?.normal && Math.abs(hitW.normal.y) < 0.5) {
            p.vel.x *= -0.6;
            p.vel.z *= -0.6;
          }
          p.vel.y = Math.abs(p.vel.y) * 0.6 + 4;
          pos.y = Math.max(pos.y, rad);
          explode(p, pos, 3.2, 28, 'boulder');
          if (p.bounces >= 3) p.dead = true; // 彈 3 下就溶
        } else {
          p.vel.multiplyScalar(0.4);
          p.vel.y = Math.abs(p.vel.y) * 0.3;
          pos.y = Math.max(pos.y, rad);
          if (hitW?.normal && Math.abs(hitW.normal.y) < 0.5) p.vel.x *= -1, p.vel.z *= -1;
        }
      }
      if ((p.id === 'grenade' || p.id === 'flare') && p.t >= p.fuse) {
        explode(p, pos, p.it.radius || 5, p.it.damage || 100, p.id === 'flare' ? 'fire' : 'explosion');
        p.dead = true;
      }
      if (p.t > 12) p.dead = true;
      if (p.dead) {
        scene.remove(p.mesh);
        R.projectiles.splice(i, 1);
      }
    }
    for (let i = R.fires.length - 1; i >= 0; i--) {
      const f = R.fires[i];
      f.t += dt;
      if (f.kind === 'boom') {
        const k = f.t / f.life;
        f.mesh.scale.setScalar(f.r * (0.3 + k * 0.9));
        f.mesh.material.opacity = 0.8 * (1 - k);
      }
      if (f.t >= f.life) {
        if (f.mesh) scene.remove(f.mesh);
        R.fires.splice(i, 1);
      }
    }
  }

  // ---------- 🎭 職業技能（F）----------
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, roughness: 0.2, transparent: true, opacity: 0.85, emissive: 0x4fc3f7, emissiveIntensity: 0.3 });
  const spiritMat = new THREE.MeshStandardMaterial({ color: 0xb388ff, emissive: 0x7c4dff, emissiveIntensity: 1.4, transparent: true, opacity: 0.8 });
  function useAbility() {
    const c = cls();
    const ab = c.ability;
    if (R.cd > 0) return popup(`${ab.emoji} ${ab.name} ready in ${Math.ceil(R.cd)}s`);
    const fx = -Math.sin(yaw());
    const fz = -Math.cos(yaw());
    if (ab.id === 'summon' && R.souls < ab.souls) return popup(`💀 You need ${ab.souls} souls (beat more monsters)`);
    play('bkAbility');
    R.cd = ab.cd;
    switch (ab.id) {
      case 'dash':
        fps.vel.x = fx * 22;
        fps.vel.z = fz * 22;
        R.invuln = 0.4;
        break;
      case 'sprint':
        R.buff.sprint = 8;
        break;
      case 'heal':
        R.hp = Math.min(R.maxHp, R.hp + 50);
        play('bkHeal');
        break;
      case 'smoke':
        R.buff.smoke = 5;
        boom(fps.pos.clone().setY(1), 5, 0xcfd8dc);
        break;
      case 'wall': {
        const x = fps.pos.x + fx * 3;
        const z = fps.pos.z + fz * 3;
        const along = Math.abs(fx) > Math.abs(fz) ? 'z' : 'x';
        const w = along === 'x' ? 5 : 0.8;
        const d = along === 'x' ? 0.8 : 5;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, d), wallMat);
        mesh.position.set(x, 1.3, z);
        mesh.castShadow = true;
        scene.add(mesh);
        R.walls.push({ mesh, t: 30, box: { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: 0, y1: 2.6 } });
        break;
      }
      case 'overclock':
        R.buff.overclock = 8;
        break;
      case 'boulder': {
        const o = fps.pos.clone().setY(fps.pos.y + 1.6).addScaledVector(new THREE.Vector3(fx, 0, fz), 1.2);
        const v = new THREE.Vector3(fx * 16, 6, fz * 16);
        throwThing('boulder', o, v, {}, { fuse: 99 });
        break;
      }
      case 'stomp':
        explode(null, fps.pos.clone().setY(0.5), 7, 60, 'stomp');
        for (const m of mobs?.inRadius(fps.pos, 7) || []) m.knock?.(fps.pos, 9);
        break;
      case 'summon': {
        R.souls -= ab.souls;
        for (let i = 0; i < 2; i++) {
          const g = new THREE.Group();
          const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 1.2), spiritMat);
          body.position.y = 0.6;
          const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.5), spiritMat);
          head.position.set(0, 0.95, -0.7);
          g.add(body, head);
          g.position.set(fps.pos.x + (i ? 1.5 : -1.5), 0, fps.pos.z);
          scene.add(g);
          R.summons.push({ g, t: 25, bite: 0 });
        }
        break;
      }
      case 'inferno':
        explode(null, fps.pos.clone().setY(1), 8, 90, 'fire');
        break;
    }
  }
  function updateSummons(dt) {
    for (let i = R.summons.length - 1; i >= 0; i--) {
      const s = R.summons[i];
      s.t -= dt;
      s.bite -= dt;
      let target = null;
      let best = 25;
      for (const m of mobs?.inRadius(s.g.position, 25) || []) {
        const d = s.g.position.distanceTo(m.pos);
        if (d < best) (best = d), (target = m);
      }
      const goal = target ? target.pos : fps.pos;
      const dx = goal.x - s.g.position.x;
      const dz = goal.z - s.g.position.z;
      const d = Math.hypot(dx, dz);
      if (d > (target ? 1.4 : 3)) {
        s.g.position.x += (dx / d) * 9 * dt;
        s.g.position.z += (dz / d) * 9 * dt;
      }
      s.g.rotation.y = Math.atan2(-dx, -dz);
      s.g.position.y = Math.abs(Math.sin(performance.now() / 90)) * 0.15;
      if (target && d < 1.8 && s.bite <= 0) {
        s.bite = 0.6;
        mobs.damage(target, 22, { from: s.g.position, kind: 'summon' });
      }
      if (s.t <= 0) {
        scene.remove(s.g);
        R.summons.splice(i, 1);
      }
    }
    for (let i = R.walls.length - 1; i >= 0; i--) {
      R.walls[i].t -= dt;
      if (R.walls[i].t <= 0) {
        scene.remove(R.walls[i].mesh);
        R.walls.splice(i, 1);
      }
    }
  }

  // ---------- 箱 ----------
  function nearestChest() {
    if (!city?.chests) return null;
    let best = null;
    let bd = 2.6;
    for (const c of city.chests) {
      const d = Math.hypot(c.x - fps.pos.x, c.z - fps.pos.z);
      if (d < bd && Math.abs((c.y || 0) - fps.pos.y) < 2.2) (bd = d), (best = c);
    }
    return best;
  }
  function openChest(c) {
    if (!c.items) {
      const ammoFor = [...new Set(inv.data.slots.filter((s) => s && GUNS[s.id]).map((s) => GUNS[s.id].ammo))];
      c.items = rollLoot(c.kind, { lucky: R.lucky, ammoFor, ammoMul: cls().ammoMul || 1, lootMul: cls().lootMul || 1 });
      if (!c.opened) city.openChest?.(c);
      c.opened = true;
      play('bkChest');
    }
    const title = { chest: '📦 Supply Chest', ammo: '🟫 Ammo Crate', med: '🩹 Med Cabinet', food: '🥫 Food Box', weapon: '🔫 Weapon Locker', boss: '👑 Boss Loot' }[c.kind] || '📦 Chest';
    openInv({ title, items: c.items });
  }

  // ---------- 互動提示 ----------
  function interaction() {
    const pos = fps.pos;
    if (S.where === 'lobby') {
      const pad = lobby.padAt(pos);
      if (pad) return { prompt: `<kbd>E</kbd> ${RUN_MODES[pad.mode].emoji} Start ${RUN_MODES[pad.mode].name.toUpperCase()} run • ${RUN_MODES[pad.mode].km} km • ${cls().emoji} ${cls().name}`, action: () => startRun(pad.mode) };
      if (lobby.nearShop(pos)) return { prompt: '<kbd>E</kbd> 🧊 Frozen Shop', action: openShop };
      if (lobby.nearClasses(pos)) return { prompt: '<kbd>E</kbd> 🎭 Class Stall', action: openClasses };
      if (lobby.nearTrain(pos)) return { prompt: '<kbd>E</kbd> 🚂 Ride the Jolly Train back to the Hub', action: leave };
      return null;
    }
    if (S.where === 'run') {
      const c = nearestChest();
      if (c?.locked) return { prompt: '🔒👑 Beat the boss nearby to open this chest!' };
      if (c) return { prompt: `<kbd>E</kbd> ${c.opened ? 'Open again' : 'Search'} ${({ ammo: 'ammo crate', med: 'med cabinet', food: 'food box', weapon: 'weapon locker', boss: 'BOSS LOOT' })[c.kind] || 'chest'}`, action: () => openChest(c) };
    }
    return null;
  }

  // ---------- 每格 ----------
  let lastYaw = 0;
  function update(dt, time, { paused } = {}) {
    if (!S.active) return;
    hud.hidden = false;
    const inRun = S.where === 'run';
    H.lobbyTop.hidden = inRun;
    H.progress.hidden = !inRun;
    H.vitals.hidden = !inRun;
    H.ammo.hidden = !inRun || !hand.info;
    H.ability.hidden = !inRun;
    H.touch.hidden = !inRun || !ctx.isMobile?.();
    const frozen = paused || panelOpen() || S.where === 'results';
    if (!inRun) H.lobbyTop.innerHTML = `<span>❄️ ${short(state.iceBalls || 0)}</span><span>🍭 ${short(state.candyCanes || 0)}</span><span>${cls().emoji} ${cls().name}</span>`;

    // 鏡頭方向（Hub 滑鼠）
    const y = yaw();
    lastYaw = y;
    const busy = frozen || inv.isOpen;
    const input = {
      fwd: busy ? 0 : (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + (busy ? 0 : -touchInput.y || 0) * 0,
      side: busy ? 0 : (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || (ctx.isMobile?.() && Math.hypot(touchInput.x, touchInput.y) > 0.9),
      jumpPressed: !busy && (pressed.has('Space') || (touchInput.jump && !S.jumpWas)),
      crouch: !busy && (keys.has('KeyC') || keys.has('ControlLeft') || pressed.has('KeyC')),
      yaw: y,
      slowMul: R.slowT > 0 ? R.slowMul : 1,
    };
    S.jumpWas = touchInput.jump;
    if (!busy && Math.hypot(touchInput.x, touchInput.y) > 0.1) {
      input.fwd = touchInput.y;
      input.side = touchInput.x;
    }
    // 手機 touchInput.y：向上推 = 正（同 player.js 一樣）
    const c = cls();
    if (!frozen) {
      const speedMul = c.speed * (1 + inv.armourSpeed?.() || 1) * (R.buff.sprint > 0 ? 2 : 1) * (R.use ? 0.45 : 1) * (hand.aiming ? 0.6 : 1);
      const ev = fps.update(dt, input, boxesNear, { speedMul, doubleJump: !!c.doubleJump && inRun });
      for (const e of ev) {
        if (e === 'step') play('bkStep');
        else if (e === 'jump' || e === 'doubleJump' || e === 'mantle') play('bkJump');
        else if (e === 'slide') play('bkSlide');
        else if (e === 'land') {
          play('bkLand');
          if (inRun && fps.lastFall > 6) player.hurt((fps.lastFall - 6) * 6, { kind: 'fall' });
        }
      }
    }

    // 鏡頭
    view.position.set(fps.pos.x, fps.pos.y + fps.eyeY, fps.pos.z);
    view.quaternion.copy(mainCamera.quaternion);
    const hs = Math.hypot(fps.vel.x, fps.vel.z);
    if (fps.onGround && hs > 0.5 && !hand.aiming) {
      view.position.y += Math.sin(fps.bob * 2) * 0.035 * Math.min(1, hs / 6);
      view.position.x += Math.cos(fps.bob) * 0.02 * Math.min(1, hs / 6) * Math.cos(y);
    }
    if (fps.sliding > 0) view.rotateZ(0.06);
    if (R.shake > 0) {
      view.position.x += (Math.random() - 0.5) * R.shake * 0.25;
      view.position.y += (Math.random() - 0.5) * R.shake * 0.25;
      R.shake = Math.max(0, R.shake - dt * 2.5);
    }
    player.eye.copy(view.position);
    // FOV：瞄準 + 跑步
    const fovT = BUNKER_FOV * (hand.fovMul || 1) * (fps.sprinting && !hand.aiming ? 1.08 : 1);
    view.fov += (fovT - view.fov) * Math.min(1, dt * 14);
    view.updateProjectionMatrix();
    controls.sensMul = hand.aiming ? Math.max(0.25, hand.fovMul || 1) : 1;

    // 雪（城市自己有雪：淨係大堂用呢度嘅）
    snow.visible = !inRun && !lobby?.indoor; // 室內大堂唔落雪
    const sp = snowGeo.attributes.position.array;
    for (let i = 0; i < SNOW_N; i++) {
      const s = snowSeed[i];
      let yy = (s[1] - time * s[3] * 1.4) % 26;
      if (yy < 0) yy += 26;
      sp[i * 3] = view.position.x + s[0] + Math.sin(time * 0.7 + s[4]) * 0.8;
      sp[i * 3 + 1] = fps.pos.y + yy - 2;
      sp[i * 3 + 2] = view.position.z + s[2];
    }
    snowGeo.attributes.position.needsUpdate = true;

    // 互動
    if (inv.isOpen && invAt && Math.hypot(fps.pos.x - invAt.x, fps.pos.z - invAt.z) > INV_WALK_AWAY) closeInv(); // 行開／撞開咗：閂箱
    const it = frozen || inv.isOpen ? null : interaction();
    // 滑鼠冇鎖住（電腦）：話佢知撳一下畫面就轉得頭
    const needClick = !it && !frozen && !inv.isOpen && !controls.isLocked && !controls.virtual && !controls.dragLook && !ctx.isMobile?.();
    H.prompt.hidden = !it && !needClick;
    if (it) H.prompt.innerHTML = it.prompt;
    else if (needClick) H.prompt.innerHTML = '🖱️ Click to look around';
    if (pressed.has('KeyE') && it?.action && !frozen) {
      if (!H.radio.hidden && S.where === 'run' && !it) radioNext();
      else it.action();
    } else if (pressed.has('KeyE') && !H.radio.hidden) radioNext();

    // 對講機打字
    if (!H.radio.hidden) {
      radioTyped += dt * 55;
      const line = S.radioLine || '';
      H.radio.querySelector('.txt').textContent = line.slice(0, Math.floor(radioTyped));
      if (!frozen) radioT -= dt;
      if (radioT <= 0) radioNext(true);
    }

    if (S.where === 'lobby') {
      lobby.update(time);
      H.cross.classList.remove('hide');
    }
    if (inRun) updateRun(dt, time, frozen, input);
    if (hitT > 0 && (hitT -= dt) <= 0) H.hit.className = '';
    pressed.clear();
    mouseLPressed = false;
  }

  function updateRun(dt, time, frozen, input) {
    const c = cls();
    const pos = fps.pos;
    // 燈跟住
    runSun.position.set(pos.x + 25, pos.y + 50, pos.z + 15);
    runSun.target.position.set(pos.x, pos.y, pos.z);
    if (frozen) {
      hand.update(0, { reserve: (t) => inv.count(t), takeAmmo: () => 0 }, time);
      return;
    }
    // 城市 + 怪
    city.update(pos.z, dt, time);
    R.bestZ = Math.min(R.bestZ, pos.z);
    player.stealth = R.buff.smoke > 0 ? 1 : 0;
    mobs.update(dt, time, player);

    // 快捷欄
    for (let i = 1; i <= 9; i++) if (pressed.has(`Digit${i}`)) inv.select(i - 1);
    if (pressed.has('Tab') || pressed.has('Backquote')) openInv(null);
    if (pressed.has('KeyF')) useAbility();
    equipSelected();

    // 手上嘢：醫療 / 食物 = 撳住左鍵用
    const st = inv.selected();
    const itm = st && ITEMS[st.id];
    const fireHeld = mouseL || touchBtn.fire;
    if (itm && (itm.kind === 'heal' || itm.kind === 'food')) {
      if (fireHeld && !R.use) startUse(st, inv.selectedIndex);
      if (R.use) {
        if (!fireHeld || inv.selectedIndex !== R.use.idx) cancelUse();
        else {
          R.use.t += dt;
          H.use.querySelector('i').style.width = `${Math.min(100, (R.use.t / R.use.dur) * 100)}%`;
          if (R.use.t >= R.use.dur) {
            applyConsumable(itm);
            inv.consume(R.use.idx);
            cancelUse();
          }
        }
      }
    } else if (R.use) cancelUse();

    // 槍 / 近戰 / 掟
    hand.reloadMul = (c.reloadMul || 1);
    hand.rateMul = R.buff.overclock > 0 ? 1.5 : 1;
    hand.update(dt, {
      fireHeld: fireHeld && !R.use,
      firePressed: (mouseLPressed) && !R.use,
      aimHeld: mouseR || touchBtn.aim,
      reloadPressed: pressed.has('KeyR'),
      moving: Math.hypot(fps.vel.x, fps.vel.z) > 0.5,
      sprinting: fps.sprinting,
      sliding: fps.sliding > 0,
      airborne: !fps.onGround,
      reserve: (t) => inv.count(t),
      takeAmmo: (t, n) => {
        const got = inv.take(t, n);
        return got;
      },
    }, time);
    // 後座力（gunHand 計，加落 Hub 個滑鼠方向）
    const kick = hand.takeKick?.();
    if (kick && (kick.pitch || kick.yaw)) {
      _e.setFromQuaternion(mainCamera.quaternion, 'YXZ');
      _e.x = clamp(_e.x + kick.pitch, -1.45, 1.45);
      _e.y += kick.yaw;
      _e.z = 0;
      mainCamera.quaternion.setFromEuler(_e);
    }
    // 準星大細 = 散開
    const gap = 6 + ((hand.spread || 0) * (window.innerHeight / 2)) / Math.tan((view.fov * PI) / 360);
    const ls = H.cross.children;
    ls[0].style.top = `${-gap - 8}px`;
    ls[1].style.top = `${gap}px`;
    ls[2].style.left = `${-gap - 8}px`;
    ls[3].style.left = `${gap}px`;
    if (st && GUNS[st.id] && hand.info) {
      st.ammo = hand.info.inMag;
      const key = `${inv.selectedIndex}|${st.ammo}|${hand.info.reserve}`;
      if (key !== S.ammoKey) {
        S.ammoKey = key;
        inv.refresh?.(); // 快捷欄嘅「彈匣 / 後備」數字
      }
    }

    // 掟嘢、召喚、牆、火
    updateProjectiles(dt);
    updateSummons(dt);

    // 計時
    for (const k of Object.keys(R.buff)) R.buff[k] = Math.max(0, R.buff[k] - dt);
    R.cd = Math.max(0, R.cd - dt);
    R.invuln = Math.max(0, R.invuln - dt);
    R.slowT = Math.max(0, R.slowT - dt);
    if (R.slowT <= 0) R.slowMul = 1;
    // 肚餓（跑步餓快啲）；0 = 慢慢扣血
    R.food = Math.max(0, R.food - dt * HUNGER_DRAIN * (fps.sprinting ? 1.8 : 1) * (c.hungerMul || 1) * (RUN_MODES[R.mode].hungerMul ?? 1));
    if (R.food <= 0) player.hurt(STARVE_DAMAGE * dt, { kind: 'hunger' }), (R.hurtT = Math.max(R.hurtT, 0.15));
    // 回血：淨係 Healer（同 Warm Tea）
    if (c.regen && R.food > 20) R.hp = Math.min(R.maxHp, R.hp + c.regen * dt);
    if (R.regenLeft > 0) {
      const h = Math.min(R.regenLeft, 2 * dt);
      R.regenLeft -= h;
      R.hp = Math.min(R.maxHp, R.hp + h);
    }
    R.hurtT = Math.max(0, R.hurtT - dt * 1.5);

    // 到咗 Safe Zone？
    const sz = city.safeZone;
    if (sz && Math.hypot(pos.x - sz.x, pos.z - sz.z) < sz.r) endRun(true);
    else if (pos.z <= finishZ(R.mode) - 5) endRun(true);

    drawRunHud(c);
  }

  function drawRunHud(c) {
    const total = RUN_MODES[R.mode].km * 1000;
    const done = clamp(CITY.z0 - fps.pos.z, 0, total);
    H.progress.querySelector('.t').textContent = `🏁 SAFE ZONE: ${Math.max(0, Math.round(total - done))} m`;
    H.progress.querySelector('.track i').style.width = `${(done / total) * 100}%`;
    H.progress.querySelector('.stats').innerHTML = `<span>❄️ ${R.iceBalls}</span><span>🧊 ${R.kills}</span>${R.buff.overclock > 0 ? '<span>🔥 OVERCLOCK</span>' : ''}${R.buff.sprint > 0 ? '<span>⚡ LIGHTNING</span>' : ''}${R.buff.smoke > 0 ? '<span>💨 HIDDEN</span>' : ''}`;
    const hpk = R.hp / R.maxHp;
    H.vitals.querySelector('.hp i').style.width = `${hpk * 100}%`;
    H.vitals.querySelector('.hp').classList.toggle('low', hpk < 0.3);
    H.vitals.querySelector('.hpn').textContent = Math.ceil(R.hp);
    H.vitals.querySelector('.food i').style.width = `${R.food}%`;
    H.vitals.querySelector('.fn').textContent = Math.ceil(R.food);
    H.vitals.querySelector('.cn').textContent = `${c.emoji} ${c.name}`;
    const arm = Math.round(Math.min(0.85, (c.armour || 0) + inv.armourValue()) * 100);
    H.vitals.querySelector('.arm').textContent = arm ? `🛡️ ${arm}%` : '';
    const info = hand.info;
    if (info) {
      const reserve = info.ammoType ? inv.count(info.ammoType) : null;
      H.ammo.querySelector('.n').innerHTML = info.mag ? `${info.inMag}<small> / ${reserve}</small>` : '';
      H.ammo.querySelector('.name').textContent = info.name;
      H.ammo.querySelector('.rl').textContent = hand.reloading ? '🔄 Reloading…' : info.mag && info.inMag === 0 ? (reserve ? 'Press R to reload' : 'No ammo! Find some') : '';
      H.ammo.classList.toggle('empty', !!info.mag && info.inMag === 0);
    }
    const ab = c.ability;
    H.ability.querySelector('.e').textContent = ab.emoji;
    H.ability.querySelector('.cd').style.transform = `scaleY(${R.cd / ab.cd})`;
    H.ability.classList.toggle('ready', R.cd <= 0);
    H.ability.querySelector('.souls').textContent = B().cls === 'necro' ? `💀${R.souls}` : '';
    H.scope.classList.toggle('on', !!hand.scopeOverlay);
    H.cross.classList.toggle('hide', hand.aiming || !!R.use);
    H.hurt.style.opacity = Math.min(1, R.hurtT + (R.hp / R.maxHp < 0.25 ? 0.35 : 0));
    H.frost.style.opacity = R.slowT > 0 ? 0.8 : 0;
  }

  // ---------- 測試 ----------
  S.enter = enter;
  S.leave = leave;
  S.update = update;
  S.startRun = startRun;
  S.debug = {
    enter, leave,
    start: async (mode = 'easy') => {
      if (!S.active) await enter();
      return startRun(mode);
    },
    dist(m) {
      fps.place(fps.pos.x, 0, CITY.z0 - m);
    },
    set god(v) { S.god = v; },
    get god() { return S.god; },
    give(id, n = 1) {
      const g = GUNS[id];
      inv.add(g ? { id, n: 1, ammo: g.mag, att: g.scope ? { scope: g.scope } : {} } : { id, n });
      if (g) inv.add({ id: g.ammo, n: g.mag * 4 });
    },
    ice(n = 5000) {
      state.iceBalls = (state.iceBalls || 0) + n;
      save();
    },
    unlockAll() {
      B().classes = [...BUNKER_CLASS_ORDER];
      save();
    },
    win: () => endRun(true),
    die: () => die('test'),
    get R() { return R; },
    get city() { return city; },
    get scene() { return S.scene; },
    get mobs() { return mobs; },
    hand, inv, fps, rollLoot, openShop, openClasses,
  };
  return S;
}
