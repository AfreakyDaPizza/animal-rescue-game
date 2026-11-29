// 🎒 背包 Inventory（小朋友 Issue #10）：撳 ` 掣（或者 🎒 掣）開
// 三個分頁：
//   🐉 Animals：魔法／Halloween／寶箱／Fuse 寵物（唔係真嘅動物）
//   🐼 Endangered Animals：真嘅動物（src/data/animals.js ANIMALS 入面、唔係 magical）——救返嚟等繁殖機嘅 + 呢啲品種嘅寵物
//   ⚙️ Gears：道具（src/data/gears.js），例如 🔮 Halloween Shard、☄️ Meteoric Shard、🧰 寶箱（chests.js：撳 Open／快捷欄撳 E 開箱）
// 電腦：用滑鼠拖張卡落下面快捷欄（1–0）；手機：撳張卡，再撳一格
// 用 Shard：揀咗佢（Gears 分頁撳 Use，或者快捷欄揀咗撳 E）→ 跳去 Animals 分頁「揀一隻寵物變異」→ 撳寵物 → 變！

import { state, save } from './state.js';
import { short as fmt } from './format.js';
import { ANIMALS, findAnimal, kgOf, formatKg, itemMoney, sizeText, mutationInfo, mutationList, applyMutation } from './data/animals.js';
import { rarityInfo } from './data/balance.js';
import { GEARS, gearInfo, gearStacks, takeGear, isChestGear, isToolGear } from './data/gears.js';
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
let picked = null; // 手機：撳咗邊張卡（再撳一格快捷欄就放落去）
let burst = null; // 啱啱變異咗嘅寵物（卡仔閃一閃）：{ pet, color }
let win = null; // 啱啱變異完：面板頂嘅大字（announce 俾面板遮住）
let ctx = null;

const rarityColor = (r) => (r.color === '#cfd8dc' ? '#78909c' : r.color);

// 背包入面每樣嘢：{ kind, key, item, onPlot }
function petEntries(endangered) {
  const list = [
    ...(endangered ? state.borrowed.map((item) => ({ kind: 'rescued', key: `res:${uidOf(item)}`, item })) : []),
    ...state.pets.filter((p) => isEndangered(p) === endangered).map((item) => ({ kind: 'pet', key: `pet:${uidOf(item)}`, item, onPlot: !!item.onPlot })),
  ];
  return list.sort((a, b) => itemMoney(b.item) - itemMoney(a.item));
}

function slotOf(key) {
  const i = hotbarItems().findIndex((e) => e?.key === key);
  return i < 0 ? null : (i + 1) % 10;
}

function sparks(color) {
  return `<div class="inv-sparks">${Array.from({ length: 14 }, (_, i) => `<span style="--a:${(i / 14) * 360}deg;--c:${color}">✦</span>`).join('')}</div>`;
}

// 🎒 背包 v2（Issue #25，小朋友 2026-11-29：同新 Stats／Index 一樣靚）：深藍玻璃、框 = 稀有度顏色、快捷欄號碼、變異標籤
const RARITY_RANK = (name) => ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Eternal'].indexOf(name || 'Common');
const mutChips = (p) => mutationList(p).map((m) => `<span class="inv-mut" style="--m:${mutationInfo(m).color}" title="${mutationInfo(m).name} x${mutationInfo(m).money}">${mutationInfo(m).emoji} ${mutationInfo(m).name}</span>`).join('');

function animalCard(e) {
  const p = e.item;
  const r = rarityInfo(p.rarity);
  const slot = slotOf(e.key);
  const g = mutateWith && gearInfo(mutateWith);
  const canMutate = g && e.kind === 'pet' && g.canUse(p);
  const draggable = !mutateWith && !e.onPlot;
  const where = e.kind === 'rescued' ? '💗 Rescued - needs a Happy Machine' : e.onPlot ? '🌿 In your Safety Zoo' : '🎒 In your backpack';
  const cls = ['inv-card', 'inv-item', e.onPlot ? 'equipped' : '', draggable ? 'inv-drag' : '', picked === e.key ? 'inv-picked' : '', g ? (canMutate ? 'inv-can-mutate' : 'inv-no-mutate') : '', burst?.pet === p ? 'inv-burst' : '', RARITY_RANK(p.rarity) >= 3 ? 'shiny' : ''].join(' ');
  return `<div class="${cls}" data-key="${e.key}" style="--rc:${r.color}" title="${where}">
    ${burst?.pet === p ? sparks(burst.color) : ''}
    ${slot !== null ? `<span class="inv-slot-num" title="In hotbar slot ${slot}">${slot}</span>` : ''}
    <span class="inv-where-badge" title="${where}">${e.onPlot ? '🌿' : e.kind === 'rescued' ? '💗' : '🎒'}</span>
    <div class="inv-pic">${petPic(p.name, { rarity: p.rarity })}</div>
    <b class="inv-name">${p.flipped ? '🙃 ' : ''}${p.name}</b>
    <div class="inv-tags"><span class="inv-rar">${r.name}</span>${sizeText(p.sizeMul) ? `<span class="inv-mut" style="--m:#ff9100">${sizeText(p.sizeMul)}</span>` : ''}${p.rideable ? '<span class="inv-mut" style="--m:#ffb74d">🐎 Saddle</span>' : ''}${mutChips(p)}</div>
    <div class="inv-stats"><span>⚖️ ${formatKg(kgOf(p))}</span><b class="inv-money">$${fmt(itemMoney(p))}<small>/s</small></b></div>
    ${g ? `<button class="inv-btn ${canMutate ? 'go' : ''}" data-inv="mutate" ${canMutate ? '' : 'disabled'}>${canMutate ? (g.ride ? '🐎 Saddle up!' : `${gearInfo(mutateWith).emoji} Mutate!`) : e.kind === 'pet' ? (g.ride ? '🐎 Has a saddle' : 'Already has it') : 'Not a pet yet'}</button>` : ''}
  </div>`;
}

function gearCard({ type, count }) {
  const g = gearInfo(type);
  const key = `gear:${type}`;
  const slot = slotOf(key);
  return `<div class="inv-card inv-item inv-drag inv-gear ${picked === key ? 'inv-picked' : ''}" data-key="${key}" style="--rc:${g.color}">
    ${slot !== null ? `<span class="inv-slot-num" title="In hotbar slot ${slot}">${slot}</span>` : ''}
    <span class="inv-count">×${count}</span>
    <div class="inv-pic">${gearPic(type)}</div>
    <b class="inv-name">${g.name}</b>
    <div class="inv-tags"><span class="inv-rar">${g.rarity} Gear</span></div>
    <p class="inv-desc">${g.desc()}</p>${g.where ? `<p class="inv-where">${g.where}</p>` : ''}
    <button class="inv-btn go" data-inv="use" data-type="${type}">${g.chest ? '🧰 Open' : g.tool ? '✋ Hold it' : g.ride ? '🐎 Use' : '✨ Use'}</button>
  </div>`;
}

function inventoryHtml() {
  const animals = petEntries(false);
  const endangered = petEntries(true);
  const stacks = gearStacks();
  if (mutateWith && tab === 'gears') tab = 'animals';
  const tabBtn = (id, icon, label, n) => `<button data-inv-tab="${id}" class="${tab === id ? 'active' : ''}"><span class="ix-tab-ico">${icon}</span><span class="ix-tab-lbl">${label}</span><small>${n}</small></button>`;
  const tabs = `<nav class="ix-tabs inv-tabs">${tabBtn('animals', '🐉', 'Animals', animals.length)}${tabBtn('endangered', '🐼', 'Endangered<span class="inv-wide"> Animals</span>', endangered.length)}${mutateWith ? '' : tabBtn('gears', '⚙️', 'Gears', stacks.reduce((n, s) => n + s.count, 0))}</nav>`;
  const g = mutateWith && gearInfo(mutateWith);
  const pickedName = picked && (picked.startsWith('gear:') ? gearInfo(picked.slice(5)).name : [...animals, ...endangered].find((e) => e.key === picked)?.item.name);
  const hint = win
    ? `<div class="inv-banner inv-win" style="--c:${win.color}">${win.text}</div>`
    : g
    ? `<div class="inv-banner inv-mutate-banner" style="--c:${g.color}">${gearIcon(mutateWith, 'inv-banner-icon')} <span><b>Using a ${g.name}!</b> ${g.ride ? 'Pick a pet to put a saddle on 🐎' : 'Pick a pet to mutate.'}</span> <button data-inv="cancel" class="inv-btn">Cancel</button></div>`
    : pickedName
    ? `<div class="inv-banner inv-pick-banner" style="--c:#ffd600">👇 Now tap a hotbar slot below to put <b>${pickedName}</b> there!</div>`
    : '<div class="inv-tip"><span>🖱️ <b>Drag</b> a card onto your hotbar (1-0)</span><span>📱 <b>Tap</b> a card, then tap a slot</span><span>↩️ Drag a slot back up here to take it off</span></div>';
  let body;
  if (tab === 'gears') {
    body = stacks.length ? `<div class="inv-grid">${stacks.map(gearCard).join('')}</div>`
      : '<div class="inv-empty"><span>⚙️</span><b>No gears yet!</b><p>Trade Soul Dust at the 🗿 Statue of Halloween for a 🔮 Halloween Shard.</p></div>';
  } else {
    const list = tab === 'animals' ? animals : endangered;
    body = list.length ? `<div class="inv-grid">${list.map(animalCard).join('')}</div>`
      : `<div class="inv-empty"><span>${tab === 'animals' ? '🐉' : '🐼'}</span><b>${tab === 'animals' ? 'No magical pets yet!' : 'No endangered animals yet!'}</b><p>${tab === 'animals' ? 'Find them in the Enchanted Kingdom or tame them in 🤠 Catch & Tame.' : 'Rescue one from a biome.'}</p></div>`;
  }
  return `<div class="inv">${tabs}${hint}${body}</div>`;
}
extraPanels.inventory = ['🎒 Inventory', inventoryHtml, '`'];

const isOpen = () => panelKind() === 'inventory';
function rerender() {
  if (isOpen()) $('panel-body').innerHTML = inventoryHtml();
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
  // ✨ 播變異動畫（src/mutateFx.js），播完先閃張卡 + 出大字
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

// 變異動畫播完：背包張卡閃一閃、面板頂大字
function showMutated(pet, info) {
  burst = { pet, color: info.color };
  win = { text: `${info.emoji} ${pet.name} became <b>${info.name}</b>! (x${info.money} money)`, color: info.color };
  tab = isEndangered(pet) ? 'endangered' : 'animals';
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
  if (mutateWith) tab = petEntries(false).some((e) => e.kind === 'pet') || !petEntries(true).some((e) => e.kind === 'pet') ? 'animals' : 'endangered'; // 冇魔法寵物：直接去 Endangered 分頁
  if (!isOpen()) ctx.togglePanel('inventory');
  else rerender();
}

export function createInventory(opts) {
  ctx = opts;
  const body = $('panel-body');

  body.addEventListener('click', (e) => {
    if (!isOpen() || justDragged) return;
    const t = e.target.closest('button[data-inv-tab]');
    if (t) {
      tab = t.dataset.invTab;
      picked = null;
      ctx.play('click');
      return rerender();
    }
    const b = e.target.closest('button[data-inv]');
    if (b?.dataset.inv === 'cancel') {
      mutateWith = null;
      return rerender();
    }
    if (b?.dataset.inv === 'use') return useGear(b.dataset.type);
    const card = e.target.closest('.inv-card');
    if (!card) return;
    if (mutateWith) {
      if (card.classList.contains('inv-can-mutate')) {
        const pet = findByKey(card.dataset.key);
        if (pet) doMutate(pet);
      }
      return;
    }
    if (!card.classList.contains('inv-drag')) return popup('🌿 This pet is in your Safety Zoo. Unequip it first to put it in your hotbar!');
    picked = picked === card.dataset.key ? null : card.dataset.key; // 手機：撳卡 → 再撳一格
    ctx.play('click');
    rerender();
  });

  // 撳快捷欄一格：有揀咗卡就放落去
  hotbarHooks.onSlotClick = (i) => {
    if (!isOpen() || justDragged) return !!justDragged;
    if (!picked) return false;
    if (i < hotbarToolCount()) return popup('🔨 That slot holds your tool!'), true;
    assignHotbar(i, picked);
    picked = null;
    ctx.play('click');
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
  const slotAt = (x, y) => document.elementFromPoint(x, y)?.closest('#hotbar .slot');
  window.addEventListener('pointerdown', (e) => {
    if (!isOpen() || e.button !== 0 || e.pointerType === 'touch' || mutateWith) return;
    const card = e.target.closest('#panel-body .inv-drag');
    const slot = e.target.closest('#hotbar .slot');
    if ((card && !e.target.closest('button')) || slot) e.preventDefault(); // 唔好揀字
    if (card && !e.target.closest('button')) drag = { key: card.dataset.key, x: e.clientX, y: e.clientY, icon: card.querySelector('.inv-pic img, .inv-pic canvas, .inv-pic .emoji, .inv-pic .gear-emoji')?.outerHTML || '❔' };
    else if (slot) {
      const it = hotbarItems()[Number(slot.dataset.i)];
      if (it && it.kind !== 'tool') drag = { key: it.key, from: Number(slot.dataset.i), x: e.clientX, y: e.clientY, icon: slot.innerHTML.replace(/<span class="(num|count)">.*?<\/span>/g, '') };
    }
  });
  // 唔好俾瀏覽器自己拖張相（會搶咗我哋嘅拖拉）
  window.addEventListener('dragstart', (e) => {
    if (isOpen() && e.target.closest?.('#panel-body, #hotbar')) e.preventDefault();
  });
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
    document.querySelectorAll('#hotbar .slot.drop-hover').forEach((x) => x !== s && x.classList.remove('drop-hover'));
    s?.classList.add('drop-hover');
  });
  window.addEventListener('pointerup', (e) => {
    const d = drag;
    drag = null;
    if (!d?.on) return;
    ghost.hidden = true;
    document.body.classList.remove('inv-dragging');
    document.querySelectorAll('#hotbar .slot.drop-hover').forEach((x) => x.classList.remove('drop-hover'));
    justDragged = true;
    setTimeout(() => (justDragged = false), 0); // 拖完放手嗰下嘅 click 唔算
    const s = slotAt(e.clientX, e.clientY);
    if (s) {
      const i = Number(s.dataset.i);
      if (i < hotbarToolCount()) return popup('🔨 That slot holds your tool!');
      if (assignHotbar(i, d.key)) ctx.play('click');
    } else if (d.from != null && document.elementFromPoint(e.clientX, e.clientY)?.closest('#panel')) {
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
