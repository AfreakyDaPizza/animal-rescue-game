// 🧍 Player movement + camera (first person, V = third person).
import * as THREE from 'three';
import { buildCharacter } from './character.js';
import { PLAYER } from './data/balance.js';
import { audio } from './audio.js';
import { BLOCK_BY_NUM } from './data/blocks.js';

const W = 0.3, H = 1.8, EYE = 1.62;

export function createPlayer(camera, world, scene, jacket) {
  const dropBelow = (x, y, z) => dropBelowWith(world, x, y, z);
  const char = buildCharacter(jacket);
  scene.add(char.group);
  const p = {
    pos: new THREE.Vector3(0.5, 1, 0.5), vel: new THREE.Vector3(),
    yaw: 0, pitch: 0, onGround: false, thirdPerson: false, char,
    recoilP: 0, shake: 0, stepT: 0, fallStart: null, sens: 0.0022, swing: 0, moving: false, sprint: false,
    fov: 75, crouching: false, eyeH: EYE, keys: null, onEdge: null, lastFwd: 0, sprintLatch: false, wasSupported: true,
    eye: () => new THREE.Vector3(p.pos.x, p.pos.y + p.eyeH, p.pos.z),
    dir: () => new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ')),
    teleport(x, y, z) { p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.kb?.set(0, 0, 0); p.fallStart = null; p.heldBy = null; },
    setJacket(c) { scene.remove(p.char.group); p.char = buildCharacter(c); scene.add(p.char.group); },
    // 💥 pushed by a monster: a push that fades out (walking can't cancel it straight away)
    kb: new THREE.Vector3(),
    knock(v, up = 0) { p.kb.x += v.x; p.kb.z += v.z; if (up) p.vel.y = Math.max(p.vel.y, up); p.onGround = false; p.knockT = 0.6; },
    recoil(pitch, yaw) { p.pitch = Math.min(1.5, p.pitch + pitch); p.yaw += yaw; p.recoilP += pitch; },
    update(dt, input, mods, enabled, fovMul = 1) {
      // look
      if (enabled) {
        const s = p.sens / Math.max(1, fovMul * 0.8) * (fovMul > 1.05 ? (p.adsSens ?? 0.8) : 1); // v20: aiming down sights turns slower (⚙️ ADS sensitivity)
        const K0 = p.keys || {};
        // ⌨️ keyboard look (arrow keys by default)
        const kx = (input.down(K0.lookRight || 'ArrowRight') ? 1 : 0) - (input.down(K0.lookLeft || 'ArrowLeft') ? 1 : 0);
        const ky = (input.down(K0.lookDown || 'ArrowDown') ? 1 : 0) - (input.down(K0.lookUp || 'ArrowUp') ? 1 : 0);
        const kspeed = 2.4 * dt / Math.max(1, fovMul * 0.8); // radians per frame
        p.yaw -= input.look.x * s + kx * kspeed;
        p.pitch -= (input.look.y * s + ky * kspeed * 0.8) * (p.invertY ? -1 : 1);
        p.pitch = Math.max(-1.55, Math.min(1.55, p.pitch));
      }
      // recoil recovery
      if (p.recoilP > 0) { const r = Math.min(p.recoilP, dt * 0.25); p.pitch -= r * 0.7; p.recoilP -= r; }
      if (p.heldBy) { p.vel.set(0, 0, 0); p.kb?.set(0, 0, 0); p.onGround = false; p.moving = false; p.sprint = false; p.fallStart = null; return { fallDmg: 0 }; } /* 🖐️ v38f: in a giant's hand */
      // move
      let mx = 0, mz = 0;
      const K = p.keys || { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', crouch: 'ShiftLeft', sprint: 'ControlLeft' };
      if (enabled) {
        if (input.down(K.forward)) mz += 1;
        if (input.down(K.back)) mz -= 1;
        if (input.down(K.left)) mx -= 1;
        if (input.down(K.right)) mx += 1;
        // double-tap forward = sprint
        if (input.pressed(K.forward)) { const t = performance.now(); if (t - p.lastFwd < 300) p.sprintLatch = true; p.lastFwd = t; }
        if (!input.down(K.forward)) p.sprintLatch = false;
        if (input.move && (input.move.x || input.move.y)) { mx += input.move.x; mz += input.move.y; } // 📱 v19 joystick
      }
      // 🧎 crouch (Shift by default, C also works, phones: crouch button)
      p.crouching = (enabled && (input.down(K.crouch) || input.down('KeyC'))) || !!p.forceCrouch; // forceCrouch = test hook
      p.eyeH += ((p.crouching ? EYE - 0.3 : EYE) - p.eyeH) * Math.min(1, dt * 12);
      const ml = Math.hypot(mx, mz);
      if (ml > 1) { mx /= ml; mz /= ml; }
      p.sprint = enabled && !p.crouching && (input.down(K.sprint) || p.sprintLatch || input.joySprint) && mz > 0.3;
      const speed = (p.flying ? PLAYER.sprintSpeed * 1.6 : p.crouching ? PLAYER.walkSpeed * 0.35 : p.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (mods.speed || 1) * (p.slow || 1);
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      const ub = BLOCK_BY_NUM[world.get(Math.floor(p.pos.x), Math.floor(p.pos.y - 0.2), Math.floor(p.pos.z))];
      const slowF = p.onGround && ub?.slowWalk ? ub.slowWalk : 1; // 🕳️ Gloomsand drags at your feet
      const wx = (mx * cos - mz * sin) * speed * slowF, wz = (-mx * sin - mz * cos) * speed * slowF;
      // 🧊 v14: ice is slippery — you speed up and slow down slowly (and slide a bit further)
      const under = BLOCK_BY_NUM[world.get(Math.floor(p.pos.x), Math.floor(p.pos.y - 0.2), Math.floor(p.pos.z))];
      p.onIce = !!(p.onGround && under?.slippery);
      p.groundBlock = under?.id || null;
      const acc = p.onIce ? 1.7 : p.onGround ? 14 : 5;
      // walking speed and the knockback push are kept apart, so the push isn't cancelled by walking
      p.vel.x -= p.kb.x; p.vel.z -= p.kb.z;
      p.vel.x += (wx - p.vel.x) * Math.min(1, dt * acc);
      p.vel.z += (wz - p.vel.z) * Math.min(1, dt * acc);
      p.kb.multiplyScalar(Math.exp(-dt * (p.onGround && !(p.knockT > 0) ? 6 : 1.2)));
      if (p.kb.lengthSq() < 0.01) p.kb.set(0, 0, 0);
      p.vel.x += p.kb.x; p.vel.z += p.kb.z;
      p.knockT = Math.max(0, (p.knockT || 0) - dt);
      // 🏊 water (Wild World): float, swim up with jump, move slower
      const wb = (y) => BLOCK_BY_NUM[world.get(Math.floor(p.pos.x), Math.floor(y), Math.floor(p.pos.z))];
      p.inWater = !!(wb(p.pos.y + 0.3)?.water || wb(p.pos.y + 1.2)?.water || wb(p.pos.y + 0.3)?.lava || wb(p.pos.y + 1.2)?.lava); // 🌋 lava is thick: you wade/swim slowly
      p.headUnder = !!wb(p.pos.y + p.eyeH)?.water;
      if (p.inWater) {
        p.vel.x *= 1 - Math.min(1, dt * 4); p.vel.z *= 1 - Math.min(1, dt * 4);
        if (enabled && (input.down(K.jump) || input.down('Space'))) p.vel.y = p.wallHit ? Math.max(p.vel.y, 6.2) : Math.min(p.vel.y + 18 * dt, 3.2); // swimming into a ledge: a boost up and out (kid: "you cant get out of water")
        else p.vel.y = Math.max(p.vel.y - 6 * dt, -2.2);
        p.fallStart = null;
      } else if (p.creative && enabled && input.pressed(K.jump || 'Space') && (() => { const t = performance.now(), dbl = t - (p.lastJumpTap || 0) < 300; p.lastJumpTap = t; if (dbl) { p.flying = !p.flying; p.vel.y = 0; } return dbl || p.flying; })()) {
        // 🎨 creative: double-tap Space toggles flying (handled above)
      } else if (p.flying) {
        // 🎨 creative flying: Space up, Shift down, no gravity, no fall damage
        p.vel.y = ((input.down(K.jump) || input.down('Space')) ? 9 : 0) - ((input.down(K.crouch) || input.down('KeyC')) ? 9 : 0);
        p.fallStart = null;
      } else {
        if (enabled && (input.down(K.jump) || input.down('Space')) && p.onGround) { p.vel.y = PLAYER.jump * (mods.jump || 1); p.onGround = false; audio.play('jump'); }
        p.vel.y -= PLAYER.gravity * dt;
      }
      if (p.vel.y < -40) p.vel.y = -40;
      const before = p.pos.clone();
      // 🥽 v25 VR + 🪜 v38 PC auto step (Settings): walk straight up a 1-block step (2 blocks of headroom) — never while crouching. Off: 0.55 (slabs / stairs)
      const stepH = p.autoStep && !p.crouching && !p.flying && !p.inWater ? p.autoStep : 0.55;
      const res = world.moveBox(p.pos, p.vel, dt, W, H, stepH); // step up onto slabs / stairs
      if (stepH > 0.6 && p.pos.y - before.y > 0.3) p.stepDelta = (p.stepDelta || 0) + (p.pos.y - before.y); // (vr.js eases the eyes)
      p.wallHit = res.hitX || res.hitZ;
      if (p.flying) { p.fallStart = null; if (res.onGround && !input.down(K.jump) && !input.down('Space')) p.flying = false; } // landing ends flight
      // 🧱 walked off an edge (not jumping)? crouch stops you; Easy Bridge places a block; Auto-crouch stops you
      const supported = world.boxHits(p.pos.x, p.pos.y - 0.06, p.pos.z, W, 0.06);
      // v13 fix (kid: "WHEN RUNNING SOMETIMES THE PLAYER GETS STUCK AT THE EDGE"): only a REAL drop (more than 1 block)
      // counts as an edge — stepping down a block, a slab or stairs never stops you; and when it does stop you,
      // you still slide along the edge (only the direction that goes over it is blocked)
      if (p.wasSupported && !supported && p.vel.y <= 0.01 && enabled && !p.inWater) {
        const drop = dropBelow(p.pos.x, before.y, p.pos.z);
        if (drop <= 1.05 && drop > 0.3 && p.autoStep && !p.crouching && !p.flying && p.kb.lengthSq() < 2) {
          // 🥽 v25 VR: step DOWN 1 block smoothly (no falling, no jolt)
          p.pos.y = before.y - drop; p.vel.y = 0; res.onGround = true; p.fallStart = null;
          p.stepDelta = (p.stepDelta || 0) - drop;
        } else if (drop > 1.05) {
          const knocked = p.kb.lengthSq() > 2; // being pushed: Easy Bridge / auto-crouch can't save you (crouching still does)
          const r = p.crouching ? 'stop' : p.onEdge && !knocked ? p.onEdge(before) : null;
          if (r === 'placed') { p.pos.y = before.y; p.vel.y = 0; res.onGround = true; }
          else if (r === 'stop') {
            const nx = p.pos.x, nz = p.pos.z;
            p.pos.y = before.y; p.vel.y = 0; res.onGround = true;
            const ok = (x, z) => world.boxHits(x, before.y - 0.06, z, W, 0.06);
            if (ok(nx, before.z)) { p.pos.x = nx; p.pos.z = before.z; p.vel.z = 0; }
            else if (ok(before.x, nz)) { p.pos.x = before.x; p.pos.z = nz; p.vel.x = 0; }
            else { p.pos.x = before.x; p.pos.z = before.z; p.vel.x = 0; p.vel.z = 0; }
            p.edgeStops = (p.edgeStops || 0) + 1;
          }
        }
      }
      p.wasSupported = world.boxHits(p.pos.x, p.pos.y - 0.06, p.pos.z, W, 0.06);
      const wasGround = p.onGround;
      p.onGround = res.onGround;
      // fall damage (gentle)
      let fallDmg = 0;
      if (!p.onGround && p.fallStart === null) p.fallStart = p.pos.y;
      if (p.onGround) {
        if (p.fallStart !== null && !wasGround) { const h = p.fallStart - p.pos.y; if (h > 5) fallDmg = Math.floor((h - 4) * 0.8); }
        if (p.thrownSafe) { fallDmg = 0; p.thrownSafe = false; } /* v38f: the throw already hurt — no extra fall damage from that height */
        p.fallStart = null;
      }
      if (p.vel.y > 0) p.fallStart = p.pos.y;
      p.moving = ml > 0.1;
      // footsteps
      if (p.onGround && p.moving) {
        p.stepT -= dt * (p.sprint ? 1.5 : 1);
        if (p.stepT <= 0) {
          p.stepT = 0.42;
          const n = world.get(Math.floor(p.pos.x), Math.floor(p.pos.y - 0.1), Math.floor(p.pos.z));
          audio.play('step', { mat: matOf(BLOCK_BY_NUM[n]) });
        }
      }
      return { fallDmg };
    },
    placeCamera(dt, aiming) {
      p.shake = Math.max(0, p.shake - dt * 1.5);
      const sx = (Math.random() - 0.5) * p.shake * 0.06, sy = (Math.random() - 0.5) * p.shake * 0.06;
      const eye = p.eye();
      /* 🪜 v38: PC auto step — the eyes glide up / down the step instead of jumping */
      if (p.stepDelta) { p.eyeLift = Math.max(-1.2, Math.min(1.2, (p.eyeLift || 0) - p.stepDelta)); p.stepDelta = 0; }
      if (p.eyeLift) { p.eyeLift *= Math.exp(-Math.max(0, dt) / 0.07); if (Math.abs(p.eyeLift) < 0.002) p.eyeLift = 0; eye.y += p.eyeLift; }
      p.wobT = (p.wobT || 0) + dt; /* 🦆 v52: a slow, gentle side-to-side roll while Mister Puddlebill honk-laughs */
      camera.rotation.set(p.pitch + sy, p.yaw + sx, p.wobble ? Math.sin(p.wobT * 5.5) * p.wobble * 0.075 : 0, 'YXZ');
      const third = p.thirdPerson && !aiming;
      if (third) {
        const back = new THREE.Vector3(0.6, 0.3, 3.6).applyEuler(camera.rotation);
        const dir = back.clone().normalize();
        const hit = world.raycast(eye, dir, back.length(), true);
        const d = hit ? Math.max(0.3, hit.dist - 0.25) : back.length();
        camera.position.copy(eye).addScaledVector(dir, d);
      } else camera.position.copy(eye);
      // character
      p.char.group.visible = third;
      p.char.group.position.copy(p.pos);
      p.char.group.rotation.y = p.yaw + Math.PI;
      p.char.head.rotation.x = -p.pitch * 0.6;
      p.swing = Math.max(0, p.swing - dt * 4);
      p.char.update(dt, Math.hypot(p.vel.x, p.vel.z), Math.sin(p.swing * Math.PI), aiming);
      p.char.group.position.y -= p.crouching ? 0.18 : 0;
      p.char.body.rotation.x = p.crouching ? 0.35 : 0;
    },
  };
  return p;
}

// how far you'd fall at (x,z) from height y (checks the middle and the 4 corners of your feet; the highest ground wins)
function dropBelowWith(world, x, y, z) {
  let best = -999;
  for (const [dx, dz] of [[0, 0], [W, W], [-W, W], [W, -W], [-W, -W]]) { const g = world.groundBelow(x + dx, y - 0.01, z + dz); if (g !== null && g > best) best = g; }
  return best === -999 ? 99 : y - best;
}
export function matOf(b) {
  if (!b || !b.tool) return 'dirt';
  if (b.id === 'gloomleaf') return 'leaf';
  if (b.id === 'glass') return 'glass';
  if (b.id === 'rimeIce') return 'ice';
  if (b.id === 'duneSand' || b.id === 'gravel' || b.id === 'frostpack' || b.id === 'ashBlock') return 'sand';
  if (b.tool === 'pick') return 'stone';
  if (b.tool === 'axe') return 'wood';
  return 'dirt';
}
