// 📖 12-13 Admin Abuse 劇本（Issue #38，小朋友 2026-12-11）：
// 「in the middle of the admin abuse the whole maps shakes and colapses into rubble then you wake up inside the lab you break through
//   and the mission is rescue Gunner and find the radioactive shards … then find the secret ranger to help forge the lab keycard and
//   krampus will be waiting there … you defeat him … (Afreaky and the krampus will talk) … cutscene you ran to the snowy village
//   return to hub and see it completely different you spawned … between the godfall and starfall biome … cutscene ends admin abuse
//   continues the map restored」
//
// 流程（state.aa.story = { phase, step, wall, ice, got, keycard, door, missionAt }）：
//   phase 'collapse'：📳 畫面震（遊戲入面 7 秒，越震越勁）→ 🎬 崩塌短片（地裂、地塊打斜、碎石、跌石、塵）→ 黑畫面
//   phase 'mission'：🧪 你喺爛咗嘅實驗室醒返（aaLab.js，地圖 aaLabShape.js）
//     step 'wall'   🧱 打爛裂牆（E／click 揮棒 × WALL_HITS）
//     step 'gunner' 💥 救 Gunner（打爛冰籠 × ICE_HITS）→ 佢講解
//     step 'shards' ☢️ 搵 5 粒輻射碎片（Geiger 越近越快「嘀」）
//     step 'ranger' 🥷 秘密房開咗 → 同 Collab Ranger 傾偈 → 🎬 打 Keycard 短片
//     step 'door'   🪪 用 Keycard 開大閘 → 🎬 Krampus 出場
//     step 'boss'   😈 打 Krampus（aaKrampus.js）；暈低 = 由門口再嚟
//     step 'talk'   🎬 Krampus 跌咗喺地，Afreaky 同佢傾偈
//   phase 'reveal'：🎬 跑過 Snowy Village → 返到 Hub 變晒碎石 → ✨ 地圖修好 → 🧱 Hub 西牆預告（Godfall + Starfall 2027-01-03 先開）
//   phase 'done'：Admin Abuse 繼續（adminAbuse.js 嘅時鐘喺成段劇情入面停咗：aa.hold()／aa.release()）
// reload：照 phase／step 擺返你喺啱嘅位（短片中途 reload = 跳去下一步）
// 測試（DEV）：game.aaStory.collapse() / .mission(step) / .reveal() / .skip() / .shards() / .win() / .state()
import * as THREE from 'three';
import { state, save } from './state.js';
import { playMovie, once, shake as movieShake, movie } from './movie.js';
import { addSounds } from './sound.js';
import { createAaLab, buildRadShard, buildKeycard } from './aaLab.js';
import { createAaKrampus, KR_HP, KR_HEARTS } from './aaKrampus.js';
import { createCollapse, shakeCanvas } from './aaCollapse.js';
import { AA_LAB, AA_LAB_NAME, aaLabFlags, inAaLab, aaLabWalkable, WAKE_SPOT, CRACK_SPOT, GUNNER_CELL, RANGER_SPOT, ANVIL_SPOT, DOOR_SPOT, ARENA_IN, ARENA, KRAMPUS_HOME, SHARD_SPOTS } from './aaLabShape.js';
import { buildVillage } from './dimension/village.js';
import { buildAvatar, applyRangerSkin } from './thirdPerson.js';
import { RANGER_SKINS } from './skins.js';
import { buildPizza } from './snowBoss.js';
import { createTalk } from './speechBubble.js';
import { HUB, HUB_SPAWN } from './hubShape.js';
import * as BL from './data/biomeList.js'; // 🧱 HUB_WEST_GATE（尾段片影 Hub 西牆預告）

export const WALL_HITS = 6;
export const ICE_HITS = 8;
const TREMOR_SECONDS = 7;
const SKIP_AFTER = 10 * 60; // 任務做咗 10 分鐘：出「⏭ Skip」掣（唔好卡住成場 Admin Abuse）
const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const W = (lx, y, lz) => V(AA_LAB.x + lx, y, AA_LAB.z + lz); // 實驗室本地 → 世界
const VILLAGE_OFF = { x: 7000, z: 400 }; // 🎬 短片用：Snowy Village 搬一份嚟呢度（好遠，冇人行到）

addSounds({
  geiger: (t, { noise, tone }) => {
    noise(t, 0.025, { vol: 0.22, freq: 3800, q: 1.2, type: 'bandpass' });
    tone(1900, t, 0.02, { type: 'square', vol: 0.03 });
  },
  forge: (t, { noise, tone }) => {
    tone(1250, t, 0.5, { type: 'triangle', vol: 0.12, slide: 0.98 });
    tone(2500, t, 0.35, { type: 'sine', vol: 0.06 });
    noise(t, 0.12, { vol: 0.2, freq: 4200, q: 0.8, type: 'bandpass' });
  },
  crumble: (t, { noise, tone }) => {
    noise(t, 1.2, { vol: 0.32, freq: 260, q: 0.6, type: 'lowpass' });
    tone(55, t, 1.1, { type: 'sawtooth', vol: 0.1, slide: 0.6 });
  },
});

const STEPS = ['wall', 'gunner', 'shards', 'ranger', 'door', 'boss', 'talk'];
const OBJ = [
  ['wall', '🧱', 'Break through the cracked wall'],
  ['gunner', '💥', 'Rescue Gunner'],
  ['shards', '☢️', 'Find the radioactive shards'],
  ['ranger', '🥷', 'Find the secret ranger'],
  ['door', '🪪', 'Open the sealed door with the keycard'],
  ['boss', '😈', 'Defeat KRAMPUS'],
];

export function createAaStory(ctx) {
  const { scene, camera, play, popup, announce } = ctx;
  const lab = createAaLab(scene);
  let kr = null;
  let collapse = null;
  let village = null;
  let cast = null; // 短片用嘅公仔（你、Afreaky）
  let teaseGlow = null; // 🧱 尾段片 Hub 西牆罅嘅金光（1 月 3 號預告）
  const S = { tremor: 0, tremorT: 0, shake: 0, geigerT: 0, swingCd: 0, fightIntro: false, lastNear: '', skipShown: false, crumbleT: 0, revealK: 0, sky: 'none' };
  const st = () => state.aa?.story || null;
  let previewEnd = null; // 🎬 Issue #39 控制面板預覽：有呢個 = 唔改劇情，片完叫佢
  const setStory = (o) => {
    if (!state.aa || previewEnd) return;
    state.aa.story = { ...(state.aa.story || {}), ...o };
    save();
  };
  const local = () => ({ x: camera.position.x - AA_LAB.x, z: camera.position.z - AA_LAB.z });
  const inLab = () => inAaLab(camera.position.x, camera.position.z);
  const near = (p, q, d) => Math.hypot(p.x - q.x, p.z - q.z) < d;

  // ---------- HUD ----------
  const css = document.createElement('style');
  css.textContent = `
#aa13 { position: fixed; left: 12px; top: calc(64px + env(safe-area-inset-top, 0px)); z-index: 9; pointer-events: none; font: 600 13px/1.35 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #e3f2fd; max-width: 290px; }
#aa13 .card { padding: 10px 12px; border-radius: 16px; background: linear-gradient(180deg, rgba(20,30,70,0.88), rgba(10,16,40,0.84)); border: 1.5px solid rgba(118,255,3,0.55); box-shadow: 0 6px 18px rgba(0,0,0,0.35), 0 0 18px rgba(118,255,3,0.18); backdrop-filter: blur(6px); }
#aa13 .t { font-weight: 800; font-size: 14px; color: #b2ff59; margin-bottom: 6px; letter-spacing: 0.3px; }
#aa13 .o { display: flex; gap: 8px; align-items: baseline; padding: 2px 0; opacity: 0.7; }
#aa13 .o.now { opacity: 1; color: #fff; font-weight: 800; }
#aa13 .o.done { opacity: 0.8; color: #a5d6a7; text-decoration: line-through; text-decoration-color: rgba(165,214,167,0.6); }
#aa13 .o .ic { width: 18px; text-align: center; flex: none; }
#aa13 .o.now .ic { animation: aa13-bob 1s ease-in-out infinite; }
#aa13 .geiger { margin-top: 8px; display: flex; gap: 3px; align-items: center; font-size: 12px; color: #ccff90; }
#aa13 .geiger i { display: inline-block; width: 12px; height: 9px; border-radius: 2px; background: rgba(255,255,255,0.15); }
#aa13 .geiger i.on { background: #76ff03; box-shadow: 0 0 8px #76ff03; }
#aa13 .skip { pointer-events: auto; margin-top: 8px; padding: 4px 10px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.4); background: rgba(255,255,255,0.12); color: #fff; font: 700 12px Fredoka, system-ui, sans-serif; cursor: pointer; }
@keyframes aa13-bob { 50% { transform: translateY(-2px) scale(1.1); } }
#aa13-boss { position: fixed; left: 50%; top: calc(118px + env(safe-area-inset-top, 0px)); transform: translateX(-50%); z-index: 9; pointer-events: none; width: min(520px, 80vw); text-align: center; font: 800 15px Fredoka, system-ui, sans-serif; color: #fff; text-shadow: 0 2px 4px #000; }
#aa13-boss .bar { margin-top: 4px; height: 16px; border-radius: 999px; background: rgba(0,0,0,0.55); border: 2px solid #ffd740; overflow: hidden; box-shadow: 0 0 14px rgba(255,23,68,0.45); }
#aa13-boss .fill { height: 100%; background: linear-gradient(90deg, #b71c1c, #ff1744, #ff8a65); transition: width 0.25s; }
#aa13-boss .hearts { margin-top: 6px; font-size: 22px; letter-spacing: 2px; }
#aa13-boss .tip { margin-top: 4px; font-size: 13px; color: #ffe082; font-weight: 700; }
#aa13-hurt { position: fixed; inset: 0; z-index: 8; pointer-events: none; box-shadow: inset 0 0 120px 40px rgba(255,0,40,0.65); opacity: 0; transition: opacity 0.35s; }
#aa13-wake { position: fixed; inset: 0; z-index: 9000; pointer-events: none; background: #000; opacity: 0; transition: opacity 1.6s; }
body.mobile #aa13 { top: calc(150px + env(safe-area-inset-top, 0px)); transform: none; max-width: 42vw; font-size: 10.5px; }
body.mobile #aa13 .card { padding: 6px 8px; border-radius: 12px; }
body.mobile #aa13 .t { font-size: 11.5px; margin-bottom: 3px; }
body.mobile #aa13-boss { top: calc(96px + env(safe-area-inset-top, 0px)); font-size: 12px; }
body.mobile #aa13-boss .hearts { font-size: 16px; }
body.in-movie #aa13, body.in-movie #aa13-boss { display: none; }
`;
  document.head.appendChild(css);
  const hud = document.createElement('div');
  hud.id = 'aa13';
  hud.hidden = true;
  document.body.appendChild(hud);
  const bossHud = document.createElement('div');
  bossHud.id = 'aa13-boss';
  bossHud.hidden = true;
  document.body.appendChild(bossHud);
  const hurtFx = document.createElement('div');
  hurtFx.id = 'aa13-hurt';
  document.body.appendChild(hurtFx);
  const wakeFx = document.createElement('div');
  wakeFx.id = 'aa13-wake';
  document.body.appendChild(wakeFx);
  hud.addEventListener('click', (e) => {
    if (e.target.closest('.skip')) api.skip();
  });
  let lastHud = '';
  function renderHud(geigerBars = -1) {
    const s = st();
    const on = s?.phase === 'mission' && inLab() && !movie.active;
    hud.hidden = !on;
    bossHud.hidden = !(on && s.step === 'boss' && kr?.on);
    if (!on) return;
    const cur = STEPS.indexOf(s.step);
    const rows = OBJ.map(([id, ic, text]) => {
      const i = STEPS.indexOf(id);
      const cls = i < cur ? 'done' : i === cur ? 'now' : '';
      const extra = id === 'shards' ? ` (${(s.got || []).length}/${SHARD_SPOTS.length})` : id === 'wall' && i === cur ? ` (${s.wall || 0}/${WALL_HITS})` : id === 'gunner' && i === cur && (s.ice || 0) > 0 ? ` (${s.ice}/${ICE_HITS})` : '';
      return `<div class="o ${cls}"><span class="ic">${i < cur ? '✅' : ic}</span><span>${text}${extra}</span></div>`;
    }).join('');
    const geiger = geigerBars >= 0 ? `<div class="geiger">☢️ Geiger ${[0, 1, 2, 3, 4, 5].map((k) => `<i class="${k < geigerBars ? 'on' : ''}"></i>`).join('')}</div>` : '';
    const missionSec = s.missionAt ? (Date.now() - s.missionAt) / 1000 : 0;
    const skip = missionSec > SKIP_AFTER && s.step !== 'talk' ? '<button class="skip">⏭ Skip to the end of the story</button>' : '';
    const html = `<div class="card"><div class="t">🧪 LAB MISSION</div>${rows}${geiger}${skip}</div>`;
    if (html !== lastHud) {
      hud.innerHTML = html;
      lastHud = html;
    }
    if (!bossHud.hidden) {
      const tip = kr.dizzy ? '💫 He is DIZZY! Hit him with your 🏏 bat! (E / Click)' : '🛡️ Dodge the red circles! Hit him when he gets dizzy.';
      const h = `😈 KRAMPUS<div class="bar"><div class="fill" style="width:${(kr.hp / KR_HP) * 100}%"></div></div><div class="hearts">${'❤️'.repeat(Math.max(0, Math.min(KR_HEARTS, kr.hearts)))}${'🖤'.repeat(Math.max(0, KR_HEARTS - kr.hearts))}</div><div class="tip">${tip}</div>`;
      if (bossHud.dataset.h !== h) {
        bossHud.innerHTML = h;
        bossHud.dataset.h = h;
      }
    }
  }

  // ---------- 對白泡泡（Gunner／Collab Ranger）----------
  const gunnerTalk = createTalk({ scene, play, blip: 'type', anchor: () => (lab.built?.gunner ? lab.built.gunner.head.getWorldPosition(V(0, 0, 0)).add(V(0, 1.3, 0)) : null), autoNext: 2.6 });
  const rangerTalk = createTalk({ scene, play, blip: 'type', anchor: () => (lab.built?.ranger ? lab.built.ranger.head.getWorldPosition(V(0, 0, 0)).add(V(0, 1.2, 0)) : null), autoNext: 2.6 });
  let talkEnd = null; // { talk, then }（講完最後一句之後幾秒做 then）
  function speak(talk, lines, then = null) {
    gunnerTalk.end();
    rangerTalk.end();
    talk.start(lines);
    talkEnd = { talk, then, wait: 0 };
  }

  // ---------- 入實驗室 ----------
  function ensureKr() {
    lab.build();
    kr ??= createAaKrampus(lab.built.root, { play });
    return kr;
  }
  function labState() {
    const s = st() || {};
    const i = STEPS.indexOf(s.step);
    lab.setState({ wall: i > 0, gunnerFree: i > 1, got: s.got || [], side: i > 2, keycard: !!s.keycard, door: !!s.door });
    aaLabFlags.wall = i > 0;
    aaLabFlags.side = i > 2;
    aaLabFlags.door = !!s.door;
    aaLabFlags.fight = s.step === 'boss';
    const g = lab.built.gunner;
    if (i > 1) {
      // 救咗：企喺冰籠外面；大閘開咗就企喺閘口守住
      if (i >= 4) {
        g.g.position.set(-5.5, 0, -54.5);
        g.g.rotation.y = PI * 0.85;
      } else {
        g.g.position.set(GUNNER_CELL.x + 3, 0, GUNNER_CELL.z);
        g.g.rotation.y = PI / 2;
      }
    } else {
      g.g.position.set(GUNNER_CELL.x + 0.4, 0, GUNNER_CELL.z);
      g.g.rotation.y = PI / 2;
    }
  }
  function enterLab({ wake = false } = {}) {
    const s = st();
    S.running = true;
    ensureKr();
    lab.show(true);
    labState();
    const i = STEPS.indexOf(s.step);
    // 擺位
    if (s.step === 'boss') startFight(false);
    else if (i >= 4) ctx.placePlayer(W(DOOR_SPOT.x, 0, DOOR_SPOT.z + 2).x, 0, W(0, 0, DOOR_SPOT.z + 2).z, 0);
    else if (i >= 1) ctx.placePlayer(W(0, 0, -17).x, 0, W(0, 0, -17).z, 0);
    else ctx.placePlayer(W(WAKE_SPOT.x, 0, WAKE_SPOT.z).x, 0, W(0, 0, WAKE_SPOT.z).z, WAKE_SPOT.rotY);
    if (s.step !== 'boss') {
      kr.pose(true);
      kr.stop();
    }
    if (s.step === 'talk') kr.lieDown();
    if (wake) {
      // 😵 醒返：黑畫面慢慢淡出 + 字
      wakeFx.style.transition = 'none';
      wakeFx.style.opacity = '1';
      void wakeFx.offsetWidth;
      wakeFx.style.transition = 'opacity 2.6s';
      setTimeout(() => (wakeFx.style.opacity = '0'), 300);
      setTimeout(() => announce('😵 You wake up inside a ruined lab...'), 900);
      setTimeout(() => ctx.say?.("Ranger?! Can you hear me?! You're inside KRAMPUS' SECRET LAB!", 6), 3200);
      setTimeout(() => ctx.say?.('Break through that cracked wall! Press E or click to smash it! 🏏', 6), 9000);
    } else announce(`🧪 ${OBJ.find((o) => o[0] === s.step)?.[2] || 'Lab mission'}!`);
  }

  // ---------- 😈 打 Krampus ----------
  function startFight(intro = true) {
    ensureKr();
    setStory({ step: 'boss' });
    labState();
    lab.closeDoor();
    ctx.placePlayer(W(ARENA_IN.x, 0, ARENA_IN.z).x, 0, W(0, 0, ARENA_IN.z).z, 0);
    kr.start();
    if (!intro) return;
    announce('😈 BOSS FIGHT: KRAMPUS!');
  }
  function onFightEvents(evs) {
    for (const e of evs) {
      if (e.type === 'shake') S.shake = Math.max(S.shake, e.k);
      if (e.type === 'hurt') {
        hurtFx.style.opacity = '1';
        setTimeout(() => (hurtFx.style.opacity = '0'), 260);
        S.shake = Math.max(S.shake, 0.5);
      }
      if (e.type === 'dizzy') popup('💫 Krampus is DIZZY! Hit him NOW! 🏏');
      if (e.type === 'ko') {
        play('knockedOut');
        announce('😵 Krampus knocked you out! Try again!');
        ctx.flash?.();
        kr.stop();
        setTimeout(() => startFight(false), 900);
      }
      if (e.type === 'fallen') {
        setStory({ step: 'talk' });
        aaLabFlags.fight = false;
        setTimeout(() => playTalk(), 1600);
      }
    }
  }

  // ---------- 🎬 短片 ----------
  function castMembers() {
    if (cast) return cast;
    const me = buildAvatar();
    const pizza = buildPizza();
    pizza.scale.setScalar(1.1);
    me.g.visible = false;
    pizza.visible = false;
    scene.add(me.g, pizza);
    cast = { me, pizza };
    return cast;
  }
  function dressMe() {
    const c = castMembers();
    applyRangerSkin({ avatar: c.me }, RANGER_SKINS.find((r) => r.id === ctx.skinId?.()) || RANGER_SKINS[0]);
    c.me.g.scale.setScalar(1.1);
    return c.me;
  }
  const runPose = (av, t, k = 1) => {
    const s = Math.sin(t * 11) * 0.9 * k;
    av.legs[0].rotation.x = s;
    av.legs[1].rotation.x = -s;
    av.arms[0].rotation.x = -s * 0.9;
    av.arms[1].rotation.x = s * 0.9;
    av.g.position.y = Math.abs(Math.sin(t * 11)) * 0.12 * k;
  };
  const standPose = (av) => {
    av.legs.forEach((l) => (l.rotation.x = 0));
    av.arms.forEach((a) => (a.rotation.set(0, 0, 0)));
    av.g.position.y = 0;
  };

  // 💥 崩塌短片
  function playCollapse() {
    collapse ??= createCollapse(scene);
    const C = V(HUB.cx, 0, HUB.cz);
    S.sky = 'collapse';
    playMovie(camera, {
      length: 13.5,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        [0, 4.5, { p: V(C.x + 46, 30, C.z + 50), l: V(C.x, 2, C.z) }, { p: V(C.x + 40, 26, C.z + 42), l: V(C.x, 2, C.z) }],
        [4.5, 9, { p: V(C.x - 8, 3, C.z + 20), l: V(C.x + 4, 1, C.z - 4) }, { p: V(C.x - 4, 4.5, C.z + 14), l: V(C.x + 4, 0, C.z - 4) }],
        [9, 13.5, { p: V(C.x, 18, C.z + 26), l: V(C.x, 0, C.z) }, { p: V(C.x, 48, C.z + 40), l: V(C.x, 0, C.z - 4) }],
      ],
      captions: [
        [0.3, '😱 The whole map is SHAKING!!!'],
        [4.7, '💥 The ground is cracking apart!'],
        [9.2, '🏚️ Everything is falling into RUBBLE!'],
      ],
      final: { at: 11.6, html: '💥 The map COLLAPSED...', length: 1.9 },
      update(t) {
        movieShake(0.35 + Math.min(1, t / 9) * 0.9);
        const k = Math.max(0, Math.min(1, (t - 3.5) / 7));
        collapse.setK(k);
        collapse.falling(t > 3 && t < 12);
        collapse.update(1 / 60, performance.now() / 1000);
        if (t > 0.2 && once('rumble')) play('meteorRumble');
        if (t > 4.6 && once('crack')) play('boom');
        if (t > 6.5 && once('crumble')) play('crumble');
        if (t > 9.3 && once('crumble2')) play('crumble');
        if (t > 10.5 && once('boom2')) play('boom');
      },
      onDone: () => {
        if (previewEnd) return previewEnd();
        collapse.setK(1);
        collapse.falling(false);
        S.sky = 'none';
        setStory({ phase: 'mission', step: 'wall', wall: 0, ice: 0, got: [], keycard: false, door: false, missionAt: Date.now() });
        enterLab({ wake: true });
      },
    });
  }

  // 🥷 打 Keycard 短片
  function playForge() {
    const L = lab.built;
    const A = W(ANVIL_SPOT.x, 0, ANVIL_SPOT.z);
    const R = L.ranger;
    const shardsFly = SHARD_SPOTS.map((_, i) => {
      const g = buildRadShard();
      g.scale.setScalar(0.6);
      g.visible = false;
      L.root.add(g);
      return g;
    });
    const start = V(ANVIL_SPOT.x - 3.5, 1.6, ANVIL_SPOT.z);
    const kc = L.keycard;
    kc.visible = false;
    playMovie(camera, {
      length: 10,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        [0, 4, { p: V(A.x - 5, 2.6, A.z + 3.5), l: V(A.x, 1.2, A.z) }, { p: V(A.x - 4.2, 2.3, A.z + 2.4), l: V(A.x, 1.1, A.z) }],
        [4, 7.5, { p: V(A.x - 3.6, 2.9, A.z + 3.4), l: V(A.x + 1, 1.7, A.z) }, { p: V(A.x - 3.1, 2.7, A.z + 2.9), l: V(A.x + 1, 1.7, A.z) }],
        [7.5, 10, { p: V(A.x - 2.6, 1.9, A.z), l: V(A.x, 1.45, A.z) }, { p: V(A.x - 1.9, 1.7, A.z), l: V(A.x, 1.45, A.z) }],
      ],
      lines: [
        [0.2, 3.6, () => R.head, '🥷 Collab Ranger: Radioactive shards? Perfect! Put them on my anvil...'],
        [4.2, 7.3, () => R.head, '🥷 Collab Ranger: One... two... THREE! *CLANG!*'],
        [7.6, 9.9, () => R.head, '🥷 Collab Ranger: Your LAB KEYCARD! Krampus is behind that big door. Be careful!'],
      ],
      update(t) {
        // 碎片飛去鐵砧
        shardsFly.forEach((g, i) => {
          const k = Math.max(0, Math.min(1, (t - 0.6 - i * 0.35) / 1.4));
          g.visible = k > 0 && t < 7.6;
          const a = (i / 5) * PI * 2 + t * 2;
          const end = V(ANVIL_SPOT.x + Math.cos(a) * 0.4 * (1 - Math.max(0, (t - 4) / 3)), 1.05, ANVIL_SPOT.z + Math.sin(a) * 0.4 * (1 - Math.max(0, (t - 4) / 3)));
          g.position.lerpVectors(start, end, k * k * (3 - 2 * k));
          g.position.y += Math.sin(k * PI) * 1.2;
          g.userData.spin.rotation.y = t * 5 + i;
        });
        // 打鐵：3 下
        const hit = t > 4 && t < 7.4 ? Math.max(0, Math.sin((t - 4) * PI * 1.8)) : 0;
        R.arms[1].rotation.x = -0.4 - hit * 2.2;
        for (const [k, at] of [['f1', 4.55], ['f2', 5.65], ['f3', 6.75]]) {
          if (t > at && once(k)) {
            play('forge');
            movieShake(0.25);
          }
        }
        if (t > 7.4) {
          kc.visible = true;
          kc.position.set(ANVIL_SPOT.x, 1.35 + Math.min(0.4, (t - 7.4) * 0.5), ANVIL_SPOT.z);
          if (once('kc')) play('upgrade');
        }
      },
      onDone: () => {
        shardsFly.forEach((g) => L.root.remove(g));
        R.arms[1].rotation.x = 0;
        kc.visible = false;
        if (previewEnd) return previewEnd();
        setStory({ step: 'door', keycard: true });
        labState();
        popup('🪪 You got the LAB KEYCARD! Use it on the sealed door at the end of the lab!');
        ctx.say?.('NICE! Now open that big sealed door with the keycard... Krampus is waiting! 😈', 5);
        ctx.placePlayer(W(RANGER_SPOT.x - 5.5, 0, RANGER_SPOT.z).x, 0, W(0, 0, RANGER_SPOT.z).z, PI / 2);
      },
    });
  }

  // 😈 Krampus 出場短片
  function playKrampusIntro() {
    ensureKr();
    const K = W(KRAMPUS_HOME.x, 0, KRAMPUS_HOME.z);
    kr.pose(true);
    lab.openDoor();
    setStory({ door: true });
    aaLabFlags.door = true;
    playMovie(camera, {
      length: 9,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        [0, 3, { p: W(0, 2.2, -56), l: W(0, 3, -80) }, { p: W(0, 2.6, -66), l: W(0, 4, -88) }],
        [3, 9, { p: V(K.x + 3, 3.2, K.z + 11), l: V(K.x, 5, K.z) }, { p: V(K.x + 1.5, 3.8, K.z + 7.5), l: V(K.x, 5.6, K.z) }],
      ],
      captions: [[0.2, '🚪 The sealed door opens...']],
      lines: [
        [3.2, 5.9, () => kr.head, '😈 Krampus: So... the little ranger escaped my lab!'],
        [6, 8.9, () => kr.head, '😈 Krampus: I CRUSHED your whole map... and now I will crush YOU! MWAHAHA!'],
      ],
      update(t) {
        kr.update(1 / 60, performance.now() / 1000, { x: 0, z: ARENA_IN.z }, 0);
        if (t > 3.1 && once('roar')) {
          play('roar');
          movieShake(0.8);
        }
      },
      onDone: () => (previewEnd ? previewEnd() : startFight(true)),
    });
  }

  // 🗣️ Krampus 打低咗：Afreaky 同 Krampus 傾偈
  function playTalk() {
    ensureKr();
    kr.lieDown(KRAMPUS_HOME.x, ARENA.z); // 鏡頭轉咗：擺喺圓形房中間（構圖好睇）
    const c = castMembers();
    const Kw = V(KRAMPUS_HOME.x + AA_LAB.x, 0, ARENA.z + AA_LAB.z);
    const P = Kw.clone().add(V(3.5, 0, 4.5)); // Afreaky 企嘅位
    c.pizza.position.copy(P);
    c.pizza.rotation.y = Math.atan2(Kw.x - P.x, Kw.z - P.z);
    c.pizza.visible = false;
    const me = dressMe();
    me.g.position.copy(Kw.clone().add(V(-3.5, 0, 4.5)));
    me.g.rotation.y = Math.atan2(-(Kw.x - me.g.position.x), -(Kw.z - me.g.position.z));
    standPose(me);
    me.g.visible = true;
    const pizzaHead = new THREE.Object3D();
    pizzaHead.position.y = 2.2;
    c.pizza.add(pizzaHead);
    const at = (x, y, z) => Kw.clone().add(V(x, y, z));
    playMovie(camera, {
      length: 33,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        [0, 4, { p: at(6, 3.2, 6), l: at(0, 0.8, 0) }, { p: at(4.5, 2.6, 4.5), l: at(0, 0.8, 0) }],
        [4, 9, { p: at(0, 3.6, 13), l: at(0, 1.3, 3) }, { p: at(0, 3.2, 11.5), l: at(0, 1.3, 3) }],
        [9, 16, { p: at(-1.5, 2.8, -3.5), l: P.clone().add(V(0, 1.6, 0)) }, { p: at(-1, 2.6, -2.8), l: P.clone().add(V(0, 1.6, 0)) }],
        [16, 26, { p: at(-2.4, 2, 4.4), l: at(0, 0.9, 0) }, { p: at(-1.8, 1.7, 3.6), l: at(0, 0.9, 0) }],
        [26, 33, { p: at(0, 6, 15), l: at(0, 1.5, 2) }, { p: at(0, 8, 18), l: at(0, 1.5, 2) }],
      ],
      captions: [[0.2, '😈 Krampus is too damaged to fight... he fell to the ground!'], [4.2, '']],
      lines: [
        [4.4, 8.8, () => pizzaHead, '🍕 Afreaky: RANGER! You did it!!! I fixed my admin powers and came as fast as I could!'],
        [9.2, 12.4, () => pizzaHead, '🍕 Afreaky: Hey KRAMPUS! Why did you wreck the whole map?!'],
        [12.6, 15.9, () => kr.head, '😈 Krampus: *cough* The Mutated Scientist built me... to freeze EVERY Christmas!'],
        [16.2, 19.4, () => kr.head, "😈 Krampus: My chains are broken... I'm too damaged... ugh..."],
        [19.6, 22.8, () => kr.head, "😈 Krampus: But this is NOT over! My Dimension is much bigger than this little lab..."],
        [23, 26, () => kr.head, '😈 Krampus: Deep in THE WILDERNESS my statue waits... Come find me... if you DARE!'],
        [26.3, 29.6, () => pizzaHead, "🍕 Afreaky: We'll be ready! Rangers never give up!"],
        [29.8, 32.8, () => pizzaHead, "🍕 Afreaky: Now RUN! This lab is falling apart! Let's go home!"],
      ],
      update(t) {
        const tt = performance.now() / 1000;
        kr.update(1 / 60, tt, { x: 0, z: 0 }, 0);
        if (t > 3.6) {
          if (once('afreaky')) {
            play('portal');
            c.pizza.visible = true;
          }
          const pop = Math.min(1, (t - 3.6) / 0.5);
          c.pizza.scale.setScalar(1.1 * (pop < 1 ? Math.sin(pop * PI * 0.5) * 1.15 : 1));
          c.pizza.position.y = Math.abs(Math.sin(tt * 3)) * 0.12;
        }
        // Krampus 最後化做紅煙消失
        if (t > 30.5) {
          kr.group.scale.setScalar(Math.max(0.01, 1.35 * (1 - (t - 30.5) / 1.5)));
          if (once('poof')) play('poof');
        }
        if (t > 28) movieShake(0.25);
      },
      onDone: () => {
        c.pizza.visible = false;
        me.g.visible = false;
        kr.hide();
        kr.group.scale.setScalar(1.35);
        if (previewEnd) return previewEnd();
        setStory({ phase: 'reveal', step: 'done' });
        aaLabFlags.fight = false;
        playReveal();
      },
    });
  }

  // 🎬 Snowy Village → 返 Hub（變晒碎石）→ ✨ 修好地圖 → 🧱 Hub 西牆預告（Godfall + Starfall 2027-01-03 先開）
  // 2026-12-12 小朋友（#38）：「the 2 new ones arent included at sunday and its expected to release at Jan 3rd sunday」
  // → 呢段片唔再開兩個新生態區、唔再影佢哋；西牆仍然係普通 Hub 牆（world.js westGateFill），Afreaky 預告一句
  function playReveal() {
    S.running = true;
    lab.show(false);
    collapse ??= createCollapse(scene);
    collapse.setK(1);
    if (!village) {
      village = new THREE.Group();
      village.position.set(VILLAGE_OFF.x, 0, VILLAGE_OFF.z);
      scene.add(village);
      try {
        buildVillage(village);
      } catch (e) {
        console.warn('village build failed', e);
      }
    }
    village.visible = true;
    const me = dressMe();
    me.g.visible = true;
    const pizza = castMembers().pizza;
    const vz = (z) => VILLAGE_OFF.z + z;
    const vx = (x) => VILLAGE_OFF.x + x;
    const hubBack = V(HUB.cx, 0, HUB.cz + 6);
    // 🧱 Hub 西牆（Godfall + Starfall 閘口將來喺度開；HUB_WEST_GATE）：牆喺圓周上
    const wz = BL.HUB_WEST_GATE?.z ?? 10.5;
    const wx = HUB.cx - Math.sqrt(Math.max(0, HUB.r ** 2 - (wz - HUB.cz) ** 2));
    const meAt = V(wx + 7, 0, wz - 1.2); // 你企喺牆前面
    const pzAt = V(wx + 7.5, 0, wz + 1.6); // Afreaky 喺你隔籬
    const pts = {
      // 村：由村口條路跑去廣場
      runA: V(vx(0), 0, vz(-338)), runB: V(vx(0), 0, vz(-376)),
    };
    // ✨ 牆罅透出嚟嘅金光（淨係呢段片見到；片完收走）
    teaseGlow ??= (() => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5, 0.5), new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set(wx + 0.9, 2.6, wz);
      m.visible = false;
      scene.add(m);
      return m;
    })();
    S.sky = 'village';
    playMovie(camera, {
      length: 24,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        // 1. Snowy Village：你跑過村
        [0, 6, { p: V(vx(5), 3.2, vz(-330)), l: V(vx(0), 1.5, vz(-342)) }, { p: V(vx(4), 3, vz(-362)), l: V(vx(0), 1.5, vz(-378)) }],
        // 2. 返到 Hub：成個 Hub 變晒碎石
        [6, 11, { p: V(hubBack.x + 3, 2.2, hubBack.z + 10), l: V(hubBack.x, 1.6, hubBack.z - 8) }, { p: V(hubBack.x - 6, 9, hubBack.z + 16), l: V(HUB.cx, 0, HUB.cz - 6) }],
        // 3. ✨ Afreaky 修返好個 Hub（高空）
        [11, 15.5, { p: V(HUB.cx + 30, 34, HUB.cz + 46), l: V(HUB.cx, 0, HUB.cz) }, { p: V(HUB.cx + 22, 26, HUB.cz + 36), l: V(HUB.cx, 0, HUB.cz) }],
        // 4. 🧱 西牆：你同 Afreaky 望住道牆（鏡頭喺你哋後面慢慢推近）
        [15.5, 20, { p: V(wx + 13, 3.0, wz - 0.2), l: V(wx, 3, wz) }, { p: V(wx + 11, 2.6, wz - 0.1), l: V(wx, 3.2, wz) }],
        // 5. 側面低鏡：你哋兩個 + 道牆，牆罅透出金光（有嘢喺後面…）
        [20, 24, { p: V(wx + 9.5, 1.7, wz + 5.5), l: V(wx + 2, 2.6, wz - 0.8) }, { p: V(wx + 8.5, 1.5, wz + 4.8), l: V(wx + 1.5, 3.2, wz - 0.6) }],
      ],
      captions: [
        [0.2, "🏃 You escape the lab and run through Krampus' SNOWY VILLAGE..."],
        [6.2, '🌀 ...back through the portal to the Hub... it is all RUBBLE!'],
        [11.2, '🔧 Afreaky uses his admin powers... the map is RESTORED!'],
        [15.7, '🍕 Afreaky: "Hmm... do you hear that? Something is behind the west wall..."'],
        [20.2, '🍕 Afreaky: "Something BIG is coming on SUNDAY, JANUARY 3rd... 👀"'],
      ],
      update(t, dt) {
        const tt = performance.now() / 1000;
        S.revealT = t;
        if (t < 6) {
          S.sky = 'village';
          const k = t / 6;
          me.g.position.lerpVectors(pts.runA, pts.runB, k);
          me.g.rotation.y = 0; // 向 -z 跑
          runPose(me, tt);
          if (once('steps')) play('step');
        } else if (t < 11) {
          S.sky = 'rubble';
          me.g.position.set(hubBack.x, 0, hubBack.z - 2 + Math.min(1, (t - 6) / 2) * -3);
          me.g.rotation.y = Math.sin(tt * 0.8) * 0.6; // 四圍望
          if (t < 8) runPose(me, tt, 1 - (t - 6) / 2);
          else standPose(me);
          if (once('portal')) play('portal');
        } else if (t < 15.5) {
          S.sky = 'restore';
          me.g.visible = false;
          const k = Math.min(1, (t - 11) / 2.6);
          collapse.setK(1 - k);
          if (once('restore')) play('upgrade');
        } else {
          S.sky = 'none';
          collapse.setK(0);
          me.g.visible = true;
          me.g.position.copy(meAt);
          standPose(me);
          me.g.rotation.y = Math.PI / 2; // 望西（道牆）
          pizza.visible = true;
          pizza.position.set(pzAt.x, Math.abs(Math.sin(tt * 3)) * 0.12, pzAt.z);
          // 頭段望住你，講「January 3rd」嗰陣轉去望道牆
          const lookWall = t > 20;
          pizza.rotation.y = lookWall ? Math.atan2(wx - pzAt.x, 0) : Math.atan2(meAt.x - pzAt.x, meAt.z - pzAt.z);
          teaseGlow.visible = t > 18.2;
          teaseGlow.material.opacity = t > 18.2 ? Math.min(0.85, (t - 18.2) * 0.6) * (0.75 + Math.sin(tt * 9) * 0.25) : 0;
          teaseGlow.scale.set(1 + Math.max(0, t - 20) * 0.6, 1, 1);
          if (t > 18.2 && once('rumbleTease')) play('meteorRumble');
          if (t > 18.2 && t < 19.4) movieShake(0.12);
          if (t > 21.5 && once('teaseSting')) play('magic');
        }
        collapse.update(dt || 1 / 60, tt);
      },
      onDone: () => (previewEnd ? previewEnd() : finishStory()),
    });
  }

  // ✅ 劇情完：收晒、擺返你出嚟、Admin Abuse 時鐘繼續
  function finishStory() {
    collapse?.remove();
    if (village) village.visible = false;
    if (teaseGlow) teaseGlow.visible = false;
    if (cast) {
      cast.me.g.visible = false;
      cast.pizza.visible = false;
    }
    lab.show(false);
    kr?.hide();
    Object.assign(aaLabFlags, { wall: false, side: false, door: false, fight: false });
    S.sky = 'none';
    S.running = false;
    setStory({ phase: 'done', step: 'done' });
    // 返 Hub 出生點（Godfall + Starfall 2027-01-03 先開，唔再擺你喺兩個生態區中間）
    ctx.placePlayer(HUB_SPAWN.x, 0, HUB_SPAWN.z, 0);
    ctx.hold?.(false);
    announce('✨ The map is RESTORED! The Admin Abuse continues!');
    shakeCanvas(ctx.canvas, 0);
  }

  // ---------- 開始（Admin Abuse act 'collapse'）----------
  function begin(resume = false) {
    const s = st();
    if (s?.phase === 'done') return;
    ctx.hold?.(true);
    if (S.running && s) return; // 呢次載入已經開咗（例如控制面板直接跳去任務）
    S.running = true;
    ctx.clearWeather?.();
    if (!s) {
      // 新：先喺遊戲入面震 7 秒
      setStory({ phase: 'collapse', step: 'tremor' });
      S.tremorT = TREMOR_SECONDS;
      ctx.say?.("WOAH WOAH WOAH... what's happening?! The map is SHAKING!!!", 5);
      play('meteorRumble');
      return;
    }
    resumeAt(s);
  }
  function resumeAt(s) {
    if (s.phase === 'collapse') {
      // 崩塌片中途 reload：直接喺實驗室醒返
      collapse ??= createCollapse(scene);
      collapse.setK(1);
      setStory({ phase: 'mission', step: 'wall', wall: 0, ice: 0, got: [], keycard: false, door: false, missionAt: Date.now() });
      enterLab({ wake: true });
    } else if (s.phase === 'mission') {
      collapse ??= createCollapse(scene);
      collapse.setK(1);
      if (s.step === 'talk') {
        enterLab();
        playTalk();
      } else enterLab();
    } else if (s.phase === 'reveal') {
      collapse ??= createCollapse(scene);
      playReveal();
    }
  }

  // ---------- 撳 E／click ----------
  function swing() {
    S.swingCd = 0.28;
    ctx.swingAnim?.();
  }
  function doWall() {
    const s = st();
    swing();
    const n = (s.wall || 0) + 1;
    setStory({ wall: n });
    lab.crack(n / WALL_HITS);
    play('hit');
    S.shake = Math.max(S.shake, 0.25);
    if (n >= WALL_HITS) {
      lab.breakWall();
      aaLabFlags.wall = true;
      play('boom');
      S.shake = 0.8;
      setStory({ step: 'gunner' });
      announce('💥 You broke through!');
      setTimeout(() => ctx.say?.('Is that... GUNNER frozen in that ice cell?! Break him out! 🧊', 5), 1400);
    }
  }
  function doIce() {
    const s = st();
    swing();
    const n = (s.ice || 0) + 1;
    setStory({ ice: n });
    lab.crackIce(n / ICE_HITS);
    play('crystal');
    if (n >= ICE_HITS) {
      lab.breakIce();
      play('boom');
      S.shake = 0.5;
      setStory({ step: 'shards' });
      setTimeout(() => {
        labState();
        speak(gunnerTalk, [
          'Phew! Thanks, ranger! Krampus froze me in there!',
          "I'm Gunner. That monster is hiding behind the big sealed door at the end of this lab.",
          'To open it we need a KEYCARD... and a keycard needs RADIOACTIVE SHARDS! ☢️',
          'There are 5 shards around this lab. Follow the beeping of your Geiger counter!',
        ]);
      }, 900);
      popup('💥 You rescued GUNNER!');
    }
  }
  function takeShard(i) {
    const s = st();
    if ((s.got || []).includes(i)) return;
    const got = [...(s.got || []), i];
    setStory({ got });
    lab.takeShard(i);
    play('crystal');
    popup(`☢️ Radioactive shard ${got.length}/${SHARD_SPOTS.length}!`);
    if (got.length >= SHARD_SPOTS.length) {
      setStory({ step: 'ranger' });
      lab.openSide();
      aaLabFlags.side = true;
      play('portal');
      announce('☢️ All 5 shards found!');
      setTimeout(() => speak(gunnerTalk, ['All 5 shards! Nice job!', 'Hey... a SECRET ROOM just opened on the right wall! Someone is in there!']), 600);
    }
  }
  function talkRanger() {
    if (rangerTalk.on) {
      if (rangerTalk.atLast() && rangerTalk.lineDone()) {
        rangerTalk.end();
        talkEnd = null;
        playForge();
      } else rangerTalk.next();
      return;
    }
    speak(rangerTalk, [
      'Shh! You found my secret workshop! I hid here when Krampus froze the lab.',
      "I'm the COLLAB RANGER. I can FORGE things... like a LAB KEYCARD!",
      'You have the radioactive shards? Let me forge it for you! (Press E)',
    ]);
    talkEnd = null;
  }

  function interaction(pos) {
    const s = st();
    if (!s || s.phase !== 'mission' || movie.active || !inAaLab(pos.x, pos.z)) return null;
    const p = { x: pos.x - AA_LAB.x, z: pos.z - AA_LAB.z };
    if (s.step === 'wall' && near(p, CRACK_SPOT, 3.2)) return { prompt: '<kbd>E</kbd> / Click: SMASH the cracked wall! 🏏', action: doWall };
    if (s.step === 'gunner' && near(p, { x: GUNNER_CELL.x + 1.8, z: GUNNER_CELL.z }, 3.2)) return { prompt: '<kbd>E</kbd> / Click: Break the ice! Free Gunner! 🧊', action: doIce };
    if (s.step === 'shards') {
      const i = SHARD_SPOTS.findIndex((q, k) => !(s.got || []).includes(k) && near(p, q, 2.2));
      if (i >= 0) return { prompt: '<kbd>E</kbd> ☢️ Pick up the radioactive shard', action: () => takeShard(i) };
    }
    if ((s.step === 'shards' || s.step === 'ranger') && near(p, { x: lab.built?.gunner.g.position.x ?? 0, z: lab.built?.gunner.g.position.z ?? 0 }, 2.8) && !gunnerTalk.on) {
      return { prompt: '<kbd>E</kbd> 💥 Talk to Gunner', action: () => speak(gunnerTalk, s.step === 'shards' ? [`You have ${(s.got || []).length}/5 shards. Listen for the beeping! ☢️`] : ['The secret room is on the RIGHT wall. Go!']) };
    }
    if (s.step === 'ranger' && near(p, RANGER_SPOT, 4)) return { prompt: rangerTalk.on ? '<kbd>E</kbd> ▶ Next' : '<kbd>E</kbd> 🥷 Talk to the secret ranger', action: talkRanger };
    if (s.step === 'door' && near(p, DOOR_SPOT, 4)) return { prompt: '<kbd>E</kbd> 🪪 Use the LAB KEYCARD', action: () => { play('ding'); playKrampusIntro(); } };
    if (s.step === 'boss' && kr?.on) {
      const lp = local();
      if (kr.dizzy && kr.near(lp)) return { prompt: '<kbd>E</kbd> / Click: BONK Krampus! 🏏', action: hitKrampus };
    }
    return null;
  }
  function hitKrampus() {
    if (S.swingCd > 0) return;
    swing();
    const r = kr.hit(local());
    if (r === 'hit') {
      popup(`🏏 BONK! (${kr.hp} left)`);
      S.shake = Math.max(S.shake, 0.2);
      if (kr.defeated) announce('😈 KRAMPUS IS DEFEATED!!!');
    } else if (r === 'shield' && Date.now() - (S.shieldMsg || 0) > 2500) {
      S.shieldMsg = Date.now();
      popup('🛡️ His curse shield blocks it! Wait until he is DIZZY 💫');
    }
  }
  // click（拎住球棒）
  function click() {
    const s = st();
    if (!s || s.phase !== 'mission' || !inLab() || S.swingCd > 0) return false;
    if (s.step === 'boss' && kr?.on) {
      hitKrampus();
      return true;
    }
    const it = interaction(camera.position);
    if (it?.action && (s.step === 'wall' || s.step === 'gunner')) it.action();
    else swing();
    return true;
  }

  // ---------- 每格 ----------
  function update(dt, time, { paused = false, feetY = 0 } = {}) {
    const s = st();
    const active = !!s && s.phase !== 'done';
    S.swingCd = Math.max(0, S.swingCd - dt);
    // 📳 細震（崩塌前一分鐘嘅預告）
    if (S.warnT > 0 && !paused) {
      S.warnT -= dt;
      S.shake = Math.max(S.shake, 0.18 + 0.1 * Math.sin(time * 9));
    }
    // 📳 遊戲入面震（崩塌前）
    if (S.tremorT > 0 && !paused) {
      S.tremorT -= dt;
      const k = 1 - Math.max(0, S.tremorT) / TREMOR_SECONDS;
      S.shake = Math.max(S.shake, 0.25 + k * 0.9);
      S.crumbleT -= dt;
      if (S.crumbleT <= 0) {
        play(Math.random() < 0.5 ? 'rumble' : 'crumble');
        S.crumbleT = 1.4 - k;
      }
      if (S.tremorT <= 0) {
        S.shake = 0;
        shakeCanvas(ctx.canvas, 0);
        playCollapse();
      }
    }
    // 畫面震（短片入面用 movie 自己嘅震）
    if (!movie.active && S.shake > 0.01) {
      shakeCanvas(ctx.canvas, S.shake);
      S.shake = Math.max(0, S.shake - dt * (S.tremorT > 0 ? 0.5 : 1.8));
      if (S.shake <= 0.01) shakeCanvas(ctx.canvas, 0);
    } else if (movie.active && ctx.canvas?.style.transform) shakeCanvas(ctx.canvas, 0);
    collapse?.update(dt, time);
    if (previewEnd && !active) lab.update(paused ? 0 : dt, time); // 🎬 預覽：道門要郁
    if (!active) {
      if (!hud.hidden) renderHud();
      return;
    }
    lab.update(paused ? 0 : dt, time);
    gunnerTalk.update(dt);
    rangerTalk.update(dt);
    if (talkEnd && !talkEnd.talk.on) talkEnd = null;
    if (talkEnd && talkEnd.talk.atLast() && talkEnd.talk.lineDone()) {
      talkEnd.wait += dt;
      if (talkEnd.wait > 4) {
        talkEnd.talk.end();
        talkEnd.then?.();
        talkEnd = null;
      }
    }
    let bars = -1;
    if (s.phase === 'mission' && inLab() && !paused && !movie.active) {
      const p = local();
      // ☢️ Geiger
      if (s.step === 'shards') {
        let best = Infinity;
        SHARD_SPOTS.forEach((q, i) => {
          if (!(s.got || []).includes(i)) best = Math.min(best, Math.hypot(p.x - q.x, p.z - q.z));
        });
        bars = best < 3 ? 6 : best < 7 ? 5 : best < 12 ? 4 : best < 18 ? 3 : best < 26 ? 2 : 1;
        const gap = Math.max(0.07, Math.min(1.3, best / 22));
        S.geigerT -= dt;
        if (S.geigerT <= 0) {
          play('geiger');
          S.geigerT = gap * (0.7 + Math.random() * 0.6);
        }
      }
      // 😈 打緊
      if (kr) onFightEvents(kr.update(dt, time, p, feetY));
    }
    renderHud(bars);
  }

  // 實驗室入面：暗啲、霧近啲（睇唔到外面）；崩塌嗰陣：啡色塵霧；短片嘅村：紅紫 Krampus 天
  const LAB_BG = new THREE.Color(0x0e1320);
  const VILLAGE_BG = new THREE.Color(0x3b1f4a);
  const VILLAGE_TOP = new THREE.Color(0x12051f);
  function applySky(scene2, skyU, hemi, sun) {
    const s = st();
    if (S.sky === 'village') {
      scene2.background.lerp(VILLAGE_BG, 0.85);
      scene2.fog.color.copy(scene2.background);
      scene2.fog.near = 30;
      scene2.fog.far = 160;
      skyU.bottom.value.copy(scene2.background);
      skyU.top.value.lerp(VILLAGE_TOP, 0.9);
      return;
    }
    if ((S.sky === 'collapse' || S.sky === 'rubble') && collapse) collapse.applySky(scene2, skyU);
    const inside = (s?.phase === 'mission' && inLab()) || (movie.active && inAaLab(camera.position.x, camera.position.z));
    if (inside) {
      scene2.background.copy(LAB_BG);
      scene2.fog.color.copy(LAB_BG);
      scene2.fog.near = 25;
      scene2.fog.far = 90;
      skyU.bottom.value.copy(LAB_BG);
      skyU.top.value.copy(LAB_BG);
      if (skyU.sunAmt) skyU.sunAmt.value = 0;
      if (skyU.moonAmt) skyU.moonAmt.value = 0;
      hemi.intensity = Math.max(hemi.intensity, 1.25);
      sun.intensity *= 0.35;
    } else if (collapse?.k > 0.001 && !movie.active && Math.hypot(camera.position.x - HUB.cx, camera.position.z - HUB.cz) < 120) collapse.applySky(scene2, skyU);
  }

  // 第三身鏡頭唔好穿牆（實驗室入面）
  function clampView(view, pos) {
    if (!inAaLab(pos.x, pos.z)) return;
    const fight = aaLabFlags.fight;
    aaLabFlags.fight = false; // 鏡頭：打緊都可以退入門口條走廊
    try {
      clampViewInner(view, pos);
    } finally {
      aaLabFlags.fight = fight;
    }
  }
  function clampViewInner(view, pos) {
    if (aaLabWalkable(view.position.x, view.position.z, 0.1)) {
      if (!aaLabFlags.fight && view.position.y > 7.1) view.position.y = 7.1;
      return;
    }
    let lo = 0;
    let hi = 1;
    const a = pos.clone();
    const b = view.position.clone();
    for (let i = 0; i < 7; i++) {
      const m = (lo + hi) / 2;
      const q = a.clone().lerp(b, m);
      if (aaLabWalkable(q.x, q.z, 0.1)) lo = m;
      else hi = m;
    }
    view.position.copy(a.lerp(b, lo));
    if (!aaLabFlags.fight && view.position.y > 7.1) view.position.y = 7.1;
  }

  // 由其他地方（Dimension／Bunker／Halloween）叫你返嚟先：ready() = 可以開始未
  function ready() {
    if (movie.active) return false;
    return ctx.goHomeFirst?.() ?? true;
  }

  // 🎬 Issue #39 控制面板 Cutscenes：預覽劇情短片（唔改 state.aa.story、唔搬玩家；完咗收晒）
  // id：collapse／forge／krampus／talk／reveal
  const LAB_LOOK = {
    forge: { wall: true, gunnerFree: true, got: SHARD_SPOTS.map((_, k) => k), side: true, keycard: false, door: false },
    krampus: { wall: true, gunnerFree: true, got: SHARD_SPOTS.map((_, k) => k), side: true, keycard: true, door: false },
    talk: { wall: true, gunnerFree: true, got: SHARD_SPOTS.map((_, k) => k), side: true, keycard: true, door: true },
  };
  function preview(id, done) {
    if (S.running || previewEnd || movie.active || api.active) return false;
    previewEnd = () => {
      previewEnd = null;
      collapse?.remove();
      if (village) village.visible = false;
      if (teaseGlow) teaseGlow.visible = false;
      if (cast) {
        cast.me.g.visible = false;
        cast.pizza.visible = false;
      }
      if (lab.built) lab.show(false);
      if (kr) {
        kr.stop();
        kr.hide();
        kr.group.scale.setScalar(1.35);
      }
      Object.assign(aaLabFlags, { wall: false, side: false, door: false, fight: false });
      S.sky = 'none';
      S.running = false;
      shakeCanvas(ctx.canvas, 0);
      done();
    };
    try {
      if (LAB_LOOK[id]) {
        ensureKr();
        lab.show(true);
        lab.setState(LAB_LOOK[id]);
        kr.pose(true);
        kr.stop();
      }
      if (id === 'collapse') {
        collapse ??= createCollapse(scene);
        playCollapse();
      } else if (id === 'forge') playForge();
      else if (id === 'krampus') playKrampusIntro();
      else if (id === 'talk') playTalk();
      else if (id === 'reveal') {
        collapse ??= createCollapse(scene);
        playReveal();
      } else {
        previewEnd = null;
        return false;
      }
    } catch (e) {
      console.warn('aa preview failed', id, e);
      if (!movie.active) previewEnd?.();
    }
    return true;
  }

  const api = {
    preview,
    begin,
    ready,
    tremorWarn() {
      S.warnT = 5;
      play('meteorRumble');
    },
    update,
    interaction,
    click,
    applySky,
    clampView,
    get active() { const s = st(); return !!s && s.phase !== 'done'; },
    get inMission() { const s = st(); return s?.phase === 'mission' && inLab(); },
    get batOut() { const s = st(); return s?.phase === 'mission' && inLab() && !movie.active && ['wall', 'gunner', 'boss'].includes(s.step); },
    get battle() { const s = st(); return s?.phase === 'mission' && s.step === 'boss' && !!kr?.on && inLab(); },
    get tremor() { return S.tremorT > 0; },
    get inLabNow() { return inLab(); }, // 🧪 main.js：天花矮，頭頂寵物細隻啲
    // 測試／控制面板
    collapse() {
      if (state.aa) state.aa.story = null;
      begin();
    },
    mission(step = 'wall') {
      if (!state.aa) return;
      S.tremorT = 0;
      ctx.hold?.(true);
      collapse ??= createCollapse(scene);
      collapse.setK(1);
      const i = STEPS.indexOf(step);
      state.aa.story = { phase: 'mission', step, wall: i > 0 ? WALL_HITS : 0, ice: i > 1 ? ICE_HITS : 0, got: i > 2 ? SHARD_SPOTS.map((_, k) => k) : [], keycard: i > 3, door: i > 4, missionAt: Date.now() };
      save();
      if (step === 'talk') {
        enterLab();
        playTalk();
      } else enterLab({ wake: step === 'wall' });
    },
    reveal() {
      if (!state.aa) return;
      S.tremorT = 0;
      ctx.hold?.(true);
      collapse ??= createCollapse(scene);
      state.aa.story = { ...(state.aa.story || {}), phase: 'reveal', step: 'done' };
      save();
      playReveal();
    },
    // ⏭ 跳去尾（任務太耐）
    skip() {
      const s = st();
      if (!s || s.phase === 'done') return;
      kr?.hide();
      setStory({ phase: 'reveal', step: 'done' });
      playReveal();
    },
    finish: () => finishStory(),
    shards() {
      const s = st();
      if (s?.step !== 'shards') return;
      SHARD_SPOTS.forEach((_, i) => takeShard(i));
    },
    win() {
      if (kr?.on) {
        kr.debug.dizzy();
        kr.debug.hp(1);
        const k = kr.debug.state().pos;
        kr.hit({ x: k.x, z: k.z + 2 });
        announce('😈 KRAMPUS IS DEFEATED!!!');
      }
    },
    kr: () => kr,
    dbg: () => ({ tremorT: S.tremorT, running: S.running, shake: S.shake, sky: S.sky, revealT: S.revealT }),
    lab,
    state: () => ({ ...(st() || {}), flags: { ...aaLabFlags }, kr: kr?.debug.state() }),
    name: AA_LAB_NAME,
  };
  return api;
}
