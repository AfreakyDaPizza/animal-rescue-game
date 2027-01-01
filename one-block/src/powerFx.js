// ✨ v54c power effects kit for the class powers (classPowers.js / powersV54.js). Kid (Issue #41): "their powers ability
// is very ugly and it looks like a F tier class" → proper glowing 3D effects:
//   • glow particles: one pooled Points system (additive soft round sprites) + one for smoke (normal blending)
//   • rings / shockwaves (flat soft ring shader), sphere waves (fresnel shell), ground decals (scorch + glow)
//   • ribbons: camera-facing glowing strips (lightning bolts, claw slashes) with a white-hot core
//   • edge-glow material (glowing box edges, optional instancing) for the Spirit Wolf + ore outlines
//   • pooled flash PointLights (added once at start, so no shader recompiles mid-game)
//   • screen tint overlays (one soft fade per cast, never strobing)
// Everything that is timed goes through track() and is disposed when it ends. Raw GPU positions (particles) are kept
// relative to the floating render origin RO (origin.js) so effects don't wobble far out in the Wild World.
import * as THREE from 'three';
import { RO } from './origin.js';

const PVS = `attribute float aSize; attribute vec4 aCol; uniform float uScale; varying vec4 vC;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale / max(0.05, -mv.z), 0.0, 220.0); vC = aCol; }`;
const PFS = `varying vec4 vC; uniform float uSmoke;
void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;
  float a = mix(pow(1.0 - r, 1.7), smoothstep(1.0, 0.25, r) * 0.8, uSmoke);
  float core = pow(max(0.0, 1.0 - r * 2.4), 2.0) * (1.0 - uSmoke);
  gl_FragColor = vec4(vC.rgb + core * 0.7, vC.a * a); }`;

const RING_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FS = `uniform vec3 uColor; uniform float uA, uW; varying vec2 vUv;
void main(){ float r = length(vUv * 2.0 - 1.0); if (r > 1.0) discard;
  float d = (1.0 - r) / uW; float band = d < 0.0 ? 0.0 : (d < 1.0 ? pow(1.0 - d, 0.6) * pow(d * 4.0 < 1.0 ? d * 4.0 : 1.0, 0.8) : 0.0);
  float inner = smoothstep(1.0, 0.0, r) * 0.08;
  gl_FragColor = vec4(uColor * (1.0 + band * 0.9), (band + inner) * uA); }`;

const SPH_VS = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const SPH_FS = `uniform vec3 uColor; uniform float uA, uPow, uLines, uTime; varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(1.0 - abs(dot(vN, vV)), uPow);
  float lines = uLines > 0.0 ? 0.55 + 0.45 * smoothstep(0.7, 1.0, sin(gl_FragCoord.y * 0.35 + uTime * 6.0)) : 1.0;
  gl_FragColor = vec4(uColor * (1.0 + f), (f * 0.9 + 0.04) * uA * lines); }`;

const RIB_VS = `attribute float aSide; attribute float aAlong; varying float vS; varying float vL; void main(){ vS = aSide; vL = aAlong; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RIB_FS = `uniform vec3 uColor; uniform float uA, uCore, uTaper; varying float vS; varying float vL;
void main(){ float s = abs(vS); float a = pow(1.0 - s, 1.4); float hot = pow(1.0 - s, 7.0) * uCore;
  float tp = mix(1.0, smoothstep(0.0, 0.12, vL) * smoothstep(1.0, 0.75, vL), uTaper);
  gl_FragColor = vec4(mix(uColor, vec3(1.0), hot) * (1.0 + hot), a * uA * tp); }`;

const DECAL_FS = `uniform vec3 uColor, uGlow; uniform float uA, uG, uSeed; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float ang = atan(p.y, p.x); float rays = 0.75 + 0.25 * sin(ang * 9.0 + uSeed) * sin(ang * 5.0 - uSeed * 2.0);
  float dark = smoothstep(1.0, 0.2, r / rays) * 0.78;
  float cracks = smoothstep(0.93, 1.0, sin(ang * 23.0 + h(floor(p * 3.0)) * 6.0)) * smoothstep(1.0, 0.15, r);
  float glow = (smoothstep(0.4, 0.0, r) * 0.45 + cracks * 0.9) * uG;
  gl_FragColor = vec4(mix(uColor, uGlow * 1.5, clamp(glow, 0.0, 1.0)), max(dark * uA, glow * uA)); }`;

// glowing box edges (+ soft fill + fresnel): the Spirit Wolf body and the Pathfinder ore outlines
const EDGE_VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vC; uniform vec3 uColor;
void main(){ vUv = uv; vec4 lp = vec4(position, 1.0);
#ifdef USE_INSTANCING
  lp = instanceMatrix * lp; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
#else
  vN = normalize(normalMatrix * normal);
#endif
#ifdef USE_INSTANCING_COLOR
  vC = instanceColor;
#else
  vC = uColor;
#endif
  vec4 mv = modelViewMatrix * lp; vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const EDGE_FS = `uniform float uA, uFill, uEdge, uTime, uPulse; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vC;
void main(){ vec2 q = abs(vUv - 0.5) * 2.0; float e = max(q.x, q.y); float edge = smoothstep(1.0 - uEdge, 1.0, e);
  float f = pow(1.0 - abs(dot(vN, vV)), 2.0);
  float pulse = 1.0 + uPulse * 0.35 * sin(uTime * 3.0);
  float a = (uFill + edge * 0.95 + f * 0.35) * uA * pulse;
  gl_FragColor = vec4(vC * (0.7 + edge * 1.1 + f * 0.6), a); }`;

const UP = new THREE.Vector3(0, 1, 0);
const v2 = new THREE.Vector2();
const BEAM_FS = `uniform float uA, uTime; varying vec2 vUv; varying vec3 vC;
void main(){ float a = pow(1.0 - vUv.y, 2.2) * (0.6 + 0.4 * sin(vUv.y * 30.0 - uTime * 4.0)) * (1.0 - pow(abs(vUv.x - 0.5) * 2.0, 2.0)); gl_FragColor = vec4(vC * 1.4, a * uA); }`;
export function beamMaterial({ color = '#ffd76a', opacity = 0.7, depthTest = false } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: opacity }, uTime: { value: 0 } }, vertexShader: EDGE_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
}
export function edgeMaterial({ color = '#9fd8ff', fill = 0.12, edge = 0.16, pulse = 0, depthTest = true, opacity = 1 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: opacity }, uFill: { value: fill }, uEdge: { value: edge }, uTime: { value: 0 }, uPulse: { value: pulse } },
    vertexShader: EDGE_VS, fragmentShader: EDGE_FS, transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

function makeParticles(scene, max, smoke) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  const aP = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aC = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  const aS = new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aP); geo.setAttribute('aCol', aC); geo.setAttribute('aSize', aS);
  geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 600 }, uSmoke: { value: smoke ? 1 : 0 } }, vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.renderOrder = smoke ? 4 : 6;
  pts.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(v2); const fov = cam.isPerspectiveCamera && !cam.isArrayCamera ? cam.fov : 90; mat.uniforms.uScale.value = v2.y / (2 * Math.tan(fov * Math.PI / 360)); };
  scene.add(pts);
  /* per particle data (world positions in 64-bit, written relative to RO) */
  const P = new Float64Array(max * 3), V = new Float32Array(max * 3), L = new Float32Array(max * 2), S = new Float32Array(max * 2), C = new Float32Array(max * 4), G = new Float32Array(max * 3);
  let n = 0;
  const sys = {
    get count() { return n; },
    emit(x, y, z, vx, vy, vz, c, a, sz, life, grav = 0, drag = 0, grow = 1, swirl = 0) {
      let i = n;
      if (n >= max) i = Math.floor(Math.random() * max); else n++;
      P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
      V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz;
      L[i * 2] = life; L[i * 2 + 1] = life; S[i * 2] = sz; S[i * 2 + 1] = sz * grow;
      C[i * 4] = c.r; C[i * 4 + 1] = c.g; C[i * 4 + 2] = c.b; C[i * 4 + 3] = a;
      G[i * 3] = grav; G[i * 3 + 1] = drag; G[i * 3 + 2] = swirl;
    },
    update(dt) {
      for (let i = 0; i < n; i++) {
        L[i * 2] -= dt;
        if (L[i * 2] <= 0) { /* swap-remove */
          n--; if (i !== n) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = P[n * 3 + k]; V[i * 3 + k] = V[n * 3 + k]; G[i * 3 + k] = G[n * 3 + k]; } for (let k = 0; k < 2; k++) { L[i * 2 + k] = L[n * 2 + k]; S[i * 2 + k] = S[n * 2 + k]; } for (let k = 0; k < 4; k++) C[i * 4 + k] = C[n * 4 + k]; }
          i--; continue;
        }
        const drag = Math.max(0, 1 - G[i * 3 + 1] * dt), sw = G[i * 3 + 2];
        V[i * 3 + 1] -= G[i * 3] * dt;
        V[i * 3] *= drag; V[i * 3 + 1] *= drag; V[i * 3 + 2] *= drag;
        if (sw) { const vx = V[i * 3], vz = V[i * 3 + 2], c = Math.cos(sw * dt), s = Math.sin(sw * dt); V[i * 3] = vx * c - vz * s; V[i * 3 + 2] = vx * s + vz * c; }
        P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
      }
      for (let i = 0; i < n; i++) {
        const t = 1 - L[i * 2] / L[i * 2 + 1];
        pos[i * 3] = P[i * 3] - RO.x; pos[i * 3 + 1] = P[i * 3 + 1]; pos[i * 3 + 2] = P[i * 3 + 2] - RO.z;
        size[i] = S[i * 2] + (S[i * 2 + 1] - S[i * 2]) * t;
        col[i * 4] = C[i * 4]; col[i * 4 + 1] = C[i * 4 + 1]; col[i * 4 + 2] = C[i * 4 + 2];
        col[i * 4 + 3] = C[i * 4 + 3] * Math.min(1, t * 10) * Math.min(1, (1 - t) * 2.5);
      }
      pts.position.set(RO.x, 0, RO.z);
      geo.setDrawRange(0, n);
      if (n) { aP.needsUpdate = true; aC.needsUpdate = true; aS.needsUpdate = true; }
    },
    clear() { n = 0; geo.setDrawRange(0, 0); },
    dispose() { scene.remove(pts); geo.dispose(); mat.dispose(); },
  };
  return sys;
}

// ribbon geometry: a camera-facing strip through points (width in metres), relative to points[0]
function ribbonGeo(pts, width, eye) {
  /* one continuous strip (shared vertices, the side direction averaged at each joint) so there are no overlapping quads */
  const n = pts.length, o = pts[0];
  const pos = new Float32Array(n * 2 * 3), side = new Float32Array(n * 2), along = new Float32Array(n * 2), idx = [];
  const t = new THREE.Vector3(), view = new THREE.Vector3(), perp = new THREE.Vector3();
  let total = 0; const acc = [0];
  for (let i = 1; i < n; i++) { total += pts[i].distanceTo(pts[i - 1]); acc.push(total); }
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    t.subVectors(b, a); view.subVectors(eye, pts[i]);
    perp.crossVectors(t, view); if (perp.lengthSq() < 1e-8) perp.set(1, 0, 0); perp.normalize().multiplyScalar(width / 2);
    for (const s of [-1, 1]) { const j = i * 2 + (s > 0 ? 1 : 0); pos[j * 3] = pts[i].x - o.x + perp.x * s; pos[j * 3 + 1] = pts[i].y - o.y + perp.y * s; pos[j * 3 + 2] = pts[i].z - o.z + perp.z * s; side[j] = s; along[j] = acc[i] / (total || 1); }
    if (i < n - 1) { const j = i * 2; idx.push(j, j + 1, j + 3, j, j + 3, j + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); g.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
  g.setIndex(idx);
  return g;
}

// a jagged lightning path from a to b (midpoint displacement), returns Vector3[]
export function jagged(a, b, depth = 5, amp = 0.18) {
  let pts = [a.clone(), b.clone()];
  let disp = a.distanceTo(b) * amp;
  for (let k = 0; k < depth; k++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const m = pts[i].clone().lerp(pts[i + 1], 0.5);
      m.x += (Math.random() - 0.5) * disp; m.y += (Math.random() - 0.5) * disp * 0.4; m.z += (Math.random() - 0.5) * disp;
      next.push(m, pts[i + 1]);
    }
    pts = next; disp *= 0.55;
  }
  return pts;
}

export function createPowerFx(scene, { low = () => false } = {}) {
  const K = {};
  const glow = makeParticles(scene, 1600, false);
  const smoke = makeParticles(scene, 500, true);
  const col = new THREE.Color();
  const tracked = [];
  const ringGeo = new THREE.PlaneGeometry(2, 2); ringGeo.rotateX(-Math.PI / 2);
  const sphGeo = new THREE.SphereGeometry(1, 40, 20);
  ringGeo.userData.shared = sphGeo.userData.shared = true;
  K.ringGeo = ringGeo;
  /* pooled flash lights: added once (no shader recompile when an effect starts); start dark */
  const lights = [];
  for (let i = 0, nl = low() ? 1 : 2; i < nl; i++) { const l = new THREE.PointLight('#ffffff', 0, 20, 2); scene.add(l); lights.push({ l, on: false, t: 0, life: 0, peak: 0, follow: null }); /* always 'visible' (intensity 0 when idle): toggling visible would change the light count = recompile every shader */ }
  K.low = low;
  const rate = () => (low() ? 0.45 : 1);
  K.rate = rate;

  // ---- timed things ----
  K.track = (o) => { o.t = 0; tracked.push(o); return o; };
  function disposeObj(o) { if (!o) return; scene.remove(o); o.traverse?.((c) => { if (c.geometry && c.geometry !== ringGeo && c.geometry !== sphGeo && !c.geometry.userData.shared) c.geometry.dispose(); if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => m.dispose()); }); }
  K.disposeObj = disposeObj;

  // ---- particles ----
  K.emit = (p, v, color, a, size, life, grav = 0, drag = 0, grow = 1, swirl = 0, sys = glow) => { col.set(color); sys.emit(p.x, p.y, p.z, v.x, v.y, v.z, col, a, size, life, grav, drag, grow, swirl); };
  K.emitRaw = (x, y, z, vx, vy, vz, color, a, size, life, grav = 0, drag = 0, grow = 1, swirl = 0, isSmoke = false) => { col.set(color); (isSmoke ? smoke : glow).emit(x, y, z, vx, vy, vz, col, a, size, life, grav, drag, grow, swirl); };
  /* a burst: n particles, random directions (up = how much they prefer going up) */
  K.burst = (p, colors, n, speed, size, life, { grav = 0, drag = 1.5, up = 0.3, spread = 0, grow = 0.5, a = 1, smoke: sm = false, flat = false } = {}) => {
    n = Math.max(1, Math.round(n * rate()));
    for (let i = 0; i < n; i++) {
      const c = Array.isArray(colors) ? colors[(Math.random() * colors.length) | 0] : colors;
      let vx = Math.random() - 0.5, vy = flat ? 0 : Math.random() - 0.5 + up, vz = Math.random() - 0.5; const l = Math.hypot(vx, vy, vz) || 1; const s = speed * (0.35 + Math.random() * 0.75) / l;
      K.emitRaw(p.x + (Math.random() - 0.5) * spread, p.y + (Math.random() - 0.5) * spread * 0.5, p.z + (Math.random() - 0.5) * spread, vx * s, vy * s, vz * s, c, a, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), grav, drag, grow, 0, sm);
    }
  };
  /* a flat ring of particles flying outwards along the ground */
  K.ringBurst = (p, colors, n, speed, size, life, a = 1) => {
    n = Math.max(4, Math.round(n * rate()));
    for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2 + Math.random() * 0.2; const c = Array.isArray(colors) ? colors[i % colors.length] : colors; const s = speed * (0.85 + Math.random() * 0.3); K.emitRaw(p.x, p.y, p.z, Math.cos(an) * s, Math.random() * 0.6, Math.sin(an) * s, c, a, size, life, 0, 2.2, 0.6); }
  };

  // ---- flash light ----
  K.light = (p, color, peak, dist, life, follow = null) => {
    if (low() && lights[0].on) return null; /* low graphics: just one at a time */
    let L = lights.find((x) => !x.on) || lights.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
    L.l.color.set(color); L.l.distance = dist; L.l.position.copy(p); L.on = true; L.l.intensity = peak;
    L.t = 0; L.life = life; L.peak = peak; L.follow = follow;
    return L;
  };
  K.holdLight = (L, p, intensity) => { if (!L) return; L.on = true; L.l.position.copy(p); L.t = 0; L.life = Math.max(L.life, 0.2); L.peak = intensity; };

  // ---- ring / shockwave ----
  K.ring = (p, color, r0, r1, life, { width = 0.25, a = 1, y = 0.05, ease = 2.2, normal = null } = {}) => {
    const mat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: a }, uW: { value: width } }, vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = new THREE.Mesh(ringGeo, mat); m.position.copy(p); m.position.y += y; m.renderOrder = 5;
    if (normal) m.quaternion.setFromUnitVectors(UP, normal);
    scene.add(m);
    return K.track({ life, step(dt, o) { const k = o.t / life, e = 1 - Math.pow(1 - k, ease); m.scale.setScalar(Math.max(0.01, r0 + (r1 - r0) * e)); mat.uniforms.uA.value = a * (1 - k) * Math.min(1, k * 12); }, end() { disposeObj(m); } });
  };
  // ---- aura: a soft ring that follows something (getPos() → Vector3) and breathes gently ----
  K.aura = (getPos, color, r, life, { a = 0.8, width = 0.35 } = {}) => {
    const mat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: 0 }, uW: { value: width } }, vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = new THREE.Mesh(ringGeo, mat); m.renderOrder = 5; scene.add(m);
    return K.track({ life, mat, step(dt, o) { const p = getPos(); if (!p) { o.t = life; return; } m.position.set(p.x, p.y + 0.06, p.z); m.scale.setScalar(r * (1 + 0.06 * Math.sin(o.t * 3))); m.rotation.y += dt * 0.8; mat.uniforms.uA.value = a * Math.min(1, o.t * 4) * Math.min(1, (life - o.t) / 0.6); }, end() { disposeObj(m); } });
  };
  // ---- sphere wave (fresnel shell) ----
  K.sphere = (p, color, r0, r1, life, { a = 1, pow = 2.2, lines = 0, hold = 0 } = {}) => {
    const mat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: a }, uPow: { value: pow }, uLines: { value: lines }, uTime: { value: 0 } }, vertexShader: SPH_VS, fragmentShader: SPH_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = new THREE.Mesh(sphGeo, mat); m.position.copy(p); m.renderOrder = 5; scene.add(m);
    return K.track({ life, mesh: m, mat, step(dt, o) { const k = Math.min(1, o.t / (life - hold || life)), e = 1 - Math.pow(1 - k, 2.5); m.scale.setScalar(Math.max(0.01, r0 + (r1 - r0) * e)); mat.uniforms.uTime.value = o.t; mat.uniforms.uA.value = a * (hold ? Math.min(1, (life - o.t) / 0.6) : 1 - k) * Math.min(1, o.t * 10); }, end() { disposeObj(m); } });
  };
  // ---- ground decal (scorch + glowing cracks) ----
  K.decal = (p, r, { color = '#0a0806', glow: gc = '#ff8a2a', life = 8, glowFor = 2.5, a = 1 } = {}) => {
    const mat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uGlow: { value: new THREE.Color(gc) }, uA: { value: a }, uG: { value: 1 }, uSeed: { value: Math.random() * 10 } }, vertexShader: RING_VS, fragmentShader: DECAL_FS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const m = new THREE.Mesh(ringGeo, mat); m.position.copy(p); m.position.y += 0.03; m.scale.setScalar(r); m.rotation.y = Math.random() * 6; scene.add(m);
    return K.track({ life, step(dt, o) { mat.uniforms.uG.value = Math.max(0, 1 - o.t / glowFor); mat.uniforms.uA.value = a * Math.min(1, (life - o.t) / 2); }, end() { disposeObj(m); } });
  };
  // ---- ribbons (lightning / slashes) ----
  K.ribbon = (pts, eye, { color = '#aee0ff', width = 0.4, glowWidth = 2, life = 0.5, a = 1, core = 1, taper = 0, hold = 0.06 } = {}) => {
    const g = new THREE.Group(); g.position.copy(pts[0]);
    const mk = (w, c, alpha, coreK) => { const mat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(c) }, uA: { value: alpha }, uCore: { value: coreK }, uTaper: { value: taper } }, vertexShader: RIB_VS, fragmentShader: RIB_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); const m = new THREE.Mesh(ribbonGeo(pts, w, eye), mat); m.frustumCulled = false; m.renderOrder = 7; g.add(m); return mat; };
    const mats = [];
    if (glowWidth > 0) mats.push([mk(glowWidth, color, a * 0.45, 0), a * 0.45]);
    mats.push([mk(width, color, a, core), a]);
    scene.add(g);
    return K.track({ life, step(dt, o) { const k = o.t < hold ? 0 : (o.t - hold) / (life - hold); const f = Math.pow(Math.max(0, 1 - k), 1.6); for (const [m, a0] of mats) m.uniforms.uA.value = a0 * f; }, end() { disposeObj(g); } });
  };
  /* a whole lightning bolt with branches from `from` to `to` */
  K.bolt = (from, to, eye, { color = '#bfe3ff', width = 0.32, glowWidth = 2.4, life = 0.55, branches = 3, depth = 6, amp = 0.16 } = {}) => {
    const main = jagged(from, to, depth, amp);
    K.ribbon(main, eye, { color, width, glowWidth, life });
    const nb = Math.round(branches * (low() ? 0.5 : 1));
    for (let i = 0; i < nb; i++) {
      const at = main[Math.floor(main.length * (0.15 + Math.random() * 0.6))];
      const len = from.distanceTo(to) * (0.12 + Math.random() * 0.2);
      const dir = new THREE.Vector3(Math.random() - 0.5, -0.6 - Math.random() * 0.6, Math.random() - 0.5).normalize().multiplyScalar(len);
      K.ribbon(jagged(at, at.clone().add(dir), depth - 2, amp * 1.3), eye, { color, width: width * 0.5, glowWidth: glowWidth * 0.5, life: life * 0.8, taper: 1 });
    }
    return main;
  };

  // ---- screen overlays (one soft fade; hold = kept on while hold() is called every frame) ----
  const css = document.createElement('style');
  css.textContent = `.pwrTint{position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;mix-blend-mode:screen}.pwrTint.mul{mix-blend-mode:normal}`;
  document.head.appendChild(css);
  const tints = {};
  function tintEl(id, bg, normal) {
    let el = tints[id];
    if (!el) { el = tints[id] = document.createElement('div'); el.className = 'pwrTint' + (normal ? ' mul' : ''); document.body.appendChild(el); el._a = 0; el._peak = 0; el._t = 0; el._life = 0; el._hold = 0; }
    if (el._bg !== bg) { el.style.background = bg; el._bg = bg; }
    return el;
  }
  K.flashScreen = (color, peak = 0.35, life = 0.45, vignette = false) => {
    const bg = vignette ? `radial-gradient(ellipse at center, transparent 35%, ${color} 100%)` : color;
    const el = tintEl('flash' + (vignette ? 'v' : ''), bg, false);
    el._peak = Math.min(0.55, peak); el._t = 0; el._life = life;
  };
  K.holdScreen = (id, bg, a, normal = true) => { const el = tintEl(id, bg, normal); el._hold = Math.max(el._hold, a); };

  K.update = (dt, eye) => {
    glow.update(dt); smoke.update(dt);
    for (let i = tracked.length - 1; i >= 0; i--) {
      const o = tracked[i];
      o.t += dt;
      if (o.t >= o.life) { o.end?.(); tracked.splice(i, 1); continue; }
      try { o.step?.(dt, o, eye); } catch (e) { o.end?.(); tracked.splice(i, 1); }
    }
    for (const L of lights) {
      if (!L.on) continue;
      L.t += dt;
      if (L.t >= L.life) { L.l.intensity = 0; L.on = false; continue; }
      if (L.follow) L.l.position.copy(L.follow);
      L.l.intensity = L.peak * Math.pow(1 - L.t / L.life, 1.5);
    }
    for (const id in tints) {
      const el = tints[id];
      let a = el._hold;
      if (el._life > 0) { el._t += dt; const k = el._t / el._life; a = Math.max(a, k >= 1 ? 0 : el._peak * Math.pow(1 - k, 2)); if (k >= 1) el._life = 0; }
      el._a += (a - el._a) * Math.min(1, dt * (el._life > 0 ? 60 : 6));
      if (Math.abs(el._a - (el._shown || 0)) > 0.004) { el.style.opacity = el._a.toFixed(3); el._shown = el._a; }
      el._hold = 0;
    }
  };
  K.clear = () => {
    glow.clear(); smoke.clear();
    for (const o of tracked) o.end?.(); tracked.length = 0;
    for (const L of lights) { L.l.intensity = 0; L.on = false; L.t = L.life = 0; }
    for (const id in tints) { const el = tints[id]; el._a = el._hold = el._life = 0; el.style.opacity = 0; el._shown = 0; }
  };
  K.counts = () => ({ glow: glow.count, smoke: smoke.count, tracked: tracked.length });
  return K;
}
