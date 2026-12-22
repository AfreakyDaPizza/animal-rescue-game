// 👾 Monster brains. Each type has its own behaviour (see data/monsters.js).
// They rise out of the void at night, walk/jump/float over your island, and crumble to dust when beaten.
import * as THREE from 'three';
import { buildMonster } from './monsterModels.js';
import { MONSTERS } from './data/monsters.js';
import { B, BLOCK_BY_NUM } from './data/blocks.js';
import { audio } from './audio.js';

const V = () => new THREE.Vector3();
const tmp = V(), tmp2 = V();

export function createMonsters(scene, world, fx) {
  const list = [];
  const ringGeo = new THREE.RingGeometry(1.2, 1.5, 32);
  ringGeo.rotateX(-Math.PI / 2);

  function spawn(id, pos, opts = {}) {
    const def = MONSTERS[id];
    const model = buildMonster(id);
    const scale = opts.guardian ? opts.scale || 1.6 : 1;
    model.group.scale.setScalar(scale);
    scene.add(model.group);
    const m = {
      id, def, model, scale,
      pos: pos.clone(), vel: V(),
      hp: def.hp * (opts.hpMult || 1), maxHp: def.hp * (opts.hpMult || 1),
      dmg: def.dmg * (opts.dmgMult || 1),
      guardian: !!opts.guardian, home: opts.home ? opts.home.clone() : null, platform: opts.platform || null,
      state: opts.emerge ? 'emerge' : 'walk', landing: opts.landing ? opts.landing.clone() : null,
      attackCd: 1, attackT: 0, t: Math.random() * 10, onGround: false, alive: true, dying: 0,
      reveal: id === 'mimic' && !opts.guardian ? 0 : 1, lookT: 0, tpT: 3 + Math.random() * 2, circleA: Math.random() * 6, dashT: 0,
      soundT: 2 + Math.random() * 6, knockT: 4, screamed: false, hopT: 1, yaw: 0, hurtT: 0, blood: !!opts.blood, lungeT: 0, climb: 0, frozen: false,
    };
    if (opts.blood) model.setEyeColor(0xff2020);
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
    clear() { for (const m of [...list]) remove(m); },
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
      m.hp -= dmg;
      m.hurtT = 0.12;
      if (m.id === 'mimic' && m.reveal < 1 && !m.revealing) { m.revealing = true; audio.play('reveal', { pos: m.pos }); }
      if (m.id === 'watcher') m.lookT += 0.4;
      if (m.id === 'copycat' && !m.revealing) { m.revealing = true; audio.play('reveal', { pos: m.pos }); }
      if (m.def.blind) { m.heard = null; m.huntT = 3; m.hearHurt = true; }
      if (m.hp <= 0) kill(m, ctx);
    },
    killAll(ctx, filter = () => true) { for (const m of list) if (m.alive && filter(m)) kill(m, ctx, false); },
    fadeAway(filter) { for (const m of list) if (m.alive && filter(m)) { m.alive = false; m.dying = 1.2; fx.crumble(m.pos, height(m)); } },

    // ctx: { player:{pos, eye, dir}, hurt(dmg, from), onKill, blood, night, shake(v) }
    update(dt, ctx) {
      const P = ctx.player.pos;
      let staticLevel = 0, glitchLevel = 0, warpLevel = 0, listenerNear = false;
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
        const toP = tmp2.subVectors(P, m.pos);
        const distP = Math.hypot(toP.x, toP.z);
        const dy = P.y - m.pos.y;
        let speed = def.speed;
        let wantAttack = distP < radius(m) + 0.9 && Math.abs(dy) < height(m) + 0.5;
        let target = P;

        // ----- guardians stay near home -----
        if (m.guardian && m.home) {
          const fromHome = Math.hypot(P.x - m.home.x, P.z - m.home.z);
          if (fromHome > 9 || Math.abs(P.y - m.home.y) > 6) { target = m.home; wantAttack = false; }
          speed = Math.max(def.speed, 2.5) * 0.8;
          if (def.teleports) speed = 2.5;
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

        // ----- per-type behaviour -----
        if (m.id === 'mimic' && !m.guardian) {
          if (!m.revealing && distP < 5.5) { m.revealing = true; audio.play('reveal', { pos: m.pos }); ctx.shake(0.3); }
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
          if (!m.revealing && (distP < 6 || m.lookT > 2.5)) { m.revealing = true; audio.play('reveal', { pos: m.pos }); ctx.shake(0.3); }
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
          if (looked && distP > 3.5) {
            speed = 0; wantAttack = false; m.frozen = true;
            if (!m.wasFrozen) { m.wasFrozen = true; if (Math.random() < 0.5) audio.play('breath', { pos: m.pos, vol: 0.6 }); }
          } else {
            m.frozen = false; m.wasFrozen = false;
            if (distP > 9) speed *= 0.75; // creep closer
          }
        }
        m.lungeCd = (m.lungeCd ?? 2) - dt;
        if (def.lunges && m.lungeCd <= 0 && distP < 6 && distP > 1.6 && m.onGround && !(def.stalks && looked && distP > 3.5)) {
          m.lungeCd = 3 + Math.random() * 2;
          m.lungeT = 0.55;
          tmp.subVectors(P, m.pos).setY(0).normalize();
          m.vel.x = tmp.x * 11; m.vel.z = tmp.z * 11; m.vel.y = 5.5;
          m.attackT = 0.6;
          audio.play('lunge', { pos: m.pos });
        }
        if (m.lungeT > 0) { m.lungeT -= dt; speed = 0; }
        if (def.hatesLight && nearTorch(m.pos, 5)) {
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
          if (m.pulseT <= 0) { m.pulseT = 3; if (distP < 7) ctx.hurt(1.5, m.pos, m); }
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
                if (n && n !== B('oneBlock') && !BLOCK_BY_NUM[n].use && !BLOCK_BY_NUM[n].reinforced && !BLOCK_BY_NUM[n].defence) { world.set(b[0], b[1], b[2], 0); fx.blockBreak(b[0], b[1], b[2], ['#555', '#777']); }
              }, 650);
            } else if (distP < 14) audio.play('knock', { pos: m.pos, vol: 0.6 });
          }
        }

        // ----- movement -----
        const flying = def.flies || def.teleports;
        if (speed > 0) walkToward(m, target, speed, dt);
        else { m.vel.x *= 0.8; m.vel.z *= 0.8; }
        if (flying && def.flies) {
          // float toward player height
          const ty = target.y + 0.2;
          m.vel.y += ((ty - m.pos.y) * 1.5 - m.vel.y) * Math.min(1, dt * 3);
          m.pos.addScaledVector(m.vel, dt);
        } else if (def.teleports) {
          // stands still; drop to ground under it
          const g = world.groundBelow(m.pos.x, m.pos.y + 1, m.pos.z);
          if (g !== null && g > m.pos.y - 6) m.pos.y = g;
        } else {
          m.vel.y -= 24 * dt;
          const r = world.moveBox(m.pos, m.vel, dt, Math.min(0.45, radius(m) * 0.7), Math.min(1.9, height(m)), 1.05);
          m.onGround = r.onGround;
          m.hopT -= dt;
          if ((r.hitX || r.hitZ) && speed > 0) {
            if (def.climbs) {
              // 🧗 climb straight up the wall
              m.vel.y = 4.2;
              if (m.climb < 0.1) audio.play('climb', { pos: m.pos, vol: 0.7 });
              m.climb = Math.min(1, m.climb + dt * 6);
            } else if (m.onGround) m.vel.y = 7.5;
          } else m.climb = Math.max(0, m.climb - dt * 4);
          // leap across gaps toward the player
          if (m.onGround && speed > 0 && distP > 2) {
            const ax = m.pos.x + Math.sin(m.yaw) * 0.9, az = m.pos.z + Math.cos(m.yaw) * 0.9;
            const g = world.groundBelow(ax, m.pos.y + 0.5, az);
            if (g === null || g < m.pos.y - 4 || (def.hops && m.hopT <= 0)) {
              m.hopT = 1.1;
              m.vel.y = def.hops ? 9 : 8;
              const k = def.hops ? 1.4 : 1.25;
              m.vel.x *= k; m.vel.z *= k;
            }
          }
          // fell into the void? rise again
          if (m.pos.y < (ctx.player.pos.y - 14)) {
            m.state = 'emerge';
            m.landing = landingNear(P) || P.clone();
          }
        }

        // ----- attack -----
        m.attackCd -= dt;
        if (wantAttack && m.attackCd <= 0 && (m.reveal >= 1)) {
          m.attackCd = 1.2;
          m.attackT = 0.5;
          ctx.hurt(m.dmg, m.pos, m);
          audio.play('hit', { pos: m.pos });
        }
        if (m.attackT > 0) m.attackT -= dt;

        // ----- ambient sounds -----
        m.soundT -= dt;
        if (m.soundT <= 0) {
          m.soundT = 5 + Math.random() * 8;
          if (distP < 30 && def.sound && def.sound !== 'static' && !(m.id === 'mimic' && m.reveal < 1)) audio.play(def.sound, { pos: m.pos, vol: 0.7 });
          if (m.id === 'mimic' && m.reveal < 1) audio.play('moo', { pos: m.pos });
        }

        const hs = Math.hypot(m.vel.x, m.vel.z);
        m.model.update(m.frozen ? 0 : dt, { speed: m.frozen ? 0 : hs + m.climb * 3, attack: m.attackT > 0 ? 1 - m.attackT / 0.8 : 0, time: m.t, reveal: m.reveal, alert: m.def.blind ? m.huntT > 0 : distP < 12 || m.frozen });
        place(m);
      }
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
        if (n && n !== B('oneBlock') && !nb.use && !nb.reinforced && !nb.defence && !(x === 0 && z === 0 && y === -1)) return [cx + x, cy + y, cz + z];
      }
    return null;
  }
  function landingNear(P) {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 10;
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
  api.landingNear = landingNear;
  api.nearTorch = nearTorch;
  return api;
}
