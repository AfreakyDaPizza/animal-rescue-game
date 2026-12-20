// 😈 Krampus' Dimension 傳送門（Issue #37，小朋友：「add a portal in the hub which cant be unlocked yet (make the portal look good)」）
// 而家淨係裝飾：鎖住，行埋去唔會傳送，淨係彈「🔒 locked... coming soon!」。之後 Krampus' Dimension 做好先開。
//
// 樣：方塊黑曜石拱門（Roblox 風），兩條柱四角係紅白拐杖糖色，柱面有發紅光嘅符文；
//     門頂一個 Krampus 頭 + 兩隻好大嘅彎角、尖刺；門入面係暗紅／紫色漩渦（shader）；
//     兩條鐵鏈打交叉封住道門，中間一把金色大鎖 + 「LOCKED · Coming soon」牌；
//     地上一圈會轉嘅符文、兩個火盆、飄出嚟嘅火星（Points）；只有 1 盞細 PointLight。
// 位置：Hub 南面圍牆邊、南門大路西邊（Mini Game 傳送門喺條路東邊），背脊貼牆，面向 Hub 中心（Issue #38）。
//
// 用法（main.js）：const krampusPortal = createKrampusPortal({ scene, popup, play, isOpen, onEnter });
//   Issue #38：isOpen() = true（到咗 KRAMPUS_DIM_OPEN_DATE 或者 state.krampusDimEarly）→ 鐵鏈 + 大鎖收埋，行入漩渦叫 onEnter()（src/dimension/）
//                  每格：krampusPortal.update(dt, time, camera.position, feetY)
// 唔郁嘅部分用 bakeStatic 焊埋（Winter Event 會自動喺上面鋪雪；發光嘅唔鋪：noSnow）

import * as THREE from 'three';
import { addPlatform, bakeStatic, setBuildLift } from './world.js';
import { HUB_EXPANSION_ON, RING_SPOTS } from './data/hubExpansion.js';

// 門口中心（地面）；rotY = -π/2 → 門面（local +z）向西（world -x）
// Issue #38（小朋友 2026-12-09：「PUT THE KRAMPUS PORTAL STICK TO THE WALL」→ 10:34「put the krampus portal next to the minigame」）：
// → 10:51「NOT that close」：搬去南門大路嘅西邊，同 🎮 Mini Game 傳送門（11, 50.5）隔住條路、相距約 20 米，背脊貼牆、面向 Hub 中心
// （東邊再遠啲會撞到 1 月返嚟嘅 Catch & Tame 圍欄 z = 45，所以揀西邊）
// （圓形 Hub 中心 (0, 24) 半徑 38；離中心 33.8 米 → 後面兩個角啱啱喺牆入面）
const WALL_A = (106 * Math.PI) / 180;
const WALL_R = 33.8;
// 🎄 Issue #41（2026-12-20）：12 月 25 號 Hub 擴建之後搬上外面嗰圈木地板（東北，面向南）
export const KRAMPUS_PORTAL = HUB_EXPANSION_ON ? RING_SPOTS.krampus : { x: WALL_R * Math.cos(WALL_A), z: 24 + WALL_R * Math.sin(WALL_A), rotY: Math.atan2(-Math.cos(WALL_A), -Math.sin(WALL_A)) };
export const KRAMPUS_PORTAL_LOCKED_TEXT = "🔒 Krampus' Dimension is locked... coming soon!";

const DAIS1 = 0.25; // 第一級台面
const DAIS2 = 0.5; // 第二級台面（門企喺度）
const OPEN_W = 5.0; // 門口闊
const PILLAR_X = 3.4; // 柱中心
const PILLAR_W = 1.8;
const TOP = 8.6; // 門口頂（柱頂）

export function createKrampusPortal({ scene, popup, play, isOpen = null, onEnter = null }) {
  const P = KRAMPUS_PORTAL;
  const cos = Math.cos(P.rotY);
  const sin = Math.sin(P.rotY);
  // local → world
  const toWorld = (lx, lz) => [P.x + lx * cos + lz * sin, P.z - lx * sin + lz * cos];
  const toLocal = (wx, wz) => {
    const dx = wx - P.x;
    const dz = wz - P.z;
    return [dx * cos - dz * sin, dx * sin + dz * cos];
  };

  // ---------- 物料 ----------
  const obsidian = new THREE.MeshStandardMaterial({ color: 0x3b2c4d, roughness: 0.6, metalness: 0.15 });
  const obsidianDark = new THREE.MeshStandardMaterial({ color: 0x221a2c, roughness: 0.55, metalness: 0.2 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x4a4050, roughness: 0.9 });
  const stoneLight = new THREE.MeshStandardMaterial({ color: 0x675a6e, roughness: 0.9 });
  const candyRed = new THREE.MeshStandardMaterial({ color: 0xd3122f, roughness: 0.45, emissive: 0x3a0008 });
  const candyWhite = new THREE.MeshStandardMaterial({ color: 0xfff3f3, roughness: 0.45 });
  const fur = new THREE.MeshStandardMaterial({ color: 0x2b1b14, roughness: 0.95 });
  const hornDark = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.7 });
  const hornMid = new THREE.MeshStandardMaterial({ color: 0x6b5442, roughness: 0.6 });
  const hornTip = new THREE.MeshStandardMaterial({ color: 0xd9c7a8, roughness: 0.5 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.35, metalness: 0.85 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffb627, roughness: 0.3, metalness: 0.8, emissive: 0x3a2000 });
  const fang = new THREE.MeshStandardMaterial({ color: 0xf5f0e0, roughness: 0.5 });
  // 發光（bloom 門檻 1.05 → 顏色 > 1 先發光；toneMapped: false）
  const runeGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.15, 0.2), toneMapped: false });
  const eyeGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.35, 0.1), toneMapped: false });
  const tongue = new THREE.MeshStandardMaterial({ color: 0xc2185b, roughness: 0.5, emissive: 0x30000a });

  const stat = new THREE.Group(); // 唔郁（焊埋）
  const live = new THREE.Group(); // 會郁
  const root = new THREE.Group();
  root.position.set(P.x, P.y || 0, P.z); // 🎄 Issue #41：可能喺大木板地上面
  root.rotation.y = P.rotY;
  root.add(stat, live);

  const box = (parent, w, h, d, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ---------- 台（兩級）----------
  box(stat, 11, DAIS1, 6.2, stone, 0, DAIS1 / 2, 0);
  box(stat, 9.4, DAIS2 - DAIS1, 4.2, stoneLight, 0, (DAIS1 + DAIS2) / 2, 0);
  // 台邊發光符文條（前後）
  for (const s of [-1, 1]) {
    for (let i = -4; i <= 4; i++) if (i % 2 === 0) box(stat, 0.7, 0.06, 0.08, runeGlow, i * 1.1, DAIS1 - 0.06, s * 3.11);
    box(stat, 8.6, 0.05, 0.06, runeGlow, 0, DAIS2 - 0.04, s * 2.11);
  }

  // ---------- 兩條柱 ----------
  for (const s of [-1, 1]) {
    const cx = s * PILLAR_X;
    box(stat, PILLAR_W + 0.6, 0.8, PILLAR_W + 0.6, obsidianDark, cx, DAIS2 + 0.4, 0); // 柱腳
    box(stat, PILLAR_W, TOP - DAIS2 - 1.3, PILLAR_W, obsidian, cx, DAIS2 + 0.8 + (TOP - DAIS2 - 1.3) / 2, 0);
    box(stat, PILLAR_W + 0.5, 0.5, PILLAR_W + 0.5, obsidianDark, cx, TOP - 0.25, 0); // 柱頭
    // 一嚿嚿石磚嘅坑紋（側面，前後面有符文）
    for (let y = DAIS2 + 2.0; y < TOP - 0.8; y += 1.25) for (const sx of [-1, 1]) box(stat, 0.06, 0.1, PILLAR_W - 0.5, obsidianDark, cx + sx * (PILLAR_W / 2 + 0.02), y, 0);
    // 四角紅白拐杖糖（每層一粒，顏色斜住輪 → 似螺旋）
    const c = 0.34;
    const y0 = DAIS2 + 0.8 + c / 2;
    const n = Math.floor((TOP - 0.5 - y0) / c);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    corners.forEach(([ax, az], k) => {
      for (let i = 0; i < n; i++) {
        const red = (i + k * 2) % 4 < 2;
        box(stat, c, c, c, red ? candyRed : candyWhite, cx + ax * (PILLAR_W / 2), y0 + i * c, az * (PILLAR_W / 2));
      }
    });
  }

  // ---------- 門楣 + 階梯式拱角 ----------
  box(stat, 9.2, 1.4, 2.0, obsidian, 0, TOP + 0.7, 0);
  box(stat, 9.8, 0.4, 2.3, obsidianDark, 0, TOP + 1.6, 0);
  for (const s of [-1, 1]) {
    box(stat, 0.8, 0.8, 1.7, obsidian, s * 2.1, TOP - 0.4, 0);
    box(stat, 0.5, 0.45, 1.6, obsidian, s * 1.45, TOP - 0.22, 0);
    box(stat, 0.45, 0.45, 1.6, obsidian, s * 2.27, TOP - 1.0, 0);
  }
  // 門楣底邊一行拐杖糖
  for (let i = 0; i < 26; i++) {
    const x = -4.5 + i * 0.36;
    for (const z of [-1.08, 1.08]) box(stat, 0.36, 0.3, 0.12, i % 2 ? candyWhite : candyRed, x + 0.18, TOP + 0.12, z);
  }
  // 頂上尖刺（四面錐）
  const spikeGeo = new THREE.ConeGeometry(0.28, 0.9, 4);
  for (const x of [-4.5, -3.6, -2.7, 2.7, 3.6, 4.5]) {
    const sp = new THREE.Mesh(spikeGeo, iron);
    sp.position.set(x, TOP + 2.25, 0);
    sp.rotation.y = Math.PI / 4;
    sp.castShadow = true;
    stat.add(sp);
  }

  // ---------- 門楣字（KRAMPUS' DIMENSION）----------
  const banner = textPlane(8.4, 1.05, (ctx, W, H) => {
    ctx.fillStyle = '#12091a';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#ff2a3a';
    ctx.lineWidth = H * 0.06;
    ctx.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${H * 0.56}px "Trebuchet MS", "Arial Black", system-ui, sans-serif`;
    ctx.shadowColor = '#ff1030';
    ctx.shadowBlur = H * 0.25;
    ctx.fillStyle = '#ff5a5a';
    ctx.fillText("KRAMPUS' DIMENSION", W / 2, H * 0.54, W * 0.9);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe3e3';
    ctx.fillText("KRAMPUS' DIMENSION", W / 2, H * 0.54, W * 0.9);
  });
  banner.material.color.setScalar(1.25);
  banner.position.set(0, TOP + 0.72, 1.02);
  live.add(banner);
  const bannerBack = banner.clone();
  bannerBack.position.z = -1.02;
  bannerBack.rotation.y = Math.PI;
  live.add(bannerBack);

  // ---------- 柱面符文（前後兩面）----------
  const runeMat = new THREE.MeshBasicMaterial({ map: runeTexture(), transparent: true, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
  runeMat.color.setScalar(2);
  const runeH = TOP - DAIS2 - 2.4;
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(0.8, runeH), runeMat);
      r.position.set(s * PILLAR_X, DAIS2 + 1.2 + runeH / 2, f * (PILLAR_W / 2 + 0.01));
      if (f < 0) r.rotation.y = Math.PI;
      live.add(r);
    }
  }

  // ---------- Krampus 頭 + 大角 ----------
  const headY = TOP + 2.75;
  const head = new THREE.Group();
  head.position.set(0, headY, 0.2);
  stat.add(head);
  box(head, 1.7, 1.6, 1.5, fur, 0, 0, 0);
  box(head, 1.9, 0.5, 1.6, fur, 0, 0.75, -0.05); // 額頭毛
  box(head, 0.95, 0.75, 0.8, fur, 0, -0.45, 0.95); // 口鼻
  box(head, 0.5, 0.22, 0.2, obsidianDark, 0, -0.18, 1.36); // 鼻
  for (const s of [-1, 1]) {
    box(head, 0.36, 0.2, 0.1, eyeGlow, s * 0.42, 0.22, 0.76); // 眼（發光）
    box(head, 0.5, 0.12, 0.12, obsidianDark, s * 0.42, 0.42, 0.78, 0).rotation.z = s * -0.35; // 眉
    box(head, 0.14, 0.32, 0.14, fang, s * 0.3, -0.92, 1.2); // 獠牙
    box(head, 0.55, 0.3, 0.5, fur, s * 1.0, 0.25, -0.1).rotation.z = s * 0.5; // 耳
  }
  box(head, 0.36, 0.95, 0.1, tongue, 0, -1.15, 1.3).rotation.x = -0.15; // 條長脷（Krampus 招牌）
  // 角：沿住曲線一粒粒方塊，越尾越細、越淺色
  for (const s of [-1, 1]) {
    const pts = [
      [0.75, 0.45, 0], [1.55, 0.95, -0.1], [2.25, 1.85, -0.3], [2.6, 2.95, -0.55], [2.6, 4.05, -0.8], [2.85, 5.0, -0.95], [3.45, 5.65, -1.0], [4.2, 5.85, -0.9],
    ].map(([x, y, z]) => new THREE.Vector3(s * x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const N = 22;
    const q = new THREE.Quaternion();
    const X = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const size = 0.95 - 0.72 * t;
      const mat = t < 0.45 ? hornDark : t < 0.78 ? hornMid : hornTip;
      const m = new THREE.Mesh(new THREE.BoxGeometry(size * 1.25, size, size), mat);
      m.position.copy(p);
      m.quaternion.copy(q.setFromUnitVectors(X, tan));
      m.castShadow = true;
      head.add(m);
      // 角上面嘅環紋
      if (i % 3 === 1 && t < 0.8) {
        const ring = new THREE.Mesh(new THREE.BoxGeometry(size * 0.3, size * 1.12, size * 1.12), hornTip);
        ring.position.copy(p);
        ring.quaternion.copy(m.quaternion);
        head.add(ring);
      }
    }
  }

  // ---------- 漩渦（shader）----------
  const vortexMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFlare: { value: 0 }, uAspect: { value: OPEN_W / (TOP - DAIS2) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uFlare; uniform float uAspect;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec2 p = vUv - vec2(0.5, 0.47);
        p.x *= uAspect;
        float r = length(p);
        float a = atan(p.y, p.x);
        float sw = a + r * 9.0 - uTime * 1.3;
        float n = noise(vec2(sw * 1.6, r * 6.0 - uTime * 0.8)) * 0.6 + noise(vec2(a * 3.0 + uTime * 0.4, r * 14.0 - uTime * 1.5)) * 0.4;
        float arms = 0.5 + 0.5 * sin(sw * 3.0 + n * 3.0);
        vec3 deep = vec3(0.03, 0.0, 0.06);
        vec3 purple = vec3(0.42, 0.04, 0.62);
        vec3 red = vec3(1.5, 0.08, 0.12);
        float fall = smoothstep(0.62, 0.0, r);
        vec3 col = mix(deep, purple, arms * (0.35 + 0.65 * fall) * (0.6 + 0.6 * n));
        col += red * pow(arms * n, 2.0) * (0.35 + fall) * (1.0 + uFlare);
        float core = smoothstep(0.16, 0.0, r) * (0.75 + 0.25 * sin(uTime * 3.1));
        col += vec3(1.8, 0.35, 0.5) * core * (1.0 + uFlare * 1.5);
        // 兩粒紅眼喺漩渦深處（Krampus 望住你）
        vec2 e = vec2(abs(p.x) - 0.13, p.y - 0.02);
        float eye = smoothstep(0.045, 0.0, length(e * vec2(1.0, 2.2))) * (0.5 + 0.5 * sin(uTime * 0.9));
        col += vec3(2.6, 0.2, 0.05) * eye * smoothstep(0.08, 0.3, r + 0.2);
        // 邊位暗啲（似深洞）
        float edge = min(min(vUv.x, 1.0 - vUv.x) * uAspect, min(vUv.y, 1.0 - vUv.y));
        col *= 0.35 + 0.65 * smoothstep(0.0, 0.12, edge);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const vortex = new THREE.Mesh(new THREE.PlaneGeometry(OPEN_W + 0.1, TOP - DAIS2), vortexMat);
  vortex.position.set(0, (TOP + DAIS2) / 2, 0);
  live.add(vortex);

  // ---------- 地上轉緊嘅符文圈 ----------
  const circleMat = new THREE.MeshBasicMaterial({ map: runeCircleTexture(), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  circleMat.color.setScalar(1.6);
  const circle = new THREE.Mesh(new THREE.CircleGeometry(2.0, 40), circleMat);
  circle.rotation.x = -Math.PI / 2;
  circle.position.set(0, DAIS2 + 0.02, 2.0);
  live.add(circle);

  // ---------- 鐵鏈（打交叉）+ 大鎖 ----------
  const lockY = 4.3;
  const linkGeo = new THREE.TorusGeometry(0.17, 0.055, 5, 10);
  const chainPaths = [
    [new THREE.Vector3(-2.55, 7.9, 0.45), new THREE.Vector3(2.55, 1.0, 0.45)],
    [new THREE.Vector3(2.55, 7.9, 0.5), new THREE.Vector3(-2.55, 1.0, 0.5)],
    [new THREE.Vector3(-2.55, 7.9, -0.45), new THREE.Vector3(2.55, 1.0, -0.45)],
    [new THREE.Vector3(2.55, 7.9, -0.5), new THREE.Vector3(-2.55, 1.0, -0.5)],
  ];
  let linkCount = 0;
  const links = [];
  for (const [a, b] of chainPaths) {
    const len = a.distanceTo(b);
    const n = Math.floor(len / 0.27);
    links.push({ a, b, n });
    linkCount += n;
  }
  const chain = new THREE.InstancedMesh(linkGeo, iron, linkCount);
  chain.castShadow = true;
  {
    const d = new THREE.Object3D();
    const X = new THREE.Vector3(1, 0, 0);
    let k = 0;
    for (const { a, b, n } of links) {
      const dir = b.clone().sub(a).normalize();
      for (let i = 0; i < n; i++) {
        d.position.copy(a).addScaledVector(dir, (i + 0.5) * 0.27);
        d.quaternion.setFromUnitVectors(X, dir);
        d.rotateX(i % 2 ? Math.PI / 2 : 0);
        d.scale.set(1.45, 1, 1);
        d.updateMatrix();
        chain.setMatrixAt(k++, d.matrix);
      }
    }
  }
  stat.add(chain); // InstancedMesh 唔焊（bakeStatic 淨係焊普通 mesh），下面另外搬
  // 鐵鏈釘喺柱上嘅鐵環
  for (const [sx, y] of [[-1, 7.9], [1, 7.9], [-1, 1.0], [1, 1.0]]) for (const z of [-0.5, 0.5]) box(stat, 0.3, 0.3, 0.3, iron, sx * 2.55, y, z);

  const lock = new THREE.Group();
  lock.position.set(0, lockY, 0.75);
  live.add(lock);
  box(lock, 1.25, 1.0, 0.45, gold, 0, 0, 0);
  box(lock, 1.35, 0.14, 0.5, gold, 0, 0.42, 0);
  box(lock, 1.35, 0.14, 0.5, gold, 0, -0.42, 0);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 6, 14, Math.PI), iron);
  shackle.position.set(0, 0.5, 0);
  lock.add(shackle);
  box(lock, 0.18, 0.18, 0.05, eyeGlow, 0, 0.1, 0.24); // 匙孔（發紅光）
  box(lock, 0.08, 0.28, 0.05, eyeGlow, 0, -0.1, 0.24);
  // 「LOCKED · Coming soon」細牌（吊喺鎖下面）
  const plaque = textPlane(2.5, 0.95, (ctx, W, H) => {
    ctx.fillStyle = '#2a0d12';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#ffb627';
    ctx.lineWidth = H * 0.07;
    ctx.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd24d';
    ctx.font = `900 ${H * 0.4}px "Trebuchet MS", "Arial Black", system-ui, sans-serif`;
    ctx.fillText('LOCKED', W / 2, H * 0.36, W * 0.85);
    ctx.fillStyle = '#ffe9e9';
    ctx.font = `700 ${H * 0.24}px "Trebuchet MS", system-ui, sans-serif`;
    ctx.fillText('Coming soon...', W / 2, H * 0.72, W * 0.85);
  });
  plaque.position.set(0, -1.15, 0.05);
  lock.add(plaque);
  for (const s of [-1, 1]) {
    const string = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), iron);
    string.position.set(s * 0.8, -0.65, 0.05);
    string.rotation.z = s * -0.5;
    lock.add(string);
  }

  // ---------- 火盆（台前兩角）----------
  const flames = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 0.1), toneMapped: false });
  const flameMat2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.25, 0.12), toneMapped: false });
  const flameCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.6), toneMapped: false });
  const flameGeo = new THREE.ConeGeometry(0.5, 1.2, 4);
  for (const s of [-1, 1]) {
    const bx = s * 4.7;
    const bz = 2.45;
    box(stat, 0.9, 0.7, 0.9, obsidianDark, bx, DAIS1 + 0.35, bz);
    box(stat, 1.3, 0.3, 1.3, iron, bx, DAIS1 + 0.85, bz);
    box(stat, 1.1, 0.08, 1.1, obsidianDark, bx, DAIS1 + 1.01, bz);
    for (let i = 0; i < 4; i++) {
      const big = i === 0;
      const f = new THREE.Mesh(flameGeo, i === 0 ? flameMat : i === 3 ? flameCore : flameMat2);
      const sc = big ? 1 : i === 3 ? 0.45 : 0.55;
      const ox = big || i === 3 ? 0 : (i === 1 ? -1 : 1) * 0.28;
      const base = DAIS1 + 1.05 + (big ? 0.55 : 0.3) * sc + (i === 3 ? 0.1 : 0);
      f.position.set(bx + ox, base, bz + (i === 2 ? 0.15 : i === 1 ? -0.12 : 0));
      f.scale.setScalar(sc);
      if (i === 3) f.renderOrder = 2;
      live.add(f);
      flames.push({ m: f, base, sc, ph: i * 2.1 + s });
    }
  }

  // ---------- 火星粒子 ----------
  const NE = 90;
  const ePos = new Float32Array(NE * 3);
  const eCol = new Float32Array(NE * 3);
  const embers = [];
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  eGeo.setAttribute('color', new THREE.BufferAttribute(eCol, 3));
  const eMat = new THREE.PointsMaterial({ size: 0.26, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const emberPts = new THREE.Points(eGeo, eMat);
  emberPts.frustumCulled = false;
  live.add(emberPts);
  const respawn = (e, first) => {
    const fromFire = Math.random() < 0.25;
    if (fromFire) {
      const s = Math.random() < 0.5 ? -1 : 1;
      e.x = s * 4.7 + (Math.random() - 0.5) * 0.6;
      e.y = DAIS1 + 1.4;
      e.z = 2.45 + (Math.random() - 0.5) * 0.6;
      e.vx = (Math.random() - 0.5) * 0.3;
      e.vz = (Math.random() - 0.5) * 0.3;
    } else {
      e.x = (Math.random() - 0.5) * (OPEN_W - 0.6);
      e.y = DAIS2 + 0.4 + Math.random() * (TOP - DAIS2 - 1.2);
      e.z = (Math.random() < 0.5 ? -1 : 1) * 0.1;
      e.vx = (Math.random() - 0.5) * 0.6;
      e.vz = Math.sign(e.z) * (0.6 + Math.random() * 1.1); // 由漩渦飄出嚟
    }
    e.vy = 0.5 + Math.random() * 0.9;
    e.life = 0;
    e.max = 1.8 + Math.random() * 2.2;
    if (first) e.life = Math.random() * e.max;
    const purple = Math.random() < 0.3;
    e.r = purple ? 1.5 : 2.6;
    e.g = purple ? 0.25 : 0.35 + Math.random() * 0.4;
    e.b = purple ? 2.2 : 0.1;
  };
  for (let i = 0; i < NE; i++) {
    const e = {};
    respawn(e, true);
    embers.push(e);
  }

  // ---------- 1 盞紅燈 ----------
  const light = new THREE.PointLight(0xff2a4a, 8, 13, 1.6);
  light.position.set(0, 4.2, 2.2);
  live.add(light);

  // ---------- 焊埋 + 加入場景 ----------
  scene.add(root);
  root.updateMatrixWorld(true);
  stat.remove(chain);
  const bakedGroup = new THREE.Group();
  bakeStatic(stat, bakedGroup);
  for (const m of bakedGroup.children) if (m.material.isMeshBasicMaterial || m.material === candyRed || m.material === gold) m.userData.noSnow = true;
  root.remove(stat);
  scene.add(bakedGroup);
  chain.position.set(0, 0, 0);
  live.add(chain);

  // ---------- 碰撞：兩級台（行得上）+ 成道門係一幅牆（過唔到）----------
  // 道門打斜擺（貼住圓形圍牆）→ 石台只係支持直角長方形，所以將每塊切做一條條 0.6 米嘅窄條，每條包住佢斜咗之後嘅範圍
  const rects = (hw, hd, step = 0.6) => {
    const out = [];
    for (let x0 = -hw; x0 < hw - 1e-6; x0 += step) {
      const x1 = Math.min(hw, x0 + step);
      const cs = [toWorld(x0, -hd), toWorld(x1, -hd), toWorld(x0, hd), toWorld(x1, hd)];
      out.push({ minX: Math.min(...cs.map((c) => c[0])), maxX: Math.max(...cs.map((c) => c[0])), minZ: Math.min(...cs.map((c) => c[1])), maxZ: Math.max(...cs.map((c) => c[1])) });
    }
    return out;
  };
  setBuildLift(P.y || 0); // 🎄 Issue #41：喺大木板地上面 → 台嘅高度加返上去
  for (const r of rects(5.5, 3.1)) addPlatform(r, DAIS1);
  for (const r of rects(4.7, 2.1)) addPlatform(r, DAIS2);
  for (const r of rects(PILLAR_X + PILLAR_W / 2 + 0.3, 1.15, 0.4)) addPlatform(r, 14); // 柱 + 漩渦 + 鐵鏈：高到跳唔上
  for (const s of [-1, 1]) {
    const [fx, fz] = toWorld(s * 4.7, 2.45);
    addPlatform({ minX: fx - 0.5, maxX: fx + 0.5, minZ: fz - 0.5, maxZ: fz + 0.5 }, 2.4); // 火盆
  }
  setBuildLift(0);

  // ---------- 每格 ----------
  let msgCd = 0;
  let flare = 0;
  let shake = 0;
  let wasOpen = false;
  let armed = true;
  function update(dt, time, pos, feetY = 0) {
    msgCd = Math.max(0, msgCd - dt);
    const [lx, lz] = toLocal(pos.x, pos.z);
    const far = Math.abs(lx) > 80 || Math.abs(lz) > 80;
    // 😈 Issue #38：開咗 → 收埋鐵鏈同大鎖
    const open = !!isOpen?.();
    if (open !== wasOpen) {
      wasOpen = open;
      chain.visible = !open;
      lock.visible = !open;
    }
    // 開咗：行入漩渦 = 入 Krampus' Dimension
    // 🐛 Issue #41：要行出過道門先可以再入（返嚟企喺門前都唔會即刻再觸發）
    const fy = feetY - (P.y || 0); // 🎄 Issue #41：傳送門可能喺大木板地上面
    const inDoor = !far && Math.abs(lx) < 3.3 && Math.abs(lz) < 2.0 && fy < 3 && fy > -1.5;
    if (!inDoor && Math.hypot(lx, lz) > 4.5) armed = true;
    if (open && onEnter && inDoor && armed && msgCd <= 0) {
      armed = false;
      msgCd = 2.5;
      flare = 1;
      onEnter();
    }
    // 撞到道門：彈訊息（唔傳送）
    if (!open && !far && Math.abs(lx) < 3.3 && Math.abs(lz) < 2.0 && fy < 3 && fy > -1.5 && msgCd <= 0) {
      msgCd = 3.5;
      flare = 1;
      shake = 1;
      popup?.(KRAMPUS_PORTAL_LOCKED_TEXT);
      play?.('wrong');
    }
    if (far) return; // 遠過 80 米唔使郁（慳 CPU）
    flare = Math.max(0, flare - dt * 0.8);
    shake = Math.max(0, shake - dt * 1.5);
    vortexMat.uniforms.uTime.value = time;
    vortexMat.uniforms.uFlare.value = flare + (open ? 0.35 + 0.15 * Math.sin(time * 2.6) : 0); // 開咗：亮啲、一閃一閃
    const pulse = 0.75 + 0.25 * Math.sin(time * 2.2);
    runeMat.color.setScalar(1.4 + 1.2 * pulse + flare);
    runeGlow.color.setRGB(1.4 + 1.2 * pulse + flare, 0.1, 0.15);
    circle.rotation.z = time * 0.25;
    circleMat.color.setScalar(1.1 + 0.6 * pulse + flare);
    light.intensity = 6 + 3 * pulse + 8 * flare;
    // 大鎖：慢慢擺 + 撞到就震
    lock.rotation.z = Math.sin(time * 1.3) * 0.05 + Math.sin(time * 40) * 0.12 * shake;
    lock.position.y = lockY + Math.sin(time * 1.7) * 0.04;
    for (const f of flames) {
      const k = 0.75 + 0.35 * Math.abs(Math.sin(time * 7 + f.ph)) + 0.15 * Math.sin(time * 13 + f.ph * 3);
      f.m.scale.set(f.sc, f.sc * k, f.sc);
      f.m.position.y = f.base + (k - 1) * 0.3 * f.sc;
      f.m.rotation.y = time * 2 + f.ph;
    }
    for (let i = 0; i < NE; i++) {
      const e = embers[i];
      e.life += dt;
      if (e.life >= e.max) respawn(e, false);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.z += e.vz * dt;
      e.vx += Math.sin(time * 2 + i) * 0.4 * dt;
      const fade = Math.sin((e.life / e.max) * Math.PI);
      ePos[i * 3] = e.x;
      ePos[i * 3 + 1] = e.y;
      ePos[i * 3 + 2] = e.z;
      eCol[i * 3] = e.r * fade;
      eCol[i * 3 + 1] = e.g * fade;
      eCol[i * 3 + 2] = e.b * fade;
    }
    eGeo.attributes.position.needsUpdate = true;
    eGeo.attributes.color.needsUpdate = true;
  }

  return { update, root, debug: { pos: P, flare: () => (flare = 1) } };
}

// ---------- canvas 貼圖 ----------
function textPlane(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * h) / w);
  draw(canvas.getContext('2d'), canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
}

// 方塊符文（一格格，好似 Minecraft 附魔字）
function drawGlyph(ctx, x, y, s, seed) {
  let v = seed;
  const rnd = () => ((v = (v * 16807) % 2147483647) / 2147483647);
  const g = s / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (rnd() < 0.45 || (i === 1 && j === 1)) ctx.fillRect(x + i * g, y + j * g, g * 0.82, g * 0.82);
}

function runeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.shadowColor = '#ff2040';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ff4a4a';
  for (let k = 0; k < 7; k++) drawGlyph(ctx, 14, 10 + k * 53, 36, 97 + k * 131);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function runeCircleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const C = 128;
  ctx.strokeStyle = '#ff3048';
  ctx.fillStyle = '#ff3048';
  ctx.shadowColor = '#ff1030';
  ctx.shadowBlur = 6;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(C, C, 120, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(C, C, 88, 0, Math.PI * 2);
  ctx.stroke();
  // 中間一粒雪花（冬天 + Krampus）
  ctx.lineWidth = 4;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(C + ux * 12, C + uy * 12);
    ctx.lineTo(C + ux * 76, C + uy * 76);
    for (const [d, l] of [[34, 16], [56, 12]]) {
      for (const sg of [-1, 1]) {
        const b = a + sg * 0.75;
        ctx.moveTo(C + ux * d, C + uy * d);
        ctx.lineTo(C + ux * d + Math.cos(b) * l, C + uy * d + Math.sin(b) * l);
      }
    }
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(C, C, 12, 0, Math.PI * 2);
  ctx.stroke();
  // 兩個圈中間一圈符文
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    ctx.save();
    ctx.translate(C + Math.cos(a) * 104, C + Math.sin(a) * 104);
    ctx.rotate(a + Math.PI / 2);
    drawGlyph(ctx, -7, -7, 14, 311 + k * 53);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let _dot;
function dotTexture() {
  if (_dot) return _dot;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  _dot = new THREE.CanvasTexture(c);
  return _dot;
}
