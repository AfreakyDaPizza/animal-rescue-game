// 🛸 v21 Guard Drones (kid: "drones that follow you"). They hover around you and only ever help against MONSTERS.
//  · 🔫 Gun Drone: shoots the nearest monster it can see (a battery: 40 shots, recharges slowly while nothing is near)
//  · ➕ Medic Drone: heals you slowly (0.5 ❤ every 2 s) when you're hurt
//  · 🔭 Scout Drone: marks every monster within 32 blocks with a red marker you can see through walls
//  Right-click with a drone item to send it out (up to 3). Press E next to one to pick it back up.
//   createDrones({ scene, world, monsters, fx, audio }) → { list, deploy(kind), nearest(p, r), recall(d), update(dt, ctx), serialize(), load(arr), clear() }
import * as THREE from 'three';

export const DRONES = {
  gunDrone: { name: 'Gun Drone', color: 0xff5040, battery: 40 },
  medicDrone: { name: 'Medic Drone', color: 0x40ff80 },
  scoutDrone: { name: 'Scout Drone', color: 0x40b8ff },
};
export function createDrones({ scene, world, monsters, fx, audio }) {
  const list = [];
  const body = new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.7, roughness: 0.35 }), rotor = new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.4, roughness: 0.6 });
  const markTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#ff3030'; g.beginPath(); g.moveTo(16, 30); g.lineTo(4, 10); g.lineTo(28, 10); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); return new THREE.CanvasTexture(c); })();
  const markers = [];
  function model(kind) {
    const g = new THREE.Group();
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    add(new THREE.BoxGeometry(0.34, 0.12, 0.34), body, 0, 0, 0);
    add(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: DRONES[kind].color }), 0, -0.07, 0.12); // the glowing eye
    const rotors = [];
    for (const [x, z] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) {
      add(new THREE.BoxGeometry(0.22, 0.03, 0.03), body, x / 2, 0.02, z / 2).rotation.y = Math.atan2(z, x);
      const r = add(new THREE.BoxGeometry(0.26, 0.01, 0.04), rotor, x, 0.06, z); rotors.push(r);
    }
    if (kind === 'gunDrone') add(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), body, 0, -0.1, 0.12).rotation.x = Math.PI / 2;
    if (kind === 'medicDrone') { add(new THREE.BoxGeometry(0.16, 0.04, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0.08, 0); add(new THREE.BoxGeometry(0.05, 0.04, 0.16), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0.08, 0); }
    if (kind === 'scoutDrone') add(new THREE.CylinderGeometry(0.05, 0.07, 0.08, 10), new THREE.MeshStandardMaterial({ color: 0x0a1a2a, metalness: 0.9, roughness: 0.1 }), 0, -0.1, 0);
    g.userData.rotors = rotors;
    return g;
  }
  const api = {
    list,
    deploy(kind, at, saved = {}) {
      if (list.length >= 3) return null;
      const m = model(kind); scene.add(m);
      const d = { kind, mesh: m, pos: at.clone(), battery: saved.battery ?? DRONES[kind].battery ?? 0, cd: 0, slot: list.length, t: Math.random() * 6 };
      m.position.copy(d.pos);
      list.push(d);
      return d;
    },
    nearest(p, r = 3) { let b = null, bd = r; for (const d of list) { const q = d.pos.distanceTo(p); if (q < bd) { bd = q; b = d; } } return b; },
    recall(d) { scene.remove(d.mesh); list.splice(list.indexOf(d), 1); list.forEach((x, i) => (x.slot = i)); },
    update(dt, ctx) {
      const P = ctx.player.pos;
      for (const mk of markers) mk.visible = false;
      let mi = 0;
      for (const d of list) {
        d.t += dt; d.cd -= dt;
        // fly to a spot circling just above your shoulder
        const a = d.t * 0.6 + d.slot * (Math.PI * 2 / 3), want = new THREE.Vector3(P.x + Math.cos(a) * 1.7, P.y + 2.4 + Math.sin(d.t * 2 + d.slot) * 0.15, P.z + Math.sin(a) * 1.7);
        if (d.pos.distanceTo(want) > 30) d.pos.copy(want); // you teleported / fell far: catch up at once
        d.pos.lerp(want, Math.min(1, dt * 2.5));
        d.mesh.position.copy(d.pos);
        for (const r of d.mesh.userData.rotors) r.rotation.y += dt * 40;
        if (d.kind === 'gunDrone') {
          let best = null, bd = 16;
          for (const m of monsters.list) { if (!m.alive) continue; const q = m.pos.distanceTo(d.pos); if (q < bd && world.clearLine(d.pos, m.pos.clone().setY(m.pos.y + 1))) { bd = q; best = m; } }
          if (best) { d.mesh.lookAt(best.pos.x, best.pos.y + 1, best.pos.z); d.idle = 0; } else d.idle = (d.idle || 0) + dt;
          if (d.idle > 4 && d.battery < DRONES.gunDrone.battery) d.battery = Math.min(DRONES.gunDrone.battery, d.battery + dt * 2); // recharge while it's calm
          if (best && d.cd <= 0 && d.battery >= 1) {
            d.cd = 0.45; d.battery -= 1;
            const hitAt = best.pos.clone().setY(best.pos.y + 1);
            fx.tracer(d.pos.clone(), hitAt); fx.sparks(hitAt);
            audio.play('shoot', { gun: 'pistol', pos: d.pos, vol: 0.35 });
            ctx.hurtMonster(best, 4);
          }
        } else if (d.kind === 'medicDrone') {
          if (d.cd <= 0 && ctx.hp() < ctx.maxHp()) { d.cd = 2; ctx.heal(0.5); fx.burst(P.clone().setY(P.y + 1.2), ['#7dff9e', '#ffffff'], 5, 1, 0.06, 0.6, -1); }
        } else if (d.kind === 'scoutDrone') {
          for (const m of monsters.list) {
            if (!m.alive || m.pos.distanceTo(P) > 32) continue;
            let mk = markers[mi];
            if (!mk) { mk = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, depthTest: false, transparent: true })); mk.scale.set(0.5, 0.5, 1); mk.renderOrder = 999; scene.add(mk); markers.push(mk); }
            mk.visible = true; mk.position.set(m.pos.x, m.pos.y + (m.model?.height || 2) + 0.6, m.pos.z); mi++;
          }
        }
      }
    },
    serialize() { return list.map((d) => ({ kind: d.kind, battery: d.battery })); },
    load(arr, at) { api.clear(); for (const s of arr || []) api.deploy(s.kind, at, s); },
    clear() { for (const d of list) scene.remove(d.mesh); list.length = 0; for (const mk of markers) mk.visible = false; },
  };
  return api;
}
