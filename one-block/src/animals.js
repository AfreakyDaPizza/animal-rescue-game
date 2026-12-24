// 🐄 Friendly animals. They wander in the day. Bullets go through them and monsters ignore them.
// Press E next to one: Mossy Moo gives Moo Milk, Pebble Hen gives an egg, Truffle Pig digs up a truffle, Fluffback loves pats.
import * as THREE from 'three';
import { BLOCK_BY_NUM } from './data/blocks.js';
import { buildAnimal } from './monsterModels.js';
import { audio } from './audio.js';
import { buildVillager } from './villager.js';
import { V14_ANIMAL_BUILDERS } from './v14Models.js';
import { buildAxolotl } from './axolotl.js';

export const ANIMALS = {
  cow: { name: 'Mossy Moo', gives: 'milk', cd: 60, sound: 'moo' },
  sheep: { name: 'Fluffback', gives: null, cd: 5, sound: 'baa' },
  hen: { name: 'Pebble Hen', gives: 'egg', cd: 40, sound: 'cluck' },
  pig: { name: 'Truffle Pig', gives: 'truffle', cd: 70, sound: 'oink' },
  villager: { name: 'Villager', gives: null, trade: true, cd: 0, sound: 'hmm' },
  // 🧊 v14 polar animals (snowy places)
  frostbear: { name: 'Frostpaw Bear', gives: null, cd: 5, sound: 'bearHum', speed: 0.7 },
  snowfox: { name: 'Frostfox', gives: null, cd: 5, sound: 'yip', speed: 1.4 },
  waddler: { name: 'Waddlebird', gives: null, cd: 5, sound: 'honk', speed: 0.6 },
  // 🌿 v19 Lush Caves: swims in pools, follows you if you hold Lumiberries (can't be hurt, like every animal)
  axolotl: { name: 'Axolotl', gives: null, cd: 3, sound: 'squeak', swim: true },
};

// 💞 breeding (v13): what each animal eats, how long until it can breed again, how long a baby takes to grow
export const BREED_FOOD = { cow: 'wheat', sheep: 'wheat', hen: 'wheatSeeds', pig: 'carrot' };
const BREED_COOLDOWN = 300, BABY_GROW_SECONDS = 300;
export function createAnimals(scene, world, fx) {
  const list = [];
  const isWater = (x, y, z) => !!BLOCK_BY_NUM[world.get(Math.floor(x), Math.floor(y), Math.floor(z))]?.water;
  // 🦎 axolotls: drift around inside their pool; on land they waddle back to water; a held Lumiberry makes them follow you
  function swimUpdate(a, dt, playerPos) {
    const wet = isWater(a.pos.x, a.pos.y + 0.15, a.pos.z);
    const lure = api.lure && a.pos.distanceTo(playerPos) < 12;
    if (lure) a.goal = playerPos.clone().setY(playerPos.y + 0.3);
    else if (!a.goal || a.pos.distanceTo(a.goal) < 0.4 || Math.random() < dt * 0.15) {
      a.goal = null;
      for (let i = 0; i < 8; i++) { const g = a.pos.clone().add(new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 2 - 1, Math.random() * 6 - 3)); if (isWater(g.x, g.y, g.z)) { a.goal = g; break; } }
    }
    let speed = 0;
    if (a.goal && !(lure && a.pos.distanceTo(playerPos) < 1.6)) {
      const d = a.goal.clone().sub(a.pos), len = d.length();
      if (len > 0.05) { speed = wet ? (lure ? 2.2 : 1.1) : 0.9; a.yaw = Math.atan2(d.x, d.z); if (wet) a.vel.y += (Math.max(-1, Math.min(1, d.y)) * 2 - a.vel.y) * Math.min(1, dt * 3); }
    }
    a.vel.x = Math.sin(a.yaw) * speed; a.vel.z = Math.cos(a.yaw) * speed;
    if (wet) { a.vel.y *= 1 - Math.min(1, dt * 2); a.hopT = Math.max(0, (a.hopT || 0) - dt); if (!a.hopT && !isWater(a.pos.x, a.pos.y + 0.6, a.pos.z)) a.vel.y = Math.min(a.vel.y, 0.2); } else a.vel.y -= 24 * dt;
    const r = world.moveBox(a.pos, a.vel, dt, 0.22, 0.3, 0.55);
    if ((r.hitX || r.hitZ) && !lure) a.goal = null;
    else if ((r.hitX || r.hitZ) && (wet || r.onGround)) { a.vel.y = 6.5; a.hopT = 0.4; } // following you: hop out of the pool / up a step
    a.soundT -= dt;
    if (a.soundT <= 0) { a.soundT = 10 + Math.random() * 16; if (a.pos.distanceTo(playerPos) < 10) audio.play('squeak', { pos: a.pos, vol: 0.35 }); }
    a.model.group.position.copy(a.pos);
    a.model.group.rotation.y = a.yaw;
    a.model.update(dt, { speed, time: a.t, swim: wet });
  }
  const api = {
    list,
    spawn(id, pos, saved = {}) {
      const model = id === 'axolotl' ? buildAxolotl(saved.color) : id === 'villager' ? buildVillager(saved.prof) : V14_ANIMAL_BUILDERS[id] ? V14_ANIMAL_BUILDERS[id]() : buildAnimal(id);
      scene.add(model.group);
      const a = { id, model, pos: pos.clone(), vel: new THREE.Vector3(), yaw: Math.random() * 6, t: Math.random() * 9, goal: null, color: model.color, vid: saved.vid, bed: saved.bed, prof: saved.prof, pen: saved.pen, village: !!(saved.prof || saved.pen || saved.village), hp: saved.hp ?? 20, cd: saved.cd || 0, soundT: 5 + Math.random() * 10, baby: !!saved.baby, grow: saved.grow || 0, breedCd: saved.breedCd || 0 };
      if (a.baby) model.group.scale.setScalar(0.5);
      list.push(a);
      return a;
    },
    clear() { for (const a of list) scene.remove(a.model.group); list.length = 0; },
    nearest(p, r) {
      let best = null, bd = r;
      for (const a of list) { const d = a.pos.distanceTo(p); if (d < bd) { bd = d; best = a; } }
      return best;
    },
    // 💞 feed two grown-ups of the same kind their food → a baby (grows up in ~5 min)
    feed(a, foodId, floaters) {
      if (a.id === 'villager' || BREED_FOOD[a.id] !== foodId) return false;
      if (a.baby) { a.grow = Math.max(0, (a.grow || 0) - 30); floaters.add(a.pos.clone().setY(a.pos.y + 1.2), '🍼 +', '#fff'); return true; }
      if (a.breedCd > 0) { floaters.add(a.pos.clone().setY(a.pos.y + 1.5), `⏳ ${Math.ceil(a.breedCd)}s`, '#ddd'); return false; }
      a.love = 30;
      fx.burst(a.pos.clone().setY(a.pos.y + 1.2), ['#ff5a8a', '#ff9ac0'], 10, 1.5, 0.1, 1, -1);
      floaters.add(a.pos.clone().setY(a.pos.y + 1.5), '❤️', '#ff7aa8');
      audio.play(ANIMALS[a.id].sound, { pos: a.pos });
      return true;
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
        if (world.cols && !world.hasColumn(Math.floor(a.pos.x) >> 4, Math.floor(a.pos.z) >> 4)) continue; // v20: wait while its ground isn't loaded
        a.t += dt;
        // 🌀 near The Unwound animals act strange: spin on the spot and hop
        if (weird) { a.yaw += dt * 6; if (Math.random() < dt * 0.8 && a.vel.y <= 0) a.vel.y = 6; }
        a.cd = Math.max(0, a.cd - dt);
        a.breedCd = Math.max(0, (a.breedCd || 0) - dt);
        if (a.love > 0) {
          a.love -= dt;
          if (Math.random() < dt * 3) fx.burst(a.pos.clone().setY(a.pos.y + 1.1), ['#ff5a8a'], 2, 0.6, 0.08, 0.8, -1);
          const mate = list.find((b) => b !== a && b.id === a.id && b.love > 0 && !b.baby && b.pos.distanceTo(a.pos) < 6);
          if (mate) {
            a.goal = mate.pos.clone(); a.waitT = 0;
            if (mate.pos.distanceTo(a.pos) < 1.4) {
              a.love = mate.love = 0; a.breedCd = mate.breedCd = BREED_COOLDOWN;
              const baby = api.spawn(a.id, a.pos.clone().lerp(mate.pos, 0.5).setY(a.pos.y + 0.2), { baby: true, grow: BABY_GROW_SECONDS });
              fx.burst(baby.pos.clone().setY(baby.pos.y + 0.8), ['#ff5a8a', '#ffffff', '#ff9ac0'], 18, 2, 0.12, 1, -1);
              audio.play('pop');
              api.births = (api.births || 0) + 1;
            }
          }
        }
        if (ANIMALS[a.id].swim) { swimUpdate(a, dt, playerPos); continue; }
        if (a.sleeping) { // 🛏️ v20: lying in bed (head on the pillow), a little breathing
          a.model.group.position.set(a.pos.x, a.pos.y + 0.55, a.pos.z); a.model.group.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); a.model.group.rotation.y = a.yaw;
          a.model.group.scale.setScalar(1 + Math.sin(a.t * 1.5) * 0.01); a.model.update(0, { speed: 0, time: a.t }); a.t += dt; continue;
        }
        if (a.model.group.rotation.x) { a.model.group.rotation.x = 0; a.model.group.scale.setScalar(a.baby ? 0.5 : 1); }
        if (a.baby) { a.grow -= dt; const k = 0.5 + 0.5 * Math.max(0, 1 - a.grow / BABY_GROW_SECONDS); a.model.group.scale.setScalar(k); if (a.grow <= 0) { a.baby = false; a.model.group.scale.setScalar(1); } }
        if (!a.goal || a.pos.distanceTo(a.goal) < 0.4 || Math.random() < dt * 0.1) {
          a.goal = Math.random() < 0.4 ? null : a.pen ? new THREE.Vector3(a.pen[0] + 0.5 + Math.random() * 6 - 3, a.pos.y, a.pen[1] + 0.5 + Math.random() * 6 - 3) : a.pos.clone().add(new THREE.Vector3(Math.random() * 6 - 3, 0, Math.random() * 6 - 3)); // v20: pen animals stay in their pen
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
          else { speed = a.id === 'villager' ? 0.9 : a.panic > 0 ? 3.2 : 1.1 * (ANIMALS[a.id].speed || 1); a.yaw = Math.atan2(dx, dz); }
        }
        a.vel.x = Math.sin(a.yaw) * speed;
        a.vel.z = Math.cos(a.yaw) * speed;
        a.vel.y -= 24 * dt;
        const r = world.moveBox(a.pos, a.vel, dt, 0.3, 0.9, 1.05);
        if (r.onGround && (r.hitX || r.hitZ)) a.goal = null;
        if (!world.cols && a.pos.y < playerPos.y - 30) a.pos.set(0.5, 2, 0.5); // fell off the island? pop back (v19: not in the Wild World — caves are deep)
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
    serialize() { return list.map((a) => ({ color: a.color, vid: a.vid, bed: a.bed, prof: a.prof, pen: a.pen, village: a.village || undefined, hp: a.hp < 20 ? a.hp : undefined, id: a.id, p: [a.pos.x, a.pos.y, a.pos.z], cd: a.cd, baby: a.baby || undefined, grow: a.baby ? a.grow : undefined, breedCd: a.breedCd || undefined })); },
  };
  return api;
}
