// 😈 Krampus' Dimension 粒子（Issue #38）：一個 Points 包晒所有爆開嘅嘢（冰碎、火花、蒸氣、綠色檢查點）→ 1 個 draw call
// const fx = createBurstFx(scene, 360)
// fx.burst(x, y, z, { n, color: [r, g, b]（可以 > 1 = 發光）, speed, up, life, gravity, floor（地面高度，預設 0.05）})
// fx.update(dt)

import * as THREE from 'three';
import { dotTexture } from './kit.js';

export function createBurstFx(scene, N = 360, { size = 0.32 } = {}) {
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const P = Array.from({ length: N }, () => ({ life: 0, max: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, g: 0, r: 1, gg: 1, b: 1, floor: 0.05 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  let next = 0;
  let alive = 0;
  return {
    points: pts,
    burst(x, y, z, { n = 20, color = [1, 1, 1], speed = 4, up = 2, life = 0.9, gravity = 9, spread = 0.3, floor = null } = {}) {
      for (let i = 0; i < n; i++) {
        const p = P[next];
        next = (next + 1) % N;
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.35 + Math.random() * 0.65);
        p.x = x + (Math.random() - 0.5) * spread;
        p.y = y + (Math.random() - 0.5) * spread;
        p.z = z + (Math.random() - 0.5) * spread;
        p.vx = Math.cos(a) * s;
        p.vz = Math.sin(a) * s;
        p.vy = up * (0.4 + Math.random() * 0.9);
        p.g = gravity;
        p.floor = floor ?? 0.05; // 地面（Bunker Grounds 有山：傳入嗰度嘅地面高度）
        p.max = life * (0.6 + Math.random() * 0.6);
        p.life = p.max;
        p.r = color[0];
        p.gg = color[1];
        p.b = color[2];
      }
      alive = N;
    },
    update(dt) {
      if (!alive) return;
      let any = 0;
      for (let i = 0; i < N; i++) {
        const p = P[i];
        if (p.life <= 0) {
          pos[i * 3 + 1] = -999;
          continue;
        }
        any++;
        p.life -= dt;
        p.vy -= p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < p.floor && p.g > 0) {
          p.y = p.floor;
          p.vy *= -0.3;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }
        const k = Math.max(0, p.life / p.max);
        pos[i * 3] = p.x;
        pos[i * 3 + 1] = p.y;
        pos[i * 3 + 2] = p.z;
        col[i * 3] = p.r * k;
        col[i * 3 + 1] = p.gg * k;
        col[i * 3 + 2] = p.b * k;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      if (!any) alive = 0;
    },
  };
}

// ❄️ 落雪（跟住鏡頭，1 個 Points）
export function createSnowFx(scene, N = 1100, { color = 0xffffff, size = 0.14, area = 40, height = 24 } = {}) {
  const pos = new Float32Array(N * 3);
  const seed = Array.from({ length: N }, () => {
    let x = (Math.random() - 0.5) * area * 2;
    let z = (Math.random() - 0.5) * area * 2;
    // 貼住鏡頭嘅雪點會變成一大嚿：鏡頭附近 4 米唔放
    const d = Math.hypot(x, z);
    if (d < 4) {
      const a = Math.random() * Math.PI * 2;
      x = Math.cos(a) * (4 + Math.random() * 3);
      z = Math.sin(a) * (4 + Math.random() * 3);
    }
    return [x, Math.random() * height, z, 0.6 + Math.random() * 0.8, Math.random() * 6];
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, map: dotTexture(), transparent: true, opacity: 0.9, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  return {
    points: pts,
    update(time, cx, cy, cz) {
      for (let i = 0; i < N; i++) {
        const s = seed[i];
        let y = (s[1] - time * s[3] * 1.4) % height;
        if (y < 0) y += height;
        pos[i * 3] = cx + s[0] + Math.sin(time * 0.7 + s[4]) * 0.8;
        pos[i * 3 + 1] = cy + y - 4;
        pos[i * 3 + 2] = cz + s[2];
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
