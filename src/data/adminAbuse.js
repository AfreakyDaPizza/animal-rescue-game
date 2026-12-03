// 📢 Admin Abuse（Issue #31）嘅寵物同數值 —— 小朋友可以喺 GitHub 改呢度
// Christmas Bros：Admin Abuse 尾段喺 Smuggler's Compound 出（「does a lot of money」）
// Good Snowman：打贏 ☃️ Evil Snowman Boss 先有（「does pretty good money」）
const MAGIC = 'Magical (not a real animal!)';

export const AA_PETS = [
  { name: 'Christmas Bros', rarity: 'Mythic', kg: [150, 220], emoji: '🎅', from: 'aa', status: MAGIC,
    fact: 'Two brothers who LOVE Christmas! One wraps the presents, the other eats the cookies. Real elves are not real, but sharing and helping each other is!' },
  { name: 'Good Snowman', rarity: 'Mythic', kg: [200, 320], emoji: '⛄', from: 'aa', status: MAGIC,
    fact: 'The Evil Snowman melted... and a GOOD snowman came out! Real snow is important for animals like Arctic Foxes and Snowshoe Hares that hide and dig in it.' },
];

// 每隻第一次計就抽一個固定 $/秒（同 Penguin Chick 一樣嘅做法）
// 2026-12-03 小朋友：「too op… 300m - 500m?????」→ 細 10 倍。想改就改呢度（30e6 = $30M）
export const AA_PET_MONEY = {
  'Christmas Bros': [30e6, 50e6],
  'Good Snowman': [10e6, 15e6],
};
