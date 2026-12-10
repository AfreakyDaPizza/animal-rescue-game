// 🤿 2D 潛水員（Issue #38「make it 2d for the fishing」）：側面睇見到自己！方塊（Roblox）風格
// 企直起（頭 +y、面向 +x），dive.js 轉：outer.rotation.y = 向左 / 向右，inner.rotation.z = 游水角度。
// 套裝顏色跟 Dive Shop 買咗邊件（setSuit），手拎 🥅 網（swing() 揮）。冇燈（頭燈用 dimension.js 嘅 playerLight）。
//
// const d = buildDiver()
//   d.group（加入 scene）、d.setSuit(hexColor, netHex)、d.update(dt, time, { vx, vy, moving, catching })、d.swing()
//   d.netTip(out)（網口世界座標，俾捉寵物動畫用）

import * as THREE from 'three';

const PI = Math.PI;

export function buildDiver() {
  const group = new THREE.Group(); // 位置 + 向左右
  const body = new THREE.Group(); // 游水角度（轉 z）
  group.add(body);
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
  const M = {
    suit: std(0xff7043),
    trim: std(0x263238),
    skin: std(0xffcc9a),
    tank: std(0xffd54f, { metalness: 0.5, roughness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x80deea, emissive: 0x2a9fc0, emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.3 }),
    fin: std(0xffd54f),
    wood: std(0x8d6e63),
    ring: std(0xffd54f, { metalness: 0.6, roughness: 0.3, emissive: 0x000000 }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 1.8), toneMapped: false }),
    net: new THREE.MeshBasicMaterial({ color: 0xe0f7fa, wireframe: true, transparent: true, opacity: 0.75 }),
  };
  const bx = (parent, w, h, d, m, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  // 身
  bx(body, 0.42, 0.64, 0.5, M.suit, 0, 0, 0);
  bx(body, 0.44, 0.1, 0.52, M.trim, 0, -0.22, 0); // 腰帶
  bx(body, 0.06, 0.5, 0.36, M.trim, 0.22, 0.04, 0); // 心口拉鏈
  // 氧氣樽（背脊 = -x）
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.62, 10), M.tank);
  tank.position.set(-0.31, 0.04, 0);
  body.add(tank);
  bx(body, 0.1, 0.1, 0.1, M.trim, -0.31, 0.4, 0);
  // 頭 + 面罩 + 頭燈
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  body.add(head);
  bx(head, 0.4, 0.38, 0.4, M.suit, 0, 0, 0); // 頭套
  bx(head, 0.06, 0.2, 0.32, M.glass, 0.21, 0.02, 0); // 面罩
  bx(head, 0.03, 0.24, 0.36, M.trim, 0.2, 0.02, 0);
  bx(head, 0.1, 0.08, 0.1, M.lamp, 0.16, 0.22, 0); // 頭燈
  bx(head, 0.06, 0.34, 0.06, M.tank, -0.1, 0.18, 0.2); // 呼吸管
  // 手（膊頭 pivot）
  const arms = [];
  for (const s of [1, -1]) {
    const sh = new THREE.Group();
    sh.position.set(0.02, 0.24, s * 0.31);
    body.add(sh);
    bx(sh, 0.15, 0.48, 0.15, M.suit, 0, -0.22, 0);
    bx(sh, 0.16, 0.12, 0.16, M.skin, 0, -0.48, 0);
    arms.push(sh);
  }
  // 腳 + 蛙鞋
  const legs = [];
  for (const s of [1, -1]) {
    const hip = new THREE.Group();
    hip.position.set(0, -0.3, s * 0.13);
    body.add(hip);
    bx(hip, 0.17, 0.52, 0.17, M.suit, 0, -0.24, 0);
    bx(hip, 0.42, 0.07, 0.26, M.fin, 0.12, -0.52, 0);
    legs.push(hip);
  }
  // 🥅 網（拎喺近鏡頭嗰隻手：arms[0]，z +）
  const net = new THREE.Group();
  net.position.set(0, -0.5, 0.06);
  arms[0].add(net);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.3, 6), M.wood);
  pole.position.y = -0.55;
  net.add(pole);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 18), M.ring);
  ring.position.y = -1.42;
  ring.rotation.y = PI / 2;
  net.add(ring);
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 10, 1, true), M.net);
  mesh.position.set(-0.22, -1.42, 0);
  mesh.rotation.z = -PI / 2;
  net.add(mesh);
  const tip = new THREE.Object3D();
  tip.position.y = -1.42;
  net.add(tip);

  group.scale.setScalar(2.0);

  let face = 1; // 1 = 向右，-1 = 向左
  let yaw = -0.35;
  let roll = 0; // body.rotation.z
  let swingT = 0;
  let stroke = 0;
  return {
    group,
    get face() { return face; },
    setSuit(hex, ringHex) {
      M.suit.color.set(hex);
      if (ringHex != null) M.ring.color.set(ringHex);
    },
    setFace(f) { face = f; },
    swing() { swingT = 0.45; },
    glowNet(on) { M.ring.emissive.setHex(on ? 0x8a6000 : 0x000000); },
    netTip: (out) => tip.getWorldPosition(out),
    update(dt, time, { vx = 0, vy = 0, moving = false, catching = false } = {}) {
      if (vx > 0.4) face = 1;
      else if (vx < -0.4) face = -1;
      // 轉身：經過「望住鏡頭」嗰邊（好似真係轉身）
      const wantYaw = face > 0 ? -0.35 : -PI + 0.35;
      yaw += (wantYaw - yaw) * Math.min(1, dt * 9);
      group.rotation.y = yaw;
      // 游水角度：橫游 = 打橫，向上 = 企直，停低 = 少少斜
      const sp = Math.hypot(vx, vy);
      const a = moving && sp > 0.5 ? Math.atan2(vy, Math.abs(vx)) : 0.9;
      const wantRoll = catching ? -0.5 : a - PI / 2 * (moving && sp > 0.5 ? 1 : 0.95);
      roll += (wantRoll - roll) * Math.min(1, dt * 5);
      body.rotation.z = roll;
      // 手腳
      stroke += dt * (moving ? 7 : 2.2);
      const kick = Math.sin(stroke) * (moving ? 0.55 : 0.18);
      legs[0].rotation.z = kick;
      legs[1].rotation.z = -kick;
      swingT = Math.max(0, swingT - dt);
      const sw = swingT > 0 ? Math.sin((1 - swingT / 0.45) * PI) : 0;
      // 拎網隻手：平時向前少少，揮網 = 向前大力掃
      arms[0].rotation.z = (moving ? 1.2 : 0.7) + Math.sin(stroke * 0.5) * 0.08 + sw * 1.6 + (catching ? 0.6 : 0);
      arms[1].rotation.z = moving ? 2.6 + Math.sin(stroke) * 0.7 : 0.4 + Math.sin(stroke) * 0.25;
      head.rotation.z = Math.sin(time * 1.3) * 0.05;
    },
  };
}
