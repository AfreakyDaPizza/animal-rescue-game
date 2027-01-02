// ⚙️ Gears（小朋友 Issue #10）：背包「Gears」分頁入面嘅道具
// 存法：state.gears = [{ type: 'halloweenShard' }, { type: 'meteoricShard' }, …]（同一種可以有好多粒，背包會疊埋顯示 ×N）
// 其他檔案加 gear：addGear('zombieChest', 5); save();（寶箱、Shard 都一樣；或者 chests.js 嘅 giveChests 會順手存檔 + 彈提示）
// mutate()：用嗰陣俾寵物邊個變異（null = 呢隻寵物用唔到，例如已經有晒）

import { state } from '../state.js';
import { hasMutation, mutationInfo, MUTATIONS } from './animals.js';
import { SHARD_PHANTOM_CHANCE } from './balance.js';

// 🖱️ Issue #38（小朋友：「press click to hit with gear not e」）：打嘢嘅 Gear（🔨 🏏 🧤）用滑鼠左鍵；手機 = USE 掣
export const HIT_GEARS = ['plasmaHammer', 'frostBat', 'runeBat', 'frostGlove', 'starRemover', 'starLasso']; // ⭐🪢 Issue #41 Festive Star（festiveStar.js）
const isMobileUI = () => typeof document !== 'undefined' && !!document.body?.classList.contains('mobile');
export const hitKey = () => (isMobileUI() ? 'USE' : 'Click'); // 提示字用：<kbd>${hitKey()}</kbd>
export const hitVerb = () => (isMobileUI() ? 'tap USE' : 'CLICK');

export const GEARS = {
  // 🔮 Halloween Shard：Statue of Halloween 用 400 Soul Dust 換；揀一隻寵物 → 一定中，50/50 👻 Spectral 或者 🟣 Phantom
  halloweenShard: {
    name: 'Halloween Shard', emoji: '🔮', color: '#b388ff', rarity: 'Epic', art: 'halloween', // art：src/gearArt.js 嘅樣
    desc: () => `Pick a pet: it becomes 👻 SPECTRAL x${mutationInfo('spectral').money} or 🟣 PHANTOM x${mutationInfo('phantom').money}!`,
    where: 'Trade Soul Dust at the 🗿 Statue of Halloween',
    mutate(pet) {
      let kind = Math.random() * 100 < SHARD_PHANTOM_CHANCE ? 'phantom' : 'spectral';
      if (hasMutation(pet, kind)) kind = kind === 'phantom' ? 'spectral' : 'phantom'; // 已經有一樣：畀另一樣
      return hasMutation(pet, kind) ? null : kind;
    },
    canUse: (pet) => !(hasMutation(pet, 'spectral') && hasMutation(pet, 'phantom')),
    portal: true, // 地塊上面嘅寵物：播 Halloween 傳送門動畫（halloweenShards.js）
  },
  // ☄️ Meteoric Shard：Meteoric Shop（另一個幫手整緊）賣；揀一隻寵物 → ☄️ Meteoric
  meteoricShard: {
    name: 'Meteoric Shard', emoji: '☄️', color: '#40c4ff', rarity: 'Legendary', art: 'meteoric', mutation: 'meteoric',
    desc: () => `Pick a pet: it becomes ☄️ METEORIC x${mutationInfo('meteoric').money}!`,
    where: 'Buy it at the ☄️ Meteoric Shop',
    mutate: (pet) => (hasMutation(pet, 'meteoric') ? null : 'meteoric'),
    canUse: (pet) => !hasMutation(pet, 'meteoric'),
  },
  // 🌌 Astral Reroll：Meteoric Chest 1% 開到；揀一隻寵物 → 🌌 Astral（加落去，唔會洗走其他變異）
  astralReroll: {
    name: 'Astral Reroll', emoji: '🌌', color: '#ea80fc', rarity: 'Mythic', art: 'astral', mutation: 'astral',
    desc: () => `Pick a pet: it becomes 🌌 ASTRAL x${mutationInfo('astral').money}!`,
    where: 'Open a ☄️ Meteoric Chest (1% chance)',
    mutate: (pet) => (hasMutation(pet, 'astral') ? null : 'astral'),
    canUse: (pet) => !hasMutation(pet, 'astral'),
  },
  // 🧰 寶箱（小朋友 2026-10-22）：買咗入背包，放上快捷欄，撳滑鼠／E 開（chests.js），唔係變異用
  // chest: true = 背包「Use」／快捷欄 E 係開箱，唔係揀寵物
  zombieChest: {
    name: 'Zombified Chest', emoji: '🧟', color: '#76ff03', rarity: 'Epic', chest: true,
    desc: () => 'Put it in your hotbar and click to open it! Candy Corn or a NEW spooky pet inside.',
    where: "Buy it from 🧟🐕 Zonko in the Halloween World (500 🌽)",
    mutate: () => null,
    canUse: () => false,
  },
  meteorChest: {
    name: 'Meteoric Chest', emoji: '🧰', color: '#40c4ff', rarity: 'Legendary', chest: true,
    desc: () => 'Put it in your hotbar and click to open it! A NEW Meteoric pet or a super rare 🌌 Astral Reroll inside.',
    where: 'Buy it at the ☄️ Meteoric Shop (100 💎)',
    mutate: () => null,
    canUse: () => false,
  },
  // 😈 Demonic Chest（小朋友 Issue #11）：Witch Tower 獎品；開出 5 隻 Demonic 寵物（機會率：balance.js DEMONIC_CHEST_DROPS）
  demonicChest: {
    name: 'Demonic Chest', emoji: '😈', color: '#ff3d00', rarity: 'Legendary', chest: true,
    desc: () => 'Put it in your hotbar and click to open it! A NEW Demonic pet inside: Imp, Toro, Demonic Whale, Skeleton Horseman or the super rare Lava Cerberus!',
    where: 'Win it in the 🧙 Witch Tower',
    mutate: () => null,
    canUse: () => false,
  },
  // 🐎 Ridable Shard（小朋友 Issue #16，⭐ Special's Stall）：揀一隻寵物 → 播「瞓低、放馬鞍」動畫 → pet.rideable = true（唔係變異）
  // ride: true = 背包「揀寵物」之後唔係變異，係 inventory.js 嘅 doRide（src/riding.js 騎）
  rideShard: {
    name: 'Ridable Shard', emoji: '🐎', color: '#ffb74d', rarity: 'Legendary', art: 'ride', ride: true,
    desc: () => 'Pick a pet: it lies down and gets a SADDLE - then press 1 to RIDE it! (More money per second = faster!)',
    where: "Buy it at ⭐ Special's Stall (🤠 Tame Tokens)",
    mutate: () => null,
    canUse: (pet) => !pet.rideable,
  },
  // 🪢 Leash（Issue #16）：唔會用完；放上快捷欄揀咗佢，喺生態區行近動物撳 E = 用繩拖住佢返 Hub（src/riding.js）
  // tool: true = 背包「Use」係放上快捷欄（唔係揀寵物）
  leash: {
    name: 'Leash', emoji: '🪢', color: '#d7a86e', rarity: 'Epic', art: 'leash', tool: true, unique: true, // 🔨 Issue #38：「LEASH ASWELL CANNOT STACK」
    desc: () => 'Hold it and press E next to an animal in a biome: it walks home with you on a rope!',
    where: "Buy it at ⭐ Special's Stall (🤠 Tame Tokens)",
    mutate: () => null,
    canUse: () => false,
  },
  // 👑 Royal Chest（小朋友 Issue #25）：Santa Parade 禮物、聖誕月曆、Holly Train 隨機寶箱（之後 Season Shop 3 🌸）；機會率 data/winter.js ROYAL_CHEST_DROPS
  royalChest: {
    name: 'Royal Chest', emoji: '👑', color: '#ffd54f', rarity: 'Mythic', chest: true,
    desc: () => 'Put it in your hotbar and click to open it! Jokur, Darkhowl, Crusabull, Mystaroo, Frost Leopardess or the super rare The Golden Tyrant (0.5%)!',
    where: 'Santa Parade presents, the 🎄 Christmas Calendar and the 🚂 Holly Train shop',
    mutate: () => null,
    canUse: () => false,
  },
  // 💥 Issue #38 🔫 Gunner 嘅店（Krampus' Dimension；價錢 data/gunnerShop.js，樣 src/dimension/bunkerHunt/rewardModels.js）
  // 🧪 Experiment #102 Egg：寶箱流程開（chests.js CHEST_TYPES.experiment102Egg）→ 孵出 🧪 Experiment #102（Mythic 冰龍長毛象）
  experiment102Egg: {
    name: 'Experiment #102 Egg', emoji: '🧪', color: '#4fc3f7', rarity: 'Mythic', chest: true, art: 'egg102',
    desc: () => 'Put it in your hotbar and click to open it! It hatches 🧪 Experiment #102, a MYTHIC Ice Dragon Mammoth!',
    where: "Buy it in 🔫 Gunner's Shop (Krampus' Dimension)",
    mutate: () => null,
    canUse: () => false,
  },
  // 🔨 Plasma Hammer：唔會用完（tool）；拎喺手，喺生態區行近野生動物撳 E → 一鎚打飛佢返 Hub（= 救援）
  //    2026-12-10 接好咗（main.js 嘅 plasmaSmash）：createPlasmaFling 拋物線飛返 Hub，落地 = deliver() 救援成功
  plasmaHammer: {
    name: 'Plasma Hammer', emoji: '🔨', color: '#b388ff', rarity: 'Legendary', art: 'plasmaHammer', tool: true,
    desc: () => `Hold it and ${hitVerb()} next to an animal in a biome: SMASH! It flies all the way back to your Hub!`,
    where: "Buy it in 🔫 Gunner's Shop (Krampus' Dimension)",
    mutate: () => null,
    canUse: () => false,
  },
  // 🌲 Issue #38 第 4 階段 The Wilderness：打贏召喚 Boss 送嘅 🔥 Fire Ore（小朋友：「youll get the fire ore in your gears and it does something
  //    in the tundra biome in the biome section (ill tell you later)」）
  //    TODO（等小朋友講）：喺 ❄️ Tundra 生態區做咩？而家冇用（canUse = false），淨係擺喺 🎒 Gears
  // 🔮 Issue #38 Ice Forge：🗿 Rune Giant 打出嚟（價錢 data/runeForge.js FORGE_RECIPES，樣 src/runeCosmetics.js）
  // 🧲 Rune Magnet／🏮 Rune Lantern：tool = 唔會用完；喺 🎒 就有效（runeSky.js 執符文嗰陣睇 gearCount）
  runeMagnet: {
    name: 'Rune Magnet', emoji: '🧲', color: '#ff7043', rarity: 'Legendary', art: 'runeMagnet', tool: true,
    desc: () => 'Keep it in your 🎒: falling runes in the 🌌 Rune Sky fly to you from 3x further away!',
    where: '🔨 Forge it with the 🗿 Rune Giant (❄️ Ice Forge)',
    mutate: () => null,
    canUse: () => false,
  },
  runeLantern: {
    name: 'Rune Lantern', emoji: '🏮', color: '#ffb74d', rarity: 'Legendary', art: 'runeLantern', tool: true,
    desc: () => 'Keep it in your 🎒: every rune you pick up has a 50% chance to be DOUBLE!',
    where: '🔨 Forge it with the 🗿 Rune Giant (❄️ Ice Forge)',
    mutate: () => null,
    canUse: () => false,
  },
  // 🔨 Issue #38 Ice Forge：🔨 Sacrifice Anvil 打出嚟（送寵物返大自然換；data/runeForge.js SACRIFICE_RECIPES；樣 src/sacrificeGear.js）
  //   每樣最多 1 個（唔可以疊 dupe）；tool = 唔會用完；main.js → runeForge.gearInteraction
  frostBat: {
    name: 'Frost Slap Bat', unique: true, emoji: '🏏', color: '#4fc3f7', rarity: 'Epic', art: 'frostBat', tool: true,
    desc: () => `Hold it next to a wild animal and ${hitVerb()}: SLAP! It bounces towards your Hub, gets dizzy, and its Boss gives you a longer head start.`,
    where: '🔨 Sacrifice Anvil (❄️ Ice Forge): give 3 Rare pets',
    mutate: () => null,
    canUse: () => false,
  },
  runeBat: {
    name: 'Rune Bonk Bat', unique: true, emoji: '🏏', color: '#6e7bff', rarity: 'Legendary', art: 'runeBat', tool: true,
    desc: () => `${hitVerb()} to SUPER slap! Animals bounce further and stay dizzy longer. You can even slap a chasing Boss to make it dizzy!`,
    where: '🔨 Sacrifice Anvil (❄️ Ice Forge): give 5 Epic pets',
    mutate: () => null,
    canUse: () => false,
  },
  frostGlove: {
    name: 'Frost Fling Glove', unique: true, emoji: '🧤', color: '#18ffff', rarity: 'Mythic', art: 'frostGlove', tool: true,
    desc: () => `Wear it, walk up to a wild animal and ${hitVerb()}: FLING! It flies all the way to your Hub = rescued!`,
    where: '🔨 Sacrifice Anvil (❄️ Ice Forge): give 5 Legendary pets',
    mutate: () => null,
    canUse: () => false,
  },
  // 🧰 Rune Chest（LIMITED：淨係 🌌 Rune Sky 嗰陣打得，每次最多 RUNE_CHEST_PER_SKY 個）：chests.js CHEST_TYPES.runeChest → 一粒變異 Shard
  runeChest: {
    name: 'Rune Chest', emoji: '🧰', color: '#6e7bff', rarity: 'Legendary', chest: true, art: 'runeChest',
    desc: () => 'Put it in your hotbar and click to open it! A mutation shard inside: Rune, Fire, Tundra, Eclipse, Frozen, Present, Meteoric or a super rare Astral Reroll!',
    where: '🔨 Forge it with the 🗿 Rune Giant during the 🌌 Rune Sky (limited!)',
    mutate: () => null,
    canUse: () => false,
  },
  // 🌟 Issue #41 Festive Star Monarch（src/festiveStar.js；價錢 data/festiveStar.js；樣 src/festiveStarCosmetics.js）
  // ⭐ Star Remover：活動開始自動入 🎒 + 快捷欄，完咗收返；拎住喺 STARSTRUCK 野生動物隔籬 click → 拔星小遊戲
  starRemover: {
    name: 'Star Remover', emoji: '⭐', color: '#ffd54f', rarity: 'Legendary', art: 'starRemover', tool: true, unique: true,
    desc: () => `Only during the 🌟 Festive Star event! Walk up to a 💫 STARSTRUCK wild animal and ${hitVerb()} to pull the star out (+✨ Star Ore). Miss, and the star stays FOREVER (x0.8 money)!`,
    where: 'You get it free when the 🌟 Festive Star event starts (every hour at :35)',
    mutate: () => null,
    canUse: () => false,
  },
  starLasso: {
    name: 'Star Lasso', emoji: '🪢', color: '#ffe082', rarity: 'Mythic', art: 'starLasso', tool: true, unique: true,
    desc: () => `Hold it in a biome and ${hitVerb()}: a rope of starlight pulls a far-away wild animal right next to you!`,
    where: '⭐ Craft it at the Star Forge with ✨ Star Ore',
    mutate: () => null,
    canUse: () => false,
  },
  starLantern: {
    name: 'Starlight Lantern', emoji: '🏮', color: '#ffd740', rarity: 'Mythic', art: 'starLantern', tool: true, unique: true,
    desc: () => 'Keep it in your 🎒: +20% luck for rare wild animals, and fallen ✨ Star Ore flies to you from far away!',
    where: '⭐ Craft it at the Star Forge with ✨ Star Ore',
    mutate: () => null,
    canUse: () => false,
  },
  festiveChest: {
    name: 'Festive Chest', emoji: '🎁', color: '#ffd54f', rarity: 'Mythic', chest: true, art: 'festiveChest',
    desc: () => 'Put it in your hotbar and click to open it! 🌠 Star Wisher (Mythic), 🦕 Star Longneck (Mythic) or ❄️ Starfrost Immortal (ETERNAL) - 1 in 3 each!',
    where: '⭐ Craft it at the Star Forge with ✨ Star Ore',
    mutate: () => null,
    canUse: () => false,
  },
  fireOre: {
    name: 'Fire Ore', emoji: '🔥', color: '#ff6d00', rarity: 'Legendary', art: 'fire',
    desc: () => 'A burning ore from the bosses of The Wilderness. It does something special in the ❄️ Tundra biome... (coming soon!)',
    where: "Beat a summoned boss in 🌲 The Wilderness (Krampus' Dimension)",
    mutate: () => null,
    canUse: () => false,
  },
};
export const isChestGear = (type) => !!GEARS[type]?.chest;
export const isToolGear = (type) => !!GEARS[type]?.tool; // 🪢 Leash：拎喺手用，唔會用完

// 💎 每個變異一粒 Shard（小朋友 2026-10-22）：未有專屬 Shard 嘅變異（🔥 fire、🌑 eclipse、👻 spectral、🟣 phantom…）
// 自動整一個 gear 'shard_<變異>'，揀一隻寵物 → 一定變嗰個變異（加落去，唔會洗走其他變異）
// 點解每個變異一個 type（唔係一個 type + mutation 欄）：state.gears 仍然係 { type }，背包疊埋、快捷欄 key 'gear:<type>' 全部照用，唔使改舊存檔
// ☄️ meteoric 同 🌌 astral 已經有 meteoricShard／astralReroll（mutation 欄），唔再整多一粒
// 將來 MUTATIONS 加新變異 → 自動有新 Shard（樣用變異顏色，想要專屬樣喺 gearArt.js STYLES 加）
const SHARD_RARITY = { fire: 'Epic', eclipse: 'Legendary', spectral: 'Epic', phantom: 'Legendary', demonic: 'Mythic', time: 'Mythic', tame: 'Legendary', alien: 'Mythic', present: 'Legendary', tundra: 'Legendary', frozen: 'Mythic', wanted: 'Mythic', rune: 'Epic', starfall: 'Mythic', mecha: 'Mythic', y2027: 'Legendary', fireworks: 'Mythic', dragon: 'Mythic', money: 'Legendary', wishing: 'Mythic', gold: 'Mythic' };
const SHARD_WHERE = { demonic: 'Win it in the 🧙 Witch Tower', time: 'Falls from the sky every few minutes - walk over it!', tame: "Buy it at ⭐ Special's Stall (🤠 Tame Tokens)", alien: 'Pets from the 🛸 Alien Mothership machine have a 50% chance to be ALIEN', present: 'Find it in a 🎅 Santa Parade present or the 🎄 Christmas Calendar', tundra: 'Buy it in the ❄️ Seasonal Shop (100 🌸)', frozen: 'Buy it in the ❄️ Seasonal Shop (150 🌸)', wanted: "Buy it in 🔫 Gunner's Shop with 🎯 Bounty Points (Krampus' Dimension)", rune: '🔨 Forge it with the 🗿 Rune Giant in the ❄️ Ice Forge (or open a 🧰 Rune Chest)', starfall: 'Catch a 🌟 STARFALL animal during the ⭐ Starfall Heights event!', snowglobe: 'Free 🐉 Glacius the Frost Dragon in the 🏰 Frostspire Citadel (or find a wild SNOWGLOBE animal in the Christmas biomes)', mecha: 'Beat 🤖 ROBOT KRAMPUS in the 12-20 Admin Abuse story', y2027: '📜 Resolution Track, 🎆 New Year Season Pass / Shop (January 2027)', fireworks: '📜 Resolution Track, 🎆 New Year Season Pass / Shop (January 2027)', dragon: '📜 Resolution Track, 🎆 New Year Season Pass / Shop (January 2027)', money: '🧬 Mutation Shop in the 🐉 Dragon Plaza (January 2027)', wishing: '🧬 Mutation Shop / 🌠 Wishing Shop / 🎆 Season 2 Pass, or catch a wild 🌠 WISHING animal in a ✨ GOLD event', gold: '🧬 Mutation Shop / 🌠 Wishing Shop / 🎆 Season 2 Pass, or catch a wild 🥇 GOLD animal in a ✨ GOLD event' }; // 😈 Demonic Shard（Issue #11）；⏳ Time Shard（src/timeShard.js）
const niceName = (m) => mutationInfo(m).name[0] + mutationInfo(m).name.slice(1).toLowerCase();
for (const m of MUTATIONS) {
  if (Object.values(GEARS).some((g) => g.mutation === m)) continue;
  if (mutationInfo(m).debuff) continue; // 💫 STARSTRUCK（x0.8）唔整 Shard（冇人想要）
  GEARS[`shard_${m}`] = {
    name: m === 'y2027' ? '2027 Shard' : `${niceName(m)} Shard`, emoji: mutationInfo(m).emoji, color: mutationInfo(m).color, rarity: SHARD_RARITY[m] || 'Epic', art: m, mutation: m,
    desc: () => `Pick a pet: it becomes ${mutationInfo(m).emoji} ${mutationInfo(m).name} x${mutationInfo(m).money}!`,
    where: SHARD_WHERE[m] || 'A super rare shard! (Ranger Control Panel)',
    mutate: (pet) => (hasMutation(pet, m) ? null : m),
    canUse: (pet) => !hasMutation(pet, m),
  };
}
// 變異 → 用邊種 gear（例如 'fire' → 'shard_fire'，'meteoric' → 'meteoricShard'）
export const mutationShardType = (m) => Object.keys(GEARS).find((t) => GEARS[t].mutation === m) || null;
// 所有變異 Shard（有 mutate 嘅 gear，包括 🔮 Halloween Shard）
export const isShardGear = (type) => !!GEARS[type]?.mutate && !GEARS[type].chest && !GEARS[type].tool && !GEARS[type].ride; // 寶箱都有 mutate（return null），唔算 Shard；🐎 🪢 都唔算

export const gearInfo = (type) => GEARS[type] || { name: type, emoji: '❓', color: '#90a4ae', rarity: 'Common', desc: () => 'A mystery gear!', mutate: () => null, canUse: () => false };
export const gearCount = (type) => (state.gears || []).filter((g) => g.type === type).length;

// 疊埋：[{ type, count }]（按 GEARS 次序，唔識嘅放最後）
export function gearStacks() {
  const counts = new Map();
  for (const g of state.gears || []) counts.set(g.type, (counts.get(g.type) || 0) + 1);
  const order = Object.keys(GEARS);
  return [...counts].map(([type, count]) => ({ type, count })).sort((a, b) => (order.indexOf(a.type) + 1 || 99) - (order.indexOf(b.type) + 1 || 99));
}

export function addGear(type, n = 1) {
  state.gears ??= [];
  if (GEARS[type]?.unique) n = Math.min(n, 1 - gearCount(type)); // 🔨 Issue #38：unique = 最多 1 個（🪢 Leash、🏏🧤 Sacrifice Anvil 嘅嘢）
  for (let i = 0; i < n; i++) state.gears.push({ type });
  syncShardCount();
}

export function takeGear(type) {
  const i = (state.gears || []).findIndex((g) => g.type === type);
  if (i < 0) return false;
  state.gears.splice(i, 1);
  syncShardCount();
  return true;
}

// 舊嘅 state.hwShards（數字）照樣保留做「鏡」：🧹 Halloween HUD、🐾 側邊盒仲讀緊佢
export function syncShardCount() {
  state.hwShards = gearCount('halloweenShard');
}

// 舊存檔：以前 Shard 係一個數字 → 變返做背包入面嘅 gear
(function migrate() {
  state.gears ??= [];
  const extra = (state.hwShards || 0) - gearCount('halloweenShard');
  for (let i = 0; i < extra; i++) state.gears.push({ type: 'halloweenShard' });
  syncShardCount();
})();
