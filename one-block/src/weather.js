// 🌨️ v14 weather: gentle snowfall around you in snowy / icy biomes (Wild World) and drifting ash in the Cinderdeep.
// createWeather(scene) → { update(dt, camPos, kind) }  kind = 'snow' | 'ash' | null
import * as THREE from 'three';

const N = 1400, BOX = 34, HGT = 22;
function flakeTex() {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
  return new THREE.CanvasTexture(c);
}
export function createWeather(scene) {
  const pos = new Float64Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * BOX; pos[i * 3 + 1] = Math.random() * HGT; pos[i * 3 + 2] = (Math.random() - 0.5) * BOX; seed[i] = Math.random() * 6.28; }
  const geo = new THREE.BufferGeometry();
  const rel = new Float32Array(N * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(rel, 3));
  const mat = new THREE.PointsMaterial({ size: 0.16, map: flakeTex(), transparent: true, depthWrite: false, opacity: 0, color: '#ffffff' });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.visible = false;
  scene.add(pts);
  let t = 0, kindNow = null;
  return {
    get kind() { return kindNow; },
    update(dt, cam, kind) {
      t += dt;
      const want = kind ? (kind === 'ash' ? 0.55 : 0.9) : 0;
      if (kind) { kindNow = kind; mat.color.set(kind === 'ash' ? '#6a5a55' : '#ffffff'); mat.size = kind === 'ash' ? 0.12 : 0.16; }
      mat.opacity += (want - mat.opacity) * Math.min(1, dt * 1.5);
      pts.visible = mat.opacity > 0.02;
      if (!pts.visible) return;
      const fall = kindNow === 'ash' ? 0.7 : 1.8;
      // flakes live in a box that follows the camera; they wrap around its edges
      for (let i = 0; i < N; i++) {
        let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        y -= fall * dt * (0.7 + (seed[i] % 1) * 0.6);
        x += Math.sin(t * 0.8 + seed[i]) * dt * 0.5; z += Math.cos(t * 0.6 + seed[i] * 1.3) * dt * 0.4;
        if (kindNow === 'ash') y += Math.sin(t * 0.5 + seed[i]) * dt * 0.6;
        // keep relative to the camera
        const rx = ((x - cam.x) % BOX + BOX * 1.5) % BOX - BOX / 2, rz = ((z - cam.z) % BOX + BOX * 1.5) % BOX - BOX / 2;
        let ry = y - cam.y; if (ry < -HGT / 2) ry += HGT; if (ry > HGT / 2) ry -= HGT;
        pos[i * 3] = cam.x + rx; pos[i * 3 + 1] = cam.y + ry; pos[i * 3 + 2] = cam.z + rz;
      }
      // v19: the points are stored relative to the camera (small numbers for the GPU)
      pts.position.set(cam.x, cam.y, cam.z);
      for (let i = 0; i < N * 3; i += 3) { rel[i] = pos[i] - cam.x; rel[i + 1] = pos[i + 1] - cam.y; rel[i + 2] = pos[i + 2] - cam.z; }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
