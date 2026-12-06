// 🏚️ 壓爛咗嘅 RANGER GYM + 🥷 被困嘅 Collab Ranger（Issue #33，小朋友：
//   「MAKE THE RANGER GYM LOOK CRUSHED BROKEN WITH THE SECRET COLLAB RANGER STUCK THERE YOU CAN INTERACT WITH HIM
//    AND SAVE HIM HE'LL JUST SIT ON TOP OF WHERE THE HAMMER IS」）
//
// - GYM_BROKEN = true：gym.broken → 正常 Gym 收埋（gym.js 嘅 body）、gym.open 永遠 false（啲機唔會加 Speed／IQ），
//   門外去秘密沙灘嘅傳送門照用得。Admin Abuse 講過「the ranger gym is closed for another thing coming soon」
// - 廢墟（世界座標，Gym 佔 x -18.5…18.5、z 100…136，大門喺 (0, 100) 向住前院 -z）：
//   爛牆（高低唔齊、有啲斜咗）、塌咗嘅屋頂板、屈咗嘅鋼樑、跌落嚟嘅 RANGER GYM 大牌、封咗嘅大門、
//   碎石堆、爛咗嘅跑步機／啞鈴／沙包、警告膠帶 + 雪糕筒、DANGER 牌、塵、斷電線閃火花
// - Collab Ranger（秘密沙灘嗰個神秘人，同一個 ninja 皮膚）俾鋼樑壓住喺大門右邊碎石堆前面，伸手求救，頭頂「HELP!」泡泡
//   撳 E 好多下抬起條鋼樑（唔撳會慢慢跌返落去）→ 救咗佢：企起身、跳、多謝你 → 跑走 → 之後永遠坐喺 Hub 鎚仔石台上面
// - state.collabRangerSaved
// 測試：game.collabRanger.go() / .save() / .sit() / .reset() / .fix()

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { colliders, parkGate } from './world.js';
import { makeSign, makeLabel, THEMES } from './signs.js';
import { buildAvatar, applyRangerSkin } from './thirdPerson.js';
import { RANGER_SKINS } from './skins.js';
import { createSpeechBubble } from './speechBubble.js';
import { HAMMER_SPOT, labStatus } from './labShape.js';
import { gym } from './gym.js';
import { sparkleBurst, lab } from './lab.js';
import { state, save } from './state.js';

export const GYM_BROKEN = true; // false = Gym 變返正常（之後「coming soon」嘅新嘢做好就可以改）
const LIFT_PRESSES = 8; // 撳幾多下 E 先抬得起條鋼樑
const LIFT_DROP = 0.13; // 唔撳嘅時候每秒跌返幾多（0–1）

// 被困位置：大門右邊塌咗嗰段牆前面（前院入面）；佢對腳喺 (RX, RZ)，個頭向住前院（-z）
const RX = 7;
const RZ = 98.2;
const LEAN = 0.45; // 上身撐起幾多（弧度）
const SCALE = 1.15; // 同秘密沙灘嗰個一樣大
const HEAD = new THREE.Vector3(RX, 0, RZ - 2.15 * SCALE * Math.cos(LEAN)); // 救佢要企近佢個頭

const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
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
const rbox = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.18);
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let softDot = null;
const dotTexture = () =>
  (softDot ??= canvasTex(64, 64, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
  }));

const CREAM = 0xe8e0cf;
const TEAL = 0x00a08a;
const ORANGE = 0xff6d00;
const DARK = 0x263238;
const STEEL = 0x546e7a;
const CONCRETE = [0x9e9e9e, 0x8a8a8a, 0xb0aca4, 0x7b7b7b];

// ================= 廢墟 =================
function buildRuins(root, updates) {
  const rnd = seeded(3333);
  const r = (a, b) => a + rnd() * (b - a);
  const cream = mat(CREAM);
  const teal = mat(TEAL);
  const orange = mat(ORANGE, { roughness: 0.5 });
  const steel = mat(STEEL, { metalness: 0.6, roughness: 0.45 });
  const rust = mat(0x8d5a3b, { metalness: 0.4, roughness: 0.7 });
  const crack = mat(0x3e3a36);
  const WH = 8; // 原本牆高
  const solid = []; // 唔郁嘅 mesh：結尾一次過放入 root

  // 地板（爛地墊 + 灰塵）
  add(root, box(37, 0.14, 36), mat(0x4a4f52), 0, 0.07, 118, false);
  for (let i = 0; i < 40; i++) add(root, box(r(1, 4), 0.03, r(1, 4)), mat(0x6f6a62), r(-17, 17), 0.15, r(101, 135), false).rotation.y = r(0, 3);

  // ---- 爛牆：一段段（約 1.85 米闊），每段高低唔同，有啲斜咗 ----
  // along：'x'（前／後牆，沿 x 行）或 'z'（左右牆）；hf(t) 俾返嗰度幾高（0 = 冇牆）；out = 牆外面方向（裂紋貼喺嗰邊）
  function wallRun(along, fixed, from, to, hf, out, tiltF = () => 0) {
    const n = Math.round(Math.abs(to - from) / 1.85);
    const seg = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const t = from + seg * (i + 0.5);
      let h = hf(t);
      if (h <= 0.05) continue;
      h = Math.min(WH, h);
      const g = new THREE.Group();
      const w = Math.abs(seg) + 0.04;
      const [sx, sz] = along === 'x' ? [w, 1] : [1, w];
      if (along === 'x') g.position.set(t, 0, fixed);
      else g.position.set(fixed, 0, t);
      add(g, box(sx, h, sz), cream, 0, h / 2, 0);
      if (h > 1.3) add(g, box(sx + 0.06, 1.2, sz + 0.1), teal, 0, 0.6, 0);
      if (h > WH - 1.2) add(g, box(sx + 0.06, 0.7, sz + 0.1), orange, 0, WH - 1.6, 0);
      // 爛口：頂上一兩嚿斜咗嘅牆碎
      if (h > 1) {
        const k = add(g, box(sx * r(0.4, 0.8), r(0.4, 1), sz * 0.95), cream, (along === 'x' ? r(-0.4, 0.4) : 0), h + 0.15, (along === 'z' ? r(-0.4, 0.4) : 0));
        k.rotation.set(r(-0.4, 0.4), r(-0.3, 0.3), r(-0.5, 0.5));
      }
      // 裂紋（之字）
      if (h > 3 && rnd() < 0.7) {
        let cy = h - 0.2;
        let cx = r(-0.5, 0.5);
        for (let k = 0; k < 4 && cy > 1.4; k++) {
          const len = r(0.7, 1.4);
          const a = r(-0.8, 0.8);
          const off = 0.52 * out;
          const m = along === 'x' ? add(g, box(0.07, len, 0.04), crack, cx, cy - len / 2, off, false) : add(g, box(0.04, len, 0.07), crack, off, cy - len / 2, cx, false);
          m.rotation[along === 'x' ? 'z' : 'x'] = a;
          cy -= len * Math.cos(a);
          cx += Math.sin(a) * len * 0.5;
        }
      }
      const tilt = tiltF(t);
      if (tilt) g.rotation[along === 'x' ? 'x' : 'z'] = tilt;
      solid.push(g);
    }
  }
  const jag = (base, amp) => base - rnd() * amp;
  // 前牆（z = 100）：大門左邊仲企得穩（但頂爛咗）；右邊 3.5–13 塌晒變碎石；最右嗰段向外斜
  wallRun('x', 100, -18.5, -3.4, (x) => jag(x < -14 ? 7.6 : 6.8, 2.2), -1, (x) => (x > -9 ? -0.05 : 0));
  wallRun('x', 100, 3.4, 18.5, (x) => (x < 4.6 ? 4.2 : x < 13 ? r(0.3, 1.4) : jag(7.4, 1.6)), -1, (x) => (x > 14 ? -0.12 : 0));
  // 後牆（z = 136）：左邊冧咗，右邊高高低低
  wallRun('x', 136, -18.5, 18.5, (x) => (x < -5 ? r(0.4, 2.2) : jag(7.8, 3)), 1);
  // 左牆（x = -18.5）：中間一段向入面瞓低
  wallRun('z', -18.5, 100, 136, (z) => (z > 128 ? r(0.5, 2) : jag(7.6, 2.4)), -1, (z) => (z > 108 && z < 122 ? -0.22 : 0));
  // 右牆（x = 18.5）：中間穿咗個大窿
  wallRun('z', 18.5, 100, 136, (z) => (z > 113 && z < 123 ? r(0, 1.2) : jag(7.8, 2)), 1, (z) => (z > 124 && z < 130 ? 0.1 : 0));

  // ---- 塌咗嘅屋頂：大塊石屎板，一邊搭住牆頂，一邊插落地 ----
  const slabMat = mat(0x8f9295, { roughness: 0.95 });
  const slabRim = mat(0x5f6366);
  const slab = (x, y, z, w, d, rx, rz, ry = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(rx, ry, rz);
    add(g, box(w, 0.4, d), slabMat, 0, 0, 0);
    add(g, box(w + 0.1, 0.12, 0.3), slabRim, 0, -0.18, d / 2 - 0.15);
    add(g, box(w + 0.1, 0.12, 0.3), slabRim, 0, -0.18, -d / 2 + 0.15);
    // 鋼筋（屈咗凸出嚟）
    for (let i = 0; i < 4; i++) {
      const bar = add(g, box(0.06, 0.06, r(1, 2.2)), rust, r(-w / 2, w / 2), 0, d / 2 + 0.6, false);
      bar.rotation.set(r(-0.6, 0.3), r(-0.4, 0.4), 0);
    }
    solid.push(g);
  };
  slab(-9, 3.6, 109, 12, 10, 0.55, 0.12, 0.1); // 前面左邊（由前牆頂斜落嚟）
  slab(9, 3.2, 112, 11, 11, -0.48, -0.1, -0.15);
  slab(-6, 2.4, 124, 13, 10, -0.32, 0.35, 0.3);
  slab(8, 4.2, 129, 12, 9, 0.62, 0.05, -0.2);
  slab(0, 1.4, 118, 9, 9, 0.12, -0.2, 0.7); // 中間跌晒落地嗰塊
  slab(14, 5.6, 104, 6, 6, -0.25, 0.5, 0.2); // 前右邊仲吊喺半空

  // ---- 屈咗嘅鋼樑：兩段，中間屈一屈；有啲凸出牆頂（外面望到個爛屋頂輪廓）----
  const bent = (a, b, c, thick = 0.5) => {
    for (const [p, q] of [[a, b], [b, c]]) {
      const P = V(...p);
      const Q = V(...q);
      const len = P.distanceTo(Q);
      const m = add(root, box(thick, thick * 1.3, len), steel, (P.x + Q.x) / 2, (P.y + Q.y) / 2, (P.z + Q.z) / 2);
      m.lookAt(Q); // 沿住 P→Q（box 長邊係 z）
    }
    // 屈位：一粒螺絲板
    add(root, box(thick * 1.6, thick * 1.6, thick * 1.6), mat(0x37474f, { metalness: 0.6 }), ...b);
  };
  bent([-17, 8.3, 104], [-8, 6.2, 112], [-3, 0.5, 116]);
  bent([17, 8.4, 108], [9, 7.4, 117], [4, 0.6, 121]);
  bent([-12, 8.6, 134], [-4, 9.8, 128], [3, 6, 124]); // 向上翹出牆頂
  bent([14, 8.2, 133], [11, 11.2, 128], [9, 12.6, 125], 0.4); // 斷咗向天
  bent([-17.5, 8.1, 124], [-11, 4.2, 126], [-8, 0.5, 130]);

  // ---- 大門：門框一邊倒咗、木板打交叉封住、玻璃碎、警告膠帶 ----
  const half = 3.4;
  add(root, rbox(1.2, 6.4, 1.2), orange, -half - 0.2, 3.2, 99.8).rotation.z = 0.06; // 左門框（仲企得）
  const fallen = add(root, rbox(1.2, 6.4, 1.2), orange, 1.6, 2.4, 99.3); // 右門框倒咗，斜住搭喺左邊
  fallen.rotation.z = 1.05;
  const lintel = add(root, rbox(1.3, 0.9, 8.8), orange, -0.2, 1.3, 98.9);
  lintel.rotation.set(0, Math.PI / 2, 0.22); // 門頂橫樑跌咗落嚟
  // 爛玻璃門（瞓喺地下）
  const glass = new THREE.MeshStandardMaterial({ color: 0x81d4fa, transparent: true, opacity: 0.5, roughness: 0.05, metalness: 0.2 });
  const door = add(root, box(3.2, 0.12, 4.4), glass, -1.8, 0.35, 97.2, false);
  door.rotation.set(0.12, 0.3, 0.05);
  add(root, box(3.3, 0.18, 0.3), mat(DARK), -1.8, 0.4, 95.1).rotation.y = 0.3;
  for (let i = 0; i < 26; i++) {
    const s = add(root, new THREE.TetrahedronGeometry(r(0.08, 0.25)), glass, r(-3.5, 2), 0.08, r(95.5, 99.5), false);
    s.rotation.set(r(0, 3), r(0, 3), r(0, 3));
  }
  // 木板交叉（封門）
  const wood = mat(0x8d6e63);
  for (const [a, y] of [[0.45, 3.2], [-0.45, 3.2], [0, 1.6]]) {
    const p = add(root, box(7.6, 0.45, 0.15), wood, 0, y, 100.6);
    p.rotation.z = a;
    for (const s of [-1, 1]) add(p, box(0.1, 0.1, 0.06), mat(0x424242, { metalness: 0.8 }), s * 3.4, 0, -0.1, false);
  }

  // ---- 跌落嚟嘅 RANGER GYM 大牌：一邊仲掛住，一邊跌咗落嚟，有裂紋 ----
  const signG = new THREE.Group();
  signG.position.set(-4.2, 4.3, 98.6);
  signG.rotation.set(-0.12, Math.PI + 0.1, -0.42); // 右邊（世界 +x）仲掛喺牆頂，左邊插落碎石
  root.add(signG);
  add(signG, box(16.4, 4.3, 0.6), mat(DARK), 0, -2.2, -0.38);
  const big = makeSign([{ text: '💪 RANGER GYM', size: 0.48 }, { text: 'Get faster · Get smarter', size: 0.2, color: '#ffe0b2' }], 16, 3.8, THEMES.orange);
  big.position.set(0, -2.2, 0.1);
  signG.add(big);
  for (let i = 0; i < 5; i++) {
    const c = add(signG, box(0.09, r(1, 2.4), 0.05), crack, r(-7, 7), -2.2 + r(-0.8, 0.8), 0.14, false);
    c.rotation.z = r(-0.9, 0.9);
  }
  // 吊住個牌嗰條斷鏈
  for (let i = 0; i < 7; i++) {
    const l = add(root, new THREE.TorusGeometry(0.12, 0.04, 6, 10), mat(0x9e9e9e, { metalness: 0.8 }), 2.2 + i * 0.05, 9.4 - i * 0.24, 99.2, false);
    l.rotation.y = i % 2 ? Math.PI / 2 : 0;
  }

  // ---- 碎石堆 ----
  const chunks = [];
  const pile = (cx, cz, rad, n, hMax, spillZ = 0) => {
    for (let i = 0; i < n; i++) {
      const a = r(0, Math.PI * 2);
      const d = Math.sqrt(rnd()) * rad;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d * (spillZ && Math.sin(a) < 0 ? spillZ : 1);
      const y = Math.max(0.2, hMax * (1 - d / rad) * r(0.6, 1));
      const kind = rnd();
      let m;
      if (kind < 0.55) m = add(root, new THREE.DodecahedronGeometry(r(0.35, 0.9), 0), mat(CONCRETE[i % 4], { flatShading: true }), x, y * 0.85, z);
      else if (kind < 0.85) {
        m = add(root, box(r(0.8, 1.8), r(0.4, 0.8), r(0.6, 1.2)), rnd() < 0.5 ? cream : mat(CONCRETE[(i + 1) % 4]), x, y, z);
        if (rnd() < 0.3) add(m, box(m.geometry.parameters.width + 0.04, 0.3, m.geometry.parameters.depth + 0.04), rnd() < 0.5 ? teal : orange, 0, -0.1, 0);
      } else m = add(root, box(0.07, 0.07, r(1.2, 2.4)), rust, x, y + 0.3, z, false); // 鋼筋
      m.rotation.set(r(-1, 1), r(0, 3), r(-1, 1));
      chunks.push(m);
    }
  };
  pile(10.8, 100, 3.8, 60, 2.6, 0.6); // 前牆塌咗嗰度（瀉出前院）
  pile(6, 101.5, 3, 24, 1.6); // 佢對腳後面
  pile(-12, 135.5, 6, 60, 2.2); // 後面左角
  pile(18.5, 118, 4, 40, 2); // 右牆個窿
  pile(-2, 117, 7, 60, 2.4); // 中間
  pile(-13, 112, 4, 30, 1.6);
  pile(-15.5, 99.2, 2.2, 14, 1); // 前牆左邊腳

  // ---- 爛咗嘅 Gym 機（由塌咗嗰度望得入去）----
  // 跑步機：反轉咗瞓喺碎石上
  const tm = new THREE.Group();
  tm.position.set(10.5, 1.6, 103.5);
  tm.rotation.set(0.5, 0.6, 2.4);
  add(tm, rbox(2.2, 0.5, 4.6), mat(0x37474f), 0, 0, 0);
  add(tm, box(1.8, 0.08, 4), mat(0x212121), 0, 0.28, 0);
  add(tm, box(0.15, 2.2, 0.15), mat(0xb0bec5, { metalness: 0.7 }), 0.9, 1.1, -2);
  add(tm, rbox(1.9, 0.6, 0.4), mat(ORANGE), 0, 2.2, -2).rotation.x = 0.7;
  root.add(tm);
  // 啞鈴散晒一地
  const dbColors = [0xe53935, 0xfb8c00, 0xfdd835, 0x43a047, 0x1e88e5, 0x8e24aa];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    g.position.set(r(-13, -5), 0.17, r(94.5, 99));
    g.rotation.y = r(0, 3);
    add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), mat(0xb0bec5, { metalness: 0.8 }), 0, 0, 0).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) add(g, rbox(0.3, 0.3, 0.2), mat(dbColors[i % 6]), 0, 0, s * 0.3);
    root.add(g);
  }
  // 沙包：跌咗落地，條鏈斷咗
  const bag = add(root, new THREE.CylinderGeometry(0.55, 0.55, 2.2, 14), mat(0xb71c1c), -7.5, 0.55, 99.3);
  bag.rotation.set(0, 0.3, Math.PI / 2);
  // 彈床：反轉咗搭喺牆度（左邊斜牆隔籬）
  const tr = add(root, new THREE.TorusGeometry(2.1, 0.18, 8, 28), mat(0x1565c0), -15.6, 2.3, 114);
  tr.rotation.set(0.2, Math.PI / 2 - 0.4, 0);
  add(root, new THREE.CircleGeometry(2, 24), mat(0x111111, { side: THREE.DoubleSide }), -15.6, 2.3, 114, false).rotation.set(0.2, Math.PI / 2 - 0.4, 0);

  // ---- 警告：膠帶 + 雪糕筒 + DANGER 牌 ----
  const stripes = canvasTex(128, 32, (g, w, h) => {
    g.fillStyle = '#ffd600';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#212121';
    g.font = '900 22px system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.fillText('CAUTION', 14, h / 2 + 1);
    for (const x of [0, 118]) g.fillRect(x, 0, 10, h);
  });
  const post = (x, z) => {
    add(root, box(0.16, 1.4, 0.16), mat(0x424242), x, 0.7, z);
    add(root, new THREE.CylinderGeometry(0.28, 0.32, 0.1, 10), mat(0x424242), x, 0.05, z);
  };
  const tape = (pts) => {
    pts.forEach(([x, z]) => post(x, z));
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      const t = stripes.clone();
      t.needsUpdate = true;
      t.repeat.set(len / 1.6, 1);
      const m = add(root, new THREE.PlaneGeometry(len, 0.22), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.6 }), (x1 + x2) / 2, 1.15 - 0.08, (z1 + z2) / 2, false);
      m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      m.rotation.z = 0.04;
    }
  };
  tape([[-18.8, 98.4], [-17, 95.4], [-11, 94.6], [-5.2, 95.2], [-3.8, 98.6]]);
  tape([[13.5, 95.8], [17.2, 96.2], [19, 99]]);
  // 門口兩條膠帶打交叉
  for (const a of [0.32, -0.32]) {
    const t = stripes.clone();
    t.needsUpdate = true;
    t.repeat.set(5, 1);
    const m = add(root, new THREE.PlaneGeometry(8, 0.3), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide }), 0, 2.4, 100.35, false);
    m.rotation.z = a;
  }
  for (const [x, z, tip] of [[-4.6, 96.3, 0], [-14.5, 96.6, 1.25], [14.6, 95.4, 0], [-9.5, 94.2, 0]]) {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.z = tip ? 1.4 : 0; // 有個倒咗
    if (tip) c.position.y = 0.4;
    add(c, new THREE.ConeGeometry(0.4, 1.1, 10), mat(ORANGE), 0, 0.55, 0);
    add(c, new THREE.CylinderGeometry(0.27, 0.3, 0.16, 10), mat(0xffffff), 0, 0.6, 0);
    add(c, box(0.9, 0.08, 0.9), mat(ORANGE), 0, 0.04, 0);
    root.add(c);
  }
  // DANGER 牌（大門左邊，望住前院）
  const dg = new THREE.Group();
  dg.position.set(-9.5, 0, 96.2);
  dg.rotation.y = Math.PI + 0.12;
  for (const s of [-1, 1]) add(dg, box(0.18, 3.2, 0.18), mat(0x424242), s * 2.6, 1.6, 0);
  const danger = makeSign([{ text: '⚠️ DANGER ⚠️', size: 0.5 }, { text: 'GYM CLOSED', size: 0.34 }, { text: 'Something NEW is coming soon...', size: 0.2, color: '#ffe082' }], 5.8, 2.6, THEMES.red);
  danger.position.set(0, 2.5, 0.12);
  dg.add(danger);
  root.add(dg);

  // 撞嘢（前院嗰邊）
  const cols = [
    { x: -9.5, z: 96.2, r: 0.4 },
  ];

  // ---- 斷咗嘅吊燈 + 火花 ----
  const lampG = new THREE.Group();
  lampG.position.set(-8, 6.2, 112); // 掛喺第一條屈樑度
  root.add(lampG);
  add(lampG, box(0.05, 2.4, 0.05), mat(0x212121), 0, -1.2, 0, false);
  const lamp = add(lampG, box(2.6, 0.22, 0.6), mat(0xfff8e1, { emissive: 0xfff8e1, emissiveIntensity: 0.6 }), 0.8, -2.5, 0, false);
  lamp.rotation.z = -1.1;
  const sparkN = 40;
  const sparkPos = new Float32Array(sparkN * 3).fill(-999);
  const sparkVel = Array.from({ length: sparkN }, () => V(0, 0, 0));
  const sparkLife = new Float32Array(sparkN);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffc107, size: 0.35, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sparks.frustumCulled = false;
  root.add(sparks);
  const spawnAt = V(-8 + 0.8 + Math.cos(-1.1) * -1.3, 6.2 - 2.5 + Math.sin(-1.1) * -1.3, 112);
  let nextBurst = 1;
  // ---- 塵（慢慢升）----
  const dustN = 140;
  const dustPos = new Float32Array(dustN * 3);
  const dustSpeed = new Float32Array(dustN);
  const resetDust = (i, y = 0) => {
    dustPos[i * 3] = r(-17, 17);
    dustPos[i * 3 + 1] = y;
    dustPos[i * 3 + 2] = r(97, 135);
    dustSpeed[i] = r(0.25, 0.7);
  };
  for (let i = 0; i < dustN; i++) resetDust(i, r(0, 11));
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xc8bfb0, size: 1.6, map: dotTexture(), transparent: true, opacity: 0.35, depthWrite: false }));
  dust.frustumCulled = false;
  root.add(dust);

  updates.push((dt, time) => {
    // 燈一閃一閃
    lamp.material.emissiveIntensity = Math.random() < 0.08 ? 2.2 : 0.15;
    lampG.rotation.z = Math.sin(time * 1.3) * 0.08;
    nextBurst -= dt;
    if (nextBurst <= 0) {
      nextBurst = 0.8 + Math.random() * 2.2;
      for (let i = 0, k = 0; i < sparkN && k < 14; i++) {
        if (sparkLife[i] > 0) continue;
        sparkLife[i] = 0.5 + Math.random() * 0.6;
        sparkPos.set([spawnAt.x, spawnAt.y, spawnAt.z], i * 3);
        sparkVel[i].set((Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 5);
        k++;
      }
    }
    for (let i = 0; i < sparkN; i++) {
      if (sparkLife[i] <= 0) continue;
      sparkLife[i] -= dt;
      sparkVel[i].y -= 12 * dt;
      sparkPos[i * 3] += sparkVel[i].x * dt;
      sparkPos[i * 3 + 1] = Math.max(0.1, sparkPos[i * 3 + 1] + sparkVel[i].y * dt);
      sparkPos[i * 3 + 2] += sparkVel[i].z * dt;
      if (sparkLife[i] <= 0) sparkPos[i * 3 + 1] = -999;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < dustN; i++) {
      dustPos[i * 3 + 1] += dustSpeed[i] * dt;
      dustPos[i * 3] += Math.sin(time * 0.5 + i) * dt * 0.3;
      if (dustPos[i * 3 + 1] > 12) resetDust(i);
    }
    dustGeo.attributes.position.needsUpdate = true;
  });

  for (const g of solid) root.add(g);
  return cols;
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

// ================= 主體 =================
export function createGymRuins({ scene, play, popup, announce, placePlayer }) {
  gym.broken = GYM_BROKEN;
  const root = new THREE.Group();
  root.visible = GYM_BROKEN;
  gym.holder.add(root); // 跟住 Gym 一齊出現（實驗室爆咗先有；爆炸片段入面跟住升起）
  const updates = [];
  const cols = buildRuins(root, updates);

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
  const feetRock = add(root, new THREE.DodecahedronGeometry(0.7, 0), mat(0x8a8a8a, { flatShading: true }), RX - 0.9, 0.6, RZ + 0.9);

  // 頭頂泡泡（HELP!）
  const bubble = createSpeechBubble(scene, { scale: 0.5 });
  const bubbleAt = V();
  const name = makeLabel([{ text: '❓ Collab Ranger', color: '#e1bee7' }], 0.7);
  root.add(name);
  name.position.set(RX, 1.9, RZ - 0.6); // 喺佢背脊上面（瞓低咗）

  // ---- 救咗之後：坐喺鎚仔石台上面 ----
  const sitter = makeRanger();
  sitter.g.visible = false;
  scene.add(sitter.g);
  const sitLabel = makeLabel([{ text: '🥷 Collab Ranger', color: '#e1bee7' }], 0.75);
  sitLabel.position.y = 2.9;
  sitter.g.add(sitLabel);
  const sitBubble = createSpeechBubble(scene, { scale: 0.5 });
  const SIT_YAW = Math.atan2(-(0 - HAMMER_SPOT.x), -(9 - HAMMER_SPOT.z)); // 望住 Hub 入口（出生點）
  const SIT_TOP = 0.77; // 石台頂
  let sitLine = 0;
  let sitTalk = 0;

  // ---- 狀態 ----
  let lift = 0; // 0–1：條鋼樑抬起幾多
  let presses = 0;
  let shakeT = 0;
  let seq = null; // 救出嚟嗰段：{ t }
  let helpT = 0;
  let myCols = [];
  const R = (x, z, rr) => ({ x, z, r: rr });
  const trapCols = [R(RX + 0.3, RZ + 0.4, 1.2), R(RX + 3.2, RZ - 0.4, 1.3), R(RX - 2.4, RZ - 0.6, 0.6), ...cols];
  const sitCols = []; // 石台本身已經有撞嘢（lab.js）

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

  function poseSitting(time, pos) {
    const g = sitter.g;
    resetPose(sitter);
    const onStand = !lab_hammerShown();
    const fwd = V(-Math.sin(SIT_YAW), 0, -Math.cos(SIT_YAW));
    const SEAT = 0.71 * SCALE; // 腳底 → 大髀底
    if (onStand) g.position.set(HAMMER_SPOT.x + fwd.x * 0.38, SIT_TOP - SEAT, HAMMER_SPOT.z + fwd.z * 0.38);
    else g.position.set(HAMMER_SPOT.x - fwd.z * 1.6, 0.02 - SEAT, HAMMER_SPOT.z + fwd.x * 1.6); // 鎚仔仲喺度：坐喺隔籬地下
    g.rotation.y = SIT_YAW;
    // 對腳吊喺石台邊，郁嚟郁去（坐地下就伸直）
    const base = onStand ? 1.2 : Math.PI / 2;
    const swing = onStand ? 0.28 : 0.05;
    sitter.legs[0].rotation.x = base + Math.sin(time * 2.2) * swing;
    sitter.legs[1].rotation.x = base + Math.sin(time * 2.2 + 2.2) * swing;
    sitter.torso.rotation.x = Math.sin(time * 1.4) * 0.02 - 0.04;
    // 兩隻手撐住石台
    for (const [i, a] of sitter.arms.entries()) {
      a.rotation.x = 0.35;
      a.rotation.z = (i ? 1 : -1) * 0.18;
    }
    // 四圍望；你行近就望住你、揮手
    const dx = pos.x - g.position.x;
    const dz = pos.z - g.position.z;
    const dist = Math.hypot(dx, dz);
    let look = Math.sin(time * 0.45) * 0.6;
    if (dist < 9) {
      let a = Math.atan2(-dx, -dz) - SIT_YAW;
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
  // 鎚仔仲喺石台上面（未攞、未打 Boss）？
  const lab_hammerShown = () => !!lab.hammer?.g.visible;

  function show() {
    const saved = savedNow();
    const present = gym.present && GYM_BROKEN;
    trapped.g.visible = present && !saved && !seq;
    name.visible = trapped.g.visible;
    sitter.g.visible = saved && !seq;
    let want = [];
    if (present) want = want.concat(cols, seq || !saved ? trapCols.slice(0, 3) : []);
    if (sitter.g.visible) want = want.concat(sitCols);
    if (want.length !== myCols.length || want.some((c, i) => c !== myCols[i])) setColliders(want);
  }

  function rescue() {
    seq = { t: 0, from: trapped.g.position.clone(), rot: trapped.g.rotation.x };
    state.collabRangerSaved = true;
    save();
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

  // 坐低之後撳 E：講一句
  const SIT_LINES = () => [
    'Thanks for saving me, ranger! 🤝',
    'Best seat in the park! I can see the whole Safety Zoo from here.',
    'This is where the Hammer used to be. 🔨 Now it is MY spot!',
    state.collabSeen ? 'Remember the Secret Beach? THE COLLAB! 🌠' : 'Psst... have you found the Secret Beach yet? 🏖️',
    'The gym fell down... but something NEW is coming soon! 👀',
    'Keep rescuing animals. I believe in you!',
  ];

  const tmp = V();
  return {
    interaction(pos) {
      if (seq) return null;
      if (savedNow()) {
        if (sitter.g.visible && Math.hypot(pos.x - HAMMER_SPOT.x, pos.z - HAMMER_SPOT.z) < 3.2) {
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
    // 壓爛咗嗰陣，Gym 大門前面嘅提示（main.js 用嚟代替「opens on ...」）
    doorPrompt: () => '🚧 The RANGER GYM got crushed! It is CLOSED... something new is coming soon 👀',
    update(dt, time, pos) {
      root.visible = GYM_BROKEN;
      show();
      if (gym.present && GYM_BROKEN) updates.forEach((u) => u(dt, time));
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
          const lines = lift > 0 ? ['Ugh... HEAVY! Keep going!! 😣', 'Almost... PUSH!! 💪'] : ['HELP! I am stuck under this beam! 😫', 'Hey ranger! Over here! Get me out! 🙏', 'The gym fell on me... HELP!'];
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
        // 條樑：一下抬起、搭高咗
        beam.rotation.z += (-0.95 - beam.rotation.z) * Math.min(1, dt * 6);
        const say = (text) => {
          bubble.sp.position.set(g.position.x, 3.4, g.position.z);
          bubble.sp.visible = true;
          bubble.draw(text, '', { border: '#6a1b9a', rim: '#e1bee7', hintColor: '#6a1b9a' });
        };
        if (t < 0.7) {
          // 爬出嚟、企起身
          const k = t / 0.7;
          g.position.set(RX, 0.3 * SCALE * (1 - k), RZ - 1.2 * k);
          g.rotation.x = (-Math.PI / 2 + LEAN) * (1 - k);
          say('WHOA!');
        } else if (t < 3) {
          // 跳 + 舉高兩隻手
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
          say("I'll wait for you at the Hammer stand by the Safety Zoo! 🔨");
        } else if (t < 7.6) {
          // 跑走（向住 Hub）
          const k = t - 6;
          g.rotation.set(0, 0, 0);
          g.position.set(RX - k * 1.2, Math.abs(Math.sin(k * 10)) * 0.15, RZ - 1.2 - k * 6);
          for (const [i, l] of trapped.legs.entries()) l.rotation.x = Math.sin(k * 14 + i * Math.PI) * 0.9;
          for (const [i, a] of trapped.arms.entries()) a.rotation.x = -Math.sin(k * 14 + i * Math.PI) * 0.9;
          bubble.hide();
        } else {
          sparkleBurst(tmp.copy(g.position).setY(1.4), 0xe040fb, 20);
          play('poof');
          popup('🥷 The Collab Ranger is waiting for you on the Hammer stand in the Hub!');
          seq = null;
          g.visible = false;
          bubble.hide();
        }
      }

      // ---- 坐喺鎚仔石台 ----
      if (sitter.g.visible) {
        poseSitting(time, pos);
        sitTalk = Math.max(0, sitTalk - dt);
        const far = Math.hypot(pos.x - HAMMER_SPOT.x, pos.z - HAMMER_SPOT.z) > 14;
        if (sitTalk > 0 && !far) {
          sitBubble.sp.position.set(sitter.g.position.x, 3.6, sitter.g.position.z);
          sitBubble.sp.visible = true;
        } else sitBubble.hide();
      } else sitBubble.hide();
    },
    debug: {
      // 傳送去被困嘅 Ranger 前面（未打實驗室 Boss 都會當打咗，等 Gym 出現）
      go(place = placePlayer) {
        labStatus.gone = true;
        parkGate.open = true;
        Object.assign(state, { labUnlocked: true, labVisited: true, labBossDefeated: true, labEndingSeen: true });
        if (lab.hammer) lab.hammer.g.visible = false; // 打贏咗 Boss：鎚仔冇咗（同 lab.js 開機嗰陣一樣）
        place?.(HEAD.x, 0, HEAD.z - 4, Math.PI);
        return 'walk forward and press E';
      },
      press: () => pressLift(), // 好似撳一下 E
      save: () => (lift = 1, rescue()),
      sit(place = placePlayer) {
        state.collabRangerSaved = true;
        seq = null;
        place?.(HAMMER_SPOT.x - Math.sin(SIT_YAW) * 4, 0, HAMMER_SPOT.z - Math.cos(SIT_YAW) * 4, SIT_YAW + Math.PI);
      },
      reset() {
        state.collabRangerSaved = false;
        seq = null;
        lift = 0;
        save();
      },
      get lift() {
        return lift;
      },
    },
  };
}
