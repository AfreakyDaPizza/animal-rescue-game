// 🤖 12-20 Admin Abuse 故事：ROBOT KRAMPUS（Issue #41，小朋友 2026-12-20：「krampus is now a robot helping the frost dragon and theres a story mode in the AA」）
// Admin Abuse act 'robotKrampus'（adminAbuse.js AA_DEC_20）→ 呢度。成段故事入面 Admin Abuse 個鐘停住（ctx.hold）
// 流程（state.aa.story2 = { phase, broken, rewarded, fightAt }）：
//   'intro'  🎬 Hub 天空：Afreaky 警告 → Robot Krampus 由天降落、講佢同 🐉 Glacius 嘅計劃 → 飛走
//   'portal' 🌀 Afreaky 喺你前面開咗個 Admin 傳送門 → 行入去（或者 E）→ 🎬 飛上 ❄️ Frozen Sky Platform（aa20Shape.js，好遠嘅東南面）
//   'fight1' 🤖 打 Robot Krampus（robotKrampus.js）：避招，佢過熱就用 🏏 打發光嘅 ⚡ 核心；打爆 2 粒 →
//   'glacius' 🎬 Glacius 飛嚟幫佢
//   'fight2' 🤖 + 🐉 一齊打：Glacius 噴冰息、落冰柱；再打爆 2 粒核心 →
//   'ending' 🎬 機械人散晒、Krampus 化紅煙走咗、Glacius 嘅詛咒冇咗、變返朋友 → 🎁 獎品 → 'done'（返 Hub、個鐘繼續）
// ❤️ 5 個；冇晒 = 呢一段由頭嚟過（打爆咗嘅核心照計）。短片全部可以 ⏭ Skip。reload：照 phase 擺返你（短片中途 = 去下一步）
// 測試（DEV）：game.aaStory2.begin() / .go('intro'|'portal'|'fight1'|'glacius'|'fight2'|'ending') / .overheat() / .smash() / .win() / .god() / .state()
import * as THREE from 'three';
import { state, save } from './state.js';
import { playMovie, once, shake as movieShake, movie } from './movie.js';
import { addSounds } from './sound.js';
import { createRobotKrampus, RK_HEARTS, CORE_HITS } from './robotKrampus.js';
import { AA20, AA20_IN, AA20_KR_HOME, AA20_NAME, inAa20 } from './aa20Shape.js';
import { buildAvatar, applyRangerSkin } from './thirdPerson.js';
import { RANGER_SKINS } from './skins.js';
import { buildPizza } from './snowBoss.js';
import { HUB_SPAWN } from './hubShape.js';
import { addGear } from './data/gears.js';

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const A = (x, y, z) => V(AA20.x + x, y, AA20.z + z); // 冰台本地 → 世界
const SKIP_AFTER = 8 * 60; // 打咗 8 分鐘：出「⏭ Skip」掣
export const AA20_REWARD = { money: 2.5e9, gears: [['shard_mecha', 1], ['shard_snowglobe', 1], ['royalChest', 2]] };

addSounds({
  steam: (t, { noise }) => noise(t, 1.1, { vol: 0.25, freq: 5200, q: 0.5, type: 'highpass' }),
  whip: (t, { noise, tone }) => {
    noise(t, 0.18, { vol: 0.3, freq: 2600, q: 1.5, type: 'bandpass' });
    tone(900, t, 0.12, { type: 'square', vol: 0.05, slide: 0.4 });
  },
  frostBreath: (t, { noise }) => noise(t, 1.3, { vol: 0.3, freq: 1800, q: 0.4, type: 'bandpass' }),
  servo: (t, { tone }) => tone(220, t, 0.35, { type: 'sawtooth', vol: 0.06, slide: 1.8 }),
});

const PHASE_TEXT = {
  portal: ['🌀', "Walk into Afreaky's portal"],
  fight1: ['🤖', 'Defeat ROBOT KRAMPUS'],
  fight2: ['🐉', 'Krampus + GLACIUS: break the last 2 cores'],
};

export function createAaStory2(ctx) {
  const { scene, camera, play, popup, announce } = ctx;
  const root = new THREE.Group(); // Krampus／Glacius 嘅座標原點（平時 = 冰台中心；Hub 短片 = Hub 中心）
  scene.add(root);
  root.position.set(AA20.x, 0, AA20.z);
  const fight = createRobotKrampus(root, { play });
  let arena = null;
  let portal = null;
  let cast = null;
  const S = { running: false, shake: 0, swingCd: 0, skipMsg: 0, shieldMsg: 0, portalAt: null };
  const st = () => state.aa?.story2 || null;
  let previewEnd = null;
  const setStory = (o) => {
    if (!state.aa || previewEnd) return;
    state.aa.story2 = { ...(state.aa.story2 || {}), ...o };
    save();
  };
  const inArena = () => inAa20(camera.position.x, camera.position.z);
  const local = () => ({ x: camera.position.x - AA20.x, z: camera.position.z - AA20.z });

  // ---------- ❄️ 天空冰台 ----------
  function buildArena() {
    if (arena) return arena;
    const g = new THREE.Group();
    g.position.set(AA20.x, 0, AA20.z);
    const ice = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.35, metalness: 0.1, emissive: 0x1b4a7a, emissiveIntensity: 0.25 });
    const snow = new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x5c7ea6, roughness: 0.5, flatShading: true });
    const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.6, 2.6), toneMapped: false });
    const redM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.3, 0.4), toneMapped: false });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(AA20.r, AA20.r - 1.5, 2, 48), snow);
    top.position.y = -1;
    top.receiveShadow = true;
    g.add(top);
    // 下面：倒轉冰錐（浮喺雲上面）
    const under = new THREE.Mesh(new THREE.ConeGeometry(AA20.r - 1.5, 26, 12, 3), dark);
    under.rotation.x = PI;
    under.position.y = -15;
    g.add(under);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      const c = new THREE.Mesh(new THREE.ConeGeometry(2 + (i % 3), 10 + (i % 4) * 3, 6), ice);
      c.rotation.x = PI;
      c.position.set(Math.cos(a) * (AA20.r - 5), -6 - (i % 3) * 2, Math.sin(a) * (AA20.r - 5));
      g.add(c);
    }
    // 地面：冰圈 + 發光環 + Krampus 紅色齒輪標誌
    const rim = new THREE.Mesh(new THREE.TorusGeometry(AA20.r - 0.6, 0.25, 6, 64).rotateX(PI / 2), glowM);
    rim.position.y = 0.05;
    g.add(rim);
    for (const r of [8, 16]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.15, r + 0.15, 64).rotateX(-PI / 2), ice);
      ring.position.y = 0.02;
      g.add(ring);
    }
    const gear = new THREE.Group();
    gear.add(new THREE.Mesh(new THREE.RingGeometry(3, 3.6, 24).rotateX(-PI / 2), redM));
    for (let i = 0; i < 8; i++) {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1).rotateX(-PI / 2), redM);
      const a = (i / 8) * PI * 2;
      t.position.set(Math.cos(a) * 4, 0, Math.sin(a) * 4);
      t.rotation.y = -a;
      gear.add(t);
    }
    gear.position.set(AA20_KR_HOME.x, 0.03, AA20_KR_HOME.z);
    g.add(gear);
    // 邊：冰水晶柱（喺行得到嘅範圍外面）
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2 + 0.13;
      const h = 4 + (i % 3) * 2.5;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.9, h, 5), ice);
      c.position.set(Math.cos(a) * (AA20.r + 0.6), h / 2 - 0.5, Math.sin(a) * (AA20.r + 0.6));
      c.rotation.z = (Math.random() - 0.5) * 0.3;
      g.add(c);
    }
    // 雲海
    const cloudM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92, emissive: 0x8fb8e8, emissiveIntensity: 0.25 });
    const sea = new THREE.Mesh(new THREE.CircleGeometry(420, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xdbe9ff }));
    sea.position.y = -34;
    g.add(sea);
    const puffG = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * PI * 2;
      const d = 40 + Math.random() * 220;
      const p = new THREE.Mesh(puffG, cloudM);
      p.position.set(Math.cos(a) * d, -30 + Math.random() * 6, Math.sin(a) * d);
      p.scale.set(10 + Math.random() * 16, 4 + Math.random() * 4, 8 + Math.random() * 12);
      g.add(p);
    }
    // 遠處：🏰 Frostspire 尖塔剪影（話俾你知喺 Frostway 上面）
    const spireM = new THREE.MeshStandardMaterial({ color: 0x9cc9f0, roughness: 0.4, emissive: 0x2a5a9a, emissiveIntensity: 0.35, flatShading: true });
    for (let i = 0; i < 9; i++) {
      const h = 50 + Math.random() * 60;
      const s = new THREE.Mesh(new THREE.ConeGeometry(4 + Math.random() * 5, h, 6), spireM);
      s.position.set(-70 + i * 17 + (Math.random() - 0.5) * 6, -34 + h / 2, -170 - Math.random() * 30);
      g.add(s);
    }
    g.visible = false;
    scene.add(g);
    arena = g;
    return g;
  }

  // ---------- 🌀 Admin 傳送門（Hub）----------
  function buildPortal() {
    if (portal) return portal;
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.2, 10, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 0.5), toneMapped: false }));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshBasicMaterial({ color: 0x7c4dff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    const swirl = new THREE.Mesh(new THREE.RingGeometry(0.3, 1.4, 40, 1, 0, PI * 1.3), new THREE.MeshBasicMaterial({ color: 0x80d8ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(ring, disc, swirl);
    g.userData = { swirl, ring };
    g.visible = false;
    scene.add(g);
    portal = g;
    return g;
  }

  // ---------- 🎬 公仔 ----------
  function castMembers() {
    if (cast) return cast;
    const me = buildAvatar();
    const pizza = buildPizza();
    pizza.scale.setScalar(1.1);
    me.g.visible = false;
    pizza.visible = false;
    const pizzaHead = new THREE.Object3D();
    pizzaHead.position.y = 2.2;
    pizza.add(pizzaHead);
    scene.add(me.g, pizza);
    cast = { me, pizza, pizzaHead };
    return cast;
  }
  function dressMe() {
    const c = castMembers();
    applyRangerSkin({ avatar: c.me }, RANGER_SKINS.find((r) => r.id === ctx.skinId?.()) || RANGER_SKINS[0]);
    c.me.g.scale.setScalar(1.1);
    return c.me;
  }
  const dragonHead = () => fight.dragon?.head || fight.dragonGroup;
  function hideCast() {
    if (!cast) return;
    cast.me.g.visible = false;
    cast.pizza.visible = false;
  }

  // ---------- HUD ----------
  const css = document.createElement('style');
  css.textContent = `
#aa20 { position: fixed; left: 12px; top: calc(64px + env(safe-area-inset-top, 0px)); z-index: 9; pointer-events: none; font: 600 13px/1.35 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #e3f2fd; max-width: 300px; }
#aa20 .card { padding: 10px 12px; border-radius: 16px; background: linear-gradient(180deg, rgba(20,30,70,0.88), rgba(10,16,40,0.84)); border: 1.5px solid rgba(255,82,82,0.6); box-shadow: 0 6px 18px rgba(0,0,0,0.35), 0 0 18px rgba(255,82,82,0.2); backdrop-filter: blur(6px); }
#aa20 .t { font-weight: 800; font-size: 14px; color: #ff8a80; margin-bottom: 6px; letter-spacing: 0.3px; }
#aa20 .o { display: flex; gap: 8px; align-items: baseline; padding: 2px 0; opacity: 0.7; }
#aa20 .o.now { opacity: 1; color: #fff; font-weight: 800; }
#aa20 .o.done { opacity: 0.8; color: #a5d6a7; text-decoration: line-through; }
#aa20 .o .ic { width: 18px; text-align: center; flex: none; }
#aa20 .skip { pointer-events: auto; margin-top: 8px; padding: 4px 10px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.4); background: rgba(255,255,255,0.12); color: #fff; font: 700 12px Fredoka, system-ui, sans-serif; cursor: pointer; }
#aa20-boss { position: fixed; left: 50%; top: calc(118px + env(safe-area-inset-top, 0px)); transform: translateX(-50%); z-index: 9; pointer-events: none; width: min(520px, 80vw); text-align: center; font: 800 15px Fredoka, system-ui, sans-serif; color: #fff; text-shadow: 0 2px 4px #000; }
#aa20-boss .cores { margin-top: 4px; font-size: 22px; letter-spacing: 6px; }
#aa20-boss .cores span.gone { filter: grayscale(1); opacity: 0.45; }
#aa20-boss .bar { margin: 4px auto 0; width: 60%; height: 10px; border-radius: 999px; background: rgba(0,0,0,0.55); border: 2px solid #ffb74d; overflow: hidden; }
#aa20-boss .fill { height: 100%; background: linear-gradient(90deg, #ff6d00, #ffd180); transition: width 0.2s; }
#aa20-boss .hearts { margin-top: 6px; font-size: 22px; letter-spacing: 2px; }
#aa20-boss .tip { margin-top: 4px; font-size: 13px; color: #ffe082; font-weight: 700; }
#aa20-boss .dragon { margin-top: 2px; font-size: 13px; color: #b3e5fc; }
#aa20-hurt { position: fixed; inset: 0; z-index: 8; pointer-events: none; box-shadow: inset 0 0 120px 40px rgba(255,0,40,0.65); opacity: 0; transition: opacity 0.35s; }
body.mobile #aa20 { top: calc(150px + env(safe-area-inset-top, 0px)); max-width: 42vw; font-size: 10.5px; }
body.mobile #aa20.fighting { display: none; }
body.mobile #aa20 .card { padding: 6px 8px; border-radius: 12px; }
body.mobile #aa20 .t { font-size: 11.5px; margin-bottom: 3px; }
body.mobile #aa20-boss { top: calc(92px + env(safe-area-inset-top, 0px)); font-size: 12px; width: min(420px, 60vw); }
body.mobile #aa20-boss .cores, body.mobile #aa20-boss .hearts { font-size: 16px; }
body.mobile #aa20-boss .tip { font-size: 11px; }
body.in-movie #aa20, body.in-movie #aa20-boss, body.movie #aa20, body.movie #aa20-boss { display: none; }
`;
  document.head.appendChild(css);
  const hud = document.createElement('div');
  hud.id = 'aa20';
  hud.hidden = true;
  document.body.appendChild(hud);
  const bossHud = document.createElement('div');
  bossHud.id = 'aa20-boss';
  bossHud.hidden = true;
  document.body.appendChild(bossHud);
  const hurtFx = document.createElement('div');
  hurtFx.id = 'aa20-hurt';
  document.body.appendChild(hurtFx);
  hud.addEventListener('click', (e) => {
    if (e.target.closest('.skip')) api.skip();
  });
  let lastHud = '';
  function renderHud() {
    const s = st();
    const fighting = s && (s.phase === 'fight1' || s.phase === 'fight2') && inArena() && fight.on;
    const on = !!s && ['portal', 'fight1', 'fight2'].includes(s.phase) && !movie.active;
    hud.hidden = !on;
    bossHud.hidden = !(fighting && !movie.active);
    hud.classList.toggle('fighting', !bossHud.hidden); // 📱 手機：打緊收埋任務卡（唔好遮住 Boss 血條）
    if (on) {
      const order = ['portal', 'fight1', 'fight2'];
      const cur = order.indexOf(s.phase);
      const rows = order.map((id, i) => `<div class="o ${i < cur ? 'done' : i === cur ? 'now' : ''}"><span class="ic">${i < cur ? '✅' : PHASE_TEXT[id][0]}</span><span>${PHASE_TEXT[id][1]}</span></div>`).join('');
      const sec = s.fightAt ? (Date.now() - s.fightAt) / 1000 : 0;
      const skip = sec > SKIP_AFTER && s.phase !== 'portal' ? '<button class="skip">⏭ Skip to the end of the story</button>' : '';
      const html = `<div class="card"><div class="t">🤖 ROBOT KRAMPUS STORY</div>${rows}${skip}</div>`;
      if (html !== lastHud) {
        hud.innerHTML = html;
        lastHud = html;
      }
    }
    if (!bossHud.hidden) {
      const hot = fight.overheated;
      const tip = hot ? '🔥 He OVERHEATED! Hit the glowing ⚡ core with your 🏏 bat! (E / Click)' : fight.stage === 2 ? '🛡️ Dodge the red zones! JUMP over the ice waves!' : '🛡️ Dodge the red zones! Wait until he overheats.';
      const cores = [0, 1, 2, 3].map((i) => `<span class="${i < fight.broken ? 'gone' : ''}">${i < fight.broken ? '💥' : '⚡'}</span>`).join('');
      const bar = hot ? `<div class="bar"><div class="fill" style="width:${(fight.coreHp / CORE_HITS) * 100}%"></div></div>` : '';
      const h = `🤖 ROBOT KRAMPUS<div class="cores">${cores}</div>${bar}${fight.stage === 2 ? '<div class="dragon">🐉 Glacius is under Krampus\' curse!</div>' : ''}<div class="hearts">${'❤️'.repeat(Math.max(0, fight.hearts))}${'🖤'.repeat(Math.max(0, RK_HEARTS - fight.hearts))}</div><div class="tip">${tip}</div>`;
      if (bossHud.dataset.h !== h) {
        bossHud.innerHTML = h;
        bossHud.dataset.h = h;
      }
    }
  }

  // ---------- 🎬 1：Hub 天空 ----------
  function playIntro() {
    root.position.set(0, 0, 0); // Hub 座標
    const KZ = -22;
    fight.pose({ x: 0, z: KZ, y: 40, yaw: 0, fly: 1, broken: 0 });
    fight.poseDragon({ x: 40, y: 26, z: -40, yaw: 0, fly: 1, curse: 3 });
    const c = castMembers();
    const P = V(HUB_SPAWN.x + 2.2, 0, HUB_SPAWN.z - 2);
    c.pizza.position.copy(P);
    c.pizza.rotation.y = PI; // 望住 -z（Krampus）
    c.pizza.visible = true;
    const kHead = fight.head;
    let ky = 40;
    playMovie(camera, {
      length: 36,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        [0, 5, { p: V(0, 3.5, 20), l: V(0, 22, KZ) }, { p: V(0, 3, 18), l: V(0, 15, KZ) }],
        [5, 9, { p: V(P.x + 1.5, 2.4, P.z - 4), l: V(P.x, 1.6, P.z) }, { p: V(P.x + 1, 2.2, P.z - 3.2), l: V(P.x, 1.7, P.z) }],
        [9, 15, { p: V(3, 15, KZ + 12), l: V(0, 16.5, KZ) }, { p: V(1.5, 15.5, KZ + 9), l: V(0, 17, KZ) }],
        [15, 21, { p: V(0, 5, 18), l: V(0, 20, KZ - 10) }, { p: V(-4, 6, 16), l: V(0, 22, KZ - 10) }],
        [21, 25, { p: V(-2, 16, KZ + 8), l: V(0, 17, KZ) }, { p: V(-1, 16.5, KZ + 6.5), l: V(0, 17.5, KZ) }],
        [25, 29, { p: V(P.x - 1.5, 2.3, P.z - 3.5), l: V(P.x, 1.7, P.z) }, { p: V(P.x - 1, 2.2, P.z - 3), l: V(P.x, 1.7, P.z) }],
        [29, 33, { p: V(0, 6, 16), l: V(0, 18, KZ) }, { p: V(0, 5, 14), l: V(0, 30, KZ) }],
        [33, 36, { p: V(P.x + 1.3, 2.3, P.z - 3.4), l: V(P.x, 1.7, P.z) }, { p: V(P.x + 1, 2.2, P.z - 3), l: V(P.x, 1.7, P.z) }],
      ],
      captions: [[0.2, '🤖 Something made of METAL is falling from the sky...'], [4.8, ''], [15.2, '🐉 ...and a FROST DRAGON?!'], [20.8, '']],
      lines: [
        [5.3, 8.9, () => c.pizzaHead, '🍕 Afreaky: RANGERS! LOOK UP!!! 😱'],
        [9.3, 12.1, () => kHead, '😈 Robot Krampus: HO HO HO... remember ME? KRAMPUS is BACK!'],
        [12.2, 14.9, () => kHead, '😈 Robot Krampus: Now with STEEL horns and ROBOT chains! MWAHAHA!'],
        [15.4, 18.2, () => kHead, '😈 Robot Krampus: Meet my new partner... GLACIUS the Frost Dragon!'],
        [21.2, 24.9, () => kHead, "😈 Robot Krampus: Together we'll FREEZE the Frostway... and then YOUR HUB!"],
        [25.3, 28.9, () => c.pizzaHead, "🍕 Afreaky: Glacius would NEVER help you... it's your CURSE, isn't it?!"],
        [29.2, 32.9, () => kHead, '😈 Robot Krampus: Come to my FROZEN SKY PLATFORM... if you DARE!'],
        [33.2, 35.9, () => c.pizzaHead, "🍕 Afreaky: I'll open an ADMIN PORTAL! Let's go, ranger! 🌀"],
      ],
      update(t) {
        const tt = performance.now() / 1000;
        // 降落 → 浮喺 16 米 → 29 秒飛走
        if (t < 6) ky = 40 - (40 - 16) * Math.min(1, t / 5.5) ** 0.6;
        else if (t < 29) ky = 16 + Math.sin(tt * 1.4) * 0.4;
        else ky = Math.min(90, ky + (t - 29) * 1.2);
        fight.pose({ x: 0, z: KZ, y: ky - 0, yaw: 0, fly: t < 6 || t > 29 ? 1 : 0.6 });
        fight.animPose(tt, { armUp: t > 12.2 && t < 15 ? [1, 0] : t > 21.2 && t < 25 ? [1, 1] : [0, 0] });
        if (t > 5.5 && once('land')) {
          play('boom');
          movieShake(0.5);
        }
        // 🐉 Glacius 喺後面兜圈；29 秒之後跟 Krampus 飛走
        const a = tt * 0.45;
        const dy = t > 29 ? (t - 29) * 6 : 0;
        const dx = Math.cos(a) * 34;
        const dz = KZ - 18 + Math.sin(a) * 16;
        fight.poseDragon({ x: dx, y: 24 + dy + Math.sin(tt) * 1.5, z: dz, yaw: Math.atan2(Math.sin(a), -Math.cos(a)) + PI, fly: 1, curse: 3, roar: t > 16.5 && t < 19 ? 1 : 0 });
        fight.animDragon(tt);
        if (t > 16.5 && once('glRoar')) play('roar');
        c.pizza.position.y = Math.abs(Math.sin(tt * 3)) * 0.12;
        if (t > 9.2 && once('kLaugh')) play('servo');
      },
      onDone: () => {
        c.pizza.visible = false;
        fight.hide();
        root.position.set(AA20.x, 0, AA20.z);
        if (previewEnd) return previewEnd();
        setStory({ phase: 'portal' });
        showPortal();
      },
    });
  }

  // ---------- 🌀 傳送門 ----------
  function showPortal() {
    buildPortal();
    ctx.placePlayer(HUB_SPAWN.x, 0, HUB_SPAWN.z, 0);
    S.portalAt = { x: HUB_SPAWN.x, z: HUB_SPAWN.z - 6 };
    portal.position.set(S.portalAt.x, 1.8, S.portalAt.z);
    portal.visible = true;
    play('portal');
    announce('🌀 Walk into Afreaky\'s ADMIN PORTAL!');
    setTimeout(() => ctx.say?.("Walk into my portal - it goes to Krampus' sky platform above the FROSTWAY! 🌀", 6), 1200);
  }
  function enterPortal() {
    if (portal) portal.visible = false;
    play('portal');
    ctx.flash?.();
    playTravel();
  }

  // ---------- 🎬 2：飛上冰台 ----------
  function playTravel() {
    buildArena().visible = true;
    root.position.set(AA20.x, 0, AA20.z);
    fight.pose({ x: AA20_KR_HOME.x, z: AA20_KR_HOME.z, y: 0, yaw: 0, fly: 0, broken: 0 });
    fight.poseDragon({ x: 0, y: 0, z: 0, visible: false });
    S.sky = true;
    playMovie(camera, {
      length: 10,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        [0, 4.5, { p: A(30, 50, 80), l: A(0, -10, 0) }, { p: A(14, 22, 44), l: A(0, 0, 0) }],
        [4.5, 10, { p: A(4, 6, 6), l: A(0, 6, AA20_KR_HOME.z) }, { p: A(2.5, 6.5, 1), l: A(0, 7, AA20_KR_HOME.z) }],
      ],
      captions: [[0.2, '❄️ High above the Frostway... the FROZEN SKY PLATFORM'], [4.4, '']],
      lines: [
        [4.7, 7.3, () => fight.head, '😈 Robot Krampus: Welcome to my FROZEN SKY PLATFORM!'],
        [7.4, 9.9, () => fight.head, "😈 Robot Krampus: Let's see you dodge 100 TONS of METAL! 🤖"],
      ],
      update(t) {
        const tt = performance.now() / 1000;
        fight.animPose(tt, { armUp: t > 7.4 ? [1, 1] : [0, 0] });
        if (t > 7.4 && once('rkr')) play('roar');
      },
      onDone: () => {
        if (previewEnd) return previewEnd();
        startFight(1, true);
      },
    });
  }

  // ---------- 🤖 打 ----------
  function startFight(stage, intro = true) {
    const s = st() || {};
    buildArena().visible = true;
    root.position.set(AA20.x, 0, AA20.z);
    S.sky = true;
    setStory({ phase: stage === 1 ? 'fight1' : 'fight2', fightAt: s.fightAt || Date.now() });
    ctx.placePlayer(AA20.x + AA20_IN.x, 0, AA20.z + AA20_IN.z, 0);
    fight.start({ stage, broken: stage === 1 ? Math.min(2, s.broken || 0) : Math.max(2, s.broken || 2) });
    if (!intro) return;
    announce(stage === 1 ? '🤖 BOSS FIGHT: ROBOT KRAMPUS!' : '🐉 PHASE 2: KRAMPUS + GLACIUS!');
    if (stage === 1) setTimeout(() => ctx.say?.('Dodge his attacks! When he OVERHEATS, smash his glowing CORES with your bat! 🏏', 6), 1500);
  }
  function onFightEvents(evs) {
    for (const e of evs) {
      if (e.type === 'shake') S.shake = Math.max(S.shake, e.k);
      if (e.type === 'hurt') {
        hurtFx.style.opacity = '1';
        setTimeout(() => (hurtFx.style.opacity = '0'), 260);
        S.shake = Math.max(S.shake, 0.5);
      }
      if (e.type === 'overheat') popup('🔥 Krampus OVERHEATED! Smash the glowing core! 🏏');
      if (e.type === 'core') {
        setStory({ broken: fight.broken });
        announce(`💥 CORE DESTROYED! (${e.left} left)`);
      }
      if (e.type === 'ko') {
        play('knockedOut');
        const stage = fight.stage;
        announce('😵 You got knocked out! Try again!');
        ctx.flash?.();
        fight.stop();
        setTimeout(() => startFight(stage, false), 900);
      }
      if (e.type === 'phase2') {
        setStory({ phase: 'glacius', broken: 2 });
        setTimeout(() => playGlacius(), 1200);
      }
      if (e.type === 'broken') {
        setStory({ phase: 'ending', broken: 4 });
        announce('💥 ROBOT KRAMPUS IS BREAKING!!!');
        setTimeout(() => playEnding(), 1500);
      }
    }
  }

  // ---------- 🎬 3：Glacius 飛嚟 ----------
  function playGlacius() {
    buildArena().visible = true;
    root.position.set(AA20.x, 0, AA20.z);
    fight.stop();
    fight.pose({ x: AA20_KR_HOME.x, z: AA20_KR_HOME.z, y: 0, yaw: 0, fly: 0, broken: 2 });
    const from = V(70, 30, -90);
    const to = V(0, 12, -32);
    playMovie(camera, {
      length: 13,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        [0, 4, { p: A(3, 4, 6), l: A(0, 5, AA20_KR_HOME.z) }, { p: A(2, 4.5, 3), l: A(0, 5.5, AA20_KR_HOME.z) }],
        [4, 9.5, { p: A(-6, 5, 22), l: A(30, 18, -60) }, { p: A(-4, 4, 18), l: A(0, 12, -30) }],
        [9.5, 13, { p: A(0, 9, -10), l: A(0, 12, -32) }, { p: A(0, 8, -6), l: A(0, 12, -32) }],
      ],
      captions: [[4.2, '🐉 GLACIUS joins the fight!'], [9.3, '❄️ Dodge the FROST BREATH and ICICLES! Break the last 2 cores!']],
      lines: [
        [0.3, 3.9, () => fight.head, '😈 Robot Krampus: Grr... my cores! GLACIUS! GET OVER HERE!'],
        [9.6, 12.9, () => fight.head, '😈 Robot Krampus: FREEZE this ranger SOLID! MWAHAHA!'],
      ],
      update(t) {
        const tt = performance.now() / 1000;
        fight.animPose(tt, { heat: 0.6, armUp: t < 4 ? [1, 0] : t > 9.6 ? [1, 1] : [0, 0] });
        const k = Math.min(1, Math.max(0, (t - 4) / 4.5));
        const e = k * k * (3 - 2 * k);
        const p = from.clone().lerp(to, e);
        fight.poseDragon({ x: p.x, y: p.y + Math.sin(tt * 1.5), z: p.z, yaw: Math.atan2(-(to.x - from.x), -(to.z - from.z)) * (1 - e) + 0 * e, fly: 1, curse: 3, roar: t > 8.2 && t < 10.5 ? 1 : 0 });
        fight.animDragon(tt);
        if (t > 8.2 && once('roar2')) {
          play('roar');
          movieShake(0.6);
        }
      },
      onDone: () => {
        if (previewEnd) return previewEnd();
        startFight(2, true);
      },
    });
  }

  // ---------- 🎬 4：結局 ----------
  function playEnding() {
    buildArena().visible = true;
    root.position.set(AA20.x, 0, AA20.z);
    fight.stop();
    const kz = AA20_KR_HOME.z;
    fight.pose({ x: AA20_KR_HOME.x, z: kz, y: 0, yaw: 0, fly: 0, broken: 4 });
    const c = castMembers();
    const me = dressMe();
    me.g.position.copy(A(-3, 0, kz + 9));
    me.g.rotation.y = PI;
    me.g.visible = true;
    c.pizza.position.copy(A(3, 0, kz + 9));
    c.pizza.rotation.y = 0; // 望住鏡頭（+z）
    c.pizza.visible = false;
    const GL = V(0, 0, kz - 14); // Glacius 降落位（本地）
    let kScale = 1.25;
    playMovie(camera, {
      length: 34,
      className: 'cine',
      skipText: 'Skip ⏭',
      shots: [
        [0, 4.5, { p: A(4, 5, kz + 8), l: A(0, 4, kz) }, { p: A(2.5, 4.5, kz + 6), l: A(0, 4, kz) }],
        [4.5, 9, { p: A(-3, 3, kz + 5), l: A(0, 4.5, kz) }, { p: A(-2.4, 3.4, kz + 4), l: A(0, 5, kz) }],
        [9, 15, { p: A(0, 8, kz + 2), l: A(GL.x, 12, GL.z) }, { p: A(2, 9, kz + 4), l: A(GL.x, 11, GL.z) }],
        [15, 19, { p: A(-8, 4, kz + 6), l: A(0, 3, kz) }, { p: A(-7, 4, kz + 7), l: A(0, 3, kz - 4) }],
        [19, 27, { p: A(0, 4.5, kz + 16), l: A(0, 3.5, kz - 6) }, { p: A(0, 4, kz + 14), l: A(0, 4, kz - 8) }],
        [27, 34, { p: A(0, 9, kz + 22), l: A(0, 5, kz - 6) }, { p: A(0, 14, kz + 28), l: A(0, 6, kz - 6) }],
      ],
      captions: [[0.2, "💥 Krampus' robot body is BREAKING!"], [4.3, ''], [9.2, '✨ The curse on Glacius is breaking!'], [14.8, ''], [27.2, '🤖 ...but where did Krampus go? To be continued NEXT SUNDAY 👀']],
      lines: [
        [0.6, 4.3, () => fight.head, '😈 Robot Krampus: NO NO NO! My beautiful ROBOT body! *bzzt*'],
        [4.7, 8.9, () => fight.head, '😈 Robot Krampus: Systems... failing... GLACIUS... help... m—'],
        [15.3, 18.9, () => fight.head, "😈 Krampus: This isn't over, ranger! I'll be BACK! MWAHAHA... *poof*"],
        [19.4, 22.6, () => dragonHead(), '🐉 Glacius: Thank you, little ranger... the curse is GONE. I am FREE!'],
        [22.8, 26.9, () => c.pizzaHead, '🍕 Afreaky: GLACIUS IS OUR FRIEND AGAIN!!! 💙'],
        [27.4, 30.6, () => dragonHead(), "🐉 Glacius: If you need me, I'll be in the Frostspire Citadel."],
        [30.8, 33.8, () => c.pizzaHead, '🍕 Afreaky: Thank you, ranger! Here are your rewards! 🎁'],
      ],
      update(t) {
        const tt = performance.now() / 1000;
        // 🤖 散：冒火花、震、15 秒化紅煙
        if (t < 15.8) fight.animPose(tt, { broken: Math.min(1, t / 3) });
        if (Math.random() < 0.3 && t < 15) fight.burst(AA20_KR_HOME.x + (Math.random() - 0.5) * 3, 2 + Math.random() * 5, kz + (Math.random() - 0.5) * 3, 4, 5);
        if (t > 1 && t < 9 && Math.random() < 0.04) {
          play('slam');
          movieShake(0.35);
        }
        if (t > 16.5) {
          kScale = Math.max(0.01, 1.25 * (1 - (t - 16.5) / 1.4));
          fight.group.scale.setScalar(kScale);
          if (once('poof')) {
            play('poof');
            for (let i = 0; i < 6; i++) fight.burst(AA20_KR_HOME.x, 3, kz, 10, 8);
          }
        }
        // 🐉 Glacius：咒水晶一粒粒碎 → 變光藍 → 降落
        const curse = t < 10 ? 3 : t < 11.5 ? 2 : t < 13 ? 1 : 0;
        const freed = Math.min(1, Math.max(0, (t - 12.5) / 2.5));
        const landK = Math.min(1, Math.max(0, (t - 15) / 4));
        const y = 12 * (1 - landK) + Math.sin(tt) * (1 - landK);
        fight.poseDragon({ x: GL.x, y, z: GL.z, yaw: PI, fly: 1 - landK, curse, freed, roar: t > 13 && t < 15 ? 0.7 : t > 19.4 && t < 20.5 ? 0.5 : 0 });
        fight.animDragon(tt);
        if (t > 10 && once('c1')) play('crystal');
        if (t > 11.5 && once('c2')) play('crystal');
        if (t > 13 && once('c3')) {
          play('crystal');
          play('magic');
        }
        if (t > 19 && once('afreaky')) {
          play('portal');
          c.pizza.visible = true;
        }
        if (c.pizza.visible) c.pizza.position.y = Math.abs(Math.sin(tt * 3)) * 0.12;
      },
      onDone: () => {
        hideCast();
        fight.hide();
        fight.group.scale.setScalar(1.25);
        if (previewEnd) return previewEnd();
        giveRewards();
        finishStory();
      },
    });
  }

  function giveRewards() {
    const s = st();
    if (!s || s.rewarded) return;
    state.money = (state.money || 0) + AA20_REWARD.money;
    for (const [id, n] of AA20_REWARD.gears) {
      try {
        addGear(id, n);
      } catch (e) {
        console.warn('aa20 reward', id, e);
      }
    }
    setStory({ rewarded: true });
    ctx.renderHotbar?.();
    play('upgrade');
    setTimeout(() => announce('🎁 +$2.5B, a 🤖 MECHA Shard, a 🌨️ Snowglobe Shard and 2 👑 Royal Chests!'), 1800);
    popup('🤖 You got a MECHA Shard! (Use it from your 🎒 bag)');
  }

  // ✅ 完：收晒、返 Hub、個鐘繼續
  function finishStory() {
    hideCast();
    fight.hide();
    if (arena) arena.visible = false;
    if (portal) portal.visible = false;
    S.sky = false;
    S.running = false;
    setStory({ phase: 'done' });
    ctx.placePlayer(HUB_SPAWN.x, 0, HUB_SPAWN.z, 0);
    ctx.hold?.(false);
    announce('🐉💙 GLACIUS IS FREE! The Admin Abuse continues!');
  }

  // ---------- 開始（Admin Abuse act 'robotKrampus'）----------
  function begin() {
    if (!state.aa) return;
    const s = st();
    if (s?.phase === 'done') return;
    ctx.hold?.(true);
    if (S.running && s) return;
    S.running = true;
    ctx.clearWeather?.();
    if (!s) {
      setStory({ phase: 'intro', broken: 0 });
      ctx.say?.("WAIT... what is THAT in the sky?! 😱", 4);
      setTimeout(() => playIntro(), 1500);
      return;
    }
    resumeAt(s);
  }
  function resumeAt(s) {
    if (s.phase === 'intro' || s.phase === 'portal') {
      setStory({ phase: 'portal' });
      showPortal();
    } else if (s.phase === 'fight1') startFight(1, false);
    else if (s.phase === 'glacius' || s.phase === 'fight2') startFight(2, false);
    else if (s.phase === 'ending') playEnding();
  }

  // ---------- 撳 E／click ----------
  function swing() {
    S.swingCd = 0.28;
    ctx.swingAnim?.();
  }
  function hitCore() {
    if (S.swingCd > 0) return;
    swing();
    const r = fight.hit(local());
    if (r === 'hit') {
      popup(`🏏 BONK! (${fight.coreHp} left)`);
      S.shake = Math.max(S.shake, 0.2);
    } else if (r === 'shield' && Date.now() - S.shieldMsg > 2500) {
      S.shieldMsg = Date.now();
      popup('🛡️ His armor is too strong! Wait until he OVERHEATS 🔥');
    }
  }
  function interaction(pos) {
    const s = st();
    if (!s || movie.active) return null;
    if (s.phase === 'portal' && portal?.visible && Math.hypot(pos.x - S.portalAt.x, pos.z - S.portalAt.z) < 4) return { prompt: "<kbd>E</kbd> 🌀 Enter Afreaky's portal", action: enterPortal };
    if ((s.phase === 'fight1' || s.phase === 'fight2') && fight.on && inArena() && fight.overheated && fight.near(local())) return { prompt: '<kbd>E</kbd> / Click: SMASH the core! 🏏', action: hitCore };
    return null;
  }
  function click() {
    const s = st();
    if (!s || !(s.phase === 'fight1' || s.phase === 'fight2') || !inArena() || S.swingCd > 0 || movie.active) return false;
    if (fight.on && fight.near(local())) hitCore();
    else swing();
    return true;
  }

  // ---------- 每格 ----------
  function update(dt, time, { paused = false, feetY = 0 } = {}) {
    const s = st();
    S.swingCd = Math.max(0, S.swingCd - dt);
    if (portal?.visible) {
      portal.userData.swirl.rotation.z -= dt * 3;
      portal.userData.ring.rotation.z += dt * 0.5;
      portal.position.y = 1.8 + Math.sin(time * 2) * 0.1;
      if (!paused && !movie.active && s?.phase === 'portal' && Math.hypot(camera.position.x - S.portalAt.x, camera.position.z - S.portalAt.z) < 1.8) enterPortal();
    }
    if (!movie.active && S.shake > 0.01) {
      ctx.shakeCanvas?.(S.shake);
      S.shake = Math.max(0, S.shake - dt * 1.8);
      if (S.shake <= 0.01) ctx.shakeCanvas?.(0);
    }
    if (!s || s.phase === 'done') {
      if (!hud.hidden || !bossHud.hidden) renderHud();
      return;
    }
    if ((s.phase === 'fight1' || s.phase === 'fight2') && inArena() && !paused && !movie.active) onFightEvents(fight.update(dt, time, local(), feetY));
    renderHud();
  }

  // ❄️ 冰台：藍白天空 + 遠霧
  const TOP = new THREE.Color(0x1d3b8a);
  const BOT = new THREE.Color(0xbfe3ff);
  function applySky(scene2, skyU, hemi, sun) {
    const inside = inArena() || (movie.active && inAa20(camera.position.x, camera.position.z));
    if (!inside) return;
    scene2.background.copy(BOT);
    scene2.fog.color.copy(BOT);
    scene2.fog.near = 80;
    scene2.fog.far = 420;
    skyU.bottom.value.copy(BOT);
    skyU.top.value.copy(TOP);
    hemi.intensity = Math.max(hemi.intensity, 1.2);
    sun.intensity = Math.max(sun.intensity, 1.4);
  }

  function ready() {
    if (movie.active) return false;
    return ctx.goHomeFirst?.() ?? true;
  }

  // 🎬 控制面板預覽：唔改 state.aa.story2
  function preview(id, done) {
    if (S.running || previewEnd || movie.active || api.active) return false;
    previewEnd = () => {
      previewEnd = null;
      hideCast();
      fight.hide();
      fight.group.scale.setScalar(1.25);
      root.position.set(AA20.x, 0, AA20.z);
      if (arena) arena.visible = false;
      S.sky = false;
      done();
    };
    if (id === 'intro') playIntro();
    else if (id === 'glacius') playGlacius();
    else if (id === 'ending') playEnding();
    else {
      previewEnd = null;
      return false;
    }
    return true;
  }

  const api = {
    begin,
    ready,
    update,
    interaction,
    click,
    applySky,
    preview,
    get active() { const s = st(); return !!s && s.phase !== 'done'; },
    get batOut() { const s = st(); return !!s && (s.phase === 'fight1' || s.phase === 'fight2') && inArena() && !movie.active; },
    get battle() { const s = st(); return !!s && (s.phase === 'fight1' || s.phase === 'fight2') && fight.on && inArena(); },
    get inArena() { return inArena(); },
    // 測試／控制面板：直接去某一步
    go(phase = 'intro') {
      if (!state.aa) return;
      ctx.hold?.(true);
      S.running = true;
      const broken = phase === 'fight2' || phase === 'glacius' ? 2 : phase === 'ending' ? 4 : 0;
      state.aa.story2 = { phase, broken, rewarded: false, fightAt: null };
      save();
      if (phase === 'intro') playIntro();
      else if (phase === 'portal') showPortal();
      else if (phase === 'fight1') startFight(1, true);
      else if (phase === 'glacius') playGlacius();
      else if (phase === 'fight2') startFight(2, true);
      else if (phase === 'ending') playEnding();
    },
    skip() {
      const s = st();
      if (!s || s.phase === 'done') return;
      fight.hide();
      setStory({ phase: 'ending', broken: 4 });
      playEnding();
    },
    finish: () => finishStory(),
    overheat: () => fight.debug.overheat(),
    smash: () => fight.debug.smash(),
    win() {
      for (let i = 0; i < 4 && fight.on; i++) {
        const r = fight.debug.smash();
        onFightEvents(fight.update(0.001, performance.now() / 1000, local(), 0));
        if (r !== 'core') break;
      }
    },
    god: (on = true) => fight.debug.god(on),
    fight: () => fight,
    state: () => ({ ...(st() || {}), fight: fight.debug.state(), inArena: inArena() }),
    name: AA20_NAME,
  };
  return api;
}
