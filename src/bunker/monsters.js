// 🧊 Snowy Bunker 冰怪 AI（Issue #33）—— API 見 src/bunker/API.md 第 2 節
//   數據：src/data/iceMonsters.js（40 種，包括 🧬 Icy Mutant + 6 個 Mini-boss）；模型：src/bunker/monsterModels.js
//
// const mobs = createIceMonsters({ scene, play, boxesNear, raycastWorld, onShake? })
//   boxesNear(x, z, r) → Box[]（city.boxesNear）；raycastWorld(origin, dir, max) → { dist } | null（city.raycast；用嚟睇唔睇到玩家先射）
//   mobs.spawn(typeId, x, z, { level })、mobs.spawnForChunk(chunk, mode, distanceKm)
//   mobs.update(dt, time, player)   player = { pos, eye, alive, hurt(amount, { from, kind }), slow(seconds, mult), stealth }
//   mobs.raycast(origin, dir, max) → { monster, dist, point, head }
//   mobs.damage(monster, amount, { head, from, kind, over })   kind 'poison' + over（秒）= 慢慢扣；'fire' 對冰怪 ×1.5
//        → { killed, hp, blocked }（blocked = 冰盾擋咗，bunker.js 可以出「🛡 BLOCKED」）
//   mobs.inRadius(center, r)、mobs.onKill = ({ type, def, pos, iceBalls, boss, level }) => {}
//   mobs.boss → 而家最近嘅 Mini-boss { name, hp, maxHp } | null（bunker.js 畫大血條）
//   mobs.list、mobs.clear()、mobs.dispose()
//
// 能力（data 嘅 abilities）：
//   melee、biteSlow（咬 = 慢）、frostTouch（掂到 = 慢）、ranged（ranged: { proj: bolt|arrow|boulder|snowball|web|glob, every, range, speed, slow }）、
//   volley（一次 3 粒）、slam（紅圈：自己周圍 slamR）、leap（紅圈：撲落你個位）、charge（藍線：衝）、shield（前面擋 70%）、
//   teleport、summon（叫 def.summon）、heal（醫附近朋友）、explode（紅圈閃 → 爆）、phase（穿牆）、invis（隱身，近先見到）、
//   scream（紫圈擴大 → 好慢）、icepatch（藍圈 → 地上結冰 = 慢）、hail（5 個圈 → 冰柱跌落嚟）、
//   shardburst（死嗰陣碎冰四面射）、quills（背脊冰刺四面射）、deathpatch（死嗰陣地上結冰）
// 每種攻擊之前一定有提示（地上圈／線，或者舉手），俾小朋友有時間閃。

import * as THREE from 'three';
import { addSounds } from '../sound.js';
import { ICE_MONSTERS, ICE_MONSTER_LIST, MONSTER_MODE_RULES, MONSTER_MAX_ACTIVE } from '../data/iceMonsters.js';
import { RUN_MODES } from './shape.js';
import { resolveCircle, groundUnder, raycastBoxes } from './collide.js';
import { buildMonster, animateMonster, FLASH_MAT, INVIS_MAT } from './monsterModels.js';

export { ICE_MONSTERS, ICE_MONSTER_LIST };

const PI = Math.PI;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const SLEEP_DIST = 85; // 再遠就唔郁（慳 CPU）
const HIDE_DIST = 170; // 再遠就收埋
const AGGRO_DIST = 30;
const LOSE_DIST = 110;
const BEHIND_DESPAWN = 150; // 喺玩家後面（+z）幾遠就清走（Boss 用呢個）
const FAR_DESPAWN = 170; // 離玩家幾遠就清走（要大過 SPAWN_AHEAD + 一段長，唔係啱出就俾人清走）
const SPAWN_AHEAD = 100; // 前面段嘅冰怪：玩家行到幾近先放出嚟（霧 + HIDE_DIST 遮住，唔會見到佢彈出嚟）
// ♻️ 2026-12-06 Issue #33 小朋友：「monsters despawn when theyre too far and new ones appear nearby u」
//   普通冰怪留咗喺後面 RECYCLE_BEHIND 米（或者離你 RECYCLE_FAR 米）就消失；
//   附近（REFILL_NEAR 米內）唔夠 REFILL_SHARE × 最多隻數，就每 REFILL_EVERY 秒喺你附近（REFILL_MIN–MAX 米）由冰地爬一堆新嘅出嚟
const RECYCLE_BEHIND = 55;
const RECYCLE_FAR = 120;
const REFILL_NEAR = 70;
const REFILL_SHARE = 0.5;
const REFILL_EVERY = [2.5, 4.5];
const REFILL_MIN = 30;
const REFILL_MAX = 48;
const MAX_PROJ = 60;
const PLAYER_R = 0.45;

// ---------- 聲效 ----------
addSounds({
  iceCrack: (t, { noise, tone }) => {
    noise(t, 0.08, { vol: 0.16, freq: 3500, type: 'highpass' });
    tone(1800, t, 0.05, { type: 'square', vol: 0.03, slide: 0.5 });
  },
  iceShatter: (t, { noise, tone }) => {
    noise(t, 0.35, { vol: 0.28, freq: 4200, type: 'highpass' });
    noise(t + 0.05, 0.25, { vol: 0.12, freq: 1800, q: 2, type: 'bandpass' });
    for (let i = 0; i < 5; i++) tone(2400 + i * 520, t + 0.03 + i * 0.035, 0.12, { type: 'triangle', vol: 0.05 });
  },
  iceRoar: (t, { tone, noise }) => {
    tone(110, t, 0.9, { type: 'sawtooth', vol: 0.12, slide: 0.6 });
    tone(165, t + 0.05, 0.8, { type: 'square', vol: 0.05, slide: 0.7 });
    noise(t, 0.8, { vol: 0.1, freq: 500, type: 'lowpass' });
  },
  iceCast: (t, { arp, noise }) => {
    arp(t, [880, 1175, 1568], 0.05, { type: 'sine', vol: 0.08 });
    noise(t, 0.25, { vol: 0.05, freq: 6000, type: 'highpass' });
  },
  iceThrow: (t, { noise }) => noise(t, 0.18, { vol: 0.12, freq: 900, q: 1.5, type: 'bandpass' }),
  iceSlam: (t, { tone, noise }) => {
    tone(70, t, 0.45, { type: 'sine', vol: 0.3, slide: 0.5 });
    noise(t, 0.45, { vol: 0.25, freq: 380, type: 'lowpass' });
    noise(t + 0.02, 0.3, { vol: 0.1, freq: 3200, type: 'highpass' });
  },
  iceBoom: (t, { tone, noise }) => {
    tone(55, t, 0.6, { type: 'sine', vol: 0.35, slide: 0.4 });
    noise(t, 0.7, { vol: 0.32, freq: 900, type: 'lowpass' });
    noise(t, 0.4, { vol: 0.15, freq: 5000, type: 'highpass' });
  },
  iceScream: (t, { tone }) => {
    tone(900, t, 1.0, { type: 'sawtooth', vol: 0.06, slide: 1.6 });
    tone(1350, t + 0.05, 0.9, { type: 'square', vol: 0.03, slide: 1.4 });
  },
  iceWarn: (t, { tone }) => tone(660, t, 0.12, { type: 'square', vol: 0.05 }),
  iceBite: (t, { noise }) => noise(t, 0.08, { vol: 0.14, freq: 1400, q: 3, type: 'bandpass' }),
  iceTeleport: (t, { arp }) => arp(t, [1568, 1175, 880, 1760], 0.04, { type: 'sine', vol: 0.07 }),
  iceHowl: (t, { tone }) => tone(420, t, 1.0, { type: 'sine', vol: 0.08, slide: 1.5 }),
  iceHeal: (t, { arp }) => arp(t, [660, 880, 1320], 0.07, { type: 'triangle', vol: 0.06 }),
});

// ---------- 共用 geometry／物料 ----------
const DISC = new THREE.CircleGeometry(1, 40).rotateX(-PI / 2);
const RING = new THREE.RingGeometry(0.9, 1, 48).rotateX(-PI / 2);
const PLANE = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, -0.5); // 由原點向 -z 長 1（line）
const SHARD = new THREE.TetrahedronGeometry(0.18, 0);
const PROJ_GEO = {
  bolt: new THREE.OctahedronGeometry(0.22, 0).scale(1, 1, 2.2),
  arrow: new THREE.BoxGeometry(0.05, 0.05, 0.8),
  boulder: new THREE.IcosahedronGeometry(0.7, 0),
  snowball: new THREE.IcosahedronGeometry(0.4, 1),
  web: new THREE.TorusGeometry(0.35, 0.06, 4, 10),
  glob: new THREE.IcosahedronGeometry(0.32, 0),
  shard: new THREE.ConeGeometry(0.12, 0.7, 4).rotateX(PI / 2),
};
const PROJ_MAT = {
  bolt: new THREE.MeshBasicMaterial({ color: 0x80d8ff }),
  arrow: new THREE.MeshBasicMaterial({ color: 0xe1f5fe }),
  boulder: new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.6, emissive: 0x223344 }),
  snowball: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, emissive: 0x334455 }),
  web: new THREE.MeshBasicMaterial({ color: 0xe0f7fa, transparent: true, opacity: 0.85 }),
  glob: new THREE.MeshBasicMaterial({ color: 0xc6ff00 }),
  shard: new THREE.MeshBasicMaterial({ color: 0xb3e5fc }),
};
const PROJ_R = { bolt: 0.35, arrow: 0.25, boulder: 0.85, snowball: 0.5, web: 0.45, glob: 0.4, shard: 0.25 };
const PROJ_GRAV = { boulder: 9, snowball: 6, glob: 7 };
const ICICLE = new THREE.ConeGeometry(0.45, 2.6, 5).rotateX(PI);
const ICICLE_MAT = new THREE.MeshStandardMaterial({ color: 0xd6f4ff, roughness: 0.1, emissive: 0x2a6080, transparent: true, opacity: 0.9 });
const BAR_GEO = new THREE.PlaneGeometry(1, 1);
const BAR_BG = new THREE.MeshBasicMaterial({ color: 0x0b1626, transparent: true, opacity: 0.75, depthTest: false });
const BAR_FG = new THREE.MeshBasicMaterial({ color: 0x40c4ff, depthTest: false });
const BAR_BOSS = new THREE.MeshBasicMaterial({ color: 0xffb300, depthTest: false });
const BEAM_MAT = new THREE.MeshBasicMaterial({ color: 0x64ffda, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
const BEAM_GEO = new THREE.CylinderGeometry(0.06, 0.06, 1, 6).translate(0, 0.5, 0).rotateX(PI / 2);

const TELE_COLORS = { danger: 0xff1744, slow: 0x40c4ff, scream: 0xb388ff, line: 0x2979ff, summon: 0xe040fb, explode: 0xff6d00 };

export function createIceMonsters({ scene, play = () => {}, boxesNear = () => [], raycastWorld = null, onShake = null }) {
  const root = new THREE.Group();
  root.name = 'iceMonsters';
  scene.add(root);
  const list = [];
  let seedN = 1;
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const sfx = (name, m, player) => {
    if (!player || m.pos.distanceToSquared(player.pos) < 60 * 60) play(name);
  };

  // ---------- 碎冰（一個 InstancedMesh） ----------
  const SHARDS = 360;
  const shardMesh = new THREE.InstancedMesh(SHARD, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, emissive: 0x1d3b55 }), SHARDS);
  shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shardMesh.frustumCulled = false;
  shardMesh.count = 0;
  root.add(shardMesh);
  const shards = []; // { p, v, r, rv, life, max, s }
  const sColor = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sv = new THREE.Vector3();
  function burst(at, color, n, speed = 6, size = 1) {
    for (let i = 0; i < n; i++) {
      if (shards.length >= SHARDS) shards.shift();
      const a = Math.random() * PI * 2;
      const up = rand(0.3, 1);
      shards.push({
        p: at.clone().add(new THREE.Vector3(rand(-0.3, 0.3) * size, rand(-0.2, 0.4) * size, rand(-0.3, 0.3) * size)),
        v: new THREE.Vector3(Math.cos(a) * speed * rand(0.3, 1), up * speed, Math.sin(a) * speed * rand(0.3, 1)),
        r: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        rv: new THREE.Vector3(rand(-12, 12), rand(-12, 12), rand(-12, 12)),
        life: 0,
        max: rand(0.9, 1.6),
        s: rand(0.6, 1.5) * size,
        c: new THREE.Color(color).lerp(new THREE.Color(0xffffff), Math.random() * 0.5),
      });
    }
  }
  function updateShards(dt) {
    let n = 0;
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.life += dt;
      if (s.life > s.max) { shards.splice(i, 1); continue; }
      s.v.y -= 18 * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.05) { s.p.y = 0.05; s.v.y *= -0.3; s.v.x *= 0.6; s.v.z *= 0.6; s.rv.multiplyScalar(0.6); }
      s.r.addScaledVector(s.rv, dt);
    }
    for (const s of shards) {
      const k = s.s * (1 - Math.max(0, (s.life - s.max * 0.6) / (s.max * 0.4)));
      e.set(s.r.x, s.r.y, s.r.z);
      q.setFromEuler(e);
      sv.set(k, k, k);
      m4.compose(s.p, q, sv);
      shardMesh.setMatrixAt(n, m4);
      shardMesh.setColorAt(n, s.c);
      n++;
    }
    shardMesh.count = n;
    shardMesh.instanceMatrix.needsUpdate = true;
    if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
  }

  // ---------- 提示（地上圈、線） ----------
  const teles = [];
  const telePool = [];
  function tele(kind, x, z, r, dur, opts = {}) {
    let t = telePool.pop();
    if (!t) {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const edgeMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const g = new THREE.Group();
      const fill = new THREE.Mesh(DISC, mat);
      const edge = new THREE.Mesh(RING, edgeMat);
      const line = new THREE.Mesh(PLANE, mat);
      g.add(fill, edge, line);
      g.renderOrder = 2;
      t = { g, fill, edge, line, mat, edgeMat };
    }
    const color = TELE_COLORS[opts.color || 'danger'];
    t.mat.color.setHex(color);
    t.edgeMat.color.setHex(color);
    t.kind = kind;
    t.age = 0;
    t.dur = dur;
    t.r = r;
    t.grow = !!opts.grow;
    t.follow = opts.follow || null;
    t.y = opts.y ?? 0.06;
    t.g.position.set(x, t.y, z);
    t.g.rotation.set(0, opts.yaw || 0, 0);
    t.fill.visible = kind !== 'line';
    t.edge.visible = kind !== 'line';
    t.line.visible = kind === 'line';
    if (kind === 'line') t.line.scale.set(opts.width || 1.6, 1, r);
    else {
      t.fill.scale.setScalar(t.grow ? 0.01 : r);
      t.edge.scale.setScalar(r);
    }
    root.add(t.g);
    teles.push(t);
    return t;
  }
  function endTele(t) {
    if (!t) return;
    const i = teles.indexOf(t);
    if (i >= 0) teles.splice(i, 1);
    root.remove(t.g);
    t.follow = null;
    telePool.push(t);
  }
  function updateTeles(dt, time) {
    for (let i = teles.length - 1; i >= 0; i--) {
      const t = teles[i];
      t.age += dt;
      const k = clamp(t.age / t.dur, 0, 1);
      if (t.follow) t.g.position.set(t.follow.x, (t.follow.y || 0) + t.y, t.follow.z);
      if (t.kind !== 'line') t.fill.scale.setScalar(Math.max(0.01, t.r * (t.grow ? k : 0.25 + 0.75 * k)));
      const blink = 0.5 + 0.5 * Math.sin(time * (10 + k * 25));
      t.mat.opacity = 0.18 + 0.22 * k + (k > 0.7 ? 0.15 * blink : 0);
      t.edgeMat.opacity = 0.6 + 0.4 * blink;
      if (t.age > t.dur + 0.15 && !t.keep) endTele(t);
    }
  }

  // ---------- 冰地（icepatch／deathpatch） ----------
  const zones = [];
  const ZONE_MAT = new THREE.MeshBasicMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.45, depthWrite: false, fog: false });
  function iceZone(x, z, r, dur) {
    const mesh = new THREE.Mesh(DISC, ZONE_MAT);
    mesh.position.set(x, 0.05, z);
    mesh.scale.setScalar(r);
    root.add(mesh);
    zones.push({ x, z, r, left: dur, mesh });
    burst(new THREE.Vector3(x, 0.3, z), 0xb3e5fc, 10, 4, 0.8);
  }

  // ---------- 子彈（冰彈、箭、雪球…） ----------
  const projs = [];
  function shoot(m, kind, from, target, speed, opts = {}) {
    if (projs.length >= MAX_PROJ) return;
    const mesh = new THREE.Mesh(PROJ_GEO[kind] || PROJ_GEO.bolt, PROJ_MAT[kind] || PROJ_MAT.bolt);
    mesh.scale.setScalar(opts.scale || 1);
    mesh.position.copy(from);
    root.add(mesh);
    const dir = target.clone().sub(from);
    const dist = dir.length();
    dir.normalize();
    const v = dir.multiplyScalar(speed);
    const g = PROJ_GRAV[kind] || 0;
    if (g) v.y += (g * dist) / speed / 2; // 拋物線：抵消地心吸力
    projs.push({ kind, mesh, v, g, dmg: opts.damage ?? m.dmg, slow: opts.slow || null, life: opts.life || dist / speed + 1.5, owner: m, from: m.pos.clone(), r: PROJ_R[kind] * (opts.scale || 1), splash: kind === 'boulder' ? 2.6 * (opts.scale || 1) : 0 });
  }
  const segPt = new THREE.Vector3();
  function updateProjs(dt, player) {
    for (let i = projs.length - 1; i >= 0; i--) {
      const p = projs[i];
      p.life -= dt;
      const pos = p.mesh.position;
      const prev = tmp.copy(pos);
      p.v.y -= p.g * dt;
      const step = p.v.length() * dt;
      const dir = tmp2.copy(p.v).normalize();
      let hitWall = null;
      const boxes = boxesNear(pos.x, pos.z, step + 2);
      if (boxes.length || dir.y < 0) hitWall = raycastBoxes(prev, dir, step + p.r * 0.5, boxes, { bullets: true });
      pos.addScaledVector(p.v, dt);
      if (p.kind === 'web') p.mesh.rotation.z += dt * 8;
      else p.mesh.lookAt(pos.x + p.v.x, pos.y + p.v.y, pos.z + p.v.z);
      if (p.kind === 'boulder' || p.kind === 'snowball') p.mesh.rotateX(dt * 10);
      // 打中玩家（腳 → 眼一條線）
      let hitPlayer = false;
      if (player && player.alive) {
        const a = player.pos;
        const top = player.eye.y;
        segPt.set(a.x, clamp(pos.y, a.y + 0.2, top), a.z);
        if (segPt.distanceTo(pos) < p.r + PLAYER_R) hitPlayer = true;
      }
      if (hitPlayer) {
        player.hurt(p.dmg, { from: p.from, kind: p.kind === 'boulder' ? 'boulder' : 'ice' });
        if (p.slow) player.slow(p.slow[0], p.slow[1]);
        if (p.kind === 'glob') iceZone(player.pos.x, player.pos.z, 2.8, 4);
        if (p.splash && onShake) onShake(0.5);
        play(p.kind === 'boulder' ? 'iceSlam' : 'iceCrack');
        burst(pos, p.kind === 'glob' ? 0xc6ff00 : 0xb3e5fc, p.kind === 'boulder' ? 16 : 6, 5, p.kind === 'boulder' ? 1.4 : 0.6);
        killProj(i);
        continue;
      }
      if (hitWall || pos.y < 0 || p.life <= 0) {
        if (p.splash && player && player.alive && player.pos.distanceTo(pos) < p.splash) player.hurt(p.dmg * 0.6, { from: p.from, kind: 'boulder' });
        if (p.kind === 'glob' && p.life > 0) iceZone(pos.x, pos.z, 2.6, 4.5);
        burst(hitWall ? new THREE.Vector3(hitWall.point.x, hitWall.point.y, hitWall.point.z) : pos, p.kind === 'glob' ? 0xc6ff00 : 0xb3e5fc, p.kind === 'boulder' ? 14 : 4, 4, p.kind === 'boulder' ? 1.3 : 0.5);
        if (p.kind === 'boulder') play('iceSlam');
        killProj(i);
      }
    }
  }
  function killProj(i) {
    const p = projs[i];
    root.remove(p.mesh);
    projs.splice(i, 1);
  }

  // ---------- 冰柱跌（hail） ----------
  const icicles = []; // { x, z, r, t, dmg, tele, mesh }
  function hail(m, player) {
    for (let i = 0; i < 5; i++) {
      const x = player.pos.x + (i ? rand(-4.5, 4.5) : 0);
      const z = player.pos.z + (i ? rand(-4.5, 4.5) : 0);
      const tl = tele('circle', x, z, 2.2, 1.1, { color: 'slow' });
      const mesh = new THREE.Mesh(ICICLE, ICICLE_MAT);
      mesh.visible = false;
      root.add(mesh);
      icicles.push({ x, z, r: 2.2, t: 0, dmg: m.dmg * 0.8, tele: tl, mesh, from: m.pos.clone() });
    }
  }
  function updateIcicles(dt, player) {
    for (let i = icicles.length - 1; i >= 0; i--) {
      const c = icicles[i];
      c.t += dt;
      const fall = clamp((c.t - 0.75) / 0.35, 0, 1);
      c.mesh.visible = c.t > 0.75;
      c.mesh.position.set(c.x, 12 * (1 - fall) + 1.3, c.z);
      if (c.t >= 1.1 && !c.done) {
        c.done = true;
        burst(new THREE.Vector3(c.x, 0.4, c.z), 0xd6f4ff, 8, 5, 0.9);
        play('iceCrack');
        if (player.alive && Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < c.r && player.pos.y < 2.5) player.hurt(c.dmg, { from: c.from, kind: 'ice' });
      }
      if (c.t > 1.4) {
        root.remove(c.mesh);
        icicles.splice(i, 1);
      }
    }
  }

  // ---------- 醫療光線 ----------
  const beams = [];
  function beam(a, b) {
    const mesh = new THREE.Mesh(BEAM_GEO, BEAM_MAT);
    mesh.position.copy(a);
    mesh.lookAt(b);
    mesh.scale.set(1, 1, a.distanceTo(b));
    root.add(mesh);
    beams.push({ mesh, left: 0.45 });
  }

  // ---------- 冰怪 ----------
  function spawn(typeId, x, z, { level = 1 } = {}) {
    const def = ICE_MONSTERS[typeId];
    if (!def) return null;
    const model = buildMonster(def);
    const lv = Math.max(1, level);
    const size = def.size || 1;
    const m = {
      id: seedN,
      seed: (seedN++ * 1.618) % 6.28,
      type: def.id,
      def,
      name: def.name,
      level: lv,
      maxHp: Math.round(def.hp * (1 + 0.35 * (lv - 1)) * (modeRules.hpMul ?? 1)),
      hp: 0,
      dmg: Math.max(1, Math.round(def.damage * (1 + 0.2 * (lv - 1)) * (modeRules.damageMul ?? 1))),
      speed: def.speed,
      iceBalls: Math.max(1, Math.round(def.iceBalls * (1 + 0.3 * (lv - 1)))),
      boss: !!def.boss,
      size,
      radius: (model.quad ? 0.55 : 0.45) * size * (def.family === 'golem' || def.family === 'yeti' || def.family === 'mech' ? 1.4 : 1),
      height: model.height * size,
      pos: new THREE.Vector3(x, 0, z),
      home: new THREE.Vector3(x, 0, z),
      yaw: Math.random() * PI * 2,
      obj: model.obj,
      rig: model.rig,
      model,
      hits: model.hits,
      anim: { phase: Math.random() * 6, moving: 0, atk: -1, atkKind: 'swing', crouch: 0, air: false },
      has: new Set(def.abilities),
      cd: {},
      action: null,
      aggro: false,
      dead: false,
      flash: 0,
      reveal: 0,
      poison: null,
      burn: 0,
      wander: null,
      stuck: 0,
      lastPos: new THREE.Vector3(x, 0, z),
      side: Math.random() < 0.5 ? -1 : 1,
      sideT: 0,
      bar: null,
      barShow: 0,
      meshes: [],
    };
    m.hp = m.maxHp;
    // 一開始所有能力冷卻打亂（唔好一齊放）
    for (const a of def.abilities) m.cd[a] = rand(0.5, 3);
    model.obj.traverse((o) => {
      if (o.isMesh) {
        o.userData.mat = o.material;
        m.meshes.push(o);
      }
    });
    const boxes = boxesNear(x, z, 3);
    resolveCircle(m.pos, m.radius, m.height, boxes);
    m.pos.y = model.float ? 0 : groundUnder(m.pos.x, m.pos.z, m.radius, 0.5, boxes);
    m.obj.position.copy(m.pos);
    m.obj.rotation.y = m.yaw;
    root.add(m.obj);
    list.push(m);
    if (m.has.has('invis')) setLook(m, INVIS_MAT);
    return m;
  }

  function setLook(m, mat) {
    for (const o of m.meshes) o.material = mat || o.userData.mat;
    m.look = mat;
  }

  // 由 chunk 揀冰怪（越遠越勁）
  // 2026-12-06 Issue #33「when you go further theres no monsters spawning」：city.js 喺前面 6 段（360 米外）先起新段，
  //   以前即刻 spawn → 下一格 update 見佢哋 > 260 米就當「太遠」清走晒 → 頭 4 段之後冇怪。
  //   而家：段太遠就排隊（pending），玩家行到 SPAWN_AHEAD 米內先放出嚟。
  const pending = [];
  let lastPz = null;
  // 🎚️ 難度（data/iceMonsters.js MONSTER_MODE_RULES）：spawnForChunk 嗰陣記低；spawn（連叫細佬）、出招、發現玩家都用
  let modeRules = MONSTER_MODE_RULES.easy;
  let hideDist = HIDE_DIST; // ⚡ bunker.js 跟畫質設（低畫質早啲收埋遠處冰怪，每隻 ~20 個 draw call）
  const maxActive = () => modeRules.maxActive ?? MONSTER_MAX_ACTIVE;
  const chunkAhead = (chunk, pz) => pz - Math.max(chunk.z0, chunk.z1); // 正數 = 喺玩家前面幾遠（-z 係前）
  function spawnForChunk(chunk, mode = 'easy', distanceKm = 0) {
    modeRules = MONSTER_MODE_RULES[mode] || MONSTER_MODE_RULES.easy;
    if (lastPz === null || chunkAhead(chunk, lastPz) > SPAWN_AHEAD) {
      pending.push({ chunk, mode, distanceKm });
      return [];
    }
    return spawnChunkNow(chunk, mode, distanceKm);
  }
  function updatePending(pz) {
    lastPz = pz;
    for (let i = pending.length - 1; i >= 0; i--) {
      const p = pending[i];
      const ahead = chunkAhead(p.chunk, pz);
      if (pz - Math.min(p.chunk.z0, p.chunk.z1) < -BEHIND_DESPAWN) pending.splice(i, 1); // 成段喺後面好遠（例如傳送咗）：唔使出
      else if (ahead <= SPAWN_AHEAD) {
        pending.splice(i, 1);
        spawnChunkNow(p.chunk, p.mode, p.distanceKm);
      }
    }
  }
  function spawnChunkNow(chunk, mode = 'easy', distanceKm = 0) {
    const rules = MONSTER_MODE_RULES[mode] || MONSTER_MODE_RULES.easy;
    const km = RUN_MODES[mode]?.km || 1;
    const p = clamp(distanceKm / km, 0, 1);
    const maxTier = Math.round(lerp(rules.tier0, rules.tier1, p));
    const minTier = Math.max(1, maxTier - 2);
    const baseLevel = lerp(rules.level0, rules.level1, p);
    const out = [];
    let alive = list.filter((m) => !m.dead && !m.boss).length;
    const pool = ICE_MONSTER_LIST.filter((d) => !d.boss && d.tier <= maxTier && d.tier >= minTier);
    const pick = (hint) => {
      let total = 0;
      const w = pool.map((d) => {
        let k = d.weight * (d.tier === maxTier ? 1.3 : 1);
        if (hint && d.tier === hint) k *= 1.6;
        total += k;
        return k;
      });
      let r = Math.random() * total;
      for (let i = 0; i < pool.length; i++) if ((r -= w[i]) <= 0) return pool[i];
      return pool[pool.length - 1];
    };
    for (const s of chunk.spawns || []) {
      if (alive >= maxActive()) break;
      if (Math.random() > rules.density) continue;
      const def = pick(s.tier);
      if (!def) continue;
      const n = Math.round(rand(def.pack[0], def.pack[1] + 0.49));
      for (let i = 0; i < n && alive < maxActive(); i++) {
        const a = Math.random() * PI * 2;
        const rr = i ? rand(1.5, 3.5) : 0;
        const m = spawn(def.id, s.x + Math.cos(a) * rr, s.z + Math.sin(a) * rr, { level: baseLevel + rand(-0.15, 0.25) });
        if (m) { out.push(m); alive++; }
      }
    }
    if (chunk.boss) {
      const bosses = ICE_MONSTER_LIST.filter((d) => d.boss && rules.boss.includes(d.tier) && d.tier <= Math.max(maxTier, rules.boss[0]));
      if (bosses.length) {
        // 最高嗰個 tier 機會大啲
        const top = Math.max(...bosses.map((d) => d.tier));
        const choices = bosses.filter((d) => d.tier === top || Math.random() < 0.4);
        const def = choices[Math.floor(Math.random() * choices.length)];
        const m = spawn(def.id, chunk.boss.x, chunk.boss.z, { level: baseLevel });
        if (m) out.push(m);
      }
    }
    return out;
  }

  // ---------- ♻️ 喺玩家附近補怪（見檔頭 RECYCLE_／REFILL_） ----------
  // bunker.js：mobs.setArea({ x0, x1, zStart, zEnd, mode })：街嘅闊度 + 起點／終點（終點 Safe Zone 附近唔出）
  let area = null;
  let refillT = 4;
  function pickDef(mode, p, bossOk = false) {
    const rules = MONSTER_MODE_RULES[mode] || MONSTER_MODE_RULES.easy;
    const maxTier = Math.round(lerp(rules.tier0, rules.tier1, p));
    const minTier = Math.max(1, maxTier - 2);
    const pool = ICE_MONSTER_LIST.filter((d) => !d.boss && d.tier <= maxTier && d.tier >= minTier);
    let total = 0;
    const w = pool.map((d) => (total += d.weight * (d.tier === maxTier ? 1.3 : 1)));
    const r = Math.random() * total;
    return pool[w.findIndex((x) => r <= x)] || pool[pool.length - 1];
  }
  function spotFree(x, z) {
    if (!area) return false;
    if (x < area.x0 + 3 || x > area.x1 - 3) return false;
    if (z > area.zStart - 15 || z < area.zEnd + 45) return false; // 起點同 Safe Zone 附近唔出
    for (const b of boxesNear(x, z, 2)) {
      if (b.y0 > 2.2 || b.y1 < 0.4) continue;
      if (x > b.x0 - 1.2 && x < b.x1 + 1.2 && z > b.z0 - 1.2 && z < b.z1 + 1.2) return false;
    }
    return true;
  }
  function updateRefill(dt, player) {
    if (!area || !player.alive) return;
    refillT -= dt;
    if (refillT > 0) return;
    const rules = MONSTER_MODE_RULES[area.mode] || MONSTER_MODE_RULES.easy;
    refillT = rand(REFILL_EVERY[0], REFILL_EVERY[1]) / Math.sqrt(Math.max(0.4, rules.density));
    const P = player.pos;
    let near = 0;
    let alive = 0;
    for (const m of list) {
      if (m.dead || m.boss) continue;
      alive++;
      if (Math.hypot(m.pos.x - P.x, m.pos.z - P.z) < REFILL_NEAR) near++;
    }
    const cap = maxActive();
    if (alive >= cap || near >= Math.round(cap * REFILL_SHARE)) return;
    // 位：前面（-z）同兩邊多啲，唔喺正後面
    let x = 0, z = 0, ok = false;
    for (let t = 0; t < 10 && !ok; t++) {
      const a = rand(-1.9, 1.9); // 0 = 正前面
      const r = rand(REFILL_MIN, REFILL_MAX);
      x = P.x + Math.sin(a) * r;
      z = P.z - Math.cos(a) * r;
      ok = spotFree(x, z);
    }
    if (!ok) return;
    const p = clamp((area.zStart - P.z) / Math.max(1, area.zStart - area.zEnd), 0, 1);
    const def = pickDef(area.mode, p);
    if (!def) return;
    const level = lerp(rules.level0, rules.level1, p) + rand(-0.15, 0.25);
    const n = Math.min(cap - alive, Math.round(rand(def.pack[0], def.pack[1] + 0.49)));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2;
      const rr = i ? rand(1.5, 3.5) : 0;
      const sx = x + Math.cos(a) * rr, sz = z + Math.sin(a) * rr;
      if (i && !spotFree(sx, sz)) continue;
      const m = spawn(def.id, sx, sz, { level });
      if (m) burst(m.pos.clone().setY(0.4), def.glow || 0x80deea, 8, 4, 0.45); // 由冰地爬出嚟
    }
  }

  // ---------- 打／死 ----------
  function damage(m, amount, { head = false, from = null, kind = 'bullet', over = 0 } = {}) {
    if (!m || m.dead) return { killed: false, hp: 0 };
    if (kind === 'poison' && over > 0) {
      m.poison = { left: over, dps: amount / over };
      m.aggro = true;
      return { killed: false, hp: m.hp };
    }
    let k = 1;
    let blocked = false;
    if (kind === 'fire') k *= 1.5;
    if (from && m.has.has('shield') && !head && (kind === 'bullet' || kind === 'arrow' || kind === 'melee')) {
      const fx = from.x - m.pos.x;
      const fz = from.z - m.pos.z;
      const d = Math.hypot(fx, fz) || 1;
      const dot = (fx / d) * Math.sin(m.yaw) + (fz / d) * Math.cos(m.yaw);
      if (dot > 0.35 && !(m.action && m.action.kind !== 'melee')) {
        k *= 0.3;
        blocked = true;
        burst(m.pos.clone().setY(m.pos.y + m.height * 0.5).addScaledVector(new THREE.Vector3(Math.sin(m.yaw), 0, Math.cos(m.yaw)), m.radius + 0.4), 0x80deea, 3, 4, 0.5);
      }
    }
    if (m.def.armour && !head && kind === 'bullet') k *= 0.8;
    const dmg = amount * k;
    m.hp -= dmg;
    m.flash = 0.08;
    m.reveal = 2.5;
    m.barShow = 4;
    if (!m.aggro) {
      m.aggro = true;
      if (m.boss || m.def.tier >= 3) play('iceRoar');
    }
    if (m.hp <= 0) {
      kill(m);
      return { killed: true, hp: 0, blocked };
    }
    if (Math.random() < 0.35) play('iceCrack');
    return { killed: false, hp: m.hp, blocked };
  }

  function kill(m, { silent = false } = {}) {
    if (m.dead) return;
    m.dead = true;
    m.hp = 0;
    if (m.action?.tele) endTele(m.action.tele);
    m.action = null;
    const center = m.pos.clone();
    center.y += m.height * 0.5;
    if (!silent) {
      const n = Math.min(60, Math.round(10 + m.height * 6 + (m.boss ? 30 : 0)));
      burst(center, m.def.tint, n, 5 + m.size * 1.5, Math.min(2.4, 0.7 + m.size * 0.4));
      burst(center, m.def.glow, Math.round(n / 4), 6, 0.6);
      play('iceShatter');
      if (m.boss && onShake) onShake(0.8);
      if (m.has.has('shardburst')) radial(m, 10, m.dmg * 0.6);
      if (m.has.has('deathpatch')) iceZone(m.pos.x, m.pos.z, 3.2, 5);
      api.onKill?.({ type: m.type, def: m.def, pos: m.pos.clone(), iceBalls: m.iceBalls, boss: m.boss, level: m.level, monster: m });
    }
    root.remove(m.obj);
    if (m.bar) root.remove(m.bar);
  }

  function radial(m, n, dmg) {
    const c = m.pos.clone();
    c.y += m.height * 0.55;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + m.seed;
      const t = c.clone().add(new THREE.Vector3(Math.cos(a) * 10, -0.6, Math.sin(a) * 10));
      shoot(m, 'shard', c, t, 20, { damage: dmg, life: 1.2 });
    }
  }

  // ---------- 射線（槍） ----------
  const hitC = new THREE.Vector3();
  function raycast(origin, dir, max = 200) {
    let best = null;
    for (const m of list) {
      if (m.dead || !m.obj.visible) continue;
      // 粗略：一個大波
      const cy = m.pos.y + m.height * 0.5;
      const ox = m.pos.x - origin.x, oy = cy - origin.y, oz = m.pos.z - origin.z;
      const t0 = ox * dir.x + oy * dir.y + oz * dir.z;
      const big = m.height * 0.75 + m.radius;
      if (t0 < -big || t0 > max + big) continue;
      const d2 = ox * ox + oy * oy + oz * oz - t0 * t0;
      if (d2 > big * big) continue;
      const sn = Math.sin(m.yaw), cs = Math.cos(m.yaw);
      for (const h of m.hits) {
        const hz = h.z * m.size;
        hitC.set(m.pos.x + sn * hz, m.pos.y + h.y * m.size + (m.model.float ? Math.sin(performance.now() / 1000 * 2.2 + m.seed) * 0.15 * m.size : 0), m.pos.z + cs * hz);
        const r = h.r * m.size;
        const lx = hitC.x - origin.x, ly = hitC.y - origin.y, lz = hitC.z - origin.z;
        const tc = lx * dir.x + ly * dir.y + lz * dir.z;
        if (tc < 0) continue;
        const dd = lx * lx + ly * ly + lz * lz - tc * tc;
        if (dd > r * r) continue;
        const t = tc - Math.sqrt(r * r - dd);
        if (t > max || t < 0) continue;
        // 頭比身優先（同一隻：如果打中頭嘅距離同身差唔多，算頭）
        if (!best || t < best.dist - (h.head && best.monster === m ? 0.6 : 0) || (h.head && best.monster === m && t < best.dist + 0.6)) {
          best = { monster: m, dist: t, point: new THREE.Vector3(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t), head: !!h.head };
        }
      }
    }
    return best;
  }

  function inRadius(center, r) {
    const out = [];
    for (const m of list) {
      if (m.dead) continue;
      tmp.copy(m.pos);
      tmp.y += m.height * 0.5;
      if (tmp.distanceTo(center) < r + m.radius) out.push(m);
    }
    return out;
  }

  // ---------- 行動 ----------
  function start(m, kind, dur, extra = {}) {
    m.action = { kind, t: 0, dur, ...extra };
    m.anim.atk = 0;
    m.anim.atkKind = extra.anim || 'swing';
    m.reveal = Math.max(m.reveal, dur + 0.5);
  }

  function los(m, player) {
    if (!raycastWorld) return true;
    const o = tmp.copy(m.pos);
    o.y += m.height * 0.75;
    const d = tmp2.copy(player.eye).sub(o);
    const len = d.length();
    d.divideScalar(len);
    const hit = raycastWorld(o.clone(), d.clone(), len);
    return !hit || hit.dist > len - 0.5;
  }

  function chooseAction(m, player, d, dy) {
    const H = m.has;
    const ready = (a) => H.has(a) && m.cd[a] <= 0;
    const near = d < m.def.reach + m.radius + 0.5 && Math.abs(dy) < 2.2;
    if (ready('explode') && d < 2.8) {
      const t = tele('circle', m.pos.x, m.pos.z, 3.6, 1.0, { color: 'explode', follow: m.pos });
      start(m, 'explode', 1.0, { tele: t, anim: 'scream' });
      play('iceWarn');
      return;
    }
    if (ready('scream') && d < 13) {
      m.cd.scream = 9 + rand(0, 3);
      const t = tele('circle', m.pos.x, m.pos.z, 12, 1.1, { color: 'scream', grow: true, follow: m.pos });
      start(m, 'scream', 1.1, { tele: t, anim: 'scream' });
      sfx('iceScream', m, player);
      return;
    }
    if (ready('slam') && d < (m.def.slamR || 4.5) * 0.85 && Math.abs(dy) < 2) {
      m.cd.slam = 5 + rand(0, 2);
      const R = (m.def.slamR || 4.5) * (m.boss ? 1 : 1);
      const t = tele('circle', m.pos.x, m.pos.z, R, 0.95, { color: 'danger', follow: m.pos });
      start(m, 'slam', 0.95, { tele: t, anim: 'slam', R });
      return;
    }
    if (ready('quills') && d < 16) {
      m.cd.quills = 6 + rand(0, 2);
      const t = tele('circle', m.pos.x, m.pos.z, 3, 0.7, { color: 'summon', follow: m.pos });
      start(m, 'quills', 0.7, { tele: t, anim: 'scream' });
      return;
    }
    if (near) {
      if (H.has('melee') || H.has('biteSlow') || H.has('frostTouch')) {
        if ((m.cd.melee || 0) <= 0) {
          m.cd.melee = 0.9 + rand(0, 0.4);
          start(m, 'melee', 0.75, { anim: m.model.quad ? 'bite' : 'swing' });
          return;
        }
      }
    }
    if (ready('leap') && d > 5 && d < 15 && Math.abs(dy) < 2.5) {
      m.cd.leap = 6 + rand(0, 3);
      const target = player.pos.clone();
      const t = tele('circle', target.x, target.z, 2.6 * Math.max(1, m.size * 0.7), 0.75, { color: 'danger' });
      start(m, 'leap', 0.75 + 0.6, { tele: t, target, from: m.pos.clone(), anim: 'slam' });
      return;
    }
    if (ready('charge') && d > 5 && d < 20 && Math.abs(dy) < 2 && los(m, player)) {
      m.cd.charge = 7 + rand(0, 3);
      const yaw = Math.atan2(player.pos.x - m.pos.x, player.pos.z - m.pos.z);
      const len = Math.min(20, d + 4);
      const t = tele('line', m.pos.x, m.pos.z, len, 0.75, { color: 'line', yaw: yaw + PI, width: 1.6 + m.radius });
      start(m, 'charge', 0.75 + len / (m.speed * 3.4), { tele: t, yaw, len, hit: false, anim: 'swing' });
      return;
    }
    if (ready('summon') && m.aggro && d < 30) {
      m.cd.summon = 12 + rand(0, 4);
      const t = tele('circle', m.pos.x, m.pos.z, 3.5, 0.9, { color: 'summon', follow: m.pos });
      start(m, 'summon', 0.9, { tele: t, anim: 'summon' });
      sfx('iceCast', m, player);
      return;
    }
    if (ready('heal')) {
      const hurt = list.filter((o) => o !== m && !o.dead && o.hp < o.maxHp * 0.85 && o.pos.distanceTo(m.pos) < 12);
      if (hurt.length) {
        m.cd.heal = 5;
        start(m, 'heal', 0.7, { anim: 'cast', who: hurt.slice(0, 3) });
        return;
      }
      m.cd.heal = 1;
    }
    if (ready('hail') && d < 32) {
      m.cd.hail = 7 + rand(0, 3);
      start(m, 'hail', 0.6, { anim: 'summon' });
      return;
    }
    if (ready('icepatch') && d < 26) {
      m.cd.icepatch = 8 + rand(0, 3);
      const t = tele('circle', player.pos.x, player.pos.z, 3.2, 0.9, { color: 'slow' });
      start(m, 'icepatch', 0.9, { tele: t, at: player.pos.clone(), anim: 'cast' });
      return;
    }
    if (ready('teleport') && (d < 4 || d > 24) && m.aggro) {
      m.cd.teleport = 7 + rand(0, 3);
      start(m, 'teleport', 0.45, { anim: 'cast' });
      return;
    }
    const rng = m.def.ranged;
    const shooter = rng && (H.has('ranged') || H.has('volley'));
    if (shooter && (m.cd.ranged ?? 0) <= 0 && d < rng.range && d > 3) {
      if (los(m, player)) {
        m.cd.ranged = rng.every * rand(0.85, 1.2);
        const kind = rng.proj === 'arrow' ? 'bow' : rng.proj === 'boulder' || rng.proj === 'snowball' ? 'throw' : 'cast';
        start(m, 'ranged', rng.proj === 'arrow' ? 0.8 : 0.6, { anim: kind, volley: H.has('volley') });
        return;
      }
      m.cd.ranged = 0.4; // 睇唔到：遲啲再試
    }
  }

  function runAction(m, dt, player, d) {
    const a = m.action;
    a.t += dt;
    const k = a.t / a.dur;
    m.anim.atk = clamp(k, 0, 1);
    const hitTime = (x) => a.t >= x && !a.fired && (a.fired = true);
    switch (a.kind) {
      case 'melee': {
        if (hitTime(0.42)) {
          const dy = player.pos.y - m.pos.y;
          if (player.alive && d < m.def.reach + m.radius + 1.0 && Math.abs(dy) < 2.3) {
            player.hurt(m.dmg, { from: m.pos, kind: 'melee' });
            if (m.has.has('biteSlow')) player.slow(2, 0.6);
            if (m.has.has('frostTouch')) player.slow(1.5, 0.65);
            play(m.model.quad ? 'iceBite' : 'iceCrack');
          }
        }
        break;
      }
      case 'slam': {
        if (hitTime(a.dur - 0.02)) {
          sfx('iceSlam', m, player);
          if (onShake && d < 25) onShake(m.boss ? 0.7 : 0.35);
          burst(m.pos.clone().setY(0.3), 0xe1f5fe, 14, 6, 1);
          if (player.alive && d < a.R && player.pos.y - m.pos.y < 1.1) player.hurt(m.dmg * 1.2, { from: m.pos, kind: 'slam' });
        }
        break;
      }
      case 'leap': {
        const prep = 0.75;
        if (a.t < prep) {
          m.anim.crouch = a.t / prep;
          m.anim.atk = -1;
        } else {
          const f = clamp((a.t - prep) / (a.dur - prep), 0, 1);
          m.anim.crouch = 0;
          m.anim.air = f < 1;
          m.pos.x = lerp(a.from.x, a.target.x, f);
          m.pos.z = lerp(a.from.z, a.target.z, f);
          m.pos.y = lerp(a.from.y, a.target.y, f) + Math.sin(f * PI) * (3 + m.size);
          m.yaw = Math.atan2(a.target.x - a.from.x, a.target.z - a.from.z);
          m.anim.atk = 0.5 + f * 0.25;
          if (f >= 1 && !a.fired) {
            a.fired = true;
            m.anim.air = false;
            sfx('iceSlam', m, player);
            if (onShake && d < 25) onShake(0.4);
            burst(m.pos.clone().setY(0.3), 0xe1f5fe, 12, 5, 1);
            const R = 2.6 * Math.max(1, m.size * 0.7);
            if (player.alive && Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z) < R && player.pos.y - m.pos.y < 1.3) player.hurt(m.dmg * 1.3, { from: a.from, kind: 'leap' });
          }
        }
        break;
      }
      case 'charge': {
        const prep = 0.75;
        m.yaw = a.yaw;
        if (a.t >= prep) {
          m.anim.atk = 0.6;
          const sp = m.speed * 3.4;
          const step = sp * dt;
          const before = m.pos.clone();
          m.pos.x += Math.sin(a.yaw) * step;
          m.pos.z += Math.cos(a.yaw) * step;
          a.moved = (a.moved || 0) + step;
          if (!m.has.has('phase')) {
            const boxes = boxesNear(m.pos.x, m.pos.z, m.radius + 2);
            if (resolveCircle(m.pos, m.radius, m.height, boxes) && m.pos.distanceTo(before) < step * 0.4) a.t = a.dur; // 撞牆停
          }
          if (!a.hit && player.alive && Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z) < m.radius + 1.0 && Math.abs(player.pos.y - m.pos.y) < 2) {
            a.hit = true;
            player.hurt(m.dmg * 1.4, { from: before, kind: 'charge' });
            play('iceSlam');
          }
          if (Math.random() < 0.4) burst(m.pos.clone().setY(0.2), 0xe1f5fe, 1, 2, 0.5);
          if (a.moved >= a.len) a.t = a.dur;
        } else m.anim.crouch = a.t / prep * 0.6;
        break;
      }
      case 'ranged': {
        if (hitTime(a.dur * 0.6)) {
          const rng = m.def.ranged;
          const from = m.pos.clone();
          from.y += m.height * (m.model.quad ? 0.55 : 0.78);
          from.x += Math.sin(m.yaw) * (m.radius + 0.3);
          from.z += Math.cos(m.yaw) * (m.radius + 0.3);
          const target = player.eye.clone();
          target.y -= 0.45;
          // 少少預判
          const n = a.volley ? 3 : 1;
          const dmg = m.boss && rng.proj === 'boulder' ? m.dmg * 1.1 : m.dmg;
          for (let i = 0; i < n; i++) {
            const t = target.clone();
            if (n > 1) {
              const side = (i - 1) * 2.2;
              t.x += Math.cos(m.yaw) * side;
              t.z -= Math.sin(m.yaw) * side;
            }
            shoot(m, rng.proj, from, t, rng.speed, { damage: dmg, slow: rng.slow, scale: m.boss ? 1.5 : 1 });
          }
          sfx(rng.proj === 'boulder' || rng.proj === 'snowball' ? 'iceThrow' : 'iceCast', m, player);
        }
        break;
      }
      case 'explode': {
        m.speed = m.def.speed * 0.4;
        if (hitTime(a.dur - 0.01)) {
          play('iceBoom');
          if (onShake) onShake(0.5);
          if (player.alive && m.pos.distanceTo(player.pos) < 3.6) player.hurt(m.dmg, { from: m.pos, kind: 'explosion' });
          // 炸埋附近啲冰怪（細細力）
          for (const o of inRadius(m.pos, 3.6)) if (o !== m) damage(o, m.dmg * 0.5, { kind: 'explosion' });
          kill(m);
        }
        break;
      }
      case 'scream': {
        if (hitTime(a.dur - 0.02)) {
          if (player.alive && d < 12) {
            player.slow(3, 0.45);
            player.hurt(m.dmg * 0.4, { from: m.pos, kind: 'scream' });
          }
        }
        break;
      }
      case 'quills': {
        if (hitTime(a.dur - 0.02)) radial(m, m.boss ? 16 : 10, m.dmg * 0.55);
        break;
      }
      case 'summon': {
        if (hitTime(a.dur - 0.02) && m.def.summon) {
          const minions = list.filter((o) => !o.dead && o.summoner === m).length;
          const cap = m.boss ? 6 : 3;
          const n = Math.min(2 + (m.boss ? 1 : 0), cap - minions, maxActive() + 6 - list.filter((o) => !o.dead).length);
          for (let i = 0; i < n; i++) {
            const ang = m.yaw + (i - (n - 1) / 2) * 0.9;
            const s = spawn(m.def.summon, m.pos.x + Math.sin(ang) * 2.5 * m.size, m.pos.z + Math.cos(ang) * 2.5 * m.size, { level: Math.max(1, m.level - 0.5) });
            if (s) {
              s.summoner = m;
              s.aggro = true;
              s.iceBalls = Math.max(1, Math.round(s.iceBalls / 2));
              burst(s.pos.clone().setY(0.5), m.def.glow, 8, 3, 0.6);
            }
          }
        }
        break;
      }
      case 'heal': {
        if (hitTime(a.dur * 0.5)) {
          sfx('iceHeal', m, player);
          const from = m.pos.clone().setY(m.pos.y + m.height * 0.8);
          for (const o of a.who) {
            if (o.dead) continue;
            o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.25);
            o.barShow = 2;
            beam(from, o.pos.clone().setY(o.pos.y + o.height * 0.6));
            burst(o.pos.clone().setY(o.pos.y + o.height * 0.6), 0x64ffda, 5, 2, 0.4);
          }
        }
        break;
      }
      case 'hail': {
        if (hitTime(a.dur * 0.6)) {
          hail(m, player);
          sfx('iceCast', m, player);
        }
        break;
      }
      case 'icepatch': {
        if (hitTime(a.dur - 0.02)) iceZone(a.at.x, a.at.z, 3.2, 6);
        break;
      }
      case 'teleport': {
        if (hitTime(a.dur * 0.6)) {
          burst(m.pos.clone().setY(m.pos.y + 1), m.def.glow, 10, 4, 0.6);
          for (let tries = 0; tries < 8; tries++) {
            const ang = Math.random() * PI * 2;
            const r = rand(7, 11);
            const x = player.pos.x + Math.cos(ang) * r;
            const z = player.pos.z + Math.sin(ang) * r;
            const boxes = boxesNear(x, z, m.radius + 1);
            const test = new THREE.Vector3(x, 0, z);
            resolveCircle(test, m.radius, m.height, boxes);
            if (test.distanceTo(new THREE.Vector3(x, 0, z)) < 0.2) {
              m.pos.set(x, groundUnder(x, z, m.radius, 0.5, boxes), z);
              break;
            }
          }
          burst(m.pos.clone().setY(m.pos.y + 1), m.def.glow, 10, 4, 0.6);
          sfx('iceTeleport', m, player);
        }
        break;
      }
    }
    if (m.action === a && a.t >= a.dur) {
      if (a.tele) endTele(a.tele);
      m.action = null;
      m.anim.atk = -1;
      m.anim.crouch = 0;
      m.anim.air = false;
      m.speed = m.def.speed;
    }
  }

  // ---------- 每格 ----------
  let bossRef = null;
  function update(dt, time, player) {
    dt = Math.min(dt, 0.05);
    const pz = player.pos.z;
    bossRef = null;
    let bossD = Infinity;
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      if (m.dead) { list.splice(i, 1); continue; }
      const dx = player.pos.x - m.pos.x;
      const dz = player.pos.z - m.pos.z;
      const d = Math.hypot(dx, dz);
      const dy = player.pos.y - m.pos.y;
      // 喺後面好遠 → 清走（city 都拆咗嗰段）
      const recycle = !m.boss && (m.pos.z - pz > RECYCLE_BEHIND || (d > RECYCLE_FAR && !(pz - m.pos.z > 0 && d < FAR_DESPAWN)));
      if (recycle || m.pos.z - pz > BEHIND_DESPAWN || d > FAR_DESPAWN) {
        kill(m, { silent: true });
        list.splice(i, 1);
        continue;
      }
      if (m.boss && d < bossD) { bossD = d; bossRef = m; }
      m.obj.visible = d < hideDist;
      if (d > SLEEP_DIST && !m.aggro) continue; // 💤

      // 狀態：毒、冷卻
      if (m.poison) {
        const t = Math.min(dt, m.poison.left);
        m.poison.left -= dt;
        m.hp -= m.poison.dps * t;
        if (Math.random() < dt * 4) burst(m.pos.clone().setY(m.pos.y + m.height * 0.6), 0x76ff03, 1, 1.5, 0.35);
        if (m.poison.left <= 0) m.poison = null;
        if (m.hp <= 0) { kill(m); continue; }
      }
      for (const k in m.cd) m.cd[k] -= dt * (modeRules.attackRate ?? 1); // 🎚️ Easy 出招慢啲

      // 發現玩家
      const stealth = clamp(player.stealth || 0, 0, 1);
      if (!m.aggro && player.alive && d < AGGRO_DIST * (modeRules.aggroMul ?? 1) * (m.boss ? 1.6 : 1) * (1 - 0.6 * stealth)) {
        m.aggro = true;
        if (m.boss || m.def.tier >= 4) sfx('iceRoar', m, player);
        else if (m.def.family === 'wolf') sfx('iceHowl', m, player);
      }
      if (m.aggro && (d > LOSE_DIST || !player.alive)) m.aggro = false;

      // 隱身
      if (m.has.has('invis')) {
        m.reveal -= dt;
        const show = d < 6.5 || m.reveal > 0;
        if (show && m.look === INVIS_MAT) setLook(m, null);
        else if (!show && m.look !== INVIS_MAT && m.flash <= 0) setLook(m, INVIS_MAT);
      }
      if (m.flash > 0) {
        m.flash -= dt;
        if (m.look !== FLASH_MAT) { m.prevLook = m.look; setLook(m, FLASH_MAT); }
        if (m.flash <= 0) setLook(m, m.prevLook === FLASH_MAT ? null : m.prevLook);
      }

      // 行動
      let want = 0; // 想行嘅速度
      let wx = 0, wz = 0;
      if (m.action) {
        runAction(m, dt, player, d);
        if (m.dead) continue;
      } else if (m.aggro && player.alive) {
        chooseAction(m, player, d, dy);
        if (!m.action) {
          const rng = m.def.ranged;
          const keep = rng && !m.has.has('melee') && !m.has.has('biteSlow') ? rng.range * 0.55 : 0;
          const stop = m.def.reach + m.radius + 0.2;
          if (keep && d < keep * 0.6) { wx = -dx / d; wz = -dz / d; want = m.speed * 0.7; } // 退後
          else if (keep && d < keep) { // 打橫行（風箏）
            m.sideT -= dt;
            if (m.sideT <= 0) { m.side *= -1; m.sideT = rand(1.5, 3); }
            wx = (-dz / d) * m.side; wz = (dx / d) * m.side; want = m.speed * 0.5;
          } else if (d > stop) { wx = dx / d; wz = dz / d; want = m.speed; }
        }
      } else {
        // 周圍行下
        if (!m.wander || m.wander.t <= 0) m.wander = { t: rand(2, 5), x: m.home.x + rand(-6, 6), z: m.home.z + rand(-6, 6), go: Math.random() < 0.6 };
        m.wander.t -= dt;
        const wdx = m.wander.x - m.pos.x, wdz = m.wander.z - m.pos.z;
        const wd = Math.hypot(wdx, wdz);
        if (m.wander.go && wd > 0.6) { wx = wdx / wd; wz = wdz / wd; want = m.speed * 0.3; }
      }

      // 卡住：打橫行一陣
      if (m.unstick > 0) {
        m.unstick -= dt;
        const ox = wx, oz = wz;
        wx = ox * 0.3 + -oz * m.side;
        wz = oz * 0.3 + ox * m.side;
        const l = Math.hypot(wx, wz) || 1;
        wx /= l; wz /= l;
      }

      // 冰地減慢（玩家喺入面）— 喺下面 zones 處理
      const moving = want > 0 && !m.action;
      if (moving) {
        m.pos.x += wx * want * dt;
        m.pos.z += wz * want * dt;
      }
      m.anim.moving = lerp(m.anim.moving, moving ? clamp(want / m.def.speed, 0.3, 1) : 0, Math.min(1, dt * 8));
      m.anim.phase += dt * (2 + want * 1.5 / Math.max(0.6, m.size));

      // 撞牆 + 企地
      const phase = m.has.has('phase');
      if (!phase && (moving || m.action)) {
        const boxes = boxesNear(m.pos.x, m.pos.z, m.radius + 2);
        resolveCircle(m.pos, m.radius, m.height, boxes);
        if (!(m.action && m.action.kind === 'leap' && m.anim.air)) m.pos.y = m.model.float ? 0 : groundUnder(m.pos.x, m.pos.z, m.radius, m.pos.y, boxes);
      }
      if (moving) {
        m.stuckT = (m.stuckT || 0) + dt;
        if (m.stuckT > 0.8) {
          if (m.pos.distanceTo(m.lastPos) < want * 0.8 * 0.25) { m.unstick = rand(0.6, 1.2); m.side = Math.random() < 0.5 ? -1 : 1; }
          m.lastPos.copy(m.pos);
          m.stuckT = 0;
        }
      }
      // 面向
      if (!m.action || (m.action.kind !== 'charge' && m.action.kind !== 'leap')) {
        let ty = m.yaw;
        if (m.aggro && player.alive) ty = Math.atan2(dx, dz);
        else if (moving) ty = Math.atan2(wx, wz);
        let dyaw = ty - m.yaw;
        while (dyaw > PI) dyaw -= 2 * PI;
        while (dyaw < -PI) dyaw += 2 * PI;
        m.yaw += dyaw * Math.min(1, dt * (m.boss ? 4 : 7));
      }
      m.obj.position.copy(m.pos);
      m.obj.rotation.y = m.yaw;
      if (m.obj.visible && d < 70) animateMonster(m, dt, time);

      // 血條
      if (m.barShow > 0 || m.boss) {
        m.barShow -= dt;
        if (!m.bar) {
          const g = new THREE.Group();
          const bg = new THREE.Mesh(BAR_GEO, BAR_BG);
          const fg = new THREE.Mesh(BAR_GEO, m.boss ? BAR_BOSS : BAR_FG);
          fg.position.z = 0.01;
          bg.renderOrder = fg.renderOrder = 5;
          g.add(bg, fg);
          g.userData.fg = fg;
          m.bar = g;
          root.add(g);
        }
        const w = m.boss ? 3.2 : Math.max(1, m.size * 1.1);
        m.bar.visible = m.obj.visible && (m.barShow > 0 || (m.boss && m.aggro));
        m.bar.position.set(m.pos.x, m.pos.y + m.height + 0.45, m.pos.z);
        m.bar.lookAt(player.eye);
        m.bar.children[0].scale.set(w + 0.08, 0.2, 1);
        const f = clamp(m.hp / m.maxHp, 0, 1);
        m.bar.userData.fg.scale.set(Math.max(0.001, w * f), 0.13, 1);
        m.bar.userData.fg.position.x = -(w * (1 - f)) / 2;
      } else if (m.bar) m.bar.visible = false;
    }

    // 互相推開
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead || a.anim.air) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead || b.anim.air) continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) * 0.5;
        const wa = a.boss ? 0.1 : b.boss ? 0.9 : 0.5;
        a.pos.x -= (dx / d) * push * 2 * wa;
        a.pos.z -= (dz / d) * push * 2 * wa;
        b.pos.x += (dx / d) * push * 2 * (1 - wa);
        b.pos.z += (dz / d) * push * 2 * (1 - wa);
      }
    }

    // 冰地
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      z.left -= dt;
      z.mesh.material.opacity = 0.45;
      z.mesh.scale.setScalar(z.r * (z.left < 0.6 ? Math.max(0.01, z.left / 0.6) : 1));
      if (player.alive && Math.hypot(player.pos.x - z.x, player.pos.z - z.z) < z.r && player.pos.y < 0.8) player.slow(0.3, 0.55);
      if (z.left <= 0) {
        root.remove(z.mesh);
        zones.splice(i, 1);
      }
    }
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].left -= dt;
      if (beams[i].left <= 0) { root.remove(beams[i].mesh); beams.splice(i, 1); }
    }
    updatePending(pz); // 要喺清走後面／太遠嗰啲之後（唔係 MONSTER_MAX_ACTIVE 會俾舊怪佔住）
    updateRefill(dt, player);
    updateProjs(dt, player);
    updateIcicles(dt, player);
    updateTeles(dt, time);
    updateShards(dt);
  }

  function clear() {
    for (const m of list) kill(m, { silent: true });
    list.length = 0;
    pending.length = 0;
    lastPz = null;
    refillT = 4;
    for (let i = projs.length - 1; i >= 0; i--) killProj(i);
    for (const t of [...teles]) endTele(t);
    for (const z of zones) root.remove(z.mesh);
    zones.length = 0;
    for (const c of icicles) root.remove(c.mesh);
    icicles.length = 0;
    for (const b of beams) root.remove(b.mesh);
    beams.length = 0;
    shards.length = 0;
    shardMesh.count = 0;
  }

  const api = {
    list,
    spawn,
    spawnForChunk,
    update,
    raycast,
    damage,
    inRadius,
    onKill: null,
    setArea(a) { area = a; refillT = 4; },
    burst, // bunker.js 都可以用：mobs.burst(pos, color, n, speed, size)
    get boss() {
      return bossRef && !bossRef.dead ? { name: bossRef.name, hp: Math.max(0, bossRef.hp), maxHp: bossRef.maxHp, monster: bossRef } : null;
    },
    get count() {
      return list.filter((m) => !m.dead).length;
    },
    get hideDist() { return hideDist; },
    set hideDist(v) { hideDist = v; },
    clear,
    dispose() {
      clear();
      scene.remove(root);
      shardMesh.dispose();
    },
  };
  return api;
}
