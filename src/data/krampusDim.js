// 😈 Krampus' Dimension（Issue #38，小朋友：「for the krampus portal thingy when you go in theres an animation … frozen lab … dodge obstacles
//   and run to the exit … you'll find a village and thats where you start the playing the pt 2 event」）
// 第 1 階段：Hub 傳送門開 → 入場動畫 → ❄️ Frozen Lab 逃走（障礙物 + 冰怪追）→ 🏘️ Snowy Village（Rud、Gunner、火車站、Wilderness：coming soon）
// 程式喺 src/dimension/（API 見 src/dimension/API.md）

// 幾時開（YYYY-MM-DD，用玩家部機嘅日期）。小朋友未揀日子 → 而家用好遠嘅日子 = 鎖住；
// 想試：控制面板 🎉 Events →「😈 Krampus' Dimension」→ Unlock early（state.krampusDimEarly）
export const KRAMPUS_DIM_OPEN_DATE = '2026-12-10'; // 小朋友 2026-12-10：「release all stuff rn」

export const isKrampusDimOpen = (state, now = new Date()) => !!state?.krampusDimEarly || now.toLocaleDateString('en-CA') >= KRAMPUS_DIM_OPEN_DATE;

// 🏃 Frozen Lab 數值（小朋友可以改）
// Issue #38（2026-12-12 小朋友：「no one can actually pass through the frozen lab」）：以前冰怪 5.8 米／秒（快過行路）+ 離遠就 9.5（快過跑步）
//   → 等冰錘／門／激光嗰幾秒一定俾佢追到。而家：平時慢過行路、追趕都慢過跑步 = 一路郁就唔會俾人捉到，停低等太耐先危險
export const LAB_CHASE = {
  speed: 4.3, // 冰怪平時幾快（米／秒）。玩家行 5、跑（Shift）8 —— 要慢過 5，唔係行路（手機輕輕推）一定俾人捉到
  catchUpSpeed: 6.8, // 玩家離得好遠（> catchUpDist）就追快啲（要慢過跑步 8）
  catchUpDist: 32,
  respawnBehind: 28, // 俾人捉到／撞到障礙物：冰怪返去檢查點後面幾多米
  headStart: 3.5, // 一開始（同每次返檢查點）冰怪等幾多秒先追
  count: 4, // 幾多隻冰怪追你
  types: ['snowWolf', 'frostbite', 'iceSkeleton', 'yetiBrute'], // src/data/iceMonsters.js 嘅 id
};
export const LAB_FROZEN_SECONDS = 0.9; // 撞到之後凍住幾耐先返檢查點
