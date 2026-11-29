// 🎄 Winter Event 貨幣（Issue #25 第 3 階段）：🍭 Candy Canes（state.candyCanes）、🌸 Snowy Petals（state.snowyPetals，每季最多 SNOWY_PETALS_MAX）
// 獨立一個細檔：statsPanel／hud／winterEvent 都 import 得，唔會兜圈
import { state } from './state.js';
import { SNOWY_PETALS_MAX, SEASON } from './data/winter.js';

const seasonEarned = () => (state.petalSeason?.season === SEASON ? state.petalSeason.earned || 0 : 0);
// 今季仲可以攞幾多粒 Snowy Petals
export const petalsLeft = () => Math.max(0, SNOWY_PETALS_MAX - seasonEarned());

export function addCanes(n) {
  state.candyCanes = (state.candyCanes || 0) + Math.max(0, Math.round(n));
  return n;
}
export function spendCanes(n) {
  if ((state.candyCanes || 0) < n) return false;
  state.candyCanes -= n;
  return true;
}
// 加 Snowy Petals（到咗今季上限就唔再加）；回傳實際加咗幾多
export function addPetals(n) {
  const got = Math.min(Math.max(0, Math.round(n)), petalsLeft());
  if (got <= 0) return 0;
  state.snowyPetals = (state.snowyPetals || 0) + got;
  state.petalSeason = { season: SEASON, earned: seasonEarned() + got };
  return got;
}
