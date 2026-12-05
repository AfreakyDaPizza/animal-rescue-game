// 🦍 YETI QUEST + 雪原新嘢（Issue #33，小朋友 2026-12-05）
// 「in the tundra biome you'll see a ice traveller called Icrohe will tell you some hints about the secret fusion and a new place
//   so the new place is follow the huge water fall into a secret underground room and you'll see the real boss hidden under ground
//   which is the yeti … free it and a cutscene appears when you go back so you and the yeti walk out to the portal and the yeti fights
//   the mammoth the yeti won and the throne will appear blue magical symbols … and then the yeti throws you back to the start and a new
//   9th animal appears the new legendary humpyeti … make the tundra biome look better with a huge frozen king mammoth stuck to the wall
//   and whisping colourful lights flowing around」
// - 🧊 Icrohe（冰旅人）：雪原入口，撳 E 一句句講提示（Fusion 冰磚隧道、瀑布）
// - 🌊 大瀑布腳有個發光冰窿 → 行入去 = 去地底冰洞（YETI_CAVE，src/yetiShape.js）
// - 🦍 Yeti 俾冰封住 + 鐵鏈鎖住：撳 E 打 YETI_HITS 下 → 冰爆 → 🎬 短片（行出傳送門 → Yeti 打低 Ice Mammoth → 王座出藍色魔法符號 → Yeti 將你拋返雪原入口）
// - state.yetiFreed = true：🐋 Humpyeti（Legendary）開始喺雪原出（animals.js needsYeti）；Yeti 之後企喺王座隔籬；王座符號長期發光
// - 🦣 雪原右邊崖壁：結冰嘅巨型 King Mammoth；✨ 七彩光點（wisps）周圍飄
// 用法（main.js）：createYetiQuest({ scene, camera, play, popup, announce, placePlayer, flash, hideBoss })
//   .interaction(pos)、.update(dt, time, pos)；測試 game.yeti.*

import * as THREE from 'three';
import { state, save } from './state.js';
import { TUNDRA_RECT, TUNDRA_ARRIVE, KINGDOM_Y, addCollider, colliders } from './world.js';
import { YETI_CAVE as C } from './yetiShape.js';
import { buildYetiModel, buildIcroheModel } from './yetiModels.js';
import { buildIceMammothRig } from './tundraBoss.js';
import { buildKid } from './snowballFight.js';
import { playMovie, once, shake as movieShake } from './movie.js';
import { createTalk } from './speechBubble.js';
import { glowTexture } from './winterModels.js';

export const YETI_HITS = 6;
const KY = KINGDOM_Y;
const R = TUNDRA_RECT;
const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
// 地方
const FALL = { x: -24, z: R.minZ + 5 }; // 瀑布腳個冰窿（行入去）
const THRONE = { x: 0, z: R.minZ + 12 };
const BOSS_HOME = { x: 0, z: R.minZ + 18 };
const YETI_HOME = { x: 9, z: R.minZ + 24 }; // 放咗之後企喺王座隔籬
const ICROHE = { x: 9, z: R.maxZ - 26 };
const CAVE_ARRIVE = { x: C.x, z: C.z + 13 };
const CAVE_EXIT = { x: C.x, z: C.z + 16.5 };
const BLOCK = { x: C.x, z: C.z - 7 };

const iceGlass = () => new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x1565c0, emissiveIntensity: 0.25, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false });
const iceRock = (c = 0x9fc9ea) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.05, flatShading: true });
const glow = (c, k = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
function mesh(parent, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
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

  // ================= 🧊 地底冰洞 =================
  const cave = new THREE.Group();
  cave.position.set(C.x, 0, C.z);
  live.add(cave);
  let frozen = null; // { block, chains, yeti }
  const blockCollider = { x: BLOCK.x, z: BLOCK.z, r: 2.6 };
  {
    const floor = mesh(cave, new THREE.CircleGeometry(C.r + 6, 48), new THREE.MeshStandardMaterial({ color: 0x1c3550, roughness: 0.25, metalness: 0.3, emissive: 0x0a2440, emissiveIntensity: 0.4 }), 0, 0.02, 0);
    floor.rotation.x = -PI / 2;
    // 牆（一圈大冰石）+ 洞頂
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * PI * 2;
      const h = 9 + (i % 5) * 1.8;
      const m = mesh(cave, new THREE.IcosahedronGeometry(3.2, 0), iceRock(i % 3 ? 0x7fb3db : 0xa9d4f5), Math.cos(a) * (C.r + 1.5), h / 2 - 1, Math.sin(a) * (C.r + 1.5));
      m.scale.set(1, h / 5, 1);
      m.rotation.y = i;
    }
    const dome = mesh(cave, new THREE.SphereGeometry(C.r + 5, 32, 16, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: 0x0d2135, side: THREE.BackSide, roughness: 0.9 }), 0, 0, 0);
    dome.scale.y = 0.75;
    // 洞頂吊冰柱 + 發光水晶
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4;
      const r = 3 + ((i * 7) % 15);
      const ic = mesh(cave, new THREE.ConeGeometry(0.35, 2 + (i % 4), 5), iceRock(0xd6efff), Math.cos(a) * r, 15.5 - (i % 3), Math.sin(a) * r);
      ic.rotation.x = PI;
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2 + 0.2;
      const cl = new THREE.Group();
      cl.position.set(Math.cos(a) * (C.r - 2.5), 0, Math.sin(a) * (C.r - 2.5));
      cave.add(cl);
      for (let k = 0; k < 4; k++) {
        const c = mesh(cl, new THREE.ConeGeometry(0.3, 1.6 + k * 0.5, 6), glow(k % 2 ? 0x40c4ff : 0x80d8ff, 1.4), (k - 1.5) * 0.35, 0.8 + k * 0.25, (k % 2) * 0.3);
        c.rotation.z = (k - 1.5) * 0.25;
      }
    }
    const light = new THREE.PointLight(0x64b5f6, 60, 45, 1.6);
    light.position.set(0, 10, 0);
    cave.add(light);
    // 出口（南邊）：發光冰梯
    for (let k = 0; k < 5; k++) mesh(cave, new THREE.BoxGeometry(3.2, 0.4, 0.9), glow(0x80d8ff, 0.5), 0, 0.2 + k * 0.4, 16.5 + k * 0.9);
  }
  // 冰封 Yeti + 鐵鏈
  const yeti = buildYetiModel();
  live.add(yeti);
  function buildFrozen() {
    const block = mesh(cave, new THREE.BoxGeometry(5, 6.4, 4.4), iceGlass(), BLOCK.x - C.x, 3.2, BLOCK.z - C.z);
    const cracks = [];
    const chains = [];
    const chainM = new THREE.MeshStandardMaterial({ color: 0x546e7a, metalness: 0.8, roughness: 0.35 });
    for (const [ax, az, by] of [[-1, -1, 4.5], [1, -1, 4.5], [-1, 1, 2.2], [1, 1, 2.2]]) {
      const from = V(BLOCK.x - C.x + ax * 2.4, by, BLOCK.z - C.z + az * 2);
      const to = V(ax * (C.r - 1), by + 3, BLOCK.z - C.z + az * 6);
      const n = 12;
      const g = new THREE.Group();
      cave.add(g);
      for (let i = 0; i < n; i++) {
        const p = from.clone().lerp(to, i / n);
        p.y -= Math.sin((i / n) * PI) * 1.2;
        const link = mesh(g, new THREE.TorusGeometry(0.22, 0.07, 6, 10), chainM, p.x, p.y, p.z);
        link.rotation.set(i % 2 ? PI / 2 : 0, Math.atan2(to.x - from.x, to.z - from.z), 0);
      }
      chains.push(g);
    }
    return { block, cracks, chains, hits: 0 };
  }
  // 🦣 電影用嘅 Mammoth + 你（細路公仔）+ 傳送門
  const mam = buildIceMammothRig();
  mam.g.scale.setScalar(2.4);
  mam.g.visible = false;
  live.add(mam.g);
  const kid = buildKid(0x33691e, Math.random);
  kid.g.visible = false;
  live.add(kid.g);
  const portal = new THREE.Group();
  const pRing = mesh(portal, new THREE.TorusGeometry(2.4, 0.25, 10, 40), glow(0x40c4ff, 2.2), 0, 2.6, 0);
  const pIn = mesh(portal, new THREE.CircleGeometry(2.3, 32), new THREE.MeshBasicMaterial({ color: 0x80d8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), 0, 2.6, 0);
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

  function placeAfter() {
    // 放咗之後：冰洞空咗（碎冰 + 斷鏈），Yeti 企喺王座隔籬，符號長期發光
    yeti.position.set(YETI_HOME.x, KY, YETI_HOME.z);
    yeti.rotation.y = PI;
    yeti.scale.setScalar(1);
    runes.forEach((r) => (r.visible = true));
    runeRing.visible = true;
    const i = colliders.indexOf(blockCollider);
    if (i >= 0) colliders.splice(i, 1);
    addCollider(YETI_HOME.x, YETI_HOME.z, 1.6);
  }
  if (state.yetiFreed) {
    placeAfter();
    for (let i = 0; i < 12; i++) mesh(cave, new THREE.IcosahedronGeometry(0.4 + (i % 3) * 0.3, 0), iceGlass(), BLOCK.x - C.x + Math.cos(i) * (1 + (i % 4)), 0.3, BLOCK.z - C.z + Math.sin(i) * (1 + (i % 4)));
  } else {
    frozen = buildFrozen();
    yeti.position.set(BLOCK.x, 0, BLOCK.z);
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
      ? ['You freed the Yeti! I saw it all from here!', 'Now a strange creature swims through the snow... the 🐋 HUMPYETI! Half whale, half yeti.', 'It is Legendary, so keep your eyes open. Stay warm, ranger!']
      : [
        "Brrr... hello, ranger. I'm Icrohe, an ice traveller. I have walked this tundra for 100 winters.",
        'Psst... see the cracked ice wall on the LEFT? Push the loose ice block and follow the tunnel...',
        'At the end there is an ancient altar that can FUSE two legends into one! 🧬',
        'And listen... the HUGE waterfall at the back. Something big is sleeping under it.',
        'Follow the water down... and be brave. Good luck!',
      ];

  // ================= 撳 E =================
  function smash() {
    if (!frozen) return;
    frozen.hits += 1;
    play('hit');
    movieShake(0.4);
    frozen.block.material.opacity = 0.45 + frozen.hits * 0.06;
    frozen.block.material.emissiveIntensity = 0.25 + frozen.hits * 0.12;
    // 裂紋：加幾條白線
    for (let k = 0; k < 3; k++) {
      const l = mesh(frozen.block, new THREE.BoxGeometry(0.06, 1.2 + Math.random() * 2, 0.02), new THREE.MeshBasicMaterial({ color: 0xffffff }), (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 5, 2.22);
      l.rotation.z = (Math.random() - 0.5) * 2;
    }
    if (frozen.hits < YETI_HITS) {
      popup(`🧊 CRACK! (${frozen.hits}/${YETI_HITS})`);
      return;
    }
    // 冰爆！
    play('boom');
    frozen.block.removeFromParent();
    frozen.chains.forEach((c) => c.removeFromParent());
    for (let i = 0; i < 12; i++) mesh(cave, new THREE.IcosahedronGeometry(0.4 + (i % 3) * 0.3, 0), iceGlass(), BLOCK.x - C.x + Math.cos(i) * (1 + (i % 4)), 0.3, BLOCK.z - C.z + Math.sin(i) * (1 + (i % 4)));
    frozen = null;
    const i = colliders.indexOf(blockCollider);
    if (i >= 0) colliders.splice(i, 1);
    setTimeout(playFreeMovie, 600);
  }

  // ================= 🎬 短片 =================
  let movieOn = false;
  function playFreeMovie() {
    movieOn = true;
    ctx.hideBoss?.(true);
    const P0 = V(BLOCK.x, 0, BLOCK.z);
    const KID0 = V(C.x + 1.8, 0, C.z + 3);
    const PORTAL_CAVE = V(C.x, 0, C.z - 15);
    const OUT = V(-12, KY, R.minZ + 40); // 雪原嗰邊出傳送門
    const FIGHT = V(BOSS_HOME.x - 3.5, KY, BOSS_HOME.z + 6.5);
    const START = V(TUNDRA_ARRIVE.x, KY, TUNDRA_ARRIVE.z);
    mam.g.position.set(BOSS_HOME.x, KY, BOSS_HOME.z);
    mam.g.rotation.set(0, PI, 0);
    mam.g.visible = true;
    kid.g.visible = true;
    yeti.scale.setScalar(1);
    let flyFrom = null;
    playMovie(camera, {
      length: 23,
      skipText: 'Click or press any key to skip ▶',
      shots: [
        [0, 5, { p: V(C.x + 7, 3.5, C.z + 8), l: V(C.x, 2.5, C.z - 6) }, { p: V(C.x + 5, 3, C.z + 2), l: V(C.x, 2.5, C.z - 14) }],
        // 王座四圍有石柱：鏡頭由高處向下影（唔會俾柱遮）
        [5, 9, { p: V(-4, KY + 16, R.minZ + 58), l: V(-6, KY + 2, R.minZ + 32) }, { p: V(4, KY + 15, R.minZ + 52), l: V(-1, KY + 3, R.minZ + 24) }],
        [9, 13.5, { p: V(8, KY + 17, R.minZ + 46), l: V(0, KY + 3, R.minZ + 21) }, { p: V(10, KY + 18, R.minZ + 48), l: V(0, KY + 2, R.minZ + 18) }],
        [13.5, 18, { p: V(0, KY + 18, R.minZ + 44), l: V(0, KY + 6, R.minZ + 12) }, { p: V(0, KY + 20, R.minZ + 40), l: V(0, KY + 8, R.minZ + 10) }],
        [18, 23, { p: V(10, KY + 16, R.minZ + 44), l: V(0, KY + 8, R.minZ + 70) }, { p: V(6, KY + 22, R.minZ + 80), l: V(0, KY + 2, R.maxZ - 20) }],
      ],
      captions: [
        [0.3, '🦍 The YETI is FREE! It stretches its huge arms... ROAAAR!'],
        [2.4, '🌀 A portal opens - you and the Yeti walk through it together.'],
        [5.2, '❄️ Back in the tundra... the ICE MAMMOTH is guarding its throne!'],
        [9.2, '💥 The Yeti charges in - POW! POW! The Mammoth goes down!'],
        [13.7, '✨ The throne starts to glow with strange blue magic symbols...'],
        [18.2, '😱 "Thanks, little ranger!" - and the Yeti THROWS you back to the start!'],
      ],
      update(t, dt) {
        const tt = performance.now() / 1000;
        // 1) 洞入面：伸懶腰 + 吼 → 傳送門 → 行過去
        if (t < 5) {
          portal.visible = t > 2.2;
          portal.position.copy(PORTAL_CAVE);
          portal.rotation.y = 0;
          pRing.rotation.z = tt * 2;
          const k = ease(Math.max(0, Math.min(1, (t - 2.6) / 2.4)));
          yeti.position.lerpVectors(P0, PORTAL_CAVE, k * 0.8);
          yeti.rotation.y = t < 2.4 ? PI : 0;
          yeti.userData.animate?.(tt, k > 0 && k < 1 ? 1 : 0);
          if (t < 2) {
            yeti.userData.rig.arms.forEach((a, i) => (a.rotation.z = (i ? -1 : 1) * Math.min(1, t) * 1.6));
            if (once('roar1')) play('roar');
          } else yeti.userData.rig.arms.forEach((a) => (a.rotation.z = 0));
          kid.g.position.lerpVectors(KID0, PORTAL_CAVE.clone().add(V(2, 0, 1)), k);
          kid.g.rotation.y = PI;
          kid.legs[0].rotation.x = Math.sin(tt * 10) * 0.6 * (k > 0 && k < 1 ? 1 : 0);
          kid.legs[1].rotation.x = -kid.legs[0].rotation.x;
          return;
        }
        // 2) 雪原：由傳送門出嚟，Yeti 衝去 Mammoth
        if (t < 13.5) {
          portal.position.copy(OUT);
          portal.rotation.y = PI / 2;
          portal.visible = t < 8;
          pRing.rotation.z = tt * 2;
          const k = ease(Math.max(0, Math.min(1, (t - 5.3) / 3.2)));
          yeti.position.lerpVectors(OUT, FIGHT, k);
          yeti.rotation.y = Math.atan2(BOSS_HOME.x - yeti.position.x, BOSS_HOME.z - yeti.position.z) + PI;
          yeti.userData.animate?.(tt, k < 1 ? 1 : 0);
          kid.g.position.copy(OUT).add(V(1.5, 0, 2.5));
          kid.g.rotation.y = Math.atan2(BOSS_HOME.x - kid.g.position.x, BOSS_HOME.z - kid.g.position.z);
          if (once('mamRoar')) play('roar');
          // 打
          const arms = yeti.userData.rig.arms;
          if (t > 8.6) {
            const punch = Math.max(0, Math.sin((t - 8.6) * 7));
            arms[(Math.floor((t - 8.6) * 2.2) % 2)].rotation.x = -punch * 1.8;
            if (t > 9.2 && once('pow1')) (play('boom'), movieShake(0.9));
            if (t > 10.2 && once('pow2')) (play('boom'), movieShake(1.1));
            if (t > 11.2 && once('pow3')) (play('boom'), movieShake(1.4));
          }
          // Mammoth 退後 + 跌低
          const fall = ease(Math.max(0, Math.min(1, (t - 11.3) / 1.4)));
          mam.g.position.set(BOSS_HOME.x, KY, BOSS_HOME.z - fall * 4);
          mam.g.rotation.set(0, PI, fall * 1.45);
          mam.head.rotation.x = Math.sin(tt * 3) * 0.1;
          if (fall >= 1 && once('thud')) (play('rumble'), movieShake(1.5));
          return;
        }
        // 3) 王座：藍色魔法符號
        if (t < 18) {
          runes.forEach((r) => (r.visible = true));
          runeRing.visible = true;
          yeti.userData.rig.arms.forEach((a) => (a.rotation.x = -2.6)); // 舉高雙手
          if (once('runeSfx')) play('magic');
          return;
        }
        // 4) Yeti 執起你 → 拋！
        yeti.userData.rig.arms.forEach((a) => (a.rotation.x = 0));
        const k = Math.max(0, Math.min(1, (t - 18.6) / 4));
        if (!flyFrom) flyFrom = kid.g.position.clone();
        if (t < 18.6) {
          kid.g.position.lerp(V(yeti.position.x, KY + 4, yeti.position.z + 1), Math.min(1, dt * 6));
          yeti.userData.rig.arms[1].rotation.x = -2.8;
        } else {
          if (once('throw')) (play('swoosh'), play('boing'));
          yeti.userData.rig.arms[1].rotation.x = -2.8 + Math.min(1, (t - 18.6) * 4) * 2.2;
          kid.g.position.set(lerp(flyFrom.x, START.x, k), KY + 4 + Math.sin(k * PI) * 28, lerp(flyFrom.z, START.z, k));
          kid.g.rotation.x += dt * 10;
        }
      },
      onDone: finishFree,
    });
  }
  function finishFree() {
    if (state.yetiFreed && !movieOn) return;
    movieOn = false;
    state.yetiFreed = true;
    save();
    mam.g.visible = false;
    kid.g.visible = false;
    kid.g.rotation.set(0, 0, 0);
    portal.visible = false;
    ctx.hideBoss?.(false);
    placeAfter();
    ctx.placePlayer(TUNDRA_ARRIVE.x, KY, TUNDRA_ARRIVE.z, TUNDRA_ARRIVE.rotY ?? 0);
    play('upgrade');
    announce('🐋 A NEW LEGENDARY ANIMAL now lives in the Winter Tundra: the HUMPYETI!');
  }

  return {
    interaction(pos) {
      // Icrohe
      if (Math.hypot(pos.x - ICROHE.x, pos.z - ICROHE.z) < 3.8 && pos.y > KY) {
        if (!talk.on) return { prompt: '<kbd>E</kbd> 🧊 Talk to Icrohe the ice traveller', action: () => talk.start(LINES()) };
        if (talk.lineDone() && talk.atLast()) return { prompt: '<kbd>E</kbd> 👋 Bye, Icrohe!', action: () => talk.end() };
        return { prompt: '<kbd>E</kbd> 💬 Next', action: () => talk.next() };
      }
      // 冰洞
      if (Math.hypot(pos.x - BLOCK.x, pos.z - BLOCK.z) < 6.5 && frozen) {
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
      const near = pos && (Math.hypot(pos.x - C.x, pos.z - C.z) < 60 || (pos.y > KY - 1 && pos.z < R.maxZ + 10 && pos.z > R.minZ - 20 && Math.abs(pos.x) < 90));
      if (!near && !movieOn) return;
      if (!movieOn) yeti.userData.animate?.(time, 0);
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
      free: () => {
        if (frozen) {
          frozen.hits = YETI_HITS - 1;
          smash();
        }
      },
      reset: () => ((state.yetiFreed = false), save()),
    },
  };
}
