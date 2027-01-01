"""One Block trailer: every shot as a small script.
  python3 shots.py NAME [NAME ...] [--preview] [--all]
Frames go to $OB_SHOTS (default ./shots)/NAME/0000.jpg ...  (30 fps, 1920x1080)
--preview grabs only every 6th frame and writes a contact sheet NAME.jpg next to the folders.
Needs the dev server:  npx vite --port 5259 --strictPort   (from the repo root)
"""
import os, sys, math, base64, time
sys.path.insert(0, os.path.dirname(__file__))
from harness import Game, sync_playwright

OUT = os.environ.get('OB_SHOTS', os.path.join(os.path.dirname(__file__), '..', 'shots'))
FPS = 30
SHOTS = {}
PREVIEW = '--preview' in sys.argv


def shot(dur):
    def deco(fn):
        SHOTS[fn.__name__] = (dur, fn)
        return fn
    return deco


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def lerp(a, b, f):
    return [a[i] + (b[i] - a[i]) * f for i in range(len(a))]


def path(keys, u, e=ease):
    """keys: [(u, value list), ...] with u in 0..1; smooth between neighbours"""
    if u <= keys[0][0]:
        return list(keys[0][1])
    for (u0, a), (u1, b) in zip(keys, keys[1:]):
        if u <= u1:
            return lerp(a, b, e((u - u0) / (u1 - u0 or 1)))
    return list(keys[-1][1])


def orbit(c, r, h, a):
    return [c[0] + math.cos(a) * r, c[1] + h, c[2] + math.sin(a) * r]


class Rec:
    def __init__(self, g, name, dur):
        self.g, self.name, self.n = g, name, int(round(dur * FPS))
        self.dir = os.path.join(OUT, name)
        os.makedirs(self.dir, exist_ok=True)
        for f in os.listdir(self.dir):
            os.remove(os.path.join(self.dir, f))
        self.saved = []
        self.meta = []

    def run(self, camfn, each=None, warm=0, meta=None):
        """camfn(i, u, t) -> dict(p, t, fov, fog, roll); each(i, u, t) = extra per-frame python/js"""
        g = self.g
        g.cine(True)
        for i in range(-warm, self.n):
            u = max(0, i) / max(1, self.n - 1)
            t = i / FPS
            if each:
                each(i, u, t)
            k = camfn(max(0, i), u, t)
            k.setdefault('fov', 55)
            k.setdefault('noVM', True)
            want = i >= 0 and (not PREVIEW or i % 6 == 0 or i == self.n - 1)
            u64 = g.pg.evaluate("""([k, want]) => { window.__cam = k; __step(1 / 30); return want ? game.dev.renderer.domElement.toDataURL('image/jpeg', 0.93) : null; }""", [k, want])
            if meta and i >= 0:
                self.meta.append(g.js(meta))
            if os.environ.get('OB_VERBOSE') and i % 10 == 0:
                print('   frame', i, time.strftime('%X'), flush=True)
            if want:
                fn = os.path.join(self.dir, '%04d.jpg' % i)
                open(fn, 'wb').write(base64.b64decode(u64.split(',', 1)[1]))
                self.saved.append(fn)

    def sheet(self):
        from PIL import Image
        fs = self.saved[:: max(1, len(self.saved) // 12)][:12]
        S = Image.new('RGB', (4 * 480, 3 * 270))
        for i, f in enumerate(fs):
            S.paste(Image.open(f).resize((480, 270)), ((i % 4) * 480, (i // 4) * 270))
        S.save(os.path.join(OUT, self.name + '.jpg'), quality=85)


# ---------------------------------------------------------------- setups

def one_block_world(g, night=6, ob=1700, plats=0):
    g.js("""([night, ob]) => { localStorage.setItem('one-block-worlds', JSON.stringify({ easy: [{ id: 'ob', mode: 'oneblock', name: 'T', night: 0, stage: 0, blocks: 0, last: 1 }], hard: [] }));
      game.startRun('easy', 'ob'); }""", [night, ob])
    g.step(1 / 30, 20)
    g.js("([night, ob]) => { game.dev.night(night); game.dev.ob(ob); game.dev.hl.visible = false; }", [night, ob])
    g.step(1 / 30, 5)


def lg(*a):
    if os.environ.get('OB_VERBOSE'):
        print('  ', time.strftime('%X'), *a, flush=True)


def wild_world(g, seed, grand=False, t=0.3):
    g.js("([s, grand]) => game.dev.newWild(s, { grand })", [seed, grand])
    g.step(1 / 30, 2)
    lg('new wild')
    g.js("(t) => { const d = game.dev; d.wildApi().preload(d.player.pos, 3); d.world.flush(); d.time(t); d.hl.visible = false; }", t)
    lg('preloaded')
    g.step(1 / 30, 20)
    lg('stepped')
    return g.js("game.dev.player.pos.toArray()")


def hold_time(g, t):
    g.js("(t) => { window.T.onPre = () => { if (game.run) game.run.time = t; }; }", t)


# ---------------------------------------------------------------- shots

@shot(4.0)
def s01_block(g, R):
    """cold open: the lone One Block in the dark void, slow push in"""
    one_block_world(g, night=3, ob=0)
    hold_time(g, 0.6)
    g.js("game.dev.player.teleport(0.5, -40, 0.5); T.light('#9fb8ff', 14, 4, 4, 5, 0, 0); T.light('#ffb070', 3, -3, 1.2, -2, 0, 0); game.dev.obGlow.visible = false;")
    R.run(lambda i, u, t: dict(p=path([(0, [5.5, 3.2, 7.5]), (1, [2.2, 1.6, 3.1])], u, lambda x: x), t=[0.5, 0.5, 0.5], fov=40, fog=[6, 30]), warm=10)


@shot(2.5)
def s02_hub(g, R):
    """the Hub: slow crane down toward the portal row, hub fights on the islands behind"""
    g.step(1 / 30, 60)
    R.run(lambda i, u, t: dict(p=path([(0, [0.5, 5.5, 11]), (1, [0.5, 2.6, 4])], u, lambda v: v), t=[0.5, 5 - u, -40], fov=58), warm=20)



ISLAND = """(() => { const d = game.dev, w = d.world, B = d.blockNum;
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) { const r = Math.hypot(x, z); if (r > 5.2) continue;
    w.set(x, -1, z, B(r > 4.3 ? 'cobble' : 'mossyTurf')); w.set(x, -2, z, B('loam')); if (r < 3.6) w.set(x, -3, z, B('cobble')); if (r < 2) w.set(x, -4, z, B('slate')); }
  w.set(0, 0, 0, B('oneBlock'));
  for (const [x, z] of [[-3, -3], [3, 3], [-3, 3], [3, -3]]) w.set(x, 0, z, B('torch'));
  w.set(-2, 0, 2, B('workbench')); w.set(-3, 0, 1, B('kiln')); w.set(2, 0, -3, B('lootCrate')); w.set(3, 0, -1, B('gunsmithTable'));
  for (let k = 0; k < 3; k++) w.set(-1, k, -3, B('driftLog')); for (const [i, k, j] of [[0,2,0],[-1,2,0],[1,2,0],[0,2,-1],[0,2,1],[0,3,0],[-1,3,0],[1,3,0],[0,3,1],[0,3,-1],[0,4,0]]) w.set(-1 + i, k + 1, -3 + j, B('gloomleaf'));
  w.flush(); })()"""


@shot(3.0)
def s04_island(g, R):
    """One Block island at night: floating night platforms with their guardians all around"""
    one_block_world(g, night=4, ob=900)
    g.js(ISLAND)
    g.js("(() => { Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); for (let i = 0; i < 6; i++) game.dev.spawnPlatform(); })()")
    hold_time(g, 0.62)
    g.js("game.dev.player.teleport(0.5, 1, 0.5); T.dirLight('#9fb4ff', 3.2, -20, 30, -10, 0, 0, 0); T.dirLight('#6070c0', 1.2, 20, 10, 20, 0, 0, 0); T.light('#ffb070', 9, 0.5, 3, 0.5, 18, 1.2);")
    R.run(lambda i, u, t: dict(p=orbit([0.5, 0, 0.5], 19 - 3 * u, 6 - 1 * u, 0.9 + u * 0.45), t=[0.5, 3.5, 0.5], fov=60, fog=[30, 110]), warm=40)


@shot(3.0)
def s05_village(g, R):
    """Wild World: Grand Valley village at sunset, slow aerial drift"""
    P = wild_world(g, 777, True, 0.455)
    hold_time(g, 0.455)
    x, y, z = P
    R.run(lambda i, u, t: dict(p=path([(0, [x + 42, y + 30, z + 30]), (1, [x + 28, y + 24, z + 44])], u, lambda v: v), t=[x, y + 2, z - 4], fov=55, fog=[45, 150]), warm=20)


LUSH = (-26, 82, -29)


@shot(2.5)
def s06_cave(g, R):
    """Wild World: a lush cave, slow dolly"""
    wild_world(g, 4242, False, 0.3)
    X, Y, Z = LUSH
    g.js(f"(() => {{ const d = game.dev; d.tp({X}, {Z}); d.player.teleport({X}, {Y}, {Z}); d.wildApi().preload(d.player.pos, 2); d.world.flush(); }})()")
    g.step(1 / 30, 10)
    R.run(lambda i, u, t: dict(p=[X + 2 - 1.0 * u, Y + 1.8 + 0.5 * u, Z + 3 - 1.6 * u], t=[X - 4 - 1.5 * u, Y + 1.2, Z - 7], fov=65, follow=[X, Y, Z]), warm=20)


@shot(2.5)
def s07_cinder(g, R):
    """The Cinderdeep: lava sea + glowing fungus forest, a Cinder Wraith drifting"""
    wild_world(g, 4242, False, 0.3)
    g.js("game.dev.travel('cinder')")
    lg('travel')
    g.step(1 / 30, 10)
    lg('travel stepped')
    x, z, h, a, b = -600, -296, 29, 0, 24
    g.js(f"(() => {{ const d = game.dev; d.player.teleport({x}, {h} + 2, {z}); d.wildApi().preload(d.player.pos, 3); d.world.flush(); }})()")
    g.step(1 / 30, 10)
    R.run(lambda i, u, t: dict(p=[x - 2 + 4 * u, h + 9 + 0.5 * u, z - 1], t=[x + 6 - 10 * u, h + 1, z + 34], fov=62, follow=[x, h + 1, z]), warm=10)


DEFENCE = """(() => { const d = game.dev, w = d.world, B = d.blockNum;
  for (let x = -14; x <= 8; x++) for (let z = -5; z <= 5; z++) { w.set(x, 0, z, B(Math.abs(z) === 5 || x === -14 ? 'bonebrick' : 'nightstone')); w.set(x, -1, z, B('cobble')); }
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) if (Math.hypot(x, z) <= 5.2) w.set(x, 0, z, B('mossyTurf'));
  w.set(0, 0, 0, B('oneBlock'));
  for (const z of [-4, 4]) { w.set(-8, 1, z, B('laserEmitter')); }
  for (const z of [-4, 4]) { w.set(-11, 1, z, B('laserHot')); }
  w.set(-6, 1, -2, B('sentry')); w.set(-6, 1, 2, B('sentry')); w.set(-6, 1, 0, B('tesla'));
  w.set(-4, 1, -4, B('motionLight')); w.set(-4, 1, 4, B('radar'));
  for (let z = -3; z <= 3; z++) w.set(-3, 1, z, B(z === 0 ? 'reinforcedGlass' : 'reinforcedCobble'));
  for (const [x, z] of [[2, -3], [2, 3]]) w.set(x, 1, z, B('torch'));
  w.flush(); })()"""


@shot(3.0)
def s08_defence(g, R):
    """building + defences at night: lasers, sentry turrets, a tesla coil, monsters coming"""
    one_block_world(g, night=5, ob=900)
    g.js(DEFENCE)
    hold_time(g, 0.64)
    g.js("game.dev.player.teleport(2.5, 1, 0.5)")
    g.step(1 / 30, 20)
    g.js("""(() => { game.noSpawn = true; window.__dp = [['paleCrawler', -13, -2], ['fogwalker', -13, 1.5], ['hornedHowler', -12.5, 3], ['knocker', -13.5, -3.5]].map(([id, x, z]) => T.pup(id, x, 1, z, Math.PI / 2, {})); window.__dp.forEach(i => T.set(i, { speed: 1 })); })()""")
    def each(i, u, t):
        g.js("(u) => window.__dp.forEach((k, j) => T.set(k, { x: [-13, -13, -12.5, -13.5][j] + u * 2.2 }))", u)
    R.run(lambda i, u, t: dict(p=path([(0, [-1, 4.2, 8.5]), (1, [-3, 3.4, 7.5])], u, lambda v: v), t=[-9, 1.2, 0], fov=60, fog=[14, 60], follow=[2.5, 1, 0.5]), each, warm=30)


@shot(3.0)
def s09_guns(g, R):
    """guns + attachments floating in the dark, spot lights"""
    one_block_world(g, night=3, ob=0)
    hold_time(g, 0.62)
    g.js("""(() => { const d = game.dev; d.player.teleport(0.5, -40, 0.5); d.world.set(0, 0, 0, 0); d.world.flush(); d.obGlow.visible = false;
      window.__g = [T.gun('holoRifle', ['holo', 'suppressor', 'foregrip'], 0, 1.95, 0.3, 2.4), T.gun('sniper', ['scope6x', 'bipod', 'muzzleBrake'], -1.6, 1.05, -0.6, 1.9), T.gun('smg', ['redDot', 'compensator', 'angledGrip', 'drumMag'], 1.6, 1.1, -0.4, 2.1)];
      T.dirLight('#ffffff', 4.5, 3, 5, 4, 0, 1.5, 0); T.dirLight('#6fa8ff', 2.5, -4, 2, -3, 0, 1.5, 0); T.dirLight('#ffd8b0', 2.0, 0, 3, 6, 0, 1.5, 0); T.light('#ff5a3a', 8, 2.5, 0.5, -2, 8, 1); })()""")
    def each(i, u, t):
        g.js("(u) => { T.guns[window.__g[0]].rotation.y = -0.6 + u * 1.2; T.guns[window.__g[1]].rotation.y = 0.3 + u * 0.6; T.guns[window.__g[2]].rotation.y = -0.5 - u * 0.7; T.guns.forEach((h, k) => h.position.y += Math.sin(u * 5 + k) * 0.0015); }", u)
    R.run(lambda i, u, t: dict(p=path([(0, [0.3, 1.9, 3.9]), (1, [0.6, 1.8, 3.2])], u, lambda v: v), t=[0, 1.5, 0], fov=45, fog=[10, 40]), each, warm=5)


@shot(3.0)
def s10_guards(g, R):
    """villager guards fighting a monster at dusk in the Grand Valley"""
    P = wild_world(g, 777, True, 0.5)
    hold_time(g, 0.5)
    x, y, z = P
    g.js(f"""(() => {{ const d = game.dev, V = d.THREE.Vector3; const hs = d.helpers;
      for (const [r, a, b] of [['melee', 2, -3], ['shield', -1, -3], ['bow', 0, 1], ['melee', 3, -1], ['bow', -3, 0]]) {{ const h = hs.spawn(r, new V({x} + a, {y}, {z} + b)); }}
      for (const [id, a, b] of [['antlerfiend', 2, -11], ['paleCrawler', -2, -12], ['hornedHowler', 5, -12]]) {{ const m = d.spawnAt(id, {x} + a, {y} + 1, {z} + b); if (m) {{ m.hp = m.maxHp = 900; }} }} }})()""")
    R.run(lambda i, u, t: dict(p=[x + 7 - 2 * u, y + 3.2, z + 5], t=[x, y + 1, z - 6], fov=58, fog=[30, 110], follow=[x, y, z + 3]), warm=40)


@shot(2.5)
def s11_creative(g, R):
    """Creative: buildings pop in one after another (Structure Tool)"""
    P = wild_world(g, 4242, False, 0.28)
    hold_time(g, 0.28)
    x, y, z = [int(v) for v in P]
    g.js(f"(() => {{ T.clearArea({x}, {y}, {z}, 24, 20, 24, 'mossyTurf'); game.dev.world.flush(); }})()")
    g.js("game.dev.creative(true)")
    ids = g.js("game.dev.structTool.stamps()")
    print('stamps', ids)
    spots = [(-10, -9), (8, -11), (-13, 6), (2, 2)]
    places = [(ids[k % len(ids)], a, b) for k, (a, b) in enumerate(spots)]
    def each(i, u, t):
        k = int(i / 16)
        if i % 16 == 0 and k < len(places) and i >= 0:
            sid, a, b = places[k]
            g.js(f"(() => {{ try {{ game.dev.placeStructure('{sid}', {x + a}, {y}, {z + b}, 0); }} catch (e) {{ console.error('struct', e.message); }} }})()")
    R.run(lambda i, u, t: dict(p=orbit([x, y, z], 26, 15, 1.2 + u * 0.4), t=[x - 2, y + 2, z - 3], fov=55, fog=[40, 140], follow=[x, y, z]), each, warm=2)



# ---------------------------------------------------------------- monsters (posed models in a night forest)

def forest_night(g, t=0.75, seed=4242):
    """Wild World at night; returns a flat clearing (x, y, z) near spawn with the area in front (-z) cleared"""
    key = f'{seed}'
    P = g.js("(k) => window.__forest && window.__forest.k === k ? window.__forest.P : null", key)
    if not P:
        P = wild_world(g, seed, False, t)
        g.js("([k, P]) => { window.__forest = { k, P }; }", [key, P])
    else:
        g.js("T.reset()")
    hold_time(g, t)
    x, y, z = [int(v) for v in P]
    return x, y, z


def moon(g, x, y, z, k=1.0, rim='#8fb0ff'):
    g.js(f"(() => {{ T.dirLight('#7f9cff', {0.9 * k}, {x} - 20, {y} + 30, {z} - 30, {x}, {y}, {z}); T.dirLight('{rim}', {0.7 * k}, {x} + 10, {y} + 6, {z} - 40, {x}, {y}, {z}); }})()")


def trunks(g, x, y, z, spots, h=7):
    g.js(f"""(() => {{ const d = game.dev, w = d.world, B = d.blockNum; for (const [a, b] of {spots}) {{ for (let k = 0; k < {h}; k++) w.set({x} + a, {y} + k, {z} + b, B('duskLog'));
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = {h} - 2; k <= {h}; k++) if (Math.abs(i) + Math.abs(j) < 4) w.set({x} + a + i, {y} + k, {z} + b + j, B('duskLeaves')); }} w.flush(); }})()""")


@shot(1.8)
def m1_watcher(g, R):
    """THE WINDOW WATCHER leans out from behind a tree"""
    x, y, z = forest_night(g)
    g.js(f"T.clearArea({x}, {y}, {z} - 12, 10, 12, 14, 'mossyTurf'); game.dev.world.flush();")
    trunks(g, x, y, z, [[0, -8], [-5, -11], [5, -12], [-3, -4]])
    moon(g, x, y, z)
    g.js(f"window.__m = T.pup('windowWatcher', {x} + 0.6, {y}, {z} - 9.2, 0.1, {{}}); T.light('#c8d8ff', 2.2, {x} + 1.5, {y} + 3.5, {z} - 6, 9, 1.5);")
    def each(i, u, t):
        g.js("(u) => T.set(window.__m, { extra: { ww: { peek: Math.min(1, u * 1.6), side: 1, kind: 'tree', headH: 0 } }, lookYaw: -0.2 })", u)
    R.run(lambda i, u, t: dict(p=[x + 0.8, y + 1.7, z - 0.5 - 1.5 * u], t=[x + 0.7, y + 2.3, z - 9], fov=40, fog=[6, 34]), each, warm=10)


@shot(1.6)
def m2_knocker(g, R):
    """THE KNOCKER steps out of the fog"""
    x, y, z = forest_night(g)
    g.js(f"T.clearArea({x}, {y}, {z} - 12, 10, 12, 14, 'mossyTurf'); game.dev.world.flush();")
    trunks(g, x, y, z, [[-4, -10], [4, -13], [-6, -5], [6, -6]])
    moon(g, x, y, z)
    g.js(f"window.__m = T.pup('knocker', {x}, {y}, {z} - 11, 0, {{}}); T.light('#ffd0a0', 1.6, {x} + 1, {y} + 2.5, {z} - 3, 10, 1.5);")
    def each(i, u, t):
        g.js(f"(u) => T.set(window.__m, {{ z: {z} - 11 + 3.2 * u, speed: 0.8 }})", u)
    R.run(lambda i, u, t: dict(p=[x + 0.3, y + 0.9, z - 1], t=[x, y + 2.0, z - 9], fov=42, fog=[5, 30]), each, warm=10)


@shot(2.0)
def m3_breath(g, R):
    """THE BREATH BEHIND rises behind you"""
    x, y, z = forest_night(g)
    g.js(f"T.clearArea({x}, {y}, {z} - 8, 8, 12, 10, 'mossyTurf'); game.dev.world.flush();")
    trunks(g, x, y, z, [[-5, -9], [5, -10], [-7, -3]])
    moon(g, x, y, z)
    g.js(f"""(() => {{ const c = T.char('#4f7cac', {x} + 0.5, {y}, {z} - 3, 0); window.__m = T.pup('breathBehind', {x} + 0.6, {y} - 2, {z} - 4.6, 0, {{}});
      T.light('#ffb070', 2.5, {x} + 1.2, {y} + 1.4, {z} - 1.6, 6, 1.5); T.light('#9fc0ff', 1.4, {x} - 1, {y} + 4, {z} - 6, 8, 1.5); }})()""")
    def each(i, u, t):
        g.js(f"(u) => T.set(window.__m, {{ y: {y} - 2.2 + 2.2 * Math.min(1, u * 1.3), speed: 0, lookPitch: -0.3 }})", u)
    R.run(lambda i, u, t: dict(p=[x + 0.9, y + 1.5, z + 0.6 - 0.6 * u], t=[x + 0.5, y + 1.9 + 0.5 * u, z - 3.4], fov=45, fog=[5, 24]), each, warm=10)


@shot(1.5)
def m4_stiltskull(g, R):
    """STILTSKULL strides past between the trees"""
    x, y, z = forest_night(g)
    g.js(f"T.clearArea({x}, {y}, {z} - 12, 14, 16, 14, 'mossyTurf'); game.dev.world.flush();")
    trunks(g, x, y, z, [[-6, -6], [3, -5], [8, -14], [-9, -15]], 9)
    moon(g, x, y, z, 1.3)
    g.js(f"window.__m = T.pup('stiltskull', {x} - 9, {y}, {z} - 10, Math.PI / 2, {{}});")
    def each(i, u, t):
        g.js(f"(u) => T.set(window.__m, {{ x: {x} - 9 + 11 * u, speed: 1 }})", u)
    R.run(lambda i, u, t: dict(p=[x + 2, y + 0.5, z + 1], t=[x - 2 + 3 * u, y + 4.5, z - 10], fov=55, fog=[6, 38]), each, warm=10)


@shot(1.5)
def m5_antler(g, R):
    """ANTLERFIEND crawls at you on all fours"""
    x, y, z = forest_night(g)
    g.js(f"T.clearArea({x}, {y}, {z} - 12, 10, 12, 14, 'mossyTurf'); game.dev.world.flush();")
    trunks(g, x, y, z, [[-5, -9], [4, -12], [6, -4]])
    moon(g, x, y, z)
    g.js(f"window.__m = T.pup('antlerfiend', {x}, {y}, {z} - 12, 0, {{}}); T.light('#d0e0ff', 1.6, {x}, {y} + 3, {z} - 4, 10, 1.5);")
    def each(i, u, t):
        g.js(f"(u) => T.set(window.__m, {{ z: {z} - 12 + 7 * u, speed: 1.6, extra: {{ crawl: true }} }})", u)
    R.run(lambda i, u, t: dict(p=[x - 0.4, y + 0.6, z - 1], t=[x, y + 1.0, z - 9], fov=48, fog=[5, 30]), each, warm=10)


@shot(1.8)
def m6_mimic(g, R):
    """THE MIMIC: a cow... that isn't"""
    x, y, z = forest_night(g, 0.6)
    g.js(f"T.clearArea({x}, {y}, {z} - 8, 8, 10, 10, 'mossyTurf'); game.dev.world.flush();")
    trunks(g, x, y, z, [[-5, -9], [5, -10]])
    moon(g, x, y, z, 1.2)
    g.js(f"window.__m = T.pup('mimic', {x}, {y}, {z} - 5, 0.5, {{ reveal: 0 }}); T.light('#ffd0a0', 2.0, {x} + 1, {y} + 2, {z} - 2.5, 7, 1.5);")
    def each(i, u, t):
        g.js("(u) => T.set(window.__m, { reveal: Math.max(0, Math.min(1, (u - 0.35) * 2.2)), yaw: 0.5 - 0.5 * Math.min(1, u * 1.5), attack: u > 0.8 ? (u - 0.8) * 5 : 0 })", u)
    R.run(lambda i, u, t: dict(p=[x + 1.5, y + 1.4, z - 0.5 - u * 0.8], t=[x, y + 1.0 + 0.6 * u, z - 5], fov=45, fog=[6, 30]), each, warm=10)


@shot(2.0)
def m7_giant(g, R):
    """a GIGANTIC boss towers over the trees"""
    x, y, z = forest_night(g)
    g.js(f"T.clearArea({x}, {y}, {z} - 20, 16, 24, 22, 'mossyTurf'); game.dev.world.flush();")
    trunks(g, x, y, z, [[-6, -6], [5, -8], [-10, -20], [10, -22], [0, -28]], 8)
    moon(g, x, y, z, 1.4, '#ff8080')
    g.js(f"window.__m = T.pup('mawSpinner', {x}, {y}, {z} - 26, 0, {{ scale: 2.5 }}); T.light('#9fb8ff', 14, {x}, {y} + 8, {z} - 14, 40, 1.2); T.light('#ff6050', 8, {x} + 4, {y} + 3, {z} - 18, 30, 1.2);")
    def each(i, u, t):
        g.js(f"(u) => T.set(window.__m, {{ z: {z} - 26 + 6 * u, speed: 0.7, lookPitch: 0.35 }})", u)
    R.run(lambda i, u, t: dict(p=[x + 1, y + 0.8, z], t=[x, y + 5 + 3 * u, z - 20], fov=62, fog=[10, 70]), each, warm=10)


@shot(2.0)
def m8_bloodmoon(g, R):
    """BLOOD MOON: every 5th night, twice the monsters"""
    one_block_world(g, night=10, ob=1300)
    g.js(ISLAND)
    hold_time(g, 0.7)
    g.js("game.dev.player.teleport(0.5, 1, 0.5); T.dirLight('#ff2a2a', 3.0, -10, 20, -25, 0, 0, 0); T.dirLight('#ff6040', 1.4, 15, 6, 10, 0, 0, 0); T.light('#ff3020', 10, 0.5, 4, 0.5, 20, 1.2); T.light('#ffb070', 4, 0.5, 2, 3, 10, 1.5);")
    g.step(1 / 30, 5)
    g.js("""(() => { const d = game.dev; const ids = ['fogwalker', 'hollowDweller', 'hornedHowler', 'staticTower', 'knocker', 'antlerfiend'];
      ids.forEach((id, k) => { const a = k / ids.length * 6.28 + 0.4, r = 8 + (k % 2) * 3; window['__p' + k] = T.pup(id, Math.cos(a) * r, -6, Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a)), { eyes: 0xff2020 }); }); })()""")
    def each(i, u, t):
        g.js("(u) => { for (let k = 0; k < 6; k++) { const p = T.pups[window['__p' + k]]; T.set(window['__p' + k], { y: Math.min(0.9, -6 + u * 14 - k * 0.6), speed: 0.5 }); } }", u)
    R.run(lambda i, u, t: dict(p=orbit([0.5, 0, 0.5], 15 - 3 * u, 5.5 - 2 * u, 2.2 + 0.35 * u), t=[0.5, 1.8, 0.5], fov=58, fog=[18, 70, '#2a0606']), each, warm=20)


@shot(1.8)
def m9_evo(g, R):
    """EVO: a Pale Crawler EVO crawls out of the dark into the torch light"""
    x, y, z = forest_night(g)
    g.js(f"T.clearArea({x}, {y}, {z} - 10, 10, 12, 12, 'mossyTurf'); game.dev.world.flush();")
    trunks(g, x, y, z, [[-4, -8], [4, -9]])
    g.js(f"window.__m = T.pup('paleCrawler', {x}, {y}, {z} - 10, 0, {{ evo: 1 }}); T.light('#ff9a50', 3.0, {x} + 0.5, {y} + 1.5, {z} - 1.5, 8, 1.6);")
    def each(i, u, t):
        g.js(f"(u) => T.set(window.__m, {{ z: {z} - 10 + 5.5 * Math.min(1, u * 1.2), speed: u < 0.83 ? 1 : 0.1, lookPitch: 0.2 }})", u)
    R.run(lambda i, u, t: dict(p=[x + 0.3, y + 0.9, z], t=[x, y + 0.9, z - 6], fov=46, fog=[3, 20]), each, warm=10)


# ---------------------------------------------------------------- classes

@shot(4.0)
def c1_lineup(g, R):
    """all 19 classes in a row on the Hub plaza, camera tracks along; names drawn later from meta json"""
    import json
    g.step(1 / 30, 30)
    classes = g.js("T.BAL.CLASSES.map((c) => [c.id, c.name, c.color])")
    n = len(classes)
    xs = [-((n - 1) * 1.5) / 2 + k * 1.5 for k in range(n)]
    g.js("""(L) => { L.forEach(([id, name, color, x], k) => { const i = T.char(color, x, 1, 4 + (k % 2) * 0.6, 0); const c = T.chars[i]; c.armR.rotation.x = -0.2; c.armL.rotation.x = 0.1; }); T.light('#ffd8a0', 5, 0, 5, 8, 30, 1); }""", [[c[0], c[1], c[2], xs[k]] for k, c in enumerate(classes)])
    def each(i, u, t):
        g.js("(t) => T.chars.forEach((c, k) => { c.head.rotation.y = Math.sin(t * 1.3 + k) * 0.25; c.armL.rotation.x = Math.sin(t * 2 + k) * 0.15; })", t)
    meta = "JSON.stringify(T.chars.map((c) => { const p = c.group.position; return T.project(p.x, p.y + 2.35, p.z); }))"
    x0, x1 = xs[0] + 2.5, xs[-1] - 2.5
    R.run(lambda i, u, t: dict(p=[x0 + (x1 - x0) * u, 2.0, 8.2], t=[x0 + (x1 - x0) * u + 0.8, 1.9, 4], fov=56, follow=[x0 + (x1 - x0) * u, 1, 11]), each, warm=10, meta=meta)
    json.dump({'classes': classes, 'frames': [json.loads(m) for m in R.meta]}, open(os.path.join(OUT, 'c1_lineup.json'), 'w'))


def power_setup(g, cls, color, t=0.62):
    P = wild_world(g, 31, False, t)
    hold_time(g, t)
    x, y, z = [int(v) for v in P]
    g.js(f"""(() => {{ const d = game.dev, w = d.world, B = d.blockNum;
      T.clearArea({x}, {y}, {z} - 14, 22, 16, 22, 'mossyTurf');
      for (const [a, b, h] of [[-8, -14, 4], [9, -17, 5], [-15, -6, 3], [14, -4, 2], [4, -22, 6]]) for (let k = 0; k < h; k++) w.set({x} + a, {y} + k, {z} + b, B('cobble'));
      w.flush(); d.player.teleport({x} + 0.5, {y}, {z} + 0.5); d.player.yaw = 0; d.player.pitch = -0.1; d.setClass('{cls}'); d.classPowers.reset();
      d.player.char.group.visible = false; const ci = T.char('{color}', {x} + 0.5, {y}, {z} + 0.5, Math.PI); const c = T.chars[ci]; c.armR.rotation.x = -1.45; c.armR.rotation.z = 0.15; }})()""")
    g.step(1 / 30, 20)
    return x, y, z


def spawn_ring(g, x, y, z, spots, ids=('fogwalker', 'hornedHowler', 'antlerfiend', 'knocker', 'trailkeeper', 'paleCrawler')):
    g.js(f"""(() => {{ const d = game.dev; {spots}.forEach(([a, b], k) => {{ const m = d.spawnAt({list(ids)}[k % {len(ids)}], {x} + 0.5 + a, {y} + 1, {z} + 0.5 + b); if (m) {{ m.hp = m.maxHp = 50000; }} }}); }})()""")


def cast_shot(g, R, cls, color, spots, camp, camt, lead=12, pitch=-0.1):
    x, y, z = power_setup(g, cls, color)
    spawn_ring(g, x, y, z, spots)
    g.js(f"(() => {{ const d = game.dev; d.player.pitch = {pitch}; }})()")
    g.step(1 / 30, 3)
    cast = {'done': False}
    def each(i, u, t):
        if i == -lead and not cast['done']:
            cast['done'] = True
            print('  cast', g.js("game.dev.classPowers.cast()"))
        g.js(f"(() => {{ const d = game.dev; d.player.teleport({x} + 0.5, {y}, {z} + 0.5); d.player.yaw = 0; d.player.pitch = {pitch}; d.player.char.group.visible = false; game.run.hp = 999; }})()")
    R.run(lambda i, u, t: dict(p=[x + camp[0] + camp[3] * u, y + camp[1], z + camp[2]], t=[x + camt[0], y + camt[1], z + camt[2]], fov=55, fog=[20, 80]), each, warm=lead + 2)


@shot(1.3)
def p1_storm(g, R):
    cast_shot(g, R, 'stormcaller', '#3a4f9a', [[-1.5, -11], [1.6, -12.5], [-0.2, -13.5], [2.5, -15], [-3, -17]], [4.5, 2.6, 3.5, -1.0], [0, 3.5, -12], lead=14, pitch=-0.12)


@shot(1.3)
def p2_bulwark(g, R):
    cast_shot(g, R, 'bulwark', '#2f6fb0', [[-2, -7], [1.5, -8], [0, -9], [3, -6.5]], [5.5, 2.2, 3.5, -1.0], [0, 1.8, -4], lead=28, pitch=-0.08)


@shot(1.3)
def p3_wolf(g, R):
    cast_shot(g, R, 'beastmaster', '#8a5a3a', [[-1, -8], [2, -9]], [4.5, 1.6, 1.5, -0.8], [0, 1.0, -5], lead=24, pitch=-0.08)


@shot(1.3)
def p4_dome(g, R):
    cast_shot(g, R, 'chronist', '#b08a3f', [[-3, -5], [3, -4], [0, -8], [4, -7], [-5, -8]], [9, 7, 9, -1.5], [0, 0, -3], lead=40, pitch=-0.08)


@shot(1.3)
def p5_alch(g, R):
    cast_shot(g, R, 'alchemist', '#7a3fb0', [[-1.5, -9], [1.6, -10.5], [0, -11]], [4, 2.4, 2.5, -0.8], [0, 1.5, -9], lead=26, pitch=-0.05)


# ---------------------------------------------------------------- finale

@shot(3.0)
def f1_quiet(g, R):
    """quiet: you alone by the One Block at night... two eyes in the fog"""
    one_block_world(g, night=4, ob=900)
    g.js(ISLAND)
    hold_time(g, 0.66)
    g.js("""(() => { const d = game.dev; d.player.teleport(0.5, -30, 0.5); d.obGlow.visible = true;
      const ci = T.char('#4f7cac', 1.6, 0, 2.6, Math.PI * 0.85); window.__m = T.pup('knocker', -3.5, -0.5, -17, 0.15, {});
      T.light('#ffb070', 2.2, 1.6, 2.2, 3.6, 7, 1.5); })()""")
    def each(i, u, t):
        g.js("(u) => T.set(window.__m, { speed: 0, z: -17 + u * 1.2 })", u)
    R.run(lambda i, u, t: dict(p=[3.2 - 0.6 * u, 2.2, 6.5 - 1.4 * u], t=[-0.8, 1.4, -8], fov=50, fog=[6, 26]), each, warm=20)


@shot(0.9)
def f2_reveal(g, R):
    """the quick reveal: it's right there"""
    x, y, z = forest_night(g)
    g.js(f"T.clearArea({x}, {y}, {z} - 8, 8, 10, 10, 'mossyTurf'); game.dev.world.flush();")
    moon(g, x, y, z)
    g.js(f"window.__m = T.pup('knocker', {x}, {y}, {z} - 3.2, 0, {{}}); T.light('#ffb070', 3.0, {x} + 0.6, {y} + 1.8, {z} - 0.6, 6, 1.5);")
    def each(i, u, t):
        g.js(f"(u) => T.set(window.__m, {{ z: {z} - 3.2 + 1.2 * u, speed: 0, attack: Math.min(1, u * 1.6), lookPitch: 0.15 }})", u)
    R.run(lambda i, u, t: dict(p=[x + 0.1, y + 1.7, z], t=[x, y + 2.1, z - 3], fov=55, fog=[4, 20]), each, warm=10)

for _n in ['m1_watcher', 'm2_knocker', 'm3_breath', 'm4_stiltskull', 'm5_antler', 'm6_mimic', 'm7_giant', 'm9_evo', 'f2_reveal']:
    SHOTS[_n][1].forest = True

SHOT_ORDER = ['s01_block', 's02_hub', 's04_island', 's05_village', 's06_cave', 's07_cinder', 's08_defence', 's09_guns', 's10_guards', 's11_creative', 'm1_watcher', 'm2_knocker', 'm3_breath', 'm4_stiltskull', 'm5_antler', 'm6_mimic', 'm7_giant', 'm8_bloodmoon', 'm9_evo', 'c1_lineup', 'p1_storm', 'p2_bulwark', 'p3_wolf', 'p4_dome', 'p5_alch', 'f1_quiet', 'f2_reveal']

if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--all' in sys.argv:
        names = SHOT_ORDER
    with sync_playwright() as p:
        g = None
        for idx, name in enumerate(names):
            dur, fn = SHOTS[name]
            t0 = time.time()
            if g is None:
                g = Game(p)
                g.js('T.calm()')
            R = Rec(g, name, dur)
            fn(g, R)
            R.sheet()
            print(name, 'frames', len(R.saved), 'in %.0fs' % (time.time() - t0), 'errors', g.errs[:4], flush=True)
            g.errs.clear()
            nxt = names[idx + 1] if idx + 1 < len(names) else None
            # shots in the same night forest share one browser (the world is already made)
            if not (nxt and getattr(SHOTS[nxt][1], 'forest', False) and getattr(fn, 'forest', False)):
                g.close()
                g = None
