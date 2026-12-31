// 😱 Horror encounters. A night monster doesn't just pop in and run at you any more:
//   1. SIGNS     — far-away sounds, a subtitle hint, torches flicker, animals panic, scratch marks on your blocks
//   2. SIGHTINGS — it stands far away at the edge of the fog and watches; look too long or come close and it's gone.
//                  Quick glimpses at the edge of your view. (It shows on Security Cameras too — it's really there.)
//   3. STALKING  — closer sightings, heartbeat
//   4. CHASE     — a reveal scream, the camera turns to it, chase music... break line of sight or survive and it retreats
import * as THREE from 'three';
import { ENCOUNTERS as E, ENCOUNTER_RAMP } from './data/balance.js';
import { MONSTERS } from './data/monsters.js';
import { audio } from './audio.js';

// per-monster flavour
const FLAVOUR = {
  knocker: { hints: ['You hear knocking…', 'Knock… knock… knock…', 'Something is knocking on your blocks.'], sign: 'knock', signsMul: 1.8, sightings: 1 },
  watcher: { hints: ['You feel like you are being watched.', 'Someone is standing in the fog.'], sign: 'whisper', sightings: 5, chaseChance: 0.3 },
  mimic: { hints: ['The animals are acting strange…', 'One of the animals is staring at you.'], sign: 'panic', disguise: true },
  hollowDweller: { hints: ['Something scratches under the island…', 'Long fingers grip the edge of your island.'], sign: 'scratch', peek: true },
  staticTower: { hints: ['Your ears ring with radio static…', 'The static is getting louder.'], sign: 'static' },
  antlerfiend: { hints: ['A distant shriek echoes through the fog.', 'Clicking… somewhere out there.'], sign: 'call' },
  paleCrawler: { hints: ['Skittering… somewhere below you.'], sign: 'steps' },
  grinToon: { hints: ['Faint giggling…', 'Did someone just laugh?'], sign: 'voice' },
  fogwalker: { hints: ['The fog is getting thicker…'], sign: 'voice', fog: true },
  hornedHowler: { hints: ['A scream, very far away…'], sign: 'scream' },
  trailkeeper: { hints: ['Twigs snap behind you…', 'Footsteps follow yours.'], sign: 'steps' },
  glitch: { hints: ['Your screen flickers…', 'S̷o̷m̷e̷t̷h̷i̷n̷g̷ is wrong.'], sign: 'voice' },
  listener: { hints: ['Something is listening. Stay quiet…'], sign: 'voice' },
  copycat: { hints: ['Someone is waving at you from the fog…'], sign: 'steps', disguise: true },
  unlit: { hints: ['The torches are going out…'], sign: 'torch' },
  anomaly: { hints: ['The sky feels… wrong.'], sign: 'voice' },
  hanger: { hints: ['Something creaks above you…'], sign: 'voice' },
  // ---- v13b ----
  toonHound: { hints: ['Giggling... from a cartoon?', 'A slide whistle, somewhere in the dark.'], sign: 'voice', disguise: false },
  whistler: { hints: ['Someone is whistling.', 'The whistling stopped. Where is it?'], sign: 'voice', signsMul: 1.3 },
  harvester: { hints: ['Shhhk... shhhk... a blade being sharpened.', 'The crops are rustling.'], sign: 'voice' },
  shroud: { hints: ['It is darker than it should be.', 'Something is watching from the black.'], sign: 'torch', sightings: 3 },
  gargoyle: { hints: ['Stone grinds against stone, up high.', 'Was that statue there before?'], sign: 'voice' },
  ratMimic: { hints: ['Squeaking... lots of squeaking.', 'Just a rat. Probably.'], sign: 'voice', disguise: true },
  maskStalker: { hints: ['Someone is humming a lullaby.', 'Tap... tap... on plastic.'], sign: 'voice' },
  theDark: { hints: ['The torches flicker... and shrink.', 'The dark is getting closer.'], sign: 'torch', signsMul: 1.4 },
  // ---- v11 (the kid's monsters) ----
  windowWatcher: { hints: ['Something cracks… like knuckles.', 'Tap… tap… on the glass.', 'A face… in your window?', 'Long fingers… round the tree?'], sign: 'twitch', own: true }, /* 🪟 v49C runs its own peek → scare → charge loop (windowWatcher.js) */
  breathBehind: { hints: ['You hear breathing. Close.', 'Right… behind… you.', 'Don\'t turn around.'], sign: 'breath', behind: true, signsMul: 1.3 },
  echoSkin: { hints: ['Something is wearing… a cow?', 'Stitches creak in the dark.'], sign: 'voice' },
  parroted: { hints: ['Was that a cow?', 'Footsteps… but you are standing still.', 'A gunshot? You didn\'t shoot.'], sign: 'parrot', signsMul: 1.4 },
  timberStalker: { hints: ['The leaves are rustling. There is no wind.', 'A tree just moved.'], sign: 'rustle', tree: true },
  stoneLurker: { hints: ['THUD…', 'THUD… THUD…', 'The thuds are getting faster.'], sign: 'thud', signsMul: 1.4, sightings: 1 },
  sweepingAngel: { hints: ['Stone scrapes against stone.', 'Don\'t blink.', 'Keep it where you can see it.'], sign: 'scrape', angel: true },
  // ---- v26 ----
  bellmast: { hints: ['A bell tolls, far away.', 'Clang… clang… it is getting closer.', 'Something very tall is out in the fog.'], sign: 'bell', signsMul: 1.4, sightings: 3 },
  smudgegrin: { hints: ['Drip… drip… drip.', 'Black ink is running down your blocks.', 'Someone is giggling through their teeth.'], sign: 'voice' },
  stiltskull: { hints: ['Wood creaks somewhere out there.', 'Clack-clack-clack-clack… lots of legs.', 'Two red lights, very high up.'], sign: 'voice' },
  grinningReed: { hints: ['The tall grass moved. There is no wind.', 'Something is smiling at you.', 'Keep looking at it…'], sign: 'voice', sightings: 3 },
  manyhand: { hints: ['Tap-tap-tap… fingers on stone.', 'Lots of hands are walking under the island.'], sign: 'voice' },
  redStilt: { hints: ['Knuckles crack in the dark.', 'Something is running on all fours.'], sign: 'steps' },
  stiltRam: { hints: ['A bleat… from very far away.', 'A tall pale shape is staring at you.', 'Don\'t stare back for too long.'], sign: 'voice', sightings: 4 },
  // ---- v28 ----
  christmasHound: { hints: ['Jingle… jingle… somewhere in the dark.', 'Something is sniffing along your footprints.', 'Little coloured lights are moving out there.'], sign: 'voice' },
  santaKrampus: { hints: ['Chains drag across the ground, far away.', 'Sleigh bells… slow and heavy and wrong.', 'Something big is checking a list.'], sign: 'voice', signsMul: 1.5, sightings: 3 },
  deathGlobe: { hints: ['It is snowing… only around you.', 'A music box is playing somewhere.', 'The air turns ice cold.'], sign: 'voice' },
  bloodExpander: { hints: ['Something is squelching in the dark.', 'A soft hiss, like a balloon leaking.'], sign: 'voice' },
  // ---- v43 cartoons ----
  clipClop: { hints: ['Clip-clop… clip-clop… hoofbeats on wood.', 'A bray, somewhere out there. It sounded… happy.', 'Something tall looked over the wall.'], sign: 'voice' },
  matinee: { hints: ['A film projector is rattling. There is no projector.', 'The picture flickered. Did something move?', 'Someone is holding out a ticket in the dark.'], sign: 'voice', sightings: 3 },
  paperPete: { hints: ['Paper rustles in the wind… there is no wind.', 'Snip… snip… snip.', 'A thin line in the fog. Just a line.'], sign: 'voice' },
  inkpot: { hints: ['Drip… drip… glug.', 'Something is scratching with a pen.', 'Black ink puddles on the ground.'], sign: 'voice' },
  // ---- v52 cartoons ----
  puddlebill: { hints: ['Splish… splash… wet footsteps, coming closer.', 'A honk echoes through the fog. It sounded like laughing.', 'Webbed footprints… still wet.'], sign: 'voice' },
  understudy: { hints: ['Your footsteps echo… a little too late.', 'Something out there stopped when you stopped.', 'A glint in the fog, like a mirror.'], sign: 'voice', sightings: 3 },
  twistle: { hints: ['A little tune is playing… slightly wrong.', 'Click… click… click… something is being wound up.', 'A balloon squeaks in the dark.'], sign: 'voice', signsMul: 1.2 },
  // ---- v39 GIGANTIC ----
  mawSpinner: { hints: ['The ground shakes. Something HUGE is walking.', 'Chains rattle somewhere very high up.', 'A red light, far above the trees.'], sign: 'voice', signsMul: 1.4, sightings: 3 },
  mittMangler: { hints: ['A giggle… from very high up.', 'Something huge and white is waving at you from the fog.', 'Squeak… squeak… big rubber gloves.'], sign: 'voice', signsMul: 1.3, sightings: 3 },
  gravemaw: { hints: ['Rocks are crumbling somewhere.', 'Bones grind, far away. Something big is crawling.', 'The ground thuds… thud… thud.'], sign: 'voice', signsMul: 1.4, sightings: 3 },
  crimsonHush: { hints: ['It went very quiet.', 'Even the wind stopped.', 'A red face, very high up, in the dark.'], sign: 'voice', signsMul: 1.5, sightings: 4 },
  tallGrin: { hints: ['Two white squares, far too high up.', 'Someone is smiling at you from above the trees.', 'Black smoke drifts past… from where?'], sign: 'voice', signsMul: 1.4, sightings: 4 },
};
const rand = (a, b) => a + Math.random() * (b - a);
const pickR = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function createEncounters(deps) {
  // deps: { world, monsters, animals, player, ui, fx, scene, focus(pos), setMoodOverride(m|null), pickMonster(), spawnOpts(), torches() }
  const { world, monsters, player } = deps;
  const scratches = [];
  const glimpses = []; // half-second peeks at the edge of your view
  let scratchTex = null;
  const enc = { list: [], doneTonight: 0, targetTonight: 3, gap: 8, ambientT: 10, lastNight: -1 };

  function scratchTexture() {
    if (scratchTex) return scratchTex;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.strokeStyle = 'rgba(20,10,10,0.85)'; x.lineWidth = 3; x.lineCap = 'round';
    for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(14 + i * 11, 8 + i * 2); x.bezierCurveTo(18 + i * 11, 26, 12 + i * 11, 40, 20 + i * 11, 58 - i * 3); x.stroke(); }
    scratchTex = new THREE.CanvasTexture(c);
    return scratchTex;
  }
  // claw marks on the side of one of your blocks near you
  function scratchBlock() {
    const P = player.pos;
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(P.x + rand(-6, 6)), y = Math.floor(P.y + rand(-1, 2)), z = Math.floor(P.z + rand(-6, 6));
      if (!world.solid(x, y, z)) continue;
      for (const [dx, dz, ry] of [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]]) {
        if (world.solid(x + dx, y, z + dz)) continue;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: scratchTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        m.position.set(x + 0.5 + dx * 0.51, y + 0.5, z + 0.5 + dz * 0.51);
        m.rotation.y = ry;
        deps.scene.add(m);
        scratches.push(m);
        if (scratches.length > 14) deps.scene.remove(scratches.shift());
        audio.play('climb', { pos: m.position, vol: 0.6 });
        return;
      }
    }
  }
  function flickerTorch() {
    const ts = deps.torches();
    if (!ts.length) return;
    const t = pickR(ts);
    const f = t.userData.flame;
    let n = 0;
    const iv = setInterval(() => { f.visible = !f.visible; if (++n > 9) { clearInterval(iv); f.visible = Math.random() < 0.6; if (!f.visible) setTimeout(() => (f.visible = true), 4000); } }, 120);
  }
  const farPoint = (d = 26) => {
    // 🌍 Wild World: sounds come from behind the trees half the time
    if (deps.findTrunk && Math.random() < 0.5) { const t = deps.findTrunk(Math.max(6, d - 8), d + 6); if (t) return new THREE.Vector3(t.x + 0.5, t.y + 1, t.z + 0.5); }
    const a = Math.random() * Math.PI * 2; return new THREE.Vector3(player.pos.x + Math.cos(a) * d, player.pos.y, player.pos.z + Math.sin(a) * d);
  };
  const nearBlock = () => {
    for (let i = 0; i < 20; i++) { const x = Math.floor(player.pos.x + rand(-6, 6)), z = Math.floor(player.pos.z + rand(-6, 6)), y = Math.floor(player.pos.y) - 1; if (world.solid(x, y, z)) return new THREE.Vector3(x + 0.5, y + 1, z + 0.5); }
    return farPoint(6);
  };
  function playSign(e) {
    const F = FLAVOUR[e.id] || {};
    const s = F.sign;
    // 😱 every monster's own warning sound: always first, then now and then
    if (!e.warned || Math.random() < 0.35) { e.warned = true; audio.voice(e.id, 'warn', farPoint(rand(14, 24)), 1); if (Math.random() < 0.6) return; }
    if (s === 'knock') audio.voice('knocker', 'idle', nearBlock(), 1);
    else if (s === 'scratch') { scratchBlock(); audio.voice('hollowDweller', 'idle', farPoint(10), 0.7); }
    else if (s === 'static') { e.staticV = Math.min(0.8, (e.staticV || 0) + 0.15); monsters.extraStatic = e.staticV; }
    else if (s === 'panic') { deps.animals.panic(4); }
    else if (s === 'torch') flickerTorch();
    else if (s === 'steps') { const p = nearBlock(); for (let i = 0; i < 4; i++) setTimeout(() => audio.play('step', { pos: p, mat: 'stone', vol: 1 }), i * 380); }
    else if (s === 'scream') audio.voice(e.id, 'chase', farPoint(38), 0.6);
    else if (s === 'call') audio.voice('antlerfiend', 'idle', farPoint(34), 0.8);
    else if (s === 'twitch') { for (let i = 0; i < 3; i++) setTimeout(() => audio.play('twitch', { pos: farPoint(14) }), i * 300); }
    else if (s === 'breath') { const b = player.dir().setY(0).normalize(); audio.voice(e.id, 'idle', player.pos.clone().addScaledVector(b, -1.4).setY(player.pos.y + 1.6), 1.1); } // right BEHIND you
    else if (s === 'parrot') audio.voice('parroted', 'idle', farPoint(rand(14, 26)), 0.9);
    else if (s === 'rustle') audio.voice('timberStalker', 'idle', farPoint(18), 0.9);
    else if (s === 'thud') { // THUD... THUD.. THUD. — faster every time
      const n = 3 + Math.min(5, e.hint + Math.floor(e.t / 5)), gap = Math.max(0.28, 1.2 - e.t / Math.max(1, e.signsT));
      const p = farPoint(12).setY(player.pos.y - 3);
      for (let i = 0; i < n; i++) setTimeout(() => { audio.voice('stoneLurker', 'idle', p, 0.9); deps.shake?.(0.15); }, i * gap * 1000);
    }
    else if (s === 'scrape') audio.voice('sweepingAngel', 'idle', farPoint(16), 0.9);
    else if (s === 'bell') audio.voice('bellmast', 'warn', farPoint(rand(34, 46)), 1); // 🔔 v26 a bell, very far away
    else audio.voice(e.id, 'idle', farPoint(24), 0.8);
    // extra creepiness: sometimes torches flicker / scratches anyway
    if (Math.random() < 0.3) flickerTorch();
    if (Math.random() < 0.2) scratchBlock();
    if (Math.random() < 0.5 && e.hint < (F.hints || []).length) deps.ui.subtitle(F.hints[e.hint++]);
  }

  // where to put a sighting: somewhere you can see (in front of you, ±70°), far away, on the island edge or floating in the fog
  function sightSpot(dist, front = true) {
    const fwd = player.dir().setY(0).normalize();
    for (let i = 0; i < 40; i++) {
      const ang = (front ? rand(-1.2, 1.2) : rand(-Math.PI, Math.PI)) + Math.atan2(fwd.x, fwd.z);
      const d = dist * rand(0.85, 1.15);
      const x = player.pos.x + Math.sin(ang) * d, z = player.pos.z + Math.cos(ang) * d;
      const g = world.groundBelow(x, player.pos.y + 8, z);
      if (g !== null && Math.abs(g - player.pos.y) < 9) return new THREE.Vector3(Math.floor(x) + 0.5, g, Math.floor(z) + 0.5);
    }
    // nothing to stand on that far: it floats at the edge of the fog
    const ang = Math.atan2(fwd.x, fwd.z) + rand(-0.8, 0.8);
    return new THREE.Vector3(player.pos.x + Math.sin(ang) * dist, player.pos.y - 1, player.pos.z + Math.cos(ang) * dist);
  }
  // Hollow Dweller: just its head and fingers over the edge of your island
  function peekSpot() {
    const P = player.pos;
    for (let i = 0; i < 80; i++) {
      const x = Math.floor(P.x + rand(-14, 14)), z = Math.floor(P.z + rand(-14, 14));
      if (Math.hypot(x - P.x, z - P.z) < 6) continue;
      const y = world.groundBelow(x + 0.5, P.y + 4, z + 0.5);
      if (y === null || Math.abs(y - P.y) > 4) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (world.groundBelow(x + dx + 0.5, y + 1, z + dz + 0.5) === null) return new THREE.Vector3(x + dx + 0.5, y - 1.5, z + dz + 0.5);
    }
    return null;
  }
  // Window Watcher: beside one of your walls, peeking around the edge
  function cornerSpot(minD = 6, maxD = 20) {
    const P = player.pos;
    for (let i = 0; i < 120; i++) {
      const x = Math.floor(P.x + rand(-maxD, maxD)), z = Math.floor(P.z + rand(-maxD, maxD)), y = Math.floor(P.y) + (Math.random() < 0.5 ? 0 : 1);
      const d = Math.hypot(x + 0.5 - P.x, z + 0.5 - P.z);
      if (d < minD || d > maxD || !world.solid(x, y, z) || !world.solid(x, y - 1, z)) continue; // a wall block (2 high-ish)
      const tx = P.x - (x + 0.5), tz = P.z - (z + 0.5), tl = Math.hypot(tx, tz) || 1;
      let best = null, bestDot = 2;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const cx = x + dx, cz = z + dz;
        const g = world.groundBelow(cx + 0.5, y + 1.5, cz + 0.5);
        if (g === null || Math.abs(g - P.y) > 3 || world.solid(cx, g, cz) || world.solid(cx, g + 1, cz)) continue;
        const dot = Math.abs((dx * tx + dz * tz) / tl); // side of the wall (perpendicular to you) = peeking round the corner
        if (dot < bestDot) { bestDot = dot; best = new THREE.Vector3(cx + 0.5, g, cz + 0.5); }
      }
      if (best) return best;
    }
    return null;
  }
  // The Breath Behind: behind you, close
  function behindSpot(d) {
    const b = player.dir().setY(0).normalize().multiplyScalar(-1);
    for (let i = 0; i < 12; i++) {
      const a = Math.atan2(b.x, b.z) + rand(-0.6, 0.6), dd = d * rand(0.85, 1.15);
      const x = player.pos.x + Math.sin(a) * dd, z = player.pos.z + Math.cos(a) * dd;
      const g = world.groundBelow(x, player.pos.y + 3, z);
      if (g !== null && Math.abs(g - player.pos.y) < 3) return new THREE.Vector3(x, g, z);
    }
    return null;
  }
  function showSighting(e, dist) {
    const F = FLAVOUR[e.id] || {};
    if (e.m && e.m.alive) monsters.vanish(e.m, false);
    if (F.own && monsters.wwSpotFor) { // 🪟 v49C the Window Watcher hides at a peek spot and does the rest itself
      const probe = { model: { headY: 2.6, armLen: 2.1 }, scale: 1 };
      const spot = monsters.wwSpotFor(probe, player.pos, player.eye());
      const m = monsters.spawn(e.id, spot ? spot.feet.clone() : (sightSpot(dist) || player.pos.clone().add(new THREE.Vector3(12, 0, 0))), { ...deps.spawnOpts(), huge: false });
      m.ww = { st: spot ? 'hide' : 'seek', t: 0, hold: rand(1.5, 3.5), cd: 0, stretch: 1, spot };
      m.encounter = e; e.m = m; e.phase = 'own'; e.t = 0;
      deps.setMood('stalk');
      return;
    }
    let pos = F.peek && Math.random() < 0.75 ? peekSpot() : null;
    let perch = null;
    if (F.corner) pos = cornerSpot(Math.min(6, dist * 0.4), Math.max(10, dist));
    if (F.behind && Math.random() < 0.6) pos = behindSpot(Math.max(3, dist * 0.35));
    if (F.tree && (perch = monsters.findTreeTop(player.pos, Math.min(8, dist * 0.5), Math.max(14, dist + 6)))) pos = new THREE.Vector3(perch.x + 0.5, perch.top, perch.z + 0.5);
    // 🌳 Wild World: it peeks out from behind a tree trunk... and ducks back when you look
    let hide = null;
    if (!pos && deps.findTrunk && !F.disguise && Math.random() < 0.75) {
      const t = deps.findTrunk(Math.max(6, dist * 0.6), dist * 1.1);
      if (t) {
        const tc = new THREE.Vector3(t.x + 0.5, t.y, t.z + 0.5);
        const away = tc.clone().sub(player.pos).setY(0).normalize();
        const side = new THREE.Vector3(-away.z, 0, away.x).multiplyScalar(Math.random() < 0.5 ? 0.85 : -0.85);
        pos = tc.clone().add(side);
        hide = tc.clone().addScaledVector(away, 1.0);
      }
    }
    pos ||= sightSpot(dist);
    const m = monsters.spawn(e.id, pos, { ...deps.spawnOpts(), huge: e.huge });
    if (perch) m.perchAt = perch;
    if (hide) { m.peekAt = pos.clone(); m.hideAt = hide; m.duckT = 0; }
    m.scripted = true;
    m.encounter = e;
    if (F.disguise) { m.reveal = 0; m.scriptWalk = e.id === 'mimic'; } // looks like a cow / a waving survivor
    e.m = m;
    e.lookT = 0;
    e.sightT = rand(6, 10);
    if (Math.random() < 0.6) audio.voice(e.id, 'sighting', m.pos, 0.7);
  }
  function glimpse(e) {
    // at the edge of your view for half a second
    const fwd = player.dir().setY(0).normalize();
    const side = Math.random() < 0.5 ? -1 : 1;
    const ang = Math.atan2(fwd.x, fwd.z) + side * rand(0.9, 1.2);
    const d = rand(9, 14);
    const x = player.pos.x + Math.sin(ang) * d, z = player.pos.z + Math.cos(ang) * d;
    const g = world.groundBelow(x, player.pos.y + 6, z);
    const m = monsters.spawn(e.id, new THREE.Vector3(x, g ?? player.pos.y - 1, z), { ...deps.spawnOpts(), huge: e.huge });
    m.scripted = true;
    glimpses.push({ m, ttl: 0.45 });
  }
  function startChase(e) {
    const F = FLAVOUR[e.id] || {};
    if (F.chaseChance !== undefined && Math.random() > F.chaseChance) { // the Watcher mostly just... leaves
      if (e.m) monsters.vanish(e.m);
      audio.play('vanish', { pos: e.m?.pos || player.pos });
      e.phase = 'done';
      return;
    }
    // it appears close (or the current sighting turns), reveals and charges
    if (!e.m || !e.m.alive) showSighting(e, 9);
    const m = e.m;
    m.scripted = false;
    m.scriptWalk = false;
    m.twitchVis = false;
    m.revealing = true;
    if (e.id === 'windowWatcher') monsters.wwSpotted?.(m);
    if (e.id === 'stoneLurker') { m.buried = true; deps.fx?.burst?.(m.pos.clone().setY(m.pos.y + 0.5), ['#4c4b4e', '#2c2b2e'], 24, 4, 0.18, 0.9, 8, { spread: 1.6 }); } // dives into the ground... THUD THUD THUD
    if (m.perchAt) { /* stays on its tree until you look at it, then throws it */ }
    else if (m.pos.y < player.pos.y - 1) m.pos.y = (world.groundBelow(m.pos.x, player.pos.y + 4, m.pos.z) ?? player.pos.y); // climbs up over the edge
    audio.voice(e.id, 'reveal', m.pos, 1); // custom 'Reveal / scream' sound if you picked one
    audio.play('scream', { pos: m.pos, vol: 0.7 });
    deps.focus(m.pos);
    deps.setMood('chase');
    if (e.id === 'theDark') deps.onDark?.(m);
    deps.ui.subtitle('RUN!');
    e.phase = 'chase';
    e.t = 0;
    e.lost = 0;
    if (MONSTERS[e.id]?.pack && enc.packOk !== false) for (let i = 0; i < 2; i++) monsters.spawn(e.id, m.pos.clone().add(new THREE.Vector3(rand(-1.5, 1.5), 0, rand(-1.5, 1.5))), deps.spawnOpts());
  }

  const api = {
    get active() { return enc.list.length; },
    pendingIds: () => enc.list.filter((e) => !e.m?.alive).map((e) => e.id), /* v39: encounters whose monster hasn't come out yet */
    get unseen() { return enc.list.filter((e) => !e.m?.alive).length; }, // v19: started but its monster hasn't appeared yet (counts toward the threat budget)
    clear() {
      for (const s of scratches) deps.scene.remove(s);
      scratches.length = 0;
      for (const e of enc.list) if (e.m?.alive) monsters.vanish(e.m, false);
      for (const g of glimpses) monsters.vanish(g.m, false);
      glimpses.length = 0;
      enc.list.length = 0;
      monsters.extraStatic = 0;
      deps.setMood(null);
    },
    clearScratches() { for (const s of scratches) deps.scene.remove(s); scratches.length = 0; },
    // start one now (admin / tests)
    start(id, opts = {}) { const e = { id: id || deps.pickMonster(), phase: 'signs', t: 0, next: 1, hint: 0, sightings: 0, stalk: 0, cycle: 0 }; e.huge = opts.huge ?? (monsters.canBeHuge(e.id) && Math.random() < (opts.hugeChance ?? 0.06)); e.signsT = rand(...E.signsSeconds) * ((FLAVOUR[e.id] || {}).signsMul || 1); enc.list.push(e); return e; },
    // ctx: { night (bool), night number, blood, phase id }
    update(dt, ctx) {
      for (let i = glimpses.length - 1; i >= 0; i--) { glimpses[i].ttl -= dt; if (glimpses[i].ttl <= 0) { monsters.vanish(glimpses[i].m, false); glimpses.splice(i, 1); } }
      if (ctx.nightNo !== enc.lastNight) { enc.lastNight = ctx.nightNo; enc.doneTonight = 0; enc.targetTonight = Math.round(ENCOUNTER_RAMP[Math.min(ENCOUNTER_RAMP.length - 1, Math.max(0, ctx.nightNo))] * (ctx.blood ? (ctx.nightNo === 5 ? 1 : 1.5) : 1)); enc.gap = 6; }
      const maxAtOnce = ctx.blood ? 2 : 1;
      enc.packOk = ctx.pack;
      if (ctx.night) {
        enc.gap -= dt;
        if (enc.gap <= 0 && ctx.canStart !== false && enc.list.length < maxAtOnce && enc.doneTonight < enc.targetTonight) { enc.gap = rand(...E.gapSeconds); enc.doneTonight++; api.start(); }
      }
      // ambient creepiness between encounters
      enc.ambientT -= dt;
      if (ctx.night && enc.ambientT <= 0) {
        enc.ambientT = rand(12, 25);
        const r = Math.random();
        if (r < 0.3) { const p = nearBlock(); for (let i = 0; i < 3; i++) setTimeout(() => audio.play('step', { pos: p, mat: 'wood', vol: 0.7 }), i * 450); }
        else if (r < 0.55) audio.play('whisper', { pos: farPoint(14), vol: 0.6 });
        else if (r < 0.75) audio.voice('hanger', 'idle', farPoint(10), 0.5); // creak
        else if (r < 0.9) flickerTorch();
        else audio.play('breath', { pos: farPoint(8), vol: 0.5 });
      }
      for (const e of [...enc.list]) {
        const F = FLAVOUR[e.id] || {};
        e.t += dt;
        if (e.phase === 'signs') {
          e.next -= dt;
          if (e.next <= 0) { e.next = rand(3, 6); playSign(e); }
          if (e.t > e.signsT) { e.phase = 'sight'; e.t = 0; showSighting(e, rand(20, 28)); }
        } else if (e.phase === 'sight' || e.phase === 'stalk') {
          const m = e.m;
          if (m && m.alive) {
            // look at it too long or walk close → it's gone
            const toM = m.pos.clone().setY(m.pos.y + monsters.height(m) * 0.7).sub(player.eye());
            const lookDot = toM.clone().normalize().dot(player.dir());
            const looking = lookDot > 0.95;
            const def = MONSTERS[e.id] || {};
            // 😵 spotted twitch: it twitches until you move your camera... then it's gone (or, when stalking, it CHARGES)
            if (def.spotTwitch && looking && !e.tw && world.clearLine(player.eye(), m.pos.clone().setY(m.pos.y + monsters.height(m) * 0.7))) { e.tw = player.dir(); m.twitchVis = true; e.sightT = Math.max(e.sightT, 4); }
            if (e.tw) {
              e.sightT = Math.max(e.sightT, 1);
              if (player.dir().dot(e.tw) < Math.cos(9 * Math.PI / 180) || e.t > 60) {
                e.tw = null; m.twitchVis = false;
                if (e.phase === 'stalk') { startChase(e); continue; }
                e.lookT = 99; // → vanishes below
              } else continue;
            }
            // 🧹 Sweeping Angel: never vanishes while watched; each time you look AWAY it is closer
            if (F.angel) {
              e.sightT = Math.max(e.sightT, 2);
              if (lookDot > 0.6) { if (e.moved) audio.voice(e.id, 'idle', m.pos, 1); e.moved = false; e.away = 0; continue; }
              e.away = (e.away || 0) + dt;
              if (e.away > 0.6 && !e.moved) {
                e.moved = true;
                const P = player.pos, d = Math.hypot(m.pos.x - P.x, m.pos.z - P.z) * 0.5; // every time you look away it is MUCH closer
                if (d <= 6) { startChase(e); continue; }
                const dir = new THREE.Vector3(m.pos.x - P.x, 0, m.pos.z - P.z).normalize();
                const nx = P.x + dir.x * d, nz = P.z + dir.z * d;
                const g = world.groundBelow(nx, P.y + 4, nz);
                m.pos.set(nx, g !== null && Math.abs(g - P.y) < 6 ? g : m.pos.y, nz);
              }
              continue;
            }
            // 🌳 peeking from behind a tree: look at it and it ducks behind the trunk; look away and it peeks again
            if (m.hideAt) {
              m.duckT -= dt;
              if (looking && !m.ducked) { m.ducked = true; m.pos.copy(m.hideAt); m.duckT = 1.5 + Math.random(); audio.play('twig', { pos: m.pos, vol: 0.7 }); e.ducks = (e.ducks || 0) + 1; monsters.ducks = (monsters.ducks || 0) + 1; }
              else if (!looking && m.ducked && m.duckT <= 0 && (e.ducks || 0) < 3) { m.ducked = false; m.pos.copy(m.peekAt); }
              if (m.ducked) { e.sightT -= dt * 0.5; continue; }
            }
            if (looking) e.lookT += dt;
            e.sightT -= dt;
            const close = toM.length() < (e.phase === 'stalk' ? 6 : 10);
            if (e.lookT > 1.6 || close || e.sightT <= 0) {
              monsters.vanish(m, e.lookT > 1.6 || close);
              if (e.lookT > 1.6) audio.play('vanish', { pos: m.pos, vol: 0.6 });
              e.m = null;
              e.wait = rand(4, 8);
              if (e.phase === 'sight') e.sightings++; else e.stalk++;
              if (Math.random() < 0.5) glimpse(e);
            }
          } else {
            e.wait -= dt;
            if (e.phase === 'stalk' && Math.random() < dt * 1.2) audio.play('heartbeat');
            if (e.wait <= 0) {
              if (e.phase === 'sight' && e.sightings >= (F.sightings || E.sightings)) { e.phase = 'stalk'; deps.setMood('stalk'); }
              if (e.phase === 'stalk' && e.stalk >= E.stalkSteps) startChase(e);
              else showSighting(e, e.phase === 'stalk' ? Math.max(e.cycle > 0 ? 10 : 6, rand(9, 14) - e.stalk * 2) : rand(18, 26)); // after a retreat it never pops up right beside you
            }
          }
        } else if (e.phase === 'own') { // 🪟 v49C its own loop: done when you beat it, or after a while it leaves
          const m = e.m;
          if (!m || !m.alive) { e.phase = 'done'; continue; }
          const st = m.ww?.st;
          if (st === 'charge' && e.mood !== 'chase') { e.mood = 'chase'; deps.setMood('chase'); deps.ui.subtitle('RUN! Out of its reach!'); deps.focus(m.pos); }
          else if (st !== 'charge' && st !== 'scare' && e.mood === 'chase') { e.mood = 'stalk'; deps.setMood('stalk'); }
          if (e.t > E.chaseMaxSeconds * 4 && st !== 'charge' && st !== 'scare') { monsters.vanish(m); audio.play('vanish', { pos: m.pos }); deps.ui.subtitle('The face in the window is gone… for now.'); e.phase = 'done'; }
        } else if (e.phase === 'chase') {
          const m = e.m;
          if (!m || !m.alive) { e.phase = 'done'; continue; } // you beat it!
          const sees = world.clearLine(player.eye(), m.pos.clone().setY(m.pos.y + 1));
          e.lost = sees ? 0 : e.lost + dt;
          if (e.t > E.chaseMaxSeconds || e.lost > E.loseSightSeconds) {
            // it retreats into the dark... for now
            monsters.vanish(m);
            audio.play('vanish', { pos: m.pos });
            deps.ui.subtitle('It retreated into the dark… for now.');
            e.m = null;
            e.cycle++;
            if (e.cycle >= E.cycles) e.phase = 'done';
            else { e.phase = 'stalk'; e.stalk = 0; e.wait = rand(12, 20); deps.setMood('stalk'); }
          }
        }
        if (e.phase === 'done') {
          enc.list.splice(enc.list.indexOf(e), 1);
          if ((FLAVOUR[e.id] || {}).sign === 'static') monsters.extraStatic = 0;
          if (!enc.list.length) deps.setMood(null);
        }
      }
    },
  };
  return api;
}
