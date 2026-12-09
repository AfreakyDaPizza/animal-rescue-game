// 🚶 NPC 周圍行（Issue #38，小朋友：「MAKE THE SECRET RANGER AND THE OWNER SOMETIMES ROAM AROUND」）
// 俾 Collab Ranger（gymRuins.js）同 Owner（ownerHelper.js）用：
//   - 一張細「路網」：nodes = { 名: {x, z} }，edges = [['a','b'], ...]（全部喺 Hub 空地／石路上面，唔穿建築物）
//   - 屋企（home）坐／瞓一陣 → 有時起身，揀一個目的地，沿路網行過去（BFS 搵路）→ 企定、四圍望、有時同你揮手
//     → 再揀下一個或者行返屋企
//   - 每一步用 isWalkable 再檢查（有新嘅撞嘢就停低等，等太耐就掉頭返屋企）
//   - 唔會擋你：NPC 冇撞嘢圈（你行得穿）；你行到佢前面好近，佢會企定讓路，再向旁邊縮開
// 用法：
//   const roam = createRoamer({ g, nodes, edges, home: 'home', speed, walkable, rest: [min, max], pause: [min, max], trips: [1, 3] })
//   每格：const s = roam.update(dt, time, playerPos)
//     s.mode：'home'（喺屋企，由 caller 擺姿勢）／'walk'（行緊）／'idle'（企定望）／'wave'（揮手）
//     s.moving：0–1（俾 animateRig 用）；s.look：個頭應該轉幾多（弧度，相對身體）
//   roam.goHome() 即刻行返屋企；roam.atHome；roam.stop() 瞬間放返屋企（caller 自己擺）

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const between = ([a, b]) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createRoamer({ g, nodes, edges, home = 'home', speed = 2.2, walkable = () => true, rest = [25, 60], pause = [2.5, 6], trips = [1, 3], radius = 0.45, waveDist = 7 }) {
  const adj = new Map(Object.keys(nodes).map((k) => [k, []]));
  for (const [a, b] of edges) {
    adj.get(a)?.push(b);
    adj.get(b)?.push(a);
  }
  const route = (from, to) => {
    const prev = new Map([[from, null]]);
    const q = [from];
    while (q.length) {
      const n = q.shift();
      if (n === to) break;
      for (const m of adj.get(n) || []) if (!prev.has(m)) (prev.set(m, n), q.push(m));
    }
    if (!prev.has(to)) return [];
    const out = [];
    for (let n = to; n; n = prev.get(n)) out.unshift(n);
    return out;
  };
  const S = {
    mode: 'home',
    at: home, // 而家喺邊個 node（行緊就係上一個）
    path: [], // 仲要行過嘅 node 名
    timer: between(rest) * 0.5, // 第一次早啲出去行
    tripsLeft: 0,
    blocked: 0,
    look: 0,
    lookT: 0,
    waved: false,
    sideT: 0,
    moving: 0,
    yawWant: null,
  };
  const others = () => Object.keys(nodes).filter((k) => k !== home && k !== S.at);

  function startTrip(target) {
    const r = route(S.at, target);
    if (r.length < 2) return false;
    if (S.mode === 'home') {
      // 由屋企（坐／瞓）起身：由屋企個 node 開始行
      g.position.x = nodes[S.at].x;
      g.position.z = nodes[S.at].z;
    }
    S.path = r.slice(1);
    S.mode = 'walk';
    S.blocked = 0;
    return true;
  }
  function goHome() {
    if (S.mode === 'home') return;
    S.tripsLeft = 0;
    if (S.at === home && S.mode !== 'walk') {
      S.mode = 'home';
      S.timer = between(rest);
      return;
    }
    if (S.mode === 'walk' && S.path[S.path.length - 1] === home) return;
    // 行緊嘅話：由下一個 node 開始搵路返屋企
    const from = S.mode === 'walk' && S.path[0] ? S.path[0] : S.at;
    const r = route(from, home);
    S.path = S.mode === 'walk' ? (from === home ? [home] : [from, ...r.slice(1)]) : r.slice(1);
    S.mode = 'walk';
  }

  function turnTo(yaw, dt, k = 8) {
    g.rotation.y += wrap(yaw - g.rotation.y) * Math.min(1, dt * k);
  }

  function update(dt, time, player) {
    const p = g.position;
    const pd = player ? Math.hypot(player.x - p.x, player.z - p.z) : 99;
    S.moving = 0;
    S.sideT = Math.max(0, S.sideT - dt);
    if (S.mode === 'home') {
      S.timer -= dt;
      if (S.timer <= 0) {
        S.tripsLeft = Math.round(between(trips));
        if (!startTrip(pick(others()))) S.timer = between(rest);
      }
      return S;
    }
    if (S.mode === 'walk') {
      const name = S.path[0];
      const t = nodes[name];
      if (!t) {
        S.mode = 'idle';
        S.timer = 1;
        return S;
      }
      const dx = t.x - p.x;
      const dz = t.z - p.z;
      const d = Math.hypot(dx, dz);
      // 🙋 你喺佢前面好近：企定讓路（同埋向旁邊縮開少少）
      const ahead = player && pd < 1.9 && ((player.x - p.x) * dx + (player.z - p.z) * dz) / Math.max(d, 0.001) > 0;
      if (ahead) {
        S.sideT = 0.6;
        const sx = -dz / Math.max(d, 0.001);
        const sz = dx / Math.max(d, 0.001);
        const side = (player.x - p.x) * sx + (player.z - p.z) * sz > 0 ? -1 : 1; // 縮去你嘅另一邊
        const nx = p.x + sx * side * 1.2 * dt;
        const nz = p.z + sz * side * 1.2 * dt;
        if (walkable(nx, nz, radius)) {
          p.x = nx;
          p.z = nz;
          S.moving = 0.35;
        }
        turnTo(Math.atan2(-(player.x - p.x), -(player.z - p.z)), dt);
        S.look = 0;
        return S;
      }
      const step = speed * dt;
      if (d <= step) {
        p.x = t.x;
        p.z = t.z;
        S.at = name;
        S.path.shift();
        if (!S.path.length) {
          if (name === home) {
            S.mode = 'home';
            S.timer = between(rest);
          } else {
            S.mode = 'idle';
            S.timer = between(pause);
            S.waved = false;
            S.lookT = 0;
          }
        }
        S.moving = 1;
        return S;
      }
      const nx = p.x + (dx / d) * step;
      const nz = p.z + (dz / d) * step;
      if (!walkable(nx, nz, radius) && walkable(p.x, p.z, radius)) {
        // 有嘢擋住（例如新擺咗嘢）：等一陣，等太耐就掉頭返屋企
        S.blocked += dt;
        if (S.blocked > 3) {
          S.blocked = 0;
          S.path = [S.at, ...route(S.at, home).slice(1)];
          if (S.at === home) S.path = [home];
        }
        return S;
      }
      S.blocked = 0;
      p.x = nx;
      p.z = nz;
      turnTo(Math.atan2(-dx, -dz), dt);
      S.moving = 1;
      S.look *= 1 - Math.min(1, dt * 4);
      return S;
    }
    // ---- 企定：四圍望、你行近就望住你 + 揮一次手 ----
    S.timer -= dt;
    S.lookT += dt;
    if (player && pd < waveDist) {
      const want = Math.atan2(-(player.x - p.x), -(player.z - p.z));
      const rel = wrap(want - g.rotation.y);
      if (Math.abs(rel) > 1.2) turnTo(want, dt, 3); // 轉身望你
      S.look += (Math.max(-1, Math.min(1, wrap(want - g.rotation.y))) - S.look) * Math.min(1, dt * 6);
      if (!S.waved) {
        S.waved = true;
        S.mode = 'wave';
        S.waveT = 1.8;
      }
      S.timer = Math.max(S.timer, 1.5); // 你喺度就唔好咁快走
    } else S.look = Math.sin(S.lookT * 0.9) * 0.9; // 左望右望
    if (S.mode === 'wave') {
      S.waveT -= dt;
      if (S.waveT <= 0) S.mode = 'idle';
    }
    if (S.timer <= 0 && S.mode === 'idle') {
      S.tripsLeft--;
      if (S.tripsLeft > 0) startTrip(pick(others()));
      else goHome();
    }
    return S;
  }

  return {
    S,
    update,
    goHome,
    get atHome() {
      return S.mode === 'home';
    },
    // 即刻當返喺屋企（例如動畫之後）
    stop() {
      S.mode = 'home';
      S.at = home;
      S.path = [];
      S.timer = between(rest);
    },
    // 測試：即刻出去行（可以指定目的地）
    go(target) {
      if (S.mode !== 'home' && S.mode !== 'idle' && S.mode !== 'wave') return false;
      S.tripsLeft = 2;
      return startTrip(target && nodes[target] ? target : pick(others()));
    },
    route,
  };
}
