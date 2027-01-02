// 🏪 DRAGON PLAZA SHOPS（Issue #41，2027-01-02 小朋友：「there are shops in the dragon plaza you can restock like the pets shop,
//    mutation shop, gear shop, and the wishing shop. the wishing shop can wish you stuff that you get next week」）
//
// - 4 個攤位擺喺 DRAGON_PLAZA_STALLS（data/newYear.js），樣喺 plazaShopModels.js（唔郁嘅焊入 hubKit）
// - 🐾 Pet／🧬 Mutation／⚙️ Gear：每 RESTOCK_MINUTES 分鐘換貨（同一個時段大家一樣：seed = 店 + 時段），每樣有限量
//   「🔄 Restock now」用 ✨ Wish Stars 即刻換（淨係你自己：state.plaza.reroll）
// - 🌠 Wishing：而家許願（俾錢／✨），WISH_DAYS 日之後（真時間）先到：state.wishes；到咗 → 彈卡「A WISH CAME TRUE!」，或者返攤位領
// - ✨ GOLD event 期間：Pet Shop 買嘅寵物／願望有機會加 🌠 WISHING／🥇 GOLD（GOLD_SHOP_CHANCE）
// 數值：src/data/plazaShops.js；存檔：state.plaza = { slot, bought: { shop: { key: n } }, reroll: { shop: n } }、state.wishes = [...]
// main.js：const shops = createPlazaShops({...}); 每格 shops.update(dt, time)；shops.interaction(pos)
// 測試：game.plaza.open('pet'|'mutation'|'gear'|'wishing') / buy(shop, key, 'money'|'stars') / restock(shop) / wish(id) / skip(days) / deliver() / stock(shop) / go(shop)

import * as THREE from 'three';
import { state, save } from './state.js';
import { DRAGON_PLAZA_STALLS } from './data/newYear.js';
import {
  RESTOCK_MINUTES, RESTOCK_NOW_STARS, PET_SLOTS, PET_RARITY_WEIGHT, PET_SPECIAL_CHANCE, PET_SPECIAL, PET_MUT_CHANCE, PET_PRICE_SEC, PET_INCOME_SEC, PET_STARS, PET_MUT_PRICE,
  MUTATION_PACK, PACK_DROPS, MUTATION_SLOTS, MUTATION_STOCK, GEAR_SLOTS, GEAR_STOCK, WISH_DAYS, WISH_MAX, WISH_SLOTS, WISH_LIST, KEEPERS,
} from './data/plazaShops.js';
import { GOLD_SHOP_CHANCE } from './data/newYear.js';
import { buildStall, buildKeeper, STALL_THEMES } from './plazaShopModels.js';
import { createKit } from './hubKit.js';
import { addCollider } from './world.js';
import { ANIMALS, findAnimal, itemMoney, mutationInfo } from './data/animals.js';
import { rarityInfo } from './data/balance.js';
import { gearInfo, gearCount, addGear } from './data/gears.js';
import { BOOSTS } from './data/meteorShop.js';
import { RANGER_SKINS } from './skins.js';
import { giveNyReward, nyRewardText, givePet, incomeNow } from './newYearRewards.js';
import { petPic } from './animalPics.js';
import { gearPic } from './gearArt.js';
import { rangerSkinPic } from './skinPics.js';
import { extraPanels, panelKind } from './hud.js';
import { aaWeather } from './aaBoost.js';
import { short as fmt } from './format.js';

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${pad(Math.floor(Math.max(0, s) % 60))}`;
const SLOT_MS = RESTOCK_MINUTES * 60000;
const DAY = 86400000;
const SHOP_IDS = ['pet', 'mutation', 'gear', 'wishing'];
const TITLES = { pet: '🐾 Pet Shop', mutation: '🧬 Mutation Shop', gear: '⚙️ Gear Shop', wishing: '🌠 Wishing Shop' };

// ---------- 🎲 seed 隨機（同一個時段大家一樣）----------
function hashStr(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickW = (r, list, w = (x) => x.weight) => {
  const tot = list.reduce((s, x) => s + w(x), 0);
  let k = r() * tot;
  for (const x of list) if ((k -= w(x)) < 0) return x;
  return list[list.length - 1];
};
const pickManyW = (r, list, n) => {
  const pool = [...list];
  const out = [];
  while (out.length < n && pool.length) {
    const x = pickW(r, pool);
    pool.splice(pool.indexOf(x), 1);
    out.push(x);
  }
  return out;
};
const between = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));

// ---------- 存檔 ----------
const slotNow = (now = Date.now()) => Math.floor(now / SLOT_MS);
function ps() {
  state.plaza ??= {};
  const P = state.plaza;
  const slot = slotNow();
  if (P.slot !== slot) {
    P.slot = slot;
    P.bought = {};
    P.reroll = {};
  }
  P.bought ??= {};
  P.reroll ??= {};
  P.total ??= 0;
  return P;
}
const wishes = () => (state.wishes ??= []);
const boughtOf = (shop, key) => ps().bought[shop]?.[key] || 0;

// ---------- 💲 價錢 ----------
const moneyPrice = (it) => Math.max(it.money || 0, Math.round(incomeNow() * (it.incomeSec || 0)));
const roundNice = (n) => {
  if (n < 1000) return Math.round(n);
  const p = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
};

// ---------- 🛒 每間店今個時段嘅貨 ----------
let PET_POOL = null;
function petPool() {
  if (PET_POOL) return PET_POOL;
  const special = new Set(PET_SPECIAL);
  PET_POOL = ANIMALS.filter((a) => a.rarity && PET_RARITY_WEIGHT[a.rarity] && !special.has(a.name) && !a.fuse && !(a.biome >= 7 && a.biome <= 9));
  return PET_POOL;
}
const stockCache = new Map();
function stockOf(shop) {
  const P = ps();
  const key = `${shop}|${P.slot}|${P.reroll[shop] || 0}`;
  if (stockCache.has(key)) return stockCache.get(key);
  const r = rng(hashStr(`plaza2027|${key}`));
  let items = [];
  if (shop === 'pet') {
    const pool = petPool().filter((a) => !a.needsYeti || state.yetiFreed);
    const used = new Set();
    for (let i = 0; i < PET_SLOTS; i++) {
      let a = null;
      if (r() * 100 < PET_SPECIAL_CHANCE) a = findAnimal(PET_SPECIAL[Math.floor(r() * PET_SPECIAL.length)]);
      for (let tries = 0; (!a || used.has(a.name)) && tries < 20; tries++) {
        const rar = pickW(r, Object.keys(PET_RARITY_WEIGHT), (x) => PET_RARITY_WEIGHT[x]);
        const list = pool.filter((p) => p.rarity === rar);
        a = list.length ? list[Math.floor(r() * list.length)] : null;
      }
      if (!a) continue;
      used.add(a.name);
      const kg = +(a.kg[0] + r() * (a.kg[1] - a.kg[0])).toFixed(a.kg[1] < 10 ? 2 : 0);
      const muts = Object.entries(PET_MUT_CHANCE).filter(([, c]) => r() * 100 < c).map(([m]) => m).slice(0, 1);
      items.push({ key: `p${i}`, kind: 'pet', pet: a.name, rarity: a.rarity, kg, mut: muts[0] || null, qty: 1, special: PET_SPECIAL.includes(a.name) });
    }
  } else if (shop === 'mutation') {
    items.push({ key: 'pack', kind: 'pack', ...MUTATION_PACK, qty: MUTATION_PACK.qty });
    for (const s of pickManyW(r, MUTATION_STOCK, MUTATION_SLOTS)) items.push({ key: s.gear, kind: 'gear', ...s, qty: between(r, s.qty) });
  } else if (shop === 'gear') {
    for (const s of pickManyW(r, GEAR_STOCK, GEAR_SLOTS)) items.push({ key: s.id, kind: s.boost ? 'boost' : 'gear', ...s, qty: between(r, s.qty) });
  } else {
    for (const s of pickManyW(r, WISH_LIST, WISH_SLOTS)) items.push({ key: s.id, kind: 'wish', ...s, qty: 1 });
  }
  stockCache.clear(); // 淨係記最新嗰批
  stockCache.set(key, items);
  return items;
}
// 一件貨嘅價錢 { money, stars }
function priceOf(it) {
  if (it.kind === 'pet') {
    const val = itemMoney({ name: it.pet, biome: findAnimal(it.pet)?.biome ?? 0, rarity: it.rarity, kg: it.kg, mutation: it.mut });
    const money = roundNice(Math.max(1000, val * (PET_PRICE_SEC[it.rarity] || 600), incomeNow() * (PET_INCOME_SEC[it.rarity] || 300) * (it.mut ? PET_MUT_PRICE : 1)));
    const stars = Math.round((PET_STARS[it.rarity] || 30) * (it.special ? 1.5 : 1) * (it.mut ? PET_MUT_PRICE : 1));
    return { money, stars };
  }
  return { money: it.money === 0 && !it.incomeSec ? 0 : roundNice(moneyPrice(it)), stars: it.stars };
}
const left = (shop, it) => Math.max(0, it.qty - boughtOf(shop, it.key));
const isUniqueOwned = (it) => it.gear && gearInfo(it.gear).unique && gearCount(it.gear) >= 1;

// ---------- 🖼️ 圖 ----------
function itemPic(it) {
  if (it.kind === 'pet') return petPic(it.pet, { rarity: it.rarity });
  if (it.kind === 'pack') return `<div class="pz-pack">${gearPic('shard_wishing')}<b>?</b></div>`;
  if (it.gear) return gearPic(it.gear);
  if (it.kind === 'wish') return wishPic(it);
  return `<div class="pz-emoji">${it.emoji || '⚡'}</div>`;
}
function wishPic(it) {
  const r = it.rewards[0];
  if (r.pet) return petPic(r.pet);
  if (r.gear) return gearPic(r.gear);
  if (r.ranger) {
    const sk = RANGER_SKINS.find((s) => s.id === r.ranger);
    if (sk) return rangerSkinPic(sk);
  }
  return `<div class="pz-emoji">${it.emoji}</div>`;
}
function itemName(it) {
  if (it.kind === 'pet') return it.pet;
  if (it.kind === 'gear') return gearInfo(it.gear).name;
  return it.name;
}
function itemDesc(it) {
  if (it.kind === 'pet') {
    const val = itemMoney({ name: it.pet, biome: findAnimal(it.pet)?.biome ?? 0, rarity: it.rarity, kg: it.kg, mutation: it.mut });
    return `⚖️ ${fmt(it.kg)} kg · 💰 $${fmt(val)}/s`;
  }
  if (it.kind === 'gear') return gearInfo(it.gear).desc?.() || '';
  if (it.kind === 'boost') return `${BOOSTS.find((b) => b.id === it.boost)?.text?.replace(/<[^>]+>/g, '') || 'EVERY boost at once!'} (${it.minutes} min)`;
  return it.text || '';
}
function rarityColor(it) {
  if (it.kind === 'pet') return rarityInfo(it.rarity).color;
  if (it.gear) return gearInfo(it.gear).color || '#ffd54f';
  if (it.kind === 'pack') return '#ff5fd2';
  return '#ffd54f';
}

const CSS = `
#panel[data-kind^="plaza-"] .card.wide { width: min(980px, calc(100vw - 24px)); max-height: calc(100vh - 40px); max-height: calc(100dvh - 40px); color: #fff8e1; padding: 0 18px 18px;
  background: radial-gradient(120% 40% at 50% 0%, rgba(255,193,7,0.28) 0%, rgba(255,193,7,0) 70%), linear-gradient(170deg, #4a0d16 0%, #2a0810 55%, #14040a 100%);
  border: 3px solid rgba(255,213,79,0.6); box-shadow: 0 0 0 3px rgba(0,0,0,0.35), 0 0 40px rgba(255,160,0,0.22), 0 12px 0 rgba(0,0,0,0.25), 0 24px 60px rgba(0,0,0,0.55);
  scrollbar-color: rgba(255,213,79,0.35) transparent; animation: pz-in 0.3s cubic-bezier(.2,1.3,.4,1); }
@keyframes pz-in { from { transform: translateY(16px) scale(0.96); opacity: 0; } to { transform: none; opacity: 1; } }
#panel[data-kind^="plaza-"] #panel-title { background: linear-gradient(100deg, #b71c1c, #e65100 35%, #ffb300 55%, #b71c1c); background-size: 250% 100%; animation: pz-t 8s linear infinite; color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,0.4); border-bottom-color: #5d0a00; }
@keyframes pz-t { from { background-position: 0 0; } to { background-position: 250% 0; } }
#panel[data-kind^="plaza-"] #panel-close { background: linear-gradient(180deg, #ffca28, #ff8f00); box-shadow: 0 4px 0 #8a4b00; color: #3a0a00; }
#panel[data-kind^="plaza-"] button { margin: 0; font: inherit; cursor: pointer; }
.pz-head { display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: center; margin: 6px 0 12px; }
.pz-face { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; font-size: 34px; background: radial-gradient(circle at 35% 30%, #fff8e1, #ffc107 55%, #b71c1c); border: 3px solid #fff; box-shadow: 0 0 18px rgba(255,193,7,0.6); }
.pz-say b { display: block; font-size: 17px; color: #ffe082; letter-spacing: 0.5px; }
.pz-say span { font-size: 13px; color: #ffcc80; font-weight: 700; }
.pz-wallet { display: flex; flex-direction: column; gap: 6px; align-items: flex-end; }
.pz-chip { padding: 4px 12px; border-radius: 999px; font-weight: 900; white-space: nowrap; background: rgba(255,255,255,0.08); border: 2px solid rgba(255,213,79,0.55); }
.pz-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; padding: 8px 12px; border-radius: 14px; background: rgba(0,0,0,0.28); border: 1px solid rgba(255,213,79,0.25); margin-bottom: 12px; }
.pz-timer { font-weight: 900; font-size: 15px; color: #fff59d; }
.pz-timer b { font-variant-numeric: tabular-nums; color: #fff; background: rgba(0,0,0,0.35); padding: 2px 10px; border-radius: 999px; margin-left: 4px; }
#panel .pz-restock { padding: 6px 14px; border-radius: 999px; border: 2px solid #fff; font-weight: 900; color: #3a0a00; background: linear-gradient(180deg, #fff59d, #ffca28); box-shadow: 0 0 12px rgba(255,202,40,0.55); }
#panel .pz-restock.grey, #panel .pz-buy.grey { background: rgba(255,255,255,0.1) !important; color: #bcaaa4 !important; border-color: rgba(255,255,255,0.2) !important; box-shadow: none !important; cursor: default !important; }
.pz-gold { padding: 4px 12px; border-radius: 999px; font-weight: 900; color: #4a2a00; background: linear-gradient(90deg, #fff59d, #ffd600, #fffde7); box-shadow: 0 0 14px rgba(255,214,0,0.7); }
.pz-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(178px, 1fr)); gap: 12px; }
.pz-item { position: relative; border-radius: 16px; padding: 12px 10px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 5px;
  background: linear-gradient(170deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03)); border: 2px solid color-mix(in srgb, var(--rc) 70%, transparent);
  box-shadow: inset 0 0 18px color-mix(in srgb, var(--rc) 18%, transparent); animation: pz-pop 0.4s cubic-bezier(.2,1.5,.4,1) both; animation-delay: calc(var(--i) * 35ms); transition: transform 0.15s; }
.pz-item:hover { transform: translateY(-3px); }
@keyframes pz-pop { from { transform: translateY(12px) scale(0.88); opacity: 0; } to { transform: none; opacity: 1; } }
.pz-item .pic { width: 90px; height: 90px; display: grid; place-items: center; }
.pz-item .pic .pet-pic, .pz-item .pic .gear-pic, .pz-item .pic .skin-pic { width: 90px; height: 90px; margin: 0; }
.pz-emoji { font-size: 54px; line-height: 90px; filter: drop-shadow(0 4px 10px rgba(0,0,0,0.5)); }
.pz-pack { position: relative; }
.pz-pack b { position: absolute; right: 6px; bottom: 2px; font-size: 30px; color: #fff; text-shadow: 0 2px 0 #4a0030, 0 0 10px #ff5fd2; }
.pz-item .nm { font-weight: 900; font-size: 14.5px; line-height: 1.15; }
.pz-item .rar { font-size: 11px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; color: var(--rc); }
.pz-item .ds { font-size: 11.5px; color: #ffe0b2; line-height: 1.3; min-height: 2.6em; }
.pz-item .qty { z-index: 2; position: absolute; top: 8px; left: 8px; font-size: 11px; font-weight: 900; padding: 2px 8px; border-radius: 999px; background: rgba(0,0,0,0.45); border: 1px solid rgba(255,255,255,0.2); }
.pz-item .tag { z-index: 2; position: absolute; top: 8px; right: 8px; font-size: 10px; font-weight: 900; padding: 2px 7px; border-radius: 999px; background: #ff1744; color: #fff; }
.pz-item .muts { font-size: 12px; font-weight: 900; padding: 2px 8px; border-radius: 999px; background: rgba(0,0,0,0.35); }
.pz-item.sold { opacity: 0.5; filter: saturate(0.4); }
.pz-item.special { border-width: 3px; }
.pz-btns { display: flex; gap: 6px; margin-top: auto; flex-wrap: wrap; justify-content: center; }
#panel .pz-buy { padding: 6px 11px; border-radius: 999px; border: 2px solid #fff; font-weight: 900; font-size: 13px; color: #06301a; background: linear-gradient(180deg, #b9f6ca, #69f0ae); box-shadow: 0 0 10px rgba(105,240,174,0.45); }
#panel .pz-buy.st { color: #3a0a24; background: linear-gradient(180deg, #fff59d, #ffca28); box-shadow: 0 0 10px rgba(255,202,40,0.5); }
.pz-h { font-size: 13px; font-weight: 900; letter-spacing: 1px; color: #ffe9a8; margin: 16px 2px 8px; text-transform: uppercase; }
.pz-pop { text-align: center; font-weight: 900; font-size: 16px; color: #fff59d; min-height: 1.4em; margin: 4px 0 6px; text-shadow: 0 2px 0 #000; }
.pz-hint { text-align: center; color: #ffcc80; font-size: 12.5px; font-weight: 700; margin: 8px 0 2px; }
.pz-wishes { display: grid; gap: 8px; }
.pz-wish { display: grid; grid-template-columns: 56px 1fr auto; gap: 12px; align-items: center; padding: 8px 12px; border-radius: 14px; background: linear-gradient(170deg, rgba(209,179,255,0.16), rgba(255,255,255,0.03)); border: 2px solid rgba(209,179,255,0.4); }
.pz-wish .pic .pet-pic, .pz-wish .pic .gear-pic, .pz-wish .pic .skin-pic { width: 56px; height: 56px; margin: 0; }
.pz-wish .pic .pz-emoji { font-size: 34px; line-height: 56px; }
.pz-wish b { display: block; font-size: 14.5px; }
.pz-wish small { color: #e1bee7; font-weight: 700; }
.pz-wish .pb { height: 8px; margin-top: 5px; border-radius: 4px; background: rgba(0,0,0,0.4); overflow: hidden; }
.pz-wish .pb i { display: block; height: 100%; background: linear-gradient(90deg, #b388ff, #fff59d); }
.pz-wish.ready { border-color: #ffd54f; box-shadow: 0 0 16px rgba(255,213,79,0.55); }
.pz-wish .eta { font-weight: 900; color: #d1b3ff; font-variant-numeric: tabular-nums; }
#panel .pz-wish button { padding: 6px 14px; border-radius: 999px; border: 2px solid #fff; font-weight: 900; color: #3a0a00; background: linear-gradient(180deg, #fff59d, #ffca28); }
.pz-reel-wrap { margin: 10px auto 0; width: min(560px, 100%); overflow: hidden; border-radius: 16px; border: 3px solid #ffd54f; background: rgba(0,0,0,0.4); position: relative; height: 104px; }
.pz-reel-wrap::after { content: ''; position: absolute; left: 50%; top: 0; bottom: 0; width: 4px; margin-left: -2px; background: #fff59d; box-shadow: 0 0 12px #ffd600; }
.pz-reel { display: flex; gap: 8px; padding: 8px; animation: pz-spin 1.8s cubic-bezier(.15,.8,.25,1) forwards; }
.pz-reel > div { flex: 0 0 80px; height: 80px; }
.pz-reel .pet-pic { width: 80px; height: 80px; margin: 0; }
@keyframes pz-spin { from { transform: translateX(0); } to { transform: translateX(var(--to)); } }
#pz-wishcard { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgba(10,0,20,0.55); backdrop-filter: blur(3px); }
#pz-wishcard[hidden] { display: none; }
#pz-wishcard .box { width: min(440px, calc(100vw - 30px)); padding: 18px 20px; border-radius: 22px; text-align: center; color: #fff8e1; font: 700 14px/1.4 Fredoka, system-ui, sans-serif;
  background: radial-gradient(120% 60% at 50% 0%, rgba(209,179,255,0.45), rgba(209,179,255,0) 70%), linear-gradient(170deg, #2a1050, #12062a); border: 3px solid #d1b3ff; box-shadow: 0 0 40px rgba(179,136,255,0.6); animation: pz-in 0.4s cubic-bezier(.2,1.5,.4,1); }
#pz-wishcard h2 { margin: 0 0 6px; font-size: 24px; color: #fff59d; text-shadow: 0 2px 0 #000; }
#pz-wishcard .row { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin: 10px 0; }
#pz-wishcard .row .pet-pic, #pz-wishcard .row .skin-pic { width: 76px; height: 76px; margin: 0; }
#pz-wishcard .row .pz-emoji { font-size: 46px; line-height: 76px; }
#pz-wishcard button { margin-top: 8px; padding: 9px 22px; border-radius: 999px; border: 2px solid #fff; font: inherit; font-weight: 900; font-size: 16px; color: #3a0a00; background: linear-gradient(180deg, #fff59d, #ffca28); cursor: pointer; box-shadow: 0 0 16px rgba(255,213,79,0.7); }
@media (max-width: 600px) {
  .pz-head { grid-template-columns: auto 1fr; } .pz-wallet { grid-column: 1 / -1; flex-direction: row; justify-content: center; flex-wrap: wrap; }
  .pz-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .pz-item .pic, .pz-item .pic .pet-pic, .pz-item .pic .gear-pic, .pz-item .pic .skin-pic { width: 66px; height: 66px; } .pz-emoji { font-size: 40px; line-height: 66px; }
}
`;

const FACE = { pet: '👵', mutation: '🧪', gear: '🔧', wishing: '🌠' };

export function createPlazaShops(ctx) {
  const { scene, camera } = ctx;
  const play = (n) => ctx.play?.(n);
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);

  // ---------- 🏗️ 起 4 個攤位 + 店主 ----------
  const kit = createKit({ sectorOf: () => 'plazaShops' });
  const live = new THREE.Group();
  live.name = 'plazaShopsLive';
  scene.add(live);
  const stalls = {};
  for (const spot of DRAGON_PLAZA_STALLS) {
    const s = buildStall(kit, live, spot, spot.id);
    const keeper = buildKeeper(spot.id);
    const [kx, kz] = s.P(0, -0.35);
    keeper.group.position.set(kx, 0.26, kz);
    keeper.group.rotation.y = spot.rotY;
    live.add(keeper.group);
    const front = s.P(0, spot.d / 2 + 1.0);
    // 碰撞：攤位裏面（客企前面）
    for (const lx of [-1.1, 0, 1.1]) {
      const [x, z] = s.P(lx, -0.2);
      addCollider(x, z, 0.95);
    }
    stalls[spot.id] = { spot, s, keeper, front: { x: front[0], z: front[1] }, center: { x: spot.x, z: spot.z } };
  }
  kit.build(scene, { name: 'plazaShops' });

  // ---------- 面板 ----------
  let popText = '';
  let reel = null; // 🎲 Random Pack 轉盤（HTML）
  let openShop = null;
  const say = (shop) => {
    const lines = KEEPERS[shop].say;
    return lines[Math.floor(Date.now() / 9000) % lines.length];
  };
  const restockLeft = () => (SLOT_MS - (Date.now() % SLOT_MS)) / 1000;
  const goldOn = () => !!aaWeather.nygold;
  function header(shop) {
    const P = ps();
    return `<div class="pz-head"><div class="pz-face">${FACE[shop]}</div>
      <div class="pz-say"><b>${KEEPERS[shop].name}</b><span>"${say(shop)}"</span></div>
      <div class="pz-wallet"><span class="pz-chip">💰 $${fmt(state.money || 0)}</span><span class="pz-chip">✨ ${fmt(state.wishStars || 0)} Wish Stars</span></div></div>
      <div class="pz-bar"><span class="pz-timer">🔄 ${shop === 'wishing' ? 'New wishes' : 'Restock'} in <b id="pz-timer">${mmss(restockLeft())}</b></span>
      ${goldOn() ? `<span class="pz-gold">✨ GOLD EVENT: ${shop === 'pet' ? 'pets can become 🌠 WISHING / 🥇 GOLD!' : shop === 'wishing' ? 'golden wishes get a bonus!' : 'Wishing Master pays x2!'}</span>` : ''}
      <button class="pz-restock${(state.wishStars || 0) >= RESTOCK_NOW_STARS ? '' : ' grey'}" data-pz-restock="${shop}">🔄 Restock now · ✨ ${RESTOCK_NOW_STARS}</button></div>
      ${P.reroll[shop] ? `<p class="pz-hint">✨ You restocked this shop ${P.reroll[shop]}x (only for you). Everyone gets new stock at the timer.</p>` : ''}`;
  }
  function card(shop, it, i) {
    const pr = priceOf(it);
    const n = left(shop, it);
    const uniq = isUniqueOwned(it);
    const sold = n <= 0 || uniq;
    const canM = pr.money > 0 && (state.money || 0) >= pr.money;
    const canS = (state.wishStars || 0) >= pr.stars;
    const wishFull = it.kind === 'wish' && pendingWishes().length >= WISH_MAX;
    let btns;
    if (uniq) btns = '<span class="ds">✔ You have it (only 1 allowed)</span>';
    else if (sold) btns = `<span class="ds">${it.kind === 'wish' ? '🌠 Wished! Come back next restock' : '❌ SOLD OUT - restock soon!'}</span>`;
    else if (wishFull) btns = `<span class="ds">🌠 You have ${WISH_MAX} wishes waiting already!</span>`;
    else {
      btns = `${it.kind === 'wish' ? '<span class="rar" style="color:#d1b3ff">🌠 Make this wish with:</span>' : ''}<div class="pz-btns">${pr.money > 0 ? `<button class="pz-buy${canM ? '' : ' grey'}" data-pz-buy="${shop}|${it.key}|money">💰 $${fmt(pr.money)}</button>` : ''}<button class="pz-buy st${canS ? '' : ' grey'}" data-pz-buy="${shop}|${it.key}|stars">✨ ${fmt(pr.stars)}</button></div>`;
    }
    const mk = it.mut || (it.kind === 'wish' ? it.rewards.find((r) => r.mut)?.mut : null);
    const mut = mk ? `<span class="muts" style="color:${mutationInfo(mk).color}">${mutationInfo(mk).emoji} ${mutationInfo(mk).name} x${mutationInfo(mk).money}</span>` : '';
    const rar = it.kind === 'pet' ? it.rarity : it.gear ? gearInfo(it.gear).rarity : it.kind === 'wish' ? `Arrives in ${WISH_DAYS} days` : it.kind === 'pack' ? 'Mystery!' : 'Boost';
    const tag = it.special ? 'SPECIAL' : it.gear === 'shard_gold' || it.gear === 'shard_wishing' ? 'NEW' : it.kind === 'pack' ? 'RANDOM' : '';
    return `<div class="pz-item${sold ? ' sold' : ''}${it.special ? ' special' : ''}" style="--i:${i};--rc:${rarityColor(it)}">${it.kind === 'wish' ? '' : `<span class="qty">${sold ? 'SOLD OUT' : `${n} left`}</span>`}${tag ? `<span class="tag">${tag}</span>` : ''}
      <div class="pic">${itemPic(it)}</div><span class="nm">${itemName(it)}</span><span class="rar">${rar}</span>${mut}<span class="ds">${itemDesc(it)}</span>${btns}</div>`;
  }
  const pendingWishes = () => wishes().filter((w) => !w.claimed);
  function wishesHtml() {
    const list = pendingWishes().sort((a, b) => a.due - b.due);
    if (!list.length) return '<p class="pz-hint">No wishes yet! Make one above - it arrives next week. 🌠</p>';
    return `<div class="pz-wishes">${list.map((w) => {
      const ready = Date.now() >= w.due;
      const leftMs = Math.max(0, w.due - Date.now());
      const d = Math.floor(leftMs / DAY);
      const h = Math.floor((leftMs % DAY) / 3600000);
      const m = Math.floor((leftMs % 3600000) / 60000);
      const pct = Math.min(100, ((Date.now() - w.made) / (w.due - w.made)) * 100);
      return `<div class="pz-wish${ready ? ' ready' : ''}"><div class="pic">${wishPic(w)}</div><div><b>${w.emoji} ${w.name}${w.golden ? ' ✨' : ''}</b><small>${w.rewards.map(nyRewardText).join(' + ')}</small><div class="pb"><i style="width:${pct}%"></i></div></div>
        ${ready ? `<button data-pz-claim="${w.id}">🎁 Claim!</button>` : `<span class="eta">Arrives in ${d}d ${h}h${d ? '' : ` ${m}m`}</span>`}</div>`;
    }).join('')}</div>`;
  }
  function shopHtml(shop) {
    const items = stockOf(shop);
    const cards = items.map((it, i) => card(shop, it, i)).join('');
    let extra = '';
    if (shop === 'wishing') extra = `<div class="pz-h">🌠 Your wishes (${pendingWishes().length}/${WISH_MAX})</div>${wishesHtml()}
      <p class="pz-hint">A wish comes true <b>${WISH_DAYS} days</b> after you make it (real time). Wishes are cheaper than buying now - if you can wait! When it arrives you get a popup, or claim it here.</p>`;
    const hint = { pet: 'Every pet is different: kg, money and sometimes a 🎆 New Year mutation! 1 of each per restock.', mutation: 'Use a Shard from your 🎒 Gears: pick a pet and it gets the mutation. The 🎲 Random Pack is always here!', gear: 'Chests open from your hotbar. Boosts start right away.', wishing: '' }[shop];
    return `${header(shop)}${reel && openShop === shop ? reel : ''}<div class="pz-pop" id="pz-pop">${popText}</div>${hint ? `<p class="pz-hint">${hint}</p>` : ''}<div class="pz-grid">${cards}</div>${extra}`;
  }
  for (const id of SHOP_IDS) extraPanels[`plaza-${id}`] = [TITLES[id], () => shopHtml(id), 'E'];
  const kindOpen = () => (panelKind() || '').startsWith('plaza-') ? panelKind().slice(6) : null;
  function rerender() {
    const shop = kindOpen();
    if (!shop) return;
    const card0 = $('panel').querySelector('.card');
    const sy = card0?.scrollTop;
    $('panel-body').innerHTML = shopHtml(shop);
    if (card0) card0.scrollTop = sy;
  }
  function open(shop) {
    popText = '';
    reel = null;
    openShop = shop;
    if (kindOpen() !== shop) ctx.togglePanel?.(`plaza-${shop}`);
    else rerender();
  }

  // ---------- 💳 買 ----------
  function pay(pr, cur) {
    if (cur === 'money') {
      if (!(pr.money > 0) || (state.money || 0) < pr.money) return false;
      state.money -= pr.money;
      return true;
    }
    if ((state.wishStars || 0) < pr.stars) return false;
    state.wishStars -= pr.stars;
    return true;
  }
  function rollGold(chances) {
    return Object.entries(chances).filter(([, c]) => Math.random() * 100 < c).map(([m]) => m);
  }
  function buy(shop, key, cur = 'money') {
    const it = stockOf(shop).find((x) => x.key === key);
    if (!it) return { ok: false, text: 'Not in stock' };
    if (left(shop, it) <= 0 || isUniqueOwned(it)) return { ok: false, text: '❌ Sold out!' };
    if (it.kind === 'wish' && pendingWishes().length >= WISH_MAX) return { ok: false, text: `🌠 You already have ${WISH_MAX} wishes waiting!` };
    const pr = priceOf(it);
    if (!pay(pr, cur)) return { ok: false, text: cur === 'money' ? '💰 Not enough money yet!' : '✨ Not enough Wish Stars yet!' };
    const P = ps();
    (P.bought[shop] ??= {})[key] = boughtOf(shop, key) + 1;
    P.total = (P.total || 0) + 1;
    let text = '';
    let big = false;
    if (it.kind === 'pet') {
      const extra = goldOn() ? rollGold(GOLD_SHOP_CHANCE) : [];
      const muts = [it.mut, ...extra].filter(Boolean).join('+') || null;
      const pet = givePet(it.pet, { mut: muts, kg: it.kg, rarity: it.rarity });
      text = `${findAnimal(it.pet)?.emoji || '🐾'} ${pet.name} joined you!${extra.length ? ` ✨ GOLD EVENT BONUS: ${extra.map((m) => `${mutationInfo(m).emoji} ${mutationInfo(m).name}`).join(' + ')}!` : ''}`;
      big = extra.length > 0 || ['Mythic', 'Eternal'].includes(it.rarity);
    } else if (it.kind === 'pack') {
      const d = pickW(Math.random, PACK_DROPS);
      addGear(d.gear, 1);
      const g = gearInfo(d.gear);
      text = `🎲 Random Pack: ${g.emoji} ${g.name}!`;
      big = ['Mythic'].includes(g.rarity);
      reel = reelHtml(d.gear);
    } else if (it.kind === 'gear') {
      addGear(it.gear, 1);
      text = `+1 ${gearInfo(it.gear).emoji} ${gearInfo(it.gear).name} (in your 🎒 Gears)`;
    } else if (it.kind === 'boost') {
      text = giveNyReward({ boost: it.boost, minutes: it.minutes });
    } else if (it.kind === 'wish') {
      const now = Date.now();
      const w = { id: `w${now.toString(36)}${Math.floor(Math.random() * 1e4)}`, wish: it.key, name: it.name, emoji: it.emoji, rewards: it.rewards.map((r) => ({ ...r })), made: now, due: now + WISH_DAYS * DAY, golden: goldOn() };
      wishes().push(w);
      text = `🌠 Wish made: ${it.name}! It arrives in ${WISH_DAYS} days.${w.golden ? ' ✨ Golden wish - bonus when it arrives!' : ''}`;
      ctx.seasonEvent?.('wish');
    }
    ctx.seasonEvent?.('shopBuy');
    save();
    ctx.renderHotbar?.();
    play(big ? 'tierUp' : it.kind === 'wish' ? 'magic' : 'coin');
    if (big) ctx.announce?.(text);
    return { ok: true, text };
  }
  function reelHtml(result) {
    const pics = [];
    for (let i = 0; i < 24; i++) pics.push(i === 20 ? result : pickW(Math.random, PACK_DROPS).gear);
    const to = -(20 * 88 + 44 - 280); // 第 21 格嘅中間對住個針（闊 560 一半）
    return `<div class="pz-reel-wrap"><div class="pz-reel" style="--to:${to}px">${pics.map((g) => `<div>${gearPic(g)}</div>`).join('')}</div></div>`;
  }
  function restockNow(shop, free = false) {
    if (!free) {
      if ((state.wishStars || 0) < RESTOCK_NOW_STARS) return false;
      state.wishStars -= RESTOCK_NOW_STARS;
    }
    const P = ps();
    P.reroll[shop] = (P.reroll[shop] || 0) + 1;
    P.bought[shop] = {};
    save();
    return true;
  }

  // ---------- 🌠 願望到咗 ----------
  function claimWish(id) {
    const w = wishes().find((x) => x.id === id);
    if (!w || w.claimed || Date.now() < w.due) return null;
    w.claimed = true;
    const out = w.rewards.map((r) => {
      if (w.golden && r.pet) {
        const extra = rollGold(GOLD_SHOP_CHANCE);
        const muts = [...new Set([...(r.mut ? r.mut.split('+') : []), ...extra])].join('+');
        return giveNyReward({ ...r, mut: muts || r.mut, kg: r.kg || null });
      }
      if (w.golden && r.gear) return giveNyReward({ ...r, n: (r.n || 1) + 1 });
      return giveNyReward(r);
    });
    state.wishesDone = (state.wishesDone || 0) + 1;
    // 舊嘅（領咗）留最多 20 個
    const done = wishes().filter((x) => x.claimed);
    if (done.length > 20) state.wishes = wishes().filter((x) => !x.claimed || done.slice(-20).includes(x));
    save();
    ctx.renderHotbar?.();
    return out;
  }
  const wc = document.createElement('div');
  wc.id = 'pz-wishcard';
  wc.hidden = true;
  document.body.appendChild(wc);
  let cardWish = null;
  function showWishCard(w) {
    cardWish = w.id;
    wc.innerHTML = `<div class="box"><h2>🌠 A WISH CAME TRUE!</h2><div>You wished for <b>${w.emoji} ${w.name}</b> a week ago${w.golden ? ' (✨ golden wish!)' : ''}...</div>
      <div class="row">${w.rewards.map((r) => `<div>${wishPic({ rewards: [r], emoji: w.emoji })}</div>`).join('')}</div><div>${w.rewards.map(nyRewardText).join(' + ')}</div>
      <button data-pz-card="${w.id}">🎁 Open my wish!</button><div class="pz-pop" id="pz-card-pop"></div></div>`;
    wc.hidden = false;
    play('magic');
  }
  wc.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pz-card]');
    if (b) {
      const got = claimWish(b.dataset.pzCard);
      if (got) {
        play('tierUp');
        ctx.announce?.(`🌠 WISH CAME TRUE! ${got.join(' · ')}`);
      }
      wc.hidden = true;
      cardWish = null;
      rerender();
      return;
    }
    if (e.target === wc) wc.hidden = true; // 撳外面 = 等陣先（之後喺攤位領）
  });
  let wishT = 0;
  let snoozed = new Set();
  function checkWishes(nowMs) {
    if (nowMs < wishT) return;
    wishT = nowMs + 3000;
    if (!wc.hidden || ctx.isAway?.() || panelKind()) return;
    const due = pendingWishes().find((w) => Date.now() >= w.due && !snoozed.has(w.id));
    if (due) {
      snoozed.add(due.id); // 撳咗外面收埋：今次遊戲唔再自動彈（可以喺攤位領）
      showWishCard(due);
    }
  }

  $('panel-body')?.addEventListener('click', (e) => {
    const shop = kindOpen();
    if (!shop) return;
    const b = e.target.closest('[data-pz-buy]');
    if (b) {
      const [s, key, cur] = b.dataset.pzBuy.split('|');
      reel = null;
      const r = buy(s, key, cur);
      if (!r.ok) play('wrong');
      popText = r.text;
      rerender();
      if (r.ok && reel) setTimeout(() => { reel = null; }, 2500);
      return;
    }
    const rs = e.target.closest('[data-pz-restock]');
    if (rs) {
      if (restockNow(rs.dataset.pzRestock)) {
        play('magic');
        popText = `🔄 ${TITLES[shop]} restocked - just for you!`;
      } else {
        play('wrong');
        popText = `✨ You need ${RESTOCK_NOW_STARS} Wish Stars to restock now.`;
      }
      reel = null;
      rerender();
      return;
    }
    const c = e.target.closest('[data-pz-claim]');
    if (c) {
      const got = claimWish(c.dataset.pzClaim);
      if (got) {
        play('tierUp');
        popText = `🌠 ${got.join(' · ')}`;
        ctx.announce?.(`🌠 WISH CAME TRUE! ${got.join(' · ')}`);
      }
      rerender();
    }
  });

  // ---------- 每格 ----------
  const nameTags = [];
  for (const id of SHOP_IDS) {
    const S = stalls[id];
    if (!S) continue;
    const tag = nameTagSprite(`${FACE[id]} ${KEEPERS[id].name}`, STALL_THEMES[id].col);
    tag.position.set(S.keeper.group.position.x, 2.45, S.keeper.group.position.z);
    live.add(tag);
    nameTags.push(tag);
  }
  let lastSlot = slotNow();
  let timerT = 0;
  function update(dt, time) {
    const cp = camera.position;
    const away = ctx.isAway?.();
    const near = Math.hypot(cp.x - 23, cp.z - 28) < 110 && !away;
    live.visible = !away;
    if (near) {
      for (const id of SHOP_IDS) {
        const S = stalls[id];
        if (!S) continue;
        S.s.anim(time);
        const kp = S.keeper.group.position;
        const d = Math.hypot(cp.x - kp.x, cp.z - kp.z);
        const yawTo = Math.atan2(cp.x - kp.x, cp.z - kp.z) - S.spot.rotY;
        const ly = Math.atan2(Math.sin(yawTo), Math.cos(yawTo));
        S.keeper.animate(time, { near: d < 6, lookYaw: d < 14 ? ly : 0, dt });
      }
    }
    const nowMs = performance.now();
    if (nowMs > timerT) {
      timerT = nowMs + 500;
      const el = $('pz-timer');
      if (el && kindOpen()) el.textContent = mmss(restockLeft());
      const sl = slotNow();
      if (sl !== lastSlot) {
        lastSlot = sl;
        if (kindOpen()) {
          popText = '🔄 NEW STOCK just arrived!';
          rerender();
          play('ding');
        }
      }
    }
    checkWishes(nowMs);
  }

  // ---------- E ----------
  function interaction(pos) {
    for (const id of SHOP_IDS) {
      const S = stalls[id];
      if (!S) continue;
      if (Math.hypot(pos.x - S.front.x, pos.z - S.front.z) > 2.6 && Math.hypot(pos.x - S.center.x, pos.z - S.center.z) > 3.0) continue;
      const ready = id === 'wishing' ? pendingWishes().filter((w) => Date.now() >= w.due).length : 0;
      return { prompt: `<kbd>E</kbd> ${TITLES[id]} (${KEEPERS[id].name}) · 🔄 ${mmss(restockLeft())}${ready ? ` · 🎁 ${ready} wish${ready > 1 ? 'es' : ''} ready!` : ''}`, action: () => open(id) };
    }
    return null;
  }

  const api = {
    open,
    interaction,
    update,
    stock: (shop) => stockOf(shop).map((it) => ({ key: it.key, name: itemName(it), left: left(shop, it), ...priceOf(it), mut: it.mut || null })),
    buy: (shop, key, cur) => {
      const r = buy(shop, key, cur);
      rerender();
      return r;
    },
    restock: (shop, free = true) => (restockNow(shop, free), rerender(), stockOf(shop).map((x) => x.key)),
    wish: (id) => {
      const it = stockOf('wishing').find((x) => x.key === id) || stockOf('wishing')[0];
      return buy('wishing', it.key, 'stars');
    },
    wishes: () => wishes().map((w) => ({ id: w.id, name: w.name, due: new Date(w.due).toISOString(), claimed: !!w.claimed, golden: !!w.golden })),
    skip(days = 7) { // 🧪 快轉：所有未到嘅願望早 N 日
      for (const w of pendingWishes()) {
        w.due -= days * DAY;
        w.made -= days * DAY;
      }
      snoozed = new Set();
      wishT = 0;
      save();
      rerender();
      return api.wishes();
    },
    deliver: () => { // 🧪 即刻彈第一個到咗嘅願望卡
      const w = pendingWishes().find((x) => Date.now() >= x.due);
      if (w) showWishCard(w);
      return !!w;
    },
    claimAllWishes: () => pendingWishes().filter((w) => Date.now() >= w.due).map((w) => claimWish(w.id)),
    get stalls() { return stalls; },
    go: (shop) => ctx.travel?.(stalls[shop].front.x, stalls[shop].front.z, stalls[shop].spot.rotY + Math.PI),
    slot: () => ({ slot: slotNow(), restockIn: Math.round(restockLeft()) }),
  };
  return api;
}

function nameTagSprite(text, color) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(40,8,16,0.82)';
  g.beginPath();
  g.roundRect(8, 10, 496, 76, 38);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.stroke();
  g.font = '800 42px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff8e1';
  g.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(2.1, 0.4, 1);
  return s;
}
