"""The trailer edit: shot order, lengths, captions and title cards (shared by compose.py and music.py).
Each entry: (kind, name, length seconds, caption dict or None)
  kind 'shot' = frames from shots/NAME (starting at frame `skip`), 'card' = a title card drawn by compose.py
caption: {'text': ..., 'style': 'big' | 'label' | 'small', 'at': start offset, 'len': seconds}
"""

EDL = [
    ('shot', 's01_block', 3.2, {'text': 'IT ALL STARTS WITH', 'style': 'small', 'at': 1.0, 'len': 2.0}),
    ('card', 'ONE BLOCK.', 1.4, None),
    ('shot', 's02_hub', 2.3, {'text': 'THE HUB', 'style': 'label'}),
    ('shot', 's04_island', 2.4, {'text': 'SURVIVE THE NIGHTS', 'style': 'label'}),
    ('shot', 's05_village', 2.2, {'text': 'ENDLESS WORLDS.', 'style': 'big'}),
    ('shot', 's06_cave', 1.6, {'text': 'WILD WORLD', 'style': 'label'}),
    ('shot', 's07_cinder', 1.8, {'text': 'THE CINDERDEEP', 'style': 'label'}),
    ('shot', 's08_defence', 2.2, {'text': 'BUILD. DEFEND.', 'style': 'big'}),
    ('shot', 's09_guns', 2.0, {'text': 'GUNS + ATTACHMENTS', 'style': 'label'}),
    ('shot', 's10_guards', 2.0, {'text': 'HIRE GUARDS', 'style': 'label'}),
    ('shot', 's11_creative', 1.8, {'text': 'CREATIVE MODE', 'style': 'label'}),
    ('card', 'BUT AT NIGHT...', 1.6, None),
    ('shot', 'm1_watcher', 1.7, {'text': 'THEY ARE WATCHING.', 'style': 'big', 'at': 0.2}),
    ('shot', 'm2_knocker', 1.2, None),
    ('shot', 'm3_breath', 1.7, None),
    ('shot', 'm4_stiltskull', 1.1, None),
    ('shot', 'm5_antler', 1.1, None),
    ('shot', 'm6_mimic', 1.5, None),
    ('shot', 'm7_giant', 1.7, {'text': 'GIGANTIC', 'style': 'label'}),
    ('shot', 'm8_bloodmoon', 1.6, {'text': 'BLOOD MOON', 'style': 'label'}),
    ('shot', 'm9_evo', 1.4, {'text': 'THEY EVOLVE.', 'style': 'big', 'at': 0.3}),
    ('card', 'CHOOSE YOUR CLASS.', 1.2, None),
    ('shot', 'c1_lineup', 2.0, None),
    ('shot', 'p1_storm', 1.0, {'text': 'STORMCALLER', 'style': 'label'}),
    ('shot', 'p2_bulwark', 1.0, {'text': 'BULWARK', 'style': 'label'}),
    ('shot', 'p3_wolf', 1.0, {'text': 'BEASTMASTER', 'style': 'label'}),
    ('shot', 'p4_dome', 1.0, {'text': 'CHRONIST', 'style': 'label'}),
    ('shot', 'p5_alch', 0.9, {'text': 'ALCHEMIST', 'style': 'label'}),
    ('shot', 'f1_quiet', 2.6, None),
    ('shot', 'f2_reveal', 0.5, None),
    ('card', 'TITLE', 2.3, None),
    ('card', 'DATE', 3.8, None),
]

# first frame to use for a shot (skip frames where something is in the way)
SKIP = {'c1_lineup': 36}
# gamma lift for shots that came out too dark
LIFT = {'s04_island': 1.45, 's08_defence': 1.3, 'm8_bloodmoon': 1.5, 'f1_quiet': 1.3, 's01_block': 1.15, 'm1_watcher': 1.25, 'm2_knocker': 1.25, 'm3_breath': 1.2, 'm4_stiltskull': 1.3, 'm5_antler': 1.25, 'm9_evo': 1.2, 'm7_giant': 1.2}


def timeline():
    t, out = 0.0, []
    for e in EDL:
        out.append((t,) + e)
        t += e[2]
    return out, t


if __name__ == '__main__':
    tl, total = timeline()
    for t, kind, name, ln, cap in tl:
        print(f'{t:6.2f}  {ln:4.1f}  {kind:5s} {name:20s} {cap["text"] if cap else ""}')
    print('total', round(total, 2))
