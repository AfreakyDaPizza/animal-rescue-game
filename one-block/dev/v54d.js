/* Dev-only v54d preview (not in the vite build): Breath Behind, Rat Mimicer, Stone-Lurker, Antlerfiend close-ups into window.__shot.
   ?night=1  ?cells=id:evo:pose:reveal,...  poses: rest, walk, attack, alert, crawl, burst */
import * as THREE from 'three';
import { buildMonster } from '../src/monsterModels.js';
import { evoMult } from '../src/data/balance.js';

const q = new URLSearchParams(location.search);
const NIGHT = !!q.get('night'), C = +(q.get('cell') || 420);
const CELLS = (q.get('cells') || 'breathBehind:0:rest').split(',').map((s) => s.split(':'));
const NAME = { breathBehind: 'Breath Behind', ratMimic: 'Rat Mimicer', stoneLurker: 'Stone-Lurker', antlerfiend: 'Antlerfiend' };
function main() {
  const W = C * CELLS.length, H = C;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setScissorTest(true);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  if (NIGHT) { scene.add(new THREE.HemisphereLight(0x3a4a7a, 0x0a0a14, 0.5)); const d = new THREE.DirectionalLight(0x8fa0ff, 0.35); d.position.set(2, 4, 3); scene.add(d); scene.fog = new THREE.Fog(0x0c1020, 8, 40); }
  else { scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4030, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.0); d.position.set(3, 5, 4); scene.add(d); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: NIGHT ? 0x1a2018 : 0x5a7a44 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 3), new THREE.MeshLambertMaterial({ color: NIGHT ? 0x2a2a30 : 0x6a6a70 }));
  const cam = new THREE.PerspectiveCamera(30, 1, 0.02, 400);
  renderer.setScissor(0, 0, W, H); renderer.setViewport(0, 0, W, H); renderer.setClearColor(NIGHT ? 0x0c1020 : 0x8fb0cc); renderer.clear();
  const meshes = [];
  CELLS.forEach(([id, evo, pose, rev], col) => {
    const m = buildMonster(id, { evo: +evo });
    const reveal = rev === undefined ? 1 : +rev;
    const N = 40;
    for (let i = 0; i < N; i++) {
      const st = { speed: pose === 'walk' || pose === 'crawl' ? 2.5 : 0, attack: pose === 'attack' ? 0.2 + (i / N) * 0.3 : 0, time: 1.3 + i * 0.03, reveal, alert: pose !== 'rest', lit: 1, lookYaw: 0, lookPitch: 0, throwing: 0, crawl: pose === 'crawl', burst: pose === 'burst' ? 0.8 : 0 };
      m.update(0.03, st);
    }
    if (+evo) m.group.scale.setScalar(evoMult(1, id).scale);
    m.group.rotation.y = +(q.get('yaw') || 0.35);
    scene.add(m.group);
    if (id === 'hanger') { ceil.position.set(0, m.height * m.group.scale.y + 0.5, 0); scene.add(ceil); }
    m.group.updateMatrixWorld(true);
    let n = 0; m.group.traverse((o) => { if (o.isMesh || o.isSprite) n++; }); meshes.push(id + (+evo ? ' EVO' : '') + ':' + n);
    const box = new THREE.Box3().setFromObject(m.group), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const zoom = +(q.get('zoom') || 1);
    let r = Math.max(size.y * 0.56, size.x * 0.6, 0.5) / zoom;
    if (q.get('head')) { m.head.localToWorld(c.set(0, +(q.get('hy') || 0.1) * m.group.scale.y, 0.1)); r = +q.get('head') * m.group.scale.y; }
    if (q.get('face')) { c.y = box.max.y - size.y * +q.get('face'); }
    cam.position.copy(c).add(new THREE.Vector3(0.25, 0.08, 1).normalize().multiplyScalar(r / Math.tan(THREE.MathUtils.degToRad(15)) * 1.05)); cam.lookAt(c); cam.updateProjectionMatrix();
    renderer.setViewport(col * C, 0, C, C); renderer.setScissor(col * C, 0, C, C);
    renderer.render(scene, cam);
    scene.remove(m.group); scene.remove(ceil);
  });
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d'); g.drawImage(renderer.domElement, 0, 0);
  g.font = 'bold 15px sans-serif';
  CELLS.forEach(([id, evo, pose, rev], col) => { const t = (NAME[id] || id) + (+evo ? ' EVO' : '') + (pose && pose !== 'rest' ? ' · ' + pose : '') + (rev !== undefined ? ' · reveal ' + rev : ''); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(col * C, H - 26, C, 26); g.fillStyle = '#fff'; g.fillText(t, col * C + 8, H - 8); });
  window.__meshes = meshes;
  window.__shot = out.toDataURL('image/png');
}
setTimeout(() => { try { main(); } catch (e) { window.__err = String(e.stack || e); } }, 300);
