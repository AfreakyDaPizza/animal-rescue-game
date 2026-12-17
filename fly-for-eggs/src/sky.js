// 🌈 天空：越高顏色越唔同（小朋友原稿：「further you go up you'll notice the sky will change color」）
// 0 米 = 藍天；Forest 中段 = 深啲嘅藍；頂 = 粉紫黃昏；再上 = 星空（之後嘅生態區）
import * as THREE from 'three';

// [高度, 頂色, 地平線色, 霧色]
const STOPS = [
  [0, 0x4fa3e8, 0xbfe6ff, 0xcdeaff],
  [45, 0x3d8ee0, 0xd2f0ff, 0xd5efff],
  [90, 0x6b6fd6, 0xffd0e8, 0xf3d9f0],
  [130, 0x3a2f8f, 0xffb38a, 0xe8c4d8],
  [220, 0x0d0b33, 0x5a3d99, 0x3a2f6f],
];

export function createSky(scene) {
  const uniforms = { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, stars: { value: 0 }, time: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float stars; uniform float time; varying vec3 vDir;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        float k = clamp(vDir.y * 1.4 + 0.15, 0.0, 1.0);
        vec3 c = mix(bottom, top, pow(k, 0.8));
        vec3 q = floor(vDir * 220.0);
        float s = step(0.996, h(q)) * stars * smoothstep(0.0, 0.3, vDir.y);
        c += vec3(s) * (0.6 + 0.4 * sin(time * 3.0 + h(q) * 40.0));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), mat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);
  // 太陽
  const sun = new THREE.Mesh(new THREE.CircleGeometry(60, 32), new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false, transparent: true, opacity: 0.9 }));
  sun.position.set(-500, 700, -900);
  sun.lookAt(0, 0, 0);
  scene.add(sun);
  scene.fog = new THREE.Fog(0xcdeaff, 120, 520);
  const S = { dome, uniforms, sun, top: new THREE.Color(), bottom: new THREE.Color(), fog: new THREE.Color(), a: new THREE.Color(), b: new THREE.Color() };
  return S;
}

const lerpStop = (y, idx, out, A, B) => {
  let i = 0;
  while (i < STOPS.length - 2 && y > STOPS[i + 1][0]) i++;
  const [y0] = STOPS[i];
  const [y1] = STOPS[i + 1];
  const k = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
  A.setHex(STOPS[i][idx]);
  B.setHex(STOPS[i + 1][idx]);
  return out.copy(A).lerp(B, k);
};

// 每格：跟玩家（鏡頭）高度換色
export function updateSky(S, camera, y, t, renderer) {
  S.dome.position.copy(camera.position);
  S.sun.position.set(camera.position.x - 500, camera.position.y + 700, camera.position.z - 900);
  lerpStop(y, 1, S.top, S.a, S.b);
  lerpStop(y, 2, S.bottom, S.a, S.b);
  lerpStop(y, 3, S.fog, S.a, S.b);
  S.uniforms.top.value.copy(S.top);
  S.uniforms.bottom.value.copy(S.bottom);
  S.uniforms.stars.value = Math.max(0, Math.min(1, (y - 120) / 80));
  S.uniforms.time.value = t;
  S.dome.parent.fog.color.copy(S.fog);
  renderer.setClearColor(S.fog);
}
