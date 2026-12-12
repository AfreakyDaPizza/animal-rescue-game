// 👑 The Wilderness 5 隻召喚 Boss（v2，2026-12-10 Issue #38 小朋友：「the boss a looks ugly make them moving animation and stuff」）
//   方塊（Roblox）風格，但多咗細節：裝甲片、發光裂紋、層層毛／冰、有表情嘅面（眉、口會郁）、配件
//   動畫用關節（pivot）：呼吸／飄、行路有重量（身體一上一落、手擺）、出招三拍（預備 → 快速出手 → 收招）、
//   吼（仰頭 + 開口）、打中縮一縮、企唔穩（stagger）、😡 變身（縮埋 → 爆發 → 發光轉色）、輸咗（跪低 / 跌落地、震、碎開）
//
// const b = BOSS_BUILDERS[kind]() → { g（腳 y = 0，面向 +z）, height, rig, name, muzzle（掟嘢嘅位）, animate(t, dt, A) }
//   A = { move 0..1, atk: 'swipe'|'slam'|'charge'|'volley'|'rain'|'beam'|'rings'|'summon'|'blink'|'roar'|'rage'|'rise'|'stagger'|'die'|null,
//         k 0..1（招式進度：0–0.55 預備、0.55–0.65 出手、之後收招）, rage 0..1（第 2 階段，慢慢變）, hurt 0..1（啱啱被打）,
//         run 0|1（衝緊）, beam 0|1（射緊光）, air 0|1（跳緊）, warn 0..1（預警）, shot（第幾下）}
// 效能：每個關節入面同物料嘅細件 merge（mergeStatic）；要變色嘅發光物料每隻自己一份（ownGlow）；冇燈、冇影

import * as THREE from 'three';
import { buildKrampusRig, krampusFx } from '../../krampusModel.js';
import {
  PI, BOX, CONE4, OCTA, ICO, ICO0, CYL, CYL6, DODE, sm, gm, ownGlow, setGlow, ICEM,
  P, bx, pv, rod, crack, keep, mergeStatic, beats, roarCurve, clamp01, ease,
} from './wildKit.js';
// 🧱 v3（2026-12-12）：方塊 + 像素紋理 + 多啲細節（似 Mega Digger）
import {
  blockify, skin, vox, voxZ, voxCrack, tmat, withExtra, addSmoke, rivetRow, plateMat, metalTex, grainTex, snowTex, iceTex, stoneTex, knitTex, robeTex, furEdgeTex, hazardTex2,
} from './wildBlocky.js';

const STRIKES = new Set(['swipe', 'slam', 'charge', 'volley', 'rain', 'beam', 'rings', 'summon']);
// 每格計一次：預備 w、出手 s、吼 roar、企唔穩 / 輸咗
function poseOf(A) {
  const atk = A.atk || null;
  const k = A.k || 0;
  let w = 0, s = 0, inh = 0, out = 0;
  if (STRIKES.has(atk)) {
    const b = beats(k);
    w = b.w;
    s = b.s;
  } else if (atk === 'roar' || atk === 'rage' || atk === 'rise') {
    const r = roarCurve(k);
    inh = r.inhale;
    out = r.out;
  }
  const st = atk === 'stagger' ? Math.sin(clamp01(k) * PI) : 0;
  const die = atk === 'die' ? clamp01(k) : -1;
  return { atk, k, w, s, inh, out, st, die, mv: A.move || 0, rage: A.rage || 0, hurt: A.hurt || 0, run: A.run || 0, warn: A.warn || 0 };
}
// 輸咗嘅三段：0–0.15 向後彈、0.15–0.6 跪低 / 垂低、0.6–1 震住撐開（就爆）
function dieCurve(d) {
  const recoil = d < 0 ? 0 : d < 0.15 ? Math.sin((d / 0.15) * PI * 0.5) : d < 0.3 ? 1 - (d - 0.15) / 0.15 : 0;
  const slump = d < 0.15 ? 0 : d < 0.4 ? ease((d - 0.15) / 0.25) : d < 0.65 ? 1 : 1 - ease((d - 0.65) / 0.2) * 0.6;
  const burst = d < 0.62 ? 0 : ease(clamp01((d - 0.62) / 0.3));
  const shake = d < 0 ? 0 : 0.2 + d * d * 1.2;
  return { recoil, slump, burst, shake };
}
// a + 預備 + 出手
const J = (p, idle, wind, strike) => idle + (wind - idle) * p.w + (strike - idle) * p.s;

// =====================================================================================
// 😈 KRAMPUS（借 src/krampusModel.js 個 rig，Wilderness 自己加：鐵手甲 + 尖刺、背後火光符文光環、會開嘅下巴、
//    心口鐵鏈 + 發光鎖、地下符文圈）招式：樺樹枝抽、衝、轉流星錘擲詛咒波、叫雪人、落煤炭雨
// =====================================================================================
function buildKrampusBoss() {
  const g = new THREE.Group();
  const { g: inner, r } = buildKrampusRig();
  g.add(inner);
  const haloM = ownGlow(0xff6d00, 2.4);
  const hotM = ownGlow(0xffc400, 2.8);
  const iron = sm(0x2b2b30, { metalness: 0.7, roughness: 0.35 });
  const ironD = sm(0x18181c, { metalness: 0.6, roughness: 0.45 });
  const black = sm(0x141414, { roughness: 0.4 });
  // 🧤 鐵手甲 + 尖刺 + 發光箍
  for (const [a, s] of [[r.armL, -1], [r.armR, 1]]) {
    bx(a, 0.5, 0.44, 0.52, iron, 0, -0.66, 0);
    bx(a, 0.53, 0.07, 0.55, hotM, 0, -0.5, 0);
    bx(a, 0.3, 0.3, 0.08, ironD, 0, -0.66, 0.27);
    for (let k = 0; k < 3; k++) P(a, CONE4, iron, s * 0.3, -0.52 - k * 0.15, -0.04, 0.07, 0.3, 0.07, 0, 0, -s * PI / 2);
    // 膊頭加一層鐵尖甲
    bx(a, 0.58, 0.2, 0.6, ironD, s * 0.05, 0.12, 0);
    for (const z of [-0.18, 0.18]) P(a, CONE4, iron, s * 0.2, 0.36, z, 0.08, 0.38, 0.08, 0, 0, -s * 0.35);
  }
  // ⛓️ 心口斜孭鐵鏈 + 發光鎖頭
  const body = r.body;
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    bx(body, i % 2 ? 0.1 : 0.16, 0.18, i % 2 ? 0.08 : 0.05, iron, -0.62 + k * 1.2, 1.78 - k * 1.45, 0.47, 0, 0, -0.9 + (i % 2) * 0.5);
  }
  bx(body, 0.22, 0.24, 0.1, iron, -0.02, 1.05, 0.5);
  P(body, new THREE.TorusGeometry(0.08, 0.025, 4, 8, PI), iron, -0.02, 1.18, 0.5, 1);
  bx(body, 0.06, 0.09, 0.04, hotM, -0.02, 1.03, 0.56);
  // 😮 下巴（吼嗰陣開，入面發火光）
  const jaw = pv(r.head, 0, -0.22, 0.47);
  bx(jaw, 0.56, 0.13, 0.12, black, 0, -0.07, 0.02);
  for (let i = 0; i < 4; i++) P(jaw, CONE4, hotM, -0.18 + i * 0.12, 0.02, 0.06, 0.035, 0.1, 0.035);
  bx(r.head, 0.46, 0.14, 0.04, hotM, 0, -0.27, 0.46); // 口入面
  // 🔥 背後符文光環（圓圈 + 向外尖刺）
  const halo = pv(body, 0, 2.55, -0.75); // 喺個頭後面（好似邪惡光環）
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * PI * 2;
    bx(halo, 0.36, 0.07, 0.05, haloM, Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0, 0, 0, a + PI / 2);
    if (k % 2 === 0) P(halo, CONE4, k % 4 ? haloM : hotM, Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0, 0.08, 0.5, 0.05, 0, 0, a - PI / 2);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2;
    bx(halo, 0.05, 0.85, 0.04, haloM, Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0, 0, 0, a);
  }
  P(halo, OCTA, hotM, 0, 0, 0, 0.22, 0.3, 0.06);
  // 地下符文圈（飄喺上面，見到佢喺邊）
  const rune = pv(g, 0, 0.06, 0);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * PI * 2;
    bx(rune, 0.6, 0.04, 0.09, haloM, Math.cos(a) * 2.0, 0, Math.sin(a) * 2.0, 0, -a + PI / 2, 0);
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * PI * 2;
    bx(rune, 0.08, 0.04, 1.4, haloM, Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25, 0, -a, 0);
  }
  // 🧱 v3：Krampus 個樣（小朋友設計）唔變，淨係加像素紋理（布、毛邊、刮花鐵／金）+ 加裝變方塊
  const RED_SET = new Set([0xc62828, 0x8e1616, 0x3a0808, 0x2e9e3e]);
  const FLUFF = new Set([0xf5f5f5, 0x6d4c2f, 0xe8e0d0, 0x3e2f25, 0x8d6e4a]);
  skin(g, (m) => {
    const c = m.color.getHex();
    if (RED_SET.has(c)) return robeTex();
    if (FLUFF.has(c)) return furEdgeTex();
    if (m.metalness >= 0.5) return metalTex();
    return grainTex();
  });
  blockify(g);
  mergeStatic(inner);
  mergeStatic(rune);
  r.flail.rotation.order = 'YXZ';
  const muzzle = pv(r.armR, 0, -1.5, 0.2);
  const body0 = body.position.y;
  let spin = 0;
  return {
    g, height: 5.2, rig: r, name: 'krampus', muzzle,
    animate(t, dt, A) {
      const p = poseOf(A);
      const D = dieCurve(p.die);
      const angry = p.rage > 0.5 || p.atk === 'roar' || p.atk === 'rage' || p.die >= 0 ? 1 : 0;
      krampusFx(r, t, p.mv + p.run, angry);
      const tw = Math.sin(t * 38);
      // 平時：飄、呼吸、慢慢望
      let by = body0 + Math.sin(t * 1.3) * 0.14, lean = p.mv * 0.22, yaw = 0, roll = Math.sin(t * 0.9) * 0.04;
      let hx = 0.1 + Math.sin(t * 0.7) * 0.05, hy = Math.sin(t * 0.45) * 0.25, hz = 0;
      let ax = -0.45 + Math.sin(t * 1.2) * 0.1 + Math.sin(t * 5) * 0.3 * p.mv, az = 0.15;
      let lx = -0.25 - Math.sin(t * 5) * 0.3 * p.mv + Math.sin(t * 1.6 + 1) * 0.06, lz = -0.12;
      let jawO = 0.05 + Math.max(0, Math.sin(t * 0.8)) * 0.06;
      let swx = 0.9, haloK = 1, capeX = 0;
      let flailWhirl = 0;
      const a = p.atk;
      if (a === 'swipe' || a === 'slam') {
        // 🌿 樺樹枝抽：扭腰拉後 → 大力斜劈落嚟
        yaw = J(p, 0, -0.65, 0.75);
        lean = J(p, lean, -0.25, 0.4);
        by += J(p, 0, 0.35, -0.3);
        ax = J(p, ax, -3.1, -0.5);
        az = J(p, az, 0.95, -0.75);
        lx = J(p, lx, -1.0, 0.35);
        lz = J(p, lz, -0.7, -0.2);
        hx = J(p, hx, -0.1, 0.25);
        hy = J(p, hy, 0.45, -0.35);
        swx = J(p, 0.9, 1.7, 0.1);
        jawO = J(p, jawO, 0.15, 0.55);
      } else if (a === 'charge') {
        if (p.run) {
          lean = 0.8; by -= 0.2;
          ax = lx = 1.15; az = 0.4; lz = -0.4;
          hx = -0.45; jawO = 0.45; capeX = 0.7;
        } else {
          lean = J(p, lean, -0.4, -0.4); by += -0.35 * p.w;
          ax = J(p, ax, 0.85, 0.85); lx = J(p, lx, 0.85, 0.85);
          az = J(p, az, 0.95, 0.95); lz = J(p, lz, -0.95, -0.95);
          hx = J(p, hx, 0.45, 0.45); jawO = J(p, jawO, 0.35, 0.35);
          by += Math.sin(t * 30) * 0.03 * p.w;
        }
      } else if (a === 'volley' || a === 'beam') {
        // ⛓️ 左手舉高轉流星錘；右手一下下擲
        lx = -2.9; lz = -0.25; flailWhirl = 1;
        ax = J(p, ax, -2.7, -1.15);
        az = J(p, az, 0.55, -0.15);
        yaw = J(p, 0, -0.3, 0.35);
        lean = J(p, lean, -0.15, 0.25);
        hx = J(p, hx, -0.1, 0.15);
      } else if (a === 'rain' || a === 'summon') {
        // 🙌 雙手舉天 → 拍落
        ax = lx = J(p, -0.4, -2.95, -0.9);
        az = J(p, az, 0.65, 0.25);
        lz = J(p, lz, -0.65, -0.25);
        hx = J(p, hx, -0.5, 0.3);
        by += J(p, 0, 0.6, -0.25);
        lean = J(p, lean, -0.2, 0.35);
        jawO = J(p, jawO, 0.6, 0.3);
        haloK = 1 + p.w * 0.35;
        if (p.w > 0.9) { ax += tw * 0.05; lx -= tw * 0.05; }
      } else if (a === 'rings') {
        ax = lx = J(p, -0.4, -2.6, -0.3);
        az = J(p, az, 1.1, 1.3); lz = J(p, lz, -1.1, -1.3);
        by += J(p, 0, 0.5, -0.4);
      } else if (a === 'roar' || a === 'rage' || a === 'rise') {
        const big = a === 'rage' ? 1.25 : 1;
        lean = 0.45 * p.inh - 0.22 * p.out * big;
        by += -0.4 * p.inh + 0.45 * p.out;
        ax = lx = -0.6 * p.inh - 1.2 * p.out;
        az = 0.15 - 0.4 * p.inh + 1.2 * p.out * big;
        lz = -0.12 + 0.4 * p.inh - 1.2 * p.out * big;
        hx = 0.1 + 0.45 * p.inh - 0.12 * p.out;
        jawO = 0.05 + 0.9 * p.out;
        haloK = 1 + p.out * (a === 'rage' ? 0.6 : 0.3);
        by += tw * 0.03 * p.out;
        hz = tw * 0.04 * p.out;
      } else if (a === 'stagger') {
        lean = -0.5 * p.st; by += 0.2 * p.st;
        ax = -1.6 + Math.sin(t * 13) * 0.5 * p.st; lx = -1.3 + Math.sin(t * 11 + 2) * 0.5 * p.st;
        az = 0.6 * p.st; lz = -0.6 * p.st;
        hx = -0.4 * p.st; hz = Math.sin(t * 9) * 0.25 * p.st; roll = Math.sin(t * 7) * 0.2 * p.st;
        jawO = 0.5 * p.st;
      } else if (a === 'blink') {
        haloK = 1.4;
      }
      if (p.die >= 0) {
        // 💥 輸咗：彈後 → 跌落地（垂低頭、手軟）→ 震住撐開手（就爆）
        lean = -0.5 * D.recoil + 0.55 * D.slump - 0.35 * D.burst;
        by = body0 - 1.0 * D.slump + 0.5 * D.burst + Math.sin(t * 2) * 0.05;
        hx = -0.45 * D.recoil + 0.6 * D.slump - 0.6 * D.burst;
        ax = lx = 0.25 * D.slump - 1.3 * D.burst;
        az = 0.3 * D.slump + 1.3 * D.burst; lz = -0.3 * D.slump - 1.3 * D.burst;
        jawO = 0.3 * D.slump + 0.9 * D.burst;
        roll = Math.sin(t * 31) * 0.05 * D.shake;
        hz = Math.sin(t * 27) * 0.08 * D.shake;
        haloK = 1 + D.burst * 0.8;
      }
      // 被打：縮一縮、頭向後
      lean -= p.hurt * 0.28;
      hx -= p.hurt * 0.35;
      const br = Math.sin(t * 1.6);
      body.position.y = by;
      body.rotation.set(lean, yaw, roll);
      body.scale.set(1 + br * 0.015, 1 + br * 0.02, 1 + br * 0.015);
      r.head.rotation.set(hx, hy, hz);
      r.armR.rotation.set(ax, 0, az);
      r.armL.rotation.set(lx, 0, lz);
      r.switchP.rotation.x = swx;
      jaw.rotation.x = jawO;
      if (capeX) r.capeSegs.forEach((sp, i) => { sp.rotation.x += capeX * (0.6 + i * 0.15); });
      if (flailWhirl) {
        spin += dt * 14;
        r.flail.rotation.set(1.35, spin, 0);
      } else r.flail.rotation.y = 0;
      r.orbit.rotation.y = t * (0.9 + p.rage * 1.8);
      // 光環轉 + 變色（平時橙 → 嬲：深紅）
      halo.rotation.z = t * (0.5 + p.rage * 1.6);
      halo.scale.setScalar(haloK * (1 + p.rage * 0.2) * (1 + Math.sin(t * 4) * 0.03));
      rune.rotation.y = -t * (0.4 + p.rage);
      const k = 2.2 + p.warn * 1.6 + p.rage * 0.8 + Math.sin(t * 6) * 0.3 + (p.die >= 0 ? D.burst * 2 : 0);
      setGlow(haloM, 0xff6d00, 0xff1744, p.rage, k);
      setGlow(hotM, 0xffc400, 0xffffff, p.die >= 0 ? D.burst : p.rage * 0.3, k + 0.4);
    },
  };
}

// =====================================================================================
// ⛄ THE EVIL SNOWMAN（v2）：三粒雪球 + 發光冰裂紋、冰胸甲 + 膊甲、嬲眉（會郁）+ 紅煤炭眼 + 會開嘅冰牙口、
//    冰柱鼻、冰刺皇冠、樹枝手 + 冰拳套 + 手上搓雪球、破頸巾、圍住轉嘅冰碎。嬲咗：裂紋由藍變橙紅、皇冠變長
// =====================================================================================
function buildSnowmanBoss() {
  // v3（2026-12-12）：全部方塊（似 Minecraft 雪球）+ 雪／冰／織紋紋理；關節同 v2 一樣
  const g = new THREE.Group();
  const snow = tmat(0xf4f8ff, snowTex(), { roughness: 0.85 });
  const snowB = tmat(0xdbe8f7, snowTex(), { roughness: 0.85 });
  const snowC = tmat(0xc2d6ee, snowTex(), { roughness: 0.9 });
  const ice = tmat(0xbfe9ff, iceTex(), { roughness: 0.1, metalness: 0.1, emissive: 0x2a8fd0, emissiveIntensity: 0.35 });
  const iceD = tmat(0x7fc4ec, iceTex(), { roughness: 0.15, metalness: 0.15, emissive: 0x16609a, emissiveIntensity: 0.35 });
  const coal = tmat(0x22222c, grainTex(), { roughness: 0.6 });
  const wood = tmat(0x6d4c3b, furEdgeTex(), { roughness: 1 });
  const woodD = tmat(0x4a3226, furEdgeTex(), { roughness: 1 });
  const scarfM = tmat(0xc62828, knitTex(), { roughness: 0.9 });
  const scarf2 = tmat(0x2e7d32, knitTex(), { roughness: 0.9 });
  const steel = tmat(0x8a99a8, metalTex(), { roughness: 0.4, metalness: 0.5 });
  const crackM = ownGlow(0x40c4ff, 2.4);
  const eyeM = ownGlow(0xff1744, 2.8);
  const mouthM = ownGlow(0xff5722, 2.2);
  const EYE = new THREE.BoxGeometry(2, 2, 1.6);
  const R = { scarf: [], shards: [] };
  const C0 = 2.9; // 滾雪球嗰陣轉嘅中心
  const roll = pv(g, 0, C0, 0);
  R.roll = roll;
  const base = pv(roll, 0, 1.9 - C0, 0);
  // ---- 底雪球（方塊波：中間 + 十字凸出）----
  vox(base, 4.0, 3.5, 4.0, snow);
  // 雪塊（黐住表面，深淺唔同）
  for (const [x, y, z, w, h, d, m] of [
    [-1.75, 0.6, 1.2, 0.5, 0.6, 0.6, snowB], [1.7, -0.3, 1.3, 0.5, 0.5, 0.5, snowC], [1.2, 1.2, -1.5, 0.6, 0.4, 0.5, snowB],
    [-1.3, -0.8, -1.6, 0.6, 0.5, 0.5, snowC], [0.6, 1.55, 1.0, 0.6, 0.3, 0.6, snowB], [-0.7, -1.1, 1.85, 0.7, 0.4, 0.3, snowC],
    [1.95, 0.6, -0.5, 0.3, 0.6, 0.7, snowB], [-1.95, -0.4, -0.3, 0.3, 0.7, 0.8, snowC],
  ]) bx(base, w, h, d, m, x, y, z);
  // 發光冰裂紋（貼住方塊波正面，跟住樓梯）
  const sc = (pts, w) => voxCrack(base, pts, 2.0, 1.75, 2.0, 0, w, crackM, crack);
  sc([[-1.1, 1.0], [-0.6, 0.4], [-0.85, -0.1], [-0.4, -0.6], [-0.55, -1.1]], 0.09);
  sc([[-0.6, 0.4], [-0.1, 0.15]], 0.06);
  sc([[1.05, 0.95], [0.6, 0.4], [1.0, -0.15], [0.6, -0.7]], 0.08);
  // 底部冰圈（一嚿嚿冰磚）+ 冰刺
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * PI * 2;
    bx(base, 0.9, 0.5, 0.6, k % 2 ? ice : iceD, Math.cos(a) * 1.75, -1.55, Math.sin(a) * 1.75, 0, -a, 0);
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * PI * 2 + 0.3;
    P(base, CONE4, ice, Math.cos(a) * 1.85, -0.6 + (k % 3) * 0.3, Math.sin(a) * 1.85, 0.3, 1.0 + (k % 2) * 0.5, 0.3, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
  }
  // 煤炭鈕（底雪球都有）
  for (let k = 0; k < 2; k++) {
    const z = voxZ(0, (0.55 - k * 0.75) / 1.75) * 2.0;
    bx(base, 0.36, 0.36, 0.12, coal, 0, 0.55 - k * 0.75, z + 0.04);
    bx(base, 0.14, 0.14, 0.04, eyeM, 0, 0.55 - k * 0.75, z + 0.11);
  }
  // ---- 中間雪球 + 冰胸甲 ----
  const body = pv(base, 0, 2.2, 0);
  R.body = body;
  vox(body, 3.1, 2.8, 3.0, snow, 0, 0.3, 0);
  bx(body, 0.6, 0.5, 0.5, snowB, 0.95, 0.95, 1.05);
  bx(body, 0.55, 0.45, 0.45, snowC, -1.1, -0.3, 0.95);
  bx(body, 0.5, 0.4, 0.5, snowB, -0.4, 1.4, -1.2);
  // 胸甲：冰板 + 鐵框 + 鉚釘 + 發光邊 + 三粒發光煤炭鈕
  bx(body, 1.5, 1.4, 0.3, ice, 0, 0.4, 1.62);
  bx(body, 1.62, 0.12, 0.36, steel, 0, 1.12, 1.62);
  bx(body, 1.62, 0.12, 0.36, steel, 0, -0.32, 1.62);
  for (const s of [-1, 1]) {
    bx(body, 0.12, 1.5, 0.36, steel, s * 0.8, 0.4, 1.62);
    bx(body, 0.6, 1.1, 0.26, iceD, s * 1.0, 0.35, 1.38, 0, s * 0.5, 0);
  }
  rivetRow(body, coal, -0.7, 0.7, 1.12, 1.82, 5, 0.08);
  rivetRow(body, coal, -0.7, 0.7, -0.32, 1.82, 5, 0.08);
  bx(body, 1.3, 0.06, 0.05, crackM, 0, 0.95, 1.79);
  for (let k = 0; k < 3; k++) {
    bx(body, 0.3, 0.3, 0.1, coal, 0, 0.78 - k * 0.38, 1.8);
    bx(body, 0.13, 0.13, 0.05, eyeM, 0, 0.78 - k * 0.38, 1.86);
  }
  voxCrack(body, [[-1.2, 0.5], [-0.95, 0.05], [-1.25, -0.45]], 1.55, 1.4, 1.5, 0.3, 0.07, crackM, crack);
  // 冰膊甲（三層方塊）+ 樓梯冰刺
  for (const s of [-1, 1]) {
    bx(body, 1.0, 0.5, 1.2, ice, s * 1.3, 1.3, 0);
    bx(body, 0.85, 0.16, 1.0, steel, s * 1.32, 1.62, 0);
    bx(body, 1.05, 0.14, 1.25, iceD, s * 1.36, 1.02, 0, 0, 0, s * 0.35);
    bx(body, 1.07, 0.05, 1.27, crackM, s * 1.34, 1.1, 0, 0, 0, s * 0.35);
    for (let k = 0; k < 3; k++) P(body, CONE4, ice, s * (1.35 + k * 0.12), 1.95 + k * 0.05, -0.35 + k * 0.35, 0.2, 0.8, 0.2, 0, 0, -s * 0.5);
    bx(body, 0.5, 0.2, 0.5, snowB, s * 1.2, 1.75, 0.35); // 膊頭積雪
  }
  // 頸巾（織紋，一圈 + 一格格紅綠 + 兩條會飄嘅尾）
  bx(body, 2.4, 0.46, 2.3, scarfM, 0, 1.6, 0);
  for (let k = 0; k < 6; k++) bx(body, 0.4, 0.48, 0.06, k % 2 ? scarf2 : scarfM, -1.0 + k * 0.4, 1.6, 1.16);
  for (const [sx, n] of [[0.55, 5], [-0.2, 4]]) {
    let seg = pv(body, sx, 1.5, 1.15);
    for (let i = 0; i < n; i++) {
      const sp = pv(seg, 0, i ? -0.36 : 0, 0);
      bx(sp, 0.42, 0.36, 0.1, i % 2 ? scarf2 : scarfM, 0, -0.18, 0);
      if (i === n - 1) for (let q = 0; q < 3; q++) bx(sp, 0.1, 0.2, 0.1, scarfM, -0.14 + q * 0.14, -0.44, 0);
      R.scarf.push(sp);
      seg = sp;
    }
  }
  // ---- 頭 ----
  const head = pv(body, 0, 2.3, 0);
  R.head = head;
  vox(head, 2.3, 2.1, 2.2, snow, 0, 0.3, 0);
  bx(head, 0.5, 0.4, 0.4, snowB, -0.75, 0.95, 0.55);
  bx(head, 0.4, 0.3, 0.4, snowC, 0.85, -0.2, 0.7);
  // 眼窩（煤炭）+ 紅眼（會變大）+ 嬲眉（會郁）
  for (const s of [-1, 1]) {
    bx(head, 0.46, 0.34, 0.12, coal, s * 0.37, 0.47, 1.12, 0, 0, s * 0.2);
    R[s < 0 ? 'eyeL' : 'eyeR'] = P(head, EYE, eyeM, s * 0.36, 0.47, 1.2, 0.17, 0.13, 0.08);
    bx(head, 0.08, 0.08, 0.04, mouthM, s * 0.3, 0.5, 1.27); // 眼入面嘅亮點
    const bp = pv(head, s * 0.37, 0.74, 1.1);
    bx(bp, 0.58, 0.16, 0.16, coal, 0, 0, 0);
    bx(bp, 0.22, 0.13, 0.14, coal, s * 0.32, -0.05, -0.02, 0, 0, s * 0.4);
    R[s < 0 ? 'browL' : 'browR'] = bp;
  }
  // 口：發光 + 上排煤炭方牙；下巴（會開）+ 冰柱鬚
  bx(head, 0.95, 0.3, 0.08, mouthM, 0, -0.02, 1.0);
  for (let k = 0; k < 6; k++) bx(head, 0.1, 0.16, 0.08, coal, -0.38 + k * 0.152, 0.06, 1.04);
  const jaw = pv(head, 0, -0.08, 0.55);
  R.jaw = jaw;
  bx(jaw, 1.1, 0.34, 0.72, snowB, 0, -0.18, 0.28);
  bx(jaw, 1.12, 0.08, 0.74, snowC, 0, -0.34, 0.28);
  for (let k = 0; k < 5; k++) bx(jaw, 0.1, 0.16, 0.08, coal, -0.32 + k * 0.16, 0.04, 0.6);
  for (let k = 0; k < 4; k++) P(jaw, CONE4, ice, -0.3 + k * 0.2, -0.55 - (k % 2) * 0.12, 0.45, 0.12, 0.4 + (k % 2) * 0.2, 0.12, PI);
  // 冰柱鼻（樓梯尖）
  P(head, CONE4, ice, 0, 0.3, 1.5, 0.2, 0.75, 0.2, PI / 2);
  bx(head, 0.24, 0.24, 0.1, iceD, 0, 0.3, 1.14);
  // 冰刺皇冠（會變長）
  const crown = pv(head, 0, 1.22, 0);
  R.crown = crown;
  const spikes = pv(crown, 0, 0, 0);
  R.spikes = spikes;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2 + PI / 2;
    const h = k === 0 ? 1.5 : k % 2 ? 0.8 : 1.2;
    P(spikes, CONE4, k === 0 ? iceD : ice, Math.cos(a) * 0.62, h / 2, Math.sin(a) * 0.62, 0.26, h, 0.26, Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
  }
  P(crown, CYL6, steel, 0, 0, 0, 0.78, 0.26, 0.78);
  P(crown, CYL6, crackM, 0, -0.1, 0, 0.8, 0.06, 0.8);
  P(crown, OCTA, crackM, 0, 0.35, 0.78, 0.18, 0.24, 0.1);
  rivetRow(crown, coal, -0.4, 0.4, 0.02, 0.8, 4, 0.07);
  // ---- 手：方塊樹枝（樹皮紋）+ 細枝 + 冰拳套（鐵箍 + 尖）----
  for (const s of [-1, 1]) {
    const a = pv(body, s * 1.55, 1.0, 0);
    bx(a, 0.42, 1.2, 0.42, wood, 0, -0.5, 0, 0, 0, s * 0.1);
    bx(a, 0.46, 0.14, 0.46, woodD, 0, -0.3, 0, 0, 0, s * 0.1);
    rod(a, [0, -0.6, 0], [s * 0.35, -1.3, 0.2], 0.26, wood);
    rod(a, [0, -0.4, 0], [s * 0.45, -0.1, -0.25], 0.12, woodD);
    rod(a, [s * 0.45, -0.1, -0.25], [s * 0.65, 0.15, -0.3], 0.08, woodD);
    rod(a, [s * 0.2, -0.95, 0.1], [s * 0.6, -0.85, 0.35], 0.1, woodD);
    bx(a, 0.3, 0.12, 0.3, snowB, s * 0.05, 0.12, 0); // 枝上積雪
    vox(a, 1.55, 1.45, 1.55, ice, s * 0.1, -1.8, 0.1);
    bx(a, 1.0, 0.16, 1.0, steel, s * 0.1, -1.4, 0.1);
    bx(a, 1.02, 0.06, 1.02, crackM, s * 0.1, -1.5, 0.1);
    for (let k = 0; k < 3; k++) P(a, CONE4, iceD, s * 0.1 - 0.35 + k * 0.35, -2.35, 0.55, 0.2, 0.65, 0.2, 2.6);
    P(a, CONE4, ice, s * 0.85, -1.8, 0.1, 0.22, 0.6, 0.22, 0, 0, -s * PI / 2);
    R[s < 0 ? 'armL' : 'armR'] = a;
  }
  const ball = pv(R.armR, 0.1, -2.6, 0.4);
  R.ball = ball;
  keep(vox(ball, 1.8, 1.8, 1.8, snow));
  // 圍住佢轉嘅冰碎（樓梯寶石）
  const orbit = pv(g, 0, 4.5, 0);
  R.orbit = orbit;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2;
    R.shards.push(keep(P(orbit, OCTA, k % 3 ? ice : crackM, Math.cos(a) * 3.3, Math.sin(k) * 0.6, Math.sin(a) * 3.3, 0.25, 0.5, 0.25)));
  }
  blockify(g);
  mergeStatic(g);
  let spin = 0, wobble = 0;
  return {
    g, height: 7.4, rig: R, name: 'snowman', muzzle: ball,
    animate(t, dt, A) {
      const p = poseOf(A);
      const D = dieCurve(p.die);
      const a = p.atk;
      const tw = Math.sin(t * 38);
      // 冇腳：一跳一跳（雪球擠扁 → 拉長）
      const hp = Math.abs(Math.sin(t * 6)) * p.mv;
      const land = (1 - Math.abs(Math.sin(t * 6))) * p.mv;
      let by = 1.9 - C0 + hp * 0.45, sqY = 1 - land * 0.08 + hp * 0.05, rollX = roll.rotation.x, rollY = C0, rollS = 1;
      let yaw = Math.sin(t * 0.6) * 0.1, lean = 0, broll = Math.sin(t * 6) * 0.06 * p.mv;
      let bodyY = 2.2 - land * 0.12, headY = 2.3, hx = Math.sin(t * 0.9) * 0.05, hz = Math.sin(t * 6 + 1) * 0.07 * p.mv;
      let la = Math.sin(t * 1.4) * 0.15 - Math.sin(t * 6) * 0.3 * p.mv, ra = -Math.sin(t * 1.4) * 0.15 + Math.sin(t * 6) * 0.3 * p.mv, lz = -0.3, rz = 0.3;
      let jawO = 0.05 + Math.max(0, Math.sin(t * 1.1)) * 0.05, brow = 0.45, ballS = 0, crownK = 1 + p.rage * 0.45;
      if (a === 'swipe') {
        yaw = J(p, yaw, -0.75, 0.85);
        ra = J(p, ra, -2.7, -0.45);
        rz = J(p, rz, 1.05, -0.7);
        la = J(p, la, -0.6, 0.3);
        lean = J(p, 0, -0.18, 0.3);
        hx = J(p, hx, -0.15, 0.2);
        sqY *= J(p, 1, 0.9, 1.08);
        jawO = J(p, jawO, 0.2, 0.5);
      } else if (a === 'volley') {
        // ⛄ 搓雪球 → 高手掟
        ra = J(p, ra, -3.25, -1.0);
        rz = J(p, rz, 0.35, 0.05);
        la = J(p, la, -1.2, -0.3);
        lz = J(p, lz, -0.6, -0.3);
        yaw = J(p, yaw, -0.45, 0.4);
        lean = J(p, 0, -0.2, 0.3);
        ballS = p.w * (p.s < 0.2 ? 1 : 0);
      } else if (a === 'charge') {
        if (p.run) {
          // 縮埋一粒波咁滾
          spin += dt * 13;
          rollX = spin;
          rollY = C0 - 0.5;
          rollS = 0.82;
          bodyY = 1.6; headY = 1.7; la = ra = -1.3; lz = -0.15; rz = 0.15; hx = 0.5;
        } else {
          sqY *= 1 - 0.16 * p.w;
          lean = 0.25 * p.w; hx = 0.35 * p.w;
          la = ra = -1.1 * p.w; lz = -0.3 + 0.2 * p.w; rz = 0.3 - 0.2 * p.w;
          bodyY -= 0.3 * p.w; headY -= 0.25 * p.w;
          yaw += Math.sin(t * 28) * 0.05 * p.w;
        }
      } else if (a === 'rings' || a === 'slam') {
        // 轉陀螺（雙手打開）／ 跳起撼落地
        if (a === 'rings') { spin += dt * (6 + 10 * p.s); yaw = spin; lz = -1.35; rz = 1.35; la = ra = J(p, 0, -0.5, 0.2); }
        else { la = ra = J(p, 0, -2.9, -0.4); lz = -0.15; rz = 0.15; }
        sqY *= J(p, 1, 0.82, 1.15);
        by += J(p, 0, -0.25, 0.3);
        jawO = J(p, jawO, 0.2, 0.7);
      } else if (a === 'rain' || a === 'summon' || a === 'beam') {
        la = ra = J(p, 0, -2.85, -0.6);
        lz = J(p, lz, -0.55, -0.25); rz = J(p, rz, 0.55, 0.25);
        hx = J(p, hx, -0.45, 0.25);
        jawO = J(p, jawO, 0.6, 0.35);
        crownK *= 1 + p.w * 0.25;
        if (p.w > 0.9) { la += tw * 0.06; ra -= tw * 0.06; }
      } else if (a === 'roar' || a === 'rage' || a === 'rise') {
        const big = a === 'rage' ? 1.3 : 1;
        sqY *= 1 - 0.15 * p.inh + 0.08 * p.out;
        lean = 0.3 * p.inh - 0.32 * p.out;
        hx = 0.4 * p.inh - 0.55 * p.out;
        la = ra = -0.5 * p.inh - 1.0 * p.out;
        lz = -0.3 + 0.3 * p.inh - 1.1 * p.out * big; rz = 0.3 - 0.3 * p.inh + 1.1 * p.out * big;
        jawO = 0.05 + 0.75 * p.out;
        brow = 0.45 - 0.7 * p.out;
        headY += tw * 0.04 * p.out;
        crownK *= 1 + 0.3 * p.out;
      } else if (a === 'stagger') {
        wobble = Math.sin(t * 9) * 0.28 * p.st;
        lean = -0.3 * p.st;
        la = -1.5 + Math.sin(t * 13) * 0.6 * p.st; ra = -1.4 + Math.sin(t * 12 + 2) * 0.6 * p.st;
        jawO = 0.45 * p.st; hx = -0.35 * p.st;
      }
      if (a !== 'charge' || !p.run) {
        spin = a === 'rings' ? spin : 0;
        rollX += (0 - rollX) * Math.min(1, dt * 10);
      }
      if (p.die >= 0) {
        // 💥 輸咗：震、歪、頭低落（冰裂紋發白光）→ 撐開就爆
        lean = -0.4 * D.recoil + 0.35 * D.slump - 0.25 * D.burst;
        wobble = Math.sin(t * 5) * 0.15 * D.slump + Math.sin(t * 31) * 0.04 * D.shake;
        sqY = 1 - 0.18 * D.slump + 0.12 * D.burst;
        headY = 2.3 - 0.4 * D.slump;
        hx = 0.5 * D.slump - 0.5 * D.burst; hz = 0.3 * D.slump;
        la = ra = 0.4 * D.slump - 1.2 * D.burst; lz = -0.3 - 1.0 * D.burst; rz = 0.3 + 1.0 * D.burst;
        jawO = 0.25 + 0.6 * D.burst;
        brow = 0.45 - 0.6 * D.slump;
      }
      lean -= p.hurt * 0.25;
      hx -= p.hurt * 0.3;
      roll.position.y = rollY;
      roll.rotation.set(rollX, 0, 0);
      roll.scale.setScalar(rollS);
      base.position.y = by;
      base.scale.set(1 + (1 - sqY) * 0.6, sqY, 1 + (1 - sqY) * 0.6);
      base.rotation.set(lean * 0.5, 0, wobble);
      body.position.y = bodyY;
      body.rotation.set(lean * 0.6, yaw, broll + wobble * 0.5);
      body.scale.y = 1 + Math.sin(t * 1.8) * 0.02;
      head.position.y = headY;
      head.rotation.set(hx, Math.sin(t * 0.5) * 0.12, hz);
      R.armL.rotation.set(la, 0, lz);
      R.armR.rotation.set(ra, 0, rz);
      jaw.rotation.x = jawO;
      R.browL.rotation.z = -brow;
      R.browR.rotation.z = brow;
      R.browL.position.y = R.browR.position.y = 0.74 + (0.45 - brow) * 0.12;
      R.ball.scale.setScalar(Math.max(0.001, ballS));
      R.ball.visible = ballS > 0.02;
      R.crown.rotation.y = t * 0.6;
      R.spikes.scale.set(1, crownK, 1);
      R.orbit.rotation.y = t * (1.2 + p.rage * 1.6 + (a === 'rings' ? 3 : 0));
      R.shards.forEach((m, i) => { m.position.y = Math.sin(t * 2 + i) * 0.6; m.rotation.y = t * 3 + i; });
      R.scarf.forEach((sp, i) => {
        sp.rotation.x = 0.25 + p.mv * 0.5 + p.run * 0.9 + Math.sin(t * 5 - i * 0.8) * (0.15 + i * 0.05);
        sp.rotation.z = Math.sin(t * 3.3 - i) * 0.12;
      });
      const e = 1 + (p.rage ? 0.3 + Math.sin(t * 14) * 0.15 : Math.sin(t * 3) * 0.1) + p.warn * 0.4;
      R.eyeL.scale.set(0.17 * e, 0.13 * e, 0.08);
      R.eyeR.scale.set(0.17 * e, 0.13 * e, 0.08);
      const k = 2.2 + p.warn * 1.4 + Math.sin(t * 5) * 0.25 + (p.die >= 0 ? D.burst * 2.5 : 0);
      setGlow(crackM, 0x40c4ff, 0xff5a1f, p.die >= 0 ? 0 : p.rage, k);
      if (p.die >= 0) crackM.color.lerp(new THREE.Color(3, 3, 3), D.burst * 0.6);
      setGlow(eyeM, 0xff1744, 0xff6e40, p.rage, 2.6 + p.warn * 1.5 + p.rage * 0.6);
      setGlow(mouthM, 0xff5722, 0xffab40, p.rage, 2 + jawO * 1.5);
    },
  };
}

// =====================================================================================
// 🧪 DR TOXIN + YETI MACHINE（v2）：膝頭／手肘關節、層層白毛 + 鐵甲 + 螺絲、警告間條、背後兩大罐毒（有泡泡）+ 喉管、
//    會開嘅鐵下巴、天線燈、膊頭導彈箱（會擡起）、心口駕駛艙 Dr Toxin 揸機。嬲咗：綠燈 → 橙紅警報、頭頂燈轉
// =====================================================================================
function buildDrToxinPilot() {
  const g = new THREE.Group();
  const coat = sm(0xe8eef0, { roughness: 0.8 });
  const skin = sm(0x8bc34a, { roughness: 0.7 });
  const mask = sm(0x263238, { roughness: 0.5, metalness: 0.4 });
  const lens = gm(0x76ff03, 2.4);
  bx(g, 0.7, 0.9, 0.42, coat, 0, 0.45, 0);
  bx(g, 0.12, 0.8, 0.04, sm(0x37474f), -0.12, 0.45, 0.22, 0, 0, 0.15);
  bx(g, 0.12, 0.8, 0.04, sm(0x37474f), 0.12, 0.45, 0.22, 0, 0, -0.15);
  const head = pv(g, 0, 1.15, 0);
  bx(head, 0.5, 0.5, 0.5, skin, 0, 0, 0);
  bx(head, 0.54, 0.16, 0.2, mask, 0, 0.06, 0.2);
  for (const s of [-1, 1]) P(head, CYL, lens, s * 0.13, 0.06, 0.32, 0.11, 0.06, 0.11, PI / 2);
  bx(head, 0.3, 0.08, 0.04, sm(0x1b1b1b), 0, -0.14, 0.26); // 笑口
  for (let k = 0; k < 3; k++) bx(head, 0.05, 0.05, 0.03, sm(0xffffff), -0.08 + k * 0.08, -0.12, 0.28);
  for (let k = 0; k < 6; k++) bx(head, 0.08, 0.24, 0.08, sm(0xf5f5f5), -0.25 + k * 0.1, 0.3, -0.18, -0.5, 0, (k - 2.5) * 0.35); // 爆炸白頭髮
  const armL = pv(g, -0.45, 0.8, 0);
  bx(armL, 0.3, 0.6, 0.32, skin, 0, -0.2, 0.1);
  for (let k = 0; k < 3; k++) bx(armL, 0.08, 0.26, 0.08, gm(0x76ff03, 1.6), -0.08 + k * 0.08, -0.55, 0.2, 0.4);
  const armR = pv(g, 0.42, 0.8, 0);
  bx(armR, 0.18, 0.55, 0.2, coat, 0, -0.2, 0.1);
  // 操控桿
  for (const s of [-1, 1]) {
    rod(g, [s * 0.35, 0.2, 0.45], [s * 0.35, 0.55, 0.55], 0.05, mask);
    P(g, ICO0, gm(s < 0 ? 0xff1744 : 0xffc400, 2), s * 0.35, 0.58, 0.56, 0.06);
  }
  return { g, armL, armR, head };
}
function buildToxinMech() {
  const g = new THREE.Group();
  const fur = sm(0xf2f6fa, { roughness: 1 });
  const fur2 = sm(0xd5dee8, { roughness: 1 });
  const fur3 = sm(0xb8c4d2, { roughness: 1 });
  const steel = sm(0x6a7884, { roughness: 0.4, metalness: 0.6 });
  const dark = sm(0x2e3840, { roughness: 0.5, metalness: 0.5 });
  const rivet = sm(0x9aa7b2, { roughness: 0.3, metalness: 0.8 });
  const haz = tmat(0xffffff, hazardTex2(), { roughness: 0.5 }); // ⚠️ 黑黃斜紋
  const tox = ownGlow(0x76ff03, 2.4);
  const toxDim = ownGlow(0x76ff03, 1.2);
  const beacon = ownGlow(0x76ff03, 3);
  const glass = sm(0x9cff9c, { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3, depthWrite: false, emissive: 0x1b5e20, emissiveIntensity: 0.4 });
  const R = { bubbles: [] };
  const rivets = (p, x0, x1, y, z, n) => { for (let k = 0; k < n; k++) bx(p, 0.09, 0.09, 0.05, rivet, x0 + ((x1 - x0) * k) / (n - 1), y, z); };
  // 腳：髀（毛）→ 膝頭 → 鐵小腿 + 鐵靴
  for (const s of [-1, 1]) {
    const hip = pv(g, s * 1.0, 2.6, 0);
    bx(hip, 1.25, 1.3, 1.25, fur, 0, -0.5, 0);
    for (let k = 0; k < 3; k++) bx(hip, 1.32, 0.22, 1.32, k % 2 ? fur2 : fur3, 0, -0.1 - k * 0.35, 0, 0, k * 0.3, 0);
    const knee = pv(hip, 0, -1.15, 0);
    bx(knee, 1.0, 1.0, 1.0, steel, 0, -0.45, 0);
    bx(knee, 0.7, 0.55, 0.2, dark, 0, -0.05, 0.55); // 膝甲
    rivets(knee, -0.25, 0.25, -0.05, 0.66, 3);
    bx(knee, 1.06, 0.16, 1.06, haz, 0, -0.75, 0);
    bx(knee, 1.5, 0.5, 1.9, dark, 0, -1.2, 0.2);
    for (let k = 0; k < 3; k++) bx(knee, 0.3, 0.3, 0.42, steel, -0.45 + k * 0.45, -1.3, 1.2);
    R[s < 0 ? 'hipL' : 'hipR'] = hip;
    R[s < 0 ? 'kneeL' : 'kneeR'] = knee;
  }
  // 身
  const body = pv(g, 0, 2.6, 0);
  R.body = body;
  bx(body, 3.2, 2.6, 2.2, fur, 0, 1.5, 0);
  for (let k = 0; k < 4; k++) bx(body, 3.3, 0.3, 2.3, k % 2 ? fur2 : fur3, 0, 0.55 + k * 0.62, 0, 0, (k % 2 ? 1 : -1) * 0.04, 0); // 層層毛
  bx(body, 3.4, 0.4, 2.4, dark, 0, 0.2, 0);
  for (let k = 0; k < 7; k++) bx(body, 0.5, 0.18, 0.06, k % 2 ? dark : haz, -1.5 + k * 0.5, 0.2, 1.23);
  bx(body, 2.6, 1.4, 1.8, fur2, 0, 3.1, -0.1);
  // 側面鐵甲 + 發光散熱口
  for (const s of [-1, 1]) {
    bx(body, 0.25, 1.6, 1.6, steel, s * 1.65, 1.6, 0);
    for (let k = 0; k < 3; k++) bx(body, 0.06, 0.12, 1.1, toxDim, s * 1.79, 1.1 + k * 0.4, 0);
  }
  // 心口駕駛艙（鐵框 + 螺絲 + 玻璃罩 + Dr Toxin）
  bx(body, 1.9, 1.7, 0.3, steel, 0, 1.75, 1.05);
  bx(body, 2.1, 0.2, 0.36, dark, 0, 2.65, 1.08);
  rivets(body, -0.85, 0.85, 2.65, 1.28, 6);
  const pilot = buildDrToxinPilot();
  pilot.g.position.set(0, 0.95, 0.85);
  pilot.g.scale.setScalar(1.05);
  body.add(pilot.g);
  R.pilot = pilot;
  // 方塊玻璃罩（鐵框 + 鉚釘）
  const dome = keep(bx(body, 1.8, 1.25, 0.9, glass, 0, 1.55, 1.68));
  for (const s of [-1, 1]) bx(body, 0.12, 1.35, 1.0, steel, s * 0.94, 1.55, 1.66);
  bx(body, 2.0, 0.12, 1.0, steel, 0, 2.22, 1.66);
  bx(body, 0.08, 1.3, 0.08, dark, 0, 1.55, 2.12);
  bx(body, 1.8, 0.08, 0.08, dark, 0, 1.55, 2.12);
  rivetRow(body, rivet, -0.85, 0.85, 2.22, 2.17, 6, 0.08);
  // 編號牌 + 警告牌
  bx(body, 1.0, 0.25, 0.05, plateMat('TX-02', '#1d1d1d', '#76ff03'), 0, 0.55, 1.26);
  bx(body, 0.6, 0.18, 0.05, plateMat('TOXIC', '#ffc400', '#1b1b1b'), 1.1, 2.0, 1.22);
  bx(body, 2.0, 0.16, 0.5, tox, 0, 0.95, 1.25);
  // 背：兩大罐毒（發光 + 泡泡）+ 喉管 + 煙囪
  for (const s of [-1, 1]) {
    P(body, CYL, steel, s * 0.85, 2.0, -1.45, 0.55, 2.4, 0.55);
    P(body, CYL, toxDim, s * 0.85, 2.0, -1.45, 0.58, 1.6, 0.58);
    for (const y of [1.1, 2.9]) P(body, CYL, dark, s * 0.85, y, -1.45, 0.62, 0.14, 0.62);
    P(body, CYL, dark, s * 0.85, 3.4, -1.45, 0.4, 0.4, 0.4);
    P(body, CYL, dark, s * 0.5, 4.3, -1.2, 0.22, 1.2, 0.22);
    P(body, CYL, haz, s * 0.5, 4.75, -1.2, 0.25, 0.12, 0.25);
    for (let q = 0; q < 3; q++) R.bubbles.push(keep(P(body, ICO0, tox, s * 1.46, 1.4, -1.45 + (q - 1) * 0.22, 0.1)));
    // 喉管：罐頂 → 膊頭
    rod(body, [s * 0.85, 3.3, -1.3], [s * 1.6, 3.6, -0.7], 0.16, dark);
    rod(body, [s * 1.6, 3.6, -0.7], [s * 2.0, 3.3, -0.2], 0.16, dark);
  }
  // 頭：毛 + 眉 + 綠面罩 + 會開嘅鐵下巴 + 角 + 天線燈
  const head = pv(body, 0, 4.0, 0.2);
  R.head = head;
  bx(head, 2.0, 1.4, 1.7, fur, 0, 0.5, 0);
  bx(head, 2.2, 0.35, 0.5, fur3, 0, 1.0, 0.7, 0.25); // 毛眉
  bx(head, 1.8, 0.45, 0.2, dark, 0, 0.6, 0.86);
  R.visor = keep(bx(head, 1.5, 0.22, 0.1, tox, 0, 0.62, 0.95));
  bx(head, 1.2, 0.3, 0.3, steel, 0, 0.2, 0.85); // 上排牙板
  for (let k = 0; k < 5; k++) P(head, CONE4, sm(0xffffff), -0.4 + k * 0.2, 0.0, 1.0, 0.08, 0.2, 0.08, PI);
  const jaw = pv(head, 0, 0.1, 0.4);
  R.jaw = jaw;
  bx(jaw, 1.4, 0.4, 0.8, steel, 0, -0.2, 0.25);
  bx(jaw, 1.5, 0.12, 0.84, haz, 0, -0.38, 0.25);
  for (let k = 0; k < 4; k++) P(jaw, CONE4, sm(0xffffff), -0.45 + k * 0.3, 0.06, 0.58, 0.09, 0.24, 0.09);
  bx(jaw, 1.1, 0.1, 0.5, tox, 0, 0.0, 0.25); // 口入面發光
  for (const s of [-1, 1]) {
    rod(head, [s * 0.9, 1.0, -0.2], [s * 1.6, 1.8, -0.4], 0.28, sm(0xe0d6c0));
    rod(head, [s * 1.6, 1.8, -0.4], [s * 1.5, 2.4, -0.9], 0.2, sm(0xe0d6c0));
    P(head, CYL, toxDim, s * 1.05, 0.6, 0.3, 0.2, 0.1, 0.2, 0, 0, PI / 2);
  }
  rod(head, [0.5, 1.2, -0.5], [0.6, 2.2, -0.6], 0.06, dark);
  R.beacon = keep(P(head, ICO0, beacon, 0.6, 2.3, -0.6, 0.14));
  // 手：膊頭 → 手肘 → 鐵前臂 + 爪拳
  for (const s of [-1, 1]) {
    const a = pv(body, s * 2.05, 3.1, 0);
    bx(a, 1.3, 1.3, 1.3, steel, 0, 0.1, 0);
    bx(a, 1.4, 0.2, 1.4, haz, 0, 0.75, 0);
    rivets(a, -0.45, 0.45, 0.1, 0.67, 3);
    bx(a, 1.05, 1.5, 1.05, fur, 0, -1.1, 0);
    bx(a, 1.12, 0.25, 1.12, fur3, 0, -0.75, 0, 0, 0.3, 0);
    const el = pv(a, 0, -1.8, 0);
    bx(el, 0.95, 1.3, 0.95, steel, 0, -0.55, 0.05);
    bx(el, 1.0, 0.12, 1.0, tox, 0, -0.35, 0.05);
    bx(el, 1.3, 1.0, 1.3, dark, 0, -1.55, 0.15);
    for (let k = 0; k < 3; k++) {
      bx(el, 0.25, 0.7, 0.25, steel, -0.4 + k * 0.4, -2.2, 0.55, 0.3);
      bx(el, 0.12, 0.25, 0.12, tox, -0.4 + k * 0.4, -2.55, 0.7);
    }
    // 膊頭導彈箱（會擡起）
    const pod = pv(a, s * 0.1, 0.85, -0.2);
    bx(pod, 0.95, 0.7, 1.1, dark, 0, 0.3, 0);
    bx(pod, 1.0, 0.1, 1.15, haz, 0, 0.0, 0);
    for (let k = 0; k < 4; k++) bx(pod, 0.2, 0.2, 0.08, tox, -0.22 + (k % 2) * 0.44, 0.15 + Math.floor(k / 2) * 0.3, 0.56);
    R[s < 0 ? 'armL' : 'armR'] = a;
    R[s < 0 ? 'elL' : 'elR'] = el;
    R[s < 0 ? 'podL' : 'podR'] = pod;
  }
  const muzzle = pv(R.podR, 0, 0.3, 0.7);
  // 🧱 v3 細節：身側散熱格、背脊鐵板、腳甲鉚釘、喉管箍；煙囪出方塊綠煙
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) bx(body, 0.08, 0.08, 1.3, dark, s * 1.8, 2.3 + k * 0.14, 0);
    bx(body, 0.3, 0.9, 0.06, haz, s * 1.2, 0.95, 1.12);
  }
  for (let k = 0; k < 4; k++) bx(body, 2.4 - k * 0.2, 0.12, 0.1, steel, 0, 1.0 + k * 0.5, -1.12);
  const smoke = addSmoke(body, [[-0.5, 5.0, -1.2], [0.5, 5.0, -1.2]], { n: 6, color: 0x9ccc65, size: 0.3 });
  skin(g, (m) => (m === fur || m === fur2 || m === fur3 ? furEdgeTex() : m.metalness >= 0.4 ? metalTex() : grainTex()));
  blockify(g);
  mergeStatic(g, new Set([dome, R.visor]));
  const body0 = body.position.y;
  let walk = 0;
  return {
    g, height: 8.6, rig: R, name: 'toxin', muzzle,
    animate(t, dt, A) {
      const p = poseOf(A);
      const D = dieCurve(p.die);
      const a = p.atk;
      const tw = Math.sin(t * 38);
      walk += dt * (4.6 * p.mv + 9 * p.run);
      const m = Math.max(p.mv, p.run);
      const s = Math.sin(walk);
      // 重重地行：落腳嗰下身體沉
      let by = body0 + Math.sin(t * 2) * 0.05 - Math.abs(Math.cos(walk)) * 0.22 * m + 0.11 * m;
      let lean = p.run * 0.45, yaw = 0, roll = s * 0.05 * m;
      let hipL = s * 0.55 * m, hipR = -s * 0.55 * m;
      let kneeL = Math.max(0, Math.sin(walk + PI / 2)) * 0.9 * m, kneeR = Math.max(0, -Math.sin(walk + PI / 2)) * 0.9 * m;
      let la = -s * 0.45 * m, ra = s * 0.45 * m, lz = -0.1, rz = 0.1, le = -0.35 - 0.2 * m, re = -0.35 - 0.2 * m;
      let hx = Math.sin(t * 0.8) * 0.04, hy = Math.sin(t * 0.5) * 0.18, jawO = 0.04, podL = 0, podR = 0;
      let visor = 1;
      if (a === 'slam' || a === 'rings') {
        la = ra = J(p, la, -3.05, -0.55);
        le = re = J(p, le, -0.5, -0.1);
        lz = J(p, lz, -0.25, -0.05); rz = J(p, rz, 0.25, 0.05);
        lean = J(p, 0, -0.3, 0.42);
        by += J(p, 0, 0.3, -0.7);
        hipL = hipR = J(p, 0, -0.2, -0.55); kneeL = kneeR = J(p, 0, 0.3, 1.0);
        jawO = J(p, jawO, 0.3, 0.6);
      } else if (a === 'swipe') {
        // 反手大爪掃
        yaw = J(p, 0, 0.55, -0.65);
        ra = J(p, ra, -1.5, -1.15); rz = J(p, rz, -0.75, 0.85); re = J(p, re, -1.4, -0.3);
        la = J(p, la, -0.5, 0.2); lz = J(p, lz, -0.5, -0.2);
        lean = J(p, 0, -0.1, 0.25);
        hipR = J(p, hipR, -0.3, 0.2); kneeR = J(p, kneeR, 0.4, 0.1);
        jawO = J(p, jawO, 0.2, 0.45);
      } else if (a === 'beam') {
        if (A.beam) {
          // 口射光：頭向前、下巴大開、成部機震
          hx = 0.15; jawO = 0.85; lean = 0.18; visor = 1.8 + Math.sin(t * 30) * 0.3;
          la = ra = -0.8; lz = -0.7; rz = 0.7; le = re = -1.2;
          by += tw * 0.04; roll = tw * 0.02;
          hipL = hipR = -0.3; kneeL = kneeR = 0.5;
        } else {
          hx = -0.45 * p.w; jawO = 0.35 * p.w; lean = -0.15 * p.w; visor = 1 + p.w * 0.8;
          la = ra = -0.6 * p.w; lz = -0.1 - 0.6 * p.w; rz = 0.1 + 0.6 * p.w; le = re = -0.35 - 0.9 * p.w;
          hipL = hipR = -0.3 * p.w; kneeL = kneeR = 0.5 * p.w;
        }
      } else if (a === 'volley' || a === 'rain') {
        // 導彈箱擡起，一下下後座
        podL = podR = -0.95 * Math.max(p.w, p.s > 0 ? 1 : 0, A.shot > 0 ? 1 : 0);
        const kick = p.s * 0.25;
        if ((A.shot | 0) % 2) podL += kick; else podR += kick;
        la = ra = -0.4 - 0.25 * Math.max(p.w, p.s); lz = -0.45; rz = 0.45; le = re = -0.9;
        lean = -0.12 + kick * 0.3;
        hipL = hipR = -0.25; kneeL = kneeR = 0.45;
        by -= 0.15;
      } else if (a === 'charge') {
        if (!p.run) {
          lean = -0.25 * p.w; la = ra = 0.6 * p.w; le = re = -1.2 * p.w;
          hipL = -0.6 * p.w; kneeL = 0.9 * p.w; by -= 0.3 * p.w;
          hx = 0.3 * p.w; jawO = 0.3 * p.w;
          roll = Math.sin(t * 25) * 0.03 * p.w;
        } else {
          la = -s * 1.1; ra = s * 1.1; le = re = -1.4; hx = -0.3; jawO = 0.5;
        }
      } else if (a === 'summon') {
        la = ra = J(p, la, -2.9, -1.2); lz = J(p, lz, -0.6, -1.0); rz = J(p, rz, 0.6, 1.0);
        le = re = J(p, le, -0.3, -0.2); hx = J(p, hx, -0.45, -0.1); jawO = J(p, jawO, 0.6, 0.8);
      } else if (a === 'roar' || a === 'rage' || a === 'rise') {
        // 🦍 搥心口（左右左右）+ 仰頭吼
        const beat = Math.sin(t * 16);
        lean = 0.3 * p.inh - 0.25 * p.out;
        hx = 0.35 * p.inh - 0.5 * p.out;
        jawO = 0.05 + 0.85 * p.out;
        by += -0.4 * p.inh + 0.2 * p.out;
        hipL = hipR = -0.35 * p.inh; kneeL = kneeR = 0.6 * p.inh;
        la = -0.5 * p.inh - (1.25 + Math.max(0, beat) * 0.4) * p.out;
        ra = -0.5 * p.inh - (1.25 + Math.max(0, -beat) * 0.4) * p.out;
        le = re = -0.6 * p.inh - 1.7 * p.out;
        lz = -0.1 + 0.25 * p.out; rz = 0.1 - 0.25 * p.out;
        visor = 1 + p.out * 0.8;
      } else if (a === 'stagger') {
        lean = -0.35 * p.st; roll = Math.sin(t * 8) * 0.15 * p.st;
        la = -1.2 + Math.sin(t * 13) * 0.6 * p.st; ra = -1.0 + Math.sin(t * 11 + 2) * 0.6 * p.st;
        hx = -0.35 * p.st; jawO = 0.4 * p.st;
        visor = Math.sin(t * 40) > 0 ? 1.4 : 0.3;
        hipL = -0.4 * p.st; kneeL = 0.6 * p.st;
      }
      if (p.die >= 0) {
        // 💥 輸咗：火花、跪低、頭垂低、面罩閃閃下 → 撐開就爆
        lean = -0.35 * D.recoil + 0.35 * D.slump - 0.3 * D.burst;
        by = body0 - 1.1 * D.slump + 0.3 * D.burst;
        hipL = hipR = -1.0 * D.slump + 0.6 * D.burst; kneeL = kneeR = 1.6 * D.slump - 0.8 * D.burst;
        hx = -0.4 * D.recoil + 0.55 * D.slump - 0.6 * D.burst;
        la = ra = 0.2 * D.slump - 1.2 * D.burst; lz = -0.2 - 1.1 * D.burst; rz = 0.2 + 1.1 * D.burst;
        le = re = -0.2;
        jawO = 0.5 * D.slump + 0.4 * D.burst;
        roll = Math.sin(t * 31) * 0.04 * D.shake;
        visor = Math.sin(t * 23) > 0.2 ? 1.5 : 0.2;
      }
      lean -= p.hurt * 0.22;
      hx -= p.hurt * 0.3;
      body.position.y = by;
      body.rotation.set(lean, yaw, roll);
      body.scale.set(1, 1 + Math.sin(t * 2) * 0.012, 1);
      R.hipL.rotation.x = hipL; R.hipR.rotation.x = hipR;
      R.kneeL.rotation.x = kneeL; R.kneeR.rotation.x = kneeR;
      R.armL.rotation.set(la, 0, lz);
      R.armR.rotation.set(ra, 0, rz);
      R.elL.rotation.x = le; R.elR.rotation.x = re;
      R.podL.rotation.x = podL; R.podR.rotation.x = podR;
      R.head.rotation.set(hx, a === 'beam' ? 0 : hy, 0);
      R.jaw.rotation.x = jawO;
      R.visor.scale.set(1.5, 0.22 * (visor + (p.rage ? Math.sin(t * 12) * 0.25 : 0)), 0.1);
      // 毒罐泡泡
      R.bubbles.forEach((b, i) => {
        const q = (t * (0.5 + (i % 3) * 0.15) + i * 0.37) % 1;
        b.position.y = 1.0 + q * 2.0;
        b.scale.setScalar(0.06 + 0.06 * Math.sin(q * PI));
      });
      // Dr Toxin：揸機；嬲 = 搥艙；笑
      R.pilot.armR.rotation.x = -0.8 + Math.sin(t * 6) * 0.25;
      R.pilot.armL.rotation.x = p.rage ? -1.3 + Math.sin(t * 14) * 0.6 : -0.6 + Math.sin(t * 3) * 0.15;
      R.pilot.g.rotation.y = Math.sin(t * 0.7) * 0.3;
      R.pilot.head.rotation.x = -0.15 + Math.abs(Math.sin(t * (p.rage ? 12 : 5))) * 0.18;
      smoke.update(dt, 0.3 + m * 0.5 + p.rage * 0.4, p.rage); // 🧱 煙囪煙
      // 顏色：綠 → 橙紅警報；天線燈閃
      const gk = 2.2 + p.warn * 1.5 + Math.sin(t * 4) * 0.2 + (p.die >= 0 ? D.burst * 2 : 0);
      setGlow(tox, 0x76ff03, 0xff6d00, p.rage, gk);
      setGlow(toxDim, 0x76ff03, 0xff3d00, p.rage, 1.1 + p.warn * 0.6);
      const blink = Math.sin(t * (p.rage ? 14 : 4)) > 0 ? 3.2 : 0.4;
      setGlow(beacon, 0x76ff03, 0xff1744, p.rage, blink);
    },
  };
}

// =====================================================================================
// ⛰️ TITAN PEAKS（v2）：花崗岩巨人。層層石板、心口／手／腳發光礦脈（嬲咗變岩漿紅）、雪山膊頭 + 背脊、背後長礦石水晶、
//    青苔、金皇冠 + 紅寶石、方塊鬍鬚跟下巴郁（開口見到入面發光）、金護腕、石拳。招式：大拳、跳起震地、踩地震波、擲大石、落石雨
// =====================================================================================
function buildTitanBoss() {
  const g = new THREE.Group();
  const gran = sm(0xaeb5c0, { roughness: 0.95, flatShading: true, emissive: 0x22262e });
  const granD = sm(0x858d9a, { roughness: 0.95, flatShading: true, emissive: 0x181b22 });
  const granL = sm(0xccd2da, { roughness: 0.95, flatShading: true, emissive: 0x262a32 });
  const gold = sm(0xffc107, { roughness: 0.3, metalness: 0.7, emissive: 0x6d4c00, emissiveIntensity: 0.5 });
  const snow = sm(0xf4f8ff, { roughness: 0.9, flatShading: true });
  const moss = sm(0x5b7f3a, { roughness: 1 });
  const vein = ownGlow(0xffab00, 2.6);
  const gem = ownGlow(0xff1744, 2);
  const R = {};
  // 腳：髀 → 膝 → 腳掌
  for (const s of [-1, 1]) {
    const hip = pv(g, s * 1.2, 3.0, 0);
    bx(hip, 1.6, 1.6, 1.6, gran, 0, -0.6, 0);
    bx(hip, 1.66, 0.5, 1.2, granL, 0, -0.2, 0.25, 0.1);
    rod(hip, [s * 0.3, -0.2, 0.82], [-s * 0.1, -1.1, 0.82], 0.1, vein);
    const knee = pv(hip, 0, -1.4, 0);
    bx(knee, 1.4, 1.1, 1.4, granD, 0, -0.45, 0);
    bx(knee, 1.0, 0.7, 0.3, gran, 0, 0.0, 0.7); // 膝頭石
    bx(knee, 1.5, 0.2, 1.5, gold, 0, -0.2, 0);
    bx(knee, 1.9, 0.6, 2.2, gran, 0, -1.3, 0.2);
    for (let k = 0; k < 3; k++) bx(knee, 0.45, 0.4, 0.45, granD, -0.6 + k * 0.6, -1.35, 1.25);
    P(knee, ICO0, moss, s * 0.6, -1.0, -0.5, 0.25, 0.15, 0.25);
    R[s < 0 ? 'hipL' : 'hipR'] = hip;
    R[s < 0 ? 'kneeL' : 'kneeR'] = knee;
  }
  const body = pv(g, 0, 3.0, 0);
  R.body = body;
  bx(body, 4.0, 3.2, 2.6, gran, 0, 1.8, 0);
  bx(body, 3.4, 1.2, 2.2, granD, 0, 0.3, 0);
  for (const s of [-1, 1]) bx(body, 1.75, 1.15, 0.35, granL, s * 0.92, 2.55, 1.3, -0.08, s * 0.08); // 心口石板
  for (let k = 0; k < 3; k++) bx(body, 1.3 - k * 0.1, 0.42, 0.3, granD, 0, 1.55 - k * 0.48, 1.28); // 腹石
  bx(body, 4.2, 0.4, 2.8, gold, 0, 0.6, 0);
  P(body, OCTA, gem, 0, 0.6, 1.45, 0.35, 0.35, 0.15);
  // 心口礦脈裂紋
  crack(body, [[-1.5, 3.1, 1.47], [-0.9, 2.5, 1.47], [-0.2, 1.8, 1.45], [0.5, 2.4, 1.47], [1.1, 1.6, 1.45], [1.6, 2.2, 1.45]], 0.13, vein);
  crack(body, [[-0.2, 1.8, 1.45], [-0.4, 1.0, 1.45]], 0.1, vein);
  crack(body, [[-1.9, 2.7, 0.4], [-2.02, 1.8, -0.2], [-1.95, 1.0, 0.3]], 0.1, vein);
  crack(body, [[1.9, 2.9, -0.3], [2.02, 2.0, 0.2]], 0.1, vein);
  // 膊頭 + 背脊 = 雪山；背後長礦石水晶 + 青苔
  for (const s of [-1, 1]) {
    P(body, CONE4, granD, s * 1.9, 3.8, -0.2, 1.3, 2.2, 1.3);
    P(body, CONE4, snow, s * 1.9, 4.55, -0.2, 0.62, 0.8, 0.62);
    P(body, ICO0, moss, s * 1.5, 3.25, 0.9, 0.35, 0.2, 0.3);
  }
  P(body, CONE4, gran, 0, 4.4, -1.2, 1.7, 3.2, 1.4);
  P(body, CONE4, snow, 0, 5.5, -1.2, 0.8, 1.0, 0.66);
  P(body, CONE4, granD, -1.0, 4.0, -1.4, 1.1, 2.0, 1.0);
  P(body, CONE4, granD, 1.0, 4.1, -1.4, 1.1, 2.2, 1.0);
  for (const [x, y, z, h, rz] of [[-0.8, 2.6, -1.4, 1.3, 0.5], [0.7, 2.2, -1.45, 1.0, -0.4], [0.1, 1.4, -1.4, 0.9, 0.1], [-1.4, 1.5, -1.3, 0.8, 0.7]]) {
    P(body, OCTA, vein, x, y, z - 0.25, 0.2, h * 0.6, 0.2, -0.5, 0, rz);
  }
  // 頭
  const head = pv(body, 0, 3.7, 0.4);
  R.head = head;
  bx(head, 2.0, 2.0, 1.8, gran, 0, 0.6, 0);
  for (const s of [-1, 1]) bx(head, 1.1, 0.4, 0.5, granD, s * 0.5, 1.12, 0.85, 0, 0, -s * 0.18); // 嬲眉骨
  bx(head, 0.4, 0.6, 0.4, granL, 0, 0.55, 1.0);
  for (const s of [-1, 1]) R[s < 0 ? 'eyeL' : 'eyeR'] = keep(bx(head, 0.45, 0.2, 0.1, vein, s * 0.5, 0.85, 0.93));
  bx(head, 1.2, 0.2, 0.06, vein, 0, -0.05, 0.92); // 口入面
  // 下巴 + 鬍鬚（一齊郁）
  const jaw = pv(head, 0, 0.0, 0.3);
  R.jaw = jaw;
  bx(jaw, 2.0, 0.6, 0.8, granD, 0, -0.35, 0.3);
  bx(jaw, 1.4, 0.6, 0.7, granD, 0, -0.9, 0.35);
  bx(jaw, 0.8, 0.5, 0.6, granD, 0, -1.4, 0.4);
  bx(jaw, 1.5, 0.14, 0.72, gold, 0, -0.65, 0.36);
  bx(jaw, 0.9, 0.14, 0.62, gold, 0, -1.2, 0.41);
  for (let k = 0; k < 4; k++) P(jaw, CONE4, granL, -0.45 + k * 0.3, -0.02, 0.62, 0.08, 0.18, 0.08);
  // 皇冠
  bx(head, 2.2, 0.4, 2.0, gold, 0, 1.75, 0);
  for (let k = 0; k < 5; k++) P(head, CONE4, gold, -0.8 + k * 0.4, 2.15 + (k === 2 ? 0.25 : 0), 0.8, 0.2, k === 2 ? 0.9 : 0.55, 0.2);
  for (let k = 0; k < 4; k++) P(head, CONE4, gold, k < 2 ? -0.95 : 0.95, 2.1, -0.5 + (k % 2) * 0.8, 0.18, 0.5, 0.18);
  P(head, OCTA, gem, 0, 1.75, 1.03, 0.22, 0.22, 0.1);
  // 手：膊頭 → 手肘 → 石拳（右手擲石時揸住大石）
  for (const s of [-1, 1]) {
    const a = pv(body, s * 2.6, 2.8, 0);
    bx(a, 1.6, 1.4, 1.6, granD, 0, 0.1, 0);
    bx(a, 1.7, 0.22, 1.7, snow, 0, 0.86, 0);
    P(a, CONE4, granD, 0, 1.3, -0.1, 0.75, 0.9, 0.7);
    P(a, CONE4, snow, 0, 1.55, -0.1, 0.42, 0.45, 0.4);
    bx(a, 1.2, 1.7, 1.2, gran, 0, -1.0, 0);
    rod(a, [s * 0.62, -0.3, 0.2], [s * 0.62, -1.6, -0.2], 0.1, vein);
    const el = pv(a, 0, -1.8, 0);
    bx(el, 1.0, 1.2, 1.0, granD, 0, -0.5, 0.05);
    bx(el, 1.15, 0.5, 1.15, gold, 0, -0.45, 0.05);
    bx(el, 1.6, 1.4, 1.6, gran, 0, -1.7, 0.2);
    for (let k = 0; k < 3; k++) bx(el, 0.45, 0.4, 0.35, granL, -0.5 + k * 0.5, -1.6, 1.05);
    for (let k = 0; k < 2; k++) rod(el, [-0.5 + k, -1.4, 1.02], [-0.5 + k, -2.1, 1.02], 0.14, vein);
    R[s < 0 ? 'armL' : 'armR'] = a;
    R[s < 0 ? 'elL' : 'elR'] = el;
  }
  const rock = pv(R.elR, 0, -2.6, 0.6);
  R.rock = rock;
  P(rock, DODE, granD, 0, 0, 0, 1.15);
  P(rock, OCTA, vein, 0.5, 0.4, 0.6, 0.15, 0.35, 0.15);
  P(rock, CONE4, snow, 0, 0.85, 0, 0.6, 0.4, 0.6);
  // 🧱 v3 細節：背脊雪山上嘅方塊松樹、金腰帶鉚釘、心口發光符文、石縫青苔、膝頭冰柱
  const pine = sm(0x2e5d34, { roughness: 1 });
  const pine2 = sm(0x3f7a42, { roughness: 1 });
  const trunk = sm(0x5d4037, { roughness: 1 });
  const tree = (p, x, y, z, k) => {
    bx(p, 0.14 * k, 0.4 * k, 0.14 * k, trunk, x, y + 0.2 * k, z);
    for (let i = 0; i < 3; i++) bx(p, (0.8 - i * 0.22) * k, 0.3 * k, (0.8 - i * 0.22) * k, i % 2 ? pine2 : pine, x, y + (0.5 + i * 0.28) * k, z);
    bx(p, 0.3 * k, 0.12 * k, 0.3 * k, snow, x, y + 1.36 * k, z);
  };
  for (const [x, y, z, k] of [[-1.45, 3.55, -0.95, 0.9], [-0.55, 4.1, -1.6, 0.7], [1.55, 3.6, -0.9, 0.8], [0.6, 4.5, -1.9, 0.6], [-1.85, 3.0, 0.5, 0.55]]) tree(body, x, y, z, k);
  rivetRow(body, granD, -1.8, 1.8, 0.6, 1.42, 9, 0.12);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) bx(body, 0.18, 0.06, 0.04, vein, s * (0.6 + k * 0.25), 2.75 - k * 0.22, 1.5 + k * 0.01);
    bx(body, 0.06, 0.4, 0.04, vein, s * 1.35, 2.55, 1.5);
    bx(body, 0.5, 0.18, 0.4, moss, s * 1.7, 0.95, 1.2);
    bx(body, 0.4, 0.2, 0.3, snow, s * 0.9, 3.42, 1.1);
  }
  for (const k of [R.kneeL, R.kneeR]) for (let i = 0; i < 3; i++) P(k, CONE4, snow, -0.4 + i * 0.4, -0.42, 0.88, 0.14, 0.4 + (i % 2) * 0.2, 0.14, PI);
  skin(g, (m) => (m === gold ? metalTex() : m === snow ? snowTex() : m === moss || m === pine || m === pine2 || m === trunk ? furEdgeTex() : stoneTex()));
  blockify(g);
  mergeStatic(g);
  const body0 = body.position.y;
  let walk = 0;
  return {
    g, height: 9.2, rig: R, name: 'titan', muzzle: rock,
    animate(t, dt, A) {
      const p = poseOf(A);
      const D = dieCurve(p.die);
      const a = p.atk;
      const tw = Math.sin(t * 38);
      walk += dt * (3.4 * p.mv + 7 * p.run);
      const m = Math.max(p.mv, p.run);
      const s = Math.sin(walk);
      // 好重：落腳嗰下成個沉落去
      let by = body0 + Math.sin(t * 1.4) * 0.06 - Math.abs(Math.cos(walk)) * 0.3 * m + 0.15 * m;
      let lean = 0.08 * m + p.run * 0.35, yaw = s * 0.06 * m, roll = s * 0.06 * m;
      let hipL = s * 0.5 * m, hipR = -s * 0.5 * m;
      let kneeL = Math.max(0, Math.sin(walk + PI / 2)) * 0.8 * m, kneeR = Math.max(0, -Math.sin(walk + PI / 2)) * 0.8 * m;
      let la = -s * 0.4 * m, ra = s * 0.4 * m, lz = -0.1, rz = 0.1, le = -0.25 - 0.25 * m, re = -0.25 - 0.25 * m;
      let hx = Math.sin(t * 0.7) * 0.04, hy = Math.sin(t * 0.4) * 0.15, jawO = 0.03, rockS = 0;
      if (a === 'swipe') {
        // 大拳：右手拉後 → 一拳轟出
        yaw = J(p, 0, -0.6, 0.6);
        ra = J(p, ra, -0.6, -1.65); rz = J(p, rz, 1.2, -0.25); re = J(p, re, -1.6, -0.1);
        la = J(p, la, -1.2, 0.3); lz = J(p, lz, -0.4, -0.2); le = J(p, le, -1.3, -0.4);
        lean = J(p, lean, -0.15, 0.35);
        by += J(p, 0, -0.15, -0.35);
        hipL = J(p, hipL, 0, -0.5); kneeL = J(p, kneeL, 0, 0.5);
        jawO = J(p, jawO, 0.15, 0.4);
      } else if (a === 'slam' || a === 'rain' || a === 'summon') {
        la = ra = J(p, la, -3.0, -0.5); le = re = J(p, le, -0.6, 0);
        lz = J(p, lz, -0.2, -0.05); rz = J(p, rz, 0.2, 0.05);
        lean = J(p, 0, -0.28, 0.5);
        by += J(p, 0, 0.25, -0.9);
        hipL = hipR = J(p, 0, -0.1, -0.7); kneeL = kneeR = J(p, 0, 0.2, 1.2);
        hx = J(p, hx, -0.4, 0.25); jawO = J(p, jawO, 0.5, 0.6);
        if (p.w > 0.9) { la += tw * 0.04; ra -= tw * 0.04; }
      } else if (a === 'rings') {
        // 🦶 擡腳 → 踩地
        hipR = J(p, hipR, -1.35, 0.05); kneeR = J(p, kneeR, 1.5, 0.05);
        hipL = J(p, hipL, 0, -0.25); kneeL = J(p, kneeL, 0.1, 0.45);
        roll = J(p, 0, -0.12, 0.05);
        lean = J(p, 0, -0.18, 0.25);
        by += J(p, 0, 0.15, -0.45);
        la = J(p, la, -1.1, -0.2); lz = J(p, lz, -0.9, -0.3); ra = J(p, ra, -1.1, -0.2); rz = J(p, rz, 0.9, 0.3);
        jawO = J(p, jawO, 0.2, 0.55);
      } else if (a === 'volley') {
        // 🪨 由地執大石 → 高手擲
        rockS = p.s > 0.3 ? 0 : Math.max(p.w, 0.0001);
        ra = J(p, ra, -3.15, -0.95); re = J(p, re, -0.5, -0.1); rz = J(p, rz, 0.3, 0);
        la = J(p, la, -1.4, 0.4); lz = J(p, lz, -0.5, -0.2);
        yaw = J(p, 0, -0.55, 0.5);
        lean = J(p, 0, -0.25, 0.35);
        hipL = J(p, hipL, 0, -0.45); kneeL = J(p, kneeL, 0, 0.45);
      } else if (a === 'charge') {
        if (!p.run) {
          lean = 0.35 * p.w; la = ra = 0.5 * p.w; le = re = -1.5 * p.w; by -= 0.4 * p.w;
          hipL = hipR = -0.4 * p.w; kneeL = kneeR = 0.7 * p.w; hx = -0.3 * p.w;
          yaw = Math.sin(t * 26) * 0.04 * p.w;
        } else {
          la = -s * 1.0; ra = s * 1.0; le = re = -1.3; hx = -0.3; jawO = 0.3;
        }
      } else if (a === 'beam') {
        la = ra = -1.5 * Math.max(p.w, A.beam ? 1 : 0); le = re = -0.3;
      } else if (a === 'roar' || a === 'rage' || a === 'rise') {
        // 💪 吸氣縮埋 → 雙手屈起（大隻佬 pose）仰頭吼
        lean = 0.35 * p.inh - 0.25 * p.out;
        by += -0.45 * p.inh + 0.25 * p.out;
        hipL = hipR = -0.4 * p.inh; kneeL = kneeR = 0.7 * p.inh;
        la = ra = -0.6 * p.inh - 0.2 * p.out;
        lz = -0.1 + 0.25 * p.inh - 1.35 * p.out; rz = 0.1 - 0.25 * p.inh + 1.35 * p.out;
        le = re = -0.6 * p.inh - 1.9 * p.out;
        hx = 0.4 * p.inh - 0.55 * p.out;
        jawO = 0.03 + 0.7 * p.out;
        by += tw * 0.03 * p.out;
      } else if (a === 'stagger') {
        lean = -0.35 * p.st; roll = Math.sin(t * 6) * 0.12 * p.st;
        hipL = -0.5 * p.st; kneeL = 0.7 * p.st;
        la = -1.0 + Math.sin(t * 9) * 0.5 * p.st; ra = -0.8 + Math.sin(t * 8 + 2) * 0.5 * p.st;
        hx = -0.35 * p.st; jawO = 0.35 * p.st;
      }
      if (p.die >= 0) {
        // 💥 輸咗：彈後 → 跪低（一隻膝頭）→ 礦脈發白光、撐開就碎
        lean = -0.35 * D.recoil + 0.4 * D.slump - 0.3 * D.burst;
        by = body0 - 1.3 * D.slump + 0.3 * D.burst;
        hipL = -1.4 * D.slump + 0.5 * D.burst; kneeL = 1.5 * D.slump - 0.5 * D.burst;
        hipR = -0.5 * D.slump; kneeR = 2.0 * D.slump - 0.8 * D.burst;
        hx = -0.4 * D.recoil + 0.6 * D.slump - 0.6 * D.burst;
        la = ra = 0.25 * D.slump - 1.0 * D.burst; lz = -0.2 - 1.2 * D.burst; rz = 0.2 + 1.2 * D.burst;
        le = re = -0.2 - 0.6 * D.burst;
        jawO = 0.3 * D.slump + 0.6 * D.burst;
        roll = Math.sin(t * 31) * 0.035 * D.shake;
      }
      lean -= p.hurt * 0.2;
      hx -= p.hurt * 0.28;
      body.position.y = by;
      body.rotation.set(lean, yaw, roll);
      body.scale.set(1 + Math.sin(t * 1.4) * 0.01, 1 + Math.sin(t * 1.4) * 0.015, 1);
      R.hipL.rotation.x = hipL; R.hipR.rotation.x = hipR;
      R.kneeL.rotation.x = kneeL; R.kneeR.rotation.x = kneeR;
      R.armL.rotation.set(la, 0, lz);
      R.armR.rotation.set(ra, 0, rz);
      R.elL.rotation.x = le; R.elR.rotation.x = re;
      R.head.rotation.set(hx, hy, 0);
      R.jaw.rotation.x = jawO;
      R.rock.scale.setScalar(Math.max(0.001, rockS));
      R.rock.visible = rockS > 0.02;
      const e = 1 + p.rage * 0.4 + p.warn * 0.4 + (p.rage ? Math.sin(t * 10) * 0.2 : 0);
      R.eyeL.scale.set(0.45, 0.2 * e, 0.1);
      R.eyeR.scale.set(0.45, 0.2 * e, 0.1);
      const vk = 2.2 + p.warn * 1.6 + p.rage * 0.6 + Math.sin(t * 3) * 0.25 + (p.die >= 0 ? D.burst * 2.5 : 0);
      setGlow(vein, 0xffab00, 0xff3d00, p.rage, vk);
      if (p.die >= 0) vein.color.lerp(new THREE.Color(3, 3, 3), D.burst * 0.5);
      setGlow(gem, 0xff1744, 0xff1744, 0, 1.8 + p.rage * 1.2);
    },
  };
}

// =====================================================================================
// 👑 THE AURORA KING（v2）：飄住嘅冰王。兩層冰晶長袍、層層冰甲 + 銀邊、頸甲、三層膊甲、冰手套、冰柱長鬍、
//    極光皇冠（會變高）、極光披風、權杖 + 極光球、右手魔法球、圍住飄嘅極光絲帶 + 冰晶。嬲咗：綠 → 紫紅極光
// =====================================================================================
function buildAuroraKing() {
  const g = new THREE.Group();
  const armour = sm(0xcfe8ff, { roughness: 0.2, metalness: 0.5, emissive: 0x1a3a66, emissiveIntensity: 0.3 });
  const armour2 = sm(0x9cc4ee, { roughness: 0.25, metalness: 0.55, emissive: 0x16305a, emissiveIntensity: 0.3 });
  const deep = sm(0x2c3f7a, { roughness: 0.4, metalness: 0.3, emissive: 0x1a2c66, emissiveIntensity: 0.7 });
  const ice = ICEM();
  const silver = sm(0xeceff1, { roughness: 0.25, metalness: 0.8 });
  const auA = ownGlow(0x69f0ae, 2.6); // 主極光色
  const auB = ownGlow(0xb388ff, 2.6); // 副極光色
  const cyan = ownGlow(0x18ffff, 2.8);
  const R = { cape: [], ribbons: [], capeM: [] };
  const hover = pv(g, 0, 1.3, 0);
  R.hover = hover;
  // 長袍下擺（兩層冰晶尖，冇腳）
  const robe = pv(hover, 0, 0, 0);
  R.robe = robe;
  P(robe, CONE4, deep, 0, 1.2, 0, 1.5, 2.6, 1.3, PI);
  P(robe, CONE4, armour2, 0, 1.75, 0, 1.25, 1.4, 1.1, PI);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * PI * 2;
    P(robe, CONE4, ice, Math.cos(a) * 0.95, -0.15 - (k % 2) * 0.25, Math.sin(a) * 0.85, 0.2, 1.1 + (k % 2) * 0.5, 0.2, PI);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 + 0.3;
    bx(robe, 0.08, 1.2, 0.05, k % 2 ? auA : auB, Math.cos(a) * 0.95, 1.3, Math.sin(a) * 0.85, 0, -a, 0.2);
  }
  const body = pv(hover, 0, 2.4, 0);
  R.body = body;
  bx(body, 2.0, 2.1, 1.3, armour, 0, 0.8, 0);
  bx(body, 1.7, 1.0, 0.25, armour2, 0, 1.25, 0.62, -0.1); // 胸甲
  bx(body, 1.75, 0.08, 0.3, silver, 0, 1.78, 0.62);
  bx(body, 2.1, 0.3, 1.4, silver, 0, -0.1, 0);
  for (let k = 0; k < 5; k++) bx(body, 0.3, 0.45, 0.1, k % 2 ? armour2 : silver, -0.8 + k * 0.4, -0.4, 0.66); // 腰甲片
  bx(body, 0.5, 1.8, 0.1, deep, 0, 0.6, 0.67);
  P(body, OCTA, cyan, 0, 1.2, 0.8, 0.3, 0.42, 0.14);
  for (let k = 0; k < 4; k++) bx(body, 0.12, 0.12, 0.1, k % 2 ? auA : auB, -0.65 + k * 0.43, 0.2, 0.68);
  bx(body, 1.4, 0.4, 1.2, silver, 0, 2.0, 0); // 頸甲
  for (const s of [-1, 1]) { // 三層膊甲 + 尖
    for (let q = 0; q < 3; q++) bx(body, 1.0 - q * 0.12, 0.22, 1.25 - q * 0.1, q % 2 ? silver : armour, s * (1.25 + q * 0.06), 1.9 - q * 0.22, 0, 0, 0, s * (0.15 + q * 0.12));
    for (let k = 0; k < 3; k++) P(body, CONE4, ice, s * (1.2 + k * 0.18), 2.3, -0.35 + k * 0.35, 0.13, 0.8 - k * 0.12, 0.13, 0, 0, -s * 0.4);
    P(body, OCTA, auA, s * 1.3, 1.95, 0.64, 0.12, 0.16, 0.06);
  }
  // 頭：冰面 + 青光眼 + 冰柱長鬍 + 極光皇冠
  const head = pv(body, 0, 2.2, 0.05);
  R.head = head;
  bx(head, 1.05, 1.05, 1.0, sm(0xd9ecff, { roughness: 0.4 }), 0, 0.45, 0);
  bx(head, 1.15, 0.25, 0.4, armour2, 0, 0.85, 0.4); // 額甲
  for (const s of [-1, 1]) {
    R[s < 0 ? 'eyeL' : 'eyeR'] = keep(bx(head, 0.26, 0.1, 0.06, cyan, s * 0.24, 0.55, 0.52));
    bx(head, 0.32, 0.07, 0.07, deep, s * 0.24, 0.66, 0.52, 0, 0, s * 0.3); // 冷眉
  }
  for (let k = 0; k < 7; k++) P(head, CONE4, ice, -0.42 + k * 0.14, -0.25 - (k % 3) * 0.12, 0.45, 0.07, 0.8 + (k % 3) * 0.25, 0.07, PI);
  const crown = pv(head, 0, 1.0, 0);
  R.crown = crown;
  P(crown, CYL6, silver, 0, 0, 0, 0.62, 0.22, 0.62);
  P(crown, CYL6, auB, 0, -0.08, 0, 0.64, 0.06, 0.64);
  const spikes = pv(crown, 0, 0.1, 0);
  R.spikes = spikes;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2 + PI / 2;
    const h = k === 0 ? 1.6 : 0.7 + (k % 2) * 0.45;
    P(spikes, CONE4, k % 2 ? auB : auA, Math.cos(a) * 0.5, h / 2, Math.sin(a) * 0.5, 0.12, h, 0.12);
  }
  // 極光披風（一節節，自己物料：綠 → 紫）
  let seg = pv(body, 0, 1.75, -0.7);
  const capeCols = [0x2e7d5a, 0x26a69a, 0x00838f, 0x3949ab, 0x5e35b1, 0x7b1fa2];
  for (let i = 0; i < 6; i++) {
    const sp = pv(seg, 0, i ? -0.55 : 0, 0);
    const cm = new THREE.MeshStandardMaterial({ color: capeCols[i], emissive: capeCols[i], emissiveIntensity: 0.7, roughness: 0.6, side: THREE.DoubleSide });
    cm.userData.c0 = capeCols[i];
    R.capeM.push(cm);
    bx(sp, 2.2 + i * 0.12, 0.56, 0.08, cm, 0, -0.28, 0);
    bx(sp, 2.25 + i * 0.12, 0.06, 0.1, i % 2 ? auA : auB, 0, -0.55, 0);
    R.cape.push(sp);
    seg = sp;
  }
  // 手：膊頭 → 手肘 → 冰手套
  for (const s of [-1, 1]) {
    const a = pv(body, s * 1.3, 1.5, 0);
    bx(a, 0.55, 0.8, 0.55, armour, 0, -0.35, 0);
    const el = pv(a, 0, -0.75, 0);
    bx(el, 0.5, 0.65, 0.5, armour2, 0, -0.3, 0);
    bx(el, 0.62, 0.3, 0.62, silver, 0, -0.55, 0);
    bx(el, 0.5, 0.5, 0.5, sm(0xd9ecff), 0, -0.85, 0.05);
    for (let k = 0; k < 2; k++) P(el, CONE4, ice, s * 0.3, -0.45 - k * 0.2, 0, 0.06, 0.25, 0.06, 0, 0, -s * PI / 2);
    R[s < 0 ? 'armL' : 'armR'] = a;
    R[s < 0 ? 'elL' : 'elR'] = el;
  }
  // 權杖（左手）
  const staff = pv(R.elL, 0, -0.85, 0.15);
  P(staff, CYL, silver, 0, 0.5, 0, 0.08, 4.2, 0.08);
  P(staff, CYL, auB, 0, 1.4, 0, 0.1, 0.12, 0.1);
  P(staff, OCTA, ice, 0, 2.8, 0, 0.32, 0.5, 0.32);
  R.orb = keep(P(staff, ICO, auA, 0, 3.3, 0, 0.36));
  for (let k = 0; k < 4; k++) P(staff, CONE4, ice, Math.cos(k * PI / 2) * 0.3, 3.2, Math.sin(k * PI / 2) * 0.3, 0.07, 0.7, 0.07);
    R.staff = staff;
  // 右手魔法球（施法先見）
  const magic = pv(R.elR, 0, -1.25, 0.15);
  R.magic = magic;
  keep(P(magic, ICO, cyan, 0, 0, 0, 0.4));
  // 極光絲帶 + 冰晶（圍住佢飄）
  const rib = pv(g, 0, 4, 0);
  R.rib = rib;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * PI * 2;
    const mm = k % 3 === 0 ? auB : k % 3 === 1 ? auA : cyan;
    R.ribbons.push(keep(k % 2 ? bx(rib, 0.55, 0.1, 0.06, mm, Math.cos(a) * 3, Math.sin(a * 2) * 0.4, Math.sin(a) * 3, 0, -a, 0) : P(rib, OCTA, ice, Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2, 0.18, 0.4, 0.18)));
  }
  // 🧱 v3 細節：長袍銀邊 + 寶石、心口雪花徽章、腰帶、膊甲鉚釘、冰柱下擺
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2;
    bx(robe, 0.7, 0.14, 0.12, silver, Math.cos(a) * 1.2, 2.25, Math.sin(a) * 1.05, 0, -a + PI / 2, 0);
    bx(robe, 0.14, 0.14, 0.06, k % 2 ? auA : auB, Math.cos(a) * 1.22, 2.25, Math.sin(a) * 1.08, 0, -a + PI / 2, 0);
  }
  bx(body, 0.5, 0.08, 0.05, cyan, 0, 1.2, 0.97);
  bx(body, 0.08, 0.5, 0.05, cyan, 0, 1.2, 0.97);
  for (const s of [-1, 1]) {
    bx(body, 0.22, 0.06, 0.05, auA, s * 0.2, 1.38, 0.96, 0, 0, s * 0.8);
    bx(body, 0.22, 0.06, 0.05, auA, s * 0.2, 1.02, 0.96, 0, 0, -s * 0.8);
    rivetRow(body, silver, s * 1.0, s * 1.5, 1.92, 0.64, 3, 0.07);
    for (let k = 0; k < 3; k++) bx(body, 0.06, 0.06, 0.04, silver, s * (0.62 + k * 0.08), 0.5 - k * 0.35, 0.69);
  }
  bx(body, 2.15, 0.12, 1.45, deep, 0, 0.12, 0);
  bx(body, 0.3, 0.3, 0.08, silver, 0, -0.1, 0.72);
  bx(body, 0.16, 0.16, 0.06, auB, 0, -0.1, 0.77);
  for (let k = 0; k < 6; k++) bx(head, 0.1, 0.1, 0.05, k % 2 ? auA : silver, -0.5 + k * 0.2, 0.85, 0.62);
  R.capeM.forEach((m) => { m.map = robeTex(); });
  skin(g, (m) => (m === silver ? metalTex() : m === deep ? robeTex() : iceTex()), new Set(R.capeM));
  blockify(g);
  mergeStatic(g);
  let spin = 0;
  return {
    g, height: 7.8, rig: R, name: 'aurora', muzzle: magic,
    animate(t, dt, A) {
      const p = poseOf(A);
      const D = dieCurve(p.die);
      const a = p.atk;
      const tw = Math.sin(t * 38);
      let hy = 1.3 + Math.sin(t * 1.5) * 0.25, lean = p.mv * 0.15 + p.run * 0.5, yaw = 0, roll = Math.sin(t * 0.8) * 0.04;
      let hx = 0.05 + Math.sin(t * 0.8) * 0.04, hyaw = Math.sin(t * 0.45) * 0.2;
      // 左手揸杖、右手輕輕郁
      let la = -0.5 + Math.sin(t * 1.1) * 0.08, lz = -0.15, le = -0.5;
      let ra = -0.2 + Math.sin(t * 1.3) * 0.08, rz = 0.2, re = -0.4 + Math.sin(t * 1.7) * 0.1;
      let sw = 0.15, magicS = 0, orbK = 1, crownK = 1 + p.rage * 0.4, spinY = 0;
      if (a === 'swipe') {
        // 權杖大橫掃
        yaw = J(p, 0, 0.7, -0.8);
        la = J(p, la, -1.4, -1.3); lz = J(p, lz, -1.3, 0.7); le = J(p, le, -1.2, -0.1);
        sw = J(p, sw, -0.55, 1.45);
        ra = J(p, ra, -0.6, 0.2); rz = J(p, rz, 0.5, 0.3);
        lean = J(p, lean, -0.1, 0.3);
        orbK = 1 + p.w * 0.6;
      } else if (a === 'volley') {
        // 右手收埋胸前儲力 → 推出
        ra = J(p, ra, -0.5, -1.6); re = J(p, re, -1.9, -0.05); rz = J(p, rz, -0.3, 0.05);
        yaw = J(p, 0, 0.4, -0.3);
        lean = J(p, lean, -0.15, 0.25);
        magicS = Math.max(p.w, p.s);
        hx = J(p, hx, -0.1, 0.12);
      } else if (a === 'beam') {
        // 雙手揸杖指向前
        const on = A.beam ? 1 : p.w;
        la = ra = -1.45 * on + (1 - on) * la; lz = -0.55 * on; rz = 0.55 * on; le = re = -0.2;
        sw = 1.5 * on + (1 - on) * sw;
        lean = 0.15 * on;
        orbK = 1 + on * 0.9 + (A.beam ? Math.sin(t * 30) * 0.15 : 0);
        if (A.beam) hy += tw * 0.03;
      } else if (a === 'rain' || a === 'summon') {
        // 權杖舉天 → 插落
        la = J(p, la, -3.0, -1.0); lz = J(p, lz, -0.2, -0.1); le = J(p, le, -0.1, -0.6);
        sw = J(p, sw, -0.1, 0.25);
        ra = J(p, ra, -2.6, -0.3); rz = J(p, rz, 0.8, 0.3);
        hx = J(p, hx, -0.4, 0.2); hy += J(p, 0, 0.8, -0.2);
        orbK = 1 + p.w * 1.1;
        magicS = p.w * 0.8;
      } else if (a === 'rings' || a === 'slam') {
        // 飛高 → 雙手揸杖插落地
        la = ra = J(p, la, -2.9, -1.1); le = re = J(p, le, -0.3, -0.5); lz = -0.3; rz = 0.3;
        sw = J(p, sw, -0.25, 0.05);
        hy += J(p, 0, 1.0, -0.6);
        lean = J(p, lean, -0.25, 0.45);
        orbK = 1 + p.s * 1.2;
      } else if (a === 'charge') {
        sw = p.run ? 1.45 : 0.15; lean = p.run ? 0.6 : -0.2 * p.w; la = ra = p.run ? 0.9 : 0.4 * p.w; le = re = p.run ? -0.2 : -0.5;
        lz = -0.4; rz = 0.4;
      } else if (a === 'blink') {
        spin += dt * 30;
        spinY = spin;
        la = ra = -1.3; lz = -1.2; rz = 1.2;
      } else if (a === 'roar' || a === 'rage' || a === 'rise') {
        const big = a === 'rage' ? 1.3 : 1;
        lean = 0.35 * p.inh - 0.3 * p.out;
        hy += -0.4 * p.inh + 0.6 * p.out;
        la = ra = -0.6 * p.inh - 1.1 * p.out; le = re = -1.4 * p.inh - 0.2 * p.out;
        lz = -0.15 + 0.3 * p.inh - 1.2 * p.out * big; rz = 0.15 - 0.3 * p.inh + 1.2 * p.out * big;
        hx = 0.4 * p.inh - 0.6 * p.out;
        orbK = 1 + p.out * 1.2;
        magicS = p.out;
        crownK *= 1 + 0.25 * p.out;
        hy += tw * 0.03 * p.out;
      } else if (a === 'stagger') {
        lean = -0.4 * p.st; hy -= 0.5 * p.st; roll = Math.sin(t * 8) * 0.2 * p.st; sw = 0.15 + 0.7 * p.st;
        la = -1.4 + Math.sin(t * 12) * 0.5 * p.st; ra = -1.2 + Math.sin(t * 11 + 2) * 0.5 * p.st;
        hx = -0.4 * p.st;
      }
      if (spinY === 0) spin = 0;
      if (p.die >= 0) {
        // 💥 輸咗：跌落地（唔再飄）、跪低垂頭 → 撐開手、極光爆
        lean = -0.4 * D.recoil + 0.45 * D.slump - 0.3 * D.burst;
        hy = 1.3 - 1.35 * D.slump + 0.6 * D.burst + Math.sin(t * 2) * 0.05;
        hx = -0.4 * D.recoil + 0.6 * D.slump - 0.6 * D.burst;
        la = ra = 0.25 * D.slump - 1.2 * D.burst; lz = -0.2 - 1.2 * D.burst; rz = 0.2 + 1.2 * D.burst; le = re = -0.1;
        sw = 0.15 + 1.2 * D.slump;
        roll = Math.sin(t * 31) * 0.05 * D.shake;
        orbK = 1 + D.burst * 1.5;
      }
      lean -= p.hurt * 0.25;
      hx -= p.hurt * 0.3;
      hover.position.y = hy;
      hover.rotation.y = spinY;
      robe.rotation.y = Math.sin(t * 0.8) * 0.1;
      body.rotation.set(lean, yaw, roll);
      body.scale.set(1, 1 + Math.sin(t * 1.5) * 0.015, 1);
      R.head.rotation.set(hx, hyaw, 0);
      R.armL.rotation.set(la, 0, lz);
      R.armR.rotation.set(ra, 0, rz);
      R.elL.rotation.x = le;
      R.elR.rotation.x = re;
      R.staff.rotation.x = sw - la - le; // 抵銷隻手嘅角度 → 杖保持企直 / 指去想指嘅方向
      R.crown.rotation.y = Math.sin(t * 0.5) * 0.08;
      R.spikes.scale.set(1, crownK, 1);
      R.magic.scale.setScalar(Math.max(0.001, magicS * (1 + Math.sin(t * 12) * 0.1)));
      R.magic.visible = magicS > 0.02;
      R.cape.forEach((sp, i) => {
        sp.rotation.x = (i ? 0.08 : 0.1) + p.mv * 0.12 + p.run * 0.4 + Math.sin(t * 2.2 - i * 0.7) * (0.05 + i * 0.03);
        sp.rotation.z = Math.sin(t * 1.4 - i * 0.6) * 0.04 * i;
      });
      R.rib.rotation.y = -t * (0.7 + p.rage * 1.4 + (a === 'summon' || a === 'roar' || a === 'rage' ? 1.5 : 0));
      R.ribbons.forEach((m, i) => { m.position.y = Math.sin(t * 1.6 + i * 0.9) * 0.6; });
      R.orb.scale.setScalar(0.36 * orbK * (1 + 0.15 * Math.sin(t * 5)));
      const e = 1 + p.rage * 0.5 + p.warn * 0.6;
      R.eyeL.scale.y = R.eyeR.scale.y = 0.1 * e;
      // 顏色：綠／紫 → 紫紅／粉紅
      const gk = 2.3 + p.warn * 1.4 + Math.sin(t * 3) * 0.3 + (p.die >= 0 ? D.burst * 2.5 : 0);
      setGlow(auA, 0x69f0ae, 0xff4081, p.rage, gk);
      setGlow(auB, 0xb388ff, 0xd500f9, p.rage, gk);
      setGlow(cyan, 0x18ffff, 0xff80ab, p.rage * 0.7, 2.6 + p.warn);
      if (p.rage > 0) R.capeM.forEach((m, i) => { m.emissive.setHex(m.userData.c0).lerp(_cPink.setHex(i % 2 ? 0xad1457 : 0x6a1b9a), p.rage); });
    },
  };
}
const _cPink = new THREE.Color();

export const BOSS_BUILDERS = { krampus: buildKrampusBoss, toxin: buildToxinMech, snowman: buildSnowmanBoss, titan: buildTitanBoss, aurora: buildAuroraKing };
void ICO0; void CYL6; void gm;
