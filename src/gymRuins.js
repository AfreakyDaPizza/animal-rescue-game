// 🏚️→❄️ 以前嘅 RANGER GYM 位 + 🥷 Collab Ranger
// Issue #33（小朋友：「MAKE THE RANGER GYM LOOK CRUSHED BROKEN WITH THE SECRET COLLAB RANGER STUCK THERE YOU CAN INTERACT WITH HIM
//   AND SAVE HIM HE'LL JUST SIT ON TOP OF WHERE THE HAMMER IS」）
// Issue #38（2026-12-09）：
//   8.「REPLACE THE RANGER GYM WITH THE NEW ICE FORGE (NOT UNLOCKED YET UNTIL THIS SUNDAY MAKE IT LOOK GOOD)」
//      → 廢墟拆咗，改起 ❄️ ICE FORGE（src/iceForge.js：外觀 + 鎖住嘅大門 + 倒數；入面未有，等小朋友講）
//   5.「THE SECRET RANGER PUT IT IN ANOTHER PLACE」→ 唔再坐喺出世點隔籬嘅鎚仔石台，改坐 Hub 西南角自己張雪地長櫈（RANGER_HOME）
//   6.「MAKE THE SECRET RANGER AND THE OWNER SOMETIMES ROAM AROUND」→ 坐一陣就起身沿路網周圍行（src/npcRoam.js），
//      企定四圍望、見到你揮手、你行到佢前面會讓路，之後返長櫈坐
//
// - GYM_BROKEN = true：gym.broken → 正常 Gym 收埋（gym.js 嘅 body）、gym.open 永遠 false；門外去秘密沙灘嘅傳送門照用得
// - 未救 Collab Ranger 嘅玩家：佢仲俾一條鋼樑壓住喺 Ice Forge 右邊個地盤（起緊 Forge 嗰陣跌落嚟），
//   撳 E 好多下抬起條鋼樑 → 救咗佢：企起身、跳、多謝你 → 跑走 → 之後喺 Hub（長櫈／周圍行）
//   （揀咗保留救人：個故仔同小遊戲係小朋友 Issue #33 要嘅，唔好無端端冇咗）
// - state.collabRangerSaved
// 測試：game.collabRanger.go() / .press() / .save() / .sit() / .roam(node) / .home() / .reset()；game.iceForge.open() / .lock()

import * as THREE from 'three';
import { colliders, parkGate, isWalkable } from './world.js';
import { makeLabel } from './signs.js';
import { buildAvatar, applyRangerSkin } from './thirdPerson.js';
import { RANGER_SKINS } from './skins.js';
import { createSpeechBubble } from './speechBubble.js';
import { labStatus } from './labShape.js';
import { gym } from './gym.js';
import { sparkleBurst, lab } from './lab.js';
import { state, save } from './state.js';
import { createIceForge, forgeFlags, isIceForgeOpen } from './iceForge.js';
import { createRoamer } from './npcRoam.js';

export const GYM_BROKEN = true; // false = Gym 變返正常
const LIFT_PRESSES = 8; // 撳幾多下 E 先抬得起條鋼樑
const LIFT_DROP = 0.13; // 唔撳嘅時候每秒跌返幾多（0–1）

// 被困位置：Ice Forge 大門右邊個地盤（前院入面）；佢對腳喺 (RX, RZ)，個頭向住前院（-z）
const RX = 7;
const RZ = 98.2;
const LEAN = 0.45; // 上身撐起幾多（弧度）
const SCALE = 1.15; // 同秘密沙灘嗰個一樣大
const HEAD = new THREE.Vector3(RX, 0, RZ - 2.15 * SCALE * Math.cos(LEAN)); // 救佢要企近佢個頭

// 🪵 救咗之後嘅屋企：Hub 西南角（Luck Machine 同 Owner's Garden 中間）一張雪地長櫈，面向 Hub 中間（東）
//   避開：出世點、東南面兩個傳送門（x 5…26、z 45…56）、建築物
export const RANGER_HOME = { x: -27.6, z: 42.6, yaw: -Math.PI / 2 };
const BENCH_TOP = 0.78;
// 🚶 周圍行嘅路網（全部喺 Hub 石路／空地）：長櫈 → 圖書館門口條路 → 上面條橫路（Training Zone 前面）→ 地塊西邊條石路
const RANGER_NODES = {
  home: { x: RANGER_HOME.x + 1.4, z: RANGER_HOME.z }, // 長櫈前面企起身嗰度
  libS: { x: -25.6, z: 37.2 }, // 圖書館條路南頭（Luck Machine 前面）
  libN: { x: -25.6, z: 10.2 }, // 圖書館條路北頭
  topW: { x: -11.2, z: 9.8 }, // 上面條橫路（Training Zone 前面）
  ringNW: { x: -10.8, z: 14.4 }, // 地塊西北角石路
  ringW: { x: -10.6, z: 24 }, // 地塊西邊石路
  ringSW: { x: -10.4, z: 34.2 }, // 地塊西南（Happy Machines 前面）
};
const RANGER_EDGES = [['home', 'libS'], ['libS', 'libN'], ['libN', 'topW'], ['topW', 'ringNW'], ['ringNW', 'ringW'], ['ringW', 'ringSW']];

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const materials = new Map();
const mat = (color, extra = {}) => {
  const key = color + JSON.stringify(extra);
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }));
  return materials.get(key);
};
function add(parent, geo, material, x, y, z, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
let softDot = null;
const dotTexture = () => {
  if (softDot) return softDot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  softDot = new THREE.CanvasTexture(c);
  return softDot;
};

// ================= 地盤碎石（壓住 Collab Ranger 嗰度；救咗都留住，係 Forge 地盤一部分）=================
function buildSiteRubble(root) {
  let s = 3333;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const r = (a, b) => a + rnd() * (b - a);
  const CONCRETE = [0x9e9e9e, 0x8a8a8a, 0xb0aca4, 0x7b7b7b];
  const pile = (cx, cz, rad, n, hMax) => {
    for (let i = 0; i < n; i++) {
      const a = r(0, Math.PI * 2);
      const d = Math.sqrt(rnd()) * rad;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      const y = Math.max(0.2, hMax * (1 - d / rad) * r(0.6, 1));
      const m = rnd() < 0.6
        ? add(root, new THREE.DodecahedronGeometry(r(0.3, 0.75), 0), mat(CONCRETE[i % 4], { flatShading: true }), x, y * 0.85, z)
        : add(root, box(r(0.7, 1.4), r(0.35, 0.7), r(0.5, 1)), mat(rnd() < 0.5 ? 0xb3e5fc : CONCRETE[(i + 1) % 4], { roughness: 0.5 }), x, y, z); // 有啲係冰磚
      m.rotation.set(r(-1, 1), r(0, 3), r(-1, 1));
    }
  };
  pile(10.9, 97.4, 1.7, 22, 1.7); // 條鋼樑搭住嗰堆
  pile(6.2, 99.6, 1.3, 10, 0.9); // 佢對腳後面
}

// ================= Collab Ranger 公仔 =================
function makeRanger() {
  const av = buildAvatar();
  applyRangerSkin({ avatar: av }, RANGER_SKINS.find((s) => s.id === 'ninja') || RANGER_SKINS[0]);
  av.g.scale.setScalar(SCALE);
  return av;
}
function resetPose(av) {
  av.g.rotation.set(0, 0, 0);
  av.torso.rotation.set(0, 0, 0);
  av.head.rotation.set(0, 0, 0);
  for (const l of av.legs) l.rotation.set(0, 0, 0);
  for (const a of av.arms) a.rotation.set(0, 0, 0);
}

// 🪵 長櫈：兩個樹頭 + 一條橫木，頂鋪雪，隔籬一支細燈籠
function buildBench(scene) {
  const g = new THREE.Group();
  g.position.set(RANGER_HOME.x, 0, RANGER_HOME.z);
  g.rotation.y = RANGER_HOME.yaw;
  const bark = mat(0x6d4c41);
  const wood = mat(0x8d6e63);
  for (const s of [-1, 1]) {
    add(g, new THREE.CylinderGeometry(0.32, 0.36, 0.6, 10), bark, s * 1.1, 0.3, 0);
    add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.03, 10), mat(0xd7ccc8), s * 1.1, 0.61, 0, false);
  }
  const log = add(g, new THREE.CylinderGeometry(0.3, 0.3, 3.1, 12), wood, 0, 0.62, 0);
  log.rotation.z = Math.PI / 2;
  add(g, box(2.9, 0.06, 0.4), mat(0xa1887f), 0, BENCH_TOP - 0.03, 0, false); // 坐嗰塊平面
  add(g, box(0.5, 0.08, 0.36), mat(0xf5fbff), 1.25, BENCH_TOP + 0.02, 0.02, false); // 一撻雪
  // 燈籠（櫈尾）
  add(g, box(0.12, 1.7, 0.12), mat(0x37474f, { metalness: 0.6 }), 1.85, 0.85, 0.35);
  add(g, box(0.36, 0.42, 0.36), mat(0xffe082, { emissive: 0xffc107, emissiveIntensity: 1.6 }), 1.85, 1.9, 0.35, false);
  add(g, new THREE.ConeGeometry(0.32, 0.25, 4), mat(0x37474f, { metalness: 0.6 }), 1.85, 2.24, 0.35).rotation.y = Math.PI / 4;
  scene.add(g);
  return g;
}

// ================= 主體 =================
export function createGymRuins({ scene, play, popup, announce, placePlayer }) {
  gym.broken = GYM_BROKEN;
  const root = new THREE.Group();
  root.visible = GYM_BROKEN;
  gym.holder.add(root); // 跟住 Gym 一齊出現（實驗室爆咗先有；爆炸片段入面跟住升起）
  const forge = createIceForge(root); // ❄️ Issue #38
  const cols = forge.cols;
  buildSiteRubble(root);

  // ---- 被困嘅 Ranger + 鋼樑 ----
  const trapped = makeRanger();
  root.add(trapped.g);
  // 工字鋼樑：一頭搭喺碎石堆上面（樞紐），另一頭壓住佢對腳
  const PIVOT = V(RX + 3.7, 1.55, RZ - 0.75);
  const beam = new THREE.Group();
  beam.position.copy(PIVOT);
  root.add(beam);
  const bm = mat(0xb0472a, { metalness: 0.55, roughness: 0.55 }); // 生鏽紅色工字鋼
  const BL = 7.4;
  add(beam, box(BL, 0.12, 0.6), bm, -BL / 2, 0.3, 0);
  add(beam, box(BL, 0.12, 0.6), bm, -BL / 2, -0.3, 0);
  add(beam, box(BL, 0.6, 0.1), bm, -BL / 2, 0, 0);
  for (let i = 0; i < 6; i++) add(beam, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8), mat(0x424242, { metalness: 0.8 }), -0.4 - i * 0.18, 0.37, (i % 2 ? 0.18 : -0.18), false);
  const REST = 0.12; // 壓住佢時條樑斜幾多
  beam.rotation.z = REST;
  // 壓住對腳嗰嚿石屎（佢對腳喺下面）
  const feetSlab = add(root, box(2.2, 0.7, 1.6), mat(0x9a968e), RX + 0.3, 0.5, RZ + 0.5);
  feetSlab.rotation.set(0.15, 0.25, -0.12);
  add(root, new THREE.DodecahedronGeometry(0.7, 0), mat(0x8a8a8a, { flatShading: true }), RX - 0.9, 0.6, RZ + 0.9);

  // 頭頂泡泡（HELP!）
  const bubble = createSpeechBubble(scene, { scale: 0.5 });
  const bubbleAt = V();
  const name = makeLabel([{ text: '❓ Collab Ranger', color: '#e1bee7' }], 0.7);
  root.add(name);
  name.position.set(RX, 1.9, RZ - 0.6); // 喺佢背脊上面（瞓低咗）

  // ---- 救咗之後：長櫈坐／周圍行 ----
  const bench = buildBench(scene);
  bench.visible = false;
  const sitter = makeRanger();
  sitter.g.visible = false;
  scene.add(sitter.g);
  const sitLabel = makeLabel([{ text: '🥷 Collab Ranger', color: '#e1bee7' }], 0.75);
  sitLabel.position.y = 2.9;
  sitter.g.add(sitLabel);
  const sitBubble = createSpeechBubble(scene, { scale: 0.5 });
  let sitLine = 0;
  let sitTalk = 0;
  const walkable = (x, z, r) => isWalkable(x, z, r);
  const roam = createRoamer({ g: sitter.g, nodes: RANGER_NODES, edges: RANGER_EDGES, home: 'home', speed: 2.6, walkable, rest: [20, 45], pause: [3, 7], trips: [1, 3] });
  const rig = { phase: 0 };

  // ---- 狀態 ----
  let lift = 0; // 0–1：條鋼樑抬起幾多
  let presses = 0;
  let shakeT = 0;
  let seq = null; // 救出嚟嗰段：{ t }
  let helpT = 0;
  let myCols = [];
  const R = (x, z, rr) => ({ x, z, r: rr });
  const trapCols = [R(RX + 0.3, RZ + 0.4, 1.2), R(RX + 3.2, RZ - 0.4, 1.3), R(RX - 2.4, RZ - 0.6, 0.6)];
  const benchCols = [R(RANGER_HOME.x, RANGER_HOME.z - 1.1, 0.45), R(RANGER_HOME.x, RANGER_HOME.z + 1.1, 0.45), R(RANGER_HOME.x - 0.35, RANGER_HOME.z + 1.85, 0.25)];

  function setColliders(list) {
    for (const c of myCols) {
      const i = colliders.indexOf(c);
      if (i >= 0) colliders.splice(i, 1);
    }
    myCols = list;
    for (const c of myCols) colliders.push(c);
  }

  const savedNow = () => !!state.collabRangerSaved;
  function poseTrapped(time, near) {
    const av = trapped.g;
    resetPose(trapped);
    av.position.set(RX, 0.3 * SCALE, RZ);
    av.rotation.x = -Math.PI / 2 + LEAN + Math.sin(time * 6) * 0.02 * (lift > 0 ? 3 : 1);
    av.rotation.z = Math.sin(time * 3.1) * 0.06; // 扭嚟扭去想爬出嚟
    trapped.head.rotation.x = 0.95 + Math.sin(time * 1.7) * 0.08;
    trapped.head.rotation.y = Math.sin(time * 0.9) * 0.35;
    const [la, ra] = trapped.arms;
    if (near) {
      // 見到你：一隻手撐住，一隻手揮
      la.rotation.x = Math.PI * 0.78;
      ra.rotation.x = Math.PI * 0.95 + Math.sin(time * 9) * 0.15;
      ra.rotation.z = Math.sin(time * 9) * 0.5 - 0.3;
    } else {
      // 爬：兩隻手輪流向前拉
      la.rotation.x = Math.PI * 0.8 + Math.sin(time * 3) * 0.25;
      ra.rotation.x = Math.PI * 0.8 - Math.sin(time * 3) * 0.25;
    }
  }

  // 坐喺長櫈：對腳吊喺櫈邊郁嚟郁去，四圍望；你行近就望住你、揮手
  function poseSitting(time, pos) {
    const g = sitter.g;
    resetPose(sitter);
    const yaw = RANGER_HOME.yaw;
    const fwd = V(-Math.sin(yaw), 0, -Math.cos(yaw));
    const SEAT = 0.71 * SCALE; // 腳底 → 大髀底
    g.position.set(RANGER_HOME.x + fwd.x * 0.12, BENCH_TOP - SEAT, RANGER_HOME.z + fwd.z * 0.12);
    g.rotation.y = yaw;
    sitter.legs[0].rotation.x = 1.25 + Math.sin(time * 2.2) * 0.2;
    sitter.legs[1].rotation.x = 1.25 + Math.sin(time * 2.2 + 2.2) * 0.2;
    sitter.torso.rotation.x = Math.sin(time * 1.4) * 0.02 - 0.04;
    for (const [i, a] of sitter.arms.entries()) {
      a.rotation.x = 0.35;
      a.rotation.z = (i ? 1 : -1) * 0.18;
    }
    const dx = pos.x - g.position.x;
    const dz = pos.z - g.position.z;
    const dist = Math.hypot(dx, dz);
    let look = Math.sin(time * 0.45) * 0.6;
    if (dist < 9) {
      let a = Math.atan2(-dx, -dz) - yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      look = Math.max(-1.1, Math.min(1.1, a));
    }
    sitter.head.rotation.y = look;
    sitter.head.rotation.x = Math.sin(time * 0.7) * 0.06;
    if (dist < 6 || sitTalk > 0) {
      sitter.arms[1].rotation.x = -2.6;
      sitter.arms[1].rotation.z = 0.35 + Math.sin(time * 8) * 0.35;
    }
  }
  // 企／行：行路動畫（同 Boss 嘅 animateRig 一樣嘅擺法）
  function poseStanding(dt, time, s) {
    const g = sitter.g;
    const keepYaw = g.rotation.y;
    resetPose(sitter);
    g.rotation.y = keepYaw;
    rig.phase += dt * (4 + 8 * s.moving);
    const swing = Math.sin(rig.phase) * 0.8 * s.moving;
    sitter.legs[0].rotation.x = swing;
    sitter.legs[1].rotation.x = -swing;
    sitter.arms[0].rotation.x = -swing * 0.9;
    sitter.arms[1].rotation.x = swing * 0.9;
    g.position.y = Math.abs(Math.sin(rig.phase)) * 0.08 * s.moving;
    sitter.torso.rotation.y = Math.sin(time * 1.1) * 0.03;
    sitter.head.rotation.y = s.look || 0;
    sitter.head.rotation.x = s.moving ? 0 : Math.sin(time * 0.6) * 0.08;
    if (s.mode === 'wave' || sitTalk > 0) {
      sitter.arms[1].rotation.x = -2.7;
      sitter.arms[1].rotation.z = 0.35 + Math.sin(time * 8) * 0.4;
    } else if (!s.moving) {
      // 企定：手放喺腰（ninja 款）
      sitter.arms[0].rotation.z = -0.5;
      sitter.arms[1].rotation.z = 0.5;
      sitter.arms[0].rotation.x = sitter.arms[1].rotation.x = -0.2;
    }
  }

  function show() {
    const saved = savedNow();
    const present = gym.present && GYM_BROKEN;
    trapped.g.visible = present && !saved && !seq;
    name.visible = trapped.g.visible;
    sitter.g.visible = saved && !seq;
    bench.visible = saved;
    let want = [];
    if (present) want = want.concat(cols, seq || !saved ? trapCols : []);
    if (saved) want = want.concat(benchCols);
    if (want.length !== myCols.length || want.some((c, i) => c !== myCols[i])) setColliders(want);
  }

  function rescue() {
    seq = { t: 0, from: trapped.g.position.clone(), rot: trapped.g.rotation.x };
    state.collabRangerSaved = true;
    save();
    roam.stop();
    play('boom');
    play('tierUp');
    sparkleBurst(V(RX, 1.4, RZ - 1), 0xffd600, 34);
    puff(V(RX + 0.5, 0.6, RZ), 18);
    announce('🤝 You saved the COLLAB RANGER!');
  }

  // 抬樑嗰陣嘅塵
  const puffs = [];
  function puff(at, n = 8) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0xbdb3a3, transparent: true, opacity: 0.6, depthWrite: false }));
      m.position.copy(at).add(V((Math.random() - 0.5) * 2, Math.random() * 0.5, (Math.random() - 0.5) * 2));
      m.scale.setScalar(0.8 + Math.random() * 0.8);
      root.add(m);
      puffs.push({ m, v: V((Math.random() - 0.5) * 2, 0.6 + Math.random(), (Math.random() - 0.5) * 2), life: 1.2 });
    }
  }

  function pressLift() {
    if (seq || savedNow()) return;
    lift = Math.min(1, lift + 1 / LIFT_PRESSES);
    presses++;
    shakeT = 0.25;
    play(lift >= 1 ? 'slam' : 'hit');
    puff(V(RX + 0.5, 0.5, RZ - 0.4), 4);
    if (presses === 1) popup('💪 Press E again and again to lift the beam!');
    if (lift >= 1) rescue();
  }

  // 撳 E：講一句
  const SIT_LINES = () => [
    'Thanks for saving me, ranger! 🤝',
    'I found a comfy new bench! Sometimes I go for a walk around the Hub. 🚶',
    isIceForgeOpen() ? 'The ❄️ ICE FORGE is open! Go check it out! 🔨' : 'They are building an ❄️ ICE FORGE where the gym was. It opens on Sunday! 👀',
    state.collabSeen ? 'Remember the Secret Beach? THE COLLAB! 🌠' : 'Psst... have you found the Secret Beach yet? 🏖️',
    'Keep rescuing animals. I believe in you!',
  ];

  const tmp = V();
  return {
    interaction(pos) {
      if (seq) return null;
      if (gym.present && GYM_BROKEN) {
        const f = forge.interaction(pos);
        if (f) return f;
      }
      if (savedNow()) {
        if (sitter.g.visible && Math.hypot(pos.x - sitter.g.position.x, pos.z - sitter.g.position.z) < (roam.S.mode === 'home' ? 3.2 : 2.4)) { // 行緊就細圈啲（唔好搶咗附近攤位個 E）
          return {
            prompt: '<kbd>E</kbd> 🥷 Talk to the Collab Ranger',
            action: () => {
              const lines = SIT_LINES();
              sitBubble.draw(lines[sitLine % lines.length], '', { border: '#6a1b9a', rim: '#e1bee7', hintColor: '#6a1b9a' });
              sitLine++;
              sitTalk = 4.5;
              play('blip');
            },
          };
        }
        return null;
      }
      if (!gym.present || !GYM_BROKEN) return null;
      if (Math.hypot(pos.x - HEAD.x, pos.z - HEAD.z) < 3.4) {
        const n = Math.round(lift * LIFT_PRESSES);
        return { prompt: n ? `<kbd>E</kbd> 💪 LIFT! Keep pressing! (${n}/${LIFT_PRESSES})` : '<kbd>E</kbd> 💪 Lift the beam and save the trapped ranger!', action: pressLift };
      }
      return null;
    },
    // Gym（而家係 Ice Forge）大門前面嘅提示（main.js 用嚟代替「opens on ...」）
    doorPrompt: () => forge.doorPrompt(),
    forge,
    update(dt, time, pos) {
      root.visible = GYM_BROKEN;
      show();
      if (gym.present && GYM_BROKEN) forge.update(dt, time, pos);
      // 塵
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life -= dt;
        p.m.position.addScaledVector(p.v, dt);
        p.m.material.opacity = Math.max(0, p.life / 1.2) * 0.6;
        p.m.scale.multiplyScalar(1 + dt * 0.8);
        if (p.life <= 0) {
          p.m.removeFromParent();
          p.m.material.dispose();
          puffs.splice(i, 1);
        }
      }
      const dist = Math.hypot(pos.x - HEAD.x, pos.z - HEAD.z);
      // ---- 未救 ----
      if (trapped.g.visible) {
        lift = Math.max(0, lift - LIFT_DROP * dt);
        if (lift === 0) presses = 0;
        shakeT = Math.max(0, shakeT - dt);
        const sh = shakeT > 0 ? (Math.random() - 0.5) * 0.06 : 0;
        beam.rotation.z = REST - lift * 0.42 + sh;
        beam.position.y = PIVOT.y + sh;
        poseTrapped(time, dist < 14);
        // HELP! 泡泡（近先見）
        if (dist < 26) {
          helpT += dt;
          const lines = lift > 0 ? ['Ugh... HEAVY! Keep going!! 😣', 'Almost... PUSH!! 💪'] : ['HELP! I am stuck under this beam! 😫', 'Hey ranger! Over here! Get me out! 🙏', 'A beam fell on me while they were building the forge... HELP!'];
          bubbleAt.set(RX, 2.9 + Math.sin(time * 2) * 0.05, RZ - 2.2);
          bubble.sp.position.copy(bubbleAt).add(gym.holder.position);
          bubble.sp.visible = true;
          bubble.draw(lines[Math.floor(helpT / 3) % lines.length], dist < 3.4 || lift > 0 ? '' : '▶ walk over and press E', { border: '#c62828', rim: '#ffd54f', hintColor: '#b71c1c' });
        } else bubble.hide();
      } else if (!seq) {
        bubble.hide();
        if (savedNow()) beam.rotation.z = -0.95; // 救咗：條樑搭高咗
      }

      // ---- 救出嚟嗰段 ----
      if (seq) {
        seq.t += dt;
        const t = seq.t;
        const g = trapped.g;
        g.visible = true;
        resetPose(trapped);
        beam.rotation.z += (-0.95 - beam.rotation.z) * Math.min(1, dt * 6);
        const say = (text) => {
          bubble.sp.position.set(g.position.x, 3.4, g.position.z);
          bubble.sp.visible = true;
          bubble.draw(text, '', { border: '#6a1b9a', rim: '#e1bee7', hintColor: '#6a1b9a' });
        };
        if (t < 0.7) {
          const k = t / 0.7;
          g.position.set(RX, 0.3 * SCALE * (1 - k), RZ - 1.2 * k);
          g.rotation.x = (-Math.PI / 2 + LEAN) * (1 - k);
          say('WHOA!');
        } else if (t < 3) {
          g.rotation.set(0, Math.PI, 0); // 望住你（前院）
          g.position.set(RX, Math.abs(Math.sin((t - 0.7) * 5)) * 0.9, RZ - 1.2);
          trapped.head.rotation.x = -0.25;
          for (const a of trapped.arms) {
            a.rotation.x = Math.PI;
            a.rotation.z = (a === trapped.arms[0] ? -1 : 1) * (0.3 + Math.sin(t * 14) * 0.2);
          }
          say('I am FREE! THANK YOU, RANGER! 🎉');
          if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) sparkleBurst(V(RX, 2.6, RZ - 1.2), [0xffd600, 0x40c4ff, 0xe040fb][Math.floor(t * 2) % 3], 10);
        } else if (t < 6) {
          g.rotation.set(0, Math.PI, 0);
          g.position.set(RX, 0, RZ - 1.2);
          trapped.arms[1].rotation.x = -2.7;
          trapped.arms[1].rotation.z = 0.3 + Math.sin(t * 8) * 0.4;
          say("Come find me in the Hub! I'll be on my bench near the Owner's Garden! 🪵");
        } else if (t < 7.6) {
          const k = t - 6;
          g.rotation.set(0, 0, 0);
          g.position.set(RX - k * 1.2, Math.abs(Math.sin(k * 10)) * 0.15, RZ - 1.2 - k * 6);
          for (const [i, l] of trapped.legs.entries()) l.rotation.x = Math.sin(k * 14 + i * Math.PI) * 0.9;
          for (const [i, a] of trapped.arms.entries()) a.rotation.x = -Math.sin(k * 14 + i * Math.PI) * 0.9;
          bubble.hide();
        } else {
          sparkleBurst(tmp.copy(g.position).setY(1.4), 0xe040fb, 20);
          play('poof');
          popup("🥷 The Collab Ranger is waiting for you on his bench in the Hub (near the Owner's Garden)!");
          seq = null;
          g.visible = false;
          bubble.hide();
        }
      }

      // ---- 救咗：坐長櫈／周圍行 ----
      if (sitter.g.visible) {
        sitTalk = Math.max(0, sitTalk - dt);
        const s = roam.S;
        if (sitTalk > 0 && s.mode !== 'home') {
          // 講緊嘢：企定望住你
          const want = Math.atan2(-(pos.x - sitter.g.position.x), -(pos.z - sitter.g.position.z));
          sitter.g.rotation.y += Math.atan2(Math.sin(want - sitter.g.rotation.y), Math.cos(want - sitter.g.rotation.y)) * Math.min(1, dt * 6);
          poseStanding(dt, time, { mode: 'idle', moving: 0, look: 0 });
        } else {
          const wasHome = s.mode === 'home';
          roam.update(dt, time, pos);
          if (s.mode === 'home') {
            if (!wasHome) sitter.g.rotation.y = RANGER_HOME.yaw;
            poseSitting(time, pos);
          } else {
            if (wasHome) {
              // 啱啱起身：由長櫈前面開始行
              sitter.g.position.set(RANGER_NODES.home.x, 0, RANGER_NODES.home.z);
            }
            poseStanding(dt, time, s);
          }
        }
        const far = Math.hypot(pos.x - sitter.g.position.x, pos.z - sitter.g.position.z) > 14;
        if (sitTalk > 0 && !far) {
          sitBubble.sp.position.set(sitter.g.position.x, 3.6, sitter.g.position.z);
          sitBubble.sp.visible = true;
        } else sitBubble.hide();
      } else sitBubble.hide();
    },
    debug: {
      // 傳送去被困嘅 Ranger 前面（未打實驗室 Boss 都會當打咗，等 Ice Forge 出現）
      go(place = placePlayer) {
        labStatus.gone = true;
        parkGate.open = true;
        Object.assign(state, { labUnlocked: true, labVisited: true, labBossDefeated: true, labEndingSeen: true });
        if (lab.hammer) lab.hammer.g.visible = false; // 打贏咗 Boss：鎚仔冇咗（同 lab.js 開機嗰陣一樣）
        place?.(HEAD.x, 0, HEAD.z - 4, Math.PI);
        return 'walk forward and press E';
      },
      press: () => pressLift(), // 好似撳一下 E
      save: () => ((lift = 1), rescue()),
      sit(place = placePlayer) {
        state.collabRangerSaved = true;
        seq = null;
        roam.stop();
        place?.(RANGER_HOME.x + 4, 0, RANGER_HOME.z, Math.PI / 2);
      },
      roam: (target) => roam.go(target), // 即刻起身去行（可以俾 node 名：libS/libN/topW/ringNW/ringW/ringSW）
      home: () => roam.goHome(),
      get roamer() {
        return roam.S;
      },
      get where() {
        const p = sitter.g.position;
        return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), visible: sitter.g.visible };
      },
      reset() {
        state.collabRangerSaved = false;
        seq = null;
        lift = 0;
        roam.stop();
        save();
      },
      get lift() {
        return lift;
      },
      forge: {
        open: () => (forgeFlags.debug = true), // 唔理日子即刻開（唔存檔）
        lock: () => ((forgeFlags.debug = false), (state.iceForgeEarly = false)),
        get isOpen() {
          return isIceForgeOpen();
        },
        go(place = placePlayer) {
          labStatus.gone = true;
          parkGate.open = true;
          place?.(0, 0, 86, Math.PI);
        },
      },
    },
  };
}
