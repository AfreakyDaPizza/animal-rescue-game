// 🥚 v40 Spawn Egg icons (kid, Issue #41: "make the spawn eggs so we can tell which is which by redesigning it").
// Every egg now shows a little picture of WHAT hatches out of it, rendered from the real 3D model and standing in
// front of a spotted egg in that creature's colours. Pictures are made lazily (2 per frame, only when an egg icon is
// shown) and cached. Until a picture is ready the old plain egg is shown; when it is ready, any <img> on screen that
// still shows the plain egg is swapped to the new one.
// API: createEggIcons(renderer) → { tick() — call every frame }
import * as THREE from 'three';
import { ITEMS } from './data/items.js';
import { buildMonster, buildAnimal } from './monsterModels.js';
import { buildVillager } from './villager.js';
import { buildAxolotl } from './axolotl.js';
import { V14_ANIMAL_BUILDERS } from './v14Models.js';
import { setEggPortraits, rawItemIcon } from './textures.js';

const S = 64; // icon size (px)
const R = 128; // render size (drawn down to S for smooth edges)

function buildFor(it) {
  const id = it.spawnEgg;
  if (it.animal) {
    if (id === 'axolotl') return buildAxolotl('pink');
    if (id === 'villager') return buildVillager('farmer');
    if (V14_ANIMAL_BUILDERS[id]) return V14_ANIMAL_BUILDERS[id]();
    return buildAnimal(id);
  }
  return buildMonster(id, it.evoEgg ? { evo: 1 } : {}); /* 🧬 v52: EVO eggs show the EVO form */
}

export function createEggIcons(renderer) {
  const cache = {}; // item id → dataURL ('' = failed, keep the plain egg)
  const queue = [];
  let rt = null, scn = null, cam = null, buf = null;
  function setup() {
    rt = new THREE.WebGLRenderTarget(R, R, { colorSpace: THREE.SRGBColorSpace });
    scn = new THREE.Scene();
    scn.add(new THREE.HemisphereLight(0xffffff, 0x3a3448, 1.7));
    const d = new THREE.DirectionalLight(0xffffff, 2.3); d.position.set(2, 3, 4); scn.add(d);
    const r = new THREE.DirectionalLight(0xbfa8ff, 1.0); r.position.set(-3, 1.5, -2); scn.add(r);
    cam = new THREE.PerspectiveCamera(30, 1, 0.05, 400);
    buf = new Uint8Array(R * R * 4);
  }
  // the creature, cut out on a transparent canvas (R × R)
  function renderModel(it) {
    if (!rt) setup();
    const m = buildFor(it);
    try { m.update?.(0.016, { speed: 0, attack: 0, time: 1.3, reveal: 1, alert: true, lit: 1 }); } catch { /* some poses need more state */ }
    const g = m.group;
    g.rotation.y = 0.6; g.position.set(0, 0, 0);
    g.updateMatrixWorld(true);
    scn.add(g);
    const box = new THREE.Box3().setFromObject(g);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const rad = Math.max(size.y * 0.52, size.x * 0.55, size.z * 0.42, 0.25);
    const dist = rad / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.02;
    cam.position.set(c.x + dist * 0.2, c.y + size.y * 0.1, c.z + dist);
    cam.lookAt(c.x, c.y, c.z);
    cam.far = dist * 4 + 50; cam.updateProjectionMatrix();
    const xr = renderer.xr.enabled, prevT = renderer.getRenderTarget(), prevA = renderer.getClearAlpha(), prevC = renderer.getClearColor(new THREE.Color());
    renderer.xr.enabled = false;
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scn, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, R, R, buf);
    renderer.setRenderTarget(prevT);
    renderer.setClearColor(prevC, prevA);
    renderer.xr.enabled = xr;
    scn.remove(g);
    const cv = document.createElement('canvas'); cv.width = cv.height = R;
    const x = cv.getContext('2d'), img = x.createImageData(R, R);
    for (let y = 0; y < R; y++) img.data.set(buf.subarray((R - 1 - y) * R * 4, (R - y) * R * 4), y * R * 4);
    x.putImageData(img, 0, 0);
    return cv;
  }
  // spotted egg behind + the creature in front with a dark outline so it reads on any colour
  function compose(id) {
    const it = ITEMS[id];
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const x = cv.getContext('2d');
    const col = it.color || '#ccc', col2 = it.color2 || '#333';
    // 🧬 v52 EVO egg: a soft red-purple glow ring behind the egg
    if (it.evoEgg) {
      const rg = x.createRadialGradient(S * 0.5, S * 0.54, S * 0.3, S * 0.5, S * 0.54, S * 0.5);
      rg.addColorStop(0, 'rgba(255,40,110,0)'); rg.addColorStop(0.55, 'rgba(255,40,110,0.85)'); rg.addColorStop(0.8, 'rgba(160,60,255,0.55)'); rg.addColorStop(1, 'rgba(160,60,255,0)');
      x.fillStyle = rg; x.fillRect(0, 0, S, S);
    }
    // egg
    x.save();
    x.beginPath(); x.ellipse(S * 0.5, S * 0.54, S * 0.36, S * 0.44, 0, 0, Math.PI * 2); x.closePath();
    const gr = x.createRadialGradient(S * 0.38, S * 0.36, 2, S * 0.5, S * 0.55, S * 0.5);
    gr.addColorStop(0, new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.35).getStyle());
    gr.addColorStop(1, new THREE.Color(col).multiplyScalar(0.7).getStyle());
    x.fillStyle = gr; x.fill();
    x.clip();
    let seed = 0; for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    x.fillStyle = col2;
    for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(S * (0.2 + rnd() * 0.6), S * (0.15 + rnd() * 0.75), S * (0.04 + rnd() * 0.05), 0, Math.PI * 2); x.fill(); }
    x.restore();
    x.lineWidth = 2.5; x.strokeStyle = new THREE.Color(col2).multiplyScalar(0.6).getStyle();
    x.beginPath(); x.ellipse(S * 0.5, S * 0.54, S * 0.36, S * 0.44, 0, 0, Math.PI * 2); x.stroke();
    // creature
    const mdl = renderModel(it);
    const sil = document.createElement('canvas'); sil.width = sil.height = R;
    const sx = sil.getContext('2d');
    sx.drawImage(mdl, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#0b0910'; sx.fillRect(0, 0, R, R);
    const pad = 3, w = S - pad * 2;
    x.imageSmoothingEnabled = true;
    for (const [dx, dy] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5], [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) x.drawImage(sil, pad + dx, pad + dy + 2, w, w);
    x.drawImage(mdl, pad, pad + 2, w, w);
    if (it.evoEgg) { /* a little "EVO" tag in the corner */
      x.fillStyle = '#ff2a5a'; x.strokeStyle = '#1a0610'; x.lineWidth = 2;
      x.beginPath(); x.roundRect ? x.roundRect(S - 27, 1, 26, 13, 4) : x.rect(S - 27, 1, 26, 13); x.fill(); x.stroke();
      x.fillStyle = '#fff'; x.font = 'bold 10px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('EVO', S - 14, 8);
    }
    return cv.toDataURL('image/png');
  }
  setEggPortraits((id) => {
    if (id in cache) return cache[id] || null;
    if (!queue.includes(id)) queue.push(id);
    return null;
  });
  return {
    tick() {
      for (let n = 0; n < 2 && queue.length; n++) {
        const id = queue.shift();
        try { cache[id] = compose(id); } catch (e) { console.warn('egg icon failed', id, e); cache[id] = ''; }
        if (!cache[id]) continue;
        const old = rawItemIcon(id);
        for (const im of document.querySelectorAll('img')) if (im.getAttribute('src') === old) im.setAttribute('src', cache[id]);
      }
    },
  };
}
