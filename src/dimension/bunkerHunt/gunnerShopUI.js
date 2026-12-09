// 🛒 Gunner's Shop 面板（Issue #38 第 3b 階段 UI）：同 Gunner 傾完偈就彈出嚟（同 Rud's Dive Shop 一樣嘅樣，不過係紅橙色）
// 貨品、價錢、買嘢邏輯全部喺 src/data/gunnerShop.js（buy／canAfford／priceOf／priceText／owned）；呢度淨係畫 + 撳掣。
// 圖示：Gear 用 gearArt.js gearIconUrl，其他（💗 ⚡ 💾 🎯）用 rewardModels.js gunnerIconUrl，冇圖就用 emoji。
//
// const shop = createGunnerShop({ root, play, onClose, equipRanger })
//   shop.open()、shop.close(silent)、shop.isOpen

import { state, save } from '../../state.js';
import { GUNNER_SHOP, GUNNER_SECTIONS, GUNNER_CURRENCY, BOUNTY_REWARD_AT, buy, canAfford, priceOf, priceText, owned, gunnerSave } from '../../data/gunnerShop.js';
import { gunnerIconUrl } from './rewardModels.js';
import { gearIconUrl } from '../../gearArt.js';
import { equipPlotSkin } from '../../plotSkins.js';

const QUOTES = [
  'Every boss you beat = 🎯 1 Bounty Point. Get 100 and a secret Experiment joins you! 🧪',
  'Multi Core and Multi Chips = more loot from EVERY bunker. Smart shopping, Ranger! ⚡💾',
  'Smack everything in a bunker. Computers are full of 💾 Chips!',
  "Krampus and Dr Toxin won't stop digging. Neither will we! 💥",
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function iconOf(item) {
  let url = null;
  try {
    url = item.kind === 'gear' ? gearIconUrl(item.gear) : gunnerIconUrl(item.id);
  } catch {
    url = null;
  }
  return url ? `<img src="${url}" alt="">` : item.emoji;
}

export function createGunnerShop({ root, play, onClose, equipRanger }) {
  const el = document.createElement('div');
  el.className = 'kds kdgs';
  el.hidden = true;
  root.appendChild(el);
  let tab = GUNNER_SECTIONS[0].id;
  let msgT = 0;
  const S = { get isOpen() { return !el.hidden; } };

  function render() {
    const d = gunnerSave(state);
    const prog = Math.min(1, (d.bountyProgress || 0) / BOUNTY_REWARD_AT);
    const items = GUNNER_SHOP.filter((it) => it.section === tab).map((it) => {
      const have = owned(it, state);
      const price = priceOf(it, state);
      const ok = canAfford(it, state);
      const lvl = it.kind === 'boost' ? (it.boost === 'core' ? d.coreLevel : d.chipLevel) || 0 : null;
      const btn = have ? `<button disabled>${it.kind === 'boost' || it.kind === 'iceyHeart' ? '⭐ MAX' : '✔ OWNED'}</button>`
        : `<button data-buy="${it.id}" ${ok ? '' : 'class="poor"'}>${esc(priceText(price))}</button>`;
      return `<div class="item ${have ? 'on' : ''}"><span class="em">${iconOf(it)}</span><span class="nm"><b>${esc(it.name)}${lvl != null ? ` <small class="lv">Lv ${lvl}/5</small>` : ''}</b><small>${esc(it.desc)}</small></span>${btn}</div>`;
    }).join('');
    el.innerHTML = `
      <header><h2>💥 GUNNER'S SHOP</h2>${Object.entries(GUNNER_CURRENCY).map(([k, c]) => `<span class="canes" title="${esc(c.where)}">${c.emoji} ${(d[k] || 0).toLocaleString()}</span>`).join('')}<button class="x" data-x>✕</button></header>
      <div class="quote">💥 <b>Gunner:</b> ${esc(QUOTES[((d.bountyTotal || 0) + (d.cores || 0)) % QUOTES.length])}</div>
      <div class="bounty"><span>🎯 Bounty reward: <b>${d.bountyProgress || 0}/${BOUNTY_REWARD_AT}</b> → 🧪 a random Eternal Experiment!</span><div class="bar"><i style="width:${prog * 100}%"></i></div></div>
      <div class="tabs">${GUNNER_SECTIONS.map((s) => `<button data-tab="${s.id}" class="${s.id === tab ? 'on' : ''}">${s.emoji} ${esc(s.name)}</button>`).join('')}</div>
      <div class="grid">${items}</div>
      <div class="msg"></div>`;
  }
  function msg(text) {
    const m = el.querySelector('.msg');
    if (m) m.textContent = text;
    clearTimeout(msgT);
    msgT = setTimeout(() => { const n = el.querySelector('.msg'); if (n) n.textContent = ''; }, 3200);
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.x != null) return close();
    if (b.dataset.tab) {
      tab = b.dataset.tab;
      play?.('kdTalk');
      return render();
    }
    if (b.dataset.buy) {
      const r = buy(b.dataset.buy, state);
      if (!r.ok) {
        play?.('kdNope');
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
      render();
      msg(r.msg);
    }
  });
  window.addEventListener('keydown', (e) => {
    if (!el.hidden && e.code === 'Escape') close();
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
