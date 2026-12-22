// Dev-only preview (not in the vite build): ?set=monsters|animals&id=<one>&reveal=0..1&speed=&attack=&t=&red=1
import * as THREE from 'three';
import { buildMonster, buildAnimal, MONSTER_MODEL_IDS, ANIMAL_MODEL_IDS, NEW_MONSTER_IDS } from '../src/monsterModels.js';

const q = new URLSearchParams(location.search);
const set = q.get('set') || 'monsters';
const ids = q.get('id') ? [q.get('id')] : set === 'animals' ? ANIMAL_MODEL_IDS : set === 'new' ? NEW_MONSTER_IDS : MONSTER_MODEL_IDS;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const night = set !== 'animals';
scene.background = new THREE.Color(night ? '#0d1018' : '#8fb8d8');
scene.fog = new THREE.Fog(scene.background, 14, 40);
scene.add(new THREE.HemisphereLight(night ? '#6a7a9a' : '#ffffff', '#202018', night ? 0.9 : 1.6));
const sun = new THREE.DirectionalLight(night ? '#aabbee' : '#fff4dd', night ? 1.6 : 2.2);
sun.position.set(4, 10, 8);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 10, bottom: -5 });
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshLambertMaterial({ color: night ? '#26301f' : '#5f8a3f' }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const gap = q.get('id') ? 0 : set === 'animals' ? 2.0 : set === 'new' ? 3.2 : 2.6;
const items = ids.map((id, i) => {
  const m = set === 'animals' ? buildAnimal(id) : buildMonster(id);
  m.group.position.x = (i - (ids.length - 1) / 2) * gap;
  if (q.get('ry')) m.group.rotation.y = +q.get('ry');
  if (id === 'hanger') { const beam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 1.4), new THREE.MeshLambertMaterial({ color: '#4a4f5a' })); beam.position.set(m.group.position.x, m.height + 0.15, 0); scene.add(beam); }
  if (q.get('frozen')) m.setFrozen?.(true);
  if (q.get('red')) m.setEyeColor?.('#ff2020');
  scene.add(m.group);
  let n = 0;
  m.group.traverse((o) => { if (o.isMesh) n++; });
  return { id, m, n };
});
document.getElementById('info').textContent = items.map((x) => `${x.id}:${x.n}`).join('  ');
window.__counts = Object.fromEntries(items.map((x) => [x.id, x.n]));

const camera = new THREE.PerspectiveCamera(q.get('id') ? 40 : 45, innerWidth / innerHeight, 0.1, 100);
const H = Math.max(2.4, ...items.map((x) => x.m.height));
if (q.get('id')) camera.position.set(H * 0.9, H * 0.65, H * 1.6);
else if (set === 'new') camera.position.set(0, 3.6, 17.5);
else camera.position.set(0, set === 'animals' ? 2 : 3, set === 'animals' ? 7.5 : 15);
camera.lookAt(0, H * 0.5, 0);

const s = { speed: +(q.get('speed') || 0), attack: +(q.get('attack') || 0), reveal: +(q.get('reveal') || 0), alert: !!q.get('alert'), time: +(q.get('t') || 1) };
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!q.get('freeze')) s.time += dt;
  items.forEach((x) => x.m.update(dt, s));
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
