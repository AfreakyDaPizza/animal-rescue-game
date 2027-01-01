// 🛒 Village Trade 邏輯（Issue #41）：幾時開、每個鐘嘅貨、錢、買嘢（冇 THREE、冇 DOM）
// 數字全部喺 src/data/villageTrade.js。
//
// tradeWindow(now) → { start, end, open, next, forced }（真實時間，每個鐘 :05–:20；控制面板 forceTrade() 即刻開 15 分鐘）
// tradeStock(win) → { key, golems: [offer], pets: [offer], mystery: [offer], wild: offer, tools: [offer] }
//   offer = { id, kind, name, emoji, desc, cost, limit, left, … }
// canPay(cost) / pay(cost) / buyOffer(offer) → { ok, msg, big, sub }
// tradeSave() → state.krampusDim.trade = { hour, bought: { offerId: n }, total } + detectorLv / shovelLv

import { state, save } from '../../state.js';
import { rng } from '../kit.js';
import { findAnimal, randomKg } from '../../data/animals.js';
import { INDEX_NEW_SPECIES_REWARD, rarityInfo } from '../../data/balance.js';
import { addGear, gearInfo } from '../../data/gears.js';
import { RUNES, RUNE_IDS, runeInfo, golemInfo } from '../../data/runeForge.js';
import { addGolem, golemSave, makeGolemWild, isWildGolem } from '../../runeGolems.js';
import { runeSave } from '../../runeSky.js';
import {
  TRADE_START_MINUTE, TRADE_MINUTES, TRADE_WALK_SECONDS, WILD_RUNE, WILD_BUFF_WILD, WILD_BUFF_MAIN,
  TRADE_GOLEM_SHAPES, TRADE_GOLEMS, GOLEM_OFFERS_PER_HOUR, GOLEM_LIMIT, WILD_RUNE_PRICE, WILD_RUNE_LIMIT,
  WARDEN_DETECTORS, WARDEN_SHOVELS, PET_OFFERS_PER_HOUR, PET_LIMIT, PET_POOL, PET_PRICES,
  MYSTERY_OFFERS, MYSTERY_SACK, MYSTERY_SHARDS,
} from '../../data/villageTrade.js';

const HOUR = 3600e3;
const MIN = 60e3;

// ---------- 存檔 ----------
export function tradeSave() {
  if (!state.krampusDim || typeof state.krampusDim !== 'object') state.krampusDim = {};
  const d = state.krampusDim;
  if (!d.trade || typeof d.trade !== 'object') d.trade = {};
  d.trade.hour ??= '';
  if (!d.trade.bought || typeof d.trade.bought !== 'object') d.trade.bought = {};
  d.trade.total ??= 0; // 總共買咗幾多次
  d.trade.met ??= {}; // 同邊個商人傾過偈
  d.detectorLv ??= 0; // 🛡️ Warden：📡 偵測器等級（data/villageTrade.js WARDEN_DETECTORS）
  d.shovelLv ??= 0; // 🛡️ Warden：🪏 鏟等級（WARDEN_SHOVELS）
  return d;
}

// ---------- ⏰ 幾時開 ----------
let forced = null; // { start, end }：控制面板／測試
export function forceTrade(minutes = TRADE_MINUTES) {
  const now = Date.now();
  forced = { start: now, end: now + minutes * MIN };
}
export function stopTrade() {
  const now = Date.now();
  if (forced && !forced.stop && now < forced.end) forced.end = now;
  else {
    const w = tradeWindow(now);
    if (w.open) forced = { start: now - TRADE_MINUTES * MIN, end: now, until: w.end, stop: true }; // 正常開緊：今次早啲收（試走路動畫）
  }
}
export const isForced = () => !!forced && !forced.stop && Date.now() < forced.end;
export function tradeWindow(now = Date.now()) {
  const d = new Date(now);
  const s = new Date(d);
  s.setMinutes(TRADE_START_MINUTE, 0, 0);
  let start = s.getTime();
  if (now < start) start -= HOUR; // 未到今個鐘 :05 → 上一個鐘嗰次（可能啱啱走緊）
  let win = { start, end: start + TRADE_MINUTES * MIN, forced: false };
  if (forced) {
    if (forced.stop) {
      if (now < forced.until) win = { start: forced.start, end: forced.end, forced: true };
      else forced = null;
    } else if (now < forced.end + TRADE_WALK_SECONDS * 1000 + 500) win = { start: forced.start, end: forced.end, forced: true };
  }
  const open = now >= win.start && now < win.end;
  let next = win.start;
  if (now >= win.start) next = (open ? win.start : s.getTime() + (now >= s.getTime() ? HOUR : 0));
  return { ...win, open, next };
}
// 每個鐘一個 key（貨 + 限購）
export const tradeKey = (win) => {
  const d = new Date(win.start);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}-${d.getHours()}`;
};
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

// ---------- 💰 錢 ----------
export const CURRENCY = {
  cores: { emoji: '⚡', name: 'Cores' },
  chips: { emoji: '💾', name: 'Chips' },
  canes: { emoji: '🍭', name: 'Candy Canes' },
  ...Object.fromEntries(RUNES.map((r) => [r.id, { emoji: r.emoji, name: r.name }])),
  wild: { emoji: WILD_RUNE.emoji, name: WILD_RUNE.name },
};
export function have(k) {
  if (k === 'cores' || k === 'chips') return Number(state.krampusDim?.[k]) || 0;
  if (k === 'canes') return Number(state.candyCanes) || 0;
  return Number(state.runes?.[k]) || 0;
}
function add(k, n) {
  if (k === 'cores' || k === 'chips') state.krampusDim[k] = (Number(state.krampusDim[k]) || 0) + n;
  else if (k === 'canes') state.candyCanes = (Number(state.candyCanes) || 0) + n;
  else {
    runeSave();
    state.runes[k] = (Number(state.runes[k]) || 0) + n;
  }
}
export const canPay = (cost) => Object.entries(cost || {}).every(([k, v]) => have(k) >= v);
export function pay(cost) {
  if (!canPay(cost)) return false;
  for (const [k, v] of Object.entries(cost)) add(k, -v);
  return true;
}
export const costList = (cost) => Object.entries(cost || {}).map(([k, v]) => ({ k, v, emoji: CURRENCY[k]?.emoji || '❓', ok: have(k) >= v }));

// ---------- 📦 每個鐘嘅貨 ----------
const RUNE_WEIGHT = { wood: 5, copper: 4, iron: 3, clay: 2, icy: 1 }; // 新 Golem：邊種顏色常見啲
function pickWeighted(r, list, w) {
  const total = list.reduce((n, x) => n + w(x), 0);
  let roll = r() * total;
  return list.find((x) => (roll -= w(x)) < 0) || list[list.length - 1];
}
export function tradeStock(win = tradeWindow()) {
  const d = tradeSave();
  const key = tradeKey(win);
  if (d.trade.hour !== key) {
    d.trade.hour = key; // 新嘅一個鐘：限購由頭計
    d.trade.bought = {};
  }
  const r = rng(hash(`trade-${key}`));
  const left = (id, limit) => Math.max(0, limit - (d.trade.bought[id] || 0));
  // 🗿 新 Golem：唔同樣
  const shapes = [...TRADE_GOLEM_SHAPES];
  const golems = [];
  for (let i = 0; i < GOLEM_OFFERS_PER_HOUR && shapes.length; i++) {
    const s = shapes.splice(Math.floor(r() * shapes.length), 1)[0];
    const m = pickWeighted(r, s.variants, (v) => RUNE_WEIGHT[v] || 1);
    const g = TRADE_GOLEMS.find((x) => x.id === `trade-${s.id}-${m}`);
    golems.push({ id: `g:${g.id}`, kind: 'golem', golem: g.id, name: g.name, emoji: s.emoji, desc: s.desc, cost: g.cost, limit: GOLEM_LIMIT, left: left(`g:${g.id}`, GOLEM_LIMIT), boost: g.boost, pct: g.pct, material: m });
  }
  const wild = { id: 'wildRune', kind: 'wildRune', name: WILD_RUNE.name, emoji: WILD_RUNE.emoji, cost: WILD_RUNE_PRICE, limit: WILD_RUNE_LIMIT, left: left('wildRune', WILD_RUNE_LIMIT),
    desc: 'Give it to any golem (in the 🌿 Make WILD tab) to make it BIGGER, mossy and much stronger!' };
  // 🛡️ 工具（永久，冇限購；買咗就下一級）
  const det = WARDEN_DETECTORS[(d.detectorLv | 0) + 1];
  const sho = WARDEN_SHOVELS[(d.shovelLv | 0) + 1];
  const tools = [
    det ? { id: `det${det.lv}`, kind: 'detector', lv: det.lv, name: det.name, emoji: det.emoji, desc: det.desc, cost: det.cost, limit: 1, left: 1 }
      : { id: 'detMax', kind: 'detector', max: true, name: WARDEN_DETECTORS[WARDEN_DETECTORS.length - 1].name, emoji: '👁️', desc: 'You have the best detector!', cost: null, limit: 0, left: 0 },
    sho ? { id: `sho${sho.lv}`, kind: 'shovel', lv: sho.lv, name: sho.name, emoji: sho.emoji, desc: sho.desc, cost: sho.cost, limit: 1, left: 1 }
      : { id: 'shoMax', kind: 'shovel', max: true, name: WARDEN_SHOVELS[WARDEN_SHOVELS.length - 1].name, emoji: '⛏️', desc: 'You have the best shovel!', cost: null, limit: 0, left: 0 },
  ];
  // 🐾 寵物
  const pool = PET_POOL.filter((p) => findAnimal(p.name));
  const pets = [];
  for (let i = 0; i < PET_OFFERS_PER_HOUR && pool.length; i++) {
    const p = pickWeighted(r, pool, (x) => x.weight);
    pool.splice(pool.indexOf(p), 1);
    const a = findAnimal(p.name);
    const rar = a.rarity || 'Common';
    pets.push({ id: `p:${p.name}`, kind: 'pet', pet: p.name, name: p.name, rarity: rar, emoji: a.emoji || '🐾', cost: PET_PRICES[rar] || PET_PRICES.Common, limit: PET_LIMIT, left: left(`p:${p.name}`, PET_LIMIT),
      desc: `${rar} pet! It goes in your 🎒 backpack (put it in a Happy Machine at the Hub first).` });
  }
  // 🎁 神秘
  const mystery = MYSTERY_OFFERS.map((o) => ({ ...o, id: `m:${o.id}`, kind: 'mystery', mid: o.id, left: left(`m:${o.id}`, o.limit) }));
  return { key, golems, wild, tools, pets, mystery };
}

// ---------- 🛒 買 ----------
const randInt = ([lo, hi]) => lo + Math.floor(Math.random() * (hi - lo + 1));
function givePet(name) {
  const a = findAnimal(name);
  const kg = Math.max(0.1, randomKg(a));
  state.pets ??= [];
  state.pets.push({ name, biome: a.biome, kg, rarity: a.rarity || 'Common', onPlot: false }); // ⚙️ state.js 會標 needsMachine
  state.indexFound ??= [];
  let reward = 0;
  if (!state.indexFound.includes(name)) {
    state.indexFound.push(name);
    reward = INDEX_NEW_SPECIES_REWARD[a.biome] || 0;
    state.money = (state.money || 0) + reward;
  }
  return { kg, reward };
}
function randomRunes(n) {
  const got = {};
  const total = RUNES.reduce((s, x) => s + x.weight, 0);
  for (let i = 0; i < n; i++) {
    let roll = Math.random() * total;
    const id = (RUNES.find((x) => (roll -= x.weight) < 0) || RUNES[0]).id;
    got[id] = (got[id] || 0) + 1;
    add(id, 1);
  }
  return Object.entries(got).map(([k, v]) => `${runeInfo(k).emoji}×${v}`).join(' ');
}
function openMystery(mid) {
  if (mid === 'sack') {
    const total = MYSTERY_SACK.reduce((s, x) => s + x.chance, 0);
    let roll = Math.random() * total;
    const it = MYSTERY_SACK.find((x) => (roll -= x.chance) < 0) || MYSTERY_SACK[0];
    const n = randInt(it.n);
    if (it.kind === 'runes') return { msg: `🔮 ${n} runes: ${randomRunes(n)}` };
    add(it.kind, n);
    return { msg: `${CURRENCY[it.kind].emoji} +${n.toLocaleString()} ${CURRENCY[it.kind].name}!`, big: it.kind === 'wild' };
  }
  if (mid === 'runes') {
    const txt = randomRunes(12);
    const wild = Math.random() < 0.2;
    if (wild) add('wild', 1);
    return { msg: `🔮 ${txt}${wild ? ` + ${WILD_RUNE.emoji} ${WILD_RUNE.name}!` : ''}`, big: wild };
  }
  const total = MYSTERY_SHARDS.reduce((s, x) => s + x.chance, 0);
  let roll = Math.random() * total;
  const sh = MYSTERY_SHARDS.find((x) => (roll -= x.chance) < 0) || MYSTERY_SHARDS[0];
  addGear(sh.gear, 1);
  const gi = gearInfo(sh.gear);
  return { msg: `${gi.emoji || '💎'} ${gi.name || sh.name}! (in your 🎒 Gears)`, big: sh.gear === 'astralReroll' };
}

// 買一樣（offer 嚟自 tradeStock）→ { ok, msg, big }
export function buyOffer(offer, { gunnerMet = true } = {}) {
  const d = tradeSave();
  if (!offer || offer.max) return { ok: false, msg: 'Sold out!' };
  if (offer.left <= 0) return { ok: false, msg: '⏳ Sold out this hour! New stock next hour.' };
  if ((offer.kind === 'detector' || offer.kind === 'shovel') && !gunnerMet) return { ok: false, msg: '💥 Talk to Gunner first to get your detector and shovel!' };
  if (!pay(offer.cost)) return { ok: false, msg: `Not enough! You need ${costList(offer.cost).filter((c) => !c.ok).map((c) => `${c.emoji} ${c.v - have(c.k)} more`).join(', ')}` };
  d.trade.bought[offer.id] = (d.trade.bought[offer.id] || 0) + 1;
  d.trade.total++;
  let res;
  if (offer.kind === 'golem') {
    const r = addGolem(offer.golem);
    const g = golemInfo(offer.golem);
    res = { msg: `🗿 ${g.name}${r?.dupe ? ' (another one!)' : ' joined you!'}`, big: true, title: '🗿 NEW GOLEM!' };
  } else if (offer.kind === 'wildRune') {
    add('wild', 1);
    res = { msg: `${WILD_RUNE.emoji} +1 ${WILD_RUNE.name}!`, title: '🌿 RUNE OF THE WILD!' };
  } else if (offer.kind === 'detector') {
    d.detectorLv = offer.lv;
    res = { msg: `📡 ${offer.name}! Use it in the Bunker Grounds.`, big: true, title: '📡 DETECTOR UPGRADED!' };
  } else if (offer.kind === 'shovel') {
    d.shovelLv = offer.lv;
    res = { msg: `🪏 ${offer.name}! Digs in ${WARDEN_SHOVELS[offer.lv].digs} hits.`, big: true, title: '🪏 SHOVEL UPGRADED!' };
  } else if (offer.kind === 'pet') {
    const r = givePet(offer.pet);
    res = { msg: `🐾 ${offer.pet} (${r.kg} kg) is in your 🎒 backpack!${r.reward ? ` 📖 NEW! +$${r.reward.toLocaleString()}` : ''}`, big: rarityRank(offer.rarity) >= 3, title: '🐾 NEW PET!' };
  } else if (offer.kind === 'mystery') {
    res = { ...openMystery(offer.mid), title: `${offer.emoji} ${offer.name.toUpperCase()}!` };
  }
  offer.left--;
  save();
  return { ok: true, ...res };
}
const rarityRank = (r) => ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Eternal', 'Divine'].indexOf(r);

// 🌿 變 Wild：WILD_BUFF_WILD 粒 🌿 + WILD_BUFF_MAIN 粒佢自己個主符文
export const wildBuffCost = (id) => {
  const g = golemInfo(id);
  return g ? { wild: WILD_BUFF_WILD, [g.material]: WILD_BUFF_MAIN } : null;
};
export function buffGolem(id) {
  if (!golemSave().owned[id]) return { ok: false, msg: "You don't have that golem!" };
  if (isWildGolem(id)) return { ok: false, msg: 'It is already WILD! 🌿' };
  const cost = wildBuffCost(id);
  if (!pay(cost)) return { ok: false, msg: `Not enough! You need ${costList(cost).filter((c) => !c.ok).map((c) => `${c.emoji} ${c.v - have(c.k)} more`).join(', ')}` };
  makeGolemWild(id);
  tradeSave().trade.total++;
  save();
  return { ok: true, msg: `🌿 Your ${golemInfo(id).name} is now WILD! Bigger, mossy and stronger!`, big: true, title: '🌿 WILD GOLEM!' };
}
export { rarityInfo, RUNE_IDS };
