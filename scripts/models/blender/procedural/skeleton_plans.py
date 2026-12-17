"""
Writes src/data/skeleton-plans.json: a small side-on body plan for every Creature without
hand-drawn skeleton art, so Fossil Dig and Build a Dinosaur can draw a skeleton for all of them
(src/features/games/skeletons/generated.ts turns a plan into bones).

Procedural Creatures reuse their model spec (specs.py), so the skeleton has the same proportions
as the 3D model. The Creatures with sourced (non-procedural) models get a plan here, built from
the same templates. Run with any Python 3: python3 skeleton_plans.py
"""
import ast
import json
import math
import os

from specs import (ANKYLO, CERATOPS, HADRO, IGUANODONT, ORNITHO_SMALL, PARAVIAN, S, SAUROPOD, T_BIG,
                   T_MID, T_SLIM, THERIZINO, crest, horn, sp)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))

# The body-plan defaults, read from dino_lib.py so they never drift apart (dino_lib needs numpy).
_tree = ast.parse(open(os.path.join(HERE, 'dino_lib.py')).read())
DEFAULTS = {}
for node in _tree.body:
    if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name) and node.targets[0].id in ('BIPED', 'QUAD'):
        DEFAULTS[node.targets[0].id] = {k.arg: ast.literal_eval(k.value) for k in node.value.keywords}

# Hand-drawn skeletons already exist for these (src/features/games/skeletons/skeletons.ts).
HAND_DRAWN = {'tyrannosaurus-rex', 'triceratops', 'stegosaurus', 'brachiosaurus'}

# Creatures whose models came from elsewhere: a plan in the same terms as the procedural specs.
OTHERS = {
    'allosaurus': sp('Allosaurus', 9.5, T_BIG, dict(bulk=0.95, head=1.55, arm=0.95), [horn(0.25, 0.12, r=0.08, pair=True)]),
    'amargasaurus': sp('Amargasaurus', 10.0, SAUROPOD, dict(neck=2.4, neck_angle=15, tail=4.8),
                       [dict(kind='spikes', list=[dict(at=[0.1, 2.5 + 0.3 * i, 3.0 + 0.45 * i], dir=[0, 1, -0.15], len=1.0 - 0.1 * i) for i in range(5)])]),
    'ankylosaurus': sp('Ankylosaurus', 8.0, ANKYLO, {}, [dict(kind='osteoderms', z0=2.8, z1=-3.0), dict(kind='club', t=0.95, w=0.5)]),
    'baryonyx': sp('Baryonyx', 9.0, T_MID, dict(head=2.0, head_h=0.42, snout=0.3, arm=1.3)),
    'brontosaurus': sp('Brontosaurus', 22.0, SAUROPOD, dict(neck=4.2, neck_angle=20, tail=6.0, bulk=1.1)),
    'carnotaurus': sp('Carnotaurus', 8.0, T_MID, dict(head=1.15, head_h=0.6, arm=0.3),
                      [horn(0.35, 0.35, r=0.1, pair=True, dir=(0.6, 1, -0.2))]),
    'ceratosaurus': sp('Ceratosaurus', 6.0, T_MID, dict(head=1.6), [horn(0.8, 0.3, r=0.08), horn(0.3, 0.15, r=0.06, pair=True)]),
    'deinocheirus': sp('Deinocheirus', 11.0, T_MID, dict(arm=2.2, neck=2.0, neck_angle=50, head=1.5, head_h=0.4, tail=4.2),
                       [dict(kind='sail', z0=-0.6, z1=1.4, h=1.1, peak=0.5)]),
    'deinonychus': sp('Deinonychus', 3.4, PARAVIAN, dict(arm=1.5, head=1.35)),
    'dilophosaurus': sp('Dilophosaurus', 7.0, T_SLIM, dict(bulk=0.85, head=1.45),
                        [crest([(0.2, 0.0), (0.3, 0.5), (0.5, 0.7), (0.7, 0.5), (0.85, 0.0)], x=[0.08, -0.08])]),
    'diplodocus': sp('Diplodocus', 26.0, SAUROPOD, dict(neck=4.8, neck_angle=18, tail=7.0, head_tilt=-25)),
    'euoplocephalus': sp('Euoplocephalus', 6.0, ANKYLO, {}, [dict(kind='osteoderms', z0=2.8, z1=-3.0), dict(kind='club', t=0.95, w=0.45)]),
    'gallimimus': sp('Gallimimus', 6.0, T_SLIM, dict(neck=2.0, neck_angle=50, head=1.0, head_h=0.34, hip=3.0)),
    'iguanodon': sp('Iguanodon', 10.0, IGUANODONT, dict(thumb_spike=0.9)),
    'maiasaura': sp('Maiasaura', 9.0, HADRO, dict(), [crest([(0.4, 0.0), (0.55, 0.15), (0.7, 0.0)])]),
    'minmi': sp('Minmi', 3.0, ANKYLO, dict(hip=1.9, shoulder=1.6), [dict(kind='osteoderms', z0=2.6, z1=-3.2)]),
    'pachycephalosaurus': sp('Pachycephalosaurus', 4.5, ORNITHO_SMALL, dict(head=1.1, head_h=0.75, skull_hump=0.4, tail=5.0),
                             [crest([(0.0, 0.0), (0.15, 0.5), (0.45, 0.6), (0.7, 0.3), (0.8, 0.0)])]),
    'parasaurolophus': sp('Parasaurolophus', 9.5, HADRO, {}, [crest([(0.4, 0.0), (0.1, 0.5), (-0.6, 0.9), (-0.65, 0.75), (0.15, 0.25), (0.3, 0.0)])]),
    'psittacosaurus': sp('Psittacosaurus', 2.0, ORNITHO_SMALL, dict(head=1.1, head_h=0.6, snout=0.4, arm=0.7),
                         [horn(0.3, 0.15, r=0.05, up=0.2, pair=True, dir=(1, 0, -0.2))]),
    'regaliceratops': sp('Regaliceratops', 5.0, CERATOPS, {}, [horn(0.8, 0.45, r=0.12), dict(kind='frill', w=1.1, h=1.2, angle=55)]),
    'spinosaurus': sp('Spinosaurus', 14.0, T_MID, dict(head=2.0, head_h=0.42, hip=2.2, arm=1.2, tail=5.6),
                      [dict(kind='sail', z0=-1.6, z1=2.0, h=2.0, peak=0.45)]),
    'styracosaurus': sp('Styracosaurus', 5.5, CERATOPS, {}, [horn(0.8, 0.7, r=0.13),
                                                            dict(kind='frill', w=1.0, h=1.1, angle=50, spikes=[(0.2, 0.7), (0.35, 0.9), (0.5, 1.0)])]),
    'suchomimus': sp('Suchomimus', 9.5, T_MID, dict(head=2.0, head_h=0.42, snout=0.3, arm=1.3),
                     [dict(kind='sail', z0=-1.4, z1=1.6, h=0.5, peak=0.5)]),
    'therizinosaurus': sp('Therizinosaurus', 10.0, THERIZINO, dict(hand_claw=3.2)),
    'utahraptor': sp('Utahraptor', 6.0, PARAVIAN, dict(bulk=1.0, arm=1.3, head=1.4, head_h=0.5)),
    'velociraptor': sp('Velociraptor', 1.8, PARAVIAN, dict(head=1.3, head_h=0.38)),
    # A pterosaur, not a dinosaur: walks on folded wings; the skeleton art shows the long wing bones.
    'pteranodon': dict(name='Pteranodon', plan='pterosaur', body=dict(hip=1.3, shoulder=1.6, torso=1.2, neck=1.4, neck_angle=40,
                                                                     head=2.4, head_h=0.35, head_tilt=-5, tail=0.4, arm=3.2),
                       extras=[crest([(0.1, 0.0), (-0.4, 0.7), (-0.6, 0.6), (0.2, 0.0)])]),
}

KEEP = ['hip', 'shoulder', 'torso', 'torso_tilt', 'bulk', 'depth', 'back_arch', 'neck', 'neck_angle', 'head', 'head_h',
        'head_tilt', 'snout', 'skull_hump', 'tail', 'tail_droop', 'arm', 'hand_claw', 'thumb_spike']


def r2(v):
    return round(float(v), 2)


def features(spec):
    """The model's accessories, reduced to what a side-on skeleton drawing needs."""
    out = []
    for e in spec.get('extras', []):
        k = e['kind']
        if k == 'crest':
            pts = [[r2(0.3 if e.get('transverse') else a), r2(h)] for a, h in
                   ([(0.15, 0.0), (0.3, max(h for _, h in e['outline'])), (0.45, 0.0)] if e.get('transverse') else e['outline'])]
            out.append(dict(kind='crest', outline=pts))
        elif k == 'horn':
            d = e.get('dir', [0, 1, 0.3])
            out.append(dict(kind='horn', a=r2(e['a']), len=r2(e['len']), up=r2(e.get('up', 1.0)), dir=[r2(d[2]), r2(d[1])]))
        elif k == 'frill':
            out.append(dict(kind='frill', w=r2(e.get('w', 1.0)), h=r2(e.get('h', 1.0)), angle=r2(e.get('angle', 55))))
        elif k == 'plates':
            out.append(dict(kind='plates', z0=r2(e['z0']), z1=r2(e['z1']), n=e.get('n', 10), h=r2(e.get('h', 0.8)),
                            profile=e.get('profile', 'arch'), spike=e.get('shape') == 'spike'))
        elif k == 'spikes':
            pts = []
            for s in e['list']:
                d = [s['dir'][1], s['dir'][2]]
                n = math.hypot(*s['dir']) or 1
                pts.append([r2(s['at'][2]), r2(s['at'][1]), r2(s['at'][2] + s['len'] * d[1] / n), r2(s['at'][1] + s['len'] * d[0] / n)])
            out.append(dict(kind='spikes', points=pts))
        elif k == 'osteoderms':
            out.append(dict(kind='osteoderms', z0=r2(e['z0']), z1=r2(e['z1']), spiky=bool(e.get('spiky'))))
        elif k == 'sail':
            out.append(dict(kind='sail', z0=r2(e['z0']), z1=r2(e['z1']), h=r2(e['h']), peak=r2(e.get('peak', 0.5)),
                            hump=e.get('shape') == 'hump'))
        elif k == 'club':
            out.append(dict(kind='club', t=r2(e.get('t', 0.94)), w=r2(e.get('w', 0.45))))
        elif k == 'tail_spikes':
            out.append(dict(kind='tail_spikes', t0=r2(e.get('t0', 0.72)), dt=r2(e.get('dt', 0.08)), pairs=e.get('pairs', 2),
                            len=r2(e.get('len', 0.7))))
    return out


def plan(spec):
    kind = spec['plan']
    base = DEFAULTS['BIPED'] if kind in ('biped', 'pterosaur') else DEFAULTS['QUAD']
    body = {**base, **spec['body']}
    return dict(plan=kind, body={k: r2(body[k]) for k in KEEP if k in body}, features=features(spec))


if __name__ == '__main__':
    plans = {}
    for cid, spec in sorted({**S, **OTHERS}.items()):
        if cid not in HAND_DRAWN:
            plans[cid] = plan(spec)
    path = os.path.join(ROOT, 'src', 'data', 'skeleton-plans.json')
    open(path, 'w').write(json.dumps(plans, indent=1) + '\n')
    print(len(plans), 'skeleton plans written to', os.path.relpath(path, ROOT))
