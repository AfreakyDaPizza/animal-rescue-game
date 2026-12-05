// 🎒 Snowy Bunker 背包（Issue #33，小朋友：「your inventory will be like Minecraft armour slots off hand and the inventory
//   (the inventory in the game is very ugly and unusable) … press shift to auto sort your inventory and instantly from chest to
//   inventory without dragging … you can also craft them in the inventory of course the recipe book as well」）
//
// 樣：深藍磨砂玻璃（同 src/panels.css）+ Fredoka；CSS 喺 ./inventory.css
//   左：人仔 + 4 格盔甲 + 🛡 副手；中：（開箱就上面多個箱）27 格背包 + 9 格快捷欄；右：🛠️ 合成 / 📖 Recipe Book
//   畫面底常駐快捷欄 HUD（槍顯示 彈匣 / 後備）
//
// 操作（電腦）：
//   左鍵 = 攞成格 / 放低（同款會疊埋、唔同就對調）；撳住拖去第二格放手 = 拖放
//   右鍵 = 攞一半 / 拎住嘢嗰陣放一粒
//   Shift + 左鍵 = 即刻搬去另一邊（箱 ↔ 背包；冇箱：快捷欄 ↔ 背包、盔甲自動着）
//   雙擊 = 收埋晒同款落手上；R（開住）或 🔃 掣 = 自動排；F（指住）= 用（醫療／食物）；Esc = 閂
// 操作（手機）：撳一格 = 揀；再撳另一格 = 搬過去（疊埋／對調）；下面有 ⇄ 快速搬、½ 分一半、✋ 用 掣
//
// API：見 src/bunker/API.md 第 4 節。bunker.js 要知：
//   - inv.open()/close() 唔理 pointer lock；閂（Esc / ✕）會叫 inv.onClose()
//   - 1–9 / 滑鼠轆 唔係呢度聽：bunker.js 叫 inv.select(i) / inv.scroll(±1)
//   - 槍嘅 stack.ammo 改咗（開槍）之後叫 inv.refresh() 更新快捷欄數字

import './inventory.css';
import { ITEMS, RECIPES, BUNKER_RARITY_ORDER, maxStack } from './items.js';
import { BUNKER_RARITY, AMMO_TYPES } from '../data/bunkerGuns.js';

// 槍／近戰／配件嘅相由 gunModels.js（另一個檔）畫；未有嗰陣用 emoji
let gunIconFn = null;
const iconWaiters = new Set();
const gunModelsLoader = import.meta.glob('./gunModels.js')['./gunModels.js'];
if (gunModelsLoader) {
  gunModelsLoader().then((m) => {
    if (typeof m.gunIcon === 'function') {
      gunIconFn = m.gunIcon;
      for (const fn of iconWaiters) fn();
    }
  }).catch(() => {});
}

const ARMOUR_SLOTS = ['head', 'chest', 'legs', 'feet'];
const ARMOUR_LABEL = { head: 'Helmet', chest: 'Chest', legs: 'Legs', feet: 'Boots' };
const ARMOUR_GHOST = { head: '⛑️', chest: '🦺', legs: '👖', feet: '🥾' };
const KIND_ORDER = ['gun', 'melee', 'throwable', 'ammo', 'heal', 'food', 'armour', 'attachment', 'tool', 'material'];
const KIND_LABEL = { gun: 'Gun', melee: 'Melee', throwable: 'Throwable', ammo: 'Ammo', heal: 'Healing', food: 'Food', armour: 'Armour', attachment: 'Attachment', tool: 'Tool', material: 'Material' };
const CLASS_LABEL = { builder: '🔨 Builder', ninja: '🥷 Ninja', healer: '💉 Healer', flamethrower: '🔥 Flamethrower', gunsmith: '🔧 Gunsmith', golem: '🗿 Armoured Golem', speedy: '⚡ Speedy', boulder: '🪨 Snowy Boulder', necro: '💀 Necromancer', starter: '🎒 Starter' };
const BOOK_CATS = [
  { id: 'heal', label: '🩹 Healing', test: (it) => it.kind === 'heal' },
  { id: 'food', label: '🥫 Food', test: (it) => it.kind === 'food' },
  { id: 'ammo', label: '🟠 Ammo', test: (it) => it.kind === 'ammo' },
  { id: 'armour', label: '🛡️ Armour', test: (it) => it.kind === 'armour' },
  { id: 'other', label: '💣 Other', test: () => true },
];

const rarityColor = (r) => BUNKER_RARITY[r]?.color || '#b0bec5';
const rarityRank = (r) => Math.max(0, BUNKER_RARITY_ORDER.indexOf(r));
const sameKind = (a, b) => !!a && !!b && a.id === b.id && a.ammo == null && b.ammo == null && !a.att && !b.att && a.dur == null && b.dur == null;
const clone = (s) => (s ? { ...s, att: s.att ? { ...s.att } : s.att } : null);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createBunkerInventory(ctx = {}) {
  const play = ctx.play || (() => {});
  const classId = ctx.classId || (() => null);
  const className = ctx.className || ((id) => CLASS_LABEL[id] || (id ? id[0].toUpperCase() + id.slice(1) : ''));
  const mobile = ctx.mobile ?? (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);

  const data = { armour: [null, null, null, null], offhand: null, slots: new Array(36).fill(null) };
  let chest = null; // { items: stack[27], title }
  let held = null; // 手上拎住（滑鼠跟住）
  let heldFrom = null; // 由邊格攞（閂嗰陣放唔返就放返去）
  let pick = null; // 手機：揀咗邊格（ref）
  let hover = null; // 滑鼠指住邊格（ref）
  let selectedIndex = 0;
  let isOpen = false;
  let craftTab = 'craft'; // 'craft' | 'book'
  let bookCat = 'heal';
  let bookPick = null;

  // ---------------- 格仔 ref：{ area: 'inv'|'chest'|'armour'|'off', i } ----------------
  const getS = (r) => (r.area === 'inv' ? data.slots[r.i] : r.area === 'chest' ? chest?.items[r.i] ?? null : r.area === 'armour' ? data.armour[r.i] : data.offhand);
  const setS = (r, s) => {
    if (s && s.n <= 0) s = null;
    if (r.area === 'inv') data.slots[r.i] = s;
    else if (r.area === 'chest') { if (chest) chest.items[r.i] = s; }
    else if (r.area === 'armour') data.armour[r.i] = s;
    else data.offhand = s;
  };
  const accepts = (r, s) => {
    if (!s) return true;
    if (r.area === 'armour') return ITEMS[s.id]?.kind === 'armour' && ITEMS[s.id].slot === ARMOUR_SLOTS[r.i];
    return true;
  };
  const refKey = (r) => `${r.area}:${r.i ?? 0}`;
  const sameRef = (a, b) => !!a && !!b && a.area === b.area && (a.i ?? 0) === (b.i ?? 0);

  // ---------------- 背包邏輯 ----------------
  function changed() {
    render();
    renderHotbar();
    ctx.onChange?.();
    api.onChange?.();
  }

  // 放一格入一堆格（order = 格嘅 index 次序）；回傳剩低幾多
  function insertInto(stack, arr, order) {
    let n = stack.n;
    const max = maxStack(stack.id);
    if (max > 1) {
      for (const i of order) {
        const s = arr[i];
        if (n > 0 && sameKind(s, stack) && s.n < max) {
          const k = Math.min(max - s.n, n);
          s.n += k;
          n -= k;
        }
      }
    }
    for (const i of order) {
      if (n <= 0) break;
      if (!arr[i]) {
        const k = Math.min(max, n);
        arr[i] = { ...clone(stack), n: k };
        n -= k;
      }
    }
    return n;
  }
  const HOTBAR = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const MAIN = Array.from({ length: 27 }, (_, k) => k + 9);
  const isWeapon = (s) => ['gun', 'melee', 'throwable'].includes(ITEMS[s.id]?.kind);

  function add(stack) {
    if (!stack || !ITEMS[stack.id] || stack.n <= 0) return 0;
    // 同款先疊埋（成個背包），之後武器入快捷欄先、其他入背包先
    const order = isWeapon(stack) ? [...HOTBAR, ...MAIN] : [...MAIN, ...HOTBAR];
    const left = insertInto(stack, data.slots, order);
    changed();
    return left;
  }
  function count(id) {
    let n = 0;
    for (const s of data.slots) if (s && s.id === id) n += s.n;
    if (data.offhand && data.offhand.id === id) n += data.offhand.n;
    return n;
  }
  function take(id, n) {
    let got = 0;
    const order = [...MAIN.slice().reverse(), ...HOTBAR.slice().reverse()]; // 背包先，快捷欄最後
    for (const i of order) {
      const s = data.slots[i];
      if (!s || s.id !== id || got >= n) continue;
      const k = Math.min(s.n, n - got);
      s.n -= k;
      got += k;
      if (s.n <= 0) data.slots[i] = null;
    }
    if (got < n && data.offhand && data.offhand.id === id) {
      const k = Math.min(data.offhand.n, n - got);
      data.offhand.n -= k;
      got += k;
      if (data.offhand.n <= 0) data.offhand = null;
    }
    if (got) changed();
    return got;
  }

  function reset(startStacks = []) {
    data.armour = [null, null, null, null];
    data.offhand = null;
    data.slots = new Array(36).fill(null);
    held = null; heldFrom = null; pick = null; chest = null;
    selectedIndex = 0;
    for (const s of startStacks) {
      if (!s) continue;
      const it = ITEMS[s.id];
      if (it?.kind === 'armour' && !data.armour[ARMOUR_SLOTS.indexOf(it.slot)]) { data.armour[ARMOUR_SLOTS.indexOf(it.slot)] = clone(s); continue; }
      add(clone(s));
    }
    changed();
  }

  // ---------------- 盔甲 ----------------
  function armourValue() {
    let a = 0;
    for (const s of data.armour) if (s) a += ITEMS[s.id]?.armour || 0;
    return Math.min(0.85, a / 100);
  }
  function armourSpeed() {
    let a = 0;
    for (const s of data.armour) if (s) a += ITEMS[s.id]?.speed || 0;
    return a;
  }
  function damageArmour(amount) {
    let broke = null;
    for (let i = 0; i < 4; i++) {
      const s = data.armour[i];
      if (!s) continue;
      const it = ITEMS[s.id];
      if (s.dur == null) s.dur = it.dur || 60;
      s.dur -= amount * ((it.armour || 1) / 25);
      if (s.dur <= 0) { data.armour[i] = null; broke = it.name; }
    }
    if (broke) { play('crack'); toast(`💔 Your ${broke} broke!`); }
    render();
    return broke;
  }

  // ---------------- 自動排 ----------------
  function sortArr(arr, idxs) {
    const items = idxs.map((i) => arr[i]).filter(Boolean);
    const merged = [];
    for (const s of items) {
      const max = maxStack(s.id);
      let n = s.n;
      if (max > 1) for (const m of merged) if (n > 0 && sameKind(m, s) && m.n < max) { const k = Math.min(max - m.n, n); m.n += k; n -= k; }
      if (n > 0) merged.push({ ...clone(s), n });
    }
    merged.sort((a, b) => {
      const A = ITEMS[a.id], B = ITEMS[b.id];
      return (KIND_ORDER.indexOf(A.kind) - KIND_ORDER.indexOf(B.kind)) || (rarityRank(B.rarity) - rarityRank(A.rarity)) || A.name.localeCompare(B.name) || (b.n - a.n);
    });
    idxs.forEach((i, k) => { arr[i] = merged[k] || null; });
  }
  function sort() {
    sortArr(data.slots, MAIN);
    if (chest) sortArr(chest.items, chest.items.map((_, i) => i));
    play('click');
    changed();
  }

  // ---------------- 即刻搬（Shift + click）----------------
  function quickMove(r) {
    const s = getS(r);
    if (!s) return;
    const st = clone(s);
    let left = st.n;
    const it = ITEMS[s.id];
    if (r.area === 'chest') {
      left = insertInto(st, data.slots, isWeapon(st) ? [...HOTBAR, ...MAIN] : [...MAIN, ...HOTBAR]);
    } else if (r.area === 'armour' || r.area === 'off') {
      left = insertInto(st, data.slots, [...MAIN, ...HOTBAR]);
    } else if (chest) {
      left = insertInto(st, chest.items, chest.items.map((_, i) => i));
    } else if (it.kind === 'armour' && !data.armour[ARMOUR_SLOTS.indexOf(it.slot)]) {
      data.armour[ARMOUR_SLOTS.indexOf(it.slot)] = st;
      left = 0;
    } else {
      // 快捷欄 ↔ 背包
      const target = r.i < 9 ? MAIN : HOTBAR;
      const tmp = data.slots.slice();
      tmp[r.i] = null;
      left = insertInto(st, tmp, target);
      if (left < st.n) for (const i of target) data.slots[i] = tmp[i];
    }
    if (left === st.n) { play('error'); return; }
    if (left > 0) setS(r, { ...s, n: left }); else setS(r, null);
    play('click');
    changed();
  }

  // ---------------- 拎住 / 放低（電腦）----------------
  function leftClick(r) {
    const s = getS(r);
    if (!held) {
      if (!s) return;
      held = s;
      heldFrom = r;
      setS(r, null);
    } else if (!s) {
      if (!accepts(r, held)) { play('error'); return; }
      setS(r, held);
      held = null;
    } else if (sameKind(s, held) && maxStack(s.id) > 1) {
      const k = Math.min(maxStack(s.id) - s.n, held.n);
      s.n += k;
      held.n -= k;
      if (held.n <= 0) held = null;
    } else {
      if (!accepts(r, held)) { play('error'); return; }
      setS(r, held);
      held = s;
      heldFrom = r;
    }
    play('click');
    changed();
  }
  function rightClick(r) {
    const s = getS(r);
    if (!held) {
      if (!s) return;
      const half = Math.ceil(s.n / 2);
      held = { ...clone(s), n: half };
      heldFrom = r;
      setS(r, s.n - half > 0 ? { ...s, n: s.n - half } : null);
    } else {
      if (!accepts(r, held)) { play('error'); return; }
      if (!s) {
        setS(r, { ...clone(held), n: 1 });
        held.n -= 1;
      } else if (sameKind(s, held) && s.n < maxStack(s.id)) {
        s.n += 1;
        held.n -= 1;
      } else return;
      if (held.n <= 0) held = null;
    }
    play('click');
    changed();
  }
  function collectAll(r) {
    // 雙擊：收埋晒同款落手上
    if (!held || maxStack(held.id) <= 1) return;
    const lists = [[data.slots, data.slots.map((_, i) => i)]];
    if (chest) lists.push([chest.items, chest.items.map((_, i) => i)]);
    for (const [arr, idxs] of lists) {
      for (const i of idxs) {
        const s = arr[i];
        if (held.n >= maxStack(held.id)) break;
        if (sameKind(s, held)) {
          const k = Math.min(maxStack(held.id) - held.n, s.n);
          held.n += k;
          s.n -= k;
          if (s.n <= 0) arr[i] = null;
        }
      }
    }
    changed();
  }
  function returnHeld() {
    if (!held) return;
    if (heldFrom && !getS(heldFrom) && accepts(heldFrom, held)) setS(heldFrom, held);
    else {
      const left = insertInto(held, data.slots, [...MAIN, ...HOTBAR]);
      if (left > 0 && chest) insertInto({ ...held, n: left }, chest.items, chest.items.map((_, i) => i));
    }
    held = null;
    heldFrom = null;
  }

  // ---------------- 手機：撳一下揀，再撳搬 ----------------
  function tapSlot(r) {
    if (!pick) {
      if (getS(r)) { pick = r; play('click'); render(); }
      return;
    }
    if (sameRef(pick, r)) { pick = null; render(); return; }
    const a = getS(pick), b = getS(r);
    if (!a) { pick = null; render(); return; }
    if (b && sameKind(a, b) && maxStack(a.id) > 1) {
      const k = Math.min(maxStack(a.id) - b.n, a.n);
      b.n += k;
      a.n -= k;
      if (a.n <= 0) setS(pick, null);
    } else {
      if (!accepts(r, a) || (b && !accepts(pick, b))) { play('error'); return; }
      setS(r, a);
      setS(pick, b);
    }
    pick = null;
    play('click');
    changed();
  }
  function splitPick() {
    if (!pick) return;
    const s = getS(pick);
    if (!s || s.n < 2) return;
    const half = Math.floor(s.n / 2);
    const tmp = { ...clone(s), n: half };
    const order = pick.area === 'chest' ? chest.items.map((_, i) => i) : [...MAIN, ...HOTBAR];
    const arr = pick.area === 'chest' ? chest.items : data.slots;
    const emptyAt = order.find((i) => !arr[i]);
    if (emptyAt == null) { play('error'); return; }
    arr[emptyAt] = tmp;
    s.n -= half;
    changed();
  }

  // ---------------- 用（醫療／食物）----------------
  function useRef(r) {
    if (r.area !== 'inv') return;
    const s = getS(r);
    const it = s && ITEMS[s.id];
    if (!it || !['heal', 'food'].includes(it.kind)) return;
    api.onUse?.(r.i);
  }

  // ---------------- 合成 ----------------
  const recipeOk = (rc) => !rc.class || rc.class === classId();
  const hasMats = (rc) => Object.entries(rc.in).every(([id, n]) => count(id) >= n);
  function craft(rc) {
    if (!recipeOk(rc)) { play('error'); toast(`🔒 Only the ${className(rc.class)} class can craft this`); return; }
    if (!hasMats(rc)) { play('error'); return; }
    // 試吓放唔放得落（用副本試）
    const test = data.slots.map(clone);
    const before = data.slots;
    const beforeOff = clone(data.offhand);
    data.slots = test;
    for (const [id, n] of Object.entries(rc.in)) take0(id, n);
    const left = insertInto({ ...rc.out }, data.slots, [...MAIN, ...HOTBAR]);
    if (left > 0) { data.slots = before; data.offhand = beforeOff; play('error'); toast('🎒 Inventory full!'); return; }
    play('craft');
    toast(`🛠️ Crafted ${ITEMS[rc.out.id].emoji} ${ITEMS[rc.out.id].name}${rc.out.n > 1 ? ` ×${rc.out.n}` : ''}`);
    changed();
  }
  function take0(id, n) { // 同 take 一樣但唔 render
    let got = 0;
    for (const i of [...MAIN.slice().reverse(), ...HOTBAR.slice().reverse()]) {
      const s = data.slots[i];
      if (!s || s.id !== id || got >= n) continue;
      const k = Math.min(s.n, n - got);
      s.n -= k; got += k;
      if (s.n <= 0) data.slots[i] = null;
    }
    if (got < n && data.offhand && data.offhand.id === id) {
      const k = Math.min(data.offhand.n, n - got);
      data.offhand.n -= k; got += k;
      if (data.offhand.n <= 0) data.offhand = null;
    }
    return got;
  }

  // ---------------- 圖 ----------------
  function iconHTML(s, big = false) {
    const it = ITEMS[s.id];
    if (!it) return '<span class="bi-emo">❔</span>';
    if (gunIconFn && ['gun', 'melee', 'attachment'].includes(it.kind)) {
      try {
        const url = gunIconFn(s.id);
        if (url) return `<img class="bi-img${big ? ' big' : ''}" src="${url}" alt="" draggable="false">`;
      } catch { /* 用 emoji */ }
    }
    return `<span class="bi-emo${big ? ' big' : ''}">${it.emoji || '❔'}</span>`;
  }
  function slotInner(s) {
    if (!s) return '';
    const it = ITEMS[s.id] || {};
    let extra = '';
    if (s.n > 1) extra += `<b class="bi-n">${s.n}</b>`;
    if (it.kind === 'gun') extra += `<b class="bi-ammo">${s.ammo ?? 0}</b>`;
    const maxDur = it.dur;
    if (maxDur && s.dur != null && s.dur < maxDur) {
      const k = Math.max(0, s.dur / maxDur);
      extra += `<i class="bi-dur"><i style="width:${k * 100}%;background:hsl(${k * 120},80%,50%)"></i></i>`;
    }
    return iconHTML(s) + extra;
  }

  // ---------------- DOM ----------------
  const root = document.createElement('div');
  root.id = 'bunker-inv';
  root.className = 'bi-root' + (mobile ? ' bi-mobile' : '');
  root.hidden = true;
  root.innerHTML = `
    <div class="bi-panel">
      <div class="bi-head">
        <div class="bi-title">🎒 Inventory</div>
        <div class="bi-tips">${mobile ? 'Tap an item, then tap where to put it' : '<kbd>Shift</kbd>+click = quick move · <kbd>Right</kbd> = half · <kbd>R</kbd> = sort · <kbd>F</kbd> = use'}</div>
        <button class="bi-btn bi-sort" title="Sort (R)">🔃 Sort</button>
        <button class="bi-btn bi-close" title="Close">✕</button>
      </div>
      <div class="bi-body">
        <div class="bi-left">
          <div class="bi-figure">
            <svg viewBox="0 0 60 110" class="bi-ranger" aria-hidden="true">
              <rect class="p-head" x="18" y="2" width="24" height="22" rx="3"/>
              <rect class="p-chest" x="14" y="26" width="32" height="34" rx="3"/>
              <rect class="p-arm" x="3" y="27" width="10" height="30" rx="3"/>
              <rect class="p-arm" x="47" y="27" width="10" height="30" rx="3"/>
              <rect class="p-legs" x="15" y="61" width="14" height="32" rx="2"/>
              <rect class="p-legs" x="31" y="61" width="14" height="32" rx="2"/>
              <rect class="p-feet" x="13" y="94" width="16" height="12" rx="3"/>
              <rect class="p-feet" x="31" y="94" width="16" height="12" rx="3"/>
              <rect x="22" y="10" width="5" height="4" fill="#1a2440"/><rect x="33" y="10" width="5" height="4" fill="#1a2440"/>
            </svg>
            <div class="bi-armour-val"></div>
          </div>
          <div class="bi-armour"></div>
          <div class="bi-off-wrap"><div class="bi-cap">🛡 Off hand</div><div class="bi-offhand"></div></div>
        </div>
        <div class="bi-mid">
          <div class="bi-chest-wrap" hidden><div class="bi-cap bi-chest-title">📦 Chest</div><div class="bi-grid bi-chest"></div>
            <div class="bi-chest-btns"><button class="bi-btn bi-takeall">⬇️ Take all</button><button class="bi-btn bi-putall">⬆️ Put all</button></div></div>
          <div class="bi-cap">🎒 Backpack</div>
          <div class="bi-grid bi-main"></div>
          <div class="bi-cap">🎯 Hotbar</div>
          <div class="bi-grid bi-hot"></div>
          <div class="bi-mobile-bar">
            <button class="bi-btn bi-m-quick">⇄ Quick move</button>
            <button class="bi-btn bi-m-split">½ Split</button>
            <button class="bi-btn bi-m-use">✋ Use</button>
          </div>
        </div>
        <div class="bi-right">
          <div class="bi-tabs"><button class="bi-tab" data-tab="craft">🛠️ Craft</button><button class="bi-tab" data-tab="book">📖 Recipe Book</button></div>
          <div class="bi-craft"></div>
        </div>
      </div>
    </div>
    <div class="bi-held"></div>
    <div class="bi-tip" hidden></div>
    <div class="bi-toast"></div>`;
  document.body.appendChild(root);

  const hotbarEl = document.createElement('div');
  hotbarEl.id = 'bunker-hotbar';
  hotbarEl.className = 'bi-hotbar' + (mobile ? ' bi-mobile' : '');
  hotbarEl.hidden = true;
  document.body.appendChild(hotbarEl);
  const hotName = document.createElement('div');
  hotName.className = 'bi-hotname';
  hotbarEl.appendChild(hotName);
  const hotRow = document.createElement('div');
  hotRow.className = 'bi-hotrow';
  hotbarEl.appendChild(hotRow);

  const q = (sel) => root.querySelector(sel);
  const elArmour = q('.bi-armour'), elOff = q('.bi-offhand'), elMain = q('.bi-main'), elHot = q('.bi-hot'), elChest = q('.bi-chest');
  const elChestWrap = q('.bi-chest-wrap'), elCraft = q('.bi-craft'), elHeld = q('.bi-held'), elTip = q('.bi-tip'), elToast = q('.bi-toast');

  function slotEl(r, s, extraClass = '') {
    const it = s && ITEMS[s.id];
    const col = it ? rarityColor(it.rarity) : '';
    const cls = ['bi-slot', extraClass, s ? 'full' : '', pick && sameRef(pick, r) ? 'picked' : '', r.area === 'inv' && r.i === selectedIndex ? 'sel' : ''].filter(Boolean).join(' ');
    return `<div class="${cls}" data-ref="${refKey(r)}" style="${col ? `--rc:${col}` : ''}">${slotInner(s)}</div>`;
  }

  function render() {
    if (!isOpen) return;
    elArmour.innerHTML = ARMOUR_SLOTS.map((slot, i) => {
      const s = data.armour[i];
      return `<div class="bi-arm-row">${s ? slotEl({ area: 'armour', i }, s, 'arm') : slotEl({ area: 'armour', i }, null, 'arm').replace('></div>', `><span class="bi-ghost">${ARMOUR_GHOST[slot]}</span></div>`)}<span class="bi-arm-lab">${ARMOUR_LABEL[slot]}</span></div>`;
    }).join('');
    elOff.innerHTML = data.offhand ? slotEl({ area: 'off', i: 0 }, data.offhand, 'off') : slotEl({ area: 'off', i: 0 }, null, 'off').replace('></div>', '><span class="bi-ghost">🛡</span></div>');
    elMain.innerHTML = MAIN.map((i) => slotEl({ area: 'inv', i }, data.slots[i])).join('');
    elHot.innerHTML = HOTBAR.map((i) => slotEl({ area: 'inv', i }, data.slots[i]).replace('</div>', `<span class="bi-key">${i + 1}</span></div>`)).join('');
    elChestWrap.hidden = !chest;
    if (chest) {
      q('.bi-chest-title').textContent = chest.title || '📦 Chest';
      elChest.innerHTML = chest.items.map((s, i) => slotEl({ area: 'chest', i }, s)).join('');
    }
    // 人仔：着咗嘅盔甲變色
    const svg = q('.bi-ranger');
    ARMOUR_SLOTS.forEach((slot, i) => {
      const s = data.armour[i];
      svg.querySelectorAll(`.p-${slot}`).forEach((p) => { p.style.fill = s ? rarityColor(ITEMS[s.id].rarity) : ''; p.classList.toggle('on', !!s); });
    });
    q('.bi-armour-val').innerHTML = `🛡️ <b>${Math.round(armourValue() * 100)}%</b> armour`;
    root.querySelector('.bi-panel').classList.toggle('with-chest', !!chest);
    renderCraft();
    renderHeld();
    const mbar = q('.bi-mobile-bar');
    mbar.classList.toggle('on', !!pick);
    const ps = pick && getS(pick);
    q('.bi-m-use').disabled = !(ps && ['heal', 'food'].includes(ITEMS[ps.id]?.kind) && pick.area === 'inv');
    q('.bi-m-split').disabled = !(ps && ps.n > 1);
    if (mobile && pick && ps) showTip(ps, q('.bi-mobile-bar'));
  }

  function matsHTML(rc) {
    return Object.entries(rc.in).map(([id, n]) => {
      const have = count(id);
      return `<span class="bi-mat${have >= n ? ' ok' : ''}" title="${esc(ITEMS[id]?.name || id)}">${ITEMS[id]?.emoji || '❔'}<b>${have}/${n}</b></span>`;
    }).join('');
  }
  function recipeRow(rc, k) {
    const out = ITEMS[rc.out.id];
    const lock = !recipeOk(rc);
    const ok = !lock && hasMats(rc);
    return `<div class="bi-rc${ok ? ' ok' : ''}${lock ? ' lock' : ''}" data-rc="${k}" style="--rc:${rarityColor(out.rarity)}">
      <div class="bi-rc-icon">${out.emoji}${rc.out.n > 1 ? `<b>×${rc.out.n}</b>` : ''}</div>
      <div class="bi-rc-main"><div class="bi-rc-name">${esc(out.name)}${rc.class ? ` <span class="bi-class">${esc(className(rc.class))}</span>` : ''}</div><div class="bi-rc-mats">${matsHTML(rc)}</div></div>
      <button class="bi-btn bi-craft-btn" data-craft="${k}" ${ok ? '' : 'disabled'}>${lock ? '🔒' : 'Craft'}</button>
    </div>`;
  }
  function renderCraft() {
    root.querySelectorAll('.bi-tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === craftTab));
    if (craftTab === 'craft') {
      const list = RECIPES.map((rc, k) => ({ rc, k })).filter(({ rc }) => recipeOk(rc));
      const can = list.filter(({ rc }) => hasMats(rc));
      const cant = list.filter(({ rc }) => !hasMats(rc));
      elCraft.innerHTML = `${can.length ? `<div class="bi-sub">✨ Ready to craft</div>${can.map(({ rc, k }) => recipeRow(rc, k)).join('')}` : '<div class="bi-empty">Nothing to craft yet.<br>Loot chests for 🧵 cloth, 🔩 scrap, 🌿 herbs…</div>'}
        ${cant.length ? `<div class="bi-sub dim">Need more stuff</div>${cant.map(({ rc, k }) => recipeRow(rc, k)).join('')}` : ''}`;
    } else {
      const cat = BOOK_CATS.find((c) => c.id === bookCat);
      const used = new Set();
      const byCat = {};
      for (const c of BOOK_CATS) {
        byCat[c.id] = RECIPES.map((rc, k) => ({ rc, k })).filter(({ rc, k }) => !used.has(k) && c.test(ITEMS[rc.out.id]) && (used.add(k), true));
      }
      const pickRc = bookPick != null ? RECIPES[bookPick] : null;
      elCraft.innerHTML = `<div class="bi-cats">${BOOK_CATS.map((c) => `<button class="bi-cat${c.id === bookCat ? ' on' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div>
        <div class="bi-book">${byCat[cat.id].map(({ rc, k }) => {
          const out = ITEMS[rc.out.id];
          return `<button class="bi-book-item${hasMats(rc) && recipeOk(rc) ? ' ok' : ''}${recipeOk(rc) ? '' : ' lock'}${bookPick === k ? ' on' : ''}" data-book="${k}" style="--rc:${rarityColor(out.rarity)}" title="${esc(out.name)}">${out.emoji}${recipeOk(rc) ? '' : '<i>🔒</i>'}</button>`;
        }).join('')}</div>
        ${pickRc ? `<div class="bi-book-card" style="--rc:${rarityColor(ITEMS[pickRc.out.id].rarity)}">
            <div class="bi-bc-top"><span class="bi-bc-icon">${ITEMS[pickRc.out.id].emoji}</span><div><div class="bi-bc-name">${esc(ITEMS[pickRc.out.id].name)}${pickRc.out.n > 1 ? ` ×${pickRc.out.n}` : ''}</div><div class="bi-bc-desc">${esc(ITEMS[pickRc.out.id].desc || '')}</div></div></div>
            ${pickRc.class ? `<div class="bi-bc-class">${recipeOk(pickRc) ? '✅' : '🔒'} ${esc(className(pickRc.class))} class only</div>` : ''}
            <div class="bi-bc-need">Needs:</div>
            <div class="bi-bc-mats">${Object.entries(pickRc.in).map(([id, n]) => `<div class="bi-bc-mat${count(id) >= n ? ' ok' : ''}"><span>${ITEMS[id]?.emoji}</span> ${esc(ITEMS[id]?.name || id)} <b>${count(id)}/${n}</b></div>`).join('')}</div>
            <button class="bi-btn bi-craft-btn wide" data-craft="${bookPick}" ${recipeOk(pickRc) && hasMats(pickRc) ? '' : 'disabled'}>🛠️ Craft</button>
          </div>` : '<div class="bi-empty">Pick a recipe to see what it needs.</div>'}`;
    }
  }

  function renderHeld() {
    if (!held) { elHeld.innerHTML = ''; elHeld.classList.remove('on'); return; }
    const it = ITEMS[held.id] || {};
    elHeld.innerHTML = `<div class="bi-slot full" style="--rc:${rarityColor(it.rarity)}">${slotInner(held)}</div>`;
    elHeld.classList.add('on');
  }

  // 資料卡
  function tipHTML(s) {
    const it = ITEMS[s.id];
    if (!it) return '';
    const col = rarityColor(it.rarity);
    const rows = [];
    if (it.kind === 'gun') {
      rows.push(['Damage', it.pellets > 1 ? `${it.damage} × ${it.pellets}` : it.damage]);
      rows.push(['Fire rate', `${it.rpm} rpm${it.auto ? ' (auto)' : ''}`]);
      rows.push(['Magazine', `${s.ammo ?? 0} / ${it.mag}`]);
      rows.push(['Ammo', `${AMMO_TYPES[it.ammo]?.emoji || ''} ${AMMO_TYPES[it.ammo]?.name || it.ammo}`]);
      rows.push(['Range', `${it.range} m`]);
      if (s.att) for (const [slot, id] of Object.entries(s.att)) if (id) rows.push([slot[0].toUpperCase() + slot.slice(1), ITEMS[id]?.name || id]);
    } else if (it.kind === 'melee') {
      rows.push(['Damage', it.damage]);
      rows.push(['Speed', `${it.speed} hits/s`]);
      if (it.heavy) rows.push(['Heavy hit', `×${it.heavy}`]);
    } else if (it.kind === 'armour') {
      rows.push(['Armour', `${it.armour}%`]);
      rows.push(['Slot', ARMOUR_LABEL[it.slot]]);
      if (it.dur) rows.push(['Durability', `${Math.ceil(s.dur ?? it.dur)} / ${it.dur}`]);
    } else if (it.kind === 'heal') {
      if (it.heal) rows.push(['Heals', `${it.heal} HP${it.maxTo ? ` (max ${it.maxTo}%)` : ''}`]);
      if (it.regen) rows.push(['Regen', `${it.regen} HP`]);
      rows.push(['Use time', `${it.use}s`]);
    } else if (it.kind === 'food') {
      rows.push(['Food', `+${it.food}`]);
      rows.push(['Use time', `${it.use}s`]);
    } else if (it.kind === 'throwable') {
      if (it.damage) rows.push(['Damage', it.damage]);
      if (it.radius) rows.push(['Radius', `${it.radius} m`]);
    }
    const hint = mobile ? '' : ['heal', 'food'].includes(it.kind) ? '<div class="bi-tip-hint">Press <kbd>F</kbd> to use</div>' : it.kind === 'armour' ? '<div class="bi-tip-hint"><kbd>Shift</kbd>+click to wear</div>' : '';
    return `<div class="bi-tip-name" style="color:${col}">${it.emoji || ''} ${esc(it.name)}</div>
      <div class="bi-tip-kind"><span style="background:${col}">${esc(it.rarity || 'Common')}</span> ${KIND_LABEL[it.kind] || ''}${s.n > 1 ? ` · ×${s.n}` : ''}</div>
      ${rows.length ? `<div class="bi-tip-rows">${rows.map(([a, b]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div>` : ''}
      ${it.desc ? `<div class="bi-tip-desc">${esc(it.desc)}</div>` : ''}${hint}`;
  }
  let tipFor = null;
  function showTip(s, anchorEl, ev) {
    elTip.innerHTML = tipHTML(s);
    elTip.style.borderColor = rarityColor(ITEMS[s.id]?.rarity);
    elTip.hidden = false;
    if (ev) moveTip(ev);
    else if (anchorEl) {
      const r = anchorEl.getBoundingClientRect();
      elTip.style.left = `${Math.max(8, Math.min(innerWidth - elTip.offsetWidth - 8, r.left + r.width / 2 - elTip.offsetWidth / 2))}px`;
      elTip.style.top = `${Math.max(8, r.top - elTip.offsetHeight - 8)}px`;
    }
  }
  function moveTip(ev) {
    const w = elTip.offsetWidth, h = elTip.offsetHeight;
    let x = ev.clientX + 18, y = ev.clientY + 14;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
    if (y + h > innerHeight - 8) y = innerHeight - h - 8;
    elTip.style.left = `${x}px`;
    elTip.style.top = `${y}px`;
  }
  const hideTip = () => { elTip.hidden = true; tipFor = null; };

  let toastTimer = 0;
  function toast(text) {
    elToast.textContent = text;
    elToast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove('on'), 1800);
  }

  function parseRef(el) {
    const d = el?.closest?.('[data-ref]')?.dataset.ref;
    if (!d) return null;
    const [area, i] = d.split(':');
    return { area, i: +i };
  }

  // ---------------- 事件 ----------------
  let downRef = null;
  let downPicked = false;
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  root.addEventListener('pointerdown', (e) => {
    const r = parseRef(e.target);
    if (!r) return;
    e.preventDefault();
    if (mobile || e.pointerType === 'touch') { tapSlot(r); return; }
    hideTip();
    if (e.button === 2) { rightClick(r); return; }
    if (e.button !== 0) return;
    if (e.shiftKey && !held) { quickMove(r); return; }
    const hadHeld = !!held;
    leftClick(r);
    downRef = r;
    downPicked = !hadHeld && !!held; // 呢一下攞起咗 → 喺第二格放手 = 拖放
    elHeld.style.left = `${e.clientX}px`;
    elHeld.style.top = `${e.clientY}px`;
  });
  root.addEventListener('dblclick', (e) => {
    const r = parseRef(e.target);
    if (r && !mobile) collectAll(r);
  });
  window.addEventListener('pointerup', (e) => {
    if (!isOpen || !downPicked || !held || e.button !== 0) { downPicked = false; return; }
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const r = parseRef(target);
    downPicked = false;
    if (r && !sameRef(r, downRef)) leftClick(r);
  });
  root.addEventListener('pointermove', (e) => {
    elHeld.style.left = `${e.clientX}px`;
    elHeld.style.top = `${e.clientY}px`;
    if (mobile) return;
    const r = parseRef(e.target);
    hover = r;
    const s = r && getS(r);
    if (s && !held) {
      const key = refKey(r) + s.id + s.n;
      if (tipFor !== key) { tipFor = key; showTip(s, null, e); } else moveTip(e);
    } else hideTip();
  });
  root.addEventListener('pointerleave', hideTip);
  root.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.classList.contains('bi-close')) { close(); api.onClose?.(); return; }
    if (t.classList.contains('bi-sort')) { sort(); return; }
    if (t.classList.contains('bi-tab')) { craftTab = t.dataset.tab; play('click'); renderCraft(); return; }
    if (t.dataset.cat) { bookCat = t.dataset.cat; bookPick = null; play('click'); renderCraft(); return; }
    if (t.dataset.book != null) { bookPick = +t.dataset.book; play('click'); renderCraft(); return; }
    if (t.dataset.craft != null) { craft(RECIPES[+t.dataset.craft]); return; }
    if (t.classList.contains('bi-takeall') && chest) {
      chest.items.forEach((s, i) => { if (s) quickMove({ area: 'chest', i }); });
      return;
    }
    if (t.classList.contains('bi-putall') && chest) {
      MAIN.forEach((i) => { if (data.slots[i]) quickMove({ area: 'inv', i }); });
      return;
    }
    if (t.classList.contains('bi-m-quick') && pick) { const r = pick; pick = null; quickMove(r); render(); return; }
    if (t.classList.contains('bi-m-split')) { splitPick(); return; }
    if (t.classList.contains('bi-m-use') && pick) { const r = pick; pick = null; useRef(r); render(); return; }
  });
  window.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.code === 'KeyR') { e.preventDefault(); sort(); }
    else if (e.code === 'KeyF' && hover) { e.preventDefault(); useRef(hover); }
    else if (e.code === 'Escape') { close(); api.onClose?.(); }
    else if (/^Digit[1-9]$/.test(e.code) && hover && !held) {
      // Minecraft：指住一格撳 1–9 = 同快捷欄嗰格對調
      const i = +e.code.slice(5) - 1;
      const s = getS(hover);
      if (hover.area === 'inv' && hover.i === i) return;
      const h = data.slots[i];
      if (h && !accepts(hover, h)) return;
      data.slots[i] = s;
      setS(hover, h);
      play('click');
      changed();
    }
  });
  iconWaiters.add(() => { render(); renderHotbar(); });

  // ---------------- 快捷欄 HUD（常駐）----------------
  let nameTimer = 0;
  function renderHotbar() {
    hotRow.innerHTML = HOTBAR.map((i) => {
      const s = data.slots[i];
      const it = s && ITEMS[s.id];
      let sub = '';
      if (it?.kind === 'gun') {
        const res = count(it.ammo);
        sub = `<b class="bi-hammo${(s.ammo ?? 0) === 0 ? ' empty' : ''}">${s.ammo ?? 0}<small>/${res}</small></b>`;
      } else if (s && s.n > 1) sub = `<b class="bi-n">${s.n}</b>`;
      return `<div class="bi-hslot${i === selectedIndex ? ' sel' : ''}${s ? ' full' : ''}" data-hot="${i}" style="${it ? `--rc:${rarityColor(it.rarity)}` : ''}">${s ? iconHTML(s) : ''}${sub}<span class="bi-key">${i + 1}</span></div>`;
    }).join('');
    const off = data.offhand;
    hotRow.insertAdjacentHTML('afterbegin', `<div class="bi-hslot off${off ? ' full' : ''}" style="${off ? `--rc:${rarityColor(ITEMS[off.id]?.rarity)}` : ''}">${off ? iconHTML(off) + (off.n > 1 ? `<b class="bi-n">${off.n}</b>` : '') : '<span class="bi-ghost">🛡</span>'}</div>`);
  }
  hotRow.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('[data-hot]');
    if (!h) return;
    e.preventDefault();
    e.stopPropagation();
    select(+h.dataset.hot);
  });
  function showHotName() {
    const s = data.slots[selectedIndex];
    const it = s && ITEMS[s.id];
    hotName.textContent = it ? it.name : '';
    hotName.style.color = it ? rarityColor(it.rarity) : '';
    hotName.classList.toggle('on', !!it);
    clearTimeout(nameTimer);
    nameTimer = setTimeout(() => hotName.classList.remove('on'), 1600);
  }
  function select(i) {
    i = ((i % 9) + 9) % 9;
    if (i === selectedIndex) return;
    selectedIndex = i;
    play('click');
    renderHotbar();
    showHotName();
    render();
    api.onSelect?.(i, data.slots[i]);
  }

  // ---------------- 開 / 閂 ----------------
  function open(c = null) {
    chest = c;
    if (chest && (!Array.isArray(chest.items) || chest.items.length < 27)) {
      chest.items = Array.from({ length: 27 }, (_, i) => chest.items?.[i] || null);
    }
    isOpen = true;
    pick = null;
    root.hidden = false;
    root.classList.toggle('with-chest', !!chest);
    render();
    renderHotbar();
    play('open');
  }
  function close() {
    if (!isOpen) return;
    returnHeld();
    isOpen = false;
    chest = null;
    pick = null;
    root.hidden = true;
    hideTip();
    renderHotbar();
    ctx.onChange?.();
    api.onChange?.();
  }

  const api = {
    data,
    get chest() { return chest; },
    get isOpen() { return isOpen; },
    get selectedIndex() { return selectedIndex; },
    hotbarEl,
    reset, add, count, take,
    selected: () => data.slots[selectedIndex],
    select, scroll: (d) => select(selectedIndex + (d > 0 ? 1 : -1)),
    armourValue, armourSpeed, damageArmour,
    open, close, sort, toast,
    refresh: () => { render(); renderHotbar(); },
    showHotbar(on = true) { hotbarEl.hidden = !on; if (on) renderHotbar(); },
    // 用咗醫療／食物之後 bunker.js 叫：扣一個
    consume(slotIndex, n = 1) {
      const s = data.slots[slotIndex];
      if (!s) return false;
      s.n -= n;
      if (s.n <= 0) data.slots[slotIndex] = null;
      changed();
      return true;
    },
    setSlot(i, s) { data.slots[i] = s; changed(); },
    onChange: null,
    onUse: null,
    onSelect: null,
    onClose: null,
    dispose() { root.remove(); hotbarEl.remove(); },
  };
  renderHotbar();
  return api;
}
