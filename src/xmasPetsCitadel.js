// 🏰 Issue #41（聖誕更新第 2 部分）：Biome 14 Frostspire Citadel 嘅 6 隻寵物（寵物號碼 16）
// 🎨 Frostway v2（2026-12-20）小朋友：「all of the new pets ... is bad」「i dont want cute」→ 全部重做做「冰城堡皇族」：
//   切面水晶（發光內核 + 半透明冰殼）、冰甲、極光發光、窄長發光眼，簽名動作有 VFX
//   🦡 Frost Ferret（Common）：雪白長身鼬，冰藍面罩、背脊一排水晶刺、尾尖冰晶；簽名「Zigzag Dash」之字衝（冰屑殘影）→ 企起身
//   🦇 Crystal Bat（Rare）：深藍蝙蝠，冰晶膜翼（發光翼骨）、大尖耳水晶尖、尖牙；簽名「Ice Flip」半空翻筋斗 + 冰環
//   🌊 Frostbloom Seahorse（Epic）：水晶甲片海馬，頭頂冰花冠、透明背鰭、捲尾；簽名「Snowflake Swirl」打轉 + 雪花旋風
//   🦄 Glacial Unicorn（Legendary）：冰甲戰馬，水晶鬃、螺旋冰角、水晶蹄；簽名「Crystal Rear」企起 + 角射光柱
//   🐅 Aurora Sabertooth（Mythic）：深藍劍齒虎，身上極光間條（會流動）、冰晶劍齒、冰甲膊；簽名「Aurora Roar」大吼 + 極光衝擊波
//   🐉 Rimecrown Drake（Eternal）：皇家冰龍，冰柱皇冠 + 後掃大角、水晶翼、背脊水晶、心口冰核；簽名「Frost Breath」開翼噴冰
// 全部面向 -z、腳喺 y = 0；工具喺 fw2BeastKit.js（K.），收尾用 xmasPetsHamlet.js 嘅 finish()
import * as THREE from 'three';
import { sp, jumpK } from './petKit39.js';
import { finish, geo } from './xmasPetsHamlet.js';
import * as K from './fw2BeastKit.js';

const PI = Math.PI;
const ICE = 0x7fe3ff;
const AURORA = [0x3dffb0, 0x37d8ff, 0x9a6bff];
const done = (g, o) => {
  g.userData.animate?.(0, 0, null);
  K.prebake(g);
  return finish(g, o);
};
// 水晶（兩層：發光內核 + 冰殼）
function crystal(parent, r, h, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, { sides = 6, glowK = 1.6 } = {}) {
  const M = K.crystalMats(color, { glowK });
  const g = K.grp(parent, x, y, z, rx, ry, rz);
  K.add(g, K.crystalGeo(r * 0.55, h * 0.85, { sides }), M.core, 0, h * 0.04, 0);
  K.add(g, K.crystalGeo(r, h, { sides }), M.shell);
  return g;
}
// 一束水晶（實心冰 + 內核）
function cluster(parent, n, r, h, color, x, y, z, rx = 0, ry = 0, rz = 0, seed = 1) {
  const M = K.crystalMats(color);
  const g = K.grp(parent, x, y, z, rx, ry, rz);
  K.add(g, K.shardCluster(n, r, h, seed, 0.45), M.solid);
  K.add(g, K.shardCluster(n, r * 0.5, h * 0.8, seed, 0.45), M.core, 0, h * 0.05, 0);
  return g;
}
// 冰甲片（切面）：w 闊 h 高 d 厚，有鉸邊發光線
function icePlate(parent, pts, d, x, y, z, rx = 0, ry = 0, rz = 0, color = ICE) {
  const M = K.crystalMats(color);
  const g = K.grp(parent, x, y, z, rx, ry, rz);
  K.add(g, geo(`ip${JSON.stringify(pts)}|${d}`, () => K.plate(pts, d, { bevel: d * 0.6 })), M.solid);
  return g;
}

// ======================================================================
// 🦡 Frost Ferret（Common）
// ======================================================================
function frostFerret() {
  const col = K.furCol({ base: 0xf2f6fa, back: 0xc9dbe8, belly: 0xffffff, frost: 0x9fe6ff, frostK: 0.3, mottle: 0.1 });
  const p = K.quadBeast({
    H: 0.13, len: 0.56, by: 0.17, col, fur: 0.012, furFreq: 10,
    prof: [[0, 0.06, 0.065, 0], [0.2, 0.072, 0.075, 0.005], [0.55, 0.068, 0.07, 0.01], [0.85, 0.075, 0.075, 0.005], [1, 0.05, 0.05, 0]],
    legR: [0.028, 0.022, 0.02], legRB: [0.034, 0.024, 0.02], paw: [0.045, 0.025, 0.055],
    legCol: (q, c) => c.set(0xeef4f8).lerp(new THREE.Color(0x3f8fb8), K.clamp01((0.06 - q.y) * 20)), claws: true, clawMat: K.glow(ICE, 1.2),
    hipX: 0.045, hipXB: 0.05, frontZ: -0.19, backZ: 0.19,
    neck: { up: 0.07, fwd: 0.08, r0: 0.055, r1: 0.045, y: 0.2, back: 0.05 },
    skull: { w: 0.1, h: 0.085, d: 0.13, snout: 0.05, snoutW: 0.4, snoutH: 0.4, snoutY: -0.3, brow: 0.015, cheek: 0.2, flat: 0.3 },
    headCol: (p2, q, c) => {
      c.set(0xf4f8fb);
      // 冰藍面罩（眼位一條帶）
      if (p2.y > -0.25 && p2.y < 0.35 && p2.z < 0.2) c.set(0x2b6f99).lerp(new THREE.Color(0x5fc4ee), K.clamp01(-p2.z));
      return c.multiplyScalar(0.92 + 0.16 * K.noise3(q.x * 40, q.y * 40, q.z * 40));
    },
    walk: 12, stride: 0.6,
  });
  const { head, root, body, neck } = p;
  const ez = p.headZ(0.026, 0.008);
  p.eyes = K.fierceEyes(head, 0.027, 0.008, ez - 0.001, 0.016, 0.0065, 0x9ff4ff, { tilt: 0.4, yaw: 0.55, pupil: false });
  K.add(head, geo('ferNose', () => new THREE.SphereGeometry(0.009, 6, 4)), K.smoothMat(0x1a2a36, 0.2), 0, -0.014, p.headZ(0, -0.014) + 0.002);
  for (const s of [-1, 1]) {
    const e = K.grp(head, s * 0.04, 0.03, 0.03, 0, 0, -s * 0.5);
    K.add(e, geo('ferEar', () => new THREE.SphereGeometry(0.02, 8, 5, 0, PI * 2, 0, PI / 2).scale(1, 1, 0.4)), K.flatMat(0xdfeaf2, 0.9));
    crystal(e, 0.008, 0.03, ICE, 0, 0.015, 0);
  }
  // 冰冠（細）+ 背脊水晶刺
  crystal(head, 0.012, 0.05, ICE, 0, 0.04, 0.01, -0.4);
  for (let i = 0; i < 5; i++) cluster(body, 3, 0.012 - i * 0.001, 0.07 - i * 0.008, ICE, 0, 0.06, -0.14 + i * 0.07, 0.35, 0, 0, i + 3);
  // 長尾 + 冰晶尾尖
  p.tail = K.tailChain(root, 4, 0, p.by + 0.02, 0.27, (s, i) => {
    s.userData.rx = 0.15 - i * 0.06;
    K.add(s, K.sculpt(K.chainFn(K.ell(0.034 - i * 0.004, 0.034 - i * 0.004, 0.075, 0, 0, 0.045), K.furry(0.01, 9)), { seg: [10, 6], col: (q, qq, c) => c.set(0xeef5fa).lerp(new THREE.Color(0x4fb6e6), K.clamp01(i * 0.3 + q.z * 0.3)) }), p.furM);
    if (i === 3) crystal(s, 0.022, 0.09, ICE, 0, 0, 0.1, PI / 2, 0, 0);
    return [0, 0, 0.085];
  });
  const fx = K.piv(p.g);
  const trail = K.burst(root, 30, { color: 0xbff2ff, size: 0.05, reach: 0.6, dir: [0, 0.1, 1], spread: 0.35, rate: 2.5, y: 0.15, z: 0.2 });
  const ring = K.shock(fx, 0x8fe8ff, { r: 0.8 });
  const sparkle = K.orbit(fx, 14, { color: 0xbff2ff, size: 0.03, r: 0.25, h: 0.35, speed: 1, rise: 0.3 });
  p.anims.push((t) => {
    trail.update(t, 0);
    ring.set(0);
    sparkle.update(t, 0.6);
  });
  p.after = (t, moving, info) => {
    const pr = sp(info);
    if (pr < 0) return;
    const dash = K.rampK(pr, 0.03, 0.12) * (1 - K.rampK(pr, 0.68, 0.76));
    const stand = K.bumpK(pr, 0.72, 1);
    if (dash > 0) {
      // 之字：左右衝（身轉向衝嘅方向）
      const z = Math.sin(pr * PI * 7);
      root.position.x = z * 0.28 * dash;
      root.rotation.y = Math.cos(pr * PI * 7) * 0.7 * dash;
      root.rotation.z = -Math.cos(pr * PI * 7) * 0.25 * dash;
      K.walkLegs(p.legs, t * 1.8, dash, 14, 0.9);
      p.body.scale.z = 1 + dash * 0.12;
      trail.update(t, dash);
    } else p.body.scale.z = 1;
    if (stand > 0) {
      // 後腳企起、前爪縮埋、望四周
      K.pitchAbout(root, 0.19, 0, stand * 1.0);
      p.legs.forEach((l, i) => {
        if (i < 2) { l.hip.rotation.x += -stand * 0.6; l.knee.rotation.x += stand * 1.6; }
        else l.hip.rotation.x += -stand * 0.9;
      });
      neck.rotation.x += -stand * 0.8;
      head.rotation.y += Math.sin(t * 5) * 0.4 * stand;
      ring.set(K.clamp01((pr - 0.72) / 0.28), stand);
    }
  };
  return done(p.g, { move: 'walk', dur: 3.2 });
}

// ======================================================================
// 🦇 Crystal Bat（Rare）
// ======================================================================
// 膜翼：arm（手臂 + 內膜）+ wrist（指骨 + 外膜）；打橫喺 xz（x 向外、-z 向前）；set(spread, flap)
function crystalWing(parent, side, x, y, z, S, { mem, bone, key = 'cw', spikes = false, spikeColor = ICE } = {}) {
  const sh = K.piv(parent, x, y, z);
  const inner = K.grp(sh);
  inner.scale.x = side;
  const arm = K.piv(inner);
  const E = [0.32 * S, 0.02 * S, -0.06 * S], Wv = [0.62 * S, 0.04 * S, -0.1 * S];
  K.add(arm, K.tubeR([[0, 0, 0], E, Wv], (u) => (0.04 - u * 0.016) * S, { seg: 8, radial: 7 }), bone);
  // 內膜：身邊 → 手肘 → 手腕 → 最後一隻指尖
  const tipsW = [[0.55, 0.06], [0.48, 0.42], [0.28, 0.66], [0.02, 0.7]].map(([a, b]) => [a * S, b * S]); // 相對手腕（x, z）
  const W = [Wv[0], Wv[2]];
  const innerPts = [[0, -0.02 * S], [E[0], E[2]], W, [W[0] + tipsW[3][0], W[1] + tipsW[3][1]], [W[0] * 0.55, W[1] + 0.5 * S], [0.1 * S, 0.36 * S], [0, 0.3 * S]];
  const memGeo = (k, pts) => geo(k, () => {
    const s2 = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, -b)));
    const g2 = new THREE.ShapeGeometry(s2);
    g2.rotateX(-PI / 2);
    // 少少彎（膜向下兜）
    const ps = g2.attributes.position;
    for (let i = 0; i < ps.count; i++) ps.setY(i, ps.getY(i) - Math.sin(Math.min(1, Math.hypot(ps.getX(i), ps.getZ(i)) / (0.8 * S)) * PI) * 0.04 * S);
    g2.computeVertexNormals();
    return g2;
  });
  K.add(arm, memGeo(`${key}in${S}`, innerPts), mem);
  const wrist = K.piv(arm, Wv[0], Wv[1], Wv[2]);
  // 指骨 + 外膜（扇形，邊緣波浪）
  const outerPts = [[0, 0]];
  tipsW.forEach((tp, i) => {
    outerPts.push(tp);
    if (i < 3) {
      const nx = tipsW[i + 1];
      outerPts.push([(tp[0] + nx[0]) * 0.42, (tp[1] + nx[1]) * 0.42]);
    }
  });
  K.add(wrist, memGeo(`${key}out${S}`, outerPts), mem);
  tipsW.forEach((tp) => {
    K.add(wrist, K.tubeR([[0, 0, 0], [tp[0] * 0.5, 0.01 * S, tp[1] * 0.5], [tp[0], 0, tp[1]]], (u) => (0.022 - u * 0.016) * S, { seg: 5, radial: 5 }), bone);
    if (spikes) K.add(wrist, K.crystalGeo(0.02 * S, 0.12 * S, { sides: 5 }), K.crystalMats(spikeColor).core, tp[0], 0, tp[1], PI / 2, 0, -Math.atan2(tp[0], tp[1]));
  });
  K.add(wrist, K.crystalGeo(0.025 * S, 0.12 * S, { sides: 5 }), K.crystalMats(spikeColor).core, 0, 0.01 * S, 0, -PI / 2 - 0.3, 0, 0); // 手腕爪
  return {
    sh, arm, wrist,
    set(spread, flap = 0) {
      const f = 1 - spread;
      arm.rotation.set(0, -f * 1.2, flap + f * 0.35);
      wrist.rotation.set(0, f * 2.3, -flap * 0.5 - f * 0.2);
    },
  };
}
function crystalBat() {
  const g = new THREE.Group();
  const root = K.piv(g, 0, 0.12, 0);
  const furM = K.vmat(0.85);
  const body = K.piv(root);
  K.add(body, K.sculpt(K.chainFn(K.ell(0.075, 0.08, 0.1, 0, 0, 0.02, (p2, out) => { if (p2.y > 0.6) out.z += 0.02; }), K.furry(0.02, 10)),
    { col: K.furCol({ base: 0x2a2f5a, back: 0x1a1d3a, belly: 0x5a6fb0, frost: 0xbfe8ff, frostK: 0.35, mottle: 0.2 }) }), furM);
  // 頭：短吻、大尖耳（水晶尖）
  const head = K.piv(body, 0, 0.06, -0.07);
  const headGeo = K.sculpt(K.skullFn({ w: 0.11, h: 0.09, d: 0.1, snout: 0.035, snoutW: 0.4, snoutH: 0.35, snoutY: -0.3, brow: 0.02, cheek: 0.1, flat: 0.1 }),
    { col: K.furCol({ base: 0x262a52, belly: 0x3a4070, frost: 0xbfe8ff, frostK: 0.2 }) });
  K.add(head, headGeo, furM);
  const ez = K.surfaceZ(headGeo, 0.026, 0.008);
  const eyes = K.fierceEyes(head, 0.027, 0.008, ez - 0.001, 0.018, 0.007, 0xb0f6ff, { tilt: 0.45, yaw: 0.55, pupil: false });
  K.add(head, geo('batNose', () => K.plate([[-0.016, 0], [0.016, 0], [0.01, 0.02], [0, 0.012], [-0.01, 0.02]], 0.01, { bevel: 0.003 })), K.flatMat(0x141630, 0.6), 0, -0.012, K.surfaceZ(headGeo, 0, -0.01) + 0.002);
  for (const s of [-1, 1]) K.add(head, geo('batFang', () => K.crystalGeo(0.005, 0.03, { sides: 4 }).clone().rotateX(PI)), K.crystalMats(ICE).solid, s * 0.012, -0.03, K.surfaceZ(headGeo, 0.012, -0.03) + 0.005);
  const earMat = K.flatMat(0x1f2348, 0.8, { side: THREE.DoubleSide });
  const earIn = K.ownGlowB(0x4fc8ff, 0.5, { side: THREE.DoubleSide });
  const ears = [-1, 1].map((s) => {
    const e = K.piv(head, s * 0.035, 0.03, 0.01);
    e.rotation.set(-0.1, s * -0.3, -s * 0.35);
    K.add(e, geo('batEar', () => K.plate([[-0.035, 0], [0.035, 0], [0.012, 0.09], [0.004, 0.13], [-0.01, 0.08]], 0.008, { bevel: 0.003 })), earMat);
    K.add(e, geo('batEarIn', () => K.plate([[-0.022, 0.01], [0.022, 0.01], [0.004, 0.1], [-0.006, 0.07]], 0.004, { bevel: 0 })), earIn, 0, 0, -0.005);
    crystal(e, 0.008, 0.04, ICE, 0.004, 0.12, 0);
    return e;
  });
  crystal(head, 0.012, 0.05, ICE, 0, 0.045, 0.02, -0.3);
  // 冰晶翼
  const M = K.crystalMats(ICE, { op: 0.42 });
  const mem = new THREE.MeshStandardMaterial({ color: 0x8fd4ff, emissive: 0x2f9fff, emissiveIntensity: 0.7, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
  const bone = K.ownGlowB(0x4fb8ef, 0.7);
  const wings = [-1, 1].map((s) => crystalWing(body, s, s * 0.05, 0.03, -0.02, 0.4, { mem, bone, key: 'batW', spikes: true }));
  // 後腳（細爪）
  const legs = [-1, 1].map((s) => {
    const l = K.piv(body, s * 0.035, -0.06, 0.06);
    K.add(l, K.paint(K.tubeR([[0, 0, 0], [0, -0.05, 0.02]], 0.01, { seg: 3, radial: 5 }), K.solid(0x1a1d3a)), furM);
    for (const k of [-1, 0, 1]) K.add(l, geo('batClaw', () => new THREE.ConeGeometry(0.004, 0.02, 4).rotateX(PI * 0.8)), M.core, k * 0.006, -0.06, 0.02);
    return l;
  });
  const fx = K.piv(g);
  const ringV = K.shock(root, 0x9fefff, { r: 0.9, flat: false, y: 0 });
  const frost = K.burst(root, 30, { color: 0xcff6ff, size: 0.04, reach: 0.6, dir: [0, 0, 1], spread: 1.5, rate: 1.4 });
  const dust = K.orbit(fx, 10, { color: 0xbff2ff, size: 0.025, r: 0.3, h: 0.4, y0: 0, speed: 1.5, rise: 0.4 });
  const blinkOff = 1.3;
  g.userData.animate = (t, moving = 0, info) => {
    const jk = jumpK(info);
    const fl = Math.sin(t * (10 + moving * 4));
    root.position.set(0, 0.12 + fl * 0.015 + jk * 0.05, 0);
    root.rotation.set(moving * 0.2, 0, 0);
    wings.forEach((w) => w.set(0.9, fl * 0.7));
    head.rotation.set(Math.sin(t * 0.9) * 0.08, Math.sin(t * 0.6) * 0.3, 0);
    ears.forEach((e, i) => (e.rotation.x = -0.1 + Math.max(0, Math.sin(t * 1.4 + i * 2) - 0.85) * 3));
    legs.forEach((l, i) => l.rotation.set(0.5 + Math.sin(t * 3 + i) * 0.1, 0, 0));
    bone.emissiveIntensity = 0.7 + Math.sin(t * 2) * 0.2;
    earIn.emissiveIntensity = 0.5 + Math.sin(t * 2) * 0.2;
    ringV.set(0);
    frost.update(t, 0);
    dust.update(t, 0.7);
    const pr = sp(info);
    if (pr >= 0) {
      const k = K.bumpK(pr, 0.05, 0.95);
      const flip = K.rampK(pr, 0.15, 0.85);
      root.position.y += K.arcK(pr) * 0.35;
      root.rotation.x = -flip * PI * 2;
      wings.forEach((w) => w.set(1, -0.5 * k + Math.sin(t * 20) * 0.2 * k));
      bone.emissiveIntensity = 0.8 + k * 2;
      ringV.set(K.clamp01((pr - 0.2) / 0.7), k);
      frost.update(t, k);
    }
    K.blinkEyes(eyes, t, blinkOff);
  };
  return done(g, { move: 'fly', gait: 'fly', dur: 3.2 });
}

// ======================================================================
// 🌊 Frostbloom Seahorse（Epic）
// ======================================================================
function frostbloomSeahorse() {
  const g = new THREE.Group();
  const root = K.piv(g, 0, 0.25, 0);
  const M = K.crystalMats(0x7fd8ff, { op: 0.4 });
  const plateM = new THREE.MeshStandardMaterial({ color: 0xd8f2ff, emissive: 0x2f9fe0, emissiveIntensity: 0.3, roughness: 0.15, metalness: 0.3, flatShading: true, map: K.frostTex(0xd8f2ff) });
  const trimM = K.ownGlowB(0x9ff4ff, 1.6);
  const segM = geo('shSeg', () => {
    const pts = [[0.0001, -0.05], [0.07, -0.045], [0.085, -0.02], [0.088, 0.02], [0.07, 0.045], [0.0001, 0.05]].map(([a, b]) => new THREE.Vector2(a, b));
    return new THREE.LatheGeometry(pts, 7);
  });
  const ringGeo = geo('shRing', () => new THREE.TorusGeometry(0.083, 0.008, 4, 7));
  // 身：一節節水晶甲（S 形）+ 尾捲（每節一個轉軸）
  const torso = K.piv(root, 0, 0.45, 0);
  const spineCurve = [[0, 0.0, 0.03, 1.0], [0, -0.085, -0.02, 1.12], [0, -0.17, -0.05, 1.2], [0, -0.26, -0.05, 1.12], [0, -0.34, -0.02, 0.96], [0, -0.41, 0.02, 0.8]];
  spineCurve.forEach(([x, y, z, s], i) => {
    const sg = K.grp(torso, x, y, z, -0.45 + i * 0.22, 0, 0);
    sg.scale.set(s, s * 1.1, s * 0.9);
    K.add(sg, segM, plateM);
    K.add(sg, ringGeo, trimM, 0, 0.0, 0, PI / 2, 0, 0);
    // 肚前面甲片
    K.add(sg, geo('shBelly', () => K.plate([[-0.04, -0.03], [0.04, -0.03], [0.03, 0.04], [-0.03, 0.04]], 0.015, { bevel: 0.006 })), M.solid, 0, 0, -0.085, 0.1, 0, 0);
  });
  const tail = K.tailChain(torso, 7, 0, -0.47, -0.04, (s, i) => {
    const sc = 0.72 - i * 0.085;
    const sg = K.grp(s, 0, -0.03, 0);
    sg.scale.set(sc, sc * 0.9, sc);
    K.add(sg, segM, plateM);
    K.add(sg, ringGeo, trimM, 0, 0, 0, PI / 2, 0, 0);
    return [0, -0.065 * sc / 0.7, 0];
  });
  // 頭：長管吻 + 花冠
  const neck = K.piv(torso, 0, 0.04, 0.0);
  const head = K.piv(neck, 0, 0.09, -0.02);
  const headGeo = K.sculpt(K.ell(0.065, 0.075, 0.08, 0, 0, 0, (p2, out) => { if (p2.y > 0.3) out.z += p2.y * 0.02; }), { seg: [16, 10] });
  K.add(head, headGeo, plateM);
  K.add(head, K.tubeR([[0, -0.02, -0.04], [0, -0.04, -0.11], [0, -0.05, -0.17]], (u) => 0.026 - u * 0.008, { seg: 6, radial: 7 }), plateM);
  K.add(head, geo('shSnoutTip', () => new THREE.TorusGeometry(0.018, 0.005, 4, 8)), trimM, 0, -0.05, -0.17, 0.3, 0, 0);
  const eyes = K.fierceEyes(head, 0.05, 0.01, -0.035, 0.02, 0.008, 0xb0ffff, { tilt: 0.4, yaw: 1.1, pupil: false });
  // 冰花冠：一圈尖花瓣 + 中間大水晶
  const crown = K.piv(head, 0, 0.07, 0.02);
  const petalM = new THREE.MeshStandardMaterial({ color: 0xe0f6ff, emissive: 0x7fd8ff, emissiveIntensity: 0.6, roughness: 0.1, transparent: true, opacity: 0.75, side: THREE.DoubleSide, flatShading: true });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    K.add(crown, geo('shPetal', () => K.plate([[0, 0], [0.025, 0.05], [0, 0.13], [-0.025, 0.05]], 0.006, { bevel: 0.003 })), petalM, 0, 0, 0, Math.cos(a) * 0.5, 0, 0).rotation.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
  }
  crystal(crown, 0.02, 0.1, 0x9ff4ff, 0, 0, 0);
  // 背鰭（透明扇）+ 兩邊細鰭
  const finM = new THREE.MeshStandardMaterial({ color: 0xbfefff, emissive: 0x3fb8ff, emissiveIntensity: 0.5, roughness: 0.1, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  const fin = K.piv(torso, 0, -0.2, 0.08);
  const finG = geo('shFin', () => {
    const pts = [[0, 0.12]];
    for (let i = 0; i <= 8; i++) {
      const a = PI * 0.5 - (i / 8) * PI;
      pts.push([Math.cos(a) * (i % 2 ? 0.13 : 0.16), Math.sin(a) * 0.15 * (i % 2 ? 0.85 : 1)]);
    }
    pts.push([0, -0.12]);
    return K.plate(pts.map(([a, b]) => [Math.abs(a), b]), 0.004, { bevel: 0 });
  });
  K.add(fin, finG, finM, 0, 0, 0, 0, PI / 2, 0);
  for (let i = 0; i < 5; i++) K.add(fin, geo('shFinRay', () => new THREE.CylinderGeometry(0.003, 0.003, 0.15, 4)), trimM, 0, (i - 2) * 0.05, 0.07, PI / 2 - (i - 2) * 0.25, 0, 0);
  const sideFins = [-1, 1].map((s) => {
    const f = K.piv(head, s * 0.055, -0.03, 0.04);
    K.add(f, geo('shSideFin', () => K.plate([[0, 0], [0.06, 0.03], [0.07, -0.02], [0.02, -0.04]], 0.003, { bevel: 0 })), finM, 0, 0, 0, 0, s > 0 ? 0 : PI, 0);
    return f;
  });
  const fx = K.piv(g);
  const flakes = K.orbit(fx, 50, { color: 0xdff8ff, size: 0.06, r: 0.55, h: 0.9, y0: 0.15, speed: 4, rise: 0.25 });
  const ring = K.shock(fx, 0x9fefff, { r: 1.3, y: 0.05 });
  const ambient = K.orbit(fx, 14, { color: 0xbff2ff, size: 0.03, r: 0.3, h: 0.8, y0: 0.2, speed: 0.6, rise: 0.15 });
  const blinkOff = 0.7;
  g.userData.animate = (t, moving = 0, info) => {
    root.position.set(0, 0.25 + Math.sin(t * 1.6) * 0.03, 0);
    root.rotation.set(moving * 0.25, 0, Math.sin(t * 0.8) * 0.04);
    torso.rotation.set(Math.sin(t * 1.2) * 0.05, 0, 0);
    neck.rotation.set(Math.sin(t * 1.1) * 0.08, Math.sin(t * 0.5) * 0.25, 0);
    tail.forEach((s, i) => s.rotation.set(-0.42 - Math.sin(t * 1.4 - i * 0.5) * 0.08, 0, 0));
    fin.rotation.set(0, Math.sin(t * (moving ? 18 : 9)) * 0.35, 0);
    sideFins.forEach((f, i) => (f.rotation.y = Math.sin(t * 12 + i * PI) * 0.4));
    crown.rotation.y = t * 0.3;
    trimM.emissiveIntensity = 1.4 + Math.sin(t * 2) * 0.3;
    petalM.emissiveIntensity = 0.6;
    flakes.update(t, 0);
    ring.set(0);
    ambient.update(t, 0.7);
    const pr = sp(info);
    if (pr >= 0) {
      const k = K.bumpK(pr, 0.03, 0.97);
      root.rotation.y = K.rampK(pr, 0.05, 0.95) * PI * 4;
      root.position.y += k * 0.2;
      tail.forEach((s) => (s.rotation.x -= k * 0.15));
      crown.rotation.y = t * 0.3 + k * pr * 20;
      trimM.emissiveIntensity = 1.6 + k * 3;
      petalM.emissiveIntensity = 0.6 + k * 2;
      flakes.update(t, k, 0.6 + pr);
      ring.set((pr * 1.7) % 1, k);
    }
    K.blinkEyes(eyes, t, blinkOff);
  };
  return done(g, { move: 'fly', gait: 'float', fidgets: ['look'], dur: 3.2 });
}

// ======================================================================
// 🦄 Glacial Unicorn（Legendary）
// ======================================================================
function spiralHorn(parent, len, r, x, y, z, rx) {
  const g = K.grp(parent, x, y, z, rx, 0, 0);
  const M = K.crystalMats(0xaef6ff, { glowK: 2 });
  K.add(g, geo(`uhCore${len}`, () => new THREE.ConeGeometry(r, len, 8).translate(0, len / 2, 0)), M.solid);
  // 螺旋坑（一條繞住嘅幼管）
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40, a = u * PI * 2 * 4;
    const rr = r * (1 - u) * 1.02;
    pts.push([Math.cos(a) * rr, u * len, Math.sin(a) * rr]);
  }
  K.add(g, geo(`uhSpiral${len}`, () => K.tubeR(pts, (u) => r * 0.18 * (1 - u * 0.8), { seg: 80, radial: 5 })), M.core);
  return g;
}
function glacialUnicorn() {
  const col = K.furCol({ base: 0xd6e6f4, back: 0xa9c6e2, belly: 0xf4f9ff, frost: 0xffffff, frostK: 0.2, mottle: 0.1 });
  const p = K.quadBeast({
    H: 0.85, len: 1.1, col, fur: 0.008, furFreq: 6,
    prof: [[0, 0.19, 0.24, 0.02], [0.22, 0.22, 0.28, 0.05], [0.55, 0.19, 0.24, 0.02], [0.85, 0.21, 0.25, 0.03], [1, 0.15, 0.18, 0.03]],
    legR: [0.075, 0.05, 0.045], legRB: [0.1, 0.055, 0.045], paw: [0.11, 0.07, 0.11], hoof: true, pawMat: K.crystalMats(ICE, { glowK: 1.4 }).core,
    legCol: (q, c) => c.set(0xd6e6f4).lerp(new THREE.Color(0x4f7fb8), K.clamp01((0.35 - q.y) * 4)), thighBulk: true,
    hipX: 0.14, hipXB: 0.14,
    neck: { up: 0.42, fwd: 0.22, r0: 0.18, r1: 0.11, y: 0.3, back: 0.1, sx: 0.75 },
    skull: { w: 0.17, h: 0.2, d: 0.4, snout: 0.08, snoutW: 0.6, snoutH: 0.55, snoutY: -0.2, brow: 0.03, cheek: 0.05, flat: 0.1 },
    walk: 6, stride: 0.45,
  });
  const { head, neck, body, root } = p;
  head.rotation.order = 'YXZ';
  const ez = p.headZ(0.07, 0.04);
  p.eyes = K.fierceEyes(head, 0.07, 0.04, ez, 0.03, 0.011, 0x8ff6ff, { tilt: 0.35, yaw: 0.8, pupil: false });
  for (const s of [-1, 1]) K.add(head, geo('uniNostril', () => new THREE.SphereGeometry(0.014, 6, 4).scale(1, 1.4, 0.6)), K.flatMat(0x2a3848, 0.8), s * 0.035, -0.06, p.headZ(0.035, -0.06) + 0.004);
  for (const s of [-1, 1]) {
    const e = K.grp(head, s * 0.06, 0.09, 0.1, 0, 0, -s * 0.25);
    K.add(e, geo('uniEar', () => K.plate([[-0.025, 0], [0.025, 0], [0.004, 0.1]], 0.016, { bevel: 0.005 })), K.flatMat(0xdde9f2, 0.8));
  }
  // 冰甲：面甲（chanfron）+ 胸甲
  icePlate(head, [[-0.06, -0.12], [0.06, -0.12], [0.075, 0.06], [0, 0.11], [-0.075, 0.06]], 0.015, 0, 0.06, p.headZ(0, 0.06) + 0.005, -0.1);
  const horn = spiralHorn(head, 0.34, 0.03, 0, 0.11, p.headZ(0, 0.11) + 0.04, -0.45);
  const pey = K.grp(body, 0, 0.02, -0.12);
  K.add(pey, geo('uniPeytral', () => new THREE.SphereGeometry(1, 16, 8, PI * 0.15, PI * 0.7, PI * 0.25, PI * 0.5)), new THREE.MeshStandardMaterial({ map: K.frostTex(0xbfe4ff), color: 0xbfe4ff, emissive: 0x3f9fe0, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.4, flatShading: true, side: THREE.DoubleSide }), 0, 0, 0, 0, PI, 0).scale.set(0.25, 0.3, 0.46);
  for (let i = 0; i < 3; i++) crystal(pey, 0.02, 0.1, ICE, (i - 1) * 0.12, 0.12 - Math.abs(i - 1) * 0.04, -0.42, -1.2, 0, 0);
  // 水晶鬃（沿頸一排）+ 水晶尾（瀑布）
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    const y = 0.02 + u * 0.4, z = 0.06 - u * 0.22;
    cluster(neck, 4, 0.045 - u * 0.01, 0.28 - u * 0.08, 0x8fe8ff, 0, y + 0.06, z + 0.08, -1.0 + u * 0.3, 0, 0, i + 11);
  }
  cluster(head, 3, 0.02, 0.12, 0x8fe8ff, 0, 0.1, 0.17, -1.0, 0, 0, 31);
  p.tail = K.tailChain(root, 3, 0, p.by + 0.18, 0.52, (s, i) => {
    s.userData.rx = 0.7 + i * 0.25;
    cluster(s, 4, 0.035 - i * 0.006, 0.2 - i * 0.03, 0x8fe8ff, 0, 0, 0.02, PI / 2, 0, 0, i + 41);
    return [0, 0, 0.16];
  });
  const hornGlow = K.crystalMats(0xaef6ff, { glowK: 2 }).core;
  const fx = K.piv(p.g);
  const beamFx = K.beam(fx, 0xbff8ff, { r: 0.09, h: 1.6 });
  const ring = K.shock(fx, 0x9fefff, { r: 2.6 });
  const sparkle = K.orbit(fx, 40, { color: 0xdff8ff, size: 0.06, r: 1.0, h: 1.8, speed: 2, rise: 0.4 });
  const ambient = K.orbit(fx, 16, { color: 0xbff2ff, size: 0.035, r: 0.7, h: 1.4, speed: 0.5, rise: 0.12 });
  p.anims.push((t) => {
    beamFx.set(0);
    ring.set(0);
    sparkle.update(t, 0);
    ambient.update(t, 0.7);
    hornGlow.emissiveIntensity = 2 + Math.sin(t * 2) * 0.4;
  });
  p.after = (t, moving, info) => {
    const pr = sp(info);
    if (pr < 0) return;
    const rear = K.rampK(pr, 0.05, 0.3) * (1 - K.rampK(pr, 0.75, 0.95));
    K.pitchAbout(root, p.len * 0.32, 0, rear * 0.75);
    p.legs.forEach((l, i) => {
      if (i < 2) { l.hip.rotation.x += -rear * 0.9 + Math.sin(t * 9 + i * PI) * 0.5 * rear; l.knee.rotation.x += rear * 1.8; }
      else { l.hip.rotation.x += -rear * 0.75; l.knee.rotation.x += rear * 0.3; l.ankle.rotation.x += rear * 0.4; }
    });
    neck.rotation.x += -rear * 0.3;
    head.rotation.x += -rear * 0.4;
    // 光柱由角尖射上天
    horn.updateMatrixWorld(true);
    const tip = new THREE.Vector3(0, 0.34, 0);
    horn.localToWorld(tip);
    p.g.updateMatrixWorld(true);
    p.g.worldToLocal(tip);
    beamFx.o.position.copy(tip);
    const k = K.bumpK(pr, 0.25, 0.85);
    beamFx.set(k, t);
    ring.set(K.clamp01((pr - 0.6) / 0.38), K.bumpK(pr, 0.6, 1));
    sparkle.update(t, K.bumpK(pr, 0.1, 1));
    hornGlow.emissiveIntensity = 2 + k * 5;
  };
  return done(p.g, { move: 'walk', fidgets: ['look', 'sniff'], dur: 3.4 });
}

// ======================================================================
// 🐅 Aurora Sabertooth（Mythic）
// ======================================================================
function auroraSabertooth() {
  const col = K.furCol({ base: 0x283a5c, back: 0x16203a, belly: 0x8aa0c0, frost: 0xd0ecff, frostK: 0.2, mottle: 0.16 });
  const p = K.quadBeast({
    H: 0.6, len: 1.05, col, fur: 0.02, furFreq: 8,
    prof: [[0, 0.22, 0.26, 0.03], [0.22, 0.27, 0.31, 0.06], [0.58, 0.19, 0.22, 0], [0.86, 0.2, 0.22, -0.01], [1, 0.14, 0.15, -0.01]],
    legR: [0.09, 0.06, 0.05], legRB: [0.095, 0.055, 0.045], paw: [0.14, 0.06, 0.15], pawB: [0.12, 0.06, 0.14], claws: true, clawMat: K.crystalMats(ICE).solid,
    legCol: K.grad(0x1a2440, 0x2f4268, 0.05, 0.6), thighBulk: true,
    hipX: 0.15, hipXB: 0.13,
    neck: { up: 0.12, fwd: 0.2, r0: 0.2, r1: 0.16, y: 0.25, back: 0.14 },
    skull: { w: 0.32, h: 0.25, d: 0.3, snout: 0.07, snoutW: 0.5, snoutH: 0.32, snoutY: -0.35, brow: 0.05, cheek: 0.3, flat: 0.3 },
    walk: 6.5, stride: 0.45,
  });
  const { head, neck, body, root } = p;
  // 極光間條：身同頭各一層加色殼（vertex color 黑 = 透明、間條 = 發光）
  const auroraCol = (p2, q, c) => {
    const band = Math.sin(q.z * 26 + K.noise3(q.x * 4, q.y * 4, q.z * 4) * 4);
    const on = band > 0.55 && p2.y > -0.35 ? (band - 0.55) / 0.45 : 0;
    const hue = K.clamp01((q.z + 0.5) * 0.9);
    c.set(AURORA[0]).lerp(new THREE.Color(AURORA[1]), K.clamp01(hue * 2)).lerp(new THREE.Color(AURORA[2]), K.clamp01(hue * 2 - 1));
    return c.multiplyScalar(on);
  };
  const auroraM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const shellGeo = K.paint(p.bodyGeo.clone().scale(1.012, 1.012, 1.005), (q, c) => auroraCol(q.clone().normalize(), q, c));
  const shell = K.add(p.body, shellGeo, auroraM);
  shell.userData.keep = true;
  p.bodyMesh.add(shell);
  shell.position.set(0, 0, 0);
  const hshell = K.add(head, K.paint(p.headGeo.clone().scale(1.015, 1.015, 1.015), (q, c) => {
    const band = Math.sin(q.x * 60) * (q.y > 0 ? 1 : 0);
    return c.set(AURORA[1]).multiplyScalar(band > 0.7 && Math.abs(q.x) > 0.03 ? 1 : 0);
  }), auroraM);
  hshell.userData.keep = true;
  const ez = p.headZ(0.08, 0.025);
  p.eyes = K.fierceEyes(head, 0.08, 0.025, ez - 0.002, 0.045, 0.016, 0x6fffd0, { tilt: 0.38, yaw: 0.45 });
  K.add(head, geo('sabNose', () => K.plate([[-0.035, 0], [0.035, 0], [0, -0.03]], 0.025, { bevel: 0.008 })), K.flatMat(0x0e1222, 0.4), 0, -0.04, p.headZ(0, -0.04) + 0.008, -0.4, 0, 0);
  const jaw = K.piv(head, 0, -0.08, -0.05);
  K.add(jaw, K.sculpt(K.ell(0.08, 0.03, 0.1, 0, 0, -0.06), { seg: [14, 8], col: K.furCol({ base: 0x8aa0c0, mottle: 0.1 }) }), p.furM);
  K.add(jaw, geo('sabMouth', () => new THREE.BoxGeometry(0.11, 0.012, 0.14)), K.flatMat(0x3a0e1a, 0.7), 0, 0.022, -0.06);
  // 劍齒（冰晶，兩層）
  const sabM = K.crystalMats(0xbff4ff, { glowK: 1.2 });
  for (const s of [-1, 1]) {
    const pts = [[s * 0.04, -0.06, p.headZ(0.04, -0.06) + 0.03], [s * 0.042, -0.15, p.headZ(0.04, -0.06) + 0.02], [s * 0.036, -0.24, p.headZ(0.04, -0.06) + 0.04]];
    K.add(head, K.horn(pts, 0.022, { sx: 0.6 }), sabM.solid);
    K.add(head, K.horn(pts, 0.012, { sx: 0.6 }), sabM.core);
  }
  // 耳（細、圓尖）+ 腮毛
  for (const s of [-1, 1]) {
    const e = K.grp(head, s * 0.11, 0.09, 0.06, -0.2, 0, -s * 0.5);
    K.add(e, geo('sabEar', () => K.plate([[-0.04, 0], [0.04, 0], [0.01, 0.07], [-0.01, 0.07]], 0.02, { smooth: true, bevel: 0.006 })), K.flatMat(0x16203a, 0.9));
  }
  // 冰甲膊（切面冰板 + 水晶尖）
  for (const s of [-1, 1]) {
    icePlate(body, [[-0.12, -0.1], [0.12, -0.08], [0.14, 0.08], [0, 0.14], [-0.14, 0.06]], 0.03, s * 0.24, 0.12, -0.3, 0.2, s * 1.2, s * 0.4);
    cluster(body, 3, 0.03, 0.16, ICE, s * 0.2, 0.25, -0.32, -0.3, 0, s * 0.6, s + 7);
  }
  // 粗短尾
  p.tail = K.tailChain(root, 3, 0, p.by + 0.12, 0.5, (s, i) => {
    s.userData.rx = 0.8 - i * 0.2;
    K.add(s, K.paint(K.tubeR([[0, 0, 0], [0, 0, 0.13]], (u) => 0.05 - i * 0.01 - u * 0.008, { seg: 3, radial: 8 }), (q, c) => c.set(i === 2 ? 0x3dffb0 : 0x1a2440)), p.furM);
    return [0, 0, 0.13];
  });
  const fx = K.piv(p.g);
  const roarFx = K.piv(head, 0, -0.06, p.headZ(0, -0.06) - 0.05);
  const rings = [0, 1, 2].map((i) => K.shock(roarFx, AURORA[i], { r: 1.2, flat: false, y: 0 }));
  const stream = K.burst(roarFx, 50, { color: 0x7fffd8, size: 0.08, reach: 2.4, dir: [0, 0, -1], spread: 0.35, rate: 1.6 });
  const stream2 = K.burst(roarFx, 30, { color: 0xb08bff, size: 0.07, reach: 2.0, dir: [0, 0.1, -1], spread: 0.45, rate: 1.3, seed: 9 });
  const ground = K.shock(fx, 0x4fffc0, { r: 2.4 });
  const aura = K.orbit(fx, 24, { color: 0x6fffd0, size: 0.05, r: 0.9, h: 1.2, speed: 0.6, rise: 0.2 });
  p.anims.push((t) => {
    auroraM.opacity = 0.65 + Math.sin(t * 1.5) * 0.2;
    shell.rotation.set(0, 0, 0);
    jaw.rotation.x = 0;
    rings.forEach((r) => r.set(0));
    stream.update(t, 0);
    stream2.update(t, 0);
    ground.set(0);
    aura.update(t, 0.6);
  });
  p.after = (t, moving, info) => {
    const pr = sp(info);
    if (pr < 0) return;
    const wind = K.bumpK(pr, 0, 0.35);
    const roar = K.rampK(pr, 0.25, 0.38) * (1 - K.rampK(pr, 0.82, 0.97));
    root.position.y -= wind * 0.05;
    p.legs.forEach((l, i) => { if (i < 2) { l.hip.rotation.x += -roar * 0.3; l.knee.rotation.x += roar * 0.2; } });
    K.pitchAbout(root, p.len * 0.3, 0, roar * 0.18 - wind * 0.05);
    neck.rotation.x += wind * 0.4 - roar * 0.35;
    head.rotation.x += -roar * 0.2;
    head.rotation.z = Math.sin(t * 30) * 0.03 * roar;
    jaw.rotation.x = roar * 0.9;
    auroraM.opacity = 0.8 + roar * 0.2;
    rings.forEach((r, i) => {
      r.set(roar > 0 ? (pr * 2.5 + i / 3) % 1 : 0, roar);
      r.o.position.z = -((pr * 2.5 + i / 3) % 1) * 1.2;
    });
    stream.update(t, roar);
    stream2.update(t, roar);
    ground.set(K.clamp01((pr - 0.3) / 0.6), roar);
    aura.update(t, 0.6 + roar);
  };
  return done(p.g, { move: 'walk', dur: 3.2 });
}

// ======================================================================
// 🐉 Rimecrown Drake（Eternal）
// ======================================================================
function rimecrownDrake() {
  const SC = 0x6f9fd0, DARK = 0x223a63, BELLY = 0xcfe8ff;
  const scaleCol = (p2, q, c) => {
    c.set(SC).lerp(new THREE.Color(DARK), K.clamp01(p2.y * 1.6)).lerp(new THREE.Color(BELLY), K.clamp01(-p2.y * 2 - 0.3));
    // 鱗：細格雜訊
    const n = K.noise3(q.x * 40, q.y * 40, q.z * 40);
    return c.multiplyScalar(0.8 + 0.35 * n);
  };
  const p = K.quadBeast({
    H: 0.5, len: 1.15, col: scaleCol, fur: 0.012, furFreq: 30, flat: true,
    prof: [[0, 0.17, 0.2, 0.02], [0.25, 0.21, 0.24, 0.04], [0.6, 0.18, 0.2, 0.02], [0.85, 0.15, 0.16, 0], [1, 0.08, 0.09, 0]],
    legR: [0.07, 0.045, 0.04], legRB: [0.09, 0.05, 0.04], paw: [0.11, 0.05, 0.13], claws: true, clawMat: K.crystalMats(ICE).core,
    legCol: (q, c) => scaleCol(new THREE.Vector3(0, 0.3, 0), q, c), thighBulk: true,
    hipX: 0.13, hipXB: 0.12,
    neck: { pts: [[0, -0.02, 0.06], [0, 0.18, -0.08], [0, 0.42, -0.12], [0, 0.56, -0.24]], up: 0.56, fwd: 0.24, r0: 0.13, r1: 0.075, y: 0.25, back: 0.1 },
    skull: { w: 0.17, h: 0.15, d: 0.34, snout: 0.12, snoutW: 0.55, snoutH: 0.45, snoutY: -0.15, brow: 0.05, cheek: 0.05, flat: 0.35 },
    headCol: (p2, q, c) => scaleCol(p2, q, c),
    walk: 5.5, stride: 0.4,
  });
  const { head, neck, body, root } = p;
  const M = K.crystalMats(ICE, { glowK: 1.8, op: 0.45 });
  // 下巴（張口噴冰）+ 冰牙
  const jaw = K.piv(head, 0, -0.05, 0.02);
  K.add(jaw, K.sculpt(K.ell(0.065, 0.025, 0.15, 0, 0, -0.12), { seg: [14, 8], col: (p2, q, c) => c.set(BELLY).multiplyScalar(0.85 + 0.2 * K.noise3(q.x * 40, q.y * 40, q.z * 40)) }), p.furM);
  K.add(jaw, geo('drMouth', () => new THREE.BoxGeometry(0.09, 0.01, 0.2)), K.glow(0x7fe8ff, 1.5), 0, 0.02, -0.11);
  const fz = p.headZ(0, -0.04);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) K.add(head, geo('drTooth', () => K.crystalGeo(0.006, 0.03, { sides: 4 }).clone().rotateX(PI)), M.solid, s * 0.045, -0.055, fz + 0.03 + i * 0.04);
  const ez = p.headZ(0.06, 0.03);
  p.eyes = K.fierceEyes(head, 0.062, 0.03, ez, 0.04, 0.012, 0x9ff8ff, { tilt: 0.45, yaw: 0.75, pupil: true });
  // 冰柱皇冠（一圈尖冰柱）+ 兩支後掃大角
  const crown = K.grp(head, 0, 0.07, 0.07, -0.25, 0, 0);
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 1.1;
    crystal(crown, 0.018, 0.1 + (3 - Math.abs(i - 3)) * 0.035, ICE, Math.sin(a) * 0.07, 0, -Math.cos(a) * 0.04 + 0.02, -0.15, 0, -a * 0.35, { sides: 5, glowK: 2.2 });
  }
  K.add(crown, geo('drCrownBand', () => new THREE.TorusGeometry(0.08, 0.01, 5, 18, PI * 1.1).rotateZ(-PI * 0.05)), K.metalMat(0xd8e8ff, 0.2, 0.9), 0, -0.005, 0.01, PI / 2, 0, PI);
  for (const s of [-1, 1]) {
    const pts = [[s * 0.06, 0.06, 0.12], [s * 0.12, 0.12, 0.3], [s * 0.15, 0.2, 0.46], [s * 0.13, 0.3, 0.56]];
    K.add(head, K.horn(pts, 0.04, { seg: 14 }), M.solid);
    K.add(head, K.horn(pts, 0.022, { seg: 14 }), M.core);
    // 腮邊冰刺
    crystal(head, 0.015, 0.1, ICE, s * 0.08, -0.03, 0.1, 0.4, 0, s * 1.4);
  }
  // 頸背 + 背脊 + 尾 水晶刺
  for (let i = 0; i < 5; i++) {
    const u = i / 4;
    crystal(neck, 0.022 - u * 0.006, 0.12 - u * 0.03, ICE, 0, 0.02 + u * 0.48 + 0.08, 0.06 - u * 0.28 + 0.03, -0.6 + u * 0.2);
  }
  for (let i = 0; i < 6; i++) cluster(body, 3, 0.03, 0.2 - Math.abs(i - 2) * 0.025, ICE, 0, 0.2 - Math.abs(i - 2.5) * 0.01, -0.35 + i * 0.13, 0.3, 0, 0, i + 51);
  // 心口冰核（發光）+ 肚甲（淺色片）
  const coreM = K.ownGlowB(0x9ff4ff, 2.5, { flatShading: true });
  const core = K.piv(body, 0, -0.06, -0.5);
  K.add(core, K.crystalGeo(0.05, 0.14, { sides: 6 }), coreM, 0, -0.07, 0);
  K.add(core, geo('drCoreRing', () => new THREE.TorusGeometry(0.07, 0.012, 5, 6)), K.metalMat(0xd8e8ff, 0.2, 0.9), 0, 0, 0, PI / 2, 0, 0);
  // 長尾（6 節）+ 冰刃尾尖
  p.tail = K.tailChain(root, 6, 0, p.by + 0.02, 0.55, (s, i) => {
    s.userData.rx = 0.12 + (i > 2 ? -0.05 : 0.05);
    const r0 = 0.075 - i * 0.011;
    K.add(s, K.paint(K.tubeR([[0, 0, 0], [0, 0, 0.17]], (u) => r0 - u * 0.01, { seg: 3, radial: 8 }), (q, c) => scaleCol(new THREE.Vector3(0, q.y / r0, 0), q, c)), p.furM);
    crystal(s, 0.018 - i * 0.002, 0.1 - i * 0.01, ICE, 0, r0 * 0.8, 0.08, -0.5);
    if (i === 5) {
      crystal(s, 0.04, 0.24, ICE, 0, 0, 0.16, PI / 2, 0, 0, { glowK: 2.2 });
      crystal(s, 0.025, 0.14, ICE, 0.05, 0, 0.14, PI / 2, 0, -0.6);
      crystal(s, 0.025, 0.14, ICE, -0.05, 0, 0.14, PI / 2, 0, 0.6);
    }
    return [0, 0, 0.17];
  });
  // 水晶膜翼（大）
  const mem = new THREE.MeshStandardMaterial({ color: 0x7fc4ff, emissive: 0x2f8fff, emissiveIntensity: 0.75, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, map: K.frostTex(0xcfeaff) });
  const bone = K.ownGlowB(0x4fb0e8, 0.7);
  const wings = [-1, 1].map((s) => crystalWing(body, s, s * 0.14, 0.2, -0.28, 1.12, { mem, bone, key: 'drW', spikes: true }));
  // VFX：冰霧光環、噴冰
  const fx = K.piv(p.g);
  const aura = K.orbit(fx, 30, { color: 0xbff2ff, size: 0.06, r: 1.0, h: 1.6, speed: 0.5, rise: 0.15 });
  const breathP = K.piv(jaw, 0, 0.02, -0.24);
  const breath = K.burst(breathP, 70, { color: 0xcff8ff, size: 0.12, reach: 2.8, dir: [0, -0.15, -1], spread: 0.3, rate: 1.8 });
  const breath2 = K.burst(breathP, 40, { color: 0x6fd8ff, size: 0.09, reach: 2.4, dir: [0, -0.1, -1], spread: 0.22, rate: 2.2, seed: 7 });
  const coneM = K.addMat(0x9fefff, 0);
  const coneMesh = K.add(breathP, geo('drBreathCone', () => new THREE.ConeGeometry(0.4, 2.2, 16, 1, true).translate(0, -1.1, 0).rotateX(-PI / 2)), coneM);
  coneMesh.userData.keep = true;
  coneMesh.castShadow = false;
  const ring = K.shock(fx, 0x9fefff, { r: 3.2 });
  const halo = K.haloDisc(fx, 1.3, 0x5fc8ff, 0.3);
  p.anims.push((t, moving) => {
    const fl = Math.sin(t * 1.2) * 0.06;
    wings.forEach((w) => w.set(0.12 + Math.max(0, Math.sin(t * 0.4) - 0.85) * 1.5, fl + 0.1));
    coreM.emissiveIntensity = 2.2 + Math.sin(t * 2.4) * 0.6;
    bone.emissiveIntensity = 0.7 + Math.sin(t * 2.4) * 0.2;
    jaw.rotation.x = 0;
    aura.update(t, 0.8);
    breath.update(t, 0);
    breath2.update(t, 0);
    coneMesh.visible = false;
    ring.set(0);
    halo.material.opacity = 0.25 + Math.sin(t * 2.4) * 0.06;
  });
  p.after = (t, moving, info) => {
    const pr = sp(info);
    if (pr < 0) return;
    const k = K.bumpK(pr, 0.03, 0.97);
    const inhale = K.bumpK(pr, 0.05, 0.35);
    const blow = K.rampK(pr, 0.28, 0.38) * (1 - K.rampK(pr, 0.85, 0.97));
    K.pitchAbout(root, p.len * 0.3, 0, k * 0.22);
    p.legs.forEach((l, i) => { if (i < 2) { l.hip.rotation.x += -k * 0.4; l.knee.rotation.x += k * 0.6; } });
    neck.rotation.x += inhale * 0.35 - blow * 0.3;
    head.rotation.x += inhale * 0.3 - blow * 0.15;
    jaw.rotation.x = blow * 0.65 + inhale * 0.1;
    wings.forEach((w) => w.set(Math.min(1, k * 1.5), 0.45 * k + Math.sin(t * 6) * 0.15 * k));
    coreM.emissiveIntensity = 2.5 + inhale * 4 + blow * 6;
    bone.emissiveIntensity = 0.8 + k * 2;
    breath.update(t, blow);
    breath2.update(t, blow);
    coneMesh.visible = blow > 0.05;
    coneM.opacity = blow * (0.18 + Math.sin(t * 40) * 0.04);
    coneMesh.scale.set(0.6 + blow * 0.4, 0.6 + blow * 0.4, 0.3 + blow * 0.7);
    ring.set(K.clamp01((pr - 0.3) / 0.6), blow);
    aura.update(t, 0.8 + k, 1 + k * 0.4);
    halo.material.opacity = 0.3 + k * 0.4;
  };
  return done(p.g, { move: 'fly', dur: 3.8 });
}

export const CITADEL_MODELS = {
  'Frost Ferret': frostFerret,
  'Crystal Bat': crystalBat,
  'Frostbloom Seahorse': frostbloomSeahorse,
  'Glacial Unicorn': glacialUnicorn,
  'Aurora Sabertooth': auroraSabertooth,
  'Rimecrown Drake': rimecrownDrake,
};
