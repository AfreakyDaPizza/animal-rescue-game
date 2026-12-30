// 🪟 v49C The Window Watcher's brain (kid, Issue #41: "the window watcher should actually peek at windows or behind trees and
// when its spotted jump scares you and charges with the longest hands ever seen").
// The loop:  seek a peek spot → hide behind it → slowly PEEK (head + long fingers round the edge / face rising in your window)
//   → you look at it = SPOTTED → jump scare (lunge + scream; "Reduce jump scares" = soft dark fade) → CHARGE with its arms
//   stretching out metres to swipe / grab you → can't reach you? it backs off, arms pulling back in, and slips away to a NEW
//   peek spot (cooldown, so the scare doesn't repeat every few seconds).
// Peek spots (findPeekSpot): glass windows and door gaps in YOUR walls, tree trunks and wall corners in the open.
// Numbers: WINDOW_WATCHER in data/balance.js. monsters.js calls wwStep() for every Window Watcher (see the `def.peeks` block).
import * as THREE from 'three';
import { BLOCK_BY_NUM } from './data/blocks.js';
import { WINDOW_WATCHER as W } from './data/balance.js';

const LOGS = new Set(['driftLog', 'pineLog', 'paleLog', 'duskLog', 'bogLog']);
const SEE = new Set(['glass']); /* blocks you can see through (plus every cutout / passable / no-collide block) */
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const rand = (a, b) => a + Math.random() * (b - a);
const v = () => new THREE.Vector3();
const tA = v(), tB = v(), tC = v();

const idAt = (world, x, y, z) => BLOCK_BY_NUM[world.get(x, y, z)]?.id;
const isGlass = (world, x, y, z) => idAt(world, x, y, z) === 'glass';
/* a wall block: solid, not glass, not see-through */
function wallAt(world, x, y, z) { const n = world.get(x, y, z); if (!n) return false; const b = BLOCK_BY_NUM[n]; return !!b && world.solid(x, y, z) && !b.cutout && !SEE.has(b.id) && !b.water; }
/* room for its body: these cells are not solid */
const free = (world, x, y, z) => !world.solid(x, y, z) && !BLOCK_BY_NUM[world.get(x, y, z)]?.water;

// can you see from a to b? (glass, leaves-style cutouts, open doors don't block the view)
export function seeThrough(world, a, b) {
  const d = tA.subVectors(b, a), len = d.length();
  if (len < 0.05) return true;
  d.divideScalar(len);
  const step = 0.2;
  let lx = 1e9, ly = 1e9, lz = 1e9;
  for (let s = 0.3; s < len - 0.15; s += step) {
    const x = Math.floor(a.x + d.x * s), y = Math.floor(a.y + d.y * s), z = Math.floor(a.z + d.z * s);
    if (x === lx && y === ly && z === lz) continue;
    lx = x; ly = y; lz = z;
    const n = world.get(x, y, z);
    if (!n) continue;
    const bl = BLOCK_BY_NUM[n];
    if (!bl || bl.cutout || bl.passable || bl.noCollide || bl.torch || SEE.has(bl.id)) continue;
    return false;
  }
  return true;
}

// ground under a column near y (feet height), null if nothing sensible
function feetAt(world, x, y, z, P) {
  const g = world.groundBelow(x + 0.5, y + 1.2, z + 0.5);
  if (g === null || g < y - 3 || Math.abs(g - P.y) > 4) return null;
  if (!free(world, x, g, z) || !free(world, x, g + 1, z)) return null;
  return g;
}

/* Find a place to peek at you from. Returns { kind, feet, lean, headH, glass, cover } or null.
   kind: 'window' | 'door' | 'tree' | 'corner'
   feet = where it stands (hidden from you), lean = world direction its head pokes out (unit),
   headH = height of its head above its feet (m) or null (= its normal standing height), glass = [x,y,z] of the pane.
   opts: { standH (its standing head height, m), avoid (a spot to not reuse), maxCand } */
export function findPeekSpot(world, P, eye, opts = {}) {
  const R = W.scanRadius, standH = opts.standH || 2.6, px = Math.floor(P.x), py = Math.floor(P.y), pz = Math.floor(P.z);
  const cand = [];
  const push = (s) => {
    const d = Math.hypot(s.feet.x - P.x, s.feet.z - P.z);
    if (d < W.minDist || d > W.maxDist) return;
    if (opts.avoid && s.feet.distanceTo(opts.avoid) < 3) return;
    // its head must be where you can see it… and (except windows) its body hidden behind the cover
    const head = tB.copy(s.feet).setY(s.feet.y + (s.headH ?? standH)).addScaledVector(s.lean, s.kind === 'window' ? 0.2 : 0.75);
    if (!seeThrough(world, eye, head)) return;
    if (s.kind !== 'window' && seeThrough(world, eye, tC.copy(s.feet).setY(s.feet.y + 1.1))) s.w *= 0.35; /* body not really hidden: less good */
    cand.push(s);
  };
  for (let x = px - R; x <= px + R; x++) for (let z = pz - R; z <= pz + R; z++) {
    if ((x - px) * (x - px) + (z - pz) * (z - pz) > R * R) continue;
    for (let y = py - 3; y <= py + 4; y++) {
      const n = world.get(x, y, z);
      const id = n ? BLOCK_BY_NUM[n]?.id : null;
      if (id === 'glass') { // 🪟 a window pane: wall (or more glass) on two opposite sides, open on the other two
        for (const [nx, nz] of DIRS) {
          const ox = x + nx, oz = z + nz, ix = x - nx, iz = z - nz;
          if (!free(world, ox, y, oz) || !free(world, ix, y, iz)) continue;
          const side = (a, b) => wallAt(world, a, y, b) || isGlass(world, a, y, b);
          if (!side(x + nz, z + nx) || !side(x - nz, z - nx)) continue;
          if ((ox + 0.5 - P.x) * nx + (oz + 0.5 - P.z) * nz < 0.6) continue; // the outside = the far side from you
          const g = feetAt(world, ox, y, oz, P);
          if (g === null) continue;
          const headH = y + 0.55 - g;
          if (headH < 0.9 || headH > standH + 0.1) continue;
          push({ kind: 'window', feet: v().set(ox + 0.5 + nx * 0.15, g, oz + 0.5 + nz * 0.15), lean: v().set(-nx, 0, -nz), headH, glass: [x, y, z], cover: v().set(x + 0.5, y + 0.5, z + 0.5), w: W.weights.window });
        }
        continue;
      }
      if (id && LOGS.has(id)) { // 🌳 the base of a tree trunk
        if (LOGS.has(idAt(world, x, y - 1, z)) || !world.solid(x, y - 1, z) || !LOGS.has(idAt(world, x, y + 1, z))) continue;
        const ax = x + 0.5 - P.x, az = z + 0.5 - P.z, al = Math.hypot(ax, az) || 1;
        const fx = Math.floor(x + 0.5 + (ax / al) * 1.05), fz = Math.floor(z + 0.5 + (az / al) * 1.05);
        if (fx === x && fz === z) continue;
        const g = feetAt(world, fx, y, fz, P);
        if (g === null) continue;
        const sd = Math.random() < 0.5 ? 1 : -1;
        push({ kind: 'tree', feet: v().set(x + 0.5 + (ax / al) * 0.95, g, z + 0.5 + (az / al) * 0.95), lean: v().set((-az / al) * sd, 0, (ax / al) * sd), headH: null, glass: null, cover: v().set(x + 0.5, y + 1, z + 0.5), w: W.weights.tree });
        continue;
      }
      if (!n) {
        // 🚪 a door gap in your wall: 2 air (or an open door) between wall blocks, floor under it
        const pass = (yy) => free(world, x, yy, z);
        if (!pass(y) || !pass(y + 1) || !world.solid(x, y - 1, z)) continue;
        for (const [ax, az] of [[1, 0], [0, 1]]) {
          if (!wallAt(world, x + ax, y, z + az) || !wallAt(world, x - ax, y, z - az) || !wallAt(world, x + ax, y + 1, z + az) || !wallAt(world, x - ax, y + 1, z - az)) continue;
          if (!world.isPlaced?.(x + ax, y, z + az)) continue;
          const nx = az, nz = ax; // across the wall
          const out = (x + 0.5 - P.x) * nx + (z + 0.5 - P.z) * nz >= 0 ? 1 : -1;
          const sd = Math.random() < 0.5 ? 1 : -1;
          const fx = x + nx * out + ax * sd, fz = z + nz * out + az * sd; // outside, behind the wall block next to the gap
          const g = feetAt(world, fx, y, fz, P);
          if (g === null || !free(world, x + nx * out, g, z + nz * out)) continue;
          push({ kind: 'door', feet: v().set(fx + 0.5 - ax * sd * 0.2, g, fz + 0.5 - az * sd * 0.2), lean: v().set(-ax * sd, 0, -az * sd), headH: null, glass: null, cover: v().set(x + ax * sd + 0.5, y + 1, z + az * sd + 0.5), w: W.weights.door });
        }
        continue;
      }
      // 🧱 the end of a wall (2+ blocks high) in the open: stands behind it, leans out round the edge
      if (cand.length > 60 || Math.random() > 0.25) continue;
      if (!wallAt(world, x, y, z) || !wallAt(world, x, y + 1, z) || free(world, x, y - 1, z)) continue;
      if (world.solid(x, y + 2, z) && world.solid(x, y + 3, z)) continue; // inside a cliff
      const ax = x + 0.5 - P.x, az = z + 0.5 - P.z;
      const [nx, nz] = Math.abs(ax) > Math.abs(az) ? [Math.sign(ax), 0] : [0, Math.sign(az)];
      const fx = x + nx, fz = z + nz;
      const g = feetAt(world, fx, y, fz, P);
      if (g === null || g > y + 0.5) continue;
      for (const sd of [1, -1]) {
        const lx = nz * sd, lz = nx * sd; // along the wall
        if (!free(world, x + lx, y, z + lz) || !free(world, x + lx, y + 1, z + lz)) continue; // the wall ends here
        push({ kind: 'corner', feet: v().set(fx + 0.5 + lx * 0.1, g, fz + 0.5 + lz * 0.1), lean: v().set(lx, 0, lz), headH: null, glass: null, cover: v().set(x + 0.5, y + 1, z + 0.5), w: W.weights.corner });
        break;
      }
    }
  }
  if (!cand.length) return null;
  let tot = 0; for (const c of cand) tot += c.w;
  let r = Math.random() * tot;
  for (const c of cand) { r -= c.w; if (r <= 0) return c; }
  return cand[cand.length - 1];
}

// a spot for the old fallback: out in the open, no cover (it just stands and peeks its head sideways)
function openSpot(K, P, m) {
  let l = K.landingNear(P, 12, 20) || K.landingNear(P, 6, 14) || K.landingNear(P, 3, 10);
  if (!l && m?.pos && K.world.solid(Math.floor(m.pos.x), Math.floor(m.pos.y) - 1, Math.floor(m.pos.z))) l = m.pos.clone(); /* a tiny island: right where it is */
  if (!l) return null;
  const a = Math.random() < 0.5 ? 1 : -1, dx = P.x - l.x, dz = P.z - l.z, dl = Math.hypot(dx, dz) || 1;
  return { kind: 'open', feet: l.clone(), lean: v().set((-dz / dl) * a, 0, (dx / dl) * a), headH: null, glass: null, cover: null, w: 1 };
}

/* the pose numbers the model reads (s.ww): peek 0..1, side (+1 = lean to its right), kind, headH (model units or 0),
   scare 0..1, charge 0..1, stretch (arm bone × length), swipe 0..1, grab (bool) */
function pose(m) { return (m.wwPose ||= { peek: 0, side: 1, kind: 'corner', headH: 0, coverZ: 0.5, scare: 0, charge: 0, stretch: 1, swipe: 0, grab: false, reach: 0 }); }

export function wwSpotFor(m, K, P, eye, avoid) {
  return findPeekSpot(K.world, P, eye, { standH: K.standH(m), avoid }) || openSpot(K, P, m);
}

/* Make it notice you right now (encounters.js / tests / when you shoot it while it peeks) */
export function wwSpotted(m) {
  const S = m.ww || (m.ww = {});
  if (S.st === 'scare' || S.st === 'charge') return;
  S.st = 'scare'; S.t = 0; S.scared = false; S.broke = false;
}

/* One frame. K = helpers from monsters.js. Returns { handled } (true = it posed + placed itself, skip the rest)
   or { speed, target, noAttack } for the normal walking code. */
export function wwStep(m, dt, ctx, K) {
  const P = ctx.player.pos, eye = ctx.player.eye, world = K.world;
  const S = m.ww || (m.ww = { st: 'seek', t: 0, cd: 0, stretch: 1 });
  const pz = pose(m);
  S.t += dt; S.cd = Math.max(0, (S.cd || 0) - dt);
  const distP = Math.hypot(P.x - m.pos.x, P.z - m.pos.z);
  const faceP = () => { m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); };
  const sideOf = (lean) => { const c = Math.cos(m.yaw), s = Math.sin(m.yaw); return Math.max(-1, Math.min(1, lean.x * c - lean.z * s)); }; /* its local +x = (cos yaw, 0, -sin yaw) */
  const ease = (cur, to, k) => cur + (to - cur) * Math.min(1, dt * k);
  S.stretch = ease(S.stretch ?? 1, S.wantStretch ?? 1, S.st === 'charge' ? 9 : 4);
  pz.stretch = S.stretch;
  S.wantStretch = 1;
  pz.scare = 0; pz.charge = 0; pz.swipe = 0;
  const go = (st, t = 0) => { S.st = st; S.t = 0; S.hold = t; };
  if (ctx.ignorePlayer) { pz.peek = 0; return { handled: false }; }
  // standing still at its spot, posed by us
  const stay = (peekTo, extra) => {
    m.pos.copy(S.spot.feet); m.vel.set(0, 0, 0);
    faceP();
    pz.peek = ease(pz.peek, peekTo, peekTo > pz.peek ? 1 / Math.max(0.3, W.peekIn) * 2.2 : 6);
    pz.side = sideOf(S.spot.lean); pz.kind = S.spot.kind;
    pz.headH = S.spot.headH != null ? S.spot.headH / m.scale : 0;
    pz.coverZ = (S.spot.kind === 'window' ? 0.65 : S.spot.kind === 'tree' ? 0.45 : 0.5) / m.scale; /* how far in front of it the cover is */
    let lookYaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z) - m.yaw; lookYaw = Math.atan2(Math.sin(lookYaw), Math.cos(lookYaw));
    const lookPitch = -Math.atan2(P.y + 1.6 - (m.pos.y + (S.spot.headH ?? K.standH(m))), Math.max(0.5, distP));
    if (m.model.head) m.model.head.rotation.set(0, 0, 0);
    m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: 1, alert: true, lookYaw, lookPitch, ww: pz, ...(extra || {}) });
    return { handled: true };
  };
  // the cover is gone (you broke the window / chopped the tree)? find another spot
  if (S.spot && (S.st === 'hide' || S.st === 'peek')) {
    const g = S.spot.glass;
    if ((g && !isGlass(world, g[0], g[1], g[2])) || (S.spot.cover && S.spot.kind !== 'window' && !world.solid(Math.floor(S.spot.cover.x), Math.floor(S.spot.cover.y), Math.floor(S.spot.cover.z)))) { S.spot = null; go('seek'); }
  }

  if (S.st === 'seek') {
    pz.peek = ease(pz.peek, 0, 5);
    S.retry = (S.retry || 0) - dt;
    if (!S.spot && S.retry <= 0) { S.retry = 1.5; /* the search scans a lot of blocks: not every frame */ S.spot = wwSpotFor(m, K, P, eye, S.lastFeet); S.t = 0; K.stats.spots = (K.stats.spots || 0) + 1; if (S.spot) K.stats[S.spot.kind] = (K.stats[S.spot.kind] || 0) + 1; }
    if (!S.spot) return { handled: false, speed: 0, noAttack: true };
    const d = m.pos.distanceTo(S.spot.feet);
    const seen = K.seenBy(m, ctx, 0.55, 70);
    const toSpot = tA.subVectors(S.spot.feet, eye).normalize().dot(ctx.player.dir);
    if (d < 0.9 || (!seen && (toSpot < 0.5 || S.t > W.walkTime)) || S.t > W.walkTime * 2.5) {
      if (d > 0.9) K.stats.slips = (K.stats.slips || 0) + 1;
      m.pos.copy(S.spot.feet);
      go('hide'); S.hold = S.firstHide ?? rand(W.hideMin, W.hideMax); S.firstHide = undefined;
      return stay(0);
    }
    return { handled: false, speed: m.def.speed * 0.75, target: S.spot.feet, noAttack: true };
  }
  if (S.st === 'hide') {
    if (S.t > S.hold) go('peek');
    return stay(0);
  }
  if (S.st === 'peek') {
    // slow knuckle cracks / glass taps now and then
    S.soundT = (S.soundT ?? rand(2, 4)) - dt;
    if (S.soundT <= 0) { S.soundT = rand(5, 9); K.audio.voice(m.id, 'idle', m.pos, 0.6); }
    const r = stay(1);
    const head = m.model.head;
    if (pz.peek > 0.4 && S.cd <= 0 && head) {
      head.getWorldPosition(tC);
      const toH = tB.subVectors(tC, eye), dH = toH.length();
      const looking = dH < W.spotRange && toH.divideScalar(dH).dot(ctx.player.dir) > W.spotDot && seeThrough(world, eye, tC);
      S.spotT = looking ? (S.spotT || 0) + dt : Math.max(0, (S.spotT || 0) - dt * 2);
      if (S.spotT >= W.spotTime || m.hurtT > 0 || distP < 2.2) { S.spotT = 0; wwSpotted(m); K.stats.spotted = (K.stats.spotted || 0) + 1; }
    }
    if (S.st === 'peek' && S.t > W.peekMax) { S.lastFeet = S.spot.feet.clone(); S.spot = null; go('seek'); }
    return r;
  }
  if (S.st === 'scare') {
    const k = Math.min(1, S.t / W.scareTime);
    if (!S.scared) {
      S.scared = true;
      K.audio.voice(m.id, 'reveal', m.pos, 1.2);
      K.audio.play('scream', { pos: m.pos, vol: 0.8 });
      ctx.scare?.(m.id, m, m.pos.distanceTo(eye) < W.scareScreenRange);
      ctx.shake(0.5);
      K.stats.scares = (K.stats.scares || 0) + 1;
    }
    // its arms burst through the window it was peeking in
    if (k > 0.55 && !S.broke) {
      S.broke = true;
      const g = S.spot?.glass;
      if (g && W.breaksGlass && isGlass(world, g[0], g[1], g[2]) && !world.isReinforced(g[0], g[1], g[2]) && !BLOCK_BY_NUM[world.get(g[0], g[1], g[2])]?.reinforced) {
        world.set(g[0], g[1], g[2], 0);
        K.fx.blockBreak(g[0], g[1], g[2], ['#cfe8f4', '#9cc4da', '#ffffff']);
        K.audio.play('glassShatter', { pos: S.spot.cover });
        K.stats.glassBroken = (K.stats.glassBroken || 0) + 1;
      }
    }
    S.wantStretch = 1 + (k > 0.5 ? (k - 0.5) * 1.6 : 0);
    pz.peek = ease(pz.peek, 0, 3);
    pz.scare = k;
    if (k >= 1) { go('charge'); S.bestD = distP; S.stuckT = 0; S.swipeT = 0.3; S.swipeN = 0; S.windup = 0; K.stats.charges = (K.stats.charges || 0) + 1; }
    if (S.spot) { /* it lunges OUT from behind its tree / wall (at a window it stays and its arms come through) */
      m.pos.copy(S.spot.feet); m.vel.set(0, 0, 0);
      if (S.spot.kind !== 'window') {
        const out = Math.min(1, k * 3) * 1.1, nx = S.spot.feet.x + S.spot.lean.x * out, nz = S.spot.feet.z + S.spot.lean.z * out;
        if (!world.solid(Math.floor(nx), Math.floor(m.pos.y + 0.3), Math.floor(nz)) && !world.solid(Math.floor(nx), Math.floor(m.pos.y + 1.3), Math.floor(nz))) m.pos.set(nx, m.pos.y, nz);
      }
    }
    faceP();
    let lookYaw = 0; const lookPitch = -Math.atan2(P.y + 1.6 - (m.pos.y + K.standH(m)), Math.max(0.5, distP));
    if (m.model.head) m.model.head.rotation.set(0, 0, 0);
    m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: 1, alert: true, lookYaw, lookPitch, ww: pz });
    return { handled: true };
  }
  if (S.st === 'charge') {
    pz.peek = 0; pz.charge = 1;
    if (pz.kind === 'window' && !(S.spot?.kind === 'window' && m.pos.distanceTo(S.spot.feet) < 1.5)) { pz.kind = 'open'; pz.headH = 0; } /* left the window: stands up */
    const dy = Math.abs(P.y - m.pos.y);
    const atWin = S.spot?.kind === 'window' && m.pos.distanceTo(S.spot.feet) < 1.5;
    const sh = atWin ? tC.copy(S.spot.cover) : tC.copy(m.pos).setY(m.pos.y + K.standH(m) * 0.8); /* at a window its arms come in through the pane */
    const clear = dy < 4 && world.clearLine(sh, eye);
    const reachM = W.armReach * Math.max(1, m.scale * 0.85);
    const stretchFor = (d) => Math.min(W.maxStretch * Math.max(1, m.scale * 0.85) / Math.max(0.5, m.scale), Math.max(1, (d - 0.65 * m.scale) / (K.armLen(m) || 1.7)));
    // arms always reaching out at you; all the way when you are in reach
    const want = clear && distP < reachM + 2 ? Math.min(distP, reachM) : clear ? reachM * 0.6 : 0; /* walls in the way: arms in (no reaching through walls) */
    S.wantStretch = stretchFor(want);
    // long-arm swipes / grabs
    S.swipeT -= dt;
    if (S.windup > 0) {
      S.windup -= dt;
      pz.swipe = 1 - S.windup / W.swipeWindup;
      if (S.windup <= 0) {
        S.swipeN++;
        const grab = S.swipeN % W.grabEvery === 0;
        if (distP < reachM + 0.6 && dy < 3.5 && world.clearLine(sh, eye)) {
          ctx.hurt(m.dmg * (grab ? W.grabDmg : W.swipeDmg), m.pos.clone(), m, grab ? { pull: true, knock: W.grabKnock } : { knock: 1.2 });
          K.audio.play(grab ? 'shove' : 'hit', { pos: P });
          K.stats[grab ? 'grabs' : 'swipes'] = (K.stats[grab ? 'grabs' : 'swipes'] || 0) + 1;
        } else K.audio.play('whoosh', { pos: m.pos });
        S.lastSwipe = 0.5; S.grab = grab;
      }
      S.wantStretch = stretchFor(Math.min(distP + 0.3, reachM));
    } else if (S.swipeT <= 0 && clear && distP < reachM + 0.6 && distP > 0.8) {
      S.windup = W.swipeWindup; S.swipeT = W.swipeEvery;
      K.audio.play('shoveWind', { pos: m.pos });
    }
    if (S.lastSwipe > 0) { S.lastSwipe -= dt; pz.swipe = Math.max(pz.swipe, S.lastSwipe / 0.5); }
    pz.grab = !!S.grab;
    pz.reach = distP / m.scale;
    // can't get to you? give up after a while
    if (distP < S.bestD - 0.5) { S.bestD = distP; S.stuckT = 0; } else S.stuckT += dt;
    if (S.t > W.chargeTime || (S.stuckT > W.stuckGiveUp && distP > reachM * 0.8)) { go('retreat'); K.stats.retreats = (K.stats.retreats || 0) + 1; }
    // came from a window: if you are in reach through it, it stays there and reaches IN through the broken pane
    if (atWin && clear && distP < reachM) { S.stuckT = Math.max(0, S.stuckT - dt * 0.5); faceP(); m.vel.x = 0; m.vel.z = 0; return { handled: false, speed: 0, target: P, noAttack: true }; }
    return { handled: false, speed: m.def.speed * (m.evoSpeed || 1) * W.chargeSpeed, target: P, noAttack: false };
  }
  if (S.st === 'retreat') {
    S.wantStretch = 1; pz.kind = 'open'; pz.headH = 0;
    const ax = m.pos.x - P.x, az = m.pos.z - P.z, al = Math.hypot(ax, az) || 1;
    const away = tB.set(m.pos.x + (ax / al) * 6, m.pos.y, m.pos.z + (az / al) * 6);
    const seen = K.seenBy(m, ctx, 0.55, 70);
    if (S.t > W.retreatTime && (!seen || S.t > W.retreatTime + 5)) {
      K.fx.burst(m.pos.clone().setY(m.pos.y + K.standH(m) * 0.5), ['#0b0a10', '#1b1726'], 12, 1, 0.12, 0.6, -1, { spread: 0.6, spreadY: 1.2 });
      S.lastFeet = S.spot ? S.spot.feet.clone() : m.pos.clone();
      S.spot = wwSpotFor(m, K, P, eye, S.lastFeet);
      S.cd = rand(W.scareCooldown[0], W.scareCooldown[1]);
      if (S.spot) { m.pos.copy(S.spot.feet); go('hide'); S.hold = S.cd; S.stretch = 1; return stay(0); }
      go('seek');
    }
    return { handled: false, speed: m.def.speed * 0.7, target: away.clone(), noAttack: true };
  }
  go('seek');
  return { handled: false };
}
