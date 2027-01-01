/* Dev-only v54a preview: Blood Expander, Stiltskull, Stilt Ram, Lurking Gargoyle close-ups into window.__shot.
   ?night=1  ?cells=id:evo:pose,...  poses: rest, walk, honk, broken, charge, prop, crouch */
import * as THREE from 'three';
import { buildMonster } from '../src/monsterModels.js';
import { evoMult } from '../src/data/balance.js';

const q = new URLSearchParams(location.search);
const NIGHT = !!q.get('night'), C = +(q.get('cell') || 360);
const CELLS = (q.get('cells') || 'bloodExpander:0:rest,stiltskull:0:rest,stiltRam:0:rest,gargoyle:0:rest').split(',').map((s) => s.split(':'));
const NAMES = { bloodExpander: 'Blood Expander', stiltskull: 'Stiltskull', stiltRam: 'Stilt Ram', gargoyle: 'Lurking Gargoyle' };
const LABEL = { inflate: 'inflating', stone: 'stone (asleep)', attack: 'attacking',  rest: '', walk: 'walking', honk: 'HONK-LAUGH', broken: 'mirror cracked', charge: 'charging', prop: 'copying your item', crouch: 'copying your crouch' };
function main() {
  const W = C * CELLS.length, H = C;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setScissorTest(true);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  if (NIGHT) { scene.add(new THREE.HemisphereLight(0x3a4a7a, 0x0a0a14, 0.5)); const d = new THREE.DirectionalLight(0x8fa0ff, 0.35); d.position.set(2, 4, 3); scene.add(d); scene.fog = new THREE.Fog(0x0c1020, 8, 40); }
  else { scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4030, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.0); d.position.set(3, 5, 4); scene.add(d); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: NIGHT ? 0x1a2018 : 0x5a7a44 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.02, 400);
  renderer.setScissor(0, 0, W, H); renderer.setViewport(0, 0, W, H); renderer.setClearColor(NIGHT ? 0x0c1020 : 0x8fb0cc); renderer.clear();
  const meshes = [];
  CELLS.forEach(([id, evo, pose], col) => {
    const m = buildMonster(id, { evo: +evo });
    const st = { speed: pose === 'walk' || pose === 'charge' ? 3 : 0, time: 1.3, reveal: 1, alert: pose !== 'stone', inflate: pose === 'inflate' ? 0.9 : 0, attack: pose === 'attack' ? 0.5 : 0, lit: 1, lookYaw: 0, lookPitch: 0, honk: pose === 'honk' ? 1 : 0, broken: pose === 'broken' || pose === 'charge', charge: pose === 'charge' ? 1 : 0, crouch: pose === 'crouch', prop: pose === 'prop' ? '__test' : null };
    if (pose === 'prop' && m.setPropTexture) { const cv = document.createElement('canvas'); cv.width = cv.height = 16; const x = cv.getContext('2d'); x.fillStyle = '#3a3a44'; x.fillRect(2, 4, 12, 4); x.fillRect(3, 8, 4, 6); x.fillStyle = '#8a6a45'; x.fillRect(4, 9, 2, 5); x.fillStyle = '#6a6a74'; x.fillRect(2, 4, 12, 1); const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; m.setPropTexture(t); } /* a little pixel pistol, like a held-item icon */
    for (let i = 0; i < 40; i++) m.update(0.03, st);
    if (+evo) m.group.scale.setScalar(evoMult(1, id).scale);
    m.group.rotation.y = +(q.get('ry') || 0.35);
    scene.add(m.group); m.group.updateMatrixWorld(true);
    let n = 0; m.group.traverse((o) => { if (o.isMesh || o.isSprite) n++; }); meshes.push(id + (+evo ? ' EVO' : '') + ':' + n);
    const box = new THREE.Box3().setFromObject(m.group), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    let r = Math.max(size.y * 0.56, size.x * 0.6, 0.5);
    if (q.get('face') && m.head) { m.head.getWorldPosition(c); c.y += 0.25 * m.group.scale.y * (id === 'stiltskull' ? 3.5 : 1); r = (id === 'stiltskull' ? 1.6 : id === 'bloodExpander' ? 0.9 : 0.6) * m.group.scale.y; }
    cam.position.copy(c).add(new THREE.Vector3(0.25, 0.12, 1).normalize().multiplyScalar(r / Math.tan(THREE.MathUtils.degToRad(15)) * 1.05)); cam.lookAt(c); cam.updateProjectionMatrix();
    renderer.setViewport(col * C, 0, C, C); renderer.setScissor(col * C, 0, C, C);
    renderer.render(scene, cam);
    scene.remove(m.group);
  });
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d'); g.drawImage(renderer.domElement, 0, 0);
  g.font = 'bold 15px sans-serif';
  CELLS.forEach(([id, evo, pose], col) => { const t = (NAMES[id] || id) + (+evo ? ' EVO' : '') + (LABEL[pose] ? ' · ' + LABEL[pose] : ''); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(col * C, H - 26, C, 26); g.fillStyle = '#fff'; g.fillText(t, col * C + 8, H - 8); });
  window.__meshes = meshes;
  window.__shot = out.toDataURL('image/png');
}
setTimeout(() => { try { main(); } catch (e) { window.__err = String(e.stack || e); } }, 300); /* give item icon textures a moment */
