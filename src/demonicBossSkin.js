// 😈 Demonic Boss Skin（小朋友 Issue #11：🧙 Witch Tower 獎品）
// 解鎖咗（state.demonicBossSkin，用 demonicRewards.js 嘅 unlockDemonicBossSkin()）之後，行去任何一個生態區 Boss 隔籬撳 E：
//   普通 → ☄️ Meteoric（有買先有）→ 😈 Demonic → 普通…… 輪住換
// 個樣：深紅染色（保留深淺）、熔岩發光眼、一對彎角 + 一撮火、心口熔岩裂紋、炭黑尖刺膊甲、背後蝙蝠翼（會拍）、三粒火球圍住轉、紅色光環
// 每個 Boss 自己記：state.bossSkins = { [biome]: 'meteoric' | 'demonic' }（同 meteorBossSkin.js 共用）
//
// 做法同 meteorBossSkin.js 一樣：逐個 mesh 換材質（舊材質記喺 userData.demonOrig），另外加一組裝飾
//
// main.js 用法：
//   const demonicBossSkins = createDemonicBossSkins(bosses)
//   demonicBossSkins.update(dt, time)
//   demonicBossSkins.interaction(pos, carrying) → { prompt, action } | null（未解鎖 = null，交返俾 meteorBossSkin 處理）

import * as THREE from 'three';
import { state, save } from './state.js';
import { play } from './sound.js';
import { short } from './format.js';
import { setBossMeteoric } from './meteorBossSkin.js';
import { glowMat } from './meteorPetModels.js';
import { pivot } from './echoPetModels.js';
import { horn, batWing, fireTuft, LAVA, EMBER, FIRE } from './demonicPetModels.js';
import { fitBoss, tintMaterial } from './bossSkinFit.js';

const AURA = new THREE.Color(0xff1744);
const cache = new Map(); // 原本材質 → 惡魔材質

// 🧩 Issue #38（小朋友：「the boss skins are too ugly」）：以前成隻 Boss 變一嚿深紅平色（細節全冇晒）
// 而家：「染色」—— 保留原本深淺 + 少少原色，再加炭黑盔甲、熔岩裂紋；裝飾用 bossSkinFit.js 度身（角唔會大過個頭兩倍）
function demonMaterial(orig) {
  if (cache.has(orig)) return cache.get(orig);
  const m = tintMaterial(orig, { tint: 0x9a1420, k: 1, glowColor: EMBER, glowEmissive: LAVA, emissive: 0x3a0000, emissiveK: 0.28, minL: 0.05, maxL: 0.36 });
  cache.set(orig, m);
  return m;
}
const armorM = new THREE.MeshStandardMaterial({ color: 0x1c1416, roughness: 0.35, metalness: 0.6 });
const spikeM = new THREE.MeshStandardMaterial({ color: 0x2b0d0f, roughness: 0.3, metalness: 0.4 });
const lavaM = glowMat(LAVA, 2.6);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPIKE = new THREE.ConeGeometry(1, 1, 4);
const mesh = (parent, geo, mat, x, y, z, sx, sy, sz, rz = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.z = rz;
  m.castShadow = mat !== lavaM;
  parent.add(m);
  return m;
};

function buildDecor(b) {
  const F = fitBoss(b);
  const fire = [glowMat(FIRE, 2.2, { transparent: true, opacity: 0.9 }), glowMat(LAVA, 2.8, { transparent: true, opacity: 0.92 }), glowMat(EMBER, 3.4)];
  const parts = [];
  const hidden = [];
  let flame = null;
  // 頭：一對彎角（跟頭殼大細）+ 一撮火；原本頂帽／皇冠收埋
  if (F.head) {
    hidden.push(...F.hideHat());
    const H = F.skull;
    const w = F.headW;
    const crown = pivot(F.head, (H.min.x + H.max.x) / 2, H.max.y - w * 0.08, (H.min.z + H.max.z) / 2 - w * 0.05);
    const hs = w * (F.kind === 'quad' ? 3.2 : 2.6);
    for (const s of [-1, 1]) horn(crown, s * (H.max.x - H.min.x) * 0.36, 0, 0, hs, s, { color: 0x2b0d0f });
    flame = fireTuft(crown, 0, w * 0.02, w * 0.08, w * 0.8, fire);
    parts.push(crown);
  }
  // 身：熔岩裂紋（心口前面）+ 炭黑腰帶
  const C = F.chest;
  const cs = F.chestSize;
  const cx = (C.min.x + C.max.x) / 2;
  const cz = (C.min.z + C.max.z) / 2;
  const plate = pivot(F.torso, cx, C.min.y + cs.y * 0.5, C.min.z);
  for (const [x, y, len, rz] of [[-0.2, 0.15, 0.4, 0.5], [0.22, -0.05, 0.34, -0.6], [0.05, -0.25, 0.28, 0.3], [-0.28, -0.2, 0.22, -0.4]]) {
    mesh(plate, BOX, lavaM, x * cs.x, y * cs.y, -0.02, Math.min(cs.x, cs.y) * 0.035, len * cs.y, 0.03, rz);
  }
  if (F.kind !== 'quad') {
    mesh(plate, BOX, armorM, 0, -cs.y * 0.38, cz - C.min.z, cs.x * 1.06, cs.y * 0.1, cs.z * 1.08);
    mesh(plate, BOX, lavaM, 0, -cs.y * 0.38, -0.04, cs.x * 0.14, cs.y * 0.12, 0.04);
  }
  parts.push(plate);
  // 膊頭：炭黑尖刺甲
  for (const sh of F.shoulders) {
    const p = pivot(F.torso, sh.x, sh.y, sh.z);
    const sd = Math.sign(sh.x || 1);
    mesh(p, BOX, armorM, 0, -sh.w * 0.08, 0, sh.w * 1.12, sh.w * 0.32, sh.w * 1.12);
    for (const [dx, dz, h] of [[0, 0, 0.7], [-0.28, 0.25, 0.45], [0.28, -0.25, 0.45]]) {
      const sp = mesh(p, SPIKE, spikeM, dx * sh.w * sd, sh.w * (0.08 + h * 0.5), dz * sh.w, sh.w * 0.16, sh.w * h, sh.w * 0.16, -sd * 0.35);
      void sp;
    }
    parts.push(p);
  }
  // 🦣 四隻腳：背脊冰水晶自動染成熔岩火晶（glow 零件 → 熔岩色），唔使另外加
  // 背：蝙蝠翼（跟心口大細）
  const quad = F.kind === 'quad';
  const kw = quad ? cs.x * 1.1 : cs.y * 1.45;
  const wy = quad ? C.max.y + 0.15 : C.min.y + cs.y * 0.78;
  const wz = quad ? C.min.z + cs.z * 0.4 : C.max.z + (F.cape ? 0.15 : 0.02);
  const wings = [-1, 1].map((s) => {
    const p = pivot(F.torso, cx + s * cs.x * (quad ? 0.32 : 0.15), wy, wz);
    batWing(p, 0, 0, 0, kw, s, 0x6a1018, LAVA, { membrane: { emissive: 0x5a0000, emissiveIntensity: 0.7 }, bone: glowMat(LAVA, 2) });
    parts.push(p);
    return p;
  });
  // 三粒火球圍住轉（放喺 group：唔跟 Boss 嬲起上嚟變大）
  const orbit = new THREE.Group();
  const R = F.radius * 1.1 + 0.4;
  const balls = [0, 1, 2].map((i) => {
    const p = pivot(orbit);
    const f = fireTuft(p, R, -0.15, 0, 0.9, fire);
    p.rotation.y = (i / 3) * Math.PI * 2;
    return f;
  });
  const oy = F.top * 0.55;
  orbit.position.y = oy;
  b.group.add(orbit);
  parts.push(orbit);
  return { parts, hidden, orbit, oy, balls, wings, flame, fire };
}

export function setBossDemonic(b, on) {
  if (!!b.demonSkin === on) return;
  b.demonSkin = on;
  b.rig.g.traverse((o) => {
    if (!o.isMesh || o.userData.demonDecor) return;
    if (on) {
      if (o.userData.demonOrig) return;
      o.userData.demonOrig = o.material;
      o.material = Array.isArray(o.material) ? o.material.map(demonMaterial) : demonMaterial(o.material);
      o.userData.demonMat = o.material;
    } else if (o.userData.demonOrig) {
      if (o.material === o.userData.demonMat) o.material = o.userData.demonOrig; // 其他模組換咗就唔郁
      delete o.userData.demonOrig;
      delete o.userData.demonMat;
    }
  });
  if (on) {
    b.demonDecor = buildDecor(b);
    b.demonDecor.parts.forEach((p) => p.traverse((o) => (o.userData.demonDecor = o.userData.skinDecor = true)));
    b.demonAuraOrig ??= b.auraColor.clone();
    b.auraColor.copy(AURA);
    if (b.shards[0]) {
      b.demonShardOrig ??= { c: b.shards[0].material.color.clone(), e: b.shards[0].material.emissive.clone() };
      b.shards[0].material.color.setHex(FIRE);
      b.shards[0].material.emissive.setHex(FIRE);
    }
  } else {
    b.demonDecor?.parts.forEach((p) => p.removeFromParent());
    b.demonDecor?.hidden.forEach((m) => (m.visible = true));
    b.demonDecor = null;
    if (b.demonAuraOrig) b.auraColor.copy(b.demonAuraOrig);
    if (b.demonShardOrig && b.shards[0]) {
      b.shards[0].material.color.copy(b.demonShardOrig.c);
      b.shards[0].material.emissive.copy(b.demonShardOrig.e);
    }
  }
  b.label.userData.setLines?.([
    { text: `${on ? '😈 DEMONIC ' : ''}BOSS: ${b.info.name}`, color: on ? '#ff6d00' : '#ff5252' },
    { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' },
  ]);
}

// 換做某個皮膚（'normal'／'meteoric'／'demonic'）：先除晒，再着返
export function setBossSkin(b, id) {
  setBossDemonic(b, false);
  setBossMeteoric(b, false);
  if (id === 'meteoric') setBossMeteoric(b, true);
  if (id === 'demonic') setBossDemonic(b, true);
}

export function createDemonicBossSkins(bosses) {
  const skins = () => (state.bossSkins ||= {});
  for (const b of bosses) if (state.bossSkins?.[b.biome] === 'demonic') setBossDemonic(b, true);

  const api = {
    update(dt, time) {
      for (const b of bosses) {
        const d = b.demonDecor;
        if (!d) continue;
        d.orbit.rotation.y = time * 1.1;
        d.orbit.position.y = d.oy + Math.sin(time * 1.8) * 0.2;
        d.balls.forEach((f, i) => f.scale.set(1, 0.8 + Math.sin(time * 10 + i * 2) * 0.25, 1));
        d.flame?.scale.set(1, 0.8 + Math.sin(time * 9) * 0.22, 1);
        d.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * (0.5 + Math.sin(time * (b.mode === 'chase' ? 12 : 4)) * 0.45)));
        d.fire[1].emissiveIntensity = 2.5 + Math.sin(time * 8) * 0.5;
      }
    },
    // 解鎖咗先理（未解鎖：null → meteorBossSkin.js 照舊處理）
    interaction(pos, carrying) {
      if (carrying || !state.demonicBossSkin) return null;
      const b = bosses.find((x) => x.mode !== 'chase' && Math.hypot(pos.x - x.group.position.x, pos.z - x.group.position.z) < Math.min(7, 3 * x.group.scale.x));
      if (!b) return null;
      const order = ['normal', ...(state.meteorBossSkin ? ['meteoric'] : []), 'demonic'];
      const now = skins()[b.biome] || 'normal';
      const next = order[(Math.max(0, order.indexOf(now)) + 1) % order.length];
      const text = { normal: `🦹 Change ${b.info.name} back to the normal skin`, meteoric: `☄️ Give ${b.info.name} the METEORIC skin!`, demonic: `😈 Give ${b.info.name} the DEMONIC skin!` }[next];
      return {
        prompt: `<kbd>E</kbd> ${text}`,
        action: () => {
          if (next === 'normal') delete skins()[b.biome];
          else skins()[b.biome] = next;
          setBossSkin(b, next);
          save();
          play(next === 'demonic' ? 'demonic' : next === 'meteoric' ? 'magic' : 'click');
        },
      };
    },
  };
  return api;
}
