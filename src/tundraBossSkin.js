// 🦴 Tundra Boss Skin（小朋友 Issue #25：Seasonal Shop 500 🌸「WHICH GIVES A CAVEMAN SNOWY LOOK」）
// 買咗（state.tundraBossSkin = true）之後，行去任何一個生態區 Boss 隔籬撳 E 輪住換（同 🤠 Cowboy／🎅 Santa 一齊輪，cowboyBossSkin.js 處理）
// 個樣：原本頂帽收埋 → 亂蓬蓬雪白頭髮（頂有積雪）+ 長毛獸皮頭帶（獸牙）+ 大毛鬍鬚吊住冰柱 + 會呼白氣
//       + 斜斜一邊膊嘅灰白獸皮（膊頭積雪、骨頭扣）+ 獸皮腰帶 + 毛手袖 + 右手揸住一支大骨棒 + 毛靴（頂積雪）
//       ❄️ Ice Mammoth（四隻腳）：背脊一大張獸皮毯（積雪 + 冰柱 + 骨頭串）+ 頸掛一串獸牙
// 每個 Boss 自己記：state.bossSkins[biome] = 'tundra'（同其他 Boss 皮膚共用）
//
// 用法：setBossTundra(b, true/false)；animateTundra(b, time)（cowboyBossSkin.js 嘅 update 叫）

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { short } from './format.js';
import { fur } from './rangerTextures.js';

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
function ownBox(part) {
  const mesh = part.isMesh ? part : part.children.find((c) => c.isMesh);
  if (!mesh?.geometry) return new THREE.Box3().setFromObject(part);
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox.clone();
  return mesh === part ? bb : bb.applyMatrix4(mesh.matrix);
}
const ctr = (bb) => bb.getCenter(new THREE.Vector3());
const sz = (bb) => bb.getSize(new THREE.Vector3());
const meshBox = (mesh) => {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrix);
};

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

function headDecor(head, hidden, parts, k = 1) {
  for (const ch of head.children) {
    if (ch.isMesh && ch.position.y > 0.28 && ch.visible) {
      ch.visible = false;
      hidden.push(ch);
    }
  }
  const H = ownBox(head);
  const c = ctr(H);
  const s = sz(H);
  const w = Math.max(s.x, s.z) * k;
  const g = new THREE.Group();
  head.add(g);
  // 亂蓬蓬頭髮：頂 + 兩邊 + 後面一嚿嚿（斜斜，大細唔同）+ 頂嘅積雪
  const top = H.max.y;
  add(g, G.shag, M.hair, c.x, top + w * 0.06, c.z + w * 0.04, w * 1.1, w * 0.26, w * 1.08);
  const tufts = [[-0.42, 0.02, -0.25, 0.5], [0.42, 0.0, -0.2, -0.5], [-0.3, 0.1, 0.35, 0.3], [0.3, 0.08, 0.38, -0.3], [0, 0.12, 0.45, 0], [-0.5, -0.18, 0.1, 0.2], [0.5, -0.2, 0.12, -0.2]];
  for (const [x, y, z, r] of tufts) add(g, G.shag, M.hair, c.x + x * w, top + y * w, c.z + z * w, w * 0.32, w * 0.34, w * 0.28, 0.2, 0, r);
  // 長長亂髮：兩邊吊落嚟 + 後面一大片（去到膊頭）
  for (const sd of [-1, 1]) {
    add(g, G.shag, M.hair, c.x + sd * w * 0.52, top - w * 0.42, c.z + w * 0.1, w * 0.18, w * 0.75, w * 0.7, 0, 0, sd * 0.08);
    add(g, G.shag, M.hair, c.x + sd * w * 0.5, top - w * 0.85, c.z + w * 0.22, w * 0.16, w * 0.3, w * 0.4, 0.2, 0, sd * 0.25);
  }
  add(g, G.shag, M.hair, c.x, top - w * 0.5, c.z + w * 0.55, w * 1.04, w * 0.95, w * 0.2);
  for (let i = 0; i < 5; i++) add(g, G.fang, M.hair, c.x + (i - 2) * w * 0.22, top - w * 1.02, c.z + w * 0.56, w * 0.1, w * 0.28, w * 0.07, Math.PI, 0, (i - 2) * 0.12);
  for (let i = 0; i < 5; i++) add(g, G.fang, M.hair, c.x + (i - 2) * w * 0.2, top + w * 0.2, c.z - w * 0.3 + Math.abs(i - 2) * w * 0.05, w * 0.09, w * 0.22, w * 0.09, -0.5, 0, (i - 2) * 0.25);
  add(g, G.shag, M.snow, c.x, top + w * 0.2, c.z + w * 0.06, w * 0.9, w * 0.12, w * 0.86);
  // 獸皮頭帶 + 前面一隻大獸牙
  add(g, G.box, M.peltD, c.x, top - w * 0.12, c.z, w * 1.06, w * 0.14, w * 1.06);
  add(g, G.fang, M.bone, c.x, top - w * 0.2, H.min.z - w * 0.04, w * 0.07, w * 0.22, w * 0.07, Math.PI, 0, 0);
  // 鬍鬚：喺嘴下面，前面最出嗰件前面
  let front = H.min.z;
  head.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(head.matrixWorld).invert();
  for (const ch of head.children) {
    if (!ch.isMesh || !ch.visible || ch.position.y > c.y || ch.userData.tundraDecor) continue;
    const bb = new THREE.Box3().setFromObject(ch).applyMatrix4(inv);
    if (bb.max.x - bb.min.x > s.x * 0.3) front = Math.min(front, bb.min.z);
  }
  const beard = new THREE.Group();
  beard.position.set(c.x, H.min.y + s.y * 0.36, front);
  head.add(beard);
  add(beard, G.shag, M.hair, 0, -s.y * 0.24, s.z * 0.1, s.x * 1.08, s.y * 0.7, s.z * 0.32);
  add(beard, G.shag, M.hair, 0, -s.y * 0.66, s.z * 0.04, s.x * 0.66, s.y * 0.4, s.z * 0.26, 0, 0, 0.08);
  for (const sd of [-1, 1]) add(beard, G.shag, M.hair, sd * s.x * 0.3, -s.y * 0.6, s.z * 0.06, s.x * 0.28, s.y * 0.36, s.z * 0.24, 0, 0, sd * 0.25);
  // 鬍鬚吊住冰柱
  for (const [x, l] of [[-0.25, 0.22], [-0.08, 0.3], [0.1, 0.26], [0.27, 0.18]]) add(beard, G.icicle, M.ice, x * s.x, -s.y * 0.86 - l * s.y * 0.5, s.z * 0.04, s.x * 0.05, l * s.y, s.x * 0.05);
  // 白氣（嘴前面）：三嚿會慢慢飄、大、淡
  const breath = new THREE.Group();
  breath.position.set(0, s.y * 0.02, -s.z * 0.2);
  beard.add(breath);
  const puffs = [0, 1, 2].map(() => add(breath, G.puff, M.breath.clone(), 0, 0, 0, s.x * 0.12));
  parts.push(g, beard);
  return { puffs, size: s.x };
}

// 人形 Boss：一邊膊獸皮 + 積雪 + 骨扣 + 獸皮腰帶 + 毛手袖 + 骨棒 + 毛靴
function caveSuit(rig, parts) {
  const T = ownBox(rig.torso);
  const tc = ctr(T);
  const ts = sz(T);
  const pelt = new THREE.Group();
  pelt.position.copy(tc);
  rig.torso.add(pelt);
  // 斜孭嘅獸皮（由左膊到右腰），前後兩幅 + 毛邊鋸齒
  add(pelt, G.shag, M.pelt, 0, ts.y * 0.02, 0, ts.x * 1.14, ts.y * 1.06, ts.z * 1.22); // 成件獸皮衫（遮住原本件衫）
  add(pelt, G.shag, M.pelt, -ts.x * 0.28, ts.y * 0.36, 0, ts.x * 0.5, ts.y * 0.34, ts.z * 1.2, 0, 0, 0.35);
  for (let i = 0; i < 6; i++) add(pelt, G.fang, M.pelt, -ts.x * 0.42 + i * ts.x * 0.17, -ts.y * 0.5, -ts.z * 0.45, ts.x * 0.08, ts.y * 0.16, ts.x * 0.05, Math.PI, 0, (i % 2 ? 0.2 : -0.2));
  for (let i = 0; i < 6; i++) add(pelt, G.fang, M.pelt, -ts.x * 0.42 + i * ts.x * 0.17, -ts.y * 0.5, ts.z * 0.45, ts.x * 0.08, ts.y * 0.16, ts.x * 0.05, Math.PI, 0, (i % 2 ? -0.2 : 0.2));
  // 深色斑（似動物皮）
  for (const [x, y] of [[0.22, 0.1], [-0.15, -0.2], [0.3, -0.25]]) add(pelt, G.box, M.peltD, x * ts.x, y * ts.y, -ts.z * 0.58, ts.x * 0.2, ts.y * 0.14, 0.03);
  // 膊頭積雪
  add(pelt, G.shag, M.snow, -ts.x * 0.3, ts.y * 0.52, 0, ts.x * 0.46, ts.y * 0.08, ts.z * 1.06);
  add(pelt, G.shag, M.snow, ts.x * 0.3, ts.y * 0.47, 0, ts.x * 0.34, ts.y * 0.06, ts.z * 0.9);
  // 骨頭扣（左膊前面）
  add(pelt, G.cyl, M.bone, -ts.x * 0.24, ts.y * 0.3, -ts.z * 0.62, ts.x * 0.04, ts.y * 0.22, ts.x * 0.04, 0, 0, 1.2);
  for (const sx of [-1, 1]) add(pelt, G.ball, M.bone, -ts.x * 0.24 + sx * ts.y * 0.1, ts.y * 0.3 + sx * ts.y * 0.04, -ts.z * 0.62, ts.x * 0.045);
  // 獸皮腰帶 + 獸牙
  add(pelt, G.box, M.leather, 0, -ts.y * 0.3, 0, ts.x * 1.12, ts.y * 0.12, ts.z * 1.22);
  for (let i = -2; i <= 2; i++) add(pelt, G.fang, M.bone, i * ts.x * 0.14, -ts.y * 0.42, -ts.z * 0.62, ts.x * 0.04, ts.y * 0.12, ts.x * 0.04, Math.PI, 0, 0);
  // 獸皮短裙（腰帶下面，遮住褲頭）+ 毛邊鋸齒
  add(pelt, G.shag, M.pelt, 0, -ts.y * 0.52, 0, ts.x * 1.18, ts.y * 0.26, ts.z * 1.26);
  for (let i = 0; i < 7; i++) for (const zs of [-1, 1]) add(pelt, G.fang, M.pelt, -ts.x * 0.48 + i * ts.x * 0.16, -ts.y * 0.68, zs * ts.z * 0.52, ts.x * 0.08, ts.y * 0.14, ts.x * 0.05, Math.PI, 0, (i % 2 ? 0.2 : -0.2));
  // 背後吊兩支冰柱（由獸皮毛邊）
  for (const x of [-0.25, 0.2]) add(pelt, G.icicle, M.ice, x * ts.x, -ts.y * 0.6, ts.z * 0.5, ts.x * 0.05, ts.y * 0.24, ts.x * 0.05);
  parts.push(pelt);
  // 手：毛手袖（前臂）+ 右手骨棒
  (rig.arms || []).forEach((arm, ai) => {
    const meshes = arm.children.filter((c) => c.isMesh);
    if (!meshes.length) return;
    const A = meshBox(meshes[0]);
    const ac = ctr(A);
    const as = sz(A);
    const g = new THREE.Group();
    arm.add(g);
    add(g, G.shag, M.pelt, ac.x, ac.y, ac.z, as.x * 1.12, as.y * 1.02, as.z * 1.12); // 成條毛袖（遮住原本件衫）
    add(g, G.shag, M.pelt, ac.x, A.max.y + as.y * 0.02, ac.z, as.x * 1.28, as.y * 0.24, as.z * 1.28); // 毛膊頭
    for (let i = 0; i < 3; i++) add(g, G.fang, M.pelt, ac.x + (i - 1) * as.x * 0.35, A.max.y - as.y * 0.08, ac.z - as.z * 0.58, as.x * 0.14, as.y * 0.22, as.x * 0.08, Math.PI, 0, 0); // 膊頭毛邊
    add(g, G.shag, M.peltD, ac.x, A.min.y + as.y * 0.2, ac.z, as.x * 1.25, as.y * 0.44, as.z * 1.25); // 毛手袖（落到手腕）
    add(g, G.box, M.leather, ac.x, A.min.y + as.y * 0.46, ac.z, as.x * 1.3, as.y * 0.06, as.z * 1.3);
    add(g, G.shag, M.snow, ac.x, A.max.y - as.y * 0.02, ac.z, as.x * 1.1, as.y * 0.06, as.z * 1.05);
    // 右手（arms 第二隻 = 右，跟 santa 一樣唔分）：骨棒
    if (ai === (rig.arms.length > 1 ? 1 : 0)) {
      // 骨棒：揸喺手度，大頭向上向前（打橫望都見到）
      const L = as.y * 1.3;
      const club = boneClub(g, L, as.x * 0.2);
      club.rotation.set(-0.55, 0, 0);
      club.position.set(ac.x, A.min.y + Math.cos(0.55) * L * 0.3, ac.z - as.z * 0.3 - Math.sin(0.55) * L * 0.3);
    }
    parts.push(g);
  });
  // 腳：毛靴 + 皮繩 + 積雪
  for (const leg of rig.legs || []) {
    const mesh = leg.children.find((c) => c.isMesh);
    if (!mesh) continue;
    const L = meshBox(mesh);
    const lc = ctr(L);
    const ls = sz(L);
    const g = new THREE.Group();
    leg.add(g);
    add(g, G.shag, M.pelt, lc.x, lc.y + ls.y * 0.04, lc.z, ls.x * 1.12, ls.y * 1.04, ls.z * 1.12); // 毛褲（遮住原本條褲）
    add(g, G.shag, M.peltD, lc.x, L.min.y + ls.y * 0.22, lc.z - ls.z * 0.06, ls.x * 1.3, ls.y * 0.5, ls.z * 1.4);
    for (const y of [0.16, 0.34]) add(g, G.box, M.leather, lc.x, L.min.y + ls.y * y, lc.z, ls.x * 1.36, ls.y * 0.04, ls.z * 1.46);
    add(g, G.shag, M.snow, lc.x, L.min.y + ls.y * 0.48, lc.z, ls.x * 1.34, ls.y * 0.08, ls.z * 1.44);
    parts.push(g);
  }
}

// ❄️ Ice Mammoth（四隻腳）：穴居人嘅坐騎 —— 背上一張毛毛獸皮鞍（積雪、毛流蘇）+ 兩條皮帶綁住 + 心口一串獸牙頸鏈
//    + 一邊綁住支骨棒 + 頭頂一頂積雪毛帽
function mammothPelt(rig, parts, hidden) {
  const body = rig.torso;
  const T = ownBox(body);
  const tc = ctr(T);
  const ts = sz(T);
  const g = new THREE.Group();
  g.position.copy(tc);
  body.add(g);
  const topY = ts.y * 0.5;
  // 獸皮鞍（高過背脊冰羽少少）+ 積雪 + 深色斑
  const saddleY = topY + ts.y * 0.06;
  add(g, G.shag, M.pelt, 0, saddleY, ts.z * 0.12, ts.x * 0.72, ts.y * 0.2, ts.z * 0.42);
  add(g, G.shag, M.peltD, ts.x * 0.12, saddleY + ts.y * 0.07, ts.z * 0.2, ts.x * 0.22, ts.y * 0.08, ts.z * 0.14);
  add(g, G.shag, M.snow, -ts.x * 0.1, saddleY + ts.y * 0.11, ts.z * 0.02, ts.x * 0.44, ts.y * 0.07, ts.z * 0.24);
  for (const sd of [-1, 1]) {
    // 兩邊吊落嚟嘅獸皮 + 毛流蘇 + 冰柱
    add(g, G.shag, M.pelt, sd * ts.x * 0.44, saddleY - ts.y * 0.26, ts.z * 0.12, ts.x * 0.12, ts.y * 0.5, ts.z * 0.4, 0, 0, sd * 0.25);
    for (let i = 0; i < 5; i++) add(g, G.fang, M.pelt, sd * ts.x * 0.53, saddleY - ts.y * 0.55, ts.z * (0.12 + (i - 2) * 0.08), ts.x * 0.05, ts.y * 0.14, ts.z * 0.05, Math.PI, 0, sd * 0.25);
    for (const k of [-1, 1]) add(g, G.icicle, M.ice, sd * ts.x * 0.55, saddleY - ts.y * 0.62, ts.z * (0.12 + k * 0.14), ts.x * 0.025, ts.y * 0.16, ts.x * 0.025);
  }
  // 心口獸牙頸鏈（前面）
  const neckZ = -ts.z * 0.5;
  for (let i = -4; i <= 4; i++) {
    const a = (i / 4) * 0.9;
    add(g, G.fang, M.bone, Math.sin(a) * ts.x * 0.42, ts.y * 0.05 - Math.cos(a) * ts.y * 0.18, neckZ - ts.z * 0.02, ts.x * 0.045, ts.y * 0.16, ts.x * 0.035, Math.PI, 0, -a * 0.4);
  }
  add(g, G.box, M.leather, 0, ts.y * 0.08, neckZ - ts.z * 0.01, ts.x * 0.9, ts.y * 0.05, ts.z * 0.04);
  parts.push(g);
  // 頭頂積雪毛帽（獸皮 + 積雪 + 一隻獸牙）
  if (rig.head) {
    const H = ownBox(rig.head);
    const hc = ctr(H);
    const hs = sz(H);
    const cap = new THREE.Group();
    cap.position.set(hc.x, H.max.y, hc.z);
    rig.head.add(cap);
    add(cap, G.shag, M.pelt, 0, hs.y * 0.04, 0, hs.x * 0.92, hs.y * 0.22, hs.z * 0.9);
    add(cap, G.shag, M.snow, 0, hs.y * 0.16, 0, hs.x * 0.7, hs.y * 0.09, hs.z * 0.66);
    for (const sd of [-1, 1]) add(cap, G.fang, M.bone, sd * hs.x * 0.36, hs.y * 0.22, -hs.z * 0.2, hs.x * 0.06, hs.y * 0.2, hs.x * 0.06, 0, 0, sd * -0.5);
    parts.push(cap);
  }
  void hidden;
}

function buildTundra(b) {
  const { rig } = b;
  b.group.updateMatrixWorld(true);
  const parts = [];
  const hidden = [];
  const quad = b.biome === 7 && !rig.yeti; // ❄️ Ice Mammoth（🦍 Issue #38：Yeti 做 Boss 之後係兩隻腳）
  let breath = null;
  if (rig.head && !quad) breath = headDecor(rig.head, hidden, parts);
  if (quad) mammothPelt(rig, parts, hidden);
  else caveSuit(rig, parts);
  return { parts, hidden, breath };
}

export function setBossTundra(b, on) {
  if (!!b.tundraSkin === on) return;
  b.tundraSkin = on;
  if (on) {
    b.tundraDecor = buildTundra(b);
    b.tundraDecor.parts.forEach((p) => p.traverse((o) => (o.userData.tundraDecor = true)));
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
