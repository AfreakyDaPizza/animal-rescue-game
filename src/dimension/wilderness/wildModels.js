// 🌲 The Wilderness 模型（Issue #38 第 4 階段）：方塊（Roblox）風格，冇血，打散 = 碎冰／碎石
//   5 隻召喚 Boss：😈 Krampus（借 src/krampusModel.js buildKrampusRig，放大、飄住）、🧪 Dr Toxin 揸 Yeti 機甲、⛄ 更型嘅 Evil Snowman、
//   ⛰️ Titan Peaks（花崗岩泰坦 + 金皇冠 + 雪山膊頭）、👑 Aurora King（極光冰王 + 極光披風 + 權杖）
//   🧔 Mr Survivo（原創：皮草大褸、鬍鬚、護目鏡、油燈、大背囊）、🏏 拐杖糖棒球棍、🔥 Fire Summoner Ore、🗿 雕像（Boss 樣 → 石頭）
//
// 每隻 Boss：const b = buildWildBoss(kind) → { g（腳 y = 0，面向 +z）, height, meshes（閃白用）, animate(t, dt, A) }
//   A = { move: 0..1, atk: 'swipe'|'slam'|'charge'|'volley'|'rain'|'beam'|'rings'|'summon'|'roar'|null, k: 0..1（招式進度）, rage: 0|1, air: 0..1 }
//   招式曲線：0–0.55 舉起（預警）→ 0.55–0.75 落手 → 收返（同 src/bunker/monsterModels.js 一樣）
// 效能：每個關節（pivot）入面同一物料嘅細件 merge 埋一個 mesh（mergeStatic）；冇燈、冇影，發光靠 Bloom

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildKrampusRig, krampusFx } from '../../krampusModel.js';

const PI = Math.PI;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CONE4 = new THREE.ConeGeometry(1, 1, 4).rotateY(PI / 4);
const OCTA = new THREE.OctahedronGeometry(1, 0);
const ICO = new THREE.IcosahedronGeometry(1, 1);
const ICO0 = new THREE.IcosahedronGeometry(1, 0);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6);

// ---------- 物料（cache）----------
const MC = new Map();
export function sm(color, o = {}) {
  const k = `s${color}|${JSON.stringify(o)}`;
  if (!MC.has(k)) MC.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }));
  return MC.get(k);
}
// 發光（> 1 = Bloom）
export function gm(color, k = 2) {
  const key = `g${color}|${k}`;
  if (!MC.has(key)) MC.set(key, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false }));
  return MC.get(key);
}
const ICEM = () => sm(0xbfe9ff, { roughness: 0.1, metalness: 0.1, emissive: 0x2a8fd0, emissiveIntensity: 0.35, flatShading: true });

function P(parent, geo, mat, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
const bx = (p, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => P(p, BOX, mat, x, y, z, w, h, d, rx, ry, rz);
function pv(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
// 一條方塊由 a 去 b（手指、樹枝、鐵鏈）
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
function rod(parent, a, b, w, mat) {
  _a.set(...a);
  _b.set(...b);
  const len = _a.distanceTo(_b);
  const m = new THREE.Mesh(BOX, mat);
  m.scale.set(w, len, w);
  m.position.copy(_a).add(_b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(_up, _b.clone().sub(_a).normalize());
  parent.add(m);
  return m;
}

// ---------- 合併：每個節點入面同一物料嘅 mesh 變一個 ----------
export function mergeStatic(root, keep = new Set()) {
  const nodes = [];
  root.traverse((o) => { if (!o.isMesh && !o.isPoints) nodes.push(o); });
  for (const node of nodes) {
    const buckets = new Map();
    for (const c of node.children) {
      if (!c.isMesh || keep.has(c) || c.userData.keep || c.children.length) continue;
      if (!buckets.has(c.material)) buckets.set(c.material, []);
      buckets.get(c.material).push(c);
    }
    for (const [mat, list] of buckets) {
      if (list.length < 2) continue;
      const geos = list.map((m) => {
        m.updateMatrix();
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
        g.applyMatrix4(m.matrix);
        return g;
      });
      const merged = new THREE.Mesh(mergeGeometries(geos), mat);
      for (const m of list) node.remove(m);
      node.add(merged);
    }
  }
  return root;
}
const meshesOf = (g) => {
  const out = [];
  g.traverse((o) => { if (o.isMesh) out.push(o); });
  return out;
};
// 招式曲線（舉起 → 落手 → 收返）
const upOf = (k) => (k < 0.55 ? k / 0.55 : k < 0.75 ? 1 - ((k - 0.55) / 0.2) * 1.6 : -0.6 * (1 - (k - 0.75) / 0.25));
const ease = (k) => k * k * (3 - 2 * k);

// =====================================================================================
// 😈 KRAMPUS（放大、飄住；招式：樺樹枝抽、衝、擲詛咒波、叫雪人、落煤炭雨）
// =====================================================================================
function buildKrampusBoss() {
  const g = new THREE.Group();
  const { g: inner, r } = buildKrampusRig();
  g.add(inner);
  mergeStatic(inner);
  const body0 = r.body.position.y;
  const head = r.head;
  return {
    g, height: 5.2, rig: r, name: 'krampus',
    animate(t, dt, A) {
      const up = A.atk ? upOf(A.k) : 0;
      krampusFx(r, t, A.move, A.rage || (A.atk === 'roar' || A.atk === 'summon' ? 1 : 0));
      r.body.position.y = body0 + Math.sin(t * 1.3) * 0.14 + (A.atk === 'slam' ? Math.max(0, up) * 0.8 : 0);
      r.body.rotation.x = A.move * 0.18 + (A.atk === 'charge' ? 0.35 * Math.min(1, A.k * 3) : 0);
      head.rotation.y = Math.sin(t * 0.45) * 0.2;
      head.rotation.x = 0.1 + (A.atk === 'roar' ? -0.4 * Math.max(0, up) : 0);
      let ra = -0.45 + Math.sin(t * 1.2) * 0.12 + Math.sin(t * 5) * 0.3 * A.move;
      let la = -0.25 - Math.sin(t * 5) * 0.3 * A.move;
      let rz = 0.15, lz = -0.12;
      if (A.atk === 'swipe') { ra = up > 0 ? -2.6 * up : 0.9 * -up; rz = 0.15 + Math.max(0, up) * 0.4; }
      else if (A.atk === 'volley') { la = -1.6 * Math.max(0.2, up); ra = -1.2 * Math.max(0.2, up); }
      else if (A.atk === 'summon' || A.atk === 'roar' || A.atk === 'rain') { la = ra = -2.7 * Math.max(0, up); lz = -0.5; rz = 0.5; }
      else if (A.atk === 'slam') { la = ra = up > 0 ? -2.8 * up : 0.5; }
      else if (A.atk === 'charge') { la = ra = 0.9; }
      r.armR.rotation.set(ra, 0, rz);
      r.armL.rotation.set(la, 0, lz);
    },
  };
}

// =====================================================================================
// 🧪 DR TOXIN + YETI MACHINE：白毛裝甲機甲雪人，心口玻璃駕駛艙坐住 Dr Toxin，背後毒罐、膊頭導彈、發綠光
// =====================================================================================
function buildDrToxinPilot() {
  const g = new THREE.Group();
  const coat = sm(0xe8eef0, { roughness: 0.8 });
  const skin = sm(0x8bc34a, { roughness: 0.7 }); // 變異咗：綠色皮膚
  const mask = sm(0x263238, { roughness: 0.5, metalness: 0.4 });
  const lens = gm(0x76ff03, 2.4);
  bx(g, 0.7, 0.9, 0.42, coat, 0, 0.45, 0);
  bx(g, 0.12, 0.8, 0.04, sm(0x37474f), -0.12, 0.45, 0.22, 0, 0, 0.15);
  bx(g, 0.12, 0.8, 0.04, sm(0x37474f), 0.12, 0.45, 0.22, 0, 0, -0.15);
  bx(g, 0.5, 0.5, 0.5, skin, 0, 1.15, 0);
  bx(g, 0.54, 0.34, 0.2, mask, 0, 1.1, 0.2);
  for (const s of [-1, 1]) P(g, CYL, lens, s * 0.13, 1.2, 0.32, 0.12, 0.06, 0.12, PI / 2);
  P(g, CYL, mask, 0, 0.98, 0.36, 0.1, 0.2, 0.1, PI / 2);
  for (let k = 0; k < 5; k++) bx(g, 0.08, 0.22, 0.08, sm(0xf5f5f5), -0.22 + k * 0.11, 1.45, -0.18, -0.5, 0, (k - 2) * 0.35); // 白頭髮
  // 手：一隻普通、一隻變異大爪
  const armL = pv(g, -0.45, 0.8, 0);
  bx(armL, 0.3, 0.6, 0.32, skin, 0, -0.2, 0.1);
  for (let k = 0; k < 3; k++) bx(armL, 0.08, 0.26, 0.08, gm(0x76ff03, 1.6), -0.08 + k * 0.08, -0.55, 0.2, 0.4);
  const armR = pv(g, 0.42, 0.8, 0);
  bx(armR, 0.18, 0.55, 0.2, coat, 0, -0.2, 0.1);
  return { g, armL, armR };
}
function buildToxinMech() {
  const g = new THREE.Group();
  const fur = sm(0xf2f6fa, { roughness: 1 });
  const fur2 = sm(0xd5dee8, { roughness: 1 });
  const steel = sm(0x56636e, { roughness: 0.4, metalness: 0.6 });
  const dark = sm(0x232a30, { roughness: 0.5, metalness: 0.5 });
  const haz = sm(0xffc107, { roughness: 0.5 });
  const tox = gm(0x76ff03, 2.4);
  const toxDim = gm(0x76ff03, 1.2);
  const glass = sm(0x9cff9c, { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, emissive: 0x1b5e20, emissiveIntensity: 0.4 });
  const R = { legs: [] };
  // 腳（粗、毛 + 鐵靴）
  for (const s of [-1, 1]) {
    const l = pv(g, s * 1.0, 2.6, 0);
    bx(l, 1.2, 1.5, 1.2, fur, 0, -0.6, 0);
    bx(l, 1.0, 1.2, 1.0, steel, 0, -1.7, 0);
    bx(l, 1.5, 0.5, 1.9, dark, 0, -2.4, 0.2);
    for (let k = 0; k < 3; k++) bx(l, 0.3, 0.3, 0.4, steel, -0.45 + k * 0.45, -2.5, 1.2);
    bx(l, 1.25, 0.18, 1.25, haz, 0, -1.15, 0);
    R[s < 0 ? 'legL' : 'legR'] = l;
    R.legs.push(l);
  }
  // 身
  const body = pv(g, 0, 2.6, 0);
  R.body = body;
  bx(body, 3.2, 2.6, 2.2, fur, 0, 1.5, 0);
  bx(body, 3.4, 0.4, 2.4, dark, 0, 0.2, 0);
  bx(body, 2.6, 1.4, 1.8, fur2, 0, 3.1, -0.1);
  for (let k = 0; k < 7; k++) bx(body, 0.5, 0.18, 0.06, k % 2 ? dark : haz, -1.5 + k * 0.5, 0.2, 1.23); // 黃黑警告帶
  // 心口駕駛艙（玻璃罩 + Dr Toxin）
  bx(body, 1.9, 1.7, 0.3, steel, 0, 1.75, 1.05);
  const pilot = buildDrToxinPilot();
  pilot.g.position.set(0, 0.95, 0.85);
  pilot.g.scale.setScalar(1.05);
  body.add(pilot.g);
  R.pilot = pilot;
  const dome = P(body, new THREE.SphereGeometry(1, 14, 10, 0, PI * 2, 0, PI / 2), glass, 0, 1.0, 1.2, 0.95, 1.25, 0.6, PI / 2);
  dome.userData.keep = true;
  bx(body, 2.0, 0.16, 0.5, tox, 0, 0.95, 1.25); // 艙底發光
  // 背：兩大罐毒 + 喉 + 煙囪
  for (const s of [-1, 1]) {
    P(body, CYL, steel, s * 0.85, 2.0, -1.45, 0.55, 2.4, 0.55);
    P(body, CYL, toxDim, s * 0.85, 2.0, -1.45, 0.58, 1.6, 0.58);
    P(body, CYL, dark, s * 0.85, 3.4, -1.45, 0.4, 0.4, 0.4);
    P(body, CYL, dark, s * 0.5, 4.3, -1.2, 0.22, 1.2, 0.22);
  }
  // 頭：雪人機甲頭 + 角 + 綠色面罩眼
  const head = pv(body, 0, 4.0, 0.2);
  R.head = head;
  bx(head, 2.0, 1.4, 1.7, fur, 0, 0.5, 0);
  bx(head, 1.8, 0.45, 0.2, dark, 0, 0.6, 0.86);
  R.visor = bx(head, 1.5, 0.22, 0.1, tox, 0, 0.62, 0.95);
  R.visor.userData.keep = true;
  bx(head, 1.4, 0.4, 0.4, steel, 0, 0.0, 0.8); // 下巴
  for (let k = 0; k < 4; k++) bx(head, 0.2, 0.28, 0.12, sm(0xffffff), -0.45 + k * 0.3, -0.12, 1.0); // 鐵牙
  for (const s of [-1, 1]) {
    rod(head, [s * 0.9, 1.0, -0.2], [s * 1.6, 1.8, -0.4], 0.28, sm(0xe0d6c0));
    rod(head, [s * 1.6, 1.8, -0.4], [s * 1.5, 2.4, -0.9], 0.2, sm(0xe0d6c0));
    P(head, CYL, toxDim, s * 1.05, 0.6, 0.3, 0.2, 0.1, 0.2, 0, 0, PI / 2); // 耳燈
  }
  // 手（膊頭 pivot）：大毛手臂 + 鐵爪拳
  for (const s of [-1, 1]) {
    const a = pv(body, s * 2.05, 3.1, 0);
    bx(a, 1.3, 1.3, 1.3, steel, 0, 0.1, 0); // 膊甲
    bx(a, 1.4, 0.2, 1.4, haz, 0, 0.75, 0);
    bx(a, 1.0, 1.6, 1.0, fur, 0, -1.1, 0);
    bx(a, 0.9, 1.4, 0.9, steel, 0, -2.4, 0.1);
    bx(a, 1.3, 1.0, 1.3, dark, 0, -3.4, 0.2); // 拳
    for (let k = 0; k < 3; k++) {
      bx(a, 0.25, 0.7, 0.25, steel, -0.4 + k * 0.4, -4.05, 0.6, 0.3);
      bx(a, 0.12, 0.25, 0.12, tox, -0.4 + k * 0.4, -4.4, 0.75);
    }
    // 膊頭導彈箱
    const pod = bx(a, 0.9, 0.7, 1.0, dark, s * 0.1, 1.0, -0.1);
    for (let k = 0; k < 4; k++) bx(a, 0.2, 0.2, 0.08, tox, s * 0.1 - 0.22 + (k % 2) * 0.44, 0.85 + Math.floor(k / 2) * 0.3, 0.42);
    R[s < 0 ? 'armL' : 'armR'] = a;
    void pod;
  }
  const keep = new Set([dome, R.visor]);
  mergeStatic(g, keep);
  const body0 = body.position.y;
  return {
    g, height: 8.6, rig: R, name: 'toxin',
    animate(t, dt, A) {
      const up = A.atk ? upOf(A.k) : 0;
      const ph = t * 5.5 * A.move;
      R.walk = (R.walk || 0) + dt * 5 * A.move;
      const s = Math.sin(R.walk);
      R.legL.rotation.x = s * 0.55 * A.move;
      R.legR.rotation.x = -s * 0.55 * A.move;
      body.position.y = body0 + Math.abs(Math.sin(R.walk)) * 0.18 * A.move + Math.sin(t * 2) * 0.05 - (A.atk === 'slam' && up < 0 ? 0.6 : 0);
      body.rotation.z = Math.sin(R.walk) * 0.04 * A.move;
      body.rotation.x = A.atk === 'charge' ? 0.3 : A.atk === 'slam' ? -0.25 * Math.max(0, up) : 0;
      let la = -s * 0.4 * A.move, ra = s * 0.4 * A.move, lz = -0.08, rz = 0.08;
      if (A.atk === 'slam') { la = ra = up > 0 ? -2.9 * up : 0.6 * -up; }
      else if (A.atk === 'swipe') { ra = up > 0 ? -2.4 * up : 0.8 * -up; rz = 0.2 + Math.max(0, up) * 0.3; }
      else if (A.atk === 'volley' || A.atk === 'rain') { la = ra = -0.4 - Math.max(0, up) * 0.3; lz = -0.35; rz = 0.35; }
      else if (A.atk === 'beam') { la = ra = -1.4; lz = -0.15; rz = 0.15; }
      else if (A.atk === 'summon' || A.atk === 'roar') { la = ra = -2.5 * Math.max(0, up); lz = -0.6; rz = 0.6; }
      R.armL.rotation.set(la, 0, lz);
      R.armR.rotation.set(ra, 0, rz);
      R.head.rotation.x = A.atk === 'beam' ? 0.15 : A.atk === 'roar' ? -0.35 * Math.max(0, up) : Math.sin(t * 0.8) * 0.04;
      R.head.rotation.y = A.atk === 'beam' ? 0 : Math.sin(t * 0.5) * 0.15;
      R.visor.scale.y = A.atk === 'beam' ? 1.6 + Math.sin(t * 30) * 0.3 : 1 + (A.rage ? Math.sin(t * 12) * 0.3 : 0);
      // Dr Toxin：揸機（嬲 = 搥艙）
      R.pilot.armR.rotation.x = -0.8 + Math.sin(t * 6) * 0.2;
      R.pilot.armL.rotation.x = A.rage ? -1.2 + Math.sin(t * 14) * 0.6 : -0.6 + Math.sin(t * 3) * 0.15;
      R.pilot.g.rotation.y = Math.sin(t * 0.7) * 0.3;
      void ph;
    },
  };
}

// =====================================================================================
// ⛄ THE EVIL SNOWMAN（更型版）：三粒冰晶雪球、冰刺皇冠、紅煤炭嬲眼 + 發光鋸齒口、冰手套大拳、
//    飄住嘅冰碎、破爛紅頸巾（會飄）、冰膊甲、發紅光煤炭鈕。招式：雪球連發、滾雪球衝、轉圈震波、大冰柱雨、叫細雪人
// =====================================================================================
function buildSnowmanBoss() {
  const g = new THREE.Group();
  const snow = sm(0xf4f8ff, { roughness: 0.85, flatShading: true });
  const snowB = sm(0xd6e6f7, { roughness: 0.85, flatShading: true });
  const ice = ICEM();
  const coal = sm(0x1a1a22, { roughness: 0.6 });
  const red = gm(0xff1744, 2.6);
  const scarfM = sm(0xb71c1c, { roughness: 0.9 });
  const scarf2 = sm(0x1b5e20, { roughness: 0.9 });
  const R = { scarf: [], shards: [] };
  const roll = pv(g, 0, 0, 0); // 滾雪球衝嗰陣成隻轉
  R.roll = roll;
  const base = pv(roll, 0, 1.9, 0);
  P(base, ICO, snow, 0, 0, 0, 2.0, 1.75, 2.0);
  for (let k = 0; k < 8; k++) { // 底部冰刺
    const a = (k / 8) * PI * 2;
    P(base, CONE4, ice, Math.cos(a) * 1.8, -0.5, Math.sin(a) * 1.8, 0.28, 1.0, 0.28, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
  }
  const body = pv(base, 0, 2.2, 0);
  R.body = body;
  P(body, ICO, snow, 0, 0.3, 0, 1.55, 1.4, 1.5);
  P(body, ICO0, snowB, 0.7, 0.9, 0.7, 0.4);
  for (let k = 0; k < 3; k++) P(body, OCTA, red, 0, 0.9 - k * 0.55, 1.42, 0.17, 0.17, 0.1); // 發光煤炭鈕
  // 冰膊甲
  for (const s of [-1, 1]) {
    P(body, ICO0, ice, s * 1.3, 1.25, 0, 0.6, 0.5, 0.65);
    for (let k = 0; k < 3; k++) P(body, CONE4, ice, s * (1.35 + k * 0.12), 1.7 + k * 0.05, -0.3 + k * 0.3, 0.14, 0.7, 0.14, 0, 0, -s * 0.5);
  }
  // 頸巾（一圈 + 兩條會飄嘅尾）
  bx(body, 2.3, 0.42, 2.2, scarfM, 0, 1.45, 0);
  for (let k = 0; k < 6; k++) bx(body, 0.38, 0.44, 0.04, k % 2 ? scarf2 : scarfM, -0.95 + k * 0.38, 1.45, 1.11);
  let seg = pv(body, 0.55, 1.35, 1.0);
  for (let i = 0; i < 5; i++) {
    const sp = pv(seg, 0, i ? -0.36 : 0, 0);
    bx(sp, 0.42, 0.36, 0.1, i % 2 ? scarf2 : scarfM, 0, -0.18, 0);
    R.scarf.push(sp);
    seg = sp;
  }
  // 頭
  const head = pv(body, 0, 2.3, 0);
  R.head = head;
  P(head, ICO, snow, 0, 0.3, 0, 1.15, 1.05, 1.1);
  // 嬲眉 + 紅煤炭眼
  for (const s of [-1, 1]) {
    bx(head, 0.5, 0.14, 0.12, coal, s * 0.38, 0.72, 0.98, 0, 0, s * 0.45);
    const e = P(head, OCTA, red, s * 0.36, 0.48, 1.02, 0.2, 0.15, 0.1);
    R[s < 0 ? 'eyeL' : 'eyeR'] = e;
  }
  // 鋸齒口（發光）+ 煤炭牙
  bx(head, 0.9, 0.24, 0.1, gm(0xff5722, 2.2), 0, -0.05, 1.04);
  for (let k = 0; k < 6; k++) P(head, CONE4, coal, -0.38 + k * 0.152, k % 2 ? -0.12 : 0.03, 1.08, 0.07, 0.16, 0.05, k % 2 ? 0 : PI, 0, 0);
  // 冰柱鼻
  P(head, CONE4, ice, 0, 0.3, 1.35, 0.13, 0.7, 0.13, PI / 2);
  // 冰刺皇冠（發藍光）
  const crown = pv(head, 0, 1.25, 0);
  R.crown = crown;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2;
    const h = k % 2 ? 0.8 : 1.3;
    P(crown, CONE4, ice, Math.cos(a) * 0.62, h / 2, Math.sin(a) * 0.62, 0.17, h, 0.17, Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
  }
  P(crown, CYL6, ice, 0, 0, 0, 0.75, 0.25, 0.75);
  P(crown, OCTA, gm(0x40c4ff, 2.6), 0, 0.35, 0.72, 0.18, 0.24, 0.1);
  // 冰手套大拳（膊頭 pivot）
  for (const s of [-1, 1]) {
    const a = pv(body, s * 1.55, 1.0, 0);
    bx(a, 0.42, 1.2, 0.42, sm(0x5d4037, { roughness: 1 }), 0, -0.5, 0, 0, 0, s * 0.1); // 樹枝手臂
    rod(a, [0, -0.6, 0], [s * 0.35, -1.3, 0.2], 0.2, sm(0x5d4037, { roughness: 1 }));
    P(a, ICO0, ice, s * 0.1, -1.8, 0.1, 0.75, 0.7, 0.75); // 冰拳
    for (let k = 0; k < 3; k++) P(a, CONE4, ice, s * 0.1 - 0.35 + k * 0.35, -2.3, 0.5, 0.12, 0.6, 0.12, 2.6);
    R[s < 0 ? 'armL' : 'armR'] = a;
  }
  // 圍住佢轉嘅冰碎
  const orbit = pv(g, 0, 4.5, 0);
  R.orbit = orbit;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2;
    const m = P(orbit, OCTA, ice, Math.cos(a) * 3.2, Math.sin(k) * 0.6, Math.sin(a) * 3.2, 0.25, 0.5, 0.25);
    m.userData.keep = true;
    R.shards.push(m);
  }
  mergeStatic(g);
  return {
    g, height: 7.4, rig: R, name: 'snowman',
    animate(t, dt, A) {
      const up = A.atk ? upOf(A.k) : 0;
      // 冇腳：一跳一跳咁行（雪球擠扁）
      const hop = Math.abs(Math.sin(t * 6)) * A.move;
      base.position.y = 1.9 + hop * 0.35;
      base.scale.set(1 + (1 - hop) * 0.04 * A.move, 1 - (1 - hop) * 0.06 * A.move, 1 + (1 - hop) * 0.04 * A.move);
      if (A.atk === 'charge') {
        R.spin = (R.spin || 0) + dt * 10 * Math.min(1, A.k * 3);
        roll.rotation.x = R.spin;
        roll.position.y = Math.max(0, 1.2 * Math.min(1, A.k * 4)) ;
      } else {
        R.spin = 0;
        roll.rotation.x += (0 - roll.rotation.x) * Math.min(1, dt * 8);
        roll.position.y += (0 - roll.position.y) * Math.min(1, dt * 8);
      }
      body.rotation.y = A.atk === 'rings' ? A.k * PI * 6 : Math.sin(t * 0.6) * 0.1;
      body.rotation.x = A.atk === 'slam' ? -0.3 * Math.max(0, up) : 0;
      let la = Math.sin(t * 1.4) * 0.15, ra = -Math.sin(t * 1.4) * 0.15, lz = -0.3, rz = 0.3;
      if (A.atk === 'volley') { ra = up > 0 ? -2.6 * up : 0.6; la = -0.4; }
      else if (A.atk === 'swipe') { ra = up > 0 ? -2.4 * up : 0.9 * -up; rz = 0.3 + Math.max(0, up) * 0.3; }
      else if (A.atk === 'slam') { la = ra = up > 0 ? -2.8 * up : 0.6; lz = -0.1; rz = 0.1; }
      else if (A.atk === 'rings') { lz = -1.4; rz = 1.4; }
      else if (A.atk === 'rain' || A.atk === 'summon' || A.atk === 'roar') { la = ra = -2.7 * Math.max(0, up); lz = -0.5; rz = 0.5; }
      R.armL.rotation.set(la, 0, lz);
      R.armR.rotation.set(ra, 0, rz);
      R.head.rotation.x = A.atk === 'roar' ? -0.4 * Math.max(0, up) : Math.sin(t * 0.9) * 0.05;
      R.crown.rotation.y = t * 0.6;
      R.orbit.rotation.y = t * (A.rage ? 2.6 : 1.2);
      R.shards.forEach((m, i) => { m.position.y = Math.sin(t * 2 + i) * 0.5; m.rotation.y = t * 3 + i; });
      R.scarf.forEach((sp, i) => {
        sp.rotation.x = 0.25 + A.move * 0.5 + Math.sin(t * 5 - i * 0.8) * (0.15 + i * 0.05);
        sp.rotation.z = Math.sin(t * 3.3 - i) * 0.12;
      });
      const e = 1 + (A.rage ? 0.35 + Math.sin(t * 14) * 0.2 : Math.sin(t * 3) * 0.1);
      R.eyeL.scale.set(0.2 * e, 0.15 * e, 0.1);
      R.eyeR.scale.set(0.2 * e, 0.15 * e, 0.1);
    },
  };
}

// =====================================================================================
// ⛰️ TITAN PEAKS：花崗岩巨人（同 src/titanPeaks.js 個泰坦頭一樣：金皇冠、琥珀眼、方塊鬍鬚 + 金箍），膊頭同背脊係雪山，
//    心口有發光礦脈裂紋。招式：大拳、跳起震地（一圈圈震波）、擲大石、落石雨、叫冰石人
// =====================================================================================
function buildTitanBoss() {
  const g = new THREE.Group();
  const gran = sm(0x8a8f99, { roughness: 0.95, flatShading: true });
  const granD = sm(0x5f6570, { roughness: 0.95, flatShading: true });
  const gold = sm(0xffc107, { roughness: 0.3, metalness: 0.7, emissive: 0x6d4c00, emissiveIntensity: 0.5 });
  const snow = sm(0xf4f8ff, { roughness: 0.9, flatShading: true });
  const amber = gm(0xffab00, 2.6);
  const R = { legs: [] };
  for (const s of [-1, 1]) {
    const l = pv(g, s * 1.2, 3.0, 0);
    bx(l, 1.5, 1.8, 1.5, gran, 0, -0.7, 0);
    bx(l, 1.3, 1.4, 1.3, granD, 0, -2.0, 0);
    bx(l, 1.8, 0.6, 2.1, gran, 0, -2.75, 0.2);
    bx(l, 1.55, 0.2, 1.55, gold, 0, -1.4, 0);
    R[s < 0 ? 'legL' : 'legR'] = l;
    R.legs.push(l);
  }
  const body = pv(g, 0, 3.0, 0);
  R.body = body;
  bx(body, 4.0, 3.2, 2.6, gran, 0, 1.8, 0);
  bx(body, 3.4, 1.2, 2.2, granD, 0, 0.3, 0);
  bx(body, 4.2, 0.4, 2.8, gold, 0, 0.6, 0); // 金腰帶
  P(body, OCTA, amber, 0, 0.6, 1.45, 0.35, 0.35, 0.15);
  // 心口礦脈裂紋（發光）
  for (const [a, b] of [[[-0.9, 2.8, 1.31], [-0.2, 1.8, 1.31]], [[-0.2, 1.8, 1.31], [0.5, 2.4, 1.31]], [[0.5, 2.4, 1.31], [1.1, 1.4, 1.31]], [[-0.2, 1.8, 1.31], [-0.4, 1.0, 1.31]]]) rod(body, a, b, 0.12, amber);
  // 膊頭 + 背脊 = 雪山
  for (const s of [-1, 1]) {
    P(body, CONE4, granD, s * 1.9, 3.8, -0.2, 1.3, 2.2, 1.3);
    P(body, CONE4, snow, s * 1.9, 4.55, -0.2, 0.62, 0.8, 0.62);
  }
  P(body, CONE4, gran, 0, 4.4, -1.2, 1.7, 3.2, 1.4);
  P(body, CONE4, snow, 0, 5.5, -1.2, 0.8, 1.0, 0.66);
  P(body, CONE4, granD, -1.0, 4.0, -1.4, 1.1, 2.0, 1.0);
  P(body, CONE4, granD, 1.0, 4.1, -1.4, 1.1, 2.2, 1.0);
  // 頭
  const head = pv(body, 0, 3.7, 0.4);
  R.head = head;
  bx(head, 2.0, 2.0, 1.8, gran, 0, 0.6, 0);
  bx(head, 2.2, 0.38, 0.5, granD, 0, 1.15, 0.85); // 眉骨
  bx(head, 0.4, 0.6, 0.4, gran, 0, 0.55, 1.0); // 鼻
  for (const s of [-1, 1]) R[s < 0 ? 'eyeL' : 'eyeR'] = bx(head, 0.45, 0.2, 0.1, amber, s * 0.5, 0.85, 0.93);
  bx(head, 2.0, 0.6, 0.8, granD, 0, -0.35, 0.6); // 鬍鬚
  bx(head, 1.4, 0.6, 0.7, granD, 0, -0.9, 0.65);
  bx(head, 0.8, 0.5, 0.6, granD, 0, -1.4, 0.7);
  bx(head, 1.5, 0.14, 0.72, gold, 0, -0.65, 0.66);
  bx(head, 0.9, 0.14, 0.62, gold, 0, -1.2, 0.71);
  bx(head, 2.2, 0.4, 2.0, gold, 0, 1.75, 0); // 皇冠
  for (let k = 0; k < 5; k++) P(head, CONE4, gold, -0.8 + k * 0.4, 2.15 + (k === 2 ? 0.25 : 0), 0.8, 0.2, k === 2 ? 0.9 : 0.55, 0.2);
  P(head, OCTA, gm(0xff1744, 2), 0, 1.75, 1.03, 0.22, 0.22, 0.1);
  // 手
  for (const s of [-1, 1]) {
    const a = pv(body, s * 2.6, 2.8, 0);
    bx(a, 1.6, 1.4, 1.6, granD, 0, 0.1, 0);
    P(a, CONE4, snow, 0, 0.95, 0, 0.6, 0.5, 0.6);
    bx(a, 1.2, 1.8, 1.2, gran, 0, -1.3, 0);
    bx(a, 1.0, 1.4, 1.0, granD, 0, -2.6, 0.05);
    bx(a, 1.15, 0.3, 1.15, gold, 0, -2.1, 0.05);
    bx(a, 1.6, 1.4, 1.6, gran, 0, -3.8, 0.2); // 大石拳
    for (let k = 0; k < 2; k++) rod(a, [-0.5 + k, -3.6, 1.0], [-0.5 + k, -4.2, 1.0], 0.14, amber);
    R[s < 0 ? 'armL' : 'armR'] = a;
  }
  mergeStatic(g);
  const body0 = body.position.y;
  return {
    g, height: 9.2, rig: R, name: 'titan',
    animate(t, dt, A) {
      const up = A.atk ? upOf(A.k) : 0;
      R.walk = (R.walk || 0) + dt * 3.6 * A.move;
      const s = Math.sin(R.walk);
      R.legL.rotation.x = s * 0.5 * A.move;
      R.legR.rotation.x = -s * 0.5 * A.move;
      body.position.y = body0 + Math.abs(s) * 0.2 * A.move + Math.sin(t * 1.4) * 0.06 + (A.atk === 'slam' ? Math.max(0, up) * 0.4 - (up < 0 ? 0.5 : 0) : 0);
      body.rotation.x = A.atk === 'slam' ? (up > 0 ? -0.25 * up : 0.35) : A.atk === 'charge' ? 0.3 : 0;
      body.rotation.z = s * 0.05 * A.move;
      let la = -s * 0.4 * A.move, ra = s * 0.4 * A.move, lz = -0.08, rz = 0.08;
      if (A.atk === 'swipe') { ra = up > 0 ? -2.5 * up : 0.9 * -up; rz = 0.2 + Math.max(0, up) * 0.3; }
      else if (A.atk === 'slam' || A.atk === 'rings') { la = ra = up > 0 ? -2.9 * up : 0.7 * -up; }
      else if (A.atk === 'volley') { ra = up > 0 ? -2.8 * up : 0.4; la = -0.5; }
      else if (A.atk === 'rain' || A.atk === 'summon' || A.atk === 'roar') { la = ra = -2.7 * Math.max(0, up); lz = -0.5; rz = 0.5; }
      R.armL.rotation.set(la, 0, lz);
      R.armR.rotation.set(ra, 0, rz);
      R.head.rotation.x = A.atk === 'roar' ? -0.4 * Math.max(0, up) : Math.sin(t * 0.7) * 0.04;
      R.head.rotation.y = Math.sin(t * 0.4) * 0.15;
      const e = A.rage ? 1.4 + Math.sin(t * 10) * 0.3 : 1;
      R.eyeL.scale.set(0.45, 0.2 * e, 0.1);
      R.eyeR.scale.set(0.45, 0.2 * e, 0.1);
    },
  };
}

// =====================================================================================
// 👑 THE AURORA KING：飄住嘅冰王。極光水晶皇冠（綠／紫發光尖塔）、冰甲、冰柱長鬍、極光披風（一節節會飄，綠 → 紫）、
//    權杖 + 極光球、圍住佢飄嘅極光絲帶。招式：權杖揮、極光光柱雨、轉圈極光光束（跳過佢！）、極光碎片連發、瞬移、叫極光狼
// =====================================================================================
function buildAuroraKing() {
  const g = new THREE.Group();
  const armour = sm(0xcfe8ff, { roughness: 0.2, metalness: 0.5, emissive: 0x1a3a66, emissiveIntensity: 0.3 });
  const deep = sm(0x1d2a5a, { roughness: 0.4, metalness: 0.3 });
  const ice = ICEM();
  const green = gm(0x69f0ae, 2.6);
  const purple = gm(0xb388ff, 2.6);
  const cyan = gm(0x18ffff, 2.8);
  const silver = sm(0xeceff1, { roughness: 0.25, metalness: 0.8 });
  const R = { cape: [], ribbons: [] };
  const hover = pv(g, 0, 1.3, 0);
  R.hover = hover;
  // 長袍下擺（冰晶尖，冇腳）
  const robe = pv(hover, 0, 0, 0);
  R.robe = robe;
  P(robe, CONE4, deep, 0, 1.2, 0, 1.5, 2.6, 1.3, PI);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2;
    P(robe, CONE4, ice, Math.cos(a) * 0.9, -0.2, Math.sin(a) * 0.8, 0.22, 1.1, 0.22, PI);
  }
  const body = pv(hover, 0, 2.4, 0);
  R.body = body;
  bx(body, 2.0, 2.1, 1.3, armour, 0, 0.8, 0);
  bx(body, 2.1, 0.3, 1.4, silver, 0, -0.1, 0);
  bx(body, 0.5, 1.8, 0.1, deep, 0, 0.8, 0.67);
  P(body, OCTA, cyan, 0, 1.2, 0.72, 0.3, 0.4, 0.14); // 心口極光寶石
  for (let k = 0; k < 4; k++) bx(body, 0.12, 0.12, 0.1, k % 2 ? green : purple, -0.65 + k * 0.43, 0.2, 0.68);
  for (const s of [-1, 1]) { // 冰膊甲 + 尖
    bx(body, 0.9, 0.5, 1.2, armour, s * 1.25, 1.75, 0);
    for (let k = 0; k < 3; k++) P(body, CONE4, ice, s * (1.2 + k * 0.18), 2.2, -0.35 + k * 0.35, 0.13, 0.75 - k * 0.12, 0.13, 0, 0, -s * 0.4);
  }
  // 頭：冰面 + 青光眼 + 冰柱長鬍 + 極光皇冠
  const head = pv(body, 0, 2.15, 0.05);
  R.head = head;
  bx(head, 1.05, 1.05, 1.0, sm(0xd9ecff, { roughness: 0.4 }), 0, 0.45, 0);
  for (const s of [-1, 1]) R[s < 0 ? 'eyeL' : 'eyeR'] = bx(head, 0.26, 0.1, 0.06, cyan, s * 0.24, 0.55, 0.52);
  bx(head, 0.9, 0.12, 0.08, deep, 0, 0.68, 0.52);
  for (let k = 0; k < 7; k++) P(head, CONE4, ice, -0.42 + k * 0.14, -0.25 - (k % 3) * 0.12, 0.45, 0.07, 0.8 + (k % 3) * 0.25, 0.07, PI);
  const crown = pv(head, 0, 1.0, 0);
  R.crown = crown;
  P(crown, CYL6, silver, 0, 0, 0, 0.62, 0.22, 0.62);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2 + PI / 2;
    const h = k === 0 ? 1.6 : 0.7 + (k % 2) * 0.45;
    P(crown, CONE4, k % 2 ? purple : green, Math.cos(a) * 0.5, h / 2 + 0.1, Math.sin(a) * 0.5, 0.12, h, 0.12);
  }
  // 極光披風（一節節，綠 → 青 → 紫）
  let seg = pv(body, 0, 1.75, -0.7);
  const capeCols = [0x2e7d5a, 0x26a69a, 0x00838f, 0x3949ab, 0x5e35b1, 0x7b1fa2];
  for (let i = 0; i < 6; i++) {
    const sp = pv(seg, 0, i ? -0.55 : 0, 0);
    bx(sp, 2.2 + i * 0.12, 0.56, 0.08, sm(capeCols[i], { emissive: capeCols[i], emissiveIntensity: 0.7, roughness: 0.6, side: THREE.DoubleSide }), 0, -0.28, 0);
    bx(sp, 2.25 + i * 0.12, 0.06, 0.1, i % 2 ? green : purple, 0, -0.55, 0);
    R.cape.push(sp);
    seg = sp;
  }
  // 手：左手權杖、右手放魔法
  for (const s of [-1, 1]) {
    const a = pv(body, s * 1.3, 1.5, 0);
    bx(a, 0.55, 1.3, 0.55, armour, 0, -0.6, 0);
    bx(a, 0.6, 0.3, 0.6, silver, 0, -1.25, 0);
    bx(a, 0.5, 0.5, 0.5, sm(0xd9ecff), 0, -1.6, 0.05);
    R[s < 0 ? 'armL' : 'armR'] = a;
  }
  const staff = pv(R.armL, 0, -1.6, 0.15);
  P(staff, CYL, silver, 0, 0.5, 0, 0.08, 4.2, 0.08);
  P(staff, OCTA, ice, 0, 2.8, 0, 0.32, 0.5, 0.32);
  const orb = P(staff, ICO, green, 0, 3.3, 0, 0.36);
  orb.userData.keep = true;
  R.orb = orb;
  for (let k = 0; k < 4; k++) P(staff, CONE4, ice, Math.cos(k * PI / 2) * 0.3, 3.2, Math.sin(k * PI / 2) * 0.3, 0.07, 0.7, 0.07);
  staff.rotation.x = -PI / 2 + 0.2;
  R.staff = staff;
  // 極光絲帶（圍住佢飄）
  const rib = pv(g, 0, 4, 0);
  R.rib = rib;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * PI * 2;
    const m = bx(rib, 0.5, 0.1, 0.06, k % 3 === 0 ? purple : k % 3 === 1 ? green : cyan, Math.cos(a) * 3, Math.sin(a * 2) * 0.4, Math.sin(a) * 3, 0, -a, 0);
    m.userData.keep = true;
    R.ribbons.push(m);
  }
  mergeStatic(g);
  return {
    g, height: 7.8, rig: R, name: 'aurora',
    animate(t, dt, A) {
      const up = A.atk ? upOf(A.k) : 0;
      hover.position.y = 1.3 + Math.sin(t * 1.5) * 0.25 + (A.atk === 'slam' ? Math.max(0, up) * 1.2 : 0);
      robe.rotation.y = Math.sin(t * 0.8) * 0.1;
      body.rotation.x = A.move * 0.12 + (A.atk === 'charge' ? 0.4 : 0);
      R.head.rotation.x = A.atk === 'roar' ? -0.4 * Math.max(0, up) : 0.05 + Math.sin(t * 0.8) * 0.04;
      R.head.rotation.y = Math.sin(t * 0.45) * 0.2;
      let la = -0.5 + Math.sin(t * 1.1) * 0.1, ra = -0.2 + Math.sin(t * 1.3) * 0.08, lz = -0.15, rz = 0.15;
      if (A.atk === 'swipe') { la = up > 0 ? -2.6 * up : 0.9 * -up; lz = -0.2 - Math.max(0, up) * 0.3; }
      else if (A.atk === 'volley') { ra = -1.6 * Math.max(0.3, up); }
      else if (A.atk === 'beam') { la = -1.5; ra = -1.5; lz = -0.6; rz = 0.6; }
      else if (A.atk === 'rain' || A.atk === 'summon' || A.atk === 'roar' || A.atk === 'slam' || A.atk === 'rings') { la = ra = -2.8 * Math.max(0, up); lz = -0.4; rz = 0.4; }
      R.armL.rotation.set(la, 0, lz);
      R.armR.rotation.set(ra, 0, rz);
      R.crown.rotation.y = Math.sin(t * 0.5) * 0.08;
      R.cape.forEach((sp, i) => {
        sp.rotation.x = (i ? 0.08 : 0.1) + A.move * 0.12 + Math.sin(t * 2.2 - i * 0.7) * (0.05 + i * 0.03);
        sp.rotation.z = Math.sin(t * 1.4 - i * 0.6) * 0.04 * i;
      });
      R.rib.rotation.y = -t * (A.rage ? 1.8 : 0.7);
      R.ribbons.forEach((m, i) => { m.position.y = Math.sin(t * 1.6 + i * 0.9) * 0.6; });
      const o = 0.36 * (1 + 0.15 * Math.sin(t * 5) + (A.atk ? Math.max(0, up) * 0.5 : 0));
      R.orb.scale.setScalar(o);
      const e = A.rage ? 1.5 : 1;
      R.eyeL.scale.y = R.eyeR.scale.y = 0.1 * e;
    },
  };
}

export const BOSS_BUILDERS = { krampus: buildKrampusBoss, toxin: buildToxinMech, snowman: buildSnowmanBoss, titan: buildTitanBoss, aurora: buildAuroraKing };
// Boss 幾大（模型 × 呢個）
export const BOSS_SCALE = { krampus: 1.75, toxin: 1.05, snowman: 1.15, titan: 1.0, aurora: 1.2 };
export function buildWildBoss(kind) {
  const b = BOSS_BUILDERS[kind]();
  b.g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  const wrap = new THREE.Group();
  wrap.add(b.g);
  b.g.scale.setScalar(BOSS_SCALE[kind] || 1);
  b.height *= BOSS_SCALE[kind] || 1;
  b.root = wrap;
  b.meshes = meshesOf(wrap).map((m) => [m, m.material]);
  b.animate(0, 0, { move: 0, atk: null, k: 0, rage: 0 });
  return b;
}

// =====================================================================================
// 🗿 雕像：Boss 樣變石頭（成隻 merge 做 1 個石 mesh + 1 個發光 mesh），企喺石台上面
// =====================================================================================
export function buildStatueGeo(kind) {
  const b = BOSS_BUILDERS[kind]();
  b.animate(1.2, 0, { move: 0, atk: kind === 'krampus' ? 'summon' : 'roar', k: 0.5, rage: 0 }); // 威武姿勢
  b.g.updateMatrixWorld(true);
  const stone = [];
  const glow = [];
  b.g.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.transparent && m.opacity < 0.5) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
    geo.applyMatrix4(o.matrixWorld);
    const bright = m.isMeshBasicMaterial || (m.emissiveIntensity > 1.2 && m.emissive && m.emissive.getHex() !== 0);
    (bright ? glow : stone).push(geo);
  });
  const sg = mergeGeometries(stone);
  const gg = glow.length ? mergeGeometries(glow) : null;
  sg.computeBoundingBox();
  return { stone: sg, glow: gg, height: sg.boundingBox.max.y };
}

// =====================================================================================
// 🧔 MR SURVIVO（原創 NPC）：皮草連帽大褸（白毛邊）、灰鬍鬚、帽上護目鏡、紅頸巾、雪鞋、大背囊（睡袋 + 鍋 + 冰斧）、一盞暖光油燈
// =====================================================================================
export function buildSurvivo() {
  const g = new THREE.Group();
  const coat = sm(0x7a5230, { roughness: 1 });
  const coat2 = sm(0x5c3c22, { roughness: 1 });
  const furW = sm(0xf3efe6, { roughness: 1 });
  const skin = sm(0xe0a882, { roughness: 0.8 });
  const beard = sm(0x9e9e9e, { roughness: 1 });
  const pants = sm(0x3e4a3a, { roughness: 0.9 });
  const leather = sm(0x3b2616, { roughness: 0.8 });
  const R = {};
  for (const s of [-1, 1]) {
    bx(g, 0.36, 0.9, 0.4, pants, s * 0.21, 0.55, 0);
    bx(g, 0.44, 0.34, 0.56, leather, s * 0.22, 0.17, 0.05);
    bx(g, 0.6, 0.06, 0.95, sm(0x8d6e4a), s * 0.22, 0.03, 0.05); // 雪鞋
    for (let k = 0; k < 3; k++) bx(g, 0.62, 0.07, 0.05, leather, s * 0.22, 0.05, -0.25 + k * 0.25);
  }
  const body = pv(g, 0, 0, 0);
  R.body = body;
  bx(body, 1.05, 1.15, 0.65, coat, 0, 1.55, 0);
  bx(body, 1.1, 0.6, 0.7, coat2, 0, 0.95, 0);
  bx(body, 1.12, 0.14, 0.72, leather, 0, 1.18, 0);
  bx(body, 0.22, 0.16, 0.06, sm(0xd9a441, { metalness: 0.7, roughness: 0.3 }), 0, 1.18, 0.37);
  bx(body, 0.14, 1.3, 0.06, furW, 0, 1.35, 0.34); // 褸前白毛
  for (let k = 0; k < 3; k++) bx(body, 0.1, 0.1, 0.05, leather, 0.13, 1.7 - k * 0.3, 0.37); // 木扣
  bx(body, 0.8, 0.28, 0.72, sm(0xc62828, { roughness: 0.9 }), 0, 2.05, 0); // 紅頸巾
  bx(body, 0.24, 0.6, 0.1, sm(0xc62828, { roughness: 0.9 }), -0.25, 1.75, 0.36);
  // 背囊：大袋 + 睡袋卷 + 鍋 + 冰斧
  bx(body, 0.9, 1.1, 0.5, sm(0x556b2f, { roughness: 0.9 }), 0, 1.6, -0.55);
  bx(body, 0.7, 0.4, 0.14, sm(0x3f5222), 0, 1.4, -0.84);
  P(body, CYL, sm(0x1565c0, { roughness: 0.9 }), 0, 2.3, -0.55, 0.26, 1.1, 0.26, 0, 0, PI / 2);
  P(body, CYL, sm(0x90a4ae, { metalness: 0.6, roughness: 0.4 }), 0.5, 1.2, -0.55, 0.2, 0.24, 0.2);
  rod(body, [-0.55, 1.0, -0.7], [-0.25, 2.6, -0.75], 0.08, sm(0x6d4c2f));
  bx(body, 0.4, 0.1, 0.08, sm(0xb0bec5, { metalness: 0.8, roughness: 0.3 }), -0.2, 2.6, -0.75, 0, 0, 0.3);
  // 頭：連帽（白毛圈）+ 面 + 灰鬍 + 紅鼻 + 帽上護目鏡
  const head = pv(body, 0, 2.2, 0);
  R.head = head;
  bx(head, 0.6, 0.6, 0.58, skin, 0, 0.3, 0.02);
  bx(head, 0.62, 0.36, 0.2, beard, 0, 0.1, 0.25);
  bx(head, 0.4, 0.2, 0.12, beard, 0, -0.1, 0.3);
  bx(head, 0.12, 0.1, 0.1, sm(0xe57373), 0, 0.33, 0.34);
  for (const s of [-1, 1]) bx(head, 0.1, 0.08, 0.04, sm(0x222222), s * 0.14, 0.42, 0.32);
  bx(head, 0.5, 0.06, 0.05, beard, 0, 0.5, 0.31); // 眉
  bx(head, 0.82, 0.86, 0.72, coat, 0, 0.4, -0.1); // 帽
  for (const [w, h, x, y] of [[0.86, 0.14, 0, 0.82], [0.14, 0.86, -0.38, 0.4], [0.14, 0.86, 0.38, 0.4], [0.86, 0.14, 0, -0.02]]) bx(head, w, h, 0.18, furW, x, y, 0.27);
  bx(head, 0.7, 0.14, 0.1, leather, 0, 0.72, 0.3);
  for (const s of [-1, 1]) bx(head, 0.2, 0.16, 0.06, gm(0x4fc3f7, 1.4), s * 0.16, 0.72, 0.36);
  // 手：右手揮、左手揸油燈
  for (const s of [-1, 1]) {
    const a = pv(body, s * 0.62, 2.0, 0);
    bx(a, 0.32, 0.95, 0.34, coat, 0, -0.42, 0);
    bx(a, 0.36, 0.14, 0.38, furW, 0, -0.85, 0);
    bx(a, 0.3, 0.22, 0.32, leather, 0, -1.0, 0);
    R[s < 0 ? 'armL' : 'armR'] = a;
  }
  const lantern = pv(R.armL, 0, -1.15, 0.1);
  R.lantern = lantern;
  const lamp = pv(lantern, 0, 0, 0);
  bx(lamp, 0.05, 0.2, 0.05, leather, 0, -0.08, 0);
  bx(lamp, 0.3, 0.06, 0.3, sm(0x37474f, { metalness: 0.6 }), 0, -0.2, 0);
  const flame = bx(lamp, 0.18, 0.28, 0.18, gm(0xffb74d, 3), 0, -0.38, 0);
  flame.userData.keep = true;
  bx(lamp, 0.3, 0.06, 0.3, sm(0x37474f, { metalness: 0.6 }), 0, -0.56, 0);
  for (const [x, z] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) bx(lamp, 0.03, 0.36, 0.03, sm(0x37474f), x, -0.38, z);
  R.lamp = lamp;
  R.flame = flame;
  mergeStatic(g, new Set([flame]));
  return {
    g, rig: R, headY: 2.9,
    animate(t, dt, { wave = 0, look = 0 } = {}) {
      body.position.y = Math.sin(t * 1.8) * 0.025;
      R.head.rotation.y += (look - R.head.rotation.y) * Math.min(1, dt * 4);
      R.armR.rotation.z = -wave * 2.5;
      R.armR.rotation.x = wave * Math.sin(t * 9) * 0.35;
      R.armL.rotation.x = -0.55 + Math.sin(t * 1.1) * 0.04;
      R.lamp.rotation.x = 0.55 + Math.sin(t * 2.2) * 0.12;
      R.lamp.rotation.z = Math.sin(t * 1.7) * 0.1;
      const f = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06;
      R.flame.scale.set(0.18 * f, 0.28 * f, 0.18 * f);
    },
  };
}

// =====================================================================================
// 🏏 拐杖糖棒球棍（第一身）：紅白斜間條 + 黑握把膠布 + 底座 + 頂部冰晶
// =====================================================================================
export function buildBatModel() {
  const g = new THREE.Group();
  const red = sm(0xd32f2f, { roughness: 0.35 });
  const white = sm(0xfafafa, { roughness: 0.35 });
  const N = 10;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const r0 = 0.03 + k * 0.045;
    P(g, CYL, i % 2 ? red : white, 0, 0.08 + i * 0.075, 0, r0, 0.076, r0, 0, i * 0.4);
  }
  P(g, CYL, sm(0x212121, { roughness: 0.9 }), 0, -0.12, 0, 0.032, 0.34, 0.032);
  P(g, CYL, sm(0xd32f2f), 0, -0.3, 0, 0.05, 0.04, 0.05);
  P(g, ICO0, ICEM(), 0, 0.85, 0, 0.08, 0.06, 0.08);
  for (let k = 0; k < 4; k++) P(g, CONE4, ICEM(), Math.cos(k * 1.6) * 0.07, 0.6 + k * 0.06, Math.sin(k * 1.6) * 0.07, 0.02, 0.09, 0.02, Math.sin(k * 1.6) * 1.3, 0, -Math.cos(k * 1.6) * 1.3);
  mergeStatic(g);
  return g;
}

// 🪏 鏟（第一身，同 bunkerHunt/tools.js 一樣樣）
export function buildShovelModel() {
  const g = new THREE.Group();
  const wood = sm(0x9c6b43, { roughness: 0.8 });
  const steel = sm(0xb8c4cf, { roughness: 0.3, metalness: 0.8 });
  const red = sm(0xc62828, { roughness: 0.5 });
  bx(g, 0.045, 0.9, 0.045, wood, 0, 0.2, 0);
  bx(g, 0.15, 0.03, 0.03, red, 0, 0.66, 0);
  P(g, new THREE.TorusGeometry(0.07, 0.018, 5, 10, PI), red, 0, 0.66, 0, 1);
  bx(g, 0.06, 0.1, 0.05, steel, 0, -0.27, 0);
  bx(g, 0.24, 0.3, 0.02, steel, 0, -0.45, 0);
  bx(g, 0.17, 0.06, 0.02, steel, 0, -0.62, 0);
  bx(g, 0.2, 0.02, 0.025, gm(0xcfe8ff, 1.6), 0, -0.33, 0);
  mergeStatic(g);
  g.rotation.x = PI; // 鏟頭向上（當武器揸）
  const w = new THREE.Group();
  w.add(g);
  g.position.y = 0.25;
  return w;
}

// =====================================================================================
// 🔥 FIRE SUMMONER ORE：黑石底 + 一叢橙紅發光水晶
// =====================================================================================
export function buildOreModel() {
  const g = new THREE.Group();
  P(g, ICO0, sm(0x2b2023, { roughness: 1, flatShading: true }), 0, 0, 0, 0.32, 0.22, 0.3);
  const hot = gm(0xff6d00, 2.8);
  const hot2 = gm(0xffc400, 3);
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3;
    P(g, OCTA, k % 2 ? hot2 : hot, Math.cos(a) * 0.13, 0.18 + (k % 3) * 0.05, Math.sin(a) * 0.13, 0.08, 0.26 + (k % 2) * 0.1, 0.08, Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
  }
  mergeStatic(g);
  return g;
}
