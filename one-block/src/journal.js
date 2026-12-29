// 📓 v27 B Monster Journal (kid, Issue #41): a book on a lectern in the Hub (walk up + E, or the 📓 button in the Hub menu).
// Lists every monster: a picture rendered from its real 3D model (cached), name, what it does, a tip, where / when it
// appears, and how many times you have SEEN and DEFEATED it. Monsters you have never seen are "???" with a dark
// silhouette. Counts are for ALL worlds together (localStorage 'one-block-journal').
// API: createJournal({ renderer, world, scene }) →
//   { seenTick(dt, ctx), kill(id), markSeen(id), buildPanel(root, data), buildLectern(world, scene) → { pos, dispose },
//     tick() (renders a couple of pictures per frame — call every frame), stats(), thumb(id, dark) }
import * as THREE from 'three';
import { MONSTERS } from './data/monsters.js';
import { JOURNAL_TIPS, JOURNAL_TABS, journalTab, journalWhere } from './data/journal.js';
import { killLevel, nextLevelKills, levelMult, monsterLevel, typeLevel, canEvolve, evoMult, EVO, MONSTER_LEVEL_CAP, MONSTER_LEVEL_HARD_START, MONSTER_LEVEL_BLOOD } from './data/balance.js'; // 📈 v28 (v40: up to Lv 100 · 🧬 v46: Hard to Lv 260 + evolution)
import { buildMonster } from './monsterModels.js';
import { textSprite, galleryIds, GALLERY_KEY, GALLERY_CAGE_NAMES } from './hub.js';
import { audio } from './audio.js';

const KEY = 'one-block-journal';
// 📈 v28: its level from how many you have beaten (Easy stops at a lower level)
// 🧬 v46: Easy stops at Lv 100, Hard keeps going (earned + 9, up to Lv 260); over Lv 150 in Hard it can EVOLVE
function levelLine(kills, evo = 0) {
  const lv = killLevel(kills), next = nextLevelKills(lv), easy = monsterLevel(kills, 'easy'), hard = typeLevel(kills), M = levelMult(easy);
  const up = easy > 1 ? ` (+${Math.round((M.dmg - 1) * 100)}% damage, +${Math.round((M.hp - 1) * 100)}% health)` : '';
  const need = EVO.needLevel[evo];
  const evoTxt = evo >= EVO.max ? `🧬 EVO ${evo}: fully evolved (for now!)` : `🧬 Evolve: reach Lv ${need} in a Hard world (now Lv ${hard})`;
  return `<p class="jcount">📈 Easy: Lv ${easy}${easy >= MONSTER_LEVEL_CAP.easy ? ' (max)' : ''}${up}</p><p class="jcount">🔥 Hard: Lv ${hard}${hard >= MONSTER_LEVEL_CAP.hard ? ' (max)' : ''} (starts at Lv ${MONSTER_LEVEL_HARD_START})${next ? ` · next level at ${next} defeated` : ''}</p><p class="jcount">🩸 Blood Moon: every monster is Lv ${MONSTER_LEVEL_BLOOD}${evo ? ' (evolved ones stay evolved)' : ''}</p><p class="jevo">${evoTxt}</p>`;
}
export const JOURNAL_SPOT = [-13, 1, 3]; // the lectern in the Hub (v31: at the Monster Gallery entrance)
const TS = 160; // picture size (px)

export function createJournal({ renderer }) {
  let data = { seen: {}, kills: {}, evo: {} }; /* 🧬 v46: evo[id] = which evolution that type is (all worlds) */
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.seen) data = { seen: v.seen || {}, kills: v.kills || {}, evo: v.evo || {} }; } catch { /* fresh */ }
  let saveT = 0;
  const save = () => { saveT = 1.5; };
  const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage full / private */ } };
  addEventListener('beforeunload', () => { if (saveT > 0) flush(); });

  const J = {};
  J.data = data;
  J.flush = flush;
  // 🧬 v46 evolution (saved straight away)
  J.canEvolve = (id) => !!MONSTERS[id] && data.seen[id] > 0 && canEvolve(data.kills[id] || 0, data.evo[id] || 0);
  J.setEvo = (id, n) => { if (!MONSTERS[id]) return; if (n > 0) data.evo[id] = Math.min(n, EVO.max); else delete data.evo[id]; flush(); J.onChange?.(); };
  J.markSeen = (id) => { if (!MONSTERS[id]) return; data.seen[id] = (data.seen[id] || 0) + 1; save(); J.onChange?.(); };
  J.kill = (m) => {
    const id = typeof m === 'string' ? m : m?.id;
    if (!MONSTERS[id]) return;
    if (typeof m === 'object' && !m.jSeen) { m.jSeen = true; data.seen[id] = (data.seen[id] || 0) + 1; }
    data.kills[id] = (data.kills[id] || 0) + 1;
    save();
  };
  J.stats = () => ({ seen: Object.keys(MONSTERS).filter((k) => data.seen[k] > 0).length, total: Object.keys(MONSTERS).length, kills: Object.values(data.kills).reduce((a, b) => a + b, 0) });
  // 👁 a monster counts as SEEN the first time it is on your screen with nothing in the way (once per monster)
  let seenT = 0;
  const tmp = new THREE.Vector3();
  J.seenTick = (dt, { list, eye, dir, world, height }) => {
    if (saveT > 0) { saveT -= dt; if (saveT <= 0) flush(); }
    seenT -= dt;
    if (seenT > 0) return;
    seenT = 0.25;
    for (const m of list) {
      if (!m.alive || m.jSeen || !m.model?.group?.visible || m.buried) continue;
      const c = tmp.copy(m.pos); c.y += (height ? height(m) : 2) * 0.6;
      const d = c.distanceTo(eye);
      if (d > 48) continue;
      if (c.clone().sub(eye).normalize().dot(dir) < 0.55 && d > 3) continue;
      if (!world.clearLine(eye.clone(), c.clone())) continue;
      m.jSeen = true;
      const first = !(data.seen[m.id] > 0);
      data.seen[m.id] = (data.seen[m.id] || 0) + 1;
      save();
      if (first) J.onNew?.(m.id);
    }
  };

  // ---------- 🖼️ pictures from the real 3D models (one at a time, cached) ----------
  const cache = {}; // key → dataURL
  const queue = [];
  const waiting = {}; // key → [img elements]
  let rt = null, scn = null, cam = null, dark = null;
  function setup() {
    rt = new THREE.WebGLRenderTarget(TS, TS, { colorSpace: THREE.SRGBColorSpace });
    scn = new THREE.Scene();
    scn.add(new THREE.HemisphereLight(0xdcd6ff, 0x2a2238, 1.5));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 3, 4); scn.add(d);
    const r = new THREE.DirectionalLight(0x9f7aff, 1.2); r.position.set(-3, 1.5, -2); scn.add(r);
    cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
    dark = new THREE.MeshBasicMaterial({ color: 0x050409 });
  }
  function render(id, silhouette, evo = 0) {
    if (!rt) setup();
    const m = buildMonster(id, { evo });
    try { m.update?.(0.016, { speed: 0, attack: 0, time: 1.3, reveal: 1, alert: true, lit: 1 }); } catch { /* some poses need more state */ }
    const g = m.group;
    g.rotation.y = 0.55;
    g.position.set(0, 0, 0);
    g.updateMatrixWorld(true);
    scn.add(g);
    const box = new THREE.Box3().setFromObject(g);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const r = Math.max(size.y * 0.55, size.x * 0.55, size.z * 0.45, 0.4);
    const dist = r / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.08;
    cam.position.set(c.x + dist * 0.18, c.y + size.y * 0.08, c.z + dist);
    cam.lookAt(c.x, c.y, c.z);
    cam.updateProjectionMatrix();
    scn.overrideMaterial = silhouette ? dark : null;
    const xr = renderer.xr.enabled, prevT = renderer.getRenderTarget(), prevClear = renderer.getClearAlpha(), prevCol = renderer.getClearColor(new THREE.Color());
    renderer.xr.enabled = false; // 🥽 the picture is a normal camera even inside VR
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scn, cam);
    const buf = new Uint8Array(TS * TS * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, TS, TS, buf);
    renderer.setRenderTarget(prevT);
    renderer.setClearColor(prevCol, prevClear);
    renderer.xr.enabled = xr;
    scn.remove(g);
    scn.overrideMaterial = null;
    // draw onto a canvas with a soft background (purple glow for seen, a misty grey for unknown)
    const cv = document.createElement('canvas'); cv.width = cv.height = TS;
    const x = cv.getContext('2d');
    const bg = x.createRadialGradient(TS / 2, TS * 0.55, 8, TS / 2, TS / 2, TS * 0.7);
    if (silhouette) { bg.addColorStop(0, '#6c6a78'); bg.addColorStop(1, '#25232e'); } else { bg.addColorStop(0, '#4a3a78'); bg.addColorStop(1, '#120d20'); }
    x.fillStyle = bg; x.fillRect(0, 0, TS, TS);
    const tmpC = document.createElement('canvas'); tmpC.width = tmpC.height = TS;
    const t2 = tmpC.getContext('2d'), img = t2.createImageData(TS, TS);
    for (let y = 0; y < TS; y++) img.data.set(buf.subarray((TS - 1 - y) * TS * 4, (TS - y) * TS * 4), y * TS * 4);
    t2.putImageData(img, 0, 0);
    x.drawImage(tmpC, 0, 0);
    if (silhouette) { x.fillStyle = 'rgba(255,255,255,0.85)'; x.font = '700 34px Fredoka, Trebuchet MS, sans-serif'; x.textAlign = 'center'; x.fillText('?', TS - 22, 36); }
    return cv.toDataURL('image/png');
  }
  // returns a cached picture, or null + queues it (img gets its src when ready)
  J.thumb = (id, silhouette, img) => {
    const evo = silhouette ? 0 : data.evo[id] || 0;
    const k = id + (silhouette ? ':dark' : evo ? ':evo' + evo : '');
    if (cache[k]) { if (img) img.src = cache[k]; return cache[k]; }
    if (img) (waiting[k] ||= []).push(img);
    if (!queue.includes(k)) queue.push(k);
    return null;
  };
  // call every frame: renders up to 2 pictures (so opening the journal never freezes the game)
  J.tick = () => {
    try { v3Frame(); } catch (e) { console.warn('journal 3D view failed', e); v3Drop(); }
    for (let n = 0; n < 2 && queue.length; n++) {
      const k = queue.shift();
      const [id, d] = k.split(':');
      try { cache[k] = render(id, d === 'dark', d && d.startsWith('evo') ? +d.slice(3) : 0); } catch (e) { console.warn('journal picture failed', id, e); cache[k] = ''; }
      for (const img of waiting[k] || []) if (img.isConnected && cache[k]) { img.src = cache[k]; J.onPicture?.(); }
      delete waiting[k];
    }
  };
  J.busy = () => queue.length > 0;

  // ---------- 🧊 v39 live 3D view (kid: "i can see them 3d in the journal") ----------
  // The picked monster stands on a turntable and turns slowly; drag it to spin it round. It plays its moves now and
  // then (the gigantic ones reach down and grab). Rendered with the game's renderer into a small target, copied to a canvas.
  const V3 = { S: 288, id: null, canvas: null, ctx: null, holder: null, model: null, scn: null, cam: null, rt: null, buf: null, img: null, yaw: 0.55, drag: null, t: 0, last: 0 };
  function v3Setup() {
    V3.rt = new THREE.WebGLRenderTarget(V3.S, V3.S, { colorSpace: THREE.SRGBColorSpace });
    V3.scn = new THREE.Scene();
    V3.scn.add(new THREE.HemisphereLight(0xdcd6ff, 0x2a2238, 1.5));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 3, 4); V3.scn.add(d);
    const r = new THREE.DirectionalLight(0x9f7aff, 1.2); r.position.set(-3, 1.5, -2); V3.scn.add(r);
    V3.cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
    V3.buf = new Uint8Array(V3.S * V3.S * 4);
    V3.img = new ImageData(V3.S, V3.S);
  }
  function v3Drop() { if (V3.holder) V3.scn.remove(V3.holder); if (V3.disc) { V3.disc.geometry.dispose(); V3.disc.material.dispose(); V3.disc = null; } V3.holder = V3.model = null; V3.id = null; V3.canvas = null; }
  function v3Show(id, canvas, evo = 0, anim = false) {
    if (!V3.rt) v3Setup();
    v3Drop();
    const m = buildMonster(id, { evo });
    try { m.update?.(0.016, { speed: 0, attack: 0, time: 1.3, reveal: 1, alert: true, lit: 1 }); } catch { /* some poses need more state */ }
    const holder = new THREE.Group(), g = m.group;
    holder.add(g); g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    g.position.set(-c.x, 0, -c.z); // turn round its middle
    const r = Math.max(size.y * 0.58, size.x * 0.62, size.z * 0.62, 0.4);
    const dist = r / Math.tan(THREE.MathUtils.degToRad(V3.cam.fov / 2)) * 1.12;
    V3.cam.position.set(0, c.y + size.y * 0.1, dist); V3.cam.lookAt(0, c.y, 0); V3.cam.updateProjectionMatrix();
    // a dark stone turntable under its feet
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(size.x, size.z) * 0.62, Math.max(size.x, size.z) * 0.66, size.y * 0.025, 28), new THREE.MeshLambertMaterial({ color: 0x2a2438, emissive: 0x120c20 }));
    disc.position.y = -size.y * 0.0125; holder.add(disc);
    V3.scn.add(holder);
    Object.assign(V3, { id, canvas, ctx: canvas.getContext('2d'), holder, disc, model: m, t: 0, last: performance.now(), evoAnim: anim ? 0 : -1, evoGrow: evoMult(evo, id).scale });
    if (anim) { m.evo?.setReveal(0); holder.scale.setScalar(1 / V3.evoGrow); disc.scale.setScalar(V3.evoGrow); }
    canvas.onpointerdown = (e) => { V3.drag = e.clientX; canvas.setPointerCapture?.(e.pointerId); e.preventDefault(); };
    canvas.onpointermove = (e) => { if (V3.drag == null) return; V3.yaw += (e.clientX - V3.drag) * 0.012; V3.drag = e.clientX; };
    canvas.onpointerup = canvas.onpointercancel = () => { V3.drag = null; };
  }
  function v3Frame() {
    if (!V3.canvas) return;
    if (!V3.canvas.isConnected) { v3Drop(); return; }
    const now = performance.now(), dt = Math.min(0.05, (now - V3.last) / 1000); V3.last = now;
    V3.t += dt;
    if (V3.drag == null) V3.yaw += dt * (V3.evoAnim >= 0 ? 1.4 : 0.45);
    V3.holder.rotation.y = V3.yaw;
    evoFrame(dt);
    // a little show: the gigantic ones reach down and grab, the rest attack, every 7 s
    const M = MONSTERS[V3.id], k = V3.t % 7, st = { speed: 0, attack: 0, time: V3.t, reveal: 1, alert: true, lit: 1, lookYaw: 0, lookPitch: 0, gReach: 0, gHold: 0 };
    if (M.gigantic) { if (k > 4 && k < 5) st.gReach = k - 4; else if (k >= 5 && k < 6.2) st.gHold = (k - 5) / 1.2; }
    else if (k > 5 && k < 5.8) st.attack = (k - 5) / 0.8;
    if (V3.model.head) V3.model.head.rotation.set(0, 0, 0);
    try { V3.model.update?.(dt, st); } catch { /* ignore */ }
    const S = V3.S, xr = renderer.xr.enabled, prevT = renderer.getRenderTarget(), prevClear = renderer.getClearAlpha(), prevCol = renderer.getClearColor(new THREE.Color());
    renderer.xr.enabled = false;
    renderer.setRenderTarget(V3.rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(V3.scn, V3.cam);
    renderer.readRenderTargetPixels(V3.rt, 0, 0, S, S, V3.buf);
    renderer.setRenderTarget(prevT); renderer.setClearColor(prevCol, prevClear); renderer.xr.enabled = xr;
    for (let y = 0; y < S; y++) V3.img.data.set(V3.buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
    V3.ctx.putImageData(V3.img, 0, 0);
  }
  J.view3d = () => ({ id: V3.id, on: !!V3.canvas, evo: V3.model?.evo?.level || 0, anim: V3.evoAnim }); // (tests)
  // 🧬 v46 the evolve show (about 3.2 s, no flashing): a soft purple-red glow builds up behind it, it grows to its EVO size,
  // the horns / eyes / teeth / claws grow out of its body, then the glow fades and it gives a little attack
  function evoFrame(dt) {
    if (V3.evoAnim < 0 || !V3.model) return;
    const T = (V3.evoAnim += dt), ease = (x) => x * x * (3 - 2 * x), cl = (x) => Math.max(0, Math.min(1, x));
    const grow = ease(cl((T - 0.6) / 1.6)), parts = ease(cl((T - 1.0) / 1.6)), glow = Math.sin(cl(T / 3.2) * Math.PI);
    const g0 = 1 / V3.evoGrow; V3.holder.scale.setScalar(g0 + (1 - g0) * grow); V3.disc.scale.setScalar(1 / V3.holder.scale.x);
    V3.model.evo?.setReveal(parts, glow);
    V3.disc.material.emissive.setRGB(0.07 + glow * 0.45, 0.05 + glow * 0.05, 0.12 + glow * 0.3);
    if (V3.canvas) V3.canvas.style.boxShadow = glow > 0.02 ? `0 0 ${Math.round(28 * glow)}px rgba(224,40,120,${(0.75 * glow).toFixed(2)})` : '';
    if (T > 3.4) { V3.evoAnim = -1; V3.model.evo?.setReveal(1, 0); V3.holder.scale.setScalar(1); V3.disc.scale.setScalar(1); if (V3.canvas) V3.canvas.style.boxShadow = ''; V3.t = 4.9; }
  }

  // ---------- 📓 the panel ----------
  const css = document.createElement('style');
  css.textContent = `
.journal{width:min(1000px,94vw);display:flex;flex-direction:column;gap:8px}
.journal h2{margin:2px 0}
.jtabs{display:flex;gap:6px;flex-wrap:wrap}
.jwrap{display:grid;grid-template-columns:1fr 300px;gap:12px;align-items:start}
.jgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;max-height:min(66vh,640px);overflow:auto;padding:2px 4px 2px 2px}
.jcard{all:unset;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;border-radius:12px;background:rgba(255,255,255,.05);border:2px solid rgba(255,255,255,.08);text-align:center;font:600 12px Fredoka,Trebuchet MS,sans-serif;color:#eee}
.jcard img{width:84px;height:84px;border-radius:10px;background:#1a1426;image-rendering:auto}
.jcard small{color:#b9b0d6;font-weight:400}
.jcard.unseen{color:#8a8698}.jcard.sel{border-color:#ffd54a;box-shadow:0 0 12px rgba(255,213,74,.35)}
.jcard:hover{background:rgba(255,255,255,.1)}
.jdetail{background:rgba(255,255,255,.05);border-radius:14px;padding:12px;border:2px solid rgba(255,255,255,.08);position:sticky;top:0}
.jdetail img{width:100%;max-width:276px;aspect-ratio:1;border-radius:12px;display:block;margin:0 auto 6px;background:#1a1426}
.jdetail canvas.j3d{width:100%;max-width:276px;aspect-ratio:1;border-radius:12px;display:block;margin:0 auto 2px;background:radial-gradient(circle at 50% 58%,#4a3a78,#120d20 72%);cursor:grab;touch-action:none}
.jdetail .j3dhint{text-align:center;font-size:11px;color:#b9b0d6;margin:0 0 4px}
.jdetail h3{margin:4px 0}.jdetail p{margin:5px 0;font-size:13px;line-height:1.35}
.jdetail .jtip{color:#ffe08a}.jdetail .jwhere{color:#9fd8ff}.jdetail .jcount{color:#d0c0ff;font-weight:700}
.jgalb{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.jgalb .btn{display:flex;flex-direction:column;align-items:center;line-height:1.15;padding:4px}.jgalb .btn small{font-size:10px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.jgalb .btn.on{outline:2px solid #c9a6ff}
.jevo{color:#ff9ad0;font-weight:700;margin:5px 0;font-size:13px}.jevobtn{display:block;width:100%;margin:6px 0;padding:8px;border-radius:12px;border:0;cursor:pointer;font:700 15px Fredoka,Trebuchet MS,sans-serif;color:#fff;background:linear-gradient(90deg,#8a2ad8,#e0284a);box-shadow:0 0 14px rgba(224,40,120,.45)}.jevobtn:hover{filter:brightness(1.12)}
.jtag.evo{background:linear-gradient(90deg,#8a2ad8,#e0284a);color:#fff}.jcard .jevoT{color:#ff9ad0;font-weight:700}
.jtag{display:inline-block;font-size:11px;padding:1px 7px;border-radius:999px;background:#ffffff1a;margin-left:4px;vertical-align:middle}
@media (max-width:720px){.jwrap{grid-template-columns:1fr}.jdetail{position:static}}`;
  document.head.appendChild(css);
  const TAB_NAME = { horror: 'Horror', mobs: 'Mob', bosses: 'Boss', cinder: 'Cinderdeep', giants: 'Gigantic', cartoons: 'Cartoon' };
  let curTab = 'all', curId = null;
  J.buildPanel = (root, opts = {}) => {
    if (opts.tab) curTab = opts.tab;
    const ids = Object.keys(MONSTERS).filter((id) => curTab === 'all' || journalTab(id) === curTab);
    if (!curId || !ids.includes(curId)) curId = ids.find((id) => data.seen[id] > 0) || ids[0];
    const st = J.stats();
    root.innerHTML = `<div class="journal"><h2>📓 Monster Journal</h2><p class="mute">Seen <b>${st.seen} / ${st.total}</b> monsters · Defeated <b>${st.kills}</b> in all your worlds. Monsters you have not seen yet are <b>???</b></p>
      <div class="jtabs">${JOURNAL_TABS.map(([k, l]) => `<button class="tab ${k === curTab ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
      <div class="jwrap"><div class="jgrid"></div><div class="jdetail"></div></div></div>`;
    root.querySelectorAll('.jtabs .tab').forEach((b) => (b.onclick = () => { audio.play('ui'); curTab = b.dataset.t; curId = null; J.buildPanel(root); }));
    const grid = root.querySelector('.jgrid'), det = root.querySelector('.jdetail');
    const cardHTML = (id) => { const known = data.seen[id] > 0, k = data.kills[id] || 0, lv = monsterLevel(k, 'easy'), hv = typeLevel(k), evo = data.evo[id] || 0; return `<img alt=""><span>${known ? MONSTERS[id].name : '???'}</span><small>👁 ${data.seen[id] || 0} · 💀 ${k}${known && lv > 1 ? ` · Lv ${lv}${hv > MONSTER_LEVEL_CAP.easy ? ` · 🔥${hv}` : ''}` : ''}${known && evo ? ` · <b class="jevoT">🧬 EVO ${evo}</b>` : ''}</small>`; };
    const refreshCard = (id) => { const b = grid.querySelector(`.jcard[data-id="${id}"]`); if (!b) return; b.innerHTML = cardHTML(id); J.thumb(id, !(data.seen[id] > 0), b.querySelector('img')); };
    const showDetail = (animEvo) => {
      const id = curId, M = MONSTERS[id], known = data.seen[id] > 0, evo = data.evo[id] || 0;
      det.innerHTML = `<img alt="">${known ? `<canvas class="j3d" width="${V3.S}" height="${V3.S}"></canvas><p class="j3dhint">🧊 3D · drag to turn it</p>` : ''}<h3>${known ? M.name : '???'}${known && evo ? `<span class="jtag evo">🧬 EVO ${evo}</span>` : ''}<span class="jtag">${TAB_NAME[journalTab(id)]}</span></h3>
        ${J.canEvolve(id) ? `<button class="jevobtn" data-evolve="1">🧬 Evolve into EVO ${evo + 1}!</button>` : ''}
        <p class="jwhere">📍 ${known ? journalWhere(id) : 'Somewhere out there, in the dark…'}</p>
        <p class="jinfo">${known ? M.info : 'You have not seen this one yet. Survive more nights to find it.'}</p>
        ${known ? `<p class="jtip">💡 ${JOURNAL_TIPS[id] || 'Keep your distance and keep shooting.'}</p>` : ''}
        <p class="jcount">👁 Seen ${data.seen[id] || 0} · 💀 Defeated ${data.kills[id] || 0}</p>
        ${known ? levelLine(data.kills[id] || 0, evo) : ''}
        ${known ? `<div class="jgal"><p class="jcount">🏛️ <b>Put it in the Monster Gallery</b> (pick a cage):</p><div class="jgalb">${galleryIds().map((g, i) => `<button class="btn small${g === id ? ' on' : ''}" data-cage="${i}" title="Now: ${MONSTERS[g]?.name || '?'}">${GALLERY_CAGE_NAMES[i]}<small>${g === id ? '✔ here' : MONSTERS[g]?.name || ''}</small></button>`).join('')}</div></div>` : ''}`;
      det.querySelectorAll('[data-cage]').forEach((b) => (b.onclick = () => {
        const i = +b.dataset.cage, ids = galleryIds(); ids[i] = id;
        localStorage.setItem(GALLERY_KEY, JSON.stringify(ids));
        audio.play('ui'); J.onGallery?.(i, id); showDetail();
      }));
      const eb = det.querySelector('[data-evolve]');
      if (eb) eb.onclick = () => {
        if (!J.canEvolve(id)) return;
        J.setEvo(id, evo + 1); audio.play('levelUp'); J.onEvolve?.(id, evo + 1);
        refreshCard(id); showDetail(true);
      };
      J.thumb(id, !known, det.querySelector('img'));
      const cv = det.querySelector('canvas.j3d');
      if (cv) { det.querySelector('img').style.display = 'none'; try { v3Show(id, cv, evo, !!animEvo); } catch (e) { console.warn('journal 3D view failed', e); cv.remove(); det.querySelector('img').style.display = ''; } } else v3Drop();
    };
    for (const id of ids) {
      const known = data.seen[id] > 0;
      const b = document.createElement('button');
      b.className = 'jcard' + (known ? '' : ' unseen') + (id === curId ? ' sel' : '');
      b.dataset.id = id;
      b.innerHTML = cardHTML(id);
      J.thumb(id, !known, b.querySelector('img'));
      b.onclick = () => { audio.play('click'); curId = id; grid.querySelectorAll('.jcard').forEach((c) => c.classList.toggle('sel', c.dataset.id === id)); showDetail(); };
      grid.appendChild(b);
    }
    showDetail();
  };

  // ---------- 📖 the lectern in the Hub ----------
  J.buildLectern = (scene) => {
    const [x, y, z] = JOURNAL_SPOT;
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x4a3323 }), woodD = new THREE.MeshLambertMaterial({ color: 0x2f2016 });
    const stone = new THREE.MeshLambertMaterial({ color: 0x5d5a66 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), stone); base.position.y = 0.07;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.86, 0.22), wood); post.position.y = 0.55;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.56), woodD); top.position.set(0, 1.02, 0); top.rotation.x = -0.38;
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.46), new THREE.MeshLambertMaterial({ color: 0x5b1d2a })); cover.position.set(0, 1.07, 0.0); cover.rotation.x = -0.38;
    // open pages with a faint glow + a monster sketch
    const pc = document.createElement('canvas'); pc.width = 128; pc.height = 96;
    const p = pc.getContext('2d');
    p.fillStyle = '#e8dcc0'; p.fillRect(0, 0, 128, 96);
    p.fillStyle = '#cdbf9e'; p.fillRect(63, 0, 2, 96);
    p.strokeStyle = '#5a4a38'; p.lineWidth = 2; for (let i = 0; i < 6; i++) { p.beginPath(); p.moveTo(72, 14 + i * 12); p.lineTo(120, 14 + i * 12); p.stroke(); }
    p.fillStyle = '#2a1a22'; p.beginPath(); p.ellipse(32, 52, 14, 26, 0, 0, Math.PI * 2); p.fill(); // a dark figure
    p.fillStyle = '#ff4040'; p.fillRect(26, 38, 4, 3); p.fillRect(35, 38, 4, 3);
    const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
    const pages = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.42), new THREE.MeshBasicMaterial({ map: ptex }));
    pages.position.set(0, 1.1, 0.0); pages.rotation.set(-Math.PI / 2 - 0.38, 0, Math.PI);
    g.add(base, post, top, cover, pages);
    const L = new THREE.PointLight(0xffc98a, 1.4, 5, 1.6); L.position.set(0, 1.7, 0.3); g.add(L);
    g.position.set(x + 0.5, y, z + 0.5);
    g.rotation.y = -2.36; // the sloped book faces the plaza / spawn
    g.scale.setScalar(1.25);
    scene.add(g);
    const sign = textSprite('📓 MONSTER JOURNAL', '#ffd9a0', 56);
    sign.position.set(x + 0.5, y + 2.25, z + 0.5);
    sign.scale.multiplyScalar(0.75);
    scene.add(sign);
    let t = 0;
    return {
      pos: new THREE.Vector3(x + 0.5, y, z + 0.5),
      update(dt) { t += dt; L.intensity = 1.2 + Math.sin(t * 2.3) * 0.2; sign.position.y = y + 2.25 + Math.sin(t * 1.4) * 0.05; },
      dispose() { scene.remove(g); scene.remove(sign); },
    };
  };
  return J;
}
