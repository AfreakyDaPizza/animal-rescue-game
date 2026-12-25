// 🥽 Small WebXR test page: checks the Quest 2 can enter full 360° VR (immersive-vr).
import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';

const status = document.getElementById('status');
if (!navigator.xr) status.textContent = 'This browser has no WebXR. Open the page in the Quest Browser.';
else navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
  status.textContent = ok ? 'VR is supported here ✔ Press ENTER VR.' : 'This device cannot do immersive VR. Open it on the Quest 2.';
});

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b8ff);
scene.fog = new THREE.Fog(0x87b8ff, 30, 70);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 200);
camera.position.set(0, 1.6, 0);

// The "rig" moves the player; the headset moves the camera inside it.
const rig = new THREE.Group();
rig.add(camera);
scene.add(rig);

scene.add(new THREE.HemisphereLight(0xffffff, 0x446633, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(10, 20, 6);
scene.add(sun);

// Grass ground (blocky checker texture)
function checker(a, b) {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    g.fillStyle = Math.random() < 0.5 ? a : b; g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const grassTex = checker('#4c9a3a', '#58a845'); grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(80, 80);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshLambertMaterial({ map: grassTex }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Blocks all around you (so you can check 360°)
const blockGeo = new THREE.BoxGeometry(1, 1, 1);
const mats = [
  ['#8a5a32', '#7a4e2a'], ['#888', '#777'], ['#c9b26b', '#bba45f'], ['#3f7fd0', '#3772bd'], ['#c0392b', '#a93226'],
].map(([a, b]) => new THREE.MeshLambertMaterial({ map: checker(a, b) }));
const blocks = [];
function addBlock(x, y, z, m) {
  const b = new THREE.Mesh(blockGeo, mats[m % mats.length]);
  b.position.set(x + 0.5, y + 0.5, z + 0.5);
  scene.add(b); blocks.push(b); return b;
}
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2, r = 5 + (i % 3);
  const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r);
  const h = 1 + (i % 4);
  for (let y = 0; y < h; y++) addBlock(x, y, z, i);
}
// Small tower in front, sign on top
for (let y = 0; y < 3; y++) addBlock(-1, y, -4, 1);

// Signs: front / back / left / right — read them by turning your head
function sign(text, color, x, z) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = color; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.75), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  m.position.set(x, 3.2, z); m.lookAt(0, 3.2, 0);
  scene.add(m);
}
sign('VR WORKS! 🎉', '#7f7', 0, -9);
sign('LOOK BEHIND ✔', '#fd6', 0, 9);
sign('LEFT ✔', '#7cf', -9, 0);
sign('RIGHT ✔', '#f9c', 9, 0);

// Controllers: model + laser ray
const factory = new XRControllerModelFactory();
const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
const controllers = [];
for (let i = 0; i < 2; i++) {
  const c = renderer.xr.getController(i);
  const ray = new THREE.Line(rayGeo, new THREE.LineBasicMaterial({ color: 0xffffff }));
  ray.scale.z = 8; c.add(ray);
  c.userData.ray = ray;
  c.addEventListener('connected', (e) => { c.userData.hand = e.data.handedness; c.userData.gamepad = e.data.gamepad; });
  c.addEventListener('disconnected', () => { c.userData.gamepad = null; });
  c.addEventListener('selectstart', () => breakBlock(c));
  c.addEventListener('squeezestart', () => placeBlock(c));
  rig.add(c);
  const grip = renderer.xr.getControllerGrip(i);
  grip.add(factory.createControllerModel(grip));
  rig.add(grip);
  controllers.push(c);
}

// Raycast helpers
const ray = new THREE.Raycaster(); const tmpM = new THREE.Matrix4();
function pick(c) {
  tmpM.identity().extractRotation(c.matrixWorld);
  ray.ray.origin.setFromMatrixPosition(c.matrixWorld);
  ray.ray.direction.set(0, 0, -1).applyMatrix4(tmpM);
  ray.far = 8;
  return ray.intersectObjects([...blocks, ground], false)[0];
}
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)), new THREE.LineBasicMaterial({ color: 0x000000 }));
outline.visible = false; scene.add(outline);

function buzz(c, s = 0.4, ms = 40) { c.userData.gamepad?.hapticActuators?.[0]?.pulse?.(s, ms); }
function breakBlock(c) {
  const hit = pick(c);
  if (!hit || hit.object === ground) return;
  scene.remove(hit.object); blocks.splice(blocks.indexOf(hit.object), 1);
  buzz(c, 0.6, 60);
}
let placeIdx = 0;
function placeBlock(c) {
  const hit = pick(c);
  if (!hit) return;
  const p = hit.point.clone().add(hit.face.normal.clone().transformDirection(hit.object.matrixWorld).multiplyScalar(0.5));
  addBlock(Math.floor(p.x), Math.max(0, Math.floor(p.y)), Math.floor(p.z), placeIdx++);
  buzz(c, 0.3, 30);
}

// Movement: left stick walks where you look, right stick snap-turns 30°
const clock = new THREE.Clock(); const fwd = new THREE.Vector3(); const right = new THREE.Vector3();
let turnReady = true;
function stickOf(c) {
  const ax = c.userData.gamepad?.axes; if (!ax) return [0, 0];
  return ax.length >= 4 ? [ax[2], ax[3]] : [ax[0], ax[1]];
}
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  for (const c of controllers) {
    const [sx, sy] = stickOf(c);
    if (c.userData.hand === 'left' && (Math.abs(sx) > 0.15 || Math.abs(sy) > 0.15)) {
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      right.crossVectors(fwd, THREE.Object3D.DEFAULT_UP);
      rig.position.addScaledVector(fwd, -sy * 3 * dt).addScaledVector(right, sx * 3 * dt);
    }
    if (c.userData.hand === 'right') {
      if (Math.abs(sx) > 0.7 && turnReady) {
        // turn around the head, not the rig centre
        const head = new THREE.Vector3(); camera.getWorldPosition(head);
        rig.position.sub(head).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -Math.sign(sx) * Math.PI / 6).add(head);
        rig.rotation.y -= Math.sign(sx) * Math.PI / 6;
        turnReady = false;
      } else if (Math.abs(sx) < 0.3) turnReady = true;
    }
  }
  // Highlight the block the right hand points at
  const rc = controllers.find((c) => c.userData.hand === 'right');
  const hit = rc && renderer.xr.isPresenting ? pick(rc) : null;
  outline.visible = !!(hit && hit.object !== ground);
  if (outline.visible) outline.position.copy(hit.object.position);
  for (const c of controllers) if (hit && c === rc) c.userData.ray.scale.z = hit.distance; else c.userData.ray.scale.z = 8;

  if (!renderer.xr.isPresenting) camera.rotation.y += dt * 0.15; // slow spin preview on a normal screen
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
