/* Dev-only monster EVO preview (not in the vite build): renders rows = monsters, columns = views into window.__shot.
   ?ids=paleCrawler,knocker  ?views=n-f,e-f,e-s,e-b,e-face,e-claw  (n = normal, e = evolved; f front, s side, b back, face, claw)
   ?night=1  ?cell=260 */
import * as THREE from 'three';
import { buildMonster } from '../src/monsterModels.js';
import { MONSTERS } from '../src/data/monsters.js';
import { evoMult } from '../src/data/balance.js';

const q = new URLSearchParams(location.search);
const IDS = (q.get('ids') || 'paleCrawler').split(',');
const VIEWS = (q.get('views') || 'n-f,e-f,e-s,e-b,e-face,e-claw').split(',');
const NIGHT = !!q.get('night'), C = +(q.get('cell') || 260), POSE = q.get('pose') || 'rest';
function main() {
  const W = C * VIEWS.length, H = C * IDS.length + 26;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setScissorTest(true);
  renderer.shadowMap.enabled = false;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  if (NIGHT) { scene.add(new THREE.HemisphereLight(0x3a4a7a, 0x0a0a14, 0.5)); const d = new THREE.DirectionalLight(0x8fa0ff, 0.35); d.position.set(2, 4, 3); scene.add(d); }
  else { scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4030, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.0); d.position.set(3, 5, 4); scene.add(d); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: NIGHT ? 0x1a2018 : 0x5a7a44 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.02, 400);
  renderer.setScissor(0, 0, W, H); renderer.setViewport(0, 0, W, H); renderer.setClearColor(NIGHT ? 0x0c1020 : 0x8fb0cc); renderer.clear();
  IDS.forEach((id, row) => {
    const models = {};
    VIEWS.forEach((v, col) => {
      const [kind, view] = v.split('-');
      const m = models[kind] ||= buildMonster(id, { evo: kind === 'e' ? 1 : 0 });
      scene.add(m.group); if (m.evo && col === 1) (window.__info ||= {})[id] = m.evo.info;
      const st = { speed: POSE === 'walk' ? 2 : 0, attack: POSE === 'attack' ? 0.5 : 0, time: 1.3 + (+(q.get('time') || 0)), music: 1, reveal: 1, alert: true, lit: 1, lookYaw: 0, lookPitch: 0 };
      if (q.get('shh')) m.shh?.(); for (let i = 0; i < 3 + (+(q.get('steps') || 0)); i++) try { m.update(i < 3 ? 0.016 : 0.05, { ...st, time: st.time + i * 0.05 }); } catch { }
      if (m.head) m.head.rotation.set(0, 0, 0);
      m.group.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m.group), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      /* same camera for normal + EVO in a row (EVO is drawn at its real bigger size) so you can see it grew */
      const ES = evoMult(1, id).scale;
      if (kind === 'e') { m.group.scale.setScalar(ES); m.group.updateMatrixWorld(true); }
      const fb = new THREE.Box3().setFromObject(m.group); if (kind === 'n') { fb.min.multiplyScalar(ES); fb.max.multiplyScalar(ES); }
      const fs = fb.getSize(new THREE.Vector3()), fc = fb.getCenter(new THREE.Vector3());
      let target = fc.clone(), r = Math.max(fs.y * 0.58, fs.x * 0.6, fs.z * 0.6, 0.4), dir = new THREE.Vector3(0.35, 0.15, 1);
      if (view === 's') dir.set(1, 0.12, 0.05); if (view === 'b') dir.set(-0.6, 0.45, -1); if (view === 'q') dir.set(-0.8, -0.05, 1); if (view === 't') { const k = +(q.get('t') || 0); for (let i = 0; i < 40; i++) m.update(0.03, { ...st, time: 1.3 + i * 0.03 + k }); m.group.updateMatrixWorld(true); }
      if (view === 'face' && m.head) { target = m.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.25 * (kind === 'e' ? ES : 1), 0)); r = (+(q.get('fr') || 0.55)) * ES; dir.set(0.35, 0.12, 1); }
      const clawG = m.evo?.parts.find((o) => o.isGroup);
      if (view === 'claw' && clawG) { const cb = new THREE.Box3().setFromObject(clawG); target = cb.getCenter(new THREE.Vector3()); r = Math.max(cb.getSize(new THREE.Vector3()).length() * 0.6, 0.12); dir.set(Math.sign(target.x || 1) * 1, 0.35, 0.6); }
      else if (view === 'claw') { target.set(c.x, box.min.y + size.y * 0.15, c.z + size.z * 0.25); r = Math.max(size.y * 0.32, 0.3); dir.set(0.8, 0.5, 1); }
      if (view !== 'face') r /= +(q.get('zoom') || 1); const dist = r / Math.tan(THREE.MathUtils.degToRad(15)) * 1.05;
      cam.position.copy(target).addScaledVector(dir.normalize(), dist); cam.lookAt(target); cam.updateProjectionMatrix();
      const x = col * C, y = (IDS.length - 1 - row) * C;
      renderer.setViewport(x, y, C, C); renderer.setScissor(x, y, C, C);
      renderer.render(scene, cam);
      scene.remove(m.group);
    });
  });
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d'); g.drawImage(renderer.domElement, 0, 0);
  g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif';
  IDS.forEach((id, row) => g.fillText(MONSTERS[id]?.name || id, 6, row * C + 18));
  VIEWS.forEach((v, col) => g.fillText(v.startsWith('e') ? 'EVO ' + v.slice(2) : 'normal ' + v.slice(2), col * C + 6, H - 8));
  window.__shot = out.toDataURL('image/png'); console.warn(JSON.stringify(window.__info));
}
try { main(); } catch (e) { window.__err = String(e.stack || e); }
