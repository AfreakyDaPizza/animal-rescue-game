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
      else if ((b === 'plains' || b === 'forest' || b === 'pale') && r < 0.22) { // v20: only on fairly flat land (the 13 building sites can't differ by more than 14 blocks)
        const hs = [[0, 0], [-14, -14], [0, -14], [14, -14], [-14, 0], [14, 0], [-14, 14], [0, 14], [14, 14], [-28, 0], [28, 0], [0, -28], [0, 28], [28, 28]].map(([a, bb]) => column(x + a, z + bb).h);
        type = Math.max(...hs) - Math.min(...hs) <= 14 ? 'village' : 'watchtower';
      }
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
      // 🏘️ v20 village (kid's plan): a well in the middle, 5 houses with beds, a blacksmith, a library,
      // 3 farms, 3 animal pens, path blocks between everything and lamp posts so no monsters spawn inside.
      // Every building sits on a flattened pad: foundations below, cleared air above (no buried or floating houses).
      const H0 = column(X, Z).h;
      // every site's floor is kept within 3 blocks of the well's level; the ground is built up or dug out to meet it
      const lvl = (x, z) => Math.max(H0 - 3, Math.min(H0 + 3, column(x, z).h));
      const pad = (x0, z0, x1, z1, y, top, under = ID.loam) => {
        box(x0 - 1, y - 12, z0 - 1, x1 + 1, y - 1, z1 + 1, ID.loam); box(x0 - 1, y, z0 - 1, x1 + 1, y, z1 + 1, ID.turf); // a grass step all round
        box(x0 - 1, y + 1, z0 - 1, x1 + 1, y + 22, z1 + 1, 0); // nothing buried, no trees or hill inside
        box(x0, y - 4, z0, x1, y - 1, z1, under); // foundation
        box(x0, y, z0, x1, y, z1, top);
      };
      const lampPost = (x, y, z) => { s(x, y, z, ID.cobble); s(x, y + 1, z, ID.oakFence); s(x, y + 2, z, ID.oakFence); s(x, y + 3, z, ID.lamp); };
      st.pens = []; st.jobs = []; st.chestKinds = {}; st.beds = [];
      // the well: a stone-brick rim, water, 4 posts and a little slab roof with a glowing stone
      pad(X - 3, Z - 3, X + 3, Z + 3, H0, ID.stoneBrick, ID.cobble);
      box(X - 2, H0 - 4, Z - 2, X + 2, H0, Z + 2, ID.stoneBrick); box(X - 1, H0 - 3, Z - 1, X + 1, H0, Z + 1, ID.water);
      box(X - 2, H0 + 1, Z - 2, X + 2, H0 + 1, Z + 2, ID.stoneBrick); box(X - 1, H0 + 1, Z - 1, X + 1, H0 + 1, Z + 1, 0);
      for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) box(X + a, H0 + 2, Z + b, X + a, H0 + 4, Z + b, ID.oakLog);
      box(X - 2, H0 + 5, Z - 2, X + 2, H0 + 5, Z + 2, ID.stoneSlab); s(X, H0 + 5, Z, ID.lamp);
      // 13 building sites on a grid around the well, shuffled by the seed
      const sites = [[-14, -14], [0, -14], [14, -14], [-14, 0], [14, 0], [-14, 14], [0, 14], [14, 14], [-28, 0], [28, 0], [0, -28], [0, 28], [28, 28]];
      const kinds = ['house', 'house', 'house', 'house', 'house', 'smith', 'library', 'farm', 'farm', 'farm', 'pen', 'pen', 'pen'];
      for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(k(70 + i) * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
      const penAnimals = ['cow', 'pig', 'sheep'], crops = [ID.wheat3, ID.carrot3, ID.potato3];
      let penN = 0, farmN = 0;
      const path = (x, z) => { const y = lvl(x, z); box(x, y - 4, z, x, y - 1, z, ID.loam); s(x, y, z, ID.path); box(x, y + 1, z, x, y + 6, z, 0); };
      const info = sites.map(([dx, dz], i) => {
        const kind = kinds[i], half = 4;
        const fx = Math.abs(dx) >= Math.abs(dz) ? -Math.sign(dx) : 0, fz = fx ? 0 : -Math.sign(dz); // the front faces the well
        return { dx, dz, kind, half, fx, fz, cx: X + dx, cz: Z + dz, doorX: X + dx + fx * (half + 1), doorZ: Z + dz + fz * (half + 1) };
      });
      // 🟫 paths first (from the well along x, then along z to each front door) — buildings are painted over them after
      for (const I of info) {
        for (let t = Math.min(X, I.doorX); t <= Math.max(X, I.doorX); t++) if (Math.abs(t - X) > 3) path(t, Z);
        for (let t = Math.min(Z, I.doorZ); t <= Math.max(Z, I.doorZ); t++) if (Math.abs(t - Z) > 3 || Math.abs(I.doorX - X) > 3) path(I.doorX, t);
      }
      info.forEach((I) => {
        const { cx, cz, kind, half, fx, fz, doorX, doorZ } = I, y = lvl(cx, cz);
        // 💡 lamp posts at two corners of every site

        const lamps = () => { for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) if (!(a === fx || b === fz) || (fx === 0 && fz === 0)) lampPost(cx + a * (half + 1), y + 1, cz + b * (half + 1)); }; // lamp posts on the corners away from the door path
        if (kind === 'house') {
          // 🏠 v20 houses: 9×9, half of them 2 storeys, with furniture (bed, chest, workbench, table + chairs, bookshelf, flower pots, a rug, lights)
          const two = k(80 + I.dx * 3 + I.dz) < 0.5, top = two ? 7 : 4;
          pad(cx - 4, cz - 4, cx + 4, cz + 4, y, ID.planks, ID.cobble);
          box(cx - 4, y + 1, cz - 4, cx + 4, y + top, cz + 4, ID.planks); box(cx - 3, y + 1, cz - 3, cx + 3, y + top, cz + 3, 0);
          for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) box(cx + a, y + 1, cz + b, cx + a, y + top, cz + b, ID.oakLog);
          for (let t = 0; t <= 3; t++) box(cx - 5 + t, y + top + 1 + t, cz - 5, cx + 5 - t, y + top + 1 + t, cz + 5, ID.roof);
          s(cx + fx * 4, y + 1, cz + fz * 4, ID.door); s(cx + fx * 4, y + 2, cz + fz * 4, ID.doorTop);
          for (const t of [-2, 2]) for (const yy of two ? [2, 5] : [2]) { s(cx + fz * 4 + fx * t, y + yy, cz + fx * 4 + fz * t, ID.glass); s(cx - fz * 4 + fx * t, y + yy, cz - fx * 4 + fz * t, ID.glass); s(cx - fx * 4 + fz * t, y + yy, cz - fz * 4 + fx * t, ID.glass); }
          // along the back wall: bed, chest, workbench; side: bookshelf; middle: rug, table + 2 chairs; flower pots in the corners
          const P = (u, v) => [cx + fx * u + fz * v, cz + fz * u + fx * v]; // u = toward the door, v = sideways
          const put = (u, v, yy, n) => { const [px, pz] = P(u, v); s(px, y + yy, pz, n); return [px, pz]; };
          put(-3, -2, 1, ID.bedHead); put(-2, -2, 1, ID.bedFoot);
          const [chX, chZ] = put(-3, 0, 1, ID.chest); st.chests.push([chX, y + 1, chZ]);
          put(-3, 2, 1, ID.workbench);
          put(0, 3, 1, ID.bookshelf); put(-1, 3, 1, ID.bookshelf);
          for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) put(u, v, 1, ID.carpet);
          put(0, 0, 1, ID.oakFence); put(0, 0, 2, ID.slab); put(0, -1, 1, ID.chair); put(0, 1, 1, ID.chair);
          put(2, -3, 1, ID.pot); put(2, 3, 1, ID.pot);
          put(1, -3, 2, ID.lamp); put(-3, 3, 2, ID.torch);
          if (two) { // upstairs: a floor with a stairwell, a second bed, a bookshelf, a light
            box(cx - 3, y + 4, cz - 3, cx + 3, y + 4, cz + 3, ID.planks);
            for (let t = 0; t < 3; t++) { put(1 - t, -3, 1 + t, ID.stairs); put(1 - t, -3, 4, 0); put(1 - t, -2, 4, 0); }
            put(-3, 1, 5, ID.bedHead); put(-2, 1, 5, ID.bedFoot); put(-3, 3, 5, ID.bookshelf); put(-3, -1, 5, ID.pot); put(2, 2, 6, ID.lamp);
            put(-1, 2, 5, ID.carpet); put(0, 2, 5, ID.carpet);
          }
          st.beds.push([...P(-3, -2), y + 1]);
          st.homes.push([doorX, y + 1, doorZ]);
          lamps();
        } else if (kind === 'smith') {
          // 🔨 Blacksmith: stone-brick walls, an open front, a contained lava forge with a chimney, an anvil, good loot
          pad(cx - 4, cz - 4, cx + 4, cz + 4, y, ID.cobble, ID.cobble);
          box(cx - 4, y + 1, cz - 4, cx + 4, y + 4, cz + 4, ID.stoneBrick); box(cx - 3, y + 1, cz - 3, cx + 3, y + 3, cz + 3, 0);
          box(cx - 4, y + 5, cz - 4, cx + 4, y + 5, cz + 4, ID.stoneSlab);
          for (let t = -2; t <= 2; t++) { s(cx + fx * 4 + fz * t, y + 1, cz + fz * 4 + fx * t, 0); s(cx + fx * 4 + fz * t, y + 2, cz + fz * 4 + fx * t, 0); s(cx + fx * 4 + fz * t, y + 3, cz + fz * 4 + fx * t, 0); }
          // forge in the back corner: lava in a cobble basin (walls all round, so it can't flow out)
          const gx = cx - fx * 2 + fz * 2, gz = cz - fz * 2 + fx * 2;
          box(gx - 1, y + 1, gz - 1, gx + 1, y + 2, gz + 1, ID.cobble); s(gx, y + 2, gz, ID.lava);
          box(gx - 1, y + 3, gz - 1, gx + 1, y + 3, gz + 1, 0); box(gx, y + 4, gz, gx, y + 8, gz, ID.brick); s(gx, y + 3, gz, 0);
          box(gx - 1, y + 4, gz - 1, gx + 1, y + 4, gz + 1, ID.brick); s(gx, y + 4, gz, 0);
          s(cx - fz * 2, y + 1, cz - fx * 2, ID.anvil);
          const chX = cx - fx * 2 - fz * 2, chZ = cz - fz * 2 - fx * 2;
          s(chX, y + 1, chZ, ID.chest); st.chests.push([chX, y + 1, chZ]); st.chestKinds[`${chX},${y + 1},${chZ}`] = 'smith';
          s(cx + fz * 3, y + 3, cz + fx * 3, ID.torch);
          st.jobs.push(['blacksmith', doorX, y + 1, doorZ]);
          lamps();
        } else if (kind === 'library') {
          // 📚 Library: bookshelves all round inside, two lecterns, windows, a chest of useful things
          pad(cx - 4, cz - 4, cx + 4, cz + 4, y, ID.planks, ID.cobble);
          box(cx - 4, y + 1, cz - 4, cx + 4, y + 4, cz + 4, ID.planks); box(cx - 3, y + 1, cz - 3, cx + 3, y + 4, cz + 3, 0);
          box(cx - 3, y + 1, cz - 3, cx + 3, y + 2, cz + 3, ID.bookshelf); box(cx - 2, y + 1, cz - 2, cx + 2, y + 2, cz + 2, 0);
          for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) box(cx + a, y + 1, cz + b, cx + a, y + 4, cz + b, ID.oakLog);
          for (let t = 0; t <= 3; t++) box(cx - 5 + t, y + 5 + t, cz - 5, cx + 5 - t, y + 5 + t, cz + 5, ID.roof);
          for (let t = -1; t <= 1; t++) { s(cx + fx * 3 + fz * t, y + 1, cz + fz * 3 + fx * t, 0); s(cx + fx * 3 + fz * t, y + 2, cz + fz * 3 + fx * t, 0); }
          s(cx + fx * 4, y + 1, cz + fz * 4, ID.door); s(cx + fx * 4, y + 2, cz + fz * 4, ID.doorTop);
          for (const t of [-2, 2]) { s(cx + fz * 4 + fx * t, y + 3, cz + fx * 4 + fz * t, ID.glass); s(cx - fz * 4 + fx * t, y + 3, cz - fx * 4 + fz * t, ID.glass); }
          s(cx - fz, y + 1, cz - fx, ID.lectern); s(cx + fz, y + 1, cz + fx, ID.lectern);
          const chX = cx - fx * 2, chZ = cz - fz * 2;
          s(chX, y + 1, chZ, ID.chest); st.chests.push([chX, y + 1, chZ]); st.chestKinds[`${chX},${y + 1},${chZ}`] = 'library';
          s(cx, y + 4, cz, ID.lamp);
          st.jobs.push(['librarian', doorX, y + 1, doorZ]);
          lamps();
        } else if (kind === 'farm') {
          // 🌾 Farm: 9×9, a water channel down the middle, ripe crops either side, a log border
          pad(cx - 4, cz - 4, cx + 4, cz + 4, y, ID.farmland);
          box(cx - 4, y, cz - 4, cx + 4, y, cz + 4, ID.oakLog); box(cx - 3, y, cz - 3, cx + 3, y, cz + 3, ID.farmland);
          box(cx - 3, y + 1, cz - 3, cx + 3, y + 1, cz + 3, crops[farmN++ % 3]);
          box(cx - 3, y, cz, cx + 3, y, cz, ID.water); box(cx - 3, y + 1, cz, cx + 3, y + 1, cz, 0);
          if (farmN === 1) st.jobs.push(['farmer', doorX, y + 1, doorZ]);
          lamps();
        } else if (kind === 'pen') {
          // 🐄 Animal pen: grass inside a fence, a gate (door) at the front
          pad(cx - 4, cz - 4, cx + 4, cz + 4, y, ID.turf);
          for (let a = -4; a <= 4; a++) for (const b of [-4, 4]) { s(cx + a, y + 1, cz + b, ID.oakFence); s(cx + b, y + 1, cz + a, ID.oakFence); }
          s(cx + fx * 4, y + 1, cz + fz * 4, ID.door); s(cx + fx * 4, y + 2, cz + fz * 4, ID.doorTop);
          st.pens.push({ kind: penAnimals[penN++ % 3], x: cx, y: y + 1, z: cz });
          if (penN === 1) st.jobs.push(['rancher', doorX, y + 1, doorZ]);
          lamps();
        }
      });
      // the other two jobs live in houses
      for (const [j, h] of [['gunsmith', st.homes[0]], ['mason', st.homes[1]]]) if (h) st.jobs.push([j, ...h]);
      for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) lampPost(X + a, H0 + 1, Z + b);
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
      box(X - 3, H0 - 6, Z - 3, X + 3, H0, Z + 3, ID.cobble); box(X - 3, H0 + 1, Z - 3, X + 3, top + 3, Z + 3, 0); // v20: a level footing, clear air above
      box(X - 2, H0 - 3, Z - 2, X + 2, top, Z + 2, ID.stoneBrick); box(X - 1, H0 + 1, Z - 1, X + 1, top - 1, Z + 1, 0);
      s(X + 2, H0 + 1, Z, 0); s(X + 2, H0 + 2, Z, 0); // the doorway
      for (let y = H0 + 1; y < top; y++) s(X + ((y % 4) < 2 ? -1 : 1), y, Z + ((y % 4) === 1 || (y % 4) === 2 ? 1 : -1), ID.planks); // a spiral of steps
      box(X - 3, top, Z - 3, X + 3, top, Z + 3, ID.stoneBrick); box(X - 1, top, Z - 1, X + 1, top, Z + 1, ID.planks);
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, -3], [0, 3]]) s(X + a, top + 1, Z + b, ID.stoneBrick);
      for (let i = 0; i < 16; i++) s(X - 3 + Math.floor(k(10 + i) * 7), top - Math.floor(k(30 + i) * 6), Z - 3 + Math.floor(k(50 + i) * 7), 0); // broken bits
      s(X, top + 1, Z + 1, ID.chest); st.chests.push([X, top + 1, Z + 1]);
    } else if (st.type === 'desertRuin') {
      const H0 = column(X, Z).h;
      box(X - 6, H0 - 6, Z - 6, X + 6, H0, Z + 6, ID.sandstone); box(X - 6, H0 + 1, Z - 6, X + 6, H0 + 9, Z + 6, 0); // v20: level ground
      box(X - 5, H0 - 2, Z - 5, X + 5, H0, Z + 5, ID.sandstone);
      for (let a = -5; a <= 5; a++) for (const b of [-5, 5]) { const hgt = 1 + Math.floor(k(a + 10 + b) * 4); box(X + a, H0 + 1, Z + b, X + a, H0 + hgt, Z + b, ID.sandstone); box(X + b, H0 + 1, Z + a, X + b, H0 + 1 + Math.floor(k(a + 40 + b) * 3), Z + a, ID.sandstone); }
      for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) box(X + a, H0 + 1, Z + b, X + a, H0 + 3 + Math.floor(k(a * 3 + b) * 3), Z + b, ID.sandstone); // broken pillars
      box(X - 1, H0 - 5, Z - 1, X + 1, H0 - 3, Z + 1, 0); box(X - 2, H0 - 6, Z - 2, X + 2, H0 - 6, Z + 2, ID.sandstone);
      s(X, H0, Z, 0); s(X, H0 - 5, Z, ID.chest); st.chests.push([X, H0 - 5, Z]); // a hidden room under the middle
    } else if (st.type === 'iglooHut') {
      const H0 = column(X, Z).h;
      box(X - 5, H0 - 5, Z - 5, X + 5, H0, Z + 5, ID.packed); box(X - 5, H0 + 1, Z - 5, X + 5, H0 + 7, Z + 5, 0); // v20: level ground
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
    // v20: is (x, z) inside a village? (no trees grow there)
    inVillage(x, z) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const st = of(cx + a, cz + b); if (st && st.type === 'village' && Math.abs(st.x - x) < 40 && Math.abs(st.z - z) < 40) return true; }
      return false;
    },
    // v20: which loot a chest gets ('smith', 'library' or the structure type)
    chestKind(x, y, z) { const st = api.at(x, z); if (!st) return null; build(st); return st.chestKinds?.[`${x},${y},${z}`] || st.type; },
  };
  return api;
}
