// 🛒 Gunner's Shop 面板（Issue #38 第 3b 階段 UI）：同 Gunner 傾完偈就彈出嚟
// 貨品、價錢、買嘢邏輯全部喺 src/data/gunnerShop.js（buy／canAfford／priceOf／priceText／owned）；呢度淨係畫 + 撳掣。
// 2026-12-10 小朋友：「make the shop ui better having a animated skin like thingy」
//   → 左邊大 3D 轉盤（shopPreview.js）：揀／hover 一樣嘢就見到佢郁（皮膚着住、地塊、Boss 皮膚、寵物／蛋、Gear）
//     + 稀有度光、閃閃背景、hover 彈起、買咗有彩紙 + 轉盤跳一跳。撳 🎯 Bounty 條 = 睇 3 隻 Experiment 大獎。
// 圖示：Gear 用 gearArt.js gearIconUrl，其他（💗 ⚡ 💾 🎯）用 rewardModels.js gunnerIconUrl，冇圖就用 emoji。
//
// const shop = createGunnerShop({ root, play, onClose, equipRanger, renderer, isMobile })
//   shop.open()、shop.close(silent)、shop.isOpen

import './gunnerShop.css';
import { state, save } from '../../state.js';
import { GUNNER_SHOP, GUNNER_SECTIONS, GUNNER_CURRENCY, BOUNTY_REWARD_AT, BOUNTY_EXPERIMENTS, buy, canAfford, priceOf, priceText, owned, gunnerSave } from '../../data/gunnerShop.js';
import { gunnerIconUrl } from './rewardModels.js';
import { gearIconUrl } from '../../gearArt.js';
import { equipPlotSkin } from '../../plotSkins.js';
import { createShopPreview } from './shopPreview.js';

const QUOTES = [
  'Every boss you beat = 🎯 1 Bounty Point. Get 100 and a secret Experiment joins you! 🧪',
  'Multi Core and Multi Chips = more loot from EVERY bunker. Smart shopping, Ranger! ⚡💾',
  'Smack everything in a bunker. Computers are full of 💾 Chips!',
  "Krampus and Dr Toxin won't stop digging. Neither will we! 💥",
];
// 每樣嘢幾稀有（淨係樣：光嘅顏色 + 牌）
const RARITY = {
  Common: '#b0bec5', Rare: '#42a5f5', Epic: '#b158ff', Legendary: '#ffb300', Mythic: '#ff4f9a', Eternal: '#3ff5ff', Divine: '#ffe27a',
};
const ITEM_RARITY = {
  bountyRanger: 'Legendary', bountyBossSkin: 'Mythic', bountyPlot: 'Epic', wantedShard: 'Legendary', rideShard: 'Epic', egg102: 'Mythic',
  royalChest: 'Legendary', plasmaHammer: 'Legendary', multiCore: 'Rare', multiChips: 'Rare', coreBotRanger: 'Mythic', corePlot: 'Epic',
  yetiPlot: 'Epic', iceyHeart: 'Epic', royalChestChips: 'Legendary', frozenShard: 'Epic', caneBag: 'Common',
};
const KIND_LABEL = { ranger: '🤠 Ranger Skin', bossSkin: '📜 Boss Skin', plot: '🎨 Plot Skin', gear: '🎒 Gear', boost: '⚡ Upgrade', iceyHeart: '💗 Dive Boost', canes: '🍭 Candy Canes' };
const REWARD = { id: 'reward', kind: 'reward', name: 'Bounty Reward', emoji: '🧪', desc: `Get ${BOUNTY_REWARD_AT} 🎯 Bounty Points and one of these ETERNAL Experiments joins you: ${BOUNTY_EXPERIMENTS.join(', ')}!` };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rarityOf = (it) => (it.kind === 'reward' ? 'Eternal' : ITEM_RARITY[it.id] || 'Rare');

function iconOf(item) {
  let url = null;
  try {
    url = item.kind === 'gear' ? gearIconUrl(item.gear) : gunnerIconUrl(item.id);
  } catch {
    url = null;
  }
  return url ? `<img src="${url}" alt="">` : item.emoji;
}

export function createGunnerShop({ root, play, onClose, equipRanger, renderer, isMobile }) {
  const el = document.createElement('div');
  el.className = 'kgs';
  el.hidden = true;
  el.innerHTML = `
    <div class="kgs-shell">
      <section class="kgs-stage">
        <div class="kgs-rays"></div>
        <div class="kgs-sparkles">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 53) % 100}%;--d:${(i % 6) * 0.45}s;--s:${0.6 + (i % 4) * 0.25}"></i>`).join('')}</div>
        <canvas class="kgs-cv"></canvas>
        <div class="kgs-badge"></div>
        <div class="kgs-kind"></div>
        <div class="kgs-hint">🖱️ Drag to spin</div>
        <div class="kgs-confetti"></div>
        <div class="kgs-info">
          <h3></h3>
          <p></p>
          <div class="kgs-act"></div>
        </div>
      </section>
      <section class="kgs-main"></section>
    </div>`;
  root.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const stage = $('.kgs-stage');
  const cv = $('.kgs-cv');
  const pv = createShopPreview({ renderer, mobile: () => !!isMobile?.() });
  const main = $('.kgs-main');
  let tab = GUNNER_SECTIONS[0].id;
  let sel = null; // 揀咗邊樣（id）
  let hover = null; // 滑鼠指住邊樣
  let msgT = 0;
  const S = { get isOpen() { return !el.hidden; } };
  const itemOf = (id) => (id === 'reward' ? REWARD : GUNNER_SHOP.find((x) => x.id === id) || null);

  function render() {
    const d = gunnerSave(state);
    const prog = Math.min(1, (d.bountyProgress || 0) / BOUNTY_REWARD_AT);
    const items = GUNNER_SHOP.filter((it) => it.section === tab).map((it, i) => {
      const have = owned(it, state);
      const price = priceOf(it, state);
      const ok = canAfford(it, state);
      const lvl = it.kind === 'boost' ? (it.boost === 'core' ? d.coreLevel : d.chipLevel) || 0 : null;
      const rc = RARITY[rarityOf(it)];
      const tag = have ? `<span class="pr own">${it.kind === 'boost' || it.kind === 'iceyHeart' ? '⭐ MAX' : '✔ OWNED'}</span>` : `<span class="pr ${ok ? '' : 'poor'}">${esc(priceText(price))}</span>`;
      return `<button class="kgs-card ${have ? 'own' : ''} ${sel === it.id ? 'sel' : ''}" data-item="${it.id}" style="--rc:${rc};--i:${i}">
        <span class="em">${iconOf(it)}</span>
        <b>${esc(it.name)}${lvl != null ? ` <small class="lv">Lv ${lvl}/5</small>` : ''}</b>
        ${tag}</button>`;
    }).join('');
    main.innerHTML = `
      <header><h2>💥 GUNNER'S SHOP</h2><span class="cur">${Object.entries(GUNNER_CURRENCY).map(([k, c]) => `<span title="${esc(c.where)}">${c.emoji} <b>${(d[k] || 0).toLocaleString()}</b></span>`).join('')}</span><button class="x" data-x title="Close (Esc)">✕</button></header>
      <div class="quote">💥 <b>Gunner:</b> ${esc(QUOTES[((d.bountyTotal || 0) + (d.cores || 0)) % QUOTES.length])}</div>
      <button class="bounty ${sel === 'reward' ? 'sel' : ''}" data-item="reward"><span>🎯 Bounty reward: <b>${d.bountyProgress || 0}/${BOUNTY_REWARD_AT}</b> → 🧪 an Eternal Experiment! <u>👀 Peek</u></span><div class="bar"><i style="width:${prog * 100}%"></i></div></button>
      <div class="tabs">${GUNNER_SECTIONS.map((s) => `<button data-tab="${s.id}" class="${s.id === tab ? 'on' : ''}">${s.emoji} ${esc(s.name)}</button>`).join('')}</div>
      <div class="grid">${items}</div>
      <div class="msg"></div>`;
    showStage(hover || sel);
  }

  // 左邊轉盤 + 名 + 介紹 + 買掣
  let shownId = null;
  function showStage(id) {
    const it = itemOf(id);
    if (!it) return;
    const rar = rarityOf(it);
    const rc = RARITY[rar];
    stage.style.setProperty('--rc', rc);
    if (shownId !== id) {
      shownId = id;
      stage.classList.remove('pop');
      void stage.offsetWidth;
      stage.classList.add('pop');
    }
    pv.show(it, rc);
    $('.kgs-badge').textContent = rar.toUpperCase();
    $('.kgs-kind').textContent = it.kind === 'reward' ? '🎯 100 Bounty Points' : KIND_LABEL[it.kind] || '';
    $('.kgs-info h3').innerHTML = `${it.emoji} ${esc(it.name)}`;
    $('.kgs-info p').textContent = it.desc;
    const act = $('.kgs-act');
    if (it.kind === 'reward') {
      const d = gunnerSave(state);
      act.innerHTML = `<div class="bar"><i style="width:${Math.min(100, ((d.bountyProgress || 0) / BOUNTY_REWARD_AT) * 100)}%"></i><span>🎯 ${d.bountyProgress || 0} / ${BOUNTY_REWARD_AT}</span></div>`;
      return;
    }
    const have = owned(it, state);
    const ok = canAfford(it, state);
    act.innerHTML = have
      ? `<div class="owned">${it.kind === 'boost' || it.kind === 'iceyHeart' ? '⭐ MAXED OUT!' : '✔ YOU OWN THIS'}</div>`
      : `<button class="buy ${ok ? '' : 'poor'}" data-buy="${it.id}">🛒 BUY • ${esc(priceText(priceOf(it, state)))}</button>`;
  }

  function msg(text, good) {
    const m = el.querySelector('.msg');
    if (m) { m.textContent = text; m.classList.toggle('good', !!good); }
    clearTimeout(msgT);
    msgT = setTimeout(() => { const n = el.querySelector('.msg'); if (n) n.textContent = ''; }, 3200);
  }

  function confetti() {
    const box = $('.kgs-confetti');
    const cols = ['#ffd54f', '#ff5c8a', '#4fc3f7', '#69f0ae', '#ffffff', getComputedStyle(stage).getPropertyValue('--rc') || '#ffb300'];
    box.innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="--a:${(i / 36) * 360}deg;--r:${90 + (i % 5) * 28}px;--c:${cols[i % cols.length]};--d:${(i % 7) * 0.03}s"></i>`).join('');
    box.classList.remove('go');
    void box.offsetWidth;
    box.classList.add('go');
  }

  function doBuy(id) {
    const r = buy(id, state);
    if (!r.ok) {
      play?.('kdNope');
      const b = el.querySelector(`[data-buy="${id}"]`);
      b?.classList.remove('shake');
      void b?.offsetWidth;
      b?.classList.add('shake');
      return msg(r.msg);
    }
    // 買完即刻着（皮膚 / 地塊皮膚）
    if (r.item?.kind === 'ranger') {
      state.rangerSkin = r.item.skin;
      try { equipRanger?.(r.item.skin); } catch { /* Hub 未起 */ }
    }
    if (r.item?.kind === 'plot') {
      try { equipPlotSkin(r.item.plot); } catch { /* Plot Skins 牌未起 */ }
    }
    save();
    play?.('kdBuy');
    sel = id;
    render();
    pv.celebrate();
    confetti();
    stage.classList.remove('bought');
    void stage.offsetWidth;
    stage.classList.add('bought');
    el.querySelector(`[data-item="${id}"]`)?.classList.add('just');
    msg(r.msg, true);
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.x != null) return close();
    if (b.dataset.tab) {
      tab = b.dataset.tab;
      play?.('kdTalk');
      sel = GUNNER_SHOP.find((x) => x.section === tab)?.id || sel;
      hover = null;
      return render();
    }
    if (b.dataset.buy) return doBuy(b.dataset.buy);
    if (b.dataset.item) {
      if (sel === b.dataset.item && b.dataset.item !== 'reward' && !isMobile?.()) {
        // 再撳一下已經揀咗嘅 = 買
        const it = itemOf(sel);
        if (it && !owned(it, state)) return doBuy(sel);
      }
      sel = b.dataset.item;
      hover = null;
      play?.('kdTalk');
      for (const c of el.querySelectorAll('[data-item]')) c.classList.toggle('sel', c.dataset.item === sel);
      showStage(sel);
    }
  });
  // 🖱️ hover = 即刻睇（電腦）
  el.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const c = e.target.closest('[data-item]');
    if (!c || c.dataset.item === hover) return;
    hover = c.dataset.item;
    showStage(hover);
  });
  main.addEventListener('pointerleave', () => {
    if (!hover) return;
    hover = null;
    showStage(sel);
  });
  // 🖱️ 拖住轉
  let dragX = null;
  cv.addEventListener('pointerdown', (e) => { dragX = e.clientX; cv.setPointerCapture?.(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    if (dragX == null) return;
    pv.drag(e.clientX - dragX);
    dragX = e.clientX;
  });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => (dragX = null));
  window.addEventListener('keydown', (e) => {
    if (!el.hidden && e.code === 'Escape') close();
  });

  function open() {
    sel = GUNNER_SHOP.find((x) => x.section === tab)?.id || GUNNER_SHOP[0].id;
    hover = null;
    shownId = null;
    el.hidden = false;
    $('.kgs-hint').textContent = isMobile?.() ? '👆 Drag to spin' : '🖱️ Drag to spin';
    pv.mount(cv);
    render();
    pv.start();
  }
  function close(silent) {
    if (el.hidden) return;
    el.hidden = true;
    pv.dispose(); // 收返 render target + 模型
    if (!silent) onClose?.();
  }
  S.open = open;
  S.close = close;
  S.render = render;
  return S;
}
