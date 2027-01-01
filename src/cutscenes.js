// 🎬 公告短片（Issue #25，小朋友 2026-11-30：「ANNOUNCEMENT CUTSCENES」）
// 拆走咗舊嘅 Enchanted Kingdom 開門片，換成新嘅電影感公告片（每個玩家每段片睇一次，記喺 state.cutscenesSeen）：
//   1. ❄️ tundra     ：Winter Tundra 開幕：由王國飛過拆咗嘅後牆入雪原 → 冰瀑布 + 北極光 → 王座上嘅 Ice Mammoth → Glaciernorath 吼（下顎向下張大口）→ 標題 + 新寵物
//   2. 🎄 xmasTree   ：Winter Event：鏡頭飛過雪地 Hub 去 Christmas Plaza 個大聖誕樹 → 燈由下而上一圈圈着 → 頂嘅星發光 → 標題
//   3. 🚂 hollyTrain ：Holly Train 到站（蒸氣、鈴聲），鏡頭跟住火車行 → 標題
//   4. 🎅 parade     ：第一次見 Santa Parade：Santa 由雪橇位起飛，帶住鹿飛過 Hub（鏡頭跟住真嘅雪橇）
//   5. 🌌 season     ：第一次開 Season Pass：北極光標題卡「SEASON 1: FROSTFALL」（淨係 2D，唔郁鏡頭）
// 排隊播（唔會重疊）：tundra → xmasTree → hollyTrain，每段之間隔 GAP 秒；parade 跟真實 Parade 時間（就嚟開始先播，優先）
// 撳任何掣／滑鼠／⏭ Skip 都可以跳過；控制面板 🎉 Events → 🎬 Cutscenes 可以重播（adminExtras.cutscenes）；測試 game.cutscenes.play('tundra')
//
// main.js 用法：
//   const cutscenes = createCutscenes({ camera, scene, state, save, play, announce, closePanel, panelKind, isCalm, inHub, winter, saveSpot, restoreSpot, unlock, resume })
//   cutscenes.update(dt, { kingdomReady })   // 每格

import * as THREE from 'three';
import { playMovie, once, shake, movie } from './movie.js';
import { addSounds } from './sound.js';
import { KINGDOM_Y, KINGDOM_RECT, TUNDRA_RECT } from './world.js';
import { WINTER_TREE, HOLLY_STATION, SANTA_REST, HUB } from './hubShape.js';
import { HOLLY_TRAIN_ON } from './data/winter.js';
import { buildGlaciernorathModel } from './tundraPets.js';
import { buildHollyTrain, glowTexture } from './winterModels.js';
import { petPic } from './animalPics.js';
import { findAnimal } from './data/animals.js';
import { WINTER_EVENT_ON, WINTER_PETS, ROYAL_PETS } from './data/winter.js';
import { TUNDRA_ON } from './data/balance.js';
import { SEASON_ON, SEASON_KIND } from './seasonXp.js'; // 🎆 Issue #41：Season 2（New Year）唔播冬天嘅 Season 短片
import { SEASON_NAME } from './data/seasonPass.js';
import { adminExtras } from './adminPanel.js';
import './cutscenes.css';

const PI = Math.PI;
const GAP = 4; // 兩段片之間最少隔幾多秒
const CALM = 1.5; // 玩家要「得閒」（冇開面板、冇做緊嘢）幾耐先播
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth = (k) => k * k * (3 - 2 * k);
// 慢入慢出，但唔好太誇張（純 smoothstep 中間太快）
const easeShot = (k) => 0.35 * k + 0.65 * smooth(k);

// ======================== 🔊 聲（電影開場「叮——」）========================
addSounds({
  // ✨ 標題出嚟：大和弦 + 閃閃聲
  cineSting: (t, { tone, noise, arp }) => {
    for (const f of [262, 330, 392, 523]) tone(f, t, 2.2, { type: 'triangle', vol: 0.07 });
    tone(131, t, 2.4, { type: 'sine', vol: 0.12 });
    arp(t + 0.05, [1047, 1319, 1568, 2093, 2637], 0.07, { type: 'sine', vol: 0.08 });
    noise(t, 1.2, { vol: 0.05, freq: 7000, type: 'highpass' });
  },
  // 💥 低音「咚」（Glaciernorath 吼、星發光）
  cineBoom: (t, { tone, noise }) => {
    tone(70, t, 1.4, { type: 'sine', vol: 0.32, slide: 0.55 });
    tone(140, t, 0.6, { type: 'triangle', vol: 0.1, slide: 0.5 });
    noise(t, 0.9, { vol: 0.22, freq: 260 });
  },
  // 🌬️ 鏡頭飛過：風聲
  cineWhoosh: (t, { noise, tone }) => {
    noise(t, 1.3, { vol: 0.16, freq: 900, q: 0.7, type: 'bandpass' });
    tone(220, t, 1.1, { type: 'sine', vol: 0.03, slide: 2 });
  },
  // 🎄 燈一圈圈着：上升嘅細鈴
  cineChime: (t, { arp, tone }) => {
    arp(t, [523, 659, 784, 988, 1175, 1319, 1568, 1976, 2349], 0.16, { type: 'triangle', vol: 0.07 });
    tone(2637, t + 1.5, 1.2, { type: 'sine', vol: 0.05 });
  },
  // 🌌 北極光：慢慢浮起嘅和弦
  cineAurora: (t, { tone, arp }) => {
    for (const [f, d] of [[220, 0], [277, 0.25], [330, 0.5], [440, 0.75]]) tone(f, t + d, 2.6 - d, { type: 'sine', vol: 0.07 });
    arp(t + 0.9, [880, 1109, 1319, 1760], 0.18, { type: 'triangle', vol: 0.05 });
  },
});

// ======================== 鏡頭 spline（Catmull-Rom，順滑）========================
// shots：[{ a, b, keys: [[k 0–1, [px,py,pz], [lx,ly,lz]], ...] }]；同一個 shot 入面一條順滑曲線，換 shot = 閃黑
function catmull(p0, p1, p2, p3, u, out) {
  const u2 = u * u;
  const u3 = u2 * u;
  return out.set(0, 0, 0)
    .addScaledVector(p0, -0.5 * u3 + u2 - 0.5 * u)
    .addScaledVector(p1, 1.5 * u3 - 2.5 * u2 + 1)
    .addScaledVector(p2, -1.5 * u3 + 2 * u2 + 0.5 * u)
    .addScaledVector(p3, 0.5 * u3 - 0.5 * u2);
}
function makePath(shots) {
  const S = shots.map((s) => ({ ...s, keys: s.keys.map(([k, p, l]) => [k, V(...p), V(...l)]) }));
  const P = V(0, 0, 0);
  const L = V(0, 0, 0);
  return (t) => {
    let si = S.findIndex((s) => t < s.b);
    if (si < 0) si = S.length - 1;
    const s = S[si];
    const k = (s.ease || easeShot)(clamp01((t - s.a) / (s.b - s.a)));
    const K = s.keys;
    let j = 0;
    while (j < K.length - 2 && k > K[j + 1][0]) j++;
    const u = K.length < 2 ? 0 : clamp01((k - K[j][0]) / Math.max(1e-6, K[j + 1][0] - K[j][0]));
    const a = K[Math.max(0, j - 1)];
    const b = K[j];
    const c = K[Math.min(K.length - 1, j + 1)];
    const d = K[Math.min(K.length - 1, j + 2)];
    catmull(a[1], b[1], c[1], d[1], u, P);
    catmull(a[2], b[2], c[2], d[2], u, L);
    return { p: P, l: L, shot: s.id ?? si };
  };
}

// ======================== 標題卡（喺 #movie 入面）========================
const $ = (id) => document.getElementById(id);
function layer() {
  const m = $('movie');
  if (!$('cine-title')) {
    for (const id of ['cine-title', 'cine-flash', 'cine-vignette']) {
      const d = document.createElement('div');
      d.id = id;
      m.appendChild(d);
    }
  }
  return { title: $('cine-title'), flash: $('cine-flash') };
}
function showTitle({ kicker = '', title = '', sub = '', pets = [], theme = 'ice', extra = '', side = '' }) {
  const { title: el } = layer();
  const pics = pets.filter((n) => findAnimal(n)).map((n, i) => `<div class="ct-pet" style="--i:${i}">${petPic(n)}<b>${n}</b></div>`).join('');
  el.className = `theme-${theme}${side ? ` side-${side}` : ''}`;
  el.innerHTML = `<div class="ct-card">
      ${kicker ? `<div class="ct-kicker">${kicker}</div>` : ''}
      <h1 class="ct-h1">${title}</h1>
      ${sub ? `<p class="ct-sub">${sub}</p>` : ''}
      ${pics ? `<div class="ct-pets">${pics}</div>` : ''}
      ${extra ? `<div class="ct-extra">${extra}</div>` : ''}
    </div>`;
  void el.offsetWidth;
  el.classList.add('show');
}
function hideTitle() {
  const el = $('cine-title');
  if (el) el.classList.remove('show');
}
function flash(k, color = '#fff') {
  const el = layer().flash;
  el.style.background = color;
  el.style.opacity = String(clamp01(k));
}

// 一嚿嚿蒸氣／雪雲（Sprite pool）
function puffPool(scene, n = 60, color = 0xffffff) {
  const mat = new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.8, depthWrite: false });
  const list = Array.from({ length: n }, () => {
    const sp = new THREE.Sprite(mat.clone());
    sp.visible = false;
    scene.add(sp);
    return { sp, life: 0, max: 1, v: V(0, 0, 0), size: 1 };
  });
  let i = 0;
  return {
    emit(p, big = 1, up = 1.6) {
      const P = list[i++ % n];
      P.sp.position.copy(p);
      P.life = 0;
      P.max = 1.3 + Math.random() * 0.9 * big;
      P.v.set((Math.random() - 0.5) * 1.2 * big, up + Math.random() * 1.4, (Math.random() - 0.5) * 1.2 * big);
      P.size = 0.9 * big;
      P.sp.visible = true;
    },
    update(dt) {
      for (const P of list) {
        if (!P.sp.visible) continue;
        P.life += dt;
        const k = P.life / P.max;
        if (k >= 1) {
          P.sp.visible = false;
          continue;
        }
        P.sp.position.addScaledVector(P.v, dt);
        const s = P.size * (1 + k * 2.4);
        P.sp.scale.set(s, s, 1);
        P.sp.material.opacity = 0.8 * (1 - k);
      }
    },
    dispose() {
      for (const P of list) {
        scene.remove(P.sp);
        P.sp.material.dispose();
      }
    },
  };
}

// 光芒（星發光用）：canvas 一條條光線
let raysTex = null;
function raysTexture() {
  if (raysTex) return raysTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  for (let i = 0; i < 16; i++) {
    g.rotate((PI * 2) / 16);
    const grad = g.createLinearGradient(0, 0, 0, -128);
    grad.addColorStop(0, 'rgba(255,240,180,0.9)');
    grad.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-(i % 2 ? 5 : 9), 0);
    g.lineTo(0, i % 2 ? -90 : -128);
    g.lineTo(i % 2 ? 5 : 9, 0);
    g.fill();
  }
  raysTex = new THREE.CanvasTexture(c);
  raysTex.colorSpace = THREE.SRGBColorSpace;
  return raysTex;
}

// ======================== 每段片 ========================
const TUNDRA_PETS = ['Mammoth', 'Flurry Hare', 'Frostwing Owl', 'Tundra Ox', 'Snowy Wyvern', 'Glacier Emperor', 'Glacierhorn Rhino', 'Glaciernorath'];

// ---- 1. ❄️ Winter Tundra 開幕 ----
function tundraScene(ctx, done) {
  const { scene, camera, play } = ctx;
  const Y = KINGDOM_Y;
  const z0 = KINGDOM_RECT.minZ; // 王國後牆（拆咗）= 雪原入口
  const T = TUNDRA_RECT;
  const throneZ = T.minZ + 12;
  // 🐲 Glaciernorath（自己一隻，播完就收）：企喺雪原中間，望住鏡頭
  const glw = new THREE.Group();
  const gl = buildGlaciernorathModel();
  glw.add(gl);
  const box = new THREE.Box3().setFromObject(gl);
  const hgt = Math.max(0.1, box.max.y - box.min.y);
  glw.scale.setScalar(10 / hgt); // 大約 10 米高
  const G = { x: 16, z: T.minZ + 64 };
  const camG = V(G.x - 11, Y + 3.2, G.z + 17);
  glw.position.set(G.x, Y, G.z);
  glw.rotation.y = Math.atan2(-(camG.x - G.x), -(camG.z - G.z)); // 模型望 -z → 轉去望住鏡頭
  scene.add(glw);
  const T_ROAR = 10.4; // 幾時開始吼
  // 吼係跟模型自己個鐘（每 12 秒一次）：預先行快幾步，等佢啱啱喺 T_ROAR 開始吼
  const EVERY = 12;
  const phase = gl.userData.roarPhase || 0;
  const ahead = (((EVERY - phase - T_ROAR) % EVERY) + EVERY) % EVERY;
  let fake = 0;
  gl.userData.animate?.(fake, 0);
  for (let s = 0; s < ahead; s += 0.1) gl.userData.animate?.((fake += 0.1), 0);
  let glT = fake;

  const path = makePath([
    { a: 0, b: 7.6, keys: [
      [0, [-24, Y + 7, z0 + 66], [-6, Y + 6, z0 + 14]], // 王國：魔法森林（Guardian 喺中間，鏡頭喺側邊），望住後面
      [0.28, [-8, Y + 15, z0 + 24], [0, Y + 10, z0 - 40]], // 升高、飛向拆咗嘅後牆
      [0.5, [-3, Y + 17, z0 - 14], [-10, Y + 9, z0 - 100]], // 飛過牆：成個雪原
      [0.76, [-12, Y + 12, T.minZ + 62], [-24, Y + 13, T.minZ + 2]], // 冰瀑布
      [1, [-15, Y + 7, T.minZ + 34], [-20, Y + 46, T.minZ - 28]], // 抬頭：北極光
    ] },
    { a: 7.6, b: 10.2, keys: [[0, [0, Y + 4, throneZ + 30], [0, Y + 6.5, throneZ + 2]], [1, [0, Y + 6.5, throneZ + 19], [0, Y + 7.5, throneZ + 1]]] }, // 🦣 王座（正中，兩邊冰柱唔會遮住）
    { a: 10.2, b: 13.2, keys: [[0, [camG.x - 3, camG.y + 1.5, camG.z + 4], [G.x, Y + 7, G.z]], [1, [camG.x, camG.y, camG.z], [G.x, Y + 7.5, G.z]]] }, // 🐲 吼
    { a: 13.2, b: 18, keys: [[0, [-6, Y + 14, T.minZ + 105], [0, Y + 9, T.minZ + 20]], [1, [6, Y + 22, T.minZ + 118], [0, Y + 10, T.minZ + 10]]] }, // 標題：雪原中間高處
  ]);
  play('cineWhoosh');
  playMovie(camera, {
    length: 18,
    className: 'cine',
    skipText: '⏭ Skip',
    shots: [],
    path,
    captions: [
      [0.3, 'The countdown is over…'],
      [2.6, '…the icy ❄️ WINTER TUNDRA is officially here!'],
      [5.2, 'Frozen waterfalls… and the northern lights! 🌌'],
      [7.8, 'On his icy throne… the mighty ICE MAMMOTH 🦣'],
      [10.3, '🐲 GLACIERNORATH!'],
      [13.2, ''],
    ],
    update(t, dt) {
      glT += dt;
      gl.userData.animate?.(glT, 0);
      if (t > 4.6 && once('w2')) play('cineWhoosh');
      if (t > 5.6 && once('aurora')) play('cineAurora');
      if (t > 7.8 && once('mammoth')) (play('rumble'), shake(0.25));
      if (t > T_ROAR + 0.7 && once('roar')) (play('roar'), play('cineBoom'), shake(0.9));
      flash(t > T_ROAR + 0.7 && t < T_ROAR + 1.3 ? (1 - (t - T_ROAR - 0.7) / 0.6) * 0.55 : 0, '#e1f5fe');
      if (t > 13.4 && once('title')) {
        play('cineSting');
        showTitle({
          theme: 'ice',
          kicker: '❄️ NEW BIOME 8',
          title: 'THE WINTER TUNDRA<br><span>IS HERE!</span>',
          sub: 'Go through the Enchanted Kingdom’s open palace gate',
          pets: TUNDRA_PETS,
        });
      }
      return null;
    },
    onDone() {
      hideTitle();
      flash(0);
      scene.remove(glw);
      done();
    },
  });
}

// ---- 2. 🎄 聖誕樹 / Winter Event ----
function treeScene(ctx, done) {
  const { scene, camera, play } = ctx;
  const { x: TX, z: TZ, r: TR, h: TH } = WINTER_TREE;
  const root = new THREE.Group();
  scene.add(root);
  // 💡 自己一串大燈泡（螺旋），由下而上一粒粒着
  const COLS = [0xff2d55, 0xffd60a, 0x30d158, 0x0a84ff, 0xff9f0a, 0xffffff];
  const N = 230;
  const geo = new THREE.SphereGeometry(0.15, 8, 6);
  const per = COLS.map(() => []);
  const bottom = 1.7;
  const top = TH - 2.0;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1);
    const y = bottom + f * (top - bottom);
    const rad = THREE.MathUtils.lerp(TR * 0.98, 0.7, (y - bottom) / (top - bottom)) + 0.35;
    const a = f * PI * 2 * 8.5;
    per[i % COLS.length].push({ p: V(TX + Math.cos(a) * rad, y, TZ + Math.sin(a) * rad), f });
  }
  const mats = [];
  const sets = COLS.map((c, ci) => {
    const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.2, roughness: 0.3 });
    m.userData.noSnow = true;
    mats.push(m);
    const im = new THREE.InstancedMesh(geo, m, per[ci].length);
    im.frustumCulled = false;
    root.add(im);
    return { im, list: per[ci] };
  });
  const mx = new THREE.Matrix4();
  const setWave = (front) => {
    for (const { im, list } of sets) {
      list.forEach((b, k) => {
        const on = clamp01((front - b.f) / 0.05); // 0 → 1：啱啱着嗰下大少少
        const s = on <= 0 ? 0.0001 : 1 + (1 - on) * 0.9;
        mx.makeScale(s, s, s).setPosition(b.p);
        im.setMatrixAt(k, mx);
      });
      im.instanceMatrix.needsUpdate = true;
    }
  };
  setWave(-1);
  // ⭐ 星：大光暈 + 光芒
  const starP = V(TX, TH - 0.6, TZ);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe082, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.copy(starP);
  root.add(halo);
  const rays = new THREE.Sprite(new THREE.SpriteMaterial({ map: raysTexture(), color: 0xfff3c4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  rays.position.copy(starP);
  root.add(rays);

  const W0 = 5.0; // 燈開始着
  const W1 = 8.2; // 着晒
  const STAR = 8.4;
  // 圍住棵樹：鏡頭喺角度 a、半徑 r；off > 0 = 望住樹左邊少少（棵樹喺畫面右邊，標題卡喺左邊）
  const orbit = (a, r, y, ly, off = 0) => {
    const dx = -Math.cos(a);
    const dz = -Math.sin(a);
    return [[TX + Math.cos(a) * r, y, TZ + Math.sin(a) * r], [TX + dz * off, ly, TZ - dx * off]];
  };
  const path = makePath([
    { a: 0, b: 9.6, ease: (k) => k, keys: [
      [0, [-30, 27, 2], [0, 3, 30]], // 由北面高空飛過雪地 Hub
      [0.22, [-20, 18, 20], [0, 5, 42]],
      [0.42, [-12, 7, 35], [0, 6, TZ]],
      [0.55, ...orbit(-2.35, 14, 4.2, 5.5)], // 圍住棵樹慢慢兜
      [0.75, ...orbit(-1.75, 13, 7.5, 9)],
      [0.92, ...orbit(-1.25, 11, 11.5, 13.5)],
      [1, ...orbit(-1.08, 10, 13, 14.6)],
    ] },
    { a: 9.6, b: 14, id: 0, keys: [[0, ...orbit(-1.08, 10, 13, 14.6)], [0.4, ...orbit(-1.25, 15, 13, 10, 3)], [1, ...orbit(-1.45, 15, 12, 7.5, 8)]] }, // 星 → 升高拉遠：標題（Issue #38：Christmas Hall 有牆，半徑 23 → 15 唔好出咗牆外）
  ]);
  play('cineWhoosh');
  playMovie(camera, {
    length: 14,
    className: 'cine',
    skipText: '⏭ Skip',
    shots: [],
    path,
    captions: [
      [0.3, '❄️ Snow is falling all over the Hub…'],
      [3.2, 'Something BIG is waiting in the 🎄 Christmas Plaza…'],
      [W0, '✨ Lights… ON!'],
      [STAR, '⭐'],
      [9.6, ''],
    ],
    update(t) {
      const front = t < W0 ? -1 : ((t - W0) / (W1 - W0)) * 1.06;
      setWave(front);
      if (t > W0 && once('chime')) play('cineChime');
      mats.forEach((m, i) => (m.emissiveIntensity = t > W1 ? 1.8 + Math.sin(t * (2 + i * 0.4) + i) * 0.8 : 2.2));
      const sk = t < STAR ? 0 : t - STAR;
      halo.material.opacity = t < STAR ? 0 : Math.min(1, sk * 3) * 0.6;
      const pulse = sk < 0.6 ? 1 + (sk / 0.6) * 1.4 : 2.4 - Math.min(1, (sk - 0.6) / 0.8) * 1.0;
      halo.scale.setScalar(t < STAR ? 0.01 : 2.6 * pulse + Math.sin(t * 3) * 0.2);
      rays.material.opacity = t < STAR ? 0 : Math.min(1, sk * 2) * 0.55;
      rays.material.rotation = t * 0.35;
      rays.scale.setScalar(t < STAR ? 0.01 : 6.5 * Math.min(1.25, pulse * 0.6));
      if (t > STAR && once('star')) (play('cineBoom'), play('crystal'));
      flash(t > STAR && t < STAR + 0.5 ? (1 - (t - STAR) / 0.5) * 0.35 : 0, '#fff8e1');
      if (t > 10.1 && once('title')) {
        play('cineSting');
        showTitle({
          theme: 'xmas',
          side: 'left',
          kicker: '🎄 WINTER EVENT · DECEMBER 1–31',
          title: 'The Winter Event<br><span>is here!</span>',
          sub: 'Open a gift every day in December 🎁 at the Christmas Tree',
          extra: '🎅 Santa Parade every :00 and :30 &nbsp;·&nbsp; 🚂 Holly Train &nbsp;·&nbsp; 👑 Royal Chest',
          pets: [...(WINTER_PETS || []), ...(ROYAL_PETS || [])].map((p) => p.name || p).slice(0, 6),
        });
      }
      return null;
    },
    onDone() {
      hideTitle();
      flash(0);
      scene.remove(root);
      geo.dispose();
      mats.forEach((m) => m.dispose());
      done();
    },
  });
}

// ---- 3. 🚂 Holly Train 到站 ----
function trainScene(ctx, done) {
  const { scene, camera, play, winter } = ctx;
  const S = HOLLY_STATION;
  const TX = S.trackX;
  const north = 6.5; // 北面隧道（同 hollyStation.js 一樣）
  const south = 42.2;
  const stop = S.z1 - 1.6;
  const DIST = 40; // 由隧道入面開出嚟
  const T0 = 0.4; // 火車開始郁
  const T1 = 7.6; // 停定
  const station = winter?.art?.hub?.station;
  const real = station?.train;
  const realVis = real?.visible;
  const train = buildHollyTrain();
  const clip = [new THREE.Plane(V(0, 0, 1), -(north + 0.2)), new THREE.Plane(V(0, 0, -1), south - 0.2)];
  train.traverse((o) => {
    if (!o.isMesh) return;
    const fix = (m) => Object.assign(m.clone(), { clippingPlanes: clip, clipShadows: true });
    o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
    o.onBeforeRender = (renderer) => (renderer.localClippingEnabled = true);
  });
  train.rotation.y = PI; // 車頭向 +z
  train.position.set(TX, 0.34, stop - DIST);
  scene.add(train);
  const puffs = puffPool(scene, 70);
  const chim = V(0, 0, 0);
  const zAt = (t) => stop - DIST * (1 - clamp01((t - T0) / (T1 - T0))) ** 2.2;
  let puffT = 0;
  let lastZ = train.position.z;
  // 鏡頭：遠景（望住北面隧道）→ 跟住火車行（喺月台邊）→ 停站：車頭前面低角度 → 拉遠：標題
  // 鏡頭：隧道口低角度（火車衝出嚟）→ 喺路軌同圍牆中間跟住車頭行 → 月台上面望住停定嘅車頭 → 升高拉遠：標題
  const P = V(0, 0, 0);
  const L = V(0, 0, 0);
  const startPath = makePath([{ a: 0, b: 2.6, keys: [[0, [30.2, 2.3, 18.5], [33.2, 2.4, 8]], [1, [30.0, 2.6, 17.5], [33.2, 2.2, 10]]] }]);
  // 拉遠：由西北面望住月台上蓋（北面站名牌）+ 停定嘅火車（2026-11-30 拆咗鐘樓，唔再對住佢）
  const endPath = makePath([{ a: 9.4, b: 13, keys: [[0, [25.5, 6.5, 17.5], [31.5, 2.2, 30]], [1, [21.5, 11, 12.5], [31.5, 1.8, 31]]] }]);
  let camZ = null;
  const path = (t) => {
    if (t < 2.6) return startPath(t);
    if (t < 9.4) {
      // 騎喺火車頂跟住佢行（望住鍋爐、煙囪同前面個站）；停站前慢慢停低
      const z = zAt(t);
      const want = z - 4.2 + (1 - smooth(clamp01((t - 2.6) / 4))) * -3; // 喺司機室上面（開頭後少少）
      camZ = camZ === null ? want : camZ + (want - camZ) * 0.2;
      const k = smooth(clamp01((t - 2.6) / 5));
      P.set(TX + 0.9 - k * 0.5, 6.4 - k * 0.7 + Math.sin(t * 1.7) * 0.05, camZ);
      L.set(TX - 0.6, 2.4, camZ + 11);
      return { p: P, l: L, shot: 1 };
    }
    return { ...endPath(t), shot: 2 };
  };
  play('whistle');
  playMovie(camera, {
    length: 13,
    className: 'cine',
    skipText: '⏭ Skip',
    shots: [],
    path,
    captions: [
      [0.3, '🔔 Ding ding! Can you hear that?'],
      [2.5, '🚂 The HOLLY TRAIN is arriving at the station!'],
      [7.6, '💨 Pssshhh…'],
      [9.4, ''],
    ],
    update(t, dt) {
      if (real) real.visible = false; // 真嘅火車先收埋（播完放返）
      const z = zAt(t);
      train.position.z = z;
      const speed = Math.abs(z - lastZ) / Math.max(dt, 1e-4);
      lastZ = z;
      train.userData.animate?.(t, speed);
      train.updateMatrixWorld(true);
      chim.copy(train.userData.chimney).applyMatrix4(train.matrixWorld);
      puffT -= dt;
      if (t > T0 && t < T1 && puffT <= 0 && chim.z > north) {
        puffT = 0.09;
        puffs.emit(chim, 1.3, 2.2);
      }
      if (t > T1 && once('stopSteam')) {
        for (let i = 0; i < 14; i++) puffs.emit(V(TX + (Math.random() - 0.5) * 3, 0.6, z - 2 - Math.random() * 6), 2.2, 0.8);
        for (let i = 0; i < 6; i++) puffs.emit(chim, 1.8, 2.5);
        play('poof');
      }
      if (t > T1 + 0.3 && t < 12 && puffT <= 0) {
        puffT = 0.6;
        puffs.emit(chim, 0.8, 1.6);
      }
      puffs.update(dt);
      if (t > 0.2 && once('bells')) play('sleighBells');
      if (t > 3.2 && once('bells2')) play('sleighBells');
      if (t > 6.2 && once('bells3')) play('sleighBells');
      if (t > 5.6 && once('whistle2')) play('whistle');
      if (t > 9.8 && once('title')) {
        play('cineSting');
        showTitle({
          theme: 'train',
          side: 'right', // 火車 + 上蓋喺左邊／中間，標題放右邊唔好遮住
          kicker: '🚂 EVERY HOUR AT :00 FOR 10 MINUTES',
          title: 'All aboard the<br><span>Holly Train!</span>',
          sub: 'Ride, dodge and trade at the villages 🏘️',
          extra: 'Board at the 🚉 Holly Train Station in the Christmas area',
        });
      }
      return null;
    },
    onDone() {
      hideTitle();
      puffs.dispose();
      scene.remove(train);
      if (real) real.visible = realVis || station?.isHere?.() || false;
      done();
    },
  });
}

// ---- 4. 🎅 Santa Parade（第一次見）：跟真嘅雪橇影 ----
function paradeScene(ctx, done) {
  const { camera, play, winter } = ctx;
  const P = winter.parade;
  const into0 = P.status().into;
  const lead = Math.max(0, -into0); // 仲有幾耐先起飛
  const LEN = lead + 12.5;
  const S = V(0, 0, 0);
  const S2 = V(0, 0, 0);
  const camP = V(SANTA_REST.x - 12, 4, SANTA_REST.z - 16);
  const camL = V(SANTA_REST.x, 1.3, SANTA_REST.z - 3);
  const tgtP = V(0, 0, 0);
  const tgtL = V(0, 0, 0);
  const ground = V(HUB.cx - 4, 1.7, HUB.cz + 4);
  let shot = 0;
  const path = (t, dt) => {
    const into = P.status().into;
    P.sleighAt(Math.max(0, into), S);
    if (P.sleigh) S.copy(P.sleigh.position);
    let k = 4;
    if (into < 0.6) {
      shot = 0;
      tgtP.set(SANTA_REST.x - 12 + t * 0.2, 4, SANTA_REST.z - 16 + t * 0.3); // 雪橇前面側邊：見到 Santa 同啲鹿
      tgtL.set(SANTA_REST.x, 1.3, SANTA_REST.z - 3);
    } else if (into < 6.5) {
      // 跟住起飛：喺雪橇後面側邊
      shot = 0;
      P.sleighAt(Math.min(into + 1.2, 100), S2);
      const dir = S2.clone().sub(S).setY(0);
      if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
      dir.normalize();
      const sideV = V(-dir.z, 0, dir.x);
      tgtP.copy(S).addScaledVector(dir, -9).addScaledVector(sideV, 5).add(V(0, 3.2, 0));
      tgtL.copy(S).addScaledVector(dir, 3).add(V(0, 0.8, 0));
      k = 3;
    } else {
      // 喺地上望上天：Santa 帶住鹿飛過
      if (shot !== 1) {
        shot = 1;
        camP.copy(ground);
        camL.copy(S);
      }
      tgtP.copy(ground).add(V(0, Math.min(3, (into - 6.5) * 0.4), 0));
      tgtL.copy(S);
      k = 5;
    }
    const a = 1 - Math.exp(-dt * k);
    if (t < 0.05) {
      camP.copy(tgtP);
      camL.copy(tgtL);
    } else {
      camP.lerp(tgtP, a);
      camL.lerp(tgtL, a);
    }
    return { p: camP, l: camL, shot };
  };
  playMovie(camera, {
    length: LEN,
    className: 'cine',
    skipText: '⏭ Skip',
    shots: [],
    path,
    captions: [
      [0.2, lead > 0.5 ? '🎅 Psst… Santa is getting ready…' : '🎅 Ho ho ho!'],
      [lead + 0.3, '🦌 Up, up and away! The SANTA PARADE is starting!'],
      [lead + 6.6, '🎁 Santa throws presents all over the Hub!'],
      [lead + 9.4, ''],
    ],
    update(t) {
      if (t > Math.max(0.1, lead - 0.4) && once('hoho')) play('hoho');
      if (t > lead + 0.2 && once('bells')) (play('sleighBells'), play('cineWhoosh'));
      if (t > lead + 4 && once('bells2')) play('sleighBells');
      if (t > lead + 9.5 && once('title')) {
        play('cineSting');
        showTitle({
          theme: 'xmas',
          kicker: '🎅 EVERY :00 AND :30',
          title: 'The Santa Parade!',
          sub: 'Run over the presents Santa drops to open them 🎁',
          extra: 'Talk to Santa at his sleigh for 🎄 Santa’s Track gifts',
        });
      }
      return null;
    },
    onDone() {
      hideTitle();
      done();
    },
  });
}

// ---- 5. 🌌 Season Pass：北極光標題卡（2D，蓋住 Season Pass 面板）----
function seasonCard(play, done) {
  let el = $('cine-season');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cine-season';
    document.body.appendChild(el);
  }
  const pets = ['Penguin Chick', 'Arctic Fox Kit', 'Luminous Cthulhu', 'Frostfall Phoenix'].filter((n) => findAnimal(n));
  const [a, b] = String(SEASON_NAME || 'SEASON 1: FROSTFALL').split(':');
  el.innerHTML = `<div class="cs-aurora"><i></i><i></i><i></i></div><div class="cs-snow"></div>
    <div class="cs-bar top"></div><div class="cs-bar bottom"></div>
    <div class="cs-card">
      <div class="ct-kicker">❄️ THE SEASON PASS IS HERE</div>
      <div class="cs-season">${a.trim()}</div>
      <h1 class="cs-name">${(b || '').trim() || 'FROSTFALL'}</h1>
      <p class="ct-sub">30 tiers of rewards · earn ⭐ Season XP from Challenges</p>
      <div class="ct-pets">${pets.map((n, i) => `<div class="ct-pet" style="--i:${i}">${petPic(n)}<b>${n}</b></div>`).join('')}</div>
    </div>
    <button class="cs-skip" type="button">⏭ Skip</button>`;
  el.hidden = false;
  el.classList.remove('show', 'out');
  void el.offsetWidth;
  el.classList.add('show');
  play('cineAurora');
  const t1 = setTimeout(() => play('cineSting'), 900);
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(t1);
    clearTimeout(t2);
    window.removeEventListener('keydown', onKey, true);
    el.classList.add('out');
    setTimeout(() => (el.hidden = true), 450);
    done();
  };
  const start = performance.now();
  const onKey = (e) => {
    if (performance.now() - start < 500) return;
    e.stopPropagation();
    e.preventDefault();
    end();
  };
  const t2 = setTimeout(end, 7000);
  window.addEventListener('keydown', onKey, true);
  el.onclick = () => performance.now() - start > 500 && end();
}

// ======================== 排隊 + 控制面板 ========================
export const CUTSCENES = [
  { id: 'tundra', emoji: '❄️', name: 'Winter Tundra launch' },
  { id: 'xmasTree', emoji: '🎄', name: 'Christmas Tree / Winter Event' },
  { id: 'hollyTrain', emoji: '🚂', name: 'Holly Train' },
  { id: 'parade', emoji: '🎅', name: 'Santa Parade' },
  { id: 'season', emoji: '🌌', name: 'Season Pass: Frostfall' },
];
// Issue #27 小朋友：「when you join theres too many cutscenes」→ 唔再一入遊戲就排隊播；每段片等嗰樣嘢第一次發生／第一次行埋去先播（見 ready）
const QUEUE = ['tundra', 'xmasTree', 'hollyTrain'];

export function createCutscenes(ctx) {
  const { state, save, play = () => {}, announce = () => {}, closePanel = () => {}, panelKind = () => null, isCalm = () => true, inHub = () => true, winter = null } = ctx;
  let running = null;
  let calmT = 0;
  let gap = 0;
  const seen = () => (state.cutscenesSeen ||= {});
  const isSeen = (id) => !!seen()[id];
  const winterOn = () => WINTER_EVENT_ON && !!winter?.on;
  const near = (x, z, d) => !!ctx.camera && Math.hypot(ctx.camera.position.x - x, ctx.camera.position.z - z) < d;
  const paradeIn = () => {
    if (!winterOn() || !winter.parade) return null;
    const ps = winter.parade.status();
    if (ps.into < 0) return -ps.into; // 控制面板「就嚟開始」
    if (ps.into < 1.2) return 0;
    return ps.next ? (ps.next - Date.now()) / 1000 : null;
  };
  const ready = {
    tundra: (o) => TUNDRA_ON && o.kingdomReady && /Enchanted Kingdom|Winter Tundra/.test(ctx.where?.() || ''),
    // ❄️ 第一次行入 Enchanted Kingdom／Winter Tundra
    // 🎄 第一次行近大聖誕樹；🚂 第一次行近火車站，或者喺 Hub 嗰陣第一班火車到站
    xmasTree: () => winterOn() && inHub() && near(WINTER_TREE.x, WINTER_TREE.z, (WINTER_TREE.plazaR || 8) + 9),
    hollyTrain: () => HOLLY_TRAIN_ON && winterOn() && !!winter.art?.hub && inHub() && (near(HOLLY_STATION.platformX, HOLLY_STATION.boardZ, 15) || !!winter.trainOpen?.()),
    parade: () => winterOn() && inHub() && (() => { const s = paradeIn(); return s !== null && s < 3.2 && s > 0.3 - 1.2; })(),
  };
  const SCENES = { tundra: tundraScene, xmasTree: treeScene, hollyTrain: trainScene, parade: paradeScene };
  const AFTER = {
    tundra: '❄️ The WINTER TUNDRA is open! Go to the Enchanted Kingdom and walk through the open palace gate!',
    xmasTree: '🎄 The Winter Event is here! Press E at the giant Christmas Tree to open today’s gift!',
    hollyTrain: '🚂 The Holly Train comes every hour at :00. Board it at the station!',
    parade: '🎁 Grab the presents Santa drops!',
  };

  // onDone：🎬 控制面板 Cutscenes 分頁（cutsceneGallery.js）播完／跳過之後叫
  function start(id, { replay = false, onDone = null } = {}) {
    if (running || movie.active || ctx.busy?.()) return false;
    if (id === 'season') return showSeason(replay, onDone);
    const fn = SCENES[id];
    if (!fn) return false;
    // 📱 Issue #30（小朋友：去聖誕樹、路軌就當機）：手機唔播 3D 公告片（要砌多一架火車／一隻恐龍、鏡頭飛過成個 Hub → 記憶體爆），淨係出公告字
    if (!replay && state.device === 'mobile') {
      seen()[id] = true;
      save();
      gap = GAP;
      if (AFTER[id]) announce(AFTER[id]);
      return true;
    }
    if (id === 'parade') {
      if (!winterOn() || !winter.parade) return false;
      if (replay) winter.parade.startIn(2.5); // 控制面板：開一場就嚟起飛嘅 Parade
    }
    if (id === 'hollyTrain' && !winter?.art?.hub) return false;
    running = id;
    const back = ctx.saveSpot?.();
    ctx.unlock?.();
    closePanel();
    const finish = () => {
      running = null;
      gap = GAP;
      calmT = 0;
      seen()[id] = true;
      save();
      ctx.restoreSpot?.(back);
      if (!replay && AFTER[id]) announce(AFTER[id]);
      if (onDone) onDone();
      else ctx.resume?.();
    };
    try {
      fn({ ...ctx, play }, finish);
    } catch (e) {
      console.warn('cutscene failed', id, e);
      if (movie.active) return true;
      finish();
    }
    return true;
  }
  function showSeason(replay, onDone = null) {
    if (!SEASON_ON && !replay) return false;
    running = 'season';
    seasonCard(play, () => {
      running = null;
      gap = 1;
      seen().season = true;
      save();
      onDone?.();
    });
    return true;
  }

  adminExtras.cutscenes = {
    list: () => CUTSCENES.map((c) => ({ ...c, seen: isSeen(c.id) })),
    play: (id) => {
      if (id === 'season') {
        if (SEASON_ON && ctx.openSeason) {
          closePanel();
          ctx.openSeason();
        }
        return start('season', { replay: true });
      }
      return start(id, { replay: true });
    },
    reset: () => {
      state.cutscenesSeen = {};
      save();
    },
    // 🎬 Issue #39 控制面板 Cutscenes 分頁：預覽（唔開 Season Pass 面板；播完叫 done）
    // 🎅 Parade：預覽完即刻收返嗰場假 Parade（唔會有禮物留低俾你執）
    preview: (id, done) => start(id, { replay: true, onDone: id === 'parade' ? () => { winter?.parade?.stop?.(); done(); } : done }),
    why: (id) => {
      if (id === 'season') return '';
      if (id === 'tundra') return '';
      if (!winterOn()) return 'Needs the Winter Event ON (Events tab)';
      if (id === 'hollyTrain' && !winter.art?.hub) return 'The Holly Train station is not here right now';
      return '';
    },
  };

  return {
    get running() {
      return running;
    },
    play: (id) => adminExtras.cutscenes.play(id),
    reset: () => adminExtras.cutscenes.reset(),
    list: () => adminExtras.cutscenes.list(),
    why: () => ({ calm: isCalm(), calmT, gap, inHub: inHub(), paradeIn: paradeIn(), ready: Object.fromEntries(QUEUE.map((q) => [q, !!ready[q]({ kingdomReady: true })])) }), // 測試：點解未播
    update(dt, o = {}) {
      if (running) return;
      // 🌌 第一次開 Season Pass：即刻播（面板開住都得）
      if (SEASON_ON && SEASON_KIND === 'winter' && !isSeen('season') && panelKind() === 'season' && !movie.active) {
        showSeason(false);
        return;
      }
      gap = Math.max(0, gap - dt);
      if (!isCalm()) {
        calmT = 0;
        return;
      }
      calmT += dt;
      if (calmT < CALM || gap > 0 || movie.active) return;
      if (!isSeen('parade') && ready.parade()) {
        start('parade');
        return;
      }
      // Parade 就嚟開始（20 秒內）：先唔好播其他片（費事撞埋一齊）
      const soon = !isSeen('parade') && inHub() && (() => { const s = paradeIn(); return s !== null && s < 20; })();
      if (soon) return;
      const id = QUEUE.find((q) => !isSeen(q) && ready[q](o));
      if (id) start(id);
    },
  };
}
