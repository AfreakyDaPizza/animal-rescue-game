// 🏘️ v18 Wild World structures (all our own designs, made from the world seed → the same every time you rejoin)
// createStructures(seed, column, hash, ID) → { paint(put, x0, z0), near(P, r), at(x, z), list(cx, cz) }
//   column(x, z) → { h, biome }   (from wild.js)
//   put(x, y, z, n) writes into the column being generated (anything outside it is ignored)
// One structure at most per 128×128 cell. Types: village, dungeon, mineshaft, watchtower, desertRuin, iglooHut, bogShack, sunkenShip.
const CELL = 128;
export const STRUCT_NAMES = { village: '🏘️ Village', dungeon: '🕳️ Dungeon', mineshaft: '⛏️ Old Mineshaft', watchtower: '🗼 Ruined Watchtower', desertRuin: '🏛️ Desert Ruin', iglooHut: '🧊 Snow Hut', bogShack: '🐸 Bog Shack', sunkenShip: '⚓ Sunken Ship' };

export function createStructures(seed, column, hash, ID, SEA, yBase = 0) { // yBase: v19 deep worlds put dungeons + mineshafts lower
  const cache = new Map(), blocks = new Map();
  const rnd = (a, b, k) => hash(a, 900 + k, b, seed);
  function of(cx, cz) {
    const key = cx * 8192 + cz;
    if (cache.has(key)) return cache.get(key);
    let st = null;
    const r = rnd(cx, cz, 0);
    if (r < 0.62) {
      const x = cx * CELL + 24 + Math.floor(rnd(cx, cz, 1) * (CELL - 48)), z = cz * CELL + 24 + Math.floor(rnd(cx, cz, 2) * (CELL - 48));
      const c = column(x, z), b = c.biome;
      let type = null;
      if (b === 'desert') type = r < 0.35 ? 'desertRuin' : null;
      else if (b === 'snowy' || b === 'icespikes') type = r < 0.5 ? 'iglooHut' : null;
      else if (b === 'swamp') type = r < 0.5 ? 'bogShack' : null;
      else if (b === 'ocean') type = c.h < SEA - 3 && r < 0.5 ? 'sunkenShip' : null;
      else if ((b === 'plains' || b === 'forest' || b === 'pale') && r < 0.22) type = 'village';
      else if (b !== 'beach' && b !== 'glacier' && r < 0.32) type = 'watchtower';
      if (!type) type = r > 0.45 ? (rnd(cx, cz, 3) < 0.5 ? 'dungeon' : 'mineshaft') : null; // underground ones go anywhere
      if (type && Math.abs(x) < 49900 && Math.abs(z) < 49900) st = { type, x, z, h: c.h, id: `${type}@${x},${z}` };
    }
    cache.set(key, st);
    return st;
  }
  // every block of a structure, built once: [x, y, z, n]
  function build(st) {
    if (blocks.has(st.id)) return blocks.get(st.id);
    const out = [], s = (x, y, z, n) => out.push([x, y, z, n]);
    const box = (x0, y0, z0, x1, y1, z1, n) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) s(x, y, z, n); };
    const k = (i) => rnd(st.x, st.z, 10 + i);
    st.chests = []; st.spawners = []; st.homes = [];
    const { x: X, z: Z } = st;
    if (st.type === 'village') {
      const n = 4 + Math.floor(k(0) * 5);
      const H0 = column(X, Z).h;
      // a well in the middle
      box(X - 2, H0, Z - 2, X + 2, H0, Z + 2, ID.cobble); box(X - 1, H0 - 3, Z - 1, X + 1, H0, Z + 1, ID.water); box(X - 2, H0 + 1, Z - 2, X + 2, H0 + 1, Z + 2, 0);
      for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) box(X + a, H0 + 1, Z + b, X + a, H0 + 3, Z + b, ID.oakLog);
      box(X - 2, H0 + 4, Z - 2, X + 2, H0 + 4, Z + 2, ID.planks); box(X - 1, H0 + 1, Z - 1, X + 1, H0 + 3, Z + 1, 0); box(X - 1, H0 - 3, Z - 1, X + 1, H0, Z + 1, ID.water);
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + k(1) * 6, dist = 13 + k(2 + i) * 9;
        const hx = Math.round(X + Math.cos(ang) * dist), hz = Math.round(Z + Math.sin(ang) * dist), hh = column(hx, hz).h;
        // a gravel path from the well
        for (let t = 3; t < dist - 3; t++) { const px = Math.round(X + Math.cos(ang) * t), pz = Math.round(Z + Math.sin(ang) * t); s(px, column(px, pz).h, pz, ID.gravel); s(px, column(px, pz).h + 1, pz, 0); }
        if (i % 3 === 2) { // a farm instead of a house
          box(hx - 3, hh, hz - 2, hx + 3, hh, hz + 2, ID.farmland); box(hx - 3, hh + 1, hz - 2, hx + 3, hh + 1, hz + 2, ID.wheat3); box(hx - 4, hh, hz, hx + 4, hh, hz, ID.water); box(hx - 4, hh + 1, hz, hx + 4, hh + 1, hz, 0);
          continue;
        }
        const w = 2 + Math.floor(k(20 + i) * 2), d = 2 + Math.floor(k(30 + i) * 2);
        box(hx - w, hh - 4, hz - d, hx + w, hh, hz + d, ID.cobble); // foundation down into the ground
        box(hx - w, hh + 1, hz - d, hx + w, hh + 4, hz + d, ID.planks);
        box(hx - w + 1, hh + 1, hz - d + 1, hx + w - 1, hh + 3, hz + d - 1, 0);
        for (const [a, b] of [[-w, -d], [w, -d], [-w, d], [w, d]]) box(hx + a, hh + 1, hz + b, hx + a, hh + 4, hz + b, ID.oakLog);
        for (let y = 0; y <= 2; y++) box(hx - w - 1 + y, hh + 5 + y, hz - d - 1, hx + w + 1 - y, hh + 5 + y, hz + d + 1, ID.roof); // a stepped roof
        // door facing the well + windows
        const dx = Math.sign(X - hx) || 1;
        s(hx + dx * w, hh + 1, hz, ID.door); s(hx + dx * w, hh + 2, hz, ID.doorTop);
        s(hx, hh + 2, hz - d, ID.glass); s(hx, hh + 2, hz + d, ID.glass);
        s(hx - dx * (w - 1), hh + 1, hz, ID.chest); st.chests.push([hx - dx * (w - 1), hh + 1, hz]);
        s(hx, hh + 3, hz, ID.torch);
        st.homes.push([hx + dx * (w + 2), hh + 1, hz]);
      }
    } else if (st.type === 'dungeon') {
      const y = yBase + 14 + Math.floor(k(0) * 10);
      box(X - 4, y - 1, Z - 4, X + 4, y + 4, Z + 4, ID.mossy); box(X - 3, y, Z - 3, X + 3, y + 3, Z + 3, 0);
      for (let i = 0; i < 18; i++) s(X - 4 + Math.floor(k(40 + i) * 9), y - 1 + Math.floor(k(60 + i) * 6), Z + (i % 2 ? 4 : -4), ID.cobble);
      s(X, y, Z, ID.spawner); st.spawners.push([X, y, Z]);
      s(X - 3, y, Z + 2, ID.chest); st.chests.push([X - 3, y, Z + 2]);
      if (k(1) < 0.6) { s(X + 3, y, Z - 2, ID.chest); st.chests.push([X + 3, y, Z - 2]); }
      s(X + 3, y + 2, Z + 3, ID.torch);
      st.yMid = y;
    } else if (st.type === 'mineshaft') {
      const y = yBase + 18 + Math.floor(k(0) * 12);
      const arm = (dx, dz, len) => {
        for (let t = -2; t <= len; t++) {
          const cx = X + dx * t, cz = Z + dz * t, ox = dz, oz = dx; // ox/oz = across the tunnel
          for (let a = -1; a <= 1; a++) { box(cx + ox * a, y, cz + oz * a, cx + ox * a, y + 2, cz + oz * a, 0); s(cx + ox * a, y - 1, cz + oz * a, ID.planks); }
          s(cx, y, cz, ID.rail);
          if (t % 5 === 0) { for (const a of [-1, 1]) box(cx + ox * a, y, cz + oz * a, cx + ox * a, y + 2, cz + oz * a, ID.oakLog); for (let a = -1; a <= 1; a++) s(cx + ox * a, y + 3, cz + oz * a, ID.planks); s(cx, y + 2, cz, ID.torch); }
          if (t > 4 && t % 11 === 7) { s(cx + ox, y, cz + oz, ID.chest); st.chests.push([cx + ox, y, cz + oz]); }
        }
      };
      arm(1, 0, 22 + Math.floor(k(1) * 10)); arm(-1, 0, 14); arm(0, 1, 18); if (k(2) < 0.6) arm(0, -1, 16);
      st.yMid = y;
    } else if (st.type === 'watchtower') {
      const H0 = column(X, Z).h, top = H0 + 10 + Math.floor(k(0) * 4);
      box(X - 2, H0 - 3, Z - 2, X + 2, top, Z + 2, ID.stoneBrick); box(X - 1, H0 + 1, Z - 1, X + 1, top - 1, Z + 1, 0);
      s(X + 2, H0 + 1, Z, 0); s(X + 2, H0 + 2, Z, 0); // the doorway
      for (let y = H0 + 1; y < top; y++) s(X + ((y % 4) < 2 ? -1 : 1), y, Z + ((y % 4) === 1 || (y % 4) === 2 ? 1 : -1), ID.planks); // a spiral of steps
      box(X - 3, top, Z - 3, X + 3, top, Z + 3, ID.stoneBrick); box(X - 1, top, Z - 1, X + 1, top, Z + 1, ID.planks);
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, -3], [0, 3]]) s(X + a, top + 1, Z + b, ID.stoneBrick);
      for (let i = 0; i < 16; i++) s(X - 3 + Math.floor(k(10 + i) * 7), top - Math.floor(k(30 + i) * 6), Z - 3 + Math.floor(k(50 + i) * 7), 0); // broken bits
      s(X, top + 1, Z + 1, ID.chest); st.chests.push([X, top + 1, Z + 1]);
    } else if (st.type === 'desertRuin') {
      const H0 = column(X, Z).h;
      box(X - 5, H0 - 2, Z - 5, X + 5, H0, Z + 5, ID.sandstone);
      for (let a = -5; a <= 5; a++) for (const b of [-5, 5]) { const hgt = 1 + Math.floor(k(a + 10 + b) * 4); box(X + a, H0 + 1, Z + b, X + a, H0 + hgt, Z + b, ID.sandstone); box(X + b, H0 + 1, Z + a, X + b, H0 + 1 + Math.floor(k(a + 40 + b) * 3), Z + a, ID.sandstone); }
      for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) box(X + a, H0 + 1, Z + b, X + a, H0 + 3 + Math.floor(k(a * 3 + b) * 3), Z + b, ID.sandstone); // broken pillars
      box(X - 1, H0 - 5, Z - 1, X + 1, H0 - 3, Z + 1, 0); box(X - 2, H0 - 6, Z - 2, X + 2, H0 - 6, Z + 2, ID.sandstone);
      s(X, H0, Z, 0); s(X, H0 - 5, Z, ID.chest); st.chests.push([X, H0 - 5, Z]); // a hidden room under the middle
    } else if (st.type === 'iglooHut') {
      const H0 = column(X, Z).h;
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (let y = 0; y <= 4; y++) { const r = Math.hypot(a, b, y * 1.2); if (r <= 4.3 && r > 3.2) s(X + a, H0 + 1 + y, Z + b, ID.snowBlock); else if (r <= 3.2) s(X + a, H0 + 1 + y, Z + b, 0); }
      box(X - 3, H0, Z - 3, X + 3, H0, Z + 3, ID.packed);
      box(X + 3, H0 + 1, Z, X + 5, H0 + 2, Z, 0); s(X, H0 + 3, Z, ID.lamp);
      s(X - 2, H0 + 1, Z, ID.chest); st.chests.push([X - 2, H0 + 1, Z]);
    } else if (st.type === 'bogShack') {
      const H0 = Math.max(SEA, column(X, Z).h), fy = H0 + 3;
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) box(X + a, H0 - 3, Z + b, X + a, fy, Z + b, ID.bogLog); // stilts
      box(X - 3, fy, Z - 3, X + 3, fy, Z + 3, ID.bogPlanks); box(X - 3, fy + 1, Z - 3, X + 3, fy + 4, Z + 3, ID.bogPlanks); box(X - 2, fy + 1, Z - 2, X + 2, fy + 3, Z + 2, 0);
      for (let y = 0; y <= 2; y++) box(X - 4 + y, fy + 5 + y, Z - 4, X + 4 - y, fy + 5 + y, Z + 4, ID.bogLeaf);
      s(X + 3, fy + 1, Z, 0); s(X + 3, fy + 2, Z, 0); for (let t = 1; t <= 4; t++) s(X + 3 + t, fy - t + 1, Z, ID.bogPlanks); // door + a ramp down
      s(X - 2, fy + 1, Z - 2, ID.chest); st.chests.push([X - 2, fy + 1, Z - 2]); s(X, fy + 1, Z + 2, ID.shroom); s(X + 1, fy + 3, Z, ID.torch);
    } else if (st.type === 'sunkenShip') {
      const H0 = column(X, Z).h, y = H0 + 1, tilt = k(0) < 0.5 ? 1 : 0;
      for (let t = -8; t <= 8; t++) { const w = Math.max(1, 3 - Math.floor(Math.abs(t) / 3)); for (let a = -w; a <= w; a++) { s(X + t, y + (Math.abs(a) === w ? 1 : 0), Z + a, ID.planks); if (Math.abs(a) === w) box(X + t, y + 1, Z + a, X + t, y + 2 + tilt * (a > 0 ? 1 : 0), Z + a, ID.planks); else box(X + t, y + 1, Z + a, X + t, y + 3, Z + a, ID.water); } }
      box(X - 1, y + 1, Z, X - 1, y + 7, Z, ID.oakLog); // the broken mast
      s(X + 5, y + 1, Z, ID.chest); st.chests.push([X + 5, y + 1, Z]); s(X - 5, y + 1, Z + 1, ID.chest); st.chests.push([X - 5, y + 1, Z + 1]);
    }
    blocks.set(st.id, out);
    return out;
  }
  const api = {
    of,
    // write this column's part of any nearby structure
    paint(put, x0, z0) {
      const cx0 = Math.floor((x0 - 40) / CELL), cx1 = Math.floor((x0 + 56) / CELL), cz0 = Math.floor((z0 - 40) / CELL), cz1 = Math.floor((z0 + 56) / CELL);
      for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
        const st = of(cx, cz);
        if (!st || Math.abs(st.x - (x0 + 8)) > 48 || Math.abs(st.z - (z0 + 8)) > 48) continue;
        for (const [x, y, z, n] of build(st)) if (x >= x0 && x < x0 + 16 && z >= z0 && z < z0 + 16) put(x, y, z, n);
      }
    },
    // structures with their middles within r blocks (built so chests / spawners / homes are known)
    near(P, r = 64) {
      const out = [];
      for (let cx = Math.floor((P.x - r) / CELL); cx <= Math.floor((P.x + r) / CELL); cx++) for (let cz = Math.floor((P.z - r) / CELL); cz <= Math.floor((P.z + r) / CELL); cz++) {
        const st = of(cx, cz);
        if (st && Math.hypot(st.x - P.x, st.z - P.z) < r) { build(st); out.push(st); }
      }
      return out;
    },
    // which structure a block position belongs to (for chest loot)
    at(x, z) { const st = of(Math.floor(x / CELL), Math.floor(z / CELL)); return st && Math.hypot(st.x - x, st.z - z) < 48 ? st : null; },
  };
  return api;
}
