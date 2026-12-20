// 🤖 12-20 Admin Abuse：喺 ❄️ 天空冰台打 ROBOT KRAMPUS（+ 第 2 段 🐉 Glacius 幫佢）（Issue #41）
// 全部用冰台本地座標（aa20Shape.js：中心 = 0,0）
// Robot Krampus 招式（地上先出紅色預告）：
//   ⛓️ Chain Whip：一條紅色長路 → 鐵鏈鞭沿住條路甩過嚟
//   🚀 Rocket Stomp：噴射靴飛上天，紅圈跟住你 → 鎖定 → 砸落嚟（第 2 段多一圈冰波，要跳）
//   🎯 Missile Rain：膊頭射導彈，好多細紅圈
// 每 3 招佢會 🔥 過熱（跪低、冒煙）→ 行埋去用 🏏 打發光嗰粒 ⚡ 核心（E／click）；CORE_HITS 下打爆一粒
// 4 粒核心：打爆 2 粒 → 事件 'phase2'（故事播 Glacius 飛嚟短片，再叫 startPhase(2)）→ 再打爆 2 粒 → 'broken'
// 🐉 Glacius（第 2 段）：圍住冰台飛，輪住出 ❄️ Frost Breath（紅色闊路）同 🧊 Icicle Rain（紅圈）；Krampus 過熱嗰陣唔出新招（俾你打）
// 你有 5 個 ❤️；冇晒 = 'ko'（故事由呢一段開頭再嚟，打爆咗嘅核心照計）
import * as THREE from 'three';
import { buildRobotKrampus } from './robotKrampusModel.js';
import { buildGlaciusRig } from './xmasBossModels.js';
import { AA20, AA20_KR_HOME } from './aa20Shape.js';

export const RK_HEARTS = 5;
export const CORE_HITS = 5;
export const CORE_ORDER = [2, 3, 0, 1]; // 先打兩邊膊頭，再打胸口、背脊
const OVERHEAT_TIME = 7.5;
const RK_SCALE = 1.25;
const GL_SCALE = 2.5;
const PI = Math.PI;

const redM = (op = 0.35) => new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
const DISC_G = new THREE.CircleGeometry(1, 40).rotateX(-PI / 2);
const RING_G = new THREE.RingGeometry(0.9, 1, 48).rotateX(-PI / 2);
const LANE_G = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, 0.5); // 由原點向 +z 伸出去

export function createRobotKrampus(root, { play = () => {} } = {}) {
  const rk = buildRobotKrampus();
  const K = new THREE.Group();
  K.add(rk.g);
  K.scale.setScalar(RK_SCALE);
  K.visible = false;
  root.add(K);

  // 🐉 Glacius（用 Frostway 嘅模型；第 2 段先出）
  let gl = null;
  const D = new THREE.Group();
  D.visible = false;
  root.add(D);
  function ensureDragon() {
    if (gl) return gl;
    try {
      gl = buildGlaciusRig();
      gl.g.scale.setScalar(GL_SCALE);
      D.add(gl.g);
      gl.dragon?.setCurse?.(3);
      gl.dragon?.setFly?.(1);
    } catch (e) {
      console.warn('Glacius model failed', e);
      gl = null;
    }
    return gl;
  }

  // 預告 mesh（重用）
  const fx = new THREE.Group();
  root.add(fx);
  const discs = [];
  const getDisc = (r) => {
    let d = discs.find((x) => !x.visible);
    if (!d) {
      d = new THREE.Group();
      const fill = new THREE.Mesh(DISC_G, redM());
      const ring = new THREE.Mesh(RING_G, redM(0.9));
      d.add(fill, ring);
      d.userData = { fill };
      fx.add(d);
      discs.push(d);
    }
    d.visible = true;
    d.scale.setScalar(r);
    return d;
  };
  const lanes = [new THREE.Mesh(LANE_G, redM()), new THREE.Mesh(LANE_G, redM())];
  lanes.forEach((l) => ((l.visible = false), fx.add(l)));
  const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.28, 8, 64).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.8, 2.6), transparent: true, opacity: 0.9, toneMapped: false }));
  wave.visible = false;
  fx.add(wave);
  const MISSILE_G = new THREE.CylinderGeometry(0.18, 0.18, 1.2, 8).rotateX(PI / 2);
  const missileM = new THREE.MeshStandardMaterial({ color: 0x9b1b1b, emissive: 0xff3d00, emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.4 });
  const ICICLE_G = new THREE.ConeGeometry(0.6, 3.2, 6).rotateX(PI);
  const icicleM = new THREE.MeshStandardMaterial({ color: 0xc9f3ff, emissive: 0x4cc8ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.9, roughness: 0.1 });
  const drops = []; // 導彈／冰柱 { m, at, disc, delay, done, from }
  const getDrop = (geo, mat) => {
    let m = fx.children.find((x) => x.userData.drop && !x.visible && x.geometry === geo);
    if (!m) {
      m = new THREE.Mesh(geo, mat);
      m.userData.drop = true;
      fx.add(m);
    }
    m.visible = true;
    return m;
  };
  // 💥 粒子
  const BN = 160;
  const bPos = new Float32Array(BN * 3);
  const bVel = new Float32Array(BN * 3);
  const bLife = new Float32Array(BN);
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  const burstPts = new THREE.Points(bGeo, new THREE.PointsMaterial({ color: 0xffb74d, size: 0.32, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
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
  // ❄️ 冰息（一條闊白藍光，跟 Glacius 張口）
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 1, 14, 1, true).rotateX(PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.visible = false;
  fx.add(beam);

  const S = {
    on: false, phase: 'idle', t: 0, combo: 0, move: null, hearts: RK_HEARTS, inv: 0, broken: 0, coreHp: CORE_HITS, stage: 1,
    pos: new THREE.Vector3(AA20_KR_HOME.x, 0, AA20_KR_HOME.z), y: 0, yaw: 0, fly: 0, heat: 0, whip: [0, 0], armUp: [0, 0], brokenK: 0,
    target: new THREE.Vector3(), dir: new THREE.Vector3(), lane: null, hitOnce: false, waveR: 0, events: [], speed: 1, lastMove: '',
    // 🐉
    dOn: false, dA: 0, dPhase: 'circle', dT: 0, dCd: 4, dPos: new THREE.Vector3(0, 9, -34), dDir: new THREE.Vector3(), dYaw: 0, dBreath: 0, dLaneFrom: new THREE.Vector3(), dHit: false, dLast: '',
  };
  const R = AA20.r;
  const clampArena = (v, m = 3) => {
    const d = Math.hypot(v.x, v.z);
    if (d > R - m) v.set((v.x / d) * (R - m), v.y, (v.z / d) * (R - m));
    return v;
  };
  function clearFx() {
    discs.forEach((d) => (d.visible = false));
    lanes.forEach((l) => (l.visible = false));
    wave.visible = false;
    beam.visible = false;
    drops.forEach((x) => (x.m.visible = false));
    drops.length = 0;
    S.whip = [0, 0];
    S.armUp = [0, 0];
  }
  function hurt(why) {
    if (S.inv > 0 || !S.on || S.god) return;
    S.hearts--;
    S.inv = 1.3;
    S.events.push({ type: 'hurt', why });
    play('heartLost');
    if (S.hearts <= 0) S.events.push({ type: 'ko' });
  }
  const targetCore = () => CORE_ORDER[S.broken];
  function refreshCores() {
    CORE_ORDER.forEach((ci, k) => rk.setCore(ci, k < S.broken ? 'broken' : S.phase === 'overheat' ? (k === S.broken ? 'target' : 'hot') : 'ok'));
  }

  // 一條路：from 向 dir，len，闊 w；p 喺唔喺入面
  const inLane = (p, from, dir, len, w) => {
    const dx = p.x - from.x;
    const dz = p.z - from.z;
    const along = dx * dir.x + dz * dir.z;
    const side = Math.abs(dx * dir.z - dz * dir.x);
    return along > -1 && along < len && side < w / 2;
  };
  const showLane = (l, from, dir, len, w) => {
    l.visible = true;
    l.position.set(from.x, 0.08, from.z);
    l.rotation.y = Math.atan2(dir.x, dir.z);
    l.scale.set(w, 1, len);
  };

  function pickMove() {
    const list = S.stage === 2 ? ['whip', 'stomp', 'missiles', 'whip', 'stomp'] : ['whip', 'stomp', 'missiles'];
    let m = list[Math.floor(Math.random() * list.length)];
    if (m === S.lastMove) m = list[(list.indexOf(m) + 1) % list.length];
    S.lastMove = m;
    return m;
  }
  function startMove(m, p) {
    S.move = m;
    S.t = 0;
    S.phase = 'move';
    S.hitOnce = false;
    if (m === 'whip') {
      S.dir.set(p.x - S.pos.x, 0, p.z - S.pos.z).normalize();
      S.lane = { from: S.pos.clone(), dir: S.dir.clone(), len: 15 * RK_SCALE * 0.95, w: 3.4 };
      showLane(lanes[0], S.lane.from, S.lane.dir, S.lane.len, S.lane.w);
      S.whipArm = Math.random() < 0.5 ? 0 : 1;
      play('alarm');
    } else if (m === 'stomp') {
      S.disc = getDisc(4.5);
      S.target.set(p.x, 0, p.z);
      play('swoosh');
    } else if (m === 'missiles') {
      const n = S.stage === 2 ? 8 : 6;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * PI * 2;
        const d = i === 0 ? 0 : 2.5 + Math.random() * 7;
        const at = clampArena(new THREE.Vector3(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d), 1.5);
        const disc = getDisc(2.3);
        disc.position.set(at.x, 0.06, at.z);
        const m2 = getDrop(MISSILE_G, missileM);
        drops.push({ m: m2, at, disc, delay: 1.3 + i * 0.13, done: false, kind: 'missile', from: S.pos.clone().setY(8) });
      }
      S.armUp = [1, 1];
      play('alarm');
    }
  }
  function next() {
    S.combo++;
    S.move = null;
    S.t = 0;
    S.whip = [0, 0];
    S.armUp = [0, 0];
    if (S.combo >= 3) {
      S.phase = 'overheat';
      S.combo = 0;
      S.coreHits = 0;
      play('steam');
      play('yawn');
      S.events.push({ type: 'overheat' });
      refreshCores();
    } else S.phase = 'pause';
  }

  // ---------- 🐉 Glacius ----------
  function dragonUpdate(dt, time, p, feetY) {
    if (!S.dOn || !gl) return;
    S.dT += dt;
    const hot = S.phase === 'overheat';
    let want = null;
    if (S.dPhase === 'circle') {
      S.dA += dt * 0.32;
      want = new THREE.Vector3(Math.cos(S.dA) * 34, 9 + Math.sin(time * 0.9) * 1.2, Math.sin(S.dA) * 34);
      S.dCd -= dt;
      if (S.dCd <= 0 && !hot && S.on) {
        const m = S.dLast === 'breath' ? 'icicles' : Math.random() < 0.6 ? 'breath' : 'icicles';
        S.dLast = m;
        S.dT = 0;
        if (m === 'breath') {
          // 由冰台邊（對住你嗰邊）噴一條直路穿過你
          const a = Math.atan2(p.z, p.x) + PI + (Math.random() - 0.5) * 0.8;
          S.dLaneFrom.set(Math.cos(a) * (R + 4), 0, Math.sin(a) * (R + 4));
          S.dDir.set(p.x - S.dLaneFrom.x, 0, p.z - S.dLaneFrom.z).normalize();
          S.dPhase = 'breathAim';
          S.dHit = false;
          play('roar');
        } else {
          for (let i = 0; i < 5; i++) {
            const a = Math.random() * PI * 2;
            const d = i === 0 ? 0 : 3 + Math.random() * 6;
            const at = clampArena(new THREE.Vector3(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d), 1.5);
            const disc = getDisc(2.2);
            disc.position.set(at.x, 0.06, at.z);
            const m2 = getDrop(ICICLE_G, icicleM);
            drops.push({ m: m2, at, disc, delay: 1.4 + i * 0.15, done: false, kind: 'icicle' });
          }
          S.dPhase = 'icicles';
          play('crystal');
        }
      }
    } else if (S.dPhase === 'breathAim' || S.dPhase === 'breath') {
      const hover = S.dLaneFrom.clone().addScaledVector(S.dDir, -6).setY(7);
      want = hover;
      const laneLen = (R + 4) * 2;
      if (S.dPhase === 'breathAim') {
        showLane(lanes[1], S.dLaneFrom, S.dDir, laneLen, 4.6);
        lanes[1].material.opacity = 0.18 + 0.3 * Math.min(1, S.dT / 1.5) + 0.12 * Math.sin(time * 25);
        gl.dragon?.roar?.(Math.min(1, S.dT / 1.5) * 0.6);
        if (S.dT > 1.6) {
          S.dPhase = 'breath';
          S.dT = 0;
          play('frostBreath');
          play('swoosh');
        }
      } else {
        S.dBreath = Math.min(1, S.dBreath + dt * 5);
        lanes[1].visible = false;
        beam.visible = true;
        beam.position.set(S.dLaneFrom.x, 1.2, S.dLaneFrom.z);
        beam.rotation.y = Math.atan2(S.dDir.x, S.dDir.z);
        beam.scale.set(1 + 0.1 * Math.sin(time * 30), 1, laneLen);
        beam.material.opacity = 0.45 * S.dBreath;
        if (!S.dHit && inLane(p, S.dLaneFrom, S.dDir, laneLen, 4.6) && feetY < 2.5) {
          S.dHit = true;
          hurt('breath');
        }
        if (Math.random() < 0.5) burst(S.dLaneFrom.x + S.dDir.x * Math.random() * laneLen, 0.6, S.dLaneFrom.z + S.dDir.z * Math.random() * laneLen, 2, 3);
        if (S.dT > 1.2) {
          beam.visible = false;
          S.dPhase = 'circle';
          S.dCd = 6.5;
          S.dA = Math.atan2(S.dPos.z, S.dPos.x);
        }
      }
    } else if (S.dPhase === 'icicles') {
      S.dA += dt * 0.32;
      want = new THREE.Vector3(Math.cos(S.dA) * 34, 10, Math.sin(S.dA) * 34);
      if (!drops.some((x) => x.kind === 'icicle' && !x.done)) {
        S.dPhase = 'circle';
        S.dCd = 6.5;
      }
    }
    if (S.dPhase !== 'breath') S.dBreath = Math.max(0, S.dBreath - dt * 4);
    gl.dragon?.setBreath?.(S.dBreath);
    if (S.dPhase === 'circle' || S.dPhase === 'icicles') gl.dragon?.roar?.(0);
    if (want) {
      const prev = S.dPos.clone();
      S.dPos.lerp(want, Math.min(1, dt * 1.6));
      const mv = S.dPos.clone().sub(prev);
      // 面向：噴緊 = 望住條路；平時 = 飛行方向
      const face = S.dPhase.startsWith('breath') ? S.dDir : mv.lengthSq() > 1e-6 ? mv : null;
      if (face) {
        const yaw = Math.atan2(-face.x, -face.z); // 模型面向 -z
        let dy = yaw - S.dYaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        S.dYaw += dy * Math.min(1, dt * 3);
      }
    }
    D.position.copy(S.dPos);
    D.rotation.set(0, S.dYaw, 0);
    gl.g.userData.extra?.(time, 0.5, null);
  }

  const api = {
    get on() { return S.on; },
    get hearts() { return S.hearts; },
    get broken() { return S.broken; },
    get coreHp() { return S.coreHp; },
    get stage() { return S.stage; },
    get overheated() { return S.phase === 'overheat'; },
    get group() { return K; },
    get dragonGroup() { return D; },
    get dragon() { return ensureDragon(); },
    head: rk.head,
    rig: rk,
    // 開始一段（stage 1 或 2）；broken = 已經打爆咗幾粒
    start({ stage = 1, broken = 0 } = {}) {
      clearFx();
      S.on = true;
      S.stage = stage;
      S.broken = broken;
      S.coreHp = CORE_HITS;
      S.hearts = RK_HEARTS;
      S.phase = 'intro';
      S.t = 0;
      S.combo = 0;
      S.inv = 2;
      S.heat = 0;
      S.fly = 0;
      S.brokenK = 0;
      S.pos.set(AA20_KR_HOME.x, 0, AA20_KR_HOME.z);
      S.y = 0;
      K.visible = true;
      refreshCores();
      S.dOn = stage === 2;
      if (S.dOn) {
        ensureDragon();
        D.visible = !!gl;
        S.dPhase = 'circle';
        S.dCd = 5;
        gl?.dragon?.setCurse?.(3);
        gl?.dragon?.setFreed?.(0);
        gl?.dragon?.setFly?.(1);
      } else D.visible = false;
    },
    // 短片用：擺好（唔郁）
    pose({ x = AA20_KR_HOME.x, z = AA20_KR_HOME.z, y = 0, yaw = 0, fly = 0, broken = null } = {}) {
      K.visible = true;
      S.pos.set(x, 0, z);
      S.y = y;
      S.yaw = yaw;
      S.fly = fly;
      if (broken != null) S.broken = broken;
      refreshCores();
    },
    // 短片用：Glacius 擺位
    poseDragon({ x, y, z, yaw = 0, fly = 1, breath = 0, roar = 0, curse = 3, freed = 0, tired = 0, visible = true }) {
      ensureDragon();
      D.visible = visible && !!gl;
      if (!gl) return;
      S.dPos.set(x, y, z);
      S.dYaw = yaw;
      D.position.copy(S.dPos);
      D.rotation.set(0, yaw, 0);
      const d = gl.dragon;
      d?.setFly?.(fly);
      d?.setBreath?.(breath);
      d?.roar?.(roar);
      d?.setCurse?.(curse);
      d?.setFreed?.(freed);
      d?.setTired?.(tired);
    },
    animDragon(time) {
      if (gl && D.visible) gl.g.userData.extra?.(time, 0.5, null);
    },
    // 短片用：每格郁吓個樣（唔打）
    animPose(time, { heat = 0, broken = 0, whip = [0, 0], armUp = [0, 0], moving = 0 } = {}) {
      K.position.set(S.pos.x, S.y, S.pos.z);
      K.rotation.set(0, S.yaw, 0);
      rk.fx(time, { fly: S.fly, heat, broken, whip, armUp, moving });
    },
    stop() {
      S.on = false;
      S.phase = 'idle';
      S.dOn = false;
      clearFx();
    },
    hide() {
      api.stop();
      K.visible = false;
      D.visible = false;
    },
    // 🏏 打（p = 玩家本地位置）→ 'hit' | 'core' | 'shield' | 'far' | null
    hit(p) {
      if (!S.on) return null;
      const d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z);
      if (d > 6.8) return 'far';
      if (S.phase !== 'overheat') {
        play('ring');
        return 'shield';
      }
      S.coreHp--;
      const ci = targetCore();
      const c = rk.cores[ci];
      const wp = new THREE.Vector3();
      c.o.getWorldPosition(wp);
      root.worldToLocal(wp);
      burst(wp.x, wp.y, wp.z, 18, 6);
      play('hit');
      if (S.coreHp > 0) return 'hit';
      // 💥 打爆一粒
      S.broken++;
      S.coreHp = CORE_HITS;
      burst(wp.x, wp.y, wp.z, 50, 10);
      play('boom');
      S.events.push({ type: 'core', left: 4 - S.broken });
      S.events.push({ type: 'shake', k: 0.7 });
      if (S.broken >= 4) {
        S.phase = 'broken';
        S.t = 0;
        S.on = false;
        S.dOn = false;
        clearFx();
        refreshCores();
        S.events.push({ type: 'broken' });
        return 'core';
      }
      if (S.stage === 1 && S.broken >= 2) {
        S.phase = 'wait';
        S.t = 0;
        S.on = false;
        clearFx();
        refreshCores();
        S.events.push({ type: 'phase2' });
        return 'core';
      }
      // 醒返
      S.phase = 'pause';
      S.t = 0;
      play('roar');
      refreshCores();
      return 'core';
    },
    near(p, d = 6.8) {
      return Math.hypot(p.x - S.pos.x, p.z - S.pos.z) < d;
    },
    // 每格：p = 玩家本地位置，feetY = 跳幾高
    update(dt, time, p, feetY = 0) {
      if (!K.visible) return S.events.splice(0);
      S.inv = Math.max(0, S.inv - dt);
      S.t += dt;
      const faceP = S.phase !== 'broken' && !(S.phase === 'move' && S.move === 'whip' && S.t > 0.9);
      if (faceP) {
        const want = Math.atan2(p.x - S.pos.x, p.z - S.pos.z);
        let dy = want - S.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        S.yaw += dy * Math.min(1, dt * 3);
      }
      let moving = 0;
      let wantY = 0;
      let wantFly = 0;
      let wantHeat = 0;
      const sp = S.stage === 2 ? 1.25 : 1; // 第 2 段慢少少（有 Glacius 一齊打）
      if (S.phase === 'intro') {
        if (S.t > 1.6) {
          S.phase = 'pause';
          S.t = 0;
        }
      } else if (S.phase === 'pause') {
        const d = Math.hypot(p.x - S.pos.x, p.z - S.pos.z);
        if (d > 8) {
          S.pos.x += ((p.x - S.pos.x) / d) * dt * 3;
          S.pos.z += ((p.z - S.pos.z) / d) * dt * 3;
          moving = 1;
        }
        if (S.t > 1.2 * sp && S.on) startMove(pickMove(), p);
      } else if (S.phase === 'move') {
        if (S.move === 'whip') {
          const T = 1.25 * sp;
          lanes[0].material.opacity = 0.18 + 0.28 * Math.min(1, S.t / T) + 0.12 * Math.sin(time * 25);
          const w = S.t < T ? -0.25 * (S.t / T) : Math.min(1, (S.t - T) / 0.18) * (S.t < T + 0.55 ? 1 : Math.max(0, 1 - (S.t - T - 0.55) / 0.3));
          S.whip = [0, 0];
          S.whip[S.whipArm] = Math.max(0, w);
          // 鞭甩出去嗰陣面向條路
          if (S.t > 0.9) S.yaw = Math.atan2(S.lane.dir.x, S.lane.dir.z);
          if (S.t >= T && !S.hitOnce) {
            S.hitOnce = true;
            lanes[0].visible = false;
            play('whip');
            play('slam');
            S.events.push({ type: 'shake', k: 0.5 });
            for (let k = 0; k < 6; k++) burst(S.lane.from.x + S.lane.dir.x * (k + 1) * 2.4, 0.5, S.lane.from.z + S.lane.dir.z * (k + 1) * 2.4, 4, 4);
            if (inLane(p, S.lane.from, S.lane.dir, S.lane.len, S.lane.w) && feetY < 1.6) hurt('whip');
          }
          if (S.t > T + 0.9) next();
        } else if (S.move === 'stomp') {
          const up = 1.0;
          const follow = 1.6 * sp;
          const lock = 0.45;
          if (S.t < up + follow) {
            S.target.lerp(new THREE.Vector3(p.x, 0, p.z), Math.min(1, dt * 3.5));
            wantFly = 1;
            wantY = 10;
            S.pos.lerp(new THREE.Vector3(S.target.x, 0, S.target.z), Math.min(1, dt * 1.5));
          } else if (S.t < up + follow + lock) {
            wantFly = 1;
            wantY = 11;
            S.pos.lerp(new THREE.Vector3(S.target.x, 0, S.target.z), Math.min(1, dt * 6));
          } else {
            wantFly = 0.3;
            S.pos.set(S.target.x, 0, S.target.z);
            S.y = Math.max(0, S.y - dt * 50);
            wantY = 0;
            if (S.y <= 0.01 && !S.hitOnce) {
              S.hitOnce = true;
              S.disc.visible = false;
              burst(S.target.x, 0.3, S.target.z, 44, 10);
              play('slam');
              play('boom');
              S.events.push({ type: 'shake', k: 0.9 });
              if (Math.hypot(p.x - S.target.x, p.z - S.target.z) < 4.5) hurt('stomp');
              if (S.stage === 2) {
                wave.visible = true;
                S.waveR = 1;
                S.waveHit = false;
              } else S.t = 99;
            }
          }
          if (S.disc?.visible) {
            S.disc.position.set(S.target.x, 0.06, S.target.z);
            S.disc.userData.fill.material.opacity = 0.15 + 0.4 * Math.min(1, S.t / (up + follow + lock)) + (S.t > up + follow ? 0.2 * Math.sin(time * 30) : 0);
          }
          if (wave.visible) {
            S.waveR += dt * 12;
            wave.position.set(S.target.x, 0.3, S.target.z);
            wave.scale.setScalar(S.waveR);
            wave.material.opacity = Math.max(0, 0.9 - S.waveR / (R * 2));
            const d = Math.hypot(p.x - S.target.x, p.z - S.target.z);
            if (!S.waveHit && Math.abs(d - S.waveR) < 0.9 && feetY < 0.7) {
              S.waveHit = true;
              hurt('wave');
            }
            if (S.waveR > R * 2) {
              wave.visible = false;
              S.t = 99;
            }
          }
          if (S.t >= 99) {
            clampArena(S.pos, 4);
            next();
          }
        } else if (S.move === 'missiles') {
          let left = 0;
          for (const X of drops) {
            if (X.kind !== 'missile' || X.done) continue;
            left++;
            const k = Math.min(1, S.t / (X.delay * sp));
            X.disc.userData.fill.material.opacity = 0.12 + 0.35 * k;
            // 先向上飛，再插落嚟
            if (k < 0.45) {
              const u = k / 0.45;
              X.m.position.set(S.pos.x + (Math.random() - 0.5) * 0.2, 6 + u * 14, S.pos.z);
              X.m.rotation.set(-PI / 2, 0, 0);
            } else {
              const u = (k - 0.45) / 0.55;
              X.m.position.set(X.at.x, 20 - 20 * u * u, X.at.z);
              X.m.rotation.set(PI / 2, 0, 0);
            }
            if (k >= 1) {
              X.done = true;
              X.disc.visible = false;
              X.m.visible = false;
              burst(X.at.x, 0.4, X.at.z, 18, 7);
              play('pop');
              if (Math.hypot(p.x - X.at.x, p.z - X.at.z) < 2.3) hurt('missile');
            }
          }
          if (!left) {
            for (let i = drops.length - 1; i >= 0; i--) if (drops[i].kind === 'missile') drops.splice(i, 1);
            S.events.push({ type: 'shake', k: 0.4 });
            next();
          }
        }
      } else if (S.phase === 'overheat') {
        wantHeat = 1;
        if (Math.random() < dt * 8) burst(S.pos.x + (Math.random() - 0.5) * 2, 5, S.pos.z + (Math.random() - 0.5) * 2, 2, 2);
        if (S.t >= OVERHEAT_TIME) {
          S.phase = 'pause';
          S.t = 0;
          play('roar');
          refreshCores();
          S.events.push({ type: 'cool' });
        }
      } else if (S.phase === 'wait') {
        wantHeat = 0.6;
      } else if (S.phase === 'broken') {
        S.brokenK = Math.min(1, S.brokenK + dt / 1.5);
        if (Math.random() < dt * 10) burst(S.pos.x + (Math.random() - 0.5) * 3, 3 + Math.random() * 3, S.pos.z + (Math.random() - 0.5) * 3, 3, 4);
      }
      // 🎯 冰柱（Glacius 嘅）都喺度落
      for (const X of drops) {
        if (X.kind !== 'icicle' || X.done) continue;
        X.t = (X.t || 0) + dt;
        const k = Math.min(1, X.t / X.delay);
        X.disc.userData.fill.material.opacity = 0.12 + 0.35 * k;
        X.m.position.set(X.at.x, 18 - 16.4 * Math.max(0, (k - 0.5) / 0.5) ** 2, X.at.z);
        if (k >= 1) {
          X.done = true;
          X.disc.visible = false;
          X.m.visible = false;
          burst(X.at.x, 0.5, X.at.z, 16, 6);
          play('crystal');
          if (Math.hypot(p.x - X.at.x, p.z - X.at.z) < 2.2) hurt('icicle');
        }
      }
      for (let i = drops.length - 1; i >= 0; i--) if (drops[i].kind === 'icicle' && drops[i].done) drops.splice(i, 1);
      if (S.phase !== 'move' || S.move !== 'stomp') S.y += (wantY - S.y) * Math.min(1, dt * 4);
      else if (S.y < wantY && wantFly > 0.5) S.y += (wantY - S.y) * Math.min(1, dt * 3);
      S.fly += (wantFly - S.fly) * Math.min(1, dt * 6);
      S.heat += (wantHeat - S.heat) * Math.min(1, dt * 4);
      clampArena(S.pos, 3);
      K.position.set(S.pos.x, S.y, S.pos.z);
      K.rotation.set(0, S.yaw, S.phase === 'broken' ? 0.15 * S.brokenK : 0);
      rk.fx(time, { moving, fly: S.fly, heat: S.heat, whip: S.whip, armUp: S.armUp, broken: S.brokenK });
      dragonUpdate(dt, time, p, feetY);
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
      return S.events.splice(0); // hit()（撳掣）同 update 嘅事件一齊交出去
    },
    burst,
    debug: {
      overheat: () => {
        clearFx();
        S.move = null;
        S.phase = 'overheat';
        S.t = 0;
        S.combo = 0;
        refreshCores();
      },
      // 即刻打爆而家嗰粒核心
      smash: () => {
        api.debug.overheat();
        S.coreHp = 1;
        const p = { x: S.pos.x, z: S.pos.z + 2 };
        return api.hit(p);
      },
      god: (on = true) => (S.god = on),
      state: () => ({ phase: S.phase, move: S.move, stage: S.stage, broken: S.broken, coreHp: S.coreHp, hearts: S.hearts, pos: S.pos.clone(), dragon: S.dOn ? S.dPhase : null }),
    },
  };
  return api;
}
