// 📣 What's New：聖誕更新大公告（Issue #26，小朋友 2026-12-01：「include the Christmas update the tundra the fusion the new stuff like an announcement」）
// 全畫面動畫公告：落雪背景 + 大標題 →「新嘢」卡一張張彈出嚟（Winter Tundra、Fusion、聖誕月曆、Santa Parade、Holly Train、Season Pass、Royal Chest…）
// 有片嘅卡有 ▶ Watch（播返嗰段公告片）。cutscenes.js 排隊第一個播（每個玩家睇一次：state.cutscenesSeen.news），之後右邊 📣 掣可以再睇。
//
// 用法：showWhatsNew({ play, done(watchId) })   // done：閂咗；watchId = 撳咗邊段片嘅 ▶（冇就 null）

import { petPic } from './animalPics.js';
import { findAnimal } from './data/animals.js';

const $ = (id) => document.getElementById(id);

// 每張卡：icon、標題、講咩、相（寵物名）、▶ 片（cutscenes.js 嘅 id）
export const NEWS = [
  { icon: '❄️', title: 'WINTER TUNDRA', color: '#4fc3f7', watch: 'tundra', pets: ['Glaciernorath', 'Glacierhorn Rhino'], lines: [
    'A brand-new biome after the Enchanted Kingdom - walk through the open palace gate!',
    'Beat the 🦣 ICE MAMMOTH boss (1B Speed + 1.5B IQ).',
    '8 icy pets, up to the Eternal 🐲 GLACIERNORATH that roars like a king!',
    'Watch out for icicles, ice spikes, snowballs and blizzards.'] },
  { icon: '🧬', title: 'FUSION ALTAR', color: '#b388ff', pets: ['Xenoarch Rex'], lines: [
    'Push the ice block in the Tundra to find a secret icy cavern.',
    'Put a Glaciernorath + a Royal Skywhale on the altar...',
    '...and FUSE them into the XENOARCH REX with its own cutscene!'] },
  { icon: '🎄', title: 'CHRISTMAS CALENDAR', color: '#66bb6a', watch: 'xmasTree', lines: [
    'Press E at the giant Christmas Tree (next to Santa, by the Holly Train).',
    'Open one present every day in December.',
    'GOLDEN BIG gifts: 🎅 Santa Boss Skin (Dec 24), 🍭 Candy Cane Trail (Dec 25), 🎆 2026 Ranger (Dec 31)!'] },
  { icon: '🎅', title: 'SANTA PARADE + TRACK', color: '#ef5350', pets: ['Festive Reindeer', 'Nutcracker Penguin'], lines: [
    'Every :00 and :30 Santa flies over the Hub and THROWS presents.',
    'Walk through the presents: 🍭 canes, 🌸 petals, boosts, 👑 Royal Chests, a 🦌 Festive Reindeer...',
    'Talk to Santa at his sleigh (speech bubble!) and press E for 🎄 Santa’s Track: 4 Christmas pets!'] },
  { icon: '🚂', title: 'HOLLY TRAIN', color: '#ffca28', watch: 'hollyTrain', pets: ['Santa', 'Jingle Bell Mouse'], lines: [
    'Every hour at :00 the train arrives at the station.',
    'Endless snowy ride: ◀ ▶ (A / D) to dodge, grab 🍭 Candy Canes.',
    'Stop at villages and trade for skins, chests, old shards, boosts and pets - even 🎅 Santa!'] },
  { icon: '🐭', title: 'CHRISTMAS PETS', color: '#ff8a80', pets: ['Candy Cane Mouse', 'Gingerbread Mouse', 'Elf Hamster'], lines: [
    '🐭 Candy Cane Mouse (Rare) - Santa Parade presents.',
    '🐭 Gingerbread Mouse (Epic) + Jingle Bell Mouse (Legendary) - train villages.',
    '🍪 Gingerbread Pup, 🐹 Elf Hamster, 🦊 Snow Fox, 🐧 Nutcracker Penguin - Santa’s Track.'] },
  { icon: '🎫', title: 'SEASON 1: FROSTFALL', color: '#80d8ff', pets: ['Frostfall Phoenix', 'Yeti Cub'], lines: [
    'Earn ⭐ Season XP from rescues, quizzes, presents and Challenges (press J).',
    '30 tiers: 🦭 Snowball Seal, 🐈 Frost Lynx, ❄️ Yeti Cub...',
    'GRAND PRIZE at tier 30: the 🦅 FROSTFALL PHOENIX (2x your best pet)!'] },
  { icon: '🌸', title: 'SEASONAL SHOP', color: '#f48fb1', pets: ['Luminous Cthulhu'], lines: [
    'Spend 🌸 Snowy Petals: Royal Chests, the Tundra Shard, boosts and more.',
    'The 🐙 LUMINOUS CTHULHU - a brand-new glowing winged MONSTER (1.5x your best pet)!',
    'The Tundra Boss skin (caveman snow look).'] },
  { icon: '👑', title: 'ROYAL CHEST', color: '#ffd54f', pets: ['The Golden Tyrant', 'Frost Leopardess'], lines: [
    '🃏 Jokur 39% · 🐺 Darkhowl 24% · 🐂 Crusabull 18%',
    '🦘 Mystaroo 12% · 🐆 Frost Leopardess 6.5% · 🦁 The Golden Tyrant 0.5%!'] },
  { icon: '✨', title: 'NEW MUTATIONS', color: '#e1bee7', lines: [
    '❄️ TUNDRA (x4), 🧊 FROZEN (x6) and 🎁 PRESENT (x5) mutations.',
    'Every mutation now GLOWS on the pet itself so you can see it.',
    'Settings: turn mutation effects off if you want.'] },
  { icon: '🎨', title: 'PLOT SKINS', color: '#a5d6a7', lines: [
    '14 new Safety Zoo skins!',
    'Finish a biome in the 📖 Index (or the whole Index, or Special Pets) to unlock one.',
    'Switch them all in one place.'] },
  { icon: '🖥️', title: 'NEW SCREENS + MUSIC', color: '#90caf9', lines: [
    'New player screen (HUD), 📋 My Stats, 📖 Index and 🎒 Inventory.',
    '💀 Shadow Realm treadmill + table look scarier, Christmas ranger skins move.',
    '🎵 A different song for every place - and Christmas songs in the Hub!'] },
];

const CSS = `
#whats-new { position: fixed; inset: 0; z-index: 320; display: flex; align-items: center; justify-content: center; overflow: hidden; font-family: "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif; color: #fff;
  background: radial-gradient(ellipse at 50% -10%, #1f5f9a 0%, #0c2a4d 45%, #050f22 100%); opacity: 0; transition: opacity 0.45s; }
#whats-new.show { opacity: 1; }
#whats-new.out { opacity: 0; }
#whats-new[hidden] { display: none; }
#whats-new .wn-snow { position: absolute; inset: -20% 0 0; pointer-events: none;
  background-image: radial-gradient(2px 2px at 10% 20%, #fff 50%, transparent 51%), radial-gradient(3px 3px at 30% 70%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 55% 35%, #fff 50%, transparent 51%), radial-gradient(3px 3px at 80% 15%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 90% 60%, #fff 50%, transparent 51%), radial-gradient(2px 2px at 65% 85%, #fff 50%, transparent 51%);
  background-size: 320px 320px; animation: wn-snow 9s linear infinite; opacity: 0.8; }
#whats-new .wn-snow.b { background-size: 210px 210px; animation-duration: 6s; opacity: 0.55; }
@keyframes wn-snow { from { transform: translateY(-10%); } to { transform: translateY(10%); } }
#whats-new .wn-lights { position: absolute; left: 0; right: 0; top: 0; height: 34px; display: flex; justify-content: space-around; pointer-events: none; }
#whats-new .wn-lights i { width: 14px; height: 20px; border-radius: 50% 50% 45% 45%; margin-top: 10px; background: var(--c); box-shadow: 0 0 12px var(--c), 0 0 24px var(--c); animation: wn-blink 1.2s ease-in-out infinite; animation-delay: var(--d); }
#whats-new .wn-lights::before { content: ''; position: absolute; left: 0; right: 0; top: 8px; height: 3px; background: #1b5e20; border-radius: 3px; }
@keyframes wn-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
#whats-new .wn-box { position: relative; width: min(1060px, calc(100vw - 28px)); max-height: calc(100vh - 40px); overflow-y: auto; padding: 18px 18px 16px; box-sizing: border-box; text-align: center; }
#whats-new .wn-kick { font-size: clamp(13px, 1.8vw, 18px); letter-spacing: 4px; color: #b3e5fc; opacity: 0; animation: wn-up 0.6s 0.2s forwards; }
#whats-new h1 { margin: 4px 0 2px; font-size: clamp(30px, 6.4vw, 68px); line-height: 1.02; letter-spacing: 1px; background: linear-gradient(180deg, #fff 0%, #fff59d 55%, #ffb300 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 4px 0 #7f0000) drop-shadow(0 0 18px rgba(255, 213, 79, 0.6)); opacity: 0; transform: scale(0.4); animation: wn-pop 0.8s 0.45s cubic-bezier(.2,1.6,.4,1) forwards; }
#whats-new .wn-sub { font-size: clamp(13px, 1.9vw, 18px); color: #e1f5fe; margin-bottom: 12px; opacity: 0; animation: wn-up 0.6s 0.9s forwards; }
#whats-new .wn-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; text-align: left; }
#whats-new .wn-card { position: relative; border-radius: 16px; padding: 12px 12px 10px; background: linear-gradient(165deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04)); border: 2px solid var(--c); box-shadow: 0 0 16px color-mix(in srgb, var(--c) 45%, transparent), inset 0 0 22px rgba(0,0,0,0.25);
  backdrop-filter: blur(4px); opacity: 0; transform: translateY(26px) scale(0.92); animation: wn-card 0.55s cubic-bezier(.2,1.4,.4,1) forwards; animation-delay: calc(1.2s + var(--i) * 0.16s); display: flex; flex-direction: column; gap: 6px; }
#whats-new .wn-card .t { display: flex; align-items: center; gap: 8px; font-weight: 900; font-size: 16px; color: var(--c); text-shadow: 0 2px 0 rgba(0,0,0,0.5); }
#whats-new .wn-card .t span { font-size: 28px; filter: drop-shadow(0 2px 2px rgba(0,0,0,0.5)); }
#whats-new .wn-card ul { margin: 0; padding-left: 16px; font-size: 13px; line-height: 1.3; color: #fff; font-weight: 700; display: flex; flex-direction: column; gap: 3px; }
#whats-new .wn-card li::marker { color: var(--c); }
#whats-new .wn-card .pets { display: flex; gap: 6px; margin-top: 2px; }
#whats-new .wn-card .pets div { width: 54px; height: 54px; border-radius: 12px; background: rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; overflow: hidden; }
#whats-new .wn-card .pets img, #whats-new .wn-card .pets canvas { width: 100%; height: 100%; object-fit: contain; }
#whats-new .wn-card .pets .emoji { font-size: 30px; }
#whats-new .wn-card button { align-self: flex-start; margin-top: auto; font: 900 13px/1 "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif; padding: 6px 12px; border-radius: 999px; border: 2px solid #fff; background: var(--c); color: #102030; cursor: pointer; box-shadow: 0 3px 0 rgba(0,0,0,0.35); }
#whats-new .wn-card button:hover { filter: brightness(1.12); }
#whats-new .wn-go { margin-top: 16px; font: 900 20px/1 "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif; padding: 12px 30px; border-radius: 999px; border: 3px solid #fff; color: #fff; cursor: pointer;
  background: linear-gradient(180deg, #43a047, #1b5e20); box-shadow: 0 5px 0 #0d3b12, 0 0 20px rgba(129, 199, 132, 0.6); opacity: 0; animation: wn-up 0.5s forwards; animation-delay: calc(1.4s + var(--n) * 0.16s); }
#whats-new .wn-go:hover { filter: brightness(1.12); }
@keyframes wn-up { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes wn-pop { to { opacity: 1; transform: scale(1); } }
@keyframes wn-card { to { opacity: 1; transform: none; } }
@media (max-width: 560px) { #whats-new .wn-grid { grid-template-columns: 1fr 1fr; gap: 8px; } #whats-new .wn-card ul { font-size: 10.5px; padding-left: 12px; } #whats-new .wn-card .t { font-size: 12px; } #whats-new .wn-card .t span { font-size: 20px; } #whats-new .wn-card .pets div { width: 40px; height: 40px; } }
#side-news-btn { font-size: 22px; }
`;
let styled = false;
function style() {
  if (styled) return;
  styled = true;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
}

export function showWhatsNew({ play = () => {}, done = () => {} } = {}) {
  style();
  let el = $('whats-new');
  if (!el) {
    el = document.createElement('div');
    el.id = 'whats-new';
    document.body.appendChild(el);
  }
  const lights = Array.from({ length: 18 }, (_, i) => `<i style="--c:${['#ff5252', '#ffd54f', '#69f0ae', '#40c4ff'][i % 4]};--d:${(i % 4) * 0.3}s"></i>`).join('');
  const cards = NEWS.map((n, i) => {
    const pets = (n.pets || []).filter((p) => findAnimal(p));
    return `<div class="wn-card" style="--c:${n.color};--i:${i}"><div class="t"><span>${n.icon}</span>${n.title}</div><ul>${n.lines.map((l) => `<li>${l}</li>`).join('')}</ul>
      ${pets.length ? `<div class="pets">${pets.map((p) => `<div title="${p}">${petPic(p)}</div>`).join('')}</div>` : ''}
      ${n.watch ? `<button type="button" data-watch="${n.watch}">▶ Watch</button>` : ''}</div>`;
  }).join('');
  el.innerHTML = `<div class="wn-snow"></div><div class="wn-snow b"></div><div class="wn-lights">${lights}</div>
    <div class="wn-box"><div class="wn-kick">📣 NEW UPDATE</div><h1>THE CHRISTMAS UPDATE<br>IS HERE!</h1>
      <div class="wn-sub">❄️ New biome · 🧬 Fusion · 🎄 Winter Event · 🎫 Season 1: Frostfall · 🐭 New pets · 🎨 Plot skins · and MORE!</div>
      <div class="wn-grid">${cards}</div>
      <button class="wn-go" type="button" style="--n:${NEWS.length}">🎄 Let's go!</button></div>`;
  el.hidden = false;
  el.classList.remove('show', 'out');
  void el.offsetWidth;
  el.classList.add('show');
  play('cineSting');
  const chime = setTimeout(() => play('cineChime'), 1200);
  let ended = false;
  const end = (watchId = null) => {
    if (ended) return;
    ended = true;
    clearTimeout(chime);
    window.removeEventListener('keydown', onKey, true);
    el.classList.add('out');
    setTimeout(() => {
      el.hidden = true;
      el.innerHTML = '';
      done(watchId);
    }, 450);
  };
  const onKey = (e) => {
    if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      end();
    }
  };
  window.addEventListener('keydown', onKey, true);
  el.onclick = (e) => {
    const w = e.target.closest('[data-watch]');
    if (w) return end(w.dataset.watch);
    if (e.target.closest('.wn-go')) end();
  };
}

// 右邊 📣 掣（同 ❄️／🐾／⏱️ 一行）
export function addNewsButton(onClick) {
  style();
  if ($('side-news-btn')) return;
  const btn = document.createElement('button');
  btn.id = 'side-news-btn';
  btn.className = 'side-btn';
  btn.title = "What's new in the Christmas update";
  btn.textContent = '📣';
  btn.addEventListener('click', onClick);
  $('side-buttons')?.prepend(btn);
}
