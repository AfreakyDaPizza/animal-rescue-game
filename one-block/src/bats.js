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
  function spawn(P) {
    for (let i = 0; i < 12; i++) {
      const p = new THREE.Vector3(P.x + (Math.random() - 0.5) * 20, P.y + 1 + Math.random() * 4, P.z + (Math.random() - 0.5) * 20);
      if (p.distanceTo(P) < 5 || !free(p.x, p.y, p.z) || !free(p.x, p.y + 0.6, p.z)) continue;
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
        const n = b.pos.clone().addScaledVector(b.vel, dt);
        if (!free(n.x, n.y, n.z) || !free(n.x, n.y + 0.3, n.z)) { b.vel.multiplyScalar(-0.6); b.turnT = 0; }
        else b.pos.copy(n);
        b.sqT -= dt;
        if (b.sqT <= 0) { b.sqT = 4 + Math.random() * 10; if (b.pos.distanceTo(P) < 14) audio.play('batSqueak', { pos: b.pos, vol: 0.5 }); }
        b.model.group.position.copy(b.pos);
        b.model.group.rotation.y = Math.atan2(b.vel.x, b.vel.z);
        b.model.update(dt, { time: b.t });
      }
    },
  };
}
