// 🚂 坐 Holly Train 去 Bunker Grounds（Issue #38 第 3a 階段）：三條路軌，火車轉線、跳、你自己踎低，避開障礙物
// 小朋友：「you'll have to ride the holly train (can ride anytime ) avoid the obstacles to the bunker ground」
// 地方：RIDE（shape.js，x -3000）。火車向 -z 行，兩邊雪林一段段循環（src/winterModels.js buildTrainScenery，同 Hub 小遊戲共用樣，唔改佢）。
// 撞到 = 震、慢落嚟一陣（唔會輸）。冇撞過 = ⚙️ 獎勵。
//
// const ride = createRide(scene, { mobile, play, fx })
//   ride.start('grounds' | 'village')
//   ride.update(dt, time, { left, right, jump, duck }) → null | 'arrive'
//   ride.camera(view, mainCamera, time)    // 鏡頭擺喺火車頭頂（轉頭照用滑鼠）
//   ride.stop()
//   ride.progress（0..1）、ride.dodged、ride.bumps、ride.slow、ride.dir、ride.length

import * as THREE from 'three';
import { buildHollyTrain, buildTrainObstacle, buildTrainScenery } from '../../winterModels.js';
import { buildMonster, animateMonster } from '../../bunker/monsterModels.js';
import { ICE_MONSTERS } from '../../data/iceMonsters.js';
import { RIDE } from '../shape.js';
import { TRAIN_RIDE } from '../../data/bunkerHunt.js';
import { addSounds } from '../../sound.js';

addSounds({
  kdhBump: (t, { noise, tone }) => {
    noise(t, 0.35, { vol: 0.4, freq: 500, type: 'lowpass' });
    tone(110, t, 0.3, { type: 'square', vol: 0.08, slide: 0.5 });
  },
  kdhWhoosh: (t, { noise }) => noise(t, 0.22, { vol: 0.12, freq: 1600, type: 'bandpass', q: 0.6 }),
  kdhDodge: (t, { arp }) => arp(t, [880, 1318], 0.05, { type: 'triangle', vol: 0.06 }),
  kdhChoo: (t, { tone, noise }) => {
    noise(t, 0.5, { vol: 0.2, freq: 900, type: 'bandpass', q: 0.4 });
    tone(392, t, 0.5, { type: 'square', vol: 0.06 });
    tone(330, t + 0.02, 0.5, { type: 'square', vol: 0.06 });
    tone(392, t + 0.6, 0.7, { type: 'square', vol: 0.06 });
    tone(494, t + 0.62, 0.7, { type: 'square', vol: 0.05 });
  },
});

const PI = Math.PI;
const LANES = [-2.4, 0, 2.4];
const CAM_Y = 4.7; // 企喺司機室頂（車頭前面少少）
const DUCK_Y = 3.85;

// 🌿 低樹枝（成條路，頭咁高 → 要踎）
function buildBranch() {
  const g = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: 0x5d3a1f, roughness: 0.95 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x1f5a3f, roughness: 0.9, flatShading: true });
  const snow = new THREE.MeshStandardMaterial({ color: 0xf6faff, roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7, 0.9), bark);
  trunk.position.set(-6.2, 3.5, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.55, 0.55), bark);
  beam.position.set(0.4, 4.78, 0);
  beam.rotation.z = -0.04;
  g.add(trunk, beam);
  for (let k = 0; k < 9; k++) {
    const x = -5 + k * 1.35;
    const tuft = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 1.3), leaf);
    tuft.position.set(x, 4.88 - (k % 2) * 0.1, (k % 3 - 1) * 0.25);
    tuft.rotation.y = k * 0.7;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.22, 1.1), snow);
    cap.position.set(x, 5.3, 0);
    g.add(tuft, cap);
  }
  // 吊住嘅冰柱
  const ice = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.1, emissive: 0x29b6f6, emissiveIntensity: 0.4 });
  for (let k = 0; k < 7; k++) {
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.7, 5), ice);
    ic.rotation.x = PI;
    ic.position.set(-4.4 + k * 1.5, 4.42, 0.2);
    g.add(ic);
  }
  const top = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4, 6), leaf);
  top.position.set(-6.2, 8, 0);
  g.add(top);
  return g;
}
// 🌲 倒咗嘅大樹（成條路，矮 → 要跳）
function buildFallenTree() {
  const g = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: 0x5d3a1f, roughness: 0.95 });
  const ring = new THREE.MeshStandardMaterial({ color: 0xc9a26b, roughness: 0.9 });
  const snow = new THREE.MeshStandardMaterial({ color: 0xf6faff, roughness: 0.95 });
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 12, 9), bark);
  log.rotation.z = PI / 2;
  log.position.y = 0.55;
  const end = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 9), ring);
  end.rotation.z = PI / 2;
  end.position.set(6.02, 0.55, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(11, 0.2, 0.6), snow);
  cap.position.y = 1.1;
  const leaf = new THREE.MeshStandardMaterial({ color: 0x1f5a3f, roughness: 0.9, flatShading: true });
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4.5, 6), leaf);
  crown.rotation.z = PI / 2;
  crown.position.set(-7.8, 1.2, 0);
  g.add(log, end, cap, crown);
  return g;
}
// ❄️ 雪堆（一條線，矮 → 轉線或者跳）
function buildDrift() {
  const g = new THREE.Group();
  const snow = new THREE.MeshStandardMaterial({ color: 0xeef5fc, roughness: 1, flatShading: true });
  const a = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 5, 0, PI * 2, 0, PI / 2), snow);
  a.scale.set(1.1, 0.75, 1.4);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.8, 7, 4, 0, PI * 2, 0, PI / 2), snow);
  b.position.set(0.5, 0.1, 0.6);
  g.add(a, b);
  return g;
}

export function createRide(scene, { mobile = false, play, fx } = {}) {
  const group = new THREE.Group();
  group.name = 'hollyRide';
  group.position.set(RIDE.x, 0, RIDE.z);
  group.visible = false;
  scene.add(group);
  const scenery = buildTrainScenery();
  group.add(scenery.group);
  const train = buildHollyTrain('HOLLY EXPRESS');
  train.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  group.add(train);

  // ---------- 障礙物 pool ----------
  const pool = new Map();
  const MONS = ['frostbite', 'snowWolf', 'evilSnowman', 'iceSkeleton'];
  function make(kind) {
    if (kind === 'branch') return { obj: buildBranch() };
    if (kind === 'log') return { obj: buildFallenTree() };
    if (kind === 'drift') return { obj: buildDrift() };
    if (kind.startsWith('mon:')) {
      const def = ICE_MONSTERS[kind.slice(4)];
      const m = buildMonster(def);
      m.obj.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      m.obj.rotation.y = 0; // 面向 +z（火車嚟緊）
      return { obj: m.obj, mon: { rig: m.rig, model: m, def, seed: Math.random() * 10, anim: { phase: 0, moving: 0, atk: -1, atkKind: 'scream', crouch: 0, air: false } } };
    }
    const o = buildTrainObstacle(kind);
    o.rotation.y = PI;
    return { obj: o };
  }
  function take(kind) {
    const list = pool.get(kind);
    const it = list?.pop() || make(kind);
    it.kind = kind;
    it.obj.visible = true;
    it.obj.scale.setScalar(1);
    it.obj.rotation.set(0, it.kind.startsWith('mon:') || ['branch', 'log', 'drift'].includes(kind) ? 0 : PI, 0);
    if (!it.obj.parent) group.add(it.obj);
    return it;
  }
  function give(it) {
    it.obj.visible = false;
    if (!pool.has(it.kind)) pool.set(it.kind, []);
    pool.get(it.kind).push(it);
  }

  const R = {
    dir: 'grounds', z: 0, x: 0, lane: 1, y: 0, vy: 0, duckT: 0, duck: 0, speed: 0, slow: 0, dist: 0, length: 900,
    dodged: 0, bumps: 0, nextZ: 0, shake: 0, puffT: 0, streak: 0, tilt: 0, done: false,
  };
  const obs = [];

  function spawnRow(z) {
    const left = R.length - R.dist;
    if (-z > R.startZ + R.length - 50) return; // 終點前面唔出
    const r = Math.random();
    const late = R.dist / R.length;
    let row;
    if (r < 0.16) row = [{ kind: 'branch', lanes: [0, 1, 2], need: 'duck' }];
    else if (r < 0.32) row = [{ kind: 'log', lanes: [0, 1, 2], need: 'jump' }];
    else {
      // 擋住一至兩條線（遲啲多啲兩條）
      const n = Math.random() < 0.35 + late * 0.35 ? 2 : 1;
      const lanes = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, n);
      row = lanes.map((ln) => {
        const p = Math.random();
        const kind = p < 0.28 ? `mon:${MONS[Math.floor(Math.random() * MONS.length)]}` : p < 0.45 ? 'drift' : ['snowman', 'ice', 'rock', 'gifts'][Math.floor(Math.random() * 4)];
        return { kind, lanes: [ln], need: kind === 'drift' ? 'laneOrJump' : 'lane' };
      });
    }
    void left;
    for (const o of row) {
      const it = take(o.kind);
      it.lanes = o.lanes;
      it.need = o.need;
      it.z = z;
      it.x = o.lanes.length === 3 ? 0 : LANES[o.lanes[0]];
      it.checked = false;
      it.hit = false;
      it.fly = null;
      it.obj.position.set(it.x, 0, z);
      if (it.mon) it.obj.scale.setScalar((it.mon.def.size || 1) * 1.15);
      obs.push(it);
    }
  }

  const ride = {
    group,
    get progress() { return Math.min(1, R.dist / R.length); },
    get dodged() { return R.dodged; },
    get bumps() { return R.bumps; },
    get slow() { return R.slow; },
    get dir() { return R.dir; },
    get length() { return R.length; },
    get ducking() { return R.duck > 0.5; },
    get airborne() { return R.y > 0.3; },
    start(dir) {
      R.dir = dir;
      R.length = dir === 'grounds' ? TRAIN_RIDE.toGrounds : TRAIN_RIDE.toVillage;
      R.z = 0;
      R.startZ = 0;
      R.dist = 0;
      R.lane = 1;
      R.x = 0;
      R.y = 0;
      R.vy = 0;
      R.duck = 0;
      R.duckT = 0;
      R.speed = 0;
      R.slow = 0;
      R.dodged = 0;
      R.bumps = 0;
      R.streak = 0;
      R.done = false;
      R.nextZ = -70;
      for (const it of obs.splice(0)) give(it);
      group.visible = true;
      scenery.update(0);
      play?.('kdhChoo');
    },
    stop() {
      for (const it of obs.splice(0)) give(it);
      group.visible = false;
    },
    // 測試：跳去差唔多到站
    skip() {
      for (const it of obs.splice(0)) give(it);
      R.z = -(R.length - 3);
      R.dist = -R.z;
      R.nextZ = R.z - 400;
    },
    update(dt, time, input) {
      // ---- 速度 ----
      const top = TRAIN_RIDE.speed * (R.dir === 'village' ? 1.1 : 1);
      R.slow = Math.max(0, R.slow - dt);
      const want = R.done ? 0 : R.slow > 0 ? top * 0.45 : top;
      R.speed += (want - R.speed) * Math.min(1, dt * (R.speed < want ? 0.9 : 3));
      R.z -= R.speed * dt;
      R.dist = -R.z;
      // ---- 轉線 / 跳 / 踎 ----
      if (input.left) R.lane = Math.max(0, R.lane - 1);
      if (input.right) R.lane = Math.min(2, R.lane + 1);
      if ((input.left || input.right) && !R.done) play?.('kdhWhoosh');
      const tx = LANES[R.lane];
      const dx = tx - R.x;
      R.x += dx * Math.min(1, dt * 9);
      R.tilt += (-dx * 0.08 - R.tilt) * Math.min(1, dt * 8);
      if (input.jump && R.y <= 0.001 && !R.done) {
        R.vy = 9.5;
        play?.('kdJump');
      }
      R.vy -= 26 * dt;
      R.y = Math.max(0, R.y + R.vy * dt);
      if (R.y <= 0) R.vy = 0;
      if (input.duck) R.duckT = 0.75;
      R.duckT = Math.max(0, R.duckT - dt);
      R.duck += ((input.duckHeld || R.duckT > 0 ? 1 : 0) - R.duck) * Math.min(1, dt * 12);
      train.position.set(R.x, R.y, R.z);
      train.rotation.z = R.tilt;
      train.rotation.x = R.vy * 0.012;
      train.userData.animate?.(time, R.speed);
      scenery.update(R.z);
      // ---- 出障礙物 ----
      while (R.nextZ > R.z - 150) {
        spawnRow(R.nextZ);
        R.nextZ -= 30 + Math.random() * 18 - Math.min(8, R.dist / 120);
      }
      // ---- 撞 / 避 ----
      let ev = null;
      for (let i = obs.length - 1; i >= 0; i--) {
        const it = obs[i];
        if (it.mon) {
          it.mon.anim.phase += dt * 4;
          it.mon.anim.atk = ((time * 0.8 + it.mon.seed) % 1.6) < 1 ? ((time * 0.8 + it.mon.seed) % 1.6) : -1;
          animateMonster(it.mon, dt, time);
        }
        if (it.fly) {
          // 俾火車撞飛
          it.fly.t += dt;
          it.obj.position.x += it.fly.vx * dt;
          it.obj.position.y += (it.fly.vy -= 22 * dt) * dt;
          it.obj.position.z += -R.speed * dt * 0.6;
          it.obj.rotation.x += dt * 8;
          it.obj.rotation.z += dt * 6;
          if (it.fly.t > 1.2) {
            obs.splice(i, 1);
            give(it);
          }
          continue;
        }
        if (!it.checked && it.z > R.z - 1.2) {
          it.checked = true;
          const inLane = it.lanes.length === 3 || Math.abs(R.x - it.x) < 1.45;
          let hit = false;
          if (inLane) {
            if (it.need === 'duck') hit = R.duck < 0.5;
            else if (it.need === 'jump') hit = R.y < 0.7;
            else if (it.need === 'laneOrJump') hit = R.y < 0.9;
            else hit = true;
          }
          if (hit && !R.done) {
            R.bumps++;
            R.streak = 0;
            R.slow = TRAIN_RIDE.hitSlow;
            R.shake = 1;
            play?.('kdhBump');
            const wx = RIDE.x + it.x, wz = RIDE.z + it.z;
            fx?.burst(wx, 1.5, wz, { n: 40, color: it.mon ? [1.3, 2.0, 2.6] : [1.6, 1.7, 1.9], speed: 7, up: 6, life: 1 });
            ev = { type: 'bump', kind: it.kind, need: it.need };
            if (it.need === 'duck' || it.need === 'jump') {
              // 樹枝／大樹：唔飛，淨係震
            } else {
              it.fly = { t: 0, vx: (it.x >= R.x ? 1 : -1) * (6 + Math.random() * 4), vy: 9 };
              if (it.mon) play?.('kdhShatter');
            }
          } else if (inLane || it.lanes.length === 3) {
            R.dodged++;
            R.streak++;
            play?.('kdhDodge');
            ev = { type: 'dodge', streak: R.streak };
          } else {
            R.dodged++;
            R.streak++;
            ev = { type: 'pass', streak: R.streak };
          }
        }
        if (it.z > R.z + 30) {
          obs.splice(i, 1);
          give(it);
        }
      }
      // 煙囱冒煙
      R.puffT -= dt;
      if (R.puffT <= 0) {
        R.puffT = 0.14;
        const ch = train.userData.chimney;
        if (ch) fx?.burst(RIDE.x + R.x + ch.x, R.y + ch.y + 0.2, RIDE.z + R.z + ch.z, { n: 2, color: [0.9, 0.9, 1.0], speed: 0.8, up: 4, life: 1.4, gravity: -1, floor: -100 });
      }
      R.shake = Math.max(0, R.shake - dt * 2.5);
      if (!R.done && R.dist >= R.length) {
        R.done = true;
        return { type: 'arrive', perfect: R.bumps === 0 };
      }
      if (R.done && R.speed < 3) return { type: 'stopped', perfect: R.bumps === 0 };
      return ev;
    },
    camera(view, mainCamera) {
      const y = CAM_Y + (DUCK_Y - CAM_Y) * R.duck;
      view.position.set(RIDE.x + R.x, R.y + y, RIDE.z + R.z + 4.0);
      view.quaternion.copy(mainCamera.quaternion);
      view.rotateZ(R.tilt * 1.5);
      if (R.shake > 0) {
        view.position.x += (Math.random() - 0.5) * R.shake * 0.35;
        view.position.y += (Math.random() - 0.5) * R.shake * 0.35;
      }
      view.position.y += Math.sin(R.dist * 0.9) * 0.025 * (R.speed / 20);
    },
  };
  return ride;
}
