// 🦍 YETI QUEST + 雪原新嘢（Issue #33，小朋友 2026-12-05）
// 「in the tundra biome you'll see a ice traveller called Icrohe will tell you some hints about the secret fusion and a new place
//   so the new place is follow the huge water fall into a secret underground room and you'll see the real boss hidden under ground
//   which is the yeti … free it and a cutscene appears when you go back so you and the yeti walk out to the portal and the yeti fights
//   the mammoth the yeti won and the throne will appear blue magical symbols … and then the yeti throws you back to the start and a new
//   9th animal appears the new legendary humpyeti … make the tundra biome look better with a huge frozen king mammoth stuck to the wall
//   and whisping colourful lights flowing around」
// Issue #38（小朋友 2026-12-09）：
//   「THE YETI LOOKS UGLY IN THE WATERFALL AND THE CUTSCENE IS JUST BAD MAKE IT BOTH ACTUALLY FIGHT AND THE YETI THROWS THE MAMMOTH
//    INTO THE WALL THE FROZEN MAMMOTH GET STUCK THERE AND THE ROOM IN THE WATER FALL LOOK GOOD」
//   「AFTER THE FIGHT THE YETI SHOULD REPLACE THE MAMMOTHS BOSS PLACE」
// - 🧊 Icrohe（冰旅人）：雪原入口，撳 E 一句句講提示（Fusion 冰磚隧道、瀑布）
// - 🌊 大瀑布腳有個發光冰窿 → 行入去 = 去地底冰洞（YETI_CAVE，src/yetiShape.js）
// - 🧊 冰洞（Issue #38 重做）：冰晶牆、發光水晶、洞入面結冰瀑布、天花裂縫光柱、低霧、符文石台上面嘅冰封 Yeti + 4 條大鐵鏈、南邊冰梯出口
// - 🦍 撳 E 打 YETI_HITS 下 → 冰爆 → 🎬 短片（約 35 秒，真係打交）：
//   洞入面吼 → 傳送門 → 雪原：Mammoth 吼、衝埋嚟 → 撞埋一齊推 → Yeti 左右拳 → Mammoth 用牙掃 → Yeti 捶心口 →
//   Mammoth 踩地震波 → Yeti 跳起雙拳砸地震波 → 捉住 Mammoth 舉高、轉一圈 → 掟落右邊崖壁 → 結冰卡死喺度 →
//   王座出藍色魔法符號 → Yeti 將你拋返雪原入口
// - state.yetiFreed = true：雪原 Boss 變做 Yeti（src/bosses.js swapTundraRig）；Mammoth 永遠結冰卡喺崖壁（WALL）；
//   🐋 Humpyeti（Legendary）開始喺雪原出（animals.js needsYeti）；王座符號長期發光
// - 🦣 雪原右邊崖壁：結冰嘅巨型 King Mammoth；✨ 七彩光點（wisps）周圍飄
// 用法（main.js）：createYetiQuest({ scene, camera, play, popup, announce, placePlayer, flash, hideBoss })
//   .interaction(pos)、.update(dt, time, pos)；測試 game.yeti.*

import * as THREE from 'three';
import { state, save } from './state.js';
import { TUNDRA_RECT, TUNDRA_ARRIVE, KINGDOM_Y, addCollider, colliders, bakeStatic } from './world.js';
import { YETI_CAVE as C } from './yetiShape.js';
import { buildYetiModel, buildIcroheModel } from './yetiModels.js';
import { buildIceMammothRig } from './tundraBoss.js';
import { buildKid } from './snowballFight.js';
import { playMovie, once, shake as movieShake } from './movie.js';
import { createTalk } from './speechBubble.js';
import { glowTexture } from './winterModels.js';
import { makeLabel } from './signs.js';

export const YETI_HITS = 6;
const KY = KINGDOM_Y;
const R = TUNDRA_RECT;
const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const span = (t, a, b) => clamp01((t - a) / (b - a)); // t 喺 a → b 之間 = 0 → 1
const bump = (t, a, b) => Math.sin(span(t, a, b) * PI); // 0 → 1 → 0
// 地方
const FALL = { x: -24, z: R.minZ + 5 }; // 瀑布腳個冰窿（行入去）
const THRONE = { x: 0, z: R.minZ + 12 };
const BOSS_HOME = { x: 0, z: R.minZ + 18 };
const ICROHE = { x: 9, z: R.maxZ - 26 };
const CAVE_ARRIVE = { x: C.x, z: C.z + 13 };
const CAVE_EXIT = { x: C.x, z: C.z + 16.5 };
const BLOCK = { x: C.x, z: C.z - 7 };
// 🦣 Mammoth 俾 Yeti 掟入去、結冰卡住嘅位（王座右邊後面崖壁）
const WALL = { x: 19, y: KY + 5.6, z: R.minZ + 9 }; // Mammoth 個 root（腳）；背脊貼住崖面（z ≈ minZ）
const WALL_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2 - 0.12, PI, 0.32, 'YXZ')); // 背脊撞落崖、頭向上、少少側
const CAVE_YETI_SCALE = 1.3;
const FIGHT_YETI_SCALE = 1.8;
const MAM_SCALE = 2.4;

const iceGlass = () => new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x1565c0, emissiveIntensity: 0.3, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false });
const iceRock = (c = 0x9fc9ea) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.05, flatShading: true });
const glow = (c, k = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
function mesh(parent, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}
// 魔法符號（藍色發光字，sprite）
const RUNES = ['ᚠ', 'ᛉ', '✶', '£', 'ᛟ', 'ᚹ', 'ᛞ', 'ᛃ', '☽', 'ᛝ'];
function runeSprite(ch) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.shadowColor = '#00b0ff';
  x.shadowBlur = 22;
  x.font = 'bold 84px serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineWidth = 8;
  x.strokeStyle = '#0d47a1';
  x.strokeText(ch, 64, 68);
  x.fillStyle = '#4fc3f7';
  x.fillText(ch, 64, 68);
  x.fillText(ch, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); // 唔用 additive：雪地白色背景會睇唔到
}
// 光柱：上面光、下面淡（垂直漸變）
let shaftTex = null;
function shaftMaterial(color = 0xbfe9ff, opacity = 0.22) {
  if (!shaftTex) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 4, 64);
    shaftTex = new THREE.CanvasTexture(c);
  }
  return new THREE.MeshBasicMaterial({ color, map: shaftTex, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
}

// 一條鐵鏈（from → to，中間吊低少少）
const chainM = new THREE.MeshStandardMaterial({ color: 0x5f7380, metalness: 0.85, roughness: 0.3 });
const linkGeo = new THREE.TorusGeometry(0.32, 0.1, 6, 12);
function chain(parent, from, to, sag = 1.4, upto = 1) {
  const g = new THREE.Group();
  parent.add(g);
  const n = Math.round(from.distanceTo(to) / 0.5);
  const yaw = Math.atan2(to.x - from.x, to.z - from.z);
  for (let i = 0; i < n * upto; i++) {
    const p = from.clone().lerp(to, i / n);
    p.y -= Math.sin((i / n) * PI) * sag;
    const link = mesh(g, linkGeo, chainM, p.x, p.y, p.z);
    link.rotation.set(0, yaw + PI / 2, i % 2 ? PI / 2 : 0, 'YXZ');
    link.scale.set(1, 1, 1.4);
  }
  return g;
}

export function createYetiQuest(ctx) {
  const { scene, camera, play = () => {}, popup = () => {}, announce = () => {} } = ctx;
  const live = new THREE.Group();
  scene.add(live);

  // ================= 🌊 瀑布腳個冰窿 =================
  {
    const g = new THREE.Group();
    g.position.set(FALL.x, KY, FALL.z - 0.1); // 冰柱前面（冰柱去到 z ≈ minZ + 4.2）
    live.add(g);
    const hole = mesh(g, new THREE.CircleGeometry(2.1, 24, 0, PI), new THREE.MeshBasicMaterial({ color: 0x020814 }), 0, 0, 0.05);
    hole.scale.set(1, 1.6, 1);
    const rim = mesh(g, new THREE.TorusGeometry(2.15, 0.22, 8, 24, PI), glow(0x40c4ff, 1.2), 0, 0, 0.1);
    rim.scale.set(1, 1.6, 1);
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * PI;
      mesh(g, new THREE.IcosahedronGeometry(0.5 + (i % 3) * 0.2, 0), iceRock(), Math.cos(a) * 2.4, Math.sin(a) * 3.4, 0.2);
    }
  }

  // ================= 🧊 地底冰洞（Issue #38 重做：「THE ROOM IN THE WATER FALL LOOK GOOD」）=================
  // 行得嘅範圍：圓形 r ≈ 18.5（world.js）；北面（-z）牆有個大缺口 → 後面一個高高嘅結冰瀑布（行唔到，睇嘅）
  const cave = new THREE.Group();
  cave.position.set(C.x, 0, C.z);
  live.add(cave);
  const caveLive = { shafts: [], mist: [], drips: null, dripSeed: [], crystals: [] };
  let frozen = null; // { block, chains, hits }
  const blockCollider = { x: BLOCK.x, z: BLOCK.z, r: 4.2 };
  const BX = BLOCK.x - C.x;
  const BZ = BLOCK.z - C.z;
  const ANCHORS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => V(sx * 13.5, 0, BZ + sz * 6.5)); // 4 支鎖鏈石柱
  {
    const rand = seeded(38);
    const st = new THREE.Group(); // 唔郁嘅嘢：焊埋（bakeStatic）
    const DOME_R = 31;
    const domeY = (r) => 0.72 * Math.sqrt(Math.max(0, DOME_R * DOME_R - r * r));
    const rockA = iceRock(0x2f4a6b);
    const rockB = iceRock(0x3f6189);
    const iceA = iceRock(0x9fd4f7);
    const iceB = iceRock(0xd6efff);
    const cryA = glow(0x40c4ff, 1.5);
    const cryB = glow(0x7c9bff, 1.3);
    const cryC = glow(0xb388ff, 1.2);
    caveLive.crystals.push(cryA, cryB, cryC);
    // 地：光滑嘅深藍冰（反光）+ 邊位雪堆
    const floor = mesh(cave, new THREE.CircleGeometry(DOME_R, 56), new THREE.MeshStandardMaterial({ color: 0x1b3a5c, roughness: 0.12, metalness: 0.45, emissive: 0x0b2a4a, emissiveIntensity: 0.45 }), 0, 0.02, 0);
    floor.rotation.x = -PI / 2;
    floor.receiveShadow = true;
    for (let i = 0; i < 40; i++) {
      const a = rand() * PI * 2;
      const r = 18.8 + rand() * 3;
      const d = mesh(st, new THREE.IcosahedronGeometry(1, 1), iceRock(0xe9f4ff), Math.cos(a) * r, 0.05, Math.sin(a) * r);
      d.scale.set(1.4 + rand() * 1.6, 0.35 + rand() * 0.4, 1.2 + rand() * 1.4);
      d.rotation.y = rand() * 3;
    }
    // 地下發光裂紋：由石台向四圍散開
    for (let i = 0; i < 14; i++) {
      let a = (i / 14) * PI * 2 + rand() * 0.2;
      let x = BX + Math.cos(a) * 4.5;
      let z = BZ + Math.sin(a) * 4.5;
      for (let k = 0; k < 4; k++) {
        const len = 1.6 + rand() * 2.2;
        a += (rand() - 0.5) * 0.7;
        const nx = x + Math.cos(a) * len;
        const nz = z + Math.sin(a) * len;
        if (Math.hypot(nx, nz) > 18) break;
        const c = mesh(st, new THREE.BoxGeometry(0.09, 0.03, len), cryA, (x + nx) / 2, 0.04, (z + nz) / 2);
        c.rotation.y = Math.atan2(nx - x, nz - z);
        x = nx;
        z = nz;
      }
    }
    // 牆：一圈高低唔同嘅深色冰岩 + 冰面（北面留缺口俾結冰瀑布）
    const NORTH = -PI / 2;
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * PI * 2;
      const da = Math.atan2(Math.sin(a - NORTH), Math.cos(a - NORTH));
      if (Math.abs(da) < 0.36) continue; // 缺口
      if (Math.abs(Math.atan2(Math.sin(a - PI / 2), Math.cos(a - PI / 2))) < 0.2) continue; // 南面出口
      const r = 21.5 + rand() * 2.5;
      const h = domeY(r) * (0.7 + rand() * 0.35);
      const m = mesh(st, new THREE.CylinderGeometry(1.6 + rand(), 2.8 + rand() * 1.4, h, 5 + Math.floor(rand() * 3)), i % 3 ? rockA : rockB, Math.cos(a) * r, h / 2, Math.sin(a) * r);
      m.rotation.y = rand() * 3;
      // 冰面（向內）
      const f = mesh(st, new THREE.BoxGeometry(2.2, h * (0.4 + rand() * 0.4), 0.6), rand() < 0.5 ? iceA : iceB, Math.cos(a) * (r - 2.2), h * 0.3, Math.sin(a) * (r - 2.2));
      f.rotation.y = -a + PI / 2;
      f.rotation.x = (rand() - 0.5) * 0.3;
    }
    // 圓頂（深色）+ 吊冰柱（尖發光）
    const dome = mesh(cave, new THREE.SphereGeometry(DOME_R, 40, 18, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: 0x0b1a2c, side: THREE.BackSide, roughness: 0.9 }), 0, 0, 0);
    dome.scale.y = 0.72;
    for (let i = 0; i < 70; i++) {
      const a = rand() * PI * 2;
      const r = 2 + rand() * 20;
      const len = 1.5 + rand() * 3.5;
      const y = domeY(r) - 0.3;
      const ic = mesh(st, new THREE.ConeGeometry(0.25 + rand() * 0.35, len, 5), i % 4 ? iceB : iceA, Math.cos(a) * r, y - len / 2, Math.sin(a) * r);
      ic.rotation.x = PI;
      if (i % 3 === 0) mesh(st, new THREE.OctahedronGeometry(0.16), cryA, Math.cos(a) * r, y - len - 0.05, Math.sin(a) * r);
    }
    // 發光水晶叢（牆腳）
    const cluster = (x, z, s, m1, m2) => {
      for (let k = 0; k < 5; k++) {
        const c = mesh(st, new THREE.ConeGeometry(0.35 * s, (1.6 + k * 0.6) * s, 6), k % 2 ? m1 : m2, x + (k - 2) * 0.42 * s, (0.8 + k * 0.3) * s, z + (k % 2) * 0.35 * s);
        c.rotation.z = (k - 2) * 0.28;
        c.rotation.x = (rand() - 0.5) * 0.4;
      }
    };
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * PI * 2 + 0.17;
      const da = Math.atan2(Math.sin(a - NORTH), Math.cos(a - NORTH));
      if (Math.abs(da) < 0.3 || Math.abs(Math.atan2(Math.sin(a - PI / 2), Math.cos(a - PI / 2))) < 0.3) continue;
      cluster(Math.cos(a) * 19.6, Math.sin(a) * 19.6, 0.9 + rand() * 0.8, i % 3 === 2 ? cryC : cryA, i % 2 ? cryB : cryA);
    }
    // 北面：結冰瀑布（洞入面）+ 冰潭
    const FZ = -27;
    mesh(st, new THREE.BoxGeometry(22, 26, 3), rockA, 0, 13, FZ - 3);
    for (const s of [-1, 1]) {
      const w = mesh(st, new THREE.BoxGeometry(4, 24, 9), rockB, s * 10, 12, FZ + 1);
      w.rotation.y = s * 0.25;
    }
    for (let i = 0; i < 18; i++) {
      const x = -8 + (i + 0.5) * (16 / 18);
      const edge = Math.abs(i - 8.5) / 9;
      const h = 21 - edge * 6 + rand() * 2;
      const strip = mesh(st, new THREE.BoxGeometry(16 / 18 + 0.1, h, 0.8 + (1 - edge) * 1.4 + rand() * 0.4), i % 3 ? iceA : iceB, x, h / 2, FZ + (1 - edge) * 0.6);
      strip.rotation.z = (rand() - 0.5) * 0.04;
      const tip = mesh(st, new THREE.ConeGeometry(0.4, 1.5, 5), iceB, x, h + 0.2, FZ + 0.5);
      tip.rotation.x = 0;
    }
    // 瀑布入面發光（一條條光帶，會閃）
    for (let i = 0; i < 6; i++) {
      const band = mesh(cave, new THREE.BoxGeometry(0.35, 16 + rand() * 4, 0.1), cryA, -6 + i * 2.4 + rand() * 0.6, 9, FZ + 2.2);
      caveLive.crystals.push(band.material);
    }
    const pool = mesh(st, new THREE.CylinderGeometry(7, 7.5, 0.4, 28), new THREE.MeshStandardMaterial({ color: 0x8fd8ff, emissive: 0x29a8ff, emissiveIntensity: 0.9, roughness: 0.05, metalness: 0.2 }), 0, 0.2, FZ + 4.5);
    pool.scale.z = 0.55;
    for (let i = 0; i < 9; i++) mesh(st, new THREE.IcosahedronGeometry(0.6 + rand() * 0.8, 0), iceB, -7 + rand() * 14, 0.4, FZ + 6.5 + rand() * 1.2);
    // 瀑布滴落嘅閃粉
    const DN = 80;
    const dPos = new Float32Array(DN * 3);
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const drips = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xcff3ff, size: 0.35, map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    drips.frustumCulled = false;
    cave.add(drips);
    for (let i = 0; i < DN; i++) caveLive.dripSeed.push({ x: -7.5 + rand() * 15, z: FZ + 1.6 + rand() * 1.2, s: 0.6 + rand() * 0.8, p: rand() });
    caveLive.drips = { dPos, dGeo };

    // 鎖鏈石柱（4 支）+ 鐵環 + 發光符文
    for (const a of ANCHORS) {
      mesh(st, new THREE.CylinderGeometry(1.3, 1.7, 9, 6), rockB, a.x, 4.5, a.z);
      mesh(st, new THREE.CylinderGeometry(1.55, 1.55, 0.5, 6), iceB, a.x, 9.1, a.z);
      mesh(st, new THREE.BoxGeometry(1.4, 1.4, 1.4), cryA, a.x, 6.2, a.z).rotation.set(0.3, 0.6, PI / 4);
      const ring = mesh(st, new THREE.TorusGeometry(0.6, 0.16, 6, 14), chainM, a.x - Math.sign(a.x) * 1.4, 7.5, a.z);
      ring.rotation.y = PI / 2;
      addCollider(C.x + a.x, C.z + a.z, 1.8);
    }
    // 符文石台（冰封 Yeti 企喺上面）
    mesh(st, new THREE.CylinderGeometry(5.2, 5.8, 0.6, 8), rockB, BX, 0.3, BZ);
    mesh(st, new THREE.CylinderGeometry(4.6, 4.6, 0.12, 8), cryB, BX, 0.62, BZ);
    const runeRingC = mesh(cave, new THREE.RingGeometry(6.4, 6.8, 48), new THREE.MeshBasicMaterial({ color: 0x40c4ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }), BX, 0.05, BZ);
    runeRingC.rotation.x = -PI / 2;
    caveLive.runeRing = runeRingC;
    caveLive.runes = RUNES.slice(0, 8).map((ch, i) => {
      const sp = runeSprite(ch);
      sp.scale.setScalar(1.2);
      sp.userData.a = (i / 8) * PI * 2;
      cave.add(sp);
      return sp;
    });

    // 出口（南面）：冰梯向上 + 石拱 + 頂上白光（外面）
    for (let k = 0; k < 7; k++) {
      mesh(st, new THREE.BoxGeometry(5, 0.45, 1.0), k % 2 ? iceB : iceA, 0, 0.22 + k * 0.45, 17 + k * 0.95);
      for (const s of [-1, 1]) mesh(st, new THREE.BoxGeometry(0.3, 0.2, 0.3), cryA, s * 2.2, 0.55 + k * 0.45, 17 + k * 0.95);
    }
    for (const s of [-1, 1]) {
      mesh(st, new THREE.BoxGeometry(2.2, 11, 8), rockA, s * 3.7, 5.5, 20);
      cluster(s * 3, 18, 0.7, cryA, cryB);
    }
    mesh(st, new THREE.BoxGeometry(9.6, 2.4, 8), rockA, 0, 10.4, 20);
    for (let k = 0; k < 7; k++) mesh(st, new THREE.ConeGeometry(0.22, 0.9 + (k % 3) * 0.5, 5), iceB, -2.4 + k * 0.8, 8.8, 16.2).rotation.x = PI;
    mesh(cave, new THREE.PlaneGeometry(5, 7), new THREE.MeshBasicMaterial({ color: 0xeaf6ff }), 0, 6.2, 23.8).rotation.y = PI;
    const exitGlow = mesh(cave, new THREE.PlaneGeometry(4.8, 9), shaftMaterial(0xe1f5fe, 0.5), 0, 4.5, 22);
    exitGlow.rotation.y = PI;
    const exitSign = makeLabel([{ text: '⬆️ EXIT', color: '#b3e5fc' }, { text: 'Press E on the stairs', color: '#ffffff' }], 1.1);
    exitSign.position.set(0, 7.6, 16.6);
    cave.add(exitSign);

    st.updateMatrixWorld(true);
    bakeStatic(st, cave);

    // 天花裂縫：光柱 + 落緊嘅塵
    for (const [x, z, r] of [[-9, 5, 2.2], [8, -4, 1.8], [BX, BZ, 2.6], [0, -22, 2.4]]) {
      const top = domeY(Math.hypot(x, z));
      mesh(cave, new THREE.CircleGeometry(r * 0.7, 10), new THREE.MeshBasicMaterial({ color: 0xe1f5fe }), x, top - 0.05, z).rotation.x = PI / 2;
      const shaft = mesh(cave, new THREE.CylinderGeometry(r * 0.6, r * 1.6, top, 18, 1, true), shaftMaterial(), x, top / 2, z);
      caveLive.shafts.push(shaft);
      const spot = mesh(cave, new THREE.CircleGeometry(r * 1.7, 24), new THREE.MeshBasicMaterial({ color: 0x80d8ff, map: glowTexture(), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }), x, 0.06, z);
      spot.rotation.x = -PI / 2;
    }
    // 低霧（大塊軟白，慢慢飄）
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xcfe8ff, transparent: true, opacity: 0.16, depthWrite: false }));
      sp.scale.set(14, 3.5, 1);
      sp.userData = { a: rand() * PI * 2, r: 6 + rand() * 11, s: 0.03 + rand() * 0.05 };
      sp.position.y = 0.9;
      cave.add(sp);
      caveLive.mist.push(sp);
    }
    // 燈
    const light = new THREE.PointLight(0x64b5f6, 70, 50, 1.5);
    light.position.set(0, 12, 0);
    cave.add(light);
    const fallLight = new THREE.PointLight(0x40c4ff, 40, 30, 1.6);
    fallLight.position.set(0, 6, -20);
    cave.add(fallLight);
    const exitLight = new THREE.PointLight(0xfff3e0, 25, 18, 1.8);
    exitLight.position.set(0, 4, 18);
    cave.add(exitLight);
  }
  // 冰封 Yeti + 鐵鏈
  const yeti = buildYetiModel();
  const yRig = yeti.userData.rig;
  live.add(yeti);
  function buildFrozen() {
    const g = new THREE.Group();
    g.position.set(BX, 0.6, BZ);
    cave.add(g);
    const block = mesh(g, new THREE.BoxGeometry(8.2, 10.6, 7.2), iceGlass(), 0, 5.3, 0);
    // 凹凸冰塊（頂、角、底）
    const chunkM = iceGlass();
    chunkM.opacity = 0.55;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2;
      const y = i % 2 ? 10.4 : 0.6 + (i % 3) * 0.4;
      const c = mesh(g, new THREE.IcosahedronGeometry(1.1 + (i % 3) * 0.5, 0), chunkM, Math.cos(a) * 3.6, y, Math.sin(a) * 2.9);
      c.rotation.set(i, i * 2, 0);
    }
    for (let i = 0; i < 8; i++) {
      const s = mesh(g, new THREE.ConeGeometry(0.45, 2.5 + (i % 3), 5), iceRock(0xd6efff), (i - 3.5) * 0.9, 11 + (i % 2) * 0.5, (i % 2 ? -1 : 1) * 1.2);
      s.rotation.z = (i - 3.5) * 0.12;
    }
    const chains = ANCHORS.map((a, i) => {
      const from = V(BX + Math.sign(a.x) * 3.8, i < 2 ? 8 : 3.5, BZ + Math.sign(a.z - BZ) * 3.1);
      const to = V(a.x - Math.sign(a.x) * 1.4, 7.5, a.z);
      return chain(cave, from, to, 1.6);
    });
    return { block: g, ice: block, chains, hits: 0 };
  }
  function brokenCave() {
    // 放咗之後：碎冰 + 斷鏈吊喺柱度
    for (let i = 0; i < 16; i++) {
      const c = mesh(cave, new THREE.IcosahedronGeometry(0.5 + (i % 3) * 0.4, 0), iceGlass(), BX + Math.cos(i * 1.7) * (2 + (i % 4)), 0.9, BZ + Math.sin(i * 1.7) * (2 + (i % 4)));
      c.rotation.set(i, i, 0);
    }
    for (const a of ANCHORS) {
      const to = V(a.x - Math.sign(a.x) * 1.4, 7.5, a.z);
      chain(cave, to, V(to.x - Math.sign(a.x) * 0.3, 1.0, to.z), 0, 1); // 斷咗、直直吊落嚟
    }
  }

  // 🦣 電影用嘅 Mammoth（holder 擺位／轉身；mam.g 自己仰起前腳）+ 你（細路公仔）+ 傳送門
  const mam = buildIceMammothRig();
  mam.g.scale.setScalar(MAM_SCALE);
  const mamH = new THREE.Group();
  mamH.add(mam.g);
  mamH.visible = false;
  live.add(mamH);
  const kid = buildKid(0x33691e, Math.random);
  kid.g.visible = false;
  live.add(kid.g);
  const portal = new THREE.Group();
  const pRing = mesh(portal, new THREE.TorusGeometry(2.4, 0.25, 10, 40), glow(0x40c4ff, 2.2), 0, 2.6, 0);
  mesh(portal, new THREE.CircleGeometry(2.3, 32), new THREE.MeshBasicMaterial({ color: 0x80d8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), 0, 2.6, 0);
  portal.visible = false;
  live.add(portal);
  // 王座嘅魔法符號
  const runes = RUNES.concat(RUNES).map((ch, i) => {
    const sp = runeSprite(ch);
    sp.scale.setScalar(2.2);
    sp.userData.a = (i / (RUNES.length * 2)) * PI * 2;
    sp.userData.h = 3 + (i % 5) * 1.4;
    sp.visible = false;
    live.add(sp);
    return sp;
  });
  const runeRing = mesh(live, new THREE.RingGeometry(6.5, 7.2, 48), new THREE.MeshBasicMaterial({ color: 0x1e88e5, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }), THRONE.x, KY + 1.3, THRONE.z - 2);
  runeRing.rotation.x = -PI / 2;
  runeRing.visible = false;

  // ================= 🦣❄️ 結冰卡喺崖壁嘅 Mammoth（打完之後永遠喺度）=================
  const wall = new THREE.Group();
  wall.visible = false;
  live.add(wall);
  const wallIce = new THREE.Group(); // 短片入面由 0 變大（結冰）
  wallIce.position.set(WALL.x, WALL.y + 1, WALL.z - 4.5); // 包住 Mammoth 個身（佢打直咗：身喺 root 後面）
  live.add(wallIce);
  wallIce.visible = false;
  let wallMam = null;
  let wallCollider = false;
  {
    wallMam = buildIceMammothRig();
    wallMam.g.scale.setScalar(MAM_SCALE);
    wallMam.g.position.set(WALL.x, WALL.y, WALL.z);
    wallMam.g.quaternion.copy(WALL_Q);
    // 撞到攤開：四隻腳向外、個頭仰後、鼻垂低
    wallMam.legs.forEach((l, i) => (l.rotation.set(0.5, 0, (i ? -1 : 1) * 0.5)));
    wallMam.arms.forEach((l, i) => (l.rotation.set(-0.6, 0, (i ? -1 : 1) * 0.55)));
    wallMam.head.rotation.x = -0.35;
    wallMam.g.userData.extra?.(0.5);
    wall.add(wallMam.g);
    // 冰：一大嚿透明冰包住 + 向外刺出嚟嘅冰刺 + 地下一堆碎石同雪
    const rand = seeded(7);
    const iceM = iceGlass();
    iceM.opacity = 0.5;
    iceM.emissiveIntensity = 0.45;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * PI * 2;
      const m = mesh(wallIce, new THREE.IcosahedronGeometry(3.6 + rand() * 2.2, 0), iceM, Math.cos(a) * 3.4, Math.sin(a) * 4.6, -2 + rand() * 3.2);
      m.scale.set(1, 1.15, 0.85);
      m.rotation.set(i, i * 2, 0);
    }
    const spikeM = iceRock(0xd6efff);
    spikeM.emissive = new THREE.Color(0x29b6f6);
    spikeM.emissiveIntensity = 0.5;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * PI * 2 + rand() * 0.2;
      const len = 3 + rand() * 4;
      const sp = mesh(wallIce, new THREE.ConeGeometry(0.6 + rand() * 0.5, len, 5), spikeM, Math.cos(a) * (6.2 + len / 2), Math.sin(a) * (7 + len / 2), -3.5 + rand() * 1.5);
      sp.rotation.z = a - PI / 2;
    }
    // 撞到裂開嘅崖（深色裂紋）
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      const len = 4 + rand() * 5;
      const c = mesh(wall, new THREE.BoxGeometry(0.35, len, 0.3), new THREE.MeshStandardMaterial({ color: 0x0d1b2a, emissive: 0x0d47a1, emissiveIntensity: 0.6 }), WALL.x + Math.cos(a) * (7 + len / 2), WALL.y + 1 + Math.sin(a) * (7 + len / 2), R.minZ + 0.6);
      c.rotation.z = a - PI / 2;
    }
    const stoneM = iceRock(0x55657a);
    for (let i = 0; i < 12; i++) {
      const r = mesh(wall, new THREE.DodecahedronGeometry(0.6 + rand() * 1.1, 0), i % 3 ? stoneM : iceRock(0xf2f7fd), WALL.x - 6 + rand() * 12, KY + 0.4, WALL.z + 1 + rand() * 6);
      r.rotation.set(rand() * 3, rand() * 3, 0);
    }
  }
  function placeAfter() {
    // 放咗之後：冰洞空咗（碎冰 + 斷鏈）；Yeti 做咗雪原 Boss（bosses.js），呢隻電影用嘅 Yeti 收埋；Mammoth 結冰卡喺崖；符號長期發光
    yeti.visible = false;
    runes.forEach((r) => (r.visible = true));
    runeRing.visible = true;
    wall.visible = true;
    wallIce.visible = true;
    wallIce.scale.setScalar(1);
    const i = colliders.indexOf(blockCollider);
    if (i >= 0) colliders.splice(i, 1);
    if (!wallCollider) (addCollider(WALL.x, WALL.z - 2, 6), (wallCollider = true));
  }
  if (state.yetiFreed) {
    placeAfter();
    brokenCave();
  } else {
    frozen = buildFrozen();
    yeti.position.set(BLOCK.x, 0.6, BLOCK.z);
    yeti.scale.setScalar(CAVE_YETI_SCALE);
    yeti.rotation.y = PI; // 望住入口（+z）
    colliders.push(blockCollider);
  }

  // ================= 🦣 結冰 King Mammoth（右邊崖壁）=================
  {
    const king = buildIceMammothRig();
    king.g.scale.setScalar(6);
    king.g.position.set(R.maxX - 1, KY - 3, R.minZ + 92);
    king.g.rotation.y = PI / 2 + 0.25; // 半個身喺崖入面，望住雪原（-x）
    king.g.rotation.z = 0.08;
    live.add(king.g);
    king.head.rotation.x = -0.25;
    // 冰包住（一塊塊透明冰）
    for (let i = 0; i < 9; i++) {
      const m = mesh(live, new THREE.IcosahedronGeometry(5 + (i % 3) * 1.5, 0), iceGlass(), R.maxX - 6 + (i % 2) * 2, KY + 3 + (i % 3) * 5, R.minZ + 78 + i * 3.6);
      m.scale.set(0.8, 1.2, 1);
      m.rotation.set(i, i * 2, 0);
    }
    // 金冠
    const crown = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc107, metalness: 0.8, roughness: 0.25, emissive: 0x6d4300, emissiveIntensity: 0.4 });
    crown.add(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.4, 1.2, 10, 1, true), gold));
    for (let k = 0; k < 8; k++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 4), gold);
      sp.position.set(Math.cos((k / 8) * PI * 2) * 2.5, 1.2, Math.sin((k / 8) * PI * 2) * 2.5);
      crown.add(sp);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glow(k % 2 ? 0x40c4ff : 0xff4081, 1.6));
      gem.position.set(Math.cos((k / 8) * PI * 2) * 2.62, 0.1, Math.sin((k / 8) * PI * 2) * 2.62);
      crown.add(gem);
    }
    live.updateMatrixWorld(true);
    const hb = new THREE.Box3().setFromObject(king.head);
    crown.position.set((hb.min.x + hb.max.x) / 2, hb.max.y + 0.2, (hb.min.z + hb.max.z) / 2);
    live.add(crown);
  }

  // ================= ✨ 七彩光點（wisps）=================
  const WN = 90;
  const wPos = new Float32Array(WN * 3);
  const wCol = new Float32Array(WN * 3);
  const wSeed = [];
  const palette = [0x40c4ff, 0x69f0ae, 0xff80ab, 0xb388ff, 0xffd54f, 0x18ffff];
  for (let i = 0; i < WN; i++) {
    const c = new THREE.Color(palette[i % palette.length]);
    wCol.set([c.r, c.g, c.b], i * 3);
    wSeed.push({ x: R.minX + 6 + Math.random() * (R.maxX - R.minX - 12), z: R.minZ + 6 + Math.random() * (R.maxZ - R.minZ - 12), y: 1.5 + Math.random() * 8, p: Math.random() * 10, s: 0.4 + Math.random() * 0.8 });
  }
  const wGeo = new THREE.BufferGeometry();
  wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
  wGeo.setAttribute('color', new THREE.BufferAttribute(wCol, 3));
  const wisps = new THREE.Points(wGeo, new THREE.PointsMaterial({ size: 0.9, map: glowTexture?.() || null, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  wisps.frustumCulled = false;
  live.add(wisps);

  // ================= 🧊 Icrohe =================
  const ic = buildIcroheModel();
  ic.position.set(ICROHE.x, KY, ICROHE.z);
  ic.rotation.y = PI * 0.85; // 望住入口嗰邊
  live.add(ic);
  addCollider(ICROHE.x, ICROHE.z, 0.7);
  const icHead = V(ICROHE.x, KY + 3.1, ICROHE.z);
  const talk = createTalk({ scene, play, anchor: () => icHead, blip: 'blip' });
  const LINES = () =>
    state.yetiFreed
      ? ['You freed the Yeti! I saw it all from here! It threw the Ice Mammoth right into the cliff!', 'Now the YETI guards the throne... be careful if you borrow its animals!', 'And a strange creature swims through the snow... the 🐋 HUMPYETI! Half whale, half yeti.', 'It is Legendary, so keep your eyes open. Stay warm, ranger!']
      : [
        "Brrr... hello, ranger. I'm Icrohe, an ice traveller. I have walked this tundra for 100 winters.",
        'Psst... see the cracked ice wall on the LEFT? Push the loose ice block and follow the tunnel...',
        'At the end there is an ancient altar that can FUSE two legends into one! 🧬',
        'And listen... the HUGE waterfall at the back. Something big is sleeping under it.',
        'Follow the water down... and be brave. Good luck!',
      ];

  // ================= 💥 打交特效：碎冰／雪、震波圈 =================
  const fxGroup = new THREE.Group();
  live.add(fxGroup);
  const debris = [];
  const dIce = new THREE.MeshStandardMaterial({ color: 0xd6efff, emissive: 0x40b4ff, emissiveIntensity: 0.5, roughness: 0.1, flatShading: true });
  const dSnow = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const dGeo = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 70; i++) {
    const m = new THREE.Mesh(dGeo, i % 3 ? dSnow : dIce);
    m.visible = false;
    fxGroup.add(m);
    debris.push({ m, v: V(0, 0, 0), life: 0, floor: 0 });
  }
  let dNext = 0;
  function burst(p, n = 14, speed = 9, size = 0.5, floor = KY) {
    for (let i = 0; i < n; i++) {
      const d = debris[dNext++ % debris.length];
      d.m.visible = true;
      d.m.position.copy(p);
      d.m.scale.setScalar(size * (0.4 + Math.random()));
      const a = Math.random() * PI * 2;
      const up = 0.4 + Math.random();
      d.v.set(Math.cos(a) * speed * Math.random(), up * speed, Math.sin(a) * speed * Math.random());
      d.life = 1.6 + Math.random();
      d.floor = floor;
    }
  }
  const waves = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 48), new THREE.MeshBasicMaterial({ color: 0x1e88e5, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -PI / 2;
    m.visible = false;
    fxGroup.add(m);
    return { m, age: 9, size: 10 };
  });
  let wNext = 0;
  function wave(p, size = 14) {
    const w = waves[wNext++ % waves.length];
    w.m.position.set(p.x, p.y + 0.15, p.z);
    w.age = 0;
    w.size = size;
    w.m.visible = true;
  }
  function updateFx(dt) {
    for (const d of debris) {
      if (!d.m.visible) continue;
      d.life -= dt;
      d.v.y -= 22 * dt;
      d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += dt * 5;
      d.m.rotation.y += dt * 4;
      if (d.m.position.y < d.floor) {
        d.m.position.y = d.floor;
        d.v.multiplyScalar(0.3);
        d.v.y = Math.abs(d.v.y);
      }
      if (d.life <= 0) d.m.visible = false;
    }
    for (const w of waves) {
      if (!w.m.visible) continue;
      w.age += dt;
      const k = w.age / 0.9;
      w.m.scale.setScalar(1 + k * w.size);
      w.m.material.opacity = 0.9 * (1 - k);
      if (k >= 1) w.m.visible = false;
    }
  }

  // ================= 撳 E =================
  function smash() {
    if (!frozen) return;
    frozen.hits += 1;
    play('hit');
    play('shard');
    movieShake(0.4);
    frozen.ice.material.opacity = 0.42 + frozen.hits * 0.06;
    frozen.ice.material.emissiveIntensity = 0.3 + frozen.hits * 0.15;
    burst(V(BLOCK.x, 3, BLOCK.z + 3.3), 6, 5, 0.25, 0.1);
    // 裂紋：加幾條白線
    for (let k = 0; k < 4; k++) {
      const l = mesh(frozen.ice, new THREE.BoxGeometry(0.08, 1.5 + Math.random() * 3, 0.02), new THREE.MeshBasicMaterial({ color: 0xffffff }), (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 8, 3.12);
      l.rotation.z = (Math.random() - 0.5) * 2;
    }
    if (frozen.hits < YETI_HITS) {
      popup(`🧊 CRACK! (${frozen.hits}/${YETI_HITS})`);
      return;
    }
    // 冰爆！
    play('boom');
    burst(V(BLOCK.x, 4, BLOCK.z), 30, 11, 0.6, 0.1);
    frozen.block.removeFromParent();
    frozen.chains.forEach((c) => c.removeFromParent());
    brokenCave();
    frozen = null;
    const i = colliders.indexOf(blockCollider);
    if (i >= 0) colliders.splice(i, 1);
    setTimeout(playFreeMovie, 600);
  }

  // ================= 🎬 短片：Yeti 大戰 Ice Mammoth（Issue #38）=================
  let movieOn = false;
  const mz = R.minZ;
  const P = {
    cave0: V(BLOCK.x, 0.6, BLOCK.z),
    kid0: V(C.x + 2.5, 0, C.z + 4),
    portalCave: V(C.x, 0, C.z + 12),
    out: V(-16, KY, mz + 60), // 雪原嗰邊出傳送門
    yWait: V(0, KY, mz + 46), // Yeti 企定等
    yHit: V(0, KY, mz + 43), // 撞埋一齊嗰度
    mHit: V(0, KY, mz + 34.5),
    yBack: V(0, KY, mz + 50), // 俾牙掃飛到
    yLift: V(0, KY, mz + 41),
    yWin: V(0, KY, mz + 31), // 打完：望住王座
    kidWatch: V(-11, KY, mz + 58),
    start: V(TUNDRA_ARRIVE.x, KY, TUNDRA_ARRIVE.z),
  };
  const face = (o, x, z) => (o.rotation.y = Math.atan2(-(x - o.position.x), -(z - o.position.z))); // 模型面向 -z
  const qTmp = new THREE.Quaternion();
  const qSpin = new THREE.Quaternion();
  const qHold = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI / 2, PI)); // 舉高：反轉、打橫
  function mamWalk(tt, run) {
    const sw = Math.sin(tt * (6 + run * 8)) * 0.55 * run;
    mam.legs[0].rotation.x = sw;
    mam.legs[1].rotation.x = -sw;
    mam.arms[0].rotation.x = -sw;
    mam.arms[1].rotation.x = sw;
  }
  let replayDone = null; // 🎬 Issue #39：控制面板重播（淨係放咗 Yeti 之後先得）
  function replayFreeMovie(done) {
    if (!state.yetiFreed || movieOn) return false;
    replayDone = done;
    playFreeMovie();
    return true;
  }
  function playFreeMovie() {
    movieOn = true;
    ctx.hideBoss?.(true);
    mamH.position.copy(V(BOSS_HOME.x, KY, BOSS_HOME.z));
    mamH.quaternion.identity();
    mamH.rotation.set(0, PI, 0); // 望住 +z（Yeti 由嗰邊嚟）
    mam.g.rotation.set(0, 0, 0);
    mamH.visible = true;
    kid.g.visible = true;
    yeti.visible = true;
    yeti.scale.setScalar(CAVE_YETI_SCALE);
    wall.visible = false;
    wallIce.visible = false;
    let flyFrom = null;
    let throwFrom = null;
    let throwQ = null;
    const mz2 = mz;
    playMovie(camera, {
      length: 35,
      className: 'cine',
      skipText: '⏭ Skip',
      shots: [
        // 1) 洞入面
        [0, 2.6, { p: V(C.x + 9, 3, C.z + 6), l: V(C.x, 5, BLOCK.z) }, { p: V(C.x + 6, 2.2, C.z + 1), l: V(C.x, 7, BLOCK.z) }],
        [2.6, 5, { p: V(C.x, 6.5, C.z + 19.5), l: V(C.x, 4, C.z + 2) }, { p: V(C.x + 1, 6, C.z + 18.5), l: V(C.x, 4, C.z + 8) }],
        // 2) 雪原：Mammoth 吼（由 Yeti 後面望過去）
        [5, 8.4, { p: V(-34, KY + 17, mz2 + 62), l: V(0, KY + 6, mz2 + 24) }, { p: V(-30, KY + 15, mz2 + 56), l: V(0, KY + 7, mz2 + 26) }],
        // 3) 衝埋嚟、撞埋一齊（側面）
        [8.4, 10.6, { p: V(28, KY + 7, mz2 + 44), l: V(0, KY + 5, mz2 + 38) }, { p: V(25, KY + 8, mz2 + 42), l: V(0, KY + 6, mz2 + 39) }],
        // 4) 左右拳（近啲）
        [10.6, 13, { p: V(17, KY + 9, mz2 + 47), l: V(0, KY + 8, mz2 + 39) }, { p: V(15, KY + 10, mz2 + 44), l: V(0, KY + 8, mz2 + 39) }],
        // 5) 牙掃、Yeti 飛後 + 捶心口
        [13, 15.5, { p: V(26, KY + 10, mz2 + 50), l: V(0, KY + 6, mz2 + 43) }, { p: V(24, KY + 9, mz2 + 52), l: V(0, KY + 7, mz2 + 46) }],
        // 6) Mammoth 踩地、Yeti 跳起砸地（高啲闊啲）
        [15.5, 18.5, { p: V(24, KY + 17, mz2 + 62), l: V(0, KY + 4, mz2 + 40) }, { p: V(18, KY + 15, mz2 + 58), l: V(0, KY + 4, mz2 + 40) }],
        // 7) 捉住、舉高、轉（低角度向上影）
        [18.5, 21.7, { p: V(-22, KY + 4, mz2 + 62), l: V(0, KY + 11, mz2 + 39) }, { p: V(-20, KY + 5, mz2 + 60), l: V(0, KY + 16, mz2 + 41) }],
        // 8) 掟！飛去崖壁 → 撞 → 結冰
        [21.7, 23.4, { p: V(-24, KY + 15, mz2 + 56), l: V(4, KY + 18, mz2 + 32) }, { p: V(-18, KY + 13, mz2 + 50), l: V(16, KY + 8, mz2 + 10) }],
        [23.4, 26.5, { p: V(33, KY + 9, mz2 + 33), l: V(WALL.x - 1, WALL.y + 1, WALL.z - 4) }, { p: V(30, KY + 8, mz2 + 28), l: V(WALL.x - 1, WALL.y + 1, WALL.z - 4) }],
        // 9) 王座魔法符號 + Yeti 勝利吼
        [26.5, 30, { p: V(-9, KY + 15, mz2 + 50), l: V(2, KY + 7, mz2 + 18) }, { p: V(-4, KY + 17, mz2 + 48), l: V(0, KY + 8, mz2 + 16) }],
        // 10) 拋你返入口
        [30, 35, { p: V(10, KY + 16, mz2 + 48), l: V(0, KY + 8, mz2 + 70) }, { p: V(6, KY + 22, mz2 + 84), l: V(0, KY + 2, R.maxZ - 20) }],
      ],
      captions: [
        [0.3, '🦍 The YETI is FREE! ROAAAR!'],
        [2.7, '🌀 A portal opens - you and the Yeti jump through it together.'],
        [5.2, '❄️ Back in the tundra... the ICE MAMMOTH guards its throne!'],
        [8.5, '🦣 The Mammoth CHARGES! The Yeti grabs its tusks!'],
        [10.7, '💥 POW! POW! Two huge punches!'],
        [13.1, '😵 SWOOSH - a tusk swipe sends the Yeti flying... but it gets right back up!'],
        [15.6, '🌊 STOMP! SMASH! The ground shakes!'],
        [18.6, '🦍 The Yeti lifts the Mammoth high into the air...'],
        [21.7, '🚀 ...and THROWS it into the cliff wall!'],
        [23.6, '🧊 CRACK! The Mammoth is frozen solid, stuck in the wall forever!'],
        [26.6, '✨ The throne glows with blue magic symbols. The Yeti is the new boss of the tundra!'],
        [30.1, '😱 "Thanks, little ranger!" - and the Yeti THROWS you back to the start!'],
      ],
      update(t, dt) {
        const tt = performance.now() / 1000;
        updateFx(dt);
        mam.g.userData.extra?.(tt);
        yRig.breathBoost = Math.max(0, yRig.breathBoost - dt * 1.5);
        // ---------- 1) 洞入面：吼 → 傳送門 → 行入去 ----------
        if (t < 5) {
          portal.visible = t > 2.3;
          portal.position.copy(P.portalCave);
          portal.rotation.y = 0;
          pRing.rotation.z = tt * 2;
          const k = ease(span(t, 2.7, 5));
          yeti.position.lerpVectors(P.cave0, P.portalCave, k * 0.85);
          yeti.position.y = 0.6 * (1 - k);
          yeti.rotation.y = PI;
          yeti.userData.animate(tt, k > 0 && k < 1 ? 1 : 0);
          if (t < 2.5) {
            yeti.userData.pose('roar', ease(span(t, 0.1, 0.6)) * (1 - span(t, 2.0, 2.5)));
            if (once('roar1')) (play('roar'), movieShake(0.6));
          }
          kid.g.position.lerpVectors(P.kid0, P.portalCave.clone().add(V(2.5, 0, -1)), k);
          kid.g.rotation.y = 0; // 細路公仔面向 +z
          kid.legs[0].rotation.x = Math.sin(tt * 10) * 0.6 * (k > 0 && k < 1 ? 1 : 0);
          kid.legs[1].rotation.x = -kid.legs[0].rotation.x;
          return;
        }
        if (once('toTundra')) {
          yeti.scale.setScalar(FIGHT_YETI_SCALE);
          kid.g.position.copy(P.kidWatch);
          play('portal');
        }
        portal.position.copy(P.out);
        portal.rotation.y = PI / 2;
        portal.visible = t < 8;
        pRing.rotation.z = tt * 2;
        if (t < 26.5) {
          kid.g.position.copy(P.kidWatch);
          face(kid.g, yeti.position.x, yeti.position.z);
          kid.g.rotation.y += PI; // 細路公仔面向 +z
          kid.arms?.forEach((a, i) => (a.rotation.x = -2.4 + Math.sin(tt * 9 + i * 2) * 0.5)); // 打氣
        }
        let yMove = 0;
        // ---------- 2) 出傳送門、Mammoth 吼 ----------
        if (t < 8.4) {
          const k = ease(span(t, 5.3, 8.0));
          yeti.position.lerpVectors(P.out, P.yWait, k);
          yMove = k > 0 && k < 1 ? 1 : 0;
          face(yeti, P.mHit.x, P.mHit.z);
          mamH.position.set(BOSS_HOME.x, KY, BOSS_HOME.z);
          // Mammoth 仰起前腳吼
          const rear = bump(t, 6.0, 8.0);
          mam.g.rotation.x = rear * 0.45;
          mam.head.rotation.x = rear * 0.5;
          mamWalk(tt, 0);
          if (t > 6.2 && once('mamRoar')) (play('roar'), movieShake(0.5));
          if (t > 7.6 && once('mamStomp0')) (play('slam'), movieShake(0.8), wave(V(BOSS_HOME.x, KY, BOSS_HOME.z + 3), 8));
          yeti.userData.animate(tt, yMove);
          return;
        }
        // ---------- 3) 衝！撞埋一齊推 ----------
        if (t < 10.6) {
          const kc = ease(span(t, 8.4, 9.6));
          const push = span(t, 9.6, 10.3);
          mamH.position.set(0, KY, lerp(BOSS_HOME.z, P.mHit.z, kc) + Math.sin(push * PI) * 2.2);
          mam.g.rotation.x = -0.12 * (1 - push);
          mam.head.rotation.x = -0.3 * kc;
          mamWalk(tt, kc < 1 ? 1 : 0.3);
          const ky = ease(span(t, 9.0, 9.6));
          yeti.position.lerpVectors(P.yWait, P.yHit, ky);
          yeti.position.z += Math.sin(push * PI) * 2.2; // 一齊俾推後
          face(yeti, 0, P.mHit.z);
          yeti.userData.animate(tt, ky > 0 && ky < 1 ? 1 : 0);
          yeti.userData.pose('grab', ease(span(t, 9.1, 9.6)));
          if (t > 8.5 && once('charge')) play('rumble');
          if (t > 9.6 && once('clash')) {
            play('boom');
            movieShake(1.3);
            burst(V(0, KY + 6, P.yHit.z - 3), 16, 8, 0.45);
            burst(V(0, KY + 0.3, P.yHit.z + 1), 14, 6, 0.6); // 腳底雪花
          }
          return;
        }
        // ---------- 4) 左右拳 ----------
        if (t < 13) {
          mamH.position.set(0, KY, P.mHit.z);
          yeti.position.copy(P.yHit);
          face(yeti, 0, P.mHit.z);
          yeti.userData.animate(tt, 0);
          const L = t < 11.8;
          const s = L ? -1 : 1;
          const a0 = L ? 10.6 : 11.8;
          const wind = ease(span(t, a0, a0 + 0.35));
          const hit = ease(span(t, a0 + 0.35, a0 + 0.5));
          const back = span(t, a0 + 0.8, a0 + 1.15);
          yeti.userData.pose('windup', wind * (1 - hit), s);
          yeti.userData.pose('punch', hit * (1 - back), s);
          if (t > a0 + 0.47 && once(`punch${s}`)) {
            play('hit');
            play('boom');
            movieShake(1.0);
            burst(V(s * -1.5, KY + 8, P.mHit.z + 5.5), 12, 7, 0.4);
          }
          const recoil = Math.max(0, 1 - (t - (a0 + 0.47)) * 2.2) * (t > a0 + 0.47 ? 1 : 0);
          mamH.rotation.set(0, PI + s * 0.38 * recoil, -s * 0.1 * recoil);
          mam.head.rotation.x = -0.1 + recoil * 0.3;
          mamWalk(tt, 0);
          return;
        }
        // ---------- 5) Mammoth 牙掃 → Yeti 飛後 → 起返身捶心口 ----------
        if (t < 15.5) {
          mamH.position.set(0, KY, P.mHit.z);
          const swipe = span(t, 13.1, 13.55);
          mamH.rotation.set(0, PI + lerp(-0.55, 0.7, ease(swipe)) * bump(t, 13.0, 14.3), 0);
          mam.head.rotation.x = 0.2 * bump(t, 13.0, 14.3);
          mamWalk(tt, 0);
          const fly = ease(span(t, 13.45, 14.1));
          yeti.position.lerpVectors(P.yHit, P.yBack, fly);
          yeti.position.y = KY + Math.sin(fly * PI) * 2.5;
          face(yeti, 0, P.mHit.z);
          yeti.userData.animate(tt, 0);
          yeti.userData.pose('hit', bump(t, 13.4, 14.6), 1);
          yeti.userData.pose('beat', ease(span(t, 14.4, 14.7)), 1, tt);
          if (t > 13.45 && once('swipe')) (play('swoosh'), play('hit'), movieShake(1.2), burst(V(0, KY + 7, P.yHit.z - 1), 14, 8, 0.45));
          if (t > 14.1 && once('land1')) (play('slam'), movieShake(0.8), burst(V(0, KY + 0.3, P.yBack.z), 16, 7, 0.6));
          if (t > 14.6 && once('beatRoar')) play('roar');
          return;
        }
        // ---------- 6) Mammoth 踩地震波 → Yeti 跳起雙拳砸地 ----------
        if (t < 18.5) {
          const rear = bump(t, 15.5, 16.45);
          mam.g.rotation.x = rear * 0.55;
          mam.head.rotation.x = rear * 0.5;
          const knock = ease(span(t, 17.6, 18.2));
          mamH.position.set(0, KY, P.mHit.z - knock * 3);
          mamH.rotation.set(0, PI, Math.sin(span(t, 17.6, 18.5) * PI * 3) * 0.12 * (1 - span(t, 17.6, 18.5)));
          mamWalk(tt, 0);
          if (t > 16.4 && once('stomp')) (play('slam'), play('rumble'), movieShake(1.3), wave(V(0, KY, P.mHit.z + 3), 14), burst(V(0, KY + 0.3, P.mHit.z + 3), 18, 8, 0.6));
          // Yeti：頂住震波（brace）→ 跳起 → 砸落地
          const jump = ease(span(t, 16.9, 17.6));
          yeti.position.lerpVectors(P.yBack, P.yHit, jump);
          yeti.position.y = KY + Math.sin(jump * PI) * 6;
          face(yeti, 0, P.mHit.z);
          yeti.userData.animate(tt, 0);
          yeti.userData.pose('brace', bump(t, 16.2, 16.95));
          yeti.userData.pose('raise', ease(span(t, 16.9, 17.2)) * (1 - span(t, 17.45, 17.6)));
          yeti.userData.pose('slam', ease(span(t, 17.45, 17.62)) * (1 - span(t, 18.1, 18.5)));
          if (t > 16.4 && t < 16.9) yeti.position.z += Math.sin(span(t, 16.4, 16.9) * PI) * 1.2;
          if (t > 17.62 && once('slam')) {
            play('superLand');
            play('boom');
            movieShake(1.8);
            wave(V(0, KY, P.yHit.z - 4), 20);
            burst(V(0, KY + 0.5, P.yHit.z - 4), 26, 11, 0.7);
          }
          return;
        }
        // ---------- 7) 捉住 Mammoth → 舉高 → 轉一圈 ----------
        if (t < 21.7) {
          const step = ease(span(t, 18.5, 19.2));
          yeti.position.lerpVectors(P.yHit, P.yLift, step);
          yeti.userData.animate(tt, step > 0 && step < 1 ? 1 : 0);
          const spin = ease(span(t, 20.4, 21.6));
          const wallDir = Math.atan2(-(WALL.x - P.yLift.x), -(WALL.z - P.yLift.z));
          yeti.rotation.y = lerp(0, wallDir + PI * 2, spin); // 由望住 Mammoth（-z）轉一圈到望住崖
          yeti.userData.pose('grab', ease(span(t, 18.9, 19.3)) * (1 - span(t, 19.5, 20)));
          yeti.userData.pose('lift', ease(span(t, 19.5, 20.2)));
          const lift = ease(span(t, 19.5, 20.2));
          const mz0 = P.mHit.z - 3;
          // 舉起：Mammoth 由地下 → Yeti 頭頂（反轉、打橫），之後跟住 Yeti 轉
          const above = V(yeti.position.x, KY + 21, yeti.position.z + 0.5); // 反轉咗：背脊（root 下面 ≈ 8.6 米）擱喺 Yeti 雙手上面
          mamH.position.set(lerp(0, above.x, lift), lerp(KY, above.y, lift), lerp(mz0, above.z, lift));
          qTmp.setFromEuler(new THREE.Euler(0, PI, 0));
          qSpin.setFromAxisAngle(V(0, 1, 0), yeti.rotation.y);
          mamH.quaternion.copy(qTmp).slerp(qSpin.multiply(qHold), lift);
          mam.g.rotation.x = 0;
          mamWalk(tt, lift > 0 ? 1.4 : 0); // 喺半空亂踢
          if (t > 19.1 && once('grab')) (play('hit'), movieShake(0.6));
          if (t > 19.6 && once('liftRoar')) (play('roar'), movieShake(0.7));
          if (t > 20.5 && once('spinWhoosh')) play('meteorWhoosh');
          return;
        }
        // ---------- 8) 掟！飛去崖壁 → 撞 → 結冰 ----------
        if (t < 26.5) {
          yeti.position.copy(P.yLift);
          yeti.userData.animate(tt, 0);
          const thr = ease(span(t, 21.7, 21.95));
          yeti.userData.pose('lift', 1 - thr);
          yeti.userData.pose('throw', thr * (1 - span(t, 22.6, 23.4)));
          if (!throwFrom) {
            throwFrom = mamH.position.clone();
            throwQ = mamH.quaternion.clone();
          }
          const f = span(t, 21.8, 23.4);
          if (once('throw')) (play('swoosh'), play('meteorWhoosh'));
          if (f < 1) {
            const fe = f; // 直線速度（似真啲）+ 拋物線
            mamH.position.set(lerp(throwFrom.x, WALL.x, fe), lerp(throwFrom.y, WALL.y, fe) + Math.sin(fe * PI) * 9, lerp(throwFrom.z, WALL.z, fe));
            qSpin.setFromAxisAngle(V(1, 0, 0), (1 - fe) * PI * 2);
            mamH.quaternion.copy(throwQ).slerp(WALL_Q, ease(fe)).multiply(qSpin);
            mamWalk(tt, 1.6);
          } else {
            mamH.visible = false;
            wall.visible = true;
            wallIce.visible = true;
            if (once('impact')) {
              play('meteorBoom');
              play('boom');
              movieShake(2.2);
              burst(V(WALL.x, WALL.y + 2, WALL.z), 40, 14, 0.8);
              burst(V(WALL.x, KY + 0.5, WALL.z + 5), 20, 8, 0.7);
            }
            const fr = ease(span(t, 23.7, 25.0));
            wallIce.scale.setScalar(Math.max(0.001, fr));
            if (t > 23.7 && once('freeze')) (play('crystal'), play('shard'));
            if (t > 25.0 && once('frozenDing')) (play('magic'), movieShake(0.4));
          }
          return;
        }
        // ---------- 9) 王座：藍色魔法符號 + Yeti 勝利 ----------
        if (t < 30) {
          const k = ease(span(t, 26.5, 28));
          yeti.position.lerpVectors(P.yLift, P.yWin, k);
          yeti.rotation.y = 0; // 望住王座（-z）
          yeti.userData.animate(tt, k > 0 && k < 1 ? 1 : 0);
          yeti.userData.pose('raise', ease(span(t, 28, 28.5)));
          runes.forEach((r) => (r.visible = true));
          runeRing.visible = true;
          if (once('runeSfx')) play('magic');
          if (t > 28.2 && once('winRoar')) (play('roar'), movieShake(0.6));
          // 細路公仔跑埋去
          const kk = ease(span(t, 26.5, 29));
          kid.g.position.lerpVectors(P.kidWatch, V(3.5, KY, P.yWin.z + 5), kk);
          face(kid.g, P.yWin.x, P.yWin.z);
          kid.g.rotation.y += PI;
          kid.legs[0].rotation.x = Math.sin(tt * 10) * 0.6 * (kk < 1 ? 1 : 0);
          kid.legs[1].rotation.x = -kid.legs[0].rotation.x;
          return;
        }
        // ---------- 10) Yeti 執起你 → 拋！ ----------
        yeti.position.copy(P.yWin);
        yeti.rotation.y = lerp(0, PI, ease(span(t, 30, 30.6))); // 轉身望住入口
        yeti.userData.animate(tt, 0);
        const k = clamp01((t - 30.8) / 4);
        if (!flyFrom) flyFrom = kid.g.position.clone();
        if (t < 30.8) {
          yeti.userData.pose('lift', ease(span(t, 30.1, 30.6)));
          kid.g.position.lerp(V(yeti.position.x, KY + 11, yeti.position.z + 1.5), Math.min(1, dt * 8));
          flyFrom = kid.g.position.clone();
        } else {
          if (once('throwKid')) (play('swoosh'), play('boing'));
          yeti.userData.pose('throw', 1 - span(t, 31.4, 32));
          kid.g.position.set(lerp(flyFrom.x, P.start.x, k), flyFrom.y + Math.sin(k * PI) * 28 - (KY + 11 - KY - 4) * k, lerp(flyFrom.z, P.start.z, k));
          kid.g.rotation.x += dt * 10;
        }
      },
      onDone: finishFree,
    });
  }
  function finishFree() {
    if (replayDone) {
      // 🎬 Issue #39 控制面板預覽：收返啲公仔、擺返「放咗 Yeti 之後」嘅樣，唔改存檔、唔搬玩家
      const done = replayDone;
      replayDone = null;
      movieOn = false;
      mamH.visible = false;
      kid.g.visible = false;
      kid.g.rotation.set(0, 0, 0);
      portal.visible = false;
      for (const d of debris) d.m.visible = false;
      for (const w of waves) w.m.visible = false;
      ctx.hideBoss?.(false);
      placeAfter();
      done();
      return;
    }
    if (state.yetiFreed && !movieOn) return;
    movieOn = false;
    state.yetiFreed = true; // bosses.js 見到 → 雪原 Boss 換做 Yeti
    save();
    mamH.visible = false;
    kid.g.visible = false;
    kid.g.rotation.set(0, 0, 0);
    portal.visible = false;
    for (const d of debris) d.m.visible = false;
    for (const w of waves) w.m.visible = false;
    ctx.hideBoss?.(false);
    placeAfter();
    ctx.placePlayer(TUNDRA_ARRIVE.x, KY, TUNDRA_ARRIVE.z, TUNDRA_ARRIVE.rotY ?? 0);
    play('upgrade');
    announce('🦍 The YETI is the new Tundra boss! 🐋 And a NEW LEGENDARY ANIMAL lives here: the HUMPYETI!');
  }

  return {
    replay: replayFreeMovie,
    interaction(pos) {
      // Icrohe
      if (Math.hypot(pos.x - ICROHE.x, pos.z - ICROHE.z) < 3.8 && pos.y > KY) {
        if (!talk.on) return { prompt: '<kbd>E</kbd> 🧊 Talk to Icrohe the ice traveller', action: () => talk.start(LINES()) };
        if (talk.lineDone() && talk.atLast()) return { prompt: '<kbd>E</kbd> 👋 Bye, Icrohe!', action: () => talk.end() };
        return { prompt: '<kbd>E</kbd> 💬 Next', action: () => talk.next() };
      }
      // 冰洞
      if (Math.hypot(pos.x - BLOCK.x, pos.z - BLOCK.z) < 8 && frozen) {
        return { prompt: `<kbd>E</kbd> 🧊 Smash the ice to free the Yeti! (${frozen.hits}/${YETI_HITS})`, action: smash };
      }
      if (Math.hypot(pos.x - CAVE_EXIT.x, pos.z - CAVE_EXIT.z) < 3) {
        return { prompt: '<kbd>E</kbd> 🌊 Climb back up to the waterfall', action: () => (ctx.flash?.(), ctx.placePlayer(FALL.x, KY, FALL.z + 4, PI)) };
      }
      return null;
    },
    update(dt, time, pos) {
      // 行入瀑布個冰窿 → 落冰洞
      if (pos && pos.y > KY - 0.5 && pos.y < KY + 4 && Math.hypot(pos.x - FALL.x, pos.z - FALL.z) < 1.9) {
        ctx.flash?.();
        ctx.placePlayer(CAVE_ARRIVE.x, 0, CAVE_ARRIVE.z, 0);
        play('portal');
        popup(state.yetiFreed ? '🧊 The Yeti Cave... it is empty now.' : '🧊 A secret ice cave under the waterfall... something BIG is frozen here!');
      }
      const inCave = pos && Math.hypot(pos.x - C.x, pos.z - C.z) < 60;
      const near = inCave || (pos && pos.y > KY - 1 && pos.z < R.maxZ + 10 && pos.z > R.minZ - 20 && Math.abs(pos.x) < 90);
      if (!near && !movieOn) return;
      if (!movieOn && yeti.visible) {
        // 冰封：郁好少（呼吸 + 眼閃），擺個嚇人嘅姿勢
        yeti.userData.animate(time * 0.15, 0);
        yeti.userData.pose('brace', 0.3);
        yRig.fx(time);
      }
      if (inCave || movieOn) {
        for (const s of caveLive.shafts) s.material.opacity = 0.16 + Math.sin(time * 0.7 + s.position.x) * 0.05;
        caveLive.crystals.forEach((m, i) => (m.emissiveIntensity = 1.2 + Math.sin(time * (1.3 + (i % 3) * 0.4) + i) * 0.4));
        for (const m of caveLive.mist) {
          const u = m.userData;
          u.a += u.s * dt;
          m.position.set(Math.cos(u.a) * u.r, 0.9 + Math.sin(time * 0.4 + u.r) * 0.2, Math.sin(u.a) * u.r);
        }
        const { dPos, dGeo: dg } = caveLive.drips;
        caveLive.dripSeed.forEach((s, i) => {
          const k = (time * 0.18 * s.s + s.p) % 1;
          dPos[i * 3] = s.x;
          dPos[i * 3 + 1] = 19 * (1 - k);
          dPos[i * 3 + 2] = s.z;
        });
        dg.attributes.position.needsUpdate = true;
        caveLive.runes.forEach((r) => {
          const a = r.userData.a + time * 0.3;
          r.position.set(BX + Math.cos(a) * 6.6, 1 + Math.sin(time * 1.5 + r.userData.a) * 0.25, BZ + Math.sin(a) * 6.6);
          r.material.opacity = frozen ? 0.85 : 0.3;
        });
        caveLive.runeRing.material.opacity = frozen ? 0.5 + Math.sin(time * 2) * 0.2 : 0.15;
        if (!movieOn) updateFx(dt);
      }
      ic.userData.animate?.(time);
      talk.update(dt);
      if (talk.on && pos && Math.hypot(pos.x - ICROHE.x, pos.z - ICROHE.z) > 7) talk.end();
      for (const r of runes) {
        if (!r.visible) continue;
        const a = r.userData.a + time * 0.35;
        r.position.set(THRONE.x + Math.cos(a) * 7, KY + r.userData.h + Math.sin(time * 1.3 + r.userData.a) * 0.4, THRONE.z - 2 + Math.sin(a) * 7);
        r.material.opacity = 0.7 + Math.sin(time * 2 + r.userData.a * 3) * 0.3;
      }
      if (runeRing.visible) runeRing.material.opacity = 0.5 + Math.sin(time * 2) * 0.2;
      for (let i = 0; i < WN; i++) {
        const s = wSeed[i];
        wPos[i * 3] = s.x + Math.sin(time * 0.3 * s.s + s.p) * 6;
        wPos[i * 3 + 1] = KY + s.y + Math.sin(time * 0.8 * s.s + s.p * 2) * 1.5;
        wPos[i * 3 + 2] = s.z + Math.cos(time * 0.25 * s.s + s.p) * 6;
      }
      wGeo.attributes.position.needsUpdate = true;
    },
    debug: {
      go: () => ctx.placePlayer(CAVE_ARRIVE.x, 0, CAVE_ARRIVE.z, 0),
      fall: () => ctx.placePlayer(FALL.x + 5, KY, FALL.z + 10, 0.4),
      icrohe: () => ctx.placePlayer(ICROHE.x - 2, KY, ICROHE.z + 3, 0),
      king: () => ctx.placePlayer(30, KY, R.minZ + 92, -PI / 2),
      wall: () => ctx.placePlayer(WALL.x - 6, KY, WALL.z + 24, -0.25), // 🦣 結冰卡喺崖嘅 Mammoth
      free: () => {
        if (frozen) {
          frozen.hits = YETI_HITS - 1;
          smash();
        }
      },
      movie: () => playFreeMovie(), // 再睇一次短片（測試）
      reset: () => ((state.yetiFreed = false), save()),
    },
  };
}
