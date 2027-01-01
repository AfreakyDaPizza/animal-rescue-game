"""Animal Rescue trailer: every shot as a small script.
  python3 shots.py NAME [NAME ...] [--preview] [--all]
Frames go to $AR_SHOTS (default docs/trailer/shots/ar)/NAME/0000.jpg ...  (30 fps, 1920x1080)
--preview grabs only every 6th frame and writes a contact sheet NAME.jpg next to the folders.
Needs the dev server:  npx vite --port 5262 --strictPort   (from the repo root)
Each shot is its own fresh page load (so one shot can't break the next).
The camera can be a Python function (i, u, t) -> dict(p, t, fov) or a JS arrow function string
'(u, t, P) => ({ p: [...], t: [...], fov })' evaluated in the page every frame (P = ranger feet [x, y, z]).
"""
import os, sys, math, base64, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import Game, sync_playwright
from save import SAVE

OUT = os.environ.get('AR_SHOTS', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'shots', 'ar'))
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
    if u <= keys[0][0]:
        return list(keys[0][1])
    for (u0, a), (u1, b) in zip(keys, keys[1:]):
        if u <= u1:
            return lerp(a, b, e((u - u0) / (u1 - u0 or 1)))
    return list(keys[-1][1])


def orbit(c, r, h, a):
    return [c[0] + math.cos(a) * r, c[1] + h, c[2] + math.sin(a) * r]


def lg(*a):
    print('  ', time.strftime('%X'), *a, flush=True)


class Rec:
    def __init__(self, g, name, dur):
        self.g, self.name, self.n = g, name, int(round(dur * FPS))
        self.dir = os.path.join(OUT, name)
        os.makedirs(self.dir, exist_ok=True)
        for f in os.listdir(self.dir):
            os.remove(os.path.join(self.dir, f))
        self.saved = []

    def run(self, cam, each=None, warm=0):
        g = self.g
        g.cine(True)
        js_cam = isinstance(cam, str)
        if js_cam:
            g.js(f"window.__jscam = {cam}; true")
        for i in range(-warm, self.n):
            u = max(0, i) / max(1, self.n - 1)
            t = i / FPS
            if each:
                each(i, u, t)
            want = i >= 0 and (not PREVIEW or i % 6 == 0 or i == self.n - 1)
            if js_cam:
                u64 = g.pg.evaluate("""([u, t, want]) => { const k = window.__jscam(u, t, T.pos()); k.fov ||= 55; window.__cam = k; __step(1 / 30);
                    return want ? game.renderer.domElement.toDataURL('image/jpeg', 0.93) : null; }""", [u, t, want])
            else:
                k = cam(max(0, i), u, t)
                k.setdefault('fov', 55)
                u64 = g.pg.evaluate("""([k, want]) => { window.__cam = k; __step(1 / 30); return want ? game.renderer.domElement.toDataURL('image/jpeg', 0.93) : null; }""", [k, want])
            if want:
                fn = os.path.join(self.dir, '%04d.jpg' % i)
                open(fn, 'wb').write(base64.b64decode(u64.split(',', 1)[1]))
                self.saved.append(fn)

    def game_cam(self, each=None, warm=0, hud=False):
        """film through the game's own camera (rides, boss fights, other worlds)"""
        g = self.g
        g.cine(not hud)
        g.js('window.__cam = null')
        for i in range(-warm, self.n):
            u = max(0, i) / max(1, self.n - 1)
            if each:
                each(i, u, i / FPS)
            want = i >= 0 and (not PREVIEW or i % 6 == 0 or i == self.n - 1)
            u64 = g.pg.evaluate("(want) => { __step(1 / 30); return want ? game.renderer.domElement.toDataURL('image/jpeg', 0.93) : null; }", want)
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


def walk(g, key='KeyW', on=True):
    g.js(f"T.key('{key}', {str(on).lower()})")


# ---------------------------------------------------------------- shots: the Hub

@shot(3.4)
def h1_hub(g, R):
    """opening: crane over the round Hub + the big wooden ring deck, toward the biome gate"""
    g.js("T.tp(0, 9, 0, 0)")
    R.run(lambda i, u, t: dict(p=path([(0, [-40, 58, 108]), (1, [-16, 30, 60])], u, lambda v: v), t=path([(0, [0, 0, 26]), (1, [0, 3, 2])], u, lambda v: v), fov=52, fog=[160, 420]), warm=20)


@shot(2.6)
def h2_ranger(g, R):
    """the ranger walks out of the Hub gate into Biome 1, camera trails at the side"""
    g.js("T.tp(1, 6, 0, 0)")
    g.step(1 / 30, 10)
    walk(g)
    R.run("(u, t, P) => ({ p: [P[0] + 3.4 - 1.0 * u, P[1] + 1.5 + 0.3 * u, P[2] + 4.2 - 0.8 * u], t: [P[0] - 0.6, P[1] + 1.6, P[2] - 6], fov: 50 })", warm=15)
    walk(g, on=False)


@shot(2.8)
def z1_zoo(g, R):
    """the Safety Zoo: pets with mutation auras, slow orbit"""
    g.js("T.tp(-3, 11, 0, 0)")
    R.run(lambda i, u, t: dict(p=orbit([0, 0, 23.5], 15 - 1.5 * u, 7 - 1.5 * u, 1.3 + 0.5 * u), t=[0, 1.4, 23.5], fov=50, bloom=0.35), warm=30)


@shot(2.2)
def m1_machines(g, R):
    """the Happy Machines row, dolly along"""
    g.js("T.tp(-10, 22, 0, 0)")
    R.run(lambda i, u, t: dict(p=[-11.5, 3.4 - 0.4 * u, 14 + 12 * u], t=[-17, 1.8, 20 + 12 * u], fov=52, bloom=0.4), warm=30)


@shot(2.2)
def t1_train(g, R):
    """the Training Zone: treadmill + student desk (Lv 21 Starfall Heights)"""
    g.js("T.tp(-19.5, 11, 0, 0)")
    R.run(lambda i, u, t: dict(p=[-9 - 4 * u, 5.5, 17.5 - 0.5 * u], t=[-20, 1.2, 5], fov=50, bloom=0.15), warm=30)


@shot(2.6)
def y1_hydra(g, R):
    """the Hydra Dragon (Divine) close-up on the Safety Zoo"""
    g.js("T.tp(-3, 11, 0, 0)")
    g.step(1 / 30, 20)
    g.js("game.hub.plot.pets.forEach((e) => { if (e.pet.name !== 'Hydra Dragon') e.group.visible = false; }); window.__preRender = () => game.hub.plot.pets.forEach((e) => { if (e.pet.name !== 'Hydra Dragon') e.group.visible = false; }); true")
    R.run("""(u, t, P) => { const e = game.hub.plot.pets.find((x) => x.pet.name === 'Hydra Dragon'); const c = e ? e.group.position : { x: 0, y: 0, z: 23.5 };
        const a = 2.2 + u * 0.6; return { p: [c.x + Math.cos(a) * 8, c.y + 3.5, c.z + Math.sin(a) * 8], t: [c.x, c.y + 2.2, c.z], fov: 45, bloom: 0.4 }; }""", warm=30)


# ---------------------------------------------------------------- shots: rescue

PANDA = """(() => { const w = game.spawnPet('Giant Panda', 0); w.rarity = 'Legendary'; window.__w = w; w.group.position.set(__X__, 0, __Z__); return !!w; })()"""


@shot(2.4)
def r1_find(g, R):
    """Biome 1: the ranger finds a wild panda and borrows it (E) - it hops onto the ranger's head"""
    g.js("T.tp(-6, -51.5, 0, 0)")
    g.js(PANDA.replace('__X__', '-6').replace('__Z__', '-54.5'))
    g.step(1 / 30, 15)
    g.js("(() => { window.__wp = () => { if (window.__w && window.__w.group.parent) window.__w.group.position.set(-6, 0, -54.5); }; T.onPre = window.__wp; return true; })()")

    def each(i, u, t):
        if i == 30:
            g.js("T.onPre = null; T.tap('KeyE')")
    R.run("(u, t, P) => ({ p: [-6 + 6.5 - 0.8 * u, 2.2 + 0.3 * u, -52.2 + 0.5 * u], t: [-6, 1.7, -53.2], fov: 48 })", each=each, warm=5)


@shot(2.6)
def r2_chase(g, R):
    """borrowed the panda, running home, the Lumberjack boss chasing right behind"""
    g.js("T.tp(-6, -56, 0, 0)")
    g.js(PANDA.replace('__X__', '-6').replace('__Z__', '-58'))
    g.step(1 / 30, 10)
    g.js("T.tap('KeyE')")
    g.step(1 / 30, 5)
    g.js("T.face(Math.PI)")
    print('carrying', g.js("!!game.rescue.carrying"))
    g.js("T.chaseBoss(0, 5)")
    walk(g)
    R.run("(u, t, P) => ({ p: [P[0] + 3.0, P[1] + 1.5, P[2] + 7 - 1 * u], t: [P[0] - 0.5, P[1] + 2.2, P[2] - 4], fov: 52 })", warm=20)
    walk(g, on=False)


@shot(2.4)
def r3_home(g, R):
    """carrying the panda through the Hub gate (rescue!)"""
    g.js("T.tp(0, -12, 0, 0)")
    g.js(PANDA.replace('__X__', '0').replace('__Z__', '-14'))
    g.step(1 / 30, 10)
    g.js("T.tap('KeyE')")
    g.step(1 / 30, 5)
    g.js("T.face(Math.PI)")
    walk(g)
    R.run("(u, t, P) => ({ p: [P[0] + 0.9, P[1] + 1.3 + 0.4 * u, P[2] + 5.5 + 0.5 * u], t: [P[0], P[1] + 2.0, P[2]], fov: 50 })", warm=5)
    walk(g, on=False)


# ---------------------------------------------------------------- shots: biomes

def biome_fly(cx, z0, z1, y0, y1, fov=55):
    return lambda i, u, t: dict(p=[cx + 6 - 12 * u, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u], t=[cx, y1 - 6, z1 - 30], fov=fov, fog=[90, 300])


@shot(1.8)
def b1_beach(g, R):
    """Biome 2 Polluted Ocean beach"""
    g.js("T.tp(0, -120, 0, 0)")
    R.run(biome_fly(0, -95, -110, 9, 6), warm=30)


@shot(1.8)
def b2_arctic(g, R):
    """Biome 4 Arctic Meltdown"""
    g.js("T.tp(0, -290, 0, 0)")
    R.run(biome_fly(0, -265, -280, 10, 7), warm=30)


@shot(1.8)
def b3_mountain(g, R):
    """Biome 6 Mining Mountain"""
    g.js("T.tp(0, -440, 0, 0)")
    R.run(biome_fly(0, -420, -436, 14, 10), warm=30)


@shot(1.8)
def b4_kingdom(g, R):
    """Biome 7 Enchanted Kingdom (sky island)"""
    g.js("game.openKingdom(); true")
    g.step(1 / 30, 5)
    g.js("T.tp(0, -540, 13, 0)")
    R.run(biome_fly(0, -525, -545, 22, 19), warm=40)


@shot(1.8)
def b5_tundra(g, R):
    """Biome 8 Winter Tundra"""
    g.js("game.tundra.go(); true")
    g.step(1 / 30, 30)
    R.run("(u, t, P) => ({ p: [P[0] + 6 - 12 * u, P[1] + 9, P[2] + 8 - 10 * u], t: [P[0], P[1] + 2, P[2] - 40], fov: 55, fog: [90, 320] })", warm=30)


@shot(1.8)
def b6_godfall(g, R):
    """Biome 9 Godfall (opens Jan 3rd; opened early for the render)"""
    g.js("game.celestial.go('godfall'); true")
    g.step(1 / 30, 30)
    R.run("(u, t, P) => ({ p: [P[0] + 5 - 10 * u, P[1] + 6, P[2] + 6 - 8 * u], t: [P[0], P[1] + 8, P[2] - 50], fov: 55, fog: [90, 320] })", warm=30)


# ---------------------------------------------------------------- shots: bosses + modes

@shot(2.2)
def x1_mammoth(g, R):
    """the Ice Mammoth boss stomping across the Winter Tundra"""
    g.js("game.tundra.go(); true")
    g.step(1 / 30, 30)
    g.js("(() => { const P = game.camera.position; const b = T.boss(7); window.__mz = [P.x, P.z]; b.group.position.set(P.x, b.group.position.y, P.z - 8); b.mode = 'return'; T.tp(P.x + 6, P.z + 4, 0, 0); return true; })()")
    g.step(1 / 30, 20)
    R.run("""(u, t, P) => { const b = T.boss(7).group.position; return { p: [b.x + 7 - 3 * u, b.y + 2.0, b.z - 20 + 2 * u], t: [b.x, b.y + 5, b.z], fov: 50, fog: [90, 320] }; }""", warm=5)


@shot(2.6)
def x2_titan(g, R):
    """Titan Peaks: the Mountain Titan rises out of the rocks"""
    g.js("game.titan.start(); true")
    g.step(1 / 30, 10)
    st = g.js("game.titan.status()")
    print('titan', st)
    s = st['site']
    g.js(f"T.tp({s['x']}, {s['z'] + 14}, {s.get('y', 0)}, 0)")
    g.step(1 / 30, 20)
    g.js("game.titan.rise()")
    g.step(1 / 30, 120)
    g.js("game.titan.smash()")
    print('titan', g.js("game.titan.status()"))
    x, y, z = s['x'], s.get('y', 0), s['z']
    R.run(lambda i, u, t: dict(p=[x + 11 - 2 * u, y + 15 - 3 * u, z + 11 - 2 * u], t=[x, y + 5 + 2 * u, z], fov=55, fog=[90, 320]), warm=5)


@shot(2.4)
def x3_lab(g, R):
    """the Laboratory boss arena: Mutated Scientist Poacher"""
    g.js("game.lab.god = true; game.lab.start(); true")
    g.step(1 / 30, 20)
    g.js("(() => { const b = game.lab.fight.group.position; T.tp(b.x + 2, b.z + 14, 0); T.faceTo(b.x, b.z); return true; })()")
    g.step(1 / 30, 40)
    print('lab', g.js("[game.lab.fight.phase, game.lab.fight.group.position.toArray(), T.cpos()]"))
    R.run("""(u, t, P) => { const b = game.lab.fight.group.position; return { p: [P[0] + 4 - 2 * u, P[1] + 2.2, P[2] + 5], t: [b.x, b.y + 3.5, b.z], fov: 52 }; }""", warm=5)


@shot(2.4)
def x4_reaper(g, R):
    """the Pumpkin Reaper Dragon"""
    g.js("game.openHalloween(); game.reaper.goto(); true")
    for k in range(60):
        g.step(1 / 30, 10)
        if g.js("typeof game.reaper.hurt(0) === 'number'"):
            print('reaper fight after', k * 10)
            break
    g.step(1 / 30, 15)
    R.game_cam(warm=30)


@shot(2.4)
def x5_dim(g, R):
    """Krampus' Dimension"""
    g.js("game.state.krampusDimEarly = true; game.dim.village(); true")
    for _ in range(12):
        g.step(1 / 30, 10)
    print('dim', g.js("game.dim.now()"))
    R.game_cam(warm=30)


@shot(2.4)
def x6_rodeo(g, R):
    """Catch & Tame: the in-game intro movie (riding a horse, animals stampeding out of the old lab)"""
    g.js("game.rodeo.intro(); true")
    for _ in range(8):
        g.step(1 / 30, 50)
    R.game_cam(warm=0)


# ---------------------------------------------------------------- shots: New Year dragon update

@shot(2.6)
def n1_ride(g, R):
    """Resolution List event: riding a dragon over the Hub, fireworks in the sky"""
    g.js("game.newYear.start(600); game.newYear.sky(Date.now() + 600000); true")
    g.step(1 / 30, 10)
    g.js("T.tp(0, 50, 0, Math.PI)")
    g.step(1 / 30, 5)
    print('mount', g.js("game.newYear.mount()"))
    g.step(1 / 30, 10)
    walk(g)
    R.run("(u, t, P) => { const c = T.cpos(); return { p: [c[0] + 6 - 3 * u, c[1] + 1.5, c[2] + 7 - 2 * u], t: [c[0], c[1] - 0.5, c[2] - 2], fov: 52 }; }", warm=20)
    walk(g, on=False)


@shot(2.4)
def n2_wisher(g, R):
    """the Dragon Wisher floating over the south road"""
    g.js("game.newYear.start(600); game.newYear.sky(Date.now() + 600000); T.tp(0, 40, 0, Math.PI); true")
    R.run(lambda i, u, t: dict(p=[6 - 8 * u, 5 + 1.5 * u, 40 + 2 * u], t=[0, 8.5, 52], fov=50, bloom=0.45), warm=30)


@shot(2.8)
def n3_wings(g, R):
    """Celestial Dragon Wings + Starlight Comet Trail: glide over the Hub"""
    g.js("game.wingsUpdate.giveAll(); T.tp(0, 60, 26, Math.PI); true")
    g.step(1 / 30, 3)
    g.js("T.key('Space', true); T.key('KeyW', true)")
    R.run("(u, t, P) => { const c = T.cpos(); return { p: [c[0] + 5.5 - 2 * u, c[1] + 0.2, c[2] - 3.5 + 1 * u], t: [c[0], c[1] - 1.0, c[2] + 1], fov: 52 }; }", warm=15)
    g.js("T.key('Space', false); T.key('KeyW', false)")


@shot(2.4)
def n4_fireworks(g, R):
    """New Year Sky at night over the Hub (soft fireworks)"""
    g.js("game.dayNight.offset = -52000; game.newYear.sky(Date.now() + 600000); T.tp(0, 9, 0, 0); true")
    R.run(lambda i, u, t: dict(p=[-10 + 8 * u, 16 + 2 * u, 92], t=[0, 20 + 3 * u, 10], fov=55, fog=[160, 420]), warm=60)


@shot(2.4)
def a1_abuse(g, R):
    """Admin Abuse (Sunday live event): golden presents rain on the Hub"""
    g.js("game.aa.start('2027-01-03'); true")
    g.step(1 / 30, 10)
    g.js("game.aa.skip(538); T.tp(0, 9, 0, 0); true")
    g.step(1 / 30, 30)
    print('aa', g.js("JSON.stringify(game.aa.status()).slice(0, 200)"))
    R.run(lambda i, u, t: dict(p=orbit([0, 0, 24], 24 - 3 * u, 9 - 1.5 * u, 1.9 + 0.35 * u), t=[0, 1.5, 22], fov=55, fog=[160, 420], bloom=0.35), warm=90)


# ---------------------------------------------------------------- runner

def run(names):
    save = SAVE()
    for name in names:
        dur, fn = SHOTS[name]
        t0 = time.time()
        print('shot', name, flush=True)
        with sync_playwright() as p:
            g = Game(p, save=save)
            R = Rec(g, name, dur)
            try:
                fn(g, R)
            finally:
                if R.saved:
                    R.sheet()
                if g.errs:
                    print('  errors:', g.errs[:6])
                g.close()
        print(f'  done {name} {len(R.saved)} frames {time.time() - t0:.0f}s', flush=True)


if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--all' in sys.argv:
        names = list(SHOTS)
    run(names)
