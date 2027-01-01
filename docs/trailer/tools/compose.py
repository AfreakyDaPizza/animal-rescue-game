"""Edit the rendered shots into the trailer: grade, letterbox, captions, title cards, music -> MP4.
  python3 compose.py OUT.mp4 [--frames DIR] [--stills DIR] [--poster FILE]
Needs: shots in $OB_SHOTS (shots.py), music.wav from music.py ($OB_MUSIC), ffmpeg from imageio-ffmpeg ($FFMPEG)."""
import os, sys, json, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from edl import timeline, SKIP, LIFT

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.environ.get('OB_SHOTS', os.path.join(HERE, '..', 'shots'))
MUSIC = os.environ.get('OB_MUSIC', os.path.join(SHOTS, 'music.wav'))
FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')
W, H, FPS = 1920, 1080, 30
BAR = 78  # letterbox bars (about 2.1 : 1)
URL = 'afreakydapizza.github.io/animal-rescue-game/one-block'
ANTON = os.path.join(HERE, 'fonts', 'Anton-Regular.ttf')
PIXEL = os.path.join(HERE, 'fonts', 'PixelifySans.ttf')
_fonts = {}


def font(path, size, wght=None):
    k = (path, size, wght)
    if k not in _fonts:
        f = ImageFont.truetype(path, size)
        if wght:
            try:
                f.set_variation_by_axes([wght])
            except Exception:
                pass
        _fonts[k] = f
    return _fonts[k]


# vignette + grade
yy, xx = np.mgrid[0:H, 0:W]
VIG = (1 - 0.42 * (((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) ** 1.4).clip(0.35, 1)[:, :, None].astype(np.float32)


def grade(img, k=1.0, lift=1.0):
    a = np.asarray(img, dtype=np.float32) / 255
    if lift != 1.0:
        a = a ** (1 / lift)  # brighten the dark shots (gamma)
    a = np.clip((a - 0.5) * 1.08 + 0.5, 0, 1)  # a little contrast
    a = a * VIG
    a[:, :, 2] = np.clip(a[:, :, 2] * 1.03 + 0.01, 0, 1)  # a cool tint in the shadows
    return a * k


def spaced(draw, xy, text, f, fill, spacing=0, anchor='mm', stroke=0, stroke_fill=None):
    """draw text with extra letter spacing, centred on xy"""
    if spacing == 0:
        draw.text(xy, text, font=f, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=stroke_fill)
        return
    widths = [draw.textlength(c, font=f) for c in text]
    total = sum(widths) + spacing * (len(text) - 1)
    x = xy[0] - total / 2 if anchor[0] == 'm' else xy[0]
    for c, w in zip(text, widths):
        draw.text((x, xy[1]), c, font=f, fill=fill, anchor='l' + anchor[1], stroke_width=stroke, stroke_fill=stroke_fill)
        x += w + spacing


def fade_k(t, ln, fin=0.15, fout=0.15):
    return max(0.0, min(1.0, t / fin if fin else 1, (ln - t) / fout if fout else 1))


def overlay_caption(img, cap, t, ln):
    at = cap.get('at', 0.15)
    cl = cap.get('len', ln - at - 0.1)
    u = t - at
    if u < 0 or u > cl:
        return img
    k = fade_k(u, cl, 0.18, 0.2)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    a = int(255 * k)
    if cap['style'] == 'big':
        f = font(ANTON, 118)
        rise = (1 - k) * 12
        spaced(d, (W / 2 + 4, H / 2 + 4 + rise), cap['text'], f, (0, 0, 0, int(a * 0.6)), 10)
        spaced(d, (W / 2, H / 2 + rise), cap['text'], f, (245, 240, 232, a), 10)
    elif cap['style'] == 'small':
        f = font(ANTON, 54)
        spaced(d, (W / 2, H / 2 + 130), cap['text'], f, (225, 225, 230, int(a * 0.9)), 14)
    else:  # label: lower left, pixel font, accent bar
        f = font(PIXEL, 46, 700)
        x, y = 120, H - BAR - 90
        slide = (1 - k) * -20
        d.rectangle([x + slide, y - 30, x + slide + 8, y + 30], fill=(220, 40, 40, a))
        d.text((x + 26 + slide + 3, y + 3), cap['text'], font=f, fill=(0, 0, 0, int(a * 0.7)), anchor='lm')
        d.text((x + 26 + slide, y), cap['text'], font=f, fill=(245, 242, 236, a), anchor='lm')
    img.alpha_composite(layer)
    return img


def lineup_labels(img, data, fi):
    frames = data['frames']
    if fi >= len(frames):
        fi = len(frames) - 1
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    f = font(PIXEL, 30, 700)
    for (cid, name, color), (sx, sy, sz) in zip(data['classes'], frames[fi]):
        if sz > 1 or sx < -200 or sx > W + 200:
            continue
        c = tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
        tw = d.textlength(name.upper(), font=f)
        d.rounded_rectangle([sx - tw / 2 - 12, sy - 22, sx + tw / 2 + 12, sy + 20], 8, fill=(12, 12, 18, 200), outline=c + (255,), width=3)
        d.text((sx, sy), name.upper(), font=f, fill=(255, 255, 255, 255), anchor='mm')
    img.alpha_composite(layer)
    return img


def card(name, t, ln):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 255))
    d = ImageDraw.Draw(img)
    k = fade_k(t, ln, 0.12, 0.25)
    if name == 'TITLE':
        k = fade_k(t, ln, 0.02, 0.3)
        glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        g = ImageDraw.Draw(glow)
        g.ellipse([W / 2 - 700, H / 2 - 260, W / 2 + 700, H / 2 + 260], fill=(150, 10, 10, int(120 * k)))
        glow = glow.filter(ImageFilter.GaussianBlur(120))
        img.alpha_composite(glow)
        s = 1 + 0.03 * t / ln
        a = int(255 * k)
        spaced(d, (W / 2, H / 2 - 150), 'ONE BLOCK', font(ANTON, int(150 * s)), (245, 242, 236, a), 18)
        spaced(d, (W / 2, H / 2 + 20), 'HORROR', font(ANTON, int(230 * s)), (215, 28, 28, a), 24, stroke=2, stroke_fill=(60, 0, 0, a))
        spaced(d, (W / 2, H / 2 + 190), 'BUT GUNS', font(ANTON, int(110 * s)), (245, 242, 236, a), 30)
        return img, 1.0
    if name == 'DATE':
        a = int(255 * k)
        spaced(d, (W / 2, H / 2 - 190), 'ONE BLOCK HORROR BUT GUNS', font(ANTON, 52), (200, 200, 205, a), 12)
        d.line([(W / 2 - 260, H / 2 - 135), (W / 2 + 260, H / 2 - 135)], fill=(215, 28, 28, a), width=4)
        spaced(d, (W / 2, H / 2 + 10), 'JANUARY 9TH', font(ANTON, 200), (245, 242, 236, a), 16)
        spaced(d, (W / 2, H / 2 + 160), 'PLAY FREE IN YOUR BROWSER  ·  PC + VR', font(PIXEL, 40, 600), (215, 28, 28, a), 4)
        spaced(d, (W / 2, H / 2 + 230), URL, font(PIXEL, 34, 500), (190, 190, 195, a), 1)
        return img, 1.0
    # text cards
    s = 1 + 0.04 * t / ln
    a = int(255 * k)
    spaced(d, (W / 2, H / 2), name, font(ANTON, int(140 * s)), (245, 242, 236, a), 14)
    return img, 1.0


def main():
    out = sys.argv[1]
    stills_dir = sys.argv[sys.argv.index('--stills') + 1] if '--stills' in sys.argv else None
    still_at = {}
    tl, total = timeline()
    lineup = None
    if os.path.exists(os.path.join(SHOTS, 'c1_lineup.json')):
        lineup = json.load(open(os.path.join(SHOTS, 'c1_lineup.json')))
    cmd = [FFMPEG, '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-i', MUSIC, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p',
           '-profile:v', 'high', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '160k', '-shortest', out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    n_total = int(round(total * FPS))
    # pick stills: the middle of these shots
    want_stills = {'s04_island', 's05_village', 's07_cinder', 's08_defence', 'm3_breath', 'm7_giant', 'c1_lineup', 'p1_storm', 'TITLE', 'DATE'}
    fi_global = 0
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
                k = 1.0
                if fi_global < 12:
                    k = fi_global / 12  # fade in from black at the very start
                arr = grade(img, k, LIFT.get(name, 1.0))
                img = Image.fromarray((arr * 255).astype(np.uint8)).convert('RGBA')
                if name == 'c1_lineup' and lineup:
                    img = lineup_labels(img, lineup, j + SKIP.get(name, 0))
                if cap:
                    img = overlay_caption(img, cap, t, ln)
            else:
                img, _ = card(name, t, ln)
            d = ImageDraw.Draw(img)
            d.rectangle([0, 0, W, BAR], fill=(0, 0, 0, 255))
            d.rectangle([0, H - BAR, W, H], fill=(0, 0, 0, 255))
            rgb = img.convert('RGB')
            if stills_dir and name in want_stills and j == n // 2:
                os.makedirs(stills_dir, exist_ok=True)
                rgb.save(os.path.join(stills_dir, f'{fi_global // FPS:02d}s-{name}.png'))
            if stills_dir and name == 'TITLE' and j == n // 2:
                still_at['poster'] = rgb
            p.stdin.write(rgb.tobytes())
            fi_global += 1
    p.stdin.close()
    p.wait()
    print('frames', fi_global, 'of', n_total, '->', out)
    if '--poster' in sys.argv:
        make_poster(sys.argv[sys.argv.index('--poster') + 1])


def make_poster(path):
    """a key-art poster: a monster shot + the title + the date"""
    src = os.path.join(SHOTS, 'm7_giant')
    files = sorted(os.listdir(src))
    img = Image.open(os.path.join(src, files[len(files) * 2 // 3])).convert('RGB')
    arr = grade(img, 0.8)
    img = Image.fromarray((arr * 255).astype(np.uint8)).convert('RGBA')
    shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = ImageDraw.Draw(shade)
    for y in range(H):
        a = int(230 * max(0, (y - H * 0.45) / (H * 0.55)) ** 1.2)
        g.line([(0, y), (W, y)], fill=(0, 0, 0, a))
    img.alpha_composite(shade)
    d = ImageDraw.Draw(img)
    spaced(d, (W / 2, H - 330), 'ONE BLOCK', font(ANTON, 110), (245, 242, 236, 255), 14)
    spaced(d, (W / 2, H - 210), 'HORROR', font(ANTON, 160), (215, 28, 28, 255), 18, stroke=2, stroke_fill=(60, 0, 0, 255))
    spaced(d, (W / 2, H - 95), 'BUT GUNS  ·  JANUARY 9TH', font(ANTON, 64), (245, 242, 236, 255), 12)
    img.convert('RGB').save(path)
    print('poster ->', path)


if __name__ == '__main__':
    main()
