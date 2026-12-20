// 🌟 FESTIVE STAR MONARCH（小朋友 Issue #41，12-25 更新）
// 「the new festive star monarch event which unlocks at the 25th and it can be unlocked in AP, the festive star event drops the new
//   star ore which can be crafted to a festive chest or a new type of golem or 2 new gears and a boss/ranger skin, so it happens hourly
//   and it turns the whole sky into festive stars the stars drops on animals in the wild and you'll have to use the star remover which
//   appears in your inventory when event starts and you use it and try and get the shard out of the animal if not the mutation stays
//   there as a 0.8x mutation forever, the festive crate it gives the star wisher which is a 33.3333% chance mythic, the star longneck
//   33.3333% mythic, and the eternal starfrost immortal Eternal rarity.」
// 呢個檔淨係數字同清單（冇 THREE），小朋友可以喺 GitHub 網頁改。
// 邏輯：src/festiveStar.js（時間表、天空、星撞動物、Star Remover 小遊戲、⭐ Star Forge 攤位）
// 樣：src/festiveStarSky.js（天空 + 👑 Festive Star Monarch）、src/festiveStarCosmetics.js（Golem、Gear、皮膚、寶箱）、src/festiveStarPets.js（3 隻寵物）

// ============================================================================================
// 🌟 THE EVENT (✏️ The kid can change these!)
// ============================================================================================
export const FESTIVE_OPEN_DATE = '2026-12-25'; // opens by itself on Christmas Day (your computer's date). Before that: Control Panel (Q) → 🎉 Events → 🔓 Unlock early
export const FESTIVE_MINUTE = 35; // every hour at :35 (Village Trade :05–:20, Jolly Train :25–:50, Reaper :30, random weather :30–:35, Rune Sky :50 → :35 is free in the sky)
export const FESTIVE_MINUTES = 10; // how long the Festive Star sky stays (minutes)

export const STAR_HIT_EVERY = 14; // a falling star hits a wild animal about every this many seconds
export const STAR_HIT_AT_START = 3; // how many animals get hit right when the event starts
export const STAR_HIT_NEAR = 0.65; // chance the star picks an animal near YOU (so you can see it)
export const ORE_DROP_EVERY = 2.2; // a ✨ Star Ore falls near you every this many seconds
export const ORE_MAX_ON_GROUND = 18; // at most this many on the ground at once
export const ORE_PICK_RADIUS = 1.9; // walk this close (metres) to pick one up
export const ORE_PER_PICKUP = [1, 2]; // ✨ Star Ore from one fallen star (lowest, highest)

// ⭐ STAR REMOVER mini game (pull the star shard out of a STARSTRUCK animal)
export const REMOVER_PULLS = 3; // good pulls needed
export const REMOVER_MISSES = 2; // this many misses = the star sinks in for good (STARSTRUCK stays forever)
export const REMOVER_ZONE = 0.2; // how wide the gold zone is (0.2 = 20% of the bar)
export const REMOVER_SPEED = 0.85; // how fast the marker moves at first (bars per second); it gets faster after each good pull
export const REMOVER_ORE = 5; // ✨ Star Ore you get for pulling the star out

// 💫 STARSTRUCK mutation (the sad one): money x this. It stays FOREVER if the Star Remover fails (or you never use it)
export const STARSTRUCK_MONEY = 0.8;

// ============================================================================================
// ⭐ STAR FORGE recipes (✏️ The kid can change prices!) cost = ✨ Star Ore
//   kind: 'chest' → 🎁 Festive Chest in your 🎒 (open it from the hotbar)
//         'golem' → the Festive Star Golem follows you
//         'gear'  → goes into your 🎒 Gears
//         'ranger'→ a Ranger skin (you wear it now; change it at the 🛍️ Skin Shop)
//         'bossSkin' → state[key] = true (walk up to a Boss and press E)
//   once: true → you can only craft it one time
// ============================================================================================
export const STAR_FORGE_RECIPES = [
  { id: 'festiveChest', emoji: '🎁', name: 'Festive Chest', kind: 'chest', gear: 'festiveChest', cost: 40,
    desc: 'Open it for a Festive Star pet: 🌠 Star Wisher (Mythic), 🦕 Star Longneck (Mythic) or ❄️ Starfrost Immortal (ETERNAL)! 1 in 3 each!' },
  { id: 'starGolem', emoji: '🗿', name: 'Star Monarch Golem', kind: 'golem', golem: 'festive-star', cost: 120, once: true,
    desc: 'A mini golem of star ore with a gold star crown. It follows you and gives +12% luck for rare wild animals!' },
  { id: 'starLasso', emoji: '🪢', name: 'Star Lasso', kind: 'gear', gear: 'starLasso', cost: 80, once: true,
    desc: 'Hold it and click: a rope of starlight pulls a far-away wild animal (up to 35 m) right next to you!' },
  { id: 'starLantern', emoji: '🏮', name: 'Starlight Lantern', kind: 'gear', gear: 'starLantern', cost: 70, once: true,
    desc: 'Keep it in your 🎒: +20% luck for rare wild animals, and fallen ✨ Star Ore flies to you from far away!' },
  { id: 'starRanger', emoji: '🌟', name: 'Star Monarch Ranger', kind: 'ranger', skin: 'starMonarch', cost: 90, once: true,
    desc: 'A midnight-blue starry cloak, a gold star crown, a glowing star on your chest and stars circling around you!' },
  { id: 'starBoss', emoji: '👑', name: 'Festive Star Boss Skin', kind: 'bossSkin', key: 'festiveStarBossSkin', cost: 100, once: true,
    desc: 'Bosses get a gold star crown, a starry cape on their back and festive stars spinning around them!' },
];
export const starRecipe = (id) => STAR_FORGE_RECIPES.find((r) => r.id === id) || null;

// 🗿 the new golem (data/runeForge.js golemInfo finds it; model in golemModels.js shape 'starMonarch', material 'star')
export const FESTIVE_GOLEMS = [
  { id: 'festive-star', material: 'star', shape: 'starMonarch', festive: true, emoji: '🌟', name: 'Star Monarch Golem', boost: 'luck', pct: 12 },
];
export const STAR_LASSO_RANGE = 35; // metres
export const STAR_LASSO_COOLDOWN = 6; // seconds
export const STAR_LANTERN_LUCK = 1.2; // luck x this while the lantern is in your 🎒
export const STAR_LANTERN_MAGNET = 9; // metres: Star Ore flies to you from this far

// ============================================================================================
// 🎁 FESTIVE CRATE (from the Festive Chest) — 1 in 3 each
// ============================================================================================
const MAGIC = 'Magical (not a real animal!)';
export const FESTIVE_PETS = [
  { name: 'Star Wisher', rarity: 'Mythic', emoji: '🌠', kg: [60, 110], chance: 33.333, money: [220e6, 320e6],
    fact: 'A celestial wolf with comet tails that grants one wish a year! Not real - but real shooting stars are tiny space rocks burning up in our air.' },
  { name: 'Star Longneck', rarity: 'Mythic', emoji: '🦕', kg: [9000, 16000], chance: 33.333, money: [220e6, 320e6],
    fact: 'Its long neck is a map of the constellations! Not real - but the real Giraffe is Vulnerable, and long-neck dinosaurs were the biggest land animals ever.' },
  { name: 'Starfrost Immortal', rarity: 'Eternal', emoji: '❄️', kg: [3000, 5200], chance: 33.334, money: [4e9, 5e9],
    fact: 'An ice-star dragon that is reborn from every falling star! Not real - but real snowflakes always have six sides.' },
].map((p) => ({ ...p, biome: 16, magical: true, status: MAGIC, festive: true }));
export const FESTIVE_PET_MONEY = Object.fromEntries(FESTIVE_PETS.map((p) => [p.name, p.money]));
export function rollFestiveChest(rand = Math.random()) {
  const total = FESTIVE_PETS.reduce((n, p) => n + p.chance, 0);
  let roll = rand * total;
  const p = FESTIVE_PETS.find((x) => (roll -= x.chance) < 0) || FESTIVE_PETS[0];
  return { name: p.name, rarity: p.rarity, chance: p.chance };
}
