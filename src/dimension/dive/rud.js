// 🤿 Rud：Krampus' Dimension 第 2 部分帶你潛水嘅友善潛水員 NPC
// 方塊（Roblox）公仔，同 src/owner.js 一樣嘅比例（大約 3.3 米高）：
//   橙紅色潛水衣、潛水鏡推咗上額頭、呼吸管、黃色蛙鞋、聖誕帽 + 綠色頸巾、白色細鬍子、背住氧氣樽、手拎一個捉魚網（冇魚槍）
// 面向 -z。buildRud() 回傳 { g, animate(t), root, head, arms, legs }：animate = 企定呼吸 + 揮手 + 拍蛙鞋

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const materials = new Map();
function mat(color, extra) {
  const key = color + JSON.stringify(extra || {});
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra }));
  return materials.get(key);
}
function box(parent, w, h, d, color, x = 0, y = 0, z = 0, extra) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.15), color.isMaterial ? color : mat(color, extra));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function pivot(parent, x = 0, y = 0, z = 0) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}

export function buildRud() {
  const SKIN = 0xf1c27d;
  const SUIT = 0xff5722; // 橙紅潛水衣
  const SUIT_D = 0xbf360c;
  const BLACK = 0x263238;
  const g = new THREE.Group();
  const root = pivot(g);

  // ---- 腳 + 蛙鞋 ----
  const flippers = [];
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.27, 1.2, 0);
    box(hip, 0.5, 0.6, 0.5, SUIT, 0, -0.28, 0);
    box(hip, 0.44, 0.5, 0.44, SUIT_D, 0, -0.8, 0);
    box(hip, 0.46, 0.06, 0.46, BLACK, 0, -0.55, 0); // 膝蓋線
    const ankle = pivot(hip, 0, -1.08, 0);
    box(ankle, 0.5, 0.2, 0.5, BLACK, 0, 0, 0);
    const fl = pivot(ankle, 0, -0.06, -0.2);
    box(fl, 0.56, 0.06, 0.8, 0xffd600, 0, 0, -0.35); // 黃色蛙鞋
    box(fl, 0.08, 0.08, 0.8, 0xffab00, s * 0.22, 0.02, -0.35);
    flippers.push(fl);
    return hip;
  });

  // ---- 身 ----
  const torso = pivot(root, 0, 1.78, 0);
  box(torso, 1.1, 1.15, 0.6, SUIT, 0, 0, 0);
  box(torso, 0.5, 1.0, 0.04, BLACK, 0, -0.02, -0.31); // 拉鏈位深色條
  box(torso, 0.06, 0.9, 0.03, 0xbdbdbd, 0, 0, -0.34, { metalness: 0.7, roughness: 0.3 }); // 拉鏈
  box(torso, 1.12, 0.18, 0.62, BLACK, 0, -0.5, 0); // 腰帶
  box(torso, 0.24, 0.16, 0.05, 0xb0bec5, 0, -0.5, -0.32, { metalness: 0.7, roughness: 0.3 });
  for (const s of [-1, 1]) box(torso, 0.1, 0.12, 0.66, 0xfff176, s * 0.45, 0.25, 0); // 反光條
  // 氧氣樽（背）
  for (const s of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.0, 12), mat(0x90a4ae, { metalness: 0.6, roughness: 0.3 }));
    tank.position.set(s * 0.21, 0.05, 0.48);
    tank.castShadow = true;
    torso.add(tank);
    const capM = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.14, 12), mat(0x37474f));
    capM.position.set(s * 0.21, 0.6, 0.48);
    torso.add(capM);
  }
  box(torso, 0.7, 0.1, 0.4, BLACK, 0, 0.45, 0.35); // 背帶

  // 綠色頸巾 + 掛落嚟嗰條
  const scarf = box(torso, 0.86, 0.18, 0.7, 0x2e7d32, 0, 0.6, 0);
  box(torso, 0.88, 0.05, 0.72, 0xd32f2f, 0, 0.6, 0);
  const scarfEnd = pivot(torso, 0.3, 0.55, -0.34);
  box(scarfEnd, 0.2, 0.55, 0.08, 0x2e7d32, 0, -0.27, 0);
  box(scarfEnd, 0.21, 0.06, 0.09, 0xd32f2f, 0, -0.45, 0);
  void scarf;

  // ---- 手（右手揮手，左手拎捉魚網）----
  const arms = [-1, 1].map((s) => {
    const shoulder = pivot(root, s * 0.8, 2.25, 0);
    box(shoulder, 0.46, 0.55, 0.46, SUIT, 0, -0.22, 0);
    box(shoulder, 0.4, 0.5, 0.4, SUIT_D, 0, -0.7, 0);
    box(shoulder, 0.42, 0.22, 0.42, BLACK, 0, -1.05, 0); // 手套
    return shoulder;
  });
  // 捉魚網（左手）
  const net = pivot(arms[0], 0, -1.1, -0.1);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.8, 6), mat(0x8d6e63));
  pole.position.set(0, 0.55, -0.05);
  pole.rotation.x = -0.15;
  net.add(pole);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 18), mat(0x37474f, { metalness: 0.6 }));
  ring.position.set(0, 1.55, -0.2);
  ring.rotation.x = -0.15;
  net.add(ring);
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.45, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xe0f7fa, wireframe: true }));
  mesh.position.set(0, 1.33, -0.17);
  mesh.rotation.x = -0.15 + Math.PI;
  net.add(mesh);
  arms[0].rotation.x = -0.25;

  // ---- 頭 ----
  const head = pivot(root, 0, 2.72, 0);
  box(head, 0.8, 0.8, 0.8, SKIN, 0, 0, 0);
  // 濕衣頭套（後面 + 兩邊）
  box(head, 0.86, 0.5, 0.4, SUIT_D, 0, 0.1, 0.24);
  for (const s of [-1, 1]) box(head, 0.06, 0.6, 0.6, SUIT_D, s * 0.42, 0.05, 0.08);
  // 眼、眉、面珠、鼻、笑口
  for (const s of [-1, 1]) {
    box(head, 0.2, 0.2, 0.03, 0xffffff, s * 0.18, 0.06, -0.405);
    box(head, 0.11, 0.13, 0.03, 0x1565c0, s * 0.18, 0.04, -0.42);
    box(head, 0.04, 0.04, 0.02, 0xffffff, s * 0.18 + 0.03, 0.08, -0.437);
    box(head, 0.14, 0.09, 0.02, 0xff8a80, s * 0.29, -0.1, -0.405);
  }
  box(head, 0.14, 0.14, 0.12, 0xe0a96d, 0, -0.06, -0.45);
  // 白色細鬍子（下巴 + 兩撇）
  box(head, 0.56, 0.22, 0.12, 0xfafafa, 0, -0.34, -0.38);
  box(head, 0.3, 0.16, 0.1, 0xfafafa, 0, -0.48, -0.36);
  for (const s of [-1, 1]) box(head, 0.18, 0.07, 0.05, 0xfafafa, s * 0.12, -0.17, -0.44);
  const mouth = box(head, 0.16, 0.05, 0.04, 0xc62828, 0, -0.25, -0.43);
  // 潛水鏡（推上額頭）
  box(head, 0.9, 0.08, 0.86, BLACK, 0, 0.3, 0.0); // 帶
  box(head, 0.7, 0.28, 0.12, BLACK, 0, 0.32, -0.44);
  const lens = new THREE.MeshStandardMaterial({ color: 0x80deea, emissive: 0x26c6da, emissiveIntensity: 0.4, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.85 });
  for (const s of [-1, 1]) box(head, 0.27, 0.2, 0.04, lens, s * 0.16, 0.32, -0.51);
  // 呼吸管（右邊，J 形）
  const snork = mat(0xffd600);
  box(head, 0.08, 0.75, 0.08, snork, 0.47, 0.35, -0.1);
  box(head, 0.08, 0.08, 0.3, snork, 0.47, -0.02, -0.22);
  box(head, 0.1, 0.12, 0.1, 0xff6f00, 0.47, 0.74, -0.1);
  // 聖誕帽（壓喺潛水鏡上面）
  const hat = pivot(head, 0, 0.42, 0.04);
  hat.rotation.z = 0.25;
  box(hat, 0.92, 0.18, 0.9, 0xfafafa, 0, 0, 0);
  box(hat, 0.74, 0.3, 0.72, 0xd32f2f, 0, 0.22, 0.02);
  box(hat, 0.52, 0.28, 0.5, 0xd32f2f, 0.05, 0.48, 0.05);
  box(hat, 0.3, 0.24, 0.3, 0xd32f2f, 0.12, 0.7, 0.08);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(0xfafafa));
  pom.position.set(0.2, 0.88, 0.1);
  hat.add(pom);

  // ---- 動畫：呼吸、揮手、蛙鞋拍拍、頭郁 ----
  function animate(t) {
    root.position.y = Math.sin(t * 2) * 0.03;
    torso.scale.y = 1 + Math.sin(t * 2) * 0.015;
    // 右手：舉高揮手（每 5 秒揮 2 秒，其他時間微微擺）
    const wave = Math.max(0, Math.sin((t * Math.PI) / 5)) ** 2;
    arms[1].rotation.z = wave * 2.5 + Math.sin(t * 1.5) * 0.05;
    arms[1].rotation.x = Math.sin(t * 10) * 0.35 * wave;
    arms[0].rotation.z = -0.08 + Math.sin(t * 1.3) * 0.04;
    net.rotation.z = Math.sin(t * 1.1) * 0.06;
    head.rotation.y = Math.sin(t * 0.6) * 0.25;
    head.rotation.z = -wave * 0.12;
    hat.rotation.z = 0.25 + Math.sin(t * 2.2) * 0.05;
    scarfEnd.rotation.x = Math.sin(t * 1.8) * 0.12;
    flippers.forEach((f, i) => (f.rotation.x = Math.max(0, Math.sin(t * 3 + i * Math.PI)) * 0.25));
    mouth.scale.x = 1 + wave * 0.4;
  }
  return { g, root, head, arms, legs, animate };
}
