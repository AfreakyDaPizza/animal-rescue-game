// 🪄 v50 the Worldmender Wand you hold: a carved wooden handle with gold bands, a gold claw holding a glowing teal crystal,
// and a tiny grass block slowly circling the tip (our own design). Built in the XY plane like the pixel items
// (about 0.5 tall, grip at the bottom), so it sits in the hand the same way. A calm glow, no flashing.
import * as THREE from 'three';

export function buildWorldmenderModel() {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: 0x7a4f2a });
  const woodDark = new THREE.MeshLambertMaterial({ color: 0x5a3a1e });
  const gold = new THREE.MeshLambertMaterial({ color: 0xffc94a, emissive: 0x3a2800 });
  const crystal = new THREE.MeshBasicMaterial({ color: 0x3fe0b0 });
  const crystalHi = new THREE.MeshBasicMaterial({ color: 0xbfffe8, transparent: true, opacity: 0.75 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  // the handle (slightly thicker at the bottom) with gold bands
  box(0.06, 0.34, 0.06, wood, 0, -0.1, 0);
  box(0.075, 0.06, 0.075, woodDark, 0, -0.27, 0);
  for (const y of [-0.2, -0.02]) box(0.075, 0.022, 0.075, gold, 0, y, 0);
  // the gold claw
  box(0.09, 0.03, 0.09, gold, 0, 0.08, 0);
  for (const [x, z] of [[0.045, 0], [-0.045, 0], [0, 0.045], [0, -0.045]]) { const p = box(0.018, 0.09, 0.018, gold, x, 0.13, z); p.rotation.set(-z * 4, 0, x * 4); }
  // the crystal (two stacked octahedrons) + a soft inner core
  const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), crystal);
  c.scale.set(1, 1.6, 1); c.position.y = 0.19; g.add(c);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), crystalHi);
  core.position.set(0.015, 0.21, 0.04); g.add(core);
  // the little grass block circling the tip (shows what it does: puts blocks back)
  const orbit = new THREE.Group();
  orbit.position.y = 0.19;
  const blk = new THREE.Group();
  const dirt = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.045), new THREE.MeshLambertMaterial({ color: 0x7a5232 }));
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.014, 0.047), new THREE.MeshLambertMaterial({ color: 0x6fbf4a }));
  top.position.y = 0.024;
  blk.add(dirt, top); blk.position.x = 0.12;
  orbit.add(blk);
  g.add(orbit);
  c.onBeforeRender = () => { const t = performance.now() * 0.001; orbit.rotation.y = t * 1.2; blk.rotation.y = t * 2; blk.position.y = Math.sin(t * 1.5) * 0.02; };
  return g;
}
