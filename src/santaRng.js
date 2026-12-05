// 🎰 SANTA RNG MACHINE（Issue #33，小朋友 2026-12-05）
// 「use money to roll once… each 5 spins will increase the money by a little bit… the rng machine doesn't have an ui
//   you press e to roll, press i there to see the rng animals chances and also upgrades」
// - Hub 聖誕樹隔籬（SANTA_RNG）：可愛紅色扭蛋機「Bro」（有樣、扭蛋玻璃罩、拐杖糖拉桿、金星）
// - 撳 E = 抽一次（$ 錢，每抽 5 次貴啲 SANTA_COST_UP）；轉盤動畫 → 出寵物卡
// - 撳 I（喺部機隔籬）= 面板：每隻動物幾多 % + 🍀 Luck 升級（SANTA_LUCK_LEVELS）
// state.santaRng = { spins, luck（升咗幾級）}
// 用法（main.js）：createSantaRng({ scene, play, popup, announce, giveChestReward, renderHotbar, petPic })
//   .interaction(pos)、.near(pos)、.openPanel()、.update(dt, time)
// 數值：src/data/santaRng.js

import * as THREE from 'three';
import { state, save } from './state.js';
import { extraPanels } from './hud.js';
import { addCollider } from './world.js';
import { findAnimal } from './data/animals.js';
import { rarityInfo, RARITIES } from './data/balance.js';
import { short as fmt } from './format.js';
import { SANTA_PETS, SANTA_OLD, SANTA_WEIGHT, SANTA_ROLL_COST, SANTA_COST_UP, SANTA_ROLL_SECONDS, SANTA_LUCK_LEVELS } from './data/santaRng.js';

export const SANTA_RNG = { x: 46, z: 40 }; // 🎄 Christmas Square 南牆邊（Issue #33）
const ACT = 4;
const $ = (id) => document.getElementById(id);
const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...extra });
const GLOW = (color, k = 1.3) => M(color, { emissive: color, emissiveIntensity: k });
const LUCKY = ['Legendary', 'Mythic', 'Eternal'];

const sr = () => (state.santaRng ??= { spins: 0, luck: 0 });
export const rollCost = () => Math.round(SANTA_ROLL_COST * SANTA_COST_UP ** Math.floor(sr().spins / 5));
const luckMult = () => SANTA_LUCK_LEVELS[Math.min(sr().luck, SANTA_LUCK_LEVELS.length - 1)].luck;

// 所有動物（20 新 + 15 舊）同佢哋嘅機會
export function santaPool() {
  const list = [...SANTA_PETS.map((a) => ({ name: a.name, rarity: a.rarity, emoji: a.emoji, isNew: true })),
    ...SANTA_OLD.map((n) => findAnimal(n)).filter(Boolean).map((a) => ({ name: a.name, rarity: a.rarity || 'Common', emoji: a.emoji || '🐾', isNew: false }))];
  const L = luckMult();
  for (const a of list) a.w = SANTA_WEIGHT[a.rarity] * (LUCKY.includes(a.rarity) ? L : 1);
  const total = list.reduce((n, a) => n + a.w, 0);
  for (const a of list) a.chance = (a.w / total) * 100;
  const rank = (r) => RARITIES.findIndex((x) => x.name === r);
  return list.sort((a, b) => rank(b.rarity) - rank(a.rarity) || a.chance - b.chance);
}
function pick() {
  const list = santaPool();
  let r = Math.random() * 100;
  return list.find((a) => (r -= a.chance) < 0) || list[list.length - 1];
}

// ---------- 部機（可愛「Bro」）----------
function buildMachine(scene) {
  const g = new THREE.Group();
  g.position.set(SANTA_RNG.x, 0, SANTA_RNG.z);
  g.lookAt(SANTA_RNG.x, 0, 24); // 面向廣場中間條路（+z = 前面）
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.CylinderGeometry(1.9, 2.1, 0.4, 24), M(0x1b5e20), 0, 0.2, 0); // 底座
  const body = add(new THREE.BoxGeometry(2.6, 2.6, 2.2), M(0xd32f2f), 0, 1.7, 0);
  body.geometry.translate(0, 0, 0);
  add(new THREE.BoxGeometry(2.7, 0.25, 2.3), M(0xfafafa), 0, 0.45, 0); // 白毛邊
  add(new THREE.BoxGeometry(2.7, 0.25, 2.3), M(0xfafafa), 0, 3.0, 0);
  // 樣：屏幕 + 眼 + 笑口
  add(new THREE.BoxGeometry(1.8, 1.1, 0.1), GLOW(0x1a237e, 0.4), 0, 2.15, 1.12);
  const eyes = [-1, 1].map((s) => add(new THREE.SphereGeometry(0.16, 12, 8), GLOW(0x80d8ff, 1.6), s * 0.42, 2.3, 1.18));
  const mouth = add(new THREE.TorusGeometry(0.28, 0.05, 6, 16, Math.PI), GLOW(0x80d8ff, 1.6), 0, 2.02, 1.18);
  mouth.rotation.z = Math.PI;
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.12, 10, 8), M(0xff8a80), s * 0.75, 1.95, 1.17); // 面紅紅
  // 出口 + 扭蛋
  add(new THREE.BoxGeometry(0.8, 0.5, 0.2), M(0x212121), 0, 1.0, 1.12);
  // 玻璃罩 + 入面嘅細禮物
  add(new THREE.SphereGeometry(1.35, 24, 16), new THREE.MeshStandardMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.28, roughness: 0.05 }), 0, 4.3, 0);
  const gifts = [];
  const cols = [0xe53935, 0x43a047, 0x1e88e5, 0xfdd835, 0x8e24aa, 0xff7043];
  for (let i = 0; i < 9; i++) {
    const b = add(new THREE.BoxGeometry(0.42, 0.42, 0.42), M(cols[i % cols.length]), Math.cos(i * 2.1) * 0.7, 3.7 + (i % 3) * 0.35, Math.sin(i * 2.1) * 0.7);
    b.rotation.set(i, i * 2, 0);
    gifts.push(b);
  }
  // 金星
  const star = add(new THREE.OctahedronGeometry(0.45, 0), GLOW(0xffd54f, 1.6), 0, 6.0, 0);
  // 拐杖糖拉桿（右邊）
  const lever = new THREE.Group();
  lever.position.set(1.45, 2.2, 0);
  g.add(lever);
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.25, 8), M(i % 2 ? 0xfafafa : 0xe53935));
    seg.position.set(0.15, i * 0.24, 0);
    lever.add(seg);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), GLOW(0xffd54f, 0.6));
  knob.position.set(0.15, 1.5, 0);
  lever.add(knob);
  // 招牌
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#b71c1c';
  x.fillRect(0, 0, 512, 128);
  x.strokeStyle = '#ffd54f';
  x.lineWidth = 10;
  x.strokeRect(5, 5, 502, 118);
  x.fillStyle = '#fff';
  x.font = 'bold 58px Fredoka, Arial Rounded MT Bold, sans-serif';
  x.textAlign = 'center';
  x.fillText('🎰 SANTA RNG', 256, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = add(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 0, 3.45, 1.16);
  sign.position.y = 3.35;
  sign.position.z = 1.17;
  // 地上嘅光圈
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.8, 40), new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);
  scene.add(g);
  addCollider(SANTA_RNG.x, SANTA_RNG.z, 2.1);
  return { g, eyes, mouth, gifts, star, lever, ring };
}

// ---------- 面板 + 抽獎畫面 CSS ----------
const CSS = `
#panel[data-kind="santaRng"] .card.wide { background: radial-gradient(ellipse at 50% 0%, #c62828, #4a0d0d 75%); border-color: #ffd54f; }
#panel[data-kind="santaRng"] #panel-title { background: linear-gradient(180deg, #e53935, #8e0000); border-bottom-color: #4a0000; }
.srng-top { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin: 4px 0 10px; }
.srng-pill { padding: 5px 12px; border-radius: 999px; font-weight: 800; color: #fff; background: rgba(0,0,0,0.3); border: 2px solid #ffd54f; }
.srng-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px; }
.srng-row { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 10px; background: rgba(255,255,255,0.08); border-left: 5px solid var(--rc); color: #fff; font-weight: 700; font-size: 13px; }
.srng-row b { margin-left: auto; color: #fff59d; font-variant-numeric: tabular-nums; }
.srng-row small { color: var(--rc); font-weight: 800; }
.srng-new { font-size: 10px; background: #ffd54f; color: #4a0d0d; border-radius: 6px; padding: 0 4px; }
.srng-up { margin: 10px auto; display: block; }
#santa-roll { position: fixed; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center; pointer-events: none; background: radial-gradient(circle, rgba(0,0,0,0.35), rgba(0,0,0,0.6)); }
#santa-roll .box { min-width: 260px; padding: 18px 26px; border-radius: 22px; text-align: center; color: #fff; font: 800 22px/1.25 Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif;
  background: linear-gradient(180deg, #c62828, #6d0f0f); border: 4px solid #ffd54f; box-shadow: 0 0 40px rgba(255,213,79,0.6); }
#santa-roll .reel { font-size: 30px; min-height: 40px; }
#santa-roll .rar { font-size: 16px; color: var(--rc); text-shadow: 0 0 12px var(--rc); }
#santa-roll img { width: 120px; height: 120px; object-fit: contain; display: block; margin: 6px auto; }
#santa-roll.reveal .box { animation: srng-pop 0.4s cubic-bezier(.2,1.6,.4,1); }
@keyframes srng-pop { from { transform: scale(0.5); } to { transform: scale(1); } }
#santa-chances-btn { position: fixed; right: 14px; bottom: calc(200px + env(safe-area-inset-bottom, 0px)); z-index: 8; padding: 8px 14px; border-radius: 999px; font: 800 14px Fredoka, system-ui, sans-serif; color: #fff; background: #c62828; border: 2px solid #ffd54f; }
`;

export function createSantaRng(ctx) {
  const { scene, play = () => {}, popup = () => {}, announce = () => {} } = ctx;
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.appendChild(css);
  const m = buildMachine(scene);
  let toggle = () => {};
  let rolling = null; // { t, result, names }
  let wasNear = false;

  const overlay = document.createElement('div');
  overlay.id = 'santa-roll';
  overlay.hidden = true;
  overlay.innerHTML = '<div class="box"><div class="reel"></div><div class="rar"></div></div>';
  document.body.appendChild(overlay);
  // 📱 手機冇 I 掣：行近部機出一粒「📊 Chances」
  const chancesBtn = document.createElement('button');
  chancesBtn.id = 'santa-chances-btn';
  chancesBtn.textContent = '📊 Chances & Upgrades';
  chancesBtn.hidden = true;
  chancesBtn.addEventListener('click', () => toggle('santaRng'));
  document.body.appendChild(chancesBtn);

  function panelHtml() {
    const s = sr();
    const lvl = Math.min(s.luck, SANTA_LUCK_LEVELS.length - 1);
    const next = SANTA_LUCK_LEVELS[lvl + 1];
    const rows = santaPool().map((a) => `<div class="srng-row" style="--rc:${rarityInfo(a.rarity).color}"><span>${a.emoji}</span><span>${a.name} ${a.isNew ? '<span class="srng-new">NEW</span>' : ''}<br><small>${a.rarity}</small></span><b>${a.chance < 0.1 ? a.chance.toFixed(2) : a.chance.toFixed(1)}%</b></div>`).join('');
    return `<div class="srng-top"><span class="srng-pill">🎰 Spins: ${s.spins}</span><span class="srng-pill">💰 Next roll: $${fmt(rollCost())}</span><span class="srng-pill">🍀 Luck x${luckMult()}</span></div>
      <p class="hint" style="text-align:center">Press <kbd>E</kbd> at the machine to roll. Every 5 spins, a roll costs a little more.</p>
      ${next ? `<button class="srng-up" data-srng="luck">🍀 Upgrade Luck → x${next.luck} ($${fmt(next.cost)})</button>` : '<p class="hint" style="text-align:center">🍀 Luck is MAX!</p>'}
      <div class="srng-list">${rows}</div>`;
  }
  extraPanels.santaRng = ['🎰 Santa RNG Machine', panelHtml, 'I'];
  $('panel-body').addEventListener('click', (e) => {
    if ($('panel').dataset.kind !== 'santaRng') return;
    const b = e.target.closest('button[data-srng]');
    if (!b) return;
    const s = sr();
    const next = SANTA_LUCK_LEVELS[s.luck + 1];
    if (b.dataset.srng === 'luck' && next) {
      if (state.money < next.cost) {
        play('wrong');
        popup('💰 Not enough money yet!');
      } else {
        state.money -= next.cost;
        s.luck += 1;
        save();
        play('upgrade');
        popup(`🍀 Santa RNG luck is now x${next.luck}!`);
      }
    }
    $('panel-body').innerHTML = panelHtml();
  });

  function roll() {
    if (rolling) return;
    const cost = rollCost();
    if (state.money < cost) {
      play('wrong');
      popup(`💰 You need $${fmt(cost)} to roll!`);
      return;
    }
    state.money -= cost;
    sr().spins += 1;
    const result = pick();
    const names = santaPool();
    rolling = { t: 0, result, names, last: -1 };
    overlay.hidden = false;
    overlay.classList.remove('reveal');
    play('drumroll');
    save();
  }
  function reveal() {
    const a = rolling.result;
    ctx.giveChestReward({ name: a.name, rarity: a.rarity });
    save();
    ctx.renderHotbar?.();
    const info = rarityInfo(a.rarity);
    overlay.classList.add('reveal');
    overlay.querySelector('.box').style.setProperty('--rc', info.color);
    overlay.querySelector('.reel').innerHTML = `${ctx.petPic ? ctx.petPic(a.name, { rarity: a.rarity }) : ''}${a.emoji} ${a.name}`;
    overlay.querySelector('.rar').textContent = `★ ${a.rarity.toUpperCase()} ★${a.isNew ? ' · NEW!' : ''}`;
    play(LUCKY.includes(a.rarity) ? 'magic' : 'ding');
    if (LUCKY.includes(a.rarity)) announce(`🎰 WOW! You rolled a ${a.rarity.toUpperCase()} ${a.name}!`);
    else popup(`🎰 You got a ${a.name}! (in your Pets)`);
    setTimeout(() => {
      overlay.hidden = true;
      rolling = null;
    }, 1800);
    rolling.done = true;
  }

  return {
    setToggle(fn) {
      toggle = fn;
    },
    near: (pos) => Math.hypot(pos.x - SANTA_RNG.x, pos.z - SANTA_RNG.z) < ACT,
    openPanel: () => toggle('santaRng'),
    interaction(pos) {
      if (Math.hypot(pos.x - SANTA_RNG.x, pos.z - SANTA_RNG.z) > ACT) return null;
      return { prompt: `<kbd>E</kbd> 🎰 Roll the Santa RNG ($${fmt(rollCost())}) · <kbd>I</kbd> chances`, action: roll };
    },
    update(dt, time, pos) {
      // 部機動畫
      m.star.rotation.y = time * 1.5;
      m.star.position.y = 6 + Math.sin(time * 2) * 0.12;
      m.ring.material.opacity = 0.35 + Math.sin(time * 3) * 0.15;
      const blink = (time % 4) < 0.12;
      m.eyes.forEach((e) => (e.scale.y = blink ? 0.15 : 1));
      const spinning = rolling && !rolling.done;
      m.gifts.forEach((b, i) => {
        b.rotation.y += dt * (spinning ? 8 : 0.4);
        b.position.y = 3.7 + (i % 3) * 0.35 + (spinning ? Math.abs(Math.sin(time * 14 + i)) * 0.4 : 0);
      });
      m.lever.rotation.x = spinning ? -0.9 : THREE.MathUtils.lerp(m.lever.rotation.x, 0, Math.min(1, dt * 4));
      // 轉盤
      if (rolling && !rolling.done) {
        rolling.t += dt;
        const step = Math.floor(rolling.t * (14 - rolling.t * 4));
        if (step !== rolling.last) {
          rolling.last = step;
          const a = rolling.names[Math.floor(Math.random() * rolling.names.length)];
          overlay.querySelector('.reel').textContent = `${a.emoji} ${a.name}`;
          overlay.querySelector('.rar').textContent = '';
          play('click');
        }
        if (rolling.t >= SANTA_ROLL_SECONDS) reveal();
      }
      const n = !!pos && Math.hypot(pos.x - SANTA_RNG.x, pos.z - SANTA_RNG.z) < ACT;
      if (n !== wasNear) {
        wasNear = n;
        chancesBtn.hidden = !(n && document.body.classList.contains('mobile'));
      }
    },
    debug: { roll, pool: santaPool, pick },
  };
}
