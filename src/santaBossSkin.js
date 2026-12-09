// 🎅 Santa Boss Skin（小朋友 Issue #25：聖誕月曆 12 月 24 號）
// 解鎖咗（state.santaBossSkin = true）之後，行去任何一個生態區 Boss 隔籬撳 E 就輪住換皮膚（同 🤠 Cowboy 一齊輪，cowboyBossSkin.js 處理）
// 個樣：原本頂帽收埋 → 聖誕帽（白毛邊、會擺嘅尖 + 白毛球）+ 大白鬍鬚 + 紅色聖誕衫褲（白毛門襟／衫腳／袖口）
//       + 黑皮帶金扣 + 黑靴白毛邊 + 背後一個禮物袋（有禮物露出嚟）；❄️ Ice Mammoth（四隻腳）就係一張紅色披毯 + 金鈴
// 每個 Boss 自己記：state.bossSkins[biome] = 'santa'（同其他 Boss 皮膚共用）
//
// 用法：setBossSanta(b, true/false)；animateSanta(b, time)（cowboyBossSkin.js 嘅 update 叫）

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { short } from './format.js';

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
// 一個部位「自己個 mesh」嘅框（唔計子物件），喺 part 嘅本地座標
function ownBox(part) {
  const mesh = part.isMesh ? part : part.children.find((c) => c.isMesh);
  if (!mesh?.geometry) return new THREE.Box3().setFromObject(part);
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox.clone();
  return mesh === part ? bb : bb.applyMatrix4(mesh.matrix);
}
const ctr = (bb) => bb.getCenter(new THREE.Vector3());
const sz = (bb) => bb.getSize(new THREE.Vector3());

function hatOn(head, hidden, k = 1) {
  // 收埋原本嘅帽（頭頂以上嘅零件）
  for (const ch of head.children) {
    if (ch.isMesh && ch.position.y > 0.28 && ch.visible) {
      ch.visible = false;
      hidden.push(ch);
    }
  }
  const H = ownBox(head);
  const c = ctr(H);
  const s = sz(H);
  const hw = Math.max(s.x, s.z) * k;
  const hat = new THREE.Group();
  hat.position.set(c.x, H.max.y - hw * 0.06, c.z + hw * 0.04);
  hat.rotation.x = 0.12;
  head.add(hat);
  add(hat, G.frust, M.red, 0, 0, 0, hw * 0.5, hw * 0.55, hw * 0.5);
  const tipPivot = new THREE.Group();
  tipPivot.position.set(0, hw * 0.52, 0);
  hat.add(tipPivot);
  add(tipPivot, G.cone, M.red, 0, 0, 0, hw * 0.31, hw * 0.62, hw * 0.31);
  add(tipPivot, G.ball, M.fur, 0, hw * 0.62, 0, hw * 0.13);
  tipPivot.rotation.set(0.9, 0, 0.35); // 尖向後擺低
  add(hat, G.band, M.fur, 0, 0.02, 0, hw * 0.57, hw * 0.2, hw * 0.57);
  // 大白鬍鬚 + 鬚（喺嘴下面，唔遮對紅眼）：貼喺個頭最前面嘅零件前面（例如 Lumberjack 原本啡色鬍鬚都遮埋）
  let front = H.min.z;
  head.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(head.matrixWorld).invert();
  for (const ch of head.children) {
    if (!ch.isMesh || !ch.visible || ch.position.y > c.y) continue;
    const bb = new THREE.Box3().setFromObject(ch).applyMatrix4(inv);
    if (bb.max.x - bb.min.x > s.x * 0.3) front = Math.min(front, bb.min.z);
  }
  const beard = new THREE.Group();
  beard.position.set(c.x, H.min.y + s.y * 0.38, front);
  head.add(beard);
  add(beard, G.box, M.beard, 0, -s.y * 0.22, s.z * 0.1, s.x * 1.04, s.y * 0.72, s.z * 0.3);
  add(beard, G.box, M.beard, 0, -s.y * 0.6, s.z * 0.04, s.x * 0.7, s.y * 0.34, s.z * 0.26);
  for (const sd of [-1, 1]) add(beard, G.box, M.beard, sd * s.x * 0.17, s.y * 0.04, -s.z * 0.06, s.x * 0.36, s.y * 0.13, s.z * 0.12, 0, 0, sd * -0.25);
  add(beard, G.ball, M.redD, 0, s.y * 0.14, -s.z * 0.08, s.x * 0.08, s.x * 0.07, s.x * 0.06); // 紅鼻
  return { hat, beard, tipPivot };
}

// 人形 Boss：聖誕衫褲 + 皮帶 + 靴 + 禮物袋
function humanSuit(rig, parts) {
  const T = ownBox(rig.torso);
  const tc = ctr(T);
  const ts = sz(T);
  const coat = new THREE.Group();
  coat.position.copy(tc);
  rig.torso.add(coat);
  add(coat, G.box, M.red, 0, 0, 0, ts.x * 1.06, ts.y * 1.03, ts.z * 1.12);
  add(coat, G.sharp, M.fur, 0, 0, -ts.z * 0.57, ts.x * 0.16, ts.y * 1.0, 0.06); // 門襟白毛
  add(coat, G.box, M.fur, 0, -ts.y * 0.5, 0, ts.x * 1.12, ts.y * 0.13, ts.z * 1.2); // 衫腳白毛
  add(coat, G.box, M.fur, 0, ts.y * 0.5, 0, ts.x * 0.7, ts.y * 0.08, ts.z * 1.14); // 領
  add(coat, G.box, M.black, 0, -ts.y * 0.24, 0, ts.x * 1.1, ts.y * 0.13, ts.z * 1.18); // 皮帶
  add(coat, G.box, M.gold, 0, -ts.y * 0.24, -ts.z * 0.6, ts.x * 0.24, ts.y * 0.17, 0.05);
  add(coat, G.box, M.black, 0, -ts.y * 0.24, -ts.z * 0.63, ts.x * 0.12, ts.y * 0.08, 0.03);
  for (const y of [0.3, 0.1]) add(coat, G.ball, M.black, 0, ts.y * y, -ts.z * 0.6, 0.05);
  // 背後禮物袋（斜斜孭住，有禮物露出嚟）
  const sack = new THREE.Group();
  sack.position.set(ts.x * 0.12, ts.y * 0.05, ts.z * 0.5 + ts.x * 0.32);
  sack.rotation.z = -0.25;
  coat.add(sack);
  add(sack, G.ball, M.sack, 0, 0, 0, ts.x * 0.5, ts.y * 0.55, ts.x * 0.36);
  add(sack, G.band, M.sackD, 0, ts.y * 0.5, 0, ts.x * 0.16, ts.y * 0.1, ts.x * 0.16);
  add(sack, G.box, M.giftG, -ts.x * 0.12, ts.y * 0.6, 0, ts.x * 0.26, ts.x * 0.26, ts.x * 0.26, 0, 0.4, 0.2);
  add(sack, G.sharp, M.ribbon, -ts.x * 0.12, ts.y * 0.6, 0, ts.x * 0.27, ts.x * 0.06, ts.x * 0.27, 0, 0.4, 0.2);
  add(sack, G.box, M.giftB, ts.x * 0.14, ts.y * 0.66, 0.02, ts.x * 0.22, ts.x * 0.22, ts.x * 0.22, 0.3, -0.3, -0.2);
  add(sack, G.sharp, M.ribbon, ts.x * 0.14, ts.y * 0.66, 0.02, ts.x * 0.06, ts.x * 0.23, ts.x * 0.23, 0.3, -0.3, -0.2);
  // 繩（由膊頭斜落）
  add(coat, G.sharp, M.sackD, ts.x * 0.05, ts.y * 0.15, -ts.z * 0.58, ts.x * 0.08, ts.y * 1.05, 0.04, 0, 0, 0.75);
  parts.push(coat);
  // 手：紅袖 + 白毛袖口（+ 黑手套）
  for (const arm of rig.arms || []) {
    const meshes = arm.children.filter((c) => c.isMesh);
    if (!meshes.length) continue;
    const sleeve = meshes[0];
    if (!sleeve.geometry.boundingBox) sleeve.geometry.computeBoundingBox();
    const A = sleeve.geometry.boundingBox.clone().applyMatrix4(sleeve.matrix);
    const ac = ctr(A);
    const as = sz(A);
    const g = new THREE.Group();
    arm.add(g);
    add(g, G.box, M.red, ac.x, ac.y, ac.z, as.x * 1.08, as.y * 1.02, as.z * 1.08);
    add(g, G.box, M.fur, ac.x, A.min.y + as.y * 0.06, ac.z, as.x * 1.22, as.y * 0.17, as.z * 1.22);
    if (meshes[1]) {
      const hand = meshes[1];
      if (!hand.geometry.boundingBox) hand.geometry.computeBoundingBox();
      const Hd = hand.geometry.boundingBox.clone().applyMatrix4(hand.matrix);
      const hs = sz(Hd);
      add(g, G.box, M.black, ...ctr(Hd).toArray(), hs.x * 1.08, hs.y * 1.05, hs.z * 1.08);
    }
    parts.push(g);
  }
  // 腳：紅褲 + 黑靴白毛邊
  for (const leg of rig.legs || []) {
    const mesh = leg.children.find((c) => c.isMesh);
    if (!mesh) continue;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const L = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrix);
    const lc = ctr(L);
    const ls = sz(L);
    const g = new THREE.Group();
    leg.add(g);
    add(g, G.box, M.red, lc.x, lc.y + ls.y * 0.12, lc.z, ls.x * 1.06, ls.y * 0.8, ls.z * 1.06);
    add(g, G.box, M.black, lc.x, L.min.y + ls.y * 0.12, lc.z - ls.z * 0.06, ls.x * 1.14, ls.y * 0.42, ls.z * 1.28);
    add(g, G.box, M.fur, lc.x, L.min.y + ls.y * 0.36, lc.z, ls.x * 1.24, ls.y * 0.12, ls.z * 1.24);
    parts.push(g);
  }
}

// 四隻腳（❄️ Ice Mammoth）：紅披毯（白毛邊）+ 金鈴
function blanket(rig, parts) {
  const body = rig.torso;
  const T = ownBox(body);
  const tc = ctr(T);
  const ts = sz(T);
  const g = new THREE.Group();
  g.position.set(tc.x, T.max.y, tc.z);
  body.add(g);
  add(g, G.box, M.red, 0, -ts.y * 0.04, 0, ts.x * 1.04, ts.y * 0.1, ts.z * 0.6);
  for (const s of [-1, 1]) {
    add(g, G.box, M.red, s * ts.x * 0.53, -ts.y * 0.3, 0, ts.x * 0.04, ts.y * 0.5, ts.z * 0.6);
    add(g, G.box, M.fur, s * ts.x * 0.56, -ts.y * 0.58, 0, ts.x * 0.08, ts.y * 0.1, ts.z * 0.66);
    for (let i = -1; i <= 1; i++) add(g, G.bell, M.gold, s * ts.x * 0.58, -ts.y * 0.68, i * ts.z * 0.2, ts.x * 0.06, ts.x * 0.07, ts.x * 0.06, Math.PI, 0, 0);
  }
  add(g, G.box, M.gold, 0, 0.02, 0, ts.x * 0.25, ts.y * 0.06, ts.z * 0.64);
  parts.push(g);
}

function buildSanta(b) {
  const { rig } = b;
  b.group.updateMatrixWorld(true);
  const parts = [];
  const hidden = [];
  const quad = b.biome === 7 && !rig.yeti; // ❄️ Ice Mammoth（四隻腳；🦍 Issue #38：Yeti 係兩隻腳）
  const hat = rig.head ? hatOn(rig.head, hidden, quad ? 0.8 : 1) : null;
  if (hat) parts.push(hat.hat, hat.beard);
  if (quad) blanket(rig, parts);
  else humanSuit(rig, parts);
  return { parts, hidden, tip: hat?.tipPivot };
}

export function setBossSanta(b, on) {
  if (!!b.santaSkin === on) return;
  b.santaSkin = on;
  if (on) {
    b.santaDecor = buildSanta(b);
    b.santaDecor.parts.forEach((p) => p.traverse((o) => (o.userData.santaDecor = true)));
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
