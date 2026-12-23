// 🦇🧊 v14 models (our own blocky designs): cave bats, the Hollow Bat swarm, polar animals
// Same helpers as monsterModels.js: part(parent, w, h, d, mat, x, y, z, rx, ry, rz), pivot, texMat, flat, glow, makeApi.
import * as THREE from 'three';
import { texMat, flat, glow, part, pivot, limb, eyeMaterial, stepper, makeApi } from './monsterModels.js';

const MAT = {
  batFur: () => texMat('v14batFur', ['#3a2e2a', '#33282a', '#41332e'], (g) => { g.fillStyle = '#251c1a'; g.fillRect(0, 12, 16, 4); }),
  batWing: () => flat('v14batWing', '#2a201f', { side: THREE.DoubleSide }),
  hollow: () => texMat('v14hollow', ['#14121a', '#191621', '#100e15'], (g, w, h, r) => { g.fillStyle = '#2a2436'; for (let i = 0; i < 5; i++) g.fillRect(r() * 14 | 0, r() * 14 | 0, 2, 1); }),
  hollowWing: () => flat('v14hollowWing', '#0c0b10', { side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
  bear: () => texMat('v14bear', ['#eef1f4', '#e4e8ec', '#f6f8fa', '#dfe4ea']),
  bearNose: () => flat('v14bearNose', '#20242a'),
  fox: () => texMat('v14fox', ['#f2f4f6', '#e8ecf0', '#fafbfc']),
  foxTip: () => flat('v14foxTip', '#9aa6b4'),
  peng: () => texMat('v14peng', ['#1d2230', '#222838', '#191d2a']),
  pengBelly: () => flat('v14pengBelly', '#f4f2ea'),
  pengBeak: () => flat('v14pengBeak', '#f0a020'),
  eye: () => flat('animalEye', '#141010'),
};

// 🦇 Cave Bat (harmless, just flutters around in dark caves)
function caveBat() {
  const g = new THREE.Group();
  const fur = MAT.batFur(), wing = MAT.batWing();
  const eyeMat = eyeMaterial('#ffcf6a');
  const body = pivot(g, 0, 0, 0);
  part(body, 0.14, 0.16, 0.18, fur, 0, 0, 0);
  part(body, 0.12, 0.11, 0.1, fur, 0, 0.06, 0.1);
  for (const s of [-1, 1]) part(body, 0.03, 0.06, 0.02, fur, s * 0.04, 0.14, 0.1);
  const eyes = [part(body, 0.025, 0.02, 0.01, eyeMat, -0.03, 0.08, 0.155), part(body, 0.025, 0.02, 0.01, eyeMat, 0.03, 0.08, 0.155)];
  const wings = [-1, 1].map((s) => { const p = pivot(body, s * 0.07, 0.02, 0); part(p, 0.24, 0.01, 0.16, wing, s * 0.12, 0, -0.02); part(p, 0.12, 0.01, 0.1, wing, s * 0.28, 0, -0.04); return p; });
  return makeApi(g, 0.25, 0.15, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, f = Math.sin(t * 28);
    wings[0].rotation.z = f * 0.9; wings[1].rotation.z = -f * 0.9;
    body.position.y = Math.sin(t * 6) * 0.04;
  });
}

// 🦇 Hollow Bat: a black, eyeless-looking bat with pinprick white eyes that hunts in swarms
function hollowBat() {
  const g = new THREE.Group();
  const fur = MAT.hollow(), wing = MAT.hollowWing();
  const eyeMat = eyeMaterial('#ffffff');
  const body = pivot(g, 0, 0.6, 0);
  part(body, 0.24, 0.26, 0.3, fur, 0, 0, 0);
  const head = pivot(body, 0, 0.12, 0.16);
  part(head, 0.22, 0.2, 0.18, fur, 0, 0, 0.02);
  for (const s of [-1, 1]) part(head, 0.05, 0.16, 0.03, fur, s * 0.07, 0.16, 0, 0, 0, -s * 0.25); // long ears
  part(head, 0.14, 0.05, 0.04, flat('v14hollowMouth', '#3a0d14'), 0, -0.06, 0.11); // open mouth
  for (const s of [-1, 1]) part(head, 0.015, 0.04, 0.015, flat('v14fang', '#e8e2d8'), s * 0.04, -0.08, 0.125);
  const eyes = [part(head, 0.03, 0.03, 0.01, eyeMat, -0.05, 0.03, 0.115), part(head, 0.03, 0.03, 0.01, eyeMat, 0.05, 0.03, 0.115)];
  const wings = [-1, 1].map((s) => { const p = pivot(body, s * 0.12, 0.04, 0); part(p, 0.4, 0.015, 0.28, wing, s * 0.2, 0, -0.04); part(p, 0.22, 0.015, 0.2, wing, s * 0.48, 0, -0.1); for (let k = 0; k < 3; k++) part(p, 0.015, 0.015, 0.22, fur, s * (0.1 + k * 0.16), 0.01, -0.06); return p; });
  const api = makeApi(g, 0.9, 0.3, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0, f = Math.sin(t * 22);
    wings[0].rotation.z = f * 1.0; wings[1].rotation.z = -f * 1.0;
    body.position.y = 0.6 + Math.sin(t * 5) * 0.08;
    const a = s.attack || 0;
    head.rotation.x = a > 0 ? -Math.sin(a * Math.PI) * 0.6 : 0;
  });
  api.head = head;
  return api;
}

// 🐻‍❄️ Frostpaw Bear (friendly: big, slow, wanders the snow)
function frostbear() {
  const g = new THREE.Group();
  const fur = MAT.bear(), nose = MAT.bearNose(), eye = MAT.eye();
  const body = pivot(g, 0, 0, 0);
  part(body, 0.8, 0.75, 1.4, fur, 0, 0.95, 0);
  part(body, 0.7, 0.2, 0.6, fur, 0, 1.38, -0.2); // shoulder hump
  const head = pivot(body, 0, 1.05, 0.75);
  part(head, 0.5, 0.45, 0.45, fur, 0, 0, 0.1);
  part(head, 0.28, 0.22, 0.22, fur, 0, -0.08, 0.4);
  part(head, 0.12, 0.08, 0.04, nose, 0, -0.02, 0.52);
  for (const s of [-1, 1]) { part(head, 0.12, 0.1, 0.06, fur, s * 0.2, 0.26, 0.02); part(head, 0.06, 0.06, 0.02, eye, s * 0.13, 0.08, 0.33); }
  part(body, 0.16, 0.14, 0.1, fur, 0, 1.05, -0.74); // tail
  const legs = [[-0.26, 0.48], [0.26, 0.48], [-0.26, -0.48], [0.26, -0.48]].map(([x, z]) => limb(body, x, 0.62, z, 0.26, 0.62, 0.3, fur));
  const step = stepper(3);
  const eyeMat = eyeMaterial('#141010');
  return makeApi(g, 1.6, 0.7, [], eyeMat, (dt, s) => {
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.6; legs[3].rotation.x = sw * 0.6; legs[1].rotation.x = -sw * 0.6; legs[2].rotation.x = -sw * 0.6;
    head.rotation.y = Math.sin((s.time || 0) * 0.5) * 0.2;
  });
}

// 🦊 Frostfox (friendly, quick, fluffy tail)
function snowfox() {
  const g = new THREE.Group();
  const fur = MAT.fox(), tip = MAT.foxTip(), eye = MAT.eye();
  const body = pivot(g, 0, 0, 0);
  part(body, 0.32, 0.3, 0.62, fur, 0, 0.45, 0);
  const head = pivot(body, 0, 0.56, 0.34);
  part(head, 0.3, 0.26, 0.26, fur, 0, 0, 0.04);
  part(head, 0.14, 0.12, 0.16, fur, 0, -0.05, 0.22);
  part(head, 0.05, 0.05, 0.03, MAT.bearNose(), 0, -0.02, 0.31);
  for (const s of [-1, 1]) { part(head, 0.08, 0.14, 0.04, fur, s * 0.1, 0.18, -0.02); part(head, 0.05, 0.08, 0.02, tip, s * 0.1, 0.22, -0.0); part(head, 0.04, 0.04, 0.02, eye, s * 0.08, 0.04, 0.17); }
  const tail = pivot(body, 0, 0.5, -0.3);
  part(tail, 0.18, 0.18, 0.46, fur, 0, 0, -0.22, 0.4);
  part(tail, 0.14, 0.14, 0.12, tip, 0, -0.1, -0.44, 0.4);
  const legs = [[-0.1, 0.2], [0.1, 0.2], [-0.1, -0.2], [0.1, -0.2]].map(([x, z]) => limb(body, x, 0.32, z, 0.1, 0.32, 0.1, fur));
  const step = stepper(6);
  return makeApi(g, 0.75, 0.3, [], eyeMaterial('#141010'), (dt, s) => {
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.8; legs[3].rotation.x = sw * 0.8; legs[1].rotation.x = -sw * 0.8; legs[2].rotation.x = -sw * 0.8;
    tail.rotation.y = Math.sin((s.time || 0) * 3) * 0.3;
  });
}

// 🐧 Waddlebird (friendly: waddles side to side, flaps its little wings)
function waddler() {
  const g = new THREE.Group();
  const dark = MAT.peng(), belly = MAT.pengBelly(), beak = MAT.pengBeak(), eye = MAT.eye();
  const body = pivot(g, 0, 0.12, 0);
  part(body, 0.4, 0.6, 0.34, dark, 0, 0.32, 0);
  part(body, 0.3, 0.48, 0.04, belly, 0, 0.28, 0.17);
  const head = pivot(body, 0, 0.68, 0.02);
  part(head, 0.3, 0.26, 0.28, dark, 0, 0.04, 0);
  part(head, 0.2, 0.12, 0.04, belly, 0, 0.0, 0.14);
  part(head, 0.08, 0.05, 0.12, beak, 0, 0.0, 0.2);
  for (const s of [-1, 1]) part(head, 0.04, 0.04, 0.02, eye, s * 0.08, 0.08, 0.145);
  const wings = [-1, 1].map((s) => { const p = pivot(body, s * 0.21, 0.55, 0); part(p, 0.05, 0.4, 0.2, dark, 0, -0.2, 0); return p; });
  const feet = [-1, 1].map((s) => part(g, 0.12, 0.05, 0.16, beak, s * 0.1, 0.03, 0.04));
  const step = stepper(5);
  return makeApi(g, 0.95, 0.25, [], eyeMaterial('#141010'), (dt, s) => {
    const { sw, amt } = step(dt, s.speed || 0);
    body.rotation.z = sw * 0.25;
    feet[0].position.z = 0.04 + sw * 0.08; feet[1].position.z = 0.04 - sw * 0.08;
    const flap = amt > 0.2 ? Math.abs(Math.sin((s.time || 0) * 9)) * 0.6 : 0;
    wings[0].rotation.z = -flap; wings[1].rotation.z = flap;
  });
}

// ───────── 🔥 v14b The Cinderdeep ─────────
const CM = {
  rod: () => glow('v14rod', '#ffb040'), rodDark: () => flat('v14rodDark', '#7a3a10'),
  core: () => glow('v14core', '#ffe08a'), coreShell: () => texMat('v14coreShell', ['#3a2a24', '#2e221e', '#463026'], (g, w, h, r) => { g.fillStyle = '#ff7a2a'; for (let i = 0; i < 6; i++) g.fillRect(r() * 14 | 0, r() * 14 | 0, 2, 1); }),
  ash: () => texMat('v14ash', ['#4a4644', '#3e3a38', '#55504c', '#36322f'], (g, w, h, r) => { g.fillStyle = '#ff5a1a'; for (let i = 0; i < 5; i++) g.fillRect(r() * 15 | 0, r() * 15 | 0, 1, 2); g.fillStyle = '#ffb060'; for (let i = 0; i < 2; i++) g.fillRect(r() * 15 | 0, r() * 15 | 0, 1, 1); }),
  coal: () => flat('v14coal', '#1e1a1a'),
  magma: () => texMat('v14magma', ['#5a1e10', '#4a180c', '#6a2614'], (g, w, h, r) => { g.fillStyle = '#ff7a1a'; for (let i = 0; i < 4; i++) { const x = r() * 12 | 0, y = r() * 12 | 0; g.fillRect(x, y, 4, 1); g.fillRect(x + 2, y, 1, 3); } }),
  magmaCore: () => glow('v14magmaCore', '#ff8a2a'),
  jelly: () => new THREE.MeshBasicMaterial({ color: '#ff7a4a', transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false }),
  jellyIn: () => glow('v14jellyIn', '#ffd080'),
  tear: () => glow('v14tear', '#ff4a2a'),
  hog: () => texMat('v14hog', ['#3a2a26', '#30221f', '#44322c'], (g, w, h, r) => { g.fillStyle = '#ff6a1a'; for (let i = 0; i < 5; i++) { const x = r() * 14 | 0, y = r() * 14 | 0; g.fillRect(x, y, 3, 1); g.fillRect(x + 1, y + 1, 1, 2); } }),
  tusk: () => flat('v14tusk', '#e8d8b8'), horn: () => flat('v14horn', '#2a2422'),
};
// 🔥 Cinder Wraith: a hot stone core with a ring of glowing rods spinning around it, and a ghostly face
function cinderWraith() {
  const g = new THREE.Group();
  const eyeMat = eyeMaterial('#fff2b0');
  const root = pivot(g, 0, 1.0, 0);
  const core = pivot(root, 0, 0.4, 0);
  part(core, 0.5, 0.5, 0.5, CM.coreShell(), 0, 0, 0);
  part(core, 0.3, 0.3, 0.52, CM.core(), 0, 0, 0);
  const eyes = [part(core, 0.1, 0.06, 0.02, eyeMat, -0.11, 0.08, 0.26), part(core, 0.1, 0.06, 0.02, eyeMat, 0.11, 0.08, 0.26)];
  part(core, 0.18, 0.05, 0.02, flat('v14mouth', '#1a0a06'), 0, -0.1, 0.26);
  const rings = [0, 1, 2].map((k) => { const r = pivot(root, 0, -0.1 + k * 0.4, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + k * 0.5; part(r, 0.1, 0.55, 0.1, i % 2 ? CM.rod() : CM.rodDark(), Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55); } return r; });
  const api = makeApi(g, 2.0, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    rings.forEach((r, k) => { r.rotation.y = t * (1.6 + k * 0.5) * (k % 2 ? -1 : 1); });
    root.position.y = 1.0 + Math.sin(t * 2.2) * 0.12;
    const a = s.attack || 0; core.scale.setScalar(1 + Math.sin(a * Math.PI) * 0.25);
  });
  api.head = core;
  return api;
}
// 🪨 Ash Brute: a hulking lump of ash with glowing coal eyes and huge fists
function ashBrute() {
  const g = new THREE.Group();
  const ash = CM.ash(), coal = CM.coal();
  const eyeMat = eyeMaterial('#ff6a1a');
  const root = pivot(g, 0, 0, 0);
  const legs = [-1, 1].map((s) => limb(root, s * 0.32, 0.8, 0, 0.42, 0.8, 0.45, ash));
  const body = pivot(root, 0, 0.8, 0);
  part(body, 1.2, 1.0, 0.8, ash, 0, 0.5, 0);
  part(body, 1.4, 0.4, 0.9, ash, 0, 1.05, -0.05); // big shoulders
  const head = pivot(body, 0, 1.2, 0.2);
  part(head, 0.55, 0.45, 0.5, ash, 0, 0.12, 0.05);
  const eyes = [part(head, 0.1, 0.06, 0.02, eyeMat, -0.13, 0.17, 0.31), part(head, 0.1, 0.06, 0.02, eyeMat, 0.13, 0.17, 0.31)];
  for (let i = 0; i < 5; i++) part(body, 0.16, 0.16, 0.16, coal, -0.4 + i * 0.2, 1.3 + (i % 2) * 0.08, -0.25 + (i % 3) * 0.05); // coals on its back
  const arms = [-1, 1].map((s) => { const p = pivot(body, s * 0.75, 1.0, 0); part(p, 0.35, 0.9, 0.38, ash, 0, -0.45, 0); part(p, 0.48, 0.42, 0.48, ash, 0, -1.0, 0.05); return p; });
  const step = stepper(2.6);
  const api = makeApi(g, 2.5, 0.8, eyes, eyeMat, (dt, s) => {
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.5; legs[1].rotation.x = -sw * 0.5;
    arms[0].rotation.x = -sw * 0.4; arms[1].rotation.x = sw * 0.4;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x = -k * 2.2; arms[1].rotation.x = -k * 2.2; body.rotation.x = k * 0.2; } else body.rotation.x = 0;
  });
  api.head = head;
  return api;
}
// 🟧 Magma Hopper: a cube of cooling magma with a glowing core that squashes and stretches as it bounces
function magmaHopper() {
  const g = new THREE.Group();
  const eyeMat = eyeMaterial('#ffe08a');
  const root = pivot(g, 0, 0, 0);
  const body = pivot(root, 0, 0.45, 0);
  part(body, 0.9, 0.9, 0.9, CM.magma(), 0, 0, 0);
  part(body, 0.5, 0.5, 0.5, CM.magmaCore(), 0, 0, 0);
  const eyes = [part(body, 0.14, 0.1, 0.02, eyeMat, -0.2, 0.15, 0.46), part(body, 0.14, 0.1, 0.02, eyeMat, 0.2, 0.15, 0.46)];
  part(body, 0.4, 0.06, 0.02, flat('v14mouth', '#1a0a06'), 0, -0.12, 0.46);
  const api = makeApi(g, 0.95, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const hop = Math.abs(Math.sin(t * 3.2));
    const moving = (s.speed || 0) > 0.2 ? 1 : 0.3;
    body.position.y = 0.45 + hop * 0.6 * moving;
    const sq = 1 - (1 - hop) * 0.25 * moving;
    body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  });
  api.head = body;
  return api;
}
// 🪼 Weeper: a huge, sad, see-through fire jellyfish with dangling tentacles and burning tears
function weeper() {
  const g = new THREE.Group();
  const jelly = CM.jelly(), inner = CM.jellyIn();
  const eyeMat = eyeMaterial('#fff4d0');
  const root = pivot(g, 0, 2.6, 0);
  part(root, 2.0, 1.4, 2.0, jelly, 0, 0.4, 0);
  part(root, 1.4, 0.4, 1.4, jelly, 0, 1.25, 0);
  part(root, 0.9, 0.7, 0.9, inner, 0, 0.35, 0);
  const eyes = [part(root, 0.2, 0.08, 0.02, eyeMat, -0.4, 0.5, 1.01), part(root, 0.2, 0.08, 0.02, eyeMat, 0.4, 0.5, 1.01)];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) part(root, 0.07, 0.12, 0.02, CM.tear(), s * 0.4, 0.3 - k * 0.2, 1.01); // burning tears
  const tents = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = pivot(root, Math.cos(a) * 0.7, -0.3, Math.sin(a) * 0.7); part(p, 0.12, 1.4, 0.12, jelly, 0, -0.7, 0); part(p, 0.08, 0.6, 0.08, inner, 0, -1.6, 0); tents.push(p); }
  const api = makeApi(g, 3.6, 1.1, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    tents.forEach((p, i) => { p.rotation.x = Math.sin(t * 1.6 + i) * 0.25; p.rotation.z = Math.cos(t * 1.3 + i * 0.7) * 0.25; });
    const pulse = 1 + Math.sin(t * 2) * 0.05;
    root.scale.set(pulse, 2 - pulse, pulse);
    const a = s.attack || 0; root.rotation.x = -Math.sin(a * Math.PI) * 0.3;
  });
  api.head = root;
  return api;
}
// 🐗 Charhog: a rocky magma beast with glowing cracks, tusks and curled horns (neutral)
function charhog() {
  const g = new THREE.Group();
  const hide = CM.hog(), tusk = CM.tusk(), horn = CM.horn();
  const eyeMat = eyeMaterial('#ffb040');
  const body = pivot(g, 0, 0, 0);
  part(body, 0.85, 0.75, 1.3, hide, 0, 0.85, 0);
  for (let i = 0; i < 4; i++) part(body, 0.14, 0.24, 0.14, horn, 0, 1.3, 0.4 - i * 0.28, -0.3); // back spikes
  const head = pivot(body, 0, 0.9, 0.7);
  part(head, 0.6, 0.55, 0.5, hide, 0, 0, 0.15);
  part(head, 0.34, 0.26, 0.14, hide, 0, -0.1, 0.45);
  for (const s of [-1, 1]) { part(head, 0.06, 0.2, 0.06, tusk, s * 0.16, 0.0, 0.46, 0.4); part(head, 0.1, 0.3, 0.1, horn, s * 0.26, 0.32, 0.0, -0.5, 0, s * 0.6); }
  const eyes = [part(head, 0.07, 0.05, 0.02, eyeMat, -0.16, 0.1, 0.41), part(head, 0.07, 0.05, 0.02, eyeMat, 0.16, 0.1, 0.41)];
  const legs = [[-0.28, 0.42], [0.28, 0.42], [-0.28, -0.42], [0.28, -0.42]].map(([x, z]) => limb(body, x, 0.5, z, 0.22, 0.5, 0.24, hide));
  const step = stepper(4);
  const api = makeApi(g, 1.5, 0.6, eyes, eyeMat, (dt, s) => {
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.7; legs[3].rotation.x = sw * 0.7; legs[1].rotation.x = -sw * 0.7; legs[2].rotation.x = -sw * 0.7;
    const a = s.attack || 0; head.rotation.x = a > 0 ? Math.sin(a * Math.PI) * 0.6 : 0;
  });
  api.head = head;
  return api;
}

export const V14_MONSTER_BUILDERS = { hollowBat, cinderWraith, ashBrute, magmaHopper, weeper, charhog };
export const V14_ANIMAL_BUILDERS = { frostbear, snowfox, waddler };
export const buildCaveBat = caveBat;
