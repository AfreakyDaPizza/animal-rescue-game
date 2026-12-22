// 🖥️ All the HTML screens: HUD, hotbar, inventory + crafting, chest, kiln, pause, death, hub menu, class shop.
import { ITEMS, SMELT, FUEL, RECIPES, GUNSMITH, AMMO_RECIPES, TRADES } from './data/items.js';
import { GUNS, CLASSES, DIFFICULTY, ARMOUR, DEFENCE_RECIPES } from './data/balance.js';
import { itemIcon } from './textures.js';
import { matchRecipe, recipeNeeds, recipeFits, maxStack, HOTBAR, SLOTS } from './inventory.js';
import { audio } from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

// pixel hearts / hunger drawn into ONE small canvas each (lots of little DOM icons are slow on phones)
const HEART = ['.XXX.XXX.', 'XrrrXrrrX', 'XrWrrrrrX', 'XrrrrrrrX', '.XrrrrrX.', '..XrrrX..', '...XrX...', '....X....'];
const FOOD = ['....g....', '..XXgXX..', '.XooooOX.', 'XoWoooooX', 'XooooooOX', 'XoooooOOX', '.XOOOOOX.', '..XXXXX..'];
const PAL = { X: '#1a0a0a', r: '#e83a3a', W: '#ffb0b0', o: '#e08328', O: '#b85f14', g: '#4a6b2a' };
function drawIcons(cv, val, max, art, rtl) {
  const n = Math.ceil(max / 2), S = 2, w = 9 * S + 2;
  cv.width = n * w; cv.height = 8 * S;
  cv.style.width = (n * w * 0.9) + 'px'; cv.style.height = (8 * S * 0.9) + 'px';
  const x = cv.getContext('2d');
  for (let i = 0; i < n; i++) {
    const k = rtl ? n - 1 - i : i;
    const v = val - k * 2;
    const fill = v >= 2 ? 1 : v >= 1 ? 0.5 : 0;
    for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 9; xx++) {
      const ch = art[yy][xx];
      if (ch === '.') continue;
      const empty = ch !== 'X' && (fill === 0 || (fill === 0.5 && xx > 4));
      x.fillStyle = empty ? (ch === 'g' ? '#333' : '#3a2a2a') : PAL[ch];
      x.fillRect(i * w + xx * S, yy * S, S, S);
    }
  }
}

export function createUI(game) {
  const root = h('div', '', '');
  root.id = 'ui';
  root.innerHTML = `
    <div id="hud" hidden>
      <div id="crosshair"><i></i><i></i></div>
      <div id="topbar"><div id="phase" class="pill"></div><div id="obphase" class="pill"></div></div>
      <div id="banner" hidden></div>
      <div id="hint" hidden></div>
      <div id="toasts"></div>
      <div id="vitals"><canvas id="hearts"></canvas><canvas id="hunger"></canvas></div>
      <div id="hotbar"></div>
      <div id="ammo" hidden></div><div id="armour" class="pill" hidden></div>
      <div id="bossbar" hidden><b></b><div><i></i></div></div>
      <div id="radarhud" class="pill" hidden></div><div id="noise" hidden><span>👂</span><div><i></i></div><small>The Listener hears you</small></div><div id="glitchfx" hidden></div><div id="dmg" hidden></div><div id="staticfx" hidden></div>
      <div id="scope" hidden><div class="lens"></div></div>
      <div id="helpbox" class="glass"></div>
    </div>
    <div id="panel" hidden><div class="pcard glass"><button class="x">✕</button><div class="pbody"></div></div></div>
    <div id="cursorstack"></div>
    <div id="hubui" hidden>
      <div class="gems pill">💎 <b id="gemcount">0</b></div>
      <div class="hubbtns">
        <button id="btnPlay" class="big">▶ Play</button>
        <button id="btnClasses">🧢 Classes</button>
        <button id="btnSettings">⚙️</button>
      </div>
      <div id="hubhint" class="pill">Walk into a portal: <span style="color:#6dff9e">green = Easy</span>, <span style="color:#ff7070">red = Hard</span></div>
    </div>
    <div id="fade"></div>`;
  document.body.appendChild(root);

  // ---------- HUD ----------
  const hotbarEl = $('#hotbar');
  const hotSlots = [];
  for (let i = 0; i < HOTBAR; i++) {
    const s = h('div', 'slot');
    s.innerHTML = `<img alt=""><span class="n"></span><span class="k">${i + 1}</span><span class="bar"><i></i></span>`;
    s.addEventListener('click', () => { game.inv.sel = i; game.inv.changed(); });
    s.addEventListener('touchstart', (e) => { e.stopPropagation(); game.inv.sel = i; game.inv.changed(); }, { passive: true });
    hotbarEl.appendChild(s);
    hotSlots.push(s);
  }
  const ui = {
    root,
    panelOpen: null,
    showHUD(v) { $('#hud').hidden = !v; },
    showHub(v) { $('#hubui').hidden = !v; },
    setGems(n) { $('#gemcount').textContent = n; },
    renderHotbar() {
      const inv = game.inv;
      for (let i = 0; i < HOTBAR; i++) fillSlot(hotSlots[i], inv.slots[i]);
      hotSlots.forEach((s, i) => s.classList.toggle('sel', i === inv.sel));
      const held = inv.held;
      const am = $('#ammo');
      if (held && ITEMS[held.id]?.gun) {
        const G = GUNS[held.id];
        am.hidden = false;
        const md = (G.modes || ['semi'])[(held.mode || 0) % (G.modes || ['semi']).length];
        am.innerHTML = `<b>${held.loaded}</b><small>/ ${inv.count(G.ammo)}</small><div>${G.name} <span class="fm">${md.toUpperCase()}</span></div><div class="at">${ITEMS[G.ammo].name}${G.modes.length > 1 ? ' · <kbd>B</kbd> mode' : ''}</div>`;
      } else am.hidden = true;
      game.input.setFireIcon?.(held && ITEMS[held.id]?.gun ? '🔫' : '⛏️');
    },
    setVitals(hp, max, hunger, maxH) {
      const key = `${Math.ceil(hp)}|${max}|${Math.ceil(hunger)}`;
      if (ui._vk === key) return;
      ui._vk = key;
      hp = Math.ceil(hp); hunger = Math.ceil(hunger);
      drawIcons($('#hearts'), hp, max, HEART, false);
      drawIcons($('#hunger'), hunger, maxH, FOOD, true);
    },
    setPhase(html, blood) { if (ui._corrupt && Math.random() < 0.08) html = html.replace(/[A-Za-z0-9]/g, (c) => (Math.random() < 0.3 ? '▓░█?#'[Math.floor(Math.random() * 5)] : c)); if (ui._ph === html) return; ui._ph = html; $('#phase').innerHTML = html; $('#phase').classList.toggle('blood', !!blood); document.body.classList.toggle('bloodmoon', !!blood); },
    setOB(html) { if (ui._ob === html) return; ui._ob = html; $('#obphase').innerHTML = html; },
    setArmour(it) { const e = $('#armour'); const k = it ? it.id : null; if (ui._ar === k) return; ui._ar = k; e.hidden = !it; if (it) e.innerHTML = `🛡️ ${it.name} <small>-${Math.round(ARMOUR[it.armour] * 100)}%</small>`; },
    radar(n) {
      const e = $('#radarhud');
      const k = n < 0 ? -1 : n;
      if (ui._rd === k) return;
      ui._rd = k;
      e.hidden = n < 0;
      e.innerHTML = n > 0 ? `📡 <b style="color:#ff7070">${n}</b> monster${n > 1 ? 's' : ''} near` : '📡 all clear';
      e.classList.toggle('alert', n > 0);
    },
    noise(v, show) {
      const e = $('#noise');
      if (!show) { if (!e.hidden) e.hidden = true; return; }
      e.hidden = false;
      const w = Math.round(Math.min(1, v) * 100);
      if (ui._nz !== w) { ui._nz = w; e.querySelector('i').style.width = w + '%'; e.classList.toggle('loud', v > 0.3); }
    },
    glitch(v) {
      const k = Math.round(v * 10) / 10;
      if (ui._gl === k) return;
      ui._gl = k;
      $('#glitchfx').hidden = k <= 0;
      document.body.classList.toggle('glitching', k > 0.15);
      document.body.style.setProperty('--glitch', k);
    },
    corrupt(on) { ui._corrupt = on; },
    hint(text) { const e = $('#hint'); if (ui._hint === text) return; ui._hint = text; if (!text) { e.hidden = true; return; } e.hidden = false; e.innerHTML = text; },
    toast(text, color) {
      const t = h('div', 'toast', text);
      if (color) t.style.borderColor = color;
      $('#toasts').appendChild(t);
      setTimeout(() => t.classList.add('out'), 2600);
      setTimeout(() => t.remove(), 3200);
      while ($('#toasts').childElementCount > 5) $('#toasts').firstChild.remove();
    },
    banner(title, sub, cls = '') {
      const b = $('#banner');
      b.className = cls;
      b.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
      b.hidden = false;
      clearTimeout(ui._bt);
      ui._bt = setTimeout(() => (b.hidden = true), 3800);
    },
    damage(v) { const d = $('#dmg'); const o = Math.round(Math.min(0.8, v) * 20) / 20; if (ui._dmgO === o) return; ui._dmgO = o; d.hidden = o <= 0; d.style.opacity = o; },
    staticFx(v) { const d = $('#staticfx'); const o = Math.round(v * 0.35 * 20) / 20; if (ui._stO === o) return; ui._stO = o; d.hidden = o <= 0; d.style.opacity = o; },
    scope(v) { if (ui._sc === v) return; ui._sc = v; $('#scope').hidden = !v; $('#crosshair').style.opacity = v ? 0 : 1; },
    crosshairSpread(px) { $('#crosshair').style.setProperty('--gap', px + 'px'); },
    bossbar(name, frac) { const b = $('#bossbar'); if (!name) { b.hidden = true; return; } b.hidden = false; b.querySelector('b').textContent = name; b.querySelector('i').style.width = Math.max(0, frac * 100) + '%'; },
    setHelp() {
      const t = game.input.isTouch;
      $('#helpbox').innerHTML = t ? '' : `<b>Controls</b><br><kbd>WASD</kbd> move · <kbd>Space</kbd> jump · <kbd>Shift</kbd> run · <kbd>C</kbd> sneak<br><kbd>Click</kbd> break / shoot / hit · <kbd>Right</kbd> place / use / aim<br><kbd>E</kbd> bag + crafting · <kbd>R</kbd> reload · <kbd>V</kbd> camera<br><kbd>1-9</kbd> / wheel hotbar · <kbd>F</kbd> eat · <kbd>H</kbd> hide help · <kbd>Esc</kbd> pause / leave`;
    },
    toggleHelp() { $('#helpbox').classList.toggle('hide'); },
    fade(on) { $('#fade').classList.toggle('on', on); },
  };
  ui.setHelp();
  try { if (localStorage.getItem('one-block-helphidden') === '1') $('#helpbox').classList.add('hide'); } catch {}

  function fillSlot(el, s) {
    const img = el.querySelector('img'), n = el.querySelector('.n'), bar = el.querySelector('.bar');
    if (!s) { img.removeAttribute('src'); img.style.visibility = 'hidden'; n.textContent = ''; if (bar) bar.style.display = 'none'; el.title = ''; return; }
    img.src = itemIcon(s.id);
    img.style.visibility = 'visible';
    const it = ITEMS[s.id];
    n.textContent = it?.gun ? s.loaded : s.n > 1 ? s.n : '';
    el.title = it?.name || s.id;
    if (bar) {
      if (it?.gun) { bar.style.display = 'block'; bar.firstChild.style.width = (s.loaded / GUNS[it.gun].mag) * 100 + '%'; } else bar.style.display = 'none';
    }
  }

  // ---------- panels ----------
  const panel = $('#panel'), pbody = $('.pbody', panel);
  $('.x', panel).addEventListener('click', () => ui.closePanel());
  panel.addEventListener('mousedown', (e) => { if (e.target === panel) ui.closePanel(); });
  let cursor = null; // stack held by mouse
  const cursorEl = $('#cursorstack');
  addEventListener('mousemove', (e) => { cursorEl.style.left = e.clientX + 'px'; cursorEl.style.top = e.clientY + 'px'; });
  addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) { cursorEl.style.left = t.clientX + 'px'; cursorEl.style.top = t.clientY + 'px'; } }, { passive: true });
  function drawCursor() {
    if (!cursor) { cursorEl.innerHTML = ''; return; }
    cursorEl.innerHTML = `<img src="${itemIcon(cursor.id)}"><span>${cursor.n > 1 ? cursor.n : ''}</span>`;
  }

  // Generic slot container: get(i) / set(i, stack)
  function slotEl(container, i, accept = () => true, onTake) {
    const el = h('div', 'slot');
    el.innerHTML = '<img alt=""><span class="n"></span><span class="bar"><i></i></span>';
    const click = (right, shift) => {
      const cur = container.get(i);
      if (shift && cur && container.quick) { container.quick(i); refreshAll(); return; }
      if (onTake) { onTake(right); refreshAll(); return; }
      if (!cursor) {
        if (!cur) return;
        if (right && cur.n > 1) { const k = Math.ceil(cur.n / 2); cursor = { ...cur, n: k }; cur.n -= k; container.set(i, cur); }
        else { cursor = cur; container.set(i, null); }
      } else {
        if (!accept(cursor.id)) return;
        if (!cur) {
          if (right) { container.set(i, { ...cursor, n: 1 }); cursor.n--; if (cursor.n <= 0) cursor = null; }
          else { container.set(i, cursor); cursor = null; }
        } else if (cur.id === cursor.id && maxStack(cur.id) > 1) {
          const room = maxStack(cur.id) - cur.n;
          const k = Math.min(room, right ? 1 : cursor.n);
          cur.n += k; cursor.n -= k; container.set(i, cur);
          if (cursor.n <= 0) cursor = null;
        } else { container.set(i, cursor); cursor = cur; }
      }
      audio.play('click');
      refreshAll();
    };
    el.addEventListener('mousedown', (e) => { e.preventDefault(); click(e.button === 2, e.shiftKey); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.touches[0]; cursorEl.style.left = t.clientX + 'px'; cursorEl.style.top = t.clientY + 'px'; click(false, false); }, { passive: false });
    el.refresh = () => fillSlot(el, container.get(i));
    return el;
  }
  let refreshers = [];
  function refreshAll() {
    for (const r of refreshers) r();
    drawCursor();
    game.inv.changed();
  }

  const invContainer = {
    get: (i) => game.inv.slots[i],
    set: (i, s) => { game.inv.slots[i] = s; },
    quick: (i) => {
      const s = game.inv.slots[i];
      if (ui.quickTarget) { const left = ui.quickTarget(s); if (left <= 0) game.inv.slots[i] = null; else s.n = left; return; }
      // hotbar <-> main
      const range = i < HOTBAR ? [HOTBAR, SLOTS] : [0, HOTBAR];
      for (let j = range[0]; j < range[1]; j++) if (!game.inv.slots[j]) { game.inv.slots[j] = s; game.inv.slots[i] = null; return; }
    },
  };
  function invGrid() {
    const wrap = h('div', 'invgrid');
    const main = h('div', 'grid9');
    for (let i = HOTBAR; i < SLOTS; i++) { const e = slotEl(invContainer, i); main.appendChild(e); refreshers.push(e.refresh); }
    const hot = h('div', 'grid9 hot');
    for (let i = 0; i < HOTBAR; i++) { const e = slotEl(invContainer, i); hot.appendChild(e); refreshers.push(e.refresh); }
    wrap.append(h('div', 'lbl', '🎒 Bag'), main, h('div', 'lbl', 'Hotbar'), hot);
    return wrap;
  }

  // crafting grid (2 = in bag, 3 = workbench)
  function craftArea(w) {
    const grid = Array(w * w).fill(null);
    const box = h('div', 'craft');
    const g = h('div', 'cgrid c' + w);
    const cont = { get: (i) => grid[i], set: (i, s) => { grid[i] = s; } };
    for (let i = 0; i < w * w; i++) { const e = slotEl(cont, i); g.appendChild(e); refreshers.push(e.refresh); }
    const outCont = { get: () => { const r = matchRecipe(grid.map((s) => s?.id || null), w); return r ? { id: r.out, n: r.n } : null; }, set: () => {} };
    const outEl = slotEl(outCont, 0, () => false, () => {
      const r = matchRecipe(grid.map((s) => s?.id || null), w);
      if (!r) return;
      if (cursor && (cursor.id !== r.out || cursor.n + r.n > maxStack(r.out))) return;
      for (let i = 0; i < grid.length; i++) if (grid[i]) { grid[i].n--; if (grid[i].n <= 0) grid[i] = null; }
      if (cursor) cursor.n += r.n; else cursor = { ...(ITEMS[r.out].gun ? { loaded: GUNS[r.out].mag } : {}), id: r.out, n: r.n };
      audio.play('pop');
      game.onCraft?.(r.out);
    });
    outEl.classList.add('out');
    refreshers.push(outEl.refresh);
    box.append(h('div', 'lbl', w === 3 ? '🛠️ Workbench' : '🛠️ Crafting'), h('div', 'crow'));
    box.lastChild.append(g, h('div', 'arrow', '➜'), outEl);
    ui._returnGrid = () => { for (let i = 0; i < grid.length; i++) if (grid[i]) { const left = game.inv.add(grid[i].id, grid[i].n, grid[i].loaded !== undefined ? { loaded: grid[i].loaded } : undefined); grid[i] = null; void left; } };
    return box;
  }

  // recipe book: tap to craft straight from your bag
  function recipeBook(w) {
    const box = h('div', 'book');
    box.appendChild(h('div', 'lbl', '📖 Recipes <small>(tap to craft)</small>'));
    const list = h('div', 'rlist');
    box.appendChild(list);
    const seen = new Set();
    const draw = () => {
      list.innerHTML = '';
      const rs = RECIPES.filter((r) => { const k = r.out + JSON.stringify(r.key); if (seen.has(k)) return false; return true; });
      const rows = rs.map((r) => {
        const need = recipeNeeds(r);
        const fits = recipeFits(r, w);
        const can = fits && Object.entries(need).every(([id, n]) => game.inv.count(id) >= n);
        return { r, need, fits, can };
      }).sort((a, b) => (b.can - a.can) || (b.fits - a.fits));
      for (const { r, need, fits, can } of rows) {
        const e = h('div', 'rcp' + (can ? ' can' : '') + (fits ? '' : ' big'));
        e.innerHTML = `<img src="${itemIcon(r.out)}"><span class="nm">${ITEMS[r.out].name}${r.n > 1 ? ' ×' + r.n : ''}</span><span class="need">${Object.entries(need).map(([id, n]) => `<img src="${itemIcon(id)}" title="${ITEMS[id].name}">${n}`).join(' ')}</span>${fits ? '' : '<span class="tb">needs Workbench</span>'}`;
        e.addEventListener('click', () => {
          if (!can) { audio.play('dry'); return; }
          for (const [id, n] of Object.entries(need)) game.inv.remove(id, n);
          game.inv.add(r.out, r.n);
          audio.play('pop');
          game.onCraft?.(r.out);
          refreshAll(); draw();
        });
        list.appendChild(e);
      }
    };
    draw();
    refreshers.push(() => { clearTimeout(box._t); box._t = setTimeout(draw, 50); });
    return box;
  }

  ui.openPanel = (kind, data) => {
    if (ui.panelOpen) ui.closePanel(true);
    ui.panelOpen = kind;
    refreshers = [];
    ui.quickTarget = null;
    pbody.innerHTML = '';
    panel.hidden = false;
    panel.className = 'p-' + kind;
    game.input.unlock();
    if (kind === 'inventory' || kind === 'craft') {
      const w = kind === 'craft' ? 3 : 2;
      const left = h('div', 'pcol');
      left.append(craftArea(w), invGrid());
      pbody.append(left, recipeBook(w));
    } else if (kind === 'chest') {
      const chest = data.items; // array of 27
      const cont = { get: (i) => chest[i], set: (i, s) => { chest[i] = s; }, quick: (i) => { const s = chest[i]; const left = game.inv.add(s.id, s.n, s.loaded !== undefined ? { loaded: s.loaded } : undefined); if (left <= 0) chest[i] = null; else s.n = left; } };
      const g = h('div', 'grid9');
      for (let i = 0; i < chest.length; i++) { const e = slotEl(cont, i); g.appendChild(e); refreshers.push(e.refresh); }
      const take = h('button', 'btn', '⬇ Take all');
      take.onclick = () => { for (let i = 0; i < chest.length; i++) if (chest[i]) cont.quick(i); audio.play('pop'); refreshAll(); };
      ui.quickTarget = (s) => { for (let i = 0; i < chest.length; i++) if (!chest[i]) { chest[i] = s; return 0; } return s.n; };
      const col = h('div', 'pcol');
      col.append(h('div', 'lbl', data.title || '📦 Loot Crate'), g, take, invGrid());
      pbody.append(col);
    } else if (kind === 'kiln') {
      const k = data.kiln; // { in, fuel, out, prog, burn }
      const cont = { get: (i) => k[['in', 'fuel', 'out'][i]], set: (i, s) => { k[['in', 'fuel', 'out'][i]] = s; } };
      const box = h('div', 'kiln');
      const ein = slotEl(cont, 0, (id) => !!SMELT[id]);
      const efu = slotEl(cont, 1, (id) => !!FUEL[id]);
      const eout = slotEl(cont, 2, () => false);
      refreshers.push(ein.refresh, efu.refresh, eout.refresh);
      const prog = h('div', 'kprog', '<i></i>');
      const fire = h('div', 'kfire', '🔥');
      box.innerHTML = '<div class="lbl">🔥 Kiln <small>ore + fuel → ingots</small></div>';
      const row = h('div', 'krow');
      const colA = h('div', 'kcol'); colA.append(ein, fire, efu);
      row.append(colA, prog, eout);
      box.append(row, h('div', 'khelp', 'Top: Raw Rustvein, Gunmetal Scrap, Dune Sand, eggs, Grumpkin, Riverclay, logs.<br>Bottom: fuel (Soot Lump, logs, planks, sticks).'));
      ui.quickTarget = (s) => {
        const slot = SMELT[s.id] ? 'in' : FUEL[s.id] ? 'fuel' : null;
        if (!slot) return s.n;
        if (!k[slot]) { k[slot] = s; return 0; }
        if (k[slot].id === s.id) { const room = maxStack(s.id) - k[slot].n; const m = Math.min(room, s.n); k[slot].n += m; return s.n - m; }
        return s.n;
      };
      const col = h('div', 'pcol');
      col.append(box, invGrid());
      pbody.append(col);
      ui._kilnTick = () => { prog.firstChild.style.width = (k.prog || 0) * 100 + '%'; fire.style.opacity = k.burn > 0 ? 1 : 0.25; eout.refresh(); ein.refresh(); efu.refresh(); };
    } else if (kind === 'pause') {
      buildPause(data);
    } else if (kind === 'classes') {
      buildClasses();
    } else if (kind === 'death') {
      pbody.innerHTML = `<div class="death"><h2>You were caught!</h2><p>${data.by ? `by <b>${data.by}</b>` : ''}</p><p class="mute">${data.hard ? 'Hard mode: your items were dropped where you fell (a 💀 Lost Bag). Go get them back!' : 'Easy mode: you keep all your items.'}</p><button class="btn big" id="respawn">↻ Respawn on the One Block</button></div>`;
      $('.x', panel).hidden = true;
      $('#respawn').onclick = () => { ui.closePanel(); game.respawn(); };
    } else if (kind === 'gunsmith') {
      buildGunsmith(data?.tab || 'Pistols');
    } else if (kind === 'ammo') {
      buildAmmo();
    } else if (kind === 'defence') {
      buildDefence();
    } else if (kind === 'keypad') {
      buildKeypad(data);
    } else if (kind === 'trade') {
      buildTrade();
    } else if (kind === 'settings') {
      buildSettings();
    } else if (kind === 'play') {
      buildPlay();
    }
    refreshAll();
  };
  ui.closePanel = (silent) => {
    if (!ui.panelOpen) return;
    const k = ui.panelOpen;
    if (ui._returnGrid) { ui._returnGrid(); ui._returnGrid = null; }
    if (cursor) { game.inv.add(cursor.id, cursor.n, cursor.loaded !== undefined ? { loaded: cursor.loaded } : undefined); cursor = null; drawCursor(); }
    ui.panelOpen = null;
    ui._kilnTick = null;
    panel.hidden = true;
    $('.x', panel).hidden = false;
    game.inv.changed();
    if (!silent) game.onPanelClosed?.(k);
  };

  function buildPause(d) {
    const s = audio.settings;
    pbody.innerHTML = `<div class="pause">
      <h2>⏸ Paused</h2>
      <p class="mute">Night ${d.night} · ${d.diff} · ${d.blocks} blocks broken</p>
      <div class="gemprev">Leave now and get <b>💎 ${d.gems}</b><small>${d.gemLines}</small></div>
      <button class="btn big" id="resume">▶ Resume</button>
      <button class="btn big leave" id="leave">🏠 Leave to Hub (+💎 ${d.gems})</button>
      <p class="mute small">Your island is saved. Come back any time — pick ${d.diff} in the Hub to continue.<br>Press <kbd>Esc</kbd> again to leave.</p>
      ${settingsHTML(s)}
    </div>`;
    $('#resume').onclick = () => { ui.closePanel(); };
    $('#leave').onclick = () => { ui.closePanel(true); game.leaveRun(); };
    wireSettings();
  }
  function settingsHTML(s) {
    return `<div class="settings">
      <label>🔊 Volume <input type="range" id="sVol" min="0" max="1" step="0.05" value="${s.volume}"></label>
      <label>🎵 Music + ambience <input type="range" id="sMus" min="0" max="1" step="0.05" value="${s.music}"></label>
      <label>🖱️ Look speed <input type="range" id="sSens" min="0.0008" max="0.005" step="0.0002" value="${game.settings.sens}"></label>
      <label class="chk"><input type="checkbox" id="sMute" ${s.mute ? 'checked' : ''}> 🔇 Mute everything</label>
      <label class="chk"><input type="checkbox" id="sLow" ${game.settings.low ? 'checked' : ''}> 🐢 Low graphics (faster)</label>
    </div>`;
  }
  function wireSettings() {
    $('#sVol').oninput = (e) => audio.setVolume(+e.target.value);
    $('#sMus').oninput = (e) => audio.setMusic(+e.target.value);
    $('#sMute').onchange = (e) => audio.setMute(e.target.checked);
    $('#sSens').oninput = (e) => game.setSetting('sens', +e.target.value);
    $('#sLow').onchange = (e) => game.setSetting('low', e.target.checked);
  }
  function buildSettings() {
    pbody.innerHTML = `<div class="pause"><h2>⚙️ Settings</h2>${settingsHTML(audio.settings)}</div>`;
    wireSettings();
  }
  const have = (cost) => Object.entries(cost).every(([id, n]) => game.inv.count(id) >= n);
  const costHTML = (cost) => Object.entries(cost).map(([id, n]) => { const c = game.inv.count(id); return `<span class="cost ${c >= n ? 'ok' : 'no'}"><img src="${itemIcon(id)}" title="${ITEMS[id].name}">${c}/${n}</span>`; }).join('');
  const pay = (cost) => { for (const [id, n] of Object.entries(cost)) game.inv.remove(id, n); };
  function buildGunsmith(tab) {
    const cats = [...new Set(Object.values(GUNS).map((g) => g.cat))];
    pbody.innerHTML = `<div class="smith"><h2>🔫 Gun Smith Table</h2><div class="tabs">${cats.map((c) => `<button class="tab ${c === tab ? 'on' : ''}" data-c="${c}">${c}</button>`).join('')}</div><div class="guns"></div></div>`;
    pbody.querySelectorAll('.tab').forEach((b) => (b.onclick = () => { audio.play('click'); buildGunsmith(b.dataset.c); }));
    const box = $('.guns', pbody);
    const bar = (v, max) => `<span class="sb"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></span>`;
    for (const [id, G] of Object.entries(GUNS)) {
      if (G.cat !== tab) continue;
      const cost = GUNSMITH[id];
      const ok = have(cost);
      const e = h('div', 'gcard' + (ok ? ' can' : ''));
      e.innerHTML = `<img class="gi" src="${itemIcon(id)}"><b>${G.name}</b><div class="cal">${ITEMS[G.ammo].name} · ${G.modes.map((m) => m.toUpperCase()).join(' / ')}</div>
        <div class="stats"><label>Damage</label>${bar(G.dmg * G.pellets, 60)}<label>Fire rate</label>${bar(G.rpm, 900)}<label>Magazine</label>${bar(G.mag, 30)}<label>Range</label>${bar(G.range, 160)}</div>
        <div class="costs">${costHTML(cost)}</div><button class="btn">${ok ? '🔨 Craft' : 'Need more'}</button>`;
      $('button', e).onclick = () => {
        if (!have(cost)) { audio.play('dry'); return; }
        pay(cost);
        game.inv.add(id, 1);
        audio.play('levelUp');
        game.onCraft?.(id);
        buildGunsmith(tab);
      };
      box.appendChild(e);
    }
  }
  function buildAmmo() {
    pbody.innerHTML = `<div class="smith"><h2>🧰 Ammo Table</h2><p class="mute small">Every gun uses one calibre. Make ammo packs here.</p><div class="ammolist"></div></div>`;
    const box = $('.ammolist', pbody);
    for (const [id, r] of Object.entries(AMMO_RECIPES)) {
      const users = Object.values(GUNS).filter((g) => g.ammo === id).map((g) => g.name);
      const ok = have(r.cost);
      const e = h('div', 'arow' + (ok ? ' can' : ''));
      e.innerHTML = `<img src="${itemIcon(id)}"><div class="an"><b>${ITEMS[id].name} ×${r.n}</b><small>${users.length ? 'for ' + users.join(', ') : '3 random ammo packs inside'}</small><span class="have">You have ${game.inv.count(id)}</span></div><div class="costs">${costHTML(r.cost)}</div><button class="btn">Make</button><button class="btn small">×5</button>`;
      const make = (times) => {
        let made = 0;
        for (let i = 0; i < times && have(r.cost); i++) { pay(r.cost); game.inv.add(id, r.n); made++; }
        audio.play(made ? 'pop' : 'dry');
        buildAmmo();
      };
      e.querySelectorAll('button')[0].onclick = () => make(1);
      e.querySelectorAll('button')[1].onclick = () => make(5);
      box.appendChild(e);
    }
  }
  const DEF_INFO = {
    laserEmitter: 'Place two in a straight line (up to 10 apart): the red beam sounds an alarm when a monster crosses it.',
    laserHot: 'Like a Laser Emitter, but the orange beam BURNS monsters that cross it.',
    sentry: 'Shoots monsters only. Press E on it to fill its ammo box with 9mm, 5.56 or 7.62 rounds.',
    tesla: 'Zaps the nearest monster with lightning. No ammo needed.',
    mine: 'Looks just like Mossy Turf. Pops when a monster steps on it.',
    keypadDoor: 'You pick a 4-digit code. Monsters can\'t break it.',
    motionLight: 'Lights up at night when something moves near it. Light-hating monsters hate it.',
    radar: 'Shows how many monsters are near and beeps.',
    reinforcedCobble: 'Monsters can\'t break reinforced blocks. You can still mine them (stone pickaxe).',
    reinforcedPlanks: 'Monsters can\'t break reinforced blocks.',
    reinforcedBrick: 'Monsters can\'t break reinforced blocks.',
    reinforcedGlass: 'See-through and monsters can\'t break it.',
  };
  function buildDefence() {
    pbody.innerHTML = `<div class="smith"><h2>🛡️ Defence Bench</h2><p class="mute small">Defences only ever hit monsters — never you, animals or Villagers.</p><div class="ammolist"></div></div>`;
    const box = $('.ammolist', pbody);
    for (const [id, r] of Object.entries(DEFENCE_RECIPES)) {
      const ok = have(r.cost);
      const e = h('div', 'arow' + (ok ? ' can' : ''));
      e.innerHTML = `<img src="${itemIcon(id)}"><div class="an"><b>${ITEMS[id].name}${r.n > 1 ? ' ×' + r.n : ''}</b><small>${DEF_INFO[id] || ''}</small><span class="have">You have ${game.inv.count(id)}</span></div><div class="costs">${costHTML(r.cost)}</div><button class="btn">Make</button>`;
      $('button', e).onclick = () => {
        if (!have(r.cost)) { audio.play('dry'); return; }
        pay(r.cost);
        game.inv.add(id, r.n);
        audio.play('levelUp');
        buildDefence();
      };
      box.appendChild(e);
    }
  }
  function buildKeypad(d) {
    let code = '';
    const draw = () => {
      pbody.innerHTML = `<div class="keypad"><h2>🔢 Keypad Door</h2><p class="mute small">${d.mode === 'set' ? 'Choose a 4-digit code for your new door:' : 'Type the code to open the door:'}</p><div class="kpscreen">${(code + '____').slice(0, 4).split('').map((c) => (c === '_' ? '_' : d.mode === 'set' ? c : '•')).join(' ')}</div><div class="kpgrid">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, 'OK'].map((k) => `<button class="btn kp" data-k="${k}">${k}</button>`).join('')}</div></div>`;
      pbody.querySelectorAll('.kp').forEach((b) => (b.onclick = () => press(b.dataset.k)));
    };
    const press = (k) => {
      audio.play('click');
      if (k === 'C') code = '';
      else if (k === 'OK') { if (code.length === 4) { ui.closePanel(); d.done(code); } else audio.play('dry'); return; }
      else if (code.length < 4) code += k;
      draw();
    };
    ui._keypadKey = (e) => { if (/^Digit\d$/.test(e.code)) press(e.code.slice(5)); if (e.code === 'Enter') press('OK'); if (e.code === 'Backspace') press('C'); };
    draw();
  }
  addEventListener('keydown', (e) => { if (ui.panelOpen === 'keypad' && ui._keypadKey) ui._keypadKey(e); });
  function buildTrade() {
    pbody.innerHTML = `<div class="smith"><h2>🧑‍🌾 Villager</h2><p class="mute small">"Got any emeralds, friend? The nights are long out here." You have 💚 <b>${game.inv.count('emerald')}</b></p><div class="ammolist"></div></div>`;
    const box = $('.ammolist', pbody);
    for (const t of TRADES) {
      const ok = have(t.give);
      const [gid, gn] = t.get;
      const e = h('div', 'arow' + (ok ? ' can' : ''));
      e.innerHTML = `<div class="costs">${costHTML(t.give)}</div><span class="arrow">➜</span><img src="${itemIcon(gid)}"><div class="an"><b>${ITEMS[gid].name}${gn > 1 ? ' ×' + gn : ''}</b></div><button class="btn">Trade</button>`;
      $('button', e).onclick = () => {
        if (!have(t.give)) { audio.play('dry'); return; }
        pay(t.give);
        game.inv.add(gid, gn);
        audio.play('coin');
        buildTrade();
      };
      box.appendChild(e);
    }
  }
  function buildClasses() {
    const meta = game.meta;
    pbody.innerHTML = `<h2>🧢 Classes</h2><p class="mute">Spend 💎 gems to unlock a class. Pick one before you play. You have <b>💎 ${meta.gems}</b>.</p><div class="classes"></div>`;
    const box = $('.classes', pbody);
    for (const c of CLASSES) {
      const owned = meta.owned.includes(c.id);
      const sel = meta.cls === c.id;
      const e = h('div', 'cls' + (sel ? ' sel' : '') + (owned ? ' owned' : ''));
      e.style.setProperty('--cc', c.color);
      e.innerHTML = `<div class="ci">${c.icon}</div><b>${c.name}</b><p>${c.perk}</p><button class="btn">${sel ? '✔ Selected' : owned ? 'Select' : `Buy 💎 ${c.cost}`}</button>`;
      $('button', e).onclick = () => {
        if (sel) return;
        if (!owned) {
          if (meta.gems < c.cost) { audio.play('dry'); ui.toast(`Need 💎 ${c.cost - meta.gems} more gems`); return; }
          meta.gems -= c.cost; meta.owned.push(c.id); audio.play('levelUp');
        } else audio.play('ui');
        meta.cls = c.id;
        game.saveMeta();
        buildClasses();
      };
      box.appendChild(e);
    }
  }
  function buildPlay() {
    const info = game.runInfo();
    pbody.innerHTML = `<h2>▶ Choose your difficulty</h2><div class="diffs"></div><p class="mute small">Each difficulty has its own saved island. Class: <b>${CLASSES.find((c) => c.id === game.meta.cls).icon} ${CLASSES.find((c) => c.id === game.meta.cls).name}</b></p>`;
    const box = $('.diffs', pbody);
    for (const d of ['easy', 'hard']) {
      const D = DIFFICULTY[d];
      const r = info[d];
      const e = h('div', 'diff ' + d);
      e.innerHTML = `<b>${d === 'easy' ? '🟢' : '🔴'} ${D.name}</b><p>${d === 'easy' ? 'Weaker monsters. Keep your items when you die.' : 'Tough monsters. Drop your items when you die. 2× gems!'}</p>${r ? `<p class="cont">Saved: Night ${r.night} · ${r.blocks} blocks</p>` : '<p class="cont">New island</p>'}<button class="btn big">${r ? 'Continue' : 'Start'}</button>${r ? '<button class="btn small new">New island</button>' : ''}`;
      $('button', e).onclick = () => { ui.closePanel(true); game.startRun(d); };
      const nb = $('.new', e);
      if (nb) nb.onclick = () => {
        if (nb.dataset.sure) { game.deleteRun(d); buildPlay(); return; }
        nb.dataset.sure = '1'; nb.textContent = 'Sure? Tap again to delete';
      };
      box.appendChild(e);
    }
  }

  $('#btnPlay').onclick = () => { audio.init(); audio.play('ui'); ui.openPanel('play'); };
  $('#btnClasses').onclick = () => { audio.init(); audio.play('ui'); ui.openPanel('classes'); };
  $('#btnSettings').onclick = () => { audio.init(); ui.openPanel('settings'); };
  return ui;
}
