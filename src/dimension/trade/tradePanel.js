// 🛒 Village Trade 面板（Issue #41）：同商人傾完偈彈出嚟（Dimension 深藍磨砂玻璃款，手機全畫面）
// const p = createTradePanel({ root, play, isMobile, onClose, onBuy(offer) → res, onBuff(id) → res, stock() })
//   p.open(kind, stock)、p.close(silent)、p.refresh()、p.isOpen
// kind：'golem' | 'warden' | 'pets' | 'mystery'

import { golemPic, golemsOwned, golemSave, isWildGolem, golemPct, equipGolem } from '../../runeGolems.js';
import { golemInfo, GOLEM_BOOSTS, runeInfo } from '../../data/runeForge.js';
import { petPic } from '../../animalPics.js';
import { rarityInfo } from '../../data/balance.js';
import { WARDEN_DETECTORS, WARDEN_SHOVELS, WILD_BOOST_MULT, TRADE_START_MINUTE } from '../../data/villageTrade.js';
import { CURRENCY, have, costList, tradeSave, wildBuffCost, tradeWindow } from './tradeShop.js';
import { huntSave } from '../bunkerHunt/hunt.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const INFO = {
  golem: { title: 'GOLEM VILLAGER', acc: '#9cff6b', avatar: '🗿', cur: ['cores', 'chips', 'wood', 'copper', 'iron', 'clay', 'icy', 'wild'],
    say: 'Hrrm! Brand new golems from the old ruins. Each one gives you a boost. Make one 🌿 WILD and it gets BIG and STRONG!' },
  warden: { title: 'WARDEN TRADER', acc: '#7fdcff', avatar: '🛡️', cur: ['cores', 'chips', 'iron', 'icy', 'wild'],
    say: 'Better gear for the bunker hunt! A better detector finds bunkers from further away. A better shovel digs faster!' },
  pets: { title: 'PET SELLER', acc: '#ff9ccf', avatar: '🐾', cur: ['canes', 'cores', 'chips', 'icy'],
    say: 'New little friends every hour! Only one of each, so be quick! 💗' },
  mystery: { title: 'MYSTERY TRADER', acc: '#ffd54f', avatar: '🎁', cur: ['canes', 'cores', 'chips'],
    say: "What's inside? Nobody knows! That's the fun part! Hehehe..." },
};
const fmt = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function createTradePanel({ root, play, isMobile, onClose, onBuy, onBuff, stock }) {
  const el = document.createElement('div');
  el.className = 'kvt';
  el.hidden = true;
  root.appendChild(el);
  let kind = 'golem';
  let tab = 'new';
  let st = null;
  let msg = '';
  let msgOk = true;
  let timer = 0;

  const priceHtml = (cost) => (cost ? costList(cost).map((c) => `<span class="c ${c.ok ? '' : 'poor'}" title="${esc(CURRENCY[c.k]?.name || c.k)}">${c.emoji} ${c.v.toLocaleString()}</span>`).join('') : '');
  const canBuy = (cost) => costList(cost).every((c) => c.ok);
  function card({ id, pic, name, sub = '', desc = '', cost, left = null, limit = null, btn, done = false, color = 'var(--acc)', action = 'buy', disabled = false, extra = '' }) {
    const sold = left !== null && left <= 0;
    const ok = !done && !sold && !disabled && canBuy(cost || {});
    return `<div class="kvt-card ${done ? 'done' : ''} ${sold ? 'sold' : ''}" style="--rc:${color}">
      <div class="pic">${pic}</div>
      <b class="nm">${name}</b>${sub ? `<small class="sub">${sub}</small>` : ''}
      ${desc ? `<p>${desc}</p>` : ''}
      ${left !== null && limit ? `<span class="left">${sold ? '⏳ Sold out this hour' : `📦 ${left} left this hour`}</span>` : ''}
      ${cost && !done ? `<div class="price">${priceHtml(cost)}</div>` : ''}
      ${extra}
      <button class="buy ${ok ? '' : 'poor'}" data-act="${action}" data-id="${esc(id)}" ${done || sold || disabled ? 'disabled' : ''}>${btn}</button>
    </div>`;
  }

  function golemCards() {
    if (tab === 'wildRune') {
      const o = st.wild;
      return card({ id: o.id, pic: '<span class="big">🌿</span>', name: o.name, desc: esc(o.desc), cost: o.cost, left: o.left, limit: o.limit, btn: '🌿 BUY', color: '#76ff03' })
        + `<div class="kvt-note">🌿 You have <b>${have('wild')}</b> Rune${have('wild') === 1 ? '' : 's'} of the Wild.<br>Very lucky Rangers sometimes find one in the 🌌 <b>Rune Sky</b> too!</div>`;
    }
    if (tab === 'wild') {
      const ids = golemsOwned();
      if (!ids.length) return '<div class="kvt-note">You don\'t have any golems yet! Buy one in the 🗿 New Golems tab, or forge one with the Rune Giant in the ❄️ Ice Forge.</div>';
      const eq = golemSave().equipped;
      return ids.sort((a, b) => (isWildGolem(a) ? 1 : 0) - (isWildGolem(b) ? 1 : 0) || golemInfo(b).pct - golemInfo(a).pct).map((id) => {
        const g = golemInfo(id);
        const b = GOLEM_BOOSTS[g.boost];
        const wild = isWildGolem(id);
        const after = Math.round(g.pct * WILD_BOOST_MULT * 10) / 10;
        return card({
          id, pic: golemPic(id), name: `${wild ? '🌿 ' : ''}${esc(g.name)}`, color: runeInfo(g.material).glow,
          sub: wild ? `${b.emoji} ${b.text(golemPct(id))}` : `${b.emoji} ${g.pct}% → <b class="up">${after}%</b>`,
          cost: wild ? null : wildBuffCost(id), done: wild, action: 'buff', btn: wild ? '✔ WILD!' : '🌿 Make WILD',
          extra: eq.includes(id) ? '<span class="eq on">✔ Following you</span>' : `<button class="eq" data-act="equip" data-id="${id}">Equip</button>`,
        });
      }).join('');
    }
    return st.golems.map((o) => {
      const b = GOLEM_BOOSTS[o.boost];
      const owned = golemSave().owned[o.golem] || 0;
      return card({ id: o.id, pic: golemPic(o.golem, { wild: false }), name: `${o.emoji} ${esc(o.name)}`, color: runeInfo(o.material).glow,
        sub: `${b.emoji} ${b.text(o.pct)}${owned ? ` · you have ${owned}` : ''}`, desc: esc(o.desc), cost: o.cost, left: o.left, limit: o.limit, btn: '🗿 TRADE' });
    }).join('');
  }
  function wardenCards() {
    const d = tradeSave();
    const met = !!huntSave().gunnerMet;
    const now = [WARDEN_DETECTORS[d.detectorLv | 0], WARDEN_SHOVELS[d.shovelLv | 0]];
    return st.tools.map((o, i) => {
      const list = i === 0 ? WARDEN_DETECTORS : WARDEN_SHOVELS;
      const lvl = `<span class="lv">${list.slice(1).map((x) => `<i class="${x.lv <= (i === 0 ? d.detectorLv : d.shovelLv) ? 'on' : ''}"></i>`).join('')}</span>`;
      return card({ id: o.id, pic: `<span class="big">${o.emoji}</span>`, name: esc(o.name), sub: `Now: ${now[i].emoji} ${esc(now[i].name)} ${lvl}`,
        desc: o.max ? '⭐ MAX! You have the best one.' : esc(o.desc) + (met ? '' : '<br><b class="warn">💥 Talk to Gunner first!</b>'),
        cost: o.cost, done: !!o.max, disabled: !met, btn: o.max ? '⭐ MAX' : '🛡️ UPGRADE', color: '#7fdcff' });
    }).join('') + '<div class="kvt-note">You keep these forever. Use them on the 🚂 Holly Train trip to the 🌲 Bunker Grounds!</div>';
  }
  function petCards() {
    return st.pets.map((o) => {
      const ri = rarityInfo(o.rarity);
      return card({ id: o.id, pic: petPic(o.pet), name: esc(o.name), sub: `<span style="color:${ri.color}">${o.rarity}</span>`, desc: esc(o.desc), cost: o.cost, left: o.left, limit: o.limit, btn: '🐾 ADOPT', color: ri.color });
    }).join('');
  }
  function mysteryCards() {
    return st.mystery.map((o) => card({ id: o.id, pic: `<span class="big">${o.emoji}</span>`, name: esc(o.name), desc: esc(o.desc), cost: o.cost, left: o.left, limit: o.limit, btn: '🎁 OPEN', color: '#ffd54f' })).join('');
  }

  function render() {
    if (el.hidden) return;
    st = stock();
    const I = INFO[kind];
    const tabs = kind === 'golem' ? `<nav class="kvt-tabs">${[['new', '🗿 New Golems'], ['wildRune', '🌿 Rune of the Wild'], ['wild', '🌿 Make WILD']].map(([t, n]) => `<button data-tab="${t}" class="${tab === t ? 'on' : ''}">${n}</button>`).join('')}</nav>` : '';
    const cards = kind === 'golem' ? golemCards() : kind === 'warden' ? wardenCards() : kind === 'pets' ? petCards() : mysteryCards();
    el.style.setProperty('--acc', I.acc);
    el.innerHTML = `<div class="kvt-shell">
      <header><span class="av">${I.avatar}</span><h2>${I.title}</h2><button class="x" data-act="close" title="Close (Esc)">✕</button></header>
      <div class="kvt-cur">${I.cur.map((k) => `<span title="${esc(CURRENCY[k].name)}">${CURRENCY[k].emoji} <b>${have(k).toLocaleString()}</b></span>`).join('')}</div>
      <div class="kvt-say">💬 ${esc(I.say)}</div>
      ${tabs}
      <div class="kvt-grid">${cards}</div>
      <div class="kvt-msg ${msgOk ? 'ok' : 'bad'}">${esc(msg)}</div>
      <footer>⏳ <span class="t"></span> · New stock every hour (:${String(TRADE_START_MINUTE).padStart(2, '0')})</footer>
    </div>`;
    tick();
  }
  function tick() {
    const t = el.querySelector('footer .t');
    const w = tradeWindow();
    if (t) t.textContent = w.open ? `The traders leave in ${fmt((w.end - Date.now()) / 1000)}` : 'The traders are packing up!';
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.tab) {
      tab = b.dataset.tab;
      msg = '';
      play('click');
      render();
      return;
    }
    const act = b.dataset.act;
    if (act === 'close') return close();
    if (act === 'equip') {
      equipGolem(b.dataset.id);
      play('click');
      msg = `🗿 ${golemInfo(b.dataset.id).name} is following you!`;
      msgOk = true;
      render();
      return;
    }
    let res = null;
    if (act === 'buff') res = onBuff(b.dataset.id);
    else if (act === 'buy') {
      const all = [...st.golems, st.wild, ...st.tools, ...st.pets, ...st.mystery];
      const offer = all.find((o) => o.id === b.dataset.id);
      if (offer) res = onBuy(offer);
    }
    if (res) {
      msg = res.msg;
      msgOk = res.ok;
      render();
      const g = el.querySelector('.kvt-grid');
      if (res.ok && g) {
        g.classList.remove('yay');
        void g.offsetWidth;
        g.classList.add('yay');
      }
    }
  });
  // 手機：撳一下 = click（唔使等）；唔好俾 Dimension 嘅 mousedown 鎖滑鼠
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => {
    if (!el.hidden && e.code === 'Escape') close();
  });

  function open(k, stockNow) {
    kind = k;
    tab = 'new';
    msg = '';
    st = stockNow;
    el.hidden = false;
    el.classList.toggle('mobile', !!isMobile?.());
    play('click');
    render();
    clearInterval(timer);
    timer = setInterval(tick, 500);
  }
  function close(silent = false) {
    if (el.hidden) return;
    el.hidden = true;
    clearInterval(timer);
    if (!silent) play('click');
    onClose?.();
  }
  return {
    open, close, refresh: render,
    get isOpen() { return !el.hidden; },
    get kind() { return kind; },
  };
}
