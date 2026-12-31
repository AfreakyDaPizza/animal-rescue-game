// 🧢 v27 B: the powers of the 6 new classes (kid's designs, Issue #41). main.js only calls the hooks below,
// so the class rules live in one place:
//   🧨 Demolitions  bullet hits splash nearby monsters, Hidden Mines hit harder, mining sometimes breaks a little
//                   cluster of the same block, and blasts (Treeper explosions) never hurt you.
//   🔦 Watchman     [Class ability] toggles a tight, long flashlight beam. Monsters caught in it are slowed for a
//                   moment (then they get used to it for a few seconds). Light-hating monsters (Hollow Dweller,
//                   The Unlit, The Shroud…) react to it exactly like the weapon flashlight.
//   🧲 Scavenger    pulls drops from much further away; a kill can refund ammo for the gun you hold or salvage a block.
//   👻 Phantom      [Class ability] a quick dash + 2.2 s phase: monsters lose track of you. Lower max health.
//   🔧 Artificer    every life starts with a Sentry Turret + 9mm for it + Barbed Fence; guns reload faster and your
//                   turrets / Tesla Coils fire faster.
//   🦇 Bloodhound   marks monsters near you through walls + darkness (red when hurt below half), and hits wounded
//                   monsters (< 50% hp) harder.
// 🆕 v53 (Issue #41 "add more classes"): 6 more T powers, numbers in CLASS_POWERS (balance.js), code in createV53Powers below:
//   🧭 Pathfinder   ore + loot chest markers through walls       🧪 Alchemist  random buff potion (game.classBuff)
//   🕰️ Chronist     slows monsters around you (no flashing)       🐺 Beastmaster Spirit Wolf that distracts + nips monsters
//   🛡️ Bulwark      temporary energy wall monsters can't cross    ⚡ Stormcaller lightning strike on a monster area
// API: createClassPowers(deps) → { update(dt, ctx), lamp(headLamp), phased(), onKill(m), afterBreak(hit, canDrop),
//                                  onBulletHit(m, dmg, at), startLife(), hurtFilter(o), reset() }
import * as THREE from 'three';
import { GUNS, CLASS_POWERS } from './data/balance.js';
import { ITEMS } from './data/items.js';
import { BLOCK_BY_NUM, B } from './data/blocks.js';
import { audio } from './audio.js';

export const PHANTOM = { cooldown: 14, phase: 2.2, push: 13, up: 3 };
export const WATCHMAN = { range: 34, cone: 0.965, slowFor: 1.6, immuneFor: 5, slowMul: 0.3 };
export const BLOODHOUND = { range: 28, woundedAt: 0.5 };

export function createClassPowers({ scene, player, monsters, world, ui, mods, drops, defences, game, input, KEY, onKill, heal }) {
  const P = {};
  let cd = 0, phaseT = 0, beamOn = false, readyTold = true;
  // ---- small HUD pill for the class ability (bottom middle, above the hotbar) ----
  const css = document.createElement('style');
  css.textContent = `#abilityPill{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);padding:4px 12px;border-radius:999px;background:rgba(10,10,20,.72);border:2px solid var(--ac,#fff);color:#fff;font:600 13px Fredoka,Trebuchet MS,sans-serif;pointer-events:none;z-index:6;white-space:nowrap}
#abilityPill.cool{opacity:.65}#abilityPill kbd{margin-left:6px}
#phaseFx{position:fixed;inset:0;pointer-events:none;z-index:5;background:radial-gradient(ellipse at center,rgba(160,200,255,0) 45%,rgba(150,190,255,.38) 100%);opacity:0;transition:opacity .25s}`;
  document.head.appendChild(css);
  const pill = document.createElement('div'); pill.id = 'abilityPill'; pill.hidden = true; document.body.appendChild(pill);
  const phaseFx = document.createElement('div'); phaseFx.id = 'phaseFx'; document.body.appendChild(phaseFx);
  const keyName = () => { const c = KEY.ability || 'KeyT'; return c.replace(/^Key|^Digit/, ''); };

  // ---- 🦇 Bloodhound markers (a ring + chevron above each monster, seen through walls) ----
  const markTex = (red) => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.strokeStyle = red ? '#ff3b3b' : '#ffb347'; g.lineWidth = 5;
    g.beginPath(); g.arc(32, 24, 14, 0, Math.PI * 2); g.stroke();
    g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(32, 60); g.lineTo(22, 44); g.lineTo(42, 44); g.closePath(); g.fill();
    if (red) { g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.fillText('!', 32, 31); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const texN = markTex(false), texR = markTex(true);
  const marks = [];
  function hideMarks() { for (const mk of marks) mk.visible = false; }

  const cls = () => mods();
  const v53 = createV53Powers({ scene, player, monsters, world, ui, game, onKill, heal });
  P.v53 = v53; /* test hook: game.dev.classPowers */
  P.reset = () => { cd = 0; phaseT = 0; beamOn = false; hideMarks(); phaseFx.style.opacity = 0; pill.hidden = true; v53.reset(); };
  P.phased = () => phaseT > 0;
  P.beamOn = () => beamOn;

  // called every frame of a run. ctx: { dt, enabled, eye, dir }
  P.update = (dt, ctx) => {
    const M = cls();
    // monsters / drops / defences read these each frame
    drops.magnetMul = M.magnet || 1;
    if (defences) { defences.rateMul = M.defenceRate || 1; defences.blastMul = M.blastDmg || 1; }
    monsters.dmgMul = M.woundedDmg ? (m) => (m.hp < m.maxHp * BLOODHOUND.woundedAt ? M.woundedDmg : 1) : null;
    cd = Math.max(0, cd - dt);
    phaseT = Math.max(0, phaseT - dt);
    phaseFx.style.opacity = phaseT > 0 ? Math.min(1, phaseT / 0.4) : 0;
    const hasAbility = M.dash || M.beam || M.power;
    // ---- the class ability key ----
    if (hasAbility && ctx.enabled && input.pressed(KEY.ability || 'KeyT')) {
      if (M.dash) {
        if (cd > 0) { audio.play('dry'); ui.toast(`👻 Dash ready in ${Math.ceil(cd)}s`, '#c8d8ff'); }
        else {
          const f = ctx.dir.clone().setY(0);
          if (f.lengthSq() < 1e-4) f.set(0, 0, -1);
          f.normalize().multiplyScalar(PHANTOM.push);
          player.knock(f, PHANTOM.up);
          phaseT = PHANTOM.phase; cd = PHANTOM.cooldown; readyTold = false;
          audio.play('dash');
          ui.toast('👻 PHASE! Monsters lose track of you…', '#c8d8ff');
          // drop aggro: chasers forget you, lunges stop
          for (const m of monsters.list) if (m.alive) { m.spotted = 0; m.sprintT = 0; m.charging = false; m.lungeT = 0; m.attackT = 0; }
        }
      } else if (M.power) {
        v53.use(M.power, ctx);
      } else if (M.beam) {
        beamOn = !beamOn;
        audio.play('click');
        ui.toast(beamOn ? '🔦 Beam ON' : '🔦 Beam off', '#fff3b0');
      }
    }
    if (!M.beam) beamOn = false;
    if (M.dash && cd <= 0 && !readyTold) { readyTold = true; ui.toast('👻 Dash ready!', '#c8d8ff'); }
    // HUD pill
    v53.update(dt, ctx, M.power);
    if (M.power) {
      pill.hidden = false;
      const pi = v53.pill(M.power);
      pill.style.setProperty('--ac', pi.color);
      const html = `${pi.text}<kbd>${keyName()}</kbd>`;
      if (pill._h !== html) { pill.innerHTML = html; pill._h = html; }
      pill.classList.toggle('cool', pi.cool);
    } else if (hasAbility) {
      pill.hidden = false;
      pill.style.setProperty('--ac', M.dash ? '#a9c4ff' : '#ffe27a');
      const txt = M.dash ? (cd > 0 ? `👻 Dash ${Math.ceil(cd)}s` : '👻 Dash ready') : beamOn ? '🔦 Beam ON' : '🔦 Beam off';
      const html = `${txt}<kbd>${keyName()}</kbd>`;
      if (pill._h !== html) { pill.innerHTML = html; pill._h = html; }
      pill.classList.toggle('cool', !!(M.dash && cd > 0));
    } else pill.hidden = true;

    // ---- 🔦 Watchman beam: slow monsters caught in it ----
    if (beamOn) {
      const tmp = new THREE.Vector3();
      for (const m of monsters.list) {
        if (!m.alive || m.def.boss) continue;
        m.beamCd = Math.max(0, (m.beamCd || 0) - dt);
        const c = tmp.copy(m.pos); c.y += monsters.height(m) * 0.6;
        const d = c.distanceTo(ctx.eye);
        if (d > WATCHMAN.range) { m.beamT = 0; continue; }
        const dot = c.clone().sub(ctx.eye).normalize().dot(ctx.dir);
        if (dot < WATCHMAN.cone || m.beamCd > 0 || !world.clearLine(ctx.eye.clone(), c.clone())) { m.beamT = 0; continue; }
        m.beamT = (m.beamT || 0) + dt;
        if (m.beamT < WATCHMAN.slowFor) { m.stunT = 0.2; m.stunMul = WATCHMAN.slowMul; }
        else { m.beamCd = WATCHMAN.immuneFor; m.beamT = 0; } // it gets used to the light for a while
      }
    }

    // ---- 🦇 Bloodhound markers ----
    if (M.track) {
      let i = 0;
      for (const m of monsters.list) {
        if (!m.alive || m.buried) continue;
        if (m.pos.distanceTo(player.pos) > (M.track || BLOODHOUND.range)) continue;
        let mk = marks[i];
        if (!mk) { mk = new THREE.Sprite(new THREE.SpriteMaterial({ map: texN, depthTest: false, transparent: true, fog: false })); mk.renderOrder = 998; scene.add(mk); marks.push(mk); }
        const hurtMuch = m.hp < m.maxHp * BLOODHOUND.woundedAt;
        if (mk.material.map !== (hurtMuch ? texR : texN)) { mk.material.map = hurtMuch ? texR : texN; mk.material.needsUpdate = true; }
        const h = monsters.height(m);
        mk.position.set(m.pos.x, m.pos.y + h + 0.5, m.pos.z);
        const s = 0.45 + Math.min(1, m.pos.distanceTo(player.pos) / 25) * 0.5;
        mk.scale.set(s, s, 1);
        mk.visible = true;
        i++;
      }
      for (; i < marks.length; i++) marks[i].visible = false;
    } else hideMarks();
  };

  // 🔦 after main.js sets the head lamp for the frame: the Watchman beam replaces it (narrow + long)
  P.lamp = (lamp) => {
    if (!beamOn) return false;
    lamp.intensity = 6; lamp.distance = 48; lamp.angle = 0.24; lamp.penumbra = 0.35;
    return true;
  };

  // 🧲 Scavenger: on a kill, maybe refund ammo for the held gun or salvage a block
  P.onKill = (m, held) => {
    const M = cls();
    if (!M.salvage || Math.random() > M.salvage) return null;
    const gun = held && ITEMS[held.id]?.gun;
    if (gun && Math.random() < 0.65) {
      const G = GUNS[gun];
      const n = Math.max(2, Math.round(G.mag * (G.spinUp ? 0.1 : 0.35)));
      return [G.ammo, n, `🧲 +${n} ${ITEMS[G.ammo].name}`];
    }
    const id = ['cobble', 'driftPlanks', 'stoneBrick', 'ironIngot'][Math.floor(Math.random() * 4)];
    const n = id === 'ironIngot' ? 1 : 2;
    return [id, n, `🧲 Salvaged ${n} ${ITEMS[id]?.name || id}`];
  };

  // 🧨 Demolitions: a mined block sometimes takes 1–2 touching blocks of the same kind with it
  P.afterBreak = (hit, num, breakFn) => {
    const M = cls();
    if (!M.cluster || num === B('oneBlock') || Math.random() > M.cluster) return 0;
    const b = BLOCK_BY_NUM[num];
    if (!b || b.use || b.reinforced || b.defence || b.hard >= 90 || b.water || b.crop) return 0;
    const n6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].sort(() => Math.random() - 0.5);
    let got = 0;
    for (const [dx, dy, dz] of n6) {
      const x = hit.x + dx, y = hit.y + dy, z = hit.z + dz;
      if (world.get(x, y, z) !== num || world.isReinforced?.(x, y, z)) continue;
      breakFn(x, y, z, num);
      if (++got >= 2) break;
    }
    return got;
  };

  // 🧨 Demolitions splash: part of every bullet hit also hurts other monsters close to it
  P.onBulletHit = (m, dmg, at, onKill) => {
    const M = cls();
    if (!M.splash) return;
    for (const o of monsters.list) {
      if (!o.alive || o === m) continue;
      const d = o.pos.distanceTo(at);
      if (d < 2.6) monsters.hurt(o, dmg * M.splash * (1 - d / 3.2), { onKill });
    }
  };

  // 🔧 Artificer: a free little defence kit at the start of every life
  P.startLife = (inv) => {
    const M = cls();
    if (M.startKit) for (const [id, n] of M.startKit) inv.add(id, n); /* 🆕 v53 class starting kits */
    if (!M.kit) return;
    inv.add('sentry', 1);
    inv.add('rounds9mm', 32);
    inv.add('barbedFence', 6);
  };

  // filter a hit before it lands (return false = ignore it)
  P.hurtFilter = (o) => !(o && o.blast && cls().blastProof);
  return P;
}

// ───────────────────────── 🆕 v53: 6 new class powers (T key, VR: right stick click) ─────────────────────────
// All targets are monsters only (never you, animals or villagers). No flashing: every glow fades in / out smoothly.
const POTIONS = [
  { id: 'swift', name: 'Swiftness', icon: '💨', color: '#8fe3ff', mods: { speed: 1.35, jump: 1.2 } },
  { id: 'might', name: 'Might', icon: '💪', color: '#ff8a6a', mods: { gunDmg: 1.35, meleeDmg: 1.5 } },
  { id: 'iron', name: 'Iron Skin', icon: '🪨', color: '#c8c8d8', mods: { armor: 0.55 } },
  { id: 'mend', name: 'Mending', icon: '💚', color: '#7dff9a', mods: { regen: 3 }, heal: true },
  { id: 'haste', name: 'Haste', icon: '⛏️', color: '#ffd76a', mods: { breakSpeed: 1.8, reload: 0.7 } },
];
const ORE_COLORS = { sootOre: '#5a5a5a', copperOre: '#e07a3a', rustOre: '#d8b08a', goldOre: '#ffd700', gunmetalOre: '#7f98b0', glimmerOre: '#7ff5ff', emeraldOre: '#3fe86a', armsOre: '#b0c4de', emberiteOre: '#ff6a2a', voidshardOre: '#b07aff', cindershardOre: '#ff9a4a', duskforgeOre: '#ff4fd8' };
const LOOT_IDS = ['lootCrate', 'cinderChest', 'ruinChest', 'nightCache'];
const POWER_INFO = {
  pathfinder: { icon: '🧭', name: 'Pathfind', color: '#7dffc0' },
  alchemist: { icon: '🧪', name: 'Brew', color: '#d09aff' },
  chronist: { icon: '🕰️', name: 'Slow time', color: '#ffd98a' },
  beastmaster: { icon: '🐺', name: 'Spirit Wolf', color: '#bcd6ff' },
  bulwark: { icon: '🛡️', name: 'Energy Wall', color: '#7fc8ff' },
  stormcaller: { icon: '⚡', name: 'Lightning', color: '#fff27a' },
};

function createV53Powers({ scene, player, monsters, world, ui, game, onKill, heal }) {
  const V = {};
  const cds = {}; /* cooldown left per power */
  let potion = null, potionT = 0;
  let wolf = null, wall = null, strike = null, chrono = null, oreT = 0;
  const oreMarks = [];
  const tmp = new THREE.Vector3();
  const alive = () => monsters.list.filter((m) => m.alive && !m.buried);
  const solidAt = (x, y, z) => { const n = world.get(Math.floor(x), Math.floor(y), Math.floor(z)); if (!n) return false; const b = BLOCK_BY_NUM[n]; return !!b && !b.water && !b.cross && !b.torch && !b.low && !b.fluid && !b.lava; };
  const groundY = (x, y, z) => { for (let yy = Math.floor(y) + 2; yy > Math.floor(y) - 14; yy--) if (solidAt(x, yy, z) && !solidAt(x, yy + 1, z)) return yy + 1; return y; };
  const hurt = (m, d) => monsters.hurt(m, m.def.boss ? d * 0.5 : d, { onKill });

  // ---- 🧭 Pathfinder: marker sprites (cached texture per colour) ----
  const texCache = {};
  function markerTex(color, loot) {
    const k = color + (loot ? 'L' : '');
    if (texCache[k]) return texCache[k];
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = color; g.strokeStyle = '#fff'; g.lineWidth = 3;
    g.beginPath();
    if (loot) g.rect(18, 22, 28, 22); else { g.moveTo(32, 12); g.lineTo(48, 32); g.lineTo(32, 52); g.lineTo(16, 32); g.closePath(); }
    g.fill(); g.stroke();
    if (loot) { g.fillStyle = '#ffe08a'; g.fillRect(29, 28, 6, 8); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return (texCache[k] = t);
  }
  function pathfind() {
    const C = CLASS_POWERS.pathfinder;
    const want = {};
    BLOCK_BY_NUM.forEach((b, n) => { if (b && ORE_COLORS[b.id]) want[n] = [ORE_COLORS[b.id], false]; else if (b && LOOT_IDS.includes(b.id)) want[n] = ['#a8703a', true]; });
    const px = Math.floor(player.pos.x), py = Math.floor(player.pos.y), pz = Math.floor(player.pos.z), R = C.radius, H = C.height;
    const found = [];
    for (let x = px - R; x <= px + R; x++) for (let z = pz - R; z <= pz + R; z++) for (let y = py - H; y <= py + H; y++) {
      const w = want[world.get(x, y, z)];
      if (w) found.push({ x, y, z, w, d: (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2 });
    }
    found.sort((a, b) => a.d - b.d);
    const list = found.slice(0, C.max);
    for (let i = 0; i < list.length; i++) {
      let mk = oreMarks[i];
      if (!mk) { mk = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, fog: false })); mk.renderOrder = 997; scene.add(mk); oreMarks.push(mk); }
      const f = list[i];
      mk.material.map = markerTex(f.w[0], f.w[1]); mk.material.needsUpdate = true;
      mk.position.set(f.x + 0.5, f.y + 0.5, f.z + 0.5);
      mk.scale.set(0.7, 0.7, 1);
      mk.visible = true;
    }
    for (let i = list.length; i < oreMarks.length; i++) oreMarks[i].visible = false;
    oreT = list.length ? C.seconds : 0;
    const ores = list.filter((f) => !f.w[1]).length, loot = list.length - ores;
    ui.toast(list.length ? `🧭 Found ${ores} ore${ores === 1 ? '' : 's'}${loot ? ` + ${loot} loot chest${loot === 1 ? '' : 's'}` : ''} nearby` : '🧭 No ores or chests nearby…', '#7dffc0');
    audio.play('beep');
    return list.length;
  }

  // ---- 🐺 Beastmaster: a blocky Spirit Wolf (original), glowing soft blue ----
  function buildWolf() {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: '#a9c6ee', emissive: '#3a5a8a', emissiveIntensity: 0.6, transparent: true, opacity: 0.88 });
    const dark = new THREE.MeshLambertMaterial({ color: '#5a7aa8', emissive: '#22385a', emissiveIntensity: 0.5, transparent: true, opacity: 0.88 });
    const eye = new THREE.MeshBasicMaterial({ color: '#e8fbff' });
    const box = (w, h, d, m, x, y, z, parent = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
    box(0.5, 0.45, 1.0, mat, 0, 0.7, 0); /* body */
    box(0.56, 0.5, 0.42, mat, 0, 0.76, 0.32); /* chest ruff */
    const head = new THREE.Group(); head.position.set(0, 0.95, 0.62); g.add(head);
    box(0.4, 0.36, 0.36, mat, 0, 0, 0, head);
    box(0.2, 0.16, 0.26, dark, 0, -0.06, 0.28, head); /* snout */
    box(0.1, 0.16, 0.06, dark, -0.12, 0.25, -0.04, head); box(0.1, 0.16, 0.06, dark, 0.12, 0.25, -0.04, head); /* ears */
    box(0.07, 0.06, 0.02, eye, -0.1, 0.06, 0.18, head); box(0.07, 0.06, 0.02, eye, 0.1, 0.06, 0.18, head);
    const legs = [];
    for (const [x, z] of [[-0.16, 0.36], [0.16, 0.36], [-0.16, -0.36], [0.16, -0.36]]) {
      const p = new THREE.Group(); p.position.set(x, 0.5, z); g.add(p);
      box(0.14, 0.5, 0.14, dark, 0, -0.25, 0, p); legs.push(p);
    }
    const tail = new THREE.Group(); tail.position.set(0, 0.85, -0.5); g.add(tail);
    box(0.12, 0.12, 0.5, mat, 0, 0.08, -0.22, tail); tail.rotation.x = 0.5;
    const glow = new THREE.PointLight('#8fb8ff', 1.2, 6); glow.position.set(0, 1, 0); g.add(glow);
    return { group: g, head, legs, tail, mats: [mat, dark], glow };
  }
  function summonWolf(ctx) {
    dropWolf();
    const f = ctx.dir.clone().setY(0); if (f.lengthSq() < 1e-4) f.set(0, 0, -1); f.normalize();
    const w = buildWolf();
    const p = player.pos.clone().addScaledVector(f, 1.6);
    p.y = groundY(p.x, player.pos.y + 0.5, p.z);
    w.group.position.copy(p);
    scene.add(w.group);
    wolf = { ...w, t: CLASS_POWERS.beastmaster.seconds, biteCd: 0, step: 0 };
    audio.play('yip');
    ui.toast('🐺 Spirit Wolf! It keeps monsters busy…', '#bcd6ff');
  }
  function dropWolf() {
    if (!wolf) return;
    scene.remove(wolf.group);
    wolf.group.traverse((o) => { o.geometry?.dispose?.(); });
    for (const m of wolf.mats) m.dispose();
    wolf = null;
  }
  function wolfStep(dt) {
    const C = CLASS_POWERS.beastmaster, g = wolf.group;
    wolf.t -= dt; wolf.biteCd -= dt;
    const fade = Math.min(1, wolf.t / 0.8);
    for (const m of wolf.mats) m.opacity = 0.88 * fade;
    wolf.glow.intensity = 1.2 * fade;
    if (wolf.t <= 0) { dropWolf(); return; }
    let best = null, bd = C.hunt;
    for (const m of alive()) { const d = m.pos.distanceTo(g.position); if (d < bd) { bd = d; best = m; } }
    let goal = best ? best.pos : player.pos.clone().add(tmp.set(Math.sin(wolf.t) * 2, 0, Math.cos(wolf.t) * 2));
    const dx = goal.x - g.position.x, dz = goal.z - g.position.z, dist = Math.hypot(dx, dz);
    const stopAt = best ? 1.2 : 2.2;
    let moving = false;
    if (dist > stopAt) {
      const sp = Math.min(dist - stopAt, C.speed * dt);
      g.position.x += (dx / dist) * sp; g.position.z += (dz / dist) * sp;
      moving = true;
    }
    if (dist > 0.01) g.rotation.y = Math.atan2(dx, dz);
    /* spirit wolf glides over the ground: follow the ground height smoothly */
    const gy = groundY(g.position.x, g.position.y + 0.5, g.position.z);
    g.position.y += (gy - g.position.y) * Math.min(1, dt * 8);
    if (g.position.distanceTo(player.pos) > 60) { g.position.copy(player.pos); }
    wolf.step += dt * (moving ? 14 : 3);
    wolf.legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(wolf.step + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 : 0));
    wolf.tail.rotation.y = Math.sin(wolf.step * 0.7) * 0.5;
    wolf.head.rotation.x = best && bd < 2.5 ? -0.25 : 0;
    /* distract: monsters close to the wolf forget you and slow down while they deal with it */
    for (const m of alive()) {
      if (m.def.boss) continue;
      if (m.pos.distanceTo(g.position) < C.reach) { m.spotted = 0; m.sprintT = 0; m.charging = false; m.lungeT = 0; m.stunT = Math.max(m.stunT || 0, 0.25); m.stunMul = 0.2; }
    }
    if (best && bd < 2.2 && wolf.biteCd <= 0) { wolf.biteCd = C.biteEvery; hurt(best, C.bite); audio.play('yip'); }
  }

  // ---- 🛡️ Bulwark: a see-through energy wall ----
  function raiseWall(ctx) {
    dropWall();
    const C = CLASS_POWERS.bulwark;
    const f = ctx.dir.clone().setY(0); if (f.lengthSq() < 1e-4) f.set(0, 0, -1); f.normalize();
    const c = player.pos.clone().addScaledVector(f, C.dist);
    c.y = groundY(c.x, player.pos.y + 0.5, c.z);
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: '#6fc4ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const pane = new THREE.Mesh(new THREE.BoxGeometry(C.width, C.height, 0.18), mat); pane.position.y = C.height / 2; g.add(pane);
    const edgeMat = new THREE.LineBasicMaterial({ color: '#d8f2ff', transparent: true, opacity: 0 });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(pane.geometry), edgeMat); edges.position.copy(pane.position); g.add(edges);
    /* soft hexagon-ish grid lines across the pane */
    const pts = [];
    for (let x = -C.width / 2 + 0.7; x < C.width / 2; x += 0.7) pts.push(x, 0, 0.1, x, C.height, 0.1);
    for (let y = 0.6; y < C.height; y += 0.6) pts.push(-C.width / 2, y, 0.1, C.width / 2, y, 0.1);
    const gridGeo = new THREE.BufferGeometry(); gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const gridMat = new THREE.LineBasicMaterial({ color: '#a8dcff', transparent: true, opacity: 0 });
    g.add(new THREE.LineSegments(gridGeo, gridMat));
    g.position.copy(c);
    g.rotation.y = Math.atan2(f.x, f.z);
    scene.add(g);
    wall = { group: g, mats: [mat, edgeMat, gridMat], t: C.seconds, age: 0, c, n: f.clone(), side: new THREE.Vector3(f.z, 0, -f.x) };
    audio.play('mirrorChime');
    ui.toast('🛡️ Energy wall up!', '#7fc8ff');
  }
  function dropWall() {
    if (!wall) return;
    scene.remove(wall.group);
    wall.group.traverse((o) => o.geometry?.dispose?.());
    for (const m of wall.mats) m.dispose();
    wall = null;
  }
  function wallStep(dt) {
    const C = CLASS_POWERS.bulwark;
    wall.t -= dt; wall.age += dt;
    if (wall.t <= 0) { dropWall(); return; }
    const a = Math.min(1, wall.age / 0.4) * Math.min(1, wall.t / 0.8); /* smooth fade in / out, no flicker */
    wall.mats[0].opacity = 0.26 * a; wall.mats[1].opacity = 0.9 * a; wall.mats[2].opacity = 0.35 * a;
    for (const m of alive()) {
      const rx = m.pos.x - wall.c.x, rz = m.pos.z - wall.c.z;
      const lx = rx * wall.side.x + rz * wall.side.z, lz = rx * wall.n.x + rz * wall.n.z;
      const r = 0.5, half = C.width / 2 + r, th = 0.35 + r;
      const inY = m.pos.y > wall.c.y - 1.5 && m.pos.y < wall.c.y + C.height;
      if (Math.abs(lx) > half || !inY) { m._bwSide = undefined; continue; }
      if (Math.abs(lz) >= th) { m._bwSide = Math.sign(lz); continue; }
      const sd = m._bwSide ?? (Math.sign(lz) || 1);
      const push = sd * th - lz;
      m.pos.x += wall.n.x * push; m.pos.z += wall.n.z * push;
      m.charging = false; m.lungeT = 0;
    }
  }

  // ---- ⚡ Stormcaller: lightning where you aim ----
  function callStrike(ctx) {
    const C = CLASS_POWERS.stormcaller;
    let at = null, bestDot = 0.9;
    for (const m of alive()) {
      tmp.copy(m.pos).setY(m.pos.y + monsters.height(m) * 0.5).sub(ctx.eye);
      const d = tmp.length(); if (d > C.range) continue;
      const dot = tmp.normalize().dot(ctx.dir);
      if (dot > bestDot) { bestDot = dot; at = m.pos.clone(); }
    }
    if (!at) {
      const p = ctx.eye.clone();
      for (let t = 0; t < C.range; t += 0.5) { p.copy(ctx.eye).addScaledVector(ctx.dir, t); if (solidAt(p.x, p.y, p.z)) { at = p.clone(); at.y = Math.floor(p.y) + 1; break; } }
      if (!at) { at = ctx.eye.clone().addScaledVector(ctx.dir, 20); at.y = groundY(at.x, at.y, at.z); }
    }
    /* warning ring on the ground (steady glow growing in, not blinking) */
    const ringMat = new THREE.MeshBasicMaterial({ color: '#fff27a', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(C.radius - 0.35, C.radius, 40), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.copy(at).setY(at.y + 0.06);
    scene.add(ring);
    strike = { at, ring, ringMat, t: 0, hit: false, bolt: null, boltMat: null, light: null };
    audio.play('zap');
    ui.toast('⚡ Lightning incoming!', '#fff27a');
  }
  function boltGeo(at) {
    const pts = []; let x = at.x, z = at.z;
    for (let y = at.y + 40; y > at.y; y -= 2.5) { const nx = at.x + (Math.random() - 0.5) * 1.6, nz = at.z + (Math.random() - 0.5) * 1.6; pts.push(x, y, z, nx, Math.max(at.y, y - 2.5), nz); x = nx; z = nz; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g;
  }
  function strikeStep(dt) {
    const C = CLASS_POWERS.stormcaller, s = strike;
    s.t += dt;
    if (!s.hit) {
      s.ringMat.opacity = Math.min(0.75, s.t / C.delay * 0.75);
      if (s.t >= C.delay) {
        s.hit = true;
        s.boltMat = new THREE.LineBasicMaterial({ color: '#fffbd0', transparent: true, opacity: 1 });
        s.bolt = new THREE.LineSegments(boltGeo(s.at), s.boltMat); scene.add(s.bolt);
        s.light = new THREE.PointLight('#fff2a8', 6, 18); s.light.position.copy(s.at).setY(s.at.y + 2); scene.add(s.light);
        audio.play('stomp');
        let n = 0;
        for (const m of alive()) {
          const d = Math.hypot(m.pos.x - s.at.x, m.pos.z - s.at.z);
          if (d < C.radius && Math.abs(m.pos.y - s.at.y) < 6) { hurt(m, C.dmg * (1 - 0.5 * d / C.radius)); m.stunT = Math.max(m.stunT || 0, 0.8); m.stunMul = 0.2; n++; }
        }
        if (n) ui.toast(`⚡ Struck ${n} monster${n === 1 ? '' : 's'}!`, '#fff27a');
        s.t = 0;
      }
      return;
    }
    /* after the hit: everything fades out smoothly over ~0.7 s */
    const k = Math.max(0, 1 - s.t / 0.7);
    s.boltMat.opacity = k; s.ringMat.opacity = 0.75 * k; s.light.intensity = 6 * k;
    if (k <= 0) dropStrike();
  }
  function dropStrike() {
    if (!strike) return;
    const s = strike;
    scene.remove(s.ring); s.ring.geometry.dispose(); s.ringMat.dispose();
    if (s.bolt) { scene.remove(s.bolt); s.bolt.geometry.dispose(); s.boltMat.dispose(); }
    if (s.light) { scene.remove(s.light); s.light.dispose?.(); }
    strike = null;
  }

  // ---- 🕰️ Chronist: slow monsters around you ----
  function slowTime() {
    const C = CLASS_POWERS.chronist;
    let n = 0;
    for (const m of alive()) {
      if (m.pos.distanceTo(player.pos) > C.radius) continue;
      m.stunT = Math.max(m.stunT || 0, m.def.boss ? C.seconds * 0.5 : C.seconds); m.stunMul = C.slowMul; m.lungeT = 0; m.charging = false; n++;
    }
    dropChrono();
    const mat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false });
    const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
    sph.position.copy(player.pos); scene.add(sph);
    chrono = { sph, mat, t: 0 };
    audio.play('bell');
    ui.toast(n ? `🕰️ Time slows for ${n} monster${n === 1 ? '' : 's'}…` : '🕰️ Time slows… (no monsters near)', '#ffd98a');
    return n;
  }
  function chronoStep(dt) {
    const C = CLASS_POWERS.chronist;
    chrono.t += dt;
    const g = Math.min(1, chrono.t / 0.9);
    chrono.sph.scale.setScalar(0.5 + C.radius * (1 - (1 - g) * (1 - g)));
    chrono.sph.position.copy(player.pos);
    chrono.mat.opacity = 0.22 * (1 - Math.min(1, chrono.t / 1.6));
    if (chrono.t >= 1.6) dropChrono();
  }
  function dropChrono() { if (!chrono) return; scene.remove(chrono.sph); chrono.sph.geometry.dispose(); chrono.mat.dispose(); chrono = null; }

  // ---- 🧪 Alchemist: random potion buff (main.js mods() multiplies game.classBuff in) ----
  function brew() {
    const C = CLASS_POWERS.alchemist;
    let pick = POTIONS[Math.floor(Math.random() * POTIONS.length)];
    if (potion && pick.id === potion.id) pick = POTIONS[(POTIONS.indexOf(pick) + 1) % POTIONS.length]; /* a different one each time */
    potion = pick; potionT = C.seconds;
    game.classBuff = pick.mods;
    if (pick.heal) heal?.(C.mendHeal);
    audio.play('slosh'); audio.play('heal');
    ui.toast(`🧪 ${pick.icon} Potion of ${pick.name}! (${C.seconds}s)`, pick.color);
    return pick.id;
  }
  function endPotion() { potion = null; potionT = 0; game.classBuff = null; }

  V.use = (power, ctx) => {
    const C = CLASS_POWERS[power], info = POWER_INFO[power];
    if (!C || !info) return;
    if ((cds[power] || 0) > 0) { audio.play('dry'); ui.toast(`${info.icon} ${info.name} ready in ${Math.ceil(cds[power])}s`, info.color); return; }
    cds[power] = C.cooldown;
    if (power === 'pathfinder') pathfind();
    else if (power === 'alchemist') brew();
    else if (power === 'chronist') slowTime();
    else if (power === 'beastmaster') summonWolf(ctx);
    else if (power === 'bulwark') raiseWall(ctx);
    else if (power === 'stormcaller') callStrike(ctx);
  };
  V.update = (dt, ctx, power) => {
    for (const k in cds) {
      const was = cds[k];
      cds[k] = Math.max(0, was - dt);
      if (was > 0 && cds[k] === 0 && k === power) { const i = POWER_INFO[k]; ui.toast(`${i.icon} ${i.name} ready!`, i.color); }
    }
    if (potion) { potionT -= dt; if (potionT <= 0 || power !== 'alchemist') { endPotion(); if (power === 'alchemist') ui.toast('🧪 The potion wore off', '#d09aff'); } }
    if (wolf) { if (power !== 'beastmaster') dropWolf(); else wolfStep(dt); }
    if (wall) wallStep(dt);
    if (strike) strikeStep(dt);
    if (chrono) chronoStep(dt);
    if (oreT > 0) {
      oreT -= dt;
      const a = Math.min(1, oreT / 2.5);
      for (const mk of oreMarks) if (mk.visible) mk.material.opacity = a;
      if (oreT <= 0 || power !== 'pathfinder') { oreT = 0; for (const mk of oreMarks) mk.visible = false; }
    }
  };
  V.pill = (power) => {
    const i = POWER_INFO[power], c = cds[power] || 0;
    let text = c > 0 ? `${i.icon} ${i.name} ${Math.ceil(c)}s` : `${i.icon} ${i.name} ready`;
    if (power === 'alchemist' && potion) text = `🧪 ${potion.icon} ${potion.name} ${Math.ceil(potionT)}s · ${c > 0 ? Math.ceil(c) + 's' : 'ready'}`;
    if (power === 'beastmaster' && wolf) text = `🐺 Wolf ${Math.ceil(wolf.t)}s · ${Math.ceil(c)}s`;
    if (power === 'bulwark' && wall) text = `🛡️ Wall ${Math.ceil(wall.t)}s · ${Math.ceil(c)}s`;
    return { text, color: i.color, cool: c > 0 };
  };
  V.reset = () => { for (const k in cds) cds[k] = 0; endPotion(); dropWolf(); dropWall(); dropStrike(); dropChrono(); oreT = 0; for (const mk of oreMarks) mk.visible = false; };
  /* test info */
  V.state = () => ({ cds: { ...cds }, potion: potion?.id || null, wolf: !!wolf, wall: !!wall, strike: !!strike, chrono: !!chrono, markers: oreMarks.filter((m) => m.visible).length });
  return V;
}
