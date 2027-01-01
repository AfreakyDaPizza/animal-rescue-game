"""The Animal Rescue trailer edit (shared by compose.py and music.py). Lengths are in BEATS at 128 BPM,
so every cut lands on the music's beat grid.
Each entry: (kind, name, beats, caption or None)   kind 'shot' = frames from shots/ar/NAME, 'card' = drawn by compose.py
caption: {'text': ..., 'style': 'big' | 'label' | 'small', 'at': start offset (s), 'len': seconds}
"""
BPM = 128
BEAT = 60 / BPM

EDL = [
    ('shot', 'h1_hub', 7, {'text': 'EVERY ANIMAL NEEDS A HERO', 'style': 'small', 'at': 0.9}),
    ('shot', 'h2_ranger', 5, {'text': 'BECOME A RANGER', 'style': 'label'}),
    ('card', 'RESCUE.', 2, None),
    ('shot', 'r1_find', 4, {'text': 'FIND ENDANGERED ANIMALS', 'style': 'label'}),
    ('shot', 'r2_chase', 5, {'text': 'BORROW THEM... AND RUN!', 'style': 'label'}),
    ('shot', 'r3_home', 4, {'text': 'BRING THEM HOME SAFE', 'style': 'label'}),
    ('card', 'EXPLORE.', 2, None),
    ('shot', 'b1_beach', 2, {'text': 'POLLUTED OCEAN', 'style': 'label'}),
    ('shot', 'b2_arctic', 2, {'text': 'ARCTIC MELTDOWN', 'style': 'label'}),
    ('shot', 'b3_mountain', 2, {'text': 'MINING MOUNTAIN', 'style': 'label'}),
    ('shot', 'b4_kingdom', 2, {'text': 'ENCHANTED KINGDOM', 'style': 'label'}),
    ('shot', 'b5_tundra', 2, {'text': 'WINTER TUNDRA', 'style': 'label'}),
    ('shot', 'b6_godfall', 2, {'text': 'GODFALL', 'style': 'label'}),
    ('card', 'BREED.', 2, None),
    ('shot', 'z1_zoo', 5, {'text': 'YOUR SAFETY ZOO', 'style': 'label'}),
    ('shot', 'm1_machines', 4, {'text': 'HAPPY MACHINES', 'style': 'label'}),
    ('shot', 't1_train', 3, {'text': 'TRAIN + UPGRADE', 'style': 'label'}),
    ('card', 'BATTLE BOSSES.', 2, None),
    ('shot', 'x1_mammoth', 3, {'text': 'ICE MAMMOTH', 'style': 'label'}),
    ('shot', 'x2_titan', 3, {'text': 'MOUNTAIN TITAN', 'style': 'label'}),
    ('shot', 'x3_lab', 3, {'text': 'THE LABORATORY', 'style': 'label'}),
    ('shot', 'x4_reaper', 3, {'text': 'PUMPKIN REAPER DRAGON', 'style': 'label'}),
    ('shot', 'x6_rodeo', 3, {'text': 'CATCH & TAME', 'style': 'label'}),
    ('card', 'NEWYEAR', 3, None),
    ('shot', 'n4_fireworks', 3, {'text': 'NEW YEAR SKY', 'style': 'label'}),
    ('shot', 'n2_wisher', 3, {'text': 'THE DRAGON WISHER', 'style': 'label'}),
    ('shot', 'n1_ride', 4, {'text': 'RIDE DRAGONS', 'style': 'label'}),
    ('shot', 'y1_hydra', 3, {'text': 'HYDRA DRAGON · DIVINE', 'style': 'label'}),
    ('shot', 'n3_wings', 4, {'text': 'CELESTIAL DRAGON WINGS', 'style': 'label'}),
    ('shot', 'a1_abuse', 4, {'text': 'ADMIN ABUSE EVERY SUNDAY!', 'style': 'big', 'at': 0.2}),
    ('card', 'TITLE', 6, None),
    ('card', 'END', 8, None),
]

SKIP = {'b3_mountain': 24, 'b5_tundra': 26, 'x6_rodeo': 18, 'n4_fireworks': 20, 'x1_mammoth': 20}
LIFT = {'x4_reaper': 1.3}


def timeline():
    t, out = 0.0, []
    for kind, name, beats, cap in EDL:
        ln = beats * BEAT
        out.append((t, kind, name, ln, cap))
        t += ln
    return out, t


if __name__ == '__main__':
    tl, total = timeline()
    for t, kind, name, ln, cap in tl:
        print(f'{t:6.2f}  {ln:4.2f}  {kind:5s} {name:16s} {cap["text"] if cap else ""}')
    print('total', round(total, 2))
