// 🐉 HYDRA DRAGON（Issue #41 New Year 2027，小朋友：「a new 175% your best pet called hydra dragon divine rarity」）
// 原創：五個頭嘅金紅新年龍（DIVINE，Eternal 之上）。五個頭頂各有一粒寶石 = 五種 📜 Resolution List 顏色
// （💪 紅、📚 藍、🌱 綠、🤝 金、🎨 紫）；背後一個轉緊嘅金色神聖光環；金色翼、金肚、背脊金刺、長尾。
// 動畫：五條頸一波一波咁擺（唔同步）、每個頭自己望嚟望去、間中張口；尾巴擺、翼慢慢扑、行路四隻腳郁；
// 簽名動作：五個頭一齊向天吼、光環變大發光。
// 全部面向 -z；userData.animate(t, moving, info)、userData.height、userData.move（同 seasonPets.js 一樣）
// 發光用 emissive（冇燈）；geometry 全部共用（一隻 Hydra 大約 150 個 mesh，animalMerge 會焊唔郁嘅件）

import * as THREE from 'three';
import { sig } from './petKit39.js';

const PI = Math.PI;
const STD = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
const GEO = {
  ball: new THREE.SphereGeometry(1, 18, 12),
  ballLo: new THREE.SphereGeometry(1, 10, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 8),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  gem: new THREE.OctahedronGeometry(1, 0),
  halo: new THREE.TorusGeometry(1, 0.06, 8, 48),
  haloThin: new THREE.TorusGeometry(1, 0.025, 6, 48),
};
function mesh(parent, geo, mat, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function piv(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}
// 翼膜形狀（右翼；左翼 scale.x = -1）
function wingGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.9, 0.9, 2.3, 1.15);
  s.lineTo(2.05, 0.55);
  s.quadraticCurveTo(1.85, 0.35, 1.7, 0.1);
  s.quadraticCurveTo(1.45, 0.05, 1.3, -0.35);
  s.quadraticCurveTo(1.05, -0.2, 0.85, -0.6);
  s.quadraticCurveTo(0.55, -0.35, 0.25, -0.55);
  s.lineTo(0, -0.2);
  return new THREE.ShapeGeometry(s, 10);
}

// 五個頭：寶石顏色 = 📜 五種 Resolution List
const HEAD_GEMS = [0xff5252, 0x40c4ff, 0xffd740, 0x69f0ae, 0xe040fb];
const NECKS = [ // yaw（左右開幾多）、頸長（節數）、大細
  { yaw: 0.95, n: 6, s: 0.82 },
  { yaw: 0.48, n: 7, s: 0.92 },
  { yaw: 0, n: 8, s: 1.08 },
  { yaw: -0.48, n: 7, s: 0.92 },
  { yaw: -0.95, n: 6, s: 0.82 },
];

export function buildHydraDragon() {
  const g = new THREE.Group();
  const M = {
    red: STD(0xb3121f, { roughness: 0.45 }),
    redD: STD(0x6e0a14, { roughness: 0.5 }),
    gold: STD(0xffc940, { metalness: 0.75, roughness: 0.28, emissive: 0x6a4200, emissiveIntensity: 0.35 }),
    horn: STD(0xfff1c4, { metalness: 0.35, roughness: 0.3, emissive: 0x5a4a20, emissiveIntensity: 0.25 }),
    claw: STD(0xf7f2e4, { roughness: 0.35 }),
    wing: STD(0xff8a1e, { side: THREE.DoubleSide, roughness: 0.55, emissive: 0xc13a00, emissiveIntensity: 0.45, transparent: true, opacity: 0.94 }),
    eye: STD(0xfff6c0, { emissive: 0xffd54f, emissiveIntensity: 2.6 }),
    pupil: STD(0x1a0800, { roughness: 0.2 }),
    tooth: STD(0xffffff, { roughness: 0.3 }),
    mouth: STD(0x5a0010, { roughness: 0.7 }),
    halo: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.6), toneMapped: false, transparent: true, opacity: 0.9 }),
    haloThin: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.9, 1.6), toneMapped: false, transparent: true, opacity: 0.75 }),
  };
  const GEMS = HEAD_GEMS.map((c) => STD(c, { emissive: c, emissiveIntensity: 1.6, metalness: 0.3, roughness: 0.15 }));

  const rig = piv(g, 0, 0, 0);
  const torso = piv(rig, 0, 1.45, 0.15);
  // ---- 身體 ----
  mesh(torso, GEO.ball, M.red, 0, 0, 0, 1.05, 0.92, 1.55);
  mesh(torso, GEO.ball, M.gold, 0, -0.28, -0.05, 0.86, 0.66, 1.38); // 金肚
  for (let i = 0; i < 6; i++) mesh(torso, GEO.box, M.gold, 0, -0.82 + Math.abs(i - 2.5) * 0.03, -0.9 + i * 0.36, 0.7 - Math.abs(i - 2.5) * 0.06, 0.06, 0.26, 0.1, 0, 0); // 肚甲（一格格）
  // 背脊金刺（中間高、兩頭矮）+ 兩邊深紅鱗片
  for (let i = 0; i < 8; i++) {
    const z = -1.15 + i * 0.34;
    const h = 0.42 - Math.abs(i - 3.2) * 0.07;
    mesh(torso, GEO.cone4, M.gold, 0, 0.86 - Math.abs(i - 3.5) * 0.04, z, 0.13, h, 0.2, -0.35, PI / 4, 0);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) mesh(torso, GEO.ballLo, M.redD, s * 0.78, 0.25 - (i % 2) * 0.18, -0.9 + i * 0.45, 0.24, 0.2, 0.3);

  // ---- 四隻腳 ----
  const legs = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const hip = piv(torso, sx * 0.72, -0.35, sz * 0.78);
    mesh(hip, GEO.ball, M.red, 0, -0.2, 0, 0.36, 0.5, 0.42); // 大髀
    const knee = piv(hip, 0, -0.6, sz > 0 ? 0.08 : -0.05);
    mesh(knee, GEO.ball, M.redD, 0, -0.22, 0, 0.22, 0.38, 0.24);
    const foot = piv(knee, 0, -0.52, -0.06);
    mesh(foot, GEO.ball, M.red, 0, 0, -0.08, 0.26, 0.14, 0.34);
    for (let c = -1; c <= 1; c++) mesh(foot, GEO.cone, M.claw, c * 0.11, -0.03, -0.42, 0.045, 0.2, 0.045, -PI / 2, 0, 0);
    legs.push({ hip, knee, sx, sz });
  }

  // ---- 尾（8 節，一節接一節）----
  const tail = [];
  let tp = piv(torso, 0, 0.05, 1.35);
  for (let i = 0; i < 9; i++) {
    const r = 0.44 * (1 - i / 10.5);
    mesh(tp, GEO.ball, M.red, 0, 0, 0.2, r, r * 0.9, r * 1.25);
    if (i % 2 === 0) mesh(tp, GEO.cone4, M.gold, 0, r * 0.85, 0.2, 0.07, r * 0.8 + 0.05, 0.1, -0.4, PI / 4, 0);
    tail.push(tp);
    tp = piv(tp, 0, 0, 0.36);
  }
  // 尾尖：金色火焰形（3 片）
  for (let k = -1; k <= 1; k++) mesh(tp, GEO.cone4, M.gold, k * 0.1, 0, 0.18, 0.1, 0.5, 0.06, PI / 2 + 0.2, PI / 4, k * 0.5);

  // ---- 翼（金橙色翼膜 + 金骨）----
  const wings = [];
  const wg = wingGeo();
  for (const s of [-1, 1]) {
    const sh = piv(torso, s * 0.62, 0.62, -0.35);
    const arm = piv(sh, 0, 0, 0);
    const memb = new THREE.Mesh(wg, M.wing);
    memb.scale.set(s, 1, 1);
    memb.rotation.x = -PI / 2 + 0.15;
    memb.castShadow = true;
    arm.add(memb);
    mesh(arm, GEO.cone, M.gold, s * 1.15, 0.06, -0.55, 0.06, 2.4, 0.06, 0, 0, s * -(PI / 2 - 0.45)); // 前緣骨
    mesh(arm, GEO.cone, M.horn, s * 2.32, 0.08, -1.12, 0.05, 0.3, 0.05, -PI / 2, 0, 0); // 翼爪
    wings.push({ sh, arm, s });
  }

  // ---- 五條頸 + 五個頭 ----
  const neckRoot = piv(torso, 0, 0.42, -1.15);
  const heads = [];
  NECKS.forEach((cfg, hi) => {
    const base = piv(neckRoot, -cfg.yaw * 0.55, 0, 0);
    base.rotation.order = 'YZX';
    base.rotation.y = cfg.yaw * 0.7; // 五條頸打開成把扇
    base.rotation.z = cfg.yaw * 0.55; // 外面嗰啲向外傾（由前面睇都散開，唔會疊埋一條）
    const segs = [];
    let p = base;
    for (let k = 0; k < cfg.n; k++) {
      const r = (0.3 - k * 0.018) * cfg.s;
      mesh(p, GEO.ball, k % 2 ? M.red : M.redD, 0, 0, -0.16 * cfg.s, r, r, r * 1.15);
      mesh(p, GEO.ball, M.gold, 0, -r * 0.45, -0.18 * cfg.s, r * 0.7, r * 0.55, r * 0.9); // 頸前金鱗
      if (k % 2 === 1) mesh(p, GEO.cone4, M.gold, 0, r * 0.95, -0.12 * cfg.s, 0.05 * cfg.s, 0.22 * cfg.s, 0.08 * cfg.s, -0.5, PI / 4, 0);
      segs.push(p);
      p = piv(p, 0, 0, -0.3 * cfg.s);
    }
    // 頭（scale 跟頸）
    const head = piv(p, 0, 0, -0.05);
    const hs = cfg.s;
    const hg = piv(head, 0, 0, 0);
    hg.scale.setScalar(hs);
    mesh(hg, GEO.ball, M.red, 0, 0.05, -0.12, 0.34, 0.3, 0.4); // 頭殼
    mesh(hg, GEO.box, M.red, 0, -0.02, -0.5, 0.36, 0.2, 0.44); // 上顎
    mesh(hg, GEO.ball, M.gold, 0, -0.05, -0.74, 0.17, 0.1, 0.08); // 鼻頭
    for (const s of [-1, 1]) mesh(hg, GEO.ball, M.redD, s * 0.08, 0.04, -0.74, 0.035, 0.03, 0.02); // 鼻孔
    const jaw = piv(hg, 0, -0.12, -0.2);
    mesh(jaw, GEO.box, M.gold, 0, -0.04, -0.3, 0.3, 0.1, 0.42); // 下顎（金）
    mesh(jaw, GEO.box, M.mouth, 0, 0.02, -0.3, 0.24, 0.02, 0.36); // 口入面
    for (const s of [-1, 1]) {
      mesh(hg, GEO.cone, M.tooth, s * 0.12, -0.15, -0.62, 0.025, 0.08, 0.025, PI, 0, 0); // 細牙（可愛，唔恐怖）
      // 眼：發光金眼 + 直瞳
      mesh(hg, GEO.ball, M.eye, s * 0.2, 0.12, -0.32, 0.08, 0.07, 0.06);
      mesh(hg, GEO.box, M.pupil, s * 0.235, 0.12, -0.36, 0.015, 0.09, 0.02);
      mesh(hg, GEO.box, M.redD, s * 0.19, 0.22, -0.32, 0.16, 0.04, 0.1, 0, 0, s * 0.25); // 眉
      // 兩隻彎角（向後）+ 細角
      const horn = piv(hg, s * 0.16, 0.24, -0.02);
      horn.rotation.set(0.9, 0, s * -0.35);
      mesh(horn, GEO.cone, M.horn, 0, 0.22, 0, 0.07, 0.48, 0.07);
      mesh(horn, GEO.cone, M.horn, 0, 0.5, 0.04, 0.045, 0.2, 0.045, 0.4, 0, 0);
      mesh(hg, GEO.cone4, M.gold, s * 0.3, -0.02, 0.05, 0.05, 0.25, 0.1, 0, 0, s * 1.2); // 耳鰭
      // 龍鬚（金）
      mesh(hg, GEO.cone, M.gold, s * 0.2, -0.1, -0.7, 0.018, 0.5, 0.018, 0.3, 0, s * 1.2);
    }
    // 額頭寶石（五種 Resolution 顏色）
    const gem = mesh(hg, GEO.gem, GEMS[hi], 0, 0.3, -0.28, 0.08, 0.11, 0.05);
    heads.push({ base, segs, head, jaw, gem, cfg, hi, ph: hi * 1.37 });
  });

  // ---- 神聖光環（背後，慢慢轉）----
  const haloPivot = piv(torso, 0, 1.75, -0.2);
  const halo = mesh(haloPivot, GEO.halo, M.halo, 0, 0, 0, 1.25, 1.25, 1.25);
  halo.castShadow = false;
  const halo2 = mesh(haloPivot, GEO.haloThin, M.haloThin, 0, 0, 0.05, 1.5, 1.5, 1.5);
  halo2.castShadow = false;
  const haloGems = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    const gm = mesh(halo, GEO.gem, GEMS[i % 5], Math.cos(a), Math.sin(a), 0, 0.08, 0.12, 0.05);
    gm.castShadow = false;
    haloGems.push(gm);
  }

  // ---- 動畫 ----
  g.userData.animate = (t, moving = 0, info) => {
    const s = sig(info); // 簽名動作：五個頭向天吼
    const walk = Math.min(1, moving || 0);
    const breathe = Math.sin(t * 1.6);
    // 行路：對角腳一齊郁
    const ph = t * 5.5;
    legs.forEach(({ hip, knee, sx, sz }, i) => {
      const w = Math.sin(ph + (i === 0 || i === 3 ? 0 : PI)) * walk;
      hip.rotation.x = w * 0.55;
      knee.rotation.x = Math.max(0, -w) * 0.6;
      hip.rotation.z = sx * 0.05;
      void sz;
    });
    rig.position.y = Math.abs(Math.sin(ph)) * 0.08 * walk + breathe * 0.02;
    torso.rotation.x = breathe * 0.015 - s * 0.18;
    torso.scale.set(1 + breathe * 0.012, 1, 1 + breathe * 0.015);
    // 尾巴：一波波擺
    tail.forEach((p, k) => {
      p.rotation.y = Math.sin(t * 1.7 - k * 0.55) * (0.09 + k * 0.012) * (1 + walk * 0.6);
      p.rotation.x = (k < 3 ? -0.08 : 0.05) + Math.sin(t * 1.1 - k * 0.4) * 0.03;
    });
    // 翼：慢慢扑；行路大啲；吼嗰陣張開
    const f = Math.sin(t * (1.3 + walk * 1.6)) * (0.14 + walk * 0.12);
    wings.forEach(({ sh, s: sd }) => {
      sh.rotation.z = sd * (0.32 + f + s * 0.5);
      sh.rotation.y = sd * (-0.25 + s * 0.2);
      sh.rotation.x = 0.05;
    });
    // 五條頸：先向上（頭幾節）再向前（尾幾節），每條唔同步咁擺；頭望返前面
    for (const h of heads) {
      let pitch = 0;
      const n = h.segs.length;
      h.segs.forEach((p, k) => {
        const up = k < n * 0.5 ? 0.36 - Math.abs(h.cfg.yaw) * 0.06 : -0.15; // 頭幾節向天（高高咁企起），尾幾節先彎向前
        const a = up + Math.sin(t * 1.25 + h.ph - k * 0.45) * 0.07 + s * (k < n * 0.5 ? 0.12 : 0.05);
        p.rotation.x = a;
        p.rotation.y = Math.sin(t * 0.8 + h.ph * 1.7 - k * 0.3) * 0.06;
        pitch += a;
      });
      const look = Math.sin(t * 0.55 + h.ph * 2.1);
      h.head.rotation.x = -pitch + Math.sin(t * 0.9 + h.ph) * 0.1 + s * 0.6;
      h.head.rotation.y = look * 0.4 - h.cfg.yaw * 0.3;
      h.head.rotation.z = Math.sin(t * 0.7 + h.ph) * 0.08;
      const open = Math.max(0, Math.sin(t * 0.6 + h.ph * 1.9)) ** 10 * 0.45;
      h.jaw.rotation.x = -(open + s * 0.55);
      h.gem.rotation.y = t * 1.5 + h.ph;
      h.gem.material.emissiveIntensity = 1.3 + Math.max(0, Math.sin(t * 2 - h.hi * 0.8)) * 1.2 + s * 2;
    }
    // 光環：轉 + 呼吸；吼嗰陣大啲、光啲
    halo.rotation.z = t * 0.5;
    halo2.rotation.z = -t * 0.32;
    haloPivot.scale.setScalar(1 + Math.sin(t * 1.8) * 0.03 + s * 0.35);
    M.halo.opacity = 0.75 + Math.sin(t * 2.2) * 0.12 + s * 0.15;
    M.eye.emissiveIntensity = 2.4 + Math.sin(t * 3) * 0.4 + s * 2;
    M.wing.emissiveIntensity = 0.4 + Math.max(0, Math.sin(t * 1.5)) * 0.25 + s * 0.6;
    haloGems.forEach((gm, i) => {
      const k = 1 + Math.max(0, Math.sin(t * 3 - i * 0.6)) * 0.5; // 寶石一粒粒閃大（乘返原本大細，唔好變到成塊大菱形）
      gm.scale.set(0.08 * k, 0.12 * k, 0.05 * k);
    });
  };
  g.userData.signature = true;
  g.userData.move = 'walk';
  g.userData.height = 4.2;
  g.scale.setScalar(1.2);
  g.userData.animate(0, 0); // 靜止嗰陣（Index 細相、未郁）都擺好姿勢：五條頸企起
  return g;
}

export const NY_MODELS = { 'Hydra Dragon': buildHydraDragon };
