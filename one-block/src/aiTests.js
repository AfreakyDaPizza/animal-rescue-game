// 🧪 v28 monster IQ tests (console / playwright): game.dev.testIQ() → a table of numbers.
// Each course is built far away from the island (x ≥ 300, y = 40) so it never touches your world.
//   wall    — a long 3-high wall between you and it: walk round, don't hug the wall
//   pocket  — it starts inside a U-shaped pocket that opens AWAY from you (the classic "stuck on a corner" trap)
//   stairs  — you stand on a 4-high platform; the only way up is a staircase on the far side
//   pillar  — you stand on a 1×1 pillar, 3 high, no way up (nerd-pole)
//   lava    — a lava trench between you, with a bridge off to the side
//   flank   — 3 of them at once: do they come from different sides or in a line?
//   memory  — you hide behind a wall (quiet): does it search where it last saw you?
//   archer  — a Bonebow in the open: distance kept, sideways strafing, shots
//   perf    — 12 monsters for 10 s: ms per monsters.update + path searches per second
import * as THREE from 'three';
import { B, BLOCK_BY_NUM } from './data/blocks.js';

export function createAITests({ world, monsters, player, game }) {
  const set = (x, y, z, id) => world.set(x, y, z, id ? B(id) : 0);
  const Y = 40;
  let base = 300;
  const course = () => { base += 70; return base; };
  function floor(x0, x1, z0, z1, y = Y) { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) set(x, y, z, 'cobble'); }
  function box(x0, x1, y0, y1, z0, z1, id = 'cobble') { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) set(x, y, z, id); }
  const r1 = (v) => Math.round(v * 10) / 10;
  const lavaAt = (p) => { const x = Math.floor(p.x), z = Math.floor(p.z), y = Math.floor(p.y + 0.05); return !!(BLOCK_BY_NUM[world.get(x, y, z)]?.lava || BLOCK_BY_NUM[world.get(x, y - 1, z)]?.lava); };

  // run one monster against a course. spot = where you stand. Returns the numbers.
  function run(id, spot, from, seconds, opts = {}) {
    monsters.clear();
    game.run.time = 0.75; game.run.night = 8; game.noSpawn = true;
    player.teleport(spot.x, spot.y, spot.z);
    const m = monsters.spawn(id, from.clone(), { hpMult: 50, huge: false });
    m.revealing = true; m.reveal = 1;
    let reachedAt = -1, minD = 99, stuck = 0, lava = 0, moved = 0;
    const last = m.pos.clone();
    const falls0 = monsters.falls || 0, hits0 = monsters.hits || 0, paths0 = monsters.pathCalls || 0;
    let t = 0;
    game.dev.simulate(seconds, 1 / 20, (tt) => {
      t = tt;
      game.run.hp = 999; game.noise = opts.noise ?? 1;
      opts.each?.(tt, m);
      const sp = opts.spotFn ? opts.spotFn() : spot;
      if (player.pos.distanceTo(sp) > 0.6) player.teleport(sp.x, sp.y, sp.z);
      if (!m.alive) return;
      const d = Math.hypot(m.pos.x - sp.x, m.pos.z - sp.z), dy = Math.abs(m.pos.y - sp.y);
      minD = Math.min(minD, d);
      if (d < 2.6 && dy < 1.4 && reachedAt < 0) reachedAt = r1(tt);
      const step = Math.hypot(m.pos.x - last.x, m.pos.z - last.z);
      moved += step;
      if (reachedAt < 0 && step < 0.3 / 20 && m.state !== 'emerge') stuck += 1 / 20; // trying to get to you but not moving
      if (lavaAt(m.pos)) lava += 1 / 20;
      last.copy(m.pos);
    });
    const out = { id, reachedAt, minDist: r1(minD), stuckSec: r1(stuck), lavaSec: r1(lava), fell: (monsters.falls || 0) > falls0, hits: (monsters.hits || 0) - hits0, walked: r1(moved), paths: (monsters.pathCalls || 0) - paths0 };
    if (opts.result) Object.assign(out, opts.result(m, t));
    return out;
  }

  const MELEE = ['stiltskull', 'redStilt', 'knocker', 'hornedHowler', 'echoSkin', 'manyhand'];
  const tests = {
    wall(ids = MELEE) {
      const X = course();
      floor(X - 12, X + 12, -12, 12);
      box(X, X, Y + 1, Y + 3, -7, 7); // the wall
      world.flush();
      return ids.map((id) => run(id, new THREE.Vector3(X + 4.5, Y + 1, 0.5), new THREE.Vector3(X - 4.5, Y + 1, 0.5), 30));
    },
    longwall(ids = MELEE) {
      const X = course();
      floor(X - 14, X + 14, -30, 30);
      box(X, X, Y + 1, Y + 3, -24, 24); // a 49-block wall: the way round is far
      world.flush();
      return ids.map((id) => run(id, new THREE.Vector3(X + 4.5, Y + 1, 0.5), new THREE.Vector3(X - 4.5, Y + 1, 0.5), 40));
    },
    maze(ids = MELEE) {
      const X = course();
      floor(X - 16, X + 16, -16, 16);
      // 4 staggered walls with a 2-wide gap at alternating ends: a zig-zag corridor
      for (let k = 0; k < 4; k++) { const x = X - 9 + k * 5; if (k % 2) box(x, x, Y + 1, Y + 3, -14, 11); else box(x, x, Y + 1, Y + 3, -11, 14); }
      box(X - 15, X + 15, Y + 1, Y + 3, -16, -15); box(X - 15, X + 15, Y + 1, Y + 3, 15, 16); // outer walls
      world.flush();
      return ids.map((id) => run(id, new THREE.Vector3(X + 12.5, Y + 1, 0.5), new THREE.Vector3(X - 13.5, Y + 1, 0.5), 45));
    },
    doorway(ids = MELEE) {
      const X = course();
      floor(X - 12, X + 12, -12, 12);
      box(X, X, Y + 1, Y + 3, -12, 12); set(X, Y + 1, 6, null); set(X, Y + 2, 6, null); // one 1-wide door, off to the side
      world.flush();
      return ids.map((id) => run(id, new THREE.Vector3(X + 4.5, Y + 1, -3.5), new THREE.Vector3(X - 4.5, Y + 1, -3.5), 30));
    },
    pocket(ids = MELEE) {
      const X = course();
      floor(X - 14, X + 14, -12, 12);
      // a U pocket around the spawn, open to the WEST (away from you, who stands east)
      box(X - 1, X - 1, Y + 1, Y + 3, -3, 3); // back wall (between it and you)
      box(X - 6, X - 1, Y + 1, Y + 3, -3, -3); box(X - 6, X - 1, Y + 1, Y + 3, 3, 3); // the two arms
      world.flush();
      return ids.map((id) => run(id, new THREE.Vector3(X + 6.5, Y + 1, 0.5), new THREE.Vector3(X - 2.5, Y + 1, 0.5), 30));
    },
    stairs(ids = MELEE) {
      const X = course();
      floor(X - 12, X + 14, -12, 12);
      box(X + 2, X + 6, Y + 1, Y + 4, -2, 2); // a 4-high platform
      for (let k = 1; k <= 3; k++) box(X + 10 - k, X + 10 - k, Y + 1, Y + k, -1, 1); // stairs on the FAR (east) side, going up toward the platform
      world.flush();
      return ids.map((id) => run(id, new THREE.Vector3(X + 3.5, Y + 5, 0.5), new THREE.Vector3(X - 7.5, Y + 1, 0.5), 40));
    },
    pillar(ids = MELEE) {
      const X = course();
      floor(X - 12, X + 12, -12, 12);
      return ids.map((id) => {
        box(X, X, Y + 1, Y + 3, 0, 0); world.flush(); // a fresh pillar each time
        return run(id, new THREE.Vector3(X + 0.5, Y + 4, 0.5), new THREE.Vector3(X - 8.5, Y + 1, 0.5), 30, {
          result: () => ({ pillarLeft: [1, 2, 3].filter((k) => world.solid(X, Y + k, 0)).length }),
        });
      });
    },
    lava(ids = MELEE) {
      const X = course();
      floor(X - 12, X + 12, -12, 12, Y - 1); // a layer under the floor (holds the lava)
      floor(X - 12, X + 12, -12, 12);
      for (let z = -12; z <= 12; z++) for (const x of [X, X + 1]) if (Math.abs(z - 9) > 1) set(x, Y, z, 'lava'); // a 2-wide trench, bridge at z = 8..10
      world.flush();
      return ids.map((id) => run(id, new THREE.Vector3(X + 5.5, Y + 1, 0.5), new THREE.Vector3(X - 5.5, Y + 1, 0.5), 30));
    },
    flank(id = 'redStilt', n = 3) {
      const X = course();
      floor(X - 16, X + 16, -16, 16);
      world.flush();
      monsters.clear();
      game.run.time = 0.75; game.run.night = 8;
      const spot = new THREE.Vector3(X + 0.5, Y + 1, 0.5);
      player.teleport(spot.x, spot.y, spot.z);
      const ms = [];
      for (let i = 0; i < n; i++) { const m = monsters.spawn(id, new THREE.Vector3(X - 13.5 + i * 0.8, Y + 1, 0.5 + i * 0.6), { hpMult: 50, huge: false }); m.revealing = true; m.reveal = 1; ms.push(m); }
      let best = 0, firstAll = -1, arcAtClose = null;
      const covers = [];
      game.dev.simulate(16, 1 / 20, (t) => {
        game.run.hp = 999; game.noise = 1;
        if (player.pos.distanceTo(spot) > 0.6) player.teleport(spot.x, spot.y, spot.z);
        const near = ms.filter((m) => m.alive && Math.hypot(m.pos.x - spot.x, m.pos.z - spot.z) < 6);
        if (near.length === n) {
          const a = near.map((m) => Math.atan2(m.pos.z - spot.z, m.pos.x - spot.x)).sort((p, q) => p - q);
          let gap = 0; for (let i = 0; i < a.length; i++) gap = Math.max(gap, ((a[(i + 1) % a.length] - a[i]) + Math.PI * 2) % (Math.PI * 2) || Math.PI * 2);
          const cover = 360 - gap * 180 / Math.PI;
          covers.push(cover); best = Math.max(best, cover);
          if (firstAll < 0) { firstAll = r1(t); arcAtClose = Math.round(cover); }
        }
      });
      monsters.clear();
      return { id, n, allCloseAt: firstAll, arcWhenAllClose: arcAtClose, avgArc: covers.length ? Math.round(covers.reduce((p, q) => p + q, 0) / covers.length) : null, maxArc: Math.round(best) };
    },
    memory(id = 'redStilt') {
      const X = course();
      floor(X - 16, X + 16, -16, 16);
      box(X + 4, X + 4, Y + 1, Y + 4, -12, 12); // a long tall wall with gaps at both ends
      world.flush();
      // it sees you near the SOUTH gap, then you sneak round to hide behind the wall at the NORTH end
      const seen = new THREE.Vector3(X + 1.5, Y + 1, 13.5), hide = new THREE.Vector3(X + 8.5, Y + 1, -11.5);
      let spot = seen, toSeen = 99, toHide = 99, wentToSeen = false;
      const r = run(id, seen, new THREE.Vector3(X - 10.5, Y + 1, -8.5), 25, {
        noise: 0,
        spotFn: () => spot,
        each: (t, m) => {
          if (t > 1.0 && spot === seen) { spot = hide; player.teleport(hide.x, hide.y, hide.z); } // you duck behind the wall
          if (spot === hide) {
            const ds = Math.hypot(m.pos.x - seen.x, m.pos.z - seen.z), dh = Math.hypot(m.pos.x - hide.x, m.pos.z - hide.z);
            if (t < 9) { toSeen = Math.min(toSeen, ds); toHide = Math.min(toHide, dh); }
            if (ds < 2.5 && t < 10) wentToSeen = true;
          }
        },
      });
      // reachedAt here = reached where you HID
      return { id, wentToLastSeen: wentToSeen, closestToLastSeenIn8s: r1(toSeen), foundYouAt: r.reachedAt };
    },
    archer(id = 'bonebow') {
      const X = course();
      floor(X - 20, X + 20, -20, 20);
      box(X + 6, X + 6, Y + 1, Y + 3, 8, 14); // a little wall for the line-of-sight part
      world.flush();
      let lateral = 0, dmin = 99, dmax = 0, shots = 0, prevAng = null;
      const spot = new THREE.Vector3(X + 0.5, Y + 1, 0.5);
      const p0 = monsters.projectiles.length;
      const r = run(id, spot, new THREE.Vector3(X - 11.5, Y + 1, 0.5), 20, {
        each: (t, m) => {
          const d = Math.hypot(m.pos.x - spot.x, m.pos.z - spot.z);
          if (t > 3) { dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); }
          const a = Math.atan2(m.pos.z - spot.z, m.pos.x - spot.x);
          if (prevAng !== null) { let da = a - prevAng; da = Math.atan2(Math.sin(da), Math.cos(da)); lateral += Math.abs(da) * d; }
          prevAng = a;
          if (monsters.projectiles.length > p0 + shots) shots = monsters.projectiles.length - p0;
          shots = Math.max(shots, monsters.arrowsShot || 0);
        },
      });
      // line of sight: you stand behind the little wall; how long until it moves to see you and shoots?
      const spot2 = new THREE.Vector3(X + 7.5, Y + 1, 11.5);
      let firstShot = -1, a0 = 0;
      const r2 = run(id, spot2, new THREE.Vector3(X - 4.5, Y + 1, 11.5), 15, {
        each: (t) => { if (t < 0.06) a0 = monsters.arrowsShot || 0; if (firstShot < 0 && (monsters.arrowsShot || 0) > a0) firstShot = r1(t); },
      });
      void r; void r2;
      return { id, keptDist: `${r1(dmin)}–${r1(dmax)} m`, strafeMeters: r1(lateral), shots: monsters.arrowsShot === undefined ? 'n/a' : shots, firstShotBehindWall: firstShot };
    },
    perf(n = 12, ids = MELEE) {
      const X = course();
      floor(X - 20, X + 20, -20, 20);
      for (let k = -3; k <= 3; k++) box(X + k * 5, X + k * 5, Y + 1, Y + 3, -4 - (k & 1) * 6, 6 - (k & 1) * 2); // some walls
      world.flush();
      monsters.clear();
      game.run.time = 0.75; game.run.night = 8;
      const spot = new THREE.Vector3(X + 0.5, Y + 1, 18.5);
      player.teleport(spot.x, spot.y, spot.z);
      for (let i = 0; i < n; i++) { const m = monsters.spawn(ids[i % ids.length], new THREE.Vector3(X - 17.5 + (i % 6) * 6, Y + 1, -17.5 + Math.floor(i / 6) * 3), { hpMult: 50, huge: false }); m.revealing = true; m.reveal = 1; }
      const orig = monsters.update;
      let ms = 0, frames = 0, worst = 0;
      monsters.update = function (dt, ctx) { const t0 = performance.now(); const r = orig.call(this, dt, ctx); const d = performance.now() - t0; ms += d; frames++; worst = Math.max(worst, d); return r; };
      const paths0 = monsters.pathCalls || 0;
      try {
        game.dev.simulate(10, 1 / 20, () => { game.run.hp = 999; game.noise = 1; if (player.pos.distanceTo(spot) > 0.6) player.teleport(spot.x, spot.y, spot.z); });
      } finally { monsters.update = orig; }
      const paths = (monsters.pathCalls || 0) - paths0;
      monsters.clear();
      return { monsters: n, msPerUpdate: Math.round(ms / frames * 100) / 100, worstMs: r1(worst), pathSearchesPerSec: monsters.pathCalls === undefined ? 'n/a' : r1(paths / 10) };
    },
  };

  function testIQ(which) {
    which = which || Object.keys(tests);
    const keep = { noSpawn: game.noSpawn, hp: game.run.hp, time: game.run.time, night: game.run.night, pos: player.pos.clone() };
    const out = {};
    try { for (const k of which) out[k] = tests[k](); }
    finally {
      monsters.clear();
      game.noSpawn = keep.noSpawn; game.run.time = keep.time; game.run.night = keep.night;
      player.teleport(keep.pos.x, keep.pos.y, keep.pos.z);
    }
    return out;
  }
  return { testIQ, tests };
}
