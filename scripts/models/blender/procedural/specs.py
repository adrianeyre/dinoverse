"""
Writes procedural/specs/<id>.json for the hundred-Creature expansion: one short entry per species,
built on shared body-plan templates. Run with any Python 3: python3 specs.py
The length is the real nose-to-tail length in metres (from the content log); everything else is in
body units (about 10 units nose to tail). See dino_lib.py for what each number does.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))

# ---- Body-plan templates ----------------------------------------------------------------------
T_BIG = dict(plan='biped', foot='theropod', call='rumble', body=dict(bulk=1.1, hip=2.6, head=1.65, head_h=0.64, head_w=0.46, snout=0.42, arm=0.75,
                                     neck=1.15, neck_angle=32, neck_r=0.38, tail=5.0, tail_r=0.55))
T_MID = dict(plan='biped', foot='theropod', call='rumble', body=dict(bulk=0.95, hip=2.6, head=1.45, head_h=0.52, head_w=0.38, snout=0.38, arm=0.95,
                                     neck=1.3, neck_angle=38, neck_r=0.32, tail=5.3, tail_r=0.48))
T_SLIM = dict(plan='biped', foot='theropod', call='chirp', body=dict(bulk=0.72, hip=2.8, head=1.3, head_h=0.38, head_w=0.27, snout=0.3, arm=1.1,
                                      neck=1.7, neck_angle=45, neck_r=0.23, tail=5.6, tail_r=0.38, thigh_r=0.36))
T_EARLY = dict(plan='biped', foot='theropod', call='chirp', body=dict(bulk=0.78, hip=2.6, head=1.25, head_h=0.44, head_w=0.3, snout=0.36, arm=1.05,
                                       neck=1.35, neck_angle=40, neck_r=0.26, tail=5.4, tail_r=0.4, thigh_r=0.38,
                                       fingers=3))
PROSAUROPOD = dict(plan='biped', foot='prosauropod', call='bellow', body=dict(bulk=1.0, hip=2.8, torso=2.3, torso_tilt=8, neck=2.5, neck_angle=28,
                                           neck_r=0.27, head=0.85, head_h=0.36, head_w=0.28, snout=0.6, tail=4.8,
                                           tail_r=0.5, arm=1.25, arm_r=0.11, thumb_spike=0.55, toes=4))
SAUROPOD = dict(plan='quad', foot='sauropod', call='bellow', body=dict(hip=2.0, shoulder=2.1, torso=2.2, bulk=0.95, depth=1.0, neck=3.8, neck_angle=32,
                                       neck_r=0.4, head=0.85, head_h=0.38, head_w=0.31, snout=0.75, head_tilt=-18,
                                       tail=5.0, tail_r=0.55, tail_droop=0.5, feet='column', leg_r=0.32, arm_r=0.29,
                                       toes=3, front_toes=1, knee=0.04, elbow=0.03, belly=0.1))
QUAD_PROSAUROPOD = dict(plan='quad', foot='prosauropod', call='bellow', body=dict(hip=2.1, shoulder=1.8, torso=2.4, bulk=0.95, neck=2.4, neck_angle=22,
                                               neck_r=0.3, head=0.85, head_h=0.36, head_w=0.29, snout=0.6, head_tilt=-15,
                                               tail=4.8, tail_r=0.5, feet='toes', toes=4, front_toes=4, leg_r=0.3,
                                               arm_r=0.24, thumb_spike=0.4))
STEGO = dict(plan='quad', foot='quad', call='grunt', body=dict(hip=2.4, shoulder=1.5, torso=2.6, neck=0.9, neck_angle=0, neck_r=0.35, head=0.9,
                                    head_h=0.35, head_w=0.3, snout=0.5, head_tilt=-25, tail=4.6, tail_droop=0.5,
                                    leg_r=0.34, arm_r=0.27, feet='column', toes=3, front_toes=3))
ANKYLO = dict(plan='quad', foot='quad', call='grunt', body=dict(hip=1.6, shoulder=1.45, torso=3.2, bulk=1.25, depth=0.78, back_arch=0.3, neck=0.6,
                                     neck_angle=5, neck_r=0.42, head=0.95, head_h=0.42, head_w=0.48, snout=0.7,
                                     head_tilt=-15, tail=3.7, tail_r=0.45, tail_droop=0.35, leg_r=0.33, arm_r=0.29,
                                     feet='column', toes=3, front_toes=3, splay=0.1))
ORNITHO_SMALL = dict(plan='biped', foot='ornithopod', call='hoot', body=dict(bulk=0.8, hip=2.45, torso=1.8, neck=0.95, neck_angle=32, neck_r=0.27,
                                             head=1.0, head_h=0.44, head_w=0.33, snout=0.42, tail=5.5, tail_r=0.42,
                                             arm=0.75, fingers=4, finger_len=0.8, hand_claw=0.6, toes=3))
IGUANODONT = dict(plan='quad', foot='hadrosaur', call='honk', body=dict(hip=2.7, shoulder=1.9, torso=3.0, bulk=0.95, depth=1.0, neck=1.3,
                                         neck_angle=30, neck_r=0.36, head=1.4, head_h=0.5, head_w=0.36, snout=0.55,
                                         head_tilt=-25, tail=4.9, tail_r=0.55, tail_droop=0.55, feet='toes', toes=3,
                                         front_toes=3, leg_r=0.37, arm_r=0.2, knee=0.1, elbow=0.06))
HADRO = dict(plan='quad', foot='hadrosaur', call='honk', body=dict(hip=2.7, shoulder=1.9, torso=3.0, bulk=0.95, depth=1.0, neck=1.35, neck_angle=35,
                                    neck_r=0.36, head=1.45, head_h=0.5, head_w=0.38, snout=0.6, snout_w=1.5,
                                    head_tilt=-28, tail=4.9, tail_r=0.55, tail_droop=0.55, feet='toes', toes=3,
                                    front_toes=3, leg_r=0.37, arm_r=0.2, knee=0.1, elbow=0.06))
CERATOPS = dict(plan='quad', foot='quad', call='grunt', body=dict(hip=1.9, shoulder=1.6, torso=2.6, bulk=1.15, depth=0.95, neck=0.6,
                                       neck_angle=12, neck_r=0.46, head=2.1, head_h=0.78, head_w=0.52, snout=0.5,
                                       head_tilt=-12, tail=3.3, tail_r=0.5, tail_droop=0.4, feet='toes', toes=4,
                                       front_toes=4, leg_r=0.36, arm_r=0.33, toe_len=0.8))
PARAVIAN = dict(plan='biped', foot='bird', call='chirp', body=dict(bulk=0.75, hip=2.7, torso=1.7, neck=1.3, neck_angle=45, neck_r=0.27, head=1.1,
                                        head_h=0.42, head_w=0.3, snout=0.32, tail=5.2, tail_r=0.36, arm=1.5, arm_r=0.1,
                                        fingers=3, finger_len=1.4, hallux=True, thigh_r=0.38))
THERIZINO = dict(plan='biped', foot='bird', call='hoot', body=dict(bulk=1.0, hip=2.6, torso=1.9, torso_tilt=22, belly=0.25, neck=1.5,
                                         neck_angle=55, neck_r=0.28, head=0.85, head_h=0.38, head_w=0.28, snout=0.5,
                                         tail=3.4, tail_r=0.45, arm=1.5, arm_r=0.12, finger_len=1.8, hand_claw=2.6,
                                         toes=4, arms_down=0.4))
OVIRAPTOR = dict(plan='biped', foot='bird', call='chirp', body=dict(bulk=0.85, hip=2.7, torso=1.8, neck=1.6, neck_angle=50, neck_r=0.27,
                                         head=0.95, head_h=0.62, head_w=0.33, snout=0.35, skull_hump=0.15, tail=3.8,
                                         tail_r=0.4, arm=1.3, arm_r=0.1, finger_len=1.3, hallux=True))

# ---- Colour palettes --------------------------------------------------------------------------
PAL = dict(
    olive=dict(back='#4d5631', side='#7d8550', belly='#d8d2a6'),
    sand=dict(back='#7a6240', side='#a88c5c', belly='#e6d9b4'),
    rust=dict(back='#6a3b26', side='#a0603a', belly='#e2c49c'),
    slate=dict(back='#4a5058', side='#7b818a', belly='#d5d4cc'),
    forest=dict(back='#2f4a33', side='#55744e', belly='#cfd3a8'),
    ochre=dict(back='#7c5a1e', side='#b68a3c', belly='#ecdcae'),
    umber=dict(back='#4b3a2a', side='#7a6146', belly='#d9c6a2'),
    teal=dict(back='#2f4f4f', side='#5a7d77', belly='#d2d8c4'),
    clay=dict(back='#7d4e3a', side='#b07a5c', belly='#ecd6bc'),
    stone=dict(back='#615a4d', side='#908774', belly='#ddd5c1'),
    moss=dict(back='#3c4a26', side='#6a7a3e', belly='#d6d09a'),
    plum=dict(back='#4f3a44', side='#7f6470', belly='#dccfcf'),
)


def colours(pal, **kw):
    c = dict(PAL[pal])
    c.setdefault('mottle', 0.28)
    c.update(kw)
    return c


def bands(colour, period=0.6, width=0.3, zmin=-5, zmax=2.5, minUp=-0.2):
    return dict(colour=colour, period=period, width=width, zmin=zmin, zmax=zmax, minUp=minUp)


def sp(name, length, tpl, body=None, extras=None, col=None, **kw):
    out = dict(name=name, length=length, plan=tpl['plan'], foot=tpl['foot'], call=tpl['call'],
               body={**tpl['body'], **(body or {})}, extras=extras or [], colours=col)
    out.update(kw)
    return out


def crest(outline, x=None, thick=0.07, **kw):
    d = dict(kind='crest', outline=outline, thick=thick, **kw)
    if x is not None:
        d['x'] = x
    return d


def horn(a, length, r=0.1, up=1.0, pair=False, x=0.5, dir=(0, 1, 0.3), name='horn', bend=None):
    d = dict(kind='horn', a=a, len=length, r=r, up=up, pair=pair, x=x, dir=list(dir), name=name)
    if bend:
        d['bend'] = bend
    return d


def fuzz(z0, z1, n=14, h=0.25, r=0.07):
    return dict(kind='fuzz', z0=z0, z1=z1, n=n, h=h, r=r)


def oste(z0, z1, rows=(0, 30, 60, 85), n=10, h=0.12, r=0.1, spiky=False, grow=0):
    return dict(kind='osteoderms', z0=z0, z1=z1, rows=list(rows), n=n, h=h, r=r, spiky=spiky, grow=grow)


BEAK = dict(beak='#4a3f33', beakFrom=0.84)
FEATHER_STD = dict(mottle=0.2)

S = {}
# ---- Late and Middle Triassic -----------------------------------------------------------------
S['nyasasaurus'] = sp('Nyasasaurus', 2.5, T_EARLY, dict(neck=1.6, head=1.1), col=colours('clay', bands=bands('#5a3424', 0.55, 0.25)))
S['herrerasaurus'] = sp('Herrerasaurus', 4.5, T_MID, dict(head=1.55, head_h=0.5, bulk=0.9, arm=1.0), col=colours('rust', bands=bands('#4a2618', 0.7, 0.25)))
S['eoraptor'] = sp('Eoraptor', 1.0, T_EARLY, dict(head=1.1, head_h=0.42, arm=1.0), col=colours('sand', bands=bands('#5d4a2e', 0.5, 0.25)))
S['staurikosaurus'] = sp('Staurikosaurus', 2.25, T_EARLY, dict(head=1.35, head_h=0.46), col=colours('umber', bands=bands('#2e2318', 0.6, 0.22)))
S['saturnalia'] = sp('Saturnalia', 1.5, PROSAUROPOD, dict(neck=1.9, head=0.8, bulk=0.8, thumb_spike=0.3, arm=1.1), col=colours('moss', bands=bands('#2b3519', 0.55, 0.25)))
S['eodromaeus'] = sp('Eodromaeus', 1.2, T_SLIM, dict(neck=1.4, head=1.15, head_h=0.38), col=colours('ochre', bands=bands('#5a3f12', 0.45, 0.3)))
S['buriolestes'] = sp('Buriolestes', 1.5, PROSAUROPOD, dict(neck=1.6, head=1.0, head_h=0.4, bulk=0.75, thumb_spike=0.25, snout=0.4), col=colours('slate', bands=bands('#2f343b', 0.5, 0.25)))
S['coelophysis'] = sp('Coelophysis', 3.0, T_SLIM, {}, col=colours('sand', bands=bands('#6b4f2c', 0.55, 0.25)))
S['plateosaurus'] = sp('Plateosaurus', 8.0, PROSAUROPOD, {}, col=colours('olive', bands=bands('#38401f', 0.7, 0.25)))
S['riojasaurus'] = sp('Riojasaurus', 6.6, QUAD_PROSAUROPOD, dict(bulk=1.1), col=colours('stone'))
S['liliensternus'] = sp('Liliensternus', 5.2, T_SLIM, dict(bulk=0.82, head=1.4, head_h=0.44),
                        [crest([(0.25, 0.0), (0.35, 0.3), (0.55, 0.42), (0.75, 0.28), (0.92, 0.03)], x=[0.07, -0.07], thick=0.05)],
                        colours('ochre', accent='#a03a22', accent2='#e0a050', bands=bands('#5a3f12', 0.6, 0.25)))
S['mussaurus'] = sp('Mussaurus', 6.0, PROSAUROPOD, dict(bulk=1.05, neck=2.2), col=colours('forest'))
S['thecodontosaurus'] = sp('Thecodontosaurus', 1.5, PROSAUROPOD, dict(neck=1.3, head=1.05, head_h=0.45, bulk=0.85, thumb_spike=0.4), col=colours('teal', bands=bands('#203636', 0.5, 0.22)))
S['tawa'] = sp('Tawa', 2.5, T_SLIM, dict(neck=1.45, head=1.25, head_h=0.42, bulk=0.78), col=colours('rust', bands=bands('#4d2a1a', 0.5, 0.28)))
S['efraasia'] = sp('Efraasia', 6.5, PROSAUROPOD, dict(neck=2.3, bulk=0.9), col=colours('umber', bands=bands('#2f2418', 0.8, 0.2)))
S['lessemsaurus'] = sp('Lessemsaurus', 9.0, QUAD_PROSAUROPOD, dict(bulk=1.2, depth=1.15, neck=2.5, hip=2.3, shoulder=2.2, back_arch=0.4), col=colours('sand'))
# ---- Early Jurassic --------------------------------------------------------------------------
S['scelidosaurus'] = sp('Scelidosaurus', 4.0, ANKYLO, dict(hip=2.0, shoulder=1.5, bulk=0.95, depth=0.85, neck=0.8, head=0.8, head_w=0.3, head_h=0.33, tail=4.6, snout=0.5),
                        [oste(2.6, -3.6, rows=(0, 35, 70), n=14, h=0.14, r=0.08, spiky=True), horn(0.05, 0.12, r=0.05, up=0.9, pair=True, x=0.6, dir=(0.4, 0.6, -0.6))], colours('stone', armour='#3d382f', **BEAK))
S['massospondylus'] = sp('Massospondylus', 5.0, PROSAUROPOD, dict(neck=2.4, head=0.8), col=colours('clay', bands=bands('#5e3527', 0.7, 0.22)))
S['heterodontosaurus'] = sp('Heterodontosaurus', 1.2, ORNITHO_SMALL, dict(head=1.0, head_h=0.48, fingers=5, arm=0.95, finger_len=1.1, hand_claw=1.0),
                            [horn(0.68, 0.22, r=0.05, up=-1.0, pair=True, x=0.75, dir=(0, -1, 0.25)), fuzz(-2.5, 1.5, n=16, h=0.3, r=0.05)],
                            colours('ochre', feather='#5a3e1a', bands=bands('#4c3510', 0.45, 0.3), **BEAK))
S['lesothosaurus'] = sp('Lesothosaurus', 1.0, ORNITHO_SMALL, dict(head=0.9, arm=0.65), col=colours('sand', **BEAK, bands=bands('#6c5536', 0.45, 0.25)))
S['scutellosaurus'] = sp('Scutellosaurus', 1.3, ORNITHO_SMALL, dict(tail=6.3, arm=0.85), [oste(1.6, -4.5, rows=(0, 30, 60), n=18, h=0.09, r=0.06, spiky=True)],
                         colours('olive', armour='#333a20', **BEAK))
S['cryolophosaurus'] = sp('Cryolophosaurus', 6.5, T_MID, dict(head=1.5),
                          [crest([(-0.95, 0.0), (-0.7, 0.5), (-0.35, 0.75), (0.0, 0.62), (0.35, 0.75), (0.7, 0.5), (0.95, 0.0)], transverse=True, a=0.28, thick=0.06)],
                          colours('slate', accent='#b24a2a', accent2='#f0c070', bands=bands('#2c3138', 0.6, 0.25)))
S['lufengosaurus'] = sp('Lufengosaurus', 6.0, PROSAUROPOD, dict(neck=2.3, head=0.9), col=colours('rust'))
S['anchisaurus'] = sp('Anchisaurus', 2.2, PROSAUROPOD, dict(neck=2.0, bulk=0.8), col=colours('moss', bands=bands('#2b3519', 0.6, 0.22)))
S['megapnosaurus'] = sp('Megapnosaurus', 2.2, T_SLIM, dict(head=1.2), col=colours('ochre', bands=bands('#4a3412', 0.5, 0.3)))
S['vulcanodon'] = sp('Vulcanodon', 8.0, SAUROPOD, dict(neck=3.0, neck_angle=18, hip=2.1, shoulder=1.9, toes=4, front_toes=3), col=colours('umber'))
S['sinosaurus'] = sp('Sinosaurus', 5.6, T_MID, dict(head=1.5), [crest([(0.15, 0.0), (0.25, 0.6), (0.45, 0.85), (0.65, 0.55), (0.85, 0.05)], x=[0.08, -0.08], thick=0.05)],
                     colours('forest', accent='#c8642a', accent2='#f2c35a', bands=bands('#1f3322', 0.65, 0.25)))
S['barapasaurus'] = sp('Barapasaurus', 18.0, SAUROPOD, dict(neck=3.6), col=colours('slate'))
S['ledumahadi'] = sp('Ledumahadi', 9.0, QUAD_PROSAUROPOD, dict(bulk=1.3, depth=1.2, hip=2.2, shoulder=2.0, neck=2.2, leg_r=0.38, arm_r=0.33, back_arch=0.5), col=colours('clay'))
# ---- Middle Jurassic -------------------------------------------------------------------------
S['patagosaurus'] = sp('Patagosaurus', 16.0, SAUROPOD, dict(neck=3.4), col=colours('sand'))
S['megalosaurus'] = sp('Megalosaurus', 9.0, T_BIG, dict(bulk=1.0, head=1.6), col=colours('umber', bands=bands('#3a2b1d', 0.6, 0.28)))
S['shunosaurus'] = sp('Shunosaurus', 9.5, SAUROPOD, dict(neck=2.7, neck_angle=22, tail=4.6),
                      [dict(kind='club', t=0.95, w=0.32),
                       dict(kind='tail_spikes', pairs=2, t0=0.9, dt=0.05, len=0.3, r=0.06, up=0.7, out=0.7, back=0.2)],
                      colours('teal', horn='#d8cbb0', armour='#2c4040'))
S['cetiosaurus'] = sp('Cetiosaurus', 16.0, SAUROPOD, dict(neck=3.0, neck_angle=20, bulk=1.05), col=colours('stone'))
S['huayangosaurus'] = sp('Huayangosaurus', 4.5, STEGO, dict(hip=2.1, shoulder=1.6, head=1.0),
                         [dict(kind='plates', z0=3.2, z1=0.0, n=6, h=0.45, w=0.5, profile='up', shape='spike'),
                          dict(kind='plates', z0=-0.2, z1=-3.8, n=6, h=0.55, shape='spike', profile='down', lean=0.5),
                          dict(kind='spikes', anchor='spikes', list=[dict(at=[0.65, 1.6, 2.4], dir=[1, 0.3, -0.3], len=0.8, r=0.09)]),
                          dict(kind='tail_spikes', pairs=2, t0=0.8, dt=0.09, len=0.6, r=0.06)],
                         colours('rust', accent='#d3b07a', horn='#e8dcc0', **BEAK))
S['monolophosaurus'] = sp('Monolophosaurus', 5.5, T_MID, dict(head=1.55), [crest([(0.05, 0.0), (0.2, 0.5), (0.5, 0.62), (0.8, 0.45), (0.98, 0.0)], thick=0.12)],
                          colours('ochre', accent='#8a3a1c', accent2='#d8955a', bands=bands('#5a3f12', 0.6, 0.25)))
S['gasosaurus'] = sp('Gasosaurus', 4.0, T_MID, dict(bulk=0.9), col=colours('stone', bands=bands('#38332a', 0.5, 0.28)))
S['omeisaurus'] = sp('Omeisaurus', 18.0, SAUROPOD, dict(neck=4.8, neck_angle=28, tail=4.5), col=colours('olive'))
S['eustreptospondylus'] = sp('Eustreptospondylus', 6.0, T_MID, dict(head=1.5), col=colours('teal', bands=bands('#1e3535', 0.6, 0.25)))
S['kulindadromeus'] = sp('Kulindadromeus', 1.5, ORNITHO_SMALL, dict(tail=5.8), [fuzz(-1.5, 2.2, n=18, h=0.32, r=0.07)],
                         colours('rust', feather='#7a4630', **BEAK, bands=bands('#4d2a1a', 0.4, 0.3, zmin=-5.5, zmax=-1.5)))
S['proceratosaurus'] = sp('Proceratosaurus', 3.0, T_MID, dict(head=1.45, bulk=0.8), [crest([(0.45, 0.0), (0.6, 0.35), (0.8, 0.5), (0.95, 0.15), (1.0, 0.0)], thick=0.07)],
                          colours('sand', accent='#7a3a22', feather='#7b6040'))
S['agilisaurus'] = sp('Agilisaurus', 1.2, ORNITHO_SMALL, dict(tail=5.8, arm=0.7), col=colours('forest', **BEAK, bands=bands('#1f3322', 0.45, 0.25)))
S['spinophorosaurus'] = sp('Spinophorosaurus', 13.0, SAUROPOD, dict(neck=3.4, neck_angle=35),
                           [dict(kind='tail_spikes', pairs=2, t0=0.88, dt=0.05, len=0.35, r=0.06, up=0.8, out=0.6, back=0.3)], colours('ochre'))
# ---- Late Jurassic ---------------------------------------------------------------------------
S['sinraptor'] = sp('Sinraptor', 8.0, T_BIG, dict(bulk=0.95, head=1.6), [crest([(0.2, 0.0), (0.4, 0.18), (0.7, 0.18), (0.95, 0.0)], x=[0.1, -0.1], thick=0.06)],
                    colours('sand', accent='#8a6a3a', bands=bands('#5d4a2e', 0.7, 0.25)))
S['yangchuanosaurus'] = sp('Yangchuanosaurus', 9.0, T_BIG, dict(head=1.7), [crest([(0.35, 0.0), (0.55, 0.2), (0.85, 0.22), (1.0, 0.0)], thick=0.08)],
                           colours('rust', accent='#4a2618', bands=bands('#4a2618', 0.7, 0.25)))
S['guanlong'] = sp('Guanlong', 3.0, T_MID, dict(head=1.35, bulk=0.75, arm=1.2),
                   [crest([(0.05, 0.0), (0.1, 0.9), (0.3, 1.25), (0.6, 1.05), (0.85, 0.6), (1.0, 0.0)], thick=0.06)],
                   colours('slate', accent='#d0542a', accent2='#f5c66a', feather='#565c66'))
S['yinlong'] = sp('Yinlong', 1.2, ORNITHO_SMALL, dict(head=1.1, head_h=0.55, head_w=0.42, snout=0.4, arm=0.6),
                  [dict(kind='frill', a=0.05, w=0.32, h=0.25, angle=40, thick=0.06)], colours('olive', **BEAK, frill='#5d6a3a'))
S['anchiornis'] = sp('Anchiornis', 0.4, PARAVIAN, dict(arm=1.6),
                     [dict(kind='wings', w=0.8, len=1.0), dict(kind='tail_fan', t0=0.35, w=0.35, extra=0.3),
                      crest([(0.05, 0.0), (0.0, 0.6), (0.25, 0.75), (0.5, 0.3), (0.6, 0.0)], thick=0.08), fuzz(-1.0, 2.6, n=14, h=0.25, r=0.08)],
                     dict(back='#2a2a2c', side='#4a4a4e', belly='#8d8d90', mottle=0.12, feather='#2b2b2e', accent='#a5422c', accent2='#c0582e',
                          featherBands=dict(colour='#e8e6e0', period=0.35, width=0.35)))
S['limusaurus'] = sp('Limusaurus', 1.7, T_SLIM, dict(head=1.1, head_h=0.38, snout=0.32, arm=0.55, neck=1.8), col=colours('moss', **BEAK, bands=bands('#2b3519', 0.45, 0.25)))
S['mamenchisaurus'] = sp('Mamenchisaurus', 22.0, SAUROPOD, dict(neck=6.2, neck_angle=24, tail=4.6, neck_r=0.3), col=colours('slate'))
S['kentrosaurus'] = sp('Kentrosaurus', 4.5, STEGO, {},
                       [dict(kind='plates', z0=3.0, z1=0.1, n=6, h=0.6, w=0.7, profile='up'),
                        dict(kind='plates', z0=-0.2, z1=-4.0, n=7, h=0.85, shape='spike', profile='up', lean=0.55, anchor='tail_spikes'),
                        dict(kind='spikes', anchor='spikes', list=[dict(at=[0.75, 1.9, 0.2], dir=[1, 0.05, -0.5], len=1.1, r=0.1)])],
                       colours('sand', accent='#9a5a30', accent2='#e0b070', horn='#e8dcc0', **BEAK))
S['camarasaurus'] = sp('Camarasaurus', 15.0, SAUROPOD, dict(neck=2.9, neck_angle=38, head=0.85, head_h=0.45, snout=0.85, tail=3.8, shoulder=2.3), col=colours('olive'))
S['apatosaurus'] = sp('Apatosaurus', 22.0, SAUROPOD, dict(neck=4.2, neck_angle=18, neck_r=0.55, bulk=1.1, tail=6.0, head_tilt=-20), col=colours('stone'))
S['giraffatitan'] = sp('Giraffatitan', 22.0, SAUROPOD, dict(hip=2.0, shoulder=2.9, neck=3.5, neck_angle=46, tail=3.8, head=0.85, head_h=0.4, skull_hump=0.2), col=colours('slate'))
S['dryosaurus'] = sp('Dryosaurus', 3.0, ORNITHO_SMALL, dict(hip=2.6, neck=1.1, arm=0.7), col=colours('forest', **BEAK, bands=bands('#1f3322', 0.5, 0.25)))
S['camptosaurus'] = sp('Camptosaurus', 6.0, IGUANODONT, dict(hip=2.6, shoulder=1.6, head=1.3), col=colours('umber', **BEAK, bands=bands('#2e2318', 0.7, 0.25)))
S['torvosaurus'] = sp('Torvosaurus', 10.0, T_BIG, dict(head=1.75, arm=0.6), col=colours('clay', bands=bands('#4f2c20', 0.7, 0.28)))
S['compsognathus'] = sp('Compsognathus', 1.0, T_SLIM, dict(head=1.2, head_h=0.42, arm=0.8), [], colours('ochre', feather='#7a5520', bands=bands('#4c3510', 0.45, 0.3)))
S['archaeopteryx'] = sp('Archaeopteryx', 0.5, PARAVIAN, dict(arm=1.7, head=1.0),
                        [dict(kind='wings', w=1.0, len=1.2), dict(kind='tail_fan', t0=0.15, w=0.5, extra=0.4), fuzz(-0.5, 2.6, n=12, h=0.2, r=0.08)],
                        dict(back='#2b2723', side='#4a4038', belly='#a2968a', mottle=0.15, feather='#2c2723',
                             featherBands=dict(colour='#6b5d50', period=0.5, width=0.3)))
S['miragaia'] = sp('Miragaia', 6.0, STEGO, dict(neck=2.2, neck_angle=12, head=0.85),
                   [dict(kind='plates', z0=4.2, z1=0.3, n=8, h=0.55, w=0.75, profile='up'),
                    dict(kind='plates', z0=0.0, z1=-3.2, n=4, h=0.7, w=0.75, profile='down'),
                    dict(kind='tail_spikes', pairs=2, t0=0.8, dt=0.09, len=0.8, r=0.07)],
                   colours('olive', accent='#b8682c', accent2='#ecc070', horn='#e8dcc0', **BEAK))
# ---- Early Cretaceous ------------------------------------------------------------------------
S['bajadasaurus'] = sp('Bajadasaurus', 9.0, SAUROPOD, dict(neck=2.6, neck_angle=12, head=0.8, head_tilt=-30, tail=4.8),
                       [dict(kind='spikes', anchor='spikes', list=[dict(at=[0.14, y, z], dir=[0.15, 1, 1.0 - 0.15 * i], len=1.25 - 0.18 * i, r=0.06, part='spike')
                                                                   for i, (y, z) in enumerate([(2.45, 4.6), (2.35, 4.0), (2.3, 3.4), (2.25, 2.8)])])],
                       colours('clay', horn='#3b2a20'))
S['hylaeosaurus'] = sp('Hylaeosaurus', 5.0, ANKYLO, dict(head_w=0.4),
                       [oste(2.9, -3.2, rows=(0, 30, 60), n=14, h=0.12, r=0.1),
                        dict(kind='spikes', anchor='spikes', list=[dict(at=[0.95, 1.3, 2.8], dir=[1, 0.3, 0.1], len=0.7, r=0.1),
                                                                    dict(at=[1.0, 1.25, 2.2], dir=[1, 0.25, -0.1], len=0.6, r=0.1),
                                                                    dict(at=[0.95, 1.3, 1.6], dir=[1, 0.25, -0.2], len=0.5, r=0.09)])],
                       colours('stone', armour='#3f392f', horn='#d8cbb0', **BEAK))
S['eotyrannus'] = sp('Eotyrannus', 4.5, T_MID, dict(arm=1.25, bulk=0.85), [], colours('rust', feather='#6a3b26', bands=bands('#4a2618', 0.6, 0.25)))
S['hypsilophodon'] = sp('Hypsilophodon', 1.8, ORNITHO_SMALL, dict(fingers=5), col=colours('olive', **BEAK, bands=bands('#38401f', 0.45, 0.25)))
S['polacanthus'] = sp('Polacanthus', 5.0, ANKYLO, {},
                      [oste(0.4, -1.4, rows=(0, 22, 44, 66), n=6, h=0.12, r=0.16),
                       dict(kind='spikes', anchor='spikes', list=[dict(at=[0.25, 1.75, 3.0 - 0.5 * i], dir=[0.6, 1, -0.2], len=0.75 - 0.05 * i, r=0.1) for i in range(5)]),
                       oste(-1.8, -3.4, rows=(55,), n=6, h=0.3, r=0.08, spiky=True)],
                      colours('sand', armour='#4b3e2c', horn='#d8cbb0', **BEAK))
S['mantellisaurus'] = sp('Mantellisaurus', 7.0, IGUANODONT, dict(thumb_spike=0.9, hip=2.6, shoulder=1.6), col=colours('forest', **BEAK, horn='#e0d4b8'))
S['concavenator'] = sp('Concavenator', 6.0, T_MID, dict(bulk=0.85), [dict(kind='sail', z0=-1.2, z1=0.6, h=0.95, peak=0.45, shape='hump', thick=0.12)],
                       colours('teal', accent='#7a3a2a', accent2='#e0904a', bands=bands('#1e3535', 0.6, 0.25)))
S['neovenator'] = sp('Neovenator', 7.5, T_BIG, dict(bulk=0.92, head=1.6), col=colours('slate', bands=bands('#2c3138', 0.65, 0.25)))
S['sinosauropteryx'] = sp('Sinosauropteryx', 1.0, T_SLIM, dict(arm=0.6, tail=6.2), [fuzz(-5.0, 2.8, n=24, h=0.18, r=0.06)],
                          dict(back='#8a4a22', side='#b0662e', belly='#efe3cc', mottle=0.1, feather='#9a5426',
                               bands=bands('#f0e6d4', 0.42, 0.45, zmin=-6.5, zmax=-0.6, minUp=-1.0)))
S['yutyrannus'] = sp('Yutyrannus', 9.0, T_BIG, dict(bulk=1.0, arm=0.85),
                     [crest([(0.4, 0.0), (0.55, 0.25), (0.85, 0.3), (1.0, 0.0)], thick=0.07), fuzz(-4.0, 2.8, n=26, h=0.35, r=0.1)],
                     colours('umber', feather='#6b5236', accent='#a0522d'))
S['caudipteryx'] = sp('Caudipteryx', 1.0, OVIRAPTOR, dict(head=0.85, head_h=0.48, skull_hump=0.0, tail=2.6, arm=1.0),
                      [dict(kind='wings', w=0.5, len=0.8), dict(kind='tail_fan', t0=0.1, w=0.55, extra=0.6), fuzz(-1.0, 2.6, n=14, h=0.22, r=0.08)],
                      dict(back='#2a2622', side='#433b33', belly='#a89a86', mottle=0.15, feather='#2a2420', **BEAK, featherBands=dict(colour='#d8cfc0', period=0.3, width=0.35)))
S['microraptor'] = sp('Microraptor', 0.8, PARAVIAN, dict(arm=1.6),
                      [dict(kind='wings', w=0.9, len=1.1), dict(kind='tail_fan', t0=0.75, w=0.45, extra=0.4), fuzz(-1.0, 2.6, n=14, h=0.2, r=0.07)],
                      dict(back='#141820', side='#1f2633', belly='#2c3442', mottle=0.08, feather='#161c28'))
S['ouranosaurus'] = sp('Ouranosaurus', 8.3, IGUANODONT, dict(thumb_spike=0.8, hip=2.6, shoulder=1.7, head=1.45, snout_w=1.25),
                       [dict(kind='sail', z0=-2.0, z1=2.8, h=1.45, peak=0.5, thick=0.1)],
                       colours('sand', accent='#a44a2a', accent2='#f0b05a', **BEAK, horn='#e0d4b8'))
S['nigersaurus'] = sp('Nigersaurus', 9.0, SAUROPOD, dict(neck=2.4, neck_angle=0, neck_curve=0.0, head=0.8, head_h=0.28, head_tilt=-55, snout=0.9, snout_w=1.9, tail=4.6, hip=2.1, shoulder=1.8),
                      col=colours('clay'))
S['sauropelta'] = sp('Sauropelta', 5.0, ANKYLO, dict(neck=0.8, tail=4.2),
                     [oste(2.7, -3.6, rows=(0, 25, 50, 75), n=15, h=0.1, r=0.1),
                      dict(kind='spikes', anchor='spikes', list=[dict(at=[0.4, 1.6, 3.5], dir=[1, 0.5, 0.3], len=0.6, r=0.09),
                                                                  dict(at=[0.4, 1.75, 3.9], dir=[0.8, 0.8, 0.2], len=0.5, r=0.08)])],
                     colours('olive', armour='#2f361c', horn='#d8cbb0', **BEAK))
S['tenontosaurus'] = sp('Tenontosaurus', 7.0, IGUANODONT, dict(tail=6.5, hip=2.4, shoulder=1.6), col=colours('ochre', **BEAK, bands=bands('#5a3f12', 0.7, 0.22)))
S['acrocanthosaurus'] = sp('Acrocanthosaurus', 11.5, T_BIG, {}, [dict(kind='sail', z0=-3.2, z1=3.2, h=0.55, peak=0.45, thick=0.14)],
                           colours('sand', accent='#7a5a3a', accent2='#9a3a22', bands=bands('#5d4a2e', 0.7, 0.25)))
S['irritator'] = sp('Irritator', 6.5, T_MID, dict(head=2.0, head_h=0.42, head_w=0.3, snout=0.3, arm=1.1),
                    [crest([(0.1, 0.0), (0.2, 0.35), (0.35, 0.3), (0.45, 0.0)], thick=0.06)],
                    colours('teal', accent='#3a5a5a', bands=bands('#1e3535', 0.6, 0.25)))
S['sauroposeidon'] = sp('Sauroposeidon', 28.0, SAUROPOD, dict(neck=5.6, neck_angle=50, shoulder=2.6, tail=4.2), col=colours('sand'))
S['borealopelta'] = sp('Borealopelta', 5.5, ANKYLO, dict(tail=3.2),
                       [oste(3.0, -3.0, rows=(0, 25, 50, 75), n=14, h=0.1, r=0.11),
                        dict(kind='spikes', anchor='spikes', list=[dict(at=[0.8, 1.55, 3.2], dir=[1, 0.4, 0.15], len=1.0, r=0.13),
                                                                    dict(at=[0.8, 1.5, 2.6], dir=[1, 0.3, -0.1], len=0.75, r=0.11)])],
                       dict(back='#5a2e1e', side='#8a4e34', belly='#d9b896', mottle=0.15, armour='#4a2618', horn='#c8b090', beak='#3b2a20', beakFrom=0.8))
S['leaellynasaura'] = sp('Leaellynasaura', 1.0, ORNITHO_SMALL, dict(tail=8.0, head=0.95, head_h=0.48), col=colours('plum', **BEAK, bands=bands('#3a2a32', 0.5, 0.22, zmin=-8)))
# ---- Late Cretaceous -------------------------------------------------------------------------
S['muttaburrasaurus'] = sp('Muttaburrasaurus', 8.0, IGUANODONT, dict(thumb_spike=0.2, head=1.45, head_h=0.55),
                           [crest([(0.35, 0.0), (0.5, 0.3), (0.7, 0.35), (0.85, 0.15), (0.95, 0.0)], thick=0.18)],
                           colours('umber', accent='#6a4a30', **BEAK, horn='#e0d4b8'))
S['patagotitan'] = sp('Patagotitan', 37.0, SAUROPOD, dict(neck=4.2, neck_angle=30, bulk=1.1, depth=1.1, tail=4.5), col=colours('stone'))
S['giganotosaurus'] = sp('Giganotosaurus', 12.5, T_BIG, dict(bulk=1.12, head=1.75, head_h=0.66), [crest([(0.4, 0.0), (0.55, 0.12), (0.85, 0.12), (1.0, 0.0)], x=[0.1, -0.1], thick=0.06)],
                         colours('sand', accent='#5d4a2e', bands=bands('#5d4a2e', 0.75, 0.25)))
S['carcharodontosaurus'] = sp('Carcharodontosaurus', 12.0, T_BIG, dict(bulk=1.08, head=1.8, head_h=0.62), col=colours('ochre', bands=bands('#5a3f12', 0.75, 0.25)))
S['argentinosaurus'] = sp('Argentinosaurus', 35.0, SAUROPOD, dict(neck=3.6, neck_angle=28, bulk=1.2, depth=1.15, tail=4.2), col=colours('clay'))
S['rugops'] = sp('Rugops', 6.0, T_MID, dict(head=1.2, head_h=0.6, snout=0.55, arm=0.4, bulk=1.0),
                 [horn(0.55, 0.12, r=0.06, up=1.0, pair=True, x=0.4, dir=(0, 1, 0.2)), horn(0.75, 0.1, r=0.05, up=1.0, pair=True, x=0.35, dir=(0, 1, 0.2), name='horn2')],
                 colours('rust', horn='#5a3020', bands=bands('#4a2618', 0.6, 0.25)))
S['australovenator'] = sp('Australovenator', 6.0, T_MID, dict(arm=1.35, hand_claw=1.8, bulk=0.82), col=colours('clay', bands=bands('#4f2c20', 0.6, 0.25)))
S['zuniceratops'] = sp('Zuniceratops', 3.5, CERATOPS, dict(head=1.5, head_h=0.6),
                       [horn(0.32, 0.65, r=0.1, up=0.9, pair=True, x=0.5, dir=(0.15, 1, 0.5)),
                        dict(kind='frill', a=0.05, w=0.8, h=1.1, angle=48, thick=0.1)],
                       colours('sand', frill='#8a6a40', horn='#e8dcc0', **BEAK))
S['nothronychus'] = sp('Nothronychus', 5.0, THERIZINO, {}, [fuzz(-2.5, 2.5, n=18, h=0.3, r=0.09)], colours('umber', feather='#5e4a36', **BEAK))
S['megaraptor'] = sp('Megaraptor', 8.0, T_MID, dict(arm=1.35, hand_claw=2.4, head=1.6, head_h=0.46), col=colours('slate', bands=bands('#2c3138', 0.65, 0.25)))
S['gigantoraptor'] = sp('Gigantoraptor', 8.0, OVIRAPTOR, dict(head=1.0, skull_hump=0.05, bulk=0.95),
                        [dict(kind='wings', w=0.7, len=0.9), fuzz(-1.5, 2.8, n=16, h=0.3, r=0.1)],
                        colours('stone', feather='#5a4e40', **BEAK))
S['hadrosaurus'] = sp('Hadrosaurus', 8.0, HADRO, dict(skull_hump=0.12), col=colours('olive', beak='#4a3f33', beakFrom=0.86))
S['lambeosaurus'] = sp('Lambeosaurus', 9.0, HADRO, {}, [crest([(0.18, 0.0), (0.2, 0.55), (0.32, 1.0), (0.42, 0.95), (0.5, 0.5), (0.48, 0.0)], thick=0.12),
                                                         crest([(-0.05, 0.25), (-0.2, 0.55), (0.0, 0.75), (0.15, 0.45)], thick=0.08)],
                        colours('forest', accent='#c06030', accent2='#f2c35a', beak='#4a3f33', beakFrom=0.86))
S['corythosaurus'] = sp('Corythosaurus', 9.0, HADRO, {}, [crest([(-0.1, 0.0), (0.0, 0.7), (0.15, 1.1), (0.35, 1.15), (0.5, 0.8), (0.55, 0.0)], thick=0.14)],
                        colours('teal', accent='#3c6a8a', accent2='#d8e0e8', beak='#4a3f33', beakFrom=0.86))
S['edmontosaurus'] = sp('Edmontosaurus', 12.0, HADRO, dict(head=1.6, snout_w=1.7), [crest([(0.0, 0.0), (0.05, 0.3), (0.25, 0.32), (0.4, 0.0)], thick=0.08)],
                        colours('stone', accent='#8a3a2a', beak='#4a3f33', beakFrom=0.86))
S['protoceratops'] = sp('Protoceratops', 2.0, CERATOPS, dict(head=1.5, head_h=0.65, tail=3.6),
                        [dict(kind='frill', a=0.05, w=0.75, h=1.25, angle=50, thick=0.1)],
                        colours('sand', frill='#a87a4a', **BEAK))
S['albertosaurus'] = sp('Albertosaurus', 9.0, T_BIG, dict(bulk=0.92, head=1.55, arm=0.45, fingers=2, hip=2.8),
                        [horn(0.22, 0.14, r=0.08, up=1.0, pair=True, x=0.55, dir=(0.1, 1, 0.1))],
                        colours('rust', horn='#5a3020', bands=bands('#4a2618', 0.7, 0.25)))
S['majungasaurus'] = sp('Majungasaurus', 7.0, T_MID, dict(head=1.25, head_h=0.6, snout=0.5, arm=0.35, bulk=1.05, hip=2.3),
                        [horn(0.28, 0.16, r=0.12, up=1.0, dir=(0, 1, 0.2))], colours('umber', horn='#3a2a1e', bands=bands('#2e2318', 0.6, 0.25)))
S['oviraptor'] = sp('Oviraptor', 1.6, OVIRAPTOR, {},
                    [crest([(0.25, 0.0), (0.35, 0.3), (0.55, 0.4), (0.8, 0.18), (0.9, 0.0)], thick=0.06),
                     dict(kind='wings', w=0.6, len=0.9), dict(kind='tail_fan', t0=0.5, w=0.4, extra=0.4), fuzz(-1.0, 2.7, n=14, h=0.22, r=0.08)],
                    colours('slate', accent='#c0542a', accent2='#f0b45a', feather='#4a5058', **BEAK))
S['saltasaurus'] = sp('Saltasaurus', 8.5, SAUROPOD, dict(neck=2.1, neck_angle=25, bulk=1.35, depth=1.05, hip=1.7, shoulder=1.7, tail=4.0, leg_r=0.36, arm_r=0.33),
                      [oste(1.8, -2.4, rows=(0, 30, 60), n=10, h=0.12, r=0.12)], colours('sand', armour='#6a5536'))

# ==== The 200-Creature expansion (2026-12-17): 69 more, chosen for the gaps in the timeline ====
# ---- Late Triassic ---------------------------------------------------------------------------
S['gnathovorax'] = sp('Gnathovorax', 3.0, T_MID, dict(head=1.5, head_h=0.5, bulk=0.85, arm=1.0), col=colours('umber', bands=bands('#2e2318', 0.6, 0.25)))
S['panphagia'] = sp('Panphagia', 1.3, PROSAUROPOD, dict(neck=1.5, head=1.0, head_h=0.4, bulk=0.75, thumb_spike=0.25, snout=0.4), col=colours('sand', bands=bands('#5d4a2e', 0.5, 0.25)))
S['pisanosaurus'] = sp('Pisanosaurus', 1.0, ORNITHO_SMALL, dict(head=0.9, arm=0.6, tail=5.2), col=colours('clay', **BEAK, bands=bands('#5a3424', 0.45, 0.25)))
S['pampadromaeus'] = sp('Pampadromaeus', 1.2, PROSAUROPOD, dict(neck=1.5, head=1.05, head_h=0.38, bulk=0.72, thumb_spike=0.2, snout=0.38, hip=3.0), col=colours('ochre', bands=bands('#5a3f12', 0.5, 0.25)))
S['unaysaurus'] = sp('Unaysaurus', 2.5, PROSAUROPOD, dict(neck=2.0, bulk=0.85), col=colours('forest', bands=bands('#1f3322', 0.6, 0.22)))
S['chindesaurus'] = sp('Chindesaurus', 2.4, T_EARLY, dict(neck=1.5, head=1.25, hip=2.9), col=colours('rust', bands=bands('#4d2a1a', 0.55, 0.25)))
S['coloradisaurus'] = sp('Coloradisaurus', 4.0, PROSAUROPOD, dict(neck=2.2, head=0.85, head_h=0.4, bulk=0.9), col=colours('stone', bands=bands('#38332a', 0.7, 0.22)))
S['guaibasaurus'] = sp('Guaibasaurus', 1.8, PROSAUROPOD, dict(neck=1.6, head=1.05, head_h=0.4, bulk=0.75, thumb_spike=0.25, snout=0.42, hip=3.0), col=colours('teal', bands=bands('#203636', 0.5, 0.25)))
S['procompsognathus'] = sp('Procompsognathus', 1.0, T_SLIM, dict(head=1.2, head_h=0.4), col=colours('moss', bands=bands('#2b3519', 0.45, 0.28)))
S['ingentia'] = sp('Ingentia', 10.0, QUAD_PROSAUROPOD, dict(bulk=1.3, depth=1.2, neck=2.7, hip=2.3, shoulder=2.1, back_arch=0.45, leg_r=0.37, arm_r=0.32), col=colours('ochre'))
S['daemonosaurus'] = sp('Daemonosaurus', 1.5, T_EARLY, dict(head=1.0, head_h=0.5, snout=0.5, neck=1.3), col=colours('plum', bands=bands('#3a2a32', 0.5, 0.25)))
S['pantydraco'] = sp('Pantydraco', 3.0, PROSAUROPOD, dict(neck=1.8, head=0.95, head_h=0.42, bulk=0.8, thumb_spike=0.35), col=colours('slate', bands=bands('#2f343b', 0.55, 0.25)))
# ---- Early Jurassic --------------------------------------------------------------------------
S['dracovenator'] = sp('Dracovenator', 5.5, T_MID, dict(head=1.5, head_h=0.46, bulk=0.85),
                       [crest([(0.2, 0.0), (0.3, 0.35), (0.5, 0.5), (0.7, 0.35), (0.85, 0.02)], x=[0.08, -0.08], thick=0.05)],
                       colours('clay', accent='#8a2a1a', accent2='#e8a050', bands=bands('#4f2c20', 0.6, 0.25)))
S['abrictosaurus'] = sp('Abrictosaurus', 1.2, ORNITHO_SMALL, dict(head=1.0, head_h=0.48, fingers=5, arm=0.9),
                        [horn(0.68, 0.2, r=0.045, up=-1.0, pair=True, x=0.75, dir=(0, -1, 0.25), name='tusks'), fuzz(-2.5, 1.5, n=14, h=0.25, r=0.05)],
                        colours('sand', feather='#6c5536', **BEAK, bands=bands('#6c5536', 0.45, 0.28)))
S['yunnanosaurus'] = sp('Yunnanosaurus', 7.0, PROSAUROPOD, dict(neck=2.3, bulk=1.05), col=colours('olive', bands=bands('#38401f', 0.75, 0.22)))
S['sarahsaurus'] = sp('Sarahsaurus', 4.3, PROSAUROPOD, dict(neck=2.1, bulk=0.9, thumb_spike=0.6, arm=1.3), col=colours('rust', bands=bands('#4d2a1a', 0.7, 0.22)))
S['glacialisaurus'] = sp('Glacialisaurus', 6.5, QUAD_PROSAUROPOD, dict(bulk=1.05), col=colours('slate', bands=bands('#2f343b', 0.8, 0.2)))
S['segisaurus'] = sp('Segisaurus', 1.0, T_SLIM, dict(head=1.15, arm=1.0), col=colours('ochre', bands=bands('#4a3412', 0.45, 0.3)))
S['seitaad'] = sp('Seitaad', 4.0, PROSAUROPOD, dict(neck=2.1, bulk=0.88), col=colours('sand', bands=bands('#6c5536', 0.7, 0.22)))
S['emausaurus'] = sp('Emausaurus', 2.5, ANKYLO, dict(hip=2.0, shoulder=1.55, bulk=0.9, depth=0.85, neck=0.8, head=0.85, head_w=0.3, head_h=0.33, tail=4.4, snout=0.45),
                     [oste(2.4, -3.4, rows=(0, 35, 70), n=12, h=0.12, r=0.08, spiky=True)], colours('olive', armour='#333a20', **BEAK))
S['ohmdenosaurus'] = sp('Ohmdenosaurus', 4.0, SAUROPOD, dict(neck=2.6, neck_angle=20, hip=2.1, shoulder=1.9), col=colours('teal'))
S['tazoudasaurus'] = sp('Tazoudasaurus', 9.0, SAUROPOD, dict(neck=3.2, neck_angle=22, hip=2.1, shoulder=1.95), col=colours('clay'))
# ---- Middle Jurassic -------------------------------------------------------------------------
S['piatnitzkysaurus'] = sp('Piatnitzkysaurus', 4.5, T_MID, dict(head=1.45, bulk=0.85, arm=1.05), col=colours('sand', bands=bands('#5d4a2e', 0.6, 0.25)))
S['dubreuillosaurus'] = sp('Dubreuillosaurus', 8.0, T_MID, dict(head=1.75, head_h=0.42, snout=0.36, bulk=0.9), col=colours('stone', bands=bands('#38332a', 0.65, 0.25)))
S['duriavenator'] = sp('Duriavenator', 7.0, T_MID, dict(head=1.6, bulk=0.92), col=colours('rust', bands=bands('#4a2618', 0.65, 0.25)))
S['datousaurus'] = sp('Datousaurus', 14.0, SAUROPOD, dict(neck=3.2, neck_angle=26, head=1.0, head_h=0.46, snout=0.8), col=colours('olive'))
S['afrovenator'] = sp('Afrovenator', 8.0, T_MID, dict(head=1.55, arm=1.0), col=colours('ochre', bands=bands('#5a3f12', 0.7, 0.25)))
S['jobaria'] = sp('Jobaria', 18.0, SAUROPOD, dict(neck=3.0, neck_angle=30, head=0.95, head_h=0.45, snout=0.8, tail=4.3), col=colours('sand'))
S['atlasaurus'] = sp('Atlasaurus', 15.0, SAUROPOD, dict(neck=3.3, neck_angle=36, hip=2.6, shoulder=2.9, tail=4.0), col=colours('rust'))
S['xiaosaurus'] = sp('Xiaosaurus', 1.0, ORNITHO_SMALL, dict(tail=5.6, arm=0.7), col=colours('moss', **BEAK, bands=bands('#2b3519', 0.45, 0.25)))
# ---- Late Jurassic ---------------------------------------------------------------------------
S['tuojiangosaurus'] = sp('Tuojiangosaurus', 7.0, STEGO, dict(hip=2.5, shoulder=1.6),
                          [dict(kind='plates', z0=3.0, z1=-0.6, n=8, h=0.75, w=0.6, profile='up'),
                           dict(kind='plates', z0=-0.8, z1=-3.4, n=5, h=0.7, w=0.5, profile='down', lean=0.4),
                           dict(kind='spikes', anchor='spikes', list=[dict(at=[0.7, 1.7, 2.3], dir=[1, 0.3, -0.3], len=0.7, r=0.09)]),
                           dict(kind='tail_spikes', pairs=2, t0=0.82, dt=0.08, len=0.7, r=0.07)],
                          colours('clay', accent='#d3b07a', horn='#e8dcc0', **BEAK))
S['barosaurus'] = sp('Barosaurus', 26.0, SAUROPOD, dict(neck=5.6, neck_angle=30, neck_r=0.36, tail=6.0, head=0.8, head_tilt=-22), col=colours('umber'))
S['ornitholestes'] = sp('Ornitholestes', 2.0, T_SLIM, dict(head=1.25, head_h=0.44, arm=1.3, hand_claw=1.2), [fuzz(-2.0, 2.6, n=16, h=0.2, r=0.06)],
                        colours('slate', feather='#4a5058', bands=bands('#2f343b', 0.45, 0.28)))
# ---- Early Cretaceous ------------------------------------------------------------------------
S['echinodon'] = sp('Echinodon', 0.6, ORNITHO_SMALL, dict(head=0.95, head_h=0.46, tail=5.6),
                    [horn(0.68, 0.16, r=0.04, up=-1.0, pair=True, x=0.75, dir=(0, -1, 0.25), name='tusks'), fuzz(-2.0, 1.5, n=12, h=0.22, r=0.05)],
                    colours('ochre', feather='#5a3e1a', **BEAK, bands=bands('#4c3510', 0.4, 0.3)))
S['hypselospinus'] = sp('Hypselospinus', 6.0, IGUANODONT, dict(thumb_spike=0.7, hip=2.6, shoulder=1.7, head=1.35),
                        [dict(kind='sail', z0=-2.2, z1=1.8, h=0.45, peak=0.45, thick=0.14)], colours('olive', **BEAK, horn='#e0d4b8'))
S['barilium'] = sp('Barilium', 8.0, IGUANODONT, dict(thumb_spike=0.8, hip=2.6, shoulder=1.8, bulk=1.12, depth=1.1, arm_r=0.26), col=colours('umber', **BEAK, horn='#e0d4b8'))
S['nqwebasaurus'] = sp('Nqwebasaurus', 1.0, T_SLIM, dict(head=1.0, head_h=0.36, snout=0.36, arm=1.2, neck=1.9), [fuzz(-2.5, 2.6, n=16, h=0.22, r=0.06)],
                       colours('sand', feather='#8a7050', **BEAK))
S['leinkupal'] = sp('Leinkupal', 9.0, SAUROPOD, dict(neck=2.9, neck_angle=20, head=0.8, head_tilt=-28, tail=5.6), col=colours('stone'))
S['cedarosaurus'] = sp('Cedarosaurus', 15.0, SAUROPOD, dict(hip=2.0, shoulder=2.7, neck=3.6, neck_angle=44, tail=3.8), col=colours('rust'))
S['iguanacolossus'] = sp('Iguanacolossus', 9.0, IGUANODONT, dict(thumb_spike=0.8, hip=2.7, shoulder=1.9, bulk=1.15, depth=1.1, head=1.5), col=colours('stone', **BEAK, horn='#e0d4b8'))
S['falcarius'] = sp('Falcarius', 4.0, THERIZINO, dict(torso_tilt=12, neck=1.6, tail=4.5, hand_claw=1.6), [fuzz(-2.0, 2.5, n=16, h=0.25, r=0.08)],
                    colours('ochre', feather='#6b4f22', **BEAK))
S['beipiaosaurus'] = sp('Beipiaosaurus', 2.2, THERIZINO, {}, [fuzz(-2.5, 2.5, n=20, h=0.35, r=0.09), fuzz(1.0, 2.6, n=10, h=0.55, r=0.04)],
                        colours('umber', feather='#4a3a2a', **BEAK))
S['sinornithosaurus'] = sp('Sinornithosaurus', 1.2, PARAVIAN, dict(arm=1.5),
                           [dict(kind='wings', w=0.7, len=0.9), dict(kind='tail_fan', t0=0.6, w=0.35, extra=0.3), fuzz(-1.0, 2.6, n=14, h=0.22, r=0.08)],
                           colours('rust', feather='#7a4630', featherBands=dict(colour='#3a2418', period=0.4, width=0.3)))
S['dilong'] = sp('Dilong', 1.6, T_SLIM, dict(head=1.35, head_h=0.44, arm=1.0),
                 [crest([(0.25, 0.0), (0.35, 0.12), (0.7, 0.14), (0.85, 0.0)], x=[0.06, -0.06], thick=0.04), fuzz(-3.5, 2.6, n=20, h=0.22, r=0.06)],
                 colours('forest', feather='#3a5236', accent='#c06030'))
S['fukuiraptor'] = sp('Fukuiraptor', 4.2, T_MID, dict(arm=1.3, hand_claw=1.9, bulk=0.8), col=colours('teal', bands=bands('#1e3535', 0.55, 0.25)))
S['fukuisaurus'] = sp('Fukuisaurus', 4.7, IGUANODONT, dict(thumb_spike=0.6, hip=2.5, shoulder=1.6), col=colours('forest', **BEAK, horn='#e0d4b8', bands=bands('#1f3322', 0.6, 0.22)))
S['kryptops'] = sp('Kryptops', 6.5, T_MID, dict(head=1.2, head_h=0.6, snout=0.55, arm=0.4, bulk=1.0), col=colours('ochre', bands=bands('#5a3f12', 0.6, 0.25)))
S['eocarcharia'] = sp('Eocarcharia', 7.0, T_BIG, dict(bulk=0.95, head=1.6),
                      [horn(0.3, 0.1, r=0.12, up=1.0, pair=True, x=0.5, dir=(0.2, 1, 0.1), name='brow')],
                      colours('sand', horn='#5d4a2e', bands=bands('#5d4a2e', 0.65, 0.25)))
S['altirhinus'] = sp('Altirhinus', 8.0, IGUANODONT, dict(thumb_spike=0.8, hip=2.6, shoulder=1.7, head=1.5, skull_hump=0.3), col=colours('clay', **BEAK, horn='#e0d4b8'))
S['kunbarrasaurus'] = sp('Kunbarrasaurus', 2.5, ANKYLO, dict(tail=3.6),
                         [oste(2.8, -3.0, rows=(0, 25, 50, 75), n=14, h=0.1, r=0.09), oste(-1.0, -3.4, rows=(70,), n=6, h=0.22, r=0.07, spiky=True)],
                         colours('sand', armour='#5d4a2e', **BEAK))
S['aquilops'] = sp('Aquilops', 0.6, ORNITHO_SMALL, dict(head=1.1, head_h=0.55, head_w=0.42, snout=0.4, arm=0.6),
                   [dict(kind='frill', a=0.05, w=0.3, h=0.22, angle=40, thick=0.06), horn(0.95, 0.12, r=0.05, up=-0.3, dir=(0, -0.2, 1), name='beak-hook')],
                   colours('ochre', **BEAK, frill='#7a5a2a'))
S['abydosaurus'] = sp('Abydosaurus', 18.0, SAUROPOD, dict(hip=2.0, shoulder=2.8, neck=3.6, neck_angle=45, tail=3.8, head=0.9, head_h=0.42, skull_hump=0.2), col=colours('teal'))
# ---- Late Cretaceous -------------------------------------------------------------------------
S['mapusaurus'] = sp('Mapusaurus', 11.5, T_BIG, dict(bulk=1.08, head=1.75), col=colours('rust', bands=bands('#4a2618', 0.75, 0.25)))
S['diamantinasaurus'] = sp('Diamantinasaurus', 16.0, SAUROPOD, dict(neck=3.0, neck_angle=26, bulk=1.25, depth=1.1, tail=4.0, leg_r=0.35, arm_r=0.32), col=colours('ochre'))
S['deltadromeus'] = sp('Deltadromeus', 8.0, T_MID, dict(bulk=0.78, hip=3.0, head=1.35, arm=1.0), col=colours('sand', bands=bands('#6c5536', 0.6, 0.25)))
S['eolambia'] = sp('Eolambia', 6.0, HADRO, dict(snout_w=1.25, thumb_spike=0.3), col=colours('umber', beak='#4a3f33', beakFrom=0.86))
S['skorpiovenator'] = sp('Skorpiovenator', 7.0, T_MID, dict(head=1.2, head_h=0.6, snout=0.55, arm=0.35, bulk=1.0),
                         [oste(-0.4, 0.4, rows=(0,), n=4, h=0.06, r=0.08)], colours('plum', bands=bands('#3a2a32', 0.6, 0.25)))
S['timurlengia'] = sp('Timurlengia', 3.5, T_MID, dict(bulk=0.75, head=1.4, arm=0.8), [fuzz(-3.0, 2.6, n=18, h=0.2, r=0.06)],
                      colours('stone', feather='#5a5246', bands=bands('#38332a', 0.55, 0.25)))
S['unenlagia'] = sp('Unenlagia', 2.5, PARAVIAN, dict(arm=1.5, hip=2.9),
                    [dict(kind='wings', w=0.6, len=0.8), dict(kind='tail_fan', t0=0.7, w=0.3, extra=0.25), fuzz(-1.0, 2.6, n=14, h=0.22, r=0.08)],
                    colours('slate', feather='#3e444c', accent='#a0542a'))
S['futalognkosaurus'] = sp('Futalognkosaurus', 26.0, SAUROPOD, dict(neck=4.2, neck_angle=30, bulk=1.15, depth=1.1, tail=4.6), col=colours('forest'))
S['hungarosaurus'] = sp('Hungarosaurus', 4.5, ANKYLO, dict(hip=1.8, shoulder=1.6),
                        [oste(2.9, -3.2, rows=(0, 30, 60), n=14, h=0.12, r=0.1),
                         dict(kind='spikes', anchor='spikes', list=[dict(at=[0.3, 1.75, 2.9 - 0.6 * i], dir=[0.6, 1, -0.2], len=0.45, r=0.08) for i in range(3)])],
                        colours('moss', armour='#2f361c', horn='#d8cbb0', **BEAK))
S['aucasaurus'] = sp('Aucasaurus', 5.5, T_MID, dict(head=1.2, head_h=0.58, snout=0.5, arm=0.3, bulk=0.95, hip=2.7),
                     [horn(0.35, 0.06, r=0.08, up=1.0, pair=True, x=0.4, dir=(0, 1, 0.1), name='brow')], colours('clay', horn='#4f2c20', bands=bands('#4f2c20', 0.6, 0.25)))
S['lythronax'] = sp('Lythronax', 8.0, T_BIG, dict(bulk=1.0, head=1.6, head_w=0.6, arm=0.45, fingers=2),
                    [horn(0.22, 0.12, r=0.08, up=1.0, pair=True, x=0.55, dir=(0.1, 1, 0.1))], colours('slate', horn='#2c3138', bands=bands('#2c3138', 0.7, 0.25)))
S['gryposaurus'] = sp('Gryposaurus', 8.0, HADRO, dict(skull_hump=0.3), col=colours('teal', accent='#a05a3a', beak='#4a3f33', beakFrom=0.86))
S['gorgosaurus'] = sp('Gorgosaurus', 9.0, T_BIG, dict(bulk=0.94, head=1.55, arm=0.45, fingers=2, hip=2.8),
                      [horn(0.22, 0.15, r=0.08, up=1.0, pair=True, x=0.55, dir=(0.1, 1, 0.1))],
                      colours('umber', horn='#3a2a1e', bands=bands('#2e2318', 0.7, 0.25)))
S['daspletosaurus'] = sp('Daspletosaurus', 9.0, T_BIG, dict(bulk=1.12, head=1.7, head_h=0.7, arm=0.45, fingers=2),
                         [horn(0.22, 0.12, r=0.09, up=1.0, pair=True, x=0.55, dir=(0.1, 1, 0.1))],
                         colours('ochre', horn='#4c3510', bands=bands('#4c3510', 0.75, 0.25)))
S['centrosaurus'] = sp('Centrosaurus', 6.0, CERATOPS, dict(head=1.9, head_h=0.72),
                       [horn(0.8, 0.75, r=0.13, up=1.0, x=0.0, dir=(0, 1, 0.45), name='nose-horn', bend=0.15),
                        dict(kind='frill', a=0.05, w=1.0, h=1.0, angle=50, thick=0.1)],
                       colours('olive', frill='#8a5a2a', horn='#e8dcc0', **BEAK))
S['chasmosaurus'] = sp('Chasmosaurus', 4.8, CERATOPS, dict(head=2.2, head_h=0.7),
                       [horn(0.35, 0.25, r=0.08, up=0.9, pair=True, x=0.45, dir=(0.15, 1, 0.4)), horn(0.8, 0.18, r=0.1, up=1.0, dir=(0, 1, 0.3), name='nose-horn'),
                        dict(kind='frill', a=0.05, w=1.2, h=1.6, angle=42, thick=0.1)],
                       colours('sand', frill='#a04a2a', accent='#e0a040', horn='#e8dcc0', **BEAK))
S['tarbosaurus'] = sp('Tarbosaurus', 10.0, T_BIG, dict(bulk=1.08, head=1.7, head_h=0.68, arm=0.38, fingers=2),
                      [horn(0.22, 0.1, r=0.08, up=1.0, pair=True, x=0.55, dir=(0.1, 1, 0.1))],
                      colours('rust', horn='#4a2618', bands=bands('#4a2618', 0.75, 0.25)))

if __name__ == '__main__':
    out = os.path.join(HERE, 'specs')
    os.makedirs(out, exist_ok=True)
    for k, v in S.items():
        v = {'id': k, **v}
        open(os.path.join(out, k + '.json'), 'w').write(json.dumps(v, indent=1) + '\n')
    print(len(S), 'specs written')
