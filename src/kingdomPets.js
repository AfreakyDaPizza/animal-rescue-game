// Biome 7 Enchanted Kingdom 嘅新寵物（小朋友 Issue #5 有圖）：Kitsune Of Runes（Rare）、Gem Dragon（Rare，識飛）、
// Dreadscale（Common）、Uncoiled Armadillo（Epic）、Citadel Snail（Epic）
// Issue #39 第 3 階段（小朋友：「make all animals design better they're quite ugly」+「custom animation … do all of them」）：
//   由方塊款改做同 animals30.js 一樣嘅軟軟公仔款（quad()、大頭、大眼識眨、面紅、細笑口），
//   但保留晒小朋友張圖嘅特徵同顏色：Kitsune 7 條尾 + 粉紅符文、Gem Dragon 冰晶翼 + 深藍胸甲 + 藍色 V、Dreadscale 尖刺頭冠 + 霓虹綠盔甲帶、
//   Armadillo 一圈圈盔甲 + 橙刺 + 背上燈塔、Citadel Snail 殼頂城堡 + 粉紅黏液；世界大細同以前差唔多（userData.height × scale）
//   每隻有自己嘅簽名動作（src/petMoves.js moves()）：Kitsune 七條尾轉成風車、Gem Dragon 噴冰、Dreadscale 頭冠張開咆哮、
//   Armadillo 捲埋做波轆一轆（「Uncoiled」！）、Citadel Snail 縮入殼再彈返出嚟
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving, info)、userData.height（未計 scale）、userData.move

import * as THREE from 'three';
import { box, ball, pivot, slab, material } from './modelKit.js';
import { quad, headBox, eyes2, blush2, mouth, earPoint, earRound, nm, SIDE, longTail } from './animals30.js';
import { cone as cone3, cyl, bake } from './animals20v3.js';
import { moves, win, ramp } from './petMoves.js';

const PI = Math.PI;
const TAU = PI * 2;
const GLOW = (c, i = 1.1) => ({ emissive: c, emissiveIntensity: i });
// 水晶碎片（拉長嘅八面體）
const shardGeo = new THREE.OctahedronGeometry(1, 0);
function shard(parent, x, y, z, w, len, m, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(shardGeo, m);
  mesh.scale.set(w, len, w * 0.75);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
// 尖刺（圓錐）：pointing 方向用 rx／rz 轉
function spikeAt(parent, r, h, color, x, y, z, rx = 0, rz = 0, extra) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), color?.isMaterial ? color : material(color, extra));
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ================= Kitsune Of Runes（Rare） =================
// 深藍色狐狸、淺藍心口同面頰、高高尖耳（粉紅耳仔入面）、粉紅大眼、額頭一粒粉紅符文、身兩邊方形符文、腳上符文線；
// 7 條蓬鬆大尾喺身後打開成一把扇，尾尖淺色 + 發光粉紅
// 簽名動作：七條尾張到好開、喺身後轉成一個風車，抬頭望住佢
export function buildKitsuneModel() {
  const NAVY = 0x2a3596;
  const NAVY2 = 0x3949ab;
  const PALE = 0xb3bdf0;
  const DARK = 0x1a2063;
  const PINK = 0xff3dbe;
  const PINK2 = 0xff80d8;
  const tails = [];
  let P = null;
  const g = quad({
    fur: NAVY, legH: 0.52, legW: 0.17, legPos: [0.17, -0.34, 0.34], legColor: NAVY,
    legOpts: { foot: DARK, socks: [[0.04, 0.22, DARK]], thigh: NAVY },
    body: { w: 0.6, h: 0.54, d: 1.0, y: 0.74 }, belly: PALE,
    neck: [0.96, -0.5], headAt: [0.1, -0.14], walkSpeed: 10, amp: 0.55, height: 1.42, blink: 0.7, look: 0.35,
    more(p) {
      P = p;
      box(p.neck, 0.52, 0.5, 0.42, PALE, 0, -0.08, 0.04, 0.48); // 心口毛
      const H = headBox(p.head, 0.72, 0.6, 0.58, NAVY);
      const fz = H.fz(0, -0.12);
      for (const s of [-1, 1]) ball(p.head, 0.16, 0.13, 0.15, PALE, s * 0.25, -0.15, H.z - 0.12); // 白面頰
      box(p.head, 0.3, 0.2, 0.3, NAVY2, 0, -0.11, fz - 0.1, 0.45); // 長嘴
      box(p.head, 0.26, 0.09, 0.27, PALE, 0, -0.19, fz - 0.1, 0.45); // 嘴底淺色
      ball(p.head, 0.06, 0.045, 0.045, 0x0b0b1a, 0, -0.05, fz - 0.26); // 鼻
      mouth(p.head, 0, -0.22, fz - 0.21, 0.03);
      p.eyes = eyes2(p.head, H, 0.17, 0.06, 0.085, { iris: PINK, lash: 0x0b0b1a });
      blush2(p.head, H, 0.27, -0.06, 0.06);
      for (const s of [-1, 1]) p.ears.push(earPoint(p.head, s * 0.2, 0.24, H.z + 0.04, 0.24, 0.42, NAVY, PINK2, 'ear' + SIDE[(s + 1) / 2], { tilt: 0.18, key: 'kitsune' }));
      box(p.head, 0.09, 0.09, 0.04, PINK, 0, 0.21, H.fz(0, 0.21) - 0.005, 0.2, GLOW(PINK)).rotation.z = PI / 4; // 額頭符文
      // 身兩邊方形符文（一個框 + 中間一粒）
      for (const s of [-1, 1]) {
        const q = pivot(p.root, s * (p.B.w / 2 + 0.006), p.B.y + 0.05, p.B.z + 0.06);
        q.rotation.y = s * PI / 2;
        const sz = 0.24;
        for (const [w, h, dx, dy] of [[sz, sz * 0.16, 0, sz * 0.42], [sz, sz * 0.16, 0, -sz * 0.42], [sz * 0.16, sz, sz * 0.42, 0], [sz * 0.16, sz, -sz * 0.42, 0]]) box(q, w, h, 0.03, PINK, dx, dy, 0, 0.3, GLOW(PINK));
        box(q, sz * 0.36, sz * 0.36, 0.035, PINK2, 0, 0, 0, 0.3, GLOW(PINK2, 0.8));
      }
      for (const l of p.legs) box(l.hip, 0.025, 0.15, 0.025, PINK, (l.hip.position.x < 0 ? -1 : 1) * 0.1, -0.15, -0.06, 0.3, GLOW(PINK)); // 腳上符文線
      // 7 條大尾：喺身後打開成扇，一節節由幼變粗再收尖，尾尖淺色 + 粉紅火
      for (let k = 0; k < 7; k++) {
        const f = k / 6 - 0.5;
        const fan = nm(pivot(p.root, 0, p.B.y + 0.12, p.B.z + 0.46), 'tailFan' + k);
        fan.rotation.z = f * 2.5;
        const tilt = pivot(fan);
        const tilt0 = 0.8 - Math.abs(f) * 0.3;
        tilt.rotation.x = tilt0;
        const segs = [];
        let parent = tilt;
        const R = [0.1, 0.15, 0.13];
        for (let i = 0; i < 3; i++) {
          const sp = nm(pivot(parent, 0, i ? 0.19 : 0, 0), `tail${k}_${i}`);
          ball(sp, R[i], 0.15, R[i] * 0.85, i === 2 ? PALE : i % 2 ? NAVY2 : NAVY, 0, 0.1, 0);
          segs.push(sp);
          parent = sp;
        }
        ball(parent, 0.075, 0.11, 0.065, PINK2, 0, 0.27, 0, GLOW(PINK2, 0.9));
        tails.push({ fan, tilt, tilt0, segs, f, k });
      }
      p.anim = (t) => {
        for (const tl of tails) {
          tl.fan.rotation.z = tl.f * (2.5 + Math.sin(t * 1.3) * 0.12);
          tl.tilt.rotation.x = tl.tilt0;
          tl.segs.forEach((sp, i) => (sp.rotation.x = Math.sin(t * 2 - i * 0.7 + tl.k * 0.6) * 0.08 - (i > 0 ? 0.12 : 0)));
        }
      };
    },
  });
  g.scale.setScalar(2.1);
  return moves(g, {
    dur: 3.6,
    sig(t, k, p) {
      const spin = TAU * ramp(p, 0.15, 0.85);
      for (const tl of tails) {
        tl.fan.rotation.z += spin + tl.f * 0.7 * k;
        tl.tilt.rotation.x += -0.35 * k;
      }
      P.neck.rotation.x += 0.25 * k; // 抬頭（正數 = 向上望）
      P.ears.forEach((e, i) => (e.rotation.z += (i ? -1 : 1) * 0.15 * k));
    },
    jump(j) {
      for (const tl of tails) tl.tilt.rotation.x += -0.3 * j;
    },
  });
}

// ================= Gem Dragon（Rare，識飛） =================
// 白色冰晶龍：深藍胸甲 + 發光藍色 V、身側藍線、藍色大眼、水晶角、背脊同尾有水晶刺、尾尖水晶刀、一對好大嘅冰晶翼（半透明膜 + 翼邊水晶）
// 平時喺天上飛（userData.flying = false 就落地行、收埋翼）
// 簽名動作：吸氣 → 向前噴一啖冰（冰晶波波），開翼
export function buildGemDragonModel() {
  const WHITE = 0xeef6ff;
  const ICE = 0xc5e3fb;
  const NAVY = 0x1b2a6b;
  const BLUE = 0x29b6f6;
  const crystal = new THREE.MeshStandardMaterial({ color: 0x9fe3ff, emissive: 0x9fe3ff, emissiveIntensity: 0.55, roughness: 0.35, transparent: true, opacity: 0.88, flatShading: true, metalness: 0.2 });
  const membrane = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, emissive: 0x4fc3f7, emissiveIntensity: 0.45, transparent: true, opacity: 0.62, side: THREE.DoubleSide, roughness: 0.15 });
  const breathM = new THREE.MeshBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.7, depthWrite: false });
  const FLY = 0.95; // 飛幾高（未計 scale）
  let P = null;
  let wings = [];
  let jaw = null;
  let breath = null;
  const g = quad({
    fur: WHITE, legH: 0.48, legW: 0.22, legPos: [0.25, -0.36, 0.38], legColor: WHITE,
    legOpts: { foot: NAVY, toes: 0x9fe3ff, thigh: WHITE },
    body: { w: 0.86, h: 0.72, d: 1.25, y: 0.78 }, belly: NAVY,
    neck: [1.0, -0.6], headAt: [0.44, -0.2], walkSpeed: 7, amp: 0.45, height: 1.55, blink: 1.1, look: 0.25,
    more(p) {
      P = p;
      const B = p.B;
      // 頸（斜斜向上）+ 深藍喉甲
      const nk = pivot(p.neck);
      nk.rotation.x = -0.45;
      box(nk, 0.46, 0.66, 0.46, WHITE, 0, 0.24, 0, 0.45);
      box(nk, 0.3, 0.56, 0.12, NAVY, 0, 0.22, -0.22, 0.45);
      // 胸前發光藍色 V + 身側藍線
      for (const s of [-1, 1]) {
        box(p.root, 0.06, 0.32, 0.05, BLUE, s * 0.1, B.y - 0.1, B.z - B.d / 2 + 0.02, 0.4, GLOW(BLUE, 1.3)).rotation.z = s * 0.55;
        box(p.root, 0.03, 0.06, B.d * 0.62, BLUE, s * (B.w / 2 + 0.005), B.y + 0.06, B.z + 0.05, 0.4, GLOW(BLUE, 1.3));
      }
      // 背脊水晶刺
      for (let i = 0; i < 4; i++) shard(p.root, 0, B.y + B.h / 2 + 0.06, B.z - 0.4 + i * 0.27, 0.07, 0.17 - i * 0.015, crystal, -0.45);
      // 頭：大圓頭、短闊嘴、藍色大眼、面紅、水晶角
      const H = headBox(p.head, 0.84, 0.7, 0.72, WHITE);
      const fz = H.fz(0, -0.12);
      box(p.head, 0.52, 0.28, 0.34, WHITE, 0, -0.12, fz - 0.1, 0.45); // 嘴
      for (const s of [-1, 1]) ball(p.head, 0.03, 0.02, 0.02, NAVY, s * 0.09, -0.04, fz - 0.27); // 鼻孔
      jaw = nm(pivot(p.head, 0, -0.2, fz - 0.02), 'jaw');
      box(jaw, 0.42, 0.1, 0.3, ICE, 0, -0.02, -0.12, 0.45);
      for (const s of [-1, 1]) cone3(jaw, 0.022, 0.06, 0xffffff, s * 0.1, 0.05, -0.24).rotation.x = PI; // 細牙
      mouth(p.head, 0, -0.18, fz - 0.26, 0.035, NAVY);
      p.eyes = eyes2(p.head, H, 0.21, 0.08, 0.11, { iris: BLUE });
      blush2(p.head, H, 0.31, -0.08, 0.065);
      for (const s of [-1, 1]) {
        shard(p.head, s * 0.17, 0.33, H.z + 0.16, 0.06, 0.24, crystal, -0.85, 0, s * -0.3); // 水晶角
        shard(p.head, s * 0.29, 0.2, H.z + 0.2, 0.045, 0.16, crystal, -1.15, 0, s * -0.65);
      }
      // 尾 + 水晶刺 + 尾尖水晶刀
      longTail(p, B.y + 0.02, B.z + B.d / 2 - 0.06, 6, 0.2, 0.17, 0.08, (i) => (i % 2 ? ICE : WHITE), -0.1, 0.2);
      p.tail.forEach((tp, i) => i % 2 === 0 && shard(tp, 0, 0.13 - i * 0.012, 0.02, 0.045, 0.1, crystal, 0.5));
      shard(p.tail[5], 0, 0, 0.2, 0.11, 0.24, crystal, PI / 2);
      // 一對大冰晶翼（打橫）：骨 + 膜 + 翼邊水晶
      const WING = [[0, 0.16], [0.6, 0.36], [1.3, 0.32], [1.8, 0.08], [1.55, -0.16], [1.2, -0.46], [0.86, -0.28], [0.52, -0.58], [0.2, -0.4], [0, -0.22]];
      wings = [-1, 1].map((s) => {
        const w = nm(pivot(p.root, s * 0.36, B.y + 0.3, B.z - 0.15), 'wing' + SIDE[(s + 1) / 2]);
        const mem = slab(w, WING, 0.03, 0, { plane: 'flat', key: 'gemdragon-wing', bevel: 0.012, extra: membrane });
        mem.scale.x = s;
        const bone = cyl(w, 0.035, 0.05, 1.3, WHITE, s * 0.65, 0.03, -0.3);
        bone.rotation.z = PI / 2;
        bone.rotation.y = s * -0.22;
        for (let i = 0; i < 3; i++) shard(w, s * (0.55 + i * 0.5), 0.07, -0.28 - (i === 2 ? -0.1 : 0.02 * i), 0.05, 0.13, crystal, 0, 0, s * -1.2);
        return { w, s };
      });
      // 噴冰（平時縮到睇唔到）
      breath = nm(pivot(p.head, 0, -0.14, fz - 0.3), 'breath');
      for (let i = 0; i < 4; i++) ball(breath, 0.07 + i * 0.05, 0.07 + i * 0.05, 0.07 + i * 0.05, 0xd8f6ff, (i % 2 ? 0.03 : -0.03), 0, -(0.06 + i * 0.16), breathM);
      breath.scale.setScalar(0.001);
      p.anim = (t, moving) => {
        const flying = g.userData.flying !== false;
        if (flying) {
          p.root.position.y += FLY + Math.sin(t * 2.4) * 0.09;
          p.root.rotation.x = -0.06 + Math.sin(t * 2.4) * 0.03;
          p.legs.forEach((l) => {
            l.hip.rotation.x = l.front ? 0.9 : 1.1;
            l.knee.rotation.x = l.front ? -0.6 : 0.4;
          });
          wings.forEach(({ w, s }) => (w.rotation.z = s * Math.sin(t * 5.5) * 0.55));
        } else {
          p.root.rotation.x = 0;
          wings.forEach(({ w, s }) => (w.rotation.z = s * (1.05 + Math.sin(t * 1.5) * 0.06))); // 收埋翼（企起）
        }
        jaw.rotation.x = Math.max(0, Math.sin(t * 0.7)) ** 8 * 0.35; // 間中開口
      };
    },
  });
  const s = 2.0;
  g.scale.setScalar(s);
  g.userData.move = 'fly';
  g.userData.flying = true;
  g.userData.height = FLY + 1.45;
  return moves(g, {
    dur: 3.4,
    sig(t, k, p) {
      const br = win(p, 0.32, 0.88);
      P.neck.rotation.x += 0.35 * win(p, 0.05, 0.34) - 0.2 * br;
      jaw.rotation.x += 0.45 * br;
      breath.scale.setScalar(0.001 + br * (1 + 0.15 * Math.sin(t * 30)));
      breath.rotation.z = br > 0 ? t * 6 : 0;
      wings.forEach(({ w, s: ws }) => (w.rotation.z += ws * 0.5 * win(p, 0.05, 0.92)));
    },
  });
}

// ================= Dreadscale（Common） =================
// 深紅色尖刺怪獸（似龍又似獅）：好大嘅尖刺頭冠、深色盔甲帶 + 霓虹綠發光線、粉紅大眼（調皮眉）、米色肚同下巴、背脊同尾有尖刺
// 簽名動作：頭冠「唰」一聲張開、抬頭大大聲咆哮、盔甲綠線閃
export function buildDreadscaleModel() {
  const RED = 0xc2185b;
  const RED2 = 0xe91e63;
  const TAN = 0xd8c39a;
  const ARMOR = 0x22262e;
  const NEON = 0x76ff03;
  let P = null;
  let crest = null;
  let jaw = null;
  const g = quad({
    fur: RED, legH: 0.46, legW: 0.27, legPos: [0.3, -0.4, 0.42], legColor: RED,
    legOpts: { foot: TAN, toes: ARMOR, thigh: RED, socks: [[0.2, 0.3, ARMOR]] },
    body: { w: 0.92, h: 0.74, d: 1.3, y: 0.8 }, belly: TAN,
    neck: [1.02, -0.66], headAt: [0.06, -0.2], walkSpeed: 8, amp: 0.5, height: 1.5, blink: 1.9, look: 0.3,
    more(p) {
      P = p;
      const B = p.B;
      for (const z of [-0.36, 0.06, 0.44]) {
        box(p.root, B.w + 0.05, 0.36, 0.17, ARMOR, 0, B.y + 0.2, B.z + z, 0.45); // 盔甲帶
        box(p.root, B.w + 0.07, 0.04, 0.18, NEON, 0, B.y + 0.02, B.z + z, 0.4, GLOW(NEON)); // 霓虹綠線
      }
      for (const l of p.legs) box(l.knee, 0.29, 0.035, 0.29, NEON, 0, -0.12, 0, 0.4, GLOW(NEON));
      for (let i = 0; i < 5; i++) spikeAt(p.root, 0.08, 0.32 - i * 0.025, i % 2 ? RED2 : RED, 0, B.y + B.h / 2 + 0.1, B.z - 0.45 + i * 0.25, -0.55); // 背脊尖刺
      box(p.neck, 0.64, 0.58, 0.5, RED, 0, -0.08, 0.1, 0.45);
      const H = headBox(p.head, 0.86, 0.72, 0.68, RED);
      const fz = H.fz(0, -0.14);
      box(p.head, 0.52, 0.26, 0.32, RED2, 0, -0.12, fz - 0.1, 0.45); // 嘴
      for (const s of [-1, 1]) ball(p.head, 0.035, 0.025, 0.02, 0x4a0d2a, s * 0.09, -0.06, fz - 0.26); // 鼻孔
      jaw = nm(pivot(p.head, 0, -0.26, fz - 0.02), 'jaw');
      box(jaw, 0.46, 0.12, 0.3, TAN, 0, -0.03, -0.12, 0.45);
      for (const s of [-1, 1]) cone3(p.head, 0.03, 0.08, 0xffffff, s * 0.13, -0.27, fz - 0.21).rotation.x = PI; // 細牙
      mouth(p.head, 0, -0.22, fz - 0.26, 0.035, 0x4a0d2a);
      p.eyes = eyes2(p.head, H, 0.2, 0.08, 0.1, { iris: 0xff4fd8 });
      for (const s of [-1, 1]) box(p.head, 0.2, 0.05, 0.05, ARMOR, s * 0.2, 0.22, H.fz(s * 0.2, 0.22) - 0.02, 0.4).rotation.z = s * -0.3; // 調皮眉
      blush2(p.head, H, 0.32, -0.08, 0.065);
      box(p.head, 0.4, 0.04, 0.04, NEON, 0, 0.3, H.fz(0, 0.3) - 0.01, 0.4, GLOW(NEON)); // 額頭綠線
      // 頭冠：一束向後嘅紅色大尖刺
      crest = nm(pivot(p.head, 0, 0.3, H.z + 0.12), 'crest');
      for (let i = 0; i < 7; i++) {
        const a = (i / 6 - 0.5) * 1.5;
        spikeAt(crest, 0.09, 0.62 - Math.abs(a) * 0.22, i % 2 ? RED2 : RED, Math.sin(a) * 0.3, 0.12, 0.05, -1.0, -a * 0.75);
      }
      longTail(p, B.y + 0.05, B.z + B.d / 2 - 0.06, 4, 0.22, 0.17, 0.1, (i) => (i % 2 ? RED2 : RED), -0.12, 0.3);
      p.tail.forEach((tp, i) => spikeAt(tp, 0.05, 0.16, ARMOR, 0, 0.13 - i * 0.015, 0.03, -0.5));
      p.anim = (t) => {
        jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 1.1)) ** 6 * 0.3; // 間中咆哮
        crest.rotation.x = Math.sin(t * 2) * 0.05;
      };
    },
  });
  g.scale.setScalar(1.6);
  return moves(g, {
    dur: 3.0,
    sig(t, k, p) {
      const roar = win(p, 0.25, 0.9);
      crest.rotation.x += -0.45 * k;
      crest.scale.setScalar(1 + 0.25 * k);
      P.neck.rotation.x += 0.4 * roar - 0.15 * win(p, 0, 0.25);
      jaw.rotation.x += 0.5 * roar;
      P.root.rotation.z = 0.04 * Math.sin(t * 40) * roar;
    },
  });
}

// ================= Uncoiled Armadillo（Epic） =================
// 長長矮矮、好似坦克嘅犰狳：米色身 + 一圈圈深灰厚盔甲（淺灰邊）、背脊同兩邊一行行橙色發光尖刺、
// 長嘴（一節節甲片）、橙色大眼、背中間一座燈塔（橙色發光窗條、燈房、尖頂）、長尾一節節收細
// 簽名動作：捲埋做一個波（頭、腳、尾縮埋），喺原地轆一個圈，再「Uncoil」打開
export function buildArmadilloModel() {
  const TAN = 0xd8c09a;
  const TAN2 = 0xbfa47a;
  const ARMOR = 0x2b2f38;
  const ARMOR2 = 0x3b414c;
  const TRIM = 0x8a919c;
  const ORANGE = 0xff6d00;
  const WIN = 0xff8f00;
  let P = null;
  let CY = 0.7;
  const g = quad({
    fur: TAN, legH: 0.36, legW: 0.24, legPos: [0.36, -0.55, 0.55], legColor: TAN,
    legOpts: { foot: ARMOR, toes: TRIM, thigh: TAN2, socks: [[0.14, 0.2, ARMOR]] },
    body: { w: 0.98, h: 0.62, d: 1.62, y: 0.64, color: TAN }, belly: TAN2,
    neck: [0.74, -0.86], headAt: [0.06, -0.2], walkSpeed: 9, amp: 0.42, height: 1.95, blink: 0.4, look: 0.25, bob: 0.03,
    more(p) {
      P = p;
      const B = p.B;
      CY = B.y + 0.1;
      // 一圈圈拱形盔甲（中間高），每圈頂同兩邊有橙刺
      const N = 6;
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1);
        const z = B.z - B.d / 2 + 0.16 + k * (B.d - 0.32);
        const lift = Math.sin(k * PI) * 0.1;
        box(p.root, B.w + 0.14, 0.52 + lift, 0.28, i % 2 ? ARMOR2 : ARMOR, 0, B.y + 0.12 + lift / 2, z, 0.5);
        box(p.root, B.w + 0.16, 0.05, 0.12, TRIM, 0, B.y + 0.38 + lift, z, 0.4);
        if (i % 2 === 0) for (const s of [-1, 1]) spikeAt(p.root, 0.07, 0.22, ORANGE, s * (B.w / 2 + 0.1), B.y + 0.16, z, 0, -s * 1.1, GLOW(ORANGE, 0.8));
        if (i !== 1 && i !== 3) spikeAt(p.root, 0.07, 0.22 + lift, ORANGE, 0, B.y + 0.48 + lift, z, -0.2, 0, GLOW(ORANGE, 0.8));
      }
      // 頭：圓頭 + 長長甲片嘴、橙色大眼、細圓耳
      box(p.neck, 0.62, 0.48, 0.4, TAN2, 0, 0, 0.08, 0.45);
      const H = headBox(p.head, 0.8, 0.68, 0.64, TAN);
      box(p.head, 0.66, 0.12, 0.46, ARMOR, 0, 0.33, H.z + 0.04, 0.45); // 頭頂甲
      const fz = H.fz(0, -0.12);
      for (let i = 0; i < 3; i++) {
        const w = 0.34 - i * 0.07;
        box(p.head, w, 0.24 - i * 0.03, 0.17, i % 2 ? TAN2 : 0xe6d3b0, 0, -0.12 - i * 0.012, fz - 0.06 - i * 0.14, 0.45);
        box(p.head, w * 0.8, 0.05, 0.15, i % 2 ? ARMOR2 : ARMOR, 0, -0.01 - i * 0.03, fz - 0.06 - i * 0.14, 0.4);
      }
      ball(p.head, 0.06, 0.045, 0.04, 0x3e2723, 0, -0.1, fz - 0.42); // 鼻
      mouth(p.head, 0, -0.24, fz - 0.14, 0.03);
      p.eyes = eyes2(p.head, H, 0.22, 0.08, 0.105, { iris: WIN });
      blush2(p.head, H, 0.32, -0.1, 0.065);
      for (const s of [-1, 1]) p.ears.push(earRound(p.head, s * 0.33, 0.3, H.z + 0.14, 0.11, TAN2, 0xf0c8b0, 'ear' + SIDE[(s + 1) / 2]));
      // 背中間嘅燈塔
      const tower = nm(pivot(p.root, 0, B.y + 0.44, B.z - 0.42), 'tower'); // 擺前少少：騎嘅時候馬鞍喺燈塔後面
      tower.userData.noSaddle = true;
      box(tower, 0.5, 0.14, 0.5, TAN2, 0, 0.07, 0, 0.35);
      box(tower, 0.4, 0.55, 0.4, ARMOR, 0, 0.4, 0, 0.3);
      for (const s of [-1, 1]) {
        box(tower, 0.03, 0.42, 0.08, WIN, s * 0.205, 0.4, 0, 0.3, GLOW(WIN, 1.1));
        box(tower, 0.08, 0.42, 0.03, WIN, 0, 0.4, s * 0.205, 0.3, GLOW(WIN, 1.1));
      }
      box(tower, 0.48, 0.06, 0.48, TRIM, 0, 0.7, 0, 0.4);
      box(tower, 0.28, 0.22, 0.28, 0xffb74d, 0, 0.84, 0, 0.35, GLOW(0xffb74d, 1.2)); // 燈房
      box(tower, 0.36, 0.06, 0.36, ARMOR, 0, 0.97, 0, 0.4);
      spikeAt(tower, 0.19, 0.24, ARMOR2, 0, 1.12, 0);
      spikeAt(tower, 0.03, 0.1, ORANGE, 0, 1.28, 0, 0, 0, GLOW(ORANGE, 0.9));
      // 尾：一節節盔甲收細 + 橙刺
      longTail(p, B.y - 0.02, B.z + B.d / 2 - 0.05, 4, 0.2, 0.16, 0.08, (i) => (i % 2 ? ARMOR2 : ARMOR), 0.05, 0.25);
      p.tail.forEach((tp, i) => spikeAt(tp, 0.035, 0.11, ORANGE, 0, 0.12 - i * 0.02, 0.02, -0.3, 0, GLOW(ORANGE, 0.8)));
    },
  });
  g.scale.setScalar(1.75);
  return moves(g, {
    dur: 3.4,
    fidgets: ['look', 'wiggle', 'sit', 'look', 'stretch', 'hop'],
    sig(t, k, p) {
      // 捲埋：腳、頭、尾縮入盔甲；之後成隻喺原地轆一個圈（繞住身中間轉）
      const curl = ramp(p, 0, 0.18) * (1 - ramp(p, 0.82, 1));
      const th = -TAU * ramp(p, 0.22, 0.78);
      const r = P.root;
      r.rotation.x = th;
      r.position.y += CY * (1 - Math.cos(th)) + 0.12 * curl;
      r.position.z = -CY * Math.sin(th);
      P.legs.forEach((l) => l.hip.scale.setScalar(1 - 0.75 * curl));
      P.neck.scale.setScalar(1 - 0.6 * curl);
      P.neck.position.z = -0.86 + 0.3 * curl;
      P.tail[0].rotation.x += 1.6 * curl;
    },
  });
}

// ================= Citadel Snail（Epic） =================
// 蝸牛殼上面有座城堡（深色石牆、5 座塔、粉紅尖頂、發光窗）、殼兩邊有隻發光紫色圓窗、青苔；
// 大頭、兩條長眼柄（頂住水汪汪紫色大眼）+ 兩條短觸鬚、面紅笑口；粉紅黏液滴落嚟，行過留低粉紅痕
// 簽名動作：縮入殼（頭同眼柄收埋），殼震兩震，再「啵」一聲彈返出嚟、眼柄彈彈下
export function buildCitadelSnailModel() {
  const SKIN = 0xdcbf8e;
  const SKIN2 = 0xc9a874;
  const SHELL = 0x8a7653;
  const SHELL2 = 0x6d5c40;
  const STONE = 0x3a3a46;
  const STONE2 = 0x4b4b58;
  const MOSS = 0x7cb342;
  const PINK = 0xff4fb1;
  const VIOLET = 0xb388ff;
  const WIN = 0xff80d8;
  const pinkRoof = { emissive: 0xc2185b, emissiveIntensity: 0.35, flatShading: true };
  const g = new THREE.Group();
  const root = nm(pivot(g), 'body');
  // 身（軟軟長腳）+ 底下粉紅黏液
  const foot = nm(pivot(root, 0, 0, 0), 'foot');
  box(foot, 0.86, 0.44, 2.1, SKIN, 0, 0.26, 0.15, 0.48);
  box(foot, 0.78, 0.12, 1.95, SKIN2, 0, 0.5, 0.25, 0.48);
  box(foot, 0.96, 0.06, 2.2, PINK, 0, 0.04, 0.15, 0.48, GLOW(PINK, 0.6));
  // 頭（可以縮入殼）
  const neck = nm(pivot(root, 0, 0.5, -0.95), 'neck');
  const head = nm(pivot(neck, 0, 0.28, -0.16), 'head');
  box(neck, 0.62, 0.5, 0.62, SKIN, 0, 0.02, 0.06, 0.48); // 頸（駁住身）
  const H = headBox(head, 0.92, 0.78, 0.7, SKIN);
  const fz = H.fz(0, -0.1);
  const eyes = [];
  mouth(head, 0, -0.16, fz - 0.01, 0.045, 0x6d4c41);
  for (const s of [-1, 1]) ball(head, 0.08, 0.05, 0.02, 0xff9eaa, s * 0.27, -0.06, H.fz(s * 0.27, -0.06) - 0.005).rotation.y = -s * 0.5; // 面紅
  // 眼柄：兩條長（頂住大眼）+ 兩條短
  const stalks = [[-0.2, 0.62, true], [0.2, 0.62, true], [-0.36, 0.28, false], [0.36, 0.28, false]].map(([x, len, big], i) => {
    const p = nm(pivot(head, x, 0.32, H.z - 0.04), 'stalk' + i);
    p.rotation.z = -x * 0.7;
    cyl(p, 0.045, 0.06, len, SKIN2, 0, len / 2, 0, 10);
    if (big) {
      const ep = nm(pivot(p, 0, len + 0.06, 0), 'eye' + SIDE[i]);
      ball(ep, 0.17, 0.18, 0.15, 0xffffff, 0, 0, 0);
      ball(ep, 0.125, 0.135, 0.06, VIOLET, 0, -0.012, -0.115, GLOW(VIOLET, 0.6));
      ball(ep, 0.072, 0.082, 0.035, 0x12001f, 0, -0.018, -0.16);
      ball(ep, 0.04, 0.04, 0.02, 0xffffff, -0.04, 0.045, -0.185, GLOW(0xffffff, 0.4));
      eyes.push(ep);
    } else ball(p, 0.06, 0.06, 0.06, SKIN2, 0, len + 0.03, 0);
    return p;
  });
  // 殼：一層層圓殼（螺紋）+ 兩邊發光紫色圓窗 + 青苔
  const shell = nm(pivot(root, 0, 1.18, 0.32), 'shell');
  ball(shell, 0.62, 0.72, 0.82, SHELL, 0, 0, 0);
  ball(shell, 0.66, 0.54, 0.62, SHELL2, 0, -0.04, 0.05);
  ball(shell, 0.69, 0.33, 0.38, SHELL, 0, -0.06, 0.1);
  for (const s of [-1, 1]) {
    ball(shell, 0.04, 0.24, 0.24, 0x2a2440, s * 0.68, -0.05, 0.1);
    ball(shell, 0.04, 0.17, 0.17, VIOLET, s * 0.7, -0.05, 0.1, GLOW(VIOLET, 1.3));
    ball(shell, 0.03, 0.06, 0.06, 0xffffff, s * 0.72, 0.03, 0.04, GLOW(0xffffff, 0.6));
  }
  const rand = ((sd) => () => ((sd = (sd * 16807) % 2147483647) / 2147483647))(33);
  for (let i = 0; i < 6; i++) ball(shell, 0.16 + rand() * 0.08, 0.06, 0.16 + rand() * 0.08, i % 2 ? MOSS : 0x558b2f, (rand() - 0.5) * 0.7, 0.62 + rand() * 0.04, (rand() - 0.5) * 0.9);
  // 城堡（殼頂）：城牆 + 5 座塔（粉紅尖頂、發光窗、金頂針）
  const castle = nm(pivot(shell, 0, 0.62, 0), 'castle');
  box(castle, 0.86, 0.3, 0.96, STONE, 0, 0.15, 0, 0.2);
  for (let i = -2; i <= 2; i++) for (const zz of [-0.47, 0.47]) box(castle, 0.1, 0.12, 0.1, STONE2, i * 0.19, 0.36, zz, 0.2); // 城垛
  for (const [x, z, h, w] of [[0, 0, 0.82, 0.34], [-0.33, -0.33, 0.52, 0.23], [0.33, -0.33, 0.6, 0.23], [0.31, 0.36, 0.48, 0.21], [-0.31, 0.36, 0.44, 0.2]]) {
    box(castle, w, h, w, STONE2, x, 0.3 + h / 2, z, 0.2);
    box(castle, 0.06, 0.12, 0.03, WIN, x, 0.3 + h * 0.65, z - w / 2 - 0.005, 0.3, GLOW(WIN, 1.3));
    spikeAt(castle, w * 0.75, w * 1.5, 0xff3fa4, x, 0.3 + h + w * 0.75, z, 0, 0, pinkRoof);
    spikeAt(castle, 0.022, 0.16, 0xffc107, x, 0.3 + h + w * 1.55, z);
  }
  // 粉紅黏液滴 + 行過留低嘅粉紅痕
  const drips = [];
  for (let i = 0; i < 4; i++) {
    const d = nm(pivot(foot, (i % 2 ? 1 : -1) * 0.45, 0.2, -0.6 + i * 0.4), 'drip' + i);
    ball(d, 0.06, 0.09, 0.06, PINK, 0, 0, 0, GLOW(PINK, 0.6));
    drips.push({ d, ph: i * 0.37 });
  }
  const trail = box(root, 0.62, 0.03, 1.2, PINK, 0, 0.02, 1.8, 0.4, GLOW(PINK, 0.6));
  g.userData.animate = (t, moving) => {
    const wob = Math.sin(t * 3) * 0.03 * (0.4 + moving);
    foot.scale.z = 1 + wob; // 蠕動
    shell.position.y = 1.18 + Math.abs(Math.sin(t * 3)) * 0.035 * moving;
    shell.rotation.z = Math.sin(t * 1.2) * 0.03;
    neck.position.z = -0.95;
    neck.scale.setScalar(1);
    head.rotation.x = Math.sin(t * 1.5) * 0.05;
    head.rotation.z = Math.sin(t * 0.9) * 0.05 * (1 - moving);
    stalks.forEach((p, i) => {
      p.rotation.x = Math.sin(t * 2 + i) * 0.16;
      p.rotation.z = (i % 2 ? 1 : -1) * (0.12 + Math.sin(t * 1.7 + i * 2) * 0.1);
    });
    const c = (t + 0.7) % 4.6;
    const bl = c < 0.14 ? 0.15 + (Math.abs(c - 0.07) / 0.07) * 0.85 : 1;
    eyes.forEach((e) => (e.scale.y = bl));
    drips.forEach(({ d, ph }) => {
      const k = (t * 0.5 + ph) % 1;
      d.position.y = 0.2 - k * 0.2;
      d.scale.setScalar(1 + k * 0.5);
    });
    trail.visible = moving > 0.1;
  };
  g.userData.move = 'walk';
  g.userData.height = 2.55;
  g.scale.setScalar(1.3);
  bake(g);
  return moves(g, {
    gait: 'slither',
    dur: 3.2,
    fidgets: ['look', 'wiggle', 'look', 'stretch', 'hop'],
    sig(t, k, p) {
      const hide = ramp(p, 0.05, 0.25) * (1 - ramp(p, 0.68, 0.8));
      neck.position.z = -0.95 + 0.55 * hide;
      neck.scale.setScalar(1 - 0.75 * hide);
      shell.rotation.z += 0.12 * Math.sin(t * 30) * win(p, 0.3, 0.62);
      shell.position.y -= 0.12 * hide;
      const boing = win(p, 0.75, 1);
      stalks.forEach((s, i) => (s.rotation.x += 0.5 * Math.sin(t * 25 + i) * boing));
      head.rotation.x += -0.2 * boing;
    },
  });
}
