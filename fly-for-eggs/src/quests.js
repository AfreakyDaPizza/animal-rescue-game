// 📜 每日 Quests → 🎟️ Skin Tickets（小朋友 2026-12-17：quests 俾 Skin Tickets，用嚟喺 Skin Shop 買護林員皮膚）
// 每日（本地日期）由 QUEST_POOL 揀 QUESTS_PER_DAY 個（同一日個個玩家一樣），做完撳 Claim 攞 Tickets
import { QUEST_POOL, QUESTS_PER_DAY, QUEST_ALL_BONUS } from './data/balance.js';
import { state } from './state.js';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
function seeded(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 100000) / 100000;
}

export function ensureQuests() {
  const day = today();
  if (state.questDay === day && Array.isArray(state.quests) && state.quests.length) return state.quests;
  const rnd = seeded(day);
  const pool = [...QUEST_POOL];
  const picked = [];
  while (picked.length < QUESTS_PER_DAY && pool.length) picked.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  state.questDay = day;
  state.quests = picked.map((q) => ({ id: q.id, progress: 0, claimed: false }));
  state.questBonus = false;
  return state.quests;
}
export const questDef = (id) => QUEST_POOL.find((q) => q.id === id);
export const questText = (q) => questDef(q.id).text.replace('{n}', questDef(q.id).n);

// 報數：track('eggs')、track('hatch')…；回傳啱啱做完嘅 quest（顯示用）
export function track(id, amount = 1) {
  const qs = ensureQuests();
  let done = null;
  for (const q of qs) {
    if (q.id !== id || q.claimed) continue;
    const d = questDef(q.id);
    const before = q.progress;
    q.progress = Math.min(d.n, q.progress + amount);
    if (before < d.n && q.progress >= d.n) done = q;
  }
  return done;
}
// 攞獎：回傳幾多張（0 = 未做完）
export function claim(i) {
  const q = ensureQuests()[i];
  if (!q || q.claimed || q.progress < questDef(q.id).n) return 0;
  q.claimed = true;
  let got = questDef(q.id).tickets;
  if (!state.questBonus && state.quests.every((x) => x.claimed)) {
    state.questBonus = true;
    got += QUEST_ALL_BONUS;
  }
  state.tickets = (state.tickets || 0) + got;
  return got;
}
export const questsReady = () => ensureQuests().filter((q) => !q.claimed && q.progress >= questDef(q.id).n).length;
