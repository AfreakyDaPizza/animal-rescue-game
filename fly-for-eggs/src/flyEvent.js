// 🐉 Fly Event（小朋友 2027-01-01，Issue #41：「the fly event where you follow the dragon dodge obstacles and get cool stuff including new pets and stuff」）
// 跟真實時鐘：每個鐘 :20 開 10 分鐘（FLY_EVENT_* 喺 balance.js）；AP／📢 Admin Abuse 可以強制開（forceFly）
// 活動開緊：新年龍喺 Hub 上面兜圈飛。喺 Hub 地下撳 E（或者撳頂嘅 🐉 FLY 膠囊）→ 跟住條龍飛一圈：
//   向前自動飛（FLY_SPEED），你淨係控制上下左右（W／Space 上、S／Shift 落、A／D 左右；手機：搖桿 + JUMP = 上）
//   穿過條龍留低嘅光圈 = 🧧（連擊越多倍數越高），🌟 金圈 = 多啲；
//   避開：🎆 煙花（紅色圓圈警告）、🏮 燈籠、☄️ 跌落嚟嘅石（紅色直光柱警告）→ 撞到少 1 ❤️（冇晒 = 跌返 Hub，🧧 照keep）
//   飛完一圈：+🧧 + 冇撞過再加 + 🎁 Dragon Chest（🧧／🏮 蛋／變異 Charm）
// 測試：ffe.fly.force(秒)、ffe.fly.start()、ffe.fly.state()、ffe.fly.skip(米)
import * as THREE from 'three';
import {
  FLY_EVENT_EVERY, FLY_EVENT_AT, FLY_EVENT_LENGTH, FLY_SPEED, FLY_STEER_SPEED, FLY_LANE_W, FLY_LANE_H, FLY_HEARTS,
  FLY_RING_EVERY, FLY_RING_R, FLY_RING_TOKENS, FLY_GOLD_RING_EVERY, FLY_GOLD_RING_TOKENS, FLY_STREAK_MULTS,
  FLY_LAP_TOKENS, FLY_PERFECT_TOKENS, FLY_OBSTACLE_EVERY, FLY_HIT_SAFE_SECONDS, FLY_CHEST, rarityOf, MUTATIONS,
} from './data/balance.js';
import { state } from './state.js';
import { input, readMove, isTouch } from './input.js';
import { buildNyDragon, SEGMENTS, SEG_SPACING } from './nyDragon.js';
import { addTokens, giveFestivalEgg, giveCharm, ensureNy } from './nyShop.js';
import { boostMult } from './boosts.js';
import { sparkMaterial } from './fireworks.js';

// ---------------- ⏰ 時間表 ----------------
export const fly = { forcedUntil: 0, forcedMult: 1, forcedLabel: '' };
export function flyEventNow(now = Date.now()) {
  if (fly.forcedUntil > now) return { on: true, left: (fly.forcedUntil - now) / 1000, mult: fly.forcedMult, label: fly.forcedLabel };
  const sec = now / 1000;
  const into = (((sec - FLY_EVENT_AT) % FLY_EVENT_EVERY) + FLY_EVENT_EVERY) % FLY_EVENT_EVERY;
  if (into < FLY_EVENT_LENGTH) return { on: true, left: FLY_EVENT_LENGTH - into, mult: 1, label: '' };
  return { on: false, nextIn: FLY_EVENT_EVERY - into, mult: 1 };
}
// seconds = 0 → 停（強制嘅）；mult = 🧧 倍數（Admin Abuse Frenzy）
export function forceFly(seconds = FLY_EVENT_LENGTH, mult = 1, label = '') {
  fly.forcedUntil = seconds > 0 ? Date.now() + seconds * 1000 : 0;
  fly.forcedMult = mult;
  fly.forcedLabel = label;
}

// ---------------- 🛣️ 條路（圍住生態區雲柱兜兩個圈，有高有低；閉合）----------------
function makePath() {
  const pts = [];
  const N = 60;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 6; // 三個圈（半徑 103–147 米：喺雲柱（≤ 82 米）同遠處風景中間）
    const r = 125 + 22 * Math.sin((4 / 3) * a + 0.8);
    const y = 185 + 125 * Math.sin(a / 3) + 28 * Math.sin((7 / 3) * a);
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const M = 2400;
  const P = curve.getSpacedPoints(M);
  const L = curve.getLength();
  return { curve, P, L, M };
}
const PATH = makePath();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
// 路上面第 s 米：位置 + 向前 T、右 R、上 U
function frameAt(s, out = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() }) {
  const { P, L, M } = PATH;
  const x = ((((s % L) + L) % L) / L) * M;
  const i = Math.floor(x);
  const f = x - i;
  _a.copy(P[i % M]);
  _b.copy(P[(i + 1) % M]);
  out.p.copy(_a).lerp(_b, f);
  out.t.copy(P[(i + 2) % M]).sub(P[(i - 1 + M) % M]).normalize();
  out.r.crossVectors(out.t, UP).normalize();
  out.u.crossVectors(out.r, out.t).normalize();
  return out;
}

// 條龍飛過嘅線（光圈跟住佢）：離條路中間幾遠，每圈隨機（平滑 sin）
function makeOffset() {
  const ph = Array.from({ length: 6 }, () => Math.random() * Math.PI * 2);
  const L = PATH.L;
  const k = (n) => (n * Math.PI * 2) / L;
  return (s) => ({
    x: (FLY_LANE_W - 2.2) * (0.6 * Math.sin(k(7) * s + ph[0]) + 0.4 * Math.sin(k(17) * s + ph[1])),
    y: (FLY_LANE_H - 1.8) * (0.6 * Math.sin(k(5) * s + ph[2]) + 0.4 * Math.sin(k(13) * s + ph[3])),
  });
}

// ---------------- 🎨 樣 ----------------
const ringGeo = new THREE.TorusGeometry(FLY_RING_R, 0.17, 8, 32);
const glowGeo = new THREE.TorusGeometry(FLY_RING_R, 0.5, 8, 32);
function lanternModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), new THREE.MeshStandardMaterial({ color: 0xe53935, emissive: 0xff3d00, emissiveIntensity: 0.9, roughness: 0.6 }));
  body.scale.set(1, 0.85, 1);
  g.add(body);
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc233, metalness: 0.6, roughness: 0.3, emissive: 0x7a4a00, emissiveIntensity: 0.5 });
  for (const y of [-0.78, 0.78]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 10), gold);
    cap.position.y = y;
    g.add(cap);
  }
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 0.8, 6), gold);
  tassel.position.y = -1.25;
  g.add(tassel);
  for (let k = 0; k < 4; k++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.03, 4, 20), gold);
    rib.rotation.y = (k / 4) * Math.PI;
    rib.scale.set(1, 0.85, 1);
    g.add(rib);
  }
  return g;
}
function rockModel() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(1.3), new THREE.MeshStandardMaterial({ color: 0x5d4037, flatShading: true, roughness: 0.9, emissive: 0xff6d00, emissiveIntensity: 0.15 })));
  return g;
}

// ---------------- 建立 ----------------
export function createFlyEvent(scene, fx) {
  ensureNy();
  const dragon = buildNyDragon();
  dragon.g.visible = false;
  scene.add(dragon.g);
  // 光圈（InstancedMesh：實心 + 外面一圈柔光）
  const MAXR = Math.ceil(PATH.L / FLY_RING_EVERY) + 2;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, MAXR);
  const glows = new THREE.InstancedMesh(glowGeo, glowMat, MAXR);
  for (const o of [rings, glows]) {
    o.frustumCulled = false;
    o.visible = false;
    o.count = 0;
    scene.add(o);
  }
  // ✨ 條龍後面嘅閃粉尾巴（由龍尾去你前面）
  const TRAIL = 90;
  const trailPos = new Float32Array(TRAIL * 3);
  const trailCol = new Float32Array(TRAIL * 3);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  tg.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  const trailA = new Float32Array(TRAIL);
  tg.setAttribute('alpha', new THREE.BufferAttribute(trailA, 1));
  const trail = new THREE.Points(tg, sparkMaterial(0.55));
  trail.frustumCulled = false;
  trail.visible = false;
  scene.add(trail);
  // ⚠️ 障礙物共用嘅警告
  const warnCircleGeo = new THREE.RingGeometry(0.86, 1, 40);
  const warnDiscGeo = new THREE.CircleGeometry(1, 40);
  const warnBeamGeo = new THREE.PlaneGeometry(1, 1);
  for (const g of [warnCircleGeo, warnDiscGeo, warnBeamGeo]) g.userData.shared = true;
  const warnMat = () => new THREE.MeshBasicMaterial({ color: 0xff5252, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const obsGroup = new THREE.Group();
  scene.add(obsGroup);

  const F = {
    dragon, rings, glows, trail, obsGroup,
    run: null, // 飛緊 = { s, lx, ly, … }
    cruiseS: 0,
    result: null,
    hud: null,
  };
  createHud(F);

  // ---------------- 開始一圈 ----------------
  F.start = (P) => {
    ensureNy();
    const off = makeOffset();
    const list = [];
    const gold = new THREE.Color(0xffd740);
    const red = new THREE.Color(0xff5252);
    let k = 0;
    for (let s = 70; s < PATH.L - 40; s += FLY_RING_EVERY) {
      const o = off(s);
      list.push({ s, x: o.x, y: o.y, gold: (k + 1) % FLY_GOLD_RING_EVERY === 0, state: 'wait', fade: 1 });
      k++;
    }
    rings.count = glows.count = list.length;
    list.forEach((R, i) => {
      rings.setColorAt(i, R.gold ? gold : red);
      glows.setColorAt(i, R.gold ? gold : red);
    });
    rings.instanceColor.needsUpdate = glows.instanceColor.needsUpdate = true;
    // 障礙物：喺兩個光圈中間（唔會撞正個圈）；頭 150 米冇
    const obs = [];
    for (let i = 1; i < list.length; i++) {
      const s = (list[i - 1].s + list[i].s) / 2;
      if (s < 160) continue;
      const prog = s / PATH.L;
      if (Math.random() > (FLY_RING_EVERY / FLY_OBSTACLE_EVERY) * (0.7 + 0.5 * prog)) continue;
      const roll = Math.random();
      const o = off(s);
      if (roll < 0.42) obs.push({ kind: 'firework', s, x: clampL(o.x + rnd(-2.5, 2.5)), y: clampH(o.y + rnd(-2, 2)), r: 3.2 });
      else if (roll < 0.74) {
        const n = 2 + (Math.random() < prog ? 1 : 0);
        for (let j = 0; j < n; j++) obs.push({ kind: 'lantern', s: s + j * 2.5, x: rnd(-FLY_LANE_W, FLY_LANE_W), y: rnd(-FLY_LANE_H, FLY_LANE_H), r: 1.5, ph: Math.random() * 6 });
      } else obs.push({ kind: 'rock', s, x: clampL(o.x + rnd(-2, 2)), y: 0, r: 1.7 });
    }
    F.run = { s: 0, lx: 0, ly: 0, vx: 0, vy: 0, off, rings: list, obs, hearts: FLY_HEARTS, tokens: 0, streak: 0, bestStreak: 0, hitT: 0, hits: 0, ringsHit: 0, mult: flyEventNow().mult || 1, t: 0, shake: 0 };
    state.flyStats.flights++;
    rings.visible = glows.visible = trail.visible = true;
    dragon.g.visible = true;
    P.flying = true;
    P.vel.set(0, 0, 0);
    P.tp.avatar.g.rotation.order = 'YXZ';
    F.hud.root.hidden = false;
    F.hud.hint.hidden = false;
    setTimeout(() => (F.hud.hint.hidden = true), 7000);
  };

  // 完：why = 'lap' | 'fell' | 'quit'；回傳結果（main.js 出大字 + 傳送返 Hub）
  F.finish = (P, why) => {
    const R = F.run;
    if (!R) return null;
    const out = { why, tokens: R.tokens, rings: R.ringsHit, total: R.rings.length, hits: R.hits, bestStreak: R.bestStreak, bonus: 0, chest: null };
    if (why === 'lap') {
      out.bonus += addTokens(FLY_LAP_TOKENS * R.mult);
      if (R.hits === 0) out.perfect = addTokens(FLY_PERFECT_TOKENS * R.mult);
      out.chest = rollChest(R.mult);
      state.flyStats.laps++;
    }
    state.flyStats.rings += R.ringsHit;
    state.flyStats.best = Math.max(state.flyStats.best || 0, R.bestStreak);
    F.run = null;
    rings.visible = glows.visible = trail.visible = false;
    for (const c of [...obsGroup.children]) disposeObj(c);
    P.flying = false;
    const av = P.tp.avatar;
    av.g.rotation.x = 0;
    F.hud.root.hidden = true;
    F.hud.hint.hidden = true;
    return out;
  };

  function rollChest(mult) {
    let x = Math.random();
    for (const c of FLY_CHEST) {
      x -= c.chance;
      if (x > 0) continue;
      if (c.kind === 'tokens') return { kind: 'tokens', n: addTokens(c.n * mult) };
      if (c.kind === 'egg') {
        const egg = giveFestivalEgg(c.rarity);
        if (egg) return { kind: 'egg', egg };
        return { kind: 'tokens', n: addTokens(30 * mult) }; // 背包滿：俾 🧧
      }
      if (c.kind === 'charm') return { kind: 'charm', mut: giveCharm() };
    }
    return { kind: 'tokens', n: addTokens(30 * mult) };
  }

  // ---------------- 每格 ----------------
  const fr = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() };
  const fr2 = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() };
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _w = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const world = (s, x, y, out) => {
    frameAt(s, fr2);
    return out.copy(fr2.p).addScaledVector(fr2.r, x).addScaledVector(fr2.u, y);
  };
  const segFrame = { p: new THREE.Vector3(), f: new THREE.Vector3(), u: new THREE.Vector3() };
  const _n = new THREE.Vector3();
  function poseDragon(sHead, offFn, t) {
    dragon.setPose((i) => {
      const s = sHead - i * SEG_SPACING;
      const o = offFn(s);
      const wig = Math.sin(t * 3.2 - i * 0.32) * 0.9 * (i / SEGMENTS);
      const bob = Math.cos(t * 2.4 - i * 0.28) * 0.5 * (i / SEGMENTS);
      world(s, o.x + wig, o.y + bob, segFrame.p);
      const o2 = offFn(s + 0.6);
      world(s + 0.6, o2.x + Math.sin(t * 3.2 - (i - 0.5) * 0.32) * 0.9 * (i / SEGMENTS), o2.y, _n);
      segFrame.f.copy(_n).sub(segFrame.p).normalize();
      segFrame.u.copy(fr2.u);
      return segFrame;
    }, t);
  }
  const noOff = () => ({ x: 0, y: 0 });

  F.update = (dt, t, P, { on, active, fx: fxw, onHit, onRing }) => {
    const R = F.run;
    // 冇人飛：活動開緊 → 條龍自己兜圈（Hub 望到）
    if (!R) {
      dragon.g.visible = on;
      if (on) {
        F.cruiseS += FLY_SPEED * dt;
        poseDragon(F.cruiseS, noOff, t);
      }
      return null;
    }
    if (!active) dt = 0;
    R.t += dt;
    // 控制：上下左右
    const m = readMove();
    const up = Math.max(-1, Math.min(1, m.y + (input.jumpHeld || input.keys.has('Space') ? 1 : 0) - (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') ? 1 : 0)));
    R.vx += (m.x * FLY_STEER_SPEED - R.vx) * Math.min(1, dt * 7);
    R.vy += (up * FLY_STEER_SPEED - R.vy) * Math.min(1, dt * 7);
    R.lx = clampL(R.lx + R.vx * dt);
    R.ly = clampH(R.ly + R.vy * dt);
    const prevS = R.s;
    R.s += FLY_SPEED * dt;
    frameAt(R.s, fr);
    P.pos.copy(fr.p).addScaledVector(fr.r, R.lx).addScaledVector(fr.u, R.ly - 1);
    P.vel.copy(fr.t).multiplyScalar(FLY_SPEED);
    // 鏡頭：跟住條路嘅方向（慢慢轉）
    const yaw = Math.atan2(-fr.t.x, -fr.t.z);
    let d = yaw - P.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    P.yaw += d * Math.min(1, dt * 4);
    P.pitch += (-0.12 + Math.asin(Math.max(-1, Math.min(1, fr.t.y))) * 0.6 - R.vy * 0.01 - P.pitch) * Math.min(1, dt * 3);
    R.hitT = Math.max(0, R.hitT - dt);
    R.shake = Math.max(0, R.shake - dt * 2.5);

    // 龍：喺你前面
    const lead = 46; // 龍頭喺你前面幾遠（龍身 ~36 米，尾喺你前面）
    poseDragon(R.s + lead, R.off, t);
    // 光圈
    const mult = streakMult(R.streak);
    R.rings.forEach((ring, i) => {
      if (ring.state === 'wait' && prevS < ring.s && R.s >= ring.s) {
        const dd = Math.hypot(R.lx - ring.x, R.ly - ring.y);
        if (dd < FLY_RING_R + 0.4) {
          ring.state = 'got';
          R.streak++;
          R.bestStreak = Math.max(R.bestStreak, R.streak);
          R.ringsHit++;
          const base = ring.gold ? FLY_GOLD_RING_TOKENS : FLY_RING_TOKENS;
          const got = addTokens(base * streakMult(R.streak) * R.mult);
          R.tokens += got;
          world(ring.s, ring.x, ring.y, _w);
          fxw?.burst(_w, { color: ring.gold ? 0xffd740 : 0xff8a80, r: 3, rise: false });
          onRing?.(got, ring.gold, R.streak);
        } else {
          ring.state = 'miss';
          R.streak = 0;
        }
      }
      if (ring.state !== 'wait') ring.fade = Math.max(0, ring.fade - dt * 3);
      const ahead = ring.s - R.s;
      const vis = ahead > -8 && ahead < 260 && ring.fade > 0.01;
      frameAt(ring.s, fr2);
      _w.copy(fr2.p).addScaledVector(fr2.r, ring.x).addScaledVector(fr2.u, ring.y);
      basis.makeBasis(fr2.r, fr2.u, fr2.t);
      _q.setFromRotationMatrix(basis);
      const pulse = 1 + Math.sin(t * 4 + i) * 0.05;
      const sc = vis ? (ring.state === 'got' ? 1 + (1 - ring.fade) * 0.8 : pulse) * (ring.gold ? 1.08 : 1) * (ring.state === 'wait' ? 1 : ring.fade) : 0.0001;
      _s.setScalar(sc);
      _m.compose(_w, _q, _s);
      rings.setMatrixAt(i, _m);
      glows.setMatrixAt(i, _m);
    });
    rings.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true;
    // 閃粉尾巴：由龍尾去你前面 4 米
    const tailS = R.s + 46 - SEGMENTS * SEG_SPACING;
    for (let i = 0; i < TRAIL; i++) {
      const k = i / (TRAIL - 1);
      const s = tailS + (R.s + 4 - tailS) * k;
      const o = R.off(s);
      const j = Math.sin(i * 12.9898 + t * 3) * 0.35;
      world(s, o.x + j, o.y + Math.cos(i * 7.1 + t * 2.5) * 0.35, _w);
      trailPos.set([_w.x, _w.y, _w.z], i * 3);
      const gold = i % 3 === 0;
      trailCol.set(gold ? [1, 0.84, 0.25] : [1, 0.32, 0.3], i * 3);
      trailA[i] = (0.45 + 0.4 * Math.sin(t * 6 + i * 1.7)) * (0.35 + 0.65 * (1 - k));
    }
    tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = tg.attributes.alpha.needsUpdate = true;

    // 障礙物
    for (const o of R.obs) {
      const ahead = o.s - R.s;
      if (!o.built && ahead < 120) buildObstacle(o);
      if (!o.built) continue;
      animateObstacle(o, t, ahead, fxw);
      if (!o.done && prevS < o.s && R.s >= o.s) {
        o.done = true;
        const dx = R.lx - o.x;
        const dy = R.ly - o.y;
        const hit = o.kind === 'rock' ? Math.abs(dx) < o.r : Math.hypot(dx, dy) < o.r;
        if (hit && R.hitT <= 0) {
          R.hearts--;
          R.hits++;
          R.streak = 0;
          R.hitT = FLY_HIT_SAFE_SECONDS;
          R.shake = 1;
          R.vx = (dx >= 0 ? 1 : -1) * FLY_STEER_SPEED * 1.2; // 彈開
          onHit?.(o.kind, R.hearts);
        }
      }
      if (ahead < -20 && o.g) {
        disposeObj(o.g);
        o.g = null;
      }
    }
    updateHud(F, R);
    if (R.hearts <= 0) return 'fell';
    if (R.s >= PATH.L) return 'lap';
    return null;
  };

  // 公仔：飛行姿勢（超人款），喺 updatePlayer 之後叫
  F.pose = (P, t) => {
    const R = F.run;
    if (!R) return;
    const av = P.tp.avatar;
    av.g.rotation.x = -1.2 + R.vy * 0.02;
    av.g.rotation.z = -R.vx * 0.035;
    if (!P.holdModel) av.arms[1].rotation.set(3.0, 0, -0.15);
    av.arms[0].rotation.set(3.0, 0, 0.15);
    av.legs[0].rotation.x = 0.1 + Math.sin(t * 5) * 0.12;
    av.legs[1].rotation.x = 0.1 - Math.sin(t * 5) * 0.12;
    if (R.shake > 0) av.g.position.x += Math.sin(t * 40) * 0.12 * R.shake;
    P.flap = Math.max(P.flap || 0, 0.35 + 0.25 * Math.sin(t * 7));
  };

  function buildObstacle(o) {
    o.built = true;
    const g = new THREE.Group();
    o.g = g;
    if (o.kind === 'firework') {
      const circle = new THREE.Mesh(warnCircleGeo, warnMat());
      const disc = new THREE.Mesh(warnDiscGeo, warnMat());
      disc.material.opacity = 0.16;
      circle.scale.setScalar(o.r);
      disc.scale.setScalar(o.r);
      g.add(circle, disc);
      o.circle = circle;
      o.disc = disc;
      // 煙花炮仔（升緊）
      const rocket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0xffd740, emissive: 0xff6d00, emissiveIntensity: 1.2 }));
      g.add(rocket);
      o.rocket = rocket;
    } else if (o.kind === 'lantern') {
      o.model = lanternModel();
      g.add(o.model);
    } else {
      const beam = new THREE.Mesh(warnBeamGeo, warnMat());
      beam.material.opacity = 0.22;
      beam.scale.set(o.r * 2, FLY_LANE_H * 2 + 6, 1);
      g.add(beam);
      o.beam = beam;
      o.model = rockModel();
      g.add(o.model);
    }
    obsGroup.add(g);
  }
  function animateObstacle(o, t, ahead, fxw) {
    if (!o.g) return;
    frameAt(o.s, fr2);
    basis.makeBasis(fr2.r, fr2.u, fr2.t);
    o.g.quaternion.setFromRotationMatrix(basis);
    o.g.position.copy(fr2.p);
    if (o.kind === 'firework') {
      o.circle.position.set(o.x, o.y, 0);
      o.disc.position.set(o.x, o.y, 0);
      const k = 0.5 + 0.5 * Math.sin(t * 5); // 柔和呼吸（唔閃）
      o.circle.material.opacity = 0.45 + 0.3 * k;
      o.disc.material.opacity = 0.1 + 0.12 * k;
      if (o.rocket) o.rocket.position.set(o.x, o.y - 14 + Math.min(14, Math.max(0, (110 - ahead) / 110) * 14), 0);
      if (!o.burst && ahead < 16) {
        o.burst = true;
        if (o.rocket) o.rocket.visible = false;
        world(o.s, o.x, o.y, _w);
        fxw?.burst(_w, { r: o.r * 1.1, rise: false });
      }
    } else if (o.kind === 'lantern') {
      o.x += Math.sin(t * 0.8 + o.ph) * 0.004;
      o.model.position.set(o.x, o.y + Math.sin(t * 1.5 + o.ph) * 0.3, 0);
      o.model.rotation.z = Math.sin(t * 1.2 + o.ph) * 0.15;
      o.model.rotation.y = t * 0.6 + o.ph;
    } else {
      o.beam.position.set(o.x, 0, 0);
      o.beam.material.opacity = 0.16 + 0.12 * (0.5 + 0.5 * Math.sin(t * 4));
      // 石：你到嗰陣啱啱跌到條路中間
      const fallT = ahead / FLY_SPEED;
      o.model.position.set(o.x, fallT * 9, 0);
      o.model.rotation.set(t * 1.3, t * 0.7, 0);
    }
  }

  // 測試
  F.skip = (m) => F.run && (F.run.s += m);
  return F;
}

function streakMult(n) {
  let m = 1;
  for (const [need, x] of FLY_STREAK_MULTS) if (n >= need) m = x;
  return m;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const clampL = (x) => Math.max(-FLY_LANE_W, Math.min(FLY_LANE_W, x));
const clampH = (y) => Math.max(-FLY_LANE_H, Math.min(FLY_LANE_H, y));
function disposeObj(o) {
  o.removeFromParent();
  o.traverse((c) => {
    if (c.isMesh) {
      if (c.geometry && !c.geometry.userData?.shared) c.geometry.dispose();
      const ms = Array.isArray(c.material) ? c.material : [c.material];
      ms.forEach((m) => m?.dispose());
    }
  });
}
// 共用 geometry 唔好 dispose
for (const g of [ringGeo, glowGeo]) g.userData.shared = true;

// ---------------- HUD ----------------
function createHud(F) {
  const css = document.createElement('style');
  css.textContent = `
#fly-hud { position: fixed; top: 64px; left: 50%; transform: translateX(-50%); z-index: 30; min-width: 320px; padding: 8px 16px 10px; border-radius: 16px; text-align: center; pointer-events: none;
  background: linear-gradient(180deg, rgba(120, 10, 10, 0.82), rgba(60, 8, 20, 0.82)); border: 2px solid rgba(255, 213, 79, 0.75); color: #fff3c4; font-family: var(--font, Fredoka, sans-serif); box-shadow: 0 6px 24px rgba(0,0,0,0.35); }
#fly-hud .fh-title { font-weight: 800; font-size: 16px; letter-spacing: 0.5px; color: #ffd740; }
#fly-hud .fh-row { display: flex; gap: 14px; justify-content: center; align-items: center; font-size: 17px; font-weight: 700; margin-top: 3px; }
#fly-hud .fh-bar { height: 8px; border-radius: 6px; background: rgba(255,255,255,0.18); margin-top: 6px; overflow: hidden; }
#fly-hud .fh-bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #ffd740, #ff5252); border-radius: 6px; }
#fly-hud .fh-streak.hot { color: #ffea00; text-shadow: 0 0 10px rgba(255, 200, 0, 0.8); }
#fly-hint { position: fixed; bottom: 120px; left: 50%; transform: translateX(-50%); z-index: 30; padding: 8px 16px; border-radius: 14px; background: rgba(10, 20, 45, 0.78); color: #fff; font: 600 15px var(--font, Fredoka, sans-serif); pointer-events: none; text-align: center; border: 1px solid rgba(255,255,255,0.25); }
#fly-hit { position: fixed; inset: 0; z-index: 25; pointer-events: none; opacity: 0; background: radial-gradient(ellipse at center, transparent 45%, rgba(255, 60, 60, 0.55) 100%); transition: opacity 0.6s ease; }
#fly-hit.on { opacity: 1; transition: opacity 0.08s ease; }
.fly-pop { position: fixed; left: 50%; top: 42%; z-index: 31; pointer-events: none; font: 800 24px var(--font, Fredoka, sans-serif); color: #ffd740; text-shadow: 0 2px 0 rgba(0,0,0,0.45); animation: fly-pop 0.9s ease-out forwards; }
@keyframes fly-pop { from { transform: translate(-50%, 0) scale(0.7); opacity: 1; } to { transform: translate(-50%, -60px) scale(1.15); opacity: 0; } }
#fly-pill { cursor: pointer; pointer-events: auto; white-space: nowrap; font: inherit; color: inherit; }
#fly-pill.on { background: linear-gradient(90deg, rgba(198, 40, 40, 0.92), rgba(255, 143, 0, 0.92)); color: #fff; border-color: #ffd740; font-weight: 800; animation: fly-glow 2.4s ease-in-out infinite; }
@keyframes fly-glow { 50% { box-shadow: 0 0 18px rgba(255, 200, 60, 0.75); } }
#fly-result { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 60; min-width: 300px; max-width: 92vw; padding: 18px 24px; border-radius: 20px; text-align: center;
  background: linear-gradient(180deg, rgba(120, 10, 10, 0.95), rgba(50, 8, 30, 0.95)); border: 3px solid #ffd740; color: #fff3c4; font-family: var(--font, Fredoka, sans-serif); box-shadow: 0 10px 40px rgba(0,0,0,0.5); animation: ny-res 0.5s cubic-bezier(.2,1.5,.4,1) both; }
#fly-result h2 { margin: 0 0 8px; color: #ffd740; font-size: 26px; }
#fly-result div { font-size: 17px; margin: 4px 0; }
#fly-result button { margin-top: 10px; }
@keyframes ny-res { from { transform: translate(-50%, -50%) scale(0.5); opacity: 0; } to { transform: translate(-50%, -50%) scale(1); opacity: 1; } }
body.flying #prompt, body.flying #carry, body.flying #trainbar { display: none !important; }
`;
  document.head.appendChild(css);
  const root = document.createElement('div');
  root.id = 'fly-hud';
  root.hidden = true;
  root.innerHTML = `<div class="fh-title">🐉 DRAGON FLIGHT <span class="fh-mult"></span></div><div class="fh-row"><span class="fh-tok">🧧 0</span><span class="fh-streak">🔥 0</span><span class="fh-hearts">❤️❤️❤️</span></div><div class="fh-bar"><i></i></div>`;
  document.body.appendChild(root);
  const hint = document.createElement('div');
  hint.id = 'fly-hint';
  hint.hidden = true;
  hint.innerHTML = isTouch
    ? '🕹️ Stick = steer · ⬆ JUMP = fly up<br>Fly through the rings 🔴🟡 · dodge the red warnings!'
    : '<b>W</b>/<b>Space</b> up · <b>S</b>/<b>Shift</b> down · <b>A</b>/<b>D</b> left/right<br>Fly through the rings 🔴🟡 · dodge the red warnings!';
  document.body.appendChild(hint);
  const hit = document.createElement('div');
  hit.id = 'fly-hit';
  document.body.appendChild(hit);
  F.hud = { root, hint, hit, tok: root.querySelector('.fh-tok'), streak: root.querySelector('.fh-streak'), hearts: root.querySelector('.fh-hearts'), bar: root.querySelector('.fh-bar i'), mult: root.querySelector('.fh-mult') };
}
function updateHud(F, R) {
  const H = F.hud;
  const m = streakMult(R.streak);
  const t = `🧧 ${R.tokens}`;
  if (H.tok.textContent !== t) H.tok.textContent = t;
  const st = `🔥 ${R.streak}${m > 1 ? ` ×${m}` : ''}`;
  if (H.streak.textContent !== st) H.streak.textContent = st;
  H.streak.classList.toggle('hot', m > 1);
  const hh = '❤️'.repeat(Math.max(0, R.hearts)) + '🖤'.repeat(Math.max(0, FLY_HEARTS - R.hearts));
  if (H.hearts.textContent !== hh) H.hearts.textContent = hh;
  H.bar.style.width = `${Math.min(100, (R.s / PATH.L) * 100)}%`;
  const tm = R.mult * boostMult('tokens');
  const mt = tm > 1 ? `· 🧧 ×${tm}` : '';
  if (H.mult.textContent !== mt) H.mult.textContent = mt;
}
export function flyPop(text, color = '#ffd740') {
  const d = document.createElement('div');
  d.className = 'fly-pop';
  d.style.color = color;
  d.textContent = text;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 950);
}
export function flyHitFlash() {
  const h = document.getElementById('fly-hit');
  if (!h) return;
  h.classList.add('on');
  setTimeout(() => h.classList.remove('on'), 140);
}
// 飛完：結果卡（撳 OK 或者 7 秒自己收）
export function showFlyResult(out, onClose) {
  document.getElementById('fly-result')?.remove();
  const d = document.createElement('div');
  d.id = 'fly-result';
  const chest = out.chest
    ? out.chest.kind === 'tokens' ? `🎁 Dragon Chest: <b>+${out.chest.n} 🧧</b>`
      : out.chest.kind === 'egg' ? `🎁 Dragon Chest: <b style="color:${rarityOf(out.chest.egg.rarity).color}">🏮 ${out.chest.egg.rarity} festival egg</b> (in your 🎒 Bag)`
        : `🎁 Dragon Chest: <b>${MUTATIONS.find((m) => m.id === out.chest.mut)?.emoji} ${MUTATIONS.find((m) => m.id === out.chest.mut)?.name} Charm</b>`
    : '';
  d.innerHTML = `<h2>${out.why === 'lap' ? '🎉 Flight complete!' : '💫 You fell off the trail!'}</h2>
    <div>⭕ Rings: <b>${out.rings} / ${out.total}</b> · 🔥 best streak <b>${out.bestStreak}</b></div>
    <div>🧧 Tokens from rings: <b>+${out.tokens}</b></div>
    ${out.bonus ? `<div>🐉 Lap bonus: <b>+${out.bonus} 🧧</b></div>` : ''}
    ${out.perfect ? `<div>✨ Perfect (no hits): <b>+${out.perfect} 🧧</b></div>` : ''}
    ${chest ? `<div>${chest}</div>` : ''}
    <div style="opacity:.85;font-size:14px">You have 🧧 <b>${state.dragonTokens}</b> · spend them in the 🧧 Dragon Shop (K)</div>
    <button class="btn go">OK!</button>`;
  document.body.appendChild(d);
  const close = () => {
    if (!d.isConnected) return;
    d.remove();
    onClose?.();
  };
  d.querySelector('button').onclick = close;
  setTimeout(close, 9000);
}
export const FLY_PATH_LENGTH = PATH.L;
