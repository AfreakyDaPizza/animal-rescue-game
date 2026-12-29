// 🧑‍🌾 Our own friendly Villager ("Settler"): wide-brim hat, scarf, patched coat and a little lantern.
import * as THREE from 'three';
import { PROFESSIONS } from './data/items.js';

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const R = (x, a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
const matsBy = {};
// v20: each village job has its own coat / trim / hat colours (PROFESSIONS in data/items.js)
function getMats(prof) {
  if (matsBy[prof || '']) return matsBy[prof || ''];
  const P = PROFESSIONS[prof] || { coat: '#4f6b4a', trim: '#c4502f', hat: '#8a6a3a' };
  const L = (map) => new THREE.MeshLambertMaterial({ map });
  const skin = '#c98f66';
  const face = tex(8, 8, (x) => { R(x, 0, 0, 8, 8, skin); R(x, 1, 3, 2, 1, '#fff'); R(x, 5, 3, 2, 1, '#fff'); R(x, 2, 3, 1, 1, '#2a5a3a'); R(x, 5, 3, 1, 1, '#2a5a3a'); R(x, 1, 5, 6, 3, '#e8e2d6'); R(x, 3, 5, 2, 1, '#a35a4a'); R(x, 0, 0, 8, 2, '#6b4a2f'); });
  const sideH = tex(8, 8, (x) => { R(x, 0, 0, 8, 8, skin); R(x, 0, 0, 8, 2, '#6b4a2f'); R(x, 0, 5, 3, 3, '#e8e2d6'); R(x, 3, 3, 1, 1, '#b07a55'); });
  const backH = tex(8, 8, (x) => { R(x, 0, 0, 8, 8, '#6b4a2f'); R(x, 0, 6, 8, 2, '#5a3d26'); });
  const coat = tex(8, 12, (x) => { R(x, 0, 0, 8, 12, P.coat); R(x, 0, 0, 8, 3, P.trim); R(x, 2, 3, 1, 9, '#3d5439'); R(x, 5, 6, 2, 2, '#7d6a4a'); R(x, 0, 8, 8, 1, '#3a2a1a'); R(x, 3, 8, 1, 1, '#d4a83a'); R(x, 0, 10, 8, 2, '#5a4a3a'); });
  const coatB = tex(8, 12, (x) => { R(x, 0, 0, 8, 12, P.coat); R(x, 0, 0, 8, 3, P.trim); R(x, 2, 5, 3, 3, '#7d6a4a'); R(x, 0, 8, 8, 1, '#3a2a1a'); R(x, 0, 10, 8, 2, '#5a4a3a'); });
  const plain = (c) => new THREE.MeshLambertMaterial({ color: c });
  const mats = {
    head: [L(sideH), L(sideH), plain('#6b4a2f'), plain(skin), L(face), L(backH)],
    body: [plain(P.coat), plain(P.coat), plain(P.trim), plain('#5a4a3a'), L(coat), L(coatB)],
    arm: plain(P.coat), hand: plain(skin), leg: plain('#5a4a3a'), boot: plain('#3a2a1a'),
    hat: plain(P.hat), band: plain('#3a2a1a'), lantern: plain('#2b2b2b'), glow: new THREE.MeshBasicMaterial({ color: 0xffd27a }),
  };
  matsBy[prof || ''] = mats;
  return mats;
}

export function buildVillager(prof) {
  const m = getMats(prof);
  const g = new THREE.Group();
  const box = (w, h, d, mat, x, y, z, parent = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); parent.add(o); return o; };
  const head = box(0.48, 0.48, 0.48, m.head, 0, 1.52, 0);
  /* hat parts are tagged so a worn helmet can hide them (v45 armourModels.js) */
  for (const o of [box(0.8, 0.05, 0.8, m.hat, 0, 0.26, 0, head), box(0.5, 0.2, 0.5, m.hat, 0, 0.36, 0, head), box(0.52, 0.06, 0.52, m.band, 0, 0.28, 0, head)]) o.userData.hat = true;
  box(0.5, 0.74, 0.3, m.body, 0, 0.95, 0);
  const limb = (x, y, mat, foot) => { const p = new THREE.Group(); p.position.set(x, y, 0); box(0.22, 0.62, 0.22, mat, 0, -0.29, 0, p); box(0.23, 0.12, 0.23, foot, 0, -0.56, 0, p); g.add(p); return p; };
  const armL = limb(-0.36, 1.3, m.arm, m.hand);
  const armR = limb(0.36, 1.3, m.arm, m.hand);
  const legL = limb(-0.12, 0.6, m.leg, m.boot);
  const legR = limb(0.12, 0.6, m.leg, m.boot);
  // lantern in the right hand
  const lan = new THREE.Group();
  lan.position.set(0, -0.68, 0.08);
  box(0.16, 0.2, 0.16, m.lantern, 0, -0.1, 0, lan);
  box(0.1, 0.12, 0.1, m.glow, 0, -0.1, 0, lan);
  armR.add(lan);
  let walk = 0;
  return {
    group: g, height: 1.9, radius: 0.35, armR, armL, legL, legR, lantern: lan, head,
    update(dt, s) {
      walk += dt * s.speed * 3;
      const a = Math.sin(walk) * Math.min(1, s.speed) * 0.6;
      legL.rotation.x = a; legR.rotation.x = -a;
      armL.rotation.x = -a * 0.7;
      armR.rotation.x = 0.25 + Math.sin(s.time * 2) * 0.05;
      head.rotation.y = Math.sin(s.time * 0.7) * 0.3;
      lan.rotation.x = -armR.rotation.x;
    },
  };
}
