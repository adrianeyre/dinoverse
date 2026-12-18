# General Life-model normaliser for the Hero-set Creatures after T. rex.
#
# Usage:
#   blender -b --factory-startup -P normalise_life.py -- <src.glb> <out.glb> <lengthM> \
#       [--keep-mats a,b,...] [--drop-objects name,...] [--head-mats a,b,...] \
#       [--straighten-tail] [--yaw-deg N] [--strip-specular] [--name Creature]
#
# - Bakes any armature pose and object transforms into the mesh (rigged models come in posed).
# - Keeps only meshes using one of --keep-mats (all meshes when omitted) and drops --drop-objects.
# - Turns the model so its head faces glTF +Z (Blender -Y). The head end is found from the
#   vertices of --head-mats (for example eyes or teeth); without it the longer half of the
#   principal horizontal axis is used. --yaw-deg adds an extra turn about the vertical axis.
# - --straighten-tail removes the sideways bend of the tail (as normalise.py does for T. rex).
# - Scales so the bounding-box length along glTF z is <lengthM> metres, puts the lowest point on
#   y = 0 and the origin at the ground centre, joins everything into one mesh and makes the
#   materials opaque (eye materials keep their blend mode).
# - --strip-specular unlinks specular and IOR inputs so the export needs no
#   KHR_materials_specular / KHR_materials_ior extensions (AR files must have none).
import bpy, sys, math, mathutils
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
src, out, L = argv[0], argv[1], float(argv[2])
opts = {}
i = 3
while i < len(argv):
    key = argv[i].lstrip('-')
    if i + 1 < len(argv) and not argv[i + 1].startswith('--'):
        opts[key] = argv[i + 1]; i += 2
    else:
        opts[key] = True; i += 1
csv = lambda k: [s for s in str(opts.get(k, '')).split(',') if s]
keep_mats, drop_objs, head_mats = set(csv('keep-mats')), set(csv('drop-objects')), set(csv('head-mats'))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()

keep = []
for o in list(scn.objects):
    if o.type != 'MESH' or o.name in drop_objs:
        continue
    mats = {m.name for m in o.data.materials if m}
    if keep_mats and not (mats & keep_mats):
        continue
    # bake the evaluated (posed, skinned) mesh in world space into a fresh object
    oe = o.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(oe, preserve_all_data_layers=True, depsgraph=dg)
    me.transform(o.matrix_world)
    n = bpy.data.objects.new(o.name + '_baked', me)
    scn.collection.objects.link(n)
    keep.append(n)
for o in list(scn.objects):
    if o not in keep:
        bpy.data.objects.remove(o, do_unlink=True)


def verts(objs):
    return np.concatenate([np.array([v.co[:] for v in o.data.vertices]) for o in objs])


def head_verts():
    res = []
    for o in keep:
        idx = [k for k, m in enumerate(o.data.materials) if m and m.name in head_mats]
        if not idx:
            continue
        vs = set()
        for p in o.data.polygons:
            if p.material_index in idx:
                vs.update(p.vertices)
        res += [o.data.vertices[v].co[:] for v in vs]
    return np.array(res)


V = verts(keep)
H = V[:, :2] - V[:, :2].mean(0)
w, vec = np.linalg.eigh(np.cov(H.T))
ax = vec[:, -1]
if head_mats:
    hv = head_verts()
    d = hv[:, :2].mean(0) - V[:, :2].mean(0)
    sign = 1 if d @ ax > 0 else -1
else:
    p = H @ ax
    sign = 1 if p.max() > -p.min() else -1
fwd = ax * sign
ang = math.atan2(-1, 0) - math.atan2(fwd[1], fwd[0]) + math.radians(float(opts.get('yaw-deg', 0)))
R = mathutils.Matrix.Rotation(ang, 4, 'Z')
for o in keep:
    o.data.transform(R)

if opts.get('straighten-tail'):
    V = verts(keep)
    yh = float(np.median(V[:, 1]))
    zmid = V[:, 2].min() + 0.35 * (V[:, 2].max() - V[:, 2].min())
    ymax = V[:, 1].max()
    ys = np.linspace(yh, ymax, 40)
    cs = []
    for a, b in zip(ys[:-1], ys[1:]):
        sel = V[(V[:, 1] >= a) & (V[:, 1] < b) & (V[:, 2] > zmid)]
        if len(sel) > 20:
            cs.append(((a + b) / 2, (sel[:, 0].min() + sel[:, 0].max()) / 2))
    cs = np.array(cs)
    coef = np.polyfit(cs[:, 0] - yh, cs[:, 1], 3)
    base = np.polyval(coef, 0.0)
    print('TAIL deviation at tip', np.polyval(coef, ymax - yh) - base)
    for o in keep:
        for v in o.data.vertices:
            if v.co.y > yh:
                v.co.x -= np.polyval(coef, v.co.y - yh) - base
    # the straightened tail is longer, so re-centre the midline on the body
    V = verts(keep)

V = verts(keep)
mn, mx = V.min(0), V.max(0)
s = L / (mx[1] - mn[1])
c = (mn + mx) / 2
T = mathutils.Matrix.Scale(s, 4) @ mathutils.Matrix.Translation((-c[0], -c[1], -mn[2]))
for o in keep:
    o.data.transform(T)
V = verts(keep)
print('NORM bounds', V.min(0).round(3), V.max(0).round(3), 'scale', s, 'yaw deg', math.degrees(ang))

bpy.ops.object.select_all(action='DESELECT')
for o in keep:
    o.select_set(True)
bpy.context.view_layer.objects.active = keep[0]
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.name = opts.get('name', 'Creature') + '_life'
for p in ob.data.polygons:
    p.use_smooth = True
for m in ob.data.materials:
    if m is None or 'eye' in m.name.lower():
        continue
    try:
        m.blend_method = 'OPAQUE'
    except Exception:
        pass
    m.surface_render_method = 'DITHERED'
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            a = n.inputs['Alpha']
            for l in list(a.links):
                m.node_tree.links.remove(l)
            a.default_value = 1.0
            if opts.get('strip-specular'):
                for name, value in (('Specular IOR Level', 0.5), ('Specular Tint', (1, 1, 1, 1)), ('IOR', 1.5)):
                    sock = n.inputs.get(name)
                    if sock is None:
                        continue
                    for l in list(sock.links):
                        m.node_tree.links.remove(l)
                    sock.default_value = value
print('TRIS', sum(len(p.vertices) - 2 for p in ob.data.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False, export_yup=True,
                          export_apply=True, export_animations=False, export_skins=False,
                          export_image_format='AUTO')
