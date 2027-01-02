// 🎆 New Year 2027（Issue #41）：俾獎（📜 Resolution Track + 🎆 New Year Season Pass／Shop + 🏪 Dragon Plaza 攤位 + 🌠 願望 共用）
// 新嘅獎品種類：money（$）、stars（✨ Wish Stars，New Year Season 嘅貨幣 state.wishStars）
//   2027-01-02 加：income（你每秒收入 × N 秒）、pet + mut／kg（寵物帶變異）、plotSkin（地塊皮膚）、title
// 其他（boost／gear／pet／ranger／trail）交返俾 winterEvent.js 嘅 giveWinterReward（同一套）

import { state } from './state.js';
import { giveWinterReward, rewardText as winterText, rewardEmoji as winterEmoji } from './winterEvent.js';
import { findAnimal, randomKg, addMutation, mutationInfo } from './data/animals.js';
import { INDEX_NEW_SPECIES_REWARD } from './data/balance.js';
import { short as fmt } from './format.js';

// 🧧 income 獎要知你每秒收入（main.js setIncomeFn(moneyPerSecond)；唔 import hub.js，費事兜圈）
let incomeFn = () => 0;
export const setIncomeFn = (fn) => (incomeFn = fn || (() => 0));
export const incomeNow = () => Math.max(0, incomeFn() || 0);
const incomeMoney = (sec) => Math.max(10000, Math.round(incomeNow() * sec));
const durText = (sec) => (sec >= 3600 ? `${+(sec / 3600).toFixed(1)}h` : `${Math.round(sec / 60)} min`);
// 🎨 地塊皮膚名（樣喺 plotSkinsDragon.js；唔 import plotSkins.js，費事兜圈）
export const PLOT_SKIN_NAMES = { dragonTemple: '🏯 Dragon Temple' };

export function nyRewardText(r) {
  if (r.money) return `💰 $${fmt(r.money)}`;
  if (r.stars) return `✨ ${fmt(r.stars)} Wish Stars`;
  if (r.income) return `🧧 ${durText(r.income)} of income`;
  if (r.plotSkin) return `🎨 ${PLOT_SKIN_NAMES[r.plotSkin] || r.plotSkin} Plot Skin`;
  if (r.title) return `🏆 "${r.title}" title`;
  if (r.pet && r.mut) return `${findAnimal(r.pet)?.emoji || '🐾'} ${r.pet} ${r.mut.split('+').map((m) => mutationInfo(m)?.emoji || '').join('')}`;
  return winterText(r);
}
export function nyRewardEmoji(r) {
  if (r.money) return '💰';
  if (r.stars) return '✨';
  if (r.income) return '🧧';
  if (r.plotSkin) return '🎨';
  if (r.title) return '🏆';
  return winterEmoji(r);
}
// 一隻寵物（可以帶變異／重量）入背包 → 回傳寵物
export function givePet(name, { mut = null, kg = null, rarity = null } = {}) {
  const info = findAnimal(name);
  const pet = { name: info?.name || name, biome: info?.biome ?? 9, kg: kg ?? (info ? randomKg(info) : 1), rarity: rarity || info?.rarity || 'Legendary', onPlot: false };
  for (const m of String(mut || '').split('+').filter(Boolean)) pet.mutation = addMutation(pet, m);
  state.pets.push(pet);
  state.indexFound ??= [];
  if (!state.indexFound.includes(pet.name)) {
    state.indexFound.push(pet.name);
    const reward = INDEX_NEW_SPECIES_REWARD[pet.biome] || 0;
    state.money += reward;
  }
  return pet;
}
// 俾一樣獎（改 state；save() 由叫嘅人做）→ 回傳文字
export function giveNyReward(r) {
  if (r.money) {
    state.money += r.money;
    return `+$${fmt(r.money)}`;
  }
  if (r.stars) {
    state.wishStars = (state.wishStars || 0) + r.stars;
    return `+${fmt(r.stars)} ✨ Wish Stars`;
  }
  if (r.income) {
    const m = incomeMoney(r.income);
    state.money += m;
    return `🧧 +$${fmt(m)} (${durText(r.income)} of income)`;
  }
  if (r.plotSkin) {
    const owned = Array.isArray(state.plotSkinsOwned) ? state.plotSkinsOwned : [];
    if (owned.includes(r.plotSkin)) {
      state.wishStars = (state.wishStars || 0) + 80;
      return 'You already have that Plot Skin: +80 ✨ Wish Stars';
    }
    state.plotSkinsOwned = [...owned, r.plotSkin];
    return `🎨 NEW PLOT SKIN: ${PLOT_SKIN_NAMES[r.plotSkin] || r.plotSkin}! Equip it at the 🎨 PLOT SKINS sign in your Safety Zoo`;
  }
  if (r.title) {
    state.titles = [...new Set([...(state.titles || []), r.title])];
    return `🏆 NEW TITLE: ${r.title}`;
  }
  if (r.ranger && (state.ownedRanger || []).includes(r.ranger)) {
    state.wishStars = (state.wishStars || 0) + 80; // 已經有：換 80 ✨（唔係 Candy Canes）
    return 'You already have that skin: +80 ✨ Wish Stars';
  }
  if (r.pet && (r.mut || r.kg)) {
    const pet = givePet(r.pet, { mut: r.mut, kg: r.kg });
    const info = findAnimal(r.pet);
    return `${info?.emoji || '🐾'} ${pet.name.toUpperCase()}${r.mut ? ` ${r.mut.split('+').map((m) => `${mutationInfo(m)?.emoji} ${mutationInfo(m)?.name}`).join(' + ')}` : ''} (${(pet.rarity || '').toUpperCase()}) joined you!`;
  }
  return giveWinterReward(r);
}
