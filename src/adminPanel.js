// 🔐 Secret Ranger Control Panel（小朋友 2026-10-18）：秘密沙灘嗰粒掣（同以前橋下面個紅掣合埋做一粒）
// 好似管理員面板：提早開新嘢、攞任何寵物、成本 Index、Max 晒、開活動、喺生態區出指定稀有度
// Issue #10（小朋友 2026-10-21）：可以俾 🌽 Candy Corn、💎 Meteor Crystals 等等貨幣；寵物搜尋、快速掣、所有活動（直接讀 events.js 個 EVENTS）、傳送、測試開關
// 🎒 Gears（小朋友 2026-10-22）：俾任何 Shard（每粒有自己個樣，src/gearArt.js）、寶箱、Boost；清走所有 Gear
//   全部直接讀 GEARS（data/gears.js）：其他檔案加新 gear type 就自動出現
// 第一次改嘢之前會備份真存檔（SAVE_KEY + '-backup'），可以一撳還原
// Issue #14（小朋友 2026-10-23）：要打密碼先開到（adminGate.js，打啱一次永遠解鎖），之後撳 Q 開；🔫 武器、🥚 蛋、🧰 工具、🎨 Skins
// Issue #33（小朋友 2026-12-06）：「remake it again and make it reasonable」→ 重做：
//   左邊 8 個分類（手機變頂部橫向分頁）、頂部 🔍 搜尋（搜晒所有分類嘅掣）、一致嘅細掣、
//   數字格 + 快速 chip（+1K／+1M／+1B）、危險嘢面板入面問「Sure?」（唔用 window.confirm）、做完出 popup。
//   樣：深藍磨砂玻璃（同 panels.css 一樣）+ Fredoka（adminPanel.css）。
//   以前有 handler 但冇掣嘅（🗼 Witch Tower 入塔／跳層、🐉 Reaper、🚂 Phantom Express、🧙 塔獎品、👑 開王國、🎃 Halloween 傳送）而家都有掣。
import { WINTER_EVENT_ON, WINTER_FORCE_KEY, winterForced } from './data/winter.js'; // 🎄 Issue #25
import { HUB_EXPANSION_ON, HUB_EXPANSION_DATE, HUB_EXPANSION_FORCE_KEY, hubExpansionForced } from './data/hubExpansion.js'; // 🎄 Issue #41
import { state, save, SAVE_KEY, autoBackups, restoreAutoBackup } from './state.js';
import { short } from './format.js';
import { play } from './sound.js';
import { DIVE_PETS } from './data/divePets.js'; // 🌊 Krampus' Dimension 潛水寵物
import { FESTIVE_OPEN_DATE } from './data/festiveStar.js'; // 🌟 Issue #41
import { TITAN_PETS } from './data/titan.js'; // 🏔️ Titan Peaks 活動
import { BOUNTY_PETS, gunnerSave, BOUNTY_REWARD_AT } from './data/gunnerShop.js'; // 💥 Krampus' Dimension Gunner 嘅店
import { RUNES } from './data/runeForge.js'; // 🔮 Issue #38：Rune 貨幣
import { passState } from './seasonXp.js'; // ⭐ Season XP
import { SANTA_PETS } from './data/santaRng.js'; // 🎰 Issue #38：Santa RNG／小遊戲／Admin Abuse 寵物都俾得
import { MINI_PETS } from './data/miniGamePets.js';
import { AA_PETS } from './data/adminAbuse.js';
import { NY_PETS, ANIMALS, FUSE_PETS, HALLOWEEN_PETS, CHEST_PETS, METEOR_PETS, DEMONIC_PETS, TAME_ANIMALS, TAME_PETS, KINGDOM_PETS, TUNDRA_ANIMALS, WINTER_PETS, ROYAL_PETS, SEASON_PETS, FUSION_ALTAR_PETS, MUTATIONS, mutationInfo, joinMutations, sizeText, findAnimal, randomKg, baseMoneyRange } from './data/animals.js';
import { RARITIES, GYM_OPEN_DATE, HALLOWEEN_OPEN_DATE, FISHING_RODS, GHOST_VACUUM } from './data/balance.js';
import { BIOMES, CELESTIAL_OPEN_DATE, isCelestialDateOpen } from './data/biomeList.js';
import { EVENTS } from './events.js';
import { petPic } from './animalPics.js';
import { GEARS, gearInfo, gearCount, addGear, takeGear, isShardGear, syncShardCount } from './data/gears.js';
import { gearPic } from './gearArt.js';
import { giveReward, giveHalloweenEgg } from './demonicRewards.js'; // 🧙 Witch Tower 獎品（Issue #11）
import { WEAPONS } from './data/weapons.js'; // 🔫 其他幫手加新武器就自動出現
import { RANGER_SKINS, PET_SKINS } from './skins.js';
import { setBossSkinAll } from './cowboyBossSkin.js'; // 🎅 Santa／🤠 Cowboy／☄️／😈 全部一個 function 換
import { TRAILS } from './data/luck.js'; // 🌈 Luck Trails（Issue #25：加咗 🍭 Candy Cane Trail）
import { toolFlags, renderHotbar } from './hud.js';
import { adminUnlocked, unlockAdmin, checkPassword, gateHtml, lockedHtml, gateWhere } from './adminGate.js'; // 🔐 Issue #14 密碼

const $ = (id) => document.getElementById(id);
const fmt = short; // K／M／B／T（src/format.js）
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
let actions = null;
let popup = null; // main.js 個 popup（經 actions）
const toast = (text) => text && popup?.(text); // 做完一樣嘢：用遊戲自己嘅 popup 話俾小朋友知
let cat = 'give'; // 而家揀緊邊個分類
let query = ''; // 🔍 頂部搜尋（搜晒所有分類）
let confirm = null; // 撳兩下先做：例如 'index'、'max'
let scrollTop0 = false; // 換分類：由頂開始
const pick = { name: ANIMALS[0].name, rarity: 'Mythic', size: 1, mutations: [], flipped: false };
let spawnBiome = 0;
let spawnRarity = 'Mythic';
let search = ''; // 🐾 寵物分頁自己個搜尋（重畫都記住）
let group = 'all'; // 寵物分類
let towerFloor = 5; // 🗼 Witch Tower：跳去第幾層

export function setAdminActions(a) {
  actions = a;
  popup = a.popup || null;
}

const isOpen = () => $('panel').dataset.kind === 'admin';
const dateText = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
};

// 危險嘢：撳一下先問「Sure?」，再撳先做（全部喺面板入面，唔用 window.confirm）
function confirmButton(id, label) {
  return confirm === id
    ? `<span class="ap-confirm"><span class="ap-sure">⚠️ Sure?</span><button data-admin="${id}" class="danger">Yes, do it!</button><button data-admin="cancel" class="grey">Cancel</button></span>`
    : `<button data-admin="ask" data-what="${id}" class="warn">${label}</button>`;
}
const section = (title, body, note = '') => `<section class="admin-sec"><h3>${title}</h3>${body}${note ? `<p class="hint">${note}</p>` : ''}</section>`;
const btns = (inner) => `<div class="ap-btns">${inner}</div>`; // 一排掣（搜尋會逐粒過濾）

// ---------- 💰 Give：所有貨幣 ----------
// key = state 入面個名；max = 撳 MAX 去到幾多；grp = 喺邊一組；cap = 唔可以超過 max（等級）
const CURRENCIES = [
  { key: 'money', emoji: '💰', name: 'Money', max: 1e15, steps: [1e3, 1e6, 1e9, 1e12], grp: 'main' },
  { key: 'iq', emoji: '🧠', name: 'IQ', max: 1e12, steps: [1e3, 1e6, 1e9], grp: 'main' },
  { key: 'speed', emoji: '⚡', name: 'Speed', max: 1e12, steps: [1e3, 1e6, 1e9], grp: 'main' },
  { key: 'jumpPower', emoji: '🦘', name: 'Jump Power', max: 300, steps: [10, 50, 100], grp: 'main' },
  { key: 'tokens', emoji: '🎟️', name: 'Skin Tokens', max: 1e6, steps: [100, 1e3, 1e4], grp: 'shop' },
  { key: 'meteorCrystals', emoji: '💎', name: 'Meteor Crystals', max: 1e9, steps: [100, 1e3, 1e6], grp: 'shop' },
  { key: 'candyCorn', emoji: '🌽', name: 'Candy Corn', max: 1e9, steps: [100, 1e3, 1e6], grp: 'hw' },
  { key: 'soulDust', emoji: '💀', name: 'Soul Dust (Souls)', max: 1e9, steps: [100, 1e3, 1e6], grp: 'hw' },
  { key: 'hwShards', emoji: '🔮', name: 'Halloween Shards', max: 999, steps: [1, 10, 100], grp: 'hw' },
  { key: 'soulCandy', emoji: '🍬', name: 'Soul Candy', max: 999, steps: [1, 5, 10], grp: 'hw' }, // 🔥 5 粒開 Halloween World 2（Issue #11）
  { key: 'skeleTokens', emoji: '☠️', name: 'Skele Tokens', max: 1e9, steps: [100, 1e3, 1e6], grp: 'hw' }, // 🧙 Witch Tower（Issue #11）
  // 🤠 Catch & Tame（小朋友 Issue #14，2026-11-07）
  { key: 'tameTokens', emoji: '🤠', name: 'Tame Tokens', max: 1e6, steps: [10, 100, 1000], grp: 'tame' },
  { key: 'lassoLevel', emoji: '🪢', name: 'Lasso level', max: 10, steps: [1], cap: true, grp: 'tame' },
  { key: 'fluteLevel', emoji: '🎵', name: 'Flute level', max: 10, steps: [1], cap: true, grp: 'tame' },
  // 🎄 Winter（Issue #25／#33）：控制面板唔理 🌸 每季 2,000 上限
  { key: 'candyCanes', emoji: '🍭', name: 'Candy Canes', max: 1e6, steps: [100, 1000, 10000], grp: 'winter' },
  { key: 'snowyPetals', emoji: '🌸', name: 'Snowy Petals', max: 1e5, steps: [10, 100, 1000], grp: 'winter' },
  { key: 'iceBalls', emoji: '❄️', name: 'Ice Balls (Snowy Bunker)', max: 1e9, steps: [100, 1000, 10000], grp: 'winter' },
  // ⭐ Season XP（state.seasonPass.xp；每 300 XP 一個 tier）
  { key: 'seasonXp', emoji: '⭐', name: 'Season XP', max: 30 * 300, steps: [100, 300, 1000], grp: 'winter',
    get: () => passState().xp || 0, set: (v) => { passState().xp = v; } },
  // 🔮 Issue #38：5 種 Rune（state.runes = { wood, copper, iron, clay, icy }，Rune Giant 用）
  ...RUNES.map((r) => ({ key: `rune_${r.id}`, emoji: r.emoji, name: r.name, max: 1e6, steps: [10, 100, 1000], grp: 'forge',
    get: () => state.runes?.[r.id] || 0,
    set: (v) => { if (!state.runes || typeof state.runes !== 'object') state.runes = {}; state.runes[r.id] = v; } })),
  // 😈 Issue #38：Krampus' Dimension（state.krampusDim 入面）
  ...[
    { id: 'cores', emoji: '⚡', name: 'Cores', steps: [10, 100, 1000] },
    { id: 'chips', emoji: '💾', name: 'Chips', steps: [10, 100, 1000] },
    { id: 'bounty', emoji: '🎯', name: 'Bounty Points', steps: [1, 10, 100] },
    { id: 'bountyProgress', emoji: '📈', name: `Bounty bar (to ${BOUNTY_REWARD_AT})`, steps: [1, 10], max: BOUNTY_REWARD_AT - 1, cap0: true },
    { id: 'fireOre', emoji: '🔥', name: 'Fire Summoner Ore', steps: [1, 10, 100] },
  ].map((k) => ({ key: `kd_${k.id}`, emoji: k.emoji, name: k.name, max: k.max ?? 1e6, steps: k.steps, cap0: k.cap0, grp: 'krampus',
    get: () => state.krampusDim?.[k.id] || 0,
    set: (v) => { gunnerSave(state)[k.id] = v; } })),
];
const curGet = (c) => (c.get ? c.get() : state[c.key] || 0);
const stepLabel = (n) => `+${n >= 1e12 ? `${n / 1e12}T` : n >= 1e9 ? `${n / 1e9}B` : n >= 1e6 ? `${n / 1e6}M` : n >= 1e3 ? `${n / 1e3}K` : n}`;
// 「5K」「2.5M」「1e9」都明
function parseAmount(text) {
  const m = String(text).trim().toUpperCase().replace(/[,_\s$+]/g, '').match(/^(\d*\.?\d+(?:E\d+)?)([KMBT]?)$/);
  if (!m) return null;
  const n = Number(m[1]) * ({ '': 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2]]);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : null;
}
function setCurrency(key, value) {
  const c = CURRENCIES.find((x) => x.key === key);
  if (key === 'hwShards') setGearCount('halloweenShard', value); // 🔮 Halloween Shard 而家係背包 Gear（hwShards 只係鏡）
  else {
    const v = c?.cap ? Math.min(c.max, Math.max(1, Math.floor(value))) : c?.cap0 ? Math.min(c.max, Math.max(0, Math.floor(value))) : Math.max(0, Math.floor(value)); // 🪢🎵 等級 1–10
    if (c?.set) c.set(v); // 🔮😈⭐ 喺 state 入面一層嘅貨幣
    else state[key] = v;
    save();
    play('coin');
  }
  if (c) toast(`${c.emoji} ${c.name}: ${key === 'money' ? '$' : ''}${fmt(curGet(c))}`);
}

function currencyRow(c) {
  return `<div class="admin-cur" data-search="${esc(`${c.key} ${c.name}`)}">
      <div class="admin-cur-name"><span class="admin-cur-emoji">${c.emoji}</span><b>${c.name}</b><span class="admin-cur-val">${fmt(curGet(c))}</span></div>
      <div class="admin-cur-btns">
        ${c.steps.map((n) => `<button data-admin="add" data-k="${c.key}" data-v="${n}" class="chip">${stepLabel(n)}</button>`).join('')}
        <button data-admin="add" data-k="${c.key}" data-v="max" class="sell chip">MAX</button>
        <button data-admin="add" data-k="${c.key}" data-v="zero" class="grey chip" title="Set to 0">0</button>
        <span class="admin-set"><input id="admin-num-${c.key}" inputmode="decimal" placeholder="e.g. 5K" aria-label="${c.name} amount"><button data-admin="setcur" data-k="${c.key}" data-mode="set" title="Set it to this number (Enter)">= Set</button><button data-admin="setcur" data-k="${c.key}" data-mode="add" class="grey" title="Add this number">+ Add</button></span>
      </div>
    </div>`;
}
const curGroup = (g) => CURRENCIES.filter((c) => c.grp === g).map(currencyRow).join('');

function giveHtml() {
  return `<p class="index-summary">Tap a chip, or type a number like <b>5000</b>, <b>5K</b> or <b>2.5M</b> and tap <b>Set</b> or <b>Add</b>.</p>
    ${section('⭐ Main stats', curGroup('main'))}
    ${section('🚀 Everything at once', btns(confirmButton('rich', '💰 Huge Money, Speed, IQ and Jump Power')))}
    ${section('🎟️ Shop money', curGroup('shop'), '🎟️ Skin Tokens buy skins. 💎 Meteor Crystals buy things in the Meteoric Shop.')}
    ${section('🎄 Winter', curGroup('winter'), '🌸 Snowy Petals: Seasonal Shop. 🍭 Candy Canes: train Mini Shop. ❄️ Ice Balls: Snowy Bunker.')}
    ${section('🎃 Halloween', curGroup('hw'))}
    ${section('🤠 Catch & Tame', curGroup('tame'))}
    ${section('🔮 Runes (Ice Forge)', curGroup('forge'), '🔮 Runes fall in the 🌌 Rune Sky. Spend them at the 🗿 Rune Giant.')}
    ${section("😈 Krampus' Dimension", curGroup('krampus'), "⚡ Cores, 💾 Chips and 🎯 Bounty: Gunner's shop. 🔥 Fire Summoner Ore: summon bosses in the Wilderness.")}`;
}

// ---------- 🎒 Items：武器、Shard、寶箱、Boost、蛋、工具 ----------
const GEAR_MAX = 999;
function setGearCount(type, n) {
  n = Math.min(GEAR_MAX, Math.max(0, Math.floor(n)));
  const now = gearCount(type);
  if (n > now) addGear(type, n - now);
  else for (let i = now; i > n; i--) takeGear(type);
  save();
  play('coin');
}
function gearCard(type) {
  const g = gearInfo(type);
  const n = gearCount(type);
  return `<div class="card-animal admin-gear" style="--gc:${g.color}" data-search="${esc(type)}">${gearPic(type)}<b>${g.name}</b>
    <small style="color:${g.color}">${g.rarity} · You have ${n}</small>
    <div class="pet-actions admin-gear-btns">
      <button data-admin="gear" data-type="${type}" data-v="1">+1</button><button data-admin="gear" data-type="${type}" data-v="10">+10</button>
      <button data-admin="gear" data-type="${type}" data-v="zero" class="grey" title="Remove all">0</button>
    </div></div>`;
}
// ⏱️ Boost（state.boosts）：boosts.js 喺 adminExtras.boosts 話我知有咩 Boost、點俾
//   adminExtras.boosts = { list: () => [{ id, emoji, name }], give: (id, minutes) => {} }
// 未有就試吓直接讀 state.boosts（{ id: 完結時間 ms } 或者 { id: { until } }），再冇就唔顯示
export const adminExtras = {};
const BOOST_MINUTES = [5, 30, 60];
function boostList() {
  if (adminExtras.boosts) return adminExtras.boosts.list();
  if (!state.boosts || typeof state.boosts !== 'object' || Array.isArray(state.boosts)) return [];
  return Object.keys(state.boosts).map((id) => ({ id, emoji: '⏱️', name: id }));
}
function giveBoost(id, minutes) {
  if (adminExtras.boosts) return adminExtras.boosts.give(id, minutes);
  const add = minutes * 60e3;
  const v = state.boosts[id];
  const field = v && typeof v === 'object' ? ['until', 'endsAt', 'end'].find((k) => typeof v[k] === 'number') : null;
  if (typeof v === 'number') state.boosts[id] = Math.max(Date.now(), v) + add;
  else if (field) v[field] = Math.max(Date.now(), v[field]) + add;
  else return toast('⏱️ Not sure how to give that boost yet!');
  save();
  play('coin');
}
function itemsHtml() {
  const types = Object.keys(GEARS);
  const shards = types.filter(isShardGear);
  const others = types.filter((t) => !isShardGear(t));
  const total = (state.gears || []).length;
  const boosts = boostList();
  return `<p class="index-summary">🎒 You have <b>${total}</b> gear${total === 1 ? '' : 's'}. They go into the <b>⚙️ Gears</b> tab of your Inventory (press <kbd>\`</kbd>).</p>
    ${section('🧰 Chests and more', others.length ? `<div class="cards admin-cards admin-gear-cards">${others.map(gearCard).join('')}</div>` : '<p class="hint">No chests yet. New gears show up here by themselves!</p>')}
    ${section('💎 Mutation Shards', `<div class="cards admin-cards admin-gear-cards">${shards.map(gearCard).join('')}</div>
      ${btns('<button data-admin="allShards" class="sell">🎁 Give me 1 of every shard</button>')}`, 'Use a shard on a pet in your Inventory to give it that mutation!')}
    ${boosts.length ? section('⏱️ Boosts', `${boosts.map((b) => `<div class="admin-cur" data-search="boost"><div class="admin-cur-name"><span class="admin-cur-emoji">${b.emoji}</span><b>${b.name}</b></div>
      <div class="admin-cur-btns">${BOOST_MINUTES.map((m) => `<button data-admin="boost" data-id="${b.id}" data-v="${m}" class="chip">+${m} min</button>`).join('')}<button data-admin="boostStop" data-id="${b.id}" class="grey chip" title="Stop this boost">Stop</button></div></div>`).join('')}
      ${btns('<button data-admin="boostAll" class="sell">⏱️ +30 min of EVERY boost</button><button data-admin="boostStopAll" class="grey">⏹️ Stop all boosts</button>')}`) : ''}
    ${weaponsSection()}
    ${toolsSection()}
    ${eggsSection()}
    ${towerPrizesSection()}
    ${section('🗑️ Clear', btns(confirmButton('clearGears', '🗑️ Remove ALL my gears')))}`;
}

// 🔫 魔法武器：直接讀 WEAPONS（其他幫手加新武器就自動有）；淨係喺戰鬥區（Witch Tower／Boss 大廳）先攞出嚟
const weaponIds = () => Object.keys(WEAPONS);
const hasWeapon = (id) => (state.weapons || []).includes(id);
function weaponsSection() {
  const card = (id) => {
    const w = WEAPONS[id];
    const own = hasWeapon(id);
    const color = `#${(w.color ?? 0x40ffd0).toString(16).padStart(6, '0')}`;
    return `<div class="card-animal admin-weapon ${own ? 'equipped' : ''}" style="--wc:${color}" data-search="weapon gun"><span class="admin-weapon-emoji">${w.emoji || '🔫'}</span><b>${w.name}</b>
      <small>💥 ${w.damage} damage · ${w.auto ? 'Auto' : 'Tap'} · ${w.mag} shots</small>
      <div class="pet-actions admin-gear-btns">${own ? `<button class="grey" data-admin="noop">✔ Have it</button><button data-admin="weaponTake" data-id="${id}" class="grey" title="Remove (for testing)">✕</button>` : `<button data-admin="weaponGive" data-id="${id}">🎁 Give</button>`}</div></div>`;
  };
  const all = weaponIds().every(hasWeapon);
  return section('🔫 Magic Weapons', `<div class="cards admin-cards admin-gear-cards">${weaponIds().map(card).join('')}</div>
    ${btns(`<button data-admin="weaponAll" class="${all ? 'grey' : 'sell'}">${all ? '✔ You have every weapon' : '🎁 Give me EVERY weapon'}</button><button data-admin="weaponNone" class="grey">✕ Remove all weapons</button>`)}`,
  'Weapons come out in the 🗼 Witch Tower and the Boss hall (they show in your hotbar there).');
}

// 🥚 蛋：所有可以孵嘅蛋寵物（Halloween 蛋 + Witch Tower 蛋），去 🪦 Egg Graveyard 孵
const eggPets = () => allPets().filter((a) => a.halloween && a.hatchSeconds > 0);
function eggsSection() {
  const eggs = state.hwEggs || [];
  const count = (name) => eggs.filter((e) => e.name === name).length;
  return section(`🥚 Eggs <small class="admin-count">${eggs.length} in your bag</small>`, `<div class="cards admin-cards admin-gear-cards">${eggPets().map((a) => `<div class="card-animal admin-egg" data-search="egg">${petPic(a.name, { rarity: a.rarity })}<b>${a.name}</b>
      <small>${a.rarity} · You have ${count(a.name)}</small><div class="pet-actions admin-gear-btns"><button data-admin="egg" data-name="${esc(a.name)}" data-v="1">+1</button><button data-admin="egg" data-name="${esc(a.name)}" data-v="5">+5</button></div></div>`).join('')}</div>
    ${btns(`<button data-admin="eggAll" class="sell">🎁 1 of every egg</button>${confirmButton('eggClear', '🗑️ Remove all eggs')}`)}`,
  'Eggs hatch at the 🪦 Egg Graveyard in the Halloween World.');
}

// 🧙 Witch Tower 獎品（demonicRewards.js 嘅 giveReward；會自己出 popup）
const TOWER_PRIZES = [
  ['demonicSkin', '😈 Demonic Ranger skin (wear it)'],
  ['demonicBossSkin', '😈 Demonic Boss skin'],
  ['demonicChest', '😈 Demonic Chest'],
  ['demonicShard', '😈 Demonic Shard'],
  ['lavaBloomEgg', '🌋 Lava Bloom Egg'],
  ['pumpkgrimEgg', '🎃 Pumpkgrim Egg'],
  ['halloweenEgg', '🥚 Random Halloween Egg'],
];
function towerPrizesSection() {
  return section('🧙 Witch Tower prizes', btns(TOWER_PRIZES.map(([type, label]) => `<button data-admin="tower" data-type="${type}">${label}</button>`).join('')), 'The same prizes you win in the 🗼 Witch Tower.');
}

// 🧰 工具：鎚仔、魚竿、吸塵機
function toolsSection() {
  const rod = Number.isInteger(state.rod) ? state.rod : 0;
  const vac = state.vacuumLevel || 0;
  return section('🧰 Tools', `<div class="admin-cur"><div class="admin-cur-name"><span class="admin-cur-emoji">🔨</span><b>Hammer</b><span class="admin-cur-val ${state.hasHammer ? '' : 'off'}">${state.hasHammer ? 'YES' : 'NO'}</span></div>
      <div class="admin-cur-btns"><button data-admin="hammer" class="${state.hasHammer ? 'grey' : 'sell'}">${state.hasHammer ? '✕ Take it away' : '🎁 Give'}</button></div></div>
    <div class="admin-cur"><div class="admin-cur-name"><span class="admin-cur-emoji">🎣</span><b>Fishing Rod</b><span class="admin-cur-val">${FISHING_RODS[rod]?.name || rod}</span></div>
      <div class="admin-cur-btns"><button data-admin="rod" data-v="-1" class="grey chip">◂ Worse</button><button data-admin="rod" data-v="1" class="chip">Better ▸</button><button data-admin="rod" data-v="max" class="sell chip">BEST</button></div></div>
    <div class="admin-cur"><div class="admin-cur-name"><span class="admin-cur-emoji">🧹</span><b>Ghost Vacuum</b><span class="admin-cur-val">${vac ? `Lv ${vac}` : 'None'}</span></div>
      <div class="admin-cur-btns">${[0, ...GHOST_VACUUM.map((_, i) => i + 1)].map((lv) => `<button data-admin="vacuum" data-v="${lv}" class="chip ${lv === vac ? '' : 'grey'}">${lv ? `Lv ${lv}` : '0'}</button>`).join('')}</div></div>`,
  'Changing the vacuum reloads the game so it looks right.');
}

// ---------- 🎨 Skins：Ranger、寵物、Boss 皮膚、Luck Trails ----------
// Boss 皮膚：每款一個 state 開關（meteorBossSkin.js／demonicBossSkin.js）；加新款就喺度加一行
const BOSS_SKINS = [
  { id: 'meteoric', emoji: '☄️', name: 'Meteoric Boss Skin', key: 'meteorBossSkin' },
  { id: 'demonic', emoji: '😈', name: 'Demonic Boss Skin', key: 'demonicBossSkin' },
  { id: 'cowboy', emoji: '🤠', name: 'Cowboy Boss Skin', key: 'cowboyBossSkin' },
  { id: 'santa', emoji: '🎅', name: 'Santa Boss Skin', key: 'santaBossSkin' }, // 🎄 Issue #25：聖誕月曆 12/24
  { id: 'tundra', emoji: '🦴', name: 'Tundra Boss Skin', key: 'tundraBossSkin' }, // ❄️ Issue #25 Seasonal Shop 500 🌸
  { id: 'bounty', emoji: '🤠', name: 'Bounty Boss Skin', key: 'bountyBossSkin' }, // 💥 Issue #38 Gunner 嘅店（Krampus' Dimension）
  { id: 'rune', emoji: '🗿', name: 'Rune Boss Skin', key: 'runeBossSkin' }, // 🔮 Issue #38 Ice Forge 🗿 Rune Giant
  { id: 'festive', emoji: '👑', name: 'Festive Star Boss Skin', key: 'festiveStarBossSkin' }, // 🌟 Issue #41 ⭐ Star Forge
];
const skinTag = (s) => (s.meteor ? '☄️ Meteoric Shop' : s.tower ? '🧙 Witch Tower' : s.tame ? "⭐ Special's Stall" : s.winter || s.season ? s.where || '🎄 Winter Event' : s.cost ? `🎟️ ${s.cost}` : 'Free');
const baseSkin = (kind) => (kind === 'ranger' ? 'ranger' : 'none');
const ownedList = (kind) => (kind === 'ranger' ? (state.ownedRanger ||= ['ranger']) : (state.ownedPet ||= ['none']));
function skinCard(kind, s) {
  const wearing = (kind === 'ranger' ? state.rangerSkin : state.petSkin) === s.id;
  const base = s.id === baseSkin(kind);
  const has = ownedList(kind).includes(s.id) || base;
  return `<div class="card-animal admin-skin ${wearing ? 'equipped' : ''} ${has ? '' : 'locked'}" data-search="${kind} skin"><b>${s.name}</b><small>${has ? (wearing ? '✔ Wearing' : '✔ Unlocked') : `🔒 ${skinTag(s)}`}</small>
    <div class="pet-actions admin-gear-btns">${wearing ? '' : `<button data-admin="skinWear" data-kind="${kind}" data-id="${s.id}">${has ? '👕 Wear' : '🎁 Wear'}</button>`}${!has ? `<button data-admin="skinGive" data-kind="${kind}" data-id="${s.id}" class="grey" title="Unlock only">🔓</button>` : base ? '' : `<button data-admin="skinLock" data-kind="${kind}" data-id="${s.id}" class="grey" title="Lock it again (for testing)">🔒</button>`}</div></div>`;
}
function skinsHtml() {
  const bossRow = (b) => {
    const on = !!state[b.key];
    const worn = Object.values(state.bossSkins || {}).filter((v) => v === b.id).length;
    return `<div class="admin-cur" data-search="boss skin"><div class="admin-cur-name"><span class="admin-cur-emoji">${b.emoji}</span><b>${b.name}</b><span class="admin-cur-val ${on ? '' : 'off'}">${on ? 'UNLOCKED' : 'LOCKED'}</span></div>
      <div class="admin-cur-btns"><button data-admin="bossSkin" data-id="${b.id}" class="${on ? 'grey' : 'sell'}">${on ? '🔒 Lock' : '🔓 Unlock'}</button>
      <button data-admin="bossWear" data-id="${b.id}">🦹 Put on every Boss${worn ? ` (${worn} now)` : ''}</button></div></div>`;
  };
  const allOf = (kind, list) => list.every((s) => ownedList(kind).includes(s.id));
  const grp = (kind, list, title, back) => section(title, `<div class="cards admin-cards admin-skin-cards">${list.map((s) => skinCard(kind, s)).join('')}</div>
      ${btns(`<button data-admin="skinAll" data-kind="${kind}" class="${allOf(kind, list) ? 'grey' : 'sell'}">${allOf(kind, list) ? `✔ All ${kind} skins unlocked` : `🎁 Unlock ALL ${kind} skins`}</button>${confirmButton(`skinReset-${kind}`, `🔒 Lock all ${kind} skins (back to ${back})`)}`)}`);
  return `<p class="index-summary">Unlock, wear or lock any skin. In the shops they cost 🎟️ Skin Tokens or 💎, here they are free!</p>
    ${grp('ranger', RANGER_SKINS, '🧑 Ranger skins', 'Classic')}
    ${grp('pet', PET_SKINS, '🐾 Pet skins', 'Natural')}
    ${section('🦹 Boss skins', `${BOSS_SKINS.map(bossRow).join('')}
      ${btns('<button data-admin="bossWear" data-id="normal" class="grey">↩️ Every Boss back to normal</button>')}`, 'You can also walk up to a Boss and press E to change just that one.')}
    ${trailsSection()}`;
}

// 🌈 Luck Trails：俾／着／鎖返（活動限定嘅 🍭 Candy Cane Trail 都喺度）
function trailsSection() {
  const owned = new Set(state.trails || []);
  const card = (t) => {
    const has = owned.has(t.id);
    const on = state.trail === t.id;
    return `<div class="card-animal admin-skin ${on ? 'equipped' : ''} ${has ? '' : 'locked'}" data-search="trail luck"><span class="admin-trail" style="background:linear-gradient(90deg,${t.colors.join(',')})"></span><b>${t.name}</b><small>🍀 x${t.luck}${t.event ? ` · ${t.where}` : ''}</small>
      <div class="pet-actions admin-gear-btns">${on ? '<button data-admin="trailOff" class="grey">Take off</button>' : `<button data-admin="trailWear" data-id="${t.id}">${has ? '✨ Wear' : '🎁 Wear'}</button>`}${has ? `<button data-admin="trailLock" data-id="${t.id}" class="grey" title="Lock it again (for testing)">🔒</button>` : ''}</div></div>`;
  };
  return section('🌈 Luck Trails', `<div class="cards admin-cards admin-skin-cards">${TRAILS.map(card).join('')}</div>
    ${btns('<button data-admin="trailAll" class="sell">🎁 Unlock ALL trails</button>')}`, 'Luck changes when you next open the Luck Machine or reload.');
}

// ---------- 🐾 Pets ----------
const allPets = () => [...ANIMALS, ...FUSE_PETS, ...HALLOWEEN_PETS, ...CHEST_PETS, ...METEOR_PETS, ...DEMONIC_PETS, ...TAME_ANIMALS, ...TAME_PETS, ...KINGDOM_PETS, ...WINTER_PETS, ...ROYAL_PETS, ...SEASON_PETS, ...FUSION_ALTAR_PETS, ...DIVE_PETS, ...BOUNTY_PETS, ...SANTA_PETS, ...MINI_PETS, ...AA_PETS, ...TITAN_PETS, ...NY_PETS];
const findRarity = () => allPets().find((a) => a.name === pick.name)?.rarity || pick.rarity;
// 預覽：例如「🙃 GIANT x10 🔥🌑 Mythic Celestial Sunlion」
const previewText = () => {
  const muts = MUTATIONS.filter((m) => pick.mutations.includes(m)).map((m) => mutationInfo(m).emoji).join('');
  return [pick.flipped ? '🙃' : '', sizeText(pick.size), muts, findRarity(), pick.name].filter(Boolean).join(' ');
};
const niceName = (m) => mutationInfo(m).name[0] + mutationInfo(m).name.slice(1).toLowerCase();
const GROUPS = [
  ['all', 'All', allPets],
  ['normal', '🌳 Animals', () => ANIMALS.filter((a) => !a.tundra)],
  ['tundra', '❄️ Winter Tundra', () => TUNDRA_ANIMALS], // 🎄 Issue #25
  ['newyear', '🎆 New Year', () => NY_PETS], // 🎆 Issue #41 New Year 2027
  ['winter', '🎄 Winter + 👑 Royal', () => [...WINTER_PETS, ...ROYAL_PETS, ...SEASON_PETS]], // 🎄 Issue #25：Santa Parade／Holly Train／Royal Chest
  ['fusion', '🧬 Fusion', () => FUSION_ALTAR_PETS], // 🧬 Issue #25：Fusion Altar（Xenoarch Rex）
  ['santa', '🎰 Santa RNG', () => SANTA_PETS], // 🎰 Issue #38
  ['minis', '🎮 Mini Games + 📢 AA', () => [...MINI_PETS, ...AA_PETS]], // 🎮 Issue #38
  ['dive', '🌊 Dive', () => DIVE_PETS], // 🌊 Krampus' Dimension 潛水寵物
  ['bounty', '💥 Bounty', () => BOUNTY_PETS],
  ['titan', '🏔️ Titan Peaks', () => TITAN_PETS], // 🏔️ Issue #38：Mountain Titan // 💥 Krampus' Dimension Gunner 嘅店 Bounty Experiments
  ['tame', '🤠 Catch & Tame', () => [...TAME_ANIMALS, ...TAME_PETS, ...KINGDOM_PETS]], // Issue #14（2026-11-07）
  ['kingdom', '👼 Kingdom', () => KINGDOM_PETS], // Issue #18：跳菇 Parkour 獎品
  ['fuse', '🧪 Fuse', () => FUSE_PETS],
  ['halloween', '🎃 Halloween', () => HALLOWEEN_PETS],
  ['chest', '🧟 Chest', () => CHEST_PETS],
  ['meteor', '☄️ Meteoric', () => METEOR_PETS],
  ['demonic', '😈 Witch Tower', () => DEMONIC_PETS],
];
const matches = (a) => !search || a.name.toLowerCase().includes(search.toLowerCase());

// 小朋友 2026-11-07：跟稀有度排（Common → Eternal）；普通動物冇固定稀有度就當 Common，保持原本次序
const rarityRank = (a) => Math.max(0, RARITIES.findIndex((r) => r.name === a.rarity));
const sortByRarity = (list) => list.map((a, i) => [a, i]).sort((x, y) => rarityRank(x[0]) - rarityRank(y[0]) || x[1] - y[1]).map((x) => x[0]);
// 💰 Issue #38（小朋友：「show all money per sec base the pet makes and show me which eternals are the best from best to worst」）
const moneyLabel = (a, rarity) => {
  const m = baseMoneyRange(a, rarity);
  return m.mult ? `x${m.mult} best pet/s` : m.lo === m.hi ? `$${short(m.lo)}/s` : `$${short(m.lo)}–$${short(m.hi)}/s`;
};
const ecoKey = (m) => (m.mult ? -1 : m.hi);
function economyHtml() {
  const rows = [...new Map(allPets().filter((a) => a.rarity === 'Eternal').map((a) => [a.name, a])).values()]
    .map((a) => ({ a, m: baseMoneyRange(a, 'Eternal') }))
    .sort((x, y) => ecoKey(y.m) - ecoKey(x.m));
  return section('💰 Eternal ranking (base $/sec, best → worst)', `<ol class="admin-eco">${rows.map(({ a, m }) => `<li data-search="eternal money economy"><b>${esc(a.name)}</b> <span>${m.mult ? `x${m.mult} your best other pet` : moneyLabel(a, 'Eternal')}</span></li>`).join('')}</ol>`,
    'Base money per second with no mutations, size or boosts (lightest → heaviest). Change the numbers in the data files to balance the economy!');
}
function petsHtml() {
  const searching = !!query.trim();
  // 🔍 頂部搜尋緊：淨係畫名啱嘅寵物（唔使影晒幾百張相）
  const q = query.trim().toLowerCase();
  const list = searching
    ? sortByRarity([...new Map(allPets().filter((a) => a.name.toLowerCase().includes(q)).map((a) => [a.name, a])).values()]).slice(0, 48)
    : sortByRarity(GROUPS.find((g) => g[0] === group)[2]());
  const opt = (k, v, cur, label = v) => `<button data-admin="${v === cur ? 'noop' : 'set'}" data-k="${k}" data-v="${v}" class="${v === cur ? '' : 'grey'}">${label}</button>`;
  const biomes = BIOMES.map((b, i) => [i, b.name]);
  return `${economyHtml()}${section('🎁 Make a pet', `<div class="admin-pet-top">
      <div class="admin-pick">${petPic(pick.name, { rarity: findRarity() })}<div><small>You'll get</small><b id="admin-preview">${previewText()}</b></div></div>
      <button data-admin="give" class="sell admin-give">🎁 Give me this pet</button>
    </div>
    <div class="ap-sub"><span class="ap-label">🎨 Rarity</span>${btns(RARITIES.map((r) => opt('rarity', r.name, pick.rarity)).join(''))}</div>
    <div class="ap-sub"><span class="ap-label">📏 Size</span><div class="pet-actions admin-size">
      <input type="range" id="admin-size" min="0.25" max="10" step="0.25" value="${pick.size}">
      <span id="admin-size-num">x${pick.size}</span>
      ${[0.5, 1, 3, 10].map((v) => `<button data-admin="size" data-v="${v}" class="chip ${v === pick.size ? '' : 'grey'}">x${v}</button>`).join('')}</div></div>
    <div class="ap-sub"><span class="ap-label">✨ Mutations</span>${btns(`${MUTATIONS.map((m) => `<button data-admin="mut" data-v="${m}" class="${pick.mutations.includes(m) ? '' : 'grey'}" data-search="mutation">${pick.mutations.includes(m) ? '✔ ' : ''}${mutationInfo(m).emoji} ${niceName(m)}</button>`).join('')}
      <button data-admin="flip" class="${pick.flipped ? '' : 'grey'}" data-search="mutation">${pick.flipped ? '✔ 🙃 Upside down' : '🙃 Upside down'}</button>`)}</div>`,
  'Pick a pet below, then a rarity, size and mutations (tap more than one to stack them!). Pets with their own rarity (like Fuse or Halloween pets) keep it.')}
    ${section('🔍 Pick a pet', `${searching ? '' : `<div class="admin-search-row">
        <input id="admin-search" type="search" placeholder="Search pets... (e.g. panda)" value="${esc(search)}" autocomplete="off">
        <span id="admin-count">${list.filter(matches).length} pets</span>
      </div>
      <div class="ap-btns ap-groups">${GROUPS.map(([id, label]) => `<button data-admin="group" data-v="${id}" class="${id === group ? '' : 'grey'}">${label}</button>`).join('')}</div>`}
      <div class="cards admin-cards" id="ap-petgrid">${list.map((a) => `<div class="card-animal ${a.name === pick.name ? 'equipped' : ''}" data-pet="${esc(a.name.toLowerCase())}" data-search="pet" ${searching || matches(a) ? '' : 'hidden'}>${petPic(a.name, { rarity: a.rarity || pick.rarity })}<b>${a.name}</b><small class="admin-money">💰 ${moneyLabel(a, a.rarity || pick.rarity)}</small>
        <button data-admin="pick" data-name="${esc(a.name)}" class="${a.name === pick.name ? '' : 'grey'}">${a.name === pick.name ? '✔ Picked' : 'Pick'}</button></div>`).join('')}</div>
      <p class="hint" id="admin-none" ${searching || list.some(matches) ? 'hidden' : ''}>No pets match. Try another word!</p>
      ${searching ? '' : btns(confirmButton('everyPet', `🎁 Give me 1 of EVERY pet in this list (${list.length})`))}`)}
    ${section('✨ Spawn a wild animal', `<div class="ap-sub"><span class="ap-label">🌍 Biome</span>${btns(biomes.map(([i, n]) => `<button data-admin="biome" data-i="${i}" class="${i === spawnBiome ? '' : 'grey'}">${i + 1}. ${n.replace(/^Biome \d+ - /, '')}</button>`).join(''))}</div>
    <div class="ap-sub"><span class="ap-label">🎨 Rarity</span>${btns(RARITIES.map((r) => `<button data-admin="srarity" data-v="${r.name}" class="${r.name === spawnRarity ? '' : 'grey'}">${r.name}</button>`).join(''))}</div>
    ${btns(`<button data-admin="spawn" class="sell">✨ Spawn a ${spawnRarity} in biome ${spawnBiome + 1}</button>`)}`, 'Eternal animals only live in the Enchanted Kingdom (biome 7) and the Winter Tundra.')}
    ${section('❄️ Winter Tundra wild pets', `${btns(TUNDRA_ANIMALS.map((a) => `<button data-admin="tspawn" data-name="${esc(a.name)}">${a.emoji} ${a.name}</button>`).join(''))}
    ${btns('<button data-admin="tspawn" data-name="Glaciernorath" data-v="3" class="sell">🐲 GIANT Glaciernorath (x3)</button>')}`,
  'Spawns the pet wild in the Winter Tundra and takes you there.')}`;
}

// ---------- 🌍 Teleport ----------
function worldHtml() {
  const places = actions.places();
  const btn = (p) => `<button data-admin="go" data-id="${p.id}" class="${p.locked ? 'grey' : ''}" title="${esc(p.locked || '')}">${p.emoji} ${p.name}${p.locked ? ' 🔒' : ''}</button>`;
  const groupOf = (g) => btns(places.filter((p) => p.group === g).map(btn).join(''));
  const known = ['normal', 'secret', 'halloween', 'winter'];
  const extra = places.filter((p) => !known.includes(p.group)); // 其他幫手加咗新組都唔會唔見
  return `<p class="index-summary">Jump anywhere in one tap. 🔒 = not open yet (hover or tap to see why).</p>
    ${section('🏡 Hub and biomes', groupOf('normal'))}
    ${section('❄️ Winter', `${groupOf('winter')}
      ${adminExtras.bunker ? btns('<button data-admin="bunker" data-v="go">❄️ Snowy Bunker</button>') : ''}`, 'The Christmas area is where Catch & Tame was (during the Winter Event).')}
    ${section('✨ Secret places', groupOf('secret'))}
    ${section('🎃 Halloween', groupOf('halloween'))}
    ${extra.length ? section('🧭 More places', btns(extra.map(btn).join(''))) : ''}
    ${section('🗼 Witch Tower', `${btns(['easy', 'medium', 'hard'].map((m) => `<button data-admin="towerGo" data-mode="${m}">🗼 Enter on ${m[0].toUpperCase()}${m.slice(1)}</button>`).join(''))}
      <div class="admin-cur"><div class="admin-cur-name"><span class="admin-cur-emoji">🪜</span><b>Jump to floor</b></div>
        <div class="admin-cur-btns"><span class="admin-set"><input id="admin-tower-floor" type="number" min="1" inputmode="numeric" value="${towerFloor}" aria-label="Tower floor"><button data-admin="towerFloor">🪜 Go (Medium)</button></span></div></div>`,
  'Goes straight in (skips the witch and the World 2 lock). Already inside? It jumps to that floor.')}
    ${section('🌗 Day and night', btns('<button data-admin="night">🌙 Make it night now</button><button data-admin="day">☀️ Make it day now</button>'))}`;
}

// ---------- 🎉 Events ----------
// 🎄 Winter Event（Issue #25 第 3 階段）：強制開／閂（存喺呢個瀏覽器，重新載入先生效）+ 即刻開 Parade／火車
function winterHtml() {
  const f = winterForced();
  const mode = f === true ? 'FORCED ON' : f === false ? 'FORCED OFF' : 'by date (Dec 1-31)';
  const live = adminExtras.winter
    ? btns('<button data-admin="wparade">🎅 Santa Parade now</button><button data-admin="wtrain">🚂 Holly Train now</button><button data-admin="wcal">🎄 Open the Calendar</button><button data-admin="wcanes">🍭 +5,000 Candy Canes</button><button data-admin="wpetals">🌸 +100 Snowy Petals</button><button data-admin="wroyal">👑 +5 Royal Chests</button>')
    : '';
  return section('🎄 Winter Event', `<p class="ap-status">Now: <b>${WINTER_EVENT_ON ? 'ON' : 'OFF'}</b> (${mode})</p>
    ${btns(`<button data-admin="wforce" data-v="1" class="${f === true ? '' : 'grey'}">❄️ Force ON</button><button data-admin="wforce" data-v="0" class="${f === false ? '' : 'grey'}">⛔ Force OFF</button><button data-admin="wforce" data-v="" class="${f == null ? '' : 'grey'}">📅 By date</button>`)}${live}`, 'Force ON/OFF is saved in this browser and reloads the game.');
}

// 🎄 Issue #41：12 月 25 號 Hub 擴建（外面嗰圈木地板）：強制開／閂（存喺呢個瀏覽器，重新載入先生效）
function hubExpansionHtml() {
  const f = hubExpansionForced();
  const mode = f === true ? 'FORCED ON' : f === false ? 'FORCED OFF' : `by date (from ${HUB_EXPANSION_DATE})`;
  return section('🎄 Hub Expansion (ring floor)', `<p class="ap-status">Now: <b>${HUB_EXPANSION_ON ? 'OPEN' : 'CLOSED'}</b> (${mode})</p>
    ${btns(`<button data-admin="hexforce" data-v="1" class="${f === true ? '' : 'grey'}">🔓 Open early</button><button data-admin="hexforce" data-v="0" class="${f === false ? '' : 'grey'}">⛔ Force OFF</button><button data-admin="hexforce" data-v="" class="${f == null ? '' : 'grey'}">📅 By date</button>`)}`, 'The big wooden ring outside the Hub wall (train, tree, RNG, Krampus portal, Fly for Eggs, countdown, elves). The Christmas Hall goes away. Saved in this browser and reloads the game.');
}

// ❄️ Season Pass（Issue #25 第 2 階段）：set tier、加 XP、俾 Petals、重設
function seasonHtml() {
  const s = adminExtras.season;
  if (!s) return section('❄️ Season Pass', '<p class="hint">The Season Pass is on while the Winter Event (December) or the 🎆 New Year event (January) is on (Force ON above).</p>');
  const { xp, tier } = s.info();
  return section('❄️ Season Pass', `<div class="admin-cur"><div class="admin-cur-name"><span class="admin-cur-emoji">⭐</span><b>Tier ${tier}</b><span class="admin-cur-val">${short(xp)} XP</span></div>
      <div class="admin-cur-btns"><button data-admin="spxp" data-v="100" class="chip">+100 XP</button><button data-admin="spxp" data-v="1000" class="chip">+1K XP</button>${[0, 10, 20, 30].map((t) => `<button data-admin="sptier" data-v="${t}" class="chip ${t === tier ? '' : 'grey'}">Tier ${t}</button>`).join('')}</div></div>
    ${btns(`<button data-admin="spopen">❄️ Open the Season Pass</button><button data-admin="wpetals">🌸 +100 Snowy Petals</button>${confirmButton('spreset', '🧹 Reset my Season Pass')}`)}`, 'Reset clears tiers, claimed rewards, challenges and shop buys (items you got stay yours).');
}

// 🎬 Cutscenes 分頁（Issue #39，小朋友 2026-12-15：「give cutscenes in AP」）：遊戲入面所有短片，分組，每段一粒 ▶️ Play
//   清單由 main.js 登記（src/cutsceneGallery.js → adminExtras.gallery）；播 = 預覽：唔改進度、唔俾獎、播完擺返原位
//   📣 公告片（src/cutscenes.js）保留 ✔ 睇過 + 「全部當未睇過」
function cutscenesHtml() {
  const g = adminExtras.gallery;
  if (!g) return section('🎬 Cutscenes', '<p class="hint">Loading...</p>');
  const list = g.list();
  const card = (x) => {
    const locked = !!x.why;
    const tag = locked ? `<span class="ap-cine-why">${x.away ? '🚪' : '🔒'} ${esc(x.why)}</span>` : '';
    const seen = x.seen === true ? '<span class="ap-cine-seen">✔ Seen</span>' : '';
    return `<button data-admin="gplay" data-id="${x.id}" data-search="cutscene movie cinematic ${esc(x.group)}" class="ap-cine ${locked ? 'locked' : ''}"${locked ? ` title="${esc(x.why)}"` : ''}>
      <span class="ap-cine-em" aria-hidden="true">${x.emoji}</span>
      <span class="ap-cine-text"><b>${esc(x.name)}</b>${seen}<small>${esc(x.desc)}</small>${tag}</span>
      <span class="ap-cine-play">${locked ? '🔒' : '▶️ Play'}</span>
    </button>`;
  };
  const groups = g.groups.map(([id, title]) => {
    const items = list.filter((x) => x.group === id);
    if (!items.length) return '';
    const extra = id === 'news' && adminExtras.cutscenes ? btns('<button data-admin="cineReset" class="grey">🔄 Mark all as not seen</button>') : '';
    const note = {
      news: '✔ = this player saw it already. Christmas ones need the Winter Event ON.',
      away: 'These play in another world, so they cannot be previewed from here.',
    }[id] || '';
    return section(title, `<div class="ap-btns ap-cine-list">${items.map(card).join('')}</div>${extra}`, note);
  }).join('');
  return `<p class="index-summary">🎬 Press <b>▶️ Play</b> to watch a cutscene. It is only a <b>preview</b>: you keep your progress, get no rewards, and go back to the same spot after. Skip any time with a key, a click or ⏭.</p>${groups}`;
}

// 🚂 Jolly Train + ❄️ Snowy Bunker（Issue #33，src/bunker/）
function bunkerHtml() {
  const b = adminExtras.bunker;
  if (!b) return '';
  return section('🚂 Jolly Train + ❄️ Snowy Bunker', `<p class="ap-status">Jolly Train: <b>${b.jollyForced() ? 'FORCED HERE' : 'normal (:25 – :50)'}</b> · ❄️ ${b.ice()} Ice Balls</p>
    ${btns(`<button data-admin="bunker" data-v="jolly" class="sell">🚂 Jolly Train: ${b.jollyForced() ? 'back to normal' : 'force it here'}</button><button data-admin="bunker" data-v="go">❄️ Go to the Snowy Bunker</button><button data-admin="bunker" data-v="ice">❄️ +1,000 Ice Balls</button><button data-admin="bunker" data-v="classes">🎭 Unlock all classes</button>`)}`,
  'The Jolly Train stops at the Christmas Square (east side) from :25 to :50 every hour.');
}

// 😈 Krampus' Dimension（Issue #38，src/dimension/）
function krampusDimHtml() {
  const k = adminExtras.krampusDim;
  if (!k) return '';
  const dv = k.dive?.() || {};
  return section("😈 Krampus' Dimension", `<p class="ap-status">Portal: <b>${k.open() ? (k.early() ? 'UNLOCKED EARLY' : 'OPEN') : 'LOCKED (coming soon)'}</b> · Frozen Lab: <b>${k.labDone() ? '✅ escaped' : 'not done yet'}</b></p>
    ${btns(`<button data-admin="kdim" data-v="early" class="sell">${k.early() ? '🔒 Lock the portal again' : '🔓 Unlock the portal early'}</button><button data-admin="kdim" data-v="go">🌀 Enter the Dimension</button><button data-admin="kdim" data-v="lab">❄️ Run the Frozen Lab</button><button data-admin="kdim" data-v="village">🏘️ Skip to the Snowy Village</button><button data-admin="kdim" data-v="frostPortal">❄️ Go to the Frostway Portal</button>${k.active() ? '<button data-admin="kdim" data-v="leave">⬅ Back to the Hub</button>' : ''}<button data-admin="kdim" data-v="reset" class="grey">🔄 Reset Dimension progress</button>`)}
    <p class="ap-status">🤿 Diving: <b>${dv.dives || 0}</b> dives · <b>${dv.caught || 0}</b> pets caught · Suit #${(dv.suit || 0) + 1} · Net #${(dv.net || 0) + 1} · 🗝️ Key: <b>${dv.secretKey ? 'FOUND' : 'not yet'}</b></p>
    ${btns(`<button data-admin="kdim" data-v="dive">🌊 Start a dive</button><button data-admin="kdim" data-v="canes">🍭 +1,000 Candy Canes</button><button data-admin="kdim" data-v="key">🗝️ Give the Secret Christmas Key</button><button data-admin="kdim" data-v="resetDive" class="grey">🔄 Reset dive progress</button>`)}
    <p class="ap-status">🧬 Secret Fusion Vault (behind Gunner's house): <b>${dv.vaultVisits || 0}</b> visits · <b>${dv.ultimateFusions || 0}</b> ULTIMATE fusions</p>
    ${btns(`<button data-admin="kdim" data-v="vaultGo">🧬 Go to the secret fusion room</button><button data-admin="kdim" data-v="vaultPets">🐉❄️🦣 Give the 3 fusion pets</button>`)}
    ${tradeHtml(k)}
    <p class="ap-status">💥 Bunker Hunt: 📡 <b>${dv.detector ? 'yes' : 'no'}</b> · ⚡ <b>${(dv.cores || 0).toLocaleString()}</b> Cores · 💾 <b>${(dv.chips || 0).toLocaleString()}</b> Chips · 🎯 <b>${dv.bounty || 0}</b> Bounty · 💥 <b>${dv.bunkersRaided || 0}</b> bunkers blown up</p>
    ${btns(`<button data-admin="kdim" data-v="huntGear">📡 Give detector + 🪏 shovel</button><button data-admin="kdim" data-v="huntLoot">⚡💾 +500 Cores &amp; Chips</button><button data-admin="kdim" data-v="huntBounty">🎯 +10 Bounty Points</button><button data-admin="kdim" data-v="huntGo">🌲 Go to the Bunker Grounds</button><button data-admin="kdim" data-v="huntNear">📍 Teleport to the nearest bunker</button><button data-admin="kdim" data-v="huntReset" class="grey">🔄 Reset the bunkers now</button>`)}
    <p class="ap-status">🌲 The Wilderness: 🔥 <b>${dv.fireOre || 0}</b> Fire Summoner Ore · 🏏 Bat: <b>${dv.bat ? 'yes' : 'no'}</b> · 👾 <b>${dv.wildKills || 0}</b> monsters · 👑 <b>${Object.values(dv.bossWins || {}).reduce((a, b) => a + b, 0)}</b> bosses beaten</p>
    ${btns(`<button data-admin="kdim" data-v="wildGo">🌲 Go to The Wilderness</button><button data-admin="kdim" data-v="wildOre">🔥 +20 Fire Summoner Ore</button><button data-admin="kdim" data-v="wildGear">🏏 Give the Bat + Shovel</button><button data-admin="kdim" data-v="wildHammer">🔨 Give the Plasma Hammer</button>`)}
    ${btns(`<button data-admin="kdim" data-v="wildBoss:krampus">😈 Summon Krampus</button><button data-admin="kdim" data-v="wildBoss:snowman">⛄ Summon the Evil Snowman</button><button data-admin="kdim" data-v="wildBoss:toxin">🧪 Summon Dr Toxin</button><button data-admin="kdim" data-v="wildBoss:titan">⛰️ Summon Titan Peaks</button><button data-admin="kdim" data-v="wildBoss:aurora">👑 Summon the Aurora King</button>`)}`,
  "The portal is next to the Mini Game portal (south side of the Hub). Enter / Skip work even when it's locked.");
}

// 🛒 Village Trade（Issue #41，src/dimension/trade/）：每個鐘 :05–:20
function tradeHtml(k) {
  const t = k.trade?.();
  if (!t) return '';
  const now = Date.now();
  const mmss = (ms) => `${Math.floor(Math.max(0, ms) / 60000)}:${String(Math.floor((Math.max(0, ms) % 60000) / 1000)).padStart(2, '0')}`;
  const st = t.open ? `OPEN${t.forced ? ' (forced)' : ''} · ${mmss(t.end - now)} left` : `closed · opens in ${mmss(t.next - now)}`;
  return `<p class="ap-status">🛒 Village Trade (Snowy Village market, every hour :05–:20): <b>${st}</b> · 📡 Lv ${k.dive?.().detectorLv || 0} · 🪏 Lv ${k.dive?.().shovelLv || 0}</p>
    ${btns(`<button data-admin="kdim" data-v="tradeForce" class="sell">🛒 Force the Village Trade open (15 min)</button><button data-admin="kdim" data-v="tradeGo">📍 Go to the market</button><button data-admin="kdim" data-v="tradeLoot">⚡💾🍭🔮🌿 Trade currencies</button><button data-admin="kdim" data-v="tradeStop" class="grey">⏹️ Close it now</button>`)}`;
}

// 🔮 Ice Forge：Rune 階段（Issue #38，src/runeForge.js）
function runeHtml() {
  const r = adminExtras.rune;
  if (!r) return '';
  const st = r.status();
  const sky = st.sky.active ? `ON (${Math.ceil(st.sky.left / 60)} min left)` : `next at ${new Date(st.sky.nextAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  return section('🔮 Ice Forge: Runes', `<p class="ap-status">Ice Forge: <b>${st.open ? (st.early ? 'OPEN EARLY' : 'OPEN') : 'LOCKED'}</b> · 🌌 Rune Sky: <b>${sky}</b> · 🪵 ${st.runes.wood} 🟠 ${st.runes.copper} ⚙️ ${st.runes.iron} 🧱 ${st.runes.clay} 🧊 ${st.runes.icy} · 🗿 <b>${st.golems}</b>/50 golems</p>
    ${btns(`<button data-admin="rune" data-v="sky" class="sell">🌌 Start the Rune Sky now</button><button data-admin="rune" data-v="skyStop" class="grey">⏹️ Stop it</button><button data-admin="rune" data-v="runes">🔮 +100 of every rune</button><button data-admin="rune" data-v="drop">✨ Drop 12 runes around me</button><button data-admin="rune" data-v="golem">🗿 Give a random golem</button><button data-admin="rune" data-v="allGolems">🗿 Unlock all 50 golems</button><button data-admin="rune" data-v="sacGears">🏏 Give the Sacrifice Anvil gears</button><button data-admin="rune" data-v="early">${st.early ? '🔒 Lock the Ice Forge again' : '🔓 Open the Ice Forge early'}</button><button data-admin="rune" data-v="go">❄️ Go inside the Ice Forge</button>`)}`,
  'The Rune Sky comes every hour at :50 for 5 minutes once the Ice Forge is open.');
}

// 🏔️ Titan Peaks 活動（Issue #38，src/titanEvent.js）
function titanHtml() {
  const t = adminExtras.titan;
  if (!t) return '';
  const st = t.status();
  const now = st ? `${st.phase.toUpperCase()} · layer ${Math.min(3, st.layer + 1)}/3 · ${Math.floor(st.left / 60)}:${String(st.left % 60).padStart(2, '0')} left` : 'not running';
  return section('🏔️ Titan Peaks', `<p class="ap-status">Now: <b>${now}</b></p>
    ${btns(`<button data-admin="titan" data-v="start" class="sell">🏔️ Start Titan Peaks event</button><button data-admin="titan" data-v="go">📍 Go to the rocks</button><button data-admin="titan" data-v="smash">💥 Smash all the rocks</button><button data-admin="titan" data-v="give">🗿 Give Mountain Titan</button><button data-admin="titan" data-v="stop" class="grey">⏹️ Stop</button>`)}`,
  'Golden rocks rise when you get close. Smash 3 layers (E or click) to wake the Mountain Titan (Eternal pet, once per event).');
}

// 📢 Admin Abuse（Issue #31，src/adminAbuse.js）
function aaHtml() {
  const a = adminExtras.aa;
  if (!a) return '';
  const st = a.status();
  const now = st.active ? `RUNNING · ${Math.floor(st.elapsed / 60)}:${String(st.elapsed % 60).padStart(2, '0')} / 30:00${st.held ? ' · ⏸️ story' : ''} · script ${st.date}` : st.key ? `done (${st.key})` : 'not played yet';
  return section('📢 Admin Abuse', `<p class="ap-status">Now: <b>${now}</b></p>
    ${btns(`<button data-admin="aa" data-v="start" class="sell">📢 Start the Admin Abuse now</button><button data-admin="aa" data-v="ny3" class="sell">🎆 Start the Jan 3 New Year AA</button><button data-admin="aa" data-v="skip60" class="chip">⏩ +1 min</button><button data-admin="aa" data-v="skip300" class="chip">⏩ +5 min</button><button data-admin="aa" data-v="boss">☃️ Go to the Evil Snowman</button><button data-admin="aa" data-v="starfall">⭐ Go to Starfall Heights</button><button data-admin="aa" data-v="collapse">💥 Go to the map collapse</button><button data-admin="aa" data-v="mission">🧪 Go to the lab mission</button><button data-admin="aa" data-v="cutscene">🎬 Go to the ending cutscene</button><button data-admin="aa" data-v="titan">⛰️ Go to Titan Peaks</button><button data-admin="aa" data-v="rk:intro">🤖 12-20 story: intro</button><button data-admin="aa" data-v="rk:portal">🌀 Story: portal</button><button data-admin="aa" data-v="rk:fight1">🤖 Story: fight Krampus</button><button data-admin="aa" data-v="rk:glacius">🐉 Story: Glacius arrives</button><button data-admin="aa" data-v="rk:fight2">❄️ Story: fight both</button><button data-admin="aa" data-v="rk:ending">💙 Story: ending</button><button data-admin="aa" data-v="stop" class="grey">⏹️ Stop</button><button data-admin="aa" data-v="reset" class="grey">🔄 Reset (play again)</button>`)}`,
  'It starts by itself every Sunday the first time you join (once per account). Use this to test.');
}

// 🌟 Festive Star Monarch（Issue #41，src/festiveStar.js）
function festiveHtml() {
  const f = adminExtras.festive;
  if (!f) return '';
  const st = f.status();
  const now = st.active ? `ON (${Math.floor(st.left / 60)}:${String(Math.floor(st.left % 60)).padStart(2, '0')} left)` : st.open ? `next at ${new Date(st.nextAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : 'LOCKED until 12-25';
  return section('🌟 Festive Star Monarch', `<p class="ap-status">Event: <b>${now}</b> · ${st.early ? '🔓 unlocked early' : ''} · ✨ <b>${st.ore}</b> Star Ore · 💫 ${st.stats.hits} hits · ⭐ ${st.stats.extracted} pulled out · ${st.stats.failed} stuck forever</p>
    ${btns(`<button data-admin="festive" data-v="early" class="sell">${st.early ? '🔒 Lock it again (wait for 12-25)' : '🔓 Unlock the Festive Star early'}</button><button data-admin="festive" data-v="start" class="sell">🌟 Start the Festive Star sky now</button><button data-admin="festive" data-v="stop" class="grey">⏹️ Stop it</button><button data-admin="festive" data-v="hit">💫 Drop stars on 5 wild animals</button><button data-admin="festive" data-v="remover">⭐ Give the Star Remover</button><button data-admin="festive" data-v="ore">✨ +200 Star Ore</button><button data-admin="festive" data-v="drop">✨ Drop 10 Star Ore around me</button><button data-admin="festive" data-v="chest">🎁 +5 Festive Chests</button><button data-admin="festive" data-v="gears">🪢🏮 Give Star Lasso + Lantern</button><button data-admin="festive" data-v="go">📍 Go to the Star Forge</button>`)}`,
  'Every hour at :35 for 10 minutes from Christmas Day (2026-12-25). Start works even when it is locked.');
}

function eventsHtml() {
  return `${section('🎉 Start a random event', `${btns(EVENTS.map((e) => `<button data-admin="event" data-id="${e.id}" title="${esc(e.desc || '')}">${e.emoji} ${e.name}</button>`).join(''))}
    ${btns('<button data-admin="crazy" class="sell">🤪 CRAZY PET FRENZY</button>')}`, 'Each event runs for its normal time, then the clock events come back.')}
    ${aaHtml()}
    ${titanHtml()}
    ${adminExtras.newYear?.html?.(section, btns) || ''}
    ${adminExtras.wingsUpdate?.html?.(section, btns) || ''}
    ${winterHtml()}
    ${hubExpansionHtml()}
    ${seasonHtml()}
    ${bunkerHtml()}
    ${krampusDimHtml()}
    ${runeHtml()}
    ${festiveHtml()}
    ${section('🐉 Halloween bosses and trains', btns('<button data-admin="reaper">🐉 Wake the Pumpkin Reaper Dragon</button><button data-admin="train">🚂 Phantom Express now</button>'), 'The dragon wakes in 5 seconds at the Abandoned Manor door.')}`;
}

// ---------- 🔓 Progress：提早開、Max、Index、隧道、測試開關 ----------
// 🔮 所有有日期嘅新嘢：加一個新更新就喺度加一行，再喺 main.js 嘅 unlockAll 開埋佢
// open：到咗日期未；early：提早開咗未
const ECHO_QUESTS_DATE = '2026-10-24';
const FUTURE = [
  // 🧪 Fuse、👑 Enchanted Kingdom、☄️ Meteoric 已經出咗（小朋友 2026-10-24：控制面板唔使再有佢哋嘅提早開）
  { emoji: '💪', name: 'Ranger Gym', date: GYM_OPEN_DATE, open: (s) => s.gymDate, early: () => state.gymEarly && actions.status().gymPresent },
  { emoji: '🎃', name: 'Halloween World', date: HALLOWEEN_OPEN_DATE, open: (s) => s.halloweenDate, early: () => state.halloweenEarly },
  { emoji: '🐕', name: "Echo's Halloween Quests", date: ECHO_QUESTS_DATE, open: () => new Date().toLocaleDateString('en-CA') >= ECHO_QUESTS_DATE && !state.echoQuestsEarly, early: () => state.echoQuestsEarly },
  { emoji: '🌟', name: 'Festive Star Monarch', date: FESTIVE_OPEN_DATE, open: () => new Date().toLocaleDateString('en-CA') >= FESTIVE_OPEN_DATE, early: () => !!state.festiveStarEarly }, // 🌟 Issue #41
];

function progressHtml() {
  const s = actions.status();
  const row = (f) => `<tr><td>${f.emoji} <b>${f.name}</b></td><td>${dateText(f.date)}</td><td>${f.open(s) ? '✅ Open' : f.early() ? '🔓 Unlocked early' : '🔒 Coming soon'}</td></tr>`;
  const allDone = FUTURE.every((f) => f.open(s) || f.early());
  const flags = actions.flags();
  const total = ANIMALS.length;
  const found = state.indexFound.filter((n) => ANIMALS.some((a) => a.name === n)).length;
  const open = !!state.tundraTunnelOpen;
  return `${section('🔓 Unlock things', `<div class="admin-table"><table>${FUTURE.map(row).join('')}</table></div>
    ${btns(`${allDone ? '<button class="grey" data-admin="noop">✔ Everything is unlocked!</button>' : s.gymPresent ? '<button data-admin="unlockAll" class="sell">🚀 Unlock ALL future updates</button>' : confirmButton('unlockAll', '🚀 Unlock ALL future updates (skips the Lab boss!)')}
      <button data-admin="unlock">👑 Unlock the Enchanted Kingdom</button>
      ${s.gymPresent ? '<button data-admin="gotoGym">🏃 Take me to the Gym</button>' : confirmButton('gotoGym', '🏃 Take me to the Gym (skips the Lab boss!)')}`)}`,
  s.gymPresent ? '' : 'The Gym is where the Lab is. Going there now skips the Mutated Scientist Poacher fight, and the Lab will be gone.')}
    ${section('⚡ Upgrades', btns(confirmButton('max', '⚡ MAX all upgrades (treadmill, table, machines, plot)')), 'The game reloads after MAX so everything looks right.')}
    ${section('📖 Index', `<p class="ap-status">Your Index has <b>${found} / ${total}</b> species.</p>${btns(confirmButton('index', '📖 Fill in the whole Index'))}`, 'This marks every animal as found (no rescue rewards).')}
    ${section('⚔️🌠 Godfall + Starfall', (() => { const dateOpen = isCelestialDateOpen(); const on = state.newBiomesOpen === true || dateOpen; return `<div class="admin-cur"><div class="admin-cur-name"><span class="admin-cur-emoji">🌗</span><b>🌠 Star Gate at the end of the Winter Tundra (2 new biomes)</b><span class="admin-cur-val ${on ? '' : 'off'}">${on ? 'OPEN' : 'SEALED'}</span></div>
      <div class="admin-cur-btns"><button data-admin="celestial" data-v="1" class="${state.newBiomesOpen === true ? 'grey' : 'sell'}">🔓 Open early</button><button data-admin="celestial" data-v="0" class="${state.newBiomesOpen === true ? '' : 'grey'}">📅 Follow the date</button></div></div>`; })(), `They open by themselves on Sunday ${CELESTIAL_OPEN_DATE} (change CELESTIAL_OPEN_DATE in src/data/biomeList.js). Open early = only for testing. Tundra → 🌠 Starfall Heights → ⚔️ Godfall. Teleport tab: 🌠 Star Gate, 🌗 Canyon, ⚔️ Godfall, 🌠 Starfall and both bosses.`)}
    ${section('🐉 Christmas biomes (Frostway)', (() => { const on = !state.xmasBiomesClosed; return `<div class="admin-cur"><div class="admin-cur-name"><span class="admin-cur-emoji">❄️</span><b>Frostway (4 Christmas biomes + Ice Dragon)</b><span class="admin-cur-val ${on ? '' : 'off'}">${on ? 'OPEN' : 'CLOSED'}</span></div>
      <div class="admin-cur-btns"><button data-admin="xmasBiomes" data-v="1" class="${on ? 'grey' : 'sell'}">🔓 Open</button><button data-admin="xmasBiomes" data-v="0" class="${on ? '' : 'grey'}">🔒 Close</button></div></div>`; })(), "Issue #41 Dragon update: open now. The ❄️ Frostway Portal is in Krampus' Dimension (Snowy Village, left of the Back-to-Hub portal). Close hides the Frostway (for testing).")}
    ${section('🧊 Winter Tundra secret', `<div class="admin-cur"><div class="admin-cur-name"><span class="admin-cur-emoji">🧊</span><b>Secret ice tunnel</b><span class="admin-cur-val ${open ? '' : 'off'}">${open ? 'OPEN' : 'CLOSED'}</span></div>
      <div class="admin-cur-btns"><button data-admin="tunnel" data-v="1" class="${open ? 'grey' : 'sell'}">🔓 Open</button><button data-admin="tunnel" data-v="0" class="${open ? '' : 'grey'}">🔒 Close</button></div></div>`)}
    ${section('🔧 Switches', `<div class="admin-flags">${flags.map((f) => `<button data-admin="flag" data-id="${f.id}" class="admin-flag ${f.on ? 'on' : ''}" title="${esc(f.hint || '')}"><span class="admin-switch"></span>${f.label}<small>${f.on ? 'ON' : 'OFF'}</small></button>`).join('')}</div>`, 'Tap a switch to turn it on or off.')}`;
}

// ---------- 🛡️ Safety：自動備份、開面板前嘅存檔 ----------
function safetyHtml() {
  const has = actions.hasBackup();
  let backupAt = 0;
  try {
    backupAt = JSON.parse(localStorage.getItem(`${SAVE_KEY}-backup`))?.savedAt || 0;
  } catch {
    backupAt = 0;
  }
  const when = (t) => (t ? new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'a while ago');
  const autos = autoBackups();
  const autoRows = autos.map((a) => `<tr><td>${a.label ? `🧹 <b>${a.label}</b><br>` : ''}🕒 <b>${when(a.at)}</b></td><td>💰 $${short(a.money)} · 🐾 ${a.pets} pets · 🦏 ${a.rescued} rescued</td><td>${confirmButton(`auto:${a.at}`, '⏪ Go back to this')}</td></tr>`).join('');
  return `${section('💾 Autosaves', autos.length ? `<div class="admin-table"><table>${autoRows}</table></div>` : '<p class="hint">No autosaves yet. The game keeps one every 10 minutes (the last 5).</p>', 'Your game saves by itself every second. If something went wrong, pick a time to go back to. Your game right now is kept as an autosave too, so you can come back.')}
    ${section('🕰️ Save from before the Control Panel', `<p>Before your <b>first</b> change here, the game kept a copy of your save from <b>${when(backupAt)}</b>.</p>
    <p class="hint">⚠️ Going back to it <b>throws away everything you got since then</b> (pets, money, everything)!</p>
    ${has ? btns(confirmButton('restore', '🕰️ Go back to that old save')) : '<p class="hint">No changes yet, so there is nothing to go back to.</p>'}`)}`;
}

// ---------- 分類 ----------
// [id, emoji, 名, 細字, html()]
const CATS = [
  ['give', '💰', 'Give', 'Money, stats, all currencies', giveHtml],
  ['items', '🎒', 'Items', 'Chests, shards, weapons, tools', itemsHtml],
  ['pets', '🐾', 'Pets', 'Make a pet, spawn animals', petsHtml],
  ['skins', '🎨', 'Skins', 'Ranger, pet, Boss, trails', skinsHtml],
  ['world', '🌍', 'Teleport', 'Go anywhere, day and night', worldHtml],
  ['events', '🎉', 'Events', 'Events, Admin Abuse, winter', eventsHtml],
  ['cine', '🎬', 'Cutscenes', 'Watch every cutscene again', cutscenesHtml],
  ['progress', '🔓', 'Progress', 'Unlocks, MAX, Index, switches', progressHtml],
  ['safety', '🛡️', 'Safety', 'Autosaves and backups', safetyHtml],
];

export function adminHtml() {
  if (!actions) return '';
  if (!adminUnlocked()) {
    if (!gateWhere.inChamber()) return `<div class="admin admin-locked">${lockedHtml()}</div>`; // 📢 Issue #31：要喺 ❄️ 冰洞先打得密碼
    setTimeout(() => $('admin-pass')?.focus(), 30); // 一打開就可以打字
    return `<div class="admin admin-locked">${gateHtml()}</div>`;
  }
  const searching = !!query.trim();
  const catBlock = ([id, emoji, name, , fn]) => `<div class="ap-cat" data-cat="${id}">${searching ? `<h2 class="ap-cat-h">${emoji} ${name}</h2>` : ''}${fn()}</div>`;
  const body = searching ? CATS.map(catBlock).join('') : catBlock(CATS.find((c) => c[0] === cat) || CATS[0]);
  if (searching) queueMicrotask(applyFilter); // hud.js 放咗入 DOM 先過濾
  return `<div class="admin ap ${searching ? 'ap-searching' : ''}">
    <div class="ap-top">
      <label class="ap-search"><span aria-hidden="true">🔍</span><input id="ap-search" type="search" placeholder="Search everything... (money, panda, teleport, shard)" value="${esc(query)}" autocomplete="off" enterkeyhint="search" aria-label="Search the control panel"></label>
      ${searching ? '<button data-admin="clearSearch" class="grey">✕ Clear</button>' : ''}
    </div>
    <nav class="ap-nav">${CATS.map(([id, emoji, name, sub]) => `<button data-admin="tab" data-tab-id="${id}" class="ap-tab ${!searching && id === cat ? 'active' : ''}"><span class="ap-tab-emoji">${emoji}</span><span class="ap-tab-text"><b>${name}</b><small>${sub}</small></span></button>`).join('')}</nav>
    <div class="ap-main" id="ap-main">${searching ? `<p class="ap-results">🔍 Results for <b>${esc(query.trim())}</b> in every tab</p>` : ''}${body}
      <p class="hint ap-none" id="ap-none" hidden>Nothing found for “${esc(query.trim())}”. Try another word, like <b>money</b>, <b>shard</b> or <b>night</b>.</p>
    </div>
  </div>`;
}

// 🔍 搜尋：逐粒掣／逐行／逐張卡睇有冇個字；分類名或者組名啱就成組都顯示
const UNIT = '.admin-cur, .card-animal, .admin-flag, .ap-btns > button, .ap-btns > .ap-confirm, .admin-table tr';
function applyFilter() {
  const main = $('ap-main');
  const q = query.trim().toLowerCase();
  if (!main || !q) return;
  const words = q.split(/\s+/);
  const hit = (t) => words.every((w) => t.includes(w));
  const textOf = (el) => `${el.textContent} ${el.title || ''} ${el.dataset?.search || ''}`.toLowerCase();
  let shown = 0;
  for (const c of main.querySelectorAll('.ap-cat')) {
    const catHit = hit(textOf(c.querySelector('.ap-cat-h')));
    let catAny = false;
    for (const sec of c.querySelectorAll('.admin-sec')) {
      const secHit = catHit || hit(textOf(sec.querySelector('h3')));
      let any = false;
      for (const u of sec.querySelectorAll(UNIT)) {
        const show = secHit || hit(textOf(u));
        u.hidden = !show;
        if (show) any = true;
      }
      for (const sub of sec.querySelectorAll('.ap-sub')) sub.hidden = !secHit && !sub.querySelector(`${UNIT}:not([hidden])`);
      const vis = secHit || any;
      sec.hidden = !vis;
      if (vis) catAny = true;
    }
    c.hidden = !catAny;
    if (catAny) shown++;
  }
  const none = $('ap-none');
  if (none) none.hidden = shown > 0;
}

const rerender = () => {
  if (!isOpen()) return;
  const body = $('panel-body');
  const y = $('ap-main')?.scrollTop || 0;
  const a = document.activeElement;
  const focusId = a && body.contains(a) && a.tagName === 'INPUT' ? a.id : null;
  const caret = focusId ? a.selectionStart : null;
  body.innerHTML = adminHtml();
  const main = $('ap-main');
  if (main) main.scrollTop = scrollTop0 ? 0 : y; // 撳完掣唔好彈返去頂
  scrollTop0 = false;
  const nav = body.querySelector('.ap-nav');
  const on = nav?.querySelector('.ap-tab.active');
  if (nav && on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2; // 手機：揀咗嘅分頁轉到中間
  applyFilter();
  if (focusId === 'ap-search' || focusId === 'admin-search') {
    const el = $(focusId);
    el?.focus();
    try {
      el?.setSelectionRange(caret, caret);
    } catch {
      // type=search 有啲瀏覽器唔俾
    }
  }
};

$('panel-body').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-admin]');
  if (!b || !isOpen() || !actions || !adminUnlocked()) return; // 🔐 未解鎖：淨係得密碼表格（submit 處理）
  const what = b.dataset.admin;
  const d = b.dataset;
  if (what === 'noop') return;
  if (what.startsWith('auto:')) {
    // 💾 返去一份自動備份（先將而家嘅都留一份）
    if (restoreAutoBackup(Number(what.slice(5)))) actions.reloadNoIntro();
    return;
  }
  if (what !== 'ask' && what !== 'cancel') confirm = null;
  switch (what) {
    case 'tab':
      cat = d.tabId;
      query = '';
      scrollTop0 = true;
      break;
    case 'clearSearch': query = ''; scrollTop0 = true; break;
    case 'ask': confirm = d.what; break;
    case 'cancel': break;
    case 'add': {
      actions.backup();
      const c = CURRENCIES.find((x) => x.key === d.k);
      const now = curGet(c);
      setCurrency(d.k, d.v === 'max' ? Math.max(now, c.max) : d.v === 'zero' ? 0 : now + Number(d.v));
      break;
    }
    case 'setcur': {
      const n = parseAmount($(`admin-num-${d.k}`)?.value ?? '');
      if (n === null) {
        $(`admin-num-${d.k}`)?.classList.add('bad');
        toast('🔢 Type a number first, like 5000, 5K or 2.5M');
        return;
      }
      actions.backup();
      setCurrency(d.k, d.mode === 'add' ? curGet(CURRENCIES.find((x) => x.key === d.k)) + n : n);
      break;
    }
    case 'unlock': actions.backup(); actions.unlockEarly(); return; // 會播開門動畫、收埋面板
    case 'flag': actions.backup(); actions.toggleFlag(d.id); break;
    case 'gotoGym': actions.backup(); actions.gotoGym(); return; // 可能會重新載入
    case 'go': actions.teleport(d.id); return;
    case 'towerGo': actions.tower(d.mode, 1); return; // 🗼
    case 'towerFloor': towerFloor = Math.max(1, Math.floor(Number($('admin-tower-floor')?.value) || 1)); actions.tower('medium', towerFloor); return;
    case 'night': actions.skipTime('night'); return;
    case 'day': actions.skipTime('day'); return;
    case 'pick':
      pick.name = d.name;
      if (query.trim()) { // 🔍 喺搜尋度揀：跳去 🐾 Pets 揀稀有度／大細
        query = '';
        cat = 'pets';
        scrollTop0 = true;
      }
      break;
    case 'group': group = d.v; break;
    case 'set': pick[d.k] = d.v; break;
    case 'size': pick.size = Number(d.v); break;
    case 'mut': pick.mutations = pick.mutations.includes(d.v) ? pick.mutations.filter((m) => m !== d.v) : [...pick.mutations, d.v]; break;
    case 'flip': pick.flipped = !pick.flipped; break;
    case 'give': actions.backup(); actions.givePet({ name: pick.name, rarity: pick.rarity, sizeMul: pick.size === 1 ? null : pick.size, mutation: joinMutations(pick.mutations), flipped: pick.flipped }); break;
    case 'unlockAll': actions.backup(); actions.unlockAll(); return; // 可能會重新載入
    case 'index': actions.backup(); actions.allIndex(); break;
    case 'max': actions.backup(); actions.maxStuff(); return; // 重新載入
    case 'rich': actions.backup(); actions.rich(); break;
    case 'event': actions.backup(); actions.event(d.id); return;
    case 'spxp': adminExtras.season?.addXp(Number(d.v)); toast(`⭐ +${d.v} Season XP`); break; // ❄️
    case 'sptier': adminExtras.season?.setTier(Number(d.v)); toast(`⭐ Season Pass: Tier ${d.v}`); break;
    case 'spreset': adminExtras.season?.reset(); confirm = null; toast('🧹 Season Pass reset'); break;
    case 'spopen': adminExtras.season?.open(); return;
    case 'xmasBiomes': actions.xmasBiomes?.(d.v === '1'); toast(d.v === '1' ? '❄️ Frostway OPEN' : '🔒 Frostway closed'); break; // 🐉 Issue #41
    case 'celestial': actions.celestial?.(d.v === '1'); toast(d.v === '1' ? '🌗 Godfall + Starfall OPEN (early, for testing)' : isCelestialDateOpen() ? '📅 Following the date: already open' : `🔒 Godfall + Starfall sealed until ${CELESTIAL_OPEN_DATE}`); break; // ⚔️🌠 Issue #38
    case 'tunnel': actions.tundraTunnel?.(d.v === '1'); toast(d.v === '1' ? '🧊 Secret ice tunnel OPEN' : '🧊 Secret ice tunnel closed'); break; // 🧊
    case 'tspawn': actions.tundraSpawn?.(d.name, Number(d.v) || 1); return;
    case 'trailWear': state.trails = [...new Set([...(state.trails || []), d.id])]; state.trail = d.id; save(); play('magic'); toast('🌈 Trail on!'); break;
    case 'trailOff': state.trail = null; save(); play('click'); toast('🌈 Trail off'); break;
    case 'trailLock': state.trails = (state.trails || []).filter((x) => x !== d.id); if (state.trail === d.id) state.trail = null; save(); toast('🔒 Trail locked'); break;
    case 'trailAll': state.trails = TRAILS.map((t) => t.id); save(); play('magic'); toast('🌈 Every trail unlocked!'); break;
    case 'hexforce': // 🎄 Issue #41：Hub 擴建強制開／閂（重新載入）
      try {
        if (d.v === '') localStorage.removeItem(HUB_EXPANSION_FORCE_KEY);
        else localStorage.setItem(HUB_EXPANSION_FORCE_KEY, d.v);
      } catch {
        // 存唔到就算
      }
      save();
      location.reload();
      return;
    case 'wforce': // 🎄 Winter Event 強制開／閂（重新載入）
      try {
        if (d.v === '') localStorage.removeItem(WINTER_FORCE_KEY);
        else localStorage.setItem(WINTER_FORCE_KEY, d.v);
      } catch {
        // 存唔到就算
      }
      location.reload();
      return;
    case 'bunker': // ❄️ Issue #33
      adminExtras.bunker?.admin(d.v);
      if (d.v === 'go') return;
      if (d.v === 'ice') toast('❄️ +1,000 Ice Balls');
      if (d.v === 'classes') toast('🎭 Every class unlocked!');
      if (d.v === 'jolly') toast(adminExtras.bunker?.jollyForced() ? '🚂 The Jolly Train is here now!' : '🚂 Jolly Train back to normal');
      break;
    case 'kdim': // 😈 Issue #38
      adminExtras.krampusDim?.admin(d.v);
      if (['go', 'lab', 'village', 'frostPortal', 'leave', 'dive', 'huntGo', 'huntNear', 'wildGo', 'vaultGo', 'tradeGo'].includes(d.v) || d.v.startsWith('wildBoss:')) return;
      if (d.v === 'tradeForce') toast('🛒 The Village Trade is open for 15 minutes! (Snowy Village market)');
      if (d.v === 'tradeStop') toast('🛒 The traders are packing up');
      if (d.v === 'tradeLoot') toast('⚡💾🍭 +2,000 · 🔮 +100 of every rune · 🌿 +10 Runes of the Wild');
      if (d.v === 'vaultPets') toast('🐉❄️🦣 Abyssal Icejaw + Glaciernorath + Grand Yule Mammoth (in your 🎒 backpack)');
      if (d.v === 'wildOre') toast('🔥 +20 Fire Summoner Ore');
      if (d.v === 'wildGear') toast('🏏 Candy Cane Bat + 🪏 Shovel!');
      if (d.v === 'wildHammer') toast('🔨 Plasma Hammer (in your 🎒 Gears)');
      if (d.v === 'huntGear') toast('📡 Signal Detector + 🪏 Shovel!');
      if (d.v === 'huntLoot') toast('⚡ +500 Cores • 💾 +500 Chips');
      if (d.v === 'huntBounty') toast('🎯 +10 Bounty Points');
      if (d.v === 'huntReset') toast('🔄 All bunkers reset (new places)');
      if (d.v === 'canes') toast('🍭 +1,000 Candy Canes');
      if (d.v === 'key') toast('🗝️ You have the Secret Christmas Key!');
      if (d.v === 'resetDive') toast('🔄 Dive progress reset (suit, net, key, Rud)');
      if (d.v === 'early') toast(adminExtras.krampusDim?.early() ? "😈 Krampus' Dimension portal unlocked!" : "🔒 Krampus' Dimension portal locked again");
      if (d.v === 'reset') toast("🔄 Krampus' Dimension progress reset");
      break;
    case 'rune': { // 🔮 Issue #38 Ice Forge
      const g = adminExtras.rune?.admin(d.v);
      if (d.v === 'go') return;
      toast({ sky: '🌌 The Rune Sky is here!', skyStop: '⏹️ Rune Sky stopped', runes: '🔮 +100 of every rune', drop: '✨ Runes are falling around you!', allGolems: '🗿 All 50 golems unlocked', sacGears: '🏏🧤 Frost Slap Bat, Rune Bonk Bat and Frost Fling Glove are in your 🎒', early: state.iceForgeEarly ? '🔓 The Ice Forge is open!' : '🔒 The Ice Forge is locked again' }[d.v] || (g ? `🗿 You got the ${g.name}!` : ''));
      break;
    }
    case 'wingsUpd': { // 🐉☄️ Issue #41 Wings + Trail 更新（src/wingsUpdate.js）
      const msg = adminExtras.wingsUpdate?.admin(d.v);
      if (msg === 'close') return;
      if (msg) toast(msg);
      break;
    }
    case 'ny': { // 🎆 Issue #41 New Year（src/newYearEvent.js）
      const msg = adminExtras.newYear?.admin(d.v);
      if (msg === 'close') return;
      if (msg) toast(msg);
      break;
    }
    case 'festive': { // 🌟 Issue #41
      adminExtras.festive?.admin(d.v);
      if (d.v === 'go') return;
      toast({ start: '🌟 The Festive Star sky is here!', stop: '⏹️ Festive Star stopped', early: state.festiveStarEarly ? '🔓 Festive Star unlocked early (every hour at :35)' : '🔒 Festive Star locked until 12-25', hit: '💫 Stars are falling on wild animals!', remover: '⭐ Star Remover is in your 🎒', ore: '✨ +200 Star Ore', drop: '✨ Star Ore is falling around you!', chest: '🎁 +5 Festive Chests in your 🎒', gears: '🪢🏮 Star Lasso + Starlight Lantern in your 🎒' }[d.v]);
      break;
    }
    case 'titan': { // 🏔️ Issue #38
      const got = adminExtras.titan?.admin(d.v);
      if (d.v === 'go') return;
      toast({ start: '🏔️ TITAN PEAKS started! Follow the arrow', smash: '💥 All the rocks are smashed!', stop: '⏹️ Titan Peaks stopped', give: got ? '🗿 Mountain Titan is in your 🎒 (put it in a Happy Machine first!)' : '' }[d.v]);
      break;
    }
    case 'aa': // 📢 Issue #31
      adminExtras.aa?.admin(d.v);
      if (['start', 'ny3', 'boss', 'starfall', 'collapse', 'mission', 'cutscene', 'titan'].includes(d.v)) return;
      toast({ skip60: '⏩ Admin Abuse +1 min', skip300: '⏩ Admin Abuse +5 min', stop: '⏹️ Admin Abuse stopped', reset: '🔄 Admin Abuse can play again' }[d.v]);
      break;
    case 'cine': adminExtras.cutscenes?.play(d.id); return; // 🎬（舊掣，留低俾其他地方用）
    case 'gplay': adminExtras.gallery?.play(d.id); return; // 🎬 Issue #39 Cutscenes 分頁
    case 'cineReset': adminExtras.cutscenes?.reset(); toast('🎬 All cutscenes marked as not seen'); break;
    case 'wparade': adminExtras.winter?.parade(); return;
    case 'wtrain': adminExtras.winter?.train(); return;
    case 'wcal': adminExtras.winter?.calendar(); return;
    case 'wcanes': adminExtras.winter?.canes(5000); break;
    case 'wpetals': adminExtras.winter?.petals(100); break;
    case 'wroyal': adminExtras.winter?.royal(5); break;
    case 'crazy': actions.crazy(); return;
    case 'train': actions.backup(); actions.train(); return;
    case 'reaper': actions.reaper(); return; // 🐉
    case 'biome': spawnBiome = Number(d.i); break;
    case 'srarity': spawnRarity = d.v; break;
    case 'spawn': actions.spawn(spawnBiome, spawnRarity); return;
    case 'restore': actions.restore(); return;
    case 'gear': {
      actions.backup();
      setGearCount(d.type, d.v === 'zero' ? 0 : gearCount(d.type) + Number(d.v));
      toast(`${gearInfo(d.type).emoji} ${gearInfo(d.type).name}: ${gearCount(d.type)}`);
      break;
    }
    case 'allShards': {
      actions.backup();
      for (const t of Object.keys(GEARS).filter(isShardGear)) addGear(t, 1);
      save();
      play('magic');
      toast('💎 +1 of every shard!');
      break;
    }
    case 'clearGears': {
      actions.backup();
      state.gears = [];
      syncShardCount();
      save();
      play('swoosh');
      toast('🗑️ All gears removed');
      break;
    }
    case 'boost': actions.backup(); giveBoost(d.id, Number(d.v)); toast(`⏱️ +${d.v} min boost`); break;
    case 'tower': actions.backup(); giveReward({ type: d.type }); break; // 🧙（giveReward 自己出 popup）
    case 'boostStop': actions.backup(); stopBoost(d.id); toast('⏹️ Boost stopped'); break;
    case 'boostAll': actions.backup(); for (const x of boostList()) giveBoost(x.id, 30); toast('⏱️ +30 min of every boost!'); break;
    case 'boostStopAll': actions.backup(); for (const x of boostList()) stopBoost(x.id); toast('⏹️ All boosts stopped'); break;
    // 🔫 武器
    case 'weaponGive': actions.backup(); giveWeapon(d.id); play('magic'); toast(`${WEAPONS[d.id]?.emoji || '🔫'} ${WEAPONS[d.id]?.name || d.id} is yours!`); break;
    case 'weaponAll': actions.backup(); weaponIds().forEach(giveWeapon); play('magic'); toast('🔫 You have every weapon!'); break;
    case 'weaponTake': actions.backup(); takeWeapons([d.id]); break;
    case 'weaponNone': actions.backup(); takeWeapons(weaponIds()); toast('✕ All weapons removed'); break;
    // 🥚 蛋
    case 'egg': actions.backup(); giveHalloweenEgg(d.name, Number(d.v)); play('coin'); toast(`🥚 +${d.v} ${d.name} egg${d.v === '1' ? '' : 's'}`); break;
    case 'eggAll': actions.backup(); for (const a of eggPets()) giveHalloweenEgg(a.name, 1); play('magic'); toast('🥚 +1 of every egg!'); break;
    case 'eggClear': actions.backup(); state.hwEggs = []; save(); play('swoosh'); toast('🗑️ All eggs removed'); break;
    // 🧰 工具
    case 'hammer': actions.backup(); state.hasHammer = !state.hasHammer; save(); renderHotbar(); play('click'); toast(state.hasHammer ? '🔨 You have the Hammer!' : '🔨 Hammer taken away'); break;
    case 'rod': {
      actions.backup();
      const now = Number.isInteger(state.rod) ? state.rod : 0;
      state.rod = d.v === 'max' ? FISHING_RODS.length - 1 : Math.max(0, Math.min(FISHING_RODS.length - 1, now + Number(d.v)));
      save();
      play('coin');
      toast(`🎣 ${FISHING_RODS[state.rod]?.name || 'Rod'}`);
      break;
    }
    case 'vacuum': actions.backup(); state.vacuumLevel = Number(d.v); save(); actions.reloadNoIntro(); return; // 換吸塵機樣要重新載入
    // 🐾 每隻寵物一隻（呢個分類）
    case 'everyPet': actions.backup(); giveEveryPet(GROUPS.find((g) => g[0] === group)[2]()); break;
    // 🎨 皮膚
    case 'skinGive': actions.backup(); ownSkin(d.kind, d.id); play('magic'); toast('🔓 Skin unlocked'); break;
    case 'skinWear': actions.backup(); ownSkin(d.kind, d.id); wearSkin(d.kind, d.id); play('magic'); toast('👕 Skin on!'); break;
    case 'skinLock': actions.backup(); lockSkin(d.kind, d.id); toast('🔒 Skin locked'); break;
    case 'skinAll': actions.backup(); (d.kind === 'ranger' ? RANGER_SKINS : PET_SKINS).forEach((s) => ownSkin(d.kind, s.id)); play('magic'); toast(`🎁 Every ${d.kind} skin unlocked!`); break;
    case 'skinReset-ranger': case 'skinReset-pet': {
      actions.backup();
      const kind = what.slice(10);
      (kind === 'ranger' ? RANGER_SKINS : PET_SKINS).forEach((s) => lockSkin(kind, s.id));
      toast(`🔒 All ${kind} skins locked`);
      break;
    }
    case 'bossSkin': {
      actions.backup();
      const bs = BOSS_SKINS.find((x) => x.id === d.id);
      state[bs.key] = !state[bs.key];
      if (!state[bs.key]) wearBossSkin(d.id, true); // 鎖返：着緊嗰啲 Boss 都除返
      save();
      play(state[bs.key] ? 'magic' : 'click');
      toast(`${bs.emoji} ${bs.name} ${state[bs.key] ? 'unlocked' : 'locked'}`);
      break;
    }
    case 'bossWear': {
      actions.backup();
      const bs = BOSS_SKINS.find((x) => x.id === d.id);
      if (bs && !state[bs.key]) state[bs.key] = true; // 未有就順手解鎖
      wearBossSkin(d.id);
      play('magic');
      toast(bs ? `🦹 Every Boss is wearing the ${bs.name}!` : '↩️ Every Boss is back to normal');
      break;
    }
  }
  rerender();
});

// ---------- 俾嘢小幫手 ----------
function stopBoost(id) {
  if (!state.boosts?.[id]) return;
  state.boosts = { ...state.boosts };
  delete state.boosts[id];
  save(); // 頭頂 chip 每半秒自己更新
}
function giveWeapon(id) {
  if (actions.giveWeapon) return actions.giveWeapon(id); // main.js 嘅 weapons.give（會更新快捷欄）
  if (!hasWeapon(id)) state.weapons = [...(state.weapons || []), id];
  save();
}
function takeWeapons(ids) {
  state.weapons = (state.weapons || []).filter((id) => !ids.includes(id));
  toolFlags.weapons = (toolFlags.weapons || []).filter((id) => !ids.includes(id)); // 戰鬥區入面：即刻喺快捷欄消失
  save();
  renderHotbar();
  play('swoosh');
}
function giveEveryPet(list) {
  for (const a of list) {
    const info = findAnimal(a.name) || a;
    state.pets.push({ name: info.name, biome: info.biome, kg: Math.max(0.1, Math.round(randomKg(info) * 10) / 10), rarity: info.rarity || pick.rarity, onPlot: false, ...(info.fuse ? { fuse: true } : {}) });
    if (!info.fuse && !state.indexFound.includes(info.name)) state.indexFound.push(info.name);
  }
  save();
  play('rescue');
  toast(`🎁 ${list.length} pets are in your backpack!`);
}
function ownSkin(kind, id) {
  const list = ownedList(kind);
  if (!list.includes(id)) list.push(id);
  save();
}
function wearSkin(kind, id) {
  if (kind === 'ranger') {
    state.rangerSkin = id;
    actions.wearRanger?.(RANGER_SKINS.find((s) => s.id === id));
  } else {
    state.petSkin = id;
    actions.refreshPets?.();
  }
  save();
}
function lockSkin(kind, id) {
  if (id === baseSkin(kind)) return;
  if (kind === 'ranger') state.ownedRanger = ownedList(kind).filter((x) => x !== id);
  else state.ownedPet = ownedList(kind).filter((x) => x !== id);
  if ((kind === 'ranger' ? state.rangerSkin : state.petSkin) === id) wearSkin(kind, baseSkin(kind)); // 着緊就換返基本款
  save();
}
// 所有生態區 Boss 換皮膚（id = 'normal' 除晒）；onlyOff = 淨係除咗着緊呢款嘅
function wearBossSkin(id, onlyOff = false) {
  const skins = (state.bossSkins ||= {});
  for (const b of actions.bosses?.() || []) {
    if (onlyOff) {
      if (skins[b.biome] !== id) continue;
      delete skins[b.biome];
      setBossSkinAll(b, 'normal');
      continue;
    }
    if (id === 'normal') delete skins[b.biome];
    else skins[b.biome] = id;
    setBossSkinAll(b, id);
  }
  save();
}

// 🔐 密碼表格：撳 UNLOCK 或者 Enter
$('panel-body').addEventListener('submit', (e) => {
  if (!e.target.matches?.('form[data-admin-gate]')) return;
  e.preventDefault();
  const input = $('admin-pass');
  if (checkPassword(input?.value || '')) {
    unlockAdmin();
    play('magic');
    const gate = e.target.closest('.admin-gate');
    gate?.classList.add('granted');
    $('admin-gate-msg').textContent = '✅ ACCESS GRANTED';
    setTimeout(rerender, 900); // 睇到「GRANTED」先開面板
    return;
  }

  play('wrong');
  const gate = e.target.closest('.admin-gate');
  gate.classList.remove('denied', 'shake');
  void gate.offsetWidth; // 重新播震動動畫
  gate.classList.add('denied', 'shake');
  $('admin-gate-msg').textContent = '⛔ ACCESS DENIED';
  input.value = '';
  input.focus();
});

let searchTimer = 0;
$('panel-body').addEventListener('input', (e) => {
  if (!isOpen()) return;
  // 🔍 頂部搜尋：等打完字（0.15 秒）先重畫，個格會保持 focus
  if (e.target.id === 'ap-search') {
    query = e.target.value;
    confirm = null;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      scrollTop0 = true;
      rerender();
    }, 150);
    return;
  }
  // 大細拉桿：拉嘅時候只更新數字同預覽（唔重畫，唔係會拉唔到）
  if (e.target.id === 'admin-size') {
    pick.size = Number(e.target.value);
    $('admin-size-num').textContent = `x${pick.size}`;
    $('admin-preview').textContent = previewText();
  }
  // 🐾 寵物搜尋：淨係收埋／顯示卡（唔重畫，打字唔會甩）
  if (e.target.id === 'admin-search') {
    search = e.target.value;
    const q = search.trim().toLowerCase();
    let n = 0;
    for (const card of document.querySelectorAll('#ap-petgrid .card-animal')) {
      const show = !q || card.dataset.pet.includes(q);
      card.hidden = !show;
      if (show) n++;
    }
    $('admin-count').textContent = `${n} pets`;
    $('admin-none').hidden = n > 0;
  }
  if (e.target.id?.startsWith('admin-num-')) e.target.classList.remove('bad');
});
// 喺數字格撳 Enter = 撳 Set；喺面板打字唔好觸發遊戲快捷鍵（例如 E、P、Q）
$('panel-body').addEventListener('keydown', (e) => {
  if (!isOpen() || e.target.tagName !== 'INPUT' || e.key === 'Escape') return;
  e.stopPropagation();
  if (e.key !== 'Enter') return;
  if (e.target.id.startsWith('admin-num-') || e.target.id === 'admin-tower-floor') e.target.nextElementSibling?.click();
  if (e.target.id === 'ap-search') {
    clearTimeout(searchTimer);
    query = e.target.value;
    rerender();
  }
});
