// 🐾 Issue #39（第 3 階段）：寵物「自己嘅動作」小工具（小朋友：「make all pets have a custom animation for walking jumps idle animation and stuff」）
// petAnim.js 已經幫每隻寵物做咗共用動畫（呼吸、彈下彈下咁行、跳、開心、小動作）；呢度幫每隻 model 加「自己」嗰啲：
//   moves(g, { gait, fidgets, dur, sig, jump })
//     gait：行路款式（'walk'/'hop'/'waddle'/'slither'/'swim'/'fly'/'float'）
//     fidgets：企定小動作 list（例如大隻嘅唔轉圈）
//     dur：簽名動作幾多秒
//     sig(t, k, p, moving, info)：簽名動作，**每格都叫**（k = 0 → 1 → 0 淡入淡出，p = 進度 0–1；冇做緊 k = 0、p = -1）
//         → 寫法：model 自己 animate 每格會寫嘅轉軸用「+=」加上去；冇人寫嘅轉軸用「= 原本 + k × …」（唔係會越加越多）
//     jump(j, t, info)：跳／半空嘅姿勢（j = 0–1），同樣每格都叫
// 郁嘅全部係轉軸（Group）嘅位置／角度／大細 → animalMerge 試行（'probe' 會做晒簽名動作同跳）見到就知佢會郁，焊完照郁
import { specialK, specialP } from './petAnim.js';

const PI = Math.PI;
export const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const smooth = (x) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
// p 喺 [a, b] 入面：0 → 1 → 0（正弦彈一下）；出面 = 0
export const win = (p, a, b) => (p <= a || p >= b ? 0 : Math.sin(((p - a) / (b - a)) * PI));
// p 由 a 去到 b：0 → 1（平滑）
export const ramp = (p, a, b) => smooth((p - a) / (b - a));
// 跳（腳縮埋）有幾多：0–1（info 可以係 petAnim 俾嘅物件，或者字 'jump'／'air'）
export const jumpOf = (s) => {
  if (!s) return 0;
  if (typeof s === 'string') return s === 'jump' || s === 'air' ? 1 : 0;
  if (s.jumpK >= 0) return Math.sin(Math.min(1, s.jumpK) * PI);
  return s.state === 'air' ? 1 : 0;
};
export { specialK, specialP };

export function moves(g, o = {}) {
  const ud = g.userData;
  const orig = ud.animate;
  if (o.gait) ud.gait = o.gait;
  if (o.fidgets) ud.fidgets = o.fidgets;
  if (o.dur) ud.specialDur = o.dur;
  if (o.sig) ud.signature = true;
  if (typeof orig !== 'function') return g;
  ud.animate = (t, moving = 0, info) => {
    orig(t, moving, info);
    if (o.sig) o.sig(t, specialK(info), specialP(info), moving, info);
    if (o.jump) o.jump(jumpOf(info), t, info);
  };
  return g;
}
