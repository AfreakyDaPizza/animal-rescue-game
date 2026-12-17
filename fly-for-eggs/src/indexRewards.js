// 📖 Index 獎勵（小朋友原稿：「index rewards like plot skins and ranger skins」）
// 孵到唔同嘅寵物（Index 登記咗幾多隻）去到 INDEX_MILESTONES 就攞獎：🎨 地塊皮膚 或者 👕 護林員皮膚（Animal Rescue 嘅特別皮膚）
import { INDEX_MILESTONES, PLOT_SKINS } from './data/balance.js';
import { PETS } from './data/pets.js';
import { state } from './state.js';

export const totalPets = () => new Set(Object.values(PETS).flatMap((b) => Object.values(b).flat())).size;
export const foundPets = () => Object.keys(state.index || {}).length;
export const plotSkinOf = (id) => PLOT_SKINS.find((s) => s.id === id) || PLOT_SKINS[0];

// 夠數但未攞嘅
export const rewardsReady = () => INDEX_MILESTONES.filter((m, i) => foundPets() >= m.need && !(state.indexClaimed || []).includes(i)).length;

// 攞獎：回傳攞到乜（null = 未夠／攞咗）
export function claimIndexReward(i) {
  const m = INDEX_MILESTONES[i];
  state.indexClaimed ??= [];
  if (!m || foundPets() < m.need || state.indexClaimed.includes(i)) return null;
  state.indexClaimed.push(i);
  if (m.plotSkin) {
    state.plotSkins ??= ['basic'];
    if (!state.plotSkins.includes(m.plotSkin)) state.plotSkins.push(m.plotSkin);
    state.plotSkin = m.plotSkin; // 即刻換上
  }
  if (m.skin && !state.ownedSkins.includes(m.skin)) state.ownedSkins.push(m.skin);
  return m;
}
