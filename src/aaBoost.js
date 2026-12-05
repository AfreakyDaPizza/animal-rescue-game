// 📢 Admin Abuse（Issue #31）嘅加成倍數 —— 冇 import，其他檔案（events.js、boosts.js、balance.js）放心讀
// adminAbuse.js 每格計返（冇 Admin Abuse = 全部 1）；同其他活動／Boost「疊埋」（相乘）
export const aaMult = { luck: 1, size: 1, machine: 1, money: 1, treadmill: 1, table: 1, speed: 1 };
// 📢 Admin Abuse 天氣（aaWorld.js 每格設定）：cosmic → animals.js 新動物有機會 🌌 COSMIC；superSanta → winterEvent.js Parade 禮物變 🌸 Petals
export const aaWeather = { cosmic: false, blossom: false, superSanta: false };
// 🍀 平時隨機活動「SPAWN LUCK」（Issue #33，events.js 設定）：同 aaMult.luck 分開，唔會俾 Admin Abuse 每格重設
export const eventMult = { luck: 1 };
