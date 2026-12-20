// 🔮 ICE FORGE：RUNE 階段（小朋友 Issue #38）
// 「ICE FORGER ALSO BRINGS THE RUNE GIANT FORGER WHICH EACH HOUR THE RUNE SKY APPEARS GIVING THE RUNE MUTATION 2X …
//   AND IT DROPS RUNES LIKE WOOD COPPER IRON CLAY AND ICEY SO YOU USE THESE TO FORGE WITH THE RUN GIANT TO GET NEW PLOTS,
//   RANGER AND BOSS SKINS, NEW GEARS AND MUTATIONS LIMITED CHESTS, MINI RUNE GOLEMS THAT YOU CAN EQUIP TO FOLLOW YOU
//   (… 50 DIFF VARIATIONS FOR GOLEMS AND GOLEMS FOLLOW YOU AND CAN GIVE BOOSTS EACH OF THEM IS DIFFERENT)」
// 呢個檔淨係數字同清單（冇 THREE），小朋友可以喺 GitHub 網頁改。
import { TRADE_GOLEMS, WILD_RUNE } from './villageTrade.js'; // 🛒 Issue #41
import { FESTIVE_GOLEMS } from './festiveStar.js'; // 🌟 Issue #41 Festive Star：⭐ Star Forge 嘅 Star Monarch Golem
// 邏輯：src/runeForge.js（面板 + 打鐵）、src/runeSky.js（天空 + 跌符文 + 變異）、src/runeGolems.js（Golem）

// ============================================================================================
// 🌌 RUNE SKY (✏️ The kid can change these!)
// ============================================================================================
export const RUNE_SKY_MINUTE = 50; // every hour at :50 (Santa Parade :00/:30, Jolly Train :25–:50, Reaper :30 → :50 is free)
export const RUNE_SKY_MINUTES = 5; // how long the Rune Sky stays (minutes)
export const RUNE_DROP_EVERY = 1.6; // a new rune falls in the Hub every this many seconds
export const RUNE_MAX_ON_GROUND = 26; // at most this many runes lying around at once
export const RUNE_PICK_RADIUS = 1.9; // walk this close (metres) to pick a rune up
export const RUNE_WILD_CHANCE = 20; // % chance a wild animal that spawns during the Rune Sky has 🔮 RUNE
export const RUNE_ZOO_CHANCE = 4; // % chance EACH Safety Zoo pet gets 🔮 RUNE, every minute of the Rune Sky

// 🪵🟠⚙️🧱🧊 the 5 runes. weight = how often it falls (bigger = more common)
export const RUNES = [
  { id: 'wood', emoji: '🪵', name: 'Wood Rune', color: '#a8774a', glow: '#ffcc80', weight: 40 },
  { id: 'copper', emoji: '🟠', name: 'Copper Rune', color: '#d9773a', glow: '#ffab40', weight: 25 },
  { id: 'iron', emoji: '⚙️', name: 'Iron Rune', color: '#8fa3b3', glow: '#80d8ff', weight: 18 },
  { id: 'clay', emoji: '🧱', name: 'Clay Rune', color: '#c0674a', glow: '#ff8a65', weight: 12 },
  { id: 'icy', emoji: '🧊', name: 'Icy Rune', color: '#b3ecff', glow: '#18ffff', weight: 5 },
];
export const RUNE_IDS = RUNES.map((r) => r.id);
const STAR_ORE_INFO = { id: 'star', emoji: '✨', name: 'Star Ore', color: '#fff3c4', glow: '#ffd54f' }; // 🌟 Issue #41：Festive Star Golem 嘅物料（唔係符文，唔跌落 Rune Sky）
export const runeInfo = (id) => RUNES.find((r) => r.id === id) || (id === WILD_RUNE.id ? WILD_RUNE : id === 'star' ? STAR_ORE_INFO : undefined); // 🌿 Issue #41：Rune of the Wild（唔跌落 Rune Sky 嘅 RUNES 表）

// ============================================================================================
// 🔨 FORGE RECIPES (✏️ The kid can change prices!)
//   cost: { wood, copper, iron, clay, icy }
//   kind: 'plot'     → a Plot Skin (equip it at the 🎨 PLOT SKINS sign in your Safety Zoo)
//         'ranger'   → a Ranger skin (wear it at the 🛍️ Skin Shop)
//         'bossSkin' → state[key] = true (walk to a Boss and press E to dress it up)
//         'gear'     → goes into your 🎒 Gears (n = how many)
//         'chest'    → a LIMITED chest: only while the 🌌 Rune Sky is on, RUNE_CHEST_PER_SKY per Rune Sky
//   once: true → you can only forge it one time
// ============================================================================================
export const RUNE_CHEST_PER_SKY = 3;

export const FORGE_RECIPES = [
  // 🎨 Plot skins
  { id: 'plotRunestone', tab: 'skins', emoji: '🪨', name: 'Runestone Ring Plot', kind: 'plot', plot: 'runestone', cost: { wood: 20, iron: 10 }, once: true,
    desc: 'Giant standing stones with glowing runes all around your Safety Zoo, and a magic rune circle on the floor.' },
  { id: 'plotForge', tab: 'skins', emoji: '⚒️', name: 'Ice Forge Plot', kind: 'plot', plot: 'iceforge', cost: { iron: 25, copper: 15, icy: 3 }, once: true,
    desc: 'Iron fence, anvils and blue ice-fire braziers. Your Safety Zoo becomes a frozen forge!' },
  { id: 'plotGrove', tab: 'skins', emoji: '🌳', name: 'Rune Grove Plot', kind: 'plot', plot: 'runegrove', cost: { wood: 30, clay: 15 }, once: true,
    desc: 'Carved wooden totems with copper runes, mossy clay paths and tiny glowing mushrooms.' },
  // 🧑 Ranger skins
  { id: 'rangerSmith', tab: 'skins', emoji: '🧑‍🏭', name: 'Rune Smith Ranger', kind: 'ranger', skin: 'runeSmith', cost: { copper: 20, iron: 15, wood: 10 }, once: true,
    desc: 'A leather apron, forge goggles, glowing copper rune gloves and a big hammer on your back!' },
  { id: 'rangerKnight', tab: 'skins', emoji: '🛡️', name: 'Rune Knight Ranger', kind: 'ranger', skin: 'runeKnight', cost: { iron: 25, clay: 15, icy: 6 }, once: true,
    desc: 'Stone armour carved with glowing blue runes, a rune crown and floating rune stones.' },
  // 🦹 Boss skin
  { id: 'bossRune', tab: 'skins', emoji: '🗿', name: 'Rune Boss Skin', kind: 'bossSkin', key: 'runeBossSkin', cost: { clay: 20, iron: 15, icy: 5 }, once: true,
    desc: 'Bosses get a glowing rune crown and magic rune stones spinning around them!' },
  // ⚙️ Gears
  { id: 'runeShard', tab: 'gears', emoji: '🔮', name: 'Rune Shard', kind: 'gear', gear: 'shard_rune', cost: { wood: 8, copper: 4, iron: 2 },
    desc: 'Pick a pet: it gets the 🔮 RUNE mutation (x2 money)!' },
  { id: 'runeMagnet', tab: 'gears', emoji: '🧲', name: 'Rune Magnet', kind: 'gear', gear: 'runeMagnet', cost: { iron: 18, copper: 10 }, once: true,
    desc: 'Keep it in your 🎒: runes in the Rune Sky fly to you from 3x further away!' },
  { id: 'runeLantern', tab: 'gears', emoji: '🏮', name: 'Rune Lantern', kind: 'gear', gear: 'runeLantern', cost: { wood: 20, clay: 12, icy: 2 }, once: true,
    desc: 'Keep it in your 🎒: every rune you pick up has a 50% chance to be DOUBLE!' },
  { id: 'runeChest', tab: 'gears', emoji: '🧰', name: 'Rune Chest (LIMITED)', kind: 'chest', gear: 'runeChest', cost: { wood: 10, copper: 6, iron: 4, clay: 3 },
    desc: `Only during the 🌌 Rune Sky (${RUNE_CHEST_PER_SKY} per Rune Sky)! Open it for a mutation shard: Rune, Fire, Tundra, Eclipse, Frozen… or a super rare Astral Reroll!` },
];
export const forgeRecipe = (id) => FORGE_RECIPES.find((r) => r.id === id) || null;

// 🧰 Rune Chest: what can come out (chance = weight). gear = which shard goes in your 🎒
export const RUNE_CHEST_DROPS = [
  { name: 'Rune Shard', gear: 'shard_rune', rarity: 'Epic', chance: 34 },
  { name: 'Fire Shard', gear: 'shard_fire', rarity: 'Epic', chance: 20 },
  { name: 'Tundra Shard', gear: 'shard_tundra', rarity: 'Legendary', chance: 15 },
  { name: 'Eclipse Shard', gear: 'shard_eclipse', rarity: 'Legendary', chance: 11 },
  { name: 'Frozen Shard', gear: 'shard_frozen', rarity: 'Mythic', chance: 8 },
  { name: 'Present Shard', gear: 'shard_present', rarity: 'Legendary', chance: 6 },
  { name: 'Meteoric Shard', gear: 'meteoricShard', rarity: 'Legendary', chance: 4 },
  { name: 'Astral Reroll', gear: 'astralReroll', rarity: 'Eternal', chance: 2 },
];
export function rollRuneChest(rand = Math.random()) {
  const total = RUNE_CHEST_DROPS.reduce((n, d) => n + d.chance, 0);
  let roll = rand * total;
  return { ...(RUNE_CHEST_DROPS.find((d) => (roll -= d.chance) < 0) || RUNE_CHEST_DROPS[0]) };
}

// ============================================================================================
// 🗿 MINI RUNE GOLEMS (✏️ The kid can change these!)
//   50 golems = 5 materials (the rune you forge with) × 10 shapes.
//   YOU pick the main rune (= what it is made of) + a shape. Every shape needs its own mix of extra runes
//   → same runes in = always the same golem out (5 × 10 = 50 golems).
//   🌈 Mystery Golem (a few of every rune) → a random golem out of all 50 (cheaper!).
// ============================================================================================
export const GOLEM_EQUIP_MAX = 1; // how many golems can follow you at once (equip another one = it swaps)
// main rune: how many of it the golem body needs
export const GOLEM_FORGE_COST = {
  wood: { wood: 10 },
  copper: { copper: 10 },
  iron: { iron: 10 },
  clay: { clay: 10 },
  icy: { icy: 6 },
  mix: { wood: 4, copper: 3, iron: 2, clay: 2, icy: 1 }, // 🌈 Mystery Golem
};
// how strong each material is: boost % = GOLEM_POWER[material] × the shape's power
export const GOLEM_POWER = { wood: 4, copper: 6, iron: 9, clay: 12, icy: 18 };

// what the boosts do (other files read these ids)
export const GOLEM_BOOSTS = {
  money: { emoji: '💰', name: 'Money', text: (p) => `+${p}% money from your Safety Zoo` },
  speed: { emoji: '👟', name: 'Walk speed', text: (p) => `+${p}% walking speed` },
  train: { emoji: '🏃', name: 'Treadmill', text: (p) => `+${p}% Speed from treadmills` },
  iq: { emoji: '🧠', name: 'IQ', text: (p) => `+${p}% IQ from Student Tables` },
  luck: { emoji: '🍀', name: 'Luck', text: (p) => `+${p}% luck for rare wild animals` },
  machine: { emoji: '💗', name: 'Happy Machine', text: (p) => `Happy Machines ${p}% faster` },
  runes: { emoji: '🔮', name: 'Rune finder', text: (p) => `+${p}% chance of a bonus rune` },
};

// 10 shapes. power = how big the boost is compared to the others
// extra = the runes the SHAPE needs on top of the main rune (added together)
export const GOLEM_SHAPES = [
  { id: 'pebble', name: 'Pebble', boost: 'speed', power: 1.0, extra: { wood: 2 } },
  { id: 'boulder', name: 'Boulder', boost: 'money', power: 1.0, extra: { clay: 3 } },
  { id: 'totem', name: 'Totem', boost: 'luck', power: 1.0, extra: { wood: 4, copper: 1 } },
  { id: 'knight', name: 'Knight', boost: 'train', power: 1.2, extra: { iron: 4 } },
  { id: 'owl', name: 'Owl', boost: 'iq', power: 1.2, extra: { copper: 3, wood: 2 } },
  { id: 'crab', name: 'Crab', boost: 'runes', power: 2.0, extra: { copper: 3, icy: 1 } },
  { id: 'mushroom', name: 'Mushroom', boost: 'machine', power: 1.0, extra: { clay: 2, wood: 3 } },
  { id: 'crystal', name: 'Crystal', boost: 'luck', power: 1.5, extra: { icy: 2, iron: 2 } },
  { id: 'lantern', name: 'Lantern', boost: 'iq', power: 1.6, extra: { copper: 4, clay: 2 } },
  { id: 'king', name: 'King', boost: 'money', power: 1.6, extra: { iron: 4, copper: 3, icy: 2 } },
];
export const GOLEM_MATERIAL_NAMES = { wood: 'Wooden', copper: 'Copper', iron: 'Iron', clay: 'Clay', icy: 'Icy' };

// golem id = '<material>-<shape>' (e.g. 'icy-king')
export const GOLEMS = RUNE_IDS.flatMap((m) => GOLEM_SHAPES.map((s) => ({
  id: `${m}-${s.id}`, material: m, shape: s.id, name: `${GOLEM_MATERIAL_NAMES[m]} ${s.name} Golem`,
  boost: s.boost, pct: Math.round(GOLEM_POWER[m] * s.power),
})));
// 🛒 Issue #41：Village Trade 嘅新 Golem（data/villageTrade.js TRADE_GOLEMS）都認得；GOLEMS 照舊 = Forge 嗰 50 隻
export const golemInfo = (id) => GOLEMS.find((g) => g.id === id) || TRADE_GOLEMS.find((g) => g.id === id) || FESTIVE_GOLEMS.find((g) => g.id === id) || null; // 🌟 Festive Star Golem 都認得
// how many runes one golem costs (main rune + the shape's extra runes)
export function golemCost(id) {
  const g = golemInfo(id);
  if (!g) return null;
  const cost = { ...GOLEM_FORGE_COST[g.material] };
  for (const [k, v] of Object.entries(GOLEM_SHAPES.find((s) => s.id === g.shape)?.extra || {})) cost[k] = (cost[k] || 0) + v;
  return cost;
}

// ============================================================================================
// 🔨 SACRIFICE ANVIL (✏️ The kid can change these!)
//   "SACRUFICE PETS TO MAKE BATS AND GEARS THAT SLAP ANIMALS FLING ANIMALS AND YOU CANT MAKE MORE THAN ONE DUPE
//    = RETURN AND LEASH ASWELL CANNOT STACK"
//   The pets you give go HOME to the wild 🌿 and leave their magic in the forge.
//   pets = how many pets, minRarity = they must be this rarity or better.
//   You can only have ONE of each (no dupes!). If you already have it, your pets come right back.
// ============================================================================================
export const SACRIFICE_RECIPES = [
  { id: 'frostBat', gear: 'frostBat', emoji: '🏏', name: 'Frost Slap Bat', pets: 3, minRarity: 'Rare',
    desc: 'Hold it next to a wild animal and press E: SLAP! It bounces towards your Hub and gets dizzy, and its Boss gives you a longer head start.' },
  { id: 'runeBat', gear: 'runeBat', emoji: '🏏', name: 'Rune Bonk Bat', pets: 5, minRarity: 'Epic',
    desc: 'A super slap! Animals bounce further and stay dizzy longer. Slap a chasing Boss to make it dizzy too!' },
  { id: 'frostGlove', gear: 'frostGlove', emoji: '🧤', name: 'Frost Fling Glove', pets: 5, minRarity: 'Legendary',
    desc: 'Hold it next to a wild animal and press E: FLING! It flies all the way to your Hub = rescued!' },
  { id: 'leash', gear: 'leash', emoji: '🪢', name: 'Leash', pets: 2, minRarity: 'Common',
    desc: 'Walk an animal home on a rope. You can only have ONE leash (it does not stack).' },
];
export const sacrificeRecipe = (id) => SACRIFICE_RECIPES.find((r) => r.id === id) || null;
// 🏏 slap numbers
export const SLAP = {
  frostBat: { push: 7, dizzy: 6, bossHeadStart: 8, bossDizzy: 0 }, // push = metres towards the Hub, dizzy = seconds, bossHeadStart = extra seconds when you borrow it
  runeBat: { push: 12, dizzy: 10, bossHeadStart: 14, bossDizzy: 6 }, // bossDizzy = slap a Boss: it is dizzy this many seconds
};
export const SLAP_BOSS_COOLDOWN = 20; // seconds before you can slap a Boss again
