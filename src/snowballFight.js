// ❄️ SNOWBALL FIGHT（Issue #33 小遊戲之一，小朋友：「the snowball fight which you spawn in a snow battle field
//   collect snowballs and throw it to the bots (the bots are quite good)」）
// - 你 + SB_BOTS 個機械人（戴頸巾嘅細路公仔），SB_SECONDS 秒；擲中人 = +1 分，最高分贏
// - 雪球要執：地上發光嘅雪球堆（行過 = +SB_PILE_BALLS），一開始有 SB_START_BALLS 粒
// - Click（手機：❄️ THROW 掣）= 向住準星擲；雪球有拋物線，撞到雪堡會散
// - 機械人：搵掩護、追人、會計提前量（所以「quite good」），但有少少手震
// 用法（xmasGames.js）：createSnowballFight({ root, scene, camera, play, popup, field })
//   → { id, name, emoji, how, start(), update(dt, time, pos) → null 或者 { place, players, score }, click(), stop() }

import * as THREE from 'three';
import { colliders } from './world.js';
import { M, GLOW, add, box, rbox, seeded } from './winterModels.js';

export const SB_SECONDS = 90;
export const SB_BOTS = 5;
export const SB_START_BALLS = 6;
export const SB_PILE_BALLS = 6;
export const SB_MAX_BALLS = 20;
const SPEED = 26; // 雪球速度（米／秒）
const GRAV = 13;
const BOT_SPEED = 5.4;
const BOT_NAMES = ['Elfie', 'Frosty Fred', 'Jingle Jo', 'Pip', 'Snowy Sam'];
const BOT_COLS = [0x2e7d32, 0x1565c0, 0x8e24aa, 0xef6c00, 0xc62828];
const $ = (id) => document.getElementById(id);

const CSS = `
#sb-hud { position: fixed; inset: 0; z-index: 25; pointer-events: none; font: 800 16px/1.2 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #fff; text-shadow: 0 2px 3px rgba(0,0,0,0.6); }
#sb-hud .top { position: absolute; top: calc(12px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); display: flex; gap: 8px; }
#sb-hud .top span { padding: 6px 14px; border-radius: 999px; background: rgba(13, 52, 110, 0.9); border: 3px solid #b3e5fc; white-space: nowrap; }
#sb-hud .board { position: absolute; top: calc(64px + env(safe-area-inset-top, 0px)); right: 14px; min-width: 170px; padding: 8px 12px; border-radius: 14px; background: rgba(10, 30, 60, 0.75); border: 2px solid #b3e5fc; font-size: 14px; }
#sb-hud .board div { display: flex; justify-content: space-between; gap: 12px; }
#sb-hud .board .me { color: #ffeb3b; }
#sb-hud .big { position: absolute; top: 30%; left: 50%; transform: translate(-50%, -50%); font-size: clamp(28px, 6vw, 60px); text-align: center; white-space: nowrap; }
#sb-hud .throw { position: absolute; right: calc(24px + env(safe-area-inset-right, 0px)); bottom: calc(150px + env(safe-area-inset-bottom, 0px)); width: 96px; height: 96px; border-radius: 50%; display: none; align-items: center; justify-content: center; font-size: 18px; pointer-events: auto; touch-action: none;
  background: radial-gradient(circle at 40% 35%, #81d4fa, #0277bd); border: 4px solid #fff; }
body.mobile #sb-hud .throw { display: flex; }
#sb-splat { position: fixed; inset: 0; z-index: 6; pointer-events: none; opacity: 0; transition: opacity 0.3s; background: radial-gradient(circle at 50% 50%, rgba(255,255,255,0) 30%, rgba(240,248,255,0.85) 75%); }
`;

export function buildKid(color, rand) {
  const g = new THREE.Group();
  const skin = M([0xffcc99, 0xe0ac69, 0x8d5524, 0xf1c27d][Math.floor(rand() * 4)]);
  const coat = M(color, { roughness: 0.7 });
  const dark = M(0x263238);
  const legs = [-1, 1].map((s) => {
    const l = add(g, box(0.32, 0.7, 0.34), dark, s * 0.2, 0.35, 0);
    l.geometry.translate(0, 0, 0);
    return l;
  });
  add(g, rbox(0.9, 0.85, 0.55), coat, 0, 1.12, 0);
  const arms = [-1, 1].map((s) => {
    const p = new THREE.Group();
    p.position.set(s * 0.58, 1.45, 0);
    const a = new THREE.Mesh(box(0.26, 0.72, 0.28), coat);
    a.position.y = -0.32;
    a.castShadow = true;
    p.add(a);
    const mit = new THREE.Mesh(box(0.28, 0.2, 0.3), M(0xfafafa));
    mit.position.y = -0.72;
    p.add(mit);
    g.add(p);
    return p;
  });
  add(g, rbox(0.62, 0.6, 0.6), skin, 0, 1.88, 0);
  for (const s of [-1, 1]) add(g, box(0.09, 0.11, 0.04), dark, s * 0.14, 1.93, 0.31, false);
  add(g, box(0.96, 0.18, 0.62), M(0xfafafa), 0, 1.53, 0, false); // 頸巾
  add(g, rbox(0.66, 0.3, 0.66), coat, 0, 2.25, 0); // 冷帽
  add(g, new THREE.SphereGeometry(0.15, 8, 6), M(0xfafafa), 0, 2.48, 0, false);
  return { g, legs, arms };
}

export function createSnowballFight({ root, scene, camera, play = () => {}, popup = () => {}, field }) {
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.appendChild(css);
  const hud = document.createElement('div');
  hud.id = 'sb-hud';
  hud.hidden = true;
  hud.innerHTML = '<div class="top"></div><div class="board"></div><div class="big"></div><button class="throw">❄️<br>THROW</button>';
  document.body.appendChild(hud);
  const splat = document.createElement('div');
  splat.id = 'sb-splat';
  document.body.appendChild(splat);
  const rand = seeded(1225);
  const F = field;

  // ---- 場地：雪堡（幾幅矮雪牆）+ 雪球堆 ----
  const group = new THREE.Group();
  root.add(group);
  const snowM = M(0xeef6ff, { roughness: 0.9 });
  const iceM = M(0xb3e5fc, { roughness: 0.4 });
  const forts = [];
  const fortCols = [];
  const fortAt = (x, z, w, rot) => {
    const h = 1.25;
    const m = add(group, rbox(w, h, 0.9, 0.25), snowM, F.x + x, h / 2, F.z + z);
    m.rotation.y = rot;
    add(group, rbox(w + 0.1, 0.18, 1.0, 0.4), iceM, F.x + x, h, F.z + z, false).rotation.y = rot;
    forts.push({ x: F.x + x, z: F.z + z, w, h, rot });
    const n = Math.ceil(w / 0.9);
    for (let i = 0; i <= n; i++) {
      const t = (i / n - 0.5) * w;
      fortCols.push({ x: F.x + x + Math.cos(rot) * t, z: F.z + z - Math.sin(rot) * t, r: 0.5 }); // 輪到呢個遊戲先加（show）
    }
  };
  const FORTS = [[0, 0, 3.4, 0], [-5.2, -4.6, 2.6, 0.7], [5.2, -4.6, 2.6, -0.7], [-5.2, 4.6, 2.6, -0.7], [5.2, 4.6, 2.6, 0.7]]; // Hub 入面嘅細啲場（r 10.5）
  function PI2() {
    return Math.PI / 2;
  }
  const K = F.r / 10.5; // 場大咗：雪堡、雪球堆跟住散開（Issue #33）
  for (const [x, z, w, r] of FORTS) fortAt(x * K, z * K, w * Math.min(K, 1.6), r);
  const EXTRA = K > 1.6 ? [[-8, -12, 3, 0.3], [8, 12, 3, 0.3], [12, -2, 3, 1.3], [-12, 2, 3, 1.3]] : []; // 大場：多幾個雪堡
  for (const [x, z, w, r] of EXTRA) fortAt(x * K, z * K, w * 1.4, r);
  const PILES = [[-2.6, -2.6], [2.6, 2.6], [-2.6, 2.6], [2.6, -2.6], [0, -7.5], [0, 7.5], [-7.5, 0], [7.5, 0]];
  const pileGlow = GLOW(0xb3e5fc, 0.8);
  const piles = PILES.map(([x0, z0]) => {
    const x = x0 * K;
    const z = z0 * K;
    const m = new THREE.Group();
    m.position.set(F.x + x, 0, F.z + z);
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), i < 1 ? pileGlow : snowM);
      b.position.set(Math.cos(i * 1.3) * (i ? 0.35 : 0), 0.2 + (i ? 0 : 0.3), Math.sin(i * 1.3) * (i ? 0.35 : 0));
      m.add(b);
    }
    group.add(m);
    return { m, x: F.x + x, z: F.z + z, back: 0 };
  });

  // ---- 機械人 ----
  const bots = BOT_COLS.slice(0, SB_BOTS).map((c, i) => {
    const k = buildKid(c, rand);
    group.add(k.g);
    return { ...k, name: BOT_NAMES[i], score: 0, x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, cd: 0, stun: 0, walk: 0, throwT: 0 };
  });
  const me = { name: 'You', score: 0 };

  // ---- 雪球 ----
  const ballGeo = new THREE.SphereGeometry(0.17, 10, 8);
  const ballMat = M(0xffffff, { roughness: 0.6 });
  const balls = []; // { m, p, v, owner }
  const puffs = [];
  function throwBall(owner, from, vel) {
    const m = new THREE.Mesh(ballGeo, ballMat);
    m.position.copy(from);
    group.add(m);
    balls.push({ m, v: vel.clone(), owner, life: 3 });
  }
  function puff(p) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    m.position.copy(p);
    group.add(m);
    puffs.push({ m, t: 0 });
  }
  const hitsFort = (p) =>
    forts.some((f) => {
      if (p.y > f.h + 0.05) return false;
      const dx = p.x - f.x;
      const dz = p.z - f.z;
      const lx = dx * Math.cos(f.rot) - dz * Math.sin(f.rot);
      const lz = dx * Math.sin(f.rot) + dz * Math.cos(f.rot);
      return Math.abs(lx) < f.w / 2 + 0.1 && Math.abs(lz) < 0.55;
    });

  let state = null; // { t, ammo, done, endT }
  const mePos = new THREE.Vector3();
  const meVel = new THREE.Vector3();
  const lastMe = new THREE.Vector3();

  function aimAt(from, target, tv) {
    const d = from.distanceTo(target);
    const t = d / SPEED;
    const p = target.clone().addScaledVector(tv, t * 0.9);
    p.x += (Math.random() - 0.5) * 1.2;
    p.z += (Math.random() - 0.5) * 1.2;
    const dir = p.sub(from);
    const flat = Math.hypot(dir.x, dir.z);
    const tt = flat / SPEED;
    return new THREE.Vector3((dir.x / flat) * SPEED, dir.y / tt + 0.5 * GRAV * tt, (dir.z / flat) * SPEED);
  }
  function pickSpot(b) {
    // 去一個雪堡後面（遠離最近嘅敵人）或者隨機位
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * (F.r - 1.8);
      const x = F.x + Math.cos(a) * r;
      const z = F.z + Math.sin(a) * r;
      if (!forts.some((f) => Math.hypot(f.x - x, f.z - z) < 1.4)) {
        b.tx = x;
        b.tz = z;
        return;
      }
    }
  }

  function scores() {
    return [me, ...bots].map((p) => ({ name: p.name, score: p.score, me: p === me })).sort((a, b) => b.score - a.score || (a.me ? 1 : b.me ? -1 : 0)); // 同分：機械人排前
  }
  function renderHud() {
    const left = Math.max(0, SB_SECONDS - state.t);
    hud.querySelector('.top').innerHTML = `<span>⏱️ ${Math.ceil(left)}s</span><span>❄️ ${state.ammo} snowballs</span><span>🎯 ${me.score} hits</span>`;
    hud.querySelector('.board').innerHTML = scores().map((s, i) => `<div class="${s.me ? 'me' : ''}"><span>${i + 1}. ${s.name}</span><b>${s.score}</b></div>`).join('');
  }
  let bigT = 0;
  const big = (t, s = 1.6) => {
    hud.querySelector('.big').textContent = t;
    bigT = s;
  };

  function click() {
    if (!state || state.done || state.t < 0) return;
    if (state.ammo <= 0) {
      play('wrong');
      big('❄️ No snowballs! Grab a glowing pile', 1.2);
      return;
    }
    state.ammo -= 1;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const from = camera.position.clone().addScaledVector(dir, 0.7);
    from.y -= 0.15;
    throwBall(me, from, dir.multiplyScalar(SPEED).add(new THREE.Vector3(0, 2.2, 0)));
    play('swoosh');
  }
  hud.querySelector('.throw').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    click();
  });

  return {
    id: 'snowball',
    name: 'Snowball Fight',
    emoji: '❄️',
    how: `Grab glowing snowball piles and throw them at the bots! Most hits in ${SB_SECONDS} seconds wins.`,
    arrive: { x: F.x - F.r + 10, z: F.z + 1.5, rotY: -Math.PI / 2 }, // 西邊入場，望住場中間（+x）
    // 冇人玩嗰陣：機械人自己打（Hub 見到）
    // 輪到／唔輪到呢個遊戲：雪堡 + 機械人收埋，雪堡唔再擋路
    show(on) {
      group.visible = on;
      for (const c of fortCols) {
        const i = colliders.indexOf(c);
        if (on && i < 0) colliders.push(c);
        if (!on && i >= 0) colliders.splice(i, 1);
      }
      if (!on) this.stop();
    },
    demo() {
      this.start(true);
    },
    start(demo = false) {
      hud.hidden = demo;
      me.score = 0;
      bots.forEach((b, i) => {
        const a = (i / bots.length) * Math.PI * 2 + 0.4;
        b.x = F.x + Math.cos(a) * (F.r * 0.72);
        b.z = F.z + Math.sin(a) * (F.r * 0.72);
        b.score = 0;
        b.cd = 2 + Math.random() * 2;
        b.stun = 0;
        pickSpot(b);
      });
      piles.forEach((p) => ((p.back = 0), (p.m.visible = true)));
      balls.splice(0).forEach((b) => group.remove(b.m));
      state = demo ? { t: 0, ammo: 0, done: false, demo: true } : { t: -3, ammo: SB_START_BALLS, done: false };
      lastMe.copy(camera.position);
      if (!demo) big('3', 1);
    },
    stop() {
      state = null;
      hud.hidden = true;
      balls.splice(0).forEach((b) => group.remove(b.m));
      puffs.splice(0).forEach((p) => group.remove(p.m));
    },
    click,
    skip: (sec) => state && (state.t += sec), // 測試
    update(dt, time) {
      if (!state) return null;
      const prevT = state.t;
      state.t += dt;
      if (state.demo) state.t = Math.min(state.t, 1); // 示範：永遠唔完
      if (prevT < 0) {
        if (Math.ceil(-state.t) !== Math.ceil(-prevT)) {
          big(state.t >= 0 ? '❄️ GO! ❄️' : String(Math.ceil(-state.t)), 1);
          play(state.t >= 0 ? 'whistle' : 'click');
        }
      }
      bigT -= dt;
      if (bigT <= 0) hud.querySelector('.big').textContent = '';
      // 你嘅位 + 速度（機械人計提前量）
      mePos.set(camera.position.x, camera.position.y - 0.6, camera.position.z);
      meVel.copy(mePos).sub(lastMe).divideScalar(Math.max(dt, 1e-3));
      if (meVel.length() > 12) meVel.set(0, 0, 0);
      lastMe.copy(mePos);
      const live = state.demo || (state.t >= 0 && state.t < SB_SECONDS);
      const playing = !state.demo;
      // 執雪球
      for (const p of piles) {
        if (p.back > 0) {
          p.back -= dt;
          if (p.back <= 0) p.m.visible = true;
          continue;
        }
        p.m.children[0].position.y = 0.5 + Math.sin(time * 3) * 0.08;
        if (playing && live && Math.hypot(mePos.x - p.x, mePos.z - p.z) < 1.7 && state.ammo < SB_MAX_BALLS) {
          state.ammo = Math.min(SB_MAX_BALLS, state.ammo + SB_PILE_BALLS);
          p.back = 8;
          p.m.visible = false;
          play('coin');
        }
      }
      // 機械人
      const targets = [...(playing ? [{ who: me, p: mePos, v: meVel }] : []), ...bots.map((b) => ({ who: b, p: new THREE.Vector3(b.x, 1.2, b.z), v: new THREE.Vector3(b.vx, 0, b.vz) }))];
      for (const b of bots) {
        b.stun = Math.max(0, b.stun - dt);
        const dx = b.tx - b.x;
        const dz = b.tz - b.z;
        const d = Math.hypot(dx, dz);
        const sp = live && b.stun <= 0 ? BOT_SPEED : 0;
        if (d < 0.8 || Math.random() < dt * 0.15) pickSpot(b);
        b.vx = d > 0.01 ? (dx / d) * sp : 0;
        b.vz = d > 0.01 ? (dz / d) * sp : 0;
        let nx = b.x + b.vx * dt;
        let nz = b.z + b.vz * dt;
        if (forts.some((f) => Math.hypot(f.x - nx, f.z - nz) < f.w / 2 + 0.2 && hitsFort({ x: nx, y: 0.5, z: nz }))) {
          nx = b.x;
          nz = b.z;
          pickSpot(b);
        }
        b.x = nx;
        b.z = nz;
        b.walk += sp * dt * 2.2;
        b.g.position.set(b.x, 0, b.z);
        b.legs[0].rotation.x = Math.sin(b.walk) * 0.6;
        b.legs[1].rotation.x = -Math.sin(b.walk) * 0.6;
        // 搵目標（最近、睇唔睇到唔理）
        let best = null;
        let bestD = 30;
        for (const t of targets) {
          if (t.who === b) continue;
          const td = Math.hypot(t.p.x - b.x, t.p.z - b.z) + (t.who === me ? -4 : 0); // 鍾意擲你多啲
          if (td < bestD) {
            bestD = td;
            best = t;
          }
        }
        if (best) b.g.rotation.y = Math.atan2(best.p.x - b.x, best.p.z - b.z);
        else if (sp) b.g.rotation.y = Math.atan2(b.vx, b.vz);
        b.throwT = Math.max(0, b.throwT - dt);
        b.arms[1].rotation.x = b.throwT > 0 ? -2.6 + (0.35 - b.throwT) * 8 : Math.sin(b.walk) * 0.5;
        b.arms[0].rotation.x = -Math.sin(b.walk) * 0.5;
        b.cd -= dt;
        if (live && best && b.cd <= 0 && b.stun <= 0) {
          b.cd = 1.3 + Math.random() * 1.2;
          b.throwT = 0.35;
          const from = new THREE.Vector3(b.x, 1.9, b.z);
          throwBall(b, from, aimAt(from, best.p, best.v));
        }
      }
      // 雪球飛
      for (let i = balls.length - 1; i >= 0; i--) {
        const s = balls[i];
        s.v.y -= GRAV * dt;
        s.m.position.addScaledVector(s.v, dt);
        s.life -= dt;
        const p = s.m.position;
        let gone = p.y < 0.05 || s.life <= 0 || hitsFort(p) || Math.hypot(p.x - F.x, p.z - F.z) > F.r - 0.2; // 撞到圍牆
        if (!gone) {
          for (const b of bots) {
            if (b === s.owner) continue;
            if (Math.hypot(p.x - b.x, p.z - b.z) < 0.65 && p.y < 2.5) {
              gone = true;
              if (live) s.owner.score += 1;
              b.stun = 0.7;
              if (s.owner === me) {
                play('hit');
                popup(`🎯 SPLAT! You hit ${b.name}!`);
              }
              break;
            }
          }
          if (!gone && playing && s.owner !== me && Math.hypot(p.x - mePos.x, p.z - mePos.z) < 0.6 && p.y < camera.position.y + 0.3) {
            gone = true;
            if (live) s.owner.score += 1;
            splat.style.opacity = '1';
            setTimeout(() => (splat.style.opacity = '0'), 350);
            play('ouch');
          }
        }
        if (gone) {
          puff(p);
          group.remove(s.m);
          balls.splice(i, 1);
        }
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const f = puffs[i];
        f.t += dt;
        f.m.scale.setScalar(1 + f.t * 4);
        f.m.material.opacity = Math.max(0, 0.9 - f.t * 2.5);
        if (f.t > 0.4) {
          group.remove(f.m);
          puffs.splice(i, 1);
        }
      }
      if (!playing) return null;
      renderHud();
      if (state.t >= SB_SECONDS && !state.done) {
        state.done = true;
        const list = scores();
        const place = list.findIndex((s) => s.me) + 1;
        big(place === 1 ? '🏆 YOU WIN! 🏆' : `⏱️ TIME! You are #${place}`, 4);
        return { place, players: list.length, score: me.score, list };
      }
      return null;
    },
  };
}
