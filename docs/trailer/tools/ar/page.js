// In-page helpers for the Animal Rescue trailer renderer (injected by harness.py after the game loads).
window.T = {
  calm() {
    const s = game.state;
    s.tutorialDone = true; s.device = 'pc';
    const st = document.createElement('style');
    st.textContent = '#toasts, .toast, .popup, #popup, #announce { display: none !important; }';
    document.head.appendChild(st);
    this.hideStyle = st;
    document.getElementById('start').hidden = true;
    if (game.areaCull) game.areaCull.enabled = false;
  },
  // held keys (the game reads window keydown / keyup)
  key(code, down = true) { document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code.replace(/^Key/, '').toLowerCase(), bubbles: true })); },
  tap(code) { this.key(code, true); this.key(code, false); },
  // put the ranger somewhere, facing yaw (radians, 0 = -z)
  tp(x, z, y = 0, yaw = null) { game.placePlayer(x, y, z, yaw); },
  face(yaw) { game.camera.rotation.set(0, yaw, 0, 'YXZ'); },
  pos() { const p = game.camera.position; return [p.x, game.player.feetY, p.z]; },
};
// a rich save for the trailer: pets (with mutations) on the Safety Zoo, high upgrades, machines breeding
T.makeSave = async function (spec) {
  const A = await import('/src/data/animals.js');
  const s = {}; for (const k of Object.keys(game.state)) { try { const v = JSON.stringify(game.state[k]); if (v !== undefined) s[k] = JSON.parse(v); } catch (e) { /* skip */ } }
  const pets = [];
  let uid = 1;
  for (const [name, rarity, mutation, kgF] of spec.pets) {
    const a = A.findAnimal(name);
    if (!a) { console.error('no pet', name); continue; }
    const [lo, hi] = a.kg || [10, 20];
    pets.push({ name: a.name, biome: a.biome, rarity: rarity || a.rarity, kg: Math.round(lo + (hi - lo) * (kgF ?? 0.7)), onPlot: true, mutation: mutation || undefined, uid: 't' + uid++ });
  }
  Object.assign(s, spec.set || {}, { pets, tutorialDone: true, device: 'pc', indexFound: pets.map((p) => p.name) });
  if (spec.machines) s.machines = spec.machines.map((n) => { const a = A.findAnimal(n); return a ? { name: a.name, biome: a.biome, endsAt: Date.now() + 3600e3, total: 3600e3 } : null; });
  return s;
};
T.onPre = null;
window.__pre = (dt) => { if (T.onPre) T.onPre(dt); };
T.cpos = () => { const p = game.camera.position; return [p.x, p.y, p.z]; };
T.faceTo = (x, z) => { const p = game.camera.position; T.face(Math.atan2(-(x - p.x), -(z - p.z))); };
T.boss = (biome) => game.bosses.find((b) => b.biome === biome);
// keep a boss chasing right behind the ranger (never quite catching)
T.chaseBoss = (biome, gap = 5) => {
  const b = T.boss(biome);
  const P = game.camera.position;
  b.grace = 0; b.mode = 'chase';
  b.group.position.set(P.x, b.group.position.y, P.z - gap);
  T.onPre = () => { const q = b.group.position, d = Math.hypot(q.x - P.x, q.z - P.z); if (d < gap) { q.x = P.x + (q.x - P.x) / d * gap; q.z = P.z + (q.z - P.z) / d * gap; } };
  return true;
};
