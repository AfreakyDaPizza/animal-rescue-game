// 🖥️ All the HTML screens: HUD, hotbar, inventory + crafting, chest, kiln, pause, death, hub menu, class shop.
import { ITEMS, SMELT, FUEL, RECIPES, GUNSMITH, AMMO_RECIPES, TRADES, PROFESSIONS } from './data/items.js';
import { GUNS, CLASSES, DIFFICULTY, DEFENCE_RECIPES, HIRE, ATTACHMENTS, ATTACH_RECIPES } from './data/balance.js';
import { itemIcon } from './textures.js';
import { BLOCKS as BLOCK_DEFS } from './data/blocks.js';
import { matchRecipe, recipeNeeds, recipeFits, maxStack, HOTBAR, SLOTS, ARMOUR_SLOTS, ARMOUR_SLOT, armourReduction } from './inventory.js';
import { audio } from './audio.js';
import { CREATIVE_TABS, creativeCat, fullStack } from './creativeCats.js';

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

const KEY_LABELS = { ability: 'Class ability (👻 Phantom dash · 🔦 Watchman beam)', orders: 'Helper orders', inspect: 'Inspect gun', forward: 'Forward', back: 'Back', left: 'Left', right: 'Right', jump: 'Jump', crouch: 'Crouch', sprint: 'Sprint', inventory: 'Bag / use', reload: 'Reload', fireMode: 'Fire mode', eat: 'Wear / use', swap: 'Swap hands', admin: 'Admin panel (if unlocked)', camera: 'Camera', help: 'Help', lookLeft: 'Look left', lookRight: 'Look right', lookUp: 'Look up', lookDown: 'Look down' };
const DEFAULT_KEYS = { ability: 'KeyT', orders: 'KeyX', inspect: 'KeyZ', forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', crouch: 'ShiftLeft', sprint: 'ControlLeft', inventory: 'KeyE', reload: 'KeyR', fireMode: 'KeyB', eat: 'KeyG', swap: 'KeyF', admin: 'ControlRight', camera: 'KeyV', help: 'KeyH', lookLeft: 'ArrowLeft', lookRight: 'ArrowRight', lookUp: 'ArrowUp', lookDown: 'ArrowDown' };
const keyName = (c) => (c || '?').replace(/^Key/, '').replace(/^Digit/, '').replace('Left', ' L').replace('Right', ' R').replace('Control', 'Ctrl').replace('Space', 'Space');

// 🌈 rarity colours for item names
export function rarityOf(id) {
  const it = ITEMS[id];
  if (!it) return '#ffffff';
  const gold = ['lmg', 'dmr', 'sniper', 'abyssShard', 'glimmerShard', 'abyssCore'], purple = ['smg', 'rifle', 'burstRifle', 'revolver'];
  if (gold.includes(id)) return '#ffd54a';
  if (purple.includes(id) || it.armour === 'riot' || it.tier === 'gunmetal') return '#c58bff';
  if (it.gun || it.armour === 'plate' || it.tier === 'iron' || (it.block && (BLOCK_DEFS[it.block]?.defence || BLOCK_DEFS[it.block]?.rare))) return '#6fb6ff';
  if (it.armour || it.tier === 'stone' || it.ammo || it.food || it.heal) return '#7dff9e';
  return '#ffffff';
}
export function itemLine(stack, inv) {
  const it = ITEMS[stack.id];
  if (!it) return stack.id;
  if (it.gun) { const G = GUNS[it.gun]; return `${it.name} · ${ITEMS[G.ammo].name.replace(" Rounds", "").replace(" Shells", "")} · ${stack.loaded ?? G.mag}/${inv ? inv.count(G.ammo) : '?'}`; }
  return it.name + (stack.n > 1 ? ` ×${stack.n}` : '');
}
function itemStats(stack) {
  const it = ITEMS[stack.id];
  if (!it) return '';
  const L = [];
  if (it.gun) { const G = GUNS[it.gun]; L.push(`Damage ${G.dmg}${G.pellets > 1 ? ' ×' + G.pellets : ''}`, `Fire rate ${G.rpm}/min`, `Magazine ${G.mag}`, `Ammo: ${ITEMS[G.ammo].name}`, `Modes: ${G.modes.join(' / ')}`); }
  if (it.tool) L.push(`${it.tool === 'sword' ? 'Blade' : it.tool} · ${it.tier}`);
  if (it.armour) L.push(`Armour (${it.slot}) · ${it.armour}`);
  if (it.food) L.push(`Food +${it.food}`);
  if (it.heal) L.push(`Heals ${it.heal}`);
  if (it.ammo) L.push('Ammo');
  if (it.block) { const b = BLOCK_DEFS[it.block]; if (b?.tier) L.push(`Needs a ${['', 'Wood', 'Stone', 'Iron', 'Gunmetal'][b.tier]} pickaxe`); if (b?.reinforced) L.push('Monsters can\'t break it'); }
  return L.join('<br>');
}

export function createUI(game) {
  const root = h('div', '', '');
  root.id = 'ui';
  root.innerHTML = `
    <div id="hud" hidden>
      <div id="crosshair"><i></i><i></i><i></i><i></i><b></b></div>
      <div id="topbar"><div id="phase" class="pill"></div><div id="obphase" class="pill"></div></div>
      <div id="banner" hidden></div>
      <div id="hint" hidden></div>
      <div id="toasts"></div>
      <div id="vitals"><canvas id="hearts"></canvas><canvas id="hunger"></canvas></div>
      <div id="hotbar"></div>
      <div id="ammo" hidden></div>
      <div id="bossbar" hidden><b></b><div><i></i></div></div>
      <div id="radarhud" class="pill" hidden></div><div id="sprintpill" class="pill" hidden></div><div id="itemname"></div><div id="subtitle"></div><div id="noise" hidden><span>👂</span><div><i></i></div><small>The Listener hears you</small></div><div id="glitchfx" hidden></div><div id="dmg" hidden></div><div id="staticfx" hidden></div>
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
        <button id="btnJournal">📓 Journal</button>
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
    setArmour() {}, // (old armour pill — armour now lives in the bag screen's 4 slots)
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
    // 🎬 v43: an old-film look. grain = faint scratches + sepia while a cartoon monster is near; dip = a soft darkening
    // that rises and falls over ~0.36 s (one at most every 3 s — never a strobe)
    filmFx(dip, grain) {
      let d = document.getElementById('filmfx');
      if (!d) { d = document.createElement('div'); d.id = 'filmfx'; d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:repeating-linear-gradient(90deg,rgba(255,240,210,.05) 0 1px,transparent 1px 37px,rgba(0,0,0,.06) 37px 38px,transparent 38px 91px),radial-gradient(ellipse at center,rgba(120,90,40,.10) 40%,rgba(30,20,10,.55))'; const k = document.createElement('div'); k.style.cssText = 'position:absolute;inset:0;background:#0c0804;opacity:0'; d.appendChild(k); document.body.appendChild(d); }
      const g = Math.round(Math.min(1, grain) * 0.7 * 20) / 20, k = Math.round(Math.min(0.8, dip) * 50) / 50, o = Math.max(g, k > 0 ? 0.6 : 0);
      if (ui._filmO !== o) { ui._filmO = o; d.style.opacity = o; }
      if (ui._filmK !== k) { ui._filmK = k; d.firstChild.style.opacity = o > 0 ? k / o : 0; }
    },
    staticFx(v) { const d = $('#staticfx'); const o = Math.round(v * 0.35 * 20) / 20; if (ui._stO === o) return; ui._stO = o; d.hidden = o <= 0; d.style.opacity = o; },
    reticle(kind) {
      if (ui._rt === kind) return; ui._rt = kind;
      let el = document.getElementById('reticle');
      if (!el) { el = document.createElement('div'); el.id = 'reticle'; document.body.appendChild(el); }
      const R = {
        redDot: '<svg viewBox="-50 -50 100 100"><circle r="2.2" fill="#ff2a2a"/><circle r="5" fill="none" stroke="rgba(255,40,40,.35)" stroke-width="2"/></svg>',
        holo: '<svg viewBox="-50 -50 100 100"><circle r="16" fill="none" stroke="#ff3a3a" stroke-width="1.4"/><circle r="1.8" fill="#ff3a3a"/><path d="M0-16v-5M0 16v5M-16 0h-5M16 0h5" stroke="#ff3a3a" stroke-width="1.4"/></svg>',
        acog: '<svg viewBox="-50 -50 100 100"><path d="M-7 6L0-2 7 6" fill="none" stroke="#ffb020" stroke-width="2"/><path d="M0 10v26M-5 16h10M-4 22h8M-3 28h6" stroke="#111" stroke-width="1"/></svg>',
        angledSight: '<svg viewBox="-50 -50 100 100"><circle r="2" fill="#3aff6a"/></svg>',
        thermal: '<svg viewBox="-50 -50 100 100"><path d="M-30 0h24M6 0h24M0-30v24M0 6v24" stroke="#fff" stroke-width="1"/><rect x="-1.5" y="-1.5" width="3" height="3" fill="#fff"/></svg>',
        scope: '<svg viewBox="-50 -50 100 100"><path d="M-50 0h46M4 0h46M0-50v46M0 4v46" stroke="#000" stroke-width="0.6"/><path d="M-50 0h20M30 0h20M0 30v20" stroke="#000" stroke-width="1.6"/>' + [-20, -15, -10, -5, 5, 10, 15, 20].map((v) => `<circle cx="${v}" r="0.7"/><circle cy="${v}" r="0.7"/>`).join('') + '</svg>',
      };
      R.scope4x = R.scope; R.scope6x = R.scope;
      el.innerHTML = kind ? (R[kind] || R.redDot) : '';
      el.className = kind === 'scope' || kind === 'scope4x' || kind === 'scope6x' ? 'big' : kind === 'acog' || kind === 'thermal' ? 'ring ' + kind : ''; // v19: enclosed scopes get a round eyepiece view
      el.hidden = !kind;
    },
    scope(v) { if (ui._sc === v) return; ui._sc = v; $('#scope').hidden = !v; $('#crosshair').style.opacity = v ? 0 : 1; },
    crosshairSpread(px) { $('#crosshair').style.setProperty('--gap', px + 'px'); },
    bossbar(name, frac) { const b = $('#bossbar'); if (!name) { b.hidden = true; return; } b.hidden = false; b.querySelector('b').textContent = name; b.querySelector('i').style.width = Math.max(0, frac * 100) + '%'; },
    setHelp() {
      const K = game.settings.keys || {};
      const k = (c) => `<kbd>${keyName(c)}</kbd>`;
      $('#helpbox').innerHTML = `<b>Controls</b> <small>(change them in ⏸ → Settings)</small><br>${k(K.forward)}${k(K.left)}${k(K.back)}${k(K.right)} move · ${k(K.jump)} jump · <kbd>←↑↓→</kbd> look<br>${k(K.crouch)} / <kbd>C</kbd> crouch (no falling off edges) · ${k(K.sprint)} or double-tap ${k(K.forward)} sprint<br><kbd>Click</kbd> break / shoot / hit · <kbd>Right</kbd> place / use / aim · 🟫 shovel + <kbd>Right</kbd> on grass = path<br>${k(K.inventory)} bag + crafting · ${k(K.reload)} reload · ${k(K.fireMode)} fire mode · ${k(K.camera)} camera<br><kbd>1-9</kbd> / wheel hotbar · <kbd>E</kbd> eat (holding food) · ${k(K.eat)} wear · ${k(K.swap || 'KeyF')} swap hands · hold <kbd>Right</kbd> raise shield · <kbd>Q</kbd> drop (Ctrl+Q all) · <kbd>Tab</kbd>/<kbd>I</kbd> bag · ${k(K.help)} hide help · <kbd>Esc</kbd> pause / leave`;
    },
    sprint(on, crouch) {
      const e = $('#sprintpill');
      const k = on ? 's' : crouch ? 'c' : '';
      if (ui._sp === k) return;
      ui._sp = k;
      e.hidden = !k;
      e.textContent = on ? '🏃 Sprinting' : '🧎 Crouching';
    },
    // 🏷️ item name above the hotbar for 2 s (block-game style), in rarity colour
    // 💬 subtitle-style hint (e.g. "You hear knocking…")
    // 🕳️ status effects (The Dark): small icons above your hearts
    setEffects(list) {
      let el = document.getElementById('effects');
      if (!el) { el = document.createElement('div'); el.id = 'effects'; document.body.appendChild(el); }
      const ICON = { weakness: '💔 Weakness', slowness: '🐌 Slowness', starvation: '🍖 Starvation', fireRes: '🔥 Fire Tonic' };
      const html = list.map(([k, s]) => `<span class="fx-pill">${ICON[k] || k} ${s}s</span>`).join('');
      if (el._h !== html) { el._h = html; el.innerHTML = html; }
    },
    portalSwirl(v) { // 🌀 standing in a Cinderdeep portal (a slow swirl, no flashing)
      let el = document.getElementById('portalfx');
      if (!el) { el = document.createElement('div'); el.id = 'portalfx'; document.body.appendChild(el); }
      el.style.opacity = (v * 0.85).toFixed(2);
    },
    darkness(v) {
      let el = document.getElementById('darkvig');
      if (!el) { el = document.createElement('div'); el.id = 'darkvig'; document.body.appendChild(el); }
      el.style.opacity = v.toFixed(2);
    },
    jumpScare(full, kind = 'default') {
      let el = document.getElementById('scare');
      if (!el) { el = document.createElement('div'); el.id = 'scare'; document.body.appendChild(el); }
      if (el.dataset.kind !== kind) {
        el.dataset.kind = kind;
        const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
        g.fillStyle = '#050407'; g.fillRect(0, 0, 32, 32);
        if (kind === 'windowWatcher') { // 🪟 v49C its long cracked face right up close, long fingers curling round the edges of your screen
          g.fillStyle = '#cfc9bf'; g.fillRect(9, 2, 14, 29); g.fillStyle = '#b9b2a6'; g.fillRect(9, 26, 14, 5);
          g.fillStyle = '#050407'; g.fillRect(10, 8, 5, 7); g.fillRect(17, 8, 5, 7); g.fillRect(13, 22, 6, 6); /* huge dark eyes, an open mouth */
          g.fillStyle = '#ffffff'; g.fillRect(12, 11, 1, 1); g.fillRect(19, 11, 1, 1);
          g.fillStyle = '#8a837a'; g.fillRect(11, 3, 1, 4); g.fillRect(20, 16, 1, 5); g.fillRect(15, 16, 1, 3); /* cracks */
          g.fillStyle = '#d8d2c8'; for (const [x, y0] of [[1, 4], [3, 2], [5, 3], [26, 3], [28, 2], [30, 4]]) { g.fillRect(x, y0, 1, 11); g.fillRect(x + (x < 16 ? 1 : -1), y0 + 11, 1, 3); } /* fingers */
          g.fillStyle = '#9a948a'; for (const x of [1, 3, 5, 26, 28, 30]) { g.fillRect(x, 8, 1, 1); g.fillRect(x, 12, 1, 1); } /* knuckles */
        } else {
          g.fillStyle = '#d8d0c8'; g.fillRect(6, 6, 20, 22); // a pale blocky face
          g.fillStyle = '#050407'; g.fillRect(9, 11, 5, 6); g.fillRect(18, 11, 5, 6); g.fillRect(11, 21, 10, 5);
          g.fillStyle = '#ffffff'; g.fillRect(11, 13, 1, 1); g.fillRect(20, 13, 1, 1);
        }
        el.style.backgroundImage = `url(${c.toDataURL()})`;
      }
      el.classList.remove('on', 'soft'); void el.offsetWidth;
      el.classList.add(full ? 'on' : 'soft');
      audio.play(full ? 'scream' : 'heartbeat', { vol: full ? 1 : 0.6 });
    },
    subtitle(text) {
      const e = $('#subtitle');
      e.textContent = text;
      e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
    },
    showItemName(stack) {
      const e = $('#itemname');
      if (!stack) { e.classList.remove('on'); return; }
      e.textContent = itemLine(stack, game.inv) + (ITEMS[stack.id]?.food ? '  ·  E: Eat' : '');
      e.style.color = rarityOf(stack.id);
      e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
      clearTimeout(ui._inT); ui._inT = setTimeout(() => e.classList.remove('on'), 2000);
    },
    toggleHelp() { $('#helpbox').classList.toggle('hide'); },
    fade(on) { $('#fade').classList.toggle('on', on); },
  };
  ui.setHelp();
  try { if (localStorage.getItem('one-block-helphidden') === '1') $('#helpbox').classList.add('hide'); } catch {}

  // 🔢 stack counts drawn with our own crisp 5×7 pixel digits + a dark outline (kid: "IT SAYS 81 BUT IRL ITS 21")
  const GLYPHS = {
    0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], 3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  };
  const digitCache = new Map();
  function digitsURL(str, sc) {
    const key = str + '@' + sc;
    if (digitCache.has(key)) return digitCache.get(key);
    const chars = String(str).split('').filter((c) => GLYPHS[c]);
    const W = chars.length * 6 + 1, H = 9;
    const c = document.createElement('canvas'); c.width = W * sc; c.height = H * sc;
    const g = c.getContext('2d');
    const on = [];
    chars.forEach((ch, i) => GLYPHS[ch].forEach((row, y) => [...row].forEach((b, x) => { if (b === '1') on.push([1 + i * 6 + x, 1 + y]); })));
    g.fillStyle = '#1a1a1a';
    for (const [x, y] of on) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) g.fillRect((x + dx) * sc, (y + dy) * sc, sc, sc);
    g.fillStyle = '#ffffff';
    for (const [x, y] of on) g.fillRect(x * sc, y * sc, sc, sc);
    const url = c.toDataURL();
    digitCache.set(key, url);
    return url;
  }
  // v13 (kid: "THE BIG PIXELATED NUMBERS ARE TOO BIG"): about 60% of before — 1× pixels in normal slots, 2× only in big ones
  function countScale(el) { const slot = parseInt(el.closest?.('#panel') ? getComputedStyle(document.getElementById('panel')).getPropertyValue('--slot') : '') || 44; return slot >= 60 ? 2 : 1; }
  function setCount(n, el, v) { n.innerHTML = v === '' || v === undefined || v === null ? '' : `<img class="digits" src="${digitsURL(v, countScale(el))}" alt="${v}">`; }
  ui._digitsURL = digitsURL;
  function fillSlot(el, s) {
    const img = el.querySelector('img'), n = el.querySelector('.n'), bar = el.querySelector('.bar');
    el.classList.toggle('full', !!s);
    if (!s) { delete el.dataset.item; el._stack = null; img.removeAttribute('src'); img.style.visibility = 'hidden'; n.innerHTML = ''; if (bar) bar.style.display = 'none'; el.title = el.dataset.hint || ''; return; }
    img.src = itemIcon(s.id);
    img.style.visibility = 'visible';
    const it = ITEMS[s.id];
    setCount(n, el, it?.gun ? s.loaded : s.n > 1 ? s.n : '');
    el.title = '';
    el.dataset.item = s.id;
    el._stack = s;
    if (bar) {
      if (it?.gun) { bar.style.display = 'block'; bar.firstChild.style.width = (s.loaded / GUNS[it.gun].mag) * 100 + '%'; }
      else if (it?.maxDur) { bar.style.display = 'block'; const f = (s.dur ?? it.maxDur) / it.maxDur; bar.firstChild.style.width = f * 100 + '%'; bar.firstChild.style.background = f > 0.5 ? '#6fdc6f' : f > 0.2 ? '#ffd54a' : '#ff5a5a'; } // 🔩 durability
      else bar.style.display = 'none';
    }
  }

  // ---------- panels ----------
  const panel = $('#panel'), pbody = $('.pbody', panel);
  $('.x', panel).addEventListener('click', () => ui.closePanel());
  panel.addEventListener('mousedown', (e) => { if (e.target === panel) ui.closePanel(); });
  let cursor = null; // stack held by the mouse
  ui.getCursor = () => cursor; // 🥽 v23: the VR panels draw it at the controller ray
  const cursorEl = $('#cursorstack');
  addEventListener('mousemove', (e) => { cursorEl.style.left = e.clientX + 'px'; cursorEl.style.top = e.clientY + 'px'; if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true; });
  addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) { cursorEl.style.left = t.clientX + 'px'; cursorEl.style.top = t.clientY + 'px'; } }, { passive: true });
  function drawCursor() {
    if (!cursor) { cursorEl.innerHTML = ''; return; }
    cursorEl.innerHTML = `<img src="${itemIcon(cursor.id)}"><span>${cursor.n > 1 ? `<img class="digits" src="${digitsURL(cursor.n, 1)}" alt="${cursor.n}">` : ''}</span>`;
  }
  // 🖱️ drag and drop: press on a slot (picks the stack up), let go over another slot (drops it there)
  let drag = null;
  addEventListener('mouseup', (e) => {
    const d = drag;
    drag = null;
    if (!d || !d.moved || !cursor || e.button !== 0) return;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    if (!under?.closest?.('.pbody') && game.mode === 'run' && game.dropStack) { game.dropStack(cursor); cursor = null; drawCursor(); refreshAll(); audio.play('click'); return; } // 🫳 dragged outside: drop it
    const el = under?.closest?.('.slot');
    if (el && el !== d.el && el._click) el._click(false, false);
  });

  // Generic slot. container: { get(i), set(i, stack), quick?(i), max?: number (stack size inside), accept?(id) }
  let hoverSlot = null;
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyQ' || !ui.panelOpen || !hoverSlot || game.mode !== 'run' || e.target?.tagName === 'INPUT') return;
    const { container, i } = hoverSlot, cur = container.get(i);
    if (!cur || !hoverSlot.el.isConnected || !hoverSlot.el.matches(':hover')) return;
    e.preventDefault(); e.stopPropagation();
    if (game.dropStack?.(cur) === false) return;
    container.set(i, null);
    refreshAll();
  }, true);
  function slotEl(container, i, accept = () => true, onTake, cls = '') {
    const el = h('div', 'slot' + (cls ? ' ' + cls : ''));
    el.innerHTML = '<img alt=""><span class="n"></span><span class="bar"><i></i></span>';
    // 🫳 v17: hover a slot + press Q (or Ctrl+Q) → the whole stack drops on the ground (output slots excluded)
    if (!onTake) { el.addEventListener('mouseenter', () => { hoverSlot = { container, i, el }; }); el.addEventListener('mouseleave', () => { if (hoverSlot?.container === container && hoverSlot.i === i) hoverSlot = null; }); }
    const can = (id) => accept(id) && (!container.accept || container.accept(id));
    const max = (id) => (container.max ? Math.max(container.max, maxStack(id)) : maxStack(id));
    const click = (right, shift) => {
      const cur = container.get(i);
      if (shift && cur && container.quick) { container.quick(i); audio.play('click'); refreshAll(); return; }
      if (onTake) { onTake(right); refreshAll(); return; }
      if (!cursor) {
        if (!cur) return;
        if (right && cur.n > 1) { const k = Math.ceil(cur.n / 2); cursor = { ...cur, n: k }; cur.n -= k; container.set(i, cur); }
        else { cursor = cur; container.set(i, null); }
      } else {
        if (!can(cursor.id)) { audio.play('dry'); return; }
        const m = max(cursor.id);
        if (!cur) {
          if (right) { container.set(i, { ...cursor, n: 1 }); cursor.n--; if (cursor.n <= 0) cursor = null; }
          else if (cursor.n > m) { container.set(i, { ...cursor, n: m }); cursor.n -= m; }
          else { container.set(i, cursor); cursor = null; }
        } else if (cur.id === cursor.id && m > 1 && cur.loaded === undefined) {
          const room = m - cur.n;
          const k = Math.min(room, right ? 1 : cursor.n);
          cur.n += k; cursor.n -= k; container.set(i, cur);
          if (cursor.n <= 0) cursor = null;
        } else if (cursor.n <= m) { container.set(i, cursor); cursor = cur; }
      }
      audio.play('click');
      refreshAll();
    };
    el._click = click;
    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const hadCursor = !!cursor;
      click(e.button === 2, e.shiftKey);
      if (e.button === 0 && !hadCursor && cursor) drag = { el, x: e.clientX, y: e.clientY, moved: false };
    });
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
      // armour in the bag: shift-click puts it on
      const slot = ARMOUR_SLOT(s.id);
      if (slot && ui.panelOpen === 'inventory') { const old = game.inv.armor[slot]; game.inv.armor[slot] = { id: s.id, n: 1 }; game.inv.slots[i] = old; updatePreview(); return; }
      // hotbar <-> bag
      const range = i < HOTBAR ? [HOTBAR, SLOTS] : [0, HOTBAR];
      for (let j = range[0]; j < range[1]; j++) {
        const t = game.inv.slots[j];
        if (t && t.id === s.id && t.loaded === undefined && t.n < maxStack(s.id)) { const k = Math.min(maxStack(s.id) - t.n, s.n); t.n += k; s.n -= k; if (s.n <= 0) { game.inv.slots[i] = null; return; } }
      }
      for (let j = range[0]; j < range[1]; j++) if (!game.inv.slots[j]) { game.inv.slots[j] = s; game.inv.slots[i] = null; return; }
    },
  };
  // the bag (27) + hotbar (9) in the classic layout
  function invGrid(title = 'Inventory') {
    const wrap = h('div', 'invgrid');
    const main = h('div', 'grid9');
    for (let i = HOTBAR; i < SLOTS; i++) { const e = slotEl(invContainer, i); main.appendChild(e); refreshers.push(e.refresh); }
    const hot = h('div', 'grid9 hot');
    for (let i = 0; i < HOTBAR; i++) { const e = slotEl(invContainer, i); hot.appendChild(e); refreshers.push(e.refresh); }
    wrap.append(h('div', 'lbl', title), main, hot);
    return wrap;
  }

  // crafting grid (2 = in your bag, 3 = Workbench)
  function craftArea(w, title) {
    const grid = Array(w * w).fill(null);
    const box = h('div', 'craft');
    const g = h('div', 'cgrid c' + w);
    const cont = { get: (i) => grid[i], set: (i, s) => { grid[i] = s; } };
    for (let i = 0; i < w * w; i++) { const e = slotEl(cont, i); g.appendChild(e); refreshers.push(e.refresh); }
    const outCont = { get: () => { const r = matchRecipe(grid.map((s) => s?.id || null), w); return r ? { id: r.out, n: r.n } : null; }, set: () => {} };
    const takeOut = (all) => {
      const r = matchRecipe(grid.map((s) => s?.id || null), w);
      if (!r) return false;
      if (all) { // shift-click: craft as many as fit straight into the bag
        let made = 0;
        while (made < 64 && matchRecipe(grid.map((s) => s?.id || null), w) === r) {
          for (let i = 0; i < grid.length; i++) if (grid[i]) { grid[i].n--; if (grid[i].n <= 0) grid[i] = null; }
          game.give(r.out, r.n);
          made++;
        }
        if (made) { audio.play('pop'); game.onCraft?.(r.out); }
        return true;
      }
      if (cursor && (cursor.id !== r.out || cursor.n + r.n > maxStack(r.out))) return false;
      for (let i = 0; i < grid.length; i++) if (grid[i]) { grid[i].n--; if (grid[i].n <= 0) grid[i] = null; }
      if (cursor) cursor.n += r.n; else cursor = { ...(ITEMS[r.out].gun ? { loaded: GUNS[r.out].mag } : {}), id: r.out, n: r.n };
      audio.play('pop');
      game.onCraft?.(r.out);
      return true;
    };
    outCont.quick = () => takeOut(true);
    const outEl = slotEl(outCont, 0, () => false, () => takeOut(false), 'out');
    refreshers.push(outEl.refresh);
    // ⚒️ v29 (kid: "YOU CAN SEE A CRAFT ALL UNDER THE CRAFTING TABLE"): a button under the result = craft as many as you can.
    // When a slot in the grid runs out it is topped up from your bag with the same item, so after picking a recipe in the
    // 📖 book (which lays out 1 of each) this still makes the most you can.
    const allNeed = () => { const need = {}; for (const s of grid) if (s) need[s.id] = (need[s.id] || 0) + 1; return need; };
    const craftAllCount = () => {
      if (!matchRecipe(grid.map((s) => s?.id || null), w)) return 0;
      let n = 64;
      for (const [id, k] of Object.entries(allNeed())) n = Math.min(n, Math.floor((game.inv.count(id) + grid.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0)) / k));
      return n;
    };
    const craftAll = () => {
      const r = matchRecipe(grid.map((s) => s?.id || null), w);
      if (!r) { audio.play('dry'); return; }
      const pat = grid.map((s) => s?.id || null);
      let made = 0;
      while (made < 64) {
        let ok = true;
        for (let i = 0; i < grid.length; i++) if (pat[i] && !grid[i]) { if (game.inv.count(pat[i]) < 1) { ok = false; break; } game.inv.remove(pat[i], 1); grid[i] = { id: pat[i], n: 1 }; }
        if (!ok || matchRecipe(grid.map((s) => s?.id || null), w) !== r) break;
        for (let i = 0; i < grid.length; i++) if (grid[i]) { grid[i].n--; if (grid[i].n <= 0) grid[i] = null; }
        game.give(r.out, r.n);
        made++;
      }
      if (made) { audio.play('pop'); game.onCraft?.(r.out); ui.toast?.(`⚒️ Crafted ${ITEMS[r.out].name} ×${made * r.n}`, '#9fe07a'); }
      refreshAll();
    };
    const allBtn = h('button', 'mcbtn craftall', '⚒️ Craft all');
    allBtn.title = 'Craft as many as you can (same as Shift + click on the result)';
    allBtn.onclick = craftAll;
    refreshers.push(() => { const n = craftAllCount(); allBtn.disabled = !n; allBtn.innerHTML = n ? `⚒️ Craft all <small>×${n * (matchRecipe(grid.map((s) => s?.id || null), w)?.n || 1)}</small>` : '⚒️ Craft all'; });
    const outCol = h('div', 'outcol');
    outCol.append(outEl, allBtn);
    box.append(h('div', 'lbl', title || (w === 3 ? 'Crafting' : 'Crafting')), h('div', 'crow'));
    box.lastChild.append(g, h('div', 'arrow', ''), outCol);
    ui._craftGrid = grid; ui._craftW = w; // the Recipe Book lays recipes out in here
    ui._returnGrid = () => { for (let i = 0; i < grid.length; i++) if (grid[i]) { game.give(grid[i].id, grid[i].n, grid[i].loaded !== undefined ? { loaded: grid[i].loaded } : undefined); grid[i] = null; } };
    return box;
  }

  // 🧍 player preview + 4 armour slots + off-hand
  const ARMOUR_HINT = { head: 'Helmet', chest: 'Chestplate / Vest', legs: 'Leggings', feet: 'Boots' };
  let previewImg = null;
  function updatePreview() {
    clearTimeout(ui._pvT);
    ui._pvT = setTimeout(() => {
      if (!previewImg) return;
      const url = game.renderPlayerPreview?.();
      if (url) { previewImg.src = url; previewImg.hidden = false; previewImg.nextSibling.hidden = true; }
      else { previewImg.hidden = true; previewImg.nextSibling.hidden = false; }
    }, 30);
  }
  function armourArea() {
    const wrap = h('div', 'invtop');
    const pv = h('div', 'preview');
    previewImg = h('img');
    previewImg.alt = 'You';
    pv.append(previewImg, h('div', 'pvph', '<i></i><b>YOU</b>'));
    const col = h('div', 'armcol');
    for (const slot of ARMOUR_SLOTS) {
      const cont = {
        get: () => game.inv.armor[slot],
        set: (_, s) => { game.inv.armor[slot] = s ? { ...s, n: 1 } : null; updatePreview(); },
        quick: () => { const s = game.inv.armor[slot]; if (s && game.inv.add(s.id, 1) <= 0) { game.inv.armor[slot] = null; updatePreview(); } },
        max: 1,
      };
      const e = slotEl(cont, 0, (id) => ARMOUR_SLOT(id) === slot, null, 'arm a-' + slot);
      e.dataset.hint = ARMOUR_HINT[slot];
      col.appendChild(e);
      refreshers.push(e.refresh);
    }
    const offCont = {
      get: () => game.inv.offhand,
      set: (_, s) => { game.inv.offhand = s; updatePreview(); },
      quick: () => { const s = game.inv.offhand; if (s) { const left = game.inv.add(s.id, s.n, s.loaded !== undefined ? { loaded: s.loaded } : undefined); game.inv.offhand = left > 0 ? { ...s, n: left } : null; updatePreview(); } },
    };
    const off = slotEl(offCont, 0, () => true, null, 'arm a-off');
    off.dataset.hint = 'Off-hand';
    refreshers.push(off.refresh);
    const offWrap = h('div', 'offwrap');
    offWrap.append(off);
    const prot = h('div', 'prot');
    refreshers.push(() => { prot.textContent = `🛡 ${Math.round(armourReduction(game.inv) * 100)}%`; prot.title = 'Less damage from monsters'; });
    pv.appendChild(prot);
    wrap.append(col, pv, offWrap);
    updatePreview();
    return wrap;
  }

  // 📖 v18 Recipe Book: category tabs + an icon grid. Click = lay the ingredients out in the crafting grid (then take the result);
  // Shift+click = craft as many as you can straight into your bag. Greyed = missing something (hover to see what).
  const RB_TABS = [['wood', '🪵', 'Wood & Stone'], ['ores', '⛏️', 'Ores & Materials'], ['fight', '⚔️', 'Fighting & Armour'], ['tools', '🔧', 'Tools'], ['def', '🛡️', 'Defence'], ['deco', '🎨', 'Decoration'], ['food', '🍞', 'Food']];
  function rbCat(id) {
    const it = ITEMS[id] || {}, b = it.block && BLOCK_DEFS[it.block];
    if (it.gun || it.ammo || it.armour || it.attach || it.shield || it.tool === 'sword') return 'fight';
    if (it.tool || it.striker || it.reinforcer || it.maxDur || it.villagerTool || it.autoMiner || it.worldmender || it.structureTool) return 'tools';
    if (it.food || it.heal || it.tonic) return 'food';
    if (b && (b.defence || b.reinforced)) return 'def';
    if (b && (b.stairs || b.low || b.cutout || b.torch || b.lamp || b.use === 'door' || b.use === 'bed' || /door|glass|brick|lamp|torch|bed|slab|stair/i.test(b.id))) return 'deco';
    if (b) return 'wood';
    return 'ores';
  }
  // 🎨 v50b Creative inventory (kid: "IF YOU TURN ON CREATIVE ... GO INTO YOUR INVENTORY AND YOULL SEE ALL THE STUFF UNLOCKED WITH A FEW CATERGORIES"):
  // every item in category tabs + a search box, in place of the recipe book. Click = pick up a full stack (put it in any slot),
  // shift + click = straight into your bag, click the list while holding a stack = throw it away.
  let ciTab = (() => { try { return localStorage.getItem('one-block-citab') || 'all'; } catch { return 'all'; } })();
  let ciFind = '';
  function creativeBook() {
    const box = h('div', 'book mcbox rb cbook open');
    box.appendChild(h('div', 'lbl', '🎨 Creative Items <small>click = pick up · shift = to bag · drop here = bin</small>'));
    const tabs = h('div', 'rbtabs');
    const find = h('input', 'cfind');
    find.placeholder = 'Search…';
    find.value = ciFind;
    const list = h('div', 'rbgrid');
    box.append(tabs, find, list);
    const all = Object.values(ITEMS).map((it) => ({ it, c: creativeCat(it) }));
    const filter = () => {
      const q = ciFind.trim().toLowerCase();
      for (const e of list.children) e.hidden = (ciTab !== 'all' && e.dataset.c !== ciTab) || (!!q && !e.title.toLowerCase().includes(q) && !e.dataset.id.toLowerCase().includes(q));
    };
    tabs.innerHTML = CREATIVE_TABS.map(([k, ic, nm]) => `<button class="rbtab ${k === ciTab ? 'on' : ''}" data-k="${k}" title="${nm}">${ic}</button>`).join('');
    tabs.querySelectorAll('.rbtab').forEach((b) => (b.onclick = () => {
      ciTab = b.dataset.k; try { localStorage.setItem('one-block-citab', ciTab); } catch {}
      tabs.querySelectorAll('.rbtab').forEach((x) => x.classList.toggle('on', x === b)); audio.play('ui'); filter();
    }));
    for (const { it, c } of all) {
      const e = h('button', 'rbi can');
      e.dataset.id = it.id; e.dataset.c = c; e.title = it.name;
      e.innerHTML = `<img src="${itemIcon(it.id)}" loading="lazy">`;
      e.addEventListener('click', (ev) => {
        if (cursor) { cursor = null; drawCursor(); audio.play('click'); return; } /* 🗑️ holding a stack: bin it */
        if (ev.shiftKey) { const st = fullStack(it.id); game.inv.add(st.id, st.n, st.loaded !== undefined ? { loaded: st.loaded } : undefined); refreshAll(); audio.play('pop'); return; }
        cursor = fullStack(it.id); drawCursor(); audio.play('ui');
      });
      list.appendChild(e);
    }
    find.addEventListener('keydown', (e) => e.stopPropagation());
    find.addEventListener('keyup', (e) => e.stopPropagation());
    find.oninput = () => { ciFind = find.value; filter(); };
    filter();
    return box;
  }
  let rbTab = (() => { try { return localStorage.getItem('one-block-rbtab') || 'wood'; } catch { return 'wood'; } })();
  function recipeBook(w) {
    const box = h('div', 'book mcbox rb');
    box.appendChild(h('div', 'lbl', 'Recipe Book <small>click = put in the grid · shift = craft all</small>'));
    const tabs = h('div', 'rbtabs');
    const list = h('div', 'rbgrid');
    box.append(tabs, list);
    const have = (id) => game.inv.count(id) + (ui._craftGrid || []).filter((s) => s && s.id === id).reduce((a, s) => a + s.n, 0);
    const draw = () => {
      tabs.innerHTML = RB_TABS.map(([k, ic, nm]) => `<button class="rbtab ${k === rbTab ? 'on' : ''}" data-k="${k}" title="${nm}">${ic}</button>`).join('');
      tabs.querySelectorAll('.rbtab').forEach((b) => (b.onclick = () => { rbTab = b.dataset.k; try { localStorage.setItem('one-block-rbtab', rbTab); } catch {} audio.play('ui'); draw(); }));
      list.innerHTML = '';
      const rows = RECIPES.filter((r) => rbCat(r.out) === rbTab).map((r) => {
        const need = recipeNeeds(r), fits = recipeFits(r, w);
        const missing = Object.entries(need).filter(([id, n]) => have(id) < n).map(([id, n]) => `${ITEMS[id]?.name || id} ×${n - have(id)}`);
        return { r, need, fits, can: fits && !missing.length, missing };
      }).sort((a, b) => (b.can - a.can) || (b.fits - a.fits));
      if (!rows.length) list.innerHTML = '<div class="small mute">Nothing to craft here yet.</div>';
      for (const { r, need, fits, can, missing } of rows) {
        const e = h('button', 'rbi' + (can ? ' can' : ''));
        e.title = `${ITEMS[r.out].name}${r.n > 1 ? ' ×' + r.n : ''}\nNeeds: ${Object.entries(need).map(([id, n]) => `${ITEMS[id]?.name || id} ×${n}`).join(', ')}${!fits ? '\n⚠️ Needs a Workbench (3×3)' : missing.length ? '\n❌ Missing: ' + missing.join(', ') : ''}`;
        e.innerHTML = `<img src="${itemIcon(r.out)}">${r.n > 1 ? `<span class="rbn">${r.n}</span>` : ''}`;
        e.addEventListener('click', (ev) => {
          if (!can) { audio.play('dry'); return; }
          if (ev.shiftKey) { // craft as many as possible straight into the bag
            ui._returnGrid?.();
            let made = 0;
            while (made < 64 && Object.entries(need).every(([id, n]) => game.inv.count(id) >= n)) { for (const [id, n] of Object.entries(need)) game.inv.remove(id, n); game.give(r.out, r.n); made++; }
            if (made) { audio.play('pop'); game.onCraft?.(r.out); }
          } else { // lay the pattern out in the crafting grid
            ui._returnGrid?.();
            const g = ui._craftGrid;
            if (!g) return;
            r.shape.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === ' ') return; const id = r.key[ch]; if (game.inv.count(id) < 1) return; game.inv.remove(id, 1); g[y * w + x] = { id, n: 1 }; }));
            audio.play('click');
          }
          refreshAll(); draw();
        });
        list.appendChild(e);
      }
    };
    draw();
    refreshers.push(() => { clearTimeout(box._t); box._t = setTimeout(draw, 50); });
    return box;
  }
  // 🔥 v29 Kiln recipes (kid: "MAKE A CRAFTING RECIPE UI IN THE KILN THING"): every smeltable item → what it becomes,
  // plus the fuels and how many items each one cooks. Click a recipe = its item goes from your bag into the Kiln's top
  // slot (and fuel into the bottom slot if that is empty). Greyed = you have none. Uses the same 📖 book look (and the
  // VR book panel picks it up: .rb + .rbi cells).
  function kilnBook(k) {
    const box = h('div', 'book mcbox rb kbook open');
    box.appendChild(h('div', 'lbl', '🔥 Kiln Recipes <small>click = put it in the Kiln</small>'));
    const fuels = h('div', 'kfuels');
    const list = h('div', 'rbgrid klist');
    box.append(fuels, h('div', 'klbl', 'Smelts into'), list);
    // fuel to add for n items: the best fuel you have that isn't the item being smelted
    const pickFuel = (not) => Object.keys(FUEL).filter((id) => id !== not && game.inv.count(id) > 0).sort((a, b) => FUEL[b] - FUEL[a])[0] || (game.inv.count(not) > 0 && FUEL[not] ? not : null);
    const load = (id) => {
      const have = game.inv.count(id);
      if (!have) { audio.play('dry'); ui.toast(`❌ You have no ${ITEMS[id]?.name || id}`, '#ff8a8a'); return; }
      if (k.in && k.in.id !== id) { const left = game.inv.add(k.in.id, k.in.n); if (left > 0) { audio.play('dry'); ui.toast('🎒 Your bag is full', '#ff8a8a'); k.in.n = left; return; } k.in = null; }
      const room = maxStack(id) - (k.in?.n || 0);
      // leave enough behind to use as fuel when this item is also the only fuel you have (logs)
      const fuelSelf = !k.fuel && FUEL[id] && !Object.keys(FUEL).some((f) => f !== id && game.inv.count(f) > 0);
      const n = Math.min(room, fuelSelf ? Math.max(1, have - Math.ceil(have / (FUEL[id] + 1))) : have);
      if (n <= 0) { audio.play('dry'); return; }
      game.inv.remove(id, n);
      k.in = { id, n: (k.in?.n || 0) + n };
      if (!k.fuel) {
        const f = pickFuel(id);
        if (f) { const fn = Math.min(game.inv.count(f), maxStack(f), Math.max(1, Math.ceil(k.in.n / FUEL[f]))); game.inv.remove(f, fn); k.fuel = { id: f, n: fn }; }
        else ui.toast('🔥 Add some fuel (Soot Lump, logs, planks or sticks)', '#ffc36a');
      }
      audio.play('click');
      refreshAll();
    };
    const draw = () => {
      fuels.innerHTML = '<span class="klbl">Fuel <small>(number = items it cooks)</small></span>' + Object.entries(FUEL).sort((a, b) => b[1] - a[1]).map(([id, v]) =>
        `<span class="kfuel${game.inv.count(id) ? ' can' : ''}" title="${ITEMS[id]?.name || id}: cooks ${v} item${v === 1 ? '' : 's'}"><img src="${itemIcon(id)}"><b>${v}</b></span>`).join('');
      list.innerHTML = '';
      const rows = Object.entries(SMELT).map(([a, b]) => ({ a, b, n: game.inv.count(a) })).sort((x, y) => (!!y.n - !!x.n));
      for (const { a, b, n } of rows) {
        const e = h('button', 'rbi kr' + (n ? ' can' : ''));
        e.title = `${ITEMS[a]?.name || a} → ${ITEMS[b]?.name || b}\n${n ? `You have ${n}. Click to put them in the Kiln.` : `❌ You have no ${ITEMS[a]?.name || a}`}`;
        e.innerHTML = `<img src="${itemIcon(a)}"><i>➜</i><img class="rbo" src="${itemIcon(b)}"><span class="kname">${ITEMS[b]?.name || b}</span>${n ? `<span class="rbn">${n}</span>` : ''}`;
        e.addEventListener('click', () => load(a));
        list.appendChild(e);
      }
    };
    draw();
    refreshers.push(() => { clearTimeout(box._t); box._t = setTimeout(draw, 50); });
    return box;
  }
  // a classic grey panel box
  const mcbox = (...kids) => { const b = h('div', 'mcbox'); b.append(...kids); return b; };
  // 📖 the Recipe Book is a toggle (closed by default, remembered); when open it sits on the LEFT
  const bookOpen = () => { try { return localStorage.getItem('one-block-recipebook') === '1'; } catch { return false; } };
  const bookToggle = (book) => {
    const b = h('button', 'mcbtn booktog', '📖');
    b.title = 'Recipe Book';
    book.classList.toggle('open', bookOpen());
    b.classList.toggle('on', bookOpen());
    b.onclick = () => { const o = !book.classList.contains('open'); book.classList.toggle('open', o); b.classList.toggle('on', o); try { localStorage.setItem('one-block-recipebook', o ? '1' : '0'); } catch {} audio.play('click'); };
    return b;
  };

  // panels that use the classic grey block-game look
  const MC = new Set(['inventory', 'craft', 'chest', 'kiln', 'gunsmith', 'ammo', 'defence', 'trade']);
  // 📏 big, readable inventory: slot size follows the screen (about 48-64 px on a 1080p screen)
  function fitPanel() {
    const s = Math.round(Math.max(36, Math.min(64, (innerWidth * 0.62 - 60) / 9, (innerHeight * 0.92 - 150) / 9.6)));
    panel.style.setProperty('--slot', s + 'px');
  }
  addEventListener('resize', fitPanel);
  // 📜 v27 (kid: "DONT MAKE IT AUTO GO UP"): every scrollable box in a panel keeps its scroll position when the
  // panel re-renders (a redraw = close + open again, or a list rebuilt with innerHTML). Generic: a box is found again
  // by its place in the panel (tag + first class + index at each level), so it works for every panel.
  const keepScroll = { map: new Map(), sig: '', userT: 0 };
  const panelSig = () => (ui.panelOpen || '') + '|' + (pbody.querySelector('h2, .lbl')?.textContent || '').replace(/[\d\s.,:/×]+/g, '').slice(0, 40);
  const stepOf = (el) => el.tagName + '.' + (el.classList[0] || '');
  function scrollKey(el) {
    const path = [];
    for (let e = el; e && e !== panel; e = e.parentElement) { const s = stepOf(e); let n = 0; for (let c = e.previousElementSibling; c; c = c.previousElementSibling) if (stepOf(c) === s) n++; path.unshift(s + '#' + n); }
    return path.join('>');
  }
  function findByKey(key) {
    let e = panel;
    if (!key) return e;
    for (const part of key.split('>')) {
      const [s, n] = [part.slice(0, part.lastIndexOf('#')), +part.slice(part.lastIndexOf('#') + 1)];
      let k = 0, next = null;
      for (const c of e.children) if (stepOf(c) === s && k++ === n) { next = c; break; }
      if (!next) return null;
      e = next;
    }
    return e;
  }
  panel.addEventListener('scroll', (e) => { const el = e.target; if (!(el instanceof Element) || !ui.panelOpen) return; keepScroll.map.set(el === panel ? '' : scrollKey(el), el.scrollTop); keepScroll.sig = panelSig(); }, true);
  // the player scrolling on purpose (wheel, keys, dragging a scrollbar) is never undone
  const userScroll = (e) => { if (e.type !== 'pointerdown' || e.target.scrollHeight > e.target.clientHeight + 1) keepScroll.userT = performance.now(); };
  for (const t of ['wheel', 'keydown', 'pointerdown', 'touchmove']) panel.addEventListener(t, userScroll, { capture: true, passive: true });
  function restoreScroll() {
    if (!ui.panelOpen || !keepScroll.map.size || performance.now() - keepScroll.userT < 250) return;
    if (panelSig() !== keepScroll.sig) return;
    for (const [key, top] of keepScroll.map) {
      const el = findByKey(key);
      if (el && top > 0 && Math.abs(el.scrollTop - top) > 1 && el.scrollHeight > el.clientHeight) el.scrollTop = top;
    }
  }
  // after a rebuild: now, and once more when new pictures have loaded (a list can be short until its icons arrive)
  new MutationObserver(() => { restoreScroll(); clearTimeout(keepScroll.t); keepScroll.t = setTimeout(restoreScroll, 80); }).observe(panel, { childList: true, subtree: true });
  panel.addEventListener('load', restoreScroll, true);
  ui.restoreScroll = restoreScroll;
  ui.openPanel = (kind, data) => {
    const freshPanel = kind !== keepScroll.kind || !keepScroll.map.size;
    if (freshPanel) keepScroll.map.clear();
    keepScroll.kind = kind;
    fitPanel();
    if (ui.panelOpen) ui.closePanel(true);
    ui.panelOpen = kind;
    refreshers = [];
    ui.quickTarget = null;
    previewImg = null;
    pbody.innerHTML = '';
    panel.hidden = false;
    if (freshPanel) panel.querySelectorAll('.pcard').forEach((e) => (e.scrollTop = 0)); // a new panel starts at the top
    panel.className = 'p-' + kind + (MC.has(kind) ? ' mc' : '');
    game.input.unlock();
    if (kind === 'inventory') {
      const top = h('div', 'invhead');
      top.append(armourArea(), craftArea(2));
      if (game.creative) { pbody.append(creativeBook(), mcbox(top, invGrid())); } /* 🎨 v50b Creative: every item, in tabs */
      else {
      const book = recipeBook(2);
      const main = mcbox(top, invGrid());
      main.prepend(bookToggle(book));
      pbody.append(book, main);
      }
    } else if (kind === 'craft') {
      const book = recipeBook(3);
      const main = mcbox(craftArea(3, 'Workbench'), invGrid());
      main.prepend(bookToggle(book));
      pbody.append(book, main);
    } else if (kind === 'chest') {
      const chest = data.items; // array (27 for crates, 9 for small boxes)
      const accept = data.accept || null;
      const cmax = data.maxStack || 0;
      const cont = {
        get: (i) => chest[i], set: (i, s) => { chest[i] = s; }, accept, max: cmax,
        quick: (i) => { const s = chest[i]; const left = game.inv.add(s.id, s.n, s.loaded !== undefined ? { loaded: s.loaded } : undefined); if (left <= 0) chest[i] = null; else s.n = left; },
      };
      const g = h('div', 'grid9');
      for (let i = 0; i < chest.length; i++) { const e = slotEl(cont, i); g.appendChild(e); refreshers.push(e.refresh); }
      const take = h('button', 'mcbtn', 'Take all');
      take.onclick = () => { for (let i = 0; i < chest.length; i++) if (chest[i]) cont.quick(i); audio.play('pop'); refreshAll(); };
      const store = h('button', 'mcbtn', accept ? 'Put in all I can' : 'Put in all');
      store.onclick = () => {
        for (let i = 0; i < SLOTS; i++) { const s = game.inv.slots[i]; if (s && i !== game.inv.sel && (!accept || accept(s.id))) { const left = ui.quickTarget(s); if (left <= 0) game.inv.slots[i] = null; else s.n = left; } }
        audio.play('pop'); refreshAll();
      };
      ui.quickTarget = (s) => {
        if (accept && !accept(s.id)) return s.n;
        const m = cmax ? Math.max(cmax, maxStack(s.id)) : maxStack(s.id);
        let left = s.n;
        if (s.loaded === undefined) for (const c of chest) if (left > 0 && c && c.id === s.id && c.n < m) { const k = Math.min(m - c.n, left); c.n += k; left -= k; }
        for (let i = 0; i < chest.length && left > 0; i++) if (!chest[i]) { const k = Math.min(m, left); chest[i] = { ...s, n: k }; left -= k; }
        return left;
      };
      const btns = h('div', 'mcrow');
      btns.append(take, store);
      pbody.append(mcbox(h('div', 'lbl', data.title || 'Loot Crate'), g, btns, invGrid()));
    } else if (kind === 'villager') {
      // 🧑‍🌾 a hired villager's own inventory + armour + main/off hand (classic style)
      const vh = data.h;
      const SL = [['head', 'Helmet'], ['chest', 'Chest'], ['legs', 'Legs'], ['feet', 'Boots'], ['main', data.mainHint || 'Main hand'], ['off', 'Off-hand']];
      const eq = h('div', 'vequip');
      for (const [slot, hint] of SL) {
        const cont = { get: () => vh.equip[slot], set: (_, s) => { vh.equip[slot] = s; data.onChange?.(); }, quick: () => { const s = vh.equip[slot]; if (s && game.inv.add(s.id, s.n, s.loaded !== undefined ? { loaded: s.loaded, att: s.att } : undefined) <= 0) { vh.equip[slot] = null; data.onChange?.(); } }, max: slot === 'main' && data.mainIsBlocks ? 0 : 1 };
        const e = slotEl(cont, 0, (id) => data.accept(slot, id), null, 'arm a-' + slot);
        e.dataset.hint = hint;
        const lab = h('div', 'vslot');
        lab.append(e, h('small', '', hint));
        eq.appendChild(lab);
        refreshers.push(e.refresh);
      }
      const cont = { get: (i) => vh.inv[i], set: (i, s) => { vh.inv[i] = s; data.onChange?.(); }, quick: (i) => { const s = vh.inv[i]; const left = game.inv.add(s.id, s.n, s.loaded !== undefined ? { loaded: s.loaded } : undefined); if (left <= 0) vh.inv[i] = null; else s.n = left; } };
      const g = h('div', 'grid9');
      for (let i = 0; i < vh.inv.length; i++) { const e = slotEl(cont, i); g.appendChild(e); refreshers.push(e.refresh); }
      ui.quickTarget = (s) => { let left = s.n; for (const c of vh.inv) if (left > 0 && c && c.id === s.id && s.loaded === undefined && c.n < maxStack(s.id)) { const k = Math.min(maxStack(s.id) - c.n, left); c.n += k; left -= k; } for (let i = 0; i < vh.inv.length && left > 0; i++) if (!vh.inv[i]) { vh.inv[i] = { ...s, n: left }; left = 0; } return left; };
      const acts = h('div', 'mcrow');
      for (const a of data.actions || []) { const b = h('button', 'mcbtn', a.label); b.onclick = () => { a.fn(); audio.play('ui'); }; acts.appendChild(b); }
      const info = h('div', 'vinfo', '');
      refreshers.push(() => { info.innerHTML = data.info?.() || ''; });
      pbody.append(mcbox(h('div', 'lbl', data.title), h('div', 'vtop', ''), g, acts, info, invGrid()));
      pbody.querySelector('.vtop').append(eq);
    } else if (kind === 'kiln') {
      const k = data.kiln; // { in, fuel, out, prog, burn }
      const cont = { get: (i) => k[['in', 'fuel', 'out'][i]], set: (i, s) => { k[['in', 'fuel', 'out'][i]] = s; }, quick: (i) => { const key = ['in', 'fuel', 'out'][i]; const s = k[key]; if (s) { const left = game.inv.add(s.id, s.n); k[key] = left > 0 ? { ...s, n: left } : null; } } };
      const box = h('div', 'kiln');
      const ein = slotEl(cont, 0, (id) => !!SMELT[id]);
      const efu = slotEl(cont, 1, (id) => !!FUEL[id]);
      const eout = slotEl(cont, 2, () => false, null, 'out');
      refreshers.push(ein.refresh, efu.refresh, eout.refresh);
      const prog = h('div', 'kprog', '<i></i>');
      const fire = h('div', 'kfire', '<i></i>');
      box.innerHTML = '<div class="lbl">Kiln</div>';
      const row = h('div', 'krow');
      const colA = h('div', 'kcol'); colA.append(ein, fire, efu);
      row.append(colA, prog, eout);
      box.append(row, h('div', 'khelp', 'Top: what to smelt. Bottom: fuel. 🔥 Pick a recipe on the left to fill them for you.'));
      ui.quickTarget = (s) => {
        const slot = SMELT[s.id] ? 'in' : FUEL[s.id] ? 'fuel' : null;
        if (!slot) return s.n;
        if (!k[slot]) { k[slot] = s; return 0; }
        if (k[slot].id === s.id) { const room = maxStack(s.id) - k[slot].n; const m = Math.min(room, s.n); k[slot].n += m; return s.n - m; }
        return s.n;
      };
      const book = kilnBook(k);
      pbody.append(book, mcbox(box, invGrid()));
      ui._kilnTick = () => { prog.firstChild.style.width = (k.prog || 0) * 100 + '%'; fire.firstChild.style.height = (k.burn > 0 ? 100 : 0) + '%'; eout.refresh(); ein.refresh(); efu.refresh(); };
    } else if (kind === 'pause') {
      buildPause(data);
    } else if (kind === 'classes') {
      buildClasses();
    } else if (kind === 'journal') {
      game.buildJournal?.(pbody, data); // 📓 v27 B Monster Journal (journal.js)
    } else if (kind === 'death') {
      pbody.innerHTML = `<div class="death"><h2>You were caught!</h2><p>${data.by ? `by <b>${data.by}</b>` : ''}</p><p class="mute">${data.hard ? 'Hard mode: your items were dropped where you fell (a 💀 Lost Bag). Go get them back!' : 'Easy mode: you keep all your items.'}</p><button class="btn big" id="respawn">↻ ${game.run?.wild ? 'Respawn' : 'Respawn on the One Block'}</button><p class="mute">or press <b>H</b></p></div>`;
      $('.x', panel).hidden = true;
      $('#respawn').onclick = () => game.respawn(); // respawn closes this panel
    } else if (kind === 'gunsmith') {
      buildGunsmith(data?.tab || 'Pistols');
    } else if (kind === 'ammo') {
      buildAmmo();
    } else if (kind === 'defence') {
      buildDefence();
    } else if (kind === 'keypad') {
      buildKeypad(data);
    } else if (kind === 'trade') {
      buildTrade(data);
    } else if (kind === 'custom') {
      data.build(pbody, ui);
    } else if (kind === 'settings') {
      buildSettings();
    } else if (kind === 'play') {
      buildPlay();
    }
    refreshAll();
    restoreScroll();
  };
  ui.closePanel = (silent) => {
    if (!ui.panelOpen) return;
    const k = ui.panelOpen;
    // 💀 v33 fix (kid: "i still cant move or do anything when i die"): a click on the dark space around the death card
    // (what you do to grab the mouse again) closed the death screen and left you dead with no Respawn button, unable to
    // move. While you're dead the death screen only goes away by respawning (game.respawn sets game.dead = false first).
    if (k === 'death' && game.dead && !silent) return;
    if (ui._returnGrid) { ui._returnGrid(); ui._returnGrid = null; }
    if (cursor) { game.give(cursor.id, cursor.n, cursor.loaded !== undefined ? { loaded: cursor.loaded } : undefined); cursor = null; drawCursor(); }
    ui.panelOpen = null;
    ui._kilnTick = null;
    panel.hidden = true;
    $('.x', panel).hidden = false;
    game.inv.changed();
    if (!silent) { game.onPanelClosed?.(k); keepScroll.map.clear(); keepScroll.kind = null; } // closed for real: the next panel starts at the top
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
      <label>👹 Monster volume <input type="range" id="sMon" min="0" max="2.5" step="0.05" value="${s.monster ?? 1.6}"></label>
      <label>😱 Scary sound level <select id="sScary"><option value="extra" ${s.scary !== 'normal' ? 'selected' : ''}>Extra creepy</option><option value="normal" ${s.scary === 'normal' ? 'selected' : ''}>Normal</option></select></label>
      <label>🎵 Music + ambience <input type="range" id="sMus" min="0" max="1" step="0.05" value="${s.music}"></label>
      <label>🌍 Wild World view distance <input type="range" id="sDist" min="2" max="8" step="1" value="${game.settings.wildDist || 4}"></label>
      <label>🖱️ Mouse sensitivity <input type="range" id="sSens" min="0.0005" max="0.008" step="0.0001" value="${game.settings.sens}"></label>
      <label>🎯 Aiming sensitivity <small>(while aiming down sights)</small> <input type="range" id="sAdsSens" min="0.3" max="1.2" step="0.05" value="${game.settings.adsSens ?? 0.8}"></label>
      <label class="chk"><input type="checkbox" id="sInvY" ${game.settings.invertY ? 'checked' : ''}> ↕️ Invert Y (mouse up = look down)</label>
      <label class="chk"><input type="checkbox" id="sScare" ${game.settings.reduceScares ? 'checked' : ''}> 😨 Reduce jump scares (no sudden face, just a dark fade)</label>
      <div class="vrset"><b>🥽 VR (Meta Quest)</b> <button class="btn small" id="sVR">Enter VR</button> <label class="chk"><input type="checkbox" id="sVRSmooth" ${game.settings.vrSmoothTurn ? 'checked' : ''}> Smooth turn (instead of 30° snaps)</label> <label class="chk"><input type="checkbox" id="sVRVig" ${game.settings.vrVignette === true ? 'checked' : ''}> Comfort vignette while moving (soft edge fade)</label> <label class="chk"><input type="checkbox" id="sVRScope" ${game.settings.vrScopeTouch !== false ? 'checked' : ''}> Scope by touching the right stick (guns)</label> <label class="chk"><input type="checkbox" id="sVRStep" ${game.settings.vrAutoStep !== false ? 'checked' : ''}> Auto step up (VR): walk up / down 1 block</label> <label class="chk"><input type="checkbox" id="sVRMoveCtl" ${game.settings.vrMoveController ? 'checked' : ''}> Walk where the left controller points (off = where you look)</label> <label>Hotbar (VR) <select id="sVRHotbar"><option value="front" ${game.settings.vrHotbar !== 'wrist' ? 'selected' : ''}>Big, low in front of you</option><option value="wrist" ${game.settings.vrHotbar === 'wrist' ? 'selected' : ''}>On your left wrist</option></select></label> <label>View distance (VR) <input type="range" id="sVRView" min="3" max="8" step="1" value="${game.settings.vrView || 5}"></label> <label class="chk"><input type="checkbox" id="sVRReal" ${game.settings.vrRealHeight ? 'checked' : ''}> Use my real height (off = eyes at game height, good when sitting)</label></div>
      <label class="chk"><input type="checkbox" id="sMobile" ${game.settings.mobile ? 'checked' : ''}> 📱 Mobile controls (joystick + buttons on the screen — for phones / tablets)</label>
      <label class="chk"><input type="checkbox" id="sWheel" ${game.settings.wheelHotbar !== false ? 'checked' : ''}> 🖱️ Mouse wheel changes hotbar slot (turn off if your wheel is jumpy)</label>
      <label class="chk"><input type="checkbox" id="sDrag" ${game.settings.dragLook ? 'checked' : ''}> 👆 Drag to look (use this if the camera won't move with the mouse)</label>
      <label class="chk"><input type="checkbox" id="sMute" ${s.mute ? 'checked' : ''}> 🔇 Mute everything</label>
      <label class="chk"><input type="checkbox" id="sFights" ${game.settings.hubFights !== false ? 'checked' : ''}> 🥊 Hub monster fights (monsters battle on little islands around the Hub)</label>
      <label class="chk"><input type="checkbox" id="sLow" ${game.settings.low ? 'checked' : ''}> 🐢 Low graphics (faster)</label>
      <label class="chk"><input type="checkbox" id="sBridge" ${game.settings.easyBridge ? 'checked' : ''}> 🧱 Easy Bridge (walk off an edge holding a block = it places one under you)</label>
      <label class="chk"><input type="checkbox" id="sCrouch" ${game.settings.autoCrouch ? 'checked' : ''}> 🧎 Auto crouch at edges (stops you falling off)</label>
      <label class="chk"><input type="checkbox" id="sStep" ${game.settings.autoStep !== false ? 'checked' : ''}> 🪜 Auto step (walk up 1 block without jumping)</label>
      <button class="btn small" id="sCustom">🎙️ Custom Monster Sounds</button>
      <div class="ctrls"><b>⌨️ Controls</b> <small>click a key, then press the new one</small>
        ${Object.entries(KEY_LABELS).map(([a, l]) => `<label>${l} <button class="btn small keybtn" data-a="${a}">${keyName(game.settings.keys[a])}</button></label>`).join('')}
        <button class="btn small" id="sKeysReset">Reset keys</button>
      </div>
    </div>`;
  }
  function wireSettings() {
    $('#sVol').oninput = (e) => audio.setVolume(+e.target.value);
    $('#sDist').oninput = (e) => game.setSetting('wildDist', +e.target.value);
    $('#sMon').oninput = (e) => audio.setMonster(+e.target.value);
    $('#sScary').onchange = (e) => audio.setScary(e.target.value);
    $('#sMus').oninput = (e) => audio.setMusic(+e.target.value);
    $('#sMute').onchange = (e) => audio.setMute(e.target.checked);
    $('#sSens').oninput = (e) => game.setSetting('sens', +e.target.value);
    $('#sAdsSens').oninput = (e) => game.setSetting('adsSens', +e.target.value);
    $('#sInvY').onchange = (e) => game.setSetting('invertY', e.target.checked);
    $('#sWheel').onchange = (e) => game.setSetting('wheelHotbar', e.target.checked);
    $('#sDrag').onchange = (e) => game.setSetting('dragLook', e.target.checked);
    $('#sMobile').onchange = (e) => game.setSetting('mobile', e.target.checked);
    $('#sVR').onclick = () => game.enterVR?.();
    $('#sVRSmooth').onchange = (e) => game.setSetting('vrSmoothTurn', e.target.checked);
    $('#sVRVig').onchange = (e) => game.setSetting('vrVignette', e.target.checked);
    $('#sVRScope').onchange = (e) => game.setSetting('vrScopeTouch', e.target.checked);
    $('#sVRStep').onchange = (e) => game.setSetting('vrAutoStep', e.target.checked);
    $('#sVRMoveCtl').onchange = (e) => game.setSetting('vrMoveController', e.target.checked);
    $('#sVRHotbar').onchange = (e) => game.setSetting('vrHotbar', e.target.value);
    $('#sVRView').oninput = (e) => game.setSetting('vrView', +e.target.value);
    $('#sVRReal').onchange = (e) => game.setSetting('vrRealHeight', e.target.checked);
    $('#sScare').onchange = (e) => game.setSetting('reduceScares', e.target.checked);
    $('#sFights').onchange = (e) => game.setSetting('hubFights', e.target.checked);
    $('#sLow').onchange = (e) => game.setSetting('low', e.target.checked);
    $('#sCustom').onclick = () => { audio.init(); game.openCustomSounds(); };
    $('#sBridge').onchange = (e) => game.setSetting('easyBridge', e.target.checked);
    $('#sStep').onchange = (e) => game.setSetting('autoStep', e.target.checked);
    $('#sCrouch').onchange = (e) => game.setSetting('autoCrouch', e.target.checked);
    pbody.querySelectorAll('.keybtn').forEach((b) => (b.onclick = () => {
      b.textContent = 'press a key…';
      const grab = (e) => {
        e.preventDefault(); e.stopPropagation();
        removeEventListener('keydown', grab, true);
        if (e.code !== 'Escape') game.setSetting('keys', { [b.dataset.a]: e.code });
        b.textContent = keyName(game.settings.keys[b.dataset.a]);
      };
      addEventListener('keydown', grab, true);
    }));
    $('#sKeysReset').onclick = () => { game.setSetting('keys', { ...DEFAULT_KEYS }); pbody.querySelectorAll('.keybtn').forEach((b) => (b.textContent = keyName(game.settings.keys[b.dataset.a]))); };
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
        game.give(id, 1);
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
      e.innerHTML = `<img src="${itemIcon(id)}"><div class="an"><b>${ITEMS[id].name} ×${r.n}</b><small>${users.length ? 'for ' + users.join(', ') : 'A box you place to STORE ammo (E). Guns reload from it when you are close.'}</small><span class="have">You have ${game.inv.count(id)}</span></div><div class="costs">${costHTML(r.cost)}</div><button class="btn">Make</button><button class="btn small">×5</button>`;
      const make = (times) => {
        let made = 0;
        for (let i = 0; i < times && have(r.cost); i++) { pay(r.cost); game.give(id, r.n); made++; }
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
    keypadDoor: 'A 2-high door: you pick a 4-digit code. Monsters can\'t break it.',
    barbedWire: 'Monsters walking through it are slowed down a lot and hurt. You can walk through it.',
    barbedFence: 'A wall of barbed fence: monsters can\'t get through, and touching it hurts them.',
    infTurret: 'A rare turret that NEVER needs ammo. Slower and weaker than the Sentry. Very expensive.',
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
        game.give(id, r.n);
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
  function buildTrade(data) {
    if (data) ui._tradeData = data;
    const vil = ui._tradeData?.villager;
    const job = PROFESSIONS[vil?.prof];
    pbody.innerHTML = `<div class="smith"><h2>${job ? `${job.icon} ${job.name}` : '🧑‍🌾 Villager'}</h2><p class="mute small">${job ? `"Best ${job.name.toLowerCase()} in the village. What'll it be?"` : '"Got any emeralds, friend? The nights are long out here."'} You have 💚 <b>${game.inv.count('emerald')}</b></p>
      ${vil ? `<div class="lbl">🤝 Hire me <small>(press X to give orders)</small></div><div class="hirelist"></div>` : ''}<div class="lbl">💱 Trade</div><div class="ammolist"></div></div>`;
    if (vil) {
      const hb = $('.hirelist', pbody);
      for (const [role, H] of Object.entries(HIRE)) {
        const ok = game.inv.count('emerald') >= H.cost;
        const e = h('div', 'arow' + (ok ? ' can' : ''));
        e.innerHTML = `<span style="font-size:24px">${H.icon}</span><div class="an"><b>${H.name}</b> <small>${H.guard ? 'Guard' : 'Worker'}</small><small>${H.info}</small></div><div class="costs">${costHTML({ emerald: H.cost })}</div><button class="btn">Hire</button>`;
        $('button', e).onclick = () => {
          if (!ok) { audio.play('dry'); return; }
          game.inv.remove('emerald', H.cost);
          ui.closePanel();
          game.hire(role, vil);
        };
        hb.appendChild(e);
      }
    }
    const box = $('.ammolist', pbody);
    for (const t of job ? job.trades : TRADES) {
      const ok = have(t.give);
      const [gid, gn] = t.get;
      const e = h('div', 'arow' + (ok ? ' can' : ''));
      e.innerHTML = `<div class="costs">${costHTML(t.give)}</div><span class="arrow">➜</span><img src="${itemIcon(gid)}"><div class="an"><b>${ITEMS[gid].name}${gn > 1 ? ' ×' + gn : ''}</b></div><button class="btn">Trade</button>`;
      $('button', e).onclick = () => {
        if (!have(t.give)) { audio.play('dry'); return; }
        pay(t.give);
        game.give(gid, gn);
        audio.play('coin');
        buildTrade();
      };
      box.appendChild(e);
    }
  }
  function buildClasses() {
    if (game.buildClasses) { game.buildClasses(pbody); return; } // 🧢 v31 the new Class Stall panel (classStall.js)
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
    pbody.innerHTML = `<h2>▶ Choose your difficulty</h2><div class="diffs"></div><p class="mute small">Each difficulty can have lots of saved worlds. Class: <b>${CLASSES.find((c) => c.id === game.meta.cls).icon} ${CLASSES.find((c) => c.id === game.meta.cls).name}</b></p>`;
    const box = $('.diffs', pbody);
    for (const d of ['easy', 'hard']) {
      const D = DIFFICULTY[d];
      const r = info[d];
      const e = h('div', 'diff ' + d);
      e.innerHTML = `<b>${d === 'easy' ? '🟢' : '🔴'} ${D.name}</b><p>${d === 'easy' ? 'Weaker monsters. Keep your items when you die.' : 'Tough monsters. Drop your items when you die. 2× gems!'}</p><p class="cont">${r ? `${r.worlds} saved world${r.worlds > 1 ? 's' : ''}` : 'No worlds yet'}</p><button class="btn big">🌍 Choose world</button>`;
      $('button', e).onclick = () => { ui.closePanel(true); game.openWorlds(d); };
      box.appendChild(e);
    }
  }

  $('#btnPlay').onclick = () => { audio.init(); audio.play('ui'); ui.openPanel('play'); };
  $('#btnClasses').onclick = () => { audio.init(); audio.play('ui'); ui.openPanel('classes'); };
  $('#btnJournal').onclick = () => { audio.init(); audio.play('ui'); ui.openPanel('journal'); };
  $('#btnSettings').onclick = () => { audio.init(); ui.openPanel('settings'); };
  // 🔎 hover tooltip for items in any panel
  const tip = h('div', '', '');
  tip.id = 'itemtip';
  document.body.appendChild(tip);
  addEventListener('mouseover', (e) => {
    const el = e.target.closest?.('.slot');
    if (!el || !el._stack || !ui.panelOpen) { tip.style.display = 'none'; return; }
    const s = el._stack;
    tip.innerHTML = `<b style="color:${rarityOf(s.id)}">${itemLine(s, game.inv)}</b>${itemStats(s) ? '<div>' + itemStats(s) + '</div>' : ''}`;
    tip.style.display = 'block';
  });
  addEventListener('mousemove', (e) => { if (tip.style.display === 'block') { tip.style.left = e.clientX + 16 + 'px'; tip.style.top = e.clientY + 12 + 'px'; } });
  return ui;
}
