// 🏗️ v49E the Structure Tool you hold: a dark blueprint tablet on a short grip, a glowing blueprint screen on both sides
// and a little see-through hologram house slowly turning above it (our own design). Built in the XY plane like the
// pixel items (about 0.5 tall, grip at the bottom), so it sits in the hand the same way.
import * as THREE from 'three';

let screenTex = null;
function blueprintTex() {
  if (screenTex) return screenTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 48;
  const g = c.getContext('2d');
  g.fillStyle = '#1d5fa3'; g.fillRect(0, 0, 64, 48);
  g.strokeStyle = 'rgba(160,215,255,0.35)'; g.lineWidth = 1;
  for (let x = 0.5; x < 64; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 48); g.stroke(); }
  for (let y = 0.5; y < 48; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
  g.strokeStyle = '#eaf8ff'; g.lineWidth = 2;
  g.strokeRect(20, 22, 24, 18); // a house plan
  g.beginPath(); g.moveTo(17, 23); g.lineTo(32, 9); g.lineTo(47, 23); g.stroke();
  g.strokeRect(29, 30, 6, 10);
  g.fillStyle = '#7ae8ff'; g.fillRect(4, 4, 8, 3); g.fillRect(4, 41, 12, 2); g.fillRect(50, 41, 10, 2);
  screenTex = new THREE.CanvasTexture(c);
  screenTex.magFilter = THREE.NearestFilter; screenTex.minFilter = THREE.NearestFilter; screenTex.generateMipmaps = false;
  screenTex.colorSpace = THREE.SRGBColorSpace;
  return screenTex;
}

export function buildStructureToolModel() {
  const g = new THREE.Group();
  const dark = new THREE.MeshLambertMaterial({ color: 0x1c2a44 });
  const trim = new THREE.MeshLambertMaterial({ color: 0x3a4a66 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x4ad8ff });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  // grip + a glowing ring
  box(0.075, 0.17, 0.075, trim, 0, -0.17, 0);
  box(0.09, 0.025, 0.09, glow, 0, -0.1, 0);
  box(0.06, 0.03, 0.06, dark, 0, -0.26, 0);
  // the tablet
  box(0.36, 0.27, 0.035, dark, 0, 0.03, 0);
  box(0.37, 0.02, 0.04, trim, 0, 0.17, 0);
  const scr = new THREE.MeshBasicMaterial({ map: blueprintTex() });
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.23), scr); p.position.set(0, 0.03, s * 0.0185); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
  for (const [x, y] of [[-0.17, 0.155], [0.17, 0.155], [-0.17, -0.095], [0.17, -0.095]]) box(0.03, 0.03, 0.045, glow, x, y, 0); // glowing corners
  // the hologram house above it (lines only, slowly turning; a calm glow, no flashing)
  const holo = new THREE.Group();
  const hm = new THREE.LineBasicMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.85 });
  const body = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.12, 0.08, 0.12)), hm);
  const roof = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ConeGeometry(0.1, 0.07, 4).rotateY(Math.PI / 4)), hm);
  roof.position.y = 0.075;
  holo.add(body, roof);
  holo.position.set(0, 0.26, 0);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.05, 0.08, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x4ad8ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.position.set(0, 0.205, 0);
  g.add(holo, beam);
  body.onBeforeRender = () => { holo.rotation.y = performance.now() * 0.0008; };
  return g;
}
