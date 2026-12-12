// 🎅 Santa Boss Skin（小朋友 Issue #25：聖誕月曆 12 月 24 號）
// 解鎖咗（state.santaBossSkin = true）之後，行去任何一個生態區 Boss 隔籬撳 E 就輪住換皮膚（同 🤠 Cowboy 一齊輪，cowboyBossSkin.js 處理）
// 個樣（Issue #38 v2，bossSkinFit.js 度身）：聖誕帽 + 大白鬍鬚 + 紅短斗篷 + 皮帶 + 白毛袖口 + 黑靴 + 左手禮物袋；
//       ❄️ Ice Mammoth：紅披毯 + 金鈴 + 鞍邊禮物袋（詳情睇下面 hatOn 上面）
// 每個 Boss 自己記：state.bossSkins[biome] = 'santa'（同其他 Boss 皮膚共用）
//
// 用法：setBossSanta(b, true/false)；animateSanta(b, time)（cowboyBossSkin.js 嘅 update 叫）

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { short } from './format.js';
import { fitBoss, group } from './bossSkinFit.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
const M = {
  red: std(0xc8102e, { roughness: 0.85 }),
  redD: std(0x8e0c22, { roughness: 0.85 }),
  fur: std(0xfafafa, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.08 }),
  beard: std(0xf5f5f5, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.06 }),
  black: std(0x1c1c1c, { roughness: 0.45 }),
  gold: std(0xffc400, { metalness: 0.85, roughness: 0.25, emissive: 0x5a3c00, emissiveIntensity: 0.6 }),
  sack: std(0x8d5a2b, { roughness: 0.95 }),
  sackD: std(0x5d3a1a, { roughness: 0.95 }),
  giftG: std(0x2e7d32),
  giftB: std(0x1e88e5),
  ribbon: std(0xffd54f, { metalness: 0.4, roughness: 0.35 }),
};
const G = {
  box: new RoundedBoxGeometry(1, 1, 1, 2, 0.12),
  sharp: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.SphereGeometry(1, 14, 10),
  cone: new THREE.CylinderGeometry(0.02, 1, 1, 14).translate(0, 0.5, 0), // 尖頭向上，底喺 0
  frust: new THREE.CylinderGeometry(0.62, 1, 1, 14).translate(0, 0.5, 0),
  band: new THREE.CylinderGeometry(1, 1, 1, 18),
  bell: new THREE.SphereGeometry(1, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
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
const ctr = (bb) => bb.getCenter(new THREE.Vector3());
const sz = (bb) => bb.getSize(new THREE.Vector3());

// 🧩 Issue #38（小朋友：「the boss skins are too ugly」）：用 bossSkinFit.js 度身；唔再成件衫蓋晒（Boss 自己啲細節留返）
//   人形：聖誕帽（跟頭殼大細）+ 大白鬍鬚 + 紅色短斗篷（白毛邊，蓋膊頭）+ 黑皮帶金扣 + 白毛袖口 + 黑靴白毛邊 + 左手揸禮物袋
//   🦣 四隻腳：聖誕帽 + 紅披毯（白毛邊、金鈴）+ 頸掛一串金鈴 + 鞍邊兩袋禮物
//   ⛏️ 機械人：帽 + 駕駛艙底一圈白毛 + 披風 + 皮帶 + 背後禮物袋
function hatOn(F, hidden) {
  hidden.push(...F.hideHat());
  const H = F.skull;
  const c = ctr(H);
  const hw = F.headW;
  const hat = group(F.head, c.x, H.max.y - hw * 0.08, c.z + hw * 0.04);
  hat.rotation.x = 0.12;
  add(hat, G.frust, M.red, 0, 0, 0, hw * 0.52, hw * 0.55, hw * 0.52);
  const tipPivot = group(hat, 0, hw * 0.52, 0);
  add(tipPivot, G.cone, M.red, 0, 0, 0, hw * 0.32, hw * 0.62, hw * 0.32);
  add(tipPivot, G.ball, M.fur, 0, hw * 0.62, 0, hw * 0.13);
  tipPivot.rotation.set(0.9, 0, 0.35); // 尖向後擺低
  add(hat, G.band, M.fur, 0, 0.02 * hw, 0, hw * 0.6, hw * 0.2, hw * 0.6);
  return { hat, tipPivot };
}
function beardOn(F) {
  const H = F.skull;
  const c = ctr(H);
  const s = sz(H);
  const beard = group(F.head, c.x, F.mouthY + s.y * 0.06, F.faceZ - 0.02 * s.x);
  add(beard, G.box, M.beard, 0, -s.y * 0.16, s.z * 0.12, s.x * 1.02, s.y * 0.5, s.z * 0.3);
  add(beard, G.box, M.beard, 0, -s.y * 0.46, s.z * 0.08, s.x * 0.7, s.y * 0.3, s.z * 0.24);
  add(beard, G.box, M.beard, 0, -s.y * 0.64, s.z * 0.06, s.x * 0.36, s.y * 0.16, s.z * 0.2);
  for (const sd of [-1, 1]) add(beard, G.box, M.beard, sd * s.x * 0.17, s.y * 0.08, -s.z * 0.04, s.x * 0.36, s.y * 0.12, s.z * 0.12, 0, 0, sd * -0.25); // 鬚
  return beard;
}
// 禮物袋（中心喺 0，大細 k）
function sack(parent, k, x, y, z) {
  const g = group(parent, x, y, z);
  add(g, G.ball, M.sack, 0, -k * 0.55, 0, k * 0.5, k * 0.58, k * 0.46);
  add(g, G.band, M.sackD, 0, 0, 0, k * 0.14, k * 0.14, k * 0.14);
  add(g, G.box, M.giftG, -k * 0.12, k * 0.12, 0, k * 0.26, k * 0.26, k * 0.26, 0, 0.4, 0.2);
  add(g, G.sharp, M.ribbon, -k * 0.12, k * 0.12, 0, k * 0.27, k * 0.06, k * 0.27, 0, 0.4, 0.2);
  add(g, G.box, M.giftB, k * 0.14, k * 0.18, 0.02 * k, k * 0.22, k * 0.22, k * 0.22, 0.3, -0.3, -0.2);
  add(g, G.sharp, M.ribbon, k * 0.14, k * 0.18, 0.02 * k, k * 0.06, k * 0.23, k * 0.23, 0.3, -0.3, -0.2);
  return g;
}

// 人形／機械人：斗篷 + 皮帶 + 袖口 + 靴 + 袋
function humanSuit(F, b, parts) {
  const T = F.chest;
  const tc = ctr(T);
  const ts = F.chestSize;
  const coat = group(F.torso, tc.x, tc.y, tc.z);
  // 紅色短斗篷：蓋住膊頭 + 心口上面（白毛邊）
  const capeH = ts.y * 0.34;
  add(coat, G.box, M.red, 0, ts.y * 0.5 - capeH / 2 + ts.y * 0.03, 0, ts.x * 1.1, capeH, ts.z * 1.16);
  add(coat, G.box, M.fur, 0, ts.y * 0.5 - capeH + ts.y * 0.03, 0, ts.x * 1.14, ts.y * 0.07, ts.z * 1.2); // 斗篷毛邊
  add(coat, G.box, M.fur, 0, ts.y * 0.53, 0, ts.x * 0.62, ts.y * 0.08, ts.z * 1.04); // 毛領
  for (const y of [0.18, 0.02]) add(coat, G.ball, M.gold, 0, ts.y * y, -ts.z * 0.54, ts.x * 0.04); // 金鈕
  // 黑皮帶 + 金扣
  add(coat, G.box, M.black, 0, -ts.y * 0.32, 0, ts.x * 1.06, ts.y * 0.12, ts.z * 1.1);
  add(coat, G.box, M.gold, 0, -ts.y * 0.32, -ts.z * 0.56, ts.x * 0.24, ts.y * 0.16, 0.05);
  add(coat, G.box, M.black, 0, -ts.y * 0.32, -ts.z * 0.58, ts.x * 0.12, ts.y * 0.07, 0.04);
  parts.push(coat);
  // 膊頭：紅墊 + 白毛（機械人都有）
  for (const sh of F.shoulders) {
    const g = group(F.torso, sh.x, sh.y, sh.z);
    add(g, G.box, M.red, 0, -sh.w * 0.12, 0, sh.w * 1.08, sh.w * 0.3, sh.w * 1.08);
    add(g, G.box, M.fur, 0, -sh.w * 0.3, 0, sh.w * 1.12, sh.w * 0.1, sh.w * 1.12);
    parts.push(g);
  }
  // 手：白毛袖口（喺手腕）
  F.hands.forEach((h, i) => {
    const g = group(h.part, h.pos.x, h.pos.y + h.w * 0.42, h.pos.z);
    add(g, G.box, M.fur, 0, 0, 0, h.w * 1.22, h.w * 0.3, h.w * 1.22);
    parts.push(g);
    // 左手：揸住禮物袋
    if (i === 0) parts.push(sack(h.part, Math.max(ts.x * 0.62, h.w * 1.6), h.pos.x, h.pos.y - h.w * 0.25, h.pos.z));
  });
  if (!F.hands.length) parts.push(sack(F.torso, ts.x * 0.5, tc.x + ts.x * 0.1, tc.y + ts.y * 0.3, T.max.z + ts.x * 0.22)); // 冇手揸：孭喺背脊
  // 腳：黑靴 + 白毛邊（人形先着）
  if (F.kind === 'human' && !b.rig.yeti) {
    for (const { part, box } of F.feet) {
      const lc = ctr(box);
      const ls = sz(box);
      const bh = Math.min(ls.y * 0.3, ls.x * 0.9);
      const g = group(part, lc.x, box.min.y, lc.z);
      add(g, G.box, M.black, 0, bh / 2, -ls.z * 0.02, ls.x * 1.02, bh, ls.z * 1.1);
      add(g, G.box, M.fur, 0, bh, 0, ls.x * 1.14, bh * 0.26, ls.z * 1.18);
      parts.push(g);
    }
  }
}

// 四隻腳（❄️ Ice Mammoth）：紅披毯（白毛邊）+ 金鈴 + 鞍邊禮物袋 + 頸金鈴
function blanket(F, parts) {
  const T = F.chest;
  const tc = ctr(T);
  const ts = F.chestSize;
  const g = group(F.torso, tc.x, T.max.y + 0.08, tc.z + ts.z * 0.15);
  const D = ts.z * 0.52;
  add(g, G.box, M.red, 0, 0, 0, ts.x * 1.2, 0.14, D);
  add(g, G.box, M.gold, 0, 0.08, 0, ts.x * 1.22, 0.06, D * 0.1);
  for (const s of [-1, 1]) {
    add(g, G.box, M.red, s * ts.x * 0.59, -ts.y * 0.32, 0, 0.12, ts.y * 0.66, D);
    add(g, G.box, M.fur, s * ts.x * 0.6, -ts.y * 0.66, 0, 0.18, ts.y * 0.1, D * 1.04);
    for (let i = -2; i <= 2; i++) add(g, G.bell, M.gold, s * ts.x * 0.62, -ts.y * 0.74, i * D * 0.2, 0.12, 0.14, 0.12, Math.PI, 0, 0);
    // 鞍邊禮物袋
    const sk = sack(g, ts.y * 0.42, s * ts.x * 0.7, -ts.y * 0.12, D * 0.3);
    sk.rotation.z = s * 0.1;
  }
  add(g, G.box, M.fur, 0, 0.02, -D * 0.52, ts.x * 1.22, 0.18, 0.16);
  add(g, G.box, M.fur, 0, 0.02, D * 0.52, ts.x * 1.22, 0.18, 0.16);
  parts.push(g);
  // 頸：一條紅帶掛住金鈴（喺心口前面）
  const n = group(F.torso, tc.x, T.max.y - ts.y * 0.2, T.min.z - 0.04);
  add(n, G.box, M.red, 0, 0, 0.1, ts.x * 0.9, ts.y * 0.1, 0.3);
  add(n, G.box, M.fur, 0, ts.y * 0.06, 0.1, ts.x * 0.92, ts.y * 0.04, 0.32);
  for (let i = -3; i <= 3; i++) add(n, G.bell, M.gold, i * ts.x * 0.12, -ts.y * 0.08, -0.06, 0.13, 0.15, 0.13, Math.PI, 0, 0);
  parts.push(n);
}

function buildSanta(b) {
  const F = fitBoss(b);
  const parts = [];
  const hidden = [];
  const hat = F.head ? hatOn(F, hidden) : null;
  if (hat) parts.push(hat.hat);
  if (F.head && F.kind !== 'quad' && F.kind !== 'robot') parts.push(beardOn(F));
  if (F.kind === 'robot' && F.head) {
    // 機械人：駕駛艙底一圈白毛（好似 Santa 個領）
    const H = F.skull;
    const c = ctr(H);
    const s = sz(H);
    const ring = group(F.head, c.x, H.min.y, c.z);
    add(ring, G.box, M.fur, 0, 0, 0, s.x * 1.06, s.y * 0.14, s.z * 1.06);
    parts.push(ring);
  }
  if (F.kind === 'quad') {
    hidden.push(...F.hideBackCrystals());
    blanket(F, parts);
  }
  else humanSuit(F, b, parts);
  return { parts, hidden, tip: hat?.tipPivot };
}

export function setBossSanta(b, on) {
  if (!!b.santaSkin === on) return;
  b.santaSkin = on;
  if (on) {
    b.santaDecor = buildSanta(b);
    b.santaDecor.parts.forEach((p) => p.traverse((o) => (o.userData.santaDecor = o.userData.skinDecor = true)));
  } else {
    b.santaDecor?.parts.forEach((p) => p.removeFromParent());
    b.santaDecor?.hidden.forEach((m) => (m.visible = true));
    b.santaDecor = null;
  }
  b.label.userData.setLines?.([
    { text: `${on ? '🎅 SANTA ' : ''}BOSS: ${b.info.name}`, color: on ? '#ff8a80' : '#ff5252' },
    { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' },
  ]);
}

// 每格：聖誕帽個尖跟住擺
export function animateSanta(b, time) {
  const tip = b.santaDecor?.tip;
  if (!tip) return;
  const run = b.mode === 'chase' ? 1 : 0;
  tip.rotation.x = 0.9 + Math.sin(time * (2 + run * 8)) * (0.08 + run * 0.12);
  tip.rotation.z = 0.35 + Math.sin(time * 1.3) * 0.08;
}
