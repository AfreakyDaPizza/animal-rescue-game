// 💬 頭頂對話泡泡（3D sprite，喺畫面大細固定）+ 一句句打字講嘢（Issue #26 Santa 嗰套抽出嚟；Issue #27 Owner 用）
//
// const talk = createTalk({ scene, play, anchor: () => Vector3（泡泡擺邊，null = 收埋）, lastLine: 'Press E ...' })
// talk.start(lines)  talk.next()  talk.end()  talk.update(dt)
// talk.on / talk.atLast() / talk.lineDone()

import * as THREE from 'three';

export function createSpeechBubble(scene, { scale = 0.68 } = {}) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 400;
  const ctx2 = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false }));
  sp.renderOrder = 999;
  sp.scale.set(scale, scale * 0.39, 1); // sizeAttenuation false：喺畫面上大細固定
  sp.visible = false;
  scene.add(sp);
  const wrap = (text, maxW) => {
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const w of para.split(' ')) {
        const tryL = line ? `${line} ${w}` : w;
        if (ctx2.measureText(tryL).width > maxW && line) {
          out.push(line);
          line = w;
        } else line = tryL;
      }
      out.push(line);
    }
    return out;
  };
  let lastKey = '';
  function draw(text, hint = '', { border = '#c62828', rim = '#ffd54f', hintColor = '#b71c1c' } = {}) {
    const key = `${text}|${hint}|${border}`;
    if (key === lastKey) return;
    lastKey = key;
    const W = cv.width;
    const H = cv.height;
    ctx2.clearRect(0, 0, W, H);
    const x0 = 18, y0 = 14, w = W - 36, h = H - 92, r = 46;
    ctx2.beginPath();
    ctx2.moveTo(x0 + r, y0);
    ctx2.arcTo(x0 + w, y0, x0 + w, y0 + h, r);
    ctx2.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
    ctx2.lineTo(W / 2 + 46, y0 + h); // 尾巴（指住講嘢嗰個）
    ctx2.lineTo(W / 2 - 10, H - 12);
    ctx2.lineTo(W / 2 - 40, y0 + h);
    ctx2.arcTo(x0, y0 + h, x0, y0, r);
    ctx2.arcTo(x0, y0, x0 + w, y0, r);
    ctx2.closePath();
    const g = ctx2.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, '#fffef6');
    g.addColorStop(1, '#f3ecd8');
    ctx2.fillStyle = g;
    ctx2.fill();
    ctx2.lineWidth = 12;
    ctx2.strokeStyle = border;
    ctx2.stroke();
    ctx2.lineWidth = 4;
    ctx2.strokeStyle = rim;
    ctx2.stroke();
    ctx2.fillStyle = '#3e2723';
    ctx2.textAlign = 'center';
    ctx2.textBaseline = 'middle';
    let size = 52;
    let lines;
    do {
      ctx2.font = `900 ${size}px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif`;
      lines = wrap(text, w - 90);
      size -= 4;
    } while (lines.length * (size + 14) > h - (hint ? 70 : 30) && size > 26);
    const lh = size + 14;
    const top = y0 + (h - (hint ? 52 : 0)) / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => ctx2.fillText(l, W / 2, top + i * lh));
    if (hint) {
      ctx2.font = '900 34px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
      ctx2.fillStyle = hintColor;
      ctx2.fillText(hint, W / 2, y0 + h - 38);
    }
    tex.needsUpdate = true;
  }
  return { sp, draw, hide: () => (sp.visible = false) };
}

// 一句句講：打字（每秒 38 隻字，細聲「嘟」）；一句講完 3 秒自動下一句；最後一句等玩家撳 E
export function createTalk({ scene, play = () => {}, anchor, blip = 'santaBlip', colors = {}, autoNext = 3 } = {}) {
  const bubble = createSpeechBubble(scene);
  const T = { on: false, lines: [], i: 0, shown: 0, wait: 0, blipT: 0 };
  const lineDone = () => T.on && T.shown >= [...T.lines[T.i]].length;
  const atLast = () => T.i >= T.lines.length - 1;
  return {
    get on() {
      return T.on;
    },
    lineDone,
    atLast,
    start(lines) {
      T.lines = lines;
      T.on = true;
      T.i = 0;
      T.shown = 0;
      T.wait = 0;
    },
    next() {
      if (!T.on) return;
      if (!lineDone()) return void (T.shown = 999);
      if (!atLast()) {
        T.i++;
        T.shown = 0;
        T.wait = 0;
      }
    },
    end() {
      T.on = false;
      bubble.hide();
    },
    update(dt) {
      if (!T.on) return;
      const at = anchor();
      if (!at) {
        this.end();
        return;
      }
      bubble.sp.position.copy(at);
      bubble.sp.visible = true;
      const chars = [...T.lines[T.i]];
      if (T.shown < chars.length) {
        const before = Math.floor(T.shown);
        T.shown = Math.min(chars.length, T.shown + dt * 38);
        T.blipT -= dt;
        if (Math.floor(T.shown) > before && T.blipT <= 0) {
          play(blip);
          T.blipT = 0.07;
        }
      } else if (!atLast()) {
        T.wait += dt;
        if (T.wait > autoNext) this.next();
      }
      const hint = lineDone() && !atLast() ? `▶ E  (${T.i + 1}/${T.lines.length})` : '';
      bubble.draw(chars.slice(0, Math.floor(T.shown)).join(''), hint, colors);
    },
  };
}
