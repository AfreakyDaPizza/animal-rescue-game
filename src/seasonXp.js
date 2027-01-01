// ⭐ Season Pass 進度（Issue #25 第 2 階段）：細檔，淨係 state + 計數（冇 UI），邊個檔都 import 得（唔會兜圈）
// state.seasonPass = { season, xp, claimed: [tier…], day, winter: [{ id, n, progress, claimed }], bought: { shopId: 幾多次 } }
// 有嘢發生就叫 seasonEvent('rescue')、seasonEvent('present')…：加 ⭐ XP（SEASON_XP）+ 推冬天 Challenge 進度
// UI（seasonPass.js）用 onSeason(fn) 聽：升咗 tier／完成 Challenge 彈提示

import { state } from './state.js';
import { WINTER_EVENT_ON, SEASON, calendarDay } from './data/winter.js';
import { SEASON_XP as WINTER_XP, XP_PER_TIER as WINTER_XP_PER_TIER, PASS_TIERS as WINTER_TIERS, WINTER_CHALLENGES, WINTER_CHALLENGES_PER_DAY } from './data/seasonPass.js';
import { NEW_YEAR_ON, NY_SEASON_ID, NY_SEASON_XP, NY_XP_PER_TIER, NY_PASS_TIERS, NY_CHALLENGES, NY_CHALLENGES_PER_DAY } from './data/newYear.js'; // 🎆 Issue #41：Season 2

// 🎆 Issue #41（2027-01-01）：Winter Season 完咗 → 🎆 New Year Season（Season 2）。兩季用同一套 Pass（呢個檔 + seasonPass.js），
// 數值由 SEASON_CFG 揀；進度分開存：Winter = state.seasonPass（保留唔刪），New Year = state.seasonPassNY
export const SEASON_KIND = WINTER_EVENT_ON ? 'winter' : NEW_YEAR_ON ? 'newyear' : null;
export const SEASON_CFG = SEASON_KIND === 'newyear'
  ? { kind: 'newyear', id: NY_SEASON_ID, key: 'seasonPassNY', xp: NY_SEASON_XP, xpPerTier: NY_XP_PER_TIER, tiers: NY_PASS_TIERS, challenges: NY_CHALLENGES, perDay: NY_CHALLENGES_PER_DAY }
  : { kind: 'winter', id: SEASON, key: 'seasonPass', xp: WINTER_XP, xpPerTier: WINTER_XP_PER_TIER, tiers: WINTER_TIERS, challenges: WINTER_CHALLENGES, perDay: WINTER_CHALLENGES_PER_DAY };
const SEASON_XP = SEASON_CFG.xp;
const XP_PER_TIER = SEASON_CFG.xpPerTier;
const PASS_TIERS = SEASON_CFG.tiers;
const CHALLENGES = SEASON_CFG.challenges;

export const SEASON_ON = !!SEASON_KIND; // Season 1 同 Winter Event 一齊開／閂；Season 2 = 1 月 New Year
export const MAX_TIER = PASS_TIERS.length;
const todayKey = () => new Date().toLocaleDateString('en-CA');

// 每日冬天 Challenge：同一日大家一樣（用日期揀）；12 月先有「開月曆」嗰個
function pickWinter(key) {
  let h = 7;
  for (const c of key) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  const pool = CHALLENGES.filter((c) => !c.december || calendarDay() > 0);
  const out = [];
  for (let i = 0; i < SEASON_CFG.perDay && pool.length; i++) {
    const c = pool.splice(h % pool.length, 1)[0];
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
    out.push({ id: c.id, n: c.counts[h % c.counts.length], progress: 0, claimed: false });
  }
  return out;
}

export function passState() {
  const K = SEASON_CFG.key;
  if (state[K]?.season !== SEASON_CFG.id) state[K] = { season: SEASON_CFG.id, xp: 0, claimed: [], day: '', winter: [], bought: {} };
  const p = state[K];
  p.claimed ??= [];
  p.bought ??= {};
  const key = todayKey();
  p.winter ??= [];
  if (p.day !== key || p.winter.some((c) => !CHALLENGES.some((w) => w.id === c.id))) {
    p.day = key;
    p.winter = pickWinter(key);
  }
  return p;
}

export const tierOf = (xp) => Math.min(MAX_TIER, Math.floor(xp / XP_PER_TIER));
export const tierProgress = (xp) => (tierOf(xp) >= MAX_TIER ? 1 : (xp % XP_PER_TIER) / XP_PER_TIER);

const listeners = [];
export const onSeason = (fn) => listeners.push(fn);
const emit = (e) => listeners.forEach((fn) => {
  try {
    fn(e);
  } catch (err) {
    console.warn(err);
  }
});

export function addSeasonXp(xp) {
  if (!SEASON_ON || !(xp > 0)) return;
  const p = passState();
  const before = tierOf(p.xp);
  p.xp += Math.round(xp);
  const after = tierOf(p.xp);
  if (after > before) emit({ type: 'tier', tier: after });
}

// 有嘢發生：加 XP + 推冬天 Challenge（id 同 SEASON_XP／WINTER_CHALLENGES 一樣）
export function seasonEvent(id, amount = 1) {
  if (!SEASON_ON) return;
  if (SEASON_XP[id]) addSeasonXp(SEASON_XP[id] * amount);
  for (const c of passState().winter) {
    if (c.id !== id || c.progress >= c.n) continue;
    c.progress = Math.min(c.n, c.progress + amount);
    if (c.progress >= c.n) emit({ type: 'challenge', challenge: c });
  }
}
