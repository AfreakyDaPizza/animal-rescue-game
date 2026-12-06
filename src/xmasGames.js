// 🎮 CHRISTMAS MINI GAMES（Issue #33，小朋友 2026-12-05）
// 「the mini game will be in the middle each 30 min it rotates a game … you can press e to play the mini game or press r to
//   re roll mini game which costs 100k also you get a new Christmas mini game pet for a very low chance when you get first (0.1%)」
// - Hub 東半邊一個好大嘅圓形雪場（MINI_FIELD，src/miniFieldShape.js；Issue #34 搬入 Hub）+ 門口頂大屏幕：而家輪到邊個遊戲、仲有幾耐換；冇人玩嗰陣機械人自己打
// - 每 MINI_ROTATE_MIN 分鐘（真實時鐘）輪一個；撳 R（$MINI_REROLL_COST）= 自己轉第二個（到下一輪為止）
// - 撳 E = 玩：傳送去好遠嘅 🎮 小遊戲場地（MINI_FIELD，src/miniFieldShape.js），玩完自動返舞台
// - 名次獎：🍭 Candy Canes + 🌸 Snowy Petals（MINI_REWARDS）；第一名有 MINI_PET_CHANCE 機會攞小遊戲寵物（未做好就唔出）
// 遊戲：src/snowballFight.js（❄️ Snowball Fight）…之後加 Santa Driver、Tree Decorator、Tundra Catch & Tame
// 用法（main.js）：createXmasGames({ scene, camera, play, popup, announce, teleport, goHome })
//   .interaction(pos)、.reroll(pos)、.click()、.update(dt, time, pos)、.active
// state.xmasGames = { slot, idx, played }（R 轉咗嘅遊戲只係呢一輪有效）

import * as THREE from 'three';
import { state, save } from './state.js';
import { XMAS_SQUARE } from './hubShape.js';
import { MINI_FIELD as F } from './miniFieldShape.js';
import { addCollider, noiseTexture } from './world.js';
import { dynamicSign, THEMES } from './signs.js';
import { M, GLOW, add, box, rbox, cyl, seeded, snowman } from './winterModels.js';
import { addCanes, addPetals } from './winterCurrency.js';
import { short as fmt } from './format.js';
import { createSnowballFight } from './snowballFight.js';
import { createTreeDecorator } from './treeDecorator.js';
import { createSantaDriver } from './santaDriver.js';
import { createTundraTame } from './tundraTame.js';
import { giveChestReward } from './chests.js';
import { renderHotbar } from './hud.js';
import { MINI_PETS, MINI_PET_CHANCE, TAIGA_GOLEM_NEED } from './data/miniGamePets.js';

export const MINI_ROTATE_MIN = 30;
export const MINI_REROLL_COST = 100000;
export const MINI_REWARDS = [
  { canes: 120, petals: 30 }, // 第 1
  { canes: 80, petals: 20 },
  { canes: 50, petals: 12 },
  { canes: 25, petals: 6 }, // 其他
];
const ACT = 5;
const PI = Math.PI;
const SLOT_MS = MINI_ROTATE_MIN * 60 * 1000;
const localMs = (now = Date.now()) => now - new Date(now).getTimezoneOffset() * 60000;
const slotNow = () => Math.floor(localMs() / SLOT_MS);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createXmasGames(ctx) {
  const { scene, camera, play = () => {}, popup = () => {}, announce = () => {} } = ctx;
  const field = new THREE.Group();
  scene.add(field);

  // ---- 🏟️ 大圓場（Hub 東半邊，Issue #34「very big and should show in hub」）----
  const W = 1.6; // 圍牆高
  {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(F.r, 64), new THREE.MeshStandardMaterial({ map: noiseTexture(0xeaf4fd, 0.05, 5, 5), roughness: 0.9 }));
    floor.rotation.x = -PI / 2;
    floor.position.set(F.x, 0.06, F.z);
    floor.receiveShadow = true;
    field.add(floor);
    const lines = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.6, 48), new THREE.MeshBasicMaterial({ color: 0x4fc3f7 }));
    lines.rotation.x = -PI / 2;
    lines.position.set(F.x, 0.08, F.z);
    field.add(lines);
    const wallM = M(0xf4f9ff, { roughness: 0.9 });
    const capM = M(0x81d4fa, { roughness: 0.35 });
    const n = 56;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2;
      const x = F.x + Math.cos(a) * F.r;
      const z = F.z + Math.sin(a) * F.r;
      const seg = add(field, rbox((2 * PI * F.r) / n + 0.12, W, 1.1, 0.2), wallM, x, W / 2, z);
      seg.rotation.y = -a + PI / 2;
      add(field, rbox((2 * PI * F.r) / n + 0.14, 0.22, 1.25, 0.4), capM, x, W, z, false).rotation.y = -a + PI / 2;
      if (i % 4 === 0) {
        for (let k = 0; k < 6; k++) add(field, box(0.3, 0.42, 0.3), M(k % 2 ? 0xfafafa : 0x1e88e5), x, W + 0.2 + k * 0.42, z, false).rotation.y = k * 0.3;
        add(field, new THREE.SphereGeometry(0.22, 10, 8), GLOW([0xff5252, 0x69f0ae, 0xffd54f, 0x40c4ff][(i / 4) % 4], 1.8), x, W + 2.85, z, false);
      }
    }
  }
  // 入口（西邊，向住 Hub 中間）：拐杖糖拱門 + 頂上大屏幕
  const GATE = { x: F.x - F.r - 1.6, z: F.z };
  {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 16; k++) add(field, box(0.6, 0.6, 0.6), M(k % 2 ? 0xfafafa : 0xe53935), F.x - F.r - 0.2, 0.3 + k * 0.6, F.z + s * 3).rotation.y = k * 0.3;
      add(field, new THREE.OctahedronGeometry(0.55, 0), GLOW(0xffd54f, 1.6), F.x - F.r - 0.2, 10.2, F.z + s * 3, false);
      addCollider(F.x - F.r - 0.2, F.z + s * 3, 0.5);
    }
    add(field, rbox(0.5, 4.6, 9.8, 0.1), M(0x0d2b4f), F.x - F.r - 0.05, 7.4, F.z); // 屏幕框
  }
  const sign = dynamicSign(9.2, 4.2);
  sign.mesh.position.set(F.x - F.r - 0.34, 7.4, F.z);
  sign.mesh.rotation.y = -PI / 2; // 向住 -x（Hub 中間）
  field.add(sign.mesh);
  const holo = add(field, new THREE.IcosahedronGeometry(0.8, 0), GLOW(0x80d8ff, 1.4), F.x - F.r - 0.2, 11.6, F.z, false);
  const ringGlow = add(field, new THREE.TorusGeometry(F.r + 0.05, 0.1, 8, 96), GLOW(0x80d8ff, 1.6), F.x, 0.12, F.z, false);
  ringGlow.rotation.x = PI / 2;

  const games = [
    createSnowballFight({ root: field, scene, camera, play, popup, field: F }),
    createTreeDecorator({ root: field, camera, play, popup, field: F }),
    createSantaDriver({ root: field, camera, play, popup, field: F, place: (x, z, rotY) => ctx.place?.(x, z, rotY) }),
    createTundraTame({ root: field, camera, play, popup, field: F, onLegend: () => legendCaught() }),
  ];
  const showOnly = (g) => games.forEach((x) => x.show?.(x === g));
  const S = GATE;

  const gs = () => (state.xmasGames ??= { slot: -1, idx: 0, played: 0 });
  function currentIdx() {
    const g = gs();
    if (g.slot === slotNow()) return g.idx % games.length;
    return slotNow() % games.length;
  }
  const current = () => games[currentIdx()];
  const leftSec = () => (SLOT_MS - (localMs() % SLOT_MS)) / 1000;

  let game = null; // 玩緊
  let endT = 0;
  let result = null;
  let signT = 0;
  let demoOn = null; // 示範緊邊個遊戲

  function startGame() {
    if (game) return;
    game = current();
    result = null;
    demoOn = null;
    showOnly(game);
    ctx.teleport(game.arrive.x, game.arrive.z, game.arrive.rotY);
    game.start();
    document.body.classList.add('in-minigame');
    announce(`${game.emoji} ${game.name.toUpperCase()}! ${game.how}`);
  }
  function finish(res) {
    const rw = MINI_REWARDS[Math.min(res.place - 1, MINI_REWARDS.length - 1)];
    addCanes(rw.canes);
    const pet = addPetals(rw.petals);
    gs().played += 1;
    save();
    const head = res.byDistance ? `🛷 ${res.score} m - prize level ${res.place}` : `🏅 #${res.place} of ${res.players}`;
    setTimeout(() => popup(`${head}! +${rw.canes} 🍭 Candy Canes${pet ? ` +${pet} 🌸 Petals` : ''}`), 300);
    if (res.place === 1) play('upgrade');
    // 🐾 第一名：0.1% 機會攞呢個遊戲嘅寵物（Taiga Golem 唔係咁攞，要 100 隻 Legendary）
    const mpet = MINI_PETS.find((p) => p.game === game.id && p.game !== 'tame');
    if (res.place === 1 && mpet && (Math.random() < MINI_PET_CHANCE || forcePet)) {
      forcePet = false;
      givePet(mpet, `🎉 0.1% LUCK! You won a ${mpet.rarity.toUpperCase()} ${mpet.name}!`);
    }
  }
  let forcePet = false;
  function givePet(pet, text) {
    giveChestReward({ name: pet.name, rarity: pet.rarity });
    save();
    renderHotbar();
    play('magic');
    setTimeout(() => announce(text), 1200);
  }
  // 🌲 Tundra Catch & Tame：套中 ⭐ Legendary 累積 TAIGA_GOLEM_NEED 隻 → Taiga Golem（一次）
  function legendCaught() {
    const g = gs();
    g.legend = (g.legend || 0) + 1;
    if (g.legend >= TAIGA_GOLEM_NEED && !g.taigaGolem) {
      g.taigaGolem = true;
      const pet = MINI_PETS.find((p) => p.game === 'tame');
      givePet(pet, `🌲 ${TAIGA_GOLEM_NEED} LEGENDARIES CAUGHT! The ETERNAL TAIGA GOLEM wakes up and joins you!`);
    }
    save();
    return g.legend;
  }
  function leave() {
    game.stop();
    game = null;
    document.body.classList.remove('in-minigame');
    ctx.goHome(S.x - 1.5, S.z, PI / 2); // 門口出面，望住 Hub 中間
    demoOn = null; // 下一格重新開示範
  }

  function reroll() {
    if (games.length < 2) {
      popup('🎲 Only 1 mini game so far - more are coming soon!');
      play('wrong');
      return;
    }
    if (state.money < MINI_REROLL_COST) {
      popup(`💰 You need $${fmt(MINI_REROLL_COST)} to re-roll!`);
      play('wrong');
      return;
    }
    state.money -= MINI_REROLL_COST;
    const now = currentIdx();
    let idx = now;
    while (idx === now) idx = Math.floor(Math.random() * games.length);
    Object.assign(gs(), { slot: slotNow(), idx });
    save();
    play('magic');
    popup(`🎲 New mini game: ${games[idx].emoji} ${games[idx].name}!`);
    signT = 0;
  }

  return {
    get active() {
      return !!game;
    },
    lockMove: () => !!game && !!game.lockMove?.(), // 🛷 坐喺雪橇：main.js 唔郁 WASD
    near: (pos) => Math.hypot(pos.x - S.x, pos.z - S.z) < ACT,
    interaction(pos) {
      if (game) return result ? null : game.interaction?.(pos) || null; // 玩緊：交俾個遊戲（例如 🎄 掛裝飾）
      if (Math.hypot(pos.x - S.x, pos.z - S.z) > ACT) return null;
      const g = current();
      return { prompt: `<kbd>E</kbd> ${g.emoji} Play ${g.name} · <kbd>R</kbd> re-roll ($${fmt(MINI_REROLL_COST)})`, action: startGame };
    },
    reroll(pos) {
      if (game || Math.hypot(pos.x - S.x, pos.z - S.z) > ACT) return false;
      reroll();
      return true;
    },
    click() {
      if (game && !result) game.click();
    },
    update(dt, time, pos) {
      holo.rotation.y = time * 1.2;
      holo.position.y = 11.6 + Math.sin(time * 2) * 0.15;
      ringGlow.material.emissiveIntensity = 1.2 + Math.sin(time * 3) * 0.5;
      signT -= dt;
      if (signT <= 0) {
        signT = 1;
        const g = current();
        sign.draw(THEMES.ice, [
          { text: '🎮 MINI GAME', size: 0.3 },
          { text: `${g.emoji} ${g.name}`, size: 0.42 },
          { text: `Next game in ${mmss(leftSec())} · E play · R re-roll`, size: 0.2 },
        ]);
      }
      if (!game) {
        // 冇人玩：機械人自己打（近先計，慳電）
        if (demoOn !== current()) {
          demoOn = current();
          showOnly(demoOn);
          demoOn.demo?.();
        }
        if (demoOn && pos && Math.hypot(pos.x - F.x, pos.z - F.z) < 90) demoOn.update(dt, time);
        return;
      }
      if (result) {
        endT -= dt;
        game.update(dt, time);
        if (endT <= 0) leave();
        return;
      }
      const res = game.update(dt, time);
      if (res) {
        result = res;
        endT = 4;
        finish(res);
      }
    },
    debug: { start: startGame, games, skip: (sec = 85) => game?.skip?.(sec), forcePet: () => (forcePet = true), legends: (n) => ((gs().legend = n - 1), legendCaught()) }, // game.xmasGames.debug.skip()
  };
}
