// ⏱️ 加成（Boosts）：🧧 Dragon Shop 買嘅（存檔 state.nyBoosts = [{ kind, x, until }]）+ 📢 Admin Abuse 劇本開緊嘅（唔存，adminAbuse.js 每格計）
// kind：money（寵物錢）、luck（雲上 Rare 或以上嘅蛋多啲）、divine（Divine 蛋機會）、tokens（🧧 Dragon Tokens）
// 同一種嘅全部相乘。boostMult('money') → 例如 2 × 3 = 6
import { state } from './state.js';
import { LUCK_FROM_RARITY } from './data/balance.js';

export const aaBoosts = []; // [{ kind, x, label }]：adminAbuse.js 每格重寫

export function activeBoosts(now = Date.now()) {
  if (!Array.isArray(state.nyBoosts)) state.nyBoosts = [];
  state.nyBoosts = state.nyBoosts.filter((b) => b && b.until > now);
  return [...state.nyBoosts.map((b) => ({ ...b, left: (b.until - now) / 1000, from: 'shop' })), ...aaBoosts.map((b) => ({ ...b, from: 'aa' }))];
}
export function boostMult(kind) {
  let m = 1;
  for (const b of activeBoosts()) if (b.kind === kind) m *= b.x || 1;
  return m;
}
// 🧧 Dragon Shop：加一個（同種 + 同倍數 = 時間疊埋）
export function addShopBoost(kind, x, minutes) {
  const now = Date.now();
  activeBoosts(now);
  const same = state.nyBoosts.find((b) => b.kind === kind && b.x === x);
  if (same) same.until += minutes * 60000;
  else state.nyBoosts.push({ kind, x, until: now + minutes * 60000 });
}
// 🍀 蛋運：odds（%，RARITIES 次序）→ Rare 或以上 × luck，Divine 再 × divine（0 嘅照係 0：嗰區冇嘅稀有度唔會突然出）
export function luckyOdds(odds) {
  const luck = boostMult('luck');
  const divine = boostMult('divine');
  if (luck === 1 && divine === 1) return odds;
  return odds.map((v, i) => v * (i >= LUCK_FROM_RARITY ? luck : 1) * (i === 7 ? divine : 1));
}
export const BOOST_INFO = {
  money: { emoji: '💰', name: 'Money' },
  luck: { emoji: '🍀', name: 'Egg Luck' },
  divine: { emoji: '✨', name: 'Divine Luck' },
  tokens: { emoji: '🧧', name: 'Dragon Tokens' },
};
