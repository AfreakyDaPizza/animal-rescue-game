// ✨ Particles (one InstancedMesh), tracers, floating texts. Cheap on phones.
import * as THREE from 'three';
import { RO } from './origin.js';

const MAX = 700;
export function createFx(scene, camera) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: false, transparent: true, opacity: 1 });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  mesh.count = 0;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const parts = [];
  const rel = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), col = new THREE.Color();

  const tracers = [];
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.8, depthWrite: false });
  const tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 4, 1, true);
  tracerGeo.rotateX(Math.PI / 2);

  const flashLight = new THREE.PointLight(0xffc36b, 0, 12, 2);
  scene.add(flashLight);
  let flashT = 0;

  const fx = {
    burst(pos, color, n = 10, speed = 3, size = 0.08, life = 0.7, grav = 9, opts = {}) {
      for (let i = 0; i < n; i++) {
        if (parts.length >= MAX) parts.shift();
        const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * (opts.up ?? 0.8), Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
        parts.push({
          p: new THREE.Vector3(pos.x + (Math.random() - 0.5) * (opts.spread || 0), pos.y + Math.random() * (opts.spreadY || 0), pos.z + (Math.random() - 0.5) * (opts.spread || 0)),
          v, life, max: life, size: size * (0.6 + Math.random() * 0.8), grav,
          c: new THREE.Color(Array.isArray(color) ? color[Math.floor(Math.random() * color.length)] : color),
          rot: Math.random() * 6,
        });
      }
    },
    blockBreak(x, y, z, colors) { fx.burst(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), colors, 14, 3, 0.1, 0.8, 12, { spread: 0.8, spreadY: 0.5 }); },
    sparks(pos) { fx.burst(pos, ['#ffd27a', '#ffffff', '#ff9a3c'], 7, 4, 0.04, 0.3, 6); },
    dust(pos, colors) { fx.burst(pos, colors, 6, 1.5, 0.06, 0.5, 4); },
    // monsters crumble into dark ash that floats up (no gore)
    crumble(pos, height, eye = '#c8b8ff') {
      fx.burst(pos, ['#141018', '#221a2a', '#0b0a10', '#2e2638'], 40, 1.6, 0.16, 1.6, -1.2, { spread: 1, spreadY: height, up: 1 });
      fx.burst(pos.clone().setY(pos.y + height * 0.8), [eye], 6, 2, 0.06, 1.2, -2);
    },
    tracer(a, b) {
      const len = a.distanceTo(b);
      if (len < 0.5) return;
      const m = new THREE.Mesh(tracerGeo, tracerMat.clone());
      m.position.copy(a).lerp(b, 0.5);
      m.scale.set(1, 1, len);
      m.lookAt(b);
      scene.add(m);
      tracers.push({ m, life: 0.07 });
    },
    flash(pos, intensity = 6) { flashLight.position.copy(pos); flashLight.intensity = intensity; flashT = 0.05; },
    update(dt) {
      if (flashT > 0) { flashT -= dt; if (flashT <= 0) flashLight.intensity = 0; }
      for (let i = tracers.length - 1; i >= 0; i--) {
        const t = tracers[i];
        t.life -= dt;
        t.m.material.opacity = Math.max(0, t.life / 0.07) * 0.8;
        if (t.life <= 0) { scene.remove(t.m); t.m.material.dispose(); tracers.splice(i, 1); }
      }
      let n = 0;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.v.y -= p.grav * dt;
        p.p.addScaledVector(p.v, dt);
        p.rot += dt * 4;
      }
      for (const p of parts) {
        const k = Math.min(1, p.life / p.max * 1.5);
        s.setScalar(p.size * k);
        q.setFromAxisAngle(AX, p.rot);
        m4.compose(rel.set(p.p.x - RO.x, p.p.y, p.p.z - RO.z), q, s); // v19: relative to the render origin
        mesh.setMatrixAt(n, m4);
        mesh.setColorAt(n, p.c);
        n++;
      }
      mesh.count = n;
      mesh.position.set(RO.x, 0, RO.z);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    clear() { parts.length = 0; for (const t of tracers) scene.remove(t.m); tracers.length = 0; },
  };
  return fx;
}
const AX = new THREE.Vector3(0.3, 1, 0.2).normalize();

// Floating "+3 🪵" texts above things (HTML, projected)
export function createFloaters(camera) {
  const layer = document.createElement('div');
  layer.id = 'floaters';
  document.body.appendChild(layer);
  const list = [];
  const v = new THREE.Vector3();
  return {
    add(pos, text, color = '#fff', o = {}) {
      const el = document.createElement('div');
      el.className = o.big ? 'floater big' : 'floater'; /* v44: { big, life } for milestone messages */
      el.textContent = text;
      el.style.color = color;
      layer.appendChild(el);
      list.push({ el, p: pos.clone(), life: o.life || 1.2 });
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i];
        f.life -= dt;
        f.p.y += dt * 0.8;
        v.copy(f.p).project(camera);
        if (f.life <= 0 || v.z > 1) { f.el.remove(); list.splice(i, 1); continue; }
        f.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-50%)`;
        f.el.style.opacity = Math.min(1, f.life * 2);
      }
    },
  };
}
