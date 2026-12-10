// 🗝️ Gunner 屋秘密 Fusion 房（Issue #38 小朋友 2026-12-10：「THE SECRET FUSE ROOM IS IN GUNNERS HOUSE FUSING THE ABYSAL ICEJAW,
//   THE GLACIERNORATH AND THE GRAND YULE MAMMOTH TO MAKE THE ULTIMATE INSANE BEST PET」；之前：Secret Christmas Key「to do the fusion shh!」）
// 兩部分（同一個 Dimension scene）：
//   1) 🏚️ 村入面：Gunner 屋後牆貼地一道斜斜嘅鐵地窖門（兩扇，結晒霜，中間一個發光金匙孔）。冇鎖匙 = 鎖住；有 = 打開 → 落樓梯
//   2) 🧬 秘密房（FUSE_VAULT，好遠，村睇唔到）：圓形冰 + 鐵嘅地庫、地上發光符文圈、冰晶柱、牆頂金花環 + 彩燈、天花極光、
//      3 個石座（每個上面一隻寵物全息投影：有 = 光、未有 = 暗紅）圍住中間嘅 Fusion 祭壇（浮住嘅冰晶星 + 金環 + 光柱）
// 美術全部喺呢度；玩法（面板、溶、動畫）喺 secretFusion.js；dimension.js 負責入出、撞牆、E。
//
// const fv = buildFuseVault(scene)
//   fv.boxes（撞牆：地窖門 + 秘密房）、fv.setDoor(k 0..1)、fv.update(dt, time, { pos, cam, hasKey, owned: [bool×3], inVault })
//   fv.pedTop(i) → 世界座標（全息投影企嘅位）、fv.altarTop → 世界座標、fv.pedestal(i, k)、fv.charge(k)、fv.holo(i, on)
//   fv.toWorld(lx, lz)、fv.local(x, z)、fv.inside(x, z)

import * as THREE from 'three';
import { createBuilder, plainSign, rng } from './kit.js';
import { SECRET_DOOR, FUSE_VAULT, VAULT_R, VAULT_PEDS, VAULT_EXIT } from './shape.js';
import { ULTIMATE_RECIPE } from '../data/fusion.js';
import { buildAnimalModel } from '../animalModels.js';

const PI = Math.PI;
const CYAN = [0.4, 1.7, 2.6];
const GOLD = [2.6, 1.9, 0.5];
const PED_TOP = 1.55; // 石座頂
const ALTAR_TOP = 1.12; // 祭壇頂
const ICONS = ['🐉', '❄️', '🦣'];

// 🔮 全息投影物料：邊光 + 掃描線 + 閃
function holoMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(color) }, uK: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vY = wp.y; vec4 mv = viewMatrix * wp;
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uCol; uniform float uK; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
        float scan = 0.65 + 0.35 * sin(vY * 38.0 - uTime * 6.0);
        float band = smoothstep(0.0, 0.08, abs(fract(vY * 0.35 - uTime * 0.25) - 0.5));
        float flick = 0.9 + 0.1 * sin(uTime * 37.0) * sin(uTime * 13.0);
        float a = (0.16 + rim * 0.85) * scan * (0.55 + 0.45 * band) * flick * uK;
        gl_FragColor = vec4(uCol * (1.2 + rim * 1.4), a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}
// 光柱（由下向上淡出）
function beamMaterial(col) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uK: { value: 0.3 }, uCol: { value: new THREE.Vector3(...col) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uK; uniform vec3 uCol; varying vec2 vUv;
      void main(){
        float fade = pow(1.0 - vUv.y, 1.4);
        float band = 0.6 + 0.4 * sin(vUv.y * 30.0 - uTime * 5.0);
        float edge = 0.6 + 0.4 * sin(vUv.x * 6.2832 * 4.0 + uTime * 1.5);
        gl_FragColor = vec4(uCol * band, fade * edge * uK * 0.55);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}
// 🌌 天花極光（圓片，向下望）
function auroraCeiling() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uK: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uK; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float a = atan(p.y, p.x);
        float n = noise(vec2(a * 2.5 + uTime * 0.15, r * 3.0 - uTime * 0.3));
        float curtain = pow(0.5 + 0.5 * sin(a * 7.0 + n * 6.0 + uTime * 0.5), 3.0);
        float ring = smoothstep(0.15, 0.55, r) * smoothstep(1.0, 0.7, r);
        vec3 col = mix(vec3(0.1, 1.5, 0.7), vec3(0.25, 0.8, 1.9), n);
        col = mix(col, vec3(1.2, 0.35, 1.7), smoothstep(0.75, 0.95, r));
        vec2 sc = floor(vUv * 340.0); float stars = step(0.993, hash(sc)) * (0.4 + 0.4 * sin(uTime * 3.0 + hash(sc) * 20.0)) * smoothstep(0.5, 0.2, length(fract(vUv * 340.0) - 0.5));
        gl_FragColor = vec4(col * (0.35 + curtain * 1.3) * ring * uK + vec3(stars * 1.4), 1.0);
      }`,
    side: THREE.DoubleSide, toneMapped: false,
  });
}
// 🪄 地上符文圈（canvas：幾圈 + 自己畫嘅符文筆劃；字型唔使有符文）
function runeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  const r = rng(38);
  g.translate(512, 512);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  const ring = (rad, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, rad, 0, PI * 2); g.stroke(); };
  ring(500, 10); ring(470, 4); ring(330, 8); ring(305, 3); ring(150, 6);
  // 符文：每粒 3–4 筆直線
  const glyph = (x, y, s, rot) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.lineWidth = s * 0.16;
    g.beginPath();
    g.moveTo(0, -s); g.lineTo(0, s);
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const y0 = (r() * 2 - 1) * s;
      g.moveTo(0, y0);
      g.lineTo((r() < 0.5 ? -1 : 1) * s * (0.4 + r() * 0.5), y0 + (r() * 2 - 1) * s * 0.7);
    }
    g.stroke();
    g.restore();
  };
  for (let i = 0; i < 36; i++) { const a = (i / 36) * PI * 2; glyph(Math.cos(a) * 400, Math.sin(a) * 400, 34, a + PI / 2); }
  for (let i = 0; i < 18; i++) { const a = (i / 18) * PI * 2 + 0.1; glyph(Math.cos(a) * 228, Math.sin(a) * 228, 26, a + PI / 2); }
  // 三角形（3 個石座）+ 六角星
  g.lineWidth = 5;
  for (const k of [0, 1]) {
    g.beginPath();
    for (let i = 0; i <= 3; i++) { const a = -PI / 2 + k * PI + (i / 3) * PI * 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 330, Math.sin(a) * 330); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// 🪜 地窖門入面：發光樓梯（canvas）
function stairTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#02060c');
  grad.addColorStop(1, '#0b3a5a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 9; i++) {
    const y = 40 + i * i * 6;
    const w = 60 + i * 20;
    g.fillStyle = `rgba(120, 230, 255, ${0.15 + i * 0.07})`;
    g.fillRect(128 - w, y, w * 2, 4 + i);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 石座頂嘅名牌（會重畫：✅／❌）
function nameSign(i) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.0), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
  m.material.color.setScalar(1.3);
  let last = null;
  m.userData.draw = (owned) => {
    if (owned === last) return;
    last = owned;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 160);
    g.fillStyle = owned ? 'rgba(6,40,40,0.82)' : 'rgba(40,8,14,0.82)';
    g.beginPath();
    g.roundRect(6, 6, 500, 148, 34);
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = owned ? '#69f0ae' : '#ff6b81';
    g.stroke();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const font = 'Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif';
    g.fillStyle = '#ffffff';
    g.font = `800 48px ${font}`;
    g.fillText(`${ICONS[i]} ${ULTIMATE_RECIPE[i]}`, 256, 58, 470);
    g.fillStyle = owned ? '#b9f6ca' : '#ffb3c0';
    g.font = `700 34px ${font}`;
    g.fillText(owned ? '✅ You have one!' : '❌ You need one', 256, 114, 470);
    t.needsUpdate = true;
  };
  return m;
}

export function buildFuseVault(scene) {
  const r = rng(381);
  const group = new THREE.Group();
  group.name = 'fuseVault';
  scene.add(group);
  const boxes = [];

  // =============== 1) 🏚️ Gunner 屋後面嘅地窖門（村）===============
  const D = SECRET_DOOR;
  const H0 = 1.3; // 貼牆嗰邊高
  const H1 = 0.12; // 出面嗰邊高
  const slope = Math.atan2(H0 - H1, D.len);
  const L = Math.hypot(D.len, H0 - H1);
  const hatch = new THREE.Group();
  hatch.position.set(D.x, H0, D.z);
  hatch.rotation.z = -slope; // 本地 +x = 沿斜面向下（離開屋）
  group.add(hatch);
  // 石框 + 兩邊斜牆（用幾塊方塊砌）
  const fb = createBuilder();
  fb.box('cobble', D.x - 0.05, D.x + D.len + 0.35, 0, 0.16, D.z - D.hw - 0.4, D.z + D.hw + 0.4, 0x9aa0b4);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x0 = D.x + (i / 5) * D.len;
      const h = H0 - ((i + 0.5) / 5) * (H0 - H1);
      fb.box('cobble', x0, x0 + D.len / 5 + 0.02, 0, h + 0.06, D.z + s * (D.hw + 0.12) - 0.15, D.z + s * (D.hw + 0.12) + 0.15, 0xa8aec0);
    }
    fb.geo('snow', new THREE.SphereGeometry(0.55, 8, 6), D.x + D.len + 0.3, 0.05, D.z + s * (D.hw + 0.5), 0xf4f8ff, { sy: 0.55 });
  }
  // 門頂一條霜 + 冰柱
  fb.box('snow', D.x - 0.05, D.x + 0.25, H0 - 0.05, H0 + 0.12, D.z - D.hw - 0.3, D.z + D.hw + 0.3, 0xffffff);
  for (let i = 0; i < 7; i++) fb.geo('ice', new THREE.ConeGeometry(0.07, 0.3 + r() * 0.35, 5), D.x + D.len + 0.36, 0.05, D.z - D.hw + (i / 6) * D.hw * 2, 0xd8f4ff, { rx: PI });
  // 小小一塊警告牌（Gunner 嘅）
  fb.box('wood', D.x + D.len + 0.9, D.x + D.len + 1.0, 0, 1.0, D.z + D.hw + 0.6, D.z + D.hw + 0.7, 0x6b4a33);
  fb.build(group);
  const warn = plainSign(1.1, 0.55, ['⚠️ KEEP OUT', '- Gunner'], { bg: '#3a1a06', border: '#ffb04d', color: '#fff2d6' });
  warn.position.set(D.x + D.len + 0.96, 1.15, D.z + D.hw + 0.65);
  warn.rotation.y = PI / 2;
  group.add(warn);
  boxes.push({ x0: D.x, x1: D.x + D.len + 0.3, y0: 0, y1: H0 + 0.1, z0: D.z - D.hw - 0.3, z1: D.z + D.hw + 0.3 });
  // 門底：發光樓梯（打開先見到）
  const stairs = new THREE.Mesh(new THREE.PlaneGeometry(L, D.hw * 2), new THREE.MeshBasicMaterial({ map: stairTexture(), toneMapped: false }));
  stairs.rotation.set(-PI / 2, 0, -PI / 2); // 平放喺 hatch 本地 xz（樓梯向 +x 落）
  stairs.position.set(L / 2, -0.06, 0);
  stairs.material.color.setScalar(1.5);
  hatch.add(stairs);
  // 兩扇門（鉸喺兩條長邊：z = ±hw）
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x8fa3b8, roughness: 0.45, metalness: 0.65, flatShading: true });
  const frostMat = new THREE.MeshStandardMaterial({ color: 0xe8f6ff, roughness: 0.9 });
  const doorRuneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...CYAN), toneMapped: false });
  const keyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...GOLD), toneMapped: false });
  const leaves = [-1, 1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(0, 0, s * D.hw);
    hatch.add(hinge);
    const add = (w, h, d, m, x, y, z) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z);
      o.castShadow = true;
      hinge.add(o);
      return o;
    };
    add(L, 0.1, D.hw - 0.02, leafMat, L / 2, 0, -s * (D.hw / 2));
    // 鉚釘條 + 霜邊
    for (const x of [0.25, L / 2, L - 0.25]) add(0.12, 0.06, D.hw - 0.1, leafMat, x, 0.07, -s * (D.hw / 2));
    add(L, 0.04, 0.16, frostMat, L / 2, 0.07, -s * 0.12);
    add(0.18, 0.05, D.hw - 0.04, frostMat, 0.1, 0.075, -s * (D.hw / 2));
    // 發光霜符文（細細三條）
    for (let i = 0; i < 3; i++) add(0.5, 0.02, 0.05, doorRuneMat, 0.6 + i * 0.75, 0.065, -s * (D.hw * 0.62 + (i % 2) * 0.12)).rotation.y = s * (0.6 - i * 0.4);
    return { hinge, s };
  });
  // 🔑 匙孔（兩扇門中間：金色牌 + 發光孔）
  const keyPlate = new THREE.Group();
  keyPlate.position.set(L * 0.42, 0.08, 0);
  hatch.add(keyPlate);
  const kp = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 16), new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.8, roughness: 0.25, emissive: 0x6a4000, emissiveIntensity: 0.5 }));
  keyPlate.add(kp);
  const hole = new THREE.Group();
  hole.position.y = 0.035;
  keyPlate.add(hole);
  const hc = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12), keyMat);
  hc.position.x = -0.05;
  hole.add(hc);
  const hr = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 0.06), keyMat);
  hr.position.x = 0.06;
  hole.add(hr);
  const keyGlow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ map: glowDot(), color: new THREE.Color(...GOLD), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  keyGlow.rotation.x = -PI / 2;
  keyGlow.position.y = 0.06;
  keyPlate.add(keyGlow);
  let doorK = 0;
  const setDoor = (k) => {
    doorK = k;
    const e = k * k * (3 - 2 * k);
    for (const l of leaves) l.hinge.rotation.x = l.s * e * 1.95; // 向兩邊打開
    keyPlate.visible = k < 0.02;
    stairs.visible = k > 0.001;
  };
  setDoor(0);

  // =============== 2) 🧬 秘密房（FUSE_VAULT）===============
  const VX = FUSE_VAULT.x;
  const VZ = FUSE_VAULT.z;
  const room = new THREE.Group();
  room.position.set(VX, 0, VZ);
  group.add(room);
  const B = createBuilder();
  const R = VAULT_R;
  const WH = 8.6; // 牆高
  // 地：鐵地板 + 中間冰圓 + 外圈金邊
  B.geo('floor', new THREE.CylinderGeometry(R + 1.6, R + 1.6, 0.4, 40), 0, -0.2, 0, 0x5d7aa8);
  B.geo('ice', new THREE.CylinderGeometry(9.6, 9.6, 0.06, 56), 0, 0.03, 0, 0x7fc8f0);
  for (const [rad, col, w] of [[9.7, GOLD, 0.08], [R - 0.3, CYAN, 0.06], [3.9, CYAN, 0.05]]) B.geo('glow', new THREE.TorusGeometry(rad, w, 4, 96), 0, 0.07, 0, col, { rx: PI / 2 });
  // 牆：一圈冰磚（入口喺南 +z 開個口）+ 鐵肋 + 上下發光條
  const SEG = 24;
  const gapA = PI / 2; // 入口方向（+z）
  for (let i = 0; i < SEG; i++) {
    const a = ((i + 0.5) / SEG) * PI * 2;
    const da = Math.abs(Math.atan2(Math.sin(a - gapA), Math.cos(a - gapA)));
    const x = Math.cos(a) * (R + 0.6);
    const z = Math.sin(a) * (R + 0.6);
    const segLen = ((PI * 2 * (R + 0.6)) / SEG) * 1.02;
    if (da > 0.2) {
      B.geo('ice', new THREE.BoxGeometry(segLen, WH, 1.0), x, WH / 2, z, i % 2 ? 0xbfe8ff : 0xa8dcff, { ry: -a + PI / 2 });
      // 冰磚紋（一行行）
      for (let k = 1; k < 4; k++) B.geo('paint', new THREE.BoxGeometry(segLen, 0.06, 0.06), Math.cos(a) * (R + 0.08), k * 2.1, Math.sin(a) * (R + 0.08), 0x6aa6d6, { ry: -a + PI / 2 });
      for (let k = 0; k < 3; k++) boxes.push({ x0: VX + x - 1.3, x1: VX + x + 1.3, y0: 0, y1: WH, z0: VZ + z - 1.3, z1: VZ + z + 1.3 });
    }
    // 鐵肋（每塊之間）
    const b = (i / SEG) * PI * 2;
    if (Math.abs(Math.atan2(Math.sin(b - gapA), Math.cos(b - gapA))) > 0.15) {
      const bx = Math.cos(b) * (R + 0.2);
      const bz = Math.sin(b) * (R + 0.2);
      B.geo('metal', new THREE.BoxGeometry(0.7, WH + 0.4, 0.9), bx, WH / 2, bz, 0x9aa8bb, { ry: -b + PI / 2 });
      B.geo('glow', new THREE.BoxGeometry(0.16, WH - 1.4, 0.95), bx, WH / 2, bz, i % 3 ? CYAN : GOLD, { ry: -b + PI / 2 });
      // 🎄 每兩條肋掛個花環（綠圈 + 紅蝴蝶結）
      if (i % 2 === 0) {
        const wx = Math.cos(b) * (R - 0.4);
        const wz = Math.sin(b) * (R - 0.4);
        B.geo('paint', new THREE.TorusGeometry(0.55, 0.16, 6, 16), wx, 5.2, wz, 0x1b6e35, { ry: -b + PI / 2 });
        B.geo('glow', new THREE.BoxGeometry(0.35, 0.22, 0.12), wx, 4.7, wz, [2.4, 0.2, 0.25], { ry: -b + PI / 2 });
        for (let k = 0; k < 6; k++) {
          const ka = (k / 6) * PI * 2;
          B.geo('glow', new THREE.SphereGeometry(0.07, 6, 4), wx + Math.cos(-b + PI / 2) * Math.cos(ka) * 0.55, 5.2 + Math.sin(ka) * 0.55, wz - Math.sin(-b + PI / 2) * Math.cos(ka) * 0.55, k % 2 ? GOLD : [2.4, 0.3, 0.3]);
        }
      }
    }
  }
  for (const [y, col] of [[0.35, CYAN], [WH - 0.5, GOLD]]) B.geo('glow', new THREE.TorusGeometry(R - 0.02, 0.07, 4, 120), 0, y, 0, col, { rx: PI / 2 });
  // 牆頂金花環（一 swag 一 swag）+ 彩燈
  const BUL = [[2.6, 0.3, 0.3], [0.3, 2.4, 0.6], [0.4, 1.2, 2.8], [2.6, 2.0, 0.3], [2.2, 0.4, 2.4]];
  for (let i = 0; i < 48; i++) {
    const a0 = (i / 48) * PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a0 - gapA), Math.cos(a0 - gapA))) < 0.22) continue;
    for (let k = 0; k < 6; k++) {
      const a = a0 + (k / 6) * ((PI * 2) / 48);
      const sag = Math.sin((k / 6) * PI) * 0.5;
      B.geo('glow', new THREE.SphereGeometry(0.09, 6, 4), Math.cos(a) * (R - 0.25), WH - 1.0 - sag, Math.sin(a) * (R - 0.25), [2.4, 1.6, 0.35]);
    }
    const a = a0 + PI / 48;
    B.geo('glow', new THREE.SphereGeometry(0.11, 6, 4), Math.cos(a) * (R - 0.3), WH - 1.7, Math.sin(a) * (R - 0.3), BUL[i % 5]);
  }
  // 天花（黑 + 金邊）
  B.geo('dark', new THREE.CylinderGeometry(R + 1.6, R + 1.6, 0.6, 40), 0, WH + 0.3, 0, 0x1a2238);
  // ❄️ 冰晶柱（石座之間，靠牆）
  for (const deg of [-30, -150, 90 - 52, 90 + 52]) {
    const a = (deg * PI) / 180;
    const cx = Math.cos(a) * (R - 1.8);
    const cz = Math.sin(a) * (R - 1.8);
    for (let k = 0; k < 7; k++) {
      const h = 1.6 + r() * 3.6;
      const rr = 0.25 + r() * 0.35;
      B.geo('ice', new THREE.CylinderGeometry(rr * 0.7, rr, h, 6), cx + (r() - 0.5) * 1.6, h / 2, cz + (r() - 0.5) * 1.6, k % 3 ? 0xbff0ff : 0x8fd8ff, { rx: (r() - 0.5) * 0.4, rz: (r() - 0.5) * 0.4 });
    }
    B.geo('glow', new THREE.CylinderGeometry(0.12, 0.2, 2.6, 6), cx, 1.3, cz, CYAN);
    boxes.push({ x0: VX + cx - 1.2, x1: VX + cx + 1.2, y0: 0, y1: 5, z0: VZ + cz - 1.2, z1: VZ + cz + 1.2 });
  }
  // 💥 Gunner 嘅嘢：木箱 + 危險桶（靠牆）
  for (const [deg, kind] of [[115, 'crate'], [122, 'barrel'], [65, 'crate'], [58, 'crate']]) {
    const a = (deg * PI) / 180;
    const cx = Math.cos(a) * (R - 1.3);
    const cz = Math.sin(a) * (R - 1.3);
    if (kind === 'crate') {
      B.box('wood', cx - 0.6, cx + 0.6, 0, 1.2, cz - 0.6, cz + 0.6, 0x9b7247);
      B.box('hazard', cx - 0.62, cx + 0.62, 0.5, 0.7, cz - 0.62, cz + 0.62, 0xffffff);
    } else {
      B.geo('paint', new THREE.CylinderGeometry(0.5, 0.5, 1.3, 12), cx, 0.65, cz, 0xd84315);
      B.geo('glow', new THREE.TorusGeometry(0.5, 0.05, 4, 16), cx, 0.95, cz, [2.6, 1.2, 0.2], { rx: PI / 2 });
    }
    boxes.push({ x0: VX + cx - 0.7, x1: VX + cx + 0.7, y0: 0, y1: 1.3, z0: VZ + cz - 0.7, z1: VZ + cz + 0.7 });
  }
  // 🪜 入口（南）：樓梯向上（行唔到上去，樓梯底撳 E）+ 門框
  const SZ = R + 0.2;
  for (let i = 0; i < 9; i++) {
    B.box('metal', -1.7, 1.7, 0, 0.35 + i * 0.42, SZ + i * 0.55, SZ + (i + 1) * 0.55, 0x8b99ad);
    B.box('glow', -1.7, 1.7, 0.33 + i * 0.42, 0.37 + i * 0.42, SZ + i * 0.55, SZ + i * 0.55 + 0.05, i % 2 ? CYAN : GOLD);
  }
  for (const s of [-1, 1]) {
    B.box('ice', s * 1.7 - (s > 0 ? 0 : 0.8), s * 1.7 + (s > 0 ? 0.8 : 0), 0, WH, SZ - 0.5, SZ + 5.5, 0xa8dcff);
    B.box('metal', s * 1.95 - 0.35, s * 1.95 + 0.35, 0, WH, SZ - 0.6, SZ + 0.1, 0x9aa8bb);
    B.box('glow', s * 1.95 - 0.12, s * 1.95 + 0.12, 0.4, WH - 0.4, SZ - 0.65, SZ + 0.15, GOLD);
  }
  B.box('metal', -2.4, 2.4, 4.3, 5.1, SZ - 0.6, SZ + 0.1, 0x9aa8bb);
  B.box('dark', -1.7, 1.7, 4.3, WH, SZ + 0.1, SZ + 5.5, 0x1a2238); // 樓梯頂
  B.box('glow', -1.6, 1.6, 4.05, 4.15, SZ + 4.6, SZ + 5.3, [1.6, 2.4, 2.8]); // 樓梯頂透光（上面就係村）
  boxes.push({ x0: VX - 2.5, x1: VX + 2.5, y0: 0, y1: WH, z0: VZ + VAULT_EXIT.z + 0.6, z1: VZ + VAULT_EXIT.z + 6 });
  // 🗿 3 個石座：六角鐵座 + 冰頂 + 發光邊 + 下面投影燈
  for (const P of VAULT_PEDS) {
    B.geo('metal', new THREE.CylinderGeometry(1.35, 1.6, 1.4, 6), P.x, 0.7, P.z, 0x7d8ea6);
    B.geo('glow', new THREE.CylinderGeometry(1.42, 1.42, 0.08, 6), P.x, 1.2, P.z, CYAN);
    B.geo('ice', new THREE.CylinderGeometry(1.2, 1.25, 0.16, 6), P.x, PED_TOP - 0.08, P.z, 0xbff0ff);
    B.geo('glow', new THREE.TorusGeometry(0.85, 0.05, 4, 32), P.x, PED_TOP + 0.01, P.z, GOLD, { rx: PI / 2 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2 + PI / 6;
      B.geo('ice', new THREE.ConeGeometry(0.12, 0.5, 5), P.x + Math.cos(a) * 1.45, 0.25, P.z + Math.sin(a) * 1.45, 0xd8f4ff);
    }
    boxes.push({ x0: VX + P.x - 1.4, x1: VX + P.x + 1.4, y0: 0, y1: PED_TOP, z0: VZ + P.z - 1.4, z1: VZ + P.z + 1.4 });
  }
  // ⛩️ 中間 Fusion 祭壇：兩級八角台 + 冰頂 + 金環
  B.geo('metal', new THREE.CylinderGeometry(3.1, 3.4, 0.5, 8), 0, 0.25, 0, 0x8b99ad);
  B.geo('glow', new THREE.CylinderGeometry(3.15, 3.15, 0.06, 8), 0, 0.5, 0, GOLD);
  B.geo('metal', new THREE.CylinderGeometry(2.3, 2.55, 0.5, 8), 0, 0.75, 0, 0x9aa8bb);
  B.geo('ice', new THREE.CylinderGeometry(2.05, 2.1, 0.14, 8), 0, ALTAR_TOP - 0.07, 0, 0xc8f2ff);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 + PI / 8;
    B.geo('ice', new THREE.ConeGeometry(0.18, 1.1 + (k % 2) * 0.6, 5), Math.cos(a) * 2.9, 0.9, Math.sin(a) * 2.9, 0xbff0ff, { rx: Math.sin(a) * 0.25, rz: -Math.cos(a) * 0.25 });
  }
  boxes.push({ x0: VX - 2.4, x1: VX + 2.4, y0: 0, y1: ALTAR_TOP, z0: VZ - 2.4, z1: VZ + 2.4 });
  // 牌：樓梯頂上面 + 北牆大牌
  B.build(room);
  const exitSign = plainSign(4.2, 0.9, ['⬆ BACK TO THE VILLAGE'], { bg: '#0c2238', border: '#7fdcff' });
  exitSign.position.set(0, 5.6, SZ - 0.62);
  exitSign.rotation.y = PI; // 面向房入面（-z）
  room.add(exitSign);
  const bigSign = plainSign(7.4, 1.5, ["💥 GUNNER'S SECRET VAULT", '🧬 The ULTIMATE Fusion Altar • shh! 🤫'], { bg: '#1a0d2e', border: '#ffd24d', color: '#fff3d0', glow: 1.4 });
  bigSign.position.set(0, 6.6, -R + 0.15);
  room.add(bigSign);

  // 🪄 地上符文圈（慢慢轉）
  const runeMat = new THREE.MeshBasicMaterial({ map: runeTexture(), color: new THREE.Color(0.5, 1.9, 2.6), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const runes = new THREE.Mesh(new THREE.CircleGeometry(9.4, 64), runeMat);
  runes.rotation.x = -PI / 2;
  runes.position.y = 0.075;
  room.add(runes);
  // 🌌 天花極光
  const auroraMat = auroraCeiling();
  const aurora = new THREE.Mesh(new THREE.CircleGeometry(R + 0.5, 64), auroraMat);
  aurora.rotation.x = PI / 2;
  aurora.position.y = WH - 0.02;
  room.add(aurora);
  // ⚡ 3 條能量管（石座 → 祭壇，地上）
  const conduits = VAULT_PEDS.map((P) => {
    const len = Math.hypot(P.x, P.z) - 3.4 - 1.5;
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...CYAN), transparent: true, opacity: 0.5, toneMapped: false });
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, len), m);
    const mid = 3.4 + len / 2;
    const a = Math.atan2(P.x, P.z);
    o.position.set(Math.sin(a) * mid, 0.09, Math.cos(a) * mid);
    o.rotation.y = a;
    room.add(o);
    return m;
  });
  // 🔦 投影燈柱 + 🔮 全息寵物 + 名牌
  const holos = VAULT_PEDS.map((P, i) => {
    const beamMat = beamMaterial(CYAN);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.7, 4.6, 24, 1, true), beamMat);
    beam.position.set(P.x, PED_TOP + 2.3, P.z);
    room.add(beam);
    const mat = holoMaterial(0x40e0ff);
    const wrap = new THREE.Group();
    wrap.position.set(P.x, PED_TOP + 0.05, P.z);
    room.add(wrap);
    const model = buildAnimalModel({ name: ULTIMATE_RECIPE[i], rarity: 'Eternal' });
    model.traverse((o) => {
      if (o.isPoints || o.material?.isShaderMaterial) { o.visible = false; return; }
      if (o.isMesh) { o.material = mat; o.castShadow = false; o.receiveShadow = false; }
    });
    model.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(model);
    const size = bb.getSize(new THREE.Vector3());
    const k = Math.min(3.2 / Math.max(0.5, size.y), 3.6 / Math.max(0.5, size.x, size.z));
    model.scale.multiplyScalar(k);
    model.position.y = -bb.min.y * k;
    wrap.add(model);
    wrap.rotation.y = Math.atan2(-P.x, -P.z) + PI; // 面向祭壇（模型面向 -z）
    const sign = nameSign(i);
    sign.position.set(P.x, PED_TOP + 3.9, P.z);
    sign.scale.setScalar(0.85);
    room.add(sign);
    return { P, beam, beamMat, mat, wrap, model, sign, k: 0, owned: null, on: true };
  });
  // ✨ 祭壇：浮住嘅冰晶星 + 兩個金環 + 光柱
  const crysMat = new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x40c4ff, emissiveIntensity: 1.2, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.9, flatShading: true });
  const star = new THREE.Group();
  star.position.set(0, 5.2, 0);
  room.add(star);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), crysMat);
  core.scale.set(1, 1.6, 1);
  star.add(core);
  const goldRingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...GOLD), toneMapped: false });
  const rings = [1.6, 2.1].map((rad, i) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.06, 6, 64), goldRingMat);
    o.rotation.x = i ? 1.1 : 0.4;
    star.add(o);
    return o;
  });
  const altarBeamMat = beamMaterial([1.2, 2.0, 2.6]);
  const altarBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, WH - ALTAR_TOP, 32, 1, true), altarBeamMat);
  altarBeam.position.y = ALTAR_TOP + (WH - ALTAR_TOP) / 2;
  room.add(altarBeam);

  // ---------- API ----------
  let charge = 0;
  const pedK = [0, 0, 0];
  const FV = {
    group, boxes, room, setDoor,
    get door() { return doorK; },
    altarTop: new THREE.Vector3(VX, ALTAR_TOP, VZ),
    star,
    pedTop: (i) => new THREE.Vector3(VX + VAULT_PEDS[i].x, PED_TOP, VZ + VAULT_PEDS[i].z),
    toWorld: (lx, lz) => [VX + lx, VZ + lz],
    local: (x, z) => [x - VX, z - VZ],
    inside: (x, z) => Math.hypot(x - VX, z - VZ) < R + 8,
    pedestal(i, k) { pedK[i] = k; },
    charge(k) { charge = k; },
    holo(i, on) { holos[i].on = on; holos[i].wrap.visible = on; },
    update(dt, time, { pos, cam, hasKey = false, owned = [false, false, false], inVault = false } = {}) {
      // 🔑 匙孔：有鎖匙 = 好光、閃得快
      const near = pos ? Math.hypot(pos.x - (D.x + D.len), pos.z - D.z) : 99;
      const kk = hasKey ? 0.75 + 0.25 * Math.sin(time * 6) : 0.4 + 0.25 * Math.sin(time * 2.2);
      keyMat.color.setRGB(GOLD[0] * kk, GOLD[1] * kk, GOLD[2] * kk);
      keyGlow.material.opacity = (hasKey ? 0.85 : 0.45) * (near < 12 ? 1 : 0.6) * (0.75 + 0.25 * Math.sin(time * (hasKey ? 6 : 2.2)));
      keyGlow.scale.setScalar(hasKey ? 1.25 + 0.15 * Math.sin(time * 6) : 1);
      runeMat.color.setRGB(CYAN[0] * (0.6 + 0.4 * Math.sin(time * 1.7)), CYAN[1] * (0.75 + 0.25 * Math.sin(time * 1.7)), CYAN[2]);
      if (!inVault) return;
      // 🧬 秘密房
      runes.rotation.z = time * 0.05;
      runeMat.opacity = 0.65 + 0.2 * Math.sin(time * 1.3) + charge * 0.3;
      auroraMat.uniforms.uTime.value = time;
      star.position.y = 5.2 + Math.sin(time * 1.2) * 0.18 - charge * 0.8;
      star.rotation.y = time * (0.6 + charge * 4);
      rings[0].rotation.z = time * (0.9 + charge * 5);
      rings[1].rotation.y = time * (-0.7 - charge * 5);
      crysMat.emissiveIntensity = 1.0 + Math.sin(time * 2.2) * 0.3 + charge * 3;
      star.scale.setScalar(1 + charge * 0.35);
      altarBeamMat.uniforms.uTime.value = time;
      altarBeamMat.uniforms.uK.value = 0.35 + charge * 1.6;
      holos.forEach((h, i) => {
        const own = !!owned[i];
        if (h.owned !== own) {
          h.owned = own;
          h.mat.uniforms.uCol.value.set(own ? 0x40e0ff : 0xff4060);
          h.beamMat.uniforms.uCol.value.set(...(own ? CYAN : [2.4, 0.35, 0.5]));
          h.sign.userData.draw(own);
        }
        h.mat.uniforms.uTime.value = time + i;
        h.mat.uniforms.uK.value = own ? 1 : 0.55;
        h.beamMat.uniforms.uTime.value = time + i * 0.7;
        h.beamMat.uniforms.uK.value = (own ? 0.45 : 0.22) + pedK[i] * 1.6;
        h.model.userData.animate?.(time + i * 3, 0);
        if (h.on) h.wrap.position.y = PED_TOP + 0.05 + Math.sin(time * 1.5 + i) * 0.08;
        conduits[i].opacity = (own ? 0.45 + 0.25 * Math.sin(time * 3 + i) : 0.12) + pedK[i] * 0.5;
        conduits[i].color.setRGB(...(own ? CYAN : [1.6, 0.25, 0.35]));
        if (cam) h.sign.rotation.y = Math.atan2(cam.x - (VX + h.P.x), cam.z - (VZ + h.P.z));
        h.sign.position.y = PED_TOP + 3.9 + Math.sin(time * 1.4 + i) * 0.06;
      });
    },
  };
  return FV;
}

// 柔和圓光（匙孔光暈）
let _dot;
function glowDot() {
  if (_dot) return _dot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  _dot = new THREE.CanvasTexture(c);
  return _dot;
}
