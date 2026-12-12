// 🌲 Krampus' Dimension 第 4 部分：THE WILDERNESS（Issue #38）—— 小朋友可以改呢度啲數字！
// 小朋友：「nex for the third part .... THE WILDERNESS go to thew wilderness and when you go to there a animation appears you go to the woods
//   and you reach to a new zone it looks like the tundra biome but a lot bigger and monsters are there you'll see Mr survivo which tells you
//   that killing these monsters (just use the snowy city monsters) and use your gears to kill it (shovel, bat, plasma hammer) each kill gives
//   you either core, chips, candy canes, snowy petals or the new rare one which is the fire summoner ore in the middle put five of these on
//   the statues to summon BOSSES there are 5 teh most common is krampus, Dr toxin ( the evil mutated scientist ) in a yeti machine, evil
//   snowman ( make the evil snowman cooler please), titan peaks and auroa king fight them to get insane stuff and youll get the fire ore in
//   your gears and it does something in the tundra biome in the biome section (ill tell you later) ... also the bosses and monsters need more
//   details and better fight animations like steal an eggs make them look cool and make it 1000000000000000 times more fun」
// 玩法喺 src/dimension/wilderness/（API 見 src/dimension/API.md「第 4 階段」）

// 🌲 THE MAP
export const WILD_SIZE = 600; // the Wilderness is 600 x 600 metres (the Bunker Grounds are 640, the Tundra biome is much smaller)
export const WILD_TREES = 1700; // pine trees (phones get half)

// ❤️ YOU
export const WILD_PLAYER_HP = 100;
export const WILD_REGEN = 6; // ❤️ per second after 4 seconds with no hits

// ⚔️ YOUR GEARS (press 1 / 2 / 3 / 4 / 5 / 6 to switch)
//   damage = one hit · reach = metres · cooldown = seconds between swings · knock = how far monsters fly back
//   slam = Plasma Hammer only: hits EVERYTHING in this circle (metres) around where it lands
export const WILD_WEAPONS = {
  shovel: { name: 'Shovel', emoji: '🪏', damage: 26, reach: 3.0, cooldown: 0.42, knock: 1.0, crit: 0.15 },
  bat: { name: 'Candy Cane Bat', emoji: '🏏', damage: 34, reach: 3.3, cooldown: 0.5, knock: 2.2, crit: 0.2 },
  // 🔨 2026-12-10 (Issue #38 12:32 "plasma hammer doesnt work and its very tiny"): BIG + strong: smashes everything in a big circle
  hammer: { name: 'Plasma Hammer', emoji: '🔨', damage: 110, reach: 4.2, cooldown: 0.85, knock: 4.5, crit: 0.15, slam: 8 },
  // 🏏🧤 2026-12-12 (Issue #38 "if you made more gears that fight or hit you can use it in krampus' dimenoions"):
  //   the Sacrifice Anvil gears work here too (and in Bunker Hunt bunkers), if you own them. gear = the Gear id in your backpack.
  //   stun = seconds a monster can't move (bosses: poise = how fast they wobble) · freeze = ice-blue FROZEN · fling = sends monsters FAR · arc = how wide it hits
  frostBat: { name: 'Frost Slap Bat', emoji: '🏏', gear: 'frostBat', damage: 50, reach: 3.4, cooldown: 0.5, knock: 3.5, crit: 0.2, stun: 1.2, freeze: true, poise: 1.5 },
  runeBat: { name: 'Rune Bonk Bat', emoji: '🏏', gear: 'runeBat', damage: 72, reach: 3.6, cooldown: 0.55, knock: 5.5, crit: 0.22, stun: 1.8, poise: 2.2 },
  frostGlove: { name: 'Frost Fling Glove', emoji: '🧤', gear: 'frostGlove', damage: 42, reach: 3.6, cooldown: 0.6, knock: 15, crit: 0.15, stun: 0.9, freeze: true, fling: true, arc: 1.5, poise: 1.2 },
};
export const WILD_CRIT_MUL = 2; // a CRIT hit does x2

// 👾 MONSTERS (the Snowy City ice monsters: ids from src/data/iceMonsters.js)
//   hp = health · damage = one hit on you · speed = metres per second · ring = 1 near the entrance … 3 near the middle (harder)
//   move: 'melee' walks up and swipes · 'leap' jumps at you (red circle!) · 'slam' smashes the ground (red circle!) · 'throw' throws snowballs (red circle where it lands)
export const WILD_MONSTERS = [
  { id: 'frostbite', hp: 45, damage: 6, speed: 6.0, ring: 1, move: 'leap', weight: 10 },
  { id: 'snowWolf', hp: 55, damage: 7, speed: 6.6, ring: 1, move: 'leap', weight: 10 },
  { id: 'iceSkeleton', hp: 60, damage: 8, speed: 4.2, ring: 1, move: 'melee', weight: 10 },
  { id: 'evilSnowman', hp: 80, damage: 9, speed: 3.6, ring: 1, move: 'throw', weight: 8 },
  { id: 'sporeCrawler', hp: 70, damage: 9, speed: 5.4, ring: 2, move: 'leap', weight: 7 },
  { id: 'icicleSpider', hp: 75, damage: 9, speed: 5.2, ring: 2, move: 'leap', weight: 7 },
  { id: 'frostWraith', hp: 70, damage: 10, speed: 4.6, ring: 2, move: 'melee', weight: 7 },
  { id: 'iceWizard', hp: 80, damage: 11, speed: 3.6, ring: 2, move: 'throw', weight: 6 },
  { id: 'iceGolem', hp: 180, damage: 16, speed: 2.9, ring: 2, move: 'slam', weight: 5 },
  { id: 'direwolf', hp: 150, damage: 14, speed: 7.0, ring: 3, move: 'leap', weight: 5 },
  { id: 'yetiBrute', hp: 240, damage: 18, speed: 4.2, ring: 3, move: 'slam', weight: 5 },
  { id: 'crystalKnight', hp: 220, damage: 17, speed: 4.0, ring: 3, move: 'melee', weight: 5 },
  { id: 'mutantBrute', hp: 260, damage: 19, speed: 4.0, ring: 3, move: 'slam', weight: 4 },
];
// 2026-12-10 Issue #38 (12:32 "make the wilderness spwan more monsters"): 14 → 24, and they come MUCH faster + closer
export const WILD_MAX_MONSTERS = 24; // monsters out at the same time
export const WILD_MAX_MONSTERS_PHONE = 14; // phones (so the game stays smooth)
export const WILD_RESPAWN = 1.2; // a new monster every few seconds (when there are fewer than the max)
export const WILD_SPAWN_NEAR = [26, 75]; // new monsters appear this far from you (metres: closest, furthest)
export const WILD_AGGRO = 17; // monsters notice you from this far (metres)

// 🎁 DROPS: every monster you defeat drops ONE of these (weight = how often)
//   amount = [min, max] (tougher monsters (ring 2 / 3) drop x1.5 / x2)
export const WILD_DROPS = [
  { id: 'cores', emoji: '⚡', name: 'Cores', weight: 30, amount: [2, 5] },
  { id: 'chips', emoji: '💾', name: 'Chips', weight: 26, amount: [2, 5] },
  { id: 'canes', emoji: '🍭', name: 'Candy Canes', weight: 24, amount: [15, 40] },
  { id: 'petals', emoji: '🌸', name: 'Snowy Petals', weight: 12, amount: [1, 3] }, // 🌸 still has the season cap (SNOWY_PETALS_MAX) → when full you get 🍭 instead
  { id: 'ore', emoji: '🔥', name: 'Fire Summoner Ore', weight: 8, amount: [1, 1] }, // ⭐ RARE!
];
export const WILD_ORE_RING_BONUS = [1, 1.25, 1.6]; // 🔥 ore is more common near the middle (ring 1 / 2 / 3)

// 🗿 SUMMONING: 5 statues around the altar in the middle
//   ALTAR: put WILD_ALTAR_COST ores in → the statues spin like a roulette → a random boss (weight = how often; Krampus is the most common!)
//   STATUE: walk up to one statue and pay its own cost → summon THAT boss
export const WILD_ALTAR_COST = 5;
export const WILD_BOSSES = {
  krampus: { name: 'KRAMPUS', emoji: '😈', weight: 36, statueCost: 5, hp: 2600, damage: 1.0,
    rewards: { cores: [60, 90], chips: [40, 60], canes: [400, 700], petals: [10, 20] }, petChance: 0.04 },
  snowman: { name: 'THE EVIL SNOWMAN', emoji: '⛄', weight: 24, statueCost: 6, hp: 3000, damage: 1.05,
    rewards: { cores: [70, 110], chips: [50, 75], canes: [500, 800], petals: [12, 24] }, petChance: 0.05 },
  toxin: { name: 'DR TOXIN • YETI MACHINE', emoji: '🧪', weight: 18, statueCost: 8, hp: 3600, damage: 1.1,
    rewards: { cores: [90, 140], chips: [80, 120], canes: [600, 1000], petals: [15, 28] }, petChance: 0.06 },
  titan: { name: 'TITAN PEAKS', emoji: '⛰️', weight: 13, statueCost: 9, hp: 4200, damage: 1.15,
    rewards: { cores: [110, 170], chips: [90, 140], canes: [700, 1200], petals: [18, 32] }, petChance: 0.08 },
  aurora: { name: 'THE AURORA KING', emoji: '👑', weight: 9, statueCost: 11, hp: 4800, damage: 1.2,
    rewards: { cores: [140, 220], chips: [120, 180], canes: [900, 1500], petals: [22, 40] }, petChance: 0.1 },
};
export const WILD_BOSS_ORDER = ['krampus', 'snowman', 'toxin', 'titan', 'aurora']; // statues around the circle (Krampus faces the entrance)
// 💥 boss attack damage (x the boss's damage above)
export const WILD_BOSS_HITS = { swipe: 14, slam: 18, charge: 16, volley: 11, rain: 12, beam: 14, rings: 12 };

// 🏆 BOSS PRIZES
//   🔥 Fire Ore = a gear in your 🎒 Gears (what it does in the Tundra biome: the kid will tell us later!)
export const WILD_FIRE_ORE_GEAR = 1; // 🔥 Fire Ore gears for every boss you beat
export const WILD_ROYAL_CHEST = 0.35; // 👑 chance of a Royal Chest
export const WILD_EGG_102 = 0.15; // 🧪 chance of an Experiment #102 Egg
// petChance (per boss above) = chance of an ETERNAL Bounty Experiment (#001 / #002 / #003)!
