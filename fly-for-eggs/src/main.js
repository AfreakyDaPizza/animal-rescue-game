// 🥚🪽 Fly for Eggs（小朋友 Issue #41）—— 遊戲由呢度開始：起場景、燈、鏡頭，每格更新
// 玩法：喺 Hub 跳上天 → 一朵朵雲咁跳上去 → 拎蛋 → 避開 Boss 跳返落嚟 → 放落地塊孵 → 寵物賺錢 → 買翼／重量／地塊升級
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WINGS, WEIGHTS, PLOTS, SELL_SECONDS, FOREST_CLOUDS, rarityOf, BIOMES } from './data/balance.js';
import { PET_EMOJI } from './data/pets.js';
import { state, save, wipe } from './state.js';
import { money } from './kit.js';
import { HUB_R } from './world.js';
import { buildHub, animateHub, interactables, SPAWN, SPOTS } from './hub.js';
import { createPlot, buildFrame, updatePlot, placeEgg, freeSlots, moneyPerSecond } from './plot.js';
import { createForest, updateForest, spawnEgg, removeEgg, nearestEgg } from './forest.js';
import { createBoss, updateBoss, wakeBoss, bossChasing } from './boss.js';
import { createPlayer, updatePlayer, refreshWings, setSkin, setCarry, teleport, maxJumps } from './player.js';
import { setupInput, input, endFrame, isTouch } from './input.js';
import { createSky, updateSky } from './sky.js';
import { createHud, updateHud, setPrompt, toast, banner, openPanel, closePanel, togglePanel, panelOpen, renderPanel, refreshButtons, skinCost } from './ui.js';
import { createTutorial, updateTutorial } from './tutorial.js';
import { makeEgg } from './eggs.js';
import { buildWings, animateWings } from './wings.js';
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
const forest = createForest(scene);
const boss = createBoss(scene, forest.lionHome);
const P = createPlayer(scene, innerWidth / innerHeight);
setMergeRenderer(renderer, scene, P.eye);
const tutorial = createTutorial(scene);

// 翼店櫃枱擺幾對翼
const shopWings = [2, 5, 10].map((lv, i) => {
  const w = buildWings(lv);
  w.scale.setScalar(0.42);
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
        sound('upgrade');
        banner(`🍔 ${WEIGHTS[n - 1].name}!`, `${WEIGHTS[n - 1].kg} kg · you fall faster now`, '#ffb74d');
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
      if (!state.ownedSkins.includes(arg) && spend(skinCost(arg))) {
        state.ownedSkins.push(arg);
        state.skin = arg;
        setSkin(P, arg);
        sound('upgrade');
      }
      break;
    case 'equipSkin':
      if (state.ownedSkins.includes(arg)) {
        state.skin = arg;
        setSkin(P, arg);
      }
      break;
    case 'sellPet': {
      const s = state.slots[n];
      if (s && s.kind === 'pet') {
        state.money += s.money * SELL_SECONDS;
        state.slots[n] = null;
        sound('coin');
        toast(`💰 Sold ${s.name} for ${money(s.money * SELL_SECONDS)}`);
      }
      break;
    }
    case 'sellCommons': {
      let got = 0;
      state.slots.forEach((s, i) => {
        if (s && s.kind === 'pet' && s.rarity === 'Common') {
          got += s.money * SELL_SECONDS;
          state.slots[i] = null;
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
    case 'apWeight':
      state.weight = n;
      break;
    case 'apPlot':
      state.plot = n;
      buildFrame(plot);
      break;
    case 'apTp':
      closePanel();
      if (arg === 'hub') teleport(P, SPAWN.x, 0.5, SPAWN.z);
      else if (arg === 'gate') teleport(P, forest.gate.x, forest.gate.y + 1, forest.gate.z + 3);
      else {
        const c = forest.clouds[n];
        teleport(P, c.x, c.y + 1, c.z);
      }
      break;
    case 'apEgg':
      giveEgg(arg);
      closePanel();
      break;
    case 'apHatch':
      state.slots.forEach((s) => s && s.kind === 'egg' && (s.hatchAt = Date.now()));
      break;
    case 'apJumps':
      P.jumpsLeft = maxJumps();
      break;
    case 'apBoss':
      boss.mode = 'return';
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
    case 'apReset':
      // eslint-disable-next-line no-alert
      if (confirm('Reset your whole Fly for Eggs save?') && confirm('Really? Everything goes back to the start!')) {
        wipe();
        location.reload();
      }
      break;
  }
}

function giveEgg(rarity, biome = 'forest') {
  setCarry(P, { rarity, biome, model: makeEgg(rarity, 0.4) });
}

// 拎蛋（雲上）
function grabEgg(e) {
  removeEgg(forest, e);
  giveEgg(e.rarity, e.biome);
  P.carry.fromCloud = e.cloud.i;
  state.eggsFound++;
  sound('borrow');
  const r = rarityOf(e.rarity);
  toast(`🥚 Got a <b style="color:${r.color}">${r.id}</b> egg!`, r.color);
  wakeBoss(boss);
  sound('roar');
  setMusicMood('boss');
}

// 放蛋落地塊
function usePlot() {
  if (!P.carry) {
    openPanel('plot');
    return;
  }
  const i = placeEgg(P.carry);
  if (i < 0) {
    toast('🟫 Your plot is full! Sell a pet or upgrade your plot.', '#ff9800');
    sound('wrong');
    return;
  }
  const r = rarityOf(P.carry.rarity);
  setCarry(P, null);
  sound('plop');
  toast(`🥚 ${r.id} egg is hatching in slot ${i + 1}!`, r.color);
}

function interact() {
  // 1) 雲上嘅蛋
  if (!P.carry) {
    const e = nearestEgg(forest, P.pos);
    if (e) return grabEgg(e);
  }
  const it = nearestInteract();
  if (!it) return;
  if (it.id === 'plot') return usePlot();
  if (it.id === 'gunner') {
    if (!gunnerTalk.on) gunnerTalk.start(GUNNER_LINES);
    else if (gunnerTalk.atLast() && gunnerTalk.lineDone()) gunnerTalk.end();
    else gunnerTalk.next();
    return;
  }
  if (it.id === 'hatchery') return openPanel('pets');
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
  const map = { KeyP: 'profile', KeyH: 'pets', KeyI: 'index', KeyJ: 'quests', KeyQ: 'ap' };
  if (map[code]) togglePanel(map[code]);
  if (code === 'Escape' && panelOpen()) closePanel();
  if (code === 'KeyC') {
    state.slowMe = !state.slowMe;
    toast(state.slowMe ? '🐢 Slow walk ON' : '🐢 Slow walk OFF');
    refreshButtons();
  }
  if (code === 'KeyM') api.toggleMute();
};
setupInput(renderer.domElement);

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

  // 玩家
  let view = updatePlayer(P, dt, { frozen, time });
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
      else if (ev === 'bounce') sound('boing');
      else if (ev === 'bar') {
        sound('ding');
        toast(`⚡ +5 Jump Power! (${state.jumpPower})`, '#80d8ff');
      } else if (ev === 'maxPower') toast(`⚡ Max Jump Power for ${WINGS[state.wing - 1].name} Wings! Buy better wings 🪽`, '#ffd54f');
      else if (ev === 'noJumps') {
        if (!P.noJumpT || time - P.noJumpT > 2) toast('🦘 No jumps left! Wait (+1 every 20s) or land in the Hub.', '#ff9800');
        P.noJumpT = time;
      } else if (ev === 'bigLand') sound('knock');
    }
  }

  // 雲、蛋、Boss
  updateForest(forest, time, dt, { paused: mode !== 'play' });
  const safe = P.grounded && P.pos.y < 2 && Math.hypot(P.pos.x, P.pos.z) < HUB_R;
  const r = updateBoss(boss, time, dt, { target: P.pos, carrying: !!P.carry, safe, frozen: !!panel });
  if (r === 'caught') {
    const egg = P.carry;
    setCarry(P, null);
    spawnEgg(forest, egg.fromCloud ?? -1, egg.rarity);
    state.bossCaught++;
    // 彈開
    const away = new THREE.Vector3(P.pos.x - boss.lion.g.position.x, 0, P.pos.z - boss.lion.g.position.z).normalize();
    P.vel.set(away.x * 14, 10, away.z * 14);
    P.grounded = false;
    P.stun = 1.2;
    sound('hit');
    banner('🦁 CAUGHT!', 'The Tree Lion took the egg back. Get heavier (🍔) to fall faster!', '#ff5252');
  } else if (r === 'escaped') {
    state.bossEscapes++;
    sound('rescue');
    banner('🎉 You escaped!', 'Now put the egg on your plot 🟫', '#69f0ae');
  }

  // 地塊（孵蛋）+ 錢
  updatePlot(plot, time, dt, {
    hidePets: state.hidePets,
    onHatch: ({ pet }) => {
      const rr = rarityOf(pet.rarity);
      sound('rescue');
      banner(`🐣 ${PET_EMOJI[pet.name] || '🐾'} ${pet.name}!`, `<span style="color:${rr.color}">${rr.id}</span> · ${money(pet.money)}/s`, rr.color);
    },
  });
  const mps = moneyPerSecond();
  if (mode === 'play') {
    state.money += mps * dt;
    state.totalEarned += mps * dt;
  }

  // 提示
  if (mode === 'play' && !panel) {
    let text = null;
    const e = !P.carry && nearestEgg(forest, P.pos);
    if (e) text = `Grab the ${e.rarity} egg 🥚`;
    else {
      const it = nearestInteract();
      if (it) text = it.id === 'plot' && P.carry ? (freeSlots() ? 'Put the egg on your plot 🥚' : 'Plot full! (E: upgrade)') : it.text;
    }
    setPrompt(text);
  } else setPrompt(null);

  // NPC、Hub 動畫
  animateHub(hub, time);
  gunner.head.rotation.y = Math.sin(time * 0.7) * 0.4;
  gunner.armR.rotation.x = gunnerTalk.on ? Math.sin(time * 6) * 0.5 - 0.6 : Math.sin(time * 1.3) * 0.08;
  gunnerTalk.update(dt);
  shopWings.forEach((w, i) => animateWings(w, time + i, { air: true }));
  hub.hatchery.userData.sign.rotation.y = Math.atan2(view.position.x, view.position.z);

  if (mode === 'play') updateTutorial(tutorial, time, dt, {
    P, forest,
    spawnEggFor: (ci) => {
      if (!forest.eggs.length || !forest.clouds[ci].egg) spawnEgg(forest, ci, 'Common');
    },
    onStep: () => sound('ding'),
    onDone: () => banner('🎓 Tutorial done!', 'Have fun flying for eggs!', '#69f0ae'),
  });

  // 音樂
  const mood = bossChasing(boss) ? 'boss' : P.pos.y > 8 ? 'forest' : 'hub';
  if (mode === 'play' && mood !== lastMood) {
    setMusicMood(mood);
    lastMood = mood;
  }

  // HUD
  if (mode === 'play') updateHud(P, { mps, dt, boss: bossChasing(boss) && P.carry, lionY: boss.lion.g.position.y });

  // 燈跟玩家（影清楚啲）
  sun.position.set(P.pos.x + 40, P.pos.y + 90, P.pos.z + 25);
  sun.target.position.set(P.pos.x, P.pos.y, P.pos.z);
  updateSky(sky, view, mode === 'start' ? 20 : P.pos.y, time, renderer);

  // ⚡ Animal Rescue 嘅焊零件（少 draw call）
  setAnimalViewer(view);
  tickAnimalMerge();
  tickMotionMerge(time);
  verifyMotionMerges();
  renderer.render(scene, view);
  endFrame();
}

// 開始
document.getElementById('boot')?.classList.add('done');
setTimeout(() => document.getElementById('boot')?.remove(), 600);
frame();

// 🧪 測試用（console／playwright）
window.ffe = { state, P, forest, boss, plot, scene, renderer, teleport: (x, y, z) => teleport(P, x, y, z), act: doAct, giveEgg, grabEgg, spawnEgg: (i, r) => spawnEgg(forest, i, r), interact, beginPlay, get mode() { return mode; }, BIOMES, FOREST_CLOUDS };
