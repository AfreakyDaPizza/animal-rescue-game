// 🧊 Snowy Bunker 冰怪模型（Issue #33）：方塊（Roblox）風格 + 冰晶／發光核心；冇殭屍、冇血
// 用法：
//   const { obj, rig, hits, height } = buildMonster(def)   // def = ICE_MONSTERS[id]（src/data/iceMonsters.js）
//     obj：THREE.Group（腳喺 y = 0，向 +z），已經 scale = def.size
//     rig：{ body, head, armL, armR, legL, legR, legs: [], jaw, tail, ring, core, robe }（冇嘅係 null）
//     hits：[{ y, z, r, head }]（未乘 size，模型本地座標）→ monsters.js 計射中
//   animateMonster(m, dt, time)   // m.rig、m.def、m.anim = { phase, moving, atk: 0..1, atkKind, crouch, air }
// 效能：每種冰怪第一次起一個「原型」（每個關節 merge 晒同一物料 → 少 draw call），之後 clone()（共用 geometry／物料）

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
const OCTA = new THREE.OctahedronGeometry(1, 0);
const CONE4 = new THREE.ConeGeometry(1, 1, 4).toNonIndexed().rotateY(PI / 4);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed();
const ICO = new THREE.IcosahedronGeometry(1, 0);

// ---------- 物料（cache：同色同款共用） ----------
const MATS = new Map();
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
export function monsterMat(kind, color) {
  const key = `${kind}:${color}`;
  let m = MATS.get(key);
  if (m) return m;
  const c = new THREE.Color(color);
  switch (kind) {
    case 'ice': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.28, metalness: 0.08, emissive: c.clone().multiplyScalar(0.12) }); break;
    case 'crystal': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.78, emissive: c.clone().multiplyScalar(0.45) }); break;
    case 'glow': m = new THREE.MeshBasicMaterial({ color: c }); break;
    case 'steel': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.35, emissive: c.clone().multiplyScalar(0.08) }); break;
    case 'fur': m = new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0 }); break;
    case 'dark': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }); break;
    case 'ghost': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, transparent: true, opacity: 0.55, depthWrite: false, emissive: c.clone().multiplyScalar(0.35) }); break;
    default: m = new THREE.MeshStandardMaterial({ color: c });
  }
  MATS.set(key, m);
  return m;
}
// 打中閃白、隱身：成隻換物料（每隻自己嘅 mesh，物料共用）
export const FLASH_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
export const INVIS_MAT = new THREE.MeshBasicMaterial({ color: 0xcff6ff, transparent: true, opacity: 0.06, depthWrite: false });

// ---------- 砌模型 ----------
function P(parent, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
const B = (p, mat, x, y, z, sx, sy, sz, rx, ry, rz) => P(p, BOX, mat, x, y, z, sx, sy, sz, rx, ry, rz);
function pivot(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
// 冰柱／尖刺（4 邊錐）：由 (x,y,z) 向 dir 方向長 len
function spike(p, mat, x, y, z, w, len, rx = 0, rz = 0) {
  return P(p, CONE4, mat, x, y, z, w, len, w, rx, 0, rz);
}

// 每個關節入面嘅 mesh：同物料就 merge 做一個
function mergeGroup(g) {
  const byMat = new Map();
  for (const c of [...g.children]) {
    if (!c.isMesh || c.children.length) continue;
    if (!byMat.has(c.material)) byMat.set(c.material, []);
    byMat.get(c.material).push(c);
  }
  for (const [mat, meshes] of byMat) {
    if (meshes.length < 2) continue;
    const geos = meshes.map((m) => {
      m.updateMatrix();
      const geo = m.geometry.clone().applyMatrix4(m.matrix);
      if (geo.index) return geo.toNonIndexed();
      return geo;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    for (const m of meshes) g.remove(m);
    const mm = new THREE.Mesh(merged, mat);
    mm.castShadow = false;
    g.add(mm);
  }
  for (const c of g.children) if (!c.isMesh) mergeGroup(c);
}

function crown(head, y, w, glow) {
  const gold = monsterMat('steel', 0xffc107);
  const gem = monsterMat('glow', glow);
  B(head, gold, 0, y, 0, w, 0.12, w);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2;
    for (const k of [-1, 1]) spike(head, gold, Math.sin(a) * w * 0.42 + Math.cos(a) * k * w * 0.25, y + 0.2, Math.cos(a) * w * 0.42 - Math.sin(a) * k * w * 0.25, 0.08, 0.3);
  }
  B(head, gem, 0, y + 0.05, w * 0.51, 0.1, 0.1, 0.03);
}

// ================= 家族 =================
const FAM = {};

// 🗿 Golem：大石冰人，胸口發光核心
FAM.golem = (d) => {
  const g = new THREE.Group();
  const ice = monsterMat('ice', d.tint), dark = monsterMat('ice', shade(d.tint, 0.62)), glow = monsterMat('glow', d.glow);
  const crys = monsterMat('crystal', mix(d.tint, 0xffffff, 0.4));
  const steel = monsterMat('steel', 0x8a9ba6);
  const r = { legs: [] };
  for (const s of [-1, 1]) {
    const leg = pivot(g, s * 0.48, 1.0, 0);
    B(leg, dark, 0, -0.32, 0, 0.62, 0.68, 0.66);
    B(leg, ice, 0, -0.78, 0.06, 0.74, 0.44, 0.84);
    r[s < 0 ? 'legL' : 'legR'] = leg;
  }
  const body = pivot(g, 0, 1.0, 0);
  r.body = body;
  B(body, ice, 0, 0.72, 0, 1.62, 1.2, 1.06);
  B(body, dark, 0, 0.08, 0, 1.3, 0.42, 0.9);
  B(body, glow, 0, 0.82, 0.54, 0.36, 0.36, 0.08);
  B(body, glow, 0, 0.82, -0.54, 0.3, 0.3, 0.08); // 背脊弱點
  B(body, glow, 0.32, 0.55, 0.535, 0.05, 0.5, 0.04, 0, 0, 0.5); // 裂紋
  B(body, glow, -0.28, 1.05, 0.535, 0.05, 0.4, 0.04, 0, 0, -0.6);
  for (const s of [-1, 1]) B(body, dark, s * 0.98, 1.22, 0, 0.78, 0.7, 0.86);
  if (d.armour) {
    B(body, steel, 0, 0.3, 0.56, 1.5, 0.5, 0.08);
    B(body, steel, 0, 1.18, 0.56, 1.5, 0.22, 0.08);
    for (const s of [-1, 1]) B(body, steel, s * 0.98, 1.6, 0, 0.9, 0.12, 0.98);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) B(body, monsterMat('steel', 0x9e9e9e), s * (0.6 - k * 0.04), 0.3 + k * 0.42, 0.61, 0.06, 0.06, 0.04);
  }
  if (d.crystals) {
    spike(body, crys, -0.45, 1.6, -0.3, 0.2, 0.9, -0.3, 0.3);
    spike(body, crys, 0.4, 1.7, -0.35, 0.26, 1.2, -0.35, -0.2);
    spike(body, crys, 0.05, 1.5, -0.55, 0.18, 0.8, -0.8, 0);
    for (const s of [-1, 1]) spike(body, crys, s * 1.15, 1.75, 0.05, 0.16, 0.7, 0, -s * 0.4);
  }
  const head = pivot(body, 0, 1.38, 0.18);
  r.head = head;
  B(head, ice, 0, 0.18, 0, 0.66, 0.52, 0.6);
  B(head, dark, 0, 0.36, 0.08, 0.72, 0.14, 0.52);
  for (const s of [-1, 1]) B(head, glow, s * 0.16, 0.18, 0.305, 0.16, 0.07, 0.02);
  if (d.armour) {
    B(head, steel, 0, 0.36, 0, 0.76, 0.32, 0.7);
    B(head, steel, 0, 0.1, 0.33, 0.7, 0.06, 0.04);
  }
  if (d.crown) crown(head, 0.58, 0.62, d.glow);
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 1.12, 1.2, 0);
    B(arm, ice, 0, -0.42, 0, 0.56, 0.84, 0.56);
    B(arm, dark, 0, -1.08, 0.02, 0.68, 0.72, 0.68);
    B(arm, ice, 0, -1.6, 0.04, 0.84, 0.6, 0.84);
    if (d.armour) B(arm, steel, 0, -1.08, 0.02, 0.74, 0.24, 0.74);
    if (d.crystals) spike(arm, crys, s * 0.3, -1.4, 0, 0.12, 0.5, 0, -s * 1.2);
    r[s < 0 ? 'armL' : 'armR'] = arm;
  }
  return { g, r, hits: [{ y: 1.75, z: 0, r: 1.0 }, { y: 0.8, z: 0, r: 0.6 }, { y: 2.6, z: 0.18, r: 0.4, head: true }], height: 2.95 };
};

// 🧙 Wizard：長袍、尖帽、冰杖
FAM.wizard = (d) => {
  const g = new THREE.Group();
  const robe = monsterMat('ice', d.tint), dark = monsterMat('dark', shade(d.tint, 0.35)), glow = monsterMat('glow', d.glow);
  const trim = monsterMat('ice', mix(d.tint, 0xffffff, 0.75)), skin = monsterMat('ice', 0xd8f3ff);
  const crys = monsterMat('crystal', mix(d.glow, 0xffffff, 0.3));
  const r = { legs: [] };
  for (const s of [-1, 1]) {
    const leg = pivot(g, s * 0.2, 0.5, 0);
    B(leg, dark, 0, -0.38, 0.06, 0.26, 0.24, 0.42);
    r[s < 0 ? 'legL' : 'legR'] = leg;
  }
  const body = pivot(g, 0, 0, 0);
  r.body = body;
  const robeP = pivot(body, 0, 1.3, 0);
  r.robe = robeP;
  B(robeP, robe, 0, -0.95, 0, 1.08, 0.5, 0.86);
  B(robeP, robe, 0, -0.5, 0, 0.92, 0.5, 0.72);
  B(robeP, trim, 0, -1.18, 0, 1.12, 0.08, 0.9);
  B(robeP, trim, 0, -0.6, 0.37, 0.12, 1.2, 0.02);
  B(body, robe, 0, 1.6, 0, 0.78, 0.66, 0.56);
  B(body, trim, 0, 1.3, 0, 0.82, 0.12, 0.6);
  B(body, glow, 0, 1.3, 0.31, 0.14, 0.14, 0.02);
  const head = pivot(body, 0, 2.05, 0);
  r.head = head;
  B(head, skin, 0, 0.12, 0, 0.5, 0.5, 0.48);
  B(head, dark, 0, 0.1, 0.2, 0.42, 0.3, 0.1);
  for (const s of [-1, 1]) B(head, glow, s * 0.11, 0.14, 0.255, 0.09, 0.06, 0.02);
  for (let i = 0; i < 5; i++) spike(head, trim, (i - 2) * 0.08, -0.22 - (i % 2) * 0.05, 0.24, 0.06, 0.34 + (i % 2) * 0.1, PI, 0); // 冰柱鬚
  B(head, robe, 0, 0.42, 0, 0.9, 0.06, 0.9);
  spike(head, robe, 0, 0.88, -0.04, 0.42, 0.9, -0.12);
  B(head, trim, 0, 0.47, 0, 0.56, 0.08, 0.56);
  if (d.crown) crown(head, 0.52, 0.6, d.glow);
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 0.5, 1.82, 0);
    B(arm, robe, 0, -0.3, 0, 0.26, 0.66, 0.28);
    B(arm, trim, 0, -0.62, 0, 0.32, 0.12, 0.34);
    B(arm, skin, 0, -0.74, 0.02, 0.18, 0.16, 0.18);
    if (s > 0) {
      const staff = pivot(arm, 0, -0.74, 0.06);
      P(staff, CYL, monsterMat('ice', 0x8fb7c9), 0, 0.2, 0, 0.05, 2.0, 0.05);
      P(staff, OCTA, crys, 0, 1.32, 0, 0.2, 0.28, 0.2);
      P(staff, OCTA, glow, 0, 1.32, 0, 0.09, 0.13, 0.09);
      for (const k of [-1, 1]) spike(staff, crys, k * 0.1, 1.1, 0, 0.04, 0.24, 0, k * 0.5);
      r.weapon = staff;
    }
    r[s < 0 ? 'armL' : 'armR'] = arm;
  }
  return { g, r, hits: [{ y: 0.75, z: 0, r: 0.55 }, { y: 1.55, z: 0, r: 0.48 }, { y: 2.18, z: 0, r: 0.3, head: true }], height: 2.9 };
};

// 🦷 Frostbite：細隻冰小鬼，大口冰牙
FAM.frostbite = (d) => {
  const g = new THREE.Group();
  const ice = monsterMat('ice', d.tint), dark = monsterMat('ice', shade(d.tint, 0.55)), glow = monsterMat('glow', d.glow);
  const crys = monsterMat('crystal', mix(d.tint, 0xffffff, 0.5)), tooth = monsterMat('ice', 0xffffff), mouth = monsterMat('dark', 0x0b1d33);
  const r = { legs: [] };
  const body = pivot(g, 0, 0.62, 0);
  r.body = body;
  B(body, ice, 0, 0, -0.1, 0.8, 0.5, 0.9);
  B(body, dark, 0, -0.18, -0.1, 0.66, 0.18, 0.8);
  for (let i = 0; i < 4; i++) spike(body, crys, (i % 2 ? 0.14 : -0.14), 0.36, -0.45 + i * 0.22, 0.1, 0.36 + (i % 2) * 0.12, -0.3);
  const head = pivot(body, 0, 0.12, 0.38);
  r.head = head;
  B(head, ice, 0, 0.1, 0.22, 0.7, 0.36, 0.5);
  B(head, mouth, 0, -0.07, 0.3, 0.6, 0.12, 0.4);
  for (let i = 0; i < 5; i++) spike(head, tooth, -0.24 + i * 0.12, -0.04, 0.5, 0.04, 0.12, PI);
  for (const s of [-1, 1]) {
    B(head, glow, s * 0.17, 0.2, 0.475, 0.12, 0.1, 0.02);
    spike(head, crys, s * 0.28, 0.38, 0.1, 0.07, 0.3, -0.5, -s * 0.5); // 角
  }
  const jaw = pivot(head, 0, -0.1, 0.05);
  r.jaw = jaw;
  B(jaw, dark, 0, -0.06, 0.24, 0.62, 0.12, 0.44);
  for (let i = 0; i < 4; i++) spike(jaw, tooth, -0.18 + i * 0.12, 0.03, 0.42, 0.04, 0.1);
  for (const [x, z] of [[-0.32, 0.18], [0.32, 0.18], [-0.32, -0.42], [0.32, -0.42]]) {
    const leg = pivot(body, x, -0.12, z);
    B(leg, dark, 0, -0.22, 0, 0.18, 0.44, 0.2);
    B(leg, ice, 0, -0.44, 0.06, 0.22, 0.1, 0.3);
    r.legs.push(leg);
  }
  const tail = pivot(body, 0, 0.05, -0.55);
  r.tail = tail;
  B(tail, ice, 0, 0, -0.2, 0.12, 0.12, 0.42);
  spike(tail, crys, 0, 0, -0.5, 0.08, 0.3, -PI / 2);
  if (d.crown) crown(head, 0.32, 0.45, d.glow);
  return { g, r, hits: [{ y: 0.6, z: -0.1, r: 0.5 }, { y: 0.72, z: 0.55, r: 0.33, head: true }], height: 1.05, quad: true };
};

// 💀 Ice Skeleton：冰骨
FAM.skeleton = (d) => {
  const g = new THREE.Group();
  const bone = monsterMat('ice', d.tint), dark = monsterMat('dark', 0x0d2338), glow = monsterMat('glow', d.glow);
  const crys = monsterMat('crystal', mix(d.glow, 0xffffff, 0.45)), wood = monsterMat('ice', 0x6d8ca0);
  const r = { legs: [] };
  for (const s of [-1, 1]) {
    const leg = pivot(g, s * 0.2, 0.98, 0);
    B(leg, bone, 0, -0.25, 0, 0.13, 0.5, 0.13);
    B(leg, bone, 0, -0.5, 0, 0.18, 0.1, 0.18);
    B(leg, bone, 0, -0.74, 0, 0.12, 0.46, 0.12);
    B(leg, bone, 0, -0.95, 0.07, 0.2, 0.07, 0.3);
    r[s < 0 ? 'legL' : 'legR'] = leg;
  }
  const body = pivot(g, 0, 0.98, 0);
  r.body = body;
  B(body, bone, 0, 0.02, 0, 0.5, 0.14, 0.24);
  B(body, bone, 0, 0.35, -0.04, 0.1, 0.6, 0.1);
  for (let i = 0; i < 4; i++) B(body, bone, 0, 0.45 + i * 0.12, 0.02, 0.56 - Math.abs(i - 1.5) * 0.06, 0.05, 0.3);
  B(body, glow, 0, 0.6, 0.0, 0.12, 0.12, 0.12); // 胸口冰心
  B(body, bone, 0, 0.88, 0, 0.66, 0.08, 0.22);
  const head = pivot(body, 0, 0.98, 0);
  r.head = head;
  B(head, bone, 0, 0.2, 0, 0.44, 0.38, 0.42);
  for (const s of [-1, 1]) {
    B(head, dark, s * 0.11, 0.22, 0.2, 0.13, 0.12, 0.04);
    B(head, glow, s * 0.11, 0.22, 0.215, 0.05, 0.05, 0.02);
  }
  B(head, dark, 0, 0.1, 0.21, 0.06, 0.06, 0.02);
  const jaw = pivot(head, 0, 0.02, 0.02);
  r.jaw = jaw;
  B(jaw, bone, 0, -0.04, 0.04, 0.36, 0.1, 0.34);
  for (let i = 0; i < 4; i++) B(jaw, monsterMat('ice', 0xffffff), -0.1 + i * 0.066, 0.02, 0.2, 0.04, 0.05, 0.02);
  if (d.crown) crown(head, 0.44, 0.48, d.glow);
  else if (d.boss || d.tier >= 4) spike(head, crys, 0, 0.55, -0.05, 0.12, 0.35); // 冰冠
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 0.36, 0.84, 0);
    B(arm, bone, 0, -0.22, 0, 0.1, 0.44, 0.1);
    B(arm, bone, 0, -0.62, 0, 0.09, 0.4, 0.09);
    B(arm, bone, 0, -0.86, 0.02, 0.14, 0.12, 0.12);
    r[s < 0 ? 'armL' : 'armR'] = arm;
    const hand = pivot(arm, 0, -0.86, 0.04);
    const w = d.weapon;
    if (w === 'sword' && s > 0 || w === 'dual') {
      B(hand, wood, 0, 0, 0.0, 0.07, 0.07, 0.24, PI / 2, 0, 0);
      B(hand, wood, 0, 0, 0.12, 0.3, 0.05, 0.06);
      P(hand, CONE4, crys, 0, 0, 0.62, 0.09, 1.0, 0.03, PI / 2, 0, 0);
      r[s < 0 ? 'weaponL' : 'weapon'] = hand;
    }
    if (w === 'bow' && s < 0) {
      for (const k of [-1, 0, 1]) B(hand, wood, 0, k * 0.36, 0.05 - Math.abs(k) * 0.12, 0.05, 0.42, 0.05, k * 0.45, 0, 0);
      B(hand, monsterMat('glow', 0xe1f5fe), 0, 0, -0.08, 0.01, 1.05, 0.01);
      r.weapon = hand;
    }
    if (w === 'staff' && s > 0) {
      P(hand, CYL, monsterMat('ice', 0x37474f), 0, 0.3, 0, 0.05, 2.2, 0.05);
      P(hand, OCTA, crys, 0, 1.52, 0, 0.24, 0.34, 0.24);
      P(hand, ICO, glow, 0, 1.52, 0, 0.11, 0.11, 0.11);
      r.weapon = hand;
    }
    if (d.abilities.includes('shield') && s < 0) {
      B(hand, crys, 0, -0.05, 0.22, 0.62, 0.8, 0.07);
      B(hand, glow, 0, -0.05, 0.26, 0.14, 0.14, 0.02);
      r.shield = hand;
    }
  }
  return { g, r, hits: [{ y: 1.35, z: 0, r: 0.42 }, { y: 0.75, z: 0, r: 0.35 }, { y: 2.18, z: 0, r: 0.27, head: true }], height: 2.45 };
};

// 🐺 Wolf
FAM.wolf = (d) => {
  const g = new THREE.Group();
  const fur = monsterMat('fur', d.tint), dark = monsterMat('fur', shade(d.tint, 0.7)), glow = monsterMat('glow', d.glow);
  const crys = monsterMat('crystal', d.aurora ? 0x69f0ae : mix(d.tint, 0x80d8ff, 0.5)), nose = monsterMat('dark', 0x1a2a3a);
  const r = { legs: [] };
  const body = pivot(g, 0, 0.95, 0);
  r.body = body;
  B(body, fur, 0, 0, 0, 0.66, 0.64, 1.5);
  B(body, dark, 0, 0.06, 0.48, 0.78, 0.76, 0.6);
  for (let i = 0; i < 5; i++) spike(body, crys, 0, 0.36, 0.5 - i * 0.26, 0.09, 0.32 + (2 - Math.abs(i - 2)) * 0.1, -0.35);
  if (d.aurora) for (let i = 0; i < 3; i++) B(body, monsterMat('glow', [0x69f0ae, 0x40c4ff, 0xea80fc][i]), 0, 0.33, 0.3 - i * 0.4, 0.68, 0.04, 0.2);
  const head = pivot(body, 0, 0.22, 0.82);
  r.head = head;
  B(head, fur, 0, 0.08, 0.14, 0.52, 0.48, 0.5);
  B(head, dark, 0, -0.02, 0.46, 0.3, 0.24, 0.36);
  B(head, nose, 0, 0.06, 0.65, 0.12, 0.08, 0.04);
  for (const s of [-1, 1]) {
    B(head, glow, s * 0.14, 0.16, 0.395, 0.1, 0.06, 0.02);
    spike(head, fur, s * 0.15, 0.42, 0.04, 0.09, 0.26);
  }
  const jaw = pivot(head, 0, -0.12, 0.3);
  r.jaw = jaw;
  B(jaw, dark, 0, -0.04, 0.16, 0.26, 0.08, 0.32);
  for (const s of [-1, 1]) spike(jaw, monsterMat('ice', 0xffffff), s * 0.08, 0.04, 0.26, 0.03, 0.08);
  for (const [x, z] of [[-0.24, 0.55], [0.24, 0.55], [-0.24, -0.55], [0.24, -0.55]]) {
    const leg = pivot(body, x, -0.2, z);
    B(leg, fur, 0, -0.3, 0, 0.2, 0.6, 0.24);
    B(leg, dark, 0, -0.68, 0.04, 0.22, 0.2, 0.28);
    r.legs.push(leg);
  }
  const tail = pivot(body, 0, 0.18, -0.75);
  r.tail = tail;
  B(tail, fur, 0, 0.1, -0.3, 0.2, 0.2, 0.62, 0.4, 0, 0);
  spike(tail, crys, 0, 0.25, -0.62, 0.08, 0.3, -1.1);
  return { g, r, hits: [{ y: 0.95, z: -0.1, r: 0.6 }, { y: 1.2, z: 0.95, r: 0.32, head: true }], height: 1.6, quad: true };
};

// 🦍 Yeti
FAM.yeti = (d) => {
  const g = new THREE.Group();
  const fur = monsterMat('fur', d.tint), shadow = monsterMat('fur', shade(d.tint, 0.78)), face = monsterMat('ice', 0x4f83b5);
  const glow = monsterMat('glow', d.glow), horn = monsterMat('ice', 0xcfd8dc), mouth = monsterMat('dark', 0x0d1b2a);
  const r = { legs: [] };
  for (const s of [-1, 1]) {
    const leg = pivot(g, s * 0.45, 0.9, 0);
    B(leg, fur, 0, -0.38, 0, 0.62, 0.8, 0.66);
    B(leg, face, 0, -0.84, 0.12, 0.62, 0.12, 0.78);
    r[s < 0 ? 'legL' : 'legR'] = leg;
  }
  const body = pivot(g, 0, 0.9, 0);
  r.body = body;
  B(body, fur, 0, 0.75, 0, 1.5, 1.35, 1.0);
  B(body, shadow, 0, 0.6, 0.45, 1.0, 0.9, 0.14);
  for (let i = 0; i < 10; i++) B(body, i % 2 ? fur : shadow, ((i * 37) % 13) / 13 * 1.3 - 0.65, 0.2 + ((i * 17) % 11) / 11 * 1.2, -0.48 - (i % 3) * 0.04, 0.3, 0.3, 0.14); // 毛
  const head = pivot(body, 0, 1.5, 0.2);
  r.head = head;
  B(head, fur, 0, 0.3, 0, 0.84, 0.74, 0.74);
  B(head, face, 0, 0.22, 0.34, 0.6, 0.46, 0.1);
  for (const s of [-1, 1]) {
    B(head, glow, s * 0.14, 0.32, 0.395, 0.12, 0.08, 0.02);
    B(head, horn, s * 0.48, 0.58, 0, 0.18, 0.18, 0.18);
    spike(head, horn, s * 0.6, 0.78, 0, 0.1, 0.4, 0, -s * 0.5);
  }
  const jaw = pivot(head, 0, 0.12, 0.36);
  r.jaw = jaw;
  B(jaw, mouth, 0, -0.03, 0.02, 0.42, 0.1, 0.04);
  for (const s of [-1, 1]) spike(jaw, monsterMat('ice', 0xffffff), s * 0.15, 0.06, 0.04, 0.04, 0.14);
  if (d.crown) crown(head, 0.72, 0.78, d.glow);
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 0.95, 1.25, 0);
    B(arm, fur, 0, -0.5, 0, 0.6, 1.1, 0.62);
    B(arm, shadow, 0, -1.25, 0.04, 0.66, 0.7, 0.66);
    B(arm, face, 0, -1.7, 0.08, 0.6, 0.3, 0.7);
    r[s < 0 ? 'armL' : 'armR'] = arm;
  }
  return { g, r, hits: [{ y: 1.65, z: 0, r: 0.95 }, { y: 0.6, z: 0, r: 0.55 }, { y: 2.7, z: 0.2, r: 0.45, head: true }], height: 3.1 };
};

// 👻 Frost Wraith：飄住，冇腳
FAM.wraith = (d) => {
  const g = new THREE.Group();
  const cloth = monsterMat('ghost', d.dark ? 0x37474f : d.tint), glow = monsterMat('glow', d.glow), inside = monsterMat('dark', 0x040a12);
  const r = { legs: [] };
  const body = pivot(g, 0, 0.35, 0);
  r.body = body;
  const robe = pivot(body, 0, 1.1, 0);
  r.robe = robe;
  B(body, cloth, 0, 1.25, 0, 0.8, 0.7, 0.6);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    B(robe, cloth, Math.sin(a) * 0.32, -0.55 - (i % 3) * 0.12, Math.cos(a) * 0.26, 0.24, 0.9 + (i % 3) * 0.25, 0.1, 0, a, 0);
  }
  B(robe, cloth, 0, -0.2, 0, 0.7, 0.6, 0.5);
  const head = pivot(body, 0, 1.8, 0);
  r.head = head;
  B(head, cloth, 0, 0.12, -0.02, 0.62, 0.64, 0.6);
  B(head, inside, 0, 0.06, 0.2, 0.44, 0.44, 0.22);
  for (const s of [-1, 1]) B(head, glow, s * 0.1, 0.1, 0.315, 0.1, 0.07, 0.02);
  spike(head, cloth, 0, 0.52, -0.12, 0.2, 0.4, -0.5);
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 0.46, 1.48, 0);
    B(arm, cloth, 0, -0.35, 0.05, 0.22, 0.75, 0.24);
    for (let k = 0; k < 3; k++) spike(arm, monsterMat('crystal', 0xe0f7fa), (k - 1) * 0.06, -0.86, 0.08, 0.03, 0.26, PI);
    r[s < 0 ? 'armL' : 'armR'] = arm;
  }
  return { g, r, hits: [{ y: 1.6, z: 0, r: 0.5 }, { y: 0.95, z: 0, r: 0.4 }, { y: 2.25, z: 0, r: 0.32, head: true }], height: 2.6, float: true };
};

// 🕷️ Spider：8 隻腳
FAM.spider = (d) => {
  const g = new THREE.Group();
  const ice = monsterMat('ice', d.tint), dark = monsterMat('ice', shade(d.tint, 0.5)), glow = monsterMat('glow', d.glow);
  const crys = monsterMat('crystal', mix(d.tint, 0xffffff, 0.5));
  const r = { legs: [] };
  const body = pivot(g, 0, 0.85, 0);
  r.body = body;
  B(body, ice, 0, 0.14, -0.6, 0.95, 0.72, 1.0);
  B(body, dark, 0, -0.1, -0.6, 0.8, 0.3, 0.9);
  B(body, glow, 0, 0.26, -0.95, 0.24, 0.24, 0.24); // 背後發光（Brood Queen 生仔位）
  for (let i = 0; i < (d.crystals ? 5 : 3); i++) spike(body, crys, (i % 2 ? 0.2 : -0.2) * (i > 2 ? 0.5 : 1), 0.5, -0.4 - i * 0.14, 0.11, 0.45, -0.4);
  B(body, ice, 0, 0, 0.12, 0.6, 0.42, 0.56);
  const head = pivot(body, 0, 0.02, 0.4);
  r.head = head;
  B(head, dark, 0, 0, 0.12, 0.44, 0.32, 0.3);
  for (const [x, y] of [[-0.12, 0.1], [0.12, 0.1], [-0.06, 0.02], [0.06, 0.02], [-0.17, 0.0], [0.17, 0.0]]) B(head, glow, x, y, 0.275, 0.06, 0.06, 0.02);
  for (const s of [-1, 1]) spike(head, monsterMat('ice', 0xffffff), s * 0.08, -0.2, 0.25, 0.04, 0.2, PI); // 牙
  r.jaw = head;
  if (d.crown) crown(head, 0.24, 0.42, d.glow);
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1;
    const k = i % 4;
    const leg = pivot(body, s * 0.28, 0.05, 0.25 - k * 0.2);
    leg.rotation.y = s * (0.5 - k * 0.32) * -1 + (s < 0 ? PI : 0);
    // 腳向 +x（本地）伸出：上段向上，下段向落
    const up = pivot(leg, 0, 0, 0);
    B(up, dark, 0.38, 0.22, 0, 0.8, 0.1, 0.1, 0, 0, 0.55);
    B(up, ice, 0.95, -0.25, 0, 0.1, 1.0, 0.1, 0, 0, 0.35);
    spike(up, crys, 1.06, -0.78, 0, 0.05, 0.2, PI);
    leg.userData.side = s;
    r.legs.push(up);
  }
  return { g, r, hits: [{ y: 0.95, z: -0.5, r: 0.7 }, { y: 0.85, z: 0.45, r: 0.36, head: true }], height: 1.4, quad: true, spider: true };
};

// 🌨️ Elemental：飄住，中間發光核心（= 弱點），外面一圈冰塊兜圈
FAM.elemental = (d) => {
  const g = new THREE.Group();
  const crys = monsterMat('crystal', d.tint), glow = monsterMat('glow', d.glow), snow = monsterMat('ice', 0xf5fbff);
  const r = { legs: [] };
  const body = pivot(g, 0, 1.45, 0);
  r.body = body;
  const core = pivot(body, 0, 0, 0);
  r.core = core;
  P(core, ICO, glow, 0, 0, 0, 0.34, 0.34, 0.34);
  P(core, OCTA, crys, 0, 0, 0, 0.55, 0.72, 0.55);
  r.head = core;
  for (const s of [-1, 1]) B(core, monsterMat('dark', 0x0b1d33), s * 0.13, 0.1, 0.5, 0.1, 0.12, 0.04);
  const ring = pivot(body, 0, 0, 0);
  r.ring = ring;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    const rad = 0.95 + (i % 3) * 0.12;
    const y = Math.sin(i * 1.7) * 0.5;
    if (i % 2) B(ring, crys, Math.cos(a) * rad, y, Math.sin(a) * rad, 0.26, 0.4, 0.2, i, a, i * 0.5);
    else P(ring, OCTA, snow, Math.cos(a) * rad, y, Math.sin(a) * rad, 0.18, 0.24, 0.18);
  }
  const ring2 = pivot(body, 0, 0, 0);
  ring2.rotation.x = 0.6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    P(ring2, OCTA, crys, Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7, 0.1, 0.18, 0.1);
  }
  r.ring2 = ring2;
  // 下面一條雪捲（尾）
  const tail = pivot(body, 0, -0.7, 0);
  r.tail = tail;
  for (let i = 0; i < 4; i++) P(tail, OCTA, i % 2 ? crys : snow, Math.sin(i) * 0.15, -i * 0.22, Math.cos(i) * 0.15, 0.3 - i * 0.06, 0.2, 0.3 - i * 0.06);
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 0.85, 0.2, 0);
    P(arm, OCTA, crys, 0, -0.2, 0.1, 0.18, 0.4, 0.18);
    P(arm, OCTA, snow, 0, -0.62, 0.15, 0.14, 0.2, 0.14);
    r[s < 0 ? 'armL' : 'armR'] = arm;
  }
  if (d.crown) crown(core, 0.62, 0.5, d.glow);
  return { g, r, hits: [{ y: 1.45, z: 0, r: 0.42, head: true }, { y: 1.45, z: 0, r: 0.95 }], height: 2.5, float: true };
};

// 🛡️ Crystal Knight：冰盔甲 + 大冰盾 + 劍
FAM.knight = (d) => {
  const g = new THREE.Group();
  const plate = monsterMat('ice', d.tint), dark = monsterMat('steel', shade(d.tint, 0.5)), glow = monsterMat('glow', d.glow);
  const crys = monsterMat('crystal', mix(d.tint, 0xffffff, 0.35)), gold = monsterMat('steel', 0xffc107);
  const trim = d.id === 'frostPaladin' ? gold : dark;
  const r = { legs: [] };
  for (const s of [-1, 1]) {
    const leg = pivot(g, s * 0.26, 1.05, 0);
    B(leg, dark, 0, -0.28, 0, 0.3, 0.56, 0.32);
    B(leg, plate, 0, -0.5, 0.05, 0.34, 0.16, 0.36);
    B(leg, plate, 0, -0.82, 0.04, 0.32, 0.44, 0.36);
    B(leg, trim, 0, -1.0, 0.08, 0.36, 0.1, 0.46);
    r[s < 0 ? 'legL' : 'legR'] = leg;
  }
  const body = pivot(g, 0, 1.05, 0);
  r.body = body;
  B(body, dark, 0, 0.1, 0, 0.7, 0.3, 0.42);
  B(body, plate, 0, 0.55, 0, 0.84, 0.66, 0.5);
  B(body, trim, 0, 0.55, 0.255, 0.12, 0.6, 0.02);
  B(body, glow, 0, 0.66, 0.265, 0.14, 0.14, 0.02);
  for (const s of [-1, 1]) {
    B(body, plate, s * 0.55, 0.86, 0, 0.4, 0.26, 0.56);
    spike(body, crys, s * 0.62, 1.06, 0, 0.1, 0.36, 0, -s * 0.3);
  }
  const head = pivot(body, 0, 1.0, 0);
  r.head = head;
  B(head, plate, 0, 0.2, 0, 0.46, 0.5, 0.48);
  B(head, dark, 0, 0.2, 0.24, 0.36, 0.08, 0.02);
  B(head, glow, 0, 0.2, 0.25, 0.3, 0.03, 0.02);
  spike(head, crys, 0, 0.62, -0.05, 0.1, 0.4);
  B(head, trim, 0, 0.46, 0, 0.5, 0.06, 0.52);
  if (d.crown) crown(head, 0.5, 0.5, d.glow);
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 0.56, 0.78, 0);
    B(arm, dark, 0, -0.3, 0, 0.22, 0.6, 0.24);
    B(arm, plate, 0, -0.62, 0.02, 0.28, 0.3, 0.3);
    r[s < 0 ? 'armL' : 'armR'] = arm;
    const hand = pivot(arm, 0, -0.82, 0.05);
    if (s > 0) {
      B(hand, trim, 0, 0, 0, 0.08, 0.08, 0.28, PI / 2, 0, 0);
      B(hand, trim, 0, 0, 0.14, 0.42, 0.06, 0.08);
      P(hand, CONE4, crys, 0, 0, 0.85, 0.12, 1.4, 0.04, PI / 2, 0, 0);
      r.weapon = hand;
    } else {
      B(hand, crys, -0.1, 0, 0.24, 0.08, 1.1, 0.8, 0, PI / 2, 0);
      B(hand, trim, -0.1, 0, 0.29, 0.06, 1.14, 0.84, 0, PI / 2, 0);
      B(hand, glow, -0.1, 0.05, 0.3, 0.06, 0.2, 0.2, 0, PI / 2, 0);
      r.shield = hand;
    }
  }
  return { g, r, hits: [{ y: 1.5, z: 0, r: 0.52 }, { y: 0.7, z: 0, r: 0.4 }, { y: 2.28, z: 0, r: 0.3, head: true }], height: 2.75 };
};

// 🧬 Icy Mutant：冰封變異生物（駝背、一隻巨型冰晶手、雙頭、喉嚨發光冰囊、背脊冰刺）；Crawler 係 6 隻腳爬行
FAM.mutant = (d) => {
  const g = new THREE.Group();
  const skin = monsterMat('ice', d.tint), dark = monsterMat('ice', shade(d.tint, 0.55)), glow = monsterMat('glow', d.glow);
  const crys = monsterMat('crystal', mix(d.glow, 0xb3e5fc, 0.55)), mouth = monsterMat('dark', 0x081820), tooth = monsterMat('ice', 0xffffff);
  const r = { legs: [] };
  const veins = (p, x, y, z, h) => { B(p, glow, x, y, z, 0.04, h, 0.03, 0, 0, 0.3); B(p, glow, x + 0.06, y + h * 0.3, z, 0.03, h * 0.5, 0.03, 0, 0, -0.5); };
  const growth = (p, x, y, z, k = 1) => {
    P(p, OCTA, crys, x, y, z, 0.16 * k, 0.3 * k, 0.16 * k, 0.3, 0.2, 0.4);
    P(p, OCTA, crys, x + 0.12 * k, y - 0.06, z + 0.05, 0.1 * k, 0.2 * k, 0.1 * k, -0.4, 0, -0.3);
  };
  if (d.crawler) {
    const body = pivot(g, 0, 0.5, 0);
    r.body = body;
    B(body, skin, 0, 0, -0.15, 0.7, 0.36, 1.2);
    B(body, dark, 0, -0.12, -0.15, 0.6, 0.14, 1.1);
    for (let i = 0; i < 4; i++) growth(body, (i % 2 ? 0.18 : -0.16), 0.26, 0.3 - i * 0.3, 0.9);
    veins(body, 0.2, 0.05, 0.46, 0.2);
    const head = pivot(body, 0, 0.02, 0.48);
    r.head = head;
    B(head, skin, 0, 0, 0.16, 0.5, 0.3, 0.36);
    B(head, mouth, 0, -0.06, 0.32, 0.42, 0.12, 0.06);
    for (let i = 0; i < 4; i++) spike(head, tooth, -0.15 + i * 0.1, -0.02, 0.34, 0.03, 0.1, PI);
    for (const [x, y] of [[-0.14, 0.08], [0.14, 0.08], [0, 0.12]]) B(head, glow, x, y, 0.345, 0.07, 0.06, 0.02);
    r.jaw = head;
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? -1 : 1;
      const leg = pivot(body, s * 0.34, -0.04, 0.35 - (i % 3) * 0.45);
      B(leg, dark, s * 0.22, 0.06, 0, 0.44, 0.1, 0.1, 0, 0, s * 0.4);
      B(leg, skin, s * 0.44, -0.22, 0, 0.09, 0.5, 0.09, 0, 0, -s * 0.25);
      r.legs.push(leg);
    }
    // quad 動畫用頭 4 隻
    r.legs = [r.legs[0], r.legs[3], r.legs[2], r.legs[5], r.legs[1], r.legs[4]];
    return { g, r, hits: [{ y: 0.5, z: -0.15, r: 0.5 }, { y: 0.55, z: 0.6, r: 0.28, head: true }], height: 0.95, quad: true };
  }
  for (const s of [-1, 1]) {
    const leg = pivot(g, s * 0.36, 0.95, 0);
    B(leg, skin, 0, -0.26, 0, 0.42, 0.56, 0.46);
    B(leg, dark, 0, -0.7, 0.06, 0.46, 0.5, 0.56);
    if (s > 0) growth(leg, 0.2, -0.3, 0.1, 0.8);
    r[s < 0 ? 'legL' : 'legR'] = leg;
  }
  const body = pivot(g, 0, 0.95, 0);
  r.body = body;
  const hunch = pivot(body, 0, 0, 0);
  hunch.rotation.x = 0.28; // 駝背
  B(hunch, skin, 0, 0.6, 0, 1.15, 1.0, 0.8);
  B(hunch, dark, 0, 0.12, 0, 0.95, 0.4, 0.7);
  B(hunch, skin, 0.22, 1.05, -0.1, 0.8, 0.5, 0.7); // 歪咗嘅膊頭
  veins(hunch, -0.3, 0.5, 0.41, 0.5);
  veins(hunch, 0.25, 0.35, 0.41, 0.4);
  growth(hunch, -0.45, 1.05, -0.2, 1.2);
  growth(hunch, 0.1, 0.9, -0.42, 1);
  if (d.shardback) for (let i = 0; i < 9; i++) spike(hunch, crys, ((i % 3) - 1) * 0.32, 0.55 + Math.floor(i / 3) * 0.28, -0.4 - (i % 2) * 0.05, 0.11, 0.55 + (i % 2) * 0.25, -0.9 - (i % 3) * 0.15, ((i % 3) - 1) * 0.3);
  const heads = d.twinHead ? [-0.32, 0.34] : [0.05];
  heads.forEach((hx, i) => {
    const head = pivot(hunch, hx, 1.2, 0.32);
    if (i === 0) r.head = head;
    else r.head2 = head;
    head.rotation.z = d.twinHead ? (i ? -0.25 : 0.25) : 0;
    B(head, skin, 0, 0.12, 0.05, 0.5, 0.44, 0.5);
    B(head, mouth, 0, -0.02, 0.29, 0.38, 0.14, 0.04);
    for (let k = 0; k < 4; k++) spike(head, tooth, -0.13 + k * 0.087, 0.03, 0.31, 0.03, 0.09, PI);
    B(head, glow, -0.11, 0.2, 0.305, 0.1, 0.07, 0.02);
    B(head, glow, 0.12, 0.22, 0.305, 0.07, 0.1, 0.02); // 兩隻眼唔同大
    growth(head, 0.2, 0.36, -0.05, 0.7);
    if (d.crown && i === 0) crown(head, 0.42, 0.5, d.glow);
  });
  if (d.sac) {
    P(hunch, ICO, crys, 0.05, 0.92, 0.5, 0.24, 0.2, 0.2);
    P(hunch, ICO, glow, 0.05, 0.92, 0.5, 0.13, 0.1, 0.1);
  }
  for (const s of [-1, 1]) {
    const big = d.bigArm && (s > 0 || d.bothArms);
    const arm = pivot(body, s * (big ? 0.82 : 0.66), 1.22, 0.25);
    r[s < 0 ? 'armL' : 'armR'] = arm;
    if (big) {
      B(arm, skin, 0, -0.35, 0, 0.5, 0.7, 0.5);
      B(arm, crys, 0, -1.0, 0.06, 0.8, 0.9, 0.8);
      B(arm, glow, 0, -1.0, 0.06, 0.4, 0.75, 0.4);
      for (let k = 0; k < 6; k++) spike(arm, crys, Math.sin(k * 1.9) * 0.35, -0.8 - (k % 3) * 0.3, Math.cos(k * 1.9) * 0.35, 0.12, 0.6, Math.cos(k * 1.9) * 1.2, 0, -Math.sin(k * 1.9) * 1.2);
      P(arm, OCTA, crys, 0, -1.7, 0.1, 0.55, 0.6, 0.55);
    } else {
      B(arm, skin, 0, -0.3, 0, 0.26, 0.62, 0.28);
      B(arm, dark, 0, -0.78, 0.04, 0.3, 0.42, 0.32);
      for (let k = 0; k < 3; k++) spike(arm, tooth, (k - 1) * 0.08, -1.04, 0.06, 0.03, 0.18, PI);
    }
  }
  return { g, r, hits: [{ y: 1.55, z: 0.1, r: 0.72 }, { y: 0.7, z: 0, r: 0.45 }, { y: 2.2, z: 0.6, r: d.twinHead ? 0.55 : 0.3, head: true }], height: 2.6 };
};

// 😈 KRAMPUS（2026-12-06 Issue #33 小朋友：「add more monsters like krampus himself or a festive scientist machine」）
//   樣跟小朋友張圖（同 src/krampusModel.js 一樣）：紅色斗篷帽（白毛邊）、黑面 + 黃光嬲眼、兩粒薄荷糖角掛金鈴、
//   紅袍（綠 + 金花紋、金雪花、紅蝴蝶結、啡皮帶）、金膊頭（紅寶石）、黑手套、拐杖糖間條腳、紅披風
FAM.krampus = (d) => {
  const g = new THREE.Group();
  const red = monsterMat('dark', 0xc62828), red2 = monsterMat('dark', 0x8e1616), white = monsterMat('fur', 0xf5f5f5);
  const black = monsterMat('dark', 0x151515), green = monsterMat('dark', 0x2e9e3e), brown = monsterMat('dark', 0x6d4c2f);
  const gold = monsterMat('steel', 0xffc61a), gem = monsterMat('glow', 0xff1744), eye = monsterMat('glow', 0xffd600);
  const r = { legs: [] };
  for (const s of [-1, 1]) {
    const leg = pivot(g, s * 0.3, 1.05, 0);
    for (let i = 0; i < 4; i++) B(leg, i % 2 ? white : red, 0, -0.13 - i * 0.2, 0, 0.36, 0.2, 0.38); // 拐杖糖間條
    B(leg, black, 0, -0.98, 0.07, 0.42, 0.16, 0.56); // 靴
    r[s < 0 ? 'legL' : 'legR'] = leg;
  }
  const body = pivot(g, 0, 1.05, 0);
  r.body = body;
  B(body, red, 0, 0.62, 0, 1.0, 1.05, 0.62); // 袍
  B(body, red2, 0, 0.05, 0.02, 1.08, 0.32, 0.66); // 袍腳
  B(body, white, 0, -0.08, 0.02, 1.12, 0.1, 0.7); // 白毛邊
  B(body, green, 0, 0.55, 0.315, 0.44, 0.9, 0.03); // 綠色前幅
  for (const s of [-1, 1]) B(body, gold, s * 0.24, 0.55, 0.32, 0.05, 0.9, 0.03); // 金邊
  for (let i = 0; i < 3; i++) B(body, gold, 0, 0.25 + i * 0.24, 0.335, 0.12, 0.12, 0.02, 0, 0, PI / 4); // 金雪花
  B(body, brown, 0, 0.28, 0, 1.04, 0.12, 0.66); // 皮帶
  B(body, gold, 0, 0.28, 0.335, 0.18, 0.14, 0.03);
  B(body, red2, 0, 0.98, 0.34, 0.16, 0.12, 0.06); // 蝴蝶結
  for (const s of [-1, 1]) B(body, red2, s * 0.14, 0.98, 0.34, 0.14, 0.18, 0.05, 0, 0, s * 0.5);
  for (const s of [-1, 1]) {
    B(body, gold, s * 0.6, 1.12, 0, 0.42, 0.18, 0.66); // 金膊頭
    B(body, gem, s * 0.6, 1.12, 0.34, 0.1, 0.1, 0.03);
  }
  const cape = pivot(body, 0, 1.1, -0.34);
  r.robe = null;
  B(cape, red2, 0, -0.75, -0.04, 1.2, 1.6, 0.06);
  B(cape, white, 0, -1.58, -0.04, 1.22, 0.12, 0.09);
  r.tail = cape;
  const head = pivot(body, 0, 1.2, 0);
  r.head = head;
  B(head, red, 0, 0.36, -0.06, 0.8, 0.8, 0.7); // 斗篷帽
  B(head, red, 0, 0.82, -0.12, 0.5, 0.2, 0.5); // 帽頂
  B(head, white, 0, 0.3, 0.29, 0.66, 0.62, 0.06); // 帽邊白毛
  B(head, black, 0, 0.3, 0.3, 0.52, 0.5, 0.06); // 黑面
  for (const s of [-1, 1]) B(head, eye, s * 0.12, 0.36, 0.34, 0.14, 0.07, 0.02, 0, 0, s * -0.35); // 嬲眼
  B(head, black, 0, 0.16, 0.34, 0.26, 0.05, 0.02);
  for (const s of [-1, 1]) {
    // 🍬 薄荷糖角：一節節向外向上彎
    let x = s * 0.24, y = 0.66, rz = -s * 0.5;
    for (let i = 0; i < 6; i++) {
      B(head, i % 2 ? white : red, x, y, -0.02, 0.24 - i * 0.022, 0.17, 0.24 - i * 0.022, 0, 0, rz);
      x += s * (0.05 + i * 0.03);
      y += 0.13 - i * 0.01;
      rz -= s * 0.16;
    }
    P(head, ICO, gold, x + s * 0.02, y - 0.16, 0.02, 0.11, 0.11, 0.11); // 金鈴
  }
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 0.66, 1.05, 0);
    r[s < 0 ? 'armL' : 'armR'] = arm;
    B(arm, red, 0, -0.32, 0, 0.3, 0.66, 0.32);
    B(arm, gold, 0, -0.68, 0, 0.34, 0.1, 0.36);
    B(arm, black, 0, -0.84, 0.02, 0.3, 0.26, 0.32); // 黑手套
    P(arm, ICO, gold, 0, -0.98, 0.14, 0.06, 0.06, 0.06);
  }
  return { g, r, hits: [{ y: 1.6, z: 0, r: 0.55 }, { y: 0.75, z: 0, r: 0.4 }, { y: 2.6, z: 0.1, r: 0.36, head: true }], height: 3.6 };
};

// 🤖 FESTIVE SCIENTIST MACHINE：Mutated Scientist 坐喺玻璃駕駛艙，掛滿聖誕燈、戴聖誕帽，一隻手係拐杖糖大炮
FAM.mech = (d) => {
  const g = new THREE.Group();
  const steel = monsterMat('steel', 0x6d7b86), dark = monsterMat('steel', 0x37434c), glass = monsterMat('crystal', 0x9be7ff);
  const red = monsterMat('dark', 0xd32f2f), white = monsterMat('fur', 0xfafafa), skin = monsterMat('dark', 0x9ccc65), coat = monsterMat('fur', 0xeceff1);
  const hair = monsterMat('fur', 0xe0e0e0), goggle = monsterMat('glow', 0x76ff03), hazard = monsterMat('dark', 0xffc107);
  const lights = [0xff1744, 0x00e676, 0xffea00, 0x2979ff].map((c) => monsterMat('glow', c));
  const r = { legs: [] };
  for (const s of [-1, 1]) {
    const leg = pivot(g, s * 0.62, 1.25, 0);
    B(leg, dark, 0, -0.3, 0, 0.42, 0.6, 0.46);
    B(leg, steel, 0, -0.8, 0.05, 0.5, 0.5, 0.56);
    B(leg, dark, 0, -1.15, 0.14, 0.7, 0.2, 0.9); // 大腳板
    for (let i = 0; i < 3; i++) B(leg, i % 2 ? dark : hazard, 0, -1.15, 0.6, 0.14 + 0.001 * i, 0.12, 0.02);
    r[s < 0 ? 'legL' : 'legR'] = leg;
  }
  const body = pivot(g, 0, 1.25, 0);
  r.body = body;
  B(body, steel, 0, 0.55, 0, 1.7, 0.95, 1.2); // 機身
  B(body, dark, 0, 0.05, 0, 1.4, 0.3, 1.0);
  for (let i = 0; i < 5; i++) B(body, i % 2 ? dark : hazard, -0.6 + i * 0.3, 0.12, 0.505, 0.3, 0.16, 0.02); // 黃黑間條
  // 🎄 聖誕燈：機身前面 + 兩邊一串
  for (let i = 0; i < 9; i++) {
    const x = -0.8 + i * 0.2;
    const y = 0.95 - Math.sin((i / 8) * PI) * 0.18;
    B(body, lights[i % 4], x, y, 0.61, 0.07, 0.1, 0.05);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) B(body, lights[(i + 1) % 4], s * 0.86, 0.3 + i * 0.16, -0.4 + i * 0.2, 0.05, 0.1, 0.07);
  B(body, dark, 0, 0.6, -0.68, 0.5, 0.6, 0.2); // 背包
  for (const s of [-1, 1]) {
    B(body, dark, s * 0.2, 1.25, -0.7, 0.16, 0.7, 0.16); // 煙囪
    B(body, goggle, s * 0.2, 1.62, -0.7, 0.12, 0.04, 0.12);
  }
  // 駕駛艙（頭）：玻璃 + 科學家
  const head = pivot(body, 0, 1.05, 0.1);
  r.head = head;
  B(head, dark, 0, 0.02, 0, 0.9, 0.08, 0.8);
  B(head, skin, 0, 0.3, 0, 0.3, 0.3, 0.28); // 科學家（變異綠面）
  for (const s of [-1, 1]) B(head, goggle, s * 0.08, 0.34, 0.15, 0.09, 0.07, 0.02);
  B(head, hair, 0, 0.5, -0.02, 0.38, 0.14, 0.34); // 白頭髮
  for (const s of [-1, 1]) B(head, hair, s * 0.18, 0.42, -0.02, 0.1, 0.18, 0.3);
  B(head, coat, 0, 0.1, 0, 0.42, 0.18, 0.3); // 白袍膊頭
  B(head, glass, 0, 0.34, 0, 0.82, 0.62, 0.74); // 玻璃罩
  // 🎅 聖誕帽（戴喺玻璃罩頂）
  B(head, white, 0, 0.7, 0, 0.66, 0.12, 0.6);
  P(head, CONE4, red, 0.04, 1.0, -0.04, 0.3, 0.55, 0.28, 0, 0, -0.35);
  P(head, ICO, white, 0.22, 1.2, -0.04, 0.1, 0.1, 0.1);
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 1.0, 0.85, 0.05);
    r[s < 0 ? 'armL' : 'armR'] = arm;
    B(arm, dark, 0, 0, 0, 0.4, 0.4, 0.4);
    if (s > 0) {
      // 🍭 拐杖糖大炮
      for (let i = 0; i < 6; i++) B(arm, i % 2 ? white : red, 0, -0.3 - i * 0.16, 0.05, 0.34, 0.16, 0.34);
      B(arm, dark, 0, -1.3, 0.05, 0.24, 0.1, 0.24);
      B(arm, goggle, 0, -1.36, 0.05, 0.14, 0.03, 0.14);
    } else {
      B(arm, steel, 0, -0.5, 0, 0.3, 0.7, 0.3);
      for (const k of [-1, 1]) B(arm, dark, k * 0.12, -0.98, 0.06, 0.08, 0.3, 0.1, 0, 0, k * 0.3); // 鉗
      for (let i = 0; i < 4; i++) B(arm, lights[i], 0.16, -0.25 - i * 0.16, 0.16, 0.06, 0.08, 0.06); // 燈串
    }
  }
  return { g, r, hits: [{ y: 1.8, z: 0, r: 0.8 }, { y: 0.8, z: 0, r: 0.45 }, { y: 2.65, z: 0.1, r: 0.42, head: true }], height: 3.6 };
};

// ⛄ EVIL SNOWMAN：Scientist 起嘅邪惡雪人（紅眼、樹枝手、黑帽）—— Krampus 同 Scientist Machine 叫佢哋出嚟
FAM.snowman = (d) => {
  const g = new THREE.Group();
  const snow = monsterMat('fur', 0xf4f8fc), shadow = monsterMat('fur', 0xd5e3ee), eye = monsterMat('glow', 0xff1744);
  const coal = monsterMat('dark', 0x1a1a1a), carrot = monsterMat('dark', 0xef6c00), stick = monsterMat('dark', 0x5d4037);
  const r = { legs: [] };
  const body = pivot(g, 0, 0, 0);
  r.body = body;
  P(body, ICO, snow, 0, 0.5, 0, 0.6, 0.52, 0.6);
  P(body, ICO, shadow, 0, 0.25, 0, 0.62, 0.3, 0.62);
  P(body, ICO, snow, 0, 1.18, 0, 0.44, 0.4, 0.44);
  for (let i = 0; i < 3; i++) B(body, coal, 0, 0.95 + i * 0.16, 0.42, 0.07, 0.07, 0.04);
  const head = pivot(body, 0, 1.62, 0);
  r.head = head;
  P(head, ICO, snow, 0, 0.1, 0, 0.32, 0.3, 0.32);
  for (const s of [-1, 1]) B(head, eye, s * 0.11, 0.17, 0.28, 0.08, 0.05, 0.03, 0, 0, s * -0.4);
  P(head, CONE4, carrot, 0, 0.08, 0.38, 0.06, 0.24, 0.06, PI / 2, 0, 0);
  for (let i = 0; i < 5; i++) B(head, coal, -0.12 + i * 0.06, -0.04 - Math.sin((i / 4) * PI) * -0.03, 0.29, 0.04, 0.04, 0.03);
  B(head, coal, 0, 0.36, 0, 0.42, 0.04, 0.42); // 帽
  B(head, coal, 0, 0.5, 0, 0.28, 0.28, 0.28);
  B(head, eye, 0, 0.4, 0.145, 0.29, 0.05, 0.01);
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 0.4, 1.2, 0);
    r[s < 0 ? 'armL' : 'armR'] = arm;
    B(arm, stick, s * 0.25, -0.05, 0, 0.55, 0.06, 0.06, 0, 0, s * -0.5);
    B(arm, stick, s * 0.48, 0.12, 0, 0.18, 0.05, 0.05, 0, 0, s * 0.6);
  }
  return { g, r, hits: [{ y: 0.5, z: 0, r: 0.55 }, { y: 1.18, z: 0, r: 0.42 }, { y: 1.72, z: 0, r: 0.3, head: true }], height: 2.2, float: true };
};

// ---------- 原型 cache + clone ----------
const PROTOS = new Map();
function collectRig(src, dst, srcRig) {
  // srcRig 嘅 Object3D → 喺 clone 入面搵返同一個位（用 path）
  const pathOf = (o) => {
    const p = [];
    while (o && o !== src) {
      p.unshift(o.parent.children.indexOf(o));
      o = o.parent;
    }
    return p;
  };
  const at = (path) => path.reduce((o, i) => o.children[i], dst);
  const out = { legs: [] };
  for (const [k, v] of Object.entries(srcRig)) {
    if (k === 'legs') out.legs = v.map((l) => at(pathOf(l)));
    else if (v && v.isObject3D) out[k] = at(pathOf(v));
  }
  return out;
}

export function buildMonster(def) {
  let proto = PROTOS.get(def.id);
  if (!proto) {
    const fam = FAM[def.family] || FAM.golem;
    const built = fam(def);
    mergeGroup(built.g);
    proto = built;
    PROTOS.set(def.id, proto);
  }
  const g = proto.g.clone();
  const rig = collectRig(proto.g, g, proto.r);
  const obj = new THREE.Group();
  obj.add(g);
  obj.scale.setScalar(def.size || 1);
  // 記住每個關節本身嘅角度（動畫喺上面加）
  g.traverse((o) => { o.userData.r0 = o.rotation.clone(); o.userData.p0 = o.position.clone(); });
  return { obj, rig, hits: proto.hits, height: proto.height, quad: !!proto.quad, float: !!proto.float, spider: !!proto.spider };
}

// ---------- 動畫 ----------
// m.anim = { phase, moving 0..1, atk 0..1（-1 = 冇打緊）, atkKind: 'swing'|'slam'|'cast'|'throw'|'bite'|'scream'|'summon', crouch 0..1, air }
const rot = (o, x = 0, y = 0, z = 0) => {
  if (!o) return;
  const r0 = o.userData.r0;
  o.rotation.set(r0.x + x, r0.y + y, r0.z + z);
};
export function animateMonster(m, dt, time) {
  const { rig: r, anim: a, model } = m;
  const mv = a.moving;
  const s = Math.sin(a.phase);
  const c = Math.cos(a.phase);
  const atk = a.atk;
  const on = atk >= 0;
  // 攻擊曲線：0–0.55 舉起（windup），0.55–0.75 落手，之後收返
  const up = on ? (atk < 0.55 ? atk / 0.55 : atk < 0.75 ? 1 - (atk - 0.55) / 0.2 * 1.6 : -0.6 * (1 - (atk - 0.75) / 0.25)) : 0;
  const crouch = a.crouch || 0;
  const body = r.body;
  if (body) {
    const p0 = body.userData.p0;
    body.position.y = p0.y + (model.float ? Math.sin(time * 2.2 + m.seed) * 0.15 : Math.abs(s) * 0.06 * mv) - crouch * 0.25;
  }
  if (model.spider) {
    r.legs.forEach((l, i) => {
      const ph = a.phase * 1.5 + (i % 2 ? PI : 0) + (i >= 4 ? PI / 2 : 0);
      rot(l, 0, Math.sin(ph) * 0.35 * mv, Math.max(0, Math.cos(ph)) * 0.35 * mv - crouch * 0.3);
    });
    rot(r.head, on ? -up * 0.4 : 0);
    rot(body, on && a.atkKind !== 'bite' ? -up * 0.3 : 0);
    return;
  }
  if (model.quad) {
    const legs = r.legs;
    rot(legs[0], s * 0.8 * mv);
    rot(legs[3], s * 0.8 * mv);
    rot(legs[1], -s * 0.8 * mv);
    rot(legs[2], -s * 0.8 * mv);
    rot(body, -crouch * 0.25 + (a.air ? -0.3 : 0));
    rot(r.head, on ? -up * 0.5 : Math.sin(time * 1.3 + m.seed) * 0.05);
    rot(r.jaw, on ? Math.max(0, up) * 0.7 : 0.05 + Math.max(0, Math.sin(time * 3 + m.seed)) * 0.08);
    rot(r.tail, 0, Math.sin(time * 6 + m.seed) * 0.4 * (0.3 + mv));
    return;
  }
  // 兩隻腳／飄
  if (!model.float) {
    rot(r.legL, s * 0.75 * mv - crouch * 0.6);
    rot(r.legR, -s * 0.75 * mv - crouch * 0.6);
  } else {
    rot(r.robe, Math.sin(time * 2 + m.seed) * 0.08 + mv * 0.25);
  }
  rot(body, mv * 0.08 + crouch * 0.35);
  if (r.ring) {
    r.ring.rotation.y = time * 1.6 + m.seed;
    if (r.ring2) r.ring2.rotation.y = -time * 2.4;
    if (r.core) r.core.rotation.y = Math.sin(time) * 0.4;
  }
  let la = -s * 0.5 * mv;
  let ra = s * 0.5 * mv;
  const k = a.atkKind;
  if (on) {
    if (k === 'slam' || k === 'summon' || k === 'scream') {
      la = ra = -2.7 * Math.max(0, up) + (up < 0 ? -up * 0.6 : 0);
      if (k === 'scream') la = ra = -1.2 * Math.max(0, up);
    } else if (k === 'cast') {
      ra = -1.6 * Math.max(0.3, up);
      la = -0.6 * Math.max(0, up);
    } else if (k === 'throw') {
      ra = up > 0 ? -2.8 * up : -1.2;
    } else if (k === 'bow') {
      la = -1.5;
      ra = -1.4 + Math.max(0, up) * 0.2;
    } else {
      ra = up > 0 ? -2.4 * up : 0.6 * -up;
      if (r.weaponL) la = up > 0 ? -2.0 * up : 0.6 * -up;
    }
  }
  if (r.shield && !on) la = -0.9; // 盾舉喺前面
  rot(r.armL, la, 0, k === 'bow' && on ? 0 : 0);
  rot(r.armR, ra);
  rot(r.jaw, on && (k === 'scream' || k === 'bite') ? Math.max(0, up) * 0.5 : 0);
  rot(r.head, k === 'scream' && on ? -Math.max(0, up) * 0.4 : Math.sin(time * 0.9 + m.seed) * 0.06);
  rot(r.head2, k === 'scream' && on ? -Math.max(0, up) * 0.4 : Math.sin(time * 1.3 + m.seed + 2) * 0.12);
}
