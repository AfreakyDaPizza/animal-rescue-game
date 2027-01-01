"""Scout: load the game with the trailer save and grab stills from a list of camera spots.
  python3 scout.py OUTDIR 'js setup' 'x,y,z,tx,ty,tz[,fov]' ..."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import Game, sync_playwright
from save import SAVE

out = sys.argv[1]; setup = sys.argv[2]; spots = sys.argv[3:]
os.makedirs(out, exist_ok=True)
save = SAVE()
with sync_playwright() as p:
    g = Game(p, save=save)
    if setup:
        print('setup ->', g.js(setup))
    g.step(1 / 30, 60)
    g.cine(True)
    for i, sp in enumerate(spots):
        v = [float(x) for x in sp.split(',')]
        g.cam(v[:3], v[3:6], v[6] if len(v) > 6 else 55)
        g.step(1 / 30, 3)
        g.grab(os.path.join(out, f'sc{i:02d}.jpg'))
    print('pos', g.js('T.pos()'), 'errs', g.errs[:6])
    g.close()
