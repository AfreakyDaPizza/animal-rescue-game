// 😈 KRAMPUS' DIMENSION 主控（Issue #38 第 1 階段）—— API 見 src/dimension/API.md
// 小朋友：「for the krampus portal thingy when you go in theres an animation you go in into the portal and when you go to the dimension
//   you'll see the frozen lab, so there you'll have to dodge obstacles and run to the exit after run far away later you'll find a village
//   and thats where you start the playing the pt 2 event. so theyll chase you to the snowy village」
//
// 好似 Snowy Bunker：自己一個 THREE.Scene + 鏡頭；main.js 見到 dim.showing 就畫 dim.renderScene / dim.view。
// 轉頭照用 Hub 嘅滑鼠（ctx.controls 轉 ctx.mainCamera），呢度每格抄方向；行路用 Bunker 嘅 createFps（WASD、Shift 跑、Space 跳）。
//
// 流程：Hub 傳送門（krampusPortal.js onEnter）→ dim.enter() → 🌀 入場動畫（喺 Hub 個 scene 飛入漩渦、轉、紫紅閃光）
//   → 第一次：❄️ Frozen Lab（lab.js 障礙物 + chasers.js 冰怪追）→ 出口大閘 → 雪地 → 🏮 村口 → 🏘️ Snowy Village（village.js）
//   → 之後再入：直接去村（村入面喺 Lab 出口撳 E 可以再跑一次）
//   → 村嘅 ⬅ Back to Hub 傳送門：出場動畫 → ctx.goHome()（Hub 傳送門前面）
// 存檔：state.krampusDim = { labDone, runs, bestTime, phewSeen, visits }；state.krampusDimEarly（控制面板提早開）
// 🤿 第 2 階段（潛水）：Rud 撳 E → 對白 → Dive Shop（dive/diveShop.js）→ startDive()：跳落冰洞（anim 'dive'）→ S.where = 'dive'（diveFrame + dive/dive.js）
//   → 游返入洞／⬆ Surface／R／冇 air → anim 'surface' → finishSurface() 企返碼頭。存檔加 suit、net、dives… 見 dive/dive.js diveSave()
// 💥 第 3a 階段（Bunker Hunt）：Gunner 撳 E → 第一次播短片（bunkerHunt/gunnerScene.js）→ 送 📡 + 🪏 → 村月台撳 E 上 🚂 Holly Train
//   → S.where = 'train' → 'grounds'（森林）→ 'bunker'（入面）；全部由 bunkerHunt/hunt.js 主理（huntFrame 叫 hunt.update），轉場用 anim 'fade'（黑幕）
// 🗝️ 秘密 Fusion 房（Issue #38）：Gunner 屋後面地窖門（要 Secret Christmas Key）撳 E → anim 'vault'（門打開 + 霜爆 + 黑幕）
//   → S.where = 'vault'（秘密房，fuseVault.js）→ 祭壇撳 E = secretFusion.js 面板 → 動畫（sf.cine 擁有鏡頭）→ 樓梯底撳 E 返村
// 🌲 第 4 階段（The Wilderness）：村尾 Wilderness 閘行入去 → wilderness/wilderness.js（黑幕 → 行入黑森林動畫）→ S.where = 'wild'（wildFrame）
//   → 🧔 Mr Survivo（對話泡泡用返呢度嘅 talkStart）→ 打冰怪、🔥 礦石、🗿 召喚 Boss → 拱門返村
// 🛒 Issue #41 Village Trade：每個鐘 :05–:20 商隊行入村（trade/trade.js）→ 撳 E 同 🗿🛡️🐾🎁 商人傾偈 → 面板（trade/tradePanel.js）
//   測試：game.dim.trade.force()／stop()／status()／go()／open('golem')／buy('golem', 0)／loot()
// 測試（console，DEV）：game.dim.enter()、game.dim.village()、game.dim.lab()、game.dim.tp(-280)、game.dim.god = true、game.dim.leave()、game.dim.reset()

import * as THREE from 'three';
import './dimension.css';
import { state, save } from '../state.js';
import { addSounds } from '../sound.js';
import { touchInput } from '../player.js';
import { createFps } from '../bunker/fps.js';
import { krampusSky, mats, boxGrid } from './kit.js';
import { createBurstFx, createSnowFx } from './fx.js';
import { buildLab } from './lab.js';
import { buildVillage } from './village.js';
import { createChasers } from './chasers.js';
import { LAB, CHECKPOINTS, SECTIONS, VILLAGE, VILLAGE_ARRIVE, LAB_AGAIN, DIVE_HOLE, PIER_BACK, WILDERNESS, RUD, GUNNER, FROSTWAY_PORTAL, FROSTWAY_BACK } from './shape.js';
import { LAB_FROZEN_SECONDS } from '../data/krampusDim.js';
import { DIVE_HINT_AFTER, DIVE_SUITS } from '../data/dive.js';
import { createDive, diveSave } from './dive/dive.js'; // 🤿 第 2 階段：潛水
import { createDiveShop } from './dive/diveShop.js';
import { createBunkerHunt, huntSave } from './bunkerHunt/hunt.js'; // 💥 第 3a 階段：Bunker Hunt
import { addBountyPoints } from '../data/gunnerShop.js';
import { createGunnerShop } from './bunkerHunt/gunnerShopUI.js'; // 🛒 Part 3b：Gunner's Shop 面板
import { createWilderness, wildSave } from './wilderness/wilderness.js'; // 🌲 第 4 階段：The Wilderness
import { buildFuseVault } from './fuseVault.js'; // 🗝️ Gunner 屋秘密 Fusion 房（美術）
import { createSecretFusion, giveFusionPets } from './secretFusion.js'; // 🗝️🧬 ULTIMATE Fusion（面板 + 溶 + 動畫）
import { SECRET_DOOR, SECRET_DOOR_USE, SECRET_DOOR_BACK, FUSE_VAULT, VAULT_ARRIVE, VAULT_EXIT, VAULT_PEDS, MARKET } from './shape.js';
import { ULTIMATE_PET, ULTIMATE_RECIPE } from '../data/fusion.js';
import { createVillageTrade } from './trade/trade.js'; // 🛒 Issue #41：Village Trade（每個鐘 :05–:20 嘅市集）

addSounds({
  kdPortalIn: (t, { tone, noise, arp }) => {
    noise(t, 1.6, { vol: 0.35, freq: 600, q: 0.5, type: 'bandpass' });
    tone(90, t, 1.5, { type: 'sawtooth', vol: 0.08, slide: 4 });
    tone(180, t + 0.2, 1.3, { type: 'sine', vol: 0.12, slide: 3 });
    arp(t + 1.2, [1568, 1175, 880, 659], 0.06, { type: 'triangle', vol: 0.08 });
  },
  kdPortalOut: (t, { tone, noise, arp }) => {
    noise(t, 1.2, { vol: 0.3, freq: 900, q: 0.6, type: 'bandpass' });
    tone(400, t, 1.1, { type: 'sine', vol: 0.12, slide: 0.3 });
    arp(t + 0.9, [523, 659, 784, 1046], 0.07, { type: 'triangle', vol: 0.1 });
  },
  kdFrozen: (t, { tone, noise, arp }) => {
    noise(t, 0.35, { vol: 0.3, freq: 2500, type: 'bandpass', q: 0.7 });
    arp(t, [2637, 2093, 1568, 1319, 1046], 0.035, { type: 'triangle', vol: 0.1 });
    tone(220, t + 0.1, 0.5, { type: 'square', vol: 0.05, slide: 0.5 });
  },
  kdRun: (t, { tone }) => {
    for (let i = 0; i < 3; i++) tone(440, t + i * 0.22, 0.16, { type: 'square', vol: 0.07, slide: 1.02 });
    tone(587, t + 0.66, 0.5, { type: 'square', vol: 0.08 });
  },
  kdVillage: (t, { arp }) => {
    arp(t, [523, 659, 784, 1046, 1318], 0.1, { type: 'triangle', vol: 0.15 });
    arp(t + 0.55, [1568, 2093], 0.12, { type: 'sine', vol: 0.08 });
  },
  kdTalk: (t, { tone }) => tone(660 + Math.random() * 200, t, 0.05, { type: 'square', vol: 0.025 }),
  kdBeat: (t, { tone }) => { tone(70, t, 0.14, { type: 'sine', vol: 0.25 }); tone(62, t + 0.2, 0.16, { type: 'sine', vol: 0.2 }); },
  kdStep: (t, { noise }) => noise(t, 0.06, { vol: 0.05, freq: 1400, type: 'lowpass' }),
  kdJump: (t, { noise }) => noise(t, 0.1, { vol: 0.06, freq: 700, type: 'lowpass' }),
});

const PI = Math.PI;
const FOV = 80;
const HUNT_PLACES = new Set(['train', 'grounds', 'bunker']); // 💥 第 3a 階段（bunkerHunt/hunt.js 主理）
const DIM_FAR = 420; // 村霧最遠 ~265 米；天空用 .xyww 唔受 far 影響
const ZX = LAB.zExit;
const REASON = {
  hammer: 'The Ice Hammer got you! Wait behind the yellow line, then run after it swings away.',
  door: 'Squished by a Blast Door! Wait for the green light.',
  laser: 'Zapped by a freeze laser! Wait for it to blink off.',
  icicle: 'An icicle landed on you! Keep moving!',
  fan: 'The spinning blades got you! JUMP over them!',
  steam: 'Freezing steam! Go around it.',
  fell: 'You fell into the ice pit! Jump across!',
  caught: 'The ice monsters caught you! Keep moving (SHIFT = sprint)!',
};
const smooth = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------- 存檔 ----------
export function dimSave() {
  if (!state.krampusDim || typeof state.krampusDim !== 'object') state.krampusDim = {};
  const d = state.krampusDim;
  d.labDone ??= false;
  d.runs ??= 0;
  d.bestTime ??= 0;
  d.phewSeen ??= false;
  d.visits ??= 0;
  diveSave(); // 🤿 第 2 階段：suit、net、dives、caught、firstFisch、secretKey、rudMet、hintSeen、bestDepth、diveBoost…
  huntSave(); // 💥 第 3a 階段：gunnerMet、detector、shovel、cores、chips、bounty、huntEpoch、raided、dug…
  wildSave(); // 🌲 第 4 階段：survivoMet、bat、fireOre、wildVisits、wildKills、oreFound、bossesSummoned、bossWins、wildWeapon
  return d;
}

export function createKrampusDimension(ctx) {
  const { mainCamera, controls, play } = ctx;
  const S = {
    active: false, // 喺 Dimension 入面（畫 dim.scene）
    where: 'off', // 'lab' | 'village'
    anim: null, // 入場／出場動畫
    god: false,
    scene: new THREE.Scene(),
    view: new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.05, DIM_FAR),
    renderScene: null,
    get busy() { return S.active || !!S.anim; },
    get showing() { return S.active || (S.anim && S.anim.hub); },
  };
  const scene = S.scene;
  const view = S.view;
  scene.add(view);
  S.renderScene = scene;
  window.addEventListener('resize', () => {
    view.aspect = window.innerWidth / window.innerHeight;
    view.updateProjectionMatrix();
  });

  // ---------- 世界（第一次入先起，之後一直重用）----------
  let W = null;
  function build() {
    if (W) return W;
    const sky = krampusSky();
    scene.add(sky);
    scene.fog = new THREE.Fog(0x0a1724, 6, 75);
    const hemi = new THREE.HemisphereLight(0x9cc8ff, 0x1b2433, 1.0);
    const sun = new THREE.DirectionalLight(0xbfd8ff, 0.6);
    sun.position.set(-30, 60, -20);
    scene.add(hemi, sun, sun.target);
    const playerLight = new THREE.PointLight(0x9fdcff, 7, 16, 1.6); // Lab 入面跟住你（冇影）
    const fountainLight = new THREE.PointLight(0x7fdcff, 10, 22, 1.5);
    fountainLight.position.set(VILLAGE.square.x, 5.5, VILLAGE.square.z);
    const portalLight = new THREE.PointLight(0xb388ff, 8, 14, 1.6);
    scene.add(playerLight, fountainLight, portalLight);
    const fx = createBurstFx(scene, 420);
    const snow = createSnowFx(scene, ctx.isMobile?.() ? 600 : 1100, { size: 0.1 });
    const lab = buildLab(scene, fx);
    const village = buildVillage(scene);
    const pp = village.portal;
    portalLight.position.set(pp.x - Math.sin(pp.rotY) * -1.5, 3, pp.z - Math.cos(pp.rotY) * -1.5);
    const chasers = createChasers(scene, lab);
    const vault = buildFuseVault(scene); // 🗝️ 地窖門（村）+ 秘密 Fusion 房（好遠）
    const near = boxGrid([...lab.boxes, ...village.boxes, ...vault.boxes]);
    W = { sky, hemi, sun, playerLight, fountainLight, portalLight, fx, snow, lab, village, chasers, near, vault };
    // 🗝️ 秘密房借用兩盞燈（唔加新燈）：記低村入面原本嘅位 / 色 / 距離，出返嚟還原
    W.lightHome = [fountainLight, portalLight].map((l) => ({ l, pos: l.position.clone(), color: l.color.clone(), distance: l.distance }));
    W.sf = createSecretFusion({
      root: hud, play, vault, scene, hub: ctx.hub, banner, toast: (t, sec) => toast(t, sec),
      onClose: () => grabMouse(),
    });
    // 🤿 潛水（海底第一次同 Rud 傾偈先起：dive.warm()）
    W.dive = createDive({
      scene, view, mainCamera, play, hudRoot: hud, isMobile: ctx.isMobile, renderer: ctx.renderer, compileTarget: ctx.compileTarget,
      lights: { hemi, sun, playerLight, fountainLight, portalLight },
      banner, toast: (t, sec) => toast(t, sec),
    });
    // 💥 Bunker Hunt（森林第一次上車先起）
    W.hunt = createBunkerHunt({
      scene, view, mainCamera, controls, play, hudRoot: hud, isMobile: ctx.isMobile, renderer: ctx.renderer, compileTarget: ctx.compileTarget,
      fps, face, fx, snow, sky, lights: { hemi, sun, playerLight, fountainLight, portalLight },
      gunner: village.npcs.find((n) => n.id === 'gunner'),
      banner, toast: (t, sec) => toast(t, sec),
      fade: (fn, label) => startFade(fn, label),
      setWhere: (w) => { S.where = w; },
      setPlace: (t) => { if (H.place.textContent !== t) H.place.textContent = t; },
      backToVillage: () => {
        view.far = DIM_FAR;
        view.updateProjectionMatrix();
        W.sky.visible = true;
      },
      get locked() { return !!S.anim || !!S.pausedNow; },
      get god() { return S.god; },
    });
    // 🌲 The Wilderness（第一次行入閘先起地圖）
    W.wild = createWilderness({
      scene, view, mainCamera, controls, play, hudRoot: hud, isMobile: ctx.isMobile, renderer: ctx.renderer, compileTarget: ctx.compileTarget,
      fps, face, fx, snow, sky, lights: { hemi, sun, playerLight, fountainLight, portalLight },
      banner, toast: (t, sec) => toast(t, sec),
      fade: (fn, label) => startFade(fn, label),
      setWhere: (w) => { S.where = w; },
      setPlace: (t) => { if (H.place.textContent !== t) H.place.textContent = t; },
      backToVillage: () => {
        view.far = DIM_FAR;
        view.updateProjectionMatrix();
        W.sky.visible = true;
      },
      talk: (npc, lines, onDone) => talkStart(npc, lines, onDone),
      get talking() { return !!talk; },
      get locked() { return !!S.anim || !!S.pausedNow; },
      get god() { return S.god; },
    });
    return W;
  }

  // ---------- 玩家 ----------
  const fps = createFps();
  const boxesNear = (x, z, r) => {
    const list = W.near(x, z, r);
    if (z > ZX - 4 || S.where === 'village') return list.concat(W.lab.dynBoxes(), trade.boxes()); // 🛒 攤位（開緊先有）
    return list;
  };
  const R = {
    cp: 0, frozenT: 0, fallT: 0, fallV: 0, invuln: 0, hits: 0, startT: 0, shake: 0, roll: 0,
    exitOpened: false, outside: false, dayT: 0, introT: 0, whooshCd: 0, beatCd: 0, roarCd: 0, reason: '', frostK: 0,
  };
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const yaw = () => {
    _e.setFromQuaternion(mainCamera.quaternion, 'YXZ');
    return _e.y;
  };
  const face = (rotY) => mainCamera.rotation.set(0, rotY, 0, 'YXZ');

  // ---------- HUD ----------
  const $ = (s) => hud.querySelector(s);
  const hud = document.createElement('div');
  hud.id = 'kd-hud';
  hud.hidden = true;
  hud.innerHTML = `
    <div class="kd-vig"></div><div class="kd-frost"></div>
    <div class="kd-top glass"><div class="t">❄️ ESCAPE THE FROZEN LAB!</div>
      <div class="track"><i class="fill"></i>${CHECKPOINTS.slice(1).map((z, i) => `<b class="cp" data-i="${i + 1}" style="left:${((CHECKPOINTS[0] - z) / (CHECKPOINTS[0] - ZX)) * 100}%">🚩</b>`).join('')}<span class="door">🚪</span><span class="mon">👹</span><span class="me">🏃</span></div>
      <div class="sub"></div></div>
    <div class="kd-place glass"></div>
    <div class="kd-banner"><b></b><small></small></div>
    <div class="kd-toast glass"></div>
    <div class="kd-prompt glass" hidden></div>
    <div class="kd-bubble" hidden><div class="who"></div><div class="txt"></div><div class="more">E / tap ▸</div></div>
    <button class="kd-use" hidden>✋<br>USE</button>
    <button class="kd-home glass" hidden>⬅ Back to Hub</button>`;
  document.body.appendChild(hud);
  // 🌀 閃光層：用 WebGL 喺鏡頭前面擺一塊片（唔用 DOM 半透明層：手機／軟件合成好慢）
  const overlayMat = (frag) => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uO: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
  });
  const warpMat = overlayMat(/* glsl */ `uniform float uTime; uniform float uO; uniform float uAspect; varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float r = length(p); float a = atan(p.y, p.x);
      float arms = 0.5 + 0.5 * sin(a * 5.0 + r * 18.0 - uTime * 9.0);
      vec3 col = mix(vec3(0.16, 0.0, 0.25), vec3(1.6, 0.1, 0.35), arms * smoothstep(0.9, 0.1, r));
      col = mix(col, vec3(0.7, 0.1, 1.4), 0.5 * (1.0 - arms) * smoothstep(0.0, 0.6, r));
      col += vec3(2.5, 2.0, 2.4) * smoothstep(0.28, 0.0, r) * uO;
      gl_FragColor = vec4(col, uO);
    }`);
  const dayMat = overlayMat('uniform float uO; void main(){ gl_FragColor = vec4(2.2, 2.2, 2.3, uO); }');
  // 🌊 落水／出水：藍綠色 + 一圈圈水紋
  const waterMat = overlayMat(/* glsl */ `uniform float uTime; uniform float uO; uniform float uAspect; varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float w = 0.5 + 0.5 * sin(length(p) * 28.0 - uTime * 10.0 + sin(p.x * 9.0 + uTime * 3.0));
      vec3 col = mix(vec3(0.03, 0.35, 0.48), vec3(0.5, 1.2, 1.4), w * 0.45);
      gl_FragColor = vec4(col, uO);
    }`);
  const fadeMat = overlayMat('uniform float uO; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, uO); }'); // 💥 第 3a 階段：轉場黑幕
  const quad = new THREE.PlaneGeometry(1, 1);
  // Hub 同 Dimension 各自一塊（唔好一塊片喺兩個 scene 之間搬嚟搬去：每次都要重新編譯 shader，好卡）
  const warpHubMat = warpMat.clone();
  const warpHub = new THREE.Mesh(quad, warpHubMat);
  const warpDim = new THREE.Mesh(quad, warpMat);
  const dayMesh = new THREE.Mesh(quad, dayMat);
  const waterMesh = new THREE.Mesh(quad, waterMat);
  const fadeMesh = new THREE.Mesh(quad, fadeMat);
  for (const m of [warpHub, warpDim, dayMesh, waterMesh, fadeMesh]) {
    m.frustumCulled = false;
    m.renderOrder = 10000;
    m.visible = false;
  }
  ctx.hubScene.add(warpHub);
  scene.add(warpDim, dayMesh, waterMesh, fadeMesh);
  fadeMesh.renderOrder = 10001;
  let warpO = 0;
  let fadeO = 0; // ⬛ 轉場黑幕
  let waterO = 0; // 🌊 落水／出水水紋
  const setWarp = (o) => {
    if (S.noWarp) o = 0;
    warpO = o;
  };
  // 每格：擺喺而家畫緊嗰個鏡頭前面（入場頭段 / 出場尾段 = Hub、其他 = Dimension）
  const _fw = new THREE.Vector3();
  function placeOverlays(cam, inHub, time) {
    warpHub.visible = inHub && warpO > 0.003;
    warpDim.visible = !inHub && warpO > 0.003;
    waterMesh.visible = !inHub && waterO > 0.003;
    fadeMesh.visible = !inHub && fadeO > 0.003;
    if (inHub) dayMesh.visible = false;
    for (const m of [warpHub, warpDim, dayMesh, waterMesh, fadeMesh]) {
      if (!m.visible) continue;
      cam.updateMatrixWorld();
      const d = Math.max(0.2, (cam.near || 0.1) * 3);
      const h = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov || 70) / 2) * 1.15;
      const w = h * (cam.aspect || 1.6);
      cam.getWorldDirection(_fw);
      cam.getWorldPosition(m.position).addScaledVector(_fw, d);
      cam.getWorldQuaternion(m.quaternion);
      m.scale.set(w, h, 1);
      m.updateMatrixWorld();
    }
    for (const u of [warpMat.uniforms, warpHubMat.uniforms, waterMat.uniforms]) {
      u.uO.value = warpO;
      u.uTime.value = time;
      u.uAspect.value = cam.aspect || 1.6;
    }
    waterMat.uniforms.uO.value = waterO;
    fadeMat.uniforms.uO.value = fadeO;
  }
  // ⬛ 黑幕轉場（💥 第 3a 階段）：0–0.4 變黑 → fn()（換地方）→ 0.5–0.95 變返
  function startFade(fn, label) {
    if (S.anim) {
      // 已經播緊動畫：遲少少先做
      later(0.3, () => startFade(fn, label));
      return;
    }
    S.anim = { kind: 'fade', t: 0, hub: false, fn };
    keys.clear();
    if (label) toast(label, 1.4);
  }
  const H = {
    vig: $('.kd-vig'), frost: $('.kd-frost'), top: $('.kd-top'), fill: $('.kd-top .fill'), me: $('.kd-top .me'), mon: $('.kd-top .mon'),
    sub: $('.kd-top .sub'), place: $('.kd-place'), banner: $('.kd-banner'), toast: $('.kd-toast'), prompt: $('.kd-prompt'), bubble: $('.kd-bubble'),
    use: $('.kd-use'), home: $('.kd-home'), cps: [...hud.querySelectorAll('.kd-top .cp')],
  };
  let bannerTimer = 0;
  function banner(big, small = '', { color = '#ffffff', glow = 'rgba(255,60,90,.85)', time = 2.2, shake = false } = {}) {
    H.banner.querySelector('b').textContent = big;
    H.banner.querySelector('small').textContent = small;
    H.banner.style.setProperty('--c', color);
    H.banner.style.setProperty('--g', glow);
    H.banner.classList.toggle('long', [...big].length > 14); // 長字（例如寵物名）細啲，手機唔會出界
    H.banner.classList.remove('shake');
    void H.banner.offsetWidth;
    H.banner.classList.add('show');
    if (shake) H.banner.classList.add('shake');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => H.banner.classList.remove('show'), time * 1000);
  }
  let toastTimer = 0;
  function toast(text, time = 3.2) {
    H.toast.textContent = text;
    H.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => H.toast.classList.remove('show'), time * 1000);
  }
  const timers = [];
  const later = (sec, fn) => timers.push({ t: sec, fn });

  // ---------- 輸入（同 Bunker 一樣：capture，main.js 嘅快捷鍵喺入面唔好做嘢）----------
  const keys = new Set();
  const pressed = new Set();
  const gameKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'ControlLeft', 'KeyE', 'KeyF', 'KeyR', 'KeyG', 'KeyI', 'KeyP', 'KeyJ', 'KeyH', 'KeyB', 'KeyT', 'KeyM', 'KeyK', 'Tab', 'Backquote',
    'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  const isGameKey = (c) => gameKeys.has(c);
  window.addEventListener('keydown', (e) => {
    if (!S.busy || !isGameKey(e.code)) return;
    e.stopImmediatePropagation();
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }, true);
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (S.busy && isGameKey(e.code)) e.stopImmediatePropagation();
  }, true);
  window.addEventListener('blur', () => keys.clear());
  const grabMouse = () => {
    if (controls.virtual || ctx.isMobile?.()) return;
    controls.freeMode = false;
    if (!controls.isLocked) controls.lock();
  };
  window.addEventListener('mousedown', (e) => {
    if (!S.busy) return;
    if (W?.sf.cine) { // 🧬 Fusion 動畫：撳一下 = 跳過
      e.stopImmediatePropagation();
      pressed.add('KeyE');
      return;
    }
    if (e.target?.closest?.('#kd-hud button, .kd-bubble, .kds, .kdv-catch, .kdf, .kvt')) return;
    if (!controls.isLocked && !controls.virtual) {
      if (shop?.isOpen || gShop?.isOpen || W?.sf.isOpen || trade?.isOpen) return; // 🛒 開緊 Dive Shop／Gunner's Shop／🧬 Fusion 面板／Village Trade：唔好鎖滑鼠
      if (controls.dragLook || !document.getElementById('start')?.hidden || e.target?.closest?.('button, input, a, .panel, #loading-screen')) return;
      e.stopImmediatePropagation();
      grabMouse();
      return;
    }
    e.stopImmediatePropagation();
    if (e.button === 0 && (talk || W?.hunt.cine || (S.where === 'dive' && !ctx.isMobile?.()))) pressed.add('KeyE'); // 🤿 水底：左撳 = 拋網（手機用 USE 掣）
    else if (e.button === 0 && (S.where === 'grounds' || S.where === 'bunker' || S.where === 'wild')) pressed.add('Swing'); // 🪏 左撳 = 揮鏟 / 掘 / 🌲 揮武器
  }, true);
  window.addEventListener('mouseup', (e) => { if (S.busy) e.stopImmediatePropagation(); }, true);
  window.addEventListener('wheel', (e) => { if (S.busy) e.stopImmediatePropagation(); }, { capture: true, passive: true });
  H.use.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pressed.add('KeyE');
  });
  H.bubble.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pressed.add('KeyE');
  });
  H.home.addEventListener('click', () => {
    if (S.where === 'dive') { surfaceReq = true; return; } // 🤿 水底：⬆ Surface
    if (W?.hunt.cine || W?.sf.cine) return;
    if (S.active && !S.anim) leave();
  });
  let surfaceReq = false;
  // 🛒 Rud's Dive Shop
  const shop = createDiveShop({
    root: hud, play,
    onDive: (zone) => startDive(zone),
    onClose: () => grabMouse(),
    renderer: ctx.renderer, isMobile: ctx.isMobile, // ✨ 3D 潛水員轉盤（借遊戲個 renderer）
  });
  // 🛒 Gunner's Shop（Part 3b）：同 Gunner 傾完偈開
  const gShop = createGunnerShop({ root: hud, play, onClose: () => grabMouse(), equipRanger: (skin) => ctx.equipRanger?.(skin), renderer: ctx.renderer, isMobile: ctx.isMobile }); // ✨ 3D 轉盤借遊戲個 renderer
  // 🛒 Issue #41：Village Trade（市集喺村入面第一次入村先起；倒數／開檔公告喺 Dimension 入面每格做）
  const trade = createVillageTrade({
    scene, hudRoot: hud, play, isMobile: ctx.isMobile, renderer: ctx.renderer, banner, toast: (t, sec) => toast(t, sec),
    talk: (npc, lines, onDone) => talkStart(npc, lines, onDone),
    openUI: () => {
      talkEnd();
      keys.clear();
      if (controls.isLocked) controls.unlock();
    },
    closeUI: () => grabMouse(),
  });

  // ---------- 🌀 入 ----------
  // ⚡ 第一次入：喺入場動畫嗰 1.5 秒入面喺背景編譯晒 Dimension 啲 shader（compileAsync），轉場唔會卡
  let warmed = false;
  function warm() {
    if (warmed || !ctx.renderer?.compileAsync) return;
    warmed = true;
    const tmp = [...W.chasers.list.map((m) => m.obj), warpDim, dayMesh, waterMesh].filter((o) => !o.visible);
    for (const o of tmp) o.visible = true;
    view.updateMatrixWorld();
    // 用返真正畫嘅 render target（bloom 開咗 = composer 嘅 RT；冇 tone mapping）→ shader 先對得上
    const r = ctx.renderer;
    const before = r.getRenderTarget();
    r.setRenderTarget(ctx.compileTarget?.() || null);
    r.compileAsync(scene, view).catch(() => {});
    r.setRenderTarget(before);
    for (const o of tmp) o.visible = false;
  }

  // spot：'frostway' = 由 🎄 Frostway 返嚟（企喺村嘅 ❄️ Frostway Portal 前面）；portal = 主 scene 入面飛入去嗰道門（冇就用 Hub 傳送門）
  function enter({ lab = false, spot = null, portal = null } = {}) {
    if (S.busy) return false;
    build();
    warm();
    const from = ctx.hubView?.() || mainCamera;
    const P = portal || ctx.hubPortal;
    S.anim = {
      kind: 'in', t: 0, hub: true, forceLab: lab, spot,
      p0: from.getWorldPosition(new THREE.Vector3()), q0: from.getWorldQuaternion(new THREE.Quaternion()), fov0: from.fov || 75,
      c: new THREE.Vector3(P.x, P.y ?? 4.6, P.z), f: new THREE.Vector3(Math.sin(P.rotY), 0, Math.cos(P.rotY)),
    };
    S.renderScene = ctx.hubScene;
    view.fov = S.anim.fov0;
    // ⚡ 喺 Hub 飛入漩渦嗰陣用返 Hub 鏡頭嘅 far（唔係會畫埋好遠嘅 Halloween 世界等等 → 好卡）
    view.far = Math.min(from.far || 300, 300);
    view.position.copy(S.anim.p0);
    view.quaternion.copy(S.anim.q0);
    view.updateProjectionMatrix();
    play('kdPortalIn');
    keys.clear();
    grabMouse();
    return true;
  }
  function switchIn(forceLab, spot = null) {
    build();
    view.far = DIM_FAR;
    view.updateProjectionMatrix();
    dimSave().visits++;
    save();
    S.active = true;
    S.renderScene = scene;
    document.body.classList.add('in-bunker', 'in-dim');
    hud.hidden = false;
    if (spot === 'frostway') toVillage(true, 'frostway'); // ❄️ 由 Frostway 返嚟（一定行過 Lab 先去到）
    else if (dimSave().labDone && !forceLab) toVillage(true);
    else startLab();
  }

  // ---------- ❄️ Frozen Lab ----------
  function startLab() {
    const L = build();
    if (L.wild.on) L.wild.stop(); // 🌲 由 Wilderness 直接嚟（控制面板）
    timers.length = 0;
    S.where = 'lab';
    L.lab.reset();
    Object.assign(R, { cp: 0, frozenT: 0, fallT: 0, invuln: 1.5, hits: 0, startT: performance.now(), exitOpened: false, outside: false, dayT: 0, introT: 0, frostK: 0 });
    fps.place(0, 0, CHECKPOINTS[0] + 2);
    face(0);
    L.chasers.start(CHECKPOINTS[0], 3.6);
    talkEnd();
    later(0.9, () => {
      banner('RUN!', 'Ice monsters are coming! Reach the EXIT!', { color: '#ff5a7a', shake: true });
      play('kdRun');
      play('kdRoar');
      R.shake = 0.6;
      for (const m of L.chasers.list) L.fx.burst(m.x, 1.2, m.z, { n: 24, color: [1.0, 1.8, 2.6], speed: 5, up: 5, life: 1 });
    });
    if (!dimSave().labDone) later(3.4, () => toast(ctx.isMobile?.() ? '🏃 Push the stick all the way = sprint • JUMP button = jump • Dodge the traps!' : '🏃 SHIFT = sprint • SPACE = jump • Dodge the traps!', 4.5));
  }
  function hit(reason) {
    if (R.frozenT > 0 || R.fallT > 0 || S.god) return;
    R.hits++;
    R.frozenT = LAB_FROZEN_SECONDS;
    R.reason = reason;
    R.shake = 1;
    play('kdFrozen');
    const why = reason === 'caught' && ctx.isMobile?.() ? 'The ice monsters caught you! Keep moving!' : REASON[reason] || '';
    banner('🥶 FROZEN!', why, { color: '#bff4ff', glow: 'rgba(80,200,255,.9)', time: 1.6, shake: true });
    W.fx.burst(fps.pos.x, fps.pos.y + 1.2, fps.pos.z, { n: 36, color: [1.2, 2.0, 2.6], speed: 5, up: 5, life: 1 });
  }
  function respawn() {
    const z = CHECKPOINTS[R.cp];
    fps.place(0, 0, z - 1.5);
    face(0);
    R.invuln = 1.2;
    W.chasers.start(z);
    W.lab.exit.set(R.exitOpened);
  }
  function finishLab() {
    const d = dimSave();
    S.where = 'village';
    const secs = (performance.now() - R.startT) / 1000;
    const best = !d.bestTime || secs < d.bestTime;
    if (best) d.bestTime = Math.round(secs * 10) / 10;
    d.labDone = true;
    d.runs++;
    save();
    play('kdVillage');
    banner('🏘️ SNOWY VILLAGE', `You escaped in ${secs.toFixed(1)} s${best ? ' • NEW BEST!' : ''}${R.hits ? ` • frozen ${R.hits}×` : ' • not frozen once! 🏆'}`, { color: '#ffe08a', glow: 'rgba(255,190,60,.85)', time: 3.4 });
    W.village.wardMat.uniforms.uPulse.value = 1.5;
    later(2.6, () => {
      toast(d.phewSeen ? '😮‍💨 Phew! Safe again...' : "😮‍💨 Phew! They can't follow you into the village...", 4);
      d.phewSeen = true;
      save();
    });
    later(4, () => W.lab.exit.set(false));
  }

  // ---------- 🏘️ 村 ----------
  function toVillage(arrive, spot = null) {
    const L = build();
    if (L.wild.on) {
      L.wild.stop(); // 🌲 由 Wilderness 直接嚟（控制面板）
      L.sky.visible = true;
    }
    timers.length = 0;
    S.where = 'village';
    R.doorsArmed = false;
    L.chasers.hide();
    L.lab.reset();
    L.lab.exit.set(false);
    if (arrive) {
      const A = spot === 'frostway' ? FROSTWAY_BACK : VILLAGE_ARRIVE;
      fps.place(A.x, 0, A.z);
      face(A.rotY);
      banner('🏘️ SNOWY VILLAGE', spot === 'frostway' ? 'Back from the ❄️ Frostway!' : "Krampus' Dimension", { color: '#ffe08a', glow: 'rgba(255,190,60,.85)', time: 2.4 });
    }
    talkEnd();
  }

  // 💬 對話泡泡
  let talk = null;
  function talkStart(who, lines = who.lines, onDone = null) {
    talk = { who, lines, onDone, i: 0, typed: 0 };
    H.bubble.hidden = false;
    H.bubble.querySelector('.who').textContent = who.name;
    play('kdTalk');
  }
  function talkNext() {
    if (!talk) return;
    const line = talk.lines[talk.i] || '';
    if (talk.typed < line.length) {
      talk.typed = 1e9;
      return;
    }
    talk.i++;
    talk.typed = 0;
    if (talk.i >= talk.lines.length) {
      const done = talk.onDone;
      talkEnd();
      done?.();
    } else play('kdTalk');
  }
  function talkEnd() {
    talk = null;
    H.bubble.hidden = true;
  }

  function interaction() {
    if (!W || W.sf.isOpen || W.sf.cine) return null;
    if (S.where === 'vault') return vaultInteraction();
    if (S.where !== 'village') return null;
    const { x, z } = fps.pos;
    if (shop.isOpen || gShop.isOpen || trade.isOpen) return null;
    if (talk) return { prompt: '<kbd>E</kbd> Next', action: talkNext };
    const tr = trade.interaction(x, z); // 🛒 Village Trade 商人 / 倒數牌
    if (tr) return tr;
    for (const n of W.village.npcs) {
      if (Math.hypot(x - n.x, z - n.z) >= 3.4) continue;
      if (n.id === 'rud') return { prompt: '<kbd>E</kbd> 💬 Talk to Rud 🤿', action: () => talkRud(n) };
      if (n.id === 'gunner') return { prompt: `<kbd>E</kbd> 💬 Talk to Gunner 💥${huntSave().gunnerMet ? '' : ' <small>(story!)</small>'}`, action: () => talkGunner(n) };
      return { prompt: `<kbd>E</kbd> 💬 Talk to ${n.name.replace(/^\S+\s/, '')}`, action: () => talkStart(n) };
    }
    for (const s of W.village.spots) {
      if (Math.hypot(x - s.x, z - s.z) >= s.r) continue;
      if (s.id === 'dive') {
        if (!diveSave().rudMet) return { prompt: '<kbd>E</kbd> 🤿 Dive in?', action: () => toast('🤿 Talk to Rud first! He is standing at the start of the pier.', 3) };
        return { prompt: `<kbd>E</kbd> 🤿 Dive in! <small>(${DIVE_SUITS[diveSave().suit | 0]?.name || 'Wetsuit'})</small>`, action: () => startDive() };
      }
      if (s.id === 'wild') return { prompt: '<kbd>E</kbd> 🌲 Enter THE WILDERNESS', action: () => W.wild.enter() }; // 🌲 第 4 階段
      if (s.id === 'train') {
        // 🚂 第 3a 階段：上車去 Bunker Grounds（隨時坐得）
        if (!huntSave().gunnerMet) return { prompt: '<kbd>E</kbd> 🚂 Holly Train', action: () => toast("🚂 The Holly Train goes to the Bunker Grounds. Talk to 💥 Gunner first! (He's next to his house)", 3.6) };
        return { prompt: '<kbd>E</kbd> 🚂 Ride to the Bunker Grounds!', action: () => W.hunt.board('grounds') };
      }
      return { prompt: `<kbd>E</kbd> 👀 ${s.prompt}`, action: () => talkStart(s) };
    }
    // ❄️ Frostway Portal（Issue #41 v2）
    if (Math.hypot(x - FROSTWAY_PORTAL.x, z - FROSTWAY_PORTAL.z) < 5) {
      if (ctx.frostwayOpen && !ctx.frostwayOpen()) return { prompt: '🔒 The Frostway is closed right now' };
      return { prompt: '<kbd>E</kbd> ❄️ Go to the FROSTWAY (4 Christmas biomes + 🐉 Ice Dragon)', action: goFrostway };
    }
    // 🗝️ Gunner 屋後面嘅地窖門
    if (Math.hypot(x - SECRET_DOOR_USE.x, z - SECRET_DOOR_USE.z) < 2.7) {
      if (diveSave().secretKey) return { prompt: '<kbd>E</kbd> 🗝️ Unlock the secret cellar door!', action: openVault };
      return { prompt: '<kbd>E</kbd> 🔒 A frozen cellar door... with a glowing keyhole?', action: () => { play('kdNope'); toast('🔒 Locked! The golden keyhole glows... It needs a very SECRET key. 🗝️ (Psst... Rud the diver knows a secret!)', 4.5); } };
    }
    if (Math.hypot(x - LAB_AGAIN.x, z - LAB_AGAIN.z) < 4.5) {
      return {
        prompt: `<kbd>E</kbd> 🏃 Run the Frozen Lab again${dimSave().bestTime ? ` (best ${dimSave().bestTime}s)` : ''}`,
        action: () => {
          S.anim = { kind: 'flash', t: 0, hub: false };
          play('kdPortalIn');
        },
      };
    }
    return null;
  }

  // ---------- 🗝️ 秘密 Fusion 房（Issue #38）----------
  const VX = FUSE_VAULT.x;
  const VZ = FUSE_VAULT.z;
  const PED_ICON = ['🐉', '❄️', '🦣'];
  const PED_HOW = [
    'Dive into The Abyss with 🤿 Rud to catch one!',
    'Rescue the Eternal ice T-rex in the ❄️ Winter Tundra!',
    'Win one from the 🎰 Santa RNG Machine in ❄️ Christmas Square!',
  ];
  let ownedCache = [false, false, false];
  let ownedT = 0;
  let vaultLit = false; // 秘密房借咗燈
  function vaultInteraction() {
    const [lx, lz] = W.vault.local(fps.pos.x, fps.pos.z);
    if (Math.hypot(lx, lz) < 4.2) return { prompt: '<kbd>E</kbd> 🧬 Use the ULTIMATE Fusion Altar', action: openFusion };
    if (Math.hypot(lx - VAULT_EXIT.x, lz - VAULT_EXIT.z) < 2.8) return { prompt: '<kbd>E</kbd> ⬆ Go back up to the village', action: exitVault };
    for (let i = 0; i < 3; i++) {
      const P = VAULT_PEDS[i];
      if (Math.hypot(lx - P.x, lz - P.z) > 2.7) continue;
      const have = ownedCache[i];
      return {
        prompt: `<kbd>E</kbd> ${PED_ICON[i]} ${ULTIMATE_RECIPE[i]} ${have ? '✅' : '❌'}`,
        action: () => toast(have ? `${PED_ICON[i]} You have a ${ULTIMATE_RECIPE[i]}! Go to the altar in the middle.` : `${PED_ICON[i]} You need a ${ULTIMATE_RECIPE[i]}. ${PED_HOW[i]}`, 4),
      };
    }
    return null;
  }
  function openFusion() {
    keys.clear();
    if (controls.isLocked) controls.unlock();
    W.sf.open();
  }
  // 🗝️ 開地窖門：望住道門 → 匙孔閃 → 兩扇門打開 + 霜爆 → 黑幕 → 秘密房
  function openVault() {
    if (S.anim) return;
    talkEnd();
    const tx = SECRET_DOOR.x + SECRET_DOOR.len * 0.5;
    _e.setFromQuaternion(mainCamera.quaternion, 'YXZ');
    S.anim = { kind: 'vault', t: 0, hub: false, yaw0: _e.y, pitch0: _e.x, yaw1: Math.atan2(-(tx - fps.pos.x), -(SECRET_DOOR.z - fps.pos.z)) };
    keys.clear();
    play('kdFrozen');
  }
  function enterVaultNow() {
    S.where = 'vault';
    fps.place(VX + VAULT_ARRIVE.x, 0, VZ + VAULT_ARRIVE.z);
    face(VAULT_ARRIVE.rotY);
    talkEnd();
    const d = dimSave();
    d.vaultVisits = (d.vaultVisits || 0) + 1;
    save();
    ownedT = 0;
    banner('🧬 SECRET FUSION VAULT', "Gunner's secret basement • shh! 🤫", { color: '#b9f6ca', glow: 'rgba(105,240,174,.9)', time: 3 });
    play('kdVillage');
    if (d.vaultVisits === 1) later(3.2, () => toast(`🧬 Put a 🐉 ${ULTIMATE_RECIPE[0]}, an Eternal ❄️ ${ULTIMATE_RECIPE[1]} and a 🦣 ${ULTIMATE_RECIPE[2]} together at the altar to make the ULTIMATE pet!`, 6));
  }
  function exitVault() {
    startFade(() => {
      S.where = 'village';
      fps.place(SECRET_DOOR_BACK.x, 0, SECRET_DOOR_BACK.z);
      face(SECRET_DOOR_BACK.rotY);
      W.vault.setDoor(0);
      restoreVaultLights();
    }, '⬆ Back to the Snowy Village');
  }
  function restoreVaultLights() {
    if (!vaultLit || !W) return;
    vaultLit = false;
    for (const h of W.lightHome) {
      h.l.position.copy(h.pos);
      h.l.color.copy(h.color);
      h.l.distance = h.distance;
    }
    W.sky.visible = true;
  }
  // 控制面板 / 測試：直接去秘密房（未入 Dimension 就先入村）
  function goVault() {
    const d = dimSave();
    d.labDone = true;
    diveSave().secretKey = true;
    save();
    const go = () => {
      if (S.where === 'dive') W.dive.stop();
      if (HUNT_PLACES.has(S.where)) W.hunt.stop();
      if (S.where === 'wild') W.wild.stop();
      if (S.where === 'lab') W.chasers.hide();
      W.sky.visible = true;
      view.far = DIM_FAR;
      view.updateProjectionMatrix();
      talkEnd();
      enterVaultNow();
    };
    if (!S.active) {
      enter();
      const wait = () => (S.active && !S.anim && S.where === 'village' ? go() : setTimeout(wait, 200));
      setTimeout(wait, 300);
      return;
    }
    if (S.anim) S.anim = null;
    go();
  }

  // ---------- 🤿 Rud + 潛水（第 2 階段）----------
  function rudLines() {
    const d = diveSave();
    if (!d.rudMet) {
      return [
        "Ahoy there! I'm Rud, the best ice diver in this whole village! 🌊",
        'Under the ice there is a whole frozen ocean full of CHRISTMAS PETS! 🐟🎄',
        'Jump into the glowing hole at the end of my pier. Look around with the mouse, W A S D to swim, SPACE goes up and SHIFT goes down!',
        'Watch your AIR bar! 🫧 Bubble vents give you more air. Swim back UP into the hole (or press R) before it runs out!',
        'The ocean is HUGE: 6 zones, each one deeper and prettier than the last! No danger down there, just pets and presents. 🎁',
        'Swim close to a pet and press E (or click) to throw your net. Stop the line in the GREEN to catch it! 🥅',
        'Your first pet will be a FISCH, a little Christmas fish. They love the water right under the hole! 🐟',
        "I only sell TWO things: a better 🤿 Swim Suit (more air) and a better 🥅 Net (easier catching). Pay with 🍭 Candy Canes. Ready? Let's dive!",
      ];
    }
    if (d.secretKey && !d.keyTalked) {
      return [
        'Wait... is that... THE SECRET CHRISTMAS KEY?! 🗝️',
        "Shh shh shh! 🤫 Listen... behind 💥 Gunner's house there is an old frozen CELLAR DOOR with a golden keyhole.",
        "That key opens it! Down the stairs is Gunner's SECRET FUSION VAULT. 🧬",
        `Bring a 🐉 ${ULTIMATE_RECIPE[0]}, an Eternal ❄️ ${ULTIMATE_RECIPE[1]} and a 🦣 ${ULTIMATE_RECIPE[2]}... and you can make the ULTIMATE pet!`,
        "Don't tell ANYONE. Not even Gunner... wait, it's his house. Okay, just don't tell Krampus! 🤐",
      ];
    }
    if (!d.secretKey && d.dives >= DIVE_HINT_AFTER && !d.hintSeen) {
      return [
        'Psst... come closer. I trust you now. 🤫',
        "Long ago, Santa's sleigh sank all the way down into THE ABYSS, the deepest and darkest part of the ocean.",
        'They say a SECRET CHRISTMAS KEY is still inside it... Swim to the very END of The Abyss and look for a RED glowing crack between the giant ice pillars.',
        'Swim through the crack, find the sleigh and grab the key. Then come back and show me! 🛷',
        "Shh! Don't tell ANYONE. Not even Gunner! 🤐",
      ];
    }
    if (!d.firstFisch) return ['Still looking for your first Fisch? They swim right under the hole! 🐟'];
    const tips = [
      'Back for more? The deep is calling! 🌊',
      'The Abyssal Icejaw lives in the darkest part of The Abyss... only the bravest divers ever see it. 🐉',
      'A better net makes the green zone bigger. Trust me! 🥅',
      'Deeper water eats your air faster. A better Swim Suit gives you lots more air! 🫧',
      'Bubble vents fill your air back up. Look for the glowing bubbles! 🫧',
      'The sunken ships in the Shipwreck Graveyard have presents inside! 🚢🎁',
      'Once you reach a new zone, I can lower you there on my rope next time! 🪢',
      'The Abyss is SO dark... the Aurora Suit has a super bright lamp! 🔦',
    ];
    if (d.hintSeen && !d.secretKey) tips.push('Remember... the red glow down in The Abyss. 🤫');
    if (d.secretKey) tips.push("The cellar door behind Gunner's house... you know what to do. 🗝️🧬");
    return [tips[(d.dives + (d.caught || 0)) % tips.length]];
  }
  function talkRud(n) {
    W.dive.warm(); // ⚡ 起海底 + 背景編譯 shader（傾偈嗰陣做，落水唔會卡）
    const d0 = diveSave();
    const lines = rudLines();
    // 🧹 v4：舊存檔買過嘅 Tank／Fins／Light 冇咗 → 退返 🍭（diveSave 搬家時加咗），Rud 講一次
    if (d0.gearRefund > 0 && d0.rudMet) {
      lines.unshift(`I made my shop simpler: now it's just Swim Suits and Nets! I gave you back ${d0.gearRefund.toLocaleString()} 🍭 for your old tanks, fins and lights. 🍭`);
      d0.gearRefund = 0;
      save();
    }
    talkStart(n, lines, () => {
      const d = diveSave();
      if (!d.rudMet) d.rudMet = true;
      else if (d.secretKey && !d.keyTalked) d.keyTalked = true;
      else if (!d.secretKey && d.dives >= DIVE_HINT_AFTER && !d.hintSeen) d.hintSeen = true;
      save();
      openShop();
    });
  }
  function openShop() {
    keys.clear();
    shop.open();
    if (controls.isLocked) controls.unlock();
  }
  // 🤿 跳落水：去碼頭尾 → 跳 → 撲通！→ 藍綠閃 → 水底
  function startDive(zone = 'shallows') {
    if (!S.active || S.anim || S.where !== 'village') return;
    shop.close(true);
    talkEnd();
    W.dive.warm();
    grabMouse();
    S.anim = { kind: 'dive', t: 0, hub: false, p0: view.position.clone(), q0: view.quaternion.clone(), zone: typeof zone === 'string' ? zone : 'shallows' };
    keys.clear();
  }
  function surface(reason) {
    if (S.anim || S.where !== 'dive') return;
    S.anim = { kind: 'surface', t: 0, hub: false, reason };
    play(reason === 'air' ? 'kdAirLow' : 'kdBlub');
  }
  function finishSurface(reason) {
    const sum = W.dive.summary;
    W.dive.stop();
    S.where = 'village';
    W.sky.visible = true;
    fps.place(PIER_BACK.x, 0.45, PIER_BACK.z);
    face(PIER_BACK.rotY);
    W.fx.burst(DIVE_HOLE.x, 0.2, DIVE_HOLE.z, { n: 50, color: [1.4, 2.2, 2.6], speed: 4, up: 6, life: 1.1 });
    play('kdSplash');
    const caught = sum.pets.length ? `🎣 ${sum.pets.join('')}` : 'no pets this time';
    banner(reason === 'air' ? '🫧 OUT OF AIR!' : '🌊 DIVE OVER!', `${reason === 'air' ? 'Rud pulled you up! • ' : ''}${caught} • 🍭 +${sum.canes} • ${Math.round(sum.depth)} m deep${sum.key ? ' • 🗝️ KEY!' : ''}`, { color: reason === 'air' ? '#ffb3c0' : '#b3f5ff', glow: 'rgba(60,200,255,.85)', time: 3.6 });
    if (sum.pets.length) later(3.8, () => toast('⚙️ New pets go in a Happy Machine back at the Hub first!', 4));
    const d = diveSave();
    if (!d.secretKey && d.dives === DIVE_HINT_AFTER && !d.hintSeen) later(4.5, () => toast('🤿 Rud waves at you... he wants to tell you a secret! 🤫', 4));
  }

  // ---------- 💥 Gunner（第 3a 階段）----------
  function gunnerLines() {
    const d = huntSave();
    const tips = [
      '📡 Pull out your detector and walk where the % goes UP. At 100%, DIG! 🪏',
      'Smack EVERYTHING in a bunker. Crates, barrels, presents, computers... Cores and Chips inside! ⚡💾',
      'Bosses show a RED circle before a big attack. Jump or run out of it! 💥',
      'Every 30 minutes Krampus and Dr Toxin dig 20 NEW bunkers. Keep hunting!',
      'After the boss, grab the 💳 keycard and follow the arrow to the secret panel. Smash it, then RUN!',
    ];
    return [
      d.bounty ? `🎯 ${d.bounty} Bounty Point${d.bounty === 1 ? '' : 's'}! You're a real bunker buster, Ranger!` : 'Ready to bust some bunkers, Ranger? 💥',
      tips[(d.bossesBeaten + d.rides) % tips.length],
      '🛒 Want to see my SHOP? Spend your ⚡ Cores, 💾 Chips and 🎯 Bounty Points!',
    ];
  }
  function talkGunner(n) {
    const d = huntSave();
    if (!d.gunnerMet) {
      talkEnd();
      keys.clear();
      document.body.classList.add('kdh-cine-on');
      W.hunt.cutscene(() => {
        document.body.classList.remove('kdh-cine-on');
        d.gunnerMet = true;
        d.detector = true;
        d.shovel = true;
        save();
        play('kdhItem');
        banner('📡 SIGNAL DETECTOR!', '+ 🪏 SHOVEL • Ride the 🚂 Holly Train to the Bunker Grounds!', { color: '#ffe08a', glow: 'rgba(255,190,60,.9)', time: 3.6 });
        later(3.8, () => { if (S.where === 'village') toast('🚂 The Holly Train station is at the south-east end of the village. Press E on the platform!', 5); });
      });
      return;
    }
    // 🛒 Part 3b：講完嘢開 Gunner's Shop（dim.openGunnerShop 可以換做其他面板）
    talkStart(n, gunnerLines(), () => {
      if (typeof S.openGunnerShop === 'function') {
        keys.clear();
        if (controls.isLocked) controls.unlock();
        S.openGunnerShop();
      }
    });
  }

  // ---------- ⬅ 出 ----------
  // dest：null = 返 Hub；'frostway' = ❄️ Frostway Portal → 主 scene 嘅 4 個聖誕生態區（Issue #41 v2）
  function leave(dest = null) {
    if (!S.active || S.anim) return;
    if (S.where === 'dive') return surface('button');
    if (W.hunt.cine || W.sf.cine) return;
    const pp = dest === 'frostway' ? W.village.frostPortal : W.village.portal;
    const inLab = S.where === 'lab';
    const here = HUNT_PLACES.has(S.where) || S.where === 'wild' || S.where === 'vault'; // 💥 火車／森林／Bunker／🌲 Wilderness：喺你前面開個漩渦
    view.getWorldDirection(_v);
    S.anim = {
      kind: 'out', t: 0, hub: false,
      p0: view.position.clone(), q0: view.quaternion.clone(),
      c: inLab ? new THREE.Vector3(fps.pos.x, 2, fps.pos.z - 4) : here ? view.position.clone().addScaledVector(_v, 4) : new THREE.Vector3(pp.x, dest === 'frostway' ? 3.6 : 2.85, pp.z),
      dest,
    };
    talkEnd();
    play('kdPortalOut');
  }
  function finishLeave(dest = null) {
    if (S.where === 'dive') W.dive.stop();
    W?.hunt.stop(); // 💥 收埋森林／拆 Bunker、還原燈
    W?.wild.stop(); // 🌲 收埋 Wilderness（打緊 Boss = 退返礦石）
    gShop.close(true);
    W?.sf.close(true); // 🧬 Fusion 面板
    view.far = DIM_FAR;
    view.updateProjectionMatrix();
    fadeO = 0;
    document.body.classList.remove('kdh-cine-on');
    if (W) W.sky.visible = true;
    shop.close(true);
    S.active = false;
    S.where = 'off';
    S.renderScene = scene;
    hud.hidden = true;
    document.body.classList.remove('in-bunker', 'in-dim');
    W?.chasers.hide();
    controls.sensMul = 1;
    keys.clear();
    talkEnd();
    save();
    ctx.goHome?.(dest);
  }

  // ---------- 每格 ----------
  const _v = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _m = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);
  const fogIn = new THREE.Color(0x0a1724);
  const fogOut = new THREE.Color(0x4b2150);
  const hemiSkyIn = new THREE.Color(0x9cc8ff);
  const hemiSkyOut = new THREE.Color(0xd7b8ff);
  const hemiGrIn = new THREE.Color(0x1b2433);
  const hemiGrOut = new THREE.Color(0x3a2a4a);
  const sunIn = new THREE.Color(0xbfd8ff);
  const sunOut = new THREE.Color(0xffb3c8);
  let lastStep = 0;

  function updateAnim(dt, time) {
    const a = S.anim;
    a.t += dt;
    if (a.kind === 'in') {
      // 0–0.75：轉身望住漩渦 + 拉埋去；0.75–1.45：衝入去、轉、闊角；1.45：轉場；1.45–2.3：閃光散
      if (a.t < 1.45) {
        const k1 = smooth(0, 0.75, a.t);
        const k2 = smooth(0.75, 1.45, a.t);
        const stop = a.c.clone().addScaledVector(a.f, 2.6);
        view.position.lerpVectors(a.p0, stop, k1 * k1);
        view.position.lerp(a.c.clone().addScaledVector(a.f, -2), k2);
        _m.lookAt(view.position, a.c.clone().addScaledVector(a.f, -6), UP);
        _q.setFromRotationMatrix(_m);
        view.quaternion.copy(a.q0).slerp(_q, smooth(0, 0.6, a.t));
        view.rotateZ(k2 * k2 * PI * 2.2);
        view.fov = a.fov0 + (110 - a.fov0) * k2 * k2;
        view.updateProjectionMatrix();
        view.updateMatrixWorld(); // 畫 Hub scene 嗰陣 view 唔喺嗰個 scene 入面 → renderer 唔會幫佢更新
        setWarp(Math.min(1, smooth(0.45, 1.4, a.t) * 1.05));
        ctx.onWarp?.(a.t);
      } else {
        if (a.hub) {
          a.hub = false;
          switchIn(a.forceLab, a.spot);
          R.roll = 1.4;
          view.fov = 125;
        }
        setWarp(1 - smooth(1.45, 2.4, a.t));
        if (a.t > 2.4) {
          setWarp(0);
          S.anim = null;
        }
      }
    } else if (a.kind === 'out') {
      if (a.t < 1.1) {
        const k = smooth(0, 1.1, a.t);
        view.position.lerpVectors(a.p0, a.c, k * k);
        view.quaternion.copy(a.q0);
        view.rotateZ(-k * k * PI * 2);
        view.fov = FOV + 60 * k * k;
        view.updateProjectionMatrix();
        setWarp(smooth(0.3, 1.05, a.t));
      } else {
        if (S.active) {
          finishLeave(a.dest);
          if (!a.dest) ctx.announce?.("😈 Back from Krampus' Dimension!", { bunker: true });
        }
        setWarp(1 - smooth(1.1, 1.9, a.t));
        if (a.t > 1.9) {
          setWarp(0);
          S.anim = null;
        }
      }
    } else if (a.kind === 'dive') {
      // 🤿 0–0.55：飛去碼頭尾；0.55–1.15：跳高 + 向前拋落個洞；1.15：撲通！→ 1.3 轉去水底；1.3–2.0：水紋散
      const top = new THREE.Vector3(DIVE_HOLE.x + 4.6, 2.1, DIVE_HOLE.z);
      const hole = new THREE.Vector3(DIVE_HOLE.x, -1.2, DIVE_HOLE.z);
      if (!a.switched) {
        if (a.t < 0.55) {
          const k = smooth(0, 0.55, a.t);
          view.position.lerpVectors(a.p0, top, k);
          _m.lookAt(view.position, hole, UP);
          _q.setFromRotationMatrix(_m);
          view.quaternion.copy(a.q0).slerp(_q, k);
        } else {
          const k = smooth(0.55, 1.2, a.t);
          view.position.lerpVectors(top, hole, k);
          view.position.y += Math.sin(k * PI) * 2.2;
          _v.copy(hole).setY(-6);
          _m.lookAt(view.position, _v, UP);
          _q.setFromRotationMatrix(_m);
          view.quaternion.slerp(_q, Math.min(1, dt * 6));
          view.fov = FOV + 18 * k;
          view.updateProjectionMatrix();
        }
        if (a.t >= 1.08 && !a.splash) {
          a.splash = true;
          play('kdSplash');
          W.fx.burst(DIVE_HOLE.x, 0.1, DIVE_HOLE.z, { n: 70, color: [1.4, 2.2, 2.6], speed: 5, up: 7, life: 1.2 });
        }
        waterO = smooth(1.0, 1.3, a.t);
        if (a.t >= 1.3) {
          a.switched = true;
          S.where = 'dive';
          W.sky.visible = false;
          W.snow.points.visible = false;
          W.dive.start(a.zone);
          mainCamera.rotation.set(-0.3, 0, 0, 'YXZ'); // 望住前面（-z）少少向下（第三身鏡頭跟呢個方向）
          view.fov = FOV + 10;
          banner('🌊 UNDER THE ICE!', diveSave().firstFisch ? 'Find rare pets! Watch your air 🫧' : 'Find your first pet: a FISCH! 🐟', { color: '#b3f5ff', glow: 'rgba(60,200,255,.9)', time: 2.6 });
        }
      } else {
        waterO = 1 - smooth(1.3, 2.0, a.t);
        if (a.t > 2.0) {
          waterO = 0;
          S.anim = null;
        }
      }
    } else if (a.kind === 'surface') {
      // ⬆ 0–0.55：水紋蓋晒 → 返碼頭 → 0.55–1.25：散
      if (a.t < 0.55) waterO = smooth(0, 0.55, a.t);
      else {
        if (!a.done) {
          a.done = true;
          finishSurface(a.reason);
        }
        waterO = 1 - smooth(0.55, 1.25, a.t);
        if (a.t > 1.25) {
          waterO = 0;
          S.anim = null;
        }
      }
    } else if (a.kind === 'fade') {
      // ⬛ 轉場（💥 第 3a 階段）
      fadeO = a.t < 0.4 ? smooth(0, 0.4, a.t) : 1 - smooth(0.5, 0.95, a.t);
      if (a.t >= 0.4 && !a.done) {
        a.done = true;
        a.fn?.();
      }
      if (a.t > 0.95) {
        fadeO = 0;
        S.anim = null;
      }
    } else if (a.kind === 'vault') {
      // 🗝️ 0–0.4：轉頭望住地窖門；0.25–1.2：兩扇門打開 + 霜爆；1.3–1.8：變黑 → 秘密房；1.9–2.4：變返
      if (a.t < 0.6) {
        const k = smooth(0, 0.5, a.t);
        let dy = a.yaw1 - a.yaw0;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        mainCamera.rotation.set(a.pitch0 + (-0.38 - a.pitch0) * k, a.yaw0 + dy * k, 0, 'YXZ');
      }
      W.vault.setDoor(smooth(0.3, 1.25, a.t));
      if (a.t > 0.35 && !a.burst) {
        a.burst = true;
        play('fusionWhoosh');
        const cx = SECRET_DOOR.x + SECRET_DOOR.len * 0.5;
        W.fx.burst(cx, 0.9, SECRET_DOOR.z, { n: 60, color: [1.4, 2.2, 2.6], speed: 4.5, up: 5, life: 1.2 });
        W.fx.burst(cx, 0.9, SECRET_DOOR.z, { n: 24, color: [2.6, 2.0, 0.5], speed: 2.5, up: 6, life: 1.4 });
        R.shake = Math.max(R.shake, 0.5);
      }
      fadeO = a.t < 1.3 ? 0 : a.t < 1.8 ? smooth(1.3, 1.8, a.t) : 1 - smooth(1.9, 2.4, a.t);
      if (a.t >= 1.8 && !a.done) {
        a.done = true;
        enterVaultNow();
      }
      if (a.t > 2.4) {
        fadeO = 0;
        S.anim = null;
      }
    } else if (a.kind === 'flash') {
      // 村 → 再跑一次 Lab（短閃光）
      setWarp(a.t < 0.5 ? smooth(0, 0.5, a.t) : 1 - smooth(0.5, 1.2, a.t));
      if (a.t >= 0.5 && !a.done) {
        a.done = true;
        startLab();
        R.roll = 0.8;
      }
      if (a.t > 1.2) {
        setWarp(0);
        S.anim = null;
      }
    }
  }

  function update(dt, time, { paused } = {}) {
    if (S.manual && !S.stepping) return; // 🧪 測試：game.dim.manual = true → 淨係 game.dim.step() 先郁（可以重複嘅自動試玩）
    dt = Math.min(Math.max(0, dt), 0.05);
    if (S.anim && !(paused && S.anim.kind !== 'in' && S.anim.kind !== 'out')) updateAnim(dt, time);
    if (!S.active) {
      placeOverlays(S.anim?.hub ? view : ctx.hubView?.() || mainCamera, true, time);
      return;
    }
    const L = W;
    // 🧬 Fusion 面板／動畫：放開滑鼠會彈 Hub 嘅「Play」開始畫面（= 暫停 → 動畫停咗）→ 收埋佢
    if (L.sf.isOpen || L.sf.cine) {
      const st = document.getElementById('start');
      if (st && !st.hidden) st.hidden = true;
    }
    const animOwnsCam = (S.anim && ((S.anim.kind === 'out' && S.anim.t < 1.1) || (S.anim.kind === 'dive' && !S.anim.switched))) || !!L.sf.cine; // 🧬 Fusion 動畫擁有鏡頭
    const frozen = paused;
    // ⏲️ 遲啲做嘅嘢
    if (!frozen) {
      for (let i = timers.length - 1; i >= 0; i--) {
        if ((timers[i].t -= dt) <= 0) {
          const fn = timers[i].fn;
          timers.splice(i, 1);
          fn();
        }
      }
    }

    // 🛒 Village Trade：開檔／收檔、倒數、商隊、你嘅 Golem 跟住你（村）
    trade.update(frozen ? 0 : dt, time, { where: S.where, pos: fps.pos, feetY: fps.pos.y, yaw: yaw(), cam: view.position });
    // 🤿 水底：自己一套（dive/dive.js）
    if (S.where === 'dive') return diveFrame(dt, time, frozen);
    // 💥 第 3a 階段：Gunner 短片 / 火車 / 森林 / Bunker（bunkerHunt/hunt.js）
    if (L.hunt.cine) return cineFrame(dt, time, frozen);
    if (S.where === 'wild') return wildFrame(dt, time, frozen); // 🌲 第 4 階段
    if (HUNT_PLACES.has(S.where)) return huntFrame(dt, time, frozen);

    // ---- 輸入 ----
    const lock = frozen || R.frozenT > 0 || R.fallT > 0 || !!S.anim || shop.isOpen || gShop.isOpen || trade.isOpen || L.sf.isOpen || !!L.sf.cine;
    const y = yaw();
    const input = {
      fwd: lock ? 0 : (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
      side: lock ? 0 : (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || (ctx.isMobile?.() && Math.hypot(touchInput.x, touchInput.y) > 0.85),
      jumpPressed: !lock && (pressed.has('Space') || (touchInput.jump && !S.jumpWas)),
      crouch: !lock && (keys.has('KeyC') || keys.has('ControlLeft')),
      yaw: y,
    };
    S.jumpWas = touchInput.jump;
    if (!lock && Math.hypot(touchInput.x, touchInput.y) > 0.1) {
      input.fwd = touchInput.y;
      input.side = touchInput.x;
    }

    // ---- 郁 ----
    if (!frozen) {
      if (R.fallT > 0) {
        // 🕳️ 跌落坑
        R.fallV += 22 * dt;
        fps.pos.y -= R.fallV * dt;
        R.fallT -= dt;
        if (R.fallT <= 0) {
          R.frozenT = 0.5;
          R.frostK = 1;
        }
      } else if (R.frozenT <= 0) {
        const ev = fps.update(dt, input, boxesNear, { speedMul: 1 });
        for (const e of ev) {
          if (e === 'step' && time - lastStep > 0.18) {
            lastStep = time;
            play('kdStep');
          } else if (e === 'jump') play('kdJump');
        }
        // ➡️ 傳送帶
        if (S.where === 'lab' && fps.onGround) {
          const push = L.lab.conveyorAt(fps.pos.x, fps.pos.z);
          if (push) fps.pos.z += push * dt;
        }
        // 🕳️ 坑：腳踩落去（冇跳）
        if (S.where === 'lab' && L.lab.pitAt(fps.pos.x, fps.pos.z) && fps.pos.y < 0.05 && !S.god) {
          R.fallT = 0.55;
          R.fallV = 2;
          R.hits++;
          R.reason = 'fell';
          play('kdFrozen');
          banner('🥶 FROZEN!', REASON.fell, { color: '#bff4ff', glow: 'rgba(80,200,255,.9)', time: 1.6, shake: true });
        }
      } else {
        R.frozenT -= dt;
        R.frostK = 1;
        if (R.frozenT <= 0) respawn();
      }
      R.invuln = Math.max(0, R.invuln - dt);
    }

    // ---- Lab：障礙物、冰怪、檢查點、出口 ----
    const p = { x: fps.pos.x, y: fps.pos.y, z: fps.pos.z, vx: fps.vel.x, vz: fps.vel.z };
    const res = L.lab.update(frozen ? 0 : dt, time, p);
    if (S.where === 'lab' && !frozen) {
      if (res.hit && R.invuln <= 0) hit(res.hit);
      for (const ev of res.events) {
        if (ev === 'swing') { if (R.whooshCd <= 0) { play('kdWhoosh'); R.whooshCd = 0.4; } }
        else if (ev === 'door') play('kdDoor');
        else if (ev === 'laser') play('kdLaserOn');
        else if (ev === 'steam') play('kdSteam');
        else if (ev === 'icicle') play('kdIcicle');
      }
      R.whooshCd -= dt;
      if (L.lab.nearMiss > 0.55 && R.frozenT <= 0) R.shake = Math.max(R.shake, L.lab.nearMiss * 0.35);
      const caught = L.chasers.update(dt, time, p, play);
      if (caught && R.invuln <= 0 && R.frozenT <= 0 && R.fallT <= 0) hit('caught');
      // 🚩 檢查點
      for (let i = R.cp + 1; i < CHECKPOINTS.length; i++) {
        if (fps.pos.z < CHECKPOINTS[i] && R.frozenT <= 0 && R.fallT <= 0) {
          R.cp = i;
          if (L.lab.flags[i].reach()) {
            play('kdCheckpoint');
            banner('🚩 CHECKPOINT!', `${SECTIONS[i]?.name || ''} • ${CHECKPOINTS.length - 1 - i ? `${CHECKPOINTS.length - 1 - i} more to go` : 'last one!'}`, { color: '#9dffb9', glow: 'rgba(60,255,140,.8)', time: 1.6 });
          }
        }
      }
      // 🚪 出口
      if (!R.exitOpened && fps.pos.z < ZX + 18) {
        R.exitOpened = true;
        L.lab.exit.set(true);
        play('kdExit');
        banner('🚪 THE EXIT IS OPENING!', 'Keep running!', { color: '#b9ffcf', glow: 'rgba(80,255,150,.8)', time: 2 });
      }
      if (!R.outside && fps.pos.z < ZX - 1.6) {
        R.outside = true;
        R.dayT = 0.7;
        toast('☀️ Daylight! Run to the village gate!', 3);
      }
      if (fps.pos.z < VILLAGE.gateZ - 0.8) finishLab();
      // ❤️ 冰怪好近：紅邊 + 心跳
      const dn = L.chasers.nearest;
      const danger = dn < 9 ? 1 - dn / 9 : 0;
      H.vig.style.opacity = String(danger * 0.9);
      R.beatCd -= dt;
      if (danger > 0.25 && R.beatCd <= 0) {
        play('kdBeat');
        R.beatCd = 0.9 - danger * 0.4;
      }
      R.roarCd -= dt;
      if (dn < 14 && R.roarCd <= 0) {
        play('kdRoar');
        R.roarCd = 4 + Math.random() * 3;
      }
    } else {
      H.vig.style.opacity = '0';
      if (L.chasers.active && !frozen) L.chasers.update(dt, time, p, play); // 停喺結界、縮細消失
    }

    // ---- 🏘️ 村 ----
    if (S.where === 'village' && !frozen && !S.anim) {
      const [lx, lz] = L.village.portalLocal(fps.pos.x, fps.pos.z);
      const [fx, fz] = L.village.frostLocal(fps.pos.x, fps.pos.z);
      // 🐛 兩道門都要「上咗膛」：到咗村之後要行開過（離兩道門 4.5 米以上）先會觸發
      if (Math.hypot(lx, lz) > 4.5 && Math.hypot(fx, fz) > 4.5) R.doorsArmed = true;
      if (R.doorsArmed && Math.abs(lx) < 1.7 && Math.abs(lz) < 0.85) { R.doorsArmed = false; leave(); }
      else if (R.doorsArmed && Math.abs(fx) < 2.2 && Math.abs(fz) < 0.9) { R.doorsArmed = false; goFrostway(); } // ❄️ Issue #41 v2
      // 🌲 行入 Wilderness 閘 = 入去（第 4 階段）
      else if (Math.abs(fps.pos.x - WILDERNESS.x) < 3.4 && fps.pos.z < WILDERNESS.z + 1.1) L.wild.enter();
    }
    L.village.update(frozen ? 0 : dt, time, fps.pos, view.position);
    // 🗝️ 地窖門 + 秘密房
    const inVault = S.where === 'vault';
    if (inVault && (ownedT -= dt) <= 0) {
      ownedT = 0.5;
      ownedCache = L.sf.owned();
    }
    L.vault.update(frozen ? 0 : dt, time, { pos: fps.pos, cam: view.position, hasKey: !!diveSave().secretKey, owned: ownedCache, inVault });
    if (L.sf.cine && !frozen) L.sf.cineUpdate(dt, time, pressed);
    if (talk) {
      const n = talk.who;
      if (Math.hypot(fps.pos.x - n.x, fps.pos.z - n.z) > 7.5) talkEnd();
      else {
        const line = talk.lines[talk.i] || '';
        const before = Math.floor(talk.typed);
        talk.typed += dt * 48;
        H.bubble.querySelector('.txt').textContent = line.slice(0, Math.floor(talk.typed));
        if (Math.floor(talk.typed) > before && Math.floor(talk.typed) % 4 === 0 && talk.typed < line.length) play('kdTalk');
      }
    }

    // ---- 互動（E）----
    const it = frozen || S.anim ? null : interaction();
    const needClick = !it && !frozen && !shop.isOpen && !gShop.isOpen && !trade.isOpen && !L.sf.isOpen && !L.sf.cine && !controls.isLocked && !controls.virtual && !controls.dragLook && !ctx.isMobile?.();
    H.prompt.hidden = !it && !needClick;
    if (it) H.prompt.innerHTML = it.prompt;
    else if (needClick) H.prompt.innerHTML = '🖱️ Click to look around';
    if (pressed.has('KeyE') && it?.action) it.action();
    H.use.hidden = !ctx.isMobile?.() || !it;
    H.home.hidden = !(ctx.isMobile?.() || !controls.isLocked);
    setHome('⬅ Back to Hub');

    // ---- 鏡頭 ----
    const cv = L.sf.cine;
    if (cv) {
      view.position.copy(cv.p);
      view.lookAt(cv.l);
      view.fov += (cv.fov - view.fov) * Math.min(1, dt * 4);
      view.updateProjectionMatrix();
    }
    if (!animOwnsCam) {
      view.position.set(fps.pos.x, fps.pos.y + fps.eyeY, fps.pos.z);
      view.quaternion.copy(mainCamera.quaternion);
      const hs = Math.hypot(fps.vel.x, fps.vel.z);
      if (fps.onGround && hs > 0.5) {
        view.position.y += Math.sin(fps.bob * 2) * 0.04 * Math.min(1, hs / 6);
        view.position.x += Math.cos(fps.bob) * 0.025 * Math.min(1, hs / 6) * Math.cos(y);
      }
      if (R.roll > 0.001) {
        view.rotateZ(R.roll);
        R.roll *= Math.max(0, 1 - dt * 3.2);
      }
      if (R.shake > 0) {
        view.position.x += (Math.random() - 0.5) * R.shake * 0.3;
        view.position.y += (Math.random() - 0.5) * R.shake * 0.3;
        R.shake = Math.max(0, R.shake - dt * 2.4);
      }
      const fovT = FOV * (fps.sprinting ? 1.1 : 1);
      view.fov += (fovT - view.fov) * Math.min(1, dt * (view.fov > 100 ? 3 : 10));
      view.updateProjectionMatrix();
    }

    // ---- 霧 / 燈：入面冷藍、出面紅紫 ----
    const out = smooth(ZX + 2, ZX - 14, fps.pos.z);
    scene.fog.color.copy(fogIn).lerp(fogOut, out);
    scene.fog.near = 6 + 30 * out;
    scene.fog.far = 75 + (ctx.isMobile?.() ? 140 : 190) * out;
    L.hemi.color.copy(hemiSkyIn).lerp(hemiSkyOut, out);
    L.hemi.groundColor.copy(hemiGrIn).lerp(hemiGrOut, out);
    L.hemi.intensity = 1.0 + 0.1 * out;
    L.sun.color.copy(sunIn).lerp(sunOut, out);
    L.sun.intensity = 0.55 + 0.4 * out;
    L.playerLight.intensity = 7 * (1 - out); // ⚡ 唔好轉 visible：燈數一變，所有物料都要重新編譯 shader
    L.playerLight.position.set(fps.pos.x, fps.pos.y + 4.5, fps.pos.z - 2);
    const vil = fps.pos.z < ZX - 20 ? 1 : 0;
    L.fountainLight.intensity = 10 * vil;
    L.portalLight.intensity = 8 * vil;
    L.sky.material.uniforms.uTime.value = time;
    L.sky.position.copy(view.position);
    L.snow.points.visible = out > 0.02; // Lab 入面唔落雪（貼住鏡頭嘅雪點會變白色一大嚿）
    L.snow.points.material.opacity = 0.9 * out;
    L.snow.update(time, view.position.x, fps.pos.y, view.position.z);
    L.fx.update(frozen ? 0 : dt);
    // 🗝️ 秘密房：冇雪、冇天空、借兩盞燈（極光青 + 祭壇金）、霧近啲
    if (inVault) {
      vaultLit = true;
      L.snow.points.visible = false;
      L.sky.visible = false;
      scene.fog.color.set(0x07131f);
      scene.fog.near = 24;
      scene.fog.far = 70;
      L.hemi.color.copy(hemiSkyIn);
      L.hemi.groundColor.copy(hemiGrIn);
      L.hemi.intensity = 1.05;
      L.sun.intensity = 0.3;
      L.fountainLight.position.set(VX, 6.6, VZ);
      L.fountainLight.color.setHSL(0.46 + 0.06 * Math.sin(time * 0.4), 0.85, 0.6);
      L.fountainLight.distance = 30;
      L.fountainLight.intensity = 30;
      L.portalLight.position.set(VX, 3.6, VZ);
      L.portalLight.color.set(0xffc860);
      L.portalLight.distance = 13;
      L.portalLight.intensity = 9 + 3 * Math.sin(time * 2);
    } else if (vaultLit) restoreVaultLights();

    // ---- HUD ----
    const inLab = S.where === 'lab';
    H.top.hidden = !inLab;
    if (inLab) {
      const span = CHECKPOINTS[0] - ZX;
      const f = THREE.MathUtils.clamp((CHECKPOINTS[0] - fps.pos.z) / span, 0, 1);
      H.fill.style.width = `${f * 100}%`;
      H.me.style.left = `${f * 100}%`;
      let front = -Infinity;
      for (const m of L.chasers.list) if (m.obj.visible) front = Math.max(front, -m.z);
      H.mon.hidden = front === -Infinity;
      if (front !== -Infinity) H.mon.style.left = `${THREE.MathUtils.clamp((CHECKPOINTS[0] + front) / span, 0, 1) * 100}%`;
      H.cps.forEach((el) => el.classList.toggle('on', +el.dataset.i <= R.cp));
      const secs = (performance.now() - R.startT) / 1000;
      const left = Math.max(0, Math.round(fps.pos.z - ZX));
      H.sub.innerHTML = `<span>🚪 ${R.outside ? 'Run to the gate!' : `${left} m to the exit`}</span><span>⏱️ ${secs.toFixed(0)}s</span><span>🥶 ${R.hits}</span>`;
    }
    const sec = SECTIONS.find((s) => fps.pos.z <= s.z0 && fps.pos.z > s.z1);
    H.place.textContent = inLab ? (R.outside ? '🌨️ Outside the Frozen Lab' : `❄️ Frozen Lab • ${sec?.name || ''}`) : inVault ? "🧬 Secret Fusion Vault • Gunner's house" : "🏘️ Snowy Village • Krampus' Dimension";
    // 凍住：霜邊；日光：白閃
    R.frostK = Math.max(0, R.frostK - dt * 1.6);
    H.frost.style.opacity = String(R.frozenT > 0 || R.fallT > 0 ? 1 : R.frostK);
    R.dayT = Math.max(0, R.dayT - dt * 1.2);
    dayMat.uniforms.uO.value = R.dayT * 0.6;
    dayMesh.visible = R.dayT > 0.003;
    // 泡泡跟住 NPC 個頭
    if (talk) {
      const n = talk.who;
      _v.set(n.x, (n.headY || 2.6) + 1.0, n.z).project(view);
      const vis = _v.z < 1;
      H.bubble.style.visibility = vis ? 'visible' : 'hidden';
      H.bubble.style.left = `${THREE.MathUtils.clamp((_v.x * 0.5 + 0.5) * window.innerWidth, 190, window.innerWidth - 190)}px`;
      H.bubble.style.top = `${THREE.MathUtils.clamp((-_v.y * 0.5 + 0.5) * window.innerHeight, 150, window.innerHeight - 60)}px`;
    }
    controls.sensMul = 1;
    pressed.clear();
    placeOverlays(view, false, time);
  }

  // ---------- 🤿 水底每格 ----------
  let homeLabel = '';
  const setHome = (t) => {
    if (homeLabel !== t) H.home.textContent = homeLabel = t;
  };
  const NO_KEYS = new Set();
  function diveFrame(dt, time, frozen) {
    const L = W;
    const lock = frozen || !!(S.anim && S.anim.kind === 'surface');
    const stick = Math.hypot(touchInput.x, touchInput.y) > 0.1;
    const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
    const input = {
      fwd: lock ? 0 : stick ? touchInput.y : k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'),
      side: lock ? 0 : stick ? touchInput.x : k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'),
      up: !lock && (keys.has('Space') || touchInput.jump),
      down: !lock && (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('ControlLeft') || keys.has('KeyC')),
      lock,
      surface: !lock && (surfaceReq || pressed.has('KeyR')),
    };
    surfaceReq = false;
    if (!frozen) {
      const res = L.dive.update(dt, time, input, lock ? NO_KEYS : pressed);
      if (res && !S.anim) surface(res);
    }
    // 🎥 3D 第三身：鏡頭喺潛水員後面，方向跟滑鼠（mainCamera）
    L.dive.camera(view, dt);
    controls.sensMul = L.dive.locked ? 0.35 : 1; // 捉緊：鏡頭慢啲（唔好俾隻寵物走出畫面）
    // HUD
    const pr = S.anim ? null : L.dive.prompt;
    const needClick = !pr && !frozen && !controls.isLocked && !controls.virtual && !controls.dragLook && !ctx.isMobile?.();
    H.prompt.hidden = !pr && !needClick;
    if (pr) H.prompt.innerHTML = pr;
    else if (needClick) H.prompt.innerHTML = '🖱️ Click to look around';
    H.use.hidden = !ctx.isMobile?.() || !pr || L.dive.locked;
    H.home.hidden = !(ctx.isMobile?.() || !controls.isLocked);
    setHome('⬆ Surface');
    H.top.hidden = true;
    H.vig.style.opacity = '0';
    R.frostK = 0;
    H.frost.style.opacity = '0';
    dayMesh.visible = false;
    const z = L.dive.zone;
    H.place.textContent = `🌊 ${z.emoji} ${z.name}`;
    L.sky.position.copy(view.position);
    L.snow.points.visible = false;
    pressed.clear();
    placeOverlays(view, false, time);
  }

  // ---------- 💥 第 3a 階段每格 ----------
  function cineFrame(dt, time, frozen) {
    const L = W;
    L.village.update(frozen ? 0 : dt, time, null, view.position);
    if (!frozen) L.hunt.cineUpdate(dt, time, pressed);
    for (const el of [H.prompt, H.use, H.home, H.top]) el.hidden = true;
    H.bubble.hidden = true;
    H.vig.style.opacity = '0';
    H.frost.style.opacity = '0';
    dayMesh.visible = false;
    L.sky.material.uniforms.uTime.value = time;
    L.sky.position.copy(view.position);
    L.snow.update(time, view.position.x, view.position.y - 2, view.position.z);
    L.fx.update(frozen ? 0 : dt);
    pressed.clear();
    placeOverlays(view, false, time);
  }
  function huntFrame(dt, time, frozen) {
    const L = W;
    S.pausedNow = frozen;
    const lock = frozen || !!S.anim;
    const out = S.anim?.kind === 'out' && S.anim.t < 1.1; // 出場動畫擁有鏡頭
    const input = {
      fwd: lock ? 0 : (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
      side: lock ? 0 : (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || (ctx.isMobile?.() && Math.hypot(touchInput.x, touchInput.y) > 0.85),
      jumpPressed: !lock && (pressed.has('Space') || (touchInput.jump && !S.jumpWas)),
      crouch: !lock && (keys.has('KeyC') || keys.has('ControlLeft')),
      yaw: yaw(),
    };
    S.jumpWas = touchInput.jump;
    if (!lock && Math.hypot(touchInput.x, touchInput.y) > 0.1) {
      input.fwd = touchInput.y;
      input.side = touchInput.x;
    }
    if (!frozen && !out) L.hunt.update(dt, time, input, lock ? NO_KEYS : pressed, keys);
    const it = frozen || S.anim ? null : L.hunt.prompt;
    const needClick = !it && !frozen && !controls.isLocked && !controls.virtual && !controls.dragLook && !ctx.isMobile?.() && S.where !== 'train';
    H.prompt.hidden = !it && !needClick;
    if (it) H.prompt.innerHTML = it.html;
    else if (needClick) H.prompt.innerHTML = '🖱️ Click to look around';
    if (pressed.has('KeyE') && it?.action && !lock) it.action();
    H.use.hidden = !ctx.isMobile?.() || !it?.action || !!it.dig;
    H.home.hidden = !(ctx.isMobile?.() || !controls.isLocked);
    setHome('⬅ Back to Hub');
    H.top.hidden = true;
    H.bubble.hidden = true;
    H.vig.style.opacity = '0';
    H.frost.style.opacity = '0';
    dayMesh.visible = false;
    L.fx.update(frozen ? 0 : dt);
    controls.sensMul = 1;
    pressed.clear();
    placeOverlays(view, false, time);
  }
  // ---------- 🌲 第 4 階段每格（The Wilderness）----------
  function wildFrame(dt, time, frozen) {
    const L = W;
    S.pausedNow = frozen;
    const lock = frozen || !!S.anim;
    const out = S.anim?.kind === 'out' && S.anim.t < 1.1;
    const input = {
      fwd: lock ? 0 : (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
      side: lock ? 0 : (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || (ctx.isMobile?.() && Math.hypot(touchInput.x, touchInput.y) > 0.85),
      jumpPressed: !lock && (pressed.has('Space') || (touchInput.jump && !S.jumpWas)),
      crouch: !lock && (keys.has('KeyC') || keys.has('ControlLeft')),
      yaw: yaw(),
    };
    S.jumpWas = touchInput.jump;
    if (!lock && Math.hypot(touchInput.x, touchInput.y) > 0.1) {
      input.fwd = touchInput.y;
      input.side = touchInput.x;
    }
    // 💬 傾緊偈：E = 下一句（唔好揮武器）
    const tp = talk ? new Set([...pressed].filter((k) => k !== 'KeyE' && k !== 'Swing')) : pressed;
    if (!frozen && !out) L.wild.update(dt, time, input, lock ? NO_KEYS : tp, keys);
    const it = frozen || S.anim || L.wild.cine ? null : talk ? { html: '<kbd>E</kbd> Next', action: talkNext } : L.wild.prompt;
    const needClick = !it && !frozen && !L.wild.cine && !controls.isLocked && !controls.virtual && !controls.dragLook && !ctx.isMobile?.();
    H.prompt.hidden = !it && !needClick;
    if (it) H.prompt.innerHTML = it.html;
    else if (needClick) H.prompt.innerHTML = '🖱️ Click to look around';
    if (pressed.has('KeyE') && it?.action && !lock) it.action();
    H.use.hidden = !ctx.isMobile?.() || !it?.action;
    H.home.hidden = !(ctx.isMobile?.() || !controls.isLocked) || L.wild.cine;
    setHome('⬅ Back to Hub');
    H.top.hidden = true;
    H.vig.style.opacity = '0';
    H.frost.style.opacity = '0';
    dayMesh.visible = false;
    // 💬 Mr Survivo 對話泡泡
    if (talk) {
      const n = talk.who;
      if (Math.hypot(fps.pos.x - n.x, fps.pos.z - n.z) > 7.5) talkEnd();
      else {
        const line = talk.lines[talk.i] || '';
        const before = Math.floor(talk.typed);
        talk.typed += dt * 48;
        H.bubble.querySelector('.txt').textContent = line.slice(0, Math.floor(talk.typed));
        if (Math.floor(talk.typed) > before && Math.floor(talk.typed) % 4 === 0 && talk.typed < line.length) play('kdTalk');
        _v.set(n.x, (n.headY || 2.6) + 1.0, n.z).project(view);
        H.bubble.style.visibility = _v.z < 1 ? 'visible' : 'hidden';
        H.bubble.style.left = `${THREE.MathUtils.clamp((_v.x * 0.5 + 0.5) * window.innerWidth, 190, window.innerWidth - 190)}px`;
        H.bubble.style.top = `${THREE.MathUtils.clamp((-_v.y * 0.5 + 0.5) * window.innerHeight, 150, window.innerHeight - 60)}px`;
      }
    }
    L.fx.update(frozen ? 0 : dt);
    controls.sensMul = 1;
    pressed.clear();
    placeOverlays(view, false, time);
  }
  // 🌲 控制面板 / 測試：未入 Dimension 就先入村，再去 Wilderness
  function prepWild(then) {
    const d = dimSave();
    d.labDone = true;
    save();
    const go = () => {
      if (S.where === 'dive') {
        W.dive.stop();
        W.sky.visible = true;
      }
      if (HUNT_PLACES.has(S.where)) W.hunt.stop();
      if (S.where === 'lab') W.chasers.hide();
      talkEnd();
      then();
    };
    if (!S.active) {
      enter();
      const wait = () => (S.active && !S.anim && S.where === 'village' ? go() : setTimeout(wait, 200));
      setTimeout(wait, 300);
      return;
    }
    go();
  }
  const wildAdmin = {
    go() { prepWild(() => (S.where === 'wild' ? null : W.wild.enter())); },
    goNow() { prepWild(() => W.wild.goNow()); },
    ore(n = 20) { const d = wildSave(); d.fireOre += n; save(); },
    gear() { const d = wildSave(); d.survivoMet = d.bat = d.shovel = true; save(); },
    hammer() { state.gears ??= []; if (!state.gears.some((g) => g.type === 'plasmaHammer')) state.gears.push({ type: 'plasmaHammer' }); save(); },
    summon(kind) {
      prepWild(() => {
        if (S.where !== 'wild') W.wild.goNow();
        setTimeout(() => W.wild.debug.summon(kind), 300);
      });
    },
    stats: () => ({ ...wildSave() }),
  };

  // 💥 控制面板 / 測試：未入 Dimension 就先入村，再去森林
  function prepHunt(then) {
    const d = dimSave();
    d.labDone = true;
    d.gunnerMet = d.detector = d.shovel = true;
    save();
    const go = () => {
      if (S.where === 'dive') {
        W.dive.stop();
        W.sky.visible = true;
      }
      if (S.where === 'lab') W.chasers.hide();
      if (S.where === 'wild') W.wild.stop(); // 🌲
      talkEnd();
      then();
    };
    if (!S.active) {
      enter();
      const wait = () => (S.active && !S.anim && S.where === 'village' ? go() : setTimeout(wait, 200));
      setTimeout(wait, 300);
      return;
    }
    go();
  }
  const huntAdmin = {
    gear() { const d = huntSave(); d.gunnerMet = d.detector = d.shovel = true; save(); },
    loot() { const d = huntSave(); d.cores += 500; d.chips += 500; save(); },
    bounty() { huntSave(); addBountyPoints(state, 10); save(); },
    go() { prepHunt(() => W.hunt.goGrounds()); },
    nearest() { prepHunt(() => W.hunt.nearest()); },
    reset() {
      if (W) W.hunt.resetNow();
      else {
        const d = huntSave();
        d.huntSalt++;
        d.raided = [];
        d.dug = [];
        save();
      }
    },
    stats: () => ({ ...huntSave() }),
  };

  // ---------- 測試 / 控制面板 ----------
  function goVillage() {
    dimSave().labDone = true;
    save();
    if (!S.active) return enter();
    toVillage(true);
  }
  // ❄️ 企喺村嘅 Frostway Portal 前面（控制面板 Teleport）
  function goFrostPortal() {
    dimSave().labDone = true;
    save();
    if (!S.active) return enter({ spot: 'frostway' });
    toVillage(true, 'frostway');
  }
  S.frostPortal = goFrostPortal;
  function goLab() {
    if (!S.active) return enter({ lab: true });
    startLab();
  }
  function reset() {
    state.krampusDim = null;
    dimSave();
    save();
  }
  // ❄️ Issue #41 v2：Frostway Portal → 出場動畫 → ctx.goHome('frostway')（main.js 傳送去主 scene 嘅 Frostway）
  let frostWarnT = 0;
  function goFrostway() {
    if (!S.active || S.anim || S.where !== 'village') return;
    if (ctx.frostwayOpen && !ctx.frostwayOpen()) {
      if (performance.now() > frostWarnT) toast('🔒 The Frostway is closed right now.', 2.5);
      frostWarnT = performance.now() + 3000;
      return;
    }
    W.village.frostPortal.mat.uniforms.uFlare && (W.village.frostPortal.mat.uniforms.uFlare.value = 1);
    leave('frostway');
  }
  // 唔使動畫即刻出返去（控制面板／出事）
  function leaveNow() {
    if (!S.active) return;
    S.anim = null;
    setWarp(0);
    finishLeave();
  }

  S.enter = enter;
  S.leave = leave;
  S.leaveNow = leaveNow;
  S.goFrostway = goFrostway;
  S.frostPortalSpot = FROSTWAY_PORTAL;
  S.update = update;
  S.village = goVillage;
  S.lab = goLab;
  S.reset = reset;
  // 🤿 潛水（控制面板 + 測試）：未入 Dimension 就先入村
  function goDive(zone = 'shallows') {
    dimSave().labDone = true;
    diveSave().rudMet = true;
    save();
    if (!S.active) {
      enter();
      const wait = () => (S.active && !S.anim && S.where === 'village' ? startDive(zone) : setTimeout(wait, 200));
      setTimeout(wait, 300);
      return;
    }
    if (S.where === 'lab' || S.where === 'wild' || S.where === 'vault') toVillage(true);
    if (S.where === 'village') startDive(zone);
  }
  function resetDive() {
    const d = dimSave();
    if (S.where === 'dive') {
      W.dive.stop();
      S.where = 'village';
      S.anim = null;
      waterO = 0;
      W.sky.visible = true;
      fps.place(PIER_BACK.x, 0.45, PIER_BACK.z);
      face(PIER_BACK.rotY);
    }
    for (const k of ['suit', 'net', 'gearRefund', 'zones', 'dives', 'caught', 'firstFisch', 'secretKey', 'rudMet', 'hintSeen', 'keyTalked', 'bestDepth', 'diveCaught']) delete d[k];
    diveSave();
    save();
  }
  function giveKey() {
    const d = diveSave();
    d.secretKey = true;
    save();
  }
  S.dive = goDive;
  S.resetDive = resetDive;
  S.giveKey = giveKey;
  S.hunt = huntAdmin; // 💥 第 3a 階段（控制面板）：gear() loot() bounty() go() nearest() reset() stats()
  S.openGunnerShop = () => gShop.open(); // 🛒 Part 3b：Gunner's Shop（bunkerHunt/gunnerShopUI.js）
  S.wild = wildAdmin; // 🌲 第 4 階段（控制面板）：go() goNow() ore(n) gear() hammer() summon(kind) stats()
  S.vault = { go: goVault, give: () => giveFusionPets() }; // 🗝️ 秘密 Fusion 房（控制面板）：go()、give() = 3 隻 Fusion 寵物
  // 🛒 Issue #41：Village Trade（控制面板 + 測試）：force() 即刻開 15 分鐘、stop()、go() 去市集前面、status()
  function goMarket() {
    const place = () => {
      if (S.where !== 'village') toVillage(true);
      fps.place(MARKET.stallX - 5.2, 0, MARKET.z);
      face(-PI / 2);
    };
    dimSave().labDone = true;
    save();
    if (!S.active) {
      enter();
      const wait = () => (S.active && !S.anim && S.where === 'village' ? place() : setTimeout(wait, 200));
      setTimeout(wait, 300);
      return;
    }
    if (S.where === 'dive') { W.dive.stop(); W.sky.visible = true; }
    if (S.where === 'lab') W.chasers.hide();
    if (S.where === 'wild') W.wild.stop();
    talkEnd();
    place();
  }
  S.trade = {
    force: (min) => trade.force(min),
    stop: () => trade.stop(),
    go: goMarket,
    status: () => trade.status(),
    get open() { return trade.open; },
    ...{ open: (kind) => trade.debug.open(kind), buy: (k, i) => trade.debug.buy(k, i), loot: (n) => trade.debug.loot(n), wild: (id) => trade.debug.wild(id), stock: () => trade.debug.stock() },
    get world() { return trade.debug.world; },
    get panel() { return trade.debug.panel; },
    followers: trade.followers,
  };
  Object.defineProperty(S, 'wildBoss', { get: () => (S.where === 'wild' && W?.wild.fighting ? W.wild.bossKind || 'summon' : null) }); // 🎵 main.js musicFor
  S.debug = {
    enter: () => enter(), leave, leaveNow, village: goVillage, lab: goLab, reset,
    frostPortal: goFrostPortal, frostway: () => goFrostway(), // ❄️ Issue #41 v2：game.dim.frostPortal()／game.dim.frostway()
    now: () => ({ active: S.active, where: S.where, anim: S.anim?.kind || null }), // 試玩 script 用
    place: (x, z, rot) => { fps.place(x, 0, z); face(rot); }, // 試玩 script 用：企位 + 方向（之後用 W 真係行）
    pos: () => ({ x: +fps.pos.x.toFixed(1), z: +fps.pos.z.toFixed(1) }),
    lookFrostPortal: () => { if (S.where === 'village') { fps.place(FROSTWAY_BACK.x + 5, 0, FROSTWAY_BACK.z + 1.5); face(PI / 2 + 0.15); } }, // 影相用：望住 Frostway Portal
    // 🤿 第 2 階段：game.dim.dive()、surface()、shop()、rud()、dv.tp(100)、dv.cave()、dv.inCave()、dv.spawn('Aurora Manta')、dv.catchNow()、dv.key()、dv.air(5)、giveKey()、resetDive()
    dive: goDive, resetDive, giveKey,
    // 💥 第 3a 階段：game.dim.gunner()（企喺 Gunner 前面）、huntGo()、train()、h.finishRide()、h.found()、h.dig()、h.enter()、h.tpBoss()、h.killBoss()、
    //   h.card()、h.reader()、h.vault()、h.panel()、h.smash()、h.ladder()、h.escape()、h.hp(5)、h.resetNow()
    gunner: () => { if (S.where === 'village') { fps.place(GUNNER.x - 2.6, 0, GUNNER.z); face(-PI / 2); } },
    huntGo: () => huntAdmin.go(),
    train: () => prepHunt(() => W.hunt.board('grounds')),
    get h() { return W?.hunt.debug; },
    // 🌲 第 4 階段：game.dim.wildGo()（有動畫）、wildNow()、w.survivo()、w.center()、w.ore(20)、w.summon('krampus'|'snowman'|'toxin'|'titan'|'aurora')、
    //   w.altar()、w.hurtBoss(0.55)、w.killBoss()、w.bossMove('beam')、w.spawn('snowWolf')、w.killAll()、w.hp(5)、w.weapon('hammer')、w.intro()
    wildGo: () => wildAdmin.go(),
    wildNow: () => wildAdmin.goNow(),
    get w() { return W?.wild.debug; },
    // 🗝️ 秘密 Fusion 房：game.dim.vault()（直接入房，順手俾鎖匙）、game.dim.door()（企喺地窖門前面）、game.dim.give3()（3 隻 Fusion 寵物）、
    //   game.dim.sf.fuse()（唔問直接溶 + 播片）、game.dim.sf.outcome()、game.dim.fusePanel()、game.dim.skipFuse()
    vault: goVault,
    give3: (muts) => giveFusionPets(muts),
    door: () => { if (S.where === 'village') { fps.place(SECRET_DOOR_USE.x + 0.4, 0, SECRET_DOOR_USE.z); face(PI / 2); } },
    get sf() { return W?.sf.debug; },
    fusePanel: () => { if (S.where === 'vault') openFusion(); },
    skipFuse: () => W?.sf.skip(),
    altar: () => { if (S.where === 'vault') { fps.place(VX, 0, VZ + 4); face(0); } },
    get wild() { return W?.wild; },
    gshop: () => gShop.open(), // 🛒 Gunner's Shop
    get hunt() { return W?.hunt; },
    surface: () => surface('button'),
    shop: () => { if (S.where === 'village') openShop(); },
    rud: () => { if (S.where === 'village') { fps.place(RUD.x + 2.6, 0, RUD.z); face(Math.PI / 2); } },
    get dv() { return W?.dive.debug; },
    trade: S.trade, // 🛒 Issue #41：game.dim.trade.force() / go() / open('golem') / buy('pets', 0) / loot() / status()
    get dive2() { return W?.dive; },
    get shopOpen() { return shop.isOpen; },
    set god(v) { S.god = !!v; },
    get god() { return S.god; },
    tp(z, x = 0) {
      fps.place(x, 0, z);
      for (let i = 0; i < CHECKPOINTS.length; i++) if (z < CHECKPOINTS[i]) R.cp = Math.max(R.cp, i);
    },
    win() { if (S.where === 'lab') finishLab(); },
    // 🧪 自動試玩（Issue #38「no one can pass the frozen lab」）：game.dim.manual = true; game.dim.step(n, dt) 用固定 dt 行 n 格；press('Space') = 撳一下
    set manual(v) { S.manual = !!v; S.stepT = S.stepT || performance.now() / 1000; },
    step(n = 1, dt = 1 / 60) {
      S.stepping = true;
      try { for (let i = 0; i < n; i++) { S.stepT += dt; update(dt, S.stepT, { paused: false }); } } finally { S.stepping = false; }
      return S.stepT;
    },
    press: (code) => pressed.add(code),
    get anim() { return S.anim; },
    get view() { return view; },
    warp: (o) => setWarp(o),
    set noWarp(v) { S.noWarp = !!v; },
    // 唔使動畫即刻入（測試）
    enterNow(lab = false) { if (!S.busy) switchIn(lab); },
    get R() { return R; },
    get W() { return W; },
    get fps() { return fps; },
    get where() { return S.where; },
    keys,
    save: dimSave,
  };
  return S;
}
