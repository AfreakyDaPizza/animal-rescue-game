// 🫣 v48 AMBUSH (kid, Issue #41: "they usually target the villagers before they even notice the monster sneaking up behind them
// and throwing them and smashing them").
// Normal-size monsters (GIGANTIC ones keep their own grab, v39) sometimes pick a hired villager / guard or a village villager instead of you:
//   1. 'stalk'  — it creeps round to a spot right BEHIND its target (quiet: guards only hear it when it is right next to them, helpers.js `senses`)
//   2. noticed? — a guard turns and FIGHTS it (normal fight: m.prey = guard). Workers / village villagers just see it (❗) and it RUNS at them ('chase')
//   3. 'lift' → 'shake' — it grabs the villager, lifts it up and shakes it. Hit the monster (you or a guard) and it DROPS it (😮‍💨 saved!)
//   4. THROW (flies a few blocks, tumbling) or SMASH (slammed down: dust + thud + a little screen shake if you are close)
//   → 💫 knocked out (AMBUSH.helperRest / villagerRest). Never hurt, never lost, no gore.
// Numbers: AMBUSH in data/balance.js. monsters.js calls monsters.ambushStep(m, dt, ctx) for a monster with m.amb (before its normal brain).
// Test: game.dev.ambush (stats + force(m, v)).
import * as THREE from 'three';
import { AMBUSH, HIRE } from './data/balance.js';

const SNEAKY = (d) => d.stalks || d.hatesLight || d.shroud || d.darkOnly || d.behind || d.trails || d.silentSteps;
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createAmbush({ monsters, helpers, animals, world, fx, audio, floaters, ui, player }) {
  const K = monsters.giantKit; // ground / walk / place / radius (shared monster movement)
  const H = (m) => monsters.height(m);
  const flying = []; // thrown villagers in the air: { v, vel, t, by, from }
  const FLY = { alive: true, ambushFly: true }; // grabbedBy while flying (helpers.js / animals.js leave it alone and let it tumble)
  const stats = { picks: 0, grabs: 0, throws: 0, smashes: 0, noticed: 0, fights: 0, saved: 0, kos: 0 };
  let checkT = 0;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  const okPrey = (v) => (v.role ? helpers.list.includes(v) && !(v.down > 0) && !v.grabbedBy : animals.list.includes(v) && v.id === 'villager' && !(v.ko > 0) && !v.grabbedBy && !v.sleeping);
  const canAmbush = (m) => m.alive && !m.amb && !m.def.gigantic && !m.guardian && !m.scripted && !m.hanging && !m.buried && !(m.riseT > 0) && m.state !== 'emerge'
    && !m.toon && !m.prey && !m.tauntBy && !m.def.flies && !m.frozen && !m.twitching && !m.def.neutral && !m.def.explodes && !m.def.archer && !m.def.fireballs
    && (monsters.canTaunt?.(m) || m.def.behind || m.def.trails) && H(m) >= AMBUSH.minHeight;
  // is the monster behind v? (outside the front half of where it looks)
  function behindOf(v, m) { const dx = m.pos.x - v.pos.x, dz = m.pos.z - v.pos.z, l = Math.hypot(dx, dz) || 1; return (Math.sin(v.yaw) * dx + Math.cos(v.yaw) * dz) / l < -0.2; }
  function alone(v) {
    for (const o of helpers.list) if (o !== v && !(o.down > 0) && o.pos.distanceTo(v.pos) < 6) return false;
    return player.pos.distanceTo(v.pos) > 8;
  }
  // has v noticed m? hired helpers: helpers.js senses (guards use it to pick fights). Village villagers: the same cone + hearing.
  function noticed(v, m) {
    if (v.role) return helpers.aware(v, m) || helpers.senses(v, m);
    return helpers.senses({ pos: v.pos, yaw: v.yaw, S: null }, m);
  }
  function eyeOf(o, out, up = 1.4) { return out.copy(o.pos).setY(o.pos.y + up); }

  // ---------- picking a target (every AMBUSH.checkEvery s) ----------
  function pick() {
    let busy = 0;
    for (const m of monsters.list) if (m.alive && m.amb) busy++;
    const vils = [...helpers.list, ...animals.list.filter((a) => a.id === 'villager')].filter(okPrey);
    for (const m of monsters.list) {
      if (!m.alive) continue;
      m.ambCd = Math.max(0, (m.ambCd ?? AMBUSH.cooldown * 0.3) - AMBUSH.checkEvery);
      if (busy >= AMBUSH.maxAtOnce || m.ambCd > 0 || !canAmbush(m) || !vils.length) continue;
      if (player.pos.distanceTo(m.pos) < AMBUSH.playerFirst) continue;
      let best = null, bs = 1e9, bBack = false, bAlone = false;
      for (const v of vils) {
        if ([...monsters.list].some((o) => o !== m && o.alive && o.amb && o.amb.v === v)) continue; // one ambusher per villager
        const d = v.pos.distanceTo(m.pos);
        if (d > AMBUSH.range || Math.abs(v.pos.y - m.pos.y) > 4) continue;
        if (!world.clearLine(eyeOf(m, tmp, Math.min(H(m) * 0.8, 2.5)), eyeOf(v, tmp2))) continue;
        const back = behindOf(v, m), al = alone(v);
        const sc = d - (back ? 5 : 0) - (al ? 3 : 0) - (noticed(v, m) ? -8 : 0);
        if (sc < bs) { bs = sc; best = v; bBack = back; bAlone = al; }
      }
      if (!best) continue;
      const ch = (SNEAKY(m.def) ? AMBUSH.sneakyChance : AMBUSH.chance) * (bAlone ? AMBUSH.aloneMult : 1) * (bBack ? AMBUSH.backMult : 1);
      if (Math.random() >= ch) continue;
      start(m, best);
      busy++;
    }
  }
  function start(m, v) {
    m.amb = { v, state: 'stalk', t: 0 };
    m.prey = null;
    stats.picks++;
  }
  function end(m, cd = AMBUSH.cooldown) { m.amb = null; m.ambCd = cd; }

  // ---------- 💫 knocked out ----------
  function knockOut(v, m, how) {
    stats.kos++;
    v.grabbedBy = null; v.held = 0;
    const name = m?.def?.name || 'monster';
    if (v.role) { helpers.knockOut(v, AMBUSH.helperRest, name); return; }
    v.ko = AMBUSH.villagerRest; v.panic = 0;
    fx.crumble(v.pos, 1.8, '#9ad0a0');
    floaters.add(v.pos.clone().setY(v.pos.y + 2), `💫 ${how === 'throw' ? 'Thrown' : 'Smashed down'}! Knocked out ${AMBUSH.villagerRest} s`, '#ff9a9a');
    if (player.pos.distanceTo(v.pos) < 40) ui.toast(`💫 The ${name} snuck up on a villager! Knocked out (${AMBUSH.villagerRest} s)`, '#ff9a9a');
  }
  function dust(p, big) {
    fx.burst(tmp.copy(p).setY(p.y + 0.3), ['#8a7f70', '#5a5248', '#c8c0b0'], big ? 22 : 14, big ? 3.2 : 2.4, 0.12, 0.7, 10, { spread: big ? 1.1 : 0.8 });
    audio.play('pound', { pos: p }); audio.play('stomp', { pos: p, vol: big ? 1 : 0.7 });
  }
  function shakeNear(p, ctx, k) { const d = p.distanceTo(player.pos); if (d < 18) ctx.shake?.(k * (1 - d / 18)); }
  // a safe spot on the ground next to the monster (never the void)
  function groundSpot(m, out) {
    const r = K.radius(m) + 0.6, x = m.pos.x + Math.sin(m.yaw) * r, z = m.pos.z + Math.cos(m.yaw) * r;
    const g = world.groundBelow(x, m.pos.y + 2, z);
    if (g !== null && Math.abs(g - m.pos.y) < 4) return out.set(x, g, z);
    return out.set(m.pos.x, m.pos.y, m.pos.z);
  }
  // where a throw would land: every point on the way must have ground under it (or it's a smash instead)
  function throwSafe(from, dir, dist) {
    for (let k = 0.5; k <= dist + 0.6; k += 0.5) { const g = world.groundBelow(from.x + dir.x * k, from.y + 3, from.z + dir.z * k); if (g === null || g < from.y - 6) return false; }
    return true;
  }

  // ---------- 🧠 the monster's frame while it ambushes (called by monsters.js) ----------
  function step(m, dt, ctx) {
    const A = m.amb, v = A.v;
    const P = ctx.player.pos;
    if (m.tauntBy) { stats.lastEnd = 'taunted'; if (v.grabbedBy === m) v.grabbedBy = null; end(m); return false; }
    A.t += dt;
    if (A.state === 'stalk' || A.state === 'chase') {
      if (!okPrey(v) || A.t > AMBUSH.giveUp || P.distanceTo(m.pos) < AMBUSH.playerFirst * 0.5 || v.pos.distanceTo(m.pos) > AMBUSH.range + 8 || Math.abs(v.pos.y - m.pos.y) > 6) { stats.lastEnd = !okPrey(v) ? 'target gone' : A.t > AMBUSH.giveUp ? 'gave up' : v.pos.distanceTo(m.pos) > AMBUSH.range + 8 ? 'too far' : 'you came close'; end(m, AMBUSH.cooldown * 0.5); return false; }
      if (noticed(v, m)) {
        if (v.role && HIRE[v.role]?.guard) { // 🗡️ a guard saw it coming: a normal fight
          stats.noticed++; stats.fights++;
          if ((helpers.clock || 0) - (v.bangAt ?? -99) > 1) { v.bangAt = helpers.clock || 0; floaters.add(v.pos.clone().setY(v.pos.y + 2.4), '❗', '#ffd54a'); }
          (v.seen ||= new Map()).set(m, helpers.clock || 0);
          end(m);
          m.prey = v; m.ambFight = { v, t: 0 };
          return false;
        }
        if (A.state === 'stalk') { // a worker / village villager saw it: it RUNS at them now
          A.state = 'chase'; stats.noticed++;
          floaters.add(v.pos.clone().setY(v.pos.y + 2.4), '❗', '#ffd54a');
          if (!v.role) v.panic = 4;
          audio.voice(m.id, 'chase', m.pos, 0.9);
        }
      }
      const dx = v.pos.x - m.pos.x, dz = v.pos.z - m.pos.z, dist = Math.hypot(dx, dz);
      let goal;
      if (A.state === 'chase' || dist < 1.6) goal = v.pos;
      else {
        const fx_ = Math.sin(v.yaw), fz_ = Math.cos(v.yaw);
        const back = Math.atan2(-fz_, -fx_), cur = Math.atan2(m.pos.z - v.pos.z, m.pos.x - v.pos.x), da = wrapA(back - cur);
        if (Math.abs(da) > 0.5 && dist > 2.2) { // in front / at the side: circle round, keeping out of the view cone
          const a = cur + Math.max(-0.8, Math.min(0.8, da)), R = Math.max(3.2, Math.min(7, dist * 0.9));
          goal = tmp.set(v.pos.x + Math.cos(a) * R, v.pos.y, v.pos.z + Math.sin(a) * R);
        } else goal = tmp.set(v.pos.x - fx_ * AMBUSH.behindDist, v.pos.y, v.pos.z - fz_ * AMBUSH.behindDist);
        const g = world.groundBelow(goal.x, v.pos.y + 2, goal.z);
        if (g === null || Math.abs(g - v.pos.y) > 2) goal = v.pos; // no ground there: walk straight in
      }
      const sp = m.def.speed * (SNEAKY(m.def) ? AMBUSH.sneakyCreep : AMBUSH.creep) * (A.state === 'chase' ? AMBUSH.chaseMult : 1) * (m.evoSpeed || 1) * (m.speedMul || 1) * (m.stunT > 0 ? (m.stunMul ?? 0.3) : 1);
      if (m.stunT > 0) m.stunT -= dt;
      K.walk(m, goal, sp, dt);
      K.ground(m, dt);
      if (dist < K.radius(m) + AMBUSH.grabReach && Math.abs(v.pos.y - m.pos.y) < 1.6) { // 🖐️ GRAB
        A.state = 'lift'; A.t = 0; A.hp = m.hp; A.from = v.pos.clone();
        m.yaw = Math.atan2(dx, dz);
        v.grabbedBy = m; v.held = 0; if (!v.role) v.panic = 0;
        if (v.role) { v.shieldUp = false; v.windT = 0; }
        audio.voice(m.id, 'attack', m.pos, 1); audio.play('shove', { pos: v.pos });
        stats.grabs++;
        if (P.distanceTo(m.pos) < 30) floaters.add(v.pos.clone().setY(v.pos.y + 2.3), '😱 Grabbed!', '#ff6a5a');
      }
      const hs = Math.hypot(m.vel.x, m.vel.z);
      m.model.update(dt, { speed: hs > 0.3 ? (A.state === 'chase' ? 1 : 0.6) : 0, attack: 0, time: m.t, reveal: m.reveal, alert: A.state === 'chase' });
      K.place(m);
      return true;
    }
    // ---------- lift + shake ----------
    const exists = v.role ? helpers.list.includes(v) && !(v.down > 0) : animals.list.includes(v) && !(v.ko > 0);
    if (v.grabbedBy !== m || !exists) { if (v.grabbedBy === m) v.grabbedBy = null; end(m); return false; }
    if (m.hp < A.hp - 0.01) { // 💥 hit while holding it: it lets go (😮‍💨 saved!)
      groundSpot(m, v.pos); v.grabbedBy = null; v.held = 0; if (v.vel) v.vel.set(0, 0, 0);
      floaters.add(v.pos.clone().setY(v.pos.y + 2.2), '😮‍💨 Saved!', '#9effc0');
      audio.play('whoosh', { pos: m.pos });
      stats.saved++;
      m.stunT = Math.max(m.stunT || 0, 0.8); m.stunMul = 0.2;
      end(m);
      return false;
    }
    m.vel.x = 0; m.vel.z = 0;
    K.ground(m, dt);
    const r = K.radius(m) + 0.35, hh = H(m), fwx = Math.sin(m.yaw), fwz = Math.cos(m.yaw);
    const handY = m.pos.y + Math.max(0.6, hh * 0.72) - 0.9;
    if (A.state === 'lift') {
      const k = Math.min(1, A.t / AMBUSH.liftTime);
      v.pos.set(A.from.x + (m.pos.x + fwx * r - A.from.x) * k, A.from.y + (handY - A.from.y) * k, A.from.z + (m.pos.z + fwz * r - A.from.z) * k);
      v.held = k;
      if (A.t >= AMBUSH.liftTime) { A.state = 'shake'; A.t = 0; }
    } else {
      const w = Math.sin(A.t * 24) * 0.25;
      v.pos.set(m.pos.x + fwx * r + Math.cos(m.yaw) * w, handY + Math.abs(Math.sin(A.t * 12)) * 0.3, m.pos.z + fwz * r - Math.sin(m.yaw) * w);
      v.held = 1;
      if (A.t >= AMBUSH.shakeTime) { // ...THROW or SMASH
        const size = Math.max(0.6, Math.min(1.8, hh / 2.2));
        const side = (Math.random() - 0.5) * 0.8, dir = tmp2.set(Math.sin(m.yaw + side), 0, Math.cos(m.yaw + side));
        const vx = AMBUSH.throwSpeed * size, vy = AMBUSH.throwUp * Math.min(1.3, size), dist = vx * (2 * vy / 24);
        const smash = Math.random() < AMBUSH.smashChance || !throwSafe(m.pos, dir, dist);
        if (smash) {
          groundSpot(m, v.pos);
          dust(v.pos, true);
          shakeNear(v.pos, ctx, 0.7);
          stats.smashes++;
          knockOut(v, m, 'smash');
        } else {
          v.grabbedBy = FLY; v.held = 0;
          flying.push({ v, vel: new THREE.Vector3(dir.x * vx, vy, dir.z * vx), t: 0, by: m, from: m.pos.clone() });
          audio.play('whoosh', { pos: v.pos }); audio.play('shove', { pos: v.pos });
          stats.throws++;
        }
        m.attackT = 0.5;
        end(m);
      }
    }
    m.model.update(dt, { speed: 0, attack: A.state === 'lift' ? Math.min(1, A.t / AMBUSH.liftTime) : 0.65 + Math.sin(A.t * 20) * 0.2, time: m.t, reveal: m.reveal, alert: true });
    K.place(m);
    return true;
  }
  monsters.ambushStep = step;

  // ---------- every frame (main.js): pick targets, fly thrown villagers, end fights ----------
  function update(dt) {
    checkT -= dt;
    if (checkT <= 0) { checkT = AMBUSH.checkEvery; pick(); }
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i], v = f.v;
      const gone = v.role ? !helpers.list.includes(v) : !animals.list.includes(v);
      if (gone || v.grabbedBy !== FLY) { flying.splice(i, 1); continue; }
      f.t += dt;
      f.vel.y -= 24 * dt;
      const r = world.moveBox(v.pos, f.vel, dt, 0.3, 1.8, 0);
      if ((r.hitX || r.hitZ)) { f.vel.x *= 0.3; f.vel.z *= 0.3; }
      const fell = v.pos.y < f.from.y - 8;
      if ((r.onGround && f.t > 0.12) || f.t > AMBUSH.flyMax || fell) {
        if (fell || !r.onGround) { const g = world.groundBelow(f.from.x, f.from.y + 2, f.from.z); v.pos.set(f.from.x, g ?? f.from.y, f.from.z); } // never lost in the void
        flying.splice(i, 1);
        dust(v.pos, false);
        const d = v.pos.distanceTo(player.pos); if (d < 18) player.shake = Math.min(1.5, (player.shake || 0) + 0.4 * (1 - d / 18));
        knockOut(v, f.by, 'throw');
      }
    }
    // a guard that noticed the ambusher fights it (m.prey = guard): stop when it's down / gone / far / after a while
    for (const m of monsters.list) {
      const F = m.ambFight;
      if (!F) continue;
      F.t += dt;
      if (!m.alive || m.prey !== F.v || F.v.down > 0 || !helpers.list.includes(F.v) || F.t > 15 || F.v.pos.distanceTo(m.pos) > 20) { if (m.prey === F.v) m.prey = null; m.ambFight = null; }
    }
  }
  // drop everything (new world / leaving)
  function clear() { for (const f of flying) { f.v.grabbedBy = null; } flying.length = 0; }
  return { update, clear, stats, flying, force: (m, v) => { if (m && v) start(m, v); return m?.amb; } };
}
