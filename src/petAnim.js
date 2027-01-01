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
//
// 🐾 v2（Issue #39，小朋友：「make the movement animation like beta d like better and add vfx to pets」）：
//   - 起步／停低唔再「啪」一聲：行路幅度（連俾 model 手腳嘅 moving）慢慢升、慢慢跌（MOVE_UP／MOVE_DOWN）
//   - 轉身唔再瞬間：外層有「轉身遲少少」（yaw lag），轉彎時個身向內側傾；加速向前傾、急停向後仰（彈簧，有少少過頭再定返）
//   - 行路點頭跟腳步；落地：壓扁 → 彈高少少 → 定返（damped）；小動作／跳／開心之間用權重淡入淡出，唔會一下跳
//   - 飛 ↔ 行（ud.flying 變）用 0.35 秒交叉淡入
//   - 企定：好慢嘅重心左右移 + 頭微微擺（兩個唔同步嘅慢 sin，唔會震）；多咗 'sniff'（低頭嗅地）、'shake'（甩身）小動作
//   - 特效（src/petVfx.js）：落腳塵／雪、起跳落地一圈塵、簽名動作閃光 + 光圈、開心心心星星、游水水圈、飛風絲、Legendary+ 閃閃
//     model 可以設 userData.petRarity（hub.js／animals.js 設）；冇開特效嗰陣連事件都唔計
//   每格冇新物件；尾巴耳仔冇統一命名嘅轉軸，所以「跟住擺」做喺外層彈簧（身傾 → 個身慢少少先跟上）
import { petVfxOn, petFx, eternalFxOf, STEP, LAND, BIGLAND, JUMP, SIG_START, SIG, HAPPY, SWIM, FLY, SHIMMER, AURA } from './petVfx.js';

const TAU = Math.PI * 2;
const PERIOD = 6.5; // 每格小動作幾耐（秒）
const DUR = { look: 2.2, hop: 0.9, wiggle: 1.2, sit: 3.2, stretch: 1.7, spin: 1.1, special: 3.2, sniff: 2.4, shake: 1.0 };
const GROUND_FIDGETS = ['look', 'hop', 'wiggle', 'sit', 'look', 'stretch', 'spin', 'hop', 'sniff', 'shake'];
const AIR_FIDGETS = ['look', 'spin', 'wiggle', 'look', 'wiggle'];
const JUMP_T = 0.72; // 'jump' 幾耐
const LAND_T = 0.5; // 'air' 落地：壓扁 → 彈返 → 定（幾耐）
const MOVE_UP = 5.5; // 起步：行路幅度每秒追幾快
const MOVE_DOWN = 3.2; // 停低：慢啲（有「收腳」感）
const YAW_FOLLOW = 8; // 轉身：外層追返個方向幾快（越大越貼）
const GAIT_BLEND = 0.35; // 飛 ↔ 行 交叉淡入（秒）
const TOP_RARITY = new Set(['Legendary', 'Mythic', 'Eternal', 'Divine']);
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

// 落地彈：0–1 → 壓扁（負）→ 彈高少少（正）→ 定（damped）
const landCurve = (k) => (k <= 0 || k >= 1 ? 0 : -Math.exp(-4.2 * k) * Math.sin(k * Math.PI * 2.6) * (1 - k));
const wrapA = (a) => a - TAU * Math.round(a / TAU);

// 行路／飛／游嘅外層郁法（寫入 O；w = 行幾多 0–1，still = 1 - w）
const O = { dy: 0, rx: 0, ry: 0, rz: 0, sy: 1, ph: 0, b: 0, hp: -1 };
function gaitMove(gait, A, t, w, still, unit, sc, air) {
  O.dy = 0; O.rx = 0; O.ry = 0; O.rz = 0; O.sy = 1; O.b = 0; O.ph = 0; O.hp = -1;
  if (w > 0.001) {
    const f = 8.5 / Math.sqrt(Math.max(1, unit / 1.6)); // 大隻慢啲
    const ph = t * f + A.seed * 9;
    const b = Math.abs(Math.sin(ph)); // 0 = 落地、1 = 最高
    O.ph = ph;
    O.b = b;
    if (gait === 'float') {
      // 浮住慢慢游（大隻、威嚴）：唔彈，慢慢上落 + 側擺
      O.dy += unit * 0.03 * Math.sin(t * 1.2) * w;
      O.rz += 0.04 * Math.sin(t * 0.8 + A.seed) * w;
      O.rx -= 0.03 * w;
    } else if (gait === 'fly') {
      // 拍翼節奏：慢慢上落 + 每下拍翼升少少
      O.dy += unit * (0.06 * Math.sin(t * 2.4) + 0.012 * Math.sin(t * 9.5 + A.seed * 4)) * w;
      O.rx -= 0.1 * w;
      O.rz += 0.08 * Math.sin(t * 1.1 + A.seed) * w;
    } else if (gait === 'swim') {
      // 身一路 S 形擺：頭擺先、身跟住（相位差）
      O.ry += 0.14 * Math.sin(t * 3.2) * w;
      O.rz += 0.06 * Math.sin(t * 3.2 - 1.1) * w;
      O.dy += unit * 0.05 * Math.sin(t * 1.4) * w;
      O.rx += 0.03 * Math.sin(t * 3.2 + 0.6) * w;
    } else if (gait === 'slither') {
      O.ry += 0.18 * Math.sin(t * 4.5) * w;
      O.rz += 0.05 * Math.sin(t * 4.5 + 1) * w;
      O.sy *= 1 + 0.04 * Math.sin(t * 9) * w;
    } else if (gait === 'hop') {
      const p = (t * f * 0.33 + A.seed) % 1;
      O.hp = p;
      const up = arc(p / 0.7);
      O.dy += unit * 0.16 * up * w * sc;
      // 半空拉長、落地壓扁（蹲低）
      O.sy *= 1 + (p < 0.7 ? 0.1 * up : -0.14 * Math.sin(((p - 0.7) / 0.3) * Math.PI)) * w * sc;
      O.rx -= 0.12 * (p < 0.35 ? up : -up * 0.6) * w * sc;
    } else {
      const waddle = gait === 'waddle';
      // 落腳嗰下快、升起慢（唔再係純 sin）：sqrt 令落地嗰刻「頓」一頓，有重量
      const bb = Math.sqrt(b);
      O.dy += unit * (waddle ? 0.025 : 0.045) * bb * w * sc;
      O.sy *= 1 + 0.075 * (bb - 0.5) * w * sc;
      O.rz += (waddle ? 0.14 : 0.045) * Math.sin(ph) * w * sc;
      O.rx -= 0.05 * w * sc;
      O.rx += 0.03 * Math.cos(2 * ph) * w * sc; // 點頭跟腳步（每步一下）
      if (waddle) O.ry += 0.06 * Math.sin(ph) * w * sc; // 企鵝擰腰
    }
  }
  if (air && still > 0.001) {
    O.dy += unit * (gait === 'float' ? 0.02 : 0.05) * Math.sin(t * 1.7 + A.seed * 5) * still; // 浮下浮下
    if (gait === 'swim') O.ry += 0.06 * Math.sin(t * 1.3 + A.seed * 3) * still;
  }
}
const isAirGait = (gt) => gt === 'fly' || gt === 'swim' || gt === 'float';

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
    prev: null, jumpAt: -1, landAt: -1, cheerAt: -1, cheerPending: false, airAt: -1,
    fSlot: 0,
    lastT: NaN,
    // v2：平滑
    mv: 0, mvVel: 0, // 行幾多（平滑）、變化速度（加速 +／減速 -）
    fw: 0, // 小動作權重（淡入淡出）
    yaw: NaN, yawLag: 0, par: null, // 轉身遲少少
    lp: 0, lpV: 0, lr: 0, lrV: 0, // 身傾彈簧（前後、左右）
    gait: null, gaitPrev: null, gaitK: 1, // 身形交叉淡入
    landBig: 0, // 落地有幾勁（喺半空越耐越勁）
    // 特效事件
    stepS: 0, hopP: 0, fxT: 0, sigSlot: -1, jumpFx: 0, happyFx: 0, lastFxLand: -1, etT: 0,
  };
  const info = { state: 'idle', fidget: null, fk: 0, jumpK: -1, moving: 0, happyK: -1 };
  ud.petAnim = A;
  ud.animateRaw = orig; // 原本嘅（測試／比較用）
  ud.cheer = () => (A.cheerPending = true);
  ud.playFidget = (kind, t0 = A.lastT) => (A.force = { kind, t0 }); // 測試用：由時間 t0 開始做某款小動作（'special' = 簽名動作）
  ud.animate = (t, moving = 0, state) => {
    moving = moving > 1 ? 1 : moving < 0 ? 0 : moving || 0;
    const probe = state === 'probe';
    // ---- 時間差：平滑用（第一次、時間倒返轉、停咗好耐 = 即刻到位，例如好遠返嚟、Index 預覽）----
    let dt = t - A.lastT;
    const snap = !(dt >= 0 && dt < 0.25);
    if (snap) dt = 0;
    if (!probe) A.lastT = t;
    // ---- 狀態 ----
    if (A.cheerPending) {
      A.cheerPending = false;
      A.cheerAt = t;
    }
    if (state === 'happy' && A.prev !== 'happy') A.cheerAt = t;
    if (state === 'jump' && A.prev !== 'jump') A.jumpAt = t;
    if (state === 'air' && A.prev !== 'air') A.airAt = t;
    if (A.prev === 'air' && state !== 'air') {
      A.landAt = t;
      A.landBig = A.airAt >= 0 && t >= A.airAt ? Math.min(1, (t - A.airAt) / 0.9) : 0.5; // 喺半空越耐，落地壓得越勁
    }
    A.prev = state;
    if (t < A.jumpAt || t < A.cheerAt || t < A.landAt) A.jumpAt = A.cheerAt = A.landAt = -1; // 時間倒返轉（試行／index 預覽）
    let jumpK = A.jumpAt >= 0 && t - A.jumpAt < JUMP_T ? (t - A.jumpAt) / JUMP_T : -1;
    let happyK = A.cheerAt >= 0 && t - A.cheerAt < HAPPY_T ? (t - A.cheerAt) / HAPPY_T : -1;
    const landK = A.landAt >= 0 && t - A.landAt < LAND_T ? (t - A.landAt) / LAND_T : -1;
    const flyer = ud.move === 'fly' && ud.flying !== false;
    const gait = flyer ? 'fly' : gaitOf(g);
    if (A.gait !== gait) {
      // 身形變咗（例如雀仔落地）：交叉淡入，唔好一下跳
      A.gaitPrev = A.gait && !snap && !probe ? A.gait : null;
      A.gait = gait;
      A.gaitK = A.gaitPrev ? 0 : 1;
    }
    if (A.gaitK < 1) A.gaitK = Math.min(1, A.gaitK + dt / GAIT_BLEND);
    const air = isAirGait(gait);
    const calm = state === 'ride' || state === 'held' || state === 'air';

    // ---- 行幾多：慢慢升、慢慢跌（試行用原本數）----
    const target = state === 'held' ? 0 : moving;
    if (probe || snap) {
      if (!probe) A.mv = target;
      A.mvVel = 0;
    } else {
      const old = A.mv;
      A.mv += (target - A.mv) * (1 - Math.exp(-dt * (target > A.mv ? MOVE_UP : MOVE_DOWN)));
      if (A.mv < 0.004 && target === 0) A.mv = 0;
      if (dt > 0) A.mvVel += ((A.mv - old) / dt - A.mvVel) * Math.min(1, dt * 10);
    }
    const mv = probe ? moving : A.mv;

    let fid = null;
    let fwT = 0;
    if (probe) {
      // 試行：輪住做晒每款（包括簽名動作、跳、開心）
      const list = ['look', 'hop', 'wiggle', 'sit', 'stretch', 'spin', 'special'];
      const u = t * 0.8;
      const i = Math.floor(u) % (list.length + 2);
      if (i < list.length) fid = [list[i], u - Math.floor(u)];
      else if (i === list.length) jumpK = u - Math.floor(u);
      else happyK = u - Math.floor(u);
      if (fid && fid[0] === 'special' && !A.sig) fid = null;
      fwT = 1;
    } else if (A.force && t >= A.force.t0 && t - A.force.t0 < (A.force.kind === 'special' && A.durSpecial ? A.durSpecial : DUR[A.force.kind])) {
      // 測試／影相用：userData.playFidget('special', t) 即刻做某款
      fid = [A.force.kind, (t - A.force.t0) / (A.force.kind === 'special' && A.durSpecial ? A.durSpecial : DUR[A.force.kind])];
      fwT = 1;
    } else if (!calm && jumpK < 0 && happyK < 0) {
      fid = fidgetAt(A, t, air);
      fwT = moving < 0.5 ? 1 : 0;
      if (fid && !fwT && A.fw < 0.02) fid = null; // 行緊：唔開新嘅小動作
    }
    // 小動作權重：開始行就淡出（唔好一下斷）；冇小動作 = 0
    if (!fid) A.fw = 0;
    else if (probe || snap) A.fw = fwT;
    else A.fw += (fwT - A.fw) * (1 - Math.exp(-dt * (fwT ? 7 : 9)));
    info.state = probe ? 'idle' : state || (moving > 0.05 ? 'walk' : 'idle');
    info.fidget = fid && (fwT || A.fw > 0.3) ? fid[0] : null;
    info.fk = info.fidget ? fid[1] : 0;
    info.jumpK = jumpK;
    info.happyK = happyK;
    info.moving = mv;
    // 抱住：手腳撥下撥下（似俾人抱起嘅貓仔）
    const legs = state === 'held' ? 0.55 : jumpK >= 0 ? 0.25 : mv;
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
    const w = state === 'held' ? 0 : mv;
    const still = 1 - w;
    const sc = state === 'ride' ? 0.35 : 1; // 俾人騎：細啲（唔好搖跌個騎師）

    // 呼吸（企定深啲、慢啲）
    sy *= 1 + 0.022 * Math.sin(t * (2.3 - still * 0.4) + A.seed * 6) * (0.6 + still * 0.4);
    // 企定：好慢嘅重心左右移 + 頭微微擺（兩個唔同步嘅慢 sin = 唔會震）
    if (still > 0.001 && !air && state !== 'held') {
      const q = still * (state === 'ride' ? 0.3 : 1);
      rz += (0.018 * Math.sin(t * 0.37 + A.seed * 11) + 0.008 * Math.sin(t * 0.83 + A.seed * 5)) * q;
      ry += (0.035 * Math.sin(t * 0.23 + A.seed * 7) + 0.015 * Math.sin(t * 0.61 + A.seed * 3)) * q;
    }

    // 行路／飛／游（身形變緊：兩款交叉淡入）
    if (A.gaitK < 1 && A.gaitPrev) {
      gaitMove(A.gaitPrev, A, t, w, still, unit, sc, isAirGait(A.gaitPrev));
      const pdy = O.dy, prx = O.rx, pry = O.ry, prz = O.rz, psy = O.sy;
      gaitMove(gait, A, t, w, still, unit, sc, air);
      const k = smooth(A.gaitK);
      dy += pdy + (O.dy - pdy) * k;
      rx += prx + (O.rx - prx) * k;
      ry += pry + (O.ry - pry) * k;
      rz += prz + (O.rz - prz) * k;
      sy *= psy + (O.sy - psy) * k;
    } else {
      gaitMove(gait, A, t, w, still, unit, sc, air);
      dy += O.dy;
      rx += O.rx;
      ry += O.ry;
      rz += O.rz;
      sy *= O.sy;
    }

    // ---- 轉身遲少少 + 轉彎傾、加速／急停傾（彈簧：過頭少少再定返）----
    if (!probe) {
      const par = g.parent;
      const yawNow = A.bry + (par ? par.rotation.y : 0);
      if (snap || par !== A.par || Number.isNaN(A.yaw) || state === 'held' || state === 'ride') {
        A.yawLag = 0;
        A.lp = A.lpV = A.lr = A.lrV = 0;
      } else if (dt > 0) {
        A.yawLag = wrapA(A.yawLag - wrapA(yawNow - A.yaw));
        if (A.yawLag > 2.6) A.yawLag = 2.6;
        else if (A.yawLag < -2.6) A.yawLag = -2.6;
        A.yawLag *= Math.exp(-dt * YAW_FOLLOW * (0.7 + 0.6 * w)); // 行緊轉得快啲
        // 身傾目標：轉彎（yawLag 大 = 轉緊好急）向內側、加速向前、減速向後
        const turn = Math.max(-1, Math.min(1, -A.yawLag * 1.6));
        const lrT = turn * 0.13 * (0.3 + 0.7 * w) * (air ? 1.6 : 1);
        const lpT = Math.max(-1, Math.min(1, A.mvVel * 0.35)) * (gait === 'slither' ? 0 : 0.14);
        // 半隱式歐拉；欠阻尼 = 定落嚟前有少少過頭（follow-through）
        const K = 90, C = 9, h = Math.min(dt, 1 / 30);
        A.lrV += (K * (lrT - A.lr) - C * A.lrV) * h;
        A.lr += A.lrV * h;
        A.lpV += (K * (lpT - A.lp) - C * A.lpV) * h;
        A.lp += A.lpV * h;
      }
      A.par = par;
      A.yaw = yawNow;
      ry += A.yawLag;
      rz += A.lr;
      rx -= A.lp;
    }

    // 企定嘅小動作（權重 fw：淡入淡出）
    if (fid && A.fw > 0.001) {
      const [kind, k] = fid;
      const fs = probe ? 1 : A.fw;
      const e = env(k) * fs;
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
        dy += unit * 0.12 * arc(p) * fs;
        sy *= 1 + (0.1 * arc(p) - 0.13 * Math.max(0, 1 - Math.min(p, 1 - p) / 0.12)) * fs;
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
        rx -= 0.2 * Math.sin(Math.min(1, k * 1.2) * Math.PI) * fs;
        sy *= 1 - 0.06 * e;
      } else if (kind === 'spin') {
        dy += unit * 0.08 * arc(k) * fs;
        ry += TAU * smooth(k) * dir * fs;
      } else if (kind === 'sniff') {
        // 低頭嗅地，嗅幾下
        rx -= (0.16 + 0.03 * Math.sin(k * 40)) * e;
        ry += 0.12 * Math.sin(k * TAU * 1.5) * dir * e;
        dy -= unit * 0.015 * e;
      } else if (kind === 'shake') {
        // 好似狗仔甩水：快快左右扭、越嚟越細
        const d = Math.exp(-3 * k);
        rz += 0.16 * Math.sin(k * 55) * d * e;
        ry += 0.08 * Math.sin(k * 55 + 1.2) * d * e;
        sy *= 1 + 0.03 * Math.sin(k * 110) * e;
      }
    }

    // 跳：蹲（預備）→ 彈起拉長 → 落地壓扁 → 彈返 → 定
    if (jumpK >= 0) {
      const k = jumpK;
      if (k < 0.18) {
        const p = k / 0.18;
        sy *= 1 - 0.2 * Math.sin(p * Math.PI * 0.5);
        rx += 0.06 * p; // 蹲低嗰陣頭低少少
      } else if (k < 0.7) {
        const p = (k - 0.18) / 0.52;
        dy += unit * 0.42 * arc(p);
        sy *= 1 + 0.16 * (1 - p) - 0.04 + 0.08 * p * p;
        rx -= 0.12 * Math.sin(p * Math.PI) * (p < 0.5 ? 1 : -0.6);
      } else {
        const p = (k - 0.7) / 0.3;
        sy *= 1 + 0.2 * landCurve(p);
        dy += unit * 0.03 * Math.max(0, landCurve(p));
      }
    }
    // 半空（主人跳緊）：慢慢拉長少少；落地：壓扁 → 彈返 → 定
    if (state === 'air') sy *= 1 + 0.08 * smooth((t - A.airAt) / 0.15);
    if (landK >= 0) {
      const amp = 0.12 + 0.1 * A.landBig;
      sy *= 1 + amp * landCurve(landK);
      rx += 0.05 * A.landBig * Math.max(0, -landCurve(landK));
    }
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

    // ---- 特效事件（src/petVfx.js；冇開就連計都唔計）----
    if (probe || snap || !petVfxOn()) return;
    // ✨ Eternal 專屬光環（src/data/eternalVfx.js）：每 0.15 秒出一次，抱住都有
    A.etT += dt;
    if (A.etT > 0.15) {
      A.etT = Math.min(A.etT - 0.15, 0.15);
      A.vfxHeld = state === 'held'; // 抱住：淨係粒子，唔畫光環（第一身就喺鏡頭前面）
      if (eternalFxOf(g, A)) petFx(g, AURA, A);
    }
    if (state === 'held') return;
    if (!air && gait !== 'slither' && gait !== 'hop' && w > 0.35) {
      // 落腳：sin(ph) 過零（b 最低）
      const s = Math.sin(O.ph) >= 0 ? 1 : -1;
      if (A.stepS !== 0 && s !== A.stepS) petFx(g, STEP, A);
      A.stepS = s;
    } else A.stepS = 0;
    if (gait === 'hop' && w > 0.35 && O.hp >= 0) {
      if (A.hopP < 0.7 && O.hp >= 0.7) petFx(g, LAND, A);
      A.hopP = O.hp;
    }
    if (jumpK >= 0 && !air) {
      if (A.jumpFx === 0 && jumpK >= 0.18) { A.jumpFx = 1; petFx(g, JUMP, A); }
      if (A.jumpFx === 1 && jumpK >= 0.7) { A.jumpFx = 2; petFx(g, LAND, A); }
    } else if (jumpK < 0) A.jumpFx = 0;
    if (landK >= 0 && !air && A.landAt > A.lastFxLand) {
      A.lastFxLand = A.landAt;
      petFx(g, A.landBig > 0.6 ? BIGLAND : LAND, A);
    }
    if (happyK >= 0) {
      if (A.happyFx === 0 || happyK - A.happyFx > 0.16) { A.happyFx = happyK + 1e-4; petFx(g, HAPPY, A); }
    } else {
      A.happyFx = 0;
      A.vfxHappyRoar = false;
    }
    if (fid && fid[0] === 'special' && A.fw > 0.5) {
      const slot = A.force && t - A.force.t0 < 20 ? -2 - A.force.t0 : A.fSlot;
      if (A.sigSlot !== slot) { A.sigSlot = slot; petFx(g, SIG_START, A); }
      else petFx(g, SIG, A);
    } else if (!fid || fid[0] !== 'special') A.sigSlot = -1;
    A.fxT += dt;
    if (A.fxT > 0.22) {
      A.fxT -= 0.22;
      if (w > 0.4 && gait === 'swim') {
        if (hash(t * 3 + A.seed) < 0.45) petFx(g, SWIM, A);
      } else if (w > 0.4 && (gait === 'fly' || gait === 'float')) petFx(g, FLY, A);
      if (ud.petRarity && TOP_RARITY.has(ud.petRarity) && hash(t + A.seed * 13) < 0.45) petFx(g, SHIMMER, A);
    }
  };
  return g;
}
