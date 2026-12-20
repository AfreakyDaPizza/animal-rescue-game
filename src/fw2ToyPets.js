// 🪖 Issue #41 Frostway v2：Clockwork Toyworks 6 隻寵物重做（「活嘅發條戰爭玩具」：黃銅、鋼、漆面、會轉嘅齒輪、發光爐心、蒸氣）
//   🪲 Tin Beetle（Common）：紅漆金花紋甲殼 + 銅犀角 + 背脊發條匙；簽名「Wind-up Zoom」：上鏈 → 甲殼彈開、翼震、打轉衝刺
//   🐧 Marching Penguin（Rare）：鋼甲戰鼓企鵝，銅頭盔 + 發光護目、背脊煙囱；簽名「Drum Roll」：狂打戰鼓，鼓面射出聲波圈
//   🐢 Gearback Tortoise（Epic）：銅板龜殼 + 玻璃鐘罩入面齒輪發光 + 殼邊齒輪；簽名「Clockwork Spin」：縮入殼、殼狂轉、火花
//   🦢 Music Box Swan（Legendary）：金花紋瓷天鵝，翼係一片片金邊瓷羽；簽名「Pirouette」：音樂盒舞台升起，踮腳轉，音符光
//   🐴 Rocking Stallion（Mythic）：深紅漆戰馬 + 銅甲 + 刀片馬鬃，搖椅底有齒輪；簽名「Rocking Gallop」：狂搖 → 企起嘶叫噴蒸氣
//   🦁 Gearmane Lion（Eternal）：鐵板身（爐火由縫透出）、兩層齒輪鬃毛、心口爐窗、兩支煙囱；簽名「Steam Roar」：張口噴爐火 + 蒸氣
// 面向 -z、腳喺 y=0；每隻 = 冇參數 builder → THREE.Group，userData.animate(t, moving, info)，用 finish() 收尾
import * as THREE from 'three';
import { sp, bump, smooth, jumpK } from './petKit39.js';
import {
  TAU, ap, pv, rot, orb, latheY, bone, strut, plate, ring, cyl, cone, bx, tube, cog, mesh, geo,
  brass, steel, ironSeam, lacquer, porcelain, glow, std,
  steam, burst, swirl, shock, halo, sigil, glare, eyeTick, leg, gait4, finish, hsh,
} from './fw2PetKit.js';

const PI = Math.PI;

// 細嘢：一隻右邊甲殼（半個蛋殼，x ≥ 0）；左邊用 phiStart 反方向（唔用負 scale）
const shellGeo = (side) => geo(`elytra${side}`, () => new THREE.SphereGeometry(1, 18, 12, side > 0 ? PI / 2 : -PI / 2, PI, 0, PI / 2));
// 發條匙（轉軸沿 z）
function windKey(parent, s, m, x, y, z) {
  const k = ap(parent, x, y, z);
  rot(cyl(k, 0.03 * s, 0.03 * s, 0.22 * s, m, 0, 0, 0.11 * s, 8), PI / 2);
  for (const d of [-1, 1]) {
    const l = ring(k, 0.08 * s, 0.026 * s, m, d * 0.085 * s, 0, 0.26 * s, TAU, 16);
    l.scale.set(1, 1.25, 1);
  }
  orb(k, 0.045 * s, 0.045 * s, 0.045 * s, m, 0, 0, 0.22 * s);
  return k;
}

// =================================================================
// 🪲 Tin Beetle（Common）
function tinBeetle() {
  const g = new THREE.Group();
  const root = ap(g);
  const RED = lacquer(0xc62828, '#ffcf5a', 'beetle');
  const STL = steel(0x5d6b7a);
  const BR = brass();
  const DARK = std(0x1b1f24, { metalness: 0.5, roughness: 0.4 });
  const CORE = glow(0xff7a1a, 2.2);
  const WING = new THREE.MeshStandardMaterial({ color: 0xffc46b, transparent: true, opacity: 0.45, roughness: 0.2, emissive: 0xff9a2e, emissiveIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  const body = ap(root, 0, 0.3, 0.02);
  // 腹（鋼）+ 腹節
  orb(body, 0.27, 0.15, 0.42, STL, 0, -0.04, 0.05);
  for (let i = 0; i < 4; i++) rot(ring(body, 0.22 - i * 0.03, 0.018, DARK, 0, -0.1, 0.05 + i * 0.1, TAU, 20), PI / 2 + 0.25).scale.set(1, 0.55, 1);
  // 入面嘅爐心 + 齒輪（甲殼打開先見到）
  orb(body, 0.13, 0.08, 0.22, CORE, 0, 0.06, 0.08);
  const innerCog = cog(body, 0.12, BR, 0, 0.12, 0.05, { teeth: 10, depth: 0.03, spokes: 4 });
  innerCog.rotation.x = -PI / 2;
  // 前胸甲（紅漆 + 銅邊）
  orb(body, 0.26, 0.17, 0.19, RED, 0, 0.04, -0.3);
  rot(ring(body, 0.25, 0.02, BR, 0, 0.02, -0.33, PI, 20), 0, 0, 0).scale.set(1, 0.7, 1);
  rot(cone(body, 0.045, 0.16, BR, 0, 0.2, -0.38, 6), -1.0);
  // 兩邊甲殼（會打開）
  const ely = [1, -1].map((s) => {
    const e = ap(body, s * 0.01, 0.08, -0.16);
    const sh = mesh(e, shellGeo(s), RED, 0, 0, 0.24);
    sh.scale.set(0.28, 0.27, 0.44);
    tube(e, [[s * 0.005, 0.22, 0.05], [s * 0.01, 0.2, 0.3], [s * 0.01, 0.1, 0.6]], 0.016, BR, { seg: 12, radial: 6 });
    tube(e, [[s * 0.26, 0.0, 0.0], [s * 0.27, 0.0, 0.25], [s * 0.2, 0.0, 0.55]], 0.014, BR, { seg: 12, radial: 6 });
    for (const z of [0.12, 0.3, 0.46]) orb(e, 0.022, 0.022, 0.022, BR, s * 0.17, 0.17 - Math.abs(z - 0.25) * 0.25, z);
    // 薄翼（摺埋喺甲殼下面）
    const w = ap(e, s * 0.05, 0.04, 0.1);
    const wp = plate(w, 'bwing', [[0, 0], [0.12, 0.08], [0.42, 0.06], [0.6, -0.02], [0.45, -0.1], [0.1, -0.06]], 0.004, WING, 0, 0, 0, { plane: 'flat', bevel: 0 });
    wp.scale.x = s;
    w.visible = false;
    return { e, w, s };
  });
  // 🔑 發條匙
  const keyP = pv(body, 0, 0.2, 0.36);
  keyP.rotation.x = -0.75;
  const key = windKey(keyP, 0.75, BR, 0, 0, 0);
  // 頭：鋼頭盔 + 銅犀角 + 兩支大顎
  const head = ap(root, 0, 0.3, -0.47);
  orb(head, 0.17, 0.12, 0.13, DARK, 0, 0, 0);
  orb(head, 0.15, 0.1, 0.1, STL, 0, 0.04, -0.03);
  tube(head, [[0, 0.06, -0.06], [0, 0.14, -0.2], [0, 0.32, -0.24], [0, 0.44, -0.12]], [0.055, 0.008], BR, { seg: 16, radial: 8 });
  tube(head, [[0, 0.28, -0.24], [0, 0.32, -0.32]], [0.02, 0.004], BR, { seg: 4, radial: 5 });
  const jaws = [-1, 1].map((s) => {
    const j = ap(head, s * 0.08, -0.04, -0.08);
    tube(j, [[0, 0, 0], [s * 0.06, -0.01, -0.12], [-s * 0.02, -0.02, -0.2]], [0.028, 0.005], BR, { seg: 10, radial: 6 });
    return j;
  });
  const E = glare(head, 0.085, 0.03, -0.11, 0.045, 0.02, 0x76ff03, { slant: 0.35 });
  const ants = [-1, 1].map((s) => {
    const a = ap(head, s * 0.1, 0.08, -0.05);
    tube(a, [[0, 0, 0], [s * 0.08, 0.1, 0.0], [s * 0.18, 0.16, -0.1], [s * 0.26, 0.18, -0.2]], 0.009, DARK, { seg: 10, radial: 4 });
    orb(a, 0.025, 0.025, 0.025, glow(0x76ff03, 1.5), s * 0.26, 0.18, -0.2);
    return a;
  });
  // 6 隻腳（大腿向外上，小腿落地），鋼 + 銅關節
  const legs = [];
  for (const s of [-1, 1]) for (const [i, z] of [[0, -0.24], [1, 0.0], [2, 0.24]].map((a) => a)) {
    const l = ap(root, s * 0.2, 0.27, z);
    const kz = (i - 1) * 0.1;
    strut(l, [0, 0, 0], [s * 0.16, 0.06, kz], 0.04, 0.032, RED);
    orb(l, 0.036, 0.036, 0.036, BR, s * 0.16, 0.06, kz);
    strut(l, [s * 0.16, 0.06, kz], [s * 0.25, -0.2, kz * 1.6], 0.03, 0.018, DARK);
    strut(l, [s * 0.25, -0.2, kz * 1.6], [s * 0.3, -0.27, kz * 1.9], 0.016, 0.006, BR);
    legs.push(l);
  }
  const zoomRing = shock(g, 0xffd54f);
  const sparks = burst(g, 26, { color: 0xffb300, size: 0.09, r: 0.9, y: 0.35, up: 1.0, gravity: 0.6 });
  const trail = steam(g, 0, 0.2, 0.4, { n: 10, size: 0.12, reach: 0.8, dir: [0, 0.4, 1], speed: 1.4, alpha: 0.5 });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    root.position.set(0, Math.abs(Math.sin(t * 16)) * 0.012 * moving, 0);
    root.rotation.set(0, 0, 0);
    // 三腳步（三腳一組）
    legs.forEach((l, i) => {
      const grp = (i % 3 === 1) !== i >= 3 ? 0 : PI;
      l.rotation.y = Math.sin(t * 16 + grp) * 0.35 * moving;
      l.rotation.z = (i < 3 ? -1 : 1) * (Math.max(0, Math.cos(t * 16 + grp)) * 0.25 * moving - jk * 0.3);
    });
    key.rotation.z = t * (1.2 + moving * 5);
    innerCog.rotation.z = t * 2;
    ants.forEach((a, i) => (a.rotation.x = Math.sin(t * 3.1 + i * 2) * 0.18 + Math.sin(t * 13) * 0.03));
    jaws.forEach((j, i) => (j.rotation.y = (i ? -1 : 1) * (0.1 + Math.max(0, Math.sin(t * 1.3)) ** 8 * 0.35)));
    head.rotation.set(0, Math.sin(t * 0.8) * 0.2 * (1 - moving), 0);
    body.scale.set(1, 1 + Math.sin(t * 2.2) * 0.02, 1);
    let open = 0;
    let buzz = 0;
    if (k >= 0) {
      const wind = bump(k, 0.0, 0.32);
      const go = smooth((k - 0.3) / 0.6);
      buzz = bump(k, 0.28, 0.96);
      open = smooth((k - 0.22) / 0.1) * (1 - smooth((k - 0.9) / 0.08));
      key.rotation.z += wind * t * 18 + buzz * t * 34;
      root.position.x = Math.sin(t * 70) * 0.012 * wind;
      root.rotation.y = go * PI * 6;
      root.position.z = -Math.sin(go * TAU) * 0.5 * buzz;
      root.position.y += buzz * 0.08 + Math.abs(Math.sin(t * 40)) * 0.02 * buzz;
      zoomRing(buzz * 0.9, 0.4 + go * 0.9);
      sparks(smooth((k - 0.3) / 0.5));
      jaws.forEach((j, i) => (j.rotation.y += (i ? -1 : 1) * buzz * Math.sin(t * 30) * 0.2));
    } else {
      zoomRing(0, 0);
      sparks(0);
    }
    ely.forEach(({ e, w, s }) => {
      e.rotation.set(-open * 0.35, 0, s * open * 0.85);
      w.visible = open > 0.3;
      w.rotation.set(0, -s * 0.2, s * (0.4 + Math.sin(t * 90) * 0.5) * buzz);
    });
    CORE.emissiveIntensity = 1.6 + Math.sin(t * 4) * 0.4 + buzz * 2;
    trail(t, buzz + moving * 0.2);
    eyeTick(E, t, 0.4, buzz * 2);
  };
  return finish(g, { move: 'walk', gait: 'walk', dur: 3.2 });
}

// =================================================================
// 🦁 Gearmane Lion（Eternal）
const BLADE = [[0, -0.06], [0.5, -0.09], [1, 0], [0.5, 0.09], [0, 0.06]];
// 一圈刀片（xy 平面，向外），n 片、內半徑 r0、長 len
function bladeRing(p, n, r0, len, w, m, key, z = 0, tilt = 0) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const b = plate(p, `bl${key}`, BLADE, 0.04, m, Math.cos(a) * r0, Math.sin(a) * r0, z, { bevel: 0.012 });
    b.rotation.set(0, tilt, a);
    b.scale.set(len, w / 0.18, 1);
  }
}
function gearmaneLion() {
  const g = new THREE.Group();
  const root = ap(g);
  const IRON = ironSeam(0xff6a00, 0x3a3d44, 'lion');
  const BR = brass();
  const CU = brass(0xc46a35, 'cu');
  const STL = steel(0x6f7c8a);
  const DARK = std(0x16181c, { metalness: 0.6, roughness: 0.35 });
  const FIRE = glow(0xff7a1a, 2.4);
  const body = ap(root, 0, 2.25, 0.15);
  // 身：胸大、腰窄、後腿肌
  orb(body, 0.82, 0.84, 0.78, IRON, 0, 0.05, -0.65);
  orb(body, 0.66, 0.66, 1.0, IRON, 0, 0.0, 0.2);
  orb(body, 0.68, 0.7, 0.62, IRON, 0, 0.02, 0.9);
  // 背脊銅鰭 + 肩甲 + 腰帶
  for (let i = 0; i < 7; i++) {
    const z = -0.85 + i * 0.3;
    const f = plate(body, 'lfin', [[0, 0], [0.12, 0.34], [0.32, 0.36], [0.26, 0]], 0.05, BR, 0, 0.72 - Math.abs(z - 0.1) * 0.1, z + 0.12, { plane: 'side', bevel: 0.015 });
    f.scale.setScalar(1 - Math.abs(i - 3) * 0.12);
  }
  for (const s of [-1, 1]) {
    const pa = orb(body, 0.5, 0.42, 0.55, BR, s * 0.55, 0.32, -0.7);
    pa.rotation.z = s * 0.5;
    for (let i = 0; i < 3; i++) rot(cone(body, 0.07, 0.3, STL, s * (0.75 + i * 0.04), 0.62 - i * 0.12, -0.95 + i * 0.25, 6), 0, 0, -s * 0.9);
    // 側邊鍋爐窗（發光 + 鐵枝）
    const win = pv(body, s * 0.66, 0.0, 0.2);
    win.rotation.y = s * PI / 2;
    rot(cyl(win, 0.27, 0.27, 0.08, FIRE, 0, 0, 0, 20), PI / 2);
    rot(ring(win, 0.29, 0.05, BR, 0, 0, -0.03, TAU, 24), 0);
    for (let j = -2; j <= 2; j++) bx(win, 0.03, 0.5 * Math.cos(j * 0.35), 0.03, DARK, j * 0.1, 0, -0.06);
    for (let j = 0; j < 8; j++) orb(win, 0.025, 0.025, 0.025, STL, Math.cos((j / 8) * TAU) * 0.29, Math.sin((j / 8) * TAU) * 0.29, -0.07);
  }
  rot(ring(body, 0.68, 0.06, BR, 0, 0, 0.55, TAU, 28), 0).scale.set(1, 1.02, 1);
  rot(ring(body, 0.85, 0.06, CU, 0, 0.05, -0.32, TAU, 28), 0);
  // 兩支煙囱
  const stacks = [-1, 1].map((s) => {
    const c = pv(body, s * 0.3, 0.55, 0.35);
    c.rotation.set(0.35, 0, s * 0.18);
    latheY(c, 'lstack', [[0.2, 0], [0.16, 0.2], [0.14, 0.7], [0.22, 0.85], [0.24, 1.0], [0.18, 1.02]], BR, 0, 0, 0, 16);
    rot(ring(c, 0.155, 0.03, DARK, 0, 0.45, 0, TAU, 16), PI / 2);
    rot(cyl(c, 0.17, 0.17, 0.02, FIRE, 0, 1.0, 0, 14), 0);
    return c;
  });
  const smoke = stacks.map((c, i) => steam(g, (i ? 1 : -1) * 0.42, 3.85, 0.85, { n: 9, size: 0.38, reach: 1.6, spread: 0.5, dir: [(i ? 1 : -1) * 0.15, 1, 0.35], speed: 0.45, alpha: 0.55 }));
  // 頭
  const head = ap(root, 0, 2.8, -1.4);
  orb(head, 0.42, 0.4, 0.48, BR, 0, 0.05, 0);
  orb(head, 0.3, 0.24, 0.36, STL, 0, -0.08, -0.36);
  orb(head, 0.16, 0.1, 0.1, DARK, 0, 0.02, -0.68);
  // 眉骨（斜，嬲）+ 鼻樑 + 面頰板
  for (const s of [-1, 1]) {
    const br = bx(head, 0.3, 0.07, 0.16, DARK, s * 0.17, 0.2, -0.36);
    br.rotation.set(0.2, 0, s * -0.32);
    const ck = orb(head, 0.2, 0.18, 0.28, CU, s * 0.26, -0.08, -0.2);
    ck.rotation.y = s * 0.4;
    const ear = plate(head, 'lear', [[0, 0], [0.12, 0.3], [0.24, 0]], 0.05, BR, s * 0.3, 0.38, 0.05, { bevel: 0.015 });
    ear.rotation.set(0, 0, -s * 0.4);
  }
  bx(head, 0.1, 0.06, 0.4, BR, 0, 0.17, -0.42).rotation.x = 0.28;
  for (const s of [-1, 1]) rot(cone(head, 0.035, 0.18, std(0xeeeeee, { metalness: 0.7, roughness: 0.2 }), s * 0.14, -0.3, -0.54, 6), PI);
  orb(head, 0.22, 0.14, 0.25, FIRE, 0, -0.22, -0.3);
  const jaw = ap(head, 0, -0.22, -0.12);
  orb(jaw, 0.26, 0.11, 0.38, STL, 0, -0.04, -0.24);
  bx(jaw, 0.3, 0.05, 0.3, DARK, 0, -0.1, -0.2);
  for (const s of [-1, 1]) rot(cone(jaw, 0.03, 0.14, std(0xeeeeee, { metalness: 0.7, roughness: 0.2 }), s * 0.13, 0.08, -0.48, 6), 0);
  const E = glare(head, 0.16, 0.12, -0.44, 0.07, 0.026, 0xffb300, { slant: 0.34, k: 3 });
  // 🌞 鬃毛：外圈銅刀片 + 中間黑鋼齒輪（反方向轉）+ 內圈銅刀片
  const maneBig = ap(head, 0, 0.05, 0.18);
  bladeRing(maneBig, 18, 0.55, 0.62, 0.2, BR, 'm1', 0, 0);
  const maneCog = cog(head, 0.82, DARK, 0, 0.05, 0.26, { teeth: 20, depth: 0.08, spokes: 6 });
  const maneIn = ap(head, 0, 0.05, 0.08);
  bladeRing(maneIn, 12, 0.42, 0.42, 0.22, CU, 'm2', 0, 0.3);
  rot(ring(maneIn, 0.48, 0.05, FIRE, 0, 0, 0.02, TAU, 28), 0);
  // 腳
  const paw = (knee, y) => {
    orb(knee, 0.22, 0.14, 0.27, BR, 0, y - 0.02, -0.06);
    for (const x of [-0.12, 0, 0.12]) rot(cone(knee, 0.04, 0.16, DARK, x, y - 0.06, -0.34, 6), -PI / 2 - 0.3);
  };
  const legs = [[-1, -0.78, 0], [1, -0.78, 0], [-1, 1.0, 1], [1, 1.0, 1]].map(([s, z, b]) => {
    const L = leg(root, s * 0.52, b ? 2.25 : 2.15, z, { up: b ? 1.0 : 0.95, low: 0.97, r0: b ? 0.34 : 0.3, r1: 0.2, r2: 0.15, m: IRON, mLow: STL, joint: BR, foot: paw, hip0: b ? -0.15 : 0.05, knee0: b ? 0.3 : -0.05 });
    const ar = orb(L.hip, 0.34, 0.42, 0.36, BR, s * 0.06, -0.2, 0);
    ar.rotation.z = s * 0.15;
    return L;
  });
  // 尾：4 節鋼鏈 + 發光尖刺錘
  const tailRoot = ap(root, 0, 2.45, 1.45);
  const tail = [];
  let cur = tailRoot;
  for (let i = 0; i < 4; i++) {
    const seg = ap(cur, 0, i ? 0.38 : 0, 0);
    if (!i) seg.rotation.x = 0.9;
    bone(seg, 0.08 - i * 0.012, 0.07 - i * 0.012, 0.32, STL, 0, 0.38, 0).rotation.x = PI;
    rot(ring(seg, 0.09 - i * 0.012, 0.03, BR, 0, 0.02, 0, TAU, 14), PI / 2);
    tail.push(seg);
    cur = seg;
  }
  const mace = pv(cur, 0, 0.48, 0);
  orb(mace, 0.15, 0.15, 0.15, FIRE, 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const c = cone(mace, 0.05, 0.2, DARK, Math.cos(a) * 0.15, (i % 2 ? 0.06 : -0.06), Math.sin(a) * 0.15, 6);
    c.rotation.set(Math.sin(a) * PI / 2, 0, -Math.cos(a) * PI / 2);
  }
  // 特效
  const sg = sigil(g, 2.3, 0xff9a2e, { opacity: 0.35, teeth: true });
  const hl = halo(g, 2.5, 0xff7a1a, 0.35);
  const embers = swirl(g, 34, { color: 0xffa040, size: 0.16, r: 2.4, h: 4.2, speed: 0.22, spin: 0.5 });
  const breath = steam(head, 0, -0.25, -0.7, { n: 18, color: 0xff8a2a, size: 0.5, reach: 3.0, spread: 0.6, dir: [0, -0.1, -1], speed: 1.6, additive: true, alpha: 0.9, grow: 2.6 });
  const breathW = steam(head, 0, -0.2, -0.75, { n: 12, size: 0.4, reach: 2.2, spread: 0.8, dir: [0, 0.3, -1], speed: 1.1, alpha: 0.5 });
  const sh1 = shock(g, 0xffb24a);
  const sh2 = shock(g, 0xff6a00);
  const sparks = burst(g, 40, { color: 0xffc04a, size: 0.14, r: 2.6, y: 2.5, up: 1.4, gravity: 1.5 });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    const br = Math.sin(t * 1.6);
    root.position.set(0, Math.abs(Math.sin(t * 6)) * 0.05 * moving, 0);
    body.scale.set(1 + br * 0.015, 1 + br * 0.02, 1);
    body.rotation.set(0, 0, Math.sin(t * 3) * 0.02 * moving);
    gait4(legs, t, moving, { speed: 6, amp: 0.42, lift: 0.8 });
    if (jk) legs.forEach((L, i) => (L.hip.rotation.x += (i < 2 ? -0.5 : 0.5) * jk));
    head.rotation.set(Math.sin(t * 1.6) * 0.03, Math.sin(t * 0.5) * 0.22 * (1 - moving), 0);
    jaw.rotation.x = 0.05 + Math.max(0, Math.sin(t * 0.7)) ** 12 * 0.25;
    maneBig.rotation.z = t * 0.25;
    maneCog.rotation.z = -t * 0.4;
    maneIn.rotation.z = t * 0.6;
    tail.forEach((s, i) => {
      s.rotation.z = Math.sin(t * 1.4 - i * 0.6) * 0.22;
      if (i) s.rotation.x = 0.25 + Math.sin(t * 1.1 - i * 0.5) * 0.08;
    });
    let roar = 0;
    let inhale = 0;
    if (k >= 0) {
      inhale = bump(k, 0.0, 0.32);
      roar = smooth((k - 0.24) / 0.08) * (1 - smooth((k - 0.88) / 0.1));
      root.position.y -= inhale * 0.18;
      root.position.z = inhale * 0.15 - roar * 0.12;
      body.rotation.x = -roar * 0.08;
      head.rotation.x += inhale * 0.2 - roar * 0.38;
      head.rotation.y *= 1 - roar;
      jaw.rotation.x = 0.05 + roar * 0.85 + Math.sin(t * 34) * 0.05 * roar;
      maneBig.rotation.z += roar * t * 5;
      maneCog.rotation.z -= roar * t * 7;
      maneIn.rotation.z += roar * t * 9;
      legs[0].hip.rotation.x -= roar * 0.18;
      legs[1].hip.rotation.x -= roar * 0.18;
      const q = smooth((k - 0.3) / 0.6);
      sh1(bump(k, 0.3, 0.8) * 0.85, 1.5 + q * 5);
      const q2 = smooth((k - 0.48) / 0.45);
      sh2(bump(k, 0.48, 0.95) * 0.8, 1 + q2 * 5);
      sparks(smooth((k - 0.28) / 0.6));
    } else {
      sh1(0, 0);
      sh2(0, 0);
      sparks(0);
    }
    IRON.emissiveIntensity = 1.3 + 0.4 * Math.sin(t * 2.2) - inhale * 0.8 + roar * 2.2;
    FIRE.emissiveIntensity = 2.2 + 0.5 * Math.sin(t * 3.1) + roar * 2.5;
    smoke.forEach((f, i) => f(t + i * 0.37, 0.45 + roar * 0.55 + inhale * 0.3));
    breath(t, roar);
    breathW(t, roar * 0.8);
    embers(t, 0.55 + roar * 0.45);
    sg.rotation.z = t * 0.15 + roar * t * 0.6;
    sg.material.opacity = 0.3 + roar * 0.45;
    hl.material.opacity = 0.3 + roar * 0.4;
    eyeTick(E, t, 0.9, roar * 3);
  };
  return finish(g, { move: 'walk', fidgets: ['look', 'wiggle', 'sniff', 'look', 'stretch', 'shake'], dur: 3.6 });
}

// =================================================================
// 🐧 Marching Penguin（Rare）
const FLIP = [[0, 0.05], [0.1, 0.06], [0.42, 0.02], [0.55, -0.03], [0.4, -0.06], [0, -0.06]];
function marchingPenguin() {
  const g = new THREE.Group();
  const root = ap(g);
  const NAVY = lacquer(0x1c2a4a, '#ffcf5a', 'peng');
  const RED = lacquer(0xa31515, '#ffcf5a', 'drum');
  const WH = porcelain(0xf4f1ea, 'peng');
  const BR = brass();
  const STL = steel(0x6f7c8a);
  const DARK = std(0x15181d, { metalness: 0.5, roughness: 0.35 });
  const CYAN = glow(0x40c4ff, 2.2);
  const body = ap(root, 0, 0.62, 0);
  orb(body, 0.33, 0.47, 0.31, NAVY, 0, 0, 0.02);
  orb(body, 0.25, 0.4, 0.12, WH, 0, -0.02, -0.21);
  // 銅箍 + 鉚釘、胸前發光管
  for (const y of [0.22, -0.2]) rot(ring(body, 0.3 - Math.abs(y) * 0.2, 0.025, BR, 0, y, 0.02, TAU, 26), PI / 2).scale.set(1, 1.05, 1);
  rot(ring(body, 0.25, 0.04, BR, 0, 0.4, 0.02, TAU, 24), PI / 2 - 0.15);
  for (const y of [0.1, -0.02, -0.14]) orb(body, 0.025, 0.025, 0.025, BR, 0, y, -0.33);
  for (const s of [-1, 1]) tube(body, [[s * 0.12, 0.3, -0.25], [s * 0.18, 0.05, -0.3], [s * 0.12, -0.25, -0.26]], 0.014, CYAN, { seg: 10, radial: 5 });
  // 背：大發條匙 + 細排氣管
  const key = windKey(body, 1.05, BR, 0, 0.05, 0.3);
  const pipe = pv(body, 0.16, 0.25, 0.22);
  pipe.rotation.set(0.4, 0, -0.2);
  latheY(pipe, 'ppipe', [[0.05, 0], [0.045, 0.25], [0.07, 0.3], [0.06, 0.32]], BR, 0, 0, 0, 10);
  const puff = steam(g, 0.24, 1.25, 0.35, { n: 8, size: 0.13, reach: 0.7, spread: 0.2, dir: [0.2, 1, 0.3], speed: 0.8, alpha: 0.5 });
  // 尾：鋼片
  for (const s of [-1, 1]) rot(plate(body, 'ptail', [[0, 0], [0.08, -0.22], [0, -0.3], [-0.06, -0.2]], 0.03, STL, s * 0.07, -0.36, 0.25, { bevel: 0.01 }), 0.9, 0, s * 0.2);
  // 頭 + 尖頂銅盔
  const head = ap(root, 0, 1.13, -0.01);
  orb(head, 0.23, 0.22, 0.24, NAVY, 0, 0, 0);
  orb(head, 0.17, 0.14, 0.14, WH, 0, -0.08, -0.12);
  rot(cone(head, 0.055, 0.3, STL, 0, -0.04, -0.34, 4), -PI / 2 - 0.12, PI / 4);
  rot(cone(head, 0.04, 0.22, DARK, 0, -0.08, -0.3, 4), -PI / 2 - 0.32, PI / 4);
  const helm = pv(head, 0, 0.06, 0.01);
  mesh(helm, geo('phelm', () => new THREE.SphereGeometry(0.26, 22, 10, 0, TAU, 0, PI / 2)), BR, 0, 0, 0);
  rot(ring(helm, 0.255, 0.03, DARK, 0, 0.01, 0, TAU, 26), PI / 2);
  latheY(helm, 'pspike', [[0.07, 0.22], [0.05, 0.3], [0.035, 0.32], [0.01, 0.5]], BR, 0, 0, 0, 10);
  plate(helm, 'pcrest', [[0, 0], [0.24, 0.06], [0.34, 0.18], [0.1, 0.22], [-0.2, 0.12]], 0.025, CYAN, 0, 0.2, 0.08, { plane: 'side', bevel: 0.008 });
  // 護目鏡：一條發光窄縫
  const visor = bx(helm, 0.36, 0.05, 0.08, DARK, 0, -0.02, -0.2);
  visor.rotation.x = 0.2;
  const E = glare(head, 0.08, 0.04, -0.235, 0.05, 0.018, 0x40c4ff, { slant: 0.32, k: 2.8 });
  // 🥁 戰鼓
  const drum = ap(root, 0, 0.5, -0.43);
  drum.rotation.x = -0.4;
  cyl(drum, 0.23, 0.23, 0.2, RED, 0, 0, 0, 24);
  const head2 = cyl(drum, 0.215, 0.215, 0.205, WH, 0, 0.003, 0, 24);
  head2.scale.set(1, 1, 1);
  for (const y of [-0.105, 0.105]) rot(ring(drum, 0.23, 0.025, BR, 0, y, 0, TAU, 24), PI / 2);
  const zig = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * TAU;
    zig.push([Math.cos(a) * 0.236, i % 2 ? 0.09 : -0.09, Math.sin(a) * 0.236]);
  }
  tube(drum, zig, 0.008, std(0xf0e4c8), { seg: 64, radial: 4 });
  const DRUMGLOW = glow(0x40c4ff, 0.2);
  rot(cyl(drum, 0.17, 0.17, 0.01, DRUMGLOW, 0, 0.106, 0, 20), 0);
  // 翼（刀片）+ 鼓棍
  const flips = [-1, 1].map((s) => {
    const f = ap(root, s * 0.31, 0.88, -0.02);
    const fp = plate(f, 'pflip', FLIP, 0.04, NAVY, 0, 0, 0, { bevel: 0.012 });
    fp.rotation.set(0, PI / 2, -PI / 2 - s * 0.1);
    fp.scale.x = 1.0;
    tube(f, [[s * 0.01, 0, -0.05], [s * 0.02, -0.3, -0.06], [s * 0.01, -0.48, -0.02]], 0.012, BR, { seg: 8, radial: 4 });
    const st = pv(f, 0, -0.42, -0.04);
    st.rotation.set(-1.3, 0, -s * 0.55);
    cyl(st, 0.016, 0.016, 0.34, BR, 0, 0.15, 0, 6);
    orb(st, 0.04, 0.04, 0.04, CYAN, 0, 0.33, 0);
    return f;
  });
  // 短腿 + 銅蹼
  const feet = [-1, 1].map((s) => {
    const f = ap(root, s * 0.13, 0.2, 0);
    bone(f, 0.05, 0.045, 0.12, STL, 0, 0, 0);
    plate(f, 'pfoot', [[0, 0.04], [-0.1, -0.16], [-0.03, -0.12], [0, -0.2], [0.03, -0.12], [0.1, -0.16]], 0.03, BR, 0, -0.17, -0.02, { plane: 'flat', bevel: 0.01 });
    return f;
  });
  const rings = [0, 1, 2].map(() => shock(drum, 0x7fdcff, { vertical: true, width: 0.85 }));
  const sparks = burst(g, 18, { color: 0x9be7ff, size: 0.07, r: 0.7, x: 0, y: 0.6, z: -0.5, up: 1.2, gravity: 0.5 });
  const notes = swirl(g, 14, { color: 0x7fdcff, size: 0.1, r: 0.8, h: 1.4, y0: 0.4, speed: 0.5, spin: 1.2 });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    const step = Math.sin(t * 8);
    root.rotation.set(0, 0, step * 0.07 * moving);
    root.position.set(0, Math.abs(step) * 0.04 * moving + jk * 0.05, 0);
    feet.forEach((f, i) => (f.rotation.x = (i ? -1 : 1) * step * 0.6 * moving));
    body.scale.set(1, 1 + Math.sin(t * 2) * 0.015, 1);
    key.rotation.z = t * (0.9 + moving * 2);
    head.rotation.set(Math.sin(t * 8) * 0.04 * moving, Math.sin(t * 0.7) * 0.25 * (1 - moving), 0);
    // 平時：兩翼慢慢打拍子
    let roll = 0;
    const beat = Math.sin(t * 3);
    flips.forEach((f, i) => {
      f.rotation.set(-0.5 - Math.max(0, i ? beat : -beat) * 0.35, 0, (i ? 1 : -1) * 0.12);
    });
    if (k >= 0) {
      roll = smooth(k / 0.12) * (1 - smooth((k - 0.9) / 0.1));
      flips.forEach((f, i) => {
        const hit = Math.sin(t * 34 + i * PI);
        f.rotation.x = -0.5 * (1 - roll) - roll * (0.75 + hit * 0.45);
      });
      root.position.y += Math.abs(Math.sin(t * 17)) * 0.03 * roll;
      head.rotation.x += Math.sin(t * 17) * 0.06 * roll;
      rings.forEach((r, i) => {
        const u = ((k * 6 + i / 3) % 1);
        r(roll * (1 - u), 0.25 + u * 1.6);
      });
      sparks(((k * 3) % 1) * roll);
    } else {
      rings.forEach((r) => r(0, 0));
      sparks(0);
    }
    DRUMGLOW.emissiveIntensity = 0.3 + roll * (2 + Math.abs(Math.sin(t * 34)) * 2);
    CYAN.emissiveIntensity = 2 + Math.sin(t * 3) * 0.4 + roll * 1.5;
    puff(t, 0.5 + roll * 0.5);
    notes(t, roll);
    eyeTick(E, t, 0.2, roll * 1.5);
  };
  return finish(g, { move: 'walk', gait: 'waddle', dur: 3.2 });
}

// =================================================================
// 🐢 Gearback Tortoise（Epic）
function gearbackTortoise() {
  const g = new THREE.Group();
  const root = ap(g);
  const BR = brass();
  const CU = brass(0xc46a35, 'cu');
  const STL = steel(0x6f7c8a);
  const IRON = ironSeam(0x40e0ff, 0x30353c, 'tort');
  const DARK = std(0x15181d, { metalness: 0.5, roughness: 0.35 });
  const CORE = glow(0x40e0ff, 2.4);
  const GLASS = new THREE.MeshStandardMaterial({ color: 0xbfefff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, emissive: 0x40c4ff, emissiveIntensity: 0.25, depthWrite: false });
  const shell = ap(root, 0, 0.42, 0.05);
  // 龜殼：銅圓頂 + 鋼裙邊 + 銅骨（由頂落到邊）
  latheY(shell, 'tshell', [[1.0, 0], [1.02, 0.08], [0.95, 0.3], [0.78, 0.52], [0.5, 0.68], [0.2, 0.74], [0.01, 0.75]], BR, 0, 0, 0, 28).scale.set(0.92, 1, 1.12);
  latheY(shell, 'tskirt', [[0.98, -0.12], [1.08, -0.04], [1.06, 0.1], [0.98, 0.12]], STL, 0, 0, 0, 28).scale.set(0.92, 1, 1.12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + PI / 8;
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const u = 0.22 + (j / 6) * 0.78;
      const r = u;
      const y = 0.75 * Math.cos(u * PI / 2) ** 0.8 + 0.03;
      pts.push([Math.cos(a) * r * 0.92 * 1.0, y, Math.sin(a) * r * 1.12]);
    }
    tube(shell, pts, 0.035, CU, { seg: 14, radial: 6 });
    for (let j = 0; j < 9; j++) {
      const a2 = a + (j / 9) * (TAU / 8);
      orb(shell, 0.025, 0.025, 0.025, DARK, Math.cos(a2) * 1.05 * 0.92, 0.04, Math.sin(a2) * 1.05 * 1.12);
    }
    rot(cone(shell, 0.06, 0.22, DARK, Math.cos(a) * 1.04 * 0.92, 0.12, Math.sin(a) * 1.04 * 1.12, 6), Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
  }
  // 肋之間凸起嘅鐵板（縫發藍光）
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const pl = orb(shell, 0.26, 0.07, 0.3, IRON, Math.cos(a) * 0.62 * 0.92, 0.52, Math.sin(a) * 0.62 * 1.12);
    pl.rotation.set(Math.sin(a) * 0.75, -a, 0);
    pl.rotation.order = 'YXZ';
    pl.rotation.set(0.75, -a + PI / 2, 0);
    const p2 = orb(shell, 0.2, 0.06, 0.22, CU, Math.cos(a) * 0.9 * 0.92, 0.22, Math.sin(a) * 0.9 * 1.12);
    p2.rotation.order = 'YXZ';
    p2.rotation.set(1.2, -a + PI / 2, 0);
  }
  // 頂：玻璃鐘罩 + 入面發光核心 + 兩個齒輪
  rot(ring(shell, 0.4, 0.05, DARK, 0, 0.6, 0, TAU, 28), PI / 2);
  mesh(shell, geo('tdome', () => new THREE.SphereGeometry(0.4, 22, 10, 0, TAU, 0, PI / 2)), GLASS, 0, 0.6, 0);
  orb(shell, 0.12, 0.12, 0.12, CORE, 0, 0.72, 0);
  const c1 = cog(shell, 0.26, BR, -0.06, 0.74, 0.02, { teeth: 12, depth: 0.03, spokes: 5 });
  c1.rotation.y = 0.3;
  const c2 = cog(shell, 0.17, CU, 0.12, 0.8, -0.08, { teeth: 9, depth: 0.03, spokes: 3 });
  c2.rotation.y = -0.6;
  // 殼邊齒輪（兩邊各 2 個，打側轉）
  const sideCogs = [];
  for (const s of [-1, 1]) for (const z of [-0.35, 0.4]) {
    const p = pv(shell, s * 0.88, 0.24, z);
    p.rotation.y = PI / 2;
    const c = cog(p, 0.24, z < 0 ? BR : CU, 0, 0, 0, { teeth: 12, depth: 0.05, spokes: 4, hub: DARK });
    sideCogs.push([c, s * (z < 0 ? 1 : -1)]);
  }
  // 底（鋼）
  orb(shell, 0.85, 0.16, 1.0, IRON, 0, -0.08, 0);
  // 後面兩個蒸氣口
  for (const s of [-1, 1]) rot(latheY(shell, 'tvent', [[0.07, 0], [0.06, 0.12], [0.09, 0.16]], DARK, s * 0.3, 0.3, 0.98, 10), 1.1);
  const vents = [-1, 1].map((s) => steam(g, s * 0.3, 0.85, 1.25, { n: 8, size: 0.18, reach: 0.9, spread: 0.3, dir: [0, 0.7, 1], speed: 0.7, alpha: 0.5 }));
  // 頸 + 頭（鱷龜咁嘅勾嘴）
  const neck = ap(root, 0, 0.5, -1.12);
  for (let i = 0; i < 3; i++) rot(ring(neck, 0.17 - i * 0.01, 0.05, i % 2 ? STL : DARK, 0, 0.02 * i, -0.08 * i, TAU, 18), 0.4);
  bone(neck, 0.16, 0.14, 0.28, IRON, 0, 0.04, 0).rotation.x = -PI / 2 + 0.4;
  const head = ap(neck, 0, 0.16, -0.32);
  orb(head, 0.2, 0.17, 0.27, STL, 0, 0, 0);
  orb(head, 0.17, 0.08, 0.2, BR, 0, 0.11, -0.03);
  tube(head, [[0, 0.04, -0.2], [0, 0.0, -0.32], [0, -0.1, -0.34]], [0.07, 0.01], BR, { seg: 10, radial: 8 });
  for (const sd of [-1, 1]) rot(bx(head, 0.16, 0.05, 0.12, DARK, sd * 0.1, 0.11, -0.17), 0.1, 0, sd * -0.35);
  const jaw = ap(head, 0, -0.07, -0.05);
  orb(jaw, 0.16, 0.06, 0.22, DARK, 0, -0.02, -0.08);
  const E = glare(head, 0.1, 0.07, -0.2, 0.05, 0.018, 0x40e0ff, { slant: 0.32, k: 2.8 });
  // 四隻柱腳（銅甲鱗 + 鋼爪）
  const claws = (knee, y) => {
    orb(knee, 0.17, 0.08, 0.19, STL, 0, y + 0.02, -0.02);
    for (const x of [-0.09, 0, 0.09]) rot(cone(knee, 0.035, 0.12, DARK, x, y - 0.0, -0.2, 6), -PI / 2 - 0.2);
  };
  const legs = [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]].map(([s, z]) => {
    const L = leg(root, s * 0.68, 0.42, z, { up: 0.16, low: 0.18, r0: 0.2, r1: 0.17, r2: 0.16, m: IRON, mLow: STL, foot: claws });
    L.hip.rotation.z = s * 0.25;
    const sc = orb(L.hip, 0.2, 0.16, 0.2, BR, s * 0.04, -0.06, 0);
    sc.rotation.z = s * 0.3;
    return L;
  });
  const tail = ap(root, 0, 0.35, 1.1);
  rot(cone(tail, 0.1, 0.35, STL, 0, 0, 0.12, 8), PI / 2 + 0.3);
  const sparks = burst(g, 30, { color: 0x9be7ff, size: 0.09, r: 1.6, y: 0.5, up: 0.6, gravity: 0.6 });
  const sparks2 = burst(g, 20, { color: 0xffc04a, size: 0.08, r: 1.3, y: 0.4, up: 0.4, gravity: 0.5 });
  const sh = shock(g, 0x40e0ff);
  const sg = sigil(g, 1.45, 0x40e0ff, { opacity: 0.0, teeth: true });
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    root.position.set(0, Math.abs(Math.sin(t * 4)) * 0.02 * moving + jk * 0.05, 0);
    root.rotation.set(0, 0, Math.sin(t * 4) * 0.03 * moving);
    gait4(legs, t, moving, { speed: 4, amp: 0.35, lift: 0.6 });
    shell.scale.set(1, 1 + Math.sin(t * 1.4) * 0.012, 1);
    neck.rotation.set(Math.sin(t * 1.4) * 0.05, Math.sin(t * 0.6) * 0.3 * (1 - moving), 0);
    head.rotation.set(-0.1, 0, 0);
    jaw.rotation.x = Math.max(0, Math.sin(t * 0.9)) ** 10 * 0.35;
    c1.rotation.z = t * 1.2;
    c2.rotation.z = -t * 1.8;
    sideCogs.forEach(([c, d]) => (c.rotation.z = t * d * (0.6 + moving * 2)));
    tail.rotation.y = Math.sin(t * 2) * 0.25;
    let spin = 0;
    let hide = 0;
    if (k >= 0) {
      hide = smooth(k / 0.15) * (1 - smooth((k - 0.85) / 0.12));
      spin = bump(k, 0.12, 0.9);
      const q = smooth((k - 0.12) / 0.78);
      root.rotation.y = q * PI * 8;
      root.position.y += hide * 0.08 + Math.sin(t * 50) * 0.01 * spin;
      c1.rotation.z += spin * t * 20;
      c2.rotation.z -= spin * t * 26;
      sideCogs.forEach(([c, d]) => (c.rotation.z += t * d * 30 * spin));
      sh(spin * 0.8, 1.2 + q * 1.5);
      sparks(((k * 2.5) % 1) * spin);
      sparks2((((k * 2.5) + 0.5) % 1) * spin);
    } else {
      sh(0, 0);
      sparks(0);
      sparks2(0);
    }
    // 縮入殼
    neck.position.z = -1.12 + hide * 0.6;
    neck.scale.setScalar(1 - hide * 0.6);
    legs.forEach((L) => {
      L.hip.position.y = 0.42 + hide * 0.12;
      L.hip.scale.setScalar(1 - hide * 0.7);
    });
    tail.scale.setScalar(1 - hide * 0.8);
    CORE.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.5 + spin * 3;
    IRON.emissiveIntensity = 1.2 + Math.sin(t * 2) * 0.3 + spin * 2;
    sg.material.opacity = 0.2 + spin * 0.5;
    sg.rotation.z = -t * 0.3 - spin * t * 2;
    vents.forEach((v, i) => v(t + i * 0.4, 0.4 + spin * 0.6));
    eyeTick(E, t, 0.6);
  };
  return finish(g, { move: 'walk', fidgets: ['look', 'wiggle', 'sniff', 'look', 'stretch'], dur: 3.4 });
}

// =================================================================
// 🦢 Music Box Swan（Legendary）
const FEATHER = [[0, 0.035], [0.55, 0.05], [0.8, 0.02], [0.86, 0], [0.78, -0.03], [0.5, -0.045], [0, -0.03]];
// 一排羽毛（打橫 xz，向 side 方向伸出；i 越大越向後擺）
function featherRow(p, n, len, w, m, { fan = 0.9, z0 = 0, y = 0, step = 0.05, key = 'f', side = 1, start = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const f = plate(p, `fe${key}${side}`, side > 0 ? FEATHER : FEATHER.map(([a, b]) => [-a, -b]), 0.02, m, 0, y + i * 0.004, z0 + i * step, { plane: 'flat', bevel: 0.006 });
    f.scale.set(len * (1 - i * 0.03), w / 0.09, 1);
    f.rotation.set(-PI / 2, 0, -side * (start + (i / Math.max(1, n - 1)) * fan));
  }
}
// 八分音符形狀（xy）
const NOTE = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * TAU) * 0.09, Math.sin((i / 12) * TAU) * 0.065]);
function musicNote(p, m, x, y, z, s = 1) {
  const n = pv(p, x, y, z);
  n.scale.setScalar(s);
  plate(n, 'nhead', NOTE, 0.03, m, 0, 0, 0, { bevel: 0.01 }).rotation.z = 0.4;
  bx(n, 0.025, 0.32, 0.03, m, 0.075, 0.16, 0);
  plate(n, 'nflag', [[0, 0], [0.12, -0.1], [0.14, -0.2], [0.04, -0.08], [0, -0.06]], 0.03, m, 0.075, 0.32, 0, { bevel: 0.005 });
  return n;
}
function musicBoxSwan() {
  const g = new THREE.Group();
  const root = ap(g);
  const POR = porcelain(0xf7f3ec, 'swan');
  const BR = brass(0xf0c050, 'gold');
  const STL = steel(0x6f7c8a);
  const DARK = std(0x15181d, { metalness: 0.5, roughness: 0.35 });
  const GEM = glow(0xff2f7a, 2.0);
  const body = ap(root, 0, 0.62, 0.12);
  orb(body, 0.36, 0.3, 0.56, POR, 0, 0, 0);
  orb(body, 0.3, 0.22, 0.4, POR, 0, 0.06, 0.32);
  rot(ring(body, 0.355, 0.025, BR, 0, -0.06, 0, TAU, 30), PI / 2).scale.set(1, 1.55, 1);
  // 尾：向上翹嘅金邊瓷片
  for (let i = -2; i <= 2; i++) {
    const f = plate(body, 'stail', [[0, 0], [0.06, 0.25], [0, 0.36], [-0.06, 0.25]], 0.02, i % 2 ? BR : POR, i * 0.07, 0.1, 0.6, { bevel: 0.008 });
    f.rotation.set(-0.9, 0, -i * 0.22);
  }
  // 背：音樂盒鋼琴筒（會轉）+ 梳
  const drumP = pv(body, 0, 0.3, 0.12);
  const drumC = ap(drumP);
  rot(cyl(drumC, 0.09, 0.09, 0.3, BR, 0, 0, 0, 16), 0, 0, PI / 2);
  for (let i = 0; i < 22; i++) {
    const a = hsh(i) * TAU;
    const x = (hsh(i + 9) - 0.5) * 0.26;
    rot(cyl(drumC, 0.008, 0.008, 0.04, STL, x, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 4), a);
  }
  for (let i = 0; i < 9; i++) bx(drumP, 0.022, 0.012, 0.12 - i * 0.004, STL, -0.13 + i * 0.032, 0.08, -0.12);
  bx(drumP, 0.32, 0.03, 0.06, DARK, 0, 0.08, -0.18);
  // 頸（S 形）+ 金環
  const neckPts = [[0, 0.1, -0.42], [0, 0.42, -0.6], [0, 0.75, -0.48], [0, 1.0, -0.42], [0, 1.08, -0.56]];
  tube(body, neckPts, [0.12, 0.07], POR, { seg: 28, radial: 12 });
  for (const [y, z] of [[0.3, -0.56], [0.62, -0.56]]) rot(ring(body, 0.1, 0.018, BR, 0, y, z, TAU, 18), PI / 2 - 0.5);
  // 頭
  const head = ap(body, 0, 1.08, -0.56);
  orb(head, 0.11, 0.1, 0.15, POR, 0, 0, 0);
  tube(head, [[0, -0.01, -0.1], [0, -0.03, -0.22], [0, -0.07, -0.3]], [0.045, 0.008], BR, { seg: 8, radial: 8 });
  orb(head, 0.04, 0.035, 0.04, DARK, 0, 0.0, -0.13);
  const E = glare(head, 0.06, 0.03, -0.11, 0.035, 0.013, 0xff4f9a, { slant: 0.36, k: 2.8 });
  // 皇冠
  rot(ring(head, 0.08, 0.016, BR, 0, 0.09, 0.0, TAU, 18), PI / 2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    cone(head, 0.018, 0.09 + (i === 0 ? 0.04 : 0), BR, Math.sin(a) * 0.08, 0.14, -Math.cos(a) * 0.08, 5);
  }
  rot(mesh(head, geo('gemO', () => new THREE.OctahedronGeometry(0.035)), GEM, 0, 0.13, -0.09), 0, PI / 4);
  // 翼：主羽（瓷）+ 覆羽（金）+ 小覆羽（瓷）
  const wings = [-1, 1].map((sd) => {
    const w = ap(body, sd * 0.3, 0.16, -0.18);
    featherRow(w, 7, 0.9, 0.12, POR, { fan: 0.7, step: 0.05, key: 'p', side: sd, start: 0.1 });
    featherRow(w, 6, 0.58, 0.09, BR, { fan: 0.55, step: 0.05, y: 0.025, key: 'c', side: sd, start: 0.05 });
    featherRow(w, 5, 0.28, 0.07, POR, { fan: 0.4, step: 0.05, y: 0.045, key: 'c2', side: sd, start: 0.0 });
    return { w, sd };
  });
  // 腳（鋼 + 金蹼）
  const feet = [-1, 1].map((sd) => {
    const f = ap(root, sd * 0.14, 0.42, 0.12);
    bone(f, 0.035, 0.028, 0.32, STL, 0, 0, 0);
    plate(f, 'sfoot', [[0, 0.04], [-0.1, -0.16], [-0.03, -0.12], [0, -0.2], [0.03, -0.12], [0.1, -0.16]], 0.025, BR, 0, -0.38, -0.02, { plane: 'flat', bevel: 0.008 });
    return f;
  });
  // 🎵 音樂盒舞台（簽名先升起）
  const stage = ap(g, 0, -0.3, 0);
  latheY(stage, 'sstage', [[0.75, 0], [0.78, 0.06], [0.7, 0.1], [0.68, 0.18], [0.74, 0.22], [0.72, 0.25], [0.01, 0.25]], POR, 0, 0, 0, 32);
  rot(ring(stage, 0.735, 0.025, BR, 0, 0.22, 0, TAU, 36), PI / 2);
  rot(ring(stage, 0.77, 0.025, BR, 0, 0.06, 0, TAU, 36), PI / 2);
  const st = sigil(stage, 0.66, 0xff7ab8, { opacity: 0.8, y: 0.255 });
  const notes = ap(g, 0, 0.9, 0);
  const NM = glow(0xffc0e0, 2.2);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    musicNote(notes, NM, Math.cos(a) * 0.85, Math.sin(i * 2) * 0.2, Math.sin(a) * 0.85, 0.9).rotation.y = -a + PI / 2;
  }
  const sparkle = swirl(g, 30, { color: 0xff9ad0, size: 0.09, r: 1.0, h: 1.8, y0: 0.2, speed: 0.4, spin: 1.5 });
  const gold = swirl(g, 16, { color: 0xffd27a, size: 0.07, r: 0.6, h: 1.5, y0: 0.4, speed: 0.25, spin: -0.8 });
  const hl = halo(g, 1.2, 0xff6fb0, 0.3);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    const step = Math.sin(t * 7);
    root.position.set(0, Math.abs(step) * 0.03 * moving + jk * 0.04, 0);
    root.rotation.set(0, 0, step * 0.05 * moving);
    feet.forEach((f, i) => (f.rotation.x = (i ? -1 : 1) * step * 0.5 * moving));
    body.rotation.set(Math.sin(t * 1.5) * 0.02, 0, 0);
    head.rotation.set(Math.sin(t * 1.2) * 0.08, Math.sin(t * 0.6) * 0.3 * (1 - moving), 0);
    drumC.rotation.x = t * 1.5;
    let pir = 0;
    if (k >= 0) {
      pir = smooth(k / 0.18) * (1 - smooth((k - 0.86) / 0.12));
      const q = smooth((k - 0.15) / 0.72);
      root.position.y += pir * 0.25;
      root.rotation.y = q * PI * 6;
      feet[1].rotation.x = -pir * 0.9;
      feet[0].rotation.x = pir * 0.1;
      head.rotation.x -= pir * 0.25;
    }
    stage.position.y = -0.3 + pir * 0.3;
    stage.visible = pir > 0.01;
    st.rotation.z = -t * 1.2;
    // 翼：平時收埋貼身；簽名時張開向上
    wings.forEach(({ w, sd }) => {
      w.rotation.set(0, -sd * (1.3 - pir * 1.1), sd * (-0.12 + pir * (0.95 + Math.sin(t * 5) * 0.12)));
    });
    notes.visible = pir > 0.05;
    notes.rotation.y = t * 1.6;
    notes.scale.setScalar(Math.max(0.01, pir));
    notes.position.y = 0.9 + Math.sin(t * 2) * 0.1 + pir * 0.3;
    GEM.emissiveIntensity = 1.8 + Math.sin(t * 3) * 0.6 + pir * 2;
    sparkle(t, 0.3 + pir * 0.7);
    gold(t, 0.5 + pir * 0.5);
    hl.material.opacity = 0.25 + pir * 0.35;
    eyeTick(E, t, 1.3, pir * 1.5);
  };
  return finish(g, { move: 'walk', gait: 'waddle', dur: 3.6 });
}

// =================================================================
// 🐴 Rocking Stallion（Mythic）
function rockingStallion() {
  const g = new THREE.Group();
  const R = 3.2; // 搖椅弧半徑（轉軸喺上面 R）
  const rock = ap(g, 0, R, 0);
  const root = pv(rock, 0, -R, 0);
  const RED = lacquer(0x8e0f12, '#ffcf5a', 'stal');
  const BLK = lacquer(0x15161a, '#ffcf5a', 'stalb');
  const BR = brass();
  const STL = steel(0x7a8796);
  const DARK = std(0x15181d, { metalness: 0.55, roughness: 0.35 });
  const FIRE = glow(0xff5a1a, 2.4);
  // 搖椅底：兩條弧 + 橫樑 + 兩頭齒輪
  for (const sd of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const a = -0.5 + (i / 12) * 1.0;
      pts.push([sd * 0.55, R - Math.cos(a) * R + 0.12, Math.sin(a) * R]);
    }
    tube(root, pts, 0.09, BLK, { seg: 40, radial: 8 });
    tube(root, pts.map(([x, y, z]) => [x * 1.17, y + 0.02, z]), 0.03, BR, { seg: 40, radial: 5 });
  }
  for (const z of [-1.1, 0, 1.1]) rot(cyl(root, 0.06, 0.06, 1.1, BR, 0, R - Math.cos(z / R) * R + 0.2, z, 10), 0, 0, PI / 2);
  const endCogs = [];
  for (const sd of [-1, 1]) for (const z of [-1.5, 1.5]) {
    const p = pv(root, sd * 0.66, R - Math.cos(z / R) * R + 0.5, z);
    p.rotation.y = PI / 2;
    endCogs.push(cog(p, 0.3, BR, 0, 0, 0, { teeth: 12, depth: 0.05, spokes: 4, hub: DARK }));
  }
  // 身
  const body = pv(root, 0, 1.75, 0);
  orb(body, 0.46, 0.5, 0.95, RED, 0, 0, 0);
  orb(body, 0.5, 0.56, 0.5, RED, 0, 0.05, -0.55);
  orb(body, 0.5, 0.52, 0.48, RED, 0, 0.04, 0.6);
  // 鞍 + 鐙 + 胸甲爐窗
  orb(body, 0.47, 0.14, 0.42, BLK, 0, 0.42, 0.05);
  rot(ring(body, 0.48, 0.035, BR, 0, 0.42, 0.05, TAU, 28), PI / 2).scale.set(1, 0.85, 1);
  plate(body, 'scantle', [[-0.3, 0], [-0.25, 0.14], [0, 0.2], [0.25, 0.14], [0.3, 0]], 0.05, BR, 0, 0.5, 0.42, { bevel: 0.015 });
  for (const sd of [-1, 1]) {
    tube(body, [[sd * 0.47, 0.4, 0.0], [sd * 0.52, 0.0, 0.02], [sd * 0.53, -0.3, 0.02]], 0.015, DARK, { seg: 8, radial: 4 });
    rot(ring(body, 0.07, 0.02, BR, sd * 0.53, -0.38, 0.02, TAU, 14), 0, PI / 2);
    const ar = orb(body, 0.2, 0.34, 0.5, BR, sd * 0.38, -0.02, -0.55);
    ar.rotation.z = sd * 0.25;
  }
  const grille = pv(body, 0, -0.05, -1.0);
  rot(cyl(grille, 0.24, 0.24, 0.06, FIRE, 0, 0, 0, 18), PI / 2);
  rot(ring(grille, 0.25, 0.045, BR, 0, 0, -0.02, TAU, 22), 0);
  for (let j = -2; j <= 2; j++) bx(grille, 0.025, 0.44 * Math.cos(j * 0.38), 0.03, DARK, j * 0.09, 0, -0.05);
  // 頸 + 刀片馬鬃 + 銅頸甲
  const neck = ap(body, 0, 0.3, -0.82);
  tube(neck, [[0, -0.1, 0.1], [0, 0.35, -0.1], [0, 0.75, -0.3]], [0.34, 0.24], RED, { seg: 14, radial: 12 });
  for (let i = 0; i < 4; i++) {
    const pl = orb(neck, 0.26 - i * 0.02, 0.1, 0.22, BR, 0, 0.18 + i * 0.17, 0.06 - i * 0.1);
    pl.rotation.x = -0.6;
  }
  for (let i = 0; i < 7; i++) {
    const b = plate(neck, 'smane', [[0, 0], [0.1, 0.42], [0.2, 0.5], [0.16, 0.1]], 0.04, i % 2 ? STL : BR, 0, 0.2 + i * 0.1, 0.22 - i * 0.07, { plane: 'side', bevel: 0.012 });
    b.rotation.set(0, -PI / 2, 0);
    b.scale.setScalar(1.1 - i * 0.07);
  }
  // 頭
  const head = ap(neck, 0, 0.78, -0.34);
  orb(head, 0.22, 0.24, 0.3, RED, 0, 0, 0.02);
  orb(head, 0.17, 0.16, 0.3, RED, 0, -0.14, -0.3);
  orb(head, 0.15, 0.11, 0.12, BLK, 0, -0.18, -0.56);
  const ch = orb(head, 0.14, 0.08, 0.36, BR, 0, 0.1, -0.22);
  ch.rotation.x = 0.35;
  rot(cone(head, 0.05, 0.32, STL, 0, 0.22, -0.3, 6), -0.9);
  for (const sd of [-1, 1]) {
    const ear = plate(head, 'sear', [[0, 0], [0.06, 0.24], [0.12, 0]], 0.04, BR, sd * 0.12, 0.2, 0.12, { bevel: 0.012 });
    ear.rotation.set(-0.2, sd * 0.3, -sd * 0.25);
    orb(head, 0.035, 0.03, 0.03, FIRE, sd * 0.07, -0.18, -0.67);
    rot(ring(head, 0.06, 0.016, BR, sd * 0.15, -0.22, -0.45, TAU, 12), 0, PI / 2);
    rot(bx(head, 0.12, 0.04, 0.1, DARK, sd * 0.14, 0.08, -0.12), 0.2, 0, sd * -0.35);
  }
  const E = glare(head, 0.14, 0.03, -0.12, 0.05, 0.02, 0xff7a1a, { slant: 0.35, k: 3 });
  // 尾：三條銅鏈片
  const tail = ap(body, 0, 0.3, 1.0);
  for (let i = -1; i <= 1; i++) tube(tail, [[0, 0, 0], [i * 0.1, 0.05, 0.3], [i * 0.18, -0.25, 0.6], [i * 0.15, -0.75, 0.75]], [0.07, 0.015], i ? BR : STL, { seg: 16, radial: 6 });
  // 四隻腳（前腳向前斜、後腳向後斜，踩落搖椅）
  const legs = [];
  for (const [sd, z, b] of [[-1, -0.55, 0], [1, -0.55, 0], [-1, 0.6, 1], [1, 0.6, 1]]) {
    const L = ap(body, sd * 0.32, -0.25, z);
    const tilt = b ? 0.42 : -0.42;
    L.rotation.x = tilt;
    L.userData.r0 = tilt;
    bone(L, 0.2, 0.14, 0.62, RED, 0, 0, 0);
    orb(L, 0.13, 0.13, 0.13, BR, 0, -0.64, 0);
    bone(L, 0.12, 0.1, 0.48, STL, 0, -0.66, 0);
    latheY(L, 'shoof', [[0.15, 0], [0.13, 0.12], [0.1, 0.16]], BR, 0, -1.3, 0, 12);
    legs.push(L);
  }
  const sh = shock(g, 0xff8a3a);
  const sparks = burst(g, 32, { color: 0xffb24a, size: 0.12, r: 2.2, y: 0.4, up: 0.8, gravity: 0.8 });
  const nostril = steam(head, 0, -0.2, -0.7, { n: 12, size: 0.16, reach: 1.1, spread: 0.3, dir: [0, -0.3, -1], speed: 1.4, alpha: 0.6 });
  const embers = swirl(g, 22, { color: 0xff9040, size: 0.11, r: 1.8, h: 3.2, speed: 0.25, spin: 0.6 });
  const hl = halo(g, 2.4, 0xff6a20, 0.3);
  g.userData.animate = (t, moving, info) => {
    const k = sp(info);
    const jk = jumpK(info);
    // 平時輕輕搖；行路搖得大
    let ang = Math.sin(t * 1.6) * 0.05 + Math.sin(t * 6) * 0.16 * moving;
    let rear = 0;
    let gal = 0;
    head.rotation.set(-ang * 0.6, Math.sin(t * 0.6) * 0.15 * (1 - moving), 0);
    neck.rotation.set(-ang * 0.4, 0, 0);
    tail.rotation.set(ang * 0.8, Math.sin(t * 1.4) * 0.2, 0);
    legs.forEach((L) => (L.rotation.x = L.userData.r0));
    if (k >= 0) {
      gal = bump(k, 0.0, 0.62);
      rear = bump(k, 0.55, 1.0);
      ang = ang * (1 - gal) + Math.sin(t * 11) * 0.3 * gal - rear * 0.45;
      head.rotation.x = -ang * 0.6 - rear * 0.35 + Math.sin(t * 20) * 0.05 * rear;
      neck.rotation.x = -rear * 0.4;
      legs[0].rotation.x -= rear * 0.9;
      legs[1].rotation.x -= rear * 0.6;
      sh(bump(k, 0.6, 0.98) * 0.8, 1 + smooth((k - 0.6) / 0.38) * 3.5);
      sparks(smooth((k - 0.58) / 0.4));
    } else {
      sh(0, 0);
      sparks(0);
    }
    rock.rotation.x = ang;
    rock.position.y = R + jk * 0.2;
    endCogs.forEach((c, i) => (c.rotation.z = t * (i % 2 ? 1 : -1) * (0.5 + moving * 2 + gal * 6)));
    FIRE.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.5 + gal * 1.5 + rear * 2;
    nostril(t, Math.max(rear, gal * 0.5, Math.max(0, Math.sin(t * 0.8)) ** 6 * 0.5));
    embers(t, 0.4 + gal * 0.6);
    hl.material.opacity = 0.25 + (gal + rear) * 0.3;
    eyeTick(E, t, 0.3, rear * 2);
  };
  return finish(g, { move: 'walk', fidgets: ['look', 'wiggle', 'look', 'stretch', 'shake'], dur: 3.6 });
}

export const TOY_V2 = {
  'Music Box Swan': musicBoxSwan,
  'Rocking Stallion': rockingStallion,
  'Gearback Tortoise': gearbackTortoise,
  'Marching Penguin': marchingPenguin,
  'Gearmane Lion': gearmaneLion,
  'Tin Beetle': tinBeetle,
};
