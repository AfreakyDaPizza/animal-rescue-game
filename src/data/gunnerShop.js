// 💥 Krampus' Dimension 第 3 部分：🔫 Gunner 嘅店（小朋友 Issue #38）+ 💥 Bounty Experiments 寵物
// 「go to gunner to talk see the shop and you can buy a lot of stuff … each boss you defeat youll get one bounty points
//   and when you go to 100 you get an one in 3 eternal experiement #001, #002 or #003」
// 店嘅介面（面板）之後做；呢度係貨品、價錢同俾嘢嘅 helper（buy／canAfford／grantBountyReward）。
// 模型喺 src/dimension/bunkerHunt/rewardModels.js。
//
// ⚠️ 呢個檔唔可以 import animals.js／gears.js（animals.js 會 import 返呢度 → 循環 import 會爆），所以俾寵物／Gear 直接改 state。
//
// 存檔：state.krampusDim 加多
//   bounty          🎯 Bounty Points 錢包（買嘢用）
//   bountyProgress  🎯 去 100 嘅進度（買嘢唔會扣！到 BOUNTY_REWARD_AT 就送 Experiment，之後由 0 再數）
//   bountyTotal     🎯 總共打贏幾多隻 Boss
//   cores           ⚡ Cores（Bunker 入面搵到）
//   chips           💾 Chips（Bunker 入面搵到）
//   coreLevel / chipLevel   Multi Core／Multi Chips 買到第幾級（0 = 冇）
//   experiments     攞過幾多隻 Experiment（#001–#003）
//   diveBoost       💗 Icey Heart（第 2 部分潛水用，1–5）

// ============================================================================================
// 🐾 PETS（The kid can change the numbers!）
// ============================================================================================
const MAGIC = 'Magical (not a real animal!)';
export const EXPERIMENT_102 = 'Experiment #102';
export const ABOMINATION = 'The Abomination';
export const HYDRA_AURORA = 'Hydra Aurora';
export const YETI_DUKE = 'Yeti Duke';
export const BOUNTY_EXPERIMENTS = [ABOMINATION, HYDRA_AURORA, YETI_DUKE]; // 🎯 100 Bounty Points → one of these (1 in 3)

export const BOUNTY_PETS = [
  { name: EXPERIMENT_102, rarity: 'Mythic', kg: [3000, 5500], emoji: '🧪', status: MAGIC, from: 'egg',
    fact: 'Experiment #102: an Ice Dragon Mammoth that hatched from a frozen lab egg! Real Woolly Mammoths lived in the Ice Age and had tiny ears so they would not freeze.' },
  { name: ABOMINATION, rarity: 'Eternal', kg: [9000, 14000], emoji: '🦣', status: MAGIC, from: 'bounty', code: '#001',
    fact: 'Experiment #001, The Abomination: a giant mammoth grown out of living blue ice crystals. Real mammoth tusks could be over 4 metres long!' },
  { name: HYDRA_AURORA, rarity: 'Eternal', kg: [7000, 11000], emoji: '🐉', status: MAGIC, from: 'bounty', code: '#002',
    fact: 'Experiment #002, Hydra Aurora: five heads, and each one glows a different northern-lights colour. The real aurora happens when bits from the Sun hit the air near the poles.' },
  { name: YETI_DUKE, rarity: 'Eternal', kg: [1500, 2600], emoji: '👑', status: MAGIC, from: 'bounty', code: '#003',
    fact: 'Experiment #003, Yeti Duke: the horned royal king of the yetis! Yetis are a legend, but real Snow Leopards live high in the mountains and are called "ghosts of the mountains".' },
].map((p) => ({ ...p, biome: 10, magical: true, bounty: true }));

// 💰 money per second [lowest, highest]. Each pet picks one number the first time and keeps it.
//    For comparison: dive Mythics $90M–$140M/s, Abyssal Icejaw $1.2B–$1.6B/s, Xenoarch Rex $1.5B–$2B/s.
export const BOUNTY_PET_MONEY = {
  [EXPERIMENT_102]: [150e6, 220e6],
  [ABOMINATION]: [1.7e9, 2.3e9],
  [HYDRA_AURORA]: [1.7e9, 2.3e9],
  [YETI_DUKE]: [1.7e9, 2.3e9],
};

// ============================================================================================
// 🎯 BOUNTY
// ============================================================================================
export const BOUNTY_PER_BOSS = 1; // 🎯 Bounty Points for each Boss you beat in a bunker
export const BOUNTY_REWARD_AT = 100; // 🎯 reach this → a random Experiment #001 / #002 / #003 (then the bar starts again)

// ============================================================================================
// 🛒 THE SHOP (✏️ The kid can change prices and the order!)
//   price: { bounty: 🎯 Bounty Points, cores: ⚡ Cores, chips: 💾 Chips }  (you can mix, e.g. { cores: 50, chips: 200 })
//   kind:  'ranger'   → a Ranger skin (wear it at the Skin Shop)
//          'bossSkin' → state[key] = true (walk to a Boss and press E to dress it up)
//          'plot'     → a Plot Skin (equip it at the 🎨 PLOT SKINS sign)
//          'gear'     → goes into your 🎒 Gears (gear = the gear id, n = how many)
//          'boost'    → Multi Core / Multi Chips: buy level 1, then 2, then 3… (levels = the multiplier of each level)
//          'iceyHeart'→ +1 💗 dive boost (max DIVE_BOOST_MAX = 5)
//          'canes'    → +🍭 Candy Canes
//   section: which tab it shows in
// ============================================================================================
export const GUNNER_CURRENCY = {
  bounty: { emoji: '🎯', name: 'Bounty Points', where: 'Beat a Boss in a bunker with 🔫 Gunner: +1 🎯' },
  cores: { emoji: '⚡', name: 'Cores', where: 'Find ⚡ Cores in the bunkers' },
  chips: { emoji: '💾', name: 'Chips', where: 'Find 💾 Chips in the bunkers' },
};

export const MULTI_CORE_LEVELS = [1.1, 1.2, 1.3, 1.4, 1.5]; // ⚡ Multi Core: level 1 = ×1.1 … level 5 = ×1.5 Cores found
export const MULTI_CHIP_LEVELS = [1.1, 1.2, 1.3, 1.4, 1.5]; // 💾 Multi Chips: level 1 = ×1.1 … level 5 = ×1.5 Chips found
export const MULTI_CORE_PRICES = [40, 80, 150, 260, 400]; // ⚡ Cores for each level
export const MULTI_CHIP_PRICES = [30, 60, 120, 200, 320]; // ⚡ Cores for each level
export const ICEY_HEART_MAX = 5; // 💗 same as DIVE_BOOST_MAX in data/dive.js

export const GUNNER_SHOP = [
  // ---------------- 🎯 Bounty Points ----------------
  { id: 'bountyRanger', section: 'bounty', emoji: '🤠', name: 'Bounty Ranger', kind: 'ranger', skin: 'bountyRanger', price: { bounty: 15 },
    desc: 'A wild-west bounty hunter ready for the snow: long coat, fur collar, cowboy hat, sheriff star and lasso!' },
  { id: 'bountyBossSkin', section: 'bounty', emoji: '📜', name: 'Bounty Boss Skin', kind: 'bossSkin', key: 'bountyBossSkin', price: { bounty: 20 },
    desc: 'Bosses become WANTED outlaws: black hat, bandana and a WANTED poster floating over their head!' },
  { id: 'bountyPlot', section: 'bounty', emoji: '🪧', name: 'Bounty Plot Skin', kind: 'plot', plot: 'bounty', price: { bounty: 12 },
    desc: 'Snowy saloon boards, a wooden fence full of WANTED posters and lanterns.' },
  { id: 'wantedShard', section: 'bounty', emoji: '📜', name: 'Wanted Shard', kind: 'gear', gear: 'shard_wanted', price: { bounty: 8 },
    desc: 'NEW mutation! A pet becomes 📜 WANTED: a sheriff star spins over its head with a WANTED poster.' },
  { id: 'rideShard', section: 'bounty', emoji: '🐎', name: 'Ridable Shard', kind: 'gear', gear: 'rideShard', price: { bounty: 6 },
    desc: 'Pick a pet: it gets a SADDLE and you can ride it!' },
  { id: 'egg102', section: 'bounty', emoji: '🧪', name: 'Experiment #102 Egg', kind: 'gear', gear: 'experiment102Egg', price: { bounty: 25 },
    desc: 'A frozen lab egg. Put it in your hotbar and click: it hatches Experiment #102, a MYTHIC Ice Dragon Mammoth!' },

  // ---------------- ⚡ Cores ----------------
  { id: 'royalChest', section: 'cores', emoji: '👑', name: 'Royal Chest', kind: 'gear', gear: 'royalChest', price: { cores: 35 },
    desc: 'Jokur, Darkhowl, Crusabull, Mystaroo, Frost Leopardess or the super rare The Golden Tyrant!' },
  { id: 'plasmaHammer', section: 'cores', emoji: '🔨', name: 'Plasma Hammer', kind: 'gear', gear: 'plasmaHammer', price: { cores: 120 }, once: true,
    desc: 'Hold it next to an animal in a biome and press E: SMASH! The animal flies all the way to your Hub!' },
  { id: 'multiCore', section: 'cores', emoji: '⚡', name: 'Multi Core', kind: 'boost', boost: 'core', price: { cores: MULTI_CORE_PRICES },
    desc: 'Find more ⚡ Cores in the bunkers: x1.1, x1.2 … up to x1.5!' },
  { id: 'multiChips', section: 'cores', emoji: '💾', name: 'Multi Chips', kind: 'boost', boost: 'chip', price: { cores: MULTI_CHIP_PRICES },
    desc: 'Find more 💾 Chips in the bunkers: x1.1, x1.2 … up to x1.5!' },
  { id: 'coreBotRanger', section: 'cores', emoji: '🤖', name: 'Core Bot Ranger', kind: 'ranger', skin: 'coreBotRanger', price: { cores: 150 },
    desc: 'Become a blocky robot made of glowing cores and chips, with jet boots!' },
  { id: 'corePlot', section: 'cores', emoji: '🔋', name: 'Core Plot Skin', kind: 'plot', plot: 'core', price: { cores: 90 },
    desc: 'A glowing tech floor with pulsing core pylons all around.' },
  { id: 'yetiPlot', section: 'cores', emoji: '🦶', name: 'Yeti Plot Skin', kind: 'plot', plot: 'yeti', price: { cores: 90 },
    desc: 'An icy cave fence with icicles and giant yeti footprints in the snow.' },
  { id: 'iceyHeart', section: 'cores', emoji: '💗', name: 'Icey Heart', kind: 'iceyHeart', price: { cores: 60 },
    desc: 'Boosts your 🤿 dive rewards: more rare dive pets and more 🍭. Stacks up to 5!' },

  // ---------------- 💾 Chips ----------------
  { id: 'royalChestChips', section: 'chips', emoji: '👑', name: 'Royal Chest', kind: 'gear', gear: 'royalChest', price: { chips: 250 },
    desc: 'The same Royal Chest - paid with 💾 Chips.' },
  { id: 'frozenShard', section: 'chips', emoji: '🧊', name: 'Frozen Shard', kind: 'gear', gear: 'shard_frozen', price: { chips: 180 },
    desc: 'Freezes a pet in glowing ice (🧊 FROZEN mutation).' },
  { id: 'caneBag', section: 'chips', emoji: '🍭', name: 'Candy Cane Bag', kind: 'canes', canes: 500, price: { chips: 60 },
    desc: '+500 🍭 Candy Canes for Rud\'s Dive Shop.' },
];

export const GUNNER_SECTIONS = [
  { id: 'bounty', emoji: '🎯', name: 'Bounty' },
  { id: 'cores', emoji: '⚡', name: 'Cores' },
  { id: 'chips', emoji: '💾', name: 'Chips' },
];

// ============================================================================================
// 🔧 Helpers（shop UI／bunker 玩法用）
// ============================================================================================
export function gunnerSave(state) {
  if (!state.krampusDim || typeof state.krampusDim !== 'object') state.krampusDim = {};
  const d = state.krampusDim;
  d.bounty ??= 0;
  d.bountyProgress ??= 0;
  d.bountyTotal ??= 0;
  d.cores ??= 0;
  d.chips ??= 0;
  d.coreLevel ??= 0;
  d.chipLevel ??= 0;
  d.experiments ??= 0;
  return d;
}
export const shopItem = (id) => GUNNER_SHOP.find((x) => x.id === id) || null;

// ⚡／💾 倍數（Bunker 執到 Cores／Chips 嗰陣乘）
export const coreMult = (state) => (state?.krampusDim?.coreLevel ? MULTI_CORE_LEVELS[Math.min(MULTI_CORE_LEVELS.length, state.krampusDim.coreLevel) - 1] : 1);
export const chipMult = (state) => (state?.krampusDim?.chipLevel ? MULTI_CHIP_LEVELS[Math.min(MULTI_CHIP_LEVELS.length, state.krampusDim.chipLevel) - 1] : 1);

// 呢件嘢而家幾錢（Multi Core／Chips 每級唔同價；買晒 = null）
export function priceOf(item, state) {
  if (item.kind !== 'boost') return item.price;
  const lvl = item.boost === 'core' ? state?.krampusDim?.coreLevel || 0 : state?.krampusDim?.chipLevel || 0;
  const out = {};
  for (const [k, v] of Object.entries(item.price)) {
    if (!Array.isArray(v)) out[k] = v;
    else if (lvl >= v.length) return null;
    else out[k] = v[lvl];
  }
  return out;
}
export const priceText = (price) => (price ? Object.entries(price).map(([k, v]) => `${GUNNER_CURRENCY[k].emoji} ${v}`).join(' + ') : 'MAX');

// 有咗未（皮膚／Plasma Hammer 呢啲淨係買一次）
export function owned(item, state) {
  if (item.kind === 'ranger') return (state.ownedRanger || []).includes(item.skin);
  if (item.kind === 'bossSkin') return !!state[item.key];
  if (item.kind === 'plot') return (state.plotSkinsOwned || []).includes(item.plot);
  if (item.kind === 'boost') return priceOf(item, state) === null;
  if (item.kind === 'iceyHeart') return (Number(state.krampusDim?.diveBoost) || 1) >= ICEY_HEART_MAX;
  if (item.once && item.kind === 'gear') return (state.gears || []).some((g) => g.type === item.gear);
  return false;
}

export function canAfford(id, state) {
  const item = typeof id === 'string' ? shopItem(id) : id;
  if (!item) return false;
  const price = priceOf(item, state);
  if (!price) return false;
  const d = gunnerSave(state);
  return Object.entries(price).every(([k, v]) => (d[k] || 0) >= v);
}

// 買嘢：回傳 { ok, msg }（msg = 簡單英文，彈出嚟俾玩家睇）。冇存檔（UI 自己 save()）
export function buy(id, state) {
  const item = shopItem(id);
  if (!item) return { ok: false, msg: '❓ That is not in the shop' };
  if (owned(item, state)) return { ok: false, msg: item.kind === 'boost' || item.kind === 'iceyHeart' ? `${item.emoji} ${item.name} is already MAX!` : `✔ You already have the ${item.name}` };
  const price = priceOf(item, state);
  if (!canAfford(item, state)) {
    const d = gunnerSave(state);
    const need = Object.entries(price).filter(([k, v]) => (d[k] || 0) < v).map(([k, v]) => `${v - (d[k] || 0)} more ${GUNNER_CURRENCY[k].emoji} ${GUNNER_CURRENCY[k].name}`);
    return { ok: false, msg: `Not enough! You need ${need.join(' and ')}` };
  }
  const d = gunnerSave(state);
  for (const [k, v] of Object.entries(price)) d[k] -= v;
  return { ok: true, msg: giveItem(item, state), item };
}

function giveItem(item, state) {
  const d = gunnerSave(state);
  if (item.kind === 'ranger') {
    state.ownedRanger = [...new Set([...(state.ownedRanger || ['ranger']), item.skin])];
    return `${item.emoji} NEW SKIN: ${item.name}! Wear it at the 🛍️ Skin Shop`;
  }
  if (item.kind === 'bossSkin') {
    state[item.key] = true;
    return `${item.emoji} ${item.name.toUpperCase()} unlocked! Walk up to a Boss and press E`;
  }
  if (item.kind === 'plot') {
    state.plotSkinsOwned = [...new Set([...(Array.isArray(state.plotSkinsOwned) ? state.plotSkinsOwned : []), item.plot])];
    return `${item.emoji} ${item.name} unlocked! Equip it at the 🎨 PLOT SKINS sign in your Safety Zoo`;
  }
  if (item.kind === 'gear') {
    state.gears ??= [];
    for (let i = 0; i < (item.n || 1); i++) state.gears.push({ type: item.gear });
    return `+${item.n > 1 ? `${item.n} ` : ''}${item.emoji} ${item.name} (in your 🎒 Gears)`;
  }
  if (item.kind === 'boost') {
    const key = item.boost === 'core' ? 'coreLevel' : 'chipLevel';
    d[key] = (d[key] || 0) + 1;
    const mult = item.boost === 'core' ? coreMult(state) : chipMult(state);
    return `${item.emoji} ${item.name} level ${d[key]}: x${mult} ${item.boost === 'core' ? '⚡ Cores' : '💾 Chips'}!`;
  }
  if (item.kind === 'iceyHeart') return giveIceyHeart(state);
  if (item.kind === 'canes') {
    state.candyCanes = (state.candyCanes || 0) + item.canes;
    return `+${item.canes} 🍭 Candy Canes`;
  }
  return `${item.emoji} ${item.name}`;
}

// 💗 Icey Heart：diveBoost +1（1 → 2 → … 最多 5）。第 2 部分 dive.js 嘅 diveBoost() 讀
export function giveIceyHeart(state) {
  const d = gunnerSave(state);
  d.diveBoost = Math.min(ICEY_HEART_MAX, (Number(d.diveBoost) || 1) + 1);
  return `💗 Icey Heart: dive rewards x${d.diveBoost}!`;
}

// 🐾 俾一隻寵物（同潛水寵物一樣：入背包，要先入 Happy Machine；新品種有 Index 獎金）
export function giveBountyPet(state, name) {
  const info = BOUNTY_PETS.find((p) => p.name === name);
  if (!info) return null;
  const [lo, hi] = info.kg;
  const raw = lo + Math.random() * (hi - lo);
  const kg = raw < 10 ? Math.round(raw * 10) / 10 : Math.round(raw);
  const pet = { name, biome: info.biome, kg, rarity: info.rarity, onPlot: false };
  state.pets ??= [];
  state.pets.push(pet);
  state.indexFound ??= [];
  let reward = 0;
  if (!state.indexFound.includes(name)) {
    state.indexFound.push(name);
    reward = 8000000; // 同 INDEX_NEW_SPECIES_REWARD[10]（❄️ 冬天／biome 10）一樣
    state.money = (state.money || 0) + reward;
  }
  return { pet, reward };
}

// 🧪 Experiment #102 Egg：入 🎒 Gears（寶箱流程開：src/chests.js CHEST_TYPES.experiment102Egg → 孵出 Experiment #102）
export function giveExperiment102Egg(state, n = 1) {
  state.gears ??= [];
  for (let i = 0; i < n; i++) state.gears.push({ type: 'experiment102Egg' });
  return `+${n} 🧪 Experiment #102 Egg (in your 🎒 Gears)`;
}

// 🎯 打贏一隻 Boss：+BOUNTY_PER_BOSS；到 100 自動 grantBountyReward。回傳 { points, progress, reward }（reward = 送咗嘅寵物名或者 null）
export function addBountyPoints(state, n = BOUNTY_PER_BOSS) {
  const d = gunnerSave(state);
  d.bounty += n;
  d.bountyTotal += n;
  d.bountyProgress += n;
  let reward = null;
  if (d.bountyProgress >= BOUNTY_REWARD_AT) {
    d.bountyProgress -= BOUNTY_REWARD_AT;
    reward = grantBountyReward(state).name;
  }
  return { points: d.bounty, progress: d.bountyProgress, reward };
}

// 🎯 送一隻隨機 Experiment（#001 / #002 / #003，每隻 1/3）。回傳 { name, code, pet, reward, msg }
export function grantBountyReward(state, forced = null) {
  const d = gunnerSave(state);
  const name = forced && BOUNTY_EXPERIMENTS.includes(forced) ? forced : BOUNTY_EXPERIMENTS[Math.floor(Math.random() * BOUNTY_EXPERIMENTS.length)];
  const info = BOUNTY_PETS.find((p) => p.name === name);
  const got = giveBountyPet(state, name);
  d.experiments += 1;
  return { name, code: info.code, pet: got.pet, reward: got.reward, msg: `💥 ${info.code} ${name.toUpperCase()} (ETERNAL) joined you!` };
}
