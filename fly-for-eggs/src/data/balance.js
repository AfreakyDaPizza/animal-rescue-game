// 🥚🪽 Fly for Eggs —— 所有數值（小朋友可以喺 GitHub 網頁改呢個檔）
// Fly for Eggs: ALL the numbers live here. Change a number, save, and the game uses it.
//
// 錢點計（小朋友：最後一個生態區最勁嘅寵物 = 1 decillion/s = 1e33/s）：
//   寵物 $/s = BIOMES[生態區].money × RARITIES[稀有度].money × 大細（SIZE_MIN–SIZE_MAX）
//   Biome 7 Mythic = 1e30 × 1000 = 1e33 = 1 Dc/s ✔
// 數字寫法：1e3 = 1,000（K）、1e6 = M、1e9 = B、1e12 = T、1e15 = Qa、1e18 = Qi、1e21 = Sx、1e24 = Sp、1e27 = Oc、1e30 = No、1e33 = Dc

// ---------------- 🥚 稀有度 Rarities ----------------
// money = 賺錢倍數；hatch = 孵幾多秒（地塊升級會快啲）；color = 顏色
export const RARITIES = [
  { id: 'Common', money: 1, hatch: 15, color: '#cfd8dc', egg: 0xf5f0e1, spots: 0xb0a48a },
  { id: 'Uncommon', money: 3, hatch: 30, color: '#66bb6a', egg: 0xc8e6c9, spots: 0x43a047 },
  { id: 'Rare', money: 9, hatch: 60, color: '#42a5f5', egg: 0xbbdefb, spots: 0x1e88e5 },
  { id: 'Epic', money: 30, hatch: 120, color: '#ce93d8', egg: 0xe1bee7, spots: 0x8e24aa },
  { id: 'Legendary', money: 120, hatch: 240, color: '#ffca28', egg: 0xfff3c4, spots: 0xffb300 },
  { id: 'Mythic', money: 1000, hatch: 420, color: '#ff4081', egg: 0xffd6e5, spots: 0xff1f6e },
];
export const rarityIndex = (id) => Math.max(0, RARITIES.findIndex((r) => r.id === id));
export const rarityOf = (id) => RARITIES[rarityIndex(id)];
export const SIZE_MIN = 0.85; // 寵物大細：細隻 ×0.85 錢
export const SIZE_MAX = 1.25; // 大隻 ×1.25 錢

// ---------------- ☁️ 生態區 Biomes（小朋友原稿：雲數、最高稀有度、最多幾多隻蛋、Boss）----------------
// money = 呢區寵物嘅基本 $/s；needJump = 開呢區要幾多 Jump Power；dropSpeed = Boss 追落嚟幾快（米/秒）
// open: false = 第 1 階段未做（閘鎖住）
export const BIOMES = [
  { id: 'forest', name: 'Forest', emoji: '🌳', clouds: 8, maxRarity: 'Epic', maxEggs: 5, boss: 'Tree Lion', money: 5, needJump: 0, dropSpeed: 25, open: true },
  { id: 'dunes', name: 'Dusty Dunes', emoji: '🏜️', clouds: 10, maxRarity: 'Legendary', maxEggs: 7, boss: 'Pyramid Pharaoh', money: 4e5, needJump: 250, dropSpeed: 30, open: false },
  { id: 'hollow', name: 'The Hollow', emoji: '🍄', clouds: 15, maxRarity: 'Legendary', maxEggs: 8, boss: 'Mushroom Warden', money: 3e10, needJump: 520, dropSpeed: 36, open: false },
  { id: 'abyss', name: 'Abyssal Heights', emoji: '🌊', clouds: 18, maxRarity: 'Legendary', maxEggs: 9, boss: 'Leviathan', money: 2e15, needJump: 850, dropSpeed: 42, open: false },
  { id: 'frosty', name: 'Frosty Peaks', emoji: '🏔️', clouds: 21, maxRarity: 'Mythic', maxEggs: 10, boss: 'Grand Yeti', money: 1.5e20, needJump: 1250, dropSpeed: 48, open: false },
  { id: 'molten', name: 'Molten Hell', emoji: '🌋', clouds: 21, maxRarity: 'Mythic', maxEggs: 11, boss: 'Lava Colossus', money: 1.2e25, needJump: 1700, dropSpeed: 54, open: false },
  { id: 'toxic', name: 'Toxic Wasteland', emoji: '☢️', clouds: 30, maxRarity: 'Mythic', maxEggs: 11, boss: 'Toxic Dragon', money: 1e30, needJump: 2300, dropSpeed: 60, open: false },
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
export const EGG_SPAWN_SECONDS = 6; // 每幾多秒出一隻新蛋（未夠 maxEggs 先出）
export const EGG_STAY_SECONDS = 150; // 蛋冇人拎，幾耐之後消失（再喺第度出）

// ---------------- 🦁 Boss（Tree Lion）----------------
export const BOSS_WAKE_SECONDS = 1.0; // 偷咗蛋之後，Boss 吼幾耐先追（俾你跳落去嘅時間）
export const BOSS_HIT_RANGE = 2.6; // 幾近當捉到
export const BOSS_STUN_SECONDS = 1.2; // 捉到你之後彈開，暈幾耐

// ---------------- 🏃 跳 Jumping ----------------
export const GRAVITY = 30; // 上升時嘅地心吸力
export const JUMP_BASE_HEIGHT = 2.4; // 冇 Jump Power 跳幾高（米）
export const JUMP_POWER_HEIGHT = 0.06; // 每 1 Jump Power 加幾高（米），再乘翼嘅倍數
export const FALL_SPEED = 20; // 冇重量跌落嚟最快幾快（米/秒）
export const AIR_JUMP_REFILL_SECONDS = 20; // 喺生態區，每 20 秒補返 1 次跳（小朋友原稿）
export const WALK_SPEED = 13; // 行路幾快
export const SLOW_WALK_SPEED = 6; // 🐢 Slow me down 掣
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
  { name: 'Iron', mult: 1.45, jumps: 11, maxPower: 550, train: 3, cost: 3e7, color: '#78909c' },
  { name: 'Gold', mult: 1.6, jumps: 12, maxPower: 850, train: 4, cost: 8e11, color: '#ffc107' },
  { name: 'Diamond', mult: 1.75, jumps: 13, maxPower: 1250, train: 5.5, cost: 5e16, color: '#80deea' },
  { name: 'Wildlife', mult: 1.9, jumps: 14, maxPower: 1700, train: 7, cost: 3e21, color: '#69f0ae' },
  { name: 'Molten', mult: 2.05, jumps: 16, maxPower: 2200, train: 9, cost: 2e26, color: '#ff6d00' },
  { name: 'Doom', mult: 2.25, jumps: 18, maxPower: 2800, train: 12, cost: 1.5e31, color: '#c6ff00' },
  { name: 'Arch-Platinum', mult: 2.5, jumps: 20, maxPower: 3500, train: 16, cost: 5e35, color: '#82b1ff' },
];

// ---------------- 🍔 重量 Weight（餐廳；名同 Animal Rescue 跑步機一樣，去到 Prehistoric Age）----------------
// fall = 跌落嚟快幾多倍（越重越快，避開 Boss）；名由 Animal Rescue src/hub.js 嘅 TIERS 抄（Lv1–16）
export const WEIGHT_NAMES = ['Basic', 'Starters', 'Iron Steel', 'Golden Steel', 'Neon', 'Frozen', 'Molten', 'Diamond', 'Sci-Fi', 'Hacker', 'Celebrity', 'Heavenly', 'Luminous', 'Mountain Magic', 'Astral', 'Prehistoric Age'];
export const WEIGHT_COSTS = [0, 250, 2000, 30e3, 8e6, 1.5e8, 5e11, 1e13, 4e16, 8e17, 3e21, 6e22, 2e26, 4e27, 1.5e31, 1e32];
export const WEIGHT_FALL_STEP = 0.15; // 每級跌快 15%
export const WEIGHT_KG_START = 40; // 顯示用：Lv1 幾多 kg
export const WEIGHTS = WEIGHT_NAMES.map((name, i) => ({ name, fall: 1 + i * WEIGHT_FALL_STEP, cost: WEIGHT_COSTS[i], kg: Math.round(WEIGHT_KG_START * (1 + i * 0.35)) }));
export const fallSpeedOf = (weightLevel) => FALL_SPEED * WEIGHTS[Math.max(0, Math.min(WEIGHTS.length - 1, weightLevel - 1))].fall;
// Boss 推介重量 = 跌得快過 Boss 嘅最低一級
export const recommendedWeight = (dropSpeed) => {
  const i = WEIGHTS.findIndex((w) => FALL_SPEED * w.fall > dropSpeed);
  return i < 0 ? WEIGHTS.length : i + 1;
};

// ---------------- 🟫 地塊 Plot（Lv1–10，同翼一樣嘅材料名）----------------
// slots = 放幾多隻蛋／寵物；hatch = 孵蛋時間倍數（細 = 快）
export const PLOTS = [
  { name: 'Wood', slots: 3, hatch: 1, cost: 0 },
  { name: 'Stone', slots: 4, hatch: 0.9, cost: 800 },
  { name: 'Steel', slots: 5, hatch: 0.8, cost: 12e3 },
  { name: 'Iron', slots: 6, hatch: 0.7, cost: 5e6 },
  { name: 'Gold', slots: 7, hatch: 0.62, cost: 2e11 },
  { name: 'Diamond', slots: 8, hatch: 0.55, cost: 1e16 },
  { name: 'Wildlife', slots: 9, hatch: 0.48, cost: 8e20 },
  { name: 'Molten', slots: 10, hatch: 0.42, cost: 6e25 },
  { name: 'Doom', slots: 11, hatch: 0.36, cost: 4e30 },
  { name: 'Arch-Platinum', slots: 12, hatch: 0.3, cost: 2e34 },
];

// ---------------- 💰 其他 ----------------
export const SELL_SECONDS = 30; // 賣寵物 = 佢 30 秒賺嘅錢
export const START_MONEY = 0;
// 👕 Skin Shop：Animal Rescue 護林員皮膚，價錢 = SKIN_BASE_COST × SKIN_COST_STEP^(第幾款)
export const SKIN_BASE_COST = 2000;
export const SKIN_COST_STEP = 4;
export const SKIN_IDS = ['ninja', 'panda', 'astronaut', 'knight', 'golden', 'rainbow', 'pirate', 'wizard', 'cyber', 'dragon', 'king', 'ice', 'lava', 'galaxy'];
