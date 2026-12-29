/* Dev-only: dumps the pivot tree of monster models (for writing EVO forms). ?ids=a,b */
import * as THREE from 'three';
import { buildMonster } from '../src/monsterModels.js';
import { EVO_KIT } from '../src/evoParts.js';
const q = new URLSearchParams(location.search);
const IDS = (q.get('ids') || 'rotwalker').split(',');
const out = [];
const f = (v) => v.toArray().map((x) => +x.toFixed(2)).join(',');
for (const id of IDS) {
  const m = buildMonster(id);
  try { m.update?.(0.016, { speed: 0, attack: 0, time: 1.3, reveal: 1, alert: true, lit: 1, lookYaw: 0, lookPitch: 0 }); } catch { }
  if (m.head) m.head.rotation.set(0, 0, 0);
  m.group.updateMatrixWorld(true);
  const all = EVO_KIT.meshBox(m.group, m.group);
  out.push(`## ${id} h=${m.height} r=${m.radius} keys=${Object.keys(m).join('|')} box=${f(all.min)} .. ${f(all.max)}`);
  const walk = (o, path, d) => {
    o.children.forEach((c, i) => {
      const p = path.concat(i);
      if (c.isGroup || c === m.head) {
        const own = EVO_KIT.meshBox(c, m.group, [], true), sub = EVO_KIT.meshBox(c, m.group);
        const wp = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
        const tags = [c === m.head ? 'HEAD' : '', c === m.hand ? 'HAND' : '', c.visible ? '' : 'hidden'].filter(Boolean).join(' ');
        const nm = c.children.filter((k) => k.isMesh).length;
        out.push(`${'  '.repeat(d)}[${p.join('.')}] ${c.name || ''} ${tags} at ${f(wp)} rot ${f(new THREE.Vector3(c.rotation.x, c.rotation.y, c.rotation.z))} meshes=${nm} own=${own.isEmpty() ? '-' : f(own.min) + '..' + f(own.max)} sub=${sub.isEmpty() ? '-' : f(sub.min) + '..' + f(sub.max)}`);
        walk(c, p, d + 1);
      }
    });
  };
  walk(m.group, [], 0);
}
if (!q.get("count")) window.__dump = out.join('\n');
/* ?count=1: how many meshes / triangles each EVO form adds, and that a 2nd build (cache replay) matches */
if (q.get('count')) {
  const lines = [];
  for (const id of IDS) {
    const a = buildMonster(id, { evo: 1 }), b2 = buildMonster(id, { evo: 1 });
    let tris = 0, meshes = 0; for (const o of a.evo.parts) o.traverse((m) => { if (m.isMesh) { meshes++; tris += m.geometry.attributes.position.count / 3; } });
    for (let i = 0; i < 30; i++) a.update(0.05, { speed: 2, attack: (i % 10) / 10, time: i * 0.05, reveal: 1, alert: true, lit: 1, lookYaw: 0.3, lookPitch: 0 });
    lines.push(`${id}: parts=${a.evo.parts.length} meshes=${meshes} tris=${tris} replay=${b2.evo.parts.length}`);
  }
  window.__dump = lines.join('\n');
}
