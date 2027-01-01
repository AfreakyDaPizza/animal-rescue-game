// 💾 Fly for Eggs 存檔（localStorage，自己嘅 key：fly-for-eggs-*，唔會同 Animal Rescue 撞）
// 每秒自動存（有改先寫）+ 熄視窗即刻存

import { START_MONEY } from './data/balance.js';

export const SAVE_KEY = 'fly-for-eggs-save-v1';

const DEFAULTS = {
  money: START_MONEY,
  totalEarned: 0,
  jumpPower: 0, // ⚡ Jump Power（彈床儲）
  bar: 0, // 0–1：彈床條 bar
  wing: 1, // 🪽 1–12（11、12 = 1 月 9 號更新）
  trails: [], // ✨ 買咗嘅 Trail（FFE_TRAILS id）
  trail: null, // ✨ 裝備緊嘅 Trail
  wingsUpdateEarly: false, // 🐉 AP 提早開 1 月 9 號 Wings + Trail 更新
  weight: 1, // 🍔 1–16（買咗嘅等級 = kg 上限）
  weightKg: 40, // 🍔 而家幾重（喺餐廳食嘢儲）
  weightBar: 0,
  tramp: 1, // 🤸 彈床等級 1–16（bar 快啲）
  plot: 1, // 🟫 1–10
  slots: [], // 地塊：{ kind: 'egg'|'pet', rarity, biome, name, size, money, placedAt, hatchAt }（null = 空位）
  index: {}, // 📖 孵過嘅寵物：{ 名: 幾多次 }
  eggsFound: 0,
  hatched: 0,
  bossEscapes: 0,
  bossCaught: 0,
  highest: 0, // 跳過最高幾米
  skin: 'ranger',
  ownedSkins: ['ranger'],
  hidePets: false,
  lowJump: false, // 🐇 Low jump（以前係 slowMe 慢行）
  introSeen: false,
  tutorialStep: 0,
  tutorialDone: false,
  playSeconds: 0,
  adminUnlocked: false,
  tickets: 0, // 🎟️ Skin Tickets（做 Quests 攞，買皮膚）
  quests: [],
  questDay: '',
  questBonus: false,
  biomesSeen: ['forest'],
  bag: [], // 🎒 背包：寵物同蛋（{ kind: 'pet'|'egg', … }）
  held: -1,
  indexClaimed: [], // 📖 Index 獎勵攞咗邊幾個（INDEX_MILESTONES 位）
  plotSkins: ['basic'],
  plotSkin: 'basic',
  indexKg: {}, // 📖 每種寵物最重嗰隻（kg） // ✋ 手上揸住背包第幾樣（-1 = 冇） // 開過邊幾區（第一次開有大字）
};

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULTS);
    return { ...structuredClone(DEFAULTS), ...JSON.parse(raw) };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export const state = load();

let last = '';
export const saveInfo = { failed: false, at: 0 };
export function save() {
  const json = JSON.stringify(state);
  if (json === last) return false;
  try {
    localStorage.setItem(SAVE_KEY, json);
    last = json;
    saveInfo.failed = false;
    saveInfo.at = Date.now();
    return true;
  } catch {
    saveInfo.failed = true;
    return false;
  }
}

// 🧹 重新開始（控制面板用）
export function wipe() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // 唔得就算
  }
  last = '';
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, structuredClone(DEFAULTS));
}

setInterval(save, 1000);
window.addEventListener('beforeunload', save);
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && save());

// 細工具：localStorage 嘅設定（唔入存檔）
export function pref(name, fallback) {
  try {
    const v = localStorage.getItem(`fly-for-eggs-${name}`);
    return v === null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}
export function setPref(name, value) {
  try {
    localStorage.setItem(`fly-for-eggs-${name}`, JSON.stringify(value));
  } catch {
    // 記唔到就算
  }
}
