// 👾 Monster brains. Each type has its own behaviour (see data/monsters.js).
// They rise out of the void at night, walk/jump/float over your island, and crumble to dust when beaten.
import * as THREE from 'three';
import { dec } from './world.js';
import { buildMonster } from './monsterModels.js';
import { MONSTERS } from './data/monsters.js';
import { B, BLOCK_BY_NUM } from './data/blocks.js';
import { audio } from './audio.js';
import { wwStep, wwSpotted, wwSpotFor } from './windowWatcher.js'; /* 🪟 v49C */
import { BIG, KNOCKBACK, TWITCH, MONSTER_HP_MULT, MONSTER_BUFF, DEFENCE, RAM, GRAB_TIME, V28, levelMult, GIGANTIC, CARTOON, evoMult, LISTENER_RECORD } from './data/balance.js';

const V = () => new THREE.Vector3();
const tmp = V(), tmp2 = V(), tmp3 = V(), tmp4 = V();
const hash = (t) => { const x = Math.sin(t * 127.1) * 43758.5; return x - Math.floor(x); };
// these never come in a HUGE size (they are already big, or the disguise would look silly)
// 🦇 flyers that are solid: they bump into blocks instead of flying through them (ghosts + smoke still drift through)
const SOLID_FLYERS = new Set(['hollowBat', 'gargoyle', 'cinderWraith', 'weeper', 'deathGlobe']);
const NO_HUGE = new Set(['hanger', 'mimic', 'copycat', 'watcher', 'windowWatcher', 'timberStalker', 'stoneLurker', 'bloodGiant', 'staticTower', 'bellmast', 'stiltRam', 'santaKrampus']);
export const canBeHuge = (id) => !NO_HUGE.has(id) && !MONSTERS[id]?.pack && !MONSTERS[id]?.boss && !MONSTERS[id]?.gigantic; /* v39: gigantic ones are already huge */
const LOGS = new Set(['driftLog', 'pineLog', 'paleLog', 'duskLog', 'bogLog']);
const LEAVES = new Set(['gloomleaf', 'pineLeaves', 'paleLeaves', 'duskLeaves', 'bogLeaves']);
// world.blocks keys are packed numbers (see world.js enc)
const decKey = (k) => dec(k); // v19: the big-world key format lives in world.js
// 🧠 v28 smarter monsters (kid: "MAKE THE MONSTERS ... IQ BIGGER AND BETTER")
const PATH_BUDGET = 3; // path searches per frame for ALL monsters together (no lag spikes when lots of them re-path at once)
const PATH_MAX_NODES = 2400; // A* nodes per search (BFS used to stop at 1800)
const LAVA_NUMS = new Set(BLOCK_BY_NUM.map((b, i) => (b && b.lava ? i : -1)).filter((i) => i >= 0));
// these have their own senses / rules, so they skip the shared memory (last-seen spot + search)
const OWN_SENSES = (d) => d.flickerStep || d.paperThin || d.scentTracker || d.inflates || d.teleports || d.blind || d.trails || d.angel || d.reed || d.ramStare || d.peeks || d.behind || d.hangs || d.bellmast || d.darkness || d.neutral || d.archer || d.fireballs;
// sneaky ones circle round to come at you from BEHIND, and keep to the dark on the way
const SNEAKY = (d) => d.stalks || d.hatesLight || d.shroud || d.darkOnly;
const rand = (a, b) => a + Math.random() * (b - a);
const lerpN = (a, b, k) => a + (b - a) * k;

export function createMonsters(scene, world, fx) {
  const list = [];
  const ringGeo = new THREE.RingGeometry(1.2, 1.5, 32);
  ringGeo.rotateX(-Math.PI / 2);

  function spawn(id, pos, opts = {}) {
    const baseDef = MONSTERS[id];
    // 🧬 v46 evolution: an evolved TYPE always comes in its EVO form (main.js sets api.evoOf from the Monster Journal)
    const evo = opts.evo ?? (api.evoOf ? api.evoOf(id) : 0) ?? 0;
    const E = evoMult(evo, id);
    const def = evo ? { ...baseDef, name: `${baseDef.name} EVO` } : baseDef;
    const model = buildMonster(id, { evo });
    // 🗿 BIG monsters: some types are just big (def.size), and any normal one can rarely be HUGE
    const huge = opts.huge ?? (!opts.guardian && canBeHuge(id) && Math.random() < BIG.hugeChance);
    const scale = (opts.guardian ? opts.scale || 1.6 : 1) * (def.size || 1) * (huge ? BIG.hugeScale : 1) * (opts.small ? 0.55 : 1) * E.scale; // small = a split Magma Hopper
    const hpMul = (opts.hpMult || 1) * (huge ? BIG.hugeHp : 1) * (def.wild ? 1 : MONSTER_HP_MULT) * (opts.small ? 0.4 : 1) * MONSTER_BUFF.hp; // Wild World mobs (Rotwalker, Bonebow...) are normal mobs, not horror monsters
    // 📈 v28 levels: the more of this type you have beaten, the stronger new ones are (main.js sets api.levelOf)
    const level = opts.level ?? (api.levelOf ? api.levelOf(id) : 1);
    const { hp: lvHp, dmg: lvDmg } = levelMult(level); /* 📈 v40: slower growth above Lv 6 (levels go to 100+) */
    model.group.scale.setScalar(scale);
    scene.add(model.group);
    const m = {
      id, def, model, scale, small: !!opts.small, riseT: opts.rise ? 1.3 : 0,
      pos: pos.clone(), vel: V(),
      hp: def.hp * hpMul * lvHp * E.hp, maxHp: def.hp * hpMul * lvHp * E.hp, huge, level, evo, evoSpeed: E.speed,
      dmg: def.dmg * (opts.dmgMult || 1) * lvDmg * E.dmg * MONSTER_BUFF.dmg,
      guardian: !!opts.guardian, home: opts.home ? opts.home.clone() : null, platform: opts.platform || null,
      state: opts.emerge ? 'emerge' : 'walk', landing: opts.landing ? opts.landing.clone() : null,
      attackCd: 1, attackT: 0, t: Math.random() * 10, onGround: false, alive: true, dying: 0,
      reveal: (id === 'mimic' || id === 'ratMimic') && !opts.guardian ? 0 : 1, lookT: 0, tpT: 3 + Math.random() * 2, circleA: Math.random() * 6, dashT: 0,
      soundT: 2 + Math.random() * 6, knockT: 4, buried: !!def.burrows && !opts.surface && !opts.guardian, thudT: 1, throwReady: !!def.perches, slips: 0, seenT: 0, movedSince: 0, stompT: 0, tickT: Math.random() * 4, screamed: false, hopT: 1, yaw: 0, hurtT: 0, blood: !!opts.blood, lungeT: 0, climb: 0, frozen: false,
    };
    if (opts.blood) model.setEyeColor(0xff2020);
    if (model.setMaskColors && api.maskColors) model.setMaskColors(...api.maskColors); // 🎭 your colours on its mask
    if (m.guardian) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xb366ff, transparent: true, opacity: 0.7, depthWrite: false }));
      ring.scale.setScalar(scale * 0.8);
      m.ring = ring;
      scene.add(ring);
    }
    model.group.position.copy(m.pos);
    if (level > 1 || evo) { m.lvTag = new THREE.Sprite(levelMat(level, evo)); m.lvTag.scale.set(evo ? 1.6 : 0.9, 0.34, 1); m.lvTag.visible = false; scene.add(m.lvTag); }
    list.push(m);
    return m;
  }
  // a small "Lv 3" tag over its head (white → yellow → orange → red as it levels up)
  // 🧬 v46: evolved ones get a purple-red "EVO" pill next to the level ("EVO 2" later)
  const LV_MATS = {};
  function levelMat(lv, evo = 0) {
    const key = lv + ':' + evo;
    if (LV_MATS[key]) return LV_MATS[key];
    const W = evo ? 228 : 128;
    const c = document.createElement('canvas'); c.width = W; c.height = 48;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(10,8,14,0.6)'; g.beginPath(); g.roundRect(4, 4, W - 8, 40, 12); g.fill();
    g.font = 'bold 28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (evo) {
      const gr = g.createLinearGradient(8, 0, 104, 0); gr.addColorStop(0, '#8a2ad8'); gr.addColorStop(1, '#e0284a');
      g.fillStyle = gr; g.beginPath(); g.roundRect(8, 8, 96, 32, 10); g.fill();
      g.fillStyle = '#ffffff'; g.font = 'bold 24px sans-serif'; g.fillText(evo > 1 ? 'EVO ' + evo : 'EVO', 56, 26);
      g.font = 'bold 28px sans-serif';
    }
    g.fillStyle = ['#ffffff', '#ffffff', '#fff27a', '#ffd04a', '#ffa03a', '#ff6a4a', '#ff3a3a'][lv] || '#ff3a3a';
    g.fillText('Lv ' + lv, evo ? 166 : 64, 26);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return (LV_MATS[key] = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  }

  // 🌲 thrown trees (Timber-Stalker)
  const projectiles = [];
  const logMat = new THREE.MeshLambertMaterial({ color: '#4a3523' }), leafMat = new THREE.MeshLambertMaterial({ color: '#2e4d25' });
  function throwTree(m, from, P, ctx, big) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.7, big ? 3.2 : 2.2, 0.7), logMat);
    g.add(trunk);
    if (big) { const l = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), leafMat); l.position.y = 1.9; g.add(l); }
    g.position.copy(from);
    scene.add(g);
    const pv = ctx.player.vel || { x: 0, z: 0 };
    const target = tmp4.set(P.x + pv.x * 0.4, P.y + 0.9, P.z + pv.z * 0.4);
    const d = from.distanceTo(target), T = Math.max(0.6, Math.min(1.5, d / 15)), G = 14;
    const vel = new THREE.Vector3().subVectors(target, from).divideScalar(T); vel.y += 0.5 * G * T;
    projectiles.push({ g, vel, G, ttl: 4, m, spin: new THREE.Vector3(Math.random() * 6 - 3, 0, 5) });
    audio.play('whoosh', { pos: from });
  }
  // 🔥 v14b fireballs (Cinder Wraith, Weeper)
  const fireGeo = new THREE.IcosahedronGeometry(0.22, 0), fireMat = new THREE.MeshBasicMaterial({ color: '#ff8a2a', toneMapped: false }), fireCore = new THREE.MeshBasicMaterial({ color: '#ffe08a', toneMapped: false });
  function shootFire(m, from, P, ctx, big) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(fireGeo, fireMat)); const core = new THREE.Mesh(fireGeo, fireCore); core.scale.setScalar(0.55); g.add(core);
    g.scale.setScalar(big ? 2.2 : 1);
    g.position.copy(from);
    scene.add(g);
    const pv = ctx.player.vel || { x: 0, z: 0 };
    const target = tmp4.set(P.x + pv.x * 0.25, P.y + 1.1, P.z + pv.z * 0.25);
    const vel = new THREE.Vector3().subVectors(target, from).normalize().multiplyScalar(big ? 11 : 15);
    projectiles.push({ g, vel, G: 0, ttl: 4, m, fire: true, big, spin: new THREE.Vector3(3, 4, 0) });
    audio.play('whoosh', { pos: from, vol: 0.7 });
  }
  // 🎅 v28 Santa Krampus: a lobbed lump of "naughty" coal (black, with orange embers)
  const coalGeo = new THREE.BoxGeometry(0.34, 0.3, 0.32), coalMat = new THREE.MeshLambertMaterial({ color: '#18181a', emissive: new THREE.Color('#3a1404') });
  function throwCoal(m, from, P, ctx) {
    const g = new THREE.Mesh(coalGeo, coalMat);
    g.position.copy(from);
    scene.add(g);
    const pv = ctx.player.vel || { x: 0, z: 0 };
    const target = tmp4.set(P.x + pv.x * 0.5, P.y + 0.8, P.z + pv.z * 0.5);
    const d = from.distanceTo(target), T = Math.max(0.6, Math.min(1.4, d / 14)), G = 14;
    const vel = new THREE.Vector3().subVectors(target, from).divideScalar(T); vel.y += 0.5 * G * T;
    projectiles.push({ g, vel, G, ttl: 4, m, coal: true, spin: new THREE.Vector3(6, 0, 4) });
    audio.play('whoosh', { pos: from, vol: 0.8 });
    api.coalThrown = (api.coalThrown || 0) + 1;
  }
  // 🖋️ v43 Blotto the Inkpot: ink blobs (lobbed) and the sticky puddles they and its feet leave behind
  const inkGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26), inkMat = new THREE.MeshBasicMaterial({ color: '#16163a' });
  const puddleGeo = new THREE.CircleGeometry(1, 14); puddleGeo.rotateX(-Math.PI / 2);
  const shineGeo = new THREE.CircleGeometry(1, 10); shineGeo.rotateX(-Math.PI / 2);
  const inkPuddles = [];
  function addPuddle(x, y, z, r) {
    const g = world.groundBelow(x, y + 1.2, z);
    if (g === null || Math.abs(g - y) > 3) return;
    while (inkPuddles.length >= CARTOON.inkPuddleMax) { const old = inkPuddles.shift(); scene.remove(old.g); }
    const grp = new THREE.Group();
    const mt = new THREE.MeshBasicMaterial({ color: '#12122e', transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const sh = new THREE.MeshBasicMaterial({ color: '#5a5aa8', transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    const a = new THREE.Mesh(puddleGeo, mt); a.scale.set(r, 1, r * (0.75 + Math.random() * 0.3)); a.rotation.y = Math.random() * 6; grp.add(a);
    const b = new THREE.Mesh(shineGeo, sh); b.scale.set(r * 0.3, 1, r * 0.16); b.position.set(r * 0.25, 0.004, -r * 0.2); grp.add(b); /* a glossy shine */
    grp.position.set(x, g + 0.02, z);
    scene.add(grp);
    inkPuddles.push({ g: grp, mats: [mt, sh], x, y: g, z, r, ttl: CARTOON.inkPuddleLife });
    api.puddles = (api.puddles || 0) + 1;
  }
  function updatePuddles(dt, ctx) {
    const P = ctx.player.pos;
    let inInk = false;
    for (let i = inkPuddles.length - 1; i >= 0; i--) {
      const p = inkPuddles[i];
      p.ttl -= dt;
      const k = Math.min(1, p.ttl / 2); /* fades out in its last 2 seconds */
      p.mats[0].opacity = 0.92 * k; p.mats[1].opacity = 0.35 * k;
      if (p.ttl <= 0) { scene.remove(p.g); p.mats.forEach((mm) => mm.dispose()); inkPuddles.splice(i, 1); continue; }
      if (!inInk && Math.hypot(P.x - p.x, P.z - p.z) < p.r * 0.9 && Math.abs(P.y - p.y) < 0.7) inInk = true;
    }
    if (inInk && !ctx.ignorePlayer) { ctx.slow?.(CARTOON.inkSlow); api.inkSlowT = (api.inkSlowT || 0) + dt; if (Math.random() < dt * 3) audio.play('slosh', { pos: P, vol: 0.35 }); }
    return inInk;
  }
  // 🦆 v52 Mister Puddlebill: wet webbed footprints (they fade; it is FAST on wet ground)
  let printTex = null;
  const printGeo = new THREE.PlaneGeometry(0.42, 0.5); printGeo.rotateX(-Math.PI / 2);
  const wetPrints = [];
  function addPrint(m, side) {
    const g = world.groundBelow(m.pos.x, m.pos.y + 1.2, m.pos.z);
    if (g === null || Math.abs(g - m.pos.y) > 2) return;
    if (!printTex) {
      const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.beginPath(); x.moveTo(16, 30); x.lineTo(3, 6); x.quadraticCurveTo(9, 10, 10, 4); x.quadraticCurveTo(16, 9, 22, 4); x.quadraticCurveTo(23, 10, 29, 6); x.closePath(); x.fill(); /* a webbed three-toed print */
      printTex = new THREE.CanvasTexture(c);
    }
    while (wetPrints.length >= CARTOON.printMax) { const o = wetPrints.shift(); scene.remove(o.mesh); o.mesh.material.dispose(); }
    const mt = new THREE.MeshBasicMaterial({ map: printTex, color: '#24425e', transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const me = new THREE.Mesh(printGeo, mt);
    const sx = Math.cos(m.yaw) * 0.16 * side, sz = -Math.sin(m.yaw) * 0.16 * side;
    me.position.set(m.pos.x + sx, g + 0.02, m.pos.z + sz); me.rotation.y = m.yaw + Math.PI; me.scale.setScalar(m.scale || 1);
    scene.add(me);
    wetPrints.push({ mesh: me, x: me.position.x, y: g, z: me.position.z, ttl: CARTOON.printLife, by: m });
    api.prints = (api.prints || 0) + 1;
  }
  function updatePrints(dt) {
    for (let i = wetPrints.length - 1; i >= 0; i--) {
      const p = wetPrints[i]; p.ttl -= dt;
      p.mesh.material.opacity = 0.75 * Math.min(1, p.ttl / 3);
      if (p.ttl <= 0) { scene.remove(p.mesh); p.mesh.material.dispose(); wetPrints.splice(i, 1); }
    }
  }
  /* wet ground: water, its own prints or ink puddles */
  function onWet(pos, who) {
    const b = BLOCK_BY_NUM[world.get(Math.floor(pos.x), Math.floor(pos.y + 0.1), Math.floor(pos.z))];
    if (b?.fluid === 'water') return true;
    for (const p of wetPrints) if (!(p.by === who && CARTOON.printLife - p.ttl < 2) && Math.abs(p.x - pos.x) < 0.8 && Math.abs(p.z - pos.z) < 0.8 && Math.abs(p.y - pos.y) < 0.8) return true;
    for (const p of inkPuddles) if (Math.hypot(p.x - pos.x, p.z - pos.z) < p.r && Math.abs(p.y - pos.y) < 0.8) return true;
    return false;
  }
  // 🦆 the HONK-LAUGH: wobbles your view (gently) and tells every monster near YOU where you are
  function honk(m, P, distP, ctx) {
    audio.voice(m.id, 'reveal', m.pos, 1.2);
    fx.burst(m.pos.clone().setY(m.pos.y + height(m) * 0.82), ['#cfe8ff', '#9fc8ff', '#ffffff'], 14, 3.2, 0.09, 0.7, -1, { spread: 0.5, spreadY: 0.3 });
    api.honks = (api.honks || 0) + 1;
    if (!ctx.ignorePlayer && distP < CARTOON.wobbleRange) { const k = 1 - distP / CARTOON.wobbleRange * 0.6; api.wobbleK = Math.max(api.wobbleT > 0 ? api.wobbleK : 0, k); api.wobbleT = CARTOON.wobbleTime; }
    if (ctx.ignorePlayer) return;
    for (const o of list) {
      if (o === m || !o.alive || o.guardian || o.scripted || o.buried) continue;
      if (Math.hypot(o.pos.x - P.x, o.pos.z - P.z) > CARTOON.honkAlert) continue;
      (o.lastSeen ||= V()).copy(P); o.knows = true; o.lostT = 0; o.senseT = 2.5; o.searchT = 0; o.searchAt = null;
      if (o.def.blind) { o.heard = P.clone(); o.huntT = 4; }
      api.honkAlerts = (api.honkAlerts || 0) + 1;
    }
  }
  function throwInk(m, from, P, ctx) {
    const g = new THREE.Mesh(inkGeo, inkMat);
    g.position.copy(from);
    scene.add(g);
    const pv = ctx.player.vel || { x: 0, z: 0 };
    const target = tmp4.set(P.x + pv.x * 0.4, P.y + 0.6, P.z + pv.z * 0.4);
    const d = from.distanceTo(target), T = Math.max(0.55, Math.min(1.3, d / 13)), G = 14;
    const vel = new THREE.Vector3().subVectors(target, from).divideScalar(T); vel.y += 0.5 * G * T;
    projectiles.push({ g, vel, G, ttl: 4, m, ink: true, spin: new THREE.Vector3(5, 0, 3) });
    audio.play('slosh', { pos: from, vol: 0.9 });
    api.inkThrown = (api.inkThrown || 0) + 1;
  }
  // 🏹 Bonebow arrows
  const arrowGeo = new THREE.BoxGeometry(0.04, 0.04, 0.6), arrowMat = new THREE.MeshLambertMaterial({ color: '#8a6a45' });
  function shootArrow(m, from, P, ctx) {
    const g = new THREE.Mesh(arrowGeo, arrowMat);
    g.position.copy(from);
    scene.add(g);
    const target = tmp4.set(P.x, P.y + 1.2, P.z);
    const d = from.distanceTo(target), T = Math.max(0.25, d / 24), G = 9;
    const vel = new THREE.Vector3().subVectors(target, from).divideScalar(T); vel.y += 0.5 * G * T;
    vel.x += (Math.random() - 0.5) * 1.2; vel.z += (Math.random() - 0.5) * 1.2; // not perfect aim
    projectiles.push({ g, vel, G, ttl: 3, m, arrow: true, spin: new THREE.Vector3() });
    api.arrowsShot = (api.arrowsShot || 0) + 1;
    audio.play('twig', { pos: from, vol: 0.8 });
  }
  function updateProjectiles(dt, ctx) {
    const P = ctx.player.pos;
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.ttl -= dt;
      pr.vel.y -= pr.G * dt;
      pr.g.position.addScaledVector(pr.vel, dt);
      if (pr.arrow) pr.g.lookAt(tmp3.copy(pr.g.position).add(pr.vel));
      else { pr.g.rotation.x += pr.spin.x * dt; pr.g.rotation.z += pr.spin.z * dt; }
      const p = pr.g.position;
      if (api.blockAt && api.blockAt(p) && !(pr.m && pr.m.pos && api.blockAt(pr.m.pos))) { /* 🔵 v44 a Shield guard's barrier stops it */
        fx.burst(p.clone(), ['#8ad8ff', '#ffffff'], 8, 2, 0.06, 0.4, 2);
        api.barrierPops = (api.barrierPops || 0) + 1; api.onBarrierPop?.(p); /* 🛡️ v49D */
        scene.remove(pr.g); projectiles.splice(i, 1); continue;
      }
      if (pr.fire) {
        if (Math.random() < dt * 30) fx.burst(p.clone(), ['#ff8a2a', '#ffd27a', '#c2361a'], 1, 0.4, pr.big ? 0.14 : 0.08, 0.35, -2);
        const r = pr.big ? 1.0 : 0.6;
        const hitF = Math.hypot(p.x - P.x, p.z - P.z) < r && p.y > P.y - 0.2 && p.y < P.y + 2;
        if (hitF || world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) || pr.ttl <= 0) {
          if (hitF) ctx.hurt(pr.m.dmg * (pr.big ? 1.4 : 1), p.clone().setY(P.y), pr.m, { knock: pr.big ? 1.6 : 0.8 });
          fx.burst(p.clone(), ['#ff8a2a', '#ffd27a', '#c2361a', '#3a1a10'], pr.big ? 26 : 12, pr.big ? 4 : 2.5, 0.1, 0.6, 4);
          audio.play('crumble', { pos: p, vol: pr.big ? 0.9 : 0.5 });
          scene.remove(pr.g); projectiles.splice(i, 1); continue;
        }
        continue;
      }
      if (pr.ink) { /* 🖋️ v43: an ink blob splats into a puddle */
        if (Math.random() < dt * 20) fx.burst(p.clone(), ['#16163a', '#2a2a6a'], 1, 0.3, 0.06, 0.4, -1);
        const hitI = Math.hypot(p.x - P.x, p.z - P.z) < 0.8 && p.y > P.y - 0.3 && p.y < P.y + 2.1;
        if (hitI || (pr.ttl < 3.8 && world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) || pr.ttl <= 0) {
          if (hitI) { ctx.hurt(pr.m.dmg * CARTOON.inkBlobDmg, p.clone().setY(P.y), pr.m, { knock: 0.5 }); api.inkHits = (api.inkHits || 0) + 1; }
          fx.burst(p.clone(), ['#12122e', '#2a2a6a', '#3a3a8a'], 16, 3, 0.1, 0.6, 6);
          audio.play('slosh', { pos: p, vol: 0.8 });
          addPuddle(hitI ? P.x : p.x, hitI ? P.y : p.y + 0.5, hitI ? P.z : p.z, CARTOON.inkPuddleR * 1.25);
          scene.remove(pr.g); projectiles.splice(i, 1);
        }
        continue;
      }
      if (pr.coal) {
        if (Math.random() < dt * 20) fx.burst(p.clone(), ['#ff7a2a', '#3a3a3a'], 1, 0.3, 0.06, 0.4, -1);
        const hitC = Math.hypot(p.x - P.x, p.z - P.z) < 0.8 && p.y > P.y - 0.3 && p.y < P.y + 2.1;
        if (hitC || (pr.ttl < 3.8 && world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) || pr.ttl <= 0) {
          if (hitC) { ctx.hurt(pr.m.dmg * V28.coalDmg, p.clone().setY(P.y), pr.m, { knock: 1.1 }); api.coalHits = (api.coalHits || 0) + 1; }
          fx.burst(p.clone(), ['#18181a', '#2a2a2e', '#ff7a2a', '#ffb04a'], 16, 3, 0.1, 0.6, 6); // a puff of soot and embers
          audio.play('crumble', { pos: p, vol: 0.6 });
          scene.remove(pr.g); projectiles.splice(i, 1);
        }
        continue;
      }
      const hitP = pr.arrow ? Math.hypot(p.x - P.x, p.z - P.z) < 0.6 && p.y > P.y && p.y < P.y + 1.9 : Math.hypot(p.x - P.x, p.z - P.z) < 1.5 && p.y > P.y - 0.8 && p.y < P.y + 2.6;
      if (pr.arrow && (hitP || world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) || pr.ttl <= 0)) {
        if (hitP) ctx.hurt(pr.m.dmg, p.clone().setY(P.y), pr.m, { knock: 0.5 });
        scene.remove(pr.g); projectiles.splice(i, 1); continue;
      }
      const hitB = pr.ttl < 3.6 && world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
      if (hitP || hitB || pr.ttl <= 0) {
        if (hitP) ctx.hurt(pr.m.dmg * 0.9, p.clone().setY(P.y), pr.m, { knock: 2.2 });
        fx.burst(p.clone(), ['#4a3523', '#2e4d25', '#6b5136'], 22, 4, 0.14, 0.8, 9, { spread: 1.2 });
        audio.play('treeCrash', { pos: p });
        ctx.shake(hitP ? 0.8 : 0.4);
        scene.remove(pr.g);
        projectiles.splice(i, 1);
      }
    }
  }
  // rip a whole tree out (the logs drop, leaves vanish). Returns how many blocks.
  function ripTree(x, y, z, ctx) {
    const seen = new Set(), queue = [[x, y, z]];
    let n = 0, logs = 0;
    while (queue.length && n < 90) {
      const [a, b, c] = queue.shift();
      const k = a + ',' + b + ',' + c;
      if (seen.has(k)) continue;
      seen.add(k);
      const id = BLOCK_BY_NUM[world.get(a, b, c)]?.id;
      if (!id || !(LOGS.has(id) || LEAVES.has(id))) continue;
      world.set(a, b, c, 0);
      n++;
      if (LOGS.has(id)) { logs++; ctx.drop?.(id, 1, a, b, c); }
      if (n % 3 === 0) fx.blockBreak(a, b, c, LOGS.has(id) ? ['#4a3523', '#6b5136'] : ['#2e4d25', '#1e3519']);
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) queue.push([a + dx, b + dy, c + dz]);
    }
    return { n, logs };
  }
  // a tree near the player: the top log of a log column (the Timber-Stalker sits on top of its leaves)
  function findTreeTop(P, minD = 8, maxD = 28) {
    if (world.cols) { // 🌍 Wild World: look at the generated trees around you
      for (let i = 0; i < 80; i++) {
        const a = Math.random() * Math.PI * 2, d = minD + Math.random() * (maxD - minD);
        const x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d);
        if (!world.hasColumn(x >> 4, z >> 4)) continue;
        for (let y = Math.floor(P.y) + 16; y > Math.floor(P.y) - 6; y--) {
          const id = BLOCK_BY_NUM[world.get(x, y, z)]?.id;
          if (LOGS.has(id)) {
            let top = y + 1;
            while (world.solid(x, top, z) && top < y + 6) top++;
            if (top > y + 1) return { x, y, z, top };
            break;
          }
          if (id && id !== 'air' && !LEAVES.has(id)) break;
        }
      }
      return null;
    }
    const cand = [];
    for (const [k, num] of world.blocks) {
      const id = BLOCK_BY_NUM[num]?.id;
      if (!LOGS.has(id)) continue;
      const [x, y, z] = decKey(k);
      const d = Math.hypot(x + 0.5 - P.x, z + 0.5 - P.z);
      if (d < minD || d > maxD || Math.abs(y - P.y) > 10) continue;
      if (LOGS.has(BLOCK_BY_NUM[world.get(x, y + 1, z)]?.id)) continue; // not the top log
      let top = y + 1;
      while (world.solid(x, top, z) && top < y + 5) top++;
      cand.push({ x, y, z, top });
      if (cand.length > 40) break;
    }
    return cand.length ? cand[Math.floor(Math.random() * cand.length)] : null;
  }
  // is the monster on your screen with nothing in the way?
  function seenBy(m, ctx, minDot, maxD = 40) {
    const c = tmp4.copy(m.pos).setY(m.pos.y + height(m) * 0.6);
    if (c.distanceTo(ctx.player.eye) > maxD) return false;
    const d = tmp3.subVectors(c, ctx.player.eye).normalize().dot(ctx.player.dir);
    return d > minDot && world.clearLine(ctx.player.eye, c.clone());
  }
  // 😵 a jerky, glitchy head twitch (or the whole body if the model has no head)
  function twitchHead(m) {
    const k = Math.floor(m.t * 14);
    const h = m.model.head;
    if (h) { const k2 = Math.floor(m.t * 3); const tz = (hash(k2) - 0.5) * 0.9, ty = (hash(k2 + 0.5) - 0.5) * 0.5, tx = (hash(k2 + 0.25) - 0.5) * 0.3; m.tw = m.tw || { x: 0, y: 0, z: 0 }; const e = 0.35; m.tw.x += (tx - m.tw.x) * e; m.tw.y += (ty - m.tw.y) * e; m.tw.z += (tz - m.tw.z) * e; h.rotation.set(m.tw.x, m.tw.y, m.tw.z); void k; } // v18: eased, ~3 new poses a second (was 14 random snaps)
    else m.model.group.rotation.z = (hash(k) - 0.5) * 0.3;
  }
  function afterTwitch(m, P, distP, ctx) {
    if (m.id === 'windowWatcher') { m.charged = true; m.chargeT = 3; audio.voice(m.id, 'reveal', m.pos); ctx.shake(0.3); }
    else if (m.id === 'watcher') { teleport(m, P, Math.max(2.6, distP * 0.45)); audio.play('vanish', { pos: m.pos }); m.lookT = 0; }
    else if (m.id === 'hollowDweller') { m.lungeCd = 0; m.frozenT = 7; }
    else if (m.id === 'copycat' && !m.revealing) { m.revealing = true; audio.voice('copycat', 'reveal', m.pos); ctx.shake(0.3); }
  }
  // 💥 Treeper burst: breaks blocks around it (not reinforced / workstations / deeprock), hurts + pushes you
  function explode(m, ctx) {
    const c = m.pos.clone().setY(m.pos.y + 0.6), R = 2.6, P = ctx.player.pos;
    let broke = 0;
    for (let x = -3; x <= 3; x++) for (let y = -2; y <= 3; y++) for (let z = -3; z <= 3; z++) {
      const bx = Math.floor(c.x) + x, by = Math.floor(c.y) + y, bz = Math.floor(c.z) + z;
      if (Math.hypot(bx + 0.5 - c.x, by + 0.5 - c.y, bz + 0.5 - c.z) > R) continue;
      const n = world.get(bx, by, bz);
      if (!n) continue;
      const nb = BLOCK_BY_NUM[n];
      if (n === B('oneBlock') || nb.reinforced || world.isReinforced(bx, by, bz) || nb.use || nb.hard >= 90 || nb.water) continue;
      world.set(bx, by, bz, 0);
      broke++;
      if (broke % 3 === 0) fx.blockBreak(bx, by, bz, ['#5a4430', '#3f7a3a', '#777']);
      if (Math.random() < 0.25) ctx.drop?.(nb.drop === undefined ? nb.id : nb.drop, 1, bx, by, bz);
    }
    fx.burst(c, ['#3f7a3a', '#ff7a2a', '#ffd23a', '#2a2a2a'], 50, 7, 0.22, 1.0, 6, { spread: 1.5 });
    audio.play('pound', { pos: c });
    audio.play('treeCrash', { pos: c });
    const d = c.distanceTo(tmp4.set(P.x, P.y + 0.9, P.z));
    if (d < 5.5) ctx.hurt(m.dmg * (1 - d / 6), c, m, { knock: 2.6, blast: true });
    ctx.shake(Math.max(0.3, 1.4 - d * 0.15));
    api.explosions = (api.explosions || 0) + 1;
    m.alive = false; m.dying = 0.01; // gone in the blast (no loot)
  }
  function burstOut(m, P, ctx) {
    // 🪨 the Stone-Lurker bursts out of the ground next to you
    let spot = null;
    const g = world.groundBelow(m.pos.x, P.y + 3, m.pos.z);
    if (g !== null && Math.abs(g - P.y) < 4) spot = new THREE.Vector3(m.pos.x, g, m.pos.z);
    spot ||= landingNear(P);
    if (!spot) { m.pos.y = P.y - 4; m.burstWait = 2; return; }
    m.pos.copy(spot);
    m.buried = false;
    m.model.group.visible = true;
    m.burstT = 1.3;
    m.vel.set(0, 0, 0);
    fx.burst(spot.clone().setY(spot.y + 0.5), ['#4c4b4e', '#2c2b2e', '#6a5a4a', '#ff7a2a'], 40, 7, 0.2, 1.1, 10, { spread: 2.2 });
    audio.voice(m.id, 'reveal', spot, 1.2);
    audio.play('pound', { pos: spot });
    ctx.shake(1.3);
  }
  // 🩸 v28 The Blood Expander bursts into harmless red DUST (never blood): knocks you back and breaks a few blocks
  const RED_DUST = ['#b01830', '#ff5a6a', '#7a0a1a', '#ff9aa8'];
  function burstRed(m, ctx) {
    m.burst = true;
    const c = m.pos.clone().setY(m.pos.y + 1), P = ctx.player.pos, R = V28.burstRadius;
    let broke = 0;
    for (let x = -3; x <= 3; x++) for (let y = -2; y <= 3; y++) for (let z = -3; z <= 3; z++) {
      const bx = Math.floor(c.x) + x, by = Math.floor(c.y) + y, bz = Math.floor(c.z) + z;
      if (Math.hypot(bx + 0.5 - c.x, by + 0.5 - c.y, bz + 0.5 - c.z) > R || !breakable(bx, by, bz)) continue;
      const nb = BLOCK_BY_NUM[world.get(bx, by, bz)];
      world.set(bx, by, bz, 0);
      broke++;
      if (broke % 3 === 0) fx.blockBreak(bx, by, bz, ['#5a4430', '#777']);
      if (Math.random() < 0.3) ctx.drop?.(nb.drop === undefined ? nb.id : nb.drop, 1, bx, by, bz);
    }
    fx.burst(c, RED_DUST, 60, 6, 0.24, 1.4, 1.5, { spread: 1.6, spreadY: 1.2 }); // a big soft cloud of red mist
    fx.burst(c, ['#ffd0d8', '#ff7a8a'], 20, 3, 0.12, 2.2, -0.6, { spread: 2.2 });
    audio.play('pop', { pos: c, vol: 1.4 }); audio.play('pound', { pos: c });
    const d = c.distanceTo(tmp4.set(P.x, P.y + 0.9, P.z));
    if (d < 5.5) ctx.hurt(m.dmg * Math.max(0.2, 1 - d / 6), c, m, { knock: V28.burstKnock, blast: true });
    ctx.shake(Math.max(0.3, 1.2 - d * 0.15));
    api.expanderBursts = (api.expanderBursts || 0) + 1;
    m.alive = false; m.dying = 0.01; // gone in the burst (no loot)
  }
  function popEarly(m, ctx) {
    m.burst = true;
    const c = m.pos.clone().setY(m.pos.y + height(m) * 0.5);
    fx.burst(c, RED_DUST, 26, 3, 0.16, 1.0, 2, { spread: 0.8 });
    audio.play('pop', { pos: c });
    const P = ctx?.player?.pos;
    if (P && c.distanceTo(tmp4.set(P.x, P.y + 0.9, P.z)) < 2.5) ctx.hurt?.(0.5, c, m, { knock: 0.8 });
    api.expanderPops = (api.expanderPops || 0) + 1;
  }
  function radius(m) { return Math.max(0.35, (m.model.radius || 0.5) * m.scale); }
  function height(m) { return (m.model.height || 2) * m.scale; }
  /* v48d: how heavy its steps are = body height (an EVO long neck doesn't make it stomp harder) */
  function bodyHeight(m) { return (m.model.bodyHeight || m.model.height || 2) * m.scale; }

  function kill(m, ctx, silent) {
    if (!m.alive) return;
    m.alive = false;
    m.dying = 0.6;
    if (!silent) {
      if (m.def.shatters) { fx.burst(m.pos.clone().setY(m.pos.y + height(m) * 0.6), ['#dfe8ff', '#a8c8ff', '#ffffff', '#2a1e4a'], 34, 4, 0.07, 0.9, 9, { spread: 0.6 }); audio.play('pop', { pos: m.pos }); } // 🔮 the glass shatters into glittering dust
      if (m.def.inflates && !m.burst) popEarly(m, ctx); // 🩸 shot before it could swell up: a little harmless pop
      fx.crumble(m.pos, height(m), m.blood ? '#ff4040' : '#c8b8ff');
      audio.play('crumble', { pos: m.pos });
      ctx && ctx.onKill && ctx.onKill(m);
    }
  }
  function remove(m) {
    m.model.group.visible = true;
    scene.remove(m.model.group);
    if (m.ring) scene.remove(m.ring);
    if (m.lvTag) scene.remove(m.lvTag);
    m.record?.stop(0.6); /* 🎶 v49B the Listener's record stops with it */
    list.splice(list.indexOf(m), 1);
  }

  function nearTorch(p, r) {
    for (const t of world.torches.values()) if (t.position.distanceToSquared(p) < r * r) return true;
    for (const l of api.lights) if (l.distanceToSquared(p) < (r + 6) * (r + 6)) return true; // 🔥 flares light a big area
    return false;
  }

  function walkToward(m, target, speed, dt) {
    tmp.subVectors(target, m.pos); tmp.y = 0;
    const d = tmp.length();
    if (d > 0.05) {
      tmp.divideScalar(d);
      m.vel.x += (tmp.x * speed - m.vel.x) * Math.min(1, dt * 6);
      m.vel.z += (tmp.z * speed - m.vel.z) * Math.min(1, dt * 6);
      m.yaw = Math.atan2(tmp.x, tmp.z);
    }
    return d;
  }

  // ---------- 😱 v39 GIGANTIC monsters: grab a villager / helper, lift + shake it, slam it down (knocked out, no gore) ----------
  const reachOf = (m) => radius(m) + GIGANTIC.reach;
  function giantHand(m, out) {
    const h = m.model.hand;
    if (h) { m.model.group.updateMatrixWorld(true); return h.getWorldPosition(out); }
    return out.set(m.pos.x + Math.sin(m.yaw) * reachOf(m), m.pos.y + height(m) * 0.6, m.pos.z + Math.cos(m.yaw) * reachOf(m));
  }
  /* 🗻 v41: the middle of its maw (Maw Spinner's chest, the Tall Grin's grin) — falls back to the hand */
  function mawPoint(m, out) {
    const w = m.model.maw;
    if (w) { m.model.group.updateMatrixWorld(true); return w.getWorldPosition(out); }
    return giantHand(m, out);
  }
  function giantFeet(m, dt, ctx, hs) {
    const H = height(m), distP = m.pos.distanceTo(ctx.player.pos);
    if (hs > 0.4) {
      m.stompT -= dt * hs / Math.max(1, m.scale * 0.9);
      if (m.stompT <= 0) { m.stompT = 1.2; const k = Math.max(0, 1 - distP / BIG.shakeRange); if (k > 0) { ctx.shake(0.45 * k * Math.min(2, H / 4)); if (!m.def.silentSteps) audio.play('stomp', { pos: m.pos, vol: Math.min(1.4, H / 5) }); } }
    }
  }
  function giantPose(m, dt, at, sp, o = {}) { /* v41: o = { attack, reach, hold } to pose a boss power */
    let lookYaw = Math.atan2(at.x - m.pos.x, at.z - m.pos.z) - m.yaw; lookYaw = Math.atan2(Math.sin(lookYaw), Math.cos(lookYaw));
    const lookPitch = -Math.atan2(at.y + 1 - (m.pos.y + height(m) * 0.85), Math.max(0.5, Math.hypot(at.x - m.pos.x, at.z - m.pos.z)));
    if (m.model.head) m.model.head.rotation.set(0, 0, 0);
    m.model.update(dt, { lookYaw, lookPitch, speed: sp, attack: o.attack ?? (m.attackT > 0 ? 1 - m.attackT / 0.8 : 0), time: m.t, reveal: 1, alert: true, gReach: o.reach ?? (m.gReach > 0 ? Math.min(1, m.gReach / GIGANTIC.reachTime) : 0), gHold: o.hold ?? (m.gHold ? Math.min(1, m.gHoldT / GIGANTIC.holdTime) : 0) });
    giantSlamFx(m);
  }
  // 💀 Gravemaw: rocks crumble where its hands slam down
  function giantSlamFx(m) {
    if (!m.def.slams || !m.model.slam) return;
    const sd = m.model.slam === 'R' ? -1 : 1, fw = radius(m) * 1.2, side = radius(m) * 0.6;
    const p = new THREE.Vector3(m.pos.x + Math.sin(m.yaw) * fw + Math.cos(m.yaw) * side * sd, m.pos.y + 0.2, m.pos.z + Math.cos(m.yaw) * fw - Math.sin(m.yaw) * side * sd);
    fx.burst(p, ['#6a6258', '#4a443c', '#8a7f70', '#3e5a24'], GIGANTIC.slamRocks, 3.2, 0.16, 0.9, 12, { spread: 1.2 });
    audio.play('knock', { pos: p, vol: 0.6 });
    api.giantSlams = (api.giantSlams || 0) + 1;
  }
  function giantGround(m, dt) {
    if (m.onGround && (m.vel.x || m.vel.z)) { // 🛑 never walk off into the void
      const hv = Math.hypot(m.vel.x, m.vel.z) || 1, ax = m.pos.x + (m.vel.x / hv) * 0.55, az = m.pos.z + (m.vel.z / hv) * 0.55;
      const g = world.groundBelow(ax, m.pos.y + 1.2, az);
      if (g === null || g < m.pos.y - 3) { m.vel.x = 0; m.vel.z = 0; }
    }
    m.vel.y -= 24 * dt;
    const r = world.moveBox(m.pos, m.vel, dt, Math.min(0.45, radius(m) * 0.7), Math.min(1.9, height(m)), 1.05);
    m.onGround = r.onGround;
    if ((r.hitX || r.hitZ) && r.onGround) m.vel.y = 7.5;
    return r;
  }
  // returns true when it handled this monster's whole frame (holding / reaching / hunting a villager)
  function giantStep(m, dt, ctx) {
    m.gCd = (m.gCd ?? 2) - dt;
    const P = ctx.player.pos;
    if (m.gHold && m.gHold.isPlayer && m.gHold.maw) { /* 🗻 v41: YOU are inside its maw — main.js runs the saws, the damage and the SPAM CLICK / SPACE escape bar */
      m.gHoldT += dt; m.vel.x = 0; m.vel.z = 0;
      giantGround(m, dt);
      giantPose(m, dt, P, 0, { hold: 0, reach: 0, attack: 0.5 + Math.sin(m.t * 9) * 0.12 });
      place(m);
      mawPoint(m, tmp3);
      const done = api.mawPlayer ? api.mawPlayer(m, tmp3, dt) : m.gHoldT > GIGANTIC.abilities.maw.maxHold;
      if (done || m.gHoldT > GIGANTIC.abilities.maw.maxHold + 1) { m.gHold = null; m.gCd = GIGANTIC.grabCooldown + GIGANTIC.abilities.maw.safe; api.releasePlayer?.(m, done === 'escaped' ? 'escaped' : 'spat'); api.mawEscapes = (api.mawEscapes || 0) + (done === 'escaped' ? 1 : 0); }
      return true;
    }
    if (m.gHold && m.gHold.isPlayer) { /* 🖐️ v38f: holding YOU up high — main.js glues the player (and the camera) to the hand */
      m.gHoldT += dt; m.vel.x = 0; m.vel.z = 0;
      giantGround(m, dt);
      giantPose(m, dt, P, 0);
      place(m);
      giantHand(m, tmp3);
      api.holdPlayer?.(m, tmp3, m.gHoldT / GIGANTIC.playerHoldTime, dt);
      if (m.gHoldT >= GIGANTIC.playerHoldTime) { /* ...then THROWS you */
        m.gHold = null; m.gCd = GIGANTIC.grabCooldown;
        api.releasePlayer?.(m);
        ctx.hurt(m.dmg * GIGANTIC.throwDmg, m.pos.clone(), m, { knock: GIGANTIC.throwKnock, thrown: true }); audio.play('shove', { pos: m.pos }); ctx.shake(0.9);
        api.giantThrows = (api.giantThrows || 0) + 1;
      }
      return true;
    }
    if (m.gHold && m.gMaw) { /* 🗻 v41: a villager / helper sits INSIDE its maw (you can see it) — the saws grind (sparks, no gore) until it is knocked out */
      const v = m.gHold, MW = GIGANTIC.abilities.maw;
      m.gHoldT += dt; m.vel.x = 0; m.vel.z = 0;
      giantGround(m, dt);
      giantPose(m, dt, P, 0, { hold: 0, reach: 0, attack: 0.5 + Math.sin(m.t * 9) * 0.12 });
      place(m);
      mawPoint(m, tmp3);
      v.pos.set(tmp3.x, tmp3.y - 0.9, tmp3.z);
      v.held = 1;
      m.gTick = (m.gTick || 0) - dt;
      if (m.gTick <= 0) { m.gTick = 0.5; api.mawChew?.(m, v, tmp3); if (v.role) api.hurtVillager?.(v, m.dmg * MW.helperDps * 0.5, m); }
      const out = (v.role && v.down > 0) || m.gHoldT >= MW.helperHold || (!v.role && !api.preyOk?.(v) && api.preyOk);
      if (out) {
        const g = world.groundBelow(m.pos.x + Math.sin(m.yaw) * reachOf(m), m.pos.y + 2, m.pos.z + Math.cos(m.yaw) * reachOf(m));
        v.pos.set(m.pos.x + Math.sin(m.yaw) * reachOf(m), g ?? m.pos.y, m.pos.z + Math.cos(m.yaw) * reachOf(m));
        v.grabbedBy = null; v.held = 0;
        m.gHold = null; m.gMaw = false; m.prey = null; m.gCd = GIGANTIC.grabCooldown;
        audio.play('spinDown', { pos: m.pos });
        api.mawSpits = (api.mawSpits || 0) + 1;
        if (!(v.down > 0) && !(v.ko > 0)) api.onGiantSlam?.(v, m); /* knocked out for the long rest (never lost) */
      }
      return true;
    }
    if (m.gHold) { // 🖐️ holding a villager up high, shaking it...
      const v = m.gHold;
      m.gHoldT += dt; m.vel.x = 0; m.vel.z = 0;
      giantGround(m, dt);
      giantPose(m, dt, v.pos, 0);
      place(m);
      giantHand(m, tmp3);
      v.pos.set(tmp3.x, tmp3.y - 1.5, tmp3.z); /* the villager dangles under the hand */
      v.held = Math.min(1, m.gHoldT / GIGANTIC.holdTime);
      if (m.gHoldT >= GIGANTIC.holdTime) { // ...and SLAMS it down: knocked out for a long rest (no gore: it just poofs)
        const g = world.groundBelow(v.pos.x, v.pos.y, v.pos.z);
        v.pos.y = g ?? m.pos.y;
        v.grabbedBy = null; v.held = 0;
        m.gHold = null; m.prey = null; m.gCd = GIGANTIC.grabCooldown;
        fx.burst(v.pos.clone().setY(v.pos.y + 0.3), ['#8a7f70', '#5a5248', '#c8c0b0'], 26, 4, 0.14, 0.8, 10, { spread: 1.4 });
        audio.play('pound', { pos: v.pos }); audio.play('stomp', { pos: v.pos, vol: 1.2 });
        ctx.shake(Math.max(0.15, 1 - v.pos.distanceTo(P) / 30));
        api.giantSlamsDown = (api.giantSlamsDown || 0) + 1;
        api.onGiantSlam?.(v, m);
      }
      return true;
    }
    if (m.gReach > 0) { // the hand comes down (you can see it coming)...
      const tgt = m.gTarget === 'player' ? null : m.gTarget, at = tgt ? tgt.pos : P;
      m.gReach += dt; m.vel.x *= 0.5; m.vel.z *= 0.5;
      m.yaw = Math.atan2(at.x - m.pos.x, at.z - m.pos.z);
      giantGround(m, dt);
      if (m.gReach >= GIGANTIC.reachTime) { // ...and closes
        m.gReach = 0; m.gCd = GIGANTIC.grabCooldown * 0.6;
        const d = Math.hypot(at.x - m.pos.x, at.z - m.pos.z);
        if (!tgt) {
          if (!ctx.ignorePlayer && d < reachOf(m) + 0.8 && Math.abs(P.y - m.pos.y) < height(m) * 0.6) { if (api.holdPlayer) { const maw = !!api.wantMaw?.(m); m.gHold = { isPlayer: true, maw }; m.gHoldT = 0; m.gNextMaw = false; audio.voice(m.id, 'attack', m.pos, 1.2); audio.play('shove', { pos: P }); api.giantGrabs = (api.giantGrabs || 0) + 1; } else { ctx.hurt(m.dmg * GIGANTIC.throwDmg, m.pos.clone(), m, { knock: GIGANTIC.throwKnock, thrown: true }); audio.play('shove', { pos: m.pos }); ctx.shake(0.9); api.giantThrows = (api.giantThrows || 0) + 1; } }
          else audio.play('whoosh', { pos: m.pos });
        } else if (d < reachOf(m) + 1 && !tgt.grabbedBy && !(tgt.down > 0) && !(tgt.ko > 0) && api.preyOk?.(tgt) !== false) {
          m.gHold = tgt; m.gHoldT = 0; tgt.grabbedBy = m; m.gCd = GIGANTIC.grabCooldown; m.gMaw = !!api.wantMaw?.(m); m.gTick = 0; /* v41: Maw Spinner may put it in its maw */
          audio.voice(m.id, 'attack', m.pos, 1.2); audio.play('shove', { pos: tgt.pos });
          api.giantGrabs = (api.giantGrabs || 0) + 1;
        } else audio.play('whoosh', { pos: m.pos });
      }
      giantPose(m, dt, at, 0);
      place(m);
      return true;
    }
    if (api.giantAbility && !m.scripted && !(m.riseT > 0) && m.state !== 'emerge' && api.giantAbility(m, dt, ctx)) return true; /* 🗻 v41 boss powers (giantAbilities.js) */
    const v = m.prey;
    if (v && !m.scripted) { // 🏃 hunting a villager / helper that main.js picked
      if (v.grabbedBy || v.down > 0 || v.ko > 0) { m.prey = null; return false; }
      const d = Math.hypot(v.pos.x - m.pos.x, v.pos.z - m.pos.z);
      if (d > reachOf(m) - 0.6) walkToward(m, v.pos, m.def.speed * 1.1, dt); else { m.vel.x *= 0.5; m.vel.z *= 0.5; m.yaw = Math.atan2(v.pos.x - m.pos.x, v.pos.z - m.pos.z); }
      giantGround(m, dt);
      if (d < reachOf(m) && m.gCd <= 0 && Math.abs(v.pos.y - m.pos.y) < height(m) * 0.6) { m.gReach = 0.001; m.gTarget = v; audio.play('shoveWind', { pos: m.pos }); audio.voice(m.id, 'reveal', m.pos, 1); }
      const hs = Math.hypot(m.vel.x, m.vel.z);
      giantFeet(m, dt, ctx, hs);
      m.animSpeed = (m.animSpeed || 0) + (hs - (m.animSpeed || 0)) * Math.min(1, dt * 6);
      giantPose(m, dt, v.pos, m.animSpeed < 0.15 ? 0 : m.animSpeed);
      place(m);
      m.soundT -= dt;
      if (m.soundT <= 0) { m.soundT = 4 + Math.random() * 4; if (m.pos.distanceTo(P) < 50) audio.voice(m.id, 'chase', m.pos, 0.9); }
      return true;
    }
    return false;
  }

  // ---------- 🧠 v28 brain helpers ----------
  let pathBudget = PATH_BUDGET;
  const isLava = (x, y, z) => LAVA_NUMS.has(world.get(x, y, z));
  // a block a monster may break (same rules as the Knocker: never the One Block, Reinforced, workstations, defences or very hard rock)
  function breakable(x, y, z) {
    const n = world.get(x, y, z), nb = BLOCK_BY_NUM[n];
    return !!n && n !== B('oneBlock') && !nb.use && !nb.reinforced && !world.isReinforced(x, y, z) && !nb.defence && !nb.fluid && nb.hard < 90;
  }
  // can it walk in a straight line from a to b on level y? (checks its middle and both shoulders)
  function straightOk(ax, az, bx, bz, y, fireproof) {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    if (l < 0.05) return true;
    const px = -dz / l * 0.5, pz = dx / l * 0.5, steps = Math.ceil(l / 0.3);
    for (let i = 1; i <= steps; i++) {
      const x = ax + dx * i / steps, z = az + dz * i / steps;
      for (const k of [0, 1, -1]) { const cx = Math.floor(x + px * k), cz = Math.floor(z + pz * k); if (!standable(cx, y, cz) || (!fireproof && isLava(cx, y, cz))) return false; }
    }
    return true;
  }
  // a point at range `want` from you, stepped sideways round you (strafing). null = nowhere safe to go
  function orbit(m, P, distP, want, step, dt, flying) {
    m.strafeT = (m.strafeT ?? 0) - dt;
    if (m.strafeT <= 0) { m.strafeT = 1.8 + Math.random() * 2.2; m.strafeDir = -(m.strafeDir || (Math.random() < 0.5 ? 1 : -1)); }
    for (let tries = 0; tries < 2; tries++) {
      const a = Math.atan2(m.pos.z - P.z, m.pos.x - P.x) + m.strafeDir * step;
      const x = P.x + Math.cos(a) * want, z = P.z + Math.sin(a) * want;
      if (flying) return (m.orbitPt ||= V()).set(x, P.y, z);
      const g = world.groundBelow(x, m.pos.y + 2, z);
      if (g !== null && Math.abs(g - m.pos.y) < 2.5 && !isLava(Math.floor(x), g, Math.floor(z)) && !isLava(Math.floor(x), g - 1, Math.floor(z))) return (m.orbitPt ||= V()).set(x, g, z);
      m.strafeDir = -m.strafeDir; m.strafeT = 1.5; // edge or lava that way: go the other way round
    }
    return null;
  }
  // where to go: you (if it knows where you are), a flanking spot beside / behind you, your last-seen spot, or searching round it
  function think(m, P, distP, ctx, dt) {
    const def = m.def;
    if (OWN_SENSES(def)) return flank(m, P, distP, ctx);
    if (!m.lastSeen) { m.lastSeen = P.clone(); m.knows = true; m.lostT = 0; }
    m.senseT = (m.senseT ?? 0) - dt;
    if (m.senseT <= 0) {
      m.senseT = 0.3 + Math.random() * 0.1;
      const heard = ctx.noise > 0.3 && distP < 8 + ctx.noise * 30; // 👂 running, mining and shooting give you away
      const sees = !heard && distP < 48 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + Math.min(height(m) * 0.85, 3)), ctx.player.eye);
      const was = m.knows;
      m.knows = sees || heard || distP < 6 || !!def.flies; // flyers float above it all and always see you
      if (m.knows) {
        if (!was && m.lostT > 2.5 && distP < 30) { audio.voice(m.id, 'chase', m.pos, 0.9); api.refound = (api.refound || 0) + 1; } // found you again!
        m.lastSeen.copy(P); m.lostT = 0; m.searchT = 0; m.searchAt = null;
      }
    }
    if (m.knows) return flank(m, P, distP, ctx);
    m.lostT += dt;
    m.searching = true;
    const dl = Math.hypot(m.lastSeen.x - m.pos.x, m.lastSeen.z - m.pos.z);
    if (dl > 1.6 && !m.searchT) { m.searching = false; return m.lastSeen; } // first: hurry to where it last saw (or heard) you
    m.searchT = (m.searchT || 0) + dt; // then: look around there
    m.searchPick = (m.searchPick ?? 0) - dt;
    if (!m.searchAt || m.searchPick <= 0 || Math.hypot(m.searchAt.x - m.pos.x, m.searchAt.z - m.pos.z) < 1.2) {
      m.searchPick = 2.2;
      const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 4;
      const x = m.lastSeen.x + Math.cos(a) * r, z = m.lastSeen.z + Math.sin(a) * r, g = world.groundBelow(x, m.lastSeen.y + 2, z);
      (m.searchAt ||= V()).set(x, g !== null && Math.abs(g - m.lastSeen.y) < 3 ? g : m.lastSeen.y, z);
      if (g === null) m.searchAt.copy(m.lastSeen);
    }
    if (m.searchT > 3) { m.lastSeen.set(P.x + rand(-2, 2), P.y, P.z + rand(-2, 2)); m.searchT = 0; api.sniffs = (api.sniffs || 0) + 1; } // 👃 it sniffs out roughly where you went
    return m.searchAt;
  }
  // fan out: approach along a direction toward its own slot angle (so a group comes from several sides);
  // sneaky ones circle round to your BACK
  function flank(m, P, distP, ctx) {
    if (distP < 4.2) return P;
    let a;
    if (SNEAKY(m.def) && distP > 5) {
      const d = ctx.player.dir; a = Math.atan2(-d.z, -d.x);
      const cur = Math.atan2(m.pos.z - P.z, m.pos.x - P.x); let da = Math.atan2(Math.sin(a - cur), Math.cos(a - cur));
      a = cur + Math.max(-0.9, Math.min(0.9, da)); // work round toward your back, a bit at a time
    } else if (m.slotA != null) {
      const cur = Math.atan2(m.pos.z - P.z, m.pos.x - P.x); let da = Math.atan2(Math.sin(m.slotA - cur), Math.cos(m.slotA - cur));
      a = cur + Math.max(-1.2, Math.min(1.2, da)); // swing round toward its own side
    } else return P;
    const R = Math.min(SNEAKY(m.def) ? 7 : 6, distP * 0.7);
    const x = P.x + Math.cos(a) * R, z = P.z + Math.sin(a) * R;
    const g = world.groundBelow(x, P.y + 2, z);
    if (g === null || Math.abs(g - P.y) > 2 || (!m.def.fireproof && (isLava(Math.floor(x), g - 1, Math.floor(z)) || isLava(Math.floor(x), g, Math.floor(z))))) return P;
    return (m.flankPt ||= V()).set(x, g, z);
  }

  const api = {
    list,
    giantKit: { ground: (m, dt) => giantGround(m, dt), pose: (m, dt, at, sp, o) => giantPose(m, dt, at, sp, o), place: (m) => place(m), feet: (m, dt, ctx, hs) => giantFeet(m, dt, ctx, hs), walk: (m, at, sp, dt) => walkToward(m, at, sp, dt), hand: (m, out) => giantHand(m, out), maw: (m, out) => mawPoint(m, out), radius: (m) => radius(m), reachOf: (m) => reachOf(m) }, /* 🗻 v41 for giantAbilities.js */
    lights: [], // extra light spots (burning flares)
    spawn,
    count: () => list.filter((m) => m.alive && !m.guardian).length,
    clear() { for (const m of [...list]) remove(m); for (const pr of projectiles) scene.remove(pr.g); projectiles.length = 0; for (const p of inkPuddles) scene.remove(p.g); inkPuddles.length = 0; for (const p of wetPrints) { scene.remove(p.mesh); p.mesh.material.dispose(); } wetPrints.length = 0; api.flick = null; api.wobbleT = 0; },
    inkPuddles,
    canBeHuge,
    projectiles,
    findTreeTop: (P, a, b) => findTreeTop(P, a, b),
    twitchHead: (m) => twitchHead(m),
    // Ray vs. monster capsules. Returns nearest { monster, dist, headshot }.
    rayHit(o, d, maxD) {
      let best = null;
      for (const m of list) {
        if (!m.alive) continue;
        const r = radius(m) * 1.1, h = height(m);
        // closest approach between ray and vertical segment
        const ax = m.pos.x, az = m.pos.z;
        const ox = o.x - ax, oz = o.z - az;
        const a = d.x * d.x + d.z * d.z;
        let t = a > 1e-6 ? -(ox * d.x + oz * d.z) / a : 0;
        // sample a few t around the closest horizontal approach
        for (const tt of [t, t - r, t + r]) {
          if (tt < 0 || tt > maxD) continue;
          const px = o.x + d.x * tt, py = o.y + d.y * tt, pz = o.z + d.z * tt;
          const hd = Math.hypot(px - ax, pz - az);
          if (hd <= r && py >= m.pos.y - 0.1 && py <= m.pos.y + h) {
            if (!best || tt < best.dist) best = { monster: m, dist: tt, headshot: py > m.pos.y + h * 0.78 };
            break;
          }
        }
      }
      return best;
    },
    hurt(m, dmg, ctx) {
      if (!m.alive) return;
      if (api.dmgMul) dmg *= api.dmgMul(m); // 🦇 v27 Bloodhound: wounded monsters take more
      if (!Number.isFinite(m.hp)) m.hp = Number.isFinite(m.maxHp) ? m.maxHp : (m.def.hp || 20); // 🛡️ v38: never stuck at NaN health (= could never die)
      if (m.def.paperThin && m.edge > 0.5) dmg *= CARTOON.paperEdgeDamage; /* 📄 v43: edge-on, it is hard to hit properly */
      if (m.def.windUp && m.windPh === 'rewind') dmg *= CARTOON.windRewindDamage; /* 🎈 v43: winding its key = wide open */
      if (m.def.mirrors) { if (m.mirPh === 'stumble') dmg *= CARTOON.stumbleDamage; else if (m.mirPh !== 'charge') m.mirrorHit = true; } /* 🪞 v52: hit it = the mirror cracks; stumbling = wide open */
      if (!Number.isFinite(dmg)) return;
      m.hp -= dmg;
      m.hurtT = 0.12;
      if (m.id === 'mimic' && m.reveal < 1 && !m.revealing) { m.revealing = true; audio.voice('mimic', 'reveal', m.pos); }
      if (m.id === 'watcher') m.lookT += 0.4;
      if (m.id === 'copycat' && !m.revealing) { m.revealing = true; audio.voice('copycat', 'reveal', m.pos); }
      if (m.id === 'mimic' && !m.raged && m.hp < m.maxHp * 0.5) { m.raged = true; m.dmg *= 1.3; audio.voice('mimic', 'rage', m.pos); } // 😡 enraged: rising shriek
      if (m.def.blind) { m.heard = null; m.huntT = 3; m.hearHurt = true; }
      if (m.def.neutral && !m.angry) { m.angry = true; audio.voice(m.id, 'chase', m.pos); } // 🐗 you made it angry
      if (m.hp <= 0) kill(m, ctx);
    },
    killAll(ctx, filter = () => true) { for (const m of list) if (m.alive && filter(m)) kill(m, ctx, false); },
    // quietly disappear (a sighting that vanishes) — no reward, no crumble burst
    vanish(m, puff = true) { if (!m.alive) return; m.alive = false; m.dying = 0.35; if (puff) fx.burst(m.pos.clone().setY(m.pos.y + height(m) * 0.6), ['#0b0a10', '#1b1726'], 10, 1, 0.12, 0.6, -1, { spread: 0.6, spreadY: height(m) * 0.5 }); },
    height: (m) => height(m),
    fadeAway(filter) { for (const m of list) if (m.alive && filter(m)) { m.alive = false; m.dying = 1.2; fx.crumble(m.pos, height(m)); } },

    // ctx: { player:{pos, eye, dir}, hurt(dmg, from), onKill, blood, night, shake(v) }
    update(dt, ctx) {
      const P = ctx.player.pos;
      pathBudget = PATH_BUDGET;
      updateProjectiles(dt, ctx);
      updatePuddles(dt, ctx);
      updatePrints(dt);
      if (api.wobbleT > 0) api.wobbleT -= dt; /* 🦆 v52 honk wobble */
      api.filmNear = 0;
      // 🎟️ v43 film flicker (Mister Matinee): one shared soft dip of the screen, never closer than flickerMinGap apart (no strobe)
      const FL = (api.flick ||= { t: -1, gap: 0 });
      FL.gap = Math.max(0, FL.gap - dt);
      if (FL.t >= 0) { FL.t += dt; if (FL.t > CARTOON.flickerTime) FL.t = -1; }
      let staticLevel = 0, glitchLevel = 0, warpLevel = 0, listenerNear = false, chillLevel = 0;
      // v18: monsters keep a little personal space (no stacking into one pile)
      const alive = list.filter((m) => m.alive && !m.buried && !m.hanging && !m.frozen);
      for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i], b = alive[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz, R = radius(a) + radius(b) + 0.6;
        if (d2 > R * R || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), push = (R - d) / R * 3 * dt, nx = dx / d, nz = dz / d;
        const okAt = (m, x, z) => !world.solid(Math.floor(x), Math.floor(m.pos.y + 0.5), Math.floor(z));
        if (okAt(a, a.pos.x - nx * push, a.pos.z - nz * push)) { a.pos.x -= nx * push; a.pos.z -= nz * push; }
        if (okAt(b, b.pos.x + nx * push, b.pos.z + nz * push)) { b.pos.x += nx * push; b.pos.z += nz * push; }
      }
      // 🧠 v28 flanking: chasers fan out around you (spread angles), instead of walking up in a single line
      api.flankT = (api.flankT ?? 0) - dt;
      if (api.flankT <= 0) {
        api.flankT = 0.4;
        const ch = alive.filter((m) => !m.scripted && !m.guardian && !m.prey && !m.amb && !m.def.teleports && !OWN_SENSES(m.def) && Math.hypot(m.pos.x - P.x, m.pos.z - P.z) < 30);
        const n = ch.length, spread = n > 1 ? Math.min(1.6, (Math.PI * 2) / n) : 0;
        let sx = 0, sz = 0; for (const m of ch) { const l = Math.hypot(m.pos.x - P.x, m.pos.z - P.z) || 1; sx += (m.pos.x - P.x) / l; sz += (m.pos.z - P.z) / l; }
        const mid = Math.atan2(sz, sx), rel = (m) => { const a = Math.atan2(m.pos.z - P.z, m.pos.x - P.x) - mid; return Math.atan2(Math.sin(a), Math.cos(a)); };
        ch.sort((a, b) => rel(a) - rel(b)); // left to right as seen from you, so nobody has to cross over
        for (const m of alive) m.slotA = null;
        if (n > 1) ch.forEach((m, i) => (m.slotA = mid + (i - (n - 1) / 2) * spread)); // each one gets its own side of you
      }
      for (const m of [...list]) {
        m.t += dt;
        if (!m.alive) {
          m.dying -= dt;
          m.model.group.scale.setScalar(m.scale * Math.max(0.01, m.dying / 0.6));
          m.model.group.position.y += dt * 0.6;
          if (m.dying <= 0) remove(m);
          continue;
        }
        const def = m.def;
        // v18: rising up out of the ground (no popping in)
        if (m.riseT > 0) {
          m.riseT -= dt;
          m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: m.reveal, alert: true });
          place(m);
          m.model.group.position.y -= Math.max(0, m.riseT) / 1.3 * height(m) * 1.05;
          if (Math.random() < dt * 14) fx.burst(m.pos.clone().setY(m.pos.y + 0.1), ['#3a2e24', '#22201c', '#5a4a3a'], 2, 1.4, 0.08, 0.6, 6, { spread: radius(m) * 1.5 });
          continue;
        }
        // 🔥 burning (Incendiary Mag): damage over time + little flames
        if (m.burnT > 0) {
          m.burnT -= dt;
          if (Math.random() < dt * 14) fx.burst(m.pos.clone().setY(m.pos.y + height(m) * (0.3 + Math.random() * 0.6)), ['#ff8a2a', '#ffd27a', '#ff4a1a'], 1, 0.5, 0.09, 0.45, -3, { spread: radius(m) });
          if (ctx.hurtMonster) ctx.hurtMonster(m, (m.burnDps || 2.5) * dt); else api.hurt(m, (m.burnDps || 2.5) * dt, ctx); // v28 fix: the Incendiary Mag fire now really hurts
          if (!m.alive) continue;
        }
        // 😱 v39 GIGANTIC: grabbing / hunting villagers is its own little state machine
        if (def.gigantic && !m.guardian && giantStep(m, dt, ctx)) continue;
        if (m.amb && api.ambushStep && api.ambushStep(m, dt, ctx)) continue; /* 🫣 v48 sneaking up on / grabbing a villager (ambush.js) */
        // 🧟 v20: hunting a villager (main.js picks the prey) — walk at it, lunge, hit
        if (m.prey) {
          const v = m.prey, d = Math.hypot(v.pos.x - m.pos.x, v.pos.z - m.pos.z);
          m.attackCd = (m.attackCd || 0) - dt;
          if (d > 1.3) walkToward(m, v.pos, def.speed * 1.25, dt); else { m.vel.x *= 0.5; m.vel.z *= 0.5; }
          m.vel.y -= 24 * dt;
          { const r = world.moveBox(m.pos, m.vel, dt, radius(m), height(m), 1.05); if ((r.hitX || r.hitZ) && r.onGround) m.vel.y = 7; }
          m.yaw = Math.atan2(v.pos.x - m.pos.x, v.pos.z - m.pos.z);
          if (d < 1.6 && m.attackCd <= 0) { m.attackCd = 1.2; m.attackT = 0.5; audio.play('lunge', { pos: m.pos }); api.hurtVillager?.(v, m.dmg, m); }
          if (m.attackT > 0) m.attackT -= dt;
          m.model.update(dt, { speed: d > 1.3 ? 1 : 0, attack: m.attackT > 0 ? 1 - m.attackT / 0.5 : 0, time: m.t, reveal: m.reveal, alert: true });
          place(m);
          continue;
        }
        const toP = tmp2.subVectors(P, m.pos);
        const distP = Math.hypot(toP.x, toP.z);
        const dy = P.y - m.pos.y;
        let speed = def.speed * (m.speedMul || 1) * (m.evoSpeed || 1); /* v41: toon monsters are a bit faster · 🧬 v46 evolved ones too */
        let wantAttack = distP < radius(m) + (def.teleports ? 2.2 : 1.1) && Math.abs(dy) < height(m) + 0.5;
        let target = P;
        if (ctx.ignorePlayer && !m.guardian) { // 🎨 creative: monsters wander and leave you alone
          wantAttack = false;
          if (!m.wander || m.pos.distanceTo(m.wander) < 0.8 || Math.random() < dt * 0.2) m.wander = m.pos.clone().add(tmp.set(Math.random() * 10 - 5, 0, Math.random() * 10 - 5));
          target = m.wander;
        }

        // 🎶 v49B The Listener: when it shows up, an old crackly record starts playing from it (3D, follows it), then quiet for a while
        if (m.id === 'listener') {
          m.recordCd = (m.recordCd ?? 0) - dt;
          if (m.recordCd <= 0 && m.t > 0.8 && distP < LISTENER_RECORD.range) { m.recordCd = LISTENER_RECORD.gap; m.record = audio.playRecord(m, 1); api.records = (api.records || 0) + 1; }
          m.model.music = m.record?.playing() ? 1 : 0;
        }
        // ----- guardians stay near home -----
        if (m.guardian && m.home) {
          const fromHome = Math.hypot(P.x - m.home.x, P.z - m.home.z);
          if (fromHome > 9 || Math.abs(P.y - m.home.y) > 6) { target = m.home; wantAttack = false; }
          speed = Math.max(def.speed, 2.5) * 0.8;
          if (def.teleports) speed = 2.5;
        }

        // ----- 👁️ scripted sighting (encounters.js): stands still and stares at you, no attacks -----
        if (m.scripted) {
          m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
          if (m.scriptWalk) { m.pos.x += Math.sin(m.yaw) * -0.4 * dt; m.pos.z += Math.cos(m.yaw) * -0.4 * dt; } // the Mimic walks backwards, wrong
          if (m.perchAt) m.pos.set(m.perchAt.x + 0.5, m.perchAt.top, m.perchAt.z + 0.5);
          m.model.update(def.angel ? 0 : dt * 0.6, { speed: m.scriptWalk ? 0.6 : 0, attack: 0, time: m.t, reveal: m.reveal, alert: true });
          if (m.twitchVis) { twitchHead(m); m.clickT = (m.clickT ?? 0) - dt; if (m.clickT <= 0) { m.clickT = 0.25 + Math.random() * 0.35; audio.play('twitch', { pos: m.pos, vol: 0.8 }); } }
          place(m);
          continue;
        }
        // ----- 🪝 Rafter Hanger: hangs under a block, snatches you when you walk beneath -----
        if (m.hanging) {
          const A = m.hanging;
          if (!world.solid(A.x, A.y, A.z)) { m.alive = false; m.dying = 1; fx.crumble(m.pos, height(m)); audio.play('vanish', { pos: m.pos }); continue; }
          const under = Math.hypot(P.x - (A.x + 0.5), P.z - (A.z + 0.5)) < 1.7 && P.y < A.y && P.y > A.y - 5;
          m.attackCd -= dt;
          if (under && m.attackCd <= 0) { m.attackCd = 1.4; m.attackT = 0.6; ctx.hurt(m.dmg, m.pos, m); audio.play('lunge', { pos: m.pos }); }
          if (m.attackT > 0) m.attackT -= dt;
          m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
          m.model.update(dt, { speed: 0, attack: m.attackT > 0 ? 1 - m.attackT / 0.6 : 0, time: m.t, reveal: 1, alert: distP < 5 });
          place(m);
          continue;
        }
        // ----- emerge from the void -----
        if (m.state === 'emerge') {
          const L = m.landing;
          tmp.subVectors(L, m.pos);
          const d = tmp.length();
          if (d < 0.6) { m.state = 'walk'; m.vel.set(0, 0, 0); }
          else {
            tmp.divideScalar(d);
            m.pos.addScaledVector(tmp, Math.min(d, dt * 5));
            m.yaw = Math.atan2(toP.x, toP.z);
          }
          m.model.update(dt, { speed: 1, attack: 0, time: m.t, reveal: m.reveal, alert: false });
          place(m);
          continue;
        }

        // ----- 😵 spotted twitch: stands still, head twitching + clicking, until you move your camera — THEN it acts -----
        if (def.spotTwitch && !m.guardian) {
          m.twitchCd = (m.twitchCd ?? 1) - dt;
          if (!m.twitching && m.twitchCd <= 0 && distP < 32 && seenBy(m, ctx, 0.95, 32)) {
            m.twitching = { dir: ctx.player.dir.clone(), t: 0, clickT: 0 };
            api.twitches = (api.twitches || 0) + 1;
          }
          if (m.twitching) {
            const tw = m.twitching;
            tw.t += dt;
            tw.clickT -= dt;
            if (tw.clickT <= 0) { tw.clickT = 0.22 + Math.random() * 0.35; audio.play('twitch', { pos: m.pos }); }
            const moved = ctx.player.dir.dot(tw.dir) < Math.cos(TWITCH.cameraMoveDeg * Math.PI / 180);
            if (moved || tw.t > TWITCH.maxSeconds) { m.twitching = null; m.twitchCd = TWITCH.cooldown; afterTwitch(m, P, distP, ctx); }
            else {
              m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
              m.vel.set(0, 0, 0);
              m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: m.reveal, alert: true });
              twitchHead(m);
              place(m);
              continue;
            }
          }
        }
        // ----- 🪨 Stone-Lurker: digs under the island toward you. THUD... THUD.. THUD. THUD — then it bursts out -----
        if (m.buried) {
          m.model.group.visible = false;
          m.burstWait = Math.max(0, (m.burstWait || 0) - dt);
          tmp.set(P.x - m.pos.x, 0, P.z - m.pos.z);
          const dd = tmp.length();
          if (dd > 0.1) m.pos.addScaledVector(tmp.divideScalar(dd), Math.min(dd, def.speed * 0.9 * dt));
          m.pos.y = P.y - 4;
          m.thudT -= dt;
          if (m.thudT <= 0) {
            m.thudT = Math.max(0.22, Math.min(2.4, distP / 10));
            audio.voice(m.id, 'idle', tmp4.set(m.pos.x, P.y - 1, m.pos.z), 1);
            ctx.shake(0.35 * Math.max(0, 1 - distP / 30));
          }
          if (distP < 3.2 && m.burstWait <= 0) burstOut(m, P, ctx);
          place(m);
          continue;
        }
        if (m.burstT > 0) { m.burstT -= dt; m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: 1, alert: true, burst: Math.min(1, m.burstT * 1.5) }); m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); place(m); continue; }
        // ----- 🌲 Timber-Stalker: sits on a tree. Look at it and it rips the tree out and throws it at you -----
        if (def.perches && m.throwReady && !m.guardian) {
          m.perchWait = (m.perchWait ?? 0) + dt;
          const spotted = seenBy(m, ctx, 0.9, 45);
          if (m.perchAt) { m.pos.set(m.perchAt.x + 0.5, m.perchAt.top, m.perchAt.z + 0.5); m.vel.set(0, 0, 0); }
          if (spotted || m.perchWait > 10 || (!m.perchAt && distP < 16)) {
            m.throwReady = false;
            m.attackT = 0.8;
            audio.voice(m.id, 'reveal', m.pos, 1.1);
            const from = m.pos.clone().setY(m.pos.y + height(m) * 0.85);
            if (m.perchAt) { const r = ripTree(m.perchAt.x, m.perchAt.top - 1, m.perchAt.z, ctx); audio.play('treeRip', { pos: m.pos }); throwTree(m, from, P, ctx, r.n > 3); m.perchAt = null; }
            else throwTree(m, from, P, ctx, false); // no tree around: it throws a log it carried
            api.throws = (api.throws || 0) + 1;
            ctx.shake(0.5);
          } else if (m.perchAt) {
            m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
            m.model.update(dt, { speed: 0, attack: 0, time: m.t, reveal: 1, alert: distP < 30 });
            m.rustleT = (m.rustleT ?? 1) - dt;
            if (m.rustleT <= 0) { m.rustleT = 2 + Math.random() * 3; audio.voice(m.id, 'idle', m.pos, 0.8); }
            place(m);
            continue;
          }
        }

        // ----- per-type behaviour -----
        // 🪟 v49C Window Watcher: peeks at you from windows / door gaps / trees / corners → spotted = jump scare → CHARGE with
        // the longest arms ever (windowWatcher.js)
        if (def.peeks && !m.guardian) {
          const r = wwStep(m, dt, ctx, wwK);
          if (r.handled) { place(m); continue; }
          if (r.speed !== undefined) speed = r.speed;
          if (r.target) target = r.target;
          if (r.noAttack) wantAttack = false;
        }
        // 🫁 The Breath Behind: it wants to be BEHIND you. Look at it and it slips away... and breathes behind you again
        if (def.behind && !m.guardian) {
          const seen = seenBy(m, ctx, 0.78, 30);
          if (seen && m.slips < 3) {
            m.seenT += dt; speed = 0; wantAttack = wantAttack && distP < 1.4;
            if (m.seenT > 0.9) {
              const back = tmp.set(-ctx.player.dir.x, 0, -ctx.player.dir.z).normalize();
              const bx = P.x + back.x * 3, bz = P.z + back.z * 3;
              const g = world.groundBelow(bx, P.y + 2, bz);
              m.seenT = 0; m.slips++;
              fx.burst(m.pos.clone().setY(m.pos.y + 1), ['#0b0a10', '#1b1726'], 10, 1, 0.12, 0.6, -1, { spread: 0.5, spreadY: 0.8 });
              if (g !== null && Math.abs(g - P.y) < 3) m.pos.set(bx, g, bz); else teleport(m, P, 4);
              m.attackCd = 0.6;
              audio.voice(m.id, 'idle', m.pos.clone().setY(m.pos.y + 1.6), 1.2);
            }
          } else {
            m.seenT = 0;
            if (m.slips < 3) speed = def.speed * 1.2;
            m.breathT = (m.breathT ?? 0) - dt;
            if (m.breathT <= 0 && distP < 12) { m.breathT = 2.2 + Math.random(); audio.voice(m.id, 'idle', m.pos.clone().setY(m.pos.y + 1.6), 0.9); }
          }
        }
        // 🦜 The Parroted: copies sounds (moo, cluck, steps, gunshots, doors, villagers)... slightly wrong
        if (def.parrots) {
          m.parrotT = (m.parrotT ?? 3) - dt;
          if (m.parrotT <= 0 && distP < 45) { m.parrotT = 4 + Math.random() * 5; m.singT = 1.3; audio.voice(m.id, 'idle', m.pos, 1); }
          if (distP > 9 && distP < 30 && !m.charging) speed *= 0.55; // lurks, letting the noise lure you in
          else if (distP <= 9) m.charging = true;
        }
        m.singT = Math.max(0, (m.singT || 0) - dt);
        // 🧹 The Sweeping Angel: can only move while you are NOT looking
        if (def.angel) {
          const seen = seenBy(m, ctx, 0.6, 70);
          if (seen) {
            speed = 0; wantAttack = false; m.frozen = true; m.vel.x = 0; m.vel.z = 0;
            if (m.movedSince > 0.8) { audio.voice(m.id, 'idle', m.pos, 1); m.movedSince = 0; } // stone scraping when you look back
          } else { m.frozen = false; speed = def.speed; m.movedSince += Math.hypot(m.vel.x, m.vel.z) * dt; }
        }
        // ☀️ Rotwalkers + Bonebows burn in sunlight (unless something is over their head)
        if (def.burns && ctx.daylight) {
          let covered = false;
          for (let y = Math.floor(m.pos.y) + 2; y < Math.floor(m.pos.y) + 24 && !covered; y++) if (world.solid(Math.floor(m.pos.x), y, Math.floor(m.pos.z))) covered = true;
          if (!covered) {
            m.sunT = (m.sunT || 0) + dt; /* v38 fix: its own timer — sharing burnT (Incendiary fire) with no burnDps made the damage NaN = an unkillable zombie */
            if (Math.random() < dt * 8) fx.burst(m.pos.clone().setY(m.pos.y + height(m) * 0.6), ['#ff9a3a', '#3a3a3a', '#ffd23a'], 3, 1, 0.08, 0.5, -2, { spread: 0.3 });
            if (m.sunT > 3) { api.hurt(m, 9999, ctx); continue; }
          } else m.sunT = 0;
        }
        // 🔥 v14b Cinder Wraith / Weeper: keep their distance and throw fireballs
        if (def.fireballs) {
          const sees = distP < 26 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1), ctx.player.eye);
          wantAttack = false;
          const [near, far] = def.keepAway || [6, 16];
          if (distP < near) target = tmp3.set(m.pos.x * 2 - P.x, P.y, m.pos.z * 2 - P.z).clone();
          else if (sees && distP < far) { const o = orbit(m, P, distP, (near + far) / 2, 0.45, dt, true); if (o) { target = o; speed = def.speed * 0.6; } else speed = 0.5; m.faceP = true; } // v28: drifts sideways round you while it shoots
          m.shotCd = (m.shotCd ?? 2) - dt;
          if (sees && distP < far + 6 && m.shotCd <= 0) { m.shotCd = (def.fireEvery || 2.4) * (0.8 + Math.random() * 0.4); m.attackT = 0.6; shootFire(m, m.pos.clone().setY(m.pos.y + height(m) * 0.55), P, ctx, !!def.bigFire); }
        }
        // 🐗 Charhog: leaves you alone until you hurt it
        if (def.neutral && !m.angry) {
          wantAttack = false; speed *= 0.35;
          if (!m.wander || m.pos.distanceTo(m.wander) < 0.8 || Math.random() < dt * 0.2) m.wander = m.pos.clone().add(tmp.set(Math.random() * 10 - 5, 0, Math.random() * 10 - 5));
          target = m.wander;
        }
        // 🏹 Bonebow: keeps its distance and shoots
        // v28: it STRAFES — side-steps around you at its favourite range, switching direction now and then, and
        // walks to a spot where it can see you when you hide (it remembers where you were)
        if (def.archer) {
          m.arSeeT = (m.arSeeT ?? 0) - dt;
          if (m.arSeeT <= 0) { m.arSeeT = 0.25; m.arSees = distP < 22 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1.5), ctx.player.eye); if (m.arSees) (m.lastSeen ||= V()).copy(P); }
          const sees = m.arSees;
          wantAttack = false;
          if (sees && distP < 20) {
            const o = orbit(m, P, distP, distP < 10 ? distP + 4 : distP > 16 ? distP - 3 : distP + 0.8, 0.55, dt); // likes about 10–16 m
            if (o) { target = o; speed = def.speed * 0.85; } else speed = 0;
            m.faceP = true;
          } else if (m.lastSeen && !ctx.ignorePlayer) target = m.lastSeen; // go look for a clear shot
          m.shotCd = (m.shotCd ?? 1.5) - dt;
          if (sees && distP < 18 && m.shotCd <= 0) { m.shotCd = 1.8 + Math.random() * 0.8; m.attackT = 0.6; shootArrow(m, m.pos.clone().setY(m.pos.y + 1.45), P, ctx); }
          m.aiming = sees && distP < 18;
        }
        // 🌿 Treeper: sneaks up silently, hisses, then bursts (blowing up blocks)
        if (def.explodes) {
          if (!m.fuse && distP < 2.6 && Math.abs(dy) < 2 && world.clearLine(m.pos.clone().setY(m.pos.y + 1), P.clone().setY(P.y + 1))) { m.fuse = 0.001; /* v20: not through a wall */ audio.voice(m.id, 'attack', m.pos, 1.2); }
          if (m.fuse) {
            speed = 0; wantAttack = false;
            m.fuse += dt;
            if (distP > 5.5) m.fuse = 0; // you got away: it calms down
            else if (m.fuse >= 1.5) { explode(m, ctx); continue; }
          }
          wantAttack = false;
        }
        if (m.stunT > 0) { m.stunT -= dt; speed *= m.stunMul ?? 0.3; } // 🔦 v27 Watchman beam: dazzled for a moment
        // 🛡️ Barbed Wire (in it: slowed + hurt) / Barbed Fence (touching it: hurt)
        {
          const fx0 = Math.floor(m.pos.x), fy0 = Math.floor(m.pos.y), fz0 = Math.floor(m.pos.z);
          const here = world.get(fx0, fy0, fz0);
          if (here === B('barbedWire') || world.get(fx0, fy0 + 1, fz0) === B('barbedWire')) { speed *= DEFENCE.barbedSlow; api.hurt(m, DEFENCE.barbedDps * dt, ctx); if (Math.random() < dt * 3) fx.sparks?.(m.pos.clone().setY(m.pos.y + 0.5)); api.wireHits = (api.wireHits || 0) + dt; }
          m.fenceT = (m.fenceT || 0) - dt;
          if (m.fenceT <= 0) {
            m.fenceT = 0.5;
            const r = Math.ceil(radius(m) + 0.3);
            outer: for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) for (const yy of [fy0, fy0 + 1]) if (world.get(fx0 + a, yy, fz0 + c) === B('barbedFence') && Math.hypot(fx0 + a + 0.5 - m.pos.x, fz0 + c + 0.5 - m.pos.z) < radius(m) + 0.85) { api.hurt(m, DEFENCE.fenceDps * 0.5, ctx); api.fenceHits = (api.fenceHits || 0) + 1; break outer; }
          }
          if (!m.alive) continue;
        }
        // 🐀 Rat Mimicer: a little rat until you get close
        if (def.ratDisguise && !m.guardian) {
          if (!m.revealing && distP < 4.5) { m.revealing = true; audio.voice(m.id, 'reveal', m.pos); ctx.shake(0.3); }
          if (m.revealing) m.reveal = Math.min(1, m.reveal + dt * 1.6);
          if (m.reveal < 1) { speed = 1.6; wantAttack = false; m.wander = m.wander && m.pos.distanceTo(m.wander) > 0.5 ? m.wander : m.pos.clone().add(tmp.set(Math.random() * 4 - 2, 0, Math.random() * 4 - 2)); target = m.wander; }
        }
        // 🎶 The Whistler: the closer it is, the QUIETER its whistle
        if (def.whistles) {
          m.whT = (m.whT ?? 1) - dt;
          if (m.whT <= 0 && distP < 50) { m.whT = 2.5 + Math.random() * 2; audio.voice(m.id, 'idle', m.pos, Math.max(0.12, Math.min(1, (distP - 3) / 22))); }
        }
        // 🌾 The Harvester: fastest in grass, fields and crops
        if (def.fields) {
          const under = BLOCK_BY_NUM[world.get(Math.floor(m.pos.x), Math.floor(m.pos.y) - 1, Math.floor(m.pos.z))]?.id || '';
          if (/Turf|farmland|Crop|loam/.test(under)) speed *= 1.4;
        }
        // ----- 😱 v26 monsters -----
        // 🔔 The Bellmast: CLANGS from far away, and sees you from very far (then strides straight at you)
        if (def.bellmast) {
          m.clangT = (m.clangT ?? 2 + Math.random() * 3) - dt;
          if (m.clangT <= 0 && distP < 90) { m.clangT = 6 + Math.random() * 4; const far = distP > 22; audio.voice(m.id, far ? 'warn' : 'idle', tmp4.copy(m.pos).setY(m.pos.y + height(m) * 0.85), far ? 1 : 0.9); }
          m.seeT = (m.seeT ?? 0) - dt;
          if (m.seeT <= 0) {
            m.seeT = 0.5;
            const sees = distP < 70 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + Math.min(height(m) * 0.85, 7)), ctx.player.eye);
            if (sees && !(m.spotted > 0)) { audio.voice(m.id, 'chase', m.pos, 1.1); ctx.shake(0.2); api.bellSpots = (api.bellSpots || 0) + 1; }
            m.spotted = sees ? 6 : Math.max(0, (m.spotted || 0) - 0.5);
          }
          if (!(m.spotted > 0) && !m.guardian) speed *= 0.55; // hasn't seen you: a slow wander your way
        }
        // 🖤 Smudgegrin: its arms STRETCH out and grab you from a distance, pulling you in
        if (def.grabs && !m.guardian) {
          m.grabCd = (m.grabCd ?? 2) - dt;
          if (m.grabT > 0) {
            m.grabT -= dt; speed = 0; wantAttack = false;
            m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
            if (!m.grabbed && m.grabT < GRAB_TIME * 0.2) { // the arms snap out
              m.grabbed = true;
              if (distP < 8.5 && Math.abs(dy) < 3 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1.6), ctx.player.eye)) {
                ctx.hurt(m.dmg * 0.4, m.pos.clone(), m, { pull: true, knock: 1.4 });
                audio.voice(m.id, 'attack', m.pos, 1);
                api.grabs = (api.grabs || 0) + 1;
              }
            }
          } else if (m.grabCd <= 0 && distP > 2.8 && distP < 8 && Math.abs(dy) < 2.5 && m.reveal >= 1 && !ctx.ignorePlayer && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1.6), ctx.player.eye)) {
            m.grabT = GRAB_TIME; m.grabbed = false; m.grabCd = 4 + Math.random() * 2;
            audio.play('shoveWind', { pos: m.pos });
          }
        }
        // 🕷️ Stiltskull: very fast out in the open, slower under trees and roofs
        if (def.openGround) {
          m.openT = (m.openT ?? 0) - dt;
          if (m.openT <= 0) { m.openT = 0.5; let roof = false; const x = Math.floor(m.pos.x), z = Math.floor(m.pos.z); for (let y = Math.floor(m.pos.y) + 1; y < Math.floor(m.pos.y) + 12 && !roof; y++) if (world.solid(x, y, z)) roof = true; m.open = !roof; }
          speed *= m.open ? 1.55 : 0.7;
        }
        // 🟢 The Grinning Reed: stands still while you watch it, creeps closer when you look away... then SPRINTS when close
        if (def.reed && !m.guardian) {
          if (m.sprintT > 0) { m.sprintT -= dt; speed = def.speed; m.frozen = false; } // once it runs, looking at it won't stop it
          else if (seenBy(m, ctx, 0.72, 60)) { speed = 0; wantAttack = false; m.frozen = true; m.vel.x = 0; m.vel.z = 0; }
          else {
            m.frozen = false; speed = 1.9;
            if (distP < 8 && m.reveal >= 1 && !ctx.ignorePlayer) { m.sprintT = 3.5; audio.voice(m.id, 'reveal', m.pos, 1); ctx.shake(0.25); api.reedSprints = (api.reedSprints || 0) + 1; }
          }
        }
        // 😈 Red Stilt: drops onto all fours when it chases you
        if (def.allFours) {
          const want = !m.frozen && distP < 24 && distP > 1.8 && !(m.attackT > 0) && m.reveal >= 1 && !ctx.ignorePlayer;
          m.onFours = want || (m.onFours && distP < 26 && distP > 1.4 && !(m.attackT > 0));
          if (m.onFours) speed *= 1.75;
        }
        // 🐐 The Stilt Ram: keeps its distance and STARES. Stare back too long (or come close) → stamp, head down, CHARGE
        if (def.ramStare && !m.guardian) {
          wantAttack = false;
          if (m.ramCharge > 0) {
            m.ramCharge -= dt; speed = 0;
            m.vel.x = m.ramDir.x * RAM.speed; m.vel.z = m.ramDir.z * RAM.speed; m.yaw = Math.atan2(m.ramDir.x, m.ramDir.z);
            if (!m.ramHit && distP < radius(m) + 1.4 && Math.abs(dy) < 2.5) {
              m.ramHit = true; m.ramCharge = Math.min(m.ramCharge, 0.25);
              ctx.hurt(m.dmg, m.pos.clone(), m, { shove: true, knock: RAM.knock });
              audio.play('shove', { pos: m.pos }); audio.voice(m.id, 'attack', m.pos, 1); ctx.shake(0.9);
              api.rams = (api.rams || 0) + 1;
            }
            if (m.ramCharge <= 0) m.ramRest = RAM.rest;
          } else if (m.ramWind > 0) {
            m.ramWind -= dt; speed = 0; m.vel.x = 0; m.vel.z = 0;
            m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
            if (m.ramWind <= 0) { m.ramDir = new THREE.Vector3(P.x - m.pos.x, 0, P.z - m.pos.z).normalize(); m.ramCharge = Math.min(2.6, distP / RAM.speed + 0.7); m.ramHit = false; audio.voice(m.id, 'chase', m.pos, 1.1); }
          } else if (m.ramRest > 0) { m.ramRest -= dt; speed = 0; }
          else {
            const stared = seenBy(m, ctx, 0.93, 70);
            m.stareT = stared ? (m.stareT || 0) + dt : Math.max(0, (m.stareT || 0) - dt * 0.5);
            m.ignoredT = stared ? 0 : (m.ignoredT || 0) + dt;
            if (distP < 12) target = tmp3.set(m.pos.x * 2 - P.x, m.pos.y, m.pos.z * 2 - P.z).clone(); // backs away to stare from further off
            else if (distP < 26) { speed = 0; m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); }
            if (!ctx.ignorePlayer && m.reveal >= 1 && (m.stareT > RAM.stareSeconds || distP < 6 || m.ignoredT > 14)) {
              m.ramWind = RAM.windup; m.stareT = 0; m.ignoredT = 0;
              audio.voice(m.id, 'reveal', m.pos, 1); ctx.shake(0.3);
            }
          }
        }
        // ----- 😱 v28 monsters -----
        // 🐕 Christmas Hound: sniffs along your footprints (faster than the Trailkeeper) — once it sees you, it RUNS
        m.sniffing = false;
        if (def.scentTracker && !m.guardian && ctx.trail && !ctx.ignorePlayer) {
          m.scSeeT = (m.scSeeT ?? 0) - dt;
          if (m.scSeeT <= 0) { m.scSeeT = 0.3; m.scSees = distP < 32 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1.2), ctx.player.eye); }
          if (!m.scSees && distP > 6 && ctx.trail.length) {
            if (m.trailId == null) { let best = null, bd = 1e9; for (const tp of ctx.trail) { const d = Math.hypot(tp.p.x - m.pos.x, tp.p.z - m.pos.z); if (d < bd) { bd = d; best = tp; } } m.trailId = best.id - 1; } // picks up your scent where it is closest
            const next = ctx.trail.find((tp) => tp.id > m.trailId);
            if (next) { target = next.p; m.sniffing = true; speed *= V28.houndSniffSpeed; if (Math.hypot(next.p.x - m.pos.x, next.p.z - m.pos.z) < 1.4) m.trailId = next.id; }
          } else if (m.scSees) { speed *= V28.houndRunSpeed; m.trailId = null; }
        }
        // 🎅 Santa Krampus: STOMPS when you're close, throws "naughty" coal when you're far, and swings its sack to pull you in
        if (def.krampus && !m.guardian && !ctx.ignorePlayer) {
          m.krStompCd = (m.krStompCd ?? 2) - dt; m.krThrowCd = (m.krThrowCd ?? 3) - dt; m.krGrabCd = (m.krGrabCd ?? 5) - dt;
          const busy = m.krStomp > 0 || m.krThrow > 0 || m.krGrab > 0;
          if (!busy) {
            const sees = () => world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 3.2), ctx.player.eye);
            if (m.krStompCd <= 0 && distP < 6.5 && Math.abs(dy) < 3) { m.krStomp = 0.001; m.krHit = false; audio.play('shoveWind', { pos: m.pos }); }
            else if (m.krGrabCd <= 0 && distP > 3 && distP < 9 && Math.abs(dy) < 3 && sees()) { m.krGrab = 0.001; m.krHit = false; audio.voice(m.id, 'reveal', m.pos, 1); }
            else if (m.krThrowCd <= 0 && distP > 7 && distP < 26 && sees()) { m.krThrow = 0.001; m.krHit = false; }
          }
          if (m.krStomp > 0) { // lift a hoof (0.7 s)... SLAM: a ring of force
            m.krStomp += dt; speed = 0; wantAttack = false;
            if (!m.krHit && m.krStomp > 0.7) {
              m.krHit = true; api.krStomps = (api.krStomps || 0) + 1;
              fx.burst(m.pos.clone().setY(m.pos.y + 0.2), ['#e6eeff', '#c8d4e8', '#5a4a3a'], 40, 6, 0.18, 0.9, 8, { spread: 2.5 });
              audio.play('pound', { pos: m.pos }); audio.play('stomp', { pos: m.pos, vol: 1.4 }); ctx.shake(Math.max(0.4, 1.3 - distP * 0.12));
              if (distP < V28.stompRadius && Math.abs(P.y - m.pos.y) < 2.5) ctx.hurt(m.dmg * 0.7, m.pos.clone(), m, { knock: 1.6 });
            }
            if (m.krStomp > 1.0) { m.krStomp = 0; m.krStompCd = V28.stompEvery * (0.8 + Math.random() * 0.4); }
          }
          if (m.krThrow > 0) { // wind back (0.55 s)... throw
            m.krThrow += dt; speed = 0; wantAttack = false; m.faceP = true;
            if (!m.krHit && m.krThrow > 0.55) { m.krHit = true; const hand = m.pos.clone().add(tmp.set(Math.sin(m.yaw) * 0.8 + Math.cos(m.yaw) * 0.9, height(m) * 0.75, Math.cos(m.yaw) * 0.8 - Math.sin(m.yaw) * 0.9)); throwCoal(m, hand, P, ctx); }
            if (m.krThrow > 0.9) { m.krThrow = 0; m.krThrowCd = V28.coalEvery * (0.8 + Math.random() * 0.5); }
          }
          if (m.krGrab > 0) { // the sack swings round (0.8 s)... and SNAGS you, pulling you in
            m.krGrab += dt; speed = 0; wantAttack = false; m.faceP = true;
            if (!m.krHit && m.krGrab > 0.8) {
              m.krHit = true;
              if (distP < 9.5 && Math.abs(dy) < 3 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 2.5), ctx.player.eye)) { ctx.hurt(m.dmg * 0.35, m.pos.clone(), m, { pull: true, knock: V28.sackPull }); audio.play('shove', { pos: m.pos }); ctx.shake(0.6); api.sackGrabs = (api.sackGrabs || 0) + 1; }
            }
            if (m.krGrab > 1.3) { m.krGrab = 0; m.krGrabCd = V28.sackEvery * (0.8 + Math.random() * 0.4); }
          }
          m.chainT = (m.chainT ?? 2) - dt;
          if (m.chainT <= 0 && distP < 40) { m.chainT = 4 + Math.random() * 3; audio.voice(m.id, 'idle', m.pos, 0.8); } // chains rattling as it walks
        }
        // 😱 v39 GIGANTIC: no normal hits — its hand comes down to GRAB you and throw you
        if (def.gigantic) {
          wantAttack = false;
          if (!m.guardian && !ctx.ignorePlayer && !(m.gCd > 0) && distP < reachOf(m) && Math.abs(dy) < height(m) * 0.6 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + Math.min(height(m) * 0.5, 4)), ctx.player.eye)) { m.gReach = 0.001; m.gTarget = 'player'; audio.play('shoveWind', { pos: m.pos }); audio.voice(m.id, 'reveal', m.pos, 1); }
        }
        // 🔮 Death Globe: its blizzard slows you and dims your view when you're near (softly, no flashing)
        if (def.chillAura) {
          const k = Math.max(0, 1 - distP / V28.globeRange);
          m.storm = k;
          if (k > 0 && !ctx.ignorePlayer) { ctx.slow?.(1 - V28.globeSlow * k); chillLevel = Math.max(chillLevel, k); }
          if (k > 0.2 && Math.random() < dt * 10) fx.burst(tmp4.set(P.x + rand(-2.5, 2.5), P.y + rand(1.5, 3), P.z + rand(-2.5, 2.5)).clone(), ['#e6eeff', '#c8d8ff'], 1, 0.4, 0.05, 1.6, 1.2); // snowflakes round you
          wantAttack = wantAttack && distP < radius(m) + 1.2;
        }
        // 🩸 The Blood Expander: near you it INFLATES (2 s)... and bursts. Shoot it first and it just pops!
        if (def.inflates && !m.guardian) {
          wantAttack = false;
          if (!m.inflating && distP < V28.inflateRange && Math.abs(dy) < 2.5 && !ctx.ignorePlayer && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1), ctx.player.eye)) { m.inflating = 0.001; audio.voice(m.id, 'reveal', m.pos, 1); }
          if (m.inflating) {
            speed *= 0.35;
            if (distP > V28.inflateRange + 3.5) { m.inflating = Math.max(0, m.inflating - dt * 1.5); if (!m.inflating) m.inflating = 0; } // you got away: it shrinks back down
            else m.inflating += dt;
            m.hissT = (m.hissT ?? 0) - dt;
            if (m.hissT <= 0) { m.hissT = 0.6; audio.voice(m.id, 'chase', m.pos, 0.8 + m.inflating * 0.2); }
            if (m.inflating >= V28.inflateTime) { burstRed(m, ctx); continue; }
          }
        }
        // ----- 🎬 v43 cartoon monsters -----
        if (def.cartoon && distP < 30) api.filmNear = Math.max(api.filmNear || 0, 1 - distP / 30); /* old-film grain on screen when a cartoon is near */
        // 🐴 Clip-Clop Cornelius: springy hops; behind a wall its neck STRETCHES up to peek over — spots you → GALLOPS
        if (def.neckPeek) {
          m.neck = m.neck || 0;
          m.peekCd = (m.peekCd ?? 2) - dt;
          if (!m.guardian && !ctx.ignorePlayer) {
            m.nkT = (m.nkT ?? 0) - dt;
            if (m.nkT <= 0) {
              m.nkT = 0.35;
              const eyeY = m.pos.y + height(m) * 0.92;
              m.nkSees = distP < 34 && world.clearLine(tmp4.copy(m.pos).setY(eyeY), ctx.player.eye);
              if (!m.nkSees && distP < 30 && !(m.peekT > 0) && !(m.gallopT > 0) && m.peekCd <= 0 && m.reveal >= 1) {
                const hi = tmp4.copy(m.pos).setY(eyeY + CARTOON.neckStretch * m.scale);
                if (!world.solid(Math.floor(hi.x), Math.floor(hi.y), Math.floor(hi.z)) && world.clearLine(hi, ctx.player.eye)) {
                  m.peekT = CARTOON.peekTime; m.peekCd = CARTOON.peekEvery;
                  audio.voice(m.id, 'reveal', hi.clone(), 1); api.neckPeeks = (api.neckPeeks || 0) + 1;
                }
              }
            }
          }
          if (m.peekT > 0) {
            m.peekT -= dt; speed = 0; wantAttack = false; m.vel.x *= 0.5; m.vel.z *= 0.5;
            m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
            if (m.peekT <= 0) { m.gallopT = CARTOON.gallopTime; audio.play('boing', { pos: m.pos }); }
          }
          if (m.gallopT > 0) { m.gallopT -= dt; speed *= CARTOON.gallopSpeed; }
          m.neck += ((m.peekT > 0 ? 1 : 0) - m.neck) * Math.min(1, dt * (m.peekT > 0 ? 3.5 : 2.2));
          // bouncy cartoon hops while it runs
          m.hopT = (m.hopT ?? CARTOON.hopEvery) - dt;
          if (m.onGround && speed > 0.5 && Math.hypot(m.vel.x, m.vel.z) > 1.2 && m.hopT <= 0 && !m.edgeStop) { m.hopT = CARTOON.hopEvery; m.vel.y = CARTOON.hopVel; if (Math.random() < 0.35) audio.play('boing', { pos: m.pos, vol: 0.45 }); }
        }
        // 🎟️ Mister Matinee: never moves while you watch... only during a film flicker, when it jumps closer in a new pose
        if (def.flickerStep && !m.guardian) {
          speed = 0; m.vel.x = 0; m.vel.z = 0;
          m.pose = m.pose ?? Math.floor(Math.random() * 4);
          m.yaw = m.flYaw ?? Math.atan2(P.x - m.pos.x, P.z - m.pos.z); /* it keeps the facing of its last frame */
          m.flickCd = (m.flickCd ?? 2 + Math.random() * 2) - dt;
          if (m.flickCd <= 0 && FL.t < 0 && FL.gap <= 0 && distP < CARTOON.flickerRange && distP > 1.7 && m.reveal >= 1 && !ctx.ignorePlayer) {
            FL.t = 0; FL.gap = CARTOON.flickerMinGap + CARTOON.flickerTime; m.flickJump = CARTOON.flickerTime * 0.5;
            m.flickCd = lerpN(CARTOON.flickerNear, CARTOON.flickerFar, Math.min(1, distP / CARTOON.flickerRange)) * (0.9 + Math.random() * 0.25);
            audio.play('projector', { pos: P, vol: 0.5 });
          }
          if (m.flickJump > 0) {
            m.flickJump -= dt;
            if (m.flickJump <= 0) { flickerJump(m, P, distP); m.flYaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); m.yaw = m.flYaw; }
          }
          m.frozen = true;
        }
        // 📄 Paperthin Pete: edge-on (nearly invisible, fast, hard to hit) until it is close — then it turns to face you
        if (def.paperThin) {
          const edgeWant = (m.guardian ? distP > 6 : distP > CARTOON.paperFaceRange) || ctx.ignorePlayer ? 1 : 0;
          const was = m.edge ?? 1;
          m.edge = was + (edgeWant - was) * Math.min(1, dt * (edgeWant ? 4 : 10));
          if (was > 0.5 && m.edge <= 0.5) { audio.voice(m.id, 'reveal', m.pos, 1); api.paperTurns = (api.paperTurns || 0) + 1; }
          else if (was <= 0.5 && m.edge > 0.5) audio.play('paper', { pos: m.pos, vol: 0.7 });
          if (m.edge > 0.5) { speed *= CARTOON.paperEdgeSpeed; wantAttack = false; }
        }
        // 🖋️ Blotto the Inkpot: sticky ink puddles behind it, and ink blobs lobbed at you
        if (def.inkTrail && !ctx.ignorePlayer) {
          m.inkT = (m.inkT ?? CARTOON.inkDropEvery) - dt;
          if (m.inkT <= 0 && m.onGround && Math.hypot(m.vel.x, m.vel.z) > 0.4) { m.inkT = CARTOON.inkDropEvery; addPuddle(m.pos.x, m.pos.y, m.pos.z, CARTOON.inkPuddleR * (0.7 + Math.random() * 0.3)); }
          m.blobCd = (m.blobCd ?? 1.2) - dt;
          const [bn, bf] = CARTOON.inkBlobRange;
          if (!(m.inkThrow > 0) && m.blobCd <= 0 && distP > bn && distP < bf && Math.abs(dy) < 5 && !m.guardian && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1.4), ctx.player.eye)) { m.inkThrow = 0.001; m.blobCd = CARTOON.inkBlobEvery * (0.8 + Math.random() * 0.4); }
          if (m.inkThrow > 0) {
            const before = m.inkThrow; m.inkThrow += dt; speed = 0; m.faceP = true; wantAttack = false;
            if (before < 0.6 && m.inkThrow >= 0.6) throwInk(m, m.pos.clone().add(tmp.set(Math.sin(m.yaw) * 0.5 + Math.cos(m.yaw) * 0.5, 1.5, Math.cos(m.yaw) * 0.5 - Math.sin(m.yaw) * 0.5)), P, ctx);
            if (m.inkThrow > 1) m.inkThrow = 0;
          }
        }
        // 🎈 Twistle: wound up = FAST (its warped tune plays) → runs down → stops to crank its key (takes extra damage)
        if (def.windUp) {
          if (!m.windPh) { m.windPh = 'run'; m.windT = 2 + Math.random() * CARTOON.windRun; }
          m.windT -= dt;
          if (m.windPh === 'run') {
            m.wind = 1; speed *= CARTOON.windFast;
            m.tuneT = (m.tuneT ?? 0) - dt;
            if (m.tuneT <= 0 && distP < 60) { m.tuneT = 3.2; audio.voice(m.id, distP > 18 ? 'warn' : 'idle', m.pos, 0.9); }
            if (m.windT <= 0) { m.windPh = 'slow'; m.windT = CARTOON.windSlow; }
          } else if (m.windPh === 'slow') {
            m.wind = Math.max(0, m.windT / CARTOON.windSlow); speed *= m.wind; wantAttack = wantAttack && m.wind > 0.5;
            if (m.windT <= 0) { m.windPh = 'rewind'; m.windT = CARTOON.windRewind; m.ratchetT = 0; if (distP < 40) audio.voice(m.id, 'chase', m.pos, 0.9); }
          } else {
            m.wind = 0; speed = 0; wantAttack = false; m.vel.x *= 0.7; m.vel.z *= 0.7;
            m.ratchetT -= dt; if (m.ratchetT <= 0) { m.ratchetT = 0.38; audio.play('windKey', { pos: m.pos, vol: 0.8 }); }
            if (m.windT <= 0) { m.windPh = 'run'; m.windT = CARTOON.windRun; m.tuneT = 0; api.rewinds = (api.rewinds || 0) + 1; }
          }
        }
        // ----- 🎬 v52 cartoon monsters -----
        // 🦆 Mister Puddlebill: wet webbed footprints, FAST on wet ground; leans back... HONK-LAUGH (view wobble + every monster near you learns where you are)
        if (def.honks) {
          m.printT = (m.printT ?? CARTOON.printEvery) - dt;
          if (m.printT <= 0 && m.onGround && Math.hypot(m.vel.x, m.vel.z) > 0.4) { m.printT = CARTOON.printEvery; m.printSide = -(m.printSide || 1); addPrint(m, m.printSide); if (distP < 26 && Math.random() < 0.5) audio.play('slosh', { pos: m.pos, vol: 0.3 }); }
          m.wetT = (m.wetT ?? 0) - dt;
          if (m.wetT <= 0) { m.wetT = 0.25; m.wet = onWet(m.pos, m); } /* (not the prints it has only just made) */
          if (m.wet) speed *= CARTOON.wetSpeed;
          m.honkCd = (m.honkCd ?? 3 + Math.random() * 4) - dt;
          if (!m.guardian && !ctx.ignorePlayer && !(m.honkT > 0) && m.honkCd <= 0 && distP < CARTOON.honkRange && m.reveal >= 1 && world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + height(m) * 0.8), ctx.player.eye)) { m.honkT = 0.001; audio.voice(m.id, 'chase', m.pos, 0.8); }
          if (m.honkT > 0) {
            const before = m.honkT; m.honkT += dt; speed = 0; wantAttack = false; m.faceP = true; m.vel.x *= 0.6; m.vel.z *= 0.6;
            if (before < CARTOON.honkWind && m.honkT >= CARTOON.honkWind) honk(m, P, distP, ctx);
            m.honkPose = m.honkT < CARTOON.honkWind ? m.honkT / CARTOON.honkWind : Math.max(0, 1 - (m.honkT - CARTOON.honkWind - 0.6) / 0.4);
            if (m.honkT > CARTOON.honkWind + 1.0) { m.honkT = 0; m.honkPose = 0; m.honkCd = CARTOON.honkEvery[0] + Math.random() * (CARTOON.honkEvery[1] - CARTOON.honkEvery[0]); }
          }
        }
        // 🪞 The Understudy: copies you like a reflection (moves when you move, stops when you stop, holds up a copy of your item)…
        // then the mirror CRACKS and it charges → stumbles (wide open) → fixes its mirror
        if (def.mirrors && !m.guardian) {
          if (!m.mirPh) { m.mirPh = 'mirror'; m.mirrorT = 0; m.mirrorNeed = CARTOON.mirrorTime[0] + Math.random() * (CARTOON.mirrorTime[1] - CARTOON.mirrorTime[0]); }
          m.mirStill = false; m.propId = null; m.crouchK = false;
          if (m.mirPh === 'mirror') {
            m.broken = false;
            if (distP <= CARTOON.mirrorRange && !ctx.ignorePlayer && m.reveal >= 1) {
              wantAttack = false; m.faceP = true;
              const pv = ctx.player.vel || { x: 0, z: 0 }, nx = (m.pos.x - P.x) / (distP || 1), nz = (m.pos.z - P.z) / (distP || 1);
              const ps = Math.hypot(pv.x, pv.z), d = pv.x * nx + pv.z * nz;
              let vx = pv.x - 2 * d * nx, vz = pv.z - 2 * d * nz; /* your movement, reflected in the mirror between you */
              m.propId = ctx.held || null; m.crouchK = !!ctx.crouch;
              if (ps > 0.6) {
                vx -= nx * CARTOON.mirrorCreep; vz -= nz * CARTOON.mirrorCreep; /* …and every step it creeps a little closer */
                m.mirrorT += dt; api.mirrorMoveT = (api.mirrorMoveT || 0) + dt;
                const vs = Math.hypot(vx, vz);
                speed = Math.min(vs, CARTOON.mirrorMaxSpeed);
                target = (m.mirTgt ||= V()).set(m.pos.x + vx / vs * 2.5, m.pos.y, m.pos.z + vz / vs * 2.5);
              } else { speed = 0; m.vel.x *= 0.4; m.vel.z *= 0.4; m.mirStill = true; api.mirrorStillT = (api.mirrorStillT || 0) + dt; }
              if (m.mirrorT > m.mirrorNeed || distP < CARTOON.breakRange || m.mirrorHit) {
                m.mirPh = 'charge'; m.chargeT = CARTOON.chargeTime; m.broken = true; m.mirrorHit = false; m.mirStill = false; m.propId = null;
                audio.play('glassShatter', { pos: m.pos }); audio.voice(m.id, 'reveal', m.pos, 1.1); ctx.shake(0.3);
                fx.burst(m.pos.clone().setY(m.pos.y + height(m) * 0.88), ['#dfe8ee', '#a8b8c4', '#ffffff'], 22, 3.5, 0.07, 0.8, 9, { spread: 0.3, spreadY: 0.3 });
                api.mirrorBreaks = (api.mirrorBreaks || 0) + 1;
              }
            } else m.mirrorHit = false;
          }
          if (m.mirPh === 'charge') {
            m.broken = true; speed *= CARTOON.chargeSpeed; m.chargeT -= dt;
            if (m.chargeT <= 0 || (m.attackCd > 0.6 && m.chargeT < CARTOON.chargeTime - 0.5)) /* ran out, or it just swung at you */ { m.mirPh = 'stumble'; m.stumbleT = CARTOON.stumbleTime; audio.voice(m.id, 'chase', m.pos, 0.8); }
          } else if (m.mirPh === 'stumble') {
            m.broken = true; speed = 0; wantAttack = false; m.vel.x *= 0.5; m.vel.z *= 0.5; m.stumbleT -= dt;
            if (m.stumbleT <= 0) { m.mirPh = 'mirror'; m.mirrorT = 0; m.mirrorNeed = CARTOON.mirrorTime[0] + Math.random() * (CARTOON.mirrorTime[1] - CARTOON.mirrorTime[0]); m.broken = false; audio.play('mirrorMend', { pos: m.pos }); api.mirrorMends = (api.mirrorMends || 0) + 1; }
          }
        }
        // 🌑 The Shroud: you can barely see it in the dark; light shows it — and makes it back off
        if (def.shroud) {
          const lookAt = tmp4.set(m.pos.x - ctx.player.eye.x, m.pos.y + 1.2 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize().dot(ctx.player.dir) > 0.9;
          let lit = ctx.daylight ? 0.9 : 0;
          if (nearTorch(m.pos, 6)) lit = Math.max(lit, 0.8);
          if ((ctx.flashlight || ctx.headlamp) && lookAt && distP < 20) lit = Math.max(lit, ctx.flashlight ? 1 : 0.6);
          m.lit = (m.lit || 0) + (lit - (m.lit || 0)) * Math.min(1, dt * 4);
          if (m.lit > 0.6 && distP > 2) { target = tmp3.set(m.pos.x * 2 - P.x, m.pos.y, m.pos.z * 2 - P.z).clone(); wantAttack = false; } // light hurts it: it backs off
          else if (distP > 9 && !m.striking) speed *= 0.6; // watching from the dark...
          if (!m.striking && distP < 9 && m.lit < 0.3) { m.striking = 2.5; audio.voice(m.id, 'reveal', m.pos); }
          if (m.striking > 0) { m.striking -= dt; speed = def.speed * 1.6; if (m.striking <= 0) m.striking = 0; }
        }
        // 🗿 Lurking Gargoyle: a statue until you come near (or look up at it), then it swoops
        if (def.gargoyle && !m.guardian) {
          if (!m.awake) {
            m.vel.set(0, 0, 0);
            const seen = tmp4.set(m.pos.x - ctx.player.eye.x, m.pos.y + 0.8 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize().dot(ctx.player.dir) > 0.95;
            if (distP < 9 || (seen && distP < 22)) { m.awake = true; audio.voice(m.id, 'reveal', m.pos, 1.1); ctx.shake(0.25); }
            else { m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); m.model.update(0, { speed: 0, attack: 0, time: m.t, alert: false }); place(m); continue; }
          }
        }
        // 🕳️ The Dark: reach you → the light dies + you feel weak, slow and hungry for a while
        if (def.darkness && distP < 3.5 && !m.darkDone) { m.darkDone = true; ctx.onDark?.(m); m.vanishT = 1.2; }
        if (m.vanishT > 0) { m.vanishT -= dt; if (m.vanishT <= 0) { api.vanish(m, true); continue; } }
        // 🦴 Pale Crawler skitters: fast bursts and sudden stops
        if (m.id === 'paleCrawler' && m.lungeT <= 0) speed *= hash(Math.floor(m.t * 2.5) + m.circleA) > 0.25 ? 1.35 : 0.15;
        if (m.id === 'mimic' && !m.guardian) {
          if (!m.revealing && distP < 5.5) { m.revealing = true; audio.voice('mimic', 'reveal', m.pos); ctx.shake(0.3); }
          if (m.revealing) m.reveal = Math.min(1, m.reveal + dt * 1.8);
          if (m.reveal < 1) {
            // pretend to graze
            speed = 0.8;
            wantAttack = false;
            m.wander = m.wander || m.pos.clone();
            if (m.t % 6 < 0.02 || m.pos.distanceTo(m.wander) < 0.5) m.wander = m.pos.clone().add(tmp.set(Math.random() * 4 - 2, 0, Math.random() * 4 - 2));
            target = m.wander;
          }
        }
        // 🧍 The Copycat: waves like another survivor, then reveals itself
        if (m.id === 'copycat' && !m.guardian) {
          tmp.set(m.pos.x - ctx.player.eye.x, m.pos.y + 1.5 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize();
          if (tmp.dot(ctx.player.dir) > 0.95) m.lookT += dt;
          if (!m.revealing && (distP < 6 || m.lookT > 2.5)) { m.revealing = true; audio.voice('copycat', 'reveal', m.pos); ctx.shake(0.3); }
          if (m.revealing) m.reveal = Math.min(1, m.reveal + dt * 1.5);
          if (m.reveal < 1) { speed = 0; wantAttack = false; m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); }
        }
        // 👂 The Listener: blind, hunts by noise (sneak or stand still to lose it)
        if (def.blind) {
          listenerNear = listenerNear || distP < 40;
          if (ctx.noise > 0.3 && distP < 8 + ctx.noise * 30) {
            m.heard = P.clone(); m.huntT = 3;
            if (!m.alerted) { m.alerted = true; audio.play('listen', { pos: m.pos }); }
          }
          m.huntT = (m.huntT ?? 0) - dt;
          if (m.heard) {
            target = m.heard;
            speed = m.huntT > 0 ? def.speed : def.speed * 0.45;
            if (m.huntT <= 0 && Math.hypot(m.heard.x - m.pos.x, m.heard.z - m.pos.z) < 1.2) { m.heard = null; m.alerted = false; }
          } else {
            speed = 0.7;
            m.wander = m.wander && m.pos.distanceTo(m.wander) > 0.6 ? m.wander : m.pos.clone().add(tmp.set(Math.random() * 6 - 3, 0, Math.random() * 6 - 3));
            target = m.wander;
          }
          wantAttack = wantAttack && m.huntT > -1.5;
        }
        // 🌲 The Trailkeeper: follows your footsteps, snaps twigs beside you, ambushes from behind
        if (def.trails && !m.guardian && ctx.trail) {
          const next = ctx.trail.find((t) => t.id > (m.trailId ?? -1));
          if (distP > 7 && next) {
            target = next.p;
            if (Math.hypot(next.p.x - m.pos.x, next.p.z - m.pos.z) < 1.2) m.trailId = next.id;
          }
          m.twigT = (m.twigT ?? 3) - dt;
          if (m.twigT <= 0 && distP < 28) {
            m.twigT = 3 + Math.random() * 4;
            const side = Math.random() < 0.5 ? -1 : 1;
            const right = tmp.set(-ctx.player.dir.z, 0, ctx.player.dir.x).normalize();
            const at = P.clone().addScaledVector(right, side * 5);
            audio.play(Math.random() < 0.6 ? 'twig' : 'whisper', { pos: at, vol: 0.9 });
          }
          m.ambushCd = (m.ambushCd ?? 8) - dt;
          tmp.set(m.pos.x - P.x, 0, m.pos.z - P.z).normalize();
          const seen = tmp.dot(tmp2.set(ctx.player.dir.x, 0, ctx.player.dir.z).normalize()) > 0.3;
          if (m.ambushCd <= 0 && distP < 12 && !seen) {
            const behind = P.clone().addScaledVector(tmp2.set(-ctx.player.dir.x, 0, -ctx.player.dir.z).normalize(), 2.4);
            const g = world.groundBelow(behind.x, P.y + 2, behind.z);
            if (g !== null && Math.abs(g - P.y) < 3) {
              m.ambushCd = 14;
              m.pos.set(behind.x, g, behind.z);
              m.attackCd = 0.35;
              audio.play('breath', { pos: m.pos });
            } else m.ambushCd = 2;
          }
          tmp2.subVectors(P, m.pos);
        }
        // 👾 Null Shade: skips through space, glitches your screen
        if (def.glitches) {
          glitchLevel = Math.max(glitchLevel, Math.max(0, 1 - distP / 24));
          m.blinkT = (m.blinkT ?? 2) - dt;
          if (def.blinks && m.blinkT <= 0 && distP > 3) {
            m.blinkT = 2 + Math.random() * 2;
            const step = tmp.set(P.x - m.pos.x, 0, P.z - m.pos.z).normalize().multiplyScalar(Math.min(3.5, distP - 2));
            const g = world.groundBelow(m.pos.x + step.x, m.pos.y + 3, m.pos.z + step.z);
            if (g !== null && Math.abs(g - m.pos.y) < 4) { m.pos.set(m.pos.x + step.x, g, m.pos.z + step.z); audio.play('glitch', { pos: m.pos, vol: 0.7 }); }
          }
        }
        // 🌀 The Unwound: twists the world around it (main.js does the sky / blocks / animals)
        if (def.warps) warpLevel = Math.max(warpLevel, Math.max(0, 1 - distP / 32));
        // 🌑 The Unlit: frozen by light (torches, flares, or your head-lamp when you look at it)
        if (def.darkOnly) {
          tmp.set(m.pos.x - ctx.player.eye.x, m.pos.y + 1.2 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize();
          const lamp = ctx.headlamp && tmp.dot(ctx.player.dir) > 0.9 && distP < 22;
          const lit = lamp || nearTorch(m.pos, 6) || !ctx.dark;
          m.frozen = lit;
          if (lit) { speed = 0; wantAttack = false; }
          m.model.setFrozen?.(lit);
        }
        // 👹 Crimson Colossus: ground pound
        if (def.boss) {
          m.poundT = (m.poundT ?? 3) - dt;
          if (m.poundT <= 0 && distP < 7.5) {
            m.poundT = 3.5; m.attackT = 0.8;
            audio.play('growl', { pos: m.pos });
            setTimeout(() => {
              if (!m.alive) return;
              fx.burst(m.pos.clone().setY(m.pos.y + 0.3), ['#5a0a0a', '#ff3b3b', '#2a0505'], 30, 6, 0.18, 0.8, 8, { spread: 3 });
              audio.play('pound', { pos: m.pos });
              ctx.shake(1.2);
              if (Math.hypot(P.x - m.pos.x, P.z - m.pos.z) < 5 && Math.abs(P.y - m.pos.y) < 3) ctx.hurt(m.dmg, m.pos, m);
            }, 450);
          }
          wantAttack = wantAttack && distP < 3;
        }
        // 👀 stalkers: follow at a distance, freeze when you look at them, then lunge when close
        let looked = false;
        if (def.stalks || def.lunges) {
          tmp.set(m.pos.x - ctx.player.eye.x, m.pos.y + height(m) * 0.6 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize();
          looked = tmp.dot(ctx.player.dir) > 0.9 && distP < 26;
        }
        if (def.stalks && !m.guardian && m.lungeT <= 0) {
          m.frozenT = looked ? (m.frozenT || 0) + dt : 0;
          if (looked && distP > 3.5 && m.frozenT < 6) {
            speed = 0; wantAttack = false; m.frozen = true;
            if (!m.wasFrozen) { m.wasFrozen = true; if (Math.random() < 0.5) audio.play('breath', { pos: m.pos, vol: 0.6 }); }
          } else {
            m.frozen = false; m.wasFrozen = false;
            if (distP > 9) speed *= 0.75; // creep closer
          }
        }
        m.lungeCd = (m.lungeCd ?? 2) - dt;
        const lungeSafe = () => { const d = tmp.set(P.x - m.pos.x, 0, P.z - m.pos.z).normalize(); for (const k of [1, 2, 3]) { const g = world.groundBelow(m.pos.x + d.x * k, m.pos.y + 1.5, m.pos.z + d.z * k); if (g === null || g < m.pos.y - 1.5) return false; } return true; };
        if (def.lunges && m.lungeCd <= 0 && distP < 6 && distP > 1.6 && m.onGround && !(def.stalks && looked && distP > 3.5 && m.frozenT < 6) && lungeSafe()) {
          m.lungeCd = 3 + Math.random() * 2;
          m.lungeT = 0.55;
          tmp.subVectors(P, m.pos).setY(0).normalize();
          m.vel.x = tmp.x * 11; m.vel.z = tmp.z * 11; m.vel.y = 5.5;
          m.attackT = 0.6;
          audio.play('lunge', { pos: m.pos });
        }
        if (m.lungeT > 0) { m.lungeT -= dt; speed = 0; }
        // 🔦 a weapon flashlight pointed at a light-hater makes it back off too
        const flashed = ctx.flashlight && distP < 18 && tmp4.set(m.pos.x - ctx.player.eye.x, m.pos.y + 1 - ctx.player.eye.y, m.pos.z - ctx.player.eye.z).normalize().dot(ctx.player.dir) > 0.93;
        if ((def.hatesLight || def.darkOnly) && flashed) { m.frozen = def.darkOnly; if (def.darkOnly) { speed = 0; wantAttack = false; } }
        if (def.hatesLight && (nearTorch(m.pos, 5) || flashed)) {
          // back away from the light
          target = tmp.copy(m.pos).multiplyScalar(2).sub(P).clone();
          wantAttack = false;
          if (Math.random() < dt * 0.5) audio.play('whisper', { pos: m.pos, vol: 0.6 });
        }
        if (def.circles && !m.guardian) {
          if (m.dashT > 0) { m.dashT -= dt; speed = def.speed * 1.5; }
          else if (distP < 11 && distP > 3) {
            m.circleA += dt * 0.8;
            target = tmp.set(P.x + Math.cos(m.circleA) * 8, P.y, P.z + Math.sin(m.circleA) * 8).clone();
            wantAttack = false;
            if (Math.random() < dt * 0.25) { m.dashT = 1.6; audio.play('howl', { pos: m.pos }); }
          }
        }
        if (def.teleports) {
          // The Watcher: freezes, vanishes when looked at, creeps closer when not watched
          speed = 0;
          tmp.subVectors(m.pos, ctx.player.eye).setY(m.pos.y + height(m) * 0.8 - ctx.player.eye.y);
          const look = tmp.normalize().dot(ctx.player.dir);
          const seen = look > 0.96 && world.clearLine(ctx.player.eye, tmp2.copy(m.pos).setY(m.pos.y + height(m) * 0.8));
          if (seen) {
            m.lookT += dt;
            if (m.lookT > 1.3) { teleport(m, P, 16 + Math.random() * 6); m.lookT = 0; audio.play('vanish', { pos: m.pos }); }
          } else {
            m.lookT = Math.max(0, m.lookT - dt);
            m.tpT -= dt;
            if (m.tpT <= 0) { m.tpT = 3 + Math.random() * 2; if (!m.guardian) teleport(m, P, Math.max(2.2, distP - 5)); }
          }
          m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
        }
        m.screamT = (m.screamT ?? 0) - dt;
        if (def.screams && distP < 16 && m.screamT <= 0) { m.screamT = 11 + Math.random() * 5; m.screaming = 1.2; audio.play('scream', { pos: m.pos }); ctx.shake(0.6); m.attackT = 0.8; }
        if (m.screaming > 0) { m.screaming -= dt; speed = 0; m.attackT = Math.max(m.attackT, 0.4); if (distP < 8) ctx.slow?.(0.6); }
        if (def.staticAura) {
          staticLevel = Math.max(staticLevel, Math.max(0, 1 - distP / 18));
          m.pulseT = (m.pulseT || 3) - dt;
          if (m.pulseT <= 0) { m.pulseT = 3; if (distP < 7) ctx.hurt(1.5, m.pos, m, { knock: 0.2 }); }
        }
        if (def.breaksBlocks) {
          m.knockT -= dt;
          if (m.knockT <= 0) {
            m.knockT = 3.5;
            const b = findPlaced(m.pos);
            if (b) {
              m.attackT = 0.8;
              audio.play('knock', { pos: m.pos });
              setTimeout(() => {
                if (!m.alive) return;
                const n = world.get(b[0], b[1], b[2]);
                if (n && n !== B('oneBlock') && !BLOCK_BY_NUM[n].use && !BLOCK_BY_NUM[n].reinforced && !world.isReinforced(b[0], b[1], b[2]) && !BLOCK_BY_NUM[n].defence) { world.set(b[0], b[1], b[2], 0); fx.blockBreak(b[0], b[1], b[2], ['#555', '#777']); }
              }, 650);
            } else if (distP < 14) audio.play('knock', { pos: m.pos, vol: 0.6 });
          }
        }

        // ----- 🧠 v28 brain: remembers where it last saw / heard you (and searches there), fans out to flank you -----
        m.searching = false;
        if (target === P && !ctx.ignorePlayer && !m.guardian && !m.scripted) target = think(m, P, distP, ctx, dt);
        if (m.searching) speed *= 0.75;

        // ----- movement -----
        const flying = def.flies || def.teleports;
        if (flying && def.flies) {
          if (speed > 0) walkToward(m, target, speed, dt); else { m.vel.x *= 0.8; m.vel.z *= 0.8; }
          // float toward player height
          m.liftT = Math.max(0, (m.liftT || 0) - dt);
          const ty = target.y + 0.2 + (def.hover || 0) + (m.liftT > 0 ? 3.5 : 0); // Weepers float high above you (v28: + rise over hills it bumped into)
          m.vel.y += ((ty - m.pos.y) * 1.5 - m.vel.y) * Math.min(1, dt * 3);
          if (SOLID_FLYERS.has(m.id)) {
            // blocked for a moment? fly sideways along the wall (and a bit up or down) to find a way round — never through
            if (m.detourT > 0) { m.detourT -= dt; m.vel.x = m.detour.x * Math.max(2, speed); m.vel.z = m.detour.z * Math.max(2, speed); m.vel.y += m.detour.y * dt * 6; }
            const r = world.moveBox(m.pos, m.vel, dt, Math.min(0.45, radius(m) * 0.8), Math.min(1.6, height(m) * 0.6), 0);
            if (r.hitX || r.hitZ) {
              m.blockT = (m.blockT || 0) + dt;
              if (m.blockT > 0.5 && !(m.detourT > 0)) { const sg = Math.random() < 0.5 ? 1 : -1, tx = P.x - m.pos.x, tz = P.z - m.pos.z, l = Math.hypot(tx, tz) || 1; const up = Math.random() < 0.7; m.detour = new THREE.Vector3((-tz / l) * sg * (up ? 0.4 : 1), up ? 1.2 : -0.6, (tx / l) * sg * (up ? 0.4 : 1)); m.detourT = 1 + Math.random(); m.blockT = 0; if (up) m.liftT = 2; api.flyDetours = (api.flyDetours || 0) + 1; } // v28: usually floats UP and over
            } else m.blockT = Math.max(0, (m.blockT || 0) - dt * 0.5);
            // v28: boxed in for ages (a cave, under leaves)? drift away in a puff and come back from somewhere open
            m.flyProgT = (m.flyProgT ?? 2) - dt;
            if (m.flyProgT <= 0) {
              m.flyProgT = 2;
              const dNow = m.pos.distanceTo(P);
              m.flyStuck = speed > 0 && m.flyD !== undefined && dNow > m.flyD - 0.5 && dNow > 4 ? (m.flyStuck || 0) + 1 : 0;
              m.flyD = dNow;
              if (m.flyStuck >= 4 && !m.guardian) { const l = landingNear(P, 12, 22); if (l) { fx.crumble(m.pos, height(m)); m.pos.set(l.x, l.y + 1.5, l.z); m.vel.set(0, 0, 0); m.flyStuck = 0; api.flyRespawns = (api.flyRespawns || 0) + 1; } }
            }
          } else m.pos.addScaledVector(m.vel, dt);
        } else if (def.teleports) {
          m.vel.x *= 0.8; m.vel.z *= 0.8;
          // stands still; drop to ground under it
          const g = world.groundBelow(m.pos.x, m.pos.y + 1, m.pos.z);
          if (g !== null && g > m.pos.y - 6) m.pos.y = g;
        } else {
          // 🧭 find a path over the blocks to the target (v28: A*, shared budget of PATH_BUDGET searches a frame,
          // re-path sooner when close, when you moved, or when it got stuck)
          m.pathT = (m.pathT ?? 0) - dt;
          const gx = Math.floor(target.x), gy = Math.floor(target.y), gz = Math.floor(target.z);
          const goalMoved = !m.pathGoal || Math.abs(gx - m.pathGoal.x) + Math.abs(gz - m.pathGoal.z) + Math.abs(gy - m.pathGoal.y) > 1;
          if (speed > 0 && pathBudget > 0 && (m.repathNow || (m.pathT <= 0 && (goalMoved || !m.path || !m.path.reached || m.pathT < -1.6 || m.pathI >= m.path.nodes.length - 1)))) {
            pathBudget--;
            m.repathNow = false;
            m.pathT = distP < 8 ? 0.3 : 0.55 + Math.random() * 0.3;
            m.path = findPath(m.pos, target, { fireproof: !!def.fireproof, avoidLight: SNEAKY(def), blocked: m.blocked, now: m.t });
            m.pathI = 1; m.steerJ = 0; m.smoothT = 0;
            m.pathGoal = { x: gx, y: gy, z: gz };
          }
          let steer = target, jumpUp = false, gap = false;
          const path = m.path;
          if (path && path.nodes.length > 1) {
            const nodes = path.nodes;
            // v28: the furthest node ahead it is already standing on counts as reached (corner cutting skips nodes)
            for (let j = Math.min(nodes.length - 2, m.pathI + 8); j >= m.pathI; j--) {
              const n = nodes[j];
              if (Math.hypot(n.x + 0.5 - m.pos.x, n.z + 0.5 - m.pos.z) < 0.5 && Math.abs(n.y - m.pos.y) < 0.6) { m.pathI = j + 1; m.smoothT = 0; break; }
            }
            // ✂️ cut corners: aim at the furthest node ahead it can walk to in a straight line (same level, no jumps)
            m.smoothT -= dt;
            if (m.smoothT <= 0 || (m.steerJ || 0) < m.pathI) {
              m.smoothT = 0.2;
              m.steerJ = m.pathI;
              const fy = Math.floor(m.pos.y + 0.05);
              for (let j = m.pathI; j < Math.min(nodes.length, m.pathI + 6); j++) {
                const n = nodes[j];
                if (n.y !== fy || n.gap) break;
                if (!straightOk(m.pos.x, m.pos.z, n.x + 0.5, n.z + 0.5, fy, !!def.fireproof)) break;
                m.steerJ = j;
              }
            }
            const nI = nodes[Math.min(m.pathI, nodes.length - 1)];
            const n = nodes[Math.min(Math.max(m.pathI, m.steerJ || 0), nodes.length - 1)];
            steer = tmp3.set(n.x + 0.5, n.y, n.z + 0.5);
            jumpUp = nI.y > Math.floor(m.pos.y + 0.01) + 0.5;
            gap = !!nI.gap;
            if (jumpUp || gap) steer.set(nI.x + 0.5, nI.y, nI.z + 0.5);
            // can't reach you: count, then do our own thing
            if (!path.reached) m.stuckT = (m.stuckT || 0) + dt; else m.stuckT = 0;
          } else if (!path || !path.reached) m.stuckT = (m.stuckT || 0) + dt;
          const reachable = path && path.reached;
          // climbers go straight at you and climb; others walk the path
          if (!reachable && def.climbs) steer = target;
          // 🪜 v28 stuck? hop, re-path, then step sideways, then mark that spot as blocked for a few seconds
          m.progT = (m.progT ?? 0.75) - dt;
          if (m.progT <= 0) {
            m.progT = 0.75;
            const mv = m.progAt ? Math.hypot(m.pos.x - m.progAt.x, m.pos.z - m.progAt.z) : 1;
            (m.progAt ||= V()).copy(m.pos);
            const trying = speed > 0.6 && !m.frozen && distP > 2.4 && !(m.lungeT > 0) && !wantAttack && !(m.attackT > 0) && !(m.windup > 0) && Math.hypot(steer.x - m.pos.x, steer.z - m.pos.z) > 0.6;
            if (trying && mv < 0.3) {
              m.stuckN = (m.stuckN || 0) + 1;
              api.unsticks = (api.unsticks || 0) + 1;
              m.repathNow = true;
              if (m.onGround) m.vel.y = 7.6;
              if (m.stuckN >= 2) {
                const dx = steer.x - m.pos.x, dz = steer.z - m.pos.z, l = Math.hypot(dx, dz) || 1;
                let sx = -dz / l, sz = dx / l;
                if (world.solid(Math.floor(m.pos.x + sx), Math.floor(m.pos.y + 0.5), Math.floor(m.pos.z + sz))) { sx = -sx; sz = -sz; }
                m.side = { x: sx, z: sz }; m.sideT = 0.7;
              }
              if (m.stuckN >= 3 && path && path.nodes[m.pathI]) { const n = path.nodes[m.pathI]; (m.blocked ||= new Map()).set(n.x + ',' + n.y + ',' + n.z, m.t + 5); }
            } else if (mv > 0.6) m.stuckN = 0;
          }
          if (m.sideT > 0) { m.sideT -= dt; steer = tmp3.set(m.pos.x + m.side.x * 2, m.pos.y, m.pos.z + m.side.z * 2); }
          if (gap && m.inflating) speed = 0; // a swelling Blood Expander doesn't try to jump gaps
          if (m.gapT > 0) { /* mid-jump over a gap: keep the jump's speed (no air braking) */ }
          else if (speed > 0) walkToward(m, steer, speed * (gap ? 1.15 : 1), dt);
          else { m.vel.x *= 0.8; m.vel.z *= 0.8; }
          if (m.onGround && (jumpUp || gap) && speed > 0 && Math.hypot(steer.x - m.pos.x, steer.z - m.pos.z) < (gap ? 3.3 : 1.3)) {
            m.vel.y = gap ? 8.2 : 7.6;
            if (gap) { m.gapT = 0.7; const d = tmp.set(steer.x - m.pos.x, 0, steer.z - m.pos.z).normalize(); m.vel.x = d.x * 5.2; m.vel.z = d.z * 5.2; }
          }
          m.gapT = Math.max(0, (m.gapT || 0) - dt);
          // 🛑 edge guard: never step off into the void (unless jumping a gap on purpose) — v28: and never walk into lava
          if (m.onGround && m.gapT <= 0 && (m.vel.x || m.vel.z)) {
            const hv = Math.hypot(m.vel.x, m.vel.z) || 1;
            const ax = m.pos.x + (m.vel.x / hv) * 0.55, az = m.pos.z + (m.vel.z / hv) * 0.55;
            const g = world.groundBelow(ax, m.pos.y + 1.2, az);
            const hot = !def.fireproof && g !== null && (isLava(Math.floor(ax), g, Math.floor(az)) || isLava(Math.floor(ax), g - 1, Math.floor(az)) || isLava(Math.floor(ax), Math.floor(m.pos.y), Math.floor(az)));
            if (g === null || g < m.pos.y - 5 || hot) { /* v38: a 4-block drop is OK (was 2) */ m.vel.x = 0; m.vel.z = 0; m.edgeStop = true; if (hot) m.repathNow = true; } else m.edgeStop = false;
          }
          m.vel.y -= 24 * dt;
          const r = world.moveBox(m.pos, m.vel, dt, Math.min(0.45, radius(m) * 0.7), Math.min(1.9, height(m)), 1.05);
          m.onGround = r.onGround;
          if ((r.hitX || r.hitZ) && speed > 0) {
            if (def.climbs) {
              // 🧗 climb straight up the wall
              m.vel.y = 4.2;
              if (m.climb < 0.1) audio.play('climb', { pos: m.pos, vol: 0.7 });
              m.climb = Math.min(1, m.climb + dt * 6);
            } else if (m.onGround) m.vel.y = 7.5;
            // 🔨 the Knocker smashes through (not reinforced / defence blocks) when it can't reach you
            if ((def.breaksBlocks || def.smashes) && !reachable) {
              m.smashT = (m.smashT ?? 1.5) - dt;
              if (m.smashT <= 0) {
                m.smashT = 1.8;
                const fx2 = Math.floor(m.pos.x + Math.sin(m.yaw) * 0.8), fz2 = Math.floor(m.pos.z + Math.cos(m.yaw) * 0.8);
                for (const yy of [Math.floor(m.pos.y), Math.floor(m.pos.y) + 1]) {
                  if (breakable(fx2, yy, fz2)) { world.set(fx2, yy, fz2, 0); fx.blockBreak(fx2, yy, fz2, ['#555', '#777']); audio.play(def.smashes ? 'smash' : 'knock', { pos: m.pos }); m.attackT = 0.8; api.smashed = (api.smashed || 0) + 1; break; }
                }
              }
            }
          } else m.climb = Math.max(0, m.climb - dt * 4);
          // 🪓 v28 you're up on a pillar / ledge it can't get to: it pounds the block you stand on until you drop
          // (Reinforced blocks, the One Block, workstations and defences are safe — build with the Reinforcer!)
          if (!reachable && path && !def.climbs && !def.wild && !def.boss && !m.guardian && !ctx.ignorePlayer && P.y - m.pos.y > 1.4 && P.y - m.pos.y < height(m) + 1.6 && distP < 3.4) {
            m.baseT = (m.baseT || 0) + dt;
            if (m.baseT > 3) {
              m.baseT = 0.6;
              const bxp = Math.floor(P.x), byp = Math.floor(P.y + 0.05) - 1, bzp = Math.floor(P.z);
              if (breakable(bxp, byp, bzp)) { m.attackT = 0.8; audio.play('knock', { pos: m.pos }); audio.voice(m.id, 'attack', m.pos, 0.8); m.pound = { x: bxp, y: byp, z: bzp, t: 0.45 }; }
            }
          } else m.baseT = Math.max(0, (m.baseT || 0) - dt);
          if (m.pound && (m.pound.t -= dt) <= 0) {
            const { x, y, z } = m.pound; m.pound = null;
            if (breakable(x, y, z)) {
              const nb = BLOCK_BY_NUM[world.get(x, y, z)], d = nb.drop === undefined ? nb.id : nb.drop;
              world.set(x, y, z, 0); fx.blockBreak(x, y, z, ['#555', '#777']);
              if (d) ctx.drop?.(d, 1, x, y, z); // you get the block back
              api.baseBreaks = (api.baseBreaks || 0) + 1;
            }
          }
          // can't reach you for a long time: crumble away and come back closer
          if (m.stuckT > 20 && !m.guardian && !def.boss && !def.flickerStep) { /* v43: Mister Matinee never walks, so it never 'gets stuck' */
            m.stuckT = 0;
            const l = landingNear(P, 18, 30) || landingNear(P, 10, 20); // v13: comes back from far away, not right next to you
            if (l) { fx.crumble(m.pos, height(m)); m.state = 'emerge'; m.landing = l; m.pos.set(l.x + (Math.random() - 0.5) * 6, l.y - 12, l.z + (Math.random() - 0.5) * 6); }
          }
          // fell into the void anyway? rise again
          if (m.pos.y < (ctx.player.pos.y - 14) && (m.pos.y < -40 || world.groundBelow(m.pos.x, m.pos.y + 0.5, m.pos.z) === null)) { /* v50c (kid: "when I fly in creative the mobs somehow fly"): only when there is really nothing under it, not just because you are flying high */
            m.state = 'emerge';
            m.landing = landingNear(P) || P.clone();
            api.falls = (api.falls || 0) + 1;
          }
        }

        // ----- attack -----
        m.attackCd -= dt;
        // wind-up first (you can see it coming), then the hit lands if you are still close
        m.shoveCd = (m.shoveCd ?? 3) - dt;
        if (wantAttack && m.attackCd <= 0 && m.reveal >= 1 && !(m.windup > 0)) {
          // 💥 some monsters SHOVE (little damage, huge push — it can throw you off the island!)
          m.shoving = !!def.shove && m.shoveCd <= 0;
          if (m.shoving) { m.shoveCd = KNOCKBACK.shoveEvery[0] + Math.random() * (KNOCKBACK.shoveEvery[1] - KNOCKBACK.shoveEvery[0]); audio.play('shoveWind', { pos: m.pos }); }
          m.windup = (def.boss ? 0.5 : 0.3) + (m.shoving ? 0.25 : 0); m.attackT = 0.8; audio.voice(m.id, 'attack', m.pos);
        }
        if (m.windup > 0) {
          m.windup -= dt;
          if (m.windup <= 0) {
            m.attackCd = def.boss ? 1.6 : 1.1;
            const d2 = Math.hypot(P.x - m.pos.x, P.z - m.pos.z);
            if (d2 < radius(m) + (def.teleports ? 2.6 : 1.5) && Math.abs(P.y - m.pos.y) < height(m) + 0.8) { ctx.hurt(m.shoving ? m.dmg * 0.5 : m.dmg, m.pos, m, { shove: m.shoving }); audio.play(m.shoving ? 'shove' : 'hit', { pos: m.pos }); api.hits = (api.hits || 0) + 1; if (m.shoving) api.shoves = (api.shoves || 0) + 1; }
          }
        }
        if (m.attackT > 0) m.attackT -= dt;

        // ----- ambient sounds -----
        m.soundT -= dt;
        if (m.soundT <= 0) {
          const chasing = distP < 14 && speed > 0 && m.reveal >= 1;
          m.soundT = chasing ? 2.5 + Math.random() * 2.5 : 5 + Math.random() * 7;
          if (m.id === 'mimic' && m.reveal < 1) audio.play('moo', { pos: m.pos });
          else if (def.explodes) { /* the Treeper is silent until it hisses */ }
          else if (distP < 40) {
            // 🚪 the Knocker knocks on one of YOUR blocks near you (so you hear it from that side, even if you can't see it)
            const at = m.id === 'knocker' && !chasing ? (findPlaced(P) ? new THREE.Vector3(...findPlaced(P)) : m.pos) : m.pos;
            audio.voice(m.id, chasing ? 'chase' : 'idle', at, 0.9);
          }
        }

        if (def.paperThin) m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z) + (m.edge ?? 1) * Math.PI / 2; /* 📄 v43: its thin edge points at you */
        if (m.faceP) { m.yaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z); m.faceP = false; } // strafing: walks sideways but keeps its eyes (and bow) on you
        // 🌋 v28: lava burns monsters that aren't fireproof (they try hard not to step in it)
        if (!def.fireproof && !flying && (isLava(Math.floor(m.pos.x), Math.floor(m.pos.y + 0.05), Math.floor(m.pos.z)) || isLava(Math.floor(m.pos.x), Math.floor(m.pos.y) - 1, Math.floor(m.pos.z)))) { m.burnT = Math.max(m.burnT || 0, 2); m.burnDps = Math.max(m.burnDps || 0, 6); m.repathNow = true; }
        const hs = Math.hypot(m.vel.x, m.vel.z);
        // 🗿 big ones shake the ground with every step
        const H = bodyHeight(m);
        if (H > BIG.stompHeight && hs > 0.4) {
          m.stompT -= dt * hs / Math.max(1, m.scale * 0.9);
          if (m.stompT <= 0) {
            m.stompT = 1.2;
            const k = Math.max(0, 1 - distP / BIG.shakeRange);
            if (k > 0) { ctx.shake(0.45 * k * Math.min(2, H / 4)); if (!def.silentSteps) audio.play('stomp', { pos: m.pos, vol: Math.min(1.4, H / 5) }); } /* v39: the Crimson Hush walks in silence */
          }
        }
        // 👀 head tracking: where you are, relative to where it faces
        let lookYaw = Math.atan2(P.x - m.pos.x, P.z - m.pos.z) - m.yaw; lookYaw = Math.atan2(Math.sin(lookYaw), Math.cos(lookYaw));
        const lookPitch = -Math.atan2(P.y + 1.6 - (m.pos.y + height(m) * 0.85), Math.max(0.5, distP));
        // v18 (kid: "the movement standing will be weird when you look at them"): the walk eases in and out, feet stay planted,
        // frozen monsters ease back to a standing pose (no mid-stride freeze, no sliding), heads turn smoothly
        if (m.frozen) { m.vel.x = 0; m.vel.z = 0; }
        m.animSpeed = (m.animSpeed || 0) + ((m.frozen ? 0 : hs) - (m.animSpeed || 0)) * Math.min(1, dt * 6);
        if (m.model.head && !m.twitching) m.model.head.rotation.set(0, 0, 0); // the model sets its own head pose every frame (nothing piles up)
        m.model.update(def.angel && m.frozen ? 0 : dt * (m.frozen ? 0.5 : 1), { lookYaw, lookPitch, speed: (m.animSpeed < 0.15 ? 0 : m.animSpeed) + m.climb * 3, attack: m.attackT > 0 ? 1 - m.attackT / 0.8 : 0, time: m.t, reveal: m.reveal, alert: m.def.blind ? m.huntT > 0 : m.def.gargoyle ? !!m.awake : distP < 12 || m.frozen, crawl: (m.id === 'antlerfiend' && hs > 2.5 && distP > 4.5 && !(m.attackT > 0)) || !!m.onFours, reach: distP / m.scale, charge: m.ramWind > 0 ? 1 - m.ramWind / RAM.windup : 0, sprint: m.sprintT > 0, sing: m.singT || 0, fuse: m.fuse ? Math.min(1, m.fuse / 1.5) : 0, lit: m.lit, sniff: m.sniffing, stomp: m.krStomp > 0 ? Math.min(1, m.krStomp) : 0, throwing: m.krThrow > 0 ? Math.min(1, m.krThrow / 0.9) : m.inkThrow > 0 ? Math.min(1, m.inkThrow) : 0, neck: m.neck || 0, pose: m.pose || 0, edge: m.edge ?? 1, wind: m.wind ?? 1, rewind: m.windPh === 'rewind', honk: m.honkPose || 0, mirrorStill: !!m.mirStill, crouch: !!m.crouchK, broken: !!m.broken, charge: m.mirPh === 'charge', stumble: m.mirPh === 'stumble', prop: m.propId || null, grab: m.grabT > 0 ? 1 - m.grabT / GRAB_TIME : m.krGrab > 0 ? Math.min(1, m.krGrab / 1.3) : 0, inflate: m.inflating ? Math.min(1, m.inflating / V28.inflateTime) : 0, storm: m.storm || 0, gReach: 0, gHold: 0, ww: m.wwPose || null });
        if (def.gigantic) giantSlamFx(m);
        if (def.archer) m.model.update(0, { speed: hs, attack: m.attackT > 0 ? 1 - m.attackT / 0.8 : 0, time: m.t, alert: m.aiming });
        // 👀 creepy idle: slow head tilts and sudden twitches
        if (!m.frozen && !def.angel && m.model.head && !m.hanging) {
          const h = m.model.head;
          m.tickT -= dt;
          if (m.tickT <= 0) { m.tickT = 5 + Math.random() * 7; m.tick = 0.22; m.tickZ = (Math.random() - 0.5) * 0.7; m.tickY = (Math.random() - 0.5) * 0.4; } // a rare, short jerk
          if (m.tick > 0) { m.tick -= dt; const k = Math.sin(Math.max(0, m.tick) / 0.22 * Math.PI); h.rotation.z += m.tickZ * k; h.rotation.y += m.tickY * k; }
          if (hs < 0.5) h.rotation.z += Math.sin(m.t * 0.6 + m.circleA) * 0.1; // a slow, small head tilt
        }
        place(m);
      }
      staticLevel = Math.max(staticLevel, api.extraStatic || 0);
      // continuous small camera shake near a big one
      let bigNear = 0;
      for (const m of list) if (m.alive && !m.buried && bodyHeight(m) > BIG.stompHeight) bigNear = Math.max(bigNear, (1 - m.pos.distanceTo(P) / 14) * Math.min(1.5, bodyHeight(m) / 5));
      if (bigNear > 0) ctx.shake(bigNear * 0.15 * dt * 6);
      audio.setStatic(staticLevel);
      const flickerLevel = FL.t >= 0 ? Math.sin(Math.PI * Math.min(1, FL.t / CARTOON.flickerTime)) : 0;
      const wobble = api.wobbleT > 0 ? (api.wobbleK || 0) * Math.min(1, api.wobbleT / (CARTOON.wobbleTime * 0.6)) : 0; /* 🦆 v52: fades out */
      return { staticLevel, glitchLevel, warpLevel, listenerNear, chillLevel, flickerLevel, filmNear: api.filmNear || 0, wobble };
    },
  };

  /* 🪟 v49C helpers for the Window Watcher's brain (windowWatcher.js) */
  const wwK = {
    world, audio, fx, stats: {},
    seenBy: (m, ctx, d, r) => seenBy(m, ctx, d, r),
    landingNear: (P, a, b) => landingNear(P, a, b),
    standH: (m) => (m.model.headY || 2.6) * m.scale, /* its head height standing up (m) */
    armLen: (m) => (m.model.armLen || 2) * m.scale, /* its arm length at rest (m) */
  };
  api.ww = wwK.stats;
  api.wwSpotted = (m) => wwSpotted(m);
  api.wwSpotFor = (m, P, eye) => wwSpotFor(m, wwK, P, eye);
  function place(m) {
    const g = m.model.group;
    g.position.copy(m.pos);
    g.rotation.y = m.yaw;
    g.rotation.order = 'YXZ';
    g.rotation.x = m.climb * 1.25; // tilt onto the wall when climbing
    if (!m.model.head && !m.twitching && !m.twitchVis) g.rotation.z = 0;
    if (m.hurtT > 0) { m.hurtT -= 0.016; g.position.x += (Math.random() - 0.5) * 0.08; }
    if (m.ring) { m.ring.position.set(m.pos.x, m.pos.y + 0.05, m.pos.z); m.ring.rotation.y += 0.02; }
    if (m.lvTag) { m.lvTag.position.set(m.pos.x, m.pos.y + height(m) + 0.45, m.pos.z); m.lvTag.visible = m.alive && !m.scripted && !m.buried && !m.hanging && m.reveal >= 1 && g.visible; }
  }
  function teleport(m, P, dist) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const x = P.x + Math.cos(a) * dist, z = P.z + Math.sin(a) * dist;
      const g = world.groundBelow(x, P.y + 6, z);
      if (g !== null && Math.abs(g - P.y) < 8) { m.pos.set(Math.floor(x) + 0.5, g, Math.floor(z) + 0.5); fx.crumble(m.pos, 1); return; }
    }
    // nowhere to stand: hover at the edge of the fog
    const a = Math.random() * Math.PI * 2;
    m.pos.set(P.x + Math.cos(a) * dist, P.y, P.z + Math.sin(a) * dist);
  }
  function findPlaced(p) {
    const cx = Math.floor(p.x), cy = Math.floor(p.y), cz = Math.floor(p.z);
    for (let r = 1; r <= 2; r++)
      for (let x = -r; x <= r; x++) for (let y = 0; y <= 2; y++) for (let z = -r; z <= r; z++) {
        const n = world.get(cx + x, cy + y, cz + z);
        const nb = BLOCK_BY_NUM[n];
        if (n && n !== B('oneBlock') && !nb.use && !nb.reinforced && !world.isReinforced(cx + x, cy + y, cz + z) && !nb.defence && !(x === 0 && z === 0 && y === -1)) return [cx + x, cy + y, cz + z];
      }
    return null;
  }
  // 🎟️ v43 Mister Matinee jumps closer in the dark blink of a film flicker (never through walls, never off a ledge)
  function flickerJump(m, P, distP) {
    const len = Math.min(CARTOON.flickerStep, distP - 1.4);
    if (len <= 0.3) return;
    const base = Math.atan2(P.x - m.pos.x, P.z - m.pos.z);
    for (const off of [0, 0.45, -0.45, 0.9, -0.9]) {
      for (const k of [1, 0.6]) {
        const L = len * k, x = m.pos.x + Math.sin(base + off) * L, z = m.pos.z + Math.cos(base + off) * L;
        const g = world.groundBelow(x, m.pos.y + 3, z);
        if (g === null || Math.abs(g - m.pos.y) > 3 || world.solid(Math.floor(x), Math.floor(g), Math.floor(z)) || world.solid(Math.floor(x), Math.floor(g) + 1, Math.floor(z))) continue;
        if (!world.clearLine(tmp4.copy(m.pos).setY(m.pos.y + 1), tmp3.set(x, g + 1, z))) continue;
        m.pos.set(x, g, z); m.vel.set(0, 0, 0); m.pose = (m.pose + 1 + Math.floor(Math.random() * 3)) % 4; m.flickFails = 0;
        api.flickerJumps = (api.flickerJumps || 0) + 1;
        return;
      }
    }
    m.flickFails = (m.flickFails || 0) + 1;
    if (m.flickFails >= 3 && !m.guardian) { const l = landingNear(P, 5, 10); if (l) { m.pos.copy(l); m.flickFails = 0; m.pose = (m.pose + 1) % 4; api.flickerJumps = (api.flickerJumps || 0) + 1; } }
  }
  function landingNear(P, minD = 3, maxD = 13) {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, d = minD + Math.random() * (maxD - minD);
      const x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
      const g = world.groundBelow(x, P.y + 6, z);
      if (g !== null && Math.abs(g - P.y) < 10 && !world.solid(x, g, z) && !world.solid(x, g + 1, z)) return new THREE.Vector3(Math.floor(x) + 0.5, g, Math.floor(z) + 0.5);
    }
    return null;
  }
  // a block with open air under it (leaves, overhangs) for the Rafter Hanger
  function findCeiling(P) {
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(P.x + (Math.random() - 0.5) * 24), z = Math.floor(P.z + (Math.random() - 0.5) * 24);
      if (Math.hypot(x - P.x, z - P.z) < 4) continue;
      for (let y = Math.floor(P.y) + 7; y >= Math.floor(P.y) + 2; y--) {
        if (world.solid(x, y, z) && !world.solid(x, y - 1, z) && !world.solid(x, y - 2, z) && !world.solid(x, y - 3, z)) return { x, y, z };
      }
    }
    return null;
  }
  api.findCeiling = findCeiling;
  api.spawnHanger = (anchor, opts = {}) => {
    const m = spawn('hanger', new THREE.Vector3(anchor.x + 0.5, 0, anchor.z + 0.5), opts);
    m.pos.y = anchor.y - height(m);
    m.hanging = anchor;
    return m;
  };
  // 🧭 BFS over the block grid. Cells are "standable" when there is a block under them and 2 free blocks of air.
  // Moves: walk, step up 1, drop down up to 3, jump a 1-2 block gap. Returns { nodes, reached }.
  /* 🧱 v38 (kid: "the villagers ai think the fence is a open spot … all mobs are the same"): a fence top is NOT a floor (fences are 1.5 high = can't be stepped onto) */
  const isFence = (x, y, z) => { const n = world.get(x, y, z); return !!(n && BLOCK_BY_NUM[n].fence); };
  const standable = (x, y, z) => world.solid(x, y - 1, z) && !isFence(x, y - 1, z) && !world.solid(x, y, z) && !world.solid(x, y + 1, z);
  function floorCell(p) {
    const x = Math.floor(p.x), z = Math.floor(p.z);
    let y = Math.floor(p.y + 0.05);
    for (let k = 0; k < 6 && !standable(x, y, z); k++) y--;
    return standable(x, y, z) ? { x, y, z } : null;
  }
  // v28: A* (was a plain BFS) — finds longer ways round within the same work, with costs: a step up / drop / gap
  // jump costs more than walking, lava is a no-go (unless fireproof), sneaky monsters pay extra to walk in torchlight,
  // and spots it got stuck on are avoided for a few seconds.
  function findPath(fromP, toP, o = {}) {
    api.pathCalls = (api.pathCalls || 0) + 1;
    const s = floorCell(fromP);
    if (!s) return null;
    const g = floorCell(toP) || { x: Math.floor(toP.x), y: Math.floor(toP.y), z: Math.floor(toP.z) };
    const k = (x, y, z) => ((x - s.x + 512) * 1024 + (z - s.z + 512)) * 512 + (y + 128); // v19: relative to the start (the world is ±50,000 now)
    const hot = o.fireproof ? null : (x, y, z) => isLava(x, y, z) || isLava(x, y - 1, z) || isLava(x, y + 1, z);
    const lights = [];
    if (o.avoidLight) {
      for (const t of world.torches.values()) if (Math.abs(t.position.x - s.x) < 40 && Math.abs(t.position.z - s.z) < 40) lights.push(t.position);
      for (const l of api.lights) lights.push(l);
    }
    const blocked = o.blocked && o.blocked.size ? o.blocked : null;
    if (blocked) for (const [bk, until] of blocked) if (until < (o.now || 0)) blocked.delete(bk);
    const h = (x, y, z) => Math.abs(x - g.x) + Math.abs(z - g.z) + Math.abs(y - g.y) * 1.2;
    const gScore = new Map([[k(s.x, s.y, s.z), 0]]), prevMap = new Map([[k(s.x, s.y, s.z), null]]);
    // binary heap of [f, node]
    const heap = [[h(s.x, s.y, s.z), s]];
    const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; const n = heap.length; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < n && heap[l][0] < heap[m][0]) m = l; if (r < n && heap[r][0] < heap[m][0]) m = r; if (m === i) break; const t = heap[i]; heap[i] = heap[m]; heap[m] = t; i = m; } } return top; };
    let best = s, bestD = Math.hypot(s.x - g.x, (s.y - g.y) * 1.5, s.z - g.z);
    let expanded = 0;
    const closed = new Set();
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (heap.length && expanded < PATH_MAX_NODES) {
      const [, c] = pop();
      const ck = k(c.x, c.y, c.z), cg = gScore.get(ck);
      if (closed.has(ck)) continue;
      closed.add(ck);
      expanded++;
      if (c.x === g.x && c.z === g.z && Math.abs(c.y - g.y) <= 1) { best = c; bestD = 0; break; }
      for (const [dx, dz] of DIRS) {
        const nx = c.x + dx, nz = c.z + dz;
        if (Math.abs(nx - s.x) > 40 || Math.abs(nz - s.z) > 40) continue;
        let n = null, cost = 1;
        if (standable(nx, c.y, nz)) n = { x: nx, y: c.y, z: nz };
        else if (standable(nx, c.y + 1, nz) && !world.solid(c.x, c.y + 2, c.z)) { n = { x: nx, y: c.y + 1, z: nz }; cost = 1.5; }
        else if (!world.solid(nx, c.y, nz) && !world.solid(nx, c.y + 1, nz)) {
          for (let d = 1; d <= 5; d++) { if (world.solid(nx, c.y - d, nz)) { /* v38: drop down up to 4 blocks (was 2) */ if (standable(nx, c.y - d + 1, nz) && d > 1) { n = { x: nx, y: c.y - d + 1, z: nz }; cost = 1 + d * 0.3; } break; } }
          if (!n) {
            // a gap: try to jump 1 or 2 blocks across (same level or one lower)
            for (const far of [2, 3]) {
              const fx2 = c.x + dx * far, fz2 = c.z + dz * far;
              let clear = !world.solid(c.x, c.y + 2, c.z);
              for (let t = 1; t < far && clear; t++) clear = !world.solid(c.x + dx * t, c.y, c.z + dz * t) && !world.solid(c.x + dx * t, c.y + 1, c.z + dz * t) && !world.solid(c.x + dx * t, c.y + 2, c.z + dz * t);
              if (!clear) break;
              if (standable(fx2, c.y, fz2)) { n = { x: fx2, y: c.y, z: fz2, gap: true }; cost = far * 1.4; break; }
              if (standable(fx2, c.y - 1, fz2)) { n = { x: fx2, y: c.y - 1, z: fz2, gap: true }; cost = far * 1.4; break; }
            }
          }
        }
        if (!n) continue;
        if (hot && hot(n.x, n.y, n.z)) continue; // 🌋 never into lava
        if (blocked && blocked.has(n.x + ',' + n.y + ',' + n.z)) continue;
        if (lights.length) for (const L of lights) { const ddx = L.x - n.x - 0.5, ddz = L.z - n.z - 0.5; if (ddx * ddx + ddz * ddz < 25 && Math.abs(L.y - n.y) < 5) { cost += 3; break; } } // 🕯️ sneaky ones keep to the dark
        const nk = k(n.x, n.y, n.z), ng = cg + cost;
        const old = gScore.get(nk);
        if (old !== undefined && old <= ng) continue;
        gScore.set(nk, ng);
        prevMap.set(nk, c);
        push([ng + h(n.x, n.y, n.z), n]);
        const d = Math.hypot(n.x - g.x, (n.y - g.y) * 1.5, n.z - g.z);
        if (d < bestD) { bestD = d; best = n; }
      }
    }
    const nodes = [];
    for (let c = best; c; c = prevMap.get(k(c.x, c.y, c.z))) nodes.push(c);
    nodes.reverse();
    return { nodes, reached: bestD < 1.6 };
  }
  // 🛡️ v32: can a Shield guard taunt this monster? (plain walkers only: not bosses, flyers, scripted or special-sense ones)
  api.canTaunt = (m) => m.alive && !m.guardian && !m.scripted && !m.hanging && !(m.riseT > 0) && !m.def.flies && !OWN_SENSES(m.def) && !m.revealing && m.state !== 'emerge';
  api.findPath = findPath;
  api.standable = standable;
  api.landingNear = landingNear;
  api.nearTorch = nearTorch;
  return api;
}
