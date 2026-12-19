// 🐉 Issue #41 Dragon update（小朋友 14:35：「if its just 4 normal biomes its not fun at all ... add the 500k stuff aswell」）
// Frostway 額外玩法（全部原創，唔抄其他遊戲）：
//   ⛏️ Rimehollow Mine（Hearthglow Hamlet 下面）：
//      - 入口喺 Hamlet 西邊石壁；🦡 Old Burrowby 話部升降機啲齒輪結晒冰 → 去 🪖 Clockwork Toyworks 扭 3 條 Jammed Crank Key 先開
//      - 3 層洞（MINE_ROOMS，各自一個圓形洞穴，好遠嘅北面 z -1700）：牆上嵌滿水晶，發光冰礦（E／click 打爆）→ ❄️ Rime Shards
//      - 梯（第 1 ↔ 2 層）+ 升降機（全部層）；升降機每 30 分鐘（真鐘 :00／:30）壞一次，要用 ❄️ 修
//      - 🦡 Old Burrowby's Exchange（第 1 層）：Snowglobe Shard（一定變 SNOWGLOBE）、其他 Shard、🔔、$
//   👹 Hexed monsters：4 區嘅雪地有 Hexed Bauble／Snarl-light／Snowgrump 行嚟行去，見到你就追，撞到你就推你返去閘口；
//      E／click 打（Bonk）佢哋 → 🔔 Hex Ornaments
//   🎁 Frostway Crate（大道）：3,000 🔔 開一個 → 6 隻寵物之一；🌟 一世人儲夠 500,000 🔔（使咗都計）→ 🐉 Solstice Leviathan
//   🧭 大道路線牌 + 地上 ①②③④（建議次序，跟 Boss Speed）
// 數值：src/data/frostwayExtras.js；模型：src/xmasExtraModels.js
// 用法（main.js）：const fx = createFrostwayExtras({ scene, camera, player, popup, announce, play, travel, flash, getCarrying, renderHotbar })
//   每格 fx.update(dt, time, pos)；E：fx.interaction(pos)；click：fx.click(pos)；測試 game.xmasBiomes.mine/monsters/crate…（main.js）
import * as THREE from 'three';
import { state, save } from './state.js';
import { addGear, gearInfo } from './data/gears.js';
import { findAnimal, itemMoney, randomKg } from './data/animals.js';
import { INDEX_NEW_SPECIES_REWARD } from './data/balance.js';
import { short } from './format.js';
import { makeSign, makeLabel, THEMES } from './signs.js';
import { addSounds } from './sound.js';
import { addCollider, isWalkable, bakeStatic, xmasWorld } from './world.js';
import { extraPanels, openPanel } from './hud.js';
import { XMAS_ZONES, FROSTWAY, XMAS_ARRIVE, inXmasWorld, xmasZoneAt, zoneZ } from './data/xmasBiomes.js';
import { MINE_ROOMS, inXmasMine, mineFloorAt } from './data/xmasBiomes.js';
import * as X from './data/frostwayExtras.js';
import { MONSTER_MODELS, CRATE_MODELS, buildMinerNpc, buildMineElevator } from './xmasExtraModels.js';

const PI = Math.PI;
const V = new THREE.Vector3();

addSounds({
  oreHit: (t, { tone, noise }) => {
    noise(t, 0.1, { vol: 0.35, freq: 3000, q: 1.5, type: 'bandpass' });
    tone(1200 + Math.random() * 400, t, 0.12, { type: 'triangle', vol: 0.12, slide: 0.7 });
  },
  oreBreak: (t, { arp, noise }) => {
    noise(t, 0.35, { vol: 0.35, freq: 2400, q: 0.8, type: 'bandpass' });
    arp(t + 0.05, [1047, 1319, 1568], 0.06, { type: 'triangle', vol: 0.14 });
  },
  bonk: (t, { tone, noise }) => {
    tone(220, t, 0.14, { type: 'square', vol: 0.18, slide: 0.5 });
    noise(t, 0.08, { vol: 0.3, freq: 900 });
  },
  monsterPop: (t, { arp, noise }) => {
    noise(t, 0.25, { vol: 0.3, freq: 1800, q: 1, type: 'bandpass' });
    arp(t + 0.05, [784, 988, 1175, 1568], 0.05, { type: 'triangle', vol: 0.15 });
  },
  crank: (t, { tone, noise }) => {
    for (let i = 0; i < 6; i++) noise(t + i * 0.09, 0.04, { vol: 0.25, freq: 2200, q: 2, type: 'bandpass' });
    tone(330, t + 0.55, 0.3, { type: 'triangle', vol: 0.15 });
  },
  elevator: (t, { tone, noise }) => {
    noise(t, 1.4, { vol: 0.2, freq: 300 });
    tone(110, t, 1.4, { type: 'sawtooth', vol: 0.06, slide: 1.2 });
  },
});

const glowM = (c, k = 1.6, extra = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3, ...extra });
const matC = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...extra });
const ringMat = (c, o = 0.55) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
const randIn = ([a, b]) => Math.round(a + Math.random() * (b - a));
// 一個好細嘅固定隨機
function rng(seed) {
  let h = seed >>> 0 || 1;
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
}

// ---- 位置 ----
const HAMLET = XMAS_ZONES[2];
const TOY = XMAS_ZONES[0];
// 礦洞入口：Hamlet 西邊（閘口入去 36 米），門口向東（+x）
export const MINE_DOOR = { x: HAMLET.gate.x - 43, z: zoneZ(HAMLET, 36) };
const BURROWBY_OUT = { x: MINE_DOOR.x + 2.6, z: MINE_DOOR.z + 4.2 };
// 🪖 Toyworks 3 條 Jammed Crank Key（兩邊，唔擋障礙物行嘅路）
export const CRANKS = [
  { x: TOY.gate.x + 42, z: zoneZ(TOY, 30) },
  { x: TOY.gate.x - 42, z: zoneZ(TOY, 70) },
  { x: TOY.gate.x + 42, z: zoneZ(TOY, 110) },
];
// 🎁 Crate 攤位 + 🧭 路線牌（大道西頭，到達位置附近）
const CRATE_SPOT = { x: XMAS_ARRIVE.x + 16, z: FROSTWAY.maxZ - 3.2 };
const ROUTE_SPOT = { x: XMAS_ARRIVE.x + 13, z: FROSTWAY.minZ + 2.2 };

export function createFrostwayExtras({ scene, camera, player, popup, announce, play, travel, flash, getCarrying, renderHotbar }) {
  const S = (state.frostway ??= {});
  S.rime ??= 0;
  S.hex ??= 0;
  S.hexLife ??= 0;
  S.cranks ??= [];
  S.crates ??= 0;
  const root = new THREE.Group();
  scene.add(root);
  const updates = [];

  // =============== 🧭 路線 ===============
  {
    const sign = makeSign([
      { text: '🧭 FROSTWAY ROUTE', size: 0.3, color: '#fff59d' },
      { text: '① 🪖 Clockwork Toyworks', size: 0.2 },
      { text: '② 🍭 Gumdrop Grove', size: 0.2 },
      { text: '③ 🏡 Hearthglow Hamlet  ⛏️ Mine', size: 0.2 },
      { text: '④ 🏰 Frostspire Citadel  🐉 Dragon', size: 0.2 },
    ], 4.4, 3.0, THEMES.blue);
    sign.position.set(ROUTE_SPOT.x, 2.9, ROUTE_SPOT.z);
    root.add(sign);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.4, 0.25), matC(0x5d4037));
    post.position.set(ROUTE_SPOT.x, 0.7, ROUTE_SPOT.z - 0.05);
    root.add(post);
    // 每道閘前面：地上一個發光圈 + 大號碼
    XMAS_ZONES.forEach((zn, i) => {
      const z = zn.north ? zn.gate.z + 4.5 : zn.gate.z - 4.5;
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 40), ringMat([0xff5252, 0xff80ab, 0xffb74d, 0x4fc3f7][i], 0.7));
      ring.rotation.x = -PI / 2;
      ring.position.set(zn.gate.x, 0.06, z);
      root.add(ring);
      const lbl = makeLabel([{ text: ['①', '②', '③', '④'][i], color: '#ffffff' }, { text: ['START HERE', 'NEXT', 'THEN', 'FINAL: 🐉'][i], color: '#fff59d' }], 1.4);
      lbl.position.set(zn.gate.x, 2.6, z);
      root.add(lbl);
      updates.push((t) => (ring.material.opacity = 0.45 + 0.3 * Math.abs(Math.sin(t * 2 + i))));
    });
  }

  // =============== 🪖 Jammed Crank Keys ===============
  const crankObjs = CRANKS.map((c, i) => {
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    root.add(g);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.0, 8), matC(0x6d4c41));
    base.position.y = 0.5;
    g.add(base);
    const key = new THREE.Group();
    key.position.y = 1.6;
    g.add(key);
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.8, roughness: 0.3, emissive: 0x3a2a00, emissiveIntensity: 0.3 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 8), brass);
    shaft.position.y = 0.4;
    key.add(shaft);
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 18), brass);
      loop.position.set(s * 0.45, 1.25, 0);
      key.add(loop);
    }
    const ice = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), new THREE.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.7, roughness: 0.1, flatShading: true }));
    ice.position.y = 1.3;
    ice.scale.set(1.5, 1.2, 1.1);
    g.add(ice);
    const lbl = makeLabel([{ text: `🔑 Jammed Crank ${i + 1}/${X.MINE_CRANKS}`, color: '#ffe082' }], 1);
    lbl.position.y = 3.6;
    g.add(lbl);
    addCollider(c.x, c.z, 1.3);
    return { ...c, g, key, ice, lbl, spin: 0 };
  });
  const crankDone = (i) => S.cranks.includes(i);
  const mineOpen = () => S.cranks.length >= X.MINE_CRANKS || !!S.mineOpen;
  function windCrank(i) {
    if (crankDone(i)) return;
    S.cranks.push(i);
    if (S.cranks.length >= X.MINE_CRANKS) S.mineOpen = true;
    save();
    play('crank');
    crankObjs[i].spin = 2.5;
    if (mineOpen()) {
      flash?.();
      announce('⛏️ All 3 cranks wound! The Rimehollow Mine in 🏡 Hearthglow Hamlet is OPEN!');
    } else popup(`🔑 Crank wound! ${X.MINE_CRANKS - S.cranks.length} more to go.`);
  }
  updates.push((t, dt) => {
    for (const [i, c] of crankObjs.entries()) {
      const done = crankDone(i);
      c.ice.visible = !done;
      if (c.spin > 0) c.spin -= dt;
      c.key.rotation.y += dt * (c.spin > 0 ? 9 : done ? 1.2 : 0);
      c.lbl.visible = !done;
    }
  });

  // =============== ⛏️ 礦洞入口（Hamlet）===============
  const door = new THREE.Group();
  door.position.set(MINE_DOOR.x, 0, MINE_DOOR.z);
  door.rotation.y = -PI / 2; // 門面向 +x
  root.add(door);
  {
    const rock = matC(0x6f7b8c, { flatShading: true, roughness: 0.95 });
    const snow = matC(0xf4f8ff);
    const wood = matC(0x7a5233);
    const r = rng(41);
    for (let i = 0; i < 12; i++) {
      const a = (i / 11) * PI;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + r() * 0.9, 0), rock);
      m.position.set(Math.cos(a) * 3.6, Math.sin(a) * 4.1, 0.3 + r() * 0.6);
      m.rotation.set(r() * 3, r() * 3, 0);
      door.add(m);
    }
    const capS = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 6, 0, PI * 2, 0, PI / 2), snow);
    capS.position.set(0, 4.6, 0.6);
    capS.scale.set(1.6, 0.5, 0.8);
    door.add(capS);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24, 0, PI), new THREE.MeshBasicMaterial({ color: 0x06080d }));
    hole.position.set(0, 0.02, 0.05);
    door.add(hole);
    const holeBox = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.2), new THREE.MeshBasicMaterial({ color: 0x06080d }));
    holeBox.position.set(0, 0.6, 0.04);
    door.add(holeBox);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, 0.35), wood);
      post.position.set(s * 2.0, 1.7, 0.3);
      door.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.4, 0.4), wood);
    beam.position.set(0, 3.5, 0.3);
    door.add(beam);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), glowM(0xffc36b, 2.2));
    lamp.position.set(1.6, 3.0, 0.7);
    door.add(lamp);
    // 封門木板（未開）
    const boards = new THREE.Group();
    door.add(boards);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 0.12), wood);
      b.position.set(0, 0.6 + i * 0.75, 0.5);
      b.rotation.z = (i % 2 ? 1 : -1) * 0.12;
      boards.add(b);
    }
    const sign = makeSign([{ text: '⛏️ RIMEHOLLOW MINE', size: 0.3, color: '#fff3c4' }, { text: 'Ice ore → ❄️ Rime Shards', size: 0.18 }], 3.6, 1.2, THEMES.wood);
    sign.position.set(0, 4.25, 0.8);
    door.add(sign);
    updates.push(() => (boards.visible = !mineOpen()));
    for (const s of [-1, 1]) addCollider(MINE_DOOR.x - 0.3, MINE_DOOR.z + s * 3.2, 1.5);
  }
  // 🦡 Old Burrowby（外面：門口隔籬；開咗礦就落咗去第 1 層開舖）
  let burrowbyOut = null;
  let burrowbyIn = null;
  try {
    burrowbyOut = buildMinerNpc();
    burrowbyOut.position.set(BURROWBY_OUT.x, 0, BURROWBY_OUT.z);
    burrowbyOut.rotation.y = -PI / 2;
    root.add(burrowbyOut);
    addCollider(BURROWBY_OUT.x, BURROWBY_OUT.z, 0.8);
  } catch (e) {
    console.warn('burrowby', e);
  }
  const burrowbyName = makeLabel([{ text: '🦡 Old Burrowby', color: '#ffe082' }, { text: 'Mine keeper', color: '#ffffff' }], 1);
  burrowbyName.position.set(BURROWBY_OUT.x, 2.6, BURROWBY_OUT.z);
  root.add(burrowbyName);

  // =============== ⛏️ 礦洞（3 層）===============
  const mineRoot = new THREE.Group();
  scene.add(mineRoot);
  const FLOOR_COL = [
    { rock: 0x3a4a63, crystal: 0x7fd6ff, ore: 0x9fe6ff, floor: 0x2b3446, name: 'Frost Tunnels' },
    { rock: 0x34304f, crystal: 0xb388ff, ore: 0x64ffda, floor: 0x27233a, name: 'Glimmer Caverns' },
    { rock: 0x3e2a2a, crystal: 0xffb74d, ore: 0xffd54f, floor: 0x2a1c1c, name: 'Ember-Ice Depths' },
  ];
  const oreGeo = new THREE.OctahedronGeometry(1, 0);
  const ores = [];
  const elevators = [];
  MINE_ROOMS.forEach((room, f) => {
    const C = FLOOR_COL[f];
    const stat = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.CircleGeometry(room.r + 2, 40), matC(C.floor, { roughness: 0.95, emissive: C.floor, emissiveIntensity: 0.5 }));
    floor.rotation.x = -PI / 2;
    floor.position.set(room.x, 0.01, room.z);
    floor.receiveShadow = true;
    stat.add(floor);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(room.r + 1, room.r + 3, 11, 36, 1, true), matC(C.rock, { flatShading: true, side: THREE.BackSide, emissive: C.rock, emissiveIntensity: 0.55 }));
    wall.position.set(room.x, 5.5, room.z);
    stat.add(wall);
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(room.r + 2, 36), matC(0x10131c, { side: THREE.DoubleSide }));
    ceil.rotation.x = PI / 2;
    ceil.position.set(room.x, 11, room.z);
    stat.add(ceil);
    // 牆上嵌滿水晶 + 石柱
    const r = rng(500 + f);
    const cm = glowM(C.crystal, 1.3, { flatShading: true });
    for (let i = 0; i < 46; i++) {
      const a = r() * PI * 2;
      const y = 0.6 + r() * 8;
      const cr = new THREE.Mesh(new THREE.ConeGeometry(0.25 + r() * 0.35, 0.9 + r() * 1.4, 5), cm);
      cr.position.set(room.x + Math.cos(a) * (room.r + 0.4), y, room.z + Math.sin(a) * (room.r + 0.4));
      cr.lookAt(room.x, y, room.z);
      cr.rotateX(PI / 2);
      stat.add(cr);
    }
    const stalM = matC(C.rock, { flatShading: true });
    for (let i = 0; i < 14; i++) {
      const a = r() * PI * 2;
      const d = 4 + r() * (room.r - 6);
      const st = new THREE.Mesh(new THREE.ConeGeometry(0.4 + r() * 0.6, 1.6 + r() * 2.4, 6), stalM);
      st.rotation.x = PI;
      st.position.set(room.x + Math.cos(a) * d, 11 - 1, room.z + Math.sin(a) * d);
      stat.add(st);
    }
    // 木支架（幾條拱）
    const wood = matC(0x6d4c41);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + 0.3;
      const bx = room.x + Math.cos(a) * (room.r - 0.6);
      const bz = room.z + Math.sin(a) * (room.r - 0.6);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 0.4), wood);
      post.position.set(bx, 3, bz);
      stat.add(post);
      const lampM = glowM(0xffc36b, 2);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), lampM);
      lamp.position.set(bx - Math.cos(a) * 0.4, 4.6, bz - Math.sin(a) * 0.4);
      stat.add(lamp);
    }
    // 層名牌
    const sign = makeSign([{ text: `⛏️ Floor ${f + 1}`, size: 0.32, color: '#fff3c4' }, { text: C.name, size: 0.2 }], 3.4, 1.2, THEMES.wood);
    sign.position.set(room.x, 4.5, room.z + room.r - 0.8);
    sign.rotation.y = PI;
    stat.add(sign);
    // 梯（第 1、2 層）
    if (f < 2) {
      const lx = room.x - room.r + 1.4;
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 7, 0.12), wood);
        rail.position.set(lx, 3.5, room.z + s * 0.5);
        stat.add(rail);
      }
      for (let k = 0; k < 12; k++) {
        const rung = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 1.0), wood);
        rung.position.set(lx, 0.4 + k * 0.55, room.z);
        stat.add(rung);
      }
      const ll = makeLabel([{ text: f === 0 ? '🪜 Ladder ↓ Floor 2' : '🪜 Ladder ↑ Floor 1', color: '#ffe082' }], 0.9);
      ll.position.set(lx + 0.6, 4.6, room.z);
      mineRoot.add(ll);
    }
    // 出口（第 1 層）
    if (f === 0) {
      const ex = makeLabel([{ text: '🪢 Rope up → Hearthglow Hamlet', color: '#b9f6ca' }], 1);
      ex.position.set(room.x, 3.2, room.z + room.r - 2.5);
      mineRoot.add(ex);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 10, 6), matC(0xc8a26b));
      rope.position.set(room.x + 1.6, 6, room.z + room.r - 2.2);
      stat.add(rope);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.1, 20), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.25 }));
      beam.position.set(room.x, 0.05, room.z + room.r - 2.5);
      mineRoot.add(beam);
    }
    bakeStatic(stat, mineRoot);
    // 冰礦
    const oreM = glowM(C.ore, 1.5, { flatShading: true, transparent: true, opacity: 0.95 });
    for (let i = 0; i < X.MINE_ORE_PER_FLOOR[f]; i++) {
      const a = (i / X.MINE_ORE_PER_FLOOR[f]) * PI * 2 + r() * 0.4;
      const d = 7 + r() * (room.r - 10);
      const g = new THREE.Group();
      g.position.set(room.x + Math.cos(a) * d, 0, room.z + Math.sin(a) * d);
      mineRoot.add(g);
      const rockB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), matC(C.rock, { flatShading: true }));
      rockB.position.y = 0.45;
      rockB.scale.set(1.3, 0.7, 1.1);
      g.add(rockB);
      const crystals = new THREE.Group();
      g.add(crystals);
      for (let k = 0; k < 5; k++) {
        const c = new THREE.Mesh(oreGeo, oreM);
        c.scale.set(0.28, 0.75 + r() * 0.5, 0.28);
        c.position.set((r() - 0.5) * 0.9, 1.0 + r() * 0.3, (r() - 0.5) * 0.9);
        c.rotation.set((r() - 0.5) * 0.7, r() * 3, (r() - 0.5) * 0.7);
        crystals.add(c);
      }
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.7, 28), ringMat(C.ore, 0.4));
      ring.rotation.x = -PI / 2;
      ring.position.y = 0.04;
      g.add(ring);
      addCollider(g.position.x, g.position.z, 0.9);
      ores.push({ f, g, crystals, ring, hits: 0, max: X.MINE_ORE_HITS[f], downUntil: 0, shake: 0 });
    }
    // 升降機
    let elev = null;
    try {
      elev = buildMineElevator();
      elev.position.set(room.x, 0, room.z - room.r + 3.2);
      mineRoot.add(elev);
    } catch (e) {
      console.warn('elevator', e);
    }
    const el = makeLabel([{ text: '🛗 Elevator', color: '#ffe082' }], 1);
    el.position.set(room.x, 5.2, room.z - room.r + 5.5);
    mineRoot.add(el);
    elevators.push({ f, g: elev, label: el, x: room.x, z: room.z - room.r + 5.6 });
    addCollider(room.x - 1.8, room.z - room.r + 3.2, 0.6);
    addCollider(room.x + 1.8, room.z - room.r + 3.2, 0.6);
  });
  // 🦡 Burrowby 喺第 1 層開舖
  const R0 = MINE_ROOMS[0];
  const SHOP = { x: R0.x + R0.r - 6, z: R0.z + 2 };
  try {
    burrowbyIn = buildMinerNpc();
    burrowbyIn.position.set(SHOP.x, 0, SHOP.z);
    burrowbyIn.rotation.y = PI / 2; // 望西（洞中間）
    mineRoot.add(burrowbyIn);
  } catch (e) {
    console.warn('burrowby in', e);
  }
  {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 3.2), matC(0x6d4c41));
    counter.position.set(SHOP.x - 1.3, 0.5, SHOP.z);
    mineRoot.add(counter);
    const sign = makeSign([{ text: "🦡 OLD BURROWBY'S EXCHANGE", size: 0.26, color: '#fff3c4' }, { text: '❄️ Rime Shards → goodies', size: 0.18 }], 3.6, 1.2, THEMES.wood);
    sign.position.set(SHOP.x + 0.4, 3.4, SHOP.z);
    sign.rotation.y = -PI / 2;
    mineRoot.add(sign);
    addCollider(SHOP.x - 1.3, SHOP.z, 1.6);
  }
  updates.push((t) => {
    burrowbyOut?.userData.animate?.(t, 0);
    burrowbyIn?.userData.animate?.(t, 0);
    if (burrowbyOut) burrowbyOut.visible = !mineOpen();
    burrowbyName.visible = !mineOpen();
  });

  // ---- 升降機壞咗？（每 30 分鐘一次，真鐘；修咗嗰段時間唔再壞）----
  const breakKey = () => Math.floor(Date.now() / (X.ELEVATOR_BREAK_MINUTES * 60000));
  const elevatorBroken = () => S.fixedKey !== breakKey();
  function rideElevator(from) {
    const to = (from + 1) % X.MINE_FLOORS;
    goFloor(to, 'elevator');
  }
  function repairElevator() {
    if (S.rime < X.ELEVATOR_REPAIR_RIME) return popup(`🔧 You need ${X.ELEVATOR_REPAIR_RIME} ❄️ Rime Shards to fix it (you have ${S.rime}). Mine some ice ore!`);
    S.rime -= X.ELEVATOR_REPAIR_RIME;
    S.fixedKey = breakKey();
    save();
    play('upgrade');
    announce('🔧 Elevator fixed! It works until the next :00 or :30.');
  }
  function goFloor(f, how) {
    const room = MINE_ROOMS[f];
    if (how === 'elevator') {
      play('elevator');
      travel(room.x, room.z - room.r + 8, PI, `🛗 Floor ${f + 1}: ${FLOOR_COL[f].name}`);
    } else if (how === 'ladder') travel(room.x - room.r + 4, room.z, -PI / 2, `🪜 Floor ${f + 1}: ${FLOOR_COL[f].name}`);
    else travel(room.x, room.z + room.r - 6, 0, `⛏️ Rimehollow Mine · Floor ${f + 1}`);
  }
  function enterMine() {
    if (!mineOpen()) {
      play('wrong');
      return announce('🦡 "The lift gears are frozen solid! Go wind the 3 Jammed Crank Keys in the 🪖 Clockwork Toyworks!"');
    }
    if (getCarrying()) return popup('🐾 Bring your animal to the Hub first!');
    goFloor(0, 'door');
    if (!S.mineSeen) {
      S.mineSeen = true;
      save();
      setTimeout(() => announce('⛏️ Smash glowing ice ore (E / click) for ❄️ Rime Shards! Trade them with 🦡 Old Burrowby.'), 2200);
    }
  }
  function leaveMine() {
    travel(MINE_DOOR.x + 4, MINE_DOOR.z, -PI / 2, '🏡 Hearthglow Hamlet');
  }
  function hitOre(o) {
    if (performance.now() < o.downUntil) return;
    o.hits += 1;
    o.shake = 0.25;
    play('oreHit');
    if (o.hits < o.max) return popup(`⛏️ Crack! ${o.max - o.hits} more`);
    const n = randIn(X.MINE_ORE_RIME[o.f]);
    S.rime += n;
    save();
    play('oreBreak');
    popup(`❄️ +${n} Rime Shards (you have ${S.rime})`);
    o.hits = 0;
    o.downUntil = performance.now() + X.MINE_ORE_RESPAWN * 1000;
  }
  updates.push((t, dt) => {
    const now = performance.now();
    for (const o of ores) {
      const up = now >= o.downUntil;
      o.crystals.visible = up;
      o.ring.visible = up;
      if (o.shake > 0) o.shake -= dt;
      o.crystals.position.x = o.shake > 0 ? Math.sin(t * 60) * 0.08 : 0;
      o.crystals.rotation.y = t * 0.3;
    }
    const broken = elevatorBroken();
    for (const e of elevators) {
      e.g?.userData.setBroken?.(broken ? 1 : 0);
      e.g?.userData.animate?.(t);
    }
  });

  // =============== 🎁 Frostway Crate 攤位 ===============
  {
    const g = new THREE.Group();
    g.position.set(CRATE_SPOT.x, 0, CRATE_SPOT.z);
    g.rotation.y = PI; // 面向北（大道中間）
    root.add(g);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.5, 8), matC(0xdfe9f5));
    pod.position.y = 0.25;
    g.add(pod);
    const crate = new THREE.Group();
    crate.position.y = 1.55;
    g.add(crate);
    const wood = matC(0x5c3b23);
    const band = new THREE.MeshStandardMaterial({ color: 0x9fdcff, metalness: 0.5, roughness: 0.2, emissive: 0x2a7fc0, emissiveIntensity: 0.5 });
    crate.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), wood));
    for (const y of [-0.8, 0.8]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.18, 2.06), band);
      b.position.y = y;
      crate.add(b);
    }
    const flake = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glowM(0xbfe9ff, 2.2));
    flake.position.y = 1.5;
    crate.add(flake);
    const sign = makeSign([{ text: '🎁 FROSTWAY CRATE', size: 0.3, color: '#ffffff' }, { text: `${X.CRATE_COST.toLocaleString('en-US')} 🔔 · press E`, size: 0.2 }], 3.4, 1.2, THEMES.ice);
    sign.position.set(0, 3.9, 0);
    g.add(sign);
    addCollider(CRATE_SPOT.x, CRATE_SPOT.z, 2.1);
    updates.push((t) => {
      crate.rotation.y = Math.sin(t * 0.8) * 0.15;
      flake.rotation.y = t * 1.5;
      flake.position.y = 1.5 + Math.sin(t * 2) * 0.1;
    });
  }
  function givePet(name) {
    const info = findAnimal(name);
    if (!info) return null;
    const pet = { name, biome: info.biome, rarity: info.rarity, onPlot: false, kg: randomKg(info) };
    itemMoney(pet);
    state.pets.push(pet);
    state.indexFound ??= [];
    let reward = 0;
    if (!state.indexFound.includes(name)) {
      state.indexFound.push(name);
      reward = INDEX_NEW_SPECIES_REWARD[info.biome] || 0;
      state.money += reward;
    }
    return { pet, reward };
  }
  function rollCrate() {
    let roll = Math.random() * X.CRATE_PETS.reduce((a, p) => a + p.chance, 0);
    return X.CRATE_PETS.find((p) => (roll -= p.chance) < 0) || X.CRATE_PETS[0];
  }
  function openCrates(n = 1) {
    if (S.hex < X.CRATE_COST * n) return popup(`🔔 You need ${(X.CRATE_COST * n - S.hex).toLocaleString('en-US')} more Hex Ornaments. Bonk 👹 hexed monsters in the Christmas biomes!`);
    S.hex -= X.CRATE_COST * n;
    S.crates += n;
    const got = [];
    for (let i = 0; i < n; i++) {
      const p = rollCrate();
      givePet(p.name);
      got.push(p);
    }
    save();
    renderHotbar?.();
    const best = got.reduce((a, b) => (X.CRATE_PETS.indexOf(b) > X.CRATE_PETS.indexOf(a) ? b : a));
    play(best.rarity === 'Eternal' ? 'drumroll' : 'magic');
    flash?.();
    announce(`🎁 ${n > 1 ? `${n} crates: best ` : ''}${best.rarity.toUpperCase()} ${best.emoji} ${best.name}!`);
    if (n > 1) popup(got.map((p) => p.emoji).join(' '));
    return got.map((p) => p.name);
  }
  // 🔔 加 Hex（一世人總數一齊加）→ 500,000 里程碑
  function addHex(n) {
    S.hex += n;
    S.hexLife += n;
    if (S.hexLife >= X.MILESTONE_HEX && !S.milestone) {
      S.milestone = true;
      givePet(X.MILESTONE_PET.name);
      renderHotbar?.();
      setTimeout(() => {
        play('drumroll');
        flash?.();
        announce(`🌟🐉 500,000 HEX ORNAMENTS! The ${X.MILESTONE_PET.name} is yours! 🐉🌟`);
      }, 600);
    }
    save();
  }

  // =============== 👹 Hexed monsters ===============
  const KIND_OF = [['hexBauble'], ['snarlLight'], ['snowgrump'], ['hexBauble', 'snarlLight', 'snowgrump']];
  const NAME_OF = { hexBauble: 'Hexed Bauble', snarlLight: 'Snarl-light', snowgrump: 'Snowgrump' };
  const monsters = [];
  XMAS_ZONES.forEach((zn, zi) => {
    for (let i = 0; i < X.MONSTERS_PER_BIOME; i++) {
      const kind = KIND_OF[zi][i % KIND_OF[zi].length];
      let g;
      try {
        g = MONSTER_MODELS[kind]();
      } catch (e) {
        console.warn('monster', kind, e);
        g = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), glowM(0x9c27b0));
        g.userData = {};
      }
      const holder = new THREE.Group();
      holder.add(g);
      const lbl = makeLabel([{ text: `👹 ${NAME_OF[kind]}`, color: '#ff8a80' }], 0.8);
      lbl.position.y = (g.userData.height || 1.4) + 0.6;
      holder.add(lbl);
      root.add(holder);
      const m = { zi, zn, kind, g, holder, lbl, hp: X.MONSTER_HP[zi], state: 'idle', stateT: 0, target: new THREE.Vector3(), wait: 0, deadUntil: 0, hitCd: 0 };
      placeMonster(m);
      monsters.push(m);
    }
  });
  function placeMonster(m) {
    const zn = m.zn;
    m.holder.position.set(zn.gate.x + (Math.random() * 2 - 1) * 34, 0, zoneZ(zn, 20 + Math.random() * 95));
    m.home = m.holder.position.clone();
    m.target.copy(m.home);
    m.hp = X.MONSTER_HP[m.zi];
    m.state = 'idle';
  }
  let knock = null; // { dx, dz, t }
  let knockCd = 0;
  function bonk(m) {
    if (m.state === 'dead') return;
    m.hp -= 1;
    m.state = 'hit';
    m.stateT = 0.3;
    play('bonk');
    // 推開少少
    const dx = m.holder.position.x - camera.position.x;
    const dz = m.holder.position.z - camera.position.z;
    const d = Math.hypot(dx, dz) || 1;
    m.holder.position.x += (dx / d) * 1.2;
    m.holder.position.z += (dz / d) * 1.2;
    if (m.hp > 0) return popup(`💥 BONK! ${m.hp} more`);
    m.state = 'dead';
    m.stateT = 1.0;
    m.deadUntil = performance.now() + X.MONSTER_RESPAWN * 1000;
    const n = randIn(X.MONSTER_DROP[m.zi]);
    addHex(n);
    play('monsterPop');
    popup(`🔔 +${n} Hex Ornaments (${S.hex.toLocaleString('en-US')})`);
  }
  function updateMonsters(dt, t, pos) {
    const zn = inXmasWorld(pos.x, pos.z) ? xmasZoneAt(pos.x, pos.z) : null;
    knockCd = Math.max(0, knockCd - dt);
    const now = performance.now();
    for (const m of monsters) {
      const near = Math.hypot(m.holder.position.x - pos.x, m.holder.position.z - pos.z);
      const active = xmasWorld.open && (m.zn === zn || near < 70);
      m.holder.visible = active && (m.state !== 'dead' || m.stateT > 0);
      if (!active) continue;
      if (m.state === 'dead') {
        m.stateT -= dt;
        m.g.userData.animate?.(t, 0, 'dead');
        if (now >= m.deadUntil) placeMonster(m);
        continue;
      }
      let moving = 0;
      const p = m.holder.position;
      if (m.state === 'hit') {
        m.stateT -= dt;
        if (m.stateT <= 0) m.state = 'idle';
      } else {
        const chase = m.zn === zn && near < X.MONSTER_SEE;
        m.state = chase ? 'chase' : 'idle';
        const tgt = chase ? V.set(pos.x, 0, pos.z) : m.target;
        const dx = tgt.x - p.x;
        const dz = tgt.z - p.z;
        const d = Math.hypot(dx, dz);
        const sp = chase ? X.MONSTER_SPEED[m.zi] : 1.6;
        if (d > (chase ? 0.9 : 0.3)) {
          const step = Math.min(d, sp * dt);
          const nx = p.x + (dx / d) * step;
          const nz = p.z + (dz / d) * step;
          // 留喺自己區中間
          const R = m.zn.rect;
          p.x = THREE.MathUtils.clamp(nx, R.minX + 8, R.maxX - 8);
          p.z = THREE.MathUtils.clamp(nz, R.minZ + 6, R.maxZ - 6);
          m.holder.rotation.y = Math.atan2(-dx, -dz);
          moving = chase ? 1 : 0.5;
        } else if (!chase) {
          m.wait -= dt;
          if (m.wait <= 0) {
            m.wait = 1 + Math.random() * 3;
            m.target.set(m.home.x + (Math.random() - 0.5) * 16, 0, m.home.z + (Math.random() - 0.5) * 16);
          }
        }
        // 撞到你：推你返去閘口
        if (chase && near < 1.3 && knockCd <= 0 && (player.feetY ?? 0) < 1.2) {
          knockCd = 2.2;
          const gx = m.zn.gate.x - pos.x;
          const gz = (m.zn.north ? m.zn.gate.z - 3 : m.zn.gate.z + 3) - pos.z;
          const gd = Math.hypot(gx, gz) || 1;
          knock = { dx: (gx / gd) * X.MONSTER_KNOCKBACK, dz: (gz / gd) * X.MONSTER_KNOCKBACK, t: 0 };
          play('hit');
          popup(`👹 A ${NAME_OF[m.kind]} knocked you back! Bonk it (E / click)!`);
        }
      }
      m.g.userData.animate?.(t, moving, m.state);
    }
    // 推開動畫（0.4 秒，撞牆就停）
    if (knock) {
      const k = Math.min(dt, Math.max(0, 0.4 - knock.t)) / 0.4;
      knock.t += dt;
      const nx = camera.position.x + knock.dx * k;
      const nz = camera.position.z + knock.dz * k;
      if (isWalkable(nx, nz, 0.4, player.feetY ?? 0)) {
        camera.position.x = nx;
        camera.position.z = nz;
      }
      if (knock.t >= 0.4) knock = null;
    }
  }
  function nearestMonster(pos, max = 3) {
    let best = null;
    let bd = max;
    for (const m of monsters) {
      if (!m.holder.visible || m.state === 'dead') continue;
      const d = Math.hypot(m.holder.position.x - pos.x, m.holder.position.z - pos.z);
      if (d < bd) [best, bd] = [m, d];
    }
    return best;
  }
  function nearestOre(pos, max = 3.2) {
    let best = null;
    let bd = max;
    const now = performance.now();
    for (const o of ores) {
      if (now < o.downUntil) continue;
      const d = Math.hypot(o.g.position.x - pos.x, o.g.position.z - pos.z);
      if (d < bd) [best, bd] = [o, d];
    }
    return best;
  }

  // =============== 💰 面板 ===============
  const CSS = `
#panel[data-kind="mineShop"] #panel-title, #panel[data-kind="frostCrate"] #panel-title { background: linear-gradient(180deg, #1e88e5 0%, #0d2a5c 100%); }
.fw-top { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:8px; }
.fw-chip { background:#0d2a5c; color:#fff; border:2px solid #80d8ff; border-radius:999px; padding:4px 12px; font-weight:800; }
.fw-bar { height:14px; border-radius:8px; background:#0d2a5c; overflow:hidden; border:2px solid #80d8ff; margin:6px 0 2px; }
.fw-bar i { display:block; height:100%; background:linear-gradient(90deg,#64ffda,#b388ff); }
.fw-card .fw-emo { font-size:46px; display:block; text-align:center; }
.fw-card small { display:block; }
`;
  if (!document.getElementById('fw-css')) {
    const st = document.createElement('style');
    st.id = 'fw-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  function mineShopHtml() {
    return `<div class="fw-top"><span class="fw-chip">❄️ ${fmt(S.rime)} Rime Shards</span><small>🦡 "Ice ore from deep down is worth the most! Floor 3 ore gives the biggest chunks."</small></div>
      <div class="cards">${X.MINE_EXCHANGE.map((it) => {
        const g = it.kind === 'gear' ? gearInfo(it.gear) : null;
        const title = g ? `${g.emoji} ${g.name}` : it.kind === 'hex' ? `🔔 ${fmt(it.amount)} Hex Ornaments` : `💰 $${short(it.amount)}`;
        const ok = S.rime >= it.cost;
        return `<div class="card-animal fw-card"><span class="fw-emo">${g ? g.emoji : it.kind === 'hex' ? '🔔' : '💰'}</span><b>${title}</b><p>${it.text}</p>
          <div class="pet-actions">${ok ? `<button data-fw="buy" data-id="${it.id}">Trade ❄️ ${it.cost}</button>` : `<button disabled class="grey">Need ${it.cost - S.rime} more ❄️</button>`}</div></div>`;
      }).join('')}</div>`;
  }
  function crateHtml() {
    const pct = Math.min(100, (S.hexLife / X.MILESTONE_HEX) * 100);
    const owned = new Set((state.pets || []).map((p) => p.name));
    return `<div class="fw-top"><span class="fw-chip">🔔 ${fmt(S.hex)} Hex Ornaments</span><span class="fw-chip">🎁 ${S.crates} opened</span></div>
      <p class="hint">Bonk 👹 hexed monsters in the 4 Christmas biomes for 🔔 Hex Ornaments (deeper biomes drop more).</p>
      <div class="pet-actions">${[1, 10].map((n) => (S.hex >= X.CRATE_COST * n ? `<button data-fw="crate" data-n="${n}">Open ${n} 🎁 (🔔 ${fmt(X.CRATE_COST * n)})</button>` : `<button disabled class="grey">Open ${n}: need 🔔 ${fmt(X.CRATE_COST * n - S.hex)} more</button>`)).join('')}</div>
      <h3>🎲 Inside the crate</h3><div class="cards">${X.CRATE_PETS.map((p) => `<div class="card-animal fw-card ${owned.has(p.name) ? 'equipped' : ''}"><span class="fw-emo">${p.emoji}</span><b>${p.name}</b><small>${p.rarity} · ${p.chance}%</small><small>💰 $${short(p.money[0])}–$${short(p.money[1])}/s</small></div>`).join('')}</div>
      <h3>🌟 Lifetime milestone</h3><p>Collect <b>${fmt(X.MILESTONE_HEX)}</b> 🔔 in your whole life (spending them does NOT reset this) → ${X.MILESTONE_PET.emoji} <b>${X.MILESTONE_PET.name}</b> (Eternal, $${short(X.MILESTONE_PET.money[0])}–$${short(X.MILESTONE_PET.money[1])}/s)${S.milestone ? ' ✅ <b>Unlocked!</b>' : ''}</p>
      <div class="fw-bar"><i style="width:${pct}%"></i></div><small>${fmt(S.hexLife)} / ${fmt(X.MILESTONE_HEX)}</small>`;
  }
  extraPanels.mineShop = ["🦡 Old Burrowby's Exchange", mineShopHtml, 'E'];
  extraPanels.frostCrate = ['🎁 Frostway Crate', crateHtml, 'E'];
  document.getElementById('panel-body')?.addEventListener('click', (e) => {
    const kind = document.getElementById('panel')?.dataset.kind;
    if (kind !== 'mineShop' && kind !== 'frostCrate') return;
    const b = e.target.closest('button[data-fw]');
    if (!b) return;
    if (b.dataset.fw === 'crate') openCrates(Number(b.dataset.n) || 1);
    if (b.dataset.fw === 'buy') buyExchange(b.dataset.id);
    document.getElementById('panel-body').innerHTML = kind === 'mineShop' ? mineShopHtml() : crateHtml();
  });
  function buyExchange(id) {
    const it = X.MINE_EXCHANGE.find((x) => x.id === id);
    if (!it || S.rime < it.cost) return;
    S.rime -= it.cost;
    if (it.kind === 'gear') {
      addGear(it.gear, 1);
      popup(`🎒 +1 ${gearInfo(it.gear).emoji} ${gearInfo(it.gear).name}! Use it in your Inventory (Gears).`);
    } else if (it.kind === 'hex') {
      S.hex += it.amount; // 交換嚟嘅唔計入一世人總數（要自己打怪）
      popup(`🔔 +${fmt(it.amount)} Hex Ornaments`);
    } else if (it.kind === 'money') {
      state.money += it.amount;
      popup(`💰 +$${short(it.amount)}`);
    }
    save();
    play('upgrade');
  }

  // =============== HUD：❄️ 🔔 ===============
  const chip = document.createElement('div');
  chip.id = 'fw-chip';
  chip.style.cssText = 'position:fixed;right:calc(env(safe-area-inset-right,0px) + 12px);top:calc(env(safe-area-inset-top,0px) + 76px);z-index:5;padding:5px 12px;border-radius:14px;background:rgba(10,25,60,.78);border:2px solid #80d8ff;color:#fff;font:700 13px Fredoka,system-ui,sans-serif;pointer-events:none';
  chip.hidden = true;
  document.body.appendChild(chip);
  let chipT = 0;

  let tAll = 0;
  return {
    update(dt, time, pos) {
      tAll = time;
      const inside = inXmasWorld(pos.x, pos.z);
      const inMine = inXmasMine(pos.x, pos.z);
      root.visible = xmasWorld.open;
      mineRoot.visible = xmasWorld.open && (inMine || Math.hypot(pos.x - MINE_ROOMS[1].x, pos.z - MINE_ROOMS[1].z) < 300);
      for (const u of updates) u(time, dt);
      if (inside || inMine) updateMonsters(dt, time, pos);
      else for (const m of monsters) m.holder.visible = false;
      chipT -= dt;
      if (chipT <= 0) {
        chipT = 0.25;
        chip.hidden = !(inside || inMine);
        if (!chip.hidden) chip.textContent = `❄️ ${fmt(S.rime)} Rime · 🔔 ${fmt(S.hex)} Hex`;
      }
    },
    interaction(pos) {
      if (inXmasMine(pos.x, pos.z)) {
        const f = mineFloorAt(pos.x, pos.z);
        const room = MINE_ROOMS[f];
        const o = nearestOre(pos);
        if (o) return { prompt: `<kbd>E</kbd> / Click: ⛏️ Mine the ice ore (${o.max - o.hits} hits)`, action: () => hitOre(o) };
        const e = elevators[f];
        if (Math.hypot(pos.x - e.x, pos.z - e.z) < 3.5) {
          if (elevatorBroken()) return { prompt: `<kbd>E</kbd> 🔧 The elevator broke! Repair it (❄️ ${X.ELEVATOR_REPAIR_RIME})`, action: repairElevator };
          const to = (f + 1) % X.MINE_FLOORS;
          return { prompt: `<kbd>E</kbd> 🛗 Elevator → Floor ${to + 1}`, action: () => rideElevator(f) };
        }
        if (f < 2 && Math.hypot(pos.x - (room.x - room.r + 1.4), pos.z - room.z) < 3) return { prompt: `<kbd>E</kbd> 🪜 Climb ${f === 0 ? 'down to Floor 2' : 'up to Floor 1'}`, action: () => goFloor(f === 0 ? 1 : 0, 'ladder') };
        if (f === 0 && Math.hypot(pos.x - room.x, pos.z - (room.z + room.r - 2.5)) < 3) return { prompt: '<kbd>E</kbd> 🪢 Climb out to Hearthglow Hamlet', action: leaveMine };
        if (f === 0 && Math.hypot(pos.x - SHOP.x, pos.z - SHOP.z) < 4) return { prompt: "<kbd>E</kbd> 🦡 Trade at Old Burrowby's Exchange", action: () => openPanel('mineShop') };
        return null;
      }
      if (!inXmasWorld(pos.x, pos.z)) return null;
      const m = nearestMonster(pos, 3);
      if (m) return { prompt: `<kbd>E</kbd> / Click: 💥 BONK the ${NAME_OF[m.kind]}!`, action: () => bonk(m) };
      if (Math.hypot(pos.x - CRATE_SPOT.x, pos.z - CRATE_SPOT.z) < 4.2) return { prompt: '<kbd>E</kbd> 🎁 Open the Frostway Crate', action: () => openPanel('frostCrate') };
      if (Math.hypot(pos.x - MINE_DOOR.x, pos.z - MINE_DOOR.z) < 5 || Math.hypot(pos.x - BURROWBY_OUT.x, pos.z - BURROWBY_OUT.z) < 3) {
        if (!mineOpen()) return { prompt: `<kbd>E</kbd> 🦡 Talk to Old Burrowby (${S.cranks.length}/${X.MINE_CRANKS} cranks wound)`, action: enterMine };
        return { prompt: '<kbd>E</kbd> ⛏️ Go down into the Rimehollow Mine', action: enterMine };
      }
      for (const [i, c] of CRANKS.entries()) {
        if (!crankDone(i) && Math.hypot(pos.x - c.x, pos.z - c.z) < 3.4) return { prompt: `<kbd>E</kbd> 🔑 Wind the Jammed Crank Key (${S.cranks.length}/${X.MINE_CRANKS})`, action: () => windCrank(i) };
      }
      return null;
    },
    click(pos) {
      if (inXmasMine(pos.x, pos.z)) {
        const o = nearestOre(pos);
        if (o) {
          hitOre(o);
          return true;
        }
        return false;
      }
      if (!inXmasWorld(pos.x, pos.z)) return false;
      const m = nearestMonster(pos, 3.2);
      if (m) {
        bonk(m);
        return true;
      }
      return false;
    },
    debug: {
      mine: (f = 0) => goFloor(f, 'door'),
      openMine: () => {
        S.cranks = [0, 1, 2];
        S.mineOpen = true;
        save();
        return 'mine open';
      },
      cranks: () => CRANKS,
      breakElevator: () => {
        S.fixedKey = -1;
        return 'broken';
      },
      rime: (n = 500) => ((S.rime += n), save(), S.rime),
      hex: (n = 3000) => (addHex(n), S.hex),
      crate: (n = 1) => openCrates(n),
      monsters: () => monsters.map((m) => ({ kind: m.kind, zone: m.zn.key, state: m.state, hp: m.hp, pos: m.holder.position.toArray().map(Math.round) })),
      bonkNearest: () => {
        const m = nearestMonster(camera.position, 99);
        if (!m) return 'none';
        for (let i = 0; i < 9 && m.state !== 'dead'; i++) bonk(m);
        return S.hex;
      },
      goMonster: () => {
        const zn = xmasZoneAt(camera.position.x, camera.position.z) || XMAS_ZONES[0];
        const m = monsters.find((q) => q.zn === zn && q.state !== 'dead');
        if (m) travel(m.holder.position.x, m.holder.position.z + 6, 0, '👹');
        return m?.kind;
      },
      status: () => ({ rime: S.rime, hex: S.hex, hexLife: S.hexLife, crates: S.crates, mineOpen: mineOpen(), cranks: S.cranks, elevatorBroken: elevatorBroken(), milestone: !!S.milestone, t: tAll }),
    },
  };
}
