// 🐾 Issue #39：寵物共用動畫（小朋友：「make all pets have a custom animation for walking jumps idle animation and stuff」）
//
// 每隻寵物 model（buildAnimalModel 起嘅）都會經 attachPetAnim() 包一層：
//   userData.animate(time, moving, state)   ← 舊嘅 (time, moving) 照用得；state 係新加（可以唔俾）
//     state：'idle'（企定，會間中做小動作）、'walk'、'jump'（自己彈一下，一次過）、'air'（你喺半空：拉長；落地自動壓扁）、
//            'held'（抱住：手腳撥下撥下）、'ride'（俾人騎緊：唔做小動作）、'happy'（開心：跳兩下 + 轉圈）、'probe'（animalMerge 試行用）
//   userData.cheer()  ← 叫一次 = 開心 1.6 秒（放上地塊、加變異）
//
// 做法（好平：每格十幾個 sin，冇新 mesh）：
// 1) 先行原本 model 自己嘅 animate(t, moving, info)：手腳、尾、眨眼…照舊；info 話俾佢知而家做緊乜（簽名動作用，例如象鼻捲起）
//    info = { state, fidget（'look'/'hop'/'wiggle'/'sit'/'stretch'/'spin'/'special' 或 null）, fk（小動作進度 0–1）, jumpK（-1 或 0–1）, moving }
// 2) 再喺最外層（model 自己個 position.y／rotation／scale）加：呼吸、彈下彈下咁行（跟身形：四腳／跳跳／搖擺／蛇／飛／游）、
//    跳嘅壓扁拉長、企定時嘅小動作。外層唔關「焊零件」（animalMerge.js 量嘅係相對成隻動物）事，所以唔會拆焊。
//    其他代碼都會設 model 嘅位置／大細（例如放大、騎嘅時候彈）：每格我哋記住自己寫咗乜，唔同咗 = 佢哋改咗 → 當新嘅「底」。
// 3) 小動作全部跟時間計（唔使記狀態）：每 PERIOD 秒一格，每格抽一款（有簽名動作嘅寵物每 3 格有 1 格做 'special'）。
//    → 好遠唔郁（beyondView）再返嚟都即刻啱；animalMerge 試行都試得到。
//
// 有簽名動作嘅寵物：model 自己個 animate 睇 info（例如 specialK(info)），再喺 userData.signature = true 話俾我哋知
//   其他 model 可以設：userData.gait（'walk'/'hop'/'waddle'/'slither'/'swim'/'fly'/'float'）、userData.fidgets（小動作 list）、
//   userData.specialDur（簽名動作幾多秒，預設 3.2）

const TAU = Math.PI * 2;
const PERIOD = 6.5; // 每格小動作幾耐（秒）
const DUR = { look: 2.2, hop: 0.9, wiggle: 1.2, sit: 3.2, stretch: 1.7, spin: 1.1, special: 3.2 };
const GROUND_FIDGETS = ['look', 'hop', 'wiggle', 'sit', 'look', 'stretch', 'spin', 'hop'];
const AIR_FIDGETS = ['look', 'spin', 'wiggle', 'look', 'wiggle'];
const JUMP_T = 0.72; // 'jump' 幾耐
const LAND_T = 0.22; // 'air' 落地壓扁幾耐
const HAPPY_T = 1.6;

// 身形：名入面有啲字 → 行路款式（model 可以自己設 userData.gait 蓋過）
const HOP_RE = /bunny|rabbit|hare|kangaroo|wallaby|frog|toad|jerboa|kit\b|chick/i;
const WADDLE_RE = /penguin|duck|goose|puffin|seal|walrus|turtle|tortoise|snowman|dugong|manatee|platypus/i;
const SLITHER_RE = /snake|serpent|python|cobra|viper|\beel\b|worm|naga/i;
// 簽名動作用：而家做緊 'special' 嘅話回傳 0 → 1 → 0（頭尾淡入淡出），唔係就 0；raw = 進度 0–1（唔係 special = -1）
export const specialK = (info, a = 0.15) => (info && info.fidget === 'special' ? env(info.fk, a) : 0);
export const specialP = (info) => (info && info.fidget === 'special' ? info.fk : -1);
export function gaitOf(g) {
  const ud = g.userData;
  if (ud.gait) return ud.gait;
  const name = ud.animalName || '';
  if (ud.move === 'swim') return 'swim';
  if (SLITHER_RE.test(name)) return 'slither';
  if (HOP_RE.test(name)) return 'hop';
  if (WADDLE_RE.test(name)) return 'waddle';
  return 'walk';
}

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const env = (k, a = 0.18) => smooth(k / a) * smooth((1 - k) / a); // 0 → 1 → 0（頭尾淡入淡出）
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// 一下拋物線彈跳：p 0–1 → 高度 0–1
const arc = (p) => (p <= 0 || p >= 1 ? 0 : 4 * p * (1 - p));

// 小動作：而家（時間 t）做緊邊款、做到幾多（俾 model 嘅簽名動作同自己都用）
function fidgetAt(A, t, air) {
  const list = A.fidgets || (air ? AIR_FIDGETS : GROUND_FIDGETS);
  const u = (t + A.seed * PERIOD) / PERIOD;
  const slot = Math.floor(u);
  const sec = (u - slot) * PERIOD;
  let kind;
  if (A.sig && slot % 3 === 1) kind = 'special';
  else kind = list[Math.floor(hash(slot + A.seed * 17) * list.length)];
  const d = A.durSpecial && kind === 'special' ? A.durSpecial : DUR[kind];
  if (sec >= d) return null;
  A.fSlot = slot;
  return [kind, sec / d];
}

export function attachPetAnim(g) {
  const ud = g.userData;
  const orig = ud.animate;
  if (typeof orig !== 'function' || ud.petAnim || ud.noPetAnim) return g;
  g.rotation.order = 'YXZ'; // 轉身（y）先，再向前傾（x）同側擺（z）：點樣面向都啱
  const A = {
    seed: Math.random(),
    sig: !!ud.signature,
    durSpecial: ud.specialDur || 0,
    fidgets: ud.fidgets || null, // model 自己揀邊幾款小動作（例如大隻嘅唔轉圈）
    h0: Math.max(0.3, ud.height || 1.5), // 起好嗰陣嘅高度（已經計咗 scale）
    s0: g.scale.y || 1,
    // 「底」同自己上一格寫咗乜
    by: g.position.y, wy: NaN,
    brx: g.rotation.x, bry: g.rotation.y, brz: g.rotation.z, wrx: NaN, wry: NaN, wrz: NaN,
    bsx: g.scale.x, bsy: g.scale.y, bsz: g.scale.z, wsx: NaN, wsy: NaN, wsz: NaN,
    prev: null, jumpAt: -1, landAt: -1, cheerAt: -1, cheerPending: false,
    fSlot: 0,
    lastT: 0,
  };
  const info = { state: 'idle', fidget: null, fk: 0, jumpK: -1, moving: 0, happyK: -1 };
  ud.petAnim = A;
  ud.animateRaw = orig; // 原本嘅（測試／比較用）
  ud.cheer = () => (A.cheerPending = true);
  ud.playFidget = (kind, t0 = A.lastT) => (A.force = { kind, t0 }); // 測試用：由時間 t0 開始做某款小動作（'special' = 簽名動作）
  ud.animate = (t, moving = 0, state) => {
    moving = moving > 1 ? 1 : moving < 0 ? 0 : moving || 0;
    const probe = state === 'probe';
    if (!probe) A.lastT = t;
    // ---- 狀態 ----
    if (A.cheerPending) {
      A.cheerPending = false;
      A.cheerAt = t;
    }
    if (state === 'happy' && A.prev !== 'happy') A.cheerAt = t;
    if (state === 'jump' && A.prev !== 'jump') A.jumpAt = t;
    if (A.prev === 'air' && state !== 'air') A.landAt = t;
    A.prev = state;
    if (t < A.jumpAt || t < A.cheerAt || t < A.landAt) A.jumpAt = A.cheerAt = A.landAt = -1; // 時間倒返轉（試行／index 預覽）
    let jumpK = A.jumpAt >= 0 && t - A.jumpAt < JUMP_T ? (t - A.jumpAt) / JUMP_T : -1;
    let happyK = A.cheerAt >= 0 && t - A.cheerAt < HAPPY_T ? (t - A.cheerAt) / HAPPY_T : -1;
    const landK = A.landAt >= 0 && t - A.landAt < LAND_T ? (t - A.landAt) / LAND_T : -1;
    const flyer = ud.move === 'fly' && ud.flying !== false;
    const gait = flyer ? 'fly' : gaitOf(g);
    const air = flyer || gait === 'swim' || gait === 'float';
    const calm = state === 'ride' || state === 'held' || state === 'air';
    let fid = null;
    if (probe) {
      // 試行：輪住做晒每款（包括簽名動作、跳、開心）
      const list = ['look', 'hop', 'wiggle', 'sit', 'stretch', 'spin', 'special'];
      const u = t * 0.8;
      const i = Math.floor(u) % (list.length + 2);
      if (i < list.length) fid = [list[i], u - Math.floor(u)];
      else if (i === list.length) jumpK = u - Math.floor(u);
      else happyK = u - Math.floor(u);
      if (fid && fid[0] === 'special' && !A.sig) fid = null;
    } else if (A.force && t >= A.force.t0 && t - A.force.t0 < (A.force.kind === 'special' && A.durSpecial ? A.durSpecial : DUR[A.force.kind])) {
      // 測試／影相用：userData.playFidget('special', t) 即刻做某款
      fid = [A.force.kind, (t - A.force.t0) / (A.force.kind === 'special' && A.durSpecial ? A.durSpecial : DUR[A.force.kind])];
    } else if (!calm && moving < 0.5 && jumpK < 0 && happyK < 0) fid = fidgetAt(A, t, air);
    info.state = probe ? 'idle' : state || (moving > 0.05 ? 'walk' : 'idle');
    info.fidget = fid ? fid[0] : null;
    info.fk = fid ? fid[1] : 0;
    info.jumpK = jumpK;
    info.happyK = happyK;
    info.moving = moving;
    // 抱住：手腳撥下撥下（似俾人抱起嘅貓仔）
    const legs = state === 'held' ? 0.55 : jumpK >= 0 ? 0.25 : moving;
    orig(state === 'held' ? t * 1.6 : t, legs, info);

    // ---- 外層：而家嘅「底」（其他代碼改咗就跟佢）----
    if (g.position.y !== A.wy) A.by = g.position.y;
    if (g.rotation.x !== A.wrx) A.brx = g.rotation.x;
    if (g.rotation.y !== A.wry) A.bry = g.rotation.y;
    if (g.rotation.z !== A.wrz) A.brz = g.rotation.z;
    if (g.scale.x !== A.wsx || g.scale.y !== A.wsy || g.scale.z !== A.wsz) {
      A.bsx = g.scale.x;
      A.bsy = g.scale.y;
      A.bsz = g.scale.z;
    }
    const unit = (A.h0 * A.bsy) / A.s0; // 而家嘅高度（米）：彈幾高跟佢
    let dy = 0;
    let rx = 0;
    let ry = 0;
    let rz = 0;
    let sy = 1; // 壓扁拉長（x、z 自動反方向，體積差唔多）
    const w = state === 'held' ? 0 : moving;
    const still = 1 - w;
    const sc = state === 'ride' ? 0.35 : 1; // 俾人騎：細啲（唔好搖跌個騎師）

    // 呼吸
    sy *= 1 + 0.022 * Math.sin(t * 2.3 + A.seed * 6) * (0.6 + still * 0.4);

    // 行路／飛／游
    if (w > 0) {
      const f = 8.5 / Math.sqrt(Math.max(1, unit / 1.6)); // 大隻慢啲
      const ph = t * f + A.seed * 9;
      const b = Math.abs(Math.sin(ph)); // 0 = 落地、1 = 最高
      if (gait === 'float') {
        // 浮住慢慢游（大隻、威嚴）：唔彈，慢慢上落 + 側擺
        dy += unit * 0.03 * Math.sin(t * 1.2) * w;
        rz += 0.04 * Math.sin(t * 0.8 + A.seed) * w;
        rx -= 0.03 * w;
      } else if (gait === 'fly') {
        dy += unit * 0.06 * Math.sin(t * 2.4) * w;
        rx -= 0.1 * w;
        rz += 0.08 * Math.sin(t * 1.1 + A.seed) * w;
      } else if (gait === 'swim') {
        ry += 0.14 * Math.sin(t * 3.2) * w;
        rz += 0.06 * Math.sin(t * 1.6) * w;
        dy += unit * 0.05 * Math.sin(t * 1.4) * w;
      } else if (gait === 'slither') {
        ry += 0.18 * Math.sin(t * 4.5) * w;
        rz += 0.05 * Math.sin(t * 4.5 + 1) * w;
        sy *= 1 + 0.04 * Math.sin(t * 9) * w;
      } else if (gait === 'hop') {
        const p = (t * f * 0.33 + A.seed) % 1;
        const up = arc(p / 0.7);
        dy += unit * 0.16 * up * w * sc;
        sy *= 1 + (p < 0.7 ? 0.1 * up : -0.14 * Math.sin(((p - 0.7) / 0.3) * Math.PI)) * w * sc; // 半空拉長、落地壓扁
        rx -= 0.12 * (p < 0.35 ? up : -up * 0.6) * w * sc;
      } else {
        const waddle = gait === 'waddle';
        dy += unit * (waddle ? 0.025 : 0.045) * b * w * sc;
        sy *= 1 + 0.075 * (b - 0.45) * w * sc;
        rz += (waddle ? 0.14 : 0.045) * Math.sin(ph) * w * sc;
        rx -= 0.05 * w * sc;
      }
    } else if (air) {
      dy += unit * (gait === 'float' ? 0.02 : 0.05) * Math.sin(t * 1.7 + A.seed * 5) * still; // 浮下浮下
      if (gait === 'swim') ry += 0.06 * Math.sin(t * 1.3 + A.seed * 3) * still;
    }

    // 企定嘅小動作
    if (fid) {
      const [kind, k] = fid;
      const e = env(k) * still;
      const dir = hash(A.fSlot * 3.1 + A.seed) < 0.5 ? -1 : 1;
      if (kind === 'look') {
        // 轉身望一邊，再望另一邊（側側頭）
        const s = Math.sin(k * TAU);
        ry += 0.38 * s * dir * e;
        rz += 0.09 * s * dir * e;
        rx += 0.05 * Math.sin(k * TAU * 2) * e;
      } else if (kind === 'hop') {
        // 彈兩下
        const p = (k * 2) % 1;
        dy += unit * 0.12 * arc(p) * still;
        sy *= 1 + (0.1 * arc(p) - 0.13 * Math.max(0, 1 - Math.min(p, 1 - p) / 0.12)) * still;
      } else if (kind === 'wiggle') {
        // 開心扭下扭下
        rz += 0.13 * Math.sin(k * 30) * e;
        sy *= 1 + 0.05 * Math.abs(Math.sin(k * 30)) * e;
      } else if (kind === 'sit') {
        // 坐低休息一陣
        sy *= 1 - 0.1 * e;
        rx += 0.13 * e;
        dy -= unit * 0.025 * e;
      } else if (kind === 'stretch') {
        // 伸懶腰（貓咁向前伸）
        rx -= 0.2 * Math.sin(Math.min(1, k * 1.2) * Math.PI) * still;
        sy *= 1 - 0.06 * e;
      } else if (kind === 'spin') {
        dy += unit * 0.08 * arc(k) * still;
        ry += TAU * smooth(k) * dir * still;
      }
    }

    // 跳：蹲 → 彈起拉長 → 落地壓扁
    if (jumpK >= 0) {
      const k = jumpK;
      if (k < 0.18) sy *= 1 - 0.2 * Math.sin((k / 0.18) * Math.PI * 0.5);
      else if (k < 0.78) {
        const p = (k - 0.18) / 0.6;
        dy += unit * 0.42 * arc(p);
        sy *= 1 + 0.16 * (1 - p) - 0.04 + 0.08 * p * p;
        rx -= 0.12 * Math.sin(p * Math.PI) * (p < 0.5 ? 1 : -0.6);
      } else {
        const p = (k - 0.78) / 0.22;
        sy *= 1 - 0.18 * Math.sin(p * Math.PI);
      }
    }
    // 半空（主人跳緊）：拉長少少；落地：壓扁彈返
    if (state === 'air') sy *= 1.08;
    if (landK >= 0) sy *= 1 - 0.16 * Math.sin(landK * Math.PI);
    // 開心：彈兩下 + 轉一個圈 + 扭兩扭
    if (happyK >= 0) {
      const p = (happyK * 2) % 1;
      dy += unit * 0.2 * arc(p);
      sy *= 1 + 0.12 * arc(p) - 0.14 * Math.max(0, 1 - Math.min(p, 1 - p) / 0.1);
      ry += TAU * smooth((happyK - 0.25) / 0.5);
      rz += 0.12 * Math.sin(happyK * 40) * env(happyK);
    }

    // ---- 寫返去（記住寫咗乜）----
    const sxz = 1 / Math.sqrt(sy);
    g.position.y = A.wy = A.by + dy;
    g.rotation.x = A.wrx = A.brx + rx;
    g.rotation.y = A.wry = A.bry + ry;
    g.rotation.z = A.wrz = A.brz + rz;
    g.scale.set((A.wsx = A.bsx * sxz), (A.wsy = A.bsy * sy), (A.wsz = A.bsz * sxz));
  };
  return g;
}
