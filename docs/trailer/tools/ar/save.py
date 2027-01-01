"""The trailer's save file: built once in-page (T.makeSave) and cached as JSON next to the shots."""
import os, json
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(os.environ.get('AR_SHOTS', os.path.join(HERE, '..', '..', 'shots', 'ar')), 'save.json')

SPEC = {
    'pets': [
        ['Hydra Dragon', 'Divine', 'dragon', 0.8],
        ['Luminous God Dragon', None, 'astral', 0.8],
        ['Royal Skywhale', None, 'fireworks', 0.6],
        ['Giant Panda', 'Legendary', None, 0.9],
        ['Red Panda', 'Mythic', None, 0.9],
        ['Snow Leopard', 'Legendary', 'aurora', 0.8],
        ['Polar Bear', 'Epic', None, 0.8],
        ['Sumatran Tiger', 'Mythic', 'cosmic', 0.8],
        ['Black Rhinoceros', 'Legendary', 'starfall', 0.5],
        ['Emperor Penguin', 'Rare', None, 0.8],
        ['Sea Turtle', 'Epic', None, 0.8],
        ['Mountain Gorilla', 'Legendary', None, 0.6],
        ['Okapi', 'Epic', None, 0.8],
        ['Hyacinth Macaw', 'Mythic', 'meteoric', 0.8],
        ['Amur Leopard', 'Legendary', None, 0.8],
        ['Kakapo', 'Rare', None, 0.8],
    ],
    'machines': ['Giant Panda', 'Polar Bear', 'Sumatran Tiger', 'Emperor Penguin', 'Okapi'],
    'set': {'money': 4.2e15, 'speed': 260, 'iq': 5e9, 'treadmillLevel': 21, 'tableLevel': 21, 'machineLevel': 8, 'plotLevel': 8,
            'rescued': 4821, 'wingsNewsSeen': True, 'rodeoIntroSeen': True, 'firstHatchSeen': True,
            'cutscenesSeen': {'tundra': True, 'xmasTree': True, 'hollyTrain': True, 'parade': True, 'season': True}},
}


def SAVE():
    if os.path.exists(CACHE):
        return json.load(open(CACHE))
    from harness import Game, sync_playwright
    with sync_playwright() as p:
        g = Game(p)
        s = g.js('(spec) => T.makeSave(spec)', SPEC)
        print('save errs', g.errs[:5])
        g.close()
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    json.dump(s, open(CACHE, 'w'))
    return s
