// 👾 Monster brains. Each type has its own behaviour (see data/monsters.js).
// They rise out of the void at night, walk/jump/float over your island, and crumble to dust when beaten.
import * as THREE from 'three';
import { dec } from './world.js';
import { buildMonster } from './monsterModels.js';
import { MONSTERS } from './data/monsters.js';
import { B, BLOCK_BY_NUM } from './data/blocks.js';
import { audio } from './audio.js';
import { BIG, KNOCKBACK, TWITCH, MONSTER_HP_MULT, DEFENCE, RAM, GRAB_TIME } from './data/balance.js';

const V = () => new THREE.Vector3();
const tmp = V(), tmp2 = V(), tmp3 = V(), tmp4 = V();
const hash = (t) => { const x = Math.sin(t * 127.1) * 43758.5; return x - Math.floor(x); };
// these never come in a HUGE size (they are already big, or the disguise would look silly)
// 🦇 flyers that are solid: they bump into blocks instead of flying through them (ghosts + smoke still drift through)
const SOLID_FLYERS = new Set(['hollowBat', 'gargoyle', 'cinderWraith', 'weeper']);
const NO_HUGE = new Set(['hanger', 'mimic', 'copycat', 'watcher', 'windowWatcher', 'timberStalker', 'stoneLurker', 'bloodGiant', 'staticTower', 'bellmast', 'stiltRam']);
export const canBeHuge = (id) => !NO_HUGE.has(id) && !MONSTERS[id]?.pack && !MONSTERS[id]?.boss;
const LOGS = new Set(['driftLog', 'pineLog', 'paleLog', 'duskLog', 'bogLog']);
const LEAVES = new Set(['gloomleaf', 'pineLeaves', 'paleLeaves', 'duskLeaves', 'bogLeaves']);
// world.blocks keys are packed numbers (see world.js enc)
const decKey = (k) => dec(k); // v19: the big-world key format lives in world.js

export function createMonsters(scene, world, fx) {
  const list = [];
  const ringGeo = new THREE.RingGeometry(1.2, 1.5, 32);
  ringGeo.rotateX(-Math.PI / 2);

  function spawn(id, pos, opts = {}) {
    const def = MONSTERS[id];
    const model = buildMonster(id);
    // 🗿 BIG monsters: some types are just big (def.size), and any normal one can rarely be HUGE
    const huge = opts.huge ?? (!opts.guardian && canBeHuge(id) && Math.random() < BIG.hugeChance);
    const scale = (opts.guardian ? opts.scale || 1.6 : 1) * (def.size || 1) * (huge ? BIG.hugeScale : 1) * (opts.small ? 0.55 : 1); // small = a split Magma Hopper
    const hpMul = (opts.hpMult || 1) * (huge ? BIG.hugeHp : 1) * (def.wild ? 1 : MONSTER_HP_MULT) * (opts.small ? 0.4 : 1); // Wild World mobs (Rotwalker, Bonebow...) are normal mobs, not horror monsters
    model.group.scale.setScalar(scale);
    scene.add(model.group);
    const m = {
      id, def, model, scale, small: !!opts.small, riseT: opts.rise ? 1.3 : 0,
      pos: pos.clone(), vel: V(),
      hp: def.hp * hpMul, maxHp: def.hp * hpMul, huge,
      dmg: def.dmg * (opts.dmgMult || 1),
      guardian: !!opts.guardian, home: opts.home ? opts.home.clone() : null, platform: opts.platform || null,
      state: opts.emerge ? 'emerge' : 'walk', landing: opts.landing ? opts.landing.clone() : null,
      attackCd: 1, attackT: 0, t: Math.random() * 10, onGround: false, alive: true, dying: 0,
      reveal: (id === 'mimic' || id === 'ratMimic') && !opts.guardian ? 0 : 1, lookT: 0, tpT: 3 + Math.random() * 2, circleA: Math.random() * 6, dashT: 0,
      soundT: 2 + Math.random() * 6, knockT: 4, buried: !!def.burrows && !opts.surface && !opts.guardian, thudT: 1, throwReady: !!def.perches, slips: 0, seenT: 0, movedSince: 0, stompT: 0, tickT: Math.random() * 4, screamed: false, hopT: 1, yaw: 0, hurtT: 0, blood: !!opts.blood, lungeT: 0, climb: 0, frozen: false,
    };
    if (opts.blood) model.setEyeColor(0xff2020);
    if (model.setMaskColors && api.maskColors) model.setMaskColors(...api.maskColors); // 🎭 your colours on its mask
    if (m.guardian) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xb366ff, transparent: true, opacity: 0.7, depthWrite: false }));
      ring.scale.setScalar(scale * 0.8);
      m.ring = ring;
      scene.add(ring);
    }
    model.group.position.copy(m.pos);
    list.push(m);
    return m;
  }

  // 🌲 thrown trees (Timber-Stalker)
  const projectiles = [];
  const logMat = new THREE.MeshLambertMaterial({ color: '#4a3523' }), leafMat = new THREE.MeshLambertMaterial({ color: '#2e4d25' });
  function throwTree(m, from, P, ctx, big) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.7, big ? 3.2 : 2.2, 0.7), logMat);
    g.add(trunk);
    if (big) { const l = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), leafMat); l.position.y = 1.9; g.add(l); }
    g.position.copy(from);
    scene.add(g);
    const pv = ctx.player.vel || { x: 0, z: 0 };
    const target = tmp4.set(P.x + pv.x * 0.4, P.y + 0.9, P.z + pv.z * 0.4);
    const d = from.distanceTo(target), T = Math.max(0.6, Math.min(1.5, d / 15)), G = 14;
    const vel = new THREE.Vector3().subVectors(target, from).divideScalar(T); vel.y += 0.5 * G * T;
    projectiles.push({ g, vel, G, ttl: 4, m, spin: new THREE.Vector3(Math.random() * 6 - 3, 0, 5) });
    audio.play('whoosh', { pos: from });
  }
  // 🔥 v14b fireballs (Cinder Wraith, Weeper)
  const fireGeo = new THREE.IcosahedronGeometry(0.22, 0), fireMat = new THREE.MeshBasicMaterial({ color: '#ff8a2a', toneMapped: false }), fireCore = new THREE.MeshBasicMaterial({ color: '#ffe08a', toneMapped: false });
  function shootFire(m, from, P, ctx, big) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(fireGeo, fireMat)); const core = new THREE.Mesh(fireGeo, fireCore); core.scale.setScalar(0.55); g.add(core);
    g.scale.setScalar(big ? 2.2 : 1);
    g.position.copy(from);
    scene.add(g);
    const pv = ctx.player.vel || { x: 0, z: 0 };
    const target = tmp4.set(P.x + pv.x * 0.25, P.y + 1.1, P.z + pv.z * 0.25);
    const vel = new THREE.Vector3().subVectors(target, from).normalize().multiplyScalar(big ? 11 : 15);
    projectiles.push({ g, vel, G: 0, ttl: 4, m, fire: true, big, spin: new THREE.Vector3(3, 4, 0) });
    audio.play('whoosh', { pos: from, vol: 0.7 });
  }
  // 🏹 Bonebow arrows
  const arrowGeo = new THREE.BoxGeometry(0.04, 0.04, 0.6), arrowMat = new THREE.MeshLambertMaterial({ color: '#8a6a45' });
  function shootArrow(m, from, P, ctx) {
    const g = new THREE.Mesh(arrowGeo, arrowMat);
    g.position.copy(from);
    scene.add(g);
    const target = tmp4.set(P.x, P.y + 1.2, P.z);
    const d = from.distanceTo(target), T = Math.max(0.25, d / 24), G = 9;
    const vel = new THREE.Vector3().subVectors(target, from).divideScalar(T); vel.y += 0.5 * G * T;
    vel.x += (Math.random() - 0.5) * 1.2; vel.z += (Math.random() - 0.5) * 1.2; // not perfect aim
    projectiles.push({ g, vel, G, ttl: 3, m, arrow: true, spin: new THREE.Vector3() });
    audio.play('twig', { pos: from, vol: 0.8 });
  }
  function updateProjectiles(dt, ctx) {
    const P = ctx.player.pos;
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.ttl -= dt;
      pr.vel.y -= pr.G * dt;
      pr.g.position.addScaledVector(pr.vel, dt);
      if (pr.arrow) pr.g.lookAt(tmp3.copy(pr.g.position).add(pr.vel));
      else { pr.g.rotation.x += pr.spin.x * dt; pr.g.rotation.z += pr.spin.z * dt; }
      const p = pr.g.position;
      if (pr.fire) {
        if (Math.random() < dt * 30) fx.burst(p.clone(), ['#ff8a2a', '#ffd27a', '#c2361a'], 1, 0.4, pr.big ? 0.14 : 0.08, 0.35, -2);
        const r = pr.big ? 1.0 : 0.6;
        const hitF = Math.hypot(p.x - P.x, p.z - P.z) < r && p.y > P.y - 0.2 && p.y < P.y + 2;
        if (hitF || world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) || pr.ttl <= 0) {
          if (hitF) ctx.hurt(pr.m.dmg * (pr.big ? 1.4 : 1), p.clone().setY(P.y), pr.m, { knock: pr.big ? 1.6 : 0.8 });
          fx.burst(p.clone(), ['#ff8a2a', '#ffd27a', '#c2361a', '#3a1a10'], pr.big ? 26 : 12, pr.big ? 4 : 2.5, 0.1, 0.6, 4);
          audio.play('crumble', { pos: p, vol: pr.big ? 0.9 : 0.5 });
          scene.remove(pr.g); projectiles.splice(i, 1); continue;
        }
        continue;
      }
      const hitP = pr.arrow ? Math.hypot(p.x - P.x, p.z - P.z) < 0.6 && p.y > P.y && p.y < P.y + 1.9 : Math.hypot(p.x - P.x, p.z - P.z) < 1.5 && p.y > P.y - 0.8 && p.y < P.y + 2.6;
      if (pr.arrow && (hitP || world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) || pr.ttl <= 0)) {
        if (hitP) ctx.hurt(pr.m.dmg, p.clone().setY(P.y), pr.m, { knock: 0.5 });
        scene.remove(pr.g); projectiles.splice(i, 1); continue;
      }
      const hitB = pr.ttl < 3.6 && world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
      if (hitP || hitB || pr.ttl <= 0) {
        if (hitP) ctx.hurt(pr.m.dmg * 0.9, p.clone().setY(P.y), pr.m, { knock: 2.2 });
        fx.burst(p.clone(), ['#4a3523', '#2e4d25', '#6b5136'], 22, 4, 0.14, 0.8, 9, { spread: 1.2 });
        audio.play('treeCrash', { pos: p });
        ctx.shake(hitP ? 0.8 : 0.4);
        scene.remove(pr.g);
        projectiles.splice(i, 1);
      }
    }
  }
  // rip a whole tree out (the logs drop, leaves vanish). Returns how many blocks.
  function ripTree(x, y, z, ctx) {
    const seen = new Set(), queue = [[x, y, z]];
    let n = 0, logs = 0;
    while (queue.length && n < 90) {
      const [a, b, c] = queue.shift();
      const k = a + ',' + b + ',' + c;
      if (seen.has(k)) continue;
      seen.add(k);
      const id = BLOCK_BY_NUM[world.get(a, b, c)]?.id;
      if (!id || !(LOGS.has(id) || LEAVES.has(id))) continue;
      world.set(a, b, c, 0);
      n++;
      if (LOGS.has(id)) { logs++; ctx.drop?.(id, 1, a, b, c); }
      if (n % 3 === 0) fx.blockBreak(a, b, c, LOGS.has(id) ? ['#4a3523', '#6b5136'] : ['#2e4d25', '#1e3519']);
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) queue.push([a + dx, b + dy, c + dz]);
    }
    return { n, logs };
  }
  // a tree near the player: the top log of a log column (the Timber-Stalker sits on top of its leaves)
  function findTreeTop(P, minD = 8, maxD = 28) {
    if (world.cols) { // 🌍 Wild World: look at the generated trees around you
      for (let i = 0; i < 80; i++) {
        const a = Math.random() * Math.PI * 2, d = minD + Math.random() * (maxD - minD);
        const x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d);
        if (!world.hasColumn(x >> 4, z >> 4)) continue;
        for (let y = Math.floor(P.y) + 16; y > Math.floor(P.y) - 6; y--) {
          const id = BLOCK_BY_NUM[world.get(x, y, z)]?.id;
          if (LOGS.has(id)) {
            let top = y + 1;
            while (world.solid(x, top, z) && top < y + 6) top++;
            if (top > y + 1) return { x, y, z, top };
            break;
          }
          if (id && id !== 'air' && !LEAVES.has(id)) break;
        }
      }
      return null;
    }
    const cand = [];
    for (const [k, num] of world.blocks) {
      const id = BLOCK_BY_NUM[num]?.id;
      if (!LOGS.has(id)) continue;
      const [x, y, z] = decKey(k);
      const d = Math.hypot(x + 0.5 - P.x, z + 0.5 - P.z);
      if (d < minD || d > maxD || Math.abs(y - P.y) > 10) continue;
      if (LOGS.has(BLOCK_BY_NUM[world.get(x, y + 1, z)]?.id)) continue; // not the top log
      let top = y + 1;
      while (world.solid(x, top, z) && top < y + 5) top++;
      cand.push({ x, y, z, top });
      if (cand.length > 40) break;
    }
    return cand.length ? cand[Math.floor(Math.random() * cand.length)] : null;
  }
  // is the monster on your screen with nothing in the way?
  function seenBy(m, ctx, minDot, maxD = 40) {
    const c = tmp4.copy(m.pos).setY(m.pos.y + height(m) * 0.6);
    if (c.distanceTo(ctx.player.eye) > maxD) return false;
    const d = tmp3.subVectors(c, ctx.player.eye).normalize().dot(ctx.player.dir);
    return d > minDot && world.clearLine(ctx.player.eye, c.clone());
  }
  // 😵 a jerky, glitchy head twitch (or the whole body if the model has no head)
  function twitchHead(m) {
    const k = Math.floor(m.t * 14);
    const h = m.model.head;
    if (h) { const k2 = Math.floor(m.t * 3); const tz = (hash(k2) - 0.5) * 0.9, ty = (hash(k2 + 0.5) - 0.5) * 0.5, tx = (hash(k2 + 0.25) - 0.5) * 0.3; m.tw = m.tw || { x: 0, y: 0, z: 0 }; const e = 0.35; m.tw.x += (tx - m.tw.x) * e; m.tw.y += (ty - m.tw.y) * e; m.tw.z += (tz - m.tw.z) * e; h.rotation.set(m.tw.x, m.tw.y, m.tw.z); void k; } // v18: eased, ~3 new poses a second (was 14 random snaps)
    else m.model.group.rotation.z = (hash(k) - 0.5) * 0.3;
  }
  function afterTwitch(m, P, distP, ctx) {
    if (m.id === 'windowWatcher') { m.charged = true; m.chargeT = 3; audio.voice(m.id, 'reveal', m.pos); ctx.shake(0.3); }
    else if (m.id === 'watcher') { teleport(m, P, Math.max(2.6, distP * 0.45)); audio.play('vanish', { pos: m.pos }); m.lookT = 0; }
    else if (m.id === 'hollowDweller') { m.lungeCd = 0; m.frozenT = 7; }
    else if (m.id === 'copycat' && !m.revealing) { m.revealing = true; audio.voice('copycat', 'reveal', m.pos); ctx.shake(0.3); }
  }
  // 💥 Treeper burst: breaks blocks around it (not reinforced / workstations / deeprock), hurts + pushes you
  function explode(m, ctx) {
    const c = m.pos.clone().setY(m.pos.y + 0.6), R = 2.6, P = ctx.player.pos;
    let broke = 0;
    for (let x = -3; x <= 3; x++) for (let y = -2; y <= 3; y++) for (let z = -3; z <= 3; z++) {
      const bx = Math.floor(c.x) + x, by = Math.floor(c.y) + y, bz = Math.floor(c.z) + z;
      if (Math.hypot(bx + 0.5 - c.x, by + 0.5 - c.y, bz + 0.5 - c.z) > R) continue;
      const n = world.get(bx, by, bz);
      if (!n) continue;
      const nb = BLOCK_BY_NUM[n];
      if (n === B('oneBlock') || nb.reinforced || world.isReinforced(bx, by, bz) || nb.use || nb.hard >= 90 || nb.water) continue;
      world.set(bx, by, bz, 0);
      broke++;
      if (broke % 3 === 0) fx.blockBreak(bx, by, bz, ['#5a4430', '#3f7a3a', '#777']);
      if (Math.random() < 0.25) ctx.drop?.(nb.drop === undefined ? nb.id : nb.drop, 1, bx, by, bz);
    }
    fx.burst(c, ['#3f7a3a', '#ff7a2a', '#ffd23a', '#2a2a2a'], 50, 7, 0.22, 1.0, 6, { spread: 1.5 });
    audio.play('pound', { pos: c });
    audio.play('treeCrash', { pos: c });
    const d = c.distanceTo(tmp4.set(P.x, P.y + 0.9, P.z));
    if (d < 5.5) ctx.hurt(m.dmg * (1 - d / 6), c, m, { knock: 2.6, blast: true });
    ctx.shake(Math.max(0.3, 1.4 - d * 0.15));
    api.explosions = (api.explosions || 0) + 1;
    m.alive = false; m.dying = 0.01; // gone in the blast (no loot)
  }
  function burstOut(m, P, ctx) {
    // 🪨 the Stone-Lurker bursts out of the ground next to you
    let spot = null;
    const g = world.groundBelow(m.pos.x, P.y + 3, m.pos.z);
    if (g !== null && Math.abs(g - P.y) < 4) spot = new THREE.Vector3(m.pos.x, g, m.pos.z);
    spot ||= landingNear(P);
    if (!spot) { m.pos.y = P.y - 4; m.burstWait = 2; return; }
    m.pos.copy(spot);
    m.buried = false;
    m.model.group.visible = true;
    m.burstT = 1.3;
    m.vel.set(0, 0, 0);
    fx.burst(spot.clone().setY(spot.y + 0.5), ['#4c4b4e', '#2c2b2e', '#6a5a4a', '#ff7a2a'], 40, 7, 0.2, 1.1, 10, { spread: 2.2 });
    audio.voice(m.id, 'reveal', spot, 1.2);
    audio.play('pound', { pos: spot });
    ctx.shake(1.3);
  }
  function radius(m) { return Math.max(0.35, (m.model.radius || 0.5) * m.scale); }
  function height(m) { return (m.model.height || 2) * m.scale; }

  function kill(m, ctx, silent) {
    if (!m.alive) return;
    m.alive = false;
    m.dying = 0.6;
    if (!silent) {
      fx.crumble(m.pos, height(m), m.blood ? '#ff4040' : '#c8b8ff');
      audio.play('crumble', { pos: m.pos });
      ctx && ctx.onKill && ctx.onKill(m);
    }
  }
  function remove(m) {
    m.model.group.visible = true;
    scene.remove(m.model.group);
    if (m.ring) scene.remove(m.ring);
    list.splice(list.indexOf(m), 1);
  }

  function nearTorch(p, r) {
    for (const t of world.torches.values()) if (t.position.distanceToSquared(p) < r * r) return true;
    for (const l of api.lights) if (l.distanceToSquared(p) < (r + 6) * (r + 6)) return true; // 🔥 flares light a big area
    return false;
  }

  function walkToward(m, target, speed, dt) {
    tmp.subVectors(target, m.pos); tmp.y = 0;
    const d = tmp.length();
    if (d > 0.05) {
      tmp.divideScalar(d);
      m.vel.x += (tmp.x * speed - m.vel.x) * Math.min(1, dt * 6);
      m.vel.z += (tmp.z * speed - m.vel.z) * Math.min(1, dt * 6);
      m.yaw = Math.atan2(tmp.x, tmp.z);
    }
    return d;
  }

  const api = {
    list,
    lights: [], // extra light spots (burning flares)
    spawn,
    count: () => list.filter((m) => m.alive && !m.guardian).length,
    clear() { for (const m of [...list]) remove(m); for (const pr of projectiles) scene.remove(pr.g); projectiles.length = 0; },
    canBeHuge,
    projectiles,
    findTreeTop: (P, a, b) => findTreeTop(P, a, b),
    twitchHead: (m) => twitchHead(m),
    // Ray vs. monster capsules. Returns nearest { monster, dist, headshot }.
    rayHit(o, d, maxD) {
      let best = null;
      for (const m of list) {
        if (!m.alive) continue;
        const r = radius(m) * 1.1, h = height(m);
        // closest approach between ray and vertical segment
        const ax = m.pos.x, az = m.pos.z;
        const ox = o.x - ax, oz = o.z - az;
        const a = d.x * d.x + d.z * d.z;
        let t = a > 1e-6 ? -(ox * d.x + oz * d.z) / a : 0;
        // sample a few t around the closest horizontal approach
        for (const tt of [t, t - r, t + r]) {
          if (tt < 0 || tt > maxD) continue;
          const px = o.x + d.x * tt, py = o.y + d.y * tt, pz = o.z + d.z * tt;
          const hd = Math.hypot(px - ax, pz - az);
          if (hd <= r && py >= m.pos.y - 0.1 && py <= m.pos.y + h) {
            if (!best || tt < best.dist) best = { monster: m, dist: tt, headshot: py > m.pos.y + h * 0.78 };
            break;
          }
        }
      }
      return best;
    },
    hurt(m, dmg, ctx) {
      if (!m.alive) return;
      if (api.dmgMul) dmg *= api.dmgMul(m); // 🦇 v27 Bloodhound: wounded monsters take more
      m.hp -= dmg;
      m.hurtT = 0.12;
      if (m.id === 'mimic' && m.reveal < 1 && !m.revealing) { m.revealing = true; audio.voice('mimic', 'reveal', m.pos); }
      if (m.id === 'watcher') m.lookT += 0.4;
      if (m.id === 'copycat' && !m.revealing) { m.revealing = true; audio.voice('copycat', 'reveal', m.pos); }
      if (m.id === 'mimic' && !m.raged && m.hp < m.maxHp * 0.5) { m.raged = true; m.dmg *= 1.3; audio.voice('mimic', 'rage', m.pos); } // 😡 enraged: rising shriek
      if (m.def.blind) { m.heard = null; m.huntT = 3; m.hearHurt = true; }
      if (m.def.neutral && !m.angry) { m.angry = true; audio.voice(m.id, 'chase', m.pos); } // 🐗 you made it angry
      if (m.hp <= 0) kill(m, ctx);
    },
    killAll(ctx, filter = () => true) { for (const m of list) if (m.alive && filter(m)) kill(m, ctx, false); },
    // quietly disappear (a sighting that vanishes) — no reward, no crumble burst
    vanish(m, puff = true) { if (!m.alive) return; m.alive = false; m.dying = 0.35; if (puff) fx.burst(m.pos.clone().setY(m.pos.y + height(m) * 0.6), ['#0b0a10', '#1b1726'], 10, 1, 0.12, 0.6, -1, { spread: 0.6, spreadY: height(m) * 0.5 }); },
    height: (m) => height(m),
    fadeAway(filter) { for (const m of list) if (m.alive && filter(m)) { m.alive = false; m.dying = 1.2; fx.crumble(m.pos, height(m)); } },

    // ctx: { player:{pos, eye, dir}, hurt(dmg, from), onKill, blood, night, shake(v) }
    update(dt, ctx) {
      const P = ctx.player.pos;
      updateProjectiles(dt, ctx);
      let staticLevel = 0, glitchLevel = 0, warpLevel = 0, listenerNear = false;
      // v18: monsters keep a little personal space (no stacking into one pile)
      const alive = list.filter((m) => m.alive && !m.buried && !m.hanging && !m.frozen);
      for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i], b = alive[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz, R = radius(a) + radius(b) + 0.6;
        if (d2 > R * R || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), push = (R - d) / R * 3 * dt, nx = dx / d, nz = dz / d;
        const okAt = (m, x, z) => !world.solid(Math.floor(x), Math.floor(m.pos.y + 0.5), Math.floor(z));
        if (okAt(a, a.pos.x - nx * push, a.pos.z - nz * push)) { a.pos.x -= nx * push; a.pos.z -= nz * push; }
        if (okAt(b, b.pos.x + nx * push, b.pos.z + nz * push)) { b.pos.x += nx * push; b.pos.z += nz * push; }
      }
      for (const m of [...list]) {
        m.t += dt;
        if (!m.alive) {
          m.dying -= dt;
          m.model.group.scale.setScalar(m.scale * Math.max(0.01, m.dying / 0.6));
          m.model.group.position.y += dt * 0.6;
          if (m.dying <= 0) remove(m);
          continue;
        }
        const def = m.def;
        // v18: rising up out of the ground (no popping in)
        if (m.riseT > 0) {
          m.riseT -= dt;
          m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: m.reveal, alert: true });
          place(m);
          m.model.group.position.y -= Math.max(0, m.riseT) / 1.3 * height(m) * 1.05;
          if (Math.random() < dt * 14) fx.burst(m.pos.clone().setY(m.pos.y + 0.1), ['#3a2e24', '#22201c', '#5a4a3a'], 2, 1.4, 0.08, 0.6, 6, { spread: radius(m) * 1.5 });
          continue;
        }
        // 🔥 burning (Incendiary Mag): damage over time + little flames
        if (m.burnT > 0) {
          m.burnT -= dt;
          if (Math.random() < dt * 14) fx.burst(m.pos.clone().setY(m.pos.y + height(m) * (0.3 + Math.random() * 0.6)), ['#ff8a2a', '#ffd27a', '#ff4a1a'], 1, 0.5, 0.09, 0.45, -3, { spread: radius(m) });
          ctx.hurtMonster?.(m, m.burnDps * dt);
          if (!m.alive) continue;
        }
        // 🧟 v20: hunting a villager (main.js picks the prey) — walk at it, lunge, hit
        if (m.prey) {
          const v = m.prey, d = Math.hypot(v.pos.x - m.pos.x, v.pos.z - m.pos.z);
          m.attackCd = (m.attackCd || 0) - dt;
          if (d > 1.3) walkToward(m, v.pos, def.speed * 1.25, dt); else { m.vel.x *= 0.5; m.vel.z *= 0.5; }
          m.vel.y -= 24 * dt;
          { const r = world.moveBox(m.pos, m.vel, dt, radius(m), height(m), 1.05); if ((r.hitX || r.hitZ) && r.onGround) m.vel.y = 7; }
          m.yaw = Math.atan2(v.pos.x - m.pos.x, v.pos.z - m.pos.z);
          if (d < 1.6 && m.attackCd <= 0) { m.attackCd = 1.2; m.attackT = 0.5; audio.play('lunge', { pos: m.pos }); api.hurtVillager?.(v, m.dmg, m); }
          if (m.attackT > 0) m.attackT -= dt;
          m.model.update(dt, { speed: d > 1.3 ? 1 : 0, attack: m.attackT > 0 ? 1 - m.attackT / 0.5 : 0, time: m.t, reveal: m.reveal, alert: true });
          place(m);
          continue;
        }
        const toP = tmp2.subVectors(P, m.pos);
        const distP = Math.hypot(toP.x, toP.z);
        const dy = P.y - m.pos.y;
        let speed = def.speed;
        let wantAttack = distP < radius(m) + (def.teleports ? 2.2 : 1.1) && Math.abs(dy) < height(m) + 0.5;
        let target = P;
        if (ctx.ignorePlayer && !m.guardian) { // 🎨 creative: monsters wander and leave you alone
          wantAttack = false;
          if (!m.wander || m.pos.distanceTo(m.wander) < 0.8 || Math.random() < dt * 0.2) m.wander = m.pos.clone().add(tmp.set(Math.random() * 10 - 5, 0, Math.random() * 10 - 5));
          target = m.wander;
        }

        // ----- guardians stay near home -----
        if (m.guardian && m.home) {
          const fromHome = Math.hypot(P.x - m.home.x, P.z - m.home.z);
          if (fromHome > 9 || Math.abs(P.y - m.home.y) > 6) { target = m.home; wantAttack = false; }
          speed = Math.max(def.speed, 2.5) * 0.8;
          if (def.teleports) speed = 2.5;
        }

        // ----- 👁️ scripted sighting (encounters.js): stands still and stares at you, no attacks -----
        if (m.scripted) {
          m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
          if (m.scriptWalk) { m.pos.x += Math.sin(m.yaw) * -0.4 * dt; m.pos.z += Math.cos(m.yaw) * -0.4 * dt; } // the Mimic walks backwards, wrong
          if (m.perchAt) m.pos.set(m.perchAt.x + 0.5, m.perchAt.top, m.perchAt.z + 0.5);
          m.model.update(def.angel ? 0 : dt * 0.6, { speed: m.scriptWalk ? 0.6 : 0, attack: 0, time: m.t, reveal: m.reveal, alert: true });
          if (m.twitchVis) { twitchHead(m); m.clickT = (m.clickT ?? 0) - dt; if (m.clickT <= 0) { m.clickT = 0.25 + Math.random() * 0.35; audio.play('twitch', { pos: m.pos, vol: 0.8 }); } }
          place(m);
          continue;
        }
        // ----- 🪝 Rafter Hanger: hangs under a block, snatches you when you walk beneath -----
        if (m.hanging) {
          const A = m.hanging;
          if (!world.solid(A.x, A.y, A.z)) { m.alive = false; m.dying = 1; fx.crumble(m.pos, height(m)); audio.play('vanish', { pos: m.pos }); continue; }
          const under = Math.hypot(P.x - (A.x + 0.5), P.z - (A.z + 0.5)) < 1.7 && P.y < A.y && P.y > A.y - 5;
          m.attackCd -= dt;
          if (under && m.attackCd <= 0) { m.attackCd = 1.4; m.attackT = 0.6; ctx.hurt(m.dmg, m.pos, m); audio.play('lunge', { pos: m.pos }); }
          if (m.attackT > 0) m.attackT -= dt;
          m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
          m.model.update(dt, { speed: 0, attack: m.attackT > 0 ? 1 - m.attackT / 0.6 : 0, time: m.t, reveal: 1, alert: distP < 5 });
          place(m);
          continue;
        }
        // ----- emerge from the void -----
        if (m.state === 'emerge') {
          const L = m.landing;
          tmp.subVectors(L, m.pos);
          const d = tmp.length();
          if (d < 0.6) { m.state = 'walk'; m.vel.set(0, 0, 0); }
          else {
            tmp.divideScalar(d);
            m.pos.addScaledVector(tmp, Math.min(d, dt * 5));
            m.yaw = Math.atan2(toP.x, toP.z);
          }
          m.model.update(dt, { speed: 1, attack: 0, time: m.t, reveal: m.reveal, alert: false });
          place(m);
          continue;
        }

        // ----- 😵 spotted twitch: stands still, head twitching + clicking, until you move your camera — THEN it acts -----
        if (def.spotTwitch && !m.guardian) {
          m.twitchCd = (m.twitchCd ?? 1) - dt;
          if (!m.twitching && m.twitchCd <= 0 && distP < 32 && seenBy(m, ctx, 0.95, 32)) {
            m.twitching = { dir: ctx.player.dir.clone(), t: 0, clickT: 0 };
            api.twitches = (api.twitches || 0) + 1;
          }
          if (m.twitching) {
            const tw = m.twitching;
            tw.t += dt;
            tw.clickT -= dt;
            if (tw.clickT <= 0) { tw.clickT = 0.22 + Math.random() * 0.35; audio.play('twitch', { pos: m.pos }); }
            const moved = ctx.player.dir.dot(tw.dir) < Math.cos(TWITCH.cameraMoveDeg * Math.PI / 180);
            if (moved || tw.t > TWITCH.maxSeconds) { m.twitching = null; m.twitchCd = TWITCH.cooldown; afterTwitch(m, P, distP, ctx); }
            else {
              m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
              m.vel.set(0, 0, 0);
              m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: m.reveal, alert: true });
              twitchHead(m);
              place(m);
              continue;
            }
          }
        }
        // ----- 🪨 Stone-Lurker: digs under the island toward you. THUD... THUD.. THUD. THUD — then it bursts out -----
        if (m.buried) {
          m.model.group.visible = false;
          m.burstWait = Math.max(0, (m.burstWait || 0) - dt);
          tmp.set(P.x - m.pos.x, 0, P.z - m.pos.z);
          const dd = tmp.length();
          if (dd > 0.1) m.pos.addScaledVector(tmp.divideScalar(dd), Math.min(dd, def.speed * 0.9 * dt));
          m.pos.y = P.y - 4;
          m.thudT -= dt;
          if (m.thudT <= 0) {
            m.thudT = Math.max(0.22, Math.min(2.4, distP / 10));
            audio.voice(m.id, 'idle', tmp4.set(m.pos.x, P.y - 1, m.pos.z), 1);
            ctx.shake(0.35 * Math.max(0, 1 - distP / 30));
          }
          if (distP < 3.2 && m.burstWait <= 0) burstOut(m, P, ctx);
          place(m);
          continue;
        }
        if (m.burstT > 0) { m.burstT -= dt; m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: 1, alert: true, burst: Math.min(1, m.burstT * 1.5) }); m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); place(m); continue; }
        // ----- 🌲 Timber-Stalker: sits on a tree. Look at it and it rips the tree out and throws it at you -----
        if (def.perches && m.throwReady && !m.guardian) {
          m.perchWait = (m.perchWait ?? 0) + dt;
          const spotted = seenBy(m, ctx, 0.9, 45);
          if (m.perchAt) { m.pos.set(m.perchAt.x + 0.5, m.perchAt.top, m.perchAt.z + 0.5); m.vel.set(0, 0, 0); }
          if (spotted || m.perchWait > 10 || (!m.perchAt && distP < 16)) {
            m.throwReady = false;
            m.attackT = 0.8;
            audio.voice(m.id, 'reveal', m.pos, 1.1);
            const from = m.pos.clone().setY(m.pos.y + height(m) * 0.85);
            if (m.perchAt) { const r = ripTree(m.perchAt.x, m.perchAt.top - 1, m.perchAt.z, ctx); audio.play('treeRip', { pos: m.pos }); throwTree(m, from, P, ctx, r.n > 3); m.perchAt = null; }
            else throwTree(m, from, P, ctx, false); // no tree around: it throws a log it carried
            api.throws = (api.throws || 0) + 1;
            ctx.shake(0.5);
          } else if (m.perchAt) {
            m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
            m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: 1, alert: distP < 30 });
            m.rustleT = (m.rustleT ?? 1) - dt;
            if (m.rustleT <= 0) { m.rustleT = 2 + Math.random() * 3; audio.voice(m.id, 'idle', m.pos, 0.8); }
            place(m);
            continue;
          }
        }

        // ----- per-type behaviour -----
        // 🪟 Window Watcher: waits in its corner peeking at you, until you spot it (twitch) and move your camera
        if (def.corner && !m.guardian) {
          if (!m.charged) {
            m.waitT = (m.waitT || 0) + dt;
            speed = m.waitT > 25 ? 1.4 : 0; // it gets bored and creeps in
            wantAttack = wantAttack && distP < 1.6;
            m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
          } else if (m.chargeT > 0) { m.chargeT -= dt; speed = def.speed * 1.25; }
        }
        // 🫁 The Breath Behind: it wants to be BEHIND you. Look at it and it slips away... and breathes behind you again
        if (def.behind && !m.guardian) {
          const seen = seenBy(m, ctx, 0.78, 30);
          if (seen && m.slips < 3) {
            m.seenT += dt; speed = 0; wantAttack = wantAttack && distP < 1.4;
            if (m.seenT > 0.9) {
              const back = tmp.set(-ctx.player.dir.x, 0, -ctx.player.dir.z).normalize();
              const bx = P.x + back.x * 3, bz = P.z + back.z * 3;
              const g = world.groundBelow(bx, P.y + 2, bz);
              m.seenT = 0; m.slips++;
              fx.burst(m.pos.clone().setY(m.pos.y + 1), ['#0b0a10', '#1b1726'], 10, 1, 0.12, 0.6, -1, { spread: 0.5, spreadY: 0.8 });
              if (g !== null && Math.abs(g - P.y) < 3) m.pos.set(bx, g, bz); else teleport(m, P, 4);
              m.attackCd = 0.6;
              audio.voice(m.id, 'idle', m.pos.clone().setY(m.pos.y + 1.6), 1.2);
            }
          } else {
            m.seenT = 0;
            if (m.slips < 3) speed = def.speed * 1.2;
            m.breathT = (m.breathT ?? 0) - dt;
            if (m.breathT <= 0 && distP < 12) { m.breathT = 2.2 + Math.random(); audio.voice(m.id, 'idle', m.pos.clone().setY(m.pos.y + 1.6), 0.9); }
          }
        }
        // 🦜 The Parroted: copies sounds (moo, cluck, steps, gunshots, doors, villagers)... slightly wrong
        if (def.parrots) {
          m.parrotT = (m.parrotT ?? 3) - dt;
          if (m.parrotT <= 0 && distP < 45) { m.parrotT = 4 + Math.random() * 5; m.singT = 1.3; audio.voice(m.id, 'idle', m.pos, 1); }
          if (distP > 9 && distP < 30 && !m.charging) speed *= 0.55; // lurks, letting the noise lure you in
          else if (distP <= 9) m.charging = true;
        }
        m.singT = Math.max(0, (m.singT || 0) - dt);
        // 🧹 The Sweeping Angel: can only move while you are NOT looking
        if (def.angel) {
          const seen = seenBy(m, ctx, 0.6, 70);
          if (seen) {
            speed = 0; wantAttack = false; m.frozen = true; m.vel.x = 0; m.vel.z = 0;
            if (m.movedSince > 0.8) { audio.voice(m.id, 'idle', m.pos, 1); m.movedSince = 0; } // stone scraping when you look back
          } else { m.frozen = false; speed = def.speed; m.movedSince += Math.hypot(m.vel.x, m.vel.z) * dt; }
        }
        // ☀️ Rotwalkers + Bonebows burn in sunlight (unless something is over their head)
        if (def.burns && ctx.daylight) {
          let covered = false;
          for (let y = Math.floor(m.pos.y) + 2; y < Math.floor(m.pos.y) + 24 && !covered; y++) if (world.solid(Math.floor(m.pos.x), y, Math.floor(m.pos.z))) covered = true;
          if (!covered) {
            m.burnT = (m.burnT || 0) + dt;
            if (Math.random() < dt * 8) fx.burst(m.pos.clone().setY(m.pos.y + height(m) * 0.6), ['#ff9a3a', '#3a3a3a', '#ffd23a'], 3, 1, 0.08, 0.5, -2, { spread: 0.3 });
            if (m.burnT > 3) { api.hurt(m, 9999, ctx); continue; }
          } else m.burnT = 0;
        }
        // 🔥 v14b Cinder Wraith / Weeper: keep their distance and throw fireballs
        if (def.fireballs) {
          const sees = distP < 26 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1), ctx.player.eye);
          wantAttack = false;
          const [near, far] = def.keepAway || [6, 16];
          if (distP < near) target = tmp3.set(m.pos.x * 2 - P.x, P.y, m.pos.z * 2 - P.z).clone();
          else if (sees && distP < far) { speed = 0.5; m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); }
          m.shotCd = (m.shotCd ?? 2) - dt;
          if (sees && distP < far + 6 && m.shotCd <= 0) { m.shotCd = (def.fireEvery || 2.4) * (0.8 + Math.random() * 0.4); m.attackT = 0.6; shootFire(m, m.pos.clone().setY(m.pos.y + height(m) * 0.55), P, ctx, !!def.bigFire); }
        }
        // 🐗 Charhog: leaves you alone until you hurt it
        if (def.neutral && !m.angry) {
          wantAttack = false; speed *= 0.35;
          if (!m.wander || m.pos.distanceTo(m.wander) < 0.8 || Math.random() < dt * 0.2) m.wander = m.pos.clone().add(tmp.set(Math.random() * 10 - 5, 0, Math.random() * 10 - 5));
          target = m.wander;
        }
        // 🏹 Bonebow: keeps its distance and shoots
        if (def.archer) {
          const sees = distP < 20 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1.5), ctx.player.eye);
          wantAttack = false;
          if (sees && distP < 7) target = tmp3.set(m.pos.x * 2 - P.x, m.pos.y, m.pos.z * 2 - P.z).clone(); // back off
          else if (sees && distP < 18) { speed = 0; m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); }
          m.shotCd = (m.shotCd ?? 1.5) - dt;
          if (sees && distP < 18 && m.shotCd <= 0) { m.shotCd = 1.8 + Math.random() * 0.8; m.attackT = 0.6; shootArrow(m, m.pos.clone().setY(m.pos.y + 1.45), P, ctx); }
          m.aiming = sees && distP < 18;
        }
        // 🌿 Treeper: sneaks up silently, hisses, then bursts (blowing up blocks)
        if (def.explodes) {
          if (!m.fuse && distP < 2.6 && Math.abs(dy) < 2 && world.clearLine(m.pos.clone().setY(m.pos.y + 1), P.clone().setY(P.y + 1))) { m.fuse = 0.001; /* v20: not through a wall */ audio.voice(m.id, 'attack', m.pos, 1.2); }
          if (m.fuse) {
            speed = 0; wantAttack = false;
            m.fuse += dt;
            if (distP > 5.5) m.fuse = 0; // you got away: it calms down
            else if (m.fuse >= 1.5) { explode(m, ctx); continue; }
          }
          wantAttack = false;
        }
        if (m.stunT > 0) { m.stunT -= dt; speed *= m.stunMul ?? 0.3; } // 🔦 v27 Watchman beam: dazzled for a moment
        // 🛡️ Barbed Wire (in it: slowed + hurt) / Barbed Fence (touching it: hurt)
        {
          const fx0 = Math.floor(m.pos.x), fy0 = Math.floor(m.pos.y), fz0 = Math.floor(m.pos.z);
          const here = world.get(fx0, fy0, fz0);
          if (here === B('barbedWire') || world.get(fx0, fy0 + 1, fz0) === B('barbedWire')) { speed *= DEFENCE.barbedSlow; api.hurt(m, DEFENCE.barbedDps * dt, ctx); if (Math.random() < dt * 3) fx.sparks?.(m.pos.clone().setY(m.pos.y + 0.5)); api.wireHits = (api.wireHits || 0) + dt; }
          m.fenceT = (m.fenceT || 0) - dt;
          if (m.fenceT <= 0) {
            m.fenceT = 0.5;
            const r = Math.ceil(radius(m) + 0.3);
            outer: for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) for (const yy of [fy0, fy0 + 1]) if (world.get(fx0 + a, yy, fz0 + c) === B('barbedFence') && Math.hypot(fx0 + a + 0.5 - m.pos.x, fz0 + c + 0.5 - m.pos.z) < radius(m) + 0.85) { api.hurt(m, DEFENCE.fenceDps * 0.5, ctx); api.fenceHits = (api.fenceHits || 0) + 1; break outer; }
          }
          if (!m.alive) continue;
        }
        // 🐀 Rat Mimicer: a little rat until you get close
        if (def.ratDisguise && !m.guardian) {
          if (!m.revealing && distP < 4.5) { m.revealing = true; audio.voice(m.id, 'reveal', m.pos); ctx.shake(0.3); }
          if (m.revealing) m.reveal = Math.min(1, m.reveal + dt * 1.6);
          if (m.reveal < 1) { speed = 1.6; wantAttack = false; m.wander = m.wander && m.pos.distanceTo(m.wander) > 0.5 ? m.wander : m.pos.clone().add(tmp.set(Math.random() * 4 - 2, 0, Math.random() * 4 - 2)); target = m.wander; }
        }
        // 🎶 The Whistler: the closer it is, the QUIETER its whistle
        if (def.whistles) {
          m.whT = (m.whT ?? 1) - dt;
          if (m.whT <= 0 && distP < 50) { m.whT = 2.5 + Math.random() * 2; audio.voice(m.id, 'idle', m.pos, Math.max(0.12, Math.min(1, (distP - 3) / 22))); }
        }
        // 🌾 The Harvester: fastest in grass, fields and crops
        if (def.fields) {
          const under = BLOCK_BY_NUM[world.get(Math.floor(m.pos.x), Math.floor(m.pos.y) - 1, Math.floor(m.pos.z))]?.id || '';
          if (/Turf|farmland|Crop|loam/.test(under)) speed *= 1.4;
        }
        // ----- 😱 v26 monsters -----
        // 🔔 The Bellmast: CLANGS from far away, and sees you from very far (then strides straight at you)
        if (def.bellmast) {
          m.clangT = (m.clangT ?? 2 + Math.random() * 3) - dt;
          if (m.clangT <= 0 && distP < 90) { m.clangT = 6 + Math.random() * 4; const far = distP > 22; audio.voice(m.id, far ? 'warn' : 'idle', tmp4.copy(m.pos).setY(m.pos.y + height(m) * 0.85), far ? 1 : 0.9); }
          m.seeT = (m.seeT ?? 0) - dt;
          if (m.seeT <= 0) {
            m.seeT = 0.5;
            const sees = distP < 70 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + Math.min(height(m) * 0.85, 7)), ctx.player.eye);
            if (sees && !(m.spotted > 0)) { audio.voice(m.id, 'chase', m.pos, 1.1); ctx.shake(0.2); api.bellSpots = (api.bellSpots || 0) + 1; }
            m.spotted = sees ? 6 : Math.max(0, (m.spotted || 0) - 0.5);
          }
          if (!(m.spotted > 0) && !m.guardian) speed *= 0.55; // hasn't seen you: a slow wander your way
        }
        // 🖤 Smudgegrin: its arms STRETCH out and grab you from a distance, pulling you in
        if (def.grabs && !m.guardian) {
          m.grabCd = (m.grabCd ?? 2) - dt;
          if (m.grabT > 0) {
            m.grabT -= dt; speed = 0; wantAttack = false;
            m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
            if (!m.grabbed && m.grabT < GRAB_TIME * 0.2) { // the arms snap out
              m.grabbed = true;
              if (distP < 8.5 && Math.abs(dy) < 3 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1.6), ctx.player.eye)) {
                ctx.hurt(m.dmg * 0.4, m.pos.clone(), m, { pull: true, knock: 1.4 });
                audio.voice(m.id, 'attack', m.pos, 1);
                api.grabs = (api.grabs || 0) + 1;
              }
            }
          } else if (m.grabCd <= 0 && distP > 2.8 && distP < 8 && Math.abs(dy) < 2.5 && m.reveal >= 1 && !ctx.ignorePlayer && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1.6), ctx.player.eye)) {
            m.grabT = GRAB_TIME; m.grabbed = false; m.grabCd = 4 + Math.random() * 2;
            audio.play('shoveWind', { pos: m.pos });
          }
        }
        // 🕷️ Stiltskull: very fast out in the open, slower under trees and roofs
        if (def.openGround) {
          m.openT = (m.openT ?? 0) - dt;
          if (m.openT <= 0) { m.openT = 0.5; let roof = false; const x = Math.floor(m.pos.x), z = Math.floor(m.pos.z); for (let y = Math.floor(m.pos.y) + 1; y < Math.floor(m.pos.y) + 12 && !roof; y++) if (world.solid(x, y, z)) roof = true; m.open = !roof; }
          speed *= m.open ? 1.55 : 0.7;
        }
        // 🟢 The Grinning Reed: stands still while you watch it, creeps closer when you look away... then SPRINTS when close
        if (def.reed && !m.guardian) {
          if (m.sprintT > 0) { m.sprintT -= dt; speed = def.speed; m.frozen = false; } // once it runs, looking at it won't stop it
          else if (seenBy(m, ctx, 0.72, 60)) { speed = 0; wantAttack = false; m.frozen = true; m.vel.x = 0; m.vel.z = 0; }
          else {
            m.frozen = false; speed = 1.9;
            if (distP < 8 && m.reveal >= 1 && !ctx.ignorePlayer) { m.sprintT = 3.5; audio.voice(m.id, 'reveal', m.pos, 1); ctx.shake(0.25); api.reedSprints = (api.reedSprints || 0) + 1; }
          }
        }
        // 😈 Red Stilt: drops onto all fours when it chases you
        if (def.allFours) {
          const want = !m.frozen && distP < 24 && distP > 1.8 && !(m.attackT > 0) && m.reveal >= 1 && !ctx.ignorePlayer;
          m.onFours = want || (m.onFours && distP < 26 && distP > 1.4 && !(m.attackT > 0));
          if (m.onFours) speed *= 1.75;
        }
        // 🐐 The Stilt Ram: keeps its distance and STARES. Stare back too long (or come close) → stamp, head down, CHARGE
        if (def.ramStare && !m.guardian) {
          wantAttack = false;
          if (m.ramCharge > 0) {
            m.ramCharge -= dt; speed = 0;
            m.vel.x = m.ramDir.x * RAM.speed; m.vel.z = m.ramDir.z * RAM.speed; m.yaw = Math.atan2(m.ramDir.x, m.ramDir.z);
            if (!m.ramHit && distP < radius(m) + 1.4 && Math.abs(dy) < 2.5) {
              m.ramHit = true; m.ramCharge = Math.min(m.ramCharge, 0.25);
              ctx.hurt(m.dmg, m.pos.clone(), m, { shove: true, knock: RAM.knock });
              audio.play('shove', { pos: m.pos }); audio.voice(m.id, 'attack', m.pos, 1); ctx.shake(0.9);
              api.rams = (api.rams || 0) + 1;
            }
            if (m.ramCharge <= 0) m.ramRest = RAM.rest;
          } else if (m.ramWind > 0) {
            m.ramWind -= dt; speed = 0; m.vel.x = 0; m.vel.z = 0;
            m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
            if (m.ramWind <= 0) { m.ramDir = new THREE.Vector3(P.x - m.pos.x, 0, P.z - m.pos.z).normalize(); m.ramCharge = Math.min(2.6, distP / RAM.speed + 0.7); m.ramHit = false; audio.voice(m.id, 'chase', m.pos, 1.1); }
          } else if (m.ramRest > 0) { m.ramRest -= dt; speed = 0; }
          else {
            const stared = seenBy(m, ctx, 0.93, 70);
            m.stareT = stared ? (m.stareT || 0) + dt : Math.max(0, (m.stareT || 0) - dt * 0.5);
            m.ignoredT = stared ? 0 : (m.ignoredT || 0) + dt;
            if (distP < 12) target = tmp3.set(m.pos.x * 2 - P.x, m.pos.y, m.pos.z * 2 - P.z).clone(); // backs away to stare from further off
            else if (distP < 26) { speed = 0; m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); }
            if (!ctx.ignorePlayer && m.reveal >= 1 && (m.stareT > RAM.stareSeconds || distP < 6 || m.ignoredT > 14)) {
              m.ramWind = RAM.windup; m.stareT = 0; m.ignoredT = 0;
              audio.voice(m.id, 'reveal', m.pos, 1); ctx.shake(0.3);
            }
          }
        }
        // 🌑 The Shroud: you can barely see it in the dark; light shows it — and makes it back off
        if (def.shroud) {
          const lookAt = tmp4.set(m.pos.x - ctx.player.eye.x, m.pos.y + 1.2 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize().dot(ctx.player.dir) > 0.9;
          let lit = ctx.daylight ? 0.9 : 0;
          if (nearTorch(m.pos, 6)) lit = Math.max(lit, 0.8);
          if ((ctx.flashlight || ctx.headlamp) && lookAt && distP < 20) lit = Math.max(lit, ctx.flashlight ? 1 : 0.6);
          m.lit = (m.lit || 0) + (lit - (m.lit || 0)) * Math.min(1, dt * 4);
          if (m.lit > 0.6 && distP > 2) { target = tmp3.set(m.pos.x * 2 - P.x, m.pos.y, m.pos.z * 2 - P.z).clone(); wantAttack = false; } // light hurts it: it backs off
          else if (distP > 9 && !m.striking) speed *= 0.6; // watching from the dark...
          if (!m.striking && distP < 9 && m.lit < 0.3) { m.striking = 2.5; audio.voice(m.id, 'reveal', m.pos); }
          if (m.striking > 0) { m.striking -= dt; speed = def.speed * 1.6; if (m.striking <= 0) m.striking = 0; }
        }
        // 🗿 Lurking Gargoyle: a statue until you come near (or look up at it), then it swoops
        if (def.gargoyle && !m.guardian) {
          if (!m.awake) {
            m.vel.set(0, 0, 0);
            const seen = tmp4.set(m.pos.x - ctx.player.eye.x, m.pos.y + 0.8 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize().dot(ctx.player.dir) > 0.95;
            if (distP < 9 || (seen && distP < 22)) { m.awake = true; audio.voice(m.id, 'reveal', m.pos, 1.1); ctx.shake(0.25); }
            else { m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); m.model.update(0, { speed: 0, attack: 0, time: m.t, alert: false }); place(m); continue; }
          }
        }
        // 🕳️ The Dark: reach you → the light dies + you feel weak, slow and hungry for a while
        if (def.darkness && distP < 3.5 && !m.darkDone) { m.darkDone = true; ctx.onDark?.(m); m.vanishT = 1.2; }
        if (m.vanishT > 0) { m.vanishT -= dt; if (m.vanishT <= 0) { api.vanish(m, true); continue; } }
        // 🦴 Pale Crawler skitters: fast bursts and sudden stops
        if (m.id === 'paleCrawler' && m.lungeT <= 0) speed *= hash(Math.floor(m.t * 2.5) + m.circleA) > 0.25 ? 1.35 : 0.15;
        if (m.id === 'mimic' && !m.guardian) {
          if (!m.revealing && distP < 5.5) { m.revealing = true; audio.voice('mimic', 'reveal', m.pos); ctx.shake(0.3); }
          if (m.revealing) m.reveal = Math.min(1, m.reveal + dt * 1.8);
          if (m.reveal < 1) {
            // pretend to graze
            speed = 0.8;
            wantAttack = false;
            m.wander = m.wander || m.pos.clone();
            if (m.t % 6 < 0.02 || m.pos.distanceTo(m.wander) < 0.5) m.wander = m.pos.clone().add(tmp.set(Math.random() * 4 - 2, 0, Math.random() * 4 - 2));
            target = m.wander;
          }
        }
        // 🧍 The Copycat: waves like another survivor, then reveals itself
        if (m.id === 'copycat' && !m.guardian) {
          tmp.set(m.pos.x - ctx.player.eye.x, m.pos.y + 1.5 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize();
          if (tmp.dot(ctx.player.dir) > 0.95) m.lookT += dt;
          if (!m.revealing && (distP < 6 || m.lookT > 2.5)) { m.revealing = true; audio.voice('copycat', 'reveal', m.pos); ctx.shake(0.3); }
          if (m.revealing) m.reveal = Math.min(1, m.reveal + dt * 1.5);
          if (m.reveal < 1) { speed = 0; wantAttack = false; m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); }
        }
        // 👂 The Listener: blind, hunts by noise (sneak or stand still to lose it)
        if (def.blind) {
          listenerNear = listenerNear || distP < 40;
          if (ctx.noise > 0.3 && distP < 8 + ctx.noise * 30) {
            m.heard = P.clone(); m.huntT = 3;
            if (!m.alerted) { m.alerted = true; audio.play('listen', { pos: m.pos }); }
          }
          m.huntT = (m.huntT ?? 0) - dt;
          if (m.heard) {
            target = m.heard;
            speed = m.huntT > 0 ? def.speed : def.speed * 0.45;
            if (m.huntT <= 0 && Math.hypot(m.heard.x - m.pos.x, m.heard.z - m.pos.z) < 1.2) { m.heard = null; m.alerted = false; }
          } else {
            speed = 0.7;
            m.wander = m.wander && m.pos.distanceTo(m.wander) > 0.6 ? m.wander : m.pos.clone().add(tmp.set(Math.random() * 6 - 3, 0, Math.random() * 6 - 3));
            target = m.wander;
          }
          wantAttack = wantAttack && m.huntT > -1.5;
        }
        // 🌲 The Trailkeeper: follows your footsteps, snaps twigs beside you, ambushes from behind
        if (def.trails && !m.guardian && ctx.trail) {
          const next = ctx.trail.find((t) => t.id > (m.trailId ?? -1));
          if (distP > 7 && next) {
            target = next.p;
            if (Math.hypot(next.p.x - m.pos.x, next.p.z - m.pos.z) < 1.2) m.trailId = next.id;
          }
          m.twigT = (m.twigT ?? 3) - dt;
          if (m.twigT <= 0 && distP < 28) {
            m.twigT = 3 + Math.random() * 4;
            const side = Math.random() < 0.5 ? -1 : 1;
            const right = tmp.set(-ctx.player.dir.z, 0, ctx.player.dir.x).normalize();
            const at = P.clone().addScaledVector(right, side * 5);
            audio.play(Math.random() < 0.6 ? 'twig' : 'whisper', { pos: at, vol: 0.9 });
          }
          m.ambushCd = (m.ambushCd ?? 8) - dt;
          tmp.set(m.pos.x - P.x, 0, m.pos.z - P.z).normalize();
          const seen = tmp.dot(tmp2.set(ctx.player.dir.x, 0, ctx.player.dir.z).normalize()) > 0.3;
          if (m.ambushCd <= 0 && distP < 12 && !seen) {
            const behind = P.clone().addScaledVector(tmp2.set(-ctx.player.dir.x, 0, -ctx.player.dir.z).normalize(), 2.4);
            const g = world.groundBelow(behind.x, P.y + 2, behind.z);
            if (g !== null && Math.abs(g - P.y) < 3) {
              m.ambushCd = 14;
              m.pos.set(behind.x, g, behind.z);
              m.attackCd = 0.35;
              audio.play('breath', { pos: m.pos });
            } else m.ambushCd = 2;
          }
          tmp2.subVectors(P, m.pos);
        }
        // 👾 Null Shade: skips through space, glitches your screen
        if (def.glitches) {
          glitchLevel = Math.max(glitchLevel, Math.max(0, 1 - distP / 24));
          m.blinkT = (m.blinkT ?? 2) - dt;
          if (def.blinks && m.blinkT <= 0 && distP > 3) {
            m.blinkT = 2 + Math.random() * 2;
            const step = tmp.set(P.x - m.pos.x, 0, P.z - m.pos.z).normalize().multiplyScalar(Math.min(3.5, distP - 2));
            const g = world.groundBelow(m.pos.x + step.x, m.pos.y + 3, m.pos.z + step.z);
            if (g !== null && Math.abs(g - m.pos.y) < 4) { m.pos.set(m.pos.x + step.x, g, m.pos.z + step.z); audio.play('glitch', { pos: m.pos, vol: 0.7 }); }
          }
        }
        // 🌀 The Unwound: twists the world around it (main.js does the sky / blocks / animals)
        if (def.warps) warpLevel = Math.max(warpLevel, Math.max(0, 1 - distP / 32));
        // 🌑 The Unlit: frozen by light (torches, flares, or your head-lamp when you look at it)
        if (def.darkOnly) {
          tmp.set(m.pos.x - ctx.player.eye.x, m.pos.y + 1.2 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize();
          const lamp = ctx.headlamp && tmp.dot(ctx.player.dir) > 0.9 && distP < 22;
          const lit = lamp || nearTorch(m.pos, 6) || !ctx.dark;
          m.frozen = lit;
          if (lit) { speed = 0; wantAttack = false; }
          m.model.setFrozen?.(lit);
        }
        // 👹 Crimson Colossus: ground pound
        if (def.boss) {
          m.poundT = (m.poundT ?? 3) - dt;
          if (m.poundT <= 0 && distP < 7.5) {
            m.poundT = 3.5; m.attackT = 0.8;
            audio.play('growl', { pos: m.pos });
            setTimeout(() => {
              if (!m.alive) return;
              fx.burst(m.pos.clone().setY(m.pos.y + 0.3), ['#5a0a0a', '#ff3b3b', '#2a0505'], 30, 6, 0.18, 0.8, 8, { spread: 3 });
              audio.play('pound', { pos: m.pos });
              ctx.shake(1.2);
              if (Math.hypot(P.x - m.pos.x, P.z - m.pos.z) < 5 && Math.abs(P.y - m.pos.y) < 3) ctx.hurt(m.dmg, m.pos, m);
            }, 450);
          }
          wantAttack = wantAttack && distP < 3;
        }
        // 👀 stalkers: follow at a distance, freeze when you look at them, then lunge when close
        let looked = false;
        if (def.stalks || def.lunges) {
          tmp.set(m.pos.x - ctx.player.eye.x, m.pos.y + height(m) * 0.6 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize();
          looked = tmp.dot(ctx.player.dir) > 0.9 && distP < 26;
        }
        if (def.stalks && !m.guardian && m.lungeT <= 0) {
          m.frozenT = looked ? (m.frozenT || 0) + dt : 0;
          if (looked && distP > 3.5 && m.frozenT < 6) {
            speed = 0; wantAttack = false; m.frozen = true;
            if (!m.wasFrozen) { m.wasFrozen = true; if (Math.random() < 0.5) audio.play('breath', { pos: m.pos, vol: 0.6 }); }
          } else {
            m.frozen = false; m.wasFrozen = false;
            if (distP > 9) speed *= 0.75; // creep closer
          }
        }
        m.lungeCd = (m.lungeCd ?? 2) - dt;
        const lungeSafe = () => { const d = tmp.set(P.x - m.pos.x, 0, P.z - m.pos.z).normalize(); for (const k of [1, 2, 3]) { const g = world.groundBelow(m.pos.x + d.x * k, m.pos.y + 1.5, m.pos.z + d.z * k); if (g === null || g < m.pos.y - 1.5) return false; } return true; };
        if (def.lunges && m.lungeCd <= 0 && distP < 6 && distP > 1.6 && m.onGround && !(def.stalks && looked && distP > 3.5 && m.frozenT < 6) && lungeSafe()) {
          m.lungeCd = 3 + Math.random() * 2;
          m.lungeT = 0.55;
          tmp.subVectors(P, m.pos).setY(0).normalize();
          m.vel.x = tmp.x * 11; m.vel.z = tmp.z * 11; m.vel.y = 5.5;
          m.attackT = 0.6;
          audio.play('lunge', { pos: m.pos });
        }
        if (m.lungeT > 0) { m.lungeT -= dt; speed = 0; }
        // 🔦 a weapon flashlight pointed at a light-hater makes it back off too
        const flashed = ctx.flashlight && distP < 18 && tmp4.set(m.pos.x - ctx.player.eye.x, m.pos.y + 1 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize().dot(ctx.player.dir) > 0.93;
        if ((def.hatesLight || def.darkOnly) && flashed) { m.frozen = def.darkOnly; if (def.darkOnly) { speed = 0; wantAttack = false; } }
        if (def.hatesLight && (nearTorch(m.pos, 5) || flashed)) {
          // back away from the light
          target = tmp.copy(m.pos).multiplyScalar(2).sub(P).clone();
          wantAttack = false;
          if (Math.random() < dt * 0.5) audio.play('whisper', { pos: m.pos, vol: 0.6 });
        }
        if (def.circles && !m.guardian) {
          if (m.dashT > 0) { m.dashT -= dt; speed = def.speed * 1.5; }
          else if (distP < 11 && distP > 3) {
            m.circleA += dt * 0.8;
            target = tmp.set(P.x + Math.cos(m.circleA) * 8, P.y, P.z + Math.sin(m.circleA) * 8).clone();
            wantAttack = false;
            if (Math.random() < dt * 0.25) { m.dashT = 1.6; audio.play('howl', { pos: m.pos }); }
          }
        }
        if (def.teleports) {
          // The Watcher: freezes, vanishes when looked at, creeps closer when not watched
          speed = 0;
          tmp.subVectors(m.pos, ctx.player.eye).setY(m.pos.y + height(m) * 0.8 - ctx.player.eye.y);
          const look = tmp.normalize().dot(ctx.player.dir);
          const seen = look > 0.96 && world.clearLine(ctx.player.eye, tmp2.copy(m.pos).setY(m.pos.y + height(m) * 0.8));
          if (seen) {
            m.lookT += dt;
            if (m.lookT > 1.3) { teleport(m, P, 16 + Math.random() * 6); m.lookT = 0; audio.play('vanish', { pos: m.pos }); }
          } else {
            m.lookT = Math.max(0, m.lookT - dt);
            m.tpT -= dt;
            if (m.tpT <= 0) { m.tpT = 3 + Math.random() * 2; if (!m.guardian) teleport(m, P, Math.max(2.2, distP - 5)); }
          }
          m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
        }
        m.screamT = (m.screamT ?? 0) - dt;
        if (def.screams && distP < 16 && m.screamT <= 0) { m.screamT = 11 + Math.random() * 5; m.screaming = 1.2; audio.play('scream', { pos: m.pos }); ctx.shake(0.6); m.attackT = 0.8; }
        if (m.screaming > 0) { m.screaming -= dt; speed = 0; m.attackT = Math.max(m.attackT, 0.4); if (distP < 8) ctx.slow?.(0.6); }
        if (def.staticAura) {
          staticLevel = Math.max(staticLevel, Math.max(0, 1 - distP / 18));
          m.pulseT = (m.pulseT || 3) - dt;
          if (m.pulseT <= 0) { m.pulseT = 3; if (distP < 7) ctx.hurt(1.5, m.pos, m, { knock: 0.2 }); }
        }
        if (def.breaksBlocks) {
          m.knockT -= dt;
          if (m.knockT <= 0) {
            m.knockT = 3.5;
            const b = findPlaced(m.pos);
            if (b) {
              m.attackT = 0.8;
              audio.play('knock', { pos: m.pos });
              setTimeout(() => {
                if (!m.alive) return;
                const n = world.get(b[0], b[1], b[2]);
                if (n && n !== B('oneBlock') && !BLOCK_BY_NUM[n].use && !BLOCK_BY_NUM[n].reinforced && !world.isReinforced(b[0], b[1], b[2]) && !BLOCK_BY_NUM[n].defence) { world.set(b[0], b[1], b[2], 0); fx.blockBreak(b[0], b[1], b[2], ['#555', '#777']); }
              }, 650);
            } else if (distP < 14) audio.play('knock', { pos: m.pos, vol: 0.6 });
          }
        }

        // ----- movement -----
        const flying = def.flies || def.teleports;
        if (flying && def.flies) {
          if (speed > 0) walkToward(m, target, speed, dt); else { m.vel.x *= 0.8; m.vel.z *= 0.8; }
          // float toward player height
          const ty = target.y + 0.2 + (def.hover || 0); // Weepers float high above you
          m.vel.y += ((ty - m.pos.y) * 1.5 - m.vel.y) * Math.min(1, dt * 3);
          if (SOLID_FLYERS.has(m.id)) {
            // blocked for a moment? fly sideways along the wall (and a bit up or down) to find a way round — never through
            if (m.detourT > 0) { m.detourT -= dt; m.vel.x = m.detour.x * Math.max(2, speed); m.vel.z = m.detour.z * Math.max(2, speed); m.vel.y += m.detour.y * dt * 6; }
            const r = world.moveBox(m.pos, m.vel, dt, Math.min(0.45, radius(m) * 0.8), Math.min(1.6, height(m) * 0.6), 0);
            if (r.hitX || r.hitZ) {
              m.blockT = (m.blockT || 0) + dt;
              if (m.blockT > 0.5 && !(m.detourT > 0)) { const sg = Math.random() < 0.5 ? 1 : -1, tx = P.x - m.pos.x, tz = P.z - m.pos.z, l = Math.hypot(tx, tz) || 1; m.detour = new THREE.Vector3((-tz / l) * sg, Math.random() < 0.5 ? 0.6 : -0.6, (tx / l) * sg); m.detourT = 1 + Math.random(); m.blockT = 0; }
            } else m.blockT = Math.max(0, (m.blockT || 0) - dt * 0.5);
          } else m.pos.addScaledVector(m.vel, dt);
        } else if (def.teleports) {
          m.vel.x *= 0.8; m.vel.z *= 0.8;
          // stands still; drop to ground under it
          const g = world.groundBelow(m.pos.x, m.pos.y + 1, m.pos.z);
          if (g !== null && g > m.pos.y - 6) m.pos.y = g;
        } else {
          // 🧭 find a path over the blocks to the target (BFS on the block grid, every ~0.5 s)
          m.pathT = (m.pathT ?? 0) - dt;
          if (m.pathT <= 0 && speed > 0) {
            m.pathT = 0.4 + Math.random() * 0.2;
            m.path = findPath(m.pos, target);
            m.pathI = 1;
          }
          let steer = target, jumpUp = false, gap = false;
          const path = m.path;
          if (path && path.nodes.length > 1) {
            while (m.pathI < path.nodes.length - 1) {
              const n = path.nodes[m.pathI];
              if (Math.hypot(n.x + 0.5 - m.pos.x, n.z + 0.5 - m.pos.z) < 0.35 && Math.abs(n.y - m.pos.y) < 0.6) m.pathI++;
              else break;
            }
            const n = path.nodes[Math.min(m.pathI, path.nodes.length - 1)];
            steer = tmp3.set(n.x + 0.5, n.y, n.z + 0.5);
            jumpUp = n.y > Math.floor(m.pos.y + 0.01) + 0.5;
            gap = !!n.gap;
            // can't reach you: count, then do our own thing
            if (!path.reached) m.stuckT = (m.stuckT || 0) + dt; else m.stuckT = 0;
          } else if (!path || !path.reached) m.stuckT = (m.stuckT || 0) + dt;
          const reachable = path && path.reached;
          // climbers go straight at you and climb; others walk the path
          if (!reachable && def.climbs) steer = target;
          if (speed > 0) walkToward(m, steer, speed * (gap ? 1.15 : 1), dt);
          else { m.vel.x *= 0.8; m.vel.z *= 0.8; }
          if (m.onGround && (jumpUp || gap) && speed > 0 && Math.hypot(steer.x - m.pos.x, steer.z - m.pos.z) < (gap ? 3.3 : 1.3)) {
            m.vel.y = gap ? 8.2 : 7.6;
            if (gap) { m.gapT = 0.7; const d = tmp.set(steer.x - m.pos.x, 0, steer.z - m.pos.z).normalize(); m.vel.x = d.x * 5.2; m.vel.z = d.z * 5.2; }
          }
          m.gapT = Math.max(0, (m.gapT || 0) - dt);
          // 🛑 edge guard: never step off into the void (unless jumping a gap on purpose)
          if (m.onGround && m.gapT <= 0 && (m.vel.x || m.vel.z)) {
            const hv = Math.hypot(m.vel.x, m.vel.z) || 1;
            const ax = m.pos.x + (m.vel.x / hv) * 0.55, az = m.pos.z + (m.vel.z / hv) * 0.55;
            const g = world.groundBelow(ax, m.pos.y + 1.2, az);
            if (g === null || g < m.pos.y - 3) { m.vel.x = 0; m.vel.z = 0; m.edgeStop = true; } else m.edgeStop = false;
          }
          m.vel.y -= 24 * dt;
          const r = world.moveBox(m.pos, m.vel, dt, Math.min(0.45, radius(m) * 0.7), Math.min(1.9, height(m)), 1.05);
          m.onGround = r.onGround;
          if ((r.hitX || r.hitZ) && speed > 0) {
            if (def.climbs) {
              // 🧗 climb straight up the wall
              m.vel.y = 4.2;
              if (m.climb < 0.1) audio.play('climb', { pos: m.pos, vol: 0.7 });
              m.climb = Math.min(1, m.climb + dt * 6);
            } else if (m.onGround) m.vel.y = 7.5;
            // 🔨 the Knocker smashes through (not reinforced / defence blocks) when it can't reach you
            if ((def.breaksBlocks || def.smashes) && !reachable) {
              m.smashT = (m.smashT ?? 1.5) - dt;
              if (m.smashT <= 0) {
                m.smashT = 1.8;
                const fx2 = Math.floor(m.pos.x + Math.sin(m.yaw) * 0.8), fz2 = Math.floor(m.pos.z + Math.cos(m.yaw) * 0.8);
                for (const yy of [Math.floor(m.pos.y), Math.floor(m.pos.y) + 1]) {
                  const n = world.get(fx2, yy, fz2), nb = BLOCK_BY_NUM[n];
                  if (n && n !== B('oneBlock') && !nb.use && !nb.reinforced && !world.isReinforced(fx2, yy, fz2) && !nb.defence && nb.hard < 90) { world.set(fx2, yy, fz2, 0); fx.blockBreak(fx2, yy, fz2, ['#555', '#777']); audio.play(def.smashes ? 'smash' : 'knock', { pos: m.pos }); m.attackT = 0.8; api.smashed = (api.smashed || 0) + 1; break; }
                }
              }
            }
          } else m.climb = Math.max(0, m.climb - dt * 4);
          // can't reach you for a long time: crumble away and come back closer
          if (m.stuckT > 20 && !m.guardian && !def.boss) {
            m.stuckT = 0;
            const l = landingNear(P, 18, 30) || landingNear(P, 10, 20); // v13: comes back from far away, not right next to you
            if (l) { fx.crumble(m.pos, height(m)); m.state = 'emerge'; m.landing = l; m.pos.set(l.x + (Math.random() - 0.5) * 6, l.y - 12, l.z + (Math.random() - 0.5) * 6); }
          }
          // fell into the void anyway? rise again
          if (m.pos.y < (ctx.player.pos.y - 14)) {
            m.state = 'emerge';
            m.landing = landingNear(P) || P.clone();
            api.falls = (api.falls || 0) + 1;
          }
        }

        // ----- attack -----
        m.attackCd -= dt;
        // wind-up first (you can see it coming), then the hit lands if you are still close
        m.shoveCd = (m.shoveCd ?? 3) - dt;
        if (wantAttack && m.attackCd <= 0 && m.reveal >= 1 && !(m.windup > 0)) {
          // 💥 some monsters SHOVE (little damage, huge push — it can throw you off the island!)
          m.shoving = !!def.shove && m.shoveCd <= 0;
          if (m.shoving) { m.shoveCd = KNOCKBACK.shoveEvery[0] + Math.random() * (KNOCKBACK.shoveEvery[1] - KNOCKBACK.shoveEvery[0]); audio.play('shoveWind', { pos: m.pos }); }
          m.windup = (def.boss ? 0.5 : 0.3) + (m.shoving ? 0.25 : 0); m.attackT = 0.8; audio.voice(m.id, 'attack', m.pos);
        }
        if (m.windup > 0) {
          m.windup -= dt;
          if (m.windup <= 0) {
            m.attackCd = def.boss ? 1.6 : 1.1;
            const d2 = Math.hypot(P.x - m.pos.x, P.z - m.pos.z);
            if (d2 < radius(m) + (def.teleports ? 2.6 : 1.5) && Math.abs(P.y - m.pos.y) < height(m) + 0.8) { ctx.hurt(m.shoving ? m.dmg * 0.5 : m.dmg, m.pos, m, { shove: m.shoving }); audio.play(m.shoving ? 'shove' : 'hit', { pos: m.pos }); api.hits = (api.hits || 0) + 1; if (m.shoving) api.shoves = (api.shoves || 0) + 1; }
          }
        }
        if (m.attackT > 0) m.attackT -= dt;

        // ----- ambient sounds -----
        m.soundT -= dt;
        if (m.soundT <= 0) {
          const chasing = distP < 14 && speed > 0 && m.reveal >= 1;
          m.soundT = chasing ? 2.5 + Math.random() * 2.5 : 5 + Math.random() * 7;
          if (m.id === 'mimic' && m.reveal < 1) audio.play('moo', { pos: m.pos });
          else if (def.explodes) { /* the Treeper is silent until it hisses */ }
          else if (distP < 40) {
            // 🚪 the Knocker knocks on one of YOUR blocks near you (so you hear it from that side, even if you can't see it)
            const at = m.id === 'knocker' && !chasing ? (findPlaced(P) ? new THREE.Vector3(...findPlaced(P)) : m.pos) : m.pos;
            audio.voice(m.id, chasing ? 'chase' : 'idle', at, 0.9);
          }
        }

        const hs = Math.hypot(m.vel.x, m.vel.z);
        // 🗿 big ones shake the ground with every step
        const H = height(m);
        if (H > BIG.stompHeight && hs > 0.4) {
          m.stompT -= dt * hs / Math.max(1, m.scale * 0.9);
          if (m.stompT <= 0) {
            m.stompT = 1.2;
            const k = Math.max(0, 1 - distP / BIG.shakeRange);
            if (k > 0) { ctx.shake(0.45 * k * Math.min(2, H / 4)); audio.play('stomp', { pos: m.pos, vol: Math.min(1.4, H / 5) }); }
          }
        }
        // 👀 head tracking: where you are, relative to where it faces
        let lookYaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z) - m.yaw; lookYaw = Math.atan2(Math.sin(lookYaw), Math.cos(lookYaw));
        const lookPitch = -Math.atan2(P.y + 1.6 - (m.pos.y + height(m) * 0.85), Math.max(0.5, distP));
        // v18 (kid: "the movement standing will be weird when you look at them"): the walk eases in and out, feet stay planted,
        // frozen monsters ease back to a standing pose (no mid-stride freeze, no sliding), heads turn smoothly
        if (m.frozen) { m.vel.x = 0; m.vel.z = 0; }
        m.animSpeed = (m.animSpeed || 0) + ((m.frozen ? 0 : hs) - (m.animSpeed || 0)) * Math.min(1, dt * 6);
        if (m.model.head && !m.twitching) m.model.head.rotation.set(0, 0, 0); // the model sets its own head pose every frame (nothing piles up)
        m.model.update(def.angel && m.frozen ? 0 : dt * (m.frozen ? 0.5 : 1), { lookYaw, lookPitch, speed: (m.animSpeed < 0.15 ? 0 : m.animSpeed) + m.climb * 3, attack: m.attackT > 0 ? 1 - m.attackT / 0.8 : 0, time: m.t, reveal: m.reveal, alert: m.def.blind ? m.huntT > 0 : m.def.gargoyle ? !!m.awake : distP < 12 || m.frozen, crawl: (m.id === 'antlerfiend' && hs > 2.5 && distP > 4.5 && !(m.attackT > 0)) || !!m.onFours, grab: m.grabT > 0 ? 1 - m.grabT / GRAB_TIME : 0, reach: distP / m.scale, charge: m.ramWind > 0 ? 1 - m.ramWind / RAM.windup : 0, sprint: m.sprintT > 0, sing: m.singT || 0, fuse: m.fuse ? Math.min(1, m.fuse / 1.5) : 0, lit: m.lit });
        if (def.archer) m.model.update(0, { speed: hs, attack: m.attackT > 0 ? 1 - m.attackT / 0.8 : 0, time: m.t, alert: m.aiming });
        // 👀 creepy idle: slow head tilts and sudden twitches
        if (!m.frozen && !def.angel && m.model.head && !m.hanging) {
          const h = m.model.head;
          m.tickT -= dt;
          if (m.tickT <= 0) { m.tickT = 5 + Math.random() * 7; m.tick = 0.22; m.tickZ = (Math.random() - 0.5) * 0.7; m.tickY = (Math.random() - 0.5) * 0.4; } // a rare, short jerk
          if (m.tick > 0) { m.tick -= dt; const k = Math.sin(Math.max(0, m.tick) / 0.22 * Math.PI); h.rotation.z += m.tickZ * k; h.rotation.y += m.tickY * k; }
          if (hs < 0.5) h.rotation.z += Math.sin(m.t * 0.6 + m.circleA) * 0.1; // a slow, small head tilt
        }
        place(m);
      }
      staticLevel = Math.max(staticLevel, api.extraStatic || 0);
      // continuous small camera shake near a big one
      let bigNear = 0;
      for (const m of list) if (m.alive && !m.buried && height(m) > BIG.stompHeight) bigNear = Math.max(bigNear, (1 - m.pos.distanceTo(P) / 14) * Math.min(1.5, height(m) / 5));
      if (bigNear > 0) ctx.shake(bigNear * 0.15 * dt * 6);
      audio.setStatic(staticLevel);
      return { staticLevel, glitchLevel, warpLevel, listenerNear };
    },
  };

  function place(m) {
    const g = m.model.group;
    g.position.copy(m.pos);
    g.rotation.y = m.yaw;
    g.rotation.order = 'YXZ';
    g.rotation.x = m.climb * 1.25; // tilt onto the wall when climbing
    if (!m.model.head && !m.twitching && !m.twitchVis) g.rotation.z = 0;
    if (m.hurtT > 0) { m.hurtT -= 0.016; g.position.x += (Math.random() - 0.5) * 0.08; }
    if (m.ring) { m.ring.position.set(m.pos.x, m.pos.y + 0.05, m.pos.z); m.ring.rotation.y += 0.02; }
  }
  function teleport(m, P, dist) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const x = P.x + Math.cos(a) * dist, z = P.z + Math.sin(a) * dist;
      const g = world.groundBelow(x, P.y + 6, z);
      if (g !== null && Math.abs(g - P.y) < 8) { m.pos.set(Math.floor(x) + 0.5, g, Math.floor(z) + 0.5); fx.crumble(m.pos, 1); return; }
    }
    // nowhere to stand: hover at the edge of the fog
    const a = Math.random() * Math.PI * 2;
    m.pos.set(P.x + Math.cos(a) * dist, P.y, P.z + Math.sin(a) * dist);
  }
  function findPlaced(p) {
    const cx = Math.floor(p.x), cy = Math.floor(p.y), cz = Math.floor(p.z);
    for (let r = 1; r <= 2; r++)
      for (let x = -r; x <= r; x++) for (let y = 0; y <= 2; y++) for (let z = -r; z <= r; z++) {
        const n = world.get(cx + x, cy + y, cz + z);
        const nb = BLOCK_BY_NUM[n];
        if (n && n !== B('oneBlock') && !nb.use && !nb.reinforced && !world.isReinforced(cx + x, cy + y, cz + z) && !nb.defence && !(x === 0 && z === 0 && y === -1)) return [cx + x, cy + y, cz + z];
      }
    return null;
  }
  function landingNear(P, minD = 3, maxD = 13) {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, d = minD + Math.random() * (maxD - minD);
      const x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
      const g = world.groundBelow(x, P.y + 6, z);
      if (g !== null && Math.abs(g - P.y) < 10 && !world.solid(x, g, z) && !world.solid(x, g + 1, z)) return new THREE.Vector3(Math.floor(x) + 0.5, g, Math.floor(z) + 0.5);
    }
    return null;
  }
  // a block with open air under it (leaves, overhangs) for the Rafter Hanger
  function findCeiling(P) {
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(P.x + (Math.random() - 0.5) * 24), z = Math.floor(P.z + (Math.random() - 0.5) * 24);
      if (Math.hypot(x - P.x, z - P.z) < 4) continue;
      for (let y = Math.floor(P.y) + 7; y >= Math.floor(P.y) + 2; y--) {
        if (world.solid(x, y, z) && !world.solid(x, y - 1, z) && !world.solid(x, y - 2, z) && !world.solid(x, y - 3, z)) return { x, y, z };
      }
    }
    return null;
  }
  api.findCeiling = findCeiling;
  api.spawnHanger = (anchor, opts = {}) => {
    const m = spawn('hanger', new THREE.Vector3(anchor.x + 0.5, 0, anchor.z + 0.5), opts);
    m.pos.y = anchor.y - height(m);
    m.hanging = anchor;
    return m;
  };
  // 🧭 BFS over the block grid. Cells are "standable" when there is a block under them and 2 free blocks of air.
  // Moves: walk, step up 1, drop down up to 3, jump a 1-2 block gap. Returns { nodes, reached }.
  const standable = (x, y, z) => world.solid(x, y - 1, z) && !world.solid(x, y, z) && !world.solid(x, y + 1, z);
  function floorCell(p) {
    const x = Math.floor(p.x), z = Math.floor(p.z);
    let y = Math.floor(p.y + 0.05);
    for (let k = 0; k < 6 && !standable(x, y, z); k++) y--;
    return standable(x, y, z) ? { x, y, z } : null;
  }
  function findPath(fromP, toP) {
    const s = floorCell(fromP);
    if (!s) return null;
    const g = floorCell(toP) || { x: Math.floor(toP.x), y: Math.floor(toP.y), z: Math.floor(toP.z) };
    const k = (x, y, z) => ((x - s.x + 512) * 1024 + (z - s.z + 512)) * 512 + (y + 128); // v19: relative to the start (the world is ±50,000 now)
    const prevMap = new Map([[k(s.x, s.y, s.z), null]]);
    const queue = [s];
    let best = s, bestD = Math.hypot(s.x - g.x, (s.y - g.y) * 1.5, s.z - g.z);
    let qi = 0;
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (qi < queue.length && qi < 1800) {
      const c = queue[qi++];
      if (c.x === g.x && c.z === g.z && Math.abs(c.y - g.y) <= 1) { best = c; bestD = 0; break; }
      for (const [dx, dz] of DIRS) {
        const nx = c.x + dx, nz = c.z + dz;
        if (Math.abs(nx - s.x) > 32 || Math.abs(nz - s.z) > 32) continue;
        let n = null;
        if (standable(nx, c.y, nz)) n = { x: nx, y: c.y, z: nz };
        else if (standable(nx, c.y + 1, nz) && !world.solid(c.x, c.y + 2, c.z)) n = { x: nx, y: c.y + 1, z: nz };
        else if (!world.solid(nx, c.y, nz) && !world.solid(nx, c.y + 1, nz)) {
          for (let d = 1; d <= 3; d++) { if (world.solid(nx, c.y - d, nz)) { if (standable(nx, c.y - d + 1, nz) && d > 1) n = { x: nx, y: c.y - d + 1, z: nz }; break; } }
          if (!n) {
            // a gap: try to jump 1 or 2 blocks across (same level or one lower)
            for (const far of [2, 3]) {
              const fx2 = c.x + dx * far, fz2 = c.z + dz * far;
              let clear = !world.solid(c.x, c.y + 2, c.z);
              for (let t = 1; t < far && clear; t++) clear = !world.solid(c.x + dx * t, c.y, c.z + dz * t) && !world.solid(c.x + dx * t, c.y + 1, c.z + dz * t) && !world.solid(c.x + dx * t, c.y + 2, c.z + dz * t);
              if (!clear) break;
              if (standable(fx2, c.y, fz2)) { n = { x: fx2, y: c.y, z: fz2, gap: true }; break; }
              if (standable(fx2, c.y - 1, fz2)) { n = { x: fx2, y: c.y - 1, z: fz2, gap: true }; break; }
            }
          }
        }
        if (!n) continue;
        const nk = k(n.x, n.y, n.z);
        if (prevMap.has(nk)) continue;
        prevMap.set(nk, c);
        queue.push(n);
        const d = Math.hypot(n.x - g.x, (n.y - g.y) * 1.5, n.z - g.z);
        if (d < bestD) { bestD = d; best = n; }
      }
    }
    const nodes = [];
    for (let c = best; c; c = prevMap.get(k(c.x, c.y, c.z))) nodes.push(c);
    nodes.reverse();
    return { nodes, reached: bestD < 1.6 };
  }
  api.findPath = findPath;
  api.standable = standable;
  api.landingNear = landingNear;
  api.nearTorch = nearTorch;
  return api;
}
