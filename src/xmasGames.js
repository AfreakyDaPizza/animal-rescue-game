// 🎮 CHRISTMAS MINI GAMES（Issue #33，小朋友 2026-12-05）
// 「the mini game will be in the middle each 30 min it rotates a game … you can press e to play the mini game or press r to
//   re roll mini game which costs 100k also you get a new Christmas mini game pet for a very low chance when you get first (0.1%)」
// - ❄️ Christmas Square 入面一個圓形舞台（MINI_STAGE）+ 大牌：而家輪到邊個遊戲、仲有幾耐換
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

export const MINI_STAGE = { x: 50, z: 12.5, r: 3.6 };
export const MINI_ROTATE_MIN = 30;
export const MINI_REROLL_COST = 100000;
export const MINI_REWARDS = [
  { canes: 120, petals: 30 }, // 第 1
  { canes: 80, petals: 20 },
  { canes: 50, petals: 12 },
  { canes: 25, petals: 6 }, // 其他
];
export const MINI_PET_CHANCE = 0.001; // 0.1%
const ACT = 6.5;
const PI = Math.PI;
const SLOT_MS = MINI_ROTATE_MIN * 60 * 1000;
const localMs = (now = Date.now()) => now - new Date(now).getTimezoneOffset() * 60000;
const slotNow = () => Math.floor(localMs() / SLOT_MS);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createXmasGames(ctx) {
  const { scene, camera, play = () => {}, popup = () => {}, announce = () => {} } = ctx;
  const field = new THREE.Group();
  scene.add(field);

  // ---- 🎮 場地底：雪地 + 一圈雪林 + 圍欄 ----
  {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(F.r + 30, 64), new THREE.MeshStandardMaterial({ map: noiseTexture(0xf1f6fc, 0.04, 18, 18), roughness: 0.95 }));
    floor.rotation.x = -PI / 2;
    floor.position.set(F.x, 0.01, F.z);
    floor.receiveShadow = true;
    field.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(F.r - 0.4, F.r + 0.3, 72), new THREE.MeshBasicMaterial({ color: 0x81d4fa, side: THREE.DoubleSide }));
    ring.rotation.x = -PI / 2;
    ring.position.set(F.x, 0.03, F.z);
    field.add(ring);
    const rand = seeded(330);
    const leaf = M(0x1f6b3a, { roughness: 0.85 });
    const snowM = M(0xf6faff, { roughness: 0.95 });
    const wood = M(0x8d6e63);
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * PI * 2 + rand() * 0.05;
      const r = F.r + 4 + rand() * 18;
      const x = F.x + Math.cos(a) * r;
      const z = F.z + Math.sin(a) * r;
      const s = 0.9 + rand() * 0.9;
      add(field, cyl(0.25 * s, 0.32 * s, 1.2 * s, 6), wood, x, 0.6 * s, z);
      for (let k = 0; k < 3; k++) {
        add(field, new THREE.ConeGeometry((2.1 - k * 0.55) * s, 1.9 * s, 7), leaf, x, (1.6 + k * 1.2) * s, z);
        add(field, new THREE.ConeGeometry((1.9 - k * 0.55) * s, 0.4 * s, 7), snowM, x, (1.9 + k * 1.2) * s, z, false);
      }
    }
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * PI * 2;
      add(field, box(0.25, 1.1, 0.25), M(i % 2 ? 0xe53935 : 0xfafafa), F.x + Math.cos(a) * (F.r + 0.6), 0.55, F.z + Math.sin(a) * (F.r + 0.6));
    }
  }

  const games = [createSnowballFight({ root: field, scene, camera, play, popup, field: F })];

  // ---- 舞台（Christmas Square 入面）----
  const S = MINI_STAGE;
  const stage = new THREE.Group();
  stage.position.set(S.x, 0, S.z);
  scene.add(stage);
  add(stage, cyl(S.r, S.r + 0.3, 0.5, 32), M(0x1565c0, { roughness: 0.6 }), 0, 0.25, 0);
  add(stage, cyl(S.r - 0.4, S.r - 0.4, 0.06, 32), M(0xe3f2fd, { roughness: 0.4 }), 0, 0.53, 0, false);
  const ringGlow = add(stage, new THREE.TorusGeometry(S.r + 0.15, 0.09, 8, 48), GLOW(0x80d8ff, 1.6), 0, 0.5, 0, false);
  ringGlow.rotation.x = PI / 2;
  // 兩條柱 + 大牌（向住廣場中間條路 +z）
  for (const s of [-1, 1]) {
    for (let k = 0; k < 9; k++) add(stage, box(0.45, 0.6, 0.45), M(k % 2 ? 0xfafafa : 0x1e88e5), s * 3.2, 0.3 + k * 0.6, -1.6).rotation.y = k * 0.3;
    add(stage, new THREE.OctahedronGeometry(0.4, 0), GLOW(0xffd54f, 1.5), s * 3.2, 5.8, -1.6, false);
  }
  const sign = dynamicSign(6.4, 2.4);
  sign.mesh.position.set(0, 4.3, -1.6);
  stage.add(sign.mesh);
  const holo = add(stage, new THREE.IcosahedronGeometry(0.7, 0), GLOW(0x80d8ff, 1.4), 0, 1.9, 0.6, false);
  snowman(stage, -2.2, 1.4, 0.55, 0.4, 0x1565c0);
  addCollider(S.x - 3.2, S.z - 1.6, 0.4);
  addCollider(S.x + 3.2, S.z - 1.6, 0.4);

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

  function startGame() {
    if (game) return;
    game = current();
    result = null;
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
    setTimeout(() => popup(`🏅 #${res.place} of ${res.players}! +${rw.canes} 🍭 Candy Canes${pet ? ` +${pet} 🌸 Petals` : ''}`), 300);
    if (res.place === 1) play('upgrade');
  }
  function leave() {
    game.stop();
    game = null;
    document.body.classList.remove('in-minigame');
    ctx.goHome(S.x, S.z + S.r + 2.5, PI);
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
    near: (pos) => Math.hypot(pos.x - S.x, pos.z - S.z) < ACT,
    interaction(pos) {
      if (game || Math.hypot(pos.x - S.x, pos.z - S.z) > ACT) return null;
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
    update(dt, time) {
      holo.rotation.y = time * 1.2;
      holo.position.y = 1.9 + Math.sin(time * 2) * 0.15;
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
      if (!game) return;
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
    debug: { start: startGame, games, skip: (sec = 85) => game?.skip?.(sec) }, // game.xmasGames.debug.skip()
  };
}
