// 📋 My Stats 面板 v2（Issue #25，小朋友 2026-11-29：「Stats UI very ugly」）
// - 上面：護林員卡（皮膚相、名、救咗幾多、Index 進度）
// - 數值卡：💰 Money、💵 $/sec、⚡ Speed、🧠 IQ、🦘 Jump、🎟️ Tokens…（有就顯示 Halloween 貨幣）
// - 🏋️ 訓練、🐾 最賺錢嘅寵物、💗 Happy Machines、👹 Bosses（夠唔夠 Speed／IQ）
// - ⚙️ Settings：🎵 Music 開關 + Music Volume、🔊 全部聲（N）、✨ 變異特效 顯示／收埋、🎮 PC／Mobile
// - 🧹 Reset Progress：問兩次（全部喺面板入面，唔用 window.confirm），備份先、再清（src/resetProgress.js）
// 面板開住：每秒更新錢、$/sec、機器倒數（data-live），唔會成塊重畫（拉緊 Volume 都唔會跳）
import { WINTER_EVENT_ON } from './data/winter.js'; // 🎄 Issue #25
import { petalsLeft } from './winterCurrency.js';
import { state, save } from './state.js';
import { short } from './format.js';
import { walkSpeed, jumpHeight } from './player.js';
import { ANIMALS, kgOf, formatKg, itemMoney, findAnimal, mutationList, mutationInfo, sizeText } from './data/animals.js';
import { BOSSES, rarityInfo, trainingGainLabel, plotSlots, MAX_TRAINING_LEVEL, MACHINE_LEVELS } from './data/balance.js';
import { BIOMES } from './data/biomeList.js';
import { moneyPerSecond, TIERS, tierOf } from './hub.js';
import { petPic } from './animalPics.js';
import { RANGER_SKINS } from './skins.js';
import { rangerSkinPic } from './skinPics.js';
import { account } from './account.js';
import { isMuted, toggleMute, getMusicVolume, setMusicVolume, isMusicMuted, setMusicMuted, musicDebug, play } from './sound.js';
import { mutationFxHidden, setMutationFxHidden } from './fireAura.js';
import { petVfxEnabled, setPetVfxEnabled } from './petVfx.js'; // 🐾✨ Issue #39：Pet Effects 開關
import { resetProgress } from './resetProgress.js';

const fmt = short;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const $ = (id) => document.getElementById(id);
const BIOME_EMOJI = ['🌳', '🌊', '🐦', '🧊', '📦', '⛰️', '👑', '❄️', '⚔️', '🌠'];
const MUSIC_NAMES = {
  hub: '🏡 Hub Theme', night: '🌙 Night Lullaby', christmas: '🎄 Christmas Carols', boss: '⚔️ Boss Battle', tundra: '❄️ Frozen Bells',
  forest: '🌳 Forest Walk', ocean: '🌊 Ocean Breeze', birds: '🐦 Bird Song', arctic: '🧊 Arctic Glow', smugglers: '📦 Sneaky Smugglers',
  mountain: '⛰️ Mountain Echo', kingdom: '👑 Royal Kingdom', lab: '🔬 Laboratory', gym: '💪 Workout', tame: '🤠 Wild West',
  spooky: '🎃 Spooky Night', ghost: '👻 Ghost World', hell: '🔥 Dark Castle',
};

// ---------- 小零件 ----------
const tile = (icon, color, value, label, sub = '', live = '') => `<div class="st-tile" style="--c:${color}">
    <span class="st-ico">${icon}</span>
    <div class="st-tile-txt"><b class="st-val"${live ? ` data-live="${live}"` : ''}>${value}</b><span class="st-lbl">${label}</span>${sub ? `<small class="st-sub">${sub}</small>` : ''}</div>
  </div>`;
const sw = (id, on, label) => `<button type="button" class="st-switch ${on ? 'on' : ''}" data-set="${id}" role="switch" aria-checked="${on}" aria-label="${label}"><i></i><span>${on ? 'ON' : 'OFF'}</span></button>`;
const row = (icon, title, desc, control) => `<div class="st-row"><span class="st-row-ico">${icon}</span><div class="st-row-txt"><b>${title}</b>${desc ? `<small>${desc}</small>` : ''}</div><div class="st-row-ctl">${control}</div></div>`;
const section = (icon, title, extra, body) => `<section class="st-sec"><h3 class="st-h"><span>${icon}</span>${title}${extra ? `<small>${extra}</small>` : ''}</h3>${body}</section>`;
const secsLeft = (m) => Math.max(0, Math.ceil((m.endsAt - Date.now()) / 1000));
const clock = (s) => (s >= 86400 ? `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h` : s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : s >= 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`);

function heroHtml() {
  const skin = RANGER_SKINS.find((s) => s.id === state.rangerSkin) || RANGER_SKINS[0];
  const found = ANIMALS.filter((a) => state.indexFound.includes(a.name)).length;
  const pct = Math.round((found / ANIMALS.length) * 100);
  const onPlot = state.pets.filter((p) => p.onPlot).length;
  const name = account.user ? esc(account.name) : 'Ranger';
  return `<section class="st-hero">
    <div class="st-avatar">${rangerSkinPic(skin)}</div>
    <div class="st-hero-main">
      <div class="st-hello">${account.user ? '👤 Signed in as' : '🌍 Animal Rescue'}</div>
      <div class="st-name">${name}${(state.titles || []).includes('Frostfall Champion') ? ' <span class="st-title" title="Season 1 Pass Tier 30">🏆 Frostfall Champion</span>' : ''}</div>
      <div class="st-chips">
        <span>🐾 <b>${fmt(state.rescued)}</b> rescued</span>
        <span>📖 <b>${found}/${ANIMALS.length}</b> species</span>
        <span>🌿 <b>${onPlot}/${plotSlots(state.plotLevel)}</b> in Safety Zoo</span>
        <span>🧑 ${esc(skin.name)}</span>
      </div>
      <div class="st-bar" title="Animal Index ${pct}%"><i style="width:${pct}%"></i><span>Animal Index · ${pct}%</span></div>
    </div>
  </section>`;
}

function tilesHtml() {
  const t = [
    tile('💰', '#ffd54f', `$${fmt(state.money)}`, 'Money', '', 'money'),
    tile('💵', '#69f0ae', `$${fmt(moneyPerSecond())}`, 'Per second', 'from your Safety Zoo', 'mps'),
    tile('⚡', '#ffab40', fmt(state.speed), 'Speed', `🏃 ${walkSpeed(state.speed).toFixed(1)} steps/sec`, 'speed'),
    tile('🧠', '#ea80fc', fmt(state.iq), 'IQ', 'answer quiz questions to grow', 'iq'),
    tile('🦘', '#4dd0e1', fmt(state.jumpPower || 0), 'Jump Power', `jump ${jumpHeight().toFixed(1)} m high`),
    tile('🎟️', '#b388ff', fmt(state.tokens || 0), 'Skin Tokens', 'from 📜 Quests and new pets'),
  ];
  if (state.tameTokens) t.push(tile('🤠', '#ffb74d', fmt(state.tameTokens), 'Tame Tokens', `${fmt(state.totalTames || 0)} animals tamed`));
  if (state.candyCorn) t.push(tile('🌽', '#ffcc80', fmt(state.candyCorn), 'Candy Corn', 'Halloween fishing'));
  if (state.soulDust) t.push(tile('💀', '#cfd8dc', fmt(state.soulDust), 'Souls', 'Halloween ghosts'));
  if (state.skeleTokens) t.push(tile('☠️', '#ef9a9a', fmt(state.skeleTokens), 'Skele Tokens', '🧙 Witch Tower prizes'));
  if (state.soulCandy) t.push(tile('🍬', '#ff80ab', fmt(state.soulCandy), 'Soul Candy', 'beat the Pumpkin Reaper'));
  if (state.candyCanes || WINTER_EVENT_ON) t.push(tile('🍭', '#ff8a80', fmt(state.candyCanes || 0), 'Candy Canes', '🎅 Santa Parade presents · 🚂 Holly Train'));
  if (state.snowyPetals || WINTER_EVENT_ON) t.push(tile('🌸', '#f8bbd0', fmt(state.snowyPetals || 0), 'Snowy Petals', `Season 1 · ${fmt(petalsLeft())} more this season`));
  if (state.meteorCrystals) t.push(tile('💎', '#40c4ff', fmt(state.meteorCrystals), 'Meteor Crystals', '☄️ Meteoric Shop'));
  return `<div class="st-grid">${t.join('')}</div>`;
}

function trainingHtml() {
  const card = (icon, title, key, stat, color) => {
    const lv = state[key];
    const pct = Math.round((lv / MAX_TRAINING_LEVEL) * 100);
    return `<div class="st-train" style="--c:${color}">
      <span class="st-ico">${icon}</span>
      <div class="st-train-txt">
        <div class="st-train-top"><b>${title}</b><span class="st-lv">Lv ${lv}${lv >= MAX_TRAINING_LEVEL ? ' · MAX' : ` / ${MAX_TRAINING_LEVEL}`}</span></div>
        <small>${esc(TIERS[tierOf(lv)].name)} · +${trainingGainLabel(lv, stat, fmt)} ${stat === 'speed' ? 'Speed' : 'IQ'}/sec</small>
        <div class="st-bar slim"><i style="width:${pct}%"></i></div>
      </div>
    </div>`;
  };
  const ml = Math.min(state.machineLevel, MACHINE_LEVELS.length);
  return `<div class="st-two">
    ${card('🏋️', 'Treadmill', 'treadmillLevel', 'speed', '#ffab40')}
    ${card('📚', 'Student Table', 'tableLevel', 'iq', '#ea80fc')}
    <div class="st-train" style="--c:#f48fb1">
      <span class="st-ico">💗</span>
      <div class="st-train-txt">
        <div class="st-train-top"><b>Happy Machines</b><span class="st-lv">Lv ${ml} / ${MACHINE_LEVELS.length}</span></div>
        <small>${esc(MACHINE_LEVELS[ml - 1]?.name || 'Basic')}</small>
        <div class="st-bar slim"><i style="width:${Math.round((ml / MACHINE_LEVELS.length) * 100)}%"></i></div>
      </div>
    </div>
  </div>`;
}

function petsHtml() {
  if (!state.pets.length) return '<p class="st-empty">No pets yet - rescue an animal from a biome and put it in a 💗 Happy Machine!</p>';
  const top = [...state.pets].sort((a, b) => itemMoney(b) - itemMoney(a)).slice(0, 8);
  const rows = top.map((p) => {
    const r = rarityInfo(p.rarity);
    const muts = mutationList(p).map((m) => `<span class="st-mut" style="--m:${mutationInfo(m).color}">${mutationInfo(m).emoji} ${mutationInfo(m).name}</span>`).join('');
    return `<div class="st-pet" style="--rc:${r.color}">
      <div class="st-pet-pic">${petPic(p.name, { rarity: p.rarity })}</div>
      <div class="st-pet-txt">
        <b>${esc(p.name)}</b>
        <div class="st-pet-tags"><span class="st-rar">${r.name}</span>${sizeText(p.sizeMul) ? `<span class="st-mut" style="--m:#ff9100">${sizeText(p.sizeMul)}</span>` : ''}${p.flipped ? '<span class="st-mut" style="--m:#80cbc4">🙃</span>' : ''}${muts}</div>
        <small>⚖️ ${formatKg(kgOf(p))} · ${p.onPlot ? '🌿 Safety Zoo' : '🎒 Backpack'}</small>
      </div>
      <div class="st-pet-money">$${fmt(itemMoney(p))}<small>/sec</small></div>
    </div>`;
  }).join('');
  const more = state.pets.length - top.length;
  return `<div class="st-pets">${rows}</div>${more > 0 ? `<p class="st-more">+ ${more} more pet${more === 1 ? '' : 's'} · see them all in 🐾 My Pets at your Safety Zoo</p>` : ''}`;
}

function machinesHtml() {
  const slots = state.machines.map((m, i) => {
    if (!m) return `<div class="st-mach empty"><span class="st-mach-n">${i + 1}</span><b>Empty</b><small>Put a rescued animal in!</small></div>`;
    const left = secsLeft(m);
    return `<div class="st-mach ${left ? '' : 'ready'}"><span class="st-mach-n">${i + 1}</span><b>${findAnimal(m.name)?.emoji || '🐾'} ${esc(m.name)}${m.second ? ` + ${esc(m.second.name)}` : ''}${m.third ? ` + ${esc(m.third.name)}` : ''}</b><small data-ends="${m.endsAt}">${left ? `⏳ ${clock(left)}` : '✨ READY!'}</small></div>`;
  }).join('');
  const waiting = state.borrowed.length
    ? `<p class="st-more">🎒 Waiting for a machine: ${state.borrowed.map((a) => `${findAnimal(a.name)?.emoji || '🐾'} ${esc(a.name)}`).join(' · ')}</p>`
    : '';
  return `<div class="st-machs">${slots}</div>${waiting}`;
}

function bossesHtml() {
  return `<div class="st-bosses">${BOSSES.map((b, i) => {
    const sOk = state.speed >= b.speed;
    const iOk = state.iq >= b.iq;
    const ok = sOk && iOk;
    return `<div class="st-boss ${ok ? 'ok' : ''}">
      <span class="st-boss-ico">${BIOME_EMOJI[i] || '🌿'}</span>
      <div class="st-boss-txt"><b>${esc(b.name)}</b><small>${esc(BIOMES[i]?.short || `Biome ${i + 1}`)}</small></div>
      <div class="st-boss-need"><span class="${sOk ? 'ok' : ''}">⚡ ${fmt(b.speed)}</span><span class="${iOk ? 'ok' : ''}">🧠 ${fmt(b.iq)}</span></div>
      <span class="st-boss-badge">${ok ? '✅' : '🔒'}</span>
    </div>`;
  }).join('')}</div>`;
}

// main.js 接駁：❄️ Frozen Treadmill skin 開／關（Issue #28：小朋友搵唔到點熄）
export const settingsHooks = { frozenTraining: null };

function settingsHtml() {
  const vol = Math.round(getMusicVolume() * 100);
  const now = MUSIC_NAMES[musicDebug().mood] || '';
  const dev = (id, label) => `<button type="button" data-device="${id}" class="st-seg ${state.device === id ? 'on' : ''}">${label}</button>`;
  return `<div class="st-settings">
    ${row('🎵', 'Music', now ? `Now playing: <b data-live="song">${now}</b>` : 'Every place has its own song', sw('music', !isMusicMuted(), 'Music'))}
    ${row('🔉', 'Music Volume', '', `<input type="range" class="st-range" min="0" max="100" step="5" value="${vol}" data-set="musicVol" aria-label="Music volume" style="--v:${vol}%"><output class="st-range-val">${vol}%</output>`)}
    ${row('🔊', 'All Sounds', 'Music and sound effects · shortcut <kbd>N</kbd>', sw('sound', !isMuted(), 'All sounds'))}
    ${row('✨', 'Mutation Effects', 'Turn OFF to hide auras, sparkles and glow on mutated pets (easier to see, faster game). Pets keep their mutations and money!', sw('mutfx', !mutationFxHidden(), 'Mutation effects'))}
    ${row('🐾', 'Pet Effects', 'Dust puffs, sparkles and hearts when pets walk, jump, cheer or do their special move. Off on Lowest graphics.', sw('petfx', petVfxEnabled(), 'Pet effects'))}
    ${false && state.frozenTraining ? row('❄️', 'Frozen Treadmill skin', 'The icy look on your Treadmill + Student Table (from the Seasonal Shop)', sw('frozenTrain', !!state.frozenTrainingOn, 'Frozen Treadmill skin')) : ''}
    ${row('🎮', 'Playing on', 'Changes the controls (the game reloads)', `<div class="st-segs">${dev('pc', '💻 PC')}${dev('mobile', '📱 Mobile')}</div>`)}
  </div>`;
}

// 🧹 Reset Progress：0 = 普通、1 = 第一次問、2 = 第二次問、3 = 做緊
let resetStep = 0;
let resetReadyAt = 0;
function dangerHtml() {
  if (resetStep === 0) {
    return `<div class="st-danger-txt"><b>🧹 Reset Progress</b><small>Start the whole game again from zero. A backup is saved first, just in case.</small></div>
      <button type="button" class="st-btn danger" data-reset="ask">Reset Progress</button>`;
  }
  if (resetStep === 1) {
    return `<div class="st-danger-txt"><b>⚠️ Are you sure?</b><small>This deletes <b>ALL</b> your pets, money, upgrades, Index and everything else!</small></div>
      <div class="st-danger-btns"><button type="button" class="st-btn danger" data-reset="sure">Yes, I'm sure</button><button type="button" class="st-btn" data-reset="cancel">Cancel</button></div>`;
  }
  if (resetStep === 2) {
    return `<div class="st-danger-txt"><b>😱 Are you REALLY sure?</b><small>Last chance! Your game starts again from the very beginning.${account.user ? ' Your online save is reset too.' : ''} (A backup is kept in the Control Panel → Safety.)</small></div>
      <div class="st-danger-btns"><button type="button" class="st-btn" data-reset="cancel">No, keep my stuff!</button><button type="button" class="st-btn danger big wait" data-reset="go" disabled>YES, RESET EVERYTHING</button></div>`;
  }
  return '<div class="st-danger-txt"><b>💾 Saving a backup… 🧹 Resetting…</b><small>The game will start again in a moment.</small></div>';
}

export function statsHtml() {
  resetStep = 0;
  const onPlot = state.pets.filter((p) => p.onPlot).length;
  return `<div class="st">
    ${heroHtml()}
    ${tilesHtml()}
    ${section('🏋️', 'Training & Upgrades', '', trainingHtml())}
    ${section('🐾', 'Top Pets', `${state.pets.length} pets · ${onPlot} in your Safety Zoo`, petsHtml())}
    ${section('💗', 'Happy Machines', '', machinesHtml())}
    ${section('👹', 'Bosses', '✅ = you are fast and smart enough', bossesHtml())}
    ${section('⚙️', 'Settings', '', settingsHtml())}
    <section class="st-danger" id="st-danger">${dangerHtml()}</section>
  </div>`;
}

const isOpen = () => $('panel')?.dataset.kind === 'stats' && !$('panel').hidden;
const body = $('panel-body');

// ---------- 掣 ----------
function redrawSettings() {
  const sec = body.querySelector('.st-settings');
  if (sec) sec.outerHTML = settingsHtml();
}
body.addEventListener('click', (e) => {
  if (!isOpen()) return;
  const set = e.target.closest('[data-set]');
  if (set && set.tagName === 'BUTTON') {
    const id = set.dataset.set;
    if (id === 'music') setMusicMuted(!isMusicMuted());
    if (id === 'sound') toggleMute();
    if (id === 'mutfx') setMutationFxHidden(!mutationFxHidden());
    if (id === 'petfx') setPetVfxEnabled(!petVfxEnabled());
    if (id === 'frozenTrain') {
      state.frozenTrainingOn = !state.frozenTrainingOn;
      settingsHooks.frozenTraining?.(!!(state.frozenTraining && state.frozenTrainingOn));
      save();
    }
    play('click');
    redrawSettings();
    return;
  }
  const r = e.target.closest('[data-reset]');
  if (!r || r.disabled) return;
  const what = r.dataset.reset;
  if (what === 'ask') resetStep = 1;
  else if (what === 'sure') {
    resetStep = 2;
    resetReadyAt = Date.now() + 1500; // 第二個「YES」等 1.5 秒先撳得（唔會一下 double-click 就清晒）
  } else if (what === 'cancel') resetStep = 0;
  else if (what === 'go' && resetStep === 2 && Date.now() >= resetReadyAt) {
    resetStep = 3;
    save();
    setTimeout(() => resetProgress(), 400);
  }
  play('click');
  const box = $('st-danger');
  if (box) {
    box.innerHTML = dangerHtml();
    box.dataset.step = resetStep;
  }
  if (resetStep === 2) {
    setTimeout(() => {
      const go = box?.querySelector('[data-reset="go"]');
      if (go && resetStep === 2) {
        go.disabled = false;
        go.classList.remove('wait');
      }
    }, 1500);
  }
});
body.addEventListener('input', (e) => {
  const el = e.target.closest('input[data-set="musicVol"]');
  if (!el || !isOpen()) return;
  setMusicVolume(Number(el.value) / 100);
  el.style.setProperty('--v', `${el.value}%`);
  const out = el.parentElement.querySelector('output');
  if (out) out.textContent = `${el.value}%`;
});
// 用方向掣調 Volume 嗰陣唔好傳去遊戲
body.addEventListener('keydown', (e) => {
  if (e.target.matches?.('input[type="range"]') && /^(Arrow|Home|End|Page)/.test(e.key)) e.stopPropagation();
});

// ---------- 開住就每秒更新 ----------
setInterval(() => {
  if (!isOpen()) return;
  const live = (k, v) => {
    const el = body.querySelector(`[data-live="${k}"]`);
    if (el && el.textContent !== v) el.textContent = v;
  };
  live('money', `$${fmt(state.money)}`);
  live('mps', `$${fmt(moneyPerSecond())}`);
  live('speed', fmt(state.speed));
  live('iq', fmt(state.iq));
  const song = MUSIC_NAMES[musicDebug().mood];
  if (song) live('song', song);
  for (const el of body.querySelectorAll('[data-ends]')) {
    const left = secsLeft({ endsAt: Number(el.dataset.ends) });
    const txt = left ? `⏳ ${clock(left)}` : '✨ READY!';
    if (el.textContent !== txt) {
      el.textContent = txt;
      el.parentElement.classList.toggle('ready', !left);
    }
  }
}, 1000);
