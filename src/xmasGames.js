// 🎮 CHRISTMAS MINI GAMES（Issue #33，小朋友 2026-12-05）
// 「the mini game will be in the middle each 30 min it rotates a game … you can press e to play the mini game or press r to
//   re roll mini game which costs 100k also you get a new Christmas mini game pet for a very low chance when you get first (0.1%)」
// - 2026-12-06 小朋友：「THE MINIGAME EVENT TELEPORTS YOU TO A MAP AND PUT IT ELSEWHERE」→ 圓形雪場喺好遠自己一個地圖（MINI_FIELD）；
//   Hub 東半邊淨係一個 🎮 傳送門（MINI_PORTAL）+ 大屏幕：而家輪到邊個遊戲、仲有幾耐換；冇人玩嗰陣機械人喺場入面自己打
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
import { MINI_FIELD as F, MINI_PORTAL as P } from './miniFieldShape.js';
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
const ACT = 6;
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
  // ---- 🌲 場外：大雪地 + 一圈松樹（自己一個地圖，唔再喺 Hub）----
  {
    const ground = new THREE.Mesh(new THREE.CircleGeometry(F.r + 70, 64), new THREE.MeshStandardMaterial({ map: noiseTexture(0xf1f6fc, 0.04, 22, 22), roughness: 0.95 }));
    ground.rotation.x = -PI / 2;
    ground.position.set(F.x, 0.0, F.z);
    ground.receiveShadow = true;
    field.add(ground);
    const rand = seeded(606);
    const leaf = M(0x1f6b3a, { roughness: 0.85 });
    const snowM = M(0xf6faff, { roughness: 0.95 });
    const wood = M(0x8d6e63);
    for (let i = 0; i < 80; i++) {
      const a = (i / 80) * PI * 2 + rand() * 0.05;
      const r = F.r + 8 + rand() * 30;
      const x = F.x + Math.cos(a) * r;
      const z = F.z + Math.sin(a) * r;
      const k = 1 + rand() * 1.1;
      add(field, cyl(0.28 * k, 0.36 * k, 1.3 * k, 6), wood, x, 0.65 * k, z);
      for (let j = 0; j < 3; j++) {
        add(field, new THREE.ConeGeometry((2.2 - j * 0.6) * k, 2 * k, 7), leaf, x, (1.7 + j * 1.25) * k, z);
        add(field, new THREE.ConeGeometry((2.0 - j * 0.6) * k, 0.4 * k, 7), snowM, x, (2.0 + j * 1.25) * k, z, false);
      }
    }
  }

  // ---- 🎮 Hub 入面嘅傳送門（撳 E 去小遊戲場）----
  const portal = new THREE.Group();
  portal.position.set(P.x, 0, P.z);
  // 面向 Hub 中間（group 嘅 +z = 前面）
  const toC = { x: 0 - P.x, z: 24 - P.z };
  const toL = Math.hypot(toC.x, toC.z);
  const fx = toC.x / toL;
  const fz = toC.z / toL;
  portal.rotation.y = Math.atan2(fx, fz);
  scene.add(portal);
  add(portal, cyl(4.2, 4.6, 0.5, 40), M(0x1565c0, { roughness: 0.6 }), 0, 0.25, 0);
  add(portal, cyl(3.8, 3.8, 0.06, 40), M(0xe3f2fd, { roughness: 0.4 }), 0, 0.53, 0, false);
  const pRing = add(portal, new THREE.TorusGeometry(2.6, 0.32, 12, 48), GLOW(0x40c4ff, 2), 0, 3.4, 0, false);
  const pSwirl = add(portal, new THREE.CircleGeometry(2.4, 40), new THREE.MeshBasicMaterial({ color: 0x80d8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), 0, 3.4, 0, false);
  const pStars = [];
  for (let i = 0; i < 10; i++) {
    const m = add(portal, new THREE.OctahedronGeometry(0.16, 0), GLOW(i % 2 ? 0xffd54f : 0xe1f5fe, 1.8), 0, 3.4, 0, false);
    pStars.push(m);
  }
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 12; k++) add(portal, box(0.55, 0.55, 0.55), M(k % 2 ? 0xfafafa : 0x1e88e5), sx * 3.4, 0.3 + k * 0.55, 0).rotation.y = k * 0.3;
    add(portal, new THREE.OctahedronGeometry(0.45, 0), GLOW(0xffd54f, 1.6), sx * 3.4, 7.1, 0, false);
  }
  add(portal, rbox(8.2, 3.4, 0.4, 0.1), M(0x0d2b4f), 0, 9.3, 0.15);
  const hubSign = dynamicSign(7.8, 3.0);
  hubSign.mesh.position.set(0, 9.3, -0.08);
  hubSign.mesh.rotation.y = PI;
  portal.add(hubSign.mesh);
  const back = dynamicSign(7.8, 3.0);
  back.mesh.position.set(0, 9.3, 0.38);
  portal.add(back.mesh);
  // 兩條柱（local x ±3.4）嘅世界位置
  for (const k of [-1, 1]) addCollider(P.x + fz * 3.4 * k, P.z - fx * 3.4 * k, 0.5);
  const S = { x: P.x + fx * 2, z: P.z + fz * 2 }; // 撳 E 嘅位（傳送門前面）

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
    ctx.goHome(P.x + fx * 6, P.z + fz * 6, Math.atan2(-fx, -fz)); // 返 Hub 傳送門前面，望住 Hub 中間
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
      pRing.rotation.z = time * 0.8;
      pSwirl.material.opacity = 0.45 + Math.sin(time * 3) * 0.15;
      pStars.forEach((m, i) => {
        const a = time * 1.5 + (i / pStars.length) * PI * 2;
        m.position.set(Math.cos(a) * 2.6, 3.4 + Math.sin(a) * 2.6, 0);
        m.rotation.y = time * 3;
      });
      holo.rotation.y = time * 1.2;
      holo.position.y = 11.6 + Math.sin(time * 2) * 0.15;
      ringGlow.material.emissiveIntensity = 1.2 + Math.sin(time * 3) * 0.5;
      signT -= dt;
      if (signT <= 0) {
        signT = 1;
        const g = current();
        const lines = [
          { text: '🎮 MINI GAME', size: 0.3 },
          { text: `${g.emoji} ${g.name}`, size: 0.42 },
          { text: `Next game in ${mmss(leftSec())} · E play · R re-roll`, size: 0.2 },
        ];
        sign.draw(THEMES.ice, lines);
        hubSign.draw(THEMES.ice, lines);
        back.draw(THEMES.ice, lines);
      }
      if (!game) {
        // 冇人玩：機械人自己打（近先計，慳電）
        if (demoOn !== current()) {
          demoOn = current();
          showOnly(demoOn);
          demoOn.demo?.();
          // 2026-12-06 小朋友：「the hell is this guy」→ 機械人一開始喺 (0,0,0)（Hub 北閘），要 update 先擺入場；
          // 而 demo 淨係玩家近先 update → 即刻行一格擺好佢哋
          demoOn.update?.(0.001, time);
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
    debug: { portalSigns: () => [hubSign, back], start: startGame, games, skip: (sec = 85) => game?.skip?.(sec), forcePet: () => (forcePet = true), legends: (n) => ((gs().legend = n - 1), legendCaught()) }, // game.xmasGames.debug.skip()
  };
}
