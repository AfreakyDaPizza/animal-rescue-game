// ⚔️🌠 Issue #38（2026-12-11）→ Issue #41（2027-01-02）：Godfall + Starfall 接喺 ❄️ Winter Tundra 後面（一條直路）
// 小朋友：「the tundra biome at the end wall will be the starfall heights biome first then godfall」
// - ❄️ 雪原尾牆右邊（x = CHAIN_X）開咗道 🌠 星門：未開（2027-01-03 前）= 一幅會郁嘅星空門 + 「opens January 3rd」牌
// - 星門 → 平台 → 🌌 星光大樓梯（30 級，由天空島 13 米落返地面）→ 🌠 Starfall Heights 月閘（永遠夜晚）
// - Starfall 北面月牙石拱 → 🏞️ 峽谷（中間「日月羅盤」）→ ⚔️ Godfall 金閘（金光白天）
// - godfallArt.js／starfallArt.js 照舊用舊位置（美術座標）起，呢度成組搬過去（Starfall 轉 180°）
// - applyCelestialLight：入咗 Godfall → 天空金光；落樓梯 → 慢慢變夜（Starfall 永遠夜晚）
// 位置全部喺 src/data/biomeList.js（STAR_PASS、STAR_STAIR、STARFALL_RECT、CHAIN_LINK、GODFALL_RECT…）
import * as THREE from 'three';
import { CHAIN_X, CHAIN_SKY_Y, TUNDRA_END_Z, STAR_PASS, STAR_STAIR, STARFALL_RECT, GODFALL_RECT, CHAIN_LINK, GOD_FRAME, STAR_FRAME, ART_STARFALL_RECT, ART_STARFALL_GATE, CELESTIAL_OPEN_DATE, inGodfall, inStarfall, inStarStair, inChainLink } from './data/biomeList.js';
import { mat, glow, additive, makeChunks, put, rng, tileTexture, mossTexture, mossGlowTexture, dotTexture } from './celestialKit.js';
import { buildGodfall } from './godfallArt.js';
import { buildStarfall } from './starfallArt.js';
import { celestial, tundra, addCollider, addPlatform } from './world.js';
import { dynamicSign, THEMES } from './signs.js';

const PI = Math.PI;
const SKY = CHAIN_SKY_Y;

// 美術座標嘅 group（godfallArt／starfallArt 入面用舊位置）→ 世界座標
function frameGroup(parent, f) {
  const outer = new THREE.Group();
  outer.position.set(f.wx, 0, f.wz);
  outer.rotation.y = f.rot;
  const inner = new THREE.Group();
  inner.position.set(-f.ax, 0, -f.az);
  outer.add(inner);
  parent.add(outer);
  return inner;
}

// root：兩個生態區 + 樓梯 + 峽谷（未開收埋）；雪原尾牆個 🌠 星門放喺 scene（一直睇到，未開就關住）
export function buildCelestial(scene, root) {
  const updates = [];
  const godRoot = frameGroup(root, GOD_FRAME);
  const starRoot = frameGroup(root, STAR_FRAME);
  updates.push(buildGodfall(godRoot));
  updates.push(buildStarfall(starRoot));
  updates.push(buildStarVeil(starRoot));
  updates.push(buildChain(root));
  updates.push(buildSkyFx(scene));
  const gateUpdate = buildStarGate(scene);
  root.visible = false;
  return (dt, t) => {
    root.visible = celestial.open;
    gateUpdate(dt, t);
    if (root.visible) updates.forEach((u) => u(dt, t));
  };
}

// ---- 🌌 Starfall 入口嗰邊（南牆）好高嘅一幅「夜幕」：由雪原望過去，一邊白天一邊夜晚 ----
function buildStarVeil(scene) {
  const R = ART_STARFALL_RECT;
  const veilW = R.maxX - R.minX + 24;
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(veilW, 60, 1, 1), veilMaterial());
  veil.position.set(ART_STARFALL_GATE.x, 4 + 30, R.minZ - 0.8); // 美術座標：閘口外面少少（轉咗 180° = 世界嘅南面）
  veil.renderOrder = 3;
  scene.add(veil);
  return (dt, t) => (veil.material.uniforms.time.value = t);
}

// ---- 🌠 雪原尾牆嘅星門（天空島高度）：兩條冰晶柱 + 星環 + 星空門（未開）+ 牌 ----
function buildStarGate(scene) {
  const g = new THREE.Group();
  g.position.set(CHAIN_X, SKY, TUNDRA_END_Z);
  scene.add(g);
  const C = makeChunks(g, 200);
  const ice = mat(0xdcecff, { flatShading: true, roughness: 0.35, metalness: 0.1 });
  const navy = mat(0x1d2150, { flatShading: true, roughness: 0.8 });
  const cyan = glow(0x6fe8ff, 1.3, { flatShading: true });
  const violet = glow(0xb388ff, 1.3, { flatShading: true });
  const white = glow(0xf3f7ff, 2);
  const gold = glow(0xffd166, 1.6);
  for (const s of [-1, 1]) {
    const px = s * 7.4;
    put(C, new THREE.BoxGeometry(4.2, 1.2, 4.2), navy, px, 0.6, 0);
    put(C, new THREE.CylinderGeometry(1.3, 1.6, 13, 6), ice, px, 7.2, 0);
    put(C, new THREE.BoxGeometry(0.3, 11, 0.3), s < 0 ? cyan : violet, px, 7.2, 1.45, 0, 0, 0, false);
    for (let k = 0; k < 4; k++) put(C, new THREE.OctahedronGeometry(0.9 - k * 0.15, 0), k % 2 ? violet : cyan, px + s * (0.9 + k * 0.5), 14.2 + k * 1.1, (k % 2 ? 0.6 : -0.6), 0.3 * k, 0, s * (0.3 + k * 0.15), false);
    addCollider(CHAIN_X + px, TUNDRA_END_Z, 1.9);
  }
  put(C, new THREE.BoxGeometry(19, 1.4, 3), navy, 0, 13.6, 0);
  put(C, new THREE.BoxGeometry(19.4, 0.3, 3.2), cyan, 0, 14.4, 0, 0, 0, false);
  C.bake();
  // 星環（慢慢轉）+ 頂上大星
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.9, 0.35, 8, 64), glow(0xb388ff, 0.6, { flatShading: true })); // 唔好太光（Bloom 會蓋住星門）
  ring.position.set(0, 6.4, 0.2);
  g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.12, 6, 64), glow(0xdfe9ff, 0.8));
  ring2.position.set(0, 6.4, 0.3);
  g.add(ring2);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), gold);
  star.position.set(0, 17.5, 0);
  g.add(star);
  // 未開：一幅星空門（封住）
  const doorMat = portalMaterial();
  const door = new THREE.Mesh(new THREE.PlaneGeometry(13, 12.6), doorMat);
  door.position.set(0, 6.3, 0.05);
  door.renderOrder = 3;
  g.add(door);
  // 牌（兩面：雪原嗰面 + 樓梯嗰面）
  const sign = dynamicSign(11, 2.3);
  sign.mesh.position.set(0, 11.4, 1.6);
  g.add(sign.mesh);
  const sign2 = dynamicSign(11, 2.3);
  sign2.mesh.position.set(0, 11.4, -1.6);
  sign2.mesh.rotation.y = PI;
  g.add(sign2.mesh);
  sign.mesh.material.side = sign2.mesh.material.side = THREE.FrontSide; // 背面唔好見到反轉嘅字
  let openK = -1;
  let lastOpen = null;
  return (dt, t) => {
    g.visible = tundra.open;
    if (!g.visible) return;
    const want = celestial.open ? 1 : 0;
    if (openK < 0) openK = want;
    openK += (want - openK) * Math.min(1, (dt || 0.016) * 1.2);
    doorMat.uniforms.time.value = t;
    doorMat.uniforms.fade.value = 1 - openK;
    door.visible = openK < 0.99;
    ring.rotation.z = t * 0.35;
    ring2.rotation.z = -t * 0.6;
    star.rotation.y = t * 1.4;
    star.position.y = 17.5 + Math.sin(t * 1.3) * 0.3;
    if (lastOpen !== celestial.open) {
      lastOpen = celestial.open;
      const [, m, d] = CELESTIAL_OPEN_DATE.split('-').map(Number);
      const when = `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${d}${d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th'}`;
      const lines = celestial.open
        ? [{ text: '🌠 STARFALL HEIGHTS', size: 0.3, color: '#d9f4ff' }, { text: 'then ⚔️ GODFALL · down the stairs ↓', size: 0.19, color: '#fff3c4' }]
        : [{ text: '🌠 STARFALL HEIGHTS', size: 0.3, color: '#d9f4ff' }, { text: `🔒 Opens ${when}!`, size: 0.22, color: '#ffe082' }];
      sign.draw(THEMES.dark, lines);
      sign2.draw(THEMES.dark, celestial.open ? [{ text: '❄️ WINTER TUNDRA ↑', size: 0.3, color: '#e3f2fd' }, { text: 'Back to the Hub', size: 0.19 }] : lines);
    }
  };
}

// ---- 🌌 星光大樓梯 + 星門平台 + 🏞️ 峽谷（世界座標）----
function buildChain(scene) {
  const C = makeChunks(scene, 60);
  const r = rng(909);
  const updates = [];
  const stone = mat(0x1d2150, { flatShading: true, roughness: 0.85 });
  const stoneLight = mat(0x2c3170, { flatShading: true, roughness: 0.8 });
  const marble = mat(0xfaf6ec, { roughness: 0.45 });
  const gold = mat(0xffc94a, { metalness: 0.75, roughness: 0.28, emissive: 0x7a4a00, emissiveIntensity: 0.25 });
  const goldGlow = glow(0xffd166, 1.6);
  const cyan = glow(0x6fe8ff, 0.8, { flatShading: true });
  const violet = glow(0xb388ff, 0.8, { flatShading: true });
  const x0 = STAR_PASS.minX;
  const x1 = STAR_PASS.maxX;
  const W = x1 - x0;
  // 星門平台（天空島高度，穿過雪原尾崖）：深藍石 + 中間一條水晶光帶
  const passZ0 = STAR_STAIR.z0;
  const passZ1 = TUNDRA_END_Z + 2;
  const passLen = passZ1 - passZ0;
  put(C, new THREE.BoxGeometry(W + 2, SKY, passLen), stone, CHAIN_X, SKY / 2 - 0.02, (passZ0 + passZ1) / 2);
  put(C, new THREE.BoxGeometry(W + 2.2, 0.2, passLen), stoneLight, CHAIN_X, SKY + 0.02, (passZ0 + passZ1) / 2, 0, 0, 0, false);
  put(C, new THREE.BoxGeometry(0.35, 0.06, passLen), cyan, CHAIN_X, SKY + 0.14, (passZ0 + passZ1) / 2, 0, 0, 0, false);
  addPlatform({ minX: x0 - 1, maxX: x1 + 1, minZ: passZ0, maxZ: passZ1 }, SKY);
  // 30 級樓梯（每級一舊實心石，由地面起）+ 每級前邊一條光
  const n = STAR_STAIR.steps;
  const tread = (STAR_STAIR.z0 - STAR_STAIR.z1) / n;
  const rise = SKY / n;
  for (let k = 0; k < n - 1; k++) {
    const top = SKY - rise * (k + 1);
    const za = STAR_STAIR.z0 - tread * k;
    const zb = za - tread;
    put(C, new THREE.BoxGeometry(W, top, tread + 0.02), k % 2 ? stone : stoneLight, CHAIN_X, top / 2, (za + zb) / 2);
    put(C, new THREE.BoxGeometry(W, 0.06, 0.12), k % 5 === 0 ? violet : cyan, CHAIN_X, top + 0.03, zb + 0.08, 0, 0, 0, false);
    addPlatform({ minX: x0 - 1, maxX: x1 + 1, minZ: zb, maxZ: za }, top);
  }
  // 兩邊欄杆：斜斜嘅石欄 + 每 5 級一盞水晶燈
  const run = STAR_STAIR.z0 - STAR_STAIR.z1;
  const slope = Math.atan2(SKY, run);
  for (const s of [-1, 1]) {
    const bx = CHAIN_X + s * (W / 2 + 0.6);
    const wall = put(C, new THREE.BoxGeometry(1.2, 1.4, Math.hypot(run, SKY) + 0.6), stone, bx, SKY / 2 + 0.7, (STAR_STAIR.z0 + STAR_STAIR.z1) / 2);
    wall.rotation.x = -slope;
    const trim = put(C, new THREE.BoxGeometry(1.3, 0.1, Math.hypot(run, SKY) + 0.6), s < 0 ? cyan : violet, bx, SKY / 2 + 1.45, (STAR_STAIR.z0 + STAR_STAIR.z1) / 2, 0, 0, 0, false);
    trim.rotation.x = -slope;
    put(C, new THREE.BoxGeometry(1.2, SKY + 1.4, 1.2), stone, bx, (SKY + 1.4) / 2, passZ0 + 0.6); // 樓梯頂柱
    put(C, new THREE.BoxGeometry(1.4, 2, passLen - 2), stone, bx, SKY + 1, (passZ0 + passZ1) / 2 - 1); // 平台矮牆
    put(C, new THREE.BoxGeometry(1.45, 0.1, passLen - 2), s < 0 ? cyan : violet, bx, SKY + 2.05, (passZ0 + passZ1) / 2 - 1, 0, 0, 0, false);
    for (let k = 0; k <= n; k += 5) {
      const y = SKY - rise * k;
      const z = STAR_STAIR.z0 - tread * k;
      put(C, new THREE.CylinderGeometry(0.16, 0.2, 2.2, 6), stoneLight, bx, y + 2.4, z);
      const cr = put(C, new THREE.OctahedronGeometry(0.5, 0), k % 10 ? violet : cyan, bx, y + 3.9, z, 0, 0, 0, false);
      cr.scale.y = 1.7;
    }
  }
  // 樓梯腳：一圈水晶（落到地面）
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const cr = put(C, new THREE.OctahedronGeometry(0.7 + r() * 0.6, 0), i % 2 ? violet : cyan, CHAIN_X + s * (W / 2 + 2 + i * 1.3), 0.8, STAR_STAIR.z1 + 1 - i * 1.5, r(), r(), r() * 0.4, false);
    cr.scale.y = 1.8 + r();
  }
  // ---- 🏞️ 峽谷（Starfall 月拱 → Godfall 金閘）：一半星光青苔、一半金色雲石，中間日月羅盤 ----
  const L = CHAIN_LINK;
  const zS = STARFALL_RECT.minZ - 3; // Starfall 地板去到呢度
  const zG = GODFALL_RECT.maxZ + 2; // Godfall 地板去到呢度
  const mid = (zS + zG) / 2;
  const lw = 30;
  const south = new THREE.Mesh(new THREE.BoxGeometry(lw, 1, zS - mid), new THREE.MeshStandardMaterial({ map: mossTexture([lw / 10, 1]), emissiveMap: mossGlowTexture([lw / 14, 0.8]), emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.95 }));
  south.position.set(CHAIN_X, -0.5, (zS + mid) / 2);
  south.receiveShadow = true;
  scene.add(south);
  const north = new THREE.Mesh(new THREE.BoxGeometry(lw, 1, mid - zG), new THREE.MeshStandardMaterial({ map: tileTexture([lw / 5, 2]), roughness: 0.45 }));
  north.position.set(CHAIN_X, -0.5, (mid + zG) / 2);
  north.receiveShadow = true;
  scene.add(north);
  put(C, new THREE.BoxGeometry(lw, 0.08, 0.35), goldGlow, CHAIN_X, 0.05, mid - 0.35, 0, 0, 0, false);
  put(C, new THREE.BoxGeometry(lw, 0.08, 0.35), cyan, CHAIN_X, 0.05, mid + 0.35, 0, 0, 0, false);
  const compass = new THREE.Mesh(new THREE.CircleGeometry(5.6, 64), new THREE.MeshStandardMaterial({ map: compassTexture(), emissiveMap: compassTexture(true), emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.4, transparent: true }));
  compass.rotation.x = -PI / 2;
  compass.position.set(CHAIN_X, 0.08, mid);
  scene.add(compass);
  updates.push((t) => (compass.material.emissiveIntensity = 0.55 + Math.sin(t * 1.5) * 0.2));
  // 峽谷兩邊燈：南邊水晶、北邊金燈籠
  for (const s of [-1, 1]) {
    const x = CHAIN_X + s * (L.maxX - L.minX) / 2 + s * 0.4;
    for (const z of [zS - 3, mid + 4]) {
      put(C, new THREE.CylinderGeometry(0.16, 0.24, 3.6, 6), stone, x, 1.8, z);
      const cr = put(C, new THREE.OctahedronGeometry(0.6, 0), s < 0 ? cyan : violet, x, 4.5, z, 0, 0, 0, false);
      cr.scale.y = 1.8;
    }
    for (const z of [mid - 4, zG + 3]) {
      put(C, new THREE.CylinderGeometry(0.18, 0.25, 4.2, 8), gold, x, 2.1, z);
      put(C, new THREE.BoxGeometry(0.9, 1.1, 0.9), marble, x, 4.6, z);
      put(C, new THREE.OctahedronGeometry(0.42, 0), goldGlow, x, 4.6, z, 0, 0, 0, false);
      put(C, new THREE.ConeGeometry(0.75, 0.7, 4), gold, x, 5.5, z, 0, PI / 4, 0);
    }
  }
  C.bake();
  return (dt, t) => updates.forEach((u) => u(t, dt));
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

// 🌀 星門（未開）：深藍星空漩渦，啲星慢慢捲入中間；fade = 1 封住，0 = 開咗（淡出）
function portalMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, fade: { value: 1 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time; uniform float fade; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 p = (vUv - vec2(0.5, 0.5)) * vec2(13.0 / 12.6, 1.0);
        float r = length(p);
        float a = atan(p.y, p.x);
        float sw = a + 2.2 / (r + 0.25) - time * 0.7;
        float arms = 0.5 + 0.5 * sin(sw * 4.0);
        vec3 col = mix(vec3(0.005, 0.01, 0.05), vec3(0.02, 0.03, 0.12), smoothstep(0.7, 0.0, r));
        col += mix(vec3(0.05, 0.02, 0.18), vec3(0.02, 0.16, 0.24), 0.5 + 0.5 * sin(a * 2.0 + time * 0.3)) * arms * smoothstep(0.5, 0.05, r) * 0.9;
        // 星（沿住漩渦捲入去）
        vec2 g = vec2(sw * 3.0, log(r + 0.02) * 9.0 + time * 1.2);
        vec2 id = floor(g); vec2 f = fract(g) - 0.5;
        float rr = h(id);
        float star = step(0.8, rr) * smoothstep(0.22, 0.0, length(f - (vec2(h(id + 3.1), h(id + 7.7)) - 0.5) * 0.5));
        col += vec3(0.8, 0.9, 1.0) * star * (0.6 + 0.4 * sin(time * 3.0 + rr * 30.0)) * smoothstep(0.02, 0.12, r);
        col += vec3(0.55, 0.75, 1.0) * smoothstep(0.12, 0.0, r) * 0.8; // 中間光點
        gl_FragColor = vec4(col, fade);
      }`,
  });
}

// 夜幕 shader：深藍漸變 + 一閃一閃嘅星 + 底下一條極光（上面慢慢淡出）
function veilMaterial(solid = false) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, fade: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time; uniform float fade; varying vec2 vUv; varying vec3 vW;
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
        gl_FragColor = vec4(col, a * fade);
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
  if (inStarStair(x, z)) { // 落樓梯：慢慢變夜
    const k = THREE.MathUtils.clamp((STAR_STAIR.z0 + 4 - z) / (STAR_STAIR.z0 + 4 - STAR_STAIR.z1), 0, 1);
    return { god: 0, star: k * k * (3 - 2 * k) };
  }
  if (inChainLink(x, z)) { // 峽谷：夜 → 金光
    const k = THREE.MathUtils.clamp((STARFALL_RECT.minZ - z) / (STARFALL_RECT.minZ - GODFALL_RECT.maxZ), 0, 1);
    return { god: k, star: 1 - k };
  }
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
