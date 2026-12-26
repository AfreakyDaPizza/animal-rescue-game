// 🧢 v31 Class Stall panel (kid, Issue #41: "make the class thing better").
// Cards for all classes: a picture of YOUR character wearing that class's jacket (rendered from the real 3D model),
// the class icon, price / Owned / ✔ Equipped. Click a card → the right side shows the big picture, the power and the
// Buy / Equip button. The VR mirror (vrPanels.js layoutClasses) reads the same DOM.
//   createClassPics(renderer) → pic(color) → dataURL (cached)
//   buildClassPanel(pbody, { game, ui, audio, pic })
import * as THREE from 'three';
import { CLASSES } from './data/balance.js';
import { buildCharacter } from './character.js';

export function createClassPics(renderer) {
  const cache = {};
  let sc = null, cam = null;
  return function pic(color) {
    if (cache[color]) return cache[color];
    const W = 160, H = 160;
    if (!sc) {
      sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xffffff, 0x556677, 1.7));
      const dl = new THREE.DirectionalLight(0xffffff, 1.5); dl.position.set(2, 3, 4); sc.add(dl);
      cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 20);
      cam.position.set(0.9, 1.25, 4.0); cam.lookAt(0, 0.98, 0);
    }
    const rt = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace });
    const ch = buildCharacter(color);
    ch.group.rotation.y = 0.35;
    sc.add(ch.group);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
    const buf = new Uint8Array(W * H * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    renderer.setRenderTarget(prev);
    rt.dispose();
    sc.remove(ch.group);
    ch.group.traverse((o) => { o.geometry?.dispose?.(); });
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const img = cv.getContext('2d').createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    cv.getContext('2d').putImageData(img, 0, 0);
    return (cache[color] = cv.toDataURL());
  };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
let viewing = null; // the class shown on the right (remembered while the panel is open)

export function buildClassPanel(pbody, { game, ui, audio, pic }) {
  const meta = game.meta;
  if (!viewing || !CLASSES.some((c) => c.id === viewing)) viewing = meta.cls;
  const cur = CLASSES.find((c) => c.id === meta.cls) || CLASSES[0];
  const state = (c) => (meta.cls === c.id ? 'eq' : meta.owned.includes(c.id) ? 'own' : 'lock');
  const chip = (c) => (meta.cls === c.id ? '✔ Equipped' : meta.owned.includes(c.id) ? 'Owned' : c.cost ? `💎 ${c.cost}` : 'Free');
  const v = CLASSES.find((c) => c.id === viewing);
  const st = state(v);
  const short = Math.max(0, v.cost - meta.gems);
  const btn = st === 'eq' ? '✔ Equipped' : st === 'own' ? '🧢 Equip' : short ? `💎 ${v.cost} — need ${short} more` : `💎 Buy for ${v.cost}`;
  const owned = CLASSES.filter((c) => meta.owned.includes(c.id)).length;
  pbody.innerHTML = `<div class="clsp">
    <h2>🧢 Class Stall</h2>
    <p class="mute">You have <b class="gemv">💎 ${meta.gems}</b> · Wearing <b>${cur.icon} ${esc(cur.name)}</b> · ${owned} / ${CLASSES.length} classes unlocked</p>
    <div class="clswrap">
      <div class="clsgrid">${CLASSES.map((c) => `<button class="ccard ${state(c)}${c.id === viewing ? ' sel' : ''}" data-id="${c.id}" style="--cc:${c.color}">
        <span class="cpic"><img src="${pic(c.color)}" alt=""><i class="cico">${c.icon}</i></span>
        <b>${esc(c.name)}</b><small>${chip(c)}</small></button>`).join('')}</div>
      <div class="cdetail" style="--cc:${v.color}">
        <div class="cbig"><img src="${pic(v.color)}" alt=""><i class="cico">${v.icon}</i></div>
        <h3>${v.icon} ${esc(v.name)}</h3>
        <p class="cjacket"><span class="sw"></span> ${esc(v.name)} jacket</p>
        <p class="cpow">${esc(v.perk).replace(/\[T\]/g, '<kbd>T</kbd>')}</p>
        ${v.ability ? '<p class="mute small">Ability key: <b>T</b> (VR: click the right stick)</p>' : ''}
        <button class="btn big cbuy ${st}${st === 'lock' && short ? ' poor' : ''}">${btn}</button>
      </div>
    </div></div>`;
  pbody.querySelectorAll('.ccard').forEach((b) => (b.onclick = () => { viewing = b.dataset.id; audio.play('ui'); buildClassPanel(pbody, { game, ui, audio, pic }); }));
  pbody.querySelector('.cbuy').onclick = () => {
    if (st === 'eq') return;
    if (st === 'lock') {
      if (meta.gems < v.cost) { audio.play('dry'); ui.toast(`Need 💎 ${v.cost - meta.gems} more gems`); return; }
      meta.gems -= v.cost; meta.owned.push(v.id); audio.play('levelUp');
      ui.toast(`🧢 Unlocked ${v.icon} ${v.name}!`, '#ffe08a');
    } else audio.play('ui');
    meta.cls = v.id;
    game.saveMeta();
    ui.setGems?.(meta.gems);
    game.onClassChanged?.(v);
    buildClassPanel(pbody, { game, ui, audio, pic });
  };
}
