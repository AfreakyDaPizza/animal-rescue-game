// 👑 Bunker Boss 加裝 + 動畫（Issue #38，2026-12-10 小朋友：「the boss looks ugly make them moving animation and stuff」）
// 冰怪模型仍然用 src/bunker/monsterModels.js（Snowy Bunker 共用，唔改）；呢度喺上面加：
//   dressBoss(f)        → 皇冠／角、發光眼、胸口發光核心、肩甲（有尖刺）、腰帶、背脊冰晶、手上嘅冰球（掟嘢用）
//   poseFighter(f, ...) → 成隻嘅身體動作：唞氣、行路踩地（搖 + 塵）、出招前預備（向後仰 + 發光）→ 出招向前衝、
//                         被打中（向後仰 + 壓扁）、大叫（企高 + 震）、瞓緊（彎腰慢慢唞氣）
//   createDebris(group) → 死嘅時候碎開一舊舊冰（InstancedMesh，一個 draw call）
// 2026-12-12 v3（小朋友：「detailed like the mega digger boss」）：加裝全部方塊（樓梯尖、方塊寶石）+ 刮花鐵紋理 + 鉚釘 + 兩層肩甲 + 護腕 + 膝甲；
//   Boss 本身嘅物料 clone 一份加像素紋理（skinBoss，Snowy Bunker 嗰份唔郁）
// 全部唔加燈；發光物料（toneMapped: false，> 1 = bloom）每隻 Boss 自己一份（可以閃）。

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STEP_SPIKE, STEP_GEM, metalTex, grainTex, furEdgeTex, iceTex } from '../wilderness/wildBlocky.js';

const PI = Math.PI;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BALL = new THREE.IcosahedronGeometry(1, 1);
// 🧱 v3 方塊版（2026-12-12）：樓梯尖（底喺 y = 0）、樓梯寶石
const SPIKE = STEP_SPIKE.clone().translate(0, 0.5, 0);
const GEM = STEP_GEM;

const MATS = new Map();
function mat(key, make) {
  if (!MATS.has(key)) MATS.set(key, make());
  return MATS.get(key);
}
const plateMat = () => mat('plate', () => new THREE.MeshStandardMaterial({ color: 0x5d6984, roughness: 0.45, metalness: 0.3, map: metalTex() }));
const plateLight = () => mat('plate2', () => new THREE.MeshStandardMaterial({ color: 0x95a3b8, roughness: 0.4, metalness: 0.3, map: metalTex() }));
const goldMat = () => mat('gold', () => new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: 0.35, metalness: 0.35, emissive: 0x5a3a00, map: metalTex() }));
const hornMat = () => mat('horn', () => new THREE.MeshStandardMaterial({ color: 0x3a3038, roughness: 0.6, metalness: 0.2, map: grainTex() }));
const leatherMat = () => mat('leather', () => new THREE.MeshStandardMaterial({ color: 0x5a3d2c, roughness: 0.9, map: furEdgeTex() }));
const crystalMat = (hex) => mat(`crys${hex}`, () => {
  const c = new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.35);
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.85, emissive: c.clone().multiplyScalar(0.5), flatShading: true });
});
const iceBallMat = () => mat('iceball', () => new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.15, metalness: 0.1, emissive: 0x2a8fd0, emissiveIntensity: 0.9, flatShading: true }));

// 一個關節「自己」嘅 mesh 有幾大（唔計子關節）→ 喺關節本地座標
const _b = new THREE.Box3();
function ownBox(part) {
  const out = new THREE.Box3();
  if (!part) return out;
  for (const c of part.children) {
    if (!c.isMesh) continue;
    c.updateMatrix();
    if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
    out.union(_b.copy(c.geometry.boundingBox).applyMatrix4(c.matrix));
  }
  return out;
}
function add(parent, geo, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.rotation.set(rx, ry, rz);
  o.castShadow = false;
  o.userData.dress = true;
  parent.add(o);
  return o;
}

// ---------- 🧱 像素紋理（2026-12-12 Issue #38「detailed like the mega digger」）----------
// Boss 自己嘅 mesh 換做有紋理嘅物料（clone，唔改 Snowy Bunker 共用嗰份）：毛 = 毛紋、金屬 = 刮花、冰 = 冰紋、其他 = 細粒
const SKINS = new Map();
function texFor(m) {
  if (!m.isMeshStandardMaterial || m.transparent || m.map) return null;
  if (m.emissive && m.emissiveIntensity > 1.2 && m.emissive.getHex() !== 0) return null;
  if (m.metalness >= 0.3) return metalTex();
  if (m.roughness >= 0.95) return furEdgeTex();
  if (m.roughness <= 0.3) return iceTex();
  return grainTex();
}
function skinBoss(obj) {
  obj.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.uv) return;
    const tex = texFor(o.material);
    if (!tex) return;
    const key = `${o.material.uuid}|${tex.uuid}`;
    if (!SKINS.has(key)) {
      const m2 = o.material.clone();
      m2.map = tex;
      SKINS.set(key, m2);
    }
    o.material = SKINS.get(key);
  });
}
// 一排鉚釘
function rivets(parent, m, x0, x1, y, z, n, s) {
  for (let i = 0; i < n; i++) add(parent, BOX, m, n > 1 ? x0 + ((x1 - x0) * i) / (n - 1) : x0, y, z, s, s, s * 0.6);
}

// ---------- 👑 加裝（v3：全部方塊 + 紋理 + 鉚釘 + 多層甲）----------
export function dressBoss(f) {
  const r = f.rig;
  const def = f.def;
  const glowC = new THREE.Color(def.glow || 0x18ffff);
  const glow = new THREE.MeshBasicMaterial({ color: glowC.clone().multiplyScalar(2.2), toneMapped: false });
  const eyes = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.35, 0.25), toneMapped: false });
  f.glowMat = glow;
  f.glowBase = glowC.clone().multiplyScalar(2.2);
  f.eyeMat = eyes;
  skinBoss(f.obj); // 先換本身嘅物料，之後加嘅加裝自己有紋理
  const quad = f.model.quad || f.model.spider;
  const floaty = f.model.float;
  // 頭：金皇冠（樓梯尖 + 寶石 + 鉚釘）+ 兩節方塊角 + 發光眼 + 眉
  const hb = ownBox(r.head);
  if (r.head && !hb.isEmpty()) {
    const w = hb.max.x - hb.min.x, d = hb.max.z - hb.min.z, top = hb.max.y, cz = (hb.min.z + hb.max.z) / 2;
    const s = Math.max(w, d);
    const fam = def.family;
    const hat = def.crown || fam === 'wizard' || fam === 'snowman' || fam === 'mech' || fam === 'krampus'; // 已經有帽／皇冠／係機械
    if (!hat) {
      add(r.head, BOX, goldMat(), 0, top + s * 0.05, cz, w * 1.1, s * 0.12, d * 1.1);
      add(r.head, BOX, plateMat(), 0, top + s * 0.005, cz, w * 1.12, s * 0.04, d * 1.12);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        const big = i === 0;
        add(r.head, SPIKE, goldMat(), Math.sin(a) * w * 0.42, top + s * 0.1, cz + Math.cos(a) * d * 0.42, s * (big ? 0.16 : 0.11), s * (big ? 0.46 : 0.3), s * (big ? 0.16 : 0.11));
      }
      add(r.head, GEM, glow, 0, top + s * 0.06, hb.max.z * 1.02 + s * 0.06, s * 0.08, s * 0.1, s * 0.04);
      for (const k of [-1, 1]) add(r.head, BOX, glow, k * w * 0.3, top + s * 0.06, hb.max.z * 1.02 + s * 0.05, s * 0.05, s * 0.05, 0.02);
      rivets(r.head, plateLight(), -w * 0.45, w * 0.45, top + s * 0.05, cz + d * 0.56, 6, s * 0.035);
    }
    for (const k of fam === 'snowman' || fam === 'mech' || fam === 'wizard' ? [] : [-1, 1]) {
      // 角：三節方塊，向外再向上（尖發光）
      const base = add(r.head, SPIKE, hornMat(), k * w * 0.5, top - s * 0.2, cz, s * 0.16, s * 0.4, s * 0.16, 0, 0, -k * 1.15);
      base.userData.horn = true;
      add(r.head, BOX, goldMat(), k * w * 0.52, top - s * 0.17, cz, s * 0.18, s * 0.06, s * 0.18, 0, 0, -k * 1.15);
      add(r.head, SPIKE, hornMat(), k * (w * 0.5 + s * 0.3), top - s * 0.02, cz, s * 0.11, s * 0.36, s * 0.11, 0, 0, -k * 0.25);
      add(r.head, SPIKE, glow, k * (w * 0.5 + s * 0.33), top + s * 0.26, cz, s * 0.05, s * 0.12, s * 0.05, 0, 0, -k * 0.1);
    }
    const ey = quad ? hb.min.y + (top - hb.min.y) * 0.66 : hb.min.y + (top - hb.min.y) * 0.58;
    const ex = quad ? 0.26 : 0.22;
    for (const k of [-1, 1]) {
      add(r.head, BOX, eyes, k * w * ex, ey, hb.max.z + 0.012, w * 0.17, s * 0.07, 0.03, 0, 0, k * 0.22);
      add(r.head, BOX, hornMat(), k * w * ex, ey + s * 0.075, hb.max.z + 0.02, w * 0.22, s * 0.045, 0.04, 0, 0, k * 0.35); // 嬲眉
    }
  }
  // 身：胸甲（鐵板 + 鉚釘 + 金邊）+ 發光核心（方框 + 寶石）+ 腰帶 + 背脊樓梯冰晶
  const bb = ownBox(r.body);
  if (r.body && !bb.isEmpty()) {
    const w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y, d = bb.max.z - bb.min.z;
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    const s = Math.min(w, h, d);
    if (!quad) {
      const cy = bb.min.y + h * 0.62;
      const fz = bb.max.z;
      add(r.body, BOX, plateMat(), cx, cy, fz + 0.03, w * 0.5, h * 0.34, 0.08);
      add(r.body, BOX, plateLight(), cx, cy, fz + 0.06, w * 0.26, h * 0.22, 0.05);
      add(r.body, BOX, goldMat(), cx, cy + h * 0.18, fz + 0.06, w * 0.54, h * 0.035, 0.07);
      add(r.body, BOX, goldMat(), cx, cy - h * 0.18, fz + 0.06, w * 0.54, h * 0.035, 0.07);
      for (const k of [-1, 1]) add(r.body, BOX, goldMat(), cx + k * w * 0.26, cy, fz + 0.06, w * 0.035, h * 0.38, 0.07);
      rivets(r.body, plateLight(), cx - w * 0.2, cx + w * 0.2, cy + h * 0.13, fz + 0.08, 4, s * 0.045);
      rivets(r.body, plateLight(), cx - w * 0.2, cx + w * 0.2, cy - h * 0.13, fz + 0.08, 4, s * 0.045);
      f.core = add(r.body, GEM, glow, cx, cy, fz + 0.13, s * 0.13, s * 0.17, s * 0.07);
      // 散熱／符文條（兩邊）
      for (const k of [-1, 1]) for (let i = 0; i < 3; i++) add(r.body, BOX, glow, cx + k * w * 0.4, cy + h * (0.1 - i * 0.08), fz + 0.02, w * 0.1, h * 0.025, 0.03);
      if (!floaty) {
        add(r.body, BOX, leatherMat(), cx, bb.min.y + h * 0.16, cz, w * 1.06, h * 0.11, d * 1.06);
        add(r.body, BOX, goldMat(), cx, bb.min.y + h * 0.16, bb.max.z + 0.05, w * 0.18, h * 0.15, 0.07);
        add(r.body, BOX, glow, cx, bb.min.y + h * 0.16, bb.max.z + 0.09, w * 0.07, h * 0.06, 0.03);
        rivets(r.body, goldMat(), cx - w * 0.45, cx + w * 0.45, bb.min.y + h * 0.16, bb.max.z + 0.04, 8, s * 0.05);
      }
      // 背脊冰晶（樓梯）+ 背甲
      add(r.body, BOX, plateMat(), cx, bb.min.y + h * 0.62, bb.min.z - 0.03, w * 0.7, h * 0.5, 0.08);
      rivets(r.body, plateLight(), cx - w * 0.3, cx + w * 0.3, bb.min.y + h * 0.84, bb.min.z - 0.08, 4, s * 0.05);
      for (let i = 0; i < 3; i++) {
        const x = cx + (i - 1) * w * 0.26;
        add(r.body, SPIKE, crystalMat(def.glow || 0x18ffff), x, bb.min.y + h * (0.72 + (i === 1 ? 0.1 : 0)), bb.min.z + d * 0.06, s * 0.17, s * (i === 1 ? 0.8 : 0.55), s * 0.17, -0.75, 0, (i - 1) * -0.35);
      }
    } else {
      // 四隻腳／蜘蛛：一塊塊背甲（鉚釘）+ 樓梯尖刺 + 發光頸圈
      for (let i = 0; i < 3; i++) {
        const z = bb.min.z + d * (0.25 + i * 0.25);
        add(r.body, BOX, plateMat(), cx, bb.max.y + 0.01, z, w * 0.72, s * 0.09, d * 0.21, 0.12);
        add(r.body, BOX, goldMat(), cx, bb.max.y + 0.02, z + d * 0.1, w * 0.74, s * 0.04, s * 0.05, 0.12);
        rivets(r.body, plateLight(), cx - w * 0.3, cx + w * 0.3, bb.max.y + s * 0.06, z, 4, s * 0.05);
        add(r.body, SPIKE, crystalMat(def.glow || 0x18ffff), cx, bb.max.y + s * 0.05, z, s * 0.14, s * 0.5, s * 0.14, -0.35);
      }
      f.core = add(r.body, BOX, glow, cx, bb.min.y + h * 0.65, bb.max.z + 0.01, w * 0.9, h * 0.12, 0.05);
      add(r.body, BOX, goldMat(), cx, bb.min.y + h * 0.65, bb.max.z + 0.005, w * 0.95, h * 0.2, 0.04);
    }
  }
  // 手：兩層肩甲（金邊 + 鉚釘 + 樓梯尖刺）+ 手臂護甲 + 發光符文
  for (const k of ['armL', 'armR']) {
    const arm = r[k];
    const ab = ownBox(arm);
    if (!arm || ab.isEmpty()) continue;
    const sgn = k === 'armL' ? -1 : 1;
    const w = ab.max.x - ab.min.x, d = ab.max.z - ab.min.z, h = ab.max.y - ab.min.y;
    const cx = (ab.min.x + ab.max.x) / 2, cz = (ab.min.z + ab.max.z) / 2;
    const s = Math.max(w, d);
    const top = ab.max.y;
    const ps = Math.min(s, h * 0.5); // 肩甲大細（唔好大過隻手）
    add(arm, BOX, plateLight(), cx + sgn * w * 0.08, top - ps * 0.1, cz, w * 1.3, ps * 0.4, d * 1.3, 0, 0, sgn * -0.18);
    add(arm, BOX, plateMat(), cx + sgn * w * 0.1, top - ps * 0.34, cz, w * 1.2, ps * 0.16, d * 1.2, 0, 0, sgn * -0.18);
    add(arm, BOX, goldMat(), cx + sgn * w * 0.1, top - ps * 0.43, cz, w * 1.24, ps * 0.05, d * 1.24, 0, 0, sgn * -0.18);
    rivets(arm, goldMat(), cx - w * 0.4, cx + w * 0.5, top - ps * 0.1, cz + d * 0.66, 3, ps * 0.07);
    add(arm, SPIKE, plateMat(), cx + sgn * w * 0.3, top + ps * 0.05, cz, ps * 0.18, ps * 0.48, ps * 0.18, 0, 0, sgn * -0.45);
    add(arm, SPIKE, plateMat(), cx + sgn * w * 0.05, top + ps * 0.05, cz + d * 0.25, ps * 0.13, ps * 0.34, ps * 0.13, 0.3, 0, sgn * -0.25);
    add(arm, SPIKE, plateMat(), cx + sgn * w * 0.05, top + ps * 0.05, cz - d * 0.25, ps * 0.13, ps * 0.3, ps * 0.13, -0.3, 0, sgn * -0.25);
    if (h > s * 1.6) {
      add(arm, BOX, glow, cx + sgn * w * 0.51, ab.min.y + h * 0.45, cz, 0.03, h * 0.28, d * 0.22);
      add(arm, BOX, plateMat(), cx, ab.min.y + h * 0.3, cz, w * 1.14, h * 0.16, d * 1.14); // 護腕
      add(arm, BOX, goldMat(), cx, ab.min.y + h * 0.38, cz, w * 1.16, h * 0.03, d * 1.16);
    }
    // 手度嘅冰球（掟嘢前見到佢揸住）
    if (k === 'armR') {
      const ball = add(arm, BALL, iceBallMat(), cx, ab.min.y - 0.1, cz + d * 0.2, 1, 1, 1);
      ball.visible = false;
      f.handBall = ball;
    }
  }
  // 腳：膝甲 + 金邊（有腳先加）
  for (const leg of new Set([r.legL, r.legR, ...(r.legs || [])])) {
    const lb = ownBox(leg);
    if (!leg || lb.isEmpty() || quad) continue;
    const w = lb.max.x - lb.min.x, d = lb.max.z - lb.min.z, h = lb.max.y - lb.min.y;
    const cx = (lb.min.x + lb.max.x) / 2, cz = (lb.min.z + lb.max.z) / 2;
    add(leg, BOX, plateMat(), cx, lb.min.y + h * 0.55, lb.max.z + 0.02, w * 0.8, h * 0.22, 0.08);
    add(leg, BOX, goldMat(), cx, lb.min.y + h * 0.42, cz, w * 1.1, h * 0.05, d * 1.1);
    add(leg, BOX, plateLight(), cx, lb.min.y + h * 0.55, lb.max.z + 0.06, w * 0.12, w * 0.12, 0.04);
  }
  // 加裝焊埋（每個關節同物料一個 mesh → 少 draw call；核心、冰球唔焊，要自己郁）
  for (const node of new Set([r.head, r.body, r.armL, r.armR, r.legL, r.legR, ...(r.legs || [])])) {
    if (!node) continue;
    const buckets = new Map();
    for (const c of node.children) {
      if (!c.isMesh || !c.userData.dress || c === f.core || c === f.handBall) continue;
      if (!buckets.has(c.material)) buckets.set(c.material, []);
      buckets.get(c.material).push(c);
    }
    for (const [m, list] of buckets) {
      if (list.length < 2) continue;
      const geos = list.map((c) => {
        c.updateMatrix();
        const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n);
        return g.applyMatrix4(c.matrix);
      });
      for (const c of list) node.remove(c);
      const merged = new THREE.Mesh(mergeGeometries(geos), m);
      merged.castShadow = false;
      merged.userData.dress = true;
      node.add(merged);
    }
  }
  // 重新記晒所有 mesh（打中閃白要包埋新嘢）
  f.meshes = [];
  f.obj.traverse((o) => { if (o.isMesh) { o.castShadow = false; f.meshes.push([o, o.material]); } });
  // 成隻嘅身體（pose）= obj 入面嗰個 group
  f.pose = f.obj.children[0];
}

// 普通小冰怪都有身體動作
export function prepPose(f) {
  f.pose = f.obj.children[0];
}

// ---------- 🎬 身體動作（每格，animateMonster 之後叫）----------
const ANGRY = new THREE.Color(2.8, 0.35, 0.25);
const WHITE_HOT = new THREE.Color(3, 3, 3);
const up = (atk) => (atk < 0 ? 0 : atk < 0.55 ? atk / 0.55 : atk < 0.75 ? 1 - ((atk - 0.55) / 0.2) * 1.6 : -0.6 * (1 - (atk - 0.75) / 0.25));
export function poseFighter(f, dt, time, fx) {
  const g = f.pose;
  if (!g) return;
  const a = f.anim;
  const boss = !!f.boss;
  f.hitK = Math.max(0, (f.hitK || 0) - dt * 4.5);
  const breath = Math.sin(time * (f.awake ? 2.4 : 1.3) + f.seed);
  let lean = 0, roll = 0, y = 0, sy = 1 + breath * (f.awake ? 0.022 : 0.035), jx = 0, jz = 0;
  // 瞓緊（未醒）：彎腰，大大啖唞氣
  if (boss && !f.awake && !f.dead) {
    lean += 0.22 + breath * 0.04;
    y -= 0.05;
  }
  // 行路：踩地 + 搖 + 向前傾
  if (a.moving) {
    const s = Math.sin(a.phase);
    lean += boss ? 0.13 : 0.1;
    roll += s * (boss ? 0.075 : 0.06);
    y += Math.abs(s) * (boss ? 0.09 : 0.05);
    // 每一步：地上起塵
    const step = Math.floor(a.phase / PI);
    if (boss && step !== f.lastStep && fx) {
      const side = step % 2 ? 1 : -1;
      const c = Math.cos(f.rot), sn = Math.sin(f.rot);
      const ox = side * 0.5 * f.scale;
      fx.burst(f.x + c * ox, 0.15, f.z - sn * ox, { n: 6, color: [1.1, 1.2, 1.35], speed: 2.2, up: 1.6, life: 0.45, gravity: 4 });
    }
    f.lastStep = step;
  }
  // 出招：預備（向後仰、壓低）→ 出手（向前衝）→ 收
  const k = a.atk >= 0 ? up(a.atk) : 0;
  let charge = 0;
  if (a.atk >= 0) {
    const kind = a.atkKind;
    if (kind === 'scream') {
      lean -= 0.38 * Math.max(0, k);
      sy += 0.06 * Math.max(0, k);
      jx += (Math.random() - 0.5) * 0.08 * Math.max(0, k);
      jz += (Math.random() - 0.5) * 0.08 * Math.max(0, k);
    } else if (kind === 'slam') {
      lean += 0.15 * Math.max(0, k);
    } else {
      if (k > 0) {
        lean -= 0.24 * k; // 舉起：向後仰
        sy -= 0.05 * k;
      } else {
        lean += 0.32 * -k / 0.6; // 打落去：向前衝
        sy += 0.03;
      }
      charge = Math.max(0, k);
    }
  }
  // 掟嘢：手上見到冰球
  if (f.handBall) {
    const holding = f.state === 'throw' && f.t < 0.55;
    f.handBall.visible = holding;
    if (holding) f.handBall.scale.setScalar((0.3 + Math.min(1, f.t / 0.3) * 0.42) / f.scale); // 世界大細 ≈ 掟出去嗰粒
  }
  // 被打中：向後仰 + 壓扁 + 側少少
  if (f.hitK > 0) {
    const h = f.hitK * f.hitK;
    lean -= (boss ? 0.16 : 0.32) * h;
    roll += (f.hitRoll || 1) * 0.12 * h;
    sy -= 0.07 * h;
  }
  // 😡 嬲咗：發抖
  if (f.enraged && !f.dead) {
    jx += (Math.random() - 0.5) * 0.025;
    jz += (Math.random() - 0.5) * 0.025;
  }
  // 死緊（fighters.js 會設 f.dying = 0..1）
  if (f.dead && f.dying != null) {
    const t = f.dying;
    if (boss) {
      if (t < 0.25) lean -= 0.35 * (t / 0.25); // 向後退
      else if (t < 0.6) {
        const q = (t - 0.25) / 0.35;
        lean += -0.35 + 0.85 * q; // 跪低
        y -= 0.35 * q;
      } else {
        lean += 0.5;
        y -= 0.35;
        sy += 0.12 * (t - 0.6) / 0.4; // 漲大（就快爆）
      }
      const sh = 0.05 + t * 0.12;
      jx += (Math.random() - 0.5) * sh;
      jz += (Math.random() - 0.5) * sh;
    } else {
      sy += 0.15 * t;
      jx += (Math.random() - 0.5) * 0.12 * t;
    }
  }
  g.rotation.set(lean, 0, roll);
  g.position.set(jx, y, jz);
  const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
  g.scale.set(sxz, sy, sxz);
  // 發光：唞氣咁閃；預備出招更光；嬲咗變紅；死緊變白熱
  if (f.glowMat) {
    let b = 1 + 0.18 * breath + charge * 0.9;
    const c = f.glowMat.color.copy(f.glowBase);
    if (f.enraged) c.lerp(ANGRY, 0.55);
    if (f.dead) { c.lerp(WHITE_HOT, Math.min(1, (f.dying || 0) * 1.4)); b = 1 + (f.dying || 0); }
    if (!f.awake && !f.dead) b *= 0.45;
    c.multiplyScalar(b);
    if (f.eyeMat) f.eyeMat.color.setRGB(2.8, 0.35, 0.25).multiplyScalar(f.awake ? 1 + charge * 0.5 : 0.35);
  }
  if (f.core) f.core.rotation.y = time * 2;
}

// ---------- 💥 碎冰（InstancedMesh pool）----------
export function createDebris(group, max = 140) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.1, flatShading: true, emissive: 0x0b2236 });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, max);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.setColorAt(0, new THREE.Color());
  im.count = 0;
  im.frustumCulled = false;
  group.add(im);
  const list = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
  const _c = new THREE.Color();
  return {
    // 由 (x, y0..y1, z) 一個圓柱範圍爆開
    burst(x, z, { n = 30, r = 1, y0 = 0.3, y1 = 2, size = 0.3, speed = 7, tint = 0xbfe6ff, glow = 0x18ffff } = {}) {
      for (let i = 0; i < n; i++) {
        if (list.length >= max) list.shift();
        const a = Math.random() * PI * 2;
        const d = Math.random() * r;
        const hy = y0 + Math.random() * (y1 - y0);
        const sp = speed * (0.4 + Math.random() * 0.8);
        const isGlow = Math.random() < 0.18;
        _c.set(isGlow ? glow : tint).multiplyScalar(isGlow ? 1.6 : 0.75 + Math.random() * 0.4);
        list.push({
          x: x + Math.cos(a) * d, y: hy, z: z + Math.sin(a) * d,
          vx: Math.cos(a) * sp, vy: 3 + Math.random() * speed * 0.9, vz: Math.sin(a) * sp,
          rx: Math.random() * 6, ry: Math.random() * 6, sx: (Math.random() - 0.5) * 14, sy: (Math.random() - 0.5) * 14,
          s: size * (0.5 + Math.random() * 0.9), life: 1.6 + Math.random() * 1.2, t: 0, col: _c.clone(),
        });
      }
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.t += dt;
        if (p.t > p.life) { list.splice(i, 1); continue; }
        p.vy -= 22 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const fl = p.s * 0.5;
        if (p.y < fl) {
          p.y = fl;
          p.vy = Math.abs(p.vy) > 2 ? -p.vy * 0.35 : 0;
          p.vx *= 0.6;
          p.vz *= 0.6;
          p.sx *= 0.5;
          p.sy *= 0.5;
        }
        p.rx += p.sx * dt;
        p.ry += p.sy * dt;
      }
      im.count = list.length;
      list.forEach((p, i) => {
        const fade = Math.min(1, (p.life - p.t) / 0.5);
        _q.setFromEuler(_e.set(p.rx, p.ry, 0));
        _m.compose(_v.set(p.x, p.y, p.z), _q, _s.setScalar(p.s * fade));
        im.setMatrixAt(i, _m);
        im.setColorAt(i, p.col);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.visible = list.length > 0;
    },
    clear() {
      list.length = 0;
      im.count = 0;
      im.visible = false;
    },
    dispose() {
      im.geometry.dispose();
      m.dispose();
      im.dispose();
    },
  };
}
