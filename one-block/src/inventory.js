// 🎒 Inventory data + crafting recipe matching (no HTML here — that's in ui.js).
import { ITEMS, RECIPES } from './data/items.js';
import { GUNS, ARMOUR, ARMOUR_SHARE, ARMOUR_MAX } from './data/balance.js';

export const HOTBAR = 9;
export const SLOTS = 36;

export const maxStack = (id) => ITEMS[id]?.stack ?? 64;
export const ARMOUR_SLOTS = ['head', 'chest', 'legs', 'feet'];
// which armour slot an item goes in ('head' | 'chest' | 'legs' | 'feet'), or null
export const ARMOUR_SLOT = (id) => ITEMS[id]?.slot || null;
// total damage reduction from worn armour, 0 .. ARMOUR_MAX
export function armourReduction(inv) {
  let r = 0;
  for (const slot of ARMOUR_SLOTS) {
    const s = inv?.armor?.[slot];
    const it = s && ITEMS[s.id];
    if (it?.armour && ARMOUR[it.armour]) r += ARMOUR[it.armour] * ARMOUR_SHARE[slot];
  }
  return Math.min(ARMOUR_MAX, r);
}
export function makeStack(id, n = 1) {
  const s = { id, n };
  if (ITEMS[id]?.gun) s.loaded = GUNS[id].mag; // guns come loaded
  return s;
}

export function createInventory(saved) {
  const inv = {
    slots: saved?.slots ? saved.slots.map((s) => (s ? { ...s } : null)) : Array(SLOTS).fill(null),
    sel: saved?.sel ?? 0,
    // 🛡️ worn armour + off-hand (not part of slots: add()/remove()/count() never touch them)
    armor: { head: null, chest: null, legs: null, feet: null, ...(saved?.armor || {}) },
    offhand: saved?.offhand || null,
    onChange: null,
    changed() { this.onChange && this.onChange(); },
    get held() { return this.slots[this.sel]; },
    add(id, n = 1, extra) {
      let left = n;
      const ms = maxStack(id);
      if (ms > 1) for (const s of this.slots) {
        if (left <= 0) break;
        if (s && s.id === id && s.n < ms) { const k = Math.min(ms - s.n, left); s.n += k; left -= k; }
      }
      // hotbar first, then main
      for (let i = 0; i < SLOTS && left > 0; i++) {
        if (!this.slots[i]) { const k = Math.min(ms, left); this.slots[i] = { ...makeStack(id, k), ...(extra || {}) }; left -= k; }
      }
      this.changed();
      return left;
    },
    count(id) { let c = 0; for (const s of this.slots) if (s && s.id === id) c += s.n; return c; },
    remove(id, n = 1) {
      let left = n;
      for (let i = SLOTS - 1; i >= 0 && left > 0; i--) {
        const s = this.slots[i];
        if (s && s.id === id) { const k = Math.min(s.n, left); s.n -= k; left -= k; if (s.n <= 0) this.slots[i] = null; }
      }
      this.changed();
      return n - left;
    },
    useHeld(n = 1) {
      const s = this.held;
      if (!s) return;
      s.n -= n;
      if (s.n <= 0) this.slots[this.sel] = null;
      this.changed();
    },
    clear() { this.slots = Array(SLOTS).fill(null); this.changed(); },
    // put an armour piece on; returns the piece it replaced (or null)
    equip(stack) {
      const slot = ARMOUR_SLOT(stack?.id);
      if (!slot) return stack;
      const old = this.armor[slot];
      this.armor[slot] = { id: stack.id, n: 1 };
      this.changed();
      return old;
    },
    toJSON() { return { slots: this.slots, sel: this.sel, armor: this.armor, offhand: this.offhand }; },
  };
  return inv;
}

// grid = array of item ids or null, size w*w (w = 2 or 3)
export function matchRecipe(grid, w) {
  // trim to bounding box
  let minX = w, minY = w, maxX = -1, maxY = -1;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (grid[y * w + x]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  if (maxX < 0) return null;
  const gw = maxX - minX + 1, gh = maxY - minY + 1;
  const at = (x, y) => grid[(y + minY) * w + (x + minX)] || null;
  for (const r of RECIPES) {
    const rh = r.shape.length;
    const rw = Math.max(...r.shape.map((s) => s.length));
    if (rw !== gw || rh !== gh) continue;
    for (const mirror of [false, true]) {
      let ok = true;
      for (let y = 0; y < rh && ok; y++)
        for (let x = 0; x < rw && ok; x++) {
          const ch = r.shape[y][mirror ? rw - 1 - x : x] || ' ';
          const want = ch === ' ' ? null : r.key[ch];
          if (want !== at(x, y)) ok = false;
        }
      if (ok) return r;
    }
  }
  return null;
}

// Recipes the player could make right now (for the recipe book)
export function recipeNeeds(r) {
  const need = {};
  for (const row of r.shape) for (const ch of row) if (ch !== ' ') need[r.key[ch]] = (need[r.key[ch]] || 0) + 1;
  return need;
}
export function recipeFits(r, w) {
  return r.shape.length <= w && Math.max(...r.shape.map((s) => s.length)) <= w;
}
