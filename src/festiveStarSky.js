// 🌟 Festive Star 天空 + 👑 FESTIVE STAR MONARCH（小朋友 Issue #41：「it turns the whole sky into festive stars」）
//   天空：午夜藍紫 + 一千粒會閃嘅星（金白紅綠）+ 兩條節日光帶（紅綠金）+ 不停劃過嘅流星
//   👑 Festive Star Monarch（原創）：天上一個好高大嘅星辰君王 —— 星空長袍（下擺散開做星塵）、金胸甲 + 心口大星、
//      深色光滑面罩 + 兩條金白眼光、七尖星芒皇冠、背後一個轉緊嘅星環光圈、四塊金色光翼、右手揸住星權杖
//      佢跟住鏡頭企喺北邊天上（去邊度都見到），慢慢擺動；開場「宣佈」：雙手舉高、光環爆光；每次放星：權杖一閃
//   跌落動物嘅星：由天上（Monarch 方向）一粒發光星拖住長尾跌落去隻動物度（onHit 回呼）
// 效能：星 = 一個 Points（shader 閃）；流星 = 一個 InstancedMesh；光帶 2 個 mesh；Monarch 大約 40 個 mesh、冇燈；全部 fog: false
//
// 用法（festiveStar.js）：const sky = createFestiveSky(scene, camera)；sky.update(dt, time, k, { inside })；sky.applySky(scene, skyU, k)
//   sky.drop(from, to, onHit)（一粒星跌落 to）；sky.announce()；sky.cast()

import * as THREE from 'three';
import { starShapeGeo, starryClothTexture } from './festiveStarCosmetics.js';

const PI = Math.PI;
const TAU = PI * 2;
const SKY_TOP = new THREE.Color(0x060824);
const SKY_LOW = new THREE.Color(0x2b2468);
const MONARCH_DIST = 210; // 離鏡頭幾遠（米）
const MONARCH_SCALE = 3.2; // 成個 Monarch 放大（大約 200 米高，佔咗北邊半個天）
const MONARCH_UP = 72; // 腳（星塵下擺）喺鏡頭上面幾高（高過 Hub 啲屋同牌）

// ---------- 星空（Points，shader 閃）----------
function starField(n = 1100) {
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  const c = new THREE.Color();
  const pal = [0xffffff, 0xfff3c4, 0xffd54f, 0xffffff, 0xff8a80, 0xb9f6ca, 0xbbdefb];
  for (let i = 0; i < n; i++) {
    const u = Math.random();
    const v = 0.08 + Math.random() * 0.92; // 唔要地平線以下
    const th = u * TAU;
    const ph = Math.acos(1 - v); // 上半球
    const R = 320;
    pos[i * 3] = Math.sin(ph) * Math.cos(th) * R;
    pos[i * 3 + 1] = Math.cos(ph) * R;
    pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * R;
    c.set(pal[i % pal.length]);
    col.set([c.r, c.g, c.b], i * 3);
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 0 }, px: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: `attribute float aSeed; attribute vec3 color; uniform float t; uniform float px; varying vec3 vCol; varying float vTw;
      void main() {
        vCol = color;
        vTw = 0.45 + 0.55 * abs(sin(t * (0.8 + aSeed * 2.4) + aSeed * 40.0));
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (1.6 + aSeed * aSeed * 4.5) * px * (0.7 + 0.5 * vTw);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float k; varying vec3 vCol; varying float vTw;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d);
        float core = smoothstep(0.5, 0.0, r);
        float cross = max(smoothstep(0.08, 0.0, abs(d.x)) * smoothstep(0.5, 0.1, abs(d.y)), smoothstep(0.08, 0.0, abs(d.y)) * smoothstep(0.5, 0.1, abs(d.x)));
        float a = (core * core + cross * 0.6) * vTw * k;
        gl_FragColor = vec4(vCol * a, a);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -1;
  return pts;
}

// ---------- 節日光帶（紅綠金，好似北極光）----------
function ribbon(seed, colA, colB) {
  const geo = new THREE.PlaneGeometry(1, 1, 56, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 0 }, a: { value: new THREE.Color(colA) }, b: { value: new THREE.Color(colB) }, seed: { value: seed } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: `uniform float t; uniform float seed; varying vec2 vUv;
      void main() {
        vUv = uv;
        float ang = (uv.x - 0.5) * 2.6;
        float R = 150.0;
        float wave = sin(uv.x * 8.0 + t * 0.3 + seed) * 14.0 + sin(uv.x * 21.0 - t * 0.5 + seed * 2.0) * 4.0;
        vec3 w = vec3(sin(ang) * (R + wave), 55.0 + uv.y * 38.0 + sin(uv.x * 5.0 + t * 0.25 + seed) * 9.0, -cos(ang) * (R + wave));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `uniform float t; uniform float k; uniform vec3 a; uniform vec3 b; uniform float seed; varying vec2 vUv;
      void main() {
        float fade = smoothstep(0.0, 0.3, vUv.y) * (1.0 - smoothstep(0.5, 1.0, vUv.y));
        float side = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        float rays = 0.55 + 0.45 * sin(vUv.x * 160.0 + sin(vUv.x * 11.0 + t * 0.7 + seed) * 4.0);
        vec3 c = mix(a, b, vUv.y + 0.3 * sin(vUv.x * 5.0 + t * 0.35));
        gl_FragColor = vec4(c * fade * side * rays * k * 0.42, 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

// ---------- 光尾貼圖（流星 + 跌落嘅星用）----------
let trailTex = null;
function trailTexture() {
  if (trailTex) return trailTex;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.12, 'rgba(255,236,170,0.9)');
  g.addColorStop(1, 'rgba(255,200,80,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 16, 128);
  const h = x.createLinearGradient(0, 0, 16, 0);
  h.addColorStop(0, 'rgba(0,0,0,1)');
  h.addColorStop(0.5, 'rgba(0,0,0,0)');
  h.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out';
  x.fillStyle = h;
  x.fillRect(0, 0, 16, 128);
  trailTex = new THREE.CanvasTexture(c);
  return trailTex;
}
let dotTex = null;
function glowDot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,236,170,0.8)');
  g.addColorStop(1, 'rgba(255,200,80,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

// ============================================================================================
// 👑 FESTIVE STAR MONARCH
// ============================================================================================
function buildMonarch() {
  const root = new THREE.Group();
  root.name = 'festiveStarMonarch';
  const body = new THREE.Group();
  root.add(body);
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd36b, metalness: 0.6, roughness: 0.35, emissive: 0xc08a1a, emissiveIntensity: 1.1, fog: false });
  const goldD = new THREE.MeshStandardMaterial({ color: 0xc8962e, metalness: 0.6, roughness: 0.4, emissive: 0x8a5c10, emissiveIntensity: 0.9, fog: false });
  const starM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, 0.8), fog: false, toneMapped: false });
  const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.3), fog: false, toneMapped: false });
  const mask = new THREE.MeshStandardMaterial({ color: 0x0c0f2a, metalness: 0.6, roughness: 0.2, emissive: 0x141a4a, emissiveIntensity: 0.6, fog: false });
  const sleeveM = new THREE.MeshStandardMaterial({ map: starryClothTexture(), roughness: 0.6, emissive: 0x3a3fb0, emissiveIntensity: 0.9, emissiveMap: starryClothTexture(), fog: false });
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.25, 0.3), fog: false, toneMapped: false });
  // 🌌 長袍：星空 shader（下擺散開做星塵，邊位金光）
  const robeMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float t;
      void main() {
        vUv = uv;
        vec3 p = position;
        float hem = 1.0 - uv.y;
        p.x += sin(t * 0.8 + uv.y * 6.0 + uv.x * 12.0) * hem * hem * 1.6;
        p.z += cos(t * 0.7 + uv.x * 9.0) * hem * hem * 1.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float t; uniform float k;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 g = vUv * vec2(60.0, 40.0);
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float r = h(id);
        float star = step(0.86, r) * smoothstep(0.22, 0.0, length(f)) * (0.5 + 0.5 * sin(t * (1.0 + r * 3.0) + r * 30.0));
        vec3 base = mix(vec3(0.12, 0.1, 0.42), vec3(0.3, 0.2, 0.7), vUv.y); // 寶藍紫（比夜空光，睇得出個身形）
        vec3 starC = mix(vec3(1.0, 0.95, 0.8), vec3(1.0, 0.8, 0.35), step(0.95, r));
        float rim = pow(1.0 - abs(dot(vN, vV)), 2.5);
        float hemFade = smoothstep(0.0, 0.35, vUv.y);
        float dust = step(0.6, h(id + floor(t * 2.0))) * (1.0 - hemFade) * smoothstep(0.25, 0.0, length(f));
        vec3 col = base + starC * star * 1.6 + vec3(1.0, 0.78, 0.35) * rim * 1.3 + vec3(1.0, 0.85, 0.5) * dust;
        float a = (hemFade * 0.95 + dust) * k;
        gl_FragColor = vec4(col, a);
      }`,
  });
  // 背後一大片柔光（金 → 紫），等個剪影喺夜空度彈出嚟
  const auraMat = new THREE.MeshBasicMaterial({ map: glowDot(), color: 0xb08cff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(110, 130), auraMat);
  aura.position.set(0, 40, 14);
  body.add(aura);
  // 長袍輪廓（lathe：腰 → 下擺好闊）
  const robePts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14; // 0 = 下擺，1 = 腰
    robePts.push(new THREE.Vector2(3.4 + Math.pow(1 - u, 1.7) * 13, u * 30));
  }
  const robe = new THREE.Mesh(new THREE.LatheGeometry(robePts, 40), robeMat);
  robe.renderOrder = 2;
  body.add(robe);
  // 胸甲（金）+ 心口大星
  const torso = new THREE.Group();
  torso.position.y = 30;
  torso.scale.setScalar(1.35); // 上身大啲（遠遠都睇到個頭、皇冠、權杖）
  body.add(torso);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 3.2, 11, 12), sleeveM);
  chest.position.y = 5.5;
  torso.add(chest);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 3.6, 7, 12, 1, true, -PI * 0.42, PI * 0.84), gold);
  plate.position.y = 6.5;
  plate.rotation.y = PI;
  torso.add(plate);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.5, 6, 24), gold);
  belt.rotation.x = PI / 2;
  belt.position.y = 0.6;
  torso.add(belt);
  const heart = new THREE.Mesh(starShapeGeo(2.4, 0.8), starM);
  heart.position.set(0, 7, -5);
  torso.add(heart);
  const heartRing = new THREE.Mesh(new THREE.TorusGeometry(3, 0.25, 6, 32), gold);
  heartRing.position.set(0, 7, -4.8);
  torso.add(heartRing);
  // 金肩甲（每邊三支星芒尖）
  for (const s of [-1, 1]) {
    const pa = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8, 0, TAU, 0, PI / 2), gold);
    pa.position.set(s * 5.6, 10.6, 0);
    pa.scale.set(1.2, 0.8, 1.1);
    torso.add(pa);
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2 - i * 0.6, 5), goldD);
      sp.position.set(s * (5.6 + i * 1.1), 12.4 - i * 0.4, -0.5 + i * 0.8);
      sp.rotation.z = -s * (0.4 + i * 0.25);
      torso.add(sp);
    }
  }
  // 頭：深色光滑面罩 + 兩條眼光 + 下巴尖
  const head = new THREE.Group();
  head.position.y = 15.5;
  torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 14), mask);
  skull.scale.set(0.95, 1.25, 1);
  head.add(skull);
  const chin = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 8), mask);
  chin.rotation.x = PI;
  chin.position.set(0, -2.8, -0.3);
  head.add(chin);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 0.3), eyeM);
    eye.position.set(s * 0.95, 0.4, -2.45);
    eye.rotation.z = s * -0.22;
    head.add(eye);
  }
  const brow = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.32, 6, 24, PI), gold);
  brow.position.set(0, 0.6, 0);
  brow.rotation.x = -PI / 2 + 0.1;
  head.add(brow);
  // 👑 七尖星芒皇冠（每支尖頂一粒星）
  const crown = new THREE.Group();
  crown.position.y = 2.6;
  head.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.4, 1, 14, 1, true), gold);
  crown.add(band);
  const crownStars = [];
  for (let i = 0; i < 7; i++) {
    const a = -PI / 2 + ((i - 3) / 3) * 1.1; // 扇形，向前同兩邊
    const len = i === 3 ? 7 : 5.2 - Math.abs(i - 3) * 0.6;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.42, len, 5), gold);
    const tilt = (i - 3) * 0.28;
    sp.position.set(Math.sin(tilt) * (len / 2), len / 2, Math.cos(a) * 0.6);
    sp.rotation.z = -tilt;
    crown.add(sp);
    const st = new THREE.Mesh(starShapeGeo(i === 3 ? 1.3 : 0.8, 0.3), starM);
    st.position.set(Math.sin(tilt) * (len + 0.6), Math.cos(tilt) * len + 0.6, 0);
    crown.add(st);
    crownStars.push(st);
  }
  // ⭕ 背後轉緊嘅星環光圈
  const halo = new THREE.Group();
  halo.position.set(0, 17, 4.5);
  torso.add(halo);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(9, 0.28, 6, 64), gold);
  halo.add(haloRing);
  const haloRing2 = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.12, 6, 64), goldD);
  halo.add(haloRing2);
  const haloGlowMat = new THREE.MeshBasicMaterial({ map: glowDot(), color: 0xffd27a, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const haloGlow = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), haloGlowMat);
  haloGlow.position.z = 0.5;
  halo.add(haloGlow);
  const haloStars = new THREE.Group();
  halo.add(haloStars);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const st = new THREE.Mesh(starShapeGeo(i % 3 === 0 ? 0.9 : 0.55, 0.2), i % 4 === 2 ? red : starM);
    st.position.set(Math.cos(a) * 9, Math.sin(a) * 9, -0.2);
    haloStars.add(st);
  }
  // ✨ 四塊金色光翼（背後扇開）
  const wingMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float t; uniform float k;
      void main() {
        float edge = smoothstep(0.5, 0.15, abs(vUv.x - 0.5));
        float tip = smoothstep(1.0, 0.6, vUv.y) * smoothstep(0.0, 0.1, vUv.y);
        float rays = 0.6 + 0.4 * sin(vUv.y * 40.0 - t * 3.0);
        vec3 c = mix(vec3(1.0, 0.75, 0.3), vec3(1.0, 0.95, 0.85), vUv.y);
        float a = edge * tip * rays * 0.55 * k;
        gl_FragColor = vec4(c * a, a);
      }`,
  });
  const wings = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const piv = new THREE.Group();
      piv.position.set(s * 2.5, 12, 3);
      torso.add(piv);
      const wg = new THREE.PlaneGeometry(5 - i, 26 - i * 6).translate(0, (26 - i * 6) / 2, 0);
      const w = new THREE.Mesh(wg, wingMat);
      w.rotation.z = -s * (0.75 + i * 0.55);
      piv.add(w);
      wings.push({ piv, s, i });
    }
  }
  // 手（袖 + 發光手）
  const arms = {};
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 6.4, 10, 0);
    torso.add(sh);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.8, 10, 10), sleeveM);
    up.position.y = -5;
    sh.add(up);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.35, 6, 18), gold);
    cuff.rotation.x = PI / 2;
    cuff.position.y = -9.6;
    sh.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), mask);
    hand.position.y = -11;
    sh.add(hand);
    sh.rotation.z = s * 0.35;
    arms[s] = { sh, hand };
  }
  // ⭐ 權杖（右手）
  const scepter = new THREE.Group();
  scepter.position.set(0, -11, 0);
  arms[1].sh.add(scepter);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 26, 8), gold);
  rod.position.y = 6;
  scepter.add(rod);
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.3, 6, 28), gold);
  topRing.position.y = 20.5;
  scepter.add(topRing);
  const topStar = new THREE.Mesh(starShapeGeo(2.0, 0.6), starM);
  topStar.position.y = 20.5;
  scepter.add(topStar);
  const flareMat = new THREE.MeshBasicMaterial({ map: glowDot(), color: 0xfff1c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), flareMat);
  flare.position.y = 20.5;
  scepter.add(flare);
  root.traverse((o) => {
    o.castShadow = o.receiveShadow = false;
    o.frustumCulled = false;
  });

  let castT = 99;
  let annT = 99;
  const tipW = new THREE.Vector3();
  return {
    root,
    tip() {
      topStar.updateWorldMatrix(true, false);
      return tipW.setFromMatrixPosition(topStar.matrixWorld);
    },
    cast() { castT = 0; },
    announce() { annT = 0; },
    update(dt, t, k) {
      castT += dt;
      annT += dt;
      const ann = annT < 4 ? Math.sin(Math.min(1, annT / 4) * PI) : 0;
      const cst = castT < 1.2 ? Math.sin((castT / 1.2) * PI) : 0;
      robeMat.uniforms.t.value = t;
      robeMat.uniforms.k.value = k;
      wingMat.uniforms.t.value = t;
      wingMat.uniforms.k.value = k * (1 + ann * 0.8);
      body.position.y = Math.sin(t * 0.4) * 1.2 + (1 - k) * -60; // 開始：由地平線下面升上嚟
      body.rotation.z = Math.sin(t * 0.25) * 0.03;
      halo.rotation.z = t * 0.12;
      haloStars.rotation.z = -t * 0.05;
      haloGlowMat.opacity = (0.35 + ann * 0.5 + Math.sin(t * 1.3) * 0.05) * k;
      auraMat.opacity = (0.28 + ann * 0.3 + cst * 0.15) * k;
      head.rotation.y = Math.sin(t * 0.3) * 0.12;
      head.rotation.x = 0.12 - ann * 0.15;
      for (const [i, s] of crownStars.entries()) s.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.12 + ann * 0.4);
      heart.rotation.z = t * 0.4;
      heart.scale.setScalar(1 + Math.sin(t * 1.6) * 0.06 + ann * 0.3 + cst * 0.2);
      for (const w of wings) w.piv.rotation.z = w.s * (Math.sin(t * 0.6 + w.i) * 0.06 - ann * 0.25);
      // 手：平時權杖斜斜揸住、左手微微擺；宣佈 = 雙手舉高；放星 = 權杖向前一揮
      arms[1].sh.rotation.z = 0.35 - ann * 1.7 + Math.sin(t * 0.5) * 0.04;
      arms[1].sh.rotation.x = -0.25 - cst * 0.9;
      arms[-1].sh.rotation.z = -0.35 + ann * 1.7 - Math.sin(t * 0.7) * 0.06;
      arms[-1].sh.rotation.x = -0.2 + Math.sin(t * 0.45) * 0.08;
      topStar.rotation.z = t * 0.8;
      flareMat.opacity = Math.max(cst, ann * 0.8) * k;
      flare.scale.setScalar(1 + cst * 0.8 + ann);
    },
  };
}

// ============================================================================================
export function createFestiveSky(scene, camera) {
  const root = new THREE.Group();
  root.name = 'festiveSky';
  root.visible = false;
  scene.add(root);
  const stars = starField();
  root.add(stars);
  const ribbons = [ribbon(0.4, 0xff3b5c, 0xffd54f), ribbon(2.7, 0x00e676, 0xfff3c4)];
  ribbons.forEach((r, i) => {
    r.rotation.y = i * 2.4 + 0.6;
    root.add(r);
  });
  const monarch = buildMonarch();
  root.add(monarch.root);

  // 💫 流星 + 跌落嘅星：同一套 InstancedMesh（長條光尾，對住鏡頭）
  const MAXS = 24;
  const sGeo = new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0); // 頭喺 y = 0，尾向 -y
  const sMat = new THREE.MeshBasicMaterial({ map: trailTexture(), color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const streaks = new THREE.InstancedMesh(sGeo, sMat, MAXS);
  streaks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 3), 3);
  streaks.frustumCulled = false;
  streaks.count = 0;
  scene.add(streaks); // 唔跟 root：跌落動物嘅星喺世界座標
  const heads = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowDot(), color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), MAXS);
  heads.frustumCulled = false;
  heads.count = 0;
  scene.add(heads);
  const flying = []; // { a: Vector3, b: Vector3, t, dur, w, len, onHit, sky }
  let skyT = 0;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const fz = new THREE.Vector3();
  const toCam = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();
  const basis = new THREE.Matrix4();

  let farK = 1; // 低畫質嘅 camera.far 細（最少 120 米）：成個天空按比例縮埋入去（睇落一樣大）
  function launchSkyStreak() {
    const c = camera.position;
    const a = Math.random() * TAU;
    const R = (160 + Math.random() * 60) * farK;
    const from = new THREE.Vector3(c.x + Math.cos(a) * R, c.y + (70 + Math.random() * 50) * farK, c.z + Math.sin(a) * R);
    const b2 = a + (Math.random() < 0.5 ? 1 : -1) * (0.4 + Math.random() * 0.5);
    const to = new THREE.Vector3(c.x + Math.cos(b2) * R, from.y - (30 + Math.random() * 30) * farK, c.z + Math.sin(b2) * R);
    flying.push({ a: from, b: to, t: 0, dur: 0.9 + Math.random() * 0.7, w: 0.9 * farK, len: 28 * farK, sky: true, color: Math.random() < 0.25 ? 0xff8a80 : Math.random() < 0.3 ? 0xb9f6ca : 0xfff3c4 });
  }

  const api = {
    root,
    monarch,
    get flying() { return flying; },
    // 一粒星由 from 跌落 to（世界座標），到咗叫 onHit()
    drop(from, to, onHit, dur = 1.7) {
      if (flying.length >= MAXS) {
        onHit?.();
        return;
      }
      flying.push({ a: from.clone(), b: to.clone(), t: 0, dur, w: 2.2, len: 22, onHit, color: 0xffe9a8 });
    },
    announce: () => monarch.announce(),
    cast: () => monarch.cast(),
    monarchTip: () => monarch.tip(),
    update(dt, time, k, { inside = false } = {}) {
      root.visible = k > 0.01 && !inside;
      if (root.visible) {
        const c = camera.position;
        farK = Math.min(1, (camera.far * 0.85) / 320);
        root.position.set(c.x, 0, c.z);
        stars.position.y = c.y;
        stars.scale.setScalar(farK);
        for (const r of ribbons) {
          r.scale.setScalar(Math.min(1, (camera.far * 0.85) / 200));
        }
        stars.material.uniforms.t.value = time;
        stars.material.uniforms.k.value = k;
        stars.material.uniforms.px.value = Math.min(2, window.devicePixelRatio || 1);
        for (const r of ribbons) {
          r.material.uniforms.t.value = time;
          r.material.uniforms.k.value = k;
        }
        // 👑 Monarch：喺北邊天上（-z），面向鏡頭
        const mk = Math.min(1, (camera.far * 0.8) / (MONARCH_DIST + 20));
        monarch.root.scale.setScalar(mk * MONARCH_SCALE);
        monarch.root.position.set(0, c.y + MONARCH_UP * mk, -MONARCH_DIST * mk);
        monarch.root.rotation.y = 0;
        monarch.update(dt, time, k);
        // 流星
        skyT -= dt;
        if (skyT <= 0 && k > 0.5) {
          skyT = 0.5 + Math.random() * 1.2;
          launchSkyStreak();
        }
      }
      // 飛緊嘅星（天空收埋都照計：跌落動物嘅要撞到先算）
      let n = 0;
      camera.getWorldPosition(toCam);
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        f.t += dt;
        const u = Math.min(1, f.t / f.dur);
        const e = f.sky ? u : u * u; // 跌落動物：越跌越快
        v.lerpVectors(f.a, f.b, e);
        if (u >= 1) {
          flying.splice(i, 1);
          f.onHit?.();
          continue;
        }
        if ((f.sky && !root.visible) || n >= MAXS) continue;
        // 光尾：y 軸 = 前進方向（尾喺 -y），x 軸 = 對住鏡頭嘅側邊
        dir.subVectors(f.b, f.a).normalize(); // 前進方向：頭向前，尾（-y）拖喺後面
        side.subVectors(toCam, v).cross(dir).normalize();
        fz.crossVectors(side, dir);
        basis.makeBasis(side, dir, fz);
        q.setFromRotationMatrix(basis);
        const fade = f.sky ? Math.sin(u * PI) : 1;
        m4.compose(v, q, sc.set(f.w, f.len * (f.sky ? 1 : 0.4 + u * 0.8), 1));
        streaks.setMatrixAt(n, m4);
        streaks.setColorAt(n, col.set(f.color).multiplyScalar(fade * (f.sky ? k : 1.3)));
        q.copy(camera.quaternion);
        m4.compose(v, q, sc.setScalar(f.w * (f.sky ? 2.2 : 3.2)));
        heads.setMatrixAt(n, m4);
        n++;
      }
      streaks.count = heads.count = n;
      streaks.instanceMatrix.needsUpdate = true;
      if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true;
      heads.instanceMatrix.needsUpdate = true;
    },
    applySky(sceneRef, skyU, k) {
      if (k < 0.001 || !root.visible) return;
      sceneRef.background.lerp(SKY_LOW, k * 0.75);
      sceneRef.fog.color.copy(sceneRef.background);
      skyU.bottom.value.copy(sceneRef.background);
      skyU.top.value.lerp(SKY_TOP, k * 0.94);
    },
  };
  return api;
}
