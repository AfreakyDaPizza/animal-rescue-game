// 🛷 SANTA DRIVER（Issue #33 小遊戲之三，小朋友：「the Santa driver reel avoid the bad stuff and at then end the further you get
//   the better stuff you get」）
// - 喺 Hub 嘅大圓場入面：Santa 架雪橇沿住 3 條圓形跑道（lane）一路兜圈，越行越快
// - A／D 或者 ← →（手機：◀ ▶）轉跑道；閃 ⚫ 煤炭、💚 Grinch 陷阱、⛄ 壞雪人；執 🎁 禮物（+SD_GIFT_M 米）
// - 撞到 = 冇咗 1 粒 ❤️（SD_HEARTS），冇晒 = 完；行得越遠名次越好（SD_PLACES：米數 → 第幾名 → 獎）
// - 玩緊：玩家坐喺雪橇上面（xmasGames 嘅 lockMove，main.js 唔郁 WASD）；冇人玩：雪橇自己兜圈閃嘢（示範）
// 用法同 snowballFight.js（xmasGames.js）

import * as THREE from 'three';
import { M, GLOW, add, box, rbox, buildSleigh, buildPresent } from './winterModels.js';

export const SD_HEARTS = 3;
export const SD_START_SPEED = 6; // 米／秒
export const SD_MAX_SPEED = 15;
export const SD_SPEED_UP = 0.12; // 每秒快幾多
export const SD_GIFT_M = 25; // 執一份禮物 = 當行咗幾多米
export const SD_PLACES = [1500, 800, 350]; // ≥ 1500 米 = 第 1、≥ 800 = 第 2、≥ 350 = 第 3，其他 = 第 4
const PI = Math.PI;

const CSS = `
#sd-hud { position: fixed; inset: 0; z-index: 25; pointer-events: none; font: 800 16px/1.2 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #fff; text-shadow: 0 2px 3px rgba(0,0,0,0.6); }
#sd-hud .top { position: absolute; top: calc(12px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; width: max-content; max-width: 96vw; }
#sd-hud .top span { padding: 6px 14px; border-radius: 999px; background: rgba(183, 28, 28, 0.92); border: 3px solid #ffd54f; white-space: nowrap; }
#sd-hud .goal { position: absolute; top: calc(60px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); font-size: 14px; padding: 4px 12px; border-radius: 999px; background: rgba(0,0,0,0.45); white-space: nowrap; }
#sd-hud .big { position: absolute; top: 30%; left: 50%; transform: translate(-50%, -50%); font-size: clamp(28px, 6vw, 60px); text-align: center; white-space: nowrap; }
#sd-hud .btn { position: absolute; bottom: calc(24px + env(safe-area-inset-bottom, 0px)); width: 92px; height: 92px; border-radius: 50%; display: none; align-items: center; justify-content: center; font-size: 40px; color: #fff;
  background: radial-gradient(circle at 40% 35%, #ff5252, #b71c1c); border: 4px solid #fff; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; }
#sd-hud .btn.l { left: calc(22px + env(safe-area-inset-left, 0px)); }
#sd-hud .btn.r { right: calc(22px + env(safe-area-inset-right, 0px)); background: radial-gradient(circle at 40% 35%, #66bb6a, #1b5e20); }
body.mobile #sd-hud .btn { display: flex; }
body.in-santa-driver #touch-ui { display: none !important; }
#sd-hurt { position: fixed; inset: 0; z-index: 6; pointer-events: none; opacity: 0; transition: opacity 0.15s; background: radial-gradient(ellipse at center, rgba(255,0,0,0) 45%, rgba(255,40,0,0.45) 80%, rgba(140,0,0,0.8) 100%); }
`;

function obstacle(kind) {
  const g = new THREE.Group();
  if (kind === 'coal') {
    for (let i = 0; i < 4; i++) add(g, new THREE.DodecahedronGeometry(0.32, 0), M(0x212121, { roughness: 0.9 }), (i % 2) * 0.4 - 0.2, 0.3 + (i > 1 ? 0.35 : 0), (i > 1 ? 0 : 0.2) - 0.1);
    add(g, new THREE.SphereGeometry(0.12, 6, 5), GLOW(0xff6d00, 1.4), 0, 0.55, 0.3, false);
  } else if (kind === 'grinch') {
    add(g, rbox(0.9, 0.9, 0.9, 0.2), M(0x558b2f), 0, 0.45, 0);
    add(g, box(0.92, 0.12, 0.92), M(0xc6ff00, { emissive: 0x76ff03, emissiveIntensity: 0.5 }), 0, 0.92, 0, false);
    for (const s of [-1, 1]) add(g, box(0.12, 0.12, 0.05), GLOW(0xffeb3b, 1.5), s * 0.2, 0.6, 0.46, false);
  } else {
    // ⛄ 壞雪人（紅眼）
    add(g, new THREE.SphereGeometry(0.5, 12, 10), M(0xf4f9ff), 0, 0.5, 0);
    add(g, new THREE.SphereGeometry(0.36, 12, 10), M(0xf4f9ff), 0, 1.18, 0);
    for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.06, 6, 5), GLOW(0xff1744, 2), s * 0.12, 1.25, 0.32, false);
    add(g, box(0.5, 0.08, 0.5), M(0x212121), 0, 1.5, 0, false);
    add(g, box(0.32, 0.3, 0.32), M(0x212121), 0, 1.68, 0, false);
  }
  return g;
}

export function createSantaDriver({ root, camera, play = () => {}, popup = () => {}, field, place }) {
  const F = field;
  const LANES = [F.r - 2.3, F.r - 4.4, F.r - 6.5]; // 0 = 外圈（向前行嘅左手邊）
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.appendChild(css);
  const hud = document.createElement('div');
  hud.id = 'sd-hud';
  hud.hidden = true;
  hud.innerHTML = '<div class="top"></div><div class="goal"></div><div class="big"></div><button class="btn l">◀</button><button class="btn r">▶</button>';
  document.body.appendChild(hud);
  const hurt = document.createElement('div');
  hurt.id = 'sd-hurt';
  document.body.appendChild(hurt);

  const group = new THREE.Group();
  group.visible = false;
  root.add(group);
  // 跑道：3 條白色虛線圈
  for (let i = 0; i <= LANES.length; i++) {
    const r = i === 0 ? LANES[0] + 1.05 : i === LANES.length ? LANES[LANES.length - 1] - 1.05 : (LANES[i - 1] + LANES[i]) / 2;
    for (let k = 0; k < 40; k++) {
      if (i > 0 && i < LANES.length && k % 2) continue;
      const a = (k / 40) * PI * 2;
      const d = add(group, box(0.18, 0.04, (2 * PI * r) / 40 - 0.15), M(i === 0 || i === LANES.length ? 0xe53935 : 0xffffff), F.x + Math.cos(a) * r, 0.1, F.z + Math.sin(a) * r, false);
      d.rotation.y = -a;
    }
  }
  // 中間：大禮物堆（終點樣）
  for (let i = 0; i < 5; i++) {
    const p = buildPresent(i);
    p.position.set(F.x + Math.cos(i * 1.3) * 0.9, 0, F.z + Math.sin(i * 1.3) * 0.9);
    p.scale.setScalar(1.3);
    group.add(p);
  }

  const sleigh = buildSleigh();
  sleigh.scale.setScalar(0.5);
  group.add(sleigh);

  const items = []; // { m, kind, a, lane, good }
  let st = null; // { t, a, lane, laneF, speed, dist, hearts, inv, demo, done, spawnA }
  function clearItems() {
    items.splice(0).forEach((o) => o.m.removeFromParent());
  }
  function spawnAhead() {
    // 前面 120°–200° 嘅位放嘢（未有嘢嘅格）
    while (st.spawnA < st.a + PI * 1.1) {
      st.spawnA += 0.55 + Math.random() * 0.35 - Math.min(0.25, st.speed * 0.01);
      const free = Math.floor(Math.random() * 3);
      for (let l = 0; l < 3; l++) {
        if (l === free) {
          if (Math.random() < 0.4) addItem('gift', st.spawnA, l);
          continue;
        }
        if (Math.random() < 0.55) addItem(['coal', 'grinch', 'snowman'][Math.floor(Math.random() * 3)], st.spawnA, l);
      }
    }
  }
  function addItem(kind, a, lane) {
    const m = kind === 'gift' ? buildPresent(Math.floor(Math.random() * 6)) : obstacle(kind);
    if (kind === 'gift') m.scale.setScalar(0.8);
    const r = LANES[lane];
    m.position.set(F.x + Math.cos(a) * r, 0, F.z + Math.sin(a) * r);
    m.rotation.y = -a;
    group.add(m);
    items.push({ m, kind, a, lane, good: kind === 'gift' });
  }
  const steer = (d) => {
    if (!st || st.done || st.demo || st.t < 0) return;
    st.lane = Math.max(0, Math.min(2, st.lane + d));
    play('swoosh');
  };
  // ◀ = 左 = 外圈（lane 0）
  window.addEventListener('keydown', (e) => {
    if (!st || st.demo) return;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') steer(-1);
    if (e.code === 'KeyD' || e.code === 'ArrowRight') steer(1);
  });
  hud.querySelector('.l').addEventListener('pointerdown', (e) => (e.preventDefault(), steer(-1)));
  hud.querySelector('.r').addEventListener('pointerdown', (e) => (e.preventDefault(), steer(1)));

  let bigT = 0;
  const big = (t, s = 1.6) => {
    hud.querySelector('.big').textContent = t;
    bigT = s;
  };
  const placeFor = (m) => {
    const i = SD_PLACES.findIndex((x) => m >= x);
    return i < 0 ? SD_PLACES.length + 1 : i + 1;
  };
  function reset(demo) {
    clearItems();
    st = { t: demo ? 0 : -3, a: 0, lane: 1, laneF: 1, speed: SD_START_SPEED, dist: 0, hearts: SD_HEARTS, inv: 0, demo, done: false, spawnA: 0.9 };
    spawnAhead();
  }
  const seat = new THREE.Vector3();

  return {
    id: 'driver',
    name: 'Santa Driver',
    emoji: '🛷',
    how: 'Drive Santa\'s sleigh! A / D (or ◀ ▶) to switch lanes, dodge coal, Grinch traps and bad snowmen, grab 🎁. The further you go, the better the prize!',
    arrive: { x: F.x - LANES[1], z: F.z, rotY: 0 },
    lockMove: () => !!st && !st.demo,
    show(on) {
      group.visible = on;
      if (!on) this.stop();
    },
    demo() {
      group.visible = true;
      hud.hidden = true;
      reset(true);
    },
    start() {
      group.visible = true;
      hud.hidden = false;
      document.body.classList.add('in-santa-driver');
      reset(false);
      big('3', 1);
    },
    stop() {
      st = null;
      hud.hidden = true;
      document.body.classList.remove('in-santa-driver');
    },
    click() {},
    skip: (sec) => st && (st.dist += sec * 20),
    update(dt, time) {
      if (!st) return null;
      const prevT = st.t;
      st.t += dt;
      if (prevT < 0 && Math.ceil(-st.t) !== Math.ceil(-prevT)) {
        big(st.t >= 0 ? '🛷 GO! 🛷' : String(Math.ceil(-st.t)), 1);
        play(st.t >= 0 ? 'whistle' : 'click');
      }
      bigT -= dt;
      if (bigT <= 0) hud.querySelector('.big').textContent = '';
      const moving = st.t >= 0 && !st.done;
      if (moving) {
        st.speed = Math.min(SD_MAX_SPEED, st.speed + SD_SPEED_UP * dt * (st.demo ? 0 : 1));
        st.a += (st.speed / LANES[1]) * dt;
        st.dist += st.speed * dt;
        spawnAhead();
      }
      // 示範：自己閃（睇前面有冇嘢）
      if (st.demo) {
        const ahead = items.filter((o) => !o.good && o.a > st.a && o.a - st.a < 0.7);
        if (ahead.some((o) => o.lane === st.lane)) {
          const ok = [0, 1, 2].filter((l) => !ahead.some((o) => o.lane === l));
          if (ok.length) st.lane = ok.sort((x, y) => Math.abs(x - st.lane) - Math.abs(y - st.lane))[0];
        }
      }
      st.laneF += (st.lane - st.laneF) * Math.min(1, dt * 9);
      const r = LANES[0] + (LANES[2] - LANES[0]) * (st.laneF / 2);
      const x = F.x + Math.cos(st.a) * r;
      const z = F.z + Math.sin(st.a) * r;
      // 雪橇向住行嘅方向（切線 = (-sin, cos)）；模型向 -z
      const dirX = -Math.sin(st.a);
      const dirZ = Math.cos(st.a);
      sleigh.position.set(x, 0.15 + Math.sin(time * 8) * 0.04, z);
      sleigh.rotation.set(0, Math.atan2(-dirX, -dirZ), (st.lane - st.laneF) * 0.25);
      sleigh.userData.rest?.(time);
      // 撞嘢
      st.inv = Math.max(0, st.inv - dt);
      for (let i = items.length - 1; i >= 0; i--) {
        const o = items[i];
        if (o.a < st.a - 0.6) {
          o.m.removeFromParent();
          items.splice(i, 1);
          continue;
        }
        if (!moving || Math.abs(o.a - st.a) > 0.09 || o.lane !== Math.round(st.laneF)) continue;
        o.m.removeFromParent();
        items.splice(i, 1);
        if (o.good) {
          st.dist += SD_GIFT_M;
          if (!st.demo) {
            play('coin');
            big(`🎁 +${SD_GIFT_M} m`, 0.7);
          }
        } else if (st.inv <= 0 && !st.demo) {
          st.hearts -= 1;
          st.inv = 1.4;
          play('ouch');
          hurt.style.opacity = '1';
          setTimeout(() => (hurt.style.opacity = '0'), 250);
        }
      }
      if (st.demo) {
        if (st.a > PI * 40) reset(true);
        return null;
      }
      // 玩家坐喺雪橇（鏡頭望前面）
      seat.set(x, 0, z);
      place?.(seat.x, seat.z, Math.atan2(-dirX, -dirZ));
      const nextGoal = SD_PLACES.slice().reverse().find((m) => st.dist < m);
      hud.querySelector('.top').innerHTML = `<span>${'❤️'.repeat(Math.max(0, st.hearts))}${'🖤'.repeat(SD_HEARTS - Math.max(0, st.hearts))}</span><span>🛷 ${Math.floor(st.dist)} m</span><span>⚡ ${Math.round(st.speed * 3.6)} km/h</span>`;
      hud.querySelector('.goal').textContent = nextGoal ? `🏅 Next prize at ${nextGoal} m` : '🏆 TOP PRIZE reached! Keep going!';
      if (st.hearts <= 0 && !st.done) {
        st.done = true;
        const placeN = placeFor(st.dist);
        big(placeN === 1 ? `🏆 ${Math.floor(st.dist)} m! 🏆` : `💥 Crash! ${Math.floor(st.dist)} m`, 4);
        return { place: placeN, players: SD_PLACES.length + 1, score: Math.floor(st.dist), byDistance: true };
      }
      return null;
    },
  };
}
