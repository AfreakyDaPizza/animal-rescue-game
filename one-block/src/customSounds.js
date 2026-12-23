// 🎙️ Custom Monster Sounds: the player can pick sound files from THEIR OWN computer.
// They are kept in this browser only (IndexedDB "one-block-sounds") — never uploaded, never part of the game files.
const DB = 'one-block-sounds', STORE = 'sounds';
export const SOUND_SLOTS = [['warn', 'Warning (before it comes)'], ['idle', 'Idle'], ['sighting', 'Sighting'], ['reveal', 'Reveal / scream'], ['chase', 'Chase'], ['attack', 'Attack']];

let dbP = null;
function db() {
  if (dbP) return dbP;
  dbP = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbP;
}
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode); const st = t.objectStore(STORE); const r = fn(st); t.oncomplete = () => res(r?.result); t.onerror = () => rej(t.error); }); };

const raw = new Map(); // key -> { name, type, data: ArrayBuffer }
const buffers = new Map(); // key -> AudioBuffer (decoded)
let ctxRef = null;

export const customSounds = {
  keyOf: (monster, slot) => `${monster}:${slot}`,
  has: (monster, slot) => raw.has(`${monster}:${slot}`),
  name: (monster, slot) => raw.get(`${monster}:${slot}`)?.name || '',
  buffer: (monster, slot) => buffers.get(`${monster}:${slot}`) || null,
  count: () => raw.size,
  // load everything saved in this browser
  async loadAll() {
    try {
      const d = await db();
      await new Promise((res) => {
        const t = d.transaction(STORE, 'readonly');
        const c = t.objectStore(STORE).openCursor();
        c.onsuccess = () => { const cur = c.result; if (!cur) return res(); raw.set(cur.key, cur.value); cur.continue(); };
        c.onerror = () => res();
      });
    } catch { /* no IndexedDB (private mode): custom sounds just don't work */ }
    if (ctxRef) await customSounds.decodeAll(ctxRef);
  },
  async decodeAll(ctx) {
    ctxRef = ctx;
    for (const [k, v] of raw) if (!buffers.has(k)) { try { buffers.set(k, await ctx.decodeAudioData(v.data.slice(0))); } catch { /* not a sound file */ } }
  },
  async set(monster, slot, file) {
    const data = await file.arrayBuffer();
    const v = { name: file.name, type: file.type, data };
    const k = `${monster}:${slot}`;
    if (ctxRef) buffers.set(k, await ctxRef.decodeAudioData(data.slice(0))); // throws if it isn't audio
    raw.set(k, v);
    await tx('readwrite', (st) => st.put(v, k));
  },
  async remove(monster, slot) {
    const k = `${monster}:${slot}`;
    raw.delete(k); buffers.delete(k);
    await tx('readwrite', (st) => st.delete(k));
  },
  // 📦 move your sounds to another of YOUR computers: a JSON file with the sounds inside (base64)
  exportPack() {
    const out = { game: 'one-block', version: 1, sounds: {} };
    for (const [k, v] of raw) {
      let bin = '';
      const bytes = new Uint8Array(v.data);
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      out.sounds[k] = { name: v.name, type: v.type, b64: btoa(bin) };
    }
    return new Blob([JSON.stringify(out)], { type: 'application/json' });
  },
  async importPack(file) {
    const j = JSON.parse(await file.text());
    let n = 0;
    for (const [k, s] of Object.entries(j.sounds || {})) {
      const bin = atob(s.b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const v = { name: s.name, type: s.type, data: bytes.buffer };
      raw.set(k, v);
      if (ctxRef) { try { buffers.set(k, await ctxRef.decodeAudioData(bytes.buffer.slice(0))); } catch { /* skip */ } }
      await tx('readwrite', (st) => st.put(v, k));
      n++;
    }
    return n;
  },
};
