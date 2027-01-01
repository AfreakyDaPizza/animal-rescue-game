// 📖 Animal Index 面板 v2（Issue #25，小朋友 2026-11-29：「Index UI very ugly」）
// - 分頁：🐾 Animals、✨ Special Pets、🏃 Treadmills、📚 Student Tables、💗 Machines（每個分頁有進度數字）
// - Animals：上面一個進度圈 + 每個生態區一粒快捷掣（撳就跳去嗰區）；每區一個彩色頭（進度條、獎金）
// - 動物卡：框嘅顏色 = 稀有度（普通動物用你擁有嗰隻最好嘅稀有度；未有就灰色）；未搵到 = 黑影 + 🔒
// - 撳搵到咗嘅動物 → 3D 睇圖（src/indexViewer.js，hud.js 處理 data-view）
import { state } from './state.js';
import { short } from './format.js';
import { NY_PETS, ANIMALS, HALLOWEEN_PETS, CHEST_PETS, METEOR_PETS, DEMONIC_CHEST_PETS, DEMONIC_EGG_PETS, TAME_ANIMALS, TAME_PETS, KINGDOM_PETS, WINTER_PETS, ROYAL_PETS, SEASON_PETS, FUSION_ALTAR_PETS, ULTIMATE_PET, animalsInBiome } from './data/animals.js';
import { HALLOWEEN_BIOMES } from './data/halloween.js';
import { DIVE_PETS } from './data/divePets.js'; // 🌊 Krampus' Dimension 潛水寵物
import { TITAN_PETS } from './data/titan.js'; // 🏔️ Titan Peaks 活動
import { BOUNTY_PETS } from './data/gunnerShop.js'; // 💥 Krampus' Dimension Gunner 嘅店
import { SANTA_PETS } from './data/santaRng.js'; // 🎰 Issue #38：Index 冇顯示嘅聖誕寵物
import { MINI_PETS } from './data/miniGamePets.js';
import { AA_PETS } from './data/adminAbuse.js';
import { RARITIES, rarityInfo, trainingGainLabel, INDEX_NEW_SPECIES_REWARD, INDEX_BIOME_COMPLETE_REWARD, MAX_TRAINING_LEVEL, MACHINE_LEVELS, METEORIC_MONEY, ALIEN_MONEY, GODFALL_MONEY, FROZEN_MONEY, TUNDRA_MUTATION_MONEY } from './data/balance.js';
import { BIOMES, petBiomeOf } from './data/biomeList.js';
import { TIERS, tierOf, getTierThumbnails, getMachineThumbnails } from './hub.js';
import { petPic } from './animalPics.js';
import { PLOT_SKIN_REWARDS, rewardForBiome, rewardForList, rewardProgress, rewardHint, MUTATION_REWARDS, mutationsOwned } from './data/plotSkinRewards.js';
import { MUTATIONS, mutationInfo, baseMoneyRange } from './data/animals.js';
import { CRATE_PETS, MILESTONE_PET } from './data/frostwayExtras.js'; // 🐉 Issue #41
import { FESTIVE_PETS } from './data/festiveStar.js'; // 🌟 Issue #41 Festive Star：🎁 Festive Chest
import { plotSkinSwatch } from './plotSkins.js';

const fmt = short;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const BIOME_EMOJI = ['🌳', '🌊', '🐦', '🧊', '📦', '⛰️', '👑', '❄️', '⚔️', '🌠', '🪖', '🍭', '🏡', '🏰']; // ⚔️🌠 Issue #38；🐉 Issue #41 聖誕 4 區
const BIOME_COLOR = ['#8bc34a', '#29b6f6', '#66bb6a', '#80deea', '#ffa726', '#bcaaa4', '#b39ddb', '#90caf9', '#ffd54f', '#7986cb', '#ef5350', '#f06292', '#ffb74d', '#4fc3f7'];
const STATUS_COLOR = {
  'Critically Endangered': '#ff5252', Endangered: '#ff9100', Vulnerable: '#ffd740',
  'Near Threatened': '#b2ff59', 'Least Concern': '#69f0ae',
};

// 其他檔案加嘅分頁（🔮 Issue #38：🗿 Rune Golems，runeForge.js）：{ id, icon, label, count: () => '3/50', html: () => '...' }
export const extraIndexTabs = [];
export let indexTab = 'animals';
export const setIndexTab = (t) => (indexTab = t);

// 有咗嘅寵物（例如控制面板俾嘅）都當「搵到」，唔會喺 Index 顯示 ???（唔俾新物種獎金）
function syncOwnedToIndex() {
  for (const p of [...(state.pets || []), ...(state.borrowed || [])]) if (p?.name && !state.indexFound.includes(p.name)) state.indexFound.push(p.name);
}
const has = (name) => state.indexFound.includes(name);
const countFound = (list) => list.filter((a) => has(a.name)).length;
// 每種動物：你有幾多隻、最好嗰隻係咩稀有度
function ownedInfo() {
  const info = new Map();
  for (const p of [...state.pets, ...state.borrowed]) {
    if (!p?.name) continue;
    const x = info.get(p.name) || { n: 0, best: -1 };
    x.n++;
    x.best = Math.max(x.best, RARITIES.findIndex((r) => r.name === (p.rarity || 'Common')));
    info.set(p.name, x);
  }
  return info;
}
const SPECIAL_GROUPS = () => [
  ...HALLOWEEN_BIOMES.map((hb) => ({ icon: hb.emoji, title: hb.name, list: HALLOWEEN_PETS.filter((a) => a.hw === hb.key), how: 'Hatch them from eggs in the 🎃 Halloween world!', color: '#ff9800', locked: 'Not hatched yet', group: '🎃 Halloween Pets' })),
  { icon: '🧟', title: 'Zombified Chest', list: CHEST_PETS, how: 'Buy a Zombified Chest from 🧟🐕 Zonko at the Spawn Ruins!', color: '#9ccc65' },
  { icon: '☄️', title: 'Meteoric Shop', list: METEOR_PETS, how: 'Open a Meteoric Chest (or buy the Cosmic Arcadragon) at the ☄️ Meteoric Shop next to the Magic Library!', color: '#40c4ff' },
  { icon: '😈', title: 'Demonic Chest', list: DEMONIC_CHEST_PETS, how: 'Win a Demonic Chest in the 🧙 Witch Tower and open it from your hotbar!', color: '#ff5252' },
  { icon: '🧙', title: 'Witch Tower Eggs', list: DEMONIC_EGG_PETS, how: 'Win a Lava Bloom or Pumpkgrim egg in the 🧙 Witch Tower and hatch it at the 🪦 Egg Graveyard!', color: '#ce93d8' },
  { icon: '🤠', title: 'Catch & Tame Specials', list: TAME_PETS, how: "Tame animals in 🤠 Catch & Tame and buy it at ⭐ Special's Stall with Tame Tokens!", color: '#ffb74d' },
  { icon: '🧬', title: 'Fusion', list: FUSION_ALTAR_PETS, how: `🦖 Xenoarch Rex: find the secret 🧬 Fusion Altar in the ❄️ Winter Tundra and fuse 1 ❄️ Glaciernorath + 1 🐋 Royal Skywhale! 🐲 ${ULTIMATE_PET}: fuse 1 🐉 Abyssal Icejaw + 1 Eternal ❄️ Glaciernorath + 1 🦣 Grand Yule Mammoth in the secret room in 💥 Gunner's house in 😈 Krampus' Dimension (you need the 🗝️ Secret Christmas Key)!`, color: '#69f0ae', locked: 'Not fused yet' },
  { icon: '🎄', title: 'Winter Event', list: WINTER_PETS, how: '🦌 Festive Reindeer: walk through presents in the 🎅 Santa Parade (5%). 🎅 Santa: trade for it at a 🚂 Holly Train village shop with 🍭 Candy Canes! 🍪🐹🦊🐧 Gingerbread Pup, Elf Hamster, Snow Fox, Nutcracker Penguin: rewards on 🎅 Santa\'s Track (collect Parade presents, talk to Santa at his sleigh)! 🐭 Candy Cane Mouse: Santa Parade presents. 🐭 Gingerbread Mouse + Jingle Bell Mouse: 🚂 Holly Train village shops!', color: '#ff5252' },
  { icon: '🎫', title: 'Season Pass', list: SEASON_PETS.filter((a) => a.from === 'pass'), how: 'Reach the right tier in the ❄️ Season Pass: Snowball Seal (8), Frost Lynx (15), Yeti Cub (22) and the GRAND prize Frostfall Phoenix (30)!', color: '#b388ff' },
  { icon: '🎆', title: 'New Year Season (DIVINE)', list: NY_PETS, how: 'The first DIVINE pet! Reach tier 30 of the 🎆 Season 2 Pass, or buy it in the Season Shop for 1,500 ✨ Wish Stars (Resolution List event, every hour at :10 in January). It makes 175% of your best pet!', color: '#ffe27a' },
  { icon: '❄️', title: 'Seasonal Shop', list: SEASON_PETS.filter((a) => a.from !== 'pass'), how: 'Buy them in the ❄️ Seasonal Shop (Season Pass button) with 🌸 Snowy Petals!', color: '#80d8ff' },
  { icon: '👑', title: 'Royal Chest', list: ROYAL_PETS, how: 'Open a 👑 Royal Chest from your hotbar! (Santa Parade presents, the Christmas Calendar, the Holly Train)', color: '#ffd54f' },
  // 🎄 Issue #38（小朋友 2026-12-10：「IN THE INDEX IT DOESNT SHOW SOME OF THE CHRISTMAS PETS」）
  { icon: '🎰', title: 'Santa RNG', list: SANTA_PETS, how: 'Spin the 🎰 Santa RNG Machine in the 🎄 Christmas Hall (press E to spin, I for the chances)!', color: '#ff1744', locked: 'Not rolled yet' },
  { icon: '🎮', title: 'Christmas Mini Games', list: MINI_PETS, how: 'Win 1st place in a 🎄 Christmas mini game for a super rare 0.1% chance: Tree Decorating → Decorator Santa · Santa Driver → Reindeero and Santa · Snowball Fight → Snowdilo. 🌲 Taiga Golem: catch 100 ⭐ Legendaries in the Tundra Catch & Tame!', color: '#66bb6a', locked: 'Not won yet' },
  { icon: '📢', title: 'Admin Abuse', list: AA_PETS, how: '📢 Admin Abuse (Sundays): 🎅 Christmas Bros show up at the end in the Smuggler\'s Compound · ⛄ Good Snowman: beat the ☃️ Evil Snowman Boss!', color: '#ffab40', locked: 'Not found yet' },
  { icon: '🌊', title: 'Dive', list: DIVE_PETS, how: "Dive into the icy Christmas ocean in 😈 Krampus' Dimension with 🤿 Rud and find them! The first one is 🐟 Fisch - the deepest is the 🐉 Abyssal Icejaw!", color: '#4fc3f7', locked: 'Not found yet' },
  { icon: '💥', title: 'Bounty Experiments', list: BOUNTY_PETS, how: "Beat Bosses in the bunkers with 🔫 Gunner in 😈 Krampus' Dimension: every 100 🎯 Bounty Points gives you #001 The Abomination, #002 Hydra Aurora or #003 Yeti Duke! 🧪 Experiment #102 hatches from an egg in Gunner's Shop.", color: '#ffb300', locked: 'Not found yet' },
  { icon: '🏔️', title: 'Titan Peaks', list: TITAN_PETS, how: '🏔️ TITAN PEAKS event (Admin Abuse and special events): go to the biome on the warning, smash through the golden rocks and wake up the ⛰️ Mountain Titan! (one per event)', color: '#ffc107', locked: 'Not woken up yet' },
  { icon: '🎁', title: 'Frostway Crate', list: CRATE_PETS, how: 'Bonk 👹 hexed monsters in the 4 Christmas biomes for 🔔 Hex Ornaments, then open a 🎁 Frostway Crate on the ❄️ Frostway Crossing!', color: '#80d8ff', locked: 'Not opened yet' }, // 🐉 Issue #41
  { icon: '🌟', title: 'Festive Chest', list: FESTIVE_PETS, how: '🌟 FESTIVE STAR event (every hour at :35 from Christmas Day): collect ✨ Star Ore, craft a 🎁 Festive Chest at the ⭐ Star Forge and open it! 1 in 3 for each pet.', color: '#ffd54f', locked: 'Not opened yet' }, // 🌟 Issue #41
  { icon: '🌟', title: 'Frostway Milestone', list: [MILESTONE_PET], how: 'Collect 500,000 🔔 Hex Ornaments in your whole life (spending them does not reset it)!', color: '#b388ff', locked: 'Keep collecting Hex Ornaments' },
  { icon: '👼', title: 'Kingdom Parkour', list: KINGDOM_PETS, how: 'Bounce on the glowing 🍄 mushrooms up the floating islands in the 👑 Enchanted Kingdom and reach the top!', color: '#fff176' },
  ...[['savanna', '🦒', 'Savanna'], ['desert', '🐪', 'Desert'], ['taiga', '🌲', 'Taiga']].map(([map, icon, title]) => ({ icon, title, list: TAME_ANIMALS.filter((a) => a.map === map), how: 'Go through the Catch & Tame portal, lasso wild animals and tame them with your flute!', color: '#a1887f', locked: 'Not tamed yet', group: '🤠 Catch & Tame' })),
];

// ---------- 卡 ----------
// 💰 Issue #38：基本 $/秒（冇變異／boost）；普通動物冇固定稀有度 → 用你最好嗰隻（冇就 Common）
function moneyText(a, rarity) {
  const m = baseMoneyRange(a, a.rarity || rarity || 'Common');
  if (m.mult) return `x${m.mult} your best pet /s`;
  return `${m.lo === m.hi ? `$${fmt(m.lo)}` : `$${fmt(m.lo)}–$${fmt(m.hi)}`}/s${a.rarity ? '' : ` (${rarity || 'Common'})`}`;
}
function card(a, owned, lockedText = 'Not rescued yet') {
  if (!has(a.name)) {
    return `<div class="ix-card locked">
      <div class="ix-pic">${petPic(a.name, { silhouette: true })}<span class="ix-lock">🔒</span></div>
      <b class="ix-name">???</b><span class="ix-hint">${lockedText}</span>
    </div>`;
  }
  const o = owned.get(a.name);
  // 稀有度：特別寵物有自己嘅；普通動物用你最好嗰隻（冇就唔顯示）
  const rar = a.rarity ? rarityInfo(a.rarity) : o && o.best >= 0 ? RARITIES[o.best] : null;
  const rc = rar ? rar.color : '#78909c';
  const tier = rar ? RARITIES.indexOf(rar) : -1;
  const kg = a.kg ? `${a.kg[0].toLocaleString('en-US')}–${a.kg[1].toLocaleString('en-US')} kg` : '';
  return `<div role="button" tabindex="0" class="ix-card ${tier >= 3 ? 'shiny' : ''} ${tier >= 4 ? 'mythic' : ''}" data-view="${esc(a.name)}" style="--rc:${rc}" title="${esc(a.fact || '')}">
    <div class="ix-pic">${petPic(a.name, { rarity: rar?.name || a.rarity })}${o ? `<span class="ix-owned" title="You have ${o.n}">×${o.n}</span>` : ''}<span class="ix-3d">🔍 3D</span></div>
    <b class="ix-name">${esc(a.name)}</b>
    <div class="ix-tags">${rar ? `<span class="ix-rar">${a.rarity ? '' : 'Best: '}${rar.name}</span>` : ''}${STATUS_COLOR[a.status] ? `<span class="ix-status" style="--s:${STATUS_COLOR[a.status]}">${esc(a.status)}</span>` : ''}</div>
    ${kg ? `<span class="ix-kg">⚖️ ${kg}</span>` : ''}
    <span class="ix-kg ix-money" title="Base money per second (no mutations or boosts)">💰 ${moneyText(a, rar?.name)}</span>
    ${a.fact ? `<p class="ix-fact">${esc(a.fact)}</p>` : ''}
  </div>`;
}
// 🎨 Index 獎勵 Plot Skin 小牌（小朋友 2026-11-30：Index 要見到獎勵）：細色板 + 名 + 鎖／已解鎖
function rewardChip(r, cls = '') {
  if (!r) return '';
  const [got, total] = rewardProgress(r);
  const on = total > 0 && got >= total;
  const sw = plotSkinSwatch(r.id);
  return `<div class="ix-reward ${on ? 'on' : ''} ${cls}" title="${esc(rewardHint(r))}: ${esc(r.text)}">
    <i class="ix-reward-sw" style="--ring:${sw?.ring || '#fff'};${sw ? `background-image:url(${sw.url})` : ''}"><span>${r.emoji}</span></i>
    <span class="ix-reward-txt">🎨 Reward: <b>${esc(r.name)}</b> <small>Plot Skin</small></span>
    <em>${on ? '✔ Unlocked! Equip at 🎨 Plot Skins' : `🔒 ${got}/${total}`}</em></div>`;
}
function groupHtml(id, icon, title, sub, list, color, owned, lockedText, reward = null) {
  const got = countFound(list);
  const done = got === list.length && list.length > 0;
  return `<section class="ix-sec ${done ? 'done' : ''}" id="${id}" style="--c:${color}">
    <header class="ix-sec-head">
      <span class="ix-sec-ico">${icon}</span>
      <div class="ix-sec-txt"><b>${title}</b><small>${sub}</small>${rewardChip(reward)}</div>
      <div class="ix-sec-count">${done ? '<span class="ix-done">✅ Complete!</span>' : ''}<b>${got}<small>/${list.length}</small></b><div class="ix-bar"><i style="width:${list.length ? (got / list.length) * 100 : 0}%"></i></div></div>
    </header>
    <div class="ix-grid">${list.map((a) => card(a, owned, lockedText)).join('')}</div>
  </section>`;
}
const ring = (got, total, label) => `<div class="ix-ring" style="--p:${total ? Math.round((got / total) * 100) : 0}"><div><b>${got}</b><small>/${total}</small></div></div><div class="ix-ring-lbl">${label}</div>`;

// ---------- 分頁 ----------
function animalTab() {
  const owned = ownedInfo();
  const found = countFound(ANIMALS);
  const biomes = BIOMES.map((biome, mb) => {
    const b = petBiomeOf(mb); // ❄️ 雪原：地圖 7、寵物 10
    return { biome, mb, b, list: animalsInBiome(b) };
  }).filter((x) => x.list.length); // 🗑️ Issue #39：Godfall／Starfall 冇自己嘅寵物（刪咗），唔顯示空嘅生態區
  const jumps = biomes.map(({ biome, mb, list }) => {
    const got = countFound(list);
    return `<button type="button" class="ix-jump ${got === list.length ? 'done' : ''}" data-jump="ix-b${mb}" style="--c:${BIOME_COLOR[mb]}" title="${esc(biome.short)}"><span>${BIOME_EMOJI[mb] || '🌿'}</span><b>${got}/${list.length}</b><i style="--w:${list.length ? (got / list.length) * 100 : 0}%"></i></button>`;
  }).join('');
  return `<div class="ix-hero">
      <div class="ix-hero-ring">${ring(found, ANIMALS.length, 'species')}</div>
      <div class="ix-hero-txt">
        <b>Animal Index</b>
        <p>Rescue a <b>new species</b> for a reward 💰 and complete a <b>whole biome</b> for a big bonus! Tap an animal you found to see it in 3D.</p>
        <div class="ix-jumps">${jumps}</div>
        ${rewardChip(PLOT_SKIN_REWARDS.find((r) => r.unlock.all), 'big')}
      </div>
    </div>
    ${biomes.map(({ biome, mb, b, list }) => groupHtml(`ix-b${mb}`, BIOME_EMOJI[mb] || '🌿', esc(biome.short), `Biome ${mb + 1} · New species <b>+$${fmt(INDEX_NEW_SPECIES_REWARD[b])}</b> · Complete <b>+$${fmt(INDEX_BIOME_COMPLETE_REWARD[b])}</b>`, list, BIOME_COLOR[mb], owned, undefined, rewardForBiome(mb))).join('')}`;
}
function specialTab() {
  const owned = ownedInfo();
  const groups = SPECIAL_GROUPS();
  const all = groups.flatMap((g) => g.list);
  let html = `<div class="ix-hero">
      <div class="ix-hero-ring">${ring(countFound(all), all.length, 'special pets')}</div>
      <div class="ix-hero-txt"><b>✨ Special Pets</b><p>Pets from eggs, chests, shops, the Witch Tower, Catch & Tame and secret places. Each one has a set rarity!</p>
      <div class="ix-jumps">${groups.map((g, i) => `<button type="button" class="ix-jump ${countFound(g.list) === g.list.length ? 'done' : ''}" data-jump="ix-s${i}" style="--c:${g.color}" title="${esc(g.title)}"><span>${g.icon}</span><b>${countFound(g.list)}/${g.list.length}</b><i style="--w:${(countFound(g.list) / g.list.length) * 100}%"></i></button>`).join('')}</div></div>
    </div>`;
  html += mutationCard();
  let lastGroup = null;
  groups.forEach((g, i) => {
    if (g.group && g.group !== lastGroup) {
      const inGroup = groups.filter((x) => x.group === g.group).flatMap((x) => x.list);
      html += `<h2 class="ix-group">${g.group} <small>${countFound(inGroup)}/${inGroup.length}</small></h2>${rewardChip(rewardForList(inGroup), 'group')}`;
    }
    lastGroup = g.group || null;
    html += groupHtml(`ix-s${i}`, g.icon, esc(g.title), g.how, g.list, g.color, owned, g.locked || 'Not found yet', g.group ? null : rewardForList(g.list));
  });
  return html;
}
// 🧬 Issue #38：變異獎勵卡（你啲寵物有咗幾多種唔同變異 → 🧪 Mutation Lab／🌈 Prismatic Mutation）
function mutationCard() {
  const got = new Set(mutationsOwned());
  const chips = MUTATIONS.map((m) => {
    const info = mutationInfo(m);
    return `<span class="ix-mut ${got.has(m) ? 'on' : ''}" style="--mc:${info.color}" title="${esc(info.name)}${got.has(m) ? '' : ' (not yet)'}">${info.emoji} ${got.has(m) ? esc(info.name) : '???'}</span>`;
  }).join('');
  const done = got.size >= MUTATIONS.length;
  return `<section class="ix-sec ${done ? 'done' : ''}" style="--c:#b388ff">
    <header class="ix-sec-head">
      <span class="ix-sec-ico">🧬</span>
      <div class="ix-sec-txt"><b>Mutation rewards</b><small>Get pets with <b>different mutations</b> (Shards, machines, events) to unlock free Plot Skins!</small>${MUTATION_REWARDS().map((r) => rewardChip(r)).join(' ')}<div class="ix-muts">${chips}</div></div>
      <div class="ix-sec-count">${done ? '<span class="ix-done">✅ Complete!</span>' : ''}<b>${got.size}<small>/${MUTATIONS.length}</small></b><div class="ix-bar"><i style="width:${(got.size / MUTATIONS.length) * 100}%"></i></div></div>
    </header>
  </section>`;
}
function tierCard(img, name, got, current, level, lines) {
  return `<div class="ix-tier ${got ? '' : 'locked'} ${current ? 'current' : ''}">
    <div class="ix-tier-pic"><img src="${img}" alt="">${got ? '' : '<span class="ix-lock">🔒</span>'}<span class="ix-lvl">${level}</span></div>
    ${current ? '<span class="ix-yours">⭐ YOU HAVE THIS</span>' : ''}
    <b class="ix-name">${got ? esc(name) : '???'}</b>
    <div class="ix-tier-info">${lines}</div>
  </div>`;
}
function tiersTab(kind) {
  const key = kind === 'treadmill' ? 'treadmillLevel' : 'tableLevel';
  const stat = kind === 'treadmill' ? 'speed' : 'iq';
  const level = state[key];
  const pics = getTierThumbnails(kind);
  const unlocked = TIERS.filter((t) => level >= t.minLevel).length;
  return `<div class="ix-hero">
      <div class="ix-hero-ring">${ring(unlocked, TIERS.length, 'designs')}</div>
      <div class="ix-hero-txt"><b>${kind === 'treadmill' ? '🏃 Treadmills' : '📚 Student Tables'}</b><p>Your ${kind === 'treadmill' ? 'Treadmill' : 'Student Table'} is <b>Level ${level} / ${MAX_TRAINING_LEVEL}</b>. Upgrade it in the Hub to unlock a cooler design and train faster!</p></div>
    </div>
    <div class="ix-tiers">${TIERS.map((t, i) => {
      const got = level >= t.minLevel;
      return tierCard(pics[i], t.name, got, tierOf(level) === i, `Lv ${t.minLevel}+`,
        got ? `<span>+${trainingGainLabel(t.minLevel, stat, fmt)} ${stat === 'speed' ? '⚡ Speed' : '🧠 IQ'}/sec</span>` : `<span>🔒 Unlock at Level ${t.minLevel}</span>`);
    }).join('')}</div>`;
}
function machinesTab() {
  const pics = getMachineThumbnails();
  const level = state.machineLevel;
  return `<div class="ix-hero">
      <div class="ix-hero-ring">${ring(Math.min(level, MACHINE_LEVELS.length), MACHINE_LEVELS.length, 'upgrades')}</div>
      <div class="ix-hero-txt"><b>💗 Happy Machines</b><p>Put rescued animals in a Happy Machine to get pets. 🌙 Machines are <b>10x faster at night!</b></p></div>
    </div>
    <div class="ix-tiers">${MACHINE_LEVELS.map((lv, i) => {
      const got = level >= i + 1;
      const faster = lv.timeFactor < 1 ? `⏱️ ${Math.round((1 - lv.timeFactor) * 100)}% faster` : '⏱️ Normal speed';
      const lines = got
        ? `<span>${faster}</span>${lv.double ? `<span>${lv.triple ? '👯 3' : '👯 2'} pets at once · 🦣 ${Math.round(lv.giantChance * 100)}% GIANT</span>` : ''}${lv.quiz ? '<span>❓ Answer questions to speed up</span>' : ''}${lv.meteoricChance ? `<span>☄️ ${Math.round(lv.meteoricChance * 100)}% METEORIC (x${METEORIC_MONEY})</span>` : ''}${lv.alienChance ? `<span>👽 ${Math.round(lv.alienChance * 100)}% ALIEN (x${ALIEN_MONEY})</span>` : ''}${lv.godfallChance ? `<span>⚔️ ${Math.round(lv.godfallChance * 100)}% GODFALL (x${GODFALL_MONEY})</span>` : ''}${lv.frozenChance ? `<span>🧊 ${Math.round(lv.frozenChance * 100)}% FROZEN (x${FROZEN_MONEY})</span>` : ''}${lv.tundraChance ? `<span>🏔️ ${Math.round(lv.tundraChance * 100)}% TUNDRA (x${TUNDRA_MUTATION_MONEY})</span>` : ''}`
        : `<span>🔒 $${fmt(lv.cost)} to unlock</span>`;
      return tierCard(pics[i], lv.name, got, level === i + 1, `Lv ${i + 1}`, lines);
    }).join('')}</div>`;
}

export function indexHtml() {
  syncOwnedToIndex();
  const specialAll = SPECIAL_GROUPS().flatMap((g) => g.list);
  const tUnlocked = (key) => TIERS.filter((t) => state[key] >= t.minLevel).length;
  const tabs = [
    ['animals', '🐾', 'Animals', `${countFound(ANIMALS)}/${ANIMALS.length}`],
    ['special', '✨', 'Special Pets', `${countFound(specialAll)}/${specialAll.length}`],
    ['treadmill', '🏃', 'Treadmills', `${tUnlocked('treadmillLevel')}/${TIERS.length}`],
    ['table', '📚', 'Student Tables', `${tUnlocked('tableLevel')}/${TIERS.length}`],
    ['machines', '💗', 'Machines', `${Math.min(state.machineLevel, MACHINE_LEVELS.length)}/${MACHINE_LEVELS.length}`],
    ...extraIndexTabs.map((t) => [t.id, t.icon, t.label, t.count()]),
  ];
  const bar = `<nav class="ix-tabs">${tabs.map(([id, icon, label, n]) => `<button type="button" data-tab="${id}" class="${indexTab === id ? 'active' : ''}"><span class="ix-tab-ico">${icon}</span><span class="ix-tab-lbl">${label}</span><small>${n}</small></button>`).join('')}</nav>`;
  const extra = extraIndexTabs.find((t) => t.id === indexTab);
  const body = extra ? extra.html() : indexTab === 'special' ? specialTab() : indexTab === 'machines' ? machinesTab() : indexTab === 'treadmill' || indexTab === 'table' ? tiersTab(indexTab) : animalTab();
  return `<div class="ix">${bar}<div class="ix-body">${body}</div></div>`;
}
