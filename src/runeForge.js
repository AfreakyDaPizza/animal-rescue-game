// 🔮 ICE FORGE：RUNE 階段（小朋友 Issue #38）—— 將所有嘢駁埋：
//   ❄️ Ice Forge 大門撳 E（iceForge.js forge.onEnter）→ 傳送入大廳（runeForgeHall.js）→ 🗿 Rune Giant 嘅大鐵砧撳 E → 🔨 打鐵面板
//   🌌 Rune Sky（runeSky.js）：每個鐘 :50，跌符文 + 🔮 RUNE 變異
//   🗿 Mini Rune Golems（runeGolems.js）：50 款（揀主符文 + 樣 = 一定係嗰隻），一次一隻跟住你，每隻一個加成
//   🔨 Sacrifice Anvil（大廳右邊）：揀寵物送返大自然（問兩次）→ 🏏 Frost Slap Bat／🏏 Rune Bonk Bat／🧤 Frost Fling Glove／🪢 Leash
//      每樣最多 1 個（有咗 = 寵物退返俾你）；🪢 Leash 全遊戲最多 1 條（Special's Stall 都係）
//      手上揸住：runeForge.gearInteraction(pos, gear)（main.js 叫）→ 🏏 摑（sacrificeGear.js createSlap）／🧤 飛返 Hub（ctx.fling = main.js plasmaSmash）
// 數值／價錢：src/data/runeForge.js（小朋友改得）
//
// 用法（main.js）：
//   const runeForge = createRuneForge({ scene, camera, play, popup, announce, placePlayer, flash, isWalkable, rescue, refreshPlot,
//                                       togglePanel, renderHotbar, equipRanger, gymForge: gymRuins.forge, bosses, fling, borrow })
//   runeForge.interaction(pos)（E 掣）；runeForge.update(dt, time, pos, { visible })；runeForge.applySky(sky.uniforms)
//   runeForge.gearInteraction(pos, gear)（🏏🧤 手上揸住）；runeForge.slapHeadStart(w)（借動物：Boss 多俾幾秒）
// 測試（DEV）：game.runes.startSky() / .give(100) / .golem() / .allGolems() / .go() / .drop(10) / .open('golems')

import { state, save } from './state.js';
import { extraPanels, panelKind } from './hud.js';
import { addSounds } from './sound.js';
import { adminExtras } from './adminPanel.js';
import { extraIndexTabs, indexHtml } from './indexPanel.js';
import { isIceForgeOpen } from './iceForge.js';
import { addGear, gearCount, takeGear, hitKey, hitVerb } from './data/gears.js';
import { petPic } from './animalPics.js';
import { itemMoney, mutationList, mutationInfo } from './data/animals.js';
import { rarityInfo, RARITIES } from './data/balance.js';
import { nearestAnimal } from './animals.js';
import { stunBoss } from './bosses.js';
import { short } from './format.js';
import { SPECIAL_STALL } from './data/tame.js';
import { createSlap } from './sacrificeGear.js';
import { gearIcon } from './gearArt.js';
import { plotSkinSwatch } from './plotSkins.js';
import { rangerSkinPic } from './skinPics.js';
import { RANGER_SKINS } from './skins.js';
import { buildForgeHall } from './runeForgeHall.js';
import { createRuneSky, runeSave, runeTotal, runeSkyStatus } from './runeSky.js';
import { buildGolem, createGolemFollowers, golemSave, golemsOwned, forgeGolem, equipGolem, unequipGolem, golemPic, golemBoostSummary, applyGolemBoosts, golemPct, isWildGolem } from './runeGolems.js';
import { TRADE_GOLEMS } from './data/villageTrade.js'; // 🛒 Issue #41：Village Trade 嘅新 Golem（喺 Dimension 村買）
import { HUB_SPAWN } from './hubShape.js';
import { FORGE_ARRIVE, FORGE_EXIT, GIANT_ANVIL, SACRIFICE_SPOT, GOLEM_PEDESTAL, inForgeHall } from './runeForgeShape.js';
import { RUNES, RUNE_IDS, runeInfo, FORGE_RECIPES, forgeRecipe, RUNE_CHEST_PER_SKY, RUNE_SKY_MINUTE, RUNE_SKY_MINUTES, GOLEMS, GOLEM_EQUIP_MAX, GOLEM_FORGE_COST, GOLEM_BOOSTS, GOLEM_MATERIAL_NAMES, GOLEM_SHAPES, golemInfo, golemCost, SACRIFICE_RECIPES, sacrificeRecipe, SLAP, SLAP_BOSS_COOLDOWN } from './data/runeForge.js';

const $ = (id) => document.getElementById(id);

// ---------- 聲 ----------
addSounds({
  rune_wood: (t, { tone }) => { tone(392, t, 0.18, { type: 'triangle', vol: 0.22 }); tone(587, t + 0.07, 0.25, { type: 'triangle', vol: 0.18 }); },
  rune_copper: (t, { tone }) => { tone(523, t, 0.18, { type: 'triangle', vol: 0.22 }); tone(784, t + 0.07, 0.28, { type: 'sine', vol: 0.18 }); },
  rune_iron: (t, { tone }) => { tone(659, t, 0.2, { type: 'square', vol: 0.08 }); tone(988, t + 0.06, 0.3, { type: 'sine', vol: 0.18 }); },
  rune_clay: (t, { tone, noise }) => { noise(t, 0.08, { vol: 0.12, freq: 700 }); tone(440, t + 0.03, 0.25, { type: 'sine', vol: 0.2 }); },
  rune_icy: (t, { arp }) => arp(t, [1047, 1319, 1568, 2093], 0.06, { type: 'sine', vol: 0.16 }),
  runeLand: (t, { tone, noise }) => { noise(t, 0.12, { vol: 0.12, freq: 500 }); tone(880, t + 0.04, 0.4, { type: 'sine', vol: 0.06, slide: 1.5 }); },
  slap: (t, { tone, noise }) => { noise(t, 0.07, { vol: 0.5, freq: 2600, type: 'highpass' }); tone(320, t, 0.16, { type: 'triangle', vol: 0.22, slide: 0.5 }); }, // 🏏
  clang: (t, { tone, noise }) => { tone(1250, t, 0.25, { type: 'square', vol: 0.05 }); tone(1870, t, 0.35, { type: 'sine', vol: 0.08 }); noise(t, 0.1, { vol: 0.16, freq: 3000, type: 'highpass' }); },
  clangBig: (t, { tone, noise, arp }) => {
    tone(90, t, 0.6, { type: 'sine', vol: 0.4, slide: 0.5 });
    noise(t, 0.5, { vol: 0.4, freq: 400 });
    tone(1250, t, 0.5, { type: 'square', vol: 0.07 });
    arp(t + 0.15, [784, 988, 1175, 1568], 0.07, { type: 'triangle', vol: 0.15 });
  },
});

// ---------- 面板 CSS ----------
const CSS = `
#panel[data-kind="runeForge"] .card.wide { width: min(1000px, calc(100vw - 24px)); max-height: calc(100dvh - 40px); color: #eaf2ff;
  background: radial-gradient(120% 45% at 50% 0%, rgba(110,123,255,.5), rgba(110,123,255,0) 70%), linear-gradient(170deg, #1b2450 0%, #10163a 55%, #0a0e26 100%);
  border: 3px solid rgba(143,233,255,.55); box-shadow: 0 0 0 3px rgba(0,0,0,.35), 0 0 40px rgba(110,123,255,.45), 0 24px 60px rgba(0,0,0,.55); }
#panel[data-kind="runeForge"] #panel-title { background: linear-gradient(180deg, #6e7bff 0%, #3949ab 100%); border-bottom-color: #1a237e; text-shadow: 0 0 10px #8fe9ff, 0 3px 0 rgba(0,0,0,.3); }
#panel[data-kind="runeForge"] #panel-close { background: linear-gradient(180deg, #4e5fb0, #2d3a80); box-shadow: 0 4px 0 #151d4a; border: 1px solid rgba(255,255,255,.25); }
.rf button { font: inherit; cursor: pointer; margin: 0; }
.rf-top { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; align-items: center; }
.rf-pill { display: inline-flex; align-items: center; gap: 5px; background: rgba(0,0,0,.35); border: 2px solid var(--c, #8fe9ff); border-radius: 999px; padding: 3px 11px; font-weight: 800; font-size: 15px; }
.rf-pill b { font-variant-numeric: tabular-nums; }
.rf-sky { margin-left: auto; border-color: #b388ff; }
.rf-sky.on { background: linear-gradient(90deg, rgba(110,123,255,.6), rgba(24,255,255,.35)); animation: rf-glow 1.2s ease-in-out infinite alternate; }
@keyframes rf-glow { from { box-shadow: 0 0 6px #8fe9ff; } to { box-shadow: 0 0 18px #8fe9ff; } }
.rf-say { background: rgba(0,0,0,.28); border-left: 5px solid #8fe9ff; border-radius: 10px; padding: 7px 11px; margin-bottom: 9px; line-height: 1.35; }
.rf-tabs { display: flex; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }
.rf-tabs button { flex: 1 1 120px; background: rgba(255,255,255,.07); color: #cfd8ff; border: 2px solid rgba(255,255,255,.14); border-radius: 12px; padding: 7px 8px; font-weight: 800; }
.rf-tabs button.active { background: linear-gradient(180deg, #6e7bff, #3949ab); color: #fff; border-color: #8fe9ff; box-shadow: 0 0 12px rgba(143,233,255,.5); }
.rf h4 { margin: 12px 0 6px; font-size: 16px; color: #8fe9ff; letter-spacing: .5px; }
.rf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(176px, 1fr)); gap: 9px; }
.rf-card { position: relative; background: linear-gradient(160deg, rgba(255,255,255,.09), rgba(255,255,255,.03)); border: 2px solid rgba(143,233,255,.25); border-radius: 14px; padding: 8px; display: flex; flex-direction: column; gap: 5px; text-align: center; }
.rf-card.owned { border-color: #69f0ae; }
.rf-card.can { border-color: #8fe9ff; box-shadow: 0 0 12px rgba(143,233,255,.35); }
.rf-card b { font-size: 15px; }
.rf-card p { margin: 0; font-size: 12.5px; color: #b9c6ea; line-height: 1.3; flex: 1; }
.rf-ico { height: 74px; display: flex; align-items: center; justify-content: center; font-size: 46px; border-radius: 12px; background: radial-gradient(circle at 50% 40%, rgba(143,233,255,.25), rgba(0,0,0,.15)); }
.rf-ico img { max-height: 72px; max-width: 100%; }
.rf-ico.plot { background-size: cover; background-position: center; border: 3px solid var(--ring); }
.rf-ico.plot span { filter: drop-shadow(0 2px 3px #000); }
.rf-ico.skin .skin-pic { width: auto; height: 74px; margin: 0; border: 0; background: none; }
.rf-cost { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; }
.rf-cost span { background: rgba(0,0,0,.35); border-radius: 8px; padding: 1px 6px; font-weight: 800; font-size: 13px; }
.rf-cost span.short { color: #ff8a80; }
.rf-card button { width: 100%; border: 0; border-radius: 10px; padding: 7px; font-weight: 900; color: #fff; background: linear-gradient(180deg, #ffb74d, #f57c00); box-shadow: 0 3px 0 #a84300; }
.rf-card button.grey { background: rgba(255,255,255,.12); box-shadow: none; color: #b0bcd9; cursor: default; }
.rf-card button.ok { background: linear-gradient(180deg, #69f0ae, #00a152); box-shadow: 0 3px 0 #00692f; }
.rf-tag { position: absolute; top: 6px; right: 6px; font-size: 11px; font-weight: 900; background: #ff4081; color: #fff; border-radius: 6px; padding: 1px 6px; }
.rf-boosts { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
.rf-boosts span { background: rgba(105,240,174,.15); border: 1px solid #69f0ae; border-radius: 8px; padding: 2px 8px; font-weight: 700; font-size: 13px; }
.rf-golems { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 7px; }
.rf-golem { background: rgba(255,255,255,.05); border: 2px solid rgba(255,255,255,.1); border-radius: 12px; padding: 5px; text-align: center; font-size: 12px; display: flex; flex-direction: column; gap: 3px; }
.rf-golem.have { border-color: var(--gc); }
.rf-golem.on { box-shadow: 0 0 12px var(--gc); background: rgba(143,233,255,.12); }
.rf-golem b { font-size: 12.5px; line-height: 1.15; }
.rf-golem small { color: #b9c6ea; }
.rf-golem button { border: 0; border-radius: 8px; padding: 4px; font-weight: 800; color: #fff; background: linear-gradient(180deg, #6e7bff, #3949ab); }
.rf-golem button.grey { background: rgba(255,255,255,.14); }
.golem-pic { height: 84px; display: flex; align-items: center; justify-content: center; border-radius: 10px; background: radial-gradient(circle at 50% 55%, color-mix(in srgb, var(--gc) 35%, transparent), rgba(0,0,0,.2) 70%); font-size: 36px; }
.golem-pic img { max-height: 84px; }
.golem-pic.locked img { filter: brightness(0) opacity(.55); }
.rf-soon { text-align: center; padding: 26px 12px; font-size: 17px; line-height: 1.5; background: rgba(0,0,0,.25); border-radius: 14px; border: 2px dashed rgba(255,213,79,.5); }
.rf-tabs button { position: relative; }
.rf-build { display: grid; grid-template-columns: 1fr 210px 210px; gap: 10px; align-items: stretch; }
@media (max-width: 760px) { .rf-build { grid-template-columns: 1fr 1fr; } .rf-build-pick { grid-column: 1 / -1; } }
.rf-build-pick h4 { margin: 4px 0 6px; font-size: 14px; }
.rf-chips { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 6px; }
#panel .rf .rf-chips button { margin: 0; box-shadow: none; text-transform: none; width: auto; background: rgba(255,255,255,.08); color: #dfe6ff; border: 2px solid rgba(255,255,255,.16); border-radius: 999px; padding: 4px 10px; font-weight: 800; font-size: 13px; }
#panel .rf .rf-chips button.active { background: rgba(143,233,255,.22); border-color: var(--c, #8fe9ff); color: #fff; box-shadow: 0 0 10px var(--c, #8fe9ff); }
.rf-ico.big { height: 110px; }
.rf-ico.big .golem-pic { height: 108px; width: 100%; }
.rf-ico.big .golem-pic img { max-height: 108px; }
.rf-sac-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
.rf-sac-head b { display: inline-flex; align-items: center; gap: 6px; font-size: 18px; }
.rf-sac-head b img { height: 36px; }
.rf-sac-head span { margin-left: auto; font-weight: 800; }
.rf-sac-head button, .rf-confirm button, .rf-go { border: 0; border-radius: 10px; padding: 7px 14px; font-weight: 900; color: #fff; background: linear-gradient(180deg, #ffb74d, #f57c00); box-shadow: 0 3px 0 #a84300; }
.rf-sac-head button.grey, .rf-confirm button.grey, .rf-go.grey { background: rgba(255,255,255,.14); box-shadow: none; color: #cfd8ff; }
.rf-pets { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 7px; max-height: 46vh; overflow-y: auto; padding: 2px; }
#panel .rf .rf-pet { margin: 0; min-width: 0; text-transform: none; letter-spacing: 0; box-shadow: none; cursor: pointer; position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; background: rgba(255,255,255,.06); border: 2px solid color-mix(in srgb, var(--rc) 55%, transparent); border-radius: 12px; padding: 5px; color: #eaf2ff; font-size: 12px; }
.rf-pet .pet-pic { width: 100%; height: 70px; margin: 0; }
.rf-pet b { font-size: 12.5px; line-height: 1.1; }
.rf-pet small { color: #b9c6ea; }
#panel .rf .rf-pet.on { border-color: #ffd54f; background: rgba(255,213,79,.18); box-shadow: 0 0 12px rgba(255,213,79,.6); }
.rf-pet i { position: absolute; top: 4px; right: 6px; font-style: normal; font-weight: 900; color: #1b5e20; background: #69f0ae; border-radius: 999px; padding: 0 6px; }
.rf-sac-foot { position: sticky; bottom: -2px; margin-top: 10px; padding: 8px 0 2px; background: linear-gradient(180deg, rgba(10,14,38,0), #0d1230 30%); text-align: center; }
.rf-go { font-size: 17px; padding: 10px 22px; }
.rf-confirm { background: rgba(105,240,174,.12); border: 2px solid #69f0ae; border-radius: 12px; padding: 9px; line-height: 1.4; }
.rf-confirm.red { background: rgba(255,82,82,.15); border-color: #ff5252; }
.rf-confirm div { display: flex; gap: 8px; justify-content: center; margin-top: 7px; flex-wrap: wrap; }
#rune-sky-bar { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 60px); transform: translateX(-50%); z-index: 6; pointer-events: none;
  display: flex; align-items: center; gap: 8px; padding: 4px 14px; border-radius: 999px; font: 800 15px/1.25 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #eaf2ff;
  background: linear-gradient(90deg, rgba(26,35,126,.88), rgba(49,27,146,.85)); border: 2px solid #8fe9ff; box-shadow: 0 0 16px rgba(143,233,255,.55); text-shadow: 0 1px 2px #000; white-space: nowrap; }
#rune-sky-bar[hidden], #hud-stats #hud-runes-box[hidden] { display: none !important; }
#rune-sky-bar .rs-t { color: #8fe9ff; font-variant-numeric: tabular-nums; }
#rune-sky-bar .rs-r { display: inline-flex; gap: 7px; }
body.mobile #rune-sky-bar { font-size: 11px; padding: 2px 9px; top: calc(env(safe-area-inset-top, 0px) + 46px); gap: 5px; }
body.in-movie #rune-sky-bar, body.fishing #rune-sky-bar, body.in-rodeo #rune-sky-bar { visibility: hidden; }
`;

// ctx：見上面「用法」
export function createRuneForge(ctx) {
  const { scene, camera, play = () => {}, popup = () => {}, announce = () => {} } = ctx;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  runeSave();
  golemSave();
  applyGolemBoosts();
  const rf = () => {
    if (!state.runeForge || typeof state.runeForge !== 'object') state.runeForge = {};
    state.runeForge.crafted ??= [];
    return state.runeForge;
  };

  // ---------- 大廳（第一次入先起）----------
  let hall = null;
  const ensureHall = () => {
    if (hall) return hall;
    hall = buildForgeHall(scene, { buildGolem });
    hall.onClang = (big, d) => {
      if (big) play('clangBig');
      else if (d < 22) play('clang');
    };
    return hall;
  };

  // ---------- 天空 ----------
  const sky = createRuneSky({
    scene, camera, play, popup, announce, isWalkable: ctx.isWalkable, rescue: ctx.rescue, refreshPlot: ctx.refreshPlot,
    onRunes: () => renderHudSoon(),
  });

  // ---------- Golem ----------
  const followers = createGolemFollowers(scene);
  followers.sync(camera.position);

  // ---------- 入／出 ----------
  function enter() {
    if (!isIceForgeOpen()) return;
    ensureHall();
    ctx.flash?.();
    ctx.placePlayer(FORGE_ARRIVE.x, 0, FORGE_ARRIVE.z, FORGE_ARRIVE.rotY);
    play('portal');
    if (!rf().visited) {
      rf().visited = true;
      save();
      setTimeout(() => announce('🗿 "HELLO, LITTLE RANGER! I am the RUNE GIANT FORGER! Bring me 🔮 runes from the Rune Sky and I will forge AMAZING things!"'), 700);
    } else popup('❄️ Welcome back to the ICE FORGE! 🔨');
  }
  function leave() {
    ctx.flash?.();
    // Ice Forge 大門外面，望住前院（-z）；未有 Ice Forge 嘅存檔（控制面板直接入）：返 Hub
    if (!ctx.isWalkable || ctx.isWalkable(0, 96.5, 0.5)) ctx.placePlayer(0, 0, 96.5, 0);
    else ctx.placePlayer(HUB_SPAWN.x, 0, HUB_SPAWN.z, 0);
    play('click');
  }
  if (ctx.gymForge) ctx.gymForge.onEnter = enter;

  // ---------- 打鐵 ----------
  let tab = 'forge';
  const owned = (r) => {
    if (r.kind === 'plot') return (state.plotSkinsOwned || []).includes(r.plot);
    if (r.kind === 'ranger') return (state.ownedRanger || []).includes(r.skin);
    if (r.kind === 'bossSkin') return !!state[r.key];
    if (r.kind === 'gear' && r.once) return gearCount(r.gear) > 0;
    return false;
  };
  const afford = (cost) => Object.entries(cost).every(([k, v]) => (state.runes?.[k] || 0) >= v);
  const pay = (cost) => {
    for (const [k, v] of Object.entries(cost)) state.runes[k] -= v;
  };
  const chestLeft = () => {
    const s = runeSkyStatus();
    if (!s.active) return 0;
    if (rf().chestSky !== s.key) return RUNE_CHEST_PER_SKY;
    return Math.max(0, RUNE_CHEST_PER_SKY - (rf().chestN || 0));
  };
  function give(r) {
    if (r.kind === 'plot') {
      state.plotSkinsOwned = [...new Set([...(Array.isArray(state.plotSkinsOwned) ? state.plotSkinsOwned : []), r.plot])];
      return `${r.emoji} ${r.name} unlocked! Equip it at the 🎨 PLOT SKINS sign in your Safety Zoo`;
    }
    if (r.kind === 'ranger') {
      state.ownedRanger = [...new Set([...(state.ownedRanger || ['ranger']), r.skin])];
      state.rangerSkin = r.skin;
      const skin = RANGER_SKINS.find((k) => k.id === r.skin);
      if (skin) ctx.equipRanger?.(skin); // applyRangerSkin 要皮膚 object（唔係 id）
      return `${r.emoji} NEW SKIN: ${r.name}! You are wearing it now (change it at the 🛍️ Skin Shop)`;
    }
    if (r.kind === 'bossSkin') {
      state[r.key] = true;
      return `${r.emoji} ${r.name.toUpperCase()} unlocked! Walk up to a Boss and press E`;
    }
    if (r.kind === 'gear' || r.kind === 'chest') {
      addGear(r.gear, r.n || 1);
      ctx.renderHotbar?.();
      if (r.kind === 'chest') {
        const s = runeSkyStatus();
        if (rf().chestSky !== s.key) {
          rf().chestSky = s.key;
          rf().chestN = 0;
        }
        rf().chestN = (rf().chestN || 0) + 1;
      }
      return `+1 ${r.emoji} ${r.name.replace(' (LIMITED)', '')} (in your 🎒 Gears)`;
    }
    return `${r.emoji} ${r.name}`;
  }
  const inHall = () => inForgeHall(camera.position.x, camera.position.z);
  // 巨人打一鎚（喺大廳入面先睇到；喺出面就即刻）
  function withStrike(fn) {
    if (hall && inHall()) {
      if (panelKind() === 'runeForge') ctx.togglePanel?.('runeForge');
      hall.strike(fn);
    } else fn();
  }
  function forgeItem(id) {
    const r = forgeRecipe(id);
    if (!r) return;
    if (r.once && owned(r)) return popup(`✔ You already have the ${r.name}`);
    if (r.kind === 'chest' && chestLeft() <= 0) return popup(runeSkyStatus().active ? `🧰 No more Rune Chests this Rune Sky! (${RUNE_CHEST_PER_SKY} per Rune Sky)` : '🧰 Rune Chests can only be forged during the 🌌 Rune Sky!');
    if (!afford(r.cost)) {
      play('wrong');
      return popup(`🔮 Not enough runes! You need ${costText(r.cost, true)}`);
    }
    // 即刻扣符文 + 俾嘢 + 存檔（打鐵動畫中途閂網頁／走咗都唔會冇咗），巨人打完先出大字
    pay(r.cost);
    if (r.once) rf().crafted = [...new Set([...rf().crafted, r.id])];
    const msg = give(r);
    save();
    withStrike(() => {
      announce(`🔨 THE RUNE GIANT FORGED: ${r.emoji} ${r.name.replace(' (LIMITED)', '')}!`);
      setTimeout(() => popup(msg), 900);
      play('upgrade');
    });
  }
  // kind = golem id（揀咗物料 + 樣，一定係嗰隻）或者 'mix'（🌈 隨機）
  function forgeGolemNow(kind) {
    const cost = kind === 'mix' ? GOLEM_FORGE_COST.mix : golemCost(kind);
    if (!cost) return;
    if (kind !== 'mix' && golemSave().owned[kind]) return popup(`✔ You already have the ${golemInfo(kind).name}!`);
    if (!afford(cost)) {
      play('wrong');
      return popup(`🔮 Not enough runes! You need ${costText(cost, true)}`);
    }
    pay(cost);
    const res = forgeGolem(kind); // 即刻入存檔；佢由鐵砧跳出嚟嗰下先跟住你
    save();
    withStrike(() => {
      const g = golemInfo(res.id);
      const from = hall && inHall() ? { x: GIANT_ANVIL.x + 3.4, z: GIANT_ANVIL.z - 1.6, y: 3.4 } : null;
      followers.sync(camera.position, from);
      const b = GOLEM_BOOSTS[g.boost];
      announce(res.dupe ? `🗿 ${g.name} again! (You have ${golemSave().owned[g.id]} now)` : `🗿 NEW GOLEM: ${g.name}! ${b.emoji} ${b.text(g.pct)}`);
      play(res.dupe ? 'ding' : 'tierUp');
      if (!res.dupe && !golemSave().equipped.includes(g.id)) setTimeout(() => popup('🗿 Another golem is following you. Press Equip in the 🗿 Golems tab to swap!'), 1200);
    });
  }

  // ---------- 面板 ----------
  const costText = (cost, plain = false) => Object.entries(cost).map(([k, v]) => {
    const have = state.runes?.[k] || 0;
    return plain ? `${v} ${runeInfo(k).emoji}` : `<span class="${have >= v ? '' : 'short'}" title="${runeInfo(k).name}">${runeInfo(k).emoji} ${v}</span>`;
  }).join(plain ? ' + ' : '');
  const skyPill = () => {
    const s = runeSkyStatus();
    if (s.active) return `<span class="rf-pill rf-sky on">🌌 RUNE SKY NOW! <b>${fmtLeft(s.left)}</b></span>`;
    if (!isIceForgeOpen()) return '<span class="rf-pill rf-sky">🌌 Rune Sky: after the Ice Forge opens</span>';
    return `<span class="rf-pill rf-sky">🌌 Next Rune Sky: <b>${new Date(s.nextAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</b></span>`;
  };
  const runePills = () => RUNES.map((r) => `<span class="rf-pill" style="--c:${r.glow}" title="${r.name}">${r.emoji} <b>${state.runes?.[r.id] || 0}</b></span>`).join('') + (state.runes?.wild ? `<span class="rf-pill" style="--c:#76ff03" title="Rune of the Wild">🌿 <b>${state.runes.wild}</b></span>` : ''); // 🌿 Issue #41
  function recipeCard(r) {
    const have = r.once && owned(r);
    const limited = r.kind === 'chest';
    const left = limited ? chestLeft() : 1;
    const can = !have && afford(r.cost) && left > 0;
    let ico;
    if (r.kind === 'plot') {
      const sw = plotSkinSwatch(r.plot);
      ico = `<div class="rf-ico plot" style="--ring:${sw?.ring || '#fff'};background-image:url(${sw?.url || ''})"><span>${r.emoji}</span></div>`;
    } else if (r.kind === 'gear' || r.kind === 'chest') ico = `<div class="rf-ico">${gearIcon(r.gear)}</div>`;
    else if (r.kind === 'ranger' && RANGER_SKINS.find((k) => k.id === r.skin)) ico = `<div class="rf-ico skin">${rangerSkinPic(RANGER_SKINS.find((k) => k.id === r.skin))}</div>`;
    else ico = `<div class="rf-ico">${r.emoji}</div>`;
    const btn = have ? '<button class="grey" disabled>✔ You have it</button>'
      : limited && left <= 0 ? `<button class="grey" disabled>${runeSkyStatus().active ? '🧰 Sold out this Rune Sky' : '🌌 Only during the Rune Sky'}</button>`
        : can ? `<button data-rf="forge" data-id="${r.id}">🔨 FORGE!</button>` : '<button class="grey" disabled>🔒 Need more runes</button>';
    return `<div class="rf-card ${have ? 'owned' : can ? 'can' : ''}">${limited ? `<span class="rf-tag">LIMITED ${runeSkyStatus().active ? `${left} left` : ''}</span>` : ''}${ico}<b>${r.name}</b><p>${r.desc}</p><div class="rf-cost">${costText(r.cost)}</div>${btn}</div>`;
  }
  function forgeTab() {
    const skins = FORGE_RECIPES.filter((r) => r.tab === 'skins');
    const gears = FORGE_RECIPES.filter((r) => r.tab === 'gears');
    return `<div class="rf-say">🗿 <b>Rune Giant:</b> "Bring me runes from the 🌌 <b>Rune Sky</b> (every hour at :${String(RUNE_SKY_MINUTE).padStart(2, '0')}, ${RUNE_SKY_MINUTES} minutes) and I will forge them into something AMAZING! BONG BONG! 🔨"</div>
      <h4>🎨 SKINS</h4><div class="rf-grid">${skins.map(recipeCard).join('')}</div>
      <h4>⚙️ GEARS &amp; CHESTS</h4><div class="rf-grid">${gears.map(recipeCard).join('')}</div>`;
  }
  // 🗿 Golem 打鐵台：揀主符文（物料）+ 樣 → 一定係嗰隻（5 × 10 = 50）
  let selMat = 'wood';
  let selShape = 'pebble';
  function golemBuilder() {
    const id = `${selMat}-${selShape}`;
    const g = golemInfo(id);
    const cost = golemCost(id);
    const have = !!golemSave().owned[id];
    const can = !have && afford(cost);
    const b = GOLEM_BOOSTS[g.boost];
    const mats = RUNE_IDS.map((m) => `<button data-rf="mat" data-v="${m}" class="${selMat === m ? 'active' : ''}" style="--c:${runeInfo(m).glow}">${runeInfo(m).emoji} ${GOLEM_MATERIAL_NAMES[m]}</button>`).join('');
    const shapes = GOLEM_SHAPES.map((sh) => {
      const own = golemSave().owned[`${selMat}-${sh.id}`];
      return `<button data-rf="shape" data-v="${sh.id}" class="${selShape === sh.id ? 'active' : ''}">${GOLEM_BOOSTS[sh.boost].emoji} ${sh.name}${own ? ' ✔' : ''}</button>`;
    }).join('');
    const btn = have ? '<button class="grey" disabled>✔ You have this golem</button>'
      : can ? `<button data-rf="golem" data-kind="${id}">🔨 FORGE THIS GOLEM</button>` : '<button class="grey" disabled>🔒 Need more runes</button>';
    const mix = GOLEM_FORGE_COST.mix;
    return `<div class="rf-build">
      <div class="rf-build-pick"><h4>1. MAIN RUNE (what it is made of)</h4><div class="rf-chips">${mats}</div>
        <h4>2. SHAPE (what boost it gives)</h4><div class="rf-chips">${shapes}</div></div>
      <div class="rf-card rf-build-out ${have ? 'owned' : can ? 'can' : ''}"><div class="rf-ico big">${golemPic(id)}</div><b>${g.name}</b><p>${b.emoji} ${b.text(g.pct)}</p><div class="rf-cost">${costText(cost)}</div>${btn}</div>
      <div class="rf-card rf-build-out ${afford(mix) ? 'can' : ''}"><div class="rf-ico big">${golemPic('icy-king', { locked: true })}</div><b>🌈 Mystery Golem</b><p>Cheaper, but it can be ANY of the 50 golems!</p><div class="rf-cost">${costText(mix)}</div>${afford(mix) ? '<button data-rf="golem" data-kind="mix">🎲 FORGE MYSTERY</button>' : '<button class="grey" disabled>🔒 Need more runes</button>'}</div>
    </div>`;
  }
  function golemTab(index = false) {
    const s = golemSave();
    const forgeCards = index ? '' : golemBuilder();
    const boosts = golemBoostSummary();
    const list = GOLEMS.map((g) => {
      const n = s.owned[g.id] || 0;
      const on = s.equipped.includes(g.id);
      const b = GOLEM_BOOSTS[g.boost];
      const color = runeInfo(g.material).glow;
      if (!n) return `<div class="rf-golem" style="--gc:${color}">${golemPic(g.id, { locked: true })}<b>???</b><small>${runeInfo(g.material).emoji} ${GOLEM_MATERIAL_NAMES[g.material]}</small></div>`;
      return `<div class="rf-golem have ${on ? 'on' : ''}" style="--gc:${color}">${golemPic(g.id)}<b>${isWildGolem(g.id) ? '🌿 ' : ''}${g.name.replace(' Golem', '')}</b><small>${b.emoji} ${b.text(golemPct(g.id))}${n > 1 ? ` · x${n}` : ''}</small>
        ${on ? `<button class="grey" data-rf="unequip" data-id="${g.id}">✔ Following</button>` : `<button data-rf="equip" data-id="${g.id}">Equip</button>`}</div>`;
    }).join('');
    // 🛒 Issue #41：Village Trade 嘅 Golem（Krampus' Dimension 村，每個鐘 :05–:20 嘅 🗿 Golem Villager）
    const tradeList = TRADE_GOLEMS.map((g) => {
      const n = s.owned[g.id] || 0;
      const on = s.equipped.includes(g.id);
      const b = GOLEM_BOOSTS[g.boost];
      const color = runeInfo(g.material).glow;
      if (!n) return `<div class="rf-golem" style="--gc:${color}">${golemPic(g.id, { locked: true })}<b>???</b><small>${g.emoji} ${runeInfo(g.material).emoji}</small></div>`;
      return `<div class="rf-golem have ${on ? 'on' : ''}" style="--gc:${color}">${golemPic(g.id)}<b>${isWildGolem(g.id) ? '🌿 ' : ''}${g.name}</b><small>${b.emoji} ${b.text(golemPct(g.id))}${n > 1 ? ` · x${n}` : ''}</small>
        ${on ? `<button class="grey" data-rf="unequip" data-id="${g.id}">✔ Following</button>` : `<button data-rf="equip" data-id="${g.id}">Equip</button>`}</div>`;
    }).join('');
    const tradeOwned = TRADE_GOLEMS.filter((g) => s.owned[g.id] > 0).length;
    return `<div class="rf-say">🗿 <b>Rune Giant:</b> "Put runes in my anvil and I will make you a <b>MINI RUNE GOLEM</b>! There are <b>50</b> different ones. Pick a main rune and a shape: the same runes always make the same golem. One golem follows you, and each one gives you a different boost!"</div>
      ${forgeCards}
      <h4>🗿 YOUR GOLEMS: ${golemsOwned().length}/${GOLEMS.length}</h4>
      <div class="rf-boosts">${boosts.length ? boosts.map((t) => `<span>${t}</span>`).join('') : '<span style="border-color:#90a4ae;background:none">No golem is following you yet</span>'}</div>
      <div class="rf-golems">${list}</div>
      <h4>🛒 VILLAGE TRADE GOLEMS: ${tradeOwned}/${TRADE_GOLEMS.length}</h4>
      <div class="rf-say">🗿 Trade for these with the <b>Golem Villager</b> in Krampus' Dimension (Snowy Village, every hour :05–:20). Give any golem a <b>🌿 Rune of the Wild</b> there to make it bigger and stronger!</div>
      <div class="rf-golems">${tradeList}</div>`;
  }
  // ---------- 🔨 SACRIFICE ANVIL ----------
  // 小朋友：「SACRUFICE PETS TO MAKE BATS AND GEARS THAT SLAP ANIMALS FLING ANIMALS AND YOU CANT MAKE MORE THAN ONE DUPE = RETURN
  //          AND LEASH ASWELL CANNOT STACK」→ 寵物「返大自然」（適齡：唔係殺），每樣最多 1 個，有咗 = 寵物退返
  const rank = (r) => Math.max(0, RARITIES.findIndex((x) => x.name === r));
  const sac = { id: null, chosen: [], step: 0, readyAt: 0 }; // step 0 揀緊、1 問第一次、2 問第二次
  const sacOwned = (r) => gearCount(r.gear) > 0;
  const ridePet = () => (Number.isInteger(state.ridePet) ? state.pets?.[state.ridePet] : null);
  const sacEligible = (r) => (state.pets || []).filter((p) => p !== ridePet() && rank(p.rarity || 'Common') >= rank(r.minRarity))
    .sort((x, y) => itemMoney(x) - itemMoney(y)); // 最平嗰啲排先（唔好唔小心用咗最好嘅寵物）
  function sacCard(r) {
    const have = sacOwned(r);
    const n = sacEligible(r).length;
    const btn = have ? '<button class="grey" disabled>✔ You have it (max 1)</button>'
      : n >= r.pets ? `<button data-rf="sacPick" data-id="${r.id}">🐾 Choose ${r.pets} pets</button>` : `<button class="grey" disabled>🔒 Need ${r.pets} ${r.minRarity}${r.minRarity === 'Common' ? '' : '+'} pets (you have ${n})</button>`;
    return `<div class="rf-card ${have ? 'owned' : n >= r.pets ? 'can' : ''}"><span class="rf-tag" style="background:#455a64">MAX 1</span><div class="rf-ico">${gearIcon(r.gear)}</div><b>${r.name}</b><p>${r.desc}</p>
      <div class="rf-cost"><span style="color:${rarityInfo(r.minRarity).color}">🐾 ${r.pets} × ${r.minRarity}${r.minRarity === 'Common' ? '' : '+'}</span></div>${btn}</div>`;
  }
  function sacPetCard(p) {
    const i = state.pets.indexOf(p);
    const on = sac.chosen.includes(p);
    const muts = mutationList(p).map((m) => mutationInfo(m).emoji).join('');
    return `<button class="rf-pet ${on ? 'on' : ''}" data-rf="sacToggle" data-i="${i}" style="--rc:${rarityInfo(p.rarity || 'Common').color}">${petPic(p.name, { rarity: p.rarity })}
      <b>${p.name}</b><small>${p.rarity || 'Common'} ${muts}</small><small>$${short(itemMoney(p))}/s${p.onPlot ? ' · 🏠 zoo' : ''}</small>${on ? '<i>✔</i>' : ''}</button>`;
  }
  function sacrificeTab() {
    const say = '<div class="rf-say">🔨 <b>Rune Giant:</b> "Give pets to the SACRIFICE ANVIL and they go <b>home to the wild</b> 🌿, leaving their magic behind. I use the magic to forge bats and gears! You can only have <b>ONE</b> of each, and only <b>ONE</b> 🪢 Leash."</div>';
    const r = sacrificeRecipe(sac.id);
    if (!r) return `${say}<div class="rf-grid">${SACRIFICE_RECIPES.map(sacCard).join('')}</div>`;
    const list = sacEligible(r);
    sac.chosen = sac.chosen.filter((p) => list.includes(p));
    const full = sac.chosen.length >= r.pets;
    let bottom;
    if (sac.step === 1) {
      bottom = `<div class="rf-confirm">🌿 These <b>${sac.chosen.length} pets</b> will go home to the wild: <b>${sac.chosen.map((p) => p.name).join(', ')}</b>.<br>Are you sure?
        <div><button data-rf="sacYes1">✔ Yes</button><button class="grey" data-rf="sacNo">✖ No, keep them</button></div></div>`;
    } else if (sac.step === 2) {
      const wait = sac.readyAt > Date.now();
      bottom = `<div class="rf-confirm red">⚠️ Are you REALLY sure? You can NOT get these pets back!
        <div><button data-rf="sacYes2" ${wait ? 'disabled class="grey"' : ''}>🔨 YES, FORGE THE ${r.name.toUpperCase()}!</button><button class="grey" data-rf="sacNo">✖ No, keep them</button></div></div>`;
    } else bottom = full ? `<button class="rf-go" data-rf="sacGo">🔨 FORGE ${r.emoji} ${r.name}</button>` : `<button class="rf-go grey" disabled>Pick ${r.pets - sac.chosen.length} more pet${r.pets - sac.chosen.length === 1 ? '' : 's'}</button>`;
    const shown = list.slice(0, 80);
    return `${say}<div class="rf-sac-head"><button class="grey" data-rf="sacBack">⬅ Back</button><b>${gearIcon(r.gear)} ${r.name}</b><span>Pick <b>${sac.chosen.length}/${r.pets}</b> ${r.minRarity}${r.minRarity === 'Common' ? '' : '+'} pets</span></div>
      <div class="rf-pets">${shown.map(sacPetCard).join('')}</div>${list.length > shown.length ? `<small>Showing your ${shown.length} cheapest pets.</small>` : ''}
      <div class="rf-sac-foot">${bottom}</div>`;
  }
  function doSacrifice() {
    const r = sacrificeRecipe(sac.id);
    if (!r) return;
    const pets = [...sac.chosen];
    sac.id = null;
    sac.chosen = [];
    sac.step = 0;
    // 「YOU CANT MAKE MORE THAN ONE DUPE = RETURN」：有咗就唔整，寵物退返（一隻都冇拎走）
    if (sacOwned(r)) {
      play('wrong');
      return popup(`✔ You already have a ${r.name}! Your pets came right back to you 🐾`);
    }
    const ok = pets.length === r.pets && pets.every((p) => state.pets.includes(p) && p !== ridePet() && rank(p.rarity || 'Common') >= rank(r.minRarity));
    if (!ok) return popup('🐾 Something changed - pick your pets again!');
    let plot = false;
    for (const p of pets) {
      if (p.onPlot) plot = true;
      state.pets.splice(state.pets.indexOf(p), 1);
    }
    addGear(r.gear);
    rf().sacrificed = (rf().sacrificed || 0) + pets.length;
    save();
    if (plot) ctx.refreshPlot?.();
    ctx.renderHotbar?.();
    play('magic');
    const done = () => {
      announce(`🔨 THE RUNE GIANT FORGED: ${r.emoji} ${r.name}!`);
      setTimeout(() => popup(`🌿 ${pets.length} pets went home to the wild. ${r.emoji} ${r.name} is in your 🎒 Gears - put it in your hotbar!`), 900);
      play('upgrade');
    };
    if (hall && inHall()) {
      if (panelKind() === 'runeForge') ctx.togglePanel?.('runeForge');
      hall.sacrificeFx?.();
      setTimeout(() => hall.strike(done), 900);
    } else done();
  }
  // 🪢「LEASH ASWELL CANNOT STACK」：舊存檔多過 1 條 → 留 1 條，其餘退返 🤠 Tame Tokens
  {
    const extra = gearCount('leash') - 1;
    if (extra > 0) {
      for (let i = 0; i < extra; i++) takeGear('leash');
      const price = SPECIAL_STALL.find((x) => x.id === 'leash')?.cost || 0;
      state.tameTokens = (state.tameTokens || 0) + extra * price;
      save();
      setTimeout(() => popup(`🪢 Leashes don't stack any more! You keep 1 and got ${extra * price} 🤠 Tame Tokens back.`), 4000);
    }
  }

  // ---------- 🏏🧤 手上揸住（main.js currentInteraction 叫）----------
  const slapper = createSlap(scene);
  let bossSlapAt = -1e9;
  function panelHtml() {
    const golemN = golemsOwned().length;
    return `<div class="rf"><div class="rf-top">${runePills()}${skyPill()}</div>
      <nav class="rf-tabs"><button data-rf="tab" data-tab="forge" class="${tab === 'forge' ? 'active' : ''}">🔨 Forge</button><button data-rf="tab" data-tab="golems" class="${tab === 'golems' ? 'active' : ''}">🗿 Golems ${golemN}/${GOLEMS.length}</button><button data-rf="tab" data-tab="sacrifice" class="${tab === 'sacrifice' ? 'active' : ''}">🔨 Sacrifice Anvil</button></nav>
      ${tab === 'golems' ? golemTab() : tab === 'sacrifice' ? sacrificeTab() : forgeTab()}</div>`;
  }
  extraPanels.runeForge = ['🗿 RUNE GIANT FORGER', panelHtml, 'E'];
  const rerender = () => {
    if ($('panel').dataset.kind === 'runeForge') {
      const card = $('panel').querySelector('.card');
      const top = card?.scrollTop || 0;
      $('panel-body').innerHTML = panelHtml();
      if (card) card.scrollTop = top;
    }
    if ($('panel').dataset.kind === 'index' && document.querySelector('.rf-golems')) {
      const card = $('panel').querySelector('.card');
      const top = card.scrollTop;
      $('panel-body').innerHTML = indexHtml();
      card.scrollTop = top;
    }
  };
  $('panel-body').addEventListener('click', (e) => {
    const kind = $('panel').dataset.kind;
    if (kind !== 'runeForge' && kind !== 'index') return;
    const b = e.target.closest('button[data-rf]');
    if (!b) return;
    const act = b.dataset.rf;
    if (act === 'tab') {
      tab = b.dataset.tab;
      sac.id = null;
      sac.step = 0;
      play('click');
    } else if (act === 'mat' || act === 'shape') {
      if (act === 'mat') selMat = b.dataset.v;
      else selShape = b.dataset.v;
      play('click');
    } else if (act === 'sacPick') {
      sac.id = b.dataset.id;
      sac.chosen = [];
      sac.step = 0;
      play('click');
    } else if (act === 'sacBack' || act === 'sacNo') {
      if (act === 'sacBack') sac.id = null;
      sac.step = 0;
      play('click');
    } else if (act === 'sacToggle') {
      const p = state.pets[Number(b.dataset.i)];
      const r = sacrificeRecipe(sac.id);
      if (p && r) {
        if (sac.chosen.includes(p)) sac.chosen = sac.chosen.filter((x) => x !== p);
        else if (sac.chosen.length < r.pets) sac.chosen.push(p);
        else popup(`🐾 You only need ${r.pets} pets`);
      }
      sac.step = 0;
      play('click');
    } else if (act === 'sacGo') {
      sac.step = 1;
      play('click');
    } else if (act === 'sacYes1') {
      sac.step = 2;
      sac.readyAt = Date.now() + 1500;
      play('click');
      setTimeout(rerender, 1550); // 1.5 秒後個掣先撳得（免得撳兩下就冇咗）
    } else if (act === 'sacYes2') {
      if (sac.readyAt > Date.now()) return;
      doSacrifice();
    } else if (act === 'forge') forgeItem(b.dataset.id);
    else if (act === 'golem') forgeGolemNow(b.dataset.kind);
    else if (act === 'equip') {
      equipGolem(b.dataset.id);
      followers.sync(camera.position);
      play('upgrade');
      popup(`🗿 ${golemInfo(b.dataset.id).name} is following you!`);
    } else if (act === 'unequip') {
      unequipGolem(b.dataset.id);
      followers.sync(camera.position);
      play('click');
    }
    rerender();
  });
  const openPanel = (t) => {
    if (t) tab = t;
    if (t !== 'sacrifice') sac.id = null;
    if (panelKind() === 'runeForge') rerender(); // 開咗：淨係轉分頁（唔好閂咗佢）
    else ctx.togglePanel?.('runeForge');
  };
  // 📖 Index：🗿 Rune Golems 分頁
  extraIndexTabs.push({
    id: 'golems', icon: '🗿', label: 'Rune Golems', count: () => `${golemsOwned().length}/${GOLEMS.length}`,
    html: () => `<div class="rf">${golemTab(true)}</div>`,
  });

  // ---------- HUD ----------
  let bar = null;
  let hudDirty = true;
  function renderHudSoon() {
    hudDirty = true;
  }
  function renderHud(force = false) {
    const box = $('hud-runes-box');
    const total = runeTotal();
    if (box) {
      box.hidden = !total && !isIceForgeOpen();
      const el = $('hud-runes');
      if (el && el.textContent !== String(total)) el.textContent = String(total);
      box.title = RUNES.map((r) => `${r.emoji} ${r.name}: ${state.runes?.[r.id] || 0}`).join('\n');
    }
    const s = runeSkyStatus();
    const show = (s.active || inHall()) && $('panel').hidden; // 開咗面板就收埋（唔好遮住面板頂）
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'rune-sky-bar';
      bar.hidden = true;
      document.body.appendChild(bar);
    }
    bar.hidden = !show;
    if (show) {
      const head = s.active ? `🌌 RUNE SKY <span class="rs-t">${fmtLeft(s.left)}</span>` : '🔮 Runes';
      const html = `${head}<span class="rs-r">${RUNES.map((r) => `${r.emoji} ${state.runes?.[r.id] || 0}`).join(' ')}${state.runes?.wild ? ` 🌿 ${state.runes.wild}` : ''}</span>`; // 🌿 Issue #41
      if (force || bar.dataset.h !== html) {
        bar.dataset.h = html;
        bar.innerHTML = html;
      }
    }
  }

  // ---------- 🔐 控制面板 ----------
  const api = {
    sky,
    followers,
    get hall() { return hall; },
    enter,
    leave,
    open: openPanel,
    giveRunes(n = 100) {
      const r = runeSave();
      for (const id of RUNE_IDS) r[id] += n;
      save();
      renderHud(true);
      rerender();
    },
    giveGolem() {
      const res = forgeGolem('mix');
      save();
      followers.sync(camera.position);
      return golemInfo(res.id);
    },
    allGolems() {
      const s = golemSave();
      for (const g of GOLEMS) s.owned[g.id] = Math.max(1, s.owned[g.id] || 0);
      save();
      rerender();
    },
    drop(n = 10) {
      const p = camera.position;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 3 + Math.random() * 6;
        sky.spawnDrop(undefined, { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r });
      }
    },
  };
  adminExtras.rune = {
    status: () => ({ sky: runeSkyStatus(), runes: { ...runeSave() }, golems: golemsOwned().length, open: isIceForgeOpen(), early: !!state.iceForgeEarly }),
    admin(v) {
      if (v === 'sky') sky.force();
      if (v === 'skyStop') sky.stop();
      if (v === 'runes') api.giveRunes(100);
      if (v === 'golem') return api.giveGolem();
      if (v === 'allGolems') api.allGolems();
      if (v === 'early') {
        state.iceForgeEarly = !state.iceForgeEarly;
        save();
      }
      if (v === 'go') {
        if (!isIceForgeOpen()) {
          state.iceForgeEarly = true;
          save();
        }
        enter();
      }
      if (v === 'drop') api.drop(12);
      if (v === 'sacGears') for (const r of SACRIFICE_RECIPES) if (!gearCount(r.gear)) addGear(r.gear);
      if (v === 'sacGears') { save(); ctx.renderHotbar?.(); }
      return null;
    },
  };

  // ---------- E 掣 ----------
  api.interaction = (pos) => {
    if (!inForgeHall(pos.x, pos.z)) return null;
    if (Math.abs(pos.x - FORGE_EXIT.x) < 3 && pos.z > FORGE_EXIT.z - 2.2) return { prompt: '<kbd>E</kbd> 🚪 Leave the ICE FORGE', action: leave };
    if (Math.hypot(pos.x - GIANT_ANVIL.x, pos.z - GIANT_ANVIL.z) < 6) return { prompt: '<kbd>E</kbd> 🗿 Talk to the RUNE GIANT FORGER (forge with runes!)', action: () => openPanel('forge') };
    if (Math.hypot(pos.x - (GOLEM_PEDESTAL.x + 1.6), pos.z - GOLEM_PEDESTAL.z) < 3.6) return { prompt: '<kbd>E</kbd> 🗿 Your Mini Rune Golems', action: () => openPanel('golems') };
    if (Math.hypot(pos.x - SACRIFICE_SPOT.x, pos.z - SACRIFICE_SPOT.z) < 4.2) return { prompt: '<kbd>E</kbd> 🔨 SACRIFICE ANVIL: give pets, forge bats &amp; gears', action: () => openPanel('sacrifice') };
    return null;
  };
  // 🏏 Frost Slap Bat／🏏 Rune Bonk Bat／🧤 Frost Fling Glove 揸喺手：附近有野生動物 → E／click
  const SAC_GEARS = ['frostBat', 'runeBat', 'frostGlove'];
  api.isSacGear = (gear) => SAC_GEARS.includes(gear);
  api.slapHeadStart = (w) => slapper.headStart(w);
  api.gearInteraction = (pos, gear) => {
    if (!SAC_GEARS.includes(gear) || !ctx.rescue) return null;
    // 🏏 Rune Bonk Bat：摑追緊你嘅 Boss → 暈
    if (gear === 'runeBat' && ctx.bosses) {
      const b = ctx.bosses.find((x) => x.mode === 'chase' && Math.hypot(pos.x - x.group.position.x, pos.z - x.group.position.z) < Math.max(4, 2.4 * x.group.scale.x));
      if (b) {
        const wait = Math.ceil(SLAP_BOSS_COOLDOWN - (performance.now() / 1000 - bossSlapAt));
        if (wait > 0) return { prompt: `🏏 Your bat needs ${wait}s before it can slap a Boss again!` };
        return { prompt: `<kbd>${hitKey()}</kbd> 🏏 SLAP ${b.info.name}! (dizzy for ${SLAP.runeBat.bossDizzy}s)`, action: () => {
          bossSlapAt = performance.now() / 1000;
          stunBoss(b, SLAP.runeBat.bossDizzy);
          play('slap');
          play('boing');
          announce(`🏏 BONK! ${b.info.name} is dizzy! RUN! 💫`);
        }, hit: true };
      }
    }
    const near = nearestAnimal(ctx.rescue);
    if (near?.needSpeed && state.speed < near.needSpeed) return { prompt: `🤡 You need ${short(near.needSpeed)} Speed to rescue this ${near.animal.name}!` };
    if (gear === 'frostGlove') {
      if (near) return { prompt: `<kbd>${hitKey()}</kbd> 🧤 FLING the ${near.animal.name} all the way to your Hub!`, action: () => {
        ctx.fling?.(near);
        play('crystal');
      }, hit: true };
      return { prompt: `🧤 Walk up to a wild animal, then ${hitVerb()} to FLING it to your Hub!` };
    }
    // 🏏 bats
    if (near && slapper.isDizzy(near)) {
      if (ctx.rescue.carrying) return { prompt: '🙌 Your hands are full - take your animal to the Hub first' };
      return { prompt: `<kbd>E</kbd> 💫 Borrow the dizzy ${near.animal.name} (Boss head start +${slapper.headStart(near)}s!)`, action: () => ctx.borrow?.(near) };
    }
    if (near) return { prompt: `<kbd>${hitKey()}</kbd> 🏏 SLAP the ${near.animal.name}!`, action: () => {
      slapper.slap(near, gear, { isWalkable: ctx.isWalkable, hubZ: HUB_SPAWN.z });
      play('slap');
      play('boing');
      popup(`🏏 SLAP! The ${near.animal.name} is dizzy 💫 Press E to borrow it!`);
    }, hit: true };
    return { prompt: `🏏 Walk up to a wild animal, then ${hitVerb()} to SLAP it!` };
  };
  api.update = (dt, time, pos, { visible = true, feetY = 0, paused = false } = {}) => {
    slapper.update(paused ? 0 : dt, time);
    const inside = inForgeHall(pos.x, pos.z);
    if (inside) ensureHall();
    hall?.update(paused ? 0 : dt, time, pos);
    sky.update(paused ? 0 : dt, time, pos, { inside, feetY });
    followers.update(dt, time, { pos, feetY, yaw: camera.rotation.y, visible });
    if (hudDirty) {
      hudDirty = false;
      renderHud();
    }
  };
  // HUD（數值盒 🔮 + 頂部符文 bar）+ 面板倒數：用 setInterval（開咗面板、遊戲暫停都照更新）
  setInterval(() => {
    renderHud();
    if ($('panel').dataset.kind === 'runeForge' && runeSkyStatus().active) {
      const pill = document.querySelector('.rf-sky b');
      if (pill) pill.textContent = fmtLeft(runeSkyStatus().left);
    }
  }, 300);
  api.applySky = (skyU) => sky.applySky(skyU);
  api.ensureHall = ensureHall; // ❄️ Issue #39 AA 導賞短片（aaForgeTour.js）：未入過都起定大廳
  return api;
}

function fmtLeft(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
