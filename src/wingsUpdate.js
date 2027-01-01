// 🐉☄️ Animal Rescue：1 月 9 號「Wings + Trail」更新（Issue #41，小朋友 2027-01-01：「new wings new trail in rescue and fly」）
// - 🐉 Celestial Dragon Wings：護林員背後嘅裝飾（第三身見到；樣 src/celestialWings.js，同 Fly for Eggs Lv12 一樣）
//   著住 + 半空撳住 Space（手機 JUMP）= 🪂 滑翔慢慢跌（WINGS_GLIDE_FALL）；Kingdom Parkour 浮島／騎緊寵物唔滑翔
// - ☄️ Starlight Comet Trail：data/luck.js TRAILS（comet: true），luckMachine.js 用 src/cometTrail.js 畫
// 兩樣都喺 🍀 Luck Machine 買（💰）；WINGS_UPDATE_DATE（本地日期）之前寫「Coming January 9th」🔒
// 提早開：控制面板 🎉 Events →「🐉☄️ Wings + Trail update」（state.wingsUpdateEarly）；dev console game.wingsUpdate.*
//   game.wingsUpdate.open() / lock() / status() / giveAll() / wings(true|false) / trail(true|false) / go() / shop()
// state.ownedWings = [id]、state.wings = 著緊嘅 id（或者 null）
// 2027-01-01 小朋友：「theres NO GOD DAMN WINGS IN ANIMAL RESCUE」→ 搵唔到／睇唔到：
//   📣 第一次（state.wingsNewsSeen）得閒就彈「🐉 NEW」卡（wingsNews 面板）：🧭 Show me = 光柱 + 箭咀 + 頂部方向牌帶你去 Luck Machine；⚡ Take me there = 傳送
//   🛍️ Skin Shop 都有「🐉 Wings」分頁（hud.js setShopExtraTab）；著翼嗰陣喺第一身 → 自動轉第三身；第一身半空：畫面兩邊見到翼尖
//   測試：game.wingsUpdate.news() / guide()

import * as THREE from 'three';
import { state, save } from './state.js';
import { extraPanels, setShopExtraTab } from './hud.js';
import { makeThumbRenderer } from './thumbRenderer.js';
import { WINGS_UPDATE_DATE, AR_WINGS, WINGS_GLIDE_FALL } from './data/wingsUpdate.js';
import { TRAILS } from './data/luck.js';
import { buildCelestialWings, animateCelestialWings, disposeCelestialWings } from './celestialWings.js';
import { moveOpts } from './player.js';
import { short as fmt } from './format.js';

export const localDate = (d = new Date()) => d.toLocaleDateString('en-CA');
export const wingsUpdateDateOpen = () => localDate() >= WINGS_UPDATE_DATE;
export const isWingsUpdateOpen = () => !!state.wingsUpdateEarly || wingsUpdateDateOpen();
export const itemLocked = (item) => !!item?.update && !isWingsUpdateOpen();
export const COMING_TEXT = 'Coming January 9th';
export const findWings = (id) => AR_WINGS.find((w) => w.id === id) || null;

// ---------- 🖼️ 對翼張相（打開咗，背面睇）：新聞卡／Skin Shop 用；影一次就記住 ----------
let wingsPicUrl = null;
export function wingsPic() {
  if (wingsPicUrl) return wingsPicUrl;
  let r = null;
  let w = null;
  try {
    r = makeThumbRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.setSize(360, 200);
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene();
    sc.add(new THREE.AmbientLight(0xffffff, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(2, 4, 6);
    sc.add(sun);
    w = buildCelestialWings('celestial', { quality: 3, gain: 0.95 });
    for (let t = 0; t <= 2; t += 0.1) animateCelestialWings(w, t, { air: true }); // 慢慢打開晒
    sc.add(w);
    const cam = new THREE.PerspectiveCamera(32, 360 / 200, 0.1, 50);
    cam.position.set(0, 0.15, 11.5);
    cam.lookAt(0, 0.1, 0);
    r.render(sc, cam);
    wingsPicUrl = r.domElement.toDataURL('image/png');
  } catch (e) {
    console.warn('wingsPic', e);
    wingsPicUrl = '';
  } finally {
    if (w) disposeCelestialWings(w);
    r?.dispose?.();
    if (r?.forceContextLoss && r instanceof THREE.WebGLRenderer) r.forceContextLoss();
  }
  return wingsPicUrl;
}
const picTag = (cls = 'wu-pic') => {
  const url = wingsPic();
  return url ? `<img class="${cls}" src="${url}" alt="Celestial Dragon Wings">` : '<div class="lk-swatch wu-wing-swatch"></div>';
};

// ---------- 🍀 Luck Machine 面板入面嘅「🪽 Wings」部分（luckMachine.js 叫）----------
export function wingsCardsHtml(shop = false) {
  const owned = new Set(state.ownedWings || []);
  const cards = AR_WINGS.map((w) => {
    const have = owned.has(w.id);
    const on = state.wings === w.id;
    const btn = on
      ? '<button data-wings="off" class="grey">✔ Wearing (take off)</button>'
      : have ? `<button data-wings="wear" data-id="${w.id}">Wear</button>`
      : itemLocked(w) ? `<button class="grey" disabled>🔒 ${COMING_TEXT}</button>`
      : state.money >= w.cost ? `<button data-wings="buy" data-id="${w.id}">Buy 💰 ${fmt(w.cost)}</button>`
      : `<button class="grey" disabled>💰 ${fmt(w.cost)}</button>`;
    return `<div class="lk-card wu-card ${on ? 'on' : ''}">${picTag()}<b>${w.emoji} ${w.name} <span class="wu-badge">NEW</span></b><span class="wu-perk">🪂 Hold Space in the air to glide</span>${btn}</div>`;
  }).join('');
  const soon = isWingsUpdateOpen() ? '' : `<div class="wu-soon">🐉☄️ <b>${COMING_TEXT}:</b> Celestial Dragon Wings + the Starlight Comet Trail!</div>`;
  if (shop) return `${soon}<div class="lk-cards">${cards}</div>`;
  return `${soon}<h3 class="wu-h">🪽 Wings <small>(see them in third person)</small></h3><div class="lk-cards">${cards}</div><h3 class="wu-h">🌈 Luck Trails</h3>`;
}
export const WINGS_CSS = `
  .wu-h { color: #e8f5e9; margin: 10px 0 6px; font-size: 16px; }
  .wu-h small { color: #b9f6ca; font-weight: 600; font-size: 12px; }
  .lk-card.wu-card { background: linear-gradient(140deg, rgba(106,60,255,.45), rgba(63,210,255,.22) 60%, rgba(255,122,230,.25)); border-color: #b388ff; }
  .wu-wing-swatch { background: radial-gradient(ellipse at 50% 120%, #fff1b8 0 8%, transparent 9%), linear-gradient(100deg, #0b0630, #6a3cff 30%, #3fd2ff 55%, #ff7ae6 80%, #0b0630) !important; }
  .wu-perk { font-size: 12px; color: #d9f7ff; }
  .wu-badge { display: inline-block; font-size: 10px; font-weight: 900; padding: 1px 6px; border-radius: 999px; background: linear-gradient(90deg, #ffd166, #ff7ae6, #7fe3ff); color: #1a0f3a; vertical-align: middle; }
  .wu-soon { border: 2px dashed #b388ff; border-radius: 12px; padding: 6px 10px; margin-bottom: 8px; color: #f3e5ff; background: rgba(124,92,255,.22); }
  .lk-card.wu-trail { border-color: #b388ff; box-shadow: 0 0 12px rgba(159,243,255,.35); }
  .wu-pic { width: 100%; max-width: 260px; aspect-ratio: 9 / 5; object-fit: contain; border-radius: 10px; background: radial-gradient(ellipse at 50% 60%, #2a1a6e, #0b0630 75%); display: block; margin: 0 auto 4px; }`;
// 🛍️ Skin Shop「🐉 Wings」分頁用返同一堆卡（lk-card 樣喺度再寫一次，因為 Luck Machine 嘅 CSS 未必載入咗）
const SHOP_CSS = `
  .wu-shop { display: grid; gap: 10px; }
  .wu-shop .lk-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
  .wu-shop .lk-card { display: flex; flex-direction: column; gap: 6px; align-items: center; text-align: center; padding: 10px; border-radius: 14px; border: 2px solid #b388ff; color: #fff; }
  .wu-shop .lk-card button { font: inherit; font-weight: 800; padding: 6px 12px; border-radius: 10px; border: 0; cursor: pointer; background: linear-gradient(90deg, #ffd166, #ff7ae6); color: #1a0f3a; }
  .wu-shop .lk-card button.grey { background: #546e7a; color: #eceff1; }
  .wu-shop .wu-where { font-size: 14px; color: #4a148c; font-weight: 700; margin: 0; }
  .wu-shop .lk-card { background-color: #2a1a6e; }
  #wu-news-card { text-align: center; color: #fff; background: radial-gradient(ellipse at 50% 0%, #3a2390, #140a3a 70%); border: 2px solid #b388ff; border-radius: 18px; padding: 14px; box-shadow: 0 0 24px rgba(179,136,255,.5); }
  #wu-news-card kbd { background: #fff1b8; color: #3a1f00; border-radius: 6px; padding: 0 6px; }
  #wu-news-card .wu-pic { max-width: 420px; }
  #wu-news-card h2 { margin: 6px 0; font-size: 26px; background: linear-gradient(90deg, #ffd166, #ff7ae6, #7fe3ff); -webkit-background-clip: text; background-clip: text; color: transparent; }
  #wu-news-card ul { list-style: none; padding: 0; margin: 8px 0; display: grid; gap: 4px; font-size: 15px; }
  #wu-news-card .wu-btns { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-top: 10px; }
  #wu-news-card .wu-btns button { font: inherit; font-weight: 800; font-size: 16px; padding: 9px 16px; border-radius: 12px; border: 0; cursor: pointer; background: linear-gradient(90deg, #ffd166, #ff7ae6); color: #1a0f3a; }
  #wu-news-card .wu-btns button.grey { background: #455a64; color: #eceff1; }
  #wu-guide { position: fixed; top: 86px; left: 50%; transform: translateX(-50%); z-index: 30; display: flex; align-items: center; gap: 10px; padding: 7px 14px 7px 8px; border-radius: 999px; background: rgba(26,15,58,.88); border: 2px solid #b388ff; color: #fff; font-weight: 800; font-size: 15px; box-shadow: 0 0 18px rgba(179,136,255,.55); pointer-events: none; }
  #wu-guide .wu-arrow { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle, #fff1b8, #ffc94d); color: #3a1f00; font-size: 20px; }
  #wu-fp { position: fixed; inset: 0; pointer-events: none; z-index: 4; opacity: 0; transition: opacity .35s; }
  #wu-fp::before, #wu-fp::after { content: ''; position: absolute; top: 18%; width: 22vw; height: 64%; background: linear-gradient(100deg, rgba(11,6,48,.85), rgba(106,60,255,.75) 35%, rgba(63,210,255,.6) 60%, rgba(255,122,230,.55) 80%, rgba(255,243,196,.9)); filter: drop-shadow(0 0 14px rgba(255,201,77,.8)); }
  #wu-fp::before { left: -2vw; clip-path: polygon(0 0, 100% 12%, 62% 30%, 88% 46%, 52% 60%, 70% 78%, 30% 88%, 0 100%); }
  #wu-fp::after { right: -2vw; transform: scaleX(-1); clip-path: polygon(0 0, 100% 12%, 62% 30%, 88% 46%, 52% 60%, 70% 78%, 30% 88%, 0 100%); }`;
let shopCssDone = false;
function addShopCss() {
  if (shopCssDone) return;
  shopCssDone = true;
  const st = document.createElement('style');
  st.textContent = WINGS_CSS + SHOP_CSS;
  document.head.appendChild(st);
}
const priceText = () => fmt(AR_WINGS[0].cost);

// ---------- 主模組 ----------
export function createWingsUpdate({ thirdPerson, play = () => {}, popup = () => {}, announce = () => {}, scene = null, camera = null, guideTarget = null, goLuck = () => {}, togglePanel = () => {}, panelOpen = () => '' }) {
  addShopCss();
  let model = null;
  let modelId = null;
  let modelQ = null;
  let flap = 0;
  let wasGrounded = true;
  // 👀 著咗翼但係第一身（睇唔到自己）→ 轉第三身（以後照樣可以轆返入去）
  function showOff() {
    if (thirdPerson.zoom > 0.01) return;
    thirdPerson.zoom = 5;
    try {
      localStorage.setItem('animal-rescue-zoom', 5);
    } catch {
      // 記唔到就算
    }
    setTimeout(() => popup('🐉 Camera zoomed out so you can see your wings! (mouse wheel = zoom)'), 900);
  }

  // ---------- 📣 NEW 卡（面板）----------
  let calmT = 0;
  extraPanels.wingsNews = ['🐉 NEW in Animal Rescue!', () => `<div id="wu-news-card">${picTag()}
      <h2>Celestial Dragon Wings!</h2>
      <ul><li>🪽 Giant starry dragon wings on your Ranger's back</li><li>🪂 Hold <kbd>Space</kbd> in the air to <b>glide</b></li><li>☄️ Plus the new Starlight Comet Trail</li>
      <li>🍀 Buy them at the <b>Luck Machine</b> (or 🛍️ Skin Shop → 🐉 Wings) for <b>💰 ${priceText()}</b></li></ul>
      <div class="wu-btns"><button data-wu="show">🧭 Show me the way</button><button data-wu="go">⚡ Take me there</button><button data-wu="later" class="grey">Later</button></div></div>`, 'E'];
  document.getElementById('panel-body')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-wu]');
    if (!b || panelOpen() !== 'wingsNews') return;
    state.wingsNewsSeen = true;
    save();
    togglePanel('wingsNews'); // 閂
    if (b.dataset.wu === 'show') startGuide();
    else if (b.dataset.wu === 'go') {
      goLuck();
      setTimeout(() => popup('🍀 The Luck Machine! Press E and scroll to 🪽 Wings'), 700);
    }
  });
  function news() {
    if (panelOpen()) return false;
    togglePanel('wingsNews');
    play('magic');
    return true;
  }

  // ---------- 🧭 帶路：Luck Machine 上面光柱 + 彈彈下嘅箭咀 + 頂部方向牌 ----------
  let guide = null;
  function startGuide() {
    const tg = guideTarget?.();
    if (!tg || !scene) return;
    if (!guide) {
      const g = new THREE.Group();
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 60, 20, 1, true), beamMat);
      beam.position.y = 30;
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
      const arrow = new THREE.Group();
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.4, 4), arrowMat);
      head.rotation.x = Math.PI;
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.3, 0.45), arrowMat);
      shaft.position.y = 1.2;
      arrow.add(head, shaft);
      g.add(beam, arrow);
      const el = document.createElement('div');
      el.id = 'wu-guide';
      el.innerHTML = '<span class="wu-arrow">⬆</span><span class="wu-text"></span>';
      document.body.appendChild(el);
      guide = { g, beam, arrow, el, mats: [beamMat, arrowMat], until: 0 };
    }
    guide.g.position.set(tg.x, tg.y || 0, tg.z);
    if (!guide.g.parent) scene.add(guide.g);
    guide.el.hidden = false;
    guide.until = performance.now() + 4 * 60 * 1000;
    play('ding');
    popup('🧭 Follow the purple light to the 🍀 Luck Machine!');
  }
  function stopGuide() {
    if (!guide) return;
    guide.g.removeFromParent();
    guide.el.hidden = true;
    guide.until = 0;
  }
  function updateGuide(time) {
    if (!guide?.until) return;
    const tg = guideTarget?.();
    if (!tg || performance.now() > guide.until) return stopGuide();
    guide.g.position.set(tg.x, tg.y || 0, tg.z);
    guide.arrow.position.y = 7.5 + Math.sin(time * 4) * 0.5;
    guide.arrow.rotation.y = time * 2;
    guide.beam.material.opacity = 0.25 + 0.12 * Math.sin(time * 3);
    if (!camera) return;
    const tx = tg.x - camera.position.x;
    const tz = tg.z - camera.position.z;
    const d = Math.hypot(tx, tz);
    if (d < 6 || panelOpen() === 'luck') {
      stopGuide();
      popup('🍀 Here it is! Press E, then scroll down to 🪽 Wings');
      return;
    }
    const fx = -Math.sin(camera.rotation.y);
    const fz = -Math.cos(camera.rotation.y);
    const ang = Math.atan2(fx * tz - fz * tx, fx * tx + fz * tz);
    guide.el.querySelector('.wu-arrow').style.transform = `rotate(${Math.round((ang * 180) / Math.PI)}deg)`;
    guide.el.querySelector('.wu-text').textContent = `🍀 Luck Machine → 🪽 Wings · ${Math.round(d)} m`;
  }

  // ---------- 👀 第一身：半空畫面兩邊見到翼尖 ----------
  let fpEl = null;
  function updateFirstPerson(show) {
    if (!fpEl) {
      if (!show) return;
      fpEl = document.createElement('div');
      fpEl.id = 'wu-fp';
      document.body.appendChild(fpEl);
    }
    fpEl.style.opacity = show ? '0.85' : '0';
  }

  // 🛍️ Skin Shop「🐉 Wings」分頁
  setShopExtraTab?.({
    id: 'wings',
    label: '🐉 Wings <span class="wu-badge">NEW</span>',
    html: () => `<div class="wu-shop"><p class="wu-where">Giant starry dragon wings for your Ranger! Costs 💰 money (not tokens). Also sold at the 🍀 Luck Machine.</p>${wingsCardsHtml(true)}</div>`,
    click: (btn) => {
      if (!btn.dataset.wings) return false;
      api.click(btn.dataset.wings, btn.dataset.id);
      return true;
    },
  });

  const api = {
    news,
    startGuide,
    stopGuide,
    // 買／著／除（luckMachine.js 面板 click）
    click(act, id) {
      const w = findWings(id);
      if (act === 'buy' && w) {
        if (itemLocked(w)) return popup(`🔒 ${w.name}: ${COMING_TEXT}!`);
        if (state.money < w.cost) {
          play('wrong');
          return popup('💰 Not enough money yet!');
        }
        state.money -= w.cost;
        state.ownedWings = [...new Set([...(state.ownedWings || []), w.id])];
        state.wings = w.id;
        play('magic');
        announce(`🐉 You got the ${w.name}! Hold Space in the air to glide!`);
        showOff();
      } else if (act === 'wear' && w && (state.ownedWings || []).includes(w.id)) {
        state.wings = w.id;
        play('upgrade');
        popup(`🐉 ${w.name} on! Hold Space in the air to glide`);
        showOff();
      } else if (act === 'off') {
        state.wings = null;
        play('click');
        popup('🪽 Wings off');
      }
      save();
    },
    // 每格：擺翼、拍翼、滑翔
    update(dt, time, { grounded = true, vy = 0, walking = false, quality = 3, gliding = false, hidden = false, calm = false } = {}) {
      updateGuide(time);
      // 📣 第一次：開咗更新 + 得閒（冇短片、冇面板）4 秒 → 彈 NEW 卡
      if (!state.wingsNewsSeen && isWingsUpdateOpen() && calm) {
        calmT += dt;
        if (calmT > 4) {
          calmT = -30; // 彈唔到（例如面板開緊）就等陣再試
          news();
        }
      } else if (!calm && calmT > 0) calmT = 0;
      const w = findWings(state.wings);
      const want = w && (state.ownedWings || []).includes(w.id) && !itemLocked(w) ? w : null;
      const q = quality <= 1 ? 1 : 3;
      if ((want?.id || null) !== modelId || (model && modelQ !== q)) {
        if (model) {
          model.removeFromParent();
          disposeCelestialWings(model);
          model = null;
        }
        modelId = want?.id || null;
        if (want) {
          model = buildCelestialWings(want.variant, { quality: q, gain: 0.78 }); // Animal Rescue 有 Bloom：暗少少
          model.position.set(0, 1.55, 0.25);
          thirdPerson.avatar.torso.add(model);
          modelQ = q;
        }
      }
      // 🪂 滑翔：player.js 讀 moveOpts.glide
      moveOpts.glide = want && WINGS_GLIDE_FALL > 0 && (moveOpts.parkourMul ?? 1) >= 1 && (moveOpts.rideMul ?? 1) === 1 ? WINGS_GLIDE_FALL : 0;
      const firstPerson = thirdPerson.zoom <= 0.01;
      updateFirstPerson(!!model && !hidden && firstPerson && !grounded && (gliding || vy < 2));
      if (!model) return;
      model.visible = !hidden;
      if (!model.visible || !thirdPerson.avatar.g.visible) return;
      if (wasGrounded && !grounded) flap = 1; // 起跳：用力拍一下
      wasGrounded = grounded;
      if (gliding) flap = Math.max(flap, 0.25 + 0.1 * Math.sin(time * 6));
      flap = Math.max(0, flap - dt * 2.2);
      animateCelestialWings(model, time, { flap, air: !grounded, moving: walking ? 1 : 0 });
    },
    get model() {
      return model;
    },
  };
  return api;
}

// ---------- 🎉 控制面板（adminExtras.wingsUpdate）----------
export function wingsAdminHtml(section, btns) {
  const open = isWingsUpdateOpen();
  const now = wingsUpdateDateOpen() ? '✅ OPEN (date reached)' : state.wingsUpdateEarly ? '🔓 OPEN early (testing)' : `🔒 LOCKED until ${WINGS_UPDATE_DATE}`;
  return section('🐉☄️ Wings + Trail update', `<p class="ap-status">Now: <b>${now}</b> · wearing: <b>${findWings(state.wings)?.name || 'no wings'}</b> · trail: <b>${TRAILS.find((t) => t.id === state.trail)?.name || 'none'}</b></p>
    ${btns(`<button data-admin="wingsUpd" data-v="early" class="sell">${state.wingsUpdateEarly ? '📅 Follow the date again' : '🔓 Open it early'}</button><button data-admin="wingsUpd" data-v="give" class="sell">🐉☄️ Give + wear the wings &amp; comet trail</button><button data-admin="wingsUpd" data-v="wings">🪽 Wings on/off</button><button data-admin="wingsUpd" data-v="trail">☄️ Comet Trail on/off</button><button data-admin="wingsUpd" data-v="go">🍀 Go to the Luck Machine</button>`)}`,
  `Celestial Dragon Wings + Starlight Comet Trail are sold at the 🍀 Luck Machine from ${WINGS_UPDATE_DATE} (change WINGS_UPDATE_DATE in src/data/wingsUpdate.js). ${open ? '' : 'Give works even when locked only after Open early.'}`);
}

// 控制面板／console 共用
export function wingsUpdateActions({ refreshLuck = () => {}, goLuck = () => {}, openLuck = () => {}, wings = null } = {}) {
  const wingsHook = wings;
  const trailId = 'starlightComet';
  const wingId = AR_WINGS[0].id;
  const A = {
    date: WINGS_UPDATE_DATE,
    status: () => ({ date: WINGS_UPDATE_DATE, dateOpen: wingsUpdateDateOpen(), early: !!state.wingsUpdateEarly, open: isWingsUpdateOpen(), wings: state.wings, ownedWings: [...(state.ownedWings || [])], trail: state.trail, glide: moveOpts.glide }),
    open() {
      state.wingsUpdateEarly = true;
      save();
      refreshLuck();
      return A.status();
    },
    lock() {
      state.wingsUpdateEarly = false;
      save();
      refreshLuck();
      return A.status();
    },
    giveAll() {
      state.wingsUpdateEarly = true;
      state.ownedWings = [...new Set([...(state.ownedWings || []), wingId])];
      state.wings = wingId;
      state.trails = [...new Set([...(state.trails || []), trailId])];
      state.trail = trailId;
      save();
      refreshLuck();
      return A.status();
    },
    wings(on = !state.wings) {
      if (on) state.ownedWings = [...new Set([...(state.ownedWings || []), wingId])];
      state.wings = on ? wingId : null;
      save();
      return A.status();
    },
    trail(on = state.trail !== trailId) {
      if (on) state.trails = [...new Set([...(state.trails || []), trailId])];
      state.trail = on ? trailId : null;
      save();
      refreshLuck();
      return A.status();
    },
    go: () => goLuck(),
    shop: () => openLuck(), // 🍀 開 Luck Machine 面板（睇 Coming January 9th／買）
    news: () => wingsHook?.news(), // 📣 再彈一次 NEW 卡
    guide: () => wingsHook?.startGuide(), // 🧭 帶路去 Luck Machine
    resetNews() {
      state.wingsNewsSeen = false;
      save();
      return A.status();
    },
    admin(v) {
      if (v === 'early') {
        if (state.wingsUpdateEarly) A.lock();
        else A.open();
        return isWingsUpdateOpen() ? '🐉☄️ Wings + Trail update OPEN' : `🔒 Locked until ${WINGS_UPDATE_DATE}`;
      }
      if (v === 'give') return A.giveAll() && '🐉☄️ Celestial Dragon Wings + Starlight Comet Trail on! (zoom out to see)';
      if (v === 'wings') return A.wings() && (state.wings ? '🐉 Wings on' : '🪽 Wings off');
      if (v === 'trail') return A.trail() && (state.trail === trailId ? '☄️ Comet Trail on' : '☄️ Comet Trail off');
      if (v === 'go') {
        goLuck();
        return 'close';
      }
      return '';
    },
  };
  return A;
}
