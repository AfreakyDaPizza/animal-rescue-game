// 📢 ADMIN ABUSE（Issue #31，小朋友 2026-12-02）
// 逢星期日（本地時間）第一次入遊戲（冇短片播緊、得閒）就開始一場 30 分鐘、預先錄好嘅 Admin Abuse：
//   Afreaky 講嘢（喺日夜時間下面，有聲）、開活動／Boost（全部疊埋）、出指定動物（細細行字話你知喺邊）
// 冇伺服器：每個存檔（帳號）自己計時間 —— state.aa = { key: 嗰日, start: 開始時間（毫秒）}
//   中途 reload：照計返由 start 起過咗幾耐，繼續玩；完咗再 reload 都唔會再嚟（同一日、同一個存檔）
//   換另一個帳號：自己一份，照玩到（小朋友：「SEPERATE ACCOUNTS WORK」）
// 控制面板 🎉 Events →「📢 Admin Abuse」：即刻開始（測試／Dec 15 嗰場）、跳前 1 分鐘、停、重設
//
// 每場 Admin Abuse 有自己嘅劇本（小朋友：「EACH AA THERES A SCRIPT AND FUN EVENTS」）→ AA_SCRIPTS（日期 → 劇本）
//   嗰個星期日有自己嘅劇本就用嗰份；冇就用最近嗰份（之前嘅）
// 劇本：at = 開始後幾多秒
//   say：Afreaky 講嘢（dur 秒）
//   boost：{ kind, x } 由 at 開始 dur 秒（'rest' = 去到完場）；kind 見 aaBoost.js（同種嘅會相乘）
//   spawn：出動物 { name, biome（地圖號碼）, size, muts, count, needSpeed }
//   act：其他活動（parade／train／eclipse／cosmic／blossom／boss…），main.js 俾 handlers；未有 handler 嘅就跳過
// 測試：game.aa.start()、game.aa.skip(秒)、game.aa.stop()、game.aa.reset()、game.aa.status()、game.aa.hold(true/false)
// ⏸️ state.aa.holdAt：劇情（aaStory.js）做緊 → 個鐘停（elapsed 唔郁、加成照開），release 之後 start 向後推返停咗嘅時間

import { state, save } from './state.js';
import { aaMult } from './aaBoost.js';

export const AA_LENGTH = 30 * 60; // 30 分鐘
export const AA_EXTRA_DAYS = ['2027-01-01']; /* 🎆 extra Admin Abuse days (not Sunday): New Year */
export const AA_DAY = 0; // 0 = 星期日（小朋友：「EVERY SUNDAY」）
const REST = 'rest';
const AF = 'Afreaky';

// 地圖號碼（data/biomeList.js）
const FOREST = 0, OCEAN = 1, BIRD = 2, ARCTIC = 3, SMUGGLERS = 4, MOUNTAIN = 5, KINGDOM = 6, TUNDRA = 7, GODFALL = 8, STARFALL = 9;

// 🎄 2026-12-06（星期日）：第一場 Admin Abuse（Issue #31）
const AA_DEC_6 = [
  // 2026-12-05 Issue #33（小朋友：「it just spawns everything one by one… the rest of the admin abuse is broken」）
  // → 重新排時間：動物分開出（好似真人 admin 一隻隻 spawn）、成 30 分鐘都有嘢發生；次序同 Issue #31 劇本一樣
  { at: 0, say: 'Welcome to our first ADMIN ABUSE!!!', dur: 4 },
  { at: 5, say: "Let's get started with some animal luck and some events.", dur: 4 },
  { at: 10, boost: { kind: 'luck', x: 2 }, dur: 120 },
  { at: 10, act: 'parade', dur: 300, label: '🎅 Santa Parade' },
  { at: 10, boost: { kind: 'machine', x: 3 }, dur: 80 },
  { at: 10, boost: { kind: 'size', x: 2 }, dur: 120 },
  { at: 11, say: 'There you go!', dur: 3 },
  { at: 18, say: 'Hmm what should I spawn?', dur: 4 },
  { at: 25, spawn: { name: 'Royal Skywhale', biome: KINGDOM } },
  { at: 45, spawn: { name: 'Octophant', biome: KINGDOM } },
  { at: 60, spawn: { name: 'Octophant', biome: KINGDOM } },
  { at: 80, spawn: { name: 'Okapi', biome: FOREST, size: 3 } },
  { at: 84, say: "Lol it's so BIG, hmm lemme give you some speed boost and some MORE SPAWNS!", dur: 5 },
  { at: 90, boost: { kind: 'machine', x: 10 }, dur: 300 }, // 3x 停 → 10x 5 分鐘
  { at: 130, boost: { kind: 'treadmill', x: 3 }, dur: 600 }, // 2x 運氣完咗之後
  { at: 130, boost: { kind: 'speed', x: 1.5 }, dur: 600 }, // 2x 巨型完咗之後
  { at: 130, boost: { kind: 'luck', x: 5 }, dur: 300 },
  { at: 160, spawn: { name: 'Sumatran Tiger', biome: SMUGGLERS, muts: ['spectral', 'phantom', 'present'] } },
  { at: 200, spawn: { name: "Spix's Macaw", biome: BIRD, size: 3 } },
  { at: 240, spawn: { name: 'BloodBloom', biome: FOREST } },
  { at: 241, say: 'WOAH! Get THAT BLOODBLOOM', dur: 4 },
  { at: 250, boost: { kind: 'size', x: 3 }, dur: 180 }, // 2 分鐘之後 3x 巨型
  // 📣 Issue #33 小朋友：「make the admin abuse explain the new stuff aswell」
  { at: 300, say: 'Have you seen the new CHRISTMAS SQUARE? Walk through the big gate on the east side of the Hub!', dur: 6 },
  { at: 312, say: 'Try the SANTA RNG machine there - press E to roll, press I for the chances and upgrades!', dur: 6 },
  { at: 336, say: "There's a HUGE MINI GAME ARENA in the Hub too - 4 games, a new one every 30 minutes!", dur: 6 },
  { at: 348, say: 'Win 1st place for a tiny 0.1% chance at a SECRET mini game pet 👀', dur: 5 },
  { at: 375, say: 'In the Winter Tundra, talk to ICROHE the ice traveller... he knows a secret about the waterfall 🤫', dur: 6 },
  { at: 388, say: 'Free the YETI and a new Legendary animal, the HUMPYETI, will appear!', dur: 6 },
  // 🚂 Holly Train（430 秒）：Issue #33 小朋友話拆咗個火車小遊戲 → 刪咗
  { at: 430, act: 'cosmic', dur: 300, label: '🌌 Cosmic Weather' },
  { at: 431, say: 'Yoooo NEW WEATHER!!!', dur: 4 },
  { at: 730, act: 'blossom', dur: 300, label: '🌸 Blossom Weather' },
  { at: 731, say: 'Run over the Sakura trees TO GET A ROYAL CHEST!', dur: 5 },
  { at: 770, spawn: { name: 'Glaciernorath', biome: FOREST, size: 3, muts: ['astral', 'spectral', 'frozen', 'cosmic'], needSpeed: 100e9 } },
  { at: 771, say: "HAHA it's a troll... Chill OUT dude!", dur: 5 },
  { at: 777, say: "You'll need 100B speed to get that.", dur: 4 },
  { at: 782, say: 'After this there will be a new event for 10 minutes!', dur: 5 },
  { at: 790, act: 'boss', dur: 600, label: '☃️ Evil Snowman' },
  { at: 1392, say: 'Phew that was close!', dur: 4 },
  { at: 1397, say: "If you didn't defeat it in time, you won't get the pet 😢 ...", dur: 4 },
  { at: 1405, act: 'cosmic', dur: REST, label: '🌌 Cosmic Weather' },
  { at: 1405, boost: { kind: 'treadmill', x: 5 }, dur: REST },
  { at: 1405, boost: { kind: 'table', x: 5 }, dur: REST },
  { at: 1405, act: 'parade', dur: 300, label: '🎅 Santa Parade' },
  { at: 1420, spawn: { name: 'Cheetah', biome: BIRD, size: 3, limited: true } },
  { at: 1421, say: 'GO GET THAT LIMITED!!!', dur: 4 },
  { at: 1440, act: 'eclipse', dur: REST, label: '🌑 Eclipse' },
  { at: 1441, act: 'blossom', dur: REST, label: '🌸 Blossom Weather' },
  { at: 1441, boost: { kind: 'luck', x: 6 }, dur: REST },
  { at: 1441, boost: { kind: 'machine', x: 100 }, dur: REST },
  { at: 1470, act: 'present', label: '🎁 Giant Present' },
  { at: 1471, say: 'GUYS get that present.. Anyways let me give you a surprise...', dur: 5 },
  { at: 1480, act: 'superSanta', dur: 300, label: '🌸 Super Santa' },
  { at: 1510, spawn: { name: 'Christmas Bros', biome: SMUGGLERS } },
  { at: 1525, say: 'Oh and the SEASON PASS board is right next to Santa at the start of the Christmas Square!', dur: 5 },
  { at: 1570, say: "Well AA's almost ending.. check the Christmas event area to see what I added!!!", dur: 5 },
  { at: 1620, say: 'Well guys enjoy the last bit of the event BYE!', dur: 5 },
  { at: 1620, boost: { kind: 'money', x: 5 }, dur: REST },
  { at: 1650, say: 'Oh yeah btw the ranger gym is closed for another thing coming soon', dur: 4 },
  { at: 1680, spawn: { name: 'Kitsune Of Runes', biome: FOREST } },
  { at: 1700, act: 'tameShards', count: 5, label: '🤠 Tame Shards' },
  { at: 1720, act: 'goldPresents', count: 10, label: '🎁 Gold Presents' },
  { at: 1740, spawn: { name: 'Blue Whale', biome: OCEAN, size: 0.3, count: 10 } },
  { at: 1762, say: "Wait... what's that noise?! Something is happening in a secret lab... 😨", dur: 5 },
  { at: 1770, act: 'krampus', label: '🎬 A secret cutscene' }, // 😈 Issue #33：科學家整咗 Krampus
];
// ⭐ 2026-12-13（星期日）：第二場 Admin Abuse（Issue #38，小朋友 2026-12-11）—— 有劇情！
// ⭐ Starfall Heights（成個天變星空 + 🌟 STARFALL 變異）→ 中段 📳 成個地圖震、崩塌（act 'collapse' → aaStory.js）
// → 🧪 實驗室任務（Gunner、☢️ 碎片、🥷 秘密 Ranger、🪪 Keycard、😈 Krampus）→ 🎬 Snowy Village → 地圖修好 → Hub 西牆預告（Godfall／Starfall 2027-01-03 先開，小朋友 2026-12-12）
// → ⛰️ Titan Peaks（act 'titanPeaks'，titanEvent.js）→ 尾段
// ⏸️ 劇情做緊嗰陣 Admin Abuse 個鐘停（aa.hold）：玩幾耐都得，做完先繼續數
const AA_DEC_13 = [
  { at: 0, say: 'Welcome to ADMIN ABUSE number 2!!!', dur: 4 },
  { at: 5, say: "Today is a BIG one... I've got a STORY for you guys 👀", dur: 5 },
  { at: 12, boost: { kind: 'luck', x: 3 }, dur: 180 },
  { at: 12, boost: { kind: 'size', x: 2 }, dur: 150 },
  { at: 12, boost: { kind: 'machine', x: 5 }, dur: 150 },
  { at: 13, say: 'Here, have some luck, giant pets and Happy Machine boosts!', dur: 4 },
  { at: 25, spawn: { name: 'Celestial Sunlion', biome: KINGDOM } }, // Issue #39（小朋友：「don't make afreaky spawn the same stuff again and again」）：同 12-06 嗰場唔同嘅動物
  { at: 42, spawn: { name: 'Red Panda', biome: FOREST, size: 3 } },
  { at: 55, say: 'Now look UP at the sky... 🌌', dur: 4 },
  { at: 60, act: 'starfall', dur: 600, label: '⭐ Starfall Heights' },
  { at: 61, say: 'STARFALL HEIGHTS!!! The WHOLE SKY is full of stars! ⭐', dur: 5 },
  { at: 68, say: 'Wild animals can spawn with the new 🌟 STARFALL mutation - x7 money!', dur: 6 },
  { at: 80, boost: { kind: 'luck', x: 5 }, dur: 300 },
  { at: 110, spawn: { name: 'Snow Leopard', biome: MOUNTAIN, muts: ['starfall'] } },
  { at: 111, say: 'A STARFALL Snow Leopard on the mountain! GO GO GO!', dur: 4 },
  // ❄️ Issue #39 小朋友：「icky forge is mention3d and shown cutscene」→ 導賞短片（aaForgeTour.js；播緊個鐘停住）
  { at: 148, say: 'Have you been inside the new ICE FORGE yet? The old Ranger Gym spot! 🔮', dur: 2 },
  { at: 150, act: 'forgeTour', label: '❄️ Ice Forge tour' },
  { at: 152, say: 'Forge runes with the RUNE GIANT and collect MINI RUNE GOLEMS - they follow you and give boosts!', dur: 6 },
  { at: 180, boost: { kind: 'treadmill', x: 3 }, dur: 600 },
  { at: 180, boost: { kind: 'table', x: 3 }, dur: 600 },
  { at: 200, spawn: { name: 'Philippine Eagle', biome: BIRD, size: 2, muts: ['starfall'] } },
  { at: 240, say: "KRAMPUS' DIMENSION is open too - the portal on the south road of the Hub! 😈", dur: 6 },
  { at: 252, say: 'Dive with Rud, hunt bunkers with Gunner and fight bosses in THE WILDERNESS!', dur: 6 },
  { at: 300, act: 'blossom', dur: 180, label: '🌸 Blossom Weather' },
  { at: 301, say: 'Blossom trees in the Hub! Run into them for ROYAL CHESTS 👑', dur: 5 },
  { at: 330, spawn: { name: 'Narwhal', biome: ARCTIC, size: 2, muts: ['starfall'] } },
  { at: 360, say: 'The 🌌 RUNE SKY comes every hour at :50 - grab the falling runes!', dur: 5 },
  { at: 420, boost: { kind: 'money', x: 3 }, dur: 300 },
  { at: 450, spawn: { name: 'Gem Dragon', biome: KINGDOM, size: 3, muts: ['starfall'] } },
  { at: 451, say: 'A GIANT STARFALL Gem Dragon?! 😱', dur: 4 },
  { at: 480, spawn: { name: 'Whale Shark', biome: OCEAN, size: 0.3, count: 5 } },
  { at: 520, spawn: { name: 'Frostwing Owl', biome: TUNDRA, muts: ['starfall'] } },
  { at: 540, say: 'Hmm... do you guys feel that? 🤔', dur: 4 },
  { at: 600, say: 'The ground is... SHAKING?! Something is wrong with my admin powers!', dur: 5 },
  { at: 630, act: 'tremor', label: '📳 Earthquake' },
  { at: 690, act: 'collapse', label: '💥 The map is collapsing!' }, // 📖 aaStory.js：崩塌 → 實驗室任務 → 短片（個鐘停住）
  // ---- 劇情完：地圖修好，繼續 ----
  { at: 696, say: 'PHEW!!! You beat KRAMPUS and I fixed the map! Thank you, rangers! 🙏', dur: 6 },
  { at: 704, say: "And that noise behind the west wall... you'll find out on SUNDAY, JANUARY 3rd! 👀", dur: 6 },
  { at: 712, boost: { kind: 'luck', x: 10 }, dur: 300 },
  { at: 712, boost: { kind: 'money', x: 5 }, dur: 300 },
  { at: 712, act: 'starfall', dur: 300, label: '⭐ Starfall Heights' },
  { at: 713, say: 'A reward for saving the map: 10x LUCK, 5x MONEY and the STARFALL sky again!', dur: 6 },
  { at: 740, spawn: { name: 'Glacier Emperor', biome: TUNDRA, size: 2, muts: ['starfall'], needSpeed: 1e9 } },
  { at: 741, say: 'A GIANT STARFALL GLACIER EMPEROR in the Winter Tundra! You need 1B speed for that one 😎', dur: 5 },
  { at: 800, say: "Wait... I'm getting a WARNING from the mountains... ⛰️", dur: 5 },
  { at: 808, say: 'A NEW EVENT: TITAN PEAKS! Go to the MINING MOUNTAIN and break the rocks!', dur: 6 },
  { at: 820, act: 'titanPeaks', dur: 600, label: '🏔️ Titan Peaks' },
  { at: 1430, say: 'Did you get the MOUNTAIN TITAN?! 🏔️', dur: 4 },
  { at: 1440, boost: { kind: 'luck', x: 6 }, dur: REST },
  { at: 1440, boost: { kind: 'machine', x: 50 }, dur: REST },
  { at: 1440, boost: { kind: 'treadmill', x: 5 }, dur: REST },
  { at: 1440, boost: { kind: 'table', x: 5 }, dur: REST },
  { at: 1441, act: 'starfall', dur: REST, label: '⭐ Starfall Heights' },
  { at: 1442, say: 'Starfall Heights until the END! Get those STARFALL pets!', dur: 5 },
  { at: 1470, act: 'goldPresents', count: 10, label: '🎁 Gold Presents' },
  { at: 1471, say: '10 GOLDEN PRESENTS in the Hub - go find them! 🎁', dur: 5 },
  { at: 1500, spawn: { name: 'Amur Leopard', biome: SMUGGLERS, size: 3, limited: true } },
  { at: 1501, say: 'GO GET THAT LIMITED!!!', dur: 4 },
  { at: 1560, act: 'present', label: '🎁 Giant Present', money: 1e9, rewards: [{ gear: 'runeChest', n: 1 }, { gear: 'royalChest', n: 2 }, { gear: 'shard_starfall', n: 1 }, { canes: 1000 }], text: '+$1B, a 🧰 Rune Chest, 2 👑 Royal Chests, a 🌟 Starfall Shard and 1,000 🍭' }, // Issue #39：「Giant presents change rewards」
  { at: 1561, say: 'And one GIANT PRESENT in the middle of the Hub 👀', dur: 5 },
  { at: 1620, boost: { kind: 'money', x: 5 }, dur: REST },
  { at: 1621, say: "AA's almost over... thanks for saving the map today, rangers!", dur: 5 },
  { at: 1530, spawn: { name: 'Dreadscale', biome: KINGDOM, size: 2, muts: ['starfall'] } },
  { at: 1680, spawn: { name: 'Snowy Wyvern', biome: TUNDRA, muts: ['starfall'] } },
  { at: 1740, say: 'Krampus said he will come back... stay ready! See you next Sunday! BYE! 👋', dur: 6 },
];
// 🐉 2026-12-20（星期日）：第三場 Admin Abuse（Issue #41，小朋友 2026-12-20：「ok make up the admin abuse」+「krampus is now a robot helping the frost dragon and theres a story mode in the AA」）
// 主題：🎄 Dragon update（Frostway 4 個聖誕生態區、🐉 Glacius、🛒 Village Trade、⛏️ Rimehollow Mine）
// → 中段 🤖 Robot Krampus 故事（act 'robotKrampus' → aaStory2.js；個鐘停住等你做完）→ ☃️ Evil Snowman → 尾段
const TOYWORKS = 10, GUMDROP = 11, HEARTHGLOW = 12, FROSTSPIRE = 13; // data/xmasBiomes.js 嘅地圖號碼
const AA_DEC_20 = [
  { at: 0, say: 'Welcome to ADMIN ABUSE number 3!!! 🎄🐉', dur: 4 },
  { at: 5, say: "The DRAGON UPDATE is here... and I've got ANOTHER story for you later 👀", dur: 5 },
  { at: 12, boost: { kind: 'luck', x: 3 }, dur: 180 },
  { at: 12, boost: { kind: 'money', x: 2 }, dur: 180 },
  { at: 12, boost: { kind: 'size', x: 2 }, dur: 150 },
  { at: 13, say: 'Here you go: LUCK, MONEY and GIANT pets to start!', dur: 4 },
  { at: 25, spawn: { name: 'Gearmane Lion', biome: TOYWORKS, muts: ['snowglobe'] } },
  { at: 42, spawn: { name: 'Glacial Unicorn', biome: FROSTSPIRE, size: 2 } },
  { at: 55, say: 'Have you been to the new FROSTWAY yet? FOUR new Christmas biomes! ❄️', dur: 5 },
  { at: 63, say: 'Clockwork Toyworks, Gumdrop Grove, Hearthglow Hamlet and the FROSTSPIRE CITADEL 🏰', dur: 6 },
  { at: 75, act: 'parade', dur: 300, label: '🎅 Santa Parade' },
  { at: 90, boost: { kind: 'machine', x: 5 }, dur: 300 },
  { at: 110, spawn: { name: 'Toffee Phoenix', biome: GUMDROP, muts: ['snowglobe'] } },
  { at: 111, say: 'A SNOWGLOBE Toffee Phoenix in Gumdrop Grove! GO GO GO! 🍭', dur: 5 },
  { at: 140, say: 'Deep in the Citadel lives GLACIUS the Frost Dragon... Krampus put a curse on him 🐉', dur: 6 },
  { at: 150, act: 'cosmic', dur: 240, label: '🌌 Cosmic Weather' },
  { at: 151, say: 'COSMIC WEATHER! Wild animals can be 🌌 COSMIC now!', dur: 5 },
  { at: 180, boost: { kind: 'treadmill', x: 3 }, dur: 600 },
  { at: 180, boost: { kind: 'table', x: 3 }, dur: 600 },
  { at: 200, spawn: { name: 'Hearthfire Griffin', biome: HEARTHGLOW, size: 2 } },
  { at: 240, say: "Krampus' Dimension has a VILLAGE TRADE now! 🛒 A caravan visits the Snowy Village every hour at :05!", dur: 7 },
  { at: 252, say: 'Trade your Cores, Chips and Candy Canes for rare stuff before it leaves at :20!', dur: 6 },
  { at: 300, act: 'goldPresents', count: 10, label: '🎁 Gold Presents' },
  { at: 301, say: '10 GOLDEN PRESENTS in the Hub - go find them! 🎁', dur: 5 },
  { at: 330, spawn: { name: 'Rimecrown Drake', biome: FROSTSPIRE, muts: ['snowglobe'] } },
  { at: 331, say: 'A SNOWGLOBE RIMECROWN DRAKE?! Careful, Glacius guards that biome 😱', dur: 5 },
  { at: 360, say: 'In the RIMEHOLLOW MINE you can BONK hexed monsters for 🔔 Hex and open FROSTWAY CRATES!', dur: 6 },
  { at: 368, say: 'Collect 500,000 Hex for the SOLSTICE LEVIATHAN 🌟', dur: 5 },
  { at: 400, boost: { kind: 'luck', x: 5 }, dur: 200 },
  { at: 420, spawn: { name: 'Aurora Sabertooth', biome: FROSTSPIRE, size: 3 } },
  { at: 470, say: 'Hmm... my admin radar is beeping... 📡', dur: 4 },
  { at: 490, say: 'Something made of METAL is flying towards the Hub... 🤖', dur: 5 },
  { at: 520, say: 'Is that... a ROBOT?! With HORNS?! 😨', dur: 4 },
  { at: 540, act: 'robotKrampus', label: '🤖 Robot Krampus story!' }, // 📖 aaStory2.js：短片 → 傳送門 → 打 Robot Krampus → Glacius 加入 → 救返 Glacius → 尾段片（個鐘停住）
  // ---- 劇情完 ----
  { at: 546, say: "WE DID IT!!! Krampus' robot is SCRAP METAL and GLACIUS is FREE! 💙", dur: 6 },
  { at: 554, boost: { kind: 'luck', x: 10 }, dur: 300 },
  { at: 554, boost: { kind: 'money', x: 5 }, dur: 300 },
  { at: 555, act: 'blossom', dur: 240, label: '🌸 Blossom Weather' },
  { at: 556, say: 'A reward for saving Glacius: 10x LUCK, 5x MONEY and BLOSSOM trees with Royal Chests! 👑', dur: 6 },
  { at: 600, spawn: { name: 'Rock Candy Stag', biome: GUMDROP, size: 3, muts: ['snowglobe'] } },
  { at: 640, say: 'Next up... someone is BACK from the snow arena... ☃️', dur: 5 },
  { at: 650, say: 'The EVIL SNOWMAN! 10 minutes - team up and beat him for the GOOD SNOWMAN!', dur: 6 },
  { at: 660, act: 'boss', dur: 600, label: '☃️ Evil Snowman' },
  { at: 1265, say: 'Phew, that snowman is TOUGH! 😅', dur: 4 },
  { at: 1280, act: 'eclipse', dur: REST, label: '🌑 Eclipse' },
  { at: 1290, boost: { kind: 'luck', x: 6 }, dur: REST },
  { at: 1290, boost: { kind: 'machine', x: 50 }, dur: REST },
  { at: 1290, boost: { kind: 'treadmill', x: 5 }, dur: REST },
  { at: 1290, boost: { kind: 'table', x: 5 }, dur: REST },
  { at: 1291, say: 'BOOSTS UNTIL THE END! 6x Luck, 50x Machine, 5x Treadmill and Table!', dur: 5 },
  { at: 1300, act: 'superSanta', dur: 300, label: '🌸 Super Santa' },
  { at: 1360, spawn: { name: 'Rocking Stallion', biome: TOYWORKS, size: 2, muts: ['snowglobe'] } },
  { at: 1420, spawn: { name: 'Snowshoe Lynx', biome: HEARTHGLOW, size: 3, limited: true } },
  { at: 1421, say: 'GO GET THAT LIMITED!!!', dur: 4 },
  { at: 1500, act: 'present', label: '🎁 Giant Present', money: 2e9, rewards: [{ gear: 'shard_snowglobe', n: 1 }, { gear: 'royalChest', n: 2 }, { gear: 'runeChest', n: 1 }, { canes: 1500 }], text: '+$2B, a 🌨️ Snowglobe Shard, 2 👑 Royal Chests, a 🧰 Rune Chest and 1,500 🍭' },
  { at: 1501, say: 'One GIANT PRESENT in the middle of the Hub 👀', dur: 5 },
  { at: 1560, boost: { kind: 'money', x: 5 }, dur: REST },
  { at: 1561, say: "AA's almost over... thanks for saving Glacius today, rangers! 🐉💙", dur: 5 },
  { at: 1620, spawn: { name: 'Fireside Fox', biome: HEARTHGLOW, size: 3, muts: ['snowglobe', 'frozen'] } },
  { at: 1680, act: 'tameShards', count: 5, label: '🤠 Tame Shards' },
  { at: 1740, say: "Krampus' robot is broken... but where did KRAMPUS go? 🤔 See you next Sunday! BYE! 👋", dur: 6 },
];
// 🎆 2027-01-01 New Year Admin Abuse (Issue #41 kid 2026-12-31: "once it hits 0 new admin abuse and the christmas stuff are all GONE")
const AA_JAN_1 = [
  { at: 0, say: '🎆 HAPPY NEW YEAR 2027!!! 🎆 Welcome to the NEW YEAR ADMIN ABUSE!', dur: 5 },
  { at: 6, say: 'Christmas is over... the snow is gone... time for a BRAND NEW YEAR! 🥳', dur: 5 },
  { at: 12, boost: { kind: 'luck', x: 5 }, dur: 240 },
  { at: 12, boost: { kind: 'money', x: 3 }, dur: 240 },
  { at: 12, boost: { kind: 'size', x: 2 }, dur: 200 },
  { at: 13, say: 'New Year gifts: 5x LUCK, 3x MONEY and GIANT pets! 🎁', dur: 5 },
  { at: 60, act: 'cosmic', dur: 300, label: '🌌 Cosmic Weather' },
  { at: 61, say: 'COSMIC WEATHER! Wild animals can be 🌌 COSMIC! Go rescue them!', dur: 5 },
  { at: 120, boost: { kind: 'machine', x: 10 }, dur: 300 },
  { at: 121, say: '10x HAPPY MACHINE! Collect your pets fast! ⚙️', dur: 4 },
  { at: 300, act: 'goldPresents', count: 12, label: '🎁 Gold Presents' },
  { at: 301, say: '12 GOLDEN PRESENTS in the Hub - one for every month of 2027! 🎁', dur: 6 },
  { at: 420, boost: { kind: 'treadmill', x: 4 }, dur: 600 },
  { at: 420, boost: { kind: 'table', x: 4 }, dur: 600 },
  { at: 421, say: '4x TREADMILL and STUDY TABLE! New year, new muscles + brains 💪🧠', dur: 5 },
  { at: 600, act: 'blossom', dur: 300, label: '🌸 Blossom Weather' },
  { at: 601, say: 'BLOSSOM WEATHER - spring came early this year! 🌸', dur: 5 },
  { at: 780, boost: { kind: 'luck', x: 10 }, dur: 200 },
  { at: 781, say: '10x LUCK for 200 seconds!!! GO GO GO! 🍀', dur: 5 },
  { at: 1000, say: 'Psst... something BIG is coming on JANUARY 3rd... 👀⚔️🌠', dur: 6 },
  { at: 1200, act: 'eclipse', dur: REST, label: '🌑 Eclipse' },
  { at: 1210, boost: { kind: 'luck', x: 6 }, dur: REST },
  { at: 1210, boost: { kind: 'money', x: 5 }, dur: REST },
  { at: 1210, boost: { kind: 'machine', x: 30 }, dur: REST },
  { at: 1211, say: 'BOOSTS UNTIL THE END: 6x Luck, 5x Money, 30x Machine! 🎆', dur: 5 },
  { at: 1500, act: 'present', label: '🎁 Giant New Year Present', money: 2e9, rewards: [{ gear: 'royalChest', n: 2 }, { gear: 'runeChest', n: 1 }], text: '+$2B, 2 👑 Royal Chests and a 🧰 Rune Chest' },
  { at: 1501, say: 'One GIANT NEW YEAR PRESENT in the middle of the Hub! 🎆', dur: 5 },
  { at: 1740, say: 'Thanks for an AMAZING 2026, rangers! See you on Sunday! HAPPY NEW YEAR! 👋🎆', dur: 6 },
];
// 🎆 2027-01-03（星期日）New Year Admin Abuse（Issue #41）：⚔️ Godfall + 🌠 Starfall 今日開（CELESTIAL_OPEN_DATE）、
//   🧙 Wishing Master、🎆 New Year Sky（act 'newYearSky'：野生動物有機會係 🎆 2027／🎇 FIREWORKS／🐉 DRAGON）、
//   📜 Resolution FRENZY（act 'resolutionFrenzy'：即刻開 Resolution List 活動，每張卷軸當 2 張）
const NY3 = ['y2027', 'fireworks', 'dragon'];
const AA_JAN_3 = [
  { at: 0, say: '🎆 HAPPY NEW YEAR, rangers! Welcome to the first Sunday ADMIN ABUSE of 2027! 🐉', dur: 5 },
  { at: 6, say: 'TODAY IS THE DAY... ⚔️ GODFALL and 🌠 STARFALL are OPEN! Go to the END of the ❄️ WINTER TUNDRA and through the 🌠 STAR GATE! 🌗', dur: 7 },
  { at: 14, boost: { kind: 'luck', x: 5 }, dur: 300 },
  { at: 14, boost: { kind: 'money', x: 3 }, dur: 300 },
  { at: 15, say: 'Opening party gifts: 5x LUCK and 3x MONEY! 🎁', dur: 5 },
  { at: 40, act: 'newYearSky', dur: 360, label: '🎆 New Year Sky' },
  { at: 41, say: 'NEW YEAR SKY! 🎆 Wild animals can be 🎆 2027, 🎇 FIREWORKS or even 🐉 DRAGON!', dur: 6 },
  { at: 70, spawn: { name: 'Celestial Sunlion', biome: GODFALL, size: 2, muts: ['y2027'] } },
  { at: 71, say: 'A 2027 CELESTIAL SUNLION in GODFALL! Who gets it first? 🦁', dur: 5 },
  { at: 130, spawn: { name: 'Glacier Emperor', biome: STARFALL, size: 2, muts: ['fireworks'] } },
  { at: 131, say: 'And a FIREWORKS GLACIER EMPEROR in STARFALL! 🎇', dur: 5 },
  { at: 200, say: 'Have you met the 🧙 WISHING MASTER in the Dragon Plaza (east side of the Hub)? He LOVES resolution lists! 📜', dur: 6 },
  { at: 210, act: 'resolutionFrenzy', dur: 300, label: '📜 Resolution FRENZY' },
  { at: 211, say: 'RESOLUTION FRENZY! 📜 Ride a dragon - every list counts DOUBLE for 5 minutes!', dur: 6 },
  { at: 218, say: 'Press E next to the Wishing Master to fly! Be quick, he wants different lists every time! 🐲', dur: 6 },
  { at: 300, boost: { kind: 'size', x: 2 }, dur: 200 },
  { at: 301, say: 'GIANT pets for a bit! 🐘', dur: 4 },
  { at: 360, spawn: { name: 'Octophant', biome: GODFALL, muts: NY3, count: 2 } },
  { at: 361, say: 'TWO OCTOPHANTS with ALL THREE new mutations?! 🎆🎇🐉', dur: 5 },
  { at: 450, boost: { kind: 'machine', x: 20 }, dur: 300 },
  { at: 451, say: '20x HAPPY MACHINE! 🐣', dur: 4 },
  { at: 540, act: 'goldPresents', count: 12, label: '🎁 Gold Presents' },
  { at: 541, say: '12 GOLDEN PRESENTS in the Hub! 🎁', dur: 5 },
  { at: 620, spawn: { name: 'Glaciernorath', biome: STARFALL, size: 2, muts: ['dragon'], needSpeed: 1e9 } },
  { at: 621, say: 'A DRAGON GLACIERNORATH in STARFALL... an ETERNAL! 😱', dur: 5 },
  { at: 700, act: 'starfall', dur: 240, label: '⭐ Starfall Heights' },
  { at: 701, say: 'STARFALL HEIGHTS weather - to celebrate the Starfall biome! 🌟', dur: 5 },
  { at: 800, act: 'titanPeaks', dur: 600, label: '🏔️ Titan Peaks' },
  { at: 801, say: 'The ground is shaking in GODFALL... TITAN PEAKS! Smash the rocks! 🗿', dur: 6 },
  { at: 1000, act: 'newYearSky', dur: 400, label: '🎆 New Year Sky' },
  { at: 1001, say: 'More NEW YEAR FIREWORKS! 🎆', dur: 4 },
  { at: 1100, act: 'resolutionFrenzy', dur: 300, label: '📜 Resolution FRENZY' },
  { at: 1101, say: 'RESOLUTION FRENZY again! Make a resolution: collect ALL the lists! 📜📜', dur: 6 },
  { at: 1250, act: 'eclipse', dur: REST, label: '🌑 Eclipse' },
  { at: 1260, boost: { kind: 'luck', x: 6 }, dur: REST },
  { at: 1260, boost: { kind: 'money', x: 5 }, dur: REST },
  { at: 1260, boost: { kind: 'machine', x: 30 }, dur: REST },
  { at: 1261, say: 'BOOSTS UNTIL THE END: 6x Luck, 5x Money, 30x Machine! 🎆', dur: 5 },
  { at: 1400, spawn: { name: 'Royal Skywhale', biome: GODFALL, size: 2, muts: NY3, limited: true } },
  { at: 1401, say: 'LIMITED ROYAL SKYWHALE with all the new mutations - GO GET IT!!! 🐋', dur: 5 },
  { at: 1500, act: 'present', label: '🎁 Giant New Year Present', money: 3e9, rewards: [{ gear: 'shard_y2027', n: 1 }, { gear: 'shard_fireworks', n: 1 }, { gear: 'shard_dragon', n: 1 }, { gear: 'royalChest', n: 2 }], text: '+$3B, a 🎆 2027, 🎇 Fireworks and 🐉 Dragon Shard and 2 👑 Royal Chests' },
  { at: 1501, say: 'One GIANT NEW YEAR PRESENT in the middle of the Hub - with the 3 NEW SHARDS! 🎁', dur: 6 },
  { at: 1680, act: 'newYearSky', dur: REST, label: '🎆 New Year Sky' },
  { at: 1740, say: 'Thanks for celebrating with us! Enjoy GODFALL and STARFALL! See you next Sunday! 👋🐉', dur: 6 },
];
// 🎆 1 月之後嘅星期日（2027-01-10 起，直到有新劇本）：冇「今日開」之類嘅字，淨係一場 New Year 派對
const AA_JAN_10 = [
  { at: 0, say: 'Welcome to the ADMIN ABUSE, rangers! 🎆 Lets have some New Year fun!', dur: 5 },
  { at: 10, boost: { kind: 'luck', x: 4 }, dur: 300 },
  { at: 10, boost: { kind: 'money', x: 3 }, dur: 300 },
  { at: 11, say: '4x LUCK and 3x MONEY to start! 🍀', dur: 4 },
  { at: 40, act: 'newYearSky', dur: 360, label: '🎆 New Year Sky' },
  { at: 41, say: 'NEW YEAR SKY! Look for 🎆 2027, 🎇 FIREWORKS and 🐉 DRAGON animals!', dur: 6 },
  { at: 120, spawn: { name: 'Gem Dragon', biome: GODFALL, size: 2, muts: ['dragon'] } },
  { at: 121, say: 'A DRAGON Gem Dragon in GODFALL... a dragon dragon! 🐉🐉', dur: 5 },
  { at: 200, act: 'resolutionFrenzy', dur: 300, label: '📜 Resolution FRENZY' },
  { at: 201, say: 'RESOLUTION FRENZY! Ride a dragon at the 🧙 Wishing Master - every list counts DOUBLE! 📜', dur: 6 },
  { at: 420, act: 'goldPresents', count: 10, label: '🎁 Gold Presents' },
  { at: 421, say: '10 GOLDEN PRESENTS in the Hub! 🎁', dur: 5 },
  { at: 520, boost: { kind: 'machine', x: 20 }, dur: 300 },
  { at: 521, say: '20x HAPPY MACHINE! 🐣', dur: 4 },
  { at: 640, spawn: { name: 'Humpyeti', biome: STARFALL, size: 2, muts: ['fireworks'] } },
  { at: 641, say: 'FIREWORKS HUMPYETI in STARFALL! 🎇', dur: 5 },
  { at: 800, act: 'titanPeaks', dur: 600, label: '🏔️ Titan Peaks' },
  { at: 801, say: 'TITAN PEAKS is rising! Smash the rocks! 🗿', dur: 5 },
  { at: 1100, act: 'resolutionFrenzy', dur: 300, label: '📜 Resolution FRENZY' },
  { at: 1101, say: 'One more RESOLUTION FRENZY! 📜', dur: 5 },
  { at: 1250, act: 'eclipse', dur: REST, label: '🌑 Eclipse' },
  { at: 1260, boost: { kind: 'luck', x: 6 }, dur: REST },
  { at: 1260, boost: { kind: 'money', x: 5 }, dur: REST },
  { at: 1261, say: 'BOOSTS UNTIL THE END: 6x Luck and 5x Money! 🎆', dur: 5 },
  { at: 1400, spawn: { name: 'Celestial Sunlion', biome: GODFALL, size: 2, muts: NY3, limited: true } },
  { at: 1401, say: 'LIMITED SUNLION with all 3 New Year mutations! GO! 🦁', dur: 5 },
  { at: 1500, act: 'present', label: '🎁 Giant Present', money: 3e9, rewards: [{ gear: 'shard_y2027', n: 1 }, { gear: 'royalChest', n: 2 }], text: '+$3B, a 🎆 2027 Shard and 2 👑 Royal Chests' },
  { at: 1501, say: 'One GIANT PRESENT in the middle of the Hub! 🎁', dur: 5 },
  { at: 1740, say: 'Thanks for playing, rangers! See you next Sunday! 👋🎆', dur: 6 },
];
export const AA_SCRIPTS = {
  '2026-12-06': AA_DEC_6,
  '2026-12-13': AA_DEC_13,
  '2026-12-20': AA_DEC_20,
  '2027-01-01': AA_JAN_1,
  '2027-01-03': AA_JAN_3, // 🎆 Godfall + Starfall 開幕
  '2027-01-10': AA_JAN_10, // 🎆 之後嘅星期日（有新劇本之前）
};
for (const steps of Object.values(AA_SCRIPTS)) steps.forEach((s, i) => (s.i = i));
// 揀劇本：嗰日有就用嗰日，冇就用最近（之前）嗰份，再冇就第一份
export function scriptFor(date) {
  const dates = Object.keys(AA_SCRIPTS).sort();
  const pick = dates.filter((d) => d <= date).pop() || dates[0];
  return AA_SCRIPTS[pick];
}
export const SCRIPT = AA_DEC_6; // 舊名（其他檔案用）

const BOOST_LABEL = {
  luck: (x) => `🍀 ${x}x Animal Luck`,
  size: (x) => `🦣 ${x}x Giant Pets`,
  machine: (x) => `⚙️ ${x}x Happy Machine`,
  money: (x) => `💰 ${x}x Money`,
  treadmill: (x) => `🏃 ${x}x Treadmill`,
  table: (x) => `📚 ${x}x Student Table`,
  speed: (x) => `⚡ ${x}x Speed`,
};
const endOf = (s) => Math.min(AA_LENGTH, s.dur === REST ? AA_LENGTH : s.at + (s.dur || 0)); // 最多去到完場

const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA'); // YYYY-MM-DD（本地）
// 劇本版本：當日劇本有改（例如 2026-12-06 加咗介紹新嘢 + Krampus 短片），已經玩過嘅人可以再開一場新版
// 2026-12-06 小朋友：「the scientist cutscene and the new admin abuse didnt change」→ 佢朝早已經玩咗舊版
// 3：2026-12-20 劇本今朝先出（之前今日開咗嘅 = 12-13 舊劇本）→ 今日玩緊舊版嘅存檔即刻轉新版（就算未完都轉）
export const AA_VERSION = 3;

// ctx：{ play, isCalm(), spawn(step, n), handlers: { act: (step, { resume }) => … }, popup }
export function createAdminAbuse(ctx) {
  const now = () => Date.now();
  let fired = new Set(); // 呢次載入已經做咗嘅 step
  let joinedAt = 0;
  let resumed = false;

  const steps = () => scriptFor(state.aa?.date || dayKey());
  // ⏸️ Issue #38（12-13 劇本）：state.aa.holdAt = 個鐘幾時停咗（劇情做緊）→ 停喺嗰一秒，release 之後 start 向後推
  const clock = () => (state.aa?.holdAt || now());
  const run = () => state.aa && state.aa.start && (clock() - state.aa.start) / 1000 < AA_LENGTH ? state.aa : null;
  const elapsed = () => (run() ? (clock() - state.aa.start) / 1000 : -1);

  // ---------- HUD ----------
  const css = document.createElement('style');
  css.textContent = `
body.in-bunker #aa-say { display: none; } /* Issue #39：Dimension／Bunker 入面收埋 */
#aa-say { position: fixed; left: 50%; top: 58px; transform: translateX(-50%); z-index: 12; pointer-events: none; display: flex; flex-direction: column; align-items: center; gap: 4px; max-width: min(560px, 92vw); }
#aa-say .aa-line { display: flex; gap: 8px; align-items: baseline; padding: 6px 14px; border-radius: 14px; font: 700 15px/1.3 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #fff;
  background: linear-gradient(180deg, rgba(49,27,146,0.92), rgba(26,35,126,0.88)); border: 2px solid #ffd740; box-shadow: 0 4px 16px rgba(0,0,0,0.35), 0 0 16px rgba(255,215,64,0.35); text-shadow: 0 1px 2px #000; animation: aa-pop 0.35s cubic-bezier(.2,1.6,.4,1); }
#aa-say .aa-who { color: #ffd740; font-weight: 800; white-space: nowrap; }
#aa-say .aa-who::before { content: '📢 '; }
#aa-say .aa-spawn { padding: 2px 10px; border-radius: 999px; font: 600 12px/1.3 Fredoka, system-ui, sans-serif; color: #e1f5fe; background: rgba(13,27,62,0.72); border: 1px solid rgba(128,216,255,0.5); animation: aa-pop 0.3s ease-out; }
@keyframes aa-pop { from { transform: scale(0.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
#event-dock { position: fixed; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom, 0px)); z-index: 6; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; pointer-events: none; max-width: 270px; }
#aa-dock { min-width: 210px; padding: 8px 10px; border-radius: 14px; font: 600 12.5px/1.35 Fredoka, system-ui, sans-serif; color: #e3f2fd;
  background: linear-gradient(180deg, rgba(20,30,70,0.86), rgba(12,20,50,0.82)); border: 1.5px solid rgba(255,215,64,0.7); box-shadow: 0 4px 14px rgba(0,0,0,0.3); backdrop-filter: blur(6px); }
#aa-dock .aa-head { display: flex; justify-content: space-between; gap: 10px; font-weight: 800; color: #ffd740; font-size: 13.5px; margin-bottom: 3px; }
#aa-dock .aa-row { display: flex; justify-content: space-between; gap: 12px; white-space: nowrap; }
#aa-dock .aa-row b { font-variant-numeric: tabular-nums; color: #fff59d; font-weight: 700; }
body.mobile #event-dock { right: calc(8px + env(safe-area-inset-right, 0px)); top: calc(104px + env(safe-area-inset-top, 0px)); bottom: auto; max-width: 34vw; gap: 4px; }
body.mobile #aa-dock { min-width: 0; font-size: 10px; padding: 4px 7px; border-radius: 10px; }
body.mobile #aa-dock .aa-head { font-size: 11px; margin-bottom: 1px; }
body.mobile #aa-say { top: calc(46px + env(safe-area-inset-top, 0px)); max-width: 52vw; gap: 3px; }
body.mobile #aa-say .aa-line { font-size: 11.5px; padding: 3px 9px; border-radius: 10px; }
body.mobile #aa-say .aa-spawn { font-size: 10px; padding: 1px 8px; }
body.in-rodeo #event-dock, body.in-rodeo #aa-say .aa-spawn { display: none; }
/* 隨機活動牌 + 🎄 Winter 細牌：由頂部中間搬落右下角（唔遮住角色） */
html body #event-dock #event-banner { position: static !important; inset: auto !important; transform: none !important; max-width: 270px !important; margin: 0; padding: 5px 12px; border-radius: 12px; font-size: 12px; line-height: 1.3; text-align: right; white-space: normal; }
html body #event-dock #event-banner.live { padding: 6px 12px; font-size: 12px; }
html body #event-dock #winter-banner { position: static !important; inset: auto !important; transform: none !important; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
html body.mobile #event-dock #event-banner { max-width: 46vw !important; font-size: 10.5px; padding: 3px 8px; }
html body.mobile #event-dock #winter-banner { flex-direction: row; flex-wrap: wrap; justify-content: flex-end; font-size: 10px; }
`;
  document.head.appendChild(css);
  const sayBox = document.createElement('div');
  sayBox.id = 'aa-say';
  document.body.appendChild(sayBox);
  // 📍 右下角：活動計時（Issue #31：「THE EVENTS … WILL BE ANOTHER PLACE」→ 隨機活動牌都搬埋落嚟）
  const dock = document.createElement('div');
  dock.id = 'event-dock';
  const aaDock = document.createElement('div');
  aaDock.id = 'aa-dock';
  aaDock.hidden = true;
  dock.appendChild(aaDock);
  const banner = document.getElementById('event-banner');
  if (banner) dock.appendChild(banner);
  document.body.appendChild(dock);
  const grabWinter = () => {
    const wb = document.getElementById('winter-banner');
    if (wb && wb.parentNode !== dock) dock.appendChild(wb);
  };
  grabWinter();

  let lines = []; // { el, until }
  function say(text, dur = 3) {
    const el = document.createElement('div');
    el.className = 'aa-line';
    el.innerHTML = `<span class="aa-who">${AF}:</span><span></span>`;
    el.lastChild.textContent = text;
    sayBox.prepend(el);
    // 🧹 最多同時 2 句（舊嗰句即刻收），唔好遮住畫面
    const old = [...sayBox.querySelectorAll('.aa-line')].slice(2);
    old.forEach((x) => x.remove());
    lines = lines.filter((l) => !old.includes(l.el));
    lines.push({ el, until: now() + Math.max(3, dur) * 1000 + 2500 }); // 多 2.5 秒睇得切（Issue #33）
    ctx.play?.('ding');
  }
  function note(text) {
    if (document.body.classList.contains('in-bunker')) return; // Issue #39：喺 Dimension／Bunker 入面唔好彈 Hub 嘅 Admin Abuse 細字
    const el = document.createElement('div');
    el.className = 'aa-spawn';
    el.textContent = text;
    sayBox.appendChild(el);
    lines.push({ el, until: now() + 8000 });
    const old = [...sayBox.querySelectorAll('.aa-spawn')].slice(0, -4); // 最多 4 行
    old.forEach((x) => x.remove());
    lines = lines.filter((l) => !old.includes(l.el));
  }

  const fmt = (sec) => {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  let lastDock = '';
  function renderDock(t) {
    if (t < 0) {
      if (!aaDock.hidden) aaDock.hidden = true;
      lastDock = '';
      return;
    }
    const rows = [];
    for (const s of steps()) {
      if ((!s.boost && !(s.act && s.dur)) || t < s.at || t >= endOf(s)) continue;
      if (s.act && ctx.handlers?.[s.act] == null) continue; // 未整好嘅活動唔顯示
      const label = s.boost ? BOOST_LABEL[s.boost.kind](s.boost.x) : s.label;
      rows.push(`<div class="aa-row"><span>${label}</span><b>${fmt(endOf(s) - t)}</b></div>`);
    }
    if (state.aa?.holdAt) rows.unshift('<div class="aa-row"><span>📖 Story mission!</span><b>⏸️</b></div>'); // 劇情做緊：個鐘等你
    const html = `<div class="aa-head"><span>📢 ADMIN ABUSE</span><span>${fmt(AA_LENGTH - t)}</span></div><div class="aa-rows">${rows.join('')}</div>`;
    if (html !== lastDock) {
      aaDock.innerHTML = html;
      lastDock = html;
    }
    aaDock.hidden = false;
  }

  // ---------- 加成（每格由劇本計返，reload 都啱）----------
  function applyMult(t) {
    for (const k in aaMult) aaMult[k] = 1;
    if (t < 0) return;
    for (const s of steps()) if (s.boost && t >= s.at && t < endOf(s)) aaMult[s.boost.kind] *= s.boost.x;
  }

  // ---------- 做一個 step ----------
  // 📢 Issue #33：每個 Boost／活動開始同完咗都出一行細字（成場都知道發生緊乜）
  const stepLabel = (s) => (s.boost ? BOOST_LABEL[s.boost.kind](s.boost.x) : s.label);
  const ended = new Set();
  function doStep(s, resume) {
    if (s.boost) {
      if (!resume) note(`${stepLabel(s)} started!${s.dur === REST ? ' (until the end)' : ` (${fmt(s.dur)})`}`);
      return;
    }
    if (s.say) {
      if (!resume) say(s.say, s.dur);
      return;
    }
    if (s.spawn) {
      const n = s.spawn.count || 1;
      const got = [];
      for (let k = 0; k < n; k++) {
        const w = ctx.spawn?.(s.spawn, `aa-${state.aa.key}-${s.i}-${k}`);
        if (w) got.push(w);
      }
      if (got.length && !resume) note(ctx.spawnText?.(s.spawn, got.length) || `✨ ${s.spawn.name} spawned!`);
      return;
    }
    if (s.act) {
      const h = ctx.handlers?.[s.act];
      if (!h) return;
      const left = endOf(s) - elapsed();
      h(s, { resume, left, end: state.aa.start + endOf(s) * 1000 });
      if (!resume && s.label) note(`${s.label}${s.dur ? ' started!' : ' appeared!'}`);
    }
  }

  // date：用邊日嘅劇本（控制面板「Start」= 最新嗰份，咁平日都試到新劇本）
  function start(key = dayKey(), date = dayKey()) {
    state.aa = { key, date, start: now(), ver: AA_VERSION };
    save();
    fired = new Set();
    resumed = true;
    ctx.onStart?.();
  }

  let lastBottom = -1;
  function update() {
    grabWinter();
    // 公告／彈出字要喺對白下面（hud.css 用 --aa-bottom）
    const bottom = sayBox.childElementCount ? Math.round(sayBox.getBoundingClientRect().bottom) : 0;
    if (bottom !== lastBottom) {
      lastBottom = bottom;
      document.documentElement.style.setProperty('--aa-bottom', `${bottom}px`);
    }
    // 舊對白：過咗時間就收
    if (lines.length) {
      const t = now();
      lines = lines.filter((l) => (l.until > t ? true : (l.el.remove(), false)));
    }
    // 開場：星期日、今日未玩過、得閒（冇短片）、入咗遊戲最少 4 秒
    const today = dayKey();
    const newVersion = state.aa?.key === today && (state.aa?.ver || 1) < AA_VERSION; // 今日玩咗舊版 → 再開一場新版
    if ((!run() || newVersion) && (new Date().getDay() === AA_DAY || AA_EXTRA_DAYS.includes(today)) && (state.aa?.key !== today || newVersion) && ctx.isCalm?.()) {
      joinedAt ||= now();
      if (now() - joinedAt > 4000) start(today);
    } else if (!ctx.isCalm?.()) joinedAt = 0;

    const t = elapsed();
    applyMult(t);
    renderDock(t);
    if (t < 0) return;
    // reload 之後第一格：之前做過嘅 step 用「resume」模式補返（動物再出、活動接返；對白唔再講）
    const first = !resumed;
    resumed = true;
    // 完咗嘅 Boost／活動：出「ended」
    for (const s of steps()) {
      if (!(s.boost || (s.act && s.dur)) || ended.has(s.i) || !fired.has(s.i)) continue;
      const e = endOf(s);
      if (e >= AA_LENGTH || t < e) continue;
      ended.add(s.i);
      if (t - e < 5 && (s.boost || ctx.handlers?.[s.act])) note(`⏹️ ${stepLabel(s)} ended`);
    }
    for (const s of steps()) {
      if (fired.has(s.i) || t < s.at) continue;
      if (s.act && ctx.handlers?.[s.act] && ctx.handlers[s.act].ready && !ctx.handlers[s.act].ready()) continue; // 等得閒先開（例如 Boss）
      fired.add(s.i);
      const late = t - s.at > 5; // 錯過咗（reload／暫停）
      if (s.say && late) continue;
      if (s.act && s.dur && endOf(s) <= t) continue; // 已經完咗
      doStep(s, first || late);
    }
  }

  const api = {
    update,
    get active() { return !!run(); },
    elapsed,
    actAt: (act) => steps().find((x) => x.act === act)?.at ?? 0, // 某個活動喺第幾秒（控制面板「Go to the Evil Snowman」用）
    // 🎆 Issue #41：預設 = 今日或者下一份劇本（冇就最後一份），唔再一定係最新嗰份（2027-01-10 係「之後嘅星期日」）
    start: (date = Object.keys(AA_SCRIPTS).sort().find((d) => d >= dayKey()) || Object.keys(AA_SCRIPTS).sort().pop()) => start(`admin-${dayKey()}-${now()}`, date),
    // ⏸️ 劇情：停／開個鐘（aaStory.js）
    hold(on) {
      if (!state.aa) return;
      if (on && !state.aa.holdAt) state.aa.holdAt = now();
      if (!on && state.aa.holdAt) {
        state.aa.start += now() - state.aa.holdAt;
        state.aa.holdAt = null;
      }
      save();
    },
    get held() { return !!state.aa?.holdAt; },
    skip: (sec = 60) => {
      if (!run()) return;
      if (state.aa.holdAt && sec > 0) return; // 劇情做緊：唔好跳過（用控制面板嘅 story 掣）
      state.aa.start -= sec * 1000;
      save();
    },
    stop: () => {
      if (!state.aa) return;
      state.aa.holdAt = null;
      state.aa.start = now() - AA_LENGTH * 1000 - 1;
      save();
      applyMult(-1);
      renderDock(-1);
    },
    reset: () => {
      state.aa = null;
      save();
      applyMult(-1);
      renderDock(-1);
    },
    status: () => ({ active: !!run(), elapsed: Math.round(elapsed()), key: state.aa?.key ?? null, date: state.aa?.date ?? null, held: !!state.aa?.holdAt, story: state.aa?.story?.phase ?? null, mult: { ...aaMult } }),
    say,
    note,
  };
  return api;
}
