/* Dev-only 🪟 v49C Window Watcher picture sheet (not in the vite build). Renders shots into window.__shot.
   ?shots=window,tree,corner,scare,charge,walk,stand  ?evo=0|1  ?night=1  ?cell=300 */
import * as THREE from 'three';
import { buildMonster } from '../src/monsterModels.js';
import { evoMult } from '../src/data/balance.js';

const q = new URLSearchParams(location.search);
const SHOTS = (q.get('shots') || 'stand,window,tree,corner,treeSide,windowSide,scare,charge,swipe,grab,walk,face').split(',');
const EVO = +(q.get('evo') || 0), NIGHT = !!q.get('night'), C = +(q.get('cell') || 300);
const boxMat = (c) => new THREE.MeshLambertMaterial({ color: c });
const glassMat = new THREE.MeshLambertMaterial({ color: 0xbfe4f4, transparent: true, opacity: 0.35 });
function block(scene, x, y, z, m) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); b.position.set(x + 0.5, y + 0.5, z + 0.5); scene.add(b); return b; }
function main() {
  const cols = Math.min(4, SHOTS.length), rows = Math.ceil(SHOTS.length / cols);
  const W = C * cols, H = C * rows;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setScissorTest(true);
  document.body.appendChild(renderer.domElement);
  renderer.setScissor(0, 0, W, H); renderer.setViewport(0, 0, W, H); renderer.setClearColor(NIGHT ? 0x0c1020 : 0x8fb0cc); renderer.clear();
  const labels = [];
  SHOTS.forEach((shot, i) => {
    const scene = new THREE.Scene();
    if (NIGHT) { scene.add(new THREE.HemisphereLight(0x3a4a7a, 0x0a0a14, 0.5)); const d = new THREE.DirectionalLight(0x8fa0ff, 0.35); d.position.set(2, 4, 3); scene.add(d); }
    else { scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4030, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.0); d.position.set(3, 5, 4); scene.add(d); }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), boxMat(NIGHT ? 0x1a2018 : 0x5a7a44)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
    const m = buildMonster('windowWatcher', { evo: EVO });
    const sc = EVO ? evoMult(1, 'windowWatcher').scale : 1;
    m.group.scale.setScalar(sc);
    scene.add(m.group);
    /* the monster faces +z (toward the camera / you). Cover sits in front of it at +z. */
    const ww = { peek: 0, side: 1, kind: 'corner', headH: 0, scare: 0, charge: 0, stretch: 1, swipe: 0, grab: false };
    let speed = 0, cam = new THREE.Vector3(1.2, 2.2, 7.5), look = new THREE.Vector3(0, 1.5, 0), lookPitch = 0, time = 1.3, lookYaw = 0;
    const wood = boxMat(0x8a6a44), stone = boxMat(0x7a7a80), bark = boxMat(0x4a3523), leaf = boxMat(0x2e5d25);
    if (shot === 'window' || shot === 'windowSide') { /* a hut wall in front of it with a glass pane at y = 1 */
      for (let x = -2; x <= 2; x++) for (let y = 0; y < 3; y++) block(scene, x - 0.5, y, 0.65, x === 0 && y === 1 ? glassMat : wood);
      Object.assign(ww, { peek: 1, kind: 'window', headH: 1.55 / sc, coverZ: 0.65 / sc });
      cam.set(0.6, 1.6, 5.5); look.set(0, 1.4, 0.6); lookPitch = 0.05;
      if (shot === 'windowSide') { cam.set(-4.5, 2.4, -2.5); look.set(0, 1.3, 0.3); }
    }
    if (shot === 'tree' || shot === 'treeSide') { /* a tree trunk between it and you, it leans out to its right (+x) */
      for (let y = 0; y < 5; y++) block(scene, -0.5, y, 0.45, bark);
      for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) block(scene, x - 0.5, 5, z + 0.45, leaf);
      Object.assign(ww, { peek: 1, kind: 'tree', side: 1, coverZ: 0.45 / sc });
      cam.set(0.4, 1.8, 7); look.set(0.2, 1.7, 0);
      if (shot === 'treeSide') cam.set(5, 2.5, 4);
    }
    if (shot === 'corner') {
      for (let x = -4; x <= 0; x++) for (let y = 0; y < 3; y++) block(scene, x - 0.5, y, 0.45, stone);
      Object.assign(ww, { peek: 1, kind: 'corner', side: 1, coverZ: 0.45 / sc });
      cam.set(-0.5, 1.8, 7); look.set(0.3, 1.6, 0);
    }
    if (shot === 'scare') { Object.assign(ww, { scare: 0.45 }); cam.set(0.8, 2.2, 5.5); look.set(0, 1.8, 0); time = 2; }
    if (shot === 'charge') { Object.assign(ww, { charge: 1, stretch: 3.6 }); speed = 4; cam.set(6.5, 3.5, 6); look.set(0, 1.6, 2.6); }
    if (shot === 'swipe') { Object.assign(ww, { charge: 1, stretch: 4.0, swipe: 0.5 }); speed = 3; cam.set(-5, 4, 8); look.set(0, 1.6, 3); }
    if (shot === 'grab') { Object.assign(ww, { charge: 1, stretch: 3, swipe: 0.8, grab: true }); speed = 3; cam.set(-5, 4, 8); look.set(0, 1.6, 2.6); }
    if (shot === 'walk') { speed = 3; cam.set(4.5, 2.2, 5.5); look.set(0, 1.4, 0); time = 2.4; }
    if (shot === 'stand') { cam.set(1.6, 1.9, 7); look.set(0, 1.45, 0); }
    if (shot === 'face') { cam.set(0.3, 2.5 * sc, 1.6 * sc); look.set(0, 2.5 * sc, 0); }
    if (shot === 'back') { cam.set(-3, 3, -5.5); look.set(0, 1.5, 0); }
    cam.multiplyScalar(EVO ? 1.15 : 1); look.y *= EVO ? 1.15 : 1;
    for (let k = 0; k < 40; k++) { if (m.head) m.head.rotation.set(0, 0, 0); m.update(0.03, { speed, attack: 0, time: time + k * 0.03, reveal: 1, alert: true, lookYaw, lookPitch, ww }); }
    const x = (i % cols) * C, y = (rows - 1 - Math.floor(i / cols)) * C;
    const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 300);
    camera.position.copy(cam); camera.lookAt(look);
    renderer.setViewport(x, y, C, C); renderer.setScissor(x, y, C, C);
    renderer.render(scene, camera);
    labels.push([shot, (i % cols) * C, Math.floor(i / cols) * C]);
  });
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d'); g.drawImage(renderer.domElement, 0, 0);
  g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif';
  for (const [s, x, y] of labels) g.fillText((EVO ? 'EVO ' : '') + s + (NIGHT ? ' (night)' : ''), x + 6, y + 18);
  window.__shot = out.toDataURL('image/png');
}
try { main(); } catch (e) { window.__err = String(e.stack || e); }
