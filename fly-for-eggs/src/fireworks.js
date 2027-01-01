// 🎆 天上嘅煙花（🐉 Fly Event、🎇 Fireworks／🎆 2027 天氣、📢 Admin Abuse 大結局）
// 一個 Points（一個 draw call）裝晒所有煙花：先有一粒光升上去（0.6 秒），之後爆開、慢慢跌、柔和淡出（唔閃）
import * as THREE from 'three';

const MAX = 16; // 同時最多幾個
const N = 56; // 每個幾粒
const RISE = 0.6;
const LIFE = 2.2;
// 圓點貼圖（Points 預設係方格，用呢個變柔和圓點）
let dotTex = null;
export function softDot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}
// ✨ 閃粒 material：每粒自己顏色 + 透明度（attribute color、alpha）；普通混合 → 白天光天都睇到鮮色（additive 會變白）
const sparkMats = new Set();
const halfH = () => (innerHeight * Math.min(devicePixelRatio || 1, 2)) / 2;
export function sparkMaterial(size = 1) {
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: softDot() }, size: { value: size }, halfH: { value: halfH() } },
    vertexShader: `attribute vec3 color; attribute float alpha; varying vec3 vC; varying float vA; uniform float size; uniform float halfH;
      void main() { vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = alpha > 0.001 ? size * projectionMatrix[1][1] * halfH / max(0.1, -mv.z) : 0.0; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
      void main() { vec4 t = texture2D(map, gl_PointCoord); float a = t.a * vA; if (a < 0.02) discard; gl_FragColor = vec4(mix(vC, vec3(1.0), t.r * t.a * 0.35), a); }`,
    transparent: true,
    depthWrite: false,
  });
  sparkMats.add(m);
  const d = m.dispose.bind(m);
  m.dispose = () => {
    sparkMats.delete(m);
    d();
  };
  return m;
}
addEventListener('resize', () => sparkMats.forEach((m) => (m.uniforms.halfH.value = halfH())));
export const FW_PALETTE = [0xff5252, 0xffd740, 0x69f0ae, 0x40c4ff, 0xe040fb, 0xffffff, 0xff9100, 0xff80ab];

export function createFireworks(scene) {
  const pos = new Float32Array(MAX * N * 3);
  const col = new Float32Array(MAX * N * 3);
  const alp = new Float32Array(MAX * N);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('alpha', new THREE.BufferAttribute(alp, 1));
  const m = sparkMaterial(2.3);
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.visible = false;
  scene.add(pts);
  const dirs = Array.from({ length: N }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  const slots = Array.from({ length: MAX }, () => ({ on: false, t: 0, at: new THREE.Vector3(), c: new THREE.Color(), c2: new THREE.Color(), r: 10 }));
  const F = {
    pts,
    autoT: 0,
    // 喺 at 爆一個（color 冇就隨機）；r = 爆開幾大（米）
    burst(at, { color = null, r = 10, rise = true } = {}) {
      const s = slots.find((x) => !x.on) || slots.reduce((a, b) => (a.t > b.t ? a : b));
      s.on = true;
      s.t = rise ? -RISE : 0;
      s.at.copy(at);
      s.r = r;
      s.c.setHex(color ?? FW_PALETTE[Math.floor(Math.random() * FW_PALETTE.length)]);
      s.c2.setHex(FW_PALETTE[Math.floor(Math.random() * FW_PALETTE.length)]);
      return s;
    },
    // 每格：auto = { center, rate（每秒幾個）, spread, y0, y1 } 會自己喺附近放
    update(dt, auto = null) {
      if (auto && auto.rate > 0) {
        F.autoT -= dt;
        if (F.autoT <= 0) {
          F.autoT = (0.5 + Math.random()) / auto.rate;
          const a = Math.random() * Math.PI * 2;
          const d = (auto.near ?? 30) + Math.random() * (auto.spread ?? 60);
          F.burst(new THREE.Vector3(auto.center.x + Math.cos(a) * d, auto.center.y + (auto.y0 ?? 15) + Math.random() * ((auto.y1 ?? 45) - (auto.y0 ?? 15)), auto.center.z + Math.sin(a) * d), { r: 10 + Math.random() * 9 });
        }
      }
      let any = false;
      for (let k = 0; k < MAX; k++) {
        const s = slots[k];
        const base = k * N * 3;
        if (!s.on) {
          for (let i = 0; i < N; i++) alp[k * N + i] = 0;
          continue;
        }
        any = true;
        s.t += dt;
        if (s.t > LIFE) {
          s.on = false;
          for (let i = 0; i < N; i++) alp[k * N + i] = 0;
          continue;
        }
        if (s.t < 0) {
          // 升緊：得一粒光（其他藏埋）
          const p = 1 + s.t / RISE;
          for (let i = 0; i < N; i++) {
            const j = base + i * 3;
            if (i < 3) {
              pos[j] = s.at.x;
              pos[j + 1] = s.at.y - (1 - p) * 18 - i * 0.6;
              pos[j + 2] = s.at.z;
              col[j] = 1;
              col[j + 1] = 0.9;
              col[j + 2] = 0.6;
              alp[k * N + i] = 1 - i * 0.3;
            } else alp[k * N + i] = 0;
          }
          continue;
        }
        const p = s.t / LIFE;
        const ease = 1 - (1 - Math.min(1, p * 1.6)) ** 3;
        const rad = s.r * ease;
        const drop = 4 * p * p;
        const fade = (1 - p) ** 1.6;
        for (let i = 0; i < N; i++) {
          const j = base + i * 3;
          const d = dirs[i];
          pos[j] = s.at.x + d[0] * rad;
          pos[j + 1] = s.at.y + d[1] * rad - drop;
          pos[j + 2] = s.at.z + d[2] * rad;
          const c = i % 3 ? s.c : s.c2;
          col[j] = c.r;
          col[j + 1] = c.g;
          col[j + 2] = c.b;
          alp[k * N + i] = fade;
        }
      }
      pts.visible = any;
      if (any) {
        g.attributes.position.needsUpdate = true;
        g.attributes.color.needsUpdate = true;
        g.attributes.alpha.needsUpdate = true;
      }
    },
    clear() {
      for (const s of slots) s.on = false;
    },
  };
  return F;
}
