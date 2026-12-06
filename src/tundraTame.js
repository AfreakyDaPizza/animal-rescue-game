// 🤠 TUNDRA CATCH & TAME（Issue #33 小遊戲之四，小朋友：「the tundra catch and tame (no lasso upgrades but you'll get snow petals
//   or any Christmas currencies)」）
// - 喺 Hub 嘅大圓場入面：一班雪地動物周圍跑（行近佢哋會走）
// - Click（手機：🪢 LASSO）= 向前拋索：前面 TT_RANGE 米、TT_ANGLE 度以內最近嗰隻 = 套中（冇升級，人人一樣）
// - 普通 1 分、⭐ 稀有（金光）3 分；你 + TT_BOTS 個機械人鬥，TT_SECONDS 秒內最多分贏
// 用法同 snowballFight.js（xmasGames.js）

import * as THREE from 'three';
import { GLOW } from './winterModels.js';
import { buildAnimalModel } from './animalModels.js';
import { findAnimal } from './data/animals.js';
import { buildKid } from './snowballFight.js';

export const TT_SECONDS = 90;
export const TT_BOTS = 3;
export const TT_RANGE = 7;
export const TT_ANGLE = 32; // 度
export const TT_COOLDOWN = 0.9; // 拋完幾耐先拋得第二次
const CRITTERS = 16; // 大場（Issue #33）：多啲動物
const KINDS = [
  { name: 'Penguin Chick', pts: 1, w: 30 },
  { name: 'Arctic Fox Kit', pts: 1, w: 30 },
  { name: 'Emperor Penguin', pts: 1, w: 18 },
  { name: 'Snowy Owl', pts: 2, w: 12 },
  { name: 'Mitten Bunny', pts: 3, w: 10, rare: true },
];
const BOT_NAMES = ['Lasso Lily', 'Frosty Fred', 'Pip'];
const BOT_COLS = [0x6d4c41, 0x1565c0, 0xef6c00];
const PI = Math.PI;

const CSS = `
#tt-hud { position: fixed; inset: 0; z-index: 25; pointer-events: none; font: 800 16px/1.2 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #fff; text-shadow: 0 2px 3px rgba(0,0,0,0.6); }
#tt-hud .top { position: absolute; top: calc(12px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); display: flex; gap: 8px; }
#tt-hud .top span { padding: 6px 14px; border-radius: 999px; background: rgba(93, 64, 55, 0.92); border: 3px solid #b3e5fc; white-space: nowrap; }
#tt-hud .board { position: absolute; top: calc(64px + env(safe-area-inset-top, 0px)); right: 14px; min-width: 170px; padding: 8px 12px; border-radius: 14px; background: rgba(40, 26, 20, 0.78); border: 2px solid #b3e5fc; font-size: 14px; }
#tt-hud .board div { display: flex; justify-content: space-between; gap: 12px; }
#tt-hud .board .me { color: #ffeb3b; }
#tt-hud .big { position: absolute; top: 30%; left: 50%; transform: translate(-50%, -50%); font-size: clamp(28px, 6vw, 60px); text-align: center; white-space: nowrap; }
#tt-hud .throw { position: absolute; right: calc(24px + env(safe-area-inset-right, 0px)); bottom: calc(150px + env(safe-area-inset-bottom, 0px)); width: 96px; height: 96px; border-radius: 50%; display: none; align-items: center; justify-content: center; font-size: 18px; pointer-events: auto; touch-action: none; color: #fff; font-weight: 900;
  background: radial-gradient(circle at 40% 35%, #a1887f, #4e342e); border: 4px solid #b3e5fc; }
body.mobile #tt-hud .throw { display: flex; }
`;

export function createTundraTame({ root, camera, play = () => {}, popup = () => {}, field, onLegend }) {
  const F = field;
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.appendChild(css);
  const hud = document.createElement('div');
  hud.id = 'tt-hud';
  hud.hidden = true;
  hud.innerHTML = '<div class="top"></div><div class="board"></div><div class="big"></div><button class="throw">🪢<br>LASSO</button>';
  document.body.appendChild(hud);
  let seed = 77;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const group = new THREE.Group();
  group.visible = false;
  root.add(group);

  // 動物（每隻一個 model，套中就搬去第二個位重生，換種類）
  const models = new Map(); // name → [model…]（重用）
  function modelFor(kind) {
    const list = models.get(kind.name) || [];
    models.set(kind.name, list);
    const free = list.find((m) => !m.parent);
    if (free) return free;
    const pet = buildAnimalModel(findAnimal(kind.name));
    const wrap = new THREE.Group();
    wrap.add(pet);
    const b = new THREE.Box3().setFromObject(pet);
    const sz = b.getSize(new THREE.Vector3());
    const k = 1.1 / Math.max(sz.y, sz.x * 0.6, sz.z * 0.6, 0.01);
    pet.scale.multiplyScalar(k);
    pet.position.y = -b.min.y * k;
    if (kind.rare) {
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 24), new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
      halo.rotation.x = -PI / 2;
      halo.position.y = 0.05;
      wrap.add(halo);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), GLOW(0xffd54f, 1.8));
      star.position.set(0, 1.55, 0);
      wrap.add(star);
    }
    wrap.userData.pet = pet;
    list.push(wrap);
    return wrap;
  }
  const critters = [];
  function pickKind() {
    let r = rand() * 100;
    return KINDS.find((k) => (r -= k.w) < 0) || KINDS[0];
  }
  function spawnCritter(c) {
    c.kind = pickKind();
    if (c.m) c.m.removeFromParent();
    c.m = modelFor(c.kind);
    group.add(c.m);
    const a = rand() * PI * 2;
    const r = 2 + rand() * (F.r - 3.5);
    c.x = F.x + Math.cos(a) * r;
    c.z = F.z + Math.sin(a) * r;
    c.dir = rand() * PI * 2;
    c.turn = 0;
    c.pop = 0;
    c.caught = false;
  }
  for (let i = 0; i < CRITTERS; i++) critters.push({});

  const players = [{ name: 'You', me: true, score: 0 }, ...BOT_NAMES.map((n, i) => ({ name: n, me: false, score: 0, ...buildKid(BOT_COLS[i], rand), x: 0, z: 0, cd: 0, walk: 0 }))];
  const me = players[0];
  const bots = players.slice(1);
  bots.forEach((b) => group.add(b.g));

  // 🪢 索（一條線 + 個圈），拋一次見 0.35 秒
  const ropes = [];
  function rope(from, to) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xd7a86e }));
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 6, 20), new THREE.MeshBasicMaterial({ color: 0xd7a86e }));
    loop.position.copy(to);
    loop.rotation.x = PI / 2;
    group.add(line, loop);
    ropes.push({ line, loop, t: 0.35 });
  }

  let st = null;
  let myCd = 0;
  let bigT = 0;
  const big = (t, s = 1.6) => {
    hud.querySelector('.big').textContent = t;
    bigT = s;
  };
  const scores = () => players.map((p) => ({ name: p.name, score: p.score, me: p.me })).sort((a, b) => b.score - a.score || (a.me ? 1 : b.me ? -1 : 0));
  function catchIt(p, c, fromV) {
    c.caught = true;
    c.pop = 0.35;
    rope(fromV, new THREE.Vector3(c.x, 0.5, c.z));
    if (!st.demo) p.score += c.kind.pts;
    if (p.me) {
      play(c.kind.rare ? 'magic' : 'coin');
      if (c.kind.rare && !st.demo) {
        const n = onLegend?.() || 0;
        popup(`⭐ LEGENDARY ${c.kind.name}! +${c.kind.pts} (${Math.min(n, 100)}/100 for the 🌲 Taiga Golem)`);
      } else popup(`🪢 Caught a ${c.kind.name}! +${c.kind.pts}`);
    }
  }
  function lasso() {
    if (!st || st.demo || st.done || st.t < 0 || myCd > 0) return;
    myCd = TT_COOLDOWN;
    play('swoosh');
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();
    let best = null;
    let bd = TT_RANGE;
    for (const c of critters) {
      if (c.caught) continue;
      const dx = c.x - camera.position.x;
      const dz = c.z - camera.position.z;
      const d = Math.hypot(dx, dz);
      if (d > bd) continue;
      const ang = Math.acos(Math.max(-1, Math.min(1, (dx * dir.x + dz * dir.z) / Math.max(d, 0.01)))) * (180 / PI);
      if (ang > TT_ANGLE && d > 1.5) continue;
      best = c;
      bd = d;
    }
    const from = new THREE.Vector3(camera.position.x, 1.2, camera.position.z);
    if (best) catchIt(me, best, from);
    else {
      rope(from, from.clone().addScaledVector(dir, TT_RANGE * 0.8).setY(0.3));
      big('💨 Missed!', 0.7);
    }
  }
  hud.querySelector('.throw').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    lasso();
  });

  function reset(demo) {
    critters.forEach(spawnCritter);
    players.forEach((p, i) => {
      p.score = 0;
      if (!p.me) {
        const a = (i / players.length) * PI * 2;
        p.x = F.x + Math.cos(a) * (F.r * 0.6);
        p.z = F.z + Math.sin(a) * (F.r * 0.6);
        p.cd = 1 + rand();
      }
    });
    st = demo ? { t: 0, demo: true, done: false } : { t: -3, demo: false, done: false };
  }

  return {
    id: 'tame',
    name: 'Tundra Catch & Tame',
    emoji: '🤠',
    how: `Click (or 🪢 LASSO) to throw your lasso at the snow animal in front of you! ⭐ golden ones are LEGENDARY (3 points) - catch 100 for the Taiga Golem! Most points in ${TT_SECONDS} seconds wins.`,
    arrive: { x: F.x - F.r + 10, z: F.z - 1.5, rotY: -PI / 2 },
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
      reset(false);
      big('3', 1);
    },
    stop() {
      st = null;
      hud.hidden = true;
    },
    click: lasso,
    skip: (sec) => st && (st.t += sec),
    update(dt, time) {
      if (!st) return null;
      const prevT = st.t;
      st.t += dt;
      if (st.demo) st.t = Math.min(st.t, 1);
      if (prevT < 0 && Math.ceil(-st.t) !== Math.ceil(-prevT)) {
        big(st.t >= 0 ? '🤠 GO! 🤠' : String(Math.ceil(-st.t)), 1);
        play(st.t >= 0 ? 'whistle' : 'click');
      }
      bigT -= dt;
      if (bigT <= 0) hud.querySelector('.big').textContent = '';
      myCd = Math.max(0, myCd - dt);
      const live = st.demo || (st.t >= 0 && st.t < TT_SECONDS);
      // 動物：周圍行，有人行近就走
      const hunters = [...(st.demo ? [] : [{ x: camera.position.x, z: camera.position.z }]), ...bots];
      for (const c of critters) {
        if (c.caught) {
          c.pop -= dt;
          c.m.position.y = Math.max(0, 0.35 - c.pop) * 6;
          c.m.scale.setScalar(Math.max(0.05, c.pop / 0.35));
          if (c.pop <= 0) spawnCritter(c);
          continue;
        }
        let fx = 0;
        let fz = 0;
        for (const h of hunters) {
          const d = Math.hypot(c.x - h.x, c.z - h.z);
          if (d < 4.5) {
            fx += (c.x - h.x) / Math.max(d, 0.1);
            fz += (c.z - h.z) / Math.max(d, 0.1);
          }
        }
        c.turn -= dt;
        if (c.turn <= 0) {
          c.turn = 1 + rand() * 2;
          c.dir += (rand() - 0.5) * 2.2;
        }
        const flee = fx || fz;
        const spd = live ? (flee ? 3.4 : 1.2) * (c.kind.rare ? 1.25 : 1) : 0;
        let vx = Math.cos(c.dir);
        let vz = Math.sin(c.dir);
        if (flee) {
          const l = Math.hypot(fx, fz);
          vx = fx / l;
          vz = fz / l;
          c.dir = Math.atan2(vz, vx);
        }
        let nx = c.x + vx * spd * dt;
        let nz = c.z + vz * spd * dt;
        if (Math.hypot(nx - F.x, nz - F.z) > F.r - 1.2) {
          c.dir = Math.atan2(F.z - c.z, F.x - c.x) + (rand() - 0.5);
          nx = c.x;
          nz = c.z;
        }
        c.x = nx;
        c.z = nz;
        c.m.position.set(c.x, 0, c.z);
        c.m.scale.setScalar(1);
        c.m.rotation.y = Math.atan2(vx, vz);
        c.m.userData.pet.userData.animate?.(time, spd > 0);
      }
      // 機械人：追最近嗰隻，近到就拋
      for (const b of bots) {
        let tgt = null;
        let bd = 1e9;
        for (const c of critters) {
          if (c.caught) continue;
          const d = Math.hypot(c.x - b.x, c.z - b.z) - c.kind.pts * 1.2;
          if (d < bd) {
            bd = d;
            tgt = c;
          }
        }
        b.cd -= dt;
        let sp = 0;
        if (tgt && live) {
          const dx = tgt.x - b.x;
          const dz = tgt.z - b.z;
          const d = Math.hypot(dx, dz);
          if (d < 3.2 && b.cd <= 0) {
            b.cd = 1.4 + rand() * 1.4;
            b.arms[1].rotation.x = -2.6;
            if (rand() < 0.75) catchIt(b, tgt, new THREE.Vector3(b.x, 1.4, b.z));
            else rope(new THREE.Vector3(b.x, 1.4, b.z), new THREE.Vector3(tgt.x + 1, 0.3, tgt.z));
          }
          if (d > 2) {
            sp = 3.3;
            b.x += (dx / d) * sp * dt;
            b.z += (dz / d) * sp * dt;
          }
          b.g.rotation.y = Math.atan2(dx, dz);
        }
        b.walk += sp * dt * 2.2;
        b.g.position.set(b.x, 0, b.z);
        b.legs[0].rotation.x = Math.sin(b.walk) * 0.6;
        b.legs[1].rotation.x = -Math.sin(b.walk) * 0.6;
        b.arms[1].rotation.x += (Math.sin(time * 9) * 1.2 - 1.6 - b.arms[1].rotation.x) * Math.min(1, dt * 5); // 頭頂轉索
        b.arms[0].rotation.x = -Math.sin(b.walk) * 0.5;
      }
      for (let i = ropes.length - 1; i >= 0; i--) {
        const r = ropes[i];
        r.t -= dt;
        if (r.t <= 0) {
          r.line.removeFromParent();
          r.loop.removeFromParent();
          r.line.geometry.dispose();
          ropes.splice(i, 1);
        }
      }
      if (st.demo) return null;
      const left = Math.max(0, TT_SECONDS - st.t);
      hud.querySelector('.top').innerHTML = `<span>⏱️ ${Math.ceil(left)}s</span><span>🪢 ${myCd > 0 ? 'coiling…' : 'ready!'}</span><span>🤠 ${me.score} points</span>`;
      hud.querySelector('.board').innerHTML = scores().map((s, i) => `<div class="${s.me ? 'me' : ''}"><span>${i + 1}. ${s.name}</span><b>${s.score}</b></div>`).join('');
      if (st.t >= TT_SECONDS && !st.done) {
        st.done = true;
        const list = scores();
        const place = list.findIndex((s) => s.me) + 1;
        big(place === 1 ? '🏆 BEST TAMER! 🏆' : `⏱️ TIME! You are #${place}`, 4);
        return { place, players: list.length, score: me.score, list };
      }
      return null;
    },
  };
}
