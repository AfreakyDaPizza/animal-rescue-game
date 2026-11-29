// ⭐ Season Pass 進度（Issue #25 第 2 階段）：細檔，淨係 state + 計數（冇 UI），邊個檔都 import 得（唔會兜圈）
// state.seasonPass = { season, xp, claimed: [tier…], day, winter: [{ id, n, progress, claimed }], bought: { shopId: 幾多次 } }
// 有嘢發生就叫 seasonEvent('rescue')、seasonEvent('present')…：加 ⭐ XP（SEASON_XP）+ 推冬天 Challenge 進度
// UI（seasonPass.js）用 onSeason(fn) 聽：升咗 tier／完成 Challenge 彈提示

import { state } from './state.js';
import { WINTER_EVENT_ON, SEASON, calendarDay } from './data/winter.js';
import { SEASON_XP, XP_PER_TIER, PASS_TIERS, WINTER_CHALLENGES, WINTER_CHALLENGES_PER_DAY } from './data/seasonPass.js';

export const SEASON_ON = WINTER_EVENT_ON; // Season 1 同 Winter Event 一齊開／閂
export const MAX_TIER = PASS_TIERS.length;
const todayKey = () => new Date().toLocaleDateString('en-CA');

// 每日冬天 Challenge：同一日大家一樣（用日期揀）；12 月先有「開月曆」嗰個
function pickWinter(key) {
  let h = 7;
  for (const c of key) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  const pool = WINTER_CHALLENGES.filter((c) => !c.december || calendarDay() > 0);
  const out = [];
  for (let i = 0; i < WINTER_CHALLENGES_PER_DAY && pool.length; i++) {
    const c = pool.splice(h % pool.length, 1)[0];
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
    out.push({ id: c.id, n: c.counts[h % c.counts.length], progress: 0, claimed: false });
  }
  return out;
}

export function passState() {
  if (state.seasonPass?.season !== SEASON) state.seasonPass = { season: SEASON, xp: 0, claimed: [], day: '', winter: [], bought: {} };
  const p = state.seasonPass;
  p.claimed ??= [];
  p.bought ??= {};
  const key = todayKey();
  if (p.day !== key || p.winter.some((c) => !WINTER_CHALLENGES.some((w) => w.id === c.id))) {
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
