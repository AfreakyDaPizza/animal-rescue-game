// 🧧 Dragon Shop + 新年獎品工具（🐉 Fly Event、📢 Admin Abuse、Dragon Shop 面板共用）
// 存檔欄位（舊存檔冇 = 預設）：state.dragonTokens（🧧）、state.dragonTokensTotal、state.nyCharms = { fireworks, y2027, dragon }、state.nyBoosts（boosts.js）
import { state } from './state.js';
import { BIOMES, BAG_MAX, NY_EGG_ODDS, DRAGON_SHOP, MUTATIONS, rarityOf } from './data/balance.js';
import { FESTIVAL_POOL } from './data/pets.js';
import { rollRarity, rollEggKg } from './eggs.js';
import { addShopBoost, boostMult } from './boosts.js';

export const NY_MUTS = MUTATIONS.filter((m) => m.special).map((m) => m.id); // ['fireworks', 'y2027', 'dragon']

export function ensureNy() {
  state.dragonTokens ??= 0;
  state.dragonTokensTotal ??= 0;
  state.nyCharms ??= {};
  for (const id of NY_MUTS) state.nyCharms[id] ??= 0;
  state.flyStats ??= { flights: 0, laps: 0, rings: 0, best: 0 };
}

// 你開咗最高嗰區（節日寵物嘅錢跟佢）
export function topBiomeId() {
  let id = 'forest';
  for (const b of BIOMES) if (b.open && (state.jumpPower || 0) >= b.needJump) id = b.id;
  return id;
}
// 🏮 節日蛋：kind = lucky | dragon | divine
export function festivalEgg(kind = 'lucky') {
  const rarity = rollRarity(NY_EGG_ODDS[kind] || NY_EGG_ODDS.lucky);
  const biome = topBiomeId();
  return { kind: 'egg', rarity, biome, pool: FESTIVAL_POOL, ...rollEggKg(rarity, biome) };
}
// 放入 🎒 背包；回傳隻蛋（背包滿 = null）
export function giveFestivalEgg(kind) {
  if (!Array.isArray(state.bag)) state.bag = [];
  if (state.bag.length >= BAG_MAX) return null;
  const egg = festivalEgg(kind);
  state.bag.push(egg);
  return egg;
}
export function addTokens(n) {
  ensureNy();
  const got = Math.round(n * boostMult('tokens'));
  state.dragonTokens += got;
  state.dragonTokensTotal += got;
  return got;
}
export function giveCharm(mut = null) {
  ensureNy();
  const id = mut || NY_MUTS[Math.floor(Math.random() * NY_MUTS.length)];
  state.nyCharms[id] = (state.nyCharms[id] || 0) + 1;
  return id;
}
// 🧧 買嘢：回傳 { ok, msg, item?, color? }
export function buyShopItem(id) {
  ensureNy();
  const it = DRAGON_SHOP.find((x) => x.id === id);
  if (!it) return { ok: false, msg: '❌ ?' };
  if (state.dragonTokens < it.cost) return { ok: false, msg: `🧧 Not enough Dragon Tokens (need ${it.cost}). Fly with the dragon in the 🐉 Fly Event!` };
  if (it.kind === 'egg' && state.bag.length >= BAG_MAX) return { ok: false, msg: '🎒 Your bag is full!' };
  state.dragonTokens -= it.cost;
  if (it.kind === 'egg') {
    const egg = giveFestivalEgg(it.egg);
    const r = rarityOf(egg.rarity);
    return { ok: true, msg: `🏮 Got a <b style="color:${r.color}">${r.id}</b> festival egg! It's in your 🎒 Bag`, color: r.color, egg };
  }
  if (it.kind === 'charm') {
    giveCharm(it.mut);
    return { ok: true, msg: `${it.name} added! Hold a pet (🎒 Bag → ✋ Hold) and use it`, color: '#ffd740' };
  }
  if (it.kind === 'boost') {
    addShopBoost(it.boost, it.x, it.min);
    return { ok: true, msg: `${it.name} ON for ${it.min} minutes!`, color: '#69f0ae' };
  }
  return { ok: false, msg: '❌ ?' };
}
