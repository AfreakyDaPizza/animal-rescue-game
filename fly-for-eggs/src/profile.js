// 📋 Profile（小朋友 Issue #41：「I WANT THE PROFILE TO BE THE SAME AS ANIMAL RESCUE」）
// 同 Animal Rescue 📋 My Stats（src/statsPanel.js）一樣嘅排法同樣：護林員卡（皮膚相）→ 數值卡 → 升級 → 最賺錢寵物 → Bosses → ⚙️ Settings → 🧹 Reset
// 樣（CSS）由 Animal Rescue panels.css 抄過嚟（profile.css，加咗 .ffe-prof 範圍）；公仔／寵物相用返 Animal Rescue 嘅 skinPics.js／animalPics.js
import { WINGS, WEIGHTS, PLOTS, TRAMPS, BIOMES, BOSS_EMOJIS, rarityOf, recommendedKg, recommendedWeight, fallSpeedKg } from './data/balance.js';
import { PETS, PET_EMOJI } from './data/pets.js';
import { state } from './state.js';
import { short } from './kit.js';
import { kgText } from './eggs.js';
import { petMoney, mutationOf } from './mutations.js';
import { jumpHeight } from './player.js';
import { RANGER_SKINS } from '../../src/skins.js';
import { rangerSkinPic } from '../../src/skinPics.js';
import { petPic as arPetPic } from '../../src/animalPics.js';
import { isDragonPet } from './dragonPets.js';
// 🐉 原創龍寵物唔喺 Animal Rescue 名單：用 emoji 卡
const petPic = (name, o) => (isDragonPet(name) ? `<div class="pet-pic" style="--pic-bg:${rarityOf(o?.rarity || 'Common').color}"><span class="emoji">${PET_EMOJI[name] || '🐉'}</span></div>` : arPetPic(name, o));
import { isMuted, getMusicVolume, isMusicMuted } from '../../src/sound.js';
import { mutationFxHidden } from '../../src/fireAura.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = short;
const tile = (icon, color, value, label, sub = '', live = '') => `<div class="st-tile" style="--c:${color}">
    <span class="st-ico">${icon}</span>
    <div class="st-tile-txt"><b class="st-val"${live ? ` data-live="${live}"` : ''}>${value}</b><span class="st-lbl">${label}</span>${sub ? `<small class="st-sub">${sub}</small>` : ''}</div>
  </div>`;
const sw = (id, on, label) => `<button type="button" class="st-switch ${on ? 'on' : ''}" data-act="setting" data-arg="${id}" role="switch" aria-checked="${on}" aria-label="${label}"><i></i><span>${on ? 'ON' : 'OFF'}</span></button>`;
const row = (icon, title, desc, control) => `<div class="st-row"><span class="st-row-ico">${icon}</span><div class="st-row-txt"><b>${title}</b>${desc ? `<small>${desc}</small>` : ''}</div><div class="st-row-ctl">${control}</div></div>`;
const section = (icon, title, extra, body) => `<section class="st-sec"><h3 class="st-h"><span>${icon}</span>${title}${extra ? `<small>${extra}</small>` : ''}</h3>${body}</section>`;
const playTime = () => {
  const m = Math.floor((state.playSeconds || 0) / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
};
const allPets = () => [...state.slots.filter((s) => s && s.kind === 'pet'), ...(state.bag || []).filter((s) => s.kind === 'pet')];

function heroHtml() {
  const skin = RANGER_SKINS.find((s) => s.id === state.skin) || RANGER_SKINS[0];
  const total = new Set(Object.values(PETS).flatMap((b) => Object.values(b).flat())).size;
  const found = Object.keys(state.index || {}).length;
  const pct = Math.round((found / total) * 100);
  const onPlot = state.slots.filter((s) => s && s.kind === 'pet').length;
  return `<section class="st-hero">
    <div class="st-avatar">${rangerSkinPic(skin)}</div>
    <div class="st-hero-main">
      <div class="st-hello">🥚🪽 Fly for Eggs</div>
      <div class="st-name">Ranger</div>
      <div class="st-chips">
        <span>🥚 <b>${fmt(state.eggsFound || 0)}</b> eggs stolen</span>
        <span>🐣 <b>${fmt(state.hatched || 0)}</b> hatched</span>
        <span>🟫 <b>${onPlot}/${PLOTS[state.plot - 1].slots}</b> on your plot</span>
        <span>🧑 ${esc(skin.name)}</span>
      </div>
      <div class="st-bar" title="Pet Index ${pct}%"><i style="width:${pct}%"></i><span>📖 Pet Index · ${found}/${total} · ${pct}%</span></div>
    </div>
  </section>`;
}

function tilesHtml(mps) {
  const wing = WINGS[state.wing - 1];
  return `<div class="st-grid">
    ${tile('💰', '#ffd54f', `$${fmt(state.money)}`, 'Money', `total earned $${fmt(state.totalEarned || 0)}`, 'money')}
    ${tile('💵', '#69f0ae', `$${fmt(mps)}`, 'Per second', 'from your plot pets', 'mps')}
    ${tile('⚡', '#80d8ff', fmt(state.jumpPower), 'Jump Power', `max ${fmt(wing.maxPower)} · jump ${jumpHeight().toFixed(1)} m`, 'jp')}
    ${tile('🦘', '#4dd0e1', wing.jumps, 'Air Jumps', `${wing.name} Wings ×${wing.mult}`)}
    ${tile('🍔', '#ffb74d', `${Math.round(state.weightKg)} kg`, 'Weight', `falls ${Math.round(fallSpeedKg(state.weightKg))} m/s`, 'kg')}
    ${tile('🎟️', '#b388ff', fmt(state.tickets || 0), 'Skin Tickets', 'from 📜 daily Quests')}
    ${tile('⬆', '#b3e5fc', `${Math.round(state.highest || 0)} m`, 'Highest jump', '')}
    ${tile('🦁', '#a5d6a7', fmt(state.bossEscapes || 0), 'Boss escapes', `caught ${fmt(state.bossCaught || 0)} times`)}
    ${tile('⏱️', '#90caf9', playTime(), 'Play time', '', 'time')}
  </div>`;
}

function upgradesHtml() {
  const card = (icon, title, lv, max, name, sub, color) => `<div class="st-train" style="--c:${color}">
      <span class="st-ico">${icon}</span>
      <div class="st-train-txt">
        <div class="st-train-top"><b>${title}</b><span class="st-lv">Lv ${lv}${lv >= max ? ' · MAX' : ` / ${max}`}</span></div>
        <small>${esc(name)} · ${sub}</small>
        <div class="st-bar slim"><i style="width:${Math.round((lv / max) * 100)}%"></i></div>
      </div>
    </div>`;
  const tl = state.tramp || 1;
  return `<div class="st-two">
    ${card('🪽', 'Wings', state.wing, WINGS.length, `${WINGS[state.wing - 1].name} Wings`, `${WINGS[state.wing - 1].jumps} jumps`, '#80d8ff')}
    ${card('🤸', 'Trampoline', tl, TRAMPS.length, TRAMPS[tl - 1].name, `bar ×${TRAMPS[tl - 1].fill}`, '#4fc3f7')}
    ${card('🍔', 'Weight', state.weight, WEIGHTS.length, WEIGHTS[state.weight - 1].name, `up to ${WEIGHTS[state.weight - 1].kg} kg`, '#ffb74d')}
    ${card('🟫', 'Plot', state.plot, PLOTS.length, `${PLOTS[state.plot - 1].name} Plot`, `${PLOTS[state.plot - 1].slots} spaces · hatch ×${PLOTS[state.plot - 1].hatch}`, '#bcaaa4')}
  </div>`;
}

function petsHtml() {
  const pets = allPets();
  if (!pets.length) return '<p class="st-empty">No pets yet - steal an egg from the clouds and hatch it on your 🟫 plot!</p>';
  const top = [...pets].sort((a, b) => petMoney(b) - petMoney(a)).slice(0, 8);
  const rows = top.map((p) => {
    const r = rarityOf(p.rarity);
    const muts = (p.mutations || []).map((id) => mutationOf(id)).filter(Boolean).map((m) => `<span class="st-mut" style="--m:${m.color}">${m.emoji} ${m.name}</span>`).join('');
    const onPlot = state.slots.includes(p);
    return `<div class="st-pet" style="--rc:${r.color}">
      <div class="st-pet-pic">${petPic(p.name, { rarity: p.rarity })}</div>
      <div class="st-pet-txt">
        <b>${PET_EMOJI[p.name] || '🐾'} ${esc(p.name)}</b>
        <div class="st-pet-tags"><span class="st-rar">${r.id}</span>${muts}</div>
        <small>⚖️ ${kgText(p.kg || 0)} · ${onPlot ? '🟫 Plot' : '🎒 Bag'}</small>
      </div>
      <div class="st-pet-money">$${fmt(petMoney(p))}<small>/sec</small></div>
    </div>`;
  }).join('');
  const more = pets.length - top.length;
  return `<div class="st-pets">${rows}</div>${more > 0 ? `<p class="st-more">+ ${more} more pet${more === 1 ? '' : 's'} · see them all in 🥚 Pets and 🎒 Bag</p>` : ''}`;
}

function bossesHtml() {
  return `<div class="st-bosses">${BIOMES.filter((b) => b.open).map((b) => {
    const kg = recommendedKg(b.dropSpeed);
    const lvOk = state.weight >= recommendedWeight(b.dropSpeed);
    const kgOk = state.weightKg >= kg;
    const jpOk = state.jumpPower >= b.needJump;
    const ok = kgOk && jpOk;
    return `<div class="st-boss ${ok ? 'ok' : ''}">
      <span class="st-boss-ico">${BOSS_EMOJIS[b.id] || '👹'}</span>
      <div class="st-boss-txt"><b>${esc(b.boss)}</b><small>${b.emoji} ${esc(b.name)}</small></div>
      <div class="st-boss-need"><span class="${jpOk ? 'ok' : ''}">⚡ ${fmt(b.needJump)}</span><span class="${kgOk ? 'ok' : lvOk ? '' : ''}">🍔 ${kg} kg</span></div>
      <span class="st-boss-badge">${ok ? '✅' : '🔒'}</span>
    </div>`;
  }).join('')}</div>`;
}

function settingsHtml() {
  const vol = Math.round(getMusicVolume() * 100);
  return `<div class="st-settings">
    ${row('🎵', 'Music', 'Every biome has its own song', sw('music', !isMusicMuted(), 'Music'))}
    ${row('🔉', 'Music Volume', '', `<input type="range" class="st-range" min="0" max="100" step="5" value="${vol}" data-vol aria-label="Music volume" style="--v:${vol}%"><output class="st-range-val">${vol}%</output>`)}
    ${row('🔊', 'All Sounds', 'Music and sound effects · shortcut <kbd>M</kbd>', sw('sound', !isMuted(), 'All sounds'))}
    ${row('✨', 'Mutation Effects', 'Turn OFF to hide auras and sparkles on mutated pets (faster game). Pets keep their mutations and money!', sw('mutfx', !mutationFxHidden(), 'Mutation effects'))}
    ${row('👁️', 'Show Pets', 'Turn OFF to hide pets on your plot (faster game)', sw('pets', !state.hidePets, 'Show pets'))}
    ${row('🐇', 'Low Jump', 'Small hops (easier to land on close clouds) · shortcut <kbd>C</kbd>', sw('slow', !!state.lowJump, 'Low jump'))}
  </div>`;
}

// 🧹 Reset：0 = 普通、1 = 問第一次、2 = 問第二次（同 Animal Rescue 一樣問兩次，唔用 window.confirm）
export const reset = { step: 0, readyAt: 0 };
function dangerHtml() {
  if (reset.step === 0) return `<div class="st-danger-txt"><b>🧹 Reset Progress</b><small>Start Fly for Eggs again from zero.</small></div><button type="button" class="st-btn danger" data-act="reset" data-arg="ask">Reset Progress</button>`;
  if (reset.step === 1) return `<div class="st-danger-txt"><b>⚠️ Are you sure?</b><small>This deletes <b>ALL</b> your pets, eggs, money, wings and upgrades!</small></div><div class="st-danger-btns"><button type="button" class="st-btn danger" data-act="reset" data-arg="sure">Yes, I'm sure</button><button type="button" class="st-btn" data-act="reset" data-arg="cancel">Cancel</button></div>`;
  return `<div class="st-danger-txt"><b>😱 Are you REALLY sure?</b><small>Last chance! Your game starts again from the very beginning.</small></div><div class="st-danger-btns"><button type="button" class="st-btn" data-act="reset" data-arg="cancel">No, keep my stuff!</button><button type="button" class="st-btn danger big" data-act="reset" data-arg="go">YES, RESET EVERYTHING</button></div>`;
}

export function profileHtml(mps) {
  return `<div class="ffe-prof"><div class="st">
    ${heroHtml()}
    ${tilesHtml(mps)}
    ${section('🏋️', 'Upgrades', '', upgradesHtml())}
    ${section('🐾', 'Top Pets', `${allPets().length} pets`, petsHtml())}
    ${section('👹', 'Bosses', '✅ = you have the ⚡ Jump Power and 🍔 weight', bossesHtml())}
    ${section('⚙️', 'Settings', '', settingsHtml())}
    <section class="st-danger" data-step="${reset.step || ''}">${dangerHtml()}</section>
  </div></div>`;
}

// 開住：每秒淨係更新數字（唔成塊重畫，拉緊 Volume 都唔會跳）
export function updateProfileLive(body, mps) {
  const live = (k, v) => {
    const el = body.querySelector(`[data-live="${k}"]`);
    if (el && el.textContent !== v) el.textContent = v;
  };
  live('money', `$${fmt(state.money)}`);
  live('mps', `$${fmt(mps)}`);
  live('jp', fmt(state.jumpPower));
  live('kg', `${Math.round(state.weightKg)} kg`);
  live('time', playTime());
}
