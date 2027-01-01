"""Original upbeat soundtrack for the Animal Rescue trailer, all synthesised with numpy (no samples):
128 BPM in D major (D - A - Bm - G), kick / clap / hats, bass, pads, a plucky arpeggio, a whistle-like lead hook,
New Year bells, crashes on every title card, a riser into the bosses, a stop before the title and a big final chord.
   python3 music.py out.wav"""
import sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from edl import timeline, BEAT

SR = 44100
rng = np.random.default_rng(27)
tl, TOTAL = timeline()
N = int((TOTAL + 1.0) * SR)
L = np.zeros(N)
R = np.zeros(N)
BAR = 4 * BEAT


def at(t):
    return int(round(t * SR))


def add(sig, t, pan=0.0, gain=1.0):
    i = at(t)
    if i >= N or i < 0:
        return
    sig = sig[: N - i] * gain
    L[i:i + len(sig)] += sig * (1 - max(0, pan))
    R[i:i + len(sig)] += sig * (1 + min(0, pan))


def tt(d):
    return np.arange(int(d * SR)) / SR


def lp(x, f, order=2):
    return sosfilt(butter(order, min(f, SR / 2 - 100), 'low', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)


def bp(x, f1, f2, order=2):
    return sosfilt(butter(order, [f1, f2], 'band', fs=SR, output='sos'), x)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def env(d, a=0.005, r=0.1, sustain=1.0):
    t = tt(d)
    e = np.minimum(1, t / max(a, 1e-4))
    rel = np.clip((d - t) / max(r, 1e-4), 0, 1)
    return e * rel * sustain


def saw(f, d, detune=0.0):
    t = tt(d)
    return 2 * ((f * (1 + detune) * t) % 1.0) - 1


# ------------------------------------------------------------------ instruments

def kick():
    t = tt(0.38)
    f = 45 + 95 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 7.5) * 0.95 + np.sin(ph * 2) * np.exp(-t * 30) * 0.15


def clap():
    d = 0.22
    n = rng.standard_normal(int(d * SR))
    t = tt(d)
    e = np.exp(-t * 18) * (1 + 0.6 * (np.sin(2 * np.pi * 90 * t) > 0.6))
    return bp(n, 900, 5000) * e * 0.55 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * 0.2


def hat(open_=False):
    d = 0.22 if open_ else 0.05
    n = rng.standard_normal(int(d * SR))
    return hp(n, 7000, 4) * np.exp(-tt(d) * (14 if open_ else 80)) * 0.22


def crash(d=2.2):
    n = rng.standard_normal(int(d * SR))
    return hp(n, 3500, 2) * np.exp(-tt(d) * 2.2) * 0.32


def bass_note(n, d):
    f = midi(n)
    x = saw(f, d) * 0.6 + np.sin(2 * np.pi * f * tt(d)) * 0.6
    return lp(x, 700) * env(d, 0.004, 0.05) * 0.5


def pad(notes, d):
    x = np.zeros(int(d * SR))
    for n in notes:
        for det in (-0.006, 0.0, 0.007):
            x += saw(midi(n), d, det)
    x = lp(x, 1800, 2) / (len(notes) * 3)
    return x * env(d, 0.25, 0.4) * 0.35


def pluck(n, d=0.22):
    f = midi(n)
    t = tt(d)
    x = (np.sign(np.sin(2 * np.pi * f * t)) * 0.4 + np.sin(2 * np.pi * f * t)) * np.exp(-t * 16)
    return lp(x, 3500) * 0.22


def lead(n, d):
    """whistle-ish lead with a little vibrato"""
    f = midi(n)
    t = tt(d)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.15, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    x = np.sin(ph) + 0.25 * np.sin(2 * ph) + 0.1 * np.sin(3 * ph)
    return x * env(d, 0.02, 0.08) * 0.2


def bell(n, d=1.6):
    f = midi(n)
    t = tt(d)
    x = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k) for m, a, k in ((1, 1, 2.5), (2.76, 0.45, 4), (5.4, 0.25, 7), (8.9, 0.1, 10)))
    return x * 0.16


def riser(d):
    n = rng.standard_normal(int(d * SR))
    t = tt(d)
    out = np.zeros_like(n)
    blk = 2048
    for s in range(0, len(n), blk):
        f = 400 + 7000 * (s / len(n)) ** 2
        out[s:s + blk] = bp(n[max(0, s - 4096):s + blk], f * 0.7, min(f * 1.4, SR / 2 - 200))[-len(n[s:s + blk]):]
    return out * (t / d) ** 2 * 0.35


def boom():
    t = tt(2.5)
    f = 38 + 60 * np.exp(-t * 6)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6) * 0.9


# ------------------------------------------------------------------ song

# D major: chords per bar (root for bass, pad notes, arpeggio notes)
CHORDS = [
    (38, [62, 66, 69], [62, 66, 69, 74]),  # D
    (45, [61, 64, 69], [61, 64, 69, 73]),  # A
    (47, [62, 66, 71], [62, 66, 71, 74]),  # Bm
    (43, [62, 67, 71], [62, 67, 71, 74]),  # G
]
# the hook (8 bars, notes per 8th: None = rest), played over the chords
HOOK = [
    [74, None, 76, 78, None, 76, 74, None], [73, None, 71, 69, None, None, 69, 71],
    [74, None, 78, 76, None, 74, 71, None], [71, None, 69, 67, None, 66, 67, 69],
    [78, None, 81, 78, None, 76, 74, None], [76, None, 73, 69, None, 71, 73, 76],
    [78, None, 76, 74, None, 71, 74, None], [74, None, None, 76, 74, None, None, None],
]

cards = {name: t0 for t0, kind, name, ln, cap in tl if kind == 'card'}
t_rescue = cards['RESCUE.']
t_boss = cards['BATTLE BOSSES.']
t_ny = cards['NEWYEAR']
t_title = cards['TITLE']
t_end = cards['END']
nbars = int(TOTAL / BAR) + 2

for b in range(nbars):
    t0 = b * BAR
    if t0 >= t_title - 0.01:
        break
    root, pn, arp = CHORDS[b % 4]
    intro = t0 < t_rescue - 0.01
    boss = t_boss <= t0 < t_ny
    ny = t0 >= t_ny
    # pad (always), a bit louder in the intro
    add(pad(pn, BAR + 0.3), t0, gain=1.3 if intro else 1.0)
    # arpeggio 16ths (intro: 8ths, fading in)
    step = BEAT / 4 if not intro else BEAT / 2
    k = 0
    tt_ = t0
    while tt_ < t0 + BAR - 1e-6:
        if tt_ < t_title - 0.05:
            g = 0.5 + 0.5 * (tt_ / t_rescue) if intro else 1.0
            add(pluck(arp[k % 4] + (12 if (k // 4) % 2 and not intro else 0)), tt_, pan=0.35 * np.sin(k), gain=g)
        k += 1
        tt_ += step
    if intro:
        # soft hats building up in the intro
        for q in range(8):
            add(hat(), t0 + q * BEAT / 2, pan=0.2, gain=0.5 + 0.5 * t0 / t_rescue)
        continue
    # groove
    for q in range(4):
        tb = t0 + q * BEAT
        add(kick(), tb, gain=1.0)
        if q % 2 == 1:
            add(clap(), tb, gain=1.0)
        add(hat(open_=True), tb + BEAT / 2, pan=0.15, gain=0.8)
        add(hat(), tb + BEAT / 4, pan=-0.2, gain=0.6)
        add(hat(), tb + 3 * BEAT / 4, pan=-0.2, gain=0.6)
        if boss and q in (1, 3):  # toms in the boss section
            t = tt(0.3)
            add(np.sin(2 * np.pi * (110 - 40 * t) * t) * np.exp(-t * 10) * 0.35, tb + BEAT / 2)
    # bass: 8ths with octave bounce
    for e in range(8):
        n = root + (12 if e % 2 else 0)
        add(bass_note(n, BEAT / 2 * 0.9), t0 + e * BEAT / 2)
    # lead hook after the first section
    if t0 >= cards['EXPLORE.'] - 0.01:
        ph = HOOK[b % 8]
        for e, n in enumerate(ph):
            if n is None:
                continue
            d = BEAT / 2
            j = e + 1
            while j < 8 and ph[j] is None:
                d += BEAT / 2
                j += 1
            add(lead(n + (-12 if boss else 0), d * 0.95), t0 + e * BEAT / 2, gain=1.0 if not boss else 1.25)
    if ny:
        for e in (0, 3, 6):
            add(bell(arp[e % 4] + 12), t0 + e * BEAT / 2, pan=0.3 if e % 2 else -0.3, gain=0.8)

# accents on the cards
for name, t0 in cards.items():
    if name in ('TITLE', 'END'):
        continue
    add(crash(), t0, gain=1.0)
    add(boom(), t0, gain=0.35)
# riser into the bosses + into the New Year + into the title
add(riser(2 * BAR), t_boss - 2 * BAR, gain=0.9)
add(riser(BAR), t_ny - BAR, gain=0.7)
add(riser(BAR * 1.5), t_title - BAR * 1.5 - 0.2, gain=1.0)

# title: big hit + held chord; the end card: hook once more, softly, then a final chord
add(boom(), t_title, gain=1.0)
add(crash(3.5), t_title, gain=1.2)
add(pad([50, 62, 66, 69, 74], t_end - t_title + 0.4), t_title, gain=2.0)
add(bass_note(38, t_end - t_title) * 1.2, t_title)
for i, n in enumerate([74, 78, 81, 86]):
    add(bell(n, 2.0), t_title + i * BEAT / 2, pan=(-0.3, 0.3)[i % 2], gain=1.0)
end_len = TOTAL - t_end
add(crash(2.5), t_end, gain=0.6)
add(pad([50, 57, 62, 66, 69], end_len + 0.8), t_end, gain=2.0)
for i, n in enumerate([74, 76, 78, 81, 78, 76, 74]):
    add(lead(n, BEAT * (2 if i == 6 else 1)), t_end + 0.3 + i * BEAT / 2 * (1 if i < 6 else 1), gain=0.9)
add(bell(62, 3.0), t_end + 0.3 + 3.5 * BEAT, gain=1.2)

# a little room reverb + master
ir_t = tt(1.2)
ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 4.5)
ir = lp(ir, 5000)
ir /= np.abs(ir).sum() / 6
wetL = fftconvolve(L, ir)[:N] * 0.18
wetR = fftconvolve(R, ir[::-1].copy())[:N] * 0.18
L2, R2 = L + wetL, R + wetR
fade = np.clip((TOTAL + 0.6 - np.arange(N) / SR) / 1.2, 0, 1)
out = np.stack([L2 * fade, R2 * fade], 1)
out = np.tanh(out / (np.abs(out).max() / 1.4)) * 0.92
out /= np.abs(out).max() / 0.95
import wave
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'music.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((out * 32767).astype(np.int16).tobytes())
print('music', round(N / SR, 2), 's')
