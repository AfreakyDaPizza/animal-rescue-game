// 🦇 v14 cave bats: harmless little bats that flutter around in dark caves (Wild World).
// They're animals — bullets go through them, monsters ignore them, nobody can hurt them.
// createBats(scene, world) → { update(dt, playerPos, active), clear(), list }
import * as THREE from 'three';
import { buildCaveBat } from './v14Models.js';
import { audio } from './audio.js';

const MAX_BATS = 7;
export function createBats(scene, world) {
  const list = [];
  const free = (x, y, z) => !world.solid(Math.floor(x), Math.floor(y), Math.floor(z));
  const BW = 0.3, BH = 0.32; // the bat's box (wings included) — it never goes inside blocks (kid: "bats go through walls")
  const room = (x, y, z) => !world.boxHits(x, y - 0.16, z, BW, BH) && free(x, y + 0.6, z); // a little space around it too
  function spawn(P) {
    for (let i = 0; i < 12; i++) {
      const p = new THREE.Vector3(P.x + (Math.random() - 0.5) * 20, P.y + 1 + Math.random() * 4, P.z + (Math.random() - 0.5) * 20);
      if (p.distanceTo(P) < 5 || !room(p.x, p.y, p.z)) continue;
      const model = buildCaveBat();
      scene.add(model.group);
      list.push({ model, pos: p, vel: new THREE.Vector3(), t: Math.random() * 9, turnT: 0, sqT: 3 + Math.random() * 8 });
      return;
    }
  }
  function remove(b) { scene.remove(b.model.group); list.splice(list.indexOf(b), 1); }
  return {
    list,
    clear() { for (const b of [...list]) remove(b); },
    update(dt, P, active) {
      if (active && list.length < MAX_BATS && Math.random() < dt * 0.8) spawn(P);
      for (const b of [...list]) {
        b.t += dt;
        if (!active && Math.random() < dt * 0.5) { remove(b); continue; } // left the caves: they fly off
        if (b.pos.distanceTo(P) > 32) { remove(b); continue; }
        b.turnT -= dt;
        if (b.turnT <= 0) {
          b.turnT = 0.4 + Math.random() * 1.2;
          // wander, but stay roughly near you (bats circle around the light)
          const toP = new THREE.Vector3(P.x - b.pos.x, P.y + 2.5 - b.pos.y, P.z - b.pos.z);
          const pull = toP.length() > 12 ? 0.6 : 0.1;
          b.goal = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).normalize().lerp(toP.normalize(), pull).normalize().multiplyScalar(3 + Math.random() * 2.5);
        }
        b.vel.lerp(b.goal || b.vel, Math.min(1, dt * 3));
        // 🧱 look ahead: about to fly into a wall? turn away before touching it
        const ahead = b.pos.clone().addScaledVector(b.vel, 0.35);
        if (!room(ahead.x, ahead.y, ahead.z)) { b.vel.multiplyScalar(-0.5); b.turnT = 0; }
        // move with real collision (slides along walls, never inside a block)
        b.pos.y -= BH / 2;
        const res = world.moveBox(b.pos, b.vel, dt, BW, BH, 0);
        b.pos.y += BH / 2;
        if (res.hitX || res.hitZ || res.hitY) { b.turnT = 0; if (res.hitX) b.vel.x *= -0.6; if (res.hitZ) b.vel.z *= -0.6; }
        if (world.boxHits(b.pos.x, b.pos.y - BH / 2, b.pos.z, BW, BH)) { remove(b); continue; } // stuck (a block was placed on it): it flies off
        b.sqT -= dt;
        if (b.sqT <= 0) { b.sqT = 4 + Math.random() * 10; if (b.pos.distanceTo(P) < 14) audio.play('batSqueak', { pos: b.pos, vol: 0.5 }); }
        b.model.group.position.copy(b.pos);
        b.model.group.rotation.y = Math.atan2(b.vel.x, b.vel.z);
        b.model.update(dt, { time: b.t });
      }
    },
  };
}
