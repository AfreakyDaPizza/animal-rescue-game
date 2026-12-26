// 🔫 One Block Horror but Guns — detailed realistic gun models (original generic designs, no brands).
// Every gun is built from many small parts, then merged per material per moving part
// (so a very detailed gun is still only a handful of draw calls — phone friendly).
//
// Coordinates: gun points along -Z, +Y up, metres. Inside this file we think in
//   u = distance forward (toward the muzzle)  → world z = -u
//   v = height                                  → world y = v
//   x = sideways (+x = right side of the gun)
//
// API:
//   GUN_MODEL_IDS
//   buildGunModel(id) → { group, muzzle, eject, mag, slide, pump, bolt, cylinder, hammer,
//                          aim, scopeLens, breakAction, shells, length, meshCount }
//   breakAction (doubleBarrel, flareLauncher): rotation.x > 0 opens (barrels tip down); shells = meshes in the chambers
//   mounts = { optic, muzzle, under, side, stock } empties (null = can't take it), homeAim = iron-sight aim point
//   opticAim(gunModel, opticId) → eye point through an attached optic (see attachmentModels.js)
//   applyGunEnvironment(renderer)  (optional) gives the metal real reflections (one PMREM, made once)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const GUN_MODEL_IDS = ['pistol', 'smg', 'rifle', 'shotgun', 'sniper', 'revolver', 'lmg', 'burstRifle', 'dmr', 'doubleBarrel', 'machinePistol', 'flareLauncher', 'pdw', 'handCannon', 'wildcat', 'serviceHandgun', 'heavy45', 'tacShotgun', 'bullpupSniper', 'battleRifle', 'revolverCarbine', 'silentSmg', 'heavyRifle', 'drumShotgun', 'carbine', 'autoPistol', 'slugGun', 'heavyMG', 'compactSniper', 'holoRifle', 'compactSmg', 'modernBullpup', 'tacticalRifle', 'minigun'];

// ───────────────────────── textures (canvas, drawn once) ─────────────────────────
function canvasTex(size, draw, repeat = 1) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
function rnd(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const TEX = {};
function textures() {
  if (TEX.ready) return TEX;
  TEX.ready = true;
  // fine metal noise → roughness variation (parkerized look)
  TEX.metal = canvasTex(128, (g, n) => {
    const r = rnd(7);
    const img = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = 150 + r() * 70;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, 30);
  // stippled polymer grip (bump)
  TEX.stipple = canvasTex(128, (g, n) => {
    const r = rnd(11);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {
      const x = r() * n, y = r() * n, s = 1 + r() * 2.2;
      g.fillStyle = r() < 0.5 ? '#2a2a2a' : '#d8d8d8';
      g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
  }, 45);
  // diamond checkering (bump) for wood + metal spurs
  TEX.checker = canvasTex(64, (g, n) => {
    g.fillStyle = '#d0d0d0';
    g.fillRect(0, 0, n, n);
    g.strokeStyle = '#202020';
    g.lineWidth = 3;
    for (let k = -n; k < n * 2; k += 16) {
      g.beginPath(); g.moveTo(k, 0); g.lineTo(k + n, n); g.stroke();
      g.beginPath(); g.moveTo(k, n); g.lineTo(k + n, 0); g.stroke();
    }
  }, 90);
  // walnut grain
  TEX.wood = canvasTex(256, (g, n) => {
    const r = rnd(5);
    const grd = g.createLinearGradient(0, 0, 0, n);
    grd.addColorStop(0, '#6b3d1f'); grd.addColorStop(0.5, '#86502a'); grd.addColorStop(1, '#5c3318');
    g.fillStyle = grd; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 70; i++) {
      const y0 = r() * n, amp = 2 + r() * 6, f = 0.01 + r() * 0.03;
      g.strokeStyle = `rgba(${40 + r() * 30},${18 + r() * 14},${6},${0.25 + r() * 0.35})`;
      g.lineWidth = 0.6 + r() * 1.8;
      g.beginPath();
      for (let x = 0; x <= n; x += 4) g.lineTo(x, y0 + Math.sin(x * f + i) * amp);
      g.stroke();
    }
  }, 6);
  return TEX;
}

// ───────────────────────── materials (shared by all guns) ─────────────────────────
let MAT = null;
const ALL_MATS = [];
function M(kind, opts) {
  const m = kind === 'phys' ? new THREE.MeshPhysicalMaterial(opts) : new THREE.MeshStandardMaterial(opts);
  ALL_MATS.push(m);
  return m;
}
function mats() {
  if (MAT) return MAT;
  const T = textures();
  MAT = {
    steel: M('std', { color: 0x3a3d42, metalness: 0.82, roughness: 0.42, roughnessMap: T.metal }),
    steelDark: M('std', { color: 0x222428, metalness: 0.7, roughness: 0.52, roughnessMap: T.metal }),
    alloy: M('std', { color: 0x44474c, metalness: 0.75, roughness: 0.48, roughnessMap: T.metal }), // anodized receiver
    worn: M('std', { color: 0x8a8d92, metalness: 0.95, roughness: 0.28 }),                          // bright worn edges / bolt
    blued: M('std', { color: 0x2e3848, metalness: 0.88, roughness: 0.32 }),                            // revolver steel
    polymer: M('std', { color: 0x25272b, metalness: 0.05, roughness: 0.7 }),
    grip: M('std', { color: 0x1e1f22, metalness: 0.05, roughness: 0.9, bumpMap: T.stipple, bumpScale: 2.5 }),
    tan: M('std', { color: 0x8b7b5b, metalness: 0.05, roughness: 0.78, bumpMap: T.stipple, bumpScale: 0.8 }),
    tanSmooth: M('std', { color: 0x7d6e51, metalness: 0.05, roughness: 0.66 }),
    wood: M('std', { color: 0xb98a62, map: T.wood, metalness: 0, roughness: 0.5 }),
    woodCheck: M('std', { color: 0xa07250, map: T.wood, metalness: 0, roughness: 0.75, bumpMap: T.checker, bumpScale: 3 }),
    rubber: M('std', { color: 0x0f0f10, metalness: 0, roughness: 0.96, bumpMap: T.checker, bumpScale: 1.2 }),
    black: M('std', { color: 0x040404, metalness: 0.2, roughness: 0.9 }),
    brass: M('std', { color: 0xc09a44, metalness: 1, roughness: 0.3 }),
    shell: M('std', { color: 0x8d1f1f, metalness: 0.1, roughness: 0.55 }),
    orange: M('std', { color: 0xe0621c, metalness: 0.05, roughness: 0.62, bumpMap: T.stipple, bumpScale: 0.35 }), // flare launcher polymer
    tritium: M('std', { color: 0x0d2a14, emissive: 0x52ff7e, emissiveIntensity: 2.4, roughness: 0.4 }),
    tritiumO: M('std', { color: 0x2a1405, emissive: 0xff8c2a, emissiveIntensity: 2.4, roughness: 0.4 }),
    bead: M('std', { color: 0xd9c27a, metalness: 0.6, roughness: 0.25, emissive: 0x3a2a08, emissiveIntensity: 1 }),
    glass: M('phys', { color: 0x2a6a8c, metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02,
      emissive: 0x08324a, emissiveIntensity: 0.9, transparent: true, opacity: 0.88 }),
    glassDark: M('phys', { color: 0x0b1418, metalness: 0.3, roughness: 0.05, clearcoat: 1, emissive: 0x041016 }),
  };
  return MAT;
}

let envDone = false;
export function applyGunEnvironment(renderer) {
  if (envDone || !renderer) return;
  envDone = true;
  mats();
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  for (const m of ALL_MATS) { m.envMap = env; m.envMapIntensity = 0.85; m.needsUpdate = true; }
}

// ───────────────────────── builder ─────────────────────────
const KEEP = ['position', 'normal', 'uv'];
class Kit {
  constructor() {
    this.root = new THREE.Group();
    this.parts = {};
    this.extra = [];
    this.part('body');
  }
  part(name, u = 0, v = 0, x = 0, parent = 'root') {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, v, -u);
    (parent === 'root' ? this.root : this.parts[parent].group).add(g);
    // world origin of this part (parents only translate, never rotate, at build time)
    const origin = new THREE.Vector3(x, v, -u);
    if (parent !== 'root') origin.add(this.parts[parent].origin);
    this.parts[name] = { group: g, origin, geos: new Map() };
    return g;
  }
  add(name, mat, geo) {
    const p = this.parts[name];
    geo.translate(-p.origin.x, -p.origin.y, -p.origin.z);
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    if (!p.geos.has(mat)) p.geos.set(mat, []);
    p.geos.get(mat).push(g);
  }
  single(name, mat, geo) { // a separate mesh (e.g. scope lens we may swap the material of)
    const p = this.parts[name];
    geo.translate(-p.origin.x, -p.origin.y, -p.origin.z);
    const m = new THREE.Mesh(geo, mat);
    p.group.add(m);
    this.extra.push(m);
    return m;
  }
  marker(name, u, v, x = 0, part = 'body') {
    const o = new THREE.Object3D();
    o.name = name;
    const p = this.parts[part];
    o.position.set(x - p.origin.x, v - p.origin.y, -u - p.origin.z);
    p.group.add(o);
    return o;
  }
  finish() {
    let count = this.extra.length;
    for (const p of Object.values(this.parts)) {
      for (const [mat, list] of p.geos) {
        const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        p.group.add(mesh);
        count++;
      }
    }
    return count;
  }
}

// ───────────────────────── shape helpers ─────────────────────────
// Profile from (u,v) points, extruded sideways (thickness w along x).
// Items: [u,v] = line, ['q',cu,cv,u,v] = quadratic curve.
function shapeFrom(pts, sh = new THREE.Shape()) {
  pts.forEach((p, i) => {
    if (p[0] === 'q') sh.quadraticCurveTo(p[1], p[2], p[3], p[4]);
    else if (i === 0) sh.moveTo(p[0], p[1]);
    else sh.lineTo(p[0], p[1]);
  });
  return sh;
}
function pathFrom(pts) { return shapeFrom(pts, new THREE.Path()); }
function circlePath(u, v, r) { const p = new THREE.Path(); p.absellipse(u, v, r, r, 0, Math.PI * 2, true); return p; }

function prof(k, part, mat, pts, { w, x = 0, bevel = 0.0008, holes = [], seg = 6 } = {}) {
  const sh = shapeFrom(pts);
  holes.forEach((h) => sh.holes.push(Array.isArray(h) ? pathFrom(h) : h));
  const d = Math.max(0.0004, w - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8,
    bevelSegments: 1, curveSegments: seg,
  });
  geo.translate(0, 0, -d / 2);
  geo.rotateY(Math.PI / 2);
  geo.translate(x, 0, 0);
  k.add(part, mat, geo);
  return geo;
}
// Cross-section (x,v points) extruded along the barrel axis from u0 to u1.
function sect(k, part, mat, pts, { u0, u1, bevel = 0.0006, holes = [] }) {
  const sh = shapeFrom(pts);
  holes.forEach((h) => sh.holes.push(Array.isArray(h) ? pathFrom(h) : h));
  const d = Math.max(0.0004, u1 - u0 - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 1, curveSegments: 6,
  });
  geo.translate(0, 0, -u1 + bevel);
  k.add(part, mat, geo);
  return geo;
}
function box(k, part, mat, { w, h, l, u = 0, v = 0, x = 0, rx = 0, ry = 0, rz = 0 }) {
  const geo = new THREE.BoxGeometry(w, h, l);
  if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  geo.translate(x, v, -u);
  k.add(part, mat, geo);
}
// Cylinder along the barrel axis. r = rear radius, r2 = front radius.
function cyl(k, part, mat, { r, r2 = r, u0, u1, v = 0, x = 0, seg = 16, rz = 0 }) {
  const geo = new THREE.CylinderGeometry(r2, r, u1 - u0, seg, 1, false);
  geo.rotateX(-Math.PI / 2);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, v, -(u0 + u1) / 2);
  k.add(part, mat, geo);
}
// Cylinder along x (sideways pins / knobs) or y (turret / vertical)
function cylX(k, part, mat, { r, len, u, v, x = 0, seg = 12, r2 = r }) {
  const geo = new THREE.CylinderGeometry(r2, r, len, seg);
  geo.rotateZ(-Math.PI / 2); // +y → +x  (r2 at +x)
  geo.translate(x, v, -u);
  k.add(part, mat, geo);
}
function cylY(k, part, mat, { r, len, u, v, x = 0, seg = 12, r2 = r }) {
  const geo = new THREE.CylinderGeometry(r2, r, len, seg);
  geo.translate(x, v, -u);
  k.add(part, mat, geo);
}
// Lathe around the barrel axis: pts = [[radius, u], ...] (u increasing = forward)
function lathe(k, part, mat, pts, { v = 0, x = 0, seg = 24 } = {}) {
  const geo = new THREE.LatheGeometry(pts.map(([r, u]) => new THREE.Vector2(r, u)), seg);
  geo.rotateX(-Math.PI / 2);
  geo.translate(x, v, 0);
  k.add(part, mat, geo);
}
function sphere(k, part, mat, { r, u, v, x = 0, seg = 12, sy = 1 }) {
  const geo = new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.6 | 0));
  if (sy !== 1) geo.scale(1, sy, 1);
  geo.translate(x, v, -u);
  k.add(part, mat, geo);
}
function torusZ(k, part, mat, { R, r, u, v, x = 0 }) { // ring facing the shooter
  const geo = new THREE.TorusGeometry(R, r, 6, 18);
  geo.translate(x, v, -u);
  k.add(part, mat, geo);
}
// Picatinny rail: base + crossbar ridges. ang rotates it around (x,v) (0 = on top, PI = underneath)
function rail(k, part, mat, { u0, u1, v, x = 0, ang = 0, w = 0.021 }) {
  const list = [];
  const base = new THREE.BoxGeometry(w * 0.72, 0.004, u1 - u0);
  base.translate(0, 0.002, -(u0 + u1) / 2);
  list.push(base);
  const lip = new THREE.BoxGeometry(w, 0.0022, u1 - u0);
  lip.translate(0, 0.0045, -(u0 + u1) / 2);
  list.push(lip);
  for (let u = u0 + 0.0035; u < u1 - 0.003; u += 0.01) {
    const r = new THREE.BoxGeometry(w, 0.0032, 0.0052);
    r.translate(0, 0.0066, -u);
    list.push(r);
  }
  for (const g of list) {
    if (ang) g.rotateZ(ang);
    g.translate(x, v, 0);
    k.add(part, mat, g);
  }
}
function tritium(k, part, mat, { u, v, x = 0, r = 0.0011 }) {
  cyl(k, part, mat, { r, u0: u - 0.0006, u1: u + 0.0006, v, x, seg: 8 });
}
function triggerGuard(k, m, { u0, u1, vTop, vBot, w = 0.011, t = 0.004, mat }) {
  const outer = [[u1, vTop], [u1 + 0.002, vTop - 0.008], ['q', u1 + 0.002, vBot, u1 - 0.012, vBot],
    [u0 + 0.004, vBot], ['q', u0 - 0.003, vBot, u0 - 0.002, vBot + 0.01], [u0, vTop]];
  const inner = [[u1 - t, vTop - 0.0005], [u1 - t + 0.0015, vTop - 0.008], ['q', u1 - t + 0.0015, vBot + t, u1 - 0.012, vBot + t],
    [u0 + 0.004, vBot + t], ['q', u0 - 0.003 + t, vBot + t, u0 - 0.002 + t, vBot + 0.01], [u0 + t, vTop - 0.0005]];
  prof(k, 'body', mat || m.polymer, outer, { w, holes: [inner], bevel: 0.0007 });
}
function trigger(k, m, { u, vTop, len = 0.018, mat }) {
  prof(k, 'body', mat || m.steel, [[u + 0.003, vTop], ['q', u + 0.008, vTop - len * 0.5, u + 0.003, vTop - len],
    [u - 0.0005, vTop - len + 0.001], ['q', u + 0.003, vTop - len * 0.5, u - 0.002, vTop]], { w: 0.0055, bevel: 0.0006 });
}
// magazine witness holes (little dark dots on both sides)
function witness(k, part, m, { u, v0, step, n, x }) {
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    cylX(k, part, m.black, { r: 0.0013, len: 0.001, u, v: v0 - i * step, x: s * x, seg: 8 });
  }
}
function screwX(k, part, m, { u, v, x, r = 0.0022 }) {
  for (const s of [-1, 1]) {
    cylX(k, part, m.worn, { r, len: 0.0012, u, v, x: s * x, seg: 10 });
    box(k, part, m.black, { w: 0.0015, h: r * 1.6, l: 0.0005, u, v, x: s * (x + 0.0004) });
  }
}

// ───────────────────────── PISTOL ─────────────────────────
function pistol(k, m) {
  const BORE = 0.05;
  // frame (polymer) with dust cover + angled grip + beavertail
  prof(k, 'body', m.polymer, [
    [-0.078, 0.036], [0.104, 0.036], [0.104, 0.019], ['q', 0.1, 0.014, 0.09, 0.014], [0.03, 0.013],
    [-0.018, 0.013], ['q', -0.022, 0.005, -0.025, -0.01], [-0.038, -0.086], ['q', -0.04, -0.097, -0.05, -0.097],
    [-0.078, -0.097], ['q', -0.088, -0.096, -0.088, -0.086], [-0.074, 0.006], ['q', -0.075, 0.018, -0.09, 0.02],
    ['q', -0.088, 0.03, -0.078, 0.036],
  ], { w: 0.029, bevel: 0.0012 });
  // stippled grip panels
  for (const s of [-1, 1]) prof(k, 'body', m.grip, [
    [-0.027, 0.0], [-0.039, -0.082], [-0.077, -0.082], [-0.068, 0.004],
  ], { w: 0.0016, x: s * 0.0145, bevel: 0.0003 });
  // finger groove ridges on front strap
  for (let i = 0; i < 3; i++) box(k, 'body', m.polymer, { w: 0.027, h: 0.003, l: 0.004, u: -0.028 - i * 0.0035 - 0.0007, v: -0.02 - i * 0.022, rx: -0.15 });
  // dust-cover rail
  rail(k, 'body', m.polymer, { u0: 0.045, u1: 0.098, v: 0.013, ang: Math.PI, w: 0.02 });
  triggerGuard(k, m, { u0: -0.02, u1: 0.032, vTop: 0.014, vBot: -0.024, w: 0.012 });
  trigger(k, m, { u: 0.002, vTop: 0.013, len: 0.019, mat: m.polymer });
  box(k, 'body', m.worn, { w: 0.0022, h: 0.012, l: 0.0016, u: 0.0035, v: 0.003 }); // trigger safety blade
  // slide stop + takedown lever (left)
  prof(k, 'body', m.steelDark, [[-0.01, 0.032], [0.035, 0.032], [0.038, 0.028], [-0.006, 0.027], [-0.012, 0.03]], { w: 0.002, x: -0.0152, bevel: 0.0003 });
  box(k, 'body', m.steelDark, { w: 0.002, h: 0.008, l: 0.006, u: 0.045, v: 0.025, x: -0.0152 });
  screwX(k, 'body', m, { u: 0.036, v: 0.024, x: 0.015, r: 0.0018 });
  cylX(k, 'body', m.steelDark, { r: 0.0035, len: 0.0035, u: -0.018, v: 0.004, x: -0.0145, seg: 10 }); // mag release
  // magazine (inside grip, baseplate shows)
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[-0.026, 0.032], [-0.058, 0.032], [-0.08, -0.096], [-0.042, -0.096]], { w: 0.021, bevel: 0.0005 });
  prof(k, 'mag', m.polymer, [[-0.04, -0.095], [-0.081, -0.095], ['q', -0.086, -0.1, -0.08, -0.105], [-0.043, -0.105], ['q', -0.036, -0.1, -0.04, -0.095]], { w: 0.027, bevel: 0.0008 });
  witness(k, 'mag', m, { u: -0.05, v0: 0.0, step: 0.012, n: 5, x: 0.0106 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.004, l: 0.016, u: -0.037, v: 0.034, rx: 0.08 }); // top round
  // slide (steel), chamfered section
  k.part('slide');
  const S = [[-0.0128, 0.036], [0.0128, 0.036], [0.0128, 0.056], [0.0085, 0.0645], [-0.0085, 0.0645], [-0.0128, 0.056]];
  sect(k, 'slide', m.steel, S, { u0: -0.082, u1: 0.106, bevel: 0.0009 });
  // front of slide chamfer ring
  sect(k, 'slide', m.worn, [[-0.0122, 0.037], [0.0122, 0.037], [0.0122, 0.0555], [0.008, 0.0636], [-0.008, 0.0636], [-0.0122, 0.0555]], { u0: 0.104, u1: 0.1075, bevel: 0.0004 });
  for (const sx of [-1, 1]) box(k, 'slide', m.worn, { w: 0.0016, h: 0.0012, l: 0.186, u: 0.012, v: 0.0565, x: sx * 0.0124, rz: sx * 0.9 }); // worn chamfer edges
  // serrations (rear + front)
  for (let i = 0; i < 9; i++) box(k, 'slide', m.steel, { w: 0.0278, h: 0.017, l: 0.0016, u: -0.076 + i * 0.0034, v: 0.047 });
  for (let i = 0; i < 6; i++) box(k, 'slide', m.steel, { w: 0.0278, h: 0.014, l: 0.0016, u: 0.074 + i * 0.0034, v: 0.048 });
  // ejection port + barrel hood
  box(k, 'slide', m.black, { w: 0.017, h: 0.0115, l: 0.032, u: 0.012, v: 0.0595, x: 0.003 });
  box(k, 'slide', m.worn, { w: 0.0118, h: 0.0042, l: 0.03, u: 0.011, v: 0.0628, x: 0.0 });
  box(k, 'slide', m.brass, { w: 0.0034, h: 0.003, l: 0.004, u: -0.002, v: 0.0634, x: 0.0045 }); // loaded chamber hint
  // extractor (right)
  box(k, 'slide', m.worn, { w: 0.0016, h: 0.0035, l: 0.022, u: -0.014, v: 0.053, x: 0.0132 });
  // rear plate
  box(k, 'slide', m.steelDark, { w: 0.019, h: 0.018, l: 0.0018, u: -0.0825, v: 0.05 });
  cyl(k, 'slide', m.worn, { r: 0.002, u0: -0.0845, u1: -0.082, v: 0.047, seg: 8 }); // striker indicator
  // rear sight (dovetail) with two tritium dots
  prof(k, 'slide', m.steelDark, [[-0.074, 0.064], [-0.062, 0.064], [-0.063, 0.0668], [-0.074, 0.0668]], { w: 0.017, bevel: 0.0003 });
  for (const s of [-1, 1]) prof(k, 'slide', m.steelDark, [[-0.074, 0.066], [-0.063, 0.066], [-0.065, 0.0712], [-0.07, 0.0718], [-0.074, 0.0712]], { w: 0.0062, x: s * 0.0054, bevel: 0.0002 });
  for (const s of [-1, 1]) tritium(k, 'slide', m.tritium, { u: -0.0745, v: 0.0685, x: s * 0.0055 });
  // front sight
  prof(k, 'slide', m.steelDark, [[0.092, 0.064], [0.101, 0.064], [0.0995, 0.0705], [0.0935, 0.0705]], { w: 0.0034, bevel: 0.0002 });
  tritium(k, 'slide', m.tritiumO, { u: 0.0932, v: 0.0685 });
  // barrel crown + bore + recoil spring guide
  cyl(k, 'body', m.worn, { r: 0.0068, u0: 0.1, u1: 0.1085, v: BORE, seg: 18 });
  cyl(k, 'body', m.black, { r: 0.0045, u0: 0.1, u1: 0.1089, v: BORE, seg: 14 });
  cyl(k, 'body', m.steelDark, { r: 0.0042, u0: 0.1, u1: 0.1065, v: 0.0275, seg: 12 });
  return { muzzle: [0.11, BORE], eject: [0.012, 0.062, 0.01], aim: [-0.068, 0.0702], length: 0.21 };
}

// ───────────────────────── SMG ─────────────────────────
function smg(k, m) {
  const BORE = 0.05;
  // receiver section (chamfered box)
  const R = [[-0.0165, 0.022], [0.0165, 0.022], [0.0165, 0.066], [0.0115, 0.074], [-0.0115, 0.074], [-0.0165, 0.066]];
  sect(k, 'body', m.steel, R, { u0: -0.13, u1: 0.145, bevel: 0.0012 });
  // reinforcement ribs along sides
  for (const s of [-1, 1]) {
    box(k, 'body', m.steel, { w: 0.003, h: 0.005, l: 0.23, u: 0.0, v: 0.032, x: s * 0.0172 });
    box(k, 'body', m.steelDark, { w: 0.002, h: 0.003, l: 0.09, u: 0.07, v: 0.064, x: s * 0.0168 });
  }
  // charging slot (left) + ejection port (right)
  box(k, 'body', m.black, { w: 0.003, h: 0.005, l: 0.12, u: 0.06, v: 0.062, x: -0.016 });
  box(k, 'body', m.black, { w: 0.003, h: 0.014, l: 0.042, u: 0.035, v: 0.052, x: 0.0162 });
  box(k, 'body', m.worn, { w: 0.002, h: 0.009, l: 0.036, u: 0.033, v: 0.052, x: 0.0158 }); // bolt face
  // top rail full length
  rail(k, 'body', m.steelDark, { u0: -0.12, u1: 0.25, v: 0.074 });
  // handguard octagon with vents + bottom rail
  const oct = [];
  for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; oct.push([Math.cos(a) * 0.0235, BORE + Math.sin(a) * 0.0235]); }
  sect(k, 'body', m.polymer, oct, { u0: 0.145, u1: 0.27, bevel: 0.001 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    box(k, 'body', m.black, { w: 0.004, h: 0.008, l: 0.018, u: 0.165 + i * 0.026, v: BORE, x: s * 0.0222 });
    box(k, 'body', m.black, { w: 0.004, h: 0.007, l: 0.016, u: 0.165 + i * 0.026, v: BORE - 0.0158, x: s * 0.0158, rz: s * Math.PI / 4 });
  }
  rail(k, 'body', m.steelDark, { u0: 0.15, u1: 0.265, v: BORE - 0.023, ang: Math.PI, w: 0.019 });
  // barrel + slotted flash hider + bore
  cyl(k, 'body', m.steel, { r: 0.0075, u0: 0.27, u1: 0.3, v: BORE });
  cyl(k, 'body', m.steelDark, { r: 0.0112, u0: 0.296, u1: 0.345, v: BORE, seg: 18 });
  cyl(k, 'body', m.worn, { r: 0.0118, u0: 0.296, u1: 0.302, v: BORE, seg: 18 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    box(k, 'body', m.black, { w: 0.0035, h: 0.006, l: 0.028, u: 0.333, v: BORE + Math.sin(a) * 0.0095, x: Math.cos(a) * 0.0095, rz: a });
  }
  cyl(k, 'body', m.black, { r: 0.0068, u0: 0.3, u1: 0.3455, v: BORE, seg: 14 });
  // lower frame + magwell
  prof(k, 'body', m.polymer, [[-0.075, 0.024], [0.11, 0.024], [0.11, 0.014], [0.085, 0.008], [0.084, -0.03], ['q', 0.083, -0.036, 0.076, -0.036],
    [0.034, -0.036], ['q', 0.028, -0.034, 0.028, -0.028], [0.027, 0.008], [-0.06, 0.008], [-0.075, 0.016]], { w: 0.03, bevel: 0.001 });
  for (let i = 0; i < 4; i++) box(k, 'body', m.polymer, { w: 0.031, h: 0.0022, l: 0.05, u: 0.056, v: -0.006 - i * 0.007 }); // magwell ribs
  // pistol grip with finger grooves
  prof(k, 'body', m.polymer, [[-0.018, 0.01], ['q', -0.022, -0.01, -0.024, -0.02], ['q', -0.02, -0.03, -0.028, -0.04], ['q', -0.025, -0.052, -0.033, -0.062],
    ['q', -0.031, -0.074, -0.04, -0.084], ['q', -0.045, -0.092, -0.056, -0.092], [-0.07, -0.09], ['q', -0.08, -0.086, -0.076, -0.074], [-0.064, 0.008]], { w: 0.03, bevel: 0.0013 });
  for (const s of [-1, 1]) prof(k, 'body', m.grip, [[-0.026, 0.0], [-0.04, -0.076], [-0.07, -0.076], [-0.06, 0.0]], { w: 0.0016, x: s * 0.0148, bevel: 0.0003 });
  triggerGuard(k, m, { u0: -0.022, u1: 0.026, vTop: 0.009, vBot: -0.026, w: 0.011 });
  trigger(k, m, { u: 0.002, vTop: 0.009, len: 0.02 });
  // selector (left), mag release, pins
  prof(k, 'body', m.steelDark, [[-0.055, 0.04], [-0.04, 0.046], [-0.038, 0.042], [-0.052, 0.035]], { w: 0.002, x: -0.0178, bevel: 0.0003 });
  cylX(k, 'body', m.worn, { r: 0.004, len: 0.002, u: -0.052, v: 0.038, x: -0.0178, seg: 12 });
  cylX(k, 'body', m.steelDark, { r: 0.0032, len: 0.034, u: 0.03, v: 0.012, seg: 10 });
  screwX(k, 'body', m, { u: -0.09, v: 0.045, x: 0.0168 });
  screwX(k, 'body', m, { u: 0.12, v: 0.03, x: 0.0168 });
  // collapsed stock: two rods + butt plate + rubber pad
  for (const vv of [0.064, 0.032]) cyl(k, 'body', m.worn, { r: 0.0042, u0: -0.305, u1: -0.12, v: vv, x: 0, seg: 10 });
  prof(k, 'body', m.polymer, [[-0.296, 0.082], [-0.306, 0.082], [-0.312, 0.072], [-0.312, -0.03], [-0.306, -0.038], [-0.296, -0.038], [-0.3, 0.0]], { w: 0.034, bevel: 0.0015 });
  prof(k, 'body', m.rubber, [[-0.311, 0.076], [-0.32, 0.074], [-0.32, -0.032], [-0.311, -0.034]], { w: 0.033, bevel: 0.001 });
  box(k, 'body', m.steelDark, { w: 0.03, h: 0.012, l: 0.012, u: -0.13, v: 0.048 }); // stock hinge block
  // rear diopter sight + front hooded post
  box(k, 'body', m.steelDark, { w: 0.018, h: 0.008, l: 0.016, u: -0.1, v: 0.085 });
  sect(k, 'body', m.steelDark, [[-0.008, 0.088], [0.008, 0.088], [0.008, 0.104], [-0.008, 0.104]], { u0: -0.103, u1: -0.097, bevel: 0.0003, holes: [circlePath(0, 0.098, 0.0026)] });
  torusZ(k, 'body', m.steelDark, { R: 0.0055, r: 0.0018, u: -0.1, v: 0.098 });
  box(k, 'body', m.steelDark, { w: 0.022, h: 0.008, l: 0.008, u: 0.235, v: 0.085 });
  for (const s of [-1, 1]) box(k, 'body', m.steelDark, { w: 0.002, h: 0.016, l: 0.008, u: 0.235, v: 0.095, x: s * 0.0095 });
  box(k, 'body', m.steelDark, { w: 0.0022, h: 0.012, l: 0.003, u: 0.235, v: 0.093 });
  tritium(k, 'body', m.tritiumO, { u: 0.233, v: 0.0985, r: 0.0009 });
  // magazine (straight stick)
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[0.033, 0.03], [0.076, 0.03], [0.082, -0.165], [0.041, -0.165]], { w: 0.021, bevel: 0.0006 });
  for (const s of [-1, 1]) prof(k, 'mag', m.steelDark, [[0.043, -0.04], [0.068, -0.04], [0.072, -0.155], [0.047, -0.155]], { w: 0.0012, x: s * 0.0108, bevel: 0.0002 });
  prof(k, 'mag', m.polymer, [[0.038, -0.164], [0.086, -0.164], ['q', 0.088, -0.174, 0.08, -0.175], [0.042, -0.175], ['q', 0.034, -0.172, 0.038, -0.164]], { w: 0.027, bevel: 0.0008 });
  witness(k, 'mag', m, { u: 0.062, v0: -0.05, step: 0.02, n: 5, x: 0.0118 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.018, u: 0.052, v: 0.032 });
  // charging handle (slide)
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.008, h: 0.004, l: 0.008, u: 0.11, v: 0.062, x: -0.019 });
  cylX(k, 'slide', m.worn, { r: 0.0042, r2: 0.005, len: 0.012, u: 0.11, v: 0.062, x: -0.028, seg: 12 });
  return { muzzle: [0.346, BORE], eject: [0.035, 0.055, 0.02], aim: [-0.1, 0.098], length: 0.665 };
}

// ───────────────────────── ASSAULT RIFLE ─────────────────────────
function rifle(k, m) {
  const BORE = 0.05;
  // upper receiver (flat top)
  sect(k, 'body', m.alloy, [[-0.0165, 0.03], [0.0165, 0.03], [0.0165, 0.066], [0.012, 0.072], [-0.012, 0.072], [-0.0165, 0.066]], { u0: -0.13, u1: 0.142, bevel: 0.001 });
  rail(k, 'body', m.alloy, { u0: -0.125, u1: 0.45, v: 0.072, w: 0.021 });
  // ejection port, dust cover, brass deflector, forward assist
  box(k, 'body', m.black, { w: 0.003, h: 0.013, l: 0.05, u: 0.01, v: 0.05, x: 0.0162 });
  box(k, 'body', m.worn, { w: 0.002, h: 0.009, l: 0.044, u: 0.008, v: 0.05, x: 0.0158 });
  prof(k, 'body', m.alloy, [[-0.035, 0.034], [-0.012, 0.034], [-0.016, 0.066], [-0.035, 0.066]], { w: 0.007, x: 0.018, bevel: 0.0015 });
  cylX(k, 'body', m.alloy, { r: 0.0075, len: 0.022, u: -0.065, v: 0.058, x: 0.018, seg: 14 });
  cylX(k, 'body', m.worn, { r: 0.0068, len: 0.005, u: -0.065, v: 0.058, x: 0.03, seg: 14 });
  // lower receiver with magwell
  prof(k, 'body', m.alloy, [[-0.13, 0.031], [0.138, 0.031], [0.138, 0.016], ['q', 0.13, 0.008, 0.11, 0.006], [0.104, -0.036],
    [0.037, -0.036], [0.034, 0.004], [-0.055, 0.004], ['q', -0.09, 0.0, -0.11, 0.006], [-0.13, 0.016]], { w: 0.03, bevel: 0.0012 });
  for (const s of [-1, 1]) box(k, 'body', m.alloy, { w: 0.002, h: 0.003, l: 0.068, u: 0.07, v: -0.03, x: s * 0.0155 }); // flared magwell lip
  // controls
  prof(k, 'body', m.steelDark, [[-0.06, 0.02], [-0.04, 0.027], [-0.038, 0.022], [-0.058, 0.014]], { w: 0.002, x: -0.017, bevel: 0.0003 });
  cylX(k, 'body', m.worn, { r: 0.0045, len: 0.002, u: -0.057, v: 0.017, x: -0.017, seg: 12 });
  prof(k, 'body', m.steelDark, [[0.02, 0.026], [0.03, 0.03], [0.034, 0.005], [0.026, 0.004]], { w: 0.002, x: -0.017, bevel: 0.0003 }); // bolt catch
  cylX(k, 'body', m.steelDark, { r: 0.0042, len: 0.004, u: 0.03, v: 0.009, x: 0.016, seg: 12 }); // mag release
  screwX(k, 'body', m, { u: 0.12, v: 0.024, x: 0.0155, r: 0.0026 });
  screwX(k, 'body', m, { u: -0.11, v: 0.024, x: 0.0155, r: 0.0026 });
  triggerGuard(k, m, { u0: -0.026, u1: 0.034, vTop: 0.005, vBot: -0.025, w: 0.012, mat: m.alloy });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02 });
  // pistol grip
  prof(k, 'body', m.polymer, [[-0.025, 0.008], ['q', -0.03, -0.02, -0.04, -0.04], ['q', -0.036, -0.055, -0.048, -0.074],
    ['q', -0.052, -0.088, -0.064, -0.09], [-0.08, -0.088], ['q', -0.089, -0.084, -0.085, -0.072], [-0.064, 0.004]], { w: 0.028, bevel: 0.0014 });
  for (const s of [-1, 1]) prof(k, 'body', m.grip, [[-0.032, -0.006], [-0.05, -0.078], [-0.078, -0.078], [-0.062, -0.004]], { w: 0.0016, x: s * 0.0138, bevel: 0.0003 });
  // handguard: octagon with M-LOK slots
  const R = 0.0245;
  const oct = [];
  for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; oct.push([Math.cos(a) * R, BORE + Math.sin(a) * R]); }
  sect(k, 'body', m.alloy, oct, { u0: 0.142, u1: 0.452, bevel: 0.0012 });
  const flat = R * Math.cos(Math.PI / 8);
  for (const a of [0, Math.PI, -Math.PI / 2, -Math.PI / 4, -3 * Math.PI / 4, Math.PI / 4, 3 * Math.PI / 4]) {
    for (let i = 0; i < 5; i++) {
      box(k, 'body', m.black, { w: 0.003, h: 0.0068, l: 0.032, u: 0.175 + i * 0.056, v: BORE + Math.sin(a) * flat, x: Math.cos(a) * flat, rz: a });
    }
  }
  for (const s of [-1, 1]) box(k, 'body', m.alloy, { w: 0.008, h: 0.004, l: 0.01, u: 0.15, v: BORE, x: s * 0.025 }); // QD bosses
  cyl(k, 'body', m.alloy, { r: 0.027, u0: 0.14, u1: 0.152, v: BORE, seg: 20 }); // barrel nut ring
  // barrel, gas block peek, muzzle brake
  cyl(k, 'body', m.steel, { r: 0.0088, u0: 0.452, u1: 0.535, v: BORE, seg: 16 });
  cyl(k, 'body', m.steelDark, { r: 0.0135, u0: 0.532, u1: 0.6, v: BORE, seg: 12 });
  cyl(k, 'body', m.worn, { r: 0.0139, u0: 0.596, u1: 0.601, v: BORE, seg: 12 });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    box(k, 'body', m.black, { w: 0.01, h: 0.0072, l: 0.0085, u: 0.545 + i * 0.016, v: BORE, x: s * 0.0095 });
  }
  for (let i = 0; i < 3; i++) cylY(k, 'body', m.black, { r: 0.0022, len: 0.012, u: 0.548 + i * 0.016, v: BORE + 0.009, seg: 8 });
  cyl(k, 'body', m.black, { r: 0.0068, u0: 0.55, u1: 0.6015, v: BORE, seg: 14 });
  // buffer tube + stock + buttpad
  cyl(k, 'body', m.steelDark, { r: 0.0148, u0: -0.33, u1: -0.128, v: BORE, seg: 16 });
  cyl(k, 'body', m.alloy, { r: 0.0165, u0: -0.14, u1: -0.13, v: BORE, seg: 16 }); // castle nut
  for (let i = 0; i < 6; i++) box(k, 'body', m.black, { w: 0.003, h: 0.003, l: 0.006, u: -0.135, v: BORE + Math.sin(i) * 0.0165, x: Math.cos(i) * 0.0165, rz: i });
  prof(k, 'body', m.polymer, [[-0.205, 0.07], ['q', -0.22, 0.076, -0.26, 0.077], [-0.33, 0.077], [-0.336, 0.07], [-0.336, -0.052],
    ['q', -0.33, -0.058, -0.318, -0.052], [-0.255, 0.012], ['q', -0.23, 0.028, -0.205, 0.03]],
  { w: 0.034, bevel: 0.0016, holes: [[[-0.272, 0.058], [-0.316, 0.06], [-0.318, -0.028], [-0.3, -0.02]]] });
  cylX(k, 'body', m.worn, { r: 0.0045, len: 0.038, u: -0.24, v: 0.0255, seg: 10 }); // QD sling cup
  prof(k, 'body', m.rubber, [[-0.334, 0.074], [-0.346, 0.074], [-0.346, -0.05], [-0.334, -0.053]], { w: 0.035, bevel: 0.0012 });
  box(k, 'body', m.polymer, { w: 0.01, h: 0.012, l: 0.03, u: -0.22, v: 0.03 }); // adjustment lever
  // flip-up sights
  box(k, 'body', m.steelDark, { w: 0.02, h: 0.008, l: 0.03, u: -0.105, v: 0.08 });
  sect(k, 'body', m.steelDark, [[-0.0085, 0.083], [0.0085, 0.083], [0.0085, 0.101], [-0.0085, 0.101]], { u0: -0.108, u1: -0.102, bevel: 0.0003, holes: [circlePath(0, 0.096, 0.0024)] });
  torusZ(k, 'body', m.steelDark, { R: 0.0045, r: 0.0016, u: -0.105, v: 0.096 });
  for (const s of [-1, 1]) box(k, 'body', m.steelDark, { w: 0.0025, h: 0.01, l: 0.005, u: -0.12, v: 0.086, x: s * 0.008 });
  box(k, 'body', m.steelDark, { w: 0.02, h: 0.008, l: 0.02, u: 0.43, v: 0.08 });
  for (const s of [-1, 1]) box(k, 'body', m.steelDark, { w: 0.002, h: 0.02, l: 0.006, u: 0.43, v: 0.092, x: s * 0.0085 });
  box(k, 'body', m.steelDark, { w: 0.0024, h: 0.014, l: 0.003, u: 0.43, v: 0.091 });
  tritium(k, 'body', m.tritiumO, { u: 0.428, v: 0.0965, r: 0.0009 });
  // curved magazine with raised ribs
  k.part('mag');
  const magPts = [[0.04, 0.03], [0.1, 0.03], ['q', 0.104, -0.08, 0.152, -0.165], [0.096, -0.182], ['q', 0.052, -0.09, 0.04, 0.03]];
  prof(k, 'mag', m.polymer, magPts, { w: 0.023, bevel: 0.0008, seg: 10 });
  for (const s of [-1, 1]) prof(k, 'mag', m.polymer, [[0.05, -0.01], [0.09, -0.01], ['q', 0.096, -0.085, 0.134, -0.152], [0.104, -0.162], ['q', 0.066, -0.09, 0.05, -0.01]], { w: 0.0014, x: s * 0.012, bevel: 0.0003, seg: 10 });
  for (let i = 0; i < 4; i++) box(k, 'mag', m.polymer, { w: 0.0262, h: 0.0022, l: 0.004, u: 0.044 + i * 0.002, v: 0.02 - i * 0.004 });
  prof(k, 'mag', m.polymer, [[0.094, -0.18], [0.155, -0.163], ['q', 0.162, -0.17, 0.157, -0.177], [0.098, -0.193], ['q', 0.09, -0.19, 0.094, -0.18]], { w: 0.028, bevel: 0.001 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.025, u: 0.068, v: 0.031 });
  // charging handle (T) — slide
  k.part('slide');
  prof(k, 'slide', m.alloy, [[-0.128, 0.066], [-0.09, 0.066], [-0.09, 0.071], [-0.128, 0.071]], { w: 0.009, bevel: 0.0004 });
  prof(k, 'slide', m.alloy, [[-0.138, 0.064], [-0.126, 0.064], [-0.126, 0.073], [-0.138, 0.073]], { w: 0.036, bevel: 0.0012 });
  box(k, 'slide', m.worn, { w: 0.004, h: 0.007, l: 0.008, u: -0.131, v: 0.0685, x: -0.019 }); // latch
  return { muzzle: [0.602, BORE], eject: [0.01, 0.052, 0.02], aim: [-0.105, 0.096], length: 0.948 };
}

// ───────────────────────── PUMP SHOTGUN ─────────────────────────
function shotgun(k, m) {
  const BORE = 0.058, TUBE = 0.033;
  // receiver (rounded top)
  prof(k, 'body', m.steel, [[-0.1, 0.07], ['q', -0.088, 0.08, -0.06, 0.08], [0.12, 0.08], [0.122, 0.074], [0.122, 0.018],
    [0.04, 0.016], [-0.06, 0.016], ['q', -0.09, 0.018, -0.1, 0.035]], { w: 0.032, bevel: 0.0014 });
  for (let i = 0; i < 14; i++) box(k, 'body', m.steel, { w: 0.006, h: 0.0012, l: 0.0014, u: -0.04 + i * 0.011, v: 0.0812 }); // top serrations
  box(k, 'body', m.black, { w: 0.003, h: 0.022, l: 0.062, u: 0.05, v: 0.054, x: 0.0162 }); // ejection port
  box(k, 'body', m.worn, { w: 0.002, h: 0.016, l: 0.055, u: 0.048, v: 0.054, x: 0.0158 });
  box(k, 'body', m.black, { w: 0.024, h: 0.003, l: 0.07, u: 0.05, v: 0.0155 });  // loading port
  box(k, 'body', m.worn, { w: 0.018, h: 0.002, l: 0.05, u: 0.05, v: 0.016 });     // shell lifter
  screwX(k, 'body', m, { u: -0.05, v: 0.026, x: 0.0162 });
  screwX(k, 'body', m, { u: 0.02, v: 0.026, x: 0.0162 });
  cylX(k, 'body', m.worn, { r: 0.0036, len: 0.036, u: -0.075, v: 0.031, seg: 12 }); // crossbolt safety
  box(k, 'body', m.steelDark, { w: 0.004, h: 0.006, l: 0.01, u: -0.065, v: 0.017, x: -0.012 }); // action release
  // side saddle with 4 shells (left)
  prof(k, 'body', m.polymer, [[-0.03, 0.022], [0.06, 0.022], [0.06, 0.074], [-0.03, 0.074]], { w: 0.003, x: -0.0182, bevel: 0.0006 });
  for (let i = 0; i < 4; i++) {
    const u = -0.018 + i * 0.022;
    cylY(k, 'body', m.shell, { r: 0.0098, len: 0.046, u, v: 0.05, x: -0.03, seg: 14 });
    cylY(k, 'body', m.brass, { r: 0.0104, len: 0.012, u, v: 0.024, x: -0.03, seg: 14 });
    cylY(k, 'body', m.brass, { r: 0.0112, len: 0.0015, u, v: 0.0176, x: -0.03, seg: 14 });
    box(k, 'body', m.polymer, { w: 0.006, h: 0.004, l: 0.02, u, v: 0.04, x: -0.0215 });
  }
  // barrel + vent rib + bead
  cyl(k, 'body', m.steel, { r: 0.0112, r2: 0.0105, u0: 0.12, u1: 0.58, v: BORE, seg: 20 });
  cyl(k, 'body', m.worn, { r: 0.0108, u0: 0.576, u1: 0.581, v: BORE, seg: 20 });
  cyl(k, 'body', m.black, { r: 0.0088, u0: 0.56, u1: 0.5815, v: BORE, seg: 16 });
  box(k, 'body', m.steel, { w: 0.0085, h: 0.0018, l: 0.46, u: 0.35, v: 0.0745 });
  for (let u = 0.14; u < 0.57; u += 0.03) box(k, 'body', m.steel, { w: 0.0045, h: 0.006, l: 0.004, u, v: 0.0705 });
  sphere(k, 'body', m.bead, { r: 0.0026, u: 0.572, v: 0.0775, seg: 10 });
  // magazine tube + cap + barrel band
  cyl(k, 'body', m.steel, { r: 0.0098, u0: 0.12, u1: 0.525, v: TUBE, seg: 18 });
  lathe(k, 'body', m.steelDark, [[0, 0.525], [0.0112, 0.525], [0.0115, 0.53], [0.0115, 0.548], [0.0095, 0.552], [0, 0.552]], { v: TUBE, seg: 18 });
  for (let i = 0; i < 6; i++) box(k, 'body', m.steelDark, { w: 0.002, h: 0.002, l: 0.02, u: 0.538, v: TUBE + Math.sin(i * 1.047) * 0.0115, x: Math.cos(i * 1.047) * 0.0115, rz: i * 1.047 });
  prof(k, 'body', m.steelDark, [[0.505, 0.022], [0.52, 0.022], [0.52, 0.07], [0.505, 0.07]], { w: 0.024, bevel: 0.0015 });
  cylX(k, 'body', m.worn, { r: 0.0022, len: 0.026, u: 0.512, v: 0.046, seg: 8 });
  // stock (wood) + checkered wrist + buttpad + sling stud
  prof(k, 'body', m.wood, [[-0.098, 0.07], ['q', -0.13, 0.068, -0.16, 0.062], ['q', -0.3, 0.07, -0.405, 0.082], [-0.41, 0.08], [-0.412, -0.07],
    [-0.39, -0.072], ['q', -0.24, -0.04, -0.165, -0.002], ['q', -0.13, 0.0, -0.11, 0.0], ['q', -0.098, 0.006, -0.098, 0.02]], { w: 0.036, bevel: 0.0025, seg: 10 });
  for (const s of [-1, 1]) prof(k, 'body', m.woodCheck, [[-0.11, 0.058], [-0.17, 0.055], [-0.185, 0.008], [-0.12, 0.01]], { w: 0.0012, x: s * 0.0185, bevel: 0.0003 });
  prof(k, 'body', m.rubber, [[-0.409, 0.082], [-0.425, 0.084], ['q', -0.428, 0.0, -0.425, -0.074], [-0.411, -0.072]], { w: 0.037, bevel: 0.0015 });
  box(k, 'body', m.polymer, { w: 0.038, h: 0.003, l: 0.003, u: -0.409, v: 0.004 }); // spacer line
  cylY(k, 'body', m.worn, { r: 0.0035, len: 0.008, u: -0.33, v: -0.058, seg: 10 });
  triggerGuard(k, m, { u0: -0.05, u1: 0.012, vTop: 0.017, vBot: -0.018, w: 0.012, mat: m.steelDark });
  trigger(k, m, { u: -0.018, vTop: 0.017, len: 0.022, mat: m.worn });
  // pump fore-end (wood, ribbed) + action bars
  k.part('pump', 0.27, TUBE);
  const PU = 0.27;
  const lp = [[0, PU - 0.085], [0.0145, PU - 0.085], [0.0185, PU - 0.078]];
  for (let i = 0; i < 9; i++) {
    const u = PU - 0.07 + i * 0.016;
    lp.push([0.0198, u], [0.0198, u + 0.009], [0.0178, u + 0.011], [0.0178, u + 0.014], [0.0198, u + 0.016]);
  }
  lp.push([0.0185, PU + 0.08], [0.0145, PU + 0.087], [0, PU + 0.087]);
  lathe(k, 'pump', m.wood, lp, { v: TUBE, seg: 22 });
  for (const s of [-1, 1]) box(k, 'pump', m.worn, { w: 0.0022, h: 0.005, l: 0.11, u: 0.17, v: 0.036, x: s * 0.0115 });
  cyl(k, 'pump', m.steelDark, { r: 0.0108, u0: PU - 0.09, u1: PU - 0.084, v: TUBE, seg: 18 });
  return { muzzle: [0.582, BORE], eject: [0.05, 0.058, 0.02], aim: [-0.06, 0.0828], length: 1.007 };
}

// ───────────────────────── SNIPER (bolt action + scope) ─────────────────────────
function sniper(k, m) {
  const BORE = 0.04, SC = 0.1;
  // chassis stock (tan, stippled grip areas)
  prof(k, 'body', m.tanSmooth, [[0.36, 0.028], [0.13, 0.03], [-0.14, 0.03], ['q', -0.16, 0.03, -0.175, 0.012], ['q', -0.2, 0.0, -0.225, 0.04],
    ['q', -0.25, 0.058, -0.3, 0.058], [-0.44, 0.058], [-0.452, 0.054], [-0.452, -0.078], ['q', -0.44, -0.088, -0.42, -0.088],
    ['q', -0.32, -0.07, -0.25, -0.04], ['q', -0.19, -0.028, -0.165, -0.06], [-0.155, -0.098], ['q', -0.15, -0.106, -0.138, -0.104],
    [-0.12, -0.1], ['q', -0.112, -0.095, -0.115, -0.085], [-0.1, -0.012], ['q', -0.09, 0.002, -0.06, 0.002], [0.33, 0.004], ['q', 0.36, 0.006, 0.36, 0.028]],
    { w: 0.042, bevel: 0.0025, seg: 10, holes: [[[-0.14, -0.002], ['q', -0.152, -0.002, -0.156, -0.02], [-0.162, -0.05], ['q', -0.15, -0.054, -0.13, -0.05], ['q', -0.122, -0.03, -0.14, -0.002]]] });
  for (const s of [-1, 1]) {
    prof(k, 'body', m.tan, [[-0.12, -0.03], [-0.165, -0.065], [-0.16, -0.095], [-0.122, -0.092]], { w: 0.0014, x: s * 0.0205, bevel: 0.0003 });
    prof(k, 'body', m.tan, [[0.06, 0.024], [0.3, 0.024], [0.3, 0.008], [0.06, 0.008]], { w: 0.0014, x: s * 0.0205, bevel: 0.0003 });
  }
  // forend vents
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.003, h: 0.009, l: 0.026, u: 0.1 + i * 0.045, v: 0.017, x: s * 0.0206 });
  rail(k, 'body', m.steelDark, { u0: 0.22, u1: 0.34, v: 0.004, ang: Math.PI, w: 0.02 });
  // cheek riser + knobs, buttpad, spacers, sling studs
  prof(k, 'body', m.tanSmooth, [[-0.26, 0.058], [-0.42, 0.058], [-0.42, 0.074], ['q', -0.34, 0.078, -0.27, 0.072]], { w: 0.03, bevel: 0.0018 });
  for (const s of [-1, 1]) cylX(k, 'body', m.worn, { r: 0.004, len: 0.004, u: -0.3, v: 0.05, x: s * 0.0215, seg: 12 });
  for (let i = 0; i < 2; i++) prof(k, 'body', m.polymer, [[-0.452 - i * 0.006, 0.054], [-0.457 - i * 0.006, 0.054], [-0.457 - i * 0.006, -0.08], [-0.452 - i * 0.006, -0.08]], { w: 0.04, bevel: 0.0006 });
  prof(k, 'body', m.rubber, [[-0.468, 0.058], [-0.48, 0.058], ['q', -0.484, -0.012, -0.48, -0.086], [-0.468, -0.086]], { w: 0.041, bevel: 0.0014 });
  cylY(k, 'body', m.worn, { r: 0.0035, len: 0.008, u: 0.3, v: 0.0, seg: 10 });
  cylY(k, 'body', m.worn, { r: 0.0035, len: 0.008, u: -0.39, v: -0.084, seg: 10 });
  // receiver + rail + recoil lug + port
  cyl(k, 'body', m.steel, { r: 0.0172, u0: -0.13, u1: 0.13, v: BORE, seg: 22 });
  rail(k, 'body', m.steelDark, { u0: -0.125, u1: 0.14, v: BORE + 0.0155, w: 0.021 });
  box(k, 'body', m.black, { w: 0.004, h: 0.011, l: 0.07, u: 0.0, v: BORE + 0.006, x: 0.0158 });
  box(k, 'body', m.worn, { w: 0.003, h: 0.008, l: 0.064, u: 0.0, v: BORE + 0.006, x: 0.0152 }); // bolt body visible in port
  box(k, 'body', m.black, { w: 0.004, h: 0.006, l: 0.03, u: -0.095, v: BORE + 0.006, x: 0.016 }); // bolt handle notch
  screwX(k, 'body', m, { u: 0.08, v: 0.028, x: 0.0212 });
  screwX(k, 'body', m, { u: -0.11, v: 0.028, x: 0.0212 });
  // heavy fluted barrel + brake
  cyl(k, 'body', m.steel, { r: 0.0135, r2: 0.0098, u0: 0.13, u1: 0.645, v: BORE, seg: 20 });
  cyl(k, 'body', m.steel, { r: 0.0152, u0: 0.128, u1: 0.142, v: BORE, seg: 20 }); // barrel nut
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + Math.PI / 6;
    const geoU0 = 0.2, geoU1 = 0.56;
    box(k, 'body', m.steelDark, { w: 0.0034, h: 0.0034, l: geoU1 - geoU0, u: (geoU0 + geoU1) / 2, v: BORE + Math.sin(a) * 0.0103, x: Math.cos(a) * 0.0103, rz: a + Math.PI / 4 });
  }
  cyl(k, 'body', m.steelDark, { r: 0.0148, u0: 0.643, u1: 0.712, v: BORE, seg: 6 });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.01, h: 0.0075, l: 0.009, u: 0.656 + i * 0.014, v: BORE, x: s * 0.01 });
  cyl(k, 'body', m.black, { r: 0.0058, u0: 0.66, u1: 0.7125, v: BORE, seg: 12 });
  cyl(k, 'body', m.worn, { r: 0.015, u0: 0.709, u1: 0.712, v: BORE, seg: 6 });
  // detachable box magazine + release + trigger
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[-0.045, 0.012], [0.02, 0.012], [0.024, -0.05], [-0.041, -0.05]], { w: 0.026, bevel: 0.0008 });
  prof(k, 'mag', m.polymer, [[-0.043, -0.048], [0.026, -0.048], [0.026, -0.058], [-0.043, -0.058]], { w: 0.03, bevel: 0.001 });
  witness(k, 'mag', m, { u: -0.03, v0: -0.01, step: 0.012, n: 3, x: 0.0132 });
  prof(k, 'body', m.steelDark, [[0.03, 0.004], [0.042, 0.004], [0.04, -0.012], [0.034, -0.016]], { w: 0.014, bevel: 0.0005 });
  triggerGuard(k, m, { u0: -0.1, u1: -0.05, vTop: 0.003, vBot: -0.032, w: 0.012, mat: m.steelDark });
  trigger(k, m, { u: -0.074, vTop: 0.003, len: 0.02, mat: m.worn });
  // folded bipod
  box(k, 'body', m.steelDark, { w: 0.03, h: 0.012, l: 0.02, u: 0.31, v: -0.006 });
  for (const s of [-1, 1]) {
    cyl(k, 'body', m.steelDark, { r: 0.0045, u0: 0.17, u1: 0.31, v: -0.012, x: s * 0.009, seg: 10 });
    cyl(k, 'body', m.worn, { r: 0.0036, u0: 0.145, u1: 0.18, v: -0.012, x: s * 0.009, seg: 10 });
    sphere(k, 'body', m.rubber, { r: 0.0055, u: 0.143, v: -0.012, x: s * 0.009, seg: 10 });
  }
  // scope: rings, tube, bells, turrets, lenses
  for (const u of [-0.06, 0.095]) {
    box(k, 'body', m.steelDark, { w: 0.026, h: 0.02, l: 0.016, u, v: BORE + 0.03 });
    cyl(k, 'body', m.steelDark, { r: 0.0158, u0: u - 0.008, u1: u + 0.008, v: SC, seg: 22 });
    for (const s of [-1, 1]) {
      box(k, 'body', m.steelDark, { w: 0.007, h: 0.004, l: 0.016, u, v: SC, x: s * 0.0162 });
      cylY(k, 'body', m.worn, { r: 0.0018, len: 0.006, u: u + 0.004, v: SC + 0.002, x: s * 0.0163, seg: 8 });
      cylY(k, 'body', m.worn, { r: 0.0018, len: 0.006, u: u - 0.004, v: SC + 0.002, x: s * 0.0163, seg: 8 });
    }
    cylX(k, 'body', m.worn, { r: 0.0028, len: 0.004, u, v: BORE + 0.025, x: 0.0145, seg: 10 }); // clamp nut
  }
  cyl(k, 'body', m.steel, { r: 0.0127, u0: -0.1, u1: 0.16, v: SC, seg: 24 });
  lathe(k, 'body', m.steel, [[0, -0.232], [0.0175, -0.232], [0.0198, -0.228], [0.0198, -0.215], [0.0188, -0.213], [0.0198, -0.211], [0.0198, -0.2],
    [0.019, -0.19], [0.019, -0.152], [0.0165, -0.13], [0.0145, -0.124], [0.0127, -0.1]], { v: SC, seg: 24 });
  for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; box(k, 'body', m.steelDark, { w: 0.002, h: 0.002, l: 0.016, u: -0.172, v: SC + Math.sin(a) * 0.0192, x: Math.cos(a) * 0.0192, rz: a }); }
  box(k, 'body', m.steelDark, { w: 0.004, h: 0.008, l: 0.005, u: -0.17, v: SC + 0.0225, x: 0.004 }); // throw lever
  lathe(k, 'body', m.steel, [[0.0127, 0.16], [0.016, 0.18], [0.024, 0.215], [0.0258, 0.225], [0.0258, 0.282], [0.0268, 0.285], [0.0268, 0.298], [0.0235, 0.3], [0, 0.3]], { v: SC, seg: 28 });
  // turrets: elevation (top), windage (right), parallax (left)
  cylY(k, 'body', m.steel, { r: 0.0098, len: 0.008, u: 0.03, v: SC + 0.015, seg: 18 });
  cylY(k, 'body', m.steelDark, { r: 0.0118, len: 0.015, u: 0.03, v: SC + 0.026, seg: 24 });
  for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10; box(k, 'body', m.steelDark, { w: 0.0016, h: 0.013, l: 0.0016, u: 0.03 - Math.sin(a) * 0.0121, v: SC + 0.026, x: Math.cos(a) * 0.0121 }); }
  cylY(k, 'body', m.worn, { r: 0.009, len: 0.002, u: 0.03, v: SC + 0.0345, seg: 20 });
  box(k, 'body', m.worn, { w: 0.0014, h: 0.0014, l: 0.0022, u: 0.03 + 0.0113, v: SC + 0.026 }); // zero mark
  cylX(k, 'body', m.steel, { r: 0.0098, len: 0.008, u: 0.03, v: SC, x: 0.015, seg: 18 });
  cylX(k, 'body', m.steelDark, { r: 0.0112, len: 0.013, u: 0.03, v: SC, x: 0.0255, seg: 24 });
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; box(k, 'body', m.steelDark, { w: 0.011, h: 0.0016, l: 0.0016, u: 0.03 - Math.sin(a) * 0.0115, v: SC + Math.cos(a) * 0.0115, x: 0.0255 }); }
  cylX(k, 'body', m.steel, { r: 0.0098, len: 0.008, u: 0.03, v: SC, x: -0.015, seg: 18 });
  cylX(k, 'body', m.steelDark, { r: 0.0128, len: 0.01, u: 0.03, v: SC, x: -0.0235, seg: 24 });
  // lenses
  const front = new THREE.CircleGeometry(0.0236, 28);
  front.translate(0, SC, -0.2985);
  const scopeLens = k.single('body', m.glass, front);
  const rear = new THREE.CircleGeometry(0.0172, 24);
  rear.translate(0, SC, 0.2315);
  k.single('body', m.glassDark, rear);
  // bolt (rotates about the bore axis)
  k.part('bolt', 0, BORE);
  cyl(k, 'bolt', m.steel, { r: 0.0148, r2: 0.0158, u0: -0.168, u1: -0.13, v: BORE, seg: 18 }); // shroud
  cyl(k, 'bolt', m.worn, { r: 0.0035, u0: -0.175, u1: -0.165, v: BORE, seg: 10 }); // cocking indicator
  const handle = new THREE.CylinderGeometry(0.0035, 0.0045, 0.048, 10);
  handle.rotateZ(-Math.PI / 2 + 0.55);
  handle.translate(0.024, BORE - 0.012, 0.11);
  k.add('bolt', m.worn, handle);
  sphere(k, 'bolt', m.polymer, { r: 0.0095, u: -0.112, v: BORE - 0.026, x: 0.046, seg: 14, sy: 1.15 });
  cyl(k, 'bolt', m.worn, { r: 0.0062, u0: -0.118, u1: -0.102, v: BORE, x: 0.0155, seg: 12 });
  return { muzzle: [0.713, BORE], eject: [0.0, BORE + 0.01, 0.02], aim: [-0.232, SC], scopeLens, length: 1.193 };
}

// ───────────────────────── REVOLVER ─────────────────────────
function revolver(k, m) {
  const BORE = 0.054, CY = 0.042;
  // frame with cylinder window + topstrap
  prof(k, 'body', m.blued, [[-0.05, 0.05], ['q', -0.048, 0.064, -0.035, 0.068], [0.07, 0.068], [0.07, 0.03], [0.05, 0.024],
    ['q', 0.03, 0.014, 0.012, 0.012], [-0.022, 0.012], ['q', -0.04, 0.008, -0.05, 0.016]],
  { w: 0.024, bevel: 0.0012, holes: [[[-0.003, 0.022], [0.049, 0.022], [0.049, 0.062], [-0.003, 0.062]]] });
  box(k, 'body', m.blued, { w: 0.0045, h: 0.004, l: 0.05, u: 0.023, v: 0.064, x: 0.0 }); // topstrap keep
  // rear sight notch + dots, frame screws, latch
  for (const s of [-1, 1]) {
    box(k, 'body', m.blued, { w: 0.004, h: 0.005, l: 0.01, u: -0.025, v: 0.0705, x: s * 0.0035 });
    tritium(k, 'body', m.tritium, { u: -0.0302, v: 0.071, x: s * 0.0035 });
  }
  screwX(k, 'body', m, { u: -0.018, v: 0.032, x: 0.0122 });
  screwX(k, 'body', m, { u: 0.06, v: 0.028, x: 0.0122 });
  prof(k, 'body', m.worn, [[-0.018, 0.045], [-0.006, 0.045], [-0.006, 0.052], [-0.018, 0.052]], { w: 0.003, x: -0.0132, bevel: 0.0005 }); // cylinder release
  for (let i = 0; i < 4; i++) box(k, 'body', m.blued, { w: 0.0035, h: 0.0006, l: 0.01, u: -0.012, v: 0.0462 + i * 0.0017, x: -0.0148 });
  // barrel with full underlug, top rib, ramp front sight
  cyl(k, 'body', m.blued, { r: 0.0082, u0: 0.068, u1: 0.172, v: BORE, seg: 20 });
  prof(k, 'body', m.blued, [[0.068, 0.054], [0.172, 0.054], [0.172, 0.034], ['q', 0.17, 0.028, 0.162, 0.028], [0.068, 0.028]], { w: 0.014, bevel: 0.0012 });
  box(k, 'body', m.blued, { w: 0.0075, h: 0.006, l: 0.104, u: 0.12, v: 0.0615 });
  for (let u = 0.075; u < 0.165; u += 0.0035) box(k, 'body', m.blued, { w: 0.0076, h: 0.0006, l: 0.0012, u, v: 0.0648 }); // anti-glare ribs
  for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.0006, h: 0.004, l: 0.06, u: 0.12, v: 0.041, x: s * 0.0072 }); // lug flats line
  prof(k, 'body', m.blued, [[0.148, 0.064], [0.168, 0.064], [0.168, 0.074], [0.161, 0.074]], { w: 0.0035, bevel: 0.0003 });
  tritium(k, 'body', m.tritiumO, { u: 0.1608, v: 0.0715, r: 0.001 });
  cyl(k, 'body', m.worn, { r: 0.0084, u0: 0.17, u1: 0.1725, v: BORE, seg: 20 }); // crown
  cyl(k, 'body', m.black, { r: 0.0048, u0: 0.16, u1: 0.173, v: BORE, seg: 14 });
  cyl(k, 'body', m.worn, { r: 0.0034, u0: 0.045, u1: 0.07, v: 0.033, seg: 10 }); // ejector rod
  cyl(k, 'body', m.worn, { r: 0.0042, u0: 0.045, u1: 0.049, v: 0.033, seg: 10 });
  // trigger guard + trigger (smooth, wide)
  triggerGuard(k, m, { u0: -0.02, u1: 0.03, vTop: 0.013, vBot: -0.022, w: 0.011, mat: m.blued });
  trigger(k, m, { u: 0.002, vTop: 0.013, len: 0.02, mat: m.worn });
  // wood grip (checkered panels) + medallion + grip frame
  prof(k, 'body', m.wood, [[-0.022, 0.012], ['q', -0.022, -0.02, -0.03, -0.05], ['q', -0.034, -0.072, -0.044, -0.088],
    ['q', -0.06, -0.096, -0.078, -0.09], ['q', -0.085, -0.084, -0.08, -0.066], ['q', -0.068, -0.03, -0.062, 0.0], ['q', -0.058, 0.03, -0.05, 0.046], [-0.04, 0.03]],
  { w: 0.028, bevel: 0.0025, seg: 10 });
  for (const s of [-1, 1]) {
    prof(k, 'body', m.woodCheck, [[-0.03, -0.01], ['q', -0.034, -0.05, -0.046, -0.076], [-0.07, -0.076], ['q', -0.062, -0.04, -0.054, -0.006]], { w: 0.0012, x: s * 0.0144, bevel: 0.0003 });
    cylX(k, 'body', m.worn, { r: 0.0048, len: 0.0012, u: -0.044, v: -0.02, x: s * 0.015, seg: 16 });
  }
  box(k, 'body', m.blued, { w: 0.006, h: 0.006, l: 0.006, u: -0.08, v: -0.088 }); // lanyard ring base
  // cylinder (rotates about its axis) with flutes + chambers + rims
  k.part('cylinder', 0.023, CY);
  const CU0 = 0.001, CU1 = 0.047;
  lathe(k, 'cylinder', m.blued, [[0, CU0], [0.0175, CU0], [0.0188, CU0 + 0.002], [0.0188, CU1 - 0.004], [0.017, CU1], [0, CU1]], { v: CY, seg: 30 });
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, af = a + Math.PI / 6;
    cyl(k, 'cylinder', m.black, { r: 0.0047, u0: CU0 - 0.0004, u1: CU1 + 0.0004, v: CY + Math.sin(a) * 0.012, x: Math.cos(a) * 0.012, seg: 12 });
    cyl(k, 'cylinder', m.brass, { r: 0.0055, u0: CU0 - 0.0012, u1: CU0 + 0.0002, v: CY + Math.sin(a) * 0.012, x: Math.cos(a) * 0.012, seg: 12 });
    cyl(k, 'cylinder', m.brass, { r: 0.0038, u0: CU1 - 0.012, u1: CU1 - 0.002, v: CY + Math.sin(a) * 0.012, x: Math.cos(a) * 0.012, seg: 10 }); // bullet noses inside
    box(k, 'cylinder', m.steelDark, { w: 0.0058, h: 0.0042, l: 0.026, u: 0.026, v: CY + Math.sin(af) * 0.0176, x: Math.cos(af) * 0.0176, rz: af + Math.PI / 2 });
    box(k, 'cylinder', m.black, { w: 0.0024, h: 0.0016, l: 0.004, u: 0.006, v: CY + Math.sin(a) * 0.0186, x: Math.cos(a) * 0.0186, rz: a + Math.PI / 2 }); // lock notch
  }
  cyl(k, 'cylinder', m.worn, { r: 0.004, u0: CU1, u1: CU1 + 0.0025, v: CY, seg: 12 });
  // hammer (pivot at its pin)
  k.part('hammer', -0.03, 0.038);
  prof(k, 'hammer', m.blued, [[-0.03 + 0.006, 0.038 - 0.004], ['q', -0.03 + 0.01, 0.038 + 0.012, -0.03 + 0.004, 0.038 + 0.026], ['q', -0.03 - 0.004, 0.038 + 0.036, -0.03 - 0.02, 0.038 + 0.034],
    [-0.03 - 0.021, 0.038 + 0.029], ['q', -0.03 - 0.008, 0.038 + 0.025, -0.03 - 0.008, 0.038 + 0.012], [-0.03 - 0.006, 0.038 - 0.004]], { w: 0.0075, bevel: 0.0005 });
  for (let i = 0; i < 6; i++) box(k, 'hammer', m.blued, { w: 0.0082, h: 0.0008, l: 0.0018, u: -0.03 - 0.008 - i * 0.0022, v: 0.038 + 0.0335 - i * 0.0004, rx: 0.2 });
  cylX(k, 'hammer', m.worn, { r: 0.0026, len: 0.0085, u: -0.03, v: 0.038, seg: 10 });
  return { muzzle: [0.174, BORE], eject: [0.023, CY + 0.02, 0.02], aim: [-0.025, 0.0722], length: 0.26 };
}


// ───────────────────────── shared bits for the new guns ─────────────────────────
function rifleGrip(k, m, mat) {
  prof(k, 'body', mat || m.polymer, [[-0.025, 0.008], ['q', -0.03, -0.02, -0.04, -0.04], ['q', -0.036, -0.055, -0.048, -0.074],
    ['q', -0.052, -0.088, -0.064, -0.09], [-0.08, -0.088], ['q', -0.089, -0.084, -0.085, -0.072], [-0.064, 0.004]], { w: 0.028, bevel: 0.0014 });
  for (const s of [-1, 1]) prof(k, 'body', m.grip, [[-0.032, -0.006], [-0.05, -0.078], [-0.078, -0.078], [-0.062, -0.004]], { w: 0.0016, x: s * 0.0138, bevel: 0.0003 });
}
function octTube(k, mat, { R, v, u0, u1 }) {
  const oct = [];
  for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; oct.push([Math.cos(a) * R, v + Math.sin(a) * R]); }
  sect(k, 'body', mat, oct, { u0, u1, bevel: 0.0012 });
}
function mlok(k, m, { R, v, u0, n, step, angs }) {
  const flat = R * Math.cos(Math.PI / 8);
  for (const a of angs) for (let i = 0; i < n; i++) box(k, 'body', m.black, { w: 0.003, h: 0.0068, l: 0.032, u: u0 + i * step, v: v + Math.sin(a) * flat, x: Math.cos(a) * flat, rz: a });
}
function brake(k, m, { u0, u1, v, r = 0.0135 }) {
  cyl(k, 'body', m.steelDark, { r, u0, u1, v, seg: 12 });
  cyl(k, 'body', m.worn, { r: r + 0.0004, u0: u1 - 0.004, u1, v, seg: 12 });
  const n = Math.max(2, Math.floor((u1 - u0 - 0.012) / 0.015));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.01, h: 0.0072, l: 0.0085, u: u0 + 0.012 + i * 0.015, v, x: s * (r * 0.7) });
  cyl(k, 'body', m.black, { r: r * 0.5, u0: u0 + 0.004, u1: u1 + 0.0005, v, seg: 12 });
}
// low-power scope on rings. Returns the front lens mesh.
function smallScope(k, m, { SC, base, u0, u1, ringU, bellR = 0.021 }) {
  for (const u of ringU) {
    box(k, 'body', m.steelDark, { w: 0.024, h: SC - base - 0.012, l: 0.014, u, v: (SC + base) / 2 - 0.006 });
    cyl(k, 'body', m.steelDark, { r: 0.0152, u0: u - 0.007, u1: u + 0.007, v: SC, seg: 20 });
    for (const s of [-1, 1]) cylY(k, 'body', m.worn, { r: 0.0016, len: 0.005, u, v: SC + 0.004, x: s * 0.0158, seg: 8 });
  }
  cyl(k, 'body', m.steel, { r: 0.0127, u0: u0 + 0.06, u1: u1 - 0.06, v: SC, seg: 22 });
  lathe(k, 'body', m.steel, [[0, u0], [0.0172, u0], [0.0188, u0 + 0.004], [0.0188, u0 + 0.03], [0.0172, u0 + 0.045], [0.0127, u0 + 0.06]], { v: SC, seg: 22 });
  for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; box(k, 'body', m.steelDark, { w: 0.0018, h: 0.0018, l: 0.012, u: u0 + 0.018, v: SC + Math.sin(a) * 0.019, x: Math.cos(a) * 0.019, rz: a }); }
  lathe(k, 'body', m.steel, [[0.0127, u1 - 0.06], [0.016, u1 - 0.04], [bellR, u1 - 0.012], [bellR, u1], [0, u1]], { v: SC, seg: 24 });
  // capped turrets
  cylY(k, 'body', m.steelDark, { r: 0.0085, len: 0.014, u: (u0 + u1) / 2, v: SC + 0.017, seg: 16 });
  cylX(k, 'body', m.steelDark, { r: 0.0085, len: 0.014, u: (u0 + u1) / 2, v: SC, x: 0.017, seg: 16 });
  const front = new THREE.CircleGeometry(bellR - 0.0015, 24);
  front.translate(0, SC, -(u1 + 0.0005));
  const lens = k.single('body', m.glass, front);
  const rear = new THREE.CircleGeometry(0.016, 20);
  rear.translate(0, SC, -(u0 - 0.0005));
  k.single('body', m.glassDark, rear);
  return lens;
}

// ───────────────────────── LMG (box mag + belt + bipod) ─────────────────────────
function lmg(k, m) {
  const BORE = 0.056;
  // receiver (steel box) + raised feed cover
  sect(k, 'body', m.steel, [[-0.022, 0.024], [0.022, 0.024], [0.022, 0.07], [0.017, 0.076], [-0.017, 0.076], [-0.022, 0.07]], { u0: -0.15, u1: 0.2, bevel: 0.0012 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(k, 'body', m.steelDark, { w: 0.002, h: 0.004, l: 0.31, u: 0.025, v: 0.034 + i * 0.013, x: s * 0.0225 });
  prof(k, 'body', m.steelDark, [[-0.06, 0.076], [0.14, 0.076], [0.14, 0.088], ['q', 0.13, 0.096, 0.11, 0.096], [-0.05, 0.096], ['q', -0.06, 0.094, -0.06, 0.086]], { w: 0.04, bevel: 0.0015 });
  for (let i = 0; i < 9; i++) box(k, 'body', m.steel, { w: 0.042, h: 0.002, l: 0.004, u: -0.03 + i * 0.018, v: 0.091 }); // stiffening ribs
  cylX(k, 'body', m.worn, { r: 0.004, len: 0.046, u: 0.135, v: 0.082, seg: 12 }); // cover hinge pin
  box(k, 'body', m.worn, { w: 0.012, h: 0.006, l: 0.014, u: -0.064, v: 0.086 }); // cover latch
  rail(k, 'body', m.steelDark, { u0: -0.04, u1: 0.12, v: 0.096 });
  // feed tray (left side) + ejection chute (right)
  box(k, 'body', m.steelDark, { w: 0.022, h: 0.004, l: 0.05, u: 0.05, v: 0.068, x: -0.03 });
  box(k, 'body', m.black, { w: 0.003, h: 0.016, l: 0.05, u: 0.03, v: 0.046, x: 0.0225 });
  box(k, 'body', m.worn, { w: 0.002, h: 0.01, l: 0.044, u: 0.03, v: 0.046, x: 0.022 });
  // lower: trigger housing, grip, guard
  prof(k, 'body', m.steelDark, [[-0.07, 0.025], [0.05, 0.025], [0.05, 0.004], [-0.06, 0.004], [-0.07, 0.012]], { w: 0.03, bevel: 0.001 });
  rifleGrip(k, m);
  triggerGuard(k, m, { u0: -0.026, u1: 0.04, vTop: 0.005, vBot: -0.028, w: 0.013, mat: m.steelDark });
  trigger(k, m, { u: 0.006, vTop: 0.006, len: 0.021 });
  cylX(k, 'body', m.worn, { r: 0.0045, len: 0.034, u: -0.045, v: 0.016, seg: 12 }); // crossbolt safety
  screwX(k, 'body', m, { u: 0.17, v: 0.05, x: 0.0225, r: 0.0028 });
  screwX(k, 'body', m, { u: -0.12, v: 0.05, x: 0.0225, r: 0.0028 });
  // heavy barrel, perforated heat shield, gas tube, flash hider
  cyl(k, 'body', m.steel, { r: 0.0125, u0: 0.2, u1: 0.64, v: BORE, seg: 18 });
  for (let i = 0; i < 6; i++) box(k, 'body', m.steelDark, { w: 0.0032, h: 0.0032, l: 0.2, u: 0.32, v: BORE + Math.sin(i * 1.047) * 0.012, x: Math.cos(i * 1.047) * 0.012, rz: i * 1.047 + 0.78 }); // flutes
  const shield = new THREE.CylinderGeometry(0.0205, 0.0205, 0.2, 18, 1, true, -Math.PI * 0.55, Math.PI * 1.1);
  shield.rotateX(-Math.PI / 2); shield.translate(0, BORE, -0.31);
  k.add('body', m.steelDark, shield);
  for (let i = 0; i < 6; i++) for (const a of [-0.6, 0, 0.6]) box(k, 'body', m.black, { w: 0.007, h: 0.0028, l: 0.012, u: 0.225 + i * 0.03, v: BORE + Math.cos(a) * 0.0207, x: Math.sin(a) * 0.0207, rz: -a });
  cyl(k, 'body', m.steelDark, { r: 0.0072, u0: 0.2, u1: 0.5, v: BORE - 0.026, seg: 12 }); // gas tube
  box(k, 'body', m.steelDark, { w: 0.022, h: 0.034, l: 0.026, u: 0.5, v: BORE - 0.012 }); // gas block
  cylX(k, 'body', m.worn, { r: 0.0032, len: 0.024, u: 0.5, v: BORE - 0.026, seg: 10 }); // regulator
  cyl(k, 'body', m.steelDark, { r: 0.0145, u0: 0.635, u1: 0.71, v: BORE, seg: 12 });
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; box(k, 'body', m.black, { w: 0.0032, h: 0.007, l: 0.042, u: 0.69, v: BORE + Math.sin(a) * 0.0125, x: Math.cos(a) * 0.0125, rz: a + Math.PI / 2 }); }
  cyl(k, 'body', m.black, { r: 0.0078, u0: 0.64, u1: 0.7105, v: BORE, seg: 14 });
  cyl(k, 'body', m.worn, { r: 0.0149, u0: 0.706, u1: 0.71, v: BORE, seg: 12 });
  // carry handle (arch over the barrel, polymer grip)
  box(k, 'body', m.steelDark, { w: 0.03, h: 0.01, l: 0.03, u: 0.28, v: BORE + 0.016 });
  prof(k, 'body', m.steelDark, [[0.27, 0.072], [0.29, 0.072], [0.3, 0.14], [0.26, 0.14]], { w: 0.01, bevel: 0.001 });
  prof(k, 'body', m.polymer, [[0.2, 0.13], [0.34, 0.13], ['q', 0.35, 0.15, 0.33, 0.152], [0.21, 0.152], ['q', 0.19, 0.15, 0.2, 0.13]], { w: 0.016, bevel: 0.002 });
  for (let i = 0; i < 6; i++) box(k, 'body', m.polymer, { w: 0.0165, h: 0.003, l: 0.004, u: 0.22 + i * 0.02, v: 0.153 });
  // sights: rear aperture on cover, tall front post
  box(k, 'body', m.steelDark, { w: 0.02, h: 0.006, l: 0.024, u: -0.04, v: 0.1 });
  sect(k, 'body', m.steelDark, [[-0.008, 0.102], [0.008, 0.102], [0.008, 0.118], [-0.008, 0.118]], { u0: -0.043, u1: -0.037, bevel: 0.0003, holes: [circlePath(0, 0.112, 0.0022)] });
  prof(k, 'body', m.steelDark, [[0.57, BORE + 0.01], [0.6, BORE + 0.01], [0.592, 0.112], [0.578, 0.112]], { w: 0.012, bevel: 0.0008 });
  for (const s of [-1, 1]) box(k, 'body', m.steelDark, { w: 0.002, h: 0.014, l: 0.008, u: 0.585, v: 0.112, x: s * 0.006 });
  box(k, 'body', m.steelDark, { w: 0.0024, h: 0.012, l: 0.003, u: 0.585, v: 0.111 });
  tritium(k, 'body', m.tritiumO, { u: 0.583, v: 0.1165, r: 0.0009 });
  // folded bipod
  box(k, 'body', m.steelDark, { w: 0.032, h: 0.014, l: 0.024, u: 0.6, v: BORE - 0.022 });
  for (const s of [-1, 1]) {
    cyl(k, 'body', m.steelDark, { r: 0.005, u0: 0.38, u1: 0.6, v: BORE - 0.03, x: s * 0.01, seg: 10 });
    cyl(k, 'body', m.worn, { r: 0.0038, u0: 0.34, u1: 0.4, v: BORE - 0.03, x: s * 0.01, seg: 10 });
    box(k, 'body', m.rubber, { w: 0.012, h: 0.01, l: 0.016, u: 0.336, v: BORE - 0.03, x: s * 0.011 });
  }
  // fixed polymer stock with buttpad + monopod groove
  cyl(k, 'body', m.steelDark, { r: 0.016, u0: -0.2, u1: -0.148, v: 0.05, seg: 16 });
  prof(k, 'body', m.polymer, [[-0.19, 0.072], [-0.42, 0.078], [-0.426, 0.07], [-0.426, -0.06], ['q', -0.42, -0.066, -0.405, -0.062],
    [-0.27, -0.012], ['q', -0.23, 0.01, -0.19, 0.022]], { w: 0.04, bevel: 0.002, holes: [[[-0.3, 0.05], [-0.39, 0.056], [-0.392, -0.03], [-0.34, -0.012]]] });
  prof(k, 'body', m.rubber, [[-0.424, 0.078], [-0.44, 0.078], ['q', -0.444, 0.0, -0.44, -0.062], [-0.424, -0.064]], { w: 0.041, bevel: 0.0014 });
  cylX(k, 'body', m.worn, { r: 0.0045, len: 0.042, u: -0.25, v: 0.04, seg: 10 });
  // charging handle (right side) — slide
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.006, h: 0.008, l: 0.03, u: 0.11, v: 0.058, x: 0.025 });
  cylX(k, 'slide', m.polymer, { r: 0.006, len: 0.02, u: 0.12, v: 0.058, x: 0.036, seg: 12 });
  // box magazine (with window) + belt into the feed tray — all in 'mag'
  k.part('mag');
  prof(k, 'mag', m.polymer, [[0.01, 0.024], [0.13, 0.024], [0.135, -0.11], ['q', 0.13, -0.122, 0.118, -0.122], [0.018, -0.122], ['q', 0.006, -0.12, 0.006, -0.11]], { w: 0.075, x: -0.01, bevel: 0.002 });
  for (let i = 0; i < 4; i++) box(k, 'mag', m.polymer, { w: 0.077, h: 0.003, l: 0.12, u: 0.07, v: -0.02 - i * 0.025, x: -0.01 }); // ribs
  box(k, 'mag', m.glassDark, { w: 0.002, h: 0.07, l: 0.03, u: 0.04, v: -0.05, x: 0.0285 }); // round-count window
  for (let i = 0; i < 4; i++) box(k, 'mag', m.brass, { w: 0.0015, h: 0.008, l: 0.024, u: 0.04, v: -0.025 - i * 0.016, x: 0.029 });
  box(k, 'mag', m.worn, { w: 0.03, h: 0.008, l: 0.012, u: 0.0, v: 0.0 }); // latch
  box(k, 'mag', m.steelDark, { w: 0.02, h: 0.006, l: 0.05, u: 0.07, v: -0.125, x: -0.01 }); // carry strap loop base
  // belt: links + rounds rising from the box to the feed tray
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const x = -0.034 - Math.sin(t * Math.PI) * 0.012, v = 0.028 + t * 0.04, u = 0.05;
    const rr = new THREE.CylinderGeometry(0.0042, 0.0045, 0.034, 10);
    rr.rotateX(-Math.PI / 2); rr.rotateZ(0.3 * (1 - t)); rr.translate(x, v, -u);
    k.add('mag', m.brass, rr);
    sphere(k, 'mag', m.brass, { r: 0.0042, u: u + 0.019, v, x, seg: 8, sy: 1.6 });
    box(k, 'mag', m.steelDark, { w: 0.012, h: 0.0035, l: 0.008, u: u - 0.004, v: v + 0.003, x });
    box(k, 'mag', m.steelDark, { w: 0.012, h: 0.0035, l: 0.008, u: u + 0.01, v: v + 0.003, x });
  }
  return { muzzle: [0.712, BORE], eject: [0.03, 0.05, 0.024], aim: [-0.04, 0.112], length: 1.15 };
}

// ───────────────────────── BULLPUP BURST RIFLE ─────────────────────────
function burstRifle(k, m) {
  const BORE = 0.052;
  // one-piece shell: butt at the back, trigger forward, mag well behind the grip
  prof(k, 'body', m.polymer, [[-0.31, 0.075], [0.2, 0.075], ['q', 0.24, 0.074, 0.25, 0.06], [0.25, 0.024], ['q', 0.24, 0.012, 0.21, 0.012],
    [0.13, 0.012], ['q', 0.115, 0.012, 0.11, -0.005], [0.1, -0.035], ['q', 0.095, -0.045, 0.085, -0.045], [0.07, -0.045], ['q', 0.06, -0.042, 0.06, -0.03],
    [0.05, 0.006], [-0.02, 0.006], [-0.03, -0.004], [-0.15, -0.004], ['q', -0.17, -0.004, -0.19, -0.02], [-0.305, -0.06], ['q', -0.315, -0.064, -0.318, -0.05], [-0.318, 0.066]],
  { w: 0.044, bevel: 0.0022, seg: 8 });
  // textured side panels + vents + grooves
  for (const s of [-1, 1]) {
    prof(k, 'body', m.grip, [[-0.29, 0.06], [-0.2, 0.06], [-0.2, 0.012], [-0.29, -0.03]], { w: 0.0014, x: s * 0.0222, bevel: 0.0003 });
    for (let i = 0; i < 5; i++) box(k, 'body', m.black, { w: 0.002, h: 0.006, l: 0.02, u: 0.12 + i * 0.024, v: 0.05, x: s * 0.0222 });
    box(k, 'body', m.steelDark, { w: 0.0016, h: 0.002, l: 0.42, u: -0.05, v: 0.066, x: s * 0.0222 });
  }
  box(k, 'body', m.black, { w: 0.003, h: 0.016, l: 0.045, u: -0.12, v: 0.045, x: 0.0222 }); // ejection port (far back, bullpup)
  box(k, 'body', m.worn, { w: 0.002, h: 0.01, l: 0.04, u: -0.12, v: 0.045, x: 0.022 });
  prof(k, 'body', m.rubber, [[-0.316, 0.07], [-0.33, 0.07], ['q', -0.334, 0.0, -0.33, -0.062], [-0.316, -0.06]], { w: 0.045, bevel: 0.0014 }); // buttpad
  cylX(k, 'body', m.worn, { r: 0.004, len: 0.046, u: -0.22, v: -0.0, seg: 10 }); // sling cup
  // pistol grip (forward), big trigger guard, trigger, selector
  rifleGrip(k, m);
  prof(k, 'body', m.polymer, [[0.05, 0.006], [0.05, -0.03], ['q', 0.05, -0.045, 0.035, -0.045], [-0.02, -0.045], [-0.03, 0.006]], { w: 0.012, bevel: 0.001, holes: [[[0.042, 0.0], [0.042, -0.025], ['q', 0.042, -0.036, 0.03, -0.036], [-0.012, -0.036], [-0.02, 0.0]]] });
  trigger(k, m, { u: 0.01, vTop: 0.006, len: 0.022 });
  cylX(k, 'body', m.worn, { r: 0.0045, len: 0.046, u: -0.002, v: 0.03, seg: 12 }); // crossbolt
  box(k, 'body', m.tritiumO, { w: 0.0018, h: 0.003, l: 0.004, u: -0.002, v: 0.03, x: 0.0235 }); // burst mark
  // integrated optic: housing, hood, lenses, glowing reticle dot
  prof(k, 'body', m.alloy, [[-0.07, 0.075], [0.09, 0.075], [0.09, 0.118], ['q', 0.085, 0.126, 0.07, 0.126], [-0.055, 0.126], ['q', -0.07, 0.124, -0.07, 0.112]], { w: 0.04, bevel: 0.002 });
  cyl(k, 'body', m.alloy, { r: 0.0215, u0: 0.07, u1: 0.1, v: 0.104, seg: 20 });
  cyl(k, 'body', m.black, { r: 0.017, u0: 0.072, u1: 0.1005, v: 0.104, seg: 20 });
  cyl(k, 'body', m.black, { r: 0.0155, u0: -0.072, u1: -0.06, v: 0.104, seg: 20 });
  cylX(k, 'body', m.steelDark, { r: 0.007, len: 0.008, u: 0.01, v: 0.104, x: 0.024, seg: 14 }); // brightness knob
  cylY(k, 'body', m.steelDark, { r: 0.006, len: 0.006, u: 0.01, v: 0.129, seg: 14 });
  sphere(k, 'body', m.tritiumO, { r: 0.0013, u: 0.06, v: 0.104, seg: 8 });
  const fl = new THREE.CircleGeometry(0.0168, 22); fl.translate(0, 0.104, -0.099);
  const scopeLens = k.single('body', m.glass, fl);
  const rl = new THREE.CircleGeometry(0.0152, 20); rl.translate(0, 0.104, 0.0705);
  k.single('body', m.glassDark, rl);
  rail(k, 'body', m.steelDark, { u0: 0.1, u1: 0.2, v: 0.075, w: 0.019 });
  rail(k, 'body', m.steelDark, { u0: 0.13, u1: 0.22, v: 0.012, ang: Math.PI, w: 0.019 });
  // barrel + flash hider
  cyl(k, 'body', m.steel, { r: 0.009, u0: 0.25, u1: 0.37, v: BORE, seg: 16 });
  cyl(k, 'body', m.steelDark, { r: 0.012, u0: 0.365, u1: 0.42, v: BORE, seg: 18 });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; box(k, 'body', m.black, { w: 0.003, h: 0.006, l: 0.032, u: 0.402, v: BORE + Math.sin(a) * 0.0105, x: Math.cos(a) * 0.0105, rz: a }); }
  cyl(k, 'body', m.black, { r: 0.0066, u0: 0.37, u1: 0.4205, v: BORE, seg: 14 });
  // charging handle (top left) — slide
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.005, h: 0.008, l: 0.02, u: 0.16, v: 0.068, x: -0.025 });
  cylX(k, 'slide', m.polymer, { r: 0.0055, len: 0.016, u: 0.16, v: 0.068, x: -0.034, seg: 12 });
  // magazine behind the grip
  k.part('mag');
  prof(k, 'mag', m.polymer, [[-0.12, 0.0], [-0.06, 0.0], ['q', -0.062, -0.07, -0.04, -0.13], [-0.096, -0.142], ['q', -0.118, -0.07, -0.12, 0.0]], { w: 0.024, bevel: 0.0008, seg: 10 });
  for (const s of [-1, 1]) prof(k, 'mag', m.glassDark, [[-0.105, -0.02], [-0.075, -0.02], [-0.07, -0.08], [-0.095, -0.085]], { w: 0.001, x: s * 0.0122, bevel: 0.0002 }); // smoked window
  prof(k, 'mag', m.polymer, [[-0.1, -0.138], [-0.036, -0.126], ['q', -0.03, -0.134, -0.036, -0.141], [-0.1, -0.152], ['q', -0.106, -0.146, -0.1, -0.138]], { w: 0.029, bevel: 0.001 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.024, u: -0.09, v: 0.002 });
  return { muzzle: [0.421, BORE], eject: [-0.12, 0.05, 0.024], aim: [-0.072, 0.104], scopeLens, length: 0.75 };
}

// ───────────────────────── DMR (marksman rifle + low-power scope) ─────────────────────────
function dmr(k, m) {
  const BORE = 0.05, SC = 0.112;
  // receivers (tan cerakote look)
  sect(k, 'body', m.tanSmooth, [[-0.0165, 0.03], [0.0165, 0.03], [0.0165, 0.066], [0.012, 0.072], [-0.012, 0.072], [-0.0165, 0.066]], { u0: -0.14, u1: 0.15, bevel: 0.001 });
  rail(k, 'body', m.steelDark, { u0: -0.135, u1: 0.53, v: 0.072, w: 0.021 });
  box(k, 'body', m.black, { w: 0.003, h: 0.014, l: 0.056, u: 0.01, v: 0.05, x: 0.0162 });
  box(k, 'body', m.worn, { w: 0.002, h: 0.01, l: 0.05, u: 0.008, v: 0.05, x: 0.0158 });
  prof(k, 'body', m.tanSmooth, [[-0.035, 0.034], [-0.012, 0.034], [-0.016, 0.066], [-0.035, 0.066]], { w: 0.007, x: 0.018, bevel: 0.0015 });
  prof(k, 'body', m.tanSmooth, [[-0.14, 0.031], [0.146, 0.031], [0.146, 0.016], ['q', 0.138, 0.008, 0.118, 0.006], [0.11, -0.04],
    [0.04, -0.04], [0.036, 0.004], [-0.055, 0.004], ['q', -0.09, 0.0, -0.11, 0.006], [-0.14, 0.016]], { w: 0.031, bevel: 0.0012 });
  screwX(k, 'body', m, { u: 0.13, v: 0.024, x: 0.016, r: 0.0026 });
  screwX(k, 'body', m, { u: -0.12, v: 0.024, x: 0.016, r: 0.0026 });
  prof(k, 'body', m.steelDark, [[-0.06, 0.02], [-0.04, 0.027], [-0.038, 0.022], [-0.058, 0.014]], { w: 0.002, x: -0.0175, bevel: 0.0003 });
  triggerGuard(k, m, { u0: -0.026, u1: 0.034, vTop: 0.005, vBot: -0.025, w: 0.012, mat: m.tanSmooth });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02, mat: m.worn });
  rifleGrip(k, m, m.tanSmooth);
  // long free-float handguard (round-ish) with slots
  octTube(k, m.tanSmooth, { R: 0.026, v: BORE, u0: 0.15, u1: 0.53 });
  mlok(k, m, { R: 0.026, v: BORE, u0: 0.185, n: 6, step: 0.056, angs: [0, Math.PI, -Math.PI / 2, -Math.PI / 4, -3 * Math.PI / 4] });
  cyl(k, 'body', m.tanSmooth, { r: 0.0285, u0: 0.148, u1: 0.16, v: BORE, seg: 20 });
  rail(k, 'body', m.steelDark, { u0: 0.44, u1: 0.52, v: BORE - 0.024, ang: Math.PI, w: 0.019 });
  // barrel + brake
  cyl(k, 'body', m.steel, { r: 0.0098, u0: 0.53, u1: 0.62, v: BORE, seg: 16 });
  brake(k, m, { u0: 0.617, u1: 0.69, v: BORE, r: 0.014 });
  // adjustable stock + cheek riser (two pieces with adjust knob)
  cyl(k, 'body', m.steelDark, { r: 0.0148, u0: -0.3, u1: -0.138, v: BORE, seg: 16 });
  prof(k, 'body', m.tanSmooth, [[-0.2, 0.068], [-0.355, 0.068], [-0.36, 0.06], [-0.36, -0.06], ['q', -0.352, -0.066, -0.34, -0.06],
    [-0.26, 0.0], ['q', -0.23, 0.026, -0.2, 0.03]], { w: 0.036, bevel: 0.0016, holes: [[[-0.28, 0.05], [-0.34, 0.052], [-0.342, -0.03], [-0.31, -0.015]]] });
  prof(k, 'body', m.polymer, [[-0.22, 0.068], [-0.34, 0.068], [-0.34, 0.086], ['q', -0.28, 0.092, -0.225, 0.084]], { w: 0.03, bevel: 0.002 }); // cheek riser
  cylX(k, 'body', m.worn, { r: 0.0055, len: 0.04, u: -0.3, v: 0.076, seg: 14 }); // riser knob
  prof(k, 'body', m.rubber, [[-0.358, 0.068], [-0.372, 0.068], ['q', -0.376, 0.0, -0.372, -0.06], [-0.358, -0.062]], { w: 0.037, bevel: 0.0013 });
  box(k, 'body', m.polymer, { w: 0.01, h: 0.012, l: 0.03, u: -0.22, v: 0.03 });
  // scope
  const scopeLens = smallScope(k, m, { SC, base: 0.072, u0: -0.17, u1: 0.12, ringU: [-0.07, 0.06], bellR: 0.022 });
  // 20-round straight mag
  k.part('mag');
  prof(k, 'mag', m.polymer, [[0.042, 0.03], [0.108, 0.03], ['q', 0.11, -0.04, 0.118, -0.095], [0.054, -0.1], ['q', 0.045, -0.04, 0.042, 0.03]], { w: 0.024, bevel: 0.0008, seg: 8 });
  for (let i = 0; i < 4; i++) box(k, 'mag', m.polymer, { w: 0.027, h: 0.0022, l: 0.004, u: 0.046 + i * 0.002, v: 0.02 - i * 0.004 });
  prof(k, 'mag', m.polymer, [[0.05, -0.098], [0.122, -0.093], ['q', 0.126, -0.1, 0.122, -0.106], [0.052, -0.11], ['q', 0.046, -0.105, 0.05, -0.098]], { w: 0.029, bevel: 0.001 });
  witness(k, 'mag', m, { u: 0.075, v0: -0.02, step: 0.014, n: 4, x: 0.0122 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.03, u: 0.074, v: 0.031 });
  // charging handle — slide
  k.part('slide');
  prof(k, 'slide', m.steelDark, [[-0.138, 0.066], [-0.1, 0.066], [-0.1, 0.071], [-0.138, 0.071]], { w: 0.009, bevel: 0.0004 });
  prof(k, 'slide', m.steelDark, [[-0.148, 0.064], [-0.136, 0.064], [-0.136, 0.073], [-0.148, 0.073]], { w: 0.04, bevel: 0.0012 });
  return { muzzle: [0.692, BORE], eject: [0.01, 0.052, 0.02], aim: [-0.17, SC], scopeLens, length: 1.06 };
}

// ───────────────────────── DOUBLE BARREL (break action) ─────────────────────────
function doubleBarrel(k, m) {
  const BORE = 0.046, HU = 0.06, HV = 0.026; // hinge pin
  // engraved receiver (bright steel, scroll lines)
  prof(k, 'body', m.worn, [[-0.07, 0.07], [HU, 0.07], [HU + 0.004, 0.064], [HU + 0.004, 0.02], ['q', HU, 0.012, HU - 0.01, 0.012], [-0.03, 0.012], ['q', -0.06, 0.014, -0.07, 0.03]], { w: 0.04, bevel: 0.002 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      box(k, 'body', m.black, { w: 0.0006, h: 0.0012, l: 0.014, u: -0.04 + i * 0.013, v: 0.04 + Math.sin(a) * 0.012, x: s * 0.0201, rx: Math.cos(a) * 0.9 });
      box(k, 'body', m.black, { w: 0.0006, h: 0.001, l: 0.008, u: -0.035 + i * 0.013, v: 0.03 + Math.cos(a) * 0.008, x: s * 0.0201, rx: -Math.sin(a) });
    }
    cylX(k, 'body', m.blued, { r: 0.0062, len: 0.001, u: HU, v: HV, x: s * 0.0204, seg: 16 }); // hinge pin head
  }
  // top lever + safety on the tang
  prof(k, 'body', m.blued, [[-0.03, 0.07], [0.02, 0.07], [0.016, 0.076], [-0.045, 0.078], ['q', -0.06, 0.078, -0.062, 0.072]], { w: 0.012, bevel: 0.0008 });
  box(k, 'body', m.worn, { w: 0.006, h: 0.004, l: 0.01, u: -0.07, v: 0.072 });
  // two triggers + guard
  triggerGuard(k, m, { u0: -0.055, u1: 0.012, vTop: 0.013, vBot: -0.022, w: 0.011, mat: m.blued });
  trigger(k, m, { u: -0.012, vTop: 0.013, len: 0.02, mat: m.blued });
  trigger(k, m, { u: -0.03, vTop: 0.013, len: 0.019, mat: m.blued });
  // wood stock: checkered wrist, cheek, buttplate
  prof(k, 'body', m.wood, [[-0.068, 0.068], ['q', -0.11, 0.066, -0.15, 0.058], ['q', -0.3, 0.066, -0.39, 0.078], [-0.395, 0.076], [-0.398, -0.07],
    [-0.375, -0.072], ['q', -0.24, -0.04, -0.15, -0.004], ['q', -0.1, 0.006, -0.07, 0.012]], { w: 0.038, bevel: 0.0028, seg: 10 });
  for (const s of [-1, 1]) prof(k, 'body', m.woodCheck, [[-0.075, 0.058], [-0.15, 0.052], [-0.165, 0.006], [-0.085, 0.016]], { w: 0.0012, x: s * 0.0195, bevel: 0.0003 });
  prof(k, 'body', m.blued, [[-0.394, 0.078], [-0.404, 0.079], ['q', -0.408, 0.0, -0.404, -0.072], [-0.396, -0.072]], { w: 0.039, bevel: 0.0012 }); // steel buttplate
  for (const v of [0.05, -0.05]) cylX(k, 'body', m.worn, { r: 0.0022, len: 0.002, u: -0.4, v, x: 0, seg: 8 });
  cylY(k, 'body', m.worn, { r: 0.0035, len: 0.008, u: -0.32, v: -0.058, seg: 10 });
  // ---- break action: barrels + rib + fore-end (pivots at the hinge pin) ----
  k.part('breakAction', HU, HV);
  for (const s of [-1, 1]) {
    cyl(k, 'breakAction', m.blued, { r: 0.0118, r2: 0.0108, u0: HU + 0.002, u1: 0.72, v: BORE, x: s * 0.0112, seg: 20 });
    cyl(k, 'breakAction', m.black, { r: 0.0094, u0: 0.70, u1: 0.7205, v: BORE, x: s * 0.0112, seg: 16 });
    cyl(k, 'breakAction', m.worn, { r: 0.0112, u0: 0.717, u1: 0.7205, v: BORE, x: s * 0.0112, seg: 18 });
    cyl(k, 'breakAction', m.black, { r: 0.0094, u0: HU + 0.0015, u1: HU + 0.003, v: BORE, x: s * 0.0112, seg: 16 }); // chamber mouths
  }
  box(k, 'breakAction', m.blued, { w: 0.012, h: 0.006, l: 0.65, u: 0.39, v: BORE + 0.012 }); // top rib
  for (let u = 0.08; u < 0.7; u += 0.02) box(k, 'breakAction', m.steelDark, { w: 0.0115, h: 0.0006, l: 0.0012, u, v: BORE + 0.0152 }); // matted rib
  box(k, 'breakAction', m.blued, { w: 0.01, h: 0.006, l: 0.65, u: 0.39, v: BORE - 0.012 }); // bottom rib
  sphere(k, 'breakAction', m.bead, { r: 0.0025, u: 0.712, v: BORE + 0.0172, seg: 10 });
  prof(k, 'breakAction', m.blued, [[HU - 0.004, HV - 0.006], [HU + 0.04, HV - 0.006], [HU + 0.04, BORE], [HU, BORE], ['q', HU - 0.008, HV + 0.004, HU - 0.004, HV - 0.006]], { w: 0.034, bevel: 0.001 }); // monoblock lump
  cylX(k, 'breakAction', m.blued, { r: 0.0055, len: 0.036, u: HU, v: HV, seg: 14 });
  const fe = [[HU + 0.045, BORE - 0.012], [0.33, BORE - 0.012], ['q', 0.345, BORE - 0.016, 0.335, BORE - 0.03], [0.32, BORE - 0.036], [HU + 0.06, BORE - 0.038], ['q', HU + 0.045, BORE - 0.036, HU + 0.045, BORE - 0.012]];
  prof(k, 'breakAction', m.wood, fe, { w: 0.044, bevel: 0.003, seg: 8 });
  for (const s of [-1, 1]) prof(k, 'breakAction', m.woodCheck, [[0.14, BORE - 0.016], [0.28, BORE - 0.016], [0.28, BORE - 0.032], [0.14, BORE - 0.034]], { w: 0.0012, x: s * 0.0222, bevel: 0.0003 });
  box(k, 'breakAction', m.worn, { w: 0.012, h: 0.004, l: 0.02, u: 0.32, v: BORE - 0.038 }); // fore-end latch
  const shells = [];
  for (const s of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.0091, 0.0091, 0.062, 14);
    g.rotateX(-Math.PI / 2); g.translate(s * 0.0112, BORE, -(HU + 0.032));
    const rim = new THREE.CylinderGeometry(0.0104, 0.0104, 0.004, 14);
    rim.rotateX(-Math.PI / 2); rim.translate(s * 0.0112, BORE, -(HU + 0.0008));
    const sh = k.single('breakAction', m.shell, mergeGeometries([g.toNonIndexed(), rim.toNonIndexed()], false));
    sh.name = 'shell';
    shells.push(sh);
  }
  return { muzzle: [0.721, BORE], eject: [HU, BORE, 0], aim: [-0.02, 0.064], length: 1.13, breakAction: true, shells };
}

// ───────────────────────── MACHINE PISTOL ─────────────────────────
function machinePistol(k, m) {
  const info = pistol(k, m);
  const BORE = 0.05;
  // extended magazine (sticks out of the grip) + new baseplate
  prof(k, 'mag', m.steelDark, [[-0.042, -0.095], [-0.08, -0.095], [-0.096, -0.17], [-0.058, -0.17]], { w: 0.0215, bevel: 0.0006 });
  prof(k, 'mag', m.polymer, [[-0.056, -0.168], [-0.098, -0.168], ['q', -0.104, -0.174, -0.098, -0.18], [-0.06, -0.18], ['q', -0.052, -0.174, -0.056, -0.168]], { w: 0.028, bevel: 0.0008 });
  witness(k, 'mag', m, { u: -0.072, v0: -0.11, step: 0.012, n: 4, x: 0.011 });
  // compensator on the barrel
  sect(k, 'body', m.steelDark, [[-0.0125, 0.036], [0.0125, 0.036], [0.0125, 0.06], [0.008, 0.0645], [-0.008, 0.0645], [-0.0125, 0.06]], { u0: 0.108, u1: 0.14, bevel: 0.0008 });
  for (let i = 0; i < 3; i++) box(k, 'body', m.black, { w: 0.008 - i * 0.0015, h: 0.004, l: 0.005, u: 0.115 + i * 0.008, v: 0.064 });
  for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.002, h: 0.008, l: 0.016, u: 0.124, v: 0.052, x: s * 0.0126 });
  cyl(k, 'body', m.black, { r: 0.0048, u0: 0.108, u1: 0.1405, v: BORE, seg: 12 });
  // folding front grip (folded forward under the dust cover rail)
  box(k, 'body', m.steelDark, { w: 0.018, h: 0.008, l: 0.024, u: 0.07, v: 0.007 });
  prof(k, 'body', m.polymer, [[0.06, 0.0], [0.13, -0.004], ['q', 0.138, -0.008, 0.13, -0.014], [0.062, -0.012]], { w: 0.016, bevel: 0.0012 });
  for (let i = 0; i < 5; i++) box(k, 'body', m.polymer, { w: 0.017, h: 0.002, l: 0.003, u: 0.075 + i * 0.012, v: -0.0135 });
  cylX(k, 'body', m.worn, { r: 0.0028, len: 0.02, u: 0.066, v: 0.004, seg: 10 });
  // fire selector (left) with orange auto mark
  box(k, 'body', m.steelDark, { w: 0.003, h: 0.006, l: 0.012, u: -0.06, v: 0.026, x: -0.0158 });
  box(k, 'body', m.tritiumO, { w: 0.001, h: 0.002, l: 0.003, u: -0.052, v: 0.03, x: -0.0168 });
  return { ...info, muzzle: [0.141, BORE], length: 0.25 };
}

// ───────────────────────── FLARE LAUNCHER (break action) ─────────────────────────
function flareLauncher(k, m) {
  const BORE = 0.058, HU = 0.04, HV = 0.03;
  const O = m.orange;
  // chunky frame + grip
  prof(k, 'body', O, [[-0.05, 0.075], [HU, 0.075], [HU + 0.004, 0.068], [HU + 0.004, 0.02], ['q', HU, 0.012, HU - 0.012, 0.012], [0.03, 0.012],
    [0.03, 0.004], [-0.02, 0.004], ['q', -0.025, -0.01, -0.03, -0.03], ['q', -0.034, -0.07, -0.042, -0.095], ['q', -0.05, -0.108, -0.07, -0.106],
    [-0.088, -0.102], ['q', -0.096, -0.096, -0.09, -0.08], ['q', -0.074, -0.03, -0.072, 0.02], ['q', -0.07, 0.06, -0.05, 0.075]], { w: 0.036, bevel: 0.003, seg: 10 });
  for (const s of [-1, 1]) prof(k, 'body', m.grip, [[-0.035, -0.01], [-0.044, -0.088], [-0.08, -0.09], [-0.068, -0.006]], { w: 0.0016, x: s * 0.0182, bevel: 0.0003 });
  triggerGuard(k, m, { u0: -0.022, u1: 0.04, vTop: 0.008, vBot: -0.03, w: 0.014, t: 0.006, mat: O });
  trigger(k, m, { u: 0.006, vTop: 0.008, len: 0.024, mat: m.polymer });
  // hammer spur + release lever + warning label
  prof(k, 'body', m.steelDark, [[-0.05, 0.072], [-0.064, 0.084], [-0.07, 0.082], [-0.06, 0.068]], { w: 0.01, bevel: 0.0006 });
  box(k, 'body', m.steelDark, { w: 0.006, h: 0.01, l: 0.018, u: 0.03, v: 0.022, x: 0.0185 });
  for (const s of [-1, 1]) {
    box(k, 'body', m.black, { w: 0.0008, h: 0.012, l: 0.03, u: 0.0, v: 0.05, x: s * 0.0181 });
    box(k, 'body', m.bead, { w: 0.0009, h: 0.008, l: 0.026, u: 0.0, v: 0.05, x: s * 0.0183 });
  }
  // flip-up rear sight
  box(k, 'body', m.steelDark, { w: 0.014, h: 0.004, l: 0.014, u: -0.03, v: 0.077 });
  sect(k, 'body', m.steelDark, [[-0.007, 0.078], [0.007, 0.078], [0.007, 0.095], [-0.007, 0.095]], { u0: -0.033, u1: -0.029, bevel: 0.0003, holes: [circlePath(0, 0.0905, 0.0019)] });
  // ---- break action barrel ----
  k.part('breakAction', HU, HV);
  lathe(k, 'breakAction', O, [[0.0, HU + 0.002], [0.025, HU + 0.002], [0.027, HU + 0.008], [0.026, 0.2], [0.028, 0.205], [0.028, 0.24], [0.0245, 0.245], [0, 0.245]], { v: BORE, seg: 26 });
  for (let i = 0; i < 5; i++) cyl(k, 'breakAction', O, { r: 0.0278, u0: 0.07 + i * 0.024, u1: 0.08 + i * 0.024, v: BORE, seg: 24 }); // grip rings
  cyl(k, 'breakAction', m.black, { r: 0.0195, u0: 0.17, u1: 0.2455, v: BORE, seg: 20 });
  cyl(k, 'breakAction', m.worn, { r: 0.0215, u0: 0.24, u1: 0.246, v: BORE, seg: 22 });
  cyl(k, 'breakAction', m.black, { r: 0.0195, u0: HU + 0.001, u1: HU + 0.003, v: BORE, seg: 20 });
  prof(k, 'breakAction', O, [[HU - 0.004, HV - 0.006], [HU + 0.03, HV - 0.006], [HU + 0.03, BORE - 0.02], [HU, BORE - 0.02], ['q', HU - 0.008, HV + 0.004, HU - 0.004, HV - 0.006]], { w: 0.034, bevel: 0.001 });
  cylX(k, 'breakAction', m.steelDark, { r: 0.006, len: 0.038, u: HU, v: HV, seg: 14 });
  // flip-up front sight
  box(k, 'breakAction', m.steelDark, { w: 0.01, h: 0.006, l: 0.012, u: 0.225, v: BORE + 0.029 });
  box(k, 'breakAction', m.steelDark, { w: 0.003, h: 0.012, l: 0.003, u: 0.225, v: 0.095 - 0.004 });
  sphere(k, 'breakAction', m.tritiumO, { r: 0.0016, u: 0.225, v: 0.092, seg: 8 });
  // flare shell inside the chamber
  const g = new THREE.CylinderGeometry(0.0185, 0.0185, 0.1, 18); g.rotateX(-Math.PI / 2); g.translate(0, BORE, -(HU + 0.054));
  const rim = new THREE.CylinderGeometry(0.0205, 0.0205, 0.005, 18); rim.rotateX(-Math.PI / 2); rim.translate(0, BORE, -(HU + 0.001));
  const flare = k.single('breakAction', m.shell, mergeGeometries([g.toNonIndexed(), rim.toNonIndexed()], false));
  flare.name = 'flare';
  return { muzzle: [0.247, BORE], eject: [HU, BORE, 0], aim: [-0.031, 0.0915], length: 0.35, breakAction: true, shells: [flare] };
}

// ───────────────────────── HAND CANNON (big .50-style semi-auto pistol) ─────────────────────────
// Built on the pistol, then beefed up: triangular-top slide rib, ported barrel shroud, big hammer, chunky grip,
// and the whole gun is scaled up 1.22× in buildGunModel (info.scale).
function handCannon(k, m) {
  const info = pistol(k, m);
  const BORE = 0.05;
  // long ventilated top rib on the slide (moves with the slide)
  box(k, 'slide', m.steelDark, { w: 0.008, h: 0.004, l: 0.15, u: 0.012, v: 0.0665 });
  for (let i = 0; i < 9; i++) box(k, 'slide', m.black, { w: 0.0084, h: 0.0022, l: 0.006, u: -0.045 + i * 0.016, v: 0.0668 });
  // heavy barrel shroud past the slide with ports on top
  sect(k, 'body', m.steel, [[-0.0128, 0.036], [0.0128, 0.036], [0.0128, 0.056], [0.0085, 0.0645], [-0.0085, 0.0645], [-0.0128, 0.056]], { u0: 0.106, u1: 0.15, bevel: 0.0009 });
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) box(k, 'body', m.black, { w: 0.004, h: 0.004, l: 0.008, u: 0.116 + i * 0.011, v: 0.063, x: sx * 0.004 });
  for (const sx of [-1, 1]) box(k, 'body', m.worn, { w: 0.0016, h: 0.0012, l: 0.044, u: 0.128, v: 0.0565, x: sx * 0.0124, rz: sx * 0.9 });
  cyl(k, 'body', m.worn, { r: 0.0078, u0: 0.146, u1: 0.152, v: BORE, seg: 18 });
  cyl(k, 'body', m.black, { r: 0.0058, u0: 0.146, u1: 0.1525, v: BORE, seg: 14 });
  // external hammer at the back
  k.part('hammer', -0.084, 0.05);
  prof(k, 'hammer', m.worn, [[-0.082, 0.042], [-0.09, 0.062], [-0.097, 0.066], [-0.1, 0.062], [-0.092, 0.042]], { w: 0.007, bevel: 0.0005 });
  for (let i = 0; i < 4; i++) box(k, 'hammer', m.steelDark, { w: 0.0074, h: 0.0012, l: 0.0016, u: -0.094 - i * 0.0012, v: 0.058 + i * 0.0018 });
  // chunkier wraparound grip panels (wood-look rubber) over the stippled ones
  for (const sx of [-1, 1]) prof(k, 'body', m.rubber, [[-0.03, -0.004], [-0.042, -0.084], [-0.079, -0.084], [-0.07, 0.0]], { w: 0.003, x: sx * 0.0162, bevel: 0.0006 });
  // squared trigger guard hook
  box(k, 'body', m.polymer, { w: 0.012, h: 0.006, l: 0.006, u: 0.034, v: -0.026 });
  return { ...info, muzzle: [0.153, BORE], length: 0.26, scale: 1.22 };
}

// ───────────────────────── PDW (compact, mag lies flat on top) ─────────────────────────
function pdw(k, m) {
  const BORE = 0.04;
  // one-piece rounded polymer shell with a thumb-hole grip
  prof(k, 'body', m.polymer, [[-0.21, 0.07], [0.16, 0.07], ['q', 0.19, 0.068, 0.2, 0.055], [0.2, 0.02], ['q', 0.19, 0.008, 0.17, 0.008],
    [0.1, 0.008], ['q', 0.092, 0.006, 0.09, -0.01], [0.075, -0.06], ['q', 0.07, -0.072, 0.056, -0.072], [0.03, -0.072], ['q', 0.018, -0.07, 0.016, -0.06],
    [0.012, -0.02], [-0.04, -0.02], ['q', -0.06, -0.022, -0.075, -0.05], [-0.2, -0.05], ['q', -0.214, -0.048, -0.216, -0.035], [-0.216, 0.058], ['q', -0.214, 0.068, -0.21, 0.07]],
  { w: 0.05, bevel: 0.0025, seg: 8, holes: [[[0.0, -0.002], [0.06, -0.002], ['q', 0.066, -0.01, 0.06, -0.05], [0.04, -0.05], ['q', 0.03, -0.05, 0.028, -0.04], [0.0, -0.01]]] });
  // stippled thumb rests + side grooves + vents
  for (const s of [-1, 1]) {
    prof(k, 'body', m.grip, [[0.075, -0.012], [0.068, -0.058], [0.04, -0.06], [0.03, -0.012]], { w: 0.0016, x: s * 0.0252, bevel: 0.0003 });
    prof(k, 'body', m.grip, [[-0.2, 0.06], [-0.1, 0.06], [-0.1, -0.04], [-0.2, -0.04]], { w: 0.0016, x: s * 0.0252, bevel: 0.0003 });
    for (let i = 0; i < 4; i++) box(k, 'body', m.black, { w: 0.002, h: 0.012, l: 0.006, u: 0.13 + i * 0.012, v: 0.04, x: s * 0.025 });
    box(k, 'body', m.steelDark, { w: 0.002, h: 0.004, l: 0.12, u: 0.06, v: 0.014, x: s * 0.0252 });
  }
  // trigger (in the thumb hole) + ambidextrous selector disc under it
  trigger(k, m, { u: 0.054, vTop: -0.002, len: 0.018 });
  cylY(k, 'body', m.steelDark, { r: 0.01, len: 0.004, u: 0.054, v: -0.052, seg: 18 });
  box(k, 'body', m.tritiumO, { w: 0.002, h: 0.0042, l: 0.003, u: 0.046, v: -0.052 });
  // barrel shroud + flash hider + bore
  cyl(k, 'body', m.steelDark, { r: 0.0095, u0: 0.2, u1: 0.24, v: BORE, seg: 16 });
  cyl(k, 'body', m.steel, { r: 0.0068, u0: 0.24, u1: 0.255, v: BORE, seg: 14 });
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; box(k, 'body', m.black, { w: 0.003, h: 0.004, l: 0.01, u: 0.249, v: BORE + Math.sin(a) * 0.006, x: Math.cos(a) * 0.006, rz: a }); }
  cyl(k, 'body', m.black, { r: 0.0042, u0: 0.24, u1: 0.2555, v: BORE, seg: 12 });
  // top rail over the mag + open sights
  rail(k, 'body', m.steelDark, { u0: -0.12, u1: 0.15, v: 0.092, w: 0.02 });
  for (const [u, l] of [[-0.135, 0.03], [0.14, 0.03]]) box(k, 'body', m.polymer, { w: 0.03, h: 0.024, l, u, v: 0.08 }); // rail posts front + back
  box(k, 'body', m.polymer, { w: 0.012, h: 0.004, l: 0.27, u: 0.005, v: 0.09 }); // spine under the rail
  prof(k, 'body', m.steelDark, [[-0.11, 0.1], [-0.098, 0.1], [-0.099, 0.112], [-0.11, 0.112]], { w: 0.016, bevel: 0.0003 });
  for (const s of [-1, 1]) tritium(k, 'body', m.tritium, { u: -0.1105, v: 0.108, x: s * 0.005 });
  box(k, 'body', m.steelDark, { w: 0.003, h: 0.014, l: 0.004, u: 0.14, v: 0.106 });
  tritium(k, 'body', m.tritiumO, { u: 0.1378, v: 0.112, r: 0.0009 });
  // charging handles both sides
  k.part('slide');
  for (const s of [-1, 1]) cylX(k, 'slide', m.worn, { r: 0.0035, len: 0.01, u: 0.16, v: 0.05, x: s * 0.03, seg: 10 });
  // flat magazine on top (translucent smoky window shows the rounds)
  k.part('mag');
  sect(k, 'mag', m.polymer, [[-0.0145, 0.07], [0.0145, 0.07], [0.0145, 0.074], [-0.0145, 0.074]], { u0: -0.118, u1: 0.123, bevel: 0.0006 }); // floor
  sect(k, 'mag', m.polymer, [[-0.0145, 0.084], [0.0145, 0.084], [0.0145, 0.088], [-0.0145, 0.088]], { u0: -0.118, u1: 0.123, bevel: 0.0006 }); // roof
  for (let i = 0; i < 2; i++) for (let j = 0; j < 12; j++) box(k, 'mag', m.brass, { w: 0.009, h: 0.0042, l: 0.0042, u: -0.105 + j * 0.019 + i * 0.0095, v: 0.079, x: (i ? -1 : 1) * 0.004 }); // two rows of rounds, side-on
  for (const s of [-1, 1]) box(k, 'mag', m.glassDark, { w: 0.001, h: 0.011, l: 0.24, u: 0.0025, v: 0.079, x: s * 0.0144 }); // smoky window
  for (const u of [-0.118, 0.123]) box(k, 'mag', m.polymer, { w: 0.029, h: 0.018, l: 0.004, u, v: 0.079 }); // end caps
  box(k, 'mag', m.steelDark, { w: 0.02, h: 0.006, l: 0.012, u: -0.145, v: 0.085 }); // mag catch
  return { muzzle: [0.256, BORE], eject: [-0.05, -0.04, 0], aim: [-0.105, 0.108], length: 0.47 };
}

// ───────────────────────── WILDCAT (lever-action carbine) ─────────────────────────
// `lever` part pivots on the lever pin: rotation.x > 0 swings the loop down / forward (cycle after each shot).
function wildcat(k, m) {
  const BORE = 0.05, TUBE = 0.031;
  // receiver (blued steel) with rounded top, loading gate (right) and ejection port on top
  prof(k, 'body', m.blued, [[-0.075, 0.064], ['q', -0.068, 0.076, -0.05, 0.077], [0.108, 0.077], ['q', 0.115, 0.076, 0.115, 0.07], [0.115, 0.02],
    [0.06, 0.018], [-0.03, 0.018], ['q', -0.06, 0.02, -0.075, 0.034]], { w: 0.03, bevel: 0.0014 });
  box(k, 'body', m.black, { w: 0.014, h: 0.002, l: 0.05, u: 0.035, v: 0.0775 });            // top ejection port
  box(k, 'body', m.worn, { w: 0.01, h: 0.0015, l: 0.044, u: 0.033, v: 0.0779 });             // bolt top in the port
  prof(k, 'body', m.steelDark, [[0.06, 0.026], [0.1, 0.026], ['q', 0.104, 0.036, 0.1, 0.046], [0.06, 0.046], ['q', 0.056, 0.036, 0.06, 0.026]], { w: 0.0015, x: 0.0152, bevel: 0.0003 }); // loading gate
  for (const s of [-1, 1]) {
    screwX(k, 'body', m, { u: -0.04, v: 0.06, x: 0.0152, r: 0.0019 });
    screwX(k, 'body', m, { u: 0.08, v: 0.06, x: 0.0152, r: 0.0019 });
    box(k, 'body', m.worn, { w: 0.0012, h: 0.0012, l: 0.17, u: 0.02, v: 0.0745, x: s * 0.0135, rz: s * 0.7 }); // worn top edges
  }
  cylX(k, 'body', m.worn, { r: 0.0032, len: 0.032, u: 0.035, v: 0.018, seg: 10 }); // lever pin
  cylX(k, 'body', m.worn, { r: 0.0025, len: 0.031, u: -0.06, v: 0.05, seg: 10 });  // hammer pin
  // barrel + crown, scout rail, buckhorn rear sight, hooded front sight with bead
  cyl(k, 'body', m.blued, { r: 0.0098, r2: 0.0088, u0: 0.115, u1: 0.56, v: BORE, seg: 18 });
  cyl(k, 'body', m.worn, { r: 0.009, u0: 0.556, u1: 0.5605, v: BORE, seg: 18 });
  cyl(k, 'body', m.black, { r: 0.0058, u0: 0.545, u1: 0.561, v: BORE, seg: 12 });
  rail(k, 'body', m.steelDark, { u0: 0.13, u1: 0.26, v: BORE + 0.0095, w: 0.018 });
  for (const u of [0.15, 0.24]) screwX(k, 'body', m, { u, v: BORE + 0.006, x: 0.0098, r: 0.0014 });
  prof(k, 'body', m.blued, [[0.272, BORE + 0.009], [0.288, BORE + 0.009], [0.288, BORE + 0.016], ['q', 0.28, BORE + 0.021, 0.28, BORE + 0.021], [0.272, BORE + 0.016]], { w: 0.022, bevel: 0.0003 });
  for (const s of [-1, 1]) prof(k, 'body', m.blued, [[0.272, BORE + 0.015], [0.288, BORE + 0.015], [0.286, BORE + 0.024], [0.274, BORE + 0.024]], { w: 0.007, x: s * 0.0075, bevel: 0.0002 }); // buckhorn ears
  box(k, 'body', m.worn, { w: 0.001, h: 0.003, l: 0.0006, u: 0.2725, v: BORE + 0.019 }); // notch line
  box(k, 'body', m.blued, { w: 0.008, h: 0.006, l: 0.016, u: 0.54, v: BORE + 0.011 });     // front sight base
  box(k, 'body', m.blued, { w: 0.0022, h: 0.012, l: 0.004, u: 0.542, v: BORE + 0.016 });   // front blade
  sphere(k, 'body', m.bead, { r: 0.0019, u: 0.5405, v: BORE + 0.019, seg: 10 });
  sect(k, 'body', m.steelDark, [[-0.008, BORE + 0.008], [-0.007, BORE + 0.024], ['q', 0, BORE + 0.029, 0.007, BORE + 0.024], [0.008, BORE + 0.008], [0.0065, BORE + 0.008], [0.0055, BORE + 0.022], ['q', 0, BORE + 0.026, -0.0055, BORE + 0.022], [-0.0065, BORE + 0.008]], { u0: 0.532, u1: 0.552, bevel: 0.0003 }); // hood
  // tube magazine under the barrel + cap + barrel band
  cyl(k, 'body', m.blued, { r: 0.0082, u0: 0.115, u1: 0.5, v: TUBE, seg: 16 });
  lathe(k, 'body', m.steelDark, [[0, 0.5], [0.0092, 0.5], [0.0095, 0.504], [0.0095, 0.522], [0.008, 0.526], [0, 0.526]], { v: TUBE, seg: 16 });
  cylX(k, 'body', m.worn, { r: 0.0018, len: 0.02, u: 0.512, v: TUBE, seg: 8 });
  sect(k, 'body', m.blued, [[-0.0112, TUBE - 0.009], [0.0112, TUBE - 0.009], [0.0112, BORE + 0.006], ['q', 0, BORE + 0.013, -0.0112, BORE + 0.006]], { u0: 0.46, u1: 0.474, bevel: 0.0008 });
  cylX(k, 'body', m.worn, { r: 0.0017, len: 0.024, u: 0.467, v: (TUBE + BORE) / 2, seg: 8 });
  // wood fore-end (with checkering) + forend cap
  prof(k, 'body', m.wood, [[0.115, 0.064], [0.345, 0.062], ['q', 0.36, 0.058, 0.36, 0.044], [0.36, 0.026], ['q', 0.358, 0.018, 0.345, 0.018], [0.115, 0.019]], { w: 0.031, bevel: 0.002, seg: 8 });
  for (const s of [-1, 1]) prof(k, 'body', m.woodCheck, [[0.16, 0.056], [0.31, 0.055], [0.31, 0.026], [0.16, 0.026]], { w: 0.0012, x: s * 0.0157, bevel: 0.0003 });
  sect(k, 'body', m.blued, [[-0.0155, 0.02], [0.0155, 0.02], [0.0155, 0.06], ['q', 0, 0.066, -0.0155, 0.06]], { u0: 0.358, u1: 0.366, bevel: 0.0006 });
  // straight-grip wood stock + steel crescent buttplate + sling swivel
  prof(k, 'body', m.wood, [[-0.073, 0.066], ['q', -0.11, 0.064, -0.16, 0.058], ['q', -0.28, 0.066, -0.356, 0.078], [-0.36, 0.076], [-0.362, -0.062],
    [-0.34, -0.064], ['q', -0.22, -0.036, -0.16, -0.006], ['q', -0.11, 0.01, -0.09, 0.012], ['q', -0.076, 0.016, -0.075, 0.03]], { w: 0.034, bevel: 0.0024, seg: 10 });
  for (const s of [-1, 1]) prof(k, 'body', m.woodCheck, [[-0.085, 0.056], [-0.15, 0.052], [-0.16, 0.006], [-0.095, 0.014]], { w: 0.0012, x: s * 0.0172, bevel: 0.0003 });
  prof(k, 'body', m.blued, [[-0.36, 0.078], [-0.368, 0.079], ['q', -0.374, 0.042, -0.368, 0.006], ['q', -0.374, -0.03, -0.368, -0.064], [-0.36, -0.063]], { w: 0.035, bevel: 0.0012 }); // crescent plate
  for (const v of [0.07, -0.055]) cylX(k, 'body', m.worn, { r: 0.0018, len: 0.002, u: -0.369, v, seg: 8 });
  cylY(k, 'body', m.worn, { r: 0.0032, len: 0.008, u: -0.3, v: -0.048, seg: 10 });
  torusZ(k, 'body', m.worn, { R: 0.006, r: 0.0012, u: -0.3, v: -0.058 });
  trigger(k, m, { u: -0.012, vTop: 0.018, len: 0.02, mat: m.worn });
  // exposed hammer (spur with grip lines)
  k.part('hammer', -0.06, 0.05);
  prof(k, 'hammer', m.worn, [[-0.054, 0.046], [-0.066, 0.046], [-0.078, 0.074], ['q', -0.088, 0.084, -0.096, 0.08], [-0.09, 0.072], [-0.07, 0.062], [-0.056, 0.056]], { w: 0.0065, bevel: 0.0005 });
  for (let i = 0; i < 5; i++) box(k, 'hammer', m.steelDark, { w: 0.0068, h: 0.0011, l: 0.0016, u: -0.083 - i * 0.0022, v: 0.076 + i * 0.0012, rx: 0.5 });
  // big loop lever (pivots at the pin)
  k.part('lever', 0.035, 0.018);
  const L = [[0.042, 0.022], [0.03, 0.024], [-0.028, 0.019], ['q', -0.036, 0.012, -0.044, 0.006], [-0.085, 0.002], ['q', -0.122, 0.0, -0.124, -0.024],
    ['q', -0.124, -0.05, -0.096, -0.052], [-0.052, -0.05], ['q', -0.03, -0.046, -0.024, -0.024], [-0.012, 0.002], [0.03, 0.01], [0.044, 0.014]];
  const hole = [[-0.05, -0.006], [-0.086, -0.008], ['q', -0.112, -0.01, -0.112, -0.024], ['q', -0.112, -0.04, -0.094, -0.041], [-0.055, -0.04], ['q', -0.038, -0.037, -0.035, -0.022], ['q', -0.04, -0.009, -0.05, -0.006]];
  prof(k, 'lever', m.blued, L, { w: 0.0085, bevel: 0.0008, seg: 10, holes: [hole] });
  box(k, 'lever', m.worn, { w: 0.009, h: 0.0012, l: 0.05, u: -0.07, v: -0.051 }); // worn bottom of the loop
  return { muzzle: [0.561, BORE], eject: [0.035, 0.078, 0], aim: [0.272, BORE + 0.019], length: 0.94, lever: true };
}

// ───────────────────────── SERVICE HANDGUN (compact polymer, slab slide, square guard) ─────────────────────────
function serviceHandgun(k, m) {
  const BORE = 0.046;
  prof(k, 'body', m.polymer, [[-0.066, 0.032], [0.09, 0.032], [0.09, 0.017], ['q', 0.087, 0.0115, 0.08, 0.0115], [-0.014, 0.011],
    ['q', -0.019, 0.002, -0.021, -0.01], [-0.03, -0.074], ['q', -0.032, -0.083, -0.04, -0.083], [-0.064, -0.083], ['q', -0.073, -0.081, -0.072, -0.072],
    [-0.061, 0.003], ['q', -0.064, 0.016, -0.079, 0.019], ['q', -0.077, 0.028, -0.066, 0.032]], { w: 0.027, bevel: 0.0012 });
  // grip texture (large panels + front strap), mag well flare, backstrap insert
  for (const s of [-1, 1]) prof(k, 'body', m.grip, [[-0.024, -0.002], [-0.033, -0.07], [-0.066, -0.07], [-0.058, 0.002]], { w: 0.0016, x: s * 0.0135, bevel: 0.0003 });
  prof(k, 'body', m.grip, [[-0.022, -0.012], [-0.031, -0.074], [-0.035, -0.074], [-0.026, -0.012]], { w: 0.025, bevel: 0.0003 });
  prof(k, 'body', m.polymer, [[-0.059, 0.0], [-0.071, -0.07], [-0.075, -0.07], [-0.063, 0.0]], { w: 0.025, bevel: 0.0005 });
  // square trigger guard with a hook
  prof(k, 'body', m.polymer, [[-0.016, 0.012], [0.031, 0.012], [0.032, -0.019], [0.036, -0.021], [0.034, -0.024], [-0.01, -0.024], ['q', -0.02, -0.024, -0.02, -0.012]],
    { w: 0.012, bevel: 0.0007, holes: [[[-0.011, 0.009], [0.027, 0.009], [0.027, -0.019], [-0.008, -0.019], ['q', -0.015, -0.019, -0.015, -0.011]]] });
  trigger(k, m, { u: 0.001, vTop: 0.011, len: 0.017, mat: m.polymer });
  box(k, 'body', m.worn, { w: 0.002, h: 0.01, l: 0.0015, u: 0.0025, v: 0.0025 });
  rail(k, 'body', m.polymer, { u0: 0.044, u1: 0.084, v: 0.011, ang: Math.PI, w: 0.019 });
  cylX(k, 'body', m.steelDark, { r: 0.0032, len: 0.003, u: -0.016, v: 0.002, x: -0.0135, seg: 10 }); // mag release
  prof(k, 'body', m.steelDark, [[-0.006, 0.029], [0.03, 0.029], [0.032, 0.026], [-0.003, 0.025]], { w: 0.0018, x: -0.0143, bevel: 0.0003 }); // slide stop
  // magazine
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[-0.024, 0.03], [-0.052, 0.03], [-0.068, -0.082], [-0.034, -0.082]], { w: 0.019, bevel: 0.0005 });
  prof(k, 'mag', m.polymer, [[-0.032, -0.081], [-0.069, -0.081], ['q', -0.073, -0.086, -0.068, -0.09], [-0.034, -0.09], ['q', -0.029, -0.086, -0.032, -0.081]], { w: 0.025, bevel: 0.0008 });
  witness(k, 'mag', m, { u: -0.044, v0: -0.002, step: 0.011, n: 4, x: 0.0096 });
  box(k, 'mag', m.brass, { w: 0.008, h: 0.0036, l: 0.014, u: -0.034, v: 0.031, rx: 0.08 });
  // slab-sided slide: flat top, angled serrations, optic cover plate
  k.part('slide');
  sect(k, 'slide', m.steel, [[-0.0122, 0.032], [0.0122, 0.032], [0.0122, 0.0548], [0.0102, 0.058], [-0.0102, 0.058], [-0.0122, 0.0548]], { u0: -0.068, u1: 0.094, bevel: 0.0008 });
  for (let i = 0; i < 7; i++) box(k, 'slide', m.steel, { w: 0.0264, h: 0.015, l: 0.0018, u: -0.062 + i * 0.004, v: 0.044, rx: 0.32 });
  for (let i = 0; i < 4; i++) box(k, 'slide', m.steel, { w: 0.0264, h: 0.012, l: 0.0018, u: 0.07 + i * 0.004, v: 0.045, rx: 0.32 });
  box(k, 'slide', m.steelDark, { w: 0.0175, h: 0.0016, l: 0.034, u: -0.026, v: 0.0582 });                 // optic cover plate
  for (const u of [-0.038, -0.014]) cylY(k, 'slide', m.worn, { r: 0.0015, len: 0.001, u, v: 0.0592, seg: 8 });
  box(k, 'slide', m.black, { w: 0.016, h: 0.009, l: 0.028, u: 0.012, v: 0.054, x: 0.003 });                // ejection port
  box(k, 'slide', m.worn, { w: 0.011, h: 0.0035, l: 0.026, u: 0.011, v: 0.0566 });
  box(k, 'slide', m.worn, { w: 0.0014, h: 0.003, l: 0.018, u: -0.012, v: 0.049, x: 0.0126 });             // extractor
  box(k, 'slide', m.steelDark, { w: 0.018, h: 0.017, l: 0.0016, u: -0.0685, v: 0.045 });                  // rear plate
  // U-notch rear sight + front dot
  prof(k, 'slide', m.steelDark, [[-0.064, 0.058], [-0.054, 0.058], [-0.055, 0.0605], [-0.064, 0.0605]], { w: 0.016, bevel: 0.0003 });
  for (const s of [-1, 1]) prof(k, 'slide', m.steelDark, [[-0.064, 0.06], [-0.055, 0.06], [-0.056, 0.0655], [-0.064, 0.0655]], { w: 0.0058, x: s * 0.0052, bevel: 0.0002 });
  for (const s of [-1, 1]) tritium(k, 'slide', m.tritium, { u: -0.0645, v: 0.0628, x: s * 0.0052 });
  prof(k, 'slide', m.steelDark, [[0.081, 0.058], [0.089, 0.058], [0.0875, 0.0645], [0.0825, 0.0645]], { w: 0.0032, bevel: 0.0002 });
  tritium(k, 'slide', m.tritiumO, { u: 0.0822, v: 0.0625 });
  // barrel crown + guide rod
  cyl(k, 'body', m.worn, { r: 0.0062, u0: 0.088, u1: 0.0955, v: BORE, seg: 16 });
  cyl(k, 'body', m.black, { r: 0.0041, u0: 0.088, u1: 0.0959, v: BORE, seg: 12 });
  cyl(k, 'body', m.steelDark, { r: 0.0038, u0: 0.088, u1: 0.0935, v: 0.025, seg: 10 });
  return { muzzle: [0.096, BORE], eject: [0.012, 0.056, 0.01], aim: [-0.06, 0.0635], length: 0.18 };
}

// ───────────────────────── HEAVY .45 (steel single-stack, wood grips, skeleton hammer, grip safety) ─────────────────────────
function heavy45(k, m) {
  const BORE = 0.05;
  prof(k, 'body', m.steel, [[-0.086, 0.036], [0.112, 0.036], [0.112, 0.017], ['q', 0.108, 0.013, 0.1, 0.013], [0.032, 0.013], [-0.014, 0.013],
    ['q', -0.019, 0.003, -0.021, -0.008], [-0.028, -0.092], [-0.069, -0.092], [-0.073, -0.082], [-0.066, 0.006], ['q', -0.08, 0.018, -0.094, 0.024], ['q', -0.096, 0.032, -0.086, 0.036]],
  { w: 0.023, bevel: 0.0011 });
  // front strap checkering + mainspring housing lines
  for (let i = 0; i < 10; i++) box(k, 'body', m.steelDark, { w: 0.022, h: 0.0012, l: 0.002, u: -0.021 - i * 0.0007, v: -0.012 - i * 0.0075, rx: -0.1 });
  for (let i = 0; i < 6; i++) box(k, 'body', m.steelDark, { w: 0.02, h: 0.0012, l: 0.002, u: -0.071 + i * 0.0007, v: -0.05 - i * 0.006 });
  // wood grip panels (checkered) with screws
  for (const s of [-1, 1]) prof(k, 'body', m.woodCheck, [[-0.022, -0.004], [-0.029, -0.086], [-0.067, -0.086], [-0.062, -0.004]], { w: 0.003, x: s * 0.0122, bevel: 0.0007 });
  screwX(k, 'body', m, { u: -0.04, v: -0.014, x: 0.0138, r: 0.0022 });
  screwX(k, 'body', m, { u: -0.05, v: -0.074, x: 0.0138, r: 0.0022 });
  // grip safety (beavertail + lever at the back of the grip)
  prof(k, 'body', m.steelDark, [[-0.062, 0.014], [-0.086, 0.024], ['q', -0.1, 0.03, -0.098, 0.022], [-0.074, 0.008], [-0.072, -0.034], [-0.066, -0.036], [-0.064, 0.002]], { w: 0.016, bevel: 0.0006 });
  // thumb safety (left), slide stop, mag release
  prof(k, 'body', m.steelDark, [[-0.062, 0.03], [-0.044, 0.033], [-0.04, 0.03], [-0.06, 0.026]], { w: 0.0022, x: -0.0125, bevel: 0.0003 });
  prof(k, 'body', m.steelDark, [[-0.012, 0.031], [0.03, 0.031], [0.034, 0.026], [-0.008, 0.025], [-0.014, 0.028]], { w: 0.0022, x: -0.0125, bevel: 0.0003 });
  cylX(k, 'body', m.steelDark, { r: 0.0034, len: 0.003, u: -0.015, v: 0.004, x: -0.012, seg: 10 });
  // steel trigger guard + long flat trigger
  triggerGuard(k, m, { u0: -0.018, u1: 0.034, vTop: 0.014, vBot: -0.022, w: 0.011, mat: m.steel });
  prof(k, 'body', m.worn, [[-0.002, 0.013], [0.004, 0.013], [0.005, -0.006], [-0.003, -0.006]], { w: 0.0055, bevel: 0.0005 });
  for (let i = 0; i < 4; i++) box(k, 'body', m.steelDark, { w: 0.006, h: 0.0008, l: 0.0006, u: 0.0055, v: 0.008 - i * 0.004 });
  // single-stack magazine (flush) with base pad
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[-0.025, 0.032], [-0.052, 0.032], [-0.066, -0.09], [-0.032, -0.09]], { w: 0.015, bevel: 0.0004 });
  prof(k, 'mag', m.polymer, [[-0.03, -0.089], [-0.069, -0.089], [-0.069, -0.096], [-0.03, -0.096]], { w: 0.021, bevel: 0.0007 });
  witness(k, 'mag', m, { u: -0.045, v0: 0.0, step: 0.012, n: 5, x: 0.0076 });
  box(k, 'mag', m.brass, { w: 0.0075, h: 0.004, l: 0.016, u: -0.036, v: 0.034, rx: 0.08 });
  // slide: rounded top, vertical rear serrations, lowered port, barrel bushing
  k.part('slide');
  const S = [[-0.0115, 0.036], [0.0115, 0.036], [0.0115, 0.054], ['q', 0.0115, 0.0615, 0.004, 0.0625], [-0.004, 0.0625], ['q', -0.0115, 0.0615, -0.0115, 0.054]];
  sect(k, 'slide', m.steel, S, { u0: -0.086, u1: 0.116, bevel: 0.0009 });
  for (let i = 0; i < 10; i++) box(k, 'slide', m.steel, { w: 0.0244, h: 0.016, l: 0.0016, u: -0.081 + i * 0.0032, v: 0.046 });
  for (const sx of [-1, 1]) box(k, 'slide', m.worn, { w: 0.0014, h: 0.0012, l: 0.2, u: 0.015, v: 0.0545, x: sx * 0.0112, rz: sx * 0.5 });
  box(k, 'slide', m.black, { w: 0.015, h: 0.012, l: 0.032, u: 0.014, v: 0.054, x: 0.004 });
  box(k, 'slide', m.worn, { w: 0.0105, h: 0.004, l: 0.03, u: 0.013, v: 0.059 });
  box(k, 'slide', m.worn, { w: 0.0016, h: 0.0034, l: 0.024, u: -0.016, v: 0.05, x: 0.0116 }); // extractor
  cyl(k, 'slide', m.worn, { r: 0.0098, u0: 0.113, u1: 0.12, v: BORE, seg: 20 }); // bushing
  cyl(k, 'slide', m.worn, { r: 0.0052, u0: 0.113, u1: 0.119, v: 0.027, seg: 12 }); // recoil spring plug
  // sights
  prof(k, 'slide', m.steelDark, [[-0.082, 0.062], [-0.07, 0.062], [-0.071, 0.0648], [-0.082, 0.0648]], { w: 0.015, bevel: 0.0003 });
  for (const s of [-1, 1]) prof(k, 'slide', m.steelDark, [[-0.082, 0.064], [-0.071, 0.064], [-0.073, 0.07], [-0.082, 0.0705]], { w: 0.0055, x: s * 0.0048, bevel: 0.0002 });
  for (const s of [-1, 1]) tritium(k, 'slide', m.tritium, { u: -0.0825, v: 0.0675, x: s * 0.0048 });
  prof(k, 'slide', m.steelDark, [[0.1, 0.062], [0.108, 0.062], [0.1065, 0.069], [0.1015, 0.069]], { w: 0.003, bevel: 0.0002 });
  tritium(k, 'slide', m.tritiumO, { u: 0.1012, v: 0.0672 });
  // barrel crown
  cyl(k, 'body', m.worn, { r: 0.0072, u0: 0.116, u1: 0.123, v: BORE, seg: 18 });
  cyl(k, 'body', m.black, { r: 0.0058, u0: 0.116, u1: 0.1235, v: BORE, seg: 14 });
  // skeleton hammer (ring hammer with a hole)
  k.part('hammer', -0.088, 0.05);
  prof(k, 'hammer', m.worn, [[-0.084, 0.044], [-0.092, 0.046], ['q', -0.104, 0.054, -0.102, 0.066], ['q', -0.096, 0.072, -0.088, 0.064], [-0.084, 0.05]],
    { w: 0.0065, bevel: 0.0005, holes: [circlePath(-0.095, 0.059, 0.0035)] });
  return { muzzle: [0.124, BORE], eject: [0.014, 0.058, 0.01], aim: [-0.077, 0.0675], length: 0.22 };
}

// ───────────────────────── TACTICAL SHOTGUN (semi-auto, box mag, ghost rings) ─────────────────────────
function tacShotgun(k, m) {
  const BORE = 0.06, R = 0.027;
  // upper receiver + full-length top rail
  sect(k, 'body', m.alloy, [[-0.017, 0.028], [0.017, 0.028], [0.017, 0.072], [0.013, 0.078], [-0.013, 0.078], [-0.017, 0.072]], { u0: -0.125, u1: 0.135, bevel: 0.0012 });
  rail(k, 'body', m.alloy, { u0: -0.12, u1: 0.42, v: 0.078, w: 0.021 });
  box(k, 'body', m.black, { w: 0.003, h: 0.02, l: 0.07, u: 0.03, v: 0.055, x: 0.0165 }); // big ejection port
  box(k, 'body', m.worn, { w: 0.002, h: 0.015, l: 0.064, u: 0.028, v: 0.055, x: 0.016 });
  box(k, 'body', m.shell, { w: 0.003, h: 0.012, l: 0.02, u: 0.048, v: 0.052, x: 0.0163 }); // shell in the chamber
  // lower receiver + magwell
  prof(k, 'body', m.alloy, [[-0.125, 0.03], [0.135, 0.03], [0.135, 0.016], ['q', 0.128, 0.006, 0.12, 0.006], [0.118, -0.028], [0.042, -0.028], [0.04, 0.004],
    [-0.055, 0.004], ['q', -0.09, 0.0, -0.11, 0.008], [-0.125, 0.016]], { w: 0.036, bevel: 0.0012 });
  for (const s of [-1, 1]) box(k, 'body', m.alloy, { w: 0.002, h: 0.003, l: 0.08, u: 0.08, v: -0.024, x: s * 0.0185 });
  screwX(k, 'body', m, { u: 0.12, v: 0.022, x: 0.0185, r: 0.0026 });
  screwX(k, 'body', m, { u: -0.1, v: 0.022, x: 0.0185, r: 0.0026 });
  cylX(k, 'body', m.steelDark, { r: 0.0042, len: 0.004, u: 0.034, v: 0.01, x: 0.018, seg: 12 }); // mag release
  prof(k, 'body', m.steelDark, [[-0.06, 0.02], [-0.04, 0.027], [-0.038, 0.022], [-0.058, 0.014]], { w: 0.002, x: -0.019, bevel: 0.0003 }); // safety
  triggerGuard(k, m, { u0: -0.026, u1: 0.036, vTop: 0.005, vBot: -0.025, w: 0.012, mat: m.alloy });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02 });
  rifleGrip(k, m);
  // handguard (octagon, M-LOK) + barrel + muzzle brake
  octTube(k, m.polymer, { R, v: BORE, u0: 0.135, u1: 0.43 });
  mlok(k, m, { R, v: BORE, u0: 0.17, n: 4, step: 0.065, angs: [0, Math.PI, -Math.PI / 2, -Math.PI / 4, -3 * Math.PI / 4] });
  cyl(k, 'body', m.steel, { r: 0.0118, r2: 0.0112, u0: 0.43, u1: 0.585, v: BORE, seg: 18 });
  brake(k, m, { u0: 0.582, u1: 0.626, v: BORE, r: 0.0152 });
  // ghost-ring rear (with protective ears) + protected front blade
  box(k, 'body', m.steelDark, { w: 0.022, h: 0.006, l: 0.026, u: -0.1, v: 0.0892 });
  for (const s of [-1, 1]) prof(k, 'body', m.steelDark, [[-0.112, 0.092], [-0.088, 0.092], [-0.094, 0.108], [-0.106, 0.108]], { w: 0.003, x: s * 0.0095, bevel: 0.0003 });
  sect(k, 'body', m.steelDark, [[-0.007, 0.092], [0.007, 0.092], [0.007, 0.104], [-0.007, 0.104]], { u0: -0.103, u1: -0.097, bevel: 0.0003, holes: [circlePath(0, 0.099, 0.0032)] });
  torusZ(k, 'body', m.worn, { R: 0.0045, r: 0.0012, u: -0.1, v: 0.099 });
  box(k, 'body', m.steelDark, { w: 0.022, h: 0.006, l: 0.02, u: 0.405, v: 0.0892 });
  for (const s of [-1, 1]) prof(k, 'body', m.steelDark, [[0.396, 0.092], [0.414, 0.092], [0.41, 0.108], [0.4, 0.108]], { w: 0.003, x: s * 0.0095, bevel: 0.0003 });
  box(k, 'body', m.steelDark, { w: 0.0026, h: 0.009, l: 0.004, u: 0.405, v: 0.0955 });
  tritium(k, 'body', m.tritiumO, { u: 0.4028, v: 0.099, r: 0.001 });
  // collapsible stock on a buffer tube + adjustment lever + buttpad
  cyl(k, 'body', m.steelDark, { r: 0.0148, u0: -0.32, u1: -0.123, v: BORE, seg: 16 });
  cyl(k, 'body', m.alloy, { r: 0.0168, u0: -0.135, u1: -0.125, v: BORE, seg: 16 });
  for (let i = 0; i < 6; i++) box(k, 'body', m.black, { w: 0.0025, h: 0.002, l: 0.004, u: -0.2 - i * 0.02, v: BORE - 0.0148 });
  prof(k, 'body', m.polymer, [[-0.19, 0.076], ['q', -0.21, 0.082, -0.25, 0.083], [-0.32, 0.083], [-0.327, 0.076], [-0.327, -0.058],
    ['q', -0.32, -0.064, -0.306, -0.058], [-0.24, 0.016], ['q', -0.215, 0.03, -0.19, 0.034]],
  { w: 0.036, bevel: 0.0018, holes: [[[-0.258, 0.064], [-0.308, 0.066], [-0.31, -0.03], [-0.29, -0.022]]] });
  box(k, 'body', m.polymer, { w: 0.011, h: 0.013, l: 0.034, u: -0.205, v: 0.033 });
  cylX(k, 'body', m.worn, { r: 0.0045, len: 0.04, u: -0.226, v: 0.03, seg: 10 }); // QD sling cup
  prof(k, 'body', m.rubber, [[-0.325, 0.08], [-0.339, 0.08], ['q', -0.342, 0.01, -0.339, -0.056], [-0.325, -0.059]], { w: 0.037, bevel: 0.0013 });
  // box magazine with shells showing at the top
  k.part('mag');
  prof(k, 'mag', m.polymer, [[0.047, 0.03], [0.114, 0.03], ['q', 0.118, -0.04, 0.13, -0.098], [0.062, -0.104], ['q', 0.05, -0.04, 0.047, 0.03]], { w: 0.033, bevel: 0.001, seg: 8 });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(k, 'mag', m.polymer, { w: 0.0016, h: 0.004, l: 0.05, u: 0.088, v: -0.015 - i * 0.02, x: s * 0.0168 });
  prof(k, 'mag', m.polymer, [[0.058, -0.1], [0.132, -0.094], ['q', 0.137, -0.1, 0.133, -0.108], [0.06, -0.114], ['q', 0.052, -0.11, 0.058, -0.1]], { w: 0.037, bevel: 0.0012 });
  cyl(k, 'mag', m.shell, { r: 0.0098, u0: 0.052, u1: 0.108, v: 0.032, seg: 14 });
  cyl(k, 'mag', m.brass, { r: 0.0102, u0: 0.048, u1: 0.06, v: 0.032, seg: 14 });
  // charging handle (right side) = slide
  k.part('slide');
  box(k, 'slide', m.black, { w: 0.003, h: 0.005, l: 0.05, u: 0.1, v: 0.068, x: 0.017 });
  cylX(k, 'slide', m.worn, { r: 0.0038, r2: 0.0048, len: 0.018, u: 0.12, v: 0.068, x: 0.026, seg: 12 });
  return { muzzle: [0.627, BORE], eject: [0.03, 0.06, 0.02], aim: [-0.1, 0.099], length: 0.97 };
}

// ───────────────────────── BULLPUP SNIPER (action behind the grip, integrated scope) ─────────────────────────
function bullpupSniper(k, m) {
  const BORE = 0.057, SC = 0.112;
  // one-piece chassis: forend in front of the grip, action + mag behind it, high cheek rest
  prof(k, 'body', m.tanSmooth, [[0.2, 0.066], ['q', 0.212, 0.064, 0.212, 0.048], [0.212, 0.022], ['q', 0.208, 0.012, 0.195, 0.012], [0.04, 0.012], [0.036, 0.006],
    [-0.06, 0.004], [-0.13, 0.004], [-0.2, 0.0], ['q', -0.25, -0.022, -0.3, -0.052], [-0.334, -0.062], [-0.34, -0.056], [-0.34, 0.078],
    [-0.322, 0.084], [-0.19, 0.084], ['q', -0.14, 0.082, -0.115, 0.066]], { w: 0.044, bevel: 0.0022, seg: 10 });
  for (const s of [-1, 1]) {
    prof(k, 'body', m.tan, [[0.18, 0.058], [0.06, 0.058], [0.06, 0.02], [0.18, 0.02]], { w: 0.0014, x: s * 0.0222, bevel: 0.0003 });
    prof(k, 'body', m.tan, [[-0.2, 0.076], [-0.31, 0.076], [-0.31, 0.02], [-0.22, 0.012]], { w: 0.0014, x: s * 0.0222, bevel: 0.0003 }); // cheek pads
    for (let i = 0; i < 4; i++) box(k, 'body', m.black, { w: 0.003, h: 0.008, l: 0.02, u: 0.08 + i * 0.03, v: 0.04, x: s * 0.0222 });
  }
  rifleGrip(k, m, m.tanSmooth);
  triggerGuard(k, m, { u0: -0.026, u1: 0.036, vTop: 0.005, vBot: -0.026, w: 0.013, mat: m.tanSmooth });
  trigger(k, m, { u: 0.006, vTop: 0.006, len: 0.02, mat: m.worn });
  prof(k, 'body', m.rubber, [[-0.338, 0.082], [-0.352, 0.082], ['q', -0.356, 0.01, -0.352, -0.06], [-0.338, -0.062]], { w: 0.043, bevel: 0.0014 });
  cylY(k, 'body', m.worn, { r: 0.0035, len: 0.008, u: -0.3, v: -0.054, seg: 10 });
  cylY(k, 'body', m.worn, { r: 0.0035, len: 0.008, u: 0.18, v: 0.01, seg: 10 });
  // receiver tube (top shows above the chassis) + port behind the grip
  cyl(k, 'body', m.steel, { r: 0.0165, u0: -0.27, u1: 0.06, v: BORE, seg: 22 });
  box(k, 'body', m.black, { w: 0.004, h: 0.012, l: 0.07, u: -0.15, v: BORE + 0.004, x: 0.0158 });
  box(k, 'body', m.worn, { w: 0.003, h: 0.009, l: 0.064, u: -0.15, v: BORE + 0.004, x: 0.0152 });
  box(k, 'body', m.black, { w: 0.004, h: 0.006, l: 0.03, u: -0.235, v: BORE + 0.004, x: 0.016 }); // bolt handle notch
  screwX(k, 'body', m, { u: -0.05, v: 0.03, x: 0.0222 });
  screwX(k, 'body', m, { u: -0.25, v: 0.03, x: 0.0222 });
  // fluted barrel + brake
  cyl(k, 'body', m.steel, { r: 0.013, r2: 0.0098, u0: 0.06, u1: 0.52, v: BORE, seg: 20 });
  cyl(k, 'body', m.steel, { r: 0.015, u0: 0.058, u1: 0.072, v: BORE, seg: 20 });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; box(k, 'body', m.steelDark, { w: 0.0032, h: 0.0032, l: 0.26, u: 0.36, v: BORE + Math.sin(a) * 0.0102, x: Math.cos(a) * 0.0102, rz: a + Math.PI / 4 }); }
  brake(k, m, { u0: 0.518, u1: 0.565, v: BORE, r: 0.0145 });
  // integrated scope on a bridge mount
  box(k, 'body', m.steelDark, { w: 0.022, h: 0.006, l: 0.3, u: -0.07, v: BORE + 0.018 });
  const scopeLens = smallScope(k, m, { SC, base: BORE + 0.021, u0: -0.25, u1: 0.17, ringU: [-0.14, 0.06], bellR: 0.025 });
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; box(k, 'body', m.steelDark, { w: 0.0016, h: 0.0016, l: 0.012, u: 0.12, v: SC + Math.sin(a) * 0.0195, x: Math.cos(a) * 0.0195, rz: a }); } // focus ring
  cylX(k, 'body', m.steelDark, { r: 0.0098, len: 0.012, u: -0.04, v: SC, x: -0.017, seg: 16 }); // parallax knob
  // folded bipod under the forend
  box(k, 'body', m.steelDark, { w: 0.03, h: 0.01, l: 0.02, u: 0.19, v: 0.006 });
  for (const s of [-1, 1]) {
    cyl(k, 'body', m.steelDark, { r: 0.0042, u0: 0.06, u1: 0.19, v: 0.002, x: s * 0.009, seg: 10 });
    sphere(k, 'body', m.rubber, { r: 0.0052, u: 0.058, v: 0.002, x: s * 0.009, seg: 10 });
  }
  // magazine behind the grip
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[-0.1, 0.012], [-0.04, 0.012], [-0.044, -0.05], [-0.104, -0.05]], { w: 0.026, bevel: 0.0008 });
  prof(k, 'mag', m.polymer, [[-0.106, -0.048], [-0.042, -0.048], [-0.042, -0.058], [-0.106, -0.058]], { w: 0.03, bevel: 0.001 });
  witness(k, 'mag', m, { u: -0.07, v0: -0.01, step: 0.012, n: 3, x: 0.0132 });
  // bolt at the back (rotates about the bore axis, then pulls back)
  k.part('bolt', 0, BORE);
  cyl(k, 'bolt', m.steel, { r: 0.0148, r2: 0.0158, u0: -0.29, u1: -0.268, v: BORE, seg: 18 });
  cyl(k, 'bolt', m.worn, { r: 0.0035, u0: -0.296, u1: -0.288, v: BORE, seg: 10 });
  const handle = new THREE.CylinderGeometry(0.0035, 0.0045, 0.046, 10);
  handle.rotateZ(-Math.PI / 2 + 0.55);
  handle.translate(0.024, BORE - 0.012, 0.235);
  k.add('bolt', m.worn, handle);
  sphere(k, 'bolt', m.polymer, { r: 0.009, u: -0.237, v: BORE - 0.025, x: 0.045, seg: 14, sy: 1.15 });
  cyl(k, 'bolt', m.worn, { r: 0.006, u0: -0.243, u1: -0.227, v: BORE, x: 0.0152, seg: 12 });
  return { muzzle: [0.566, BORE], eject: [-0.15, BORE + 0.006, 0.02], aim: [-0.25, SC], scopeLens, length: 0.92 };
}


// ───────────────────────── v12: BATTLE RIFLE (semi-auto .308, wood + steel, 20-round mag) ─────────────────────────
function battleRifle(k, m) {
  const BORE = 0.052;
  // stamped steel receiver with a dust cover + rib
  sect(k, 'body', m.steel, [[-0.0175, 0.03], [0.0175, 0.03], [0.0175, 0.068], ['q', 0.0175, 0.078, 0.008, 0.08], [-0.008, 0.08], ['q', -0.0175, 0.078, -0.0175, 0.068]], { u0: -0.15, u1: 0.17, bevel: 0.0012 });
  for (const s of [-1, 1]) { box(k, 'body', m.steelDark, { w: 0.002, h: 0.004, l: 0.3, u: 0.01, v: 0.04, x: s * 0.0178 }); box(k, 'body', m.steelDark, { w: 0.0016, h: 0.026, l: 0.002, u: -0.12, v: 0.054, x: s * 0.0178 }); }
  box(k, 'body', m.black, { w: 0.003, h: 0.016, l: 0.06, u: 0.03, v: 0.055, x: 0.0168 }); // ejection port
  box(k, 'body', m.worn, { w: 0.002, h: 0.011, l: 0.054, u: 0.028, v: 0.055, x: 0.0164 });
  rail(k, 'body', m.steelDark, { u0: -0.1, u1: 0.1, v: 0.08, w: 0.02 });
  // trigger group + magwell
  prof(k, 'body', m.steel, [[-0.12, 0.031], [0.16, 0.031], [0.16, 0.018], [0.124, 0.006], [0.12, -0.03], [0.046, -0.03], [0.042, 0.004], [-0.06, 0.004], [-0.12, 0.014]], { w: 0.033, bevel: 0.001 });
  triggerGuard(k, m, { u0: -0.028, u1: 0.034, vTop: 0.005, vBot: -0.026, w: 0.012, mat: m.steel });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02, mat: m.worn });
  screwX(k, 'body', m, { u: 0.14, v: 0.022, x: 0.017, r: 0.0026 });
  screwX(k, 'body', m, { u: -0.1, v: 0.022, x: 0.017, r: 0.0026 });
  prof(k, 'body', m.steelDark, [[-0.064, 0.02], [-0.044, 0.026], [-0.042, 0.021], [-0.062, 0.014]], { w: 0.002, x: -0.018, bevel: 0.0003 });
  // wooden stock with a pistol-grip wrist + steel buttplate
  prof(k, 'body', m.wood, [[-0.12, 0.06], ['q', -0.2, 0.062, -0.42, 0.07], [-0.43, 0.07], [-0.432, -0.07], ['q', -0.38, -0.064, -0.2, -0.02],
    ['q', -0.1, -0.03, -0.085, -0.09], [-0.05, -0.092], ['q', -0.05, -0.04, -0.03, 0.006], [-0.12, 0.012]], { w: 0.038, bevel: 0.003, seg: 10 });
  for (const s of [-1, 1]) prof(k, 'body', m.woodCheck, [[-0.06, -0.01], [-0.072, -0.07], [-0.088, -0.07], [-0.08, -0.008]], { w: 0.0014, x: s * 0.0186, bevel: 0.0003 });
  prof(k, 'body', m.steelDark, [[-0.43, 0.072], [-0.442, 0.072], ['q', -0.446, 0.0, -0.442, -0.072], [-0.43, -0.072]], { w: 0.039, bevel: 0.0012 });
  cylX(k, 'body', m.worn, { r: 0.005, len: 0.04, u: -0.36, v: -0.04, seg: 10 }); // sling swivel
  // wooden handguard with steel vent cap, long barrel, flash hider, bayonet lug
  prof(k, 'body', m.wood, [[0.17, 0.074], [0.44, 0.074], [0.45, 0.062], [0.45, 0.03], [0.44, 0.024], [0.17, 0.024]], { w: 0.04, bevel: 0.003 });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.002, h: 0.006, l: 0.022, u: 0.2 + i * 0.05, v: 0.062, x: s * 0.0198 });
  cyl(k, 'body', m.steelDark, { r: 0.021, u0: 0.44, u1: 0.46, v: BORE, seg: 18 });
  cyl(k, 'body', m.steel, { r: 0.0105, r2: 0.0095, u0: 0.46, u1: 0.68, v: BORE, seg: 16 });
  cyl(k, 'body', m.steel, { r: 0.0062, u0: 0.46, u1: 0.6, v: BORE - 0.018, seg: 10 }); // gas tube
  box(k, 'body', m.steelDark, { w: 0.016, h: 0.03, l: 0.022, u: 0.58, v: BORE - 0.008 }); // gas block
  cyl(k, 'body', m.steelDark, { r: 0.0122, u0: 0.68, u1: 0.73, v: BORE, seg: 16 });
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; box(k, 'body', m.black, { w: 0.003, h: 0.004, l: 0.032, u: 0.712, v: BORE + Math.sin(a) * 0.011, x: Math.cos(a) * 0.011, rz: a }); }
  cyl(k, 'body', m.black, { r: 0.006, u0: 0.69, u1: 0.731, v: BORE, seg: 12 });
  // aperture rear sight + protected front post
  box(k, 'body', m.steelDark, { w: 0.02, h: 0.01, l: 0.02, u: -0.12, v: 0.085 });
  sect(k, 'body', m.steelDark, [[-0.008, 0.09], [0.008, 0.09], [0.008, 0.106], [-0.008, 0.106]], { u0: -0.124, u1: -0.118, bevel: 0.0003, holes: [circlePath(0, 0.099, 0.0024)] });
  box(k, 'body', m.steelDark, { w: 0.022, h: 0.012, l: 0.014, u: 0.585, v: 0.078 });
  for (const s of [-1, 1]) box(k, 'body', m.steelDark, { w: 0.002, h: 0.018, l: 0.012, u: 0.585, v: 0.092, x: s * 0.0095 });
  box(k, 'body', m.steelDark, { w: 0.0024, h: 0.014, l: 0.003, u: 0.585, v: 0.091 });
  // 20-round steel mag
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[0.046, 0.03], [0.116, 0.03], ['q', 0.12, -0.04, 0.128, -0.1], [0.06, -0.104], ['q', 0.05, -0.04, 0.046, 0.03]], { w: 0.025, bevel: 0.0007, seg: 8 });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) box(k, 'mag', m.steel, { w: 0.0012, h: 0.004, l: 0.05, u: 0.086, v: 0.0 - i * 0.02, x: s * 0.013 });
  prof(k, 'mag', m.steelDark, [[0.058, -0.102], [0.13, -0.098], [0.131, -0.108], [0.059, -0.112]], { w: 0.028, bevel: 0.0008 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.03, u: 0.08, v: 0.031 });
  // charging handle (right) = slide
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.004, h: 0.006, l: 0.05, u: 0.12, v: 0.066, x: 0.018 });
  cylX(k, 'slide', m.worn, { r: 0.0042, r2: 0.005, len: 0.016, u: 0.142, v: 0.066, x: 0.028, seg: 12 });
  return { muzzle: [0.732, BORE], eject: [0.03, 0.058, 0.02], aim: [-0.12, 0.099], length: 1.18 };
}

// ───────────────────────── v12: REVOLVER CARBINE (.357, 8-shot cylinder, long barrel, wood stock) ─────────────────────────
function revolverCarbine(k, m) {
  const BORE = 0.054, CY = 0.042;
  prof(k, 'body', m.blued, [[-0.06, 0.05], ['q', -0.058, 0.066, -0.04, 0.07], [0.075, 0.07], [0.075, 0.028], [0.05, 0.022], [-0.022, 0.012], ['q', -0.045, 0.008, -0.06, 0.02]],
  { w: 0.028, bevel: 0.0012, holes: [[[-0.004, 0.02], [0.054, 0.02], [0.054, 0.064], [-0.004, 0.064]]] });
  box(k, 'body', m.blued, { w: 0.005, h: 0.004, l: 0.058, u: 0.025, v: 0.066 });
  screwX(k, 'body', m, { u: -0.02, v: 0.032, x: 0.0142 });
  screwX(k, 'body', m, { u: 0.064, v: 0.03, x: 0.0142 });
  // long octagon barrel + full-length ejector housing + front bead
  octTube(k, m.blued, { R: 0.0115, v: BORE, u0: 0.074, u1: 0.5 });
  cyl(k, 'body', m.blued, { r: 0.006, u0: 0.074, u1: 0.3, v: 0.033, seg: 12 });
  cyl(k, 'body', m.worn, { r: 0.0068, u0: 0.3, u1: 0.31, v: 0.033, seg: 12 });
  box(k, 'body', m.blued, { w: 0.006, h: 0.01, l: 0.008, u: 0.49, v: 0.068 });
  sphere(k, 'body', m.bead, { r: 0.0026, u: 0.49, v: 0.074, seg: 10 });
  cyl(k, 'body', m.black, { r: 0.005, u0: 0.49, u1: 0.5005, v: BORE, seg: 12 });
  // tang rear sight (folding ladder)
  box(k, 'body', m.blued, { w: 0.01, h: 0.004, l: 0.03, u: -0.05, v: 0.07 });
  prof(k, 'body', m.worn, [[-0.06, 0.072], [-0.054, 0.072], [-0.056, 0.094], [-0.062, 0.094]], { w: 0.008, bevel: 0.0003, holes: [circlePath(-0.0585, 0.088, 0.0018)] });
  // wooden forend under the barrel + barrel band
  prof(k, 'body', m.wood, [[0.08, 0.042], [0.34, 0.042], ['q', 0.35, 0.034, 0.34, 0.026], [0.08, 0.018]], { w: 0.03, bevel: 0.0025 });
  cyl(k, 'body', m.blued, { r: 0.0175, u0: 0.33, u1: 0.342, v: 0.042, seg: 16 });
  // straight-wrist wood stock with brass buttplate + saddle ring
  prof(k, 'body', m.wood, [[-0.055, 0.05], ['q', -0.2, 0.06, -0.4, 0.066], [-0.405, -0.06], ['q', -0.3, -0.05, -0.1, -0.01], [-0.055, 0.016]], { w: 0.036, bevel: 0.003, seg: 10 });
  prof(k, 'body', m.brass, [[-0.404, 0.068], [-0.414, 0.068], ['q', -0.418, 0.0, -0.414, -0.062], [-0.404, -0.062]], { w: 0.037, bevel: 0.001 });
  torusZ(k, 'body', m.worn, { R: 0.008, r: 0.0016, u: -0.02, v: 0.03, x: -0.016 });
  triggerGuard(k, m, { u0: -0.022, u1: 0.03, vTop: 0.013, vBot: -0.022, w: 0.011, mat: m.blued });
  trigger(k, m, { u: 0.002, vTop: 0.013, len: 0.02, mat: m.worn });
  // 8-shot cylinder
  k.part('cylinder', 0.025, CY);
  const CU0 = 0.0, CU1 = 0.052;
  lathe(k, 'cylinder', m.blued, [[0, CU0], [0.0185, CU0], [0.0198, CU0 + 0.002], [0.0198, CU1 - 0.004], [0.018, CU1], [0, CU1]], { v: CY, seg: 32 });
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, af = a + Math.PI / 8;
    cyl(k, 'cylinder', m.black, { r: 0.0042, u0: CU0 - 0.0004, u1: CU1 + 0.0004, v: CY + Math.sin(a) * 0.013, x: Math.cos(a) * 0.013, seg: 10 });
    cyl(k, 'cylinder', m.brass, { r: 0.005, u0: CU0 - 0.0012, u1: CU0 + 0.0002, v: CY + Math.sin(a) * 0.013, x: Math.cos(a) * 0.013, seg: 10 });
    box(k, 'cylinder', m.steelDark, { w: 0.005, h: 0.0036, l: 0.03, u: 0.028, v: CY + Math.sin(af) * 0.0186, x: Math.cos(af) * 0.0186, rz: af + Math.PI / 2 });
  }
  k.part('hammer', -0.035, 0.04);
  prof(k, 'hammer', m.blued, [[-0.029, 0.036], ['q', -0.025, 0.052, -0.031, 0.064], ['q', -0.04, 0.074, -0.056, 0.072], [-0.057, 0.067], ['q', -0.044, 0.063, -0.043, 0.05], [-0.041, 0.036]], { w: 0.0075, bevel: 0.0005 });
  return { muzzle: [0.501, BORE], eject: [0.025, CY + 0.02, 0.02], aim: [-0.058, 0.088], length: 0.92 };
}

// ───────────────────────── v12: WHISPER SMG (9mm, built-in suppressor shroud, folding stock) ─────────────────────────
function silentSmg(k, m) {
  const BORE = 0.048;
  sect(k, 'body', m.alloy, [[-0.016, 0.024], [0.016, 0.024], [0.016, 0.068], [0.011, 0.074], [-0.011, 0.074], [-0.016, 0.068]], { u0: -0.11, u1: 0.12, bevel: 0.0012 });
  rail(k, 'body', m.steelDark, { u0: -0.1, u1: 0.11, v: 0.074 });
  box(k, 'body', m.black, { w: 0.003, h: 0.013, l: 0.038, u: 0.03, v: 0.05, x: 0.0158 });
  box(k, 'body', m.worn, { w: 0.002, h: 0.009, l: 0.032, u: 0.028, v: 0.05, x: 0.0154 });
  // the big integral suppressor (fat tube with rings + vent dots)
  cyl(k, 'body', m.polymer, { r: 0.022, u0: 0.12, u1: 0.4, v: BORE, seg: 24 });
  for (let i = 0; i < 7; i++) cyl(k, 'body', m.steelDark, { r: 0.0228, u0: 0.135 + i * 0.04, u1: 0.142 + i * 0.04, v: BORE, seg: 24 });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.002, h: 0.004, l: 0.012, u: 0.158 + i * 0.04, v: BORE, x: s * 0.0222 });
  lathe(k, 'body', m.steelDark, [[0.022, 0.4], [0.02, 0.41], [0.012, 0.414], [0, 0.414]], { v: BORE, seg: 24 });
  cyl(k, 'body', m.black, { r: 0.0048, u0: 0.405, u1: 0.4145, v: BORE, seg: 12 });
  // lower + grip + guard
  prof(k, 'body', m.polymer, [[-0.07, 0.024], [0.1, 0.024], [0.1, 0.014], [0.08, 0.008], [0.079, -0.028], [0.032, -0.028], [0.028, 0.008], [-0.06, 0.008], [-0.07, 0.016]], { w: 0.03, bevel: 0.001 });
  rifleGrip(k, m);
  triggerGuard(k, m, { u0: -0.022, u1: 0.026, vTop: 0.009, vBot: -0.026, w: 0.011 });
  trigger(k, m, { u: 0.002, vTop: 0.009, len: 0.02 });
  prof(k, 'body', m.steelDark, [[-0.055, 0.04], [-0.04, 0.046], [-0.038, 0.042], [-0.052, 0.035]], { w: 0.002, x: -0.017, bevel: 0.0003 });
  // vertical foregrip under the suppressor
  cylY(k, 'body', m.polymer, { r: 0.011, r2: 0.012, len: 0.07, u: 0.2, v: BORE - 0.058, seg: 14 });
  box(k, 'body', m.steelDark, { w: 0.02, h: 0.008, l: 0.03, u: 0.2, v: BORE - 0.024 });
  // folding wire stock (folded along the left side)
  for (const vv of [0.06, 0.03]) cyl(k, 'body', m.worn, { r: 0.0035, u0: -0.28, u1: -0.11, v: vv, x: -0.024, seg: 8 });
  box(k, 'body', m.polymer, { w: 0.012, h: 0.06, l: 0.012, u: -0.28, v: 0.045, x: -0.024 });
  box(k, 'body', m.steelDark, { w: 0.03, h: 0.014, l: 0.014, u: -0.115, v: 0.046 });
  // sights
  box(k, 'body', m.steelDark, { w: 0.016, h: 0.008, l: 0.014, u: -0.09, v: 0.082 });
  sect(k, 'body', m.steelDark, [[-0.007, 0.086], [0.007, 0.086], [0.007, 0.1], [-0.007, 0.1]], { u0: -0.093, u1: -0.087, bevel: 0.0003, holes: [circlePath(0, 0.094, 0.0024)] });
  box(k, 'body', m.steelDark, { w: 0.003, h: 0.014, l: 0.004, u: 0.1, v: 0.086 });
  tritium(k, 'body', m.tritium, { u: 0.098, v: 0.0925, r: 0.0009 });
  // curved 30-round mag
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[0.033, 0.026], [0.074, 0.026], ['q', 0.084, -0.08, 0.1, -0.16], [0.06, -0.165], ['q', 0.044, -0.08, 0.033, 0.026]], { w: 0.02, bevel: 0.0006, seg: 8 });
  prof(k, 'mag', m.polymer, [[0.056, -0.163], [0.104, -0.157], [0.105, -0.167], [0.057, -0.173]], { w: 0.025, bevel: 0.0008 });
  box(k, 'mag', m.brass, { w: 0.008, h: 0.004, l: 0.016, u: 0.05, v: 0.028 });
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.008, h: 0.004, l: 0.008, u: 0.09, v: 0.062, x: -0.018 });
  cylX(k, 'slide', m.worn, { r: 0.004, r2: 0.0048, len: 0.012, u: 0.09, v: 0.062, x: -0.027, seg: 12 });
  return { muzzle: [0.415, BORE], eject: [0.03, 0.054, 0.02], aim: [-0.09, 0.094], length: 0.7 };
}

// ───────────────────────── v12: MONSTER BREAKER (.50 anti-monster bolt rifle, big brake, bipod) ─────────────────────────
function heavyRifle(k, m) {
  const BORE = 0.06, SC = 0.128;
  sect(k, 'body', m.steel, [[-0.022, 0.034], [0.022, 0.034], [0.022, 0.08], ['q', 0.022, 0.088, 0.012, 0.09], [-0.012, 0.09], ['q', -0.022, 0.088, -0.022, 0.08]], { u0: -0.2, u1: 0.18, bevel: 0.0014 });
  rail(k, 'body', m.steelDark, { u0: -0.19, u1: 0.17, v: 0.09, w: 0.022 });
  box(k, 'body', m.black, { w: 0.003, h: 0.02, l: 0.08, u: -0.02, v: 0.062, x: 0.0218 }); // big port
  box(k, 'body', m.brass, { w: 0.003, h: 0.012, l: 0.05, u: -0.016, v: 0.062, x: 0.0214 }); // a fat round in the port
  // chassis + magwell + grip
  prof(k, 'body', m.alloy, [[-0.2, 0.036], [0.18, 0.036], [0.18, 0.02], [0.12, 0.008], [0.116, -0.04], [0.04, -0.04], [0.036, 0.004], [-0.06, 0.004], ['q', -0.1, 0.0, -0.13, 0.01], [-0.2, 0.02]], { w: 0.044, bevel: 0.0014 });
  rifleGrip(k, m);
  triggerGuard(k, m, { u0: -0.028, u1: 0.036, vTop: 0.005, vBot: -0.028, w: 0.013, mat: m.alloy });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02, mat: m.worn });
  for (const u of [-0.15, 0.0, 0.15]) screwX(k, 'body', m, { u, v: 0.026, x: 0.0225, r: 0.003 });
  // skeleton stock with monopod + cheek rest
  prof(k, 'body', m.alloy, [[-0.2, 0.08], [-0.48, 0.08], [-0.49, 0.07], [-0.49, -0.07], [-0.47, -0.074], [-0.36, -0.02], ['q', -0.26, 0.02, -0.2, 0.024]], { w: 0.04, bevel: 0.0018, holes: [[[-0.27, 0.064], [-0.46, 0.064], [-0.462, -0.04], [-0.37, -0.004]]] });
  prof(k, 'body', m.polymer, [[-0.26, 0.08], [-0.44, 0.08], [-0.44, 0.1], ['q', -0.35, 0.106, -0.27, 0.098]], { w: 0.034, bevel: 0.002 });
  prof(k, 'body', m.rubber, [[-0.488, 0.082], [-0.505, 0.082], ['q', -0.508, 0.0, -0.505, -0.072], [-0.488, -0.072]], { w: 0.044, bevel: 0.0014 });
  cylY(k, 'body', m.steelDark, { r: 0.006, len: 0.05, u: -0.42, v: -0.1, seg: 10 });
  // heavy fluted barrel + huge muzzle brake
  cyl(k, 'body', m.steel, { r: 0.016, r2: 0.0145, u0: 0.18, u1: 0.78, v: BORE, seg: 20 });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; box(k, 'body', m.black, { w: 0.004, h: 0.003, l: 0.4, u: 0.44, v: BORE + Math.sin(a) * 0.0148, x: Math.cos(a) * 0.0148, rz: a }); }
  box(k, 'body', m.steelDark, { w: 0.07, h: 0.03, l: 0.07, u: 0.815, v: BORE });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.02, h: 0.02, l: 0.012, u: 0.795 + i * 0.02, v: BORE, x: s * 0.03 });
  // folded bipod
  box(k, 'body', m.steelDark, { w: 0.03, h: 0.014, l: 0.03, u: 0.3, v: BORE - 0.022 });
  for (const s of [-1, 1]) cyl(k, 'body', m.steelDark, { r: 0.0045, u0: 0.31, u1: 0.55, v: BORE - 0.026, x: s * 0.01, seg: 8 });
  // big scope
  const scopeLens = smallScope(k, m, { SC, base: 0.09, u0: -0.2, u1: 0.15, ringU: [-0.1, 0.07], bellR: 0.026 });
  // 5-round .50 box mag
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[0.045, 0.036], [0.112, 0.036], [0.114, -0.07], [0.047, -0.07]], { w: 0.036, bevel: 0.0008 });
  prof(k, 'mag', m.polymer, [[0.043, -0.068], [0.118, -0.068], [0.118, -0.08], [0.043, -0.08]], { w: 0.04, bevel: 0.001 });
  box(k, 'mag', m.brass, { w: 0.016, h: 0.008, l: 0.06, u: 0.078, v: 0.038 });
  // bolt (big handle)
  k.part('bolt', 0, BORE);
  cyl(k, 'bolt', m.steel, { r: 0.019, u0: -0.235, u1: -0.198, v: BORE, seg: 18 });
  const handle = new THREE.CylinderGeometry(0.0045, 0.0055, 0.056, 10);
  handle.rotateZ(-Math.PI / 2 + 0.5);
  handle.translate(0.03, BORE - 0.014, 0.18);
  k.add('bolt', m.worn, handle);
  sphere(k, 'bolt', m.polymer, { r: 0.012, u: -0.18, v: BORE - 0.03, x: 0.054, seg: 14, sy: 1.15 });
  return { muzzle: [0.85, BORE], eject: [-0.016, 0.066, 0.024], aim: [-0.2, SC], scopeLens, length: 1.35 };
}

// ───────────────────────── v12: CYCLONE DRUM-12 (full-auto shotgun, 20-round drum) ─────────────────────────
function drumShotgun(k, m) {
  const BORE = 0.06;
  sect(k, 'body', m.polymer, [[-0.02, 0.028], [0.02, 0.028], [0.02, 0.074], [0.014, 0.08], [-0.014, 0.08], [-0.02, 0.074]], { u0: -0.12, u1: 0.16, bevel: 0.0014 });
  rail(k, 'body', m.steelDark, { u0: -0.11, u1: 0.15, v: 0.08, w: 0.021 });
  // carry handle with sights on top
  prof(k, 'body', m.polymer, [[-0.09, 0.08], [-0.08, 0.11], [0.1, 0.11], [0.11, 0.08], [0.09, 0.08], [0.085, 0.1], [-0.07, 0.1], [-0.075, 0.08]], { w: 0.016, bevel: 0.0012 });
  box(k, 'body', m.steelDark, { w: 0.003, h: 0.012, l: 0.004, u: 0.095, v: 0.116 });
  sect(k, 'body', m.steelDark, [[-0.006, 0.11], [0.006, 0.11], [0.006, 0.122], [-0.006, 0.122]], { u0: -0.083, u1: -0.077, bevel: 0.0003, holes: [circlePath(0, 0.116, 0.0024)] });
  box(k, 'body', m.black, { w: 0.003, h: 0.022, l: 0.07, u: 0.04, v: 0.054, x: 0.0198 });
  box(k, 'body', m.shell, { w: 0.003, h: 0.012, l: 0.02, u: 0.05, v: 0.052, x: 0.0195 });
  prof(k, 'body', m.polymer, [[-0.12, 0.03], [0.16, 0.03], [0.16, 0.016], [0.14, 0.006], [0.136, -0.024], [0.04, -0.024], [0.036, 0.004], [-0.06, 0.004], [-0.12, 0.016]], { w: 0.04, bevel: 0.0012 });
  rifleGrip(k, m);
  triggerGuard(k, m, { u0: -0.026, u1: 0.034, vTop: 0.005, vBot: -0.026, w: 0.013 });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02 });
  // barrel shroud with holes + barrel + choke
  cyl(k, 'body', m.polymer, { r: 0.022, u0: 0.16, u1: 0.42, v: BORE, seg: 20 });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.004, h: 0.008, l: 0.02, u: 0.18 + i * 0.04, v: BORE, x: s * 0.0215 });
  cyl(k, 'body', m.steel, { r: 0.0125, u0: 0.42, u1: 0.55, v: BORE, seg: 16 });
  cyl(k, 'body', m.steelDark, { r: 0.0145, u0: 0.53, u1: 0.57, v: BORE, seg: 16 });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.008, h: 0.006, l: 0.006, u: 0.54 + i * 0.01, v: BORE + 0.01, x: s * 0.006 });
  cyl(k, 'body', m.black, { r: 0.0098, u0: 0.55, u1: 0.5705, v: BORE, seg: 14 });
  // fixed stock
  prof(k, 'body', m.polymer, [[-0.12, 0.076], [-0.38, 0.072], [-0.385, -0.06], ['q', -0.33, -0.05, -0.2, 0.0], [-0.12, 0.012]], { w: 0.04, bevel: 0.0018, holes: [[[-0.2, 0.058], [-0.36, 0.056], [-0.362, -0.03], [-0.25, 0.012]]] });
  prof(k, 'body', m.rubber, [[-0.383, 0.074], [-0.398, 0.074], ['q', -0.4, 0.0, -0.398, -0.062], [-0.385, -0.064]], { w: 0.041, bevel: 0.0013 });
  // drum magazine
  k.part('mag');
  box(k, 'mag', m.polymer, { w: 0.03, h: 0.05, l: 0.07, u: 0.086, v: 0.0 });
  const dg = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 28);
  dg.rotateZ(Math.PI / 2);
  dg.translate(0, -0.08, -0.086);
  k.add('mag', m.polymer, dg);
  for (const s of [-1, 1]) {
    const cap = new THREE.CylinderGeometry(0.06, 0.06, 0.004, 28);
    cap.rotateZ(Math.PI / 2); cap.translate(s * 0.026, -0.08, -0.086);
    k.add('mag', m.steelDark, cap);
    cylX(k, 'mag', m.worn, { r: 0.009, len: 0.008, u: 0.086, v: -0.08, x: s * 0.03, seg: 14 });
  }
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; box(k, 'mag', m.black, { w: 0.052, h: 0.004, l: 0.008, u: 0.086 + Math.cos(a) * 0.066, v: -0.08 + Math.sin(a) * 0.066, rx: -a }); }
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.004, h: 0.006, l: 0.04, u: 0.12, v: 0.066, x: -0.021 });
  cylX(k, 'slide', m.worn, { r: 0.004, r2: 0.005, len: 0.014, u: 0.13, v: 0.066, x: -0.03, seg: 12 });
  return { muzzle: [0.571, BORE], eject: [0.04, 0.06, 0.02], aim: [-0.08, 0.116], length: 0.97 };
}


// ───────────────────────── v13: SCOUT CARBINE (short 5.56, flat-top, quad rail) ─────────────────────────
function carbine(k, m) {
  const BORE = 0.05;
  sect(k, 'body', m.alloy, [[-0.0165, 0.03], [0.0165, 0.03], [0.0165, 0.066], [0.012, 0.072], [-0.012, 0.072], [-0.0165, 0.066]], { u0: -0.13, u1: 0.13, bevel: 0.001 });
  rail(k, 'body', m.steelDark, { u0: -0.125, u1: 0.33, v: 0.072, w: 0.021 });
  box(k, 'body', m.black, { w: 0.003, h: 0.014, l: 0.05, u: 0.02, v: 0.05, x: 0.0162 });
  box(k, 'body', m.worn, { w: 0.002, h: 0.01, l: 0.044, u: 0.018, v: 0.05, x: 0.0158 });
  prof(k, 'body', m.alloy, [[-0.032, 0.034], [-0.012, 0.034], [-0.016, 0.064], [-0.032, 0.064]], { w: 0.007, x: 0.018, bevel: 0.0015 }); // forward assist
  prof(k, 'body', m.alloy, [[-0.13, 0.031], [0.126, 0.031], [0.126, 0.016], [0.11, 0.006], [0.104, -0.034], [0.04, -0.034], [0.036, 0.004], [-0.055, 0.004], [-0.13, 0.016]], { w: 0.031, bevel: 0.0012 });
  screwX(k, 'body', m, { u: 0.115, v: 0.024, x: 0.016 }); screwX(k, 'body', m, { u: -0.11, v: 0.024, x: 0.016 });
  triggerGuard(k, m, { u0: -0.026, u1: 0.034, vTop: 0.005, vBot: -0.025, w: 0.012, mat: m.alloy });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02 });
  rifleGrip(k, m);
  // quad-rail handguard (square with rails on 4 sides)
  sect(k, 'body', m.alloy, [[-0.02, BORE - 0.02], [0.02, BORE - 0.02], [0.02, BORE + 0.02], [-0.02, BORE + 0.02]], { u0: 0.13, u1: 0.33, bevel: 0.002 });
  for (const [ang] of [[Math.PI / 2], [-Math.PI / 2], [0], [Math.PI]]) rail(k, 'body', m.steelDark, { u0: 0.14, u1: 0.32, v: BORE + Math.sin(ang) * 0.02, x: Math.cos(ang) * 0.02, ang: ang - Math.PI / 2, w: 0.016 });
  cyl(k, 'body', m.steel, { r: 0.0085, u0: 0.33, u1: 0.42, v: BORE, seg: 16 });
  box(k, 'body', m.steelDark, { w: 0.02, h: 0.03, l: 0.016, u: 0.36, v: BORE + 0.012 }); // front sight base
  box(k, 'body', m.steelDark, { w: 0.003, h: 0.012, l: 0.003, u: 0.36, v: BORE + 0.032 });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; box(k, 'body', m.black, { w: 0.003, h: 0.005, l: 0.024, u: 0.43, v: BORE + Math.sin(a) * 0.009, x: Math.cos(a) * 0.009, rz: a }); }
  cyl(k, 'body', m.steelDark, { r: 0.0108, u0: 0.415, u1: 0.448, v: BORE, seg: 16 });
  cyl(k, 'body', m.black, { r: 0.006, u0: 0.42, u1: 0.4485, v: BORE, seg: 12 });
  // collapsible stock
  cyl(k, 'body', m.steelDark, { r: 0.0145, u0: -0.28, u1: -0.128, v: BORE, seg: 16 });
  prof(k, 'body', m.polymer, [[-0.18, 0.07], [-0.3, 0.072], [-0.306, 0.064], [-0.306, -0.05], [-0.296, -0.056], [-0.23, -0.004], [-0.18, 0.026]], { w: 0.034, bevel: 0.0016 });
  prof(k, 'body', m.rubber, [[-0.304, 0.07], [-0.316, 0.07], [-0.318, -0.052], [-0.304, -0.056]], { w: 0.035, bevel: 0.001 });
  // folding rear sight
  box(k, 'body', m.steelDark, { w: 0.02, h: 0.01, l: 0.02, u: -0.11, v: 0.077 });
  sect(k, 'body', m.steelDark, [[-0.008, 0.082], [0.008, 0.082], [0.008, 0.097], [-0.008, 0.097]], { u0: -0.113, u1: -0.107, bevel: 0.0003, holes: [circlePath(0, 0.09, 0.0024)] });
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[0.042, 0.03], [0.1, 0.03], ['q', 0.104, -0.06, 0.118, -0.13], [0.06, -0.136], ['q', 0.048, -0.06, 0.042, 0.03]], { w: 0.023, bevel: 0.0007, seg: 8 });
  prof(k, 'mag', m.polymer, [[0.058, -0.134], [0.122, -0.128], [0.123, -0.138], [0.059, -0.144]], { w: 0.027, bevel: 0.0008 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.026, u: 0.07, v: 0.031 });
  k.part('slide');
  prof(k, 'slide', m.steelDark, [[-0.138, 0.064], [-0.1, 0.064], [-0.1, 0.07], [-0.138, 0.07]], { w: 0.009, bevel: 0.0004 });
  prof(k, 'slide', m.steelDark, [[-0.146, 0.062], [-0.134, 0.062], [-0.134, 0.072], [-0.146, 0.072]], { w: 0.038, bevel: 0.0012 });
  return { muzzle: [0.449, BORE], eject: [0.02, 0.052, 0.02], aim: [-0.11, 0.09], length: 0.77 };
}

// ───────────────────────── v13: VIPER AUTO PISTOL (full auto, compensator slide, extended mag) ─────────────────────────
function autoPistol(k, m) {
  const BORE = 0.047;
  prof(k, 'body', m.polymer, [[-0.075, 0.034], [0.1, 0.034], [0.1, 0.016], [0.03, 0.012], [-0.012, 0.012], ['q', -0.018, 0.0, -0.02, -0.01], [-0.026, -0.09], [-0.066, -0.09], [-0.07, -0.08], [-0.062, 0.006], [-0.08, 0.026]], { w: 0.026, bevel: 0.0012 });
  for (let i = 0; i < 8; i++) box(k, 'body', m.grip, { w: 0.027, h: 0.0015, l: 0.002, u: -0.022 - i * 0.0006, v: -0.015 - i * 0.009 });
  triggerGuard(k, m, { u0: -0.016, u1: 0.04, vTop: 0.012, vBot: -0.024, w: 0.011, mat: m.polymer });
  trigger(k, m, { u: 0.004, vTop: 0.012, len: 0.018 });
  prof(k, 'body', m.orange, [[-0.064, 0.026], [-0.05, 0.03], [-0.048, 0.026], [-0.062, 0.022]], { w: 0.002, x: -0.0135, bevel: 0.0003 }); // fire selector
  rail(k, 'body', m.steelDark, { u0: 0.05, u1: 0.098, v: 0.012, ang: Math.PI, w: 0.016 });
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[-0.024, 0.03], [-0.054, 0.03], [-0.07, -0.14], [-0.04, -0.14]], { w: 0.016, bevel: 0.0004 });
  prof(k, 'mag', m.polymer, [[-0.036, -0.138], [-0.074, -0.138], [-0.074, -0.148], [-0.036, -0.148]], { w: 0.022, bevel: 0.0007 });
  witness(k, 'mag', m, { u: -0.05, v0: -0.02, step: 0.016, n: 6, x: 0.0085 });
  k.part('slide');
  sect(k, 'slide', m.steel, [[-0.0118, 0.034], [0.0118, 0.034], [0.0118, 0.056], [0.008, 0.062], [-0.008, 0.062], [-0.0118, 0.056]], { u0: -0.078, u1: 0.105, bevel: 0.0008 });
  for (let i = 0; i < 8; i++) box(k, 'slide', m.steel, { w: 0.0248, h: 0.014, l: 0.0016, u: -0.072 + i * 0.0034, v: 0.047 });
  for (let i = 0; i < 3; i++) box(k, 'slide', m.black, { w: 0.008, h: 0.004, l: 0.008, u: 0.08 + i * 0.01, v: 0.061 }); // comp ports on top
  box(k, 'slide', m.black, { w: 0.014, h: 0.011, l: 0.03, u: 0.012, v: 0.052, x: 0.004 });
  prof(k, 'slide', m.steelDark, [[-0.075, 0.061], [-0.064, 0.061], [-0.065, 0.068], [-0.075, 0.068]], { w: 0.014, bevel: 0.0003 });
  tritium(k, 'slide', m.tritium, { u: -0.076, v: 0.066, x: 0.004 }); tritium(k, 'slide', m.tritium, { u: -0.076, v: 0.066, x: -0.004 });
  box(k, 'slide', m.steelDark, { w: 0.003, h: 0.006, l: 0.004, u: 0.096, v: 0.065 });
  cyl(k, 'body', m.black, { r: 0.0055, u0: 0.1, u1: 0.1055, v: BORE, seg: 12 });
  return { muzzle: [0.106, BORE], eject: [0.012, 0.055, 0.01], aim: [-0.074, 0.066], length: 0.2 };
}

// ───────────────────────── v13: IRONSIDE SLUG GUN (marksman pump with a rifled slug barrel + cantilever rail) ─────────────────────────
function slugGun(k, m) {
  const BORE = 0.056, MAG = 0.032;
  prof(k, 'body', m.steel, [[-0.11, 0.03], [0.12, 0.03], [0.12, 0.078], [-0.08, 0.078], ['q', -0.1, 0.074, -0.11, 0.06]], { w: 0.034, bevel: 0.0014 });
  box(k, 'body', m.black, { w: 0.003, h: 0.02, l: 0.06, u: 0.02, v: 0.055, x: 0.0168 });
  box(k, 'body', m.shell, { w: 0.003, h: 0.012, l: 0.02, u: 0.03, v: 0.054, x: 0.0164 });
  triggerGuard(k, m, { u0: -0.03, u1: 0.03, vTop: 0.03, vBot: -0.005, w: 0.012, mat: m.steel });
  trigger(k, m, { u: 0.0, vTop: 0.03, len: 0.02 });
  // walnut stock with a cheek comb
  prof(k, 'body', m.wood, [[-0.11, 0.07], ['q', -0.2, 0.074, -0.4, 0.082], [-0.405, -0.06], ['q', -0.3, -0.05, -0.15, 0.0], [-0.11, 0.034]], { w: 0.038, bevel: 0.003, seg: 10 });
  prof(k, 'body', m.wood, [[-0.18, 0.074], [-0.36, 0.08], [-0.36, 0.094], ['q', -0.28, 0.098, -0.19, 0.086]], { w: 0.03, bevel: 0.003 });
  prof(k, 'body', m.rubber, [[-0.404, 0.084], [-0.418, 0.084], ['q', -0.422, 0.0, -0.418, -0.06], [-0.404, -0.062]], { w: 0.039, bevel: 0.0013 });
  // heavy slug barrel + cantilever scope rail + mag tube
  cyl(k, 'body', m.steel, { r: 0.0128, u0: 0.12, u1: 0.62, v: BORE, seg: 18 });
  rail(k, 'body', m.steelDark, { u0: -0.05, u1: 0.24, v: 0.086, w: 0.02 });
  box(k, 'body', m.steelDark, { w: 0.012, h: 0.016, l: 0.05, u: 0.2, v: 0.074 });
  cyl(k, 'body', m.steel, { r: 0.0115, u0: 0.12, u1: 0.5, v: MAG, seg: 16 });
  cyl(k, 'body', m.worn, { r: 0.0122, u0: 0.5, u1: 0.515, v: MAG, seg: 16 });
  box(k, 'body', m.steelDark, { w: 0.008, h: 0.03, l: 0.012, u: 0.5, v: (BORE + MAG) / 2 });
  for (let i = 0; i < 3; i++) cyl(k, 'body', m.steelDark, { r: 0.0135, u0: 0.57 + i * 0.012, u1: 0.576 + i * 0.012, v: BORE, seg: 18 }); // rifled choke rings
  cyl(k, 'body', m.black, { r: 0.008, u0: 0.61, u1: 0.6205, v: BORE, seg: 14 });
  box(k, 'body', m.steelDark, { w: 0.003, h: 0.01, l: 0.004, u: 0.6, v: BORE + 0.016 });
  k.part('pump');
  cyl(k, 'pump', m.wood, { r: 0.021, u0: 0.2, u1: 0.34, v: MAG, seg: 18 });
  for (let i = 0; i < 6; i++) cyl(k, 'pump', m.black, { r: 0.0215, u0: 0.215 + i * 0.02, u1: 0.22 + i * 0.02, v: MAG, seg: 18 });
  return { muzzle: [0.621, BORE], eject: [0.025, 0.055, 0.02], aim: [-0.05, 0.1], length: 1.04 };
}

// ───────────────────────── v13: THUNDERLINE HMG (heavy .50 belt-fed, spade-free carry handle, barrel jacket) ─────────────────────────
function heavyMG(k, m) {
  const BORE = 0.06;
  sect(k, 'body', m.steel, [[-0.03, 0.02], [0.03, 0.02], [0.03, 0.09], [-0.03, 0.09]], { u0: -0.2, u1: 0.12, bevel: 0.002 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) screwX(k, 'body', m, { u: -0.17 + i * 0.065, v: 0.03, x: s * 0.031, r: 0.003 });
  box(k, 'body', m.steelDark, { w: 0.064, h: 0.012, l: 0.2, u: -0.04, v: 0.095 }); // feed cover
  box(k, 'body', m.black, { w: 0.003, h: 0.03, l: 0.07, u: -0.05, v: 0.055, x: 0.031 });
  // belt box on the left + hanging belt
  box(k, 'body', m.olive || m.tanSmooth, { w: 0.07, h: 0.1, l: 0.12, u: -0.06, v: -0.01, x: -0.07 });
  for (let i = 0; i < 6; i++) { box(k, 'body', m.brass, { w: 0.012, h: 0.012, l: 0.05, u: -0.08 + i * 0.012, v: 0.055, x: -0.036 }); box(k, 'body', m.black, { w: 0.013, h: 0.004, l: 0.008, u: -0.08 + i * 0.012, v: 0.058, x: -0.036 }); }
  // carry handle + barrel jacket with cooling holes
  prof(k, 'body', m.steelDark, [[0.04, 0.09], [0.06, 0.15], [0.22, 0.15], [0.24, 0.09], [0.22, 0.09], [0.205, 0.135], [0.075, 0.135], [0.06, 0.09]], { w: 0.016, bevel: 0.0012 });
  cyl(k, 'body', m.steelDark, { r: 0.026, u0: 0.12, u1: 0.62, v: BORE, seg: 22 });
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2; box(k, 'body', m.black, { w: 0.008, h: 0.008, l: 0.016, u: 0.15 + i * 0.05, v: BORE + Math.sin(a) * 0.025, x: Math.cos(a) * 0.025, rz: a }); }
  cyl(k, 'body', m.steel, { r: 0.012, u0: 0.62, u1: 0.78, v: BORE, seg: 16 });
  cyl(k, 'body', m.steelDark, { r: 0.022, u0: 0.76, u1: 0.82, v: BORE, seg: 16 });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; box(k, 'body', m.black, { w: 0.006, h: 0.006, l: 0.04, u: 0.8, v: BORE + Math.sin(a) * 0.016, x: Math.cos(a) * 0.016, rz: a }); }
  cyl(k, 'body', m.black, { r: 0.009, u0: 0.78, u1: 0.8205, v: BORE, seg: 12 });
  // pistol grip + guard + heavy stock + folded bipod
  rifleGrip(k, m);
  triggerGuard(k, m, { u0: -0.026, u1: 0.036, vTop: 0.02, vBot: -0.025, w: 0.013, mat: m.steel });
  trigger(k, m, { u: 0.004, vTop: 0.02, len: 0.02 });
  prof(k, 'body', m.polymer, [[-0.2, 0.085], [-0.42, 0.08], [-0.43, 0.07], [-0.43, -0.06], [-0.415, -0.066], [-0.3, -0.02], [-0.2, 0.024]], { w: 0.05, bevel: 0.002 });
  prof(k, 'body', m.rubber, [[-0.428, 0.08], [-0.444, 0.078], [-0.446, -0.062], [-0.428, -0.066]], { w: 0.05, bevel: 0.0012 });
  for (const s of [-1, 1]) cyl(k, 'body', m.steelDark, { r: 0.005, u0: 0.55, u1: 0.75, v: BORE - 0.032, x: s * 0.012, seg: 8 });
  box(k, 'body', m.steelDark, { w: 0.03, h: 0.012, l: 0.02, u: 0.55, v: BORE - 0.028 });
  box(k, 'body', m.steelDark, { w: 0.003, h: 0.02, l: 0.004, u: 0.6, v: BORE + 0.034 });
  k.part('mag');
  box(k, 'mag', m.steelDark, { w: 0.07, h: 0.07, l: 0.1, u: -0.06, v: -0.04, x: -0.07 }); // ammo can (comes off for reloads)
  box(k, 'mag', m.worn, { w: 0.04, h: 0.006, l: 0.02, u: -0.06, v: -0.002, x: -0.07 });
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.004, h: 0.01, l: 0.05, u: 0.06, v: 0.07, x: 0.032 });
  cylX(k, 'slide', m.worn, { r: 0.005, r2: 0.006, len: 0.018, u: 0.08, v: 0.07, x: 0.043, seg: 12 });
  return { muzzle: [0.821, BORE], eject: [-0.05, 0.06, 0.03], aim: [0.07, 0.15], length: 1.27 };
}

// ───────────────────────── v13: KESTREL COMPACT SNIPER (short bolt gun, chassis stock, built-in scope) ─────────────────────────
function compactSniper(k, m) {
  const BORE = 0.054, SC = 0.114;
  sect(k, 'body', m.steel, [[-0.017, 0.034], [0.017, 0.034], [0.017, 0.072], ['q', 0.017, 0.08, 0.008, 0.082], [-0.008, 0.082], ['q', -0.017, 0.08, -0.017, 0.072]], { u0: -0.15, u1: 0.1, bevel: 0.0012 });
  rail(k, 'body', m.steelDark, { u0: -0.14, u1: 0.09, v: 0.082, w: 0.02 });
  box(k, 'body', m.black, { w: 0.003, h: 0.014, l: 0.05, u: -0.02, v: 0.058, x: 0.017 });
  prof(k, 'body', m.tanSmooth, [[-0.16, 0.036], [0.36, 0.036], [0.36, 0.02], ['q', 0.34, 0.006, 0.3, 0.006], [0.11, 0.006], [0.104, -0.03], [0.04, -0.03], [0.036, 0.004], [-0.055, 0.004], [-0.16, 0.016]], { w: 0.042, bevel: 0.0016 });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.002, h: 0.01, l: 0.04, u: 0.15 + i * 0.05, v: 0.022, x: s * 0.0212 });
  triggerGuard(k, m, { u0: -0.028, u1: 0.034, vTop: 0.005, vBot: -0.025, w: 0.013, mat: m.tanSmooth });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02, mat: m.worn });
  rifleGrip(k, m, m.tanSmooth);
  // folding chassis stock with cheek riser
  prof(k, 'body', m.tanSmooth, [[-0.16, 0.07], [-0.38, 0.07], [-0.385, 0.06], [-0.385, -0.06], [-0.37, -0.066], [-0.27, -0.01], [-0.16, 0.024]], { w: 0.036, bevel: 0.0016, holes: [[[-0.2, 0.054], [-0.36, 0.054], [-0.362, -0.03], [-0.27, 0.0]]] });
  prof(k, 'body', m.polymer, [[-0.22, 0.07], [-0.36, 0.07], [-0.36, 0.09], ['q', -0.29, 0.096, -0.225, 0.086]], { w: 0.03, bevel: 0.002 });
  prof(k, 'body', m.rubber, [[-0.383, 0.072], [-0.398, 0.072], ['q', -0.401, 0.0, -0.398, -0.062], [-0.383, -0.066]], { w: 0.037, bevel: 0.0013 });
  box(k, 'body', m.steelDark, { w: 0.034, h: 0.02, l: 0.012, u: -0.16, v: 0.05 }); // folding hinge
  // short heavy barrel + suppressor-ready brake
  cyl(k, 'body', m.steel, { r: 0.0112, u0: 0.1, u1: 0.5, v: BORE, seg: 16 });
  brake(k, m, { u0: 0.49, u1: 0.54, v: BORE, r: 0.0138 });
  const scopeLens = smallScope(k, m, { SC, base: 0.082, u0: -0.15, u1: 0.12, ringU: [-0.07, 0.055], bellR: 0.022 });
  k.part('mag');
  prof(k, 'mag', m.polymer, [[0.042, 0.034], [0.1, 0.034], [0.104, -0.05], [0.046, -0.05]], { w: 0.026, bevel: 0.0008 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.03, u: 0.07, v: 0.035 });
  k.part('bolt', 0, BORE);
  cyl(k, 'bolt', m.steel, { r: 0.0148, r2: 0.0158, u0: -0.19, u1: -0.15, v: BORE, seg: 18 });
  const handle = new THREE.CylinderGeometry(0.0035, 0.0045, 0.046, 10);
  handle.rotateZ(-Math.PI / 2 + 0.55);
  handle.translate(0.024, BORE - 0.012, 0.13);
  k.add('bolt', m.worn, handle);
  sphere(k, 'bolt', m.polymer, { r: 0.009, u: -0.132, v: BORE - 0.025, x: 0.045, seg: 14, sy: 1.15 });
  return { muzzle: [0.541, BORE], eject: [-0.02, 0.06, 0.02], aim: [-0.15, SC], scopeLens, length: 0.94 };
}

// ───────────────────────── v27 (kid's Roblox screenshots) — our own designs ─────────────────────────
function v27mats(m) {
  if (!m.holoRed) {
    m.holoRed = M('std', { color: 0x3a0505, emissive: 0xff2a2a, emissiveIntensity: 3, roughness: 0.4 });
    m.holoGlass = M('phys', { color: 0x9fd8c8, metalness: 0, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    m.fde = M('std', { color: 0x9a8566, metalness: 0.05, roughness: 0.7, bumpMap: textures().stipple, bumpScale: 0.5 }); // flat dark earth polymer
    m.ranger = M('std', { color: 0x4a5340, metalness: 0.05, roughness: 0.72, bumpMap: textures().stipple, bumpScale: 0.5 }); // ranger green
  }
  return m;
}
// flip-up iron sights (raised): rear aperture at u0, front post at u1, both at the same height v (co-witness)
function flipSights(k, m, { u0, u1, base, v, rearDown = false }) {
  box(k, 'body', m.steelDark, { w: 0.02, h: 0.007, l: 0.026, u: u0, v: base + 0.0035 });
  if (rearDown) { box(k, 'body', m.steelDark, { w: 0.017, h: 0.003, l: 0.022, u: u0 + 0.004, v: base + 0.0085 }); cylX(k, 'body', m.worn, { r: 0.0022, len: 0.021, u: u0 - 0.008, v: base + 0.008, seg: 8 }); } // folded flat (the holo is in use)
  else sect(k, 'body', m.steelDark, [[-0.0085, base + 0.006], [0.0085, base + 0.006], [0.0085, v + 0.006], [-0.0085, v + 0.006]], { u0: u0 - 0.003, u1: u0 + 0.003, bevel: 0.0003, holes: [circlePath(0, v, 0.0024)] });
  if (!rearDown) torusZ(k, 'body', m.steelDark, { R: 0.0046, r: 0.0015, u: u0, v });
  for (const s of [-1, 1]) box(k, 'body', m.steelDark, { w: 0.0025, h: rearDown ? 0.008 : v - base, l: 0.005, u: u0 - 0.012, v: rearDown ? base + 0.008 : (v + base) / 2, x: s * 0.0085 }); // protective ears
  box(k, 'body', m.steelDark, { w: 0.02, h: 0.007, l: 0.02, u: u1, v: base + 0.0035 });
  for (const s of [-1, 1]) box(k, 'body', m.steelDark, { w: 0.002, h: v - base + 0.006, l: 0.006, u: u1, v: (v + base) / 2 + 0.002, x: s * 0.0085 });
  box(k, 'body', m.steelDark, { w: 0.0024, h: v - base - 0.002, l: 0.003, u: u1, v: (v + base) / 2 });
  tritium(k, 'body', m.tritiumO, { u: u1 - 0.002, v: v + 0.0005, r: 0.0009 });
}
// holographic sight: base, hood, angled window with a red ring + dot. Eye looks through at height v.
function holoSight(k, m, { u, base, v }) {
  const hw = 0.018, top = v + 0.017, bot = v - 0.013;
  prof(k, 'body', m.alloy, [[u - 0.04, base], [u + 0.05, base], [u + 0.05, base + 0.012], [u - 0.04, base + 0.012]], { w: 0.032, bevel: 0.0015 }); // battery body
  cylX(k, 'body', m.steelDark, { r: 0.006, len: 0.006, u: u - 0.02, v: base + 0.007, x: 0.018, seg: 14 }); // brightness buttons
  cylX(k, 'body', m.steelDark, { r: 0.006, len: 0.006, u: u - 0.004, v: base + 0.007, x: 0.018, seg: 14 });
  for (const s of [-1, 1]) prof(k, 'body', m.alloy, [[u - 0.022, base + 0.01], [u + 0.045, base + 0.01], [u + 0.04, top], [u - 0.018, top]], { w: 0.004, x: s * (hw + 0.002), bevel: 0.0008 }); // hood sides
  box(k, 'body', m.alloy, { w: hw * 2 + 0.008, h: 0.004, l: 0.06, u: u + 0.011, v: top });
  const win = new THREE.PlaneGeometry(hw * 2, top - bot); win.rotateX(-0.08); win.translate(0, v + 0.002, -(u + 0.02));
  k.single('body', m.holoGlass, win);
  const ring = new THREE.TorusGeometry(0.0062, 0.00045, 6, 28); ring.translate(0, v, -(u + 0.019));
  k.add('body', m.holoRed, ring);
  sphere(k, 'body', m.holoRed, { r: 0.00085, u: u + 0.019, v, seg: 8 });
  for (const s of [-1, 1]) box(k, 'body', m.holoRed, { w: 0.003, h: 0.0006, l: 0.0005, u: u + 0.019, v, x: s * 0.0085 }); // little tick marks
}

// 🔫 VANGUARD AR-9 HOLO: flat-top assault rifle, slim vented handguard, holo sight + flip-up irons, angled grip, collapsible stock
function holoRifle(k, m) {
  v27mats(m);
  const BORE = 0.05;
  sect(k, 'body', m.alloy, [[-0.0165, 0.03], [0.0165, 0.03], [0.0165, 0.066], [0.012, 0.072], [-0.012, 0.072], [-0.0165, 0.066]], { u0: -0.13, u1: 0.142, bevel: 0.001 });
  rail(k, 'body', m.alloy, { u0: -0.125, u1: 0.46, v: 0.072, w: 0.021 });
  box(k, 'body', m.black, { w: 0.003, h: 0.013, l: 0.05, u: 0.01, v: 0.05, x: 0.0162 });
  box(k, 'body', m.worn, { w: 0.002, h: 0.009, l: 0.044, u: 0.008, v: 0.05, x: 0.0158 });
  prof(k, 'body', m.alloy, [[-0.035, 0.034], [-0.012, 0.034], [-0.016, 0.066], [-0.035, 0.066]], { w: 0.007, x: 0.018, bevel: 0.0015 });
  cylX(k, 'body', m.alloy, { r: 0.0075, len: 0.022, u: -0.065, v: 0.058, x: 0.018, seg: 14 });
  prof(k, 'body', m.alloy, [[-0.13, 0.031], [0.138, 0.031], [0.138, 0.016], ['q', 0.13, 0.008, 0.11, 0.006], [0.104, -0.036],
    [0.037, -0.036], [0.034, 0.004], [-0.055, 0.004], ['q', -0.09, 0.0, -0.11, 0.006], [-0.13, 0.016]], { w: 0.03, bevel: 0.0012 });
  for (const s of [-1, 1]) box(k, 'body', m.alloy, { w: 0.002, h: 0.003, l: 0.068, u: 0.07, v: -0.03, x: s * 0.0155 });
  prof(k, 'body', m.steelDark, [[-0.06, 0.02], [-0.04, 0.027], [-0.038, 0.022], [-0.058, 0.014]], { w: 0.002, x: -0.017, bevel: 0.0003 }); // selector
  cylX(k, 'body', m.steelDark, { r: 0.0042, len: 0.004, u: 0.03, v: 0.009, x: 0.016, seg: 12 });
  screwX(k, 'body', m, { u: 0.12, v: 0.024, x: 0.0155, r: 0.0026 });
  screwX(k, 'body', m, { u: -0.11, v: 0.024, x: 0.0155, r: 0.0026 });
  triggerGuard(k, m, { u0: -0.026, u1: 0.034, vTop: 0.005, vBot: -0.025, w: 0.012, mat: m.alloy });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02 });
  rifleGrip(k, m, m.fde);
  // slim rectangular handguard with long vent slots + a short angled foregrip
  sect(k, 'body', m.alloy, [[-0.022, BORE - 0.022], [0.022, BORE - 0.022], [0.022, BORE + 0.018], [0.017, BORE + 0.022], [-0.017, BORE + 0.022], [-0.022, BORE + 0.018]], { u0: 0.142, u1: 0.46, bevel: 0.0014 });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(k, 'body', m.black, { w: 0.003, h: 0.008, l: 0.036, u: 0.17 + i * 0.048, v: BORE, x: s * 0.0222 });
  for (let i = 0; i < 6; i++) box(k, 'body', m.black, { w: 0.012, h: 0.003, l: 0.03, u: 0.17 + i * 0.048, v: BORE - 0.0222 });
  rail(k, 'body', m.alloy, { u0: 0.2, u1: 0.3, v: BORE - 0.022, ang: Math.PI, w: 0.019 });
  prof(k, 'body', m.fde, [[0.24, BORE - 0.027], [0.3, BORE - 0.027], [0.285, BORE - 0.05], ['q', 0.26, BORE - 0.056, 0.248, BORE - 0.045]], { w: 0.024, bevel: 0.002 });
  cyl(k, 'body', m.alloy, { r: 0.026, u0: 0.14, u1: 0.152, v: BORE, seg: 20 });
  // barrel + three-prong flash hider
  cyl(k, 'body', m.steel, { r: 0.0088, u0: 0.46, u1: 0.545, v: BORE, seg: 16 });
  cyl(k, 'body', m.steelDark, { r: 0.012, u0: 0.54, u1: 0.6, v: BORE, seg: 16 });
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 2; box(k, 'body', m.black, { w: 0.0035, h: 0.006, l: 0.034, u: 0.58, v: BORE + Math.sin(a) * 0.0105, x: Math.cos(a) * 0.0105, rz: a }); }
  cyl(k, 'body', m.black, { r: 0.0065, u0: 0.55, u1: 0.6012, v: BORE, seg: 14 });
  // collapsible stock on a buffer tube
  cyl(k, 'body', m.steelDark, { r: 0.0148, u0: -0.31, u1: -0.128, v: BORE, seg: 16 });
  cyl(k, 'body', m.alloy, { r: 0.0165, u0: -0.14, u1: -0.13, v: BORE, seg: 16 });
  prof(k, 'body', m.fde, [[-0.2, 0.072], [-0.3, 0.074], [-0.318, 0.068], [-0.318, -0.05], ['q', -0.31, -0.056, -0.3, -0.05], [-0.25, 0.012], ['q', -0.225, 0.026, -0.2, 0.03]],
    { w: 0.034, bevel: 0.0016, holes: [[[-0.262, 0.056], [-0.3, 0.058], [-0.302, -0.026], [-0.285, -0.018]]] });
  prof(k, 'body', m.rubber, [[-0.316, 0.071], [-0.328, 0.071], [-0.328, -0.048], [-0.316, -0.051]], { w: 0.035, bevel: 0.0012 });
  // optics: holo in front of the flip-up rear sight, front sight at the end of the rail
  holoSight(k, m, { u: -0.01, base: 0.0785, v: 0.1 });
  flipSights(k, m, { u0: -0.1, u1: 0.44, base: 0.0785, v: 0.1, rearDown: true });
  // curved magazine
  k.part('mag');
  prof(k, 'mag', m.polymer, [[0.04, 0.03], [0.1, 0.03], ['q', 0.104, -0.08, 0.152, -0.165], [0.096, -0.182], ['q', 0.052, -0.09, 0.04, 0.03]], { w: 0.023, bevel: 0.0008, seg: 10 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(k, 'mag', m.black, { w: 0.0012, h: 0.012, l: 0.004, u: 0.075 + i * 0.012, v: -0.04 - i * 0.025, x: s * 0.0118, rx: 0.35 });
  prof(k, 'mag', m.polymer, [[0.094, -0.18], [0.155, -0.163], ['q', 0.162, -0.17, 0.157, -0.177], [0.098, -0.193], ['q', 0.09, -0.19, 0.094, -0.18]], { w: 0.028, bevel: 0.001 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.025, u: 0.068, v: 0.031 });
  k.part('slide');
  prof(k, 'slide', m.alloy, [[-0.128, 0.066], [-0.09, 0.066], [-0.09, 0.071], [-0.128, 0.071]], { w: 0.009, bevel: 0.0004 });
  prof(k, 'slide', m.alloy, [[-0.138, 0.064], [-0.126, 0.064], [-0.126, 0.073], [-0.138, 0.073]], { w: 0.036, bevel: 0.0012 });
  return { muzzle: [0.602, BORE], eject: [0.01, 0.052, 0.02], aim: [-0.105, 0.1], length: 0.93 };
}

// 🔫 KITEFOX K5 SMG: slim round-topped receiver, cocking tube over the barrel, forward-curved mag, drum rear sight, sliding stock
function compactSmg(k, m) {
  v27mats(m);
  const BORE = 0.045;
  // receiver: a stamped tube with a rounded top
  sect(k, 'body', m.steel, [[-0.0145, 0.018], [0.0145, 0.018], [0.0145, 0.06], ['q', 0.0145, 0.074, 0.0, 0.075], ['q', -0.0145, 0.074, -0.0145, 0.06]], { u0: -0.13, u1: 0.12, bevel: 0.001 });
  for (const s of [-1, 1]) box(k, 'body', m.steelDark, { w: 0.002, h: 0.004, l: 0.22, u: -0.01, v: 0.03, x: s * 0.0148 }); // stamped ribs
  box(k, 'body', m.black, { w: 0.003, h: 0.014, l: 0.04, u: 0.02, v: 0.05, x: 0.0148 }); // ejection port
  box(k, 'body', m.worn, { w: 0.002, h: 0.009, l: 0.035, u: 0.019, v: 0.05, x: 0.0144 });
  // cocking tube over the barrel + its slot on the left
  cyl(k, 'body', m.steel, { r: 0.0115, u0: 0.12, u1: 0.29, v: 0.06, seg: 18 });
  box(k, 'body', m.black, { w: 0.002, h: 0.004, l: 0.1, u: 0.2, v: 0.06, x: -0.0115 });
  // slim polymer handguard (tapered), with finger ridges
  prof(k, 'body', m.polymer, [[0.12, 0.05], [0.27, 0.05], ['q', 0.29, 0.048, 0.29, 0.03], [0.285, 0.012], ['q', 0.28, 0.006, 0.26, 0.006], [0.14, 0.008], ['q', 0.125, 0.01, 0.12, 0.022]], { w: 0.036, bevel: 0.002, seg: 8 });
  for (let i = 0; i < 5; i++) box(k, 'body', m.black, { w: 0.037, h: 0.002, l: 0.004, u: 0.15 + i * 0.025, v: 0.01 });
  // front sight hood (ring) + post, barrel with tri-lug
  cyl(k, 'body', m.steelDark, { r: 0.012, u0: 0.285, u1: 0.3, v: 0.06, seg: 16 });
  box(k, 'body', m.steelDark, { w: 0.008, h: 0.03, l: 0.014, u: 0.292, v: 0.08 });
  torusZ(k, 'body', m.steelDark, { R: 0.011, r: 0.0018, u: 0.292, v: 0.098 });
  box(k, 'body', m.steelDark, { w: 0.002, h: 0.012, l: 0.003, u: 0.292, v: 0.093 });
  tritium(k, 'body', m.tritiumO, { u: 0.29, v: 0.0985, r: 0.0008 });
  cyl(k, 'body', m.steel, { r: 0.0075, u0: 0.29, u1: 0.33, v: BORE, seg: 14 });
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; box(k, 'body', m.steelDark, { w: 0.004, h: 0.004, l: 0.01, u: 0.32, v: BORE + Math.sin(a) * 0.009, x: Math.cos(a) * 0.009, rz: a }); }
  cyl(k, 'body', m.black, { r: 0.0042, u0: 0.31, u1: 0.3305, v: BORE, seg: 12 });
  // rear drum sight on top of the receiver
  box(k, 'body', m.steelDark, { w: 0.018, h: 0.008, l: 0.02, u: -0.1, v: 0.078 });
  for (const sx of [-1, 1]) cylX(k, 'body', m.steelDark, { r: 0.013, len: 0.004, u: -0.1, v: 0.094, x: sx * 0.008, seg: 16 }); // drum sides
  sect(k, 'body', m.steelDark, [[-0.007, 0.082], [0.007, 0.082], [0.007, 0.106], [-0.007, 0.106]], { u0: -0.103, u1: -0.097, bevel: 0.0003, holes: [circlePath(0, 0.098, 0.0022)] }); // aperture
  // lower: grip frame + trigger pack (fde), paddle selector
  prof(k, 'body', m.polymer, [[-0.1, 0.02], [0.05, 0.02], [0.05, 0.006], [0.036, -0.002], [-0.03, -0.002], ['q', -0.07, -0.002, -0.09, 0.004], [-0.1, 0.012]], { w: 0.03, bevel: 0.0012 });
  rifleGrip(k, m);
  triggerGuard(k, m, { u0: -0.026, u1: 0.034, vTop: 0.004, vBot: -0.025, w: 0.012 });
  trigger(k, m, { u: 0.004, vTop: 0.004, len: 0.019 });
  prof(k, 'body', m.steelDark, [[-0.075, 0.012], [-0.06, 0.02], [-0.056, 0.016], [-0.072, 0.006]], { w: 0.002, x: -0.016, bevel: 0.0003 });
  for (const [i, c] of [m.tritium, m.tritiumO, m.holoRed].entries()) box(k, 'body', c, { w: 0.0012, h: 0.0025, l: 0.0025, u: -0.07 + i * 0.006, v: 0.017 + i * 0.002, x: -0.0158 });
  // sliding stock: two rods + a curved butt plate
  for (const s of [-1, 1]) cyl(k, 'body', m.steel, { r: 0.0042, u0: -0.3, u1: -0.12, v: 0.05, x: s * 0.011, seg: 10 });
  prof(k, 'body', m.steelDark, [[-0.296, 0.07], [-0.308, 0.07], ['q', -0.312, 0.02, -0.308, -0.02], [-0.296, -0.022], ['q', -0.3, 0.02, -0.296, 0.07]], { w: 0.04, bevel: 0.0014 });
  prof(k, 'body', m.rubber, [[-0.306, 0.068], [-0.315, 0.068], ['q', -0.32, 0.02, -0.315, -0.02], [-0.306, -0.02]], { w: 0.041, bevel: 0.001 });
  // forward-curved magazine (the K5 silhouette)
  k.part('mag');
  prof(k, 'mag', m.steelDark, [[0.05, 0.02], [0.085, 0.02], ['q', 0.088, -0.06, 0.12, -0.13], [0.09, -0.138], ['q', 0.055, -0.065, 0.05, 0.02]], { w: 0.02, bevel: 0.0007, seg: 10 });
  for (const s of [-1, 1]) prof(k, 'mag', m.steel, [[0.058, 0.0], [0.08, 0.0], ['q', 0.083, -0.06, 0.108, -0.115], [0.094, -0.12], ['q', 0.064, -0.06, 0.058, 0.0]], { w: 0.0012, x: s * 0.0102, bevel: 0.0002, seg: 10 });
  prof(k, 'mag', m.polymer, [[0.088, -0.135], [0.124, -0.128], [0.126, -0.138], [0.09, -0.146]], { w: 0.024, bevel: 0.0008 });
  box(k, 'mag', m.brass, { w: 0.007, h: 0.004, l: 0.018, u: 0.066, v: 0.021 });
  // cocking handle at the front of the tube (moves on fire)
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.012, h: 0.004, l: 0.008, u: 0.255, v: 0.06, x: -0.016 });
  cylX(k, 'slide', m.polymer, { r: 0.004, len: 0.014, u: 0.255, v: 0.064, x: -0.024, seg: 10 });
  return { muzzle: [0.331, BORE], eject: [0.02, 0.05, 0.02], aim: [-0.1, 0.098], length: 0.64 };
}

// 🔫 HALCYON B-30 BULLPUP: angular modern shell, full-length top rail, folding irons, side M-LOK, mag behind the grip
function modernBullpup(k, m) {
  v27mats(m);
  const BORE = 0.05;
  prof(k, 'body', m.ranger, [[-0.33, 0.07], [0.26, 0.07], [0.29, 0.06], [0.29, 0.02], [0.27, 0.01], [0.13, 0.01], [0.115, -0.002],
    [0.1, -0.034], ['q', 0.094, -0.044, 0.082, -0.044], [0.07, -0.044], ['q', 0.058, -0.04, 0.058, -0.028], [0.05, 0.004], [-0.02, 0.004],
    [-0.04, -0.008], [-0.15, -0.008], [-0.2, -0.03], [-0.32, -0.062], [-0.332, -0.05]], { w: 0.046, bevel: 0.0024, seg: 6 });
  // angular facets + vents
  for (const s of [-1, 1]) {
    prof(k, 'body', m.polymer, [[-0.3, 0.058], [-0.16, 0.058], [-0.17, 0.0], [-0.3, -0.04]], { w: 0.0014, x: s * 0.0232, bevel: 0.0003 });
    for (let i = 0; i < 4; i++) box(k, 'body', m.black, { w: 0.002, h: 0.0068, l: 0.03, u: 0.16 + i * 0.03, v: 0.04, x: s * 0.0232 }); // M-LOK slots
    box(k, 'body', m.steelDark, { w: 0.0016, h: 0.002, l: 0.5, u: -0.04, v: 0.064, x: s * 0.0232 });
  }
  box(k, 'body', m.black, { w: 0.003, h: 0.016, l: 0.045, u: -0.13, v: 0.046, x: 0.0232 }); // ejection port (bullpup: far back)
  box(k, 'body', m.worn, { w: 0.002, h: 0.01, l: 0.04, u: -0.13, v: 0.046, x: 0.023 });
  prof(k, 'body', m.rubber, [[-0.33, 0.07], [-0.344, 0.07], ['q', -0.348, 0.0, -0.344, -0.06], [-0.33, -0.06]], { w: 0.047, bevel: 0.0014 });
  cylX(k, 'body', m.worn, { r: 0.004, len: 0.048, u: -0.23, v: 0.0, seg: 10 });
  rifleGrip(k, m);
  prof(k, 'body', m.ranger, [[0.05, 0.004], [0.05, -0.03], ['q', 0.05, -0.045, 0.035, -0.045], [-0.02, -0.045], [-0.03, 0.004]], { w: 0.012, bevel: 0.001, holes: [[[0.042, -0.002], [0.042, -0.025], ['q', 0.042, -0.036, 0.03, -0.036], [-0.012, -0.036], [-0.02, -0.002]]] });
  trigger(k, m, { u: 0.01, vTop: 0.004, len: 0.022 });
  prof(k, 'body', m.steelDark, [[-0.02, 0.024], [0.0, 0.03], [0.002, 0.025], [-0.018, 0.018]], { w: 0.002, x: -0.024, bevel: 0.0003 }); // ambi selector
  // full-length top rail + folding iron sights (raised)
  rail(k, 'body', m.steelDark, { u0: -0.24, u1: 0.28, v: 0.07, w: 0.021 });
  flipSights(k, m, { u0: -0.2, u1: 0.265, base: 0.0765, v: 0.096 });
  // short barrel shroud + compensator
  cyl(k, 'body', m.steel, { r: 0.0092, u0: 0.29, u1: 0.37, v: BORE, seg: 16 });
  cyl(k, 'body', m.steelDark, { r: 0.0128, u0: 0.365, u1: 0.42, v: BORE, seg: 8 });
  for (let i = 0; i < 3; i++) cylY(k, 'body', m.black, { r: 0.0024, len: 0.012, u: 0.38 + i * 0.013, v: BORE + 0.009, seg: 8 });
  for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.008, h: 0.006, l: 0.02, u: 0.395, v: BORE, x: s * 0.01 });
  cyl(k, 'body', m.black, { r: 0.0062, u0: 0.37, u1: 0.4205, v: BORE, seg: 14 });
  // ambidextrous charging handle
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.054, h: 0.008, l: 0.016, u: 0.18, v: 0.062 });
  for (const s of [-1, 1]) cylX(k, 'slide', m.polymer, { r: 0.005, len: 0.01, u: 0.18, v: 0.062, x: s * 0.03, seg: 12 });
  // straight-ish magazine behind the grip
  k.part('mag');
  prof(k, 'mag', m.polymer, [[-0.125, -0.004], [-0.07, -0.004], ['q', -0.07, -0.07, -0.055, -0.125], [-0.11, -0.132], ['q', -0.125, -0.07, -0.125, -0.004]], { w: 0.024, bevel: 0.0008, seg: 10 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(k, 'mag', m.black, { w: 0.0012, h: 0.003, l: 0.03, u: -0.095, v: -0.03 - i * 0.022, x: s * 0.0122 });
  prof(k, 'mag', m.polymer, [[-0.114, -0.128], [-0.05, -0.12], [-0.048, -0.132], [-0.114, -0.142]], { w: 0.029, bevel: 0.001 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.024, u: -0.095, v: -0.002 });
  return { muzzle: [0.421, BORE], eject: [-0.13, 0.05, 0.024], aim: [-0.2, 0.096], length: 0.77 };
}

// 🔫 LONGREACH TR-12 MARKSMAN: long chassis rifle, fluted heavy barrel, long handguard, adjustable stock + cheek riser, bipod, box mag
function tacticalRifle(k, m) {
  v27mats(m);
  const BORE = 0.052;
  sect(k, 'body', m.steel, [[-0.017, 0.034], [0.017, 0.034], [0.017, 0.07], ['q', 0.017, 0.078, 0.008, 0.08], [-0.008, 0.08], ['q', -0.017, 0.078, -0.017, 0.07]], { u0: -0.16, u1: 0.12, bevel: 0.0012 });
  rail(k, 'body', m.steelDark, { u0: -0.15, u1: 0.62, v: 0.08, w: 0.021 });
  box(k, 'body', m.black, { w: 0.003, h: 0.014, l: 0.055, u: -0.02, v: 0.056, x: 0.017 });
  box(k, 'body', m.worn, { w: 0.002, h: 0.009, l: 0.05, u: -0.022, v: 0.056, x: 0.0166 });
  // chassis lower + magwell
  prof(k, 'body', m.ranger, [[-0.17, 0.036], [0.15, 0.036], [0.15, 0.012], [0.11, 0.006], [0.106, -0.03], [0.04, -0.03], [0.036, 0.004], [-0.055, 0.004], [-0.17, 0.016]], { w: 0.042, bevel: 0.0016 });
  triggerGuard(k, m, { u0: -0.028, u1: 0.034, vTop: 0.005, vBot: -0.025, w: 0.013, mat: m.steelDark });
  trigger(k, m, { u: 0.004, vTop: 0.006, len: 0.02, mat: m.worn });
  rifleGrip(k, m, m.ranger);
  // long octagonal handguard with slots + bipod folded underneath
  octTube(k, m.ranger, { R: 0.026, v: BORE, u0: 0.15, u1: 0.62 });
  mlok(k, m, { R: 0.026, v: BORE, u0: 0.18, n: 8, step: 0.055, angs: [0, Math.PI, -Math.PI / 4, -3 * Math.PI / 4] });
  box(k, 'body', m.steelDark, { w: 0.03, h: 0.012, l: 0.03, u: 0.56, v: BORE - 0.03 });
  for (const s of [-1, 1]) { cyl(k, 'body', m.steelDark, { r: 0.0045, u0: 0.38, u1: 0.56, v: BORE - 0.034, x: s * 0.011, seg: 8 }); cyl(k, 'body', m.rubber, { r: 0.006, u0: 0.37, u1: 0.385, v: BORE - 0.034, x: s * 0.011, seg: 8 }); }
  // fluted heavy barrel + big brake
  cyl(k, 'body', m.steel, { r: 0.0118, u0: 0.62, u1: 0.98, v: BORE, seg: 18 });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; box(k, 'body', m.steelDark, { w: 0.0035, h: 0.0016, l: 0.28, u: 0.79, v: BORE + Math.sin(a) * 0.0116, x: Math.cos(a) * 0.0116, rz: a + Math.PI / 2 }); }
  brake(k, m, { u0: 0.97, u1: 1.04, v: BORE, r: 0.016 });
  // adjustable precision stock with cheek riser + monopod
  prof(k, 'body', m.ranger, [[-0.17, 0.074], [-0.42, 0.074], [-0.425, 0.064], [-0.425, -0.065], [-0.41, -0.072], [-0.3, -0.02], [-0.17, 0.02]], { w: 0.038, bevel: 0.0016, holes: [[[-0.22, 0.056], [-0.4, 0.056], [-0.402, -0.034], [-0.3, 0.0]]] });
  prof(k, 'body', m.polymer, [[-0.24, 0.074], [-0.4, 0.074], [-0.4, 0.096], ['q', -0.32, 0.104, -0.245, 0.092]], { w: 0.032, bevel: 0.002 });
  cylY(k, 'body', m.worn, { r: 0.004, len: 0.02, u: -0.32, v: 0.082, seg: 10 });
  prof(k, 'body', m.rubber, [[-0.423, 0.076], [-0.438, 0.076], ['q', -0.441, 0.0, -0.438, -0.066], [-0.423, -0.07]], { w: 0.039, bevel: 0.0013 });
  cylY(k, 'body', m.steelDark, { r: 0.005, len: 0.04, u: -0.38, v: -0.085, seg: 10 });
  box(k, 'body', m.rubber, { w: 0.016, h: 0.006, l: 0.016, u: -0.38, v: -0.107 });
  // irons on the rail (raised), co-witness height
  flipSights(k, m, { u0: -0.13, u1: 0.6, base: 0.0865, v: 0.106 });
  k.part('mag');
  prof(k, 'mag', m.polymer, [[0.042, 0.034], [0.104, 0.034], [0.108, -0.07], [0.046, -0.07]], { w: 0.028, bevel: 0.0008 });
  prof(k, 'mag', m.steelDark, [[0.044, -0.066], [0.11, -0.066], [0.11, -0.076], [0.044, -0.076]], { w: 0.031, bevel: 0.0008 });
  box(k, 'mag', m.brass, { w: 0.009, h: 0.0045, l: 0.032, u: 0.072, v: 0.035 });
  k.part('slide');
  box(k, 'slide', m.steelDark, { w: 0.006, h: 0.01, l: 0.03, u: -0.05, v: 0.06, x: 0.02 });
  cylX(k, 'slide', m.polymer, { r: 0.006, len: 0.018, u: -0.05, v: 0.06, x: 0.031, seg: 12 });
  return { muzzle: [1.041, BORE], eject: [-0.02, 0.06, 0.02], aim: [-0.13, 0.106], length: 1.48 };
}

// 🌀 HAILSTORM ROTARY CANNON: six barrels that SPIN, motor housing, carry handle, front grip, side ammo box + feed chute
function minigun(k, m) {
  v27mats(m);
  const BORE = 0.06;
  // motor + receiver housing
  sect(k, 'body', m.steelDark, [[-0.045, 0.012], [0.045, 0.012], [0.05, 0.03], [0.05, 0.09], [0.04, 0.108], [-0.04, 0.108], [-0.05, 0.09], [-0.05, 0.03]], { u0: -0.24, u1: 0.06, bevel: 0.003 });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(k, 'body', m.black, { w: 0.003, h: 0.05, l: 0.008, u: -0.2 + i * 0.022, v: 0.06, x: s * 0.0505 }); // cooling fins
  cyl(k, 'body', m.steel, { r: 0.042, u0: -0.3, u1: -0.24, v: BORE, seg: 22 }); // motor cap
  cyl(k, 'body', m.black, { r: 0.03, u0: -0.305, u1: -0.296, v: BORE, seg: 22 });
  for (let i = 0; i < 6; i++) screwX(k, 'body', m, { u: -0.22 + i * 0.05, v: 0.022, x: 0.046, r: 0.003 });
  // drive ring at the front of the housing
  cyl(k, 'body', m.worn, { r: 0.05, u0: 0.06, u1: 0.08, v: BORE, seg: 24 });
  // carry handle on top + a rear trigger grip + a big front handle
  prof(k, 'body', m.steel, [[-0.18, 0.108], [-0.16, 0.16], [0.02, 0.16], [0.04, 0.108], [0.02, 0.108], [0.005, 0.145], [-0.145, 0.145], [-0.16, 0.108]], { w: 0.018, bevel: 0.0014 });
  box(k, 'body', m.rubber, { w: 0.024, h: 0.012, l: 0.14, u: -0.07, v: 0.158 });
  prof(k, 'body', m.polymer, [[-0.12, 0.012], [-0.06, 0.012], [-0.064, -0.01], [-0.07, -0.096], [-0.105, -0.096], [-0.11, -0.02]], { w: 0.032, bevel: 0.002 });
  for (const s of [-1, 1]) prof(k, 'body', m.grip, [[-0.072, -0.012], [-0.077, -0.088], [-0.1, -0.088], [-0.103, -0.012]], { w: 0.0016, x: s * 0.016, bevel: 0.0003 });
  triggerGuard(k, m, { u0: -0.06, u1: 0.0, vTop: 0.012, vBot: -0.024, w: 0.014, mat: m.steel });
  trigger(k, m, { u: -0.034, vTop: 0.012, len: 0.022, mat: m.worn });
  cylY(k, 'body', m.holoRed, { r: 0.004, len: 0.004, u: -0.13, v: 0.11, seg: 10 }); // "spinning" light
  box(k, 'body', m.steelDark, { w: 0.03, h: 0.02, l: 0.05, u: 0.2, v: BORE - 0.06 }); // front handle clamp
  cylY(k, 'body', m.polymer, { r: 0.016, len: 0.1, u: 0.2, v: BORE - 0.12, seg: 14 });
  for (let i = 0; i < 5; i++) cylY(k, 'body', m.black, { r: 0.0165, len: 0.003, u: 0.2, v: BORE - 0.09 - i * 0.015, seg: 14 });
  // feed chute from the ammo box on the left into the housing
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    box(k, 'body', m.steelDark, { w: 0.03, h: 0.028, l: 0.04, u: -0.1 + t * 0.05, v: 0.02 - t * 0.0 + Math.sin(t * Math.PI) * 0.03 - 0.02, x: -0.055 - t * 0.05, ry: 0.3 });
  }
  for (let i = 0; i < 6; i++) box(k, 'body', m.brass, { w: 0.01, h: 0.01, l: 0.034, u: -0.11 + i * 0.012, v: 0.035, x: -0.054, rz: 0.4 });
  // 🌀 the spinning barrel cluster (its own part, turns around the bore axis)
  k.part('barrels', 0, BORE);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, r = 0.026;
    cyl(k, 'barrels', m.steel, { r: 0.0072, u0: 0.08, u1: 0.74, v: BORE + Math.sin(a) * r, x: Math.cos(a) * r, seg: 12 });
    cyl(k, 'barrels', m.black, { r: 0.0042, u0: 0.735, u1: 0.7415, v: BORE + Math.sin(a) * r, x: Math.cos(a) * r, seg: 10 });
  }
  cyl(k, 'barrels', m.steelDark, { r: 0.012, u0: 0.08, u1: 0.72, v: BORE, seg: 12 }); // centre spindle
  for (const [u, l] of [[0.24, 0.03], [0.5, 0.025], [0.7, 0.035]]) {
    cyl(k, 'barrels', m.steelDark, { r: 0.039, u0: u - l / 2, u1: u + l / 2, v: BORE, seg: 22 }); // clamps
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; cylX(k, 'barrels', m.worn, { r: 0.0024, len: 0.004, u, v: BORE + Math.sin(a) * 0.038, x: Math.cos(a) * 0.038, seg: 6 }); }
  }
  // big ammo box hanging on the left (comes off when you reload)
  k.part('mag');
  box(k, 'mag', m.ranger, { w: 0.07, h: 0.13, l: 0.16, u: -0.12, v: -0.03, x: -0.11 });
  box(k, 'mag', m.steelDark, { w: 0.074, h: 0.012, l: 0.164, u: -0.12, v: 0.038, x: -0.11 });
  box(k, 'mag', m.worn, { w: 0.03, h: 0.006, l: 0.05, u: -0.12, v: 0.047, x: -0.11 });
  for (const s of [-1, 1]) box(k, 'mag', m.steelDark, { w: 0.075, h: 0.13, l: 0.006, u: -0.12 + s * 0.06, v: -0.03, x: -0.11 });
  box(k, 'mag', m.tritiumO, { w: 0.002, h: 0.02, l: 0.06, u: -0.12, v: -0.03, x: -0.146 }); // stencil stripe
  return { muzzle: [0.742, BORE + 0.026], eject: [-0.05, 0.02, 0.045], aim: [-0.2, 0.17], support: [0.2, -0.07], length: 1.04 };
}

// ───────────────────────── attachment mount points ─────────────────────────
// [u, v, x, part] in builder coords. null = this gun can't take that attachment.
//   optic  = top of the rail / slide (origin on the rail surface)   muzzle = barrel tip
//   under  = under the handguard / dust cover                          side = right side (lasers)
//   stock  = back of the receiver (an adjustable stock bolts on here, pointing backwards) — only guns that come WITHOUT a stock
const MOUNTS = {
  pistol:        { optic: [-0.035, 0.0645, 0, 'slide'], muzzle: [0.11, 0.05], under: [0.072, 0.0048], side: [0.07, 0.022, 0.0145], stock: null },
  machinePistol: { optic: [-0.035, 0.0645, 0, 'slide'], muzzle: [0.141, 0.05], under: null, side: [0.07, 0.022, 0.0145], stock: [-0.088, 0.03] },
  handCannon:    { optic: [-0.03, 0.0685, 0, 'slide'], muzzle: [0.153, 0.05], under: [0.072, 0.0048], side: [0.07, 0.022, 0.0145], stock: null },
  revolver:      { optic: [0.022, 0.068], muzzle: null, under: null, side: [0.12, 0.054, 0.01], stock: null },
  smg:           { optic: [0.03, 0.0822], muzzle: [0.346, 0.05], under: [0.21, 0.0188], side: [0.21, 0.05, 0.0235], stock: null },
  pdw:           { optic: [0.0, 0.1002], muzzle: [0.256, 0.04], under: null, side: [0.13, 0.03, 0.0255], stock: null },
  rifle:         { optic: [0.0, 0.0802], muzzle: [0.602, 0.05], under: [0.32, 0.0255], side: [0.32, 0.05, 0.0245], stock: null },
  burstRifle:    { optic: null, muzzle: [0.421, 0.052], under: [0.175, 0.0038], side: [0.17, 0.05, 0.022], stock: null },
  dmr:           { optic: null, muzzle: [0.692, 0.05], under: [0.48, 0.0178], side: [0.4, 0.05, 0.024], stock: null },
  sniper:        { optic: null, muzzle: [0.713, 0.04], under: [0.28, -0.0042], side: [0.3, 0.017, 0.021], stock: null },
  lmg:           { optic: [0.04, 0.1042], muzzle: [0.712, 0.056], under: null, side: [0.3, 0.056, 0.02], stock: null },
  shotgun:       { optic: [0.0, 0.0812], muzzle: [0.582, 0.058], under: null, side: [0.35, 0.058, 0.014], stock: null },
  doubleBarrel:  { optic: null, muzzle: null, under: null, side: [0.3, 0.046, 0.022], stock: null },
  flareLauncher: { optic: null, muzzle: null, under: null, side: [0.0, 0.05, 0.019], stock: null },
  wildcat:        { optic: [0.195, 0.0677], muzzle: null, under: null, side: [0.25, 0.042, 0.0157], stock: null },
  serviceHandgun: { optic: [-0.026, 0.0598, 0, 'slide'], muzzle: [0.096, 0.046], under: [0.064, 0.0028], side: [0.064, 0.02, 0.0135], stock: null },
  heavy45:        { optic: [-0.04, 0.0625, 0, 'slide'], muzzle: [0.124, 0.05], under: null, side: [0.08, 0.024, 0.0115], stock: null },
  tacShotgun:     { optic: [0.05, 0.0862], muzzle: [0.627, 0.06], under: [0.3, 0.035], side: [0.3, 0.06, 0.026], stock: null },
  bullpupSniper:  { optic: null, muzzle: [0.566, 0.057], under: null, side: [0.15, 0.04, 0.0222], stock: null },
  battleRifle:    { optic: [0.0, 0.0802], muzzle: [0.732, 0.052], under: [0.3, 0.024], side: [0.3, 0.05, 0.02], stock: null },
  revolverCarbine:{ optic: [0.03, 0.07], muzzle: null, under: null, side: [0.3, 0.054, 0.012], stock: null },
  silentSmg:      { optic: [0.0, 0.0742], muzzle: null, under: null, side: [0.25, 0.048, 0.0225], stock: null },
  heavyRifle:     { optic: null, muzzle: null, under: null, side: [0.4, 0.06, 0.016], stock: null },
  drumShotgun:    { optic: null, muzzle: null, under: null, side: [0.3, 0.06, 0.022], stock: null },
  carbine:        { optic: [0.0, 0.0802], muzzle: [0.449, 0.05], under: [0.24, 0.0255], side: [0.24, 0.05, 0.0245], stock: null },
  autoPistol:     { optic: [-0.03, 0.0625, 0, 'slide'], muzzle: [0.106, 0.047], under: [0.074, 0.0042], side: [0.074, 0.022, 0.0135], stock: [-0.08, 0.03] },
  slugGun:        { optic: [0.1, 0.094], muzzle: null, under: null, side: [0.42, 0.032, 0.0128], stock: null },
  heavyMG:        { optic: [-0.04, 0.101], muzzle: null, under: null, side: [0.4, 0.06, 0.027], stock: null },
  compactSniper:  { optic: null, muzzle: null, under: [0.3, 0.004], side: [0.25, 0.036, 0.022], stock: null },
  holoRifle:      { optic: null, muzzle: [0.602, 0.05], under: null, side: [0.36, 0.05, 0.0225], stock: null }, // built-in holo
  compactSmg:     { optic: [-0.02, 0.075], muzzle: [0.331, 0.045], under: [0.2, 0.006], side: [0.2, 0.03, 0.0185], stock: null },
  modernBullpup:  { optic: [0.02, 0.0772], muzzle: [0.421, 0.05], under: null, side: [0.2, 0.04, 0.0235], stock: null },
  tacticalRifle:  { optic: [0.08, 0.0872], muzzle: [1.041, 0.052], under: null, side: [0.45, 0.052, 0.026], stock: null },
  minigun:        { optic: null, muzzle: null, under: null, side: [0.1, 0.06, 0.052], stock: null },
};
// how high above the optic mount the eye looks, and how far back the eye point is (metres)
const OPTIC_EYE = { redDot: { h: 0.0295, back: -0.012 }, holo: { h: 0.028, back: -0.026 }, scope4x: { h: 0.0345, back: -0.095 }, acog: { h: 0.031, back: -0.05 }, scope6x: { h: 0.039, back: -0.13 }, thermal: { h: 0.034, back: -0.06 }, angledSight: { h: 0.024, back: -0.01 } };
// Where the eye should look through an optic (gun-local, like gunModel.aim). Falls back to the iron sights.
// v19: can this gun take an attachment in that slot? (null in MOUNTS = no; magazines always fit)
export const gunHasSlot = (id, slot) => slot === 'mag' || !MOUNTS[id] || !!MOUNTS[id][slot];
export function opticAim(gunModel, opticId) {
  const mt = gunModel?.mounts?.optic;
  const e = OPTIC_EYE[opticId];
  if (!mt || !e) return gunModel?.homeAim?.clone() || new THREE.Vector3();
  gunModel.group.updateMatrixWorld(true);
  const p = gunModel.group.worldToLocal(mt.getWorldPosition(new THREE.Vector3()));
  const sc = gunModel.group.scale.x || 1;
  return p.add(new THREE.Vector3(0, e.h * sc, -e.back * sc)); // back of the optic (toward the shooter = +z)
}
// Shared helpers for attachmentModels.js (same parts + materials as the guns)
export const GUN_KIT = { Kit, prof, sect, box, cyl, cylX, cylY, lathe, sphere, torusZ, rail, tritium, screwX, circlePath, mats: () => mats(), merge: mergeGeometries };

const BUILDERS = { pistol, smg, rifle, shotgun, sniper, revolver, lmg, burstRifle, dmr, doubleBarrel, machinePistol, flareLauncher, pdw, handCannon, wildcat, serviceHandgun, heavy45, tacShotgun, bullpupSniper, battleRifle, revolverCarbine, silentSmg, heavyRifle, drumShotgun, carbine, autoPistol, slugGun, heavyMG, compactSniper, holoRifle, compactSmg, modernBullpup, tacticalRifle, minigun };

export function buildGunModel(id) {
  const fn = BUILDERS[id] || pistol;
  const m = mats();
  const k = new Kit();
  const info = fn(k, m);
  const P = (n) => (k.parts[n] ? k.parts[n].group : null);
  const muzzle = k.marker('muzzle', info.muzzle[0], info.muzzle[1]);
  const eject = k.marker('eject', info.eject[0], info.eject[1], info.eject[2] || 0);
  const mounts = {};
  const MT = MOUNTS[id] || {};
  for (const slot of ['optic', 'muzzle', 'under', 'side', 'stock']) {
    const d = MT[slot];
    mounts[slot] = d ? k.marker('mount_' + slot, d[0], d[1], d[2] || 0, d[3] && k.parts[d[3]] ? d[3] : 'body') : null;
  }
  const meshCount = k.finish();
  if (info.scale) k.root.scale.setScalar(info.scale);
  const SC = info.scale || 1;
  k.root.name = 'gun:' + id;
  // break-action guns: make rotation.x > 0 tip the barrels DOWN (open).
  // Trick: children turned 180° about Y, group turned back 180° with order 'YXZ' → +X rotation acts mirrored.
  // (Animate only breakAction.rotation.x; leave its rotation.y / order alone.)
  let breakAction = null;
  if (info.breakAction) {
    breakAction = P('breakAction');
    for (const c of breakAction.children) c.rotation.y += Math.PI;
    breakAction.rotation.order = 'YXZ';
    breakAction.rotation.y = Math.PI;
  }
  return {
    group: k.root,
    muzzle,
    eject,
    mag: P('mag'),
    slide: P('slide'),
    pump: P('pump'),
    bolt: P('bolt'),
    cylinder: P('cylinder'),
    hammer: P('hammer'),
    support: info.support ? new THREE.Vector3(0, info.support[1] * SC, -info.support[0] * SC) : null, // where the left hand holds it (optional)
    barrels: P('barrels'), // 🌀 v27 minigun: rotation.z spins the barrel cluster
    lever: P('lever'), // wildcat: rotation.x > 0 swings the loop lever down / forward
    aim: new THREE.Vector3(0, info.aim[1] * SC, -info.aim[0] * SC),
    homeAim: new THREE.Vector3(0, info.aim[1] * SC, -info.aim[0] * SC),
    mounts,
    scopeLens: info.scopeLens || null,
    breakAction,
    shells: info.shells || null,
    length: info.length * SC,
    meshCount,
  };
}
