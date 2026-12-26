// 🤖 v18 Gunsteel Golem: a big metal guardian that lives in villages. It walks around the village, and when a monster
// comes near it stomps over and smashes it. It never hurts the player (nothing can hurt it either — bullets pass through, like animals).
// createGolems(scene, world, monsters, fx, audio) → { update(dt, villages, onKill), clear(), list }
import * as THREE from 'three';
import { mat, glowM, bx, pv, halo, bake, track, fill, dots } from './horrorModels.js';

function buildGolem() {
  const g = new THREE.Group();
  const steel = mat('h18steel', 32, (c, s, r) => { fill(c, s, ['#7a828c', '#727a84', '#848c96', '#6a7078'], r, 2); for (let y = 3; y < s; y += 8) for (let x = 3; x < s; x += 8) { c.fillStyle = '#a8b0ba'; c.fillRect(x, y, 2, 2); c.fillStyle = '#4a5058'; c.fillRect(x + 1, y + 1, 1, 1); } dots(c, s, ['#8a5a3a'], 6, r, 2, 1); }, { glowAmt: 0.22 });
  const dark = mat('h18steelD', 16, (c, s, r) => { fill(c, s, ['#3a4048', '#343a42', '#40464e'], r); c.fillStyle = '#5a6068'; c.fillRect(0, 0, s, 1); });
  const visor = glowM('h18visor', '#7ad8ff');
  const root = pv(g, 0, 0, 0);
  const hips = pv(root, 0, 1.3, 0);
  const legs = [-1, 1].map((sd) => { const a = pv(hips, sd * 0.34, 0, 0); bx(a, 0.46, 0.7, 0.5, steel, 0, -0.32, 0); const b = pv(a, 0, -0.62, 0); bx(b, 0.5, 0.62, 0.56, steel, 0, -0.3, 0.02); bx(b, 0.58, 0.14, 0.7, dark, 0, -0.62, 0.08); return [a, b]; });
  const torso = pv(hips, 0, 0, 0);
  bx(torso, 1.1, 0.9, 0.7, steel, 0, 0.5, 0); bx(torso, 1.5, 0.45, 0.85, steel, 0, 1.05, 0); bx(torso, 0.5, 0.4, 0.06, dark, 0, 0.55, 0.36);
  bx(torso, 0.22, 0.22, 0.04, glowM('h18core', '#7ad8ff'), 0, 0.6, 0.39); // a glowing core
  const arms = [-1, 1].map((sd) => { const a = pv(torso, sd * 0.88, 1.1, 0); bx(a, 0.42, 0.8, 0.44, steel, 0, -0.38, 0); const b = pv(a, 0, -0.78, 0); bx(b, 0.38, 0.7, 0.4, steel, 0, -0.32, 0); bx(b, 0.52, 0.42, 0.52, dark, 0, -0.78, 0.02); return [a, b]; });
  const head = pv(torso, 0, 1.3, 0.05);
  bx(head, 0.6, 0.5, 0.55, steel, 0, 0.22, 0); bx(head, 0.46, 0.08, 0.04, visor, 0, 0.26, 0.29); halo(head, '#7ad8ff', 0.5, 0, 0.26, 0.31);
  bx(head, 0.1, 0.2, 0.1, dark, 0, 0.55, 0); // antenna stub
  bake(g);
  let ph = 0;
  return {
    group: g, head,
    update(dt, s) {
      ph += dt * (0.6 + s.speed * 1.1);
      const w = Math.sin(ph) * Math.min(1, s.speed / 2);
      legs.forEach(([a, b], i) => { a.rotation.x = (i ? -w : w) * 0.45; b.rotation.x = Math.max(0, i ? w : -w) * 0.3; });
      hips.position.y = 1.3 + Math.abs(Math.cos(ph)) * 0.05 * Math.min(1, s.speed / 2);
      arms.forEach(([a, b], i) => { a.rotation.x = (i ? w : -w) * 0.3 - (s.attack > 0 ? Math.sin(s.attack * Math.PI) * 2.2 : 0); b.rotation.x = -0.2; });
      track(head, s, dt, 0.8, 0.3, 4);
    },
  };
}

export function createGolems(scene, world, monsters, fx, audio) {
  const list = [];
  return {
    list,
    clear() { for (const g of list) scene.remove(g.model.group); list.length = 0; },
    // villages: structures of type 'village' near the player (each gets one golem while you're close)
    update(dt, villages, P, onKill) {
      for (const v of villages) if (v.golemSpots) { // 🏔️ v36: the giant village has a few golems, each on its own street
        v.golemSpots.forEach(([gx, gz], i) => {
          const vid = `${v.id}#${i}`;
          if (list.some((g) => g.village === vid)) return;
          const model = buildGolem(); scene.add(model.group);
          const y = world.groundBelow(gx, (v.h || 60) + 24, gz) ?? v.h + 1;
          list.push({ village: vid, home: new THREE.Vector3(gx, y, gz), pos: new THREE.Vector3(gx, y, gz), vel: new THREE.Vector3(), yaw: 0, model, t: 0, hitCd: 0, attackT: 0, goal: null });
        });
      }
      for (const v of villages) if (!v.golemSpots && !list.some((g) => g.village === v.id)) {
        const model = buildGolem(); scene.add(model.group);
        const y = world.groundBelow(v.x + 6.5, (v.h || 60) + 24, v.z + 0.5) ?? v.h + 1; // v20 fix: look down from above the village (it used to start at y 90 → spawned inside the hill)
        list.push({ village: v.id, home: new THREE.Vector3(v.x + 3.5, y, v.z + 0.5), pos: new THREE.Vector3(v.x + 3.5, y, v.z + 0.5), vel: new THREE.Vector3(), yaw: 0, model, t: 0, hitCd: 0, attackT: 0, goal: null });
      }
      for (const g of [...list]) {
        if (g.pos.distanceTo(P) > 110) { scene.remove(g.model.group); list.splice(list.indexOf(g), 1); continue; }
        g.t += dt; g.hitCd -= dt; g.attackT = Math.max(0, g.attackT - dt);
        // find a monster near the village (or near the golem)
        let foe = null, fd = 18;
        for (const m of monsters.list) if (m.alive && !m.buried) { const d = m.pos.distanceTo(g.pos); if (d < fd && m.pos.distanceTo(g.home) < 32) { fd = d; foe = m; } }
        let target = null, speed = 0;
        if (foe) { target = foe.pos; speed = 3.4; }
        else {
          if (!g.goal || g.pos.distanceTo(g.goal) < 1 || Math.random() < dt * 0.05) g.goal = g.home.clone().add(new THREE.Vector3((Math.random() - 0.5) * 20, 0, (Math.random() - 0.5) * 20));
          target = g.goal; speed = Math.random() < 0.02 ? 0 : 1.1;
        }
        const dx = target.x - g.pos.x, dz = target.z - g.pos.z, d = Math.hypot(dx, dz);
        if (d > 1.8) { g.yaw = Math.atan2(dx, dz); g.vel.x = (dx / d) * speed; g.vel.z = (dz / d) * speed; } else { g.vel.x *= 0.5; g.vel.z *= 0.5; }
        if (foe && fd < 2.6 && g.hitCd <= 0) { // SMASH
          g.hitCd = 1.1; g.attackT = 0.6;
          monsters.hurt(foe, 14, { onKill });
          const kb = new THREE.Vector3(foe.pos.x - g.pos.x, 0, foe.pos.z - g.pos.z).normalize().multiplyScalar(9); foe.vel.add(kb).setY(5);
          fx.burst(foe.pos.clone().setY(foe.pos.y + 1), ['#b8c0c8', '#7ad8ff'], 10, 3, 0.08, 0.5, 6);
          audio.play('smash', { pos: g.pos });
        }
        g.vel.y -= 24 * dt;
        world.moveBox(g.pos, g.vel, dt, 0.6, 2.6, 1.05);
        g.model.group.position.copy(g.pos); g.model.group.rotation.y = g.yaw;
        let lookYaw = foe ? Math.atan2(foe.pos.x - g.pos.x, foe.pos.z - g.pos.z) - g.yaw : 0; lookYaw = Math.atan2(Math.sin(lookYaw), Math.cos(lookYaw));
        g.model.head.rotation.set(0, 0, 0);
        g.model.update(dt, { speed: Math.hypot(g.vel.x, g.vel.z), attack: g.attackT > 0 ? 1 - g.attackT / 0.6 : 0, lookYaw, lookPitch: 0 });
      }
    },
  };
}
