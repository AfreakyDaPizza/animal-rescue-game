// 😈 12-13 Admin Abuse：喺爛咗嘅實驗室圓形房打 KRAMPUS（Issue #38）
// 用 krampusModel.js 嘅冇腳飄浮 Krampus（buildKrampusRig + krampusFx），招式參考 The Wilderness 嘅 Krampus（地上先出紅色預告）：
//   ⛓️ Chain Slam：紅圈跟住你 1.2 秒 → 鎖定 → 流星錘拍落嚟
//   🎄 Cursed Ornament Rain：好多細紅圈 → 詛咒聖誕波由天跌落嚟
//   💨 Charge：一條紅色長路 → 佢沿住條路衝過嚟
//   💫 Frost Shockwave（第 2 段）：佢腳下發光 → 一圈冰波向外擴散，要「跳」過去
// 每打完 3 招佢會頭暈（💫 星星、飄低）→ 用 🏏 球棒打佢（E／click）；佢頭暈嗰陣先打得中（平時有詛咒護盾）
// 你有 5 個 ❤️；冇晒 = 暈低 → 由門口重新嚟過（Krampus 回復滿血）
// 座標：全部用實驗室本地座標（aaLabShape.js 嘅 lx, lz）
import * as THREE from 'three';
import { buildKrampusRig, krampusFx } from './krampusModel.js';
import { ARENA, KRAMPUS_HOME, AA_LAB_BLOCKS } from './aaLabShape.js';

export const KR_HP = 40; // 要打幾多下（小朋友 2026-12-12：24 下「Too few」→ 40）
export const KR_HEARTS = 5;
const DIZZY_TIME = 6.5;
const DIZZY_HITS = 8; // 每次頭暈最多打幾多下（之後佢醒返）
const SCALE = 1.35;
const PI = Math.PI;

const redDiscM = () => new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
const DISC_G = new THREE.CircleGeometry(1, 40).rotateX(-PI / 2);
const RING_G = new THREE.RingGeometry(0.9, 1, 48).rotateX(-PI / 2);
const LANE_G = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, -0.5); // 由原點向 -z 伸出去
const ORN_G = new THREE.IcosahedronGeometry(0.55, 1);

export function createAaKrampus(root, { play = () => {} } = {}) {
  const { g: rig, r } = buildKrampusRig({ light: false });
  const K = new THREE.Group();
  K.add(rig);
  K.scale.setScalar(SCALE);
  K.visible = false;
  root.add(K);
  // 💫 頭暈星星
  const dizzy = new THREE.Group();
  const starM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.1, 0.6), toneMapped: false });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), starM);
    s.userData.a = (i / 5) * PI * 2;
    dizzy.add(s);
  }
  dizzy.visible = false;
  r.head.add(dizzy);
  dizzy.position.y = 1.1;
  // 🛡️ 詛咒護盾（平時，淡紅泡泡）
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff3d71, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  shield.position.y = 3.2;
  K.add(shield);

  // 預告 + 招式嘅 Mesh（重用）
  const fx = new THREE.Group();
  root.add(fx);
  const discs = [];
  const getDisc = () => {
    let d = discs.find((x) => !x.visible);
    if (!d) {
      d = new THREE.Group();
      const fill = new THREE.Mesh(DISC_G, redDiscM());
      const ring = new THREE.Mesh(RING_G, redDiscM());
      ring.material.opacity = 0.9;
      d.add(fill, ring);
      d.userData = { fill, ring };
      fx.add(d);
      discs.push(d);
    }
    d.visible = true;
    return d;
  };
  const lane = new THREE.Mesh(LANE_G, redDiscM());
  lane.visible = false;
  fx.add(lane);
  const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.28, 8, 64).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.8, 2.6), transparent: true, opacity: 0.9, toneMapped: false }));
  wave.visible = false;
  fx.add(wave);
  const ornM = new THREE.MeshStandardMaterial({ color: 0x6a1b9a, emissive: 0xd500f9, emissiveIntensity: 1.6, roughness: 0.25, metalness: 0.4 });
  const orns = [];
  // 💥 撞地粒子
  const BN = 120;
  const bPos = new Float32Array(BN * 3);
  const bVel = new Float32Array(BN * 3);
  const bLife = new Float32Array(BN);
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  const burstPts = new THREE.Points(bGeo, new THREE.PointsMaterial({ color: 0xff8a65, size: 0.28, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  burstPts.frustumCulled = false;
  fx.add(burstPts);
  let bNext = 0;
  function burst(x, y, z, n = 24, sp = 6) {
    for (let k = 0; k < n; k++) {
      const i = bNext++ % BN;
      bPos.set([x, y, z], i * 3);
      bVel.set([(Math.random() - 0.5) * sp, Math.random() * sp * 0.8, (Math.random() - 0.5) * sp], i * 3);
      bLife[i] = 0.5 + Math.random() * 0.5;
    }
  }

  const S = {
    on: false, hp: KR_HP, hearts: KR_HEARTS, phase: 'idle', t: 0, combo: 0, move: null, hitsThisDizzy: 0,
    pos: new THREE.Vector3(KRAMPUS_HOME.x, 0, KRAMPUS_HOME.z), y: 1.2, yaw: 0, inv: 0, fallK: 0,
    target: new THREE.Vector3(), lock: new THREE.Vector3(), from: new THREE.Vector3(), dir: new THREE.Vector3(),
    rain: [], waveR: 0, events: [], lastShieldMsg: 0,
  };
  const clampArena = (v, m = 3) => {
    const dx = v.x - ARENA.x;
    const dz = v.z - ARENA.z;
    const d = Math.hypot(dx, dz);
    if (d > ARENA.r - m) v.set(ARENA.x + (dx / d) * (ARENA.r - m), v.y, ARENA.z + (dz / d) * (ARENA.r - m));
    return v;
  };
  function hidePreviews() {
    discs.forEach((d) => (d.visible = false));
    lane.visible = false;
    wave.visible = false;
    orns.forEach((o) => (o.visible = false));
    S.rain = [];
  }
  function hurt(why) {
    if (S.inv > 0 || !S.on || S.god) return;
    S.hearts--;
    S.inv = 1.3;
    S.events.push({ type: 'hurt', why });
    play('heartLost');
    if (S.hearts <= 0) S.events.push({ type: 'ko' });
  }

  function pickMove() {
    const p2 = S.hp <= KR_HP / 2;
    const list = p2 ? ['slam', 'rain', 'charge', 'wave', 'rain', 'slam'] : ['slam', 'rain', 'charge'];
    let m = list[Math.floor(Math.random() * list.length)];
    if (m === S.lastMove && Math.random() < 0.7) m = list[(list.indexOf(m) + 1) % list.length];
    S.lastMove = m;
    return m;
  }
  function startMove(m, p) {
    S.move = m;
    S.t = 0;
    S.phase = 'move';
    const fast = S.hp <= KR_HP / 2 ? 0.8 : 1;
    S.speed = fast;
    if (m === 'slam') {
      S.disc = getDisc();
      S.disc.scale.setScalar(4.5);
      S.target.copy(p);
      play('alarm');
    } else if (m === 'rain') {
      const n = S.hp <= KR_HP / 2 ? 11 : 7;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * PI * 2;
        const d = i === 0 ? 0 : 2.5 + Math.random() * 7;
        const at = clampArena(new THREE.Vector3(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d), 1.5);
        const disc = getDisc();
        disc.scale.setScalar(2.3);
        disc.position.set(at.x, 0.06, at.z);
        let o = orns.find((x) => !x.visible);
        if (!o) {
          o = new THREE.Mesh(ORN_G, ornM);
          fx.add(o);
          orns.push(o);
        }
        o.visible = true;
        o.position.set(at.x, 16, at.z);
        S.rain.push({ at, disc, o, delay: 1.1 + i * 0.12, done: false });
      }
      play('spooky');
    } else if (m === 'charge') {
      S.from.copy(S.pos);
      S.dir.set(p.x - S.pos.x, 0, p.z - S.pos.z).normalize();
      lane.visible = true;
      lane.position.set(S.pos.x, 0.07, S.pos.z);
      lane.rotation.y = Math.atan2(-S.dir.x, -S.dir.z);
      lane.scale.set(5, 1, 40);
      play('alarm');
    } else if (m === 'wave') {
      S.disc = getDisc();
      S.disc.scale.setScalar(3);
      S.disc.position.set(S.pos.x, 0.06, S.pos.z);
      play('rumble');
    }
  }

  const api = {
    get on() { return S.on; },
    get hp() { return S.hp; },
    get hearts() { return S.hearts; },
    get dizzy() { return S.phase === 'dizzy'; },
    get defeated() { return S.phase === 'fallen' || S.phase === 'fall'; },
    get group() { return K; },
    head: r.head,
    rig: r,
    // 開始（或者暈低之後重新嚟過）
    start({ hp = KR_HP } = {}) {
      S.on = true;
      S.hp = hp;
      S.hearts = KR_HEARTS;
      S.phase = 'intro';
      S.t = 0;
      S.combo = 0;
      S.inv = 2;
      S.fallK = 0;
      S.pos.set(KRAMPUS_HOME.x, 0, KRAMPUS_HOME.z);
      K.visible = true;
      K.rotation.set(0, 0, 0);
      hidePreviews();
      dizzy.visible = false;
    },
    // 擺好姿勢（短片用：企喺屋企、望住入口）
    pose(visible = true) {
      K.visible = visible;
      S.pos.set(KRAMPUS_HOME.x, 0, KRAMPUS_HOME.z);
      K.position.set(S.pos.x, 1.2, S.pos.z);
      K.rotation.set(0, 0, 0);
    },
    // 跌咗喺地（reload 之後直接擺好）
    lieDown(x = null, z = null) {
      K.visible = true;
      if (x != null) {
        S.pos.set(x, 0, z);
        S.yaw = 0;
      }
      S.on = false;
      S.phase = 'fallen';
      S.fallK = 1;
      hidePreviews();
    },
    stop() {
      S.on = false;
      S.phase = 'idle';
      hidePreviews();
    },
    hide() {
      api.stop();
      K.visible = false;
    },
    // 🏏 打佢（p = 玩家本地位置）→ 'hit' | 'shield' | 'far' | null
    hit(p) {
      if (!S.on) return null;
      const d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z);
      if (d > 6.2) return 'far';
      if (S.phase !== 'dizzy') {
        play('ring');
        return 'shield';
      }
      S.hp = Math.max(0, S.hp - 1);
      S.hitsThisDizzy++;
      burst(S.pos.x, 3.5, S.pos.z, 14, 5);
      play('hit');
      K.userData.flash = 0.15;
      if (S.hp <= 0) {
        S.phase = 'fall';
        S.t = 0;
        S.on = false;
        dizzy.visible = false;
        hidePreviews();
        play('roar');
        return 'hit';
      }
      if (S.hitsThisDizzy >= DIZZY_HITS) S.t = DIZZY_TIME; // 打夠：醒返
      return 'hit';
    },
    near(p, d = 6.2) {
      return Math.hypot(p.x - S.pos.x, p.z - S.pos.z) < d;
    },
    // 每格：p = 玩家本地位置（x, z），feetY = 跳幾高；回傳今格發生咗咩
    update(dt, time, p, feetY = 0) {
      S.events.length = 0;
      if (!K.visible) return S.events;
      S.inv = Math.max(0, S.inv - dt);
      S.t += dt;
      // 望住玩家
      const want = Math.atan2(p.x - S.pos.x, p.z - S.pos.z);
      if (S.phase !== 'fall' && S.phase !== 'fallen' && S.phase !== 'charge2') {
        let dy = want - S.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        S.yaw += dy * Math.min(1, dt * 3);
      }
      let moving = 0;
      let targetY = 1.2 + Math.sin(time * 1.3) * 0.25;
      if (S.phase === 'intro') {
        if (S.t > 2.2) {
          S.phase = 'pause';
          S.t = 0;
        }
      } else if (S.phase === 'pause') {
        // 慢慢飄近你少少
        const d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z);
        if (d > 9) {
          S.pos.x += ((p.x - S.pos.x) / d) * dt * 2.2;
          S.pos.z += ((p.z - S.pos.z) / d) * dt * 2.2;
          moving = 0.5;
        }
        if (S.t > 1.1 * (S.speed || 1)) startMove(pickMove(), p);
      } else if (S.phase === 'move') {
        const sp = S.speed;
        if (S.move === 'slam') {
          // 紅圈跟住你 → 鎖定 → 拍
          if (S.t < 1.2 * sp) S.target.lerp(new THREE.Vector3(p.x, 0, p.z), Math.min(1, dt * 4));
          S.disc.position.set(S.target.x, 0.06, S.target.z);
          const k = Math.min(1, S.t / (1.9 * sp));
          S.disc.userData.fill.material.opacity = 0.15 + 0.4 * k + (S.t > 1.2 * sp ? 0.2 * Math.sin(time * 30) : 0);
          r.armL.rotation.x = -2.6 * k;
          if (S.t >= 1.9 * sp) {
            S.disc.visible = false;
            burst(S.target.x, 0.3, S.target.z, 36, 9);
            play('slam');
            S.events.push({ type: 'shake', k: 0.8 });
            if (Math.hypot(p.x - S.target.x, p.z - S.target.z) < 4.5) hurt('slam');
            r.armL.rotation.x = 0;
            api._next();
          }
        } else if (S.move === 'rain') {
          let left = 0;
          for (const R of S.rain) {
            if (R.done) continue;
            left++;
            const k = Math.min(1, S.t / (R.delay * sp));
            R.disc.userData.fill.material.opacity = 0.12 + 0.35 * k;
            if (k > 0.55) R.o.position.y = 16 - 16 * ((k - 0.55) / 0.45) ** 2;
            R.o.rotation.y += dt * 4;
            if (k >= 1) {
              R.done = true;
              R.disc.visible = false;
              R.o.visible = false;
              burst(R.at.x, 0.4, R.at.z, 16, 6);
              if (Math.hypot(p.x - R.at.x, p.z - R.at.z) < 2.3) hurt('rain');
            }
          }
          if (S.t > 0.3 && Math.random() < 0.15) play('pop');
          if (!left) {
            S.rain = [];
            S.events.push({ type: 'shake', k: 0.4 });
            api._next();
          }
        } else if (S.move === 'charge') {
          lane.material.opacity = 0.2 + 0.25 * Math.min(1, S.t / 1.2) + 0.15 * Math.sin(time * 25);
          targetY = 2.4;
          if (S.t >= 1.3 * sp) {
            S.phase = 'charge2';
            S.t = 0;
            play('swoosh');
          }
        } else if (S.move === 'wave') {
          S.disc.userData.fill.material.opacity = 0.2 + 0.4 * Math.min(1, S.t / 1.1);
          targetY = 0.6;
          if (S.t >= 1.1 * sp) {
            S.disc.visible = false;
            S.phase = 'wave2';
            S.t = 0;
            S.waveR = 1;
            wave.visible = true;
            S.waveHit = false;
            play('boom');
            S.events.push({ type: 'shake', k: 0.6 });
          }
        }
      } else if (S.phase === 'charge2') {
        // 沿住條路衝
        const step = 30 * dt;
        S.pos.addScaledVector(S.dir, step);
        moving = 1;
        targetY = 1.4;
        const before = S.pos.clone();
        clampArena(S.pos, 3.5);
        if (Math.hypot(p.x - S.pos.x, p.z - S.pos.z) < 3.2) hurt('charge');
        if (S.t > 1.2 || before.distanceTo(S.pos) > 0.01) {
          lane.visible = false;
          if (before.distanceTo(S.pos) > 0.01) {
            burst(S.pos.x, 1.5, S.pos.z, 20, 6);
            play('slam');
            S.events.push({ type: 'shake', k: 0.5 });
          }
          api._next();
        }
      } else if (S.phase === 'wave2') {
        S.waveR += dt * 13;
        wave.position.set(S.pos.x, 0.3, S.pos.z);
        wave.scale.setScalar(S.waveR);
        wave.material.opacity = Math.max(0, 0.9 - S.waveR / ARENA.r);
        const d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z);
        if (!S.waveHit && Math.abs(d - S.waveR) < 0.9 && feetY < 0.7) {
          S.waveHit = true;
          hurt('wave');
        }
        if (S.waveR > ARENA.r + 2) {
          wave.visible = false;
          api._next();
        }
      } else if (S.phase === 'dizzy') {
        targetY = 0.35 + Math.sin(time * 2) * 0.1;
        dizzy.visible = true;
        dizzy.children.forEach((s, i) => {
          const a = s.userData.a + time * 4;
          s.position.set(Math.cos(a) * 0.9, Math.sin(time * 6 + i) * 0.08, Math.sin(a) * 0.9);
          s.rotation.y = time * 5;
        });
        if (S.t >= DIZZY_TIME) {
          dizzy.visible = false;
          S.phase = 'pause';
          S.t = 0;
          S.combo = 0;
          play('roar');
          S.events.push({ type: 'wake' });
        }
      } else if (S.phase === 'fall') {
        // 跌落地：向後倒 + 沉落去，眼慢慢暗
        S.fallK = Math.min(1, S.t / 2.2);
        if (S.t > 2.2 && S.t - dt <= 2.2) {
          burst(S.pos.x, 0.5, S.pos.z, 40, 7);
          play('slam');
          S.events.push({ type: 'shake', k: 1 });
          S.events.push({ type: 'fallen' });
          S.phase = 'fallen';
        }
      }
      // 擺位
      if (S.phase === 'fall' || S.phase === 'fallen') {
        const k = S.fallK;
        const e = k * k * (3 - 2 * k);
        K.position.set(S.pos.x, (1.2 - 0.9 * e) * 1, S.pos.z);
        K.rotation.set(-1.35 * e, S.yaw, 0.2 * e, 'YXZ');
        r.head.rotation.x = 0.4 * e;
        r.armL.rotation.x = -0.3;
        r.armR.rotation.x = -0.3;
        krampusFx(r, time * (1 - 0.8 * e), 0, 0);
      } else {
        S.y += (targetY - S.y) * Math.min(1, dt * 4);
        K.position.set(S.pos.x, S.y, S.pos.z);
        K.rotation.set(S.phase === 'dizzy' ? 0.25 : 0, S.yaw, S.phase === 'dizzy' ? Math.sin(time * 3) * 0.15 : 0, 'YXZ');
        r.head.rotation.y = Math.sin(time * 0.5) * 0.2;
        if (S.move !== 'slam' || S.phase !== 'move') r.armL.rotation.x = -0.25 + Math.sin(time * 1.6) * 0.1;
        r.armR.rotation.x = -0.45 + Math.sin(time * 1.2) * 0.12 + (S.phase === 'charge2' ? -1 : 0);
        krampusFx(r, time, moving, S.phase === 'move' || S.phase === 'charge2' ? 1 : 0);
      }
      shield.visible = S.on && S.phase !== 'dizzy';
      shield.material.opacity = 0.08 + 0.06 * Math.sin(time * 3);
      shield.scale.setScalar(1 + 0.03 * Math.sin(time * 5));
      // 撞柱：Krampus 唔好穿柱（純樣，推開少少）
      for (const b of AA_LAB_BLOCKS) {
        const dx = S.pos.x - b.x;
        const dz = S.pos.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d < b.r + 1.5 && d > 0.01) S.pos.set(b.x + (dx / d) * (b.r + 1.5), 0, b.z + (dz / d) * (b.r + 1.5));
      }
      // 粒子
      for (let i = 0; i < BN; i++) {
        if (bLife[i] <= 0) {
          bPos[i * 3 + 1] = -99;
          continue;
        }
        bLife[i] -= dt;
        bVel[i * 3 + 1] -= 12 * dt;
        for (let k = 0; k < 3; k++) bPos[i * 3 + k] += bVel[i * 3 + k] * dt;
      }
      bGeo.attributes.position.needsUpdate = true;
      return S.events;
    },
    // 一招完咗：3 招之後頭暈
    _next() {
      S.combo++;
      S.move = null;
      S.t = 0;
      if (S.combo >= 3) {
        S.phase = 'dizzy';
        S.hitsThisDizzy = 0;
        play('yawn');
        S.events.push({ type: 'dizzy' });
      } else S.phase = 'pause';
    },
    debug: {
      dizzy: () => {
        hidePreviews();
        S.phase = 'dizzy';
        S.t = 0;
        S.hitsThisDizzy = 0;
      },
      hp: (n) => (S.hp = n),
      god: (on = true) => (S.god = on),
      state: () => ({ phase: S.phase, hp: S.hp, hearts: S.hearts, move: S.move, pos: S.pos.clone() }),
    },
  };
  return api;
}
