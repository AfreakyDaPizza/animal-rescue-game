// 🧑‍🌾 Hired Villagers (pay emeralds at a Villager). Workers: Miner, Lumberjack, Farmer, Builder.
// Guards: Melee, Shield, Bow — they fight MONSTERS ONLY. Press X for the command menu.
import * as THREE from 'three';
import { buildVillager } from './villager.js';
import { buildPixelItem } from './character.js';
import { B, BLOCK_BY_NUM, BLOCKS } from './data/blocks.js';
import { HIRE, GUNS } from './data/balance.js';
import { buildGunModel } from './gunModels.js';
import { gunStats } from './guns.js';
import { ITEMS } from './data/items.js';
import { audio } from './audio.js';

const COAT = { miner: 0x6b5a3a, lumberjack: 0x8a3a2a, farmer: 0x6b8a3a, builder: 0xc9a227, melee: 0x5a6b7d, shield: 0x3a4a6b, bow: 0x3a6b4a };
const TOOL = { miner: 'stonePick', lumberjack: 'stoneAxe', farmer: 'woodShovel', builder: 'driftPlanks', melee: 'ironBlade' };
const key = (x, y, z) => `${x},${y},${z}`;

export function createHelpers(scene, world, deps) {
  // deps: { monsters, fx, player, game, breakOneBlock(sinkFn), animals, floaters, hurtMonster(m, dmg) }
  const list = [];
  const tmp = new THREE.Vector3();

  function makeModel(role) {
    const v = buildVillager();
    // role look: coloured band on the hat + a tool / shield / bow in the hands
    v.lantern.visible = false;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.54), new THREE.MeshLambertMaterial({ color: COAT[role] }));
    band.position.y = 0.3;
    v.head.add(band);
    const hand = new THREE.Group();
    hand.position.set(0, -0.62, 0.08);
    v.armR.add(hand);
    v.hand = hand;
    if (TOOL[role]) { const t = buildPixelItem(TOOL[role], 0.5); t.rotation.set(0, -Math.PI / 2, -0.4); t.position.y = 0.15; hand.add(t); }
    if (role === 'shield') {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.5), new THREE.MeshStandardMaterial({ color: 0x5d6670, metalness: 0.6, roughness: 0.4 }));
      sh.position.set(-0.12, -0.45, 0.15);
      v.armL.add(sh);
      const t = buildPixelItem('stoneBlade', 0.45); t.rotation.set(0, -Math.PI / 2, -0.4); t.position.y = 0.12; hand.add(t);
    }
    if (role === 'bow') {
      const bow = v.bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 4, 12, Math.PI), new THREE.MeshLambertMaterial({ color: 0x6b4a2f }));
      bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
      bow.position.set(0, 0, 0.1);
      hand.add(bow);
    }
    return v;
  }
  const label = (h) => (h.gun && h.role === 'bow' ? `🔫 Gunner` : `${HIRE[h.role].icon} ${HIRE[h.role].name}`) + (HIRE[h.role].guard ? ' Lv' + h.level : '');

  function spawn(role, pos, saved = {}) {
    const model = makeModel(role);
    scene.add(model.group);
    const H = HIRE[role];
    const h = {
      role, model, pos: pos.clone(), vel: new THREE.Vector3(), yaw: 0, t: Math.random() * 5,
      order: saved.order || (H.guard ? 'follow' : 'work'), home: saved.home ? new THREE.Vector3(...saved.home) : pos.clone(),
      level: saved.level || 1, kills: saved.kills || 0, hp: saved.hp ?? H.hp, cd: 1, workT: 2, down: saved.down || 0, onGround: false, swing: 0,
      gun: saved.gun || null, ammo: saved.ammo || null, reload: 0,
    };
    list.push(h);
    if (h.gun) api.showGun(h);
    return h;
  }
  function remove(h) { scene.remove(h.model.group); list.splice(list.indexOf(h), 1); }

  // nearest Loot Crate to a spot (workers use it as their storage chest)
  function chestNear(p, r = 10) {
    const run = deps.game.run;
    let best = null, bd = r;
    for (const k of Object.keys(run.chests)) {
      const [x, y, z] = k.split(',').map(Number);
      if (world.get(x, y, z) !== B('lootCrate')) continue;
      const d = Math.hypot(x + 0.5 - p.x, y - p.y, z + 0.5 - p.z);
      if (d < bd) { bd = d; best = run.chests[k]; }
    }
    return best;
  }
  function putInChest(chest, id, n, extra) {
    if (!chest) return false;
    for (const s of chest) if (s && s.id === id && !extra && s.n + n <= 64) { s.n += n; return true; }
    const i = chest.findIndex((s) => !s);
    if (i < 0) return false;
    chest[i] = { id, n, ...(extra || {}) };
    return true;
  }

  // walk toward a point; never step off into the void
  function walk(h, target, speed, dt) {
    tmp.set(target.x - h.pos.x, 0, target.z - h.pos.z);
    const d = tmp.length();
    if (d > 0.15) {
      tmp.divideScalar(d);
      h.yaw = Math.atan2(tmp.x, tmp.z);
      const ax = h.pos.x + tmp.x * 0.55, az = h.pos.z + tmp.z * 0.55;
      const g = world.groundBelow(ax, h.pos.y + 1.2, az);
      if (g === null || g < h.pos.y - 3) { h.vel.x = h.vel.z = 0; } else { h.vel.x = tmp.x * speed; h.vel.z = tmp.z * speed; }
    } else { h.vel.x *= 0.5; h.vel.z *= 0.5; }
    h.vel.y -= 24 * dt;
    const r = world.moveBox(h.pos, h.vel, dt, 0.3, 1.8, 1.05);
    if (r.onGround && (r.hitX || r.hitZ)) h.vel.y = 7;
    h.onGround = r.onGround;
    return d;
  }

  const api = {
    list,
    spawn, remove,
    hire(role, villager) {
      const h = spawn(role, villager.pos);
      deps.animals.remove(villager);
      audio.play('levelUp');
      return h;
    },
    clear() { for (const h of [...list]) remove(h); },
    serialize() { return list.map((h) => ({ role: h.role, p: [h.pos.x, h.pos.y, h.pos.z], order: h.order, home: [h.home.x, h.home.y, h.home.z], level: h.level, kills: h.kills, hp: h.hp, down: h.down, gun: h.gun, ammo: h.ammo })); },
    // 🔫 give a guard a gun (its real stats); the Bow guard becomes a Gunner
    showGun(h) {
      const m = h.model;
      if (m.gunObj) { m.gunObj.removeFromParent(); m.gunObj = null; }
      if (m.bow) m.bow.visible = !h.gun;
      m.hand.children.forEach((c) => { if (c !== m.gunObj) c.visible = !h.gun; });
      if (!h.gun) return;
      const g = buildGunModel(ITEMS[h.gun.id].gun).group;
      g.scale.setScalar(1.5);
      g.rotation.set(-Math.PI / 2, Math.PI, 0);
      g.position.set(0, -0.05, -0.05);
      m.hand.add(g);
      m.gunObj = g;
    },
    load(arr) { for (const s of arr || []) spawn(s.role, new THREE.Vector3(...s.p), s); },
    label,
    update(dt) {
      const P = deps.player.pos;
      const run = deps.game.run;
      for (const h of list) {
        const H = HIRE[h.role];
        h.t += dt;
        // knocked out: comes back at the One Block after 60 s
        if (h.down > 0) {
          h.down -= dt;
          h.model.group.visible = false;
          if (h.down <= 0) { h.model.group.visible = true; h.hp = H.hp * (1 + 0.2 * (h.level - 1)); h.pos.copy(deps.respawnAt(h.pos)); deps.floaters.add(h.pos.clone().setY(h.pos.y + 2), `${label(h)} is back!`, '#9effc0'); }
          continue;
        }
        let target = h.order === 'follow' ? P : h.home, speed = 3.2, near = h.order === 'follow' ? 2.5 : 0.6;
        h.workT -= dt;
        // ---------- guards ----------
        if (H.guard) {
          let foe = null, fd = H.sight;
          for (const m of deps.monsters.list) { if (!m.alive) continue; const d = m.pos.distanceTo(h.pos); if (d < fd) { fd = d; foe = m; } }
          if (foe) {
            const G = h.gun ? gunStats(ITEMS[h.gun.id].gun, h.gun.att) : null;
            const range = G ? Math.min(G.range, 32) : H.range;
            target = foe.pos; near = range * 0.7; speed = 4.2;
            h.cd -= dt;
            h.reload = Math.max(0, h.reload - dt);
            if (G && fd < range && h.cd <= 0 && h.reload <= 0) {
              // 🔫 shooting with a real gun: monsters ONLY, never through you
              h.yaw = Math.atan2(foe.pos.x - h.pos.x, foe.pos.z - h.pos.z);
              const from = h.pos.clone().setY(h.pos.y + 1.4), to = foe.pos.clone().setY(foe.pos.y + Math.min(1.4, (foe.model.height || 2) * foe.scale * 0.5));
              const clear = world.clearLine(from, to) && !playerInLine(from, to);
              if (!clear) { h.cd = 0.25; }
              else if (h.gun.loaded > 0) {
                h.gun.loaded--;
                h.cd = Math.max(0.12, 60 / G.rpm) * (G.modes.includes('auto') ? 1 : 1.6);
                h.swing = 0.12;
                deps.fx.tracer(from, to);
                deps.fx.sparks(to);
                audio.play(G.suppressed ? 'shootSup' : 'shoot', { gun: ITEMS[h.gun.id].gun });
                const wasAlive = foe.alive;
                for (let i = 0; i < G.pellets; i++) if (Math.random() < 0.8) deps.hurtMonster(foe, G.dmg * (1 + 0.1 * (h.level - 1)));
                if (wasAlive && !foe.alive) levelUp(h);
              } else {
                // reload from its own ammo slot, or a nearby Ammo Box
                const got = takeAmmo(h, G.ammo, G.mag);
                if (got > 0) { h.gun.loaded += got; h.reload = G.reload; audio.play('magIn'); }
                else { h.cd = 2; if (!h.warned) { h.warned = true; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.2), `${label(h)}: out of ${ITEMS[G.ammo].name}!`, '#ffb36b'); } }
              }
            }
            if (!G && fd < H.range && h.cd <= 0) {
              h.cd = H.every;
              h.swing = 0.3;
              const dmg = H.dmg * (1 + 0.15 * (h.level - 1));
              if (h.role === 'bow') { deps.fx.tracer(h.pos.clone().setY(h.pos.y + 1.4), foe.pos.clone().setY(foe.pos.y + 1)); audio.play('swing'); }
              else audio.play('hit', { pos: foe.pos });
              const wasAlive = foe.alive;
              deps.hurtMonster(foe, dmg);
              if (wasAlive && !foe.alive) levelUp(h);
            }
            // monsters hurt guards that stand next to them (the Shield guard blocks half)
            if (fd < 1.8) { h.hurtT = (h.hurtT || 0) - dt; if (h.hurtT <= 0) { h.hurtT = 1.3; h.hp -= foe.dmg * 0.6 * (h.role === 'shield' ? 0.5 : 1); if (h.hp <= 0) { h.down = 60; deps.fx.crumble(h.pos, 1.8, '#9effc0'); deps.floaters.add(h.pos.clone().setY(h.pos.y + 2), `${H.name} was beaten! Back in 60 s`, '#ff9a9a'); } } }
          }
        } else if (h.order === 'work') {
          // ---------- workers ----------
          const chest = chestNear(h.home);
          if (h.role === 'miner') {
            target = new THREE.Vector3(1.5, h.pos.y, 0.5); near = 1.2;
            if (h.workT <= 0 && h.pos.distanceTo(new THREE.Vector3(0.5, h.pos.y, 0.5)) < 2.4) {
              h.workT = H.every; h.swing = 0.3;
              deps.breakOneBlock((id, n, extra) => putInChest(chest, id, n, extra)); // drops go into the nearest chest (or on the block)
            }
          } else if (h.role === 'lumberjack') {
            h.tree = h.tree && world.get(...h.tree) ? h.tree : findNear(h.home, 14, (n) => n === B('driftLog') || n === B('pineLog'));
            if (h.tree) {
              target = new THREE.Vector3(h.tree[0] + 1.5, h.pos.y, h.tree[2] + 0.5); near = 1.0;
              if (h.workT <= 0 && Math.hypot(h.tree[0] + 0.5 - h.pos.x, h.tree[2] + 0.5 - h.pos.z) < 2.2) {
                h.workT = H.every; h.swing = 0.3;
                // chop the lowest log of this trunk; replant when the trunk is gone
                let [x, y, z] = h.tree;
                while (isLog(world.get(x, y - 1, z))) y--;
                const n = world.get(x, y, z);
                world.set(x, y, z, 0);
                deps.fx.blockBreak(x, y, z, ['#8a735c', '#c9ab83']);
                audio.play('break', { mat: 'wood', pos: { x, y, z } });
                if (!putInChest(chest, BLOCK_BY_NUM[n].id, 1)) deps.dropItem(BLOCK_BY_NUM[n].id, 1, x, y, z);
                if (!isLog(world.get(x, y + 1, z))) {
                  // clear the leaves around, then replant a sapling
                  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = 0; c <= 6; c++) if (world.get(x + a, y + c, z + b) === B('gloomleaf')) world.set(x + a, y + c, z + b, 0);
                  const below = world.get(x, y - 1, z);
                  if (below === B('mossyTurf') || below === B('loam')) { world.set(x, y, z, B('sapling')); deps.plantSapling(x, y, z); }
                  if (Math.random() < 0.5) putInChest(chest, 'duskberry', 1);
                  h.tree = null;
                } else h.tree = [x, y + 1, z];
              }
            }
          } else if (h.role === 'farmer') {
            // 🌾 harvests ready crops (and replants), plants seeds from the chest on empty farmland, then tends the animals
            const crop = deps.game.farm?.ready(h.home);
            const empty = !crop && chest && deps.game.farm?.emptyFarmland(h.home);
            const seedI = empty ? chest.findIndex((s) => s && ITEMS[s.id]?.plant) : -1;
            const a = deps.animals.list.filter((x) => x.id !== 'villager' && !x.cd).sort((p, q) => p.pos.distanceTo(h.pos) - q.pos.distanceTo(h.pos))[0];
            if (crop) {
              target = new THREE.Vector3(crop[0] + 0.5, h.pos.y, crop[2] + 1.5); near = 1;
              if (h.workT <= 0 && Math.hypot(crop[0] + 0.5 - h.pos.x, crop[2] + 0.5 - h.pos.z) < 2.3) { h.workT = 1.2; h.swing = 0.3; deps.game.farm.harvest(crop, (id, n) => putInChest(chest, id, n)); }
            } else if (seedI >= 0) {
              target = new THREE.Vector3(empty[0] + 0.5, h.pos.y, empty[2] + 1.5); near = 1;
              if (h.workT <= 0 && Math.hypot(empty[0] + 0.5 - h.pos.x, empty[2] + 0.5 - h.pos.z) < 2.3) { h.workT = 1.2; h.swing = 0.3; deps.game.farm.plant(empty, ITEMS[chest[seedI].id].plant); chest[seedI].n--; if (chest[seedI].n <= 0) chest[seedI] = null; }
            } else if (a) {
              target = a.pos; near = 1.6;
              if (h.workT <= 0 && a.pos.distanceTo(h.pos) < 2.2) {
                h.workT = H.every; h.swing = 0.3;
                const got = deps.animals.collect(a);
                if (got && !putInChest(chest, got, 1)) deps.dropItem(got, 1, Math.floor(h.pos.x), Math.floor(h.pos.y), Math.floor(h.pos.z));
              }
            }
          } else if (h.role === 'builder') {
            // extends the island with blocks taken from its chest
            if (chest && h.workT <= 0) {
              h.workT = H.every;
              const i = chest.findIndex((s) => s && BLOCKS[s.id] && !BLOCKS[s.id].use && !BLOCKS[s.id].torch && !BLOCKS[s.id].cross);
              const spot = i >= 0 ? edgeSpot(h.home) : null;
              if (spot) {
                world.set(spot[0], spot[1], spot[2], B(chest[i].id));
                chest[i].n--; if (chest[i].n <= 0) chest[i] = null;
                h.swing = 0.3;
                audio.play('place', { mat: 'stone', pos: { x: spot[0], y: spot[1], z: spot[2] } });
                h.buildAt = new THREE.Vector3(spot[0] + 0.5, spot[1] + 1, spot[2] + 0.5);
              }
            }
            if (h.buildAt) { target = h.buildAt; near = 2; }
          }
        }
        const d = walk(h, target, Math.hypot(target.x - h.pos.x, target.z - h.pos.z) > near ? speed : 0, dt);
        if (h.pos.y < -30) h.pos.set(0.5, deps.topOfOneBlock(), 1.5);
        h.swing = Math.max(0, h.swing - dt);
        const g = h.model.group;
        g.position.copy(h.pos);
        g.rotation.y = h.yaw;
        h.model.update(dt, { speed: Math.hypot(h.vel.x, h.vel.z), time: h.t });
        h.model.armR.rotation.x -= Math.sin((h.swing / 0.3) * Math.PI) * 1.3;
        void d;
      }
    },
  };
  function levelUp(h) {
    const H = HIRE[h.role];
    h.kills++;
    const lv = 1 + Math.floor(h.kills / 5);
    if (lv > h.level) { h.level = lv; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.2), `⬆ ${H.name} Lv${lv}!`, '#ffd54a'); audio.play('levelUp'); }
  }
  // is the player standing in the line of fire? then don't shoot
  function playerInLine(a, b) {
    const P = deps.player.pos.clone().setY(deps.player.pos.y + 0.9);
    const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, P.clone().sub(a).dot(ab) / ab.lengthSq()));
    return a.clone().addScaledVector(ab, t).distanceTo(P) < 1.1;
  }
  function takeAmmo(h, ammoId, need) {
    let got = 0;
    if (h.ammo && h.ammo.id === ammoId) { const k = Math.min(need, h.ammo.n); h.ammo.n -= k; got += k; if (h.ammo.n <= 0) h.ammo = null; }
    if (got < need) got += deps.takeBoxAmmo(h.pos, ammoId, need - got);
    if (got > 0) h.warned = false;
    return got;
  }
  const isLog = (n) => n === B('driftLog') || n === B('pineLog');
  function findNear(p, r, test) {
    let best = null, bd = r;
    for (let x = Math.floor(p.x - r); x <= p.x + r; x++) for (let z = Math.floor(p.z - r); z <= p.z + r; z++) for (let y = Math.floor(p.y) - 3; y <= p.y + 8; y++) {
      if (test(world.get(x, y, z))) { const d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; best = [x, y, z]; } }
    }
    return best;
  }
  // an empty spot next to the island edge, at the island's top level, close to home
  function edgeSpot(home) {
    const y = Math.floor(home.y) - 1;
    let best = null, bd = 99;
    for (let x = Math.floor(home.x) - 10; x <= home.x + 10; x++) for (let z = Math.floor(home.z) - 10; z <= home.z + 10; z++) {
      if (world.get(x, y, z) || world.get(x, y + 1, z)) continue;
      if (!(world.solid(x + 1, y, z) || world.solid(x - 1, y, z) || world.solid(x, y, z + 1) || world.solid(x, y, z - 1))) continue;
      const d = Math.hypot(x + 0.5 - home.x, z + 0.5 - home.z) + Math.random() * 0.5;
      if (d < bd) { bd = d; best = [x, y, z]; }
    }
    return best;
  }
  return api;
}
