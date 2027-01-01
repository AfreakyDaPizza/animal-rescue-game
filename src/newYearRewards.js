// 🎆 New Year 2027（Issue #41）：俾獎（📜 Resolution Track + 🎆 New Year Season Pass／Shop 共用）
// 新嘅獎品種類：money（$）、stars（✨ Wish Stars，New Year Season 嘅貨幣 state.wishStars）
// 其他（boost／gear／pet／ranger／trail）交返俾 winterEvent.js 嘅 giveWinterReward（同一套）

import { state } from './state.js';
import { giveWinterReward, rewardText as winterText, rewardEmoji as winterEmoji } from './winterEvent.js';
import { short as fmt } from './format.js';

export function nyRewardText(r) {
  if (r.money) return `💰 $${fmt(r.money)}`;
  if (r.stars) return `✨ ${fmt(r.stars)} Wish Stars`;
  return winterText(r);
}
export function nyRewardEmoji(r) {
  if (r.money) return '💰';
  if (r.stars) return '✨';
  return winterEmoji(r);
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
  if (r.ranger && (state.ownedRanger || []).includes(r.ranger)) {
    state.wishStars = (state.wishStars || 0) + 50; // 已經有：換 50 ✨（唔係 Candy Canes）
    return 'You already have that skin: +50 ✨ Wish Stars';
  }
  return giveWinterReward(r);
}
