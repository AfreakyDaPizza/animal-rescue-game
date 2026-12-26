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
// API: createClassPowers(deps) → { update(dt, ctx), lamp(headLamp), phased(), onKill(m), afterBreak(hit, canDrop),
//                                  onBulletHit(m, dmg, at), startLife(), hurtFilter(o), reset() }
import * as THREE from 'three';
import { GUNS } from './data/balance.js';
import { ITEMS } from './data/items.js';
import { BLOCK_BY_NUM, B } from './data/blocks.js';
import { audio } from './audio.js';

export const PHANTOM = { cooldown: 14, phase: 2.2, push: 13, up: 3 };
export const WATCHMAN = { range: 34, cone: 0.965, slowFor: 1.6, immuneFor: 5, slowMul: 0.3 };
export const BLOODHOUND = { range: 28, woundedAt: 0.5 };

export function createClassPowers({ scene, player, monsters, world, ui, mods, drops, defences, game, input, KEY }) {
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
  P.reset = () => { cd = 0; phaseT = 0; beamOn = false; hideMarks(); phaseFx.style.opacity = 0; pill.hidden = true; };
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
    const hasAbility = M.dash || M.beam;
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
      } else if (M.beam) {
        beamOn = !beamOn;
        audio.play('click');
        ui.toast(beamOn ? '🔦 Beam ON' : '🔦 Beam off', '#fff3b0');
      }
    }
    if (!M.beam) beamOn = false;
    if (M.dash && cd <= 0 && !readyTold) { readyTold = true; ui.toast('👻 Dash ready!', '#c8d8ff'); }
    // HUD pill
    if (hasAbility) {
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
    if (!M.kit) return;
    inv.add('sentry', 1);
    inv.add('rounds9mm', 32);
    inv.add('barbedFence', 6);
  };

  // filter a hit before it lands (return false = ignore it)
  P.hurtFilter = (o) => !(o && o.blast && cls().blastProof);
  return P;
}
