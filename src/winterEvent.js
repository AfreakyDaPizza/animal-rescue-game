// 🎄 WINTER EVENT（Issue #25 第 3 階段，小朋友 2026-11-29）— 12 月 1–31 號（WINTER_EVENT_ON，data/winter.js）
// - ❄️ 雪地 Hub（美術喺 src/winterHub.js：雪、雪花、燈飾、大聖誕樹、Holly Train Station、雪橇、禮物、火車小遊戲佈景）
// - 🎄 聖誕月曆：大聖誕樹撳 E → 31 格月曆，每日（真實日期）開一份禮物（CALENDAR）；開咗邊日記喺 state.calendar
// - 🎅 Santa Parade：每 30 分鐘（:00、:30，本地時間）Santa 雪橇喺 Hub 上面兜圈掉禮物；行過禮物 = 開（PRESENT_LOOT）
//   禮物喺地上留 PRESENT_STAY_SECONDS；同一場執過嘅記喺 state.winterParade（重新載入唔會再執）
// - 🚂 Holly Train：每個鐘 :00 開 TRAIN_OPEN_MINUTES 分鐘；上車 → 無限閃避小遊戲（src/hollyTrain.js）→ 每條村停站交易（TRAIN_TRADE_POOL，用 🍭）
// - 頂部細 pill：🎅 下一場 Parade／🚂 下一班火車
//
// main.js 用法：
//   const winter = createWinterEvent({ scene, camera, play, popup, announce, isWalkable, groundAt, equipRanger, toggle })
//   winter.interaction(pos)                       // E 掣
//   winter.update(dt, time, { pos, feetY, inHub, paused })
//   winter.train.active / winter.train.scene / winter.train.view   // 小遊戲玩緊：main.js 用佢個 scene + 鏡頭畫

import { jollyStatus } from './bunker/jollyTrain.js'; // 🚂 Issue #33
import { aaWeather } from './aaBoost.js'; // 📢 Issue #31 Super Santa
import * as THREE from 'three';
import { state, save } from './state.js';
import {
  WINTER_EVENT_ON, HOLLY_TRAIN_ON, CALENDAR, CALENDAR_BIG_DAYS, CALENDAR_CATCH_UP, calendarDay, SEASON, isWinterEventDate,
  PARADE_EVERY_MINUTES, PARADE_SECONDS, PARADE_PRESENTS, PRESENT_STAY_SECONDS, PRESENT_LOOT,
  TRAIN_OPEN_MINUTES, TRAIN_TRADE_POOL, TRAIN_VILLAGE_ITEMS, TRAIN_CHEST_POOL, SNOWY_PETALS_MAX, SANTA_TRACK,
} from './data/winter.js';
import { addCanes, spendCanes, addPetals, petalsLeft } from './winterCurrency.js';
import { addGear, gearInfo } from './data/gears.js';
import { addBoostFor, renderChips } from './boosts.js';
import { BOOSTS } from './data/meteorShop.js';
import { giveChestReward } from './chests.js';
import { findAnimal } from './data/animals.js';
import { RANGER_SKINS } from './skins.js';
import { queueMotionMerge } from './motionMerge.js'; // ⚡ Issue #38 lag v5
import { findTrail } from './data/luck.js';
import { extraPanels, renderHotbar } from './hud.js';
import { adminExtras } from './adminPanel.js';
import { addSounds } from './sound.js';
import { HUB, WINTER_TREE, HOLLY_STATION, PARADE_PATH, SANTA_REST, XMAS_SQUARE } from './hubShape.js';
import { HUB_EXPANSION_ON, RING, DECK_Y, inRing } from './data/hubExpansion.js'; // 🎄 Issue #41
import { dynamicSign, THEMES } from './signs.js';
import { short as fmt } from './format.js';
import { createHollyTrainGame } from './hollyTrain.js';
import { seasonEvent } from './seasonXp.js'; // ⭐ Season Pass XP（Issue #25 第 2 階段）

export { petalsLeft };
const $ = (id) => document.getElementById(id);
const PI = Math.PI;

// ======================== 🔊 聲 ========================
addSounds({
  // 🔔 雪橇鈴：好多細鈴 + 沙沙聲
  sleighBells: (t, { tone, noise }) => {
    for (let i = 0; i < 10; i++) {
      const s = t + i * 0.11 + (i % 2) * 0.03;
      tone(2093 + (i % 3) * 260, s, 0.18, { type: 'triangle', vol: 0.07 });
      tone(3136, s + 0.01, 0.12, { type: 'sine', vol: 0.04 });
      noise(s, 0.08, { vol: 0.05, freq: 7000, type: 'highpass' });
    }
  },
  // 🎅 Ho ho ho（低音三下）
  hoho: (t, { tone }) => {
    for (let i = 0; i < 3; i++) {
      tone(150, t + i * 0.32, 0.26, { type: 'sawtooth', vol: 0.08, slide: 0.8 });
      tone(300, t + i * 0.32, 0.22, { type: 'triangle', vol: 0.12, slide: 0.75 });
    }
  },
  // 💬 Santa 講嘢：每個字一下好細嘅低音「嘟」（Issue #26 對話泡泡）
  santaBlip: (t, { tone }) => {
    tone(196 + Math.random() * 40, t, 0.05, { type: 'triangle', vol: 0.05 });
  },
  // 🎁 開禮物：紙聲 + 鐘琴
  present: (t, { arp, noise }) => {
    noise(t, 0.18, { vol: 0.18, freq: 2500, q: 0.8, type: 'bandpass' });
    arp(t + 0.08, [784, 988, 1175, 1568], 0.06, { type: 'triangle', vol: 0.16 });
  },
  // 🎄 開月曆格
  calendar: (t, { arp, tone }) => {
    arp(t, [523, 659, 784, 1047, 1319, 1568], 0.07, { type: 'sine', vol: 0.16 });
    tone(2093, t + 0.45, 0.6, { type: 'triangle', vol: 0.08 });
  },
});

// ======================== 🎁 俾獎（月曆、禮物、Mini Shop 共用）========================
const BOOST_IDS = () => BOOSTS.map((b) => b.id);
const rangerName = (id) => RANGER_SKINS.find((s) => s.id === id)?.name || id;

// 一樣獎品嘅文字（月曆格、提示用）
export function rewardText(r) {
  if (r.canes) return `🍭 ${fmt(r.canes)} Candy Canes`;
  if (r.petals) return `🌸 ${r.petals} Snowy Petals`;
  if (r.boost) return r.boost === 'all' ? `🌟 ALL Boosts ${r.minutes} min` : `${BOOSTS.find((b) => b.id === r.boost)?.emoji || '⚡'} ${BOOSTS.find((b) => b.id === r.boost)?.name || r.boost} ${r.minutes} min`;
  if (r.gear) return `${gearInfo(r.gear).emoji} ${r.n > 1 ? `${r.n}x ` : ''}${gearInfo(r.gear).name}${r.n > 1 ? 's' : ''}`;
  if (r.ranger) return `🧑 ${rangerName(r.ranger)} skin`;
  if (r.bossSkin) return '🎅 Santa Boss Skin';
  if (r.trail) return `🍭 ${findTrail(r.trail)?.name || 'Trail'}`;
  if (r.pet) return `${findAnimal(r.pet)?.emoji || '🐾'} ${r.pet}`;
  return '🎁 A gift';
}
export function rewardEmoji(r) {
  if (r.canes) return '🍭';
  if (r.petals) return '🌸';
  if (r.boost) return r.boost === 'all' ? '🌟' : BOOSTS.find((b) => b.id === r.boost)?.emoji || '⚡';
  if (r.gear) return gearInfo(r.gear).emoji;
  if (r.ranger) return '🧑';
  if (r.bossSkin) return '🎅';
  if (r.trail) return '🌈';
  return '🎁';
}

// 俾一樣獎（改 state；save() 由叫嘅人做）→ 回傳真係得到嘅文字
export function giveWinterReward(r) {
  if (r.canes) {
    addCanes(r.canes);
    return `+${fmt(r.canes)} 🍭 Candy Canes`;
  }
  if (r.petals) {
    const got = addPetals(r.petals);
    if (got > 0) return `+${got} 🌸 Snowy Petals`;
    addCanes(r.petals * 5); // 今季 Petals 攞晒（SNOWY_PETALS_MAX）：換做 Candy Canes
    return `🌸 Petal limit (${SNOWY_PETALS_MAX}) reached: +${r.petals * 5} 🍭 instead`;
  }
  if (r.boost) {
    const ids = r.boost === 'all' ? BOOST_IDS() : [r.boost];
    for (const id of ids) addBoostFor(id, r.minutes * 60);
    renderChips();
    return `${rewardText(r)}!`;
  }
  if (r.gear) {
    addGear(r.gear, r.n || 1);
    renderHotbar();
    return `+${rewardText(r)} (in your 🎒 Gears)`;
  }
  if (r.ranger) {
    if ((state.ownedRanger || []).includes(r.ranger)) {
      addCanes(500);
      return `You already have the ${rangerName(r.ranger)}: +500 🍭`;
    }
    state.ownedRanger = [...(state.ownedRanger || ['ranger']), r.ranger];
    return `🧑 NEW SKIN: ${rangerName(r.ranger)}! Wear it at the 🛍️ Skin Shop`;
  }
  if (r.bossSkin) {
    if (state.santaBossSkin) {
      addCanes(500);
      return 'You already have the Santa Boss Skin: +500 🍭';
    }
    state.santaBossSkin = true;
    return '🎅 SANTA BOSS SKIN unlocked! Press E next to a Boss to dress it up';
  }
  if (r.trail) {
    const t = findTrail(r.trail);
    if ((state.trails || []).includes(r.trail)) {
      addCanes(500);
      return `You already have the ${t?.name}: +500 🍭`;
    }
    state.trails = [...new Set([...(state.trails || []), r.trail])];
    state.trail = r.trail;
    return `🌈 NEW TRAIL: ${t?.name} (Luck x${t?.luck}) - it's on now!`;
  }
  if (r.pet) {
    const info = findAnimal(r.pet);
    giveChestReward({ name: r.pet, rarity: info?.rarity || 'Legendary' });
    return `${info?.emoji || '🐾'} ${r.pet.toUpperCase()} (${(info?.rarity || '').toUpperCase()}) joined you!`;
  }
  return '🎁';
}

// ======================== 🎄 聖誕月曆 ========================
function calState() {
  if (state.calendar?.season !== SEASON) state.calendar = { season: SEASON, claimed: [] };
  return state.calendar;
}
const today = () => calendarDay();
const canClaim = (day) => !calState().claimed.includes(day) && (day === today() || (CALENDAR_CATCH_UP && day < today()));
export const calendarReady = () => CALENDAR.some((_, i) => canClaim(i + 1));

const CAL_CSS = `
.xm-cal-top { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: center; margin: 2px 0 10px; }
.xm-pill { display: inline-flex; gap: 6px; align-items: center; padding: 5px 12px; border-radius: 999px; font-weight: 800; color: #fff; background: linear-gradient(180deg, #c62828, #8e0000); border: 2px solid #ffd54f; box-shadow: 0 2px 0 rgba(0,0,0,0.25); }
.xm-pill.green { background: linear-gradient(180deg, #2e7d32, #1b5e20); }
.xm-say { text-align: center; font-weight: 700; margin: 0 4px 12px; color: #fff8e1; }
.xm-say b { color: #fff59d; }
.xm-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 10px 8px; padding-top: 4px; }
/* 🎁 每格係一份真禮物：盒 + 蓋（有雪）+ 蝴蝶結 + 日子吊牌（Issue #26：舊嘅平面色格「bad」） */
.xm-door { position: relative; aspect-ratio: 1 / 1.12; color: #fff; font-weight: 900; --rib: #ffd54f; --tag: #b71c1c;
  --paper: radial-gradient(circle at 25% 25%, rgba(255,255,255,0.85) 9%, transparent 11%) 0 0 / 20px 20px, radial-gradient(circle at 75% 75%, rgba(255,255,255,0.85) 9%, transparent 11%) 0 0 / 20px 20px, linear-gradient(160deg, #e53935, #8e0000); }
.xm-door.p1 { --paper: repeating-linear-gradient(45deg, rgba(255,213,79,0.6) 0 5px, transparent 5px 14px), linear-gradient(160deg, #43a047, #1b5e20); --rib: #e53935; --tag: #1b5e20; }
.xm-door.p2 { --paper: radial-gradient(circle, rgba(255,255,255,0.9) 11%, transparent 13%) 0 0 / 15px 15px, linear-gradient(160deg, #1e88e5, #0d3c7a); --rib: #fafafa; --tag: #0d47a1; }
.xm-door.p3 { --paper: repeating-linear-gradient(-45deg, #e53935 0 7px, #fff6f6 7px 14px); --rib: #2e7d32; --tag: #c62828; }
.xm-door.p4 { --paper: linear-gradient(90deg, rgba(255,255,255,0.2) 50%, transparent 50%) 0 0 / 14px 14px, linear-gradient(0deg, rgba(0,0,0,0.18) 50%, transparent 50%) 0 0 / 14px 14px, linear-gradient(160deg, #2e7d32, #0b3d10); --rib: #ffd54f; --tag: #1b5e20; }
.xm-door.p5 { --paper: radial-gradient(circle, rgba(255,235,59,0.95) 10%, transparent 12%) 0 0 / 17px 17px, linear-gradient(160deg, #00897b, #004d40); --rib: #e53935; --tag: #00695c; }
.xm-door.gold { --paper: linear-gradient(135deg, #fff8c4 0%, #ffd54f 25%, #ffb300 50%, #ffe57f 70%, #ffa000 100%); --rib: #d50000; --tag: #8d4b00; filter: drop-shadow(0 0 7px rgba(255,235,59,0.95)); }
.xm-door .bx { position: absolute; left: 9%; right: 9%; top: 37%; bottom: 3%; border-radius: 7px; background: var(--paper); box-shadow: inset 0 -8px 0 rgba(0,0,0,0.22), inset 0 3px 0 rgba(255,255,255,0.2), 0 4px 0 rgba(0,0,0,0.3); }
.xm-door .bx::before { content: ''; position: absolute; left: 43%; width: 14%; top: 0; bottom: 0; background: var(--rib); box-shadow: inset 2px 0 0 rgba(255,255,255,0.45), inset -2px 0 0 rgba(0,0,0,0.2); }
.xm-door.gold .bx::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.75) 45%, transparent 60%) 0 0 / 260% 100%; animation: xm-shine 2.2s linear infinite; }
@keyframes xm-shine { from { background-position: 160% 0; } to { background-position: -110% 0; } }
.xm-door .ld { position: absolute; left: 4%; right: 4%; top: 25%; height: 15%; border-radius: 6px; background: var(--paper); filter: brightness(1.12); box-shadow: inset 0 -4px 0 rgba(0,0,0,0.25), 0 3px 4px rgba(0,0,0,0.35); }
.xm-door .ld::before { content: ''; position: absolute; left: 42%; width: 16%; top: 0; bottom: 0; background: var(--rib); }
.xm-door .ld::after { content: ''; position: absolute; left: -2%; right: -2%; top: -30%; height: 50%; background: #fff; border-radius: 10px 10px 50% 50% / 10px 10px 70% 70%; box-shadow: 0 2px 0 rgba(170,210,255,0.8); }
.xm-door .bw { position: absolute; left: 26%; width: 48%; top: 8%; height: 21%; background: radial-gradient(circle at 50% 78%, var(--rib) 17%, transparent 19%); }
.xm-door .bw::before, .xm-door .bw::after { content: ''; position: absolute; top: 8%; width: 50%; height: 80%; background: var(--rib); border-radius: 50% 50% 45% 45% / 60% 60% 40% 40%; box-shadow: inset 0 -3px 0 rgba(0,0,0,0.25), inset 0 2px 0 rgba(255,255,255,0.45); }
.xm-door .bw::before { left: 0; transform: rotate(-24deg); }
.xm-door .bw::after { right: 0; transform: rotate(24deg); }
.xm-door .tag { position: absolute; left: 50%; top: 55%; transform: translate(-50%, -50%); z-index: 2; min-width: 44%; padding: 1px 6px; border-radius: 999px; background: #fffdf5; color: var(--tag); border: 2px solid var(--rib);
  font-size: clamp(13px, 2.6vw, 21px); text-align: center; box-shadow: 0 2px 0 rgba(0,0,0,0.35); line-height: 1.25; }
.xm-door .r { position: absolute; left: 4%; right: 4%; bottom: 6%; z-index: 2; font-size: clamp(8px, 1.3vw, 11px); line-height: 1.1; text-align: center; text-shadow: 0 1px 2px #000, 0 0 3px #000; }
.xm-door.locked { filter: saturate(0.9) brightness(0.9); }
.xm-door.locked.gold { filter: drop-shadow(0 0 7px rgba(255,235,59,0.95)); }
.xm-door.gold .r { color: #fff59d; }
.xm-door.missed { filter: grayscale(0.9) brightness(0.55); }
.xm-door.ready { cursor: pointer; animation: xm-hop 1.1s ease-in-out infinite; filter: drop-shadow(0 0 10px #fff59d) drop-shadow(0 0 3px #fff); }
.xm-door.ready .ld, .xm-door.ready .bw { animation: xm-lid 1.1s ease-in-out infinite; }
.xm-door.ready .tag { font-size: clamp(15px, 3vw, 24px); }
.xm-door.ready .r { color: #fff59d; font-size: clamp(10px, 1.7vw, 13px); font-weight: 900; }
@keyframes xm-hop { 0%, 100% { transform: translateY(0) rotate(-2deg); } 30% { transform: translateY(-7%) rotate(2deg); } 60% { transform: translateY(0) rotate(-1deg); } }
@keyframes xm-lid { 0%, 100% { transform: translateY(0); } 30% { transform: translateY(-16%) rotate(-4deg); } }
.xm-door.open .ld { transform: translate(22%, -38%) rotate(20deg); }
.xm-door.open .bw { transform: translate(26%, -48%) rotate(20deg); }
.xm-door.open .bx { filter: brightness(0.85); }
.xm-door.open .d { position: absolute; left: 0; right: 0; top: 30%; z-index: 2; text-align: center; font-size: clamp(20px, 4.4vw, 34px); filter: drop-shadow(0 2px 2px rgba(0,0,0,0.5)); }
.xm-door.open .r { background: rgba(255,253,245,0.95); color: #5d4037; border-radius: 8px; text-shadow: none; font-weight: 800; padding: 2px; }
@keyframes xm-wiggle { 0%, 100% { transform: rotate(-2deg) scale(1.03); } 50% { transform: rotate(2deg) scale(1.08); } }
.xm-pop { margin-top: 12px; text-align: center; font-weight: 900; font-size: 18px; color: #fff59d; text-shadow: 0 2px 0 #000; min-height: 1.4em; }
.xm-shop { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.xm-item { border-radius: 14px; padding: 10px 8px; text-align: center; color: #fff; background: linear-gradient(170deg, rgba(198,40,40,0.9), rgba(94,10,10,0.92)); border: 2px solid #ffd54f; display: flex; flex-direction: column; gap: 4px; align-items: center; }
.xm-item:nth-child(even) { background: linear-gradient(170deg, rgba(46,125,50,0.92), rgba(13,60,18,0.92)); }
.xm-item .e { font-size: 30px; line-height: 1.1; }
.xm-item b { font-size: 14px; }
.xm-item small { font-size: 11px; opacity: 0.9; min-height: 2.4em; }
.xm-item button { font-weight: 900; border-radius: 999px; padding: 5px 12px; border: 2px solid #5d4037; background: #ffd54f; color: #4e342e; cursor: pointer; }
.xm-ride.home { background: #ef9a9a; color: #7f0000; }
.xm-ride { font-weight: 900; border-radius: 999px; padding: 7px 18px; border: 2px solid #5d4037; background: #a5d6a7; color: #1b5e20; cursor: pointer; font-size: 15px; }
.xm-item button.grey { background: #cfd8dc; color: #546e7a; border-color: #90a4ae; cursor: default; }
#panel[data-kind="xmasCal"] .card.wide, #panel[data-kind="hollyShop"] .card.wide {
  width: min(900px, calc(100vw - 24px)); color: #fff8e1;
  background: radial-gradient(120% 45% at 50% 0%, rgba(255, 213, 79, 0.28) 0%, rgba(255, 213, 79, 0) 70%),
    radial-gradient(3px 3px at 12% 30%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 70% 18%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 88% 62%, #fff 50%, transparent 51%), radial-gradient(3px 3px at 35% 82%, #fff 50%, transparent 51%),
    linear-gradient(170deg, #12401c 0%, #0b2a13 55%, #071a0c 100%);
  border: 4px solid #ffd54f; box-shadow: 0 0 0 4px #b71c1c, 0 12px 0 rgba(0,0,0,0.25), 0 24px 60px rgba(0,0,0,0.55);
}
#panel[data-kind="hollyShop"] .card.wide { background: radial-gradient(120% 45% at 50% 0%, rgba(255, 213, 79, 0.25) 0%, rgba(255, 213, 79, 0) 70%), linear-gradient(170deg, #5a0f0f 0%, #3a0808 55%, #220404 100%); box-shadow: 0 0 0 4px #1b5e20, 0 12px 0 rgba(0,0,0,0.25), 0 24px 60px rgba(0,0,0,0.55); }
#panel[data-kind="xmasCal"] #panel-title { background: repeating-linear-gradient(-45deg, #c62828 0 22px, #e53935 22px 44px); border-bottom-color: #7f0000; color: #fff; }
#panel[data-kind="hollyShop"] #panel-title { background: repeating-linear-gradient(-45deg, #2e7d32 0 22px, #388e3c 22px 44px); border-bottom-color: #0d3b12; color: #fff; }
#panel[data-kind="xmasCal"] #panel-close, #panel[data-kind="hollyShop"] #panel-close { background: linear-gradient(180deg, #ffd54f, #ffb300); color: #4e342e; box-shadow: 0 4px 0 #8d6e00; }
body:has(#panel:not([hidden])) #winter-banner { visibility: hidden; }
#winter-banner { position: fixed; left: 50%; transform: translateX(-50%); top: 104px; z-index: 5; pointer-events: none; display: flex; align-items: flex-start; gap: 6px; font: 800 13px/1.2 "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif; }
#winter-banner span { padding: 3px 10px; border-radius: 999px; color: #fff; background: linear-gradient(180deg, rgba(198,40,40,0.92), rgba(127,0,0,0.92)); border: 2px solid #ffd54f; text-shadow: 0 1px 2px #000; white-space: nowrap; box-shadow: 0 2px 0 rgba(0,0,0,0.25); }
#winter-banner span.green { background: linear-gradient(180deg, rgba(46,125,50,0.92), rgba(13,60,18,0.92)); }
#winter-banner span.live { animation: xm-glow 0.9s ease-in-out infinite alternate; }
@keyframes xm-glow { from { box-shadow: 0 0 4px #fff59d; } to { box-shadow: 0 0 16px #fff59d; } }
body.mobile #winter-banner { font-size: 10px; top: auto; bottom: calc(env(safe-area-inset-bottom, 0px) + 172px); } /* 手機：頂部太多嘢 → 放喺快捷欄上面 */
@media (orientation: landscape) { body.mobile #winter-banner { bottom: calc(env(safe-area-inset-bottom, 0px) + 96px); } }
body.in-movie #winter-banner, body.in-rodeo #winter-banner, body.in-halloween #winter-banner { visibility: hidden; }
/* 📱 Issue #30：手機唔用 drop-shadow 濾鏡同反光動畫（食記憶體），用 box-shadow 代替 */
body.mobile .xm-door, body.mobile .xm-door.gold, body.mobile .xm-door.ready, body.mobile .xm-door.locked.gold { filter: none; }
body.mobile .xm-door.gold .bx::after { animation: none; display: none; }
body.mobile .xm-door.gold .bx, body.mobile .xm-door.ready .bx { box-shadow: 0 0 10px rgba(255,235,59,0.9), inset 0 -8px 0 rgba(0,0,0,0.22); }
body.mobile .xm-door.ready .ld, body.mobile .xm-door.ready .bw { animation: none; }
@media (max-width: 560px) { .xm-grid { gap: 6px 4px; } .xm-door .r { display: none; } .xm-door.ready .r, .xm-door.open .r { display: block; font-size: 8px; } .xm-door .tag { border-width: 1px; padding: 0 3px; } }
`;

function calendarHtml() {
  const cs = calState();
  const now = today();
  const doors = CALENDAR.map((rewards, i) => {
    const day = i + 1;
    const isBig = CALENDAR_BIG_DAYS.includes(day);
    const paper = isBig ? ' gold' : ` p${day % 6}`; // 🎁 花紙：6 款輪住；⭐ 大日子一定係金色
    const art = '<i class="bx"></i><i class="ld"></i><i class="bw"></i>';
    if (cs.claimed.includes(day)) return `<div class="xm-door open${paper}">${art}<span class="d">${rewardEmoji(rewards[0])}</span><span class="r">✔ Dec ${day}<br>${rewards.map(rewardText).join(' + ')}</span></div>`;
    if (canClaim(day)) return `<div class="xm-door ready${paper}" data-cal="${day}">${art}<span class="tag">${day}</span><span class="r">🎁 OPEN!</span></div>`;
    if (day < now) return `<div class="xm-door missed${paper}">${art}<span class="tag">${day}</span><span class="r">missed</span></div>`;
    return `<div class="xm-door locked${paper}">${art}<span class="tag">${day}</span><span class="r">${isBig ? '⭐ BIG GIFT' : ''}</span></div>`;
  }).join('');
  const left = 31 - cs.claimed.length;
  const testing = !isWinterEventDate() ? '<div class="xm-say">🧪 Test mode: today counts as Dec ' + now + '</div>' : '';
  return `<div class="xm-cal-top"><span class="xm-pill">📅 Today: Dec ${now}</span><span class="xm-pill green">🎁 ${cs.claimed.length}/31 opened</span><span class="xm-pill">🍭 ${fmt(state.candyCanes || 0)}</span><span class="xm-pill green">🌸 ${fmt(state.snowyPetals || 0)}</span></div>
    ${testing}<div class="xm-say">🎄 Open one gift every day in December! ⭐ The <b>golden</b> presents are the BIG gifts - always on <b>Dec 24</b> (🎅 Santa Boss Skin), <b>Dec 25</b> (🍭 Candy Cane Trail) and <b>Dec 31</b> (🎆 2026 Ranger).${left ? '' : ' You opened them ALL! 🎉'}</div>
    <div class="xm-grid">${doors}</div><div class="xm-pop" id="xm-cal-pop"></div>`;
}

// ======================== 🎅 Santa + 🎄 Santa's Track ========================
// state.santaTrack = { season, presents（今季開咗幾多份 Parade 禮物）, claimed: [第幾格], met（同 Santa 講過嘢未）}
export function trackState() {
  if (state.santaTrack?.season !== SEASON) state.santaTrack = { season: SEASON, presents: 0, claimed: [], met: false };
  return state.santaTrack;
}
const trackCanClaim = (i) => trackState().presents >= SANTA_TRACK[i].at && !trackState().claimed.includes(i);
export const trackReady = () => SANTA_TRACK.some((_, i) => trackCanClaim(i));
function petCardInfo(r) {
  const info = r.pet ? findAnimal(r.pet) : null;
  return info ? { rarity: info.rarity, emoji: info.emoji } : null;
}
const RARITY_COL = { Common: '#b0bec5', Rare: '#42a5f5', Epic: '#ab47bc', Legendary: '#ffca28', Mythic: '#ff4081', Eternal: '#18ffff', Divine: '#ffe27a' };
function paradeTimes(n = 3, now = Date.now()) {
  const l = localMs(now);
  const nextStart = now - (l % PARADE_MS) + PARADE_MS;
  return Array.from({ length: n }, (_, i) => nextStart + i * PARADE_MS);
}
function santaTalkHtml() {
  const ps = paradeStatus();
  const flying = ps.into > 0 && ps.into < PARADE_SECONDS;
  const times = paradeTimes(3).map(clockText).join(' · ');
  return `<div class="xm-santa"><div class="xm-santa-face">🎅</div><div class="xm-bubble">
      <p><b>Ho ho ho! Hello, Ranger!</b> I'm Santa, and this is my sleigh and my reindeer team. 🦌🦌🦌</p>
      <p>Every <b>:00</b> and <b>:30</b> on the clock I take off for the <b>🎅 SANTA PARADE</b>: we fly loops over the Hub and I <b>throw presents</b> everywhere!</p>
      <p>Look for the <b>glowing light beams</b> and <b>walk through the presents</b> to open them: 🍭 Candy Canes, 🌸 Snowy Petals, boosts, 👑 Royal Chests, even a 🦌 Festive Reindeer!</p>
      <p>Every present you open fills up <b>🎄 Santa's Track</b> - every 5 presents is a gift from me, and there are <b>4 brand-new Christmas pets</b> on it! 🍪🐹🦊🐧</p>
    </div></div>
    <div class="xm-cal-top"><span class="xm-pill ${flying ? 'green' : ''}" id="st-count">${flying ? `🎅 PARADE NOW! ${mmss(PARADE_SECONDS - ps.into)}` : `⏰ Next parade in ${mmss(((ps.next || Date.now()) - Date.now()) / 1000)}`}</span><span class="xm-pill green">📅 ${times}</span></div>
    <div style="text-align:center;margin-top:8px"><button class="xm-ride" data-sttrack="1">🎄 Open Santa's Track</button></div>`;
}
function santaTrackHtml() {
  const ts = trackState();
  const ps = paradeStatus();
  const flying = ps.into > 0 && ps.into < PARADE_SECONDS;
  const max = SANTA_TRACK[SANTA_TRACK.length - 1].at;
  const nextTier = SANTA_TRACK.find((t) => ts.presents < t.at);
  const pct = Math.min(100, (ts.presents / max) * 100);
  const times = paradeTimes(4).map(clockText);
  const cards = SANTA_TRACK.map((tier, i) => {
    const pet = tier.rewards.map(petCardInfo).find(Boolean);
    const claimed = ts.claimed.includes(i);
    const ready = trackCanClaim(i);
    const cls = claimed ? 'done' : ready ? 'ready' : 'locked';
    const style = pet ? ` style="--rc:${RARITY_COL[pet.rarity] || '#ffd54f'}"` : '';
    const btn = claimed ? '<span class="st-ok">✔ Claimed</span>' : ready ? `<button data-stclaim="${i}">🎁 Claim!</button>` : `<span class="st-need">${tier.at - ts.presents} more 🎁</span>`;
    return `<div class="st-tier ${cls}${pet ? ' pet' : ''}"${style}><div class="st-at">${tier.at} 🎁</div><div class="st-e">${pet ? pet.emoji : rewardEmoji(tier.rewards[0])}</div><div class="st-name">${tier.rewards.map(rewardText).join(' + ')}${pet ? `<br><i>${pet.rarity} pet!</i>` : ''}</div>${btn}</div>`;
  }).join('');
  const anyReady = trackReady();
  return `<div class="xm-cal-top"><span class="xm-pill green">🎁 ${ts.presents} presents opened</span>
      <span class="xm-pill ${flying ? 'green live' : ''}" id="st-count">${flying ? `🎅 PARADE NOW! ${mmss(PARADE_SECONDS - ps.into)} left` : `⏰ Next parade in ${mmss(((ps.next || Date.now()) - Date.now()) / 1000)}`}</span>
      <span class="xm-pill">🍭 ${fmt(state.candyCanes || 0)}</span></div>
    <div class="xm-say">🎅 <b>Santa:</b> "${nextTier ? `Open <b>${nextTier.at - ts.presents}</b> more Parade present${nextTier.at - ts.presents === 1 ? '' : 's'} for your next gift!` : 'You finished my whole track - you are the BEST helper! Ho ho ho!'}" &nbsp;📅 Next parades: <b>${times.join(' · ')}</b></div>
    <div class="st-bar"><i style="width:${pct}%"></i>${SANTA_TRACK.map((t) => `<b style="left:${(t.at / max) * 100}%" class="${ts.presents >= t.at ? 'on' : ''}"></b>`).join('')}</div>
    ${anyReady ? '<div style="text-align:center;margin:6px 0 10px"><button class="xm-ride" data-stclaim="all">🎁 Claim all ready gifts</button></div>' : ''}
    <div class="st-grid">${cards}</div><div class="xm-pop" id="st-pop"></div>`;
}
const TRACK_CSS = `
.xm-santa { display: flex; gap: 12px; align-items: flex-start; margin: 4px 0 12px; }
.xm-santa-face { font-size: 64px; line-height: 1; filter: drop-shadow(0 4px 0 rgba(0,0,0,0.3)); animation: xm-wiggle 1.6s ease-in-out infinite; }
.xm-bubble { position: relative; background: #fffdf6; color: #4e342e; border-radius: 18px; padding: 10px 14px; border: 3px solid #ffd54f; box-shadow: 0 4px 0 rgba(0,0,0,0.25); font-weight: 600; }
.xm-bubble::before { content: ''; position: absolute; left: -14px; top: 22px; border: 8px solid transparent; border-right: 8px solid #ffd54f; }
.xm-bubble p { margin: 4px 0; line-height: 1.35; text-align: left; }
.xm-bubble b { color: #b71c1c; }
#panel[data-kind="santaTrack"] .st-bar { position: relative; height: 18px; border-radius: 9px; background: rgba(0,0,0,0.45); border: 2px solid #fff; margin: 4px 6px 12px; overflow: visible; }
#panel[data-kind="santaTrack"] .st-bar > i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 7px; background: repeating-linear-gradient(-45deg, #e53935 0 10px, #ffffff 10px 20px); box-shadow: 0 0 10px #fff59d; }
#panel[data-kind="santaTrack"] .st-bar > b { position: absolute; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: #455a64; border: 1px solid #fff; }
#panel[data-kind="santaTrack"] .st-bar > b.on { background: #ffd54f; }
#panel[data-kind="santaTrack"] .st-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 8px; }
#panel[data-kind="santaTrack"] .st-tier { position: relative; border-radius: 12px; padding: 6px 6px 8px; text-align: center; color: #fff; background: linear-gradient(170deg, rgba(46,125,50,0.92), rgba(13,60,18,0.92)); border: 2px solid #ffd54f; display: flex; flex-direction: column; gap: 3px; align-items: center; }
#panel[data-kind="santaTrack"] .st-tier:nth-child(even) { background: linear-gradient(170deg, rgba(198,40,40,0.9), rgba(94,10,10,0.92)); }
#panel[data-kind="santaTrack"] .st-tier.pet { border: 3px solid var(--rc); box-shadow: 0 0 14px var(--rc); background: radial-gradient(circle at 50% 30%, rgba(255,255,255,0.25), rgba(0,0,0,0) 60%), linear-gradient(170deg, #1a237e, #0d1240); }
#panel[data-kind="santaTrack"] .st-tier.pet i { color: var(--rc); font-style: normal; font-weight: 900; }
#panel[data-kind="santaTrack"] .st-tier.locked { filter: saturate(0.6) brightness(0.8); }
#panel[data-kind="santaTrack"] .st-tier.done { opacity: 0.7; }
#panel[data-kind="santaTrack"] .st-tier.ready { animation: xm-wiggle 1s ease-in-out infinite; box-shadow: 0 0 16px #fff59d; }
#panel[data-kind="santaTrack"] .st-at { font-weight: 900; font-size: 13px; background: rgba(0,0,0,0.35); border-radius: 999px; padding: 1px 8px; }
#panel[data-kind="santaTrack"] .st-e { font-size: 30px; line-height: 1.1; }
#panel[data-kind="santaTrack"] .st-name { font-size: 11px; font-weight: 700; min-height: 2.6em; line-height: 1.2; white-space: normal; overflow-wrap: anywhere; max-width: 100%; }
#panel[data-kind="santaTrack"] .st-tier button { font-weight: 900; border-radius: 999px; padding: 4px 10px; border: 2px solid #5d4037; background: #ffd54f; color: #4e342e; cursor: pointer; }
#panel[data-kind="santaTrack"] .st-ok { font-weight: 900; color: #b9f6ca; font-size: 12px; }
#panel[data-kind="santaTrack"] .st-need { font-size: 11px; opacity: 0.9; font-weight: 800; }
#panel[data-kind="santaTalk"] .card.wide, #panel[data-kind="santaTrack"] .card.wide {
  width: min(900px, calc(100vw - 24px)); color: #fff8e1;
  background: radial-gradient(120% 45% at 50% 0%, rgba(255, 213, 79, 0.28) 0%, rgba(255, 213, 79, 0) 70%),
    radial-gradient(3px 3px at 12% 30%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 70% 18%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 88% 62%, #fff 50%, transparent 51%),
    linear-gradient(170deg, #12401c 0%, #0b2a13 55%, #071a0c 100%);
  border: 4px solid #ffd54f; box-shadow: 0 0 0 4px #b71c1c, 0 12px 0 rgba(0,0,0,0.25), 0 24px 60px rgba(0,0,0,0.55);
}
#panel[data-kind="santaTalk"] #panel-title, #panel[data-kind="santaTrack"] #panel-title { background: repeating-linear-gradient(-45deg, #c62828 0 22px, #e53935 22px 44px); border-bottom-color: #7f0000; color: #fff; }
#panel[data-kind="santaTalk"] #panel-close, #panel[data-kind="santaTrack"] #panel-close { background: linear-gradient(180deg, #ffd54f, #ffb300); color: #4e342e; box-shadow: 0 4px 0 #8d6e00; }
@media (max-width: 560px) { .xm-santa-face { font-size: 40px; } #panel[data-kind="santaTrack"] .st-grid { grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); } }
`;

// ======================== 🚂 Holly Train：村莊交易（每條村每次 3 樣，隨機）========================
let village = null; // { name, index, key } 而家停緊嘅村（hollyTrain.js onVillage）
let trainRef = null;
const soldInVisit = new Map(); // key → Set(已買嘅 id)
function ownedShopItem(it) {
  if (it.kind === 'ranger') return (state.ownedRanger || []).includes(it.skin);
  if (it.kind === 'trail') return (state.trails || []).includes(it.trail);
  return false;
}
// 每次到村：由 TRAIN_TRADE_POOL 抽 TRAIN_VILLAGE_ITEMS 樣（跟 weight；已經有嘅皮膚／Trail 唔出）
function villageOffers(v) {
  const rand = seeded(hashKey(`v${v.key}`));
  const pool = TRAIN_TRADE_POOL.filter((it) => !ownedShopItem(it));
  const out = [];
  while (out.length < TRAIN_VILLAGE_ITEMS && pool.length) {
    const total = pool.reduce((t, it) => t + it.weight, 0);
    let r = rand() * total;
    let k = 0;
    while (k < pool.length - 1 && (r -= pool[k].weight) > 0) k++;
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}
function shopHtml() {
  const v = village || { name: 'Holly Village', index: 0, key: 'test' };
  const canes = state.candyCanes || 0;
  const sold = soldInVisit.get(v.key) || new Set();
  const items = villageOffers(v).map((it) => {
    const owned = ownedShopItem(it) && !sold.has(it.id);
    const btn = sold.has(it.id) ? '<button class="grey" disabled>✔ Traded!</button>'
      : owned ? '<button class="grey" disabled>✔ You have it</button>'
        : canes >= it.cost ? `<button data-xmshop="${it.id}">🍭 ${fmt(it.cost)}</button>`
          : `<button class="grey" disabled>🍭 ${fmt(it.cost)}</button>`;
    return `<div class="xm-item"><span class="e">${it.emoji}</span><b>${it.name}</b><small>${it.text}</small>${btn}</div>`;
  }).join('');
  const riding = trainRef?.atVillage;
  return `<div class="xm-cal-top"><span class="xm-pill">🍭 ${fmt(canes)} Candy Canes</span><span class="xm-pill green">🏘️ ${v.name} · stop ${v.index + 1}</span></div>
    <div class="xm-say">🧝 <b>Holly the Elf:</b> "Welcome to ${v.name}! Every village trades <b>different</b> things - here are today's ${TRAIN_VILLAGE_ITEMS}. Ride on to find more!"</div>
    <div class="xm-shop">${items}</div><div class="xm-pop" id="xm-shop-pop"></div>
    ${riding ? '<div style="text-align:center;margin-top:12px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="xm-ride" data-xmride="1">🚂 Keep riding</button><button class="xm-ride home" data-xmhome="1">🏠 Go home</button></div>' : ''}`;
}
function buyShop(it, { play, popup, announce }) {
  if (ownedShopItem(it)) return;
  if (!spendCanes(it.cost)) {
    play('wrong');
    popup('🍭 Not enough Candy Canes yet! Grab presents in the 🎅 Santa Parade');
    return null;
  }
  let text;
  if (it.kind === 'ranger') text = giveWinterReward({ ranger: it.skin });
  else if (it.kind === 'pet') text = giveWinterReward({ pet: it.pet });
  else if (it.kind === 'gear') text = giveWinterReward({ gear: it.gear, n: 1 });
  else if (it.kind === 'chest') text = giveWinterReward({ gear: TRAIN_CHEST_POOL[Math.floor(Math.random() * TRAIN_CHEST_POOL.length)], n: 1 });
  else if (it.kind === 'boost') text = giveWinterReward({ boost: it.boost, minutes: it.minutes });
  else if (it.kind === 'petals') text = giveWinterReward({ petals: it.petals });
  else if (it.kind === 'trail') text = giveWinterReward({ trail: it.trail });
  else if (it.kind === 'speed' || it.kind === 'iq') {
    const key = it.kind === 'speed' ? 'speed' : 'iq';
    const add = Math.max(1000, Math.round((state[key] || 0) * it.percent / 100));
    state[key] = (state[key] || 0) + add;
    text = `+${fmt(add)} ${key === 'speed' ? '⚡ Speed' : '🧠 IQ'}`;
  }
  play(it.kind === 'pet' || it.kind === 'ranger' ? 'magic' : 'coin');
  if (it.kind === 'pet' || it.kind === 'ranger') announce(`🛍️ ${text}`);
  else popup(text);
  save();
  return text;
}

// ======================== ⏰ 時間表（本地時間）========================
const localMs = (now) => now - new Date(now).getTimezoneOffset() * 60000;
const PARADE_MS = PARADE_EVERY_MINUTES * 60000;
const HOUR = 3600000;
const clockText = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const mmss = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
let forcedParade = 0; // 測試：game.winter.parade()
let forcedTrain = 0; // 測試：game.winter.train()
function paradeStatus(now = Date.now()) {
  if (forcedParade && now - forcedParade < (PARADE_SECONDS + PRESENT_STAY_SECONDS + 20) * 1000) return { key: `f${forcedParade}`, into: (now - forcedParade) / 1000, start: forcedParade };
  const l = localMs(now);
  const slot = Math.floor(l / PARADE_MS);
  return { key: `p${slot}`, into: (l % PARADE_MS) / 1000, start: now - (l % PARADE_MS), next: now - (l % PARADE_MS) + PARADE_MS };
}
function trainStatus(now = Date.now()) {
  const open = TRAIN_OPEN_MINUTES * 60;
  if (forcedTrain && (now - forcedTrain) / 1000 < open) return { key: `f${forcedTrain}`, open: true, left: open - (now - forcedTrain) / 1000 };
  const l = localMs(now);
  const into = (l % HOUR) / 1000;
  const start = now - (l % HOUR);
  return { key: `t${Math.floor(l / HOUR)}`, open: into < open, left: open - into, next: start + HOUR };
}

// ======================== 🎁 Santa Parade ========================
// 固定隨機（同一場 Parade 每部機都一樣位置）
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashKey = (k) => [...k].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
const ENTER = 9; // 頭 9 秒：由休息位（SANTA_REST）起飛，飛上去兜圈
const LEAVE = 10; // 尾 10 秒：飛返休息位降落
const DROP_FALL = 2.4; // 禮物由 Santa 隻手拋落地要幾耐（秒）
const LOOP_SEC = 34; // 兜一圈幾多秒
const REST_POS = new THREE.Vector3(SANTA_REST.x, SANTA_REST.y || 0, SANTA_REST.z); // 🎄 Issue #41：可能喺大木板地上面

// 兜圈（順時針；由上面望）
function loopAt(t, out = new THREE.Vector3()) {
  const P = PARADE_PATH;
  const a = -0.45 - (t - ENTER) * ((2 * PI) / LOOP_SEC);
  const r = P.r + Math.sin(t * 0.35) * 2.5;
  return out.set(P.cx + Math.cos(a) * r, P.y + Math.sin(t * 0.9) * 1.2, P.cz + Math.sin(a) * r);
}
const _b = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const _tA = new THREE.Vector3();
const _tB = new THREE.Vector3();
function bezier(p0, p1, p2, p3, u, out) {
  const v = 1 - u;
  return out.set(0, 0, 0).addScaledVector(p0, v * v * v).addScaledVector(p1, 3 * v * v * u).addScaledVector(p2, 3 * v * u * u).addScaledVector(p3, u * u * u);
}
// 雪橇喺第 t 秒喺邊：起飛（Bezier）→ 兜圈 → 降落（Bezier）；t < 0 或者 ≥ PARADE_SECONDS = 喺休息位
function sleighAt(t, out = new THREE.Vector3()) {
  if (t <= 0 || t >= PARADE_SECONDS) return out.copy(REST_POS);
  if (t < ENTER) {
    const u = t / ENTER;
    loopAt(ENTER, _b[3]);
    loopAt(ENTER - 0.3, _tA);
    _b[2].copy(_b[3]).addScaledVector(_tA.sub(_b[3]).normalize(), 9); // 順住兜圈方向入圈
    _b[0].copy(REST_POS);
    _b[1].copy(REST_POS).add(_tB.set(0, 1.2, -7)); // 先向前衝一段再升
    return bezier(_b[0], _b[1], _b[2], _b[3], u * u * (1.6 - 0.6 * u), out);
  }
  const T0 = PARADE_SECONDS - LEAVE;
  if (t > T0) {
    const u = (t - T0) / LEAVE;
    loopAt(T0, _b[0]);
    loopAt(T0 + 0.3, _tA);
    _b[1].copy(_b[0]).addScaledVector(_tA.sub(_b[0]).normalize(), 11);
    _b[2].copy(REST_POS).add(_tB.set(0, 8, 6)); // 由後面高處落嚟
    _b[3].copy(REST_POS);
    return bezier(_b[0], _b[1], _b[2], _b[3], 1 - (1 - u) * (1 - u), out);
  }
  return loopAt(t, out);
}

// 禮物嘅落地位：Hub 入面隨機（要行得到；唔好喺聖誕樹、車站月台上面）
function presentSpots(key, isWalkable) {
  const rand = seeded(hashKey(key));
  const out = [];
  let guard = 0;
  while (out.length < PARADE_PRESENTS && guard++ < 2000) {
    const a = rand() * PI * 2;
    const d = Math.sqrt(rand()) * (HUB.r - 3);
    const inSq = rand() < 0.5; // 🎄 Issue #33：一半跌喺 Christmas Square（Parade 喺嗰度上面飛）
    const Q = XMAS_SQUARE;
    let x = inSq ? Q.minX + 10 + rand() * (Q.maxX - Q.minX - 13) : HUB.cx + Math.cos(a) * d;
    let z = inSq ? Q.minZ + 3 + rand() * (Q.maxZ - Q.minZ - 6) : HUB.cz + Math.sin(a) * d;
    if (inSq && HUB_EXPANSION_ON) { // 🎄 Issue #41：冇咗 Christmas Square → 一半跌喺大木板地（7.8 米高）上面
      const ra = (-1.0 + rand() * 2.2);
      const rr = RING.r0 + 2 + rand() * (RING.r1 - RING.r0 - 5);
      x = RING.cx + Math.cos(ra) * rr;
      z = RING.cz + Math.sin(ra) * rr;
    }
    if (z < 2.5) continue;
    if (Math.hypot(x - WINTER_TREE.x, z - WINTER_TREE.z) < WINTER_TREE.r + 2) continue;
    if (Math.abs(x - SANTA_REST.x) < 3 * (SANTA_REST.s || 1) && z > SANTA_REST.z - 15 && z < SANTA_REST.z + 5) continue; // 🛷 雪橇 + 鹿
    if (x > 20 && x < 28.5 && z > 32 && z < 42.5) continue; // 🚂 車站大樓
    if (HUB_EXPANSION_ON && x > 53 && z > 4 && z < 44) continue; // 🚂 Jolly Train 月台 + 路軌（大木板地東邊）
    if (x > HOLLY_STATION.platformX - 2 && z > HOLLY_STATION.z0 - 1 && z < HOLLY_STATION.z1 + 1) continue;
    if (isWalkable && !isWalkable(x, z, 0.7, HUB_EXPANSION_ON && inRing(x, z) ? DECK_Y : 0)) continue;
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 3)) continue;
    out.push({ x, z });
  }
  return out;
}

function rollLoot() {
  const total = PRESENT_LOOT.reduce((s, l) => s + l.weight, 0);
  let r = Math.random() * total;
  for (const l of PRESENT_LOOT) if ((r -= l.weight) < 0) return l;
  return PRESENT_LOOT[0];
}
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
// 開一份禮物 → { text, big }
function openPresent() {
  if (aaWeather.superSanta) return { text: `🌸 SUPER SANTA! ${giveWinterReward({ petals: randInt(5, 100) })}`, big: true }; // 📢 Admin Abuse（Issue #31）：一疊 5–100 Petals
  const l = rollLoot();
  if (l.id === 'canes') return { text: giveWinterReward({ canes: randInt(l.min, l.max) }) };
  if (l.id === 'petals') return { text: giveWinterReward({ petals: randInt(l.min, l.max) }) };
  if (l.id === 'boost') {
    const ids = BOOST_IDS();
    return { text: `🎁 ${giveWinterReward({ boost: ids[Math.floor(Math.random() * ids.length)], minutes: l.minutes })}` };
  }
  if (l.id === 'iq') {
    const add = Math.max(l.min, Math.round((state.iq || 0) * l.percent / 100));
    state.iq = (state.iq || 0) + add;
    return { text: `+${fmt(add)} IQ 🧠` };
  }
  if (l.id === 'royalChest') return { text: `🎁 ${giveWinterReward({ gear: 'royalChest', n: 1 })}`, big: true };
  if (l.id === 'shard') return { text: `🎁 ${giveWinterReward({ gear: 'shard_present', n: 1 })}`, big: true };
  if (l.id === 'reindeer') return { text: `🎁 ${giveWinterReward({ pet: 'Festive Reindeer' })}`, big: true, mythic: true };
  if (l.id === 'mouse') return { text: `🎁 ${giveWinterReward({ pet: 'Candy Cane Mouse' })}`, big: true }; // 🐭 Issue #26
  if (l.id === 'ranger') {
    if ((state.ownedRanger || []).includes('presentRanger')) return { text: giveWinterReward({ canes: l.canesIfOwned }) };
    return { text: `🎁 ${giveWinterReward({ ranger: 'presentRanger' })}`, big: true };
  }
  return { text: giveWinterReward({ canes: 10 }) };
}

// 未有 winterHub.js 嘅模型（或者載入失敗）用住嘅簡單樣
function fallbackPresent(i) {
  const cols = [0xe53935, 0x43a047, 0x1e88e5, 0xfdd835, 0x8e24aa];
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), new THREE.MeshStandardMaterial({ color: cols[i % cols.length] }));
  b.position.y = 0.35;
  g.add(b);
  const rib = new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffd54f, emissiveIntensity: 0.4 });
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.74, 0.16), rib);
  r1.position.y = 0.35;
  g.add(r1);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.74, 0.84), rib);
  r2.position.y = 0.35;
  g.add(r2);
  return g;
}
function fallbackSleigh() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 3.5), new THREE.MeshStandardMaterial({ color: 0xc62828 }));
  g.add(m);
  return g;
}

// 禮物底下嘅光柱 + 光圈（遠遠都見到）
// 光柱：底實頂透明（由上面望唔會一條條好搶眼），而且鏡頭越高越淡（updateParade）
function beamFade() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d').createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#000');
  g.addColorStop(0.55, '#444');
  g.addColorStop(1, '#fff');
  const x = c.getContext('2d');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(c);
}
const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff59d, alphaMap: beamFade(), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const beamGeo = new THREE.CylinderGeometry(0.3, 0.55, 5, 10, 1, true);
const ringGeo = new THREE.RingGeometry(0.7, 0.95, 24);

// 開禮物爆嘅彩紙
function burst(scene, x, y, z) {
  const n = 40;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const vel = [];
  const palette = [0xff1744, 0x00e676, 0xffea00, 0x40c4ff, 0xffffff].map((c) => new THREE.Color(c));
  for (let i = 0; i < n; i++) {
    pos.set([x, y, z], i * 3);
    const c = palette[i % palette.length];
    col.set([c.r, c.g, c.b], i * 3);
    const a = Math.random() * PI * 2;
    const s = 2 + Math.random() * 3;
    vel.push(new THREE.Vector3(Math.cos(a) * s, 3 + Math.random() * 4, Math.sin(a) * s));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  return { pts, vel, t: 0 };
}

// ======================== 🚀 起晒 ========================
export function createWinterEvent(ctx) {
  const { scene, play = () => {}, popup = () => {}, announce = () => {}, isWalkable = null, groundAt = null, equipRanger = () => {} } = ctx;
  const stub = { on: false, interaction: () => null, update() {}, setToggle() {}, train: { active: false }, debug: {} };
  if (!WINTER_EVENT_ON) return stub;

  const st = document.createElement('style');
  st.textContent = CAL_CSS + TRACK_CSS;
  document.head.appendChild(st);
  const banner = document.createElement('div');
  banner.id = 'winter-banner';
  document.body.appendChild(banner);

  let toggle = () => {};
  extraPanels.xmasCal = ['🎄 Christmas Calendar', calendarHtml, 'E'];
  extraPanels.hollyShop = ['🏘️ Village Trading Post', shopHtml, 'E'];
  extraPanels.santaTalk = ['🎅 Santa', santaTalkHtml, 'E'];
  extraPanels.santaTrack = ["🎄 Santa's Track", santaTrackHtml, 'E'];

  // ---- 美術（winterHub.js 由另一個檔整；用 dynamic import：就算佢有問題，遊戲照玩）----
  const art = { hub: null, mod: null };
  Promise.all([import('./winterHub.js'), import('./winterModels.js')]).then(([hubMod, models]) => {
    const mod = { ...models, ...hubMod };
    art.mod = mod;
    try {
      art.hub = mod.buildWinterHub?.({ scene }) || null;
    } catch (e) {
      console.warn('winterHub failed', e);
    }
  }).catch((e) => console.warn('winterHub load failed', e));
  const makePresent = (i) => (art.mod?.buildPresent ? art.mod.buildPresent(i) : fallbackPresent(i));

  // ---- 🚂 火車小遊戲 ----
  const train = createHollyTrainGame({
    play, popup, announce,
    onVillage: (v) => {
      village = v;
      seasonEvent('trainWin'); // ⭐ Season Pass：每到一條村
      if ($('panel').hidden || $('panel').dataset.kind !== 'hollyShop') toggle('hollyShop');
    },
    onFinish: (reason, info) => {
      village = null;
      if (!info?.villages) seasonEvent('trainLose'); // ⭐ 坐過火車（未到村）
      if (!$('panel').hidden && $('panel').dataset.kind === 'hollyShop') toggle('hollyShop');
    },
  });
  trainRef = train;

  // ---- 面板撳掣 ----
  $('panel-body').addEventListener('click', (e) => {
    const kind = $('panel').dataset.kind;
    if (kind === 'xmasCal') {
      const door = e.target.closest('[data-cal]');
      if (!door) return;
      const day = Number(door.dataset.cal);
      if (!canClaim(day)) return;
      calState().claimed.push(day);
      seasonEvent('calendar');
      const texts = CALENDAR[day - 1].map(giveWinterReward);
      save();
      play('calendar');
      $('panel-body').innerHTML = calendarHtml();
      const pop = $('xm-cal-pop');
      if (pop) pop.innerHTML = `🎁 Dec ${day}: ${texts.join(' · ')}`;
      if (CALENDAR_BIG_DAYS.includes(day)) announce(`🎄 DEC ${day} BIG GIFT! ${texts[0]}`);
      if (CALENDAR[day - 1].some((r) => r.ranger) && state.ownedRanger.includes(CALENDAR[day - 1].find((r) => r.ranger).ranger)) {
        // 新護林員皮膚：唔自動換（去 Skin Shop 換）
      }
    } else if (kind === 'santaTalk') {
      if (e.target.closest('[data-sttrack]')) {
        toggle('santaTalk');
        toggle('santaTrack');
      }
    } else if (kind === 'santaTrack') {
      const b = e.target.closest('[data-stclaim]');
      if (!b) return;
      const ids = b.dataset.stclaim === 'all' ? SANTA_TRACK.map((_, i) => i).filter(trackCanClaim) : [Number(b.dataset.stclaim)].filter(trackCanClaim);
      if (!ids.length) return;
      const texts = [];
      let bigPet = null;
      for (const i of ids) {
        trackState().claimed.push(i);
        for (const r of SANTA_TRACK[i].rewards) {
          texts.push(giveWinterReward(r));
          if (r.pet) bigPet = texts[texts.length - 1];
        }
      }
      save();
      play(bigPet ? 'magic' : 'calendar');
      if (bigPet) announce(`🎄 SANTA'S TRACK: ${bigPet}`);
      $('panel-body').innerHTML = santaTrackHtml();
      const pop = $('st-pop');
      if (pop) pop.innerHTML = `🎁 ${texts.join(' · ')}`;
    } else if (kind === 'hollyShop') {
      if (e.target.closest('[data-xmride]')) return train.resume(); // 🚂 繼續（會閂面板）
      if (e.target.closest('[data-xmhome]')) return train.goHome(); // 🏠 返 Hub
      const b = e.target.closest('[data-xmshop]');
      if (!b) return;
      const it = TRAIN_TRADE_POOL.find((x) => x.id === b.dataset.xmshop);
      const v = village || { key: 'test' };
      if (!it || soldInVisit.get(v.key)?.has(it.id)) return;
      const text = buyShop(it, { play, popup, announce });
      if (text) {
        if (!soldInVisit.has(v.key)) soldInVisit.set(v.key, new Set());
        soldInVisit.get(v.key).add(it.id);
      }
      $('panel-body').innerHTML = shopHtml();
      const pop = $('xm-shop-pop');
      if (pop && text) pop.textContent = text;
      if (it.kind === 'ranger' && text && !text.startsWith('You already')) {
        state.rangerSkin = it.skin;
        equipRanger(it.skin);
        save();
      }
    }
  });

  // ---- 🎅 Parade ----
  const P = {
    key: null, sleigh: null, spots: [], presents: [], bursts: [], bellT: 0, announced: null, throwT: -9, landedKey: null,
  };
  const sleighPos = new THREE.Vector3();
  const sleighNext = new THREE.Vector3();
  const handPos = new THREE.Vector3();
  function paradeTaken(key) {
    if (state.winterParade?.key !== key) state.winterParade = { key, taken: [] };
    return state.winterParade.taken;
  }
  function clearParade() {
    for (const p of P.presents) p.root.removeFromParent();
    P.presents = [];
  }
  function setupParade(key) {
    clearParade();
    P.key = key;
    P.spots = presentSpots(key, isWalkable);
    const taken = paradeTaken(key);
    P.presents = P.spots.map((s, i) => {
      const root = new THREE.Group();
      const box = makePresent(i);
      root.add(box);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 2.5;
      root.add(beam);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -PI / 2;
      ring.position.y = 0.05;
      root.add(ring);
      root.visible = false;
      scene.add(root);
      const y = HUB_EXPANSION_ON && inRing(s.x, s.z) ? DECK_Y : groundAt ? groundAt(s.x, s.z) || 0 : 0; // 🎄 Issue #41：跌喺大木板地上面
      const dropT = ENTER + 2 + (i * (PARADE_SECONDS - ENTER - LEAVE - 6)) / Math.max(1, P.spots.length - 1);
      return { i, root, box, beam, ring, x: s.x, z: s.z, y, dropT, from: null, thrown: false, taken: taken.includes(i) };
    });
  }

  // ✨ 鈴聲閃粉尾巴（雪橇後面 + 拋出去嘅禮物後面）：一個 Points，循環用
  const TRAIL_N = 320;
  const trail = (() => {
    const pos = new Float32Array(TRAIL_N * 3);
    const col = new Float32Array(TRAIL_N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.5, map: art.mod?.glowTexture?.() || null, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false;
    scene.add(pts);
    const life = new Float32Array(TRAIL_N);
    const age = new Float32Array(TRAIL_N).fill(99);
    const vel = new Float32Array(TRAIL_N * 3);
    const base = Array.from({ length: TRAIL_N }, () => new THREE.Color());
    const palette = [0xffd54f, 0xffffff, 0xffb300, 0xff5252, 0x69f0ae].map((c) => new THREE.Color(c));
    let next = 0;
    return {
      pts,
      emit(p, spread = 0.5, hue = -1) {
        const i = next++ % TRAIL_N;
        pos[i * 3] = p.x + (Math.random() - 0.5) * spread;
        pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * spread;
        pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * spread;
        vel[i * 3] = (Math.random() - 0.5) * 0.4;
        vel[i * 3 + 1] = -0.4 - Math.random() * 0.5;
        vel[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
        age[i] = 0;
        life[i] = 1.1 + Math.random() * 0.9;
        base[i].copy(hue >= 0 ? palette[hue] : palette[Math.floor(Math.random() * palette.length)]);
      },
      update(dt, time) {
        if (!pts.material.map && art.mod?.glowTexture) (pts.material.map = art.mod.glowTexture()), (pts.material.needsUpdate = true);
        for (let i = 0; i < TRAIL_N; i++) {
          if (age[i] > life[i]) {
            col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0;
            continue;
          }
          age[i] += dt;
          pos[i * 3] += vel[i * 3] * dt;
          pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
          pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          const f = Math.max(0, 1 - age[i] / life[i]) * (0.7 + 0.3 * Math.sin(time * 20 + i)); // 一閃一閃
          col[i * 3] = base[i].r * f;
          col[i * 3 + 1] = base[i].g * f;
          col[i * 3 + 2] = base[i].b * f;
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.color.needsUpdate = true;
      },
    };
  })();

  // 🛷 雪橇：一直都喺度（休息 ↔ 飛）
  const tmpV = new THREE.Vector3();
  let camY = 2;
  function updateSleigh(dt, time, pos, quiet = false) {
    if (!P.sleigh && (art.mod || time > 20)) {
      P.sleigh = art.mod?.buildSleigh ? art.mod.buildSleigh() : fallbackSleigh();
      scene.add(P.sleigh);
      P.sleigh.scale.multiplyScalar(SANTA_REST.s || 1); // Issue #34：大 Santa
      // ⚡ lag v5：雪橇 + 9 隻鹿 + Santa（~115 件）焊埋：試行「休息」同「飛」兩個動畫搵出會郁嘅關節（做骨），其餘按物料／顏色焊
      const sl0 = P.sleigh;
      if (sl0.userData.rest && sl0.userData.animate) queueMotionMerge(sl0, (t, fly) => (fly ? sl0.userData.animate(t) : sl0.userData.rest(t)), { scenarios: [0, 1], rig: true, maxTries: 30, settle: false });
    }
    const sl = P.sleigh;
    if (!sl) return null;
    const ps = paradeStatus();
    const t = ps.into;
    const flying = t > 0 && t < PARADE_SECONDS;
    if (!flying) {
      sl.position.copy(REST_POS);
      sl.rotation.set(0, 0, 0);
      sl.userData.rest?.(time);
      return { flying: false, ps };
    }
    sleighAt(t, sleighPos);
    sleighAt(Math.min(t + 0.25, PARADE_SECONDS - 0.001), sleighNext);
    sl.position.copy(sleighPos);
    const dx = sleighNext.x - sleighPos.x;
    const dz = sleighNext.z - sleighPos.z;
    const dh = Math.hypot(dx, dz);
    let yaw = dh > 0.02 ? Math.atan2(-dx, -dz) : sl.rotation.y;
    // 起飛頭 1.5 秒／降落尾 1.5 秒：慢慢轉返休息個方向（0）
    const near0 = THREE.MathUtils.clamp(1 - t / 1.5, 0, 1);
    const near1 = THREE.MathUtils.clamp((t - (PARADE_SECONDS - 1.5)) / 1.5, 0, 1);
    const w = Math.max(near0, near1);
    yaw = Math.atan2(Math.sin(yaw) * (1 - w), Math.cos(yaw) * (1 - w) + w);
    const pitch = THREE.MathUtils.clamp(Math.atan2(sleighNext.y - sleighPos.y, Math.max(dh, 0.05)), -0.45, 0.45) * (1 - w);
    const inLoop = t > ENTER && t < PARADE_SECONDS - LEAVE ? 1 : 0;
    sl.rotation.set(pitch, yaw, -0.2 * inLoop, 'YXZ'); // 兜圈時傾少少
    sl.userData.animate?.(time);
    // 🎁 拋禮物動畫（舉手 → 拋）
    const k = (time - P.throwT) / 0.6;
    sl.userData.throwPose?.(k >= 0 && k < 1 ? k : 1);
    // ✨ 尾巴閃粉（雪橇後面、鹿腳下面）
    tmpV.set(0, 0.6, 1.6).applyEuler(sl.rotation).add(sleighPos);
    trail.emit(tmpV, 0.9);
    tmpV.set(0, 0.4, -5).applyEuler(sl.rotation).add(sleighPos);
    trail.emit(tmpV, 1.4);
    // 🔔 鈴聲：近先響（每 3 秒）
    P.bellT -= dt;
    if (P.bellT <= 0 && pos && !quiet && sleighPos.distanceTo(pos) < 45) { // 🔇 Issue #39：玩緊小遊戲唔響
      play('sleighBells');
      P.bellT = 3;
    }
    return { flying: true, ps };
  }

  function updateParade(dt, time, pos, feetY, quiet = false) {
    if (ctx.camera) camY = ctx.camera.position.y;
    const sleighState = updateSleigh(dt, time, pos, quiet);
    trail.update(dt, time);
    const ps = paradeStatus();
    const live = ps.into < PARADE_SECONDS + DROP_FALL + PRESENT_STAY_SECONDS;
    if (!live) {
      if (P.key) clearParade(), (P.key = null);
      return;
    }
    if (P.key !== ps.key) setupParade(ps.key);
    const t = ps.into;
    if (P.announced !== ps.key && t < PARADE_SECONDS && !quiet) { // 🔇 Issue #39：玩緊小遊戲／喺其他地方：返嚟（頭 20 秒內）先講
      P.announced = ps.key;
      if (t < 20) {
        announce('🎅 SANTA PARADE! Santa takes off in his sleigh and throws PRESENTS all over the Hub - walk through them! 🎁');
        play('hoho');
      }
    }
    if (P.landedKey !== ps.key && t >= PARADE_SECONDS && t < PARADE_SECONDS + 10 && !quiet) {
      P.landedKey = ps.key;
      if (pos && Math.hypot(pos.x - SANTA_REST.x, pos.z - SANTA_REST.z) < 30) popup('🛷 Santa landed back at his sleigh spot - talk to him for 🎄 Santa\'s Track!');
    }
    // 禮物
    for (const p of P.presents) {
      if (p.taken) {
        p.root.visible = false;
        continue;
      }
      if (t < p.dropT) {
        p.root.visible = false;
        continue;
      }
      if (t > p.dropT + DROP_FALL + PRESENT_STAY_SECONDS) {
        p.root.visible = false;
        continue;
      }
      p.root.visible = true;
      const f = (t - p.dropT) / DROP_FALL;
      if (f < 1) {
        if (!p.from) {
          // 由 Santa 隻手拋出嚟（雪橇喺度就用真手位，唔係就計返雪橇位）
          const hand = P.sleigh?.userData?.santa?.userData?.hand;
          if (hand && sleighState?.flying) {
            P.sleigh.updateMatrixWorld(true);
            p.from = hand.getWorldPosition(new THREE.Vector3());
          } else p.from = sleighAt(p.dropT, new THREE.Vector3()).add(tmpV.set(0, 2, 0));
          if (!p.thrown) {
            p.thrown = true;
            P.throwT = time - 0.2;
          }
        }
        // 先向上拋，再成條弧線跌落地（轉住）+ 閃粉尾巴
        const e = f;
        p.root.position.set(THREE.MathUtils.lerp(p.from.x, p.x, e), THREE.MathUtils.lerp(p.from.y, p.y, e * e) + Math.sin(e * PI) * 3.2, THREE.MathUtils.lerp(p.from.z, p.z, e));
        p.box.rotation.set(e * 6, e * 9, 0);
        p.box.position.y = 0;
        p.beam.visible = p.ring.visible = false;
        trail.emit(p.root.position, 0.35, p.i % 5);
        continue;
      }
      // 喺地上：輕輕彈、轉；光柱閃
      p.root.position.set(p.x, p.y, p.z);
      p.box.rotation.set(0, time * 0.8 + p.i, 0);
      p.box.position.y = 0.12 + Math.abs(Math.sin(time * 2.2 + p.i)) * 0.18;
      p.beam.visible = p.ring.visible = true;
      const leftSec = p.dropT + DROP_FALL + PRESENT_STAY_SECONDS - t;
      const blink = leftSec < 20 ? (Math.sin(time * 12) > 0 ? 1 : 0.2) : 1; // 就嚟唔見：閃
      p.beam.material.opacity = 0.2 * blink * THREE.MathUtils.clamp(1.2 - (camY - 3) / 20, 0.2, 1);
      p.ring.scale.setScalar(1 + Math.sin(time * 3 + p.i) * 0.12);
      // 行過 = 開
      if (pos && Math.hypot(pos.x - p.x, pos.z - p.z) < 1.4 && Math.abs((feetY ?? p.y) - p.y) < 1.6) {
        p.taken = true;
        paradeTaken(ps.key).push(p.i);
        trackState().presents++; // 🎄 Santa's Track
        const r = openPresent();
        seasonEvent('present');
        save();
        play('present');
        P.bursts.push(burst(scene, p.x, p.y + 0.6, p.z));
        const ready = trackReady();
        const extra = ready ? ` · 🎄 Santa's Track gift ready!` : '';
        if (r.big) announce(r.text);
        else popup(`${r.text} (🎁 ${trackState().presents})${extra}`);
      }
    }
    // 彩紙
    for (const b of P.bursts) {
      b.t += dt;
      const arr = b.pts.geometry.attributes.position.array;
      for (let i = 0; i < b.vel.length; i++) {
        b.vel[i].y -= 9 * dt;
        arr[i * 3] += b.vel[i].x * dt;
        arr[i * 3 + 1] += b.vel[i].y * dt;
        arr[i * 3 + 2] += b.vel[i].z * dt;
      }
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.t / 1.4);
    }
    P.bursts = P.bursts.filter((b) => (b.t < 1.4 ? true : (b.pts.removeFromParent(), b.pts.geometry.dispose(), b.pts.material.dispose(), false))); // Issue #30：物料都要收（以前每開一份禮物漏一個）
  }

  // ---- 🛷 Santa 休息位個牌（喺雪橇隔籬，向住 Hub 中間）----
  const santaSign = dynamicSign(3.2, 1.5);
  santaSign.mesh.position.set(SANTA_REST.x - 3.6 * (SANTA_REST.s || 1), (SANTA_REST.y || 0) + 2.35 * (SANTA_REST.s || 1), SANTA_REST.z + 0.4 * (SANTA_REST.s || 1));
  santaSign.mesh.scale.setScalar(SANTA_REST.s || 1);
  santaSign.mesh.rotation.y = -PI / 2;
  scene.add(santaSign.mesh);
  let santaSignT = 0;
  function updateSantaSign(dt) {
    santaSignT -= dt;
    if (santaSignT > 0) return;
    santaSignT = 0.5;
    const ps = paradeStatus();
    const away = ps.into > 0 && ps.into < PARADE_SECONDS;
    const now = Date.now();
    santaSign.draw(THEMES.red, away
      ? [{ text: "🎅 SANTA'S SLEIGH", size: 0.26 }, { text: 'Santa is out on the PARADE!', size: 0.17, color: '#fff59d' }, { text: `Back in ${mmss(PARADE_SECONDS - ps.into)}`, size: 0.2, color: '#ffffff' }]
      : [{ text: "🎅 SANTA'S SLEIGH", size: 0.26 }, { text: `Next parade in ${mmss(((ps.next || now) - now) / 1000)}`, size: 0.18, color: '#fff59d' }, { text: trackReady() ? "🎁 Santa's Track gift ready! Press E" : 'Talk to Santa: press E', size: 0.16, color: '#c8e6c9' }]);
  }

  // ---- 🚂 車站（開／閂、告示板）----
  let stationOpen = null;
  let trainAnnounced = null;
  let boardT = 0;
  function updateStation(dt) {
    if (!HOLLY_TRAIN_ON) return; // 🚂 Issue #33：Holly Train 收咗
    const ts = trainStatus();
    const station = art.hub?.station;
    if (station && stationOpen !== ts.open) {
      stationOpen = ts.open;
      station.setOpen?.(ts.open);
    }
    if (ts.open && trainAnnounced !== ts.key) {
      trainAnnounced = ts.key;
      if (ts.left > TRAIN_OPEN_MINUTES * 60 - 30) {
        announce(`🚂 The HOLLY TRAIN is here! Hop on at the station for ${TRAIN_OPEN_MINUTES} minutes! 🎄`);
        play('whistle');
      }
    }
    boardT -= dt;
    if (station && boardT <= 0) {
      boardT = 0.5;
      if (station.setDepartures) station.setDepartures({ open: ts.open, left: mmss(ts.open ? ts.left : (ts.next - Date.now()) / 1000), next: clockText(ts.open ? Date.now() - (TRAIN_OPEN_MINUTES * 60 - ts.left) * 1000 + HOUR : ts.next) });
      else station.setBoardText?.(ts.open
        ? [{ text: 'ALL ABOARD!', size: 0.24, color: '#fff59d' }, { text: `Leaves in ${mmss(ts.left)}`, size: 0.18, color: '#ffffff' }]
        : [{ text: `NEXT: ${clockText(ts.next)}`, size: 0.24, color: '#ffffff' }, { text: `in ${mmss((ts.next - Date.now()) / 1000)}`, size: 0.18, color: '#fff59d' }]);
    }
    return ts;
  }

  // ---- 頂部 pill ----
  let bannerT = 0;
  function updateBanner(dt) {
    bannerT -= dt;
    if (bannerT > 0) return;
    bannerT = 0.5;
    const ps = paradeStatus();
    const ts = trainStatus();
    const now = Date.now();
    const parade = ps.into < PARADE_SECONDS
      ? `<span class="live">🎅 SANTA PARADE! ${mmss(PARADE_SECONDS - ps.into)}</span>`
      : `<span>🎅 Parade in ${mmss(((ps.next || now) - now) / 1000)}</span>`;
    const js = jollyStatus(); // 🚂 Issue #33 Jolly Train
    const tr = !HOLLY_TRAIN_ON ? (js.open ? `<span class="green live">🚂 Jolly Train here ${mmss(js.left)}</span>` : `<span class="green">🚂 Jolly Train at ${clockText(js.next)}</span>`) : ts.open ? `<span class="green live">🚂 Holly Train open ${mmss(ts.left)}</span>` : `<span class="green">🚂 Train at ${clockText(ts.next)}</span>`;
    const cal = calendarReady() ? '<span class="live">🎄 Gift ready!</span>' : '';
    const trk = trackReady() ? '<span class="green live">🎅 Santa\'s Track gift!</span>' : '';
    const html = parade + tr + cal + trk;
    // 擺喺活動 banner 下面（活動開緊嗰陣 banner 高好多）
    const eb = $('event-banner');
    const r = eb && !document.body.classList.contains('mobile') ? eb.getBoundingClientRect() : null;
    banner.style.top = r && r.height ? `${Math.round(r.bottom + 6)}px` : '';
    if (banner.innerHTML !== html) banner.innerHTML = html;
  }

  // 開住 Santa 面板：倒數每半秒更新
  let panelT = 0;
  function updatePanelClock(dt) {
    panelT -= dt;
    if (panelT > 0) return;
    panelT = 0.5;
    const kind = $('panel')?.hidden ? null : $('panel')?.dataset.kind;
    if (kind !== 'santaTalk' && kind !== 'santaTrack') return;
    const el = $('st-count');
    if (!el) return;
    const ps = paradeStatus();
    const flying = ps.into > 0 && ps.into < PARADE_SECONDS;
    el.textContent = flying ? `🎅 PARADE NOW! ${mmss(PARADE_SECONDS - ps.into)} left` : `⏰ Next parade in ${mmss(((ps.next || Date.now()) - Date.now()) / 1000)}`;
    el.classList.toggle('green', flying);
  }
  // ======================== 💬 Santa 對話泡泡（Issue #26）========================
  // 撳 E → Santa 頭頂出對話泡泡，一句句講（打字效果，3 秒自動下一句；E = 快啲）→ 最後一句「Press E to see my Track!」→ 再撳 E 開 Santa's Track
  const bubble = (() => {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 400;
    const ctx2 = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false }));
    sp.renderOrder = 999;
    sp.scale.set(0.68, 0.266, 1); // sizeAttenuation false：喺畫面上大細固定（大約畫面高度 16%），近定遠都睇得清
    sp.visible = false;
    scene.add(sp);
    const wrap = (text, maxW) => {
      const out = [];
      for (const para of text.split('\n')) {
        let line = '';
        for (const w of para.split(' ')) {
          const tryL = line ? `${line} ${w}` : w;
          if (ctx2.measureText(tryL).width > maxW && line) {
            out.push(line);
            line = w;
          } else line = tryL;
        }
        out.push(line);
      }
      return out;
    };
    let lastKey = '';
    function draw(text, hint) {
      const key = text + '|' + hint;
      if (key === lastKey) return;
      lastKey = key;
      const W = cv.width;
      const H = cv.height;
      ctx2.clearRect(0, 0, W, H);
      const x0 = 18, y0 = 14, w = W - 36, h = H - 92, r = 46;
      const path = () => {
        ctx2.beginPath();
        ctx2.moveTo(x0 + r, y0);
        ctx2.arcTo(x0 + w, y0, x0 + w, y0 + h, r);
        ctx2.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
        // 尾巴（指住 Santa）
        ctx2.lineTo(W / 2 + 46, y0 + h);
        ctx2.lineTo(W / 2 - 10, H - 12);
        ctx2.lineTo(W / 2 - 40, y0 + h);
        ctx2.arcTo(x0, y0 + h, x0, y0, r);
        ctx2.arcTo(x0, y0, x0 + w, y0, r);
        ctx2.closePath();
      };
      path();
      const g = ctx2.createLinearGradient(0, y0, 0, y0 + h);
      g.addColorStop(0, '#fffef6');
      g.addColorStop(1, '#f3ecd8');
      ctx2.fillStyle = g;
      ctx2.fill();
      ctx2.lineWidth = 12;
      ctx2.strokeStyle = '#c62828';
      ctx2.stroke();
      ctx2.lineWidth = 4;
      ctx2.strokeStyle = '#ffd54f';
      ctx2.stroke();
      ctx2.fillStyle = '#3e2723';
      ctx2.textAlign = 'center';
      ctx2.textBaseline = 'middle';
      let size = 52;
      let lines;
      do {
        ctx2.font = `900 ${size}px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif`;
        lines = wrap(text, w - 90);
        size -= 4;
      } while (lines.length * (size + 14) > h - (hint ? 70 : 30) && size > 26);
      const lh = size + 14;
      const top = y0 + (h - (hint ? 52 : 0)) / 2 - ((lines.length - 1) * lh) / 2;
      lines.forEach((l, i) => ctx2.fillText(l, W / 2, top + i * lh));
      if (hint) {
        ctx2.font = '900 34px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
        ctx2.fillStyle = '#b71c1c';
        ctx2.fillText(hint, W / 2, y0 + h - 38);
      }
      tex.needsUpdate = true;
    }
    return { sp, draw };
  })();
  const talk = { on: false, lines: [], i: 0, shown: 0, wait: 0, blip: 0 };
  const GREETINGS = [
    'Ho ho ho! Welcome back, Ranger! 🎅',
    'Brrr! Chilly today! My reindeer LOVE the snow! 🦌',
    'Ho ho ho! Have you been a good Ranger this year? 😄',
    'Rudolph says hi! His nose is extra shiny today! 🔴',
    'Ho ho ho! I just fed my reindeer some carrots! 🥕',
  ];
  function santaLines() {
    const ts = trackState();
    const ps = paradeStatus();
    const next = ps.next || paradeTimes(1)[0];
    const when = `${clockText(next)} (in ${mmss((next - Date.now()) / 1000)})`;
    if (!ts.met) {
      return [
        "Ho ho ho! Hello, Ranger! I'm Santa! 🎅",
        'Every :00 and :30 on the clock I fly the SANTA PARADE over the Hub! 🛷',
        "I throw presents everywhere! Look for the golden light beams and walk through the presents! 🎁",
        "Every present you open fills up my Santa's Track - big gifts and Christmas pets! 🐹🐧",
        `My next parade is at ${when}. See you up there!`,
      ];
    }
    const nextTier = SANTA_TRACK.find((t) => ts.presents < t.at);
    const lines = [GREETINGS[Math.floor(Math.random() * GREETINGS.length)]];
    if (trackReady()) lines.push('You have a gift waiting on my Track! Go claim it! 🎁');
    else if (nextTier) lines.push(`Open ${nextTier.at - ts.presents} more Parade present${nextTier.at - ts.presents === 1 ? '' : 's'} for your next gift! 🎁`);
    else lines.push('You finished my WHOLE track! You are my best helper! ⭐');
    lines.push(`Next parade: ${when}! 🛷`);
    return lines;
  }
  const LAST_LINE = "Press E to see my Track! 🎄";
  function startTalk() {
    talk.lines = [...santaLines(), LAST_LINE];
    talk.on = true;
    talk.i = 0;
    talk.shown = 0;
    talk.wait = 0;
    trackState().met = true;
    save();
    play('hoho');
  }
  const endTalk = () => {
    talk.on = false;
    bubble.sp.visible = false;
  };
  const lineDone = () => talk.shown >= [...talk.lines[talk.i]].length;
  const atLast = () => talk.i >= talk.lines.length - 1;
  function talkNext() {
    if (!lineDone()) return void (talk.shown = 999);
    if (!atLast()) {
      talk.i++;
      talk.shown = 0;
      talk.wait = 0;
    }
  }
  const santaHead = new THREE.Vector3();
  function updateTalk(dt, pos) {
    const sl = P.sleigh;
    if (!talk.on || !sl) return;
    const ps = paradeStatus();
    const away = ps.into > 0 && ps.into < PARADE_SECONDS;
    if (away || !pos || Math.hypot(pos.x - SANTA_REST.x, pos.z - SANTA_REST.z) > 7.5 * (SANTA_REST.s || 1) || !$('panel').hidden) return endTalk();
    const santa = sl.userData.santa || sl;
    const box = new THREE.Box3().setFromObject(santa);
    box.getCenter(santaHead);
    santaHead.y = box.max.y + 0.55;
    bubble.sp.position.copy(santaHead);
    bubble.sp.visible = true;
    const chars = [...talk.lines[talk.i]];
    if (talk.shown < chars.length) {
      const before = Math.floor(talk.shown);
      talk.shown = Math.min(chars.length, talk.shown + dt * 38);
      talk.blip -= dt;
      if (Math.floor(talk.shown) > before && talk.blip <= 0) {
        play('santaBlip');
        talk.blip = 0.07;
      }
    } else if (!atLast()) {
      talk.wait += dt;
      if (talk.wait > 3) talkNext();
    }
    const done = lineDone();
    const hint = !done ? '' : atLast() ? '' : `▶ E  (${talk.i + 1}/${talk.lines.length})`;
    bubble.draw(chars.slice(0, Math.floor(talk.shown)).join(''), hint);
  }
  const near = (pos, x, z, d) => Math.hypot(pos.x - x, pos.z - z) < d;
  // 🔐 控制面板 🎉 Events →「🎄 Winter Event」
  adminExtras.winter = {
    parade: () => (forcedParade = Date.now() - 1000),
    train: () => ((forcedTrain = Date.now()), (stationOpen = null)),
    calendar: () => toggle('xmasCal'),
    canes: (n) => (addCanes(n), save()),
    petals: (n) => (addPetals(n), save()),
    royal: (n) => (addGear('royalChest', n), save(), renderHotbar()),
    presents: (n) => ((trackState().presents += n), save()), // 🎄 Santa's Track
  };
  return {
    on: true,
    train,
    setToggle(fn) {
      toggle = fn;
    },
    get art() {
      return art;
    },
    interaction(pos) {
      if (train.active) return null;
      if (near(pos, SANTA_REST.x, SANTA_REST.z - 1.5 * (SANTA_REST.s || 1), 4.6 * (SANTA_REST.s || 1))) {
        const ps = paradeStatus();
        const away = ps.into > 0 && ps.into < PARADE_SECONDS;
        const ready = trackReady() ? " - 🎁 a gift is ready!" : '';
        if (away) return { prompt: `<kbd>E</kbd> 🎄 Santa's Track${ready} (🎅 Santa is on the Parade! Back in ${mmss(PARADE_SECONDS - ps.into)})`, action: () => toggle('santaTrack') };
        // 💬 Issue #26：講嘢用頭頂對話泡泡，講完先撳 E 睇 Track
        if (!talk.on) return { prompt: `<kbd>E</kbd> 🎅 Talk to Santa${ready}`, action: startTalk };
        if (lineDone() && atLast()) return { prompt: `<kbd>E</kbd> 🎄 See Santa's Track${ready}`, action: () => (endTalk(), toggle('santaTrack')) };
        return { prompt: '<kbd>E</kbd> 💬 Next', action: talkNext };
      }
      if (near(pos, WINTER_TREE.x, WINTER_TREE.z, WINTER_TREE.r + 3.2)) {
        return { prompt: `<kbd>E</kbd> 🎄 Open the Christmas Calendar${calendarReady() ? ' - 🎁 a gift is ready!' : ''}`, action: () => toggle('xmasCal') };
      }
      const spot = art.hub?.station?.boardSpot || { x: HOLLY_STATION.platformX, z: HOLLY_STATION.boardZ };
      if (HOLLY_TRAIN_ON && near(pos, spot.x, spot.z, 4)) {
        const ts = trainStatus();
        if (!ts.open) return { prompt: `🚂 The next Holly Train comes at ${clockText(ts.next)} (in ${mmss((ts.next - Date.now()) / 1000)})` };
        return { prompt: '<kbd>E</kbd> 🚂 Board the Holly Train! An endless snowy ride - dodge, grab 🍭 and trade at villages', action: () => train.start() };
      }
      return null;
    },
    update(dt, time, { pos, feetY, paused = false, quiet = false } = {}) {
      updateParade(dt, time, paused ? null : pos, feetY, quiet); // 時間跟真實時鐘；暫停緊唔執禮物；🔇 quiet：Issue #39 玩緊 Hub 入面嘅小遊戲（唔講 Parade、唔響鈴）
      updateStation(dt);
      updateBanner(dt);
      updateSantaSign(dt);
      updateTalk(dt, pos); // 💬 Santa 對話泡泡
      updatePanelClock(dt);
      art.hub?.update?.(dt, time, pos, true);
      train.update(paused ? 0 : dt, time);
    },
    trainOpen: () => HOLLY_TRAIN_ON && trainStatus().open, // 🎬 Issue #27：第一班火車到站先播 Holly Train 片
    rideAgain() {
      if (HOLLY_TRAIN_ON && trainStatus().open) train.start();
    },
    // 🎬 公告短片（src/cutscenes.js）：Parade 狀態 + 雪橇（第一次見 Parade 嗰段片跟住佢影）
    parade: { status: () => paradeStatus(), sleighAt, get sleigh() { return P.sleigh; }, startIn: (sec) => (forcedParade = Date.now() + sec * 1000), stop: () => (forcedParade = 0) }, // stop：🎬 Issue #39 控制面板預覽完即刻收（唔留禮物喺地上）
    debug: {
      parade: () => (forcedParade = Date.now() - 1000),
      parade30: () => (forcedParade = Date.now() - (PARADE_SECONDS - 30) * 1000), // 就嚟完：睇禮物喺地上
      train: () => ((forcedTrain = Date.now()), (stationOpen = null)),
      ride: () => train.start(),
      jump: (m) => train.jump(m), // 🚂 測試：跳去第幾米
      shop: (i = 0) => ((village = { name: 'Holly Village', index: i, key: `test${i}` }), toggle('hollyShop')),
      calendar: () => toggle('xmasCal'),
      canes: (n = 5000) => (addCanes(n), save()),
      petals: (n = 100) => (addPetals(n), save()),
      openPresent,
      sleighAt,
      paradeAt: (sec) => (forcedParade = Date.now() - sec * 1000), // 測試：跳去 Parade 第幾秒
      talk: () => toggle('santaTalk'),
      track: () => toggle('santaTrack'),
      presents: (n = 25) => ((trackState().presents += n), save()),
      get P() {
        return P;
      },
    },
  };
}
