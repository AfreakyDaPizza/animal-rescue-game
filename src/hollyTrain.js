// 🚂 HOLLY TRAIN 閃避小遊戲（Issue #25 第 3 階段，小朋友：「PLAYERS CAN RIDE A TRAIN AND DODGE OBSTACLES BY PRESSING
//    LEFT RIGHT BUTTONS ON MOBILE OR A, D IN PC, AND THEN ONCE YOU DODGED A FEW YOU CAN SEE A MINI SHOP」）
// - 自己一個 THREE.Scene（雪林、3 條路軌），main.js 玩緊嗰陣用 game.scene / game.view 畫（同 Hub 完全分開，天空、霧唔會撈亂）
// - A／D（或者 ← →）轉路軌；手機：畫面兩邊大掣 ◀ ▶（撳畫面左／右邊都得）
// - 撞到 = 冇咗 1 粒 ❤️（TRAIN_HEARTS）；閃到 TRAIN_DODGE_GOAL 個 → 火車慢慢停喺 Holly Village → onFinish(true) 開 Mini Shop
// - 每閃一個 +TRAIN_DODGE_CANES 🍭
// 模型（火車、障礙物、雪林）由 winterHub.js 嘅 buildHollyTrain／buildTrainObstacle／buildTrainScenery 俾（models()）；未有就用簡單樣

import * as THREE from 'three';
import { state, save } from './state.js';
import { TRAIN_DODGE_GOAL, TRAIN_HEARTS, TRAIN_DODGE_CANES } from './data/winter.js';
import { addCanes } from './winterCurrency.js';

const $ = (id) => document.getElementById(id);
const LANES = [-2.4, 0, 2.4];
const KINDS = ['snowman', 'log', 'ice', 'gifts', 'rock'];

const CSS = `
#ht-hud { position: fixed; inset: 0; z-index: 7; pointer-events: none; font: 900 18px/1.2 "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif; color: #fff; text-shadow: 0 2px 3px rgba(0,0,0,0.6); }
#ht-hud[hidden] { display: none; }
#ht-hud .top { position: absolute; top: calc(14px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); display: flex; gap: 10px; }
#ht-hud .top span { padding: 6px 14px; border-radius: 999px; background: linear-gradient(180deg, rgba(198,40,40,0.92), rgba(127,0,0,0.92)); border: 3px solid #ffd54f; white-space: nowrap; }
#ht-hud .top span.g { background: linear-gradient(180deg, rgba(46,125,50,0.92), rgba(13,60,18,0.92)); }
#ht-hud .bar { position: absolute; top: calc(66px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); width: min(420px, 80vw); height: 16px; border-radius: 8px; background: rgba(0,0,0,0.45); border: 2px solid #fff; overflow: hidden; }
#ht-hud .bar i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: repeating-linear-gradient(-45deg, #ff1744 0 10px, #ffffff 10px 20px); transition: width 0.2s; }
#ht-hud .big { position: absolute; top: 34%; left: 50%; transform: translate(-50%, -50%); font-size: clamp(34px, 7vw, 72px); text-align: center; white-space: nowrap; }
#ht-hud .big.pop { animation: ht-pop 0.6s cubic-bezier(.2,1.6,.4,1); }
@keyframes ht-pop { from { transform: translate(-50%, -50%) scale(0.3); } to { transform: translate(-50%, -50%) scale(1); } }
#ht-hud .help { position: absolute; bottom: calc(22px + env(safe-area-inset-bottom, 0px)); left: 50%; transform: translateX(-50%); font-size: 15px; padding: 5px 14px; border-radius: 999px; background: rgba(0,0,0,0.45); white-space: nowrap; }
#ht-hud .btn { position: absolute; bottom: calc(24px + env(safe-area-inset-bottom, 0px)); width: 92px; height: 92px; border-radius: 50%; display: none; align-items: center; justify-content: center; font-size: 40px;
  background: radial-gradient(circle at 40% 35%, #ff5252, #b71c1c); border: 4px solid #fff; box-shadow: 0 5px 0 rgba(0,0,0,0.3); pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; }
#ht-hud .btn.l { left: calc(22px + env(safe-area-inset-left, 0px)); }
#ht-hud .btn.r { right: calc(22px + env(safe-area-inset-right, 0px)); background: radial-gradient(circle at 40% 35%, #66bb6a, #1b5e20); }
#ht-hud .btn:active { transform: scale(0.92); }
body.mobile #ht-hud .btn { display: flex; }
body.mobile #ht-hud .help { bottom: calc(130px + env(safe-area-inset-bottom, 0px)); font-size: 12px; }
#ht-hurt { position: fixed; inset: 0; z-index: 6; pointer-events: none; opacity: 0; transition: opacity 0.15s; background: radial-gradient(ellipse at center, rgba(255,0,0,0) 45%, rgba(255,40,0,0.45) 80%, rgba(140,0,0,0.8) 100%); }
body.in-holly-train #hotbar-wrap, body.in-holly-train #hud-stats, body.in-holly-train #hud-location, body.in-holly-train #hud-buttons, body.in-holly-train #side-buttons, body.in-holly-train #side-box, body.in-holly-train #hud-timer, body.in-holly-train #event-banner, body.in-holly-train #hud-help, body.in-holly-train #hud-prompt, body.in-holly-train #crosshair, body.in-holly-train #tutorial, body.in-holly-train #tutorial-arrow, body.in-holly-train #sightings, body.in-holly-train #boost-chips, body.in-holly-train #winter-banner { visibility: hidden !important; }
#ht-hud .big.fade { opacity: 0; transition: opacity 0.5s; }
`;

// ---------- 未有 winterHub 模型：簡單樣 ----------
function simpleTrain() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xc62828 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 5), red);
  body.position.y = 1.3;
  g.add(body);
  g.userData.length = 5;
  return g;
}
function simpleObstacle() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1), new THREE.MeshStandardMaterial({ color: 0x90a4ae }));
  m.position.y = 0.7;
  const g = new THREE.Group();
  g.add(m);
  return g;
}
function simpleScenery() {
  const group = new THREE.Group();
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1b5e20 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const trees = [];
  for (let i = 0; i < 60; i++) {
    const t = new THREE.Group();
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4.5, 6), pineMat);
    c.position.y = 2.6;
    t.add(c);
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.6, 6), snowMat);
    s.position.y = 4.4;
    t.add(s);
    t.userData.side = i % 2 ? 1 : -1;
    t.userData.off = 7 + Math.random() * 25;
    t.userData.z = -i * 6;
    group.add(t);
    trees.push(t);
  }
  return {
    group,
    update(z) {
      for (const t of trees) {
        while (t.userData.z > z + 30) t.userData.z -= 360;
        t.position.set(t.userData.side * t.userData.off, 0, t.userData.z);
      }
    },
  };
}

// 路軌（3 條；跟住火車循環）
function buildRails() {
  const g = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, metalness: 0.7, roughness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 });
  const len = 240;
  for (const x of LANES) {
    for (const s of [-0.55, 0.55]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, len), railMat);
      r.position.set(x + s, 0.22, -len / 2 + 40);
      g.add(r);
    }
  }
  const sleeperGeo = new THREE.BoxGeometry(1.7, 0.12, 0.38);
  const n = Math.floor(len / 1.4);
  const inst = new THREE.InstancedMesh(sleeperGeo, woodMat, n * LANES.length);
  const m = new THREE.Matrix4();
  let k = 0;
  for (const x of LANES) for (let i = 0; i < n; i++) m.makeTranslation(x, 0.1, 40 - i * 1.4), inst.setMatrixAt(k++, m);
  g.add(inst);
  // 雪地 + 路基
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, len + 200), new THREE.MeshStandardMaterial({ color: 0xf3f8ff, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -len / 2 + 40;
  g.add(ground);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.08, len), new THREE.MeshStandardMaterial({ color: 0x8d8f99, roughness: 1 }));
  bed.position.set(0, 0.04, -len / 2 + 40);
  g.add(bed);
  g.userData.step = 1.4 * 10; // 每 14 米重複（枕木對得返）
  return g;
}

// 終點：Holly Village 小站（彩燈拱門 + 細舖）
function buildVillage() {
  const g = new THREE.Group();
  const M = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, emissive: e ? c : 0x000000, emissiveIntensity: e });
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  // 拱門
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.7, 6, 0.7), M(0xffffff), s * 5.2, 3, 0);
    for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.74, 0.35, 0.74), M(0xe53935), s * 5.2, 0.6 + i * 1, 0);
  }
  add(new THREE.BoxGeometry(11.4, 1.2, 0.8), M(0x1b5e20), 0, 6.3, 0);
  const cols = [0xff1744, 0xffea00, 0x00e676, 0x40c4ff];
  for (let i = 0; i < 14; i++) add(new THREE.SphereGeometry(0.16, 8, 6), M(cols[i % 4], 2.2), -5 + i * 0.77, 5.65, 0.45);
  // 細舖（左邊）
  add(new THREE.BoxGeometry(5, 3.2, 3.5), M(0xb71c1c), -8.5, 1.6, -4);
  add(new THREE.BoxGeometry(5.6, 0.5, 4.1), M(0xffffff), -8.5, 3.45, -4);
  add(new THREE.BoxGeometry(2.2, 1.6, 0.1), M(0xfff59d, 1.2), -8.5, 1.8, -2.2);
  return g;
}

export function createHollyTrainGame({ play = () => {}, popup = () => {}, announce = () => {}, models = () => null, onFinish = () => {} } = {}) {
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  const hud = document.createElement('div');
  hud.id = 'ht-hud';
  hud.hidden = true;
  hud.innerHTML = `<div class="top"><span class="hearts"></span><span class="g dodged"></span><span class="canes"></span></div><div class="bar"><i></i></div><div class="big"></div>
    <div class="help">⬅️ <b>A</b> / <b>D</b> ➡️ (or arrow keys) to switch tracks - dodge everything!</div><div class="btn l">◀</div><div class="btn r">▶</div>`;
  document.body.appendChild(hud);
  const hurt = document.createElement('div');
  hurt.id = 'ht-hurt';
  document.body.appendChild(hurt);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbcd8f2);
  scene.fog = new THREE.Fog(0xd6e6f5, 40, 150);
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x8fa3b8, 1.6));
  const sun = new THREE.DirectionalLight(0xfff3e0, 2.2);
  sun.position.set(20, 40, 10);
  scene.add(sun);
  scene.add(sun.target);
  const view = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 400);
  window.addEventListener('resize', () => {
    view.aspect = window.innerWidth / window.innerHeight;
    view.updateProjectionMatrix();
  });

  // 落雪
  const SNOW_N = 700;
  const snowPos = new Float32Array(SNOW_N * 3);
  for (let i = 0; i < SNOW_N; i++) snowPos.set([(Math.random() - 0.5) * 60, Math.random() * 25, -Math.random() * 90 + 20], i * 3);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0.9, depthWrite: false }));
  snow.frustumCulled = false;
  scene.add(snow);

  const G = {
    active: false, built: false, phase: 'idle', t: 0, z: 0, speed: 0, lane: 1, x: 0, hearts: TRAIN_HEARTS, dodged: 0, canes: 0,
    obstacles: [], nextSpawn: 0, inv: 0, shake: 0, trainModel: null, rails: null, scenery: null, village: null, villageZ: 0, endT: 0,
  };
  const world = new THREE.Group();
  scene.add(world);

  function build() {
    const mod = models();
    G.trainModel = mod?.buildHollyTrain ? mod.buildHollyTrain() : simpleTrain();
    world.add(G.trainModel);
    // 鏡頭要喺成架火車（連卡）後面：量下車尾去到幾遠
    const bb = new THREE.Box3().setFromObject(G.trainModel);
    G.rearZ = Math.max(4, bb.max.z);
    G.topY = Math.max(2.5, bb.max.y);
    G.scenery = mod?.buildTrainScenery ? mod.buildTrainScenery(world) : simpleScenery();
    G.rails = mod?.buildTrainScenery ? new THREE.Group() : buildRails(); // winterModels 嘅佈景自己有 3 條路軌
    G.rails.userData.step ??= 14;
    world.add(G.rails);
    if (G.scenery?.group && !G.scenery.group.parent) world.add(G.scenery.group);
    G.village = buildVillage();
    G.village.visible = false;
    world.add(G.village);
    G.built = true;
    G.usedArt = !!mod?.buildHollyTrain;
  }
  function makeObstacle(kind) {
    const mod = models();
    return mod?.buildTrainObstacle ? mod.buildTrainObstacle(kind) : simpleObstacle();
  }

  const big = hud.querySelector('.big');
  let sayTimer = 0;
  function say(text, hold = 1.1) {
    big.textContent = text;
    big.classList.remove('pop', 'fade');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => big.classList.add('fade'), hold * 1000);
    void big.offsetWidth;
    big.classList.add('pop');
  }
  function renderHud() {
    hud.querySelector('.hearts').textContent = '❤️'.repeat(G.hearts) + '🖤'.repeat(Math.max(0, TRAIN_HEARTS - G.hearts));
    hud.querySelector('.dodged').textContent = `🎄 ${G.dodged}/${TRAIN_DODGE_GOAL} dodged`;
    hud.querySelector('.canes').textContent = `🍭 +${G.canes}`;
    hud.querySelector('.bar i').style.width = `${Math.min(100, (G.dodged / TRAIN_DODGE_GOAL) * 100)}%`;
  }

  function move(d) {
    if (!G.active || G.phase !== 'run') return;
    const n = Math.max(0, Math.min(2, G.lane + d));
    if (n !== G.lane) {
      G.lane = n;
      play('swoosh');
    }
  }
  window.addEventListener('keydown', (e) => {
    if (!G.active) return;
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') move(-1), e.preventDefault();
    else if (k === 'd' || k === 'arrowright') move(1), e.preventDefault();
  }, true);
  const press = (d) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    move(d);
  };
  hud.querySelector('.btn.l').addEventListener('pointerdown', press(-1));
  hud.querySelector('.btn.r').addEventListener('pointerdown', press(1));

  function clearObstacles() {
    for (const o of G.obstacles) o.g.removeFromParent();
    G.obstacles = [];
  }

  function start() {
    if (G.active) return;
    if (!G.built) build();
    clearObstacles();
    Object.assign(G, { active: true, phase: 'count', t: 0, z: 0, speed: 0, lane: 1, x: 0, hearts: TRAIN_HEARTS, dodged: 0, canes: 0, nextSpawn: -60, inv: 0, shake: 0, endT: 0 });
    G.village.visible = false;
    hud.hidden = false;
    document.body.classList.add('in-holly-train');
    renderHud();
    say('🚂 ALL ABOARD!');
    play('whistle');
  }
  function finish(won) {
    G.active = false;
    G.phase = 'idle';
    hud.hidden = true;
    hurt.style.opacity = 0;
    document.body.classList.remove('in-holly-train');
    clearObstacles();
    if (G.canes) addCanes(G.canes);
    save();
    if (won) popup(`🎄 You made it to Holly Village! +${G.canes} 🍭 Candy Canes`);
    else announce(`💥 The Holly Train got stuck in the snow! +${G.canes} 🍭 - try again while the train is here!`);
    onFinish(won);
  }

  function spawn(ahead = 95) {
    // 一排：通常 1 條路軌有嘢；之後間中 2 條（一定留 1 條走）
    const two = G.dodged >= 4 && Math.random() < 0.4;
    const free = Math.floor(Math.random() * 3);
    const lanes = two ? [0, 1, 2].filter((l) => l !== free) : [Math.floor(Math.random() * 3)];
    for (const l of lanes) {
      const kind = KINDS[Math.floor(Math.random() * KINDS.length)];
      const g = makeObstacle(kind);
      g.position.set(LANES[l], 0, G.z - ahead);
      g.rotation.y = (Math.random() - 0.5) * 0.3;
      world.add(g);
      G.obstacles.push({ g, lane: l, z: G.z - ahead, row: G.rowId, hit: false, passed: false });
    }
    G.rowId = (G.rowId || 0) + 1;
    G.rowsSpawned = (G.rowsSpawned || 0) + 1;
  }

  const look = new THREE.Vector3();
  function update(dt, time) {
    if (!G.active) return;
    G.t += dt;
    if (G.phase === 'count') {
      const left = 3 - Math.floor(G.t);
      if (left !== G.lastCount) {
        G.lastCount = left;
        if (left > 0 && G.t > 0.6) say(String(left)), play('blip');
      }
      G.speed = Math.min(6, G.speed + dt * 3);
      if (G.t >= 3.6) {
        G.phase = 'run';
        say('GO! 🎄');
        play('ding');
        G.rowsSpawned = 0;
        // 一開始就有嘢閃（小朋友 2026-11-29：唔好等 8 秒）：頭 3 排已經喺前面（約 1.5 秒、3 秒、4.5 秒）
        for (const d of [26, 50, 74]) spawn(d);
        G.nextSpawn = G.z - 20;
      }
    } else if (G.phase === 'run') {
      G.speed = Math.min(30, 16 + G.dodged * 1.1);
      // 生障礙物：每隔一段距離（越嚟越密）
      const gap = Math.max(20, 34 - G.dodged * 1.1);
      const rowsNeeded = TRAIN_DODGE_GOAL;
      if (G.z <= G.nextSpawn && (G.rowsSpawned || 0) < rowsNeeded) {
        spawn();
        G.nextSpawn = G.z - gap;
      }
    } else if (G.phase === 'arrive') {
      // 慢慢停喺 Holly Village
      const d = G.villageZ - G.z; // 負數 = 前面
      G.speed = Math.max(0, Math.min(G.speed, Math.sqrt(Math.max(0, -d) * 2 * 6)));
      if (G.speed < 0.3) {
        G.endT += dt;
        if (G.endT > 1.4) return finish(true);
      }
    } else if (G.phase === 'crash') {
      G.speed = Math.max(0, G.speed - dt * 40);
      G.endT += dt;
      if (G.endT > 2.2) return finish(false);
    }
    G.z -= G.speed * dt;
    G.x += (LANES[G.lane] - G.x) * Math.min(1, dt * 10);

    // 障礙物：撞到？閃過？（行過嗰排每排算一次）
    G.inv = Math.max(0, G.inv - dt);
    const rows = new Map();
    for (const o of G.obstacles) {
      if (!o.hit && Math.abs(o.g.position.x - G.x) < 1.5 && o.z > G.z - 2.6 && o.z < G.z + 1.2 && G.phase === 'run') {
        o.hit = true;
        if (G.inv <= 0) {
          G.hearts--;
          G.inv = 1.2;
          G.shake = 0.5;
          hurt.style.opacity = 1;
          setTimeout(() => (hurt.style.opacity = 0), 220);
          play('hit');
          o.g.visible = false;
          renderHud();
          if (G.hearts <= 0) {
            G.phase = 'crash';
            G.endT = 0;
            say('💥 OH NO!', 3);
            play('heartLost');
          }
        }
      }
      if (!o.passed && o.z > G.z + 3) {
        o.passed = true;
        rows.set(o.row, rows.get(o.row) || o.hit ? true : false);
      }
      // 撞咗嘅彈開
      if (o.hit && o.g.visible) o.g.visible = false;
    }
    for (const [, anyHit] of rows) {
      if (G.phase !== 'run') break;
      if (!anyHit) {
        G.dodged++;
        G.canes += TRAIN_DODGE_CANES;
        play('coin');
      } else G.dodged++; // 撞咗都算過咗呢排（唔使無限玩），但冇 🍭
      renderHud();
      if (G.dodged >= TRAIN_DODGE_GOAL) {
        G.phase = 'arrive';
        G.villageZ = G.z - 70;
        G.village.position.set(0, 0, G.villageZ - 3);
        G.village.visible = true;
        say('🎄 HOLLY VILLAGE!', 3);
        play('tierUp');
      }
    }
    G.obstacles = G.obstacles.filter((o) => (o.z > G.z + 30 ? (o.g.removeFromParent(), false) : true));

    // 擺火車、路軌、佈景
    const tr = G.trainModel;
    tr.position.set(G.x, 0, G.z);
    tr.rotation.z = (LANES[G.lane] - G.x) * -0.05;
    tr.userData.animate?.(time, G.speed);
    tr.visible = G.inv <= 0 || Math.sin(time * 30) > 0;
    const step = G.rails.userData.step;
    G.rails.position.z = Math.ceil(G.z / step) * step;
    G.scenery?.update?.(G.z, time);
    // 雪跟住鏡頭
    snow.position.set(0, 0, G.z);
    const sp = snowGeo.attributes.position.array;
    for (let i = 0; i < SNOW_N; i++) {
      sp[i * 3 + 1] -= dt * (2 + (i % 5) * 0.4);
      sp[i * 3] += Math.sin(time + i) * dt * 0.4;
      if (sp[i * 3 + 1] < 0) sp[i * 3 + 1] += 25;
    }
    snowGeo.attributes.position.needsUpdate = true;
    sun.position.set(20, 40, G.z + 10);
    sun.target.position.set(0, 0, G.z - 10);

    // 鏡頭：火車後面高少少
    G.shake = Math.max(0, G.shake - dt);
    const sh = G.shake * 0.6;
    view.position.set(G.x * 0.55 + (Math.random() - 0.5) * sh, G.topY + 3.4 + (Math.random() - 0.5) * sh, G.z + Math.min(G.rearZ * 0.55, 10));
    look.set(G.x * 0.6, 0.8, G.z - 18);
    view.lookAt(look);
  }

  return {
    get active() {
      return G.active;
    },
    scene,
    view,
    start,
    update,
    stop: () => G.active && finish(false),
    debug: G,
  };
}
