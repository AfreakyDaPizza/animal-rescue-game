// 🪵 Dropped items: small spinning things on the ground. Walk near and they fly to you (magnet) — pop!
// Items that fall into the void are lost.
import * as THREE from 'three';
import { buildHeldItem } from './character.js';
import { buildGunModel } from './gunModels.js';
import { ITEMS } from './data/items.js';
import { DROP_LIFETIME, DROP_MAGNET, PLAYER } from './data/balance.js';
import { audio } from './audio.js';

const MAX = 150;

export function createDrops(scene, world) {
  const list = [];
  const meshCache = {};
  function makeMesh(id) {
    let proto = meshCache[id];
    if (!proto) {
      const m = ITEMS[id]?.gun ? buildGunModel(ITEMS[id].gun).group : buildHeldItem(id);
      if (!m) return new THREE.Group();
      const it = ITEMS[id];
      // blocks become little cubes, other items flat pixel art
      m.scale.setScalar(it.block ? 1.05 : it.gun ? 0.7 : 0.7);
      proto = meshCache[id] = m;
    }
    const g = new THREE.Group();
    g.add(proto.clone());
    return g;
  }
  const api = {
    list,
    // vel: optional starting push
    spawn(id, n, pos, vel, extra) {
      if (!ITEMS[id] || n <= 0) return null;
      // merge with a matching drop right next to it
      for (const d of list) if (d.id === id && !extra && !d.extra && d.pos.distanceToSquared(pos) < 0.5 && (ITEMS[id].stack || 64) >= d.n + n) { d.n += n; d.age = 0; return d; }
      if (list.length >= MAX) api.remove(list[0]);
      const mesh = makeMesh(id);
      mesh.position.copy(pos);
      scene.add(mesh);
      const d = { id, n, extra, pos: pos.clone(), vel: vel ? vel.clone() : new THREE.Vector3((Math.random() - 0.5) * 1.2, 3, (Math.random() - 0.5) * 1.2), mesh, age: 0, spin: Math.random() * 6, pickDelay: 0.35 };
      list.push(d);
      return d;
    },
    remove(d) { scene.remove(d.mesh); list.splice(list.indexOf(d), 1); },
    clear() { for (const d of list) scene.remove(d.mesh); list.length = 0; },
    // returns how many stacks were picked up
    update(dt, player, inv, onPick) {
      const P = player.pos;
      const center = new THREE.Vector3(P.x, P.y + 0.9, P.z);
      for (let i = list.length - 1; i >= 0; i--) {
        const d = list[i];
        d.age += dt;
        d.pickDelay -= dt;
        d.spin += dt * 2.2;
        const toP = center.clone().sub(d.pos);
        const dist = toP.length();
        if (d.pickDelay <= 0 && dist < DROP_MAGNET * (api.magnetMul || 1) && !d.full) { // 🧲 v27 Scavenger pulls from further
          // magnet: fly to the player
          d.vel.copy(toP.normalize().multiplyScalar(Math.max(4, 11 - dist * 3)));
          d.pos.addScaledVector(d.vel, dt);
          if (dist < 0.6) {
            const left = inv.add(d.id, d.n, d.extra);
            if (left < d.n) { audio.play('pickup'); onPick && onPick(d.id, d.n - left); }
            if (left <= 0) { api.remove(d); continue; }
            d.n = left; d.full = 2; // bag full: stop pulling for a bit
          }
        } else {
          if (d.full) { d.full -= dt; if (d.full <= 0) d.full = 0; }
          d.vel.y -= 20 * dt;
          d.vel.x *= 0.96; d.vel.z *= 0.96;
          const r = world.moveBox(d.pos, d.vel, dt, 0.12, 0.25, 0);
          if (r.onGround) { d.vel.x *= 0.6; d.vel.z *= 0.6; }
        }
        if (d.pos.y < PLAYER.voidY || d.age > DROP_LIFETIME) { api.remove(d); continue; }
        d.mesh.position.set(d.pos.x, d.pos.y + 0.18 + Math.sin(d.age * 3) * 0.05, d.pos.z);
        d.mesh.rotation.y = d.spin;
        if (d.age > DROP_LIFETIME - 10) d.mesh.visible = Math.floor(d.age * 6) % 2 === 0; // blink before fading
      }
    },
    serialize() { return list.map((d) => ({ id: d.id, n: d.n, p: [d.pos.x, d.pos.y, d.pos.z], e: d.extra })); },
    load(arr) { for (const s of arr || []) { const d = api.spawn(s.id, s.n, new THREE.Vector3(...s.p), new THREE.Vector3(), s.e); if (d) d.pickDelay = 0; } },
  };
  return api;
}
