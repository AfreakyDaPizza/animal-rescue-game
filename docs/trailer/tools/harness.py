"""Deterministic One Block renderer for the trailer.
Opens the game in headless Chromium (GPU through WSL D3D12 if available), replaces
requestAnimationFrame / performance.now with a virtual clock, and lets a shot script
step the game a fixed dt per frame and override the camera."""
import os, sys
from playwright.sync_api import sync_playwright

URL = os.environ.get('OB_URL', 'http://localhost:5259/one-block/')
W, H = int(os.environ.get('OB_W', 1920)), int(os.environ.get('OB_H', 1080))

INIT = r"""
(() => {
  if (!sessionStorage.getItem('__trailerInit')) { localStorage.clear(); sessionStorage.setItem('__trailerInit', '1'); }
  localStorage.setItem('one-block-settings', JSON.stringify({ low: false, wildDist: 4, hubFights: true, reduceScares: false, music: false }));
  let vt = 0; const q = [];
  const D0 = Date.now();
  performance.now = () => vt;
  Date.now = () => D0 + vt;
  let rid = 0;
  window.requestAnimationFrame = (f) => { rid++; q.push([rid, f]); return rid; };
  window.cancelAnimationFrame = (id) => { const i = q.findIndex((e) => e[0] === id); if (i >= 0) q.splice(i, 1); };
  window.__rafCount = () => q.length;
  window.__step = (dt) => { vt += dt * 1000; if (window.__pre) { try { window.__pre(dt); } catch (e) { console.error(e); } } const cbs = q.splice(0); for (const [, f] of cbs) { try { f(vt); } catch (e) { console.error(e); } } };
  window.__vt = () => vt;
  // cinematic camera: { p:[x,y,z], t:[x,y,z], fov, roll }
  window.__cam = null;
  window.__hookRender = () => {
    const d = game.dev, r = d.renderer, cam = d.camera, scn = d.scene;
    if (r.__hooked) return; r.__hooked = true;
    const orig = r.render.bind(r);
    r.render = (s, c) => {
      const k = window.__cam;
      if (k && s === scn) {
        cam.position.set(...k.p); cam.up.set(0, 1, 0); cam.lookAt(...k.t);
        if (k.roll) cam.rotateZ(k.roll);
        cam.fov = k.fov || 60; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
        if (k.follow) { const P = d.player; P.teleport(k.follow[0], k.follow[1], k.follow[2]); P.vel && P.vel.set(0, 0, 0); }
        if (k.fog && scn.fog) { scn.fog.near = k.fog[0]; scn.fog.far = k.fog[1]; if (k.fog[2]) scn.fog.color.set(k.fog[2]); }
        if (window.__preRender) window.__preRender();
      } else if (k && k.noVM && s !== scn) return;
      return orig(s, c);
    };
  };
  const st = document.createElement('style');
  st.textContent = `html.cine body > *:not(canvas) { display: none !important; } html.cine canvas { display:block !important }`;
  const addSt = () => (document.head || document.documentElement).appendChild(st); if (document.documentElement) addSt(); else document.addEventListener('DOMContentLoaded', addSt);
})();
"""

def gpu_args():
    return ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--gpu-program-cache-size-kb=2097152', '--gpu-disk-cache-size-kb=2097152']

class Game:
    def __init__(self, p, gpu=os.environ.get('OB_GPU', '1') == '1'):
        env = dict(os.environ)
        if gpu:
            env['GALLIUM_DRIVER'] = 'd3d12'
            env['LD_LIBRARY_PATH'] = '/usr/lib/wsl/lib:' + env.get('LD_LIBRARY_PATH', '')
        # a persistent profile keeps Chrome's GPU shader cache between runs (compiling shaders is the slow part here)
        prof = os.environ.get('OB_PROFILE', os.path.join(os.path.dirname(__file__), '..', 'shots', '.chrome-profile'))
        self.ctx = p.chromium.launch_persistent_context(prof, args=gpu_args() if gpu else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=12000'], env=env,
                                                        viewport={'width': W, 'height': H}, device_scale_factor=1)
        self.b = self.ctx
        self.pg = self.ctx.pages[0] if self.ctx.pages else self.ctx.new_page()
        self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append(str(e)[:300]))
        self.pg.on('console', lambda m: m.type == 'error' and self.errs.append('console: ' + m.text[:300]))
        self.pg.on('crash', lambda *a: (print('PAGE CRASHED', flush=True), os._exit(3)))
        self.pg.add_init_script(INIT)
        self.pg.goto(URL, timeout=180000)
        self.pg.wait_for_function('window.game && window.game.dev && window.game.dev.renderer', timeout=180000, polling=500)
        self.js('__hookRender()')
        self.pg.evaluate(open(os.path.join(os.path.dirname(__file__), 'page.js')).read())
        self.pg.evaluate('T.load()')
        self.step(1 / 30, 5)

    def js(self, code, arg=None):
        return self.pg.evaluate(code, arg) if arg is not None else self.pg.evaluate(code)

    def step(self, dt=1 / 30, n=1):
        self.pg.evaluate('([dt, n]) => { for (let i = 0; i < n; i++) __step(dt); }', [dt, n])

    def cine(self, on=True):
        self.js(f"document.documentElement.classList.toggle('cine', {str(on).lower()})")

    def cam(self, p, t, fov=60, roll=0, noVM=True, fog=None):
        self.js('k => { window.__cam = k; }', {'p': list(p), 't': list(t), 'fov': fov, 'roll': roll, 'noVM': noVM, 'fog': fog})

    def free_cam(self):
        self.js('window.__cam = null')

    def grab(self, path, dt=1 / 30):
        """step one frame and read the canvas in the same task (no compositor wait)"""
        import base64
        u = self.pg.evaluate("(dt) => { __step(dt); return game.dev.renderer.domElement.toDataURL('image/jpeg', 0.93); }", dt)
        open(path, 'wb').write(base64.b64decode(u.split(',', 1)[1]))

    def shot(self, path):
        # the last __step rendered the frame; a page screenshot grabs it
        if path.endswith('.jpg'):
            self.pg.screenshot(path=path, type='jpeg', quality=93)
        else:
            self.pg.screenshot(path=path, type='png')

    def close(self):
        self.b.close()
