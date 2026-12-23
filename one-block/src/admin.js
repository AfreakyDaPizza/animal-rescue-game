// 🔐 Secret admin panel (button hidden behind a monster cage in the Hub, or F8 once unlocked).
// Only a HASH of the password is stored here — never the password itself.
import { ITEMS } from './data/items.js';
import { BLOCK_LIST } from './data/blocks.js';
import { MONSTERS } from './data/monsters.js';
import { itemIcon } from './textures.js';
import { audio } from './audio.js';

const UNLOCK_KEY = 'one-block-admin';
const HASH = 916649777899742; // cyrb53('oneblock-admin:' + password.toLowerCase(), 7)

function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
export const checkPassword = (pw) => cyrb53('oneblock-admin:' + String(pw).trim().toLowerCase(), 7) === HASH;
export const isUnlocked = () => { try { return localStorage.getItem(UNLOCK_KEY) === '1'; } catch { return false; } };
const setUnlocked = () => { try { localStorage.setItem(UNLOCK_KEY, '1'); } catch {} };

// deps: { game, ui, monsters spawn fn, setNextBlock(id), queueBlock(id), clearQueue(), spawnMonster(id), giveGems(n), giveItem(id, n), setNight(n), setTime(t) }
export function createAdmin(deps) {
  const { ui, game } = deps;
  const blockIds = ['chest', ...BLOCK_LIST.filter((b) => b.hard && b.hard < 90 && b.id !== 'oneBlock').map((b) => b.id)];
  const opt = (id, label) => `<option value="${id}">${label}</option>`;
  function password() {
    ui.openPanel('custom', {
      build(body) {
        body.innerHTML = `<div class="adminpw"><h2>🔒 ???</h2><p class="mute small">Password?</p><input type="password" id="admPw" autocomplete="off"><button class="btn" id="admGo">OK</button><p id="admMsg" class="mute small"></p></div>`;
        const inp = body.querySelector('#admPw');
        const go = () => {
          if (checkPassword(inp.value)) { setUnlocked(); audio.play('levelUp'); ui.closePanel(true); open(); }
          else { audio.play('dry'); body.querySelector('#admMsg').textContent = 'Nope.'; inp.value = ''; }
        };
        body.querySelector('#admGo').onclick = go;
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); e.stopPropagation(); });
        setTimeout(() => inp.focus(), 50);
      },
    });
  }
  function open() {
    if (!isUnlocked()) return password();
    const run = game.run;
    ui.openPanel('custom', {
      build(body) {
        const q = run?.obQueue || [];
        body.innerHTML = `<div class="admin"><h2>🛠️ Admin</h2>
          <section><b>💎 Gems</b> (you have ${game.meta.gems}) <input type="number" id="aGems" value="100"> <button class="btn small" data-a="gems">Give</button></section>
          <section ${run ? '' : 'class="off"'}><b>🧱 Next from the One Block</b> ${run ? `(now: <b>${run.obNext}</b>)` : '(start a run first)'}<br>
            <select id="aBlock">${blockIds.map((id) => opt(id, id === 'chest' ? '📦 Loot Crate' : `${BLOCK_LIST.find((b) => b.id === id).name}`)).join('')}</select>
            <button class="btn small" data-a="next">Make it next</button><button class="btn small" data-a="queue">Add to queue</button><button class="btn small" data-a="clearq">Clear queue</button>
            <div class="small mute">Queue: ${q.length ? q.join(' → ') : '(empty)'}</div></section>
          <section ${run ? '' : 'class="off"'}><b>👾 Spawn monster</b> <select id="aMon">${Object.entries(MONSTERS).map(([id, m]) => opt(id, m.name)).join('')}</select> <button class="btn small" data-a="mon">Spawn near me</button></section>
          <section ${run ? '' : 'class="off"'}><b>🎒 Give item</b> <select id="aItem">${Object.values(ITEMS).map((it) => opt(it.id, it.name)).join('')}</select> <input type="number" id="aN" value="1"> <button class="btn small" data-a="give">Give</button></section>
          <section ${run ? '' : 'class="off"'}><b>🌙 Night</b> <input type="number" id="aNight" value="${run?.night ?? 0}"> <button class="btn small" data-a="night">Set</button>
            <label class="chk"><input type="checkbox" id="aBlood" ${game.forceBlood ? 'checked' : ''}> 🩸 Blood Moon</label>
            <label>⏰ Time <input type="range" id="aTime" min="0" max="0.999" step="0.01" value="${run?.time ?? 0.2}"> <small>(0 day · 0.5 night · 0.75 midnight · 0.92 dawn)</small></label></section>
          <section ${run ? '' : 'class="off"'}><b>🎨 Creative mode</b><br>
            <label class="chk"><input type="checkbox" id="aCreative" ${game.creative ? 'checked' : ''}> 🎨 Creative</label>
            <label class="chk"><input type="checkbox" id="aIgnore" ${game.creativeIgnore !== false ? 'checked' : ''}> 👻 Monsters ignore you</label>
            <button class="btn small" data-a="citems">🎒 All items…</button>
            <div class="small mute">Fly: double-tap Space (Space up, Shift down). No damage, no hunger, instant breaking, nothing gets used up. <b>💎 No gems are earned while Creative is on.</b></div></section>
          <section><label class="chk"><input type="checkbox" id="aGod" ${game.god ? 'checked' : ''}> 😇 God mode (no damage, never hungry)</label></section>
        </div>`;
        const $ = (s) => body.querySelector(s);
        body.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
          const a = b.dataset.a;
          audio.play('ui');
          if (a === 'gems') deps.giveGems(+$('#aGems').value || 0);
          if (a === 'next') deps.setNextBlock($('#aBlock').value);
          if (a === 'queue') deps.queueBlock($('#aBlock').value);
          if (a === 'clearq') deps.clearQueue();
          if (a === 'mon') deps.spawnMonster($('#aMon').value);
          if (a === 'give') deps.giveItem($('#aItem').value, Math.max(1, +$('#aN').value || 1));
          if (a === 'night') deps.setNight(Math.max(0, +$('#aNight').value || 0));
          if (a === 'citems') { ui.closePanel(true); allItems(); return; }
          ui.closePanel(true); open(); // redraw
        }));
        $('#aBlood').onchange = (e) => { game.forceBlood = e.target.checked; };
        $('#aTime').oninput = (e) => deps.setTime(+e.target.value);
        $('#aGod').onchange = (e) => { game.god = e.target.checked; };
        $('#aCreative').onchange = (e) => deps.setCreative(e.target.checked);
        $('#aIgnore').onchange = (e) => deps.setCreativeIgnore(e.target.checked);
        body.querySelectorAll('input').forEach((i) => i.addEventListener('keydown', (e) => e.stopPropagation()));
        void itemIcon;
      },
    });
  }
  // 🎒 every block, item, gun, attachment and armour piece: click one to put a full stack in your selected hotbar slot
  function allItems() {
    const groups = [['🧱 Blocks', (it) => it.block], ['🔫 Guns', (it) => it.gun], ['🔭 Attachments', (it) => it.attach], ['🛡️ Armour', (it) => it.armour], ['🎒 Items', () => true]];
    const seen = new Set();
    ui.openPanel('custom', {
      build(body) {
        body.innerHTML = `<div class="admin citems"><h2>🎨 Creative items</h2><input id="ciFind" placeholder="Search…"><p class="small mute">Click an item → it goes into your selected hotbar slot (pick the slot with 1–9 first).</p>${groups.map(([name, f]) => { const ids = Object.values(ITEMS).filter((it) => !seen.has(it.id) && f(it)).map((it) => (seen.add(it.id), it)); return `<h3>${name} <small>(${ids.length})</small></h3><div class="cigrid">${ids.map((it) => `<button class="ci" data-id="${it.id}" title="${it.name}"><img src="${itemIcon(it.id)}" alt=""><span>${it.name}</span></button>`).join('')}</div>`; }).join('')}</div>`;
        body.querySelectorAll('.ci').forEach((b) => (b.onclick = () => { audio.play('ui'); deps.putInHotbar(b.dataset.id); }));
        const f = body.querySelector('#ciFind');
        f.addEventListener('keydown', (e) => e.stopPropagation());
        f.oninput = () => { const q = f.value.trim().toLowerCase(); body.querySelectorAll('.ci').forEach((b) => (b.hidden = !!q && !b.title.toLowerCase().includes(q) && !b.dataset.id.toLowerCase().includes(q))); };
      },
    });
  }
  return { open, password, isUnlocked, allItems };
}
