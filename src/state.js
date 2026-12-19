// 玩家嘅數值（Speed、IQ、錢、寵物…），自動存喺瀏覽器，關咗再開都記得

export const SAVE_KEY = 'animal-rescue-save-v1';

const DEFAULTS = {
  device: null, // 'mobile' 或者 'pc'：開場動畫之後揀一次（小朋友 2026-10-17）
  speed: 100,
  iq: 100,
  money: 0,
  pets: [],      // 已經得到嘅寵物（第 5 步開始有）
  borrowed: [],  // 借返嚟、等緊入繁殖機嘅動物
  rescued: 0,    // 總共救咗幾多隻
  indexFound: [], // 圖鑑登記咗嘅動物名（第 8 步）
  treadmillLevel: 1,
  tableLevel: 1,
  machineLevel: 1, // 繁殖機等級（1 Basic、2 Nature Growth、3 Mountain Magic）
  tokens: 0, // Skin Tokens（做任務、攞寵物得到）
  tameTokens: 0, // 🤠 Catch & Tame（Issue #16，見 data/tame.js）
  lassoLevel: 1,
  fluteLevel: 1,
  totalTames: 0,
  rodeoBest: {},
  rodeoIntroSeen: false, // 🎬 睇咗 Catch & Tame 開場短片（第一次入傳送門播）
  ridePet: null,
  quests: [],
  questDay: '',
  rangerSkin: 'ranger',
  petSkin: 'none',
  ownedRanger: ['ranger'],
  ownedPet: ['none'],
  hubLevel: 0, // Hub 擴建咗幾多次（每次深 10 米 + 一個新區域）
  takenSpawns: [], // 救咗嘅動物身份（F5 唔再出）
  tutorialStep: 0,
  tutorialDone: false,
  plotLevel: 0, // 地塊升咗幾多次（每次 +1 隻位）
  machines: [null, null, null, null, null], // 5 部繁殖機：{ name, biome, endsAt }
  labUnlocked: false, // Issue #2：撳咗秘密紅色掣，睇咗開門動畫
  hasHammer: false, // 執咗 Safety Zoo 隔籬嘅鎚仔（Issue #17 由 Biome 6 搬咗嚟；永遠喺快捷欄）
  labPodsSmashed: [], // 打爛咗邊幾個玻璃艙（0–3）
  labLegendaryGiven: 0, // 交咗幾多隻 Legendary 俾傳送門
  labGivenSpecies: [], // 交咗邊幾種（結局動畫佢哋會返嚟）
  labVisited: false, // 行入過實驗室（之後唔再指路）
  bigButton: false, // 撳咗橋下面個紅掣（開 Fuse Machine 同新生態區）
  fuseNerfed: false, // 舊 Fuse 寵物已經減咗錢（2026-10-18 Fuse nerf）
  firstHatchSeen: false, // 睇咗第一隻寵物出世動畫（敲玻璃、爆、跳圈圈）
  kingdomSeen: false, // 睇咗 Biome 7 開門動畫（2026-11-30 拆咗呢段片，已冇用）
  cutscenesSeen: null, // 🎬 公告短片睇咗邊幾段（src/cutscenes.js：tundra／xmasTree／hollyTrain／parade／season）
  tundraTunnelOpen: false, // 🧊 Winter Tundra：推開咗秘密冰磚（Issue #25）
  newBiomesOpen: false, // ⚔️🌠 Issue #38：Godfall + Starfall 開咗（Admin Abuse 故事片完／控制面板 Unlocks）
  isotopeAngelClaimed: false, // 👼 Issue #18：跳菇 Parkour 上咗最高嗰個浮島，攞咗 Isotope Angel（每個存檔一次）
  kingdomIslandBest: 0, // 🏝️ Issue #18：Kingdom Parkour 最高去到第幾個島
  collabSeen: false, // 睇咗秘密結局 THE COLLAB
  collabRangerSaved: false, // 🥷 Issue #33：喺壓爛咗嘅 Gym 救咗 Collab Ranger（之後坐喺鎚仔石台；gymRuins.js）
  labBossDefeated: false, // 打贏咗 Mutated Scientist Poacher
  labRewardPaid: false, // Owner 俾咗 $1000 未
  labEndingSeen: false, // 睇咗結局動畫未（實驗室爆炸、見到 Gym）
  beachFinaleSeen: null, // 去過秘密沙灘睇 Owner 俾錢嗰段未（null = 舊存檔，跟 labEndingSeen）
  crazyReadyAt: 0, // 🤪 秘密沙灘個瘋狂寵物掣幾時再撳得（毫秒）
  gymEarly: false, // 🔐 秘密控制台：提早開 Gym
  iceForgeEarly: false, // ❄️ Issue #38：提早開 Ice Forge（src/iceForge.js；正常 2026-12-13 星期日先開）
  runes: null, // 🔮 Issue #38 Ice Forge Rune 階段：{ wood, copper, iron, clay, icy }（🌌 Rune Sky 跌落嚟執，src/runeSky.js）
  golems: null, // 🗿 Mini Rune Golems：{ owned: { id: 數目 }, equipped: [id…], forged }（src/runeGolems.js，最多 GOLEM_EQUIP_MAX 隻跟住你）
  runeForge: null, // 🔨 Rune Giant：{ crafted: [recipe id…]（once 嘅記錄）, chestSky, chestN（今次 Rune Sky 打咗幾多個 Rune Chest）, skyMuts（今次 Rune Sky 已經擲過骰嘅 key）}
  runeBossSkin: false, // 🗿 Rune Boss Skin（Rune Giant 打；Boss 隔籬撳 E 換，runeCosmetics.js setBossRune）
  krampusDimEarly: false, // 😈 Issue #38：提早開 Krampus' Dimension 傳送門（src/data/krampusDim.js KRAMPUS_DIM_OPEN_DATE）
  krampusDim: null, // 😈 Issue #38：{ labDone, runs, bestTime, phewSeen, visits, + 🤿 潛水：suit, net, dives, caught, firstFisch, secretKey, rudMet, hintSeen, keyTalked, bestDepth, diveBoost, diveCaught, + 💥 Bunker Hunt：gunnerMet, detector, shovel, cores, chips, bounty, huntEpoch, huntSalt, raided, dug, bunkersRaided, bossesBeaten, rides, perfectRides, + 🌲 Wilderness：survivoMet, bat, fireOre, wildVisits, wildKills, oreFound, bossesSummoned, bossWins, wildWeapon, + 🛒 Issue #41：trade { hour, bought, total, met }, detectorLv, shovelLv }（dimension.js dimSave() + dive/dive.js diveSave() + bunkerHunt/hunt.js huntSave() + wilderness/wilderness.js wildSave()）
  soulDust: 0, // 💀 Halloween：捉鬼得嘅 Soul Dust
  hwShards: 0, // 🔮 Halloween Shard（可以疊）
  vacuumLevel: 0, // 🧹 Ghost Vacuum 等級（0 = 未有，1–5）
  hwEggs: [], // 🥚 Halloween 蛋（救返嚟、未放落蛋墳場）：{ name, rarity }
  hwSlots: [null, null, null, null, null, null, null, null], // 🪦 蛋墳場 8 個位：{ name, rarity, start } 或者 null
  halloweenEarly: false, // 🔐 秘密控制台：提早開 Halloween 世界（小朋友 2026-10-19）
  adminUsed: false, // 🔐 用過秘密控制台改嘢（已經備份咗真存檔）
  jumpPower: 0, // 💪 Gym 彈床練出嚟（每點跳高啲）
  rod: 0, // 🎣 你最好嗰支魚竿（FISHING_RODS 第幾支）；Twig Rod (0) 免費，用 Candy Corn 升級，會存低（Issue #8 #9）
  gears: [], // ⚙️ Gears（Issue #10）：[{ type: 'halloweenShard' }, { type: 'meteoricShard' }…]，種類見 src/data/gears.js
  hotbar: [null, null, null, null, null, null, null, null, null, null], // 🎒 由背包拖落快捷欄嘅嘢：每格一個 key（'pet:uid'、'res:uid'、'gear:type'）或者 null
  candyCorn: 0, // 🌽 Halloween：釣魚得嘅 Candy Corn（買魚竿、寶箱舖用）
  echoQuests: null, // 🐾 Echo's Questline（2026-10-22）：{ day, index, progress, claimed }，每日午夜重新由第 1 個開始
  echoQuestsEarly: false, // 🔐 秘密控制台：提早開 Echo's Questline
  weapons: [], // 🔫 有咗嘅魔法武器 id（src/data/weapons.js），例如 ['soulBlaster']
  reaperBeatenAt: 0, // 🐉 喺邊一場（開始時間，毫秒）打贏咗 Pumpkin Reaper Dragon（同一場唔可以再打）
  skeleTokens: 0, // ☠️ Skele Tokens：🧙 Witch Tower 獎品貨幣（Issue #11；俾獎用 src/demonicRewards.js）
  demonicBossSkin: false, // 😈 Demonic Boss Skin 解鎖咗未（Witch Tower 獎品；之後喺 Boss 隔籬撳 E 換，demonicBossSkin.js）
  meteorCrystals: 0, // ☄️ METEORIC 活動執到嘅 Meteoric Crystals（Issue #10；每粒 × state.crystalMultiplier）
  soulCandy: 0, // 🍬 Soul Candy（Issue #11）：每打贏一次 Pumpkin Reaper Dragon 得 1 粒；5 粒開 Halloween World 2（Hell）
  world2Unlocked: false, // 🔥 喺 World Expedition 地圖用 5 粒 Soul Candy 開咗 Hell 未
  witchMet: false, // 🧙‍♀️ 同 Witch Castle 個女巫傾過偈未（傾完先開到 Witch Tower 道門）
  towerBest: 0, // 🗼 Endless Witch Tower：最高打到第幾層（打完咗嘅層數）
  towerBestByMode: { easy: 0, medium: 0, hard: 0 }, // 🗼 每個難度（Issue #12）最高層數
  towerStats: { runs: 0, zombies: 0, cured: 0 }, // 🗼 總共：玩咗幾多次、打散咗幾多隻殭屍、救返幾多隻動物
};

export const state = load();

// ⚙️ Issue #38 第 9 點（小朋友：「EVERY PET YOU GET HAS TO GO INTO THE HAPPY MACHINE」）
// 新攞到嘅寵物（寶箱、商店、小遊戲、Fusion…）要先入 Happy Machine 先可以放 Safety Zoo。
// 做法：載入時已經有嘅寵物全部當「見過」（舊存檔照舊，唔使入機）；之後 state.pets 入面出現
// 未見過嘅寵物 → 標 needsMachine: true。Happy Machine 收返出嚟嘅寵物用 trustPet() 登記（唔使再入機）。
// 唔使改晒十幾個俾寵物嘅檔：save()、updateHub、背包都會叫 markNewPets()。
let seenPets = new WeakSet(state.pets || []);
let seenList = state.pets;
export const trustPet = (pet) => (seenPets.add(pet), pet);
export function markNewPets() {
  if (state.pets !== seenList) {
    // 成個 list 換咗（理論上淨係載入／重設先會）：當全部見過
    seenList = state.pets;
    seenPets = new WeakSet(state.pets || []);
    return false;
  }
  let any = false;
  for (const p of state.pets || []) {
    if (seenPets.has(p)) continue;
    seenPets.add(p);
    p.needsMachine = true;
    p.onPlot = false;
    any = true;
  }
  return any;
}

function load() {
  // 🥚🪽 Fly for Eggs（Issue #41）借用 Animal Rescue 嘅模型，間接 import 咗呢個檔：嗰頁唔好讀／寫 Animal Rescue 存檔
  if (globalThis.__FFE_PAGE) return { ...DEFAULTS };
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch {
    return { ...DEFAULTS };
  }
  try {
    const saved = JSON.parse(raw);
    const s = { ...DEFAULTS, ...saved };
    if (s.beachFinaleSeen === null) s.beachFinaleSeen = !!s.labEndingSeen; // 舊存檔：以前睇完結局就已經去咗沙灘
    return s;
  } catch {
    // 存檔壞咗：唔好就咁覆蓋，原封不動抄一份去 -broken，等可以救返（小朋友 2026-10-22 唔見咗啲嘢）
    try {
      if (raw) localStorage.setItem(`${SAVE_KEY}-broken-${Date.now()}`, raw);
    } catch {
      // 抄唔到就算
    }
    return { ...DEFAULTS };
  }
}

// ---- 💾 自動存檔（小朋友 2026-10-22：「得到好嘢就自動存，因為我唔見晒啲嘢」）----
// - 每秒睇一次：有改過就即刻存（唔使等 5 秒）；熄視窗／轉 tab／手機收埋都即刻存
// - 得到新寵物、新 Gear、新物種：右下角閃「💾 Saved!」
// - 自動備份：每 10 分鐘留一份，最多 5 份（AUTO_KEY），控制面板 Safety 分頁可以揀一份返去
export const AUTO_KEY = `${SAVE_KEY}-auto`;
const AUTO_EVERY = 10 * 60 * 1000;
const AUTO_KEEP = 5;
let lastJson = '';
let lastGood = null;
export const saveStatus = { failed: false };
const goodCount = () => ({ pets: state.pets?.length || 0, gears: state.gears?.length || 0, index: state.indexFound?.length || 0 });

let frozen = false; // 返去自動備份之後：唔好再存（就嚟重新載入），免得舊嘢蓋返過去

export function save() {
  if (frozen || globalThis.__FFE_PAGE) return; // 🥚🪽 Fly for Eggs 頁：唔好寫 Animal Rescue 存檔
  markNewPets(); // ⚙️ Issue #38：新寵物存檔前一定標好 needsMachine
  state.savedAt = Date.now(); // 帳號系統（account.js）比較雲端同本機邊份新
  const json = JSON.stringify(state);
  const changed = json.replace(/"savedAt":\d+/, '') !== lastJson.replace(/"savedAt":\d+/, '');
  try {
    if (changed) localStorage.setItem(SAVE_KEY, json);
    lastJson = json;
    if (saveStatus.failed) window.dispatchEvent(new CustomEvent('game-save', { detail: { ok: true } }));
    saveStatus.failed = false;
  } catch {
    // 瀏覽器唔俾存（無痕模式、冇晒位）：照玩，但話俾玩家知
    if (!saveStatus.failed) window.dispatchEvent(new CustomEvent('game-save', { detail: { ok: false } }));
    saveStatus.failed = true;
    return;
  }
  const now = goodCount();
  if (lastGood && (now.pets > lastGood.pets || now.gears > lastGood.gears || now.index > lastGood.index)) window.dispatchEvent(new CustomEvent('game-save', { detail: { ok: true, good: true } }));
  lastGood = now;
  autoBackup(json);
}

// 自動備份：太耐冇備份就加一份；舊嘅最多留 AUTO_KEEP 份
export function autoBackups() {
  try {
    return JSON.parse(localStorage.getItem(AUTO_KEY)) || [];
  } catch {
    return [];
  }
}
function autoBackup(json) {
  const list = autoBackups();
  if (list.length && Date.now() - list[0].at < AUTO_EVERY) return;
  // 新開嘅空存檔唔使備份（免得將有料嘅備份擠走）
  if (!(state.pets?.length || state.money > 0 || state.rescued > 0)) return;
  list.unshift({ at: Date.now(), money: state.money || 0, pets: state.pets?.length || 0, rescued: state.rescued || 0, json });
  writeBackups(list);
}
// 普通備份留 AUTO_KEEP 份；「Reset 之前」嗰啲（keep: true）另外最多留 2 份，唔會俾新備份擠走
function trimBackups(list) {
  const normal = list.filter((x) => !x.keep).slice(0, AUTO_KEEP);
  const kept = list.filter((x) => x.keep).slice(0, 2);
  return [...normal, ...kept].sort((a, b) => b.at - a.at);
}
function writeBackups(list) {
  list = trimBackups(list);
  for (;;) {
    try {
      localStorage.setItem(AUTO_KEY, JSON.stringify(list));
      return true;
    } catch {
      // 冇位就少留一份（先掉最舊嘅普通備份）
      const i = list.map((x) => !x.keep).lastIndexOf(true);
      if (list.length <= 1) return false;
      list.splice(i >= 0 ? i : list.length - 1, 1);
    }
  }
}
// 🧹 Reset Progress（Issue #25）：即刻將而家嘅存檔加入自動備份（控制面板 Safety 揀得返），label 顯示喺嗰度
export function backupNow(label = '') {
  const list = autoBackups();
  list.unshift({ at: Date.now(), money: state.money || 0, pets: state.pets?.length || 0, rescued: state.rescued || 0, json: JSON.stringify(state), label, keep: true });
  return writeBackups(list);
}
// 🧹 清走存檔：換一份全新（keep = 要留低嘅設定，例如 device），之後唔再存（就嚟重新載入）
// savedAt = 而家 → 帳號系統（account.js）會當呢份係最新，唔會攞返雲端舊嗰份
export function wipeSave(keep = {}) {
  frozen = true;
  const fresh = JSON.stringify({ ...keep, savedAt: Date.now() });
  try {
    localStorage.setItem(SAVE_KEY, fresh);
  } catch {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      return false;
    }
  }
  return true;
}
// 揀一份自動備份返去（覆蓋而家嘅存檔；返去之前先將而家嘅加入備份，唔會再唔見）
export function restoreAutoBackup(at) {
  const b = autoBackups().find((x) => x.at === at);
  if (!b) return false;
  const list = autoBackups();
  list.unshift({ at: Date.now(), money: state.money || 0, pets: state.pets?.length || 0, rescued: state.rescued || 0, json: JSON.stringify(state) });
  let json = b.json;
  try {
    const data = JSON.parse(json);
    data.savedAt = Date.now(); // 帳號系統：返去嘅呢份要當最新（唔係會俾雲端嗰份蓋返）
    json = JSON.stringify(data);
  } catch {
    // 照用原本嗰份
  }
  try {
    writeBackups(list);
    localStorage.setItem(SAVE_KEY, json);
  } catch {
    return false;
  }
  frozen = true;
  return true;
}

setInterval(save, 1000);
window.addEventListener('beforeunload', save);
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && save());
