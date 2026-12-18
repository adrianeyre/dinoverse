# Builds a self-made Creature model from a species spec (procedural/specs/<id>.json):
# primitives from dino_lib.py -> one watertight voxel-remeshed solid -> painted vertex colours ->
# scaled to the real length (glTF +Z forward, feet on y = 0, origin at the ground centre).
#
# Usage: blender -b --factory-startup -P gen.py -- <spec.json> <out.glb> [--svg out.svg]
#            [--anchors out.json] [--preview out-prefix] [--res 380]
#
# The GLB keeps the painting as a colour attribute; hero-dpp/bake_colours.py bakes it into textures.
import bpy, bmesh, sys, os, json, math, mathutils
import numpy as np
from mathutils import noise
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dino_lib as D  # noqa: E402

a = sys.argv[sys.argv.index('--') + 1:]
spec_path, out = a[0], a[1]


def opt(name, default=None):
    return a[a.index(name) + 1] if name in a else default


spec = json.load(open(spec_path))
b = D.build(spec)
res = float(opt('--res', spec.get('res', 380)))

# Voxel size from the overall extent; thin parts are thickened so they survive the remesh.
allV = np.vstack([D.prim_mesh(p)[0] for p in b.prims])
extent = allV[:, 2].max() - allV[:, 2].min()
voxel = extent / res
for p in b.prims:
    if p['type'] == 'tube':
        for q in p['pts']:
            q[3] = max(q[3], voxel * 1.25)
            q[4] = max(q[4], voxel * 1.25)
    elif p['type'] == 'blade':
        p['thick'] = max(p['thick'], voxel * 2.6)
    else:
        p['r'] = [max(r, voxel * 1.3) for r in p['r']]


def gl2bl(V):
    V = np.asarray(V)
    return np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)


def bl2gl(V):
    V = np.asarray(V)
    return np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)


bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

# Part meshes (for colouring) and the union mesh.
parts = {}
objs = []
for i, p in enumerate(b.prims):
    V, F = D.prim_mesh(p)
    parts.setdefault(p['part'], []).append((V, F))
    me = bpy.data.meshes.new(f'p{i}')
    me.from_pydata(gl2bl(V).tolist(), [], [list(f) for f in F])
    me.validate()
    ob = bpy.data.objects.new(f'p{i}', me)
    scn.collection.objects.link(ob)
    objs.append(ob)

bvh = {}
for part, lst in parts.items():
    Vs, Fs, off = [], [], 0
    for V, F in lst:
        Vs.append(V)
        Fs += [[k + off for k in f] for f in F]
        off += len(V)
    bvh[part] = BVHTree.FromPolygons(np.vstack(Vs).tolist(), Fs)

bpy.ops.object.select_all(action='DESELECT')
for ob in objs:
    ob.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.name = spec['name']
m = ob.modifiers.new('r', 'REMESH')
m.mode = 'VOXEL'
m.voxel_size = voxel
m.adaptivity = 0
bpy.ops.object.modifier_apply(modifier='r')
sm = ob.modifiers.new('s', 'SMOOTH')
sm.factor = 0.6
sm.iterations = 3
bpy.ops.object.modifier_apply(modifier='s')
# Fine scaly bumps (baked into the normal map later).
bump = float(spec.get('bump', 0.45))
if bump > 0:
    ob.data.update()
    for v in ob.data.vertices:
        q = v.co / (voxel * 3.2)
        v.co += v.normal * (noise.noise(q) * voxel * bump)
    ob.data.update()
# Keep only the largest connected piece (drops any floating crumbs).
bm = bmesh.new()
bm.from_mesh(ob.data)
bm.verts.ensure_lookup_table()
seen, comps = set(), []
for v in bm.verts:
    if v.index in seen:
        continue
    comp, stack = [v], [v]
    seen.add(v.index)
    while stack:
        x = stack.pop()
        for e in x.link_edges:
            y = e.other_vert(x)
            if y.index not in seen:
                seen.add(y.index)
                comp.append(y)
                stack.append(y)
    comps.append(comp)
comps.sort(key=len, reverse=True)
kill = [v for c in comps[1:] for v in c]
if kill:
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
bm.to_mesh(ob.data)
bm.free()
tris = sum(len(f.vertices) - 2 for f in ob.data.polygons)
target = int(spec.get('tris', 160000))
if tris > target:
    d = ob.modifiers.new('d', 'DECIMATE')
    d.ratio = target / tris
    d.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='d')
me = ob.data
for f in me.polygons:
    f.use_smooth = True
me.update()

# ---------------------------------------------------------------------------------------------
# Paint.
col = spec['colours']


def lin(h):
    c = np.array(D.hexrgb(h)) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


P = bl2gl(np.array([v.co[:] for v in me.vertices]))
N = bl2gl(np.array([v.normal[:] for v in me.vertices]))
nv = len(P)
part_of = []
for i in range(nv):
    best, bp = 1e9, 'body'
    for part, tree in bvh.items():
        hit = tree.find_nearest(P[i].tolist())
        if hit[0] is not None and hit[3] < best - (voxel * 0.5 if part != 'body' else 0):
            best, bp = hit[3], part
    part_of.append(bp)

zmn, zmx = P[:, 2].min(), P[:, 2].max()
nb = 60
edges = np.linspace(zmn, zmx + 1e-6, nb + 1)
bi = np.clip(np.searchsorted(edges, P[:, 2]) - 1, 0, nb - 1)
rel = np.zeros(nv)
for k in range(nb):
    sel = bi == k
    if sel.any():
        y = P[sel, 1]
        rel[sel] = (y - y.min()) / max(1e-6, y.max() - y.min())

back, side, belly = lin(col['back']), lin(col['side']), lin(col['belly'])
C = np.zeros((nv, 3))
up = N[:, 1]
t = np.clip(up * 0.7 + (rel - 0.45) * 1.1, -1, 1)
for i in range(nv):
    if t[i] >= 0:
        C[i] = side * (1 - t[i]) + back * t[i]
    else:
        C[i] = side * (1 + t[i]) + belly * (-t[i])
ms = col.get('mottleScale', 0.35)
mo = col.get('mottle', 0.25)
for i in range(nv):
    n = noise.noise(mathutils.Vector(P[i] / ms)) + 0.5 * noise.noise(mathutils.Vector(P[i] / (ms * 0.4)))
    C[i] *= 1 + mo * 0.6 * n
bands = col.get('bands')
if bands:
    bc = lin(bands['colour'])
    for i in range(nv):
        z = P[i, 2]
        if part_of[i] == 'body' and bands['zmin'] <= z <= bands['zmax'] and up[i] > bands.get('minUp', -0.2):
            ph = (z / bands['period']) % 1.0
            if ph < bands['width']:
                w = min(1.0, 0.5 + up[i])
                C[i] = C[i] * (1 - 0.75 * w) + bc * 0.75 * w
spots = col.get('spots')
if spots:
    sc_ = lin(spots['colour'])
    for i in range(nv):
        if up[i] > -0.3 and noise.noise(mathutils.Vector(P[i] / spots.get('size', 0.25)) + mathutils.Vector((7, 3, 1))) > spots.get('cut', 0.35):
            C[i] = C[i] * 0.3 + sc_ * 0.7

partcol = dict(claw=col.get('claw', '#d9ccb0'), horn=col.get('horn', '#d9ccb0'), eye='#140f0b',
               crest=col.get('accent', col['side']), frill=col.get('frill', col.get('accent', col['side'])),
               plate=col.get('accent', col['side']), sail=col.get('accent', col['side']),
               spike=col.get('horn', '#d9ccb0'), osteoderm=col.get('armour', col['back']),
               club=col.get('armour', col['back']), feather=col.get('feather', col['side']))
acc2 = col.get('accent2')
for i in range(nv):
    pt = part_of[i]
    if pt in ('body', 'limb'):
        continue
    c = lin(partcol.get(pt, col['side']))
    if pt in ('crest', 'frill', 'sail', 'plate') and acc2:
        # Accent fades to a second colour towards the top/edge.
        k = np.clip(rel[i] * 1.2 - 0.1, 0, 1)
        c = c * (1 - k) + lin(acc2) * k
    if pt in ('claw', 'horn', 'spike'):
        c = c * (0.85 + 0.15 * np.clip(up[i], 0, 1))
    if pt == 'feather' and col.get('featherBands'):
        fb = col['featherBands']
        if (P[i, 2] / fb['period']) % 1 < fb['width']:
            c = lin(fb['colour'])
    if pt in ('osteoderm', 'club'):
        c = c * (0.9 + 0.2 * np.clip(up[i], 0, 1))
    C[i] = c if pt != 'feather' else C[i] * 0.25 + c * 0.75

# Beak, mouth line and nostril, from the head centre line.
Hd = b.head
hd = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Hd[:, :3], axis=0), axis=1))]
hlen = hd[-1]
hh = spec.get('body', {}).get('head_h', 0.5)
beak = col.get('beak')
beak_from = col.get('beakFrom', 0.82)
mouth = lin(col.get('mouth', '#2a1d16'))
for i in range(nv):
    if part_of[i] not in ('body',):
        continue
    dist = np.linalg.norm(Hd[:, :3] - P[i], axis=1)
    k = int(np.argmin(dist))
    r = max(Hd[k, 3], Hd[k, 4])
    if dist[k] > r * 1.6:
        continue
    s = hd[k] / hlen
    if P[i, 2] < Hd[0, 2] - 0.05:
        continue
    if beak and s >= beak_from:
        C[i] = lin(beak) * (0.85 + 0.15 * max(0, up[i]))
    if b.mouth['a0'] <= s <= 0.93 and not (beak and s >= beak_from):
        my = Hd[k, 1] - Hd[k, 4] * b.mouth['drop']
        if abs(P[i, 1] - my) < max(voxel * 0.7, 0.03 * hh) and abs(P[i, 0]) > Hd[k, 3] * 0.45:
            C[i] = mouth

C = np.clip(C, 0, 1)
ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for i, c in enumerate(C):
    ca.data[i].color = (*c, 1.0)

# ---------------------------------------------------------------------------------------------
# Scale to the real length and place on the ground.
L = float(spec['length'])
V = np.array([v.co[:] for v in me.vertices])
mn, mx = V.min(0), V.max(0)
sc = L / (mx[1] - mn[1])
cx, cy = (mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2
for v in me.vertices:
    v.co.x = (v.co.x - cx) * sc
    v.co.y = (v.co.y - cy) * sc
    v.co.z = (v.co.z - mn[2]) * sc
me.update()
# Body-unit -> metres transform for anchors (in glTF axes).


def to_m(pgl):
    q = gl2bl(np.asarray(pgl, float)[None])[0]
    q = np.array([(q[0] - cx) * sc, (q[1] - cy) * sc, (q[2] - mn[2]) * sc])
    return bl2gl(q[None])[0]


mat = bpy.data.materials.new(spec['name'])
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']
vc = nt.nodes.new('ShaderNodeVertexColor')
vc.layer_name = 'Col'
nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.75
me.materials.append(mat)

V = np.array([v.co[:] for v in me.vertices])
print('OUT', spec['name'], 'tris', sum(len(f.vertices) - 2 for f in me.polygons), 'voxel', round(voxel, 4),
      'size (m) L', round(float(V[:, 1].max() - V[:, 1].min()), 3), 'H', round(float(V[:, 2].max()), 3),
      'W', round(float(V[:, 0].max() - V[:, 0].min()), 3))

kw = dict(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_animations=False)
try:
    bpy.ops.export_scene.gltf(**kw, export_vertex_color='ACTIVE')
except TypeError:
    bpy.ops.export_scene.gltf(**kw, export_colors=True)

# Anchors for Hotspots: nearest point on the finished surface, in metres (glTF axes).
anc = opt('--anchors')
if anc:
    bmv = bmesh.new()
    bmv.from_mesh(me)
    tree = BVHTree.FromBMesh(bmv)
    outa = {}
    for k, pgl in b.anchors.items():
        q = gl2bl(to_m(pgl)[None])[0]
        hit = tree.find_nearest(q.tolist())
        if hit[0] is not None:
            outa[k] = [round(x, 2) for x in bl2gl(np.array(hit[0])[None])[0].tolist()]
    json.dump(outa, open(anc, 'w'), indent=1)
    print('ANCHORS', json.dumps(outa))

svg = opt('--svg')
if svg:
    open(svg, 'w').write(D.svg_drawing(b, spec, L))

prev = opt('--preview')
if prev:
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'
    scn.display.shading.color_type = 'VERTEX'
    scn.display.shading.show_shadows = False
    scn.render.resolution_x, scn.render.resolution_y = 900, 520
    scn.render.film_transparent = False
    world = bpy.data.worlds.new('w')
    scn.world = world
    V = np.array([v.co[:] for v in me.vertices])
    Hh = V[:, 2].max()
    for tag, loc in (('side', (-L * 1.6, 0, Hh * 0.5)), ('q', (-L * 1.0, L * 0.9, Hh * 0.9 + L * 0.25))):
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        scn.collection.objects.link(cam)
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = L * 1.12
        cam.location = loc
        d = mathutils.Vector((0, 0, Hh * 0.45)) - cam.location
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        scn.camera = cam
        scn.render.filepath = f'{prev}-{tag}.png'
        bpy.ops.render.render(write_still=True)
