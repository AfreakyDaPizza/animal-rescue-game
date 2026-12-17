// 🌗 日夜（小朋友 2026-12-17）：跟真實時鐘，每 2.5 分鐘轉一次（12:00:00 日 → 12:02:30 夜 → 12:05:00 日…）
// 每次轉（main.js 睇 idx 變咗）：雲上全部蛋換過一批新嘅；轉之前 DAY_NIGHT_FADE 秒天空慢慢變色
import { DAY_NIGHT_SECONDS, DAY_NIGHT_FADE } from './data/balance.js';

export const dayNight = { offset: 0 }; // 測試用：ffe.dayNight.offset = 秒（向前跳）

export function dayNightNow(now = Date.now()) {
  const ms = DAY_NIGHT_SECONDS * 1000;
  const t = now + dayNight.offset * 1000;
  const idx = Math.floor(t / ms);
  const left = DAY_NIGHT_SECONDS - (t % ms) / 1000; // 仲有幾多秒轉
  const isNight = idx % 2 === 1;
  const base = isNight ? 1 : 0;
  let night = base;
  if (left < DAY_NIGHT_FADE) {
    const k = 1 - left / DAY_NIGHT_FADE;
    const s = k * k * (3 - 2 * k);
    night = base + (1 - 2 * base) * s;
  }
  return { idx, left, isNight, night };
}
