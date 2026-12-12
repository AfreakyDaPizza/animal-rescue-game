// 📜 Bounty Boss Skin v2（小朋友 Issue #38 2026-12-12：「the boss skins are too ugly look at the mammoth」）
// 舊版喺 dimension/bunkerHunt/rewardModels.js（setBossBounty，Gunner 店預覽仲用緊）；遊戲入面嘅 Boss 改用呢個（cowboyBossSkin.js 輪）
// 用 bossSkinFit.js 度身：
//   人形：黑色闊邊 outlaw 帽（銀扣帶、跟頭殼大細）+ 紅點點頸巾遮住下半塊面 + 斜孭子彈帶（金幣）+ 腰間槍套（冇槍，係一袋 $ 錢）
//         + 左手揸住一袋 $ 金幣 + 頭頂（名牌上面）浮住一張 WANTED 海報（Boss 名）+ 警長星
//   🦣 四隻腳：outlaw 帽 + 心口紅頸巾 + 背上兩邊掛住鞍袋（金幣跌出嚟）+ 一條子彈帶圍住個身 + WANTED 海報
//   ⛏️ 機械人：帽 + 頸巾（駕駛艙底）+ 子彈帶 + 海報
// 用法：setBossBounty(b, true/false)；animateBounty(b, time)；state.bossSkins[biome] = 'bounty'
import * as THREE from 'three';
import { short } from './format.js';
import { fitBoss, group, addMesh as add } from './bossSkinFit.js';
import { posterTex } from './dimension/bunkerHunt/rewardModels.js';

const PI = Math.PI;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
let M = null;
const mats = () => (M ??= {
  hat: std(0x1f1a17),
  band: std(0x0d0d0d, { roughness: 0.6 }),
  silver: std(0xcfd8dc, { metalness: 0.6, roughness: 0.3, emissive: 0x37474f, emissiveIntensity: 0.3 }),
  red: std(0xb71c1c, { roughness: 0.85 }),
  dots: std(0xffffff, { roughness: 0.8 }),
  leather: std(0x4e342e, { roughness: 0.85 }),
  leatherL: std(0x8d6e63, { roughness: 0.85 }),
  bag: std(0xc8a165, { roughness: 0.95 }),
  gold: std(0xffc93c, { metalness: 0.7, roughness: 0.3, emissive: 0x6b4a00, emissiveIntensity: 0.5 }),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  coin: new THREE.CylinderGeometry(1, 1, 1, 10),
  tri: new THREE.ConeGeometry(1, 1, 3),
  ball: new THREE.SphereGeometry(1, 12, 9),
  brim: (() => {
    const g = new THREE.CylinderGeometry(1, 1, 0.06, 28);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.max(0, Math.abs(p.getX(i)) - 0.45) ** 2 * 0.8);
    g.computeVertexNormals();
    return g;
  })(),
  star: (() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2 + PI / 2;
      const r = i % 2 ? 0.5 : 1;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false }).translate(0, 0, -0.09);
  })(),
});

function outlawHat(F, hidden) {
  const m = mats();
  hidden.push(...F.hideHat());
  const H = F.skull;
  const w = F.headW;
  const hat = group(F.head, (H.min.x + H.max.x) / 2, H.max.y - w * 0.05, (H.min.z + H.max.z) / 2);
  hat.rotation.set(-0.1, 0, 0.08);
  add(hat, m.brim, m.hat, 0, 0, 0, w * 0.95, w * 0.95, w * 0.9);
  add(hat, m.cyl, m.hat, 0, w * 0.22, 0, w * 0.46, w * 0.44, w * 0.42);
  add(hat, m.box, m.band, 0, w * 0.43, 0, w * 0.16, w * 0.08, w * 0.6); // 頂凹
  add(hat, m.cyl, m.band, 0, w * 0.06, 0, w * 0.47, w * 0.1, w * 0.43);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI - PI;
    add(hat, m.coin, m.silver, Math.cos(a) * w * 0.47, w * 0.06, Math.sin(a) * w * 0.43, w * 0.05, w * 0.015, w * 0.05, PI / 2, 0, -a - PI / 2);
  }
  return hat;
}
// 紅點點頸巾：遮住下半塊面（人形）
function maskOn(F) {
  const m = mats();
  const H = F.skull;
  const c = H.getCenter(new THREE.Vector3());
  const s = H.getSize(new THREE.Vector3());
  const g = group(F.head, c.x, 0, 0);
  const y = F.mouthY + s.y * 0.04;
  const front = F.faceZ - s.z * 0.02;
  add(g, m.box, m.red, 0, y, (front + H.max.z) / 2 + s.z * 0.02, s.x * 1.06, s.y * 0.34, H.max.z - front + s.z * 0.06);
  add(g, m.tri, m.red, 0, y - s.y * 0.3, front - s.z * 0.02, s.x * 0.45, s.y * 0.36, s.z * 0.05, PI, PI / 3, 0);
  for (const [dx, dy] of [[-0.25, 0.06], [0.22, -0.04], [0, -0.1], [0.32, 0.1], [-0.12, 0.12]]) add(g, m.box, m.dots, dx * s.x, y + dy * s.y, front - s.z * 0.045, s.x * 0.04, s.x * 0.04, s.x * 0.01);
  return g;
}
// 一袋金幣（$）：中心喺袋口，大細 k
function moneyBag(parent, k, x, y, z) {
  const m = mats();
  const g = group(parent, x, y, z);
  add(g, m.ball, m.bag, 0, -k * 0.5, 0, k * 0.42, k * 0.48, k * 0.4);
  add(g, m.cyl, m.leather, 0, -k * 0.02, 0, k * 0.13, k * 0.1, k * 0.13);
  add(g, m.cyl, m.bag, 0, k * 0.08, 0, k * 0.17, k * 0.12, k * 0.17);
  // $ 字（三嚿金條）
  add(g, m.box, m.gold, 0, -k * 0.5, -k * 0.4, k * 0.2, k * 0.05, k * 0.03);
  add(g, m.box, m.gold, 0, -k * 0.4, -k * 0.4, k * 0.05, k * 0.25, k * 0.03, 0, 0, 0.4);
  add(g, m.box, m.gold, 0, -k * 0.5, -k * 0.41, k * 0.03, k * 0.42, k * 0.03);
  for (let i = 0; i < 3; i++) add(g, m.coin, m.gold, (i - 1) * k * 0.12, k * 0.12 + i * k * 0.02, (i % 2) * k * 0.05, k * 0.08, k * 0.025, k * 0.08, 0.3 * i, 0, 0.2);
  return g;
}
// 斜孭子彈帶（前後兩幅，前面一排金幣）
function bandolier(F, parent, ts, L, ang) {
  const m = mats();
  const g = group(parent);
  for (const zs of [-1, 1]) {
    const strap = group(g, 0, 0, zs * ts.z * 0.53);
    strap.rotation.z = zs * ang;
    add(strap, m.box, m.leather, 0, 0, 0, Math.min(ts.x, ts.y) * 0.16, L, 0.05);
    if (zs < 0) for (let i = 0; i < 7; i++) add(strap, m.coin, m.gold, 0, -L * 0.4 + i * L * 0.13, -0.04, Math.min(ts.x, ts.y) * 0.05, 0.03, Math.min(ts.x, ts.y) * 0.05, PI / 2, 0, 0);
  }
  return g;
}

function buildBountyDecor(b) {
  const m = mats();
  const F = fitBoss(b);
  const parts = [];
  const hidden = [];
  const T = F.chest;
  const tc = T.getCenter(new THREE.Vector3());
  const ts = F.chestSize;
  if (F.head) parts.push(outlawHat(F, hidden));
  if (F.kind === 'quad') {
    hidden.push(...F.hideBackCrystals());
    // 心口紅頸巾
    const n = group(F.torso, tc.x, T.max.y - ts.y * 0.18, T.min.z);
    add(n, m.box, m.red, 0, 0, 0.12, ts.x * 0.86, ts.y * 0.14, 0.4);
    add(n, m.tri, m.red, 0, -ts.y * 0.26, -0.06, ts.x * 0.3, ts.y * 0.4, 0.08, PI, 0, 0);
    parts.push(n);
    // 一條子彈帶圍住個身 + 兩邊鞍袋
    const g = group(F.torso, tc.x, T.max.y + 0.05, tc.z + ts.z * 0.15);
    add(g, m.box, m.leather, 0, 0, 0, ts.x * 1.2, 0.1, ts.z * 0.12);
    for (let i = -3; i <= 3; i++) add(g, m.coin, m.gold, i * ts.x * 0.12, 0.07, 0, 0.1, 0.03, 0.1);
    for (const s of [-1, 1]) {
      add(g, m.box, m.leather, s * ts.x * 0.6, -ts.y * 0.45, 0, 0.08, ts.y * 0.9, ts.z * 0.12);
      const bag = group(g, s * ts.x * 0.66, -ts.y * 0.28, ts.z * 0.12);
      add(bag, m.box, m.leatherL, 0, 0, 0, 0.3, ts.y * 0.38, ts.z * 0.2);
      add(bag, m.box, m.leather, s * 0.02, ts.y * 0.14, 0, 0.32, ts.y * 0.12, ts.z * 0.21);
      add(bag, m.box, m.gold, s * 0.16, ts.y * 0.14, 0, 0.03, 0.08, 0.08);
      for (let i = 0; i < 3; i++) add(bag, m.coin, m.gold, s * 0.12, ts.y * 0.2 + i * 0.03, (i - 1) * 0.1, 0.09, 0.025, 0.09, 0.4, 0, 0.3 * i);
      parts.push(bag);
    }
    parts.push(g);
  } else {
    if (F.head && F.kind !== 'robot') parts.push(maskOn(F));
    else if (F.head) {
      // 機械人：駕駛艙底紅頸巾
      const H = F.skull;
      const s = H.getSize(new THREE.Vector3());
      const g = group(F.head, (H.min.x + H.max.x) / 2, H.min.y, (H.min.z + H.max.z) / 2);
      add(g, m.box, m.red, 0, 0, 0, s.x * 1.04, s.y * 0.14, s.z * 1.04);
      add(g, m.tri, m.red, 0, -s.y * 0.2, -s.z * 0.52, s.x * 0.3, s.y * 0.36, 0.06, PI, 0, 0);
      parts.push(g);
    }
    const g = group(F.torso, tc.x, tc.y, tc.z);
    parts.push(g);
    bandolier(F, g, ts, Math.hypot(ts.x, ts.y), Math.atan2(ts.x, ts.y));
    // 皮帶 + 警長星（倒轉：佢係壞人，星係「通緝」金星）
    add(g, m.box, m.leather, 0, -ts.y * 0.36, 0, ts.x * 1.06, ts.y * 0.1, ts.z * 1.08);
    add(g, m.box, m.silver, 0, -ts.y * 0.36, -ts.z * 0.55, ts.x * 0.18, ts.y * 0.12, 0.04);
    // 左手：一袋金幣
    const h = F.hands[0];
    if (h) parts.push(moneyBag(h.part, Math.max(ts.x * 0.55, h.w * 1.5), h.pos.x, h.pos.y - h.w * 0.25, h.pos.z));
    else parts.push(moneyBag(F.torso, ts.x * 0.45, T.max.x + ts.x * 0.12, T.min.y + ts.y * 0.3, tc.z));
  }
  // 📜 WANTED 海報：浮喺名牌上面（唔遮住啲字）；冇名牌（預覽）就跟住個頭
  const pt = posterTex('boss', b.info?.name || 'BOSS', 'REWARD: 1 BOUNTY');
  const pm = new THREE.MeshStandardMaterial({ map: pt, emissive: 0xffffff, emissiveMap: pt, emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.8 });
  const overLabel = b.label && b.label.parent === b.group;
  const pw = 1.5;
  const poster = new THREE.Group();
  poster.position.set(0, overLabel ? b.label.position.y + pw * 1.05 : F.top * 1.1 + pw, 0);
  b.group.add(poster);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(pw, pw * 1.375), pm);
  sheet.rotation.y = PI;
  poster.add(sheet);
  for (const sx of [-1, 1]) add(poster, m.ball, m.silver, sx * pw * 0.4, pw * 0.6, 0, 0.05, 0.05, 0.05); // 釘
  const star = add(poster, m.star, m.gold, 0, pw * 0.95, 0, pw * 0.2, pw * 0.2, pw * 0.2);
  poster.userData.base = poster.position.y;
  poster.userData.amp = pw * 0.06;
  parts.push(poster);
  return { parts, hidden, poster, star };
}

export function setBossBounty(b, on) {
  if (!!b.bountySkin === on) return;
  b.bountySkin = on;
  if (on) {
    b.bountyDecor = buildBountyDecor(b);
    b.bountyDecor.parts.forEach((p) => p.traverse((o) => (o.userData.bountyDecor = o.userData.skinDecor = true)));
  } else {
    b.bountyDecor?.parts.forEach((p) => p.removeFromParent());
    b.bountyDecor?.hidden.forEach((m) => (m.visible = true));
    b.bountyDecor = null;
  }
  b.label?.userData.setLines?.([
    { text: `${on ? '📜 WANTED ' : ''}BOSS: ${b.info.name}`, color: on ? '#ffca28' : '#ff5252' },
    { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' },
  ]);
}
// 每格：海報上下浮 + 搖、星轉
export function animateBounty(b, time) {
  const d = b.bountyDecor;
  if (!d?.poster) return;
  d.poster.position.y = d.poster.userData.base + Math.sin(time * 1.6) * d.poster.userData.amp;
  d.poster.rotation.y = Math.sin(time * 0.7) * 0.5;
  d.poster.rotation.z = Math.sin(time * 1.3) * 0.05;
  d.star.rotation.y = time * 2.5;
}
