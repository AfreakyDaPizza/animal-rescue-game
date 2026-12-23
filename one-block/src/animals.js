// 🐄 Friendly animals. They wander in the day. Bullets go through them and monsters ignore them.
// Press E next to one: Mossy Moo gives Moo Milk, Pebble Hen gives an egg, Truffle Pig digs up a truffle, Fluffback loves pats.
import * as THREE from 'three';
import { buildAnimal } from './monsterModels.js';
import { audio } from './audio.js';
import { buildVillager } from './villager.js';

export const ANIMALS = {
  cow: { name: 'Mossy Moo', gives: 'milk', cd: 60, sound: 'moo' },
  sheep: { name: 'Fluffback', gives: null, cd: 5, sound: 'baa' },
  hen: { name: 'Pebble Hen', gives: 'egg', cd: 40, sound: 'cluck' },
  pig: { name: 'Truffle Pig', gives: 'truffle', cd: 70, sound: 'oink' },
  villager: { name: 'Villager', gives: null, trade: true, cd: 0, sound: 'hmm' },
};

export function createAnimals(scene, world, fx) {
  const list = [];
  const api = {
    list,
    spawn(id, pos, saved = {}) {
      const model = id === 'villager' ? buildVillager() : buildAnimal(id);
      scene.add(model.group);
      const a = { id, model, pos: pos.clone(), vel: new THREE.Vector3(), yaw: Math.random() * 6, t: Math.random() * 9, goal: null, cd: saved.cd || 0, soundT: 5 + Math.random() * 10 };
      list.push(a);
      return a;
    },
    clear() { for (const a of list) scene.remove(a.model.group); list.length = 0; },
    nearest(p, r) {
      let best = null, bd = r;
      for (const a of list) { const d = a.pos.distanceTo(p); if (d < bd) { bd = d; best = a; } }
      return best;
    },
    interact(a, inv, floaters) {
      const def = ANIMALS[a.id];
      audio.play(def.sound, { pos: a.pos });
      if (def.trade) return 'trade';
      fx.burst(a.pos.clone().setY(a.pos.y + 1.2), ['#ff7aa8', '#ffb3cc'], 6, 1.2, 0.08, 0.8, -1);
      if (!def.gives) { floaters.add(a.pos.clone().setY(a.pos.y + 1.5), '💗', '#ff9ac0'); return 'pat'; }
      if (a.cd > 0) { floaters.add(a.pos.clone().setY(a.pos.y + 1.5), `⏳ ${Math.ceil(a.cd)}s`, '#ddd'); return 'wait'; }
      a.cd = def.cd;
      inv.add(def.gives, 1);
      return def.gives;
    },
    update(dt, playerPos, weird = false) {
      for (const a of list) {
        a.t += dt;
        // 🌀 near The Unwound animals act strange: spin on the spot and hop
        if (weird) { a.yaw += dt * 6; if (Math.random() < dt * 0.8 && a.vel.y <= 0) a.vel.y = 6; }
        a.cd = Math.max(0, a.cd - dt);
        if (!a.goal || a.pos.distanceTo(a.goal) < 0.4 || Math.random() < dt * 0.1) {
          a.goal = Math.random() < 0.4 ? null : a.pos.clone().add(new THREE.Vector3(Math.random() * 6 - 3, 0, Math.random() * 6 - 3));
          a.waitT = 1 + Math.random() * 3;
        }
        let speed = 0;
        if (a.panic > 0) { a.panic -= dt; if (!a.goal || Math.random() < dt * 2) a.goal = a.pos.clone().add(new THREE.Vector3(Math.random() * 8 - 4, 0, Math.random() * 8 - 4)); a.waitT = 0; if (Math.random() < dt * 0.8) audio.play(ANIMALS[a.id].sound, { pos: a.pos, vol: 0.8 }); }
        if (a.goal && (a.waitT -= dt) < 0) {
          const dx = a.goal.x - a.pos.x, dz = a.goal.z - a.pos.z;
          const d = Math.hypot(dx, dz);
          // don't walk off the island
          const ax = a.pos.x + (dx / d) * 0.7, az = a.pos.z + (dz / d) * 0.7;
          const g = world.groundBelow(ax, a.pos.y + 0.5, az);
          if (g === null || g < a.pos.y - 1.1) a.goal = null;
          else { speed = a.id === 'villager' ? 0.9 : a.panic > 0 ? 3.2 : 1.1; a.yaw = Math.atan2(dx, dz); }
        }
        a.vel.x = Math.sin(a.yaw) * speed;
        a.vel.z = Math.cos(a.yaw) * speed;
        a.vel.y -= 24 * dt;
        const r = world.moveBox(a.pos, a.vel, dt, 0.3, 0.9, 1.05);
        if (r.onGround && (r.hitX || r.hitZ)) a.goal = null;
        if (a.pos.y < playerPos.y - 30) a.pos.set(0.5, 2, 0.5); // fell? pop back
        a.soundT -= dt;
        if (a.soundT <= 0) { a.soundT = 8 + Math.random() * 14; if (a.pos.distanceTo(playerPos) < 18) audio.play(ANIMALS[a.id].sound, { pos: a.pos, vol: 0.5 }); }
        a.model.group.position.copy(a.pos);
        a.model.group.rotation.y = a.yaw;
        a.model.update(dt, { speed, time: a.t });
      }
    },
    remove(a) { scene.remove(a.model.group); list.splice(list.indexOf(a), 1); },
    // a hired Farmer collects without the pat / sounds
    collect(a) { const def = ANIMALS[a.id]; if (!def.gives || a.cd > 0) return null; a.cd = def.cd; return def.gives; },
    // 😱 animals panic for a few seconds (a sign that something is coming)
    panic(sec) { for (const a of list) if (a.id !== 'villager') { a.panic = sec; a.goal = null; } },
    serialize() { return list.map((a) => ({ id: a.id, p: [a.pos.x, a.pos.y, a.pos.z], cd: a.cd })); },
  };
  return api;
}
