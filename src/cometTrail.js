// ☄️✨ Starlight Comet Trail（Issue #41，小朋友 2027-01-01：「new wings new trail in rescue and fly」；1 月 9 號更新）
// Animal Rescue（Luck Trail）同 Fly for Eggs（飛嘅時候身後）共用 → 同 🐉 Celestial Dragon Wings 一對
//
// const C = createCometTrail(scene, { quality, life, width })
// C.update(dt, time, anchor, show, camPos)  // anchor = 身後條尾由邊度出（世界座標）；camPos = 鏡頭位置（條帶永遠面向鏡頭）
// C.setQuality(q)；C.dispose()
//
// 樣：彗星 —— 前面一粒會脈動嘅星光頭（光暈 + 四角星轉）；身後一條面向鏡頭嘅光帶（外層柔和彩色 + 內層白金光芯，
// shader：白金 → 天藍 → 紫 → 深藍，有流動嘅閃光同細星），再加一堆會飄、會閃、慢慢跌嘅星塵（世界座標，會留喺後面），
// 同兩粒圍住條尾打圈嘅細星。全部 ~5 個 draw call。

import * as THREE from 'three';
import { dustMaterial, softGlowTexture } from './celestialWings.js';

const N = 48; // 條帶最多幾多點

const RIBBON_VS = /* glsl */ `
  attribute float aT;
  attribute float aSide;
  attribute float aAlpha;
  varying float vT;
  varying float vSide;
  varying float vAlpha;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vT = aT;
    vSide = aSide;
    vAlpha = aAlpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const RIBBON_FS = /* glsl */ `
  uniform float uTime;
  uniform float uCore;
  uniform vec3 uHead;
  uniform vec3 uMid;
  uniform vec3 uTail;
  uniform vec3 uEnd;
  varying float vT;
  varying float vSide;
  varying float vAlpha;
  #include <common>
  #include <fog_pars_fragment>
  float h11(float p) { return fract(sin(p * 127.1) * 43758.5453); }
  void main() {
    float t = vT;
    vec3 col = t < 0.33 ? mix(uHead, uMid, t / 0.33) : t < 0.7 ? mix(uMid, uTail, (t - 0.33) / 0.37) : mix(uTail, uEnd, (t - 0.7) / 0.3);
    float across = abs(vSide);
    // 流動閃光
    float flow = 0.75 + 0.25 * sin(t * 26.0 - uTime * 9.0) + 0.15 * sin(t * 61.0 - uTime * 17.0);
    // 細星（一格格，閃下閃下）
    float cell = floor(t * 40.0 + uTime * 0.0);
    float r = h11(cell + floor(uTime * 3.0) * 0.37);
    float starX = h11(cell * 3.1) * 1.6 - 0.8;
    float star = step(0.82, r) * smoothstep(0.18, 0.0, abs(fract(t * 40.0) - 0.5) + abs(vSide - starX) * 0.35);
    float a;
    if (uCore > 0.5) {
      float core = 1.0 - smoothstep(0.0, 0.16, across);
      col = mix(col, vec3(1.0), 0.3 * (1.0 - t)) * 0.75;
      a = core * (1.0 - smoothstep(0.2, 0.8, t)) * flow * 0.7;
    } else {
      float soft = 1.0 - smoothstep(0.35, 1.0, across);
      a = soft * pow(1.0 - t, 0.9) * (0.75 + 0.25 * flow);
      col *= 0.7 + 0.2 * (1.0 - across);
      col += vec3(1.0, 0.95, 0.8) * star * 1.5;
      a = max(a, star * (1.0 - t));
    }
    gl_FragColor = vec4(col, clamp(a * vAlpha, 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export const COMET_COLORS = { head: 0xffd77a, mid: 0x4fd8ff, tail: 0x9b5cff, end: 0xff5cc8, dust: [0xfff4c8, 0x9ff3ff, 0xd9b3ff, 0xffd166, 0xffffff] };

function ribbonMaterial(core) {
  const C = COMET_COLORS;
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uCore: { value: core ? 1 : 0 },
      uHead: { value: new THREE.Color(C.head) }, uMid: { value: new THREE.Color(C.mid) }, uTail: { value: new THREE.Color(C.tail) }, uEnd: { value: new THREE.Color(C.end) },
    }]),
    vertexShader: RIBBON_VS,
    fragmentShader: RIBBON_FS,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: core ? THREE.AdditiveBlending : THREE.NormalBlending,
    fog: true,
  });
}

export function createCometTrail(scene, { quality = 3, life = 0.9, width = 0.55, spacing = 0.12 } = {}) {
  // ---- 光帶 ----
  const pos = new Float32Array(N * 2 * 3);
  const aT = new Float32Array(N * 2);
  const aSide = new Float32Array(N * 2);
  const aAlpha = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    aT[i * 2] = aT[i * 2 + 1] = i / (N - 1);
    aSide[i * 2] = -1;
    aSide[i * 2 + 1] = 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  geo.setAttribute('aSide', new THREE.BufferAttribute(aSide, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(aAlpha, 1));
  const idx = [];
  for (let i = 0; i < N - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geo.setIndex(idx);
  const outerMat = ribbonMaterial(false);
  const coreMat = ribbonMaterial(true);
  const outer = new THREE.Mesh(geo, outerMat);
  const core = new THREE.Mesh(geo, coreMat);
  for (const m of [outer, core]) {
    m.frustumCulled = false;
    m.visible = false;
    m.renderOrder = 4;
    scene.add(m);
  }
  core.renderOrder = 5;
  // ---- 彗星頭 ----
  const headGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softGlowTexture(), color: 0xbfe9ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  const headStar = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: 0xfff4c8, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (const s of [headGlow, headStar]) {
    s.visible = false;
    s.renderOrder = 6;
    scene.add(s);
  }
  // ---- 星塵（世界座標，留喺後面）----
  const DN = 90;
  const dgeo = new THREE.BufferGeometry();
  const dpos = new Float32Array(DN * 3);
  const dcol = new Float32Array(DN * 3);
  const dalpha = new Float32Array(DN);
  const dsize = new Float32Array(DN);
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dgeo.setAttribute('aColor', new THREE.BufferAttribute(dcol, 3));
  dgeo.setAttribute('aAlpha', new THREE.BufferAttribute(dalpha, 1));
  dgeo.setAttribute('aSize', new THREE.BufferAttribute(dsize, 1));
  const dust = new THREE.Points(dgeo, dustMaterial(110));
  dust.frustumCulled = false;
  dust.renderOrder = 6;
  scene.add(dust);
  const parts = Array.from({ length: DN }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1, tw: Math.random() * 10 }));
  let nextPart = 0;
  let emitAcc = 0;
  const c = new THREE.Color();

  const pts = [];
  const ages = [];
  const side = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const toCam = new THREE.Vector3();
  const C = {
    quality,
    meshes: [outer, core, headGlow, headStar, dust],
    setQuality(q) {
      C.quality = q;
    },
    update(dt, time, anchor, show, camPos) {
      outerMat.uniforms.uTime.value = coreMat.uniforms.uTime.value = time;
      const live = show && anchor;
      if (live) {
        const head = pts[0];
        if (!head || !pts[1] || pts[1].distanceToSquared(anchor) > spacing * spacing) {
          pts.unshift(anchor.clone());
          ages.unshift(time);
        } else {
          head.copy(anchor);
          ages[0] = time;
        }
      }
      while (pts.length > N || (pts.length > 1 && time - ages[pts.length - 1] > life)) {
        pts.pop();
        ages.pop();
      }
      if (!live && pts.length) {
        // 收埋：條尾慢慢縮返冇
        if (time - ages[0] > life) pts.length = ages.length = 0;
      }
      const n = pts.length;
      const vis = n > 2;
      outer.visible = core.visible = vis;
      // 頭：郁緊先亮（企定慢慢暗）
      const moving = n > 2 ? Math.min(1, pts[0].distanceTo(pts[Math.min(3, n - 1)]) / 0.5) : 0;
      headGlow.visible = headStar.visible = !!live;
      if (live) {
        const pulse = 1 + 0.15 * Math.sin(time * 8) + 0.08 * Math.sin(time * 21);
        headGlow.position.copy(anchor);
        headStar.position.copy(anchor);
        headGlow.scale.setScalar(width * 2.4 * pulse * (0.6 + 0.4 * moving));
        headStar.scale.setScalar(width * 1.5 * pulse * (0.55 + 0.45 * moving));
        headStar.material.rotation = time * 1.6;
        headGlow.material.opacity = 0.35 + 0.45 * moving;
        headStar.material.opacity = 0.55 + 0.45 * moving;
      }
      if (vis) {
        for (let i = 0; i < N; i++) {
          const p = pts[Math.min(i, n - 1)];
          const q = pts[Math.min(i + 1, n - 1)];
          const pr = pts[Math.max(0, Math.min(i - 1, n - 1))];
          dir.subVectors(pr, q);
          if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
          dir.normalize();
          toCam.subVectors(camPos || p, p);
          if (toCam.lengthSq() < 1e-6) toCam.set(0, 1, 0);
          side.crossVectors(dir, toCam).normalize();
          if (side.lengthSq() < 0.5) side.set(1, 0, 0);
          const t = Math.min(1, i / Math.max(1, n - 1)); // 0 = 頭、1 = 尾（跟住而家有幾多點）
          aT[i * 2] = aT[i * 2 + 1] = t;
          const w = width * (1 - t * 0.75) * (0.85 + 0.15 * Math.sin(time * 7 - i * 0.6));
          const wob = Math.sin(time * 5 - i * 0.45) * 0.05 * t;
          pos[i * 6] = p.x - side.x * w;
          pos[i * 6 + 1] = p.y - side.y * w + wob;
          pos[i * 6 + 2] = p.z - side.z * w;
          pos[i * 6 + 3] = p.x + side.x * w;
          pos[i * 6 + 4] = p.y + side.y * w + wob;
          pos[i * 6 + 5] = p.z + side.z * w;
          const a = i >= n ? 0 : Math.min(1, (life - (time - ages[i])) / (life * 0.35));
          aAlpha[i * 2] = aAlpha[i * 2 + 1] = Math.max(0, a);
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.aAlpha.needsUpdate = true;
        geo.attributes.aT.needsUpdate = true;
      }
      // 星塵：郁緊就由頭噴出嚟
      const rate = (C.quality <= 1 ? 22 : 60) * (live ? 0.25 + moving : 0);
      emitAcc += rate * dt;
      while (emitAcc >= 1 && live) {
        emitAcc -= 1;
        const P = parts[nextPart];
        nextPart = (nextPart + 1) % DN;
        const k = Math.random() * Math.min(0.4, n > 2 ? 0.4 : 0);
        const from = n > 3 ? pts[Math.floor(k * Math.min(n - 1, 10))] : anchor;
        const r = width * 0.7;
        P.x = from.x + (Math.random() - 0.5) * r;
        P.y = from.y + (Math.random() - 0.5) * r;
        P.z = from.z + (Math.random() - 0.5) * r;
        P.vx = (Math.random() - 0.5) * 0.8;
        P.vy = (Math.random() - 0.2) * 0.7;
        P.vz = (Math.random() - 0.5) * 0.8;
        P.age = 0;
        P.life = 0.8 + Math.random() * 0.9;
        P.size = 0.5 + Math.random() * 1.1;
        c.setHex(COMET_COLORS.dust[Math.floor(Math.random() * COMET_COLORS.dust.length)]);
        P.r = c.r;
        P.g = c.g;
        P.b = c.b;
      }
      if (!live) emitAcc = 0;
      let any = false;
      for (let i = 0; i < DN; i++) {
        const P = parts[i];
        P.age += dt;
        if (P.age >= P.life) {
          dalpha[i] = 0;
          continue;
        }
        any = true;
        P.vy -= 0.6 * dt; // 慢慢跌
        P.vx *= 1 - dt * 1.2;
        P.vz *= 1 - dt * 1.2;
        P.x += P.vx * dt;
        P.y += P.vy * dt;
        P.z += P.vz * dt;
        const k = P.age / P.life;
        dpos[i * 3] = P.x;
        dpos[i * 3 + 1] = P.y;
        dpos[i * 3 + 2] = P.z;
        dcol[i * 3] = P.r;
        dcol[i * 3 + 1] = P.g;
        dcol[i * 3 + 2] = P.b;
        dalpha[i] = Math.sin(Math.PI * Math.min(1, k * 1.4 + 0.1)) * (0.55 + 0.45 * Math.sin(time * 12 + P.tw));
        dsize[i] = P.size * (1 - k * 0.5);
      }
      dust.visible = any;
      if (any) {
        dgeo.attributes.position.needsUpdate = true;
        dgeo.attributes.aColor.needsUpdate = true;
        dgeo.attributes.aAlpha.needsUpdate = true;
        dgeo.attributes.aSize.needsUpdate = true;
      }
    },
    hide() {
      pts.length = ages.length = 0;
      outer.visible = core.visible = headGlow.visible = headStar.visible = false;
      for (const P of parts) P.age = 9;
      dust.visible = false;
    },
    dispose() {
      for (const m of C.meshes) m.removeFromParent();
      geo.dispose();
      dgeo.dispose();
      outerMat.dispose();
      coreMat.dispose();
      dust.material.dispose();
      headGlow.material.dispose();
      headStar.material.dispose();
    },
  };
  return C;
}

// 四角星貼圖（彗星頭）
let starTex = null;
function starTexture() {
  if (starTex) return starTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  x.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[6, 64], [64, 6]]) {
    const lg = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    lg.addColorStop(0, 'rgba(255,255,255,0.95)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = lg;
    x.beginPath();
    x.ellipse(64, 64, w, h, 0, 0, Math.PI * 2);
    x.fill();
  }
  starTex = new THREE.CanvasTexture(c);
  starTex.colorSpace = THREE.SRGBColorSpace;
  return starTex;
}
