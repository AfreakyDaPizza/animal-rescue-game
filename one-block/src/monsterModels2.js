// 👻 v11 monsters designed by the kid (our own blocky art, spooky but NO gore).
// Same API as monsterModels.js: { group, height, radius, eyes, head, setEyeColor, update(dt, s) }
//   s = { speed, attack (0..1), time, reveal, alert, frozen, sing (Parroted), burst (Stone-Lurker) }
import * as THREE from 'three';
import { texMat, flat, glow, fronted, part, pivot, eyeMaterial, stepper, makeApi, canvasTex, speckle, M, lerp } from './monsterModels.js';

const jerk = (v, n = 4) => Math.round(v * n) / n; // snap a smooth swing into jerky steps
const hash = (t) => { const x = Math.sin(t * 127.1) * 43758.5; return x - Math.floor(x); };

const T = {
  ashSkin: () => texMat('wwSkin', ['#b9b4ad', '#aea9a1', '#c3beb7', '#a39e96'], (g, w, h, r) => { g.fillStyle = '#8d8880'; for (let i = 0; i < 5; i++) g.fillRect(r() * w | 0, r() * h | 0, 1, 2); }),
  wwFace: () => M('wwFace', () => new THREE.MeshLambertMaterial({
    map: canvasTex('wwFace', 16, 16, (g, w, h, r) => {
      speckle(g, w, h, r, ['#d8d3cb', '#cfcac2', '#e0dbd3']);
      g.fillStyle = '#0a0a0c'; g.fillRect(3, 5, 4, 4); g.fillRect(9, 5, 4, 4); // big round dark eyes
      g.fillStyle = '#7c776f'; g.fillRect(2, 2, 1, 5); g.fillRect(13, 9, 1, 4); g.fillRect(7, 11, 1, 3); // cracks
      g.fillStyle = '#3a3634'; g.fillRect(5, 12, 6, 1); // thin mouth
    }),
  })),
  rag: () => texMat('wwRag', ['#2a2b30', '#24252a', '#303137', '#1e1f23'], (g, w, h, r) => { g.fillStyle = '#16171a'; for (let x = 0; x < w; x += 3) g.fillRect(x, h - 2 - (r() * 3 | 0), 1, 3); }),
  breath: () => texMat('bbSkin', ['#2b2a2e', '#323035', '#252428', '#38353b'], (g, w, h, r) => { g.fillStyle = '#4a4650'; for (let y = 2; y < h; y += 3) g.fillRect(2, y, 12, 1); }),
  breathFace: () => M('bbFace', () => new THREE.MeshLambertMaterial({
    map: canvasTex('bbFace', 16, 16, (g, w, h, r) => {
      speckle(g, w, h, r, ['#2b2a2e', '#323035', '#262529']);
      g.fillStyle = '#060608'; g.fillRect(3, 9, 10, 4); // wide dark open mouth (just a hole)
      g.fillStyle = '#4a4650'; g.fillRect(3, 8, 10, 1);
    }),
  })),
  gaunt: () => texMat('esSkin', ['#8f8a80', '#857f75', '#99948a', '#7b766c']),
  cowHide: () => texMat('esCow', ['#f1ede4', '#e9e5dc'], (g) => { g.fillStyle = '#2a2420'; g.fillRect(2, 2, 6, 5); g.fillRect(10, 8, 5, 6); g.fillStyle = '#5a4a3a'; for (let i = 0; i < 16; i += 2) g.fillRect(i, 0, 1, 1); g.fillRect(0, 15, 16, 1); }),
  woolHide: () => texMat('esWool', ['#e8e1cf', '#ddd5c1', '#f0eadb', '#d2c9b3'], (g) => { g.fillStyle = '#5a4a3a'; for (let i = 1; i < 16; i += 3) { g.fillRect(i, 7, 1, 1); g.fillRect(i + 1, 8, 1, 1); } }),
  pigHide: () => texMat('esPig', ['#e7a4a4', '#dc9a9a', '#efb0ae'], (g) => { g.fillStyle = '#5a3a3a'; for (let y = 1; y < 16; y += 3) { g.fillRect(0, y, 1, 1); g.fillRect(15, y + 1, 1, 1); } }),
  henHide: () => texMat('esHen', ['#f6f4ee', '#ecebe4', '#ffffff'], (g) => { g.fillStyle = '#c9c5bb'; for (let y = 2; y < 16; y += 4) g.fillRect(0, y, 16, 1); g.fillStyle = '#5a4a3a'; g.fillRect(7, 0, 1, 16); }),
  hood: () => M('esHood', () => new THREE.MeshLambertMaterial({
    map: canvasTex('esHood', 16, 16, (g, w, h, r) => {
      speckle(g, w, h, r, ['#f1ede4', '#e9e5dc']);
      g.fillStyle = '#2a2420'; g.fillRect(0, 0, 5, 4); g.fillRect(11, 12, 5, 4);
      g.fillStyle = '#1a1612'; g.fillRect(3, 6, 3, 3); g.fillRect(10, 6, 3, 3); // button eyes
      g.fillStyle = '#c9c1b0'; g.fillRect(4, 7, 1, 1); g.fillRect(11, 7, 1, 1);
      g.fillStyle = '#5a4a3a'; for (let x = 3; x < 13; x += 2) g.fillRect(x, 12, 1, 2); // stitched smile
      g.fillRect(3, 12, 10, 1);
    }),
  })),
  feather: () => texMat('paFeather', ['#4b4f57', '#444850', '#53575f', '#3d4148'], (g, w, h, r) => { g.fillStyle = '#2f3238'; for (let y = 1; y < h; y += 3) for (let x = (y % 2) * 2; x < w; x += 4) g.fillRect(x, y, 2, 1); }),
  beak: () => texMat('paBeak', ['#2a2622', '#332e29', '#221f1b']),
  sac: () => M('paSac', () => new THREE.MeshLambertMaterial({ color: '#7a6a8a', emissive: '#3a1a5a', emissiveIntensity: 0.4 })),
  bark: () => texMat('tsBark', ['#3c2c1f', '#33251a', '#463424', '#2b1f15'], (g, w, h, r) => { g.fillStyle = '#20170f'; for (let x = 1; x < w; x += 3 + (r() * 2 | 0)) g.fillRect(x, 0, 1, h); }),
  leaves: () => texMat('tsLeaves', ['#25401f', '#2e4d25', '#1e3519', '#365a2b'], (g, w, h, r) => { g.fillStyle = '#132510'; for (let i = 0; i < 12; i++) g.fillRect(r() * w | 0, r() * h | 0, 2, 1); }),
  knot: () => flat('tsKnot', '#120c08'),
  rock: () => texMat('slRock', ['#4c4b4e', '#434245', '#555457', '#3b3a3d'], (g, w, h, r) => { g.fillStyle = '#2c2b2e'; g.fillRect(0, 5, 16, 1); g.fillRect(6, 0, 1, 5); g.fillRect(11, 5, 1, 11); g.fillRect(0, 11, 11, 1); }),
  crack: () => glow('slCrack', '#ff7a2a'),
  statue: () => texMat('saStone', ['#9c9a94', '#a5a39d', '#928f89', '#aeaca6'], (g, w, h, r) => { g.fillStyle = '#6d6b66'; g.fillRect(3, 0, 1, 5); g.fillRect(4, 5, 1, 4); g.fillRect(3, 9, 1, 3); g.fillRect(12, 6, 1, 6); g.fillStyle = '#7f7d77'; for (let i = 0; i < 6; i++) g.fillRect(r() * w | 0, r() * h | 0, 1, 1); }),
  veil: () => texMat('saVeil', ['#c4c1b9', '#bbb8b0', '#cdcac2'], (g) => { g.fillStyle = '#a9a69e'; for (let x = 1; x < 16; x += 3) g.fillRect(x, 0, 1, 16); }),
  bristle: () => texMat('saBristle', ['#8a8780', '#7f7c75', '#949189']),
};

// 1 🪟 The Window Watcher — lanky, very long neck, cracked pale face with big dark eyes, grips the edges of things
function windowWatcher() {
  const g = new THREE.Group();
  const skin = T.ashSkin(), rag = T.rag();
  const face = fronted(skin, T.wwFace());
  const eyeMat = eyeMaterial('#f2f2f2');
  const root = pivot(g, 0, 0, 0);
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = pivot(root, side * 0.13, 1.05, 0);
    part(hip, 0.11, 0.6, 0.11, skin, 0, -0.28, 0);
    const knee = pivot(hip, 0, -0.55, 0);
    part(knee, 0.1, 0.55, 0.1, skin, 0, -0.26, 0);
    legs.push({ hip, knee });
  }
  const torso = pivot(root, 0, 1.05, 0);
  part(torso, 0.42, 0.7, 0.24, rag, 0, 0.35, 0);
  part(torso, 0.5, 0.12, 0.26, rag, 0, 0.72, 0);
  const neck = pivot(torso, 0, 0.75, 0);
  part(neck, 0.08, 0.55, 0.08, skin, 0, 0.27, 0);
  const head = pivot(neck, 0, 0.55, 0);
  part(head, 0.34, 0.4, 0.3, face, 0, 0.18, 0.02);
  const eyes = [part(head, 0.03, 0.03, 0.02, eyeMat, -0.075, 0.22, 0.175), part(head, 0.03, 0.03, 0.02, eyeMat, 0.075, 0.22, 0.175)];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.26, 0.7, 0);
    part(sh, 0.08, 0.75, 0.08, skin, 0, -0.36, 0);
    const el = pivot(sh, 0, -0.72, 0);
    part(el, 0.07, 0.7, 0.07, skin, 0, -0.34, 0);
    for (const f of [-0.035, 0, 0.035]) part(el, 0.02, 0.28, 0.02, skin, f, -0.8, 0.02);
    arms.push({ sh, el });
  }
  const step = stepper(3.4);
  const api = makeApi(g, 2.5, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw, amt } = step(dt, s.speed || 0);
    const j = jerk(sw, 3);
    legs[0].hip.rotation.x = j * 0.7; legs[1].hip.rotation.x = -j * 0.7;
    legs[0].knee.rotation.x = Math.max(0, -j) * 0.9; legs[1].knee.rotation.x = Math.max(0, j) * 0.9;
    torso.rotation.x = 0.15 + amt * 0.45; // leans forward and runs arms-out when charging
    arms[0].sh.rotation.x = -0.3 - amt * 1.1 + j * 0.3; arms[1].sh.rotation.x = -0.3 - amt * 1.1 - j * 0.3;
    arms[0].el.rotation.x = -0.4; arms[1].el.rotation.x = -0.4;
    neck.rotation.x = -0.2 - amt * 0.5;
    // peeking: long neck leans to one side
    neck.rotation.z = (1 - amt) * Math.sin(t * 0.4) * 0.5;
    head.rotation.z = (1 - amt) * -Math.sin(t * 0.4) * 0.6;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].sh.rotation.x -= k; arms[1].sh.rotation.x -= k; }
  });
  api.head = head;
  return api;
}

// 2 🫁 The Breath Behind — a hunched dark figure whose huge chest heaves with every breath
function breathBehind() {
  const g = new THREE.Group();
  const skin = T.breath();
  const face = fronted(skin, T.breathFace());
  const eyeMat = eyeMaterial('#9a8f7a', { transparent: true, opacity: 0.6 });
  const root = pivot(g, 0, 0, 0);
  const legs = [];
  for (const side of [-1, 1]) legs.push(pivot(root, side * 0.2, 0.8, 0));
  legs.forEach((l) => part(l, 0.18, 0.8, 0.2, skin, 0, -0.4, 0));
  const torso = pivot(root, 0, 0.8, 0);
  torso.rotation.x = 0.45;
  const chest = pivot(torso, 0, 0.55, 0);
  part(chest, 0.78, 0.9, 0.55, skin, 0, 0, 0);
  const head = pivot(torso, 0, 1.05, 0.25);
  part(head, 0.42, 0.42, 0.42, face, 0, 0.1, 0.05);
  const eyes = [part(head, 0.05, 0.03, 0.02, eyeMat, -0.1, 0.2, 0.265), part(head, 0.05, 0.03, 0.02, eyeMat, 0.1, 0.2, 0.265)];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.46, 0.9, 0);
    part(sh, 0.16, 1.2, 0.16, skin, 0, -0.58, 0);
    arms.push(sh);
  }
  const step = stepper(2.4);
  const api = makeApi(g, 2.1, 0.5, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.45; legs[1].rotation.x = -sw * 0.45;
    const br = Math.sin(t * 2.2); // slow, heavy breathing
    chest.scale.set(1 + br * 0.08, 1 + br * 0.05, 1 + br * 0.12);
    head.rotation.x = -0.4 - br * 0.12;
    arms[0].rotation.x = -0.2 + sw * 0.3; arms[1].rotation.x = -0.2 - sw * 0.3;
    arms[0].rotation.z = -0.15; arms[1].rotation.z = 0.15;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x -= k * 1.6; arms[1].rotation.x -= k * 1.6; }
  });
  api.head = head;
  return api;
}

// 3 🧵 The Echo-Skin — gaunt, wearing a patchwork costume of stitched animal hides (cartoony, no gore)
function echoSkin() {
  const g = new THREE.Group();
  const skin = T.gaunt(), cow = T.cowHide(), wool = T.woolHide(), pig = T.pigHide(), hen = T.henHide();
  const hood = fronted(cow, T.hood());
  const eyeMat = eyeMaterial('#ffd36a');
  const root = pivot(g, 0, 0, 0);
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = pivot(root, side * 0.15, 1.15, 0);
    part(hip, 0.12, 1.15, 0.12, skin, 0, -0.57, 0);
    part(hip, 0.2, 0.45, 0.2, side < 0 ? pig : wool, 0, -0.3, 0); // hide "trousers"
    legs.push(hip);
  }
  const torso = pivot(root, 0, 1.15, 0);
  part(torso, 0.48, 0.85, 0.28, skin, 0, 0.42, 0);
  part(torso, 0.56, 0.4, 0.34, cow, 0, 0.62, 0.01); // cow-hide poncho
  part(torso, 0.5, 0.35, 0.32, wool, 0.02, 0.22, 0.02, 0, 0, 0.06); // wool belly patch
  part(torso, 0.2, 0.22, 0.05, hen, -0.14, 0.45, 0.17, 0, 0, 0.2); // feather patch
  part(torso, 0.18, 0.2, 0.05, pig, 0.15, 0.25, 0.17, 0, 0, -0.15);
  const head = pivot(torso, 0, 0.9, 0.02);
  part(head, 0.38, 0.4, 0.36, hood, 0, 0.18, 0);
  part(head, 0.1, 0.14, 0.06, cow, -0.2, 0.42, 0, 0, 0, 0.5); // floppy cow ears
  part(head, 0.1, 0.14, 0.06, cow, 0.2, 0.42, 0, 0, 0, -0.5);
  const eyes = [part(head, 0.02, 0.02, 0.02, eyeMat, -0.1, 0.24, 0.185), part(head, 0.02, 0.02, 0.02, eyeMat, 0.1, 0.24, 0.185)];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.32, 0.8, 0);
    part(sh, 0.1, 0.8, 0.1, skin, 0, -0.38, 0);
    part(sh, 0.17, 0.35, 0.17, side < 0 ? hen : pig, 0, -0.15, 0); // hide sleeve
    const el = pivot(sh, 0, -0.76, 0);
    part(el, 0.09, 0.72, 0.09, skin, 0, -0.34, 0);
    part(el, 0.16, 0.16, 0.12, skin, 0, -0.74, 0.02);
    arms.push({ sh, el });
  }
  const step = stepper(2.8);
  const api = makeApi(g, 2.55, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw, amt } = step(dt, s.speed || 0);
    const j = jerk(sw, 3);
    legs[0].rotation.x = j * 0.6; legs[1].rotation.x = -j * 0.6;
    torso.rotation.z = j * 0.12; // lopsided, uneven gait
    torso.rotation.x = 0.1 + amt * 0.2;
    arms[0].sh.rotation.x = -j * 0.5; arms[1].sh.rotation.x = j * 0.5 - 0.3;
    arms[0].el.rotation.x = -0.5 - Math.max(0, j) * 0.6; arms[1].el.rotation.x = -0.2;
    head.rotation.z = 0.25 + Math.sin(t * 0.7) * 0.1; // tilted, like the costume doesn't fit
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].sh.rotation.x -= k * 1.8; arms[1].sh.rotation.x -= k * 1.8; }
  });
  api.head = head;
  return api;
}

// 4 🦜 The Parroted — lanky feathered thing with a long beak and a throat sac that swells when it copies a sound
function parroted() {
  const g = new THREE.Group();
  const fe = T.feather(), beak = T.beak(), sacM = T.sac();
  const eyeMat = eyeMaterial('#e8f0ff');
  const root = pivot(g, 0, 0, 0);
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = pivot(root, side * 0.13, 0.95, -0.05);
    part(hip, 0.07, 0.55, 0.07, beak, 0, -0.25, 0.08, -0.3);
    const knee = pivot(hip, 0, -0.5, 0.16);
    part(knee, 0.06, 0.5, 0.06, beak, 0, -0.22, -0.08, 0.35);
    part(knee, 0.16, 0.04, 0.2, beak, 0, -0.46, -0.04);
    legs.push({ hip, knee });
  }
  const torso = pivot(root, 0, 0.95, -0.05);
  torso.rotation.x = 0.4;
  part(torso, 0.42, 0.7, 0.36, fe, 0, 0.35, 0);
  const sac = part(torso, 0.26, 0.24, 0.2, sacM, 0, 0.55, 0.22);
  const neck = pivot(torso, 0, 0.72, 0.1);
  part(neck, 0.1, 0.4, 0.1, fe, 0, 0.18, 0);
  const head = pivot(neck, 0, 0.4, 0);
  part(head, 0.24, 0.24, 0.26, fe, 0, 0.08, 0);
  const jaw = pivot(head, 0, 0.02, 0.12);
  part(head, 0.08, 0.06, 0.42, beak, 0, 0.08, 0.32); // upper beak
  part(jaw, 0.07, 0.04, 0.36, beak, 0, -0.02, 0.18); // lower beak
  for (let i = 0; i < 3; i++) part(head, 0.03, 0.22 - i * 0.04, 0.03, fe, 0, 0.28, -0.06 - i * 0.06, -0.5 - i * 0.2); // crest
  const eyes = [part(head, 0.03, 0.03, 0.02, eyeMat, -0.125, 0.12, 0.05), part(head, 0.03, 0.03, 0.02, eyeMat, 0.125, 0.12, 0.05)];
  const wings = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.24, 0.62, 0);
    part(sh, 0.06, 0.8, 0.3, fe, 0, -0.38, -0.05);
    wings.push(sh);
  }
  const step = stepper(3.6);
  const api = makeApi(g, 2.0, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    const j = jerk(sw, 2);
    legs[0].hip.rotation.x = j * 0.6; legs[1].hip.rotation.x = -j * 0.6;
    neck.rotation.x = -0.3 + Math.abs(j) * 0.25; // head bobs like a bird
    const sing = s.sing || 0;
    sac.scale.setScalar(1 + sing * 0.8 * (0.7 + 0.3 * Math.sin(t * 30)));
    sacM.emissiveIntensity = 0.4 + sing * 1.4;
    jaw.rotation.x = sing * (0.3 + 0.2 * Math.sin(t * 25));
    head.rotation.z = Math.sin(t * 0.9) * 0.15 + (hash(Math.floor(t * 2)) > 0.85 ? 0.5 : 0); // bird-like head flicks
    wings[0].rotation.z = -0.1 - Math.abs(sw) * 0.2; wings[1].rotation.z = 0.1 + Math.abs(sw) * 0.2;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); neck.rotation.x -= k * 0.9; jaw.rotation.x = k * 0.7; }
  });
  api.head = head;
  return api;
}

// 5 🌲 Timber-Stalker — HUGE (5.5 m) bark giant with a leafy crown and a dark knot face, long branch arms
function timberStalker() {
  const g = new THREE.Group();
  const bark = T.bark(), leaves = T.leaves(), knot = T.knot();
  const eyeMat = eyeMaterial('#ffb02e');
  const root = pivot(g, 0, 0, 0);
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = pivot(root, side * 0.4, 2.4, 0);
    part(hip, 0.34, 1.3, 0.34, bark, 0, -0.62, 0);
    const knee = pivot(hip, 0, -1.2, 0);
    part(knee, 0.3, 1.25, 0.3, bark, 0, -0.6, 0);
    part(knee, 0.5, 0.18, 0.6, bark, 0, -1.15, 0.08); // root-feet
    legs.push({ hip, knee });
  }
  const torso = pivot(root, 0, 2.4, 0);
  part(torso, 1.0, 1.6, 0.7, bark, 0, 0.8, 0);
  part(torso, 1.4, 0.5, 0.9, leaves, 0, 1.6, 0); // leafy shoulders
  const head = pivot(torso, 0, 1.75, 0.05);
  part(head, 0.7, 0.8, 0.6, bark, 0, 0.4, 0);
  part(head, 0.32, 0.36, 0.05, knot, 0, 0.35, 0.3); // hollow knot face
  part(head, 1.3, 0.7, 1.1, leaves, 0, 0.95, -0.05); // crown
  part(head, 0.8, 0.5, 0.7, leaves, 0.2, 1.4, 0);
  const eyes = [part(head, 0.08, 0.06, 0.02, eyeMat, -0.09, 0.42, 0.33), part(head, 0.08, 0.06, 0.02, eyeMat, 0.09, 0.42, 0.33)];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.7, 1.45, 0);
    part(sh, 0.24, 1.4, 0.24, bark, 0, -0.68, 0);
    const el = pivot(sh, 0, -1.35, 0);
    part(el, 0.2, 1.3, 0.2, bark, 0, -0.62, 0);
    for (const [x, z] of [[-0.1, 0.1], [0.1, 0.1], [0, -0.1]]) part(el, 0.06, 0.55, 0.06, bark, x, -1.45, z, z * 2, 0, x * 3); // twig fingers
    part(sh, 0.5, 0.35, 0.5, leaves, 0, -0.05, 0);
    arms.push({ sh, el });
  }
  const step = stepper(1.6);
  const api = makeApi(g, 5.5, 1.0, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw, amt } = step(dt, s.speed || 0);
    legs[0].hip.rotation.x = sw * 0.5; legs[1].hip.rotation.x = -sw * 0.5;
    legs[0].knee.rotation.x = Math.max(0, -sw) * 0.5; legs[1].knee.rotation.x = Math.max(0, sw) * 0.5;
    root.position.y = Math.abs(sw) * 0.12;
    torso.rotation.z = sw * 0.06 + Math.sin(t * 0.5) * 0.03; // sways like a tree in wind
    arms[0].sh.rotation.x = -sw * 0.4; arms[1].sh.rotation.x = sw * 0.4;
    arms[0].el.rotation.x = -0.25; arms[1].el.rotation.x = -0.25;
    head.rotation.z = Math.sin(t * 0.6) * 0.08;
    torso.rotation.x = 0.1 + amt * 0.15;
    const a = s.attack || 0;
    if (a > 0) { // big overhead swing / throw
      const k = Math.sin(a * Math.PI);
      arms[0].sh.rotation.x = -2.6 * k; arms[1].sh.rotation.x = -2.6 * k;
      torso.rotation.x = 0.1 - k * 0.3 + (a > 0.5 ? (a - 0.5) * 1.2 : 0);
    }
  });
  api.head = head;
  return api;
}

// 6 🪨 The Stone-Lurker — HUGE (4.6 m) hunched rock beast with glowing cracks and digging claws
function stoneLurker() {
  const g = new THREE.Group();
  const rock = T.rock(), crack = T.crack();
  const eyeMat = eyeMaterial('#ff9a3a');
  const root = pivot(g, 0, 0, 0);
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = pivot(root, side * 0.75, 1.5, -0.3);
    part(hip, 0.7, 1.5, 0.7, rock, 0, -0.75, 0);
    legs.push(hip);
  }
  const torso = pivot(root, 0, 1.5, -0.3);
  torso.rotation.x = 0.7;
  part(torso, 2.0, 2.0, 1.5, rock, 0, 1.0, 0);
  part(torso, 0.1, 1.4, 0.05, crack, -0.4, 1.0, 0.76, 0, 0, 0.3); // glowing cracks
  part(torso, 0.08, 0.9, 0.05, crack, 0.5, 1.3, 0.76, 0, 0, -0.5);
  part(torso, 1.2, 0.5, 1.0, rock, 0.3, 2.1, -0.2, 0.2, 0.3, 0.2); // rocky hump
  const head = pivot(torso, 0, 1.85, 0.75);
  part(head, 0.9, 0.7, 0.8, rock, 0, 0.1, 0.25);
  part(head, 0.6, 0.06, 0.05, crack, 0, -0.05, 0.66); // glowing mouth crack
  const eyes = [part(head, 0.12, 0.08, 0.02, eyeMat, -0.22, 0.25, 0.66), part(head, 0.12, 0.08, 0.02, eyeMat, 0.22, 0.25, 0.66)];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 1.15, 1.6, 0.2);
    part(sh, 0.6, 1.4, 0.6, rock, 0, -0.65, 0);
    const el = pivot(sh, 0, -1.3, 0);
    part(el, 0.55, 1.2, 0.55, rock, 0, -0.55, 0);
    for (const x of [-0.18, 0, 0.18]) part(el, 0.14, 0.5, 0.14, rock, x, -1.3, 0.15, 0.4); // digging claws
    arms.push({ sh, el });
  }
  const step = stepper(1.8);
  const api = makeApi(g, 4.6, 1.2, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw, amt } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.45; legs[1].rotation.x = -sw * 0.45;
    root.position.y = Math.abs(sw) * 0.15;
    arms[0].sh.rotation.x = -1.0 - sw * 0.4; arms[1].sh.rotation.x = -1.0 + sw * 0.4; // knuckles drag
    arms[0].el.rotation.x = 0.2; arms[1].el.rotation.x = 0.2;
    head.rotation.y = Math.sin(t * 0.5) * 0.2 * (1 - amt);
    const burst = s.burst || 0; // bursting out of the ground: arms up, roar
    if (burst > 0) { arms[0].sh.rotation.x = -2.8 * burst; arms[1].sh.rotation.x = -2.8 * burst; head.rotation.x = -0.6 * burst; }
    else head.rotation.x = 0;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].sh.rotation.x -= k * 1.4; arms[1].sh.rotation.x -= k * 1.4; }
    crack.color.setRGB(1, 0.42 + Math.sin(t * 3) * 0.1, 0.12);
  });
  api.head = head;
  return api;
}

// 7 🧹 The Sweeping Angel — cracked stone statue, veiled face, one huge broom-like stone wing.
// It never animates while you watch: it only changes pose when it moves (= when you are NOT looking).
function sweepingAngel() {
  const g = new THREE.Group();
  const st = T.statue(), veil = T.veil(), br = T.bristle();
  const eyeMat = eyeMaterial('#d9e6ff', { transparent: true, opacity: 0 }); // eyes only glint through the veil when it's close
  const root = pivot(g, 0, 0, 0);
  part(root, 0.7, 1.2, 0.55, st, 0, 0.6, 0); // robe skirt (no legs: it glides)
  const torso = pivot(root, 0, 1.2, 0);
  part(torso, 0.56, 0.8, 0.38, st, 0, 0.4, 0);
  const head = pivot(torso, 0, 0.85, 0);
  part(head, 0.34, 0.38, 0.34, st, 0, 0.2, 0);
  part(head, 0.42, 0.5, 0.42, veil, 0, 0.18, 0.01); // the veil over the face
  part(head, 0.46, 0.06, 0.46, veil, 0, 0.44, 0.01);
  const eyes = [part(head, 0.04, 0.02, 0.02, eyeMat, -0.07, 0.22, 0.225), part(head, 0.04, 0.02, 0.02, eyeMat, 0.07, 0.22, 0.225)];
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(torso, side * 0.36, 0.72, 0);
    part(sh, 0.15, 0.65, 0.15, st, 0, -0.3, 0);
    const el = pivot(sh, 0, -0.6, 0);
    part(el, 0.13, 0.55, 0.13, st, 0, -0.26, 0);
    part(el, 0.15, 0.18, 0.08, st, 0, -0.6, 0.02);
    arms.push({ sh, el });
  }
  // the broom wing: a long stone arm with a fan of thin stone bristles
  const wing = pivot(torso, 0.2, 0.7, -0.22);
  part(wing, 0.12, 1.4, 0.12, st, 0, 0.6, 0, 0, 0, -0.5);
  for (let i = 0; i < 9; i++) part(wing, 0.05, 1.1 + (i % 3) * 0.15, 0.05, br, 0.55 + i * 0.07, 1.35 - i * 0.04, -0.02 + (i % 2) * 0.04, 0, 0, -0.9 + i * 0.12);
  const poses = [
    [-0.2, -0.2, -0.4, -0.4, 0.1], // hands down
    [-1.4, -0.3, -0.2, -0.5, 0.25], // one hand reaching
    [-1.6, -1.6, -0.3, -0.3, 0.4], // both hands reaching
    [-2.6, -0.4, -0.6, -0.4, -0.2], // hand raised over the veil
  ];
  let pose = 0, lastMoved = 0;
  const api = makeApi(g, 2.6, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    if ((s.speed || 0) > 0.2 && t - lastMoved > 0.4) { lastMoved = t; pose = s.alert ? 2 + (Math.random() < 0.5 ? 1 : 0) : Math.floor(Math.random() * 2); }
    const P = poses[pose];
    arms[0].sh.rotation.x = P[0]; arms[1].sh.rotation.x = P[1];
    arms[0].el.rotation.x = P[2]; arms[1].el.rotation.x = P[3];
    head.rotation.z = P[4];
    wing.rotation.z = -0.1 + P[4] * 0.5;
    eyeMat.opacity = s.alert ? 0.9 : 0;
  });
  api.head = head;
  return api;
}


// ---------------- 🌍 v12 Wild World mobs ----------------
const TW = {
  rot: () => texMat('rwSkin', ['#6f7a5a', '#66704f', '#788462', '#5d6748'], (g, w, h, r) => { g.fillStyle = '#4a5238'; for (let i = 0; i < 6; i++) g.fillRect(r() * w | 0, r() * h | 0, 2, 1); }),
  rotFace: () => M('rwFace', () => new THREE.MeshLambertMaterial({ map: canvasTex('rwFace', 16, 16, (g, w, h, r) => { speckle(g, w, h, r, ['#6f7a5a', '#66704f', '#788462']); g.fillStyle = '#1a1a14'; g.fillRect(3, 6, 3, 2); g.fillRect(10, 6, 3, 2); g.fillStyle = '#2a2a1e'; g.fillRect(5, 11, 6, 2); g.fillStyle = '#4a5238'; g.fillRect(7, 2, 1, 3); }) })),
  rag: () => texMat('rwRag', ['#4a4036', '#40372e', '#544a3e'], (g, w, h, r) => { g.fillStyle = '#2a241e'; for (let x = 0; x < w; x += 2) g.fillRect(x, h - 1 - (r() * 4 | 0), 1, 4); }),
  pants: () => texMat('rwPants', ['#3a3f52', '#343848', '#40465a']),
  bone: () => texMat('bbBone', ['#ded8c6', '#d2ccb8', '#e8e2d2'], (g) => { g.fillStyle = '#a8a290'; g.fillRect(0, 5, 16, 1); g.fillRect(0, 10, 16, 1); }),
  skull: () => M('bbSkull', () => new THREE.MeshLambertMaterial({ map: canvasTex('bbSkull', 16, 16, (g, w, h, r) => { speckle(g, w, h, r, ['#ded8c6', '#d2ccb8', '#e8e2d2']); g.fillStyle = '#1c1a16'; g.fillRect(3, 5, 4, 4); g.fillRect(9, 5, 4, 4); g.fillRect(7, 10, 2, 2); g.fillStyle = '#5a564a'; for (let x = 4; x < 12; x += 2) g.fillRect(x, 13, 1, 2); }) })),
  bow: () => flat('bbBow', '#6b4a2f'),
  string: () => flat('bbString', '#d8d8d0'),
  stump: () => texMat('trBark', ['#5a4430', '#4e3a28', '#66503a'], (g, w, h) => { g.fillStyle = '#3a2a1c'; for (let x = 1; x < w; x += 3) g.fillRect(x, 0, 1, h); }),
  bush: () => texMat('trLeaf', ['#3f7a3a', '#4f8a3a', '#356a32', '#5a9a40'], (g, w, h, r) => { g.fillStyle = '#2a4a26'; for (let i = 0; i < 10; i++) g.fillRect(r() * w | 0, r() * h | 0, 1, 1); }),
  spider: () => texMat('spBody', ['#2a221e', '#322823', '#241d19', '#3a2f28'], (g, w, h, r) => { g.fillStyle = '#4a3c32'; for (let i = 0; i < 14; i++) g.fillRect(r() * w | 0, r() * h | 0, 1, 2); }),
};
// 🧟 Rotwalker: hunched, arms stretched forward, rags (no gore)
function rotwalker() {
  const g = new THREE.Group();
  const skin = TW.rot(), rag = TW.rag(), pants = TW.pants();
  const eyeMat = eyeMaterial('#c8ff5a');
  const root = pivot(g, 0, 0, 0);
  const legs = [-1, 1].map((s) => { const p = pivot(root, s * 0.12, 0.78, 0); part(p, 0.2, 0.78, 0.22, pants, 0, -0.39, 0); return p; });
  const torso = pivot(root, 0, 0.78, 0);
  torso.rotation.x = 0.25;
  part(torso, 0.5, 0.68, 0.28, rag, 0, 0.34, 0);
  const head = pivot(torso, 0, 0.7, 0.04);
  part(head, 0.42, 0.42, 0.42, fronted(skin, TW.rotFace()), 0, 0.21, 0);
  const eyes = [part(head, 0.06, 0.03, 0.02, eyeMat, -0.1, 0.22, 0.215), part(head, 0.06, 0.03, 0.02, eyeMat, 0.1, 0.22, 0.215)];
  const arms = [-1, 1].map((s) => { const p = pivot(torso, s * 0.33, 0.62, 0); part(p, 0.16, 0.66, 0.16, skin, 0, -0.3, 0); part(p, 0.18, 0.2, 0.18, rag, 0, -0.06, 0); return p; });
  const step = stepper(2.2);
  const api = makeApi(g, 1.95, 0.35, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    const j = jerk(sw, 3);
    legs[0].rotation.x = j * 0.55; legs[1].rotation.x = -j * 0.55;
    arms[0].rotation.x = -1.45 + Math.sin(t * 2) * 0.08; arms[1].rotation.x = -1.4 + Math.sin(t * 2 + 1) * 0.08; // arms out, reaching
    arms[0].rotation.z = -0.1; arms[1].rotation.z = 0.12;
    torso.rotation.z = j * 0.1;
    head.rotation.z = 0.2 + Math.sin(t * 0.9) * 0.1;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x -= k * 0.6; arms[1].rotation.x -= k * 0.6; }
  });
  api.head = head;
  return api;
}
// 🏹 Bonebow: thin rattling skeleton with a bow
function bonebow() {
  const g = new THREE.Group();
  const bone = TW.bone();
  const eyeMat = eyeMaterial('#ff5a3a');
  const root = pivot(g, 0, 0, 0);
  const legs = [-1, 1].map((s) => { const p = pivot(root, s * 0.1, 0.82, 0); part(p, 0.09, 0.82, 0.09, bone, 0, -0.41, 0); return p; });
  const torso = pivot(root, 0, 0.82, 0);
  part(torso, 0.08, 0.66, 0.08, bone, 0, 0.33, 0); // spine
  for (let i = 0; i < 4; i++) part(torso, 0.4 - i * 0.04, 0.04, 0.22, bone, 0, 0.62 - i * 0.12, 0); // ribs
  part(torso, 0.34, 0.08, 0.16, bone, 0, 0.04, 0); // hips
  const head = pivot(torso, 0, 0.72, 0);
  part(head, 0.36, 0.36, 0.36, fronted(bone, TW.skull()), 0, 0.18, 0);
  const eyes = [part(head, 0.05, 0.05, 0.02, eyeMat, -0.08, 0.2, 0.185), part(head, 0.05, 0.05, 0.02, eyeMat, 0.08, 0.2, 0.185)];
  const armL = pivot(torso, -0.24, 0.66, 0); part(armL, 0.07, 0.68, 0.07, bone, 0, -0.32, 0);
  const armR = pivot(torso, 0.24, 0.66, 0); part(armR, 0.07, 0.68, 0.07, bone, 0, -0.32, 0);
  const bow = pivot(armL, 0, -0.62, 0.02);
  for (let i = -3; i <= 3; i++) part(bow, 0.04, 0.12, 0.04, TW.bow(), 0, i * 0.11, -Math.abs(i) * Math.abs(i) * 0.012 + 0.06);
  part(bow, 0.01, 0.74, 0.01, TW.string(), 0, 0, -0.05);
  const step = stepper(3);
  const api = makeApi(g, 1.9, 0.3, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.6; legs[1].rotation.x = -sw * 0.6;
    const aim = s.alert ? 1 : 0;
    armL.rotation.x = -aim * 1.55 + sw * 0.3 * (1 - aim); armR.rotation.x = -aim * 1.4 - (s.attack || 0) * 0.5;
    armR.rotation.y = aim * 0.6;
    head.rotation.z = Math.sin(t * 1.3) * 0.06 + (Math.sin(t * 7.1) > 0.96 ? 0.3 : 0); // rattle
  });
  api.head = head;
  return api;
}
// 🌿 Treeper: a leafy bush on a stump with root-legs (NOT a green tube). Berries flash and it swells when it's about to burst.
function treeper() {
  const g = new THREE.Group();
  const bark = TW.stump(), leaf = TW.bush();
  const berryM = new THREE.MeshBasicMaterial({ color: '#ff3a2a', toneMapped: false });
  const eyeMat = eyeMaterial('#ffe24a');
  const root = pivot(g, 0, 0, 0);
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => { const p = pivot(root, a * 0.22, 0.32, b * 0.22); part(p, 0.1, 0.36, 0.1, bark, 0, -0.16, 0, b * 0.3, 0, -a * 0.3); return p; });
  const body = pivot(root, 0, 0.32, 0);
  part(body, 0.5, 0.42, 0.5, bark, 0, 0.21, 0); // stump
  const bushG = pivot(body, 0, 0.62, 0);
  part(bushG, 0.86, 0.56, 0.86, leaf, 0, 0, 0);
  part(bushG, 0.6, 0.3, 0.6, leaf, 0, 0.36, 0);
  part(bushG, 0.36, 0.4, 0.36, leaf, 0.36, 0.12, 0.2);
  part(bushG, 0.34, 0.36, 0.34, leaf, -0.34, 0.08, -0.22);
  for (const [x, y, z] of [[0.3, 0.2, 0.44], [-0.24, -0.1, 0.44], [0.44, -0.12, -0.1], [-0.44, 0.15, 0.16], [0.05, 0.42, 0.31], [-0.1, 0.05, -0.44]]) part(bushG, 0.08, 0.08, 0.08, berryM, x, y, z);
  const head = pivot(body, 0, 0.3, 0.26); // a knot face in the stump
  const eyes = [part(head, 0.06, 0.06, 0.02, eyeMat, -0.09, 0.0, 0.0), part(head, 0.06, 0.06, 0.02, eyeMat, 0.09, 0.0, 0.0)];
  const step = stepper(4);
  const api = makeApi(g, 1.4, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legs.forEach((l, i) => { l.rotation.x = (i % 2 ? sw : -sw) * 0.5; });
    const f = s.fuse || 0; // 0..1 about to burst
    bushG.scale.setScalar(f > 0 ? 1 + f * 0.35 + Math.sin(t * (10 + f * 30)) * 0.06 * f : 1 + Math.sin(t * 1.5) * 0.02);
    const flash = f > 0 ? Math.max(0, Math.sin(t * 25)) * 0.7 : 0;
    berryM.color.setRGB(1, 0.23 + flash, 0.16 + flash);
    bushG.rotation.y = Math.sin(t * 0.7) * 0.15;
  });
  api.head = head;
  return api;
}
// 🕷️ Thicket Spider: wide hairy body, 8 bent legs, red eyes
function thicketSpider() {
  const g = new THREE.Group();
  const skin = TW.spider();
  const eyeMat = eyeMaterial('#ff2a2a');
  const root = pivot(g, 0, 0, 0);
  const body = pivot(root, 0, 0.42, 0);
  part(body, 0.62, 0.42, 0.7, skin, 0, 0.05, -0.38); // abdomen
  part(body, 0.46, 0.32, 0.42, skin, 0, 0, 0.15); // head-chest
  const head = pivot(body, 0, 0, 0.34);
  part(head, 0.34, 0.26, 0.2, skin, 0, 0, 0.04);
  const eyes = [];
  for (const [x, y] of [[-0.1, 0.05], [0.1, 0.05], [-0.05, 0.1], [0.05, 0.1], [-0.14, 0.0], [0.14, 0.0]]) eyes.push(part(head, 0.04, 0.04, 0.02, eyeMat, x, y, 0.15));
  const legs = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const hip = pivot(body, s * 0.22, 0.02, 0.28 - i * 0.16);
    hip.rotation.z = -s * 0.9; hip.rotation.y = s * (0.6 - i * 0.4);
    part(hip, 0.06, 0.5, 0.06, skin, 0, 0.25, 0);
    const knee = pivot(hip, 0, 0.5, 0);
    knee.rotation.z = -s * 1.9;
    part(knee, 0.05, 0.62, 0.05, skin, 0, 0.31, 0);
    legs.push({ hip, s, i });
  }
  const step = stepper(6);
  const api = makeApi(g, 0.9, 0.7, eyes, eyeMat, (dt, s) => {
    const { ph, amt } = step(dt, s.speed || 0);
    legs.forEach((l) => { const o = (l.i % 2 ? Math.PI : 0) + (l.s > 0 ? Math.PI / 2 : 0); l.hip.rotation.x = Math.sin(ph + o) * 0.35 * amt; l.hip.rotation.z = -l.s * (0.9 + Math.max(0, Math.cos(ph + o)) * 0.25 * amt); });
    body.position.y = 0.42 + Math.abs(Math.sin(ph * 2)) * 0.03 * amt;
    const a = s.attack || 0;
    body.rotation.x = a > 0 ? -Math.sin(a * Math.PI) * 0.3 : 0;
  });
  api.head = head;
  return api;
}


// ---------------- 😱 v13b horror monsters (the kid's ideas, our own designs — no gore) ----------------
const TH = {
  toon: () => flat('thInk', '#151515'), toonWhite: () => flat('thWhite', '#efefe6'), toonGrin: () => flat('thGrin', '#f4f1e8'),
  whistle: () => texMat('whSkin', ['#1d1b22', '#24222a', '#18161c'], (g, w, h, r) => { g.fillStyle = '#2e2b36'; for (let i = 0; i < 6; i++) g.fillRect(r() * w | 0, r() * h | 0, 1, 3); }),
  pallid: () => texMat('whFace', ['#d8d4cc', '#cfcbc2', '#e0dcd4']),
  straw: () => texMat('hvStraw', ['#c9a85a', '#bf9d50', '#d4b466'], (g, w, h, r) => { g.fillStyle = '#9a7a38'; for (let i = 0; i < 10; i++) g.fillRect(r() * w | 0, r() * h | 0, 1, 3); }),
  sack: () => texMat('hvSack', ['#8a7a5a', '#807050', '#94845f'], (g) => { g.fillStyle = '#4a3a24'; g.fillRect(3, 6, 3, 3); g.fillRect(10, 6, 3, 3); g.fillRect(5, 11, 6, 1); }),
  blade: () => flat('hvBlade', '#8a939e'),
  shroud: () => new THREE.MeshLambertMaterial({ color: '#08070c', transparent: true, opacity: 0.9 }),
  stone: () => texMat('gaStone', ['#77787a', '#6c6d70', '#828386', '#5f6063'], (g) => { g.fillStyle = '#4b4c4f'; g.fillRect(2, 0, 1, 6); g.fillRect(9, 5, 1, 8); g.fillRect(0, 11, 6, 1); }),
  rat: () => texMat('rtFur', ['#6a625a', '#625a52', '#726a62', '#5a524a'], (g, w, h, r) => { g.fillStyle = '#4a423a'; for (let i = 0; i < 12; i++) g.fillRect(r() * w | 0, r() * h | 0, 1, 2); }),
  ratTail: () => flat('rtTail', '#d8a0a0'),
  maskBody: () => flat('msBody', '#0a0a0c'),
};
// 🐶 Toon Hound: an old rubber-hose cartoon dog — black + white, pie-cut eyes, a grin far too wide
function toonHound() {
  const g = new THREE.Group();
  const ink = TH.toon(), white = TH.toonWhite(), grin = TH.toonGrin();
  const eyeMat = eyeMaterial('#ffffff');
  const root = pivot(g, 0, 0, 0);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => { const p = pivot(root, a * 0.18, 0.62, b * 0.28); part(p, 0.09, 0.62, 0.09, ink, 0, -0.31, 0); part(p, 0.16, 0.1, 0.22, white, 0, -0.62, 0.04); return p; }); // white glove-feet
  const body = pivot(root, 0, 0.66, 0);
  part(body, 0.42, 0.36, 0.78, ink, 0, 0.1, 0);
  part(body, 0.3, 0.26, 0.5, white, 0, -0.02, 0.06); // belly
  const tail = pivot(body, 0, 0.18, -0.4); part(tail, 0.05, 0.05, 0.42, ink, 0, 0.1, -0.2, -0.6);
  const head = pivot(body, 0, 0.34, 0.42);
  part(head, 0.5, 0.42, 0.42, ink, 0, 0.16, 0.06);
  part(head, 0.42, 0.18, 0.22, white, 0, 0.02, 0.26); // muzzle
  part(head, 0.46, 0.05, 0.02, grin, 0, 0.06, 0.375); // the wide grin
  for (let i = -4; i <= 4; i++) part(head, 0.02, 0.06, 0.02, ink, i * 0.045, 0.06, 0.38); // teeth lines
  for (const s of [-1, 1]) { part(head, 0.14, 0.3, 0.06, ink, s * 0.3, 0.32, 0, 0, 0, s * 0.5); } // floppy ears
  const eyes = [];
  for (const s of [-1, 1]) { part(head, 0.13, 0.16, 0.02, white, s * 0.11, 0.24, 0.275); eyes.push(part(head, 0.05, 0.07, 0.02, eyeMat, s * 0.11, 0.24, 0.29)); }
  const step = stepper(4);
  const api = makeApi(g, 1.5, 0.45, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw, amt } = step(dt, s.speed || 0);
    legs.forEach((l, i) => { l.rotation.x = (i % 3 ? sw : -sw) * 0.8; }); // rubber-hose bouncy legs
    body.position.y = 0.66 + Math.abs(Math.sin(t * 6)) * 0.12 * amt + Math.sin(t * 2) * 0.02;
    body.scale.y = 1 + Math.sin(t * 6) * 0.06 * amt; // squash + stretch
    tail.rotation.y = Math.sin(t * 12) * 0.8;
    head.rotation.z = Math.sin(t * 1.7) * 0.25;
    eyeMat.color.setHex(s.alert ? 0xff3030 : 0xffffff);
  });
  api.head = head;
  return api;
}
// 🎶 The Whistler: very tall, very thin, a small pale face — its whistle gets QUIETER the closer it is
function whistler() {
  const g = new THREE.Group();
  const skin = TH.whistle(), face = TH.pallid();
  const eyeMat = eyeMaterial('#1a1a1a');
  const root = pivot(g, 0, 0, 0);
  const legs = [-1, 1].map((s) => { const p = pivot(root, s * 0.09, 1.5, 0); part(p, 0.08, 1.5, 0.08, skin, 0, -0.75, 0); return p; });
  const torso = pivot(root, 0, 1.5, 0);
  part(torso, 0.3, 1.1, 0.16, skin, 0, 0.55, 0);
  const head = pivot(torso, 0, 1.15, 0);
  part(head, 0.06, 0.2, 0.06, skin, 0, 0.1, 0);
  part(head, 0.22, 0.3, 0.2, face, 0, 0.33, 0);
  const eyes = [part(head, 0.035, 0.035, 0.02, eyeMat, -0.05, 0.36, 0.105), part(head, 0.035, 0.035, 0.02, eyeMat, 0.05, 0.36, 0.105)];
  part(head, 0.03, 0.03, 0.03, eyeMat, 0, 0.26, 0.105); // a small round "o" mouth (whistling)
  const arms = [-1, 1].map((s) => { const p = pivot(torso, s * 0.19, 1.05, 0); part(p, 0.06, 1.5, 0.06, skin, 0, -0.75, 0); return p; });
  const step = stepper(1.8);
  const api = makeApi(g, 3.6, 0.3, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = sw * 0.3; legs[1].rotation.x = -sw * 0.3;
    arms[0].rotation.x = Math.sin(t * 0.7) * 0.1; arms[1].rotation.x = Math.sin(t * 0.7 + 2) * 0.1;
    head.rotation.z = Math.sin(t * 0.4) * 0.3;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x -= k * 1.4; arms[1].rotation.x -= k * 1.4; }
  });
  api.head = head;
  return api;
}
// 🌾 The Harvester: a tall gaunt field-reaper in a straw coat, a sack hood, one scythe-blade arm
function harvester() {
  const g = new THREE.Group();
  const straw = TH.straw(), sack = TH.sack(), blade = TH.blade(), dark = TH.whistle();
  const eyeMat = eyeMaterial('#ffcf3a');
  const root = pivot(g, 0, 0, 0);
  const legs = [-1, 1].map((s) => { const p = pivot(root, s * 0.12, 1.2, 0); part(p, 0.1, 1.2, 0.1, dark, 0, -0.6, 0); return p; });
  const torso = pivot(root, 0, 1.2, 0);
  torso.rotation.x = 0.2;
  part(torso, 0.5, 1.0, 0.3, straw, 0, 0.5, 0);
  part(torso, 0.6, 0.5, 0.34, straw, 0, 0.15, 0); // ragged coat hem
  const head = pivot(torso, 0, 1.05, 0.05);
  part(head, 0.4, 0.44, 0.4, fronted(sack, TH.sack()), 0, 0.2, 0);
  part(head, 0.5, 0.06, 0.5, straw, 0, 0.44, 0); // straw hat brim
  part(head, 0.3, 0.16, 0.3, straw, 0, 0.53, 0);
  const eyes = [part(head, 0.06, 0.06, 0.02, eyeMat, -0.09, 0.24, 0.205), part(head, 0.06, 0.06, 0.02, eyeMat, 0.09, 0.24, 0.205)];
  const armL = pivot(torso, -0.32, 0.95, 0); part(armL, 0.09, 1.0, 0.09, dark, 0, -0.5, 0);
  const armR = pivot(torso, 0.32, 0.95, 0); part(armR, 0.09, 0.9, 0.09, dark, 0, -0.45, 0);
  const scythe = pivot(armR, 0, -0.9, 0); part(scythe, 0.04, 0.5, 0.04, dark, 0, -0.2, 0); part(scythe, 0.03, 0.12, 0.9, blade, 0, -0.42, 0.42, 0.3); // the scythe arm
  const step = stepper(2.2);
  const api = makeApi(g, 2.9, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = jerk(sw, 3) * 0.6; legs[1].rotation.x = -jerk(sw, 3) * 0.6;
    armL.rotation.x = -sw * 0.4; armR.rotation.x = -0.4 + sw * 0.2;
    head.rotation.z = 0.15 + Math.sin(t * 0.8) * 0.1;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); armR.rotation.x = -0.4 - k * 2.2; armR.rotation.z = -k * 0.6; }
  });
  api.head = head;
  return api;
}
// 🌑 The Shroud: a tall shape made of darkness — almost invisible unless light falls on it
function shroud() {
  const g = new THREE.Group();
  const dark = TH.shroud();
  const eyeMat = eyeMaterial('#ffffff', { transparent: true, opacity: 0.9 });
  const root = pivot(g, 0, 0, 0);
  const body = pivot(root, 0, 0, 0);
  part(body, 0.7, 1.6, 0.5, dark, 0, 0.8, 0);
  part(body, 0.9, 0.5, 0.6, dark, 0, 0.25, 0);
  for (let i = 0; i < 5; i++) part(body, 0.14, 0.4 + (i % 2) * 0.2, 0.14, dark, -0.3 + i * 0.15, 0.02, 0.05, 0, 0, (i - 2) * 0.1); // tattered hem
  const head = pivot(body, 0, 1.65, 0);
  part(head, 0.5, 0.55, 0.5, dark, 0, 0.25, 0);
  const eyes = [part(head, 0.05, 0.02, 0.02, eyeMat, -0.1, 0.28, 0.255), part(head, 0.05, 0.02, 0.02, eyeMat, 0.1, 0.28, 0.255)];
  const arms = [-1, 1].map((s) => { const p = pivot(body, s * 0.38, 1.5, 0); part(p, 0.12, 1.3, 0.12, dark, 0, -0.65, 0); for (const f of [-0.04, 0, 0.04]) part(p, 0.025, 0.3, 0.025, dark, f, -1.42, 0.03); return p; });
  const api = makeApi(g, 2.3, 0.4, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    body.position.y = Math.sin(t * 1.2) * 0.05 + 0.05; // floats a little
    arms[0].rotation.x = Math.sin(t * 0.9) * 0.15; arms[1].rotation.x = Math.sin(t * 0.9 + 1) * 0.15;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x -= k * 1.6; arms[1].rotation.x -= k * 1.6; }
    const vis = s.lit ?? 0.15; // how much light is on it (0 = pitch black → nearly invisible)
    dark.opacity = 0.05 + vis * 0.9;
    eyeMat.opacity = 0.25 + vis * 0.7;
  });
  api.head = head;
  return api;
}
// 🗿 Lurking Gargoyle: a crouched stone statue with folded wings — it wakes and swoops
function gargoyle() {
  const g = new THREE.Group();
  const st = TH.stone();
  const eyeMat = eyeMaterial('#ff6a2a');
  const root = pivot(g, 0, 0, 0);
  const body = pivot(root, 0, 0.6, 0);
  part(body, 0.6, 0.7, 0.5, st, 0, 0.2, 0, 0.35);
  const legs = [-1, 1].map((s) => { const p = pivot(body, s * 0.22, -0.1, 0.05); part(p, 0.16, 0.5, 0.2, st, 0, -0.25, 0.05); part(p, 0.2, 0.08, 0.28, st, 0, -0.52, 0.1); return p; });
  const head = pivot(body, 0, 0.6, 0.2);
  part(head, 0.36, 0.32, 0.36, st, 0, 0.12, 0.04);
  for (const s of [-1, 1]) part(head, 0.06, 0.24, 0.06, st, s * 0.13, 0.36, -0.04, -0.4, 0, s * 0.3); // horns
  part(head, 0.22, 0.12, 0.16, st, 0, 0.04, 0.24); // snout
  const eyes = [part(head, 0.05, 0.03, 0.02, eyeMat, -0.08, 0.16, 0.225), part(head, 0.05, 0.03, 0.02, eyeMat, 0.08, 0.16, 0.225)];
  const wings = [-1, 1].map((s) => { const p = pivot(body, s * 0.28, 0.4, -0.2); part(p, 0.06, 0.7, 0.5, st, s * 0.04, 0.1, -0.2); part(p, 0.05, 0.5, 0.6, st, s * 0.06, 0.4, -0.35, 0.4); return p; });
  const arms = [-1, 1].map((s) => { const p = pivot(body, s * 0.3, 0.35, 0.15); part(p, 0.12, 0.5, 0.12, st, 0, -0.25, 0.05); return p; });
  root.scale.setScalar(1.45); // a big statue
  const api = makeApi(g, 2.3, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const awake = s.alert ? 1 : 0;
    const flap = awake ? Math.sin(t * 14) : 0;
    wings[0].rotation.z = -0.15 - awake * (0.9 + flap * 0.6); wings[1].rotation.z = 0.15 + awake * (0.9 + flap * 0.6);
    wings[0].rotation.y = awake * 0.3; wings[1].rotation.y = -awake * 0.3;
    body.rotation.x = awake ? 0.6 : 0.35;
    eyeMat.color.setHex(awake ? 0xff6a2a : 0x3a2a20); // sleeping statue: eyes are dark
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x = -k * 1.5; arms[1].rotation.x = -k * 1.5; }
    legs[0].rotation.x = awake * 0.6; legs[1].rotation.x = awake * 0.6;
  });
  api.head = head;
  return api;
}
// 🐀 Rat Mimicer: looks like a normal little rat... then stretches into a tall, thin rat-thing
function ratMimic() {
  const g = new THREE.Group();
  const fur = TH.rat(), tailM = TH.ratTail();
  const eyeMat = eyeMaterial('#101010');
  const glowCol = new THREE.Color('#ff3a3a'), black = new THREE.Color('#101010');
  const root = pivot(g, 0, 0, 0);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => { const p = pivot(root, a * 0.08, 0.12, b * 0.12); part(p, 0.05, 0.12, 0.05, fur, 0, -0.06, 0); return p; });
  const body = pivot(root, 0, 0.14, 0);
  part(body, 0.2, 0.16, 0.36, fur, 0, 0.05, 0);
  const tail = pivot(body, 0, 0.04, -0.18); part(tail, 0.03, 0.03, 0.4, tailM, 0, 0, -0.2);
  // neck + head hang off the root (not the stretched body) so stretching never squashes the head into a pole
  const neck = pivot(root, 0, 0.27, 0.16);
  const neckMesh = part(neck, 0.08, 0.08, 0.08, fur, 0, 0.04, 0.02);
  const head = pivot(root, 0, 0.35, 0.22);
  part(head, 0.16, 0.14, 0.18, fur, 0, 0.02, 0.06);
  part(head, 0.06, 0.06, 0.08, tailM, 0, -0.01, 0.17); // nose
  for (const s of [-1, 1]) part(head, 0.06, 0.07, 0.02, tailM, s * 0.07, 0.11, 0.0); // ears
  const eyes = [part(head, 0.025, 0.025, 0.02, eyeMat, -0.05, 0.05, 0.15), part(head, 0.025, 0.025, 0.02, eyeMat, 0.05, 0.05, 0.15)];
  const step = stepper(6);
  const api = makeApi(g, 0.4, 0.3, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const r = Math.max(0, Math.min(1, s.reveal ?? 1));
    const { sw } = step(dt, s.speed || 0);
    legs.forEach((l, i) => { l.scale.y = 1 + r * 8; l.position.y = 0.12 * (1 + r * 8); l.rotation.x = (i % 3 ? sw : -sw) * (0.5 - r * 0.3); });
    body.position.y = 0.14 + r * 0.9;
    body.scale.set(1 + r * 0.2, 1 + r * 1.5, 1 + r * 0.6);
    const bodyTop = 0.14 + r * 0.9 + 0.13 * (1 + r * 1.5), neckLen = 0.08 * (1 + r * 6);
    neck.position.set(0, bodyTop - 0.02, 0.16 * (1 + r * 0.6)); neck.scale.y = 1 + r * 6; neckMesh.position.y = 0.04;
    head.position.set(0, bodyTop + neckLen - 0.04, 0.16 * (1 + r * 0.6) + 0.06);
    head.scale.setScalar(1 + r * 1.6);
    head.rotation.z = r * Math.sin(t * 3) * 0.3;
    tail.rotation.x = Math.sin(t * 5) * 0.3;
    eyeMat.color.copy(black).lerp(glowCol, r);
    api.height = 0.4 + r * 2.4;
  });
  api.head = head;
  return api;
}
// 🎭 Mask Stalker: a skinny black long-clawed figure wearing a blank blocky mask in YOUR colours
function maskStalker() {
  const g = new THREE.Group();
  const body = TH.maskBody();
  const maskSkin = new THREE.MeshLambertMaterial({ color: '#e8b48a' }), maskJacket = new THREE.MeshLambertMaterial({ color: '#4f7cac' });
  const eyeMat = eyeMaterial('#000000');
  const root = pivot(g, 0, 0, 0);
  const legs = [-1, 1].map((s) => { const p = pivot(root, s * 0.1, 1.1, 0); part(p, 0.08, 1.1, 0.08, body, 0, -0.55, 0); return p; });
  const torso = pivot(root, 0, 1.1, 0);
  torso.rotation.x = 0.15;
  part(torso, 0.34, 0.8, 0.18, body, 0, 0.4, 0);
  const head = pivot(torso, 0, 0.85, 0.02);
  part(head, 0.32, 0.32, 0.3, body, 0, 0.16, -0.02);
  const mask = pivot(head, 0, 0.16, 0.14);
  part(mask, 0.36, 0.36, 0.04, maskSkin, 0, 0, 0); // a blank blocky "player face" mask
  part(mask, 0.36, 0.1, 0.045, maskJacket, 0, 0.14, 0.002); // hair / hood strip in your colour
  const eyes = [part(mask, 0.07, 0.05, 0.02, eyeMat, -0.08, 0.02, 0.03), part(mask, 0.07, 0.05, 0.02, eyeMat, 0.08, 0.02, 0.03)];
  const arms = [-1, 1].map((s) => { const p = pivot(torso, s * 0.22, 0.75, 0); part(p, 0.06, 1.0, 0.06, body, 0, -0.5, 0); for (const f of [-0.03, 0, 0.03]) part(p, 0.018, 0.34, 0.018, body, f, -1.15, 0.03, 0.2); return p; }); // long claws
  const step = stepper(2.6);
  const api = makeApi(g, 2.4, 0.3, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    const { sw } = step(dt, s.speed || 0);
    legs[0].rotation.x = jerk(sw, 3) * 0.7; legs[1].rotation.x = -jerk(sw, 3) * 0.7;
    arms[0].rotation.x = 0.1 + Math.sin(t * 0.8) * 0.08; arms[1].rotation.x = 0.1 + Math.sin(t * 0.8 + 2) * 0.08;
    head.rotation.z = Math.sin(t * 0.5) * 0.35;
    const a = s.attack || 0;
    if (a > 0) { const k = Math.sin(a * Math.PI); arms[0].rotation.x -= k * 1.8; arms[1].rotation.x -= k * 1.8; }
  });
  api.head = head;
  api.setMaskColors = (skin, jacket) => { maskSkin.color.set(skin); maskJacket.color.set(jacket); };
  return api;
}
// 🕳️ The Dark: a swirling hole of shadow with too many eyes. When it comes, the light around you dies.
function theDark() {
  const g = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.85 });
  const eyeMat = eyeMaterial('#ffffff');
  const root = pivot(g, 0, 1.2, 0);
  const rings = [];
  for (let i = 0; i < 6; i++) { const r = pivot(root, 0, 0, 0); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; part(r, 0.25, 0.25, 0.25, dark, Math.cos(a) * (0.4 + i * 0.12), (i - 2.5) * 0.25, Math.sin(a) * (0.4 + i * 0.12)); } rings.push(r); }
  part(root, 0.8, 1.6, 0.8, dark, 0, 0, 0);
  const eyes = [];
  for (let i = 0; i < 9; i++) eyes.push(part(root, 0.05, 0.03, 0.02, eyeMat, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 1.2, 0.42));
  const api = makeApi(g, 2.6, 0.6, eyes, eyeMat, (dt, s) => {
    const t = s.time || 0;
    rings.forEach((r, i) => { r.rotation.y = t * (0.6 + i * 0.25) * (i % 2 ? 1 : -1); });
    eyes.forEach((e, i) => { e.visible = Math.sin(t * 1.3 + i * 2.1) > -0.3; });
    root.position.y = 1.2 + Math.sin(t * 0.8) * 0.1;
  });
  api.head = root;
  return api;
}

export const NEW_BUILDERS = { windowWatcher, breathBehind, echoSkin, parroted, timberStalker, stoneLurker, sweepingAngel, rotwalker, bonebow, treeper, thicketSpider, toonHound, whistler, harvester, shroud, gargoyle, ratMimic, maskStalker, theDark };
export const NEW_MONSTERS_V11 = Object.keys(NEW_BUILDERS);
// keep lerp import used (future tweaks)
void lerp;
