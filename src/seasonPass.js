// ❄️ SEASON PASS + SEASONAL SHOP（Issue #25 第 2 階段，小朋友：「NEXT ADD THE NEW SEASONAL PASS!!!! … MAKE A BUTTON LIKE THE SEE PETS
//    BUT ITS FOR THE SEASONAL PASS ONE AND THERE WILL BE ANIMATED UI'S」）
// - 數值：src/data/seasonPass.js（PASS_TIERS、SEASON_XP、WINTER_CHALLENGES、SEASON_SHOP）；進度：src/seasonXp.js
// - 面板 'season'（3 個分頁）：🎫 Pass（30 個 tier，橫向捲）、📋 Challenges（舊 Daily Quests + 冬天 Challenge）、🛒 Shop（🌸 Snowy Petals）
// - 季節開緊（SEASON_ON = WINTER_EVENT_ON）：J 掣／📜 掣 = 開呢個面板（Quests 搬咗入 Challenges）；右邊多一粒 ❄️ PASS 掣
//
// main.js：
//   const season = createSeasonPass({ play, popup, announce, equipRanger, cosmetics })
//   season.setToggle((k) => togglePanel(k));  season.open('pass' | 'challenges' | 'shop')

import { equipPlotSkin } from './plotSkins.js'; // 🌌 Aurora Plot skin → Plot Skins chooser
import { state, save } from './state.js';
import { SEASON_NAME as W_NAME, SEASON_SHOP as W_SHOP, SHARD_PACK, GOLDEN_PRESENT, WINTER_CHALLENGES as W_CHALS, WINTER_CHALLENGE_PETALS as W_CHAL_PETALS } from './data/seasonPass.js';
import { SNOWY_PETALS_MAX } from './data/winter.js';
import { SEASON_ON, SEASON_CFG, MAX_TIER, passState, tierOf, tierProgress, addSeasonXp, onSeason } from './seasonXp.js';
import { petalsLeft } from './winterCurrency.js';
import { giveWinterReward as W_GIVE, rewardText as W_TEXT, rewardEmoji as W_EMOJI } from './winterEvent.js';
import { NY_SEASON_NAME, NY_SHOP, NY_CHALLENGE_STARS, NY_TITLE, NY_GRAND_TIERS } from './data/newYear.js'; // 🎆 Issue #41：Season 2
import { RANGER_SKINS } from './skins.js'; // 🐉 2027-01-02：Pass 格用 3D 護林員相
import { findTrail } from './data/luck.js';
import { plotSkinSwatch } from './plotSkins.js';
import { mutationInfo } from './data/animals.js';
import { giveNyReward, nyRewardText, nyRewardEmoji } from './newYearRewards.js';

// 🎆 Issue #41：兩季共用呢個面板 —— NY = 1 月嘅 🎆 New Year Season（✨ Wish Stars），否則 = ❄️ Winter Season 1（🌸 Snowy Petals）
const NY = SEASON_CFG.kind === 'newyear';
const SEASON_NAME = NY ? NY_SEASON_NAME : W_NAME;
const XP_PER_TIER = SEASON_CFG.xpPerTier;
const PASS_TIERS = SEASON_CFG.tiers;
const SEASON_XP = SEASON_CFG.xp;
const SEASON_SHOP = NY ? NY_SHOP : W_SHOP;
const WINTER_CHALLENGES = SEASON_CFG.challenges;
const WINTER_CHALLENGE_PETALS = NY ? NY_CHALLENGE_STARS : W_CHAL_PETALS;
const giveWinterReward = NY ? giveNyReward : W_GIVE;
const rewardText = NY ? nyRewardText : W_TEXT;
const rewardEmoji = NY ? nyRewardEmoji : W_EMOJI;
const TITLE = NY ? NY_TITLE : 'Frostfall Champion';
const SEASON_EMOJI = NY ? '🎆' : '❄️';
const CUR = NY ? { key: 'wishStars', emoji: '✨', name: 'Wish Stars' } : { key: 'snowyPetals', emoji: '🌸', name: 'Snowy Petals' };
import { todayQuests, questText, claimQuest } from './quests.js';
import { petPic } from './animalPics.js';
import { rangerSkinPic } from './skinPics.js';
import { findAnimal } from './data/animals.js';
import { gearPic } from './gearArt.js';
import { extraPanels, renderHotbar } from './hud.js';
import { adminExtras } from './adminPanel.js';
import { short as fmt } from './format.js';

const $ = (id) => document.getElementById(id);

const CSS = `
#panel[data-kind="season"] .card.wide {
  width: min(980px, calc(100vw - 24px)); max-height: calc(100vh - 40px); max-height: calc(100dvh - 40px); color: #eaf6ff; padding: 0 18px 18px;
  background: radial-gradient(120% 40% at 50% 0%, rgba(79, 195, 247, 0.35) 0%, rgba(79, 195, 247, 0) 70%), linear-gradient(170deg, #12304f 0%, #0c1f38 55%, #071324 100%);
  border: 3px solid rgba(179, 229, 252, 0.55); box-shadow: 0 0 0 3px rgba(0,0,0,0.35), 0 0 40px rgba(79,195,247,0.25), 0 12px 0 rgba(0,0,0,0.25), 0 24px 60px rgba(0,0,0,0.55);
  scrollbar-color: rgba(179,229,252,0.35) transparent; animation: sp-in 0.35s cubic-bezier(.2,1.3,.4,1);
}
@keyframes sp-in { from { transform: translateY(18px) scale(0.96); opacity: 0; } to { transform: none; opacity: 1; } }
#panel[data-kind="season"] #panel-title { position: relative; overflow: hidden; color: #fff; border-bottom-color: #01579b;
  background: linear-gradient(100deg, #0277bd, #00acc1 30%, #7c4dff 60%, #00bfa5 85%, #0277bd); background-size: 300% 100%; animation: sp-aurora 9s linear infinite; text-shadow: 0 2px 0 rgba(0,0,0,0.35); }
@keyframes sp-aurora { from { background-position: 0% 0; } to { background-position: 300% 0; } }
#panel[data-kind="season"] #panel-title::after { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: 0.8;
  background-image: radial-gradient(2px 2px at 10% 20%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 30% 70%, #fff 50%, transparent 51%), radial-gradient(3px 3px at 55% 35%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 75% 80%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 90% 25%, #fff 50%, transparent 51%);
  background-size: 260px 60px; animation: sp-snow 6s linear infinite; }
@keyframes sp-snow { from { background-position: 0 -60px; } to { background-position: 40px 60px; } }
#panel[data-kind="season"] #panel-close { background: linear-gradient(180deg, #4fc3f7, #0288d1); box-shadow: 0 4px 0 #01579b; color: #fff; }
.sp-head { display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: center; margin: 4px 0 12px; }
.sp-badge { position: relative; width: 74px; height: 74px; border-radius: 50%; display: grid; place-items: center; text-align: center; line-height: 1;
  background: radial-gradient(circle at 35% 30%, #e1f5fe, #4fc3f7 45%, #01579b); border: 3px solid #fff; box-shadow: 0 0 22px rgba(79,195,247,0.7), inset 0 -6px 10px rgba(0,0,0,0.25); color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,0.4); }
.sp-badge small { display: block; font-size: 11px; font-weight: 800; letter-spacing: 1px; }
.sp-badge b { font-size: 30px; }
.sp-badge.up { animation: sp-bump 0.7s cubic-bezier(.2,1.8,.4,1); }
@keyframes sp-bump { 0% { transform: scale(0.6) rotate(-10deg); } 100% { transform: none; } }
.sp-name { font-weight: 900; font-size: 18px; letter-spacing: 1px; color: #e1f5fe; }
.sp-name span { display: block; font-size: 12px; font-weight: 700; color: #90caf9; letter-spacing: 0; margin-top: 2px; }
.sp-bar { position: relative; height: 18px; margin-top: 8px; border-radius: 9px; background: rgba(0,0,0,0.4); border: 2px solid rgba(179,229,252,0.6); overflow: hidden; }
.sp-bar i { position: absolute; inset: 0 auto 0 0; border-radius: 7px; background: linear-gradient(90deg, #4fc3f7, #b388ff, #69f0ae); box-shadow: 0 0 12px #4fc3f7; transition: width 0.6s ease; }
.sp-bar i::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,0.65) 50%, transparent 70%); background-size: 200% 100%; animation: sp-shine 2.2s linear infinite; }
@keyframes sp-shine { from { background-position: 200% 0; } to { background-position: -100% 0; } }
.sp-bar em { position: absolute; inset: 0; display: grid; place-items: center; font-style: normal; font-size: 11px; font-weight: 900; text-shadow: 0 1px 2px #000; }
.sp-wallet { display: flex; flex-direction: column; gap: 6px; align-items: flex-end; }
.sp-chip { padding: 4px 12px; border-radius: 999px; font-weight: 900; white-space: nowrap; background: rgba(255,255,255,0.08); border: 2px solid rgba(248,187,208,0.7); box-shadow: 0 0 10px rgba(248,187,208,0.25); }
.sp-chip.cane { border-color: rgba(255,138,128,0.7); box-shadow: 0 0 10px rgba(255,138,128,0.2); }
.sp-chip small { font-weight: 700; color: #b0bec5; }
.sp-tabs { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin: 0 0 12px; }
.sp-tabs button { position: relative; font: inherit; font-weight: 900; font-size: 15px; padding: 8px 18px; border-radius: 999px; cursor: pointer; color: #cfe8ff; background: rgba(255,255,255,0.07); border: 2px solid rgba(179,229,252,0.35); margin: 0; }
.sp-tabs button.on { color: #06243f; background: linear-gradient(180deg, #e1f5fe, #81d4fa); border-color: #fff; box-shadow: 0 0 14px rgba(129,212,250,0.7); }
.sp-tabs button .dot { position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; border-radius: 9px; background: #ff5252; color: #fff; font-size: 11px; line-height: 18px; padding: 0 4px; box-shadow: 0 0 8px #ff5252; }
.sp-track-wrap { position: relative; }
.sp-track { display: flex; gap: 10px; overflow-x: auto; padding: 8px 4px 14px; scroll-snap-type: x proximity; scrollbar-color: rgba(179,229,252,0.4) transparent; }
.sp-tier { flex: 0 0 128px; scroll-snap-align: center; position: relative; border-radius: 16px; padding: 30px 8px 10px; text-align: center; min-height: 176px; display: flex; flex-direction: column; align-items: center; gap: 6px;
  background: linear-gradient(170deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03)); border: 2px solid rgba(179,229,252,0.25); animation: sp-pop 0.45s cubic-bezier(.2,1.5,.4,1) both; animation-delay: calc(var(--i) * 25ms); }
@keyframes sp-pop { from { transform: translateY(14px) scale(0.85); opacity: 0; } to { transform: none; opacity: 1; } }
.sp-tier .n { position: absolute; top: 6px; left: 50%; transform: translateX(-50%); font-size: 12px; font-weight: 900; padding: 2px 10px; border-radius: 999px; background: rgba(0,0,0,0.35); color: #b3e5fc; white-space: nowrap; }
.sp-tier .pic { width: 70px; height: 70px; display: grid; place-items: center; font-size: 40px; line-height: 1; }
.sp-tier .pic .pet-pic, .sp-tier .pic .gear-pic { width: 70px; height: 70px; }
.sp-tier .r { font-size: 11.5px; font-weight: 800; line-height: 1.2; min-height: 2.4em; color: #e3f2fd; }
.sp-tier button { margin: auto 0 0; font: inherit; font-weight: 900; font-size: 13px; padding: 5px 14px; border-radius: 999px; cursor: pointer; border: 2px solid #fff; color: #06243f; background: linear-gradient(180deg, #fff59d, #ffca28); box-shadow: 0 0 14px rgba(255,213,79,0.8); }
.sp-tier .st { margin-top: auto; font-size: 12px; font-weight: 900; color: #78909c; }
.sp-tier.done { background: linear-gradient(170deg, rgba(105,240,174,0.16), rgba(105,240,174,0.04)); border-color: rgba(105,240,174,0.55); }
.sp-tier.done .st { color: #69f0ae; }
.sp-tier.ready { border-color: #ffd54f; box-shadow: 0 0 18px rgba(255,213,79,0.45); animation: sp-pop 0.45s cubic-bezier(.2,1.5,.4,1) both, sp-glow 1.2s ease-in-out infinite alternate; animation-delay: calc(var(--i) * 25ms), 0s; }
@keyframes sp-glow { from { box-shadow: 0 0 8px rgba(255,213,79,0.35); } to { box-shadow: 0 0 24px rgba(255,213,79,0.85); } }
.sp-tier.locked { filter: saturate(0.6); opacity: 0.8; }
.sp-tier.big { border-width: 3px; border-color: #b388ff; background: linear-gradient(170deg, rgba(179,136,255,0.25), rgba(79,195,247,0.06)); }
.sp-tier.now .n { background: #4fc3f7; color: #06243f; }
.sp-tier.pet .n { background: linear-gradient(90deg, #7c4dff, #00b8d4); color: #fff; }
.sp-tier.grand { flex-basis: 200px; border: 3px solid transparent; background: linear-gradient(170deg, #1d1446, #0b2440) padding-box, linear-gradient(120deg, #69f0ae, #40c4ff, #b388ff, #ff80ab, #69f0ae) border-box; background-size: 100% 100%, 300% 300%; animation: sp-pop 0.45s cubic-bezier(.2,1.5,.4,1) both, sp-grand 4s linear infinite; box-shadow: 0 0 26px rgba(179,136,255,0.55); }
@keyframes sp-grand { from { background-position: 0 0, 0% 50%; } to { background-position: 0 0, 300% 50%; } }
.sp-tier.grand .n { background: linear-gradient(90deg, #ffd54f, #ff80ab); color: #3a0a24; }
.sp-tier.grand .pic { width: 110px; height: 110px; }
.sp-tier.grand .pic .pet-pic { width: 110px; height: 110px; }
.sp-tier.grand .r { font-size: 12.5px; color: #fff59d; }
.sp-name .sp-title, .st-name .st-title { display: inline-block; letter-spacing: 0; font-size: 12px; margin-top: 0; color: #3a0a24; }
.st-title { display: inline-block; vertical-align: middle; margin-left: 8px; font-size: 13px; padding: 2px 10px; border-radius: 999px; color: #3a0a24; background: linear-gradient(90deg, #ffd54f, #ff80ab, #b388ff); box-shadow: 0 0 12px rgba(255,213,79,0.6); }
.sp-title { display: inline-block; vertical-align: middle; margin-left: 8px; font-size: 13px; padding: 2px 10px; border-radius: 999px; color: #3a0a24; background: linear-gradient(90deg, #ffd54f, #ff80ab, #b388ff); box-shadow: 0 0 12px rgba(255,213,79,0.6); }
.sp-line { height: 6px; margin: -6px 4px 6px; border-radius: 3px; background: rgba(255,255,255,0.1); overflow: hidden; }
.sp-line i { display: block; height: 100%; background: linear-gradient(90deg, #69f0ae, #4fc3f7); }
.sp-row { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin: 6px 0 4px; }
.sp-btn { font: inherit; font-weight: 900; padding: 8px 18px; border-radius: 999px; cursor: pointer; border: 2px solid #fff; color: #06243f; background: linear-gradient(180deg, #fff59d, #ffca28); box-shadow: 0 0 14px rgba(255,213,79,0.6); margin: 0; }
.sp-btn.grey { background: rgba(255,255,255,0.1); color: #b0bec5; border-color: rgba(255,255,255,0.25); box-shadow: none; cursor: default; }
.sp-hint { text-align: center; color: #90caf9; font-size: 12.5px; font-weight: 700; margin: 6px 0 2px; }
.sp-xp { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 8px; }
.sp-xp span { font-size: 11.5px; font-weight: 800; padding: 3px 9px; border-radius: 999px; background: rgba(255,255,255,0.07); border: 1px solid rgba(179,229,252,0.25); }
.sp-chals { display: grid; gap: 10px; }
.sp-chal { display: grid; grid-template-columns: 46px 1fr auto; gap: 12px; align-items: center; padding: 10px 14px; border-radius: 14px; background: linear-gradient(170deg, rgba(255,255,255,0.09), rgba(255,255,255,0.03)); border: 2px solid rgba(179,229,252,0.25); animation: sp-pop 0.4s cubic-bezier(.2,1.5,.4,1) both; animation-delay: calc(var(--i) * 60ms); }
.sp-chal .e { font-size: 30px; text-align: center; }
.sp-chal b { display: block; font-size: 15px; }
.sp-chal small { color: #90caf9; font-weight: 700; }
.sp-chal .pb { height: 10px; margin-top: 6px; border-radius: 5px; background: rgba(0,0,0,0.4); overflow: hidden; }
.sp-chal .pb i { display: block; height: 100%; background: linear-gradient(90deg, #4fc3f7, #69f0ae); }
.sp-chal.done { border-color: #ffd54f; }
.sp-chal.claimed { opacity: 0.6; border-color: rgba(105,240,174,0.5); }
.sp-chal button { font: inherit; font-weight: 900; padding: 6px 14px; border-radius: 999px; cursor: pointer; border: 2px solid #fff; color: #06243f; background: linear-gradient(180deg, #fff59d, #ffca28); margin: 0; }
.sp-chal .ok { font-weight: 900; color: #69f0ae; }
.sp-h { font-size: 13px; font-weight: 900; letter-spacing: 1px; color: #81d4fa; margin: 14px 2px 8px; text-transform: uppercase; }
.sp-shop { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; }
.sp-item { position: relative; border-radius: 16px; padding: 12px 10px 12px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 6px;
  background: linear-gradient(170deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03)); border: 2px solid rgba(179,229,252,0.3); animation: sp-pop 0.45s cubic-bezier(.2,1.5,.4,1) both; animation-delay: calc(var(--i) * 30ms); transition: transform 0.15s; }
.sp-item:hover { transform: translateY(-3px); border-color: rgba(179,229,252,0.7); }
.sp-item .pic { width: 84px; height: 84px; display: grid; place-items: center; font-size: 50px; line-height: 1; filter: drop-shadow(0 4px 10px rgba(0,0,0,0.4)); }
.sp-item .pic .pet-pic, .sp-item .pic .gear-pic, .sp-item .pic .skin-pic { width: 84px; height: 84px; }
.sp-item b { font-size: 14.5px; }
.sp-item small { font-size: 11.5px; color: #b3d4ee; min-height: 2.6em; line-height: 1.3; }
.sp-item .tag { position: absolute; top: 8px; right: 8px; font-size: 10px; font-weight: 900; padding: 2px 7px; border-radius: 999px; background: #7c4dff; color: #fff; }
.sp-item.top { border-color: #b388ff; background: linear-gradient(170deg, rgba(179,136,255,0.28), rgba(0,229,255,0.06)); box-shadow: 0 0 22px rgba(179,136,255,0.35); }
.sp-item.owned { border-color: rgba(105,240,174,0.6); }
.sp-item button { font: inherit; font-weight: 900; font-size: 14px; padding: 6px 14px; border-radius: 999px; cursor: pointer; border: 2px solid #fff; margin: auto 0 0; color: #3a0a24; background: linear-gradient(180deg, #fce4ec, #f48fb1); box-shadow: 0 0 12px rgba(244,143,177,0.55); }
.sp-item button.green { color: #06301a; background: linear-gradient(180deg, #b9f6ca, #69f0ae); box-shadow: 0 0 12px rgba(105,240,174,0.5); }
.sp-item button.grey { color: #90a4ae; background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.2); box-shadow: none; cursor: default; }
.sp-pop { text-align: center; font-weight: 900; font-size: 16px; color: #fff59d; min-height: 1.4em; margin-top: 10px; text-shadow: 0 2px 0 #000; }
/* 🎆 Issue #41：New Year Season = 金紅色 */
body.season-ny #panel[data-kind="season"] .card.wide { background: radial-gradient(120% 40% at 50% 0%, rgba(255,193,7,0.32) 0%, rgba(255,193,7,0) 70%), linear-gradient(170deg, #4a0d16 0%, #2a0810 55%, #14040a 100%); border-color: rgba(255,213,79,0.6); box-shadow: 0 0 0 3px rgba(0,0,0,0.35), 0 0 40px rgba(255,160,0,0.25), 0 12px 0 rgba(0,0,0,0.25), 0 24px 60px rgba(0,0,0,0.55); }
body.season-ny #panel[data-kind="season"] #panel-title { background: linear-gradient(100deg, #b71c1c, #ff6d00 30%, #ffc107 50%, #e040fb 75%, #b71c1c); background-size: 300% 100%; border-bottom-color: #5d0a00; }
body.season-ny .sp-badge { background: radial-gradient(circle at 35% 30%, #fff8e1, #ffc107 45%, #b71c1c); box-shadow: 0 0 22px rgba(255,193,7,0.7), inset 0 -6px 10px rgba(0,0,0,0.25); }
body.season-ny .sp-bar i { background: linear-gradient(90deg, #ff5252, #ffc107, #e040fb); box-shadow: 0 0 12px #ffc107; }
body.season-ny .sp-tabs button.on { color: #3a0a00; background: linear-gradient(180deg, #fff8e1, #ffd54f); }
body.season-ny .sp-name, body.season-ny .sp-h { color: #ffe9a8; }
body.season-ny .sp-name span, body.season-ny .sp-hint { color: #ffcc80; }
body.season-ny #side-pass-btn { background: radial-gradient(circle at 35% 30%, #fff8e1, #ffc107 55%, #b71c1c) !important; box-shadow: 0 0 16px rgba(255,193,7,0.8), 0 4px 0 rgba(0,0,0,0.25) !important; }
.sp-item.divine, .sp-tier.grand { position: relative; }
.sp-item.divine { border: 3px solid transparent; background: linear-gradient(170deg, #3a1020, #1a0a18) padding-box, linear-gradient(120deg, #ffe27a, #ff5fd2, #40c4ff, #69f0ae, #ffe27a) border-box; background-size: 100% 100%, 300% 300%; animation: sp-pop 0.45s cubic-bezier(.2,1.5,.4,1) both, sp-grand 4s linear infinite; }
#side-pass-btn { position: relative; overflow: visible; background: radial-gradient(circle at 35% 30%, #e1f5fe, #4fc3f7 55%, #0277bd) !important; border-color: #fff !important; box-shadow: 0 0 16px rgba(79,195,247,0.8), 0 4px 0 rgba(0,0,0,0.25) !important; animation: sp-btn 2.6s ease-in-out infinite; }
@keyframes sp-btn { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-4deg) scale(1.05); } }
#side-pass-btn .sp-dot { position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; border-radius: 10px; background: #ff1744; color: #fff; font: 900 12px/20px system-ui, sans-serif; padding: 0 5px; box-shadow: 0 0 10px #ff1744; }
#side-pass-btn .sp-dot:empty { display: none; }
/* 🐉 2027-01-02 Season 2 v2：格仔大啲、3D 相、每格顯示晒全部獎、大獎格金邊 + NEW 牌、攞 Tier 30 有慶祝畫面 */
body.season-ny .sp-tier { flex-basis: 150px; min-height: 214px; padding-top: 32px; }
body.season-ny .sp-tier .pic { width: 92px; height: 92px; position: relative; font-size: 50px; }
body.season-ny .sp-tier .pic .pet-pic, body.season-ny .sp-tier .pic .gear-pic, body.season-ny .sp-tier .pic .skin-pic { width: 92px; height: 92px; }
body.season-ny .sp-tier .pic .skin-pic { border-radius: 14px; background: var(--skin-bg); overflow: hidden; }
body.season-ny .sp-tier .pic .skin-pic img { width: 100%; height: 100%; object-fit: cover; }
body.season-ny .sp-tier .r { font-size: 11.5px; color: #fff3e0; }
body.season-ny .sp-tier .extra { display: flex; gap: 4px; justify-content: center; flex-wrap: wrap; }
body.season-ny .sp-tier .extra span { display: inline-grid; place-items: center; min-width: 30px; height: 30px; padding: 0 4px; border-radius: 9px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,213,79,0.35); font-size: 17px; }
body.season-ny .sp-tier .extra .gear-pic { width: 28px; height: 28px; }
.sp-muts { position: absolute; right: -6px; bottom: -4px; display: flex; gap: 2px; }
.sp-muts b { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; font-size: 15px; background: rgba(0,0,0,0.55); border: 2px solid var(--mc, #ffd54f); box-shadow: 0 0 8px var(--mc, #ffd54f); }
.sp-plot { width: 100%; height: 100%; border-radius: 50%; background-size: cover; background-position: center; border: 4px solid var(--ring, #ffc23d); box-shadow: 0 0 14px var(--ring, #ffc23d), inset 0 0 14px rgba(0,0,0,0.5); display: grid; place-items: center; font-size: 30px; }
.sp-trail { width: 100%; height: 100%; border-radius: 16px; display: grid; place-items: center; font-size: 34px; background: linear-gradient(135deg, var(--t0), var(--t1) 35%, var(--t2) 65%, var(--t3)); box-shadow: 0 0 16px var(--t1); animation: sp-trail 2.4s linear infinite; background-size: 200% 200%; }
@keyframes sp-trail { from { background-position: 0% 50%; } to { background-position: 200% 50%; } }
.sp-coin { width: 100%; height: 100%; border-radius: 50%; display: grid; place-items: center; font-size: 42px; background: radial-gradient(circle at 35% 30%, #fff8e1, #ffca28 45%, #b26a00); box-shadow: 0 0 14px rgba(255,202,40,0.7), inset 0 -5px 8px rgba(0,0,0,0.3); }
.sp-coin.stars { background: radial-gradient(circle at 35% 30%, #f3e5f5, #b388ff 45%, #4a148c); box-shadow: 0 0 14px rgba(179,136,255,0.7), inset 0 -5px 8px rgba(0,0,0,0.3); }
.sp-coin.red { background: radial-gradient(circle at 35% 30%, #ffebee, #ff5252 45%, #7f0000); box-shadow: 0 0 14px rgba(255,82,82,0.7), inset 0 -5px 8px rgba(0,0,0,0.3); }
body.season-ny .sp-tier.star { border: 3px solid #ffc23d; background: linear-gradient(170deg, rgba(255,193,7,0.22), rgba(183,28,28,0.12)); box-shadow: 0 0 16px rgba(255,193,7,0.35); }
body.season-ny .sp-tier.star .n { background: linear-gradient(90deg, #ffd54f, #ff8a65); color: #3a0a00; }
body.season-ny .sp-tier .new { position: absolute; top: -8px; right: -6px; z-index: 2; font-size: 10px; font-weight: 900; padding: 2px 7px; border-radius: 999px; color: #fff; background: #e53935; border: 2px solid #fff; box-shadow: 0 0 8px #ff1744; transform: rotate(8deg); }
body.season-ny .sp-tier.grand { flex-basis: 230px; background: linear-gradient(170deg, #4a0d16, #1a0810) padding-box, linear-gradient(120deg, #ffe27a, #ff5252, #ffc107, #e040fb, #ffe27a) border-box; background-size: 100% 100%, 300% 300%; box-shadow: 0 0 30px rgba(255,193,7,0.6); }
body.season-ny .sp-tier.grand .pic, body.season-ny .sp-tier.grand .pic .pet-pic { width: 130px; height: 130px; }
.sp-cele { position: fixed; inset: 0; z-index: 9000; display: grid; place-items: center; background: radial-gradient(circle at 50% 45%, rgba(255,193,7,0.35), rgba(20,4,10,0.92) 60%); animation: sp-cele-in 0.4s ease; cursor: pointer; overflow: hidden; }
@keyframes sp-cele-in { from { opacity: 0; } to { opacity: 1; } }
.sp-cele .box { position: relative; text-align: center; color: #fff; animation: sp-bump 0.9s cubic-bezier(.2,1.8,.4,1); padding: 0 16px; }
.sp-cele .rays { position: absolute; left: 50%; top: 42%; width: 900px; height: 900px; margin: -450px 0 0 -450px; background: repeating-conic-gradient(rgba(255,213,79,0.22) 0 8deg, transparent 8deg 20deg); animation: sp-spin 14s linear infinite; pointer-events: none; -webkit-mask: radial-gradient(circle, #000 20%, transparent 65%); mask: radial-gradient(circle, #000 20%, transparent 65%); }
@keyframes sp-spin { to { transform: rotate(360deg); } }
.sp-cele .pic { width: min(260px, 60vw); height: min(260px, 60vw); margin: 0 auto; filter: drop-shadow(0 0 30px #ffc107); }
.sp-cele .pic .pet-pic { width: 100%; height: 100%; }
.sp-cele h2 { margin: 10px 0 4px; font-size: clamp(28px, 6vw, 54px); font-weight: 900; letter-spacing: 2px; background: linear-gradient(90deg, #fff59d, #ffc107, #ff8a65, #e040fb, #fff59d); background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: sp-aurora 3s linear infinite; filter: drop-shadow(0 3px 0 rgba(0,0,0,0.5)); }
.sp-cele p { margin: 4px 0; font-size: clamp(14px, 2.4vw, 19px); font-weight: 800; color: #ffe9a8; text-shadow: 0 2px 0 #000; }
.sp-cele small { display: block; margin-top: 14px; font-size: 13px; color: #ffcc80; }
.sp-cele i { position: absolute; width: 10px; height: 10px; border-radius: 50%; left: var(--x); top: var(--y); background: var(--c); box-shadow: 0 0 10px var(--c); animation: sp-boom 1.6s ease-out infinite; animation-delay: var(--d); opacity: 0; }
@keyframes sp-boom { 0% { transform: translate(0,0) scale(0.4); opacity: 1; } 80% { opacity: 1; } 100% { transform: translate(var(--dx), var(--dy)) scale(0.2); opacity: 0; } }
@media (max-width: 600px) {
  body.season-ny .sp-tier { flex-basis: 128px; min-height: 196px; }
  body.season-ny .sp-tier .pic, body.season-ny .sp-tier .pic .pet-pic, body.season-ny .sp-tier .pic .gear-pic, body.season-ny .sp-tier .pic .skin-pic { width: 76px; height: 76px; }
}
@media (max-width: 600px) {
  .sp-head { grid-template-columns: auto 1fr; }
  .sp-wallet { grid-column: 1 / -1; flex-direction: row; justify-content: center; flex-wrap: wrap; }
  .sp-badge { width: 60px; height: 60px; } .sp-badge b { font-size: 24px; }
  .sp-tier { flex-basis: 112px; }
  .sp-shop { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .sp-item .pic { width: 64px; height: 64px; font-size: 40px; } .sp-item .pic .pet-pic, .sp-item .pic .gear-pic, .sp-item .pic .skin-pic { width: 64px; height: 64px; }
}
`;

// ---------- 小工具 ----------
const big = (t) => t === MAX_TIER || t % 10 === 0;
function rewardPic(r) {
  if (r.gear) return gearPic(r.gear);
  if (r.pet) {
    if (!r.mut) return petPic(r.pet);
    const muts = r.mut.split('+').map((m) => mutationInfo(m)).filter(Boolean);
    return `${petPic(r.pet)}<span class="sp-muts">${muts.map((m) => `<b style="--mc:${m.color}" title="${m.name}">${m.emoji}</b>`).join('')}</span>`;
  }
  if (NY) {
    if (r.ranger) {
      const sk = RANGER_SKINS.find((x) => x.id === r.ranger);
      if (sk) return rangerSkinPic(sk);
    }
    if (r.plotSkin) {
      const sw = plotSkinSwatch(r.plotSkin);
      if (sw) return `<div class="sp-plot" style="--ring:${sw.ring};background-image:url(${sw.url})"></div>`;
    }
    if (r.trail) {
      const c = findTrail(r.trail)?.colors || ['#fff', '#ffc107', '#ff5252', '#e040fb'];
      return `<div class="sp-trail" style="--t0:${c[0]};--t1:${c[1 % c.length]};--t2:${c[2 % c.length]};--t3:${c[3 % c.length]}">🔥</div>`;
    }
    if (r.stars) return '<div class="sp-coin stars">✨</div>';
    if (r.income) return '<div class="sp-coin red">🧧</div>';
    if (r.money) return '<div class="sp-coin">💰</div>';
    if (r.title) return '<div class="sp-coin">🏆</div>';
  }
  return `<span>${rewardEmoji(r)}</span>`;
}
// 🐉 格入面第 2、3 樣獎嘅細圖示
const extraPic = (r) => (r.gear ? gearPic(r.gear) : rewardEmoji(r));
// 🎆 係咪「⭐ 大獎格」（新寵物／護林員／地塊／trail）
const starTier = (t) => NY && NY_GRAND_TIERS.includes(t) && t !== MAX_TIER;
function itemPic(it) {
  if (it.kind === 'pet') return petPic(it.pet);
  if (it.kind === 'gear') return gearPic(it.gear);
  return `<span>${it.emoji}</span>`;
}
const CHAL_EMOJI = { rescue: '🐾', right: '🧠', pets: '💗', train: '🏃', upgrade: '⬆️', money: '💰', jump: '🦘', present: '🎁', trainWin: '🚂', calendar: '🎄', chest: '🧰', tundraRescue: '❄️', resList: '📜', resDeliver: '🧙', machinePet: '💗', shopBuy: '🏪' };
function ownsItem(it) {
  if (it.kind === 'ranger') return (state.ownedRanger || []).includes(it.skin);
  if (it.kind === 'trail') return (state.trails || []).includes(it.trail);
  if (it.kind === 'bossSkin' || it.kind === 'cosmetic') return !!state[it.key];
  if (it.kind === 'pet') return !!it.once && !!passState().bought[it.id]; // 🐧🦊 而家買得好多次
  return false;
}
const claimable = (p = passState()) => {
  let n = 0;
  for (let t = 1; t <= tierOf(p.xp); t++) if (!p.claimed.includes(t)) n++;
  return n;
};
const chalReady = () => todayQuests().filter((q) => !q.claimed && q.progress >= q.n).length + passState().winter.filter((c) => !c.claimed && c.progress >= c.n).length;

export function createSeasonPass({ play = () => {}, popup = () => {}, announce = () => {}, equipRanger = () => {}, cosmetics = null } = {}) {
  const stub = { on: false, open() {}, setToggle() {}, update() {} };
  if (!SEASON_ON) return stub;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  let tab = 'pass';
  let toggle = () => {};
  let lastTier = tierOf(passState().xp);
  let popText = '';

  // ---- 右邊 ❄️ PASS 掣（同 🐾／⏱️ 一行）----
  const btn = document.createElement('button');
  btn.id = 'side-pass-btn';
  btn.className = 'side-btn';
  btn.title = 'Season Pass (J)';
  btn.innerHTML = `${SEASON_EMOJI}<kbd>J</kbd><span class="sp-dot"></span>`;
  if (NY) document.body.classList.add('season-ny');
  btn.addEventListener('click', () => open('pass'));
  $('side-buttons')?.prepend(btn);

  function header() {
    const p = passState();
    const t = tierOf(p.xp);
    const pct = Math.round(tierProgress(p.xp) * 100);
    const into = t >= MAX_TIER ? XP_PER_TIER : p.xp % XP_PER_TIER;
    const up = t > lastTier ? ' up' : '';
    lastTier = t;
    const nChal = chalReady();
    const nTier = claimable(p);
    return `<div class="sp-head"><div class="sp-badge${up}"><div><small>TIER</small><b>${t}</b></div></div>
      <div><div class="sp-name">${SEASON_EMOJI} ${SEASON_NAME}${(state.titles || []).includes(TITLE) ? `<span class="sp-title">🏆 ${TITLE}</span>` : ''}<span>Play to earn ⭐ Season XP · ${t >= MAX_TIER ? 'MAX TIER! 🏆' : `${fmt(into)} / ${fmt(XP_PER_TIER)} XP to Tier ${t + 1}`}</span></div>
        <div class="sp-bar"><i style="width:${pct}%"></i><em>⭐ ${fmt(p.xp)} XP</em></div></div>
      <div class="sp-wallet">${NY ? `<span class="sp-chip">✨ ${fmt(state.wishStars || 0)} <small>Wish Stars</small></span><span class="sp-chip cane">📜 ${fmt(state.nyRes?.total || 0)} <small>lists</small></span>` : `<span class="sp-chip">🌸 ${fmt(state.snowyPetals || 0)} <small>(${fmt(petalsLeft())} more this season)</small></span><span class="sp-chip cane">🍭 ${fmt(state.candyCanes || 0)}</span>`}</div></div>
      <div class="sp-tabs"><button data-sp-tab="pass" class="${tab === 'pass' ? 'on' : ''}">🎫 Pass${nTier ? `<span class="dot">${nTier}</span>` : ''}</button><button data-sp-tab="challenges" class="${tab === 'challenges' ? 'on' : ''}">📋 Challenges${nChal ? `<span class="dot">${nChal}</span>` : ''}</button><button data-sp-tab="shop" class="${tab === 'shop' ? 'on' : ''}">🛒 Seasonal Shop</button></div>`;
  }

  function passHtml() {
    const p = passState();
    const t = tierOf(p.xp);
    const cards = PASS_TIERS.map((rewards, i) => {
      const tier = i + 1;
      const got = p.claimed.includes(tier);
      const ready = !got && tier <= t;
      const grand = tier === MAX_TIER;
      const star = starTier(tier);
      const cls = `${got ? 'done' : ready ? 'ready' : 'locked'}${big(tier) && !grand && !NY ? ' big' : ''}${star ? ' star' : ''}${grand ? ' grand' : ''}${rewards[0].pet ? ' pet' : ''}${tier === t + 1 ? ' now' : ''}`;
      const foot = got ? '<span class="st">✔ Claimed</span>' : ready ? `<button data-sp-claim="${tier}">🎁 Claim</button>` : `<span class="st">🔒 ${fmt(tier * XP_PER_TIER)} XP</span>`;
      const label = tier === MAX_TIER ? '🏆 GRAND PRIZE · TIER 30' : `${big(tier) || star ? '⭐ ' : rewards[0].pet ? '🐾 ' : ''}TIER ${tier}`;
      const isNew = NY && star && (rewards[0].ranger || rewards[0].plotSkin || rewards[0].trail);
      const extra = NY && rewards.length > 1 ? `<div class="extra">${rewards.slice(1).map((r) => `<span title="${rewardText(r)}">${extraPic(r)}</span>`).join('')}</div>` : '';
      return `<div class="sp-tier ${cls}" style="--i:${i}" data-sp-tier="${tier}">${isNew ? '<span class="new">NEW</span>' : ''}<span class="n">${label}</span><div class="pic">${rewardPic(rewards[0])}</div>${extra}<div class="r">${rewards.map(rewardText).join(' + ')}</div>${foot}</div>`;
    }).join('');
    const n = claimable(p);
    return `<div class="sp-track-wrap"><div class="sp-track" id="sp-track">${cards}</div><div class="sp-line"><i style="width:${(Math.min(p.xp, MAX_TIER * XP_PER_TIER) / (MAX_TIER * XP_PER_TIER)) * 100}%"></i></div></div>
      <div class="sp-row">${n ? `<button class="sp-btn" data-sp-claimall="1">🎁 Claim all (${n})</button>` : '<button class="sp-btn grey" disabled>Keep playing to reach the next tier!</button>'}</div>
      <div class="sp-xp">${NY ? `<span>📜 Resolution list +${SEASON_XP.resList}</span><span>🧙 Wishing Master request +${SEASON_XP.resDeliver}</span><span>🐾 Rescue +${SEASON_XP.rescue}</span><span>🧠 Right answer +${SEASON_XP.quizRight}</span><span>💗 Machine pet +${SEASON_XP.machinePet}</span><span>🧰 Chest +${SEASON_XP.chest}</span><span>📋 Challenge +${SEASON_XP.challenge}</span><span>🏪 Dragon Plaza shop buy +${SEASON_XP.shopBuy}</span><span>🌠 Wish +${SEASON_XP.wish}</span><span>📋 Challenges give ✨ too!</span>` : `<span>🐾 Rescue +${SEASON_XP.rescue}</span><span>🧠 Right answer +${SEASON_XP.quizRight}</span><span>💗 Machine pet +${SEASON_XP.machinePet}</span><span>🎁 Parade present +${SEASON_XP.present}</span><span>🚂 Holly Train +${SEASON_XP.trainWin}</span><span>🎄 Calendar +${SEASON_XP.calendar}</span><span>🧰 Chest +${SEASON_XP.chest}</span><span>📋 Challenge +${SEASON_XP.challenge}</span>`}</div>
      <div class="sp-pop" id="sp-pop">${popText}</div>`;
  }

  function challengesHtml() {
    const p = passState();
    const row = (kind, i, c, text, reward) => {
      const done = c.progress >= c.n;
      const cls = c.claimed ? 'claimed' : done ? 'done' : '';
      const end = c.claimed ? '<span class="ok">✔ Done</span>' : done ? `<button data-sp-chal="${kind}" data-i="${i}">🎁 Claim</button>` : `<span class="ok" style="color:#90caf9">${fmt(c.progress)}/${fmt(c.n)}</span>`;
      return `<div class="sp-chal ${cls}" style="--i:${i + (kind === 'w' ? 3 : 0)}"><span class="e">${CHAL_EMOJI[c.id] || '⭐'}</span><div><b>${text}</b><small>${reward}</small><div class="pb"><i style="width:${Math.min(100, (c.progress / c.n) * 100)}%"></i></div></div>${end}</div>`;
    };
    const q = todayQuests().map((c, i) => row('q', i, c, questText(c), `🎟️ ${c.reward} Skin Tokens + ⭐ ${SEASON_XP.challenge} XP`)).join('');
    const w = p.winter.map((c, i) => row('w', i, c, WINTER_CHALLENGES.find((x) => x.id === c.id).text.replace('{n}', fmt(c.n)).replace('{s}', c.n === 1 ? '' : 's'), `${CUR.emoji} ${WINTER_CHALLENGE_PETALS} ${CUR.name} + ⭐ ${SEASON_XP.challenge} XP`)).join('');
    const now = new Date();
    const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const left = Math.max(0, mid - now);
    return `<div class="sp-h">📜 Daily Challenges</div><div class="sp-chals">${q}</div>
      <div class="sp-h">${NY ? '🎆 New Year Challenges' : '❄️ Winter Challenges'}</div><div class="sp-chals">${w}</div>
      <p class="sp-hint">New challenges in ${Math.floor(left / 3600000)}h ${Math.floor((left % 3600000) / 60000)}m. (The old 📜 Daily Quests live here during the season!)</p>
      <div class="sp-pop" id="sp-pop">${popText}</div>`;
  }

  function shopHtml() {
    const p = passState();
    const petals = state[CUR.key] || 0;
    const cards = SEASON_SHOP.map((it, i) => {
      const owned = ownsItem(it);
      let b;
      if (owned) {
        if (it.kind === 'ranger') b = state.rangerSkin === it.skin ? '<button class="grey" disabled>✔ Wearing</button>' : `<button class="green" data-sp-use="${it.id}">👕 Wear</button>`;
        else if (it.kind === 'trail') b = state.trail === it.trail ? `<button class="grey" data-sp-use="${it.id}">✔ On (take off)</button>` : `<button class="green" data-sp-use="${it.id}">✨ Equip</button>`;
        else if (it.key === 'auroraPlot') b = '<button class="grey" disabled>✔ Yours! Equip at 🎨 Plot Skins</button>'; // 🎨 一個地方換皮膚（小朋友 2026-11-30）
        else if (it.kind === 'cosmetic') b = state[`${it.key}On`] ? `<button class="grey" data-sp-use="${it.id}">✔ On (turn off)</button>` : `<button class="green" data-sp-use="${it.id}">✨ Turn on</button>`;
        else b = `<button class="grey" disabled>✔ ${it.kind === 'bossSkin' ? 'Yours! (E at a Boss)' : 'Yours!'}</button>`;
      } else b = petals >= it.cost ? `<button data-sp-buy="${it.id}">${CUR.emoji} ${fmt(it.cost)}</button>` : `<button class="grey" disabled>${CUR.emoji} ${fmt(it.cost)}</button>`;
      const times = !it.once && p.bought[it.id] ? ` · bought ${p.bought[it.id]}` : '';
      return `<div class="sp-item${it.cost >= 1000 ? ' top' : ''}${it.pet && findAnimal(it.pet)?.rarity === 'Divine' ? ' divine' : ''}${owned ? ' owned' : ''}" style="--i:${i}">${it.extra ? '<span class="tag">NEW</span>' : ''}<div class="pic">${itemPic(it)}</div><b>${it.name}</b><small>${it.text}${times}</small>${b}</div>`;
    }).join('');
    return `<p class="sp-hint">${NY ? '✨ Wish Stars come from the Pass, New Year Challenges, 🧙 Wishing Master requests and the 📜 Resolution Track!' : `🌸 Snowy Petals come from the Pass, Winter Challenges, Santa Parade presents and the Christmas Calendar. You can get ${fmt(SNOWY_PETALS_MAX)} this season - choose wisely!`}</p>
      <div class="sp-shop">${cards}</div><div class="sp-pop" id="sp-pop">${popText}</div>`;
  }

  const html = () => `${header()}${tab === 'shop' ? shopHtml() : tab === 'challenges' ? challengesHtml() : passHtml()}`;
  extraPanels.season = [`${SEASON_EMOJI} Season Pass`, html, 'J'];

  function rerender(keepScroll = true) {
    if ($('panel').dataset.kind !== 'season') return;
    const track = $('sp-track');
    const sx = track?.scrollLeft;
    const card = $('panel').querySelector('.card');
    const sy = card?.scrollTop;
    $('panel-body').innerHTML = html();
    if (keepScroll) {
      if ($('sp-track') && sx != null) $('sp-track').scrollLeft = sx;
      if (card) card.scrollTop = sy;
    }
  }
  function scrollToNow() {
    const track = $('sp-track');
    if (!track) return;
    const p = passState();
    const firstReady = PASS_TIERS.findIndex((_, i) => !p.claimed.includes(i + 1) && i + 1 <= tierOf(p.xp));
    const target = firstReady >= 0 ? firstReady + 1 : Math.min(MAX_TIER, tierOf(p.xp) + 1);
    const el = track.querySelector(`[data-sp-tier="${target}"]`);
    if (el) track.scrollLeft = el.offsetLeft - track.clientWidth / 2 + el.clientWidth / 2;
  }
  function open(which = 'pass') {
    tab = which;
    popText = '';
    if ($('panel').dataset.kind !== 'season') toggle('season');
    else rerender(false);
    requestAnimationFrame(scrollToNow);
  }

  function claimTier(tier) {
    const p = passState();
    if (p.claimed.includes(tier) || tier > tierOf(p.xp)) return null;
    p.claimed.push(tier);
    if (tier === MAX_TIER) state.titles = [...new Set([...(state.titles || []), TITLE])]; // 🏆 稱號（My Stats 個名隔籬）
    return PASS_TIERS[tier - 1].map(giveWinterReward);
  }

  $('panel-body').addEventListener('click', (e) => {
    if ($('panel').dataset.kind !== 'season') return;
    const t = e.target.closest('[data-sp-tab]');
    if (t) {
      tab = t.dataset.spTab;
      popText = '';
      play('click');
      rerender(false);
      if (tab === 'pass') requestAnimationFrame(scrollToNow);
      return;
    }
    const c = e.target.closest('[data-sp-claim]');
    const all = e.target.closest('[data-sp-claimall]');
    if (c || all) {
      const tiers = all ? PASS_TIERS.map((_, i) => i + 1).filter((x) => !passState().claimed.includes(x) && x <= tierOf(passState().xp)) : [Number(c.dataset.spClaim)];
      const texts = tiers.flatMap((x) => claimTier(x) || []);
      if (!texts.length) return;
      save();
      renderHotbar();
      play(tiers.some(big) ? 'tierUp' : 'magic');
      popText = tiers.length > 1 ? `🎁 Claimed ${tiers.length} tiers!` : `🎁 Tier ${tiers[0]}: ${texts.join(' · ')}`;
      if (NY && tiers.includes(MAX_TIER)) celebrate();
      if (tiers.some(big)) announce(`⭐ SEASON PASS TIER ${Math.max(...tiers.filter(big))}! ${PASS_TIERS[Math.max(...tiers.filter(big)) - 1].map(rewardText).join(' + ')}`);
      rerender();
      return;
    }
    const ch = e.target.closest('[data-sp-chal]');
    if (ch) {
      const i = Number(ch.dataset.i);
      if (ch.dataset.spChal === 'q') {
        const got = claimQuest(i);
        if (!got) return;
        addSeasonXp(SEASON_XP.challenge);
        popText = `+${got} 🎟️ Skin Tokens · +${SEASON_XP.challenge} ⭐ XP`;
      } else {
        const w = passState().winter[i];
        if (!w || w.claimed || w.progress < w.n) return;
        w.claimed = true;
        const txt = giveWinterReward(NY ? { stars: WINTER_CHALLENGE_PETALS } : { petals: WINTER_CHALLENGE_PETALS });
        addSeasonXp(SEASON_XP.challenge);
        popText = `${txt} · +${SEASON_XP.challenge} ⭐ XP`;
      }
      save();
      play('ding');
      rerender();
      return;
    }
    const buy = e.target.closest('[data-sp-buy]');
    if (buy) {
      const it = SEASON_SHOP.find((x) => x.id === buy.dataset.spBuy);
      if (!it || ownsItem(it)) return;
      if ((state[CUR.key] || 0) < it.cost) {
        play('wrong');
        popText = `${CUR.emoji} Not enough ${CUR.name} yet!`;
        return rerender();
      }
      state[CUR.key] -= it.cost;
      const p = passState();
      p.bought[it.id] = (p.bought[it.id] || 0) + 1;
      popText = buyItem(it);
      save();
      renderHotbar();
      play(it.once ? 'magic' : 'coin');
      if (it.once) announce(`${SEASON_EMOJI} ${popText}`);
      rerender();
      return;
    }
    const use = e.target.closest('[data-sp-use]');
    if (use) {
      const it = SEASON_SHOP.find((x) => x.id === use.dataset.spUse);
      if (!it) return;
      if (it.kind === 'ranger') {
        state.rangerSkin = it.skin;
        equipRanger(it.skin);
      } else if (it.kind === 'trail') state.trail = state.trail === it.trail ? null : it.trail;
      else if (it.kind === 'cosmetic') {
        state[`${it.key}On`] = !state[`${it.key}On`];
        applyCosmetics();
      }
      save();
      play('upgrade');
      rerender();
    }
  });

  // 🏆 Tier 30 慶祝（DOM + CSS，冇新 WebGL）：光芒 + 煙花點 + Hydra 相 + 稱號；撳一下／8 秒收
  function celebrate() {
    document.querySelector('.sp-cele')?.remove();
    const el = document.createElement('div');
    el.className = 'sp-cele';
    const cols = ['#ffd54f', '#ff5252', '#e040fb', '#40c4ff', '#69f0ae', '#fff59d'];
    let dots = '';
    for (let b = 0; b < 6; b++) {
      const x = 10 + Math.random() * 80;
      const y = 10 + Math.random() * 60;
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const d = 60 + Math.random() * 50;
        dots += `<i style="--x:${x}%;--y:${y}%;--c:${cols[(b + k) % cols.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--d:${(b * 0.27).toFixed(2)}s"></i>`;
      }
    }
    const top = PASS_TIERS[MAX_TIER - 1];
    el.innerHTML = `<div class="rays"></div>${dots}<div class="box"><div class="pic">${rewardPic(top[0])}</div><h2>🏆 ${TITLE.toUpperCase()}!</h2><p>You finished the ${SEASON_EMOJI} ${SEASON_NAME}!</p><p>${top.map(rewardText).join(' + ')}</p><small>Tap anywhere to continue</small></div>`;
    el.addEventListener('click', () => el.remove());
    document.body.appendChild(el);
    play('tierUp');
    setTimeout(() => play('magic'), 600);
    setTimeout(() => el.remove(), 9000);
  }

  function applyCosmetics() {
    cosmetics?.setFrozenTraining?.(!!(state.frozenTraining && state.frozenTrainingOn));
  }

  function buyItem(it) {
    if (it.kind === 'gear') return giveWinterReward({ gear: it.gear, n: it.n || 1 });
    if (it.kind === 'boost') return giveWinterReward({ boost: it.boost, minutes: it.minutes });
    if (it.kind === 'pet') return giveWinterReward({ pet: it.pet });
    if (it.kind === 'trail') return giveWinterReward({ trail: it.trail });
    if (it.kind === 'shardPack') return giveWinterReward({ gear: SHARD_PACK[Math.floor(Math.random() * SHARD_PACK.length)], n: 1 });
    if (it.kind === 'ranger') {
      const txt = giveWinterReward({ ranger: it.skin });
      state.rangerSkin = it.skin;
      equipRanger(it.skin);
      return txt;
    }
    if (it.kind === 'bossSkin') {
      state[it.key] = true;
      return `${it.emoji} ${it.name.toUpperCase()} unlocked! Walk up to a Boss and press E`;
    }
    if (it.key === 'auroraPlot') {
      state.auroraPlot = true;
      equipPlotSkin('aurora'); // 買完即刻著；之後去 🎨 Plot Skins 牌換
      return `${it.emoji} ${it.name} is on! Change your Safety Zoo look any time at the 🎨 PLOT SKINS sign`;
    }
    if (it.kind === 'cosmetic') {
      state[it.key] = true;
      state[`${it.key}On`] = true;
      applyCosmetics();
      return `${it.emoji} ${it.name} is on! (Turn it off here any time)`;
    }
    if (it.kind === 'present') {
      const total = GOLDEN_PRESENT.reduce((s, x) => s + x.weight, 0);
      let r = Math.random() * total;
      const g = GOLDEN_PRESENT.find((x) => (r -= x.weight) < 0) || GOLDEN_PRESENT[0];
      if (g.kind === 'canes') return `🎁 ${giveWinterReward({ canes: g.min + Math.floor(Math.random() * (g.max - g.min + 1)) })}`;
      if (g.kind === 'royalChest') return `🎁 ${giveWinterReward({ gear: 'royalChest', n: g.n })}`;
      if (g.kind === 'boost') return `🎁 ${giveWinterReward({ boost: 'all', minutes: g.minutes })}`;
      if (g.kind === 'shard') return `🎁 ${giveWinterReward({ gear: 'shard_present', n: 1 })}`;
      if (g.kind === 'oldShard') return `🎁 ${giveWinterReward({ gear: SHARD_PACK[Math.floor(Math.random() * SHARD_PACK.length)], n: 1 })}`;
      return `🎁 ${giveWinterReward({ pet: 'Festive Reindeer' })}`;
    }
    return '❄️';
  }

  // ---- 升 tier／完成 Challenge：提示 ----
  onSeason((e) => {
    if (e.type === 'tier') {
      announce(`⭐ SEASON PASS TIER ${e.tier}! Press J to claim your reward`);
      play('tierUp');
    } else if (e.type === 'challenge') {
      popup(`${SEASON_EMOJI} Challenge complete! Press J to claim`);
      play('ding');
    }
    rerender();
  });

  // 🔐 控制面板（🎉 Events → ❄️ Season Pass）
  adminExtras.season = {
    info: () => ({ xp: passState().xp, tier: tierOf(passState().xp) }),
    setTier: (t) => {
      passState().xp = Math.max(0, Math.min(MAX_TIER, t)) * XP_PER_TIER;
      save();
    },
    addXp: (n) => (addSeasonXp(n), save()),
    reset: () => {
      state.seasonPass = null;
      passState();
      save();
    },
    open: () => open('pass'),
  };

  let dotT = 0;
  applyCosmetics();
  return {
    on: true,
    open,
    setToggle(fn) {
      toggle = fn;
    },
    applyCosmetics,
    celebrate, // 🏆 測試用
    // 每格：右邊掣紅點（有嘢領）
    update(dt) {
      dotT -= dt;
      if (dotT > 0) return;
      dotT = 0.5;
      const n = claimable() + chalReady();
      const d = btn.querySelector('.sp-dot');
      const t = n ? String(n) : '';
      if (d.textContent !== t) d.textContent = t;
    },
  };
}
