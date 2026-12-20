// 🍕 AFREAKY'S MINI GYM（Issue #41，2026-12-20 小朋友：「add a mini ranger gym built by Afreaky」）
// Hub 西南（Happy Machines 同 Luck Machine 中間，圖書館門口條直路一直行落嚟就到）一座細細嘅開放式木亭：
//   石地台 + 木柱 + 青瓦頂（同新圍牆一套樣，hubKit.js），前面掛「🍕 AFREAKY'S MINI GYM」牌
//   4 部機（企上去自動練，同大 Ranger Gym 一樣嘅做法 → gym.js registerGymStations；公仔動作 gymPoses.js）：
//     🏃 Mini Treadmill（Speed）· 🥊 Punching Bag（Speed）· 🏋️ Weights Bench（IQ）· 💪 Pull-up Bar（Speed + IQ）
//   數值喺 balance.js MINI_GYM_*（細過 Hub 跑步機／學生桌：佢哋每秒 1 次）
//   門口企住 🍕 Afreaky（snowBoss.js buildPizza），撳 E 講嘢（speechBubble.js）
// 唔郁嘅部分焊埋（一隻物料）；會郁嘅：跑步帶、沙包、槓鈴、Afreaky
//
// 用法（main.js）：const miniGym = buildMiniGym({ scene, play })
//   miniGym.interaction(pos) → { prompt, action } | null（E 掣）
//   miniGym.update(dt, time, camPos)
import * as THREE from 'three';
import { addCollider } from './world.js';
import { registerGymStations } from './gym.js';
import { benchBarY } from './gymPoses.js';
import { buildPizza } from './snowBoss.js';
import { createTalk } from './speechBubble.js';
import { makeSign, THEMES } from './signs.js';
import { queueMotionMerge } from './motionMerge.js';
import { createKit, look, PAT, kitMaterial } from './hubKit.js';
import { L, absorbIntoHubWall } from './hubWalls.js';
import { state } from './state.js';
import { MINI_GYM, AFREAKY_SPOT } from './miniGymShape.js';
import { boost } from './events.js';
import { WINTER_EVENT_ON } from './data/winter.js';
import {
  trainingGain, MINI_GYM_TREADMILL_MULTI, MINI_GYM_TREADMILL_EVERY, MINI_GYM_BAG_MULTI, MINI_GYM_BAG_EVERY,
  MINI_GYM_BENCH_MULTI, MINI_GYM_BENCH_EVERY, MINI_GYM_PULLUP_MULTI, MINI_GYM_PULLUP_EVERY,
} from './data/balance.js';

const PI = Math.PI;
const G = MINI_GYM;

const K = {
  floor: look(0xcbbca3, { r: 0.9, p: PAT.brick, s: 0.8 }),
  mat: look(0x2b2f36, { r: 0.85 }),
  rubber: look(0x1c1f24, { r: 0.7 }),
  steel: look(0xa7b3bd, { r: 0.3, m: 0.8 }),
  orange: look(0xff7a1a, { r: 0.5 }),
  neon: look(0xffb36b, { r: 0.4, e: 0xff8a1f, ei: 2.2 }),
  red: look(0xd83a3a, { r: 0.45 }),
};

export function buildMiniGym({ scene, play = () => {} }) {
  const kit = createKit({ snow: WINTER_EVENT_ON });
  const live = new THREE.Group();
  live.name = 'miniGymLive';
  scene.add(live);

  // ---------- 🛖 木亭 ----------
  const { minX, maxX, minZ, maxZ, cx, cz } = G;
  const w = maxX - minX;
  const d = maxZ - minZ;
  kit.box(w + 0.6, 0.04, d + 0.6, cx, 0.02, cz, 0, L.footStone); // 好薄：唔使做石台，行上去腳唔會陷落去
  kit.box(w, 0.03, d, cx, 0.045, cz, 0, K.floor);
  kit.box(w - 1.2, 0.02, d - 1.2, cx, 0.07, cz + 0.2, 0, K.mat); // 膠地墊
  // 柱（四角 + 前面、側面中間）
  const H = G.h;
  const posts = [[minX, minZ], [maxX, minZ], [minX, maxZ], [maxX, maxZ], [minX, cz], [cx, maxZ], [maxX, cz]]; // 前面（北）正中唔放柱：圖書館條路直入
  for (const [x, z] of posts) {
    kit.box(0.5, 0.35, 0.5, x, 0.28, z, 0, L.lightStone);
    kit.box(0.32, H, 0.32, x, 0.1 + H / 2, z, 0, L.timber);
    addCollider(x, z, 0.32);
  }
  // 橫樑
  for (const z of [minZ, maxZ]) kit.box(w + 0.4, 0.3, 0.3, cx, H + 0.1, z, 0, L.timber);
  for (const x of [minX, maxX]) kit.box(0.3, 0.3, d + 0.4, x, H + 0.1, cz, 0, L.timber);
  kit.box(w, 0.22, 0.22, cx, H + 0.05, 42.6, 0, L.timber); // 掛沙包嗰條樑（東西走向）
  // 後面、西面矮木牆（半身高，白灰木框）
  kit.box(w, 1.1, 0.16, cx, 0.65, maxZ - 0.05, 0, L.plaster);
  kit.box(0.16, 1.1, d, minX + 0.05, 0.65, cz, 0, L.plaster);
  kit.box(w + 0.1, 0.12, 0.24, cx, 1.24, maxZ - 0.05, 0, L.timber);
  kit.box(0.24, 0.12, d + 0.1, minX + 0.05, 1.24, cz, 0, L.timber);
  // 瓦頂（兩邊斜，屋脊東西走向）
  const sl = 0.42;
  const half = d / 2 + 0.35; // 屋簷唔好伸太出（西南角近牆）
  const rw = half / Math.cos(sl);
  for (const s of [-1, 1]) kit.box(w + 0.7, 0.14, rw, cx, H + 0.3 + (half / 2) * Math.tan(sl), cz + s * (half / 2), 0, L.roof, s * sl);
  kit.box(w + 0.8, 0.16, 0.3, cx, H + 0.32 + half * Math.tan(sl), cz, 0, L.ridge);
  // 燈籠（前面兩角）
  for (const x of [minX + 0.2, maxX - 0.2]) {
    kit.box(0.06, 0.3, 0.06, x, H - 0.2, minZ - 0.2, 0, L.iron);
    kit.box(0.26, 0.34, 0.26, x, H - 0.55, minZ - 0.2, 0, L.lantern);
    kit.cone(0.26, 0.2, 4, x, H - 0.3, minZ - 0.2, L.iron, PI / 4);
  }

  const stations = [];
  const updates = [];
  // 會郁嘅零件（跑步帶間條、沙包、槓鈴）全部放喺 rig：motionMerge.js 公仔模式焊做一舊（每個 Group = 一個關節）
  const rig = new THREE.Group();
  rig.name = 'miniGymRig';
  live.add(rig);
  const mats = new Map();
  const part = (parent, geo, color, x, y, z, extra = {}) => {
    const key = color + JSON.stringify(extra);
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra }));
    const m = new THREE.Mesh(geo, mats.get(key));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // ---------- 🏃 Mini Treadmill（沿 z，人面向北）----------
  {
    const x = -28.2;
    const z = 39.0;
    kit.box(1.7, 0.3, 3.2, x, 0.3, z, 0, K.rubber);
    for (const s of [-1, 1]) {
      kit.box(0.08, 0.08, 3.2, x + s * 0.82, 0.47, z, 0, K.neon);
      kit.box(0.1, 1.5, 0.1, x + s * 0.75, 1.15, z - 1.45, 0, K.steel);
      kit.box(0.09, 0.09, 1.2, x + s * 0.75, 1.85, z - 0.9, 0, K.steel);
    }
    kit.box(1.6, 0.6, 0.3, x, 2.0, z - 1.55, 0, K.rubber, -0.3);
    kit.box(1.2, 0.36, 0.04, x, 2.05, z - 1.39, 0, look(0x00e5ff, { r: 0.3, e: 0x00b8d4, ei: 1.6 }), -0.3);
    // 跑步帶：黑色帶（焊埋）+ 一組橙色間條（郁：每格向後移，0.4 米一個循環，兩頭有滾筒蓋住）
    kit.box(1.3, 0.02, 2.9, x, 0.46, z + 0.1, 0, look(0x1b1b1b, { r: 0.8 }));
    for (const dz of [-1.38, 1.58]) kit.cyl(0.11, 0.11, 1.36, 10, x, 0.5, z + dz, K.steel, 0, 0, PI / 2);
    const stripes = new THREE.Group();
    stripes.position.set(x, 0.475, z + 0.1);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.6 });
    for (let k = 0; k < 7; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.012, 0.09), stripeMat);
      m.position.z = -1.2 + k * 0.4;
      stripes.add(m);
    }
    rig.add(stripes);
    addCollider(x, z - 1.75, 0.6);
    const st = {
      kind: 'treadmill', world: true, name: 'Mini Treadmill', x, z, standHeight: 0.46,
      enterText: "🍕 Afreaky's Mini Treadmill! Run, Ranger, run!",
      inZone: (px, pz) => Math.abs(px - x) < 0.75 && pz > z - 1.3 && pz < z + 1.6,
      every: () => MINI_GYM_TREADMILL_EVERY,
      gain: () => [{ key: 'speed', label: 'Speed', amount: MINI_GYM_TREADMILL_MULTI * trainingGain(state.treadmillLevel, 'speed') * boost.train }],
      active: false,
    };
    stations.push(st);
    let beltT = 0;
    updates.push((dt) => {
      beltT += dt * (st.active ? 4 : 0.3);
      stripes.position.z = z + 0.1 + (beltT % 0.4);
    });
  }

  // ---------- 🥊 Punching Bag（掛喺樑，人企北面打）----------
  {
    const x = -27.8;
    const bagZ = 42.6;
    const standZ = bagZ - 1.35;
    const top = 3.6; // 沙包高度同人啱（亭高咗：條鏈由樑吊落嚟）
    kit.box(0.05, H - top, 0.05, x, (H + top) / 2, bagZ, 0, L.iron);
    const pivot = new THREE.Group();
    pivot.position.set(x, top, bagZ);
    part(pivot, new THREE.CylinderGeometry(0.02, 0.02, 1.0, 4), 0x2a2b30, 0, -0.5, 0);
    part(pivot, new THREE.CylinderGeometry(0.42, 0.42, 1.5, 10), 0xd83a3a, 0, -1.75, 0);
    part(pivot, new THREE.CylinderGeometry(0.44, 0.44, 0.18, 10), 0x1c1f24, 0, -1.05, 0);
    part(pivot, new THREE.CylinderGeometry(0.44, 0.44, 0.16, 10), 0x1c1f24, 0, -2.45, 0);
    part(pivot, new THREE.BoxGeometry(0.5, 0.2, 0.02), 0xffffff, 0, -1.75, 0.43);
    rig.add(pivot);
    for (const s of [-1, 1]) kit.box(0.24, 0.03, 0.4, x + s * 0.25, 0.17, standZ + (s > 0 ? 0.2 : -0.12), 0, look(0xffd600, { r: 0.6 }));
    addCollider(x, bagZ, 0.55);
    const st = {
      kind: 'bag', world: true, name: 'Punching Bag', x, z: bagZ, standZ, standHeight: 0, punchT: 1, hand: 0,
      enterText: '🥊 Jab, jab, POW! (Mini Gym)',
      inZone: (px, pz) => Math.hypot(px - x, pz - standZ) < 0.9,
      every: () => MINI_GYM_BAG_EVERY,
      gain: () => [{ key: 'speed', label: 'Speed', amount: MINI_GYM_BAG_MULTI * trainingGain(state.treadmillLevel, 'speed') * boost.train }],
      active: false,
    };
    stations.push(st);
    let swing = 0;
    let vel = 0;
    let wait = 0;
    let hit = true;
    updates.push((dt, time) => {
      if (st.active) {
        st.punchT += dt;
        if (st.punchT > wait) {
          st.punchT = 0;
          st.hand = st.hand ? 0 : 1;
          wait = 0.42 + Math.random() * 0.25;
          hit = false;
        }
        if (!hit && st.punchT >= 0.12) {
          hit = true;
          vel -= 1.1;
        }
      } else st.punchT = 1;
      vel += (-swing * 9 - vel * 1.6) * dt;
      swing += vel * dt;
      pivot.rotation.x = -swing * 0.12 + Math.cos(time * 1.1) * 0.02;
    });
  }

  // ---------- 🏋️ Weights Bench（臥推，頭向北）----------
  {
    const x = -23.3;
    const z = 38.6;
    kit.box(1.0, 0.3, 3.4, x, 0.8, z + 0.6, 0, K.rubber);
    kit.box(1.05, 0.1, 3.45, x, 0.62, z + 0.6, 0, K.orange);
    for (const dz of [-0.8, 2.0]) kit.box(0.7, 0.62, 0.26, x, 0.31, z + dz, 0, K.steel);
    for (const s of [-1, 1]) {
      kit.box(0.14, 2.3, 0.14, x + s * 1.0, 1.15, z - 1.2, 0, K.steel);
      kit.box(0.34, 0.1, 0.26, x + s * 1.0, 2.1, z - 1.05, 0, K.steel);
    }
    const bar = new THREE.Group();
    bar.position.set(x, 2.25, z - 1.05);
    const side = (g) => g.rotateZ(PI / 2);
    part(bar, side(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 8)), 0xa7b3bd, 0, 0, 0, { metalness: 0.8, roughness: 0.3 });
    for (const sx of [-1, 1]) {
      part(bar, side(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14)), 0x1c1f24, sx * 1.35, 0, 0);
      part(bar, side(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 14)), 0x1c1f24, sx * 1.52, 0, 0);
      part(bar, side(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 8)), 0xff7a1a, sx * 1.62, 0, 0);
    }
    rig.add(bar);
    addCollider(x - 1.0, z - 1.2, 0.25);
    addCollider(x + 1.0, z - 1.2, 0.25);
    const st = {
      kind: 'bench', world: true, name: 'Weights Bench', x, z, standHeight: 0, lift: 0,
      enterText: '🏋️ Lift! Strong body, smart brain! (Mini Gym)',
      inZone: (px, pz) => Math.abs(px - x) < 0.8 && pz > z - 0.6 && pz < z + 2.4,
      every: () => MINI_GYM_BENCH_EVERY,
      gain: () => [{ key: 'iq', label: 'IQ', amount: MINI_GYM_BENCH_MULTI * trainingGain(state.tableLevel) * boost.train }],
      active: false,
    };
    stations.push(st);
    let t = 0;
    updates.push((dt) => {
      t = st.active ? t + dt : 0;
      const k = (t % 2) / 2;
      st.lift = st.active ? (k < 0.45 ? Math.sin(((k / 0.45) * PI) / 2) : Math.cos((((k - 0.45) / 0.55) * PI) / 2)) : 0;
      const target = st.active ? benchBarY(st.lift) : 2.25;
      bar.position.y += (target - bar.position.y) * Math.min(1, dt * (st.active ? 30 : 4));
    });
  }

  // ---------- 💪 Pull-up Bar（兩條柱 + 一條槓，人面向北）----------
  {
    const x = -23.3;
    const z = 43.5;
    for (const s of [-1, 1]) {
      kit.box(0.14, 2.95, 0.14, x + s * 1.0, 1.48, z, 0, K.steel);
      kit.box(0.4, 0.12, 0.4, x + s * 1.0, 0.2, z, 0, K.rubber);
    }
    kit.cyl(0.05, 0.05, 2.2, 8, x, 2.86, z, K.steel, 0, 0, PI / 2);
    for (const s of [-1, 1]) kit.cyl(0.07, 0.07, 0.3, 8, x + s * 0.42, 2.86, z, K.orange, 0, 0, PI / 2); // 握位
    kit.box(1.4, 0.03, 1.0, x, 0.17, z, 0, look(0xffd600, { r: 0.6 }));
    addCollider(x - 1.0, z, 0.22);
    addCollider(x + 1.0, z, 0.22);
    const st = {
      kind: 'pullup', world: true, name: 'Pull-up Bar', x, z, standHeight: 0, pull: 0,
      enterText: '💪 Pull-ups! Up, up, UP! (Mini Gym)',
      inZone: (px, pz) => Math.abs(px - x) < 0.75 && Math.abs(pz - z) < 0.6,
      every: () => MINI_GYM_PULLUP_EVERY,
      gain: () => [
        { key: 'speed', label: 'Speed', amount: MINI_GYM_PULLUP_MULTI * trainingGain(state.treadmillLevel, 'speed') * boost.train },
        { key: 'iq', label: 'IQ', amount: MINI_GYM_PULLUP_MULTI * trainingGain(state.tableLevel) * boost.train },
      ],
      active: false,
    };
    stations.push(st);
    let t = 0;
    updates.push((dt) => {
      t = st.active ? t + dt : 0;
      const k = (t % 1.6) / 1.6;
      const target = st.active ? Math.sin(k * PI) : 0;
      st.pull += (target - st.pull) * Math.min(1, dt * 12);
    });
  }
  registerGymStations(stations);
  queueMotionMerge(rig, null, { rig: true, joints: 'groups', maxTries: 40 });

  // ---------- 🍕 Afreaky（snowBoss.js buildPizza）：企定喺門口，焊入同一舊（顏色寫落頂點，唔使自己幾十個 draw call）----------
  const pizza = buildPizza();
  pizza.scale.setScalar(0.95);
  pizza.position.set(AFREAKY_SPOT.x, 0, AFREAKY_SPOT.z);
  pizza.rotation.y = Math.atan2(-25.6 - AFREAKY_SPOT.x, 30 - AFREAKY_SPOT.z); // 望住圖書館條路行落嚟嘅人
  kit.addObject(pizza);
  addCollider(AFREAKY_SPOT.x, AFREAKY_SPOT.z, 0.8);

  // 唔郁嘅部分焊入隔籬嗰舊新圍牆（hubWalls.js，同一隻物料）→ 成座 Mini Gym 唔使多一個 draw call
  const gymGeo = kit.geometry();
  if (!absorbIntoHubWall(scene, gymGeo, cx, cz)) {
    const m = new THREE.Mesh(gymGeo, kitMaterial({ snow: WINTER_EVENT_ON }));
    m.castShadow = m.receiveShadow = true;
    m.name = 'miniGym';
    scene.add(m);
  }

  // ---------- 🪧 大牌 ----------
  const sign = makeSign([{ text: "🍕 AFREAKY'S MINI GYM", size: 0.38 }, { text: 'Built for you, Ranger! Stand on a machine to train', size: 0.17 }], 6.6, 1.25, THEMES.orange);
  sign.position.set(cx, H + 0.95, minZ - 0.42);
  sign.rotation.y = PI;
  sign.rotation.x = -0.12;
  live.add(sign);

  const anchor = new THREE.Vector3(AFREAKY_SPOT.x, 3.7, AFREAKY_SPOT.z);
  const talk = createTalk({ scene, play, anchor: () => anchor });
  const near = (pos, r = 3.6) => Math.hypot(pos.x - AFREAKY_SPOT.x, pos.z - AFREAKY_SPOT.z) < r;
  const LINES = [
    "🍕 Hey Ranger! I built this Mini Gym for you. Train here!",
    '🏃 Treadmill and 🥊 Punching Bag = Speed. 🏋️ Weights = IQ. 💪 Pull-ups = both!',
    'It is a MINI gym, so it is a bit slower than the big Treadmills and Student Tables. Have fun! 🍕',
  ];

  return {
    stations,
    interaction(pos) {
      if (!near(pos)) return null;
      if (!talk.on) return { prompt: '<kbd>E</kbd> 🍕 Talk to Afreaky', action: () => talk.start(LINES) };
      if (talk.lineDone() && talk.atLast()) return { prompt: '<kbd>E</kbd> 👋 Bye, Afreaky!', action: () => talk.end() };
      return { prompt: '<kbd>E</kbd> 💬 Next', action: () => talk.next() };
    },
    update(dt, time, camPos) {
      if (talk.on && camPos && !near(camPos, 9)) talk.end();
      talk.update(dt);
      // 唔喺附近就唔郁（慳啲）
      if (camPos && Math.hypot(camPos.x - cx, camPos.z - cz) > 60) return;
      for (const u of updates) u(dt, time);
    },
  };
}
