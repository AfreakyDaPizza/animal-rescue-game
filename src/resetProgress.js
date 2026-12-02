// 🧹 Reset Progress（Issue #25，小朋友 2026-11-29）：喺 📋 My Stats 最底，問兩次「Are you sure?」先做
// 1. 先將而家嘅存檔加入自動備份（控制面板 🛟 Safety 揀得返，label「Before Reset Progress」，唔會俾新備份擠走）
// 2. 換一份全新存檔（淨係留低 device：PC／Mobile 係設定，唔係進度）
// 3. 有登入（Firebase）：即刻將全新嗰份上載，雲端都由頭開始（上載唔到都唔怕：本機嗰份 savedAt 最新，下次會蓋過雲端）
// 4. 重新載入（會播返開場動畫，好似第一次玩）
import { state, backupNow, wipeSave } from './state.js';
import { account, uploadSave } from './account.js';

export async function resetProgress() {
  backupNow('Before Reset Progress');
  if (!wipeSave({ device: state.device || null, aa: state.aa || null })) return false; // 📢 Issue #31：Reset 唔可以再玩多次 Admin Abuse
  if (account.enabled && account.user) {
    try {
      await Promise.race([uploadSave(true), new Promise((ok) => setTimeout(ok, 6000))]);
    } catch {
      // 冇網：下次開遊戲本機嗰份（最新）會再上載
    }
  }
  try {
    sessionStorage.removeItem('animal-rescue-skip-intro');
  } catch {
    // 照載入
  }
  location.reload();
  return true;
}
