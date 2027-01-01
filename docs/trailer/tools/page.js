// In-page helpers for the trailer renderer (injected by harness.py after the game loads).
// T.pup(id, x, y, z, yaw, o) puts a posed monster model ("puppet") in the scene; Python moves it every frame.
// T.char(color, x, y, z, yaw) puts a player character (class jacket) in the scene.
window.T = {
  d: game.dev,
  pups: [],
  async load() {
    this.MM = await import('/one-block/src/monsterModels.js');
    this.CH = await import('/one-block/src/character.js');
    this.BAL = await import('/one-block/src/data/balance.js');
    this.GM = await import('/one-block/src/gunModels.js');
    this.AM = await import('/one-block/src/attachmentModels.js');
    // a fixed pool of lights: adding / removing lights makes three.js recompile every shader (very slow here)
    const TH = this.d.THREE;
    this.pPool = []; this.dPool = [];
    for (let i = 0; i < 6; i++) { const L = new TH.PointLight(0xffffff, 0, 10, 1.5); L.position.set(0, -500, 0); this.d.scene.add(L); this.pPool.push(L); }
    for (let i = 0; i < 3; i++) { const L = new TH.DirectionalLight(0xffffff, 0); this.d.scene.add(L); this.d.scene.add(L.target); this.dPool.push(L); }
    this.pUsed = 0; this.dUsed = 0;
    return true;
  },
  groundY(x, z, from = 200, to = -60) {
    const w = this.d.world;
    for (let y = from; y > to; y--) if (w.solid(Math.floor(x), y, Math.floor(z))) return y + 1;
    return 0;
  },
  pup(id, x, y, z, yaw = 0, o = {}) {
    const m = this.MM.buildMonster(id, { evo: o.evo || 0 });
    const s = o.scale || 1;
    m.group.scale.setScalar(s);
    if (o.eyes) m.setEyeColor?.(o.eyes);
    this.d.scene.add(m.group);
    const p = { id, m, x, y, z, yaw, speed: 0, attack: 0, reveal: o.reveal ?? 1, t: o.t || 0, lookYaw: 0, lookPitch: 0, anim: o.anim ?? 1, extra: {} };
    this.pups.push(p);
    this.place(p);
    return this.pups.length - 1;
  },
  set(i, o) { Object.assign(this.pups[i], o); this.place(this.pups[i]); },
  place(p) { p.m.group.position.set(p.x, p.y, p.z); p.m.group.rotation.y = p.yaw; },
  char(color, x, y, z, yaw = 0) {
    const ch = this.CH.buildCharacter(color);
    ch.group.position.set(x, y, z); ch.group.rotation.y = yaw;
    this.d.scene.add(ch.group);
    (this.chars ||= []).push(ch);
    return this.chars.length - 1;
  },
  light(color, intensity, x, y, z, dist = 0, decay = 1) {
    const L = this.pPool[this.pUsed++ % this.pPool.length];
    L.color.set(color); L.intensity = intensity; L.distance = dist; L.decay = decay; L.position.set(x, y, z); return L;
  },
  dirLight(color, intensity, x, y, z, tx = 0, ty = 0, tz = 0) {
    const L = this.dPool[this.dUsed++ % this.dPool.length];
    L.color.set(color); L.intensity = intensity; L.position.set(x, y, z); L.target.position.set(tx, ty, tz); L.target.updateMatrixWorld(); return L;
  },
  gun(id, atts, x, y, z, scale = 1) {
    const gun = this.GM.buildGunModel(id);
    for (const a of atts || []) {
      const at = this.AM.buildAttachment(a);
      if (at.slot === 'mag') { this.AM.extendMag(gun); continue; }
      const mount = gun.mounts[at.slot];
      if (mount) mount.add(at.group);
    }
    const holder = new this.d.THREE.Group();
    const box = new this.d.THREE.Box3().setFromObject(gun.group, true), c = box.getCenter(new this.d.THREE.Vector3());
    gun.group.position.sub(c);
    holder.add(gun.group); holder.position.set(x, y, z); holder.scale.setScalar(scale);
    this.d.scene.add(holder);
    (this.guns ||= []).push(holder);
    return this.guns.length - 1;
  },
  reset() {
    this.clearPups();
    for (const L of [...this.pPool, ...this.dPool]) L.intensity = 0;
    this.pUsed = 0; this.dUsed = 0;
    for (const c of this.chars || []) c.group.removeFromParent();
    for (const g of this.guns || []) g.removeFromParent();
    this.chars = []; this.guns = []; this.onPre = null;
  },
  clearPups() { for (const p of this.pups) p.m.group.removeFromParent(); this.pups = []; },
  pre(dt) {
    for (const p of this.pups) {
      p.t += dt * p.anim;
      try { p.m.update(dt * p.anim, { speed: p.speed, attack: p.attack, time: p.t, reveal: p.reveal, alert: true, lookYaw: p.lookYaw, lookPitch: p.lookPitch, ...p.extra }); } catch (e) { /* some models want more state */ }
      this.place(p);
    }
    if (this.onPre) this.onPre(dt);
  },
  // screen position of a world point (for Pillow labels)
  project(x, y, z) {
    const v = new this.d.THREE.Vector3(x, y, z).project(this.d.camera);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z];
  },
  // quiet game: no random monsters, no damage, no toasts
  calm() {
    game.god = true; game.noSpawn = true;
    const st = document.createElement('style');
    st.textContent = '#toasts, .toast { display: none !important; }';
    document.head.appendChild(st);
  },
  clearArea(x0, y0, z0, rx, ry, rz, floor) {
    const w = this.d.world, B = this.d.blockNum;
    for (let a = -rx; a <= rx; a++) for (let b = -rz; b <= rz; b++) {
      for (let h = 0; h < ry; h++) w.set(x0 + a, y0 + h, z0 + b, 0);
      if (floor) w.set(x0 + a, y0 - 1, z0 + b, B(floor));
    }
  },
};
window.__pre = (dt) => window.T.pre(dt);
