// ❄️ Frozen Lab（Issue #38 第 1 階段）：Krampus' Dimension 第一個地方 —— 結冰嘅未來實驗室長走廊，要避開障礙物跑去出口
// 小朋友：「when you go to the dimension you'll see the frozen lab, so there you'll have to dodge obstacles and run to the exit」
//
// 唔郁嘅嘢（牆、管、壞咗嘅玻璃艙、機器、警告條…）全部用 kit.js Builder 合併；會郁嘅障礙物每個自己一個 Group：
//   🔨 Ice Hammer Log（成條走廊咁闊嘅冰錘，前後擺）  🚪 Blast Door（左右兩扇，開開埋埋）
//   🔴 Laser Grid（閃住開關）+ 低激光（跳過去）      🧊 跌落嚟嘅冰柱（地上先有紅圈影）
//   🌀 地上轉嘅刀扇（跳過去）  🕳️ 冇地板嘅坑（跳過去）  ➡️ 傳送帶（推你返轉頭）  💨 凍氣噴口
//
// const lab = buildLab(scene, fx)
//   lab.boxes（唔郁嘅撞牆箱）、lab.dynBoxes() → 而家關住嘅門
//   lab.update(dt, time, p, near) → 撞到咩：'hammer'|'door'|'laser'|'icicle'|'fan'|'steam' 或 null；p = { x, y（腳）, z, vx, vz }
//   lab.nearMiss → 0..1（啱啱險過：dimension.js 震鏡頭）
//   lab.pitAt(x, z) → true = 呢度冇地板；lab.conveyorAt(x, z) → 推幾快（+z）
//   lab.flags[i]（檢查點旗）.reach()；lab.exit = { open(k), openAmt }；lab.blockZ(zFrom, zTo) → 關住門嘅 z（冰怪過唔到）
//   lab.reset()：所有障礙物返去一開始

import * as THREE from 'three';
import { createBuilder, mats, plainSign, vortexMaterial, conveyorTexture, ringTexture, rng } from './kit.js';
import { LAB, CHECKPOINTS } from './shape.js';
import { addSounds } from '../sound.js';

addSounds({
  kdDoor: (t, { noise, tone }) => { noise(t, 0.45, { vol: 0.16, freq: 300 }); tone(70, t, 0.4, { type: 'square', vol: 0.05, slide: 0.7 }); },
  kdLaserOn: (t, { tone }) => tone(880, t, 0.12, { type: 'square', vol: 0.025, slide: 1.5 }),
  kdSteam: (t, { noise }) => noise(t, 0.9, { vol: 0.12, freq: 3500, type: 'highpass' }),
  kdIcicle: (t, { arp, noise }) => { noise(t, 0.25, { vol: 0.2, freq: 1800, type: 'bandpass', q: 0.8 }); arp(t, [2093, 1568, 2637], 0.04, { type: 'triangle', vol: 0.06 }); },
  kdWhoosh: (t, { noise }) => noise(t, 0.35, { vol: 0.12, freq: 900, type: 'bandpass', q: 0.7 }),
  kdCheckpoint: (t, { arp }) => arp(t, [523, 784, 1046, 1568], 0.08, { type: 'triangle', vol: 0.14 }),
  kdExit: (t, { noise, tone, arp }) => { noise(t, 1.4, { vol: 0.2, freq: 200 }); tone(55, t, 1.3, { type: 'sawtooth', vol: 0.06, slide: 1.6 }); arp(t + 1.0, [659, 880, 1175, 1568], 0.09, { type: 'sine', vol: 0.12 }); },
});

const PI = Math.PI;
const HW = LAB.hw;
const CE = LAB.ceil;
const Z0 = LAB.zStart;
const ZX = LAB.zExit;
const PR = 0.38; // 玩家半徑
const PH = 1.8; // 玩家高

// 顏色（頂點色；> 1 = 發光）
const C = {
  wall: 0xb9c3cf, wallDark: 0x6f7b8a, trim: 0x55606e, ceil: 0x4a5462, floor: 0xd4dce6, pipe: 0x8fa2b5,
  cyan: [0.35, 1.7, 2.6], red: [1.9, 0.03, 0.07], amber: [2.6, 1.3, 0.2], white: [2.2, 2.4, 2.6], purple: [1.6, 0.3, 2.4], green: [0.3, 2.6, 0.9],
};

// 🗺️ 障礙物佈局（z）
// Issue #38（2026-12-12「no one can actually pass through the frozen lab」）：坑窄咗（3.2/3.4 → 2.6 米，判定再細 0.3 米 = 行路跳都過到）、
//   傳送帶推慢咗（3.4 → 2.4，行路都郁到前；冰怪喺上面一樣會被推慢）
const PITS = [[-186, -188.6], [-208, -210.6]];
const PIT_EDGE = 0.3; // 坑邊寬容：腳要踩入坑 0.3 米先算跌
const CONVEYORS = [{ z0: -127, z1: -147, speed: 2.4 }];
const LAYOUT = {
  hammers: [{ z: -24, ph: 0 }, { z: -39, ph: 2.6 }, { z: -222, ph: 0.6 }, { z: -279, ph: 1 }],
  vents: [{ x: -4, z: -52, ph: 0 }, { x: 0, z: -52, ph: 1.1 }, { x: 4, z: -52, ph: 2.2 }, { x: -2.6, z: -58, ph: 1.6 }, { x: 2.6, z: -58, ph: 0.4 },
    { x: 2, z: -133, ph: 0.5 }, { x: -3, z: -141, ph: 2 }, { x: -4, z: -291, ph: 0 }, { x: 0, z: -291, ph: 1.1 }, { x: 4, z: -291, ph: 2.2 }],
  icicleZones: [{ z0: -63, z1: -78 }, { z0: -231, z1: -240 }],
  doors: [{ z: -95, ph: 0 }, { z: -154, ph: 1.6 }, { z: -261, ph: 0.8 }],
  lasers: [{ z: -106, ph: 0 }, { z: -114, ph: 1.3 }, { z: -253, ph: 0.5 }],
  lowLasers: [{ z: -121 }, { z: -268 }],
  fans: [{ z: -176, dir: 1 }, { z: -198, dir: -1 }],
};
const SIGNS = [
  { z: -14, title: '❄️ CRYO HALL', sub: 'Section 1 • Watch the swinging hammers!' },
  { z: -88, title: '🔴 LASER LAB', sub: 'Section 2 • Wait for the lasers to blink off' },
  { z: -168, title: '⚡ GENERATOR CORE', sub: 'Section 3 • Jump the spinning blades and gaps' },
  { z: -248, title: '🚪 ESCAPE HALL', sub: 'Final section • The EXIT is close!' },
];

const inPit = (z) => PITS.some(([a, b]) => z <= a && z >= b);
const inPitDeep = (z) => PITS.some(([a, b]) => z <= a - PIT_EDGE && z >= b + PIT_EDGE); // 跌唔跌（寬容版）
const HAMMER_SAFE = 5.3; // 冰錘前面安全等嘅線（離錘軸幾遠）
const nearObstacle = (z, r = 2.5) => [...LAYOUT.hammers, ...LAYOUT.doors, ...LAYOUT.lasers, ...LAYOUT.lowLasers, ...LAYOUT.fans].some((o) => Math.abs(o.z - z) < r) || PITS.some(([a, b]) => z < a + r && z > b - r);

export function buildLab(scene, fx) {
  const M = mats();
  const B = createBuilder();
  const group = new THREE.Group();
  group.name = 'frozenLab';
  scene.add(group);
  const r = rng(38);

  // ================= 唔郁嘅：走廊 =================
  // 地板（坑嗰度唔鋪）
  {
    const cuts = [...PITS].sort((a, b) => b[0] - a[0]);
    let z = Z0;
    for (const [a, b] of cuts) {
      B.box('floor', -HW, HW, -0.4, 0, a, z, C.floor);
      z = b;
    }
    B.box('floor', -HW, HW, -0.4, 0, ZX - 0.5, z, C.floor);
  }
  // 兩邊牆 + 天花 + 後牆
  for (const s of [-1, 1]) {
    B.box('metal', s < 0 ? -HW - 0.6 : HW, s < 0 ? -HW : HW + 0.6, -8, CE, ZX - 2, Z0, C.wall, { col: true });
    // 地腳發光條 + 天花邊發光條
    B.box('glow', s < 0 ? -HW : HW - 0.05, s < 0 ? -HW + 0.05 : HW, 0.12, 0.22, ZX, Z0, C.cyan);
    B.box('dark', s < 0 ? -HW : HW - 0.35, s < 0 ? -HW + 0.35 : HW, CE - 0.7, CE - 0.4, ZX, Z0, C.trim);
    // 外殼（由村嗰邊望到嘅大樓；外面行唔埋）
    B.box('metal', s < 0 ? -13 : HW + 0.6, s < 0 ? -HW - 0.6 : 13, 0, CE + 2.5, ZX - 2, Z0 + 1, 0x8d98a6, { col: true });
    B.solid({ x0: s < 0 ? -16 : 12.9, x1: s < 0 ? -12.9 : 16, y0: 0, y1: 6, z0: ZX - 1.6, z1: ZX });
  }
  B.box('dark', -HW - 0.6, HW + 0.6, CE, CE + 0.6, ZX - 2, Z0 + 0.6, C.ceil);
  B.box('roof', -13.5, 13.5, CE + 2.5, CE + 3.1, ZX - 2.5, Z0 + 1, 0xffffff); // 屋頂積雪
  B.box('metal', -HW, HW, -8, CE, Z0, Z0 + 0.6, C.wallDark, { col: true });

  // 坑：四面牆落到好深 + 底下發光冰晶
  for (const [a, b] of PITS) {
    B.box('metal', -HW, HW, -9, -0.4, a - 0.3, a, C.wallDark);
    B.box('metal', -HW, HW, -9, -0.4, b, b + 0.3, C.wallDark);
    B.box('hazard', -HW, HW, -0.02, 0.03, a, a + 0.7, 0xffffff);
    B.box('hazard', -HW, HW, -0.02, 0.03, b - 0.7, b, 0xffffff);
    B.box('glow', -HW, HW, -8.6, -8.5, b, a, [0.1, 0.5, 1.2]);
    for (let i = 0; i < 14; i++) {
      const h = 0.8 + r() * 2.6;
      B.geo('ice', new THREE.ConeGeometry(0.35 + r() * 0.3, h, 5), r.range(-HW + 0.6, HW - 0.6), -8.5 + h / 2, r.range(b + 0.4, a - 0.4), 0x9fe8ff, { rz: r.range(-0.3, 0.3) });
    }
  }

  // 柱 + 天花橫樑 + 天花燈（每 6 米）
    for (let z = Z0 - 4; z > ZX + 2; z -= 6) {
    const zz = Math.round(z);
    for (const s of [-1, 1]) {
      B.box('metal', s < 0 ? -HW : HW - 0.45, s < 0 ? -HW + 0.45 : HW, 0, CE, zz - 0.45, zz + 0.45, 0x9aa5b3);
      B.box('glow', s < 0 ? -HW + 0.45 : HW - 0.47, s < 0 ? -HW + 0.47 : HW - 0.45, 1.2, CE - 1.2, zz - 0.06, zz + 0.06, C.cyan);
    }
    B.box('dark', -HW, HW, CE - 0.45, CE, zz - 0.3, zz + 0.3, C.trim);
    if ((zz - (Z0 - 4)) % 12 === 0) B.box(r() < 0.22 ? 'flicker' : 'glow', -2.6, 2.6, CE - 0.53, CE - 0.45, zz - 0.18, zz + 0.18, C.white);
  }
  // 結霜嘅管（沿牆，上面兩條）+ 霜圈
  for (const s of [-1, 1]) {
    for (const [y, rad] of [[5.7, 0.24], [6.3, 0.16]]) {
      for (let z = Z0; z > ZX; z -= 24) {
        const len = Math.min(24, z - ZX);
        B.geo('dark', new THREE.CylinderGeometry(rad, rad, len, 8), s * (HW - 0.4 - rad), y, z - len / 2, C.pipe, { rx: PI / 2 });
        B.geo('ice', new THREE.CylinderGeometry(rad * 1.6, rad * 1.6, 0.5, 8), s * (HW - 0.4 - rad), y, z - 0.3, 0xd8f4ff, { rx: PI / 2 });
      }
    }
  }
  // 天花吊住嘅冰柱、地上霜、牆邊雪堆
  for (let i = 0; i < 140; i++) {
    const z = r.range(ZX + 2, Z0 - 2);
    const h = 0.4 + r() * 1.3;
    B.geo('ice', new THREE.ConeGeometry(0.1 + r() * 0.16, h, 5), r.range(-HW + 0.4, HW - 0.4), CE - 0.5 - h / 2, z, 0xc9f1ff, { rx: PI });
  }
  for (let i = 0; i < 80; i++) {
    const z = r.range(ZX + 2, Z0 - 2);
    if (inPit(z)) continue;
    const w = 0.8 + r() * 2.2;
    const x0 = r.range(-HW, HW - w);
    B.box('snow', x0, x0 + w, 0, 0.03, z, z + w * 0.6, 0xe9f4ff);
  }
  for (let z = Z0 - 2; z > ZX + 2; z -= 3) {
    if (inPit(z) || inPit(z - 3)) continue;
    for (const s of [-1, 1]) if (r() < 0.55) {
      const h = 0.15 + r() * 0.35;
      B.box('snow', s < 0 ? -HW : HW - 0.6 - r() * 0.4, s < 0 ? -HW + 0.6 + r() * 0.4 : HW, 0, h, z - 1.5 - r(), z, 0xf3f8ff);
    }
  }

  // ---------- 起點房：壞咗嘅冰凍艙 + 你跌落嚟嗰個傳送門 ----------
  const tank = (x, z, broken) => {
    B.geo('dark', new THREE.CylinderGeometry(1.15, 1.25, 0.6, 12), x, 0.3, z, 0x5c6775);
    B.geo('glow', new THREE.CylinderGeometry(1.17, 1.17, 0.08, 12), x, 0.62, z, broken ? C.red : C.cyan);
    const gh = broken ? 1.4 + r() * 1.2 : 3.4;
    B.geo('glass', new THREE.CylinderGeometry(1.0, 1.0, gh, 12, 1, true), x, 0.6 + gh / 2, z, 0xbfeaff);
    if (!broken) {
      B.geo('dark', new THREE.CylinderGeometry(1.15, 1.05, 0.5, 12), x, 4.25, z, 0x5c6775);
      B.geo('ice', new THREE.CylinderGeometry(0.92, 0.92, 2.9, 10), x, 2.05, z, 0x8fd8ff);
      // 冰入面一隻黑影（凍住咗嘅怪物？）
      B.box('paint', x - 0.35, x + 0.35, 1.0, 2.5, z - 0.25, z + 0.25, 0x1c2a3a);
      B.box('glow', x - 0.22, x - 0.08, 2.2, 2.3, z + 0.26, z + 0.28, C.red);
      B.box('glow', x + 0.08, x + 0.22, 2.2, 2.3, z + 0.26, z + 0.28, C.red);
    } else {
      for (let i = 0; i < 9; i++) B.geo('ice', new THREE.OctahedronGeometry(0.12 + r() * 0.18, 0), x + r.range(-2.2, 2.2), 0.1, z + r.range(-2.2, 2.2), 0xcff4ff, { ry: r() * 3, sy: 0.4 });
    }
    B.solid({ x0: x - 1.2, x1: x + 1.2, y0: 0, y1: broken ? 2.6 : 4.5, z0: z - 1.2, z1: z + 1.2 });
    // 管駁上天花
    B.geo('dark', new THREE.CylinderGeometry(0.18, 0.18, CE - 4.4, 6), x + Math.sign(x) * 0.6, (CE + 4.4) / 2, z, C.pipe);
  };
  [[-5.4, 7, true], [5.4, 7, false], [-5.4, 1, false], [5.4, 1, true], [-5.4, -5, true], [5.4, -5, false]].forEach(([x, z, b]) => tank(x, z, b));
  // 傳送門（後牆）
  B.box('dark', -3.6, -2.6, 0, 6.2, Z0 - 0.6, Z0, 0x2b2236);
  B.box('dark', 2.6, 3.6, 0, 6.2, Z0 - 0.6, Z0, 0x2b2236);
  B.box('dark', -3.6, 3.6, 6.2, 7.0, Z0 - 0.6, Z0, 0x2b2236);
  B.box('glow', -2.65, -2.55, 0.3, 6.1, Z0 - 0.62, Z0 - 0.5, C.purple);
  B.box('glow', 2.55, 2.65, 0.3, 6.1, Z0 - 0.62, Z0 - 0.5, C.purple);
  const arrivalMat = vortexMaterial({ aspect: 5 / 6 });
  const arrival = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 6.2), arrivalMat);
  arrival.position.set(0, 3.1, Z0 - 0.55);
  group.add(arrival);

  // ---------- 每段嘅門框、牌 ----------
  const frame = (z, color = C.amber) => {
    for (const s of [-1, 1]) B.box('hazard', s < 0 ? -HW : HW - 0.9, s < 0 ? -HW + 0.9 : HW, 0, CE, z - 0.5, z + 0.5, 0xffffff, { col: true });
    B.box('hazard', -HW, HW, CE - 1.1, CE, z - 0.5, z + 0.5, 0xffffff);
    B.box('glow', -HW + 0.9, HW - 0.9, CE - 1.15, CE - 1.1, z - 0.4, z + 0.4, color);
  };
  for (const s of SIGNS) {
    frame(s.z);
    const sign = plainSign(7.6, 1.5, [s.title, s.sub], { bg: '#0d1826', border: '#59d6ff' });
    sign.position.set(0, CE - 1.9, s.z - 0.52);
    sign.rotation.y = 0;
    group.add(sign);
  }

  // ---------- 各段裝飾：凍住嘅機器、電腦、發電機 ----------
  const console_ = (x, z, face) => {
    B.box('dark', x - 0.8, x + 0.8, 0, 1.1, z - 0.5, z + 0.5, 0x4a5563, { col: true });
    B.box('dark', x - 0.8, x + 0.8, 1.1, 2.1, z - 0.15 * face - 0.2, z - 0.15 * face + 0.2, 0x3a4350);
    B.box('glow', x - 0.62, x + 0.62, 1.25, 1.95, z + face * 0.06 - 0.02, z + face * 0.06 + 0.02, r() < 0.5 ? C.cyan : C.green);
    B.box('snow', x - 0.82, x + 0.82, 1.1, 1.2, z - 0.52, z + 0.52, 0xffffff);
  };
  const generator = (x, z) => {
    B.geo('dark', new THREE.CylinderGeometry(1.3, 1.4, 5.6, 12), x, 2.8, z, 0x55606f);
    for (let y = 0.9; y < 5.2; y += 0.9) B.geo('glow', new THREE.CylinderGeometry(1.33, 1.33, 0.16, 12), x, y, z, y > 3 ? C.amber : C.cyan);
    B.geo('ice', new THREE.CylinderGeometry(1.45, 1.45, 0.9, 12), x, 0.45, z, 0xc6efff);
    B.solid({ x0: x - 1.4, x1: x + 1.4, y0: 0, y1: 5.6, z0: z - 1.4, z1: z + 1.4 });
  };
  for (const z of [-48, -70, -80, -100, -118, -158, -236, -258, -288]) for (const s of [-1, 1]) if (r() < 0.7) console_(s * (HW - 0.9), z, 1);
  for (const z of [-172, -182, -194, -204, -216]) for (const s of [-1, 1]) generator(s * (HW - 1.5), z);
  // 冰凍艙沿 Cryo Hall 牆
  for (const z of [-17, -31, -47, -60, -74]) for (const s of [-1, 1]) tank(s * 5.6, z, r() < 0.5);
  // 地上警告條（每個障礙物前面）
  for (const o of [...LAYOUT.hammers, ...LAYOUT.doors, ...LAYOUT.lasers, ...LAYOUT.lowLasers, ...LAYOUT.fans]) {
    // 冰錘擺到 ±4.6 米都打到人：條線畫喺打唔到嘅位（以前喺 +2.6，企喺線度等都會俾錘打中）
    const off = LAYOUT.hammers.includes(o) ? HAMMER_SAFE : 2.6;
    B.box('hazard', -HW, HW, 0, 0.02, o.z + off, o.z + off + 0.5, 0xffffff);
  }

  // ---------- 🚪 出口（大閘 + 外牆 + EXIT 牌）----------
  const EXIT_W = 5.2;
  const EXIT_H = 6;
  B.box('metal', -13, -EXIT_W, 0, CE + 2.5, ZX - 1.5, ZX, 0x8d98a6, { col: true });
  B.box('metal', EXIT_W, 13, 0, CE + 2.5, ZX - 1.5, ZX, 0x8d98a6, { col: true });
  B.box('metal', -EXIT_W, EXIT_W, EXIT_H, CE + 2.5, ZX - 1.5, ZX, 0x8d98a6);
  for (const s of [-1, 1]) {
    B.box('hazard', s < 0 ? -EXIT_W - 0.6 : EXIT_W, s < 0 ? -EXIT_W : EXIT_W + 0.6, 0, EXIT_H, ZX - 1.6, ZX + 0.1, 0xffffff);
    B.box('glow', s < 0 ? -EXIT_W - 0.1 : EXIT_W, s < 0 ? -EXIT_W : EXIT_W + 0.1, 0.2, EXIT_H, ZX - 1.62, ZX + 0.12, C.green);
  }
  B.box('hazard', -EXIT_W - 0.6, EXIT_W + 0.6, EXIT_H, EXIT_H + 0.6, ZX - 1.6, ZX + 0.1, 0xffffff);
  // 外面（村嗰邊）大字：CRYO LAB
  const outSign = plainSign(9, 1.6, ['❄️ KRAMPUS CRYO LAB ❄️'], { bg: '#1b0d24', border: '#ff4d6d', color: '#ffd6e0' });
  outSign.position.set(0, EXIT_H + 1.6, ZX - 1.56);
  outSign.rotation.y = PI;
  group.add(outSign);
  const exitSign = plainSign(3.6, 1.1, ['EXIT ➜'], { bg: '#06240f', border: '#4dff88', color: '#b9ffcf' });
  exitSign.material.color.setScalar(1.8);
  exitSign.position.set(0, EXIT_H + 0.9, ZX + 0.12);
  group.add(exitSign);
  // 外牆上面嘅冰柱 + 雪
  for (let x = -12.5; x < 12.5; x += 0.7) {
    const h = 0.3 + r() * 1.2;
    B.geo('ice', new THREE.ConeGeometry(0.13, h, 5), x, CE + 2.5 - h / 2, ZX - 1.6, 0xd2f3ff, { rx: PI });
  }
  const exitDoor = new THREE.Group();
  {
    const g = createBuilder();
    g.box('dark', -EXIT_W, EXIT_W, 0, EXIT_H, -0.35, 0.35, 0x4a5462);
    for (let y = 0.6; y < EXIT_H; y += 1.2) g.box('hazard', -EXIT_W, EXIT_W, y, y + 0.35, -0.4, 0.4, 0xffffff);
    g.box('ice', -EXIT_W, EXIT_W, 0, 0.6, -0.45, 0.45, 0xcff1ff);
    g.build(exitDoor);
    exitDoor.position.set(0, 0, ZX - 0.75);
    group.add(exitDoor);
  }
  // 門後面（外面）好光：大白光片（開門先見到）
  const dayMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.15, 1.3), toneMapped: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const dayGlow = new THREE.Mesh(new THREE.PlaneGeometry(EXIT_W * 2, EXIT_H), dayMat);
  dayGlow.position.set(0, EXIT_H / 2, ZX - 0.1);
  group.add(dayGlow);

  // ---------- 🚩 檢查點旗 ----------
  const flags = CHECKPOINTS.map((z, i) => {
    const g = new THREE.Group();
    g.position.set(-HW + 1.6, 0, z);
    const fb = createBuilder();
    fb.box('dark', -0.08, 0.08, 0, 3.4, -0.08, 0.08, 0x9aa5b3);
    fb.geo('dark', new THREE.CylinderGeometry(0.45, 0.55, 0.25, 10), 0, 0.12, 0, 0x4a5462);
    fb.build(g);
    const flagMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...C.cyan), toneMapped: false, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9, 6, 1), flagMat);
    flag.position.set(0.78, 2.9, 0);
    g.add(flag);
    // 地上一條橫線
    const lineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...C.cyan), toneMapped: false, transparent: true, opacity: 0.7 });
    const line = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 0.35), lineMat);
    line.rotation.x = -PI / 2;
    line.position.set(HW - 1.6, 0.03, 0);
    g.add(line);
    group.add(g);
    const base = flag.geometry.attributes.position.array.slice();
    return {
      z, index: i, reached: i === 0, flag, flagMat, lineMat, base,
      reach() {
        if (this.reached) return false;
        this.reached = true;
        flagMat.color.setRGB(...C.green);
        lineMat.color.setRGB(...C.green);
        fx?.burst(g.position.x + 0.8, 2.8, z, { n: 40, color: C.green, speed: 5, up: 5, life: 1.2 });
        return true;
      },
      unreach() {
        this.reached = i === 0;
        const c = this.reached ? C.green : C.cyan;
        flagMat.color.setRGB(...c);
        lineMat.color.setRGB(...c);
      },
    };
  });
  flags[0].flagMat.color.setRGB(...C.green);
  flags[0].lineMat.color.setRGB(...C.green);

  // ================= 會郁嘅障礙物 =================
  const obstacles = [];

  // 🔨 Ice Hammer Log：天花一條軸，兩支臂吊住一條成條走廊咁闊嘅冰錘，前後（沿 z）擺
  const L = 5.8; // 臂長（軸 → 冰錘中心）：最低嗰陣冰錘底離地 0.6 米（跳唔過，要睇時間）
  const W = 1.5; // 擺得幾快（一個來回 = 2π / W 秒）；Issue #38：1.75 → 1.5，慢啲易啲跟住佢後面衝過去
  const PIV = CE - 0.4;
  for (const h of LAYOUT.hammers) {
    const pivot = new THREE.Group();
    pivot.position.set(0, PIV, h.z);
    const hb = createBuilder();
    for (const s of [-1, 1]) hb.box('dark', s * 5.6 - 0.18, s * 5.6 + 0.18, -L, 0, -0.18, 0.18, 0x6f7b8a);
    hb.geo('ice', new THREE.CylinderGeometry(0.72, 0.72, 12.8, 10), 0, -L, 0, 0x9fdcff, { rz: PI / 2 });
    hb.box('dark', -1.4, 1.4, -L - 1.0, -L + 1.0, -1.0, 1.0, 0x3d4756);
    hb.box('glow', -1.45, 1.45, -L - 0.15, -L + 0.15, -1.02, 1.02, C.cyan);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2;
      const x = -5.8 + (i % 8) * 1.65;
      hb.geo('ice', new THREE.ConeGeometry(0.22, 0.9, 5), x, -L + Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0xe2f8ff, { rx: a + PI / 2 });
    }
    hb.box('dark', -6.4, 6.4, -0.25, 0.25, -0.25, 0.25, 0x4a5462);
    hb.build(pivot);
    group.add(pivot);
    let ang = 0;
    let lastSide = 0;
    obstacles.push({
      kind: 'hammer',
      z: h.z,
      update(dt, t) {
        ang = Math.sin(t * W + h.ph) * 1.0;
        pivot.rotation.x = ang;
        const side = Math.sign(ang);
        if (side !== lastSide) {
          lastSide = side;
          return 'swing';
        }
        return null;
      },
      hit(p) {
        const hz = h.z - L * Math.sin(ang);
        const hy = PIV - L * Math.cos(ang);
        // Issue #38：判定細少少（0.72 → 0.6）= 擦身而過唔算中；最遠打到錘軸前後 ~4.3 米（警告線喺 HAMMER_SAFE）
        if (Math.abs(p.z - hz) < 0.5 + PR && p.y < hy + 0.6 && p.y + PH > hy - 0.6) return 'hammer';
        return null;
      },
      near(p) {
        const hz = h.z - L * Math.sin(ang);
        const hy = PIV - L * Math.cos(ang);
        return hy < 3.2 && Math.abs(p.z - hz) < 2.4 ? 1 - Math.abs(p.z - hz) / 2.4 : 0;
      },
    });
  }

  // 🚪 Blast Door：左右兩扇（沿 x 拉開／埋）
  const DOOR_T = 0.8;
  const doors = [];
  for (const d of LAYOUT.doors) {
    const halves = [];
    const lightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...C.green), toneMapped: false });
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      const db = createBuilder();
      db.box('dark', -HW / 2, HW / 2, 0, CE, -DOOR_T / 2, DOOR_T / 2, 0x58626f);
      db.box('hazard', s < 0 ? HW / 2 - 0.5 : -HW / 2, s < 0 ? HW / 2 : -HW / 2 + 0.5, 0, CE, -DOOR_T / 2 - 0.02, DOOR_T / 2 + 0.02, 0xffffff);
      for (let y = 1; y < CE; y += 1.6) db.box('metal', -HW / 2 + 0.3, HW / 2 - 0.6, y, y + 0.2, -DOOR_T / 2 - 0.05, DOOR_T / 2 + 0.05, 0x9aa5b3);
      db.box('ice', -HW / 2, HW / 2, 0, 0.35, -DOOR_T / 2 - 0.06, DOOR_T / 2 + 0.06, 0xd3f2ff);
      db.build(g);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, DOOR_T + 0.12), lightMat);
      lamp.position.set(s < 0 ? HW / 2 - 0.25 : -HW / 2 + 0.25, CE - 0.9, 0);
      g.add(lamp);
      g.position.set(s * HW * 0.75, 0, d.z);
      group.add(g);
      halves.push({ g, s });
    }
    const door = { z: d.z, open: 1, halves, lightMat, box: [{ x0: 0, x1: 0, y0: 0, y1: CE, z0: d.z - DOOR_T / 2, z1: d.z + DOOR_T / 2 }, { x0: 0, x1: 0, y0: 0, y1: CE, z0: d.z - DOOR_T / 2, z1: d.z + DOOR_T / 2 }], was: 1 };
    doors.push(door);
    const CYCLE = 4.4;
    obstacles.push({
      kind: 'door',
      z: d.z,
      update(dt, t) {
        const k = ((t + d.ph) % CYCLE) / CYCLE * CYCLE; // 0..CYCLE
        // 0–2.2 開、2.2–2.65 關緊、2.65–3.9 關住、3.9–4.4 開緊
        let open;
        if (k < 2.2) open = 1;
        else if (k < 2.65) open = 1 - (k - 2.2) / 0.45;
        else if (k < 3.9) open = 0;
        else open = (k - 3.9) / 0.5;
        door.open = open;
        const closing = k >= 2.2 && k < 2.65;
        // 就嚟關：閃紅燈
        const warn = k > 1.6 && k < 2.2 ? (Math.floor(t * 10) % 2 ? 1 : 0.2) : 0;
        if (open > 0.98 && !warn) door.lightMat.color.setRGB(...C.green);
        else door.lightMat.color.setRGB(C.red[0] * (warn || 1), C.red[1], C.red[2]);
        const halfGap = HW * open; // 中間開咗幾闊（每邊）
        for (const { g, s } of halves) g.position.x = s * (halfGap + HW / 2);
        door.box[0].x0 = -HW; door.box[0].x1 = -halfGap;
        door.box[1].x0 = halfGap; door.box[1].x1 = HW;
        door.closing = closing;
        const ev = door.was > 0.99 && open < 0.99 ? 'door' : null;
        door.was = open;
        return ev;
      },
      hit(p) {
        // 關緊嗰陣夾住你
        if (door.closing && Math.abs(p.z - d.z) < DOOR_T / 2 + PR && Math.abs(p.x) > HW * door.open - PR) return 'door';
        return null;
      },
    });
  }

  // 🔴 Laser Grid（閃住開關）
  const laserMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...C.red), toneMapped: false });
  const laserGeo = new THREE.BoxGeometry(HW * 2, 0.07, 0.07);
  for (const l of LAYOUT.lasers) {
    const g = new THREE.Group();
    for (const y of [0.35, 0.95, 1.55, 2.15, 2.75]) {
      const m = new THREE.Mesh(laserGeo, laserMat);
      m.position.set(0, y, l.z);
      g.add(m);
    }
    group.add(g);
    for (const s of [-1, 1]) {
      B.box('dark', s < 0 ? -HW : HW - 0.35, s < 0 ? -HW + 0.35 : HW, 0, 3.2, l.z - 0.3, l.z + 0.3, 0x2d3440, { col: true });
      for (const y of [0.35, 0.95, 1.55, 2.15, 2.75]) B.box('glow', s < 0 ? -HW + 0.35 : HW - 0.4, s < 0 ? -HW + 0.4 : HW - 0.35, y - 0.08, y + 0.08, l.z - 0.08, l.z + 0.08, C.red);
    }
    B.box('glow', -HW, HW, 0.01, 0.03, l.z - 0.05, l.z + 0.05, [1.2, 0.08, 0.1]);
    let on = false;
    const CYCLE = 3.0;
    obstacles.push({
      kind: 'laser',
      z: l.z,
      update(dt, t) {
        const k = (t + l.ph) % CYCLE;
        // 0–1.3 開、1.3–2.6 熄（Issue #38：熄耐啲，行路都過到）、2.6–3.0 閃（就嚟開）
        const wasOn = on;
        on = k < 1.3;
        g.visible = on || (k > 2.6 && Math.floor(t * 14) % 2 === 0);
        if (g.visible && !on) g.scale.y = 1;
        return on && !wasOn ? 'laser' : null;
      },
      hit(p) {
        if (on && Math.abs(p.z - l.z) < 0.1 + PR && p.y < 2.8) return 'laser';
        return null;
      },
    });
  }
  // 低激光（一直開，要跳過）
  for (const l of LAYOUT.lowLasers) {
    const m = new THREE.Mesh(laserGeo, laserMat);
    m.position.set(0, 0.42, l.z);
    group.add(m);
    for (const s of [-1, 1]) B.box('dark', s < 0 ? -HW : HW - 0.35, s < 0 ? -HW + 0.35 : HW, 0, 1, l.z - 0.3, l.z + 0.3, 0x2d3440, { col: true });
    // 地上「JUMP!」箭咀
    const jump = plainSign(3.2, 0.9, ['⤴ JUMP!'], { bg: '#2a0a0f', border: '#ff4d6d', color: '#ffd0d8', glow: 1.4 });
    jump.rotation.x = -PI / 2;
    jump.position.set(0, 0.04, l.z + 2.0);
    group.add(jump);
    obstacles.push({
      kind: 'lowLaser',
      z: l.z,
      update() { return null; },
      hit(p) {
        if (Math.abs(p.z - l.z) < 0.08 + PR * 0.6 && p.y < 0.5) return 'laser';
        return null;
      },
    });
  }

  // 💨 凍氣噴口
  // 蒸氣：上面慢慢透明 + 一條條紋（alphaMap 向上捲）
  const steamAlpha = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d');
    for (let x = 0; x < 64; x++) {
      const k = 0.55 + 0.45 * Math.sin(x * 0.7) * Math.sin(x * 0.23 + 1);
      const grad = g.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.55, `rgb(${Math.round(110 * k)},${Math.round(110 * k)},${Math.round(110 * k)})`);
      grad.addColorStop(1, `rgb(${Math.round(230 * k)},${Math.round(230 * k)},${Math.round(230 * k)})`);
      g.fillStyle = grad;
      g.fillRect(x, 0, 1, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xb8dcf0, transparent: true, opacity: 0.8, alphaMap: steamAlpha, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const steamGeo = new THREE.CylinderGeometry(0.55, 1.15, 4.8, 10, 1, true).translate(0, 2.4, 0);
  for (const v of LAYOUT.vents) {
    B.box('dark', v.x - 0.9, v.x + 0.9, 0, 0.08, v.z - 0.9, v.z + 0.9, 0x2d3440);
    for (let k = -2; k <= 2; k++) B.box('glow', v.x - 0.7, v.x + 0.7, 0.08, 0.1, v.z + k * 0.3 - 0.04, v.z + k * 0.3 + 0.04, [0.6, 1.6, 2.4]);
    const m = new THREE.Mesh(steamGeo, steamMat);
    m.position.set(v.x, 0, v.z);
    m.visible = false;
    group.add(m);
    let on = false;
    const CYCLE = 3.3;
    let puffT = 0;
    obstacles.push({
      kind: 'steam',
      z: v.z,
      update(dt, t) {
        const k = (t + v.ph) % CYCLE;
        // 0–1.5 冇、1.5–2.1 噗噗（警告）、2.1–3.3 噴
        const was = on;
        on = k > 2.1;
        const warn = k > 1.5 && k <= 2.1;
        m.visible = on;
        if (on) {
          const s = Math.min(1, (k - 2.1) / 0.15) * (k > 3.1 ? (3.3 - k) / 0.2 : 1);
          m.scale.set(0.9 + Math.sin(t * 30) * 0.08, Math.max(0.05, s), 0.9 + Math.cos(t * 27) * 0.08);
          m.rotation.y = t * 3;
        }
        puffT -= dt;
        if ((warn || on) && puffT <= 0 && fx) {
          puffT = on ? 0.05 : 0.18;
          fx.burst(v.x, on ? 0.5 : 0.2, v.z, { n: on ? 4 : 2, color: [0.9, 1.0, 1.1], speed: on ? 1.5 : 0.8, up: on ? 9 : 2.5, life: on ? 0.7 : 0.5, gravity: -2 });
        }
        return on && !was ? 'steam' : null;
      },
      hit(p) {
        if (on && Math.hypot(p.x - v.x, p.z - v.z) < 1.0 + PR * 0.5 && p.y < 4) return 'steam';
        return null;
      },
    });
  }

  // 🌀 地上轉嘅刀扇（跳過去）
  const FAN_R = 5.2; // Issue #38：6.55 → 5.2，牆邊留返少少位（但發電機嗰度要睇準時間）
  const FAN_SPIN = 1.1; // 轉幾快（弧度／秒）；Issue #38：2.3 → 1.1（同一個位大約 3 秒先掃一次） + 跳高過 0.55 米就安全（以前 0.72）= 小朋友跳得切
  for (const f of LAYOUT.fans) {
    const g = new THREE.Group();
    g.position.set(0, 0, f.z);
    const fb = createBuilder();
    fb.geo('dark', new THREE.CylinderGeometry(0.7, 0.9, 1.1, 10), 0, 0.55, 0, 0x3d4756);
    fb.geo('glow', new THREE.CylinderGeometry(0.72, 0.72, 0.12, 10), 0, 0.9, 0, C.amber);
    for (const s of [-1, 1]) {
      fb.box('metal', s < 0 ? -FAN_R : 0.6, s < 0 ? -0.6 : FAN_R, 0.25, 0.7, -0.22, 0.22, 0x9fb3c8);
      fb.box('glow', s < 0 ? -FAN_R : 0.6, s < 0 ? -0.6 : FAN_R, 0.42, 0.52, -0.24, 0.24, C.cyan);
      for (let x = 1.2; x < FAN_R; x += 1.3) fb.geo('ice', new THREE.ConeGeometry(0.14, 0.5, 4), s * x, 0.95, 0, 0xe2f8ff);
    }
    fb.build(g);
    group.add(g);
    // 底下發光圈
    B.geo('glow', new THREE.RingGeometry(FAN_R - 0.15, FAN_R + 0.05, 48), 0, 0.02, f.z, [1.4, 0.7, 0.1], { rx: -PI / 2 });
    B.solid({ x0: -0.7, x1: 0.7, y0: 0, y1: 1.1, z0: f.z - 0.7, z1: f.z + 0.7 });
    let ang = 0;
    obstacles.push({
      kind: 'fan',
      z: f.z,
      update(dt) {
        ang += dt * FAN_SPIN * f.dir;
        g.rotation.y = ang;
        return null;
      },
      hit(p) {
        const dx = p.x;
        const dz = p.z - f.z;
        const d = Math.hypot(dx, dz);
        if (d > FAN_R + PR || d < 0.5 || p.y > 0.55) return null;
        // 刀喺本地 x 軸：世界方向 (cos ang, -sin ang)
        const bx = Math.cos(ang);
        const bz = -Math.sin(ang);
        const perp = Math.abs(dx * bz - dz * bx);
        return perp < 0.22 + PR ? 'fan' : null;
      },
    });
  }

  // 🧊 跌落嚟嘅冰柱（地上先有紅圈）
  const ringMat = new THREE.MeshBasicMaterial({ map: ringTexture(), transparent: true, depthWrite: false, toneMapped: false });
  const icicleGeo = new THREE.ConeGeometry(0.42, 2.4, 6).rotateX(PI);
  const icicleMat = mats().ice;
  for (const zone of LAYOUT.icicleZones) {
    for (let k = 0; k < 3; k++) {
      const ice = new THREE.Mesh(icicleGeo, icicleMat);
      ice.visible = false;
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), ringMat);
      ring.rotation.x = -PI / 2;
      ring.visible = false;
      group.add(ice, ring);
      const st = { phase: 'idle', t: k * 0.7, x: 0, z: 0, hitNow: false };
      obstacles.push({
        kind: 'icicle',
        st, // 🧪 自動試玩睇到冰柱跌落邊
        z: (zone.z0 + zone.z1) / 2,
        span: Math.abs(zone.z0 - zone.z1) / 2 + 8,
        update(dt, t, p) {
          st.t -= dt;
          st.hitNow = false;
          const inZone = p && p.z < zone.z0 + 7 && p.z > zone.z1 - 2;
          if (st.phase === 'idle') {
            if (st.t <= 0 && inZone) {
              // 瞄住你就嚟行到嘅位
              st.x = THREE.MathUtils.clamp(p.x + (p.vx || 0) * 0.8 + (Math.random() - 0.5) * 2.5, -HW + 1, HW - 1);
              st.z = THREE.MathUtils.clamp(p.z + (p.vz || 0) * 0.9 + (Math.random() - 0.5) * 2, zone.z1, zone.z0);
              st.phase = 'warn';
              st.t = 0.95;
              ring.visible = true;
              ring.position.set(st.x, 0.04, st.z);
              ice.visible = true;
              ice.position.set(st.x, CE - 1.3, st.z);
            }
          } else if (st.phase === 'warn') {
            const k2 = 1 - st.t / 0.95;
            ring.scale.setScalar(0.35 + 0.65 * k2);
            ice.position.x = st.x + Math.sin(t * 60) * 0.04;
            if (st.t <= 0) {
              st.phase = 'fall';
              st.t = 0.28;
            }
          } else if (st.phase === 'fall') {
            const k2 = 1 - st.t / 0.28;
            ice.position.y = CE - 1.3 - (CE - 1.3 - 1.2) * k2 * k2;
            if (st.t <= 0) {
              st.phase = 'idle';
              st.t = 0.5 + Math.random() * 0.7;
              ring.visible = false;
              ice.visible = false;
              st.hitNow = true;
              fx?.burst(st.x, 0.6, st.z, { n: 26, color: [1.2, 1.9, 2.4], speed: 5, up: 4, life: 0.8 });
              return 'icicle';
            }
          }
          return null;
        },
        hit(p) {
          if (st.hitNow && Math.hypot(p.x - st.x, p.z - st.z) < 1.25 && p.y < 1.6) return 'icicle';
          return null;
        },
        reset() {
          st.phase = 'idle';
          st.t = 0.6;
          ring.visible = false;
          ice.visible = false;
        },
      });
    }
  }

  // ➡️ 傳送帶（推你返轉頭 = +z）
  const convTex = conveyorTexture();
  convTex.wrapS = convTex.wrapT = THREE.RepeatWrapping;
  const convMat = new THREE.MeshStandardMaterial({ map: convTex, roughness: 0.6, metalness: 0.3 });
  for (const c of CONVEYORS) {
    const len = c.z0 - c.z1;
    convTex.repeat.set(6, len / 2);
    const belt = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 0.4, len), convMat);
    belt.rotation.x = -PI / 2;
    belt.position.set(0, 0.025, (c.z0 + c.z1) / 2);
    group.add(belt);
    for (const s of [-1, 1]) B.box('glow', s * (HW - 0.2) - 0.05, s * (HW - 0.2) + 0.05, 0, 0.08, c.z1, c.z0, C.amber);
    B.box('hazard', -HW, HW, 0, 0.03, c.z0, c.z0 + 0.6, 0xffffff);
    const warn = plainSign(5.5, 1.1, ['⚠ CONVEYOR BELT', 'Sprint! (Shift)'], { bg: '#2a1a05', border: '#ffb020' });
    warn.position.set(0, CE - 2.2, c.z0 + 4);
    group.add(warn);
  }

  // ================= 合併 + 撞牆 =================
  B.build(group);
  const flickerMat = M.flicker;

  let nearMiss = 0;
  const lab = {
    group,
    boxes: B.boxes,
    flags,
    obstacles,
    nearMiss: 0,
    arrivalMat,
    pitAt: (x, z) => Math.abs(x) < HW && inPitDeep(z),
    conveyorAt: (x, z) => {
      for (const c of CONVEYORS) if (z <= c.z0 && z >= c.z1 && Math.abs(x) < HW) return c.speed;
      return 0;
    },
    dynBoxes() {
      const out = [];
      for (const d of doors) if (d.open < 0.999) out.push(d.box[0], d.box[1]);
      if (lab.exit.openAmt < 0.95) out.push(lab.exit.box);
      return out;
    },
    // 冰怪：由 zFrom 行去 zTo，中間有冇關住嘅門（返嗰度個 z）
    blockZ(zFrom, zTo) {
      for (const d of doors) if (d.open < 0.35 && zFrom > d.z && zTo <= d.z + 0.9) return d.z + 0.9;
      return null;
    },
    exit: {
      openAmt: 0,
      target: 0,
      box: { x0: -EXIT_W, x1: EXIT_W, y0: 0, y1: EXIT_H, z0: ZX - 1.1, z1: ZX - 0.4 },
      set(open) { this.target = open ? 1 : 0; },
    },
    update(dt, time, p, nearOnly = true) {
      let hit = null;
      const events = [];
      nearMiss = 0;
      for (const o of obstacles) {
        const far = p && Math.abs(o.z - p.z) > (o.span || 0) + 70;
        if (far && nearOnly) continue;
        const ev = o.update(dt, time, p);
        if (ev && p && Math.abs(o.z - p.z) < 24) events.push(ev);
        if (p && !hit && Math.abs(o.z - p.z) < (o.span || 0) + 8) {
          hit = o.hit(p) || hit;
          if (o.near) nearMiss = Math.max(nearMiss, o.near(p));
        }
      }
      lab.nearMiss = hit ? 0 : nearMiss;
      // 出口大閘
      const ex = lab.exit;
      const before = ex.openAmt;
      ex.openAmt += Math.sign(ex.target - ex.openAmt) * Math.min(Math.abs(ex.target - ex.openAmt), dt * 0.55);
      exitDoor.position.y = ex.openAmt * (EXIT_H - 0.2);
      dayMat.opacity = Math.min(1, ex.openAmt * 1.6) * 0.45;
      dayGlow.visible = ex.openAmt > 0.01;
      if (before === 0 && ex.openAmt > 0) events.push('exit');
      // 閃燈 + 傳送門 + 檢查點旗飄
      const fl = Math.sin(time * 23) > 0.2 || Math.sin(time * 3.1) > 0.6 ? 1 : 0.15;
      flickerMat.color.setScalar(fl);
      arrivalMat.uniforms.uTime.value = time;
      for (const f of flags) {
        if (p && Math.abs(f.z - p.z) > 60) continue;
        const pos = f.flag.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x0 = f.base[i * 3];
          pos.setZ(i, Math.sin(time * 6 + x0 * 3) * 0.12 * (x0 + 0.75));
        }
        pos.needsUpdate = true;
      }
      convTex.offset.y -= dt * (CONVEYORS[0].speed / 2) * -1;
      steamAlpha.offset.y = -time * 1.4;
      steamAlpha.offset.x = time * 0.2;
      return { hit, events };
    },
    reset() {
      for (const o of obstacles) o.reset?.();
      for (const f of flags) f.unreach();
      lab.exit.openAmt = 0;
      lab.exit.target = 0;
      exitDoor.position.y = 0;
      dayGlow.visible = false;
    },
  };
  return lab;
}

export { nearObstacle };
