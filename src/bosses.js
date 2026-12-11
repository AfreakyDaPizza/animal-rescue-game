// Boss：每個生態區一個（Issue #38 起：模型喺 bossModels.js，Rune Giant 款），跑起上嚟手腳會擺
// 只有你借咗佢生態區嘅動物，佢先會追你；佢唔可以走出自己嘅生態區

import * as THREE from 'three';
import { short } from './format.js';
import { buildIceMammothRig } from './tundraBoss.js'; // ❄️ Issue #25
import { buildYetiRig } from './yetiModels.js'; // 🦍 Issue #38：打贏 Mammoth 之後 Yeti 做雪原 Boss
import { state } from './state.js';
import { setBossSkinAll } from './cowboyBossSkin.js';
import { TUNDRA, GODFALL, STARFALL, GODFALL_GATE, STARFALL_GATE, CROSSROADS, inRectXZ, mapBiomeOf, petBiomeOf } from './data/biomeList.js';
import { buildFallenArchonRig, buildMeteorColossusRig } from './celestialBosses.js'; // ⚔️🌠 Issue #38
import { boost } from './events.js';
import { lumberjackV2, captainOilV2, hunterV2, oilDrillerV2, smugglerKingV2, megaDiggerV2, guardianV2 } from './bossModels.js';
import { biomeRect, STEM, KINGDOM_Y, KINGDOM_RECT, groundAt, celestial } from './world.js';
import { makeLabel } from './signs.js';
import { BOSSES } from './data/balance.js';
import { walkSpeed } from './player.js';

const CATCH_DISTANCE = 1.5;
const RED = new THREE.Color(0xff1744);

// 🦹 Issue #38（小朋友：「holy rune giant design I WISH YOU CAN DO SOMETHING SIMULAR TO THE BIOME BOSSES」）：
// 6 個生態區 Boss 改用 bossModels.js 嘅 v2 模型（Rune Giant 款：圓潤雕塑、紋理物料、發光點綴、出招動畫）
const lumberjack = lumberjackV2;
const captainOil = captainOilV2;
const hunter = hunterV2;
const oilDriller = oilDrillerV2;
const smugglerKing = smugglerKingV2;
const megaDigger = megaDiggerV2;

const BUILDERS = [lumberjack, captainOil, hunter, oilDriller, smugglerKing, megaDigger, guardianV2, buildIceMammothRig, buildFallenArchonRig, buildMeteorColossusRig]; // 7：Enchanted Royal Guardian、8：❄️ Ice Mammoth、9：⚔️ Fallen Archon、10：🌠 Meteor Colossus
// 每個 Boss 嘅主題色（光環同碎片）
const AURA_COLORS = [0xff7043, 0x7c4dff, 0xffab00, 0x00b0ff, 0xffd600, 0xff9100, 0xffd54f, 0x4fc3f7, 0xffd166, 0x7fe9ff];

// 開場動畫用：攞一個 Boss 公仔
export const buildBossRig = (i) => BUILDERS[i]();

// 🦍 Issue #38（小朋友：「AFTER THE FIGHT THE YETI SHOULD REPLACE THE MAMMOTHS BOSS PLACE」）：
// state.yetiFreed 之後，雪原 Boss 由 Ice Mammoth（俾 Yeti 掟入崖壁結咗冰，yetiQuest.js）變做 Yeti。
// Speed／IQ／追人規則全部照舊（balance.js BOSSES[TUNDRA]），淨係換樣 + 名（BOSSES 個 object 改 name：牌、Stats、問答、Lab 傳送門全部跟住變）
export const YETI_BOSS_NAME = 'Yeti';
const MAMMOTH_NAME = BOSSES[TUNDRA].name;
const RIG_TOP = { mammoth: { label: 4.7, stars: 4.0 }, yeti: { label: 6.3, stars: 5.0 } };
function yetiBossRig() {
  const rig = buildYetiRig();
  rig.root.scale.setScalar(0.75); // 頭頂 ≈ 12 米（Mammoth ≈ 11 米），捉人距離唔變（跟 group.scale）
  rig.yeti = true;
  return rig;
}
const tundraRig = () => (state.yetiFreed ? yetiBossRig() : BUILDERS[TUNDRA]());
function bossLines(b) {
  return [{ text: `BOSS: ${b.info.name}`, color: '#ff5252' }, { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' }];
}
// 換雪原 Boss 個樣（放咗 Yeti 嗰一刻、或者 game.yeti.reset()）：皮膚先除、換完再着返
function swapTundraRig(b) {
  const skin = state.bossSkins?.[b.biome] || 'normal';
  setBossSkinAll(b, 'normal');
  b.rig.g.removeFromParent();
  b.rig = tundraRig();
  b.rig.g.scale.setScalar(1.1);
  b.group.add(b.rig.g);
  b.info.name = state.yetiFreed ? YETI_BOSS_NAME : MAMMOTH_NAME;
  const top = RIG_TOP[state.yetiFreed ? 'yeti' : 'mammoth'];
  b.label.position.y = top.label;
  b.stars.position.y = top.stars;
  b.label.userData.setLines?.(bossLines(b));
  setBossSkinAll(b, skin);
}

export function createBosses(scene) {
  return BOSSES.map((info, biome) => {
    const rect = biomeRect(biome);
    const rig = biome === TUNDRA ? tundraRig() : BUILDERS[biome](); // 🦍 放咗 Yeti 嘅存檔：一開波就係 Yeti
    if (biome === TUNDRA) info.name = state.yetiFreed ? YETI_BOSS_NAME : MAMMOTH_NAME;
    const group = new THREE.Group();
    rig.g.scale.setScalar(1.1);
    group.add(rig.g);

    const label = makeLabel([{ text: `BOSS: ${info.name}`, color: '#ff5252' }, { text: `${short(info.speed)} Speed`, color: '#ffeb3b' }], 1.1);
    label.position.y = rig.yeti ? RIG_TOP.yeti.label : 4.7;
    group.add(label);

    // 暈咗時頭頂轉圈嘅星星
    const stars = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: 0xffeb3b }));
      const a = (i / 5) * Math.PI * 2;
      star.position.set(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7);
      stars.add(star);
    }
    stars.position.y = rig.yeti ? RIG_TOP.yeti.stars : 4.0;
    stars.visible = false;
    group.add(stars);

    // Mega Digger 守喺山腳前面（山中間佢入唔到）
    // 型啲：腳下光環 + 身邊轉嘅發光碎片
    const color = AURA_COLORS[biome];
    const auraMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const aura = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.9, 40), auraMat);
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.06;
    group.add(aura);
    const auraInner = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.75, 6), auraMat);
    auraInner.rotation.x = -Math.PI / 2;
    auraInner.position.y = 0.07;
    group.add(auraInner);
    const shardMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.5 });
    const shards = [];
    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), shardMat);
      shard.scale.y = 1.8;
      group.add(shard);
      shards.push(shard);
    }
    const home = biome === 6 ? new THREE.Vector3(0, KINGDOM_Y, rect.minZ + 42) // Biome 7：守喺皇宮前面（天空王國嘅高度）
      : biome === TUNDRA ? new THREE.Vector3(0, KINGDOM_Y, rect.minZ + 18) // ❄️ 雪原：守喺最尾（同王國一樣高）
      : biome === GODFALL ? new THREE.Vector3(GODFALL_GATE.x, 0, rect.minZ + 22) // ⚔️ Issue #38：光之王座前面（閘喺南邊）
      : biome === STARFALL ? new THREE.Vector3(STARFALL_GATE.x, 0, rect.maxZ - 22) // 🌠 Issue #38：月牙石拱前面（閘喺北邊）
      : new THREE.Vector3(0, 0, biome === 5 ? rect.maxZ - 8 : rect.minZ + 4);
    group.position.copy(home);
    if (biome === 6) group.scale.setScalar(3); // 小朋友：最後個生態區嘅 Boss 要大隻啲（Enchanted Royal Guardian，大約 10 米高）
    if (biome === TUNDRA) group.scale.setScalar(2.4); // ❄️ Ice Mammoth／🦍 Yeti：大約 11–12 米高（rig 本身已經好大隻）
    if (biome === GODFALL || biome === STARFALL) group.scale.setScalar(2.6); // ⚔️🌠 好大隻（大約 12–13 米高）
    scene.add(group);
    return { biome, info, rect, group, rig, label, stars, home, aura, auraInner, auraMat, auraColor: new THREE.Color(color), shards, mode: 'guard', stun: 0, grace: 0, runPhase: 0, angry: 0 };
  });
}

export function bossSpeed(boss) {
  return walkSpeed(boss.info.speed * boost.bossSpeed); // Troll Frenzy：×1,000,000
}

// 手腳動畫：moving 0 = 企定，1 = 全速跑
export function animateRig(b, dt, time, moving) {
  const { rig } = b;
  b.runPhase += dt * (4 + 8 * moving);
  const swing = Math.sin(b.runPhase) * 0.9 * moving;
  rig.legs[0].rotation.x = swing;
  rig.legs[1].rotation.x = -swing;
  rig.arms[0].rotation.x = -swing + Math.sin(time * 1.5) * 0.05;
  rig.arms[1].rotation.x = swing * 0.6 - 0.2;
  rig.root.position.y = Math.abs(Math.sin(b.runPhase)) * 0.12 * moving;
  rig.root.rotation.x = -0.12 * moving; // 跑嗰陣向前傾
  rig.torso.scale.y = 1 + Math.sin(time * 2) * 0.015; // 呼吸
  if (rig.g.userData.extra) rig.g.userData.extra(time, moving, b); // bossModels.js：moving > 0.8 = 追緊 → 出招
}

// mode：guard（守住）→ chase（追）→ stunned（暈）／ return（返屋企）
// 回傳捉到玩家嗰個 Boss（冇就 null）
let lastTroll = 1;
export function updateBosses(bosses, dt, time, player) {
  let caught = null;
  // Troll Frenzy 開始／完：Boss 頭頂個牌跟住變
  if (boost.bossSpeed !== lastTroll) {
    lastTroll = boost.bossSpeed;
    for (const b of bosses) {
      const troll = boost.bossSpeed > 1;
      b.label.userData.setLines([
        { text: `${troll ? '🤡 TROLL ' : ''}BOSS: ${b.info.name}`, color: troll ? '#ff9100' : '#ff5252' },
        { text: `${short((b.info.speed * boost.bossSpeed))} Speed`, color: '#ffeb3b' },
      ]);
    }
  }
  for (const b of bosses) {
    if (b.biome === TUNDRA && !!state.yetiFreed !== !!b.rig.yeti) swapTundraRig(b); // 🦍 Issue #38
    const pos = b.group.position;
    const celestialBoss = b.biome === GODFALL || b.biome === STARFALL; // ⚔️🌠 Issue #38：生態區唔喺通道（Hub 西面）
    if (celestialBoss) {
      b.group.visible = celestial.open; // 未解鎖：收埋（Hub 唔好望到佢個頭）
      if (!celestial.open) continue;
    }
    const inBiome = celestialBoss ? inRectXZ(b.rect, player.x, player.z) : player.z <= b.rect.maxZ && player.z >= b.rect.minZ;
    const dist = Math.hypot(player.x - pos.x, player.z - pos.z);
    b.grace = Math.max(0, b.grace - dt);
    // 光環同碎片動畫：追緊你就變紅、變大、轉快啲
    b.angry += ((b.mode === 'chase' ? 1 : 0) - b.angry) * Math.min(1, dt * 4);
    const pulse = 1 + Math.sin(time * 4) * 0.08;
    b.aura.scale.setScalar((1 + b.angry * 0.5) * pulse);
    b.aura.rotation.z = time * 0.5;
    b.auraInner.rotation.z = -time * (1 + b.angry * 3);
    b.auraMat.color.copy(b.auraColor).lerp(RED, b.angry);
    b.auraMat.opacity = 0.45 + b.angry * 0.3;
    b.shards.forEach((shard, i) => {
      const a = time * (1.2 + b.angry * 2.5) + (i / b.shards.length) * Math.PI * 2;
      const r = 1.6 + b.angry * 0.4;
      shard.position.set(Math.cos(a) * r, 1.6 + Math.sin(time * 2 + i) * 0.6, Math.sin(a) * r);
      shard.rotation.y = time * 3;
    });
    b.rig.g.scale.setScalar(1.1 * (1 + b.angry * 0.12)); // 嬲起上嚟大隻啲

    if (b.mode === 'stunned') {
      b.stun -= dt;
      b.stars.visible = true;
      b.stars.rotation.y = time * 4;
      b.rig.root.rotation.z = Math.sin(time * 6) * 0.15;
      animateRig(b, dt, time, 0);
      if (b.stun <= 0) {
        b.mode = 'return';
        b.stars.visible = false;
        b.rig.root.rotation.z = 0;
      }
      continue;
    }

    // 只追借咗佢動物嘅玩家；走出佢個生態區都照追（小朋友 2026-10-11），追到 Hub 門口為止
    // ⚔️🌠 Godfall／Starfall Boss：淨係睇寵物號碼 11／12（寵物號碼 9 係 🤠 Tame／🎃 Halloween，唔關 Starfall 事）
    const carryingMine = player.carryingBiome != null && (celestialBoss ? player.carryingBiome === petBiomeOf(b.biome) : mapBiomeOf(player.carryingBiome) === b.biome); // ❄️ 雪原寵物係 biome 10
    // ❄️ 雪原 Boss：同其他 Boss 一樣，追你穿過王國、閘門、條橋，一路追到 Hub 門口（小朋友 2026-11-29）
    const wantsToChase = b.grace <= 0 && carryingMine && (inBiome || b.mode === 'chase');
    if (wantsToChase) b.mode = 'chase';
    else if (b.mode === 'chase') b.mode = 'return';

    let target = null;
    let speed = bossSpeed(b);
    if (b.mode === 'chase') target = player;
    else if (b.mode === 'return') {
      target = b.home;
      speed = Math.min(speed, 15); // 行返屋企（可能要經過幾個生態區）
    }

    let moving = 0;
    if (target) {
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const step = Math.min(d, speed * dt);
        pos.x += (dx / d) * step;
        pos.z += (dz / d) * step;
        b.group.rotation.y = Math.atan2(-dx, -dz);
        moving = b.mode === 'chase' ? 1 : 0.6;
      }
      // 留喺生態區通道入面：可以向 Hub 方向追出去，但唔可以入 Hub（Hub 係安全區）
      // Biome 7（天空王國）：王國入面可以行闊啲；追你嘅時候都會經閘門、條橋追出去（小朋友：佢唔好卡喺牆）
      // ❄️ 雪原 Boss：雪原 → 王國 → 閘門個窿 → 條橋 → 山 → 通道（同王國 Boss 一樣行法）
      if (celestialBoss) { // ⚔️🌠 生態區 → 閘口 → 🌗 大道 → 追到 Hub 西閘為止（Hub 係安全區）
        clampCelestial(b, pos);
        if (b.mode === 'return' && d < 0.3) b.mode = 'guard';
        animateRig(b, dt, time, moving);
        if (b.mode === 'chase' && dist < CATCH_DISTANCE * b.group.scale.x && (player.feetY ?? 0) - b.group.position.y < 1.5 && !caught) caught = b;
        continue;
      }
      const sky = b.biome === 6 || b.biome === TUNDRA;
      const inKingdom = sky && pos.z < KINGDOM_RECT.maxZ - 1;
      const inSnow = b.biome === TUNDRA && pos.z < b.rect.maxZ;
      const limitX = inSnow ? (b.rect.maxX - b.rect.minX) / 2 - 3 : inKingdom ? (KINGDOM_RECT.maxX - KINGDOM_RECT.minX) / 2 - 2 : (STEM.maxX - STEM.minX) / 2 - 1;
      if (sky && !inKingdom && Math.abs(pos.x) > 2.4 && pos.z < KINGDOM_RECT.maxZ + 8) pos.x = THREE.MathUtils.clamp(pos.x, -2.4, 2.4); // 經閘門個窿出去
      pos.x = THREE.MathUtils.clamp(pos.x, -limitX, limitX);
      pos.z = THREE.MathUtils.clamp(pos.z, b.rect.minZ + 1, STEM.maxZ - 1);
      if (sky) pos.y = groundAt(pos.x, pos.z, pos.y + 0.5); // 跟住地面高度（王國、雪原、橋、樓梯）
      if (b.mode === 'return' && d < 0.3) b.mode = 'guard';
    } else if (inBiome) {
      // 守住：望住玩家
      b.group.rotation.y = Math.atan2(-(player.x - pos.x), -(player.z - pos.z));
    }
    animateRig(b, dt, time, moving);

    // Boss 唔識跳：你企喺高處佢捉你唔到
    if (b.mode === 'chase' && dist < CATCH_DISTANCE * b.group.scale.x && (player.feetY ?? 0) - b.group.position.y < 1.5 && !caught) caught = b;
  }
  return caught;
}

// ⚔️🌠 Godfall／Starfall Boss 可以行嘅範圍：自己個生態區、閘口、大道（唔入 Hub）
function clampCelestial(b, pos) {
  const R = b.rect;
  const god = b.biome === GODFALL;
  const gate = god ? GODFALL_GATE : STARFALL_GATE;
  const Q = CROSSROADS;
  const inOwn = god ? pos.z < R.maxZ - 1.5 : pos.z > R.minZ + 1.5;
  if (inOwn) {
    pos.x = THREE.MathUtils.clamp(pos.x, R.minX + 3, R.maxX - 3);
    pos.z = THREE.MathUtils.clamp(pos.z, R.minZ + 3, R.maxZ - 3);
    // 近閘口嗰條牆：淨係可以經閘口出去
    if (god ? pos.z > R.maxZ - 8 : pos.z < R.minZ + 8) pos.x = THREE.MathUtils.clamp(pos.x, gate.x - (gate.halfW - 1.5), gate.x + (gate.halfW - 1.5));
  } else {
    pos.x = THREE.MathUtils.clamp(pos.x, Q.minX + 3, Q.maxX - 2);
    pos.z = THREE.MathUtils.clamp(pos.z, Q.minZ - 2, Q.maxZ + 2);
    if (pos.z < Q.minZ + 1.5 || pos.z > Q.maxZ - 1.5) pos.x = THREE.MathUtils.clamp(pos.x, gate.x - (gate.halfW - 1.5), gate.x + (gate.halfW - 1.5));
  }
  pos.y = 0;
}

export function stunBoss(boss, seconds) {
  boss.mode = 'stunned';
  boss.stun = seconds;
}

// 冇咗動物就返屋企，幾秒內唔會再追
export function sendBossHome(boss) {
  boss.mode = 'return';
  boss.grace = 3;
}

export function resetBosses(bosses) {
  for (const b of bosses) {
    b.group.position.copy(b.home);
    b.mode = 'guard';
    b.stars.visible = false;
  }
}
