// 👑 Bunker Boss + 👾 小冰怪（Issue #38 第 3a 階段）：模型用 Snowy Bunker 嘅冰怪（src/bunker/monsterModels.js），自己一套簡單 AI
// 小朋友：「defeat the boss to earn a keycard」「bosses and monsters need more details and better fight animations」
// 打中 = 閃白 + 彈後少少 + 火花 + 數字；冰怪「碎開」（冇血）。
//
// Boss 招式（全部有預警，細路都避得到）：
//   🪓 swing：行近你、舉高（0.55 秒）先揮落 → 行開！
//   💥 slam：地上紅圈慢慢變大 → 跳高嗰下震地 → 跳起（SPACE）或者走出個圈
//   🧊 throw：掟冰球，地上有紅圈話你知會跌喺邊 → 行開
//   😡 一半血：大叫、變快、叫兩隻小冰怪出嚟幫手
//
// const F = createFighters(scene, { play, fx, popup })
//   F.spawnBoss(def, { x, z, hp, name, damage })、F.spawnMinion(def, x, z)
//   F.update(dt, time, player, near) → events：[{ type: 'hurt', dmg, kx, kz, what } | { type: 'minionDead', x, z } | { type: 'bossDead', x, z } | { type: 'enrage' } | { type: 'slam', x, z } | { type: 'bossAwake' }]
//   F.swing(px, pz, dirX, dirZ, reach, dmg, w?) → [{ who, dmg, crit, x, y, z, dead }]   w = WILD_WEAPONS 嘅 Gear（knock／stun／freeze／arc／crit）
//   F.boss（{ name, hp, max, awake, dead }）、F.clear()

import * as THREE from 'three';
import { buildMonster, animateMonster, FLASH_MAT } from '../../bunker/monsterModels.js';
import { resolveCircle } from '../../bunker/collide.js';
import { BOSS_DAMAGE, BOSS_SPEED, MINION, SHOVEL } from '../../data/bunkerHunt.js';
import { addSounds } from '../../sound.js';
import { dressBoss, prepPose, poseFighter, createDebris } from './bossKit.js'; // 👑 2026-12-10：Boss 加裝 + 身體動作 + 碎冰

addSounds({
  kdhShatter: (t, { noise, arp }) => {
    noise(t, 0.4, { vol: 0.35, freq: 3500, type: 'highpass' });
    arp(t, [2637, 2093, 1760, 1318, 1046], 0.03, { type: 'triangle', vol: 0.09 });
  },
  kdhBossShatter: (t, { noise, arp, tone }) => {
    noise(t, 1.2, { vol: 0.45, freq: 2500, type: 'bandpass', q: 0.4 });
    tone(80, t, 1.0, { type: 'sawtooth', vol: 0.12, slide: 0.3 });
    arp(t + 0.2, [2637, 2349, 2093, 1760, 1568, 1318, 1046, 880], 0.05, { type: 'triangle', vol: 0.1 });
  },
  kdhRoar: (t, { noise, tone }) => {
    noise(t, 1.0, { vol: 0.35, freq: 350, type: 'lowpass' });
    tone(70, t, 1.0, { type: 'sawtooth', vol: 0.12, slide: 1.4 });
    tone(105, t + 0.05, 0.9, { type: 'square', vol: 0.05, slide: 0.7 });
  },
  kdhSlam: (t, { noise, tone }) => {
    noise(t, 0.7, { vol: 0.5, freq: 220, type: 'lowpass' });
    tone(55, t, 0.6, { type: 'sine', vol: 0.3, slide: 0.5 });
  },
  kdhThrow: (t, { noise }) => noise(t, 0.3, { vol: 0.15, freq: 900, type: 'bandpass', q: 0.8 }),
  kdhIceHit: (t, { noise, tone }) => {
    noise(t, 0.3, { vol: 0.3, freq: 1800, type: 'bandpass' });
    tone(300, t, 0.2, { type: 'triangle', vol: 0.08, slide: 0.5 });
  },
  kdhBite: (t, { noise }) => noise(t, 0.12, { vol: 0.2, freq: 1200, type: 'bandpass', q: 1.2 }),
  kdhWarn: (t, { tone }) => tone(520, t, 0.18, { type: 'square', vol: 0.05, slide: 1.3 }),
});

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const angDiff = (a, b) => {
  let d = a - b;
  while (d > PI) d -= PI * 2;
  while (d < -PI) d += PI * 2;
  return d;
};

export function createFighters(scene, { play, fx, popup }) {
  const group = new THREE.Group();
  group.name = 'bunkerFighters';
  scene.add(group);
  const list = [];
  let boss = null;
  const debris = createDebris(group); // 💥 死嘅時候碎開嘅冰（一個 draw call）

  // ---------- 預警圈 + 冰球（pool）----------
  const ringGeo = new THREE.RingGeometry(0.86, 1, 40);
  const fillGeo = new THREE.CircleGeometry(1, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.25, 0.3), transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const fillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.1, 0.15), transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const waveMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.2, 2.8), transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const rings = [];
  function ring() {
    let r = rings.find((x) => !x.on);
    if (!r) {
      const g = new THREE.Group();
      const a = new THREE.Mesh(ringGeo, ringMat);
      const b = new THREE.Mesh(fillGeo, fillMat);
      a.rotation.x = b.rotation.x = -PI / 2;
      g.add(a, b);
      group.add(g);
      r = { g, a, b, on: false };
      rings.push(r);
    }
    r.on = true;
    r.g.visible = true;
    return r;
  }
  const freeRing = (r) => { if (r) { r.on = false; r.g.visible = false; } };
  const waves = [];
  function wave(x, z, R) {
    const m = new THREE.Mesh(ringGeo, waveMat.clone());
    m.rotation.x = -PI / 2;
    m.position.set(x, 0.15, z);
    group.add(m);
    waves.push({ m, t: 0, R });
  }
  const ballGeo = new THREE.IcosahedronGeometry(0.75, 1);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.15, metalness: 0.1, emissive: 0x2a8fd0, emissiveIntensity: 0.9, flatShading: true });
  const balls = [];

  // ---------- 出 ----------
  function prep(def, scale) {
    const m = buildMonster(def);
    m.obj.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    if (scale) m.obj.scale.setScalar(scale);
    group.add(m.obj);
    const meshes = [];
    m.obj.traverse((o) => { if (o.isMesh) meshes.push([o, o.material]); });
    return {
      def, obj: m.obj, model: m, rig: m.rig, seed: Math.random() * 10, meshes,
      anim: { phase: 0, moving: 0, atk: -1, atkKind: 'swing', crouch: 0, air: false },
      x: 0, z: 0, y: 0, vy: 0, rot: 0, hp: 100, max: 100, flash: 0, kx: 0, kz: 0, state: 'idle', t: 0, dead: false, deathT: 0,
      scale: m.obj.scale.x, hitK: 0, hitRoll: 1, lastStep: 0,
    };
  }
  function spawnBoss(def, { x, z, hp, name, damage = 1 }) {
    const b = prep(def, null);
    const scale = clamp(4.3 / (b.model.height || 2), 1.1, 3.4);
    b.obj.scale.setScalar(scale);
    b.scale = scale;
    dressBoss(b); // 👑 皇冠、角、發光眼、肩甲、胸口核心、背脊冰晶
    Object.assign(b, {
      boss: true, name, x, z, hp, max: hp, rad: 0.55 * scale + 0.2, reach: 2.6 + scale * 0.5, dmgMul: damage,
      swingCd: 1.0, slamCd: 5, throwCd: 3, enraged: false, awake: false, speed: BOSS_SPEED,
      family: def.family,
    });
    b.obj.position.set(x, 0, z);
    b.rot = 0;
    // 腳下面紅色光環（醒咗先出）
    const aura = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.75, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.3, 0.3), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    aura.rotation.x = -PI / 2;
    aura.position.y = 0.06;
    group.add(aura);
    b.aura = aura;
    list.push(b);
    boss = b;
    return b;
  }
  function spawnMinion(def, x, z) {
    const m = prep(def, (def.size || 1) * 1.05);
    Object.assign(m, { minion: true, x, z, hp: MINION.hp, max: MINION.hp, rad: 0.5, reach: 1.7, speed: MINION.speed * (0.9 + Math.random() * 0.25), atkCd: 1 + Math.random(), awake: false });
    m.obj.position.set(x, 0, z);
    m.rot = Math.random() * PI * 2;
    prepPose(m);
    list.push(m);
    return m;
  }

  // ---------- 打中 ----------
  // 🧊 Frost gears 打中 = 結冰（Issue #38 2026-12-12）
  const ICE_MAT = new THREE.MeshStandardMaterial({ color: 0xc8f2ff, emissive: 0x2a8cff, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.1 });
  function flash(f) {
    f.flash = 0.09;
    for (const [m] of f.meshes) m.material = FLASH_MAT;
  }
  function unflash(f) {
    for (const [m, mat] of f.meshes) m.material = f.frozen ? ICE_MAT : mat;
  }
  // w = 🏏🧤 Sacrifice Gear（WILD_WEAPONS 嘅 knock／stun／freeze；冇 = 鏟）
  function damage(f, dmg, fromX, fromZ, w = null) {
    if (f.dead) return false;
    f.hp -= dmg;
    flash(f);
    f.hitK = 1; // 向後仰 + 壓扁（bossKit.js poseFighter）
    f.hitRoll = Math.random() < 0.5 ? -1 : 1;
    const dx = f.x - fromX, dz = f.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    const kn = Math.min(w?.knock || 1, 8);
    const kb = f.boss ? (f.state === 'slam' ? 0 : 0.5 * Math.min(kn, 3)) : 1.6 * kn;
    f.kx += (dx / d) * kb * 6;
    f.kz += (dz / d) * kb * 6;
    if (f.minion) {
      f.state = 'stagger';
      f.t = Math.max(0.3, w?.stun || 0);
      f.anim.atk = -1;
      f.awake = true;
      if (w?.stun) {
        f.stunT = Math.max(f.stunT || 0, w.stun);
        f.frozen = !!w.freeze;
        f.dizzy = !w.freeze;
      }
    }
    if (f.boss && !f.awake) f.awake = true;
    if (f.hp <= 0) {
      f.dead = true;
      f.deathT = 0;
      f.hp = 0;
      f.anim.atk = -1;
      freeRing(f.ring);
      f.ring = null;
      return true;
    }
    return false;
  }
  function swing(px, pz, dx, dz, reach, dmg, w = null) {
    const hits = [];
    const yaw = Math.atan2(dx, dz);
    for (const f of list) {
      if (f.dead) continue;
      const ox = f.x - px, oz = f.z - pz;
      const d = Math.hypot(ox, oz);
      if (d > reach + f.rad) continue;
      const off = Math.abs(angDiff(Math.atan2(ox, oz), yaw));
      if (d > f.rad + 0.6 && off > (w?.arc || 1.05)) continue;
      const crit = Math.random() < (w?.crit ?? SHOVEL.crit);
      const dd = Math.round(dmg * (crit ? SHOVEL.critMul : 1) * (0.9 + Math.random() * 0.2));
      const dead = damage(f, dd, px, pz, w);
      hits.push({ who: f, dmg: dd, crit, dead, x: f.x, y: (f.boss ? 2.4 : 1.2) * (f.boss ? 1 : f.scale), z: f.z });
    }
    return hits;
  }

  // ---------- 每格 ----------
  const _v = new THREE.Vector3();
  function moveTo(f, tx, tz, speed, dt, near) {
    const dx = tx - f.x, dz = tz - f.z;
    const d = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz);
    f.rot += clamp(angDiff(want, f.rot), -dt * 6, dt * 6);
    if (d > 0.05) {
      const s = Math.min(speed * dt, d);
      f.x += (dx / d) * s;
      f.z += (dz / d) * s;
    }
    return d;
  }
  function collide(f, near) {
    _v.set(f.x, 0, f.z);
    resolveCircle(_v, f.rad, 2, near(f.x, f.z, f.rad + 3).filter((b) => !b.loot));
    f.x = _v.x;
    f.z = _v.z;
  }

  function update(dt, time, P, near) {
    const ev = [];
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i];
      if (f.stunT > 0 && (f.stunT -= dt) <= 0) { f.stunT = 0; f.frozen = f.dizzy = false; if (f.flash <= 0) unflash(f); }
      if (f.stunT > 0 && !f.dead && Math.random() < dt * 7) fx?.burst(f.x + (Math.random() - 0.5) * f.rad, 1.9 * f.scale, f.z + (Math.random() - 0.5) * f.rad, { n: 2, color: f.frozen ? [2.2, 2.6, 2.8] : [2.8, 2.4, 0.4], speed: 1.2, up: 1.5, life: 0.5 }); // 🧊／💫
      if (f.flash > 0 && (f.flash -= dt) <= 0) unflash(f);
      // 擊退
      f.x += f.kx * dt;
      f.z += f.kz * dt;
      f.kx *= Math.max(0, 1 - dt * 9);
      f.kz *= Math.max(0, 1 - dt * 9);
      if (f.dead) {
        // 死：Boss = 向後退 → 跪低 → 震 + 發白光 → 碎開一舊舊冰；小冰怪 = 漲 + 震 → 碎開
        f.deathT += dt;
        const T = f.boss ? 2.1 : 0.34;
        const k = Math.min(1, f.deathT / T);
        f.dying = k;
        f.y = Math.max(0, f.y - dt * 6);
        f.obj.position.set(f.x, f.y, f.z);
        f.anim.moving = 0;
        animateMonster(f, dt, time);
        poseFighter(f, dt, time, fx);
        if (f.boss && Math.floor(f.deathT * (2.5 + k * 4)) !== Math.floor((f.deathT - dt) * (2.5 + k * 4))) {
          flash(f);
          f.flash = 0.05; // 閃一下就得（唔好成隻白晒，睇唔到跪低）
          fx?.burst(f.x + (Math.random() - 0.5) * f.scale, 1 + Math.random() * 2.5 * f.scale * 0.6, f.z + (Math.random() - 0.5) * f.scale, { n: 12, color: [1.5, 2.2, 2.8], speed: 5, up: 4, life: 0.6 });
          if (k > 0.25 && Math.random() < 0.5) play?.('kdhIceHit');
        }
        if (k >= 1) {
          const n = f.boss ? 160 : 40;
          const H = (f.model.height || 2) * f.scale;
          debris.burst(f.x, f.z, f.boss
            ? { n: 70, r: 0.45 * f.scale, y0: 0.4, y1: H * 0.85, size: 0.22 * f.scale, speed: 9, tint: f.def.tint, glow: f.def.glow }
            : { n: 14, r: 0.4 * f.scale, y0: 0.3, y1: H * 0.8, size: 0.2 * f.scale, speed: 6, tint: f.def.tint, glow: f.def.glow });
          if (f.boss) { wave(f.x, f.z, 7); wave(f.x, f.z, 4); }
          fx?.burst(f.x, f.boss ? 2.5 : 1, f.z, { n, color: [1.3, 2.1, 2.8], speed: f.boss ? 12 : 6, up: f.boss ? 10 : 5, life: f.boss ? 1.6 : 1 });
          fx?.burst(f.x, f.boss ? 2.5 : 1, f.z, { n: f.boss ? 60 : 12, color: [2.6, 2.6, 2.8], speed: f.boss ? 16 : 7, up: 6, life: 0.7 });
          play?.(f.boss ? 'kdhBossShatter' : 'kdhShatter');
          ev.push({ type: f.boss ? 'bossDead' : 'minionDead', x: f.x, z: f.z, who: f });
          f.obj.removeFromParent();
          f.aura?.removeFromParent();
          list.splice(i, 1);
          if (f === boss) boss = { ...boss, dead: true, hp: 0 };
        }
        continue;
      }
      const dx = P.x - f.x, dz = P.z - f.z;
      const dist = Math.hypot(dx, dz);
      f.anim.moving = 0;
      if (f.minion) updateMinion(f, dt, time, P, dist, ev, near);
      else updateBoss(f, dt, time, P, dist, ev, near);
      collide(f, near);
      f.obj.position.set(f.x, f.y, f.z);
      f.obj.rotation.y = f.rot;
      f.anim.phase += dt * (f.anim.moving ? 7 * (f.boss ? 0.75 : 1.2) : 0);
      animateMonster(f, dt, time);
      poseFighter(f, dt, time, fx); // 👑 成隻身體：唞氣、踩地、預備出招、被打中、大叫
    }
    debris.update(dt);
    // 衝擊波
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.t += dt;
      w.m.scale.setScalar(0.5 + w.t * w.R * 2.4);
      w.m.material.opacity = Math.max(0, 0.9 - w.t * 2);
      if (w.t > 0.5) {
        w.m.removeFromParent();
        w.m.material.dispose();
        waves.splice(i, 1);
      }
    }
    // 冰球
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.t += dt;
      const k = Math.min(1, b.t / b.T);
      b.m.position.set(b.x0 + (b.x1 - b.x0) * k, b.y0 + (0 - b.y0) * k + Math.sin(k * PI) * 5, b.z0 + (b.z1 - b.z0) * k);
      b.m.rotation.x += dt * 8;
      b.ring.g.position.set(b.x1, 0.05, b.z1);
      b.ring.a.scale.setScalar(1.8);
      b.ring.b.scale.setScalar(1.8 * k);
      if (k >= 1) {
        fx?.burst(b.x1, 0.5, b.z1, { n: 40, color: [1.3, 2.0, 2.8], speed: 7, up: 5, life: 0.8 });
        play?.('kdhIceHit');
        if (Math.hypot(P.x - b.x1, P.z - b.z1) < 1.9 && P.y < 1.2) ev.push({ type: 'hurt', dmg: Math.round(BOSS_DAMAGE.throw * b.mul), kx: P.x - b.x1, kz: P.z - b.z1, what: 'ice ball' });
        b.m.removeFromParent();
        freeRing(b.ring);
        balls.splice(i, 1);
      }
    }
    return ev;
  }

  function updateMinion(f, dt, time, P, dist, ev, near) {
    if (!f.awake) {
      f.rot += Math.sin(time * 0.5 + f.seed) * dt * 0.4;
      if (dist < 13) {
        f.awake = true;
        f.anim.atkKind = 'scream';
        f.anim.atk = 0;
        f.t = 0.6;
        f.state = 'alert';
        play?.('kdhWarn');
      }
      return;
    }
    if (f.state === 'stagger' || f.state === 'alert') {
      f.t -= dt;
      if (f.state === 'alert') f.anim.atk = Math.min(1, 1 - f.t / 0.6);
      if (f.t <= 0) {
        f.state = 'chase';
        f.anim.atk = -1;
      }
      return;
    }
    if (f.state === 'bite') {
      f.t += dt;
      f.anim.atk = Math.min(1, f.t / 0.8);
      f.rot += clamp(angDiff(Math.atan2(P.x - f.x, P.z - f.z), f.rot), -dt * 3, dt * 3);
      if (!f.hitDone && f.t > 0.48) {
        f.hitDone = true;
        f.x += Math.sin(f.rot) * 0.6;
        f.z += Math.cos(f.rot) * 0.6;
        play?.('kdhBite');
        if (dist < f.reach + 0.6 && Math.abs(angDiff(Math.atan2(P.x - f.x, P.z - f.z), f.rot)) < 1.2) ev.push({ type: 'hurt', dmg: MINION.damage, kx: P.x - f.x, kz: P.z - f.z, what: f.def.name });
      }
      if (f.t >= 0.8) {
        f.state = 'chase';
        f.anim.atk = -1;
        f.atkCd = 0.9 + Math.random() * 0.6;
      }
      return;
    }
    f.atkCd -= dt;
    if (dist < f.reach && f.atkCd <= 0) {
      f.state = 'bite';
      f.t = 0;
      f.hitDone = false;
      f.anim.atkKind = f.def.family === 'wolf' || f.def.family === 'frostbite' || f.def.family === 'mutant' ? 'bite' : 'swing';
      return;
    }
    if (dist > 1.2) {
      moveTo(f, P.x, P.z, f.speed, dt, near);
      f.anim.moving = 1;
    }
  }

  function updateBoss(f, dt, time, P, dist, ev, near) {
    const F = f;
    if (!F.awake) {
      F.rot += clamp(angDiff(Math.atan2(P.x - F.x, P.z - F.z), F.rot), -dt * 2, dt * 2);
      F.anim.crouch = 0.3 + Math.sin(time * 1.5) * 0.1;
      return;
    }
    F.anim.crouch = 0;
    const sp = F.speed * (F.enraged ? 1.35 : 1);
    if (F.aura) {
      F.aura.position.set(F.x, 0.06, F.z);
      F.aura.material.opacity = F.enraged ? 0.6 + 0.3 * Math.sin(time * 10) : 0.3;
      F.aura.rotation.z = time * 2;
      F.aura.scale.setScalar(F.scale * 0.9);
    }
    // 😡 一半血
    if (!F.enraged && F.hp < F.max * 0.5 && F.state === 'chase') {
      F.enraged = true;
      F.state = 'roar';
      F.t = 0;
      F.anim.atkKind = 'scream';
      play?.('kdhRoar');
      ev.push({ type: 'enrage' });
      return;
    }
    if (F.state === 'roar') {
      const t0 = F.t;
      F.t += dt;
      // 大叫：兩個衝擊波 + 由個口噴冰霧
      if (t0 < 0.35 && F.t >= 0.35) {
        wave(F.x, F.z, 6);
        const hy = (F.model.height || 2) * F.scale * 0.8;
        fx?.burst(F.x + Math.sin(F.rot) * F.scale * 0.6, hy, F.z + Math.cos(F.rot) * F.scale * 0.6, { n: 40, color: [1.4, 2.0, 2.8], speed: 7, up: 2, life: 0.9, gravity: 2 });
      }
      if (t0 < 0.8 && F.t >= 0.8) wave(F.x, F.z, 9);
      F.anim.atk = Math.min(1, F.t / 1.3);
      if (F.t > 1.3) {
        F.state = 'chase';
        F.anim.atk = -1;
        ev.push({ type: 'summon' });
      }
      return;
    }
    if (F.state === 'swing') {
      F.t += dt;
      const T = F.enraged ? 0.85 : 1.05;
      F.anim.atk = Math.min(1, F.t / T);
      if (F.t < T * 0.5) F.rot += clamp(angDiff(Math.atan2(P.x - F.x, P.z - F.z), F.rot), -dt * 2.5, dt * 2.5);
      if (!F.hitDone && F.t > T * 0.6) {
        F.hitDone = true;
        F.x += Math.sin(F.rot) * 0.8;
        F.z += Math.cos(F.rot) * 0.8;
        play?.('kdhSlam');
        fx?.burst(F.x + Math.sin(F.rot) * F.reach * 0.8, 0.3, F.z + Math.cos(F.rot) * F.reach * 0.8, { n: 26, color: [1.5, 2.1, 2.7], speed: 6, up: 4, life: 0.6 });
        const d2 = Math.hypot(P.x - F.x, P.z - F.z);
        if (d2 < F.reach + 1.1 && Math.abs(angDiff(Math.atan2(P.x - F.x, P.z - F.z), F.rot)) < 1.1) ev.push({ type: 'hurt', dmg: Math.round(BOSS_DAMAGE.swing * F.dmgMul), kx: P.x - F.x, kz: P.z - F.z, what: 'swing', big: true });
      }
      if (F.t >= T) {
        F.state = 'chase';
        F.anim.atk = -1;
        F.swingCd = F.enraged ? 0.7 : 1.1;
      }
      return;
    }
    if (F.state === 'slam') {
      // 0–1.1：蹲低 + 紅圈大起嚟；1.1–1.5：跳；1.5：震地
      F.t += dt;
      const R = 6.5;
      if (!F.ring) F.ring = ring();
      F.ring.g.position.set(F.x, 0.05, F.z);
      F.ring.a.scale.setScalar(R);
      F.ring.b.scale.setScalar(R * Math.min(1, F.t / 1.5));
      if (F.t < 1.1) {
        F.anim.crouch = Math.min(1, F.t / 0.5);
        F.anim.atkKind = 'slam';
        F.anim.atk = Math.min(0.55, F.t * 0.5);
      } else if (F.t < 1.5) {
        F.anim.crouch = 0;
        const k = (F.t - 1.1) / 0.4;
        F.y = Math.sin(k * PI) * 2.4;
        F.anim.atk = 0.55 + k * 0.2;
      } else if (!F.hitDone) {
        F.hitDone = true;
        F.y = 0;
        play?.('kdhSlam');
        wave(F.x, F.z, R);
        fx?.burst(F.x, 0.4, F.z, { n: 90, color: [1.4, 2.1, 2.8], speed: 11, up: 6, life: 0.9 });
        ev.push({ type: 'slam', x: F.x, z: F.z });
        if (Math.hypot(P.x - F.x, P.z - F.z) < R && P.y < 0.5) ev.push({ type: 'hurt', dmg: Math.round(BOSS_DAMAGE.slam * F.dmgMul), kx: P.x - F.x, kz: P.z - F.z, what: 'slam', big: true });
        freeRing(F.ring);
        F.ring = null;
      }
      if (F.t > 2.0) {
        F.state = 'chase';
        F.anim.atk = -1;
        F.slamCd = F.enraged ? 5.5 : 7.5;
      }
      return;
    }
    if (F.state === 'throw') {
      F.t += dt;
      F.anim.atkKind = F.family === 'wizard' || F.family === 'mech' ? 'cast' : 'throw';
      F.anim.atk = Math.min(1, F.t / 0.9);
      F.rot += clamp(angDiff(Math.atan2(P.x - F.x, P.z - F.z), F.rot), -dt * 4, dt * 4);
      if (!F.hitDone && F.t > 0.55) {
        F.hitDone = true;
        play?.('kdhThrow');
        const n = F.enraged ? 3 : 1;
        for (let k = 0; k < n; k++) {
          const m = new THREE.Mesh(ballGeo, ballMat);
          group.add(m);
          const off = (k - (n - 1) / 2) * 3.2;
          const tx = P.x + P.vx * 0.5 + Math.cos(F.rot) * off;
          const tz = P.z + P.vz * 0.5 - Math.sin(F.rot) * off;
          balls.push({ m, t: 0, T: 1.0, x0: F.x + Math.sin(F.rot) * 1.5, y0: 3.4, z0: F.z + Math.cos(F.rot) * 1.5, x1: tx, z1: tz, ring: ring(), mul: F.dmgMul });
        }
      }
      if (F.t > 0.95) {
        F.state = 'chase';
        F.anim.atk = -1;
        F.throwCd = F.enraged ? 3.2 : 4.6;
      }
      return;
    }
    // 追
    F.swingCd -= dt;
    F.slamCd -= dt;
    F.throwCd -= dt;
    if (F.slamCd <= 0 && dist < 7.5) {
      F.state = 'slam';
      F.t = 0;
      F.hitDone = false;
      play?.('kdhWarn');
      return;
    }
    if (F.throwCd <= 0 && dist > 6) {
      F.state = 'throw';
      F.t = 0;
      F.hitDone = false;
      return;
    }
    if (dist < F.reach + 0.4 && F.swingCd <= 0) {
      F.state = 'swing';
      F.t = 0;
      F.hitDone = false;
      F.anim.atkKind = 'swing';
      return;
    }
    if (dist > F.reach * 0.7) {
      moveTo(F, P.x, P.z, sp, dt, near);
      F.anim.moving = 1;
    } else F.rot += clamp(angDiff(Math.atan2(P.x - F.x, P.z - F.z), F.rot), -dt * 4, dt * 4);
  }

  function clear() {
    for (const f of list) {
      f.obj.removeFromParent();
      f.aura?.removeFromParent();
      freeRing(f.ring);
    }
    list.length = 0;
    for (const b of balls) { b.m.removeFromParent(); freeRing(b.ring); }
    balls.length = 0;
    for (const w of waves) { w.m.removeFromParent(); w.m.material.dispose(); }
    waves.length = 0;
    for (const r of rings) freeRing(r);
    debris.clear();
    boss = null;
  }

  return {
    group, list, spawnBoss, spawnMinion, swing, update, clear, damage,
    get boss() { return boss; },
    get alive() { return list.filter((f) => !f.dead).length; },
    wake() { if (boss && !boss.dead) boss.awake = true; },
  };
}
