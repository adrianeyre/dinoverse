# General normaliser for the Hero-set Creatures (Triceratops, Stegosaurus, Velociraptor...).
# Usage:
#   blender -b -P normalise.py -- <src.glb> <out.glb> <lengthM> [options]
# Options:
#   --yaw DEG            extra turn about the vertical axis so the head faces glTF +Z (default 0)
#   --pose ACTION FRAME  bake a skinned model in this animation pose (for rigged sources)
#   --clean-long K       delete faces with an edge longer than K x the median edge (skinning slivers)
#   --drop-stray         delete loose parts that lie mostly outside the 1-99 percentile box
#   --opaque             make every material opaque (no alpha blending)
#   --mask MAT           keep alpha on this material as MASK (cut-out), may repeat
#   --keep-alpha MAT     leave this material's transparency as it is (eye lenses), may repeat
# Result: metres, size.lengthM along +Z (head forward), feet on y = 0, origin at ground centre,
# joined into one mesh object.
import bpy, sys, math, mathutils, bmesh
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
src, out, L = argv[0], argv[1], float(argv[2])
opts = argv[3:]
def opt(name, n=1, default=None):
    if name not in opts: return default
    i = opts.index(name)
    return opts[i + 1:i + 1 + n] if n > 1 else (opts[i + 1] if n == 1 else True)
yaw = float(opt('--yaw', 1, '0'))
pose = opt('--pose', 2)
clean_long = opt('--clean-long', 1)
drop_stray = '--drop-stray' in opts
opaque = '--opaque' in opts
mask = [opts[i + 1] for i, o in enumerate(opts) if o == '--mask']
keep_alpha = [opts[i + 1] for i, o in enumerate(opts) if o == '--keep-alpha']

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn = bpy.context.scene
if pose:
    arm = [o for o in scn.objects if o.type == 'ARMATURE'][0]
    act = bpy.data.actions[pose[0]]
    arm.animation_data.action = act
    try: arm.animation_data.action_slot = act.slots[0]
    except Exception: pass
    scn.frame_set(int(float(pose[1])))
dg = bpy.context.evaluated_depsgraph_get()
keep = []
for o in list(scn.objects):
    if o.type != 'MESH' or len(o.data.polygons) == 0: continue
    if o.name.startswith('Icosphere'): continue  # helper objects in some rigged sources
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    me.transform(o.matrix_world)
    n = bpy.data.objects.new(o.name + '_n', me); scn.collection.objects.link(n); keep.append(n)
for o in list(scn.objects):
    if o not in keep: bpy.data.objects.remove(o, do_unlink=True)

def verts(objs):
    return np.concatenate([np.array([v.co[:] for v in o.data.vertices]) for o in objs])

if clean_long or drop_stray:
    for o in keep:
        bm = bmesh.new(); bm.from_mesh(o.data)
        if clean_long:
            lens = np.array([e.calc_length() for e in bm.edges]); thr = np.median(lens) * float(clean_long)
            bad = [f for f in bm.faces if any(e.calc_length() > thr for e in f.edges)]
            bmesh.ops.delete(bm, geom=bad, context='FACES')
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
            print('clean-long removed', len(bad), 'faces')
        bm.to_mesh(o.data); bm.free()
    if drop_stray:
        V = verts(keep); pl = np.percentile(V, 1, axis=0) - 0.02 * np.ptp(V, 0); ph = np.percentile(V, 99, axis=0) + 0.02 * np.ptp(V, 0)
        for o in keep:
            bm = bmesh.new(); bm.from_mesh(o.data)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
            bm.verts.ensure_lookup_table(); bm.verts.index_update()
            seen = np.zeros(len(bm.verts), bool); kill = []
            for v in bm.verts:
                if seen[v.index]: continue
                comp = [v]; st = [v]; seen[v.index] = True
                while st:
                    x = st.pop()
                    for e in x.link_edges:
                        y = e.other_vert(x)
                        if not seen[y.index]: seen[y.index] = True; comp.append(y); st.append(y)
                C = np.array([c.co[:] for c in comp])
                if ((C < pl) | (C > ph)).any(1).mean() > 0.3: kill += comp
            print('drop-stray removed', len(kill), 'verts')
            bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(o.data); bm.free()

# Blender -Y is glTF +Z: the head must end up at -Y.
R = mathutils.Matrix.Rotation(math.radians(yaw), 4, 'Z')
for o in keep: o.data.transform(R)
V = verts(keep)
mn, mx = V.min(0), V.max(0)
s = L / (mx[1] - mn[1])
c = (mn + mx) / 2
T = mathutils.Matrix.Scale(s, 4) @ mathutils.Matrix.Translation((-c[0], -c[1], -mn[2]))
for o in keep: o.data.transform(T)
V = verts(keep); print('NORM bounds', V.min(0).round(3), V.max(0).round(3), 'scale', s)

bpy.ops.object.select_all(action='DESELECT')
for o in keep: o.select_set(True)
bpy.context.view_layer.objects.active = keep[0]
if len(keep) > 1: bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.name = 'creature'
for p in ob.data.polygons: p.use_smooth = True
for m in ob.data.materials:
    if m is None or m.node_tree is None: continue
    if m.name in mask:
        try: m.blend_method = 'CLIP'
        except Exception: pass
        continue
    if not opaque or m.name in keep_alpha: continue
    try: m.blend_method = 'OPAQUE'
    except Exception: pass
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            a = n.inputs['Alpha']
            for l in list(a.links): m.node_tree.links.remove(l)
            a.default_value = 1.0
print('TRIS', sum(len(p.vertices) - 2 for p in ob.data.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False, export_yup=True, export_apply=True, export_animations=False, export_image_format='AUTO')
