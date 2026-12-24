// 🦎 v19 Axolotl — our own cute blocky model, 4 colours (pink, gold, cyan, brown). Lives in Lush Cave pools.
//   buildAxolotl(color?) → { group, color, height, update(dt, { speed, time, swim }) }
import * as THREE from 'three';

export const AXOLOTL_COLORS = {
  pink: { body: '#f2a7c3', belly: '#f8cfdd', gill: '#e0507f', dark: '#c9708f' },
  gold: { body: '#f3c552', belly: '#f9e09a', gill: '#e0822a', dark: '#c99a32' },
  cyan: { body: '#86d8ea', belly: '#c4eef6', gill: '#3497c4', dark: '#5fb0c4' },
  brown: { body: '#8c6448', belly: '#b08a6a', gill: '#5a3828', dark: '#6a4a34' },
};
const mats = {};
const mat = (c) => (mats[c] ||= new THREE.MeshLambertMaterial({ color: c }));
const box = (w, h, d, c, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); parent.add(m); return m; };

export function buildAxolotl(color) {
  const names = Object.keys(AXOLOTL_COLORS);
  if (!AXOLOTL_COLORS[color]) color = names[Math.floor(Math.random() * names.length)];
  const C = AXOLOTL_COLORS[color];
  const group = new THREE.Group();
  const root = new THREE.Group(); root.position.y = 0.14; group.add(root);
  // body + belly
  box(0.26, 0.16, 0.42, C.body, 0, 0, 0, root);
  box(0.22, 0.03, 0.36, C.belly, 0, -0.08, 0, root);
  // head (a bit wider) with a happy face
  const head = new THREE.Group(); head.position.set(0, 0.02, 0.27); root.add(head);
  box(0.34, 0.2, 0.2, C.body, 0, 0, 0.02, head);
  box(0.3, 0.02, 0.03, C.dark, 0, -0.05, 0.125, head); // the smile
  for (const s of [-1, 1]) {
    box(0.045, 0.06, 0.02, '#1a1418', s * 0.11, 0.035, 0.125, head); // eyes
    box(0.018, 0.02, 0.01, '#ffffff', s * 0.11 + 0.01, 0.05, 0.137, head); // shine
    box(0.03, 0.02, 0.01, C.gill, s * 0.13, -0.02, 0.127, head); // rosy cheeks
    // three frilly gill stalks on each side
    for (let i = 0; i < 3; i++) {
      const g = box(0.03, 0.03, 0.16, C.gill, s * 0.19, 0.08 - i * 0.07, -0.04, head);
      g.rotation.y = s * (0.5 - i * 0.12); g.rotation.x = 0.3 - i * 0.3;
      box(0.05, 0.015, 0.05, C.gill, s * 0.03, 0, -0.07, g);
    }
  }
  // tail with a soft fin
  const tail = new THREE.Group(); tail.position.set(0, 0.01, -0.21); root.add(tail);
  box(0.12, 0.1, 0.3, C.body, 0, 0, -0.15, tail);
  box(0.02, 0.2, 0.34, C.dark, 0, 0.02, -0.18, tail);
  // little legs
  const legs = [];
  for (const [x, z] of [[-0.15, 0.13], [0.15, 0.13], [-0.15, -0.13], [0.15, -0.13]]) {
    const p = new THREE.Group(); p.position.set(x, -0.05, z); root.add(p);
    box(0.08, 0.04, 0.06, C.body, Math.sign(x) * 0.03, -0.03, 0, p);
    legs.push(p);
  }
  let ph = Math.random() * 6;
  return {
    group, color, height: 0.35,
    update(dt, s = {}) {
      ph += dt * (2 + (s.speed || 0) * 5);
      tail.rotation.y = Math.sin(ph) * (s.swim ? 0.6 : 0.25);
      head.rotation.y = -Math.sin(ph) * 0.12;
      root.rotation.z = s.swim ? Math.sin(ph * 0.5) * 0.08 : 0;
      root.position.y = 0.14 + (s.swim ? Math.sin(ph * 0.7) * 0.03 : 0);
      legs.forEach((l, i) => { l.rotation.y = (s.swim ? 0.9 : Math.sin(ph + i * 1.6) * 0.5) * (i % 2 ? -1 : 1); });
    },
  };
}
