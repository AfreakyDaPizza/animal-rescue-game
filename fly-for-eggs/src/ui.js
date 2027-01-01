// 🎮 HUD（Animal Rescue HUD v2 款：深藍磨砂玻璃 + Fredoka）+ 全部面板（商店、Profile、Pets、Index、Quests、AP）
import { BOSS_EMOJIS, WINGS, WEIGHTS, PLOTS, RARITIES, BIOMES, BIOME_CLOUDS, SELL_SECONDS, SKIN_IDS, SKIN_BASE_TICKETS, SKIN_TICKET_STEP, rarityOf, recommendedWeight, recommendedKg, fallSpeedKg, FALL_SPEED, JUMP_POWER_PER_BAR, WEIGHT_KG_PER_BAR } from './data/balance.js';
import { ensureQuests, questDef, questText, questsReady } from './quests.js';
import { MUTATIONS, BAG_MAX, DRAGON_SHOP, NY_EGG_ODDS } from './data/balance.js';
import { flyEventNow } from './flyEvent.js';
import { activeBoosts, BOOST_INFO } from './boosts.js';
import { aaRunning, aaElapsed } from './adminAbuse.js';
import { petMoney, mutationText, mutationOf } from './mutations.js';
import { kgText } from './eggs.js';
import { profileHtml, updateProfileLive } from './profile.js';
import { setMusicVolume } from '../../src/sound.js';
import { INDEX_MILESTONES, PLOT_SKINS } from './data/balance.js';
import { totalPets, foundPets, rewardsReady, plotSkinOf } from './indexRewards.js';
import { PETS, PET_EMOJI } from './data/pets.js';
import { state, saveInfo } from './state.js';
import { short, money } from './kit.js';
import { RANGER_SKINS } from '../../src/skins.js';
import { checkPassword } from '../../src/adminGate.js';
import { wingIcon } from './wings.js';
import { FFE_TRAILS, WINGS_UPDATE_DATE } from './data/balance.js';
import { itemLocked, isWingsUpdateOpen, wingsUpdateDateOpen, COMING_TEXT } from './wingsUpdate.js'; // 🐉☄️ 1 月 9 號更新
import { isTouch } from './input.js';

const $ = (s, r = document) => r.querySelector(s);
let api = null; // main.js 俾：買嘢、賣嘢、傳送…
let hudEls = null;

export const skinCost = (id) => SKIN_BASE_TICKETS + SKIN_TICKET_STEP * Math.max(0, SKIN_IDS.indexOf(id)); // 🎟️ Skin Tickets
export const SHOP_SKINS = () => [RANGER_SKINS[0], ...SKIN_IDS.map((id) => RANGER_SKINS.find((s) => s.id === id)).filter(Boolean)];
// 📖 Index 獎勵皮膚（唔賣，孵夠寵物先有）
export const REWARD_SKINS = () => INDEX_MILESTONES.filter((m) => m.skin).map((m) => ({ ...RANGER_SKINS.find((s) => s.id === m.skin), need: m.need })).filter((s) => s.id);

const BUTTONS = [
  { id: 'profile', icon: '📋', label: 'Profile', key: 'P' },
  { id: 'bag', icon: '🎒', label: 'Bag', key: 'B' },
  { id: 'pets', icon: '🥚', label: 'Pets', key: 'H' },
  { id: 'index', icon: '📖', label: 'Index', key: 'I' },
  { id: 'quests', icon: '📜', label: 'Quests', key: 'J' },
  { id: 'dragon', icon: '🧧', label: 'Dragon Shop', key: 'K' },
  { id: 'hide', icon: '👁️', label: 'Hide pets', key: '' },
  { id: 'slow', icon: '🐇', label: 'Low jump', key: 'C' },
  { id: 'mute', icon: '🔊', label: 'Sound', key: 'M' },
  { id: 'ap', icon: '🛠️', label: 'AP', key: 'Q' },
  { id: 'help', icon: '❔', label: 'Help', key: '' },
];

export function createHud(a) {
  api = a;
  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.innerHTML = `
    <!-- 🎮 HUD v3（小朋友 Issue #41 2026-12-21：「make the HUD better … only the jump power and weight」）
         左上：💰 錢膠囊；左下：⚡ Jump Power + ⚖️ Weight 兩格（貨幣盒）+ 🦘 跳數；儲緊（彈床／食嘢）先喺正中下面出大 bar -->
    <div id="hud-left">
      <div id="moneybox" class="glass"><span class="mb-ic">💰</span><b id="h-money">$0</b><small id="h-mps">+$0/s</small><span class="mb-tix" id="h-tix" title="Skin Tickets">🎟️ 0</span></div>
    </div>
    <div id="hud-bl">
      <div id="jumpbox" class="glass" title="Air jumps left (+1 every 20 s up in the sky, all back in the Hub)"><span class="jb-ic">🦘</span><div id="h-pips" class="pips"></div><b id="h-jumps">8</b><span class="st-dim">/<span id="h-jmax">8</span></span><small id="h-refill" class="st-refill"></small></div>
      <div id="stats" class="glass">
        <div class="cur cur-jp"><span class="cur-ic">⚡</span><div class="cur-txt"><span class="cur-lbl">Jump Power</span><span class="cur-val"><b id="h-jp">0</b><small>/ <span id="h-jpmax">60</span></small></span><span class="cur-sub" id="h-wing">🪵 Wood Wings</span></div></div>
        <div class="cur cur-kg"><span class="cur-ic">⚖️</span><div class="cur-txt"><span class="cur-lbl">Weight</span><span class="cur-val"><b id="h-kg">40</b><small>/ <span id="h-kgmax">68</span> kg</small></span><span class="cur-sub"><span id="h-weight">Basic</span> · falls <span id="h-fall">20</span> m/s</span></div></div>
      </div>
    </div>
    <!-- 🤸🍔 儲緊先出：正中下面嘅大 bar（彈床 = Jump Power、野餐墊 = Weight） -->
    <div id="trainbar" class="glass" hidden><div class="tb-top"><span class="tb-ic" id="tb-ic">⚡</span><b id="tb-title">Jump Power</b><span class="tb-val" id="tb-val">0 / 60</span></div><div class="tb-bar"><i id="tb-fill"></i><span id="tb-pct"></span></div><div class="tb-sub" id="tb-sub"></div></div>
    <div id="topbar"><div id="daynight" class="glass"><span id="dn-ic">☀️</span><span id="dn-text">Eggs refresh in 2:30</span></div><div id="evt" class="glass"></div></div>
    <div id="buttons">${BUTTONS.map((b) => `<button class="hb glass" data-b="${b.id}" title="${b.label}${b.key ? ` (${b.key})` : ''}"><span class="hb-ic">${b.icon}</span><span class="hb-label">${b.label}</span>${b.key ? `<kbd>${b.key}</kbd>` : ''}</button>`).join('')}</div>
    <div id="altimeter" class="glass"><div class="alt-track"><div id="alt-clouds"></div><div id="alt-me">🙂</div><div id="alt-lion">🦁</div></div><div class="alt-label" id="alt-label">🏝️ Hub</div></div>
    <div id="carry" class="glass" hidden></div>
    <div id="prompt" class="glass" hidden></div>
    <div id="tip" class="glass" hidden><div class="tip-step"></div><div class="tip-text"></div><button class="tip-skip">Skip tutorial</button></div>
    <div id="toasts"></div>
    <div id="banner" hidden></div>
    <div id="boss-warn" hidden></div>
    <div id="vignette"></div>
    <div id="help" class="glass" hidden></div>
    <div id="panel" hidden><div class="pn-card"><header><h2 id="pn-title"></h2><button class="pn-x" aria-label="Close">✕</button></header><div id="pn-body"></div></div></div>`;
  document.body.appendChild(hud);
  // 📱 手機：跳數、貨幣盒、日夜／活動全部排喺左上錢膠囊下面（一條直行，唔會疊埋）
  if (isTouch) $('#hud-left').append($('#hud-bl'), $('#topbar'));
  hudEls = {
    money: $('#h-money'), mps: $('#h-mps'), jp: $('#h-jp'), jpmax: $('#h-jpmax'), jumps: $('#h-jumps'), jmax: $('#h-jmax'), pips: $('#h-pips'), refill: $('#h-refill'),
    wing: $('#h-wing'), weight: $('#h-weight'), prompt: $('#prompt'), carry: $('#carry'), bossWarn: $('#boss-warn'), vignette: $('#vignette'),
    altMe: $('#alt-me'), altLion: $('#alt-lion'), altClouds: $('#alt-clouds'), altLabel: $('#alt-label'), tix: $('#h-tix'), kg: $('#h-kg'), kgmax: $('#h-kgmax'), tb: $('#trainbar'), tbIc: $('#tb-ic'), tbTitle: $('#tb-title'), tbVal: $('#tb-val'), tbFill: $('#tb-fill'), tbPct: $('#tb-pct'), tbSub: $('#tb-sub'), fall: $('#h-fall'), evt: $('#evt'), dnIc: $('#dn-ic'), dnText: $('#dn-text'), dn: $('#daynight'),
  };
  // 高度計：每區嘅雲（細線）+ 區名
  const open = BIOMES.filter((b) => b.open && BIOME_CLOUDS[b.id]);
  const lastC = BIOME_CLOUDS[open[open.length - 1].id];
  const top = lastC[lastC.length - 1].y + 30;
  hudEls.altTop = top;
  hudEls.altClouds.innerHTML = open.map((b) => {
    const cs = BIOME_CLOUDS[b.id];
    return cs.map((c, i) => `<span class="tick" style="bottom:${(c.y / top) * 100}%"></span>`).join('') + `<span class="bm" style="bottom:${(cs[0].y / top) * 100}%">${b.emoji}</span>`;
  }).join('');
  hud.querySelectorAll('.hb').forEach((b) => b.addEventListener('click', () => onButton(b.dataset.b)));
  $('.pn-x').addEventListener('click', closePanel);
  // 📋 Profile：Music Volume 拉桿
  $('#pn-body').addEventListener('input', (e) => {
    const el = e.target.closest('input[data-vol]');
    if (!el) return;
    setMusicVolume(Number(el.value) / 100);
    el.style.setProperty('--v', `${el.value}%`);
    const out = el.parentElement.querySelector('output');
    if (out) out.textContent = `${el.value}%`;
  });
  $('#pn-body').addEventListener('keydown', (e) => {
    if (e.target.matches?.('input[type="range"]')) e.stopPropagation();
  });
  $('#panel').addEventListener('pointerdown', (e) => e.target.id === 'panel' && closePanel());
  $('.tip-skip').addEventListener('click', () => api.skipTutorial());
  showHelp(!isTouch && !localStorageFlag('help-seen'));
  return hud;
}

function localStorageFlag(name) {
  try {
    const v = localStorage.getItem(`fly-for-eggs-${name}`);
    localStorage.setItem(`fly-for-eggs-${name}`, '1');
    return !!v;
  } catch {
    return true;
  }
}

function showHelp(on) {
  const h = $('#help');
  h.hidden = !on;
  if (!on) return;
  h.innerHTML = isTouch
    ? `<b>🎮 Controls</b><div>🕹️ Left stick: walk</div><div>⬆ JUMP: jump (again in the air!)</div><div>E USE: grab eggs, shops</div><div>👆 Drag the screen: look around</div><button class="btn small">OK!</button>`
    : `<b>🎮 Controls</b><div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk</div><div><kbd>Space</kbd> jump (again in the air!)</div><div><kbd>E</kbd> grab eggs, open shops</div><div>🖱️ Click the game, then move the mouse to look</div><div>🖱️ Or hold a mouse button and drag to look</div><div>🖱️ Wheel: zoom · <kbd>Esc</kbd>: free the mouse for the buttons</div><button class="btn small">OK!</button>`;
  h.querySelector('button').onclick = () => (h.hidden = true);
}

function onButton(id) {
  document.activeElement?.blur?.(); // 🐛 撳完掣唔好留住 focus（唔係撳 Space 跳會變咗再撳一次個掣）
  api.click();
  if (id === 'profile') togglePanel('profile');
  else if (id === 'pets') togglePanel('pets');
  else if (id === 'bag') togglePanel('bag');
  else if (id === 'index') togglePanel('index');
  else if (id === 'quests') togglePanel('quests');
  else if (id === 'dragon') togglePanel('dragon');
  else if (id === 'ap') togglePanel('ap');
  else if (id === 'hide') {
    state.hidePets = !state.hidePets;
    toast(state.hidePets ? '👁️ Pets hidden' : '👁️ Pets shown');
  } else if (id === 'slow') {
    state.lowJump = !state.lowJump;
    toast(state.lowJump ? '🐇 Low jump ON (small hops)' : '🐇 Low jump OFF');
  } else if (id === 'mute') {
    const m = api.toggleMute();
    toast(m ? '🔇 Sound off' : '🔊 Sound on');
  } else if (id === 'help') showHelp($('#help').hidden);
  refreshButtons();
}
export function refreshButtons() {
  const set = (id, on, icon) => {
    const b = document.querySelector(`.hb[data-b="${id}"]`);
    if (!b) return;
    b.classList.toggle('on', !!on);
    if (icon) b.querySelector('.hb-ic').textContent = icon;
  };
  set('hide', state.hidePets, state.hidePets ? '🙈' : '👁️');
  set('slow', state.lowJump);
  set('mute', api.isMuted(), api.isMuted() ? '🔇' : '🔊');
}

// ---------------- 每格：數值 ----------------
let shownMoney = 0;
export function updateHud(P, { E: evNow, mps, dt, boss, bosses, here, dn }) {
  const E = hudEls;
  shownMoney += (state.money - shownMoney) * Math.min(1, dt * 8);
  if (Math.abs(state.money - shownMoney) < 1) shownMoney = state.money;
  E.money.textContent = money(shownMoney);
  E.mps.textContent = `+${money(mps)}/s`;
  const wing = WINGS[state.wing - 1];
  E.jp.textContent = short(state.jumpPower);
  E.jpmax.textContent = short(wing.maxPower);
  E.jumps.textContent = P.jumpsLeft;
  E.jmax.textContent = wing.jumps;
  const pipKey = `${P.jumpsLeft}/${wing.jumps}`;
  if (E.pips.dataset.k !== pipKey) {
    E.pips.dataset.k = pipKey;
    E.pips.innerHTML = Array.from({ length: wing.jumps }, (_, i) => `<i class="${i < P.jumpsLeft ? 'on' : ''}"></i>`).join('');
  }
  E.refill.textContent = P.jumpsLeft < wing.jumps && P.pos.y >= 3 ? `+1 in ${Math.ceil(20 - P.refillT)}s` : '';
  E.wing.textContent = `${wingIcon(state.wing)} ${wing.name} Wings`;
  E.weight.textContent = `🍔 ${WEIGHTS[state.weight - 1].name}`;
  const cap = WEIGHTS[state.weight - 1].kg;
  E.kg.textContent = Math.round(state.weightKg);
  E.kgmax.textContent = cap;
  E.fall.textContent = Math.round(fallSpeedKg(state.weightKg));
  updateTrainBar(P, dt, wing, cap);
  E.altLabel.dataset.m = `${Math.max(0, Math.round(P.pos.y))} m`;
  const pct = (y) => `${Math.max(0, Math.min(100, (y / E.altTop) * 100))}%`;
  E.altMe.style.bottom = pct(P.pos.y);
  // 高度計上面嘅 Boss：追緊你嗰隻；冇就係你而家嗰區嗰隻
  const showBoss = boss || (here && bosses.find((b) => b.def.id === here.def.id)) || bosses[0];
  E.altLion.style.bottom = pct(showBoss.model.g.position.y);
  const em = BOSS_EMOJIS[showBoss.def.id] || '👹';
  if (E.altLion.textContent !== em) E.altLion.textContent = em;
  E.altLion.classList.toggle('angry', !!boss);
  E.altLabel.textContent = here ? `${here.def.emoji} ${here.def.name}` : '🏝️ Hub';
  E.bossWarn.hidden = !boss;
  if (boss) {
    const t = `${em} ${boss.def.boss.toUpperCase()} IS CHASING YOU! <b>Jump down!</b>`;
    if (E.bossWarn.dataset.t !== t) E.bossWarn.innerHTML = E.bossWarn.dataset.t = t;
  }
  E.vignette.classList.toggle('on', !!boss);
  E.tix.textContent = `🎟️ ${short(state.tickets || 0)}`;
  // 🌗 日夜倒數
  const m = Math.floor(dn.left / 60);
  const s = Math.floor(dn.left % 60);
  E.dnIc.textContent = dn.isNight ? '🌙' : '☀️';
  E.dnText.textContent = `Eggs refresh in ${m}:${String(s).padStart(2, '0')}`;
  E.dn.classList.toggle('night', dn.isNight);
  // 🌟 變異活動：開緊 = 大色膠囊 + 倒數；冇 = 下一次幾時
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const ev = evNow;
  if (ev) {
    const m = mutationOf(ev.kind || ev.next);
    const txt = ev.kind ? `${m.emoji} ${m.name} EVENT · ${fmt(ev.left)} left · ✋ hold a pet!` : `🌟 Next: ${m.emoji} ${m.name} in ${fmt(ev.nextIn)}`;
    if (E.evt.dataset.t !== txt) {
      E.evt.dataset.t = txt;
      E.evt.textContent = txt;
    }
    E.evt.classList.toggle('on', !!ev.kind);
    E.evt.style.setProperty('--ec', m.color);
  }
  const ixb = document.querySelector('.hb[data-b="index"]');
  if (ixb) ixb.classList.toggle('ping', rewardsReady() > 0);
  const ready = questsReady();
  const qb = document.querySelector('.hb[data-b="quests"]');
  if (qb && qb.dataset.ready !== String(ready)) {
    qb.dataset.ready = ready;
    qb.classList.toggle('ping', ready > 0);
  }
  if (P.carry) {
    E.carry.hidden = false;
    const r = rarityOf(P.carry.rarity);
    E.carry.innerHTML = `🥚 Carrying a <b style="color:${r.color}">${r.id}</b> egg · ⚖️ ${kgText(P.carry.kg || 0)} → take it to your 🟫 plot!`;
  } else E.carry.hidden = true;
}

// 🤸🍔 正中下面嘅大 bar：彈緊彈床（最近 1.6 秒有彈）或者食緊嘢先出，之後淡出
const TB = { kind: null, lastT: -99, t: 0, shownFill: 0, bars: 0 };
function updateTrainBar(P, dt, wing, cap) {
  const E = hudEls;
  TB.t = performance.now() / 1000; // 真時間（慢機都準時收）
  const bounced = P.events.includes('bounce');
  if (bounced) {
    TB.kind = 'jp';
    TB.lastT = TB.t;
  } else if (P.eating) {
    TB.kind = 'kg';
    TB.lastT = TB.t;
  }
  if (P.events.includes('bar') || P.events.includes('kg')) {
    const cur = document.querySelector(P.events.includes('bar') ? '.cur-jp' : '.cur-kg');
    cur?.classList.remove('bump');
    void cur?.offsetWidth;
    cur?.classList.add('bump');
    E.tb.classList.remove('flash');
    void E.tb.offsetWidth;
    E.tb.classList.add('flash');
  }
  const showing = TB.kind && TB.t - TB.lastT < 1.6;
  if (!TB.kind) return;
  E.tb.hidden = false;
  E.tb.classList.toggle('show', !!showing);
  if (!showing) {
    if (TB.t - TB.lastT > 2.2) E.tb.hidden = true;
    return;
  }
  E.tb.dataset.kind = TB.kind;
  let fill;
  let max;
  if (TB.kind === 'jp') {
    max = state.jumpPower >= wing.maxPower;
    fill = max ? 1 : state.bar;
    E.tbIc.textContent = '⚡';
    E.tbTitle.textContent = 'Jump Power';
    E.tbVal.textContent = `${short(state.jumpPower)} / ${short(wing.maxPower)}`;
    E.tbSub.textContent = max ? `MAX for ${wing.name} Wings · buy better wings 🪽 to go higher` : `Full bar = +${JUMP_POWER_PER_BAR} ⚡ · keep bouncing!`;
  } else {
    max = state.weightKg >= cap;
    fill = max ? 1 : state.weightBar || 0;
    E.tbIc.textContent = '🍔';
    E.tbTitle.textContent = 'Weight';
    E.tbVal.textContent = `${Math.round(state.weightKg)} / ${cap} kg`;
    E.tbSub.textContent = max ? `MAX for ${WEIGHTS[state.weight - 1].name} · upgrade on the 🍔 board to eat more` : `Full bar = +${WEIGHT_KG_PER_BAR} kg · falls ${Math.round(fallSpeedKg(state.weightKg))} m/s · keep eating!`;
  }
  // 填 bar 動畫：慢慢追上（滿咗再由 0 開始就即刻跳返）
  if (fill < TB.shownFill - 0.3) TB.shownFill = 0;
  TB.shownFill += (fill - TB.shownFill) * Math.min(1, dt * 10);
  E.tbFill.style.width = `${Math.max(2, TB.shownFill * 100)}%`;
  E.tbPct.textContent = max ? 'MAX' : `${Math.floor(fill * 100)}%`;
  E.tb.classList.toggle('max', max);
}

export function setPrompt(text) {
  const p = hudEls.prompt;
  if (!text) {
    p.hidden = true;
    return;
  }
  p.hidden = false;
  const key = isTouch ? '<kbd>USE</kbd>' : '<kbd>E</kbd>';
  if (p.dataset.t !== text) {
    p.dataset.t = text;
    p.innerHTML = `${key} ${text}`;
  }
}

// ---------------- 彈出字 ----------------
export function toast(text, color = '') {
  const box = $('#toasts');
  const t = document.createElement('div');
  t.className = 'toast glass';
  if (color) t.style.borderColor = color;
  t.innerHTML = text;
  box.appendChild(t);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3100);
}
let bannerT = 0;
export function banner(text, sub = '', color = '#ffd54f', { cls = '', ms = 2800 } = {}) {
  const b = $('#banner');
  b.hidden = false;
  b.className = cls; // ✨ 'divine' = Divine 孵化（金白閃光）
  b.style.setProperty('--c', color);
  b.innerHTML = `<div class="bn-main">${text}</div>${sub ? `<div class="bn-sub">${sub}</div>` : ''}`;
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
  clearTimeout(bannerT);
  bannerT = setTimeout(() => (b.hidden = true), ms);
}

// ---------------- 教學提示 ----------------
export function setTip(step, total, text) {
  const t = $('#tip');
  if (!text) {
    t.hidden = true;
    return;
  }
  t.hidden = false;
  t.querySelector('.tip-step').textContent = `Tutorial ${step}/${total}`;
  if (t.dataset.t !== text) {
    t.dataset.t = text;
    t.querySelector('.tip-text').innerHTML = text;
    t.classList.remove('pop');
    void t.offsetWidth;
    t.classList.add('pop');
  }
}

// ================= 面板 =================
let openKind = null;
export const panelOpen = () => openKind;
export function togglePanel(kind, arg) {
  if (openKind === kind) closePanel();
  else openPanel(kind, arg);
}
export function closePanel() {
  openKind = null;
  $('#panel').hidden = true;
  api.panelChanged(false);
}
export function openPanel(kind, arg) {
  openKind = kind;
  $('#panel').hidden = false;
  $('#panel').dataset.kind = kind;
  api.panelChanged(true);
  renderPanel(arg);
}
export function renderPanel(arg) {
  if (!openKind) return;
  const R = PANELS[openKind];
  if (!R) return;
  // 🐛 Issue #41（「WHY IS AP THE INDEX PAGE」）：面板整唔到（程式錯）嗰陣，以前會留住上一個面板嘅內容 → 撳 AP 見到 Index。
  // 而家一定清走舊內容，出錯就顯示錯誤（console 都有）
  let title;
  let html;
  try {
    ({ title, html } = R(arg));
  } catch (err) {
    console.error('panel', openKind, err);
    title = '⚠️ Oops';
    html = `<p class="pn-note">This panel has a bug (${String(err.message || err).replace(/</g, '&lt;')}). Please tell us on GitHub!</p>`;
  }
  $('#pn-title').innerHTML = title;
  const body = $('#pn-body');
  const scroll = body.scrollTop;
  body.innerHTML = html;
  body.scrollTop = scroll;
  body.querySelectorAll('[data-act]').forEach((el) =>
    el.addEventListener('click', () => {
      api.click();
      api.act(el.dataset.act, el.dataset.arg, el);
      if (openKind) renderPanel(arg);
    }),
  );
  body.querySelector('form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const pw = body.querySelector('input').value;
    if (checkPassword(pw)) {
      state.adminUnlocked = true;
      api.sound('upgrade');
    } else {
      body.querySelector('.ap-err').textContent = '❌ Wrong password';
      api.sound('wrong');
      return;
    }
    renderPanel();
  });
}
// 每秒更新（倒數）
setInterval(() => {
  if (openKind === 'pets' || openKind === 'save' || openKind === 'dragon') renderPanel();
  if (openKind === 'profile') updateProfileLive($('#pn-body'), api.mps());
}, 1000);

const can = (cost) => state.money >= cost;
const buyBtn = (act, arg, cost, label = 'Buy') => `<button class="btn ${can(cost) ? 'go' : 'no'}" data-act="${act}" data-arg="${arg}">${label} · ${money(cost)}</button>`;
const tile = (icon, label, val, sub = '', c = '#80d8ff') => `<div class="tile" style="--c:${c}"><span class="t-ic">${icon}</span><span class="t-val">${val}</span><span class="t-lbl">${label}</span>${sub ? `<span class="t-sub">${sub}</span>` : ''}</div>`;
const fmtTime = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, '0')}s` : `${Math.ceil(s)}s`);

const PANELS = {
  // 🪽 翼店
  wings() {
    const cur = state.wing;
    const rows = WINGS.map((w, i) => {
      const lv = i + 1;
      const owned = lv <= cur;
      const next = lv === cur + 1;
      const locked = !owned && itemLocked(w); // 🐉 1 月 9 號更新
      return `<div class="row-card ${owned ? 'owned' : ''} ${next ? 'next' : ''} ${w.update ? 'wu-new' : ''}" style="--c:${w.color}">
        <div class="rc-ic">${wingIcon(lv)}</div>
        <div class="rc-main"><b>Lv${lv} ${w.name} Wings${w.update ? ' <span class="wu-badge">NEW</span>' : ''}</b><small>×${w.mult} jump · ${w.jumps} jumps · max ⚡ ${short(w.maxPower)} · trampoline ×${w.train}</small></div>
        <div class="rc-act">${owned ? (lv === cur ? '<span class="tag">✔ Wearing</span>' : '<span class="tag dim">Owned</span>') : locked ? `<span class="tag dim">🔒 ${COMING_TEXT}</span>` : next ? buyBtn('buyWing', lv, w.cost) : `<span class="tag dim">🔒 ${money(w.cost)}</span>`}</div>
      </div>`;
    }).join('');
    // ✨ Trails（1 月 9 號更新）：飛嘅時候身後拖住，淨係靚
    const trails = FFE_TRAILS.map((t) => {
      const have = (state.trails || []).includes(t.id);
      const on = state.trail === t.id;
      const act = on ? '<button class="btn" data-act="offTrail">✔ Wearing (take off)</button>'
        : have ? `<button class="btn go" data-act="wearTrail" data-arg="${t.id}">Wear</button>`
        : itemLocked(t) ? `<span class="tag dim">🔒 ${COMING_TEXT}</span>`
        : buyBtn('buyTrail', t.id, t.cost);
      return `<div class="row-card wu-new ${on ? 'owned' : ''}" style="--c:${t.colors[1]}"><div class="rc-ic">${t.emoji}</div><div class="rc-main"><b>${t.name} <span class="wu-badge">NEW</span></b><small>${t.desc}</small><div class="wu-swatch" style="background:linear-gradient(90deg, ${t.colors.join(',')})"></div></div><div class="rc-act">${act}</div></div>`;
    }).join('');
    const soon = isWingsUpdateOpen() ? '' : `<p class="pn-note wu-soon">🐉☄️ <b>${COMING_TEXT}:</b> Aurora Dragon + Celestial Dragon Wings and the Starlight Comet Trail!</p>`;
    return { title: '🪽 Wing Shop', html: `<p class="pn-note">Better wings = jump higher, more jumps in the air, and more ⚡ Jump Power. Buy them in order!</p>${soon}${rows}<h3 class="pn-h">✨ Trails</h3>${trails}` };
  },
  // 🍔 餐廳
  restaurant() {
    const cur = state.weight;
    const recs = BIOMES.filter((b) => b.open).map((b) => [recommendedWeight(b.dropSpeed), b]);
    const rows = WEIGHTS.map((w, i) => {
      const lv = i + 1;
      const owned = lv <= cur;
      const next = lv === cur + 1;
      return `<div class="row-card ${owned ? 'owned' : ''} ${next ? 'next' : ''}" style="--c:#ffb74d">
        <div class="rc-ic">${['🥗', '🍞', '🍝', '🍕', '🍔', '🌭', '🍗', '🥩', '🍰', '🍩', '🍟', '🧁', '🍜', '🥘', '🍱', '🍖'][i]}</div>
        <div class="rc-main"><b>Lv${lv} ${w.name}</b><small>eat up to ${w.kg} kg (falls ${Math.round(FALL_SPEED * w.fall)} m/s) · eat ×${w.eat.toFixed(1)}${recs.filter(([r]) => r === lv).map(([, b]) => ` · <span class="good">${BOSS_EMOJIS[b.id]} ${b.boss}: ${recommendedKg(b.dropSpeed)} kg</span>`).join('')}</small></div>
        <div class="rc-act">${owned ? (lv === cur ? '<span class="tag">✔ Now</span>' : '<span class="tag dim">Eaten</span>') : next ? buyBtn('buyWeight', lv, w.cost, 'Eat') : `<span class="tag dim">🔒 ${money(w.cost)}</span>`}</div>
      </div>`;
    }).join('');
    return { title: '🍔 Weight Restaurant', html: `<p class="pn-note">You weigh <b class="gold">${Math.round(state.weightKg)} kg</b> (falls ${Math.round(fallSpeedKg(state.weightKg))} m/s). Stand on the 🧺 picnic blanket outside to EAT and fill your weight bar. Buying a level lets you get heavier (and eat faster). Heavy rangers fall faster, so bosses can't catch you!</p>${rows}` };
  },
  // 🟫 地塊升級
  plot() {
    const cur = state.plot;
    const rows = PLOTS.map((p, i) => {
      const lv = i + 1;
      const owned = lv <= cur;
      const next = lv === cur + 1;
      return `<div class="row-card ${owned ? 'owned' : ''} ${next ? 'next' : ''}" style="--c:#a1887f">
        <div class="rc-ic">🟫</div>
        <div class="rc-main"><b>Lv${lv} ${p.name} Plot</b><small>${p.slots} slots · hatch time ×${p.hatch}</small></div>
        <div class="rc-act">${owned ? (lv === cur ? '<span class="tag">✔ Now</span>' : '<span class="tag dim">Done</span>') : next ? buyBtn('buyPlot', lv, p.cost, 'Upgrade') : `<span class="tag dim">🔒 ${money(p.cost)}</span>`}</div>
      </div>`;
    }).join('');
    const skins = PLOT_SKINS.map((s) => {
      const owned = (state.plotSkins || ['basic']).includes(s.id);
      const on = (state.plotSkin || 'basic') === s.id;
      const need = INDEX_MILESTONES.find((m) => m.plotSkin === s.id)?.need;
      return `<button class="skin-tile ${on ? 'on' : ''} ${owned ? '' : 'locked'}" style="--s:#${s.soil.toString(16).padStart(6, '0')};--l:#${s.lawn.toString(16).padStart(6, '0')}" ${owned ? `data-act="plotSkin" data-arg="${s.id}"` : ''}><i></i><b>${s.emoji} ${s.name}</b><small>${on ? '✔ Using' : owned ? 'Use' : `🔒 ${need} pets in Index`}</small></button>`;
    }).join('');
    return { title: '🟫 Your Plot', html: `<p class="pn-note">Upgrade your plot: more slots for eggs and pets, and eggs hatch faster.</p>${rows}<h3 class="pn-h">🎨 Plot skins (📖 Index rewards)</h3><div class="skin-grid">${skins}</div>` };
  },
  // 👕 皮膚
  skins() {
    const rows = SHOP_SKINS().map((s) => {
      const owned = state.ownedSkins.includes(s.id);
      const on = state.skin === s.id;
      const cost = s.id === 'ranger' ? 0 : skinCost(s.id);
      const col = `#${s.shirt.toString(16).padStart(6, '0')}`;
      return `<div class="row-card ${on ? 'next' : ''}" style="--c:${col}">
        <div class="rc-ic skin-dot" style="background:linear-gradient(${col} 50%, #${s.pants.toString(16).padStart(6, '0')} 50%)"></div>
        <div class="rc-main"><b>${s.name}</b><small>${owned ? 'Owned' : 'Ranger skin'}</small></div>
        <div class="rc-act">${on ? '<span class="tag">✔ Wearing</span>' : owned ? `<button class="btn go" data-act="equipSkin" data-arg="${s.id}">Wear</button>` : `<button class="btn ${(state.tickets || 0) >= cost ? 'go' : 'no'}" data-act="buySkin" data-arg="${s.id}">Buy · 🎟️ ${cost}</button>`}</div>
      </div>`;
    }).join('');
    const rewardRows = REWARD_SKINS().map((s) => {
      const owned = state.ownedSkins.includes(s.id);
      const on = state.skin === s.id;
      const col = `#${s.shirt.toString(16).padStart(6, '0')}`;
      return `<div class="row-card ${on ? 'next' : ''} ${owned ? '' : 'owned'}" style="--c:${col}">
        <div class="rc-ic skin-dot" style="background:linear-gradient(${col} 50%, #${s.pants.toString(16).padStart(6, '0')} 50%)"></div>
        <div class="rc-main"><b>${s.name}</b><small>🏆 Index reward · ${s.need} pets</small></div>
        <div class="rc-act">${on ? '<span class="tag">✔ Wearing</span>' : owned ? `<button class="btn go" data-act="equipSkin" data-arg="${s.id}">Wear</button>` : `<span class="tag dim">🔒 ${foundPets()}/${s.need}</span>`}</div>
      </div>`;
    }).join('');
    return { title: '👕 Skin Shop', html: `<p class="pn-note">Ranger skins cost 🎟️ Skin Tickets. Get tickets from your daily 📜 Quests! You have <b class="gold">🎟️ ${state.tickets || 0}</b>.</p>${rows}<h3 class="pn-h">🏆 Index reward skins</h3>${rewardRows}` };
  },
  // 💰 賣寵物
  sell() {
    const pets = state.slots.map((s, i) => ({ s, i })).filter((x) => x.s && x.s.kind === 'pet');
    const rows = pets.map(({ s, i }) => `<div class="row-card" style="--c:${rarityOf(s.rarity).color}">
        <div class="rc-ic">${PET_EMOJI[s.name] || '🐾'}</div>
        <div class="rc-main"><b>${s.name}</b><small><span style="color:${rarityOf(s.rarity).color}">${s.rarity}</span> · ${money(petMoney(s))}/s · ⚖️ ${kgText(s.kg || 0)} ${mutationText(s)}</small></div>
        <div class="rc-act"><button class="btn sell" data-act="sellPet" data-arg="${i}">Sell · ${money(petMoney(s) * SELL_SECONDS)}</button></div>
      </div>`).join('');
    const commons = pets.filter((x) => x.s.rarity === 'Common');
    return {
      title: '💰 Sell Pets',
      html: `<p class="pn-note">Sell a pet for ${SELL_SECONDS} seconds of its money. Selling frees a slot for a better egg!</p>
        ${commons.length > 1 ? `<button class="btn sell wide" data-act="sellCommons">Sell all ${commons.length} Common pets</button>` : ''}
        ${rows || '<p class="empty">No pets yet. Hatch some eggs first! 🥚</p>'}`,
    };
  },
  // 💾 存檔
  save() {
    const ago = saveInfo.at ? Math.round((Date.now() - saveInfo.at) / 1000) : null;
    return {
      title: '💾 Save Stall',
      html: `<p class="pn-note">Your game saves by itself every second (on this device and browser).</p>
        <div class="tiles">${tile('💾', 'Last save', ago === null ? 'not yet' : `${ago}s ago`, saveInfo.failed ? '⚠️ Saving failed!' : 'Autosave is ON', '#ffcc80')}</div>
        <button class="btn go wide" data-act="saveNow">💾 Save now</button>
        <button class="btn wide" data-act="reload">🔄 Load my save (reload)</button>`,
    };
  },
  // 📋 Profile
  // 📋 Profile：同 Animal Rescue 📋 My Stats 一樣（profile.js）
  profile() {
    return { title: '📋 My Profile', html: profileHtml(api.mps()) };
  },
  // 🎒 背包：地塊寵物 ↔ 背包；✋ Hold = 揸住出嚟（變異活動會打中佢）；蛋可以收埋
  bag() {
    const bag = state.bag || [];
    const tag = (p) => (p.mutations?.length ? ` · <span class="muts">${mutationText(p)}</span>` : '');
    const bagRows = bag.map((it, i) => {
      if (it.kind === 'egg') {
        const r = rarityOf(it.rarity);
        return `<div class="row-card" style="--c:${r.color}"><div class="rc-ic">${it.pool ? '🏮' : '🥚'}</div><div class="rc-main"><b>${it.pool ? '🏮 Festival ' : ''}${r.id} egg · ${kgText(it.kg || 0)}</b><small>${it.pool ? 'New Year Dragon Festival pets' : BIOMES.find((b) => b.id === it.biome)?.name || ''}</small></div><div class="rc-act"><button class="btn" data-act="takeEgg" data-arg="${i}">Carry</button> <button class="btn go" data-act="toPlot" data-arg="${i}">🟫 Plot</button></div></div>`;
      }
      const r = rarityOf(it.rarity);
      const held = state.held === i;
      return `<div class="row-card ${held ? 'next' : ''}" style="--c:${r.color}"><div class="rc-ic">${PET_EMOJI[it.name] || '🐾'}</div><div class="rc-main"><b>${it.name}${held ? ' ✋' : ''}</b><small><span style="color:${r.color}">${r.id}</span> · ⚖️ ${kgText(it.kg || 0)} · ${money(petMoney(it))}/s${tag(it)}</small></div><div class="rc-act"><button class="btn ${held ? 'sell' : 'go'}" data-act="hold" data-arg="${i}">${held ? 'Put away' : '✋ Hold'}</button> <button class="btn" data-act="toPlot" data-arg="${i}">🟫 Plot</button></div></div>`;
    }).join('');
    const plotRows = state.slots.map((s, i) => ({ s, i })).filter((x) => x.s && x.s.kind === 'pet').map(({ s, i }) => {
      const r = rarityOf(s.rarity);
      return `<div class="row-card${r.divine ? ' divine' : ''}" style="--c:${r.color}"><div class="rc-ic">${PET_EMOJI[s.name] || '🐾'}</div><div class="rc-main"><b>${s.name}</b><small>⚖️ ${kgText(s.kg || 0)} · ${money(petMoney(s))}/s${tag(s)}</small></div><div class="rc-act"><button class="btn" data-act="toBag" data-arg="${i}">🎒 To bag</button></div></div>`;
    }).join('');
    const muts = MUTATIONS.map((m) => `<span class="mut-chip" style="--c:${m.color}">${m.emoji} ${m.name} ×${m.money}</span>`).join('');
    return {
      title: `🎒 Bag <small class="dim">${bag.length}/${BAG_MAX}</small>`,
      html: `<p class="pn-note">Pets in your bag don't make money. <b>✋ Hold</b> a pet during a 🌟 mutation event (every 15 minutes) and it might get hit with the mutation! Then put it back on your plot. 🎇🎆🐉 The new year mutations come from the 🧧 Dragon Shop (Charms) and 📢 Admin Abuse weather.</p>
        <div class="mut-list">${muts}</div>
        ${api.carrying() ? '<button class="btn go wide" data-act="storeEgg">🥚 Put the egg I am carrying in my bag</button>' : ''}
        <h3 class="pn-h">🎒 In my bag</h3>${bagRows || '<p class="empty">Empty. Move pets here from your plot.</p>'}
        <h3 class="pn-h">🟫 On my plot</h3>${plotRows || '<p class="empty">No pets on your plot yet.</p>'}`,
    };
  },
  // 🥚 Pets（孵蛋時間）
  pets() {
    const n = PLOTS[state.plot - 1].slots;
    const now = Date.now();
    const rows = Array.from({ length: n }, (_, i) => {
      const s = state.slots[i];
      if (!s) return `<div class="row-card empty-slot"><div class="rc-ic">⬜</div><div class="rc-main"><b>Free space</b><small>Bring an egg and put it anywhere on your plot!</small></div></div>`;
      const r = rarityOf(s.rarity);
      if (s.kind === 'egg') {
        const left = Math.max(0, (s.hatchAt - now) / 1000);
        const k = 1 - left / Math.max(1, (s.hatchAt - s.placedAt) / 1000);
        return `<div class="row-card" style="--c:${r.color}"><div class="rc-ic">🥚</div><div class="rc-main"><b>${r.id} egg · ${kgText(s.kg || 0)}</b><small>Hatching in ${fmtTime(left)}</small><div class="mini-bar"><i style="width:${k * 100}%"></i></div></div></div>`;
      }
      return `<div class="row-card${r.divine ? ' divine' : ''}" style="--c:${r.color}"><div class="rc-ic">${PET_EMOJI[s.name] || '🐾'}</div><div class="rc-main"><b>${s.name}</b><small><span style="color:${r.color}">${r.id}</span> · ⚖️ ${kgText(s.kg || 0)}</small></div><div class="rc-act money">${mutationText(s)} ${money(petMoney(s))}/s</div></div>`;
    }).join('');
    return { title: '🥚 My Eggs & Pets', html: `<p class="pn-note">${n} slots on your plot · total ${money(api.mps())}/s</p>${rows}` };
  },
  // 📖 Index
  index() {
    let festivalHtml = '';
    const html = BIOMES.map((b) => {
      const list = PETS[b.id];
      if (!b.open || !list) return `<div class="ix-biome locked"><h3>${b.emoji} ${b.name}</h3><p>🔒 Coming soon · max ${b.maxRarity} · ${b.clouds} clouds · boss: ${b.boss}</p></div>`;
      const cards = RARITIES.filter((r) => list[r.id]).flatMap((r) => list[r.id].map((name) => {
        const n = state.index[name] || 0;
        return `<div class="ix-card ${n ? '' : 'unknown'}${r.divine ? ' divine' : ''}" style="--c:${r.color}"><div class="ix-em">${n ? PET_EMOJI[name] || '🐾' : '❔'}</div><b>${n ? name : '???'}</b><small>${r.id}${n ? ` · ×${n}` : ''}${state.indexKg?.[name] ? `<br>⚖️ best ${kgText(state.indexKg[name])}` : ''}</small></div>`;
      })).join('');
      const total = Object.values(list).flat().length;
      const found = Object.values(list).flat().filter((n) => state.index[n]).length;
      return `<div class="ix-biome"><h3>${b.emoji} ${b.name} <small>${found}/${total}</small></h3><div class="ix-grid">${cards}</div></div>`;
    }).join('');
    // 🏮 New Year Dragon Festival（🧧 Dragon Shop 蛋）
    {
      const list = PETS.festival;
      const cards = RARITIES.filter((r) => list[r.id]).flatMap((r) => list[r.id].map((name) => {
        const n = state.index[name] || 0;
        return `<div class="ix-card ${n ? '' : 'unknown'}${r.divine ? ' divine' : ''}" style="--c:${r.color}"><div class="ix-em">${n ? PET_EMOJI[name] || '🐾' : '❔'}</div><b>${n ? name : '???'}</b><small>${r.id}${n ? ` · ×${n}` : ''}</small></div>`;
      })).join('');
      const all = Object.values(list).flat();
      festivalHtml = `<div class="ix-biome"><h3>🏮 Dragon Festival <small>${all.filter((x) => state.index[x]).length}/${all.length} · from 🧧 Dragon Shop eggs</small></h3><div class="ix-grid">${cards}</div></div>`;
    }
    const found = foundPets();
    const total = totalPets();
    const miles = INDEX_MILESTONES.map((m, i) => {
      const got = (state.indexClaimed || []).includes(i);
      const ready = !got && found >= m.need;
      const what = [m.plotSkin && `🎨 ${plotSkinOf(m.plotSkin).name}`, m.skin && `👕 ${RANGER_SKINS.find((s) => s.id === m.skin)?.name}`].filter(Boolean).join(' + ');
      return `<div class="mile ${got ? 'got' : ready ? 'ready' : ''}"><span class="mile-n">${m.need}</span><span class="mile-w">${what}</span>${ready ? `<button class="btn go" data-act="claimIndex" data-arg="${i}">Claim</button>` : got ? '<span class="tag">✔</span>' : ''}</div>`;
    }).join('');
    return {
      title: `📖 Pet Index <small class="dim">${found}/${total}</small>`,
      html: `<div class="ix-top"><div class="mini-bar big"><i style="width:${(found / total) * 100}%"></i></div><p class="pn-note">Hatch different pets to fill your Index and win 🎨 plot skins and 👕 ranger skins!</p><div class="miles">${miles}</div></div>${html}${festivalHtml}`,
    };
  },
  // 📜 Quests（第 1 階段：睇進度；獎品下次更新）
  quests() {
    const qs = ensureQuests();
    const rows = qs.map((q, i) => {
      const d = questDef(q.id);
      const done = q.progress >= d.n;
      const act = q.claimed ? '<span class="tag">✔ Claimed</span>' : done ? `<button class="btn go" data-act="claimQuest" data-arg="${i}">Claim 🎟️ ${d.tickets}</button>` : `<span class="tag dim">🎟️ ${d.tickets}</span>`;
      return `<div class="row-card ${q.claimed ? 'owned' : ''} ${done && !q.claimed ? 'next' : ''}" style="--c:#ffd54f"><div class="rc-ic">${q.claimed ? '✅' : done ? '🎁' : '📜'}</div><div class="rc-main"><b>${questText(q)}</b><small>${q.progress} / ${d.n}</small><div class="mini-bar"><i style="width:${Math.min(1, q.progress / d.n) * 100}%"></i></div></div><div class="rc-act">${act}</div></div>`;
    }).join('');
    const now = new Date();
    const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const h = Math.floor((mid - now) / 3600000);
    const mm = Math.floor(((mid - now) % 3600000) / 60000);
    return { title: '📜 Daily Quests', html: `<p class="pn-note">Do quests to win 🎟️ Skin Tickets for the 👕 Skin Shop. Finish all of them for a bonus! New quests in ${h}h ${mm}m. You have <b class="gold">🎟️ ${state.tickets || 0}</b>.</p>${rows}` };
  },
  // 🧧 Dragon Shop（🐉 Fly Event 嘅 Dragon Tokens）
  dragon() {
    const tok = state.dragonTokens || 0;
    const fe = flyEventNow();
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const status = fe.on ? `<b class="good">🐉 The Fly Event is ON (${fmt(fe.left)} left)!</b> Press <b>E</b> in the Hub (or tap 🐉 FLY at the top) to fly with the New Year Dragon.` : `🐉 Next Fly Event in <b>${fmt(fe.nextIn)}</b> (every hour at :20, for 10 minutes).`;
    const rows = DRAGON_SHOP.map((it) => {
      const ok = tok >= it.cost;
      const odds = it.kind === 'egg' ? NY_EGG_ODDS[it.egg].map((v, i) => (v > 0 ? `<span style="color:${RARITIES[i].color}">${RARITIES[i].id} ${v}%</span>` : '')).filter(Boolean).join(' · ') : '';
      return `<div class="row-card" style="--c:#ffd740"><div class="rc-ic">${it.name.split(' ')[0]}</div><div class="rc-main"><b>${it.name.slice(it.name.indexOf(' ') + 1)}</b><small>${it.desc}${odds ? `<br>${odds}` : ''}</small></div><div class="rc-act"><button class="btn ${ok ? 'go' : 'no'}" data-act="nyBuy" data-arg="${it.id}">Buy · 🧧 ${it.cost}</button></div></div>`;
    }).join('');
    const held = state.bag?.[state.held];
    const charms = MUTATIONS.filter((m) => m.special).map((m) => {
      const n = state.nyCharms?.[m.id] || 0;
      const has = held && (held.mutations || []).includes(m.id);
      return `<div class="row-card" style="--c:${m.color}"><div class="rc-ic">${m.emoji}</div><div class="rc-main"><b>${m.name} Charm × ${n}</b><small>${m.name} mutation: pet money ×${m.money}</small></div><div class="rc-act"><button class="btn ${n && held && !has ? 'go' : 'no'}" data-act="nyCharm" data-arg="${m.id}">${has ? 'Already has it' : '✨ Use on ✋ held pet'}</button></div></div>`;
    }).join('');
    const boosts = activeBoosts().map((b) => `<span class="mut-chip" style="--c:#69f0ae">${BOOST_INFO[b.kind]?.emoji || '⭐'} ${BOOST_INFO[b.kind]?.name || b.kind} ×${b.x}${b.left ? ` · ${fmt(b.left)}` : ' · 📢'}</span>`).join('');
    const pets = RARITIES.filter((r) => PETS.festival[r.id]).map((r) => PETS.festival[r.id].map((n) => `<span class="mut-chip" style="--c:${r.color}">${state.index[n] ? PET_EMOJI[n] || '🐾' : '❔'} ${state.index[n] ? n : '???'}</span>`).join('')).join('');
    return {
      title: `🧧 Dragon Shop <small class="dim">🧧 ${tok}</small>`,
      html: `<p class="pn-note">${status} Fly through the rings to win 🧧 Dragon Tokens. They never run out — keep them for the next event!</p>
        ${boosts ? `<div class="mut-list">${boosts}</div>` : ''}
        <h3 class="pn-h">🛒 Shop</h3>${rows}
        <h3 class="pn-h">✨ My Charms ${held ? `<small class="dim">✋ holding ${held.name}</small>` : '<small class="dim">✋ hold a pet first (🎒 Bag → Hold)</small>'}</h3>${charms}
        <h3 class="pn-h">🏮 Festival pets (from the eggs)</h3><div class="mut-list">${pets}</div>`,
    };
  },
  // 🛠️ AP（同 Animal Rescue 一樣嘅密碼；唔同嘅能力）
  ap() {
    if (!state.adminUnlocked) {
      return { title: '🛠️ Admin Panel', html: `<form class="ap-gate"><p>🔐 Type the Admin Panel password (same as Animal Rescue):</p><input type="password" autocomplete="off" placeholder="Password"><button class="btn go">Unlock</button><p class="ap-err"></p></form>` };
    }
    const mBtns = [1e3, 1e6, 1e9, 1e12, 1e15, 1e21, 1e30, 1e33, 1e39, 1e45, 1e48].map((v) => `<button class="btn go" data-act="apMoney" data-arg="${v}">+${money(v)}</button>`).join('');
    const jp = [0, 60, 150, 250, 520, 850, 1250, 1700, 2300, 2850, 3400, 3500, 4500, 6000].map((v) => `<button class="btn" data-act="apJump" data-arg="${v}">⚡ ${v}</button>`).join('');
    const kgs = [40, 100, 200, 300, 490, 574];
    const wings = WINGS.map((w, i) => `<button class="btn ${state.wing === i + 1 ? 'go' : ''}" data-act="apWing" data-arg="${i + 1}">${wingIcon(i + 1)} ${i + 1}</button>`).join('');
    const weights = WEIGHTS.map((w, i) => `<button class="btn ${state.weight === i + 1 ? 'go' : ''}" data-act="apWeight" data-arg="${i + 1}">${i + 1}</button>`).join('');
    const plots = PLOTS.map((w, i) => `<button class="btn ${state.plot === i + 1 ? 'go' : ''}" data-act="apPlot" data-arg="${i + 1}">${i + 1}</button>`).join('');
    const open = BIOMES.map((b, bi) => [b, bi]).filter(([b]) => b.open && BIOME_CLOUDS[b.id]);
    const tps = [`<button class="btn" data-act="apTp" data-arg="hub">🏝️ Hub</button>`, ...open.flatMap(([b, bi]) => [...BIOME_CLOUDS[b.id].map((c, i, a) => (i === 0 || (i + 1) % 5 === 0 || i === a.length - 1 ? `<button class="btn" data-act="apTp" data-arg="${bi}:${i}">${b.emoji} ${i + 1}</button>` : '')), `<button class="btn" data-act="apTp" data-arg="gate:${bi + 1}">🚪 Gate ${bi + 2}</button>`])].join('');
    const eggs = RARITIES.map((r) => `<button class="btn" style="border-color:${r.color}" data-act="apEgg" data-arg="${r.id}">🥚 ${r.id}</button>`).join('')
      + ['peaks', 'midas'].flatMap((b) => ['Legendary', 'Mythic', 'Eternal', 'Divine'].map((r) => `<button class="btn" style="border-color:${rarityOf(r).color}" data-act="apEgg" data-arg="${r}:${b}">${BIOMES.find((x) => x.id === b).emoji} ${r}</button>`)).join('');
    return {
      title: '🛠️ Admin Panel',
      html: `<div class="ap-sec"><h4>💰 Give money</h4><div class="ap-row">${mBtns}</div></div>
        <div class="ap-sec"><h4>⚡ Set Jump Power</h4><div class="ap-row">${jp}</div></div>
        <div class="ap-sec"><h4>🪽 Wing level</h4><div class="ap-row">${wings}</div></div>
        <div class="ap-sec"><h4>🐉☄️ Wings + Trail update (${WINGS_UPDATE_DATE}) · <small>${wingsUpdateDateOpen() ? '✅ date reached' : state.wingsUpdateEarly ? '🔓 open early' : '🔒 locked'}</small></h4><div class="ap-row"><button class="btn go" data-act="apWingsUpdate" data-arg="open">🔓 Open early</button><button class="btn" data-act="apWingsUpdate" data-arg="lock">📅 Follow the date</button><button class="btn go" data-act="apWingsUpdate" data-arg="give">🐉 Give + wear Lv12 wings &amp; ☄️ trail</button><button class="btn" data-act="apWing" data-arg="11">🐉 Wear Lv11</button><button class="btn" data-act="offTrail">✨ Trail off</button></div></div>
        <div class="ap-sec"><h4>🤸 Trampoline level</h4><div class="ap-row">${WEIGHTS.map((w, i) => `<button class="btn ${(state.tramp || 1) === i + 1 ? 'go' : ''}" data-act="apTramp" data-arg="${i + 1}">${i + 1}</button>`).join('')}</div></div>
        <div class="ap-sec"><h4>🍔 Weight level</h4><div class="ap-row">${weights}</div></div>
        <div class="ap-sec"><h4>🍔 Set weight (kg, up to the level max)</h4><div class="ap-row">${kgs.map((v) => `<button class="btn" data-act="apKg" data-arg="${v}">${v} kg</button>`).join('')}</div></div>
        <div class="ap-sec"><h4>🟫 Plot level</h4><div class="ap-row">${plots}</div></div>
        <div class="ap-sec"><h4>☁️ Teleport</h4><div class="ap-row">${tps}</div></div>
        <div class="ap-sec"><h4>🥚 Give me an egg (in my hands)</h4><div class="ap-row">${eggs}</div></div>
        <div class="ap-sec"><h4>🌟 Mutation event (3 min)</h4><div class="ap-row">${MUTATIONS.map((m) => `<button class="btn" style="border-color:${m.color}" data-act="apEvent" data-arg="${m.id}">${m.emoji} ${m.name}</button>`).join('')}<button class="btn sell" data-act="apEvent" data-arg="end">End event</button></div></div>
        <div class="ap-sec"><h4>🐉 Fly Event + 🧧 Dragon Tokens</h4><div class="ap-row"><button class="btn go" data-act="apFly" data-arg="600">🐉 Start Fly Event (10 min)</button><button class="btn" data-act="apFlyGo">🚀 Fly now</button><button class="btn sell" data-act="apFly" data-arg="0">End Fly Event</button><button class="btn go" data-act="apTokens" data-arg="100">+100 🧧</button><button class="btn go" data-act="apTokens" data-arg="5000">+5000 🧧</button></div></div>
        <div class="ap-sec"><h4>🎆 New Year mutations (on ✋ held pet / weather)</h4><div class="ap-row">${MUTATIONS.filter((m) => m.special).map((m) => `<button class="btn" style="border-color:${m.color}" data-act="apMutHeld" data-arg="${m.id}">${m.emoji} Give ${m.name}</button>`).join('')}</div></div>
        <div class="ap-sec"><h4>📢 Admin Abuse ${aaRunning() ? `<small>(running · ${Math.floor(aaElapsed() / 60)}:${String(Math.floor(aaElapsed() % 60)).padStart(2, '0')})</small>` : ''}</h4><div class="ap-row"><button class="btn go" data-act="apAA" data-arg="start">▶ Start now (Jan 3 script)</button><button class="btn" data-act="apAA" data-arg="skip">⏩ +1 min</button><button class="btn" data-act="apAA" data-arg="skip5">⏩ +5 min</button><button class="btn sell" data-act="apAA" data-arg="stop">⏹ Stop</button><button class="btn" data-act="apAA" data-arg="reset">↺ Reset</button></div></div>
        <div class="ap-sec"><h4>🎟️ Skin Tickets</h4><div class="ap-row"><button class="btn go" data-act="apTickets" data-arg="5">+5 🎟️</button><button class="btn go" data-act="apTickets" data-arg="50">+50 🎟️</button></div></div>
        <div class="ap-sec"><h4>⏩ Other</h4><div class="ap-row"><button class="btn" data-act="apNight">🌗 Day/night now (new eggs)</button><button class="btn" data-act="apHatch">🐣 Hatch all now</button><button class="btn" data-act="apIndex">📖 Fill Index</button><button class="btn" data-act="apJumps">🦘 Refill jumps</button><button class="btn" data-act="apBoss">🦁 Boss go home</button><button class="btn" data-act="apIntro">🎬 Play intro</button><button class="btn" data-act="apTutorial">🎓 Restart tutorial</button><button class="btn sell" data-act="apReset">🧹 Reset save</button></div></div>`,
    };
  },
};
