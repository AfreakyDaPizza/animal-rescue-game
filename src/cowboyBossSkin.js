// 🤠 Cowboy Boss Skin（小朋友 Issue #16：⭐ Special's Stall 50 🤠 Tame Tokens）
// 買咗（state.cowboyBossSkin = true）之後，行去任何一個生態區 Boss 隔籬撳 E 就輪住換皮膚：
//   普通 →（☄️ Meteoric，有買先有）→（😈 Demonic，有解鎖先有）→ 🤠 Cowboy → 普通……
// 個樣：原本頂帽收埋，換一頂大牛仔帽（金星帽帶）+ 紅頸巾 + 牛仔靴（馬刺）+ 腰間一卷套索；追人嗰陣頭頂揮住一個轉緊嘅套索！
// 每個 Boss 自己記：state.bossSkins = { [biome]: 'meteoric' | 'demonic' | 'cowboy' }（同 meteorBossSkin.js／demonicBossSkin.js 共用）
//
// 做法：唔換材質（Boss 仍然認得出係邊個），收埋原本頂帽（bossSkinFit.js 每隻 Boss 有身型表），再加一組裝飾（userData.cowboyDecor）
// 🦣 Issue #38 v2：Ice Mammoth 有馬鞍 + 心口頸巾；⛏️ Mega Digger／🛢️ 船長唔着靴
//
// main.js 用法：
//   const cowboyBossSkins = createCowboyBossSkins(bosses)
//   cowboyBossSkins.update(dt, time)
//   cowboyBossSkins.interaction(pos, carrying) → { prompt, action } | null（未買 = null，交返俾其他皮膚處理）

import * as THREE from 'three';
import { state, save } from './state.js';
import { play } from './sound.js';
import { short } from './format.js';
import { setBossSkin } from './demonicBossSkin.js';
import { fitBoss, group } from './bossSkinFit.js';
import { setBossSanta, animateSanta } from './santaBossSkin.js'; // 🎅 Santa Boss Skin（Issue #25）：同 Cowboy 一齊輪
import { setBossTundra, animateTundra } from './tundraBossSkin.js'; // 🦴 Tundra Boss Skin（Issue #25 Seasonal Shop）
import { setBossBounty, animateBounty } from './bountyBossSkin.js'; // 📜 Bounty Boss Skin（Issue #38 🔫 Gunner 嘅店；v2 度身款）
import { setBossFestive, animateFestive } from './festiveStarCosmetics.js'; // 👑 Festive Star Boss Skin（Issue #41 ⭐ Star Forge）
import { setBossRune, animateRune } from './runeCosmetics.js'; // 🗿 Rune Boss Skin（Issue #38 Ice Forge 🗿 Rune Giant）

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
const M = {
  hat: std(0x9a6233),
  hatDark: std(0x6d4022),
  band: std(0x3e2412),
  red: std(0xd32f2f),
  boot: std(0x5d3a1a, { roughness: 0.5 }),
  sole: std(0x2b1a0e),
  rope: std(0xe0b276, { roughness: 0.95 }),
  gold: std(0xffc400, { metalness: 0.8, roughness: 0.3, emissive: 0x4a3000, emissiveIntensity: 0.5 }),
  silver: std(0xcfd8dc, { metalness: 0.8, roughness: 0.3 }),
};
const G = {
  brim: (() => {
    const g = new THREE.CylinderGeometry(1, 1, 0.06, 28);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.max(0, Math.abs(p.getX(i)) - 0.5) ** 2 * 0.9);
    g.computeVertexNormals();
    return g;
  })(),
  crown: new THREE.CylinderGeometry(0.52, 0.6, 0.62, 16).translate(0, 0.31, 0),
  dent: new THREE.BoxGeometry(0.18, 0.1, 0.8),
  band: new THREE.CylinderGeometry(0.61, 0.62, 0.13, 16, 1, true).translate(0, 0.09, 0),
  box: new THREE.BoxGeometry(1, 1, 1),
  tri: new THREE.ConeGeometry(1, 1, 3),
  star: (() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.45 : 1;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false });
  })(),
  coil: new THREE.TorusGeometry(1, 0.12, 6, 24),
  lasso: new THREE.TorusGeometry(1, 0.04, 6, 40),
};

const add = (parent, geo, mat, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
};

// 🧩 Issue #38（小朋友：「the boss skins are too ugly look at the mammoth」）：用 bossSkinFit.js 度身
//   人形：牛仔帽（跟頭殼大細）+ 紅頸巾（三角喺前面）+ 心口警長星 + 腰間套索 + 牛仔靴（有馬刺）
//   🦣 四隻腳：牛仔帽戴喺高額頭 + 心口大紅頸巾（星星扣）+ 背上馬鞍（鞍頭、鞍褥、腳踏）+ 鞍邊一卷套索
//   ⛏️ 機械人：帽 + 頸巾 + 星（唔着靴，佢係履帶）；🛢️ 船長：腳收埋喺船，唔着靴
function hat(F, hidden) {
  hidden.push(...F.hideHat());
  const sk = F.skull;
  const hw = F.headW;
  const k = hw * 0.82;
  const g = group(F.head, (sk.min.x + sk.max.x) / 2, sk.max.y - hw * 0.05, (sk.min.z + sk.max.z) / 2);
  g.rotation.set(-0.1, 0, 0.08);
  g.scale.setScalar(k);
  add(g, G.brim, M.hat, 0, 0, 0, 1, 1, 0.9);
  add(g, G.crown, M.hat, 0, 0, 0, 1, 1, 0.86);
  add(g, G.dent, M.hatDark, 0, 0.6, 0, 1, 1, 0.7);
  add(g, G.band, M.band, 0, 0, 0, 1, 1, 0.86);
  add(g, G.star, M.gold, 0, 0.1, -0.53, 0.11, 0.11, 0.11);
  return g;
}

function buildDecor(b) {
  const F = fitBoss(b);
  const parts = [];
  const hidden = [];
  const ch = F.chest;
  const cs = F.chestSize;
  const cx = (ch.min.x + ch.max.x) / 2;
  const cz = (ch.min.z + ch.max.z) / 2;
  if (F.head) parts.push(hat(F, hidden));
  if (F.kind === 'quad') {
    // 🦣 心口大紅頸巾 + 星
    const neck = group(F.torso, cx, ch.max.y - cs.y * 0.18, ch.min.z);
    add(neck, G.box, M.red, 0, 0, 0.12, cs.x * 0.86, cs.y * 0.14, 0.4);
    add(neck, G.tri, M.red, 0, -cs.y * 0.26, -0.06, cs.x * 0.3, cs.y * 0.4, 0.08, Math.PI, 0, 0);
    add(neck, G.star, M.gold, 0, -cs.y * 0.12, -0.12, 0.2, 0.2, 0.2);
    parts.push(neck);
    // 馬鞍（背脊中間，啱啱喺冰甲上面；背脊冰水晶收埋）
    hidden.push(...F.hideBackCrystals());
    const top = ch.max.y + 0.12;
    const sad = group(F.torso, cx, top, cz + cs.z * 0.16);
    add(sad, G.box, M.red, 0, -0.02, 0, cs.x * 1.18, 0.1, cs.z * 0.36); // 紅鞍褥
    add(sad, G.box, M.band, 0, -0.01, 0, cs.x * 1.2, 0.05, cs.z * 0.38);
    for (const s of [-1, 1]) {
      add(sad, G.box, M.red, s * cs.x * 0.58, -cs.y * 0.3, 0, 0.1, cs.y * 0.6, cs.z * 0.36); // 兩邊垂落
      add(sad, G.box, M.gold, s * cs.x * 0.59, -cs.y * 0.58, 0, 0.12, 0.06, cs.z * 0.37);
      add(sad, G.box, M.band, s * cs.x * 0.6, -cs.y * 0.62, cs.z * 0.02, 0.06, cs.y * 0.7, 0.14); // 肚帶
      add(sad, G.box, M.silver, s * cs.x * 0.63, -cs.y * 0.62, -cs.z * 0.08, 0.1, 0.22, 0.28); // 腳踏
    }
    add(sad, G.box, M.hat, 0, 0.16, 0, cs.x * 0.5, 0.22, cs.z * 0.26); // 鞍座
    add(sad, G.box, M.hatDark, 0, 0.32, -cs.z * 0.13, cs.x * 0.42, 0.24, 0.16); // 前鞍橋
    add(sad, G.box, M.hatDark, 0, 0.3, cs.z * 0.13, cs.x * 0.46, 0.2, 0.14); // 後鞍橋
    add(sad, G.box, M.hat, 0, 0.55, -cs.z * 0.13, 0.12, 0.3, 0.12); // 鞍頭
    add(sad, G.box, M.hatDark, 0, 0.72, -cs.z * 0.13, 0.22, 0.08, 0.22);
    const coil = group(sad, cs.x * 0.64, -cs.y * 0.15, cs.z * 0.12);
    coil.rotation.y = Math.PI / 2;
    for (let i = 0; i < 3; i++) add(coil, G.coil, M.rope, 0, 0, i * 0.06, 0.36 - i * 0.03);
    parts.push(sad);
  } else {
    // 紅頸巾（頭底）：一圈 + 前面三角
    if (F.head) {
      const sk = F.skull;
      const w = sk.max.x - sk.min.x;
      const d = sk.max.z - sk.min.z;
      const sc = group(F.head, (sk.min.x + sk.max.x) / 2, sk.min.y + 0.02 * w, (sk.min.z + sk.max.z) / 2);
      add(sc, G.box, M.red, 0, 0, 0, w * 0.98, 0.13 * w, d * 0.98);
      add(sc, G.tri, M.red, 0, -0.17 * w, sk.min.z - (sk.min.z + sk.max.z) / 2 - 0.02 * w, w * 0.32, 0.34 * w, 0.06 * w, Math.PI, 0, 0);
      add(sc, G.box, M.red, w * 0.08, -0.02 * w, sk.min.z - (sk.min.z + sk.max.z) / 2 - 0.04 * w, 0.12 * w, 0.12 * w, 0.08 * w); // 結
      parts.push(sc);
    }
    // 心口警長星（左邊）
    const st = group(F.torso, cx - cs.x * 0.22, ch.min.y + cs.y * 0.68, ch.min.z - 0.03);
    add(st, G.star, M.gold, 0, 0, 0, cs.x * 0.11, cs.x * 0.11, cs.x * 0.11);
    parts.push(st);
    // 腰間一卷套索（右邊）+ 皮帶
    const belt = group(F.torso, cx, ch.min.y + cs.y * 0.12, cz);
    add(belt, G.box, M.band, 0, 0, 0, cs.x * 1.04, cs.y * 0.09, cs.z * 1.06);
    add(belt, G.box, M.silver, 0, 0, -cs.z * 0.54, cs.x * 0.2, cs.y * 0.12, 0.04);
    const coil = group(belt, cs.x * 0.53, -cs.y * 0.06, 0);
    coil.rotation.y = Math.PI / 2;
    for (let i = 0; i < 3; i++) add(coil, G.coil, M.rope, 0, 0, i * 0.04, cs.x * (0.17 - i * 0.012));
    parts.push(belt);
    // 牛仔靴 + 馬刺（人形先着；機械人／Yeti 大腳板唔着）
    if (F.kind === 'human' && !b.rig.yeti) {
      for (const { part, box } of F.feet) {
        const lw = box.max.x - box.min.x;
        const ld = box.max.z - box.min.z;
        const lh = box.max.y - box.min.y;
        const bh = Math.min(lh * 0.32, lw * 0.9);
        const boot = group(part, (box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
        add(boot, G.box, M.boot, 0, bh / 2, 0, lw * 0.98, bh, ld * 1.04);
        add(boot, G.box, M.boot, 0, bh * 0.18, -ld * 0.2, lw * 0.92, bh * 0.36, ld * 0.9); // 尖頭
        add(boot, G.box, M.hat, 0, bh * 0.96, 0, lw * 1.1, bh * 0.18, ld * 1.12); // 靴口（淺啡）
        add(boot, G.box, M.sole, 0, bh * 0.04, -ld * 0.04, lw * 1.0, bh * 0.08, ld * 1.12); // 鞋底
        add(boot, G.box, M.gold, 0, bh * 0.58, -ld * 0.53, lw * 0.3, bh * 0.08, 0.03); // 金邊花
        add(boot, G.star, M.silver, 0, bh * 0.2, ld * 0.6, lw * 0.14, lw * 0.14, lw * 0.14, 0, Math.PI / 2, 0); // 馬刺
        parts.push(boot);
      }
    }
  }
  // 頭頂揮住嘅套索（追人先出）：放喺 group，唔跟 Boss 嬲起上嚟變大
  const spin = new THREE.Group();
  spin.position.y = F.top * 1.1 + 0.5;
  const r = Math.max(1.1, F.radius * 0.7);
  const loop = add(spin, G.lasso, M.rope, 0, 0, 0, r, r, r, Math.PI / 2);
  const knot = add(spin, G.box, M.hatDark, r, 0, 0, 0.18, 0.12, 0.12);
  spin.visible = false;
  b.group.add(spin);
  parts.push(spin);
  return { parts, hidden, spin, loop, knot };
}

export function setBossCowboy(b, on) {
  if (!!b.cowboySkin === on) return;
  b.cowboySkin = on;
  if (on) {
    b.cowboyDecor = buildDecor(b);
    b.cowboyDecor.parts.forEach((p) => p.traverse((o) => (o.userData.cowboyDecor = o.userData.skinDecor = true)));
  } else {
    b.cowboyDecor?.parts.forEach((p) => p.removeFromParent());
    b.cowboyDecor?.hidden.forEach((m) => (m.visible = true));
    b.cowboyDecor = null;
  }
  b.label.userData.setLines?.([
    { text: `${on ? '🤠 COWBOY ' : ''}BOSS: ${b.info.name}`, color: on ? '#ff9e40' : '#ff5252' },
    { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' },
  ]);
}

// 換做某個皮膚（'normal'／'meteoric'／'demonic'／'cowboy'／'santa'）
export function setBossSkinAll(b, id) {
  setBossCowboy(b, false);
  setBossSanta(b, false);
  setBossTundra(b, false);
  setBossBounty(b, false);
  setBossRune(b, false);
  setBossFestive(b, false);
  setBossSkin(b, id === 'cowboy' || id === 'santa' || id === 'tundra' || id === 'bounty' || id === 'rune' || id === 'festive' ? 'normal' : id);
  if (id === 'cowboy') setBossCowboy(b, true);
  if (id === 'santa') setBossSanta(b, true);
  if (id === 'tundra') setBossTundra(b, true);
  if (id === 'bounty') setBossBounty(b, true); // 📜
  if (id === 'rune') setBossRune(b, true); // 🗿
  if (id === 'festive') setBossFestive(b, true); // 👑 Issue #41
}

export function createCowboyBossSkins(bosses) {
  const skins = () => (state.bossSkins ||= {});
  for (const b of bosses) if (state.bossSkins?.[b.biome] === 'cowboy') setBossCowboy(b, true);
  for (const b of bosses) if (state.bossSkins?.[b.biome] === 'santa') setBossSanta(b, true); // 🎅
  for (const b of bosses) if (state.bossSkins?.[b.biome] === 'tundra') setBossTundra(b, true); // 🦴
  for (const b of bosses) if (state.bossSkins?.[b.biome] === 'bounty') setBossBounty(b, true); // 📜
  for (const b of bosses) if (state.bossSkins?.[b.biome] === 'rune') setBossRune(b, true); // 🗿
  for (const b of bosses) if (state.bossSkins?.[b.biome] === 'festive') setBossFestive(b, true); // 👑 Issue #41

  return {
    update(dt, time) {
      for (const b of bosses) {
        if (b.santaDecor) animateSanta(b, time); // 🎅 聖誕帽個尖擺
        if (b.tundraDecor) animateTundra(b, time); // 🦴 呼白氣
        if (b.bountyDecor) animateBounty(b, time); // 📜 WANTED 海報浮下浮下
        if (b.runeDecor) animateRune(b, time); // 🗿 符文石轉
        if (b.festiveDecor) animateFestive(b, time); // 👑 節日星轉
        const d = b.cowboyDecor;
        if (!d) continue;
        // 追人嗰陣：頭頂揮套索（轉 + 斜斜搖）
        d.spin.visible = b.mode === 'chase';
        if (d.spin.visible) {
          d.spin.rotation.y = time * 7;
          d.spin.rotation.z = Math.sin(time * 3) * 0.2;
        }
      }
    },
    // 買咗先理（未買：null → demonicBossSkin／meteorBossSkin 照舊處理）；🎅 Santa（Issue #25）都喺呢度輪
    interaction(pos, carrying) {
      if (carrying || !(state.cowboyBossSkin || state.santaBossSkin || state.tundraBossSkin || state.bountyBossSkin || state.runeBossSkin || state.festiveStarBossSkin)) return null;
      const b = bosses.find((x) => x.mode !== 'chase' && Math.hypot(pos.x - x.group.position.x, pos.z - x.group.position.z) < Math.min(7, 3 * x.group.scale.x));
      if (!b) return null;
      const order = ['normal', ...(state.meteorBossSkin ? ['meteoric'] : []), ...(state.demonicBossSkin ? ['demonic'] : []), ...(state.cowboyBossSkin ? ['cowboy'] : []), ...(state.santaBossSkin ? ['santa'] : []), ...(state.tundraBossSkin ? ['tundra'] : []), ...(state.bountyBossSkin ? ['bounty'] : []), ...(state.runeBossSkin ? ['rune'] : []), ...(state.festiveStarBossSkin ? ['festive'] : [])];
      const now = skins()[b.biome] || 'normal';
      const next = order[(Math.max(0, order.indexOf(now)) + 1) % order.length];
      const text = { normal: `🦹 Change ${b.info.name} back to the normal skin`, meteoric: `☄️ Give ${b.info.name} the METEORIC skin!`, demonic: `😈 Give ${b.info.name} the DEMONIC skin!`, cowboy: `🤠 Give ${b.info.name} the COWBOY skin! Yee-haw!`, santa: `🎅 Give ${b.info.name} the SANTA skin! Ho ho ho!`, tundra: `🦴 Give ${b.info.name} the TUNDRA caveman skin! Brrr!`, bounty: `📜 Make ${b.info.name} a WANTED outlaw!`, rune: `🗿 Give ${b.info.name} the RUNE skin: glowing rune crown!`, festive: `👑 Give ${b.info.name} the FESTIVE STAR skin: gold star crown!` }[next];
      return {
        prompt: `<kbd>E</kbd> ${text}`,
        action: () => {
          if (next === 'normal') delete skins()[b.biome];
          else skins()[b.biome] = next;
          setBossSkinAll(b, next);
          save();
          play(next === 'demonic' ? 'demonic' : next === 'normal' ? 'click' : 'magic');
        },
      };
    },
  };
}
