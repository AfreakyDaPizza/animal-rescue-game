/* Dev-only: v48d EVO warp numbers per monster (?ids=a,b), and that a 2nd copy is warped the same */
import { buildMonster } from '../src/monsterModels.js';
import { EVO_WARP } from '../src/evoWarp.js';
import { EVO_KIT } from '../src/evoParts.js';
const q = new URLSearchParams(location.search);
const IDS = q.get('ids') ? q.get('ids').split(',') : Object.keys(EVO_WARP);
const lines = [];
for (const id of IDS) {
  try {
    const a = buildMonster(id, { evo: 1 }), b = buildMonster(id, { evo: 1 });
    for (let i = 0; i < 20; i++) { a.update(0.05, { speed: 2, attack: (i % 10) / 10, time: i * 0.05, reveal: 1, alert: true, lit: 1, lookYaw: 0.4, lookPitch: 0.1 }); }
    /* reveal 0 = back to the normal shape (Journal evolve animation starts there) */
    const n = buildMonster(id), box = (m) => { m.group.updateMatrixWorld(true); const b = EVO_KIT.meshBox(m.group, m.group); return +(b.max.y - b.min.y).toFixed(2) + '/' + b.min.y.toFixed(2); };
    for (const m of [n]) m.update(0.016, { speed: 0, attack: 0, time: 1.3, reveal: 1, alert: true, lit: 1 });
    const c = buildMonster(id, { evo: 1 }); c.evo.setReveal(0); const r0 = box(c); c.evo.setReveal(1); const r1 = box(c);
    let meshes = 0; a.group.traverse((o) => { if (o.isMesh && o.userData.warp) meshes++; });
    lines.push(`${id}: ${a.evo.warp?.join('+')} ${JSON.stringify(a.evo.warpInfo)} copy2=${JSON.stringify(b.evo.warpInfo)} neckMeshes=${meshes} normal=${box(n)} reveal0=${r0} reveal1=${r1}`);
  } catch (e) { lines.push(`${id}: ERROR ${e.stack}`); }
}
window.__dump = lines.join('\n');
