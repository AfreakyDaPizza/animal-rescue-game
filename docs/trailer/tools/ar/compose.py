"""Edit the rendered Animal Rescue shots into the trailer: bright grade, thin letterbox, captions, colourful title cards,
music -> MP4.   python3 compose.py OUT.mp4 [--stills DIR] [--poster FILE]
Needs: shots in $AR_SHOTS (shots.py), music.wav from music.py ($AR_MUSIC), ffmpeg ($FFMPEG, e.g. from imageio-ffmpeg)."""
import os, sys, subprocess, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from edl import timeline, SKIP, LIFT, BEAT

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.environ.get('AR_SHOTS', os.path.join(HERE, '..', '..', 'shots', 'ar'))
MUSIC = os.environ.get('AR_MUSIC', os.path.join(SHOTS, 'music.wav'))
FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')
W, H, FPS = 1920, 1080, 30
BAR = 56
URL = 'afreakydapizza.github.io/animal-rescue-game'
FONTS = os.path.join(HERE, '..', 'fonts')
LILITA = os.path.join(FONTS, 'LilitaOne-Regular.ttf')
FREDOKA = os.path.join(FONTS, 'Fredoka.ttf')
_fonts = {}


def font(path, size, wght=None):
    k = (path, size, wght)
    if k not in _fonts:
        f = ImageFont.truetype(path, size)
        if wght:
            try:
                f.set_variation_by_axes([wght, 100])
            except Exception:
                pass
        _fonts[k] = f
    return _fonts[k]


yy, xx = np.mgrid[0:H, 0:W]
VIG = (1 - 0.22 * (((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) ** 1.6).clip(0.6, 1)[:, :, None].astype(np.float32)


def grade(img, k=1.0, lift=1.0):
    a = np.asarray(img, dtype=np.float32) / 255
    if lift != 1.0:
        a = a ** (1 / lift)
    g = a.mean(2, keepdims=True)
    a = np.clip(g + (a - g) * 1.12, 0, 1)  # a little more colour
    a = np.clip((a - 0.5) * 1.04 + 0.5, 0, 1)
    a = a * VIG
    return a * k


def pop(t, d=0.18):
    """0 -> 1 with a small overshoot"""
    x = max(0.0, min(1.0, t / d))
    return 1 + 0.12 * math.sin(x * math.pi) if x < 1 else 1.0


def fade_k(t, ln, fin=0.12, fout=0.15):
    return max(0.0, min(1.0, t / fin if fin else 1, (ln - t) / fout if fout else 1))


def outlined(d, xy, text, f, fill, outline=(20, 30, 60), ow=8, shadow=True, a=255, anchor='mm'):
    if shadow:
        d.text((xy[0] + 6, xy[1] + 8), text, font=f, fill=(0, 0, 0, int(a * 0.45)), anchor=anchor, stroke_width=ow, stroke_fill=(0, 0, 0, int(a * 0.45)))
    d.text(xy, text, font=f, fill=fill[:3] + (a,), anchor=anchor, stroke_width=ow, stroke_fill=outline[:3] + (a,))


def overlay_caption(img, cap, t, ln):
    at = cap.get('at', 0.12)
    cl = cap.get('len', ln - at - 0.05)
    u = t - at
    if u < 0 or u > cl:
        return img
    k = fade_k(u, cl, 0.14, 0.14)
    a = int(255 * k)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    if cap['style'] == 'big':
        s = pop(u)
        outlined(d, (W / 2, H / 2 + 250), cap['text'], font(LILITA, int(104 * s)), (255, 222, 70), (120, 20, 30), 9, a=a)
    elif cap['style'] == 'small':
        outlined(d, (W / 2, H / 2 + 260), cap['text'], font(LILITA, 74), (255, 255, 255), (20, 50, 30), 7, a=a)
    else:  # label: lower-left pill
        f = font(FREDOKA, 50, 650)
        slide = (1 - min(1, u / 0.18)) * -40
        tw = d.textlength(cap['text'], font=f)
        x, y = 100 + slide, H - BAR - 110
        d.rounded_rectangle([x + 5, y - 38 + 7, x + tw + 64 + 5, y + 38 + 7], 38, fill=(0, 0, 0, int(a * 0.35)))
        d.rounded_rectangle([x, y - 38, x + tw + 64, y + 38], 38, fill=(255, 255, 255, int(a * 0.93)))
        d.rounded_rectangle([x, y - 38, x + 22, y + 38], 11, fill=(76, 175, 80, a))
        d.text((x + 40, y + 1), cap['text'], font=f, fill=(25, 45, 35, a), anchor='lm')
    img.alpha_composite(layer)
    return img


def gradient(c1, c2, diag=True):
    t = ((xx / W) * 0.6 + (yy / H) * 0.4) if diag else yy / H
    t = t[:, :, None]
    c = np.array(c1, np.float32) * (1 - t) + np.array(c2, np.float32) * t
    return c


GRADS = {
    'RESCUE.': ((46, 160, 90), (20, 100, 160)),
    'EXPLORE.': ((30, 140, 200), (90, 60, 190)),
    'BREED.': ((236, 90, 150), (255, 170, 60)),
    'BATTLE BOSSES.': ((200, 40, 50), (70, 20, 90)),
    'NEWYEAR': ((170, 20, 30), (240, 160, 30)),
}
_bg_cache = {}


def sparkles(d, t, seed, n=40, a=255, col=(255, 255, 255)):
    r = np.random.default_rng(seed)
    for i in range(n):
        x, y = r.uniform(0, W), r.uniform(0, H)
        ph = r.uniform(0, 6.28)
        s = (math.sin(t * 5 + ph) * 0.5 + 0.5) * r.uniform(3, 9)
        y -= t * r.uniform(20, 60)
        d.ellipse([x - s, y - s, x + s, y + s], fill=col + (int(a * 0.55),))


def bg_from_shot(name, frac=0.5, blur=14, dark=0.6):
    key = (name, frac, blur, dark)
    if key not in _bg_cache:
        files = sorted(os.listdir(os.path.join(SHOTS, name)))
        img = Image.open(os.path.join(SHOTS, name, files[int(len(files) * frac)])).convert('RGB').resize((W, H))
        img = img.filter(ImageFilter.GaussianBlur(blur))
        arr = np.asarray(img, np.float32) * dark
        _bg_cache[key] = arr
    return _bg_cache[key]


def card(name, t, ln):
    if name in GRADS:
        if name not in _bg_cache:
            _bg_cache[name] = gradient(*GRADS[name])
        img = Image.fromarray(_bg_cache[name].astype(np.uint8)).convert('RGBA')
        d = ImageDraw.Draw(img)
        sparkles(d, t, hash(name) % 1000)
        s = pop(t, 0.16) * (1 + 0.04 * t / ln)
        if name == 'NEWYEAR':
            outlined(d, (W / 2, H / 2 - 90), 'THE NEW YEAR', font(LILITA, int(120 * s)), (255, 255, 255), (110, 10, 20), 9)
            outlined(d, (W / 2, H / 2 + 60), 'DRAGON UPDATE', font(LILITA, int(170 * s)), (255, 220, 80), (110, 10, 20), 11)
        else:
            outlined(d, (W / 2, H / 2), name, font(LILITA, int(200 * s)), (255, 255, 255), (20, 30, 60), 12)
        return img, 1.0
    if name == 'TITLE':
        bg = bg_from_shot('h1_hub', 0.9, 10, 0.75)
        img = Image.fromarray(bg.astype(np.uint8)).convert('RGBA')
        d = ImageDraw.Draw(img)
        sparkles(d, t, 7, 60, col=(255, 240, 180))
        s = pop(t, 0.22)
        outlined(d, (W / 2, H / 2 - 70), 'ANIMAL', font(LILITA, int(230 * s)), (120, 220, 90), (20, 60, 25), 14)
        outlined(d, (W / 2, H / 2 + 140), 'RESCUE', font(LILITA, int(230 * s)), (255, 210, 60), (90, 40, 10), 14)
        if t > 0.5:
            a = int(255 * min(1, (t - 0.5) / 0.25))
            outlined(d, (W / 2, H / 2 + 310), 'NEW YEAR DRAGON UPDATE', font(LILITA, 76), (255, 255, 255), (140, 20, 30), 7, a=a)
        return img, fade_k(t, ln, 0.02, 0.12)
    if name == 'END':
        bg = bg_from_shot('n4_fireworks', 0.6, 16, 0.5)
        img = Image.fromarray(bg.astype(np.uint8)).convert('RGBA')
        d = ImageDraw.Draw(img)
        sparkles(d, t, 11, 50, col=(255, 230, 160))
        outlined(d, (W / 2, 200), 'ANIMAL RESCUE', font(LILITA, 110), (255, 255, 255), (20, 60, 25), 9)
        outlined(d, (W / 2, 305), 'NEW YEAR DRAGON UPDATE', font(LILITA, 60), (255, 220, 90), (120, 20, 30), 6)
        s = pop(t, 0.2)
        outlined(d, (W / 2, 470), 'OUT NOW', font(LILITA, int(190 * s)), (120, 230, 100), (15, 60, 20), 12)
        if t > 0.6:
            a = int(255 * min(1, (t - 0.6) / 0.25))
            # the kid's line: updates every Sunday with Admin Abuse
            tw = d.textlength('NEW UPDATES EVERY SUNDAY  ·  WITH ADMIN ABUSE', font=font(LILITA, 66))
            d.rounded_rectangle([W / 2 - tw / 2 - 40, 610 - 52, W / 2 + tw / 2 + 40, 610 + 52], 52, fill=(230, 40, 60, int(a * 0.92)))
            d.text((W / 2, 612), 'NEW UPDATES EVERY SUNDAY  ·  WITH ADMIN ABUSE', font=font(LILITA, 66), fill=(255, 255, 255, a), anchor='mm')
        if t > 1.0:
            a = int(255 * min(1, (t - 1.0) / 0.25))
            outlined(d, (W / 2, 770), 'PLAY FREE IN YOUR BROWSER', font(FREDOKA, 64, 700), (255, 255, 255), (20, 30, 60), 6, a=a)
            outlined(d, (W / 2, 860), URL, font(FREDOKA, 46, 600), (200, 235, 255), (20, 30, 60), 5, a=a)
        return img, fade_k(t, ln, 0.02, 0.6)
    raise KeyError(name)


def main():
    out = sys.argv[1]
    stills_dir = sys.argv[sys.argv.index('--stills') + 1] if '--stills' in sys.argv else None
    tl, total = timeline()
    cmd = [FFMPEG, '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-i', MUSIC, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', os.environ.get('AR_CRF', '23'), '-pix_fmt', 'yuv420p',
           '-profile:v', 'high', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '160k', '-shortest', out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    want_stills = {'h1_hub', 'r2_chase', 'b4_kingdom', 'z1_zoo', 'x2_titan', 'x4_reaper', 'n1_ride', 'y1_hydra', 'n3_wings', 'a1_abuse', 'TITLE', 'END'}
    fi = 0
    poster = None
    for t0, kind, name, ln, cap in tl:
        n = int(round((t0 + ln) * FPS)) - int(round(t0 * FPS))
        files = sorted(os.listdir(os.path.join(SHOTS, name))) if kind == 'shot' else []
        for j in range(n):
            t = j / FPS
            if kind == 'shot':
                src = files[min(j + SKIP.get(name, 0), len(files) - 1)]
                img = Image.open(os.path.join(SHOTS, name, src)).convert('RGB')
                if img.size != (W, H):
                    img = img.resize((W, H), Image.LANCZOS)
                k = min(1.0, fi / 10) if fi < 10 else 1.0
                arr = grade(img, k, LIFT.get(name, 1.0))
                img = Image.fromarray((arr * 255).astype(np.uint8)).convert('RGBA')
                if cap:
                    img = overlay_caption(img, cap, t, ln)
                d = ImageDraw.Draw(img)
                d.rectangle([0, 0, W, BAR], fill=(0, 0, 0, 255))
                d.rectangle([0, H - BAR, W, H], fill=(0, 0, 0, 255))
            else:
                img, k = card(name, t, ln)
                if k < 1:
                    img = Image.fromarray((np.asarray(img.convert('RGB'), np.float32) * k).astype(np.uint8)).convert('RGBA')
            rgb = img.convert('RGB')
            if stills_dir and name in want_stills and j == n // 2:
                os.makedirs(stills_dir, exist_ok=True)
                rgb.save(os.path.join(stills_dir, f'{int(t0):02d}s-{name}.png'))
            if name == 'TITLE' and j == int(n * 0.6):
                poster = rgb
            p.stdin.write(rgb.tobytes())
            fi += 1
    p.stdin.close()
    p.wait()
    print('frames', fi, '->', out)
    if '--poster' in sys.argv and poster is not None:
        poster.save(sys.argv[sys.argv.index('--poster') + 1])
        print('poster saved')


if __name__ == '__main__':
    main()
