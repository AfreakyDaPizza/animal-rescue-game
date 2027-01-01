// 🎒 背包 Inventory（小朋友 Issue #10）：撳 ` 掣（或者 🎒 掣）開
// 三個分頁：
//   🐉 Animals：魔法／Halloween／寶箱／Fuse 寵物（唔係真嘅動物）
//   🐼 Endangered Animals：真嘅動物（src/data/animals.js ANIMALS 入面、唔係 magical）——救返嚟等繁殖機嘅 + 呢啲品種嘅寵物
//   ⚙️ Gears：道具（src/data/gears.js），例如 🔮 Halloween Shard、☄️ Meteoric Shard、🧰 寶箱（chests.js：撳 Open／快捷欄撳 E 開箱）
// 電腦：用滑鼠拖格仔落面板底嘅快捷欄（1–0）；手機：撳一格，再撳快捷欄一格
// 用 Shard：揀咗佢（Gears 分頁撳 Use，或者快捷欄揀咗撳 E）→ 跳去 Animals 分頁「揀一隻寵物變異」→ 撳寵物 → 變！
// 🎒 背包 v3（Issue #33，小朋友：「change the inventroy in the main hub」，要好似 Snowy Bunker 個背包咁）：
//   Minecraft 款格仔（框 = 稀有度顏色）、右邊資料卡（滑鼠指住／撳咗就顯示）、🔍 搵、🔃 排序、面板底自己一行快捷欄（拖入拖出／撳兩下）

import { state, save, markNewPets } from './state.js';
import { short as fmt } from './format.js';
import { ANIMALS, findAnimal, kgOf, formatKg, itemMoney, sizeText, mutationInfo, mutationList, applyMutation } from './data/animals.js';
import { rarityInfo } from './data/balance.js';
import { GEARS, gearInfo, gearStacks, takeGear, isChestGear, isToolGear } from './data/gears.js';
import { WEAPONS } from './data/weapons.js';
import { extraPanels, panelKind, hotbarItems, hotbarToolCount, assignHotbar, clearHotbar, hotbarHooks, uidOf, popup, announce, selectSlot } from './hud.js';
import { petPic } from './animalPics.js';
import { gearPic, gearIcon } from './gearArt.js'; // 💎 Shard 圖示
import { playMutationFx, playSaddleFx } from './mutateFx.js'; // ✨ 變異動畫（小朋友 2026-11-03）；🐎 放馬鞍動畫（Issue #16）

const $ = (id) => document.getElementById(id);

// 分類規則：品種喺 ANIMALS（真動物 list）而且唔係 magical（Enchanted Kingdom 嗰啲）= Endangered；其他 = Animals
export function isEndangered(item) {
  const a = findAnimal(item.name);
  return !!a && ANIMALS.includes(a) && !a.magical;
}

let tab = 'animals';
let mutateWith = null; // 用緊邊種 Gear（揀寵物變異模式）
let picked = null; // 手機：撳咗邊格（再撳一格快捷欄就放落去）
let burst = null; // 啱啱變異咗嘅寵物（格仔閃一閃）：{ pet, color }
let win = null; // 啱啱變異完：面板頂嘅大字（announce 俾面板遮住）
let ctx = null;
let query = ''; // 🔍 搵
let focusKey = null; // 資料卡顯示緊邊樣（滑鼠指住／撳咗）
const SORTS = [
  ['money', '💰 Money'],
  ['rarity', '⭐ Rarity'],
  ['kg', '⚖️ Weight'],
  ['name', '🔤 A-Z'],
];
let sortBy = 'money';
try {
  sortBy = SORTS.some(([id]) => id === localStorage.getItem('animal-rescue-inv-sort')) ? localStorage.getItem('animal-rescue-inv-sort') : 'money';
} catch {
  /* 冇 localStorage：用預設 */
}

const RARITY_RANK = (name) => ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Eternal', 'Divine'].indexOf(name || 'Common');

// 背包入面每樣嘢：{ kind, key, item, onPlot }
function petEntries(endangered) {
  return [
    ...(endangered ? state.borrowed.map((item) => ({ kind: 'rescued', key: `res:${uidOf(item)}`, item })) : []),
    ...state.pets.filter((p) => isEndangered(p) === endangered).map((item) => ({ kind: 'pet', key: `pet:${uidOf(item)}`, item, onPlot: !!item.onPlot })),
  ];
}
const gearEntries = () => gearStacks().map(({ type, count }) => ({ kind: 'gear', key: `gear:${type}`, type, count, item: { name: gearInfo(type).name, rarity: gearInfo(type).rarity } }));

// 🔃 排序 + 🔍 搵（名、稀有度、變異名都搵到）
function sorted(list) {
  const money = (e) => (e.kind === 'gear' ? e.count : itemMoney(e.item));
  const kg = (e) => (e.kind === 'gear' ? e.count : kgOf(e.item));
  const cmp = {
    money: (a, b) => money(b) - money(a),
    rarity: (a, b) => RARITY_RANK(b.item.rarity) - RARITY_RANK(a.item.rarity) || money(b) - money(a),
    kg: (a, b) => kg(b) - kg(a),
    name: (a, b) => a.item.name.localeCompare(b.item.name) || money(b) - money(a),
  }[sortBy];
  return [...list].sort(cmp);
}
function matches(e) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const words = [e.item.name, e.item.rarity || 'Common', ...(e.kind === 'gear' ? [] : mutationList(e.item).map((m) => mutationInfo(m).name)), e.onPlot ? 'zoo' : '', e.kind === 'rescued' ? 'rescued' : ''];
  return words.join(' ').toLowerCase().includes(q);
}

function slotOf(key) {
  const i = hotbarItems().findIndex((e) => e?.key === key);
  return i < 0 ? null : i;
}
const slotNum = (i) => (i + 1) % 10;

function sparks(color) {
  return `<div class="inv-sparks">${Array.from({ length: 14 }, (_, i) => `<span style="--a:${(i / 14) * 360}deg;--c:${color}">✦</span>`).join('')}</div>`;
}

const mutChips = (p) => mutationList(p).map((m) => `<span class="inv-mut" style="--m:${mutationInfo(m).color}">${mutationInfo(m).emoji} ${mutationInfo(m).name} <small>x${mutationInfo(m).money}</small></span>`).join('');
const colorOf = (e) => (e.kind === 'gear' ? gearInfo(e.type).color : rarityInfo(e.item.rarity).color);
const whereOf = (e) => (e.kind === 'rescued' ? '💗 Rescued - put me in a Happy Machine!' : e.item.needsMachine ? '⚙️ NEW pet! Put me in a Happy Machine first, then I can go in your Safety Zoo.' : e.onPlot ? '🌿 In your Safety Zoo' : '🎒 In your backpack');

// ---- 一格（Minecraft 款）----
function cellHtml(e) {
  const slot = slotOf(e.key);
  const g = mutateWith && gearInfo(mutateWith);
  const pet = e.kind !== 'gear';
  const canMutate = g && e.kind === 'pet' && g.canUse(e.item);
  const draggable = !mutateWith && !e.onPlot;
  const cls = [
    'inv-cell inv-card',
    e.kind === 'gear' ? 'inv-gear' : '',
    e.onPlot ? 'equipped' : '',
    draggable ? 'inv-drag' : '',
    picked === e.key ? 'inv-picked' : '',
    focusKey === e.key ? 'inv-focus' : '',
    g ? (canMutate ? 'inv-can-mutate' : 'inv-no-mutate') : '',
    pet && burst?.pet === e.item ? 'inv-burst' : '',
    RARITY_RANK(e.item.rarity) >= 3 ? 'shiny' : '',
  ].join(' ');
  const muts = pet ? mutationList(e.item).slice(0, 3).map((m) => mutationInfo(m).emoji).join('') : '';
  return `<div class="${cls}" data-key="${e.key}" style="--rc:${colorOf(e)}" title="${e.item.name}">
    ${pet && burst?.pet === e.item ? sparks(burst.color) : ''}
    ${slot !== null ? `<span class="inv-slot-num">${slotNum(slot)}</span>` : ''}
    ${e.onPlot ? '<span class="inv-where-badge">🌿</span>' : e.kind === 'rescued' ? '<span class="inv-where-badge">💗</span>' : e.item.needsMachine ? '<span class="inv-where-badge" title="Needs Happy Machine">⚙️</span>' : ''}
    <div class="inv-pic">${e.kind === 'gear' ? gearIcon(e.type) : petPic(e.item.name, { rarity: e.item.rarity })}</div>
    ${muts ? `<span class="inv-muts">${muts}</span>` : ''}
    ${e.item.sizeMul && e.item.sizeMul !== 1 ? `<span class="inv-size">${e.item.sizeMul > 1 ? 'BIG' : 'tiny'}</span>` : ''}
    ${e.kind === 'gear' ? `<span class="inv-count">${e.count}</span>` : `<span class="inv-cash">$${fmt(itemMoney(e.item))}</span>`}
  </div>`;
}

// ---- 右邊資料卡（滑鼠指住／撳咗嗰樣）----
function infoHtml(e) {
  if (!e) return '<div class="inv-info-empty"><span>👆</span><p>Point at (or tap) something to see all about it!</p></div>';
  const slot = slotOf(e.key);
  const inBar = slot !== null && slot >= hotbarToolCount() ? `<button class="inv-btn" data-inv="unbar" data-slot="${slot}">✖ Take off slot ${slotNum(slot)}</button>` : '';
  if (e.kind === 'gear') {
    const g = gearInfo(e.type);
    return `<div class="inv-info-card" style="--rc:${g.color}">
      <div class="inv-info-pic">${gearPic(e.type)}</div>
      <b class="inv-info-name">${g.name}</b>
      <div class="inv-tags"><span class="inv-rar">${g.rarity} Gear</span><span class="inv-mut" style="--m:#fff">× ${e.count}</span></div>
      <p class="inv-desc">${g.desc()}</p>${g.where ? `<p class="inv-where">${g.where}</p>` : ''}
      ${slot !== null ? `<p class="inv-in-slot">⌨️ In hotbar slot <b>${slotNum(slot)}</b></p>` : ''}
      <div class="inv-actions">
        <button class="inv-btn go" data-inv="use" data-type="${e.type}">${g.chest ? '🧰 Open' : g.tool ? '✋ Hold it' : g.ride ? '🐎 Use' : '✨ Use'}</button>
        ${slot === null ? `<button class="inv-btn" data-inv="bar" data-key="${e.key}">⬇️ Put in hotbar</button>` : inBar}
      </div>
    </div>`;
  }
  const p = e.item;
  const r = rarityInfo(p.rarity);
  const g = mutateWith && gearInfo(mutateWith);
  const canMutate = g && e.kind === 'pet' && g.canUse(p);
  let actions = '';
  if (g) actions = `<button class="inv-btn ${canMutate ? 'go' : ''}" data-inv="mutate" data-key="${e.key}" ${canMutate ? '' : 'disabled'}>${canMutate ? (g.ride ? '🐎 Saddle up!' : `${g.emoji} Mutate!`) : e.kind === 'pet' ? (g.ride ? '🐎 Has a saddle' : 'Already has it') : 'Not a pet yet'}</button>`;
  else if (e.onPlot) actions = '<p class="inv-in-slot">🌿 Unequip it at your Safety Zoo to put it in your hotbar.</p>';
  else actions = slot === null ? `<button class="inv-btn" data-inv="bar" data-key="${e.key}">⬇️ Put in hotbar</button>` : inBar;
  return `<div class="inv-info-card" style="--rc:${r.color}">
    <div class="inv-info-pic">${petPic(p.name, { rarity: p.rarity })}</div>
    <b class="inv-info-name">${p.flipped ? '🙃 ' : ''}${p.name}</b>
    <div class="inv-tags"><span class="inv-rar">${r.name}</span>${sizeText(p.sizeMul) ? `<span class="inv-mut" style="--m:#ff9100">${sizeText(p.sizeMul)}</span>` : ''}${p.rideable ? '<span class="inv-mut" style="--m:#ffb74d">🐎 Saddle</span>' : ''}${mutChips(p)}</div>
    <div class="inv-info-stats">
      <div><small>Money</small><b class="inv-money">$${fmt(itemMoney(p))}<small>/s</small></b></div>
      <div><small>Weight</small><b>${formatKg(kgOf(p))}</b></div>
    </div>
    <p class="inv-where">${whereOf(e)}</p>
    ${slot !== null ? `<p class="inv-in-slot">⌨️ In hotbar slot <b>${slotNum(slot)}</b></p>` : ''}
    <div class="inv-actions">${actions}</div>
  </div>`;
}

// ---- 面板底嘅快捷欄（同畫面底嗰條一樣，1–0）----
function toolEmoji(it) {
  return it.item.weapon ? WEAPONS[it.item.weapon]?.emoji || '🔫' : it.item.bat ? '🏏' : it.item.ride ? '🐎' : '🔨';
}
function hotbarRowHtml() {
  const items = hotbarItems();
  const sel = Number(document.querySelector('#hotbar .slot.selected')?.dataset.i ?? -1);
  return items
    .map((it, i) => {
      const lock = it?.kind === 'tool';
      const color = !it ? '' : lock ? '#ffd600' : it.kind === 'gear' ? gearInfo(it.item.gear).color : rarityInfo(it.item.rarity).color;
      const icon = !it ? '' : lock ? `<span class="inv-tool">${toolEmoji(it)}</span>` : it.kind === 'gear' ? gearIcon(it.item.gear) : petPic(it.item.name, { rarity: it.item.rarity });
      const cls = ['inv-hslot', it ? 'full' : 'empty', lock ? 'locked' : '', i === sel ? 'selected' : '', picked && picked === it?.key ? 'inv-picked' : '', focusKey && focusKey === it?.key ? 'inv-focus' : ''].join(' ');
      return `<div class="${cls}" data-i="${i}" ${it ? `data-key="${it.key}"` : ''} ${color ? `style="--rc:${color}"` : ''} title="${it ? it.item.name : 'Empty slot'}">
        <span class="inv-hnum">${slotNum(i)}</span>${icon}${it?.kind === 'gear' && it.item.count > 1 ? `<span class="inv-count">${it.item.count}</span>` : ''}${lock ? '<span class="inv-lock">🔒</span>' : ''}${it?.item.needsMachine ? '<span class="inv-lock" title="Needs Happy Machine">⚙️</span>' : ''}
      </div>`;
    })
    .join('');
}

function currentList() {
  if (tab === 'gears') return gearEntries();
  return petEntries(tab === 'endangered');
}
function allEntries() {
  return [...petEntries(false), ...petEntries(true), ...gearEntries()];
}
const findEntry = (key) => (key ? allEntries().find((e) => e.key === key) : null);

function gridHtml() {
  const list = currentList();
  const shown = sorted(list.filter(matches));
  if (!list.length) {
    if (tab === 'gears') return '<div class="inv-empty"><span>⚙️</span><b>No gears yet!</b><p>Trade Soul Dust at the 🗿 Statue of Halloween for a 🔮 Halloween Shard.</p></div>';
    return `<div class="inv-empty"><span>${tab === 'animals' ? '🐉' : '🐼'}</span><b>${tab === 'animals' ? 'No magical pets yet!' : 'No endangered animals yet!'}</b><p>${tab === 'animals' ? 'Find them in the Enchanted Kingdom or tame them in 🤠 Catch & Tame.' : 'Rescue one from a biome.'}</p></div>`;
  }
  if (!shown.length) return `<div class="inv-empty"><span>🔍</span><b>Nothing called "${query.replace(/[<>&"]/g, '')}"</b><p>Try another name, a rarity (like "mythic") or a mutation.</p></div>`;
  // 空格仔補到成行（好似 Minecraft 背包）
  const fill = Math.max(0, (Math.ceil(shown.length / 9) || 1) * 9 - shown.length);
  return `<div class="inv-grid">${shown.map(cellHtml).join('')}${'<div class="inv-cell inv-blank"></div>'.repeat(fill)}</div>`;
}

function inventoryHtml() {
  markNewPets(); // ⚙️ Issue #38：新寵物即刻見到「⚙️」
  const animals = petEntries(false);
  const endangered = petEntries(true);
  const stacks = gearStacks();
  if (mutateWith && tab === 'gears') tab = 'animals';
  if (!findEntry(focusKey)) focusKey = sorted(currentList().filter(matches))[0]?.key || null;
  const tabBtn = (id, icon, label, n) => `<button data-inv-tab="${id}" class="${tab === id ? 'active' : ''}"><span class="ix-tab-ico">${icon}</span><span class="ix-tab-lbl">${label}</span><small>${n}</small></button>`;
  const tabs = `<nav class="ix-tabs inv-tabs">${tabBtn('animals', '🐉', 'Animals', animals.length)}${tabBtn('endangered', '🐼', 'Endangered<span class="inv-wide"> Animals</span>', endangered.length)}${mutateWith ? '' : tabBtn('gears', '⚙️', 'Gears', stacks.reduce((n, s) => n + s.count, 0))}</nav>`;
  const sortLbl = SORTS.find(([id]) => id === sortBy)[1];
  const tools = `<div class="inv-tools">
    <label class="inv-search"><span>🔍</span><input id="inv-search" type="search" placeholder="Search…" value="${query.replace(/"/g, '&quot;')}" autocomplete="off" spellcheck="false"></label>
    <button class="inv-sort" data-inv="sort" title="Change how things are sorted">🔃 <span>${sortLbl}</span></button>
  </div>`;
  const g = mutateWith && gearInfo(mutateWith);
  const pickedName = picked && findEntry(picked)?.item.name;
  const hint = win
    ? `<div class="inv-banner inv-win" style="--c:${win.color}">${win.text}</div>`
    : g
    ? `<div class="inv-banner inv-mutate-banner" style="--c:${g.color}">${gearIcon(mutateWith, 'inv-banner-icon')} <span><b>Using a ${g.name}!</b> ${g.ride ? 'Pick a pet to put a saddle on 🐎' : 'Pick a pet to mutate.'}</span> <button data-inv="cancel" class="inv-btn">Cancel</button></div>`
    : pickedName
    ? `<div class="inv-banner inv-pick-banner" style="--c:#ffd600">👇 Now tap a hotbar slot to put <b>${pickedName}</b> there! <button data-inv="unpick" class="inv-btn">Cancel</button></div>`
    : '';
  return `<div class="inv">
    <div class="inv-top">${tabs}${tools}</div>
    ${hint}
    <div class="inv-main">
      <div class="inv-gridbox">${gridHtml()}</div>
      <aside class="inv-info">${infoHtml(findEntry(focusKey))}</aside>
    </div>
    <div class="inv-hb">
      <div class="inv-hb-cap"><b>⌨️ Hotbar</b><span class="inv-hb-tip"><span class="inv-tip-pc">Drag things here · drag back up to take off</span><span class="inv-tip-touch">Tap a thing, then tap a slot</span></span></div>
      <div class="inv-hb-row">${hotbarRowHtml()}</div>
    </div>
  </div>`;
}
extraPanels.inventory = ['🎒 Inventory', inventoryHtml, '`'];

const isOpen = () => panelKind() === 'inventory';
function rerender() {
  if (!isOpen()) return;
  const body = $('panel-body');
  const grid = body.querySelector('.inv-gridbox');
  const scroll = grid ? grid.scrollTop : 0;
  const typing = document.activeElement?.id === 'inv-search';
  const caret = typing ? document.activeElement.selectionStart : null;
  body.innerHTML = inventoryHtml();
  const g2 = body.querySelector('.inv-gridbox');
  if (g2) g2.scrollTop = scroll;
  if (typing) {
    const s = $('inv-search');
    s.focus();
    s.setSelectionRange(caret, caret);
  }
}
// 淨係換資料卡（滑鼠指住格仔）：唔好成個面板重畫
function refreshInfo() {
  const box = isOpen() && $('panel-body').querySelector('.inv-info');
  if (!box) return;
  box.innerHTML = infoHtml(findEntry(focusKey));
  $('panel-body').querySelectorAll('.inv-focus').forEach((x) => x.classList.toggle('inv-focus', x.dataset.key === focusKey));
  $('panel-body').querySelectorAll(`[data-key="${CSS.escape(focusKey || '')}"]`).forEach((x) => x.classList.add('inv-focus'));
}

// 變異一隻寵物（其他檔案都用得：Meteoric Chest 之類）：改資料 + 存檔 + 地塊模型更新（手上嗰隻會自己換）
export function mutatePet(pet, id, opts) {
  applyMutation(pet, id, opts);
  save();
  if (pet.onPlot) ctx?.refreshPlot();
  return pet;
}

function findByKey(key) {
  if (key.startsWith('pet:')) return state.pets.find((p) => p.uid === key.slice(4));
  if (key.startsWith('res:')) return state.borrowed.find((p) => p.uid === key.slice(4));
  return null;
}

function doMutate(pet) {
  const type = mutateWith;
  const g = gearInfo(type);
  if (!g.canUse(pet)) return;
  if (g.ride) return doRide(pet, type);
  const kind = g.mutate(pet);
  if (!kind || !takeGear(type)) return;
  mutateWith = null;
  save();
  // 🔮 Halloween Shard + 地塊上面嘅寵物：播傳送門動畫（好似 Steal an Egg）
  if (g.portal && pet.onPlot && ctx.portalMutate?.(pet, kind)) return;
  const before = mutationList(pet);
  mutatePet(pet, kind); // 即刻改資料 + 存檔（播片中途閂網頁都唔會冇咗）
  const info = mutationInfo(kind);
  rerender(); // 收起「揀寵物」橫額（動畫淡出時見到）
  // ✨ 播變異動畫（src/mutateFx.js），播完先閃格仔 + 出大字
  playMutationFx({ pet, kind, gearType: type, before, onDone: () => showMutated(pet, info) });
}

// 🐎 Ridable Shard（Issue #16）：唔係變異，係 pet.rideable = true（有馬鞍）→ 播「瞓低、放馬鞍」動畫
function doRide(pet, type) {
  if (!takeGear(type)) return;
  mutateWith = null;
  pet.rideable = true;
  save();
  if (pet.onPlot) ctx?.refreshPlot();
  ctx?.onRideable?.(pet); // riding.js：快捷欄第 1 格變「🐎 Ride」
  rerender();
  playSaddleFx({
    pet,
    onDone: () => {
      burst = { pet, color: '#ffb74d' };
      win = { text: `🐎 ${pet.name} has a saddle! Press <b>1</b> to ride it!`, color: '#ffb74d' };
      tab = isEndangered(pet) ? 'endangered' : 'animals';
      focusKey = `pet:${uidOf(pet)}`;
      rerender();
      setTimeout(() => {
        burst = null;
        rerender();
      }, 2200);
      setTimeout(() => {
        win = null;
        rerender();
      }, 4000);
      announce(`🐎 ${pet.name} is RIDABLE! Press 1 to ride it!`);
    },
  });
}

// 變異動畫播完：背包格仔閃一閃、面板頂大字
function showMutated(pet, info) {
  burst = { pet, color: info.color };
  win = { text: `${info.emoji} ${pet.name} became <b>${info.name}</b>! (x${info.money} money)`, color: info.color };
  tab = isEndangered(pet) ? 'endangered' : 'animals';
  focusKey = `pet:${uidOf(pet)}`;
  rerender();
  setTimeout(() => {
    burst = null;
    rerender();
  }, 2200);
  setTimeout(() => {
    win = null;
    rerender();
  }, 4000);
  announce(`${info.emoji} ${pet.name} became ${info.name}! (x${info.money} money)`);
}

// 開背包：gearType = 用緊嘅 Gear（直接入「揀寵物」模式）
function open(gearType = null) {
  mutateWith = gearType && GEARS[gearType] ? gearType : null;
  picked = null;
  win = null;
  if (mutateWith) {
    tab = petEntries(false).some((e) => e.kind === 'pet') || !petEntries(true).some((e) => e.kind === 'pet') ? 'animals' : 'endangered'; // 冇魔法寵物：直接去 Endangered 分頁
    focusKey = null;
  }
  if (!isOpen()) ctx.togglePanel('inventory');
  else rerender();
}

// 第一個空格（唔計工具格）；冇空格就用第一個非工具格
function freeSlot() {
  const items = hotbarItems();
  const pins = state.hotbar || [];
  let i = items.findIndex((e, j) => j >= hotbarToolCount() && !e);
  if (i < 0) i = items.findIndex((e, j) => j >= hotbarToolCount() && !pins[j]); // 自動填嘅格仔（冇拖過）可以讓位
  return i < 0 ? hotbarToolCount() : i;
}

export function createInventory(opts) {
  ctx = opts;
  const body = $('panel-body');

  // 放落快捷欄第 i 格（工具格唔得）
  function place(i, key) {
    if (i < hotbarToolCount()) return popup('🔨 That slot holds your tool!'), false;
    if (!assignHotbar(i, key)) return false;
    ctx.play('click');
    return true;
  }

  body.addEventListener('click', (e) => {
    if (!isOpen() || justDragged) return;
    const t = e.target.closest('button[data-inv-tab]');
    if (t) {
      tab = t.dataset.invTab;
      picked = null;
      focusKey = null;
      ctx.play('click');
      return rerender();
    }
    const b = e.target.closest('button[data-inv]');
    const act = b?.dataset.inv;
    if (act === 'cancel') {
      mutateWith = null;
      return rerender();
    }
    if (act === 'unpick') {
      picked = null;
      return rerender();
    }
    if (act === 'sort') {
      sortBy = SORTS[(SORTS.findIndex(([id]) => id === sortBy) + 1) % SORTS.length][0];
      try {
        localStorage.setItem('animal-rescue-inv-sort', sortBy);
      } catch {
        /* 唔緊要 */
      }
      ctx.play('click');
      return rerender();
    }
    if (act === 'use') return useGear(b.dataset.type);
    if (act === 'bar') {
      place(freeSlot(), b.dataset.key);
      picked = null;
      return rerender();
    }
    if (act === 'unbar') {
      clearHotbar(Number(b.dataset.slot));
      ctx.play('swoosh');
      return rerender();
    }
    if (act === 'mutate') {
      const pet = findByKey(b.dataset.key);
      if (pet && mutateWith) doMutate(pet);
      return;
    }
    if (b) return;

    // 面板入面嘅快捷欄
    const hs = e.target.closest('.inv-hslot');
    if (hs) {
      const i = Number(hs.dataset.i);
      if (mutateWith) return;
      if (picked) {
        if (place(i, picked)) picked = null;
        return rerender();
      }
      if (hs.classList.contains('locked')) return popup('🔨 That slot holds your tool!');
      if (!hs.dataset.key) return;
      picked = hs.dataset.key; // 撳一格快捷欄 = 拎起佢，再撳第二格 = 調位
      focusKey = hs.dataset.key;
      ctx.play('click');
      return rerender();
    }

    const card = e.target.closest('.inv-cell[data-key]');
    if (!card) return;
    focusKey = card.dataset.key;
    if (mutateWith) {
      if (card.classList.contains('inv-can-mutate')) {
        const pet = findByKey(card.dataset.key);
        if (pet) return doMutate(pet);
      }
      return refreshInfo();
    }
    if (!card.classList.contains('inv-drag')) {
      popup('🌿 This pet is in your Safety Zoo. Unequip it first to put it in your hotbar!');
      return rerender();
    }
    picked = picked === card.dataset.key ? null : card.dataset.key; // 手機：撳格 → 再撳快捷欄一格
    ctx.play('click');
    rerender();
  });

  // 🖱️ 滑鼠指住格仔 → 資料卡換做嗰樣
  body.addEventListener('pointerover', (e) => {
    if (!isOpen() || e.pointerType === 'touch' || drag?.on) return;
    const c = e.target.closest('.inv-cell[data-key], .inv-hslot[data-key]');
    if (!c || c.dataset.key === focusKey) return;
    focusKey = c.dataset.key;
    refreshInfo();
  });

  // 🔍 搵：淨係換格仔，唔好重畫成個面板（keyboard 唔會收埋）
  body.addEventListener('input', (e) => {
    if (e.target.id !== 'inv-search') return;
    query = e.target.value;
    const box = body.querySelector('.inv-gridbox');
    if (box) box.innerHTML = gridHtml();
    if (!findEntry(focusKey) || !sorted(currentList().filter(matches)).some((x) => x.key === focusKey)) {
      focusKey = sorted(currentList().filter(matches))[0]?.key || focusKey;
      refreshInfo();
    }
  });
  // 打字時唔好行路／開第二個面板（Esc 照閂、` 照閂背包）
  body.addEventListener('keydown', (e) => {
    if (e.target.id !== 'inv-search') return;
    if (e.code === 'Escape' || e.code === 'Backquote') {
      if (e.code === 'Backquote') e.preventDefault();
      e.target.blur();
      return;
    }
    e.stopPropagation();
  });

  // 撳畫面底快捷欄一格：有揀咗嘢就放落去
  hotbarHooks.onSlotClick = (i) => {
    if (!isOpen() || justDragged) return !!justDragged;
    if (!picked) return false;
    if (place(i, picked)) picked = null;
    rerender();
    return true;
  };

  // ---- 滑鼠拖拉 ----
  let drag = null;
  let justDragged = false;
  const ghost = document.createElement('div');
  ghost.id = 'inv-ghost';
  ghost.hidden = true;
  document.body.appendChild(ghost);
  const slotAt = (x, y) => document.elementFromPoint(x, y)?.closest('#hotbar .slot, #panel .inv-hslot');
  window.addEventListener('pointerdown', (e) => {
    if (!isOpen() || e.button !== 0 || e.pointerType === 'touch' || mutateWith) return;
    if (e.target.closest('button, input')) return;
    const card = e.target.closest('#panel-body .inv-cell.inv-drag');
    const slot = e.target.closest('#hotbar .slot, #panel .inv-hslot');
    if (card || slot) e.preventDefault(); // 唔好揀字
    const iconOf = (el) => el.querySelector('.pet-pic img, .pet-pic .emoji, .gear-icon, .gear-emoji, .inv-tool')?.outerHTML || '❔';
    if (card) drag = { key: card.dataset.key, x: e.clientX, y: e.clientY, icon: iconOf(card) };
    else if (slot) {
      const it = hotbarItems()[Number(slot.dataset.i)];
      if (it && it.kind !== 'tool') drag = { key: it.key, from: Number(slot.dataset.i), x: e.clientX, y: e.clientY, icon: slot.classList.contains('inv-hslot') ? iconOf(slot) : slot.innerHTML.replace(/<span class="(num|count)">.*?<\/span>/g, '') };
    }
  });
  // 唔好俾瀏覽器自己拖張相（會搶咗我哋嘅拖拉）
  window.addEventListener('dragstart', (e) => {
    if (isOpen() && e.target.closest?.('#panel-body, #hotbar')) e.preventDefault();
  });
  const clearHover = (keep) => document.querySelectorAll('.drop-hover').forEach((x) => x !== keep && x.classList.remove('drop-hover'));
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (!drag.on) {
      drag.on = true;
      ghost.innerHTML = drag.icon;
      ghost.hidden = false;
      document.body.classList.add('inv-dragging');
    }
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
    const s = slotAt(e.clientX, e.clientY);
    clearHover(s);
    s?.classList.add('drop-hover');
  });
  window.addEventListener('pointerup', (e) => {
    const d = drag;
    drag = null;
    if (!d?.on) return;
    ghost.hidden = true;
    document.body.classList.remove('inv-dragging');
    clearHover(null);
    justDragged = true;
    setTimeout(() => (justDragged = false), 0); // 拖完放手嗰下嘅 click 唔算
    const s = slotAt(e.clientX, e.clientY);
    if (s) place(Number(s.dataset.i), d.key);
    else if (d.from != null && document.elementFromPoint(e.clientX, e.clientY)?.closest('#panel')) {
      clearHotbar(d.from); // 由快捷欄拖返上背包 = 拎走
      ctx.play('swoosh');
    }
    picked = null;
    rerender();
  });

  // fromHotbar = 快捷欄撳 E／滑鼠（寶箱：即刻開一個）；背包 Use 掣（寶箱：放上快捷欄、揀咗佢、收埋背包、開一個）
  function useGear(type, fromHotbar = false) {
    if (!(state.gears || []).some((g) => g.type === type)) return popup(`You have no ${gearInfo(type).name}s!`);
    if (isToolGear(type)) {
      // 🪢 Leash：放上快捷欄、揀咗佢、收埋背包（唔會用完）
      const key = `gear:${type}`;
      let slot = hotbarItems().findIndex((e) => e?.key === key);
      if (slot < 0) {
        slot = hotbarItems().findIndex((e, i) => i >= hotbarToolCount() && !e);
        if (slot < 0) slot = hotbarToolCount();
        assignHotbar(slot, key);
      }
      selectSlot(slot);
      if (isOpen()) ctx.togglePanel('inventory');
      return popup(`${gearInfo(type).emoji} Your ${gearInfo(type).name} is in hotbar slot ${(slot + 1) % 10}! Walk up to an animal in a biome and press E.`);
    }
    if (isChestGear(type)) {
      if (!fromHotbar) {
        const key = `gear:${type}`;
        let slot = hotbarItems().findIndex((e) => e?.key === key);
        if (slot < 0) {
          const items = hotbarItems();
          slot = items.findIndex((e, i) => i >= hotbarToolCount() && !e);
          if (slot < 0) slot = hotbarToolCount();
          assignHotbar(slot, key);
        }
        selectSlot(slot);
        if (isOpen()) ctx.togglePanel('inventory');
        popup(`🧰 Your chests are in hotbar slot ${(slot + 1) % 10} - click or press E to open more!`);
      }
      return ctx.openChest?.(type);
    }
    ctx.play('click');
    open(type);
  }

  return { open, useGear, mutatePet, toggle: () => (isOpen() ? ctx.togglePanel('inventory') : open()), rerender };
}
