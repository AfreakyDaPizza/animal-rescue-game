// 🐉☄️ Animal Rescue：1 月 9 號「Wings + Trail」更新（Issue #41，小朋友 2027-01-01：「new wings new trail in rescue and fly」）
// - 🐉 Celestial Dragon Wings：護林員背後嘅裝飾（第三身見到；樣 src/celestialWings.js，同 Fly for Eggs Lv12 一樣）
//   著住 + 半空撳住 Space（手機 JUMP）= 🪂 滑翔慢慢跌（WINGS_GLIDE_FALL）；Kingdom Parkour 浮島／騎緊寵物唔滑翔
// - ☄️ Starlight Comet Trail：data/luck.js TRAILS（comet: true），luckMachine.js 用 src/cometTrail.js 畫
// 兩樣都喺 🍀 Luck Machine 買（💰）；WINGS_UPDATE_DATE（本地日期）之前寫「Coming January 9th」🔒
// 提早開：控制面板 🎉 Events →「🐉☄️ Wings + Trail update」（state.wingsUpdateEarly）；dev console game.wingsUpdate.*
//   game.wingsUpdate.open() / lock() / status() / giveAll() / wings(true|false) / trail(true|false) / go() / shop()
// state.ownedWings = [id]、state.wings = 著緊嘅 id（或者 null）

import { state, save } from './state.js';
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

// ---------- 🍀 Luck Machine 面板入面嘅「🪽 Wings」部分（luckMachine.js 叫）----------
export function wingsCardsHtml() {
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
    return `<div class="lk-card wu-card ${on ? 'on' : ''}"><div class="lk-swatch wu-wing-swatch"></div><b>${w.emoji} ${w.name} <span class="wu-badge">NEW</span></b><span class="wu-perk">🪂 Hold Space in the air to glide</span>${btn}</div>`;
  }).join('');
  const soon = isWingsUpdateOpen() ? '' : `<div class="wu-soon">🐉☄️ <b>${COMING_TEXT}:</b> Celestial Dragon Wings + the Starlight Comet Trail!</div>`;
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
  .lk-card.wu-trail { border-color: #b388ff; box-shadow: 0 0 12px rgba(159,243,255,.35); }`;

// ---------- 主模組 ----------
export function createWingsUpdate({ thirdPerson, play = () => {}, popup = () => {}, announce = () => {} }) {
  let model = null;
  let modelId = null;
  let modelQ = null;
  let flap = 0;
  let wasGrounded = true;
  const api = {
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
        announce(`🐉 You got the ${w.name}! Zoom out to see them. Hold Space in the air to glide!`);
      } else if (act === 'wear' && w && (state.ownedWings || []).includes(w.id)) {
        state.wings = w.id;
        play('upgrade');
        popup(`🐉 ${w.name} on! Hold Space in the air to glide`);
      } else if (act === 'off') {
        state.wings = null;
        play('click');
        popup('🪽 Wings off');
      }
      save();
    },
    // 每格：擺翼、拍翼、滑翔
    update(dt, time, { grounded = true, vy = 0, walking = false, quality = 3, gliding = false, hidden = false } = {}) {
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
export function wingsUpdateActions({ refreshLuck = () => {}, goLuck = () => {}, openLuck = () => {} } = {}) {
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
