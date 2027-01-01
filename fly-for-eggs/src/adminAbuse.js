// 📢 Fly for Eggs ADMIN ABUSE（小朋友 2027-01-01，Issue #41：「admin abuse to ... the fly for eggs」）
// 同 Animal Rescue 嗰個一樣（src/adminAbuse.js）：逢星期日（本地時間）第一次入遊戲就開始一場 30 分鐘、預先寫好嘅劇本
//   冇伺服器：每個存檔自己計時間 —— state.aa = { key: 嗰日, start: 開始時間（毫秒）, date: 用邊份劇本, done: [一次性 step 做咗] }
//   中途 reload：照計返由 start 起過咗幾耐繼續；完咗再 reload 唔會再嚟（同一日）
// 劇本（at = 開始後幾多秒）：
//   say：🍕 Afreaky 講嘢（dur 秒）
//   boost：{ kind, x }（boosts.js：money／luck／divine／tokens），dur 秒（'rest' = 去到完場）
//   weather：'fireworks' | 'y2027' | 'dragon'（或者任何變異 id）→ 變異天氣（✋ 揸住寵物會中），dur 秒
//   fly：🐉 Fly Event（x = 🧧 倍數），dur 秒
//   gift：{ egg: 'lucky'|'dragon'|'divine' } 或 { tokens: n } 或 { charm: id }（每個存檔一次）
//   finale：大結局煙花 show
// 冇嗰日嘅劇本 → 用最近（之前）嗰份 → 之後每個星期日都有得玩
// 測試：ffe.aa.start()、ffe.aa.skip(秒)、ffe.aa.stop()、ffe.aa.reset()、ffe.aa.status()
import { state } from './state.js';
import { AA_LENGTH, AA_DAY, AA_EXTRA_DAYS, MUTATIONS } from './data/balance.js';
import { aaBoosts, BOOST_INFO } from './boosts.js';
import { isTouch } from './input.js';

const REST = 'rest';
const AF = '🍕 Afreaky';

// 🎆 2027-01-03（星期日）：第一場 Fly for Eggs Admin Abuse —— 新年 + 🐉 龍
const AA_JAN_3 = [
  { at: 0, say: 'WELCOME to the FIRST EVER Fly for Eggs ADMIN ABUSE!!! 🎆 HAPPY NEW YEAR 2027!', dur: 6 },
  { at: 7, say: "Let's start with some LUCK and MONEY...", dur: 4 },
  { at: 11, boost: { kind: 'luck', x: 2 }, dur: 300 },
  { at: 11, boost: { kind: 'money', x: 2 }, dur: 600 },
  { at: 12, say: 'There you go! 🍀 Egg Luck x2 and 💰 Money x2!', dur: 4 },
  { at: 25, say: 'Now... hold out your pets (🎒 Bag → ✋ Hold). Something is coming in the sky...', dur: 6 },
  { at: 33, weather: 'fireworks', dur: 180, label: '🎇 Fireworks Weather' },
  { at: 34, say: 'FIREWORKS WEATHER!!! 🎇 Your pets can get the new FIREWORKS mutation!', dur: 6 },
  { at: 220, say: 'Here, a present for everyone!', dur: 4 },
  { at: 224, gift: { egg: 'dragon' }, label: '🐉 Dragon Egg' },
  { at: 226, say: 'A free 🐉 DRAGON EGG! Look in your 🎒 Bag. Put it on your plot!', dur: 6 },
  { at: 245, say: 'OK it is time for... the DRAGON FLY FRENZY!!!', dur: 5 },
  { at: 250, fly: { x: 2 }, dur: 480, label: '🐉 Dragon Fly Frenzy (🧧 x2)' },
  { at: 252, say: 'Follow the New Year Dragon! Fly through the rings for DOUBLE 🧧 Dragon Tokens!', dur: 6 },
  { at: 262, say: 'Press E in the Hub (or tap the 🐉 FLY button at the top) to join!', dur: 6 },
  { at: 420, say: 'Spend your 🧧 in the Dragon Shop (K) — there are 15 NEW festival pets!', dur: 6 },
  { at: 600, say: 'Did you get a ✨ Divine from a Lantern Egg yet? 👀', dur: 5 },
  { at: 735, say: 'Next weather...', dur: 3 },
  { at: 740, weather: 'y2027', dur: 180, label: '🎆 2027 Weather' },
  { at: 741, say: '🎆 2027 WEATHER! The 2027 mutation is x6 money!!!', dur: 6 },
  { at: 745, boost: { kind: 'divine', x: 3 }, dur: 600 },
  { at: 750, say: 'And ✨ DIVINE LUCK x3 for the next 10 minutes! Go up to 🐉 Dragon Peaks and 🪙 Dragon Midas!', dur: 7 },
  { at: 930, say: 'Here is another present!', dur: 4 },
  { at: 934, gift: { charm: 'y2027' }, label: '🎆 2027 Charm' },
  { at: 936, say: 'A free 🎆 2027 Charm! Hold a pet and use it in the 🧧 Dragon Shop!', dur: 6 },
  { at: 960, say: 'Now the BIGGEST one... 🐉', dur: 4 },
  { at: 965, weather: 'dragon', dur: 180, label: '🐉 Dragon Weather' },
  { at: 966, say: '🐉 DRAGON WEATHER!!! The DRAGON mutation is x8 money — the best one!', dur: 6 },
  { at: 1160, boost: { kind: 'luck', x: 3 }, dur: 300 },
  { at: 1161, say: 'Egg Luck x3! 🍀', dur: 4 },
  { at: 1200, fly: { x: 3 }, dur: 300, label: '🐉 Dragon Fly Frenzy (🧧 x3)' },
  { at: 1201, say: 'DRAGON FLY FRENZY AGAIN... TRIPLE 🧧 TOKENS!!!', dur: 6 },
  { at: 1505, say: 'Almost done... one last present. A really good one.', dur: 5 },
  { at: 1512, gift: { egg: 'divine' }, label: '✨ Divine Dragon Egg' },
  { at: 1514, say: '✨ A DIVINE DRAGON EGG FOR EVERYONE!!! Check your 🎒 Bag!', dur: 7 },
  { at: 1560, finale: true, dur: REST, label: '🎆 New Year Finale' },
  { at: 1560, weather: 'y2027', dur: REST, label: '🎆 2027 Weather' },
  { at: 1560, boost: { kind: 'money', x: 3 }, dur: REST },
  { at: 1560, boost: { kind: 'luck', x: 3 }, dur: REST },
  { at: 1562, say: '🎆 NEW YEAR FINALE! Money x3, Luck x3 and 2027 weather until the end!', dur: 7 },
  { at: 1780, say: 'Thanks for playing! See you next Sunday! 👋', dur: 10 },
];

export const AA_SCRIPTS = { '2027-01-03': AA_JAN_3 };

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function scriptFor(date) {
  if (AA_SCRIPTS[date]) return AA_SCRIPTS[date];
  const keys = Object.keys(AA_SCRIPTS).sort();
  const before = keys.filter((k) => k <= date);
  return AA_SCRIPTS[(before.length ? before[before.length - 1] : keys[0])];
}
const steps = () => scriptFor(state.aa?.date || dayKey());
const endOf = (st) => (st.dur === REST ? AA_LENGTH : st.at + (st.dur || 0));

export function aaRunning(now = Date.now()) {
  const a = state.aa;
  if (!a || !a.start || a.stopped) return false;
  const el = (now - a.start) / 1000;
  return el >= 0 && el < AA_LENGTH;
}
export const aaElapsed = (now = Date.now()) => (state.aa?.start ? (now - state.aa.start) / 1000 : 0);

// ---------- HUD ----------
let els = null;
function hud() {
  if (els) return els;
  const css = document.createElement('style');
  css.textContent = `
#aa-pill { font-weight: 800; color: #fff; padding: 5px 14px; border-radius: 99px; white-space: nowrap; background: linear-gradient(90deg, rgba(213, 0, 0, 0.92), rgba(255, 145, 0, 0.92)); border: 2px solid #ffd740; animation: aa-glow 2.6s ease-in-out infinite; font-variant-numeric: tabular-nums; }
@keyframes aa-glow { 50% { box-shadow: 0 0 16px rgba(255, 180, 0, 0.8); } }
body:not(.touch-aa) #aa-pill { position: fixed; top: 58px; left: 50%; transform: translateX(-50%); z-index: 29; font-size: 15px; }
body.flying #aa-pill { display: none; }
#aa-say { position: fixed; top: 126px; left: 50%; transform: translateX(-50%); z-index: 29; max-width: min(640px, 92vw); padding: 10px 18px; border-radius: 16px; background: rgba(12, 18, 40, 0.88); border: 2px solid #ffd740; color: #fff; font: 600 16px var(--font, Fredoka, sans-serif); text-align: center; pointer-events: none; transition: opacity 0.4s; }
#aa-say b { color: #ffd740; }
#aa-say.off { opacity: 0; }
#aa-acts { position: fixed; top: 97px; left: 50%; transform: translateX(-50%); z-index: 28; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; max-width: 60vw; pointer-events: none; }
body.flying #aa-acts { display: none; }
body.touch-aa #aa-acts { display: none; }
#aa-acts span { padding: 3px 10px; border-radius: 10px; background: rgba(12, 18, 40, 0.8); border: 1px solid rgba(255, 215, 64, 0.6); color: #fff3c4; font: 600 13px var(--font, Fredoka, sans-serif); }
body.flying #aa-say { top: 150px; }
`;
  document.head.appendChild(css);
  const pill = document.createElement('div');
  pill.id = 'aa-pill';
  pill.className = 'glass';
  pill.hidden = true;
  const say = document.createElement('div');
  say.id = 'aa-say';
  say.className = 'off';
  const acts = document.createElement('div');
  acts.id = 'aa-acts';
  document.body.append(say, acts);
  els = { pill, say, acts, sayUntil: 0 };
  return els;
}

// ---------- 每格 ----------
// ctx：{ calm（可以開始未）, say(text), weather(kind, seconds, label), fly(seconds, x, label), gift(g, label), finale(on), banner, sound }
let applied = { weather: -1, fly: -1, finale: false };
let saidUpTo = -1;
let wasRunning = false;
export function updateAdminAbuse(ctx) {
  const E = hud();
  const now = Date.now();
  const today = dayKey();
  const isDay = new Date().getDay() === AA_DAY || AA_EXTRA_DAYS.includes(today);
  // 自動開始：星期日、今日未玩過
  if (!aaRunning(now) && isDay && state.aa?.key !== today && ctx.calm) startAA(today);
  const run = aaRunning(now);
  if (!run) {
    aaBoosts.length = 0;
    if (wasRunning) {
      wasRunning = false;
      E.pill.hidden = true;
      E.acts.innerHTML = '';
      if (applied.weather >= 0) ctx.weather(null, 0);
      if (applied.fly >= 0) ctx.fly(0, 1);
      if (applied.finale) ctx.finale(false);
      applied = { weather: -1, fly: -1, finale: false };
      ctx.banner?.('📢 Admin Abuse is over!', 'Thanks for playing! See you next Sunday 👋', '#ffd740');
    }
    return;
  }
  if (!wasRunning) {
    wasRunning = true;
    // reload 中途：之前講過嘅嘢唔再講
    saidUpTo = Math.floor(aaElapsed(now)) - 2;
    if (isTouch) {
      // 📱 手機：放入左上嗰條直行（topbar）
      document.body.classList.add('touch-aa');
      const bar = document.getElementById('topbar');
      if (bar && E.pill.parentElement !== bar) bar.prepend(E.pill);
    } else if (!E.pill.parentElement) document.body.appendChild(E.pill);
  }
  const el = aaElapsed(now);
  const list = steps();
  state.aa.done ??= [];
  aaBoosts.length = 0;
  let weather = -1;
  let flyI = -1;
  let finale = false;
  const actLabels = [];
  list.forEach((st, i) => {
    const active = el >= st.at && el < endOf(st);
    if (st.say && el >= st.at && st.at > saidUpTo && el < st.at + 3) {
      saidUpTo = st.at;
      E.say.innerHTML = `<b>${AF}:</b> ${st.say}`;
      E.say.classList.remove('off');
      E.sayUntil = now + (st.dur || 4) * 1000;
      ctx.sound?.('blip');
    }
    if (st.gift && el >= st.at && !state.aa.done.includes(i)) {
      state.aa.done.push(i);
      if (el < st.at + 120) ctx.gift(st.gift, st.label); // 好耐之前（例如 reload 隔咗好耐）就唔俾
    }
    if (!active) return;
    if (st.boost) {
      aaBoosts.push({ kind: st.boost.kind, x: st.boost.x, label: 'aa' });
      const inf = BOOST_INFO[st.boost.kind];
      actLabels.push(`${inf?.emoji || '⭐'} ${inf?.name || st.boost.kind} ×${st.boost.x}`);
    }
    if (st.weather) weather = i;
    if (st.fly) flyI = i;
    if (st.finale) finale = true;
    if (st.label && !st.gift) actLabels.push(st.label);
  });
  if (E.sayUntil && now > E.sayUntil) {
    E.sayUntil = 0;
    E.say.classList.add('off');
  }
  // 天氣／Fly Event：有變先叫（reload 中途都會接返，用剩低嘅秒數）
  if (weather !== applied.weather) {
    applied.weather = weather;
    if (weather >= 0) {
      const st = list[weather];
      ctx.weather(st.weather, endOf(st) - el, st.label);
    } else ctx.weather(null, 0);
  }
  if (flyI !== applied.fly) {
    applied.fly = flyI;
    if (flyI >= 0) {
      const st = list[flyI];
      ctx.fly(endOf(st) - el, st.fly.x || 1, st.label);
    } else ctx.fly(0, 1);
  }
  if (finale !== applied.finale) {
    applied.finale = finale;
    ctx.finale(finale);
  }
  const left = Math.max(0, AA_LENGTH - el);
  const t = `📢 ADMIN ABUSE · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
  E.pill.hidden = false;
  if (E.pill.textContent !== t) E.pill.textContent = t;
  const html = actLabels.map((l) => `<span>${l}</span>`).join('');
  if (E.acts.dataset.h !== html) {
    E.acts.dataset.h = html;
    E.acts.innerHTML = html;
  }
}

function startAA(today, date = null) {
  state.aa = { key: today, start: Date.now(), date: date || today, done: [] };
  applied = { weather: -1, fly: -1, finale: false };
  saidUpTo = -1;
}

// 🛠️ AP／測試
export const aaControls = {
  start(date = '2027-01-03') {
    startAA(dayKey(), date);
    wasRunning = false;
  },
  skip(sec = 60) {
    if (state.aa?.start) state.aa.start -= sec * 1000;
  },
  stop() {
    if (state.aa) state.aa.stopped = true;
  },
  reset() {
    state.aa = null;
  },
  status() {
    return { running: aaRunning(), elapsed: Math.round(aaElapsed()), aa: state.aa, boosts: [...aaBoosts] };
  },
};
export const aaMutationName = (id) => MUTATIONS.find((m) => m.id === id)?.name || id;
