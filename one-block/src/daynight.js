// 🌗 Sky, sun, moon, stars, fog and lights for day / dusk / night / midnight / dawn (+ Blood Moon).
import * as THREE from 'three';

const K = [
  // t, skyTop, horizon, fog, sun, amb, fogNear, fogFar
  [0.0, '#4f95e0', '#bfe2ff', '#a9d4f5', 1.5, 0.95, 35, 140],
  [0.42, '#4f95e0', '#bfe2ff', '#a9d4f5', 1.5, 0.95, 35, 140],
  [0.48, '#36407e', '#ff8e52', '#c77a5a', 0.6, 0.6, 25, 100],
  [0.54, '#0b1230', '#1d2a48', '#141c33', 0.0, 0.2, 14, 55],
  [0.7, '#020309', '#090b14', '#06070c', 0.0, 0.1, 8, 36],
  [0.88, '#020309', '#090b14', '#06070c', 0.0, 0.1, 8, 36],
  [0.95, '#3b4b8a', '#ffb27a', '#b08a8a', 0.5, 0.5, 20, 90],
  [1.0, '#4f95e0', '#bfe2ff', '#a9d4f5', 1.5, 0.95, 35, 140],
];
const BLOOD = { top: '#1a0204', hor: '#6e0b0b', fog: '#3a0606' };
const c1 = new THREE.Color(), c2 = new THREE.Color();
function lerpKey(t, i) {
  for (let k = 0; k < K.length - 1; k++) {
    if (t >= K[k][0] && t <= K[k + 1][0]) {
      const f = (t - K[k][0]) / (K[k + 1][0] - K[k][0] || 1);
      if (typeof K[k][i] === 'string') { c1.set(K[k][i]); c2.set(K[k + 1][i]); return c1.clone().lerp(c2, f); }
      return K[k][i] + (K[k + 1][i] - K[k][i]) * f;
    }
  }
  return K[0][i];
}

function pixelSprite(draw, size = 16) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSky(scene) {
  const uniforms = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bottom: { value: new THREE.Color('#05060a') } };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 24, 16),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 bottom; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(hor, top, pow(min(1.0, h*1.6), 0.7)) : mix(hor, bottom, min(1.0, -h*2.5)); gl_FragColor = vec4(c,1.0); }',
    }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  // stars
  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 700; i++) {
    const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 0.9 + 0.05, Math.random() * 2 - 1).normalize().multiplyScalar(380);
    sp.push(v.x, v.y, v.z);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  const sunTex = pixelSprite((x) => { x.fillStyle = '#fff6c0'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#ffe680'; x.fillRect(2, 2, 12, 12); x.fillStyle = '#fffbe6'; x.fillRect(4, 4, 8, 8); });
  const moonTex = pixelSprite((x) => { x.fillStyle = '#e8ecf5'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#bcc3d4'; [[3, 3, 3], [9, 5, 4], [5, 10, 2], [11, 11, 2]].forEach(([a, b, s]) => x.fillRect(a, b, s, s)); });
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false }));
  sun.scale.set(40, 40, 1);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, color: 0xffffff }));
  moon.scale.set(28, 28, 1);
  scene.add(sun, moon);

  const hemi = new THREE.HemisphereLight(0xdfefff, 0x4a3a30, 0.9);
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.5);
  const moonLight = new THREE.DirectionalLight(0x8fa8ff, 0);
  scene.add(hemi, sunLight, moonLight, sunLight.target, moonLight.target);
  scene.fog = new THREE.Fog(0xa9d4f5, 35, 140);

  return {
    sky, sunLight, hemi,
    update(t, blood, cam, nightVision = 0, fogBoost = 1, warp = 0) {
      const top = lerpKey(t, 1), hor = lerpKey(t, 2), fog = lerpKey(t, 3);
      let sunI = lerpKey(t, 4), amb = lerpKey(t, 5), near = lerpKey(t, 6), far = lerpKey(t, 7);
      const nightness = 1 - Math.min(1, amb / 0.95) ** 0.6;
      if (blood) {
        const b = THREE.MathUtils.smoothstep(nightness, 0.3, 0.8);
        top.lerp(c1.set(BLOOD.top), b); hor.lerp(c1.set(BLOOD.hor), b); fog.lerp(c1.set(BLOOD.fog), b);
        moon.material.color.set(b > 0.5 ? 0xff3b3b : 0xffffff);
        hemi.color.set(b > 0.5 ? 0xff9a9a : 0xdfefff);
      } else { moon.material.color.set(0xffffff); hemi.color.set(0xdfefff); }
      // 🌀 The Unwound twists the sky colours and swallows the moon
      if (warp > 0.02) {
        const hs = performance.now() * 0.00025;
        for (const c of [top, hor, fog]) { const hsl = {}; c.getHSL(hsl); c.lerp(c1.setHSL((hsl.h + 0.45 + Math.sin(hs) * 0.15) % 1, Math.min(1, hsl.s + 0.4), Math.max(0.12, hsl.l)), warp); }
      }
      moon.visible = sky.visible && warp < 0.3;
      if (nightVision) { amb = Math.max(amb, 0.32); far *= 1.6; near *= 1.5; }
      far *= fogBoost; near *= fogBoost;
      uniforms.top.value.copy(top); uniforms.hor.value.copy(hor);
      uniforms.bottom.value.copy(fog).multiplyScalar(0.25);
      scene.fog.color.copy(fog);
      scene.fog.near = near; scene.fog.far = far;
      hemi.intensity = amb;
      sunLight.intensity = sunI;
      moonLight.intensity = nightness * (blood ? 0.35 : 0.28);
      moonLight.color.set(blood ? 0xff6060 : 0x8fa8ff);
      starMat.opacity = Math.max(0, nightness - 0.3) * (blood ? 0.4 : 1);
      // sun goes round: noon at t=0.2, sets at ~0.5
      const ang = (t - 0.2) * Math.PI * 2;
      const dir = new THREE.Vector3(Math.sin(ang) * 0.9, Math.cos(ang), 0.35).normalize();
      sun.position.copy(cam).addScaledVector(dir, 350);
      moon.position.copy(cam).addScaledVector(dir, -350);
      sky.position.copy(cam); stars.position.copy(cam);
      sunLight.position.copy(cam).addScaledVector(dir, 50); sunLight.target.position.copy(cam);
      moonLight.position.copy(cam).addScaledVector(dir, -50); moonLight.target.position.copy(cam);
      return { nightness };
    },
    // 🔥 v14b the Cinderdeep: a red-black glow, thick fog, no sun or moon
    cinder(cam, nightVision = 0) {
      uniforms.top.value.set('#1a0503'); uniforms.hor.value.set('#5a1406'); uniforms.bottom.value.set('#2a0804');
      scene.fog.color.set('#3a0d05'); scene.fog.near = nightVision ? 14 : 8; scene.fog.far = nightVision ? 70 : 46;
      hemi.color.set(0xff9a6a); hemi.intensity = 0.5 + nightVision * 0.2; sunLight.intensity = 0; moonLight.intensity = 0; starMat.opacity = 0;
      sun.visible = moon.visible = false;
      sky.position.copy(cam); stars.position.copy(cam);
      return { nightness: 0.5 };
    },
    setVisible(v) { sky.visible = stars.visible = sun.visible = moon.visible = v; },
  };
}
