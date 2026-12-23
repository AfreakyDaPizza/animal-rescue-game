// 🔧 Gun attachment models (original generic designs, same parts + materials as gunModels.js).
// Each attachment's origin = the gun's mount point; it points along -Z (forward), +Y up, metres.
//   optic  (redDot, holo, scope4x): sits ON the rail (origin = rail top surface)
//   muzzle (suppressor):            starts at the barrel tip, extends forward
//   under  (foregrip):              hangs down from the under rail
//   side   (laser):                 clamps on the right side, sticks out to +x
//   stock  (stock):                 bolts on the back of the receiver, extends backwards (+Z)
//   mag    (extMag):                a longer magazine; or use extendMag(gunModel) to stretch the gun's own mag
//
// API: ATTACHMENT_MODEL_IDS, buildAttachment(id) → { group, slot, lens?, beam?, dot?, meshCount }, extendMag(gunModel) → undo()
import * as THREE from 'three';
import { GUN_KIT } from './gunModels.js';

const { Kit, prof, sect, box, cyl, cylX, cylY, lathe, torusZ, rail, screwX } = GUN_KIT;

export const ATTACHMENT_MODEL_IDS = ['redDot', 'holo', 'scope4x', 'suppressor', 'laser', 'foregrip', 'extMag', 'stock', 'acog', 'scope6x', 'thermal', 'angledSight', 'compensator', 'flashHider', 'muzzleBrake', 'heavyBarrel', 'angledGrip', 'bipod', 'drumMag', 'quickMag', 'flashlight', 'lightStock', 'incendiaryMag'];
const SLOT = { redDot: 'optic', holo: 'optic', scope4x: 'optic', suppressor: 'muzzle', laser: 'side', foregrip: 'under', extMag: 'mag', stock: 'stock', acog: 'optic', scope6x: 'optic', thermal: 'optic', angledSight: 'optic', compensator: 'muzzle', flashHider: 'muzzle', muzzleBrake: 'muzzle', heavyBarrel: 'muzzle', angledGrip: 'under', bipod: 'under', drumMag: 'mag', quickMag: 'mag', flashlight: 'side', lightStock: 'stock', incendiaryMag: 'mag' };

let RED = null, BEAM = null;
function redMats() {
  if (RED) return;
  RED = new THREE.MeshStandardMaterial({ color: 0x3a0505, emissive: 0xff2a2a, emissiveIntensity: 3, roughness: 0.3 });
  BEAM = new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
}
// rail clamp (shared by optics / laser / grip): a short block with two cross-bolts
function clamp(k, m, { u, v, w = 0.022, l = 0.03, h = 0.006 }) {
  box(k, 'body', m.steelDark, { w, h, l, u, v: v + h / 2 });
  for (const s of [-1, 1]) box(k, 'body', m.steelDark, { w: 0.003, h: 0.008, l, u, v: v - 0.001, x: s * (w / 2 - 0.0015) }); // jaws
  for (const du of [-l / 4, l / 4]) cylX(k, 'body', m.worn, { r: 0.0022, len: w + 0.004, u: u + du, v: v + 0.002, seg: 10 });
}

const BUILD = {
  // ---- red dot: small tube sight with a glowing dot ----
  redDot(k, m) {
    const H = 0.0295; // optical axis height above the rail (on a riser so it clears iron sights)
    clamp(k, m, { u: 0, v: 0, l: 0.034 });
    prof(k, 'body', m.alloy, [[-0.018, 0.006], [0.018, 0.006], [0.015, 0.019], [-0.015, 0.019]], { w: 0.022, bevel: 0.0008 }); // riser
    box(k, 'body', m.black, { w: 0.023, h: 0.006, l: 0.014, u: 0, v: 0.012 }); // lightening cut
    prof(k, 'body', m.alloy, [[-0.018, 0.018], [0.018, 0.018], [0.016, 0.021], [-0.016, 0.021]], { w: 0.024, bevel: 0.0006 });
    // tube (open both ends) + front/rear lips
    const tube = new THREE.CylinderGeometry(0.0118, 0.0118, 0.03, 22, 1, true); tube.rotateX(Math.PI / 2); tube.translate(0, H, 0);
    k.add('body', m.alloy, tube);
    const inner = new THREE.CylinderGeometry(0.0104, 0.0104, 0.03, 22, 1, true); inner.rotateX(Math.PI / 2); inner.scale(-1, 1, 1); inner.translate(0, H, 0); // mirrored = faces point inward
    k.add('body', m.black, inner);
    torusZ(k, 'body', m.steel, { R: 0.0112, r: 0.0012, u: 0.015, v: H });
    torusZ(k, 'body', m.steel, { R: 0.0112, r: 0.0012, u: -0.015, v: H });
    // windage / elevation turrets + battery cap
    cylY(k, 'body', m.steelDark, { r: 0.0042, len: 0.006, u: 0.0, v: H + 0.013, seg: 12 });
    cylX(k, 'body', m.steelDark, { r: 0.0042, len: 0.006, u: 0.0, v: H, x: 0.0135, seg: 12 });
    cylX(k, 'body', m.worn, { r: 0.0048, len: 0.004, u: -0.002, v: H - 0.004, x: -0.0135, seg: 12 });
    const glass = new THREE.CircleGeometry(0.0103, 20); glass.translate(0, H, -0.012);
    const lens = k.single('body', m.glass, glass);
    const dot = k.single('body', RED, new THREE.CircleGeometry(0.0007, 10).translate(0, H, -0.0115));
    return { lens, dot };
  },
  // ---- holographic sight: box hood, big window, ring + dot reticle ----
  holo(k, m) {
    const H = 0.0215;
    clamp(k, m, { u: 0.002, v: 0, l: 0.05, w: 0.024 });
    box(k, 'body', m.alloy, { w: 0.028, h: 0.008, l: 0.07, u: 0.002, v: 0.008 }); // body / battery housing
    box(k, 'body', m.steelDark, { w: 0.03, h: 0.006, l: 0.02, u: -0.024, v: 0.008 }); // button pad at the back
    for (let i = 0; i < 3; i++) box(k, 'body', m.rubber, { w: 0.005, h: 0.002, l: 0.004, u: -0.02 - i * 0.006, v: 0.0115, x: 0.006 });
    // hood: two side walls + top bridge, open front and back
    for (const s of [-1, 1]) prof(k, 'body', m.alloy, [[-0.012, 0.011], [0.028, 0.011], [0.03, 0.034], [-0.01, 0.034]], { w: 0.003, x: s * 0.0145, bevel: 0.0005 });
    box(k, 'body', m.alloy, { w: 0.032, h: 0.004, l: 0.044, u: 0.009, v: 0.036 });
    cylX(k, 'body', m.worn, { r: 0.0035, len: 0.004, u: -0.002, v: 0.024, x: 0.017, seg: 10 }); // adjuster
    const g1 = new THREE.PlaneGeometry(0.026, 0.022); g1.translate(0, H + 0.001, -0.026);
    const lens = k.single('body', m.glass, g1);
    const ring = new THREE.RingGeometry(0.0042, 0.0048, 24); ring.translate(0, H + 0.001, -0.0255);
    const dot = k.single('body', RED, ring);
    k.single('body', RED, new THREE.CircleGeometry(0.0007, 10).translate(0, H + 0.001, -0.0254));
    return { lens, dot };
  },
  // ---- 4× scope on two rings ----
  scope4x(k, m) {
    const SC = 0.0345, u0 = -0.115, u1 = 0.085;
    for (const u of [-0.04, 0.035]) {
      clamp(k, m, { u, v: 0, l: 0.016 });
      box(k, 'body', m.steelDark, { w: 0.022, h: SC - 0.016, l: 0.014, u, v: (SC + 0.006) / 2 + 0.002 });
      cyl(k, 'body', m.steelDark, { r: 0.0148, u0: u - 0.007, u1: u + 0.007, v: SC, seg: 20 });
      for (const s of [-1, 1]) cylY(k, 'body', m.worn, { r: 0.0015, len: 0.005, u, v: SC + 0.004, x: s * 0.0152, seg: 8 });
    }
    cyl(k, 'body', m.steel, { r: 0.0127, u0: u0 + 0.05, u1: u1 - 0.05, v: SC, seg: 22 });
    lathe(k, 'body', m.steel, [[0, u0], [0.0166, u0], [0.018, u0 + 0.004], [0.018, u0 + 0.026], [0.0165, u0 + 0.038], [0.0127, u0 + 0.05]], { v: SC, seg: 22 }); // eyepiece
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; box(k, 'body', m.steelDark, { w: 0.0016, h: 0.0016, l: 0.01, u: u0 + 0.015, v: SC + Math.sin(a) * 0.018, x: Math.cos(a) * 0.018, rz: a }); }
    lathe(k, 'body', m.steel, [[0.0127, u1 - 0.05], [0.016, u1 - 0.032], [0.0205, u1 - 0.01], [0.0205, u1], [0, u1]], { v: SC, seg: 24 }); // objective bell
    cylY(k, 'body', m.steelDark, { r: 0.0082, len: 0.013, u: -0.003, v: SC + 0.016, seg: 16 });
    cylX(k, 'body', m.steelDark, { r: 0.0082, len: 0.013, u: -0.003, v: SC, x: 0.016, seg: 16 });
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; box(k, 'body', m.worn, { w: 0.0012, h: 0.012, l: 0.0012, u: -0.003 + Math.cos(a) * 0.0084, v: SC + 0.016, x: Math.sin(a) * 0.0084 }); }
    const front = new THREE.CircleGeometry(0.019, 24); front.translate(0, SC, -(u1 + 0.0005));
    const lens = k.single('body', m.glass, front);
    k.single('body', m.glassDark, new THREE.CircleGeometry(0.0155, 20).translate(0, SC, -(u0 - 0.0005)));
    return { lens };
  },
  // ---- suppressor: long can with grip rings and an end cap ----
  suppressor(k, m) {
    const L = 0.16;
    lathe(k, 'body', m.steelDark, [[0.0072, 0], [0.0165, 0.006], [0.0172, 0.014], [0.0172, L - 0.012], [0.0165, L - 0.004], [0.0072, L]], { seg: 24 });
    for (let i = 0; i < 6; i++) cyl(k, 'body', m.steel, { r: 0.0176, u0: 0.03 + i * 0.016, u1: 0.034 + i * 0.016, seg: 22 });
    cyl(k, 'body', m.worn, { r: 0.0166, u0: L - 0.004, u1: L, seg: 22 });
    cyl(k, 'body', m.black, { r: 0.0052, u0: L - 0.0035, u1: L + 0.0005, seg: 14 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; box(k, 'body', m.black, { w: 0.0015, h: 0.0015, l: 0.003, u: L - 0.002, v: Math.sin(a) * 0.011, x: Math.cos(a) * 0.011, rz: a }); }
    cyl(k, 'body', m.worn, { r: 0.0092, u0: -0.004, u1: 0.003, seg: 16 }); // adapter collar
    return {};
  },
  // ---- laser module: clamps on the right side, red beam forward ----
  laser(k, m) {
    box(k, 'body', m.steelDark, { w: 0.006, h: 0.014, l: 0.024, u: 0, v: 0, x: 0.003 }); // side clamp
    for (const du of [-0.006, 0.006]) cylX(k, 'body', m.worn, { r: 0.0018, len: 0.004, u: du, v: 0, x: 0.005, seg: 8 });
    prof(k, 'body', m.polymer, [[-0.02, -0.009], [0.024, -0.009], [0.026, -0.006], [0.026, 0.009], [-0.02, 0.009]], { w: 0.018, x: 0.015, bevel: 0.001 });
    cyl(k, 'body', m.steel, { r: 0.0042, u0: 0.024, u1: 0.03, x: 0.017, v: 0.002, seg: 14 });
    box(k, 'body', m.rubber, { w: 0.002, h: 0.006, l: 0.01, u: -0.012, v: 0.0, x: 0.0245 }); // pressure switch
    const lensG = new THREE.CircleGeometry(0.0026, 12); lensG.translate(0.017, 0.002, -0.0305);
    const lens = k.single('body', RED, lensG);
    const bg = new THREE.CylinderGeometry(0.0012, 0.0024, 6, 6, 1, true); bg.rotateX(Math.PI / 2); bg.translate(0.017, 0.002, -3.03);
    const beam = k.single('body', BEAM, bg);
    beam.castShadow = false;
    return { lens, beam, dot: lens };
  },
  // ---- vertical foregrip ----
  foregrip(k, m) {
    clamp(k, m, { u: 0, v: -0.006, l: 0.03, h: 0.006 });
    const g = new THREE.LatheGeometry([[0, -0.09], [0.0125, -0.09], [0.0135, -0.086], [0.0125, -0.02], [0.0105, -0.008], [0, -0.008]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
    k.add('body', m.polymer, g);
    for (let i = 0; i < 5; i++) { const r = new THREE.TorusGeometry(0.0129, 0.0012, 5, 18); r.rotateX(Math.PI / 2); r.translate(0, -0.03 - i * 0.011, 0); k.add('body', m.rubber, r); } // finger rings
    return {};
  },
  // ---- extended stick magazine (mag-local: top at v=0, hangs down) ----
  extMag(k, m) {
    prof(k, 'body', m.steelDark, [[-0.021, 0], [0.021, 0], [0.03, -0.24], [-0.012, -0.24]], { w: 0.021, bevel: 0.0006 });
    for (const s of [-1, 1]) prof(k, 'body', m.steelDark, [[-0.012, -0.03], [0.014, -0.03], [0.022, -0.22], [-0.004, -0.22]], { w: 0.0012, x: s * 0.0108, bevel: 0.0002 });
    prof(k, 'body', m.polymer, [[-0.016, -0.239], [0.034, -0.239], [0.032, -0.252], [-0.014, -0.252]], { w: 0.027, bevel: 0.0008 });
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) cylX(k, 'body', m.black, { r: 0.0013, len: 0.001, u: 0.004 + i * 0.0012, v: -0.04 - i * 0.026, x: s * 0.0118, seg: 8 });
    box(k, 'body', m.brass, { w: 0.009, h: 0.0045, l: 0.018, u: 0, v: 0.002 });
    return {};
  },
  // ---- adjustable stock (buffer tube + stock + rubber pad), extends backwards ----
  stock(k, m) {
    cyl(k, 'body', m.alloy, { r: 0.0145, u0: -0.2, u1: 0, seg: 18 }); // buffer tube
    cyl(k, 'body', m.steelDark, { r: 0.0165, u0: -0.012, u1: 0, seg: 18 }); // castle nut
    for (let i = 0; i < 6; i++) box(k, 'body', m.steelDark, { w: 0.004, h: 0.002, l: 0.002, u: -0.03 - i * 0.025, v: -0.0145 });
    prof(k, 'body', m.polymer, [[-0.09, 0.022], [-0.245, 0.028], [-0.255, 0.022], [-0.258, -0.09], [-0.248, -0.098], [-0.2, -0.07], ['q', -0.15, -0.05, -0.1, -0.024], [-0.09, -0.014]], { w: 0.034, bevel: 0.0018 });
    prof(k, 'body', m.black, [[-0.13, -0.004], [-0.22, 0.0], [-0.225, -0.055], [-0.19, -0.05]], { w: 0.036, bevel: 0.0005 }); // lightening cut look
    prof(k, 'body', m.rubber, [[-0.256, 0.026], [-0.268, 0.024], [-0.27, -0.094], [-0.256, -0.096]], { w: 0.035, bevel: 0.001 });
    box(k, 'body', m.worn, { w: 0.008, h: 0.006, l: 0.02, u: -0.1, v: -0.02 }); // adjust lever
    screwX(k, 'body', m, { u: -0.2, v: 0.0, x: 0.0172 });
    return {};
  },
  // ================= 🆕 v13 attachments =================
  // ---- 3× combat scope: short tapered prism scope with a glowing fibre on top ----
  acog(k, m) {
    const SC = 0.031;
    clamp(k, m, { u: 0, v: 0, l: 0.05 });
    box(k, 'body', m.alloy, { w: 0.024, h: SC - 0.012, l: 0.05, u: 0, v: (SC - 0.006) / 2 + 0.004 });
    lathe(k, 'body', m.alloy, [[0, -0.05], [0.014, -0.05], [0.0155, -0.042], [0.0135, -0.01], [0.016, 0.03], [0.0185, 0.05], [0, 0.05]], { v: SC, seg: 20 });
    box(k, 'body', m.alloy, { w: 0.026, h: 0.02, l: 0.05, u: 0, v: SC + 0.002 });
    cyl(k, 'body', RED, { r: 0.0015, u0: -0.03, u1: 0.03, v: SC + 0.0135, seg: 8 }); // fibre
    cylY(k, 'body', m.steelDark, { r: 0.006, len: 0.008, u: 0.008, v: SC + 0.014, seg: 12 });
    const lens = k.single('body', m.glass, new THREE.CircleGeometry(0.017, 20).translate(0, SC, -0.0505));
    k.single('body', m.glassDark, new THREE.CircleGeometry(0.012, 18).translate(0, SC, 0.0505));
    return { lens };
  },
  // ---- 6× long scope: long tube, big objective, parallax knob ----
  scope6x(k, m) {
    const SC = 0.039, u0 = -0.15, u1 = 0.13;
    for (const u of [-0.05, 0.05]) { clamp(k, m, { u, v: 0, l: 0.016 }); box(k, 'body', m.steelDark, { w: 0.022, h: SC - 0.016, l: 0.014, u, v: (SC + 0.006) / 2 + 0.002 }); cyl(k, 'body', m.steelDark, { r: 0.0158, u0: u - 0.007, u1: u + 0.007, v: SC, seg: 20 }); }
    cyl(k, 'body', m.steel, { r: 0.0135, u0: u0 + 0.05, u1: u1 - 0.07, v: SC, seg: 22 });
    lathe(k, 'body', m.steel, [[0, u0], [0.017, u0], [0.0185, u0 + 0.004], [0.0185, u0 + 0.03], [0.0135, u0 + 0.05]], { v: SC, seg: 22 });
    lathe(k, 'body', m.steel, [[0.0135, u1 - 0.07], [0.02, u1 - 0.04], [0.026, u1 - 0.01], [0.026, u1], [0, u1]], { v: SC, seg: 24 });
    cylY(k, 'body', m.steelDark, { r: 0.009, len: 0.015, u: -0.005, v: SC + 0.018, seg: 16 });
    cylX(k, 'body', m.steelDark, { r: 0.009, len: 0.015, u: -0.005, v: SC, x: 0.018, seg: 16 });
    cylX(k, 'body', m.worn, { r: 0.011, len: 0.008, u: -0.005, v: SC, x: -0.019, seg: 18 }); // big parallax knob
    const lens = k.single('body', m.glass, new THREE.CircleGeometry(0.024, 24).translate(0, SC, -(u1 + 0.0005)));
    k.single('body', m.glassDark, new THREE.CircleGeometry(0.016, 20).translate(0, SC, -(u0 - 0.0005)));
    return { lens };
  },
  // ---- thermal scope: boxy body, rubber eyecup, orange screen ----
  thermal(k, m) {
    const SC = 0.034;
    clamp(k, m, { u: 0, v: 0, l: 0.06 });
    box(k, 'body', m.polymer, { w: 0.04, h: 0.044, l: 0.11, u: 0, v: SC });
    box(k, 'body', m.polymer, { w: 0.03, h: 0.012, l: 0.06, u: 0.01, v: SC + 0.026 });
    for (let i = 0; i < 4; i++) box(k, 'body', m.rubber, { w: 0.008, h: 0.004, l: 0.006, u: -0.02 + i * 0.012, v: SC + 0.0335, x: 0.008 });
    cyl(k, 'body', m.rubber, { r: 0.016, u0: -0.075, u1: -0.055, v: SC, seg: 18 }); // eyecup
    cyl(k, 'body', m.steelDark, { r: 0.019, u0: 0.055, u1: 0.075, v: SC, seg: 20 }); // germanium lens ring
    const lens = k.single('body', m.glassDark, new THREE.CircleGeometry(0.016, 20).translate(0, SC, -0.0755));
    const screen = new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false });
    k.single('body', screen, new THREE.CircleGeometry(0.012, 18).translate(0, SC, 0.0755));
    return { lens };
  },
  // ---- quick sight: tiny open reflex on a low mount ----
  angledSight(k, m) {
    const H = 0.024;
    clamp(k, m, { u: 0, v: 0, l: 0.03 });
    box(k, 'body', m.alloy, { w: 0.022, h: 0.01, l: 0.034, u: 0, v: 0.011 });
    prof(k, 'body', m.alloy, [[-0.012, 0.015], [0.012, 0.015], [0.009, 0.033], [-0.009, 0.033]], { w: 0.004, x: 0.009, bevel: 0.0005 });
    prof(k, 'body', m.alloy, [[-0.012, 0.015], [0.012, 0.015], [0.009, 0.033], [-0.009, 0.033]], { w: 0.004, x: -0.009, bevel: 0.0005 });
    box(k, 'body', m.alloy, { w: 0.022, h: 0.003, l: 0.02, u: 0, v: 0.034 });
    const lens = k.single('body', m.glass, new THREE.PlaneGeometry(0.015, 0.014).translate(0, H, -0.01));
    const dot = k.single('body', RED, new THREE.CircleGeometry(0.0007, 10).translate(0, H, -0.0095));
    return { lens, dot };
  },
  // ---- compensator: ported cylinder, ports on top ----
  compensator(k, m) {
    const L = 0.055;
    cyl(k, 'body', m.steelDark, { r: 0.012, u0: 0, u1: L, seg: 18 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.004, h: 0.006, l: 0.008, u: 0.012 + i * 0.013, v: 0.009, x: s * 0.004 });
    cyl(k, 'body', m.black, { r: 0.0055, u0: L - 0.004, u1: L + 0.0005, seg: 12 });
    return {};
  },
  // ---- flash hider: open prongs ----
  flashHider(k, m) {
    cyl(k, 'body', m.steelDark, { r: 0.0105, u0: 0, u1: 0.02, seg: 16 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; box(k, 'body', m.steelDark, { w: 0.005, h: 0.005, l: 0.03, u: 0.035, v: Math.sin(a) * 0.0078, x: Math.cos(a) * 0.0078, rz: a }); }
    return {};
  },
  // ---- muzzle brake: wide block with big side baffles ----
  muzzleBrake(k, m) {
    box(k, 'body', m.steelDark, { w: 0.034, h: 0.022, l: 0.06, u: 0.03, v: 0 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) box(k, 'body', m.black, { w: 0.012, h: 0.016, l: 0.008, u: 0.012 + i * 0.016, v: 0, x: s * 0.013 });
    cyl(k, 'body', m.black, { r: 0.006, u0: 0.059, u1: 0.0605, seg: 12 });
    return {};
  },
  // ---- heavy barrel: thick fluted barrel extension ----
  heavyBarrel(k, m) {
    cyl(k, 'body', m.steel, { r: 0.0135, r2: 0.0125, u0: 0, u1: 0.13, seg: 20 });
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; box(k, 'body', m.black, { w: 0.003, h: 0.0025, l: 0.1, u: 0.06, v: Math.sin(a) * 0.0128, x: Math.cos(a) * 0.0128, rz: a }); }
    cyl(k, 'body', m.worn, { r: 0.0128, u0: 0.126, u1: 0.13, seg: 20 });
    cyl(k, 'body', m.black, { r: 0.006, u0: 0.125, u1: 0.1305, seg: 12 });
    return {};
  },
  // ---- angled grip: slanted wedge ----
  angledGrip(k, m) {
    clamp(k, m, { u: 0, v: -0.006, l: 0.05, h: 0.006 });
    prof(k, 'body', m.polymer, [[-0.035, -0.006], [0.03, -0.006], [0.015, -0.035], [-0.03, -0.022]], { w: 0.022, x: 0, bevel: 0.002 });
    for (let i = 0; i < 4; i++) box(k, 'body', m.rubber, { w: 0.023, h: 0.002, l: 0.004, u: 0.02 - i * 0.012, v: -0.02 - i * 0.002, rx: -0.4 });
    return {};
  },
  // ---- bipod: two legs folded forward ----
  bipod(k, m) {
    clamp(k, m, { u: 0, v: -0.006, l: 0.03, h: 0.008 });
    box(k, 'body', m.steelDark, { w: 0.03, h: 0.012, l: 0.02, u: 0, v: -0.016 });
    for (const s of [-1, 1]) {
      cyl(k, 'body', m.steelDark, { r: 0.0042, u0: 0.0, u1: 0.17, v: -0.024, x: s * 0.012, seg: 10 });
      cyl(k, 'body', m.worn, { r: 0.0032, u0: 0.17, u1: 0.2, v: -0.024, x: s * 0.012, seg: 10 });
      box(k, 'body', m.rubber, { w: 0.01, h: 0.008, l: 0.012, u: 0.205, v: -0.024, x: s * 0.012 });
    }
    return {};
  },
  // ---- drum mag (mag-local: top at v=0, hangs down) ----
  drumMag(k, m) {
    box(k, 'body', m.steelDark, { w: 0.022, h: 0.03, l: 0.03, u: 0, v: -0.012 });
    const d = new THREE.CylinderGeometry(0.058, 0.058, 0.046, 26); d.rotateZ(Math.PI / 2); d.translate(0, -0.075, 0);
    k.add('body', m.polymer, d);
    for (const s of [-1, 1]) { const c = new THREE.CylinderGeometry(0.05, 0.05, 0.004, 24); c.rotateZ(Math.PI / 2); c.translate(s * 0.024, -0.075, 0); k.add('body', m.steelDark, c); cylX(k, 'body', m.worn, { r: 0.008, len: 0.006, u: 0, v: -0.075, x: s * 0.027, seg: 12 }); }
    return {};
  },
  // ---- quick-draw mag: bright pull tab under the magazine ----
  quickMag(k, m) {
    box(k, 'body', m.orange, { w: 0.014, h: 0.004, l: 0.03, u: 0, v: -0.004 });
    const loop = new THREE.TorusGeometry(0.011, 0.0025, 6, 14); loop.translate(0, -0.016, 0);
    k.add('body', m.orange, loop);
    return {};
  },
  // ---- 🔥 incendiary mag: a red base plate with a glowing ember tip and a flame stripe ----
  incendiaryMag(k, m) {
    box(k, 'body', m.steelDark, { w: 0.03, h: 0.012, l: 0.034, u: 0, v: -0.007 });
    box(k, 'body', RED, { w: 0.031, h: 0.003, l: 0.035, u: 0, v: -0.002 });
    box(k, 'body', m.orange, { w: 0.012, h: 0.004, l: 0.012, u: 0.006, v: -0.015 });
    return {};
  },
  // ---- weapon flashlight: side-mounted torch with a bright lens ----
  flashlight(k, m) {
    box(k, 'body', m.steelDark, { w: 0.006, h: 0.014, l: 0.024, u: 0, v: 0, x: 0.003 });
    cyl(k, 'body', m.alloy, { r: 0.0105, u0: -0.04, u1: 0.03, x: 0.016, v: 0, seg: 18 });
    cyl(k, 'body', m.alloy, { r: 0.0135, u0: 0.02, u1: 0.04, x: 0.016, v: 0, seg: 18 });
    for (let i = 0; i < 6; i++) box(k, 'body', m.black, { w: 0.0015, h: 0.022, l: 0.004, u: -0.03 + i * 0.008, v: 0, x: 0.016 });
    cyl(k, 'body', m.rubber, { r: 0.007, u0: -0.046, u1: -0.04, x: 0.016, v: 0, seg: 12 });
    const glow2 = new THREE.MeshBasicMaterial({ color: 0xfff4c8, toneMapped: false });
    const lens = k.single('body', glow2, new THREE.CircleGeometry(0.012, 18).translate(0.016, 0, -0.0405));
    return { lens };
  },
  // ---- lightweight stock: skeleton stock on a thin tube ----
  lightStock(k, m) {
    cyl(k, 'body', m.alloy, { r: 0.011, u0: -0.18, u1: 0, seg: 14 });
    prof(k, 'body', m.alloy, [[-0.12, 0.02], [-0.235, 0.024], [-0.24, -0.08], [-0.226, -0.086], [-0.13, -0.02]], { w: 0.02, bevel: 0.0012, holes: [[[-0.15, 0.012], [-0.222, 0.014], [-0.224, -0.064], [-0.16, -0.022]]] });
    prof(k, 'body', m.rubber, [[-0.238, 0.024], [-0.248, 0.022], [-0.25, -0.082], [-0.238, -0.086]], { w: 0.024, bevel: 0.001 });
    return {};
  },
};

export function buildAttachment(id) {
  redMats();
  const m = GUN_KIT.mats();
  const k = new Kit();
  const extra = (BUILD[id] || BUILD.redDot)(k, m);
  const meshCount = k.finish();
  k.root.name = 'att:' + id;
  if (id === 'holo') k.root.scale.setScalar(1.3); // a chunkier holo box
  return { group: k.root, slot: SLOT[id] || 'optic', lens: extra.lens || null, beam: extra.beam || null, dot: extra.dot || null, meshCount };
}

// Stretch the gun's own magazine 1.5× downward (keeps its top in place). Returns an undo function.
export function extendMag(gunModel, k = 1.5) {
  const mag = gunModel?.mag;
  if (!mag) return () => {};
  const old = { sy: mag.scale.y, y: mag.position.y };
  // top of the mag (in mag space) from its meshes
  let top = 0;
  mag.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); top = Math.max(top, o.geometry.boundingBox.max.y + o.position.y); } });
  mag.scale.y = old.sy * k;
  mag.position.y = old.y + top * old.sy * (1 - k); // keep the top where it was
  return () => { mag.scale.y = old.sy; mag.position.y = old.y; };
}
