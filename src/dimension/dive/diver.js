// 🤿 潛水員 v4（3D，第三身鏡頭睇住佢游）：方塊（Roblox）風格，揸住 🥅 網
// v4（Issue #38 12:04「I DONT WANT THAT MANY UPGRADES」）：Gear 淨係 Suit（3 級）+ Net（3 級）。
//   每件 Suit 自帶一套樣（SUIT_LOOK）：頭盔 + 背脊氧氣樽 + 蛙鞋 + 燈
//   0 Wetsuit = 呼吸管 + 黃色細樽 + 短蛙鞋；1 Candy Thermal = 毛毛頭罩 + 拐杖糖樽 + 糖果蛙鞋 + 腰間燈籠；
//   2 Aurora = 極光頭盔 + 紫色噴射樽 + 噴射蛙鞋 + 心口極光瓶      🥅 Net = 網圈顏色 + 大細
// 模型企直起（頭 +y、面向 +x）；group 轉 yaw、bank 轉側、body.rotation.z = 游水角度（−90° = 打橫向前游）。
//
// const d = buildDiver()
//   d.group、d.setGear({ suit, net })（DIVE_SUITS／DIVE_NETS 嘅 index）、d.update(dt, time, { vel, look, moving, catching })
//   d.swing()、d.glowNet(on)、d.netTip(out)（網口世界座標）、d.yaw

import * as THREE from 'three';
import { DIVE_SUITS, DIVE_NETS } from '../../data/dive.js';

// 每件 Suit 嘅樣：helmet／tank／fins／light = 下面 tier() 第幾款（舊 v3 嘅美術照用，揀最靚嗰幾款）
const SUIT_LOOK = [
  { helmet: 0, tank: 0, fins: 0, light: 0, trim: 0x263238, stripe: 0xffffff, glow: 0 },
  { helmet: 1, tank: 2, fins: 2, light: 1, trim: 0x8b1e2e, stripe: 0xffffff, glow: 0 },
  { helmet: 4, tank: 4, fins: 4, light: 3, trim: 0x1a1a2e, stripe: 0x69f0ae, glow: 1.4 },
];

const PI = Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function buildDiver({ scale = 1.7 } = {}) {
  const group = new THREE.Group(); // 位置 + yaw
  const bank = new THREE.Group(); // 轉彎側身
  const body = new THREE.Group(); // 游水角度（轉 z）
  group.add(bank);
  bank.add(body);
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
  const glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });
  const M = {
    suit: std(0xff7043, { emissive: 0x000000 }),
    trim: std(0x263238),
    stripe: std(0xffffff, { emissive: 0x000000 }),
    skin: std(0xffcc9a),
    tank: std(0xffd54f, { metalness: 0.5, roughness: 0.3 }),
    tank2: std(0xffffff, { metalness: 0.4, roughness: 0.35 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x80deea, emissive: 0x2a9fc0, emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.3 }),
    bubble: new THREE.MeshStandardMaterial({ color: 0xc8f4ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false }),
    brass: std(0xc9a13b, { metalness: 0.8, roughness: 0.3 }),
    fin: std(0xffd54f),
    fin2: std(0xffffff),
    wood: std(0x8d6e63),
    ring: std(0xffd54f, { metalness: 0.6, roughness: 0.3, emissive: 0x000000 }),
    lamp: glow(2.4, 2.4, 1.8),
    jet: glow(0.5, 1.3, 1.8),
    aur: glow(0.4, 1.6, 1.1),
    aur2: glow(1.2, 0.4, 1.7),
    ice: glow(1.0, 1.5, 1.8),
    frost: new THREE.MeshStandardMaterial({ color: 0x80d8ff, emissive: 0x1d6f9a, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.3 }),
    gold: glow(2.4, 1.8, 0.5),
    red: glow(2.6, 0.4, 0.4),
    green: glow(0.4, 1.7, 0.6),
    net: new THREE.MeshBasicMaterial({ color: 0xe0f7fa, wireframe: true, transparent: true, opacity: 0.75 }),
  };
  const bx = (parent, w, h, d, m, x, y, z, rot) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    if (rot) mesh.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    parent.add(mesh);
    return mesh;
  };
  const cyl = (parent, rt, rb, h, m, x, y, z, seg = 10, rot) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
    mesh.position.set(x, y, z);
    if (rot) mesh.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    parent.add(mesh);
    return mesh;
  };
  const sph = (parent, r, m, x, y, z, ws = 12, hs = 8) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const tier = (n) => Array.from({ length: n }, () => new THREE.Group());

  // ---------- 身 ----------
  bx(body, 0.42, 0.64, 0.5, M.suit, 0, 0, 0);
  bx(body, 0.44, 0.1, 0.52, M.trim, 0, -0.22, 0); // 腰帶
  bx(body, 0.06, 0.5, 0.36, M.trim, 0.22, 0.04, 0); // 心口拉鏈
  // 間條（Abyss 之後發光）
  for (const s of [1, -1]) bx(body, 0.44, 0.06, 0.04, M.stripe, 0, 0.12, s * 0.26);

  // ---------- 頭 + 頭盔 ----------
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  body.add(head);
  bx(head, 0.4, 0.38, 0.4, M.suit, 0, 0, 0); // 頭套
  bx(head, 0.06, 0.2, 0.32, M.glass, 0.21, 0.02, 0); // 面罩
  bx(head, 0.03, 0.24, 0.36, M.trim, 0.2, 0.02, 0);
  const lampMesh = bx(head, 0.1, 0.08, 0.1, M.lamp, 0.16, 0.22, 0); // 頭燈
  const helmets = tier(6);
  for (const h of helmets) head.add(h);
  // 0：呼吸管
  bx(helmets[0], 0.06, 0.34, 0.06, M.tank, -0.1, 0.18, 0.2);
  // 1：頭罩（毛毛邊）
  bx(helmets[1], 0.46, 0.44, 0.46, M.suit, -0.02, 0.02, 0);
  bx(helmets[1], 0.05, 0.3, 0.38, M.stripe, 0.2, 0.02, 0);
  bx(helmets[1], 0.06, 0.34, 0.06, M.tank, -0.14, 0.2, 0.22);
  // 2：玻璃泡泡頭盔
  sph(helmets[2], 0.38, M.bubble, 0.02, 0.02, 0, 16, 12);
  cyl(helmets[2], 0.3, 0.32, 0.08, M.trim, 0, -0.24, 0, 14);
  // 3：銅頭盔 + 3 個圓窗
  sph(helmets[3], 0.36, M.brass, 0, 0.03, 0, 10, 8);
  for (const [z, y] of [[0, 0.02], [0.24, 0.0], [-0.24, 0.0]]) {
    const win = cyl(helmets[3], 0.11, 0.11, 0.05, M.glass, z === 0 ? 0.33 : 0.2, y, z, 10, [0, 0, PI / 2]);
    if (z) win.rotation.set(PI / 2, 0, 0);
    if (z) win.position.set(0.05, y, z * 1.38);
  }
  cyl(helmets[3], 0.32, 0.36, 0.1, M.brass, 0, -0.28, 0, 12);
  for (let k = 0; k < 6; k++) sph(helmets[3], 0.035, M.trim, Math.cos((k / 6) * PI * 2) * 0.33, -0.28, Math.sin((k / 6) * PI * 2) * 0.33, 5, 4);
  // 4：極光頭盔（深色玻璃 + 發光鰭）
  sph(helmets[4], 0.37, new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.85 }), 0, 0.03, 0, 14, 10);
  bx(helmets[4], 0.06, 0.2, 0.34, M.aur, 0.33, 0.04, 0);
  for (let k = 0; k < 3; k++) bx(helmets[4], 0.24 - k * 0.04, 0.14, 0.04, k % 2 ? M.aur2 : M.aur, -0.06 - k * 0.08, 0.38 + k * 0.04, 0, [0, 0, 0.5]);
  // 5：冰晶皇冠（泡泡 + 冰晶尖 + 金邊）
  sph(helmets[5], 0.39, M.bubble, 0.02, 0.02, 0, 16, 12);
  cyl(helmets[5], 0.27, 0.3, 0.08, M.gold, 0, 0.36, 0, 12);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22 + (k % 2) * 0.1, 5), M.ice);
    c.position.set(Math.cos(a) * 0.25, 0.5 + (k % 2) * 0.05, Math.sin(a) * 0.25);
    helmets[5].add(c);
  }
  sph(helmets[5], 0.06, M.red, 0.27, 0.38, 0, 6, 5);

  // ---------- 🫧 氧氣樽（背脊 = −x）----------
  const tanks = tier(5);
  for (const t of tanks) body.add(t);
  cyl(tanks[0], 0.14, 0.14, 0.62, M.tank, -0.31, 0.04, 0);
  bx(tanks[0], 0.1, 0.1, 0.1, M.trim, -0.31, 0.4, 0);
  for (const s of [1, -1]) cyl(tanks[1], 0.13, 0.13, 0.64, M.tank2, -0.31, 0.04, s * 0.14);
  bx(tanks[1], 0.12, 0.08, 0.4, M.trim, -0.31, 0.4, 0);
  for (const s of [1, -1]) {
    cyl(tanks[2], 0.14, 0.14, 0.66, M.tank2, -0.32, 0.04, s * 0.15);
    for (let k = 0; k < 4; k++) cyl(tanks[2], 0.145, 0.145, 0.07, M.red, -0.32, -0.22 + k * 0.17, s * 0.15);
    cyl(tanks[2], 0.05, 0.05, 0.12, M.green, -0.32, 0.43, s * 0.15, 6);
  }
  for (const s of [1, -1]) {
    cyl(tanks[3], 0.15, 0.15, 0.7, M.frost, -0.33, 0.04, s * 0.15);
    cyl(tanks[3], 0.17, 0.12, 0.12, M.stripe, -0.33, 0.44, s * 0.15);
  }
  const jets = [];
  for (const s of [1, -1]) {
    cyl(tanks[4], 0.18, 0.18, 0.78, new THREE.MeshStandardMaterial({ color: 0x5e35b1, metalness: 0.6, roughness: 0.25, emissive: 0x2a1060 }), -0.36, 0.06, s * 0.17);
    cyl(tanks[4], 0.19, 0.19, 0.06, M.aur2, -0.36, 0.25, s * 0.17);
    cyl(tanks[4], 0.1, 0.14, 0.16, M.trim, -0.36, -0.4, s * 0.17);
    const j = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 8), M.jet);
    j.position.set(-0.36, -0.68, s * 0.17);
    j.rotation.x = PI;
    tanks[4].add(j);
    jets.push(j);
  }

  // ---------- 手（膊頭 pivot）----------
  const arms = [];
  for (const s of [1, -1]) {
    const sh = new THREE.Group();
    sh.position.set(0.02, 0.24, s * 0.31);
    body.add(sh);
    bx(sh, 0.15, 0.48, 0.15, M.suit, 0, -0.22, 0);
    bx(sh, 0.16, 0.12, 0.16, M.skin, 0, -0.48, 0);
    arms.push(sh);
  }
  // ---------- 腳 + 🦶 蛙鞋 ----------
  const legs = [];
  const finSets = [];
  for (const s of [1, -1]) {
    const hip = new THREE.Group();
    hip.position.set(0, -0.3, s * 0.13);
    body.add(hip);
    bx(hip, 0.17, 0.52, 0.17, M.suit, 0, -0.24, 0);
    legs.push(hip);
    const fs = tier(5);
    for (const f of fs) hip.add(f);
    finSets.push(fs);
    bx(fs[0], 0.42, 0.07, 0.26, M.fin, 0.12, -0.52, 0);
    bx(fs[1], 0.72, 0.06, 0.3, M.fin, 0.26, -0.53, 0);
    bx(fs[1], 0.2, 0.065, 0.32, M.fin2, 0.5, -0.53, 0);
    for (let k = 0; k < 4; k++) bx(fs[2], 0.16, 0.07, 0.34, k % 2 ? M.fin2 : M.fin, 0.08 + k * 0.16, -0.53, 0);
    bx(fs[3], 0.7, 0.07, 0.3, M.fin, 0.24, -0.53, 0);
    bx(fs[3], 0.3, 0.2, 0.05, M.fin, 0.2, -0.42, 0, [0, 0, -0.4]);
    bx(fs[4], 0.6, 0.08, 0.3, M.fin, 0.2, -0.53, 0);
    cyl(fs[4], 0.07, 0.1, 0.2, M.trim, -0.02, -0.5, 0, 8, [0, 0, PI / 2]);
    const fj = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 6), M.jet);
    fj.position.set(-0.2, -0.5, 0);
    fj.rotation.z = PI / 2;
    fs[4].add(fj);
    jets.push(fj);
  }

  // ---------- 🔦 燈 ----------
  const lights = tier(5);
  for (const l of lights) body.add(l);
  // 1：腰間燈籠
  bx(lights[1], 0.14, 0.18, 0.14, M.trim, 0.06, -0.32, 0.3);
  bx(lights[1], 0.1, 0.12, 0.1, glow(2.6, 1.6, 0.5), 0.06, -0.32, 0.3);
  // 2：手臂螢光棒
  for (const s of [1, -1]) bx(lights[2], 0.05, 0.3, 0.05, M.green, 0.06, 0.0, s * 0.39);
  // 3：心口極光瓶
  cyl(lights[3], 0.08, 0.08, 0.16, glow(0.5, 1.5, 1.8), 0.24, 0.16, 0.12, 8);
  // 4：頭頂星星
  const starM = glow(2.6, 2.4, 1.0);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), starM);
  star.position.set(0.1, 0.98, 0);
  lights[4].add(star);

  // ---------- 🥅 網（拎喺 arms[0]）----------
  const net = new THREE.Group();
  net.position.set(0, -0.5, 0.06);
  arms[0].add(net);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.3, 6), M.wood);
  pole.position.y = -0.55;
  net.add(pole);
  const netHead = new THREE.Group();
  netHead.position.y = -1.42;
  net.add(netHead);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 18), M.ring);
  ring.rotation.y = PI / 2;
  netHead.add(ring);
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 10, 1, true), M.net);
  mesh.position.set(-0.22, 0, 0);
  mesh.rotation.z = -PI / 2;
  netHead.add(mesh);
  const tip = new THREE.Object3D();
  netHead.add(tip);

  for (const m of [group]) m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  group.scale.setScalar(scale);

  let yaw = 0;
  let pitch = 0;
  let pose = -0.3;
  let bankA = 0;
  let swingT = 0;
  let stroke = 0;
  let netTier = 0;
  let suitTier = 0;
  const _c = new THREE.Color();
  const show = (arr, i) => arr.forEach((g, k) => (g.visible = k === i));
  return {
    group,
    get yaw() { return yaw; },
    setYaw(a) { yaw = a; },
    setGear({ suit = 0, net: n = 0 } = {}) {
      suit = clamp(suit | 0, 0, DIVE_SUITS.length - 1);
      n = clamp(n | 0, 0, DIVE_NETS.length - 1);
      const S = DIVE_SUITS[suit];
      const N = DIVE_NETS[n];
      const LK = SUIT_LOOK[Math.min(suit, SUIT_LOOK.length - 1)];
      suitTier = suit;
      M.suit.color.set(S.color);
      M.trim.color.set(LK.trim);
      M.stripe.color.set(LK.stripe);
      M.stripe.emissive.set(LK.glow ? M.stripe.color : 0x000000);
      M.stripe.emissiveIntensity = LK.glow;
      M.fin.color.set(LK.fins === 2 ? 0xff4081 : LK.fins === 4 ? 0x40c4ff : 0xffd54f);
      M.fin2.color.set(0xffffff);
      M.tank.color.set(LK.tank === 0 ? 0xffd54f : 0xff5252);
      M.tank2.color.set(LK.tank === 2 ? 0xffffff : 0xb0bec5);
      M.ring.color.set(N.color);
      netTier = n;
      netHead.scale.setScalar(1 + n * 0.2);
      M.net.color.set(n >= 1 ? N.color : 0xe0f7fa);
      _c.set(S.lampColor || '#fff3c4');
      M.lamp.color.setRGB(_c.r * 2.6, _c.g * 2.6, _c.b * 2.6);
      lampMesh.scale.setScalar(1 + suit * 0.35);
      show(helmets, LK.helmet);
      show(tanks, LK.tank);
      for (const fs of finSets) show(fs, LK.fins);
      lights.forEach((g, k) => (g.visible = k > 0 && k === LK.light));
    },
    swing() { swingT = 0.45; },
    glowNet(on) { M.ring.emissive.setHex(on || netTier >= 2 ? 0x8a6000 : 0x000000); },
    netTip: (out) => tip.getWorldPosition(out),
    // vel / look = 本地向量；look = 鏡頭望緊嘅方向（停低時面向）
    update(dt, time, { vel, look, moving = false, catching = false, dashing = false, hurt = 0 } = {}) { // dashing／hurt：v4 冇用（冇 Dash、冇障礙物），留低唔會壞
      const hs = Math.hypot(vel.x, vel.z);
      const sp = Math.hypot(hs, vel.y);
      let wantYaw = yaw;
      if (moving && hs > 0.6) wantYaw = Math.atan2(-vel.z, vel.x);
      else if (look && Math.hypot(look.x, look.z) > 0.1) wantYaw = Math.atan2(-look.z, look.x);
      const dy = wrapA(wantYaw - yaw);
      yaw += dy * Math.min(1, dt * (moving ? 6 : 4));
      group.rotation.set(0, yaw, 0);
      const swim = moving && sp > 0.8;
      const wantPitch = swim ? clamp(Math.atan2(vel.y, Math.max(0.01, hs)), -1.3, 1.3) : 0;
      pitch += (wantPitch - pitch) * Math.min(1, dt * 5);
      const wantPose = swim || dashing ? -PI / 2 : catching ? -0.55 : -0.3;
      pose += (wantPose - pose) * Math.min(1, dt * 4);
      body.rotation.z = pose + (swim || dashing ? pitch : 0);
      bankA += (clamp(-dy * 2.2, -0.6, 0.6) * (moving ? 1 : 0.3) - bankA) * Math.min(1, dt * 5);
      bank.rotation.x = bankA;
      // 手腳
      stroke += dt * (dashing ? 16 : moving ? 7 : 2.2);
      const kick = Math.sin(stroke) * (dashing ? 0.8 : moving ? 0.55 : 0.18);
      legs[0].rotation.z = kick;
      legs[1].rotation.z = -kick;
      swingT = Math.max(0, swingT - dt);
      const sw = swingT > 0 ? Math.sin((1 - swingT / 0.45) * PI) : 0;
      arms[0].rotation.z = (dashing ? 2.9 : moving ? 1.2 : 0.7) + Math.sin(stroke * 0.5) * 0.08 + sw * 1.6 + (catching ? 0.6 : 0);
      arms[1].rotation.z = dashing ? 2.9 : moving ? 2.6 + Math.sin(stroke) * 0.7 : 0.4 + Math.sin(stroke) * 0.25;
      head.rotation.z = Math.sin(time * 1.3) * 0.05;
      // 噴射 + 受傷閃紅
      const jk = dashing ? 1.8 : moving ? 1 : 0.5;
      for (const j of jets) j.scale.set(1, jk * (0.8 + Math.random() * 0.4), 1);
      M.suit.emissive.setRGB(hurt > 0 ? 0.9 * hurt : 0, 0, 0);
      star.rotation.y = time * 2;
      if (suitTier >= 2) M.stripe.emissiveIntensity = 1.1 + Math.sin(time * 3) * 0.4;
    },
  };
}
