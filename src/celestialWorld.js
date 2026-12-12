// ⚔️🌠 Issue #38（2026-12-11）：Hub 西面嘅兩個新生態區 + 中間條 🌗 Celestial Crossroads
// - Hub 西牆（頂嗰條路西頭）開咗道閘：未解鎖（state.newBiomesOpen）關住；解鎖咗兩扇門向外打開
// - 🌗 大道：北半邊白金雲石（⚔️ Godfall 嗰邊）、南半邊星光青苔（🌠 Starfall 嗰邊），中間一條金／藍光帶；
//   西頭有一個「日月」紀念碑；南邊牆頂有一幅好高嘅「夜幕」（站喺大道都見到 Starfall 嘅星空）
// - applyCelestialLight：入咗 Godfall → 天空金光；入咗 Starfall → 永遠夜晚（星空、星雲、帶環星球）
// 位置全部喺 src/data/biomeList.js（CROSSROADS、GODFALL_RECT、STARFALL_RECT…）
import * as THREE from 'three';
import { CROSSROADS, HUB_WEST_GATE, HUB_WEST_LANE, CELESTIAL_X, STARFALL_RECT, STARFALL_GATE, GODFALL_GATE, inGodfall, inStarfall, inCrossroads } from './data/biomeList.js';
import { HUB } from './hubShape.js';
import { mat, glow, additive, makeChunks, put, rng, tileTexture, mossTexture, mossGlowTexture, dotTexture } from './celestialKit.js';
import { buildGodfall } from './godfallArt.js';
import { buildStarfall } from './starfallArt.js';
import { celestial, addCollider, westGateFill } from './world.js';
import { makeSign, dynamicSign, THEMES } from './signs.js';

const PI = Math.PI;
const Q = CROSSROADS;
const MID_Z = (Q.minZ + Q.maxZ) / 2; // 12：金／藍分界
// Hub 西閘喺圓牆上嘅位
const GATE_X = HUB.cx - Math.sqrt(HUB.r ** 2 - (HUB_WEST_GATE.z - HUB.cz) ** 2); // ≈ -35.5
let gateDoors = null;

// root：兩個生態區 + 大道（未解鎖收埋）；Hub 西閘本身放喺 scene（一直睇到，關住）
export function buildCelestial(scene, root) {
  const updates = [];
  updates.push(buildGodfall(root));
  updates.push(buildStarfall(root));
  updates.push(buildCrossroads(root, scene));
  updates.push(buildSkyFx(scene));
  root.visible = false;
  return (dt, t) => {
    root.visible = celestial.open;
    if (root.visible) updates.forEach((u) => u(dt, t));
    else updates[2](dt, t); // Hub 西閘扇門照郁
  };
}

// ---- 🌗 大道 + Hub 西閘 ----
function buildCrossroads(scene, hubScene) {
  const C = makeChunks(scene, 60);
  const r = rng(808);
  const updates = [];
  const marble = mat(0xfaf6ec, { roughness: 0.45 });
  const gold = mat(0xffc94a, { metalness: 0.75, roughness: 0.28, emissive: 0x7a4a00, emissiveIntensity: 0.25 });
  const goldGlow = glow(0xffd166, 1.6);
  const navy = mat(0x1d2150, { flatShading: true, roughness: 0.8 });
  const cyan = glow(0x6fe8ff, 1.2, { flatShading: true });
  const violet = glow(0xb388ff, 1.2, { flatShading: true });
  const white = glow(0xf3f7ff, 2);
  // 地板：北半金色雲石磚、南半星光青苔（伸到 Hub 牆腳）
  const x0 = Q.minX - 2;
  const x1 = -33.5;
  const w = x1 - x0;
  const north = new THREE.Mesh(new THREE.BoxGeometry(w, 1, MID_Z - Q.minZ + 1), new THREE.MeshStandardMaterial({ map: tileTexture([w / 5, 2.6]), roughness: 0.45 }));
  north.position.set((x0 + x1) / 2, -0.48, (Q.minZ - 1 + MID_Z) / 2);
  north.receiveShadow = true;
  scene.add(north);
  const south = new THREE.Mesh(new THREE.BoxGeometry(w, 1, Q.maxZ - MID_Z + 1), new THREE.MeshStandardMaterial({ map: mossTexture([w / 10, 1.3]), emissiveMap: mossGlowTexture([w / 14, 0.9]), emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.95 }));
  south.position.set((x0 + x1) / 2, -0.48, (MID_Z + Q.maxZ + 1) / 2);
  south.receiveShadow = true;
  scene.add(south);
  // 中間分界：一金一藍兩條光帶 + 中間一條白光
  put(C, new THREE.BoxGeometry(w, 0.08, 0.35), goldGlow, (x0 + x1) / 2, 0.05, MID_Z - 0.35, 0, 0, 0, false);
  put(C, new THREE.BoxGeometry(w, 0.08, 0.35), cyan, (x0 + x1) / 2, 0.05, MID_Z + 0.35, 0, 0, 0, false);
  put(C, new THREE.BoxGeometry(w, 0.09, 0.12), white, (x0 + x1) / 2, 0.06, MID_Z, 0, 0, 0, false);
  // 中間「日月羅盤」地磚
  const compass = new THREE.Mesh(new THREE.CircleGeometry(7.5, 64), new THREE.MeshStandardMaterial({ map: compassTexture(), emissiveMap: compassTexture(true), emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.4, transparent: true }));
  compass.rotation.x = -PI / 2;
  compass.position.set(CELESTIAL_X, 0.08, MID_Z);
  scene.add(compass);
  updates.push((t) => (compass.material.emissiveIntensity = 0.55 + Math.sin(t * 1.5) * 0.2));

  // 路燈：北邊金燈籠、南邊水晶燈
  for (let x = Q.minX + 10; x < Q.maxX - 2; x += 12) {
    if (Math.abs(x - CELESTIAL_X) < 9) continue;
    put(C, new THREE.CylinderGeometry(0.18, 0.25, 4.2, 8), gold, x, 2.1, Q.minZ + 2.6);
    put(C, new THREE.BoxGeometry(0.9, 1.1, 0.9), marble, x, 4.6, Q.minZ + 2.6);
    put(C, new THREE.OctahedronGeometry(0.42, 0), goldGlow, x, 4.6, Q.minZ + 2.6, 0, 0, 0, false);
    put(C, new THREE.ConeGeometry(0.75, 0.7, 4), gold, x, 5.5, Q.minZ + 2.6, 0, PI / 4, 0);
    addCollider(x, Q.minZ + 2.6, 0.4);
    put(C, new THREE.CylinderGeometry(0.16, 0.24, 3.6, 6), navy, x, 1.8, Q.maxZ - 2.6);
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), x % 24 ? cyan : violet);
    cr.scale.y = 1.8;
    cr.position.set(x, 4.5, Q.maxZ - 2.6);
    C.add(cr);
    addCollider(x, Q.maxZ - 2.6, 0.4);
  }
  // 西頭：☀️🌙 日月紀念碑 + 後面一幅半金半藍嘅牆
  const mx = Q.minX + 4;
  put(C, new THREE.BoxGeometry(2, 9, MID_Z - Q.minZ + 2), marble, Q.minX - 0.6, 4.5, (Q.minZ - 1 + MID_Z) / 2);
  put(C, new THREE.BoxGeometry(2.3, 0.4, MID_Z - Q.minZ + 2), gold, Q.minX - 0.6, 9.1, (Q.minZ - 1 + MID_Z) / 2, 0, 0, 0, false);
  put(C, new THREE.BoxGeometry(2, 9, Q.maxZ - MID_Z + 2), navy, Q.minX - 0.6, 4.5, (MID_Z + Q.maxZ + 1) / 2);
  put(C, new THREE.BoxGeometry(2.3, 0.4, Q.maxZ - MID_Z + 2), cyan, Q.minX - 0.6, 9.1, (MID_Z + Q.maxZ + 1) / 2, 0, 0, 0, false);
  for (let i = 0; i < 3; i++) put(C, new THREE.CylinderGeometry(3.6 - i * 0.8, 4 - i * 0.8, 0.8, 24), i % 2 ? gold : marble, mx, 0.4 + i * 0.8, MID_Z);
  put(C, new THREE.CylinderGeometry(0.9, 1.1, 7, 12), marble, mx, 5.6, MID_Z);
  const emblem = new THREE.Group(); // 半個太陽 + 半個月亮（慢慢轉）
  const sunHalf = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.6, 40, 1, false, 0, PI), goldGlow);
  sunHalf.rotation.set(PI / 2, 0, 0);
  emblem.add(sunHalf);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * PI;
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2, 4), goldGlow);
    ray.position.set(Math.cos(a) * 4.5, Math.sin(a) * 4.5, 0);
    ray.rotation.z = a - PI / 2;
    emblem.add(ray);
  }
  const moonHalf = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.6, 40, 1, false, PI, PI), mat(0x22306e, { emissive: 0x1a237e, emissiveIntensity: 0.6 }));
  moonHalf.rotation.set(PI / 2, 0, 0);
  emblem.add(moonHalf);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.38, 8, 30, PI), white);
  crescent.position.z = 0.4;
  crescent.rotation.z = PI * 1.1;
  emblem.add(crescent);
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), white);
    s.position.set(Math.cos(PI + 0.4 + i * 0.55) * 4.4, Math.sin(PI + 0.4 + i * 0.55) * 4.4, 0);
    emblem.add(s);
  }
  const eRing = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.16, 6, 64), white);
  emblem.add(eRing);
  emblem.position.set(mx, 13.5, MID_Z);
  emblem.rotation.y = PI / 2;
  scene.add(emblem);
  updates.push((t) => {
    emblem.rotation.x = Math.sin(t * 0.3) * 0.08;
    eRing.rotation.x = t * 0.5;
    eRing.rotation.y = t * 0.3;
  });
  addCollider(mx, MID_Z, 3.8);

  // 大道東頭兩邊（Hub 牆同大道中間）嘅花槽
  for (const [z0, z1] of [[Q.minZ, HUB_WEST_LANE.minZ - 0.4], [HUB_WEST_LANE.maxZ + 0.4, Q.maxZ]]) {
    put(C, new THREE.BoxGeometry(6, 1, z1 - z0), z0 < MID_Z ? marble : navy, -36, 0.5, (z0 + z1) / 2);
    for (let i = 0; i < 4; i++) put(C, new THREE.IcosahedronGeometry(0.7 + r() * 0.4, 0), z0 < MID_Z ? glow(0xffd54f, 0.3, { flatShading: true }) : glow(0x58d8ff, 0.8, { flatShading: true }), -38 + r() * 4, 1.3, z0 + r() * (z1 - z0));
  }
  // 大道路牌（指去兩邊）
  const signG = makeSign([{ text: '⚔️ GODFALL ↑', size: 0.32, color: '#fff3c4' }, { text: 'Day forever · North', size: 0.2 }], 5.6, 1.9, THEMES.orange);
  signG.position.set(CELESTIAL_X + 10, 3.2, GODFALL_GATE.z + 2.4);
  scene.add(signG);
  const signS = makeSign([{ text: '🌠 STARFALL ↓', size: 0.32, color: '#d9f4ff' }, { text: 'Night forever · South', size: 0.2 }], 5.6, 1.9, THEMES.purple);
  signS.position.set(CELESTIAL_X - 10, 3.2, STARFALL_GATE.z - 2.4);
  signS.rotation.y = PI;
  scene.add(signS);
  for (const [sx, sz] of [[CELESTIAL_X + 10, GODFALL_GATE.z + 2.2], [CELESTIAL_X - 10, STARFALL_GATE.z - 2.2]]) {
    put(C, new THREE.CylinderGeometry(0.15, 0.15, 3, 6), gold, sx - 2.4, 1.5, sz);
    put(C, new THREE.CylinderGeometry(0.15, 0.15, 3, 6), gold, sx + 2.4, 1.5, sz);
  }

  // 🌌 夜幕：Starfall 北牆頂一幅好高嘅星空（由大道望過去，一邊白天一邊夜晚）
  const veilW = STARFALL_RECT.maxX - STARFALL_RECT.minX + 12; // 西邊多 12 米，東邊去到 Starfall 邊（唔伸入 Hub）
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(veilW, 60, 1, 1), veilMaterial());
  veil.position.set(STARFALL_RECT.maxX - veilW / 2, 4 + 30, STARFALL_RECT.minZ + 0.8);
  veil.renderOrder = 3;
  scene.add(veil);
  // 閘口入面都係夜（閘門個窿）
  const door = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 10), veilMaterial(true));
  door.position.set(STARFALL_GATE.x, 5, STARFALL_GATE.z + 1.4);
  door.renderOrder = 3;
  scene.add(door);
  updates.push((t) => {
    veil.material.uniforms.time.value = t;
    door.material.uniforms.time.value = t;
  });

  // ---- Hub 西閘（圓牆上嘅大門）----
  const gateRoot = new THREE.Group(); // 小朋友 2026-12-12「remove this blud」：未開之前成道閘收埋，只見普通圍牆
  hubScene.add(gateRoot);
  const HC = makeChunks(gateRoot, 60); // Hub 西閘
  const gateUpdate = buildHubGate(gateRoot, HC, { marble, gold, goldGlow, navy, cyan, violet, white });
  HC.bake();

  C.bake();
  return (dt, t) => {
    gateUpdate(t, dt);
    if (celestial.open) updates.forEach((u) => u(t, dt));
  };
}

// Hub 西閘：兩條柱（一金一藍）+ 拱 + 兩扇門（未解鎖關住）
function buildHubGate(scene, C, M) {
  const z0 = HUB_WEST_GATE.z0;
  const z1 = HUB_WEST_GATE.z1;
  const edge = (z) => HUB.cx - Math.sqrt(HUB.r ** 2 - (z - HUB.cz) ** 2);
  const p0 = [edge(z0), z0];
  const p1 = [edge(z1), z1];
  const ry = Math.atan2(-(p1[0] - p0[0]), p1[1] - p0[1]); // 門面向（大約 -x）
  for (const [[px, pz], m, cap] of [[p0, M.marble, M.gold], [p1, M.navy, M.cyan]]) {
    put(C, new THREE.BoxGeometry(2.2, 10, 2.2), m, px, 5, pz, 0, ry, 0);
    put(C, new THREE.BoxGeometry(2.6, 0.6, 2.6), cap, px, 10.3, pz, 0, ry, 0);
    put(C, new THREE.OctahedronGeometry(0.9, 0), m === M.marble ? M.goldGlow : M.cyan, px, 11.6, pz, 0, 0, 0, false);
    addCollider(px, pz, 1.4);
  }
  const mx = (p0[0] + p1[0]) / 2;
  const mz = (p0[1] + p1[1]) / 2;
  const span = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  // 橫樑：一半金一半藍
  const beam = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, span / 2 + 1), M.marble);
  b1.position.z = -span / 4 - 0.5;
  beam.add(b1);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, span / 2 + 1), M.navy);
  b2.position.z = span / 4 + 0.5;
  beam.add(b2);
  beam.position.set(mx, 9.4, mz);
  beam.rotation.y = ry;
  C.add(beam);
  // 牌（兩面）
  const sign = dynamicSign(6.6, 1.5);
  sign.mesh.position.set(mx - 0.9, 7.8, mz);
  sign.mesh.rotation.y = -PI / 2 + ry;
  scene.add(sign.mesh);
  const sign2 = dynamicSign(6.6, 1.5);
  sign2.mesh.position.set(mx + 0.9, 7.8, mz);
  sign2.mesh.rotation.y = PI / 2 + ry;
  scene.add(sign2.mesh);
  // 兩扇門（喺兩條柱度轉開）
  const doorMatA = mat(0xfaf3dc, { metalness: 0.2, roughness: 0.4 });
  const doorMatB = mat(0x22306e, { roughness: 0.6 });
  const mkDoor = ([px, pz], m, trim, s) => {
    const hinge = new THREE.Group();
    hinge.position.set(px, 0, pz);
    hinge.rotation.y = ry;
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, span / 2 - 0.9), m);
    d.position.set(0, 3.5, s * (span / 4 - 0.45));
    hinge.add(d);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, span / 2 - 0.9), trim);
    t.position.set(0, 6.6, s * (span / 4 - 0.45));
    hinge.add(t);
    const emb = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), trim);
    emb.position.set(-0.3, 4, s * (span / 2 - 1.4));
    hinge.add(emb);
    scene.add(hinge);
    return hinge;
  };
  gateDoors = [mkDoor(p0, doorMatA, M.goldGlow, 1), mkDoor(p1, doorMatB, M.cyan, -1)];
  let openK = -1;
  let lastOpen = null;
  return (t, dt) => {
    const want = celestial.open ? 1 : 0;
    if (openK < 0) openK = want;
    openK += (want - openK) * Math.min(1, (dt || 0.016) * 1.5);
    const showGate = celestial.open || openK > 0.02;
    scene.visible = showGate; // scene = gateRoot（閘、牌、門）
    westGateFill.visible = !showGate;
    gateDoors[0].rotation.y = ry - openK * 1.45;
    gateDoors[1].rotation.y = ry + openK * 1.45;
    if (lastOpen !== celestial.open) {
      lastOpen = celestial.open;
      const lines = celestial.open
        ? [{ text: '🌗 CELESTIAL CROSSROADS', size: 0.28, color: '#fff3c4' }, { text: '⚔️ Godfall · 🌠 Starfall', size: 0.2, color: '#d9f4ff' }]
        : [{ text: '🔒 SEALED', size: 0.3, color: '#ffe082' }, { text: 'Something is coming…', size: 0.2 }];
      sign.draw(THEMES.dark, lines);
      sign2.draw(THEMES.dark, lines);
    }
  };
}

// 中間「日月羅盤」：一半金太陽、一半深藍星月（emissive = true：發光部分）
function compassTexture(emissive = false) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const C0 = S / 2;
  g.clearRect(0, 0, S, S);
  // 上半（北 = 圖嘅上面，因為塊圓轉咗 -90° 平放：canvas 上 = -z）
  g.beginPath();
  g.arc(C0, C0, C0 - 4, PI, 0);
  g.fillStyle = emissive ? '#5a3a00' : '#f3d98a';
  g.fill();
  g.beginPath();
  g.arc(C0, C0, C0 - 4, 0, PI);
  g.fillStyle = emissive ? '#000814' : '#18235a';
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = emissive ? '#ffcf5a' : '#d4a53a';
  g.beginPath();
  g.arc(C0, C0, C0 - 8, 0, PI * 2);
  g.stroke();
  // 太陽
  g.fillStyle = emissive ? '#ffd76a' : '#ffcc4d';
  g.beginPath();
  g.arc(C0, C0 - 120, 52, 0, PI * 2);
  g.fill();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    g.beginPath();
    g.moveTo(C0 + Math.cos(a) * 62, C0 - 120 + Math.sin(a) * 62);
    g.lineTo(C0 + Math.cos(a + 0.12) * 92, C0 - 120 + Math.sin(a + 0.12) * 92);
    g.lineTo(C0 + Math.cos(a - 0.12) * 92, C0 - 120 + Math.sin(a - 0.12) * 92);
    g.fill();
  }
  // 月牙 + 星
  g.fillStyle = emissive ? '#bfe9ff' : '#dfe9ff';
  g.beginPath();
  g.arc(C0, C0 + 120, 56, 0, PI * 2);
  g.fill();
  g.fillStyle = emissive ? '#000814' : '#18235a';
  g.beginPath();
  g.arc(C0 + 26, C0 + 104, 50, 0, PI * 2);
  g.fill();
  const r = rng(5);
  g.fillStyle = emissive ? '#ffffff' : '#e6f4ff';
  for (let i = 0; i < 40; i++) {
    const a = r() * PI;
    const rr = 40 + r() * 200;
    g.beginPath();
    g.arc(C0 + Math.cos(a) * rr, C0 + Math.sin(a) * rr, 1.5 + r() * 2.5, 0, PI * 2);
    g.fill();
  }
  // 中間分界線
  g.fillStyle = emissive ? '#ffffff' : '#fffbe8';
  g.fillRect(8, C0 - 3, S - 16, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 夜幕 shader：深藍漸變 + 一閃一閃嘅星 + 底下一條極光（上面慢慢淡出）
function veilMaterial(solid = false) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time; varying vec2 vUv; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec3 col = mix(vec3(0.03,0.05,0.16), vec3(0.08,0.06,0.25), vUv.y);
        // 星（世界座標做格仔，唔會拉長）
        vec2 g = vW.xy * 0.9 + vec2(vW.z * 0.3, 0.0);
        vec2 id = floor(g); vec2 f = fract(g) - 0.5;
        float r = h(id);
        float star = step(0.93, r) * smoothstep(0.12, 0.0, length(f - (vec2(h(id + 3.1), h(id + 7.7)) - 0.5) * 0.6));
        star *= 0.6 + 0.4 * sin(time * (2.0 + r * 4.0) + r * 40.0);
        col += vec3(0.85, 0.92, 1.0) * star * 1.6;
        // 底下極光（郁）
        float wave = sin(vW.x * 0.08 + time * 0.6) * 0.06 + sin(vW.x * 0.21 - time * 0.9) * 0.03;
        float band = smoothstep(0.35, 0.0, abs(vUv.y - 0.2 - wave)) ;
        col += mix(vec3(0.2,1.0,0.85), vec3(0.6,0.4,1.0), vUv.x) * band * 0.55;
        float a = ${solid ? '0.96' : 'smoothstep(1.0, 0.45, vUv.y) * 0.92'};
        gl_FragColor = vec4(col, a);
      }`,
  });
}

// ---- 🌌 天空特效（跟住鏡頭）：Starfall 嘅星空、星雲、帶環星球；Godfall 嘅金色光暈 ----
export const celestialSky = { god: 0, star: 0 };
function buildSkyFx(scene) {
  const rig = new THREE.Group();
  rig.renderOrder = -0.5;
  scene.add(rig);
  // 星（.xyww：永遠喺最遠，唔會俾低畫質嘅可視距離切走）
  const N = 1800;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const r = rng(99);
  const palette = [[1, 1, 1], [0.75, 0.88, 1], [1, 0.92, 0.8], [0.85, 0.78, 1]];
  for (let i = 0; i < N; i++) {
    const u = r() * 2 - 1;
    const a = r() * PI * 2;
    const y = Math.abs(u) * 0.95 + 0.02;
    const k = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * k * 300, y * 300, Math.sin(a) * k * 300], i * 3);
    col.set(palette[i % 4], i * 3);
    size[i] = r() < 0.06 ? 3.2 + r() * 1.6 : 1.2 + r() * 1.4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 0 }, time: { value: 0 }, px: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; varying float vT; uniform float time; uniform float px;
      void main(){ vC = color; vT = 0.65 + 0.35 * sin(time * (1.5 + fract(position.x) * 3.0) + position.z);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; gl_PointSize = size * px; }`,
    fragmentShader: `uniform float opacity; varying vec3 vC; varying float vT;
      void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d)); gl_FragColor = vec4(vC * a * vT * opacity, 1.0); }`,
  });
  const stars = new THREE.Points(geo, starMat);
  stars.frustumCulled = false;
  rig.add(stars);
  // 星雲（大球，入面一條斜斜嘅紫藍光帶）
  const nebMat = new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 0 }, time: { value: 0 } },
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform float opacity; uniform float time; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      float n(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        vec3 d = normalize(vP);
        float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.55, 0.75))) * 3.2, 2.0));
        float cl = n(d * 4.0 + time * 0.01) * 0.6 + n(d * 9.0) * 0.4;
        vec3 c = mix(vec3(0.25,0.15,0.6), vec3(0.1,0.55,0.8), n(d * 2.5));
        c = mix(c, vec3(0.9,0.4,0.8), smoothstep(0.6, 0.9, n(d * 6.0)) * 0.5);
        float a = band * cl * smoothstep(-0.05, 0.25, d.y);
        gl_FragColor = vec4(c * a * opacity * 0.9, 1.0);
      }`,
  });
  const neb = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), nebMat);
  neb.frustumCulled = false;
  rig.add(neb);
  // 帶環嘅大星球 + 一個大月亮（貼喺天空）
  const planetMat = (c1, c2, ring = false) => new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 0 }, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) } },
    transparent: true, depthWrite: false, fog: false, side: ring ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: 'varying vec3 vN; varying vec2 vUv; varying vec3 vL; void main(){ vN = normalize(normalMatrix * normal); vL = position; vUv = uv; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: ring
      ? `uniform float opacity; uniform vec3 c1; uniform vec3 c2; varying vec2 vUv; varying vec3 vL;
        void main(){ float d = length(vL.xy); float k = smoothstep(0.0,1.0,(d - 1.0)); float bands = 0.5 + 0.5 * sin(d * 9.0);
          float a = smoothstep(1.25, 1.35, d) * smoothstep(2.4, 2.2, d) * (0.35 + 0.5 * bands);
          gl_FragColor = vec4(mix(c1, c2, bands), a * opacity); }`
      : `uniform float opacity; uniform vec3 c1; uniform vec3 c2; varying vec3 vN; varying vec3 vL;
        void main(){ float l = clamp(dot(vN, normalize(vec3(-0.6, 0.4, 0.7))), 0.0, 1.0);
          float bands = 0.5 + 0.5 * sin(vL.y * 11.0 + sin(vL.x * 3.0) * 1.5);
          vec3 c = mix(c1, c2, bands) * (0.15 + l * 1.0); float rim = pow(1.0 - abs(vN.z), 3.0);
          gl_FragColor = vec4(c + vec3(0.4,0.6,1.0) * rim * 0.6, opacity); }`,
  });
  const planet = new THREE.Group();
  const pm = planetMat(0xb07ad6, 0x5c6bc0);
  planet.add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), pm));
  const rm = planetMat(0xe1c4ff, 0x9fe6ff, true);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.5, 64, 1), rm);
  ring.rotation.x = -1.2;
  planet.add(ring);
  planet.scale.setScalar(34);
  planet.position.set(-150, 120, 200);
  planet.rotation.z = 0.3;
  rig.add(planet);
  const moonM = planetMat(0xeef3ff, 0xc5cae9);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 16), moonM);
  moon.position.set(160, 150, -120);
  rig.add(moon);
  // ⚔️ Godfall：天頂一圈好大嘅金色光暈（好似神光由天上照落嚟）
  const crownMat = additive(0xffe7a8, 0, { map: dotTexture() });
  const crown = new THREE.Mesh(new THREE.CircleGeometry(160, 48), crownMat);
  crown.rotation.x = PI / 2;
  crown.position.y = 260;
  rig.add(crown);
  const mats = [starMat, nebMat, pm, rm, moonM];
  return (dt, t) => {
    const k = celestialSky.star;
    rig.visible = k > 0.01 || celestialSky.god > 0.01;
    if (!rig.visible) return;
    const cam = scene.userData.celestialCam;
    if (cam) rig.position.copy(cam.position);
    stars.visible = neb.visible = planet.visible = moon.visible = k > 0.01;
    for (const m of mats) m.uniforms.opacity.value = k;
    starMat.uniforms.time.value = t;
    nebMat.uniforms.time.value = t;
    starMat.uniforms.px.value = Math.min(2, window.devicePixelRatio || 1);
    crown.visible = celestialSky.god > 0.01;
    crownMat.opacity = celestialSky.god * 0.35;
  };
}

// ---- 光：入咗 Godfall／Starfall 慢慢變（main.js 每格叫，喺 applyTundraLight 之後）----
const GOD_TOP = new THREE.Color(0x8fc8ff);
const GOD_BOTTOM = new THREE.Color(0xfff0cf);
const GOD_FOG = new THREE.Color(0xfff2d9);
const GOD_SUN = new THREE.Color(0xfff1c8);
const STAR_TOP = new THREE.Color(0x03061a);
const STAR_BOTTOM = new THREE.Color(0x141a4d);
const STAR_FOG = new THREE.Color(0x0b1033);
const STAR_SUN = new THREE.Color(0x9fb4ff);
export function celestialTarget(x, z) {
  if (inGodfall(x, z)) return { god: 1, star: 0 };
  if (inStarfall(x, z)) return { god: 0, star: 1 };
  if (inCrossroads(x, z) && x < -38) return { god: 0.35, star: 0 };
  return { god: 0, star: 0 };
}
const FOG_NEAR = 70; // main.js 嘅霧（THREE.Fog(0xcfeaff, 70, 220)）
const FOG_FAR = 220;
export function applyCelestialLight(scene, skyU, hemi, sun, camera) {
  scene.userData.celestialCam = camera;
  const g = celestialSky.god;
  const s = celestialSky.star;
  if (g > 0.001) {
    if (scene.background?.isColor) scene.background.lerp(GOD_FOG, g * 0.7);
    scene.fog.color.lerp(GOD_FOG, g * 0.55);
    scene.fog.near = THREE.MathUtils.lerp(FOG_NEAR, 95, g); // 睇得遠啲（聖劍、光環）
    scene.fog.far = THREE.MathUtils.lerp(FOG_FAR, 300, g);
    skyU.top.value.lerp(GOD_TOP, g * 0.95); // 永遠白天（夜晚都係光）
    skyU.bottom.value.lerp(GOD_BOTTOM, g * 0.95);
    if (skyU.moonAmt) skyU.moonAmt.value *= 1 - g;
    sun.color.lerp(GOD_SUN, g);
    sun.intensity = THREE.MathUtils.lerp(sun.intensity, Math.max(sun.intensity, 2.2), g);
    hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, Math.max(hemi.intensity, 1.15), g);
  }
  if (s > 0.001) {
    if (scene.background?.isColor) scene.background.lerp(STAR_FOG, s);
    scene.fog.color.lerp(STAR_FOG, s);
    scene.fog.near = THREE.MathUtils.lerp(FOG_NEAR, 110, s); // 夜晚都睇到遠處嘅水晶塔
    scene.fog.far = THREE.MathUtils.lerp(FOG_FAR, 320, s);
    skyU.top.value.lerp(STAR_TOP, s);
    skyU.bottom.value.lerp(STAR_BOTTOM, s);
    if (skyU.sunAmt) skyU.sunAmt.value *= 1 - s;
    if (skyU.moonAmt) skyU.moonAmt.value *= 1 - s;
    sun.color.lerp(STAR_SUN, s);
    sun.intensity = THREE.MathUtils.lerp(sun.intensity, 0.85, s); // 月光（夠光睇到寵物）
    hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, 0.8, s);
  }
}
// 每格：跟住玩家喺邊慢慢變
export function updateCelestialLight(x, z, dt) {
  const t = celestialTarget(x, z);
  const k = Math.min(1, dt * 1.5);
  celestialSky.god += (t.god - celestialSky.god) * k;
  celestialSky.star += (t.star - celestialSky.star) * k;
}
