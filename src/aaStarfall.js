// ⭐ STARFALL HEIGHTS 天空（Issue #38，12-13 Admin Abuse；小朋友：「the whole sky is stars」）
// 成個天變做深藍星空：好多好多粒星（一閃一閃，有大有細、金白藍）、斜斜一條銀河（淡紫藍雲 + 密密星）、
// 不停有流星劃過（白頭 + 金藍尾），身邊仲有金色星塵慢慢飄落嚟（「starfall」）
// aaWorld.js 用：const sky = createStarfallSky(scene, camera)；每格 sky.update(dt, time, k)（k = 0…1 幾大程度）
// 效能：星 + 銀河 = 1 個 Points（自己 shader）；雲 = 6 個 Sprite；流星 = 6 塊長方片；星塵 = 1 個 Points；k = 0 全部收埋

import * as THREE from 'three';

const TAU = Math.PI * 2;
const N_STARS = 2600;
const N_BAND = 1800;
const N_DUST = 160;
const SHOOTERS = 6;

function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 流星：橫向漸變（右邊 = 頭，白；左邊 = 尾，透明）+ 上下收窄
function streakTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const g = c.getContext('2d');
  const lg = g.createLinearGradient(0, 0, 256, 0);
  lg.addColorStop(0, 'rgba(90,140,255,0)');
  lg.addColorStop(0.55, 'rgba(255,214,120,0.45)');
  lg.addColorStop(0.92, 'rgba(255,255,255,1)');
  lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg;
  g.fillRect(0, 0, 256, 32);
  g.globalCompositeOperation = 'destination-in';
  const vg = g.createLinearGradient(0, 0, 0, 32);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.5, 'rgba(0,0,0,1)');
  vg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = vg;
  g.fillRect(0, 0, 256, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const STAR_VERT = `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
uniform float uTime;
uniform float uK;
uniform float uPix;
varying vec3 vCol;
varying float vA;
varying float vBig;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.6 + 0.4 * sin(uTime * (1.2 + fract(aPhase * 7.3) * 3.0) + aPhase * 40.0);
  gl_PointSize = aSize * uPix * (0.75 + 0.35 * tw);
  vCol = aColor;
  vA = uK * (0.45 + 0.55 * tw);
  vBig = step(5.5, aSize);
}`;
const STAR_FRAG = `
varying vec3 vCol;
varying float vA;
varying float vBig;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p);
  float core = smoothstep(0.5, 0.0, d);
  core = core * core;
  // 大星：十字閃光
  float cross = vBig * (smoothstep(0.06, 0.0, abs(p.x)) + smoothstep(0.06, 0.0, abs(p.y))) * smoothstep(0.5, 0.1, d) * 0.8;
  float a = (core + cross) * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vCol * (1.0 + cross), a);
}`;

export function createStarfallSky(scene, camera, ambience = null) {
  const dome = new THREE.Group();
  dome.visible = false;
  dome.renderOrder = -5;
  scene.add(dome);

  // ---- 星 + 銀河（同一個 Points）----
  const n = N_STARS + N_BAND;
  const pos = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const phase = new Float32Array(n);
  const col = new Float32Array(n * 3);
  const palette = [[1, 1, 1], [1, 0.9, 0.62], [0.72, 0.82, 1], [0.85, 0.75, 1], [1, 0.97, 0.85]];
  const v = new THREE.Vector3();
  // 銀河：一條斜斜嘅大圈（法線 bandN）
  const bandN = new THREE.Vector3(0.35, 0.55, 0.76).normalize();
  const bandU = new THREE.Vector3(1, 0, 0).cross(bandN).normalize();
  const bandV = bandN.clone().cross(bandU).normalize();
  for (let i = 0; i < n; i++) {
    if (i < N_STARS) {
      v.randomDirection();
      v.y = Math.abs(v.y) * 0.92 + 0.08 * Math.random() - 0.06; // 天空（地平線下面少少都有）
      v.normalize();
      const r = Math.random();
      size[i] = r < 0.02 ? 6 + Math.random() * 3 : r < 0.14 ? 3.4 + Math.random() * 1.6 : 1.6 + Math.random() * 1.8;
    } else {
      const a = Math.random() * TAU;
      const spread = (Math.random() + Math.random() + Math.random() - 1.5) * 0.16; // 中間密、兩邊疏
      v.copy(bandU).multiplyScalar(Math.cos(a)).addScaledVector(bandV, Math.sin(a)).addScaledVector(bandN, spread).normalize();
      if (v.y < -0.05) v.y = -v.y;
      size[i] = 1.2 + Math.random() * 1.8;
    }
    pos.set([v.x, v.y, v.z], i * 3);
    phase[i] = Math.random();
    const c = i >= N_STARS && Math.random() < 0.5 ? [0.75, 0.7, 1] : palette[Math.floor(Math.random() * palette.length)];
    col.set(c, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const uni = { uTime: { value: 0 }, uK: { value: 0 }, uPix: { value: Math.min(2, window.devicePixelRatio || 1) } };
  const starMat = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const stars = new THREE.Points(geo, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -4;
  dome.add(stars);

  // ---- 銀河雲（淡紫藍光團，沿住條帶）----
  const cloudTex = glowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');
  const clouds = [];
  const cloudCols = [0x7c6cff, 0x5c9dff, 0xb07cff, 0x6fd3ff, 0x8a7dff, 0xff9ed8];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI + 0.3;
    const d = bandU.clone().multiplyScalar(Math.cos(a)).addScaledVector(bandV, Math.sin(a)).normalize();
    if (d.y < 0.05) d.y = 0.05 + Math.random() * 0.2;
    d.normalize();
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: cloudCols[i], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sp.position.copy(d).multiplyScalar(0.97);
    sp.scale.setScalar(0.6 + Math.random() * 0.35);
    sp.renderOrder = -5;
    sp.userData.base = 0.3 + Math.random() * 0.15;
    dome.add(sp);
    clouds.push(sp);
  }

  // ---- 流星 ----
  const streakTex = streakTexture();
  const streakGeo = new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0); // 頭喺原點（右邊），尾向左
  const shooters = [];
  for (let i = 0; i < SHOOTERS; i++) {
    const m = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    m.visible = false;
    m.renderOrder = -3;
    dome.add(m);
    shooters.push({ m, t: 0, life: 1, from: new THREE.Vector3(), to: new THREE.Vector3(), len: 0.2 });
  }
  let nextShot = 0.3;
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  function launch() {
    const s = shooters.find((x) => !x.m.visible);
    if (!s) return;
    const a = Math.random() * TAU;
    const el = 0.35 + Math.random() * 0.45; // 起點仰角
    s.from.set(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
    const a2 = a + (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.35);
    const el2 = el - 0.25 - Math.random() * 0.25;
    s.to.set(Math.cos(a2) * Math.cos(el2), Math.sin(el2), Math.sin(a2) * Math.cos(el2));
    s.t = 0;
    s.life = 0.7 + Math.random() * 0.7;
    s.len = 0.16 + Math.random() * 0.14;
    s.m.visible = true;
  }

  // ---- 金色星塵（跟住鏡頭，慢慢飄落）----
  const dPos = new Float32Array(N_DUST * 3);
  for (let i = 0; i < N_DUST; i++) dPos.set([(Math.random() - 0.5) * 60, Math.random() * 26, (Math.random() - 0.5) * 60], i * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffe9a8, size: 0.28, map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  dust.frustumCulled = false;
  dust.visible = false;
  scene.add(dust);

  return {
    update(dt, time, k) {
      const on = k > 0.01;
      // ☁️ 白雲收埋（唔好遮住星空）—— ambience.js 每格設顏色，唔設透明度
      if (ambience?.clouds) {
        ambience.clouds.mat.opacity = 0.94 * (1 - 0.92 * k);
        ambience.clouds.mesh.visible = k < 0.97;
      }
      dome.visible = on;
      dust.visible = on;
      if (!on) return;
      const c = camera.position;
      const R = Math.min(380, camera.far * 0.85);
      dome.position.copy(c);
      dome.scale.setScalar(R);
      dome.rotation.y = time * 0.004; // 成個星空好慢咁轉
      uni.uTime.value = time;
      uni.uK.value = k;
      for (const cl of clouds) cl.material.opacity = cl.userData.base * k * (0.85 + 0.15 * Math.sin(time * 0.4 + cl.id));
      // 流星
      nextShot -= dt;
      if (nextShot <= 0) {
        launch();
        if (Math.random() < 0.25) launch(); // 間中兩粒一齊
        nextShot = 0.35 + Math.random() * 1.1;
      }
      for (const s of shooters) {
        if (!s.m.visible) continue;
        s.t += dt / s.life;
        if (s.t >= 1) {
          s.m.visible = false;
          continue;
        }
        const head = tmp.copy(s.from).lerp(s.to, s.t).normalize().multiplyScalar(0.95);
        const dir = tmp2.copy(s.to).sub(s.from).normalize();
        s.m.position.copy(head);
        // 塊片面向中間（鏡頭），x 軸 = 飛嘅方向
        const z = head.clone().negate().normalize();
        const x = dir.clone().sub(z.clone().multiplyScalar(dir.dot(z))).normalize();
        const y = z.clone().cross(x);
        s.m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
        const grow = Math.min(1, s.t * 4);
        s.m.scale.set(s.len * grow, 0.012, 1);
        s.m.material.opacity = k * Math.sin(Math.min(1, s.t) * Math.PI) * 1.2;
      }
      // 星塵
      dust.position.set(c.x, c.y - 6, c.z);
      dust.material.opacity = 0.9 * k;
      const P = dustGeo.attributes.position.array;
      for (let i = 0; i < N_DUST; i++) {
        P[i * 3 + 1] -= dt * (0.7 + (i % 4) * 0.25);
        P[i * 3] += Math.sin(time * 0.8 + i) * dt * 0.3;
        if (P[i * 3 + 1] < 0) P[i * 3 + 1] += 26;
      }
      dustGeo.attributes.position.needsUpdate = true;
    },
  };
}

// 天空顏色：深藍星空（日頭都係），陽光變淡（好似夜晚但光啲）
const TOP = new THREE.Color(0x03061a);
const LOW = new THREE.Color(0x16235e);
const STARLIGHT = new THREE.Color(0xb8c8ff);
export function applyStarfallSky(k, scene, skyU, hemi, sun) {
  if (k <= 0.001) return;
  scene.background.lerp(LOW, k * 0.9);
  scene.fog.color.copy(scene.background);
  skyU.bottom.value.copy(scene.background);
  skyU.top.value.lerp(TOP, k * 0.95);
  if (skyU.sunAmt) skyU.sunAmt.value *= 1 - k;
  if (skyU.moonAmt) skyU.moonAmt.value *= 1 - k * 0.5;
  if (hemi) hemi.intensity *= 1 - 0.25 * k;
  if (sun) {
    sun.intensity *= 1 - 0.4 * k;
    sun.color.lerp(STARLIGHT, k * 0.6);
  }
}
