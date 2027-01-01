// 🥚🪽 Fly for Eggs —— 所有數值（小朋友可以喺 GitHub 網頁改呢個檔）
// Fly for Eggs: ALL the numbers live here. Change a number, save, and the game uses it.
//
// 錢點計（小朋友 Issue #41 2026-12-17 改：最勁寵物 = Toxic Wasteland 嘅 Eternal = 2.5 Ud/s = 2.5e36/s；Mythic 要低過佢）：
//   寵物 $/s = BIOMES[生態區].money × RARITIES[稀有度].money × 大細（SIZE_MIN–SIZE_MAX）
//   Biome 7 Eternal = 1e33 × 2500 = 2.5e36 = 2.5 Ud/s ✔；Biome 7 Mythic = 1e33 × 1000 = 1 Ud/s
// 數字寫法：1e3 = 1,000（K）、1e6 = M、1e9 = B、1e12 = T、1e15 = Qa、1e18 = Qi、1e21 = Sx、1e24 = Sp、1e27 = Oc、1e30 = No、1e33 = Dc、1e36 = Ud
//          1e39 = Dd、1e42 = Td、1e45 = Qad、1e48 = Qid、1e51 = Sxd、1e54 = Spd
// 🐉🪙 2027-01-01：Dragon Peaks 2.5e38（Dd）、Dragon Midas 6e43（Td）；最勁 = Midas Divine = 6e43 × 10000 = 6e47 = 600 Qad/s

// ---------------- 🥚 稀有度 Rarities ----------------
// money = 賺錢倍數；hatch = 孵幾多秒（地塊升級會快啲）；color = 顏色
export const RARITIES = [
  { id: 'Common', money: 1, hatch: 15, color: '#cfd8dc', egg: 0xf5f0e1, spots: 0xb0a48a },
  { id: 'Uncommon', money: 3, hatch: 30, color: '#66bb6a', egg: 0xc8e6c9, spots: 0x43a047 },
  { id: 'Rare', money: 9, hatch: 60, color: '#42a5f5', egg: 0xbbdefb, spots: 0x1e88e5 },
  { id: 'Epic', money: 30, hatch: 120, color: '#ce93d8', egg: 0xe1bee7, spots: 0x8e24aa },
  { id: 'Legendary', money: 120, hatch: 240, color: '#ffca28', egg: 0xfff3c4, spots: 0xffb300 },
  { id: 'Mythic', money: 1000, hatch: 420, color: '#ff4081', egg: 0xffd6e5, spots: 0xff1f6e },
  { id: 'Eternal', money: 2500, hatch: 600, color: '#18ffff', egg: 0xd0fbff, spots: 0x00b8d4 }, // 小朋友新加：最高級（淨係 Toxic Wasteland）
  { id: 'Divine', money: 10000, hatch: 900, color: '#fff3b0', egg: 0xfffdf2, spots: 0xffc400, divine: true }, // ✨ 小朋友 2027-01-01 新加（Eternal 上面）：白金 + 光環，主要喺 🐉 Dragon Peaks／🪙 Dragon Midas 頂嗰幾朵雲
];
export const rarityIndex = (id) => Math.max(0, RARITIES.findIndex((r) => r.id === id));
export const rarityOf = (id) => RARITIES[rarityIndex(id)];
export const SIZE_MIN = 0.85; // 寵物大細：細隻 ×0.85 錢
export const SIZE_MAX = 1.25; // 大隻 ×1.25 錢

// ---------------- ☁️ 生態區 Biomes（小朋友原稿：雲數、最高稀有度、最多幾多隻蛋、Boss）----------------
// money = 呢區寵物嘅基本 $/s；needJump = 開呢區要幾多 Jump Power；dropSpeed = Boss 追落嚟幾快（米/秒）
// open: false = 未做（閘鎖住，寫住 Coming soon）；第 2 階段開咗 Dusty Dunes 同 The Hollow
export const BOSS_EMOJIS = { forest: '🦁', dunes: '👑', hollow: '🍄', abyss: '🐉', frosty: '🦍', molten: '🗿', toxic: '🐲', peaks: '🌩️', midas: '🪙' };
export const BIOMES = [
  { id: 'forest', name: 'Forest', emoji: '🌳', clouds: 8, maxRarity: 'Epic', maxEggs: 5, boss: 'Tree Lion', money: 5, needJump: 0, dropSpeed: 25, open: true },
  { id: 'dunes', name: 'Dusty Dunes', emoji: '🏜️', clouds: 10, maxRarity: 'Legendary', maxEggs: 7, boss: 'Pyramid Pharaoh', money: 1e6, needJump: 250, dropSpeed: 30, open: true },
  { id: 'hollow', name: 'The Hollow', emoji: '🍄', clouds: 15, maxRarity: 'Legendary', maxEggs: 8, boss: 'Mushroom Warden', money: 3e11, needJump: 520, dropSpeed: 36, open: true },
  { id: 'abyss', name: 'Abyssal Heights', emoji: '🌊', clouds: 18, maxRarity: 'Legendary', maxEggs: 9, boss: 'Leviathan', money: 7e16, needJump: 850, dropSpeed: 42, open: true },
  { id: 'frosty', name: 'Frosty Peaks', emoji: '🏔️', clouds: 21, maxRarity: 'Mythic', maxEggs: 10, boss: 'Grand Yeti', money: 2e22, needJump: 1250, dropSpeed: 48, open: true },
  { id: 'molten', name: 'Molten Hell', emoji: '🌋', clouds: 25, maxRarity: 'Mythic', maxEggs: 11, boss: 'Lava Colossus', money: 4e27, needJump: 1700, dropSpeed: 54, open: true },
  { id: 'toxic', name: 'Toxic Wasteland', emoji: '☢️', clouds: 30, maxRarity: 'Eternal', maxEggs: 12, boss: 'Toxic Dragon', money: 1e33, needJump: 2300, dropSpeed: 60, open: true },
  // 🐉🪙 小朋友 2027-01-01（Issue #41）：「add 2 new biomes one is dragon peaks and the second is dragon midas new rarity divine」
  { id: 'peaks', name: 'Dragon Peaks', emoji: '🐉', clouds: 32, maxRarity: 'Divine', maxEggs: 13, boss: 'Stormcrag Wyvern', money: 2.5e38, needJump: 2850, dropSpeed: 80, open: true },
  { id: 'midas', name: 'Dragon Midas', emoji: '🪙', clouds: 35, maxRarity: 'Divine', maxEggs: 14, boss: 'Aurelion the Midas Dragon', money: 6e43, needJump: 3400, dropSpeed: 96, open: true },
];

// ---------------- 🌳 Biome 1 Forest ----------------
// 8 朵雲：越高越遠（高度 y 米、離 Hub 中心幾遠）。蛋喺邊朵雲出 → 稀有度機會（%）
export const FOREST_CLOUDS = [
  // y = 幾高；dist = 離 Hub 中心幾遠；angle = 方向（度，0 = 北）；size = 雲幾大
  { y: 12, dist: 22, angle: -30, size: 9 },
  { y: 22, dist: 28, angle: 20, size: 8.5 },
  { y: 33, dist: 33, angle: 70, size: 8 },
  { y: 45, dist: 36, angle: 120, size: 8 },
  { y: 58, dist: 38, angle: 170, size: 7.5 },
  { y: 72, dist: 39, angle: 220, size: 7.5 },
  { y: 87, dist: 36, angle: 270, size: 7 },
  { y: 103, dist: 20, angle: 320, size: 11 }, // 最高：Tree Lion 守住
];
export const FOREST_EGG_ODDS = [
  // 每朵雲：[Common, Uncommon, Rare, Epic]（%）
  [85, 15, 0, 0],
  [70, 28, 2, 0],
  [45, 45, 10, 0],
  [25, 50, 23, 2],
  [5, 45, 42, 8],
  [0, 30, 55, 15],
  [0, 10, 60, 30],
  [0, 0, 45, 55],
];

// ---------------- 🏜️ Biome 2 Dusty Dunes + 🍄 Biome 3 The Hollow ----------------
// 雲自動排：startY = 第一朵幾高；gap = 第一個高度差，每朵再加 grow（越上越疏）；dist = 離中心幾遠（由 dist0 去到 dist1）；
// angle0 = 第一朵方向，step = 每朵轉幾多度；size0 → size1 = 雲大細（最後一朵 = Boss 竇，大啲）
export function makeClouds({ n, startY, gap, grow, dist0, dist1, angle0, step, size0, size1, bossSize }) {
  const out = [];
  let y = startY;
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) : 0;
    out.push({ y: Math.round(y), dist: dist0 + (dist1 - dist0) * k, angle: angle0 + step * i, size: i === n - 1 ? bossSize : size0 + (size1 - size0) * k });
    y += gap + grow * i;
  }
  out[n - 1].dist = Math.min(out[n - 1].dist, 24); // Boss 竇近返中間
  return out;
}
export const DUNES_CLOUDS = makeClouds({ n: 10, startY: 135, gap: 14, grow: 0.9, dist0: 26, dist1: 46, angle0: 30, step: 47, size0: 8.5, size1: 7, bossSize: 12 });
export const HOLLOW_CLOUDS = makeClouds({ n: 15, startY: 325, gap: 18, grow: 1.1, dist0: 28, dist1: 54, angle0: 200, step: 41, size0: 9, size1: 7, bossSize: 13 });
// 🌊🏔️🌋☢️ 第 3 階段：每區接住上一區頂（+33 米）；越上越疏
const after = (list) => list[list.length - 1].y + 33;
export const ABYSS_CLOUDS = makeClouds({ n: 18, startY: after(HOLLOW_CLOUDS), gap: 16, grow: 0.8, dist0: 28, dist1: 58, angle0: 100, step: 39, size0: 9, size1: 7, bossSize: 13 });
export const FROSTY_CLOUDS = makeClouds({ n: 21, startY: after(ABYSS_CLOUDS), gap: 16, grow: 0.7, dist0: 30, dist1: 60, angle0: 330, step: 37, size0: 9, size1: 7, bossSize: 13 });
export const MOLTEN_CLOUDS = makeClouds({ n: 25, startY: after(FROSTY_CLOUDS), gap: 16, grow: 0.6, dist0: 30, dist1: 62, angle0: 160, step: 35, size0: 9, size1: 7, bossSize: 14 });
export const TOXIC_CLOUDS = makeClouds({ n: 30, startY: after(MOLTEN_CLOUDS), gap: 16, grow: 0.6, dist0: 30, dist1: 64, angle0: 20, step: 33, size0: 9, size1: 7, bossSize: 15 });
// 🐉 Biome 8 Dragon Peaks（32 朵，雲頂係尖石山峰）、🪙 Biome 9 Dragon Midas（35 朵，金幣山）
export const PEAKS_CLOUDS = makeClouds({ n: 32, startY: after(TOXIC_CLOUDS), gap: 16, grow: 0.55, dist0: 30, dist1: 66, angle0: 250, step: 31, size0: 9, size1: 7.5, bossSize: 16 });
export const MIDAS_CLOUDS = makeClouds({ n: 35, startY: after(PEAKS_CLOUDS), gap: 16, grow: 0.5, dist0: 30, dist1: 68, angle0: 110, step: 29, size0: 9.5, size1: 7.5, bossSize: 17 });
// 蛋機會：最低嗰朵雲 → 最高嗰朵雲之間慢慢變（[Common, Uncommon, Rare, Epic, Legendary, Mythic, Eternal]）
export const ABYSS_ODDS = { low: [35, 40, 20, 5, 0], high: [0, 5, 30, 45, 20] };
export const FROSTY_ODDS = { low: [25, 40, 25, 10, 0, 0], high: [0, 0, 25, 40, 30, 5] };
export const MOLTEN_ODDS = { low: [15, 35, 30, 15, 5, 0], high: [0, 0, 15, 40, 35, 10] };
export const TOXIC_ODDS = { low: [10, 30, 30, 20, 10, 0, 0], high: [0, 0, 10, 35, 38, 15, 2] }; // Eternal 淨係呢度（最高嗰幾朵雲先有機會）
// [Common, Uncommon, Rare, Epic, Legendary, Mythic, Eternal, Divine]：✨ Divine 好稀有（Peaks 頂 0.5%、Midas 頂 2%）
export const PEAKS_ODDS = { low: [10, 28, 30, 20, 10, 2, 0, 0], high: [0, 0, 8, 32, 38, 17, 4.5, 0.5] };
export const MIDAS_ODDS = { low: [5, 25, 30, 22, 13, 5, 0, 0], high: [0, 0, 5, 28, 38, 20, 7, 2] };
export const DUNES_ODDS = { low: [60, 35, 5, 0, 0], high: [0, 10, 40, 38, 12] };
export const HOLLOW_ODDS = { low: [40, 40, 18, 2, 0], high: [0, 5, 35, 40, 20] };
export const oddsAt = (o, i, n) => o.low.map((v, j) => v + (o.high[j] - v) * (n > 1 ? i / (n - 1) : 0));
export const BIOME_CLOUDS = {
  forest: FOREST_CLOUDS,
  dunes: DUNES_CLOUDS,
  hollow: HOLLOW_CLOUDS,
  abyss: ABYSS_CLOUDS,
  frosty: FROSTY_CLOUDS,
  molten: MOLTEN_CLOUDS,
  toxic: TOXIC_CLOUDS,
  peaks: PEAKS_CLOUDS,
  midas: MIDAS_CLOUDS,
};
export const BIOME_ODDS = {
  forest: (i) => FOREST_EGG_ODDS[i],
  dunes: (i) => oddsAt(DUNES_ODDS, i, DUNES_CLOUDS.length),
  hollow: (i) => oddsAt(HOLLOW_ODDS, i, HOLLOW_CLOUDS.length),
  abyss: (i) => oddsAt(ABYSS_ODDS, i, ABYSS_CLOUDS.length),
  frosty: (i) => oddsAt(FROSTY_ODDS, i, FROSTY_CLOUDS.length),
  molten: (i) => oddsAt(MOLTEN_ODDS, i, MOLTEN_CLOUDS.length),
  toxic: (i) => oddsAt(TOXIC_ODDS, i, TOXIC_CLOUDS.length),
  peaks: (i) => oddsAt(PEAKS_ODDS, i, PEAKS_CLOUDS.length),
  midas: (i) => oddsAt(MIDAS_ODDS, i, MIDAS_CLOUDS.length),
};

// ---------------- ☄️ 天上跌落嚟嘅障礙物（小朋友原稿：「further you go up … falling obstacles will come」）----------------
// 高過 OBSTACLE_FROM_Y 先有；越高越密（每秒機會 = 基本 + 高度 × 加幾多）；打中 = 彈開 + 暈 + 少 1 次跳
export const OBSTACLE_FROM_Y = 140;
export const OBSTACLE_BASE_RATE = 0.12; // 每秒幾多個（啱啱開始）
export const OBSTACLE_RATE_PER_KM = 0.35; // 每高 1000 米再加幾多個／秒
export const OBSTACLE_MAX = 6; // 最多同時幾多個
export const OBSTACLE_WARN_SECONDS = 1.1; // 跌之前紅色警告幾耐
export const OBSTACLE_FALL_SPEED = 26; // 跌得幾快
export const OBSTACLE_HIT_RADIUS = 1.7;
export const GATE_ABOVE = 12;

// ---------------- 🌟 變異活動（小朋友原稿：每 15 分鐘）----------------
// 跟真實時鐘：:00、:15、:30、:45 開始，玩 EVENT_LENGTH 秒；手上揸住寵物（🎒 Bag → Hold）每 EVENT_HIT_EVERY 秒有 EVENT_HIT_CHANCE 機會中
// money = 寵物錢 ×（加埋：兩款 = 1 + (a-1) + (b-1)）；aura = 借用 Animal Rescue 嘅變異特效
export const EVENT_EVERY = 15 * 60;
export const EVENT_LENGTH = 180;
export const EVENT_HIT_EVERY = 5;
export const EVENT_HIT_CHANCE = 0.35;
export const MUTATIONS = [
  { id: 'gold', name: 'GOLD', emoji: '🥇', color: '#ffd54f', money: 2, aura: 'godfall' },
  { id: 'diamond', name: 'DIAMOND', emoji: '💎', color: '#84ffff', money: 3, aura: 'starfall' },
  { id: 'windy', name: 'WINDY', emoji: '💨', color: '#e0f7fa', money: 1.5, aura: null },
  { id: 'giant', name: 'GIANT', emoji: '🦣', color: '#ff9800', money: 2, aura: null, scale: 1.7 },
  { id: 'blizzard', name: 'BLIZZARD', emoji: '🌨️', color: '#b3e5fc', money: 2.5, aura: 'frozen' },
  { id: 'cosmic', name: 'COSMIC', emoji: '🌌', color: '#ea80fc', money: 5, aura: 'cosmic' },
  { id: 'zen', name: 'ZEN', emoji: '🌸', color: '#f8bbd0', money: 3, aura: 'aurora' },
  { id: 'hacked', name: 'HACKED', emoji: '👾', color: '#00ff41', money: 4, aura: 'alien' },
  { id: 'inferno', name: 'INFERNO', emoji: '🔥', color: '#ff6d00', money: 3.5, aura: 'fire' },
  // 🎆 小朋友 2027-01-01（Issue #41）：「the new 2027 mutation and the fireworks mutation and the dragons mutation」
  // 唔喺每 15 分鐘輪替入面：淨係 🐉 Fly Event（Dragon Shop 🧧 Charm、飛完個寶箱）同 📢 Admin Abuse 天氣先有
  // ny = 用 Fly for Eggs 自己嘅特效（nyAuras.js），唔借 Animal Rescue
  { id: 'fireworks', name: 'FIREWORKS', emoji: '🎇', color: '#ff80ab', money: 4.5, aura: null, ny: 'fireworks', special: true },
  { id: 'y2027', name: '2027', emoji: '🎆', color: '#ffd740', money: 6, aura: null, ny: 'y2027', special: true },
  { id: 'dragon', name: 'DRAGON', emoji: '🐉', color: '#ff5252', money: 8, aura: null, ny: 'dragon', special: true },
];
export const BAG_MAX = 40; // 🎒 背包最多幾多樣

// ---------------- 📖 Index 獎勵 ----------------
// 🎨 地塊皮膚：soil = 泥地顏色；lawn = 草邊顏色；glow = 泥地發光（0 = 冇）
export const PLOT_SKINS = [
  { id: 'basic', name: 'Basic Soil', emoji: '🟫', soil: 0x795548, lawn: 0x7cc95a, glow: 0 },
  { id: 'meadow', name: 'Flower Meadow', emoji: '🌼', soil: 0x6fbf4a, lawn: 0xa5d66f, glow: 0 },
  { id: 'sandy', name: 'Sandy Oasis', emoji: '🏜️', soil: 0xf2d49b, lawn: 0xe3b873, glow: 0 },
  { id: 'coral', name: 'Coral Reef', emoji: '🪸', soil: 0x4dd0e1, lawn: 0xe8d9a8, glow: 0x006064 },
  { id: 'frost', name: 'Frost Field', emoji: '❄️', soil: 0xe3f2fd, lawn: 0xb3e5fc, glow: 0x1e4f7a },
  { id: 'lava', name: 'Lava Bed', emoji: '🌋', soil: 0x3e2723, lawn: 0x4e342e, glow: 0xbf360c },
  { id: 'galaxy', name: 'Galaxy Garden', emoji: '🌌', soil: 0x311b92, lawn: 0x1a237e, glow: 0x6a1b9a },
];
// 孵到幾多種唔同寵物 → 獎乜（plotSkin = 地塊皮膚 id；skin = Animal Rescue 護林員皮膚 id）
export const INDEX_MILESTONES = [
  { need: 5, plotSkin: 'meadow' },
  { need: 10, skin: 'tamer' },
  { need: 20, plotSkin: 'sandy' },
  { need: 30, skin: 'elfRanger' },
  { need: 40, plotSkin: 'coral' },
  { need: 50, skin: 'snowmanRanger' },
  { need: 60, plotSkin: 'frost' },
  { need: 70, skin: 'runeKnight' },
  { need: 80, plotSkin: 'lava' },
  { need: 90, skin: 'cosmic' },
  { need: 100, plotSkin: 'galaxy', skin: 'frostfallChampion' },
];

// ---------------- 🌗 日夜（小朋友 2026-12-17）----------------
// 跟真實時鐘：每 2.5 分鐘轉一次（12:00:00 日 → 12:02:30 夜 → 12:05:00 日…）；每次轉，雲上全部蛋換過一批新嘅
export const DAY_NIGHT_SECONDS = 150;
export const DAY_NIGHT_FADE = 12; // 轉之前幾多秒開始慢慢變色

// ---------------- 📜 每日 Quests → 🎟️ Skin Tickets ----------------
// 每日由 QUEST_POOL 揀 QUESTS_PER_DAY 個；n = 要做幾多次；tickets = 獎幾多張
export const QUESTS_PER_DAY = 4;
export const QUEST_POOL = [
  { id: 'eggs', text: 'Steal {n} eggs', n: 6, tickets: 3 },
  { id: 'hatch', text: 'Hatch {n} pets', n: 4, tickets: 3 },
  { id: 'escape', text: 'Escape a boss {n} times', n: 2, tickets: 4 },
  { id: 'rare', text: 'Steal {n} Rare or better eggs', n: 2, tickets: 4 },
  { id: 'bounce', text: 'Bounce on the trampoline {n} times', n: 40, tickets: 2 },
  { id: 'top', text: 'Reach the top cloud of any biome', n: 1, tickets: 3 },
  { id: 'cloud5', text: 'Stand on cloud 5 of any biome', n: 1, tickets: 2 },
  { id: 'sell', text: 'Sell {n} pets', n: 2, tickets: 2 },
];
export const QUEST_ALL_BONUS = 3; // 一日做晒全部再加幾多張
 // 去下一區嘅閘喺最高嗰朵雲上面幾高
export const GATE_REFILL = true; // 企喺已經開咗嘅閘雲 = 補滿跳（休息站）

export const EGG_SPAWN_SECONDS = 6; // 每幾多秒出一隻新蛋（未夠 maxEggs 先出）
export const EGG_STAY_SECONDS = 150; // 蛋冇人拎，幾耐之後消失（再喺第度出）

// ---------------- 🦁 Boss（Tree Lion）----------------
export const BOSS_WAKE_SECONDS = 1.0; // 偷咗蛋之後，Boss 吼幾耐先追（俾你跳落去嘅時間）
export const BOSS_HIT_RANGE = 3; // 幾近當捉到
export const BOSS_CHASE_SECONDS = 60; // 最多追幾耐（之後放棄返屋企）
export const BOSS_STUN_SECONDS = 1.2; // 捉到你之後彈開，暈幾耐

// ---------------- 🏃 跳 Jumping ----------------
export const GRAVITY = 30; // 上升時嘅地心吸力
export const JUMP_BASE_HEIGHT = 2.4; // 冇 Jump Power 跳幾高（米）
export const JUMP_POWER_HEIGHT = 0.06; // 每 1 Jump Power 加幾高（米），再乘翼嘅倍數
export const FALL_SPEED = 20; // 冇重量跌落嚟最快幾快（米/秒）
export const AIR_JUMP_REFILL_SECONDS = 20; // 喺生態區，每 20 秒補返 1 次跳（小朋友原稿）
export const WALK_SPEED = 13; // 行路幾快
export const SLOW_WALK_SPEED = 6; // 🐢 Slow me down 掣
export const LOW_JUMP_HEIGHT = 3; // 🐇 Low jump 開咗：最高跳幾高（米）（Issue #41 小朋友 2026-12-18：「change the slow speed thing into low jump」）
export const AIR_SPEED = 15; // 半空左右移動幾快

// ---------------- 🤸 彈床 Trampoline（儲 Jump Power）----------------
// 每彈一下，條 bar 加 BAR_PER_BOUNCE × 翼嘅 train；滿一條 = +5 Jump Power（小朋友原稿）
export const BAR_PER_BOUNCE = 0.25;
export const JUMP_POWER_PER_BAR = 5;
export const TRAMPOLINE_BOUNCE = 7; // 彈幾高（米）

// ---------------- 🪽 翼 Wings（小朋友原稿：10 級）----------------
// mult = 跳高倍數；jumps = 半空可以跳幾多次；maxPower = 呢級最多幾多 Jump Power；train = 彈床儲 bar 快幾多倍；cost = 價錢
export const WINGS = [
  { name: 'Wood', mult: 1.0, jumps: 8, maxPower: 60, train: 1, cost: 0, color: '#a1887f' },
  { name: 'Stone', mult: 1.15, jumps: 9, maxPower: 150, train: 1.5, cost: 1500, color: '#9e9e9e' },
  { name: 'Steel', mult: 1.3, jumps: 10, maxPower: 300, train: 2.2, cost: 40e3, color: '#b0bec5' },
  { name: 'Iron', mult: 1.45, jumps: 11, maxPower: 550, train: 3, cost: 7.5e7, color: '#78909c' },
  { name: 'Gold', mult: 1.6, jumps: 12, maxPower: 850, train: 4, cost: 8e12, color: '#ffc107' },
  { name: 'Diamond', mult: 1.75, jumps: 13, maxPower: 1250, train: 5.5, cost: 1.75e18, color: '#80deea' },
  { name: 'Wildlife', mult: 1.9, jumps: 14, maxPower: 1700, train: 7, cost: 4e23, color: '#69f0ae' },
  { name: 'Molten', mult: 2.05, jumps: 16, maxPower: 2200, train: 9, cost: 7e28, color: '#ff6d00' },
  { name: 'Doom', mult: 2.25, jumps: 18, maxPower: 2800, train: 12, cost: 1.5e34, color: '#c6ff00' },
  { name: 'Arch-Platinum', mult: 2.5, jumps: 20, maxPower: 3500, train: 16, cost: 5e38, color: '#82b1ff' },
  // 🐉 小朋友 2027-01-01（Issue #41）：「new wings new trail in rescue and fly」→ 1 月 9 號更新（update: true = WINGS_UPDATE_DATE 先賣）
  // 樣喺 src/celestialWings.js（同 Animal Rescue 嘅 Celestial Dragon Wings 一模一樣）
  { name: 'Aurora Dragon', mult: 2.8, jumps: 23, maxPower: 4500, train: 22, cost: 4e43, color: '#64ffda', update: true },
  { name: 'Celestial Dragon', mult: 3.2, jumps: 26, maxPower: 6000, train: 30, cost: 3e47, color: '#b388ff', update: true },
];

// 🐉☄️ 1 月 9 號「Wings + Trail」更新（Issue #41）：呢日之前翼店／Trail 寫住「Coming January 9th」🔒
// 提早開（拍預告片／測試）：🛠️ AP →「🐉 Wings + Trail update」；console ffe.wingsUpdate.open()
export const WINGS_UPDATE_DATE = '2027-01-01'; // kid 2027-01-01: "THEY'RE BOTH OUT NOW" (was 2027-01-09)
// ✨ Trails：飛嘅時候身後拖住（樣 src/cometTrail.js，同 Animal Rescue 嘅 Starlight Comet Trail 一樣）；淨係裝飾
export const FFE_TRAILS = [
  { id: 'starlightComet', name: 'Starlight Comet Trail', emoji: '☄️', cost: 5e42, update: true, colors: ['#fff4c8', '#7fe3ff', '#9b6bff', '#2a1a7a'], desc: 'A shooting star follows you: glowing comet head, white-gold → sky-blue → violet tail and falling stardust.' },
];

// ---------------- 🍔 重量 Weight（餐廳；名同 Animal Rescue 跑步機一樣，去到 Prehistoric Age）----------------
// fall = 跌落嚟快幾多倍（越重越快，避開 Boss）；名由 Animal Rescue src/hub.js 嘅 TIERS 抄（Lv1–16）
// 🐉 小朋友 2027-01-01：「there is 3 new levels for trampoline and restuarant」→ Lv17 Dragon Scale、Lv18 Midas Gold、Lv19 Divine
export const WEIGHT_NAMES = ['Basic', 'Starters', 'Iron Steel', 'Golden Steel', 'Neon', 'Frozen', 'Molten', 'Diamond', 'Sci-Fi', 'Hacker', 'Celebrity', 'Heavenly', 'Luminous', 'Mountain Magic', 'Astral', 'Prehistoric Age', 'Dragon Scale', 'Midas Gold', 'Divine'];
export const WEIGHT_COSTS = [0, 250, 2000, 30e3, 2e7, 3.75e8, 5e12, 1e14, 1.4e18, 2.8e19, 4e23, 8e24, 6.7e28, 1.3e30, 1.5e34, 1e35, 6e39, 3e44, 8e47];
export const WEIGHT_FALL_STEP = 0.3; // 每級跌快 30%（Issue #41 小朋友 2026-12-18：跌落嚟要快啲；Lv16 = 110 米/秒，由 Toxic 頂跌落約 26 秒）
// 🍔 小朋友 2026-12-18：重量要好似彈床咁「儲」—— 喺餐廳門口食嘢（企喺野餐墊上自動食），每食一啖 bar 加，滿一條 = +WEIGHT_KG_PER_BAR kg
// 買嘅重量等級（Basic → Prehistoric Age）= 最多可以幾重（kg 上限，好似翼限住 Jump Power）
// 跌落嚟幾快跟「而家幾重」：FALL_SPEED ×（1 + (kg − 起步 kg) ÷ KG_PER_FALL）；Lv16 上限 ≈ 110 米/秒
export const WEIGHT_KG_START = 40; // 一開始幾重
export const KG_PER_FALL = 100; // 重幾多 kg = 跌快多 1 倍 FALL_SPEED
export const WEIGHT_KG_PER_BAR = 4; // 食滿一條 bar 重幾多
export const BITE_FILL = 0.25; // 每啖填幾多 bar（再乘 WEIGHTS[x].eat）
export const BITE_SECONDS = 0.8; // 幾耐食一啖
// 每級上限：跌速 = 1 + WEIGHT_FALL_STEP × 等級 × 15/16（Lv16 = 1 + 0.3 × 15 = 5.5 → 110 米/秒）
export const WEIGHTS = WEIGHT_NAMES.map((name, i) => {
  const capFall = 1 + WEIGHT_FALL_STEP * (i + 1) * (15 / 16);
  return { name, cost: WEIGHT_COSTS[i], fall: capFall, kg: Math.round(WEIGHT_KG_START + (capFall - 1) * KG_PER_FALL), eat: 1 + 0.3 * i };
});
// 🎨 16 級嘅顏色（同 Animal Rescue 跑步機 TIERS 一樣）：[機身, 邊, 發光]；彈床、餐廳升級用
export const TIER_COLORS = [
  [0x546e7a, 0xb0bec5, 0], [0x2e7d32, 0xf1f8e9, 0x76ff03], [0x37474f, 0x90a4ae, 0xb0bec5], [0x455a64, 0xffc107, 0xffd54f],
  [0x121212, 0x2b2b2b, 0xff2bd6], [0xb3e5fc, 0xe1f5fe, 0x80d8ff], [0x2b1b17, 0x4e342e, 0xff6d00], [0xeceff1, 0xb2ebf2, 0xe0f7fa],
  [0xf5f5f5, 0x263238, 0x00e5ff], [0x0a0a0a, 0x1b5e20, 0x00ff41], [0x880e4f, 0xffd700, 0xffd700], [0xfdfdfd, 0xffe082, 0xfff8e1],
  [0x0d1b2a, 0x80deea, 0x18ffff], [0x5d4e6d, 0xb39ddb, 0xb388ff], [0x1a0b3d, 0xb388ff, 0xea80fc], [0x6b4f36, 0xefe3c8, 0xffa000],
  [0x263a4f, 0x7fb3d5, 0x40c4ff], [0x6d4c00, 0xffd54f, 0xffc400], [0xfffdf2, 0xffe9a8, 0xfff3b0], // 🐉 Dragon Scale、🪙 Midas Gold、✨ Divine
];
// 🤸 彈床升級（小朋友 2026-12-18：「where is the sign to upgrade the trampoline」）：同重量一樣 16 級名；fill = 每彈一下 bar 快幾多倍（再乘翼）
export const TRAMP_COSTS = [0, 150, 1500, 20e3, 1.5e7, 3e8, 4e12, 8e13, 1e18, 2e19, 3e23, 6e24, 5e28, 1e30, 1e34, 8e34, 5e39, 2e44, 5e47];
// 🐉 Lv17–19 貴好多，所以 bar 都快好多（TRAMP_FILL_TOP 蓋過 1 + 0.35 × 等級）
export const TRAMP_FILL_TOP = { 17: 8, 18: 10, 19: 13 };
export const TRAMPS = WEIGHT_NAMES.map((name, i) => ({ name, cost: TRAMP_COSTS[i], fill: TRAMP_FILL_TOP[i + 1] || Math.round((1 + 0.35 * i) * 100) / 100 }));

// 🥚 蛋嘅重量（小朋友：「THERE IS EGG KG BTW」）：基本 kg（跟稀有度）×（1 + 0.6 × 第幾區）× 隨機 0.6–1.6
// 孵出嚟嘅寵物重量一樣；越重（喺嗰個範圍入面越高）= 越大隻 + 錢多啲：錢 × KG_MONEY_MIN–KG_MONEY_MAX
export const EGG_KG = { Common: 2, Uncommon: 4, Rare: 8, Epic: 15, Legendary: 30, Mythic: 60, Eternal: 120, Divine: 250 };
export const EGG_KG_BIOME = 0.6;
export const KG_MONEY_MIN = 0.8;
export const KG_MONEY_MAX = 1.6;
export const fallFactor = (kg) => 1 + Math.max(0, kg - WEIGHT_KG_START) / KG_PER_FALL;
export const fallSpeedKg = (kg) => FALL_SPEED * fallFactor(kg);
export const fallSpeedOf = (weightLevel) => FALL_SPEED * WEIGHTS[Math.max(0, Math.min(WEIGHTS.length - 1, weightLevel - 1))].fall; // 嗰級食到最重
// Boss 推介：要幾重先跌得快過佢（kg）、同埋最低要買邊級（上限夠嗰級）
export const recommendedKg = (dropSpeed) => Math.ceil(WEIGHT_KG_START + (dropSpeed / FALL_SPEED - 1) * KG_PER_FALL + 1);
export const recommendedWeight = (dropSpeed) => {
  const kg = recommendedKg(dropSpeed);
  const i = WEIGHTS.findIndex((w) => w.kg >= kg);
  return i < 0 ? WEIGHTS.length : i + 1;
};

// ---------------- 🟫 地塊 Plot（Lv1–10，同翼一樣嘅材料名）----------------
// slots = 放幾多隻蛋／寵物；hatch = 孵蛋時間倍數（細 = 快）
export const PLOTS = [
  { name: 'Wood', slots: 3, hatch: 1, cost: 0 },
  { name: 'Stone', slots: 4, hatch: 0.9, cost: 800 },
  { name: 'Steel', slots: 5, hatch: 0.8, cost: 12e3 },
  { name: 'Iron', slots: 6, hatch: 0.7, cost: 1.25e7 },
  { name: 'Gold', slots: 7, hatch: 0.62, cost: 2e12 },
  { name: 'Diamond', slots: 8, hatch: 0.55, cost: 3.5e17 },
  { name: 'Wildlife', slots: 9, hatch: 0.48, cost: 1e23 },
  { name: 'Molten', slots: 10, hatch: 0.42, cost: 2e28 },
  { name: 'Doom', slots: 11, hatch: 0.36, cost: 4e33 },
  { name: 'Arch-Platinum', slots: 12, hatch: 0.3, cost: 2e37 },
];

// ---------------- 💰 其他 ----------------
export const SELL_SECONDS = 30; // 賣寵物 = 佢 30 秒賺嘅錢
export const START_MONEY = 0;
// 👕 Skin Shop：Animal Rescue 護林員皮膚，用 🎟️ Skin Tickets 買（做每日 Quests 攞；小朋友 2026-12-17）
// 價錢 = SKIN_BASE_TICKETS + SKIN_TICKET_STEP × 第幾款
export const SKIN_BASE_TICKETS = 3;
export const SKIN_TICKET_STEP = 2;
export const SKIN_IDS = ['ninja', 'panda', 'astronaut', 'knight', 'golden', 'rainbow', 'pirate', 'wizard', 'cyber', 'dragon', 'king', 'ice', 'lava', 'galaxy'];

// ---------------- 🐉 Fly Event（小朋友 2027-01-01，Issue #41：「the fly event where you follow the dragon dodge obstacles and get cool stuff including new pets」）----------------
// 跟真實時鐘：每個鐘 :20 開，玩 10 分鐘（唔撞 🌟 變異活動 :00／:15／:30／:45 嗰 3 分鐘）
// 喺 Hub 地下撳 E（或者撳頂嘅 🐉 FLY 掣）→ 跟住新年龍飛一圈；穿過光圈 = 🧧 Dragon Tokens，撞到煙花／燈籠／石 = 少 1 ❤️
export const FLY_EVENT_EVERY = 60 * 60; // 幾耐一次（秒）
export const FLY_EVENT_AT = 20 * 60; // 每個鐘第幾秒開始（20 分鐘 = :20）
export const FLY_EVENT_LENGTH = 10 * 60; // 開幾耐
export const FLY_SPEED = 32; // 跟住條龍飛得幾快（米/秒）；一圈大約 80 秒
export const FLY_STEER_SPEED = 11; // 上下左右郁得幾快
export const FLY_LANE_W = 8; // 左右最多離條路幾遠（米）
export const FLY_LANE_H = 6; // 上下最多離條路幾遠（米）
export const FLY_HEARTS = 3; // ❤️ 撞幾多次就跌出去
export const FLY_RING_EVERY = 42; // 幾多米一個光圈
export const FLY_RING_R = 2.6; // 光圈半徑（喺入面穿過先算）
export const FLY_RING_TOKENS = 1; // 每個光圈幾多 🧧（再乘連擊倍數）
export const FLY_GOLD_RING_EVERY = 8; // 每幾個光圈有一個 🌟 金圈
export const FLY_GOLD_RING_TOKENS = 5;
export const FLY_STREAK_MULTS = [[0, 1], [5, 2], [10, 3], [20, 5]]; // 連續穿幾多個圈 → 倍數
export const FLY_LAP_TOKENS = 25; // 飛完一圈
export const FLY_PERFECT_TOKENS = 25; // 一次都冇撞到再加
export const FLY_OBSTACLE_EVERY = 55; // 平均幾多米一個障礙物
export const FLY_HIT_SAFE_SECONDS = 1.6; // 撞完之後幾耐唔會再撞
// 飛完一圈：🎁 Dragon Chest（機會加埋 = 1）
export const FLY_CHEST = [
  { kind: 'tokens', n: 30, chance: 0.5 },
  { kind: 'egg', rarity: 'lucky', chance: 0.3 }, // 🏮 Lantern Egg（隨機稀有度）
  { kind: 'charm', chance: 0.2 }, // 🎆🎇🐉 隨機一個變異 Charm
];

// 🧧 Dragon Shop（用 🧧 Dragon Tokens 買；Tokens 永遠留住，下次活動照用得）
// egg：odds = 稀有度機會（%，同 RARITIES 次序）；charm：變異 Charm（用喺 ✋ 手上嘅寵物，或者留喺袋）；boost：分鐘 + 倍數
export const NY_EGG_ODDS = {
  lucky: [32, 26, 18, 12, 7, 3.5, 1.2, 0.3], // 🏮 Lantern Egg
  dragon: [0, 0, 0, 0, 62, 28, 8.5, 1.5], // 🐉 Dragon Egg（Legendary 或以上）
  divine: [0, 0, 0, 0, 0, 0, 0, 100], // ✨ Divine Dragon Egg
};
export const NY_PET_BONUS = 1.5; // 節日寵物錢 = 你開咗最高嗰區嘅錢 × 稀有度 × 重量 × 呢個
export const DRAGON_SHOP = [
  { id: 'eggLucky', kind: 'egg', egg: 'lucky', name: '🏮 Lantern Egg', desc: 'A festival egg: any rarity, up to ✨ Divine!', cost: 60 },
  { id: 'eggDragon', kind: 'egg', egg: 'dragon', name: '🐉 Dragon Egg', desc: 'Legendary or better (1.5% Divine)', cost: 450 },
  { id: 'eggDivine', kind: 'egg', egg: 'divine', name: '✨ Divine Dragon Egg', desc: 'Always ✨ Divine!', cost: 3000 },
  { id: 'charmFireworks', kind: 'charm', mut: 'fireworks', name: '🎇 Fireworks Charm', desc: 'Gives a pet the FIREWORKS mutation', cost: 120 },
  { id: 'charm2027', kind: 'charm', mut: 'y2027', name: '🎆 2027 Charm', desc: 'Gives a pet the 2027 mutation', cost: 220 },
  { id: 'charmDragon', kind: 'charm', mut: 'dragon', name: '🐉 Dragon Charm', desc: 'Gives a pet the DRAGON mutation', cost: 400 },
  { id: 'boostMoney', kind: 'boost', boost: 'money', x: 2, min: 10, name: '🧧 Lucky Money', desc: 'Pets make ×2 money for 10 minutes', cost: 80 },
  { id: 'boostLuck', kind: 'boost', boost: 'luck', x: 2, min: 10, name: '🍀 Egg Luck', desc: 'Rarer eggs on the clouds for 10 minutes', cost: 120 },
];
// 🍀 Egg Luck：Rare 或以上嘅機會 × luck；Divine 再 × divine（AA 用）
export const LUCK_FROM_RARITY = 2; // 由第幾級（0 = Common）開始乘

// ---------------- 📢 Admin Abuse（小朋友 2027-01-01：「admin abuse to ... the fly for eggs」）----------------
// 逢星期日（本地時間）第一次入遊戲就開始 30 分鐘劇本（每個存檔自己計時間，reload 照繼續）；劇本喺 adminAbuse.js
export const AA_LENGTH = 30 * 60;
export const AA_DAY = 0; // 0 = 星期日
export const AA_EXTRA_DAYS = []; // 其他日子都要開就寫 'YYYY-MM-DD'
