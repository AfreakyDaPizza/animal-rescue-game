// 🧑‍🌾 Hired Villagers (pay emeralds at a Villager). Workers: Miner, Lumberjack, Farmer, Builder.
// Guards: Melee, Shield, Bow — they fight MONSTERS ONLY. Press X for the command menu.
import * as THREE from 'three';
import { buildVillager } from './villager.js';
import { buildPixelItem, buildHeldItem } from './character.js';
import { createArmourRig, villagerRig } from './armourModels.js';
import { B, BLOCK_BY_NUM, BLOCKS } from './data/blocks.js';
import { HIRE, GUNS, ARMOUR, ARMOUR_SHARE, TOOL_SPEED, MELEE, GUARD_MILESTONES, GUARD_PERK_ARMOUR, GUARD_PERKS, GUARD_PERK_NUM as PN, GUARD_SKILLS, GUARD_SKILL_COST, AMBUSH, GUARD_KILL_XP, GUARD_XP_PER_LEVEL, GUARD_BLOCK_XP, GUARD_BLOCK_XP_CD, GUARD_TRAIN as GT, PLAYER } from './data/balance.js';
import { buildGunModel } from './gunModels.js';
import { gunStats } from './guns.js';
import { ITEMS } from './data/items.js';
import { audio } from './audio.js';
import { dressReinforcer, createReinforceJob } from './reinforcer.js'; /* 🔩 v47 */

const COAT = { miner: 0x6b5a3a, lumberjack: 0x8a3a2a, farmer: 0x6b8a3a, builder: 0xc9a227, melee: 0x5a6b7d, shield: 0x3a4a6b, bow: 0x3a6b4a, reinforcer: 0x4f7fb8 };
const TOOL = { miner: 'stonePick', lumberjack: 'stoneAxe', farmer: 'woodShovel', builder: 'driftPlanks', melee: 'ironBlade' };
const key = (x, y, z) => `${x},${y},${z}`;
// ✏️ v27: every hired villager gets a friendly name (you can change it with the 🪄 Villager Tool)
export const HELPER_NAMES = ['Pip', 'Moss', 'Juniper', 'Bramble', 'Tock', 'Fennel', 'Olly', 'Wren', 'Basil', 'Clove', 'Dusty', 'Pebble', 'Rowan', 'Hazel', 'Nutmeg', 'Biscuit', 'Tilly', 'Barnaby', 'Quill', 'Marlo', 'Sprout', 'Cosmo', 'Ziggy', 'Mabel', 'Toffee', 'Rusty', 'Willow', 'Bean', 'Cricket', 'Bob', 'Dot', 'Fig', 'Gus', 'Ivy', 'Jasper', 'Kit', 'Lark', 'Nell', 'Otto', 'Plum'];
export const NAME_MAX = 20;
// 🏳️ v32 teams: colours + ready-made team names (VR has no keyboard)
export const TEAM_COLOURS = ['#ff5a5a', '#4aa8ff', '#5fd35f', '#ffd54a', '#c77dff', '#ff9a3a', '#3fe0d0', '#ff6ad5'];
export const TEAM_NAMES = ['Red Squad', 'Night Watch', 'Shield Wall', 'Diggers', 'Team Alpha', 'Team Bravo', 'Farm Crew', 'Builders', 'Iron Guard', 'Scouts'];
// 🗡️🛡️ v32 guard AI numbers
const BLADE = { wind: 0.3, leash: 14, giveUp: 20, reassign: 0.35 };
const FORM = { workerBehind: 1.8, front: 2.6, bladeGap: 1.8, back: 3, gunGap: 2.2, gunMinSide: 1.3, peek: 1.6, shieldAhead: 1.1 }; // 🪖 v34 formation (metres)
const SHIELD = { ring: 2.5, watch: 9, up: 6, bash: 1.9, bashCd: 1.6, bashPush: 8, tauntEvery: 2.5, tauntRange: 8, tauntMax: 2, tauntFor: 5, block: 0.15 };
const PATROL_R = 8; // 🚶 v40 patrol area radius (blocks)
const JOB = { miner: 'Miner', lumberjack: 'Lumberjack', farmer: 'Farmer', builder: 'Builder', melee: 'Blade', shield: 'Shield', bow: 'Bow', reinforcer: 'Reinforcer' };
// a name tag that floats over the villager's head (canvas sprite, redrawn only when the text changes)
function makeTag() {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 96;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.6, 2.6 * 96 / 640, 1);
  sp.position.y = 2.35;
  sp.renderOrder = 5;
  sp.userData = { c, tex, text: '' };
  return sp;
}
function drawTag(sp, name, job, colour) {
  const text = name + '|' + job + '|' + colour;
  if (sp.userData.text === text) return;
  sp.userData.text = text;
  const { c, tex } = sp.userData, x = c.getContext('2d');
  x.clearRect(0, 0, c.width, c.height);
  let fa = 40, fb = 30;
  x.font = `700 ${fa}px system-ui, sans-serif`;
  let a = x.measureText(name).width;
  x.font = `600 ${fb}px system-ui, sans-serif`;
  let b = x.measureText(' · ' + job).width;
  const k = Math.min(1, (c.width - 48) / (a + b)); // long name: shrink to fit
  fa *= k; fb *= k; a *= k; b *= k;
  const w = a + b + 36, x0 = (c.width - w) / 2;
  x.fillStyle = 'rgba(12, 10, 20, 0.62)';
  x.beginPath(); x.roundRect(x0, 14, w, 68, 20); x.fill();
  x.strokeStyle = colour; x.lineWidth = 4; x.stroke();
  x.textBaseline = 'middle';
  x.font = `700 ${fa}px system-ui, sans-serif`; x.fillStyle = '#ffffff'; x.fillText(name, x0 + 18, 49);
  x.font = `600 ${fb}px system-ui, sans-serif`; x.fillStyle = '#d8f5c0'; x.fillText(' · ' + job, x0 + 18 + a, 50);
  tex.needsUpdate = true;
}

export function createHelpers(scene, world, deps) {
  // deps: { monsters, fx, player, game, breakOneBlock(sinkFn), animals, floaters, hurtMonster(m, dmg) }
  const list = [];
  const teams = []; // 🏳️ v32 { id, name, color, leader: helper id }
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  function makeModel(role) {
    const v = buildVillager();
    // role look: coloured band on the hat + a tool / shield / bow in the hands
    v.lantern.visible = false;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.54), new THREE.MeshLambertMaterial({ color: COAT[role] }));
    band.position.y = 0.3;
    band.userData.hat = true; /* hidden under a helmet (v45) */
    v.head.add(band);
    const hand = new THREE.Group();
    hand.position.set(0, -0.62, 0.08);
    v.armR.add(hand);
    v.hand = hand;
    if (TOOL[role]) { const t = buildPixelItem(TOOL[role], 0.5); t.rotation.set(0, -Math.PI / 2, -0.4); t.position.y = 0.15; hand.add(t); }
    if (role === 'shield') {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.5), new THREE.MeshStandardMaterial({ color: 0x5d6670, metalness: 0.6, roughness: 0.4 }));
      sh.position.set(-0.12, -0.45, 0.15);
      sh.userData.shield = true;
      // 🛡️ v32: the shield held up in front (shown while blocking)
      const up = v.raised = new THREE.Group();
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.07), new THREE.MeshStandardMaterial({ color: 0x5d6670, metalness: 0.6, roughness: 0.4 }));
      const boss = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.06), new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.7, roughness: 0.3 }));
      boss.position.z = 0.05;
      up.add(face, boss);
      up.position.set(0.05, 1.05, 0.42);
      up.visible = false;
      v.raisedFace = face;
      v.group.add(up);
      v.armL.add(sh);
      const t = buildPixelItem('stoneBlade', 0.45); t.rotation.set(0, -Math.PI / 2, -0.4); t.position.y = 0.12; hand.add(t);
    }
    if (role === 'bow') {
      const bow = v.bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 4, 12, Math.PI), new THREE.MeshLambertMaterial({ color: 0x6b4a2f }));
      bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
      bow.position.set(0, 0, 0.1);
      hand.add(bow);
    }
    if (role === 'reinforcer') dressReinforcer(v); /* 🔩 v47 */
    return v;
  }
  const job = (h) => (h.gun && h.role === 'bow' ? `🔫 Gunner` : `${HIRE[h.role].icon} ${HIRE[h.role].name}`) + (HIRE[h.role].guard ? ' Lv' + h.level : '');
  const label = (h) => `${h.name} · ${job(h)}`;
  const tagColour = (h) => '#' + new THREE.Color(COAT[h.role] || 0x6b8a3a).offsetHSL(0, 0.1, 0.25).getHexString();
  function randomName() {
    const used = new Set(list.map((h) => h.name));
    const free = HELPER_NAMES.filter((n) => !used.has(n));
    const pool = free.length ? free : HELPER_NAMES;
    return pool[Math.floor(Math.random() * pool.length)] + (free.length ? '' : ' ' + (list.length + 1));
  }
  const cleanName = (n) => String(n || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

  /* 🏅🌳 v44 (kid: "the total of all your guards' levels added together"): TOTAL GUARD LEVEL = the levels of every hired guard added up.
     The highest total ever reached (prog.best) unlocks milestone perks for EVERY guard of a role. One shared Skill Token pool
     (1 token per level any guard gains = prog.earned) and one skill tree per role (prog.skills[role]) that works for all guards of that role. */
  const GUARD_ROLES = ['melee', 'shield', 'bow'];
  const prog = { best: 0, earned: 0, seen: 0, skills: { melee: {}, shield: {}, bow: {} } };
  const totalLevel = () => { let t = 0; for (const h of list) if (HIRE[h.role].guard) t += h.level || 1; return t; };
  const perkRole = (h) => (h.role === 'bow' && h.gun ? 'gunner' : h.role);
  const perkList = (h) => (HIRE[h.role].guard ? GUARD_PERKS[perkRole(h)] || [] : []);
  const hasPerk = (h, id) => perkList(h).some((p) => p.id === id && prog.best >= p.lv);
  /* the free armour tier of the highest milestone reached (or null) */
  function perkArmour(h) { if (!HIRE[h.role].guard) return null; let t = null; for (const lv of GUARD_MILESTONES) if (prog.best >= lv && GUARD_PERK_ARMOUR[lv]) t = GUARD_PERK_ARMOUR[lv]; return t; }
  /* sum of the effects of the skill nodes bought for a role */
  function roleFx(role) {
    const o = {}, tree = GUARD_SKILLS[role], sk = prog.skills[role];
    if (!tree || !sk) return o;
    for (const br of tree) { const n = Math.min(br.nodes.length, sk[br.id] || 0); for (let i = 0; i < n; i++) for (const k in br.nodes[i].fx) o[k] = (o[k] || 0) + br.nodes[i].fx[k]; }
    return o;
  }
  const skillFx = (h) => (HIRE[h.role].guard ? roleFx(h.role) : {});
  function tokens() {
    let spent = 0;
    for (const role of GUARD_ROLES) for (const br of GUARD_SKILLS[role] || []) for (let i = 0; i < Math.min(br.nodes.length, prog.skills[role]?.[br.id] || 0); i++) spent += GUARD_SKILL_COST[i];
    return { total: prog.earned, spent, free: prog.earned - spent };
  }
  /* every frame: keep the best total + show new milestones */
  function updateProg() {
    const t = totalLevel();
    if (t > prog.best) prog.best = t;
    if (prog.best > prog.seen) {
      let dress = false;
      for (const lv of GUARD_MILESTONES) {
        if (prog.best < lv || prog.seen >= lv) continue;
        const parts = [];
        for (const r of ['melee', 'shield', 'bow', 'gunner']) { const p = (GUARD_PERKS[r] || []).find((x) => x.lv === lv); if (p) parts.push(`${r === 'gunner' ? '🔫 Gunners' : HIRE[r].icon + ' ' + HIRE[r].name + 's'}: ${p.icon} ${p.name}`); }
        const arm = GUARD_PERK_ARMOUR[lv];
        const head = `🏅 Total guard level ${lv}!${arm ? ' Every guard gets ' + arm[0].toUpperCase() + arm.slice(1) + ' armour' : ''}`;
        deps.floaters.add(deps.player.pos.clone().setY(deps.player.pos.y + 2.6), head, '#ffe08a', { big: true, life: 3.5 });
        deps.ui?.toast?.(head, '#ffe08a');
        for (const ptxt of parts) deps.ui?.toast?.('🏅 ' + ptxt, '#ffe08a');
        for (const h of list) if (HIRE[h.role].guard && h.down <= 0) deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.6), `🏅 ${(perkList(h).find((x) => x.lv === lv) || {}).name || 'New perk'}!`, '#ffe08a');
        audio.play('levelUp');
        api.perkAnnounced = (api.perkAnnounced || 0) + 1;
        dress = true;
      }
      prog.seen = prog.best;
      if (dress) for (const h of list) if (HIRE[h.role].guard) api.dressUp(h);
    }
  }
  function maxHp(h) { const H = HIRE[h.role]; if (!H.guard) return H.hp; return H.hp * (1 + 0.2 * ((h.level || 1) - 1)) * (1 + (skillFx(h).hp || 0)); }
  /* damage multiplier: level (+15% a level, guns +10%), ⚔️ skills, 🗡️ Sharp Blade */
  function dmgMul(h, gun) { const S = h.S || skillFx(h); return (1 + (gun ? 0.1 : 0.15) * (h.level - 1)) * (1 + (S.dmg || 0)) * (h.role === 'melee' && !gun && hasPerk(h, 'sharpBlade') ? 1.25 : 1); }
  /* 🔥 set a monster on fire (always sets burnDps: v38c) */
  function ignite(h, m) {
    if (!m || !m.alive || m.def.fireproof) return;
    const S = h.S || {};
    const dps = PN.burnDps + (S.burnDps || 0), t = PN.burnT + (S.burnT || 0);
    m.burnDps = Math.max(m.burnT > 0 && Number.isFinite(m.burnDps) ? m.burnDps : 0, dps);
    m.burnT = Math.max(m.burnT || 0, t);
    api.ignited = (api.ignited || 0) + 1;
  }
  /* hit a monster for a guard: kill = level up (monsters ONLY) */
  function strike(h, m, dmg, fire) {
    if (!m || !m.alive || !Number.isFinite(dmg)) return;
    const was = m.alive;
    deps.hurtMonster(m, dmg);
    if (fire) ignite(h, m);
    if (was && !m.alive) levelUp(h);
  }
  /* 🎯 the monster right behind `foe` (seen from the guard) */
  function behind(h, foe) {
    const dx = foe.pos.x - h.pos.x, dz = foe.pos.z - h.pos.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    let best = null, bd = PN.pierceReach;
    for (const m of deps.monsters.list) {
      if (!m.alive || m === foe) continue;
      const rx = m.pos.x - foe.pos.x, rz = m.pos.z - foe.pos.z, along = rx * ux + rz * uz;
      if (along <= 0 || along > bd || Math.abs(rx * uz - rz * ux) > 1.1) continue;
      bd = along; best = m;
    }
    return best;
  }
  /* 💥 fire burst on a monster: hurts + burns monsters around (no blocks, no villagers, not you) */
  function blast(h, foe, dmg) {
    const c = foe.pos.clone().setY(foe.pos.y + 0.8);
    deps.fx.burst(c, ['#ff8a2a', '#ffd27a', '#ff4a1a', '#3a1a10'], 22, 3.5, 0.12, 0.6, 3);
    audio.play('crumble', { pos: c, vol: 0.7 });
    api.blasts = (api.blasts || 0) + 1;
    for (const m of [...deps.monsters.list]) if (m.alive && m !== foe && m.pos.distanceTo(foe.pos) < PN.blastR) strike(h, m, dmg * PN.blastDmg, true);
    if (foe.alive) ignite(h, foe);
  }
  /* 🔵 Shield guard barriers: { c, r, t, life, heal, mesh } */
  const barriers = [];
  const domeGeo = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  function barrierRadius(h) { const S = h.S || skillFx(h); return (hasPerk(h, 'bigBarrier') ? PN.bigBarrierR : PN.barrierR) + (S.barrierR || 0); }
  function raiseBarrier(h) {
    const S = h.S || skillFx(h);
    const r = barrierRadius(h), life = PN.barrierT + (S.barrierT || 0);
    const mat = new THREE.MeshBasicMaterial({ color: hasPerk(h, 'healBarrier') ? 0x8affc8 : 0x8ad8ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(domeGeo, mat);
    mesh.scale.setScalar(r);
    mesh.position.set(h.pos.x, h.pos.y, h.pos.z);
    mesh.renderOrder = 4;
    scene.add(mesh);
    barriers.push({ c: h.pos.clone(), r, t: life, life, heal: hasPerk(h, 'healBarrier'), mesh, by: h });
    h.barrierCd = PN.barrierCd * Math.max(0.3, 1 - (S.barrierCd || 0));
    api.barriersRaised = (api.barriersRaised || 0) + 1;
    audio.play('levelUp', { pos: h.pos });
    deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.4), '🔵 Barrier!', '#8ad8ff');
  }
  const inBarrier = (p) => barriers.some((b) => b.t > 0 && Math.hypot(p.x - b.c.x, p.z - b.c.z) < b.r && p.y > b.c.y - 1.5 && p.y < b.c.y + b.r + 0.5);
  const barrierOwner = (p) => { const b = barriers.find((b) => b.t > 0 && Math.hypot(p.x - b.c.x, p.z - b.c.z) < b.r && p.y > b.c.y - 1.5 && p.y < b.c.y + b.r + 0.5); return b ? b.by : null; };
  function updateBarriers(dt) {
    for (let i = barriers.length - 1; i >= 0; i--) {
      const b = barriers[i];
      b.t -= dt;
      if (b.t <= 0) { scene.remove(b.mesh); b.mesh.material.dispose(); barriers.splice(i, 1); continue; }
      /* soft fade in / out + a slow gentle glow (no flashing) */
      const age = b.life - b.t;
      b.mesh.material.opacity = 0.2 * Math.min(1, age / 0.25, b.t / 0.4) * (0.9 + 0.1 * Math.sin(age * 3));
      /* monsters inside are gently pushed out (not bosses / gigantic) */
      for (const m of deps.monsters.list) {
        if (!m.alive || m.def.gigantic || m.guardian || m.def.boss) continue;
        const dx = m.pos.x - b.c.x, dz = m.pos.z - b.c.z, d = Math.hypot(dx, dz);
        if (d < b.r && d > 0.01 && m.vel) { m.vel.x += (dx / d) * 10 * dt; m.vel.z += (dz / d) * 10 * dt; }
      }
      if (b.heal) {
        const P = deps.player.pos;
        if (inBarrier(P)) deps.healPlayer?.(PN.barrierHeal * dt);
        for (const o of list) if (o.down <= 0 && Math.hypot(o.pos.x - b.c.x, o.pos.z - b.c.z) < b.r) o.hp = Math.min(maxHp(o), o.hp + PN.barrierHeal * dt);
      }
    }
  }

  function spawn(role, pos, saved = {}) {
    const model = makeModel(role);
    scene.add(model.group);
    const H = HIRE[role];
    const h = {
      role, model, pos: pos.clone(), vel: new THREE.Vector3(), yaw: 0, t: Math.random() * 5,
      order: saved.order || (H.guard ? 'follow' : 'work'), home: saved.home ? new THREE.Vector3(...saved.home) : pos.clone(),
      level: saved.level || 1, kills: saved.kills || 0, xp: Math.max(0, Number(saved.xp) || 0) /* 🛡️ v49D XP from blocking */, hp: saved.hp ?? H.hp, cd: 1, workT: 2, down: saved.down || 0, onGround: false, swing: 0,
      reload: 0,
      inv: saved.inv || Array(18).fill(null),
      equip: saved.equip || { head: null, chest: null, legs: null, feet: null, main: null, off: null },
      task: null,
      name: cleanName(saved.name) || randomName(),
      id: saved.id || 'h' + Math.random().toString(36).slice(2, 9), team: saved.team || null, // 🏳️ v32
      hold: saved.hold || null, // ✋ v27: [x, y, z] of the exact block it stands on, or null
      patrol: saved.patrol || null, // 🚶 v40: [x, y, z] centre of the area it walks around (order 'patrol')
      barrierCd: 0, spinCd: 2, dashCd: 1, shotN: 0, /* v44 */
      /* 🔩 v47 Reinforcer: blocks waiting to be riveted, how many it did, 🤖 Auto on/off */
      rq: Array.isArray(saved.rq) ? saved.rq.filter((c) => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite)).map((c) => c.map((v) => Math.floor(v))) : [],
      rDone: Number(saved.rdone) || 0, rAuto: saved.rauto !== false,
    };
    if (!Number.isFinite(h.level) || h.level < 1) h.level = 1;
    if (saved.hp == null || !Number.isFinite(h.hp)) h.hp = maxHp(h);
    if (h.hold) h.home.set(h.hold[0] + 0.5, h.hold[1], h.hold[2] + 0.5);
    h.tag = makeTag();
    model.group.add(h.tag);
    // the gun is simply whatever gun is in its main hand
    Object.defineProperty(h, 'gun', { get: () => (h.equip.main && ITEMS[h.equip.main.id]?.gun ? h.equip.main : null), set: (v) => { h.equip.main = v; } });
    if (saved.gun && !h.equip.main) h.equip.main = saved.gun; // older saves
    if (saved.ammo) { const i = h.inv.findIndex((s) => !s); if (i >= 0) h.inv[i] = saved.ammo; }
    list.push(h);
    api.dressUp(h);
    return h;
  }
  function remove(h) { scene.remove(h.model.group); list.splice(list.indexOf(h), 1); }

  // nearest Loot Crate to a spot (workers use it as their storage chest)
  function chestNear(p, r = 10) {
    const run = deps.game.run;
    let best = null, bd = r;
    for (const k of Object.keys(run.chests)) {
      const [x, y, z] = k.split(',').map(Number);
      if (world.get(x, y, z) !== B('lootCrate')) continue;
      const d = Math.hypot(x + 0.5 - p.x, y - p.y, z + 0.5 - p.z);
      if (d < bd) { bd = d; best = run.chests[k]; }
    }
    return best;
  }
  function putInChest(chest, id, n, extra) {
    if (!chest) return false;
    for (const s of chest) if (s && s.id === id && !extra && s.n + n <= 64) { s.n += n; return true; }
    const i = chest.findIndex((s) => !s);
    if (i < 0) return false;
    chest[i] = { id, n, ...(extra || {}) };
    return true;
  }

  // 🧠 v27 smarter villagers: lava / water are no-go, a block path (step up 1, drop down 2, never off an edge),
  // unstick themselves, followers keep up (and pop next to you when far behind)
  const hazard = (x, y, z) => { const b = BLOCK_BY_NUM[world.get(x, y, z)]; return !!(b && (b.lava || b.water || b.fluid)); };
  const isFence = (x, y, z) => { const n = world.get(x, y, z); return !!(n && BLOCK_BY_NUM[n].fence); }; /* 🧱 v38: a fence top is not a floor */
  const standable = (x, y, z) => world.solid(x, y - 1, z) && !isFence(x, y - 1, z) && !world.solid(x, y, z) && !world.solid(x, y + 1, z) && !hazard(x, y, z) && !hazard(x, y - 1, z);
  function floorCell(p) {
    const x = Math.floor(p.x), z = Math.floor(p.z);
    let y = Math.floor(p.y + 0.05);
    for (let k = 0; k < 4 && !standable(x, y, z); k++) y--;
    return standable(x, y, z) ? { x, y, z } : null;
  }
  // BFS over the block grid (no jumping over gaps: villagers are careful)
  function findPath(fromP, toP) {
    const st = floorCell(fromP);
    if (!st) return null;
    const g = floorCell(toP) || { x: Math.floor(toP.x), y: Math.floor(toP.y + 0.05), z: Math.floor(toP.z) };
    const k = (x, y, z) => ((x - st.x + 64) * 128 + (z - st.z + 64)) * 1024 + (y - st.y + 512);
    const prev = new Map([[k(st.x, st.y, st.z), null]]);
    const queue = [st];
    let best = st, bestD = Math.hypot(st.x - g.x, (st.y - g.y) * 1.5, st.z - g.z), qi = 0;
    while (qi < queue.length && qi < 2600) { /* v38: looks further for a way round (was 1400) */
      const c = queue[qi++];
      if (c.x === g.x && c.z === g.z && Math.abs(c.y - g.y) <= 1) { best = c; bestD = 0; break; }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = c.x + dx, nz = c.z + dz;
        if (Math.abs(nx - st.x) > 28 || Math.abs(nz - st.z) > 28) continue;
        let n = null;
        if (standable(nx, c.y, nz)) n = { x: nx, y: c.y, z: nz };
        else if (standable(nx, c.y + 1, nz) && !world.solid(c.x, c.y + 2, c.z)) n = { x: nx, y: c.y + 1, z: nz };
        else if (!world.solid(nx, c.y, nz) && !world.solid(nx, c.y + 1, nz)) {
          for (const dd of [1, 2, 3, 4]) { if (standable(nx, c.y - dd, nz)) { n = { x: nx, y: c.y - dd, z: nz }; break; } if (world.solid(nx, c.y - dd, nz)) break; } /* v38: jump down up to 4 blocks (was 2) */
          if (!n && !world.solid(c.x, c.y + 2, c.z) && !world.solid(nx, c.y + 2, nz)) { /* 🦘 v38: jump across a 1-block gap (same level or one lower) */
            const fx2 = c.x + dx * 2, fz2 = c.z + dz * 2;
            if (Math.abs(fx2 - st.x) <= 28 && Math.abs(fz2 - st.z) <= 28 && !hazard(nx, c.y - 1, nz)) {
              if (standable(fx2, c.y, fz2)) n = { x: fx2, y: c.y, z: fz2, gap: true };
              else if (standable(fx2, c.y - 1, fz2)) n = { x: fx2, y: c.y - 1, z: fz2, gap: true };
            }
          }
        }
        if (!n) continue;
        const nk = k(n.x, n.y, n.z);
        if (prev.has(nk)) continue;
        prev.set(nk, c);
        queue.push(n);
        const d = Math.hypot(n.x - g.x, (n.y - g.y) * 1.5, n.z - g.z);
        if (d < bestD) { bestD = d; best = n; }
      }
    }
    const nodes = [];
    for (let c = best; c; c = prev.get(k(c.x, c.y, c.z))) nodes.push(c);
    nodes.reverse();
    return { nodes, reached: bestD < 1.6 };
  }
  // one step toward a point; never into the void, lava or water
  function walk(h, target, speed, dt, jumpUp = false, leap = false) {
    tmp.set(target.x - h.pos.x, 0, target.z - h.pos.z);
    const d = tmp.length();
    if (d > 0.15 && speed > 0) {
      tmp.divideScalar(d);
      h.yaw = Math.atan2(tmp.x, tmp.z);
      const ax = h.pos.x + tmp.x * 0.55, az = h.pos.z + tmp.z * 0.55;
      const g = world.groundBelow(ax, h.pos.y + 1.2, az);
      let bad = !leap && (g === null || g < h.pos.y - 4.6); /* v38: 4-block drops OK; a planned gap jump may cross the hole */
      if (!bad && g !== null) for (let y = Math.floor(h.pos.y + 1); y >= g - 1; y--) if (hazard(Math.floor(ax), y, Math.floor(az))) { bad = true; break; }
      if (bad) { h.vel.x = h.vel.z = 0; } else { const sp = Math.min(speed, d / Math.max(dt, 1e-3)); h.vel.x = tmp.x * sp; h.vel.z = tmp.z * sp; }
    } else { h.vel.x *= 0.5; h.vel.z *= 0.5; }
    h.vel.y -= 24 * dt;
    const r = world.moveBox(h.pos, h.vel, dt, 0.3, 1.8, 1.05);
    if (r.onGround && ((r.hitX || r.hitZ) || (jumpUp && d < 1.4) || (leap && d < 2.4))) h.vel.y = 7.6;
    h.onGround = r.onGround;
    return d;
  }
  // walk along a block path to the target (or as close as it can get)
  function move(h, target, near, speed, dt) {
    const flat = Math.hypot(target.x - h.pos.x, target.z - h.pos.z);
    if (flat <= near && Math.abs(target.y - h.pos.y) < 2.5) { h.path = null; h.stuckN = 0; return walk(h, h.pos, 0, dt); }
    h.pathT = (h.pathT ?? 0) - dt;
    if (h.pathT <= 0 || !h.path) { h.pathT = 0.5 + Math.random() * 0.2; h.path = findPath(h.pos, target); h.pathI = 1; }
    let steer = target, jumpUp = false, leap = false;
    const p = h.path;
    if (p && p.nodes.length > 1) {
      while (h.pathI < p.nodes.length - 1) { const n = p.nodes[h.pathI]; if (Math.hypot(n.x + 0.5 - h.pos.x, n.z + 0.5 - h.pos.z) < 0.35 && Math.abs(n.y - h.pos.y) < 0.6) h.pathI++; else break; }
      const n = p.nodes[Math.min(h.pathI, p.nodes.length - 1)];
      // last node: aim for the real target (precise Hold), else the node centre
      steer = h.pathI >= p.nodes.length - 1 && p.reached ? target : tmp2.set(n.x + 0.5, n.y, n.z + 0.5);
      jumpUp = n.y > Math.floor(h.pos.y + 0.01) + 0.5;
      leap = !!n.gap && Math.hypot(n.x + 0.5 - h.pos.x, n.z + 0.5 - h.pos.z) < 2.6;
    } else if (p && !p.reached) steer = h.pos; // nowhere to go: wait (don't walk off)
    const d = walk(h, steer, speed, dt, jumpUp, leap);
    // 🪤 stuck? jump + look for a new path; a follower stuck for a while pops next to you
    h.stuckClock = (h.stuckClock || 0) + dt;
    if (h.stuckClock > 1) {
      const moved = h.lastP ? h.lastP.distanceTo(h.pos) : 1;
      h.lastP = (h.lastP || new THREE.Vector3()).copy(h.pos);
      h.stuckClock = 0;
      if (moved < 0.3 && speed > 0 && steer !== h.pos) { h.stuckN = (h.stuckN || 0) + 1; h.pathT = 0; if (h.onGround) h.vel.y = 7.6; } else h.stuckN = 0;
      if (h.stuckN >= 5 && h.order === 'follow') { api.comeHere(h, deps.player.pos); h.stuckN = 0; }
    }
    return d;
  }
  // 📍 free blocks to stand on near a spot (not inside walls, not in lava / water), nearest first
  function spotsNear(P, n) {
    const out = [], px = Math.floor(P.x), pz = Math.floor(P.z), py = Math.floor(P.y + 0.05);
    const taken = new Set(list.filter((h) => h.down <= 0).map((h) => `${Math.floor(h.pos.x)},${Math.floor(h.pos.z)}`));
    for (let r = 1; r <= 4 && out.length < n; r++) for (let dx = -r; dx <= r && out.length < n; dx++) for (let dz = -r; dz <= r && out.length < n; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const x = px + dx, z = pz + dz;
      if (taken.has(`${x},${z}`)) continue;
      for (const dy of [0, 1, -1, 2, -2]) if (standable(x, py + dy, z)) { out.push(new THREE.Vector3(x + 0.5, py + dy, z + 0.5)); taken.add(`${x},${z}`); break; }
    }
    return out;
  }
  function teleportTo(h, v) {
    deps.fx.burst?.(h.pos.clone().setY(h.pos.y + 1), ['#9effc0', '#ffffff'], 10, 1.5, 0.08, 0.5, 2);
    h.pos.copy(v); h.vel.set(0, 0, 0); h.path = null; h.stuckN = 0;
    if (h.down > 0) return;
    h.model.group.position.copy(h.pos);
    deps.fx.burst?.(h.pos.clone().setY(h.pos.y + 1), ['#9effc0', '#ffffff'], 14, 1.5, 0.08, 0.5, 2);
  }

  /* 🔩 v47 the Reinforcer's job (reinforcer.js) */
  const rjob = createReinforceJob({ scene, world, deps: { fx: deps.fx, floaters: deps.floaters, dressUp: (h) => api.dressUp(h), toast: (t, c) => deps.ui?.toast?.(t, c) } });
  const api = {
    list,
    spawn, remove,
    reinforce: rjob,
    hire(role, villager) {
      const h = spawn(role, villager.pos);
      deps.animals.remove(villager);
      audio.play('levelUp');
      return h;
    },
    clear() { for (const h of [...list]) remove(h); },
    serialize() { return list.map((h) => ({ role: h.role, id: h.id, team: h.team, name: h.name, hold: h.order === 'hold' ? h.hold : null, patrol: h.order === 'patrol' ? h.patrol : null, p: [h.pos.x, h.pos.y, h.pos.z], order: h.order, home: [h.home.x, h.home.y, h.home.z], level: h.level, kills: h.kills, xp: h.xp || 0, hp: h.hp, down: h.down, inv: h.inv, equip: h.equip, ...(h.role === 'reinforcer' ? { rq: (h.rq || []).slice(0, 2000), rdone: h.rDone || 0, rauto: h.rAuto !== false } : {}) })); },
    // 👕 show what a villager wears and holds (armour, main hand, off hand). A Bow guard with a gun becomes a Gunner.
    dressUp(h) {
      const m = h.model;
      for (const o of m.gear || []) o.removeFromParent();
      m.gear = [];
      const main = h.equip.main, off = h.equip.off;
      // default role tool shows only when the main hand is empty
      m.hand.children.forEach((c) => { c.visible = !main; });
      if (m.bow) m.bow.visible = !main;
      const add = (parent, o) => { parent.add(o); m.gear.push(o); };
      if (main) {
        const it = ITEMS[main.id];
        let o;
        if (it.gun) { o = buildGunModel(it.gun).group; o.scale.setScalar(1.5); o.rotation.set(-Math.PI / 2, Math.PI, 0); o.position.set(0, -0.05, -0.05); }
        else { o = buildHeldItem(main.id); if (!o) o = new THREE.Group(); if (it.block && !it.tool) { o.scale.setScalar(0.9); o.position.set(0, -0.05, 0.1); } else { o.rotation.set(0, -Math.PI / 2, -0.4); o.position.y = 0.15; } }
        add(m.hand, o);
      }
      if (off) {
        const it = ITEMS[off.id];
        if (it.shield) { const sh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.5), new THREE.MeshStandardMaterial({ color: it.color, metalness: off.id === 'ironShield' ? 0.6 : 0.1, roughness: 0.5 })); sh.position.set(-0.12, -0.45, 0.15); sh.userData.shield = true; add(m.armL, sh); if (m.raisedFace) m.raisedFace.material.color.set(it.color); }
        else { const o = buildHeldItem(off.id); if (o) { o.position.set(0, -0.62, 0.1); add(m.armL, o); } }
      }
      // 🛡️ v45 armour models (armourModels.js), fitted to the villager body; a helmet hides the hat
      /* 🏅 v44: milestone armour shows on any slot where it beats what the player gave it */
      const pa = perkArmour(h);
      const tierOf = (s) => { const t = s && ITEMS[s.id]?.armour; return (pa && (!t || (ARMOUR[pa] || 0) > (ARMOUR[t] || 0)) ? pa : t) || null; };
      m.armourRig ||= createArmourRig(villagerRig(m), 'villager');
      m.armourRig.set({ head: tierOf(h.equip.head), chest: tierOf(h.equip.chest), legs: tierOf(h.equip.legs), feet: tierOf(h.equip.feet) });
    },
    showGun(h) { api.dressUp(h); },
    // what can go in each slot: guards = weapons + shields, Miner = pickaxes, Lumberjack = axes, Farmer = hoes, Builder = blocks
    accepts(h, slot, id) {
      const it = ITEMS[id];
      if (!it) return false;
      if (['head', 'chest', 'legs', 'feet'].includes(slot)) return it.slot === slot;
      if (slot === 'off') return !!it.shield && HIRE[h.role].guard || id === 'torch';
      const need = { miner: 'pick', lumberjack: 'axe', farmer: 'hoe' }[h.role];
      if (HIRE[h.role].guard) return !!it.gun || it.tool === 'sword';
      if (h.role === 'reinforcer') return !!it.reinforcer; /* 🔩 v47: a Reinforcer item = faster */
      if (h.role === 'builder') return !!it.block && !it.tool;
      return it.tool === need;
    },
    // a better tool makes a worker faster
    speed(h) { if (h.role === 'reinforcer') return HIRE.reinforcer.every / rjob.status(h).every; const s = h.equip.main; const it = s && ITEMS[s.id]; return it?.tool && it.tool !== "sword" ? TOOL_SPEED[it.tier] / 4 + 0.5 : 1; },
    defence(h) {
      let r = 0;
      const pa = ARMOUR[perkArmour(h)] || 0; /* 🏅 v44 milestone armour (the better of it and the real piece, slot by slot) */
      for (const sl of ['head', 'chest', 'legs', 'feet']) { const s = h.equip[sl]; r += Math.max(pa, s ? ARMOUR[ITEMS[s.id]?.armour] || 0 : 0) * ARMOUR_SHARE[sl]; }
      if (h.equip.off && ITEMS[h.equip.off.id]?.shield) r += ITEMS[h.equip.off.id].shield + (h.role === 'shield' ? 0.25 : 0);
      if (HIRE[h.role].guard) { r += (h.S || skillFx(h)).def || 0; if (hasPerk(h, 'thickArmour')) r += PN.thickArmour; }
      return Math.min(0.85, r);
    },
    // 🧱 Builder orders: build a small hut from its inventory, or extend the island edge
    order(h, type) {
      if (type === 'stop') { h.task = null; return 'Stopped.'; }
      if (type === 'expand') { h.task = { type, placed: 0, max: 40 }; h.order = 'work'; return 'Expanding the platform with my blocks!'; }
      if (type === 'house') {
        const site = houseSite(h.pos);
        if (!site) return 'No flat 5x5 space next to me!';
        h.task = { type, plan: housePlan(site), i: 0 };
        h.order = 'work';
        return `Building a house: ${h.task.plan.length} blocks.`;
      }
    },
    taskText(h) {
      if (h.role === 'reinforcer') { const r = rjob.status(h); return `🔩 ${r.left ? r.left + ' block' + (r.left > 1 ? 's' : '') + ' to reinforce' : 'nothing to reinforce'} · ${r.done} done · 🤖 Auto ${r.auto ? 'ON' : 'OFF'}`; }
      const t = h.task;
      if (!t) return '';
      if (t.type === 'house') return `🏠 Building a house: ${t.i}/${t.plan.length}${t.stuck ? ' — out of blocks! Put more blocks in my inventory.' : ''}`;
      return `🧱 Expanding: ${t.placed}/${t.max}${t.stuck ? ' — out of blocks!' : ''}`;
    },
    load(arr) { for (const s of arr || []) spawn(s.role, new THREE.Vector3(...s.p), s); },
    /* 🏅🌳 v44 perks + skill trees (total guard level, shared token pool, one tree per role) */
    maxHp, tokens, skillFx, roleFx, hasPerk, perkList, perkArmour, totalLevel, prog, barriers, raiseBarrier: (h) => raiseBarrier(h),
    barrierAt: (p) => inBarrier(p),
    /* 🛡️🎓 v49D: block XP (a barrier stopped a hit / shot at p → its Shield guard), XP progress, train newbies */
    barrierXp: (p) => blockXp(barrierOwner(p)), blockXp: (h) => blockXp(h), xpInfo: (h) => xpInfo(h), vetMayFight: (h, m) => vetMayFight(h, m), vetReason: (h, m) => vetReason(h, m), trainNewbies: true,
    GUARD_ROLES,
    skillTree: (role) => GUARD_SKILLS[role] || null,
    /* buy the next node of a role's branch → '' or why not */
    buySkill(role, brId) {
      const tree = GUARD_SKILLS[role]; const br = tree && tree.find((b) => b.id === brId);
      if (!br) return 'No skill tree';
      const sk = prog.skills[role] ||= {};
      const n = sk[brId] || 0;
      if (n >= br.nodes.length) return 'Branch maxed';
      const cost = GUARD_SKILL_COST[n];
      if (tokens().free < cost) return `Needs ${cost} token${cost > 1 ? 's' : ''}`;
      const olds = list.filter((h) => h.role === role).map((h) => [h, maxHp(h)]);
      sk[brId] = n + 1;
      for (const [h, old] of olds) h.hp = Math.min(maxHp(h), h.hp + Math.max(0, maxHp(h) - old));
      return '';
    },
    resetSkills() { prog.skills = { melee: {}, shield: {}, bow: {} }; for (const h of list) h.hp = Math.min(h.hp, maxHp(h)); },
    /* saved as run.guardProg. Old saves (none yet): tokens for the levels guards already have, milestones shown once. */
    serializeProg: () => ({ best: prog.best, earned: prog.earned, seen: prog.seen, skills: JSON.parse(JSON.stringify(prog.skills)) }),
    loadProg(o) {
      const fresh = !o || typeof o !== 'object';
      let gained = 0; for (const h of list) if (HIRE[h.role].guard) gained += (h.level || 1) - 1;
      prog.best = Math.max(totalLevel(), fresh ? 0 : Number(o.best) || 0);
      prog.earned = fresh ? gained : Math.max(Number(o.earned) || 0, 0);
      prog.seen = fresh ? 0 : Number(o.seen) || 0;
      prog.skills = { melee: {}, shield: {}, bow: {} };
      if (!fresh && o.skills) for (const r of GUARD_ROLES) if (o.skills[r] && typeof o.skills[r] === 'object') prog.skills[r] = { ...o.skills[r] };
      if (tokens().free < 0) prog.skills = { melee: {}, shield: {}, bow: {} }; /* more spent than earned (edited save) → free reset */
      for (const h of list) { h.hp = Math.min(Number.isFinite(h.hp) ? h.hp : maxHp(h), maxHp(h)); api.dressUp(h); }
    },
    label, job, randomName, cleanName,
    rename(h, n) { const c = cleanName(n); if (c) h.name = c; return h.name; },
    // 👣 / ✋ v27 orders from the Villager Tool
    follow(h) { h.order = 'follow'; h.hold = null; h.task = null; },
    /* 🚶 v40 (kid: "you can command them to patrol the area"): walk around inside PATROL_R blocks of a spot (guards fight what they meet) */
    patrolAt(h, x, y, z) { h.order = 'patrol'; h.patrol = [x, y, z]; h.hold = null; h.task = null; h.home.set(x + 0.5, y, z + 0.5); h.patrolT = 0; h.patrolWait = 0; },
    patrolJob(h, x, y, z) { let n = 0; for (const o of api.sameJob(h)) if (o === h || !(o.order === 'hold' && o.hold)) { api.patrolAt(o, x, y, z); o.patrolWait = n * 0.7; n++; } return n; },
    PATROL_R,
    holdAt(h, x, y, z) { h.order = 'hold'; h.hold = [x, y, z]; h.home.set(x + 0.5, y, z + 0.5); h.task = null; },
    // 👥 v35 (kid: "not some stay some go"): an order to one villager goes to every villager with the same job (same team, or all
    // team-less ones) — except ones you gave their own ✋ Hold block. Returns how many.
    sameJob(h) { const t = h.team || null; const gun = !!h.gun; return list.filter((x) => x.role === h.role && !!x.gun === gun && (x.team || null) === t); },
    followJob(h) { let n = 0; for (const x of api.sameJob(h)) if (x === h || !(x.order === 'hold' && x.hold)) { api.follow(x); n++; } return n; },
    workJob(h) { let n = 0; for (const x of api.sameJob(h)) if (x === h || !(x.order === 'hold' && x.hold)) { if (x === h) api.workHere(x); else { x.order = 'work'; x.hold = null; x.home.copy(h.pos); } n++; } return n; },
    workHere(h) { h.order = 'work'; h.hold = null; h.home.copy(h.pos); },
    // 📍 v27: come here / call everyone (also used when you respawn: followers come with you)
    comeHere(h, P) {
      const v = spotsNear(P, 1)[0];
      if (!v) return false;
      teleportTo(h, v);
      if (h.order === 'hold' || (h.order === 'work' && !HIRE[h.role].guard)) { h.home.copy(v); if (h.order === 'hold') h.hold = [Math.floor(v.x), v.y, Math.floor(v.z)]; }
      return true;
    },
    callAll(P, only) {
      const who = list.filter((h) => h.down <= 0 && (!only || only(h)));
      const spots = spotsNear(P, who.length);
      who.forEach((h, i) => { const v = spots[i] || spots[0]; if (!v) return; teleportTo(h, v); if (h.order !== 'follow') { h.home.copy(v); if (h.order === 'hold') h.hold = [Math.floor(v.x), v.y, Math.floor(v.z)]; } });
      return spots.length ? who.length : 0;
    },
    findPath, standable,
    // 💥 a monster hits a hired guard (proximity or a taunted monster's attack). A raised shield blocks most of a hit from the front.
    knockOut: (h, secs, by) => knockOut(h, secs, by), /* 😱 v39: gigantic monsters slam helpers down for a LONG rest */
    aware: (h, m) => aware(h, m), senses: (h, m) => senses(h, m), /* 👀 v48 (ambush.js) */
    hurtHelper(h, dmg, m) {
      if (h.down > 0) return;
      if (m && inBarrier(h.pos)) { api.barrierBlocked = (api.barrierBlocked || 0) + 1; blockXp(barrierOwner(h.pos)); return; } /* 🔵 v44 inside a Shield guard's dome */
      if (!Number.isFinite(dmg)) return;
      if (m && m.alive) (h.seen ||= new Map()).set(m, api.clock); /* 👀 v48 it hit me: now I know */
      let k = 0.6 * (1 - api.defence(h));
      if (h.role === 'shield' && h.shieldUp && m) {
        const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), dx = m.pos.x - h.pos.x, dz = m.pos.z - h.pos.z, l = Math.hypot(dx, dz) || 1;
        if ((fx * dx + fz * dz) / l > 0.2) { k *= SHIELD.block; api.blocked = (api.blocked || 0) + 1; blockXp(h); /* 🛡️ v49D */ deps.fx.sparks?.(h.pos.clone().setY(h.pos.y + 1.1).addScaledVector(new THREE.Vector3(fx, 0, fz), 0.5)); audio.play('hit', { pos: h.pos }); }
      }
      h.hp -= dmg * k;
      api.guardDamage = (api.guardDamage || 0) + dmg * k;
      if (h.hp <= 0) knockOut(h);
    },
    // 🏳️ v32 teams
    teams, teamOf, leaderOf,
    newTeam() { const n = teams.length; const t = { id: 't' + Math.random().toString(36).slice(2, 8), name: `Team ${n + 1}`, color: TEAM_COLOURS[n % TEAM_COLOURS.length], leader: null }; teams.push(t); return t; },
    deleteTeam(t) { for (const h of list) if (h.team === t.id) h.team = null; teams.splice(teams.indexOf(t), 1); },
    renameTeam(t, n) { const c = cleanName(n); if (c) t.name = c; return t.name; },
    cycleColour(t) { t.color = TEAM_COLOURS[(TEAM_COLOURS.indexOf(t.color) + 1) % TEAM_COLOURS.length]; },
    members: (t) => list.filter((h) => h.team === t.id),
    setTeam(h, t) { const old = teamOf(h); if (old && old.leader === h.id) old.leader = null; h.team = t ? t.id : null; if (t && !t.leader) t.leader = h.id; },
    // cycle: no team → team 1 → team 2 … → no team
    cycleTeam(h) { const cur = teamOf(h); const i = cur ? teams.indexOf(cur) : -1; api.setTeam(h, teams[i + 1] || null); return teamOf(h); },
    cycleLeader(t) { const ms = api.members(t); if (!ms.length) { t.leader = null; return null; } const i = ms.findIndex((h) => h.id === t.leader); t.leader = ms[(i + 1) % ms.length].id; return ms[(i + 1) % ms.length]; },
    // team orders: 'follow' (leader follows you, the rest follow the leader), 'hold' (leader holds the block you stand on), 'come', 'attack' (monster)
    teamOrder(t, type, P, focus) {
      const ms = api.members(t).filter((h) => h.down <= 0);
      const lead = ms.find((h) => h.id === t.leader);
      if (type === 'come') return api.callAll(P, (h) => h.team === t.id);
      if (type === 'attack') { let n = 0; for (const h of ms) if (HIRE[h.role].guard) { h.focus = focus; h.foe = focus; n++; } return n; }
      if (type === 'follow') { for (const h of ms) api.follow(h); return ms.length; }
      if (type === 'hold') {
        const x = Math.floor(P.x), y = Math.floor(P.y + 0.05), z = Math.floor(P.z);
        if (lead) { api.holdAt(lead, x, y, z); for (const h of ms) if (h !== lead) api.follow(h); }
        else { const sp = spotsNear(P, ms.length); ms.forEach((h, i) => { const v = sp[i] || P; api.holdAt(h, Math.floor(v.x), Math.floor(v.y + 0.05), Math.floor(v.z)); }); }
        return ms.length;
      }
    },
    formation: true, // 🪖 v34 (saved as run.helperFormation)
    serializeTeams: () => teams.map((t) => ({ ...t })),
    loadTeams(arr) { teams.length = 0; for (const t of arr || []) teams.push({ ...t }); },
    // which hired villager is the ray pointing at? (body = a 0.5 m wide, 1.9 m tall column)
    rayHit(o, d, max = 8) {
      let best = null, bd = max;
      for (const h of list) {
        if (h.down > 0) continue;
        const c = tmp.copy(h.pos).setY(h.pos.y + 0.95);
        const t = c.clone().sub(o).dot(d);
        if (t < 0 || t > bd) continue;
        const p = o.clone().addScaledVector(d, t);
        if (Math.hypot(p.x - c.x, p.z - c.z) < 0.55 && Math.abs(p.y - c.y) < 1.05) { bd = t; best = { h, dist: t }; }
      }
      return best;
    },
    update(dt) {
      const P = deps.player.pos;
      api.clock = (api.clock || 0) + dt;
      planTraining(dt, P); /* 🎓 v49D */
      planGuards(dt, P);
      updateBarriers(dt); /* 🔵 v44 */
      updateProg(); /* 🏅 v44 total guard level */
      rjob.update(dt, list, P); /* 🔩 v47 */
      const run = deps.game.run;
      for (const h of list) {
        const H = HIRE[h.role];
        h.t += dt;
        const S = h.S = skillFx(h); /* 🌳 v44 */
        if (H.guard) { h.barrierCd = Math.max(0, (h.barrierCd || 0) - dt); h.spinCd = Math.max(0, (h.spinCd || 0) - dt); h.dashCd = Math.max(0, (h.dashCd || 0) - dt); h.spinT = Math.max(0, (h.spinT || 0) - dt); }
        if (!Number.isFinite(h.hp)) h.hp = maxHp(h); /* never NaN health */
        // knocked out: comes back at the One Block after 60 s
        if (h.down > 0) {
          h.down -= dt;
          h.model.group.visible = false;
          if (h.down <= 0) { h.down = 0; h.model.group.visible = true; h.hp = maxHp(h); h.pos.copy(deps.respawnAt(h.pos, h)); h.vel.set(0, 0, 0); deps.floaters.add(h.pos.clone().setY(h.pos.y + 2), `${label(h)} is back!`, '#9effc0'); }
          continue;
        }
        // 😱 v39: held up high in a gigantic monster's hand (monsters.js moves it) — dangle and kick
        if (h.grabbedBy) {
          if (!h.grabbedBy.alive) { h.grabbedBy = null; h.held = 0; h.vel.set(0, 0, 0); h.model.group.rotation.set(0, h.yaw, 0); }
          else { h.model.group.position.copy(h.pos); h.model.group.rotation.set(Math.sin(h.t * 22) * 0.25, h.yaw + Math.sin(h.t * 3) * 0.6, Math.cos(h.t * 19) * 0.2); h.model.update?.(dt, { speed: 4, time: h.t }); continue; }
        }
        h.scanT = (h.scanT ?? Math.random() * 0.2) - dt; /* 👀 v48 what it notices (5 times a second) */
        if (h.scanT <= 0) { h.scanT = 0.2; scanSenses(h); }
        // 🌍 Wild World: the ground under it isn't loaded yet (far away / just rejoined) → wait, don't fall through it
        if (world.cols && !world.hasColumn(Math.floor(h.pos.x) >> 4, Math.floor(h.pos.z) >> 4)) {
          /* 🏹 v38 (kid: "the bow villager stays there they wont move or teleport"): a follower left behind in ground that unloaded used to wait there forever → pop next to you (or its team leader) */
          const fl = leaderOf(h), fa = fl && fl !== h ? fl.pos : P;
          if (h.order === 'follow' && world.hasColumn(Math.floor(fa.x) >> 4, Math.floor(fa.z) >> 4) && (fl && fl !== h ? fl.onGround : deps.player.onGround) && api.comeHere(h, fa)) { /* moved: carry on below */ }
          else { h.model.group.position.copy(h.pos); h.tag.visible = false; continue; }
        }
        // 👣 followers keep up: faster when behind, pop next to you when more than 24 blocks back
        // 🏳️ v32: a team member follows its team's leader (the leader follows you or holds its spot)
        const lead = leaderOf(h), anchor = lead ? lead.pos : P;
        const ov = api.override ? api.override(h, dt) : null; /* 🗻 v41: a gigantic boss power has it (🧤 toon = attacks you, 💀 grave = confused) → { target, near, speed } */
        if (!ov && h.order === 'follow' && h.pos.distanceTo(anchor) > 24 && (lead ? lead.onGround : deps.player.onGround)) api.comeHere(h, anchor);
        let target = h.order === 'follow' ? anchor : h.home, speed = h.order === 'follow' && h.pos.distanceTo(anchor) > 6 ? 5.4 : 3.2, near = h.order === 'follow' ? (lead ? 2 : 2.5) : h.hold && h.order === 'hold' ? 0.08 : 0.6;
        if (h.order === 'patrol' && h.patrol) { const pp = patrolStep(h, dt); speed = 2.6; near = 0.7; if (pp) target = h.pos; }
        h.workT -= dt;
        // ---------- guards ----------
        if (ov) { target = ov.target; near = ov.near; speed = ov.speed; }
        else if (H.guard && !h.gun && h.role === 'melee') {
          // 🗡️ v32 Blade guard: its OWN monster (guards split up), chase inside a leash, wind up, hit, side-step while it recovers
          const post = h.order === 'follow' ? anchor : h.home;
          let foe = h.focus?.alive && h.focus.pos.distanceTo(h.pos) < 30 ? h.focus : h.foe;
          if (foe && (!foe.alive || h.pos.distanceTo(post) > BLADE.giveUp || !aware(h, foe) || (foe !== h.focus && !vetMayFight(h, foe)))) { foe = null; h.foe = null; } /* 🎓 v49D */
          h.cd -= dt;
          if (foe) {
            const fd = Math.hypot(foe.pos.x - h.pos.x, foe.pos.z - h.pos.z);
            target = foe.pos; near = 1.3; speed = 4.6;
            /* 🌀 v44 Spin Attack (total 25): hits every monster around */
            if (hasPerk(h, 'spin') && h.spinCd <= 0 && fd < PN.spinR) {
              const base = Math.max(H.dmg, h.equip.main && ITEMS[h.equip.main.id]?.tool === 'sword' ? MELEE[ITEMS[h.equip.main.id].tier] * MELEE.swordBonus : 0) * dmgMul(h) * PN.spinDmg;
              for (const m of [...deps.monsters.list]) if (m.alive && m.pos.distanceTo(h.pos) < PN.spinR && (m === foe || vetMayFight(h, m))) strike(h, m, base, hasPerk(h, 'flameBlade'));
              h.spinCd = PN.spinCd * Math.max(0.3, 1 - (S.spinCd || 0)); h.spinT = 0.45; h.swing = 0.3;
              api.spins = (api.spins || 0) + 1;
              deps.fx.burst(h.pos.clone().setY(h.pos.y + 0.9), ['#dfe5ea', '#ffffff', '#9fd8ff'], 18, 4, 0.06, 0.35, 0, { spread: 0.6 });
              audio.play('swing', { pos: h.pos });
            }
            /* 💨 v44 Dash Strike (total 80): rush at a monster 3–7 m away, then a strong hit */
            if (hasPerk(h, 'dash') && h.dashCd <= 0 && !(h.dashT > 0) && fd > PN.dashMin && fd < PN.dashMax && world.clearLine(h.pos.clone().setY(h.pos.y + 1), foe.pos.clone().setY(foe.pos.y + 1))) { h.dashT = 0.5; h.dashFoe = foe; h.dashCd = PN.dashCd; api.dashes = (api.dashes || 0) + 1; }
            if (h.dashT > 0) {
              h.dashT -= dt; speed = 16; near = 1.1;
              deps.fx.burst(h.pos.clone().setY(h.pos.y + 0.8), ['#ffffff', '#cfe8ff'], 1, 0.4, 0.07, 0.3, 0);
              if (h.dashFoe === foe && fd < 2) { h.dashT = 0; strike(h, foe, Math.max(H.dmg, h.equip.main && ITEMS[h.equip.main.id]?.tool === 'sword' ? MELEE[ITEMS[h.equip.main.id].tier] * MELEE.swordBonus : 0) * dmgMul(h) * PN.dashDmg, hasPerk(h, 'flameBlade')); h.swing = 0.3; audio.play('hit', { pos: foe.pos }); if (!foe.alive) { h.foe = null; h.focus = null; } }
            }
            if (fd < 2.4) {
              if (h.windT > 0) {
                h.windT -= dt;
                if (h.windT <= 0) {
                  h.windT = 0; h.cd = Math.max(0.15, H.every / (1 + (S.rate || 0)) - BLADE.wind); h.swing = 0.3; // wind-up + recovery = the same speed as before (v44: ⚔️ Swift = faster)
                  if (fd < H.range + 0.5) {
                    const blade = h.equip.main && ITEMS[h.equip.main.id]?.tool === 'sword' ? MELEE[ITEMS[h.equip.main.id].tier] * MELEE.swordBonus : 0;
                    const dmg = Math.max(H.dmg, blade) * dmgMul(h);
                    strike(h, foe, dmg, hasPerk(h, 'flameBlade'));
                    const ls = (hasPerk(h, 'lifesteal') ? PN.lifesteal : 0) + (S.lifesteal || 0); /* 💚 v44 Lifesteal */
                    if (ls > 0) { h.hp = Math.min(maxHp(h), h.hp + dmg * ls); api.lifeStolen = (api.lifeStolen || 0) + dmg * ls; }
                    audio.play('hit', { pos: foe.pos });
                    api.bladeHits = (api.bladeHits || 0) + 1;
                    if (!foe.alive) { h.foe = null; h.focus = null; }
                  }
                }
                target = h.pos; near = 9;
              } else if (h.cd <= 0 && fd < H.range + 0.3) { h.windT = BLADE.wind; h.yaw = Math.atan2(foe.pos.x - h.pos.x, foe.pos.z - h.pos.z); }
              else if (h.cd > 0.25) { // side-step around it while the sword comes back
                h.strafe ||= Math.random() < 0.5 ? 1 : -1;
                const ax = (h.pos.x - foe.pos.x) / (fd || 1), az = (h.pos.z - foe.pos.z) / (fd || 1);
                target = tmp2.set(foe.pos.x + (ax * 0.8 - az * h.strafe * 0.6) * 1.7, h.pos.y, foe.pos.z + (az * 0.8 + ax * h.strafe * 0.6) * 1.7); near = 0.25; speed = 2.6;
                if (Math.random() < dt * 0.4) h.strafe = -h.strafe;
              }
            } else h.windT = 0;
            if (fd < 1.8 && !(foe.prey && foe.prey !== h)) { h.hurtT = (h.hurtT || 0) - dt; if (h.hurtT <= 0) { h.hurtT = 1.3; api.hurtHelper(h, foe.dmg, foe); } }
          } else { h.windT = 0; if (h.fslot) { target = h.fslot; near = 0.4; speed = h.pos.distanceTo(h.fslot) > 3 ? 5.2 : 3.4; } } // 🪖 back to its place in the line
        } else if (H.guard && !h.gun && h.role === 'shield') {
          // 🛡️ v32 Shield guard: a bodyguard — stands in a ring around you (between you and the monsters), shield up, bashes them back, taunts them away from you
          const post = h.protect ? h.protect.pos : h.order === 'follow' ? anchor : h.home; // 🪖 v34: a protector guards its Blade guard
          let threat = null, td = SHIELD.watch;
          for (const m of deps.monsters.list) { if (!m.alive || !aware(h, m)) continue; const dd = m.pos.distanceTo(post); if (dd < td) { td = dd; threat = m; } } /* 👀 v48 only monsters it noticed */
          const slot = h.order === 'follow' ? h.slot : null;
          if (slot) { target = slot; near = 0.35; speed = h.pos.distanceTo(slot) > 3 ? 5.2 : 3.8; }
          const near1 = threat && threat.pos.distanceTo(h.pos) < SHIELD.up ? threat : null;
          h.shieldUp = !!near1;
          h.bashCd = Math.max(0, (h.bashCd || 0) - dt); h.bashT = Math.max(0, (h.bashT || 0) - dt);
          if (near1) {
            const bd = Math.hypot(near1.pos.x - h.pos.x, near1.pos.z - h.pos.z);
            const mayHit = vetMayFight(h, near1); /* 🎓 v49D a veteran only blocks (no bash) while a newbie has the fight */
            if (h.order !== 'follow' && bd > SHIELD.bash && mayHit) { target = near1.pos; near = 1.4; speed = 3.4; }
            if (bd < SHIELD.bash && h.bashCd <= 0 && mayHit) {
              h.bashCd = SHIELD.bashCd * Math.max(0.3, 1 - (S.bashCd || 0)); h.bashT = 0.25;
              const dx = (near1.pos.x - h.pos.x) / (bd || 1), dz = (near1.pos.z - h.pos.z) / (bd || 1), push = SHIELD.bashPush * (1 + (S.bashPush || 0));
              near1.vel.x += dx * push; near1.vel.z += dz * push; near1.vel.y = Math.max(near1.vel.y, 4);
              if (hasPerk(h, 'stunBash') && near1.alive) { near1.stunT = Math.max(near1.stunT || 0, PN.stunT); near1.stunMul = 0.1; api.stuns = (api.stuns || 0) + 1; deps.fx.burst(near1.pos.clone().setY(near1.pos.y + 1.8), ['#ffe08a', '#ffffff'], 6, 1, 0.06, 0.6, -1); } /* 💫 v44 */
              strike(h, near1, H.dmg * dmgMul(h) * (1 + (S.bashDmg || 0)), false);
              audio.play('shove', { pos: near1.pos });
              api.bashes = (api.bashes || 0) + 1;
            }
          }
          /* 🔵 v44 Barrier (total 25): monsters close + someone to protect inside (you / a villager), or it's badly hurt */
          if (hasPerk(h, 'barrier') && h.barrierCd <= 0 && threat && threat.pos.distanceTo(h.pos) < PN.barrierTrigger + barrierRadius(h) * 0.5) {
            const r = barrierRadius(h);
            const someone = Math.hypot(P.x - h.pos.x, P.z - h.pos.z) < r || list.some((o) => o !== h && o.down <= 0 && o.pos.distanceTo(h.pos) < r) || h.hp < maxHp(h) * 0.5;
            if (someone) raiseBarrier(h);
          }
          // 😤 taunt: monsters close by that are after YOU come after the shield instead
          h.tauntT = (h.tauntT || 0) - dt;
          if (h.tauntT <= 0 && threat) {
            h.tauntT = SHIELD.tauntEvery;
            let n = deps.monsters.list.filter((m) => m.tauntBy === h && m.alive).length;
            const cands = deps.monsters.list.filter((m) => m.alive && !m.prey && m.pos.distanceTo(h.pos) < SHIELD.tauntRange && deps.monsters.canTaunt?.(m) && aware(h, m) && vetMayFight(h, m)).sort((a, b) => Math.min(a.pos.distanceTo(post), a.pos.distanceTo(P) - 1) - Math.min(b.pos.distanceTo(post), b.pos.distanceTo(P) - 1)); // its own guard first, but a monster right at YOU too
            for (const m of cands) { if (n >= SHIELD.tauntMax + (S.taunt || 0)) break; m.amb = null; m.prey = h; m.tauntBy = h; m.tauntUntil = api.clock + SHIELD.tauntFor; n++; api.taunts = (api.taunts || 0) + 1; }
            if (n && Math.random() < 0.3) deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.4), '😤 Over here!', '#ffe08a');
          }
        } else if (H.guard) {
          // 🧠 v27: the nearest threat, but a monster right next to YOU comes first; never runs off too far from its post
          const rMul = 1 + (S.range || 0), sight = H.sight * rMul; /* 🌳 v44 Eagle Eye / Far Sight */
          let foe = null, fd = sight, best = 1e9;
          const post = h.order === 'follow' ? P : h.home;
          for (const m of deps.monsters.list) {
            if (!m.alive || !aware(h, m) || !vetMayFight(h, m)) continue; /* 👀 v48 only monsters it noticed · 🎓 v49D */
            const d = m.pos.distanceTo(h.pos);
            if (d > sight || m.pos.distanceTo(post) > sight + 8) continue;
            let score = d - (m.pos.distanceTo(P) < 6 ? 8 : 0);
            if (h.fslot && playerInLine(tmp.copy(h.pos).setY(h.pos.y + 1.4), m.pos.clone().setY(m.pos.y + 1))) score += 10; // 🪖 v34: back row picks monsters it can shoot past you
            if (score < best) { best = score; fd = d; foe = m; }
          }
          if (h.groupFoe?.alive && h.order === 'follow' && vetMayFight(h, h.groupFoe)) { const gd = h.groupFoe.pos.distanceTo(h.pos); const rg = (h.gun ? Math.min(gunStats(ITEMS[h.gun.id].gun, h.gun.att).range, 32) : H.range) * rMul; if (gd < rg || !foe) { foe = h.groupFoe; fd = gd; } } // 🏹 v35: shoot together (v38: also walk up to it when it's out of range)
          h.foe = foe;
          h.peekT = Math.max(0, (h.peekT || 0) - dt);
          if (foe) {
            const G = h.gun ? gunStats(ITEMS[h.gun.id].gun, h.gun.att) : null;
            const range = (G ? Math.min(G.range, 32) : H.range) * rMul;
            target = foe.pos; near = range * 0.7; speed = 4.2;
            // shooters keep a safe distance: step back when a monster gets close (only where it's safe to stand)
            if ((G || h.role === 'bow') && fd < 4) { const away = h.pos.clone().sub(foe.pos).setY(0).normalize().multiplyScalar(3).add(h.pos); target = away; near = 0.3; speed = 4; }
            if (h.fslot && fd < range * 0.95) { target = h.fslot; near = 0.4; speed = 4.6; } // 🪖 v34: shoot from the back row
            /* 🏹 v38 (kid: "a whole army of fighting villager vs a lvl 3 zombie"): out of range → leave the row and walk up until it can shoot (used to wait in the row forever) */
            h.cd -= dt;
            h.reload = Math.max(0, h.reload - dt);
            if (G && fd < range && h.cd <= 0 && h.reload <= 0) {
              // 🔫 shooting with a real gun: monsters ONLY, never through you
              h.yaw = Math.atan2(foe.pos.x - h.pos.x, foe.pos.z - h.pos.z);
              const from = h.pos.clone().setY(h.pos.y + 1.4), to = foe.pos.clone().setY(foe.pos.y + Math.min(1.4, (foe.model.height || 2) * foe.scale * 0.5));
              const clear = world.clearLine(from, to) && !playerInLine(from, to);
              if (!clear) { h.cd = 0.25; api.gunBlocked = (api.gunBlocked || 0) + 1; if (h.fslot && playerInLine(from, to) && !(h.peekT > 0)) { h.peek = (Math.random() < 0.5 ? -1 : 1) * FORM.peek; h.peekT = 2; } }
              else if (h.gun.loaded > 0) {
                h.gun.loaded--; api.gunShots = (api.gunShots || 0) + 1;
                h.cd = Math.max(0.12, 60 / G.rpm) * (G.modes.includes('auto') ? 1 : 1.6) / (1 + (S.rate || 0));
                h.swing = 0.12;
                deps.fx.tracer(from, to);
                deps.fx.sparks(to);
                audio.play(G.suppressed ? 'shootSup' : 'shoot', { gun: ITEMS[h.gun.id].gun });
                /* 🏅 v44 gunner perks: 🔥 Incendiary (total 25), 🎯 Steady Aim (50), 🎯 Piercing (80), 💥 Explosive Tips (120) */
                const gd = G.dmg * dmgMul(h, true), fire = hasPerk(h, 'incendiary'), hitP = hasPerk(h, 'steadyAim') ? 1 : 0.8;
                let hits = 0;
                for (let i = 0; i < G.pellets; i++) if (Math.random() < hitP) { strike(h, foe, gd, fire); hits++; }
                if (hits && hasPerk(h, 'pierce')) { const b2 = behind(h, foe); if (b2) { strike(h, b2, gd * hits * PN.pierceDmg, fire); api.pierced = (api.pierced || 0) + 1; } }
                h.shotN = (h.shotN || 0) + 1;
                if (hits && hasPerk(h, 'blastRound') && h.shotN % PN.blastEvery === 0) blast(h, foe, gd * hits);
              } else {
                // reload from its own ammo slot, or a nearby Ammo Box
                const got = takeAmmo(h, G.ammo, G.mag);
                if (got > 0) { h.gun.loaded += got; h.reload = G.reload * (hasPerk(h, 'quickHands') ? PN.quickHands : 1); audio.play('magIn'); }
                else { h.cd = 2; if (!h.warned) { h.warned = true; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.2), `${label(h)}: out of ${ITEMS[G.ammo].name}!`, '#ffb36b'); } }
              }
            }
            if (!G && fd < range && h.cd <= 0) {
              const bow = h.role === 'bow';
              h.cd = H.every / (1 + (S.rate || 0)) * (bow && hasPerk(h, 'quickDraw') ? PN.quickDraw : 1);
              h.swing = 0.3;
              const blade = h.equip.main && ITEMS[h.equip.main.id]?.tool === 'sword' ? MELEE[ITEMS[h.equip.main.id].tier] * MELEE.swordBonus : 0;
              const dmg = Math.max(H.dmg, blade) * dmgMul(h);
              const fire = bow && hasPerk(h, 'flameBow'); /* 🔥 v44 Flaming Bow (total 25) */
              const from = h.pos.clone().setY(h.pos.y + 1.4);
              if (bow) { deps.fx.tracer(from, foe.pos.clone().setY(foe.pos.y + 1)); if (fire) deps.fx.burst(foe.pos.clone().setY(foe.pos.y + 1), ['#ff8a2a', '#ffd27a'], 4, 1.2, 0.07, 0.35, -2); audio.play('swing'); api.arrows = (api.arrows || 0) + 1; }
              else audio.play('hit', { pos: foe.pos });
              const first = foe;
              strike(h, foe, dmg, fire);
              if (bow) {
                if (hasPerk(h, 'pierce')) { const b2 = behind(h, first); if (b2) { strike(h, b2, dmg * PN.pierceDmg, fire); api.pierced = (api.pierced || 0) + 1; } } /* 🎯 total 80 */
                if (hasPerk(h, 'blastArrow')) blast(h, first, dmg); /* 💥 total 120 */
                if (hasPerk(h, 'doubleShot')) { /* 🏹 total 50: a 2nd arrow — another monster in range, else the same one */
                  let t2 = null, d2 = range;
                  for (const m of deps.monsters.list) { if (!m.alive || m === first || !vetMayFight(h, m)) continue; const dd = m.pos.distanceTo(h.pos); if (dd < d2) { d2 = dd; t2 = m; } }
                  t2 = t2 || (first.alive ? first : null);
                  if (t2) { deps.fx.tracer(from, t2.pos.clone().setY(t2.pos.y + 1)); strike(h, t2, dmg, fire); api.arrows = (api.arrows || 0) + 1; api.doubleShots = (api.doubleShots || 0) + 1; }
                }
              }
            }
            // monsters hurt guards that stand next to them (the Shield guard blocks half)
            if (fd < 1.8) { h.hurtT = (h.hurtT || 0) - dt; if (h.hurtT <= 0) { h.hurtT = 1.3; api.hurtHelper(h, foe.dmg, foe); } }
          } else if (h.fslot) { target = h.fslot; near = 0.4; speed = h.pos.distanceTo(h.fslot) > 3 ? 5.2 : 3.4; } // 🪖 v34: its place in the back row
        } else if (h.order === 'work') {
          // ---------- workers ----------
          const chest = chestNear(h.home);
          if (h.role === 'miner' && world.cols) { /* 🌍 no One Block here: stays at its spot (v27: used to walk off to 0,0) */ }
          else if (h.role === 'miner') {
            target = new THREE.Vector3(1.5, h.pos.y, 0.5); near = 1.2;
            if (h.workT <= 0 && h.pos.distanceTo(new THREE.Vector3(0.5, h.pos.y, 0.5)) < 2.4) {
              h.workT = H.every / api.speed(h); h.swing = 0.3;
              deps.breakOneBlock((id, n, extra) => putInChest(chest, id, n, extra)); // drops go into the nearest chest (or on the block)
            }
          } else if (h.role === 'lumberjack') {
            h.tree = h.tree && world.get(...h.tree) ? h.tree : findNear(h.home, 14, (n) => n === B('driftLog') || n === B('pineLog'));
            if (h.tree) {
              target = new THREE.Vector3(h.tree[0] + 1.5, h.pos.y, h.tree[2] + 0.5); near = 1.0;
              if (h.workT <= 0 && Math.hypot(h.tree[0] + 0.5 - h.pos.x, h.tree[2] + 0.5 - h.pos.z) < 2.2) {
                h.workT = H.every / api.speed(h); h.swing = 0.3;
                // chop the lowest log of this trunk; replant when the trunk is gone
                let [x, y, z] = h.tree;
                while (isLog(world.get(x, y - 1, z))) y--;
                const n = world.get(x, y, z);
                world.set(x, y, z, 0);
                deps.fx.blockBreak(x, y, z, ['#8a735c', '#c9ab83']);
                audio.play('break', { mat: 'wood', pos: { x, y, z } });
                if (!putInChest(chest, BLOCK_BY_NUM[n].id, 1)) deps.dropItem(BLOCK_BY_NUM[n].id, 1, x, y, z);
                if (!isLog(world.get(x, y + 1, z))) {
                  // clear the leaves around, then replant a sapling
                  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = 0; c <= 6; c++) if (world.get(x + a, y + c, z + b) === B('gloomleaf')) world.set(x + a, y + c, z + b, 0);
                  const below = world.get(x, y - 1, z);
                  if (below === B('mossyTurf') || below === B('loam')) { world.set(x, y, z, B('sapling')); deps.plantSapling(x, y, z); }
                  if (Math.random() < 0.5) putInChest(chest, 'duskberry', 1);
                  h.tree = null;
                } else h.tree = [x, y + 1, z];
              }
            }
          } else if (h.role === 'farmer') {
            // 🌾 harvests ready crops (and replants), plants seeds from the chest on empty farmland, then tends the animals
            const crop = deps.game.farm?.ready(h.home);
            const empty = !crop && chest && deps.game.farm?.emptyFarmland(h.home);
            const seedI = empty ? chest.findIndex((s) => s && ITEMS[s.id]?.plant) : -1;
            const a = deps.animals.list.filter((x) => x.id !== 'villager' && !x.cd && x.pos.distanceTo(h.home) < 14).sort((p, q) => p.pos.distanceTo(h.pos) - q.pos.distanceTo(h.pos))[0];
            if (crop) {
              target = new THREE.Vector3(crop[0] + 0.5, h.pos.y, crop[2] + 1.5); near = 1;
              if (h.workT <= 0 && Math.hypot(crop[0] + 0.5 - h.pos.x, crop[2] + 0.5 - h.pos.z) < 2.3) { h.workT = 1.2 / api.speed(h); h.swing = 0.3; deps.game.farm.harvest(crop, (id, n) => putInChest(chest, id, n)); }
            } else if (seedI >= 0) {
              target = new THREE.Vector3(empty[0] + 0.5, h.pos.y, empty[2] + 1.5); near = 1;
              if (h.workT <= 0 && Math.hypot(empty[0] + 0.5 - h.pos.x, empty[2] + 0.5 - h.pos.z) < 2.3) { h.workT = 1.2; h.swing = 0.3; deps.game.farm.plant(empty, ITEMS[chest[seedI].id].plant); chest[seedI].n--; if (chest[seedI].n <= 0) chest[seedI] = null; }
            } else if (a) {
              target = a.pos; near = 1.6;
              if (h.workT <= 0 && a.pos.distanceTo(h.pos) < 2.2) {
                h.workT = H.every; h.swing = 0.3;
                const got = deps.animals.collect(a);
                if (got && !putInChest(chest, got, 1)) deps.dropItem(got, 1, Math.floor(h.pos.x), Math.floor(h.pos.y), Math.floor(h.pos.z));
              }
            }
          } else if (h.role === 'reinforcer') {
            const r = rjob.step(h, dt); /* 🔩 v47: walk to the next block in its list + rivet it */
            if (r) { target = r.target; near = r.near; }
          } else if (h.role === 'builder' && h.task) {
            const t = h.task;
            const bi = h.inv.findIndex((s) => s && BLOCKS[s.id] && !BLOCKS[s.id].use && !BLOCKS[s.id].torch && !BLOCKS[s.id].cross);
            const hand = h.equip.main && BLOCKS[h.equip.main.id] ? 'main' : null;
            const take = () => { if (hand) { const s = h.equip.main; s.n--; const id = s.id; if (s.n <= 0) { h.equip.main = null; api.dressUp(h); } return id; } if (bi < 0) return null; const s = h.inv[bi]; s.n--; if (s.n <= 0) h.inv[bi] = null; return s.id; };
            if (t.type === 'house') {
              const c = t.plan[t.i];
              if (!c) { h.task = null; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.2), '🏠 House finished!', '#9effc0'); audio.play('levelUp'); }
              else {
                target = new THREE.Vector3(c.x + 0.5, h.pos.y, c.z + 0.5); near = 3;
                if (h.workT <= 0 && Math.hypot(c.x + 0.5 - h.pos.x, c.z + 0.5 - h.pos.z) < 4.5) {
                  h.workT = H.every * 0.3 / api.speed(h);
                  if (world.get(c.x, c.y, c.z)) t.i++; // already filled
                  else if (c.free) { world.set(c.x, c.y, c.z, B(c.free)); t.i++; h.swing = 0.3; }
                  else { const id = take(); if (id) { world.set(c.x, c.y, c.z, B(id)); t.i++; t.stuck = false; h.swing = 0.3; audio.play('place', { mat: 'stone', pos: c }); } else if (!t.stuck) { t.stuck = true; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.2), 'Out of blocks!', '#ffb36b'); } }
                  if (t.i % 10 === 0 && !t.stuck) deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.2), `🏠 ${t.i}/${t.plan.length}`, '#ffe08a');
                }
              }
            } else if (t.type === 'expand') {
              if (h.workT <= 0) {
                h.workT = H.every / api.speed(h);
                const spot = edgeSpot(h.home);
                if (spot && t.placed < t.max) { const id = take(); if (id) { world.set(spot[0], spot[1], spot[2], B(id)); t.placed++; t.stuck = false; h.swing = 0.3; h.buildAt = new THREE.Vector3(spot[0] + 0.5, spot[1] + 1, spot[2] + 0.5); audio.play('place', { mat: 'stone', pos: { x: spot[0], y: spot[1], z: spot[2] } }); } else if (!t.stuck) { t.stuck = true; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.2), 'Out of blocks!', '#ffb36b'); } }
                else if (t.placed >= t.max) { h.task = null; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.2), '🧱 Done expanding!', '#9effc0'); }
              }
              if (h.buildAt) { target = h.buildAt; near = 2; }
            }
          } else if (h.role === 'builder') {
            // extends the island with blocks taken from its chest
            if (chest && h.workT <= 0) {
              h.workT = H.every;
              const i = chest.findIndex((s) => s && BLOCKS[s.id] && !BLOCKS[s.id].use && !BLOCKS[s.id].torch && !BLOCKS[s.id].cross);
              const spot = i >= 0 ? edgeSpot(h.home) : null;
              if (spot) {
                world.set(spot[0], spot[1], spot[2], B(chest[i].id));
                chest[i].n--; if (chest[i].n <= 0) chest[i] = null;
                h.swing = 0.3;
                audio.play('place', { mat: 'stone', pos: { x: spot[0], y: spot[1], z: spot[2] } });
                h.buildAt = new THREE.Vector3(spot[0] + 0.5, spot[1] + 1, spot[2] + 0.5);
              }
            }
            if (h.buildAt) { target = h.buildAt; near = 2; }
          }
        }
        if (!ov && !H.guard && h.order === 'follow' && h.fslot) { target = h.fslot; near = 0.4; speed = h.pos.distanceTo(h.fslot) > 3 ? 5.2 : 3.4; } // 🪖 v35 workers keep their row too
        if (H.guard && !ov) speed *= 1 + (S.move || 0); /* 🌳 v44 Quick Feet */
        const d = move(h, target, near, speed, dt);
        if (h.shieldUp && h.role === 'shield') { const th = deps.monsters.list.filter((m) => m.alive).sort((a, b) => a.pos.distanceTo(h.pos) - b.pos.distanceTo(h.pos))[0]; if (th) h.yaw = Math.atan2(th.pos.x - h.pos.x, th.pos.z - h.pos.z); }
        else if (h.windT > 0 && h.foe) h.yaw = Math.atan2(h.foe.pos.x - h.pos.x, h.foe.pos.z - h.pos.z);
        else if (h.fslot && h.order === 'follow' && !h.foe && Math.hypot(h.vel.x, h.vel.z) < 0.3 && h.pos.distanceTo(h.fslot) < 0.8) { const fy = formYaw.get(leaderOf(h)?.id || 'you'); if (fy !== undefined) h.yaw += Math.atan2(Math.sin(fy - h.yaw), Math.cos(fy - h.yaw)) * Math.min(1, dt * 6); } // 🪖 face the way the group faces
        if (h.pos.y < (world.cols ? -60 : -30)) { h.pos.copy(deps.respawnAt(h.pos, h)); h.vel.set(0, 0, 0); } // fell: back at its bed / next to you (v27 fix)
        // ✋ holding a block: snap to the exact centre once it gets there
        if (h.hold && h.order === 'hold' && h.onGround && Math.hypot(h.home.x - h.pos.x, h.home.z - h.pos.z) < 0.25) { h.pos.x = h.home.x; h.pos.z = h.home.z; h.vel.x = h.vel.z = 0; }
        { const tm = teamOf(h); drawTag(h.tag, (tm && tm.leader === h.id ? '👑 ' : '') + h.name, job(h) + (h.trainState === 'watch' ? ' 👀' : h.trainState === 'step' ? ' ⚔️' : ''), tm ? tm.color : tagColour(h)); }
        h.tag.visible = h.pos.distanceTo(P) < 16;
        h.swing = Math.max(0, h.swing - dt);
        const g = h.model.group;
        g.position.copy(h.pos);
        g.rotation.set(0, h.yaw + (h.spinT > 0 ? (1 - h.spinT / 0.45) * Math.PI * 2 : 0), 0); /* v39: also clears the dangling tilt after a giant drops it (v44: 🌀 spin) */
        h.model.update(dt, { speed: Math.hypot(h.vel.x, h.vel.z), time: h.t });
        h.model.armR.rotation.x -= Math.sin((h.swing / 0.3) * Math.PI) * 1.3;
        if (h.windT > 0) h.model.armR.rotation.x -= 2.4 * (1 - h.windT / BLADE.wind); // 🗡️ v32 wind-up: arm goes back before the hit
        if (h.role === 'reinforcer') { if (h.order !== 'work' || ov) h.riveting = false; rjob.pose(h, dt); } /* 🔩 v47 aim the Rivet Driver */
        if (h.model.raised) { // 🛡️ v32 shield up in front while blocking (the arm shield hides)
          const up = !!h.shieldUp;
          h.model.raised.visible = up;
          h.model.armL.children.forEach((c) => { if (c.userData.shield) c.visible = !up; });
          if (up) { h.model.armL.rotation.x = -1.25; h.model.raised.position.z = 0.42 + (h.bashT > 0 ? 0.25 * Math.sin((h.bashT / 0.25) * Math.PI) : 0); }
        }
        void d;
      }
    },
  };
  // 🏳️ v32 teams
  function teamOf(h) { return (h.team && teams.find((t) => t.id === h.team)) || null; }
  function leaderOf(h) {
    const t = teamOf(h);
    if (!t || !t.leader || t.leader === h.id) return null;
    const l = list.find((x) => x.id === t.leader);
    return l && l.down <= 0 ? l : null;
  }
  // 🧠 v32 plan the guards once per frame: Blade guards split the monsters between them, Shield guards get a spot in a ring
  let planT = 0;
  function planGuards(dt, P) {
    // taunts end (time up, the shield guard is down / gone / far away)
    for (const m of deps.monsters.list) if (m.tauntBy && (!m.alive || m.tauntBy.down > 0 || !list.includes(m.tauntBy) || api.clock > m.tauntUntil || m.pos.distanceTo(m.tauntBy.pos) > 14)) { if (m.prey === m.tauntBy) m.prey = null; m.tauntBy = null; }
    planT -= dt;
    if (planT <= 0) {
      planT = BLADE.reassign;
      const blades = list.filter((h) => h.role === 'melee' && !h.gun && h.down <= 0 && h.order !== 'work');
      const alive = deps.monsters.list.filter((m) => m.alive);
      const count = new Map();
      for (const h of blades) if (h.focus?.alive) count.set(h.focus, (count.get(h.focus) || 0) + 1);
      let todo = blades.filter((h) => !h.focus?.alive);
      while (todo.length) {
        let best = null, bc = 1e9;
        for (const h of todo) {
          const post = h.order === 'follow' ? (leaderOf(h)?.pos || P) : h.home;
          for (const m of alive) {
            const dh = m.pos.distanceTo(h.pos);
            if (m.pos.distanceTo(post) > BLADE.leash || (h.order !== 'follow' && dh > HIRE.melee.sight + 4)) continue; // v35: following blades go in together
            if (!aware(h, m) || !vetMayFight(h, m)) continue; /* 👀 v48 only monsters it noticed · 🎓 v49D a veteran leaves it to the newbies */
            const c = dh + 7 * (count.get(m) || 0) - (m === h.foe ? 2 : 0) - (m.pos.distanceTo(P) < 5 ? 4 : 0) - (m.prey && m.prey.role ? 2 : 0);
            if (c < bc) { bc = c; best = [h, m]; }
          }
        }
        if (!best) { for (const h of todo) h.foe = null; break; }
        best[0].foe = best[1];
        count.set(best[1], (count.get(best[1]) || 0) + 1);
        todo = todo.filter((h) => h !== best[0]);
      }
    }
    // 🪖 v34 FORMATION (kid: "some shield guard protect the blade guard", "the blade guard … a few of them will be in a line",
    // "the gunners go at the back in a straight row"): following guards are grouped by who they follow (you, or the team leader)
    const groups = new Map();
    for (const h of list) {
      h.protect = null; h.fslot = null;
      if (h.down > 0 || h.order !== 'follow') continue;
      const a = leaderOf(h) || null;
      if (!groups.has(a)) groups.set(a, []);
      groups.get(a).push(h);
    }
    for (const [lead, hs] of groups) {
      const A = lead ? lead.pos : P;
      const key = lead ? lead.id : 'you';
      // the way the group faces, turned smoothly (no jitter)
      const want = lead ? lead.yaw : Math.atan2(-Math.sin(deps.player.yaw), -Math.cos(deps.player.yaw));
      let fy = formYaw.get(key);
      if (fy === undefined) fy = want;
      const dYaw = Math.atan2(Math.sin(want - fy), Math.cos(want - fy));
      if (Math.abs(dYaw) > 0.2 || formMoving.get(key)) { fy += dYaw * Math.min(1, dt * 4); formMoving.set(key, Math.abs(dYaw) > 0.05); }
      formYaw.set(key, fy);
      const fx = Math.sin(fy), fz = Math.cos(fy), rx = fz, rz = -fx; // forward + right (model yaw convention)
      const byId = (a, b) => (a.id < b.id ? -1 : 1);
      const workers = hs.filter((h) => !HIRE[h.role].guard).sort((a, b) => (a.role < b.role ? -1 : a.role > b.role ? 1 : byId(a, b)));
      const gunners = hs.filter((h) => h.gun || h.role === 'bow').sort(byId);
      const blades = hs.filter((h) => !h.gun && h.role === 'melee').sort(byId);
      const shields = hs.filter((h) => !h.gun && h.role === 'shield').sort(byId);
      const on = api.formation !== false;
      // 🏹 v35 (kid: "all archers have to unite"): the back row shoots the SAME monster — the closest one to you it can hit
      const tgt = deps.monsters.list.filter((m) => m.alive && m.pos.distanceTo(A) < 24).sort((a, b) => a.pos.distanceTo(A) - b.pos.distanceTo(A));
      for (const h of gunners) h.groupFoe = tgt.find((m) => aware(h, m) && !playerInLine(tmp.copy(h.pos).setY(h.pos.y + 1.4), m.pos.clone().setY(m.pos.y + 1))) || tgt.find((m) => aware(h, m)) || null; /* 👀 v48 only monsters it noticed */
      const put = (h, fwd, side) => { h.fslot = safeSlot(A.x + fx * fwd + rx * side, A.z + fz * fwd + rz * side, A); };
      if (on) {
        blades.forEach((h, i) => put(h, FORM.front, (i - (blades.length - 1) / 2) * FORM.bladeGap)); // 🗡️ front line, side by side
        gunners.forEach((h, i) => { // 🔫 straight row at the back — never right behind you (you'd be in the way of their shots)
          let side = (i - (gunners.length - 1) / 2) * FORM.gunGap;
          if (Math.abs(side) < FORM.gunMinSide) side = (i % 2 ? 1 : -1) * FORM.gunMinSide;
          if (h.peekT > 0) side += h.peek; // stepped aside to get a clear shot
          put(h, -FORM.back, side);
        });
        workers.forEach((h, i) => put(h, -FORM.back - (gunners.length ? FORM.workerBehind : 0) - 1.2 * Math.floor(i / 4), ((i % 4) - (Math.min(4, workers.length) - 1) / 2) * 1.6)); // ⛏️ following workers: a row behind (by job)
      }
      // 🛡️ one Shield guard per Blade guard (while there are enough), but always keep one with you when there are 2+
      const nProtect = on ? Math.min(blades.length, shields.length - (shields.length >= 2 ? 1 : 0)) : 0;
      shields.forEach((h, i) => {
        if (i >= nProtect) return;
        const b = blades[i];
        h.protect = b;
        const foe = b.foe?.alive ? b.foe : null;
        if (foe && foe.pos.distanceTo(b.pos) < 6) { // fighting: stand at the blade's side, towards its monster
          const dx = foe.pos.x - b.pos.x, dz = foe.pos.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
          const sd = (i % 2 ? 1 : -1);
          h.slot = safeSlot(b.pos.x + (dx / l) * 0.6 - (dz / l) * sd * 1.1, b.pos.z + (dz / l) * 0.6 + (dx / l) * sd * 1.1, b.pos);
        } else { const bs = b.fslot || b.pos; h.slot = safeSlot(bs.x + fx * FORM.shieldAhead, bs.z + fz * FORM.shieldAhead, bs); } // in front of its blade guard
      });
      // the rest: bodyguards in a ring round you (towards the monsters first) — v32
      const bodyguards = shields.slice(nProtect);
      const threats = deps.monsters.list.filter((m) => m.alive && m.pos.distanceTo(A) < SHIELD.watch + 2).sort((a, b) => a.pos.distanceTo(A) - b.pos.distanceTo(A));
      bodyguards.forEach((h, i) => {
        let ang;
        if (threats.length) {
          const t = threats[i % threats.length], k = Math.floor(i / threats.length);
          ang = Math.atan2(t.pos.x - A.x, t.pos.z - A.z) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5;
        } else ang = fy + (on ? Math.PI / 2 + (i % 2 ? Math.PI : 0) + Math.floor(i / 2) * 0.6 : (i + 0.5) * (Math.PI * 2 / bodyguards.length)); // formation: at your sides
        const r = threats.length ? Math.min(SHIELD.ring, Math.max(2, threats[i % threats.length].pos.distanceTo(A) - 1)) : SHIELD.ring;
        h.slot = safeSlot(A.x + Math.sin(ang) * r, A.z + Math.cos(ang) * r, A);
      });
    }
  }
  // a spot to stand on near (x, z): the nearest safe block (never in a wall, over the void, in lava / water); else the anchor itself
  const formYaw = new Map(), formMoving = new Map();
  function safeSlot(x, z, ref, out) {
    const y0 = Math.floor(ref.y + 0.05);
    for (let r = 0; r <= 3; r++) {
      let best = null, bd = 1e9;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const bx = Math.floor(x) + dx, bz = Math.floor(z) + dz;
        for (const dy of [0, 1, -1, 2, -2]) if (standable(bx, y0 + dy, bz)) { const d = Math.hypot(bx + 0.5 - x, bz + 0.5 - z) + Math.abs(dy) * 0.5; if (d < bd) { bd = d; best = [r ? bx + 0.5 : x, y0 + dy, r ? bz + 0.5 : z]; } break; }
      }
      if (best) return (out || new THREE.Vector3()).set(...best);
    }
    return (out || new THREE.Vector3()).set(ref.x, ref.y, ref.z);
  }
  // 👀 v48 (kid: monsters sneak up behind villagers "before they even notice"): what a villager / guard KNOWS about.
  // It sees monsters in a cone in front of it, hears ones that aren't sneaking, and feels one right next to it.
  // A sneaking monster (src/ambush.js sets m.amb.state = 'stalk') behind it is NOT noticed. Guards only fight monsters they noticed.
  const senseA = new THREE.Vector3(), senseB = new THREE.Vector3();
  const COS_VIEW = Math.cos((AMBUSH.viewDeg / 2) * Math.PI / 180);
  function senses(h, m) {
    const dx = m.pos.x - h.pos.x, dz = m.pos.z - h.pos.z, dy = m.pos.y - h.pos.y, d = Math.hypot(dx, dz, dy);
    if (d < AMBUSH.touchR) return true;
    const quiet = m.amb && m.amb.state === 'stalk';
    if (d < (quiet ? AMBUSH.quietHearR : AMBUSH.hearR)) return true;
    if (d > AMBUSH.sight * (1 + (h.S?.range || 0))) return false;
    const l = Math.hypot(dx, dz) || 1;
    if ((Math.sin(h.yaw) * dx + Math.cos(h.yaw) * dz) / l < COS_VIEW) return false;
    return world.clearLine(senseA.copy(h.pos).setY(h.pos.y + 1.5), senseB.copy(m.pos).setY(m.pos.y + 1));
  }
  function scanSenses(h) {
    const S = (h.seen ||= new Map()), now = api.clock;
    for (const m of S.keys()) if (!m.alive || now - S.get(m) > AMBUSH.forget * 2) S.delete(m);
    for (const m of deps.monsters.list) {
      if (!m.alive || m.scripted) continue;
      if (!senses(h, m)) continue;
      const was = S.has(m) && now - S.get(m) < AMBUSH.forget;
      S.set(m, now);
      if (!was) notice(h, m, true);
    }
  }
  // it just noticed m: ❗ over its head (not too often) and nearby guards notice it too
  function notice(h, m, share) {
    if (HIRE[h.role].guard && api.clock - (h.bangAt ?? -99) > AMBUSH.bangEvery && m.pos.distanceTo(h.pos) < 24) {
      h.bangAt = api.clock;
      deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.4), '❗', '#ffd54a');
      api.bangs = (api.bangs || 0) + 1;
    }
    if (!share || !HIRE[h.role].guard) return;
    for (const o of list) if (o !== h && o.down <= 0 && HIRE[o.role].guard && o.pos.distanceTo(h.pos) < AMBUSH.shareR) { const S = (o.seen ||= new Map()); if (!(S.has(m) && api.clock - S.get(m) < AMBUSH.forget)) { S.set(m, api.clock); notice(o, m, false); } }
  }
  function aware(h, m) {
    if (!m || !m.alive) return false;
    if (h.focus === m) return true; /* you told it to attack this one */
    if (m.prey === h && !(m.amb && m.amb.state === 'stalk')) return true; /* it is fighting me */
    const t = h.seen?.get(m);
    return t !== undefined && api.clock - t < AMBUSH.forget;
  }
  function knockOut(h, secs = 60, by = null) {
    h.down = secs; h.shieldUp = false; h.windT = 0; h.grabbedBy = null; h.held = 0;
    deps.fx.crumble(h.pos, 1.8, '#9effc0');
    deps.floaters.add(h.pos.clone().setY(h.pos.y + 2), by ? `💫 ${label(h)} was knocked out by the ${by}! Needs a long rest: back in ${secs} s` : `${label(h)} was beaten! Back in ${secs} s`, '#ff9a9a');
    if (by) deps.ui?.toast?.(`💫 The ${by} knocked out ${label(h)}! Back in ${secs} s`, '#ff9a9a');
  }
  /* 🎓 v49D (kid: "the more lvl ones let the weaker lvl ones fight they attack when the newbies are off"): a VETERAN guard
     (GT.gap+ levels above a guard within GT.near m) holds back — stays near, blocks, no kill-stealing — so the NEWBIE gets the fight + XP.
     It steps in when the newbies are "off" (knocked out / grabbed / low health), outnumbered, the monster is too strong (EVO, GIGANTIC, HUGE,
     boss, much higher level), you or a worker / villager is in danger, it is badly hurt itself, or you told it to attack (🎯 focus). */
  let trainT = 0;
  function planTraining(dt, P) {
    trainT -= dt;
    if (trainT > 0) return;
    trainT = 0.25;
    const guards = list.filter((h) => HIRE[h.role].guard);
    for (const h of guards) {
      const was = h.trainState || null;
      h.vet = false; h.newbies = null; h.newbieLv = 0; h.outnumbered = false; h.trainState = null;
      if (api.trainNewbies === false || h.down > 0) continue;
      let any = false;
      const able = [];
      for (const o of guards) {
        if (o === h || (o.level || 1) > (h.level || 1) - GT.gap || o.pos.distanceTo(h.pos) > GT.near) continue;
        any = true;
        if (o.down <= 0 && !o.grabbedBy && o.hp >= maxHp(o) * GT.lowHp) able.push(o);
      }
      if (!any) continue;
      h.vet = true; h.newbies = able;
      for (const o of able) h.newbieLv = Math.max(h.newbieLv, o.level || 1);
      if (able.length) {
        let n = 0;
        for (const m of deps.monsters.list) if (m.alive && !m.scripted && able.some((o) => o.pos.distanceTo(m.pos) < 10 && aware(o, m))) n++;
        h.outnumbered = n > able.length * GT.outnumber;
        let watch = false, step = false;
        for (const m of deps.monsters.list) { if (!m.alive || m.pos.distanceTo(h.pos) > 14 || !aware(h, m)) continue; if (vetMayFight(h, m)) step = true; else watch = true; }
        h.trainState = step ? 'step' : watch ? 'watch' : null;
      } else {
        let fight = false;
        for (const m of deps.monsters.list) if (m.alive && m.pos.distanceTo(h.pos) < 14 && aware(h, m)) { fight = true; break; }
        h.trainState = fight ? 'step' : null;
      }
      if (h.trainState !== was && h.trainState) {
        const now = api.clock || 0;
        if (h.trainState === 'step' && now - (h.stepSaidAt ?? -99) > 5) { h.stepSaidAt = now; api.vetSteps = (api.vetSteps || 0) + 1; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.5), '⚔️ Stepping in!', '#ffb36b'); }
        if (h.trainState === 'watch' && now - (h.watchSaidAt ?? -99) > 10) { h.watchSaidAt = now; const nb = able.slice().sort((a, b) => a.pos.distanceTo(h.pos) - b.pos.distanceTo(h.pos))[0]; deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.5), `👀 Your fight, ${nb ? nb.name : 'newbie'}!`, '#cfe8ff'); }
      }
    }
  }
  const vetMayFight = (h, m) => vetReason(h, m) !== '';
  /* why a veteran may fight m ('' = it holds back and leaves it to the newbies) */
  function vetReason(h, m) {
    if (!h.vet || !m || !m.alive) return 'not a veteran';
    const A = h.newbies;
    if (!A || !A.length) return 'newbies are off';
    if (h.focus === m) return 'your order';
    if (m.evo || m.huge || m.def?.gigantic || m.def?.boss || m.guardian) return 'too strong';
    if ((m.level || 1) >= h.newbieLv + GT.monsterGap) return 'level too high';
    if (m.amb && m.amb.state !== 'stalk') return 'ambush';
    const P = deps.player.pos;
    if (Math.hypot(m.pos.x - P.x, m.pos.z - P.z) < GT.dangerR && Math.abs(m.pos.y - P.y) < 2.5 && ((deps.game.run?.hp ?? 99) < PLAYER.maxHp * GT.playerHp || !A.some((o) => o.pos.distanceTo(m.pos) < 3))) return 'you are in danger'; /* at you + (you're hurt, or no newbie is on it) */
    const pr = m.prey;
    if (pr && pr.pos && !(pr.role && HIRE[pr.role]?.guard) && pr.pos.distanceTo(m.pos) < 3) return 'villager in danger';
    if (h.hp < maxHp(h) * GT.lowHp && m.pos.distanceTo(h.pos) < GT.selfR) return 'defending itself';
    if (!A.some((o) => o.pos.distanceTo(m.pos) < GT.engage)) return 'no newbie near';
    if (h.outnumbered && !A.some((o) => o.foe === m || o.groupFoe === m || o.protect?.foe === m)) return 'outnumbered';
    return '';
  }
  // 🚶 v40 patrol: walk to a random spot inside PATROL_R of the centre, wait a moment, pick the next one. Returns true while waiting.
  function patrolStep(h, dt) {
    const c = h.patrol;
    h.patrolT -= dt;
    const fd = Math.hypot(h.home.x - h.pos.x, h.home.z - h.pos.z);
    if (h.patrolWait > 0) { h.patrolWait -= dt; if (h.patrolWait > 0) return true; h.patrolT = 0; }
    if (fd < 0.9 && h.patrolT > 0) { h.patrolWait = 0.8 + Math.random() * 1.8; h.patrolT = 0; return true; }
    if (h.patrolT > 0 && (h.stuckN || 0) < 4) return false;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, r = PATROL_R * Math.sqrt(0.15 + Math.random() * 0.85);
      const x = Math.floor(c[0] + Math.cos(a) * r), z = Math.floor(c[2] + Math.sin(a) * r);
      for (let y = c[1] + 4; y >= c[1] - 5; y--) if (standable(x, y, z)) { h.home.set(x + 0.5, y, z + 0.5); h.patrolT = 14; h.stuckN = 0; return false; }
    }
    h.home.set(c[0] + 0.5, c[1], c[2] + 0.5); h.patrolT = 8;
    return false;
  }
  /* 🛡️ v49D: level from XP = kills × GUARD_KILL_XP + block XP (every GUARD_XP_PER_LEVEL = +1 level; 5 kills a level like before) */
  const totalXp = (h) => (h.kills || 0) * GUARD_KILL_XP + (h.xp || 0);
  function xpInfo(h) { const t = totalXp(h), into = t - ((h.level || 1) - 1) * GUARD_XP_PER_LEVEL; return { total: t, into: Math.max(0, Math.min(GUARD_XP_PER_LEVEL, into)), need: GUARD_XP_PER_LEVEL, block: h.xp || 0 }; }
  function levelUp(h) { h.kills++; checkLevel(h); }
  /* 🛡️ v49D (kid: "each block for the guard from the shielders can gain xp"): a raised-shield block or a 🔵 Barrier save = XP (once every GUARD_BLOCK_XP_CD s) */
  function blockXp(h) {
    if (!h || !list.includes(h) || !HIRE[h.role]?.guard || h.down > 0) return false;
    if ((api.clock || 0) - (h.blockXpAt ?? -99) < GUARD_BLOCK_XP_CD) return false;
    h.blockXpAt = api.clock || 0;
    h.xp = (h.xp || 0) + GUARD_BLOCK_XP;
    api.blockXpN = (api.blockXpN || 0) + 1;
    deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.1), `+${GUARD_BLOCK_XP} XP 🛡️`, '#9fd8ff');
    checkLevel(h);
    return true;
  }
  function checkLevel(h) {
    const H = HIRE[h.role];
    const lv = 1 + Math.floor(totalXp(h) / GUARD_XP_PER_LEVEL);
    if (lv > h.level) {
      const oldMax = maxHp(h), gained = lv - h.level;
      h.level = lv;
      prog.earned += gained; /* 🌳 v44: 1 shared Skill Token per level gained */
      h.hp = Math.min(maxHp(h), h.hp + (maxHp(h) - oldMax)); /* v44: a level up adds the new health */
      deps.floaters.add(h.pos.clone().setY(h.pos.y + 2.2), `⬆ ${H.name} Lv${lv}! 🌳 +${gained} token${gained > 1 ? 's' : ''}`, '#ffd54a'); audio.play('levelUp');
      updateProg();
    }
  }
  // is the player standing in the line of fire? then don't shoot
  function playerInLine(a, b) {
    const P = deps.player.pos.clone().setY(deps.player.pos.y + 0.9);
    const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, P.clone().sub(a).dot(ab) / ab.lengthSq()));
    return a.clone().addScaledVector(ab, t).distanceTo(P) < 1.1;
  }
  function takeAmmo(h, ammoId, need) {
    let got = 0;
    for (let i = 0; i < h.inv.length && got < need; i++) { const s = h.inv[i]; if (s && s.id === ammoId) { const k = Math.min(need - got, s.n); s.n -= k; got += k; if (s.n <= 0) h.inv[i] = null; } }
    if (got < need) got += deps.takeBoxAmmo(h.pos, ammoId, need - got);
    if (got > 0) h.warned = false;
    return got;
  }
  // 🏠 a 5x5 flat spot next to the builder
  function houseSite(p) {
    const y = Math.floor(p.y + 0.05);
    for (let r = 2; r <= 7; r++) for (let a = 0; a < 8; a++) {
      const ox = Math.floor(p.x + Math.cos(a * Math.PI / 4) * r) - 2, oz = Math.floor(p.z + Math.sin(a * Math.PI / 4) * r) - 2;
      let ok = true;
      for (let x = 0; x < 5 && ok; x++) for (let z = 0; z < 5 && ok; z++) {
        if (!world.solid(ox + x, y - 1, oz + z)) ok = false;
        for (let k = 0; k < 4 && ok; k++) if (world.get(ox + x, y + k, oz + z)) ok = false;
      }
      if (ok && !(p.x >= ox - 0.5 && p.x <= ox + 5.5 && p.z >= oz - 0.5 && p.z <= oz + 5.5)) return { ox, oz, y };
    }
    return null;
  }
  // walls 3 high with a doorway + a wooden door, then a flat roof, then a torch inside
  function housePlan({ ox, oz, y }) {
    const plan = [];
    for (let k = 0; k < 3; k++) for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) {
      if (x > 0 && x < 4 && z > 0 && z < 4) continue;
      if (x === 2 && z === 0 && k < 2) continue; // doorway
      plan.push({ x: ox + x, y: y + k, z: oz + z });
    }
    plan.push({ x: ox + 2, y, z: oz, free: 'woodDoor' }, { x: ox + 2, y: y + 1, z: oz, free: 'woodDoorUp' });
    for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) plan.push({ x: ox + x, y: y + 3, z: oz + z });
    plan.push({ x: ox + 2, y, z: oz + 2, free: 'torch' });
    return plan;
  }
  const isLog = (n) => n === B('driftLog') || n === B('pineLog');
  function findNear(p, r, test) {
    let best = null, bd = r;
    for (let x = Math.floor(p.x - r); x <= p.x + r; x++) for (let z = Math.floor(p.z - r); z <= p.z + r; z++) for (let y = Math.floor(p.y) - 3; y <= p.y + 8; y++) {
      if (test(world.get(x, y, z))) { const d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; best = [x, y, z]; } }
    }
    return best;
  }
  // an empty spot next to the island edge, at the island's top level, close to home
  function edgeSpot(home) {
    const y = Math.floor(home.y) - 1;
    let best = null, bd = 99;
    for (let x = Math.floor(home.x) - 10; x <= home.x + 10; x++) for (let z = Math.floor(home.z) - 10; z <= home.z + 10; z++) {
      if (world.get(x, y, z) || world.get(x, y + 1, z)) continue;
      if (!(world.solid(x + 1, y, z) || world.solid(x - 1, y, z) || world.solid(x, y, z + 1) || world.solid(x, y, z - 1))) continue;
      const d = Math.hypot(x + 0.5 - home.x, z + 0.5 - home.z) + Math.random() * 0.5;
      if (d < bd) { bd = d; best = [x, y, z]; }
    }
    return best;
  }
  return api;
}
