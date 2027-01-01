"""Original trailer soundtrack, all synthesised with numpy (no samples): drones, heartbeat, pulses, braams, risers,
knocks and big hits, placed on the cut times from edl.py.   python3 music.py out.wav"""
import sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from edl import timeline

SR = 44100
rng = np.random.default_rng(9)
tl, TOTAL = timeline()
N = int((TOTAL + 0.5) * SR)
L = np.zeros(N)
R = np.zeros(N)


def at(t):
    return int(t * SR)


def add(sig, t, pan=0.0, gain=1.0):
    i = at(t)
    if i >= N:
        return
    sig = sig[: N - i] * gain
    if sig.ndim == 2:
        L[i:i + len(sig)] += sig[:, 0]
        R[i:i + len(sig)] += sig[:, 1]
    else:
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


def saw(f, d, detune=0.0):
    t = tt(d)
    ph = (f * (1 + detune) * t) % 1.0
    return 2 * ph - 1


def sweep_lp(x, f0, f1, block=1024):
    """lowpass whose cutoff glides f0 -> f1 (block-wise)"""
    out = np.zeros_like(x)
    n = len(x)
    zi = None
    for s in range(0, n, block):
        f = f0 * (f1 / f0) ** (s / max(1, n - 1))
        sos = butter(2, min(f, SR / 2 - 100), 'low', fs=SR, output='sos')
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        out[s:s + block], zi = sosfilt(sos, x[s:s + block], zi=zi)
    return out


def expdecay(d, tau):
    return np.exp(-tt(d) / tau)


# ---------------------------------------------------------------- instruments

def kick(gain=1.0, f0=110, f1=38, d=0.6):
    t = tt(d)
    f = f1 + (f0 - f1) * np.exp(-t * 18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 5.5) * gain


def heartbeat(gain=1.0):
    a = kick(1.0, 80, 42, 0.35) * 0.9
    b = kick(0.7, 70, 40, 0.35)
    out = np.zeros(int(0.7 * SR))
    out[: len(a)] += a
    j = int(0.2 * SR)
    out[j:j + len(b)] += b
    return lp(out, 160) * gain


def impact(gain=1.0, d=3.5):
    """the big trailer hit: sub boom + low braam + noise crack"""
    t = tt(d)
    sub = np.sin(2 * np.pi * np.cumsum(30 + 50 * np.exp(-t * 6)) / SR) * np.exp(-t * 1.4)
    noise = rng.standard_normal(len(t)) * np.exp(-t * 7)
    crack = lp(noise, 2500) * 0.6 + lp(noise, 300) * 0.8
    br = braam(d, 36.7, gain=0.8)
    out = sub * 1.1 + crack * 0.5 + br
    return np.tanh(out * 1.2) * gain


def braam(d=2.5, f=36.7, gain=1.0, open_to=1800):
    """detuned low saws through an opening lowpass, distorted (the brassy horror 'BRAAAM')"""
    x = sum(saw(f * m, d, dt) for m, dt in [(1, 0), (1, 0.006), (1, -0.007), (2, 0.004), (2, -0.003), (3, 0.002)])
    x = sweep_lp(x / 3, 120, open_to)
    env = np.minimum(1, tt(d) / 0.04) * np.exp(-tt(d) / (d * 0.45))
    return np.tanh(x * 2.2) * env * gain * 0.7


def drone(d, f=36.7, bright=400, gain=1.0):
    t = tt(d)
    x = sum(saw(f * m, d, dt) for m, dt in [(1, 0.0), (1, 0.004), (1.5, -0.003), (2, 0.002)])
    wob = 1 + 0.25 * np.sin(2 * np.pi * 0.13 * t)
    x = lp(x, bright) * wob
    env = np.minimum(1, t / 1.5) * np.minimum(1, (d - t) / 1.0)
    return x * env * gain * 0.25


def eerie(d, gain=1.0):
    """high glassy cluster (beating sines)"""
    t = tt(d)
    x = sum(np.sin(2 * np.pi * f * t + p) for f, p in [(1174.7, 0), (1244.5, 1), (1661.2, 2), (1760.0, 3)])
    env = np.minimum(1, t / 2) * np.minimum(1, (d - t) / 1.0) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.3 * t))
    return x * env * gain * 0.03


def riser(d, gain=1.0):
    t = tt(d)
    n = rng.standard_normal(len(t))
    out = np.zeros_like(n)
    block = 2048
    for s in range(0, len(n), block):
        u = s / len(n)
        f = 300 + 5000 * u ** 2
        out[s:s + block] = bp(n[s:s + block], f * 0.8, f * 1.2, 1)
    tone = np.sin(2 * np.pi * np.cumsum(110 + 330 * (t / d) ** 2) / SR) * 0.3
    env = (t / d) ** 2
    return (out * 2.0 + tone) * env * gain


def reverse_swell(d, gain=1.0):
    x = braam(d, 55, 1.0, 900)[::-1]
    return x * gain


def tom(gain=1.0, f=90):
    t = tt(0.5)
    fr = f * (1 + 0.6 * np.exp(-t * 20))
    x = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 9)
    n = lp(rng.standard_normal(len(t)), 1500) * np.exp(-t * 30) * 0.3
    return (x + n) * gain


def pluck(f, d=0.22, gain=1.0, bright=2200):
    t = tt(d)
    x = saw(f, d, 0.003) + saw(f, d, -0.003)
    x = lp(x, bright) * np.exp(-t * 14)
    return x * gain * 0.2


def knock(gain=1.0):
    t = tt(0.25)
    x = np.sin(2 * np.pi * 160 * t) * np.exp(-t * 40) + lp(rng.standard_normal(len(t)), 900) * np.exp(-t * 60) * 0.8
    return x * gain


def thunder(d=2.0, gain=1.0):
    t = tt(d)
    n = rng.standard_normal(len(t))
    x = lp(n, 180) * (np.exp(-t * 2.2) * (1 + 0.5 * np.sin(2 * np.pi * 7 * t))) + hp(n, 2000) * np.exp(-t * 25) * 0.3
    return x * gain


def whoosh(d=0.5, gain=1.0):
    t = tt(d)
    n = rng.standard_normal(len(t))
    out = np.zeros_like(n)
    for s in range(0, len(n), 1024):
        u = s / len(n)
        f = 400 + 2500 * np.sin(np.pi * u)
        out[s:s + 1024] = bp(n[s:s + 1024], f * 0.7, f * 1.3, 1)
    return out * np.sin(np.pi * t / d) * gain


# ---------------------------------------------------------------- arrangement from the edit

starts = {name: t for t, kind, name, ln, cap in tl}
lens = {name: ln for t, kind, name, ln, cap in tl}
A1 = starts['ONE BLOCK.']
A2 = starts['BUT AT NIGHT...']
M1 = starts['m1_watcher']
A3 = starts['CHOOSE YOUR CLASS.']
Q = starts['f1_quiet']
REV = starts['f2_reveal']
TITLE = starts['TITLE']
DATE = starts['DATE']

# cold open: drone + eerie + heartbeat speeding up + riser into ONE BLOCK.
add(drone(A1 + 0.5, 36.7, 300, 1.0), 0)
add(eerie(A1 + 0.3, 1.0), 0, gain=1.0)
hb = 1.0
while hb < A1 - 0.4:
    add(heartbeat(0.9), hb)
    hb += 1.0 - 0.25 * hb / A1
add(riser(1.6, 0.35), A1 - 1.6)
add(impact(1.0, 3.0), A1)

# act 1: 120 bpm pulse in D minor, building, a hit on every cut
BEAT = 0.5
notes = [73.42, 87.31, 110.0, 146.83, 110.0, 87.31, 73.42, 110.0]  # D2 F2 A2 D3 ...
prog = [1.0, 1.0, 1.122, 0.943]  # D, D, Eb-ish, C#-ish colour (minor / dark)
t = A1 + 1.4
k = 0
while t < A2 - 0.2:
    bar = int((t - A1) / (BEAT * 4)) % 4
    build = min(1.0, (t - A1) / (A2 - A1))
    f = notes[k % len(notes)] * prog[bar] * 2
    add(pluck(f, 0.2, 0.6 + 0.5 * build, 1500 + 3000 * build), t, pan=0.3 * np.sin(k))
    if k % 2 == 0:
        add(kick(0.55 + 0.35 * build), t)
    if k % 8 == 4:
        add(lp(rng.standard_normal(int(0.15 * SR)), 6000) * expdecay(0.15, 0.03) * 0.15 * (0.5 + build), t)  # snare-ish
    k += 1
    t += BEAT / 2
add(drone(A2 - A1, 36.7, 700, 1.1), A1)
for tt0, kind, name, ln, cap in tl:
    if A1 < tt0 < A2 and kind == 'shot':
        add(tom(0.8, 70), tt0)
        add(whoosh(0.35, 0.12), tt0 - 0.3, pan=0.4)
add(riser(1.8, 0.4), A2 - 1.8)

# act 2: drop out. BUT AT NIGHT... = low braam + silence + heartbeat; then a stinger on every monster
add(braam(3.0, 36.7, 1.0, 900), A2)
add(eerie(A3 - A2, 1.6), A2)
add(drone(A3 - A2 + 0.5, 34.6, 250, 1.3), A2)
hb = A2 + 0.6
while hb < A3 - 0.3:
    add(heartbeat(0.8), hb)
    hb += 0.78
monster_cuts = [tt0 for tt0, kind, name, ln, cap in tl if kind == 'shot' and name.startswith('m')]
for j, c in enumerate(monster_cuts):
    add(braam(1.6, [36.7, 38.9, 34.6, 41.2][j % 4], 0.55 + 0.05 * j, 700 + 150 * j), c)
    add(kick(0.9, 90, 35, 0.9), c)
add(thunder(2.0, 0.25), starts['m8_bloodmoon'])
add(riser(1.5, 0.45), A3 - 1.5)

# act 3: classes — full drums, fast pulse, a hit on each power
add(impact(0.9, 2.5), A3)
t = A3 + 0.5
k = 0
while t < Q - 0.1:
    f = [146.83, 174.61, 220.0, 293.66][k % 4] * (1.0 if int((t - A3) / 2) % 2 == 0 else 1.12)
    add(pluck(f, 0.15, 0.9, 4500), t, pan=0.4 * np.sin(k * 1.3))
    if k % 2 == 0:
        add(kick(0.9), t)
    if k % 4 == 2:
        add(lp(rng.standard_normal(int(0.2 * SR)), 7000) * expdecay(0.2, 0.04) * 0.3, t)
    k += 1
    t += BEAT / 2
add(drone(Q - A3, 36.7, 900, 1.2), A3)
for name in ['c1_lineup', 'p1_storm', 'p2_bulwark', 'p3_wolf', 'p4_dome', 'p5_alch']:
    add(tom(1.0, 60), starts[name])
    add(braam(1.0, 73.4, 0.35, 2500), starts[name])
add(thunder(1.8, 0.5), starts['p1_storm'] + 0.35)

# level automation for everything above (dynamics: quiet open, building act 1, darker act 2, loud act 3)
def auto_curve():
    pts = [(0, 0.35), (A1 - 0.05, 0.55), (A1, 0.75), (A2 - 0.1, 0.9), (A2, 0.6), (M1, 0.7), (A3 - 0.05, 0.85), (A3, 1.0), (Q - 0.05, 1.0), (Q + 0.15, 0.12), (TOTAL + 1, 0.12)]
    x = np.arange(N) / SR
    return np.interp(x, [p[0] for p in pts], [p[1] for p in pts])
g_auto = auto_curve()
L *= g_auto
R *= g_auto

# the quiet moment: almost nothing... two knocks... then the reveal and the title hit
add(drone(REV - Q + 0.3, 34.6, 200, 0.5), Q)
add(heartbeat(0.6), Q + 0.3)
add(knock(0.9), Q + 1.2, pan=-0.3)
add(knock(0.9), Q + 1.5, pan=-0.3)
add(heartbeat(0.7), Q + 1.9)
add(reverse_swell(REV - (Q + 1.9) + 0.05, 0.5), Q + 1.9)
add(braam(0.6, 41.2, 0.8, 3000), REV)
add(impact(1.3, 4.5), TITLE)
add(eerie(TOTAL - TITLE, 1.3), TITLE)
add(drone(TOTAL - TITLE + 0.3, 36.7, 350, 1.1), TITLE)
add(kick(0.7, 90, 35, 1.0), DATE)
add(heartbeat(0.5), DATE + 1.0)
add(heartbeat(0.35), DATE + 2.0)

# ---------------------------------------------------------------- mix
mix = np.stack([L, R], 1)
ir_t = tt(2.6)
ir = rng.standard_normal((len(ir_t), 2)) * np.exp(-ir_t / 0.7)[:, None]
ir[:, 0] = lp(ir[:, 0], 5000)
ir[:, 1] = lp(ir[:, 1], 5000)
wet = np.stack([fftconvolve(mix[:, c], ir[:, c])[:N] for c in range(2)], 1)
wet /= np.max(np.abs(wet)) + 1e-9
dry = mix / (np.max(np.abs(mix)) + 1e-9)
out = dry * 0.85 + wet * 0.3
out = hp(out.T, 25).T
out = np.tanh(out * 1.1) / np.tanh(1.1)
out /= np.max(np.abs(out)) + 1e-9
out *= 0.89
fade = np.ones(N)
fade[-int(1.2 * SR):] = np.linspace(1, 0, int(1.2 * SR))
out *= fade[:, None]
from scipy.io import wavfile
wavfile.write(sys.argv[1] if len(sys.argv) > 1 else 'trailer.wav', SR, (out * 32767).astype(np.int16))
print('wrote', round(N / SR, 2), 's')
