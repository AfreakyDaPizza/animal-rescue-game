// 🛒 Rud's Dive Shop v3（Issue #38；小朋友：「better geres」）：同 Rud 傾完偈就彈出嚟
//   5 款 Gear（分頁）：🤿 Swim Suits（air + 快）、🫧 Air Tanks（多啲 air + 盔甲）、🦶 Fins（快 + 💨 Dash）、🥅 Nets（捉得易）、🔦 Lights（深海睇得遠）
//   右邊 3D 轉盤：潛水員着住你嘅 Gear（hover／揀一樣 = 試着），借 bunkerHunt/shopPreview.js（唔開新 WebGL context）
//   🪢 由去過嘅地帶開始（Rud 條繩）+ 統計 + 🗝️ + 🌊 START DIVE
// 價錢喺 src/data/dive.js（DIVE_SUITS / DIVE_TANKS / DIVE_FINS / DIVE_NETS / DIVE_LIGHTS），要順序買
//
// const shop = createDiveShop({ root, play, onDive(zoneId), onClose, renderer, isMobile })
//   shop.open()、shop.close()、shop.isOpen

import * as THREE from 'three';
import { state, save } from '../../state.js';
import { addSounds } from '../../sound.js';
import { short } from '../../format.js';
import { spendCanes } from '../../winterCurrency.js';
import { DIVE_PETS } from '../../data/divePets.js';
import { DIVE_SUITS, DIVE_NETS, DIVE_TANKS, DIVE_FINS, DIVE_LIGHTS, DIVE_ZONES } from '../../data/dive.js';
import { diveSave, gearOf } from './dive.js';
import { buildDiver } from './diver.js';
import { createShopPreview } from '../bunkerHunt/shopPreview.js';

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
  'Fins make you faster AND give you a stronger DASH (Q)! 💨',
  'Golden rings give Candy Canes and air. Swim through them! 🌟',
  'Air Tanks have ARMOR: you lose less air when something bonks you. 🛢️',
  'A Dive Light lets you see further in The Abyss. 🔦',
  'Open the sunken presents for Candy Canes! 🎁',
];
const CATS = [
  { id: 'suit', key: 'suit', name: 'Suits', emoji: '🤿', list: DIVE_SUITS, tip: 'more air + faster', stat: (it) => `🫧 ${it.air}s air · 🏊 speed ${it.speed}` },
  { id: 'tank', key: 'tank', name: 'Tanks', emoji: '🫧', list: DIVE_TANKS, tip: 'extra air + armor', stat: (it) => `🫧 +${it.air}s air · 🛡️ ${Math.round(it.armor * 100)}% armor` },
  { id: 'fins', key: 'fins', name: 'Fins', emoji: '🦶', list: DIVE_FINS, tip: 'faster + stronger dash', stat: (it) => `🏊 +${Math.round((it.speedMul - 1) * 100)}% speed · 💨 dash ${it.dash} · ⏱️ ${it.dashCd}s` },
  { id: 'net', key: 'net', name: 'Nets', emoji: '🥅', list: DIVE_NETS, tip: 'easier catching', stat: (it) => `📏 ${it.range}m · 🟩 +${Math.round(it.zone * 100)}% · 🍀 x${it.luck}${it.slow ? ` · 🐢 -${Math.round(it.slow * 100)}%` : ''}` },
  { id: 'light', key: 'light', name: 'Lights', emoji: '🔦', list: DIVE_LIGHTS, tip: 'see in the dark', stat: (it) => `💡 ${it.range}m light · 👀 +${Math.round(it.see * 100)}% in the deep` },
];

export function createDiveShop({ root, play, onDive, onClose, renderer, isMobile }) {
  const el = document.createElement('div');
  el.className = 'kds';
  el.hidden = true;
  root.appendChild(el);
  let msgT = 0;
  let cat = 'suit';
  let zone = 'shallows';
  let hover = null; // { cat, i }
  const pv = renderer ? createShopPreview({ renderer, mobile: () => !!isMobile?.() }) : null;
  const S = { get isOpen() { return !el.hidden; } };

  // 🤿 試着：而家嘅 Gear + 換咗一樣
  function previewItem(gear) {
    const sig = `${gear.suit}-${gear.tank}-${gear.fins}-${gear.net}-${gear.light}`;
    return {
      id: `dive:${sig}`,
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
          // 企喺度浮浮地，踢吓腳；每 6 秒揮一次網
          if (t % 6 < dt) d.swing();
          d.update(dt, t, { vel, look, moving: false });
          d.group.rotation.y = -0.5;
          d.group.position.y = Math.sin(t * 1.6) * 0.04;
        };
        g.userData.fit = 'tall';
        return g;
      },
    };
  }
  function showPreview() {
    if (!pv) return;
    const g = { ...gearOf() };
    let color = '#7fe7ff';
    if (hover) {
      const c = CATS.find((x) => x.id === hover.cat);
      g[c.key] = hover.i;
      color = c.list[hover.i]?.color || color;
    }
    pv.show(previewItem(g), color);
    const c = hover ? CATS.find((x) => x.id === hover.cat) : null;
    const it = c ? c.list[hover.i] : null;
    const nm = el.querySelector('.kds-pvname');
    if (nm) nm.innerHTML = it ? `<b style="color:${it.color}">${it.emoji} ${it.name}</b><small>${c.stat(it)}</small>` : '<b>🤿 Your diver</b><small>Hover the gear to try it on!</small>';
  }

  function list() {
    const d = diveSave();
    const c = CATS.find((x) => x.id === cat);
    const cur = d[c.key] | 0;
    return c.list.map((it, i) => {
      const owned = i <= cur;
      const next = i === cur + 1;
      const btn = i === cur ? '<button disabled>✅ USING</button>'
        : owned ? '<button disabled>✔ OWNED</button>'
          : next ? `<button data-buy="${c.id}" data-i="${i}" ${(state.candyCanes || 0) < it.price ? 'class="poor"' : ''}>🍭 ${short(it.price)}</button>`
            : '<button disabled>🔒</button>';
      return `<div class="item ${i === cur ? 'on' : ''} ${!owned && !next ? 'lock' : ''}" data-hov="${c.id}" data-i="${i}" style="--c:${it.color}"><span class="em">${it.emoji}</span><span class="nm"><b>${it.name}</b><small>${c.stat(it)}</small><small>${it.desc}</small></span>${btn}</div>`;
    }).join('');
  }
  function loadout() {
    const d = diveSave();
    return CATS.map((c) => {
      const it = c.list[Math.min(d[c.key] | 0, c.list.length - 1)];
      return `<span title="${it.name}" style="--c:${it.color}">${it.emoji}<small>${(d[c.key] | 0) + 1}/${c.list.length}</small></span>`;
    }).join('');
  }
  function zonesHtml() {
    const d = diveSave();
    if (!d.zones.includes(zone)) zone = 'shallows';
    return DIVE_ZONES.map((z) => {
      const ok = d.zones.includes(z.id);
      return `<button data-zone="${z.id}" class="${zone === z.id ? 'on' : ''}" ${ok ? '' : 'disabled'} title="${ok ? z.name : 'Reach this zone first!'}">${ok ? z.emoji : '🔒'}<small>${z.name}</small></button>`;
    }).join('');
  }

  function render() {
    const d = diveSave();
    const found = DIVE_PETS.filter((p) => state.indexFound?.includes(p.name)).length;
    el.innerHTML = `
      <header><h2>🤿 RUD'S DIVE SHOP</h2><span class="canes">🍭 ${short(state.candyCanes || 0)}</span><button class="x" data-x>✕</button></header>
      <div class="quote">🤿 <b>Rud:</b> ${QUOTES[(d.dives || 0) % QUOTES.length]}</div>
      <div class="kds-main">
        <div class="kds-left">
          <div class="kds-tabs">${CATS.map((c) => `<button data-cat="${c.id}" class="${c.id === cat ? 'on' : ''}">${c.emoji}<span>${c.name}</span></button>`).join('')}</div>
          <div class="kds-tip"></div>
          <div class="kds-list"></div>
        </div>
        <div class="kds-right">
          <canvas class="kds-pv"></canvas>
          <div class="kds-pvname"></div>
          <div class="kds-load"></div>
        </div>
      </div>
      <div class="stats">
        <span>🌊 ${d.dives || 0} dives</span><span>🎣 ${d.caught || 0} pets caught</span><span>📖 ${found}/${DIVE_PETS.length} dive pets found</span><span>🌑 deepest ${d.bestDepth || 0} m</span><span>🌟 ${d.rings || 0} rings</span>
        <span class="key">${d.secretKey ? '🗝️ Secret Christmas Key: FOUND! 🤫' : '🗝️ Secret Christmas Key: ???'}</span>
      </div>
      <div class="kds-zones"><b>🪢 Start at:</b><div class="zl"></div></div>
      <button class="go" data-go>🌊 START DIVE!</button>
      <div class="msg"></div>`;
    refresh();
    if (pv) {
      const cv = el.querySelector('.kds-pv');
      pv.mount(cv);
      pv.start();
      showPreview();
    } else el.querySelector('.kds-pv').remove();
  }
  function refresh() {
    const c = CATS.find((x) => x.id === cat);
    el.querySelector('.canes').textContent = `🍭 ${short(state.candyCanes || 0)}`;
    el.querySelectorAll('.kds-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.cat === cat));
    el.querySelector('.kds-tip').textContent = `${c.emoji} ${c.name}: ${c.tip}. Buy them in order!`;
    el.querySelector('.kds-list').innerHTML = list();
    el.querySelector('.kds-load').innerHTML = loadout();
    el.querySelector('.kds-zones .zl').innerHTML = zonesHtml();
    const z = DIVE_ZONES.find((q) => q.id === zone);
    el.querySelector('.go').textContent = zone === 'shallows' ? '🌊 START DIVE!' : `🪢 DIVE TO ${z.name.toUpperCase()}!`;
  }

  function msg(text) {
    const m = el.querySelector('.msg');
    if (m) m.textContent = text;
    clearTimeout(msgT);
    msgT = setTimeout(() => { const n = el.querySelector('.msg'); if (n) n.textContent = ''; }, 2600);
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    const row = e.target.closest('.item');
    if (!b && row) {
      // 📱 撳一行 = 試着
      hover = { cat: row.dataset.hov, i: +row.dataset.i };
      showPreview();
      return;
    }
    if (!b) return;
    if (b.dataset.x != null) return close();
    if (b.dataset.cat) {
      cat = b.dataset.cat;
      hover = null;
      refresh();
      showPreview();
      return;
    }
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
      const c = CATS.find((x) => x.id === b.dataset.buy);
      const i = +b.dataset.i;
      const it = c.list[i];
      if (!spendCanes(it.price)) {
        play('kdNope');
        return msg(`Not enough Candy Canes! You need ${short(it.price - (state.candyCanes || 0))} more 🍭`);
      }
      d[c.key] = i;
      save();
      play('kdBuy');
      hover = null;
      refresh();
      showPreview();
      pv?.celebrate();
      msg(`${it.emoji} You got the ${it.name}!`);
    }
  });
  el.addEventListener('pointerover', (e) => {
    const row = e.target.closest?.('.item');
    if (!row || e.pointerType === 'touch') return;
    const h = { cat: row.dataset.hov, i: +row.dataset.i };
    if (hover && hover.cat === h.cat && hover.i === h.i) return;
    hover = h;
    showPreview();
  });
  el.addEventListener('pointerleave', () => {
    if (!hover) return;
    hover = null;
    showPreview();
  });
  // 🖱️ 拖個轉盤
  let dragX = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.classList?.contains('kds-pv')) dragX = e.clientX;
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
    hover = null;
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
