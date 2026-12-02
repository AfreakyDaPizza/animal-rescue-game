// 🖼️ 影細相用嘅 renderer（Issue #30「Mobile is too laggy... can't claim the Christmas presents without crashing」）
// 以前寵物相／皮膚相／Gear 圖示每次都 new 一個 WebGLRenderer（= 一個新 WebGL context），影完先收返。
// 手機（尤其 iPhone Safari）WebGL context 好少兼好食記憶體：開禮物 → 快捷欄／背包要影新相 → 再開一個 context → 記憶體爆 → 成個遊戲當機。
// 手機版改為借用遊戲本身嗰個 renderer：影落 render target → 讀返啲 pixel → 放落一張普通 2D canvas（toDataURL 照用得）。
//
// 用法（同 THREE.WebGLRenderer 一樣）：const r = makeThumbRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
//   r.setPixelRatio()、r.setSize(w, h)、r.setClearColor(c, a)、r.outputColorSpace、r.toneMapping、r.render(scene, cam)、r.domElement.toDataURL()、r.dispose()、r.forceContextLoss()
// main.js：setMainRenderer(renderer)；手機（state.device === 'mobile'）先會共用，電腦照舊開自己嘅 renderer

import * as THREE from 'three';

let main = null;
let shareOn = () => false;
export function setMainRenderer(r, { share = () => true } = {}) {
  main = r;
  shareOn = share;
}

// 線性 → sRGB（render target 出嚟係線性顏色）
const LUT = new Uint8ClampedArray(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  LUT[i] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
}

class SharedThumbRenderer {
  constructor() {
    this.domElement = document.createElement('canvas');
    this.domElement.width = this.domElement.height = 1;
    this.ctx = this.domElement.getContext('2d');
    this.outputColorSpace = THREE.SRGBColorSpace;
    this.toneMapping = THREE.NoToneMapping;
    this.toneMappingExposure = 1;
    this.shadowMap = { enabled: false, type: THREE.PCFShadowMap };
    this.clear = new THREE.Color(0x000000);
    this.clearAlpha = 0;
    this.rt = null;
    this.w = 1;
    this.h = 1;
  }
  setPixelRatio() {}
  getPixelRatio() {
    return 1;
  }
  setSize(w, h) {
    this.w = Math.max(1, Math.round(w));
    this.h = Math.max(1, Math.round(h));
    this.domElement.width = this.w;
    this.domElement.height = this.h;
    this.rt?.dispose();
    this.rt = null;
  }
  getSize(v = new THREE.Vector2()) {
    return v.set(this.w, this.h);
  }
  setClearColor(c, a = 1) {
    this.clear.set(c);
    this.clearAlpha = a;
  }
  render(scene, camera) {
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { samples: 4, type: THREE.UnsignedByteType });
    const r = main;
    const prevTarget = r.getRenderTarget();
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();
    const prevAuto = r.autoClear;
    const prevShadow = r.shadowMap.enabled;
    r.setRenderTarget(this.rt);
    r.setClearColor(this.clear, this.clearAlpha);
    r.autoClear = true;
    r.shadowMap.enabled = false;
    r.clear();
    r.render(scene, camera);
    const px = new Uint8Array(this.w * this.h * 4);
    r.readRenderTargetPixels(this.rt, 0, 0, this.w, this.h, px);
    r.setRenderTarget(prevTarget);
    r.setClearColor(prevClear, prevAlpha);
    r.autoClear = prevAuto;
    r.shadowMap.enabled = prevShadow;
    // 上下倒轉（WebGL 由底開始）+ 線性 → sRGB
    const img = this.ctx.createImageData(this.w, this.h);
    const row = this.w * 4;
    for (let y = 0; y < this.h; y++) {
      const src = (this.h - 1 - y) * row;
      const dst = y * row;
      for (let x = 0; x < row; x += 4) {
        img.data[dst + x] = LUT[px[src + x]];
        img.data[dst + x + 1] = LUT[px[src + x + 1]];
        img.data[dst + x + 2] = LUT[px[src + x + 2]];
        img.data[dst + x + 3] = px[src + x + 3];
      }
    }
    this.ctx.putImageData(img, 0, 0);
  }
  dispose() {
    this.rt?.dispose();
    this.rt = null;
  }
  forceContextLoss() {}
}

export function makeThumbRenderer(opts = {}) {
  if (main && shareOn()) return new SharedThumbRenderer();
  return new THREE.WebGLRenderer(opts);
}
