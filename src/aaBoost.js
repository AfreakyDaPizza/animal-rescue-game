// 📢 Admin Abuse（Issue #31）嘅加成倍數 —— 冇 import，其他檔案（events.js、boosts.js、balance.js）放心讀
// adminAbuse.js 每格計返（冇 Admin Abuse = 全部 1）；同其他活動／Boost「疊埋」（相乘）
export const aaMult = { luck: 1, size: 1, machine: 1, money: 1, treadmill: 1, table: 1, speed: 1 };
// 📢 Admin Abuse 天氣（aaWorld.js 每格設定）：cosmic → animals.js 新動物有機會 🌌 COSMIC；superSanta → winterEvent.js Parade 禮物變 🌸 Petals
export const aaWeather = { cosmic: false, blossom: false, superSanta: false, rune: false, starfall: false, newyear: false, nygold: false }; // ✨ nygold：New Year GOLD event（newYearEvent.js；Issue #41 2027-01-02） // 🎆 newyear：New Year Sky（newYearEvent.js 設定；Issue #41） // 🌟 starfall：⭐ Starfall Heights（aaWorld.js 設定；animals.js 新動物有機會 🌟 STARFALL） // 🔮 rune：Rune Sky（runeSky.js 設定；animals.js 新動物有機會 🔮 RUNE）
// 🍀 平時隨機活動「SPAWN LUCK」（Issue #33，events.js 設定）：同 aaMult.luck 分開，唔會俾 Admin Abuse 每格重設
export const eventMult = { luck: 1 };
// 🗿 Mini Rune Golems（Issue #38 Ice Forge，src/runeGolems.js 每格計返）：跟住你嘅 Golem 俾嘅加成（冇 Golem = 全部 1）
//   money → events.js boost.money；luck → events.js eventMult.luck；machine → events.js boost.machine
//   speed／train／iq → boosts.js boostMult('speed'／'treadmill'／'table')；runes → runeSky.js 執符文
export const golemMult = { money: 1, speed: 1, train: 1, iq: 1, luck: 1, machine: 1, runes: 1 };
// 🌟 Issue #41 Festive Star：🏮 Starlight Lantern 喺 🎒 → luck（festiveStar.js 每格設；events.js 乘落 eventMult.luck）
export const festiveMult = { luck: 1 };
