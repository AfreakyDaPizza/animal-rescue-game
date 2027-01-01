// 🧢 v54c: the 6 v53 class powers, remade S tier (kid, Issue #41: "their powers ability is very ugly and it looks like
// a F tier class" + "the new classes are trash"). Numbers: CLASS_POWERS in data/balance.js. Effects kit: powerFx.js.
//   🧭 Pathfinder   sonar pulse wave rolls over the ground; ores / loot chests light up as glowing outlines (seen through
//                   walls) the moment the wave reaches them, chests get a golden light beam, monsters get red outlines.
//   🧪 Alchemist    throws a bubbling flask where you aim: it shatters in a coloured splash that hurts + slows monsters,
//                   and the fumes give you a random potion (stronger than v53) with a swirling aura while it lasts.
//   🕰️ Chronist     a golden clock face spreads over the ground under a blue time-dome: every monster inside (also ones
//                   that walk in later) is slowed right down, attacks slower, takes extra damage and wears a clock glyph.
//   🐺 Beastmaster  a detailed glowing Spirit Wolf rises from a swirl of light, gallops (jointed legs, tail, jaw), pounces,
//                   bites, leaves a ghost trail and glowing paw prints, keeps monsters busy, then fades into sparks.
//   🛡️ Bulwark      a hexagon energy wall builds up cell by cell with 2 crystal pylons, bashes monsters in front away,
//                   ripples where monsters hit it, and shatters into shards at the end.
//   ⚡ Stormcaller  charge-up crackle + storm cloud + warning sigil, then a branching bolt from the sky with one bright flash,
//                   chain lightning to nearby monsters, shockwave, scorch mark with glowing cracks, thunder, and a short
//                   storm field that keeps zapping monsters inside it.
// All targets are monsters only (monsters.list: never you, animals, villagers or your helpers). One flash per cast at most.
import * as THREE from 'three';
import { CLASS_POWERS } from './data/balance.js';
import { BLOCK_BY_NUM } from './data/blocks.js';
import { audio } from './audio.js';
import { createPowerFx, edgeMaterial, beamMaterial } from './powerFx.js';

export const POTIONS = [
  { id: 'swift', name: 'Swiftness', icon: '💨', color: '#8fe3ff', mods: { speed: 1.5, jump: 1.3 } },
  { id: 'might', name: 'Might', icon: '💪', color: '#ff7a5a', mods: { gunDmg: 1.6, meleeDmg: 2 } },
  { id: 'iron', name: 'Iron Skin', icon: '🪨', color: '#d8d8ec', mods: { armor: 0.45 } },
  { id: 'mend', name: 'Mending', icon: '💚', color: '#6dff8e', mods: { regen: 4 }, heal: true },
  { id: 'haste', name: 'Haste', icon: '⛏️', color: '#ffd24a', mods: { breakSpeed: 2.2, reload: 0.55 } },
];
const ORE_COLORS = { sootOre: '#9a9aa8', copperOre: '#ff8a4a', rustOre: '#ffc89a', goldOre: '#ffd700', gunmetalOre: '#9fc0e0', glimmerOre: '#7ff5ff', emeraldOre: '#3fff7a', armsOre: '#c8dcff', emberiteOre: '#ff6a2a', voidshardOre: '#c08aff', cindershardOre: '#ffaa5a', duskforgeOre: '#ff5fe0' };
const LOOT_IDS = ['lootCrate', 'cinderChest', 'ruinChest', 'nightCache'];
export const POWER_INFO = {
  pathfinder: { icon: '🧭', name: 'Pulse Scan', color: '#6dffc0' },
  alchemist: { icon: '🧪', name: 'Splash Brew', color: '#d09aff' },
  chronist: { icon: '🕰️', name: 'Time Dome', color: '#ffd98a' },
  beastmaster: { icon: '🐺', name: 'Spirit Wolf', color: '#9fd4ff' },
  bulwark: { icon: '🛡️', name: 'Aegis Wall', color: '#7fc8ff' },
  stormcaller: { icon: '⚡', name: 'Thunderstrike', color: '#fff27a' },
};

const HEX_FS = `uniform vec3 uColor; uniform float uA, uBuild, uTime, uW, uH; uniform vec3 uHits[6]; varying vec2 vUv;
const vec2 S = vec2(1.0, 1.7320508);
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec4 hexCell(vec2 p){ vec4 hC = floor(vec4(p, p - vec2(0.5, 1.0)) / S.xyxy) + 0.5; vec4 h = vec4(p - hC.xy * S, p - (hC.zw + 0.5) * S); return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, hC.xy) : vec4(h.zw, hC.zw + 0.5); }
float hexD(vec2 p){ p = abs(p); return max(dot(p, S * 0.5), p.x); }
void main(){ vec2 lp = vec2((vUv.x - 0.5) * uW, vUv.y * uH);
  vec4 hc = hexCell(lp / 0.36); float d = hexD(hc.xy); float rnd = hsh(hc.zw);
  float on = smoothstep(0.0, 0.08, uBuild * 1.25 - (rnd * 0.45 + vUv.y * 0.55));
  float edge = smoothstep(0.43, 0.495, d);
  float shimmer = 0.55 + 0.45 * sin(uTime * 1.7 + rnd * 6.283);
  float ring = 0.0;
  for (int i = 0; i < 6; i++) { vec3 h = uHits[i]; if (h.z < 0.0 || h.z > 0.9) continue; float r = length(lp - h.xy); ring += exp(-pow((r - h.z * 5.0) * 2.2, 2.0)) * (1.0 - h.z / 0.9) + exp(-r * 1.6) * (1.0 - h.z / 0.9) * 0.5; }
  float border = smoothstep(0.93, 1.0, abs(vUv.x - 0.5) * 2.0) + smoothstep(0.08, 0.0, vUv.y) * 1.3 + smoothstep(0.95, 1.0, vUv.y) * 0.6;
  float scan = exp(-pow((fract(vUv.y - uTime * 0.35) - 0.5) * 9.0, 2.0)) * 0.5;
  float fill = 0.07 + shimmer * 0.05 + scan * 0.15;
  float a = (fill * 0.8 + edge * (0.16 + shimmer * 0.18) + ring * 0.9 + border * 0.5) * on * uA;
  vec3 c = uColor * (0.8 + edge * 0.8 + border * 0.6) + vec3(1.0) * (ring * 0.9 + edge * scan * 0.4);
  gl_FragColor = vec4(c, a); }`;
const CLOCK_FS = `uniform vec3 uGold, uBlue; uniform float uA, uT, uHour, uMin; varying vec2 vUv;
#define PI 3.14159265
float ln(float x, float w){ return smoothstep(w, 0.0, abs(x)); }
float hand(vec2 p, float ang, float len, float w){ vec2 d = vec2(sin(ang), cos(ang)); float l = dot(p, d); float q = abs(p.x * d.y - p.y * d.x); return ln(q, w * (1.0 - 0.6 * l / len)) * step(-0.04, l) * step(l, len); }
void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float ang = atan(p.x, p.y);
  float rim = ln(r - 0.975, 0.02) + ln(r - 0.93, 0.008) + ln(r - 0.62, 0.007) * 0.8 + ln(r - 0.585, 0.004) * 0.7 + ln(r - 0.2, 0.006) * 0.6;
  float ha = mod(ang + PI / 12.0, PI / 6.0) - PI / 12.0; float hourT = ln(ha * r, 0.016) * step(0.8, r) * step(r, 0.92);
  float big = ln(mod(ang + PI / 4.0, PI / 2.0) - PI / 4.0, 0.05) * step(0.74, r) * step(r, 0.8);
  float ma = mod(ang + PI / 60.0, PI / 30.0) - PI / 60.0; float minT = ln(ma * r, 0.005) * step(0.88, r) * step(r, 0.92);
  float ga = ang + uT * 0.5; float teeth = step(0.55, fract(ga * 36.0 / (2.0 * PI))) * step(0.59, r) * step(r, 0.62);
  float ga2 = ang - uT * 0.8; float runes = step(0.7, fract(ga2 * 18.0 / (2.0 * PI))) * step(0.4, fract(r * 40.0)) * step(0.66, r) * step(r, 0.72);
  float hands = hand(p, uHour, 0.42, 0.028) + hand(p, uMin, 0.7, 0.016) + ln(r, 0.045);
  float gold = rim + hourT * 1.2 + minT * 0.8 + big + hands;
  float sweep = pow(max(0.0, cos(ang - uMin)), 24.0) * smoothstep(0.93, 0.1, r) * 0.35;
  float inner = smoothstep(1.0, 0.0, r) * 0.12 + smoothstep(0.75, 1.0, r) * 0.14;
  vec3 c = uGold * gold * 1.4 + uBlue * (inner * 1.6 + teeth * 0.8 + runes * 0.9 + sweep * 1.5);
  float a = clamp(gold + teeth * 0.6 + runes * 0.6 + inner + sweep, 0.0, 1.0) * uA;
  gl_FragColor = vec4(c, a); }`;
const FLAT_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export function createV53Powers({ scene, player, monsters, world, ui, game, onKill, heal, low = () => false }) {
  const V = {};
  const fx = createPowerFx(scene, { low });
  V.fx = fx;
  const cds = {}; /* cooldown left per power */
  let potion = null, potionT = 0, mendT = 0, potionAura = null;
  let wolf = null, wall = null, chrono = null, scan = null;
  const strikes = [], flasks = [];
  let lastEye = new THREE.Vector3(), lastDir = new THREE.Vector3(0, 0, -1);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const alive = () => monsters.list.filter((m) => m.alive && !m.buried);
  const solidAt = (x, y, z) => { const n = world.get(Math.floor(x), Math.floor(y), Math.floor(z)); if (!n) return false; const b = BLOCK_BY_NUM[n]; return !!b && !b.water && !b.cross && !b.torch && !b.low && !b.fluid && !b.lava; };
  const groundY = (x, y, z) => { for (let yy = Math.floor(y) + 2; yy > Math.floor(y) - 14; yy--) if (solidAt(x, yy, z) && !solidAt(x, yy + 1, z)) return yy + 1; return y; };
  const hurt = (m, d) => monsters.hurt(m, m.def.boss ? d * 0.5 : d, { onKill });
  const mid = (m) => tmp2.copy(m.pos).setY(m.pos.y + monsters.height(m) * 0.55);
  const rad = (m) => Math.max(0.35, (m.model?.radius || 0.5) * (m.scale || 1));
  const shake = (v) => { player.shake = Math.min(1.5, (player.shake || 0) + v); };
  const flatDir = (ctx) => { const f = ctx.dir.clone().setY(0); if (f.lengthSq() < 1e-4) f.set(0, 0, -1); return f.normalize(); };
  /* push a monster a bit (only into free space, so it never gets stuck in blocks) */
  function nudge(m, dx, dz) {
    const x = m.pos.x + dx, z = m.pos.z + dz;
    if (solidAt(x, m.pos.y + 0.5, z) || solidAt(x, m.pos.y + 1.5, z)) return false;
    m.pos.x = x; m.pos.z = z; return true;
  }
  /* where you aim: the monster you look at, else the block you look at, else a spot in front of you */
  function aimPoint(ctx, range, monsterDot = 0.9) {
    let at = null, best = monsterDot, tm = null;
    for (const m of alive()) {
      tmp.copy(mid(m)).sub(ctx.eye); const d = tmp.length(); if (d > range) continue;
      const dot = tmp.normalize().dot(ctx.dir);
      if (dot > best && world.clearLine(ctx.eye.clone(), mid(m).clone())) { best = dot; at = m.pos.clone(); tm = m; }
    }
    if (!at) {
      const p = ctx.eye.clone();
      for (let t = 0; t < range; t += 0.4) { p.copy(ctx.eye).addScaledVector(ctx.dir, t); if (solidAt(p.x, p.y, p.z)) { p.addScaledVector(ctx.dir, -0.4); at = p.clone(); at.y = groundY(at.x, at.y + 0.5, at.z); break; } }
      if (!at) { at = ctx.eye.clone().addScaledVector(ctx.dir, Math.min(range, 18)); at.y = groundY(at.x, at.y, at.z); }
    }
    return { at, target: tm };
  }

  // ═══════════════ 🧭 Pathfinder: sonar pulse + glowing outlines ═══════════════
  const SCAN_MAX = 160;
  const outlineMat = edgeMaterial({ fill: 0.1, edge: 0.18, pulse: 1, depthTest: false });
  const outlines = new THREE.InstancedMesh(new THREE.BoxGeometry(1.06, 1.06, 1.06), outlineMat, SCAN_MAX);
  outlines.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SCAN_MAX * 3), 3);
  outlines.count = 0; outlines.frustumCulled = false; outlines.renderOrder = 996; scene.add(outlines);
  const beamGeo = new THREE.CylinderGeometry(0.22, 0.32, 16, 10, 1, true); beamGeo.translate(0, 8, 0);
  const beamMat = beamMaterial({ opacity: 0.8 });
  const beams = new THREE.InstancedMesh(beamGeo, beamMat, 24); beams.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(24 * 3), 3); beams.count = 0; beams.frustumCulled = false; beams.renderOrder = 995; scene.add(beams);
  const pingMat = edgeMaterial({ color: '#ff3b3b', fill: 0.06, edge: 0.1, pulse: 1, depthTest: false });
  const pings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), pingMat, 32); pings.count = 0; pings.frustumCulled = false; pings.renderOrder = 996; scene.add(pings);
  const m4 = new THREE.Matrix4(), qI = new THREE.Quaternion(), sc = new THREE.Vector3(), cc = new THREE.Color();
  function pathfind() {
    const C = CLASS_POWERS.pathfinder;
    const want = {};
    BLOCK_BY_NUM.forEach((b, n) => { if (b && ORE_COLORS[b.id]) want[n] = [ORE_COLORS[b.id], false]; else if (b && LOOT_IDS.includes(b.id)) want[n] = ['#ffcf4a', true]; });
    const px = Math.floor(player.pos.x), py = Math.floor(player.pos.y), pz = Math.floor(player.pos.z), R = C.radius, H = C.height;
    const found = [];
    for (let x = px - R; x <= px + R; x++) for (let z = pz - R; z <= pz + R; z++) {
      if ((x - px) ** 2 + (z - pz) ** 2 > R * R) continue;
      for (let y = py - H; y <= py + H; y++) { const w = want[world.get(x, y, z)]; if (w) found.push({ x, y, z, w, d: Math.hypot(x - px, (y - py) * 0.5, z - pz) }); }
    }
    found.sort((a, b) => a.d - b.d);
    /* chests first so they always make the list, then the closest ores */
    const loot = found.filter((f) => f.w[1]).slice(0, 24), ores = found.filter((f) => !f.w[1]).slice(0, Math.min(SCAN_MAX, C.max) - loot.length);
    const list = [...loot, ...ores].sort((a, b) => a.d - b.d);
    const mons = alive().filter((m) => m.pos.distanceTo(player.pos) < R).slice(0, 32);
    scan = { list, revealed: 0, beams: 0, t: 0, hold: C.seconds, origin: player.pos.clone(), mons, pingT: C.monsterPing, chimes: 0 };
    outlines.count = 0; beams.count = 0;
    /* the pulse: a bright ring + a sphere shell with scan lines rolling outward, and a ring of sparks */
    const o = player.pos.clone();
    fx.ring(o, '#6dffc0', 0.5, R, 1.5, { width: 0.18, a: 1.2, ease: 1.6 });
    fx.ring(o, '#2fd8ff', 0.5, R * 0.8, 1.9, { width: 0.5, a: 0.5, ease: 1.4 });
    fx.sphere(o, '#5dffc8', 0.5, R, 1.6, { a: 0.55, pow: 3, lines: 1 });
    fx.ringBurst(o.clone().setY(o.y + 0.3), ['#6dffc0', '#b8fff0'], 48, 14, 0.35, 1.2);
    fx.burst(o.clone().setY(o.y + 1.2), ['#6dffc0', '#ffffff'], 24, 3, 0.25, 0.8, { up: 1 });
    fx.flashScreen('rgba(80,255,190,0.5)', 0.22, 0.6, true);
    audio.play('sonarPing');
    const nOre = ores.length, nLoot = loot.length;
    ui.toast(list.length ? `🧭 PULSE! ${nOre} ore${nOre === 1 ? '' : 's'}${nLoot ? ` + ${nLoot} loot chest${nLoot === 1 ? '' : 's'}` : ''}${mons.length ? ` · ${mons.length} monster${mons.length === 1 ? '' : 's'}` : ''} (${C.seconds}s)` : `🧭 PULSE! No ores or chests nearby${mons.length ? ` · ${mons.length} monster${mons.length === 1 ? '' : 's'}` : ''}`, '#6dffc0');
    return list.length;
  }
  function scanStep(dt) {
    const C = CLASS_POWERS.pathfinder, s = scan;
    s.t += dt;
    const waveR = (1 - Math.pow(1 - Math.min(1, s.t / 1.5), 1.6)) * C.radius;
    while (s.revealed < s.list.length && s.list[s.revealed].d <= waveR + 0.5) {
      const f = s.list[s.revealed];
      const i = outlines.count;
      m4.compose(tmp.set(f.x + 0.5, f.y + 0.5, f.z + 0.5), qI, sc.set(1, 1, 1));
      outlines.setMatrixAt(i, m4); outlines.setColorAt(i, cc.set(f.w[0])); outlines.count = i + 1;
      if (f.w[1] && s.beams < 24) { m4.compose(tmp.set(f.x + 0.5, f.y + 1, f.z + 0.5), qI, sc.set(1, 1, 1)); beams.setMatrixAt(s.beams, m4); beams.setColorAt(s.beams, cc.set('#ffd76a')); s.beams++; beams.count = s.beams; beams.instanceMatrix.needsUpdate = true; beams.instanceColor.needsUpdate = true; }
      if (s.revealed % 4 === 0) fx.burst(tmp.set(f.x + 0.5, f.y + 0.5, f.z + 0.5), [f.w[0], '#ffffff'], 5, 2, 0.22, 0.6, { up: 0.6 });
      if (s.chimes < 7 && (f.w[1] || s.revealed % 6 === 0)) { s.chimes++; audio.play('revealChime', { f: f.w[1] ? 2093 : 1318 + s.chimes * 110 }); }
      s.revealed++;
      outlines.instanceMatrix.needsUpdate = true; outlines.instanceColor.needsUpdate = true;
    }
    const a = Math.min(1, (s.hold - s.t) / 2.5);
    outlineMat.uniforms.uA.value = a; outlineMat.uniforms.uTime.value = s.t; beamMat.uniforms.uA.value = 0.8 * a; beamMat.uniforms.uTime.value = s.t;
    /* monster ping: red boxes around monsters in range (for monsterPing seconds), following them */
    s.pingT -= dt;
    let n = 0;
    if (s.pingT > 0) for (const m of s.mons) {
      if (!m.alive || m.buried) continue;
      if (m.pos.distanceTo(s.origin) > waveR + 1) continue;
      const h = monsters.height(m), r = rad(m) * 2.3;
      m4.compose(tmp.set(m.pos.x, m.pos.y + h / 2, m.pos.z), qI, sc.set(r, h * 1.08, r)); pings.setMatrixAt(n++, m4);
    }
    pings.count = n; if (n) pings.instanceMatrix.needsUpdate = true;
    pingMat.uniforms.uA.value = Math.min(1, s.pingT / 1.5); pingMat.uniforms.uTime.value = s.t;
    if (s.t >= s.hold) endScan();
  }
  function endScan() { scan = null; outlines.count = 0; beams.count = 0; pings.count = 0; }

  // ═══════════════ 🐺 Beastmaster: Spirit Wolf ═══════════════
  function buildWolf() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const mat = edgeMaterial({ color: '#8fd0ff', fill: 0.2, edge: 0.2 });
    const dark = edgeMaterial({ color: '#4f86ff', fill: 0.22, edge: 0.24 });
    const bright = new THREE.MeshBasicMaterial({ color: '#eaffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const geos = [];
    const box = (w, h, d, m, x, y, z, parent = body, rx = 0) => { const geo = new THREE.BoxGeometry(w, h, d); geos.push(geo); const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; parent.add(o); return o; };
    box(0.5, 0.46, 0.56, mat, 0, 0.8, 0.22); /* chest */
    box(0.42, 0.38, 0.5, mat, 0, 0.78, -0.26, body, 0.06); /* hips */
    box(0.62, 0.58, 0.3, mat, 0, 0.88, 0.42); /* mane */
    box(0.2, 0.1, 0.9, dark, 0, 1.04, -0.02); /* spine ridge */
    box(0.3, 0.3, 0.32, mat, 0, 1.02, 0.6, body, -0.55); /* neck */
    const head = new THREE.Group(); head.position.set(0, 1.12, 0.78); body.add(head);
    box(0.38, 0.32, 0.36, mat, 0, 0, 0, head);
    box(0.22, 0.15, 0.3, dark, 0, -0.04, 0.3, head); /* muzzle */
    box(0.08, 0.06, 0.06, bright, 0, 0.02, 0.46, head); /* nose */
    const jaw = new THREE.Group(); jaw.position.set(0, -0.12, 0.14); head.add(jaw);
    box(0.19, 0.06, 0.3, dark, 0, 0, 0.14, jaw);
    for (const s of [-1, 1]) { box(0.11, 0.2, 0.07, dark, 0.12 * s, 0.24, -0.06, head, -0.15); box(0.08, 0.05, 0.03, bright, 0.1 * s, 0.05, 0.185, head); }
    const legs = [];
    for (const [x, z, front] of [[-0.17, 0.34, 1], [0.17, 0.34, 1], [-0.15, -0.38, 0], [0.15, -0.38, 0]]) {
      const hip = new THREE.Group(); hip.position.set(x, 0.72, z); body.add(hip);
      box(0.15, 0.36, 0.17, mat, 0, -0.16, 0, hip);
      const knee = new THREE.Group(); knee.position.set(0, -0.34, 0); hip.add(knee);
      box(0.11, 0.32, 0.12, dark, 0, -0.15, 0, knee);
      box(0.15, 0.07, 0.19, dark, 0, -0.32, 0.03, knee);
      legs.push({ hip, knee, front });
    }
    const tail = []; let parent = body, at = [0, 0.92, -0.5];
    for (let i = 0; i < 3; i++) { const p = new THREE.Group(); p.position.set(...at); parent.add(p); box(0.14 - i * 0.02, 0.14 - i * 0.02, 0.3, i === 2 ? bright : mat, 0, 0, -0.14, p); tail.push(p); parent = p; at = [0, 0, -0.28]; }
    g.scale.setScalar(1.35);
    return { group: g, body, head, jaw, legs, tail, mats: [mat, dark, bright], geos };
  }
  function summonWolf(ctx) {
    dropWolf(true);
    const f = flatDir(ctx);
    const w = buildWolf();
    const p = player.pos.clone().addScaledVector(f, 4);
    p.y = groundY(p.x, player.pos.y + 0.5, p.z);
    w.group.position.copy(p); w.group.rotation.y = Math.atan2(f.x, f.z);
    scene.add(w.group);
    wolf = { ...w, t: CLASS_POWERS.beastmaster.seconds, age: 0, biteCd: 0, pounceCd: 0.8, step: 0, leap: null, bite: 0, trailT: 0, pawT: 0, light: null };
    /* rise from a swirl of light */
    for (let i = 0; i < Math.round(60 * fx.rate()); i++) { const a = Math.random() * 6.283, r = 1.6 + Math.random() * 1.4; fx.emitRaw(p.x + Math.cos(a) * r, p.y + Math.random() * 1.6, p.z + Math.sin(a) * r, -Math.cos(a) * r * 1.6, 0.6, -Math.sin(a) * r * 1.6, ['#9fd4ff', '#e6fbff', '#5b8cff'][i % 3], 1, 0.3, 0.6, 0, 0.5, 0.3, 3); }
    fx.ring(p, '#9fd4ff', 0.3, 5, 0.9, { width: 0.3 });
    fx.sphere(p.clone().setY(p.y + 0.8), '#9fd4ff', 0.2, 2.6, 0.7, { a: 0.7 });
    wolf.light = fx.light(p.clone().setY(p.y + 1.5), '#8fc8ff', 20, 10, 1.2);
    audio.play('spiritHowl');
    ui.toast('🐺 AWOOO! Your Spirit Wolf hunts the monsters!', '#9fd4ff');
  }
  function dropWolf(quiet) {
    if (!wolf) return;
    if (!quiet) {
      const p = wolf.group.position;
      fx.burst(p.clone().setY(p.y + 0.9), ['#9fd4ff', '#e6fbff', '#5b8cff'], 60, 2.2, 0.3, 1.4, { up: 0.9, grav: -1.5, spread: 1.2 });
      audio.play('spiritFade');
    }
    scene.remove(wolf.group);
    for (const g of wolf.geos) g.dispose();
    for (const m of wolf.mats) m.dispose();
    wolf = null;
  }
  function wolfStep(dt) {
    const C = CLASS_POWERS.beastmaster, g = wolf.group;
    wolf.t -= dt; wolf.age += dt; wolf.biteCd -= dt; wolf.pounceCd -= dt; wolf.bite = Math.max(0, wolf.bite - dt * 4);
    if (wolf.t <= 0) { dropWolf(); return; }
    const fade = Math.min(1, wolf.age / 0.5) * Math.min(1, wolf.t / 0.8);
    wolf.mats[0].uniforms.uA.value = fade; wolf.mats[1].uniforms.uA.value = fade; wolf.mats[2].opacity = fade;
    for (const m of wolf.mats) if (m.uniforms) m.uniforms.uTime.value = wolf.age;
    g.scale.setScalar(1.35 * (0.4 + 0.6 * Math.min(1, wolf.age / 0.45)));
    let best = null, bd = C.hunt;
    for (const m of alive()) { const d = m.pos.distanceTo(g.position); if (d < bd) { bd = d; best = m; } }
    let moving = false, speed = 0;
    if (wolf.leap) { /* 🐾 pounce arc */
      const L = wolf.leap; L.t += dt; const k = Math.min(1, L.t / L.dur);
      g.position.lerpVectors(L.from, L.to, k); g.position.y += Math.sin(k * Math.PI) * 1.6;
      wolf.body.rotation.x = -0.5 + k * 0.9;
      if (k >= 1) {
        wolf.leap = null; wolf.body.rotation.x = 0;
        if (L.m?.alive) { hurt(L.m, C.pounce); L.m.stunT = Math.max(L.m.stunT || 0, 1.2); L.m.stunMul = 0.1; slash(L.m); }
        fx.ring(g.position, '#9fd4ff', 0.3, 3.5, 0.5, { width: 0.35 });
        fx.burst(g.position.clone().setY(g.position.y + 0.3), ['#9fd4ff', '#ffffff'], 20, 4, 0.2, 0.5, { up: 0.5 });
      }
      moving = true; speed = 1;
    } else {
      const goal = best ? best.pos : player.pos.clone().add(tmp.set(Math.sin(wolf.age * 0.8) * 2.5, 0, Math.cos(wolf.age * 0.8) * 2.5));
      const dx = goal.x - g.position.x, dz = goal.z - g.position.z, dist = Math.hypot(dx, dz);
      const stopAt = best ? rad(best) + 0.9 : 2.2;
      if (best && dist > 3 && dist < 8 && wolf.pounceCd <= 0) {
        wolf.pounceCd = C.pounceEvery;
        const to = best.pos.clone().addScaledVector(tmp.set(-dx / dist, 0, -dz / dist), rad(best) + 0.5);
        wolf.leap = { from: g.position.clone(), to, t: 0, dur: 0.45, m: best };
        audio.play('wolfBite', { pos: g.position });
      } else if (dist > stopAt) {
        const sp = Math.min(dist - stopAt, (best ? C.speed : Math.min(C.speed, dist * 2)) * dt);
        g.position.x += (dx / dist) * sp; g.position.z += (dz / dist) * sp;
        moving = sp > 0.01; speed = sp / dt / C.speed;
      }
      if (dist > 0.01) { const want = Math.atan2(dx, dz); let dy = want - g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.rotation.y += dy * Math.min(1, dt * 10); }
      const gy = groundY(g.position.x, g.position.y + 0.5, g.position.z);
      g.position.y += (gy - g.position.y) * Math.min(1, dt * 10);
    }
    if (g.position.distanceTo(player.pos) > 60) g.position.copy(player.pos);
    /* 🏃 gallop: hips + knees, body bob, tail wave, jaw */
    wolf.step += dt * (moving ? 9 + 7 * speed : 2.5);
    const s = wolf.step;
    wolf.legs.forEach((l, i) => {
      const ph = s + (l.front ? 0 : Math.PI * 1.1) + (i % 2 ? 0.35 : 0);
      const amp = moving ? 0.55 + 0.35 * speed : 0.05;
      l.hip.rotation.x = Math.sin(ph) * amp;
      l.knee.rotation.x = (l.front ? -1 : 1) * Math.max(0, Math.sin(ph + (l.front ? 1.2 : -1.2))) * amp * 1.3;
    });
    if (!wolf.leap) { wolf.body.position.y = moving ? Math.abs(Math.sin(s)) * 0.08 : Math.sin(s * 0.8) * 0.02; wolf.body.rotation.x = moving ? Math.sin(s) * 0.06 : 0; }
    wolf.tail.forEach((t, i) => { t.rotation.y = Math.sin(s * 0.7 - i * 0.7) * (moving ? 0.35 : 0.5); t.rotation.x = i === 0 ? (moving ? 0.25 : 0.6) : Math.sin(s * 0.9 - i) * 0.15; });
    wolf.jaw.rotation.x = wolf.bite > 0 ? Math.sin((1 - wolf.bite) * Math.PI) * 0.7 : 0.05;
    wolf.head.rotation.x = best && bd < 3 ? 0.15 : Math.sin(s * 0.5) * 0.05;
    /* 👻 ghost trail + glowing paw prints + light */
    wolf.trailT -= dt; wolf.pawT -= dt;
    const p = g.position;
    if (wolf.trailT <= 0) {
      wolf.trailT = fx.low() ? 0.07 : 0.03;
      const yaw = g.rotation.y, bx = Math.sin(yaw), bz = Math.cos(yaw), o = (Math.random() - 0.5) * 1.2;
      fx.emitRaw(p.x + bx * o + (Math.random() - 0.5) * 0.5, p.y + 0.9 + Math.random() * 0.5, p.z + bz * o + (Math.random() - 0.5) * 0.5, -bx * 0.6, 0.5 + Math.random() * 0.4, -bz * 0.6, Math.random() < 0.3 ? '#e6fbff' : '#7fb8ff', 0.8, 0.45, 0.9, -0.3, 1, 0.2);
    }
    if (moving && wolf.pawT <= 0 && !wolf.leap) { wolf.pawT = 0.14; const side = (Math.floor(s / Math.PI) % 2 ? 1 : -1) * 0.2, yaw = g.rotation.y; fx.emitRaw(p.x + Math.cos(yaw) * side, p.y + 0.06, p.z - Math.sin(yaw) * side, 0, 0, 0, '#6fa8ff', 0.7, 0.55, 1.4, 0, 0, 0.6); }
    if (wolf.light) fx.holdLight(wolf.light, tmp.set(p.x, p.y + 1.6, p.z), 6 * Math.min(1, wolf.t / 0.8));
    else if (wolf.age > 1.3) wolf.light = fx.light(tmp.set(p.x, p.y + 1.6, p.z), '#8fc8ff', 6, 8, 0.3);
    /* distract: monsters close to the wolf forget you and slow down while they deal with it */
    for (const m of alive()) {
      if (m.def.boss) continue;
      if (m.pos.distanceTo(p) < C.reach) { m.spotted = 0; m.sprintT = 0; m.charging = false; m.lungeT = 0; m.stunT = Math.max(m.stunT || 0, 0.25); m.stunMul = Math.min(m.stunMul ?? 1, 0.25); }
    }
    if (!wolf.leap && best && bd < rad(best) + 1.6 && wolf.biteCd <= 0) { wolf.biteCd = C.biteEvery; wolf.bite = 1; hurt(best, C.bite); slash(best); audio.play('wolfBite', { pos: p }); }
  }
  /* claw slash: 3 bright curved streaks across the monster */
  function slash(m) {
    const c = mid(m).clone(), eye = lastEye, h = monsters.height(m);
    const toEye = tmp.copy(eye).sub(c).setY(0).normalize(); const side = new THREE.Vector3(-toEye.z, 0, toEye.x);
    const tilt = Math.random() - 0.5;
    for (let k = -1; k <= 1; k++) {
      const pts = [];
      for (let i = 0; i <= 8; i++) { const u = i / 8 - 0.5; pts.push(c.clone().addScaledVector(side, u * 1.4 * Math.max(1, h * 0.4)).add(new THREE.Vector3(0, -u * 1.0 * tilt * 2 + k * 0.22 + Math.cos(u * 3) * 0.1, 0)).addScaledVector(toEye, 0.5 + rad(m))); }
      fx.ribbon(pts, eye, { color: '#aee4ff', width: 0.1, glowWidth: 0.45, life: 0.32, taper: 1, hold: 0.04 });
    }
    fx.burst(c, ['#cfefff', '#7fb8ff'], 10, 3.5, 0.18, 0.4, { up: 0.3 });
  }

  // ═══════════════ 🛡️ Bulwark: hexagon Aegis Wall ═══════════════
  function raiseWall(ctx) {
    dropWall(true);
    const C = CLASS_POWERS.bulwark;
    const f = flatDir(ctx);
    const c = player.pos.clone().addScaledVector(f, C.dist);
    c.y = groundY(c.x, player.pos.y + 0.5, c.z);
    const g = new THREE.Group();
    const hits = []; for (let i = 0; i < 6; i++) hits.push(new THREE.Vector3(0, 0, -1));
    const mat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color('#5fb8ff') }, uA: { value: 1 }, uBuild: { value: 0 }, uTime: { value: 0 }, uW: { value: C.width }, uH: { value: C.height }, uHits: { value: hits } }, vertexShader: FLAT_VS, fragmentShader: HEX_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(C.width, C.height, 24, 1); geo.translate(0, C.height / 2, 0);
    /* curve the ends gently towards you (the shield wraps around the front) */
    const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) / (C.width / 2); pa.setZ(i, -x * x * 0.5); }
    geo.computeVertexNormals();
    const pane = new THREE.Mesh(geo, mat); pane.renderOrder = 6; g.add(pane);
    /* two crystal pylons + a glowing base line */
    const pylMat = edgeMaterial({ color: '#8fd8ff', fill: 0.35, edge: 0.3 });
    const pylGeo = new THREE.OctahedronGeometry(0.42, 0); pylGeo.scale(0.7, 1.9, 0.7);
    const baseGeo = new THREE.CylinderGeometry(0.42, 0.55, 0.3, 6);
    const pylons = [];
    for (const s of [-1, 1]) {
      const pg = new THREE.Group(); pg.position.set(s * C.width / 2, 0, -0.5); g.add(pg);
      const base = new THREE.Mesh(baseGeo, pylMat); base.position.y = 0.15; pg.add(base);
      const cr = new THREE.Mesh(pylGeo, pylMat); cr.position.y = C.height * 0.55; pg.add(cr);
      pylons.push(cr);
    }
    g.position.copy(c);
    g.rotation.y = Math.atan2(f.x, f.z); /* local +z points away from you, so the curved ends wrap towards you */
    scene.add(g);
    wall = { group: g, mat, pylMat, geos: [geo, pylGeo, baseGeo], pylons, hits, hitI: 0, t: C.seconds, age: 0, c, n: f.clone(), side: new THREE.Vector3(f.z, 0, -f.x), bashed: false, light: null };
    fx.ring(c, '#7fc8ff', 0.5, C.width * 0.7, 0.7, { width: 0.3 });
    wall.light = fx.light(c.clone().setY(c.y + C.height / 2), '#7fc8ff', 18, 14, 1.0);
    audio.play('shieldUp');
    ui.toast('🛡️ AEGIS WALL! Monsters can\'t get through.', '#7fc8ff');
  }
  function wallHit(lx, ly) {
    const h = wall.hits[wall.hitI++ % 6]; h.set(lx, ly, 0);
  }
  function dropWall(quiet) {
    if (!wall) return;
    if (!quiet) shatterWall();
    scene.remove(wall.group);
    for (const g of wall.geos) g.dispose();
    wall.mat.dispose(); wall.pylMat.dispose();
    wall = null;
  }
  function shatterWall() {
    const C = CLASS_POWERS.bulwark, n = Math.round(70 * fx.rate());
    const geo = new THREE.CircleGeometry(0.28, 3);
    const mat = new THREE.MeshBasicMaterial({ color: '#8fd0ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const inst = new THREE.InstancedMesh(geo, mat, n); inst.frustumCulled = false;
    const sh = [];
    for (let i = 0; i < n; i++) {
      const u = (Math.random() - 0.5) * C.width, y = Math.random() * C.height;
      const p = wall.c.clone().addScaledVector(wall.side, u); p.y += y;
      const v = wall.n.clone().multiplyScalar((Math.random() - 0.3) * 4).addScaledVector(wall.side, (Math.random() - 0.5) * 3); v.y = Math.random() * 3;
      sh.push({ p, v, r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8), s: 0.5 + Math.random() * 1.1 });
    }
    scene.add(inst);
    const q = new THREE.Quaternion();
    fx.track({ life: 1.3, step(dt, o) { const k = o.t / 1.3; for (let i = 0; i < n; i++) { const s = sh[i]; s.v.y -= 9 * dt; s.p.addScaledVector(s.v, dt); s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; q.setFromEuler(s.r); m4.compose(s.p, q, sc.setScalar(s.s * (1 - k * 0.5))); inst.setMatrixAt(i, m4); } inst.instanceMatrix.needsUpdate = true; mat.opacity = 0.9 * (1 - k); }, end() { scene.remove(inst); geo.dispose(); mat.dispose(); inst.dispose?.(); } });
    const mp = wall.c.clone().setY(wall.c.y + C.height / 2);
    fx.burst(mp, ['#8fd0ff', '#ffffff', '#4f86ff'], 40, 5, 0.22, 0.8, { spread: C.width * 0.6, up: 0.2 });
    audio.play('shatter', { pos: mp });
  }
  function wallStep(dt) {
    const C = CLASS_POWERS.bulwark;
    wall.t -= dt; wall.age += dt;
    if (wall.t <= 0) { dropWall(); return; }
    const build = Math.min(1, wall.age / 0.55);
    wall.mat.uniforms.uBuild.value = build; wall.mat.uniforms.uTime.value = wall.age;
    wall.mat.uniforms.uA.value = Math.min(1, wall.t / 0.6 + 0.35);
    for (const h of wall.hits) if (h.z >= 0) h.z += dt;
    wall.pylMat.uniforms.uTime.value = wall.age;
    wall.pylons.forEach((p, i) => { p.rotation.y += dt * (i ? 1.5 : -1.5); p.position.y = C.height * 0.55 + Math.sin(wall.age * 2 + i) * 0.12; });
    /* glowing motes drifting up along the wall */
    if (Math.random() < dt * 30 * fx.rate()) { const u = (Math.random() - 0.5) * C.width; const p = wall.c.clone().addScaledVector(wall.side, u); fx.emitRaw(p.x, p.y + 0.1, p.z, 0, 0.8 + Math.random(), 0, Math.random() < 0.3 ? '#ffffff' : '#7fc8ff', 0.8, 0.18, 1.6); }
    if (wall.light) fx.holdLight(wall.light, tmp.copy(wall.c).setY(wall.c.y + C.height / 2), 5 * Math.min(1, wall.t / 0.6));
    /* 💥 the bash: when the wall finishes building, monsters right in front are knocked back + hurt */
    if (!wall.bashed && build >= 1) {
      wall.bashed = true;
      let n = 0;
      for (const m of alive()) {
        const rx = m.pos.x - wall.c.x, rz = m.pos.z - wall.c.z;
        const lx = rx * wall.side.x + rz * wall.side.z, lz = rx * wall.n.x + rz * wall.n.z;
        if (Math.abs(lx) < C.width / 2 + 0.6 && lz > -0.6 && lz < 5 && Math.abs(m.pos.y - wall.c.y) < C.height) { hurt(m, C.bashDmg); m.stunT = Math.max(m.stunT || 0, 0.8); m.stunMul = 0.1; m._bwKnock = C.bashKnock; wallHit(lx, m.pos.y - wall.c.y + 1); n++; }
      }
      fx.ringBurst(wall.c.clone().setY(wall.c.y + 0.4), ['#7fc8ff', '#ffffff'], 30, 9, 0.3, 0.7);
      shake(0.25);
      audio.play('shieldBash');
      if (n) ui.toast(`🛡️ BASH! Knocked back ${n} monster${n === 1 ? '' : 's'}`, '#7fc8ff');
    }
    for (const m of alive()) {
      if (m._bwKnock > 0) { const step = Math.min(m._bwKnock, 14 * dt); m._bwKnock -= step; if (!nudge(m, wall.n.x * step, wall.n.z * step)) m._bwKnock = 0; }
      const rx = m.pos.x - wall.c.x, rz = m.pos.z - wall.c.z;
      const lx = rx * wall.side.x + rz * wall.side.z, lz = rx * wall.n.x + rz * wall.n.z;
      const r = Math.min(1.2, rad(m)), half = C.width / 2 + r, th = 0.35 + r;
      const inY = m.pos.y > wall.c.y - 1.5 && m.pos.y < wall.c.y + C.height;
      if (Math.abs(lx) > half || !inY) { m._bwSide = undefined; continue; }
      if (Math.abs(lz) >= th) { m._bwSide = Math.sign(lz); continue; }
      const sd = m._bwSide ?? (Math.sign(lz) || 1);
      const push = sd * th - lz;
      m.pos.x += wall.n.x * push; m.pos.z += wall.n.z * push;
      m.charging = false; m.lungeT = 0;
      m._bwHitCd = (m._bwHitCd || 0) - dt;
      if (m._bwHitCd <= 0) { /* ⚡ zapped + ripple where it touched */
        m._bwHitCd = 0.45;
        wallHit(Math.max(-C.width / 2, Math.min(C.width / 2, lx)), Math.min(C.height - 0.3, m.pos.y - wall.c.y + 1.2));
        hurt(m, C.touchDmg);
        const at = wall.c.clone().addScaledVector(wall.side, lx); at.y = m.pos.y + 1.2;
        fx.burst(at, ['#bfe6ff', '#ffffff'], 8, 3, 0.16, 0.35, { up: 0.2 });
        audio.play('shieldHit', { pos: at });
      }
    }
  }

  // ═══════════════ ⚡ Stormcaller: Thunderstrike ═══════════════
  function callStrike(ctx) {
    const C = CLASS_POWERS.stormcaller;
    const { at } = aimPoint(ctx, C.range);
    const sig = new THREE.Group(); sig.position.copy(at).setY(at.y + 0.06);
    const sigMat = new THREE.ShaderMaterial({ uniforms: { uGold: { value: new THREE.Color('#fff27a') }, uBlue: { value: new THREE.Color('#6fb8ff') }, uA: { value: 0 }, uT: { value: 0 }, uHour: { value: 0 }, uMin: { value: 0 } }, vertexShader: FLAT_VS, fragmentShader: CLOCK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const sigMesh = new THREE.Mesh(fx.ringGeo, sigMat); sigMesh.scale.setScalar(C.radius); sig.add(sigMesh); scene.add(sig);
    const s = { at, sig, sigMat, t: 0, hit: false, field: 0, zapT: 0, cloud: at.clone().setY(at.y + 22) };
    strikes.push(s);
    audio.play('stormCharge');
    ui.toast('⚡ The storm gathers…', '#fff27a');
  }
  function strikeStep(s, dt) {
    const C = CLASS_POWERS.stormcaller;
    s.t += dt;
    if (!s.hit) {
      const k = Math.min(1, s.t / C.delay);
      s.sigMat.uniforms.uA.value = k * 0.9; s.sigMat.uniforms.uT.value = s.t * 4; s.sigMat.uniforms.uMin.value = s.t * 9; s.sigMat.uniforms.uHour.value = -s.t * 3;
      s.sig.children[0].scale.setScalar(C.radius * (0.6 + 0.4 * k));
      /* storm cloud swirling + sparks pulled up from the ground + crackles around your hand */
      for (let i = 0; i < Math.round(6 * fx.rate()); i++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 6; fx.emitRaw(s.cloud.x + Math.cos(a) * r, s.cloud.y + (Math.random() - 0.5) * 2, s.cloud.z + Math.sin(a) * r, -Math.sin(a) * 3, 0, Math.cos(a) * 3, Math.random() < 0.5 ? '#1c1f33' : '#2f3350', 0.75, 4 + Math.random() * 3, 1.4, 0, 0.3, 1.4, 0.6, true); }
      for (let i = 0; i < Math.round(3 * fx.rate()); i++) { const a = Math.random() * 6.283, r = Math.random() * C.radius; fx.emitRaw(s.at.x + Math.cos(a) * r, s.at.y + 0.1, s.at.z + Math.sin(a) * r, 0, 3 + Math.random() * 4, 0, Math.random() < 0.5 ? '#fff27a' : '#9fd4ff', 1, 0.16, 0.5); }
      const hand = lastEye.clone().addScaledVector(lastDir, 0.7); hand.y -= 0.35;
      if (Math.random() < 0.6) fx.emitRaw(hand.x + (Math.random() - 0.5) * 0.6, hand.y + (Math.random() - 0.5) * 0.4, hand.z + (Math.random() - 0.5) * 0.6, 0, 0.8, 0, Math.random() < 0.5 ? '#fff27a' : '#bfe3ff', 1, 0.1, 0.35);
      if (s.t >= C.delay) strikeHit(s);
      return;
    }
    /* after the hit: the sigil fades, and the storm field zaps monsters inside for a few seconds */
    s.sigMat.uniforms.uA.value = 0.55 * Math.max(0, 1 - s.t / (C.field + 0.5)); s.sigMat.uniforms.uT.value += dt * 2;
    if (s.t < C.field) {
      s.zapT -= dt;
      if (s.zapT <= 0) {
        s.zapT = C.fieldEvery;
        const inside = alive().filter((m) => Math.hypot(m.pos.x - s.at.x, m.pos.z - s.at.z) < C.fieldRadius && Math.abs(m.pos.y - s.at.y) < 6);
        const m = inside[Math.floor(Math.random() * inside.length)];
        if (m) {
          const to = mid(m).clone();
          fx.bolt(s.at.clone().setY(s.at.y + 0.2), to, lastEye, { width: 0.1, glowWidth: 0.7, life: 0.22, branches: 1, depth: 4, amp: 0.25 });
          fx.burst(to, ['#fff27a', '#bfe3ff'], 8, 3, 0.15, 0.35);
          hurt(m, C.fieldDmg); m.stunT = Math.max(m.stunT || 0, 0.4); m.stunMul = 0.2;
          audio.play('arcZap', { pos: to });
        }
      }
      if (Math.random() < dt * 14 * fx.rate()) { const a = Math.random() * 6.283, r = C.fieldRadius * (0.9 + Math.random() * 0.1); fx.emitRaw(s.at.x + Math.cos(a) * r, s.at.y + 0.2, s.at.z + Math.sin(a) * r, 0, 1 + Math.random() * 2, 0, '#9fd4ff', 0.9, 0.18, 0.6); }
    }
    if (s.t > C.field + 0.5) { endStrike(s); strikes.splice(strikes.indexOf(s), 1); }
  }
  function strikeHit(s) {
    const C = CLASS_POWERS.stormcaller, at = s.at;
    s.hit = true; s.t = 0;
    const eye = lastEye;
    const top = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 34, (Math.random() - 0.5) * 6));
    fx.bolt(top, at.clone().setY(at.y + 0.1), eye, { color: '#b8dcff', width: 0.55, glowWidth: 4, life: 0.65, branches: 5 });
    fx.bolt(top.clone().add(new THREE.Vector3(1.5, 0, -1)), at.clone().add(new THREE.Vector3(0.6, 0.1, 0.4)), eye, { color: '#9fc8ff', width: 0.16, glowWidth: 1.2, life: 0.45, branches: 1, depth: 5 });
    /* damage: the blast area, then chain lightning jumps to the closest monsters further out */
    const hitSet = new Set();
    let n = 0;
    for (const m of alive()) {
      const d = Math.hypot(m.pos.x - at.x, m.pos.z - at.z);
      if (d < C.radius && Math.abs(m.pos.y - at.y) < 7) { hurt(m, C.dmg * (1 - 0.4 * d / C.radius)); m.stunT = Math.max(m.stunT || 0, C.stun); m.stunMul = 0.15; hitSet.add(m); n++; }
    }
    let from = at.clone().setY(at.y + 1), chained = 0;
    for (let i = 0; i < C.chain; i++) {
      let best = null, bd = C.chainRange;
      for (const m of alive()) { if (hitSet.has(m)) continue; const d = m.pos.distanceTo(from); if (d < bd && Math.abs(m.pos.y - from.y) < 8) { bd = d; best = m; } }
      if (!best) break;
      const to = mid(best).clone();
      fx.bolt(from, to, eye, { color: '#bfe3ff', width: 0.18, glowWidth: 1.4, life: 0.45, branches: 1, depth: 5, amp: 0.2 });
      fx.burst(to, ['#ffffff', '#bfe3ff', '#fff27a'], 14, 4, 0.18, 0.45);
      hurt(best, C.chainDmg); best.stunT = Math.max(best.stunT || 0, C.stun * 0.6); best.stunMul = 0.2;
      hitSet.add(best); from = to; chained++;
    }
    /* light, shockwaves, sparks, smoke, scorch, screen flash (one), shake, thunder */
    fx.light(at.clone().setY(at.y + 5), '#dfeeff', 420, 60, 0.6);
    fx.ring(at, '#fff6c0', 0.4, C.radius * 1.5, 0.55, { width: 0.2, a: 1.3 });
    fx.ring(at, '#7fb8ff', 0.4, C.radius * 2.4, 1.0, { width: 0.45, a: 0.6, ease: 1.5 });
    fx.sphere(at.clone().setY(at.y + 0.5), '#cfe4ff', 0.5, C.radius * 1.1, 0.4, { a: 0.45, pow: 3 });
    const c1 = at.clone().setY(at.y + 0.3);
    fx.burst(c1, ['#ffffff', '#fff27a', '#bfe3ff'], 70, 11, 0.2, 0.7, { up: 0.9, grav: 14, drag: 0.6 });
    fx.burst(c1, ['#ff9a3c', '#ffcf6a'], 26, 3, 0.16, 2.2, { up: 1, grav: -0.6, spread: C.radius * 0.7 });
    fx.burst(c1, ['#1b1b24', '#2a2a36', '#3a3a48'], 18, 1.6, 2.2, 2.2, { up: 1.2, smoke: true, spread: 2, grow: 2.2, a: 0.7 });
    fx.ringBurst(c1, ['#fff27a', '#ffffff'], 36, 12, 0.3, 0.5);
    fx.decal(at, C.radius * 0.75, { glow: '#ffb04a', life: 9, glowFor: 3 });
    const dist = lastEye.distanceTo(at);
    const near = Math.max(0, 1 - dist / 70);
    fx.flashScreen('rgba(255,250,225,1)', 0.42 * (0.35 + 0.65 * near), 0.4);
    shake(0.35 + 0.6 * near);
    audio.play('thunder', { vol: 0.6 + 0.4 * near });
    ui.toast(n + chained ? `⚡ THUNDERSTRIKE! Hit ${n} monster${n === 1 ? '' : 's'}${chained ? ` + chained to ${chained}` : ''}!` : '⚡ THUNDERSTRIKE!', '#fff27a');
  }
  function endStrike(s) { scene.remove(s.sig); s.sigMat.dispose(); }

  // ═══════════════ 🕰️ Chronist: Time Dome ═══════════════
  const glyphTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.translate(64, 64);
    g.shadowColor = '#6fb8ff'; g.shadowBlur = 16;
    g.strokeStyle = '#ffe49a'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 44, 0, Math.PI * 2); g.stroke();
    g.shadowBlur = 6; g.lineWidth = 3; g.strokeStyle = '#bfe0ff'; g.beginPath(); g.arc(0, 0, 36, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffe49a';
    for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6); g.fillRect(-2, -42, 4, i % 3 ? 7 : 12); g.restore(); }
    g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -28); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(18, 8); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const glyphs = [];
  function slowTime() {
    const C = CLASS_POWERS.chronist;
    dropChrono();
    const c = player.pos.clone();
    const mat = new THREE.ShaderMaterial({ uniforms: { uGold: { value: new THREE.Color('#ffd070') }, uBlue: { value: new THREE.Color('#5fa8ff') }, uA: { value: 0 }, uT: { value: 0 }, uHour: { value: 0 }, uMin: { value: 0 } }, vertexShader: FLAT_VS, fragmentShader: CLOCK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const face = new THREE.Mesh(fx.ringGeo, mat); face.position.copy(c).setY(c.y + 0.07); face.renderOrder = 5; scene.add(face);
    const dome = fx.sphere(c.clone().setY(c.y - 1), '#6fb0ff', 1, C.radius, C.seconds, { a: 0.9, pow: 2.4, lines: 1, hold: C.seconds - 0.9 });
    /* 12 glowing hour-shards float in a slow circle at the edge of the dome (you can see them from inside) */
    const shardMat = edgeMaterial({ color: '#ffd98a', fill: 0.35, edge: 0.25 });
    const shardGeo = new THREE.OctahedronGeometry(0.5, 0); shardGeo.scale(0.5, 1.6, 0.5);
    const ringG = new THREE.Group(); ringG.position.copy(c); scene.add(ringG);
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(shardGeo, shardMat); const a = i / 12 * Math.PI * 2; m.position.set(Math.cos(a) * C.radius * 0.92, 2.2 + (i % 3 === 0 ? 0.6 : 0), Math.sin(a) * C.radius * 0.92); if (i % 3 === 0) m.scale.setScalar(1.5); ringG.add(m); }
    chrono = { c, face, mat, t: 0, dome, n: 0, ringG, shardMat, shardGeo };
    let n = 0;
    for (const m of alive()) if (m.pos.distanceTo(c) < C.radius) n++;
    fx.sphere(c.clone().setY(c.y + 1), '#cfe4ff', 0.5, C.radius * 1.15, 0.9, { a: 0.9, pow: 1.6 });
    fx.ring(c, '#ffd98a', 0.5, C.radius, 0.9, { width: 0.12, a: 1.2 });
    fx.flashScreen('rgba(110,170,255,1)', 0.3, 0.7, true);
    fx.light(c.clone().setY(c.y + 3), '#9fc0ff', 30, C.radius * 1.5, 1.2);
    audio.play('timeStop');
    ui.toast(n ? `🕰️ TIME DOME! ${n} monster${n === 1 ? '' : 's'} frozen in slow time (${C.seconds}s)` : `🕰️ TIME DOME! Monsters that walk in slow right down (${C.seconds}s)`, '#ffd98a');
    return n;
  }
  function chronoStep(dt) {
    const C = CLASS_POWERS.chronist, ch = chrono;
    ch.t += dt;
    const grow = 1 - Math.pow(1 - Math.min(1, ch.t / 0.8), 3);
    ch.face.scale.setScalar(Math.max(0.1, C.radius * grow));
    const a = Math.min(1, ch.t / 0.4) * Math.min(1, (C.seconds - ch.t) / 0.8);
    ch.mat.uniforms.uA.value = a;
    ch.ringG.rotation.y = ch.t * 0.12; ch.ringG.scale.setScalar(grow); ch.shardMat.uniforms.uA.value = a; ch.shardMat.uniforms.uTime.value = ch.t; ch.ringG.children.forEach((m, i) => { m.rotation.y = ch.t * 0.8 + i; m.position.y = 2.2 + (i % 3 === 0 ? 0.6 : 0) + Math.sin(ch.t * 1.2 + i) * 0.25; }); ch.mat.uniforms.uT.value = ch.t; ch.mat.uniforms.uMin.value = ch.t * 0.5; ch.mat.uniforms.uHour.value = 1 + ch.t * 0.04;
    /* slow monsters inside (also ones that walk in), delay their attacks, show clock glyphs + slow blue motes */
    let gi = 0;
    for (const m of alive()) {
      if (m.pos.distanceTo(ch.c) > C.radius) continue;
      const boss = !!m.def.boss;
      m.stunT = Math.max(m.stunT || 0, 0.25); m.stunMul = boss ? C.bossSlow : C.slowMul; m.lungeT = 0; m.charging = false; m.sprintT = 0;
      if (m.attackCd != null) m.attackCd += dt * (boss ? 0.5 : 0.85);
      m.chronoT = 0.3;
      if (gi < 24) {
        let gs = glyphs[gi];
        if (!gs) { gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphTex, transparent: true, depthTest: false, fog: false, blending: THREE.AdditiveBlending })); gs.renderOrder = 997; scene.add(gs); glyphs.push(gs); }
        const h = monsters.height(m);
        gs.position.set(m.pos.x, m.pos.y + h + 0.6, m.pos.z); gs.scale.setScalar(0.75 + Math.min(0.6, h * 0.08)); gs.material.rotation = -ch.t * 0.6; gs.material.opacity = a; gs.visible = true; gi++;
        if (Math.random() < dt * 5 * fx.rate()) { const an = Math.random() * 6.283, r = rad(m) + 0.4; fx.emitRaw(m.pos.x + Math.cos(an) * r, m.pos.y + Math.random() * h, m.pos.z + Math.sin(an) * r, 0, 0.15, 0, Math.random() < 0.5 ? '#8fc0ff' : '#ffe49a', 0.9, 0.22, 1.6, 0, 0, 0.3, 0.5); }
      }
    }
    for (let i = gi; i < glyphs.length; i++) glyphs[i].visible = false;
    /* time motes floating slowly up inside the dome */
    if (Math.random() < dt * 40 * fx.rate()) { const an = Math.random() * 6.283, r = Math.sqrt(Math.random()) * C.radius; fx.emitRaw(ch.c.x + Math.cos(an) * r, ch.c.y + Math.random() * 2, ch.c.z + Math.sin(an) * r, 0, 0.25, 0, Math.random() < 0.6 ? '#8fc0ff' : '#ffe49a', 0.8, 0.2, 2.5, 0, 0, 0.5, 0.3); }
    /* you are inside the dome: a blue time-haze at the edges of the screen */
    if (player.pos.distanceTo(ch.c) < C.radius) fx.holdScreen('chrono', 'radial-gradient(ellipse at center, rgba(90,140,255,0) 45%, rgba(70,120,255,0.55) 100%)', 0.9 * a);
    if (ch.t >= C.seconds) { dropChrono(); audio.play('timeResume'); }
  }
  function dropChrono() {
    if (!chrono) return;
    scene.remove(chrono.face); chrono.mat.dispose(); scene.remove(chrono.ringG); chrono.shardMat.dispose(); chrono.shardGeo.dispose();
    if (chrono.dome) chrono.dome.t = chrono.dome.life; /* end the dome next frame */
    for (const g of glyphs) g.visible = false;
    chrono = null;
  }

  // ═══════════════ 🧪 Alchemist: Splash Brew ═══════════════
  function buildFlask(color) {
    const g = new THREE.Group(), geos = [], mats = [];
    const add = (geo, mat, y = 0) => { geos.push(geo); if (!mats.includes(mat)) mats.push(mat); const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
    const glass = new THREE.MeshBasicMaterial({ color: '#d8ecff', transparent: true, opacity: 0.35, depthWrite: false });
    const liquid = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    const cork = new THREE.MeshBasicMaterial({ color: '#8a5a32' });
    add(new THREE.SphereGeometry(0.2, 14, 10), glass);
    add(new THREE.SphereGeometry(0.15, 12, 8), liquid, -0.02);
    add(new THREE.CylinderGeometry(0.055, 0.07, 0.18, 10), glass, 0.24);
    add(new THREE.CylinderGeometry(0.065, 0.06, 0.08, 8), cork, 0.35);
    return { g, geos, mats };
  }
  function brew(ctx) {
    const C = CLASS_POWERS.alchemist;
    let pick = POTIONS[Math.floor(Math.random() * POTIONS.length)];
    if (potion && pick.id === potion.id) pick = POTIONS[(POTIONS.indexOf(pick) + 1) % POTIONS.length]; /* a different one each time */
    /* the fumes: you get the potion right away */
    potion = pick; potionT = C.seconds; mendT = 0;
    game.classBuff = pick.mods;
    if (pick.heal) heal?.(C.mendHeal);
    if (potionAura) potionAura.t = potionAura.life;
    potionAura = fx.aura(() => (potion ? player.pos : null), pick.color, 1.3, C.seconds, { a: 0.9, width: 0.4 });
    const pp = player.pos.clone().setY(player.pos.y + 1);
    fx.burst(pp, [pick.color, '#ffffff'], 30, 2.5, 0.25, 1.0, { up: 1.2, spread: 0.8 });
    fx.flashScreen(pick.color, 0.22, 0.6, true);
    audio.play('brewUp');
    /* the throw: a flask arcs to where you aim and smashes */
    const { at } = aimPoint(ctx, C.throwRange, 0.93);
    const f = buildFlask(pick.color);
    const from = ctx.eye.clone().addScaledVector(ctx.dir, 0.6); from.y -= 0.25;
    const side = new THREE.Vector3(-ctx.dir.z, 0, ctx.dir.x).normalize(); from.addScaledVector(side, 0.3);
    f.g.position.copy(from); scene.add(f.g);
    const dur = 0.35 + from.distanceTo(at) * 0.025;
    flasks.push({ ...f, from, to: at.clone().setY(at.y + 0.2), t: 0, dur, pick, spin: new THREE.Vector3(8 + Math.random() * 4, 3, 5) });
    audio.play('potionThrow');
    ui.toast(`🧪 ${pick.icon} Potion of ${pick.name}! (${C.seconds}s) — splash!`, pick.color);
    return pick.id;
  }
  function flaskStep(fl, dt) {
    fl.t += dt;
    const k = Math.min(1, fl.t / fl.dur);
    fl.g.position.lerpVectors(fl.from, fl.to, k); fl.g.position.y += Math.sin(k * Math.PI) * (1.2 + fl.from.distanceTo(fl.to) * 0.12);
    fl.g.rotation.x += fl.spin.x * dt; fl.g.rotation.z += fl.spin.z * dt;
    const p = fl.g.position;
    if (Math.random() < 0.8) fx.emitRaw(p.x, p.y, p.z, (Math.random() - 0.5) * 0.4, 0.4, (Math.random() - 0.5) * 0.4, fl.pick.color, 0.8, 0.16, 0.5, -0.4);
    if (k >= 1) { splash(fl); return true; }
    return false;
  }
  function splash(fl) {
    const C = CLASS_POWERS.alchemist, at = fl.to, color = fl.pick.color;
    scene.remove(fl.g); for (const g of fl.geos) g.dispose(); for (const m of fl.mats) m.dispose();
    const gy = groundY(at.x, at.y + 0.5, at.z); const gp = at.clone().setY(gy);
    fx.burst(at, [color, '#ffffff'], 55, 7, 0.22, 0.9, { up: 0.9, grav: 12, drag: 0.5 }); /* droplets */
    fx.burst(at, ['#ffffff', '#cfe8ff'], 18, 5, 0.1, 0.6, { up: 0.6, grav: 14, drag: 0.3 }); /* glass bits */
    fx.burst(gp.clone().setY(gy + 0.6), [color], 22, 1.4, 1.6, 2.6, { up: 1.2, grav: -0.5, spread: 2.5, grow: 2.2, a: 0.35 }); /* coloured vapour */
    fx.ring(gp, color, 0.3, C.splashRadius, 0.6, { width: 0.35, a: 1.2 });
    fx.ring(gp, '#ffffff', 0.3, C.splashRadius * 0.6, 0.4, { width: 0.15 });
    fx.decal(gp, C.splashRadius * 0.55, { color: '#080410', glow: color, life: 5, glowFor: 4, a: 0.55 });
    fx.light(gp.clone().setY(gy + 1.5), color, 24, 12, 0.8);
    fx.track({ life: 2.5, step(dt) { if (Math.random() < dt * 30 * fx.rate()) { const a = Math.random() * 6.283, r = Math.random() * C.splashRadius * 0.55; fx.emitRaw(gp.x + Math.cos(a) * r, gy + 0.1, gp.z + Math.sin(a) * r, 0, 0.8 + Math.random() * 0.6, 0, Math.random() < 0.3 ? '#ffffff' : color, 0.9, 0.14 + Math.random() * 0.1, 0.9, -0.5); } } }); /* bubbling puddle */
    let n = 0;
    for (const m of alive()) {
      const d = Math.hypot(m.pos.x - gp.x, m.pos.z - gp.z);
      if (d < C.splashRadius && Math.abs(m.pos.y - gy) < 4) { hurt(m, C.splashDmg * (1 - 0.35 * d / C.splashRadius)); m.stunT = Math.max(m.stunT || 0, C.splashSlow); m.stunMul = 0.3; n++; fx.burst(mid(m), [color], 8, 1.5, 0.25, 0.8, { up: 0.8 }); }
    }
    shake(0.12);
    audio.play('potionSmash', { pos: gp });
    if (n) ui.toast(`🧪 Splash hit ${n} monster${n === 1 ? '' : 's'}!`, color);
  }
  function endPotion() { potion = null; potionT = 0; game.classBuff = null; if (potionAura) { potionAura.t = potionAura.life; potionAura = null; } }
  function potionStep(dt) {
    const C = CLASS_POWERS.alchemist, c = potion.color, p = player.pos;
    /* bubbles spiralling up around you while the potion works */
    if (Math.random() < dt * 14 * fx.rate()) { const a = Math.random() * 6.283; fx.emitRaw(p.x + Math.cos(a) * 0.9, p.y + 0.1, p.z + Math.sin(a) * 0.9, -Math.sin(a) * 0.8, 1.1 + Math.random() * 0.5, Math.cos(a) * 0.8, Math.random() < 0.25 ? '#ffffff' : c, 0.8, 0.14, 1.3, 0, 0, 0.6, 2.2); }
    if (potion.heal) { mendT += dt; if (mendT >= C.mendEvery) { mendT = 0; heal?.(1); } }
  }

  // ═══════════════ the power key ═══════════════
  V.use = (power, ctx) => {
    const C = CLASS_POWERS[power], info = POWER_INFO[power];
    if (!C || !info) return false;
    if ((cds[power] || 0) > 0) { audio.play('dry'); ui.toast(`${info.icon} ${info.name} ready in ${Math.ceil(cds[power])}s`, info.color); return false; }
    cds[power] = C.cooldown;
    lastEye.copy(ctx.eye); lastDir.copy(ctx.dir);
    if (power === 'pathfinder') pathfind();
    else if (power === 'alchemist') brew(ctx);
    else if (power === 'chronist') slowTime();
    else if (power === 'beastmaster') summonWolf(ctx);
    else if (power === 'bulwark') raiseWall(ctx);
    else if (power === 'stormcaller') callStrike(ctx);
    return true;
  };
  V.update = (dt, ctx, power) => {
    if (ctx?.eye) { lastEye.copy(ctx.eye); lastDir.copy(ctx.dir); }
    for (const k in cds) {
      const was = cds[k];
      cds[k] = Math.max(0, was - dt);
      if (was > 0 && cds[k] === 0 && k === power) { const i = POWER_INFO[k]; ui.toast(`${i.icon} ${i.name} ready!`, i.color); audio.play('revealChime', { f: 1760 }); }
    }
    if (potion) { potionT -= dt; if (potionT <= 0 || power !== 'alchemist') { endPotion(); if (power === 'alchemist') ui.toast('🧪 The potion wore off', '#d09aff'); } else potionStep(dt); }
    if (wolf) { if (power !== 'beastmaster') dropWolf(true); else wolfStep(dt); }
    if (wall) wallStep(dt);
    for (let i = strikes.length - 1; i >= 0; i--) strikeStep(strikes[i], dt);
    for (let i = flasks.length - 1; i >= 0; i--) if (flaskStep(flasks[i], dt)) flasks.splice(i, 1);
    if (chrono) chronoStep(dt);
    if (scan) { if (power !== 'pathfinder') endScan(); else scanStep(dt); }
    fx.update(dt, lastEye);
  };
  /* for the HUD: { icon, name, color, p (0..1, 1 = ready), cd, active (seconds of an effect left), activeMax } */
  V.hud = (power) => {
    const i = POWER_INFO[power], C = CLASS_POWERS[power], c = cds[power] || 0;
    let active = 0, activeMax = 0, label = '';
    if (power === 'alchemist' && potion) { active = potionT; activeMax = C.seconds; label = `${potion.icon} ${potion.name}`; }
    if (power === 'beastmaster' && wolf) { active = wolf.t; activeMax = C.seconds; label = 'Wolf hunting'; }
    if (power === 'bulwark' && wall) { active = wall.t; activeMax = C.seconds; label = 'Wall up'; }
    if (power === 'chronist' && chrono) { active = C.seconds - chrono.t; activeMax = C.seconds; label = 'Time slowed'; }
    if (power === 'pathfinder' && scan) { active = scan.hold - scan.t; activeMax = C.seconds; label = 'Scanning'; }
    if (power === 'stormcaller' && strikes.length) { const s = strikes[strikes.length - 1]; if (s.hit) { active = Math.max(0, C.field - s.t); activeMax = C.field; label = 'Storm field'; } }
    return { icon: i.icon, name: i.name, color: i.color, p: 1 - c / C.cooldown, cd: c, active, activeMax, label };
  };
  /* 🕰️ monsters caught in the Time Dome take extra damage (classPowers.js folds this into monsters.dmgMul) */
  V.dmgMul = (m) => (m.chronoT > 0 ? CLASS_POWERS.chronist.dmgTaken : 1);
  V.tickMonsters = (dt) => { for (const m of monsters.list) if (m.chronoT > 0) m.chronoT -= dt; };
  V.reset = () => {
    for (const k in cds) cds[k] = 0;
    endPotion(); dropWolf(true); dropWall(true); dropChrono(); endScan();
    for (const s of strikes) endStrike(s); strikes.length = 0;
    for (const fl of flasks) { scene.remove(fl.g); for (const g of fl.geos) g.dispose(); for (const m of fl.mats) m.dispose(); } flasks.length = 0;
    fx.clear();
  };
  /* test info + a cast that ignores the cooldown (tests / pictures) */
  V.state = () => ({ cds: { ...cds }, potion: potion?.id || null, wolf: !!wolf, wall: !!wall, strike: strikes.length, chrono: !!chrono, markers: outlines.count, pings: pings.count, fx: fx.counts() });
  V.cast = (power, ctx) => { cds[power] = 0; return V.use(power, ctx); };
  return V;
}
