// 🎄 CHRISTMAS TREE DECORATOR（Issue #33 小遊戲之二，小朋友：「the Christmas tree decorater you versa bots to make the best tree in 120 seconds」）
// - 你 + TD_BOTS 個機械人，每人一棵光禿禿嘅聖誕樹（場四邊）
// - 地上不停跌落裝飾：🔴 波波（1 分）、🍬 拐杖糖（2 分）、⭐ 星星（5 分，少）；行過就執（最多 TD_CARRY 件）
// - 拎住返去自己棵樹，撳 E／Click／手機 HANG = 全部掛上去（棵樹真係變靚）；最高分 = 最靚嘅樹 = 贏
// 用法同 snowballFight.js 一樣（xmasGames.js）：{ id, name, emoji, how, arrive, show(on), demo(), start(), stop(), click(), interaction(pos), update(dt, time) }

import * as THREE from 'three';
import { M, GLOW, add, box, seeded } from './winterModels.js';
import { buildKid } from './snowballFight.js';

export const TD_SECONDS = 120;
export const TD_BOTS = 3;
export const TD_CARRY = 5;
const ORN_MAX = 24; // 地上最多幾件（大場多啲）
const KINDS = [
  { id: 'ball', pts: 1, w: 70 },
  { id: 'cane', pts: 2, w: 24 },
  { id: 'star', pts: 5, w: 6 },
];
const BALL_COLS = [0xe53935, 0xffd54f, 0x42a5f5, 0xab47bc, 0x66bb6a, 0xff7043];
const BOT_NAMES = ['Elfie', 'Jingle Jo', 'Pip'];
const BOT_COLS = [0x2e7d32, 0x8e24aa, 0xef6c00];
const BOT_SPEED = 3.6;
const PI = Math.PI;

const CSS = `
#td-hud { position: fixed; inset: 0; z-index: 25; pointer-events: none; font: 800 16px/1.2 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif; color: #fff; text-shadow: 0 2px 3px rgba(0,0,0,0.6); }
#td-hud .top { position: absolute; top: calc(12px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); display: flex; gap: 8px; }
#td-hud .top span { padding: 6px 14px; border-radius: 999px; background: rgba(27, 94, 32, 0.92); border: 3px solid #ffd54f; white-space: nowrap; }
#td-hud .board { position: absolute; top: calc(64px + env(safe-area-inset-top, 0px)); right: 14px; min-width: 170px; padding: 8px 12px; border-radius: 14px; background: rgba(13, 40, 18, 0.78); border: 2px solid #ffd54f; font-size: 14px; }
#td-hud .board div { display: flex; justify-content: space-between; gap: 12px; }
#td-hud .board .me { color: #ffeb3b; }
#td-hud .big { position: absolute; top: 30%; left: 50%; transform: translate(-50%, -50%); font-size: clamp(28px, 6vw, 60px); text-align: center; white-space: nowrap; }
#td-hud .hang { position: absolute; right: calc(24px + env(safe-area-inset-right, 0px)); bottom: calc(150px + env(safe-area-inset-bottom, 0px)); width: 96px; height: 96px; border-radius: 50%; display: none; align-items: center; justify-content: center; font-size: 18px; pointer-events: auto; touch-action: none;
  background: radial-gradient(circle at 40% 35%, #66bb6a, #1b5e20); border: 4px solid #ffd54f; color: #fff; font-weight: 900; }
body.mobile #td-hud .hang { display: flex; }
`;

// 光禿禿嘅樹（4 層綠色錐）+ 掛裝飾嘅位
function buildBareTree(group, x, z, rand) {
  const t = new THREE.Group();
  t.position.set(x, 0, z);
  group.add(t);
  add(t, new THREE.CylinderGeometry(0.22, 0.3, 0.8, 8), M(0x6d4c41), 0, 0.4, 0);
  add(t, new THREE.CylinderGeometry(0.75, 0.6, 0.5, 10), M(0xc62828), 0, 0.25, 0); // 盆
  const leaf = M(0x2e7d32, { roughness: 0.85 });
  for (let k = 0; k < 4; k++) add(t, new THREE.ConeGeometry(1.7 - k * 0.35, 1.3, 9), leaf, 0, 1.2 + k * 0.85, 0);
  // 掛位：沿住錐面螺旋（最上面留俾星）
  const spots = [];
  for (let i = 0; i < 60; i++) {
    const h = 0.75 + (i / 60) * 3.0;
    const r = Math.max(0.25, 1.65 - (h - 0.6) * 0.42);
    const a = i * 2.4 + rand() * 0.3;
    spots.push(new THREE.Vector3(Math.cos(a) * r, h, Math.sin(a) * r));
  }
  return { t, spots, used: 0, star: false };
}
function ornamentMesh(kind, i) {
  if (kind === 'ball') return new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), M(BALL_COLS[i % BALL_COLS.length], { metalness: 0.4, roughness: 0.25 }));
  if (kind === 'star') return new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), GLOW(0xffd54f, 1.6));
  const g = new THREE.Group(); // 拐杖糖
  for (let k = 0; k < 4; k++) {
    const b = new THREE.Mesh(box(0.1, 0.12, 0.1), M(k % 2 ? 0xfafafa : 0xe53935));
    b.position.y = k * 0.12;
    g.add(b);
  }
  const hook = new THREE.Mesh(box(0.2, 0.1, 0.1), M(0xe53935));
  hook.position.set(0.06, 0.5, 0);
  g.add(hook);
  return g;
}

export function createTreeDecorator({ root, camera, play = () => {}, popup = () => {}, field }) {
  const F = field;
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.appendChild(css);
  const hud = document.createElement('div');
  hud.id = 'td-hud';
  hud.hidden = true;
  hud.innerHTML = '<div class="top"></div><div class="board"></div><div class="big"></div><button class="hang">🎄<br>HANG</button>';
  document.body.appendChild(hud);
  const rand = seeded(2512);
  const group = new THREE.Group();
  group.visible = false;
  root.add(group);

  // 4 棵樹：你（西，近門口）+ 3 個機械人
  const TREE_R = Math.min(F.r - 2.6, F.r * 0.55); // 大場：樹唔好隔太遠
  const treeAt = (a) => [F.x + Math.cos(a) * TREE_R, F.z + Math.sin(a) * TREE_R];
  const angles = [PI, -PI / 2, 0, PI / 2];
  const players = angles.map((a, i) => {
    const [x, z] = treeAt(a);
    const tree = buildBareTree(group, x, z, rand);
    const p = { name: i === 0 ? 'You' : BOT_NAMES[i - 1], me: i === 0, tree, score: 0, carry: [], x: 0, z: 0, walk: 0, state: 'seek', target: null, wait: 0 };
    if (!p.me) {
      Object.assign(p, buildKid(BOT_COLS[i - 1], rand));
      group.add(p.g);
    }
    // 名牌
    return p;
  });
  const me = players[0];
  const bots = players.slice(1);

  const orns = []; // 地上 { m, kind, x, z, taken }
  const hung = []; // 掛咗上樹嘅 mesh（stop 時拆）
  let state = null;
  let spawnT = 0;
  function pickKind() {
    let r = rand() * 100;
    return KINDS.find((k) => (r -= k.w) < 0) || KINDS[0];
  }
  function spawnOrn() {
    const kind = pickKind();
    for (let t = 0; t < 12; t++) {
      const a = rand() * PI * 2;
      const r = Math.sqrt(rand()) * (F.r - 4.5);
      const x = F.x + Math.cos(a) * r;
      const z = F.z + Math.sin(a) * r;
      if (orns.some((o) => Math.hypot(o.x - x, o.z - z) < 1.2)) continue;
      const m = ornamentMesh(kind.id, orns.length + hung.length);
      m.position.set(x, 0.4, z);
      group.add(m);
      orns.push({ m, kind, x, z, fall: 4 });
      return;
    }
  }
  function hangAll(p) {
    if (!p.carry.length) return 0;
    let pts = 0;
    for (const kind of p.carry) {
      pts += kind.pts;
      const m = ornamentMesh(kind.id, hung.length);
      if (kind.id === 'star' && !p.tree.star) {
        p.tree.star = true;
        m.scale.setScalar(1.8);
        m.position.set(0, 4.55, 0);
      } else {
        const spot = p.tree.spots[p.tree.used++ % p.tree.spots.length];
        m.position.copy(spot);
      }
      p.tree.t.add(m);
      hung.push(m);
    }
    p.score += pts;
    p.carry = [];
    return pts;
  }
  const nearTree = (p, x, z) => Math.hypot(x - p.tree.t.position.x, z - p.tree.t.position.z) < 2.9;
  const scores = () => players.map((p) => ({ name: p.name, score: p.score, me: p.me })).sort((a, b) => b.score - a.score || (a.me ? 1 : b.me ? -1 : 0));
  let bigT = 0;
  const big = (t, s = 1.6) => {
    hud.querySelector('.big').textContent = t;
    bigT = s;
  };
  function tryHang() {
    if (!state || state.demo || state.done || state.t < 0) return;
    if (!nearTree(me, camera.position.x, camera.position.z)) {
      big(me.carry.length ? '🎄 Go to YOUR tree (the one near the gate)!' : '🔴 Grab decorations first!', 1.3);
      play('wrong');
      return;
    }
    const pts = hangAll(me);
    if (pts) {
      play('ding');
      popup(`🎄 +${pts} points! Your tree looks great!`);
    }
  }
  hud.querySelector('.hang').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    tryHang();
  });

  function reset(demo) {
    hung.splice(0).forEach((m) => m.removeFromParent());
    orns.splice(0).forEach((o) => o.m.removeFromParent());
    for (const p of players) {
      p.score = 0;
      p.carry = [];
      p.tree.used = 0;
      p.tree.star = false;
      if (!p.me) {
        const tp = p.tree.t.position;
        p.x = tp.x + (F.x - tp.x) * 0.25;
        p.z = tp.z + (F.z - tp.z) * 0.25;
        p.state = 'seek';
        p.target = null;
        p.wait = rand();
      }
    }
    for (let i = 0; i < 8; i++) spawnOrn();
    state = demo ? { t: 0, demo: true, done: false } : { t: -3, done: false };
    spawnT = 0;
  }

  return {
    id: 'tree',
    name: 'Tree Decorator',
    emoji: '🎄',
    how: `Grab decorations from the floor and press E at YOUR tree to hang them! ⭐ = 5, 🍬 = 2, 🔴 = 1. Best tree in ${TD_SECONDS} seconds wins.`,
    arrive: { x: F.x - F.r + 10, z: F.z + 2.5, rotY: -PI / 2 },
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
      state = null;
      hud.hidden = true;
    },
    click: tryHang,
    interaction(pos) {
      if (!state || state.demo || state.done) return null;
      if (nearTree(me, pos.x, pos.z) && me.carry.length) return { prompt: `<kbd>E</kbd> 🎄 Hang ${me.carry.length} decoration${me.carry.length > 1 ? 's' : ''} on your tree`, action: tryHang };
      return { prompt: me.carry.length >= TD_CARRY ? '🎒 Hands full! Go to your tree near the gate' : `🔴 Grab decorations (${me.carry.length}/${TD_CARRY})` };
    },
    skip: (sec) => state && (state.t += sec),
    update(dt, time) {
      if (!state) return null;
      const prevT = state.t;
      state.t += dt;
      if (state.demo) state.t = Math.min(state.t, 1);
      if (prevT < 0 && Math.ceil(-state.t) !== Math.ceil(-prevT)) {
        big(state.t >= 0 ? '🎄 GO! 🎄' : String(Math.ceil(-state.t)), 1);
        play(state.t >= 0 ? 'whistle' : 'click');
      }
      bigT -= dt;
      if (bigT <= 0) hud.querySelector('.big').textContent = '';
      const live = state.demo || (state.t >= 0 && state.t < TD_SECONDS);
      // 跌落嚟嘅裝飾
      spawnT -= dt;
      if (live && spawnT <= 0 && orns.length < ORN_MAX) {
        spawnT = state.demo ? 1.6 : 0.8;
        spawnOrn();
      }
      for (const o of orns) {
        if (o.fall > 0) {
          o.fall = Math.max(0, o.fall - dt * 9);
          o.m.position.y = 0.35 + o.fall;
        } else o.m.position.y = 0.35 + Math.sin(time * 3 + o.x) * 0.08;
        o.m.rotation.y += dt * 1.5;
      }
      const take = (p, x, z) => {
        if (p.carry.length >= TD_CARRY) return;
        for (let i = orns.length - 1; i >= 0; i--) {
          const o = orns[i];
          if (o.fall > 0.5 || Math.hypot(o.x - x, o.z - z) > 1.1) continue;
          p.carry.push(o.kind);
          o.m.removeFromParent();
          orns.splice(i, 1);
          if (p.me) play(o.kind.id === 'star' ? 'magic' : 'coin');
          if (p.carry.length >= TD_CARRY) return;
        }
      };
      if (live && !state.demo) take(me, camera.position.x, camera.position.z);
      // 機械人：搵最近嘅裝飾 → 拎夠（2–4 件）就返樹掛
      for (const b of bots) {
        let tx = b.x;
        let tz = b.z;
        if (b.wait > 0) b.wait -= dt;
        else if (b.state === 'seek') {
          if (!b.target || !orns.includes(b.target)) {
            b.target = null;
            let bd = 1e9;
            for (const o of orns) {
              const d = Math.hypot(o.x - b.x, o.z - b.z) - o.kind.pts * 1.5; // 鍾意星星
              if (d < bd && !bots.some((x) => x !== b && x.target === o)) {
                bd = d;
                b.target = o;
              }
            }
          }
          if (b.target) {
            tx = b.target.x;
            tz = b.target.z;
          }
          if (b.carry.length >= 2 + Math.floor(rand() * 3) || b.carry.length >= TD_CARRY) b.state = 'home';
        } else {
          tx = b.tree.t.position.x;
          tz = b.tree.t.position.z;
          if (nearTree(b, b.x, b.z)) {
            if (live) hangAll(b);
            b.state = 'seek';
            b.wait = 0.6;
          }
        }
        const dx = tx - b.x;
        const dz = tz - b.z;
        const d = Math.hypot(dx, dz);
        const sp = live && b.wait <= 0 && d > 0.4 ? BOT_SPEED : 0;
        if (sp) {
          b.x += (dx / d) * sp * dt;
          b.z += (dz / d) * sp * dt;
          b.g.rotation.y = Math.atan2(dx, dz);
        }
        if (live) take(b, b.x, b.z);
        b.walk += sp * dt * 2.2;
        b.g.position.set(b.x, 0, b.z);
        b.legs[0].rotation.x = Math.sin(b.walk) * 0.6;
        b.legs[1].rotation.x = -Math.sin(b.walk) * 0.6;
        b.arms[0].rotation.x = b.carry.length ? -1.2 : -Math.sin(b.walk) * 0.5;
        b.arms[1].rotation.x = b.carry.length ? -1.2 : Math.sin(b.walk) * 0.5;
      }
      if (state.demo) {
        // 示範：樹掛滿就清返
        if (players.some((p) => p.tree.used > 45)) reset(true);
        return null;
      }
      const left = Math.max(0, TD_SECONDS - state.t);
      hud.querySelector('.top').innerHTML = `<span>⏱️ ${Math.ceil(left)}s</span><span>🎒 ${me.carry.length}/${TD_CARRY}</span><span>🎄 ${me.score} points</span>`;
      hud.querySelector('.board').innerHTML = scores().map((s, i) => `<div class="${s.me ? 'me' : ''}"><span>${i + 1}. ${s.name}</span><b>${s.score}</b></div>`).join('');
      if (state.t >= TD_SECONDS && !state.done) {
        state.done = true;
        const list = scores();
        const place = list.findIndex((s) => s.me) + 1;
        big(place === 1 ? '🏆 BEST TREE! 🏆' : `⏱️ TIME! You are #${place}`, 4);
        return { place, players: list.length, score: me.score, list };
      }
      return null;
    },
  };
}
