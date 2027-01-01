// 🥚🪽 Fly for Eggs（小朋友 Issue #41）—— 遊戲由呢度開始：起場景、燈、鏡頭，每格更新
// 玩法：喺 Hub 跳上天 → 一朵朵雲咁跳上去 → 拎蛋 → 避開 Boss 跳返落嚟 → 放落地塊孵 → 寵物賺錢 → 買翼／重量／地塊升級
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FFE_TRAILS, WINGS, WEIGHTS, PLOTS, SELL_SECONDS, rarityOf, rarityIndex, BIOMES, GATE_REFILL } from './data/balance.js';
import { PET_EMOJI, PETS } from './data/pets.js';
import { state, save, wipe } from './state.js';
import { money } from './kit.js';
import { HUB_R } from './world.js';
import { buildHub, animateHub, interactables, SPAWN, SPOTS } from './hub.js';
import { createPlot, buildFrame, updatePlot, placeEgg, freeSlots, moneyPerSecond } from './plot.js';
import { createBiomes, updateBiomes, spawnEgg, removeEgg, nearestEgg, refreshEggs, biomeAt, allEggs } from './biomes.js';
import { createBoss, updateBoss, wakeBoss, bossChasing, BOSS_EMOJI } from './boss.js';
import { dayNight, dayNightNow } from './daynight.js';
import { createObstacles, updateObstacles, clearObstacles } from './obstacles.js';
import { eventNow, forceEvent, mutationOf, petMoney, decoratePet, createEventFx, updateEventFx, strike, LOOKS, animateWind } from './mutations.js';
import { animateFireAuras } from '../../src/fireAura.js';
import { claimIndexReward } from './indexRewards.js';
import { reset as profileReset } from './profile.js';
import { setMusicMuted, isMusicMuted } from '../../src/sound.js';
import { setMutationFxHidden, mutationFxHidden } from '../../src/fireAura.js';
import { setMainRenderer } from '../../src/thumbRenderer.js';
import { createUpgradeBoards, updateUpgradeBoards, applyLooks } from './upgrades.js';
import { TRAMPS } from './data/balance.js';
import { applyPlotSkin } from './plot.js';
import { petModel, plotSlots, placePet, inPlot, canPlaceAt, updateGhost } from './plot.js';
import { BAG_MAX, EVENT_HIT_EVERY, EVENT_HIT_CHANCE, WEIGHT_KG_PER_BAR, fallSpeedKg } from './data/balance.js';
import { track, ensureQuests, claim, questText } from './quests.js';
import { createPlayer, updatePlayer, refreshWings, setSkin, setCarry, teleport, maxJumps } from './player.js';
import { setupInput, input, endFrame, isTouch } from './input.js';
import { createSky, updateSky } from './sky.js';
import { createHud, updateHud, setPrompt, toast, banner, openPanel, closePanel, togglePanel, panelOpen, renderPanel, refreshButtons, skinCost } from './ui.js';
import { createTutorial, updateTutorial } from './tutorial.js';
import { createNewYear } from './newYear.js';
// 🐉🎆 新年更新（Issue #41，2027-01-01）：Fly Event、🎆🎇🐉 新變異、🧧 Dragon Shop、📢 Admin Abuse
import './nyPets.js';
import { createFlyEvent, flyEventNow, forceFly, showFlyResult, flyPop, flyHitFlash } from './flyEvent.js';
import { createFireworks } from './fireworks.js';
import { updateAdminAbuse, aaControls, aaRunning } from './adminAbuse.js';
import { ensureNy, buyShopItem, giveFestivalEgg, giveCharm, addTokens } from './nyShop.js';
import { boostMult } from './boosts.js';
import { animateNyAuras } from './nyAuras.js';
import { makeEgg, rollEggKg, ensureKg, kgText, divineBurst } from './eggs.js';
const divineFx = []; // ✨ Divine 孵化光
let divineBannerUntil = 0; // Divine 大字未完唔好俾其他孵化字蓋住
import { buildWings, animateWings } from './wings.js';
import { createWingsUpdate, wingsUpdateDebug, itemLocked, findTrail, isWingsUpdateOpen, COMING_TEXT } from './wingsUpdate.js'; // 🐉☄️ 1 月 9 號 Wings + Trail 更新
import { playIntro } from './intro.js';
import { play, setMusicMood, unlockAudio, toggleMute, isMuted } from '../../src/sound.js';
import { buildGunner } from '../../src/dimension/village.js';
import { createTalk } from '../../src/speechBubble.js';
import { setMergeRenderer, tickAnimalMerge, setAnimalViewer } from '../../src/animalMerge.js';
import { tickMotionMerge, verifyMotionMerges } from '../../src/motionMerge.js';

const sound = (n) => {
  try {
    play(n);
  } catch {
    // 冇聲就算
  }
};

// ---------------- 畫面 ----------------
const LOW = isTouch; // 手機：細啲解像度、冇影，順啲
const renderer = new THREE.WebGLRenderer({ antialias: !LOW, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.25 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = !LOW;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
renderer.domElement.id = 'game';

const scene = new THREE.Scene();
const sky = createSky(scene);
// 環境光貼圖：金屬（翼、地塊）先唔會黑晒（一次過整，之後唔使再計）
{
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pm.dispose();
}
const hemi = new THREE.HemisphereLight(0xdff3ff, 0x5b8a3a, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4dd, 2.2);
sun.castShadow = !LOW;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// ---------------- 世界 ----------------
const hub = buildHub(scene);
const plot = createPlot(scene);
const W = createBiomes(scene);
const forest = W.list[0];
const bosses = W.list.map((B) => createBoss(scene, B));
const bossOf = (id) => bosses.find((b) => b.def.id === id);
let dn = dayNightNow();
let lastDnIdx = dn.idx;
refreshEggs(W, state.jumpPower);
ensureQuests();
const P = createPlayer(scene, innerWidth / innerHeight);
const wingsUpd = createWingsUpdate(scene); // 🐉☄️ 1 月 9 號更新（Trail）
setMergeRenderer(renderer, scene, P.eye);
setMainRenderer(renderer, { share: () => isTouch }); // 📋 Profile 公仔／寵物相：手機借用主 renderer（同 Animal Rescue Issue #30 一樣）
const tutorial = createTutorial(scene);
const obstacles = createObstacles(scene);
const upgrades = createUpgradeBoards(scene, hub);
const efx = createEventFx(scene);
ensureNy();
const fw = createFireworks(scene); // 🎆 天上煙花
const flyF = createFlyEvent(scene, fw); // 🐉 Fly Event
let lastFlyOn = flyEventNow().on;
let aaFinale = false;
let lastEvent = eventNow().kind;
let hitT = 0;
if (!Array.isArray(state.bag)) state.bag = [];
// 🥚 舊蛋／寵物未有 kg：補返
state.indexKg ??= {};
state.slots.forEach((s) => ensureKg(s));
state.bag.forEach((s) => ensureKg(s));
// 🍔 舊存檔（重量以前即刻生效）：直接俾返嗰級嘅最重
if (!state.weightV2) {
  if (state.weight > 1) state.weightKg = WEIGHTS[state.weight - 1].kg;
  state.weightV2 = true;
}

// ✋ 手上揸住嘅寵物（🎒 Bag → Hold）：右手攞住，變異活動會打中佢
function refreshHold() {
  if (P.holdModel) {
    P.holdModel.parent?.removeFromParent();
    P.holdModel = null;
  }
  const pet = state.bag[state.held];
  if (!pet || pet.kind !== 'pet') {
    state.held = -1;
    return;
  }
  const holder = new THREE.Group();
  holder.userData.mmSkip = true; // 唔好俾 Animal Rescue 焊公仔嗰套焊埋
  holder.position.set(0, -0.78, 0.15);
  const m = petModel(pet.name, 0.9);
  holder.add(m);
  P.tp.avatar.arms[1].add(holder);
  m.updateMatrixWorld(true);
  decoratePet(m, pet);
  P.holdModel = m;
}
refreshHold();

// 翼店櫃枱擺幾對翼
const shopWings = [5, 10, 12].map((lv, i) => { // 🐉 1 月 9 號更新：右邊擺 Lv12 Celestial Dragon
  const w = buildWings(lv);
  w.scale.setScalar(lv >= 11 ? 0.3 : 0.42);
  w.position.set(-1.6 + i * 1.6, 0.9, -0.3);
  w.rotation.y = Math.PI;
  hub.wings.userData.props.add(w);
  return w;
});

// 💥 Gunner（Animal Rescue Krampus' Dimension 嗰個）：撳 E → 「help me … we are stuck in an alternate universe」
const gunner = buildGunner();
gunner.g.position.set(SPOTS.gunner.x, 0, SPOTS.gunner.z);
gunner.g.rotation.y = Math.atan2(-SPOTS.gunner.x, -SPOTS.gunner.z) + 0.5;
scene.add(gunner.g);
interactables.push({ id: 'gunner', x: SPOTS.gunner.x, z: SPOTS.gunner.z, r: 4, text: '💥 Talk to Gunner' });
const gunnerTalk = createTalk({ scene, play: sound, blip: 'blip', anchor: () => (P.pos.distanceTo(gunner.g.position) < 14 ? gunner.g.position.clone().add(new THREE.Vector3(0, 3.4, 0)) : null) });
const GUNNER_LINES = ['Psst... over here...', 'Help me...', 'We are stuck in an alternate universe...', "Krampus sent me here too. Collect eggs, get stronger... maybe we can find a way home."];

// ---------------- HUD ----------------
let mode = 'start'; // start | intro | play
const api = {
  click: () => sound('click'),
  sound,
  toggleMute: () => {
    const m = toggleMute();
    refreshButtons();
    return m;
  },
  isMuted,
  mps: () => moneyPerSecond(),
  carrying: () => !!P.carry,
  panelChanged: (open) => {
    if (open && document.pointerLockElement) document.exitPointerLock();
  },
  skipTutorial: () => {
    state.tutorialDone = true;
    toast('🎓 Tutorial skipped');
  },
  act: (a, arg, el) => doAct(a, arg, el),
};
createHud(api);
createNewYear();
refreshButtons();

// ---------------- 動作 ----------------
function spend(cost) {
  if (state.money < cost) {
    toast(`❌ Not enough money (need ${money(cost)})`, '#ff5252');
    sound('wrong');
    return false;
  }
  state.money -= cost;
  return true;
}
function doAct(a, arg) {
  const n = Number(arg);
  switch (a) {
    case 'buyWing':
      if (itemLocked(WINGS[n - 1])) {
        toast(`🔒 ${WINGS[n - 1].name} Wings: ${COMING_TEXT}!`, '#b388ff');
        sound('wrong');
        break;
      }
      if (n === state.wing + 1 && spend(WINGS[n - 1].cost)) {
        state.wing = n;
        refreshWings(P);
        P.jumpsLeft = maxJumps();
        sound('tierUp');
        banner(`🪽 ${WINGS[n - 1].name} Wings!`, `×${WINGS[n - 1].mult} jump · ${WINGS[n - 1].jumps} jumps · max ⚡ ${WINGS[n - 1].maxPower}`, WINGS[n - 1].color);
      }
      break;
    case 'buyWeight':
      if (n === state.weight + 1 && spend(WEIGHTS[n - 1].cost)) {
        state.weight = n;
        applyLooks(upgrades);
        sound('upgrade');
        banner(`🍔 ${WEIGHTS[n - 1].name}!`, `Now you can eat up to ${WEIGHTS[n - 1].kg} kg · stand on the picnic blanket to eat`, '#ffb74d');
      }
      break;
    case 'buyTramp':
      if (TRAMPS[n - 1] && n === (state.tramp || 1) + 1 && spend(TRAMPS[n - 1].cost)) {
        state.tramp = n;
        applyLooks(upgrades);
        sound('tierUp');
        banner(`🤸 ${TRAMPS[n - 1].name} Trampoline!`, `Each bounce fills the ⚡ bar ×${TRAMPS[n - 1].fill}`, '#80d8ff');
      }
      break;
    case 'buyPlot':
      if (n === state.plot + 1 && spend(PLOTS[n - 1].cost)) {
        state.plot = n;
        buildFrame(plot);
        sound('tierUp');
        banner(`🟫 ${PLOTS[n - 1].name} Plot!`, `${PLOTS[n - 1].slots} slots · faster hatching`, '#bcaaa4');
      }
      break;
    case 'buySkin':
      if (state.ownedSkins.includes(arg)) break;
      if ((state.tickets || 0) < skinCost(arg)) {
        toast(`🎟️ Not enough Skin Tickets (need ${skinCost(arg)}). Do your 📜 Quests!`, '#ff5252');
        sound('wrong');
      } else {
        state.tickets -= skinCost(arg);
        state.ownedSkins.push(arg);
        state.skin = arg;
        setSkin(P, arg);
        sound('upgrade');
      }
      break;
    // ---- 🎒 背包 ----
    case 'toBag': {
      const s = state.slots[n];
      if (!s) break;
      if (state.bag.length >= BAG_MAX) {
        toast('🎒 Your bag is full!', '#ff9800');
        break;
      }
      state.bag.push(s);
      state.slots[n] = null;
      sound('pop');
      break;
    }
    case 'toPlot': {
      const it = state.bag[n];
      if (!it) break;
      const idx = it.kind === 'egg' ? placeEgg(it) : placePet(it);
      if (idx < 0) {
        toast('🟫 Your plot is full!', '#ff9800');
        break;
      }
      state.bag.splice(n, 1);
      if (state.held === n) state.held = -1;
      else if (state.held > n) state.held--;
      refreshHold();
      sound('plop');
      break;
    }
    case 'hold':
      state.held = state.held === n ? -1 : n;
      refreshHold();
      sound('click');
      if (state.held >= 0) toast(eventNow().kind ? '✋ Holding your pet out. Wait for the mutation to hit it!' : '✋ Holding your pet. During a 🌟 mutation event it can get hit!', '#ffd54f');
      break;
    case 'storeEgg':
      if (!P.carry || P.pos.y > 3) {
        toast('🎒 You can only put eggs in your bag in the Hub', '#ff9800');
        break;
      }
      if (state.bag.length >= BAG_MAX) break;
      state.bag.push({ kind: 'egg', rarity: P.carry.rarity, biome: P.carry.biome, kg: P.carry.kg, kgP: P.carry.kgP, ...(P.carry.pool ? { pool: P.carry.pool } : {}) });
      setCarry(P, null);
      sound('pop');
      break;
    case 'takeEgg': {
      const it = state.bag[n];
      if (!it || it.kind !== 'egg' || P.carry) break;
      state.bag.splice(n, 1);
      if (state.held > n) state.held--;
      giveEgg(it.rarity, it.biome, ensureKg(it).kg !== undefined ? { kg: it.kg, kgP: it.kgP } : null, it.pool || null);
      break;
    }
    case 'sellBag': {
      const it = state.bag[n];
      if (!it || it.kind !== 'pet') break;
      state.money += petMoney(it) * SELL_SECONDS;
      state.bag.splice(n, 1);
      if (state.held === n) state.held = -1;
      else if (state.held > n) state.held--;
      refreshHold();
      sound('coin');
      questDone(track('sell'));
      break;
    }
    case 'claimIndex': {
      const m = claimIndexReward(n);
      if (m) {
        if (m.plotSkin) applyPlotSkin(plot);
        if (m.skin) {
          state.skin = m.skin;
          setSkin(P, m.skin);
        }
        sound('tierUp');
        banner('🏆 Index reward!', [m.plotSkin && '🎨 New plot skin', m.skin && '👕 New ranger skin'].filter(Boolean).join(' + '), '#ffd54f');
      }
      break;
    }
    case 'plotSkin':
      if ((state.plotSkins || []).includes(arg)) {
        state.plotSkin = arg;
        applyPlotSkin(plot);
        sound('click');
      }
      break;
    case 'apIndex':
      for (const list of Object.values(PETS)) for (const names of Object.values(list)) for (const nm of names) state.index[nm] ??= 1;
      break;
    // ---- 📋 Profile：Settings + 🧹 Reset（同 Animal Rescue 一樣問兩次）----
    case 'setting':
      if (arg === 'music') setMusicMuted(!isMusicMuted());
      if (arg === 'sound') toggleMute();
      if (arg === 'mutfx') setMutationFxHidden(!mutationFxHidden());
      if (arg === 'pets') state.hidePets = !state.hidePets;
      if (arg === 'slow') state.lowJump = !state.lowJump;
      refreshButtons();
      break;
    case 'reset':
      if (arg === 'ask') profileReset.step = 1;
      else if (arg === 'sure') {
        profileReset.step = 2;
        profileReset.readyAt = Date.now() + 1200;
      } else if (arg === 'cancel') profileReset.step = 0;
      else if (arg === 'go' && profileReset.step === 2 && Date.now() >= profileReset.readyAt) {
        wipe();
        location.reload();
      }
      break;
    case 'apEvent':
      forceEvent(arg === 'end' ? null : arg);
      closePanel();
      break;
    case 'claimQuest': {
      const got = claim(n);
      if (got) {
        sound('tierUp');
        banner(`🎟️ +${got} Skin Tickets!`, 'Spend them in the 👕 Skin Shop', '#ffd54f');
      }
      break;
    }
    case 'equipSkin':
      if (state.ownedSkins.includes(arg)) {
        state.skin = arg;
        setSkin(P, arg);
      }
      break;
    case 'sellPet': {
      const s = state.slots[n];
      if (s && s.kind === 'pet') {
        state.money += petMoney(s) * SELL_SECONDS;
        state.slots[n] = null;
        sound('coin');
        questDone(track('sell'));
        toast(`💰 Sold ${s.name} for ${money(petMoney(s) * SELL_SECONDS)}`);
      }
      break;
    }
    case 'sellCommons': {
      let got = 0;
      state.slots.forEach((s, i) => {
        if (s && s.kind === 'pet' && s.rarity === 'Common') {
          got += petMoney(s) * SELL_SECONDS;
          state.slots[i] = null;
          questDone(track('sell'));
        }
      });
      state.money += got;
      sound('coin');
      toast(`💰 Sold all Common pets for ${money(got)}`);
      break;
    }
    case 'saveNow':
      save();
      toast('💾 Saved!');
      sound('ding');
      break;
    case 'reload':
      save();
      location.reload();
      break;
    // ---- ✨ Trails（1 月 9 號更新）----
    case 'buyTrail': {
      const t = findTrail(arg);
      if (!t) break;
      if (itemLocked(t)) {
        toast(`🔒 ${t.name}: ${COMING_TEXT}!`, '#b388ff');
        sound('wrong');
        break;
      }
      if ((state.trails || []).includes(t.id)) break;
      if (spend(t.cost)) {
        state.trails = [...(state.trails || []), t.id];
        state.trail = t.id;
        sound('tierUp');
        banner(`${t.emoji} ${t.name}!`, 'A shooting star now follows you when you fly!', '#b388ff');
      }
      break;
    }
    case 'wearTrail':
      if ((state.trails || []).includes(arg)) {
        state.trail = arg;
        sound('upgrade');
      }
      break;
    case 'offTrail':
      state.trail = null;
      sound('click');
      break;
    case 'apWingsUpdate':
      if (arg === 'open') state.wingsUpdateEarly = true;
      else if (arg === 'lock') state.wingsUpdateEarly = false;
      else if (arg === 'give') ffeWingsDebug.giveAll();
      refreshWings(P);
      P.jumpsLeft = maxJumps();
      toast(arg === 'lock' ? (isWingsUpdateOpen() ? '📅 Following the date: already open' : '🔒 Wings + Trail locked until Jan 9') : '🐉☄️ Wings + Trail update OPEN (early)', '#b388ff');
      break;
    // ---- 🛠️ AP ----
    case 'apMoney':
      state.money += n;
      break;
    case 'apJump':
      state.jumpPower = n;
      state.bar = 0;
      break;
    case 'apWing':
      state.wing = n;
      refreshWings(P);
      P.jumpsLeft = maxJumps();
      break;
    case 'apTramp':
      state.tramp = n;
      applyLooks(upgrades);
      break;
    case 'apWeight':
      state.weight = n;
      applyLooks(upgrades);
      break;
    case 'apKg':
      state.weightKg = Math.min(n, WEIGHTS[state.weight - 1].kg);
      state.weightBar = 0;
      break;
    case 'apPlot':
      state.plot = n;
      buildFrame(plot);
      break;
    case 'apTp':
      closePanel();
      if (arg === 'hub') teleport(P, SPAWN.x, 0.5, SPAWN.z);
      else {
        // arg = 'biome:cloud' 或者 'gate:b'
        const [a1, a2] = String(arg).split(':');
        if (a1 === 'gate') {
          const G = W.list.flatMap((B) => [B.gate, B.nextGate]).find((g) => g && g.b === Number(a2));
          if (G) teleport(P, G.x, G.y + 1, G.z + 3);
        } else {
          const c = W.list[Number(a1)].clouds[Number(a2)];
          teleport(P, c.x, c.y + 1, c.z);
        }
      }
      break;
    case 'apEgg': {
      // 'Rarity' 或者 'Rarity:biome'；冇講邊區 = 第一個有呢種稀有度嘅區（例如 Divine → Dragon Peaks）
      const [r, bId] = String(arg).split(':');
      giveEgg(r, bId || BIOMES.find((b) => PETS[b.id]?.[r])?.id || 'forest');
    }
      closePanel();
      break;
    case 'apHatch':
      state.slots.forEach((s) => s && s.kind === 'egg' && (s.hatchAt = Date.now()));
      break;
    case 'apJumps':
      P.jumpsLeft = maxJumps();
      break;
    case 'apBoss':
      for (const b of bosses) b.mode = 'return';
      break;
    case 'apTickets':
      state.tickets = (state.tickets || 0) + n;
      break;
    case 'apNight':
      dayNight.offset += dayNightNow().left - 1; // 跳去下次轉
      break;
    case 'apIntro':
      closePanel();
      startIntro(true);
      break;
    case 'apTutorial':
      state.tutorialDone = false;
      state.tutorialStep = 0;
      closePanel();
      break;
    // ---- 🧧 Dragon Shop ----
    case 'nyBuy': {
      const r = buyShopItem(arg);
      toast(r.msg, r.ok ? r.color || '#69f0ae' : '#ff5252');
      sound(r.ok ? 'upgrade' : 'wrong');
      if (r.ok && r.egg && rarityOf(r.egg.rarity).divine) banner('✨ DIVINE FESTIVAL EGG! ✨', 'Put it on your plot to hatch it', rarityOf('Divine').color, { cls: 'divine', ms: 3500 });
      break;
    }
    case 'nyCharm':
      useCharm(arg);
      break;
    case 'apFly':
      forceFly(n, 1, n ? '🛠️ AP' : '');
      if (!n && flyF.run) endFlight('quit');
      closePanel();
      break;
    case 'apFlyGo':
      if (!flyEventNow().on) forceFly(600, 1, '🛠️ AP');
      closePanel();
      joinFlight(true);
      break;
    case 'apTokens':
      state.dragonTokens = (state.dragonTokens || 0) + n;
      break;
    case 'apMutHeld': {
      const pet = state.bag[state.held];
      if (!pet) {
        toast('✋ Hold a pet first (🎒 Bag → Hold)', '#ff9800');
        break;
      }
      if (!(pet.mutations || []).includes(arg)) (pet.mutations ??= []).push(arg);
      refreshHold();
      break;
    }
    case 'apAA':
      if (arg === 'start') aaControls.start();
      else if (arg === 'skip') aaControls.skip(60);
      else if (arg === 'skip5') aaControls.skip(300);
      else if (arg === 'stop') aaControls.stop();
      else if (arg === 'reset') aaControls.reset();
      break;
    case 'apReset':
      // eslint-disable-next-line no-alert
      if (confirm('Reset your whole Fly for Eggs save?') && confirm('Really? Everything goes back to the start!')) {
        wipe();
        location.reload();
      }
      break;
  }
}

function giveEgg(rarity, biome = 'forest', kg = null, pool = null) {
  setCarry(P, { rarity, biome, ...(kg || rollEggKg(rarity, biome)), ...(pool ? { pool } : {}), model: makeEgg(rarity, 0.4, pool) });
}

// ✨ 變異 Charm（🧧 Dragon Shop）：用喺 ✋ 手上嘅寵物
function useCharm(id) {
  const m = mutationOf(id);
  const pet = state.bag[state.held];
  if (!m) return;
  if (!pet || pet.kind !== 'pet') return toast('✋ Hold a pet first (🎒 Bag → ✋ Hold)', '#ff9800');
  if ((pet.mutations || []).includes(id)) return toast(`${m.emoji} ${pet.name} already has ${m.name}!`, '#ff9800');
  if (!(state.nyCharms?.[id] > 0)) return toast(`${m.emoji} No ${m.name} Charms. Buy one in the Dragon Shop!`, '#ff5252');
  state.nyCharms[id]--;
  (pet.mutations ??= []).push(id);
  refreshHold();
  const hand = new THREE.Vector3();
  P.holdModel?.getWorldPosition(hand);
  strike(efx, hand, parseInt(m.color.slice(1), 16));
  fw.burst(hand.clone().add(new THREE.Vector3(0, 6, 0)), { color: parseInt(m.color.slice(1), 16), r: 5, rise: false });
  sound('magic');
  banner(`${m.emoji} ${pet.name} got ${m.name}!`, `Now ${money(petMoney(pet))}/s · put it on your plot 🟫`, m.color);
}

// 🐉 Fly Event：加入（喺 Hub 地下、冇拎住蛋）
function canJoinFlight() {
  return flyEventNow().on && !flyF.run && !P.carry && mode === 'play';
}
function joinFlight(force = false) {
  if (!force && !canJoinFlight()) {
    if (P.carry) toast('🥚 Put your egg on your plot first, then fly with the dragon!', '#ff9800');
    return;
  }
  if (flyF.run || P.carry) return;
  closePanel();
  flyF.start(P);
  document.body.classList.add('flying');
  sound('roar');
  banner('🐉 Follow the New Year Dragon!', 'Fly through the rings 🔴🟡 · dodge the red warnings', '#ffd740');
  setMusicMood('starfall');
  lastMood = 'starfall';
}
function endFlight(why) {
  const out = flyF.finish(P, why);
  document.body.classList.remove('flying');
  teleport(P, SPAWN.x, 0.5, SPAWN.z);
  P.jumpsLeft = maxJumps();
  lastMood = '';
  if (!out || why === 'quit') return;
  sound(why === 'lap' ? 'tierUp' : 'hit');
  if (why === 'lap') fw.burst(new THREE.Vector3(SPAWN.x, 30, SPAWN.z - 20), { r: 14 });
  showFlyResult(out);
}

// 拎蛋（雲上）→ 嗰區嘅 Boss 醒
function grabEgg(e) {
  removeEgg(e.B, e);
  giveEgg(e.rarity, e.biome, { kg: e.kg, kgP: e.kgP });
  P.carry.fromCloud = e.cloud.i;
  state.eggsFound++;
  sound('borrow');
  const r = rarityOf(e.rarity);
  toast(`🥚 Got a <b style="color:${r.color}">${r.id}</b> egg! (${kgText(e.kg)})`, r.color);
  questDone(track('eggs'));
  if (rarityIndex(e.rarity) >= 2) questDone(track('rare'));
  const b = bossOf(e.biome);
  if (b) wakeBoss(b);
  sound('roar');
  setMusicMood('boss');
}
// Quest 做完：彈字
function questDone(q) {
  if (!q) return;
  sound('ding');
  toast(`📜 Quest done: ${questText(q)}! Claim your 🎟️ in Quests (J)`, '#ffd54f');
}

// 放蛋落地塊
function usePlot() {
  if (!P.carry) {
    openPanel('plot');
    return;
  }
  // 喺地塊入面：放喺你面前（預覽嗰個位）；喺門口：自動揾位
  const at = eggSpot();
  if (at) {
    const ok = canPlaceAt(at.x, at.z);
    if (!ok.ok) {
      toast(`🥚 ${ok.why}`, '#ff9800');
      sound('wrong');
      return;
    }
  }
  const i = placeEgg(P.carry, at);
  if (i >= 0) state.highestEggTier = Math.max(state.highestEggTier || 0, rarityIndex(P.carry.rarity));
  if (i < 0) {
    toast('🟫 Your plot is full! Sell a pet or upgrade your plot.', '#ff9800');
    sound('wrong');
    return;
  }
  const r = rarityOf(P.carry.rarity);
  setCarry(P, null);
  sound('plop');
  toast(`🥚 ${r.id} egg placed! It hatches soon ⏱️`, r.color);
}
// 拎住蛋企喺地塊入面：放喺你前面 1.6 米（預覽位）
function eggSpot() {
  if (!P.carry || P.pos.y > 1.5 || !inPlot(P.pos.x, P.pos.z, 0)) return null;
  return { x: P.pos.x - Math.sin(P.tp.bodyYaw ?? P.yaw) * 2.2, z: P.pos.z - Math.cos(P.tp.bodyYaw ?? P.yaw) * 2.2 };
}

function interact() {
  if (flyF.run) return;
  // 1) 雲上嘅蛋
  if (!P.carry) {
    const e = nearestEgg(W, P.pos);
    if (e) return grabEgg(e);
  }
  const it = nearestInteract();
  if (!it) {
    if (canJoinFlight() && P.pos.y < 3) joinFlight(); // 🐉 Fly Event：Hub 地下撳 E
    return;
  }
  if (it.id === 'plot') return usePlot();
  if (it.id === 'gunner') {
    if (!gunnerTalk.on) gunnerTalk.start(GUNNER_LINES);
    else if (gunnerTalk.atLast() && gunnerTalk.lineDone()) gunnerTalk.end();
    else gunnerTalk.next();
    return;
  }
  if (it.id === 'hatchery') return openPanel('pets');
  if (it.id === 'trampUp' || it.id === 'weightUp') {
    const tr = it.id === 'trampUp';
    const next = tr ? (state.tramp || 1) + 1 : state.weight + 1;
    if (next > (tr ? TRAMPS.length : WEIGHTS.length)) return toast('⭐ Already MAX level!', '#ffd54f');
    return doAct(tr ? 'buyTramp' : 'buyWeight', next);
  }
  openPanel(it.id);
}
function nearestInteract() {
  if (P.pos.y > 3) return null;
  let best = null;
  let bd = Infinity;
  for (const it of interactables) {
    const d = Math.hypot(P.pos.x - it.x, P.pos.z - it.z);
    if (d < it.r && d < bd) {
      bd = d;
      best = it;
    }
  }
  return best;
}

// 快捷鍵
input.onKey = (code) => {
  if (mode !== 'play') return;
  const map = { KeyP: 'profile', KeyH: 'pets', KeyI: 'index', KeyJ: 'quests', KeyQ: 'ap', KeyB: 'bag', Backquote: 'bag', KeyK: 'dragon' };
  if (map[code]) togglePanel(map[code]);
  if (code === 'Escape' && panelOpen()) closePanel();
  if (code === 'KeyC') {
    state.lowJump = !state.lowJump;
    toast(state.lowJump ? '🐇 Low jump ON (small hops)' : '🐇 Low jump OFF');
    refreshButtons();
  }
  if (code === 'KeyM') api.toggleMute();
};
setupInput(renderer.domElement);
// 鎖唔到滑鼠（例如 Esc 之後即刻再撳、或者瀏覽器唔俾）：教佢撳住拖
let lockFailT = 0;
input.onLockFail = () => {
  if (performance.now() - lockFailT < 5000) return;
  lockFailT = performance.now();
  toast('🖱️ Hold the mouse button and drag to look around (or click again)', '#80d8ff');
};

// ---------------- 開始畫面 + 開場短片 ----------------
const start = document.createElement('div');
start.id = 'start';
start.innerHTML = `
  <div class="st-card">
    <div class="st-eggs"><span>🥚</span><span>🪽</span><span>☁️</span></div>
    <h1>Fly for Eggs</h1>
    <p>Jump up the clouds, grab eggs, escape the guardians and hatch amazing pets!</p>
    <button id="st-play" class="btn go big">▶ Play</button>
    <button id="st-intro" class="btn">🎬 Watch the intro</button>
    <small>An Animal Rescue Rangers game · made by a kid (Issue #41)</small>
  </div>`;
document.body.appendChild(start);
document.querySelector('#st-play').onclick = () => {
  unlockAudio();
  sound('click');
  if (!state.introSeen) startIntro(false);
  else beginPlay();
};
document.querySelector('#st-intro').onclick = () => {
  unlockAudio();
  startIntro(true);
};

async function startIntro(replay) {
  start.hidden = true;
  document.body.classList.add('in-intro');
  mode = 'intro';
  try {
    await playIntro({ renderer, play: sound, setMood: (m) => setMusicMood(m) });
  } catch (e) {
    console.warn('intro', e);
  }
  state.introSeen = true;
  document.body.classList.remove('in-intro');
  if (!replay) teleport(P, SPAWN.x, 0, SPAWN.z);
  beginPlay();
}
function beginPlay() {
  start.hidden = true;
  mode = 'play';
  document.body.classList.add('playing');
  setMusicMood('hub');
  if (!state.tutorialDone && state.tutorialStep === 0) banner('🥚 Fly for Eggs!', 'Jump up the clouds and grab eggs', '#ffd54f');
}

// 打直手機：闊啲嘅視野，唔係淨係見到自己
function fitCamera() {
  renderer.setSize(innerWidth, innerHeight);
  P.eye.aspect = innerWidth / innerHeight;
  P.eye.fov = P.tp.view.fov = P.eye.aspect < 0.8 ? 82 : 70;
  P.eye.updateProjectionMatrix();
}
addEventListener('resize', fitCamera);
fitCamera();

// ---------------- 每格 ----------------
let lastNow = performance.now();
const _signPos = new THREE.Vector3();
let time = 0;
let lastMood = '';
let startOrbit = 0;
function frame() {
  requestAnimationFrame(frame);
  if (mode === 'intro') return; // 開場短片用自己嘅 loop
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000)); // 第一格可以係負數（Animal Rescue 開場藍閃 bug）
  lastNow = now;
  time += dt;
  const panel = panelOpen();
  const frozen = mode !== 'play' || !!panel;
  if (mode === 'play') state.playSeconds += dt;

  // 🐉 Fly Event（飛緊：位置喺 updatePlayer 之前定）
  const FE = flyEventNow();
  const flyRes = flyF.update(dt, time, P, {
    on: FE.on,
    active: mode === 'play' && !panel,
    fx: fw,
    onRing: (got, gold, streak) => {
      sound(gold ? 'coin' : 'ding');
      flyPop(`+${got} 🧧${streak >= 5 && streak % 5 === 0 ? ` · 🔥 ${streak}!` : ''}`, gold ? '#ffd740' : '#ff8a80');
    },
    onHit: (kind, hearts) => {
      sound('hit');
      flyHitFlash();
      toast(`${kind === 'firework' ? '🎆' : kind === 'lantern' ? '🏮' : '☄️'} Ouch! ${hearts > 0 ? `${hearts} ❤️ left` : 'No hearts left!'}`, '#ff7043');
    },
  });
  if (flyRes) endFlight(flyRes);
  if (mode === 'play' && FE.on !== lastFlyOn) {
    if (FE.on) {
      sound('roar');
      banner('🐉 FLY EVENT!', `${FE.label ? `${FE.label} · ` : ''}The New Year Dragon is here! Press E in the Hub to fly with it`, '#ff5252');
    } else banner('🐉 Fly Event over', 'See you next hour at :20! Spend your 🧧 in the Dragon Shop (K)', '#ffd740');
  }
  lastFlyOn = FE.on;

  // 玩家
  let view = updatePlayer(P, dt, { frozen, time });
  flyF.pose(P, time);
  if (window.__camOverride) window.__camOverride(view, THREE); // 🧪 影相用（playwright）
  wingsUpd.update(frozen ? 0 : dt, time, P, view.position, mode === 'play'); // ☄️ Starlight Comet Trail（條帶面向鏡頭）
  if (mode === 'start') {
    // 開始畫面：鏡頭慢慢圍住 Hub 轉
    startOrbit += dt * 0.08;
    const cam = P.tp.view;
    cam.position.set(Math.sin(startOrbit) * 60, 38, Math.cos(startOrbit) * 60);
    cam.lookAt(0, 30, 0);
    view = cam;
  }
  if (mode === 'play') {
    if (input.use && !panel) interact();
    for (const ev of P.events) {
      if (ev === 'jump') sound('boing');
      else if (ev === 'airJump') sound('swoosh');
      else if (ev === 'bounce') {
        sound('boing');
        questDone(track('bounce'));
      }
      else if (ev === 'bar') {
        sound('ding');
        toast(`⚡ +5 Jump Power! (${state.jumpPower})`, '#80d8ff');
      } else if (ev === 'maxPower') toast(`⚡ Max Jump Power for ${WINGS[state.wing - 1].name} Wings! Buy better wings 🪽`, '#ffd54f');
      else if (ev === 'noJumps') {
        if (!P.noJumpT || time - P.noJumpT > 2) toast('🦘 No jumps left! Wait (+1 every 20s) or land in the Hub.', '#ff9800');
        P.noJumpT = time;
      } else if (ev === 'bigLand') sound('knock');
      else if (ev === 'bite') sound('plop');
      else if (ev === 'kg') {
        sound('ding');
        toast(`🍔 +${WEIGHT_KG_PER_BAR} kg! (${Math.round(state.weightKg)} kg · falls ${Math.round(fallSpeedKg(state.weightKg))} m/s)`, '#ffb74d');
      } else if (ev === 'maxKg') toast(`🍔 Max weight for ${WEIGHTS[state.weight - 1].name}! Buy the next level inside the restaurant`, '#ffd54f');
      else if (ev === 'fullKg' && (!P.fullT || time - P.fullT > 4)) {
        P.fullT = time;
        toast('🍔 Too full! Buy a bigger weight level to eat more', '#ff9800');
      }
    }
  }

  // 🌗 日夜：每 2.5 分鐘（真實時鐘）轉一次 → 全部蛋換過
  dn = dayNightNow();
  if (dn.idx !== lastDnIdx) {
    lastDnIdx = dn.idx;
    refreshEggs(W, state.jumpPower);
    if (mode === 'play') {
      sound(dn.isNight ? 'night' : 'day');
      banner(dn.isNight ? '🌙 Night time!' : '☀️ Morning!', '🥚 New eggs on every cloud!', dn.isNight ? '#b388ff' : '#ffd54f');
    }
  }

  // 雲、蛋、閘、Boss
  updateBiomes(W, time, dt, { paused: mode !== 'play', viewY: view.position.y, jumpPower: state.jumpPower });
  // 🔒 下一區未開（未夠 Jump Power）：個光頂擋住你
  for (const B of W.list) {
    for (const G of [B.gate, B.nextGate]) {
      if (!G || G.open || P.flying || P.pos.y < G.ceil || P.pos.y > G.ceil + 30) continue;
      P.pos.y = G.ceil;
      P.vel.y = Math.min(P.vel.y, 0);
      if (!P.ceilT || time - P.ceilT > 3) toast(`🔒 ${G.def.emoji} ${G.def.name} needs ⚡ ${G.def.needJump} Jump Power${G.def.open ? '' : ' (coming soon)'}`, '#ffab40');
      P.ceilT = time;
    }
    // 第一次開：大字
    if (B.b > 0 && B.gate?.open && !state.biomesSeen.includes(B.def.id)) {
      state.biomesSeen.push(B.def.id);
      refreshEggs(W, state.jumpPower);
      if (mode === 'play') {
        sound('tierUp');
        banner(`${B.def.emoji} ${B.def.name} unlocked!`, `Gate open: fly up past the top of ${W.list[B.b - 1].def.name}`, '#69f0ae');
      }
    }
  }
  // 閘雲 = 休息站（補滿跳）
  if (GATE_REFILL && P.grounded && P.ground?.kind === 'gate') {
    const G = W.list.flatMap((B) => [B.gate, B.nextGate]).find((g) => g && g.b === P.ground.ref);
    if (G?.open && P.jumpsLeft < maxJumps()) {
      P.jumpsLeft = maxJumps();
      toast('🦘 Jumps refilled at the gate!', '#69f0ae');
    }
  }
  // 站上雲：Quest
  if (P.grounded && P.ground?.kind === 'cloud') {
    const B = W.list[P.ground.biome];
    if (P.ground.ref === 4) questDone(track('cloud5'));
    if (B && P.ground.ref === B.clouds.length - 1) questDone(track('top'));
  }
  const safe = P.grounded && P.pos.y < 2 && Math.hypot(P.pos.x, P.pos.z) < HUB_R;
  for (const boss of bosses) {
    const r = updateBoss(boss, time, dt, { target: P.pos, carrying: !!P.carry && P.carry.biome === boss.def.id, safe, frozen: !!panel, visible: boss.B.group.visible });
    boss.model.g.visible = boss.B.group.visible || boss.mode !== 'home';
    if (r === 'caught') {
      const egg = P.carry;
      setCarry(P, null);
      spawnEgg(boss.B, egg.fromCloud ?? -1, egg.rarity);
      state.bossCaught++;
      const away = new THREE.Vector3(P.pos.x - boss.model.g.position.x, 0, P.pos.z - boss.model.g.position.z).normalize();
      P.vel.set(away.x * 14, 10, away.z * 14);
      P.grounded = false;
      P.stun = 1.2;
      sound('hit');
      banner(`${BOSS_EMOJI[boss.def.id]} CAUGHT!`, `The ${boss.def.boss} took the egg back. Get heavier (🍔) to fall faster!`, '#ff5252');
    } else if (r === 'escaped') {
      state.bossEscapes++;
      questDone(track('escape'));
      sound('rescue');
      banner('🎉 You escaped!', 'Now put the egg on your plot 🟫', '#69f0ae');
    }
  }
  const chaser = bosses.find((b) => bossChasing(b));

  // 🌟 變異活動（每 15 分鐘，真實時鐘）
  const E = eventNow();
  if (E.kind !== lastEvent) {
    if (mode === 'play') {
      if (E.kind) {
        const m = mutationOf(E.kind);
        sound('thunder');
        banner(`${m.emoji} ${m.name} EVENT!`, '✋ Hold out a pet (🎒 Bag → Hold) to get the mutation!', m.color);
      } else if (lastEvent) banner('🌟 Event over', 'The world is back to normal', '#b0bec5');
    }
    lastEvent = E.kind;
    hitT = 0;
  }
  const ek = updateEventFx(efx, dt, time, E.kind, P.pos, hub);
  const heldPet = state.bag[state.held];
  if (E.kind && heldPet && mode === 'play' && !panel) {
    hitT += dt;
    if (hitT >= EVENT_HIT_EVERY) {
      hitT = 0;
      const m = mutationOf(E.kind);
      const hand = new THREE.Vector3();
      P.holdModel?.getWorldPosition(hand);
      const already = (heldPet.mutations || []).includes(E.kind);
      if (!already && Math.random() < EVENT_HIT_CHANCE) {
        (heldPet.mutations ??= []).push(E.kind);
        strike(efx, hand, parseInt(m.color.slice(1), 16));
        sound('magic');
        banner(`${m.emoji} ${heldPet.name} got ${m.name}!`, `Now ${money(petMoney(heldPet))}/s · put it on your plot 🟫`, m.color);
        refreshHold();
      } else {
        // 差少少：喺隔籬打落嚟
        strike(efx, hand.add(new THREE.Vector3(Math.random() * 6 - 3, 0, Math.random() * 6 - 3)), parseInt(m.color.slice(1), 16));
        if (!already) sound('zone');
      }
    }
  }
  if (P.holdModel) {
    P.holdModel.userData.animate?.(time, 0, 'idle');
    animateWind(P.holdModel, time);
  }

  // 地塊（孵蛋）+ 錢
  const spot = mode === 'play' && !panel ? eggSpot() : null;
  const ghost = updateGhost(plot, !!spot, spot || P.pos);
  updatePlot(plot, time, dt, {
    viewer: P.pos,
    hidePets: state.hidePets,
    onHatch: ({ pet }) => {
      const rr = rarityOf(pet.rarity);
      sound('rescue');
      questDone(track('hatch'));
      if (pet.kg > (state.indexKg[pet.name] || 0)) state.indexKg[pet.name] = pet.kg; // 📖 最重紀錄
      if (rr.divine) {
        // ✨ Divine：大金光 + 特別大字
        sound('tierUp');
        const S = state.slots.find((s) => s === pet) || pet;
        divineFx.push(divineBurst(scene, S.x ?? 0, S.z ?? 27));
        banner(`✨ DIVINE! ${PET_EMOJI[pet.name] || '🐾'} ${pet.name} ✨`, `<span style="color:${rr.color}">${rr.id}</span> · ${kgText(pet.kg)} · ${money(pet.money)}/s`, rr.color, { cls: 'divine', ms: 4500 });
        divineBannerUntil = performance.now() + 4500;
      } else if (performance.now() > divineBannerUntil) banner(`🐣 ${PET_EMOJI[pet.name] || '🐾'} ${pet.name}!`, `<span style="color:${rr.color}">${rr.id}</span> · ${kgText(pet.kg)} · ${money(pet.money)}/s`, rr.color);
    },
  });
  for (let k = divineFx.length - 1; k >= 0; k--) if (!divineFx[k].update(dt)) divineFx.splice(k, 1);
  const mps = moneyPerSecond() * boostMult('money'); // 🧧 Lucky Money／📢 Admin Abuse
  if (mode === 'play') {
    state.money += mps * dt;
    state.totalEarned += mps * dt;
  }

  // 提示
  if (mode === 'play' && !panel) {
    let text = null;
    const e = !P.carry && nearestEgg(W, P.pos);
    if (e) text = `Grab the ${e.rarity} egg 🥚 · ${kgText(e.kg)}`;
    else if (flyF.run) text = null;
    else {
      const it = nearestInteract();
      if (!it && canJoinFlight() && P.pos.y < 3) text = isTouch ? '🐉 Tap E to fly with the New Year Dragon!' : '🐉 Press E to fly with the New Year Dragon!';
      if (it) text = it.id === 'plot' && P.carry ? (ghost ? (ghost.ok ? 'Place the egg here 🥚' : ghost.why) : freeSlots() ? 'Walk inside your plot to place the egg 🥚 (or E here)' : 'Plot full! (E: upgrade)') : it.text;
    }
    setPrompt(text);
  } else setPrompt(null);

  // NPC、Hub 動畫
  animateHub(hub, time);
  updateUpgradeBoards(upgrades, time, { touch: isTouch });
  gunner.head.rotation.y = Math.sin(time * 0.7) * 0.4;
  gunner.armR.rotation.x = gunnerTalk.on ? Math.sin(time * 6) * 0.5 - 0.6 : Math.sin(time * 1.3) * 0.08;
  gunnerTalk.update(dt);
  shopWings.forEach((w, i) => animateWings(w, time + i, { air: true }));
  if (plot.sign) plot.sign.material.opacity = Math.min(1, Math.max(0.15, (view.position.distanceTo(plot.sign.getWorldPosition(_signPos)) - 3) / 6));
  hub.hatchery.userData.sign.rotation.y = Math.atan2(view.position.x, view.position.z);
  for (const b of bosses) b.sign.rotation.y = Math.atan2(view.position.x - b.sign.position.x, view.position.z - b.sign.position.z); // Boss 牌永遠向住你

  if (mode === 'play' && !flyF.run) updateTutorial(tutorial, time, dt, {
    P, forest,
    spawnEggFor: (ci) => {
      if (!forest.clouds[ci].egg) spawnEgg(forest, ci, 'Common');
    },
    onStep: () => sound('ding'),
    onDone: () => banner('🎓 Tutorial done!', 'Have fun flying for eggs!', '#69f0ae'),
  });

  // 音樂
  const here = biomeAt(W, P.pos.y);
  // ☄️ 天上跌落嚟嘅障礙物
  const hitO = updateObstacles(obstacles, frozen ? 0 : dt, P, { active: mode === 'play' && !panel && !flyF.run, biomeId: here?.def.id });
  if (hitO) {
    const l = Math.hypot(hitO.x, hitO.z) || 1;
    P.vel.set((hitO.x / l) * 10, Math.min(P.vel.y, 0) - 6, (hitO.z / l) * 10);
    P.grounded = false;
    P.stun = 0.8;
    P.jumpsLeft = Math.max(0, P.jumpsLeft - 1);
    sound('hit');
    toast('☄️ Ouch! Something fell on you: -1 jump', '#ff7043');
  }
  if ((P.pos.y < 20 || flyF.run) && obstacles.list.length) clearObstacles(obstacles);
  const MOODS = { forest: 'forest', dunes: 'mountain', hollow: 'kingdom', abyss: 'ocean', frosty: 'arctic', molten: 'hell', toxic: 'lab', peaks: 'godfall', midas: 'starfall' };
  const mood = flyF.run ? 'starfall' : chaser ? 'boss' : !here ? (dn.isNight ? 'night' : 'hub') : MOODS[here.def.id] || 'forest';
  if (mode === 'play' && mood !== lastMood) {
    setMusicMood(mood);
    lastMood = mood;
  }

  // 📢 Admin Abuse（星期日）
  updateAdminAbuse({
    calm: mode === 'play' && !flyF.run,
    sound,
    banner,
    weather: (kind, sec, label) => {
      forceEvent(kind, sec);
      if (kind && mode === 'play') {
        const m = mutationOf(kind);
        sound('thunder');
        banner(`${m.emoji} ${label || `${m.name} WEATHER`}!`, '✋ Hold out a pet (🎒 Bag → Hold) to get the mutation!', m.color);
      }
    },
    fly: (sec, x, label) => forceFly(sec, x, label),
    gift: (g, label) => {
      if (g.egg) {
        const egg = giveFestivalEgg(g.egg);
        if (!egg) addTokens(g.egg === 'divine' ? 3000 : 450);
        banner(`🎁 Admin gift: ${label}!`, egg ? `<span style="color:${rarityOf(egg.rarity).color}">${egg.rarity}</span> festival egg · in your 🎒 Bag` : '🎒 Bag full → got 🧧 instead', egg ? rarityOf(egg.rarity).color : '#ffd740', rarityOf(egg?.rarity).divine ? { cls: 'divine', ms: 4000 } : {});
      } else if (g.charm) {
        giveCharm(g.charm);
        banner(`🎁 Admin gift: ${label}!`, 'Use it in the 🧧 Dragon Shop on a ✋ held pet', '#ffd740');
      } else if (g.tokens) {
        addTokens(g.tokens);
        banner(`🎁 Admin gift: +${g.tokens} 🧧!`, 'Spend them in the 🧧 Dragon Shop', '#ffd740');
      }
      sound('tierUp');
    },
    finale: (on) => (aaFinale = on),
  });
  // 🎆 煙花：飛緊（條龍身邊）、🎇🎆 天氣、📢 大結局
  const fwLook = LOOKS[E.kind]?.fireworks;
  const fwRate = aaFinale ? 3 : flyF.run ? 0.9 : fwLook ? 1.2 : FE.on && P.pos.y < 30 ? 0.35 : 0;
  fw.update(frozen ? 0 : dt, fwRate ? { center: P.pos, rate: fwRate, near: flyF.run ? 25 : 30, spread: 60, y0: flyF.run ? -10 : 18, y1: flyF.run ? 30 : 55 } : null);
  animateNyAuras(time, dt); // 🎆🎇🐉 新變異特效
  updateFlyPill(FE);

  // HUD
  if (mode === 'play') updateHud(P, { E, mps, dt, boss: chaser && P.carry && P.carry.biome === chaser.def.id ? chaser : null, bosses, here, dn });

  // 燈跟玩家（影清楚啲）
  sun.position.set(P.pos.x + 40, P.pos.y + 90, P.pos.z + 25);
  sun.target.position.set(P.pos.x, P.pos.y, P.pos.z);
  // 🌙 夜晚：Hub 暗好多（燈柱就著燈）
  sun.intensity = 2.2 * (1 - dn.night * 0.85);
  sun.color.setHex(dn.night > 0.5 ? 0x9fb4ff : 0xfff4dd);
  hemi.intensity = 1.25 * (1 - dn.night * 0.72);
  hemi.color.setHex(dn.night > 0.5 ? 0x6f86c8 : 0xdff3ff);
  renderer.toneMappingExposure = 1.05 - dn.night * 0.5;
  scene.environmentIntensity = 0.45 * (1 - dn.night * 0.8);
  hub.lampMat.emissiveIntensity = 0.2 + dn.night * 2.6;
  updateSky(sky, view, mode === 'start' ? 20 : P.pos.y, time, renderer, dn.night, { look: LOOKS[efx.kind], k: ek });
  animateFireAuras(time); // 🌟 變異特效（Animal Rescue fireAura.js）

  // ⚡ Animal Rescue 嘅焊零件（少 draw call）
  setAnimalViewer(view);
  tickAnimalMerge();
  tickMotionMerge(time);
  verifyMotionMerges();
  renderer.render(scene, view);
  endFrame();
}

// 🐉 頂嘅 Fly Event 膠囊（撳 = 加入）
let flyPill = null;
function updateFlyPill(FE) {
  if (!flyPill) {
    const bar = document.getElementById('topbar');
    if (!bar) return;
    flyPill = document.createElement('button');
    flyPill.id = 'fly-pill';
    flyPill.className = 'glass';
    flyPill.onclick = () => {
      flyPill.blur();
      if (canJoinFlight()) joinFlight();
      else if (!FE.on) openPanel('dragon');
      else if (P.carry) toast('🥚 Put your egg on your plot first, then fly with the dragon!', '#ff9800');
    };
    bar.append(flyPill);
  }
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const t = flyF.run ? '🐉 Flying with the dragon!' : FE.on ? `🐉 FLY EVENT · ${fmt(FE.left)} · tap to FLY!` : `🐉 Fly Event in ${fmt(FE.nextIn)}`;
  if (flyPill.textContent !== t) flyPill.textContent = t;
  flyPill.classList.toggle('on', FE.on);
}

// 開始
document.getElementById('boot')?.classList.add('done');
setTimeout(() => document.getElementById('boot')?.remove(), 600);
frame();

// 🧪 測試用（console／playwright）
const ffeWingsDebug = wingsUpdateDebug({ refreshWings: () => { refreshWings(P); P.jumpsLeft = maxJumps(); }, renderPanel: () => panelOpen() && renderPanel(), toast, openShop: () => openPanel('wings') });
window.ffe = { wingsUpdate: ffeWingsDebug, wingsUpd, fly: { force: (sec = 600, x = 1) => forceFly(sec, x, '🧪 test'), start: () => joinFlight(true), end: (why = 'lap') => flyF.run && endFlight(why), state: () => flyF.run, skip: (m) => flyF.skip(m), F: flyF }, aa: aaControls, aaRunning, fw, useCharm, nyShop: { buyShopItem, giveFestivalEgg, giveCharm, addTokens }, boostMult, hub, interactables, hubEat: () => hub.restaurant.userData.eatAt, state, P, W, forest, bosses, obstacles, efx, eventNow, forceEvent, refreshHold, boss: bosses[0], plot, scene, renderer, dayNight, dn: () => dayNightNow(), setDay: (day = true) => { const d = dayNightNow(); if (d.isNight === day) dayNight.offset += d.left + 1; dayNight.offset += Math.min(0, dayNightNow().left - 140); }, teleport: (x, y, z) => teleport(P, x, y, z), act: doAct, giveEgg, grabEgg, spawnEgg: (i, r, b = 0) => spawnEgg(W.list[b], i, r), interact, beginPlay, get mode() { return mode; }, BIOMES, petModel, PETS };
