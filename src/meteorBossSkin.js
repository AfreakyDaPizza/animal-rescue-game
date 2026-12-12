// 🦹 Meteoric Boss Skin（小朋友 Issue #10）：喺 ☄️ Meteoric Shop 買（500 💎），之後行去任何一個生態區 Boss 隔籬撳 E
// 就可以將嗰個 Boss 轉做「隕石」皮膚（深藍石頭身、發光藍眼、頭頂水晶、身邊有細隕石轉），再撳一次轉返正常
// 每個 Boss 自己記：state.bossSkins = { [biome]: 'meteoric' }
//
// 做法：逐個 mesh「染色」（bossSkinFit.js tintMaterial：保留深淺；舊材質記喺 mesh.userData.meteorOrig），另外加一組裝飾（水晶皇冠、膊頭水晶、心口隕石核心 + 裂紋、圍住轉嘅隕石）
// 只係換返「自己換落去」嘅材質：如果其他模組（例如 Meteor 活動嘅「受傷」樣）之後換咗，就唔會亂咗佢
//
// main.js 用法：
//   const bossSkins = createMeteorBossSkins(bosses)
//   bossSkins.update(dt, time)
//   bossSkins.interaction(pos, carrying) → { prompt, action } | null

import * as THREE from 'three';
import { state, save } from './state.js';
import { play } from './sound.js';
import { short } from './format.js';
import { CYAN, AQUA, ROCK3, glowMat, crystalCluster } from './meteorPetModels.js';
import { B, pivot } from './echoPetModels.js';
import { fitBoss, tintMaterial } from './bossSkinFit.js';

const AURA = new THREE.Color(CYAN);
const cache = new Map(); // 原本材質 → 隕石材質
const crystalM = glowMat(CYAN, 1.8, { roughness: 0.1 });
const rockM = glowMat(ROCK3, 0.25);

// 🧩 Issue #38（小朋友：「the boss skins are too ugly」）：以前成隻 Boss 變一嚿藍色平色 + 頭頂一大嚿水晶（Mammoth 個水晶仲大過佢）
// 而家：「染色」保留原本深淺；水晶跟頭殼／膊頭大細（bossSkinFit.js），心口一粒發光隕石核心 + 裂紋，身邊細隕石轉
function meteorMaterial(orig) {
  if (cache.has(orig)) return cache.get(orig);
  const m = tintMaterial(orig, { tint: 0x24408f, k: 1, glowColor: AQUA, glowEmissive: CYAN, emissive: 0x0a1f52, emissiveK: 0.3, minL: 0.07, maxL: 0.5 });
  cache.set(orig, m);
  return m;
}
const crackM = glowMat(CYAN, 2.2);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CORE = new THREE.IcosahedronGeometry(1, 0);

function buildDecor(b) {
  const F = fitBoss(b);
  const parts = [];
  const hidden = [];
  // 頭：一圈水晶皇冠（跟頭殼大細；原本頂帽收埋）
  if (F.head) {
    hidden.push(...F.hideHat());
    const H = F.skull;
    const w = F.headW;
    const crown = pivot(F.head, (H.min.x + H.max.x) / 2, H.max.y - w * 0.04, (H.min.z + H.max.z) / 2);
    crystalCluster(crown, w * 1.25, 0, 0, 0, crystalM);
    for (const s of [-1, 1]) crystalCluster(crown, w * 0.7, s * (H.max.x - H.min.x) * 0.34, -w * 0.02, w * 0.08, crystalM, -s * 0.55);
    parts.push(crown);
  }
  // 心口：發光隕石核心 + 裂紋
  const C = F.chest;
  const cs = F.chestSize;
  const cx = (C.min.x + C.max.x) / 2;
  const front = pivot(F.torso, cx, C.min.y + cs.y * 0.55, C.min.z);
  const k = Math.min(cs.x, cs.y);
  const core = new THREE.Mesh(CORE, crystalM);
  core.scale.setScalar(k * 0.13);
  core.position.z = -k * 0.03;
  front.add(core);
  for (const [x, y, len, rz] of [[-0.22, 0.1, 0.38, 0.6], [0.24, 0.05, 0.3, -0.7], [0.12, -0.28, 0.28, 0.25], [-0.18, -0.25, 0.22, -0.35]]) {
    const c = new THREE.Mesh(BOX, crackM);
    c.position.set(x * cs.x, y * cs.y, -0.02);
    c.scale.set(k * 0.035, len * cs.y, 0.03);
    c.rotation.z = rz;
    front.add(c);
  }
  parts.push(front);
  // 膊頭：細水晶叢（向外斜）
  for (const sh of F.shoulders) {
    const sd = Math.sign(sh.x || 1);
    parts.push(crystalCluster(F.torso, sh.w * 1.3, sh.x, sh.y - sh.w * 0.05, sh.z, crystalM, -sd * 0.5));
  }
  // 🦣 四隻腳：背脊原本有冰水晶（佢自己）→ 加兩嚿隕石石塊 + 側面水晶
  if (F.kind === 'quad') {
    for (const s of [-1, 1]) {
      parts.push(crystalCluster(F.torso, 1.4, cx + s * cs.x * 0.5, C.max.y - cs.y * 0.3, C.min.z + cs.z * 0.6, crystalM, -s * 0.9));
      const rock = pivot(F.torso, cx + s * cs.x * 0.36, C.max.y + 0.05, C.max.z - cs.z * 0.22);
      B(rock, 0.5, 0.36, 0.46, ROCK3, 0, 0, 0, rockM, { line: 0.08, r: 0.35 });
      crystalCluster(rock, 1.0, 0, 0.12, 0, crystalM);
      parts.push(rock);
    }
  }
  // 圍住轉嘅隕石（放喺 group，唔跟 Boss 嬲起上嚟變大）
  const orbit = new THREE.Group();
  const R = F.radius * 1.1 + 0.5;
  const rocks = [0, 1, 2].map((i) => {
    const p = pivot(orbit);
    B(p, 0.32, 0.28, 0.3, ROCK3, R, 0, 0, rockM, { line: 0.08, r: 0.35 });
    crystalCluster(p, 0.8, R, 0.1, 0, crystalM);
    p.rotation.y = (i / 3) * Math.PI * 2;
    return p;
  });
  const oy = F.top * 0.6;
  orbit.position.y = oy;
  b.group.add(orbit);
  parts.push(orbit);
  return { parts, hidden, orbit, rocks, oy };
}

export function setBossMeteoric(b, on) {
  if (!!b.meteorSkin === on) return;
  b.meteorSkin = on;
  b.rig.g.traverse((o) => {
    if (!o.isMesh || o.userData.meteorDecor) return;
    if (on) {
      if (o.userData.meteorOrig) return;
      o.userData.meteorOrig = o.material;
      o.material = Array.isArray(o.material) ? o.material.map(meteorMaterial) : meteorMaterial(o.material);
      o.userData.meteorMat = o.material;
    } else if (o.userData.meteorOrig) {
      if (o.material === o.userData.meteorMat) o.material = o.userData.meteorOrig; // 其他模組換咗就唔郁
      delete o.userData.meteorOrig;
      delete o.userData.meteorMat;
    }
  });
  if (on) {
    b.meteorDecor = buildDecor(b);
    b.meteorDecor.parts.forEach((p) => p.traverse((o) => (o.userData.meteorDecor = o.userData.skinDecor = true)));
    b.meteorAuraOrig ??= b.auraColor.clone();
    b.auraColor.copy(AURA);
    if (b.shards[0]) {
      b.meteorShardOrig ??= { c: b.shards[0].material.color.clone(), e: b.shards[0].material.emissive.clone() };
      b.shards[0].material.color.setHex(CYAN);
      b.shards[0].material.emissive.setHex(CYAN);
    }
  } else {
    b.meteorDecor?.parts.forEach((p) => p.removeFromParent());
    b.meteorDecor?.hidden.forEach((m) => (m.visible = true));
    b.meteorDecor = null;
    if (b.meteorAuraOrig) b.auraColor.copy(b.meteorAuraOrig);
    if (b.meteorShardOrig && b.shards[0]) {
      b.shards[0].material.color.copy(b.meteorShardOrig.c);
      b.shards[0].material.emissive.copy(b.meteorShardOrig.e);
    }
  }
  b.label.userData.setLines?.([
    { text: `${on ? '☄️ METEORIC ' : ''}BOSS: ${b.info.name}`, color: on ? '#40c4ff' : '#ff5252' },
    { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' },
  ]);
}

export function createMeteorBossSkins(bosses) {
  const skins = () => (state.bossSkins ||= {});
  for (const b of bosses) if (state.bossSkins?.[b.biome] === 'meteoric') setBossMeteoric(b, true);

  return {
    update(dt, time) {
      for (const b of bosses) {
        if (!b.meteorDecor) continue;
        const { orbit, rocks } = b.meteorDecor;
        orbit.rotation.y = time * 0.9;
        rocks.forEach((r, i) => (r.children[0].rotation.set(time * 1.5 + i, time * 2 + i, 0)));
        orbit.position.y = b.meteorDecor.oy + Math.sin(time * 1.6) * 0.2;
      }
      crystalM.emissiveIntensity = 1.5 + Math.sin(time * 2.6) * 0.6;
    },
    // 行到 Boss 隔籬（佢冇追緊你）：撳 E 換皮膚。未買：提你去 Meteoric Shop 買
    interaction(pos, carrying) {
      if (carrying) return null;
      const b = bosses.find((x) => x.mode !== 'chase' && Math.hypot(pos.x - x.group.position.x, pos.z - x.group.position.z) < Math.min(7, 3 * x.group.scale.x));
      if (!b) return null;
      if (!state.meteorBossSkin) return { prompt: `🦹 Buy the Meteoric Boss Skin at the ☄️ Meteoric Shop (in the Hub) to change ${b.info.name}'s look!` };
      const on = skins()[b.biome] === 'meteoric';
      return {
        prompt: on ? `<kbd>E</kbd> 🦹 Change ${b.info.name} back to the normal skin` : `<kbd>E</kbd> ☄️ Give ${b.info.name} the METEORIC skin!`,
        action: () => {
          if (on) delete skins()[b.biome];
          else skins()[b.biome] = 'meteoric';
          setBossMeteoric(b, !on);
          save();
          play(on ? 'click' : 'magic');
        },
      };
    },
  };
}
