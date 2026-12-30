/* Dev-only monster pose sheet (not in the vite build): rows = monsters, columns = shots, into window.__shot.
   ?ids=toonHound,parroted  ?shots=n:f:rest,e:s:walk:0.4,n:face:attack:0.5   (kind n|e : view f|s|b|q|face|top : pose rest|walk|run|attack|sing|alert : time offset)
   ?night=1  ?cell=300  Each shot runs the model's update for 1.2 s of game time in that pose (so smoothed things settle). */
import * as THREE from 'three';
import { buildMonster } from '../src/monsterModels.js';
import { MONSTERS } from '../src/data/monsters.js';
import { evoMult } from '../src/data/balance.js';

const q = new URLSearchParams(location.search);
const IDS = (q.get('ids') || 'toonHound').split(',');
const SHOTS = (q.get('shots') || 'n:f:rest,n:s:rest,n:s:walk,n:s:attack,e:f:rest,e:s:rest').split(',');
const NIGHT = !!q.get('night'), C = +(q.get('cell') || 300);
const POSES = {
  rest: { speed: 0 }, hold: { speed: 0, hold: 0.5 }, walk: { speed: 2 }, run: { speed: 5.5 }, attack: { speed: 0, attackAt: 0.5 }, sing: { speed: 0, sing: 1 }, alert: { speed: 0, alert: true },
};
function main() {
  const W = C * SHOTS.length, H = C * IDS.length + 26;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setScissorTest(true);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  if (NIGHT) { scene.fog = new THREE.Fog(0x0c1020, 30, 90); scene.add(new THREE.HemisphereLight(0x3a4a7a, 0x0a0a14, 0.5)); const d = new THREE.DirectionalLight(0x8fa0ff, 0.35); d.position.set(2, 4, 3); scene.add(d); }
  else { scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4030, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.0); d.position.set(3, 5, 4); scene.add(d); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: NIGHT ? 0x1a2018 : 0x5a7a44 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.02, 600);
  renderer.setScissor(0, 0, W, H); renderer.setViewport(0, 0, W, H); renderer.setClearColor(NIGHT ? 0x0c1020 : 0x8fb0cc); renderer.clear();
  IDS.forEach((id, row) => {
    SHOTS.forEach((sh, col) => {
      const [kind, view, pose = 'rest', toff = '0'] = sh.split(':');
      const m = buildMonster(id, { evo: kind === 'e' ? 1 : 0 });
      const P = POSES[pose] || POSES.rest;
      scene.add(m.group);
      const steps = 75, dt = 0.016;
      for (let i = 0; i < steps; i++) {
        const time = 1.3 + i * dt + +toff;
        const st = { speed: P.speed, attack: P.hold ? P.hold : P.attackAt != null ? (i < steps - 25 ? 0 : P.attackAt * (i - (steps - 25)) / 25) : 0, time, reveal: 1, alert: !!P.alert, lit: 1, lookYaw: 0, lookPitch: 0, sing: P.sing || 0 };
        try { m.update(dt, st); } catch (e) { window.__err = String(e.stack || e); }
      }
      const ES = kind === 'e' ? evoMult(1, id).scale : 1;
      m.group.scale.setScalar(ES); m.group.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m.group), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      let target = c.clone(), r = Math.max(size.y * 0.58, size.x * 0.55, size.z * 0.55, 0.4), dir = new THREE.Vector3(0.35, 0.15, 1);
      if (view === 's') dir.set(1, 0.12, 0.05); if (view === 'b') dir.set(-0.6, 0.45, -1); if (view === 'q') dir.set(-0.9, 0.3, 0.7); if (view === 'top') dir.set(0.3, 1.2, 0.5); if (view === 'fr') dir.set(0, 0.08, 1); if (view === 'up') dir.set(0, 1, 0.02); if (view === 'low') dir.set(0.5, -0.05, 1);
      if (view === 'face' && m.head) { const hb = new THREE.Box3().setFromObject(m.head); target = hb.getCenter(new THREE.Vector3()); r = Math.max(hb.getSize(new THREE.Vector3()).length() * 0.6, 0.15); dir.set(0.4, 0.1, 1); }
      const dist = r / Math.tan(THREE.MathUtils.degToRad(15)) * 1.05;
      cam.position.copy(target).addScaledVector(dir.normalize(), dist); cam.lookAt(target); cam.updateProjectionMatrix();
      const x = col * C, y = (IDS.length - 1 - row) * C;
      renderer.setViewport(x, y, C, C); renderer.setScissor(x, y, C, C);
      renderer.render(scene, cam);
      scene.remove(m.group);
      (window.__sizes ||= {})[id + ':' + sh] = size.toArray().map((v) => +v.toFixed(2));
    });
  });
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d'); g.drawImage(renderer.domElement, 0, 0);
  g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif';
  IDS.forEach((id, row) => g.fillText(MONSTERS[id]?.name || id, 6, row * C + 18));
  SHOTS.forEach((sh, col) => { const [k, v, p = 'rest'] = sh.split(':'); g.fillText(`${k === 'e' ? 'EVO' : 'normal'} ${v} ${p}`, col * C + 6, H - 8); });
  window.__shot = out.toDataURL('image/png'); console.warn(JSON.stringify(window.__sizes));
}
try { main(); } catch (e) { window.__err = String(e.stack || e); }
