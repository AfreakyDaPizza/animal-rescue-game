/* Dev-only armour preview (not in the vite build): renders a grid (tiers across, views down) into window.__shot.
   ?old=1 draws villager armour the pre-v45 way. ?icons=1 renders the armour inventory icons instead. */
import * as THREE from 'three';
import { buildCharacter } from '../src/character.js';
import { buildVillager } from '../src/villager.js';
import { ITEMS } from '../src/data/items.js';

const q = new URLSearchParams(location.search);
const TIERS = q.get('tiers') ? q.get('tiers').split(',') : ['none', 'padded', 'plate', 'gilded', 'glimmer', 'duskforge', 'riot'];
const BIG = !!q.get('big');
const SLOTS = { head: 'Helmet', chest: 'Vest', legs: 'Legs', feet: 'Boots' };
const set = (t) => { const a = {}; if (t !== 'none') for (const [s, n] of Object.entries(SLOTS)) a[s] = { id: t + n }; return a; };

async function icons() {
  const { renderArmourIcons } = await import('../src/armourModels.js');
  const { rawItemIcon } = await import('../src/textures.js');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const T2 = TIERS.filter((t) => t !== 'none'), ids = T2.flatMap((t) => Object.values(SLOTS).map((n) => t + n));
  const map = renderArmourIcons(renderer, ids, ITEMS);
  const C = 96, W = C * 8 + 140, H = C * T2.length + 40;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const x = out.getContext('2d'); x.fillStyle = '#2a2f38'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.font = 'bold 15px sans-serif';
  x.fillText('3D inventory icons', 150, 24); x.fillText('pixel (held / dropped)', 150 + C * 4, 24);
  const load = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = src; });
  for (let r = 0; r < T2.length; r++) {
    x.fillStyle = '#fff'; x.fillText(T2[r], 10, 40 + r * C + C / 2);
    for (let i = 0; i < 4; i++) {
      const id = T2[r] + Object.values(SLOTS)[i];
      const bx = 140 + i * C, by = 40 + r * C;
      x.fillStyle = '#8b8b8b'; x.fillRect(bx + 8, by + 8, C - 16, C - 16); x.fillStyle = '#373737'; x.fillRect(bx + 10, by + 10, C - 20, C - 20);
      if (map[id]) x.drawImage(await load(map[id]), bx + 14, by + 14, C - 28, C - 28);
      const bx2 = 140 + (i + 4) * C;
      x.fillStyle = '#8b8b8b'; x.fillRect(bx2 + 8, by + 8, C - 16, C - 16); x.fillStyle = '#373737'; x.fillRect(bx2 + 10, by + 10, C - 20, C - 20);
      x.imageSmoothingEnabled = false; x.drawImage(await load(rawItemIcon(id)), bx2 + 14, by + 14, C - 28, C - 28); x.imageSmoothingEnabled = true;
    }
  }
  window.__shot = out.toDataURL('image/png');
}
async function perf() {
  const mod = await import('../src/armourModels.js');
  const renderer = new THREE.WebGLRenderer();
  renderer.setSize(400, 300); document.body.appendChild(renderer.domElement);
  const res = {};
  for (const mode of ['none', 'old', 'new', 'none']) {
    const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight('#fff', '#445', 1.5));
    const cam = new THREE.PerspectiveCamera(50, 4 / 3, 0.1, 100); cam.position.set(0, 3, 12); cam.lookAt(0, 1, 0);
    const tiers = ['padded', 'plate', 'gilded', 'glimmer', 'duskforge'];
    for (let i = 0; i < 20; i++) {
      const v = buildVillager(); v.group.position.set((i % 5 - 2) * 1.5, 0, -Math.floor(i / 5) * 1.5); scene.add(v.group);
      const t = tiers[i % 5];
      if (mode === 'new') mod.createArmourRig(mod.villagerRig(v), 'villager').set({ head: t, chest: t, legs: t, feet: t });
      if (mode === 'old') { const box = (w, hh, d, parent, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshLambertMaterial({ color: 0x8899aa })); o.position.y = y; parent.add(o); }; box(0.56, 0.3, 0.56, v.head, 0.12); box(0.56, 0.7, 0.36, v.group, 0.95); box(0.26, 0.35, 0.26, v.armR, -0.15); box(0.26, 0.35, 0.26, v.armL, -0.15); box(0.26, 0.45, 0.26, v.legL, -0.2); box(0.26, 0.45, 0.26, v.legR, -0.2); box(0.27, 0.14, 0.3, v.legL, -0.55); box(0.27, 0.14, 0.3, v.legR, -0.55); }
    }
    renderer.render(scene, cam); renderer.render(scene, cam); renderer.getContext().finish();
    const t0 = performance.now();
    for (let k = 0; k < 10; k++) renderer.render(scene, cam);
    renderer.getContext().finish();
    res[mode + (res[mode] ? '2' : '')] = ((performance.now() - t0) / 10).toFixed(1) + 'ms calls=' + renderer.info.render.calls + ' tris=' + renderer.info.render.triangles;
  }
  window.__shot = 'data:text/plain;base64,' + btoa(JSON.stringify(res));
}
async function main() {
  if (q.get('perf')) return perf();
  if (q.get('icons')) return icons();
  const CW = BIG ? 420 : 230, CH = BIG ? 520 : 300, views = ['pf', 'pb', 'vf', 'vb'];
  const W = CW * TIERS.length, H = CH * views.length + 30;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#6f8fa8');
  scene.add(new THREE.HemisphereLight('#ffffff', '#445566', 1.5));
  const sun = new THREE.DirectionalLight('#fff4dd', 1.8); sun.position.set(3, 5, 6); scene.add(sun);
  const back = new THREE.DirectionalLight('#aac4ff', 0.7); back.position.set(-4, 2, -5); scene.add(back);
  const ground = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 3), new THREE.MeshLambertMaterial({ color: '#5f8a3f' })); ground.position.y = -0.05; scene.add(ground);
  const cam = new THREE.PerspectiveCamera(30, CW / CH, 0.1, 50);
  const mod = q.get('old') ? null : await import('../src/armourModels.js').catch(() => null);
  renderer.setScissorTest(true);
  renderer.setClearColor('#2a2f38'); renderer.clear();
  for (let ti = 0; ti < TIERS.length; ti++) {
    const t = TIERS[ti];
    for (let vi = 0; vi < views.length; vi++) {
      const v = views[vi];
      let g;
      if (v[0] === 'p') {
        const ch = buildCharacter('#d9822b');
        ch.setArmour(set(t));
        if (v === 'pf') ch.update(0.45, 4, 0, false); else ch.update(0, 0);
        g = ch.group;
      } else {
        const vl = buildVillager();
        vl.lantern.visible = false;
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.54), new THREE.MeshLambertMaterial({ color: 0x4a5a8a })); band.position.y = 0.3; band.userData.hat = true; vl.head.add(band);
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.5), new THREE.MeshStandardMaterial({ color: 0x5d6670, metalness: 0.6, roughness: 0.4 })); sh.position.set(-0.12, -0.45, 0.15); vl.armL.add(sh);
        vl.update(v === 'vf' ? 0.25 : 0, { speed: v === 'vf' ? 1 : 0, time: 0 });
        if (t !== 'none') {
          if (mod) mod.createArmourRig(mod.villagerRig(vl), 'villager').set(Object.fromEntries(Object.keys(SLOTS).map((s) => [s, t])));
          else {
            const c = ITEMS[t + 'Helmet'] && (['#a08a5e', '#aab3bd', '#e0b84a', '#7fe6ff', '#9a5a8e', '#2b3650'][TIERS.indexOf(t) - 1]);
            const box = (w, hh, d, parent, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshLambertMaterial({ color: c })); o.position.y = y; parent.add(o); };
            box(0.56, 0.3, 0.56, vl.head, 0.12);
            box(0.56, 0.7, 0.36, vl.group, 0.95); box(0.26, 0.35, 0.26, vl.armR, -0.15); box(0.26, 0.35, 0.26, vl.armL, -0.15);
            box(0.26, 0.45, 0.26, vl.legL, -0.2); box(0.26, 0.45, 0.26, vl.legR, -0.2);
            box(0.27, 0.14, 0.3, vl.legL, -0.55); box(0.27, 0.14, 0.3, vl.legR, -0.55);
          }
        }
        g = vl.group;
      }
      g.rotation.y = v[1] === 'f' ? 0.5 : Math.PI + 0.7;
      scene.add(g);
      if (BIG) { cam.position.set(0, 1.2, 4.2); cam.lookAt(0, 1.0, 0); } else { cam.position.set(0, 1.15, 5.2); cam.lookAt(0, 0.98, 0); }
      const x = ti * CW, y = H - 30 - (vi + 1) * CH;
      renderer.setViewport(x, y, CW, CH); renderer.setScissor(x, y, CW, CH);
      renderer.render(scene, cam);
      scene.remove(g);
    }
  }
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const c2 = out.getContext('2d'); c2.fillStyle = '#2a2f38'; c2.fillRect(0, 0, W, H);
  c2.drawImage(renderer.domElement, 0, 0);
  c2.fillStyle = '#fff'; c2.font = 'bold 18px sans-serif'; c2.textAlign = 'center';
  TIERS.forEach((t, i) => c2.fillText(t === 'none' ? 'no armour' : t, i * CW + CW / 2, 22));
  window.__shot = out.toDataURL('image/png');
}
main().catch((e) => { window.__err = String(e && e.stack || e); });
