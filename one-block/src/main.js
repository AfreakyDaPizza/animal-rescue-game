// 🧱🔫 One Block Horror but Guns — main loop. Two modes: 'hub' and 'run'.
import * as THREE from 'three';
import { buildAtlas, tileTexture, setGunIcons, setArmourIcons, itemIcon } from './textures.js';
import { World } from './world.js';
import { createSky } from './daynight.js';
import { createInput } from './input.js';
import { createTouch } from './touch.js';
import { createPlayer, matOf } from './player.js';
import { createFx, createFloaters } from './fx.js';
import { createViewmodel, createGunner, gunStats, gunSlots } from './guns.js';
import { buildGunModel, applyGunEnvironment, GUN_MODEL_IDS } from './gunModels.js';
import { buildAttachment, ATTACHMENT_MODEL_IDS } from './attachmentModels.js';
import { createMonsters } from './monsters.js';
import { createAITests } from './aiTests.js'; // 🧪 v28 monster IQ tests
import { createAnimals, ANIMALS, BREED_FOOD } from './animals.js';
import { createDrops } from './drops.js';
import { createDefences } from './defences.js';
import { createHelpers, HELPER_NAMES, NAME_MAX, TEAM_NAMES } from './helpers.js';
import { createEncounters } from './encounters.js';
import { createWild, WORLD_EDGE, isGrandSeed } from './wild.js';
import { RO, updateOrigin } from './origin.js';
import { createFluids } from './fluids.js';
import { createRails } from './rails.js';
import { createVR } from './vr.js';
import { createWWTest } from './wwTest.js';
import { createVRPanels, makeVRPanelsDevHook } from './vrPanels.js';
import { createDrones, DRONES } from './drones.js';
import { createAutoMiner } from './autoMiner.js'; // ⛏️ v37
import { createWorldmender } from './worldmender.js'; // 🪄 v50
import { createStructureTool } from './structureTool.js'; // 🏗️ v49E
import { createGiantAbilities } from './giantAbilities.js'; /* 🗻 v41 gigantic boss powers */
import { createAmbush } from './ambush.js'; /* 🫣 v48 monsters sneak up on villagers */
import { createClassPowers } from './classPowers.js'; // 🧢 v27 B new class powers
import { createJournal } from './journal.js'; // 📓 v27 B Monster Journal
import { createEggIcons } from './eggIcons.js'; // 🥚 v40 spawn eggs show their creature
import { oldColKeyToNew, isOpaqueNum } from './world.js';
import { createBats } from './bats.js';
import { createGolems } from './golem.js';
import { createCinder, LAVA_Y } from './cinder.js';
import { createWeather } from './weather.js';
import { customSounds, SOUND_SLOTS } from './customSounds.js';
customSounds.loadAll();
import { createAdmin, isUnlocked as adminUnlocked } from './admin.js';
import { createInventory, HOTBAR, armourReduction } from './inventory.js';
import { buildCharacter } from './character.js';
import { renderArmourIcons } from './armourModels.js';
import { createUI, itemLine, rarityOf } from './ui.js';
import { buildHub, HUB, textSprite } from './hub.js';
import { createRange } from './range.js'; // 🎯 v31
import { createHubFights } from './hubFights.js'; /* 🥊 v51 Hub monster fights */
import { createClassPics, buildClassPanel } from './classStall.js'; // 🧢 v31
import { setHeldAtlas, buildHeldBlock, buildHeldItem } from './character.js';
import { audio } from './audio.js';
import { B, BLOCKS, BLOCK_BY_NUM } from './data/blocks.js';
import { PROFESSIONS, ITEMS, SMELT, FUEL, SMELT_SECONDS, CHEST_LOOT, CHEST_GUN_CHANCE, GUN_WEIGHTS, NIGHT_CACHE_LOOT, BLOOD_MOON_GUNS, CINDER_CHEST_LOOT, STRUCT_LOOT } from './data/items.js';
import { MONSTERS, spawnWeight } from './data/monsters.js';
import {
  DAY_SECONDS, PHASES, BLOOD_MOON_EVERY, BLOOD_MOON_MONSTER_MULT, MONSTER_CAP, MONSTER_SPAWN_MIN, MONSTER_SPAWN_MAX,
  TORCH_SAFE_RADIUS, GUARD_PERK_ARMOUR, GUARD_SKILL_COST, GUARD_PERKS, GUARD_MILESTONES, PLAYER, DIFFICULTY, GEMS, GEM_RATE, CLASSES, ONE_BLOCK_PHASES, GUARANTEED_CHEST_EVERY, PLATFORM, GUNS, MELEE, TOOL_SPEED,
  CROP_STAGE_SECONDS, SEED_DROP_CHANCE, SLEEP_MONSTER_RADIUS, PLATFORM_LIFETIME_DAYS,
  WILD_NIGHT_MOB_CAP, WILD_NIGHT_MOB_CAP_EARLY, WILD_GROUP_SPREAD, WILD_THREAT_BUDGET, WILD_THREAT_BUDGET_BLOOD, WILD_THREAT_BUDGET_EARLY, WILD_THREAT_HORROR, WILD_HORROR_MAX, WILD_HORROR_MAX_BLOOD, WILD_NIGHT_SPAWN_EVERY, WILD_NIGHT_SPAWN_RANGE, ONE_BLOCK_NIGHT_MOBS, ONE_BLOCK_NIGHT_SPAWN_EVERY,
  CHEST_CHANCE, MONSTER_START_DAY, FIRST_BLOOD_MOON_MULT, BLOCK_MOBS, ARMOUR, SAPLING_GROW_SECONDS, FLARE_SECONDS, FLARE_LIGHT_RADIUS, DEFENCE, HIRE, REINFORCER, ATTACHMENTS, ATTACH_RECIPES, KNOCKBACK,
  levelMult, monsterLevel, GIGANTIC, CARTOON, typeLevel, canEvolve, EVO, GUARD_TRAIN } from './data/balance.js';
import { END_BLOCKS, RARE_BLOCKS } from './data/blocks.js';

const META_KEY = 'one-block-meta';
const RUN_KEY = (d) => 'one-block-run-' + d; // (old: one island per difficulty — moved into "World 1")
// 🌍 world slots: several saved worlds per difficulty
const WORLDS_KEY = 'one-block-worlds';
const WORLD_KEY = (d, id) => `one-block-world-${d}-${id}`;
const SETTINGS_KEY = 'one-block-settings';
const load = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch { return def; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('save failed', e); } };

// ---------- renderer ----------
const canvas = document.createElement('canvas');
canvas.id = 'game';
document.body.prepend(canvas);
// ⌨️ default keys (change them in ⚙️ Settings → Controls)
export const DEFAULT_KEYS = { ability: 'KeyT', cameras: 'KeyM', orders: 'KeyX', inspect: 'KeyZ', forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', crouch: 'ShiftLeft', sprint: 'ControlLeft', inventory: 'KeyE', reload: 'KeyR', fireMode: 'KeyB', eat: 'KeyG', swap: 'KeyF', admin: 'ControlRight', camera: 'KeyV', help: 'KeyH', lookLeft: 'ArrowLeft', lookRight: 'ArrowRight', lookUp: 'ArrowUp', lookDown: 'ArrowDown' };
const settings = { adsSens: 0.8, sens: 0.0022, low: false, easyBridge: true, autoCrouch: true, autoStep: true, invertY: false, dragLook: false, wildDist: 4, ...load(SETTINGS_KEY, {}) };
let wild = null; // 🌍 the Wild World generator while you play one
if (settings.keys && settings.keys.eat === 'KeyF' && !settings.keys.swap) settings.keys.eat = 'KeyG'; // v12: F now swaps hands (eating is E)
settings.keys = { ...DEFAULT_KEYS, ...(settings.keys || {}) };
const KEY = settings.keys;
const input = createInput(canvas);
const touch = createTouch(input, KEY); // 📱 v19 mobile controls (off by default — Settings)
touch.setOn(settings.mobile === true);
touch.onHint = () => setTimeout(() => ui.toast('📱 Mobile controls are ON. Using a keyboard + mouse? Turn them off in ⏸ → ⚙️ Settings.', '#9fd8ff'), 0); // 🛡️ ONLY when the player turned it on (never by guessing from the device)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.autoClear = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
function applyPixelRatio() { renderer.setPixelRatio(Math.min(devicePixelRatio, settings.low ? 1 : 2)); }
applyPixelRatio();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 500);
scene.add(camera);
const atlas = buildAtlas();
setHeldAtlas(atlas);
const world = new World(scene, atlas);
const sky = createSky(scene);
const fx = createFx(scene, camera);
const floaters = createFloaters(camera);
const meta = { gems: 0, owned: ['survivor'], cls: 'survivor', ...load(META_KEY, {}) };
const cls = () => CLASSES.find((c) => c.id === meta.cls) || CLASSES[0];
// 🕳️ The Dark's effects change your mods: Weakness = less damage, Slowness = slower, Starvation = hunger drains fast
const mods = () => {
  const E = game.effects || {}, m = cls().mods, buf = game.classBuff; /* 🧪 v53 Alchemist potion = game.classBuff (multipliers) */
  if (!E.weakness && !E.slowness && !E.starvation && !buf) return m;
  const o = { ...m };
  if (buf) for (const k in buf) o[k] = (o[k] || 1) * buf[k];
  if (E.weakness) { o.gunDmg = (o.gunDmg || 1) * 0.6; o.meleeDmg = (o.meleeDmg || 1) * 0.6; }
  if (E.slowness) o.speed = (o.speed || 1) * 0.6;
  if (E.starvation) o.hunger = (o.hunger || 1) * 6;
  return o;
};
const player = createPlayer(camera, world, scene, cls().color);
player.autoStep = settings.autoStep !== false ? 1 : 0; /* 🪜 v38 PC auto step (Settings) */
// 🥽 v23 VR (Quest 2): WebXR in this same page — nothing changes on PC
renderer.xr.enabled = true;
// 🥽 v23 fix (Quest showed black): three.js binds the headset's framebuffer before each XR frame, but the game
// calls setRenderTarget(null) after drawing monitors / icons and before the main render — that drew to the hidden
// page canvas instead of the headset. While presenting, "null" now means "the headset's target".
let xrRT = null;
{
  const setRT = renderer.setRenderTarget.bind(renderer);
  renderer.setRenderTarget = (rt, ...a) => setRT(rt === null && renderer.xr.isPresenting && xrRT ? xrRT : rt, ...a);
}
const vrGrabTarget = () => { xrRT = renderer.xr.isPresenting ? renderer.getRenderTarget() : null; };
const vrSaved = {};
// 🥽 v25: VR view distance (rings of 16 blocks) + how far the fog is pushed out
const vrViewRings = () => Math.max(3, Math.min(8, Math.round(settings.vrView || 5)));
const vrFogMul = () => (vr.active ? 0.6 + vrViewRings() * 0.16 : 1); // 5 rings → fog ×1.4, 8 → ×1.9
// 🥽 v25 "everything looks glitchy": in VR the block atlas gets per-tile mipmaps (no colour bleeding between tiles) +
// anisotropy, so far blocks don't shimmer; the outline gets a thick fog-free VR version. All undone when VR ends.
let atlasMips = null;
function buildAtlasMips() {
  const src = atlas.image, out = [src], T = 16, cols = src.width / T;
  for (let size = src.width / 2, t = T / 2; size >= 1; size /= 2, t /= 2) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    if (t >= 1) { for (let i = 0; i < cols * cols; i++) { const x = i % cols, y = Math.floor(i / cols); g.drawImage(src, x * T, y * T, T, T, x * t, y * t, t, t); } }
    else g.drawImage(out[out.length - 1], 0, 0, size, size);
    out.push(c);
  }
  return out;
}
function vrLook(on) {
  try {
    if (on) { atlasMips ||= buildAtlasMips(); atlas.mipmaps = atlasMips; atlas.minFilter = THREE.NearestMipmapLinearFilter; atlas.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
    else { atlas.mipmaps = []; atlas.minFilter = THREE.NearestFilter; atlas.anisotropy = 1; }
    atlas.needsUpdate = true;
  } catch (e) { console.warn('vr atlas', e); }
  hl.visible = false; hlVR.visible = false;
}
let vrp = null; // 🥽 v23 phase 2: the VR panels (vrPanels.js), made once the UI exists
const vr = createVR({ renderer, scene, camera, player, input, KEY, world, settings,
  onStart: () => {
    input.vr = true;
    Object.assign(vrSaved, { reduceScares: settings.reduceScares, wildDist: settings.wildDist, low: settings.low });
    // comfort: gentler jump scares (monsters all still come). v25: no more view-distance cut — the VR "View distance"
    // slider (default 5 rings + fog pushed out) decides, so you see more and monsters out there are really there
    settings.reduceScares = true; settings.wildDist = vrViewRings();
    vrLook(true);
    vrSaved.monster = audio.settings.monster ?? 1.6; audio.setMonster(vrSaved.monster * 0.7); // gentler screams
    if (ui.panelOpen) ui.closePanel(true);
    renderer.setAnimationLoop((t) => frame(t));
    vrHeldRefresh();
  },
  onEnd: () => {
    input.vr = false;
    Object.assign(settings, { reduceScares: vrSaved.reduceScares, wildDist: vrSaved.wildDist, low: vrSaved.low });
    save(SETTINGS_KEY, settings); // (a setting changed in VR saved the VR-only values; put the PC ones back)
    vrLook(false);
    audio.setMonster(vrSaved.monster ?? 1.6);
    renderer.setAnimationLoop(null); requestAnimationFrame(frame);
    vrp?.hideAll();
  },
});
const enterVR = () => vr.enter().catch((e) => ui.toast('🥽 Could not start VR: ' + (e?.message || e), '#ff9a9a'));
// the item in your right hand in VR (the flat view-model can't be seen in a headset)
function vrHeldRefresh() {
  if (!vr.active || !game.inv) return;
  const h = game.inv.held, it = h && ITEMS[h.id];
  let mesh = null;
  // v24: the hands + items ride on the controller's pointing ray (-Z = where you point; the hand is just behind the ray start)
  game.vrBarrels = null;
  if (it?.gun) { const m = buildGunModel(it.gun); mesh = m.group; game.vrBarrels = m.barrels || null; mesh.scale.multiplyScalar(0.9); mesh.rotation.set(0, 0, 0); mesh.position.set(0, -0.01, 0.03); }
  else if (it) { mesh = buildHeldItem(h.id); if (mesh) { mesh.scale.multiplyScalar(0.45); mesh.rotation.set(-0.25, Math.PI / 2, 0); mesh.position.set(0, 0.03, 0); } }
  vr.setHeld(mesh); vr.holdingGun = !!it?.gun;
  // v24: the off-hand item (torch / shield / …) sits in your LEFT hand
  const o = game.inv.offhand, oit = o && ITEMS[o.id];
  let om = oit ? buildHeldItem(o.id) : null;
  if (om) {
    if (oit.shield) { om.scale.multiplyScalar(0.62); om.rotation.set(0, 0.25, 0); om.position.set(-0.03, 0.01, 0.0); }
    else { om.scale.multiplyScalar(0.45); om.rotation.set(-0.25, Math.PI / 2, 0); om.position.set(0, 0.03, 0); }
  }
  vr.setOffhand(om); vr.offhandShield = !!oit?.shield;
  vr.setJacket(cls().color);
}
// 🥽 Enter VR button (only shown when the browser can do VR)
{
  const b = document.createElement('button');
  b.id = 'vrEnter'; b.className = 'btn'; b.textContent = '🥽 Enter VR'; b.hidden = true;
  // v23 fix: on the Quest it was hidden behind other screens — now big, top-centre, above everything,
  // and shown on any headset browser even before the support check answers
  b.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483000;font-size:22px;padding:12px 26px';
  b.onclick = (e) => { e.stopPropagation(); enterVR(); };
  document.body.appendChild(b);
  const headset = /OculusBrowser|Quest|Pico/i.test(navigator.userAgent);
  if (headset || navigator.xr) b.hidden = false;
  vr.onSupported = (ok) => { b.hidden = !(ok || headset); };
  // hide it while you're in VR, show again when you come out
  renderer.xr.addEventListener?.('sessionstart', () => { b.hidden = true; });
  renderer.xr.addEventListener?.('sessionend', () => { b.hidden = false; });
}
player.sens = settings.sens;
player.adsSens = settings.adsSens;
player.keys = KEY;
player.invertY = settings.invertY;
// 🖱️ no mouse lock on this PC? drag with the mouse / trackpad to look (or use the arrow keys)
if (settings.dragLook) input.setDragMode(true);
input.onDragMode = (on, why) => {
  if (on && why !== 'setting') { ui.toast('🖱️ Mouse lock is not working here — DRAG with your mouse / trackpad to look, or use the ARROW keys.', '#ffd54a'); }
  document.body.classList.toggle('draglook', on);
};
// 🧱 Easy Bridge: walking off an edge while holding a block puts a block under your feet
player.onEdge = (before) => {
  if (game.mode !== 'run' || !game.run) return settings.autoCrouch ? 'stop' : null;
  const s = game.inv.held;
  const it = s && ITEMS[s.id];
  const b = it?.block && BLOCKS[it.block];
  if (settings.easyBridge && b && !b.torch && !b.cross && !b.use) {
    const x = Math.floor(player.pos.x), y = Math.floor(before.y) - 1, z = Math.floor(player.pos.z);
    if (!world.get(x, y, z)) {
      world.set(x, y, z, B(it.block));
      game.inv.useHeld(1);
      refillHeld(s.id);
      audio.play('place', { mat: matOf(b), pos: { x, y, z } });
      return 'placed';
    }
  }
  return settings.autoCrouch ? 'stop' : null; // out of blocks (or not holding one): stop at the edge
};
// when the hotbar stack runs out, pull more of the same block from the bag
function refillHeld(id) {
  const inv = game.inv;
  if (inv.held) return;
  for (let i = inv.slots.length - 1; i >= 0; i--) {
    const s = inv.slots[i];
    if (s && s.id === id && i !== inv.sel) { inv.slots[inv.sel] = s; inv.slots[i] = null; inv.changed(); return; }
  }
}
let lastHeldKey = null;
function hookInv() {
  { const realUse = game.inv.useHeld.bind(game.inv); game.inv.useHeld = (n) => (game.creative ? undefined : realUse(n)); } // 🎨 creative: placing / eating uses nothing up
  game.inv.onChange = () => {
    const h = game.inv.held, hk = game.inv.sel + ':' + (h?.id || '');
    if (hk !== lastHeldKey) { lastHeldKey = hk; if (game.mode === 'run') ui.showItemName(h); }
    ui.renderHotbar();
    vm.setHeld(game.inv.held);
    vrHeldRefresh();
    vm.setOffhand?.(game.inv.offhand);
    player.char.setArmour?.(game.inv.armor);
    player.char.setOffhand?.(game.inv.offhand?.id || null);
  };
}
// 🧍 player picture for the inventory (drawn once per change with the main renderer)
let previewKey = null, previewURL = null;
const previewChar = { c: null, color: null };
function renderPlayerPreview() {
  const inv = game.inv;
  const key = JSON.stringify([cls().color, inv.armor, inv.offhand?.id]);
  if (key === previewKey && previewURL) return previewURL;
  const W = 160, H = 240;
  const rt = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace });
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0x556677, 1.6));
  const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(2, 3, 4); sc.add(dl);
  if (!previewChar.c || previewChar.color !== cls().color) { previewChar.c = buildCharacter(cls().color); previewChar.color = cls().color; }
  const ch = previewChar.c;
  ch.setArmour?.(inv.armor);
  ch.setOffhand?.(inv.offhand?.id || null);
  ch.update(0, 0, 0, false);
  ch.group.rotation.y = 0.5;
  sc.add(ch.group);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 20);
  cam.position.set(0, 1.05, 4.4); cam.lookAt(0, 0.95, 0);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
  const buf = new Uint8Array(W * H * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
  renderer.setRenderTarget(null);
  rt.dispose();
  sc.remove(ch.group);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const img = cv.getContext('2d').createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  cv.getContext('2d').putImageData(img, 0, 0);
  previewKey = key; previewURL = cv.toDataURL();
  return previewURL;
}
// 🧰 ammo for reloading: your bag first, then Ammo Boxes within 6 blocks
function nearAmmoBoxes() {
  const run = game.run, out = [];
  if (!run) return out;
  for (const [k, items] of Object.entries(run.chests)) {
    const [x, y, z] = k.split(',').map(Number);
    if (world.get(x, y, z) === B('ammoBox') && Math.hypot(x + 0.5 - player.pos.x, y - player.pos.y, z + 0.5 - player.pos.z) < 6) out.push(items);
  }
  return out;
}
const ammoSource = {
  count(id) { let n = game.inv.count(id); for (const box of nearAmmoBoxes()) for (const s of box) if (s && s.id === id) n += s.n; return n; },
  remove(id, n) {
    let got = game.inv.remove(id, n);
    for (const box of nearAmmoBoxes()) for (let i = 0; i < box.length && got < n; i++) { const s = box[i]; if (s && s.id === id) { const k = Math.min(s.n, n - got); s.n -= k; got += k; if (s.n <= 0) box[i] = null; } }
    return got;
  },
};
try { applyGunEnvironment(renderer); } catch (e) { console.warn(e); }
const vm = createViewmodel(renderer, camera, cls().color);
const gunner = createGunner(vm, camera);
const monsters = createMonsters(scene, world, fx);
const animals = createAnimals(scene, world, fx);
// 💧🌋 v19 flowing water + lava (Wild World + Cinderdeep only)
const fluids = createFluids(world);
// 🛤️⚡ v20 rails, minecarts, Sparkdust signals
const rails = createRails({ world, scene, B, BLOCK_BY_NUM });
const drones = createDrones({ scene, world, monsters, fx, audio }); // 🛸 v21
{ const prevChange = world.onChange; world.onChange = (x, y, z, n, old) => { prevChange && prevChange(x, y, z, n, old); rails.touched(x, y, z, n, old); }; }
world.onColumnUnload = (cx, cz) => defences.dropColumn(cx, cz);
world.onColumn = (cx, cz, data) => { defences.scanColumn(cx, cz, data); for (let i = 0; i < data.length; i++) if (data[i] && BLOCK_BY_NUM[data[i]]?.use === 'signal' || BLOCK_BY_NUM[data[i]]?.id?.startsWith('spark') || BLOCK_BY_NUM[data[i]]?.id?.startsWith('boostRail') || BLOCK_BY_NUM[data[i]]?.id?.startsWith('pressurePlate') || BLOCK_BY_NUM[data[i]]?.id === 'signalTorch') rails.touched(cx * 16 + (i & 15), i >> 8, cz * 16 + ((i >> 4) & 15), data[i], 0); };
world.onTouch = (x, y, z) => fluids.touch(x, y, z);
// 🌋 lava glows: two warm lights follow the nearest lava; 🌿 a soft green light in Lush Caves
const lavaLights = [0, 1].map(() => { const l = new THREE.PointLight(0xff7a2a, 0, 14, 1.4); scene.add(l); return l; });
const lushLight = new THREE.AmbientLight(0x7dffb0, 0); scene.add(lushLight);
const bats = createBats(scene, world); // 🦇 v14 harmless cave bats
const golems = createGolems(scene, world, monsters, fx, audio); // 🤖 v18 village guardians
const weather = createWeather(scene); // 🌨️ v14 snowfall / ash
const drops = createDrops(scene, world);
const defences = createDefences(scene, world, monsters, fx);
const journal = createJournal({ renderer }); // 📓 v27 B
const eggIcons = createEggIcons(renderer); // 🥚 v40
journal.onGallery = (i, id) => { if (hub?.setCage) hub.setCage(i, id); ui.toast(`🏛️ ${MONSTERS[id].name} is in the Monster Gallery now`, '#c9a6ff'); }; /* 🏛️ v42 */
journal.onNew = (id) => ui.toast(`📓 New in your Monster Journal: ${MONSTERS[id].name}`, '#ffd9a0');
monsters.levelOf = (id) => (game.run ? monsterLevel(journal.data.kills[id] || 0, game.run.diff, isBlood()) : 1); /* 📈 v40: Hard starts at Lv 10, Blood Moon = Lv 100 */ // 📈 v28 monster levels
monsters.evoOf = (id) => journal.data.evo[id] || 0; /* 🧬 v46: an evolved type always spawns in its EVO form (spawn eggs too) */
journal.onEvolve = (id, evo) => ui.toast(`🧬 ${MONSTERS[id].name} EVOLVED into EVO ${evo}! From now on they come bigger, tougher and scarier`, '#e04a8a');
let lectern = null;
let hubInfo = { ads: false, isGun: false, zoom: 1, blood: false };
// 🧑‍🌾 hired villagers
const helpers = createHelpers(scene, world, {
  monsters, fx, player, animals, floaters, get ui() { return ui; },
  get game() { return game; },
  hurtMonster: (m, d) => monsters.hurt(m, d, { onKill: onMonsterKilled }),
  healPlayer: (n) => { const run = game.run; if (!run || game.dead || !Number.isFinite(n)) return; run.hp = Math.min(PLAYER.maxHp * (mods().maxHp || 1), run.hp + n); }, /* 💚 v44 Healing Barrier */
  topOfOneBlock: () => topOfOneBlock(),
  respawnAt: (p) => helperRespawnSpot(p), // v27 fix: was (0.5, top, 1.5) = next to the One Block, over the void → they fell forever
  // guards take ammo from Ammo Boxes within 8 blocks of them
  takeBoxAmmo: (pos, id, need) => {
    let got = 0;
    for (const [k, items] of Object.entries(game.run.chests)) {
      const [x, y, z] = k.split(',').map(Number);
      if (world.get(x, y, z) !== B('ammoBox') || Math.hypot(x + 0.5 - pos.x, y - pos.y, z + 0.5 - pos.z) > 8) continue;
      for (let i = 0; i < items.length && got < need; i++) { const s = items[i]; if (s && s.id === id) { const n = Math.min(s.n, need - got); s.n -= n; got += n; if (s.n <= 0) items[i] = null; } }
    }
    return got;
  },
  dropItem: (id, n, x, y, z) => dropItem(id, n, x, y, z, false),
  plantSapling: (x, y, z) => { game.run.saplings[keyOf(x, y, z)] = game.run.clock + SAPLING_GROW_SECONDS; },
  // the Miner breaks the One Block; its drops go into its chest (sink), or on top of the block
  breakOneBlock: (sink) => {
    const run = game.run;
    const cur = run.obNext;
    const target = BLOCKS[cur === 'chest' ? 'lootCrate' : cur];
    const canDrop = !needsPick(target, { id: 'stonePick' });
    game.dropSink = sink;
    try { onBlockBroken(0, 0, 0, B('oneBlock'), canDrop); } finally { game.dropSink = null; }
  },
});

// block highlight + cracks
const hl = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
hl.visible = false;
scene.add(hl);
// 🥽 v25: a thick white outline for VR (thin lines vanish in a headset), never fogged, drawn on top of the block faces
const hlVR = (() => {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false, toneMapped: false, depthWrite: false });
  const t = 0.022, L = 1.03, hh = L / 2;
  for (const ax of [0, 1, 2]) for (const a of [-hh, hh]) for (const b of [-hh, hh]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(ax === 0 ? L + t : t, ax === 1 ? L + t : t, ax === 2 ? L + t : t), m);
    if (ax === 0) box.position.set(0, a, b); else if (ax === 1) box.position.set(a, 0, b); else box.position.set(a, b, 0);
    box.renderOrder = 5; g.add(box);
  }
  g.visible = false; scene.add(g);
  return g;
})();
const crackTex = [0, 1, 2, 3, 4].map((i) => tileTexture('crack' + i));
const crack = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), new THREE.MeshBasicMaterial({ map: crackTex[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
crack.visible = false;
scene.add(crack);
// one block glow outline
const obGlow = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.03, 1.03, 1.03)), new THREE.LineBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.8, fog: false }));
scene.add(obGlow);
const torchLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffb060, 0, 11, 1.6); scene.add(l); return l; });
const flareLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff8a3a, 0, FLARE_LIGHT_RADIUS * 1.6, 1.4); scene.add(l); return l; });
const headLamp = new THREE.SpotLight(0xfff0c0, 0, 22, 0.55, 0.6, 1.2);
camera.add(headLamp); camera.add(headLamp.target); headLamp.position.set(0, 0, 0); headLamp.target.position.set(0, 0, -1);

// ---------- game object (shared with UI) ----------
const game = {
  mode: 'boot', input, meta, settings, inv: createInventory(), run: null,
  saveMeta: () => save(META_KEY, meta),
  setSetting(k, v) { if (k === 'keys') Object.assign(KEY, v); else settings[k] = v; if (k === 'autoStep' && !vr.active) player.autoStep = v ? 1 : 0; if (k === 'mobile') { touch.setOn(v); if (v) { input.unlock(); if (!settings.low) { settings.low = true; applyPixelRatio(); ui.toast('📱 Mobile controls on. Low graphics is on too, so it runs smoothly (you can change it in Settings).', '#9fd8ff'); } } } save(SETTINGS_KEY, settings); ui.setHelp?.(); if (k === 'sens') player.sens = v; if (k === 'adsSens') player.adsSens = v; if (k === 'invertY') player.invertY = v; if (k === 'dragLook') input.setDragMode(v); if (k === 'low') { applyPixelRatio(); resize(); } if (k === 'vrView' && vr.active) settings.wildDist = vrViewRings(); },
  runInfo() { const idx = worldIndex(), o = {}; for (const d of ['easy', 'hard']) o[d] = idx[d].length ? { worlds: idx[d].length } : null; return o; },
  deleteRun(d, id) { worlds.remove(d, id); },
};
const ui = createUI(game);
const range = createRange({ scene, ui, audio, fx, floaters, gunner, vm, player, input, keys: KEY, vr, game, world, camera, onFlare: (o, d) => fireFlare(o, d) }); // 🎯 v31 Hub Shooting Range
const hubFights = createHubFights({ scene, world, fx, audio, settings, camera, vr }); /* 🥊 v51 monsters fighting on little islands around the Hub (just for show) */
game.range = range;
const classPic = createClassPics(renderer); // 🧢 v31 Class Stall: a picture of you in each class jacket
game.buildClasses = (pbody) => buildClassPanel(pbody, { game, ui, audio, pic: classPic });
game.onClassChanged = (c) => { player.setJacket(c.color); handId = null; vm.setJacket(c.color); vr.setJacket?.(c.color); };
const powers = createClassPowers({ scene, player, monsters, world, ui, mods: () => mods(), drops, defences, game, input, KEY, onKill: (m) => onMonsterKilled(m), heal: (n) => { const run = game.run; if (!run || game.dead) return; run.hp = Math.min(PLAYER.maxHp * (mods().maxHp || 1), run.hp + n); }, low: () => !!settings.low /* ✨ v54c power effects: fewer particles on low graphics */ }); // 🧢 v27 B (v53: onKill + heal for the new powers)
game.buildJournal = (root, data) => journal.buildPanel(root, data);
game.renderPlayerPreview = renderPlayerPreview;
// 😱 horror encounters: signs -> sightings -> stalking -> chase
function spawnOpts() { return { hpMult: DIFFICULTY[game.run.diff].monsterHp * (1 + game.run.night * 0.05), blood: isBlood() }; }
monsters.maskColors = ['#e8b48a', cls().color]; // 🎭 the Mask Stalker paints its mask in your colours
const encounters = createEncounters({
  world, monsters, animals, player, ui, fx, scene,
  torches: () => [...world.torches.values()].filter((t) => t.userData.flame && t.position.distanceTo(player.pos) < 24),
  spawnOpts: () => ({ hpMult: DIFFICULTY[game.run.diff].monsterHp * (1 + game.run.night * 0.05), blood: isBlood() }),
  pickMonster: () => { const run = game.run, stage = run.wild ? Math.min(9, run.night) : obPhaseIndex(run.ob), pool = {}; for (const [id, m] of Object.entries(MONSTERS)) if (m.from <= Math.max(1, run.night) && !m.boss && !m.wild && (m.stageFrom ?? 0) <= stage && id !== 'hanger' && !(m.gigantic && giantBusy())) pool[id] = spawnWeight(m, isBlood()); return weighted(pool); }, /* v39: max GIGANTIC.maxAlive gigantic ones at a time */ // v28: December / Blood Moon specials
  shake: (v) => { player.shake = Math.min(1.5, player.shake + v); },
  onDark: (m) => theDarkArrives(m),
  get findTrunk() { return wild ? (a, b) => wild.findTrunk(player.pos, a, b) : null; },
  focus: (pos) => { game.focusAt = pos.clone(); game.focusT = 0.7; },
  setMood: (m) => { game.moodOverride = m; lastPhase = null; },
});
const isBlood = () => !!game.run && (game.forceBlood || (game.run.night > 0 && game.run.night % BLOOD_MOON_EVERY === 0)) && game.run.time > 0.45;
// 🎨 v16 Creative mode (admin panel): fly, no damage / hunger, instant breaking, nothing gets used up, every item.
// 💎 Gems: anything earned while Creative is on is marked as already paid, so it gives no gems.
game.creativeIgnore = true;
function creativeSettle(run) {
  if (!run || !game.creativeSnap) return;
  for (const k of Object.keys(run.stats)) run.cash[k] = (run.cash[k] || 0) + ((run.stats[k] || 0) - (game.creativeSnap[k] || 0));
  game.creativeSnap = { ...run.stats };
}
function setCreative(on) {
  if (on && !game.run) { ui.toast('🎨 Start a run first'); return; }
  if (!on) { creativeSettle(game.run); game.creativeSnap = null; } else game.creativeSnap = { ...game.run.stats };
  game.creative = on; player.creative = on; if (!on) player.flying = false;
  let el = document.getElementById('creativeBadge');
  if (!el) { el = document.createElement('div'); el.id = 'creativeBadge'; el.textContent = '🎨 CREATIVE'; document.body.appendChild(el); }
  el.hidden = !on;
  ui.toast(on ? '🎨 Creative ON — double-tap Space to fly. No gems while it is on.' : '🎨 Creative OFF', '#9ad0ff');
}
game.setCreative = setCreative;
// 🛠️ admin panel (secret button in the Hub; F8 after unlocking)
const admin = createAdmin({
  game, ui,
  giveGems: (n) => { meta.gems = Math.max(0, meta.gems + n); game.saveMeta(); ui.setGems(meta.gems); ui.toast(`💎 ${n >= 0 ? '+' : ''}${n} gems`); },
  setNextBlock: (id) => { if (!game.run) return; game.run.obNext = id; setOneBlockLook(id); },
  queueBlock: (id) => { if (!game.run) return; (game.run.obQueue ||= []).push(id); },
  clearQueue: () => { if (game.run) game.run.obQueue = []; },
  spawnMonster: (id) => { if (game.run) game.dev.spawn(id, 7); },
  giveItem: (id, n) => { game.inv.add(id, n); },
  setNight: (n) => { if (game.run) game.run.night = n; },
  setTime: (t) => { if (game.run) game.run.time = t; },
  teleport: (x, z) => wildTeleport(x, z),
  setCreative: (on) => setCreative(on), setCreativeIgnore: (on) => { game.creativeIgnore = on; },
  putInHotbar: (id) => { const it = ITEMS[id]; if (!it || !game.inv) return; const s = { id, n: it.gun ? 1 : it.stack || 64 }; if (it.gun) s.loaded = GUNS[it.gun]?.mag || 0; if (it.maxDur) s.dur = it.maxDur; game.inv.slots[game.inv.sel] = s; game.inv.changed(); ui.toast(`🎨 ${it.name}`); },
});
addEventListener('keydown', (e) => { if ((e.code === 'F8' || e.code === 'Backquote' || e.code === (KEY.admin || 'ControlRight')) && adminUnlocked() && (game.mode === 'run' || game.mode === 'hub')) { e.preventDefault(); if (ui.panelOpen) ui.closePanel(true); admin.open(); } });
hookInv();

// gun icons for the hotbar (rendered once from the real 3D models)
function makeGunIcons() {
  const W = 128, H = 64;
  const rt = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace });
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 1.8); d.position.set(1, 2, 3); s.add(d);
  const cam = new THREE.OrthographicCamera(-1, 1, 0.5, -0.5, 0.1, 10);
  const icons = {};
  const buf = new Uint8Array(W * H * 4);
  const ids = [...GUN_MODEL_IDS, ...ATTACHMENT_MODEL_IDS.map((a) => 'att:' + a)];
  for (const id0 of ids) {
    const isAtt = id0.startsWith('att:'), id = isAtt ? id0.slice(4) : id0;
    const m = isAtt ? buildAttachment(id) : buildGunModel(id);
    m.group.rotation.y = -Math.PI / 2;
    if (isAtt) m.group.rotation.x = 0.25;
    const box = new THREE.Box3().setFromObject(m.group);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    m.group.position.sub(c);
    s.add(m.group);
    const k = Math.max(size.x / 1.9, size.y / 0.95);
    cam.left = -k; cam.right = k; cam.top = k / 2; cam.bottom = -k / 2;
    cam.position.set(0, 0, 5); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(s, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const img = cv.getContext('2d').createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    cv.getContext('2d').putImageData(img, 0, 0);
    icons[id] = cv.toDataURL();
    s.remove(m.group);
  }
  renderer.setRenderTarget(null);
  setGunIcons(icons); // (attachments are drawn from their 3D models too)
}
makeGunIcons();
/* 🛡️ v45 armour icons from the 3D armour pieces */
try { setArmourIcons(renderArmourIcons(renderer, Object.keys(ITEMS).filter((id) => ITEMS[id].armour), ITEMS)); } catch (e) { console.warn('armour icons failed', e); }

// ---------- helpers ----------
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
function weighted(obj) {
  const e = Object.entries(obj);
  let t = e.reduce((s, [, w]) => s + w, 0) * Math.random();
  for (const [k, w] of e) { t -= w; if (t <= 0) return k; }
  return e[0][0];
}
const keyOf = (x, y, z) => `${x},${y},${z}`;
function phaseOf(t) { let p = PHASES[0]; for (const ph of PHASES) if (t >= ph.from) p = ph; return p; }
const obPhaseIndex = (n) => { let i = 0; ONE_BLOCK_PHASES.forEach((p, k) => { if (n >= p.at) i = k; }); return i; };
let autoMiner = null; // ⛏️ v37
function blockColors(b) {
  const map = { mossyTurf: ['#4f8a3a', '#6b4a2f'], loam: ['#6b4a2f', '#835c3b'], driftLog: ['#8a735c', '#c9ab83'], driftPlanks: ['#b38d62'], gloomleaf: ['#2f5a3c', '#40744d'], duneSand: ['#dcc58f'], frostpack: ['#eef4fa'], rimeIce: ['#9fd0ef'], voidstone: ['#221a2e', '#4b2f73'], glowshroom: ['#22b3a1'], pumpkin: ['#d9771f'] };
  return map[b.id] || ['#777', '#999', '#555'];
}
autoMiner = createAutoMiner({ scene, world, game, ui, audio, fx, input, keyOf, blockColors, matOf, player }); /* v52: player = crates next to you */
const mender = createWorldmender({ scene, world, game, ui, audio, fx, input, blockColors, matOf, player }); /* 🪄 v50 Worldmender Wand */
const structTool = createStructureTool({ scene, world, game, ui, audio, fx, input, keyOf, keys: KEY, fillLoot: (kind) => fillChest(null, rollLoot(kind === 'cinder' ? CINDER_CHEST_LOOT : STRUCT_LOOT[kind] || STRUCT_LOOT.watchtower, kind === 'cinder' ? 6 : 5)) }); /* 🏗️ v49E Creative Structure Tool */
const ambush = createAmbush({ monsters, helpers, animals, world, fx, audio, floaters, ui, player }); /* 🫣 v48 */
const giantAb = createGiantAbilities({ scene, world, game, monsters, helpers, animals, player, ui, audio, fx, floaters, settings, hurt, vr, input, KEY, spawnOpts: () => ({ hpMult: DIFFICULTY[game.run?.diff || 'easy'].monsterHp }) }); /* 🗻 v41 */

// ---------- 🏠 HUB ----------
let hub = null;
function enterHub() {
  game.mode = 'hub';
  game.dead = false; // 💀 v33: never carry "dead" into the Hub or the next world
  ui.closePanel(true);
  clearWorld();
  hub = buildHub(world, scene);
  lectern = journal.buildLectern(scene); // 📓 v27 B
  range.build(); // 🎯 v31 Shooting Range targets + board
  hubFights.build(); /* 🥊 v51 arena islands (blocks) — before world.flush */
  world.flush();
  player.teleport(...HUB.spawn);
  player.yaw = 0; player.pitch = -0.08;
  game.inv = createInventory();
  hookInv();
  vm.setHeld(null);
  ui.showHUD(false);
  ui.showHub(true);
  ui.setGems(meta.gems);
  input.wantLock = true;
  audio.setMood('hub');
  obGlow.visible = false;
}
function clearWorld() {
  audio.setAmbience(null);
  fluids.enabled = false; fluids.clear(); rails.clear(); drones.clear(); autoMiner?.clear(); mender?.clear(); structTool?.clear(); giantAb?.clear(); player.riding = null; lushLight.intensity = 0; lavaLights.forEach((l) => (l.intensity = 0));
  if (world.cols) world.disableColumns();
  wild = null;
  world.clear();
  monsters.clear();
  animals.clear();
  bats.clear(); golems.clear(); pendingSpawns.length = 0;
  stalFalls.forEach((f) => f.mesh && scene.remove(f.mesh)); stalFalls.length = 0;
  drops.clear();
  encounters?.clear();
  for (const ms of crackMeshes.values()) for (const m of ms) scene.remove(m);
  crackMeshes.clear();
  for (const f of falling) scene.remove(f.mesh);
  falling.length = 0;
  defences.clear();
  helpers.clear();
  swaps.length = 0;
  clearFlares();
  fx.clear();
  if (hub) { hub.dispose(); hub = null; }
  range.dispose(); // 🎯 v31 (also takes the range gun away)
  hubFights.clear(); /* 🥊 v51 */
  if (lectern) { lectern.dispose(); lectern = null; }
  powers.reset();
  for (const p of platformLabels) scene.remove(p);
  platformLabels.length = 0;
  if (bagMesh) { scene.remove(bagMesh); bagMesh = null; }
}
function hubUpdate(dt, t) {
  hub.update(dt, t, player.pos);
  guard('hubFights', () => hubFights.update(dt, t, player.pos)); /* 🥊 v51 */
  // portals
  for (const [d, [px, , pz]] of Object.entries(HUB.portals)) {
    if (Math.abs(player.pos.x - (px + 0.5)) < 1.6 && Math.abs(player.pos.z - (pz + 0.5)) < 0.8 && player.pos.y < 5 && !ui.panelOpen) {
      // step back out of the portal so it doesn't open again, and show the world chooser
      const back = new THREE.Vector3(HUB.spawn[0] - player.pos.x, 0, HUB.spawn[2] - player.pos.z).normalize().multiplyScalar(2.2);
      player.teleport(player.pos.x + back.x, player.pos.y, player.pos.z + back.z);
      openWorlds(d);
      return;
    }
  }
  const [sx, , sz] = HUB.stall;
  const nearStall = Math.hypot(player.pos.x - sx - 0.5, player.pos.z - sz - 0.5) < 3;
  const nearSecret = Math.hypot(player.pos.x - HUB.secret[0], player.pos.z - HUB.secret[1]) < 1.9;
  const nearBook = lectern && Math.hypot(player.pos.x - lectern.pos.x, player.pos.z - lectern.pos.z) < 2.4; // 📓 v27 B
  lectern?.update(dt);
  ui.hint(range.hint() || (nearStall ? '<kbd>E</kbd> 🧢 Class Stall' : nearBook ? '<kbd>E</kbd> 📓 Monster Journal' : nearSecret ? '<kbd>E</kbd> ?' : null));
  if (nearBook && input.pressed(KEY.inventory) && !ui.panelOpen) { audio.play('ui'); ui.openPanel('journal'); return; }
  if (nearSecret && input.pressed(KEY.inventory) && !ui.panelOpen) { audio.play('click'); admin.open(); return; }
  if (nearStall && input.pressed(KEY.inventory)) { audio.play('ui'); ui.openPanel('classes'); }
  if (player.pos.y < -20) player.teleport(...HUB.spawn);
}

// ---------- 🧱 RUN ----------
function newRun(diff, mode = 'oneblock', seed = 0, grand = false) {
  return {
    v: 1, diff, mode, seed, wild: mode === 'wild', wildV: mode === 'wild' ? 2 : undefined, grand: mode === 'wild' && grand ? true : undefined, /* 🏔️ v36 Grand Valley (only new worlds; old saves have no flag → same terrain as before) */ wkeyV: 2, night: 0, time: 0.06, ob: 0, obNext: 'mossyTurf', nextChest: GUARANTEED_CHEST_EVERY,
    stats: { blocks: 0, monsters: 0, guardians: 0, nights: 0, bosses: 0 }, cash: { blocks: 0, monsters: 0, guardians: 0, nights: 0, bosses: 0 },
    hp: PLAYER.maxHp * (mods().maxHp || 1), hunger: PLAYER.maxHunger, chests: {}, kilns: {}, platforms: [], bag: null,
    pos: [0.5, 1, 0.5], yaw: 0, world: null, inv: null, animals: [],
  };
}
// ---------- 🌍 world slots ----------
function worldIndex() {
  const idx = load(WORLDS_KEY, null) || {};
  let changed = false;
  for (const d of ['easy', 'hard']) {
    idx[d] ||= [];
    // move the old single save into "World 1" (only remove the old one when the copy really saved)
    const old = localStorage.getItem(RUN_KEY(d));
    if (old && !idx[d].some((w) => w.id === 'w1')) {
      try {
        const r = JSON.parse(old);
        r.worldId = 'w1'; r.worldName = 'World 1';
        localStorage.setItem(WORLD_KEY(d, 'w1'), JSON.stringify(r));
        if (localStorage.getItem(WORLD_KEY(d, 'w1'))) {
          localStorage.removeItem(RUN_KEY(d));
          idx[d].unshift({ id: 'w1', name: 'World 1', night: r.night || 0, stage: obPhaseIndex(r.ob || 0), blocks: r.stats?.blocks || 0, last: Date.now() });
          changed = true;
        }
      } catch (e) { console.warn('world migrate failed', e); }
    }
  }
  if (changed) save(WORLDS_KEY, idx);
  return idx;
}
const worlds = {
  list: (d, mode) => worldIndex()[d].filter((w) => !mode || (w.mode || 'oneblock') === mode).sort((a, b) => (b.last || 0) - (a.last || 0)),
  create(d, name, mode = 'oneblock', seed, grand) {
    const idx = worldIndex();
    const id = 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    seed = seed || (Math.floor(Math.random() * 2147483646) + 1);
    if (mode === 'wild') grand = grand ?? isGrandSeed(seed); else grand = undefined; // 🏔️ v36: the seed decides (admin/tests can force it)
    idx[d].push({ id, mode, seed, grand: grand || undefined, name: (name || '').trim().slice(0, 28) || `${mode === 'wild' ? 'Wild World' : 'World'} ${idx[d].filter((w) => (w.mode || 'oneblock') === mode).length + 1}`, night: 0, stage: 0, blocks: 0, last: Date.now() });
    save(WORLDS_KEY, idx);
    return id;
  },
  rename(d, id, name) { const idx = worldIndex(); const w = idx[d].find((x) => x.id === id); if (w && name.trim()) { w.name = name.trim().slice(0, 28); save(WORLDS_KEY, idx); } if (game.run?.worldId === id) game.run.worldName = w?.name; },
  remove(d, id) { const idx = worldIndex(); idx[d] = idx[d].filter((x) => x.id !== id); save(WORLDS_KEY, idx); localStorage.removeItem(WORLD_KEY(d, id)); },
  touch(run) {
    const idx = worldIndex();
    let w = idx[run.diff].find((x) => x.id === run.worldId);
    if (!w) { w = { id: run.worldId, name: run.worldName || 'World' }; idx[run.diff].push(w); }
    Object.assign(w, { night: run.night, stage: obPhaseIndex(run.ob), blocks: run.stats.blocks, last: Date.now(), mode: run.mode || 'oneblock', seed: run.seed || w.seed, biome: run.wild && wild ? wild.biomeName(player.pos.x, player.pos.z) : undefined });
    save(WORLDS_KEY, idx);
  },
};
game.worlds = worlds;
// the world chooser (portals and the Play button open it)
function openWorlds(diff, mode) {
  audio.init();
  if (diff === 'wildEasy' || diff === 'wildHard') { mode = 'wild'; diff = diff === 'wildEasy' ? 'easy' : 'hard'; }
  mode ||= 'oneblock';
  const D = DIFFICULTY[diff];
  const ago = (t) => { const s = (Date.now() - (t || 0)) / 1000; return s < 90 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };
  ui.openPanel('custom', {
    build(body) {
      const list = worlds.list(diff, mode);
      body.innerHTML = `<div class="worlds"><h2>${diff === 'easy' ? '🟢' : '🔴'} ${D.name} worlds</h2>
        <div class="wtabs"><button class="btn small ${mode === 'oneblock' ? 'on' : ''}" data-mode="oneblock">🧱 One Block</button><button class="btn small ${mode === 'wild' ? 'on' : ''}" data-mode="wild">🌍 Wild World</button></div>
        <div class="wlist">${list.length ? list.map((w) => `<div class="wrow" data-id="${w.id}"><div class="wname"><b>${w.name.replace(/</g, '&lt;')}</b><small>🌙 Night ${w.night || 0} · ${mode === 'wild' ? `${w.grand ? '🏔️ Grand Valley · ' : ''}${w.biome || '🌍 Wild World'} · seed ${w.seed}` : `🧱 ${ONE_BLOCK_PHASES[w.stage || 0]?.name || 'Forest'} · ${w.blocks || 0} blocks`} · played ${ago(w.last)}</small></div>
          <button class="btn" data-play>▶ Play</button><button class="btn small" data-ren>✏️ Rename</button><button class="btn small" data-del>🗑️ Delete</button></div>`).join('') : '<p class="mute">No worlds yet. Make one!</p>'}</div>
        <div class="wnew"><input id="wName" maxlength="28" placeholder="${mode === 'wild' ? 'Wild World' : 'World'} ${list.length + 1}">${mode === 'wild' ? '<input id="wSeed" maxlength="10" placeholder="seed (optional)" style="max-width:130px"><small id="wGrand" class="mute"></small>' : ''}<button class="btn" id="wCreate">✨ New ${mode === 'wild' ? 'Wild ' : ''}World</button></div></div>`;
      const redraw = () => openWorlds(diff, mode);
      body.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => openWorlds(diff, b.dataset.mode)));
      body.querySelector('#wSeed')?.addEventListener('keydown', (e) => e.stopPropagation());
      body.querySelector('#wSeed')?.addEventListener('input', (e) => { const sv = e.target.value.trim(); const seed = sv ? (/^\d+$/.test(sv) ? +sv : [...sv].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)) || 1 : 0; body.querySelector('#wGrand').textContent = seed && isGrandSeed(seed) ? '🏔️ Grand Valley seed!' : ''; }); // 🏔️ v36
      body.querySelector('#wCreate').onclick = () => { const sv = body.querySelector('#wSeed')?.value.trim(); const seed = sv ? (/^\d+$/.test(sv) ? +sv : [...sv].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)) || 1 : undefined; const id = worlds.create(diff, body.querySelector('#wName').value, mode, seed); ui.closePanel(true); startRun(diff, id); };
      body.querySelector('#wName').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') body.querySelector('#wCreate').click(); };
      body.querySelectorAll('.wrow').forEach((row) => {
        const id = row.dataset.id;
        row.querySelector('[data-play]').onclick = () => { ui.closePanel(true); startRun(diff, id); };
        row.querySelector('[data-ren]').onclick = () => {
          const nm = row.querySelector('.wname b');
          const inp = document.createElement('input'); inp.value = nm.textContent; inp.maxLength = 28;
          nm.replaceWith(inp); inp.focus(); inp.select();
          const done = () => { worlds.rename(diff, id, inp.value); redraw(); };
          inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') done(); if (e.key === 'Escape') redraw(); };
          inp.onblur = done;
        };
        const del = row.querySelector('[data-del]');
        del.onclick = () => {
          const n = +(del.dataset.n || 0) + 1;
          del.dataset.n = n;
          if (n === 1) { del.textContent = 'Sure?'; return; }
          if (n === 2) { del.textContent = 'Really? Click again to DELETE'; del.classList.add('danger'); return; }
          worlds.remove(diff, id); audio.play('crumble'); redraw();
        };
      });
    },
  });
}
game.openWorlds = openWorlds;
function startRun(diff, worldId) {
  game.dead = false; // 💀 v33
  if (game.creative) setCreative(false);
  game.effects = {}; game.darkT = 0; // 🕳️ a new run starts with no effects
  audio.init();
  if (!worldId) { const l = worlds.list(diff, 'oneblock'); worldId = l.length ? l[0].id : worlds.create(diff, 'World 1'); }
  const entry = worldIndex()[diff].find((w) => w.id === worldId) || {};
  ui.closePanel(true);
  ui.fade(true);
  setTimeout(() => ui.fade(false), 400);
  clearWorld();
  const saved = load(WORLD_KEY(diff, worldId), null);
  const run = saved && saved.v === 1 ? saved : newRun(diff, entry.mode || 'oneblock', entry.seed, entry.grand);
  run.worldId = worldId;
  run.worldName ||= worlds.list(diff).find((w) => w.id === worldId)?.name || 'World';
  game.run = run;
  game.mode = 'run';
  world.oneBlockPos = run.wild ? null : [0, 0, 0];
  if (run.wild) {
    // 🌍 Wild World: the world is made from the seed; only your changes are saved
    migrateWildSave(run);
    wild = makeGen(run); // 🌍 the overworld, or 🔥 the Cinderdeep if you saved while you were there
    world.enableColumns(wild.H, null, B('deepRock'));
    world.gen = wild.gen;
    world.loadDiff(run.wdiff);
    fluids.enabled = true;
    if (!run.wildSpawn) { run.wildSpawn = wild.spawnPoint(); run.pos = [...run.wildSpawn]; if (wild.grand) game.grandHello = true; }
    wild.preload(new THREE.Vector3(...run.pos), 2);
    for (let i = 0; i < 40 && world.solid(run.pos[0], run.pos[1] + 0.1, run.pos[2]); i++) run.pos[1] += 1; // never start inside a block
  } else if (run.world) world.load(run.world);
  world.loadFacing(run.facing);
  world.loadReinf(run.reinf);
  // 🔧 old saves: two door blocks on top of each other → one proper 2-high door
  { const fix = []; world.forEach((x, y, z, n) => { const d = DOORS[BLOCK_BY_NUM[n]?.id], below = doorAt(x, y - 1, z); if (d && !d[1] && below && !below[1] && below[0] === d[0]) fix.push([x, y, z, d]); }); for (const [x, y, z, d] of fix) world.set(x, y, z, B(doorId(d[0], 1, d[2]))); }
  if (!run.wild) {
    world.set(0, 0, 0, B('oneBlock'));
    setOneBlockLook(run.obNext);
    world.flush();
  }
  game.inv = createInventory(run.inv);
  hookInv();
  if (run.armour) { if (!game.inv.armor.chest) game.inv.armor.chest = { id: run.armour, n: 1 }; delete run.armour; }
  if (!run.inv && mods().startKits) game.inv.add('mendKit', mods().startKits);
  if (!run.inv) powers.startLife(game.inv); // 🔧 v27 Artificer kit
  if (!run.inv) game.inv.add('reinforcer1', 1, { dur: 64 }); // 🔩 starting kit
  player.teleport(...run.pos);
  player.yaw = run.yaw || 0; player.pitch = 0;
  player.setJacket(cls().color); vm.setJacket(cls().color);
  for (const a of run.animals || []) animals.spawn(a.id, new THREE.Vector3(...a.p), a);
  drops.load(run.drops);
  drones.load(run.drones, new THREE.Vector3(...run.pos));
  rails.load(run.carts); if (!run.wild) { rails.rescan(); defences.rescan(); }
  helpers.load(run.helpers); helpers.loadTeams(run.helperTeams); helpers.formation = run.helperFormation !== false; helpers.loadProg(run.guardProg); /* 🏅 v44 */ helpers.trainNewbies = run.guardTrain !== false; /* 🎓 v49D */ // 🏳️ v32 teams, 🪖 v34 formation
  run.cams ||= {};
  run.saplings ||= {};
  run.crops ||= {};
  run.doors ||= {};
  run.clock ||= 0;
  // 🔧 save updates: old night platforms (from before the "crumble after 2 days" rule) get their real age from the night they appeared
  if ((run.mig || 0) < 2) {
    for (const p of run.platforms) if (!p.gone && p.night !== undefined) p.born = Math.min(p.born ?? Infinity, run.stats.nights - Math.max(0, run.night - p.night));
    run.mig = 2;
  }
  for (const p of run.platforms) { if (p.gone) continue; p.born ??= run.stats.nights; addPlatformLabel(p); if (!p.cleared) spawnGuardian(p); if (run.stats.nights - p.born >= PLATFORM_LIFETIME_DAYS - 1) crackPlatform(p); }
  const oldGone = collapsePlatforms(run, true);
  if (oldGone) setTimeout(() => ui.toast(`🌑 ${oldGone} old platform${oldGone > 1 ? 's' : ''} collapsed into the void`, '#c9a6ff'), 1500);
  if (run.bag) makeBagMesh();
  ui.showHub(false);
  ui.showHUD(true);
  input.wantLock = true;
  input.lock();
  game.inv.changed();
  lastPhase = null;
  game.trail = []; game.trailId = 0; game.noise = 0; game.warp = 0; clearFlares();
  if (game.grandHello) { // 🏔️ v36: first time in a Grand Valley world
    game.grandHello = false;
    player.yaw = 0;
    setTimeout(() => { ui.banner('🏔️ GRAND VALLEY!', 'You spawned in a giant village.', 'gold'); ui.toast('🏔️ Grand Valley! You spawned in a giant village.', '#bfe8ff'); }, 900);
  } else ui.banner(run.stats.blocks ? `Welcome back!` : 'THE ONE BLOCK', run.stats.blocks ? `${DIFFICULTY[diff].name} · Night ${run.night}` : 'Break it. It gives you a new block every time.', '');
  obGlow.visible = true;
}
function setOneBlockLook(id) {
  const tiles = id === 'chest' ? BLOCKS.lootCrate.tiles : BLOCKS[id].tiles;
  world.setOneBlockLook(tiles);
}
function rollOneBlock(run) {
  if (run.obQueue?.length) return run.obQueue.shift(); // 🛠️ admin queue
  const ph = ONE_BLOCK_PHASES[obPhaseIndex(run.ob)];
  if (Math.random() < CHEST_CHANCE || run.ob + 1 >= run.nextChest) return 'chest';
  const stageI = obPhaseIndex(run.ob);
  if (stageI >= DEFENCE.rareFromStage && Math.random() < DEFENCE.rareChance) return RARE_BLOCKS[Math.floor(Math.random() * RARE_BLOCKS.length)]; // 🛡️ rare tech block!
  if (ph.weights === 'any') return END_BLOCKS[Math.floor(Math.random() * END_BLOCKS.length)];
  return weighted(ph.weights);
}

function saveRun() {
  const run = game.run;
  if (!run || game.mode !== 'run') return;
  structTool.finishNow(); /* 🏗️ v49E: a structure still being built is finished before saving */
  // 🌀 never save the twisted blocks: put them back, save, then twist again
  const twisted = swaps.map(([x, y, z]) => [x, y, z, world.get(x, y, z)]);
  unswapBlocks();
  if (run.wild) { run.wdiff = world.serializeDiff(); run.world = null; } else run.world = world.serialize();
  run.facing = world.serializeFacing();
  run.reinf = world.serializeReinf();
  for (const [x, y, z, n] of twisted) { swaps.push([x, y, z, world.get(x, y, z)]); world.set(x, y, z, n); }
  run.inv = game.inv.toJSON();
  run.pos = [player.pos.x, Math.max(player.pos.y, -5), player.pos.z];
  run.yaw = player.yaw;
  run.animals = animals.serialize();
  run.drops = drops.serialize();
  run.carts = rails.serialize();
  run.drones = drones.serialize();
  run.helpers = helpers.serialize(); run.helperTeams = helpers.serializeTeams(); run.helperFormation = helpers.formation; run.guardProg = helpers.serializeProg(); /* 🏅 v44 */ run.guardTrain = helpers.trainNewbies !== false; /* 🎓 v49D */
  save(WORLD_KEY(run.diff, run.worldId), run);
  worlds.touch(run);
}
function gemsFor(run) {
  if (game.creative) creativeSettle(run); // 🎨 nothing earned in creative counts
  const c = run.cash, s = run.stats;
  const d = { nights: s.nights - c.nights, monsters: s.monsters - c.monsters, guardians: s.guardians - c.guardians, blocks: s.blocks - c.blocks, bosses: (s.bosses || 0) - (c.bosses || 0) };
  const mg = mods().monsterGems || 1;
  const parts = [((s.cinder || 0) - (c.cinder || 0)) * 2, d.nights * GEMS.perNight, d.monsters * GEMS.perMonster * mg, d.guardians * GEMS.perGuardian, Math.floor(d.blocks / GEMS.blocksPerGem), d.bosses * GEMS.perBoss];
  const mult = DIFFICULTY[run.diff].gemMult;
  const emeralds = game.inv.count('emerald');
  return { total: Math.floor((parts.reduce((a, b) => a + b, 0) * mult + emeralds) * GEM_RATE), d, parts, mult, emeralds }; /* 💎 v53 GEM_RATE (balance.js) */
}
function openPause() {
  game.pauseAt = performance.now();
  const run = game.run;
  const g = gemsFor(run);
  ui.openPanel('pause', {
    night: run.night, diff: DIFFICULTY[run.diff].name, blocks: run.stats.blocks, gems: g.total,
    gemLines: `🌙 ${g.d.nights} nights · 👾 ${g.d.monsters} monsters · 👑 ${g.d.guardians} guardians · 🧱 ${g.d.blocks} blocks${g.mult > 1 ? ` · ×${g.mult} Hard` : ''}${g.emeralds ? ` · 💚 ${g.emeralds} emeralds` : ''}${GEM_RATE !== 1 ? ` · ×${GEM_RATE} gem rate` : ''}`,
  });
}
game.leaveRun = () => {
  const run = game.run;
  const g = gemsFor(run);
  meta.gems += g.total;
  if (g.emeralds) game.inv.remove('emerald', g.emeralds);
  run.cash = { ...run.stats };
  saveRun();
  game.saveMeta();
  audio.play('coin');
  game.run = null;
  enterHub();
  if (g.total > 0) ui.toast(`💎 +${g.total} gems!`, '#2fd6c8');
};
game.startRun = startRun;
game.onPanelClosed = (k) => {
  vm.inspect = false;
  // 🪄 v35 (kid: "once you press the x in the villager inventory in the villager tool you will go back to the main villager tool ui"):
  // a panel opened FROM the Villager Tool menu / roster goes back there when you close it (✕, Esc or E)
  const back = game.panelReturn;
  game.panelReturn = null;
  if (back && back.el === document.querySelector('#panel .pbody')?.firstElementChild && game.mode === 'run' && !game.dead) { back.fn(); return; }
  // 💀 v32 fix (kid: "i randomly pressed something when i died and i cant respawn"): another panel (admin, camera tablet …)
  // opened on top of the death screen; closing it left you dead with no Respawn button. Bring the death screen back.
  if (game.mode === 'run' && game.dead) { setTimeout(() => { if (game.dead && !ui.panelOpen) ui.openPanel('death', { by: deathBy, hard: !DIFFICULTY[game.run.diff].keepItems && game.run.bag }); }, 0); return; }
  if (game.mode === 'run' || game.mode === 'hub') { if (k !== 'death' && !vr.active) input.lock(); }
};
// 💀 v32 (kid: "press h to respawn when died"): H respawns while you're dead, whatever panel is open
// 🆘 v33: H is also the "I'm stuck" key: alive, no panel, but the game isn't taking your controls (mouse not grabbed)
// → grab the mouse again; standing inside blocks → move to a safe spot nearby.
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyH' || game.mode !== 'run' || !game.run || vr.active) return;
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (game.dead) { e.preventDefault(); e.stopPropagation(); game.respawn(); return; }
  if (ui.panelOpen) return;
  if (!input.active() && !game.forceInput) { e.preventDefault(); e.stopPropagation(); unstick(true); }
  else if (insideBlocks()) { e.preventDefault(); e.stopPropagation(); unstick(false); }
}, true);
function insideBlocks() { const P = player.pos; return world.solid(P.x, P.y + 0.3, P.z) || world.solid(P.x, P.y + 1.4, P.z); }
function unstick(grab) {
  if (insideBlocks()) { const sp = safeSpotNear(player.pos); player.teleport(sp.x, sp.y, sp.z); ui.toast('🆘 Unstuck!', '#9effc0'); }
  if (grab) { input.wantLock = true; input.lock(true); hideStuck(); }
}
// a spot near p with ground under you and 2 blocks of air (looks up first, then around); the world there gets loaded
function safeSpotNear(p) {
  if (game.run?.wild) wild?.preload(p, 1);
  const bx = Math.floor(p.x), by = Math.floor(p.y + 0.05), bz = Math.floor(p.z), top = (wild?.H || 96) - 3;
  for (let r = 0; r <= 4; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    for (let dy = 0; dy <= 24; dy++) for (const sy of dy ? [1, -1] : [1]) {
      const y = by + dy * sy;
      if (y < 1 || y > top) continue;
      if (standable(bx + dx, y, bz + dz) && !BLOCK_BY_NUM[world.get(bx + dx, y - 1, bz + dz)]?.water) return new THREE.Vector3(bx + dx + 0.5, y + 0.02, bz + dz + 0.5);
    }
  }
  return game.run?.wild ? wildSafeSpot(p.x, p.z) : new THREE.Vector3(0.5, topOfOneBlock(), 0.5);
}
// 🖱️ v33 safety net (in a world): alive, no panel open, the page has focus, but the controls have been off for 2 s (the
// mouse lock didn't come back after a respawn / a panel / alt-tab) → a "Click to play" sign. Clicking it (or anywhere on
// the game, like before) grabs the mouse; the sign lets clicks through to the buttons around it.
let stuckEl = null, offT = 0;
function hideStuck() { if (stuckEl) stuckEl.hidden = true; offT = 0; }
function showStuck() {
  if (!stuckEl) {
    stuckEl = document.createElement('div');
    stuckEl.id = 'clickToPlay';
    stuckEl.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.3);pointer-events:none;font:600 22px/1.4 Fredoka,system-ui,sans-serif;color:#fff;text-align:center';
    stuckEl.innerHTML = '<div style="pointer-events:auto;cursor:pointer;background:rgba(20,14,34,.92);border:2px solid #b48cff;border-radius:16px;padding:18px 28px;box-shadow:0 8px 30px #000a">🖱️ <b>Click to play</b><br><small style="font-size:14px;opacity:.8">(or press <b>H</b> if you are stuck)</small></div>';
    stuckEl.firstChild.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); unstick(true); });
    document.body.appendChild(stuckEl);
  }
  stuckEl.hidden = false;
}
function updateStuck(dt) {
  const play = game.mode === 'run' && !game.dead && !ui.panelOpen && !vr.active && !input.touch && !game.forceInput && document.hasFocus() && !document.hidden;
  void dt;
  if (!play || input.active()) { if (stuckEl && !stuckEl.hidden) hideStuck(); offT = 0; return; }
  const now = performance.now(); // real time (a slow PC's frames are capped, so dt would undercount)
  if (!offT) offT = now;
  if (now - offT > 2000 && (!stuckEl || stuckEl.hidden)) showStuck();
}
game.onCraft = (id) => { if (ITEMS[id].gun) ui.toast(`🔫 You made a ${ITEMS[id].name}!`); };

// ----- loot -----
function rollLoot(table, n) {
  const out = [];
  for (const [id, a, b, ch] of table) if (Math.random() < ch) out.push({ id, n: irand(a, b) });
  while (out.length > n) out.splice(Math.floor(Math.random() * out.length), 1);
  return out;
}
function fillChest(items, list) {
  const arr = Array(27).fill(null);
  const idx = [...Array(27).keys()].sort(() => Math.random() - 0.5);
  list.forEach((s, i) => { if (i < 27) arr[idx[i]] = ITEMS[s.id].gun ? { id: s.id, n: 1, loaded: GUNS[s.id].mag } : s; });
  return arr;
}
function makeChestLoot(run, night) {
  const pi = obPhaseIndex(run.ob);
  const list = rollLoot(CHEST_LOOT, 4); // fewer, better things
  if (Math.random() < CHEST_GUN_CHANCE || run.stats.chests === undefined) {
    const gun = weighted(GUN_WEIGHTS[Math.min(GUN_WEIGHTS.length - 1, pi)]);
    list.push({ id: gun, n: 1 }, { id: GUNS[gun].ammo, n: GUNS[gun].mag * 2 });
    run.stats.chests = (run.stats.chests || 0) + 1;
  }
  void night;
  return fillChest(null, list);
}

// ----- night platform -----
const platformLabels = [];
function spawnPlatform(run) {
  const a = Math.random() * Math.PI * 2;
  const d = rand(PLATFORM.distMin, PLATFORM.distMax);
  const cx = Math.round(Math.cos(a) * d), cz = Math.round(Math.sin(a) * d);
  const cy = irand(PLATFORM.heightMin, PLATFORM.heightMax);
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
    const r = Math.hypot(x, z);
    if (r > 3.3) continue;
    world.set(cx + x, cy, cz + z, B(r > 2.5 ? 'bonebrick' : 'nightstone'));
    if (r < 2.2) world.set(cx + x, cy - 1, cz + z, B('nightstone'));
    if (r < 1.2) world.set(cx + x, cy - 2, cz + z, B('voidstone'));
  }
  for (const [x, z] of [[-2, -2], [2, 2], [-2, 2], [2, -2]]) world.set(cx + x, cy + 1, cz + z, B('torch'));
  world.set(cx, cy + 1, cz, B('nightCache'));
  const pi = obPhaseIndex(run.ob);
  const gunTier = Math.min(GUN_WEIGHTS.length - 1, pi + 1 + Math.floor(run.night / 4));
  const gun = weighted(run.night % BLOOD_MOON_EVERY === 0 ? BLOOD_MOON_GUNS : GUN_WEIGHTS[gunTier]);
  const list = rollLoot(NIGHT_CACHE_LOOT, 9);
  list.unshift({ id: gun, n: 1 }, { id: GUNS[gun].ammo, n: GUNS[gun].mag * 3 });
  const key = keyOf(cx, cy + 1, cz);
  run.chests[key] = fillChest(null, list);
  const pool = Object.keys(MONSTERS).filter((m) => MONSTERS[m].from <= Math.max(2, run.night) && !MONSTERS[m].wild && !MONSTERS[m].gigantic && !['watcher', 'mimic', 'paleCrawler', 'hanger', 'copycat', 'bloodGiant', 'anomaly', 'unlit', 'trailkeeper', 'glitch', 'bellmast', 'stiltRam', 'grinningReed', 'santaKrampus', 'matinee'].includes(m)); /* v43: Mister Matinee only moves in film flickers — not a guardian */
  const safe = run.night < MONSTER_START_DAY; // 🗓️ the first nights: the platform comes with no guardian
  const p = { x: cx, y: cy + 1, z: cz, key, guardian: pool[Math.floor(Math.random() * pool.length)], cleared: safe, night: run.night, born: run.stats.nights };
  run.platforms.push(p);
  if (!safe) spawnGuardian(p);
  addPlatformLabel(p);
  return p;
}
function addPlatformLabel(p) {
  const s = textSprite(p.cleared ? `✔ Night ${p.night} Cache` : `👑 Night ${p.night} Platform`, p.cleared ? '#9effc0' : '#e0b8ff', 40);
  s.position.set(p.x + 0.5, p.y + 4.2, p.z + 0.5);
  s.userData.platform = p;
  scene.add(s);
  platformLabels.push(s);
}
function spawnGuardian(p) {
  const run = game.run;
  const D = DIFFICULTY[run.diff];
  const m = monsters.spawn(p.guardian, new THREE.Vector3(p.x + 1.5, p.y, p.z + 1.5), {
    guardian: true, scale: PLATFORM.guardianScale, hpMult: PLATFORM.guardianHpMult * D.monsterHp * (1 + run.night * 0.08), dmgMult: PLATFORM.guardianDmgMult * D.monsterDmg,
    home: new THREE.Vector3(p.x + 0.5, p.y, p.z + 0.5), platform: p,
  });
  m.reveal = 1;
  return m;
}

// ----- lost bag (Hard mode) -----
let bagMesh = null;
function makeBagMesh() {
  if (bagMesh) scene.remove(bagMesh);
  const b = game.run.bag;
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.4), new THREE.MeshLambertMaterial({ color: 0x5a3d6b, emissive: 0x2a0d3b }));
  box.position.y = 0.25;
  const lbl = textSprite('💀 Lost Bag', '#ffd0ff', 40);
  lbl.position.y = 1.2;
  g.add(box, lbl);
  g.position.set(b.x, b.y, b.z);
  scene.add(g);
  bagMesh = g;
}

// ----- respawn / death -----
function topOfOneBlock() {
  let y = 1;
  while (world.solid(0, y, 0) || world.solid(0, y + 1, 0)) y++;
  return y;
}
let deathBy = null;
function die(by) {
  const run = game.run;
  if (game.dead) return;
  game.dead = true;
  game.effects = {}; game.darkT = 0; // dying clears The Dark's effects
  audio.play('death');
  const D = DIFFICULTY[run.diff];
  const fellInVoid = player.pos.y < PLAYER.voidY + 5;
  if (!D.keepItems) {
    const items = game.inv.slots.filter(Boolean);
    if (items.length) {
      const pos = fellInVoid ? { x: 0.5, y: topOfOneBlock(), z: 0.5 } : { x: player.pos.x, y: Math.floor(player.pos.y), z: player.pos.z };
      // merge with an old bag
      const old = run.bag?.items || [];
      run.bag = { ...pos, items: [...old, ...items] };
      game.inv.clear();
      makeBagMesh();
    }
  }
  gunner.cancel();
  deathBy = by;
  ui.openPanel('death', { by, hard: !D.keepItems && run.bag });
  input.unlock();
}
game.respawn = () => {
  const run = game.run;
  if (!run || game.mode !== 'run') return;
  game.dead = false;
  if (ui.panelOpen) ui.closePanel(true); // the death screen (or anything opened on top of it)
  run.hp = PLAYER.maxHp * (mods().maxHp || 1);
  run.hunger = Math.max(run.hunger, PLAYER.maxHunger * 0.6);
  if (mods().startKits) game.inv.add('mendKit', mods().startKits);
  powers.startLife(game.inv); // 🔧 v27 Artificer kit
  // 💀 v33: a fresh life starts clean: no effects, no minecart, no half-eaten food, no "place the helper" mode
  game.effects = {}; game.darkT = 0; game.eating = null; game.placingHelper = null; game.placingReinf = null; game.reinfCorner = null; breaking = null;
  if (player.riding) { player.riding.rider = null; player.riding = null; }
  player.slow = 1; player.slowT = 0; player.knockT = 0; player.shake = 0;
  let sp = respawnPoint();
  if (run.wild) wild?.preload(sp, 1);
  if (!standable(Math.floor(sp.x), Math.floor(sp.y + 0.05), Math.floor(sp.z))) sp = safeSpotNear(sp); // never inside blocks / over nothing
  player.teleport(sp.x, sp.y, sp.z);
  helpers.callAll(player.pos, (hh) => hh.order === 'follow'); // 👣 v27: helpers that follow you come along when you respawn
  input.wantLock = true;
  if (!vr.active) input.lock(true); // the Respawn click / H press is a real user action, so the browser lets us grab the mouse
  game.hurtFlash = 0;
  offT = 0;
};
function hurt(dmg, from, m, o = {}) {
  if (vr.active && !game.god && !game.creative) { vr.buzz('left', 0.8, 120); vr.buzz('right', 0.8, 120); }
  const run = game.run;
  if (game.dead || !run || game.god || game.creative) return;
  if (!powers.hurtFilter(o)) return; // 🧨 v27 Demolitions: blasts can't hurt you
  if (m && helpers.barrierAt(player.pos)) { helpers.barrierSaved = (helpers.barrierSaved || 0) + 1; helpers.barrierXp(player.pos); return; } /* 🔵 v44 inside a Shield guard's barrier: monsters can't hurt you */
  const D = DIFFICULTY[run.diff];
  let shield = ITEMS[game.inv.offhand?.id]?.shield || 0; // 🛡️ a shield in your off-hand (always blocks a bit)
  // 🛡️ raised shield (hold right-click): blocks most of a hit from the front, and most of the push
  let raised = false;
  if (shield && isBlocking() && from) {
    const toFrom = new THREE.Vector3().subVectors(from, player.pos).setY(0).normalize(), fwd = player.dir().setY(0).normalize();
    if (toFrom.dot(fwd) > 0.2) { raised = true; shield = Math.max(shield, 0.75); o = { ...o, knock: (o.knock ?? (m?.def.knock || 1)) * 0.3 }; audio.play('hit', { pos: from }); vm.blockHit = 0.2; }
  }
  const real = m ? dmg * D.monsterDmg * (mods().armor || 1) * (1 - armourReduction(game.inv)) * (1 - shield) : dmg;
  run.hp -= real;
  game.hurtFlash = Math.min(1, (game.hurtFlash || 0) + 0.5);
  player.shake = Math.min(1.5, player.shake + 0.4);
  audio.play('hurt');
  if (from) {
    // 💥 knockback: bigger monsters push harder, a SHOVE pushes much harder, crouching takes only a little
    const big = m ? Math.min(KNOCKBACK.bigMax, Math.max(1, monsters.height(m) / 2.4)) : 0.5;
    let f = KNOCKBACK.base * (o.knock ?? (m?.def.knock || 1)) * big * (o.shove ? KNOCKBACK.shoveMul : 1);
    f = Math.min(KNOCKBACK.maxPush, f);
    if (player.crouching) f *= KNOCKBACK.crouchMul;
    const k = new THREE.Vector3().subVectors(player.pos, from).setY(0);
    if (k.lengthSq() < 1e-4) k.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    k.normalize().multiplyScalar(f);
    if (o.pull) k.negate(); // 🖤 v26 Smudgegrin: a stretchy grab pulls you TOWARD it
    player.knock(k, KNOCKBACK.up * Math.min(2, f / KNOCKBACK.base) * (player.crouching ? 0.3 : 1));
    if (o.shove) { player.shake = Math.min(1.5, player.shake + 0.6); ui.toast(player.crouching ? '💥 SHOVED! (crouching kept you steady)' : '💥 SHOVED!', '#ffb24a'); }
    if (o.thrown) { player.shake = Math.min(1.5, player.shake + 0.8); ui.toast(`🖐️ The ${m?.def.name || 'giant'} GRABBED you and THREW you!`, '#ff9a5a'); } /* v39 gigantic monsters */
  }
  if (run.hp <= 0) die(m ? m.def.name : o.by || 'a long fall'); /* v41: o.by = who did it (toon villager…) */
}

// ----- break / place / use -----
let breaking = null; // { x,y,z, t, need }
let lastPhase = null, spawnT = 3, saveT = 10;
function breakTime(b, stack) {
  if (game.creative) return { need: 0.05, canDrop: true }; // 🎨 creative: instant
  const it = stack && ITEMS[stack.id];
  let speed = 1;
  let canDrop = true;
  if (it?.tool && (it.tool === b.tool || b.tool === 'any')) speed = TOOL_SPEED[it.tier];
  // ⛏️ needs the right pickaxe: otherwise very slow and no drop
  if (needsPick(b, stack)) { speed = 0.2; canDrop = false; }
  speed *= mods().breakSpeed || 1;
  return { need: Math.max(0.05, b.hard / speed), canDrop };
}
const PICK_NAMES = ['', 'Wood', 'Stone', 'Iron', 'Gunmetal'];
function needsPick(b, stack) {
  if (!b.tier) return null;
  const it = stack && ITEMS[stack.id];
  if (it?.tool === 'pick' && it.tierNum >= b.tier) return null;
  return PICK_NAMES[b.tier] + ' Pickaxe';
}
// where a dropped item appears: on top of the One Block (so it never falls off), or in the broken block's spot
function dropAt(x, y, z, isOne) {
  if (isOne) return { pos: new THREE.Vector3(0.5, topOfOneBlock() + 0.05, 0.5), vel: new THREE.Vector3((Math.random() - 0.5) * 0.3, 2.5, (Math.random() - 0.5) * 0.3) };
  return { pos: new THREE.Vector3(x + 0.5, y + 0.3, z + 0.5), vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 2.5, (Math.random() - 0.5) * 0.8) };
}
function dropItem(id, n, x, y, z, isOne, extra) {
  if (game.dropSink && game.dropSink(id, n, extra)) return; // a hired Miner puts it in its chest
  const a = dropAt(x, y, z, isOne);
  drops.spawn(id, n, a.pos, a.vel, extra);
}
// 🚪 two-high doors: which family / top half / open
const DOORS = { woodDoor: ['wood', 0, 0], woodDoorOpen: ['wood', 0, 1], woodDoorUp: ['wood', 1, 0], woodDoorUpOpen: ['wood', 1, 1], keypadDoor: ['key', 0, 0], keypadDoorOpen: ['key', 0, 1], keypadDoorUp: ['key', 1, 0], keypadDoorUpOpen: ['key', 1, 1] };
const doorId = (fam, up, open) => (fam === 'wood' ? 'woodDoor' : 'keypadDoor') + (up ? 'Up' : '') + (open ? 'Open' : '');
const doorAt = (x, y, z) => DOORS[BLOCK_BY_NUM[world.get(x, y, z)]?.id];
function doorBase(x, y, z) { const d = doorAt(x, y, z); return d && d[1] ? { x, y: y - 1, z } : { x, y, z }; }
function setDoor(x, y, z, open) {
  const bs = doorBase(x, y, z), d = doorAt(bs.x, bs.y, bs.z);
  if (!d) return;
  world.set(bs.x, bs.y, bs.z, B(doorId(d[0], 0, open)));
  const u = doorAt(bs.x, bs.y + 1, bs.z);
  if (u && u[0] === d[0]) world.set(bs.x, bs.y + 1, bs.z, B(doorId(d[0], 1, open)));
}
game.setDoor = setDoor;
function onBlockBroken(x, y, z, num, canDrop) {
  const run = game.run;
  num = swappedOriginal(x, y, z) || num;
  const b = BLOCK_BY_NUM[num];
  // breaking either half of a door removes the other half too (you get ONE door back)
  const dInfo = DOORS[b?.id];
  if (dInfo) {
    const oy = dInfo[1] ? y - 1 : y + 1, o = doorAt(x, oy, z);
    if (o && o[0] === dInfo[0] && o[1] !== dInfo[1]) world.set(x, oy, z, 0);
    delete run.doors[keyOf(x, Math.min(y, oy), z)];
  }
  const isOne = num === B('oneBlock');
  let dropId = null;
  if (isOne) {
    const cur = run.obNext;
    const cb = BLOCKS[cur === 'chest' ? 'lootCrate' : cur];
    dropId = cur === 'chest' ? null : cb.drop;
    fx.blockBreak(x, y, z, blockColors(cb));
    audio.play('break', { mat: matOf(cb), pos: { x, y, z } });
    if (cur === 'chest') {
      // chest pops out on top of the one block
      let cy = y + 1;
      while (world.get(x, cy, z) && cy < y + 6) cy++;
      if (!world.get(x, cy, z)) {
        world.set(x, cy, z, B('lootCrate'));
        run.chests[keyOf(x, cy, z)] = makeChestLoot(run);
        ui.toast('📦 A Loot Crate popped out!', '#ffd54a');
        audio.play('chest');
      }
      run.nextChest = run.ob + 1 + GUARANTEED_CHEST_EVERY;
    } else if (cb.drop === 'loam' && cur === 'mossyTurf') dropId = 'mossyTurf';
    if (cb.id === 'gloomleaf' && Math.random() < 0.4) dropItem('duskberry', 1, x, y, z, true);
    if (cb.id === 'gloomleaf' && Math.random() < 0.2) dropItem('sapling', 1, x, y, z, true);
    const before = obPhaseIndex(run.ob);
    run.ob++;
    const after = obPhaseIndex(run.ob);
    if (after !== before) { ui.banner(`NEW PHASE: ${ONE_BLOCK_PHASES[after].name.toUpperCase()}`, 'The One Block feels different...', 'phase'); audio.play('levelUp'); }
    run.obNext = rollOneBlock(run);
    setOneBlockLook(run.obNext);
    world.set(0, 0, 0, B('oneBlock'));
    world.markDirty(0, 0, 0);
    if (mods().bonusBlock && dropId && canDrop && Math.random() < mods().bonusBlock) dropItem(dropId, 1, x, y, z, true);
    if (before === 0 && Math.random() < SEED_DROP_CHANCE) dropItem(['wheatSeeds', 'carrot', 'potato', 'pumpkinSeeds'][irand(0, 3)], 1, x, y, z, true); // 🌱 Forest seeds
    // 🐾 mobs can pop out of the One Block
    const popAt = new THREE.Vector3(0.5, topOfOneBlock(), 0.5);
    if (after <= 1 && Math.random() < (after === 0 ? BLOCK_MOBS.animal * 2 : BLOCK_MOBS.animal) && animals.list.length < 6) {
      const id = ['cow', 'sheep', 'hen', 'pig'][irand(0, 3)];
      animals.spawn(id, popAt);
      ui.toast(`🐾 A ${ANIMALS[id].name} popped out! Press E next to it.`);
    } else if (Math.random() < BLOCK_MOBS.villager && animals.list.filter((a) => a.id === 'villager').length < 3) {
      animals.spawn('villager', popAt);
      ui.toast('🧑‍🌾 A Villager popped out! Press E to trade emeralds.', '#2fd66d');
      audio.play('hmm');
    } else if (after >= 1 && Math.random() < BLOCK_MOBS.monster) {
      const pool = Object.keys(MONSTERS).filter((k) => MONSTERS[k].from <= Math.max(2, run.night + 1) && !['watcher', 'hanger', 'bloodGiant', 'anomaly'].includes(k));
      const id = pool[irand(0, pool.length - 1)];
      audio.voice(id, 'warn', popAt, 1);
      monsters.spawn(id, popAt.clone().add(new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1))), { hpMult: DIFFICULTY[run.diff].monsterHp });
      ui.banner('SURPRISE!', `${MONSTERS[id].name} crawled out of the block!`, 'blood');
      audio.play('reveal', { pos: popAt });
    }
  } else {
    fx.blockBreak(x, y, z, blockColors(b));
    audio.play('break', { mat: matOf(b), pos: { x, y, z } });
    dropId = b.drop;
    if (b.id === 'mossyTurf') dropId = 'mossyTurf';
    if (b.id === 'toonGlitch') dropId = giantAb.unInfect(x, y, z); /* 🗻 v41: gives back the block it ate */
    if (b.id === 'gloomleaf') { dropId = Math.random() < 0.5 ? 'gloomleaf' : Math.random() < 0.5 ? 'duskberry' : null; if (Math.random() < 0.2) dropItem('sapling', 1, x, y, z, false); }
    if ((b.id === 'gloomleaf' || b.id === 'mossyTurf' || b.id === 'tallGrass') && Math.random() < SEED_DROP_CHANCE) dropItem('wheatSeeds', 1, x, y, z, false); // v20: tall grass gives seeds too
    // 🌾 crops: ready = produce + seeds, not ready = your seed back
    if (b.crop) { for (const [id, n] of cropDrops(b)) dropItem(id, n, x, y, z, false); delete run.crops[keyOf(x, y, z)]; }
    if (b.id === 'farmland' && BLOCK_BY_NUM[world.get(x, y + 1, z)]?.crop) { const cb = BLOCK_BY_NUM[world.get(x, y + 1, z)]; for (const [id, n] of cropDrops(cb)) dropItem(id, n, x, y + 1, z, false); world.set(x, y + 1, z, 0); }
    // 🛏️ beds are 2 blocks: break the other half too
    if (b.id === 'bedFoot' || b.id === 'bedHead') { breakBedPartner(x, y, z, b.id); if (b.id === 'bedHead') dropItem('bed', 1, x, y, z, false); }
    const k = keyOf(x, y, z);
    if (run.chests[k]) { for (const s of run.chests[k]) if (s) dropItem(s.id, s.n, x, y, z, false, s.loaded !== undefined ? { loaded: s.loaded } : undefined); delete run.chests[k]; }
    if (run.kilns[k]) { const kk = run.kilns[k]; for (const s of [kk.in, kk.fuel, kk.out]) if (s) dropItem(s.id, s.n, x, y, z, false); delete run.kilns[k]; }
    delete run.saplings[k];
    delete run.doors[k];
    world.set(x, y, z, 0);
  }
  run.stats.blocks++;
  game.noise = Math.min(1, (game.noise || 0) + 0.12); // 👂 mining is noisy
  if (dropId && canDrop) dropItem(dropId, 1, x, y, z, isOne);
}

function tryUse(hit) {
  const run = game.run;
  const b = BLOCK_BY_NUM[hit.num];
  if (!b.use) return false;
  const k = keyOf(hit.x, hit.y, hit.z);
  if (b.use === 'signal') { if (rails.use(hit.x, hit.y, hit.z)) audio.play('click'); return true; } // ⚡ v20 lever / button
  if (b.use === 'chest') {
    if (b.id === 'nightCache') {
      const p = run.platforms.find((pp) => pp.key === k);
      if (p && !p.cleared) { ui.toast('👑 Defeat the guardian first!', '#b366ff'); audio.play('guardian'); return true; }
    }
    if (b.id === 'ruinChest' && !run.chests[k]) { const st = wild?.structureAt?.(hit.x, hit.z); run.chests[k] = fillChest(null, rollLoot(STRUCT_LOOT[wild?.chestKindAt?.(hit.x, hit.y, hit.z) || st?.type] || STRUCT_LOOT.watchtower, 5)); } // 🏘️ structure loot
    if (b.id === 'cinderChest' && !run.chests[k]) run.chests[k] = fillChest(null, rollLoot(CINDER_CHEST_LOOT, 6)); // 🏰 fortress loot
    run.chests[k] ||= Array(27).fill(null);
    audio.play('chest');
    ui.openPanel('chest', { items: run.chests[k], title: b.id === 'nightCache' ? '🌙 Night Cache' : b.id === 'cinderChest' ? '🏰 Fortress Chest' : b.id === 'ruinChest' ? '🗝️ Old Chest' : '📦 Loot Crate' });
  } else if (b.use === 'craft') { audio.play('ui'); ui.openPanel('craft'); }
  else if (b.use === 'monitor') { openMonitor(); }
  else if (b.use === 'bed') { useBed(hit); }
  else if (b.use === 'door') {
    // 🚪 wooden door: open / close (both halves together)
    const open = !DOORS[b.id]?.[2];
    setDoor(hit.x, hit.y, hit.z, open);
    audio.play(open ? 'magOut' : 'magIn');
  }
  else if (b.use === 'attach') { openAttach(true); }
  else if (b.use === 'ammobox') { run.chests[k] ||= Array(18).fill(null); audio.play('chest'); ui.openPanel('chest', { items: run.chests[k], title: '🧰 Ammo Box — stores ammo only', accept: (id) => !!ITEMS[id]?.ammo, maxStack: 999 }); }
  else if (b.use === 'defence') { audio.play('ui'); ui.openPanel('defence'); }
  else if (b.use === 'sentry') { run.chests[k] ||= Array(9).fill(null); audio.play('chest'); ui.openPanel('chest', { items: run.chests[k], title: '🔫 Sentry ammo box (9mm / 5.56 / 7.62)' }); }
  else if (b.use === 'keypad') {
    if (DOORS[b.id]?.[2]) { setDoor(hit.x, hit.y, hit.z, false); audio.play('magIn'); return true; }
    const base = doorBase(hit.x, hit.y, hit.z);
    const bk = keyOf(base.x, base.y, base.z);
    const door = run.doors[bk] || run.doors[k];
    if (!door) ui.openPanel('keypad', { mode: 'set', done: (code) => { run.doors[bk] = { code, openUntil: 0 }; ui.toast(`🔢 Code set: ${code}`); } });
    else ui.openPanel('keypad', { mode: 'enter', done: (code) => {
      if (code === door.code) {
        // open the whole door (both halves)
        run.doors[bk] = { ...door, openUntil: run.clock + DEFENCE.doorOpenSeconds };
        setDoor(base.x, base.y, base.z, true);
        audio.play('coin');
      }
      else { audio.play('dry'); ui.toast('❌ Wrong code'); }
    } });
  }
  else if (b.use === 'gunsmith') { audio.play('ui'); ui.openPanel('gunsmith'); }
  else if (b.use === 'ammo') { audio.play('ui'); ui.openPanel('ammo'); }
  else if (b.use === 'kiln') { run.kilns[k] ||= { in: null, fuel: null, out: null, prog: 0, burn: 0 }; audio.play('ui'); ui.openPanel('kiln', { kiln: run.kilns[k] }); }
  return true;
}
// 🫳 Q drops 1 of what you hold (Ctrl+Q the whole stack); it flies forward and can be picked up again after ~1.5 s
const keyName = (code) => (code || '').replace(/^Key/, '').replace(/^Digit/, '');
function throwStack(stack, all) {
  if (!stack) return false;
  const n = all ? stack.n : 1;
  const extra = stack.loaded !== undefined || stack.att ? { loaded: stack.loaded, att: stack.att } : undefined;
  const dir = player.dir();
  const pos = player.eye().addScaledVector(dir, 0.6).add(new THREE.Vector3(0, -0.3, 0));
  const d = drops.spawn(stack.id, n, pos, dir.multiplyScalar(6).add(new THREE.Vector3(0, 2, 0)), extra);
  if (d) d.pickDelay = 1.5;
  audio.play('swing');
  return n;
}
function dropHeld(all) {
  const s = game.inv.held;
  if (!s) return;
  const n = throwStack(s, all);
  game.inv.useHeld(n);
}
game.dropStack = (stack) => throwStack(stack, true);
// 🎒 give an item; if the bag is full the rest lands on the ground next to you (never lost)
game.give = (id, n = 1, extra) => {
  const left = game.inv.add(id, n, extra);
  if (left > 0 && game.mode === 'run') {
    const d = drops.spawn(id, left, player.pos.clone().setY(player.pos.y + 0.8), new THREE.Vector3((Math.random() - 0.5) * 1.5, 2.5, (Math.random() - 0.5) * 1.5), extra);
    if (d) d.pickDelay = 1.5;
    ui.toast('🎒 Bag full — it is on the ground', '#ffb36b');
  }
  return 0;
}; // from the inventory (dragged outside the panel)
// 🍖 eating takes a moment: munch, crumbs, then it fills you up
function startEating(off = false) {
  const s = off ? game.inv.offhand : game.inv.held, it = s && ITEMS[s.id];
  if (!it || game.eating) return;
  if (it.food && game.run.hunger >= PLAYER.maxHunger) { ui.toast('Not hungry'); return; }
  game.eating = { id: s.id, sel: game.inv.sel, t: 0, dur: 0.9, munch: 0, off };
}
function updateEating(dt) {
  const e = game.eating;
  if (!e) return;
  const s = e.off ? game.inv.offhand : game.inv.held;
  if (!s || s.id !== e.id || (!e.off && game.inv.sel !== e.sel) || ui.panelOpen) { game.eating = null; return; } // switched item: stop
  e.t += dt;
  e.munch -= dt;
  vm.eatT = 0.3; // the held food bobs up to your mouth
  if (e.munch <= 0) {
    e.munch = 0.22;
    audio.play('eat');
    const at = player.eye().addScaledVector(player.dir(), 0.5).add(new THREE.Vector3(0, -0.25, 0));
    const c = ITEMS[e.id].color || '#c98a4a';
    fx.burst(at, [c, '#e8c07a', '#8a5a2a'], 5, 1.2, 0.04, 0.4, 6, { spread: 0.15 });
    player.swing = Math.max(player.swing, 0.5); vm.swing();
  }
  if (e.t >= e.dur) {
    game.eating = null;
    if (e.off) { const o = game.inv.offhand; game.run.hunger = Math.min(PLAYER.maxHunger, game.run.hunger + ITEMS[o.id].food); o.n--; if (o.n <= 0) game.inv.offhand = null; game.inv.changed(); audio.play('eat'); }
    else eatNow();
  }
}
function eatHeld() {
  const s = game.inv.held;
  const it = s && ITEMS[s.id];
  if (it && it.tonic) return eatNow(); // 🔥 drink a tonic straight away
  if (it && it.food && !game.eating) { startEating(); return true; }
  if (!it?.food && ITEMS[game.inv.offhand?.id]?.food && !game.eating) { startEating(true); return true; } // 🍖 food in your off-hand
  return eatNow();
}
// 🔄 F swaps your main hand and off-hand (like block games)
function swapHands() {
  const inv = game.inv, a = inv.slots[inv.sel], b = inv.offhand;
  if (!a && !b) return;
  inv.slots[inv.sel] = b || null;
  inv.offhand = a || null;
  inv.changed();
  audio.play('click');
}
// 🛡️ holding right-click with a shield in your off-hand raises it (not while holding a gun or a block to place)
function isBlocking() {
  const off = ITEMS[game.inv.offhand?.id], held = ITEMS[game.inv.held?.id];
  return !!off?.shield && (input.mouse.right || input.vrBlock) && !held?.gun && !held?.block && !held?.food && !ui.panelOpen;
}
function eatNow() {
  const run = game.run;
  const s = game.inv.held;
  const it = s && ITEMS[s.id];
  if (!it) return false;
  if (s.id === 'camMonitor') { openMonitor(); return true; }
  if (it.armour && it.slot) {
    const old = game.inv.equip(s);
    game.inv.slots[game.inv.sel] = old || null;
    game.inv.changed();
    audio.play('magIn');
    ui.toast(`🛡️ Wearing ${it.name} — protection ${Math.round(armourReduction(game.inv) * 100)}%`);
    return true;
  }
  if (it.use === 'ammoPack') {
    game.inv.useHeld(1);
    const got = [];
    for (let i = 0; i < 3; i++) {
      const id = weighted({ rounds9mm: 5, rounds556: 4, shells12: 3, rounds357: 2, rounds308: 1, rounds762: 2, flares: 1 });
      const n = { rounds9mm: 24, rounds556: 20, shells12: 10, rounds357: 10, rounds308: 6, rounds762: 40, flares: 2 }[id];
      game.give(id, n);
      got.push(`${n} ${ITEMS[id].name}`);
    }
    audio.play('chest');
    ui.toast(`🧰 Ammo Pack: ${got.join(', ')}`);
    return true;
  }
  if (it.heal) {
    const max = PLAYER.maxHp * (mods().maxHp || 1);
    if (run.hp >= max) { ui.toast('Already full health'); return true; }
    run.hp = Math.min(max, run.hp + it.heal);
    game.inv.useHeld(1);
    audio.play('heal');
    return true;
  }
  if (it.tonic) { // 🔥 Fire Tonic: lava and fire can't hurt you for a while
    game.effects[it.tonic] = (run.clock || 0) + (it.tonicSeconds || 120);
    game.inv.useHeld(1); audio.play('eat');
    ui.toast(`🔥 ${it.name}: lava can't hurt you for ${Math.round((it.tonicSeconds || 120) / 60)} minutes`, '#ffb070');
    return true;
  }
  if (it.food) {
    if (run.hunger >= PLAYER.maxHunger) { ui.toast('Not hungry'); return true; }
    run.hunger = Math.min(PLAYER.maxHunger, run.hunger + it.food);
    game.inv.useHeld(1);
    audio.play('eat');
    return true;
  }
  return false;
}
// 🔩 the Reinforcer: right-click any placed block → monsters can't break it (you still can). Uses durability.
function reinforceBlock(hit) {
  const s = game.inv.held, it = ITEMS[s.id], b = BLOCK_BY_NUM[hit.num];
  if (hit.num === B('oneBlock') || b.water || b.hard >= 90 || b.cross || b.reinforced) { ui.toast('🔩 That block can\'t be reinforced'); return; }
  if (world.isReinforced(hit.x, hit.y, hit.z)) { ui.toast('🔩 Already reinforced'); return; }
  world.setReinforced(hit.x, hit.y, hit.z, true);
  s.dur = (s.dur ?? it.maxDur) - 1;
  audio.play('magIn', { pos: { x: hit.x, y: hit.y, z: hit.z } });
  fx.sparks(new THREE.Vector3(hit.x + 0.5 + hit.nx * 0.52, hit.y + 0.5 + hit.ny * 0.52, hit.z + 0.5 + hit.nz * 0.52));
  player.swing = 1; vm.swing();
  if (s.dur <= 0) { game.inv.slots[game.inv.sel] = null; ui.toast(`💥 Your ${it.name} broke!`, '#ff9a5a'); audio.play('crumble'); }
  game.inv.changed();
}
function tryPlace(hit) {
  const s = game.inv.held;
  const it = s && ITEMS[s.id];
  if (it?.placeBed) return placeBed(hit);
  if (!it?.block) return false;
  const rep = BLOCK_BY_NUM[hit.num]?.cross && !BLOCK_BY_NUM[hit.num]?.crop; // v20: placing on grass / a flower replaces it
  const x = rep ? hit.x : hit.x + hit.nx, y = rep ? hit.y : hit.y + hit.ny, z = rep ? hit.z : hit.z + hit.nz;
  { const cur = world.get(x, y, z); if (cur && !BLOCK_BY_NUM[cur].fluid && !BLOCK_BY_NUM[cur].cross) return false; } // v19: you can place into water / lava / grass
  if (it.block === 'torch' && (hit.ny === -1 || (hit.ny !== 1 && rep))) return false; /* 🔥 v40: torches go on top OR on the side of a block (not under it) */
  // not inside the player or a monster
  const P = player.pos;
  if (x + 1 > P.x - 0.3 && x < P.x + 0.3 && z + 1 > P.z - 0.3 && z < P.z + 0.3 && y + 1 > P.y && y < P.y + 1.8) return false;
  // v19 FIX (kid: "i cant place blocks"): the old ±400 limit blocked placing anywhere past 400 in the 100k Wild World
  if (world.cols ? (Math.abs(x) > WORLD_EDGE || Math.abs(z) > WORLD_EDGE || y < 1 || y >= world.colH) : (Math.abs(x) > 400 || Math.abs(z) > 400 || y > 200 || y < -60)) return false;
  // 🚪 doors are 2 blocks high: the top half needs free space too
  if (it.block === 'woodDoor' || it.block === 'keypadDoor') {
    if (world.get(x, y + 1, z)) { ui.toast('🚪 A door needs 2 blocks of space'); return false; }
    if (x + 1 > P.x - 0.3 && x < P.x + 0.3 && z + 1 > P.z - 0.3 && z < P.z + 0.3 && y + 2 > P.y && y + 1 < P.y + 1.8) return false;
  }
  if (it.block === 'sapling') {
    const below = world.get(x, y - 1, z);
    if (below !== B('mossyTurf') && below !== B('loam')) { ui.toast('🌱 Plant saplings on Mossy Turf or Loam'); return false; }
    game.run.saplings[keyOf(x, y, z)] = game.run.clock + SAPLING_GROW_SECONDS * (0.8 + Math.random() * 0.4);
  }
  world.set(x, y, z, B(it.block));
  if (it.block === 'torch' && hit.ny === 0 && !rep) world.setFacing(x, y, z, 4 + (hit.nz > 0 ? 0 : hit.nx > 0 ? 1 : hit.nz < 0 ? 2 : 3)); /* 🔥 v40: wall torch */
  if (it.block === 'woodDoor' || it.block === 'keypadDoor') world.set(x, y + 1, z, B(it.block + 'Up'));
  // 🧭 workstations turn their front toward you
  if (BLOCKS[it.block].tiles[3] || BLOCKS[it.block].stairs) { const dx = player.pos.x - (x + 0.5), dz = player.pos.z - (z + 0.5); world.setFacing(x, y, z, Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 0 : 2)); }
  game.inv.useHeld(1);
  if (it.block === 'secCamera') { game.run.cams[keyOf(x, y, z)] = { yaw: player.yaw + Math.PI }; ui.toast('📷 Camera placed — watch it on a Camera Monitor'); }
  if (it.block === 'keypadDoor') {
    const k = keyOf(x, y, z);
    const pair = game.run.doors[keyOf(x, y - 1, z)] || game.run.doors[keyOf(x, y + 1, z)];
    if (pair) { game.run.doors[k] = { code: pair.code, openUntil: 0 }; ui.toast('🔢 Same code as the door next to it'); return true; }
    setTimeout(() => ui.openPanel('keypad', { mode: 'set', done: (code) => { game.run.doors[k] = { code, openUntil: 0 }; ui.toast(`🔢 Code set: ${code} — press E on the door to open it`); } }), 50);
  }
  audio.play('place', { mat: matOf(BLOCKS[it.block]), pos: { x, y, z } });
  player.swing = 1; vm.swing();
  return true;
}

// ----- kilns tick -----
// ---------- 🔥 flares ----------
const flares = [];
const flareGeo = new THREE.SphereGeometry(0.09, 8, 6);
const flareMat = new THREE.MeshBasicMaterial({ color: 0xffb050 });
function fireFlare(o, d) {
  if (flares.length >= flareLights.length) removeFlare(flares[0]);
  const mesh = new THREE.Mesh(flareGeo, flareMat);
  const f = { pos: o.clone().addScaledVector(d, 0.8), vel: d.clone().multiplyScalar(26), mesh, life: FLARE_SECONDS, landed: false };
  scene.add(mesh);
  flares.push(f);
  audio.play('flare');
}
function removeFlare(f) { scene.remove(f.mesh); flares.splice(flares.indexOf(f), 1); }
function clearFlares() { for (const f of [...flares]) removeFlare(f); }
function updateFlares(dt) {
  const t = performance.now() * 0.02;
  for (const f of [...flares]) {
    f.life -= dt;
    if (!f.landed) {
      const step = f.vel.clone().multiplyScalar(dt);
      const len = step.length();
      const dir = step.clone().normalize();
      const mh = monsters.rayHit(f.pos, dir, len);
      if (mh) {
        monsters.hurt(mh.monster, GUNS.flareLauncher.dmg * (mods().gunDmg || 1), { onKill: onMonsterKilled });
        floaters.add(mh.monster.pos.clone().setY(mh.monster.pos.y + 1.8), `🔥${GUNS.flareLauncher.dmg}`, '#ffb050');
        f.vel.multiplyScalar(0.1);
      }
      const bh = world.raycast(f.pos, dir, len, true);
      if (bh) { f.pos.addScaledVector(dir, Math.max(0, bh.dist - 0.1)); f.landed = true; }
      else { f.pos.add(step); f.vel.y -= 12 * dt; }
      fx.burst(f.pos, ['#ffd27a', '#ff7a1a'], 1, 0.5, 0.05, 0.4, -1);
    } else if (Math.random() < dt * 8) fx.burst(f.pos, ['#ffd27a', '#ff7a1a', '#ffffff'], 2, 1.2, 0.04, 0.5, 2);
    f.mesh.position.copy(f.pos);
    if (f.life <= 0 || f.pos.y < PLAYER.voidY) removeFlare(f);
  }
  flareLights.forEach((l, i) => { const f = flares[i]; if (f) { l.position.copy(f.pos).setY(f.pos.y + 0.4); l.intensity = 3.2 + Math.sin(t + i) * 0.5; } else l.intensity = 0; });
  monsters.lights = flares.map((f) => f.pos);
}
// ---------- 🌀 The Unwound's block swaps (always put back) ----------
const swaps = [];
function swapBlocks() {
  const P = player.pos;
  for (let i = 0; i < 60 && swaps.length < 10; i++) {
    const x = Math.floor(P.x + rand(-7, 7)), y = Math.floor(P.y + rand(-3, 3)), z = Math.floor(P.z + rand(-7, 7));
    const n = world.get(x, y, z);
    if (!n || n === B('oneBlock')) continue;
    const b = BLOCK_BY_NUM[n];
    if (b.use || b.torch || b.cross || b.cutout || b.hard >= 90) continue; // v18: never leaves (they'd be left floating)
    const to = END_BLOCKS[Math.floor(Math.random() * END_BLOCKS.length)];
    if (to === b.id || BLOCKS[to].cross) continue;
    swaps.push([x, y, z, n]);
    world.set(x, y, z, B(to));
  }
  audio.play('glitch');
}
function unswapBlocks() {
  for (const [x, y, z, n] of swaps) { if (world.cols && !world.hasColumn(x >> 4, z >> 4)) world.patchDiff(x, y, z, n); else if (world.get(x, y, z)) world.set(x, y, z, n); } // v18: even if that column streamed out
  swaps.length = 0;
}
function swappedOriginal(x, y, z) {
  const i = swaps.findIndex((s) => s[0] === x && s[1] === y && s[2] === z);
  if (i < 0) return 0;
  const n = swaps[i][3];
  swaps.splice(i, 1);
  return n;
}
// 🔦 a torch in your off-hand lights up around you
const handLight = new THREE.PointLight(0xffb060, 0, 9, 1.6);
scene.add(handLight);
function updateOffhandLight() {
  const on = game.inv.offhand?.id === 'torch';
  handLight.intensity = on ? 2 : 0;
  if (on) handLight.position.copy(player.pos).setY(player.pos.y + 1.4);
  monsters.handLight = on ? player.pos : null;
}
// ---------- 📷 Camera Monitor: live views from your Security Cameras (low resolution, 6 fps) ----------
const monCam = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 120);
let monRT = null;
// 📷 v21 Camera viewer (M, the Camera Tablet, or a Camera Monitor block): a grid of every camera + one big feed you can steer.
//   WASD / arrows = pan + tilt, mouse drag on the big picture = look, wheel or + / − = zoom, N = night vision, 1–9 = pick a camera
function camState(c) { const run = game.run, k = keyOf(c.x, c.y, c.z); run.cams[k] ||= { yaw: 0 }; return run.cams[k]; }
function renderCam(c, w, h, nv, cx, img, buf) {
  let nvGain = 1.8; if (nv) { renderer.setRenderTarget(null); } // night vision: brighten dark scenes more than bright ones (below)
  const st = camState(c), yaw = c.camYaw ?? st.yaw ?? 0, pitch = st.pitch || 0;
  monCam.position.set(c.x + 0.5 + Math.sin(yaw) * 0.55, c.y + 1.3, c.z + 0.5 + Math.cos(yaw) * 0.55); // just in front of the lens
  monCam.rotation.set(-0.2 + pitch, yaw + Math.PI, 0, 'YXZ');
  monCam.fov = 75 / (st.zoom || 1); monCam.aspect = w / h; monCam.updateProjectionMatrix();
  const rt = (renderCam.rts ||= {})[w + 'x' + h] ||= new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace });
  const vis = player.char.group.visible; player.char.group.visible = true; // you can see yourself on camera
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, monCam); renderer.setRenderTarget(null);
  player.char.group.visible = vis;
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  const d = img.data;
  for (let y = 0; y < h; y++) d.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  if (nv) { let sum = 0; for (let i = 0; i < d.length; i += 64) sum += d[i + 1]; const avg = sum / (d.length / 64); nvGain = Math.max(1.1, Math.min(6, 110 / Math.max(8, avg))); }
  if (nv) for (let i = 0; i < d.length; i += 4) { const l = Math.min(255, (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * (nvGain || 1.8) + 18 + Math.random() * 14); d[i] = l * 0.35; d[i + 1] = l; d[i + 2] = l * 0.4; } // 🌙 green night vision
  cx.putImageData(img, 0, 0);
}
function openCameraViewer() {
  const cams = [...defences.items.values()].filter((i) => i.id === 'secCamera');
  if (!cams.length) { ui.toast('📷 No cameras yet — place a Security Camera first'); return; }
  let sel = 0, nv = false, timer = 0, thumbI = 0, drag = null;
  ui.openPanel('custom', {
    build(body) {
      body.innerHTML = `<div class="camview"><h2>📷 Cameras <small class="mute">WASD / arrows = turn · drag = look · wheel or +/− = zoom · N = night vision · 1–9 = camera</small></h2>
        <div class="cvmain"><canvas width="480" height="270" class="cvbig"></canvas><span class="mlabel"></span><span class="mrec">● REC</span><span class="cvnv" hidden>NIGHT VISION</span></div>
        <div class="cvbtns"><button class="btn small" data-c="nv">🌙 Night vision</button><button class="btn small" data-c="zin">🔍 +</button><button class="btn small" data-c="zout">🔍 −</button><button class="btn small" data-c="auto">🔄 Auto pan</button></div>
        <div class="cvgrid">${cams.slice(0, 12).map((c, i) => `<div class="cvthumb" data-i="${i}"><canvas width="160" height="90"></canvas><span>CAM ${i + 1}</span></div>`).join('')}</div></div>`;
      const big = body.querySelector('.cvbig'), bx = big.getContext('2d'), bimg = bx.createImageData(480, 270), bbuf = new Uint8Array(480 * 270 * 4);
      const th = [...body.querySelectorAll('.cvthumb canvas')].map((cv) => ({ cv, cx: cv.getContext('2d') }));
      const tbuf = new Uint8Array(160 * 90 * 4);
      const steer = (dyaw, dpitch, dz = 0) => { const st = camState(cams[sel]); st.manual = true; st.yaw = (cams[sel].camYaw ?? st.yaw ?? 0) + dyaw; cams[sel].camYaw = st.yaw; st.pitch = Math.max(-0.9, Math.min(0.7, (st.pitch || 0) + dpitch)); st.zoom = Math.max(1, Math.min(4, (st.zoom || 1) * (1 + dz))); };
      const draw = () => {
        if (ui.panelOpen !== 'custom' || !big.isConnected) { clearInterval(timer); removeEventListener('keydown', key, true); return; }
        const c = cams[sel];
        if (!defences.items.has(keyOf(c.x, c.y, c.z))) return;
        renderCam(c, 480, 270, nv, bx, bimg, bbuf);
        body.querySelector('.mlabel').textContent = `CAM ${sel + 1}/${cams.length} · ×${(camState(c).zoom || 1).toFixed(1)}`;
        body.querySelector('.cvnv').hidden = !nv;
        if (th.length) { const i = thumbI++ % th.length; const t = th[i]; t.img ||= t.cx.createImageData(160, 90); renderCam(cams[i], 160, 90, nv, t.cx, t.img, tbuf); }
        body.querySelectorAll('.cvthumb').forEach((e, i) => e.classList.toggle('on', i === sel));
      };
      const key = (e) => {
        if (ui.panelOpen !== 'custom' || !big.isConnected) return;
        const k = e.code, step = 0.12;
        if (k === 'KeyA' || k === 'ArrowLeft') steer(step, 0); else if (k === 'KeyD' || k === 'ArrowRight') steer(-step, 0);
        else if (k === 'KeyW' || k === 'ArrowUp') steer(0, step * 0.6); else if (k === 'KeyS' || k === 'ArrowDown') steer(0, -step * 0.6);
        else if (k === 'Equal' || k === 'NumpadAdd') steer(0, 0, 0.25); else if (k === 'Minus' || k === 'NumpadSubtract') steer(0, 0, -0.2);
        else if (k === 'KeyN') nv = !nv;
        else if (/^Digit[1-9]$/.test(k) && +k.slice(5) <= cams.length) sel = +k.slice(5) - 1;
        else return;
        e.preventDefault(); e.stopPropagation(); draw();
      };
      addEventListener('keydown', key, true);
      body.querySelectorAll('.cvthumb').forEach((e) => (e.onclick = () => { sel = +e.dataset.i; audio.play('click'); draw(); }));
      body.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { const c = b.dataset.c; if (c === 'nv') nv = !nv; if (c === 'zin') steer(0, 0, 0.25); if (c === 'zout') steer(0, 0, -0.2); if (c === 'auto') { const st = camState(cams[sel]); st.manual = false; st.pitch = 0; st.zoom = 1; } audio.play('click'); draw(); }));
      big.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY }; big.setPointerCapture?.(e.pointerId); };
      big.onpointermove = (e) => { if (!drag) return; steer(-(e.clientX - drag.x) * 0.006, -(e.clientY - drag.y) * 0.004); drag = { x: e.clientX, y: e.clientY }; };
      big.onpointerup = () => { drag = null; };
      big.onwheel = (e) => { e.preventDefault(); steer(0, 0, e.deltaY < 0 ? 0.15 : -0.13); draw(); };
      game.camViewer = { steer, select: (i) => { sel = i; draw(); }, nv: (v) => { nv = v; draw(); }, draw };
      draw();
      timer = setInterval(draw, 160);
    },
  });
}
function openMonitor() { return openCameraViewer(); } // the old Camera Monitor block opens the new viewer
function openMonitorOld() {
  const cams = [...defences.items.values()].filter((i) => i.id === 'secCamera');
  let idx = 0, timer = 0;
  ui.openPanel('custom', {
    build(body) {
      body.innerHTML = `<div class="monitor"><h2>📷 Camera Monitor</h2>${cams.length ? `<div class="mscreen"><canvas width="320" height="180"></canvas><span class="mlabel"></span><span class="mrec">● REC</span></div><div><button class="btn" id="mPrev">◀</button><button class="btn" id="mNext">▶</button></div>` : '<p class="mute">No cameras yet. Make Security Cameras at the Defence Bench and place them around your island.</p>'}</div>`;
      if (!cams.length) return;
      const cv = body.querySelector('canvas'), cx = cv.getContext('2d'), img = cx.createImageData(320, 180), buf = new Uint8Array(320 * 180 * 4);
      monRT ||= new THREE.WebGLRenderTarget(320, 180, { colorSpace: THREE.SRGBColorSpace });
      const draw = () => {
        if (ui.panelOpen !== 'custom' || !cv.isConnected) { clearInterval(timer); return; }
        const c = cams[idx];
        if (!defences.items.has(`${c.x},${c.y},${c.z}`)) return;
        const yaw = c.camYaw ?? 0;
        monCam.position.set(c.x + 0.5 + Math.sin(yaw) * 0.5, c.y + 1.3, c.z + 0.5 + Math.cos(yaw) * 0.5); // just in front of the lens
        monCam.rotation.set(-0.25, yaw + Math.PI, 0, 'YXZ');
        const vis = player.char.group.visible; player.char.group.visible = true; // you can see yourself on camera
        renderer.setRenderTarget(monRT); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, monCam); renderer.setRenderTarget(null);
        player.char.group.visible = vis;
        renderer.readRenderTargetPixels(monRT, 0, 0, 320, 180, buf);
        for (let y = 0; y < 180; y++) img.data.set(buf.subarray((179 - y) * 1280, (180 - y) * 1280), y * 1280);
        cx.putImageData(img, 0, 0);
        body.querySelector('.mlabel').textContent = `CAM ${idx + 1}/${cams.length}`;
      };
      body.querySelector('#mPrev').onclick = () => { idx = (idx + cams.length - 1) % cams.length; audio.play('click'); draw(); };
      body.querySelector('#mNext').onclick = () => { idx = (idx + 1) % cams.length; audio.play('click'); draw(); };
      draw();
      timer = setInterval(draw, 160);
    },
  });
}
// ---------- 🧑‍🌾 X = orders for your hired villagers ----------
game.hire = (role, villager) => {
  const h2 = helpers.hire(role, villager);
  ui.toast(`🤝 Hired ${h2.name} the ${HIRE[role].name}! Press X to give orders.`, '#7dff9e'); h2.home = player.pos.clone();
  // 🪄 v27: your first helper comes with a Villager Tool
  if (!game.creative && !game.inv.count('villagerTool') && !game.run.gotVTool) { game.run.gotVTool = true; game.give('villagerTool', 1); setTimeout(() => ui.toast('🪄 You got a Villager Tool! Hold it, point at a helper and click.', '#9fd8ff'), 1200); }
};
// ---------- 🪄 v27 Villager Tool: point at a hired villager + click → 🎒 bag, 👣 follow, ✋ hold on a block, ✏️ name ----------
function openHelperMenu(hh) {
  ui.openPanel('custom', {
    build(body) {
      const H = HIRE[hh.role];
      const doing = hh.down > 0 ? `knocked out — back in ${Math.ceil(hh.down)} s` : hh.order === 'follow' ? '👣 following you' : hh.order === 'hold' ? (hh.hold ? '✋ holding its block' : '✋ holding') : hh.order === 'patrol' ? '🚶 patrolling' : hh.task ? helpers.taskText(hh) : '⚒️ working';
      body.innerHTML = `<div class="orders vtmenu"><h2>🪄 ${helpers.label(hh)}</h2><p class="mute small">${doing}${H.guard ? ` · ${guardLvText(hh)}` : ''}</p>
        <div class="vtbtns"><button class="btn" id="vtInv">🎒 Inventory</button><button class="btn" id="vtFollow">👣 Follow me</button><button class="btn" id="vtHold">✋ Hold</button><button class="btn" id="vtPatrol">🚶 Patrol</button>${H.guard ? '' : '<button class="btn" id="vtWork">⚒️ Work here</button>'}<button class="btn" id="vtName">✏️ Name</button><button class="btn" id="vtCome">📍 Come here</button><button class="btn" id="vtAll">📍 Call all to me (${helpers.list.length})</button><button class="btn" id="vtTeam">🏳️ Team: ${helpers.teamOf(hh)?.name || 'none'}</button><button class="btn" id="vtRoster">📋 All villagers</button>${H.guard ? `<button class="btn" id="vtSkills">🌳 Guard Skills${helpers.tokens().free > 0 ? ` (${helpers.tokens().free})` : ''}</button>` : ''}</div>
        ${hh.role === 'reinforcer' ? reinforcerMenuHTML(hh) : ''}
        <p class="mute small">✋ Hold: then click the block it should stand on. It walks there and stays exactly on it.</p></div>`;
      const $ = (q) => body.querySelector(q);
      if (hh.role === 'reinforcer') reinforcerMenuWire(hh, $);
      $('#vtInv').onclick = () => { ui.closePanel(true); openFromTool(() => openVillagerPanel(hh), () => openHelperMenu(hh)); };
      $('#vtRoster').onclick = () => { ui.closePanel(true); rosterBack = () => openHelperMenu(hh); openRoster(); };
      if ($('#vtSkills')) $('#vtSkills').onclick = () => { audio.play('ui'); ui.closePanel(true); openFromTool(() => openGuardSkills(hh.role, () => openHelperMenu(hh)), () => openHelperMenu(hh)); };
      $('#vtTeam').onclick = () => { if (!helpers.teams.length) helpers.newTeam(); helpers.cycleTeam(hh); audio.play('ui'); ui.closePanel(true); openHelperMenu(hh); };
      $('#vtFollow').onclick = () => { const n = helpers.followJob(hh); audio.play('ui'); ui.toast(n > 1 ? `👣 All ${n} ${helpers.job(hh).replace(/ Lv\d+$/, '')}s follow you together` : `👣 ${hh.name} is following you`, '#9effc0'); ui.closePanel(); };
      $('#vtPatrol').onclick = () => { game.placingHelper = hh; game.placingPatrol = true; game.placingReinf = null; audio.play('ui'); ui.closePanel(); ui.toast(`🚶 Click the middle of the area ${hh.name} should patrol (right-click = cancel)`, '#ffe08a'); };
      $('#vtHold').onclick = () => { game.placingHelper = hh; game.placingPatrol = false; game.placingReinf = null; audio.play('ui'); ui.closePanel(); ui.toast(`✋ Click the block where ${hh.name} should stand (right-click = cancel)`, '#ffe08a'); };
      if ($('#vtWork')) $('#vtWork').onclick = () => { const n = helpers.workJob(hh); audio.play('ui'); ui.toast(n > 1 ? `⚒️ All ${n} ${HIRE[hh.role].name}s work here together` : `⚒️ ${hh.name} works here`, '#9effc0'); ui.closePanel(); };
      $('#vtName').onclick = () => { ui.closePanel(true); openFromTool(() => openHelperName(hh), () => openHelperMenu(hh)); };
      $('#vtCome').onclick = () => { if (hh.down > 0) { ui.toast(`😵 ${hh.name} is knocked out — back in ${Math.ceil(hh.down)} s`); return; } audio.play('pop'); ui.toast(helpers.comeHere(hh, player.pos) ? `📍 ${hh.name} is here!` : '❌ No room to stand next to you', '#9effc0'); ui.closePanel(); };
      $('#vtAll').onclick = () => { const n = helpers.callAll(player.pos); audio.play('pop'); ui.toast(n ? `📍 ${n} helper${n > 1 ? 's' : ''} came to you!` : '❌ No room to stand next to you', '#9effc0'); ui.closePanel(); };
    },
  });
}
// ✏️ type a name (PC) or tap a ready-made one / 🎲 (VR has no keyboard)
function openHelperName(hh, picks) {
  picks = picks || [...HELPER_NAMES].sort(() => Math.random() - 0.5).slice(0, 6);
  ui.openPanel('custom', {
    build(body) {
      body.innerHTML = `<div class="orders vtmenu"><h2>✏️ Name your ${HIRE[hh.role].name}</h2>
        <div class="vtname"><input id="vtNameIn" maxlength="${NAME_MAX}" value="${hh.name.replace(/"/g, '&quot;')}" placeholder="Name"><button class="btn" id="vtSave">✔ Save</button></div>
        <p class="mute small">Or pick one:</p><div class="vtbtns">${picks.map((n) => `<button class="btn small" data-n="${n}">${n}</button>`).join('')}<button class="btn small" id="vtRand">🎲 Random name</button></div>
        <div class="vtbtns"><button class="btn small" id="vtBack">⬅ Back</button></div></div>`;
      const inp = body.querySelector('#vtNameIn');
      const save = (n) => { const old = hh.name; helpers.rename(hh, n); audio.play('ui'); if (hh.name !== old) ui.toast(`✏️ Now called ${hh.name}`, '#9effc0'); ui.closePanel(true); openHelperMenu(hh); };
      inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') save(inp.value); if (e.key === 'Escape') { ui.closePanel(true); openHelperMenu(hh); } };
      body.querySelector('#vtSave').onclick = () => save(inp.value);
      body.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => save(b.dataset.n)));
      body.querySelector('#vtRand').onclick = () => save(helpers.randomName());
      body.querySelector('#vtBack').onclick = () => { ui.closePanel(true); openHelperMenu(hh); };
      if (!vr.active) setTimeout(() => { inp.focus(); inp.select(); }, 30);
    },
  });
}
// open a sub-panel from the Villager Tool; closing it comes back to `back` (the menu / roster it came from)
function openFromTool(open, back) {
  open();
  game.panelReturn = ui.panelOpen ? { el: document.querySelector('#panel .pbody')?.firstElementChild, fn: back } : null;
}
// ---------- 🔩 v47 Reinforcer orders (Villager Tool menu + picking blocks) ----------
function reinforcerMenuHTML(hh) {
  const r = helpers.reinforce.status(hh);
  return `<div class="lbl">🔩 Reinforcing</div><p class="mute small">${r.left} block${r.left === 1 ? '' : 's'} waiting · ${r.done} reinforced · ${r.tool ? '⚡ using ' + r.tool : 'free Rivet Driver (put a 🔩 Reinforcer in its hand = faster)'} · ${r.every.toFixed(1)} s a block</p>
    <div class="vtbtns"><button class="btn" id="vtRPick">🔩 Pick blocks</button><button class="btn" id="vtRBox">📦 Pick a box (2 corners)</button><button class="btn" id="vtRNear">🏠 Reinforce everything near here</button><button class="btn" id="vtRAuto">🤖 Auto: ${r.auto ? 'ON' : 'OFF'}</button>${r.left ? `<button class="btn" id="vtRClear">🧹 Clear list (${r.left})</button>` : ''}</div>
    <p class="mute small">🤖 Auto: when its list is empty it reinforces every block you built within ${REINFORCER.nearR} blocks of where it works.</p>`;
}
function reinforcerGo(hh) { if (hh.order !== 'work') { hh.order = 'work'; hh.hold = null; hh.home.copy(player.pos); } }
function reinforcerMenuWire(hh, $) {
  const pick = (mode) => { game.placingHelper = hh; game.placingPatrol = false; game.placingReinf = mode; game.reinfCorner = null; audio.play('ui'); ui.closePanel(); ui.toast(mode === 'box' ? `📦 Click 2 corners — every block in the box goes on ${hh.name}'s list` : `🔩 Click blocks for ${hh.name} to reinforce · right-click when done`, '#ffe08a'); };
  $('#vtRPick').onclick = () => pick('one');
  $('#vtRBox').onclick = () => pick('box');
  $('#vtRNear').onclick = () => { const n = helpers.reinforce.addNear(hh, player.pos); if (n) reinforcerGo(hh); audio.play(n ? 'ui' : 'dry'); ui.toast(n ? `🔩 ${hh.name} will reinforce ${n} block${n > 1 ? 's' : ''} near here` : '🔩 Nothing new to reinforce near here', n ? '#7fe6ff' : undefined); ui.closePanel(); };
  $('#vtRAuto').onclick = () => { hh.rAuto = !hh.rAuto; audio.play('ui'); ui.closePanel(true); openHelperMenu(hh); };
  if ($('#vtRClear')) $('#vtRClear').onclick = () => { helpers.reinforce.clear(hh); audio.play('ui'); ui.closePanel(true); openHelperMenu(hh); };
}
function reinforcePickFrame(hh, hit) {
  const R = helpers.reinforce;
  if (input.pressed('Mouse2')) {
    const n = (hh.rq || []).length;
    game.placingHelper = null; game.placingReinf = null; game.reinfCorner = null;
    ui.toast(n ? `🔩 ${hh.name} has ${n} block${n > 1 ? 's' : ''} to reinforce` : '🔩 Nothing picked', '#7fe6ff');
    return;
  }
  if (!input.pressed('Mouse0') || !hit) return;
  const c = [hit.x, hit.y, hit.z];
  if (game.placingReinf === 'box') {
    if (!game.reinfCorner) { game.reinfCorner = c; audio.play('ui'); fx.burst(new THREE.Vector3(c[0] + 0.5, c[1] + 0.5, c[2] + 0.5), ['#7fe6ff', '#ffffff'], 10, 1.5, 0.06, 0.5, 0); ui.toast('📦 Now click the other corner', '#ffe08a'); return; }
    const { n, clipped } = R.addBox(hh, game.reinfCorner, c);
    game.placingHelper = null; game.placingReinf = null; game.reinfCorner = null;
    if (n) reinforcerGo(hh);
    audio.play(n ? 'ui' : 'dry');
    ui.toast(n ? `📦 ${n} block${n > 1 ? 's' : ''} added — ${hh.name} is on it!${clipped ? ` (boxes are at most ${REINFORCER.maxBox} wide)` : ''}` : '📦 No blocks in that box can be reinforced', n ? '#7fe6ff' : '#ff9a5a');
    return;
  }
  const r = R.toggle(hh, ...c);
  if (r === 'added') { reinforcerGo(hh); audio.play('ui'); fx.burst(new THREE.Vector3(c[0] + 0.5, c[1] + 0.5, c[2] + 0.5), ['#7fe6ff', '#ffffff'], 8, 1.2, 0.05, 0.4, 0); }
  else if (r === 'removed') audio.play('magOut');
  else { audio.play('dry'); ui.toast(r === 'full' ? `🔩 ${hh.name}'s list is full` : world.isReinforced(...c) ? '🔩 Already reinforced' : "🔩 That block can't be reinforced"); }
}
// the click itself (called every frame while you hold the tool, or while picking a Hold block)
function villagerToolFrame(eye, dir, hit) {
  const hh = game.placingHelper;
  if (hh) {
    if (!helpers.list.includes(hh)) { game.placingHelper = null; game.placingReinf = null; return; }
    if (game.placingReinf) { reinforcePickFrame(hh, hit); return; } /* 🔩 v47 */
    if (input.pressed('Mouse2')) { game.placingHelper = null; game.placingPatrol = false; ui.toast('✋ Cancelled'); return; }
    if (input.pressed('Mouse0') && hit) {
      // stand ON the clicked block (or on the block you clicked the side of, if that's where there's room)
      let x = hit.x, y = hit.y + 1, z = hit.z;
      if (!standable(x, y, z) && standable(hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz)) { x = hit.x + hit.nx; y = hit.y + hit.ny; z = hit.z + hit.nz; }
      if (!standable(x, y, z)) { audio.play('dry'); ui.toast(`❌ No room for ${hh.name} to stand there`, '#ff9a5a'); return; }
      if (game.placingPatrol) { /* 🚶 v40: patrol around this block (everyone with the same job, like Follow) */
        const n = helpers.patrolJob(hh, x, y, z); game.placingHelper = null; game.placingPatrol = false;
        fx.burst(new THREE.Vector3(x + 0.5, y + 0.1, z + 0.5), ['#9fd8ff', '#ffffff'], 14, 2, 0.08, 0.6, 2); audio.play('ui');
        ui.toast(n > 1 ? `🚶 All ${n} ${helpers.job(hh).replace(/ Lv\d+$/, '')}s patrol ${helpers.PATROL_R} blocks around there` : `🚶 ${hh.name} patrols ${helpers.PATROL_R} blocks around there`, '#9effc0');
        return;
      }
      helpers.holdAt(hh, x, y, z);
      game.placingHelper = null;
      fx.burst(new THREE.Vector3(x + 0.5, y + 0.1, z + 0.5), ['#ffe08a', '#ffffff'], 10, 1.5, 0.08, 0.5, 2);
      audio.play('ui');
      ui.toast(`✋ ${hh.name} will stand on that block`, '#9effc0');
    }
    return;
  }
  if (!input.pressed('Mouse0') && !input.pressed('Mouse2')) return;
  const hr = helpers.rayHit(eye, dir, 8);
  if (hr && (!hit || hr.dist < hit.dist + 0.5)) { audio.play('ui'); openHelperMenu(hr.h); return; }
  const ah = animals.rayHit(eye, dir, 8);
  if (ah && ah.animal.id === 'villager') ui.toast('🧑‍🌾 Hire this Villager first (E, with emeralds) — then the Villager Tool works on it', '#ffe08a');
  else { audio.play('ui'); rosterBack = null; openRoster(); } // 📋 v32: clicking at nothing = the list of all your villagers
}
game.openHelperMenu = openHelperMenu;
/* 🏅🌳 v44 guard perks + skill tree */
function guardLvText(hh) { const t = helpers.tokens(), xi = helpers.xpInfo(hh); return `Lv ${hh.level} (${xi.into}/${xi.need} XP${xi.block ? ' · 🛡️ ' + xi.block + ' from blocks' : ''})${hh.trainState === 'watch' ? ' · 👀 letting the newbies fight' : hh.vet ? ' · 🎓 veteran' : ''} · 🏅 total guard level ${helpers.totalLevel()} · 🌳 ${t.free} token${t.free === 1 ? '' : 's'}`; }
const GS_TABS = { melee: '🗡️ Blade', shield: '🛡️ Shield', bow: '🏹 Bow / 🔫 Gunner' };
function openGuardSkills(role, back) {
  if (!GS_TABS[role]) role = 'melee';
  ui.openPanel('custom', {
    build(body) {
      const tree = helpers.skillTree(role) || [], t = helpers.tokens(), best = helpers.prog.best, total = helpers.totalLevel();
      const sk = helpers.prog.skills[role] || {};
      const next = GUARD_MILESTONES.find((x) => x > best);
      const perkSets = role === 'bow' ? [['bow', '🏹 Bow guards'], ['gunner', '🔫 Gunners (Bow guard + gun)']] : [[role, GS_TABS[role] + ' guards']];
      const perkRows = perkSets.map(([pr, title]) => `<div class="gsperks"><small class="mute">${title}</small>${(GUARD_PERKS[pr] || []).map((p) => `<div class="gsperk ${best >= p.lv ? 'on' : ''}"><b>🏅 ${p.lv}</b> ${p.icon} ${p.name}<small>${p.info}${GUARD_PERK_ARMOUR[p.lv] ? ` + ${GUARD_PERK_ARMOUR[p.lv]} armour for every guard` : ''}</small></div>`).join('')}</div>`).join('');
      const cols = tree.map((br) => {
        const n = sk[br.id] || 0;
        const nodes = br.nodes.map((nd, i) => {
          const owned = i < n, nx = i === n, cost = GUARD_SKILL_COST[i], can = nx && t.free >= cost;
          return `<button class="btn small gsnode ${owned ? 'on' : ''}" ${owned || !nx ? 'disabled' : ''} data-br="${br.id}"><b>${owned ? '✅' : can ? '🟢' : '🔒'} ${nd.name}</b><small>${nd.info}</small><small class="gscost">${owned ? 'learned' : `${cost} token${cost > 1 ? 's' : ''}`}</small></button>`;
        }).join('');
        return `<div class="gscol"><h3>${br.icon} ${br.name}</h3>${nodes}</div>`;
      }).join('');
      const n = helpers.list.filter((x) => x.role === role).length;
      body.innerHTML = `<div class="orders vtmenu gskills"><h2>🌳 Guard Skills</h2>
        <p class="mute small">🏅 Total guard level ${total}${best > total ? ` (best ${best})` : ''}${next ? ` · next milestone at ${next}` : ' · all milestones!'} · 🌳 <b>${t.free}</b> token${t.free === 1 ? '' : 's'} (${t.spent} spent of ${t.total})</p>
        <div class="vtbtns rtabs">${Object.entries(GS_TABS).map(([k, v]) => `<button class="btn small ${k === role ? 'on' : ''}" data-role="${k}">${v}</button>`).join('')}</div>
        <p class="mute small">Every level any guard gains = 1 token for everyone. A skill needs the one above it and works for ALL your ${GS_TABS[role]} guards (${n} now).</p>
        <div class="gscols">${cols}</div>
        <h3>🏅 Milestone perks (from the total guard level)</h3>${perkRows}
        <div class="vtbtns"><button class="btn small" id="gsReset">↺ Reset all trees (free)</button><button class="btn small" id="gsBack">⬅ Back</button></div></div>`;
      const again = (r) => { ui.closePanel(true); openFromTool(() => openGuardSkills(r, back), back); };
      body.querySelectorAll('[data-role]').forEach((b) => (b.onclick = () => { audio.play('ui'); again(b.dataset.role); }));
      body.querySelectorAll('[data-br]').forEach((b) => (b.onclick = () => {
        const why = helpers.buySkill(role, b.dataset.br);
        if (why) { audio.play('dry'); ui.toast(`🌳 ${why}`, '#ff9a5a'); return; }
        audio.play('levelUp'); ui.toast(`🌳 All ${GS_TABS[role]} guards learned a new skill!`, '#9effc0');
        again(role);
      }));
      body.querySelector('#gsReset').onclick = () => { helpers.resetSkills(); audio.play('ui'); ui.toast('↺ All Skill Tokens are back', '#ffe08a'); again(role); };
      body.querySelector('#gsBack').onclick = () => { ui.closePanel(true); if (back) back(); };
    },
  });
}
game.openGuardSkills = openGuardSkills;
// ---------- 📋 v32 roster: every hired villager by job, + teams with a leader ----------
const ROSTER_CATS = [['teams', '🏳️ Teams'], ['workers', '⛏️ Workers'], ['guards', '🛡️ Guards']];
const WORKER_ROLES = ['miner', 'lumberjack', 'farmer', 'builder', 'reinforcer'], GUARD_ROLES = ['melee', 'shield', 'bow'];
let rosterSort = 'high'; /* 📶 v40 (kid: "sort each villager job at the highest level and the lowest") */
let rosterTab = 'guards', rosterPage = 0, rosterSure = null, rosterBack = null; // rosterBack: opened from a villager's menu → ✕ goes back there
function helperOrderText(hh) {
  if (hh.down > 0) return `😵 back in ${Math.ceil(hh.down)} s`;
  const lead = helpers.leaderOf(hh);
  if (hh.order === 'follow') return lead ? `👣 follows ${lead.name}` : '👣 follows you';
  if (hh.order === 'hold') return '✋ holding';
  if (hh.order === 'patrol') return '🚶 patrolling';
  if (hh.role === 'reinforcer') return hh.rq?.length ? `🔩 ${hh.rq.length} to reinforce` : `🔩 ${hh.rDone || 0} reinforced`;
  return hh.task ? '🧱 building' : '⚒️ working';
}
function openRoster(tab = rosterTab, page = rosterPage) {
  rosterTab = tab; rosterPage = page;
  ui.openPanel('custom', {
    build(body) {
      const L = helpers.list, P = player.pos;
      // 🥽 VR shows the first 28 buttons only → pages there (PC shows everything and scrolls)
      const per = vr.active ? (tab === 'teams' ? 2 : 4) : 999;
      let rows = '', count = 0;
      const teamTag = (hh) => { const t = helpers.teamOf(hh); return t ? `<span class="tdot" style="background:${t.color}"></span>${t.name}${t.leader === hh.id ? ' 👑' : ''}` : 'no team'; };
      const hp = (hh) => `❤️ ${Math.max(0, Math.ceil(hh.hp))}/${Math.round(helpers.maxHp(hh))}`;
      let items = [];
      if (tab === 'teams') items = helpers.teams.map((t) => ({ t }));
      else {
        const roles = tab === 'workers' ? WORKER_ROLES : GUARD_ROLES;
        for (const r of roles) for (const hh of L.filter((x) => x.role === r).sort((a, b) => ((a.gun ? 1 : 0) - (b.gun ? 1 : 0)) || (rosterSort === 'high' ? b.level - a.level : a.level - b.level) || (rosterSort === 'high' ? b.kills - a.kills : a.kills - b.kills))) items.push({ hh });
      }
      const pages = Math.max(1, Math.ceil(items.length / per));
      page = rosterPage = Math.min(page, pages - 1);
      let lastJob = null;
      for (const it of items.slice(page * per, page * per + per)) {
        if (it.t) {
          const t = it.t, ms = helpers.members(t), lead = ms.find((x) => x.id === t.leader);
          rows += `<div class="arow rteam" style="border-left:6px solid ${t.color}"><span style="font-size:22px">🏳️</span><div class="an"><b>${t.name}</b><small>${ms.length} villager${ms.length === 1 ? '' : 's'} · 👑 ${lead ? lead.name : 'no leader'}${ms.length ? ' · ' + ms.map((x) => x.name).join(', ') : ' · add villagers in the Workers / Guards lists'}</small></div>
            <div class="rbtns"><button class="btn small" data-t="${t.id}" data-a="name">✏️ Name</button><button class="btn small" data-t="${t.id}" data-a="colour">🎨 Colour</button><button class="btn small" data-t="${t.id}" data-a="leader">👑 Leader</button><button class="btn small" data-t="${t.id}" data-a="follow">👣 Follow me</button><button class="btn small" data-t="${t.id}" data-a="hold">✋ Hold here</button><button class="btn small" data-t="${t.id}" data-a="come">📍 Come here</button><button class="btn small" data-t="${t.id}" data-a="attack">⚔️ Attack</button><button class="btn small" data-t="${t.id}" data-a="del">${rosterSure === t.id ? '❗ Sure?' : '🗑️ Delete'}</button></div></div>`;
        } else {
          const hh = it.hh, jb = helpers.job(hh).replace(/ Lv\d+$/, '');
          if (jb !== lastJob) { rows += `<div class="rjob">${jb}</div>`; lastJob = jb; }
          rows += `<div class="arow"><span style="font-size:22px">${HIRE[hh.role].icon}</span><div class="an"><b>${helpers.teamOf(hh)?.leader === hh.id ? '👑 ' : ''}${hh.name}</b><small>${helpers.job(hh)} · ${hp(hh)} · ${helperOrderText(hh)} · ${Math.round(hh.pos.distanceTo(P))} m · ${teamTag(hh)}</small></div>
            <div class="rbtns"><button class="btn small" data-h="${hh.id}" data-a="follow">👣 Follow</button><button class="btn small" data-h="${hh.id}" data-a="hold">✋ Hold</button><button class="btn small" data-h="${hh.id}" data-a="patrol">🚶 Patrol</button><button class="btn small" data-h="${hh.id}" data-a="come">📍 Come</button><button class="btn small" data-h="${hh.id}" data-a="bag">🎒 Bag</button><button class="btn small" data-h="${hh.id}" data-a="team">🏳️ Team</button></div></div>`;
        }
        count++;
      }
      if (!count) rows = `<p class="mute">${tab === 'teams' ? 'No teams yet. ➕ New team, then press 🏳️ Team on a villager to put it in.' : L.length ? 'Nobody here.' : 'No helpers yet. Hire a Villager with emeralds (E on it).'}</p>`;
      const nWork = L.filter((x) => WORKER_ROLES.includes(x.role)).length, nGuard = L.length - nWork;
      body.innerHTML = `<div class="orders roster"><h2>📋 Your villagers (${L.length})</h2>
        <div class="vtbtns rtabs">${ROSTER_CATS.map(([k, n]) => `<button class="btn small ${k === tab ? 'on' : ''}" data-tab="${k}">${n} (${k === 'teams' ? helpers.teams.length : k === 'workers' ? nWork : nGuard})</button>`).join('')}</div>
        ${tab === 'teams' ? '<div class="vtbtns"><button class="btn small" id="rNew">➕ New team</button><button class="btn small" id="rAll">📍 Call everyone to me</button></div>' : ''}
        ${tab !== 'teams' ? `<div class="vtbtns"><button class="btn small ${rosterSort === 'high' ? 'on' : ''}" id="rSortHi">📶 Highest level first</button><button class="btn small ${rosterSort === 'low' ? 'on' : ''}" id="rSortLo">📉 Lowest level first</button></div>` : ''}
        ${tab !== 'workers' ? `<div class="vtbtns"><span class="gstotal">🏅 Total guard level: <b>${helpers.totalLevel()}</b>${helpers.prog.best > helpers.totalLevel() ? ` (best ${helpers.prog.best})` : ''} · 🌳 ${helpers.tokens().free} token${helpers.tokens().free === 1 ? '' : 's'}</span><button class="btn small" id="rSkills">🌳 Guard Skills</button></div>` : ''}
        ${tab !== 'workers' ? `<div class="vtbtns"><button class="btn small" id="rTrain">🎓 Train newbies: ${helpers.trainNewbies !== false ? 'ON' : 'OFF'}</button><span class="mute small">${helpers.trainNewbies !== false ? `Guards ${GUARD_TRAIN.gap}+ levels higher hold back and block so the newbies get the fights + XP; they step in when a newbie is down / hurt / outnumbered, the monster is too strong, or you are in danger` : 'Every guard fights every monster'}</span></div>` : ''}
        ${tab !== 'workers' ? `<div class="vtbtns"><button class="btn small" id="rForm">🪖 Formation: ${helpers.formation ? 'ON' : 'OFF'}</button><span class="mute small">${helpers.formation ? '🗡️ Blade guards in a line in front · 🛡️ a Shield guard for each Blade guard, the rest with you · 🔫 gunners in a row at the back' : 'Following guards just stay close to you'}</span></div>` : ''}
        <div class="rlist2">${rows}</div>
        ${pages > 1 ? `<div class="vtbtns"><button class="btn small" id="rPrev">◀ Page</button><span class="mute small">${page + 1} / ${pages}</span><button class="btn small" id="rNext">Page ▶</button></div>` : ''}</div>`;
      const redraw = () => { ui.closePanel(true); openRoster(); };
      const $ = (q) => body.querySelector(q);
      body.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { audio.play('ui'); rosterSure = null; ui.closePanel(true); openRoster(b.dataset.tab, 0); }));
      if ($('#rPrev')) { $('#rPrev').onclick = () => { ui.closePanel(true); openRoster(tab, Math.max(0, page - 1)); }; $('#rNext').onclick = () => { ui.closePanel(true); openRoster(tab, page + 1); }; }
      if ($('#rSortHi')) { $('#rSortHi').onclick = () => { rosterSort = 'high'; audio.play('ui'); redraw(); }; $('#rSortLo').onclick = () => { rosterSort = 'low'; audio.play('ui'); redraw(); }; }
      if ($('#rTrain')) $('#rTrain').onclick = () => { helpers.trainNewbies = helpers.trainNewbies === false; audio.play('ui'); ui.toast(`🎓 Train newbies ${helpers.trainNewbies ? 'ON' : 'OFF'}`, '#ffe08a'); redraw(); };
      if ($('#rForm')) $('#rForm').onclick = () => { helpers.formation = !helpers.formation; audio.play('ui'); ui.toast(`🪖 Formation ${helpers.formation ? 'ON' : 'OFF'}`, '#ffe08a'); redraw(); };
      if ($('#rSkills')) $('#rSkills').onclick = () => { audio.play('ui'); ui.closePanel(true); openFromTool(() => openGuardSkills('melee', () => openRoster()), () => openRoster()); };
      if ($('#rNew')) $('#rNew').onclick = () => { helpers.newTeam(); audio.play('pop'); redraw(); };
      if ($('#rAll')) $('#rAll').onclick = () => { const n = helpers.callAll(player.pos); ui.toast(`📍 ${n} helper${n === 1 ? '' : 's'} came to you!`, '#9effc0'); redraw(); };
      body.querySelectorAll('[data-h]').forEach((b) => (b.onclick = () => {
        const hh = helpers.list.find((x) => x.id === b.dataset.h); if (!hh) return;
        const a = b.dataset.a;
        audio.play('ui');
        if (a === 'follow') { const n = helpers.followJob(hh); ui.toast(n > 1 ? `👣 All ${n} ${helpers.job(hh).replace(/ Lv\d+$/, '')}s follow ${helpers.leaderOf(hh)?.name || 'you'} together` : `👣 ${hh.name} is following ${helpers.leaderOf(hh)?.name || 'you'}`, '#9effc0'); }
        if (a === 'patrol') { game.placingHelper = hh; game.placingPatrol = true; game.placingReinf = null; game.panelReturn = null; ui.closePanel(); ui.toast(`🚶 Click the middle of the area ${hh.name} should patrol (right-click = cancel)`, '#ffe08a'); return; }
        if (a === 'hold') { game.placingHelper = hh; game.placingPatrol = false; game.placingReinf = null; game.panelReturn = null; ui.closePanel(); ui.toast(`✋ Click the block where ${hh.name} should stand (right-click = cancel)`, '#ffe08a'); return; }
        if (a === 'come') { if (hh.down > 0) ui.toast(`😵 ${hh.name} is knocked out`); else helpers.comeHere(hh, player.pos); }
        if (a === 'bag') { ui.closePanel(true); openFromTool(() => openVillagerPanel(hh), () => openRoster()); return; }
        if (a === 'team') { if (!helpers.teams.length) helpers.newTeam(); const t = helpers.cycleTeam(hh); ui.toast(t ? `🏳️ ${hh.name} → ${t.name}` : `🏳️ ${hh.name} has no team`, t?.color || '#ffffff'); }
        redraw();
      }));
      body.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => {
        const t = helpers.teams.find((x) => x.id === b.dataset.t); if (!t) return;
        const a = b.dataset.a;
        audio.play('ui');
        if (a !== 'del') rosterSure = null;
        if (a === 'name') { ui.closePanel(true); openFromTool(() => openTeamName(t), () => openRoster('teams')); return; }
        if (a === 'colour') helpers.cycleColour(t);
        if (a === 'leader') { const l = helpers.cycleLeader(t); ui.toast(l ? `👑 ${l.name} leads ${t.name}` : '👑 Put villagers in the team first', t.color); }
        if (a === 'follow') { helpers.teamOrder(t, 'follow', player.pos); ui.toast(`👣 ${t.name} follows ${helpers.list.find((x) => x.id === t.leader)?.name ? 'its leader, who follows you' : 'you'}`, t.color); }
        if (a === 'hold') { helpers.teamOrder(t, 'hold', player.pos); ui.toast(`✋ ${t.name} holds here`, t.color); }
        if (a === 'come') helpers.teamOrder(t, 'come', player.pos);
        if (a === 'attack') {
          const { o, d } = vr.active ? vr.aimRay() : { o: player.eye(), d: player.dir() };
          const m = monsters.rayHit(o, d, 40)?.monster || monsters.list.filter((x) => x.alive && x.pos.distanceTo(player.pos) < 24).sort((p, q) => p.pos.distanceTo(player.pos) - q.pos.distanceTo(player.pos))[0];
          if (!m) { ui.toast('⚔️ No monster near you to attack'); return; }
          const n = helpers.teamOrder(t, 'attack', player.pos, m);
          ui.toast(n ? `⚔️ ${t.name}: ${n} guard${n === 1 ? '' : 's'} attack the ${m.def.name}!` : `⚔️ ${t.name} has no guards`, t.color);
        }
        if (a === 'del') { if (rosterSure === t.id) { helpers.deleteTeam(t); rosterSure = null; } else rosterSure = t.id; }
        redraw();
      }));
    },
  });
  setRosterReturn();
}
function setRosterReturn() { if (rosterBack && ui.panelOpen) game.panelReturn = { el: document.querySelector('#panel .pbody')?.firstElementChild, fn: rosterBack }; }
function openTeamName(t) {
  const picks = [...TEAM_NAMES].sort(() => Math.random() - 0.5).slice(0, 6);
  ui.openPanel('custom', {
    build(body) {
      body.innerHTML = `<div class="orders vtmenu"><h2>✏️ Name ${t.name}</h2>
        <div class="vtname"><input id="vtNameIn" maxlength="${NAME_MAX}" value="${t.name.replace(/"/g, '&quot;')}"><button class="btn" id="vtSave">✔ Save</button></div>
        <p class="mute small">Or pick one:</p><div class="vtbtns">${picks.map((n) => `<button class="btn small" data-n="${n}">${n}</button>`).join('')}</div>
        <div class="vtbtns"><button class="btn small" id="vtBack">⬅ Back</button></div></div>`;
      const inp = body.querySelector('#vtNameIn');
      const save = (n) => { helpers.renameTeam(t, n); audio.play('ui'); ui.closePanel(true); openRoster('teams'); };
      inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') save(inp.value); if (e.key === 'Escape') { ui.closePanel(true); openRoster('teams'); } };
      body.querySelector('#vtSave').onclick = () => save(inp.value);
      body.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => save(b.dataset.n)));
      body.querySelector('#vtBack').onclick = () => { ui.closePanel(true); openRoster('teams'); };
      if (!vr.active) setTimeout(() => { inp.focus(); inp.select(); }, 30);
    },
  });
}
game.openRoster = openRoster;
// 🔫 E on a guard: put a gun in its hands + give it ammo
function openGuardPanel(hh) {
  ui.openPanel('custom', {
    build(body) {
      const H = HIRE[hh.role], gid = hh.gun && ITEMS[hh.gun.id].gun, G = gid && gunStats(gid, hh.gun.att);
      const held = game.inv.held, heldGun = held && ITEMS[held.id]?.gun;
      body.innerHTML = `<div class="orders"><h2>${helpers.label(hh)}</h2>
        <p class="mute small">Guards only ever shoot monsters — never you, animals or Villagers. They won't fire if you're in the way.</p>
        <div class="arow"><span style="font-size:22px">🔫</span><div class="an"><b>${gid ? ITEMS[hh.gun.id].name : 'No gun'}</b><small>${gid ? `${hh.gun.loaded}/${G.mag} loaded · uses ${ITEMS[G.ammo].name}` : H.name + ' fights with its own weapon'}</small></div>
          ${heldGun ? `<button class="btn small" id="gGive">Give my ${ITEMS[held.id].name}</button>` : ''}${gid ? '<button class="btn small" id="gTake">Take gun back</button>' : ''}</div>
        <div class="arow"><span style="font-size:22px">📦</span><div class="an"><b>Ammo slot</b><small>${hh.ammo ? `${hh.ammo.n} ${ITEMS[hh.ammo.id].name}` : 'empty'} · also takes ammo from Ammo Boxes nearby</small></div>
          ${gid ? `<button class="btn small" id="gAmmo">Give ${ITEMS[G.ammo].name} (${game.inv.count(G.ammo)})</button>` : ''}${hh.ammo ? '<button class="btn small" id="gAmmoBack">Take ammo</button>' : ''}</div>
        <div><button class="btn small" id="gFollow">Follow me</button><button class="btn small" id="gHold">Hold here</button></div></div>`;
      const $ = (q) => body.querySelector(q);
      const redraw = () => { ui.closePanel(true); openGuardPanel(hh); };
      if ($('#gGive')) $('#gGive').onclick = () => { if (hh.gun) game.inv.add(hh.gun.id, 1, { loaded: hh.gun.loaded, att: hh.gun.att }); hh.gun = { ...held }; game.inv.slots[game.inv.sel] = null; game.inv.changed(); helpers.showGun(hh); audio.play('magIn'); redraw(); };
      if ($('#gTake')) $('#gTake').onclick = () => { game.inv.add(hh.gun.id, 1, { loaded: hh.gun.loaded, att: hh.gun.att }); hh.gun = null; helpers.showGun(hh); audio.play('magOut'); redraw(); };
      if ($('#gAmmo')) $('#gAmmo').onclick = () => { const id = G.ammo, n = Math.min(game.inv.count(id), 240 - (hh.ammo?.id === id ? hh.ammo.n : 0)); if (n <= 0) return; if (hh.ammo && hh.ammo.id !== id) game.inv.add(hh.ammo.id, hh.ammo.n); game.inv.remove(id, n); hh.ammo = { id, n: (hh.ammo?.id === id ? hh.ammo.n : 0) + n }; audio.play('magIn'); redraw(); };
      if ($('#gAmmoBack')) $('#gAmmoBack').onclick = () => { game.inv.add(hh.ammo.id, hh.ammo.n); hh.ammo = null; redraw(); };
      $('#gFollow').onclick = () => { hh.order = 'follow'; redraw(); };
      $('#gHold').onclick = () => { hh.order = 'hold'; hh.hold = null; hh.home = player.pos.clone(); redraw(); };
    },
  });
}
// 🧑‍🌾 E on a hired villager: ITS inventory (18 slots) + armour + main / off hand. The gear must match the job.
function openVillagerPanel(hh) {
  const H = HIRE[hh.role];
  const MAIN = { miner: 'Pickaxe', lumberjack: 'Axe', farmer: 'Hoe', builder: 'Blocks', reinforcer: 'Reinforcer' }[hh.role] || 'Weapon / gun';
  const actions = [];
  if (hh.role === 'builder') {
    actions.push({ label: '🏠 Build a house', fn: () => ui.toast(helpers.order(hh, 'house'), '#ffe08a') });
    actions.push({ label: '🧱 Expand platform', fn: () => ui.toast(helpers.order(hh, 'expand'), '#ffe08a') });
    actions.push({ label: '✋ Stop', fn: () => ui.toast(helpers.order(hh, 'stop')) });
  }
  if (H.guard) { actions.push({ label: 'Follow me', fn: () => { hh.order = 'follow'; } }, { label: 'Hold here', fn: () => { hh.order = 'hold'; hh.hold = null; hh.home = player.pos.clone(); } }); }
  else actions.push({ label: 'Work here', fn: () => { hh.order = 'work'; hh.hold = null; hh.home = player.pos.clone(); } }, { label: 'Follow me', fn: () => { hh.order = 'follow'; } });
  ui.openPanel('villager', {
    h: hh, title: helpers.label(hh), mainHint: MAIN, mainIsBlocks: hh.role === 'builder',
    accept: (slot, id) => helpers.accepts(hh, slot, id),
    onChange: () => helpers.dressUp(hh),
    actions,
    info: () => {
      const g = hh.gun && gunStats(ITEMS[hh.gun.id].gun, hh.gun.att);
      return [`🛡 ${Math.round(helpers.defence(hh) * 100)}% protection`, H.guard ? `❤️ ${Math.ceil(hh.hp)}/${Math.round(helpers.maxHp(hh))} · ${guardLvText(hh)} · ${hh.kills} kills` : `⚡ work speed ×${helpers.speed(hh).toFixed(1)}`,
        g ? `🔫 ${hh.gun.loaded}/${g.mag} — put ${ITEMS[g.ammo].name} in its bag (or an Ammo Box nearby)` : '', helpers.taskText(hh)].filter(Boolean).join(' · ');
    },
  });
}
// 🎙️ Settings → Custom Monster Sounds (files from your own computer, kept in this browser only)
game.openCustomSounds = () => {
  ui.openPanel('custom', {
    build(body) {
      const ids = Object.keys(MONSTERS);
      body.innerHTML = `<div class="csnd"><h2>🎙️ Custom Monster Sounds</h2>
        <p class="mute small">Pick sound files from your computer for each monster. <b>Your sounds stay on this computer only</b> (saved in this browser, never uploaded). Empty slots use the game's own sounds.</p>
        <div class="csrow"><button class="btn small" id="csExport">📦 Export sound pack</button><label class="btn small">📥 Import sound pack<input type="file" id="csImport" accept=".json,application/json" hidden></label><span class="mute small">${customSounds.count()} sounds saved</span></div>
        <div class="cslist">${ids.map((id) => `<div class="csmon"><b>${MONSTERS[id].name}</b>${SOUND_SLOTS.map(([slot, label]) => `<div class="csslot"><span>${label}</span>${customSounds.has(id, slot) ? `<i title="${customSounds.name(id, slot)}">🎵 ${customSounds.name(id, slot).slice(0, 18)}</i><button class="btn small" data-play="${id}:${slot}">▶</button><button class="btn small" data-del="${id}:${slot}">✕</button>` : `<label class="btn small">Choose file…<input type="file" accept="audio/*" data-set="${id}:${slot}" hidden></label>`}</div>`).join('')}</div>`).join('')}</div></div>`;
      const redraw = () => { ui.closePanel(true); game.openCustomSounds(); };
      body.querySelectorAll('[data-set]').forEach((inp) => (inp.onchange = async () => {
        const [id, slot] = inp.dataset.set.split(':');
        try { await customSounds.set(id, slot, inp.files[0]); ui.toast('🎵 Sound saved (on this computer only)'); } catch { ui.toast("❌ That file isn't a sound this browser can play"); }
        redraw();
      }));
      body.querySelectorAll('[data-play]').forEach((b) => (b.onclick = () => { const [id, slot] = b.dataset.play.split(':'); audio.previewCustom(id, slot); }));
      body.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { const [id, slot] = b.dataset.del.split(':'); await customSounds.remove(id, slot); redraw(); }));
      body.querySelector('#csExport').onclick = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(customSounds.exportPack());
        a.download = 'one-block-sound-pack.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      };
      body.querySelector('#csImport').onchange = async (e) => { try { const n = await customSounds.importPack(e.target.files[0]); ui.toast(`📥 Imported ${n} sounds`); } catch { ui.toast('❌ Not a One Block sound pack'); } redraw(); };
    },
  });
};
function openOrders() {
  ui.openPanel('custom', {
    build(body) {
      const L = helpers.list;
      body.innerHTML = `<div class="orders"><h2>🧑‍🌾 Your helpers</h2>${L.length ? '' : '<p class="mute">No helpers yet. Find a Villager (they pop out of the One Block), press E and hire one with emeralds.</p>'}<div class="ammolist"></div></div>`;
      const box = body.querySelector('.ammolist');
      L.forEach((hh) => {
        const H = HIRE[hh.role];
        const e = document.createElement('div');
        e.className = 'arow';
        e.innerHTML = `<span style="font-size:24px">${H.icon}</span><div class="an"><b>${helpers.label(hh)}</b><small>${hh.down > 0 ? `knocked out — back in ${Math.ceil(hh.down)} s` : H.guard ? `❤️ ${Math.ceil(hh.hp)} · ${hh.kills} kills · ${hh.order === 'follow' ? 'following you' : 'holding'}` : hh.order === 'follow' ? 'following you' : 'working'}</small></div>
          ${H.guard ? '<button class="btn small" data-o="gun">🔫 Gun</button><button class="btn small" data-o="follow">Follow</button><button class="btn small" data-o="hold">Hold here</button>' : '<button class="btn small" data-o="work">Work here</button><button class="btn small" data-o="follow">Follow</button>'}<button class="btn small" data-o="dismiss">Dismiss</button>`;
        e.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
          const o = b.dataset.o;
          if (o === 'gun') { ui.closePanel(true); openVillagerPanel(hh); return; }
          if (o === 'dismiss') { if (b.dataset.sure) { helpers.remove(hh); } else { b.dataset.sure = 1; b.textContent = 'Sure?'; return; } }
          else { hh.order = o; hh.hold = null; if (o !== 'follow') hh.home = player.pos.clone(); }
          audio.play('ui');
          ui.closePanel(true); openOrders();
        }));
        box.appendChild(e);
      });
    },
  });
}
// ---------- 🔧 attachments: Z = inspect your gun and fit parts, or use the Attachment Table (also crafts them) ----------
function openAttach(table) {
  const stack = game.inv.held;
  const it = stack && ITEMS[stack.id];
  if (!table && !it?.gun) return;
  vm.inspect = !!it?.gun;
  vm.inspectYaw = 1.2; vm.inspectPitch = 0.15;
  ui.openPanel('custom', {
    build(body) {
      const s2 = game.inv.held, gun = s2 && ITEMS[s2.id]?.gun;
      const slots = gun ? gunSlots(vm.model) : [];
      s2 && (s2.att ||= {});
      const SLOTN = { optic: '🔭 Sight', muzzle: '🔇 Muzzle', side: '🔴 Side (laser)', under: '✊ Under (grip)', mag: '📦 Magazine', stock: '🪵 Stock' };
      const G = gun ? gunStats(gun, s2.att) : null;
      body.innerHTML = `<div class="attach ${table ? '' : 'inspect'}"><h2>🔧 ${gun ? ITEMS[s2.id].name : 'Attachment Table'}</h2>
        ${gun ? `<p class="mute small">Drag on the screen to turn the gun. Pick a part for each slot.</p>
        <div class="atslots">${slots.map((sl) => {
          const own = Object.entries(ATTACHMENTS).filter(([aid, A]) => A.slot === sl && (game.inv.count(aid) > 0 || s2.att[sl] === aid));
          return `<label>${SLOTN[sl]} <select data-sl="${sl}"><option value="">— none —</option>${own.map(([aid, A]) => `<option value="${aid}" ${s2.att[sl] === aid ? 'selected' : ''}>${A.name}${s2.att[sl] === aid ? '' : ' (x' + game.inv.count(aid) + ')'}</option>`).join('')}</select></label>`;
        }).join('')}</div>
        <div class="atstats">Zoom ${G.zoom.toFixed(1)}× · Spread ${G.spread.toFixed(2)}° · Recoil ${G.recoil.toFixed(1)} · Mag ${G.mag} · Noise ${Math.round(G.noise * 100)}%</div>` : '<p class="mute">Hold a gun to fit parts.</p>'}
        ${table ? `<div class="lbl">🛠️ Make parts</div><div class="ammolist">${Object.entries(ATTACH_RECIPES).map(([aid, cost]) => `<div class="arow"><img src="${itemIcon(aid)}"><div class="an"><b>${ATTACHMENTS[aid].name}</b><small>${ATTACHMENTS[aid].slot}</small><span class="have">You have ${game.inv.count(aid)}</span></div><div class="costs">${Object.entries(cost).map(([id, n]) => `<span class="cost ${game.inv.count(id) >= n ? 'ok' : 'no'}"><img src="${itemIcon(id)}">${game.inv.count(id)}/${n}</span>`).join('')}</div><button class="btn small" data-make="${aid}">Make</button></div>`).join('')}</div>` : ''}
      </div>`;
      body.querySelectorAll('select[data-sl]').forEach((sel) => (sel.onchange = () => {
        const sl = sel.dataset.sl, old = s2.att[sl], nw = sel.value || null;
        if (old) game.give(old, 1);
        if (nw) game.inv.remove(nw, 1);
        if (nw) s2.att[sl] = nw; else delete s2.att[sl];
        audio.play(nw ? 'magIn' : 'magOut');
        game.inv.changed();
        ui.closePanel(true); openAttach(table);
      }));
      body.querySelectorAll('[data-make]').forEach((b) => (b.onclick = () => {
        const aid = b.dataset.make, cost = ATTACH_RECIPES[aid];
        if (!Object.entries(cost).every(([id, n]) => game.inv.count(id) >= n)) { audio.play('dry'); return; }
        for (const [id, n] of Object.entries(cost)) game.inv.remove(id, n);
        game.give(aid, 1);
        audio.play('levelUp');
        ui.closePanel(true); openAttach(table);
      }));
    },
  });
  ui.onClosed = () => { vm.inspect = false; };
}
// drag on the screen while inspecting = turn the gun
let inspDrag = null;
addEventListener('pointerdown', (e) => { if (vm.inspect && e.target.id === 'panel') inspDrag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => { if (inspDrag && vm.inspect) { vm.inspectYaw += (e.clientX - inspDrag.x) * 0.01; vm.inspectPitch = Math.max(-1, Math.min(1, vm.inspectPitch + (e.clientY - inspDrag.y) * 0.01)); inspDrag = { x: e.clientX, y: e.clientY }; } });
addEventListener('pointerup', () => { inspDrag = null; });
// ---------- 🌾 farming ----------
const SEED_OF = { wheat: 'wheatSeeds', carrot: 'carrot', potato: 'potato', pumpkin: 'pumpkinSeeds' };
function cropDrops(b) {
  if (b.stage < 3) return [[SEED_OF[b.crop], 1]];
  if (b.crop === 'wheat') return [['wheat', irand(1, 2)], ['wheatSeeds', irand(1, 2)]];
  if (b.crop === 'carrot') return [['carrot', irand(2, 3)]];
  if (b.crop === 'potato') return [['potato', irand(2, 3)]];
  return [['pumpkin', 1], ['pumpkinSeeds', irand(0, 1) || 1]];
}
function plantCrop(crop, x, y, z) {
  world.set(x, y, z, B(`${crop}Crop0`));
  game.run.crops[keyOf(x, y, z)] = game.run.clock + CROP_STAGE_SECONDS * rand(0.8, 1.2);
}
// right-click: a hoe turns Turf / Loam into Farmland; seeds (or a carrot / potato) plant on Farmland
function tryFarm(hit) {
  const s = game.inv.held, it = s && ITEMS[s.id];
  if (!it) return false;
  const n = world.get(hit.x, hit.y, hit.z);
  const above = world.get(hit.x, hit.y + 1, hit.z);
  if (it.tool === 'shovel' && BLOCK_BY_NUM[n]?.cross && !BLOCK_BY_NUM[n]?.crop && (world.get(hit.x, hit.y - 1, hit.z) === B('mossyTurf') || world.get(hit.x, hit.y - 1, hit.z) === B('loam'))) { // aiming at grass on top: path the ground under it
    world.set(hit.x, hit.y, hit.z, 0); world.set(hit.x, hit.y - 1, hit.z, B('dirtPath'));
    audio.play('dig', { mat: 'dirt' }); player.swing = 1; vm.swing();
    return true;
  }
  if (it.tool === 'shovel' && (n === B('mossyTurf') || n === B('loam')) && !above) { // 🟫 v20: right-click grass / loam with a shovel = a Dirt Path
    world.set(hit.x, hit.y, hit.z, B('dirtPath'));
    audio.play('dig', { mat: 'dirt' }); player.swing = 1; vm.swing();
    return true;
  }
  if (it.tool === 'hoe' && (n === B('mossyTurf') || n === B('loam')) && !above) {
    world.set(hit.x, hit.y, hit.z, B('farmland'));
    audio.play('dig', { mat: 'dirt' }); player.swing = 1; vm.swing();
    return true;
  }
  if (it.plant && n === B('farmland') && !above) {
    plantCrop(it.plant, hit.x, hit.y + 1, hit.z);
    game.inv.useHeld(1);
    audio.play('place', { mat: 'leaf' });
    return true;
  }
  return false;
}
function growCrops(run) {
  for (const [k, t] of Object.entries(run.crops)) {
    if (run.clock < t) continue;
    const [x, y, z] = k.split(',').map(Number);
    const b = BLOCK_BY_NUM[world.get(x, y, z)];
    if (!b?.crop || b.stage >= 3) { delete run.crops[k]; continue; }
    world.set(x, y, z, B(`${b.crop}Crop${b.stage + 1}`));
    if (b.stage + 1 >= 3) delete run.crops[k];
    else run.crops[k] = run.clock + CROP_STAGE_SECONDS * rand(0.8, 1.2);
  }
}
// for the hired Farmer
game.farm = {
  ready(home, r = 10) { for (let x = Math.floor(home.x - r); x <= home.x + r; x++) for (let z = Math.floor(home.z - r); z <= home.z + r; z++) for (let y = Math.floor(home.y) - 3; y <= home.y + 3; y++) { const b = BLOCK_BY_NUM[world.get(x, y, z)]; if (b?.crop && b.stage === 3) return [x, y, z]; } return null; },
  emptyFarmland(home, r = 10) { for (let x = Math.floor(home.x - r); x <= home.x + r; x++) for (let z = Math.floor(home.z - r); z <= home.z + r; z++) for (let y = Math.floor(home.y) - 3; y <= home.y + 3; y++) if (world.get(x, y, z) === B('farmland') && !world.get(x, y + 1, z)) return [x, y + 1, z]; return null; },
  harvest([x, y, z], sink) {
    const b = BLOCK_BY_NUM[world.get(x, y, z)];
    if (!b?.crop) return;
    for (const [id, n] of cropDrops(b)) if (!sink(id, n)) dropItem(id, n, x, y, z, false);
    fx.burst(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), ['#6ba83a', '#e0c25a'], 8, 1.5, 0.06, 0.6, 4);
    world.set(x, y, z, 0);
    delete game.run.crops[keyOf(x, y, z)];
    plantCrop(b.crop, x, y, z); // replant
  },
  plant(spot, crop) { plantCrop(crop, ...spot); },
};
// ---------- 🛏️ beds ----------
function placeBed(hit) {
  const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
  const fx2 = -Math.sin(player.yaw), fz2 = -Math.cos(player.yaw);
  const dx = Math.abs(fx2) > Math.abs(fz2) ? Math.sign(fx2) : 0, dz = dx ? 0 : Math.sign(fz2);
  if (world.get(x, y, z) || world.get(x + dx, y, z + dz) || !world.solid(x, y - 1, z) || !world.solid(x + dx, y - 1, z + dz)) { ui.toast('🛏️ A bed needs 2 free blocks on solid ground'); return false; }
  world.set(x, y, z, B('bedFoot'));
  world.set(x + dx, y, z + dz, B('bedHead'));
  game.inv.useHeld(1);
  audio.play('place', { mat: 'wood' });
  ui.toast('🛏️ Bed placed! Press E on it to set your respawn point (and sleep at night).');
  return true;
}
function breakBedPartner(x, y, z, id) {
  const other = id === 'bedFoot' ? B('bedHead') : B('bedFoot');
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (world.get(x + dx, y, z + dz) === other) { world.set(x + dx, y, z + dz, 0); return; }
}
function bedSpots() {
  const out = [];
  world.forEach((x, y, z, n) => { if (n === B('bedFoot') || n === B('bedHead')) out.push(new THREE.Vector3(x + 0.5, y + 1, z + 0.5)); });
  return out;
}
// 🌍 a safe place to stand near (x, z): real ground at the surface (not water, leaves, a cave or the void)
function wildSafeSpot(x0, z0) {
  for (let r = 0; r < 40; r += 2) for (let a = 0; a < (r ? 12 : 1); a++) {
    const x = Math.floor(x0 + Math.cos(a * Math.PI / 6) * r), z = Math.floor(z0 + Math.sin(a * Math.PI / 6) * r);
    wild?.preload(new THREE.Vector3(x, 0, z), 1);
    for (let y = (wild?.H || 96) - 2; y > 1; y--) {
      const b = BLOCK_BY_NUM[world.get(x, y, z)];
      if (!b || b.id === 'air' || b.cross) continue;
      if (b.water || /Leaves|leaf/i.test(b.id) || b.noCollide) break; // water / tree top: try somewhere else
      if (!world.solid(x, y + 1, z) && !world.solid(x, y + 2, z)) return new THREE.Vector3(x + 0.5, y + 1.02, z + 0.5);
      break;
    }
  }
  return new THREE.Vector3(x0, (wild?.heightAt(Math.floor(x0), Math.floor(z0)) ?? 60) + 2, z0);
}
// 🧑‍🌾 v27 fix (kid: "WHEN THE VILLAGERS GOT HURT AND RECOVER THE VILLAGERS ARENT THERE"): where a knocked-out (or fallen)
// helper comes back. Before, it was (0.5, top, 1.5): beside the One Block, over the void on a new island (fell forever),
// and in the Wild World a cave under 0,0. Now: your bed / the nearest bed → right next to you → on top of the One Block.
const standable = (x, y, z) => world.solid(x, y - 1, z) && !world.solid(x, y, z) && !world.solid(x, y + 1, z);
function helperRespawnSpot(p) {
  const run = game.run, sp = run?.spawn;
  if (sp) { const n = world.get(Math.floor(sp[0]), Math.floor(sp[1]) - 1, Math.floor(sp[2])); if (n === B('bedFoot') || n === B('bedHead')) return new THREE.Vector3(sp[0], sp[1], sp[2]); }
  if (!run?.wild) { const b = game.nearestBed(p); if (b) return b; }
  const P = player.pos, py = Math.floor(P.y + 0.05);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1], [0, 0]]) for (const dy of [0, 1, -1]) {
    const x = Math.floor(P.x) + dx, z = Math.floor(P.z) + dz, y = py + dy;
    if (standable(x, y, z)) return new THREE.Vector3(x + 0.5, y, z + 0.5);
  }
  if (run?.wild) return wildSafeSpot(P.x + 1, P.z);
  return new THREE.Vector3(0.5, topOfOneBlock(), 0.5);
}
function respawnPoint() {
  const run = game.run, sp = run?.spawn;
  if (run?.wild && run.dim === 'cinder') switchDim('over'); // dying in the Cinderdeep sends you home
  if (sp) {
    const v = new THREE.Vector3(...sp);
    if (run.wild) wild?.preload(v, 1); // 🛏️ v33: load the bed's spot first (it can be far from where you died)
    const n = world.get(Math.floor(sp[0]), Math.floor(sp[1]) - 1, Math.floor(sp[2]));
    if (n === B('bedFoot') || n === B('bedHead')) return world.solid(v.x, v.y + 0.3, v.z) || world.solid(v.x, v.y + 1.4, v.z) ? safeSpotNear(v) : v; // a block on the bed → stand next to it
  }
  if (run?.wild) { const w = run.wildSpawn || [0.5, 60, 0.5]; return wildSafeSpot(w[0], w[2]); }
  return new THREE.Vector3(0.5, topOfOneBlock(), 0.5);
}
game.nearestBed = (p) => { let best = null, bd = 1e9; for (const b of bedSpots()) { const d = b.distanceTo(p); if (d < bd) { bd = d; best = b; } } return best; };
function useBed(hit) {
  const run = game.run;
  run.spawn = [hit.x + 0.5, hit.y + 1, hit.z + 0.5];
  const phase = phaseOf(run.time).id;
  const blood = game.forceBlood || (run.night > 0 && run.night % BLOOD_MOON_EVERY === 0);
  if (phase === 'night' || phase === 'midnight' || phase === 'dusk') {
    if (blood && phase !== 'dusk') { ui.toast("🩸 You can't sleep during a Blood Moon!", '#ff5a5a'); return; }
    if (monsters.list.some((m) => m.alive && m.pos.distanceTo(player.pos) < SLEEP_MONSTER_RADIUS)) { ui.toast("👾 You can't sleep — monsters are nearby!", '#ff9a5a'); return; }
    ui.fade(true);
    setTimeout(() => {
      if (run.time < 0.9) { if (run.time < nightStartT()) { run.night++; } run.time = 0.9; }
      monsters.fadeAway((m) => !m.guardian);
      ui.fade(false);
      ui.banner('GOOD MORNING', '😴 You slept until dawn. Respawn point set.', 'gold');
      audio.play('rooster');
    }, 900);
    return;
  }
  ui.toast('🛏️ Respawn point set! (sleep here at night to skip to dawn)', '#7dff9e');
  audio.play('ui');
}
const nightStartT = () => PHASES.find((p) => p.id === 'night').from;
// ---------- 🌙 night platforms crumble after PLATFORM_LIFETIME_DAYS days ----------
const crackMeshes = new Map(); // platform key -> [meshes]
const falling = [];
function platformCells(p) {
  const out = [];
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
    if (Math.hypot(x, z) > 3.6) continue;
    for (let y = -3; y <= 7; y++) if (world.get(p.x + x, p.y + y, p.z + z)) out.push([p.x + x, p.y + y, p.z + z]);
  }
  return out;
}
function crackPlatform(p) {
  if (crackMeshes.has(p.key)) return;
  const ms = [];
  const mat = new THREE.MeshBasicMaterial({ map: crackTex[4], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const [x, y, z] of platformCells(p)) {
    if (world.get(x, y + 1, z)) continue; // only the top faces
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(x + 0.5, y + 1.01, z + 0.5);
    scene.add(m); ms.push(m);
  }
  crackMeshes.set(p.key, ms);
}
function warnPlatforms(run) {
  for (const p of run.platforms) {
    if (p.gone) continue;
    if (run.stats.nights - p.born === PLATFORM_LIFETIME_DAYS - 1) {
      crackPlatform(p);
      ui.toast(`⚠️ Night ${p.night} platform will collapse at dawn!`, '#ffb36b');
      audio.play('crumble', { pos: new THREE.Vector3(p.x, p.y, p.z) });
    }
  }
}
function collapsePlatforms(run, quiet = false) {
  let n = 0;
  for (const p of run.platforms) {
    if (p.gone || run.stats.nights - p.born < PLATFORM_LIFETIME_DAYS) continue;
    p.gone = true;
    n++;
    const at = new THREE.Vector3(p.x + 0.5, p.y, p.z + 0.5);
    for (const m of monsters.list) if (m.platform === p && m.alive) { m.alive = false; m.dying = 0.6; }
    // blocks tumble into the void
    for (const [x, y, z] of platformCells(p)) {
      const n = world.get(x, y, z);
      if (n === B('oneBlock')) continue;
      const b = BLOCK_BY_NUM[n];
      world.set(x, y, z, 0);
      delete run.chests[keyOf(x, y, z)];
      if (falling.length < 60 && b.tiles && !b.cross && !b.torch) {
        const mesh = buildHeldBlock(b.id, 1);
        mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
        scene.add(mesh);
        falling.push({ mesh, v: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2), spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(4), life: 4 + Math.random() });
      }
    }
    delete run.chests[p.key];
    for (const m of crackMeshes.get(p.key) || []) scene.remove(m);
    crackMeshes.delete(p.key);
    for (const s of platformLabels) if (s.userData.platform === p) scene.remove(s);
    fx.burst(at, ['#3a3350', '#1b1726', '#7a5cc0'], 40, 4, 0.18, 1.2, 6, { spread: 4 });
    audio.play('pound', { pos: at });
    audio.play('crumble', { pos: at });
    if (player.pos.distanceTo(at) < 30) player.shake = Math.min(1.5, player.shake + 0.8);
    if (!quiet) ui.banner(`NIGHT ${p.night} PLATFORM COLLAPSED`, 'It crumbled into the void... 🌑', 'night');
  }
  return n;
  run.platforms = run.platforms.filter((p) => !p.gone);
}
function updateFalling(dt) {
  for (let i = falling.length - 1; i >= 0; i--) {
    const f = falling[i];
    f.life -= dt; f.v.y -= 14 * dt;
    f.mesh.position.addScaledVector(f.v, dt);
    f.mesh.rotation.x += f.spin.x * dt; f.mesh.rotation.z += f.spin.z * dt;
    if (f.life <= 0) { scene.remove(f.mesh); falling.splice(i, 1); }
  }
}
function growSaplings(run) {
  for (const [k, t] of Object.entries(run.saplings)) {
    if (run.clock < t) continue;
    const [x, y, z] = k.split(',').map(Number);
    delete run.saplings[k];
    if (world.get(x, y, z) !== B('sapling')) continue;
    // grow a tree (only into empty space)
    const put = (a, b, c, id) => { if (!world.get(a, b, c) || (a === x && b === y && c === z)) world.set(a, b, c, B(id)); };
    for (let h = 0; h < 4; h++) put(x, y + h, z, 'driftLog');
    for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) for (let h = 3; h <= 4; h++) if (Math.abs(a) + Math.abs(c) < 4 && !(a === 0 && c === 0 && h === 3)) put(x + a, y + h, z + c, 'gloomleaf');
    put(x, y + 5, z, 'gloomleaf');
    fx.burst(new THREE.Vector3(x + 0.5, y + 1, z + 0.5), ['#4f8a3a', '#7bbf55'], 16, 2, 0.08, 0.8, 2);
    audio.play('levelUp');
  }
}
function tickKilns(dt) {
  for (const [key, k] of Object.entries(game.run.kilns)) {
    // 🔥 the kiln's front glows while it smelts
    const lit = k.burn > 0;
    if (!!k.lit !== lit) {
      const [x, y, z] = key.split(',').map(Number);
      const n = world.get(x, y, z);
      if (n === B('kiln') || n === B('kilnLit')) { k.lit = lit; world.set(x, y, z, B(lit ? 'kilnLit' : 'kiln')); }
      else delete game.run.kilns[key];
    }
    const out = k.in && SMELT[k.in.id];
    const canOut = out && (!k.out || (k.out.id === out && k.out.n < 64));
    if (k.burn <= 0 && canOut && k.fuel) { k.burn = FUEL[k.fuel.id] * SMELT_SECONDS; k.fuel.n--; if (k.fuel.n <= 0) k.fuel = null; }
    if (k.burn > 0) {
      k.burn -= dt;
      if (canOut) {
        k.prog += dt / SMELT_SECONDS;
        if (k.prog >= 1) {
          k.prog = 0;
          k.in.n--; if (k.in.n <= 0) k.in = null;
          if (k.out) k.out.n++; else k.out = { id: out, n: 1 };
        }
      } else k.prog = 0;
    } else k.prog = Math.max(0, k.prog - dt);
  }
  ui._kilnTick?.();
}

// ----- monsters spawning -----
// 🌑 a dark spot: a roof over it (or a dark stage) and no torch / light near
function isDarkSpot(x, y, z, stage) {
  if (monsters.nearTorch(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), 6)) return false;
  for (let h = 2; h <= 8; h++) if (world.solid(x, y + h, z)) return true;
  return [1, 6, 7, 8].includes(stage) && Math.random() < 0.25; // The Mines / Deepdark / Bonefields / Nightmare are gloomy
}
let daySpawnT = 20;
function spawnDayMonsters(dt, run) {
  if (run.night < MONSTER_START_DAY) return; // 🗓️ the first days are safe
  daySpawnT -= dt;
  if (daySpawnT > 0) return;
  daySpawnT = rand(15, 28);
  if (monsters.list.filter((m) => m.alive && m.daySpawn).length >= 2) return;
  const stage = obPhaseIndex(run.ob);
  for (let i = 0; i < 30; i++) {
    const x = Math.floor(player.pos.x + rand(-18, 18)), z = Math.floor(player.pos.z + rand(-18, 18));
    if (Math.hypot(x - player.pos.x, z - player.pos.z) < 6) continue;
    for (let y = Math.floor(player.pos.y) + 4; y >= Math.floor(player.pos.y) - 4; y--) {
      if (!monsters.standable(x, y, z)) continue;
      if (!isDarkSpot(x, y, z, stage)) break;
      const id = weighted({ hollowDweller: 50, paleCrawler: 20, knocker: 15, grinToon: 15 });
      audio.voice(id, 'warn', new THREE.Vector3(x + 0.5, y, z + 0.5), 0.9);
      const m = monsters.spawn(id, new THREE.Vector3(x + 0.5, y, z + 0.5), { hpMult: DIFFICULTY[run.diff].monsterHp });
      m.daySpawn = true;
      if (Math.random() < 0.6) audio.play('whisper', { pos: m.pos, vol: 0.7 });
      return;
    }
  }
}
// 🎯 v18: how much is already around you, and how much a night allows (Wild World)
function horrorNear() { return monsters.list.filter((m) => m.alive && !m.def.wild && !m.guardian && m.pos.distanceTo(player.pos) < 80).length; }
function threatNear() {
  let t = 0;
  for (const m of monsters.list) if (m.alive && !m.guardian && m.pos.distanceTo(player.pos) < 48) t += m.def.wild ? (m.id === 'hollowBat' ? 0.34 : 1) : WILD_THREAT_HORROR;
  // v19 fix: also count monsters that are on their way — spawns still in their 3–8 s warning, and horror encounters that started but haven't shown up yet
  for (const p of pendingSpawns) t += (p.n || 1) * (MONSTERS[p.id]?.wild ? (p.id === 'hollowBat' ? 0.34 : 1) : WILD_THREAT_HORROR);
  t += (encounters?.unseen || 0) * WILD_THREAT_HORROR;
  return t;
}
function threatBudget(run) { const blood = run.night % BLOOD_MOON_EVERY === 0 && run.night > 0; return run.night < MONSTER_START_DAY ? WILD_THREAT_BUDGET_EARLY : blood ? WILD_THREAT_BUDGET_BLOOD : WILD_THREAT_BUDGET; }
function horrorMayStart(run) { if (!run.wild) return true; const blood = run.night % BLOOD_MOON_EVERY === 0 && run.night > 0; return horrorNear() < (blood ? WILD_HORROR_MAX_BLOOD : WILD_HORROR_MAX) && threatNear() + WILD_THREAT_HORROR <= threatBudget(run); }
function monsterCap(run, blood) {
  let cap = 2;
  for (const [n, c] of MONSTER_CAP) if (run.night >= n) cap = c;
  return Math.max(1, Math.round(cap * DIFFICULTY[run.diff].monsterCount * (blood ? BLOOD_MOON_MONSTER_MULT * (run.night === 5 ? FIRST_BLOOD_MOON_MULT : 1) : 1)));
}
function spawnMonsters(dt, run, phase, blood) {
  if (game.noSpawn || run.wild) return; // Wild World: horror only through encounters (v18)
  if (run.night < MONSTER_START_DAY) return; // 🗓️ nights 1–2: no monsters
  if (phase.id !== 'night' && phase.id !== 'midnight') { spawnDayMonsters(dt, run); return; }
  if (!blood) return; // normal nights: monsters come as horror ENCOUNTERS (encounters.js), not a stream
  spawnT += dt * 0.5; // Blood Moon: encounters + some extra monsters (at half the old speed)
  spawnT -= dt;
  if (spawnT > 0) return;
  spawnT = rand(MONSTER_SPAWN_MIN, MONSTER_SPAWN_MAX) / (blood ? 1.5 : 1);
  const D = DIFFICULTY[run.diff];
  const max = monsterCap(run, blood);
  if (monsters.count() >= max) return;
  const pool = {};
  const stage = obPhaseIndex(run.ob);
  for (const [id, m] of Object.entries(MONSTERS)) if (m.from <= Math.max(1, run.night) && !m.boss && (m.stageFrom ?? 0) <= stage && !(m.gigantic && giantBusy())) pool[id] = spawnWeight(m, blood);
  const id = weighted(pool);
  const def = MONSTERS[id];
  const n = Math.min(def.pack ? irand(2, def.pack) : 1, max - monsters.count());
  for (let i = 0; i < n; i++) {
    let landing = null;
    for (let tries = 0; tries < 6 && !landing; tries++) {
      const l = monsters.landingNear(player.pos);
      if (l && !monsters.nearTorch(l, TORCH_SAFE_RADIUS) && l.distanceTo(player.pos) > 4) landing = l;
    }
    if (!landing) { const a = rand(0, 6.28); landing = new THREE.Vector3(0.5 + Math.cos(a) * 2.5, topOfOneBlock(), 0.5 + Math.sin(a) * 2.5); if (landing.distanceTo(player.pos) < 2) continue; }
    const opts = { hpMult: D.monsterHp * (1 + run.night * 0.05), dmgMult: 1, blood };
    if (id === 'hanger') {
      const anchor = monsters.findCeiling(player.pos);
      if (anchor) monsters.spawnHanger(anchor, opts);
      continue;
    }
    warnThenSpawn(id, landing, () => { // 😱 its warning sound first, then it rises
      if (id === 'mimic' || id === 'watcher' || id === 'copycat') {
        const far = monsters.landingNear(player.pos) || landing;
        monsters.spawn(id, far, opts);
      } else {
        const a = rand(0, 6.28);
        const start = landing.clone().add(new THREE.Vector3(Math.cos(a) * 8, -14, Math.sin(a) * 8));
        monsters.spawn(id, start, { ...opts, emerge: true, landing });
      }
    });
  }
  if (Math.random() < 0.5) audio.play(def.sound === 'static' ? 'whisper' : def.sound, { pos: player.pos.clone().add(new THREE.Vector3(rand(-10, 10), 0, rand(-10, 10))), vol: 0.6 });
}

// 🕳️ The Dark: the light dies around you, a jump scare (gentle if "Reduce jump scares" is on), then 20–40 s of
// Weakness (less damage), Slowness and Starvation (hunger drains fast). No flashing or strobe.
game.effects = {};
function theDarkArrives(m) {
  const now = game.run?.clock || 0;
  for (const k of ['weakness', 'slowness', 'starvation']) game.effects[k] = now + 20 + Math.random() * 20;
  game.darkT = 8;
  ui.jumpScare?.(!settings.reduceScares);
  audio.voice('theDark', 'attack', player.pos, 1.2);
  ui.toast('🕳️ The Dark found you... you feel weak, slow and hungry', '#c9a6ff');
}
function updateEffects(dt) {
  const now = game.run?.clock || 0, E = game.effects;
  for (const k of Object.keys(E)) if (E[k] <= now) delete E[k];
  ui.setEffects?.(Object.entries(E).map(([k, until]) => [k, Math.ceil(until - now)]));
  game.darkT = Math.max(0, (game.darkT || 0) - dt);
  ui.darkness?.(Math.min(1, game.darkT / 3)); // the vignette closes in, then slowly opens again
}
// 🌡️ thermal view: light up monster materials (and tint the screen) while aiming a thermal scope
const thermalMats = new Map();
let thermalOn = false;
function setThermal(on) {
  if (on) {
    for (const m of monsters.list) if (m.alive) m.model.group.traverse((o) => { const mt = o.material; if (o.isMesh && mt && mt.emissive && !thermalMats.has(mt)) { thermalMats.set(mt, [mt.emissive.getHex(), mt.emissiveIntensity]); mt.emissive.setHex(0xff6a1a); mt.emissiveIntensity = 1.6; } });
  } else if (thermalOn) { for (const [mt, [hex, k]] of thermalMats) { mt.emissive.setHex(hex); mt.emissiveIntensity = k; } thermalMats.clear(); }
  if (on !== thermalOn) document.body.classList.toggle('thermal', on);
  thermalOn = on;
}
// ---------- 🌍 Wild World mobs + animals ----------
const WILD_NIGHT = { rotwalker: 5, bonebow: 3, thicketSpider: 2, treeper: 1.1 }; // v20: Treepers ~10 % (kid: "treepers spawn at night not that much")
let wildSpawnT = 3, animalSpawnT = 5, dayEncT = 120;
// 🔔 v18 (kid: "the monsters just appear out of nowhere without any scary sounds"): every group is announced 3–8 s BEFORE it
// appears — its own warning sound (now heard from far away), a subtitle with an arrow toward it — then it rises out of the ground
const WARN_TEXT = { rotwalker: '🧟 Groaning… somewhere out there', bonebow: '🦴 Bones rattling in the dark…', thicketSpider: '🕷️ Clicking… lots of little legs…', treeper: '🌿 A hiss in the bushes…', hollowBat: '🦇 A cloud of wings is coming…',
  cinderWraith: '🔥 Crackling fire, getting closer…', ashBrute: '🪨 Heavy footsteps in the ash…', magmaHopper: '🟧 Bloop… bloop… bloop…', weeper: '🪼 A sad wail, far away…', charhog: '🐗 Snorting…' };
const pendingSpawns = [];
function dirArrow(at) { const dx = at.x - player.pos.x, dz = at.z - player.pos.z, sy = Math.sin(player.yaw), cy = Math.cos(player.yaw); const ang = Math.atan2(dx * cy - dz * sy, -dx * sy - dz * cy); return ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'][((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8]; }
function warnThenSpawn(id, at, spawnFn, delay = 3 + Math.random() * 5) {
  audio.voice(id, 'warn', at, 1);
  ui.subtitle?.(`${WARN_TEXT[id] || '🔔 You hear something far away…'} ${dirArrow(at)}`);
  pendingSpawns.push({ t: delay, id, at: at.clone(), fn: spawnFn });
  game.warnLog ||= []; game.warnLog.push({ id, warnAt: performance.now(), delay });
  return pendingSpawns[pendingSpawns.length - 1];
}
function updatePendingSpawns(dt) {
  for (let i = pendingSpawns.length - 1; i >= 0; i--) {
    const p = pendingSpawns[i];
    p.t -= dt;
    if (p.t > 1.2 && Math.random() < dt * 0.4) audio.voice(p.id, 'idle', p.at, 0.6); // it's getting closer…
    if (p.t <= 0) { pendingSpawns.splice(i, 1); if (!game.noSpawn && game.mode === 'run') { p.fn(); (game.spawnLog ||= []).push({ id: p.id, at: performance.now() }); } }
  }
}
// 🏘️ v18 structures: villagers + a Gunsteel Golem in villages, monster cages in dungeons
let structT = 0;
function updateStructures(dt, run) {
  const P = player.pos;
  structT -= dt;
  if (structT <= 0) {
    structT = 1;
    const near = [...(wild?.structuresNear?.(P, 72) || []), ...structTool.near(P, 72)]; // 🏗️ v49E + the ones you placed with the Structure Tool
    game.nearStructures = near;
    run.villages ||= {};
    for (const st of near) {
      if (st.type === 'village' && !run.villages[st.id] && Math.hypot(st.x - P.x, st.z - P.z) < 56) { // villagers move in the first time you come
        run.villages[st.id] = 1;
        // 🏘️ v20: one villager per job (blacksmith, librarian, farmer, rancher, gunsmith, mason) + animals in the pens
        (st.jobs || []).forEach(([prof, x, y, z], i) => { const g = world.groundBelow(x + 0.5, y + 4, z + 0.5); if (g !== null) animals.spawn('villager', new THREE.Vector3(x + 0.5, g, z + 0.5), { prof, vid: st.id, bed: st.beds?.[i % (st.beds.length || 1)] }); });
        for (const p of st.pens || []) for (let i = 0; i < 3; i++) animals.spawn(p.kind, new THREE.Vector3(p.x + 0.5 + (i - 1) * 1.5, p.y + 0.2, p.z + 0.5 + (i % 2)), { pen: [p.x, p.z] });
      }
      // 🏘️ v20: a village with nobody left fills up again after 5 minutes (2–3 newcomers)
      if (st.type === 'village' && run.villages[st.id]) {
        const folk = animals.list.filter((a) => a.vid === st.id).length;
        run.villageEmpty ||= {};
        if (folk) delete run.villageEmpty[st.id];
        else if (!run.villageEmpty[st.id]) run.villageEmpty[st.id] = run.clock || 0;
        else if ((run.clock || 0) - run.villageEmpty[st.id] > 300 && Math.hypot(st.x - P.x, st.z - P.z) < 64) {
          delete run.villageEmpty[st.id];
          const jobs = Object.keys(PROFESSIONS);
          for (let i = 0; i < 2 + irand(0, 1); i++) { const h = st.homes[i % st.homes.length]; const g = world.groundBelow(h[0] + 0.5, h[1] + 4, h[2] + 0.5); if (g !== null) animals.spawn('villager', new THREE.Vector3(h[0] + 0.5, g, h[2] + 0.5), { prof: jobs[irand(0, jobs.length - 1)], vid: st.id, bed: st.beds?.[i % (st.beds.length || 1)] }); }
          ui.toast('🏘️ New villagers have moved into the village!', '#2fd66d');
        }
      }
      if (!game.noSpawn) for (const s of st.spawners || []) { // 🕳️ a monster cage keeps making mobs while you're close
        if (world.get(s[0], s[1], s[2]) === B('cinderSpawner')) { /* 🏗️ v49E a placed Cinder Fortress spawner (anywhere) */
          const sp = new THREE.Vector3(s[0] + 0.5, s[1] + 1, s[2] + 0.5);
          if (sp.distanceTo(P) > 20 || Math.random() > 0.15) continue;
          if (monsters.list.filter((m) => m.alive && m.def.cinder && m.pos.distanceTo(sp) < 10).length >= 3) continue;
          fx.burst(sp.clone(), ['#ff8a2a', '#ffd27a'], 14, 2, 0.08, 0.6, -2, { spread: 0.6 });
          monsters.spawn(Math.random() < 0.6 ? 'cinderWraith' : 'ashBrute', sp, { huge: false });
          continue;
        }
        if (world.get(s[0], s[1], s[2]) !== B('monsterSpawner')) continue;
        const sp = new THREE.Vector3(s[0] + 0.5, s[1], s[2] + 0.5);
        if (sp.distanceTo(P) > 16 || Math.random() > 0.2) continue;
        if (monsters.list.filter((m) => m.alive && m.pos.distanceTo(sp) < 8).length >= 3 || threatNear() >= threatBudget(run)) continue;
        const id = weighted({ rotwalker: 3, bonebow: 2, thicketSpider: 2 });
        const o = spawnOpts(); o.huge = false;
        fx.burst(sp.clone().setY(sp.y + 0.6), ['#2a1a22', '#7a2a3a'], 10, 1.5, 0.08, 0.6, -1);
        monsters.spawn(id, sp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)), o);
      }
    }
  }
  golems.update(dt, (game.nearStructures || []).filter((s) => s.type === 'village'), P, onMonsterKilled);
}
function updateWildMobs(dt, run, phase) {
  updateStructures(dt, run);
  if (game.noSpawn) return;
  const safeDays = run.night < MONSTER_START_DAY; // 🗓️ the first days: only friendly animals
  const P = player.pos;
  const night = phase.id === 'night' || phase.id === 'midnight' || phase.id === 'dusk';
  const surface = wild.heightAt(Math.floor(P.x), Math.floor(P.z));
  const underground = P.y < surface - 5;
  // despawn far-away wild mobs
  for (const m of monsters.list) if (m.alive && m.def.wild && m.pos.distanceTo(P) > 70) { monsters.vanish(m, false); game.wildGraceUntil = (run.clock || 0) + 20; } // you ran away: a short break
  // v13 spawning (kid: "mobs in caves don't spawn again", "groups of 3 or 4", "they spawn on top of you"):
  //  · dark places keep spawning — each spot (8×8 area) just rests 60–120 s after a group came from it
  //  · normal mobs come in groups of 3–4 (Treepers 1–2), 24–40 blocks away, out of your view when possible
  //  · after a mob despawns because you ran away, nothing new spawns for ~20 s
  wildSpawnT -= dt;
  const nowS = run.clock || 0;
  if (wildSpawnT <= 0 && nowS > (game.wildGraceUntil || 0)) {
    const surfaceNight = night && !underground; // 🧟 v16: a proper block-game night on the surface
    wildSpawnT = surfaceNight ? WILD_NIGHT_SPAWN_EVERY * (0.7 + Math.random() * 0.6) : 3 + Math.random() * 3;
    const cap = surfaceNight ? (safeDays ? WILD_NIGHT_MOB_CAP_EARLY : WILD_NIGHT_MOB_CAP) : night ? 6 : underground ? 8 : 2;
    const room = threatBudget(run) - threatNear(); // 🎯 never pile up
    const n = monsters.list.filter((m) => m.alive && m.def.wild).length;
    if (n < cap && room >= 2 && (!safeDays || surfaceNight)) { // the first nights: fewer mobs, but still some (horror monsters wait for night 3)
      let id = night || underground ? weighted(WILD_NIGHT) : null; // v20: no daytime surface spawns (Treepers only come out at night)
      if (underground && (night || P.y < (wild.deep ? 70 : 30)) && Math.random() < 0.1) id = 'hollowBat'; // 🦇 v14: rarely, a whole swarm
      const eye = player.eye(), fwd = player.dir();
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2, d = surfaceNight ? WILD_NIGHT_SPAWN_RANGE[0] + Math.random() * (WILD_NIGHT_SPAWN_RANGE[1] - WILD_NIGHT_SPAWN_RANGE[0]) : 24 + Math.random() * 16;
        const x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
        if (!world.hasColumn(Math.floor(x) >> 4, Math.floor(z) >> 4)) continue;
        let g = null;
        if (underground) { for (let y = Math.floor(P.y) + 8; y > Math.floor(P.y) - 10 && y > 1; y--) if (world.solid(x, y - 1, z) && !world.solid(x, y, z) && !world.solid(x, y + 1, z)) { g = y; break; } }
        else g = world.groundBelow(x, Math.min((wild?.H || 96) - 1, P.y + 25), z);
        if (g === null || world.get(Math.floor(x), g, Math.floor(z)) === B('water') || world.get(Math.floor(x), g - 1, Math.floor(z)) === B('water')) continue;
        const at = new THREE.Vector3(Math.floor(x) + 0.5, g, Math.floor(z) + 0.5);
        if (wild.grand && Math.hypot(at.x - wild.grand.x, at.z - wild.grand.z) < 74) continue; // 🏔️ v36: the giant village is always safe
        if (!id || litNear(at, 7)) continue; // 💡 v20: torches, lamps, lava and glowing blocks keep normal mobs away
        if (monsters.list.some((m) => m.alive && m.pos.distanceTo(at) < WILD_GROUP_SPREAD)) continue; // spread out, never stacked in one spot
        // dark enough? underground: a roof over it; surface: only at night (Treepers any time)
        let roof = false; for (let yy = g + 2; yy < g + 14 && !roof; yy++) roof = world.solid(at.x, yy, at.z);
        if (!night && id !== 'treeper' && !roof) continue;
        // out of your view if possible (first 16 tries), and the spot must be rested
        const toAt = at.clone().setY(g + 1).sub(eye);
        if (i < 16 && toAt.normalize().dot(fwd) > 0.5 && world.clearLine(eye, at.clone().setY(g + 1))) continue;
        const area = (Math.floor(at.x) >> 3) + ',' + (Math.floor(at.z) >> 3) + ',' + (g >> 3);
        game.wildAreaCd ||= {};
        if ((game.wildAreaCd[area] || 0) > nowS) continue;
        game.wildAreaCd[area] = nowS + 60 + Math.random() * 60;
        const group = Math.min(room, id === 'treeper' ? 1 + Math.floor(Math.random() * 2) : id === 'hollowBat' ? 6 + Math.floor(Math.random() * 3) : 2 + Math.floor(Math.random() * 3));
        const cnt = id === 'hollowBat' ? group : Math.min(group, cap - n);
        warnThenSpawn(id, at, () => { for (let k = 0; k < cnt; k++) { // the warning first… then they rise up
          const off = new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3);
          const p2 = at.clone().add(off);
          const g2 = world.groundBelow(p2.x, g + 2, p2.z);
          const opts = spawnOpts(); opts.huge = false; opts.rise = id !== 'hollowBat';
          monsters.spawn(id, g2 !== null && Math.abs(g2 - g) <= 2 && !world.solid(p2.x, g2, p2.z) ? p2.setY(g2) : at.clone(), opts);
        } }).n = cnt; // the whole group counts toward the threat budget while it's on its way
        wildSpawnT += 4; // and a breather before the next group
        game.wildGroups = (game.wildGroups || 0) + 1;
        break;
      }
    }
  }
  // 😱 horror can happen in the day too: rarely, in forests, swamps and caves
  if (!night) {
    dayEncT -= dt;
    if (dayEncT <= 0) {
      dayEncT = 150 + Math.random() * 180;
      const b = wild.biomeAt(Math.floor(P.x), Math.floor(P.z));
      if (!safeDays && (underground || ['forest', 'dark', 'pale', 'swamp', 'snowy'].includes(b)) && !encounters.active && horrorMayStart(run)) encounters.start();
    }
  }
  // friendly animals + the odd Villager on grass in the daytime
  animalSpawnT -= dt;
  if (animalSpawnT <= 0) {
    animalSpawnT = 4 + Math.random() * 4;
    for (const a of [...animals.list]) if (a.pos.distanceTo(P) > 80 && !a.village && !a.kept) animals.remove(a); // v20: village folk + pen animals stay home; v27: so do egg / bred ones
    if (!night && animals.list.filter((a) => !a.kept).length < 10) {
      const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 15;
      const x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d);
      if (world.hasColumn(x >> 4, z >> 4)) {
        const g = world.groundBelow(x + 0.5, (wild?.H || 96) - 1, z + 0.5);
        const gb = g !== null ? world.get(x, g - 1, z) : 0;
        if (gb === B('snowTurf') || gb === B('frostpack')) animals.spawn(['frostbear', 'snowfox', 'snowfox', 'waddler', 'waddler'][irand(0, 4)], new THREE.Vector3(x + 0.5, g, z + 0.5)); // 🧊 polar animals
        else if (g !== null && gb === B('mossyTurf')) animals.spawn(Math.random() < 0.08 ? 'villager' : ['cow', 'sheep', 'hen', 'pig'][irand(0, 3)], new THREE.Vector3(x + 0.5, g, z + 0.5));
      }
    }
  }
}
// 🧟 v16 One Block nights: Rotwalkers climb up out of the void onto the edges of your island
let obMobT = 8;
function updateOneBlockNightMobs(dt, run, phase) {
  if (game.noSpawn || run.wild || !(phase.id === 'night' || phase.id === 'midnight')) return;
  obMobT -= dt;
  if (obMobT > 0) return;
  obMobT = ONE_BLOCK_NIGHT_SPAWN_EVERY * (0.7 + Math.random() * 0.6);
  if (monsters.list.filter((m) => m.alive && m.def.wild).length >= ONE_BLOCK_NIGHT_MOBS) return;
  const P = player.pos;
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(P.x + (Math.random() - 0.5) * 32), z = Math.floor(P.z + (Math.random() - 0.5) * 32);
    const g = world.groundBelow(x + 0.5, P.y + 10, z + 0.5);
    if (g === null || g < P.y - 12 || world.solid(x, g, z) || world.solid(x, g + 1, z)) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => world.groundBelow(x + a + 0.5, g + 1, z + b + 0.5) === null); // right next to the void
    const at = new THREE.Vector3(x + 0.5, g, z + 0.5);
    if (!edge || at.distanceTo(P) < 7 || monsters.nearTorch(at, 6)) continue;
    warnThenSpawn('rotwalker', at, () => { fx.burst(at.clone().setY(g + 0.3), ['#2a2a2a', '#4a4a3a', '#1a1a14'], 12, 2, 0.08, 0.6, -1, { spread: 0.6 }); const o = spawnOpts(); o.huge = false; o.rise = true; monsters.spawn('rotwalker', at, o); }); // it climbs up out of the void
    break;
  }
}
// 🦇 v14 Stalastone: stalactites above you crack, shake and FALL (hurts!); drips of water fall from them
const stalFalls = [];
const stalGeo = new THREE.ConeGeometry(0.22, 0.95, 6).rotateX(Math.PI), stalMat = new THREE.MeshLambertMaterial({ color: '#8a7560' });
let dripScanT = 0;
function updateDripstone(dt, run) {
  const P = player.pos, SID = B('stalactite');
  dripScanT -= dt;
  if (dripScanT <= 0) {
    dripScanT = 0.35;
    // a stalactite right above you (within 12 blocks) may start to crack
    const px = Math.floor(P.x), pz = Math.floor(P.z);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = Math.floor(P.y) + 2; y < Math.floor(P.y) + 13; y++) {
      const n = world.get(px + a, y, pz + b);
      if (n && n !== SID && BLOCK_BY_NUM[n] && !BLOCK_BY_NUM[n].noCollide) break; // a roof in between
      if (n !== SID) continue;
      const k = keyOf(px + a, y, pz + b);
      if (stalFalls.some((f) => f.key === k)) break;
      if (Math.random() < (a === 0 && b === 0 ? 0.5 : 0.15)) {
        stalFalls.push({ key: k, x: px + a, y, z: pz + b, shake: 0.7, mesh: null, vy: 0 });
        audio.play('stoneCrack', { pos: new THREE.Vector3(px + a + 0.5, y + 0.5, pz + b + 0.5) });
        fx.burst(new THREE.Vector3(px + a + 0.5, y + 0.9, pz + b + 0.5), ['#a8917a', '#6f5c49'], 6, 0.6, 0.06, 0.6, 6); // dust
      }
      break;
    }
    // 💧 drips from stalactites near you
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(P.x + (Math.random() - 0.5) * 18), z = Math.floor(P.z + (Math.random() - 0.5) * 18), y = Math.floor(P.y + (Math.random() - 0.3) * 10);
      if (world.get(x, y, z) === SID && Math.random() < 0.5) { fx.burst(new THREE.Vector3(x + 0.5, y + 0.05, z + 0.5), ['#9fd8ff', '#cfeeff'], 1, 0.05, 0.05, 1.4, 14, { up: 0 }); if (Math.random() < 0.15) audio.play('drip', { pos: new THREE.Vector3(x + 0.5, y, z + 0.5), vol: 0.5 }); }
    }
  }
  for (let i = stalFalls.length - 1; i >= 0; i--) {
    const f = stalFalls[i];
    if (f.shake > 0) { // shaking first: you have a moment to step away
      f.shake -= dt;
      if (f.shake <= 0) {
        if (world.get(f.x, f.y, f.z) !== SID) { stalFalls.splice(i, 1); continue; }
        world.set(f.x, f.y, f.z, 0);
        f.mesh = new THREE.Mesh(stalGeo, stalMat); f.mesh.position.set(f.x + 0.5, f.y + 0.5, f.z + 0.5); scene.add(f.mesh);
      }
      continue;
    }
    f.vy -= 26 * dt;
    f.mesh.position.y += f.vy * dt;
    const m = f.mesh.position;
    const hitPlayer = Math.hypot(m.x - P.x, m.z - P.z) < 0.7 && m.y - 0.45 < P.y + 1.8 && m.y > P.y;
    const hitGround = world.solid(Math.floor(m.x), Math.floor(m.y - 0.5), Math.floor(m.z));
    if (hitPlayer || hitGround || m.y < 0) {
      if (hitPlayer && !game.dead) { hurt(5, m.clone(), null); ui.toast('💥 A stalactite fell on you!', '#ffb070'); }
      fx.burst(m.clone(), ['#8a7560', '#6f5c49', '#a8917a'], 14, 3, 0.09, 0.8, 12);
      audio.play('crumble', { pos: m.clone(), vol: 0.8 });
      scene.remove(f.mesh); stalFalls.splice(i, 1);
    }
  }
}
// ───────── 🔥 v14b The Cinderdeep ─────────
function makeGen(run) { return run.dim === 'cinder' ? createCinder(world, (run.seed || 1) * 31 + 7) : createWild(world, run.seed || 1, run.wildV || 1, { grand: !!run.grand }); } // wildV 2 = ⛏️ v19 deep world (old worlds stay 1)
// 🔧 v19 save update: the column keys changed (cx * 4096 + cz → cx * 8192 + cz) so the world can be 100,000 wide
function migrateWildSave(run) {
  if ((run.wkeyV || 1) >= 2) return;
  const conv = (d) => (d ? Object.fromEntries(Object.entries(d).map(([k, v]) => [oldColKeyToNew(+k), v])) : d);
  run.wdiff = conv(run.wdiff);
  for (const dd of Object.values(run.dims || {})) if (dd?.wdiff) dd.wdiff = conv(dd.wdiff);
  run.wkeyV = 2;
}
// 🧭 v19 admin teleport (Wild World): jump to any X, Z and land on safe ground
function wildTeleport(x, z) {
  const run = game.run;
  if (!run?.wild || !wild) { ui.toast('🧭 Teleport works in a Wild World'); return; }
  x = Math.max(-WORLD_EDGE + 3, Math.min(WORLD_EDGE - 3, x)); z = Math.max(-WORLD_EDGE + 3, Math.min(WORLD_EDGE - 3, z));
  for (const m of monsters.list) if (m.alive && m.def.wild) monsters.vanish(m, false);
  fluids.clear();
  wild.preload(new THREE.Vector3(x, 0, z), 2);
  const p = run.dim === 'cinder' ? new THREE.Vector3(...wild.arrivalNear(Math.floor(x), Math.floor(z))).add(new THREE.Vector3(0.5, 0.02, 0.5)) : wildSafeSpot(x, z);
  wild.preload(p, 2);
  player.teleport(p.x, p.y, p.z); player.vel.set(0, 0, 0);
  updateOrigin(player.pos);
  ui.toast(`🧭 Teleported to x ${Math.floor(p.x)} z ${Math.floor(p.z)}`, '#9fd8ff');
}
// 🧱 v19 the edge of the world (±50,000): a tall glowing wall you can't pass
const borderMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uA: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform float uT; uniform float uA; varying vec2 vP; void main(){ float s = step(0.5, fract((vP.x + vP.y) * 0.25 - uT * 0.6)); float g = 0.35 + 0.25 * s + 0.15 * sin(vP.y * 0.3 + uT * 2.0); gl_FragColor = vec4(mix(vec3(0.25, 0.6, 1.0), vec3(0.7, 0.9, 1.0), s), g * uA); }',
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
});
const borderWalls = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(240, 400), borderMat); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
let borderToastT = 0;
function worldBorder(P, dt = 0.016) {
  const E = WORLD_EDGE, near = 120;
  borderMat.uniforms.uT.value += dt;
  let closest = Infinity;
  [[1, 'x'], [-1, 'x'], [1, 'z'], [-1, 'z']].forEach(([sgn, ax], i) => {
    const w = borderWalls[i], d = E - sgn * P[ax];
    closest = Math.min(closest, d);
    w.visible = d < near;
    if (!w.visible) return;
    if (ax === 'x') { w.position.set(sgn * E, P.y, P.z); w.rotation.set(0, Math.PI / 2, 0); } else { w.position.set(P.x, P.y, sgn * E); w.rotation.set(0, 0, 0); }
  });
  borderMat.uniforms.uA.value = Math.max(0, Math.min(1, 1.2 - closest / near));
  borderToastT -= dt;
  const lim = E - 0.4;
  if (Math.abs(P.x) > lim || Math.abs(P.z) > lim) {
    P.x = Math.max(-lim, Math.min(lim, P.x)); P.z = Math.max(-lim, Math.min(lim, P.z));
    if (borderToastT <= 0) { borderToastT = 3; ui.toast('🧱 The edge of the world! (50,000 blocks from the middle) You can\'t go further.', '#9fd8ff'); audio.play('dry'); }
  }
}
// everything that belongs to ONE dimension (block positions overlap between them)
const DIM_KEYS = ['wdiff', 'chests', 'kilns', 'doors', 'crops', 'saplings', 'cams', 'facing', 'reinf', 'animals', 'drops', 'helpers', 'pos', 'carts']; // v20: minecarts belong to one dimension too
function switchDim(to) {
  const run = game.run;
  if (!run?.wild) return;
  const from = run.dim || 'over';
  if (from === to) return;
  run.wdiff = world.serializeDiff(); run.facing = world.serializeFacing(); run.reinf = world.serializeReinf();
  run.animals = animals.serialize(); run.drops = drops.serialize(); run.helpers = helpers.serialize(); run.carts = rails.serialize();
  run.pos = [player.pos.x, player.pos.y, player.pos.z];
  run.dims ||= {};
  run.dims[from] = Object.fromEntries(DIM_KEYS.map((k) => [k, run[k]]));
  const back = run.dims[to] || {};
  for (const k of DIM_KEYS) run[k] = back[k] ?? null;
  run.wdiff ||= {}; run.chests ||= {}; run.kilns ||= {}; run.doors ||= {}; run.crops ||= {}; run.saplings ||= {}; run.cams ||= {}; run.animals ||= [];
  run.dim = to;
  monsters.clear(); animals.clear(); drops.clear(); bats.clear(); helpers.clear(); ambush.clear(); encounters?.clear(); defences.clear(); rails.clear(); player.riding = null;
  stalFalls.forEach((f) => f.mesh && scene.remove(f.mesh)); stalFalls.length = 0;
  wild = makeGen(run);
  world.enableColumns(wild.H, null, B('deepRock'));
  world.gen = wild.gen;
  world.loadDiff(run.wdiff); world.loadFacing(run.facing); world.loadReinf(run.reinf);
  fluids.clear(); fluids.enabled = true;
  for (const a of run.animals || []) animals.spawn(a.id, new THREE.Vector3(...a.p), a);
  drops.load(run.drops); helpers.load(run.helpers); rails.load(run.carts);
  audio.setAmbience(null);
}
// 🔥 light an Obsidite frame (4 wide × 5 tall, a 2×3 hole — or any hole from 2×3 up to 6×8) with the Ember Striker
function portalFrame(x, y, z, axis) {
  const O = B('obsidite'), dx = axis === 'x' ? 1 : 0, dz = axis === 'z' ? 1 : 0, get = (a, b, c) => world.get(a, b, c);
  if (get(x, y, z) !== 0) return null;
  let by = y; while (get(x, by - 1, z) === 0 && y - by < 7) by--;
  if (get(x, by - 1, z) !== O) return null;
  let l = 0; while (get(x - dx * (l + 1), by, z - dz * (l + 1)) === 0 && l < 6) l++;
  const x0 = x - dx * l, z0 = z - dz * l;
  if (get(x0 - dx, by, z0 - dz) !== O) return null;
  let w = 1; while (get(x0 + dx * w, by, z0 + dz * w) === 0 && w < 7) w++;
  let h = 1; while (get(x0, by + h, z0) === 0 && h < 9) h++;
  if (w < 2 || h < 3 || w > 6 || h > 8) return null;
  const cells = [];
  for (let i = 0; i < w; i++) {
    if (get(x0 + dx * i, by - 1, z0 + dz * i) !== O || get(x0 + dx * i, by + h, z0 + dz * i) !== O) return null;
    for (let j = 0; j < h; j++) { if (get(x0 + dx * i, by + j, z0 + dz * i) !== 0) return null; cells.push([x0 + dx * i, by + j, z0 + dz * i]); }
  }
  for (let j = 0; j < h; j++) if (get(x0 - dx, by + j, z0 - dz) !== O || get(x0 + dx * w, by + j, z0 + dz * w) !== O) return null;
  return cells;
}
function lightPortal(hit) {
  if (hit.num !== B('obsidite')) return false;
  if (!game.run.wild) { ui.toast('🔥 A Cinderdeep portal only opens in a Wild World', '#ffb070'); return true; }
  const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
  const cells = portalFrame(x, y, z, 'x') || portalFrame(x, y, z, 'z') || portalFrame(hit.x, hit.y + 1, hit.z, 'x') || portalFrame(hit.x, hit.y + 1, hit.z, 'z');
  if (!cells) { ui.toast('🔥 Build an Obsidite frame first: 4 wide, 5 tall, with a 2×3 hole in the middle', '#ffb070'); return true; }
  for (const [a, b, c] of cells) world.set(a, b, c, B('cinderPortal'));
  const mid = cells[Math.floor(cells.length / 2)];
  fx.burst(new THREE.Vector3(mid[0] + 0.5, mid[1] + 0.5, mid[2] + 0.5), ['#ff8a2a', '#ffd27a', '#7a1a3a'], 40, 4, 0.12, 1.2, -1, { spread: 1.5, spreadY: 2 });
  audio.play('whoosh'); audio.play('levelUp');
  ui.toast('🔥 The portal to THE CINDERDEEP is open! Step in and wait...', '#ffb070');
  const s = game.inv.held; s.dur = (s.dur ?? ITEMS[s.id].maxDur) - 1; if (s.dur <= 0) { game.inv.slots[game.inv.sel] = null; ui.toast('💥 Your Ember Striker broke!', '#ff9a5a'); } game.inv.changed();
  return true;
}
// stand inside a portal for 2.5 s (the screen swirls) → you go to the other dimension
function inPortal() { const P = player.pos, PB = B('cinderPortal'); return world.get(Math.floor(P.x), Math.floor(P.y + 0.5), Math.floor(P.z)) === PB || world.get(Math.floor(P.x), Math.floor(P.y + 1.5), Math.floor(P.z)) === PB; }
function updatePortal(dt, run) {
  if (!inPortal()) { game.portalT = 0; game.portalLock = false; ui.portalSwirl(0); return; }
  if (game.portalLock || game.dead) { ui.portalSwirl(0); return; }
  game.portalT = (game.portalT || 0) + dt;
  ui.portalSwirl(Math.min(1, game.portalT / 2.5));
  if (Math.random() < dt * 25) fx.burst(player.pos.clone().setY(player.pos.y + 1), ['#ff8a2a', '#ffd27a', '#7a1a3a'], 2, 1.5, 0.08, 0.8, -2, { spread: 1.4 });
  if (game.portalT >= 2.5) travel(run.dim === 'cinder' ? 'over' : 'cinder');
}
function standNear([x, y, z]) {
  const PB = B('cinderPortal');
  for (let r = 1; r <= 5; r++) for (const [a, b] of [[0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, -r], [r, -r], [-r, r]]) for (const dy of [0, 1, -1, 2]) {
    const X = x + a, Y = y + dy, Z = z + b;
    if (world.get(X, Y, Z) === 0 && world.get(X, Y + 1, Z) === 0 && world.solid(X, Y - 1, Z) && world.get(X, Y - 1, Z) !== PB && world.get(X, Y - 1, Z) !== B('lava')) return [X + 0.5, Y, Z + 0.5];
  }
  return [x + 0.5, y + 0.2, z + 2.5];
}
function ensurePortal([x, y, z]) {
  const O = B('obsidite'), PB = B('cinderPortal');
  if (world.get(x, y, z) === PB) return;
  for (let i = -1; i <= 2; i++) for (let j = -1; j <= 3; j++) world.set(x + i, y + j, z, i === -1 || i === 2 || j === -1 || j === 3 ? O : PB);
  for (let i = -2; i <= 3; i++) for (let k = -2; k <= 3; k++) { if (k === 0) continue; if (!world.solid(x + i, y - 1, z + k) || world.get(x + i, y - 1, z + k) === B('lava')) world.set(x + i, y - 1, z + k, O); for (let j = 0; j <= 3; j++) if (world.get(x + i, y + j, z + k)) world.set(x + i, y + j, z + k, 0); }
}
function travel(to) {
  const run = game.run, P = player.pos;
  run.portalAt ||= {};
  run.portalAt[run.dim || 'over'] = [Math.floor(P.x), Math.floor(P.y), Math.floor(P.z)];
  const from = run.portalAt[run.dim || 'over'];
  ui.fade(true); audio.play('whoosh');
  switchDim(to);
  let at = run.portalAt[to];
  if (!at) at = to === 'cinder' ? wild.arrivalNear(from[0], from[2]) : [Math.floor((run.wildSpawn || [0.5])[0]), Math.floor((run.wildSpawn || [0, 60])[1]), Math.floor((run.wildSpawn || [0, 0, 0.5])[2])];
  wild.preload(new THREE.Vector3(at[0], 0, at[2]), 2);
  ensurePortal(at);
  run.portalAt[to] = at;
  const st = standNear(at);
  player.teleport(st[0], st[1], st[2]); player.vel.set(0, 0, 0);
  game.portalLock = true; game.portalT = 0; ui.portalSwirl(0);
  setTimeout(() => ui.fade(false), 500);
  if (to === 'cinder') { ui.banner('🔥 THE CINDERDEEP', 'Lava, ash and fire. A Fire Tonic keeps the lava off you.', 'blood'); audio.play('bell'); }
  else ui.banner('🌍 BACK HOME', 'The portal hums behind you.', 'gold');
  saveRun?.();
}
// 🌋 lava (and v19 flowing lava) burns — in the Cinderdeep AND in Wild World caves
function lavaHurt(dt, run) {
  const P = player.pos, isL = (y) => !!BLOCK_BY_NUM[world.get(Math.floor(P.x), Math.floor(y), Math.floor(P.z))]?.lava;
  if (!(isL(P.y + 0.2) || isL(P.y + 1)) || game.dead) return;
  if (Math.random() < dt * 20) fx.burst(P.clone().setY(P.y + 0.8), ['#ff8a2a', '#ffd27a', '#c2361a'], 2, 1.5, 0.1, 0.5, -3, { spread: 0.8 });
  lavaT -= dt;
  if (lavaT <= 0) { lavaT = 0.5; if (!game.effects.fireRes && !game.god && !game.creative) { hurt(3, null, null); if (run.hp <= 0) die('lava'); ui.toast('🌋 LAVA! Get out! (A Fire Tonic protects you)', '#ff7a2a'); } }
}
// 💧🌋🌿 v19 every frame in a Wild World: fluids flow, lava glows, Droopleaves tip over, Lush Caves feel green
let lavaScanT = 0, droopT = 0, axoT = 3;
const droops = []; // tipped Droopleaves waiting to spring back
function updateWildV19(dt, run) {
  const P = player.pos;
  fluids.update(dt);
  lavaHurt(dt, run);
  // 🌋 find the nearest lava (a quick look around every 0.4 s)
  lavaScanT -= dt;
  if (lavaScanT <= 0) {
    lavaScanT = 0.4;
    const found = [];
    const px = Math.floor(P.x), py = Math.floor(P.y), pz = Math.floor(P.z);
    for (let i = 0; i < 700 && found.length < 6; i++) {
      const x = px + Math.floor((Math.random() - 0.5) * 24), y = py + Math.floor((Math.random() - 0.5) * 14), z = pz + Math.floor((Math.random() - 0.5) * 24);
      if (BLOCK_BY_NUM[world.get(x, y, z)]?.lava) found.push(new THREE.Vector3(x + 0.5, y + 1.2, z + 0.5));
    }
    found.sort((a, b) => a.distanceToSquared(P) - b.distanceToSquared(P));
    lavaLights.forEach((l, i) => { const f = i === 0 ? found[0] : found.find((v) => found[0] && v.distanceTo(found[0]) > 5); l.userData.want = f ? 2.6 : 0; if (f) l.position.copy(f); });
  }
  lavaLights.forEach((l) => { l.intensity += ((l.userData.want || 0) * (0.85 + Math.sin(performance.now() * 0.006 + l.id) * 0.15) - l.intensity) * Math.min(1, dt * 3); });
  // 🌿 Droopleaf: stand on it for a second and it tips over (springs back after 3 s)
  const under = world.get(Math.floor(P.x), Math.floor(P.y - 0.08), Math.floor(P.z));
  if (player.onGround && under === B('droopleaf')) {
    droopT += dt;
    if (droopT > 1) {
      const x = Math.floor(P.x), y = Math.floor(P.y - 0.08), z = Math.floor(P.z);
      world.set(x, y, z, B('droopleafTilt')); droops.push({ x, y, z, t: 3 }); droopT = 0;
      audio.play('dig', { mat: 'leaf', pos: P });
    }
  } else droopT = 0;
  for (let i = droops.length - 1; i >= 0; i--) { const d = droops[i]; d.t -= dt; if (d.t <= 0) { if (world.get(d.x, d.y, d.z) === B('droopleafTilt')) world.set(d.x, d.y, d.z, B('droopleaf')); droops.splice(i, 1); } }
  // 🌿 Lush Caves: green light + soft sounds; 🦎 axolotls in the pools
  const lush = run.dim !== 'cinder' && !!wild.lushAt?.(P.x, P.y, P.z);
  lushLight.intensity += ((lush ? 0.55 : 0) - lushLight.intensity) * Math.min(1, dt * 1.5);
  game.inLush = lush;
  animals.lure = ['lumiberry', 'rawFish', 'fish'].includes(game.inv.held?.id);
  axoT -= dt;
  if (lush && axoT <= 0) {
    axoT = 5;
    if (animals.list.filter((a) => a.id === 'axolotl').length < 6) {
      for (let i = 0; i < 40; i++) {
        const x = Math.floor(P.x + (Math.random() - 0.5) * 32), y = Math.floor(P.y + (Math.random() - 0.5) * 12), z = Math.floor(P.z + (Math.random() - 0.5) * 32);
        if (BLOCK_BY_NUM[world.get(x, y, z)]?.water && wild.lushAt(x, y, z) && P.distanceTo(new THREE.Vector3(x, y, z)) > 6) {
          animals.spawn('axolotl', new THREE.Vector3(x + 0.5, y + 0.1, z + 0.5));
          break;
        }
      }
    }
  }
}
// 💡 v20: is there light near here? torches / lamps / flares, or lava and glowing blocks (sampled every 2 blocks)
function litNear(at, r = 7) {
  if (monsters.nearTorch(at, r)) return true;
  const x0 = Math.floor(at.x), y0 = Math.floor(at.y), z0 = Math.floor(at.z);
  for (let dx = -r + 1; dx < r; dx += 2) for (let dz = -r + 1; dz < r; dz += 2) for (let dy = -3; dy <= 3; dy += 2) {
    if (dx * dx + dz * dz > r * r) continue;
    const b = BLOCK_BY_NUM[world.get(x0 + dx, y0 + dy, z0 + dz)];
    if (b && (b.glow || b.lava)) return true;
  }
  return false;
}
// 🛏️ v20: villagers walk home and sleep in their beds at night, wake up at dawn; 🌱 grass slowly spreads
let lifeT = 0, grassT = 0;
function updateVillageLife(dt, phase) {
  lifeT -= dt;
  if (lifeT <= 0) {
    lifeT = 0.5;
    const night = phase.id === 'night' || phase.id === 'midnight';
    for (const a of animals.list) {
      if (a.id !== 'villager' || !a.bed) continue;
      const bed = new THREE.Vector3(a.bed[0] + 0.5, a.bed[2], a.bed[1] + 0.5);
      if (!night || a.panic > 0) { if (a.sleeping) { a.sleeping = false; a.pos.y = bed.y + 0.7; } a.bedT = 0; continue; }
      if (a.sleeping) continue;
      a.bedT = (a.bedT || 0) + 0.5;
      a.goal = bed.clone(); a.waitT = 0;
      if (a.pos.distanceTo(bed) < 1.6 || a.bedT > 25) { a.sleeping = true; a.pos.copy(bed); } // tucked in (or found the way in the end)
    }
  }
  grassT -= dt;
  if (grassT <= 0) {
    grassT = 1;
    const P = player.pos, T = B('mossyTurf'), L = B('loam');
    for (let i = 0; i < 160; i++) {
      const x = Math.floor(P.x + (Math.random() - 0.5) * 40), y = Math.floor(P.y + (Math.random() - 0.5) * 16), z = Math.floor(P.z + (Math.random() - 0.5) * 40);
      const n = world.get(x, y, z);
      if (n !== T && n !== L) continue;
      const up = world.get(x, y + 1, z), covered = up && isOpaqueNum(up);
      if (n === T && covered) world.set(x, y, z, L); // grass under a block turns back into dirt
      else if (n === L && !covered && !BLOCK_BY_NUM[up]?.fluid) {
        let near = false;
        for (let dx = -1; dx <= 1 && !near; dx++) for (let dz = -1; dz <= 1 && !near; dz++) for (let dy = -1; dy <= 1 && !near; dy++) if (world.get(x + dx, y + dy, z + dz) === T) near = true;
        if (near && Math.random() < 0.35) world.set(x, y, z, T);
      }
    }
  }
}
// 🧟 v20: Rotwalkers go after villagers they can see; villagers run; monsters CAN hurt villagers (they crumble to dust)
let preyT = 0;
function updateVillagerDanger(dt) {
  preyT -= dt;
  if (preyT > 0) return;
  preyT = 0.5;
  const vils = animals.list.filter((a) => a.id === 'villager' && !(a.ko > 0) && !a.grabbedBy);
  for (const m of monsters.list) {
    if (!m.alive || m.id !== 'rotwalker' || m.riseT > 0 || m.prey?.role || m.amb) continue; // (taunted by a Shield guard: helpers.js handles it)
    if (m.prey && (!animals.list.includes(m.prey) || m.prey.pos.distanceTo(m.pos) > 22 || player.pos.distanceTo(m.pos) < 5)) m.prey = null;
    if (m.prey) { const d = m.prey.pos.distanceTo(m.pos); if (d < 2.2 || d < (m.preyBest ?? 99) - 0.3) { m.preyBest = d; m.preyStuck = 0; } else if ((m.preyStuck = (m.preyStuck || 0) + 0.5) > 4) { m.prey = null; m.preyBest = null; m.preyGiveUp = 20; continue; } m.prey.panic = Math.max(m.prey.panic || 0, 2); continue; } // can't get to it for 4 s (a wall / fence): give up
    if (m.preyGiveUp > 0) { m.preyGiveUp -= 0.5; continue; }
    if (player.pos.distanceTo(m.pos) < 8) continue;
    for (const v of vils) {
      const d = v.pos.distanceTo(m.pos);
      if (d < 14 && world.clearLine(m.pos.clone().setY(m.pos.y + 1.4), v.pos.clone().setY(v.pos.y + 1.4))) { m.prey = v; v.panic = 3; audio.play('groan', { pos: m.pos }); break; }
    }
  }
}
// 😱 v39 GIGANTIC monsters: how many are out (alive or still coming in an encounter)
function giantBusy() {
  let n = 0;
  for (const m of monsters.list) if (m.alive && m.def.gigantic) n++;
  for (const id of encounters?.pendingIds?.() || []) if (MONSTERS[id]?.gigantic) n++;
  return n >= GIGANTIC.maxAlive;
}
// they go after villagers + hired helpers they can see (unless you are close), grab them and slam them down
function pickGiantPrey(m) {
  if (m.prey) {
    const v = m.prey, gone = v.role ? !helpers.list.includes(v) || v.down > 0 : !animals.list.includes(v) || v.ko > 0;
    if (gone || v.pos.distanceTo(m.pos) > GIGANTIC.preyRange + 8 || player.pos.distanceTo(m.pos) < GIGANTIC.playerFirst) m.prey = null;
    else { const d = v.pos.distanceTo(m.pos); if (d < (m.preyBest ?? 99) - 0.3) { m.preyBest = d; m.preyStuck = 0; } else if ((m.preyStuck = (m.preyStuck || 0) + 0.5) > 6) { m.prey = null; m.preyBest = null; m.preyGiveUp = 12; } if (m.prey && !v.role) v.panic = Math.max(v.panic || 0, 2); }
    return;
  }
  if (m.preyGiveUp > 0) { m.preyGiveUp -= 0.5; return; }
  if (m.gHold || m.gReach > 0 || m.scripted || m.riseT > 0 || m.state === 'emerge' || player.pos.distanceTo(m.pos) < GIGANTIC.playerFirst) return;
  const eye = m.pos.clone().setY(m.pos.y + 4);
  let best = null, bd = GIGANTIC.preyRange;
  const cands = [...animals.list.filter((a) => a.id === 'villager' && !(a.ko > 0) && !a.sleeping && !a.grabbedBy), ...helpers.list.filter((h) => !(h.down > 0) && !h.grabbedBy)];
  for (const v of cands) { const d = v.pos.distanceTo(m.pos); if (d < bd && world.clearLine(eye, v.pos.clone().setY(v.pos.y + 1.4))) { bd = d; best = v; } }
  if (best) { m.prey = best; m.preyBest = null; m.preyStuck = 0; if (!best.role) best.panic = 3; audio.voice(m.id, 'chase', m.pos, 1); }
}
let giantPreyT = 0;
function updateGiantPrey(dt) { giantPreyT -= dt; if (giantPreyT > 0) return; giantPreyT = 0.5; for (const m of monsters.list) if (m.alive && m.def.gigantic && !m.guardian) pickGiantPrey(m); }
animals.onBack = (a) => floaters.add(a.pos.clone().setY(a.pos.y + 2), '💚 The villager is back!', '#9effc0');
monsters.preyOk = (v) => (v.role ? helpers.list.includes(v) && !(v.down > 0) : animals.list.includes(v) && !(v.ko > 0));
monsters.blockAt = (p) => helpers.barrierAt(p); /* 🔵 v44 Shield guard barriers stop monster projectiles */
monsters.onBarrierPop = (p) => helpers.barrierXp(p); /* 🛡️ v49D a popped shot = block XP for that barrier's guard */
// 💫 slammed down: knocked out for a LONG rest (no gore — they just poof and come back later)
/* 🖐️ v38f (kid: "when the monster grabs you your camera moves with the hand … high view"): you dangle in its hand, your view rides up with it and is pulled to its face */
monsters.holdPlayer = (m, hand, k, dt) => {
  if (game.dead) return;
  player.heldBy = m;
  const shake = Math.sin(m.gHoldT * 22) * 0.18 * Math.min(1, k * 3);
  player.pos.set(hand.x + shake, hand.y - 1.25, hand.z);
  player.vel.set(0, 0, 0);
  player.shake = Math.max(player.shake, 0.55);
  if (!vr.active) { /* look at its face (VR: never turn the head for you) */
    const H = monsters.height(m), eye = player.eye();
    const dx = m.pos.x - eye.x, dz = m.pos.z - eye.z, dy = m.pos.y + H * 0.85 - eye.y;
    const wantYaw = Math.atan2(-dx, -dz), wantPitch = Math.max(-1.2, Math.min(1.2, Math.atan2(dy, Math.hypot(dx, dz) || 1)));
    const a = Math.min(1, dt * 6), dYaw = Math.atan2(Math.sin(wantYaw - player.yaw), Math.cos(wantYaw - player.yaw));
    player.yaw += dYaw * a; player.pitch += (wantPitch - player.pitch) * a;
  }
  if (!m.heldToast) { m.heldToast = true; ui.toast(`🖐️ The ${m.def.name} GRABBED you!`, '#ff6a5a'); }
};
monsters.releasePlayer = (m, how) => { player.heldBy = null; player.thrownSafe = true; m.heldToast = false; giantAb.onRelease(m, how); }; /* v41: the maw escape bar ends */
monsters.onGiantSlam = (v, m) => {
  if (v.role) { helpers.knockOut(v, GIGANTIC.helperRest, m.def.name); return; }
  v.ko = GIGANTIC.villagerRest; v.panic = 0;
  fx.crumble(v.pos, 1.8, '#9ad0a0');
  floaters.add(v.pos.clone().setY(v.pos.y + 2), `💫 Knocked out! Resting ${GIGANTIC.villagerRest} s`, '#ff9a9a');
  ui.toast(`💫 The ${m.def.name} knocked out a villager! They need a long rest (${GIGANTIC.villagerRest} s).`, '#ff9a9a');
};
monsters.hurtVillager = (v, dmg, m) => {
  if (v.role) { helpers.hurtHelper(v, dmg, m); return; } // 🛡️ v32: a monster a Shield guard taunted hits the guard
  if (m && helpers.barrierAt(v.pos)) { helpers.barrierXp(v.pos); return; } /* 🔵 v44 inside a Shield guard's barrier (🛡️ v49D: XP for its guard) */
  v.hp = (v.hp ?? 20) - dmg; v.panic = 4;
  fx.burst(v.pos.clone().setY(v.pos.y + 1.2), ['#ffffff', '#ffd27a'], 6, 1.5, 0.06, 0.4, 6);
  audio.play('hmm', { pos: v.pos });
  if (v.hp <= 0 && m?.toon) { v.hp = 20; v.ko = 60; v.panic = 0; m.prey = null; fx.crumble(v.pos, 1.8, '#9ad0a0'); floaters.add(v.pos.clone().setY(v.pos.y + 2), '💫 Knocked out! Resting 60 s', '#ff9a9a'); return; } /* 🗻 v41: a toon monster only knocks villagers out */
  if (v.hp <= 0) { fx.crumble(v.pos, 1.8, '#9ad0a0'); animals.remove(v); m.prey = null; ui.toast('😢 A villager was lost to the monsters… protect the village!', '#ff9a9a'); }
};
// 🔥 the Cinderdeep every frame: lava hurts, fire mobs spawn, fortress spawners, ash in the air, rare horror
const CINDER_MOBS = { cinderWraith: 3, ashBrute: 2.5, magmaHopper: 3, weeper: 1.2, charhog: 2 };
let cinderSpawnT = 3, spawnerT = 0, lavaT = 0, cinderEncT = 400;
function updateCinder(dt, run) {
  const P = player.pos, L = B('lava');
  ui.setOB(`<b>${wild.biomeName(P.x, P.z)}</b> · <small>🔥 The Cinderdeep · x ${Math.floor(P.x)} y ${Math.floor(P.y)} z ${Math.floor(P.z)}</small>`);
  audio.setAmbience('cave', true);
  weather.update(dt, camWorld(), 'ash');
  bats.update(dt, P, false);
  // 🌋 lava
  void L; // 🌋 lava burns: see lavaHurt() (called every frame from updateWildV19)
  if (game.noSpawn) return;
  for (const m of monsters.list) if (m.alive && m.def.cinder && m.pos.distanceTo(P) > 70) monsters.vanish(m, false);
  cinderSpawnT -= dt;
  if (cinderSpawnT <= 0) {
    cinderSpawnT = 4 + Math.random() * 4;
    const n = monsters.list.filter((m) => m.alive && m.def.cinder).length;
    if (n < 8) {
      const id = weighted(CINDER_MOBS);
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2, d = 22 + Math.random() * 16, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
        if (!world.hasColumn(Math.floor(x) >> 4, Math.floor(z) >> 4)) continue;
        const g = world.groundBelow(x, Math.min((wild?.H || 96) - 2, P.y + 12), z);
        if (g === null || world.get(Math.floor(x), g - 1, Math.floor(z)) === L || world.get(Math.floor(x), g, Math.floor(z)) === L) continue;
        const at = new THREE.Vector3(Math.floor(x) + 0.5, g + (MONSTERS[id].flies ? 2 : 0), Math.floor(z) + 0.5);
        if (monsters.nearTorch(at, 6)) continue;
        const k = id === 'magmaHopper' ? 2 : id === 'weeper' ? 1 : 1 + Math.floor(Math.random() * 2);
        warnThenSpawn(id, at, () => { for (let j = 0; j < k; j++) monsters.spawn(id, at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)), { huge: false, rise: !MONSTERS[id].flies }); });
        break;
      }
    }
  }
  // 🏰 fortress spawners keep making Cinder Wraiths + Ash Brutes while you're close (break them with a pickaxe!)
  spawnerT -= dt;
  if (spawnerT <= 0) {
    spawnerT = 7;
    const f = wild.fortressNear(P);
    if (f) for (const s of f.spawners) {
      if (world.get(s[0], s[1], s[2]) !== B('cinderSpawner')) continue;
      const sp = new THREE.Vector3(s[0] + 0.5, s[1] + 1, s[2] + 0.5);
      if (sp.distanceTo(P) > 20) continue;
      if (monsters.list.filter((m) => m.alive && m.def.cinder && m.pos.distanceTo(sp) < 10).length >= 3) continue;
      fx.burst(sp.clone(), ['#ff8a2a', '#ffd27a'], 14, 2, 0.08, 0.6, -2, { spread: 0.6 });
      monsters.spawn(Math.random() < 0.6 ? 'cinderWraith' : 'ashBrute', sp, { huge: false });
    }
  }
  // 😱 horror monsters can find you down here too (rarer)
  cinderEncT -= dt;
  if (cinderEncT <= 0) { cinderEncT = 300 + Math.random() * 300; if (run.night >= MONSTER_START_DAY && !encounters.active && horrorMayStart(run)) encounters.start(); }
}
function cinderLoot(m, run) {
  run.stats.cinder = (run.stats.cinder || 0) + 1; // 💎 +2 gems each when you leave
  const D = { cinderWraith: [['emberRod', 1, 2, 0.75]], ashBrute: [['cindershard', 1, 3, 0.8], ['duskforgeScrap', 1, 1, 0.15]], magmaHopper: [['emberPowder', 1, 1, 0.5]], weeper: [['cindershard', 2, 4, 1], ['emberRod', 1, 1, 0.5], ['duskforgeScrap', 1, 1, 0.1]], charhog: [['cindershard', 1, 2, 0.7]] }[m.id] || [];
  for (const [id, a, b, ch] of D) if (Math.random() < ch) dropFromMonster(m, id, irand(a, b));
  // 🟧 Magma Hoppers split into two little ones
  if (m.def.splits && !m.small) for (let i = 0; i < 2; i++) { const p = m.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.3, (Math.random() - 0.5) * 1.2)); monsters.spawn('magmaHopper', p, { huge: false, small: true }); }
}
// 💚 monster loot falls on the ground (like blocks), not straight into your bag
function dropFromMonster(m, id, n, extra) {
  const g = world.groundBelow(m.pos.x, m.pos.y + 2, m.pos.z);
  const onGround = g !== null && g > m.pos.y - 6 && g > player.pos.y - 12;
  const pos = onGround ? new THREE.Vector3(m.pos.x, Math.max(g, m.pos.y) + 0.7, m.pos.z) : player.pos.clone().setY(player.pos.y + 0.9); // died over the void: it lands by you
  drops.spawn(id, n, pos, new THREE.Vector3((Math.random() - 0.5) * 2, 4, (Math.random() - 0.5) * 2), extra);
}
function onMonsterKilled(m) {
  const run = game.run;
  if (!run) return;
  const k0 = journal.data.kills[m.id] || 0, lv0 = monsterLevel(k0, run.diff), t0 = typeLevel(k0);
  journal.kill(m); // 📓 v27 B
  giantAb.onKill(m); /* 🗻 v41: a toon monster may infect the place */
  const k1 = journal.data.kills[m.id] || 0, lv1 = monsterLevel(k1, run.diff), t1 = typeLevel(k1), nm = MONSTERS[m.id].name;
  if (lv1 > lv0) ui.toast(`📈 ${nm} levelled up to Lv ${lv1}! New ones hit harder (+${Math.round((levelMult(lv1).dmg - 1) * 100)}% damage)`, '#ffb24a'); // v28
  else if (t1 > t0) ui.toast(`📈 ${nm} is now Lv ${t1} in Hard worlds (Easy stays at Lv ${lv1})`, '#ffb24a'); /* 🧬 v46: the type level keeps going */
  const evo = journal.data.evo[m.id] || 0;
  if (t1 > t0 && t0 < EVO.needLevel[evo] && canEvolve(k1, evo)) ui.toast(`🧬 ${nm} can EVOLVE! Open the 📓 Monster Journal in the Hub and press 🧬 Evolve`, '#e04a8a');
  const sv = !m.def.boss && powers.onKill(m, game.inv.held); // 🧲 v27 Scavenger
  if (sv) { dropFromMonster(m, sv[0], sv[1]); floaters.add(m.pos.clone().setY(m.pos.y + 2.6), sv[2], '#c8f08a'); }
  if (m.def.boss) {
    run.stats.bosses = (run.stats.bosses || 0) + 1;
    const gun = weighted(BLOOD_MOON_GUNS);
    const loot = [['emerald', 30], [gun, 1], [GUNS[gun].ammo, GUNS[gun].mag * 3], ['mendKit', 3], ['gunmetalIngot', 4], ['goldIngot', 4]];
    for (const [id, n] of loot) dropFromMonster(m, id, n, ITEMS[id].gun ? { loaded: GUNS[id].mag } : undefined);
    ui.banner('THE CRIMSON COLOSSUS FALLS', `Loot: 💚 30, ${ITEMS[gun].name} + more. +${GEMS.perBoss} 💎 when you leave!`, 'gold');
    audio.play('levelUp');
    return;
  }
  if (m.guardian) {
    run.stats.guardians++;
    const p = m.platform;
    if (p) {
      p.cleared = true;
      for (const s of platformLabels) if (s.userData.platform === p) scene.remove(s);
      addPlatformLabel(p);
    }
    ui.banner('GUARDIAN DEFEATED', 'The Night Cache is open! 🔓', 'gold');
    if (Math.random() < 0.35) dropFromMonster(m, Math.random() < 0.25 ? 'reinforcer3' : 'reinforcer2', 1); // 🔩 an upgrade
    audio.play('levelUp');
  } else {
    run.stats.monsters++;
    if (m.def.cinder) cinderLoot(m, run);
    floaters.add(m.pos.clone().setY(m.pos.y + 2), `👾 ${m.def.name}`, '#d0c0ff');
    if (Math.random() < 0.35) {
      const drop = weighted({ rounds9mm: 4, shells12: 2, rounds556: 2, emerald: 3, sootLump: 2, blastPowder: 2, gunmetalScrap: 1 });
      const n = ITEMS[drop].ammo ? irand(4, 10) : irand(1, 2);
      dropFromMonster(m, drop, n);
    }
  }
}

// ---------- main run update ----------
function runUpdate(dt) {
  const run = game.run;
  const prevT = run.time;
  run.time += dt / DAY_SECONDS;
  const phase = phaseOf(run.time);
  const nightStart = PHASES.find((p) => p.id === 'night').from;
  if (prevT < nightStart && run.time >= nightStart) {
    run.night++;
    const blood = run.night % BLOOD_MOON_EVERY === 0;
    if (blood) { ui.banner('🩸 BLOOD MOON 🩸', `Night ${run.night} — twice the monsters. Survive until dawn.`, 'blood'); audio.play('bell'); }
    else { ui.banner(`NIGHT ${run.night}`, run.wild ? 'Stay near the light...' : 'A floating platform has appeared... 👑', 'night'); audio.play('bell'); }
    if (!run.wild) { spawnPlatform(run); warnPlatforms(run); }
  }
  if (run.time >= 1) {
    run.time -= 1;
    run.stats.nights++;
    if (!run.wild) collapsePlatforms(run);
    ui.banner(`YOU SURVIVED NIGHT ${run.night}!`, run.wild ? '☀️ The horrors fade... but the Rotwalkers burn slowly.' : '☀️ The monsters crumble in the sunlight.', 'gold');
    audio.play('rooster');
    monsters.fadeAway((m) => !m.guardian && !m.def.wild);
    encounters.clear();
  }
  const blood = (game.forceBlood || (run.night > 0 && run.night % BLOOD_MOON_EVERY === 0)) && run.time > 0.45;
  if (lastPhase !== phase.id + blood + game.moodOverride) {
    lastPhase = phase.id + blood + game.moodOverride;
    audio.setMood(game.moodOverride || (blood && phase.id !== 'day' && phase.id !== 'dawn' ? 'blood' : phase.id === 'dusk' ? 'day' : phase.id));
  }
  ui.setPhase(`<b>📅 Day ${run.stats.nights + 1}</b> · ${blood && phase.id !== 'day' ? '🩸' : phase.icon} <b>${blood && (phase.id === 'night' || phase.id === 'midnight') ? 'Blood Moon' : phase.name}</b> · Night ${Math.max(run.night, 0)}${phase.id === 'day' || phase.id === 'dawn' ? ` <small>· next in ${Math.max(0, Math.ceil((((nightStart - run.time) + 1) % 1) * DAY_SECONDS))}s</small>` : ''}`, blood && phase.id !== 'day');
  if (run.wild) {
    guard('wild', () => {
    // 🌍 stream the world around you + the biome you're in
    wild.update(player.pos, settings.wildDist || 4, 1);
    const P = player.pos;
    worldBorder(P, dt);
    updateOrigin(P);
    ui.setOB(`<b>${game.inLush ? "🌿 Lush Caves" : wild.biomeName(P.x, P.z)}</b> · <small>x ${Math.floor(P.x)} y ${Math.floor(P.y)} z ${Math.floor(P.z)}</small>`);
    updatePortal(dt, run);
    updateWildV19(dt, run);
    if (run.dim === 'cinder') { updateCinder(dt, run); if (run.placedStructs?.length) updateStructures(dt, run); /* 🏗️ v49E */ } else {
    updateWildMobs(dt, run, phase);
    updateVillagerDanger(dt);
    updateVillageLife(dt, phase);
    const under = P.y < wild.heightAt(Math.floor(P.x), Math.floor(P.z)) - 6;
    const biomeHere = wild.biomeAt(Math.floor(P.x), Math.floor(P.z));
    audio.setAmbience(game.inLush ? 'lush' : under ? 'cave' : biomeHere === 'icespikes' || biomeHere === 'glacier' ? 'snowy' : biomeHere, phase.id === 'night' || phase.id === 'midnight');
    bats.update(dt, P, under);
    weather.update(dt, camWorld(), !under && ['snowy', 'icespikes', 'glacier'].includes(biomeHere) ? 'snow' : null);
    updateDripstone(dt, run);
    }
    });
  } else guard('oneblock', () => {
    if (run.placedStructs?.length) updateStructures(dt, run); /* 🏗️ v49E villagers / golems / spawners of placed structures */
    bats.update(dt, player.pos, false);
    weather.update(dt, camWorld(), null);
    updateOneBlockNightMobs(dt, run, phase);
    const opi = obPhaseIndex(run.ob);
    const nextP = ONE_BLOCK_PHASES[opi + 1];
    ui.setOB(`🧱 <b>${ONE_BLOCK_PHASES[opi].name}</b> · ${run.ob} broken${nextP ? ` <small>(next phase at ${nextP.at})</small>` : ''}`);
  });

  const panel = !!ui.panelOpen;
  const enabled = !panel && !game.dead && (input.active() || game.forceInput);
  const held = game.inv.held;
  const heldIt = held && ITEMS[held.id];
  const isGun = !!heldIt?.gun;
  const ads = isGun && enabled && (input.mouse.right || input.aimToggle); // 📱 the Aim button toggles
  const zoom = isGun && ads ? gunStats(heldIt.gun, held.att).zoom : 1;
  const gs = isGun ? gunStats(heldIt.gun, held.att) : null;
  { // 🎯 v20: the crosshair opens up with your real spread (moving, bloom from shooting, hip vs aiming)
    const deg = gs ? (gs.spread + gunner.spreadBloom) * (1 - vm.ads * 0.75) * (vm.ads < 0.5 ? 0.7 : 1) * (player.moving ? 1.3 : 1) * (vm.ads < 0.5 && gs.hipSpread ? gs.hipSpread : 1) : 0;
    ui.crosshairSpread(Math.round(Math.max(3, Math.min(60, deg / camera.fov * innerHeight))));
  }
  const mvMul = (gs?.moveMul || 1) * (gs?.spinMoveMul && gunner.spin > 0 ? gs.spinMoveMul : 1); // 🌀 v27 minigun: slower while the barrels spin
  const md = mvMul !== 1 ? { ...mods(), speed: (mods().speed || 1) * mvMul } : mods();
  vr.preUpdate(dt);
  const r = player.update(dt, input, md, enabled, vr.active ? 1 : zoom * vm.ads + (1 - vm.ads));
  vr.postUpdate(dt);
  guard('drones', () => drones.update(dt, { player, hurtMonster: (m, d) => monsters.hurt(m, d, { onKill: onMonsterKilled }), hp: () => game.run.hp, maxHp: () => PLAYER.maxHp * (mods().maxHp || 1), heal: (n) => { game.run.hp = Math.min(PLAYER.maxHp * (mods().maxHp || 1), game.run.hp + n); } }));
  // 🛤️ v20 rails: carts roll, signals update; riding = you sit in the cart
  guard('rails', () => {
    const standing = [player.pos]; for (const m of monsters.list) if (m.alive) standing.push(m.pos); for (const a of animals.list) standing.push(a.pos);
    rails.update(dt, { standing, push: player.riding && enabled ? (input.down(KEY.forward) ? 1 : 0) - (input.down(KEY.back) ? 1 : 0) : 0 });
    if (player.riding) { if (!rails.carts.includes(player.riding)) player.riding = null; else { player.pos.copy(player.riding.pos).setY(player.riding.pos.y + 0.25); player.vel.set(0, 0, 0); player.fallStart = null; } }
  });
  if (r.fallDmg) hurt(r.fallDmg, null, null);
  if (player.pos.y < PLAYER.voidY && !game.dead && !run.wild) { if (game.god || game.creative) player.teleport(0.5, topOfOneBlock(), 0.5); else die('the void'); }
  if (game.god || game.creative) run.hunger = PLAYER.maxHunger;

  // hotbar keys
  if (enabled) {
    for (let i = 0; i < HOTBAR; i++) if (input.pressed('Digit' + (i + 1))) { game.inv.sel = i; game.inv.changed(); }
    if (input.wheel && game.settings.wheelHotbar !== false) { game.inv.sel = (game.inv.sel + input.wheel + HOTBAR) % HOTBAR; game.inv.changed(); }
    if (input.pressed(KEY.camera)) player.thirdPerson = !player.thirdPerson;
    if (input.pressed(KEY.help)) { ui.toggleHelp(); try { localStorage.setItem('one-block-helphidden', document.querySelector('#helpbox').classList.contains('hide') ? '1' : '0'); } catch {} }
    if (input.pressed(KEY.eat)) eatHeld();
    if (input.pressed('KeyQ')) dropHeld(input.down(KEY.sprint || 'ControlLeft'));
    if (input.pressed(KEY.swap || 'KeyF')) {
      // 💚 v33 (kid: "press f to trade with villager"): F next to a trading Villager opens trade; otherwise F swaps hands
      const tv = animals.nearest(player.pos, 2.6);
      if (tv && ANIMALS[tv.id]?.trade && !ui.panelOpen) { const g = animals.interact(tv, game.inv, floaters); if (g === 'trade') ui.openPanel('trade', { villager: tv }); }
      else swapHands();
    }
    if (input.pressed(KEY.orders || 'KeyX')) openOrders();
    if (input.pressed(KEY.inspect || 'KeyZ') && isGun) openAttach(false);
  }

  // target block
  const { o: eye, d: dir } = vr.active ? vr.aimRay() : { o: player.eye(), d: player.dir() }; // 🥽 VR: the right controller's ray
  const hit = enabled ? world.raycast(eye, dir, PLAYER.reach + (vr.active ? 1 : 0)) : null;
  hl.visible = !!hit && !isGun && !vr.active;
  hlVR.visible = !!hit && !isGun && vr.active;
  if (hit) { hl.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5); hlVR.position.copy(hl.position); }
  // interaction hint
  let hintText = null;
  const nearAnimal = enabled ? animals.nearest(player.pos, 2.6) : null;
  const nearHelper = enabled ? helpers.list.find((hh) => hh.down <= 0 && hh.pos.distanceTo(player.pos) < 2.4) : null;
  if (enabled && game.placingHelper && game.placingReinf) hintText = game.placingReinf === 'box' ? `📦 Click ${game.reinfCorner ? 'the <b>2nd</b>' : 'the <b>1st</b>'} corner of the box for <b>${game.placingHelper.name}</b> · <kbd>Right</kbd> cancel` : `🔩 Click blocks for <b>${game.placingHelper.name}</b> to reinforce (click again = take out) · ${(game.placingHelper.rq || []).length} picked · <kbd>Right</kbd> done`;
  else if (enabled && game.placingHelper) hintText = game.placingPatrol ? `🚶 Click the middle of the area <b>${game.placingHelper.name}</b> should patrol · <kbd>Right</kbd> cancel` : `✋ Click the block where <b>${game.placingHelper.name}</b> should stand · <kbd>Right</kbd> cancel`;
  else if (enabled && heldIt?.autoMiner) hintText = autoMiner.hint();
  else if (enabled && heldIt?.worldmender) hintText = mender.hint(); // 🪄 v50
  else if (enabled && heldIt?.structureTool) hintText = structTool.hint(); // 🏗️ v49E
  else if (enabled && heldIt?.villagerTool) { const hr = helpers.rayHit(eye, dir, 8); hintText = hr ? `<kbd>E</kbd> / <kbd>Click</kbd> 🪄 ${helpers.label(hr.h)}` : '🪄 <kbd>E</kbd> all your villagers · point at a helper + <kbd>E</kbd> / click'; }
  else if (hit && BLOCK_BY_NUM[hit.num].use) {
    const b = BLOCK_BY_NUM[hit.num];
    hintText = `<kbd>E</kbd> open ${b.name}`;
  } else if (nearHelper) {
    hintText = `<kbd>E</kbd> ${helpers.label(nearHelper)} — inventory + gear`;
  } else if (nearAnimal) {
    const A = ANIMALS[nearAnimal.id];
    hintText = held && BREED_FOOD[nearAnimal.id] === held.id ? `<kbd>E</kbd> feed the ${A.name} ${nearAnimal.baby ? '(grows faster)' : '💞'}` : A.trade ? `<kbd>F</kbd> / <kbd>E</kbd> trade with the ${PROFESSIONS[nearAnimal.prof] ? PROFESSIONS[nearAnimal.prof].icon + ' ' + PROFESSIONS[nearAnimal.prof].name : 'Villager'} 💚` : `<kbd>E</kbd> ${A.gives ? `get ${ITEMS[A.gives].name} from` : 'pat'} ${A.name}`;
  } else if (hit && hit.num === B('oneBlock')) {
    const nx = run.obNext === 'chest' ? '📦 Loot Crate!' : BLOCKS[run.obNext].name;
    const need = run.obNext !== 'chest' && needsPick(BLOCKS[run.obNext], held);
    hintText = `The One Block · inside: <b>${nx}</b>${need ? `<br><span class="needpick">⛏️ Needs ${need}</span>` : ''}`;
  } else if (hit && !isGun) {
    const need = needsPick(BLOCK_BY_NUM[hit.num], held);
    if (need) hintText = `<span class="needpick">⛏️ Needs ${need}</span> <small>(no drop without it)</small>`;
  }
  if (heldIt && (heldIt.food || heldIt.heal || heldIt.armour || heldIt.use) && !hintText) hintText = heldIt.food ? `<kbd>E</kbd> Eat ${heldIt.name} <small>(or hold right-click)</small>` : `<kbd>${keyName(KEY.eat)}</kbd> ${heldIt.armour ? 'wear' : 'use'} ${heldIt.name}`;
  updateEating(dt);
  ui.hint(enabled ? hintText : null);

  // E: use block / animal / bag
  if (!game.dead && input.pressed(KEY.inventory)) {
    if (panel) ui.closePanel();
    else if (drones.nearest(player.eye(), 2.5)) { const d = drones.nearest(player.eye(), 2.5); drones.recall(d); game.inv.add(d.kind, 1); ui.toast(`🛸 ${DRONES[d.kind].name} picked up`); audio.play('pickup'); }
    else if (player.riding) { player.riding.rider = null; player.riding = null; player.teleport(player.pos.x, player.pos.y + 0.6, player.pos.z); ui.toast('🛒 Out of the minecart'); }
    else if (rails.nearCart(player.pos) && !(hit && BLOCK_BY_NUM[hit.num].use)) { const c = rails.nearCart(player.pos); player.riding = c; c.rider = player; ui.toast('🛒 In the minecart! W = push, S = brake, E = get out', '#9fd8ff'); }
    else if (heldIt?.autoMiner) { audio.play('ui'); autoMiner.openMenu(); } // ⛏️ v37
    else if (heldIt?.worldmender) { audio.play('ui'); mender.openMenu(); } // 🪄 v50
    else if (heldIt?.structureTool) { audio.play('ui'); structTool.openPicker(); } // 🏗️ v49E
    else if (heldIt?.villagerTool && !game.placingHelper) { // 🪄 v33 (kid: "press e to open its ui and click to see villager"): E = the tool's menu
      const hr = helpers.rayHit(eye, dir, 8);
      audio.play('ui');
      if (hr && (!hit || hr.dist < hit.dist + 0.5)) openHelperMenu(hr.h); else openRoster();
    }
    else if (hit && BLOCK_BY_NUM[hit.num].use) tryUse(hit);
    else if (nearHelper) openVillagerPanel(nearHelper);
    else if (nearAnimal && heldIt && BREED_FOOD[nearAnimal.id] === held.id) { if (animals.feed(nearAnimal, held.id, floaters)) game.inv.useHeld(1); } // 💞 feeding → breeding
    else if (nearAnimal) { const g = animals.interact(nearAnimal, game.inv, floaters); if (g === 'trade') ui.openPanel('trade', { villager: nearAnimal }); else if (g && ITEMS[g]) ui.toast(`+1 ${ITEMS[g].name}`); }
    else if ((heldIt && (heldIt.food || heldIt.heal || heldIt.tonic)) || (!heldIt?.food && ITEMS[game.inv.offhand?.id]?.food && !heldIt)) eatHeld(); // 🍖 E eats when you hold food (main or off-hand; the bag: Tab or I)
    else { audio.play('ui'); ui.openPanel('inventory'); }
  }
  if (enabled && (input.pressed('Tab') || input.pressed('KeyI'))) ui.openPanel('inventory');
  if (enabled && input.pressed(KEY.cameras || 'KeyM')) openCameraViewer(); // 📷 v21
  // hold right-click with food = keep eating
  if (enabled && input.mouse.right && heldIt?.food && !game.eating && !(hit && BLOCK_BY_NUM[hit.num].use)) startEating();
  else if (enabled && input.mouse.right && !heldIt && ITEMS[game.inv.offhand?.id]?.food && !game.eating && !(hit && BLOCK_BY_NUM[hit.num].use)) startEating(true);

  const headEye = player.eye(), headDir = player.dir(); // (the head, not the VR controller ray)
  guard('powers', () => powers.update(dt, { enabled, eye: headEye, dir: headDir })); // 🧢 v27 B class powers
  journal.seenTick(dt, { list: monsters.list, eye: headEye, dir: headDir, world, height: (m) => monsters.height(m) }); // 📓 v27 B
  // guns / melee / break
  if (enabled) {
    gunner.aim = vr.active ? vr.aimObj : null; // 🥽 VR: shoot where the right controller points
    gunner.update(dt, {
      stack: held, inv: game.inv, input, mods: mods(), world, monsters, fx, moving: player.moving, crouching: player.crouching,
      onHit: (m, dmg, at, head) => {
        monsters.hurt(m, dmg, { onKill: onMonsterKilled });
        powers.onBulletHit(m, dmg, at, onMonsterKilled); // 🧨 v27 Demolitions splash
        if (gs?.incendiary && m.alive && !m.def.fireproof) { m.burnT = 4; m.burnDps = 2.5; } // 🔥 Incendiary Mag: 4 s of fire
        fx.burst(at, head ? ['#fff2a0', '#ffffff'] : ['#3a2f4a', '#16121c'], head ? 8 : 5, 2.5, 0.06, 0.4, 3);
        audio.play('hit', { pos: at });
        floaters.add(at, head ? `CRIT ${Math.round(dmg)}!` : `${Math.round(dmg)}`, head ? '#ff2d2d' : '#fff');
        if (head) audio.play('crit');
        if (m.guardian) game.bossTarget = m;
      },
      recoilCam: (p, y) => player.recoil(p, y),
      keys: KEY, ammo: ammoSource,
      onShot: (gid, loud = 1) => { giantAb.shotAt(eye, dir); /* 🗻 v41: shots pop the Tall Grin's smiles */ if (vr.active) vr.buzz('right', 0.7, 50); game.noise = Math.min(1, (game.noise || 0) + (gid === 'lmg' || gid === 'machinePistol' || gid === 'smg' ? 0.12 : 0.35) * loud); }, // a suppressor is much quieter
      onFlare: (o, d) => fireFlare(o, d),
      onMode: (md) => ui.toast(`🔫 Fire mode: ${md.toUpperCase()}`),
    });
  } else gunner.cancel?.();
  const vtool = enabled && (heldIt?.villagerTool || game.placingHelper);
  helpers.reinforce.showMarks = !!vtool; /* 🔩 v47: see the blocks waiting for a Reinforcer */
  if (vtool) { villagerToolFrame(eye, dir, hit); breaking = null; }
  const amTool = enabled && !vtool && heldIt?.autoMiner; // ⛏️ v37 Voidbore Auto Miner: click corners instead of breaking
  if (amTool) { autoMiner.frame(eye, dir); breaking = null; }
  guard('autoMiner', () => autoMiner.update(dt));
  const wmTool = enabled && !vtool && !amTool && heldIt?.worldmender; /* 🪄 v50 Worldmender Wand: click corners instead of breaking */
  if (wmTool) { mender.frame(eye, dir); breaking = null; }
  guard('worldmender', () => mender.update(dt));
  const stTool = enabled && !vtool && !amTool && !wmTool && heldIt?.structureTool; // 🏗️ v49E Structure Tool: pick / aim / build instead of breaking
  if (stTool) { structTool.frame(eye, dir); breaking = null; }
  guard('structTool', () => structTool.update(dt));
  if (enabled && !isGun && !vtool && !amTool && !wmTool && !stTool) {
    // melee a monster in front?
    if (input.pressed('Mouse0')) {
      giantAb.shotAt(eye, dir, 3.5); /* 🗻 v41: a swing pops smiles + bonks a toon villager back to normal */
      const mh = monsters.rayHit(eye, dir, 3.2);
      const ah = animals.rayHit(eye, dir, 3.2); // 🍗 v22: farm animals (melee only — guns never hit animals)
      if (ah && (!hit || ah.dist < hit.dist) && (!mh || ah.dist < mh.dist)) {
        const tier = heldIt?.tool ? heldIt.tier : 'hand';
        const dmg = MELEE[tier] * (heldIt?.tool === 'sword' ? MELEE.swordBonus : 1) * (mods().meleeDmg || 1);
        const a = ah.animal, at = a.pos.clone();
        const drops = animals.meleeHurt(a, dmg, dir);
        if (drops) for (const [id, n] of drops) dropItem(id, n, Math.floor(at.x), Math.floor(at.y), Math.floor(at.z), false);
        player.swing = 1; vm.swing(); breaking = null; game.meleeCd = 0.35;
      } else if (mh && (!hit || mh.dist < hit.dist)) {
        const tier = heldIt?.tool ? heldIt.tier : 'hand';
        const dmg = MELEE[tier] * (heldIt?.tool === 'sword' ? MELEE.swordBonus : 1) * (mods().meleeDmg || 1);
        monsters.hurt(mh.monster, dmg, { onKill: onMonsterKilled });
        mh.monster.vel.addScaledVector(dir, 6);
        audio.play('hit', { pos: mh.monster.pos });
        floaters.add(mh.monster.pos.clone().setY(mh.monster.pos.y + 1.6), `${Math.round(dmg)}`, '#fff');
        player.swing = 1; vm.swing();
        breaking = null;
        game.meleeCd = 0.35;
      }
    }
    game.meleeCd = Math.max(0, (game.meleeCd || 0) - dt);
    if (input.mouse.left && hit && game.meleeCd <= 0) {
      const b = BLOCK_BY_NUM[hit.num];
      const isOne = hit.num === B('oneBlock');
      const target = isOne ? BLOCKS[run.obNext === 'chest' ? 'lootCrate' : run.obNext] : b;
      if (!breaking || breaking.x !== hit.x || breaking.y !== hit.y || breaking.z !== hit.z) breaking = { x: hit.x, y: hit.y, z: hit.z, t: 0, ...breakTime(target, held), snd: 0 };
      if (target.hard < 90) {
        breaking.t += dt;
        breaking.snd -= dt;
        if (breaking.snd <= 0) { breaking.snd = 0.22; audio.play('dig', { mat: matOf(target) }); player.swing = 1; vm.swing(); }
        if (breaking.t >= breaking.need) {
          onBlockBroken(hit.x, hit.y, hit.z, hit.num, breaking.canDrop);
          { const cd0 = breaking.canDrop; powers.afterBreak(hit, hit.num, (x, y, z, n) => onBlockBroken(x, y, z, n, cd0)); } // 🧨 v27 Demolitions cluster
          if (!breaking.canDrop) ui.toast(`⛏️ Nothing dropped — that needs a ${needsPick(target, held)}!`, '#ff9a5a');
          breaking = null;
        }
      }
    } else breaking = null;
    // right click: use / eat / place
    if (input.pressed('Mouse2')) {
      if (hit && BLOCK_BY_NUM[hit.num].use && !player.crouching) tryUse(hit);
      else if (hit && tryFarm(hit)) { /* tilled or planted */ }
      else if (heldIt?.drone) { // 🛸 v21: send a drone out
        if (drones.deploy(heldIt.drone, player.pos.clone().setY(player.pos.y + 2))) { game.inv.useHeld(1); audio.play('pop'); ui.toast(`🛸 ${DRONES[heldIt.drone].name} is out! E next to it = pick it up.`, '#9fd8ff'); } else ui.toast('🛸 3 drones is the most you can have out');
      }
      else if (heldIt?.tablet) openCameraViewer();
      else if (heldIt?.spawnEgg && hit) { // 🥚 v21: hatch whatever the egg is for, on the block you clicked
        const at = new THREE.Vector3(hit.x + hit.nx + 0.5, hit.y + hit.ny, hit.z + hit.nz + 0.5), id = heldIt.spawnEgg;
        fx.burst(at.clone().setY(at.y + 0.5), [heldIt.color, heldIt.color2 || '#fff', '#ffffff'], 14, 2, 0.1, 0.6, 4);
        audio.play('pop');
        if (heldIt.animal) animals.spawn(id, at, { kept: true }); // v27: egg animals / villagers are saved + stay where you left them
        else if (id === 'hanger') { const o = spawnOpts(); if (heldIt.evoEgg) o.evo = 1; const c = monsters.findCeiling(at); if (c) monsters.spawnHanger(c, o); else monsters.spawn(id, at, o); }
        else { const o = spawnOpts(); o.huge = false; if (heldIt.evoEgg) o.evo = 1; /* 🧬 v52 EVO egg */ const m = monsters.spawn(id, at, o); if (heldIt.evoEgg && m) { ui.toast(`🧬 ${MONSTERS[id].name} EVO hatched!`, '#ff5a8a'); } }
        game.inv.useHeld(1);
      }
      else if (heldIt?.minecart && hit && BLOCK_BY_NUM[hit.num].rail) { rails.placeCart(hit.x, hit.y, hit.z); game.inv.useHeld(1); audio.play('place', { mat: 'stone', pos: hit }); }
      else if (heldIt?.reinforcer && hit) reinforceBlock(hit);
      else if (heldIt?.striker && hit) lightPortal(hit);
      else if (!eatHeld() && hit) tryPlace(hit);
    }
  } else breaking = null;
  crack.visible = !!breaking && breaking.t > 0.05;
  if (crack.visible) { crack.position.set(breaking.x + 0.5, breaking.y + 0.5, breaking.z + 0.5); crack.material.map = crackTex[Math.min(4, Math.floor((breaking.t / breaking.need) * 5))]; }

  if (player.slowT > 0) player.slowT -= dt; else player.slow = 1;
  updateOffhandLight();
  vm.blocking = isBlocking();
  updateEffects(dt);
  updatePendingSpawns(dt);
  if (game.darkT > 0) torchLights.forEach((l) => (l.intensity *= 0.25));
  // vitals
  const maxHp = PLAYER.maxHp * (mods().maxHp || 1);
  run.hunger = Math.max(0, run.hunger - (dt / 60) * PLAYER.hungerDrainPerMin * (mods().hunger || 1) * (player.sprint ? 2 : 1));
  game.regenT = (game.regenT || 0) + dt;
  if (!game.dead && run.hunger >= PLAYER.maxHunger * 0.6 && run.hp < maxHp && game.regenT > PLAYER.regenEvery / (mods().regen || 1)) { run.hp = Math.min(maxHp, run.hp + 1); game.regenT = 0; }
  if (!game.dead && run.hunger <= 0 && game.regenT > PLAYER.starveEvery) { game.regenT = 0; hurt(1, null, null); if (run.hp <= 0) die('hunger'); }
  if (!panel || ui.panelOpen === 'pause') ui.setVitals(Math.max(0, run.hp), maxHp, run.hunger, PLAYER.maxHunger);
  game.hurtFlash = Math.max(0, (game.hurtFlash || 0) - dt * 1.5);
  ui.damage(game.hurtFlash + (run.hp < maxHp * 0.3 ? 0.25 + Math.sin(performance.now() * 0.006) * 0.1 : 0));

  // monsters / animals
  spawnMonsters(dt, run, phase, blood);
  if (!game.noSpawn) encounters.update(dt, { night: phase.id === 'night' || phase.id === 'midnight', nightNo: run.night, blood, canStart: horrorMayStart(run), pack: !run.wild });
  // 🎥 a short camera focus toward a monster that starts chasing you (no flashing)
  if (game.focusT > 0) { game.focusT -= dt; const d = game.focusAt.clone().setY(game.focusAt.y + 1.4).sub(player.eye()); const wantYaw = Math.atan2(-d.x, -d.z), wantPitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); player.yaw += Math.atan2(Math.sin(wantYaw - player.yaw), Math.cos(wantYaw - player.yaw)) * Math.min(1, dt * 5); player.pitch += (wantPitch - player.pitch) * Math.min(1, dt * 5); }
  // 👹 Blood Moon boss from night 10 (once per Blood Moon, at midnight)
  if (blood && run.night >= 10 && phase.id === 'midnight' && run.bossNight !== run.night) {
    run.bossNight = run.night;
    const l = monsters.landingNear(player.pos) || new THREE.Vector3(0.5, topOfOneBlock(), 0.5);
    audio.voice('bloodGiant', 'warn', l, 1.2);
    monsters.spawn('bloodGiant', l.clone().add(new THREE.Vector3(0, -16, 0)), { emerge: true, landing: l, hpMult: DIFFICULTY[run.diff].monsterHp, blood: true });
    ui.banner('👹 THE CRIMSON COLOSSUS', 'The Blood Moon boss has risen!', 'blood');
    audio.play('bell');
  }
  // 👂 noise (for The Listener): running loud, walking quiet, sneaking / standing still silent
  const sneaking = player.crouching;
  if (player.moving && player.onGround && !sneaking) game.noise += dt * (player.sprint ? 0.55 : 0.1);
  game.noise = Math.max(0, Math.min(1, game.noise - dt * (sneaking || !player.moving ? 0.45 : 0.25)));
  // 🌲 your trail (for The Trailkeeper)
  game.trailT = (game.trailT || 0) - dt;
  if (game.trailT <= 0) {
    game.trailT = 0.8;
    const lastT = game.trail[game.trail.length - 1];
    if (!lastT || lastT.p.distanceTo(player.pos) > 1) { game.trail.push({ id: game.trailId++, p: player.pos.clone() }); if (game.trail.length > 60) game.trail.shift(); }
  }
  updateFlares(dt);
  helpers.update(dt);
  // 🛡️ defences
  defences.update(dt, {
    run, player, night: 1 - Math.min(1, sky.hemi.intensity / 0.95),
    hurtMonster: (m, d) => monsters.hurt(m, d, { onKill: onMonsterKilled }),
    alarm: (text, at) => { if (performance.now() - (game.alarmAt || 0) > 3000) { game.alarmAt = performance.now(); let arrow = ''; if (at) { const dx = at.x - player.pos.x, dz = at.z - player.pos.z, sy = Math.sin(player.yaw), cy = Math.cos(player.yaw); const ang = Math.atan2(dx * cy - dz * sy, -dx * sy - dz * cy); arrow = ' ' + ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'][((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8] + ` ${Math.round(Math.hypot(dx, dz))}m`; } ui.toast(text + arrow, '#ff5a5a'); } },
    radar: (n) => { ui.radar(n); game.radarT = (game.radarT || 0) - dt; if (n > 0 && game.radarT <= 0) { game.radarT = 2; audio.play('beep'); } },
    takeSentryAmmo: (it) => {
      const box = run.chests[keyOf(it.x, it.y, it.z)];
      if (!box) return false;
      for (let i = 0; i < box.length; i++) {
        const s = box[i];
        if (s && (s.id === 'rounds9mm' || s.id === 'rounds556' || s.id === 'rounds762')) { s.n--; if (s.n <= 0) box[i] = null; it.warned = false; return true; }
      }
      return false;
    },
  });
  monsters.lights = monsters.lights.concat(defences.lightSpots);
  guard('ambush', () => ambush.update(dt)); /* 🫣 v48 monsters sneak up on villagers (ambush.js) */
  updateGiantPrey(dt); /* 😱 v39 gigantic monsters pick villagers / helpers to grab (One Block + Wild World) */
  if (player.heldBy && (!player.heldBy.alive || !player.heldBy.gHold?.isPlayer || game.dead)) { if (player.heldBy.gHold?.isPlayer) player.heldBy.gHold = null; player.heldBy = null; player.thrownSafe = true; } /* v38f: never stuck in a hand (it died / you died) */
  const mres = monsters.update(dt, {
    player: { pos: player.pos, eye, dir, vel: player.vel }, ignorePlayer: !!(game.creative && game.creativeIgnore) || powers.phased(), blood, noise: game.noise, trail: game.trail, // 👻 v27 Phantom phase (v28 fix: the comment had swallowed blood / noise / trail)
    daylight: 1 - Math.min(1, sky.hemi.intensity / 0.95) < 0.3, wild: !!run.wild,
    held: game.inv.held?.id || null, crouch: !!player.crouching, /* 🪞 v52 The Understudy copies what you hold + your crouch */
    drop: (id, n, x, y, z) => dropItem(id, n, x, y, z, false),
    headlamp: headLamp.intensity > 0, flashlight: game.flashlightOn, dark: 1 - Math.min(1, sky.hemi.intensity / 0.95) > 0.4,
    hurt: (d, from, m, o) => hurt(d, from, m, o), onKill: onMonsterKilled,
    shake: (v) => { player.shake = Math.min(1.5, player.shake + v); },
    onDark: (m) => theDarkArrives(m),
    scare: (id, m, near) => { if (near) ui.jumpScare?.(!settings.reduceScares && !vr.active, id); else audio.play('heartbeat', { vol: 0.5 }); }, /* 🪟 v49C Window Watcher spotted: jump scare (soft fade with Reduce jump scares / VR) */
    slow: (v) => { player.slow = v; player.slowT = 1; },
  });
  guard('giantAbilities', () => giantAb.update(dt)); /* 🗻 v41 */
  ui.staticFx(mres.staticLevel);
  player.wobble = (mres.wobble || 0) * (settings.reduceScares ? 0.5 : 1); /* 🦆 v52 Mister Puddlebill's honk: a gentle view wobble (no flashing) */
  ui.filmFx?.(mres.flickerLevel * CARTOON.flickerDark * (settings.reduceScares ? 0.5 : 1), mres.filmNear || 0); /* 🎬 v43: Mister Matinee's soft film flicker + old-film grain near cartoon monsters (no strobe) */
  if (mres.chillLevel) game.darkT = Math.max(game.darkT || 0, mres.chillLevel * 1.5); // 🔮 v28 Death Globe: its blizzard softly dims your view
  if (phase.id === 'day' && animals.list.length < 4 && world.blocks.size > 25 && Math.random() < dt * 0.01) {
    const l = monsters.landingNear(player.pos);
    if (l && world.get(Math.floor(l.x), Math.floor(l.y) - 1, Math.floor(l.z)) === B('mossyTurf')) animals.spawn(['cow', 'sheep', 'hen', 'pig'][irand(0, 3)], l);
  }
  // 🌀 The Unwound: sky colour, swapped blocks, weird animals — all fixed again when it is gone
  game.warp += ((mres.warpLevel || 0) - game.warp) * Math.min(1, dt * 1.5);
  if (game.warp > 0.55 && !swaps.length) swapBlocks();
  if (game.warp < 0.15 && swaps.length) unswapBlocks();
  // 👾 Null Shade: soft glitch effects + short stutters
  ui.glitch(mres.glitchLevel || 0);
  ui.corrupt((mres.glitchLevel || 0) > 0.3);
  if ((mres.glitchLevel || 0) > 0.5 && Math.random() < dt * 0.25) game.stutter = 0.12;
  ui.noise(game.noise, mres.listenerNear);
  animals.update(dt, player.pos, game.warp > 0.4);
  // boss bar for nearby guardian
  const g = monsters.list.find((m) => m.guardian && m.alive && m.pos.distanceTo(player.pos) < 16);
  const gb = !g && giantAb.bossNear(); /* 🗻 v41: gigantic monsters are bosses */
  ui.bossbar(g ? `👑 ${g.def.name}${g.level > 1 ? ` · Lv ${g.level}` : ''} (Guardian)` : gb ? `🗻 ${gb.def.name}${gb.level > 1 ? ` · Lv ${gb.level}` : ''} (Gigantic Boss)` : null, g ? g.hp / g.maxHp : gb ? gb.hp / gb.maxHp : 0);

  // lost bag pickup
  if (run.bag && bagMesh) {
    bagMesh.rotation.y += dt;
    if (player.pos.distanceTo(new THREE.Vector3(run.bag.x, run.bag.y, run.bag.z)) < 1.6) {
      for (const s of run.bag.items) game.inv.add(s.id, s.n, s.loaded !== undefined ? { loaded: s.loaded } : undefined);
      run.bag = null; scene.remove(bagMesh); bagMesh = null;
      ui.toast('💀 You got your Lost Bag back!', '#d0a0ff'); audio.play('chest');
    }
  }
  tickKilns(dt);
  // 🪵 drops on the ground + 🌱 saplings
  drops.update(dt, player, game.inv, (id, n) => { floaters.add(player.pos.clone().setY(player.pos.y + 1.9), `+${n} ${ITEMS[id].name}`, '#fff'); ui.showItemName({ id, n }); });
  run.clock = (run.clock || 0) + dt;
  growSaplings(run);
  growCrops(run);
  updateFalling(dt);

  // torch lights (nearest 4) + head lamp at night
  const night = 1 - Math.min(1, sky.hemi.intensity / 0.95);
  const ts = [];
  for (const t of world.torches.values()) { const d2 = t.position.distanceToSquared(player.pos); if (d2 < 900) ts.push([t, d2]); }
  ts.sort((a, b) => a[1] - b[1]);
  torchLights.forEach((l, i) => { const t = ts[i]; if (t && t[1] < 900) { l.position.copy(t[0].position).setY(t[0].position.y + 0.8); l.intensity = 2.2 * Math.max(0.3, night); } else l.intensity = 0; });
  headLamp.intensity = night > 0.5 ? 1.2 * night : 0;
  // 🔦 weapon flashlight: a strong beam (day or night) — light-hating monsters back off from it
  const gsNow = heldIt?.gun ? gunStats(heldIt.gun, held.att) : null;
  game.flashlightOn = !!gsNow?.light;
  if (game.flashlightOn) { headLamp.intensity = 4; headLamp.distance = 38; headLamp.angle = 0.42; } else { headLamp.distance = 22; headLamp.angle = 0.55; }
  headLamp.penumbra = 0.6;
  if (powers.lamp(headLamp)) game.flashlightOn = true; // 🔦 v27 Watchman beam (light-hating monsters react like to a weapon flashlight)
  // 🌡️ thermal scope: while aiming, every monster glows hot orange
  setThermal((!!gsNow?.thermal && vm.ads > 0.6) || !!game.forceThermal);

  // misc
  obGlow.position.set(0.5, 0.5, 0.5);
  obGlow.material.opacity = 0.5 + Math.sin(performance.now() * 0.004) * 0.3;
  saveT -= dt;
  if (saveT <= 0) { saveT = 10; saveRun(); }
  return { ads, isGun, zoom, blood, phase };
}

// ---------- pause / unlock ----------
input.onUnlock = () => {
  if (game.mode === 'run' && !ui.panelOpen && structTool.picking() && structTool.cancel()) return; /* 🏗️ v49E: Esc cancels the structure box first */
  if (game.mode === 'run' && !ui.panelOpen && !game.dead) openPause();
};
addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  if (game.mode === 'run') {
    if (ui.panelOpen === 'pause') { if (performance.now() - (game.pauseAt || 0) < 400) return; ui.closePanel(true); game.leaveRun(); }
    else if (ui.panelOpen && ui.panelOpen !== 'death') ui.closePanel();
    else if (!ui.panelOpen) { if (structTool.picking() && structTool.cancel()) return; /* 🏗️ v49E */ openPause(); }
  } else if (ui.panelOpen) ui.closePanel();
});
// touch "pause" button sends Escape via input.press
document.addEventListener('visibilitychange', () => { if (document.hidden) saveRun(); });
addEventListener('beforeunload', (e) => { saveRun(); if (game.mode === 'run') { e.preventDefault(); e.returnValue = ''; } }); // Ctrl+W (sprint key + forward) asks before closing

// ---------- loop ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let last = performance.now(), clock = 0;
// 🛡️ v19 hotfix: one broken part must never freeze the whole game (moving, looking and placing keep working).
// Errors are logged (at most once a second per part) and shown once as a small toast.
const errSeen = {};
function guard(tag, fn) {
  try { return fn(); } catch (e) {
    const t = performance.now();
    if (!errSeen[tag] || t - errSeen[tag] > 1000) { errSeen[tag] = t; console.error(`[${tag}]`, e); }
    if (!game.errToast) { game.errToast = true; try { ui.toast('⚠️ Something glitched — the game kept going. (Tell us if it keeps happening!)', '#ffb04a'); } catch { /* ignore */ } }
    (game.errors ||= []).push(tag + ': ' + (e && e.message));
    return undefined;
  }
}
// 🥽 in VR the camera sits inside the rig, so its .position is local; sky / weather need the real spot
const _camW = new THREE.Vector3();
function camWorld() { return vr.active ? camera.getWorldPosition(_camW) : camera.position; }
function frame(now) {
  if (!vr.active) requestAnimationFrame(frame); // 🥽 in VR the headset drives the loop (renderer.setAnimationLoop)
  if (vr.active) vrGrabTarget(); // remember the headset framebuffer three.js just bound
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  clock += dt;
  let info = { ads: false, isGun: false, zoom: 1, blood: false };
  if (game.mode === 'hub') {
    const enabled = !ui.panelOpen && (input.active() || game.forceInput);
    vr.preUpdate(dt);
    player.update(dt, input, {}, enabled, vr.active ? 1 : hubInfo.zoom * vm.ads + (1 - vm.ads));
    vr.postUpdate(dt);
    hubUpdate(dt, clock);
    if (game.mode === 'hub') { info = hubInfo = guard('range', () => range.frame(dt, enabled, clock)) || info; if (range.active) updateFlares(dt); } // 🎯 v31
    game.hubFog = (game.hubFog || 0.75) + ((game.hubFogWant || (range.active ? 1.5 : 0.75)) - (game.hubFog || 0.75)) * Math.min(1, dt * 2); // 🎯 v31: clearer air in the range (far targets)
    sky.update(0.515, false, camWorld(), 0, game.hubFog); // 🌘 the Hub: deep dusk, the moon rising, thicker fog
  } else if (game.mode === 'run') {
    info = guard('run', () => runUpdate(dt)) || info;
    guard('sky', () => { if (game.run?.dim === 'cinder') sky.cinder(camWorld(), mods().nightVision || 0); else sky.update(game.run ? game.run.time : 0.2, info.blood, camWorld(), mods().nightVision || 0, vrFogMul(), game.warp || 0); });
  }
  // 💀 v33 safety net: dead but no death screen (however it went away) → bring it back, so Respawn is always there
  if (game.mode === 'run' && game.dead && !ui.panelOpen && game.run) { game.deadNoPanelT = (game.deadNoPanelT || 0) + dt; if (game.deadNoPanelT > 0.3) { game.deadNoPanelT = 0; ui.openPanel('death', { by: deathBy, hard: !DIFFICULTY[game.run.diff].keepItems && game.run.bag }); } } else game.deadNoPanelT = 0;
  guard('stuck', () => updateStuck(dt));
  if (game.mode === 'hub' || game.mode === 'run') guard('view', () => {
    world.update();
    fx.update(dt);
    floaters.update(dt);
    if (!vr.active) player.placeCamera(dt, info.ads && vm.ads > 0.5); else { player.char.group.visible = false; }
    audio.setListener(player.pos, player.yaw);
    vm.update(dt, { moving: player.moving, sprint: player.sprint, adsWanted: info.ads, lookDX: input.look.x, lookDY: input.look.y, onGround: player.onGround, thirdPerson: player.thirdPerson && !info.ads });
    vm.setLight(sky.hemi.intensity, sky.hemi.color);
    // fov / scope
    const fovT = (game.focusT > 0 ? -10 : 0) + 75 / (1 + (info.zoom - 1) * vm.ads) + (player.sprint && player.moving ? 8 : 0); // 🏃 sprint FOV kick
    ui.sprint?.(player.sprint && player.moving, player.crouching);
    camera.fov += (fovT - camera.fov) * Math.min(1, dt * 15);
    camera.updateProjectionMatrix();
    const scoped = info.isGun && !!game.inv.held && gunStats(game.inv.held.id, game.inv.held.att).scope && vm.ads > 0.85;
    ui.scope(scoped);
    ui.reticle?.(info.isGun && game.inv.held && vm.ads > 0.85 ? (gunStats(game.inv.held.id, game.inv.held.att).optic || (scoped ? 'scope' : null)) : null); // v18: crisp sights
    document.getElementById('crosshair').style.visibility = info.isGun && vm.ads > 0.6 ? 'hidden' : '';
    vm.visible = !scoped;
    // held item in third person hand
    updateHandItem();
  });
  eggIcons.tick(); /* 🥚 v40 */
  journal.tick(); // 📓 v27 B: draws a couple of journal pictures per frame while any are waiting
  if (game.vrBarrels) game.vrBarrels.rotation.z += (gunner.spin || 0) * dt * 42; // 🌀 v27 minigun barrels in VR
  if (vr.active && vrp) guard('vrPanels', () => vrPanelsFrame(dt));
  // a big panel is open: the 3D view behind barely changes, so draw it less often (saves battery on phones)
  game.panelFrames = ui.panelOpen ? (game.panelFrames || 0) + 1 : 0;
  if (game.stutter > 0 && !vr.active) { game.stutter -= dt; input.endFrame(); return; } // tiny glitch stutter (never in VR: a skipped frame flashes black)
  if (!vr.active && game.panelFrames > 2 && game.panelFrames % 15 !== 0 && !vm.inspect) { input.endFrame(); return; }
  guard('render', () => {
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000000, 1);
  renderer.clear();
  renderer.render(scene, camera);
  if (!vr.active && (game.mode === 'run' || range.active) && (!ui.panelOpen || vm.inspect) && (!player.thirdPerson || info.ads)) vm.render(game.inv.held && ITEMS[game.inv.held.id]?.gun ? 70 / (1 + (info.zoom - 1) * vm.ads * 0.35) : 70);
  });
  input.endFrame();
}
let handId = null, handObj = null;
const handGuns = {};
function updateHandItem() {
  const id = game.inv.held?.id || null;
  if (id === handId) return;
  handId = id;
  if (handObj) handObj.removeFromParent();
  handObj = null;
  if (!id) return;
  if (ITEMS[id].gun) {
    const gid = ITEMS[id].gun;
    const m = (handGuns[gid] ||= buildGunModel(gid));
    handObj = m.group;
    handObj.scale.setScalar(1.4);
    handObj.rotation.set(-Math.PI / 2, Math.PI, 0);
    handObj.position.set(0, -0.05, -0.1);
  } else {
    const vmModel = vm.model;
    if (!vmModel) return;
    handObj = (vmModel.group || vmModel).clone();
    handObj.rotation.set(-Math.PI / 2, 0, 0);
    handObj.scale.setScalar(1.3);
  }
  player.char.hand.add(handObj);
}

// ---------- boot ----------
document.getElementById('boot')?.classList.add('done');
setTimeout(() => document.getElementById('boot')?.remove(), 700);
enterHub();
addEventListener('pointerdown', () => audio.init(), { once: true });
addEventListener('keydown', () => audio.init(), { once: true });
// 🖱️ v33 (kid: "disable the right click ui … back / next page / print"): the browser's right-click menu never shows in the game
addEventListener('contextmenu', (e) => { if (!(e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) e.preventDefault(); }, true);
requestAnimationFrame(frame);

// 🧪 test hooks (console): game.dev.time(0.6), game.dev.give('rifle'), game.dev.spawn('knocker')
game.dev = {
  get classPowers() { return powers; }, setClass: (id) => { meta.cls = id; if (!meta.owned.includes(id)) meta.owned.push(id); game.saveMeta(); }, gemsFor: () => game.run && gemsFor(game.run), /* 🧢 v53 tests */
  get hubFights() { return hubFights.dev; }, /* 🥊 v51 tests: arenas() / end(i) / count() / sim(seconds) */
  get player() { return player; }, /* 🛡️ v45 tests: game.dev.player.char.setArmour */
  get hub() { return hub; }, /* 🏛️ v42 tests: hub.gallery() / hub.setCage(i, id) */
  get autoMiner() { return autoMiner.dev; }, get fluids() { return fluids; }, // ⛏️ v37 tests
  get worldmender() { return mender.dev; }, /* 🪄 v50 tests: restore([x,y,z],[x,y,z]) / undo() / runAll() / genAt(x,y,z) */
  get structTool() { return structTool.dev; }, placeStructure: (id, x, y, z, rot = 0) => structTool.dev.place(id, x, y, z, rot), /* 🏗️ v49E tests */
  creative: (on = true) => setCreative(on), get golems() { return golems; }, /* 🏗️ v49E tests: game.dev.creative(true) */
  get ambush() { return ambush; }, /* 🫣 v48 tests: game.dev.ambush.stats / force(m, v) */
  giantAbility: (id, power) => giantAb.dev.force(id, power), get giantAb() { return giantAb.dev; }, press: (c) => input.press(c), /* 🗻 v41: game.dev.giantAbility('tallGrin', 'smash') */
  // 🧪 v19: make + start a new Wild World with this seed / teleport there (x, z)
  newWild(seed = 12345, diff = 'easy', opts = {}) { if (typeof diff === 'object') { opts = diff; diff = 'easy'; } const id = worlds.create(diff, opts.grand ? 'Grand Valley' : 'Test Wild', 'wild', seed, opts.grand); startRun(diff, id); return id; }, // 🏔️ v36: game.dev.newWild(seed, { grand: true }) forces a Grand Valley
  tp: (x, z) => wildTeleport(x, z),
  origin: () => ({ ...RO }),
  time(t) { if (game.run) game.run.time = t; },
  night(n) { if (game.run) { game.run.night = n - 1; game.run.time = 0.519; } },
  give(id, n = 1) { game.inv.add(id, n); },
  die: (by = 'a test') => die(by), // 💀 v33 tests
  stuck: () => ({ dead: game.dead, panel: ui.panelOpen, active: input.active(), locked: input.locked, drag: input.dragMode, wantLock: input.wantLock, overlay: !!stuckEl && !stuckEl.hidden }),
  /* 🧬 v46 tests: game.dev.setKills('paleCrawler', 3600) → Lv 151 in Hard; game.dev.evolve('paleCrawler') (n = 0 un-evolves) */
  setKills(id, n) { journal.data.kills[id] = n; journal.data.seen[id] = Math.max(1, journal.data.seen[id] || 0); journal.flush(); return { kills: n, typeLevel: typeLevel(n), canEvolve: canEvolve(n, journal.data.evo[id] || 0) }; },
  evolve(id, n = 1) { journal.setEvo(id, n); return journal.data.evo[id] || 0; },
  monsterList: () => monsters.list, /* 🧪 v52 tests */
  hurt: (m, d) => monsters.hurt(m, d, { onKill: onMonsterKilled }), /* 🧬 v48d tests: kill a spawned (warped EVO) monster */
  spawn(id, d = 6) { const p = player.pos.clone().addScaledVector(player.dir().setY(0).normalize(), d); p.y = player.pos.y; return monsters.spawn(id, p, { blood: false }); },
  ob(n) { if (game.run) game.run.ob = n; },
  blockNum: (id) => B(id),
  encounters: () => encounters,
  collapsePlatforms: () => collapsePlatforms(game.run), warnPlatforms: () => warnPlatforms(game.run), spawnPlatform: () => spawnPlatform(game.run),
  openGuardPanel: (h) => openGuardPanel(h), openVillagerPanel: (h) => openVillagerPanel(h),
  openAttach: (t) => openAttach(t), openMonitor: () => openMonitor(), openOrders: () => openOrders(), helpers, save: () => saveRun(), /* v44 test hook */
  // ⏩ run the game logic without drawing (for tests)
  simulate(seconds, dt = 1 / 20, each) {
    for (let t = 0; t < seconds; t += dt) {
      runUpdate(dt);
      vm.update(dt, { moving: player.moving, sprint: player.sprint, adsWanted: false, lookDX: 0, lookDY: 0, onGround: player.onGround, thirdPerson: false });
      sky.update(game.run.time, false, camWorld());
      world.update(20);
      if (!vr.active) player.placeCamera(dt, false);
      each && each(t);
      input.endFrame();
    }
  },
  // 🧪 AI test: every monster on a small island with a bridge, a gap and a step; nobody should fall off
  testAI(ids, seconds = 60, far = false) {
    const w = world, set = (x, y, z, id) => w.set(x, y, z, B(id));
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (x || z) set(x, 0, z, 'cobble');
    for (let x = 4; x <= 6; x++) set(x, 0, 0, 'driftPlanks'); // bridge
    for (let x = 8; x <= 10; x++) for (let z = -1; z <= 1; z++) set(x, 0, z, 'cobble'); // after a 1-block gap
    for (let z = -1; z <= 1; z++) set(10, 1, z, 'cobble'); // a step up
    set(-2, 1, -2, 'driftLog'); set(-2, 2, -2, 'driftLog');
    for (let x = 19; x <= 21; x++) for (let z = -1; z <= 1; z++) set(x, 0, z, 'cobble'); // a far island nobody can reach
    w.flush();
    game.noSpawn = true;
    const out = [];
    monsters.clear(); player.teleport(10.5, 2, 0.5); this.simulate(1); // warm up
    for (const id of ids) {
      monsters.clear();
      game.run.time = 0.75; game.run.night = 6;
      player.teleport(far ? 20.5 : 10.5, far ? 1 : 2, 0.5);
      const m = monsters.spawn(id, new THREE.Vector3(-2.5, 1, 2.5), { hpMult: 50 });
      m.revealing = true;
      let fell = false, reachedAt = -1, minD = 99;
      const hits0 = monsters.hits || 0, falls0 = monsters.falls || 0;
      this.simulate(seconds, 1 / 20, (t) => {
        game.run.hp = 999; game.noise = 1;
        if (player.pos.y < 0.5) player.teleport(far ? 20.5 : 10.5, far ? 1 : 2, 0.5); // keep the test player on the platform
        if (!m.alive) return;
        if (m.pos.y < -5 && m.state !== 'emerge') fell = true;
        const d = Math.hypot(m.pos.x - player.pos.x, m.pos.z - player.pos.z);
        minD = Math.min(minD, d);
        if (d < 2.6 && reachedAt < 0) reachedAt = Math.round(t);
      });
      out.push({ id, fell: fell || (monsters.falls || 0) > falls0, reachedAt, minDist: Math.round(minD * 10) / 10, hits: (monsters.hits || 0) - hits0 });
    }
    game.noSpawn = false;
    monsters.clear();
    return out;
  },
  // 🏃 movement test: how far do you get in 2 s walking / sprinting / crouching?
  testMove() {
    const out = {};
    const w = world;
    for (let x = -40; x <= 40; x++) for (let z = -3; z <= 3; z++) w.set(x, -5, z, B('cobble'));
    w.flush();
    game.forceInput = true; game.noSpawn = true;
    for (const [name, keys] of [['walk', [KEY.forward]], ['sprint (Ctrl)', [KEY.forward, KEY.sprint]], ['crouch (Shift)', [KEY.forward, KEY.crouch]]]) {
      player.teleport(-30.5, -4, 0.5); player.yaw = -Math.PI / 2; player.pitch = 0;
      this.simulate(0.5);
      keys.forEach((k) => input.keys.add(k));
      const x0 = player.pos.x;
      this.simulate(2);
      out[name] = Math.round((player.pos.x - x0) / 2 * 100) / 100 + ' m/s';
      keys.forEach((k) => input.keys.delete(k));
    }
    // double-tap W
    player.teleport(-30.5, -4, 0.5); this.simulate(0.3);
    input.keys.add(KEY.forward); input.press(KEY.forward); this.simulate(0.1); input.keys.delete(KEY.forward); this.simulate(0.1);
    input.keys.add(KEY.forward); input.press(KEY.forward);
    const x1 = player.pos.x; this.simulate(2); out['double-tap W'] = Math.round((player.pos.x - x1) / 2 * 100) / 100 + ' m/s';
    input.keys.delete(KEY.forward);
    game.forceInput = false; game.noSpawn = false;
    return out;
  },
  // 🧱 Easy Bridge test: walk off the edge holding 5 cobble (+10 in the bag)
  testBridge() {
    const w = world;
    for (let x = -3; x <= 0; x++) for (let z = -1; z <= 1; z++) w.set(x, 10, z, B('cobble'));
    w.flush();
    game.forceInput = true; game.noSpawn = true;
    game.inv.clear(); game.inv.sel = 0; game.inv.slots[0] = { id: 'cobble', n: 5 }; game.inv.slots[20] = { id: 'cobble', n: 10 }; game.inv.changed();
    player.teleport(-1.5, 11, 0.5); player.yaw = -Math.PI / 2; player.pitch = 0;
    this.simulate(0.3);
    input.keys.add(KEY.forward);
    this.simulate(8);
    input.keys.delete(KEY.forward);
    const placed = []; for (let x = 1; x <= 30; x++) if (w.get(x, 10, 0)) placed.push(x);
    const out = { blocksPlaced: placed.length, cobbleLeft: game.inv.count('cobble'), playerX: Math.round(player.pos.x * 10) / 10, playerY: Math.round(player.pos.y * 10) / 10, stillOnBridge: player.pos.y > 10.5 };
    game.forceInput = false; game.noSpawn = false;
    return out;
  },
  spawnAt(id, x, y, z, blood = false) { return monsters.spawn(id, new THREE.Vector3(x, y, z), { blood }); },
  player, monsters, world, camera, vm, ui, scene, animals, meta, renderer, drops, audio, input, touch, rails, defences, drones, vr, powers, journal, gunner, THREE, encountersApi: encounters, onKill: (m) => onMonsterKilled(m),
  hurtPlayer: (d, from, m, o) => hurt(d, from, m, o), theDark: (m) => theDarkArrives(m), mods: () => mods(), lightPortal: (h) => lightPortal(h), travel: (to) => travel(to), switchDim: (to) => switchDim(to), useBlock: (h) => tryUse(h), cinderApi: () => wild, bats, weather, stalFalls, animals, golems, keys: KEY, reinforce: (h) => reinforceBlock(h), buildGunModel, buildAttachment, setThermal: (on) => setThermal(on), attachments: ATTACHMENTS, gunStats, DAY_SECONDS, wildApi: () => wild, blockNames: BLOCK_BY_NUM.map((b) => b.id), place: (x, y, z) => tryPlace({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0 }), placeHit: (h) => tryPlace(h), /* 🔥 v40 test: place on any face */ breakBlock: (x, y, z) => { const n = world.get(x, y, z); world.set(x, y, z, 0); onBlockBroken(x, y, z, n, true); }, setOB: (id) => { game.run.obNext = id; setOneBlockLook(id); }, headLamp, torchLights, sky, fx, crack, hl, obGlow,
};
game.enterVR = enterVR;
let wwTests = null; game.dev.testWW = (o) => (wwTests ||= createWWTest({ world, monsters, player, game, settings, renderer, scene })).testWW(o); /* 🪟 v49C Window Watcher: hut window + tree, spotted → scare (normal / reduced) → stretched-arm charge */
let aiTests = null; game.dev.testIQ = (which) => (aiTests ||= createAITests({ world, monsters, player, game })).testIQ(which); // 🧪 v28 monster IQ numbers
// ---------- 🥽 v23 phase 2: VR panels (wrist HUD, floating bag / benches / pause, toasts) ----------
vrp = createVRPanels({
  scene, ui, game, parent: vr.rig, openPause, isVR: () => vr.active, hotbarMode: () => settings.vrHotbar || 'front', // 🥽 v30 buzz: (s, ms) => vr.buzz('right', s, ms),
  exitVR: () => { try { renderer.xr.getSession()?.end(); } catch { /* already ended */ } },
  vitals: () => (game.run ? { hp: Math.max(0, game.run.hp), maxHp: PLAYER.maxHp * (mods().maxHp || 1), food: game.run.hunger, maxFood: PLAYER.maxHunger } : null),
});
const vrPanelsDev = makeVRPanelsDevHook({ vrp, game, camera, scene, ui });
game.dev.vrPanels = vrPanelsDev;
const vrMirror = () => vr.active || vrPanelsDev.isOn();
let vrLastHint = null;
for (const [name, fn] of [['toast', (t, c) => vrp.toast(t, c)], ['subtitle', (t) => vrp.subtitle(t)], ['banner', (t, sub) => vrp.toast(sub ? `${t} — ${sub}` : t, '#ffd54a')], ['hint', (t) => vrp.hint(t)],
  ['showItemName', (st) => { if (st) vrp.itemName(itemLine(st, game.inv), rarityOf(st.id)); }]]) {
  const orig = ui[name].bind(ui);
  ui[name] = (...a) => { const r = orig(...a); if (vrMirror()) fn(...a); if (vr.active && (name !== 'hint' || a[0] !== vrLastHint)) { if (name === 'hint') vrLastHint = a[0]; vr.softRelease(); } return r; }; // v24: a pop-up never keeps a control held
}
vr.uiBusy = () => vrp.isOpen || vrp.busy; // a trigger press on a panel never mines / shoots
vr.panelOpen = () => !!ui.panelOpen; // v24: a panel opening / closing lets go of every VR input
vr.onMenu = () => { // Y: the bag (or close what's open)
  if (ui.panelOpen) { if (ui.panelOpen !== 'death') ui.closePanel(); }
  else if (game.mode === 'run' && !game.dead) { audio.play('ui'); ui.openPanel('inventory'); }
};
vr.onPause = () => { // X: pause (or close what's open)
  if (ui.panelOpen) { if (ui.panelOpen !== 'death') ui.closePanel(); }
  else if (game.mode === 'run' && !game.dead) openPause();
  else if (game.mode === 'hub') ui.openPanel('settings');
};
const _vrRay = new THREE.Raycaster();
// 🥽 v25 "you swing your controller to fight": a fast swing of a hand (right: unless it holds a gun; left: a fist or a
// melee tool in the off-hand) that passes through a monster hits it. Damage = the held tool's melee damage × swing
// speed (2.2 m/s minimum), 0.4 s cooldown per hand, normal knockback + dust. Farm animals follow the melee rule
// (animals.meleeHurt only hurts hen / sheep / cow / pig); Villagers, axolotls and other animals never.
const SWING_MIN = 2.2, SWING_CD = 0.4;
const _sw = new THREE.Vector3();
function vrSwingMelee() {
  for (const h of ['right', 'left']) {
    const S = vr.swing?.[h];
    if (!S?.ok || S.cd > 0 || S.speed < SWING_MIN) continue;
    const st = h === 'right' ? game.inv.held : game.inv.offhand, it = st && ITEMS[st.id];
    if (it?.gun) continue; // guns don't melee by swinging
    if (h === 'left' && it && !it.tool) continue; // the left hand swings with a fist or a tool / sword
    _sw.subVectors(S.pos, S.prev);
    const len = _sw.length();
    if (len < 1e-4) continue;
    _sw.divideScalar(len);
    const o = S.prev.clone().addScaledVector(_sw, -0.15), reach = len + 0.35;
    const mh = monsters.rayHit(o, _sw, reach), ah = animals.rayHit(o, _sw, reach);
    if (!mh && !ah) continue;
    const tier = it?.tool ? it.tier : 'hand';
    const sp = Math.min(1.5, 0.8 + (S.speed - SWING_MIN) * 0.18);
    const dmg = MELEE[tier] * (it?.tool === 'sword' ? MELEE.swordBonus : 1) * (mods().meleeDmg || 1) * sp;
    const flat = _sw.clone().setY(0).normalize();
    if (mh && (!ah || mh.dist <= ah.dist)) {
      monsters.hurt(mh.monster, dmg, { onKill: onMonsterKilled });
      mh.monster.vel.addScaledVector(flat, 6);
      audio.play('hit', { pos: mh.monster.pos });
      floaters.add(mh.monster.pos.clone().setY(mh.monster.pos.y + 1.6), `${Math.round(dmg)}`, '#fff');
    } else {
      const a = ah.animal, at = a.pos.clone();
      const drops = animals.meleeHurt(a, dmg, flat);
      if (drops) for (const [id, n] of drops) dropItem(id, n, Math.floor(at.x), Math.floor(at.y), Math.floor(at.z), false);
    }
    vr.buzz(h, 0.9, 70); S.cd = SWING_CD; game.vrSwingHits = (game.vrSwingHits || 0) + 1;
  }
}
function vrPanelsFrame(dt) {
  // the watch on the back of your left forearm (v25: on the controller's pointing space, like the hands)
  if (vr.ctrl.left && vrp.wrist.parent !== vr.ctrl.left) { vr.ctrl.left.add(vrp.wrist); vrp.wrist.position.set(0, 0.01, 0.17); }
  vr.setJacket(cls().color); // v24: the sleeves on your VR hands are your class colour
  const c = vr.ctrl.right;
  if (c) {
    const { o, d } = vr.aimRay();
    _vrRay.set(o, d); _vrRay.far = 8;
    const res = vrp.pointer(_vrRay, vr.button('right', 0), vr.button('left', 1), vr.button('right', 1));
    if (res.hit) vr.setCursor(null, res.distance), c.userData.ray && (c.userData.ray.scale.z = Math.max(0.05, res.distance));
    else if (game.mode === 'run' || game.mode === 'hub') { // v25: a bright dot where the ray hits a block or a monster
      const far = vr.holdingGun ? 40 : PLAYER.reach + 1;
      const wh = world.raycast(o, d, far), mh = game.mode === 'run' ? monsters.rayHit(o, d, far) : null;
      const dist = Math.min(wh ? wh.dist : Infinity, mh ? mh.dist : Infinity);
      if (dist < Infinity) vr.setCursor(o.clone().addScaledVector(d, dist - 0.02), dist); else vr.setCursor(null, 0);
    }
  }
  if (game.mode === 'run' && !ui.panelOpen && !game.dead) vrSwingMelee();
  vrp.update(dt, camera);
}
window.game = game;
