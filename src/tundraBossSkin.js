// 🦴 Tundra Boss Skin（小朋友 Issue #25：Seasonal Shop 500 🌸「WHICH GIVES A CAVEMAN SNOWY LOOK」）
// 買咗（state.tundraBossSkin = true）之後，行去任何一個生態區 Boss 隔籬撳 E 輪住換（同 🤠 Cowboy／🎅 Santa 一齊輪，cowboyBossSkin.js 處理）
// 個樣（Issue #38 v2）：狼皮毛帽 + 呼白氣 + 毛披肩 + 斜孭獸皮 + 骨頸鏈 + 骨棒 + 毛靴（Boss 自己件衫留返）
//       ❄️ Ice Mammoth（四隻腳）：獸皮鞍 + 骨頸鏈 + 額頭獸骨頭盔（詳情睇 headDecor 上面）
// 每個 Boss 自己記：state.bossSkins[biome] = 'tundra'（同其他 Boss 皮膚共用）
//
// 用法：setBossTundra(b, true/false)；animateTundra(b, time)（cowboyBossSkin.js 嘅 update 叫）

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { short } from './format.js';
import { fur } from './rangerTextures.js';
import { fitBoss, group } from './bossSkinFit.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const furTex = (base, light, dark) => {
  const t = fur(base, light, dark);
  return t;
};
const M = {
  pelt: std(0xffffff, { map: furTex(0xb0aaa0, 0xe8e2d8, 0x7a7266), roughness: 1 }),
  peltD: std(0xffffff, { map: furTex(0x6e6257, 0x9c8c7c, 0x463c33), roughness: 1 }),
  hair: std(0xffffff, { map: furTex(0xe9eef2, 0xffffff, 0xa9b6c0), roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.05 }),
  snow: std(0xf7fbff, { roughness: 0.95, emissive: 0xd8ecff, emissiveIntensity: 0.18 }),
  bone: std(0xefe6cf, { roughness: 0.6 }),
  boneD: std(0xcdbf9c, { roughness: 0.7 }),
  leather: std(0x5d4030, { roughness: 0.9 }),
  ice: new THREE.MeshStandardMaterial({ color: 0xbfe9ff, emissive: 0x4fc3f7, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 }),
  breath: new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.5, depthWrite: false }),
};
const G = {
  box: new RoundedBoxGeometry(1, 1, 1, 2, 0.14),
  shag: new RoundedBoxGeometry(1, 1, 1, 2, 0.3),
  ball: new THREE.SphereGeometry(1, 12, 9),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  icicle: new THREE.ConeGeometry(1, 1, 6).rotateX(Math.PI), // 尖向下，中心喺 0
  fang: new THREE.ConeGeometry(1, 1, 5),
  puff: new THREE.IcosahedronGeometry(1, 0),
};
const add = (parent, geo, mat, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = mat !== M.breath && mat !== M.ice;
  parent.add(m);
  return m;
};
const ctr = (bb) => bb.getCenter(new THREE.Vector3());
const sz = (bb) => bb.getSize(new THREE.Vector3());

// 一支骨棒（中心喺 0，沿 y 軸，長 L）
function boneClub(parent, L, r) {
  const g = new THREE.Group();
  parent.add(g);
  add(g, G.cyl, M.bone, 0, 0, 0, r, L, r);
  add(g, G.cyl, M.leather, 0, -L * 0.32, 0, r * 1.25, L * 0.16, r * 1.25); // 揸手（皮繩）
  for (const s of [-1, 1]) {
    add(g, G.ball, M.bone, r * 1.1, s * L * 0.5, 0, r * 1.5);
    add(g, G.ball, M.bone, -r * 1.1, s * L * 0.5, 0, r * 1.5);
  }
  // 大頭嗰邊黐住雪 + 冰
  add(g, G.shag, M.snow, 0, L * 0.58, 0, r * 4.2, r * 1.2, r * 2.6);
  add(g, G.icicle, M.ice, r * 1.2, L * 0.36, r * 0.6, r * 0.5, r * 2.4, r * 0.5);
  return g;
}

// 🧩 Issue #38（小朋友：「the boss skins are too ugly」）：用 bossSkinFit.js 度身；唔再成身換晒灰色獸皮（Boss 自己啲衫留返）
//   人形：狼皮毛帽（積雪 + 前面一排獸牙）+ 呼白氣 + 毛披肩（積雪、毛邊）+ 斜孭獸皮 + 骨頭頸鏈 + 獸牙腰帶 + 毛膊頭 + 毛護腕 + 右手骨棒 + 毛靴
//   🦣 四隻腳：背脊獸皮鞍（積雪、毛流蘇、冰柱）+ 骨頭頸鏈 + 額頭一個獸骨頭盔（兩隻骨角）
function headDecor(F, hidden, parts) {
  hidden.push(...F.hideHat());
  const H = F.skull;
  const c = ctr(H);
  const s = sz(H);
  const w = F.headW;
  const g = group(F.head, c.x, H.max.y, c.z);
  // 狼皮毛帽：頂一嚿毛 + 積雪 + 毛邊（落到額頭）+ 前面一排獸牙 + 兩隻細耳
  add(g, G.shag, M.pelt, 0, w * 0.06, 0, s.x * 1.12, w * 0.3, s.z * 1.12);
  add(g, G.shag, M.snow, 0, w * 0.22, w * 0.02, s.x * 0.92, w * 0.1, s.z * 0.9);
  add(g, G.box, M.peltD, 0, -w * 0.08, 0, s.x * 1.16, w * 0.12, s.z * 1.16); // 頭帶
  for (let i = -2; i <= 2; i++) add(g, G.fang, M.bone, i * s.x * 0.2, -w * 0.18, H.min.z - c.z - w * 0.05, w * 0.05, w * 0.14, w * 0.05, Math.PI, 0, 0);
  for (const sd of [-1, 1]) add(g, G.fang, M.pelt, sd * s.x * 0.38, w * 0.3, w * 0.05, w * 0.12, w * 0.22, w * 0.08, 0, 0, sd * -0.3); // 狼耳
  add(g, G.shag, M.pelt, 0, -s.y * 0.35, H.max.z - c.z + w * 0.02, s.x * 1.04, s.y * 0.7, w * 0.12); // 後面毛垂落
  parts.push(g);
  // 白氣（嘴前面）
  const breath = group(F.head, c.x, F.mouthY, F.faceZ - w * 0.04);
  const puffs = [0, 1, 2].map(() => add(breath, G.puff, M.breath.clone(), 0, 0, 0, w * 0.12));
  parts.push(breath);
  return { puffs, size: w };
}

// 人形：毛披肩 + 斜孭獸皮 + 骨頸鏈 + 腰帶 + 膊頭 + 護腕 + 骨棒 + 毛靴
function caveSuit(F, b, parts) {
  const T = F.chest;
  const tc = ctr(T);
  const ts = F.chestSize;
  const g = group(F.torso, tc.x, tc.y, tc.z);
  // 毛披肩（心口上面一圈）+ 積雪 + 前後毛邊鋸齒
  const mh = ts.y * 0.26;
  add(g, G.shag, M.pelt, 0, ts.y * 0.5 - mh / 2 + ts.y * 0.04, 0, ts.x * 1.14, mh, ts.z * 1.22);
  add(g, G.shag, M.snow, 0, ts.y * 0.55, 0, ts.x * 0.96, ts.y * 0.06, ts.z * 1.04);
  for (let i = 0; i < 7; i++) for (const zs of [-1, 1]) add(g, G.fang, M.pelt, (i - 3) * ts.x * 0.16, ts.y * 0.5 - mh, zs * ts.z * 0.58, ts.x * 0.07, ts.y * 0.12, ts.x * 0.04, Math.PI, 0, i % 2 ? 0.2 : -0.2);
  // 斜孭獸皮（左膊 → 右腰）
  const L = Math.hypot(ts.x, ts.y) * 0.95;
  for (const zs of [-1, 1]) {
    const sash = group(g, 0, -ts.y * 0.05, zs * ts.z * 0.55);
    sash.rotation.z = -Math.atan2(ts.x, ts.y) * 0.9;
    add(sash, G.shag, M.peltD, 0, 0, 0, ts.x * 0.24, L, ts.z * 0.12);
    if (zs < 0) for (const k of [-0.25, 0.05, 0.3]) add(sash, G.box, M.pelt, 0, k * L, -ts.z * 0.06, ts.x * 0.16, ts.x * 0.1, 0.03); // 斑
  }
  // 骨頭頸鏈（心口前面，一個弧）
  for (let i = -3; i <= 3; i++) {
    const a = (i / 3) * 0.9;
    add(g, G.fang, i ? M.bone : M.boneD, Math.sin(a) * ts.x * 0.3, ts.y * 0.32 - Math.cos(a) * ts.y * 0.14, -ts.z * 0.62, ts.x * 0.04, ts.y * (i ? 0.11 : 0.16), ts.x * 0.03, Math.PI, 0, -a * 0.4);
  }
  // 獸皮腰帶 + 獸牙
  add(g, G.box, M.leather, 0, -ts.y * 0.34, 0, ts.x * 1.08, ts.y * 0.11, ts.z * 1.12);
  add(g, G.cyl, M.bone, 0, -ts.y * 0.34, -ts.z * 0.58, ts.x * 0.04, ts.x * 0.22, ts.x * 0.04, 0, 0, Math.PI / 2); // 骨扣
  for (let i = -2; i <= 2; i++) if (i) add(g, G.fang, M.bone, i * ts.x * 0.18, -ts.y * 0.45, -ts.z * 0.58, ts.x * 0.035, ts.y * 0.1, ts.x * 0.035, Math.PI, 0, 0);
  // 背後兩支冰柱（由披肩毛邊）
  for (const x of [-0.25, 0.2]) add(g, G.icicle, M.ice, x * ts.x, ts.y * 0.5 - mh - ts.y * 0.08, ts.z * 0.58, ts.x * 0.04, ts.y * 0.18, ts.x * 0.04);
  parts.push(g);
  // 膊頭：毛墊 + 積雪
  for (const sh of F.shoulders) {
    const p = group(F.torso, sh.x, sh.y, sh.z);
    add(p, G.shag, M.pelt, 0, -sh.w * 0.08, 0, sh.w * 1.18, sh.w * 0.36, sh.w * 1.18);
    add(p, G.shag, M.snow, 0, sh.w * 0.12, 0, sh.w * 0.9, sh.w * 0.1, sh.w * 0.9);
    parts.push(p);
  }
  // 手：毛護腕 + 右手骨棒
  F.hands.forEach((h, i) => {
    const p = group(h.part, h.pos.x, h.pos.y + h.w * 0.55, h.pos.z);
    add(p, G.shag, M.peltD, 0, 0, 0, h.w * 1.28, h.w * 0.5, h.w * 1.28);
    add(p, G.box, M.leather, 0, 0, 0, h.w * 1.34, h.w * 0.08, h.w * 1.34);
    parts.push(p);
    if (i === F.hands.length - 1) {
      const L2 = Math.max(ts.y * 1.1, h.w * 3);
      const club = boneClub(h.part, L2, h.w * 0.18);
      club.rotation.set(-0.55, 0, 0);
      club.position.set(h.pos.x, h.pos.y + Math.cos(0.55) * L2 * 0.3, h.pos.z - Math.sin(0.55) * L2 * 0.3);
      parts.push(club);
    }
  });
  // 腳：毛靴 + 皮繩 + 積雪（人形先着）
  if (F.kind === 'human' && !b.rig.yeti) {
    for (const { part, box } of F.feet) {
      const lc = ctr(box);
      const ls = sz(box);
      const bh = Math.min(ls.y * 0.34, ls.x * 1.0);
      const p = group(part, lc.x, box.min.y, lc.z);
      add(p, G.shag, M.pelt, 0, bh / 2, 0, ls.x * 1.08, bh, ls.z * 1.1);
      add(p, G.box, M.leather, 0, bh * 0.45, 0, ls.x * 1.14, bh * 0.08, ls.z * 1.16);
      add(p, G.shag, M.snow, 0, bh, 0, ls.x * 1.0, bh * 0.14, ls.z * 1.02);
      parts.push(p);
    }
  }
}

// 🦣 Ice Mammoth（四隻腳）：穴居人嘅坐騎
function mammothPelt(F, parts, hidden) {
  hidden.push(...F.hideBackCrystals());
  const T = F.chest;
  const tc = ctr(T);
  const ts = F.chestSize;
  const g = group(F.torso, tc.x, T.max.y + 0.1, tc.z + ts.z * 0.12);
  const D = ts.z * 0.62;
  // 獸皮鞍 + 深色斑 + 積雪
  add(g, G.shag, M.pelt, 0, 0, 0, ts.x * 1.2, 0.3, D);
  add(g, G.shag, M.peltD, ts.x * 0.18, 0.14, D * 0.15, ts.x * 0.3, 0.1, D * 0.3);
  add(g, G.shag, M.peltD, -ts.x * 0.2, 0.14, -D * 0.22, ts.x * 0.22, 0.1, D * 0.22);
  add(g, G.shag, M.snow, -ts.x * 0.05, 0.2, 0, ts.x * 0.5, 0.12, D * 0.5);
  for (const sd of [-1, 1]) {
    add(g, G.shag, M.pelt, sd * ts.x * 0.6, -ts.y * 0.3, 0, 0.2, ts.y * 0.62, D * 0.96);
    for (let i = 0; i < 7; i++) add(g, G.fang, M.pelt, sd * ts.x * 0.62, -ts.y * 0.66, (i - 3) * D * 0.14, 0.12, ts.y * 0.14, 0.12, Math.PI, 0, 0);
    for (const k of [-1, 1]) add(g, G.icicle, M.ice, sd * ts.x * 0.63, -ts.y * 0.72, k * D * 0.3, 0.06, ts.y * 0.18, 0.06);
    add(g, G.box, M.leather, sd * ts.x * 0.61, -ts.y * 0.4, -D * 0.38, 0.08, ts.y * 0.9, 0.18); // 肚帶
    add(g, G.ball, M.bone, sd * ts.x * 0.66, -ts.y * 0.2, D * 0.25, 0.16); // 骨頭吊飾
  }
  // 鞍上面綁住一支大骨棒
  const club = boneClub(g, ts.x * 0.9, 0.09);
  club.rotation.set(0, 0, Math.PI / 2);
  club.position.set(0, 0.3, D * 0.3);
  parts.push(g);
  // 心口骨頭頸鏈
  const n = group(F.torso, tc.x, T.max.y - ts.y * 0.18, T.min.z - 0.05);
  add(n, G.box, M.leather, 0, 0, 0.1, ts.x * 0.88, 0.08, 0.26);
  for (let i = -4; i <= 4; i++) {
    const a = (i / 4) * 0.9;
    add(n, G.fang, i % 2 ? M.boneD : M.bone, Math.sin(a) * ts.x * 0.4, -Math.cos(a) * ts.y * 0.12 - 0.04, -0.04, 0.09, ts.y * (i ? 0.14 : 0.2), 0.07, Math.PI, 0, -a * 0.4);
  }
  parts.push(n);
  // 額頭獸骨頭盔（兩隻骨角 + 積雪）
  if (F.head) {
    const H = F.skull;
    const hc = ctr(H);
    const hs = sz(H);
    const cap = group(F.head, hc.x, H.max.y, hc.z);
    add(cap, G.box, M.bone, 0, 0.02, -hs.z * 0.05, hs.x * 0.8, hs.y * 0.12, hs.z * 0.7);
    add(cap, G.box, M.boneD, 0, -hs.y * 0.06, -hs.z * 0.36, hs.x * 0.7, hs.y * 0.14, 0.12); // 眉骨
    for (const sd of [-1, 1]) {
      add(cap, G.box, M.peltD, sd * hs.x * 0.22, -hs.y * 0.06, -hs.z * 0.43, hs.x * 0.16, hs.y * 0.08, 0.04); // 眼窿
      const h1 = add(cap, G.fang, M.bone, sd * hs.x * 0.36, hs.y * 0.14, -hs.z * 0.15, hs.x * 0.09, hs.y * 0.34, hs.x * 0.09, -0.3, 0, sd * -0.6);
      void h1;
    }
    add(cap, G.shag, M.snow, 0, hs.y * 0.08, hs.z * 0.08, hs.x * 0.6, hs.y * 0.06, hs.z * 0.4);
    parts.push(cap);
  }
}

function buildTundra(b) {
  const F = fitBoss(b);
  const parts = [];
  const hidden = [];
  let breath = null;
  if (F.kind === 'quad') mammothPelt(F, parts, hidden);
  else {
    if (F.head) breath = headDecor(F, hidden, parts);
    caveSuit(F, b, parts);
  }
  return { parts, hidden, breath };
}

export function setBossTundra(b, on) {
  if (!!b.tundraSkin === on) return;
  b.tundraSkin = on;
  if (on) {
    b.tundraDecor = buildTundra(b);
    b.tundraDecor.parts.forEach((p) => p.traverse((o) => (o.userData.tundraDecor = o.userData.skinDecor = true)));
  } else {
    b.tundraDecor?.parts.forEach((p) => p.removeFromParent());
    b.tundraDecor?.hidden.forEach((m) => (m.visible = true));
    b.tundraDecor = null;
  }
  b.label.userData.setLines?.([
    { text: `${on ? '🦴 TUNDRA ' : ''}BOSS: ${b.info.name}`, color: on ? '#b3e5fc' : '#ff5252' },
    { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' },
  ]);
}

// 每格：呼白氣（三嚿輪住由嘴飄出去、變大、變淡）
export function animateTundra(b, time) {
  const br = b.tundraDecor?.breath;
  if (!br) return;
  const cycle = 2.4;
  br.puffs.forEach((p, i) => {
    const k = ((time + i * 0.25) % cycle) / cycle;
    const on = k < 0.55;
    p.visible = on;
    if (!on) return;
    const f = k / 0.55;
    p.position.set(Math.sin(i * 2) * br.size * 0.06 * f, br.size * 0.15 * f, -br.size * 0.55 * f);
    p.scale.setScalar(br.size * (0.08 + f * 0.2));
    p.material.opacity = 0.55 * (1 - f);
  });
}
