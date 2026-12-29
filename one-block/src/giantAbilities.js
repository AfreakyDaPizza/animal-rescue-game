// 🗻 v41 GIGANTIC boss powers (kid, Issue #41: "bosses are the same as gigantics but each gigantic monster has diff abilities").
// Each of the 5 gigantic monsters gets its own powers, with a warning first (a sound + something you can see), cooldowns
// and a gap between powers. Numbers: GIGANTIC.abilities in data/balance.js. No gore, no blood, no flashing / strobe:
// things poof into dust; helpers and villagers are only knocked out (never lost).
//   ⛓️ Maw Spinner   — puts YOU (or a helper, you can see it) inside its maw; saws spin; SPAM CLICK / SPACE to get out
//   🧤 Mitt Mangler  — turns a helper or a monster CARTOONY; it attacks you + your helpers. A toon monster that dies may
//                      infect the place with Glitch Toon Blocks (🔩 Reinforced blocks are never infected)
//   💀 Gravemaw      — graves that confuse helpers (wander, ignore orders) + Bonebow skeletons climbing out of the ground
//   🟥 Crimson Hush  — a jump scare + the whole screen turns red (soft red fade with "Reduce jump scares" / VR)
//   😁 The Tall Grin — smiles that blind you, a ground smash, "eats" you (the maw escape) and Smudgegrin minions
// monsters.js calls monsters.giantAbility(m, dt, ctx) every frame of a gigantic (when it isn't grabbing), monsters.wantMaw(m)
// when a grab closes and monsters.mawPlayer / mawChew while someone is in the maw. helpers.js asks helpers.override(h, dt).
import * as THREE from 'three';
import { GIGANTIC } from './data/balance.js';
import { B, BLOCK_BY_NUM } from './data/blocks.js';

const A = GIGANTIC.abilities;
const PAL = ['#ff4fd8', '#4fe3ff', '#ffe94f', '#7dff6a', '#ff8a3d', '#b07bff'];
const keyOf = (x, y, z) => `${x},${y},${z}`;
const rand = (a, b) => a + Math.random() * (b - a);
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export function createGiantAbilities(d) {
  const { scene, world, game, monsters, helpers, animals, player, ui, audio, fx, floaters, settings, hurt, vr, input, KEY } = d;
  const kit = monsters.giantKit;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const smiles = [], rings = [], infections = [];
  const toons = new Map(); /* helper or monster → { kind, until, orig: Map(mesh → material), outlines, scale0, bonks, hitT } */
  let redT = 0, redMax = 0, redIn = 0, blindT = 0, blindMax = 0, blindIn = 0, mash = 0, mawOn = null, mawTick = 0, sparkT = 0, sawT = 0, graveT = 0;
  const stats = { toon: 0, infected: 0, graves: 0, skeletons: 0, hush: 0, smiles: 0, blinded: 0, smash: 0, smashHits: 0, eat: 0, smudgers: 0, escapes: 0, spat: 0, bonked: 0, restored: 0, confused: 0 };
  const clock = () => game.run?.clock || 0;
  const store = () => { const r = game.run; if (!r) return { graves: [], toon: {} }; if (!r.giantAb) r.giantAb = { graves: [], toon: {} }; return r.giantAb; };
  const soft = () => !!(settings.reduceScares || vr.active);
  const P = () => player.pos;
  const eyeOff = () => player.eye().y - player.pos.y;
  const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const H = (m) => monsters.height(m);

  // ---------- 🖥️ screen overlays (smooth fades only — nothing flashes) ----------
  function overlay(id, css) {
    let el = document.getElementById(id);
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = `position:fixed;inset:0;pointer-events:none;opacity:0;${css}`; document.body.appendChild(el); }
    return el;
  }
  const redEl = () => overlay('giantRed', 'z-index:57;background:radial-gradient(ellipse at center, rgba(170,0,0,0.55) 0%, rgba(110,0,0,0.85) 60%, rgba(50,0,0,0.97) 100%);mix-blend-mode:normal;');
  const blindEl = () => overlay('giantBlind', 'z-index:57;background:radial-gradient(ellipse at center, rgba(8,6,12,0.86) 0%, rgba(2,2,4,0.98) 70%);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);');
  function mashEl() {
    let el = document.getElementById('giantMash');
    if (!el) {
      el = document.createElement('div'); el.id = 'giantMash';
      el.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:61;pointer-events:none;text-align:center;font:700 22px/1.2 system-ui,sans-serif;color:#fff;text-shadow:0 2px 4px #000;display:none;';
      el.innerHTML = '<div id="giantMashTxt">😱 SPAM CLICK / SPACE to get out!</div><div style="margin:8px auto 0;width:340px;height:22px;border:3px solid #fff;border-radius:12px;background:rgba(0,0,0,0.55);overflow:hidden"><i id="giantMashFill" style="display:block;height:100%;width:0;background:linear-gradient(90deg,#ffd24a,#7dff6a);transition:width 0.06s"></i></div>';
      document.body.appendChild(el);
    }
    return el;
  }
  /* 🟥 the Crimson Hush's face: a cracked red mask in black shaggy hair (our own pixel art), shown big and then fading (the same gentle 1.4 s fade as the other jump scares) */
  function hushFace() {
    const el = overlay('giantScare', 'z-index:60;background-color:#000;background-size:auto 100%;background-position:center;background-repeat:no-repeat;image-rendering:pixelated;');
    if (!el.style.backgroundImage) {
      const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
      g.fillStyle = '#030203'; g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#0d0a0d'; for (let i = 0; i < 40; i++) g.fillRect((i * 7) % 32, (i * 13) % 32, 1, 3 + (i % 4)); /* hair strands */
      g.fillStyle = '#b3121a'; g.fillRect(8, 6, 16, 21); g.fillStyle = '#8a0c12'; g.fillRect(8, 22, 16, 5);
      g.fillStyle = '#020102'; g.fillRect(11, 12, 4, 3); g.fillRect(18, 12, 4, 3); g.fillRect(13, 21, 7, 2); /* eye slits + a thin mouth */
      g.fillStyle = '#ffffff'; g.fillRect(12, 13, 1, 1); g.fillRect(20, 13, 1, 1);
      g.fillStyle = '#3a0306'; g.fillRect(17, 6, 1, 6); g.fillRect(18, 11, 1, 4); g.fillRect(10, 17, 3, 1); /* cracks */
      el.style.backgroundImage = `url(${c.toDataURL()})`;
    }
    el.style.animation = 'none'; void el.offsetWidth;
    el.style.animation = 'scareFace 1.4s ease-out forwards';
  }

  // ---------- ⛓️ the maw: saws + the escape bar ----------
  const sawMat = new THREE.MeshLambertMaterial({ color: '#c3c7cf', emissive: '#2a1206' });
  const sawGeo = (() => { const g = new THREE.CylinderGeometry(0.24, 0.24, 0.035, 20); g.rotateX(Math.PI / 2); return g; })();
  const toothGeo = new THREE.BoxGeometry(0.07, 0.07, 0.03);
  function sawsOf(m) {
    if (m.saws || !m.model.maw) return m.saws || null;
    const grp = new THREE.Group();
    for (const sd of [-1, 1]) {
      const s = new THREE.Group(); s.position.set(sd * 0.2, 0, 0.02);
      s.add(new THREE.Mesh(sawGeo, sawMat));
      for (let k = 0; k < 10; k++) { const t = new THREE.Mesh(toothGeo, sawMat); const a = (k / 10) * Math.PI * 2; t.position.set(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0); t.rotation.z = a + 0.6; s.add(t); }
      s.userData.sd = sd; grp.add(s);
    }
    grp.visible = false;
    m.model.maw.add(grp);
    m.saws = grp;
    return grp;
  }
  monsters.wantMaw = (m) => {
    if (m.gNextMaw) return true;
    const c = A.maw.chance[m.id] || 0;
    return c > 0 && Math.random() < c;
  };
  /* you are inside: glue the view in front of the maw (looking in at the saws), damage, sparks, SPAM CLICK / SPACE */
  monsters.mawPlayer = (m, pt, dt) => {
    if (game.dead || !game.run) return 'spat';
    if (mawOn !== m) {
      mawOn = m; mash = 0; mawTick = 0.6; stats.eat++;
      mashEl().style.display = 'block';
      document.getElementById('giantMashTxt').textContent = vr.active ? '😱 SPAM THE TRIGGER to get out!' : '😱 SPAM CLICK / SPACE to get out!';
      ui.toast(`😱 The ${m.def.name} put you in its ${m.id === 'tallGrin' ? 'grin' : 'MAW'}! SPAM CLICK / SPACE to get out!`, '#ff6a5a');
      audio.play('spinUp', { pos: pt }); audio.voice(m.id, 'attack', m.pos, 1.2);
    }
    player.heldBy = m;
    const fxs = Math.sin(m.yaw), fzs = Math.cos(m.yaw), out = 0.55 * m.scale;
    const ex = pt.x + fxs * out + Math.sin(m.gHoldT * 20) * 0.06, ez = pt.z + fzs * out, ey = pt.y + Math.cos(m.gHoldT * 17) * 0.05;
    player.pos.set(ex, ey - eyeOff(), ez); player.vel.set(0, 0, 0);
    player.shake = Math.max(player.shake, 0.35);
    if (!vr.active) { /* look into the maw (VR: never turn the head for you) */
      const wantYaw = Math.atan2(fxs, fzs), wantPitch = -0.05;
      const k = Math.min(1, dt * 8), dy = Math.atan2(Math.sin(wantYaw - player.yaw), Math.cos(wantYaw - player.yaw));
      player.yaw += dy * k; player.pitch += (wantPitch - player.pitch) * k;
    }
    /* damage once a second (soft: a small red edge, not a flash) */
    mawTick -= dt;
    if (mawTick <= 0) { mawTick = 1; const f = game.hurtFlash || 0; hurt(m.dmg * A.maw.dps, null, m, { by: m.def.name }); game.hurtFlash = Math.max(f, 0.18); audio.play('knock', { pos: pt, vol: 0.5 }); }
    sparkT -= dt;
    if (sparkT <= 0) { sparkT = 0.12; fx.sparks(tmp.set(pt.x + fxs * 0.3 * m.scale, pt.y + rand(-0.3, 0.3), pt.z + fzs * 0.3 * m.scale).clone()); }
    /* SPAM CLICK / SPACE (VR: the trigger is Mouse0) */
    if (input.pressed('Mouse0') || input.pressed(KEY.jump)) press();
    mash = Math.max(0, mash - A.maw.decay * dt);
    const fill = document.getElementById('giantMashFill'); if (fill) fill.style.width = `${Math.round(Math.min(1, mash) * 100)}%`;
    if (mash >= 1) return 'escaped';
    if (m.gHoldT >= A.maw.maxHold) return 'spat';
    return false;
  };
  function press() { if (mawOn) { mash += A.maw.perPress; audio.play('click', { vol: 0.4 }); } }
  monsters.mawChew = (m, v, pt) => { fx.sparks(pt.clone()); if (Math.random() < 0.5) audio.play('knock', { pos: pt, vol: 0.5 }); if (Math.random() < 0.25) audio.play('spinUp', { pos: pt, vol: 0.6 }); };
  function onRelease(m, how) { if (mawOn === m) endMaw(m, how); } /* main.js releasePlayer calls this */
  function endMaw(m, how) {
    mawOn = null; mash = 0;
    mashEl().style.display = 'none';
    if (!m || game.dead) return;
    const fxs = Math.sin(m.yaw), fzs = Math.cos(m.yaw);
    const f = how === 'escaped' ? A.maw.escapeKnock : 2;
    player.knock?.(new THREE.Vector3(fxs * f, 0, fzs * f), 4);
    player.thrownSafe = true;
    if (how === 'escaped') { stats.escapes++; ui.toast('💨 You broke free!', '#9effc0'); audio.play('whoosh'); fx.burst(player.pos.clone().setY(player.pos.y + 1.2), ['#ffd27a', '#ffffff'], 16, 4, 0.06, 0.5, 6); }
    else if (how !== 'lost') { stats.spat++; ui.toast(`🤢 The ${m.def.name} spat you out!`, '#ffb36b'); audio.play('spinDown', { pos: m.pos }); }
  }

  // ---------- 🧤 toon (cartoony) ----------
  const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x0c0c10, side: THREE.BackSide });
  OUTLINE.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * 0.035;'); };
  function makeToon(obj, kind) {
    if (toons.has(obj)) return false;
    const g = obj.model.group, meshes = [];
    g.traverse((o) => { if (o.isMesh && !o.isSprite && !o.isPoints && o.material && !Array.isArray(o.material) && !o.userData.toonOutline) meshes.push(o); });
    const rec = { kind, until: clock() + (kind === 'helper' ? A.toon.helperTime : A.toon.monsterTime), orig: new Map(), outlines: [], scale0: g.scale.clone(), bonks: 0, hitT: 1, t: 0 };
    meshes.forEach((me, i) => {
      rec.orig.set(me, me.material);
      const col = PAL[(i * 7 + (me.material.id || 0)) % PAL.length];
      me.material = new THREE.MeshToonMaterial({ color: col, map: me.material.map || null, emissive: col, emissiveIntensity: 0.22, transparent: !!me.material.transparent, opacity: me.material.opacity ?? 1 });
      if (me.geometry?.attributes?.normal) { const o = new THREE.Mesh(me.geometry, OUTLINE); o.userData.toonOutline = true; o.raycast = () => {}; me.add(o); rec.outlines.push(o); }
    });
    toons.set(obj, rec);
    if (kind === 'monster') { obj.toon = true; obj.speedMul = A.toon.monsterSpeed; }
    else obj.toon = true;
    fx.burst(obj.pos.clone().setY(obj.pos.y + 1.2), PAL, 30, 4, 0.1, 0.9, 4, { spread: 0.8, spreadY: 1 });
    audio.play('glitch', { pos: obj.pos }); audio.play('squeak', { pos: obj.pos });
    stats.toon++;
    return true;
  }
  function restoreToon(obj, quiet) {
    const rec = toons.get(obj);
    if (!rec) return;
    toons.delete(obj);
    for (const [me, mat] of rec.orig) { me.material?.dispose?.(); me.material = mat; }
    for (const o of rec.outlines) o.removeFromParent();
    obj.model.group.scale.copy(rec.scale0);
    obj.toon = false;
    if (rec.kind === 'monster') { obj.speedMul = 1; if (obj.prey && obj.prey.role) obj.prey = null; }
    if (!quiet && rec.kind === 'helper') { stats.restored++; floaters.add(obj.pos.clone().setY(obj.pos.y + 2.2), `💫 ${obj.name || 'Villager'} is back to normal!`, '#9effc0'); fx.burst(obj.pos.clone().setY(obj.pos.y + 1), ['#ffffff', '#9effc0'], 14, 2, 0.08, 0.6, 3); }
  }
  /* a toon helper: walks at you or another helper and bonks them (only knocks out, never lost) */
  function toonHelper(h, rec, dt) {
    let tgt = null, td = 16;
    const ign = game.creative && game.creativeIgnore;
    if (!ign && !game.dead) { td = flatDist(h.pos, P()); tgt = 'you'; if (td > 16) { tgt = null; td = 16; } }
    for (const o of helpers.list) { if (o === h || o.down > 0 || toons.has(o) || o.grabbedBy) continue; const dd = flatDist(h.pos, o.pos); if (dd < td) { td = dd; tgt = o; } }
    rec.hitT -= dt;
    if (!tgt) return { target: h.pos, near: 9, speed: 0 };
    const tp = tgt === 'you' ? P() : tgt.pos;
    if (td < 1.7 && rec.hitT <= 0) {
      rec.hitT = 1.2; h.swing = 0.3;
      h.yaw = Math.atan2(tp.x - h.pos.x, tp.z - h.pos.z);
      audio.play('squeak', { pos: h.pos });
      if (tgt === 'you') hurt(A.toon.helperDmg, h.pos.clone(), null, { knock: 0.8, by: 'a toon villager' });
      else helpers.hurtHelper(tgt, A.toon.helperHitHelper, null);
      fx.burst(tp.clone().setY(tp.y + 1.2), PAL, 6, 2, 0.06, 0.4, 4);
    }
    return { target: tp, near: 1.2, speed: 4.2 };
  }
  helpers.override = (h, dt) => {
    const rec = toons.get(h);
    if (rec) return toonHelper(h, rec, dt);
    if (h.confusedT > 0) { /* 💀 near a grave: wander about, ignore orders */
      h.confusedT -= dt;
      if (!h.wanderTo || flatDist(h.pos, h.wanderTo) < 0.7 || Math.random() < dt * 0.25) h.wanderTo = new THREE.Vector3(h.pos.x + rand(-5, 5), h.pos.y, h.pos.z + rand(-5, 5));
      h.qT = (h.qT || 0) - dt;
      if (h.qT <= 0) { h.qT = 3; floaters.add(h.pos.clone().setY(h.pos.y + 2.3), '❓', '#c8d0ff'); }
      return { target: h.wanderTo, near: 0.5, speed: 2.2 };
    }
    return null;
  };

  // ---------- 👾 infection (Glitch Toon Blocks) ----------
  function infectable(x, y, z) {
    const n = world.get(x, y, z);
    if (!n) return false;
    const b = BLOCK_BY_NUM[n];
    if (!b || b.id === 'toonGlitch' || b.id === 'graveMarker' || b.id === 'oneBlock' || b.id === 'deeprock' || b.id === 'obsidite' || b.id === 'farmland' || b.id === 'sapling') return false;
    if ((b.hard ?? 0) >= 90 || b.use || b.defence || b.crafting || b.fluid || b.water || b.lava || b.reinforced || b.rail || b.crop || b.cross || b.low || b.passable || b.noCollide || b.torch || b.stairs || b.slab || b.hang || b.dim || b.glass) return false;
    if (world.isReinforced(x, y, z)) return false; /* 🔩 the Reinforcer protects it */
    if (!world.cols && x === 0 && y === 0 && z === 0) return false;
    return true;
  }
  const exposed = (x, y, z) => DIRS.some(([a, b, c]) => world.get(x + a, y + b, z + c) === 0);
  function convert(x, y, z, ev) {
    const n = world.get(x, y, z);
    store().toon[keyOf(x, y, z)] = n;
    world.set(x, y, z, B('toonGlitch'));
    ev.list.push([x, y, z]); ev.n++; stats.infected++;
    fx.burst(tmp.set(x + 0.5, y + 0.6, z + 0.5).clone(), PAL, 6, 1.5, 0.07, 0.6, 3);
    if (Math.random() < 0.35) audio.play('glitch', { pos: { x, y, z }, vol: 0.5 });
  }
  function infect(at) {
    const cx = Math.floor(at.x), cy = Math.floor(at.y), cz = Math.floor(at.z);
    const ev = { c: [cx, cy, cz], list: [], n: 0, until: clock() + A.toon.infectTime, t: A.toon.infectEvery };
    const cands = [];
    for (let x = -3; x <= 3; x++) for (let y = -3; y <= 2; y++) for (let z = -3; z <= 3; z++) if (infectable(cx + x, cy + y, cz + z) && exposed(cx + x, cy + y, cz + z)) cands.push([cx + x, cy + y, cz + z]);
    cands.sort(() => Math.random() - 0.5);
    for (const c of cands.slice(0, A.toon.infectSeeds)) convert(c[0], c[1], c[2], ev);
    if (ev.n) { infections.push(ev); ui.toast('👾 Glitchy cartoon blocks are spreading! Break them (🔩 Reinforced blocks are safe)', '#ff7ae0'); }
    return ev.n;
  }
  function stepInfections(dt) {
    for (let i = infections.length - 1; i >= 0; i--) {
      const ev = infections[i];
      ev.t -= dt;
      if (ev.t > 0) continue;
      ev.t = A.toon.infectEvery;
      ev.list = ev.list.filter(([x, y, z]) => world.get(x, y, z) === B('toonGlitch'));
      if (clock() > ev.until || ev.n >= A.toon.infectMax || !ev.list.length) { infections.splice(i, 1); continue; }
      for (let tries = 0; tries < 8; tries++) {
        const [x, y, z] = ev.list[Math.floor(Math.random() * ev.list.length)];
        const [a, b, c] = DIRS[Math.floor(Math.random() * 6)];
        const nx = x + a, ny = y + b, nz = z + c;
        if (Math.hypot(nx - ev.c[0], ny - ev.c[1], nz - ev.c[2]) > A.toon.infectRadius) continue;
        if (!infectable(nx, ny, nz) || !exposed(nx, ny, nz)) continue;
        convert(nx, ny, nz, ev);
        break;
      }
    }
  }

  // ---------- 💀 graves ----------
  function placeGrave(cx, cy, cz) {
    for (let k = 0; k < 10; k++) {
      const x = Math.floor(cx + rand(-3, 3)), z = Math.floor(cz + rand(-3, 3));
      if (world.cols && !world.hasColumn(x >> 4, z >> 4)) continue;
      const g = world.groundBelow(x + 0.5, cy + 4, z + 0.5);
      if (g === null || Math.abs(g - cy) > 5) continue;
      if (world.get(x, g, z) !== 0 || world.get(x, g + 1, z) !== 0 || !world.solid(x, g - 1, z)) continue;
      if (!world.cols && x === 0 && z === 0) continue;
      world.set(x, g, z, B('graveMarker'));
      store().graves.push([x, g, z, clock() + A.graves.life]);
      fx.burst(new THREE.Vector3(x + 0.5, g + 0.2, z + 0.5), ['#6a6258', '#4a443c', '#5fd08a'], 14, 2.5, 0.1, 0.8, 8, { spread: 0.6 });
      stats.graves++;
      return true;
    }
    return false;
  }
  function stepGraves(dt) {
    graveT -= dt;
    if (graveT > 0) return;
    graveT = 0.5;
    const st = store(), G = B('graveMarker'), now = clock();
    st.graves = st.graves.filter(([x, y, z, until]) => {
      if (world.cols && !world.hasColumn(x >> 4, z >> 4)) return true; /* far away (not loaded): keep it for later */
      if (world.get(x, y, z) !== G) return false; /* broken */
      if (now > until) { world.set(x, y, z, 0); fx.crumble(new THREE.Vector3(x + 0.5, y, z + 0.5), 1, '#5fd08a'); return false; }
      return true;
    });
    if (!st.graves.length) return;
    const R2 = A.graves.confuseRange * A.graves.confuseRange;
    for (const h of helpers.list) {
      if (h.down > 0 || h.grabbedBy) continue;
      for (const [x, y, z] of st.graves) {
        const dx = x + 0.5 - h.pos.x, dz = z + 0.5 - h.pos.z;
        if (dx * dx + dz * dz < R2 && Math.abs(y - h.pos.y) < 4) { if (!(h.confusedT > 0)) { stats.confused++; floaters.add(h.pos.clone().setY(h.pos.y + 2.2), `😵 ${h.name || 'Villager'} is confused by the grave!`, '#c8d0ff'); } h.confusedT = Math.max(h.confusedT || 0, 1.5); break; }
      }
    }
  }

  // ---------- 😁 smiles ----------
  let smileTex = null;
  function smileMat() {
    if (!smileTex) {
      const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
      g.fillStyle = '#060608'; g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f4f6ff'; g.fillRect(9, 9, 4, 4); g.fillRect(19, 9, 4, 4); /* square eyes */
      for (let i = 0; i < 9; i++) { const x = 6 + i * 2.3, y = 19 + Math.round(Math.sin((i / 8) * Math.PI) * 4); g.fillRect(Math.round(x), y, 2, 3); } /* a wide grin of square teeth */
      smileTex = new THREE.CanvasTexture(c); smileTex.magFilter = THREE.NearestFilter;
    }
    return new THREE.SpriteMaterial({ map: smileTex, transparent: true, fog: false, depthWrite: false, toneMapped: false });
  }
  function spawnSmiles(m) {
    kit.maw(m, tmp);
    for (let i = 0; i < A.grin.smiles; i++) {
      const s = new THREE.Sprite(smileMat()); s.scale.setScalar(1.1);
      const p = tmp.clone().add(new THREE.Vector3(rand(-1.5, 1.5), rand(-1, 1), rand(-1.5, 1.5)));
      s.position.copy(p); scene.add(s);
      smiles.push({ s, pos: p, vel: new THREE.Vector3(rand(-2, 2), rand(0.5, 2), rand(-2, 2)), life: A.grin.smileLife + i * 0.5, ph: Math.random() * 6 });
    }
    stats.smiles += A.grin.smiles;
  }
  function popSmile(i, why) {
    const sm = smiles[i];
    scene.remove(sm.s); sm.s.material.dispose();
    smiles.splice(i, 1);
    fx.burst(sm.pos.clone(), ['#060608', '#f4f6ff', '#2a2a36'], 12, 2.5, 0.08, 0.5, 2);
    audio.play('pop', { pos: sm.pos, vol: why === 'hit' ? 0.8 : 0.5 });
  }
  function stepSmiles(dt) {
    const eye = player.eye();
    for (let i = smiles.length - 1; i >= 0; i--) {
      const sm = smiles[i];
      sm.life -= dt; sm.ph += dt;
      const want = tmp2.subVectors(eye, sm.pos);
      const dist = want.length();
      want.normalize().multiplyScalar(A.grin.smileSpeed);
      sm.vel.lerp(want, Math.min(1, dt * 1.6));
      sm.pos.addScaledVector(sm.vel, dt);
      sm.s.position.set(sm.pos.x, sm.pos.y + Math.sin(sm.ph * 3) * 0.15, sm.pos.z);
      sm.s.material.opacity = Math.min(1, sm.life / 1.2);
      if (dist < 0.9 && !game.dead && !(game.creative && game.creativeIgnore)) { popSmile(i, 'hit'); blind(); continue; }
      if (sm.life <= 0 || world.solid(Math.floor(sm.pos.x), Math.floor(sm.pos.y), Math.floor(sm.pos.z))) popSmile(i, 'gone');
    }
  }
  function blind() {
    blindT = A.grin.blind; blindIn = 0; blindMax = soft() ? 0.78 : 0.95; stats.blinded++;
    ui.toast('😁 A smile got you — you can\'t see!', '#c8c8ff');
    if (!soft()) audio.play('reveal', { vol: 0.7 }); else audio.play('heartbeat', { vol: 0.5 });
  }
  /* a shot (or a melee swing) along the view pops smiles it passes close to; a melee bonk snaps a toon helper out of it */
  function shotAt(eye, dir, maxD = 60) {
    let n = 0;
    for (let i = smiles.length - 1; i >= 0; i--) {
      const sm = smiles[i], t = tmp.subVectors(sm.pos, eye).dot(dir);
      if (t < 0 || t > maxD) continue;
      const miss = tmp2.copy(eye).addScaledVector(dir, t).distanceTo(sm.pos);
      if (miss < 0.75 && world.clearLine(eye, sm.pos)) { popSmile(i, 'hit'); n++; }
    }
    if (maxD <= 5 && toons.size) {
      const hh = helpers.rayHit(eye, dir, maxD);
      const rec = hh && toons.get(hh.h);
      if (rec) {
        rec.bonks++; stats.bonked++;
        fx.burst(hh.h.pos.clone().setY(hh.h.pos.y + 1.4), ['#ffffff', '#ffe94f'], 10, 2.5, 0.06, 0.4, 3);
        audio.play('squeak', { pos: hh.h.pos });
        floaters.add(hh.h.pos.clone().setY(hh.h.pos.y + 2.2), rec.bonks >= A.toon.bonks ? '💫 Snap out of it!' : `💥 Bonk ${rec.bonks}/${A.toon.bonks}`, '#ffe94f');
        if (rec.bonks >= A.toon.bonks) restoreToon(hh.h);
        n++;
      }
    }
    return n;
  }

  // ---------- rings (smash warning + shockwave) ----------
  const ringGeo = new THREE.RingGeometry(0.86, 1, 56); ringGeo.rotateX(-Math.PI / 2);
  function addRing(pos, color, r0, r1, life, op, warn) {
    const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    mesh.position.set(pos.x, pos.y + 0.08, pos.z); mesh.scale.setScalar(Math.max(0.01, r0));
    scene.add(mesh);
    const r = { mesh, r0, r1, life, t: 0, op, warn };
    rings.push(r);
    return r;
  }
  function stepRings(dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.t += dt;
      const k = Math.min(1, r.t / r.life);
      r.mesh.scale.setScalar(Math.max(0.01, r.r0 + (r.r1 - r.r0) * k));
      r.mesh.material.opacity = r.warn ? r.op * (0.6 + 0.4 * k) : r.op * (1 - k);
      if (r.t >= r.life + (r.warn ? 0.05 : 0)) { scene.remove(r.mesh); r.mesh.material.dispose(); rings.splice(i, 1); }
    }
  }

  // ---------- the powers ----------
  const groundAt = (x, y, z) => { if (world.cols && !world.hasColumn(Math.floor(x) >> 4, Math.floor(z) >> 4)) return null; return world.groundBelow(x, y + 6, z); };
  function minionsAlive(m, id) { m.minions = (m.minions || []).filter((x) => x.alive && monsters.list.includes(x)); return m.minions.filter((x) => x.id === id).length; }
  function spawnMinion(m, id, at) {
    const g = groundAt(at.x, m.pos.y, at.z);
    if (g === null || Math.abs(g - m.pos.y) > 8) return null;
    const mm = monsters.spawn(id, new THREE.Vector3(at.x, g, at.z), { rise: true, huge: false, ...(d.spawnOpts?.() || {}) });
    mm.giantMinion = true;
    (m.minions ||= []).push(mm);
    fx.burst(mm.pos.clone().setY(mm.pos.y + 0.3), id === 'bonebow' ? ['#6a6258', '#d8d0c0', '#4a443c'] : ['#08080c', '#1a1a24', '#f4f6ff'], 16, 2.5, 0.1, 0.8, 6, { spread: 0.7 });
    return mm;
  }
  function ringSpots(m, n, r) { const out = []; const a0 = Math.random() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; out.push(new THREE.Vector3(m.pos.x + Math.sin(a) * r, m.pos.y, m.pos.z + Math.cos(a) * r)); } return out; }
  function toonTarget(m) {
    let best = null, bd = A.toon.range;
    for (const h of helpers.list) { if (h.down > 0 || h.grabbedBy || toons.has(h)) continue; const dd = h.pos.distanceTo(m.pos); if (dd < bd) { bd = dd; best = h; } }
    if (best) return best;
    for (const o of monsters.list) { if (!o.alive || o === m || o.def.gigantic || o.guardian || o.def.boss || o.scripted || o.buried || toons.has(o) || o.state === 'emerge') continue; const dd = o.pos.distanceTo(m.pos); if (dd < bd) { bd = dd; best = o; } }
    return best;
  }
  const near = (m, ctx, r = A.range) => !ctx.ignorePlayer && !game.dead && m.pos.distanceTo(P()) < r;
  const seesYou = (m) => world.clearLine(tmp.copy(m.pos).setY(m.pos.y + Math.min(H(m) * 0.8, 9)), player.eye());
  const helpersNear = (m, r) => helpers.list.some((h) => !(h.down > 0) && h.pos.distanceTo(m.pos) < r);

  const POWERS = {
    /* ⛓️😁 reach for you — the grab goes into the maw */
    eat: { every: (m) => (m.id === 'tallGrin' ? A.grin.eatEvery : 15), instant: true,
      ok: (m, ctx) => near(m, ctx, kit.reachOf(m) + 3) && !(m.gCd > 0) && Math.abs(P().y - m.pos.y) < H(m) * 0.6 && seesYou(m),
      fire: (m) => { m.gReach = 0.001; m.gTarget = 'player'; m.gNextMaw = true; audio.play('shoveWind', { pos: m.pos }); audio.voice(m.id, 'reveal', m.pos, 1); } },
    /* 🧤 point the glove: sparkles fly to the target, then it goes toon */
    toon: { every: () => A.toon.every, windup: A.toon.windup,
      ok: (m) => !!(m.abTarget = toonTarget(m)),
      start: (m) => { audio.voice(m.id, 'chase', m.pos, 1.1); ui.subtitle(`🧤 The ${m.def.name} giggles and points its glove…`); },
      during: (m, st, dt) => { const t = m.abTarget; if (!t) return; kit.hand(m, tmp); if (Math.random() < dt * 30) { const k = Math.random(); fx.burst(tmp.clone().lerp(tmp2.copy(t.pos).setY(t.pos.y + 1.2), k), PAL, 2, 0.6, 0.09, 0.5, 0); } },
      at: (m) => m.abTarget?.pos,
      fire: (m) => { const t = m.abTarget; m.abTarget = null; if (!t) return; const ok = t.role ? helpers.list.includes(t) && !(t.down > 0) && !t.grabbedBy : t.alive; if (!ok || t.pos.distanceTo(m.pos) > A.toon.range + 6) return; if (makeToon(t, t.role ? 'helper' : 'monster')) { const nm = t.role ? (t.name || 'Your villager') : `The ${t.def.name}`; ui.toast(`🤪 ${nm} turned CARTOONY and is attacking!${t.role ? ' Melee-bonk them 3 times to snap them out of it.' : ''}`, '#ff7ae0'); floaters.add(t.pos.clone().setY(t.pos.y + 2.4), '🤪 TOON!', '#ff7ae0'); } } },
    /* 💀 slam: graves rise near your helpers (or near you) */
    graves: { every: () => A.graves.every, windup: A.graves.windup,
      ok: (m, ctx) => near(m, ctx) || helpersNear(m, 26),
      start: (m) => { audio.play('stoneCrack', { pos: m.pos }); audio.voice(m.id, 'reveal', m.pos, 1); ui.subtitle(`💀 The ${m.def.name} rumbles… the ground cracks`); },
      during: (m, st, dt) => { if (Math.random() < dt * 12) fx.burst(tmp.set(m.pos.x + rand(-6, 6), m.pos.y + 0.2, m.pos.z + rand(-6, 6)).clone(), ['#6a6258', '#4a443c'], 3, 1.5, 0.1, 0.6, 8); },
      fire: (m, ctx) => {
        const hs = helpers.list.filter((h) => !(h.down > 0) && h.pos.distanceTo(m.pos) < 26);
        let n = 0;
        for (let i = 0; i < A.graves.count; i++) { const c = hs.length ? hs[i % hs.length].pos : (ctx.ignorePlayer ? m.pos : (i % 2 ? m.pos : P())); if (placeGrave(c.x, c.y, c.z)) n++; }
        if (n) { ui.toast(`🪦 The ${m.def.name} raised ${n} grave${n > 1 ? 's' : ''}! Villagers near them get confused — break the graves!`, '#c8d0ff'); audio.play('stomp', { pos: m.pos, vol: 1.2 }); ctx.shake(0.5); }
      } },
    skeletons: { every: () => A.graves.skeletonsEvery, windup: A.graves.windup,
      ok: (m, ctx) => near(m, ctx) && minionsAlive(m, 'bonebow') < A.graves.maxSkeletons,
      start: (m, st) => { st.spots = ringSpots(m, A.graves.skeletons, kit.radius(m) + 3); audio.voice(m.id, 'chase', m.pos, 1); audio.play('stoneCrack', { pos: m.pos }); ui.subtitle('💀 Bones rattle under the ground…'); },
      during: (m, st, dt) => { for (const s of st.spots || []) if (Math.random() < dt * 8) fx.burst(s.clone().setY(m.pos.y + 0.2), ['#d8d0c0', '#6a6258'], 2, 1.2, 0.08, 0.5, 6); },
      fire: (m, ctx, st) => { let n = 0; for (const s of st.spots || []) { if (minionsAlive(m, 'bonebow') >= A.graves.maxSkeletons) break; if (spawnMinion(m, 'bonebow', s)) n++; } stats.skeletons += n; if (n) { audio.play('crumble', { pos: m.pos }); ui.toast(`💀 ${n} skeleton${n > 1 ? 's' : ''} climbed out of the ground!`, '#e8e0d0'); } } },
    /* 🟥 it goes completely still and quiet… then the scare + red screen */
    hush: { every: () => A.hush.every, windup: A.hush.windup,
      ok: (m, ctx) => near(m, ctx, A.hush.range) && seesYou(m),
      start: (m) => { audio.voice(m.id, 'idle', m.pos, 1.2); audio.play('whisper', { pos: m.pos }); ui.subtitle('🤫 …shhh… it has gone very quiet…'); },
      during: (m, st, dt) => { if (Math.random() < dt * 10) fx.burst(tmp.set(m.pos.x + rand(-2, 2), m.pos.y + rand(2, H(m)), m.pos.z + rand(-2, 2)).clone(), ['#3a0306', '#120204', '#6a0a10'], 2, 0.6, 0.18, 1.2, -0.5); },
      pose: () => ({ attack: 0, reach: 0, hold: 0 }),
      fire: (m) => {
        if (m.pos.distanceTo(P()) > A.hush.range + 8 || game.dead) return;
        stats.hush++;
        if (!soft()) { hushFace(); audio.play('scream', { vol: 1 }); } else audio.play('heartbeat', { vol: 0.6 });
        redT = A.hush.red + A.hush.fade; redIn = 0; redMax = soft() ? 0.5 : 0.82;
        hurt(m.dmg * A.hush.dmg, null, m, { by: m.def.name });
        ui.toast(`🟥 The ${m.def.name} found you… everything turns RED`, '#ff5a5a');
      } },
    /* 😁 a choir… smiles float out of the grin */
    smiles: { every: () => A.grin.smilesEvery, windup: 0.9,
      ok: (m, ctx) => near(m, ctx) && smiles.length < A.grin.smiles * 2,
      start: (m) => { audio.voice(m.id, 'chase', m.pos, 1.1); ui.subtitle('😁 A low choir… something is smiling at you'); },
      during: (m, st, dt) => { if (Math.random() < dt * 14) { kit.maw(m, tmp); fx.burst(tmp.clone(), ['#f4f6ff', '#9aa0ff'], 2, 1, 0.08, 0.5, -1); } },
      fire: (m) => { spawnSmiles(m); ui.toast('😁 Smiles are coming for you — shoot them or run!', '#d8d8ff'); } },
    /* 😁 arms up, a red ring shows where it lands… SMASH */
    smash: { every: () => A.grin.smashEvery, windup: A.grin.smashWindup,
      ok: (m, ctx) => (near(m, ctx, A.grin.smashRadius + kit.radius(m) + 1) && Math.abs(P().y - m.pos.y) < 4) || helpersNear(m, A.grin.smashRadius),
      start: (m, st) => { st.ring = addRing(m.pos, '#ff2a2a', 0.5, A.grin.smashRadius, A.grin.smashWindup, 0.55, true); audio.play('shoveWind', { pos: m.pos }); audio.voice(m.id, 'reveal', m.pos, 1); },
      fire: (m, ctx) => {
        stats.smash++;
        addRing(m.pos, '#ffffff', kit.radius(m), A.grin.smashRadius * 1.1, 0.5, 0.8, false);
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = rand(2, A.grin.smashRadius); fx.burst(new THREE.Vector3(m.pos.x + Math.sin(a) * r, m.pos.y + 0.2, m.pos.z + Math.cos(a) * r), ['#6a6258', '#4a443c', '#1a1a20'], 6, 3, 0.14, 0.8, 12); }
        audio.play('smash', { pos: m.pos }); audio.play('stomp', { pos: m.pos, vol: 1.4 });
        ctx.shake(Math.max(0.2, 1.1 - m.pos.distanceTo(P()) / 30));
        const p = P();
        if (!ctx.ignorePlayer && !game.dead && flatDist(p, m.pos) < A.grin.smashRadius && p.y - m.pos.y < 2.5 && p.y - m.pos.y > -2.5 && !player.heldBy) { stats.smashHits++; hurt(m.dmg * A.grin.smashDmg, m.pos.clone(), m, { knock: A.grin.smashKnock, by: m.def.name }); }
        for (const h of helpers.list) if (!(h.down > 0) && !h.grabbedBy && flatDist(h.pos, m.pos) < A.grin.smashRadius && Math.abs(h.pos.y - m.pos.y) < 2.5) helpers.hurtHelper(h, m.dmg * A.grin.smashDmg, m);
      } },
    /* 😁 ink puddles bubble up… Smudgegrin minions */
    smudge: { every: () => A.grin.smudgeEvery, windup: 1.2,
      ok: (m, ctx) => near(m, ctx) && minionsAlive(m, 'smudgegrin') < A.grin.maxSmudgers,
      start: (m, st) => { st.spots = ringSpots(m, A.grin.smudgers, kit.radius(m) + 2.5); audio.play('drip', { pos: m.pos }); audio.voice(m.id, 'idle', m.pos, 1); },
      during: (m, st, dt) => { for (const s of st.spots || []) if (Math.random() < dt * 8) fx.burst(s.clone().setY(m.pos.y + 0.15), ['#08080c', '#1a1a24'], 2, 0.8, 0.12, 0.6, 3); },
      fire: (m, ctx, st) => { let n = 0; for (const s of st.spots || []) { if (minionsAlive(m, 'smudgegrin') >= A.grin.maxSmudgers) break; if (spawnMinion(m, 'smudgegrin', s)) n++; } stats.smudgers += n; if (n) ui.toast(`🖤 ${n} Smudgegrin crawled out of the ink!`, '#c8c8d8'); } },
  };
  const LIST = { mawSpinner: ['eat'], mittMangler: ['toon'], gravemaw: ['graves', 'skeletons'], crimsonHush: ['hush'], tallGrin: ['smiles', 'smash', 'eat', 'smudge'] };

  function startPower(m, id, ctx, force) {
    const pw = POWERS[id], st = m.ab;
    if (!pw || (!force && !pw.ok(m, ctx))) return false;
    if (force && id === 'toon' && !(m.abTarget = toonTarget(m))) return false;
    st.cd[id] = pw.every(m); st.gap = A.gap;
    if (pw.instant) { pw.fire(m, ctx, st); return 'instant'; }
    st.cur = id; st.t = 0; st.fired = false; st.spots = null; st.ring = null;
    pw.start?.(m, st, ctx);
    return true;
  }
  monsters.giantAbility = (m, dt, ctx) => {
    const st = m.ab || (m.ab = { cd: {}, gap: A.firstDelay, cur: null, t: 0 });
    st.gap -= dt;
    for (const k in st.cd) st.cd[k] -= dt;
    if (m.gNextMaw && !(m.gReach > 0) && !m.gHold) m.gNextMaw = false; /* the "eat" reach missed */
    if (!st.cur) {
      if (st.gap > 0 || m.gHold || m.gReach > 0) return false;
      const ids = (LIST[m.id] || []).filter((id) => !(st.cd[id] > 0));
      ids.sort(() => Math.random() - 0.5);
      let started = false;
      for (const id of ids) { started = startPower(m, id, ctx, false); if (started) break; }
      if (!started) return false;
      if (started === 'instant') { kit.ground(m, dt); kit.pose(m, dt, P(), 0); kit.place(m); return true; }
    }
    /* a power is charging: it stands still, faces the target, the warning plays, then it fires */
    const pw = POWERS[st.cur];
    st.t += dt;
    const W = pw.windup || 1;
    const at = pw.at?.(m) || P();
    m.vel.x *= 0.5; m.vel.z *= 0.5;
    m.yaw = Math.atan2(at.x - m.pos.x, at.z - m.pos.z);
    kit.ground(m, dt);
    const o = pw.pose ? pw.pose(m, st) : { attack: st.t < W ? 0.45 * (st.t / W) : Math.min(1, 0.45 + 0.55 * ((st.t - W) / 0.35)), reach: 0, hold: 0 };
    kit.pose(m, dt, at, 0, o);
    kit.place(m);
    pw.during?.(m, st, dt);
    if (!st.fired && st.t >= W) { st.fired = true; pw.fire(m, ctx, st); }
    if (st.t >= W + 0.4) { st.cur = null; if (st.ring) st.ring = null; }
    return true;
  };

  // ---------- every frame ----------
  function update(dt) {
    if (!game.run) return;
    /* stuck safety: the maw let go some other way (it died, you died, a teleport) */
    if (mawOn && (player.heldBy !== mawOn || !mawOn.alive || game.dead)) endMaw(mawOn, 'lost');
    /* saws spin while someone is in a maw */
    sawT += dt;
    for (const m of monsters.list) {
      if (!m.def.gigantic) continue;
      const busy = m.alive && m.gHold && (m.gHold.maw || m.gMaw);
      const s = busy ? sawsOf(m) : m.saws;
      if (s) { s.visible = !!busy; if (busy) for (const c of s.children) c.rotation.z = sawT * 18 * c.userData.sd; }
    }
    /* toons */
    const now = clock();
    for (const [obj, rec] of [...toons]) {
      rec.t += dt;
      const gone = rec.kind === 'helper' ? !helpers.list.includes(obj) || obj.down > 0 : !obj.alive || !monsters.list.includes(obj);
      if (gone || now > rec.until) { restoreToon(obj, gone && rec.kind === 'monster'); continue; }
      const w = Math.sin(rec.t * 7) * 0.07; /* a rubbery cartoon wobble */
      obj.model.group.scale.set(rec.scale0.x * (1 - w * 0.5), rec.scale0.y * (1 + w), rec.scale0.z * (1 - w * 0.5));
      if (rec.kind === 'monster') { /* toon monsters go after helpers that are closer than you */
        rec.hitT -= dt;
        if (rec.hitT <= 0) {
          rec.hitT = 0.5;
          let best = null, bd = Math.min(12, obj.pos.distanceTo(P()));
          for (const h of helpers.list) { if (h.down > 0 || h.grabbedBy || toons.has(h)) continue; const dd = h.pos.distanceTo(obj.pos); if (dd < bd) { bd = dd; best = h; } }
          if (best) obj.prey = best; else if (obj.prey && obj.prey.role) obj.prey = null;
        }
      }
      if (Math.random() < dt * 3) fx.burst(obj.pos.clone().setY(obj.pos.y + rand(0.5, 1.8)), PAL, 1, 0.6, 0.06, 0.5, -1);
    }
    stepInfections(dt);
    stepGraves(dt);
    stepSmiles(dt);
    stepRings(dt);
    /* 🟥 red screen + 😁 blind: smooth in, hold, smooth out */
    if (redT > 0) { redT = Math.max(0, redT - dt); redIn = Math.min(1, redIn + dt / 0.5); }
    const rk = redT > A.hush.fade ? 1 : redT / A.hush.fade;
    const re = redEl(); re.style.opacity = (redMax * rk * redIn).toFixed(3);
    if (blindT > 0) { blindT = Math.max(0, blindT - dt); blindIn = Math.min(1, blindIn + dt / 0.3); }
    const be = blindEl(); be.style.opacity = (blindMax * Math.min(1, blindT / 1.2) * blindIn).toFixed(3);
  }
  function onKill(m) {
    const rec = toons.get(m);
    if (rec && rec.kind === 'monster' && Math.random() < A.toon.infectChance) infect(m.pos);
  }
  /* breaking a Glitch Toon Block gives back the block it ate */
  function unInfect(x, y, z) {
    const st = store(), k = keyOf(x, y, z), n = st.toon[k];
    delete st.toon[k];
    fx.burst(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), PAL, 10, 2, 0.08, 0.5, 4);
    return n ? BLOCK_BY_NUM[n]?.drop ?? null : null;
  }
  function clear() {
    if (mawOn) { mawOn = null; mashEl().style.display = 'none'; }
    for (const [obj] of [...toons]) restoreToon(obj, true);
    for (let i = smiles.length - 1; i >= 0; i--) { scene.remove(smiles[i].s); smiles[i].s.material.dispose(); }
    smiles.length = 0;
    for (const r of rings) { scene.remove(r.mesh); r.mesh.material.dispose(); }
    rings.length = 0; infections.length = 0;
    redT = blindT = 0; mash = 0;
    redEl().style.opacity = '0'; blindEl().style.opacity = '0';
  }
  /* 🗻 boss bar: the nearest gigantic */
  function bossNear(range = A.bossBarRange) {
    let best = null, bd = range;
    for (const m of monsters.list) if (m.alive && m.def.gigantic && !m.scripted) { const dd = m.pos.distanceTo(P()); if (dd < bd) { bd = dd; best = m; } }
    return best;
  }
  /* 🧪 tests: force a power */
  function force(id, power) {
    let m = monsters.list.find((x) => x.alive && x.id === id);
    if (!m) { const p = player.pos.clone().addScaledVector(player.dir().setY(0).normalize(), 10); const g = world.groundBelow(p.x, p.y + 8, p.z); p.y = g ?? p.y; m = monsters.spawn(id, p, { huge: false }); }
    m.ab ||= { cd: {}, gap: 0, cur: null, t: 0 };
    if (power === 'maw') { m.gHold = { isPlayer: true, maw: true }; m.gHoldT = 0; return m; }
    if (power === 'mawHelper') { const h = helpers.list.find((x) => !(x.down > 0)); if (!h) return null; m.gHold = h; m.gHoldT = 0; h.grabbedBy = m; m.gMaw = true; m.gTick = 0; return m; }
    m.ab.cur = null;
    const ok = startPower(m, power, { ignorePlayer: false, shake: (v) => { player.shake = Math.min(1.5, player.shake + v); } }, true);
    return ok ? m : null;
  }
  const dev = {
    force, press, infect, makeToon, restoreToon, stats, shotAt,
    get mash() { return mash; }, get mawOn() { return mawOn; }, get redT() { return redT; }, get blindT() { return blindT; },
    get smiles() { return smiles.length; }, get toons() { return [...toons].map(([o, r]) => ({ kind: r.kind, name: o.name || o.id, left: r.until - clock(), bonks: r.bonks })); },
    get infections() { return infections.map((e) => ({ n: e.n, left: e.until - clock() })); },
    get graves() { return store().graves.map((g) => g.slice()); }, get toonBlocks() { return Object.keys(store().toon).length; },
    overlay: () => ({ red: +redEl().style.opacity, blind: +blindEl().style.opacity, mash: mashEl().style.display }),
  };
  return { update, onKill, unInfect, shotAt, clear, bossNear, onRelease, dev };
}
