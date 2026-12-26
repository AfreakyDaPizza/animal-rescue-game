// 🛡️ Defences: Laser Emitters, Sentry Turret, Tesla Coil, Hidden Mine, Keypad Door, Motion Light, Alarm Radar.
// They ONLY ever target monsters — never you, animals or Villagers.
import * as THREE from 'three';
import { BLOCK_BY_NUM, B } from './data/blocks.js';
import { DEFENCE } from './data/balance.js';
import { audio } from './audio.js';

const key = (x, y, z) => `${x},${y},${z}`;
const TYPES = new Set(['secCamera', 'laserEmitter', 'laserHot', 'sentry', 'tesla', 'mine', 'motionLight', 'radar', 'keypadDoor', 'keypadDoorOpen', 'infTurret']);

export function createDefences(scene, world, monsters, fx) {
  const items = new Map(); // key -> { id, x, y, z, mesh?, t }
  const beams = []; // { a, b, axis, from, to, y, c, hot, mesh, alarmT }
  let beamsDirty = true;
  const lights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xfff2c0, 0, 10, 1.5); scene.add(l); return l; });

  // shared meshes
  const mats = {
    dark: new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.7, roughness: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8a939e, metalness: 0.8, roughness: 0.35 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xc87a43, metalness: 0.8, roughness: 0.35 }),
    glowBlue: new THREE.MeshBasicMaterial({ color: 0x7fe6ff }),
    beam: new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.75, depthWrite: false }),
    beamHot: new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0.85, depthWrite: false }),
    zap: new THREE.LineBasicMaterial({ color: 0xaef4ff }),
    dish: new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }),
  };
  function sentryHead() {
    const g = new THREE.Group();
    const yaw = new THREE.Group();
    g.add(yaw);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.5), mats.dark);
    body.position.y = 0.15;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), mats.steel);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0.08, 0.17, 0.42);
    const barrel2 = barrel.clone(); barrel2.position.x = -0.08;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.02), mats.glowBlue);
    eye.position.set(0, 0.24, 0.26);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.22), new THREE.MeshStandardMaterial({ color: 0x4d5a3a }));
    box.position.set(0.3, 0.12, -0.05);
    yaw.add(body, barrel, barrel2, eye, box);
    g.userData.yaw = yaw;
    return g;
  }
  function teslaTop() {
    const g = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.9, 8), mats.copper);
    rod.position.y = 0.45;
    g.add(rod);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.04, 0.03, 6, 16), mats.copper); r.rotation.x = Math.PI / 2; r.position.y = 0.3 + i * 0.22; g.add(r); }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), mats.glowBlue);
    ball.position.y = 1.0;
    g.add(ball);
    return g;
  }
  function cameraTop() { // 📷 v21 CCTV: a wall plate + arm, a long housing with a sun shield, a glass lens, a red LED and a cable
    const g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xd8dce2, metalness: 0.3, roughness: 0.45 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.22), mats.steel); plate.position.y = 0.03;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 8), mats.steel); arm.position.y = 0.18;
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mats.dark); joint.position.y = 0.33;
    const yaw = new THREE.Group(); yaw.position.y = 0.33;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.46), white); body.position.set(0, 0.06, 0.08);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.02, 0.56), white); shield.position.set(0, 0.165, 0.12); // sun shield
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16), mats.dark); bezel.rotation.x = Math.PI / 2; bezel.position.set(0, 0.06, 0.32);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), new THREE.MeshStandardMaterial({ color: 0x0a1a2a, metalness: 0.9, roughness: 0.05 })); lens.rotation.x = Math.PI / 2; lens.position.set(0, 0.06, 0.34);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, metalness: 0.2, roughness: 0, transparent: true, opacity: 0.35 })); glass.position.set(0, 0.06, 0.352);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: 0xff2020 })); led.position.set(0.07, 0.12, 0.315);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.02, -0.15), new THREE.Vector3(0, -0.08, -0.2), new THREE.Vector3(0.04, -0.2, -0.12), new THREE.Vector3(0.05, -0.3, -0.02)]), 12, 0.012, 6), mats.dark);
    yaw.add(body, shield, bezel, lens, glass, led, cable);
    g.add(plate, arm, joint, yaw);
    g.userData.yaw = yaw; g.userData.led = led;
    return g;
  }
  function radarTop() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6), mats.steel);
    pole.position.y = 0.2;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 6, 0, Math.PI * 2, 0, Math.PI / 3), mats.dish);
    dish.rotation.x = -Math.PI / 2.6; dish.position.y = 0.45;
    const spin = new THREE.Group(); spin.add(dish);
    g.add(pole, spin);
    g.userData.spin = spin;
    return g;
  }

  function add(x, y, z, id) {
    const it = { id, x, y, z, t: Math.random(), cd: 0 };
    let mesh = null;
    if (id === 'sentry') mesh = sentryHead();
    if (id === 'infTurret') { mesh = sentryHead(); mesh.userData.yaw.children.forEach((c) => { if (c.material === mats.dark) c.material = mats.copper; }); mesh.userData.yaw.children[mesh.userData.yaw.children.length - 1].visible = false; }
    if (id === 'tesla') mesh = teslaTop();
    if (id === 'radar') mesh = radarTop();
    if (id === 'secCamera') mesh = cameraTop();
    if (mesh) { mesh.position.set(x + 0.5, y + 1, z + 0.5); scene.add(mesh); it.mesh = mesh; }
    items.set(key(x, y, z), it);
  }
  function remove(k) {
    const it = items.get(k);
    if (!it) return;
    if (it.mesh) scene.remove(it.mesh);
    items.delete(k);
  }
  // keep track of defence blocks as the world changes
  const prev = world.onChange;
  world.onChange = (x, y, z, num, old) => {
    prev && prev(x, y, z, num, old);
    const k = key(x, y, z);
    const nb = BLOCK_BY_NUM[num], ob = BLOCK_BY_NUM[old];
    if (ob && TYPES.has(ob.id)) remove(k);
    if (nb && TYPES.has(nb.id)) add(x, y, z, nb.id);
    beamsDirty = true; // any block change can cut or open a laser beam
  };

  function rebuildBeams() {
    beamsDirty = false;
    for (const b of beams) scene.remove(b.mesh);
    beams.length = 0;
    const lasers = [...items.values()].filter((i) => i.id === 'laserEmitter' || i.id === 'laserHot');
    const done = new Set();
    for (const a of lasers) {
      for (const [dx, dz, axis] of [[1, 0, 'x'], [0, 1, 'z']]) {
        for (let s = 1; s <= DEFENCE.laserRange; s++) {
          const x = a.x + dx * s, z = a.z + dz * s;
          const n = world.get(x, a.y, z);
          if (!n) continue;
          const nb = BLOCK_BY_NUM[n];
          if (nb.id === 'laserEmitter' || nb.id === 'laserHot') {
            const k = key(a.x, a.y, a.z) + '>' + key(x, a.y, z);
            if (!done.has(k) && s > 1) {
              done.add(k);
              const hot = a.id === 'laserHot' || nb.id === 'laserHot';
              const len = s - 1;
              const mesh = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? len + 0.2 : 0.04, 0.04, axis === 'z' ? len + 0.2 : 0.04), hot ? mats.beamHot : mats.beam);
              const cx = axis === 'x' ? a.x + 0.5 + s / 2 : a.x + 0.5, cz = axis === 'z' ? a.z + 0.5 + s / 2 : a.z + 0.5;
              mesh.position.set(cx, a.y + 0.5, cz);
              scene.add(mesh);
              beams.push({ axis, from: axis === 'x' ? a.x + 1 : a.z + 1, to: axis === 'x' ? x : z, c: axis === 'x' ? a.z + 0.5 : a.x + 0.5, y: a.y + 0.5, hot, mesh, alarmT: 0 });
            }
          }
          if (!nb.passable && !nb.torch) break; // any other block blocks the beam
        }
      }
    }
  }

  const zaps = [];
  function zap(from, to) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const p = from.clone().lerp(to, i / 8);
      if (i > 0 && i < 8) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5));
      pts.push(p);
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mats.zap);
    scene.add(line);
    zaps.push({ line, life: 0.15 });
  }

  function nearestMonster(p, r, needLOS) {
    let best = null, bd = r;
    for (const m of monsters.list) {
      if (!m.alive || m.hanging && false) continue;
      const c = m.pos.clone().setY(m.pos.y + Math.min(1.2, (m.model.height || 2) * m.scale * 0.5));
      const d = c.distanceTo(p);
      if (d < bd && (!needLOS || world.clearLine(p, c))) { bd = d; best = { m, c }; }
    }
    return best;
  }

  const TYPE_NUM = new Set([...TYPES].map((id) => B(id)));
  const api = {
    items,
    lightSpots: [],
    get beams() { return beams; },
    // 🛡️ v20 fix (kid: "the lasers always shut down when i rejoin"): Wild World chunks load straight from the save
    // without world.set, so their defence blocks were never registered → no beams, no turrets. Now every loaded column is scanned.
    scanColumn(cx, cz, data) {
      for (let i = 0; i < data.length; i++) {
        if (!TYPE_NUM.has(data[i])) continue;
        const x = cx * 16 + (i & 15), z = cz * 16 + ((i >> 4) & 15), y = i >> 8;
        if (!items.has(key(x, y, z))) add(x, y, z, BLOCK_BY_NUM[data[i]].id);
        beamsDirty = true;
      }
    },
    dropColumn(cx, cz) { for (const [k, it] of [...items]) if (it.x >> 4 === cx && it.z >> 4 === cz) remove(k); beamsDirty = true; },
    // One Block islands: make sure everything placed is known (after loading a save)
    rescan() { world.forEach((x, y, z, n) => { if (TYPE_NUM.has(n) && !items.has(key(x, y, z))) add(x, y, z, BLOCK_BY_NUM[n].id); }); beamsDirty = true; },
    // ctx: { night, run, hurtMonster(m, dmg), alarm(text), player }
    update(dt, ctx) {
      if (beamsDirty) rebuildBeams();
      const lightSpots = [];
      let litN = 0;
      let radarCount = 0, hasRadar = false;
      for (const it of items.values()) {
        it.cd -= dt;
        it.t += dt;
        const c = new THREE.Vector3(it.x + 0.5, it.y + 1.3, it.z + 0.5);
        if (it.id === 'sentry') {
          const tgt = nearestMonster(c, DEFENCE.sentryRange, true);
          const yaw = it.mesh.userData.yaw;
          if (tgt) {
            const want = Math.atan2(tgt.c.x - c.x, tgt.c.z - c.z);
            yaw.rotation.y += Math.atan2(Math.sin(want - yaw.rotation.y), Math.cos(want - yaw.rotation.y)) * Math.min(1, dt * 10);
            if (it.cd <= 0) {
              it.cd = DEFENCE.sentryEvery / (api.rateMul || 1); // 🔧 v27 Artificer: faster turrets
              const ammo = ctx.takeSentryAmmo(it);
              if (ammo) {
                ctx.hurtMonster(tgt.m, DEFENCE.sentryDmg);
                fx.tracer(c, tgt.c);
                fx.sparks(tgt.c);
                audio.play('shoot', { gun: 'smg', pos: c });
              } else if (!it.warned) { it.warned = true; ctx.alarm('🔫 A Sentry Turret is out of ammo! Put 9mm / 5.56 / 7.62 rounds in its ammo box (E).'); }
            }
          } else yaw.rotation.y += dt * 0.6; // scanning
        } else if (it.id === 'infTurret') {
          // ♾️ never needs ammo — but slower and weaker than the Sentry
          const tgt = nearestMonster(c, DEFENCE.infTurretRange, true);
          const yaw = it.mesh.userData.yaw;
          if (tgt) {
            const want = Math.atan2(tgt.c.x - c.x, tgt.c.z - c.z);
            yaw.rotation.y += Math.atan2(Math.sin(want - yaw.rotation.y), Math.cos(want - yaw.rotation.y)) * Math.min(1, dt * 8);
            if (it.cd <= 0) { it.cd = DEFENCE.infTurretEvery / (api.rateMul || 1); ctx.hurtMonster(tgt.m, DEFENCE.infTurretDmg); fx.tracer(c, tgt.c); fx.sparks(tgt.c); audio.play('zap', { pos: c }); api.infShots = (api.infShots || 0) + 1; }
          } else yaw.rotation.y += dt * 0.4;
        } else if (it.id === 'tesla') {
          it.mesh.children[it.mesh.children.length - 1].scale.setScalar(1 + Math.sin(it.t * 8) * 0.1);
          if (it.cd <= 0) {
            const tgt = nearestMonster(c.clone().setY(it.y + 2), DEFENCE.teslaRange, false);
            if (tgt) {
              it.cd = DEFENCE.teslaEvery / (api.rateMul || 1);
              zap(new THREE.Vector3(it.x + 0.5, it.y + 2, it.z + 0.5), tgt.c);
              ctx.hurtMonster(tgt.m, DEFENCE.teslaDmg);
              audio.play('zap', { pos: c });
            }
          }
        } else if (it.id === 'mine') {
          for (const m of monsters.list) {
            if (!m.alive || m.hanging || m.def.flies) continue;
            if (Math.floor(m.pos.x) === it.x && Math.floor(m.pos.z) === it.z && Math.abs(m.pos.y - (it.y + 1)) < 0.3) {
              const p = new THREE.Vector3(it.x + 0.5, it.y + 1, it.z + 0.5);
              for (const o of monsters.list) if (o.alive && o.pos.distanceTo(p) < DEFENCE.mineRadius) ctx.hurtMonster(o, DEFENCE.mineDmg * (api.blastMul || 1)); // 🧨 v27 Demolitions
              fx.burst(p, ['#ffb347', '#ff5f1f', '#333333', '#777777'], 30, 6, 0.14, 0.7, 8, { spread: 1 });
              fx.flash(p, 8);
              audio.play('pound', { pos: p });
              world.set(it.x, it.y, it.z, B('loam')); // the mine is used up
              break;
            }
          }
        } else if (it.id === 'motionLight') {
          const near = ctx.night > 0.4 && (ctx.player.pos.distanceTo(c) < DEFENCE.motionRange || nearestMonster(c, DEFENCE.motionRange, false));
          it.on = near ? 3 : Math.max(0, (it.on || 0) - dt);
          if (it.on > 0) { lightSpots.push(c); if (litN < lights.length) { lights[litN].position.copy(c); lights[litN].intensity = 2.5; litN++; } }
        } else if (it.id === 'secCamera') {
          const cam = ctx.run.cams?.[key(it.x, it.y, it.z)];
          it.mesh.userData.yaw.rotation.y = (cam?.yaw ?? 0) + (cam?.manual ? 0 : Math.sin(it.t * 0.4) * 0.35); // slow pan (unless you're steering it)
          it.mesh.userData.yaw.rotation.x = -(cam?.pitch || 0) * 0.8;
          it.camYaw = it.mesh.userData.yaw.rotation.y;
          it.mesh.userData.led.visible = Math.floor(it.t * 1.5) % 2 === 0;
        } else if (it.id === 'radar') {
          hasRadar = true;
          it.mesh.userData.spin.rotation.y += dt * 2.5;
          for (const m of monsters.list) if (m.alive && m.pos.distanceTo(c) < DEFENCE.radarRange) radarCount++;
        } else if (it.id === 'keypadDoorOpen') {
          const door = ctx.run.doors?.[key(it.x, it.y, it.z)];
          const P = ctx.player.pos;
          const inside = Math.abs(P.x - (it.x + 0.5)) < 0.8 && Math.abs(P.z - (it.z + 0.5)) < 0.8 && P.y < it.y + 1 && P.y + 1.8 > it.y;
          const insideTop = Math.abs(P.x - (it.x + 0.5)) < 0.8 && Math.abs(P.z - (it.z + 0.5)) < 0.8 && P.y < it.y + 2 && P.y + 1.8 > it.y + 1;
          if ((!door || ctx.run.clock > door.openUntil) && !inside && !insideTop) { world.set(it.x, it.y, it.z, B('keypadDoor')); if (world.get(it.x, it.y + 1, it.z) === B('keypadDoorUpOpen')) world.set(it.x, it.y + 1, it.z, B('keypadDoorUp')); }
        }
      }
      for (let i = litN; i < lights.length; i++) lights[i].intensity = 0;
      api.lightSpots = lightSpots;
      // laser beams
      for (const b of beams) {
        b.alarmT -= dt;
        for (const m of monsters.list) {
          if (!m.alive) continue;
          const along = b.axis === 'x' ? m.pos.x : m.pos.z, across = b.axis === 'x' ? m.pos.z : m.pos.x;
          const r = Math.max(0.35, (m.model.radius || 0.5) * m.scale);
          const h = (m.model.height || 2) * m.scale;
          if (along > b.from - r && along < b.to + r && Math.abs(across - b.c) < r && b.y > m.pos.y - 0.1 && b.y < m.pos.y + h) {
            if (b.hot) { ctx.hurtMonster(m, DEFENCE.laserDps * dt); if (Math.random() < dt * 10) fx.sparks(new THREE.Vector3(b.axis === 'x' ? m.pos.x : b.c, b.y, b.axis === 'x' ? b.c : m.pos.z)); }
            if (b.alarmT <= 0) { b.alarmT = 3; b.flashT = 1.2; audio.play('laserAlarm'); ctx.alarm(`🚨 Laser tripped by ${m.def.name}!`, m.pos.clone()); } // v16: LOUD, 3 s cooldown per laser
          }
        }
        b.flashT = Math.max(0, (b.flashT || 0) - dt);
        b.mesh.material.opacity = b.flashT > 0 ? 0.75 + b.flashT * 0.2 : 0.55 + Math.sin(performance.now() * 0.02) * 0.2; // tripped: the beam glows bright (a fade, not a strobe)
      }
      // radar
      ctx.radar(hasRadar ? radarCount : -1);
      // zaps fade
      for (let i = zaps.length - 1; i >= 0; i--) { zaps[i].life -= dt; if (zaps[i].life <= 0) { scene.remove(zaps[i].line); zaps[i].line.geometry.dispose(); zaps.splice(i, 1); } }
    },
    clear() {
      for (const k of [...items.keys()]) remove(k);
      for (const b of beams) scene.remove(b.mesh);
      beams.length = 0;
      for (const l of lights) l.intensity = 0;
    },
  };
  return api;
}
