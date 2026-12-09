// 🛒 Rud's Dive Shop（Issue #38 第 2 階段）：同 Rud 傾完偈就彈出嚟
//   🤿 Swim Suits（更多 air、游快啲）+ 🥅 Nets（捉得遠啲、綠色位大啲、運氣好啲），用 🍭 Candy Canes 買（要順序買）
//   統計（潛咗幾多次、捉咗幾多隻、最深）+ 🗝️ 秘密鑰匙 + 🌊 START DIVE
// 價錢喺 src/data/dive.js（DIVE_SUITS / DIVE_NETS）
//
// const shop = createDiveShop({ root, play, onDive, onClose })
//   shop.open()、shop.close()、shop.isOpen

import { state, save } from '../../state.js';
import { addSounds } from '../../sound.js';
import { short } from '../../format.js';
import { spendCanes } from '../../winterCurrency.js';
import { DIVE_PETS } from '../../data/divePets.js';
import { DIVE_SUITS, DIVE_NETS } from '../../data/dive.js';
import { diveSave } from './dive.js';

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
  'Swim UP into the glowing hole to come back. ⬆',
];

export function createDiveShop({ root, play, onDive, onClose }) {
  const el = document.createElement('div');
  el.className = 'kds';
  el.hidden = true;
  root.appendChild(el);
  let msgT = 0;
  const S = { get isOpen() { return !el.hidden; } };

  function row(list, cur, kind) {
    return list.map((it, i) => {
      const owned = i <= cur;
      const next = i === cur + 1;
      const stat = kind === 'suit'
        ? `🫧 ${it.air}s air · 🏊 speed ${it.speed}`
        : `📏 ${it.range}m · 🟩 +${Math.round(it.zone * 100)}% · 🍀 x${it.luck}${it.slow ? ` · 🐢 -${Math.round(it.slow * 100)}%` : ''}`;
      const btn = i === cur ? '<button disabled>✅ USING</button>'
        : owned ? '<button disabled>✔ OWNED</button>'
          : next ? `<button data-buy="${kind}" data-i="${i}" ${(state.candyCanes || 0) < it.price ? 'class="poor"' : ''}>🍭 ${short(it.price)}</button>`
            : '<button disabled>🔒</button>';
      return `<div class="item ${i === cur ? 'on' : ''} ${!owned && !next ? 'lock' : ''}" style="--c:${it.color}"><span class="em">${it.emoji}</span><span class="nm"><b>${it.name}</b><small>${stat}</small><small>${it.desc}</small></span>${btn}</div>`;
    }).join('');
  }

  function render() {
    const d = diveSave();
    const found = DIVE_PETS.filter((p) => state.indexFound?.includes(p.name)).length;
    el.innerHTML = `
      <header><h2>🤿 RUD'S DIVE SHOP</h2><span class="canes">🍭 ${short(state.candyCanes || 0)}</span><button class="x" data-x>✕</button></header>
      <div class="quote">🤿 <b>Rud:</b> ${QUOTES[(d.dives || 0) % QUOTES.length]}</div>
      <div class="cols">
        <div><h3>🤿 Swim Suits <small>(more air)</small></h3>${row(DIVE_SUITS, d.suit | 0, 'suit')}</div>
        <div><h3>🥅 Nets <small>(easier catching)</small></h3>${row(DIVE_NETS, d.net | 0, 'net')}</div>
      </div>
      <div class="stats">
        <span>🌊 ${d.dives || 0} dives</span><span>🎣 ${d.caught || 0} pets caught</span><span>📖 ${found}/${DIVE_PETS.length} dive pets found</span><span>🌑 deepest ${d.bestDepth || 0} m</span>
        <span class="key">${d.secretKey ? '🗝️ Secret Christmas Key: FOUND! 🤫' : '🗝️ Secret Christmas Key: ???'}</span>
      </div>
      <button class="go" data-go>🌊 START DIVE!</button>
      <div class="msg"></div>`;
  }

  function msg(text) {
    const m = el.querySelector('.msg');
    if (m) m.textContent = text;
    clearTimeout(msgT);
    msgT = setTimeout(() => { const n = el.querySelector('.msg'); if (n) n.textContent = ''; }, 2600);
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.x != null) return close();
    if (b.dataset.go != null) {
      close(true);
      onDive?.();
      return;
    }
    if (b.dataset.buy) {
      const d = diveSave();
      const list = b.dataset.buy === 'suit' ? DIVE_SUITS : DIVE_NETS;
      const i = +b.dataset.i;
      const it = list[i];
      if (!spendCanes(it.price)) {
        play('kdNope');
        return msg(`Not enough Candy Canes! You need ${short(it.price - (state.candyCanes || 0))} more 🍭`);
      }
      if (b.dataset.buy === 'suit') d.suit = i;
      else d.net = i;
      save();
      play('kdBuy');
      render();
      msg(`${it.emoji} You got the ${it.name}!`);
    }
  });
  window.addEventListener('keydown', (e) => {
    if (el.hidden) return;
    if (e.code === 'Escape') close();
  });

  function open() {
    render();
    el.hidden = false;
  }
  function close(silent) {
    if (el.hidden) return;
    el.hidden = true;
    if (!silent) onClose?.();
  }
  S.open = open;
  S.close = close;
  S.render = render;
  return S;
}
