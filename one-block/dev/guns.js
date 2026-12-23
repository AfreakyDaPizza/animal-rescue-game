// dev-only gun preview: ?gun=rifle&view=34|side|left|ads|top|front&anim=1&att=scope4x,suppressor,laser,foregrip,extMag,stock
import * as THREE from 'three';
import { buildGunModel, applyGunEnvironment, GUN_MODEL_IDS, opticAim } from '../src/gunModels.js';
import { buildAttachment, extendMag } from '../src/attachmentModels.js';

const q = new URLSearchParams(location.search);
const id = q.get('gun') || 'rifle';
const view = q.get('view') || '34';
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a2f36);
applyGunEnvironment(renderer);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x302820, 0.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(1, 2, 1.5);
scene.add(sun);
const gun = buildGunModel(id);
scene.add(gun.group);
if (q.get('open') && gun.breakAction) gun.breakAction.rotation.x = +q.get('open');
if (q.get('open') && gun.lever) gun.lever.rotation.x = +q.get('open');
// attachments on their mount points
const atts = (q.get('att') || '').split(',').filter(Boolean);
let attMeshes = 0;
const beams = [];
for (const a of atts) {
  const at = buildAttachment(a);
  attMeshes += at.meshCount;
  if (at.slot === 'mag') { extendMag(gun); continue; }
  const mount = gun.mounts[at.slot];
  if (!mount) { console.warn('no mount', at.slot, 'on', id); continue; }
  mount.add(at.group);
  if (at.beam) beams.push(at.beam);
  if (at.slot === 'optic') gun.aim.copy(opticAim(gun, a));
}
const beamParents = beams.map((bm) => { const p = bm.parent; p.remove(bm); return p; });
const box = new THREE.Box3().setFromObject(gun.group, true);
beams.forEach((bm, i) => { if (q.get('beam') !== '0') beamParents[i].add(bm); });
const c = box.getCenter(new THREE.Vector3());
const sz = box.getSize(new THREE.Vector3()).length();
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.005, 50);
const dirs = { '34': [1, 0.45, 0.9], side: [1, 0.05, 0], left: [-1, 0.25, 0.6], ads: [0, 0, 1], top: [0.3, 1, 0.3], front: [0.6, 0.3, -1], back: [0.5, 0.4, 1] };
const d = new THREE.Vector3(...(dirs[view] || dirs['34'])).normalize();
const zoom = +(q.get('zoom') || 1);
if (view === 'ads') {
  cam.fov = 50;
  cam.position.copy(gun.aim).add(new THREE.Vector3(0, 0, 0.12));
  cam.lookAt(gun.aim.clone().add(new THREE.Vector3(0, 0, -1)));
} else {
  cam.position.copy(c).addScaledVector(d, sz * 1.5 / zoom);
  cam.lookAt(c);
}
cam.updateProjectionMatrix();
let t = 0;
function frame() {
  if (q.get('anim')) {
    t += 0.03;
    const k = Math.sin(t * 3) * 0.5 + 0.5;
    if (gun.slide) gun.slide.position.z = k * 0.03;
    if (gun.cylinder) gun.cylinder.rotation.z = t;
    if (gun.bolt) gun.bolt.rotation.z = k;
  }
  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}
frame();
if (q.get('noinfo')) document.getElementById('info').remove();
else document.getElementById('info').textContent = `${id}  meshes=${gun.meshCount}${atts.length ? ' +att ' + attMeshes : ''}  len=${gun.length.toFixed(3)}  ids=${GUN_MODEL_IDS.join(',')}`;
window.__ready = true;
