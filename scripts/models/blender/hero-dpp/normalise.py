# Generic normaliser for single-animal Life models (Hero set, PRD §10.3).
# Usage: blender -b --factory-startup -P normalise.py -- <src.glb> <out.glb> <lengthM> [options]
#   --keep REGEX      keep only mesh objects whose name matches (default: all meshes)
#   --action NAME     skinned models: pose with this animation ...
#   --frame N         ... at this frame, then bake the pose into the mesh
#   --head auto|+x|-x|+y|-y   which source axis (Blender coordinates) the head points along.
#                     auto = the end of the longest horizontal axis that reaches highest.
#   --roll DEG        bank about the forward axis (lifts glTF +X); for gliding poses
# Result: one joined mesh in metres, head towards glTF +Z (Blender -Y), length = lengthM along Z,
# lowest point on y = 0, centred on the origin at ground level. Materials made opaque, with
# glTF-default specular and IOR.
import bpy, sys, math, mathutils, re
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
src, out, L = argv[0], argv[1], float(argv[2])
opts = {}
for i in range(3, len(argv) - 1, 2):
    opts[argv[i].lstrip('-')] = argv[i + 1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn = bpy.context.scene

if 'action' in opts:
    for arm in [o for o in scn.objects if o.type == 'ARMATURE']:
        arm.animation_data.action = bpy.data.actions[opts['action']]
        ad = arm.animation_data
        if getattr(ad, 'action_suitable_slots', None):
            ad.action_slot = ad.action_suitable_slots[0]
    scn.frame_set(int(opts.get('frame', 0)))

dg = bpy.context.evaluated_depsgraph_get()
keep = []
for o in list(scn.objects):
    if o.type != 'MESH':
        continue
    if 'keep' in opts and not re.search(opts['keep'], o.name):
        continue
    # Bake modifiers (armature pose) and the world transform into a fresh mesh.
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    me.transform(o.matrix_world)
    n = bpy.data.objects.new(o.name + '_n', me)
    scn.collection.objects.link(n)
    keep.append(n)
for o in list(scn.objects):
    if o not in keep:
        bpy.data.objects.remove(o, do_unlink=True)


def verts(objs):
    return np.concatenate([np.array([v.co[:] for v in o.data.vertices]) for o in objs])


V = verts(keep)
mn, mx = V.min(0), V.max(0)
head = opts.get('head', 'auto')
if head == 'auto':
    ax = 0 if (mx[0] - mn[0]) > (mx[1] - mn[1]) else 1
    span = mx[ax] - mn[ax]
    hi_end = V[V[:, ax] > mx[ax] - 0.15 * span][:, 2].max()
    lo_end = V[V[:, ax] < mn[ax] + 0.15 * span][:, 2].max()
    head = ('+' if hi_end > lo_end else '-') + 'xy'[ax]
print('HEAD', head)
fwd = {'+x': (1, 0), '-x': (-1, 0), '+y': (0, 1), '-y': (0, -1)}[head]
ang = math.atan2(-1, 0) - math.atan2(fwd[1], fwd[0])
R = mathutils.Matrix.Rotation(ang, 4, 'Z')
for o in keep:
    o.data.transform(R)
if 'roll' in opts:
    # Bank about the forward axis; positive lifts the animal's left side (+X).
    Rr = mathutils.Matrix.Rotation(math.radians(-float(opts['roll'])), 4, 'Y')
    for o in keep:
        o.data.transform(Rr)
V = verts(keep)
mn, mx = V.min(0), V.max(0)
s = L / (mx[1] - mn[1])
c = (mn + mx) / 2
T = mathutils.Matrix.Scale(s, 4) @ mathutils.Matrix.Translation((-c[0], -c[1], -mn[2]))
for o in keep:
    o.data.transform(T)

bpy.ops.object.select_all(action='DESELECT')
for o in keep:
    o.select_set(True)
bpy.context.view_layer.objects.active = keep[0]
if len(keep) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.name = opts.get('name', 'Life')
for p in ob.data.polygons:
    p.use_smooth = True
for m in ob.data.materials:
    if m is None or not m.use_nodes:
        continue
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            a = n.inputs['Alpha']
            for link in list(a.links):
                m.node_tree.links.remove(link)
            a.default_value = 1.0
            # Reset specular and IOR to the glTF defaults, so the exporter writes no material
            # extensions (AR files must use none, §8.10.5).
            for name, value in (('IOR', 1.5), ('Specular IOR Level', 0.5), ('Specular Tint', (1, 1, 1, 1))):
                if name in n.inputs:
                    for link in list(n.inputs[name].links):
                        m.node_tree.links.remove(link)
                    n.inputs[name].default_value = value
V = verts([ob])
print('NORM bounds', V.min(0).round(3), V.max(0).round(3), 'scale', s, 'yaw deg', math.degrees(ang))
print('TRIS', sum(len(p.vertices) - 2 for p in ob.data.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False, export_skins=False, export_image_format='AUTO')
