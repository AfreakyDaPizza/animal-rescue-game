// 🥊 v51 Hub monster fights (kid, Issue #41: "in the hub background i want monsters fighting each other").
// Little floating arena islands around the Hub (out of reach, across the void). On each one 2 monsters (sometimes 3,
// free-for-all) circle, lunge and swipe at each other, get knocked back with a soft hit flash, until one crumbles into
// black dust (no blood). The winner roars, then a new challenger rises out of the ground. A champion that wins
// HUB_FIGHTS.maxWins times sinks away and a fresh pair comes in.
// Purely for show: no effect on the game. Light: at most HUB_FIGHTS.maxFighters models, arenas pause when far / off
// screen, fewer arenas on 🐢 low graphics, models + their own materials are disposed when a fighter leaves.
// API: createHubFights({ scene, world, fx, audio, settings, camera, vr }) →
//   build()  (call inside enterHub, before world.flush: places the island blocks)
//   update(dt, t, playerPos)   clear()   dev = { list(), end(i), count(), arenas(), spawnAll() }
import * as THREE from 'three';
import { B } from './data/blocks.js';
import { MONSTERS } from './data/monsters.js';
import { HUB_FIGHTS as HF, evoMult } from './data/balance.js';
import { buildMonster } from './monsterModels.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function createHubFights({ scene, world, fx, audio, settings, camera, vr }) {
  const arenas = [];
  let built = false;
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sphere = new THREE.Sphere();
  const pool = Object.keys(MONSTERS).filter((id) => !HF.skip.includes(id));
  const giants = pool.filter((id) => MONSTERS[id].gigantic);
  const normals = pool.filter((id) => !MONSTERS[id].gigantic);
  const bad = new Set(); // models that failed to build / animate (never picked again)
  const on = () => settings.hubFights !== false;
  const wanted = () => (settings.low ? HF.lowArenas : HF.arenas);
  const total = () => arenas.reduce((n, a) => n + a.fighters.length, 0);

  // ---------- 🏝️ the islands (voxels: the world bakes them into its chunk meshes, so they cost almost nothing) ----------
  function island(S) {
    const set = (x, y, z, id) => world.set(x, y, z, B(id));
    const cx = Math.floor(S.x), cz = Math.floor(S.z), R = S.r, y0 = S.y;
    for (let x = -R - 1; x <= R + 1; x++) for (let z = -R - 1; z <= R + 1; z++) {
      const d = Math.hypot(x, z);
      if (d > R + 0.5) continue;
      const edge = d > R - 0.6;
      set(cx + x, y0, cz + z, edge ? 'stoneBrick' : d < 1.6 ? 'bonebrick' : (x + z) % 2 ? 'cobble' : 'hubStone');
      const depth = Math.max(1, Math.round((R + 0.5 - d) * 1.3)) + ((x * 5 + z * 3) & 1);
      for (let y = 1; y <= depth; y++) set(cx + x, y0 - y, cz + z, y === 1 ? 'loam' : y > depth - 2 ? 'deepstone' : 'hubStone');
      const front = (x * S.hx + z * S.hz) / (d || 1) > 0.35; /* the side that faces the Hub stays open: nothing in front of the fight */
      if (edge && !front && (Math.abs(x) + Math.abs(z)) % 3 !== 0) set(cx + x, y0 + 1, cz + z, 'cobbleSlab'); // a low broken rim at the back
    }
    // 4 torch posts on the rim (light + they frame the ring nicely)
    const h0 = Math.atan2(S.hx, S.hz); /* posts at the sides + back only (never between you and the fight) */
    for (const da of [1.75, -1.75, 2.6, -2.6]) {
      const px = cx + Math.round(Math.sin(h0 + da) * (R - 0.5)), pz = cz + Math.round(Math.cos(h0 + da) * (R - 0.5));
      for (let y = 1; y <= 3; y++) set(px, y0 + y, pz, 'duskLog');
      set(px, y0 + 4, pz, 'torch');
    }
    set(cx - Math.round(S.hx * (R - 1)), y0 + 1, cz - Math.round(S.hz * (R - 1)), 'glowshroom'); /* a glowing cap at the back */
  }

  // ---------- 👾 fighters ----------
  function pickId(A, giant) {
    const busy = new Set(arenas.flatMap((a) => a.fighters.map((f) => f.id)));
    const list = (giant ? giants : normals).filter((id) => !bad.has(id));
    const fresh = list.filter((id) => !busy.has(id));
    const from = fresh.length ? fresh : list;
    return from[Math.floor(Math.random() * from.length)];
  }
  // tag: name + health bar on one small canvas (redrawn only when the health changes)
  function makeTag(f) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 72;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, fog: false, transparent: true }));
    s.scale.set(HF.tagHeight * 256 / 72, HF.tagHeight, 1);
    s.renderOrder = 2;
    f.tag = s; f.tagCanvas = c; f.tagTex = tex;
    drawTag(f);
    scene.add(s);
  }
  function drawTag(f) {
    const c = f.tagCanvas, g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(10,8,20,0.72)'; g.beginPath(); g.roundRect(2, 2, 252, 68, 14); g.fill();
    g.font = '700 26px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = f.giant ? '#ffb85a' : f.evo ? '#ff7ad9' : '#f2eaff';
    g.fillText((f.giant ? '🗻 ' : '') + f.name + (f.wins ? ` ${'★'.repeat(f.wins)}` : ''), 128, 24, 240);
    const k = Math.max(0, f.hp / f.maxHp);
    g.fillStyle = '#2a2236'; g.fillRect(18, 46, 220, 14);
    g.fillStyle = k > 0.5 ? '#5fe07a' : k > 0.25 ? '#ffd24a' : '#ff6a4a'; g.fillRect(18, 46, 220 * k, 14);
    g.strokeStyle = '#0a0812'; g.lineWidth = 2; g.strokeRect(18, 46, 220, 14);
    f.tagTex.needsUpdate = true;
  }
  // the Hub fog is thick (dusk); fighters only take HF.fogMul of it so the far arenas still read
  const FOG_FRAG = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor * ${HF.fogMul.toFixed(3)} );
#endif`;
  function lessFog(c) {
    if (!c.fog) return;
    c.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', FOG_FRAG); };
    c.customProgramCacheKey = () => 'hubFightFog';
  }
  // own copies of the materials (so the hit flash only lights THIS fighter) + a soft glow so they read in the Hub dusk
  function ownMaterials(f) {
    const map = new Map();
    f.group.traverse((o) => {
      if (!o.material) return;
      const one = (mt) => {
        if (map.has(mt)) return map.get(mt);
        const c = mt.clone();
        if (c.emissive) { const base = c.color || new THREE.Color(1, 1, 1); c.emissive.copy(base).multiplyScalar(0.3).add(mt.emissive); if (c.map && !c.emissiveMap) c.emissiveMap = c.map; }
        lessFog(c);
        map.set(mt, c);
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
    f.mats = [...map.values()].filter((m) => m.emissive).map((m) => ({ m, base: m.emissive.clone() }));
    f.allMats = [...map.values()];
  }
  function spawnFighter(A, opts = {}) {
    const S = A.spot;
    const giant = opts.giant ?? (giants.length && Math.random() < HF.giantChance && !arenas.some((a) => a.fighters.some((f) => f.giant)));
    let id = opts.id || pickId(A, giant);
    let evo = opts.evo ?? (!giant && Math.random() < HF.evoChance ? 1 : 0);
    let m = null;
    for (let tries = 0; tries < 4 && !m; tries++) {
      try { m = buildMonster(id, { evo }); } catch (e) { bad.add(id); id = pickId(A, false); evo = 0; }
    }
    if (!m) return null;
    const def = MONSTERS[id];
    const h0 = m.height || 2;
    const want = giant ? HF.giantHeight : Math.min(HF.height[1], Math.max(HF.height[0], h0 * (def.size || 1))) * (evo ? HF.evoHeightMul : 1);
    const scale = want / h0 * (evo && !giant ? Math.min(1.2, evoMult(evo, id).scale / 1.3) : 1);
    m.group.scale.setScalar(scale);
    m.group.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(m.group).getSize(new THREE.Vector3());
    const ang = opts.ang ?? Math.random() * Math.PI * 2;
    const r0 = S.sr * 0.8;
    const f = {
      id, def, model: m, group: m.group, name: evo ? `${def.name} EVO` : def.name, evo, giant: !!giant,
      scale, height: Math.max(0.8, size.y), r: Math.min(giant ? 2.4 : 1.4, Math.max(0.35, Math.max(size.x, size.z) * 0.4)),
      x: S.sx + Math.cos(ang) * r0, z: S.sz + Math.sin(ang) * r0, vx: 0, vz: 0, yaw: ang + Math.PI * 1.5,
      hover: def.flies ? Math.min(1.1, def.hover ?? 0.5) : 0,
      hp: 0, maxHp: giant ? HF.giantHp : evo ? HF.evoHp : HF.hp, wins: 0,
      state: 'rise', st: 0, t: Math.random() * 10, lungeCd: rnd(...HF.lungeEvery) + 1, lungeT: 0, hitDone: false,
      strafe: Math.random() < 0.5 ? -1 : 1, strafeT: rnd(1.5, 4), flash: 0, speed: 0, target: null,
    };
    f.hp = f.maxHp;
    f.yaw = Math.atan2(S.sx - f.x, S.sz - f.z);
    ownMaterials(f);
    f.group.position.set(f.x, S.y + 1 - f.height, f.z);
    f.group.rotation.y = f.yaw;
    scene.add(f.group);
    makeTag(f);
    f.tag.visible = false;
    A.fighters.push(f);
    fx.dust(new THREE.Vector3(f.x, S.y + 1.1, f.z), ['#5a4a3a', '#3a3030', '#7a6a5a']);
    return f;
  }
  function removeFighter(A, f) {
    const i = A.fighters.indexOf(f); if (i >= 0) A.fighters.splice(i, 1);
    scene.remove(f.group); scene.remove(f.tag);
    /* dispose: our own material copies, the geometries (three re-uploads any shared one if it is drawn again), the tag */
    for (const m of f.allMats) m.dispose();
    f.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    f.tag.material.dispose(); f.tagTex.dispose();
  }

  // ---------- 🥊 the fight ----------
  function newRound(A, keep) {
    A.state = 'fight'; A.t = 0;
    const room = HF.maxFighters - total();
    const three = Math.random() < HF.threeWayChance;
    let need = keep ? (three ? 2 : 1) : (three ? 3 : 2); /* new fighters: challengers next to the champion, or a fresh pair / trio */
    if (need > room) need = keep ? Math.min(1, room) : (room >= 2 ? 2 : 0);
    if (need < 1) { A.state = 'wait'; A.t = 0; return; } /* not enough room under the cap: try again soon */
    const base = Math.random() * Math.PI * 2;
    for (let k = 0; k < need; k++) spawnFighter(A, { ang: base + (k + (keep ? 0.5 : 0)) * (Math.PI * 2 / (need + (keep ? 1 : 0))) });
  }
  function aliveOf(A) { return A.fighters.filter((f) => f.state !== 'dying' && f.state !== 'leaving'); }
  function hit(A, a, b) {
    const dmg = rnd(...HF.dmg) * (a.giant ? 1.4 : a.evo ? 1.2 : 1);
    b.hp = Math.max(0, b.hp - dmg);
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1;
    const k = HF.knock * (a.giant ? 1.5 : 1) / (b.giant ? 2 : 1);
    b.vx += (dx / d) * k; b.vz += (dz / d) * k;
    b.flash = 1;
    const at = new THREE.Vector3(b.x, A.spot.y + 1 + b.height * 0.55, b.z);
    fx.dust(at, ['#2a2230', '#4a3f55', '#14101a']);
    audio.play('pound', { pos: at, vol: 0.45 });
    drawTag(b);
    if (b.hp <= 0) {
      b.state = 'dying'; b.st = 0;
      fx.crumble(new THREE.Vector3(b.x, A.spot.y + 1, b.z), b.height);
      audio.play('crumble', { pos: at, vol: 0.7 });
      b.tag.visible = false;
    }
  }
  function tickFighter(A, f, dt, alive) {
    const S = A.spot, floorY = S.y + 1;
    f.t += dt; f.st += dt;
    let attack = 0;
    f.speed = 0;
    if (f.state === 'rise') { /* rising out of the ground with a puff of dust */
      const k = Math.min(1, f.st / 1.4);
      f.group.position.y = floorY - f.height * (1 - k) * (1 - k) + f.hover * k;
      if (Math.random() < dt * 6) fx.dust(new THREE.Vector3(f.x + rnd(-0.5, 0.5), floorY + 0.1, f.z + rnd(-0.5, 0.5)), ['#5a4a3a', '#3a3030']);
      if (k >= 1) { f.state = 'fight'; f.st = 0; if (Math.random() < 0.5) audio.voice(f.id, 'reveal', new THREE.Vector3(f.x, floorY + 1, f.z), 0.25); }
    } else if (f.state === 'dying') { /* sinks + shrinks while the dust floats up */
      const k = Math.min(1, f.st / 0.9);
      f.group.scale.set(f.scale * (1 - k * 0.6), f.scale * (1 - k), f.scale * (1 - k * 0.6));
      if (k >= 1) { removeFighter(A, f); return; }
    } else if (f.state === 'leaving') { /* a champion bows out: sinks back into the ground */
      const k = Math.min(1, f.st / 1.6);
      f.group.position.y = floorY - f.height * k * k;
      if (Math.random() < dt * 6) fx.dust(new THREE.Vector3(f.x + rnd(-0.5, 0.5), floorY + 0.1, f.z + rnd(-0.5, 0.5)), ['#5a4a3a', '#3a3030']);
      if (k >= 1) { removeFighter(A, f); return; }
    } else if (f.state === 'victory') { /* the winner roars, arms up (attack pose), facing out */
      attack = 0.5 + Math.sin(f.st * 5) * 0.5;
      f.yaw += angDiff(f.cheerYaw, f.yaw) * Math.min(1, dt * 4);
    } else if (f.state === 'fight') {
      /* pick a target: the nearest other fighter (3-way = free-for-all, they switch now and then) */
      if (!f.target || !alive.includes(f.target) || Math.random() < dt * 0.15) {
        const others = alive.filter((o) => o !== f && o.state === 'fight');
        f.target = others.sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[Math.random() < 0.75 ? 0 : others.length - 1] || null;
      }
      const T = f.target;
      if (T) {
        const dx = T.x - f.x, dz = T.z - f.z, d = Math.hypot(dx, dz) || 0.01;
        const want = Math.atan2(dx, dz);
        f.yaw += angDiff(want, f.yaw) * Math.min(1, dt * 7);
        const reach = f.r + T.r + 0.45;
        if (f.lungeT > 0) { /* 👊 a lunge: dash in, swing, hit near the middle of the swing */
          f.lungeT -= dt;
          const p = 1 - f.lungeT / 0.6;
          attack = p;
          if (d > reach * 0.85 && p < 0.55) { const v = HF.lungeSpeed * dt; f.x += (dx / d) * v; f.z += (dz / d) * v; f.speed = HF.lungeSpeed; }
          if (!f.hitDone && p > 0.5) {
            f.hitDone = true;
            if (d < reach + 0.6 && Math.random() < HF.hitChance) hit(A, f, T);
            else audio.play('lunge', { pos: new THREE.Vector3(f.x, floorY + 1, f.z), vol: 0.15 });
          }
        } else {
          /* circle round the target at fighting distance, now and then change direction */
          if ((f.strafeT -= dt) <= 0) { f.strafe *= -1; f.strafeT = rnd(1.5, 4); }
          const keep = reach + 1.2;
          const around = Math.atan2(f.x - T.x, f.z - T.z) + f.strafe * 0.9 * dt;
          const gx = T.x + Math.sin(around) * keep, gz = T.z + Math.cos(around) * keep;
          const mx = gx - f.x, mz = gz - f.z, md = Math.hypot(mx, mz);
          if (md > 0.05) { const v = Math.min(md, HF.circleSpeed * (f.giant ? 0.8 : 1) * dt); f.x += (mx / md) * v; f.z += (mz / md) * v; f.speed = HF.circleSpeed; }
          if ((f.lungeCd -= dt) <= 0) { f.lungeCd = rnd(...HF.lungeEvery) * (f.giant ? 1.25 : 1); f.lungeT = 0.6; f.hitDone = false; }
        }
      }
    }
    /* knock-back slides + stays on the island; fighters don't stand inside each other */
    f.x += f.vx * dt; f.z += f.vz * dt;
    const fr = Math.exp(-dt * 5); f.vx *= fr; f.vz *= fr;
    for (const o of A.fighters) {
      if (o === f || o.state === 'dying') continue;
      const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz), min = (f.r + o.r) * 0.8;
      if (d < min && d > 0.001) { const push = (min - d) * 0.5; f.x += (dx / d) * push; f.z += (dz / d) * push; }
    }
    const ox = f.x - S.sx, oz = f.z - S.sz, od = Math.hypot(ox, oz), lim = Math.max(0.8, S.sr - f.r * 0.4);
    if (od > lim) { f.x = S.sx + (ox / od) * lim; f.z = S.sz + (oz / od) * lim; f.vx *= 0.3; f.vz *= 0.3; }
    if (f.state !== 'rise' && f.state !== 'leaving') f.group.position.y = floorY + f.hover + (f.hover ? Math.sin(f.t * 2) * 0.15 : 0);
    f.group.position.x = f.x; f.group.position.z = f.z;
    f.group.rotation.y = f.yaw;
    /* soft hit flash: one quick warm glow that fades (never blinking) */
    if (f.flash > 0) {
      f.flash = Math.max(0, f.flash - dt * 4);
      const k = f.flash * 0.55;
      for (const { m, base } of f.mats) m.emissive.setRGB(base.r + k, base.g + k * 0.85, base.b + k * 0.8);
    }
    try { f.model.update(dt, { speed: f.speed, attack, time: f.t, reveal: 1, alert: true, lookYaw: 0, gReach: 0, gHold: 0 }); }
    catch (e) { bad.add(f.id); /* a model that can't pose like this: it just stands still */ }
    if (f.tag && f.state !== 'dying') { f.tag.position.set(f.x, f.group.position.y + f.height + 0.55, f.z); f.tag.visible = true; }
  }
  function tickArena(A, dt) {
    A.t += dt;
    const alive = aliveOf(A);
    for (const f of [...A.fighters]) tickFighter(A, f, dt, alive);
    if (A.state === 'wait') { if (A.t > 1.5) newRound(A, A.fighters.find((f) => f.state === 'victory' || f.state === 'fight')); return; }
    if (A.state === 'fight') {
      const still = aliveOf(A);
      if (still.length <= 1 && !A.fighters.some((f) => f.state === 'rise')) {
        const w = still[0];
        if (!w) { A.state = 'next'; A.t = 0; return; }
        w.state = 'victory'; w.st = 0; w.wins++; w.lungeT = 0; w.target = null;
        w.cheerYaw = Math.atan2((A.look?.x ?? 0) - w.x, (A.look?.z ?? 0) - w.z); /* roar towards the Hub */
        w.hp = Math.min(w.maxHp, w.hp + w.maxHp * 0.6); drawTag(w);
        audio.voice(w.id, 'reveal', new THREE.Vector3(w.x, A.spot.y + 2, w.z), 0.35);
        A.state = 'victory'; A.t = 0;
      }
    } else if (A.state === 'victory') {
      if (A.t > HF.victoryTime) {
        const w = A.fighters.find((f) => f.state === 'victory');
        if (w && w.wins >= HF.maxWins) { w.state = 'leaving'; w.st = 0; w.tag.visible = false; A.state = 'next'; A.t = 0; }
        else { if (w) { w.state = 'fight'; w.st = 0; } A.state = 'next'; A.t = 0; }
      }
    } else if (A.state === 'next') {
      if (A.t > HF.nextDelay && !A.fighters.some((f) => f.state === 'dying' || f.state === 'leaving')) {
        const keep = A.fighters.find((f) => f.state === 'fight') || null;
        newRound(A, keep);
      }
    }
  }
  function clearArena(A) { for (const f of [...A.fighters]) removeFighter(A, f); A.state = 'idle'; A.t = 0; }

  function visible(A, p) {
    const S = A.spot;
    if (Math.hypot(S.x - p.x, S.z - p.z) > HF.viewDist) return false;
    if (vr?.active) return true; /* 🥽 the headset camera is not this one: distance only */
    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pm);
    sphere.center.set(S.x, S.y + 3, S.z); sphere.radius = S.r + 4;
    return frustum.intersectsSphere(sphere);
  }

  const api = {
    build() {
      api.clear();
      HF.spots.forEach((S0) => {
        /* hx, hz = direction to the Hub middle; the fight "stage" sits a bit towards it (you look up at the high islands,
           so fights near the front edge are seen whole, not hidden behind the floor) */
        const dx = 0.5 - S0.x, dz = 4 - S0.z, d = Math.hypot(dx, dz) || 1;
        const S = { ...S0, hx: dx / d, hz: dz / d };
        S.sx = S.x + S.hx * HF.stageShift; S.sz = S.z + S.hz * HF.stageShift; S.sr = S.r - HF.stageShift - 0.9;
        island(S); arenas.push({ spot: S, fighters: [], state: 'idle', t: 0, look: { x: 0.5, z: 4 } });
      });
      built = true;
    },
    clear() { for (const A of arenas) clearArena(A); arenas.length = 0; built = false; },
    update(dt, t, p) {
      if (!built) return;
      const n = on() ? wanted() : 0;
      arenas.forEach((A, i) => {
        if (i >= n) { if (A.fighters.length || A.state !== 'idle') clearArena(A); return; }
        if (!p || !visible(A, p)) { for (const f of A.fighters) if (f.tag) f.tag.visible = false; return; }
        if (A.state === 'idle') { A.state = 'wait'; A.t = 1.5; }
        tickArena(A, dt);
      });
    },
    dev: {
      arenas: () => arenas.map((A, i) => ({ i, name: A.spot.name, state: A.state, fighters: A.fighters.map((f) => ({ id: f.id, hp: Math.round(f.hp), state: f.state, wins: f.wins, evo: f.evo, giant: f.giant })) })),
      list: () => api.dev.arenas(),
      count: () => total(),
      get on() { return on(); },
      /* force the fight in arena i to end now: everyone but one random fighter crumbles */
      end(i = 0) {
        const A = arenas[i]; if (!A) return false;
        const alive = aliveOf(A).filter((f) => f.state === 'fight' || f.state === 'rise');
        if (alive.length < 2) return false;
        const keep = alive[Math.floor(Math.random() * alive.length)];
        for (const f of alive) if (f !== keep) { f.hp = 1; hit(A, keep, f); f.hp = 0; if (f.state !== 'dying') { f.state = 'dying'; f.st = 0; } }
        for (const f of alive) if (f.state === 'rise') { f.state = 'fight'; f.st = 0; }
        return true;
      },
      /* tick every arena as if all were on screen (for headless tests) */
      sim(seconds = 10, step = 1 / 30) { const n = on() ? wanted() : 0; for (let s = 0; s < seconds; s += step) arenas.forEach((A, i) => { if (i < n) { if (A.state === 'idle') { A.state = 'wait'; A.t = 1.5; } tickArena(A, step); } }); return api.dev.arenas(); },
      spawn(i, id, opts = {}) { const A = arenas[i]; return A ? !!spawnFighter(A, { id, ...opts }) : false; },
    },
  };
  return api;
}
