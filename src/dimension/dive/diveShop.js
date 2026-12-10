// 🛒 Rud's Dive Shop v4（Issue #38；2026-12-10 12:04 小朋友：「I DONT WANT THAT MANY UPGRADES AT RUDS AND ALSO THE UI … ARE UGLY」）
//   淨係 2 樣嘢：🤿 Swim Suit（air + 快 + 燈）同 🥅 Net（捉得易），每樣 3 級（一行 3 張卡：1 → 2 → 3，要順序買）
//   左邊大 3D 轉盤：潛水員着住你嘅 Gear（hover／撳一張卡 = 試着），借 bunkerHunt/shopPreview.js（唔開新 WebGL context，手機都得）
//   底：🪢 由去過嘅地帶開始（Rud 條繩）+ 🌊 START DIVE；統計一行細字 + 🗝️
//   樣：diveShop.css（深藍磨砂玻璃 + 拐杖糖邊，用 dimension.css 嘅 --kd-* 色）
// 價錢喺 src/data/dive.js（DIVE_SUITS / DIVE_NETS）
//
// const shop = createDiveShop({ root, play, onDive(zoneId), onClose, renderer, isMobile })
//   shop.open()、shop.close()、shop.isOpen

import * as THREE from 'three';
import { state, save } from '../../state.js';
import { addSounds } from '../../sound.js';
import { short } from '../../format.js';
import { spendCanes } from '../../winterCurrency.js';
import { DIVE_PETS } from '../../data/divePets.js';
import { DIVE_SUITS, DIVE_NETS, DIVE_ZONES } from '../../data/dive.js';
import { diveSave, gearOf } from './dive.js';
import { buildDiver } from './diver.js';
import { createShopPreview } from '../bunkerHunt/shopPreview.js';
import './diveShop.css';

addSounds({
  kdBuy: (t, { arp, noise }) => {
    noise(t, 0.12, { vol: 0.1, freq: 3000, type: 'highpass' });
    arp(t, [659, 880, 1175, 1568], 0.06, { type: 'triangle', vol: 0.12 });
  },
  kdNope: (t, { tone }) => tone(180, t, 0.2, { type: 'square', vol: 0.06 }),
});

const QUOTES = [
  'Better gear = longer dives = rarer pets! 🐟',
  'The deeper you swim, the darker it gets... and the rarer the pets! 🌑',
  'Find the bubble vents to refill your air! 🫧',
  'Open the sunken presents for Candy Canes! 🎁',
  'A better net makes the green zone bigger. Trust me! 🥅',
];
const CATS = [
  { id: 'suit', name: 'Swim Suit', emoji: '🤿', list: DIVE_SUITS, tip: 'More air, faster swimming, brighter lamp', stat: (it) => [`🫧 ${it.air}s air`, `🏊 ${it.speed} m/s`, `🔦 ${it.lamp} m`] },
  { id: 'net', name: 'Net', emoji: '🥅', list: DIVE_NETS, tip: 'Catch from further away, bigger green zone, more luck', stat: (it) => [`📏 ${it.range} m`, `🟩 +${Math.round(it.zone * 100)}%`, `🍀 x${it.luck}`] },
];
const catOf = (id) => CATS.find((c) => c.id === id);

export function createDiveShop({ root, play, onDive, onClose, renderer, isMobile }) {
  const el = document.createElement('div');
  el.className = 'rds';
  el.hidden = true;
  root.appendChild(el);
  let msgT = 0;
  let zone = 'shallows';
  let pick = null; // { cat, i } = 試着緊
  const pv = renderer ? createShopPreview({ renderer, mobile: () => !!isMobile?.() }) : null;
  const S = { get isOpen() { return !el.hidden; } };

  // 🤿 試着：而家嘅 Gear + 換咗一樣
  function previewItem(gear) {
    return {
      id: `dive:${gear.suit}-${gear.net}`,
      build: () => {
        const d = buildDiver({ scale: 1 });
        d.setGear(gear);
        d.setYaw(0);
        const g = new THREE.Group();
        g.add(d.group);
        const vel = new THREE.Vector3();
        const look = new THREE.Vector3(1, 0, 0);
        for (let i = 0; i < 40; i++) d.update(0.1, i * 0.1, { vel, look, moving: false }); // 先擺好姿勢先量大細（轉盤 frame()）
        d.group.rotation.y = -0.5;
        let last = 0;
        g.userData.animate = (t) => {
          const dt = Math.min(0.1, Math.max(0, t - last));
          last = t;
          // 企喺度浮浮地，踢吓腳；每 5 秒揮一次網
          if (t % 5 < dt) d.swing();
          d.update(dt, t, { vel, look, moving: false });
          d.group.rotation.y = -0.5;
          d.group.position.y = Math.sin(t * 1.6) * 0.05;
        };
        g.userData.fit = 'tall';
        return g;
      },
    };
  }
  function showPreview() {
    const g = { ...gearOf() };
    let color = '#7fe7ff';
    let it = null;
    let c = null;
    if (pick) {
      c = catOf(pick.cat);
      it = c.list[pick.i];
      g[c.id] = pick.i;
      color = it?.color || color;
    }
    pv?.show(previewItem(g), color);
    const nm = el.querySelector('.rds-pvname');
    if (nm) {
      nm.innerHTML = it
        ? `<b style="color:${it.color}">${it.emoji} ${it.name}</b><small>${it.desc}</small>`
        : `<b>🤿 You</b><small>${DIVE_SUITS[g.suit].name} + ${DIVE_NETS[g.net].name}</small>`;
    }
  }

  function card(c, it, i, cur) {
    const owned = i <= cur;
    const next = i === cur + 1;
    const poor = (state.candyCanes || 0) < it.price;
    const btn = i === cur ? '<span class="tag on">✅ USING</span>'
      : owned ? '<span class="tag">✔ OWNED</span>'
        : next ? `<button data-buy="${c.id}" data-i="${i}" class="buy${poor ? ' poor' : ''}">🍭 ${short(it.price)}</button>`
          : `<span class="tag lock">🔒 ${short(it.price)}</span>`;
    const sel = pick && pick.cat === c.id && pick.i === i;
    return `<div class="rds-card${i === cur ? ' on' : ''}${!owned && !next ? ' locked' : ''}${sel ? ' sel' : ''}" data-cat="${c.id}" data-i="${i}" style="--c:${it.color}">
      <span class="lv">${'★'.repeat(i + 1)}</span>
      <span class="em">${it.emoji}</span>
      <b class="nm">${it.name}</b>
      <span class="st">${c.stat(it).map((x) => `<i>${x}</i>`).join('')}</span>
      ${btn}
    </div>`;
  }
  function rowsHtml() {
    const d = diveSave();
    return CATS.map((c) => {
      const cur = d[c.id] | 0;
      return `<section class="rds-row">
        <h3>${c.emoji} ${c.name} <small>${c.tip}</small></h3>
        <div class="rds-cards">${c.list.map((it, i) => card(c, it, i, cur)).join('<span class="arrow">›</span>')}</div>
      </section>`;
    }).join('');
  }
  function zonesHtml() {
    const d = diveSave();
    if (!d.zones.includes(zone)) zone = 'shallows';
    return DIVE_ZONES.map((z) => {
      const ok = d.zones.includes(z.id);
      return `<button data-zone="${z.id}" class="${zone === z.id ? 'on' : ''}" ${ok ? '' : 'disabled'} title="${ok ? z.name : 'Reach this zone first!'}"><span>${ok ? z.emoji : '🔒'}</span><small>${z.name}</small></button>`;
    }).join('');
  }

  function render() {
    const d = diveSave();
    el.innerHTML = `
      <div class="rds-panel">
        <header>
          <span class="rds-badge">🤿</span>
          <div class="ttl"><h2>Rud's Dive Shop</h2><small>🤿 <b>Rud:</b> ${QUOTES[(d.dives || 0) % QUOTES.length]}</small></div>
          <span class="rds-canes">🍭 <b></b></span>
          <button class="rds-x" data-x aria-label="Close">✕</button>
        </header>
        <div class="rds-main">
          <div class="rds-stage">
            <canvas class="rds-pv"></canvas>
            <div class="rds-pvname"></div>
          </div>
          <div class="rds-rows"></div>
        </div>
        <footer>
          <div class="rds-zones"><b>🪢 Start at</b><div class="zl"></div></div>
          <button class="rds-go" data-go>🌊 START DIVE!</button>
        </footer>
        <div class="rds-stats"></div>
        <div class="rds-msg"></div>
      </div>`;
    refresh();
    if (pv) {
      pv.mount(el.querySelector('.rds-pv'));
      pv.start();
    } else el.querySelector('.rds-pv').remove();
    showPreview();
  }
  function refresh() {
    const d = diveSave();
    const found = DIVE_PETS.filter((p) => state.indexFound?.includes(p.name)).length;
    el.querySelector('.rds-canes b').textContent = short(state.candyCanes || 0);
    el.querySelector('.rds-rows').innerHTML = rowsHtml();
    el.querySelector('.rds-zones .zl').innerHTML = zonesHtml();
    el.querySelector('.rds-stats').innerHTML = `<span>🌊 ${d.dives || 0} dives</span><span>🎣 ${d.caught || 0} caught</span><span>📖 ${found}/${DIVE_PETS.length} pets</span><span>🌑 ${d.bestDepth || 0} m</span><span class="key">${d.secretKey ? '🗝️ Key: FOUND 🤫' : '🗝️ Key: ???'}</span>`;
    const z = DIVE_ZONES.find((q) => q.id === zone);
    el.querySelector('.rds-go').textContent = zone === 'shallows' ? '🌊 START DIVE!' : `🪢 DIVE TO ${z.name.toUpperCase()}!`;
  }

  function msg(text, bad = false) {
    const m = el.querySelector('.rds-msg');
    if (!m) return;
    m.textContent = text;
    m.classList.toggle('bad', bad);
    m.classList.add('show');
    clearTimeout(msgT);
    msgT = setTimeout(() => el.querySelector('.rds-msg')?.classList.remove('show'), 2600);
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    const cardEl = e.target.closest('.rds-card');
    if (!b && cardEl) {
      // 📱 撳一張卡 = 試着
      pick = { cat: cardEl.dataset.cat, i: +cardEl.dataset.i };
      el.querySelectorAll('.rds-card').forEach((x) => x.classList.toggle('sel', x === cardEl));
      showPreview();
      return;
    }
    if (!b) return;
    if (b.dataset.x != null) return close();
    if (b.dataset.zone) {
      zone = b.dataset.zone;
      refresh();
      return;
    }
    if (b.dataset.go != null) {
      close(true);
      onDive?.(zone);
      return;
    }
    if (b.dataset.buy) {
      const d = diveSave();
      const c = catOf(b.dataset.buy);
      const i = +b.dataset.i;
      const it = c.list[i];
      if (!spendCanes(it.price)) {
        play('kdNope');
        return msg(`Not enough Candy Canes! You need ${short(it.price - (state.candyCanes || 0))} more 🍭`, true);
      }
      d[c.id] = i;
      save();
      play('kdBuy');
      pick = null;
      refresh();
      showPreview();
      pv?.celebrate();
      msg(`${it.emoji} You got the ${it.name}!`);
    }
  });
  el.addEventListener('pointerover', (e) => {
    const cardEl = e.target.closest?.('.rds-card');
    if (!cardEl || e.pointerType === 'touch') return;
    const h = { cat: cardEl.dataset.cat, i: +cardEl.dataset.i };
    if (pick && pick.cat === h.cat && pick.i === h.i) return;
    pick = h;
    showPreview();
  });
  el.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'touch' || !pick) return;
    if (e.relatedTarget?.closest?.('.rds-rows')) return;
    if (!e.target.closest?.('.rds-rows')) return;
    pick = null;
    showPreview();
  });
  // 🖱️ 拖個轉盤
  let dragX = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.classList?.contains('rds-pv')) dragX = e.clientX;
  });
  window.addEventListener('pointermove', (e) => {
    if (dragX == null) return;
    pv?.drag(e.clientX - dragX);
    dragX = e.clientX;
  });
  window.addEventListener('pointerup', () => (dragX = null));
  window.addEventListener('keydown', (e) => {
    if (el.hidden) return;
    if (e.code === 'Escape') close();
  });

  function open() {
    pick = null;
    render();
    el.hidden = false;
  }
  function close(silent) {
    if (el.hidden) return;
    el.hidden = true;
    pv?.dispose(); // 收返 render target + 模型
    if (!silent) onClose?.();
  }
  S.open = open;
  S.close = close;
  S.render = render;
  return S;
}
