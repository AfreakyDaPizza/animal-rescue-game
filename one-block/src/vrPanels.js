// 🥽 v23 phase 2: VR panels. The HTML HUD + panels can't be seen inside a headset, so this draws them as 3D canvas panels.
//
// HOW IT WORKS: it does NOT copy any game rules. It mirrors the real HTML panel that ui.js builds (ui.openPanel still
// runs, the page just isn't visible in the headset). Every 3D slot is linked to the real `.slot` element, and a press
// calls that element's own `_click(right, shift)` — so stacking, splitting, crafting, armour, chests, Take all … all use
// the exact same code as the mouse. Buttons call the real button's click(); settings rows set the real <input> and fire
// its 'input' / 'change' event. Each panel is ONE mesh with its own canvas texture, redrawn only when something changes.
//
// API (main.js wires it; on PC nothing is drawn unless game.dev.vrPanels() is used)
//   const vrp = createVRPanels({ scene, ui, game, parent, openPause, exitVR, vitals, isVR })
//     parent  = Object3D the floating panels live in (the VR rig, so snap turns carry them)
//     isVR    = () => true while in the headset
//   vrp.wrist / vrp.wristMesh   the wrist HUD (main.js puts it on the LEFT controller grip): hearts, food, Day N, ammo,
//                               hotbar (selected slot) and status effects; redraws only when a value changes.
//   vrp.hotbar / vrp.hotbarSlots v30: the big curved hotbar low in front of you (default; opts.hotbarMode() = 'front' |
//                               'wrist', Settings → Hotbar (VR)); in 'front' mode the wrist is hidden.
//   vrp.open(kind, data)        'bag' | 'craft' | 'chest' | 'settings' | 'pause' (or any ui.openPanel kind)
//   vrp.close()                 = ui.closePanel()
//   vrp.isOpen                  a panel is showing (any panel the game opens via ui.openPanel is mirrored automatically)
//   vrp.busy                    the ray is on a panel / the wrist hotbar (so the trigger must not mine or shoot)
//   vrp.pointer(ray, pressed, shift, alt)  every frame with the right controller's Raycaster. pressed = trigger,
//                               shift = left grip (quick move), alt = right grip (half a stack / one item).
//                               Sliders can be dragged. Returns { hit, distance, point }.
//   vrp.toast(text, color) · vrp.subtitle(text) · vrp.itemName(text, color) · vrp.hint(text | null)
//                               small fading bars low in your view that lazily follow your head (HTML tags stripped)
//   vrp.update(dt, camera)      every frame while active · vrp.hideAll() when VR ends
//
// v25 (kid's 2nd Quest test): bigger slots (76 px), the ray snaps to the nearest slot, a haptic tick when the ray moves
// to another slot (opts.buzz), a 📖 Recipe Book panel beside the bag / workbench (category tabs, click = lay the
// recipe out, left grip + trigger = craft all — the real PC book's buttons are pressed), and a bigger wrist that is
// always drawn on top (never hidden by the hand or fog).
// Test without a headset: game.dev.vrPanels('bag' | 'craft' | 'chest' | 'kiln' | 'settings' | 'pause' | 'toast' | 'close' | 'off')
//   shows the panels in front of the normal camera (wrist bottom-left) and the mouse acts as the controller ray.
import * as THREE from 'three';
import { ITEMS } from './data/items.js';
import { GUNS, PLAYER } from './data/balance.js';
import { itemIcon } from './textures.js';
import { rarityOf, itemLine } from './ui.js';
import { HOTBAR } from './inventory.js';

const FONT = '"Fredoka", "Trebuchet MS", system-ui, sans-serif';
const CW = 800; // panel canvas width (px)
const PANEL_W = 1.6; // metres (v24: bigger + further away, easier to read)
const PANEL_DIST = 1.5;
// 🎮 v24 VR controls (shown on the VR pause card)
export const VR_CONTROLS = [
  'Left stick: walk · click: sprint on / off',
  'Right stick ← →: turn · ↑ flick: jump · ↓ hold: crouch',
  'Right trigger: mine / hit / shoot · Right grip: place / use / eat',
  'Left trigger: E (talk, open, use) · Left grip: shield / steady gun',
  'A: next hotbar slot · B: previous slot',
  'Y: bag · X: menu / pause',
  'Gun: rest your thumb on the right stick to scope',
  'Right stick click: class ability (Phantom dash / Watchman beam)',
  'Swing a hand fast through a monster to hit it (fist or tool)',
];
const SKIP_SETTINGS = new Set(['sSens', 'sAdsSens', 'sInvY', 'sMobile', 'sDrag']); // mouse / phone only
const HEART = ['.XXX.XXX.', 'XrrrXrrrX', 'XrWrrrrrX', 'XrrrrrrrX', '.XrrrrrX.', '..XrrrX..', '...XrX...', '....X....'];
const FOOD = ['....g....', '..XXgXX..', '.XooooOX.', 'XoWoooooX', 'XooooooOX', 'XoooooOOX', '.XOOOOOX.', '..XXXXX..'];
const PAL = { X: '#1a0a0a', r: '#e83a3a', W: '#ffb0b0', o: '#e08328', O: '#b85f14', g: '#4a6b2a' };
const FX_ICON = { weakness: '💔', slowness: '🐌', starvation: '🍖', fireRes: '🔥' };

const strip = (s) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

// ---------- a plane with its own canvas texture (1 mesh, 1 draw call) ----------
function canvasMesh(w, h, metresPerPx, order = 1000) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  const o = {
    canvas, ctx: canvas.getContext('2d'), tex, mesh, mpp: metresPerPx,
    resize(nw, nh) {
      if (canvas.width !== nw || canvas.height !== nh) { canvas.width = nw; canvas.height = nh; tex.dispose(); } // GPU texture re-made at the new size
      mesh.scale.set(nw * o.mpp, nh * o.mpp, 1);
    },
    commit() { tex.needsUpdate = true; },
    dispose() { tex.dispose(); mat.dispose(); mesh.geometry.dispose(); mesh.removeFromParent(); },
  };
  o.resize(w, h);
  return o;
}
function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function text(g, s, x, y, size, color, align = 'left', weight = 700, outline = 0) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align; g.textBaseline = 'middle';
  if (outline) { g.lineWidth = outline; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineJoin = 'round'; g.strokeText(s, x, y); }
  g.fillStyle = color;
  g.fillText(s, x, y);
}
function fitText(g, s, maxW, size, weight = 700) {
  g.font = `${weight} ${size}px ${FONT}`;
  if (g.measureText(s).width <= maxW) return s;
  while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}
function pixelIcons(g, x, y, val, max, art, S) {
  const n = Math.ceil(max / 2), w = 9 * S + 2;
  for (let i = 0; i < n; i++) {
    const v = val - i * 2, fill = v >= 2 ? 1 : v >= 1 ? 0.5 : 0;
    for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 9; xx++) {
      const ch = art[yy][xx];
      if (ch === '.') continue;
      const empty = ch !== 'X' && (fill === 0 || (fill === 0.5 && xx > 4));
      g.fillStyle = empty ? (ch === 'g' ? '#333' : '#3a2a2a') : PAL[ch];
      g.fillRect(x + i * w + xx * S, y + yy * S, S, S);
    }
  }
  return n * w;
}

export function createVRPanels(opts) {
  const { scene, ui, game } = opts;
  const parent = opts.parent || scene;
  const isVR = opts.isVR || (() => false);
  const buzz = opts.buzz || (() => {});
  const exitVR = opts.exitVR || (() => {});
  const openPause = opts.openPause || (() => {});
  const vitals = opts.vitals || (() => (game.run ? { hp: game.run.hp, maxHp: PLAYER.maxHp, food: game.run.hunger, maxFood: PLAYER.maxHunger } : null));

  // ---------- item icons: the same pictures the HTML UI uses ----------
  const icons = new Map();
  let iconsLoaded = 0;
  function icon(id) {
    const url = itemIcon(id);
    if (!url) return null;
    let e = icons.get(id);
    if (!e || e.url !== url) {
      e = { url, img: new Image(), ok: false };
      e.img.onload = () => { e.ok = true; iconsLoaded++; };
      e.img.src = url;
      icons.set(id, e);
    }
    return e.ok ? e.img : null;
  }

  // ---------- the slot picture (classic grey look) ----------
  function drawSlot(g, x, y, s, stack, hover, hint, big) {
    g.fillStyle = '#373737'; g.fillRect(x, y, s, s);
    g.fillStyle = '#ffffff'; g.fillRect(x + 3, y + 3, s - 3, s - 3);
    g.fillStyle = '#8b8b8b'; g.fillRect(x + 3, y + 3, s - 6, s - 6);
    if (big) { g.strokeStyle = '#ffd54a'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3); }
    if (stack) {
      const img = icon(stack.id), it = ITEMS[stack.id], pad = Math.round(s * 0.1);
      if (img) {
        g.imageSmoothingEnabled = !!it?.gun; // pixel icons stay crisp; gun renders are smooth
        const k = Math.min((s - pad * 2) / img.width, (s - pad * 2) / img.height);
        g.drawImage(img, x + (s - img.width * k) / 2, y + (s - img.height * k) / 2, img.width * k, img.height * k);
        g.imageSmoothingEnabled = true;
      } else text(g, (it?.name || stack.id).slice(0, 3), x + s / 2, y + s / 2, s * 0.28, '#fff', 'center', 700, 3);
      const n = it?.gun ? stack.loaded : stack.n > 1 ? stack.n : '';
      if (n !== '' && n !== undefined && n !== null) text(g, String(n), x + s - 5, y + s - s * 0.2, Math.round(s * 0.34), '#ffffff', 'right', 700, 5);
      let f = null, col = '#6fdc6f';
      if (it?.gun && GUNS[it.gun]) f = (stack.loaded ?? 0) / GUNS[it.gun].mag;
      else if (it?.maxDur) { f = (stack.dur ?? it.maxDur) / it.maxDur; col = f > 0.5 ? '#6fdc6f' : f > 0.2 ? '#ffd54a' : '#ff5a5a'; }
      if (f !== null) { g.fillStyle = '#111'; g.fillRect(x + 7, y + s - 9, s - 14, 4); g.fillStyle = col; g.fillRect(x + 7, y + s - 9, (s - 14) * Math.max(0, Math.min(1, f)), 4); }
    } else if (hint) text(g, fitText(g, hint, s - 8, Math.round(s * 0.2), 600), x + s / 2, y + s / 2, Math.round(s * 0.2), '#5d5d5d', 'center', 600);
    if (hover) { g.fillStyle = 'rgba(255,255,255,0.38)'; g.fillRect(x + 3, y + 3, s - 6, s - 6); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3); }
  }

  // ================= the big floating panel =================
  const P = canvasMesh(CW, 800, PANEL_W / CW, 1000);
  P.mesh.visible = false; P.mesh.name = 'vrPanel';
  parent.add(P.mesh);
  // the stack "in your hand" (the mouse cursor stack in the HTML UI) follows the ray on the panel
  const C = canvasMesh(96, 96, 0.09 / 96, 1002);
  C.mesh.visible = false;
  parent.add(C.mesh);

  // 📖 v25: the Recipe Book panel, beside the bag / workbench panel
  const BW = 560;
  const B = canvasMesh(BW, 800, PANEL_W / CW, 1000);
  B.mesh.visible = false; B.mesh.name = 'vrBook';
  parent.add(B.mesh);
  let bview = null, bhover = -1, bLastSig = '';
  const pbody = () => ui.root.querySelector('#panel .pbody');
  let shownKind = null, view = null, hover = -1, lastSig = '', needLayout = false, wantPlace = false;
  let held = false, drag = null, sigT = 0, busy = false;
  // the DOM changed: only lay out again when the panel's shape changed (slot refreshes rewrite their insides all the time)
  const shapeKey = () => { const r = pbody(); return r ? `${r.querySelectorAll('.slot').length}|${r.querySelectorAll('button').length}|${r.querySelectorAll('input, select').length}|${r.querySelector('h2, .lbl')?.textContent}` : ''; };
  let domDirty = false;
  const mo = new MutationObserver(() => { domDirty = true; });

  // ---- layouts: each returns regions linked to the REAL DOM elements ----
  const S = 76, GAP = 7, STEP = S + GAP; // v25: bigger, easier to hit
  const q = (root, s) => [...root.querySelectorAll(s)];
  const newL = (style) => ({ regions: [], labels: [], boxes: [], style });
  function grid(L, els, x, y, cols, size = S, extra = {}) {
    els.forEach((el, i) => L.regions.push({ type: 'slot', el, x: x + (i % cols) * (size + GAP), y: y + Math.floor(i / cols) * (size + GAP), w: size, h: size, ...extra }));
    return Math.ceil(els.length / cols) * (size + GAP);
  }
  function invSection(L, root, y) {
    const main = q(root, '.invgrid .grid9:not(.hot) .slot'), hot = q(root, '.invgrid .grid9.hot .slot');
    if (!main.length && !hot.length) return y;
    const x0 = (CW - 9 * STEP + GAP) / 2;
    L.labels.push({ t: 'Inventory', x: x0, y: y + 16, size: 26, color: '#3f3f3f' });
    y += 36;
    y += grid(L, main, x0, y, 9) + 10;
    y += grid(L, hot, x0, y, 9);
    return y;
  }
  const button = (L, el, x, y, w, h, label) => L.regions.push({ type: 'button', el, x, y, w, h, label: label ?? strip(el.textContent) });
  // a button that isn't in the HTML (✕ close, ⚙️ Settings, 🥽 Exit VR)
  const vbutton = (L, fn, x, y, w, h, label) => L.regions.push({ type: 'button', fn, x, y, w, h, label });
  const closeX = (L) => { if (ui.panelOpen !== 'death') vbutton(L, () => ui.closePanel(), CW - 86, 18, 66, 58, '✕'); };
  function title(L, t, y, color = '#2a2a2a') { L.labels.push({ t, x: 30, y: y + 22, size: 34, color, maxW: CW - 140 }); closeX(L); }

  function layoutBag(root) {
    const L = newL('mc');
    let y = 20;
    title(L, '🎒 Bag', y);
    y += 70;
    const x0 = (CW - 9 * STEP + GAP) / 2;
    grid(L, q(root, '.armcol .slot'), x0, y, 1, S, { hint: true });
    const prot = strip(root.querySelector('.prot')?.textContent || '');
    L.boxes.push({ x: x0 + STEP, y, w: STEP * 2 - GAP, h: STEP * 4 - GAP, fill: '#1d1d24', label: '🧍 YOU', sub: prot });
    grid(L, q(root, '.offwrap .slot'), x0 + STEP * 3, y + STEP * 3, 1, S, { hint: true });
    const cx = x0 + STEP * 4.6;
    L.labels.push({ t: 'Crafting', x: cx, y: y + 14, size: 24, color: '#3f3f3f' });
    grid(L, q(root, '.cgrid .slot'), cx, y + 34, 2);
    L.labels.push({ t: '➜', x: cx + STEP * 2 + 34, y: y + 34 + STEP - 3, size: 46, color: '#5a5a5a', align: 'center' });
    grid(L, q(root, '.craft .slot.out'), cx + STEP * 2 + 74, y + 34 + STEP - 46, 1, 92, { big: true });
    const ca = root.querySelector('.craft .craftall'); // ⚒️ v29 Craft all, under the result
    if (ca) button(L, ca, cx + STEP * 2 + 34, y + 34 + STEP + 54, 172, 54);
    y += STEP * 4 + 14;
    L.h = invSection(L, root, y) + 70;
    return L;
  }
  function layoutCraft(root) {
    const L = newL('mc');
    let y = 20;
    title(L, '🔨 Workbench', y);
    y += 70;
    const cx = (CW - (STEP * 3 + 80 + 100)) / 2;
    grid(L, q(root, '.cgrid .slot'), cx, y, 3);
    L.labels.push({ t: '➜', x: cx + STEP * 3 + 40, y: y + STEP * 1.5 - 3, size: 50, color: '#5a5a5a', align: 'center' });
    grid(L, q(root, '.craft .slot.out'), cx + STEP * 3 + 84, y + STEP * 1.5 - 50, 1, 100, { big: true });
    const ca = root.querySelector('.craft .craftall'); // ⚒️ v29 Craft all, under the result
    if (ca) button(L, ca, cx + STEP * 3 + 48, y + STEP * 1.5 + 60, 172, 54);
    y += STEP * 3 + 18;
    L.h = invSection(L, root, y) + 70;
    return L;
  }
  function layoutChest(root) {
    const L = newL('mc');
    const box = root.querySelector('.mcbox');
    let y = 20;
    title(L, strip(box?.querySelector(':scope > .lbl')?.textContent || 'Chest'), y);
    y += 70;
    const x0 = (CW - 9 * STEP + GAP) / 2;
    y += grid(L, q(root, '.mcbox > .grid9 .slot'), x0, y, 9);
    const btns = q(root, '.mcbox > .mcrow .mcbtn'), bw = 300;
    btns.forEach((b, i) => button(L, b, x0 + i * (bw + 14), y + 4, bw, 56));
    if (btns.length) y += 74;
    L.h = invSection(L, root, y + 6) + 70;
    return L;
  }
  function settingsRows(L, root, y) {
    for (const lab of q(root, '.settings > label, .settings .vrset > label')) {
      const inp = lab.querySelector('input, select');
      if (!inp || SKIP_SETTINGS.has(inp.id)) continue;
      const label = (lab.parentElement.classList.contains('vrset') ? '🥽 ' : '') + strip([...lab.childNodes].filter((n) => n.nodeType === 3 || n.tagName === 'SMALL').map((n) => n.textContent).join(' '));
      const type = inp.tagName === 'SELECT' ? 'select' : inp.type === 'checkbox' ? 'check' : 'range';
      L.regions.push({ type, el: inp, label, x: 30, y, w: CW - 60, h: 60 });
      y += 66;
    }
    return y;
  }
  function layoutSettings(root, pause) {
    const L = newL('glass');
    let y = 24;
    L.labels.push({ t: strip(root.querySelector('h2')?.textContent || (pause ? '⏸ Paused' : '⚙️ Settings')), x: CW / 2, y: y + 26, size: 44, color: '#ffffff', align: 'center' });
    closeX(L);
    y += 76;
    const bw = (CW - 76) / 2;
    if (pause) {
      // a short pause card: Resume · Settings · Exit VR · Leave (the settings rows live on their own panel)
      const info = root.querySelector('.pause > p.mute');
      if (info) { L.labels.push({ t: strip(info.textContent), x: CW / 2, y: y + 12, size: 26, color: '#b9b2d6', align: 'center', maxW: CW - 60 }); y += 46; }
      const gem = root.querySelector('.gemprev b');
      if (gem) { L.labels.push({ t: `Leave now and get ${strip(gem.textContent)}`, x: CW / 2, y: y + 12, size: 28, color: '#7ff5e8', align: 'center' }); y += 52; }
      const res = root.querySelector('#resume'), lv = root.querySelector('#leave');
      if (res) button(L, res, 30, y, CW - 60, 84, '▶ Resume');
      y += 100;
      vbutton(L, () => ui.openPanel('settings'), 30, y, bw, 78, '⚙️ Settings');
      vbutton(L, () => { ui.closePanel(true); exitVR(); }, 46 + bw, y, bw, 78, '🥽 Exit VR');
      y += 94;
      if (lv) button(L, lv, 30, y, CW - 60, 78);
      y += 100;
      // 🎮 v24: the VR controls, so you can always look them up
      L.labels.push({ t: '🎮 VR controls', x: CW / 2, y: y + 10, size: 30, color: '#ffd54a', align: 'center' });
      y += 44;
      for (const t of VR_CONTROLS) { L.labels.push({ t, x: 40, y: y + 10, size: 24, color: '#e8e4ff', maxW: CW - 80 }); y += 34; }
      L.h = y + 30;
      return L;
    }
    y = settingsRows(L, root, y);
    if (isVR()) vbutton(L, () => { ui.closePanel(true); exitVR(); }, 30, y + 8, bw, 72, '🥽 Exit VR');
    vbutton(L, () => ui.closePanel(), 46 + bw, y + 8, bw, 72, '✔ Done');
    L.h = y + 106;
    return L;
  }
  // anything else (kiln, gun smith, ammo, defence, trade, keypad, villager, death, classes, custom …): slots + buttons
  function layoutGeneric(root) {
    const L = newL('mc');
    let y = 20;
    title(L, strip(q(root, 'h2, .lbl').find((e) => !e.closest('.rb'))?.textContent || ui.panelOpen), y); // (not the 🔥 Kiln Recipes book title)
    y += 70;
    // short info lines (keypad screen, "You have 💚 3", death text …)
    for (const el of q(root, '.kpscreen, .death p, .smith > p, :scope > p').slice(0, 3)) {
      const t = strip(el.textContent);
      if (!t) continue;
      const kp = el.classList.contains('kpscreen');
      L.labels.push({ t, x: CW / 2, y: y + 14, size: kp ? 48 : 24, color: '#333', align: 'center', maxW: CW - 60 });
      y += kp ? 64 : 36;
    }
    const x0 = (CW - 9 * STEP + GAP) / 2;
    const own = q(root, '.slot').filter((el) => !el.closest('.invgrid') && !el.closest('.rb'));
    if (own.length) y += grid(L, own, x0, y, 9, S, { hint: true }) + 8;
    const kp = root.querySelector('.kprog i'), kf = root.querySelector('.kfire i');
    if (kp) { L.regions.push({ type: 'bar', el: kp, x: x0, y, w: STEP * 3 - GAP, h: 22, read: () => (parseFloat(kp.style.width) || 0) / 100, fire: () => (parseFloat(kf?.style.height) || 0) > 0 }); y += 40; }
    const btns = q(root, 'button').filter((b) => !b.closest('.rb') && !b.classList.contains('booktog') && !b.classList.contains('keybtn')).slice(0, 28);
    const cols = btns.length > 8 ? 2 : 1, bw = (CW - 60 - (cols - 1) * 12) / cols;
    btns.forEach((b, i) => {
      const card = b.closest('.gcard, .arow, .cls, .diff, .hire');
      const name = card?.querySelector('b')?.textContent;
      const lbl = strip(b.textContent);
      button(L, b, 30 + (i % cols) * (bw + 12), y + Math.floor(i / cols) * 62, bw, 54, name && !lbl.includes(name) ? `${strip(name)} — ${lbl}` : lbl);
    });
    y += Math.ceil(btns.length / cols) * 62 + 6;
    L.h = Math.min(1600, invSection(L, root, y) + 70);
    return L;
  }
  // 📓 v27 B Monster Journal: tabs, 10 monster cards per page (picture + name + counts) and the chosen monster's page
  let jpage = 0, jtab = '';
  const wrapText = (t, n) => { const out = []; let line = ''; for (const w of String(t).split(' ')) { if ((line + ' ' + w).trim().length > n) { if (line) out.push(line); line = w; } else line = (line + ' ' + w).trim(); } if (line) out.push(line); return out; };
  function layoutJournal(root) {
    const L = newL('dark');
    let y = 20;
    title(L, '📓 Monster Journal', y, '#ffe9c0');
    y += 64;
    const stat = root.querySelector('.journal > p');
    if (stat) { L.labels.push({ t: strip(stat.textContent), x: CW / 2, y: y, size: 21, color: '#cfc6ff', align: 'center', maxW: CW - 50 }); y += 30; }
    const tabs = q(root, '.jtabs .tab'), tw = Math.floor((CW - 60 - (tabs.length - 1) * 8) / Math.max(1, tabs.length));
    const onTab = tabs.find((t) => t.classList.contains('on'))?.dataset.t || '';
    if (onTab !== jtab) { jtab = onTab; jpage = 0; }
    tabs.forEach((el, i) => button(L, el, 30 + i * (tw + 8), y, tw, 54, (el.classList.contains('on') ? '▶ ' : '') + strip(el.textContent)));
    y += 70;
    const cards = q(root, '.jcard'), per = 10, pages = Math.max(1, Math.ceil(cards.length / per));
    const sel = cards.findIndex((c) => c.classList.contains('sel'));
    jpage = Math.min(jpage, pages - 1);
    const cw = 142, ch = 168, x0 = (CW - 5 * cw - 4 * 8) / 2;
    cards.slice(jpage * per, jpage * per + per).forEach((el, i) => L.regions.push({ type: 'jcard', el, img: el.querySelector('img'), x: x0 + (i % 5) * (cw + 8), y: y + Math.floor(i / 5) * (ch + 8), w: cw, h: ch,
      label: strip(el.querySelector('span')?.textContent), sub: strip(el.querySelector('small')?.textContent), sel: el.classList.contains('sel'), unseen: el.classList.contains('unseen') }));
    y += 2 * (ch + 8) + 4;
    if (pages > 1) {
      vbutton(L, () => { jpage = (jpage + pages - 1) % pages; needLayout = true; }, 30, y, 180, 54, '◀ Back');
      vbutton(L, () => { jpage = (jpage + 1) % pages; needLayout = true; }, CW - 210, y, 180, 54, 'Next ▶');
      L.labels.push({ t: `Page ${jpage + 1} / ${pages}`, x: CW / 2, y: y + 27, size: 24, color: '#d9d4ff', align: 'center' });
      y += 70;
    }
    void sel;
    // the chosen monster
    const det = root.querySelector('.jdetail');
    if (det) {
      const big = det.querySelector('img');
      L.regions.push({ type: 'jimg', el: big, img: big, x: 30, y, w: 220, h: 220 });
      let ty = y + 10;
      const tx = 270, n = 44;
      L.labels.push({ t: strip(det.querySelector('h3')?.firstChild?.textContent), x: tx, y: ty + 14, size: 32, color: '#ffffff', maxW: CW - tx - 30 }); ty += 44;
      for (const [cls, col] of [['.jwhere', '#9fd8ff'], ['.jinfo', '#eeeaff'], ['.jtip', '#ffe08a'], ['.jcount', '#d0c0ff']]) {
        const el = det.querySelector(cls); if (!el) continue;
        for (const ln of wrapText(strip(el.textContent), n)) { L.labels.push({ t: ln, x: tx, y: ty + 12, size: 22, color: col }); ty += 28; }
        ty += 6;
      }
      y = Math.max(y + 236, ty + 10);
    }
    L.h = Math.min(1600, y + 20);
    return L;
  }
  // 🧢 v31 Class Stall: 13 class cards (picture in the jacket + price / Owned / Equipped) and the chosen class's page
  function layoutClasses(root) {
    const L = newL('dark');
    let y = 20;
    title(L, '🧢 Class Stall', y, '#ffe9c0');
    y += 64;
    const info = root.querySelector('.clsp > p');
    if (info) { L.labels.push({ t: strip(info.textContent), x: CW / 2, y, size: 21, color: '#cfc6ff', align: 'center', maxW: CW - 50 }); y += 30; }
    const cards = q(root, '.ccard'), cw = 142, ch = 168, x0 = (CW - 5 * cw - 4 * 8) / 2;
    cards.forEach((el, i) => L.regions.push({ type: 'jcard', el, img: el.querySelector('img'), x: x0 + (i % 5) * (cw + 8), y: y + Math.floor(i / 5) * (ch + 8), w: cw, h: ch,
      label: strip(el.querySelector('b')?.textContent), sub: strip(el.querySelector('small')?.textContent), sel: el.classList.contains('sel'), unseen: el.classList.contains('lock') }));
    y += Math.ceil(cards.length / 5) * (ch + 8) + 6;
    const det = root.querySelector('.cdetail');
    if (det) {
      const big = det.querySelector('.cbig img');
      L.regions.push({ type: 'jimg', el: big, img: big, x: 30, y, w: 200, h: 200 });
      let ty = y + 8;
      const tx = 250, n = 46;
      L.labels.push({ t: strip(det.querySelector('h3')?.textContent), x: tx, y: ty + 14, size: 32, color: '#ffffff', maxW: CW - tx - 30 }); ty += 46;
      for (const ln of wrapText(strip(det.querySelector('.cpow')?.textContent), n)) { L.labels.push({ t: ln, x: tx, y: ty + 12, size: 23, color: '#eeeaff' }); ty += 30; }
      const ab = det.querySelector('.mute');
      if (ab) { L.labels.push({ t: strip(ab.textContent), x: tx, y: ty + 14, size: 20, color: '#ffe08a', maxW: CW - tx - 30 }); ty += 32; }
      const b = det.querySelector('.cbuy');
      ty = Math.max(ty + 8, y + 140);
      if (b) button(L, b, tx, ty, CW - tx - 30, 60);
      y = Math.max(y + 214, ty + 76);
    }
    L.h = Math.min(1600, y + 16);
    return L;
  }
  function layoutBook(root) {
    const rb = root.querySelector('.rb');
    if (!rb) return null;
    const L = newL('mc');
    const kiln = rb.classList.contains('kbook'); // 🔥 v29 Kiln recipes use the same book panel
    L.labels.push({ t: kiln ? '🔥 Kiln Recipes' : '📖 Recipes', x: 24, y: 42, size: 34, color: '#2a2a2a' });
    L.labels.push({ t: kiln ? 'Trigger: put it in the Kiln (+ fuel)' : 'Trigger: put in the grid · Left grip + trigger: craft all', x: 24, y: 84, size: 20, color: '#4a4a4a', maxW: BW - 40 });
    let y = 110;
    const tabs = q(rb, '.rbtab'), tw = Math.floor((BW - 40 - (tabs.length - 1) * 6) / Math.max(1, tabs.length));
    tabs.forEach((el, i) => L.regions.push({ type: 'tab', el, x: 20 + i * (tw + 6), y, w: tw, h: 64, label: el.textContent }));
    y += 80;
    const cells = q(rb, '.rbi'), cols = 6, x0 = (BW - cols * STEP + GAP) / 2;
    cells.forEach((el, i) => L.regions.push({ type: 'recipe', el, x: x0 + (i % cols) * STEP, y: y + Math.floor(i / cols) * STEP, w: S, h: S }));
    y += Math.ceil(cells.length / cols) * STEP;
    if (!cells.length) { L.labels.push({ t: 'Nothing to craft here yet.', x: BW / 2, y: y + 30, size: 24, color: '#555', align: 'center' }); y += 60; }
    L.h = Math.max(320, y + 70);
    return L;
  }
  function layout() {
    const root = pbody();
    needLayout = false;
    if (!root) { view = null; bview = null; B.mesh.visible = false; return; }
    bview = (ui.panelOpen === 'inventory' || ui.panelOpen === 'craft' || ui.panelOpen === 'kiln') ? layoutBook(root) : null;
    if (bview) { B.resize(BW, bview.h); bLastSig = ''; if (bhover >= bview.regions.length) bhover = -1; }
    B.mesh.visible = !!bview && P.mesh.visible;
    const k = ui.panelOpen;
    view = k === 'inventory' ? layoutBag(root) : k === 'craft' ? layoutCraft(root) : k === 'chest' ? layoutChest(root)
      : k === 'settings' ? layoutSettings(root, false) : k === 'pause' ? layoutSettings(root, true) : k === 'journal' ? layoutJournal(root) : k === 'classes' ? layoutClasses(root) : layoutGeneric(root);
    view.h = Math.max(200, Math.round(view.h));
    view.key = shapeKey(); domDirty = false;
    P.resize(CW, view.h);
    if (hover >= view.regions.length) hover = -1;
    lastSig = '';
  }

  // ---- what to compare to know if a redraw is needed ----
  const stackSig = (s) => (s ? `${s.id}:${s.n}:${s.loaded ?? ''}:${s.dur ?? ''}` : '-');
  const cursorStack = () => ui.getCursor?.() || null;
  function signature() {
    let s = `${hover}|${iconsLoaded}|${stackSig(cursorStack())}|`;
    for (const r of view.regions) {
      if (r.el && !r.el.isConnected) { needLayout = true; return 'relayout'; }
      if (r.type === 'slot') s += stackSig(r.el._stack) + ',';
      else if (r.type === 'check') s += r.el.checked ? '1' : '0';
      else if (r.type === 'range' || r.type === 'select') s += r.el.value + ',';
      else if (r.type === 'bar') s += Math.round(r.read() * 40) + (r.fire() ? 'f' : '') + ',';
      else if (r.type === 'jcard' || r.type === 'jimg') s += r.el.className + (r.img?.naturalWidth ? r.img.src.length : 0) + ',';
      else if (r.fn) s += r.label + ',';
      else s += r.el.textContent + (r.el.disabled ? 'd' : '') + ',';
    }
    if (ui.panelOpen === 'inventory') s += ui.root.querySelector('.prot')?.textContent;
    if (bview) for (const r of bview.regions) { if (!r.el.isConnected) { needLayout = true; return 'relayout'; } }
    return s;
  }

  // ---- drawing the panel ----
  function drawPanel() {
    const g = P.ctx, H = view.h, mc = view.style === 'mc';
    g.clearRect(0, 0, CW, H);
    if (mc) {
      rrect(g, 2, 2, CW - 4, H - 4, 22); g.fillStyle = '#c6c6c6'; g.fill();
      g.lineWidth = 4; g.strokeStyle = '#1b1b1b'; g.stroke();
      rrect(g, 8, 8, CW - 16, H - 16, 18); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.stroke();
    } else {
      rrect(g, 2, 2, CW - 4, H - 4, 26); g.fillStyle = 'rgba(18,14,34,0.95)'; g.fill();
      g.lineWidth = 3; g.strokeStyle = 'rgba(190,170,255,0.55)'; g.stroke();
    }
    for (const b of view.boxes) {
      rrect(g, b.x, b.y, b.w, b.h, 12); g.fillStyle = b.fill; g.fill();
      text(g, b.label, b.x + b.w / 2, b.y + b.h / 2 - 14, 28, '#d9d4ff', 'center');
      if (b.sub) text(g, fitText(g, b.sub, b.w - 10, 24), b.x + b.w / 2, b.y + b.h / 2 + 24, 24, '#9fe6ff', 'center');
    }
    for (const l of view.labels) text(g, l.maxW ? fitText(g, l.t, l.maxW, l.size) : l.t, l.x, l.y, l.size, l.color, l.align || 'left');
    view.regions.forEach((r, i) => {
      const hv = i === hover;
      if (r.type === 'bar') {
        rrect(g, r.x, r.y, r.w, r.h, 8); g.fillStyle = '#555'; g.fill();
        const f = Math.max(0, Math.min(1, r.read()));
        if (f > 0.01) { rrect(g, r.x, r.y, r.w * f, r.h, 8); g.fillStyle = '#ffd54a'; g.fill(); }
        text(g, r.fire() ? '🔥 burning' : 'needs fuel', r.x + r.w + 16, r.y + r.h / 2, 22, '#333', 'left');
      } else if (r.type === 'slot') drawSlot(g, r.x, r.y, r.w, r.el._stack, hv, r.hint ? r.el.dataset.hint : '', r.big);
      else if (r.type === 'jcard' || r.type === 'jimg') { // 📓 v27 B journal card / big picture
        rrect(g, r.x, r.y, r.w, r.h, 14);
        g.fillStyle = r.type === 'jimg' ? '#1a1426' : hv ? 'rgba(125,92,255,0.45)' : 'rgba(255,255,255,0.07)'; g.fill();
        if (r.sel) { g.lineWidth = 4; g.strokeStyle = '#ffd54a'; g.stroke(); }
        const ps = r.type === 'jimg' ? r.w : r.w - 24;
        if (r.img?.complete && r.img.naturalWidth) g.drawImage(r.img, r.x + (r.w - ps) / 2, r.y + (r.type === 'jimg' ? 0 : 8), ps, ps);
        if (r.type === 'jcard') {
          text(g, fitText(g, r.label, r.w - 10, 20), r.x + r.w / 2, r.y + r.h - 34, 20, r.unseen ? '#9a96aa' : '#ffffff', 'center');
          text(g, fitText(g, r.sub, r.w - 10, 17), r.x + r.w / 2, r.y + r.h - 12, 17, '#b9b0d6', 'center');
        }
      }
      else if (r.type === 'button') {
        const off = r.el?.disabled;
        rrect(g, r.x, r.y, r.w, r.h, 12);
        g.fillStyle = mc ? (hv ? '#a9b8ff' : off ? '#b0b0b0' : '#e2e2e2') : (hv ? '#7d5cff' : '#3a2f66');
        g.fill(); g.lineWidth = 3; g.strokeStyle = mc ? '#3f3f3f' : 'rgba(255,255,255,0.35)'; g.stroke();
        const size = r.h >= 70 ? 32 : 26;
        text(g, fitText(g, r.label, r.w - 20, size), r.x + r.w / 2, r.y + r.h / 2 + 1, size, mc ? (off ? '#666' : '#202020') : '#ffffff', 'center');
      } else {
        rrect(g, r.x, r.y, r.w, r.h, 12);
        g.fillStyle = hv ? 'rgba(125,92,255,0.35)' : 'rgba(255,255,255,0.06)'; g.fill();
        const lw = r.type === 'range' ? r.w * 0.48 : r.w - 130;
        text(g, fitText(g, r.label, lw - 16, 25, 600), r.x + 16, r.y + r.h / 2, 25, '#f1edff', 'left', 600);
        if (r.type === 'check') {
          const bx = r.x + r.w - 62, by = r.y + 12, bs = 36;
          rrect(g, bx, by, bs, bs, 8); g.fillStyle = r.el.checked ? '#6dff9e' : '#2a2346'; g.fill();
          g.lineWidth = 3; g.strokeStyle = '#cfc6ff'; g.stroke();
          if (r.el.checked) text(g, '✓', bx + bs / 2, by + bs / 2 + 1, 32, '#103018', 'center');
        } else if (r.type === 'select') {
          const opt = r.el.options[r.el.selectedIndex];
          text(g, `◀ ${strip(opt?.textContent)} ▶`, r.x + r.w - 20, r.y + r.h / 2, 25, '#ffd54a', 'right');
        } else {
          const min = +r.el.min || 0, max = +r.el.max || 1, v = +r.el.value, f = (v - min) / (max - min || 1);
          r.sx = r.x + r.w * 0.5; r.sw = r.w * 0.5 - 90;
          const sy = r.y + r.h / 2;
          rrect(g, r.sx, sy - 6, r.sw, 12, 6); g.fillStyle = '#2a2346'; g.fill();
          rrect(g, r.sx, sy - 6, Math.max(1, r.sw * f), 12, 6); g.fillStyle = '#9d84ff'; g.fill();
          g.beginPath(); g.arc(r.sx + r.sw * f, sy, 15, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
          const step = +r.el.step || 0.01;
          text(g, step >= 1 ? String(Math.round(v)) : max <= 1.01 ? Math.round(v * 100) + '%' : v.toFixed(2), r.x + r.w - 16, sy, 24, '#cfc6ff', 'right');
        }
      }
    });
    // bottom line: what's under the ray (rarity colour), what you're holding, or how to use it
    const hr = view.regions[hover], cs = cursorStack();
    let line = '', col = '#3f3f3f';
    if (hr?.type === 'slot' && hr.el._stack) { line = itemLine(hr.el._stack, game.inv); col = rarityOf(hr.el._stack.id); }
    else if (cs) { line = `✋ ${ITEMS[cs.id]?.name || cs.id}${cs.n > 1 ? ' ×' + cs.n : ''}`; col = rarityOf(cs.id); }
    else if (mc && view.regions.some((r) => r.type === 'slot')) line = 'Trigger: pick up / put  ·  Left grip + trigger: quick move';
    if (line) text(g, fitText(g, line, CW - 60, 26), CW / 2, H - 36, 26, col, 'center', 700, col === '#3f3f3f' ? 0 : 6);
    P.commit();
  }
  function bookSig() { let k = `${bhover}|`; for (const r of bview.regions) k += r.el.className + (r.el.querySelector?.('img')?.complete ? 1 : 0) + (r.el.querySelector?.('.rbn')?.textContent || '') + ','; return k; }
  function drawBook() {
    const g = B.ctx, H = bview.h;
    g.clearRect(0, 0, BW, H);
    rrect(g, 2, 2, BW - 4, H - 4, 22); g.fillStyle = '#c6c6c6'; g.fill();
    g.lineWidth = 4; g.strokeStyle = '#1b1b1b'; g.stroke();
    for (const l of bview.labels) text(g, l.maxW ? fitText(g, l.t, l.maxW, l.size) : l.t, l.x, l.y, l.size, l.color, l.align || 'left');
    bview.regions.forEach((r, i) => {
      const hv = i === bhover;
      if (r.type === 'tab') {
        const on = r.el.classList.contains('on');
        rrect(g, r.x, r.y, r.w, r.h, 12); g.fillStyle = on ? '#ffd54a' : hv ? '#a9b8ff' : '#e2e2e2'; g.fill();
        g.lineWidth = 3; g.strokeStyle = '#3f3f3f'; g.stroke();
        text(g, r.label, r.x + r.w / 2, r.y + r.h / 2 + 2, 34, '#202020', 'center');
      } else {
        drawSlot(g, r.x, r.y, r.w, null, false, '', false);
        const img = r.el.querySelector('img');
        if (img?.complete && img.naturalWidth) { g.imageSmoothingEnabled = false; const pad = 9; g.drawImage(img, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2); g.imageSmoothingEnabled = true; }
        const out = r.el.querySelector('img.rbo'); // 🔥 v29 Kiln: what it smelts into, small in the corner
        if (out?.complete && out.naturalWidth) { g.imageSmoothingEnabled = false; g.fillStyle = 'rgba(40,40,40,0.55)'; g.fillRect(r.x + r.w - 38, r.y + 3, 35, 35); g.drawImage(out, r.x + r.w - 36, r.y + 5, 31, 31); g.imageSmoothingEnabled = true; }
        const n = r.el.querySelector('.rbn')?.textContent;
        if (n) text(g, n, r.x + r.w - 5, r.y + r.h - 15, 26, '#fff', 'right', 700, 5);
        if (!r.el.classList.contains('can')) { g.fillStyle = 'rgba(70,70,70,0.55)'; g.fillRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6); }
        if (hv) { g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4); }
      }
    });
    const hr = bview.regions[bhover];
    if (hr?.type === 'recipe') {
      const lines = (hr.el.title || '').split('\n');
      text(g, fitText(g, lines[0] || '', BW - 40, 26), BW / 2, H - 52, 26, hr.el.classList.contains('can') ? '#1a5a1a' : '#3f3f3f', 'center');
      text(g, fitText(g, lines.slice(1).join('  '), BW - 30, 19, 600), BW / 2, H - 22, 19, '#333', 'center', 600);
    }
    B.commit();
  }

  let cursorSig = '';
  function drawCursor() {
    const cs = cursorStack();
    const sig = cs ? `${cs.id}:${cs.n}:${iconsLoaded}` : '';
    if (sig === cursorSig) return;
    cursorSig = sig;
    const g = C.ctx;
    g.clearRect(0, 0, 96, 96);
    if (cs) {
      const img = icon(cs.id);
      if (img) { g.imageSmoothingEnabled = !!ITEMS[cs.id]?.gun; const k = Math.min(80 / img.width, 80 / img.height); g.drawImage(img, 48 - img.width * k / 2, 48 - img.height * k / 2, img.width * k, img.height * k); g.imageSmoothingEnabled = true; }
      if (cs.n > 1) text(g, String(cs.n), 90, 78, 30, '#fff', 'right', 700, 6);
    }
    C.commit();
  }

  // ---- placing things in front of the head ----
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _f = new THREE.Vector3(), _m = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _o = new THREE.Vector3(), _e = new THREE.Euler();
  function setWorldPose(obj, pos, quat) {
    obj.parent.updateWorldMatrix(true, false);
    _m.copy(obj.parent.matrixWorld).invert();
    obj.position.copy(pos).applyMatrix4(_m);
    obj.parent.getWorldQuaternion(_pq);
    obj.quaternion.copy(_pq.invert().multiply(quat));
    obj.updateMatrixWorld(true);
  }
  function placePanel(camera) {
    camera.updateWorldMatrix(true, false);
    camera.getWorldPosition(_p);
    camera.getWorldDirection(_f);
    _f.y = 0;
    if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1);
    _f.normalize();
    _o.copy(_p).addScaledVector(_f, PANEL_DIST);
    _o.y -= 0.1 + Math.max(0, (view?.h || 800) * (PANEL_W / CW) - 1.3) * 0.3; // tall panels sit a bit lower
    const yaw0 = Math.atan2(-_f.x, -_f.z);
    if (bview) {
      // the pair is centred in front of you: the book on the left, angled towards you
      const wMain = PANEL_W, wBook = BW * (PANEL_W / CW), gap = 0.06;
      const aMain = (wBook + gap) / 2 / PANEL_DIST, aBook = (wMain + gap) / 2 / PANEL_DIST;
      const put = (mesh, a, h) => {
        const yaw = yaw0 + a;
        _o.set(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(PANEL_DIST).add(_p);
        _o.y = _p.y - 0.1 - Math.max(0, h * (PANEL_W / CW) - 1.3) * 0.3;
        _q.setFromEuler(_e.set(-0.08, yaw, 0, 'YXZ'));
        setWorldPose(mesh, _o, _q);
      };
      put(P.mesh, -aMain, view?.h || 800);
      put(B.mesh, aBook, bview.h);
      return;
    }
    _q.setFromEuler(_e.set(-0.08, yaw0, 0, 'YXZ'));
    setWorldPose(P.mesh, _o, _q);
  }

  function show() {
    shownKind = ui.panelOpen;
    hover = -1; drag = null;
    const root = pbody();
    mo.disconnect();
    if (root) mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    P.mesh.visible = true;
    layout();
    wantPlace = true;
  }
  function hide() {
    shownKind = null; view = null; hover = -1; drag = null;
    mo.disconnect();
    P.mesh.visible = false; C.mesh.visible = false; B.mesh.visible = false; bview = null; bhover = -1;
  }

  // ---- actions (always through the real DOM element) ----
  function setRange(r, px) {
    if (r.sx === undefined) return;
    const min = +r.el.min || 0, max = +r.el.max || 1, step = +r.el.step || 0.01;
    const f = Math.max(0, Math.min(1, (px - r.sx) / r.sw));
    const vs = String(+(Math.round((min + f * (max - min)) / step) * step).toFixed(5));
    if (r.el.value === vs) return;
    r.el.value = vs;
    r.el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function activate(r, px, shift, alt) {
    if (r.type === 'slot') r.el._click?.(!!alt, !!shift);
    else if (r.type === 'jcard') r.el.click();
    else if (r.type === 'button') { if (r.fn) r.fn(); else if (!r.el.disabled) r.el.click(); }
    else if (r.type === 'check') { r.el.checked = !r.el.checked; r.el.dispatchEvent(new Event('change', { bubbles: true })); }
    else if (r.type === 'select') {
      const n = r.el.options.length;
      r.el.selectedIndex = (r.el.selectedIndex + (px < r.x + r.w * 0.75 ? n - 1 : 1)) % n;
      r.el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (r.type === 'range') { setRange(r, px); drag = r; }
    lastSig = '';
  }

  // ================= wrist HUD =================
  const WW = 512, WH = 256;
  const wrist = new THREE.Group();
  wrist.name = 'vrWrist';
  const Wc = canvasMesh(WW, WH, 0.34 / WW, 999); // v30: 34 cm (was 26) // (under the floating panels, over everything else) // v25: bigger (26 cm) + always on top, crisp, never fogged
  Wc.mesh.material.depthTest = false;
  Wc.mesh.position.set(0, 0.02, 0);
  Wc.mesh.rotation.set(-Math.PI * 0.42, 0, 0); // lies on the back of the wrist, tilted towards your eyes
  wrist.add(Wc.mesh);
  const HB = { x: 12, y: 104, s: 50, gap: 4 };
  let wristSig = '', wristT = 0, wristHover = -1;
  function wristData() {
    const inv = game.inv, run = game.run, heldS = inv?.held, it = heldS && ITEMS[heldS.id];
    let ammo = null;
    if (it?.gun && GUNS[it.gun]) {
      const G = GUNS[it.gun], modes = G.modes || ['semi'];
      ammo = { loaded: heldS.loaded ?? 0, total: inv.count(G.ammo), mode: modes[(heldS.mode || 0) % modes.length] };
    }
    const now = run?.clock || 0;
    const fx = run ? Object.entries(game.effects || {}).map(([k, u]) => [k, Math.ceil(u - now)]).filter(([, s]) => s > 0) : [];
    return { v: run ? vitals() : null, day: run ? (run.stats?.nights ?? 0) + 1 : null, ammo, fx, heldS };
  }
  function drawWrist(d) {
    const g = Wc.ctx;
    g.clearRect(0, 0, WW, WH);
    rrect(g, 2, 2, WW - 4, WH - 4, 22); g.fillStyle = 'rgb(14,10,26)'; g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(190,170,255,0.6)'; g.stroke();
    if (d.v) {
      const hs = d.v.maxHp > 20 ? 1.2 : 2.2;
      pixelIcons(g, 14, 14, Math.ceil(d.v.hp), Math.min(40, d.v.maxHp), HEART, hs);
      pixelIcons(g, WW - 14 - Math.ceil(d.v.maxFood / 2) * (9 * 2.2 + 2), 14, Math.ceil(d.v.food), d.v.maxFood, FOOD, 2.2);
    }
    text(g, d.day ? `📅 Day ${d.day}` : '🏠 Hub', 16, 66, 28, '#ffe9a8', 'left');
    if (d.ammo) text(g, `🔫 ${d.ammo.loaded} / ${d.ammo.total}  ${d.ammo.mode.toUpperCase()}`, WW - 16, 66, 28, d.ammo.loaded ? '#ffffff' : '#ff7070', 'right');
    for (let i = 0; i < HOTBAR; i++) {
      const x = HB.x + i * (HB.s + HB.gap);
      drawSlot(g, x, HB.y, HB.s, game.inv?.slots[i], i === wristHover, '', false);
      if (i === game.inv?.sel) { g.lineWidth = 4; g.strokeStyle = '#ffd54a'; g.strokeRect(x - 1, HB.y - 1, HB.s + 2, HB.s + 2); }
    }
    let x = 16;
    if (d.heldS) {
      text(g, fitText(g, itemLine(d.heldS, game.inv), d.fx.length ? 230 : WW - 32, 24), x, 190, 24, rarityOf(d.heldS.id), 'left', 700, 5);
      x = d.fx.length ? 256 : WW;
    }
    for (const [k, s] of d.fx) {
      if (x > WW - 90) break;
      const lbl = `${FX_ICON[k] || '❓'} ${s}s`;
      g.font = `700 22px ${FONT}`;
      const w = g.measureText(lbl).width + 20;
      rrect(g, x, 172, w, 36, 18); g.fillStyle = 'rgba(160,110,255,0.35)'; g.fill();
      text(g, lbl, x + 10, 191, 22, '#fff', 'left');
      x += w + 6;
    }
    text(g, game.creative ? '🎨 CREATIVE' : 'A/B slot · Y bag · X menu', WW - 16, 232, 20, game.creative ? '#9ad0ff' : '#8a80b0', 'right');
    Wc.commit();
  }
  function updateWrist(dt) {
    // v30: checked every frame (cheap string), so A / B shows on the very next frame (was up to 0.1 s late)
    const d = wristData(), inv = game.inv;
    let sig = `${iconsLoaded}|${wristHover}|${inv?.sel}|${d.day}|${game.creative ? 1 : 0}|`;
    if (d.v) sig += `${Math.ceil(d.v.hp)}/${d.v.maxHp}/${Math.ceil(d.v.food)}|`;
    if (d.ammo) sig += `${d.ammo.loaded}/${d.ammo.total}/${d.ammo.mode}|`;
    sig += d.fx.map((f) => f.join(':')).join(',') + '|' + stackSig(d.heldS) + '|';
    for (let i = 0; i < HOTBAR; i++) sig += stackSig(inv?.slots[i]) + ',';
    if (sig === wristSig) return;
    wristSig = sig;
    drawWrist(d);
  }

  // ================= 🥽 v30: the BIG front hotbar (kid: "in the vr the hotbar inventory is still very small and laggy") ===
  // A curved strip low in front of you (chest / waist height, 0.7 m away, tilted to face your eyes) that lazily turns
  // with your head (only when you look more than 18° away). 9 slots of ~8 cm each + hearts / food / Day / ammo on top,
  // the held item + effects underneath. Settings (VR) → "Hotbar": big in front (default) or on the wrist.
  // Lag fixes: every slot is its OWN small canvas + texture (128×128), so changing the slot (A / B) redraws and uploads
  // just the 2 slots that changed, the same frame (no 0.1 s wait); icons are pre-scaled once per size and blitted; no
  // mipmaps (the strip is always seen at the same distance), so uploads are tiny.
  const FR = 0.7, FW = 0.8, FPX = 1024, FMPP = FW / FPX; // radius (m), arc width (m), virtual px across, metres per px
  const FS = { y0: 0, vitH: 52, slotY: 58, s: 106, gap: 8, x0: 3, botY: 172, botH: 60 };
  const front = new THREE.Group(); front.name = 'vrHotbar';
  const fMat = (tex) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
  // a piece of the cylinder around your head: x px [x0, x1], y px [y0, y1] of the 1024-wide strip
  function arcGeo(x0, x1, y0, y1) {
    const segs = Math.max(1, Math.ceil((x1 - x0) / 48)), pos = [], uv = [], idx = [];
    const H = 240 * FMPP;
    for (let i = 0; i <= segs; i++) {
      const px = x0 + (x1 - x0) * (i / segs), a = (px - FPX / 2) * FMPP / FR;
      for (const [py, v] of [[y0, 1], [y1, 0]]) { pos.push(FR * Math.sin(a), H / 2 - py * FMPP, -FR * Math.cos(a)); uv.push(i / segs, v); }
    }
    for (let i = 0; i < segs; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  function frontPiece(w, h, x0, x1, y0, y1, order) {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const mesh = new THREE.Mesh(arcGeo(x0, x1, y0, y1), fMat(tex));
    mesh.renderOrder = order; mesh.frustumCulled = false;
    front.add(mesh);
    return { canvas, ctx: canvas.getContext('2d'), tex, mesh, sig: '' };
  }
  // the dark backing behind everything (drawn once)
  const fBack = frontPiece(256, 64, 0, FPX, -6, 240, 996);
  { const g = fBack.ctx; rrect(g, 2, 2, 252, 60, 14); g.fillStyle = 'rgba(14,10,26,0.72)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(190,170,255,0.45)'; g.stroke(); fBack.tex.needsUpdate = true; }
  const fVit = frontPiece(1024, 64, 0, FPX, FS.y0, FS.y0 + FS.vitH, 997);
  const fBot = frontPiece(1024, 64, 0, FPX, FS.botY, FS.botY + FS.botH, 997);
  const fSlots = [];
  for (let i = 0; i < HOTBAR; i++) {
    const x = FS.x0 + i * (FS.s + FS.gap);
    const p = frontPiece(128, 128, x, x + FS.s, FS.slotY, FS.slotY + FS.s, 998);
    p.mesh.userData.hotbarSlot = i;
    fSlots.push(p);
  }
  // icons pre-scaled once per (id, size): a plain 1:1 blit every redraw
  const scaled = new Map();
  function scaledIcon(id, size) {
    const img = icon(id);
    if (!img) return null;
    const key = id + '|' + size + '|' + img.src.length;
    let c = scaled.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = size;
      const g = c.getContext('2d'), it = ITEMS[id];
      g.imageSmoothingEnabled = !!it?.gun;
      const k = Math.min(size / img.width, size / img.height);
      g.drawImage(img, (size - img.width * k) / 2, (size - img.height * k) / 2, img.width * k, img.height * k);
      scaled.set(key, c);
    }
    return c;
  }
  function drawFrontSlot(p, i, stack, sel, hov) {
    const g = p.ctx, s = 128;
    g.clearRect(0, 0, s, s);
    g.fillStyle = sel ? '#ffd54a' : '#262033'; rrect(g, 0, 0, s, s, 14); g.fill();
    g.fillStyle = sel ? '#c9b48a' : '#7d7d86'; rrect(g, sel ? 7 : 4, sel ? 7 : 4, s - (sel ? 14 : 8), s - (sel ? 14 : 8), 10); g.fill();
    if (stack) {
      const it = ITEMS[stack.id], ic = scaledIcon(stack.id, 92);
      if (ic) g.drawImage(ic, 18, 14);
      else text(g, (it?.name || stack.id).slice(0, 3), s / 2, s / 2, 34, '#fff', 'center', 700, 4);
      const n = it?.gun ? stack.loaded : stack.n > 1 ? stack.n : '';
      if (n !== '' && n !== undefined && n !== null) text(g, String(n), s - 10, s - 24, 40, '#fff', 'right', 700, 7);
      let f = null, col = '#6fdc6f';
      if (it?.gun && GUNS[it.gun]) f = (stack.loaded ?? 0) / GUNS[it.gun].mag;
      else if (it?.maxDur) { f = (stack.dur ?? it.maxDur) / it.maxDur; col = f > 0.5 ? '#6fdc6f' : f > 0.2 ? '#ffd54a' : '#ff5a5a'; }
      if (f !== null) { g.fillStyle = '#111'; g.fillRect(14, s - 14, s - 28, 6); g.fillStyle = col; g.fillRect(14, s - 14, (s - 28) * Math.max(0, Math.min(1, f)), 6); }
    }
    text(g, String(i + 1), 12, 18, 20, sel ? '#3a2a00' : '#d8d4e8', 'left', 700);
    if (hov) { g.fillStyle = 'rgba(255,255,255,0.35)'; rrect(g, 4, 4, s - 8, s - 8, 10); g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); }
    p.tex.needsUpdate = true; frontStats.uploads++; frontStats.px += s * s;
  }
  function drawFrontVitals(d) {
    const g = fVit.ctx;
    g.clearRect(0, 0, 1024, 64);
    if (d.v) {
      const hs = d.v.maxHp > 20 ? 2 : 3.4;
      pixelIcons(g, 10, 6, Math.ceil(d.v.hp), Math.min(40, d.v.maxHp), HEART, hs);
      const fw = Math.ceil(d.v.maxFood / 2) * (9 * 3.4 + 2);
      pixelIcons(g, 1024 - 10 - fw, 6, Math.ceil(d.v.food), d.v.maxFood, FOOD, 3.4);
    }
    text(g, d.day ? `Day ${d.day}` : 'Hub', 512, 32, 36, '#ffe9a8', 'center', 700, 6);
    if (d.ammo) text(g, `${d.ammo.loaded}/${d.ammo.total} ${d.ammo.mode.toUpperCase()}`, 680, 32, 30, d.ammo.loaded ? '#fff' : '#ff7070', 'center', 700, 6);
    fVit.tex.needsUpdate = true; frontStats.uploads++; frontStats.px += 1024 * 64;
  }
  function drawFrontBottom(d) {
    const g = fBot.ctx;
    g.clearRect(0, 0, 1024, 64);
    let x = 14;
    if (d.heldS) {
      const s = fitText(g, itemLine(d.heldS, game.inv), d.fx.length ? 520 : 760, 34);
      text(g, s, x, 32, 34, rarityOf(d.heldS.id), 'left', 700, 6);
      g.font = `700 34px ${FONT}`; x += g.measureText(s).width + 24;
    }
    for (const [k, s] of d.fx) {
      if (x > 800) break;
      const lbl = `${FX_ICON[k] || '❓'} ${s}s`;
      g.font = `700 28px ${FONT}`;
      const w = g.measureText(lbl).width + 24;
      rrect(g, x, 8, w, 48, 24); g.fillStyle = 'rgba(160,110,255,0.45)'; g.fill();
      text(g, lbl, x + 12, 33, 28, '#fff', 'left');
      x += w + 8;
    }
    text(g, game.creative ? 'CREATIVE' : 'A ▶  B ◀', 1010, 32, 26, game.creative ? '#9ad0ff' : '#a89fd0', 'right', 700, 5);
    fBot.tex.needsUpdate = true; frontStats.uploads++; frontStats.px += 1024 * 64;
  }
  const frontStats = { uploads: 0, px: 0, ms: 0 };
  let frontHover = -1, frontYaw = null, frontTurning = false;
  const frontOn = () => (opts.hotbarMode ? opts.hotbarMode() : 'front') !== 'wrist';
  function updateFront(dt, camera) {
    const t0 = performance.now();
    const inv = game.inv, d = wristData();
    for (let i = 0; i < HOTBAR; i++) {
      const st = inv?.slots[i], sel = i === inv?.sel, hov = i === frontHover;
      const sig = `${stackSig(st)}|${sel ? 1 : 0}|${hov ? 1 : 0}|${st && icon(st.id) ? 1 : 0}`;
      if (sig !== fSlots[i].sig) { fSlots[i].sig = sig; drawFrontSlot(fSlots[i], i, st, sel, hov); }
    }
    let vs = `${d.day}|`;
    if (d.v) vs += `${Math.ceil(d.v.hp)}/${d.v.maxHp}/${Math.ceil(d.v.food)}/${d.v.maxFood}|`;
    if (d.ammo) vs += `${d.ammo.loaded}/${d.ammo.total}/${d.ammo.mode}`;
    if (vs !== fVit.sig) { fVit.sig = vs; drawFrontVitals(d); }
    const bs = `${stackSig(d.heldS)}|${d.fx.map((f) => f.join(':')).join(',')}|${game.creative ? 1 : 0}`;
    if (bs !== fBot.sig) { fBot.sig = bs; drawFrontBottom(d); }
    // follow the head: position every frame (no swimming), yaw only when you look away (comfort)
    if (camera) {
      if (front.parent !== parent) parent.add(front);
      camera.updateWorldMatrix(true, false);
      camera.getWorldPosition(_p); camera.getWorldQuaternion(_q);
      parent.updateWorldMatrix(true, false);
      parent.getWorldQuaternion(_pq);
      _q.premultiply(_pq.invert());
      _f.set(0, 0, -1).applyQuaternion(_q);
      const yaw = Math.atan2(-_f.x, -_f.z);
      if (frontYaw === null) frontYaw = yaw;
      let diff = Math.atan2(Math.sin(yaw - frontYaw), Math.cos(yaw - frontYaw));
      if (Math.abs(diff) > 0.32) frontTurning = true;
      if (frontTurning) { frontYaw += diff * (1 - Math.exp(-dt * 5)); if (Math.abs(diff) < 0.03) frontTurning = false; }
      _m.copy(parent.matrixWorld).invert();
      front.position.copy(_p).applyMatrix4(_m);
      front.rotation.set(-0.62, frontYaw, 0, 'YXZ'); // 35° down: chest / waist height, facing your eyes
      front.visible = true;
    }
    frontStats.ms += performance.now() - t0;
  }

  // ================= toasts, item name, subtitle, hint =================
  const TW = 720, TH = 84, TM = 0.5 / TW;
  const bar = () => { const t = canvasMesh(TW, TH, TM, 1003); t.mesh.visible = false; t.life = 0; parent.add(t.mesh); return t; };
  const toastPool = [bar(), bar(), bar()], toasts = [];
  const lines = { item: bar(), sub: bar(), hint: bar() }; // fixed rows under the toasts
  let hintText = null;
  function paintBar(t, s, border, size = 30, italic = false, color = '#fff') {
    const g = t.ctx;
    g.clearRect(0, 0, TW, TH);
    rrect(g, 3, 3, TW - 6, TH - 6, 22); g.fillStyle = 'rgba(14,10,26,0.88)'; g.fill();
    if (border) { g.lineWidth = 4; g.strokeStyle = border; g.stroke(); }
    const w = italic ? 500 : 700;
    const str = fitText(g, s, TW - 40, size, w);
    g.font = `${italic ? 'italic ' : ''}${w} ${size}px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
    g.fillText(str, TW / 2, TH / 2 + 1);
    t.commit();
  }
  function showLine(t, s, life, border, size, italic, color) {
    s = strip(s);
    if (!s) return;
    paintBar(t, s, border, size, italic, color);
    t.life = life; t.mesh.visible = true; t.mesh.material.opacity = 1;
  }
  const follow = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), init: false };
  const ROW = 0.072;
  function placeBar(t, y) {
    _o.set(0, y, -1.3).applyQuaternion(follow.quat).add(follow.pos);
    setWorldPose(t.mesh, _o, follow.quat);
  }

  // the region under the ray; if none, the nearest slot / recipe within ~half a slot (v25: easier to hit)
  function findRegion(v, px, py) {
    const i = v.regions.findIndex((r) => r.type !== 'bar' && r.type !== 'jimg' && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
    if (i >= 0) return i;
    let best = -1, bd = S * 0.55;
    v.regions.forEach((r, j) => {
      if (r.type !== 'slot' && r.type !== 'recipe' && r.type !== 'tab') return;
      const dx = Math.max(r.x - px, 0, px - (r.x + r.w)), dy = Math.max(r.y - py, 0, py - (r.y + r.h)), d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; best = j; }
    });
    return best;
  }
  // ================= public =================
  const api = {
    wrist, wristMesh: Wc.mesh, panelMesh: P.mesh,
    hotbar: front, hotbarMesh: fSlots[0].mesh, hotbarSlots: fSlots.map((f) => f.mesh), _frontStats: frontStats,
    get isOpen() { return !!shownKind && P.mesh.visible; },
    get busy() { return busy; },
    _view: () => view, // (tests)
    _bview: () => bview, // (tests)
    _bookPoint(i) { const r = bview?.regions[i]; if (!r) return null; return B.mesh.localToWorld(new THREE.Vector3((r.x + r.w / 2) / BW - 0.5, 0.5 - (r.y + r.h / 2) / bview.h, 0)); },
    _regionPoint(i) { const r = view?.regions[i]; if (!r) return null; return P.mesh.localToWorld(new THREE.Vector3((r.x + r.w / 2) / CW - 0.5, 0.5 - (r.y + r.h / 2) / view.h, 0)); },
    open(kind, data) {
      const MAP = { bag: 'inventory', craft: 'craft', chest: 'chest', settings: 'settings' };
      if (kind === 'pause') openPause();
      else ui.openPanel(MAP[kind] || kind, data);
      if (ui.panelOpen) show();
    },
    close() { if (ui.panelOpen) ui.closePanel(); hide(); },
    pointer(ray, pressed, shift = false, alt = false) {
      const edge = pressed && !held, altEdge = alt && !api._alt;
      held = pressed; api._alt = alt;
      if (!pressed) drag = null;
      const targets = [];
      if (P.mesh.visible && view) targets.push(P.mesh);
      if (B.mesh.visible && bview) targets.push(B.mesh);
      if (Wc.mesh.visible && wrist.parent) targets.push(Wc.mesh);
      if (front.parent && front.visible) for (const f of fSlots) targets.push(f.mesh);
      const hit = targets.length ? ray.intersectObjects(targets, false)[0] : null;
      let h = -1, wh = -1;
      if (hit && hit.object === P.mesh && hit.uv) {
        const px = hit.uv.x * CW, py = (1 - hit.uv.y) * view.h;
        h = findRegion(view, px, py);
        if (drag && pressed) setRange(drag, px);
        else if (edge && h >= 0) activate(view.regions[h], px, shift, false);
        else if (altEdge && h >= 0 && view.regions[h].type === 'slot') activate(view.regions[h], px, false, true); // right grip = right-click
        // the held stack floats just in front of the panel at the ray
        P.mesh.getWorldQuaternion(_q);
        _f.set(0, 0, 1).applyQuaternion(_q);
        _p.copy(hit.point).addScaledVector(_f, 0.02).add(_o.set(0.03, -0.03, 0).applyQuaternion(_q));
        C.mesh.visible = !!cursorSig;
        if (C.mesh.visible) setWorldPose(C.mesh, _p, _q);
      } else C.mesh.visible = false;
      let bh = -1;
      if (hit && hit.object === B.mesh && hit.uv && bview) {
        const px = hit.uv.x * BW, py = (1 - hit.uv.y) * bview.h;
        bh = findRegion(bview, px, py);
        if (edge && bh >= 0) {
          const r = bview.regions[bh];
          if (r.type === 'tab') r.el.click();
          else r.el.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: !!shift }));
          bLastSig = ''; lastSig = '';
        }
      }
      if (bh !== bhover) { bhover = bh; if (bh >= 0) buzz(0.12, 12); }
      if (hit && hit.object === Wc.mesh && hit.uv) {
        const px = hit.uv.x * WW, py = (1 - hit.uv.y) * WH;
        if (py >= HB.y && py <= HB.y + HB.s) { const i = Math.floor((px - HB.x) / (HB.s + HB.gap)); if (i >= 0 && i < HOTBAR) wh = i; }
        if (edge && wh >= 0 && game.inv) { game.inv.sel = wh; game.inv.changed(); }
      }
      let fh = -1;
      if (hit && hit.object.userData.hotbarSlot !== undefined) {
        fh = hit.object.userData.hotbarSlot;
        if (edge && game.inv) { game.inv.sel = fh; game.inv.changed(); }
      }
      if (fh !== frontHover) { frontHover = fh; if (fh >= 0) buzz(0.1, 10); }
      if (fh >= 0) wh = fh; // counts as "on the hotbar" (busy, no mining)
      if (h !== hover && h >= 0) buzz(0.12, 12); // a little tick on each new slot
      hover = h;
      if (fh < 0 && wh !== wristHover) { wristHover = wh; if (wh >= 0) buzz(0.1, 10); }
      busy = (!!hit && (hit.object === P.mesh || hit.object === B.mesh)) || wh >= 0;
      return { hit: !!hit && (hit.object === P.mesh || hit.object === B.mesh || wh >= 0), distance: hit ? hit.distance : Infinity, point: hit ? hit.point : null };
    },
    toast(t, color) {
      if (!strip(t)) return;
      let m = toastPool.find((x) => !toasts.includes(x));
      if (!m) m = toasts.shift();
      showLine(m, t, 3.2, color || 'rgba(190,170,255,0.7)', 30);
      toasts.push(m);
    },
    subtitle(t) { showLine(lines.sub, t, 4, null, 28, true, '#e8e4ff'); },
    itemName(t, color) { showLine(lines.item, t, 2, null, 30, false, color || '#fff'); },
    hint(t) {
      const s = t ? strip(t).replace(/^E /, 'Left trigger: ') : null;
      if (s === hintText) return;
      hintText = s;
      if (!s) { lines.hint.life = Math.min(lines.hint.life, 0.3); return; }
      paintBar(lines.hint, s, 'rgba(255,213,74,0.6)', 26, false, '#ffe9a8');
      lines.hint.life = Infinity; lines.hint.mesh.visible = true; lines.hint.mesh.material.opacity = 1;
    },
    update(dt, camera) {
      dt = Math.max(0, Math.min(0.1, dt || 0));
      // mirror the HTML panel
      if (ui.panelOpen !== shownKind) { if (ui.panelOpen && pbody()) show(); else hide(); }
      if (shownKind) {
        if (domDirty) { domDirty = false; if (view && shapeKey() !== view.key) needLayout = true; }
        if (needLayout) layout();
        if (wantPlace && camera) { placePanel(camera); wantPlace = false; }
        sigT -= dt;
        if (view && sigT <= 0) {
          sigT = 1 / 20;
          const sig = signature();
          if (needLayout) layout(); // drawn on the next tick
          else if (sig !== lastSig) { lastSig = sig; drawPanel(); }
        }
        drawCursor();
        if (bview && B.mesh.visible) { const k = bookSig(); if (k !== bLastSig) { bLastSig = k; drawBook(); } }
      }
      if (frontOn()) { Wc.mesh.visible = false; updateFront(dt, camera); }
      else { if (front.parent) front.removeFromParent(); frontYaw = null; Wc.mesh.visible = true; updateWrist(dt); }
      // toasts + lines float low in your view and lazily follow your head
      const all = [...toasts, lines.item, lines.sub, lines.hint];
      const any = all.some((t) => t.mesh.visible);
      if (any && camera) {
        camera.updateWorldMatrix(true, false);
        camera.getWorldPosition(_p);
        camera.getWorldQuaternion(_q);
        const k = follow.init ? 1 - Math.exp(-dt * 5) : 1;
        follow.init = true;
        follow.pos.lerp(_p, k);
        follow.quat.slerp(_q, k);
        let y = -0.42;
        for (const t of [lines.hint, lines.sub, lines.item]) if (t.mesh.visible) { placeBar(t, y); y += ROW; }
        for (let i = toasts.length - 1; i >= 0; i--) { placeBar(toasts[i], y); y += ROW; }
        for (const t of all) {
          if (!t.mesh.visible) continue;
          t.life -= dt;
          t.mesh.material.opacity = Math.min(1, t.life / 0.6);
          if (t.life <= 0) t.mesh.visible = false;
        }
        for (let i = toasts.length - 1; i >= 0; i--) if (toasts[i].life <= 0) toasts.splice(i, 1);
      } else if (!any) follow.init = false;
    },
    hideAll() {
      hide();
      for (const t of [...toastPool, ...Object.values(lines)]) { t.mesh.visible = false; t.life = 0; }
      toasts.length = 0; hintText = null; busy = false; wristHover = -1;
      wrist.removeFromParent();
      front.removeFromParent(); frontYaw = null; frontHover = -1;
    },
    dispose() {
      api.hideAll();
      for (const t of [P, C, Wc, ...toastPool, ...Object.values(lines)]) t.dispose();
      for (const f of [fBack, fVit, fBot, ...fSlots]) { f.tex.dispose(); f.mesh.material.dispose(); f.mesh.geometry.dispose(); }
    },
  };
  return api;
}

// ---------- 🧪 PC test hook: game.dev.vrPanels(kind) ----------
// Shows the VR panels in front of the normal (flat) camera so they can be checked + screenshotted without a headset.
export function makeVRPanelsDevHook({ vrp, game, camera, scene, ui }) {
  let on = false, last = 0, down = false, shift = false, alt = false;
  const rc = new THREE.Raycaster(), ndc = new THREE.Vector2(9, 9);
  const st = document.createElement('style');
  // a see-through cover so the mouse acts only as the "controller ray" (no pointer lock, no mining)
  const shield = document.createElement('div');
  shield.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:transparent;cursor:crosshair';
  shield.addEventListener('contextmenu', (e) => e.preventDefault());
  st.textContent = 'body.vrpanels-dev #panel, body.vrpanels-dev #cursorstack, body.vrpanels-dev #itemtip { opacity: 0 !important; pointer-events: none !important; }';
  function start() {
    if (on) return;
    on = true;
    document.head.appendChild(st); document.body.appendChild(shield);
    document.body.classList.add('vrpanels-dev');
    if (!camera.parent) scene.add(camera);
    camera.add(vrp.wrist); // the wrist sits bottom-left of the screen, facing you
    vrp.wrist.position.set(-0.3, -0.15, -0.45);
    vrp.wristMesh.position.set(0, 0, 0); vrp.wristMesh.rotation.set(0, 0, 0);
    vrp.wristMesh.material.depthTest = false;
    addEventListener('mousemove', move); addEventListener('mousedown', press); addEventListener('mouseup', release);
    requestAnimationFrame(tick);
  }
  function stop() {
    on = false;
    document.body.classList.remove('vrpanels-dev'); st.remove(); shield.remove();
    removeEventListener('mousemove', move); removeEventListener('mousedown', press); removeEventListener('mouseup', release);
    vrp.wristMesh.position.set(0, 0.03, 0.07); vrp.wristMesh.rotation.set(-Math.PI * 0.42, 0, 0); vrp.wristMesh.material.depthTest = true;
    vrp.hideAll();
  }
  const move = (e) => ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  const press = (e) => { if (e.button === 2) alt = true; else { down = true; shift = e.shiftKey; } };
  const release = (e) => { if (e.button === 2) alt = false; else down = false; };
  function tick(t) {
    if (!on) return;
    const dt = last ? (t - last) / 1000 : 0.016;
    last = t;
    camera.updateMatrixWorld(true);
    rc.setFromCamera(ndc, camera);
    vrp.pointer(rc, down, shift, alt);
    vrp.update(dt, camera);
    requestAnimationFrame(tick);
  }
  const fn = (kind = 'bag', data) => {
    if (kind === 'off') { stop(); return; }
    start();
    if (kind === 'close') vrp.close();
    else if (kind === 'toast') {
      vrp.toast('🔫 You made a Vex-9 Pistol!', '#ffd54a');
      vrp.toast('💎 +12 gems!', '#2fd6c8');
      vrp.itemName('Ranger-7 Rifle · 5.56 · 30/90', '#ff9a3a');
      vrp.subtitle('You hear knocking…');
      vrp.hint('E Open Chest');
    } else if (kind === 'chest' && !data) vrp.open('chest', { items: fn.demoChest ||= [{ id: 'cobble', n: 32 }, { id: 'torch', n: 8 }, null, { id: 'bread', n: 3 }, ...Array(23).fill(null)], title: '📦 Loot Crate (demo)' });
    else if (kind === 'kiln' && !data) vrp.open('kiln', { kiln: fn.demoKiln ||= { in: { id: 'rawIron', n: 5 }, fuel: { id: 'sootLump', n: 3 }, out: null, prog: 0.4, burn: 1 } });
    else if (kind) vrp.open(kind, data);
    // put the panel in front of the camera now (the next update would do it too)
    vrp.update(0, camera);
    return vrp;
  };
  fn.ndc = ndc;
  fn.api = vrp;
  fn.isOn = () => on;
  return fn;
}
