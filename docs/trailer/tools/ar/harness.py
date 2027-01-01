"""Deterministic Animal Rescue renderer for the trailer (the One Block one is ../harness.py).
Opens the game in headless Chromium (GPU through WSL D3D12), replaces requestAnimationFrame /
performance.now / Date.now with a virtual clock, skips the intro + start screen, and lets a shot
script step the game a fixed dt per frame and film it with its own cinematic camera
(the player's camera is left alone, so the game keeps working underneath)."""
import os, json, base64
from playwright.sync_api import sync_playwright  # noqa: F401  (re-exported for shots.py)

URL = os.environ.get('AR_URL', 'http://localhost:5262/')
W, H = int(os.environ.get('AR_W', 1920)), int(os.environ.get('AR_H', 1080))
HERE = os.path.dirname(os.path.abspath(__file__))
# a fixed "now" so the real-clock day/night and the dated events are the same every render
START = os.environ.get('AR_DATE', '2027-01-01T12:11:00')  # :11 = bright day, inside the :10-:20 Resolution List hour

INIT = r"""
(() => {
  const SAVE = __SAVE__;
  if (SAVE) localStorage.setItem('animal-rescue-save-v1', JSON.stringify(SAVE));
  localStorage.setItem('animal-rescue-zoom', '5');
  localStorage.setItem('animal-rescue-quality', '3');
  sessionStorage.setItem('animal-rescue-skip-intro', '1');
  let vt = 0; const q = [];
  const D0 = new Date(__START__).getTime();
  const RD = Date;
  performance.now = () => vt;
  class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(D0 + vt); } static now() { return D0 + vt; } }
  window.Date = FD;
  let rid = 0;
  window.requestAnimationFrame = (f) => { rid++; q.push([rid, f]); return rid; };
  window.cancelAnimationFrame = (id) => { const i = q.findIndex((e) => e[0] === id); if (i >= 0) q.splice(i, 1); };
  // timers run on the virtual clock too (the game uses setTimeout for teleports / cutscene steps)
  const timers = []; let tid = 1e6;
  window.setTimeout = (f, ms = 0, ...a) => { const id = ++tid; timers.push({ id, at: vt + (ms || 0), f: () => (typeof f === 'function' ? f(...a) : 0) }); return id; };
  window.clearTimeout = (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); };
  window.setInterval = (f, ms = 0, ...a) => { const id = ++tid; const iv = { id, every: Math.max(16, ms || 0) }; iv.at = vt + iv.every; iv.f = () => { f(...a); iv.at = vt + iv.every; timers.push(iv); }; timers.push(iv); return id; };
  window.clearInterval = window.clearTimeout;
  const runTimers = () => { for (let guard = 0; guard < 500; guard++) { let k = -1; for (let i = 0; i < timers.length; i++) if (timers[i].at <= vt && (k < 0 || timers[i].at < timers[k].at)) k = i; if (k < 0) break; const t = timers.splice(k, 1)[0]; try { t.f(); } catch (e) { console.error(e); } } };
  window.__step = (dt) => { vt += dt * 1000; runTimers(); if (window.__pre) { try { window.__pre(dt); } catch (e) { console.error(e); } } const cbs = q.splice(0); for (const [, f] of cbs) { try { f(vt); } catch (e) { console.error(e); } } };
  window.__vt = () => vt;
  window.__cam = null;
  window.__hookRender = () => {
    const r = game.renderer, scn = game.scene;
    if (r.__hooked) return; r.__hooked = true;
    const cine = new game.camera.constructor(55, innerWidth / innerHeight, 0.1, 4000);
    window.__cine = cine;
    const orig = r.render.bind(r);
    r.render = (s, c) => {
      const k = window.__cam;
      if (k && c && c.isPerspectiveCamera && (s === scn || k.any)) {
        cine.position.set(...k.p); cine.up.set(0, 1, 0); cine.lookAt(...k.t);
        if (k.roll) cine.rotateZ(k.roll);
        cine.fov = k.fov || 55; cine.aspect = innerWidth / innerHeight; cine.far = k.far || 4000; cine.near = k.near || 0.1;
        cine.updateProjectionMatrix(); cine.updateMatrixWorld(true);
        // keep the scene's camera-relative stuff (sky dome, far culling) where the cinematic camera is
        c = cine;
        if (k.fog && s.fog) { s.fog.near = k.fog[0]; s.fog.far = k.fog[1]; }
        if (k.bloom !== undefined && game.bloomPass) game.bloomPass.strength = k.bloom;
        if (!k.labels) { if (!s.__lbl || s.__lblT !== Math.floor(performance.now() / 1000)) { s.__lblT = Math.floor(performance.now() / 1000); s.__lbl = []; s.traverse((o) => { if (o.isSprite && o.userData.setLines) s.__lbl.push(o); }); } for (const o of s.__lbl) o.visible = false; }
        if (window.__preRender) window.__preRender(k);
      }
      return orig(s, c);
    };
  };
  const st = document.createElement('style');
  st.textContent = `html.cine body > *:not(canvas) { display: none !important; } html.cine canvas { display:block !important } #start, #device-chooser, #loading { display: none !important; }`;
  const addSt = () => (document.head || document.documentElement).appendChild(st); if (document.documentElement) addSt(); else document.addEventListener('DOMContentLoaded', addSt);
})();
"""


def gpu_args():
    return ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required',
            '--gpu-program-cache-size-kb=2097152', '--gpu-disk-cache-size-kb=2097152']


class Game:
    def __init__(self, p, save=None, gpu=os.environ.get('AR_GPU', '1') == '1'):
        env = dict(os.environ)
        if gpu:
            env['GALLIUM_DRIVER'] = 'd3d12'
            env['LD_LIBRARY_PATH'] = '/usr/lib/wsl/lib:' + env.get('LD_LIBRARY_PATH', '')
        prof = os.environ.get('AR_PROFILE', os.path.join(HERE, '..', '..', 'shots', '.chrome-profile-ar'))
        self.ctx = p.chromium.launch_persistent_context(
            prof, args=gpu_args() if gpu else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], env=env,
            viewport={'width': W, 'height': H}, device_scale_factor=1)
        self.pg = self.ctx.pages[0] if self.ctx.pages else self.ctx.new_page()
        self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append(str(e)[:300]))
        self.pg.on('console', lambda m: m.type == 'error' and self.errs.append('console: ' + m.text[:300]))
        self.pg.on('crash', lambda *a: (print('PAGE CRASHED', flush=True), os._exit(3)))
        self.pg.add_init_script(INIT.replace('__SAVE__', json.dumps(save)).replace('__START__', json.dumps(START)))
        self.pg.goto(URL, timeout=180000)
        # the page only runs frames when we step: keep stepping until main.js has loaded
        for _ in range(900):
            if self.pg.evaluate('!!(window.game && window.game.renderer)'):
                break
            self.pg.evaluate('__step(1/30)')
            self.pg.wait_for_timeout(100)
        self.js('__hookRender()')
        self.pg.evaluate(open(os.path.join(HERE, 'page.js')).read() + '\n;true')
        self.step(1 / 30, 10)
        self.js('T.calm()')
        self.step(1 / 30, 10)

    def js(self, code, arg=None):
        return self.pg.evaluate(code, arg) if arg is not None else self.pg.evaluate(code)

    def step(self, dt=1 / 30, n=1):
        self.pg.evaluate('([dt, n]) => { for (let i = 0; i < n; i++) __step(dt); }', [dt, n])

    def cine(self, on=True):
        self.js(f"document.documentElement.classList.toggle('cine', {str(on).lower()})")

    def cam(self, p, t, fov=55):
        self.js('k => { window.__cam = k; }', {'p': list(p), 't': list(t), 'fov': fov})

    def grab(self, path, dt=1 / 30):
        u = self.pg.evaluate("(dt) => { __step(dt); return game.renderer.domElement.toDataURL('image/jpeg', 0.93); }", dt)
        open(path, 'wb').write(base64.b64decode(u.split(',', 1)[1]))

    def close(self):
        self.ctx.close()
