// 🛤️⚡ v20 rails, minecarts and Sparkdust (our own simple "signal" system — kid: "rails + minecart + redstone stuff").
//  · Rails join up by themselves: straight, curved, or sloped up to a rail one block higher.
//  · Sparkdust wire carries a signal up to 15 blocks from a source: Lever (E to flip), Spark Button (E: on for 1.5 s),
//    Pressure Plate (on while something stands on it) and Signal Torch (always on).
//  · Powered things next to a signal: Spark Lamp lights up, Boost Rail speeds carts up (unpowered = brakes).
//  · Minecart: right-click a rail with one to put it down, E to get in / out, W to push, it follows the rails.
//   createRails({ world, scene, B, BLOCK_BY_NUM }) → { shape(x,y,z), touched(x,y,z,n,old), update(dt, ctx), placeCart(x,y,z), nearCart(p), ride(cart, player), carts, serialize(), load(arr) }
import * as THREE from 'three';

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W  (z-1 = north)
export function createRails({ world, scene, B, BLOCK_BY_NUM }) {
  const isRail = (n) => !!BLOCK_BY_NUM[n]?.rail;
  // which neighbours this rail connects to: [{ d, dy }] (dy +1 = it goes up toward that side)
  function links(x, y, z) {
    const out = [];
    DIRS.forEach(([dx, dz], d) => {
      if (isRail(world.get(x + dx, y, z + dz))) out.push({ d, dy: 0 });
      else if (isRail(world.get(x + dx, y + 1, z + dz))) out.push({ d, dy: 1 });
      else if (isRail(world.get(x + dx, y - 1, z + dz))) out.push({ d, dy: 0 }); // the lower end of someone else's slope
    });
    return out;
  }
  // shape: { a, b, up } a/b = the two directions it joins (0..3), up = the direction it rises toward (or -1)
  function shape(x, y, z) {
    const L = links(x, y, z);
    const up = L.find((l) => l.dy === 1);
    if (up) return { a: up.d, b: (up.d + 2) % 4, up: up.d };
    const has = (d) => L.some((l) => l.d === d);
    if ((has(0) || has(2)) && !(has(1) || has(3))) return { a: 0, b: 2, up: -1 };
    if ((has(1) || has(3)) && !(has(0) || has(2))) return { a: 1, b: 3, up: -1 };
    for (const [a, b] of [[2, 1], [2, 3], [0, 1], [0, 3]]) if (has(a) && has(b)) return { a, b, up: -1 }; // curves
    if (has(0) && has(2)) return { a: 0, b: 2, up: -1 };
    return { a: 0, b: 2, up: -1 };
  }

  // ---------- ⚡ signals ----------
  const SRC_ON = new Set(['leverOn', 'sparkButtonOn', 'pressurePlateOn', 'signalTorch'].map(B));
  const WIRE = new Set([B('sparkdust'), B('sparkdustOn')]);
  const LAMPS = { [B('sparkLamp')]: B('sparkLampOn'), [B('sparkLampOn')]: B('sparkLampOn') };
  const RAILP = { [B('boostRail')]: B('boostRailOn'), [B('boostRailOn')]: B('boostRailOn') };
  const SIGNAL = new Set([...SRC_ON, ...WIRE, B('lever'), B('sparkButton'), B('pressurePlate'), B('sparkLamp'), B('sparkLampOn'), B('boostRail'), B('boostRailOn')]);
  const sources = new Map(); // key -> [x,y,z]   (every signal block we know about, re-checked on update)
  const K = (x, y, z) => `${x},${y},${z}`;
  let dirty = null, busy = false;
  const timers = []; // buttons popping back up
  function recompute(cx, cy, cz) {
    busy = true;
    const R = 40, level = new Map();
    const q = [];
    for (const [k, [x, y, z]] of sources) {
      if (Math.abs(x - cx) > R || Math.abs(z - cz) > R) continue;
      const n = world.get(x, y, z);
      if (!SIGNAL.has(n)) { sources.delete(k); continue; }
      if (SRC_ON.has(n)) { level.set(k, 16); q.push([x, y, z, 16]); }
    }
    // spread through wire, losing 1 per block (wire can step up / down one block)
    while (q.length) {
      const [x, y, z, l] = q.shift();
      if (l <= 1) continue;
      for (const [dx, dz] of DIRS) for (const dy of [0, 1, -1]) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        if (!WIRE.has(world.get(nx, ny, nz))) continue;
        const k = K(nx, ny, nz);
        if ((level.get(k) || 0) >= l - 1) continue;
        level.set(k, l - 1); q.push([nx, ny, nz, l - 1]);
      }
    }
    const powered = (x, y, z) => { for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) if ((level.get(K(x + dx, y + dy, z + dz)) || 0) > 0) return true; return false; };
    const want = [];
    for (const [k, [x, y, z]] of sources) {
      if (Math.abs(x - cx) > R || Math.abs(z - cz) > R) continue;
      const n = world.get(x, y, z);
      if (WIRE.has(n)) { const on = (level.get(k) || 0) > 0; const w = on ? B('sparkdustOn') : B('sparkdust'); if (w !== n) want.push([x, y, z, w]); }
      else if (LAMPS[n] !== undefined) { const w = powered(x, y, z) ? B('sparkLampOn') : B('sparkLamp'); if (w !== n) want.push([x, y, z, w]); }
      else if (RAILP[n] !== undefined) { const w = powered(x, y, z) || powered(x, y - 1, z) ? B('boostRailOn') : B('boostRail'); if (w !== n) want.push([x, y, z, w]); }
    }
    for (const [x, y, z, n] of want) world.set(x, y, z, n);
    busy = false;
  }

  // ---------- 🛒 minecarts ----------
  const carts = [];
  const cartMat = new THREE.MeshLambertMaterial({ color: 0x6a6e76 }), rimMat = new THREE.MeshLambertMaterial({ color: 0x3a3c42 }), wheelMat = new THREE.MeshLambertMaterial({ color: 0x222226 });
  function cartMesh() {
    const g = new THREE.Group();
    const add = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); };
    add(0.9, 0.08, 1.1, cartMat, 0, 0.18, 0);
    add(0.9, 0.42, 0.08, rimMat, 0, 0.42, 0.51); add(0.9, 0.42, 0.08, rimMat, 0, 0.42, -0.51); add(0.08, 0.42, 1.1, rimMat, 0.41, 0.42, 0); add(0.08, 0.42, 1.1, rimMat, -0.41, 0.42, 0);
    for (const sx of [-0.46, 0.46]) for (const sz of [-0.35, 0.35]) add(0.06, 0.2, 0.2, wheelMat, sx, 0.12, sz);
    return g;
  }
  function placeCart(x, y, z, saved) {
    const m = cartMesh(); scene.add(m);
    const sh = shape(x, y, z);
    const c = { mesh: m, cell: [x, y, z], heading: saved?.heading ?? sh.a, t: 0.5, v: 0, pos: new THREE.Vector3(x + 0.5, y + 0.07, z + 0.5), rider: null };
    carts.push(c);
    return c;
  }
  function nearCart(p, r = 2.2) { let best = null, bd = r; for (const c of carts) { const d = c.pos.distanceTo(p); if (d < bd) { bd = d; best = c; } } return best; }
  // move a cart along the rails
  function stepCart(c, dt, push) {
    let [x, y, z] = c.cell;
    let n = world.get(x, y, z);
    if (!isRail(n)) { c.v *= 0.5; return; }
    const sh = shape(x, y, z);
    // speed: boost rails, braking, slopes, push from the rider, friction
    if (n === B('boostRailOn')) c.v = Math.min(9, Math.max(c.v, 1) + dt * 10);
    else if (n === B('boostRail')) c.v *= Math.exp(-dt * 4);
    if (sh.up >= 0) c.v += (c.heading === sh.up ? -6 : 6) * dt;
    c.v += push * dt * 3;
    c.v *= Math.exp(-dt * 0.25);
    if (c.v < 0) { c.heading = (c.heading + 2) % 4; c.v = -c.v; }
    c.v = Math.min(c.v, 9);
    c.t += c.v * dt; // t = how far across the cell (0 = entry edge, 1 = exit edge)
    let guard = 0;
    while (c.t >= 1 && guard++ < 4) {
      c.t -= 1;
      const [dx, dz] = DIRS[c.heading];
      let ny = y;
      if (sh.up === c.heading) ny = y + 1;
      else if (!isRail(world.get(x + dx, y, z + dz)) && isRail(world.get(x + dx, y - 1, z + dz))) ny = y - 1;
      if (!isRail(world.get(x + dx, ny, z + dz))) { c.t = 0.5; c.v = 0; break; } // end of the line: stop
      x += dx; z += dz; y = ny; c.cell = [x, y, z];
      // turn to follow the new rail: leave through the side that isn't where we came in
      const s2 = shape(x, y, z), from = (c.heading + 2) % 4;
      c.heading = s2.a === from ? s2.b : s2.b === from ? s2.a : c.heading;
    }
    // where we are inside the cell (curves cut the corner)
    const s3 = shape(x, y, z), from = (c.heading + 2) % 4, [ex, ez] = DIRS[from], [ox, oz] = DIRS[c.heading];
    const t = c.t, ax = 0.5 + ex * 0.5 * (1 - t) + ox * 0.5 * t, az = 0.5 + ez * 0.5 * (1 - t) + oz * 0.5 * t;
    const rise = s3.up >= 0 ? (c.heading === s3.up ? t : 1 - t) : 0;
    c.pos.set(x + (from % 2 === c.heading % 2 ? ax : 0.5 + ex * 0.5 * (1 - t) * (1 - t) + ox * 0.5 * t * t), y + 0.07 + rise, z + (from % 2 === c.heading % 2 ? az : 0.5 + ez * 0.5 * (1 - t) * (1 - t) + oz * 0.5 * t * t));
    c.mesh.position.copy(c.pos);
    c.mesh.rotation.y = c.heading % 2 ? Math.PI / 2 : 0;
    c.mesh.rotation.x = s3.up >= 0 ? (s3.up % 2 ? 0 : (s3.up === 0 ? 1 : -1) * 0.78) : 0;
    c.mesh.rotation.z = s3.up >= 0 && s3.up % 2 ? (s3.up === 1 ? 1 : -1) * 0.78 : 0;
  }

  const api = {
    shape, carts, placeCart, nearCart,
    // a block changed: remember signal blocks, and re-check the signals around it next frame
    touched(x, y, z, n, old) {
      if (busy) return;
      if (SIGNAL.has(n)) sources.set(K(x, y, z), [x, y, z]);
      if (SIGNAL.has(n) || SIGNAL.has(old) || isRail(n) || isRail(old)) dirty = [x, y, z];
    },
    // E on a lever / button
    use(x, y, z) {
      const n = world.get(x, y, z);
      if (n === B('lever')) world.set(x, y, z, B('leverOn'));
      else if (n === B('leverOn')) world.set(x, y, z, B('lever'));
      else if (n === B('sparkButton')) { world.set(x, y, z, B('sparkButtonOn')); timers.push({ x, y, z, t: 1.5 }); }
      else return false;
      return true;
    },
    update(dt, ctx) {
      // pressure plates: on while the player / a monster / an animal stands on one
      for (const [, [x, y, z]] of sources) {
        const n = world.get(x, y, z);
        if (n !== B('pressurePlate') && n !== B('pressurePlateOn')) continue;
        const on = ctx.standing.some((p) => Math.floor(p.x) === x && Math.floor(p.z) === z && Math.abs(p.y - y) < 0.6);
        const w = on ? B('pressurePlateOn') : B('pressurePlate');
        if (w !== n) world.set(x, y, z, w);
      }
      for (let i = timers.length - 1; i >= 0; i--) { const t = timers[i]; t.t -= dt; if (t.t <= 0) { if (world.get(t.x, t.y, t.z) === B('sparkButtonOn')) world.set(t.x, t.y, t.z, B('sparkButton')); timers.splice(i, 1); } }
      if (dirty) { const d = dirty; dirty = null; recompute(...d); }
      for (const c of carts) stepCart(c, dt, c.rider ? ctx.push : 0);
    },
    serialize() { return carts.map((c) => ({ cell: c.cell, heading: c.heading })); },
    load(arr) { for (const c of carts) scene.remove(c.mesh); carts.length = 0; for (const s of arr || []) placeCart(...s.cell, s); },
    clear() { for (const c of carts) scene.remove(c.mesh); carts.length = 0; sources.clear(); timers.length = 0; },
    // re-learn the signal blocks in loaded chunks (after loading a save)
    rescan() { world.forEach((x, y, z, n) => { if (SIGNAL.has(n)) sources.set(K(x, y, z), [x, y, z]); }); },
  };
  return api;
}
