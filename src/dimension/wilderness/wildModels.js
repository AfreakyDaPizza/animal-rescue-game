// 🌲 The Wilderness 模型（Issue #38 第 4 階段）：方塊（Roblox）風格，冇血，打散 = 碎冰／碎石
//   5 隻召喚 Boss 喺 wildBosses.js（v2：更多細節 + 關節動畫）；呢度：buildWildBoss（包一層 + 大細）、🗿 雕像（Boss 樣 → 石頭）、
//   🧔 Mr Survivo（原創：皮草大褸、鬍鬚、護目鏡、油燈、大背囊）、🏏 拐杖糖棒球棍、🪏 鏟、🔥 Fire Summoner Ore
//
// 每隻 Boss：const b = buildWildBoss(kind) → { root, g（腳 y = 0，面向 +z）, height, meshes（閃白用）, muzzle, animate(t, dt, A) }
//   A 嘅格式見 wildBosses.js 檔頭
// 效能：每個關節（pivot）入面同一物料嘅細件 merge 埋一個 mesh（mergeStatic）；冇燈、冇影，發光靠 Bloom

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PI, CONE4, OCTA, ICO0, CYL, sm, gm, ICEM, P, bx, pv, rod, mergeStatic, meshesOf } from './wildKit.js';
import { BOSS_BUILDERS } from './wildBosses.js';

export { sm, gm, mergeStatic, BOSS_BUILDERS };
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
