# 💾 v20 C: place every defence + Sparkdust + rails + a minecart, save, rejoin in a NEW browser with the same saved data, compare.
# Needs a running build: npx vite build && npx vite preview --port 5241, then: python3 one-block/tools/test_persistence.py [oneblock wild cinder]
import sys, json
from playwright.sync_api import sync_playwright
URL = 'http://localhost:5241/one-block/'
BUILD = """(() => { const d = game.dev, w = d.world, B = d.blockNum, P = d.player.pos; game.god = true; game.noSpawn = true;
  const x0 = Math.floor(P.x) + 3, z0 = Math.floor(P.z) + 3; let y = Math.floor(P.y);
  for (let a = -1; a <= 12; a++) for (let b = -1; b <= 8; b++) { w.set(x0 + a, y - 1, z0 + b, B('cobble')); for (let h = 0; h < 4; h++) w.set(x0 + a, y + h, z0 + b, 0); }
  w.set(x0, y, z0, B('laserEmitter')); w.set(x0 + 5, y, z0, B('laserEmitter'));
  w.set(x0, y, z0 + 2, B('laserHot')); w.set(x0 + 4, y, z0 + 2, B('laserHot'));
  w.set(x0 + 7, y, z0, B('sentry')); w.set(x0 + 9, y, z0, B('tesla')); w.set(x0 + 11, y, z0, B('motionLight')); w.set(x0 + 11, y, z0 + 2, B('radar'));
  w.set(x0 + 7, y, z0 + 4, B('secCamera')); game.run.cams[`${x0 + 7},${y},${z0 + 4}`] = { yaw: 1.2 };
  w.set(x0 + 9, y, z0 + 4, B('keypadDoor')); w.set(x0 + 9, y + 1, z0 + 4, B('keypadDoorUp')); game.run.doors[`${x0 + 9},${y},${z0 + 4}`] = { code: '4242', openUntil: 0 };
  w.set(x0, y, z0 + 6, B('lever')); for (let a = 1; a <= 3; a++) w.set(x0 + a, y, z0 + 6, B('sparkdust')); w.set(x0 + 4, y, z0 + 6, B('sparkLamp'));
  for (let a = 6; a <= 11; a++) w.set(x0 + a, y, z0 + 7, B('rail'));
  d.simulate(0.3); game.dev.useBlock({ x: x0, y, z: z0 + 6, num: B('lever') }); d.simulate(0.3);
  game.dev.rails.placeCart(x0 + 8, y, z0 + 7);
  window.__at = [x0, y, z0]; return [x0, y, z0]; })()"""
CHECK = """(([x0, y, z0]) => { const d = game.dev, w = d.world, N = (a, b, c) => d.blockNames[w.get(a, b, c)];
  return { defences: d.defences.items.size, beams: d.defences.beams.length, hotBeam: d.defences.beams.some((b) => b.hot), lever: N(x0, y, z0 + 6), wire: N(x0 + 2, y, z0 + 6), lamp: N(x0 + 4, y, z0 + 6),
    carts: d.rails.carts.length, keypad: game.run.doors[`${x0 + 9},${y},${z0 + 4}`]?.code, cam: !!game.run.cams[`${x0 + 7},${y},${z0 + 4}`], sentry: N(x0 + 7, y, z0) }; })"""
def page(p, state=None):
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = b.new_context(viewport={'width': 400, 'height': 250}, storage_state=state)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.add_init_script("localStorage.setItem('one-block-settings', JSON.stringify({ wildDist: 2, low: true })); window.__pauseRAF = false; { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { if (window.__pauseRAF) window.__pending = f; else f(t); }); }")
    pg.goto(URL, timeout=120000)
    pg.wait_for_function('window.game && window.game.dev', timeout=120000)
    pg._ctx = ctx
    return b, pg, errs
with sync_playwright() as p:
    for mode in sys.argv[1:] or ['oneblock', 'wild', 'cinder']:
        b, pg, errs = page(p)
        if mode == 'oneblock':
            wid = pg.evaluate("(() => { localStorage.setItem('one-block-worlds', JSON.stringify({ easy: [{ id: 'ob', mode: 'oneblock', name: 'T', night: 0, stage: 0, blocks: 0, last: 1 }], hard: [] })); game.startRun('easy', 'ob'); return 'ob'; })()")
        else:
            wid = pg.evaluate("game.dev.newWild(" + ('31' if mode == 'wild' else '32') + ")")
        pg.wait_for_timeout(2000); pg.evaluate("window.__pauseRAF = true"); pg.wait_for_timeout(300)
        if mode != 'oneblock': pg.evaluate("(() => { const d = game.dev; d.wildApi().preload(d.player.pos, 2); d.world.flush(); })()")
        if mode == 'cinder':
            print('cinder', pg.evaluate("(() => { const d = game.dev; d.travel('cinder'); d.wildApi().preload(d.player.pos, 2); d.world.flush(); d.simulate(0.3); return [game.run.dim, d.player.pos.toArray().map(Math.round)]; })()"), flush=True)
        at = pg.evaluate(BUILD)
        before = pg.evaluate(CHECK, at); print(mode, 'built', before, 'mode', pg.evaluate('game.mode'), flush=True); pg.on('dialog', lambda d: d.accept())
        pg.evaluate("game.leaveRun()"); pg.wait_for_timeout(800)
        state = pg._ctx.storage_state(); b.close()  # a brand-new browser with the same saved data = rejoining
        b, pg, errs2 = page(p, state)
        pg.evaluate("w => game.startRun('easy', w)", wid)
        pg.wait_for_timeout(2500); pg.evaluate("window.__pauseRAF = true"); pg.wait_for_timeout(300)
        pg.evaluate("(() => { const d = game.dev; if (d.wildApi()) { d.wildApi().preload(d.player.pos, 2); d.world.flush(); } d.simulate(0.5); })()")
        after = pg.evaluate(CHECK, at)
        print(mode, 'dim', pg.evaluate("game.run.dim || 'over'"), '\n  before', before, '\n  after ', after, '\n  SAME' if before == after else '\n  DIFFERENT', 'errors', errs + errs2, flush=True)
        b.close()
