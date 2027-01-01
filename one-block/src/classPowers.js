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
import { GUNS } from './data/balance.js';
import { ITEMS } from './data/items.js';
import { BLOCK_BY_NUM, B } from './data/blocks.js';
import { audio } from './audio.js';
import { createV53Powers } from './powersV54.js'; /* ✨ v54c: the 6 v53 powers remade S tier (effects kit: powerFx.js) */

export const PHANTOM = { cooldown: 14, phase: 2.2, push: 13, up: 3 };
const tmpV = new THREE.Vector3();
export const WATCHMAN = { range: 34, cone: 0.965, slowFor: 1.6, immuneFor: 5, slowMul: 0.3 };
export const BLOODHOUND = { range: 28, woundedAt: 0.5 };

export function createClassPowers({ scene, player, monsters, world, ui, mods, drops, defences, game, input, KEY, onKill, heal, low = () => false }) {
  const P = {};
  let cd = 0, phaseT = 0, beamOn = false, readyTold = true;
  // ---- ✨ v54c ability HUD: round icon with a cooldown sweep + name + status, above the hotbar ----
  const css = document.createElement('style');
  css.textContent = `#abilityHud{position:fixed;left:50%;bottom:116px;transform:translateX(-50%);display:flex;align-items:center;gap:9px;padding:4px 16px 4px 4px;border-radius:999px;background:linear-gradient(180deg,rgba(26,20,44,.88),rgba(8,6,16,.88));border:2px solid color-mix(in srgb,var(--ac,#fff) 55%,transparent);box-shadow:0 4px 14px rgba(0,0,0,.45);color:#fff;font:600 13px Fredoka,Trebuchet MS,sans-serif;pointer-events:none;z-index:6;white-space:nowrap;transition:box-shadow .4s,border-color .4s}
#abilityHud.side{transform:translateX(-100%)}
#abilityHud.ready{box-shadow:0 0 18px color-mix(in srgb,var(--ac) 70%,transparent),0 4px 14px rgba(0,0,0,.45);border-color:var(--ac)}
#abilityHud .abRing{position:relative;width:48px;height:48px;border-radius:50%;background:conic-gradient(var(--ac) calc(var(--p,1)*360deg),rgba(255,255,255,.1) 0);display:grid;place-items:center;flex:none}
#abilityHud .abRing::before{content:'';position:absolute;inset:4px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#3d3358,#110d1c 75%)}
#abilityHud .abRing::after{content:'';position:absolute;inset:-5px;border-radius:50%;border:2px solid var(--ac);opacity:0;transform:scale(.9)}
#abilityHud.ready .abRing::after{animation:abBreath 2.6s ease-in-out infinite}
@keyframes abBreath{0%,100%{opacity:0;transform:scale(.92)}50%{opacity:.55;transform:scale(1.02)}}
#abilityHud .abIcon{position:relative;font-size:25px;line-height:1;filter:drop-shadow(0 0 6px var(--ac))}
#abilityHud.cool .abIcon{filter:grayscale(.7) brightness(.75)}
#abilityHud .abCd{position:absolute;inset:0;display:grid;place-items:center;font:700 17px Fredoka,sans-serif;text-shadow:0 0 4px #000,0 0 8px #000}
#abilityHud .abKey{position:absolute;right:-4px;bottom:-3px;min-width:16px;height:16px;padding:0 3px;border-radius:5px;background:#fff;color:#1a1426;font:700 11px/16px Fredoka,sans-serif;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.5)}
#abilityHud .abTxt{display:flex;flex-direction:column;gap:1px}
#abilityHud .abName{font-size:14px;letter-spacing:.2px}
#abilityHud .abSub{font-size:11px;color:var(--ac);opacity:.95}
#abilityHud .abBar{height:4px;width:96px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden;margin-top:2px}
#abilityHud .abBar i{display:block;height:100%;width:calc(var(--a,0)*100%);background:linear-gradient(90deg,var(--ac),#fff);border-radius:3px}
#phaseFx{position:fixed;inset:0;pointer-events:none;z-index:5;background:radial-gradient(ellipse at center,rgba(160,140,255,0) 40%,rgba(150,120,255,.42) 100%);opacity:0;transition:opacity .25s}`;
  document.head.appendChild(css);
  const hud = document.createElement('div'); hud.id = 'abilityHud'; hud.hidden = true;
  hud.innerHTML = '<div class="abRing"><span class="abIcon"></span><span class="abCd"></span><span class="abKey"></span></div><div class="abTxt"><span class="abName"></span><span class="abSub"></span><span class="abBar"><i></i></span></div>';
  document.body.appendChild(hud);
  const hq = (c) => hud.querySelector(c);
  const hEl = { icon: hq('.abIcon'), cd: hq('.abCd'), key: hq('.abKey'), name: hq('.abName'), sub: hq('.abSub'), bar: hq('.abBar') };
  const hudLast = {};
  const setTxt = (k, v) => { if (hudLast[k] !== v) { hudLast[k] = v; hEl[k].textContent = v; } };
  const setVar = (k, v) => { if (hudLast[k] !== v) { hudLast[k] = v; hud.style.setProperty(k, v); } };
  let placeT = 0;
  function placeHud() { /* sits left of the hotbar (the toasts use the middle); on narrow screens above it */
    const hb = document.getElementById('hotbar')?.getBoundingClientRect();
    const side = !!hb && hb.width > 0 && hb.left > hud.offsetWidth + 24;
    hud.classList.toggle('side', side);
    if (side) { hud.style.left = (hb.left - 12) + 'px'; hud.style.bottom = (innerHeight - hb.bottom) + 'px'; } else { hud.style.left = ''; hud.style.bottom = ''; }
  }
  function showHud({ icon, name, color, p, cd, sub, active = 0 }) {
    const was = hud.hidden;
    hud.hidden = false;
    if (was || --placeT <= 0) { placeT = 30; placeHud(); }
    setVar('--ac', color); setVar('--p', (Math.round(Math.max(0, Math.min(1, p)) * 200) / 200).toFixed(3)); setVar('--a', (Math.round(active * 100) / 100).toFixed(2));
    setTxt('icon', icon); setTxt('name', name); setTxt('sub', sub); setTxt('key', keyName()); setTxt('cd', cd > 0 ? String(Math.ceil(cd)) : '');
    const ready = cd <= 0;
    if (hudLast.ready !== ready) { hudLast.ready = ready; hud.classList.toggle('ready', ready); hud.classList.toggle('cool', !ready); }
    const bar = active > 0;
    if (hudLast.bar !== bar) { hudLast.bar = bar; hEl.bar.style.display = bar ? '' : 'none'; }
  }
  const phaseFx = document.createElement('div'); phaseFx.id = 'phaseFx'; document.body.appendChild(phaseFx);
  const keyName = () => { const c = KEY.ability || 'KeyT'; return c.replace(/^Key|^Digit/, ''); };

  // ---- 🦇 Bloodhound markers (a glowing hunter's mark above each monster, seen through walls; v54c: glow + pulse) ----
  const markTex = (red) => {
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    const col = red ? '#ff3b3b' : '#ffb347';
    g.translate(48, 40); g.shadowColor = col; g.shadowBlur = 14;
    g.strokeStyle = col; g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); g.beginPath(); g.moveTo(0, -24); g.lineTo(0, -30); g.stroke(); g.restore(); }
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 50); g.lineTo(-11, 32); g.lineTo(0, 37); g.lineTo(11, 32); g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = red ? '#fff' : '#ffe2b0';
    if (red) { g.font = 'bold 24px sans-serif'; g.textAlign = 'center'; g.fillText('!', 0, 9); } else { g.beginPath(); g.arc(0, 0, 4, 0, Math.PI * 2); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const texN = markTex(false), texR = markTex(true);
  const marks = [];
  function hideMarks() { for (const mk of marks) mk.visible = false; }

  // ---- 🔦 Watchman: a soft visible light cone + dust motes (v54c) ----
  const BEAM_LEN = 30, BEAM_R = 4.2;
  const coneGeo = new THREE.ConeGeometry(BEAM_R, BEAM_LEN, 28, 1, true); coneGeo.translate(0, -BEAM_LEN / 2, 0);
  const coneMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uA; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float along = 1.0 - vUv.y; float f = abs(dot(vN, vV)); float a = pow(1.0 - along, 1.3) * smoothstep(0.0, 0.05, along) * (0.45 + 0.9 * (1.0 - f)) * uA; gl_FragColor = vec4(vec3(1.0, 0.95, 0.75) * a, a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat); cone.visible = false; cone.frustumCulled = false; cone.renderOrder = 4; scene.add(cone);
  const DOWN = new THREE.Vector3(0, -1, 0), beamFrom = new THREE.Vector3();
  let coneA = 0;

  const cls = () => mods();
  const v53 = createV53Powers({ scene, player, monsters, world, ui, game, onKill, heal, low });
  const fx = v53.fx; /* the shared effects kit (powerFx.js) */
  P.v53 = v53; /* test hook: game.dev.classPowers */
  P.reset = () => { cd = 0; phaseT = 0; beamOn = false; hideMarks(); phaseFx.style.opacity = 0; hud.hidden = true; cone.visible = false; coneA = 0; v53.reset(); };
  P.phased = () => phaseT > 0;
  P.beamOn = () => beamOn;
  let lastCtx = null;
  /* tests / pictures: use the class power right now (ignores the cooldown) */
  P.cast = () => { const M = cls(); if (!lastCtx) return false; if (M.power) return v53.cast(M.power, lastCtx); if (M.dash) { cd = 0; return dash(lastCtx); } if (M.beam) { beamOn = !beamOn; return beamOn; } return false; };

  function dash(ctx) {
    const f = ctx.dir.clone().setY(0);
    if (f.lengthSq() < 1e-4) f.set(0, 0, -1);
    f.normalize().multiplyScalar(PHANTOM.push);
    player.knock(f, PHANTOM.up);
    phaseT = PHANTOM.phase; cd = PHANTOM.cooldown; readyTold = false;
    audio.play('dash'); audio.play('phantomWhoosh');
    const p = player.pos.clone().setY(player.pos.y + 1);
    fx.sphere(p, '#b8a8ff', 0.3, 3.2, 0.5, { a: 0.8 });
    fx.ringBurst(player.pos.clone().setY(player.pos.y + 0.2), ['#c8b8ff', '#ffffff', '#7f6aff'], 30, 7, 0.3, 0.6);
    fx.burst(p, ['#c8b8ff', '#7f6aff'], 24, 2, 0.35, 0.8, { up: 0.5, spread: 0.8 });
    fx.flashScreen('rgba(170,150,255,1)', 0.25, 0.5, true);
    ui.toast('👻 PHASE! Monsters lose track of you…', '#c8d8ff');
    /* drop aggro: chasers forget you, lunges stop */
    for (const m of monsters.list) if (m.alive) { m.spotted = 0; m.sprintT = 0; m.charging = false; m.lungeT = 0; m.attackT = 0; }
    return true;
  }

  // called every frame of a run. ctx: { dt, enabled, eye, dir }
  P.update = (dt, ctx) => {
    const M = cls();
    lastCtx = ctx;
    // monsters / drops / defences read these each frame
    drops.magnetMul = M.magnet || 1;
    if (defences) { defences.rateMul = M.defenceRate || 1; defences.blastMul = M.blastDmg || 1; }
    v53.tickMonsters(dt);
    const wd = M.woundedDmg;
    monsters.dmgMul = (m) => v53.dmgMul(m) * (wd && m.hp < m.maxHp * BLOODHOUND.woundedAt ? wd : 1); /* 🦇 Bloodhound + 🕰️ v54c Time Dome */
    cd = Math.max(0, cd - dt);
    phaseT = Math.max(0, phaseT - dt);
    phaseFx.style.opacity = phaseT > 0 ? Math.min(1, phaseT / 0.4) : 0;
    const hasAbility = M.dash || M.beam || M.power;
    // ---- the class ability key ----
    if (hasAbility && ctx.enabled && input.pressed(KEY.ability || 'KeyT')) {
      if (M.dash) {
        if (cd > 0) { audio.play('dry'); ui.toast(`👻 Dash ready in ${Math.ceil(cd)}s`, '#c8d8ff'); }
        else dash(ctx);
      } else if (M.power) {
        v53.use(M.power, ctx);
      } else if (M.beam) {
        beamOn = !beamOn;
        audio.play(beamOn ? 'beamOn' : 'click');
        ui.toast(beamOn ? '🔦 Beam ON' : '🔦 Beam off', '#fff3b0');
      }
    }
    if (!M.beam) beamOn = false;
    if (M.dash && cd <= 0 && !readyTold) { readyTold = true; ui.toast('👻 Dash ready!', '#c8d8ff'); audio.play('revealChime', { f: 1760 }); }
    /* 👻 phase: lavender wisps trail behind you */
    if (phaseT > 0 && Math.random() < dt * 40 * fx.rate()) { const p = player.pos; fx.emitRaw(p.x + (Math.random() - 0.5) * 0.8, p.y + Math.random() * 1.8, p.z + (Math.random() - 0.5) * 0.8, 0, 0.4, 0, Math.random() < 0.3 ? '#ffffff' : '#b8a8ff', 0.7, 0.4, 0.9, -0.3, 1, 0.2); }
    // ---- HUD + the v53 powers' effects ----
    v53.update(dt, ctx, M.power);
    if (M.power) {
      const h = v53.hud(M.power);
      const sub = h.active > 0 ? `${h.label} · ${Math.ceil(h.active)}s` : h.cd > 0 ? `Recharging… ${Math.ceil(h.cd)}s` : 'READY';
      showHud({ icon: h.icon, name: h.name, color: h.color, p: h.p, cd: h.cd, sub, active: h.activeMax ? h.active / h.activeMax : 0 });
    } else if (M.dash) {
      showHud({ icon: '👻', name: 'Phase Dash', color: '#b8a8ff', p: 1 - cd / PHANTOM.cooldown, cd, sub: phaseT > 0 ? `Phasing · ${phaseT.toFixed(1)}s` : cd > 0 ? `Recharging… ${Math.ceil(cd)}s` : 'READY', active: phaseT / PHANTOM.phase });
    } else if (M.beam) {
      showHud({ icon: '🔦', name: 'Dazzle Beam', color: '#ffe27a', p: 1, cd: 0, sub: beamOn ? 'ON · slows monsters' : 'OFF · press to switch on' });
      hud.classList.toggle('cool', !beamOn); hud.classList.toggle('ready', beamOn); hudLast.ready = undefined;
    } else hud.hidden = true;

    // ---- 🔦 Watchman beam: a visible light cone + slow monsters caught in it ----
    coneA += ((beamOn ? 1 : 0) - coneA) * Math.min(1, dt * 8);
    cone.visible = coneA > 0.01;
    if (cone.visible) {
      const right = tmpV.set(-ctx.dir.z, 0, ctx.dir.x).normalize();
      beamFrom.copy(ctx.eye).addScaledVector(right, 0.28); beamFrom.y -= 0.3;
      cone.position.copy(beamFrom); cone.quaternion.setFromUnitVectors(DOWN, ctx.dir);
      coneMat.uniforms.uA.value = 0.28 * coneA;
      if (Math.random() < dt * 20 * fx.rate()) { const d = 2 + Math.random() * 20, sp = d * 0.12; const p = beamFrom.clone().addScaledVector(ctx.dir, d); fx.emitRaw(p.x + (Math.random() - 0.5) * sp, p.y + (Math.random() - 0.5) * sp, p.z + (Math.random() - 0.5) * sp, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.2, '#fff6d0', 0.55, 0.06, 2, 0, 0.5); }
    }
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
        if (!m.beamT) { fx.burst(tmp.copy(m.pos).setY(m.pos.y + monsters.height(m) * 0.85), ['#ffffff', '#fff3b0'], 10, 2, 0.22, 0.5, { up: 0.5 }); fx.ring(tmp.copy(m.pos).setY(m.pos.y + monsters.height(m) * 0.85), '#fff3b0', 0.2, 1.2, 0.4, { width: 0.4, normal: tmpV.copy(ctx.dir).negate() }); } /* ✨ dazzled! */
        m.beamT = (m.beamT || 0) + dt;
        if (m.beamT < WATCHMAN.slowFor) { m.stunT = 0.2; m.stunMul = WATCHMAN.slowMul; }
        else { m.beamCd = WATCHMAN.immuneFor; m.beamT = 0; } // it gets used to the light for a while
      }
    }

    // ---- 🦇 Bloodhound markers ----
    if (M.track) {
      let i = 0;
      const pulse = 1 + 0.08 * Math.sin(performance.now() / 260);
      for (const m of monsters.list) {
        if (!m.alive || m.buried) continue;
        if (m.pos.distanceTo(player.pos) > (M.track || BLOODHOUND.range)) continue;
        let mk = marks[i];
        if (!mk) { mk = new THREE.Sprite(new THREE.SpriteMaterial({ map: texN, depthTest: false, transparent: true, fog: false, blending: THREE.AdditiveBlending })); mk.renderOrder = 998; scene.add(mk); marks.push(mk); }
        const hurtMuch = m.hp < m.maxHp * BLOODHOUND.woundedAt;
        if (mk.material.map !== (hurtMuch ? texR : texN)) { mk.material.map = hurtMuch ? texR : texN; mk.material.needsUpdate = true; }
        const h = monsters.height(m);
        mk.position.set(m.pos.x, m.pos.y + h + 0.55, m.pos.z);
        const s = (0.55 + Math.min(1, m.pos.distanceTo(player.pos) / 25) * 0.55) * (hurtMuch ? pulse : 1);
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
    let any = false;
    for (const o of monsters.list) {
      if (!o.alive || o === m) continue;
      const d = o.pos.distanceTo(at);
      if (d < 2.6) { monsters.hurt(o, dmg * M.splash * (1 - d / 3.2), { onKill }); any = true; }
    }
    /* ✨ v54c: a little orange blast ring + embers (throttled so machine guns don't flood it) */
    const now = performance.now();
    if (any || now - (P._popT || 0) > 350) {
      P._popT = now;
      fx.ring(at, '#ff9a3c', 0.2, any ? 2.8 : 1.4, 0.35, { width: 0.4, y: 0, normal: lastCtx ? tmpV.copy(lastCtx.eye).sub(at).normalize() : tmpV.set(0, 1, 0) }); /* faces you */
      fx.burst(at, ['#ffcf6a', '#ff7a2a', '#ffffff'], any ? 16 : 6, 4, 0.16, 0.4, { up: 0.5, grav: 6 });
      if (any) { fx.light(at, '#ff9a3c', 10, 8, 0.25); audio.play('blastPop', { pos: at }); }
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

