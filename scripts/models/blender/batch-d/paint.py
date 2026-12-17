# Paints a self-made colour scheme as vertex colours onto an untextured, normalised sculpt, so
# hero-dpp/bake_colours.py can bake it into a texture (the budiastuti1271 and DinoReplicas
# sculpts used for batch D come with no colours at all).
# Usage: blender -b --factory-startup -P paint.py -- <in.glb> <out.glb> <scheme.json>
# Works in glTF axes (x to the animal's left, y up, z forward, metres). The scheme is JSON:
#   "weld": optional distance in metres: first merge vertices closer than this and make the normals
#       consistent (for sculpts split into halves that meet at the midline).
#   "back", "side", "belly": hex colours. Each vertex is countershaded: the upward-facing back
#       gets "back", the flanks "side" and the downward-facing belly and the lowest part of the
#       body "belly" (from the vertex normal and the height within its slice along z).
#   "mottle": 0..1, strength of a soft 3D noise pattern; "mottleScale": noise size in metres.
#   "bands": optional {"colour", "period" (m), "width" 0..1, "zmin", "zmax", "minUp" 0..1}:
#       darker cross-bands over the back between zmin and zmax.
#   "regions": optional list, applied in order, each {"colour", "blend" 0..1} plus one test:
#       "box": [x0, x1, y0, y1, z0, z1]                  vertices inside the box
#       "above": {"z0", "z1", "y"}                       vertices higher than y between z0 and z1
#       "sphere": {"c": [x, y, z], "r", "mirror": bool}   inside a ball (mirror: also at -x)
#       "loose": max_vertices                            loose parts smaller than this (spines)
#       "eyes": {"z", "y", "r"}   balls of radius r on the outermost surface points (both sides)
#                                 of the slice near (z, y), for painting dark eyes
#       optional "fade": metres over which a box/above/sphere region fades in at its edge.
import bpy, sys, json, math, mathutils, bmesh
import numpy as np
from mathutils import noise

a = sys.argv[sys.argv.index('--') + 1:]
src, out, scheme = a[0], a[1], json.load(open(a[2]))


def rgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return np.array([x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c])  # linear


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
ob = obs[0]
ob.data.transform(ob.matrix_world); ob.matrix_world = mathutils.Matrix.Identity(4)
me = ob.data
if scheme.get('weld'):
    bm = bmesh.new(); bm.from_mesh(me)
    n0 = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=float(scheme['weld']))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free(); me.update()
    print('WELD', n0, '->', len(me.vertices))
B = np.array([v.co[:] for v in me.vertices])
N = np.array([v.normal[:] for v in me.vertices])
P = np.stack([B[:, 0], B[:, 2], -B[:, 1]], 1)       # glTF axes
up = N[:, 2]                                        # Blender z is up

# Height within each 0.1-length slice along z (0 = lowest point of the slice, 1 = highest).
L = P[:, 2].max() - P[:, 2].min()
nb = 60
edges = np.linspace(P[:, 2].min(), P[:, 2].max() + 1e-6, nb + 1)
bi = np.clip(np.searchsorted(edges, P[:, 2]) - 1, 0, nb - 1)
rel = np.zeros(len(P))
for b in range(nb):
    m = bi == b
    if m.any():
        lo, hi = P[m, 1].min(), P[m, 1].max()
        rel[m] = (P[m, 1] - lo) / max(hi - lo, 1e-6)

back, side, belly = rgb(scheme['back']), rgb(scheme['side']), rgb(scheme['belly'])
t_up = np.clip((up + 0.15) / 0.75, 0, 1)            # 0 facing sideways or down, 1 facing up
t_dn = np.clip((-up - 0.2) / 0.5, 0, 1) * np.clip((0.55 - rel) / 0.35, 0, 1)
C = side[None] * (1 - t_up[:, None]) + back[None] * t_up[:, None]
C = C * (1 - t_dn[:, None]) + belly[None] * t_dn[:, None]

ms = float(scheme.get('mottle', 0.25)); sc = float(scheme.get('mottleScale', 0.25))
if ms > 0:
    nz = np.array([noise.noise(mathutils.Vector(p / sc)) for p in P])
    nz2 = np.array([noise.noise(mathutils.Vector(p / (sc * 0.3) + 17.3)) for p in P])
    f = 1 + ms * (0.7 * nz + 0.3 * nz2)
    C = C * f[:, None]

bd = scheme.get('bands')
if bd:
    dark = rgb(bd['colour'])
    ph = (P[:, 2] / bd['period']) % 1.0
    wob = np.array([noise.noise(mathutils.Vector(p / 0.6 + 5.1)) for p in P]) * 0.12
    inb = (np.abs(ph + wob - 0.5) < bd['width'] / 2) & (P[:, 2] > bd['zmin']) & (P[:, 2] < bd['zmax'])
    w = inb * np.clip((up - bd.get('minUp', -0.2)) / 0.4, 0, 1) * np.clip((rel - 0.45) / 0.25, 0, 1)
    C = C * (1 - 0.8 * w[:, None]) + dark[None] * 0.8 * w[:, None]


def loose_parts(maxv):
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    seen = np.zeros(len(bm.verts), bool); mask = np.zeros(len(bm.verts), bool)
    for v in bm.verts:
        if seen[v.index]:
            continue
        comp = [v.index]; stack = [v]; seen[v.index] = True
        while stack:
            x = stack.pop()
            for e in x.link_edges:
                y = e.other_vert(x)
                if not seen[y.index]:
                    seen[y.index] = True; comp.append(y.index); stack.append(y)
        if len(comp) < maxv:
            mask[comp] = True
    bm.free()
    return mask


for r in scheme.get('regions', []):
    col = rgb(r['colour']); bl = float(r.get('blend', 1.0)); fd = float(r.get('fade', 0))
    if 'box' in r:
        x0, x1, y0, y1, z0, z1 = r['box']
        d = np.minimum.reduce([P[:, 0] - x0, x1 - P[:, 0], P[:, 1] - y0, y1 - P[:, 1], P[:, 2] - z0, z1 - P[:, 2]])
    elif 'above' in r:
        q = r['above']
        d = np.minimum.reduce([P[:, 1] - q['y'], P[:, 2] - q['z0'], q['z1'] - P[:, 2]])
    elif 'sphere' in r:
        q = r['sphere']; c = np.array(q['c'])
        d = q['r'] - np.linalg.norm(P - c, axis=1)
        if q.get('mirror'):
            c2 = c * [-1, 1, 1]
            d = np.maximum(d, q['r'] - np.linalg.norm(P - c2, axis=1))
    elif 'eyes' in r:
        q = r['eyes']
        s = (np.abs(P[:, 2] - q['z']) < 0.03) & (np.abs(P[:, 1] - q['y']) < 0.03)
        cs = [P[s][P[s][:, 0].argmax()], P[s][P[s][:, 0].argmin()]]
        print('EYES at', [c.round(3).tolist() for c in cs])
        d = np.maximum.reduce([q['r'] - np.linalg.norm(P - c, axis=1) for c in cs])
    elif 'loose' in r:
        d = np.where(loose_parts(int(r['loose'])), 1.0, -1.0)
    w = np.clip(d / fd, 0, 1) if fd > 0 else (d > 0).astype(float)
    w *= bl
    C = C * (1 - w[:, None]) + col[None] * w[:, None]

C = np.clip(C, 0, 1)
attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for i, c in enumerate(C):
    attr.data[i].color = (c[0], c[1], c[2], 1.0)
ob.name = scheme.get('name', ob.name)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False, export_vertex_color='ACTIVE',
                          export_all_vertex_colors=True, export_image_format='AUTO')
print('PAINTED', out, len(C), 'vertices')
