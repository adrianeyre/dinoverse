# Lowers a sauropod's raised neck towards the level posture the NHM describes for Diplodocus.
# Usage: blender -b --factory-startup -P lower_neck.py -- <in.glb> <out.glb> <pivotY> <pivotZ> <degrees> [r0 r1]
# Works in the normalised frame (glTF +Z forward = Blender -Y, metres). Vertices in front of the
# pivot are turned forward-and-down about the X axis; the turn eases in between r0 and r1 metres
# from the pivot so the base of the neck bends smoothly. The model is then re-fitted to its
# original length, centred and put back on the ground.
import bpy, sys, math, mathutils
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
src, out, py, pz, deg = a[0], a[1], float(a[2]), float(a[3]), float(a[4])
r0 = float(a[5]) if len(a) > 5 else 0.5
r1 = float(a[6]) if len(a) > 6 else 3.0
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
ob.data.transform(ob.matrix_world); ob.matrix_world = mathutils.Matrix.Identity(4)
V = np.array([v.co[:] for v in ob.data.vertices])
L = V[:, 1].max() - V[:, 1].min()
th = math.radians(deg)
for v in ob.data.vertices:
    y, z = v.co.y, v.co.z
    if y >= py:
        continue
    r = math.hypot(y - py, z - pz)
    t = min(1.0, max(0.0, (r - r0) / (r1 - r0)))
    t = t * t * (3 - 2 * t)
    # Ease in by how far in front of the pivot the vertex is, too, so the chest stays put.
    f = min(1.0, (py - y) / 1.0)
    ang = th * t * f
    dy, dz = y - py, z - pz
    v.co.y = py + dy * math.cos(ang) - dz * math.sin(ang)
    v.co.z = pz + dy * math.sin(ang) + dz * math.cos(ang)
ob.data.update()
V = np.array([v.co[:] for v in ob.data.vertices]); mn, mx = V.min(0), V.max(0)
s = L / (mx[1] - mn[1]); c = (mn + mx) / 2
ob.data.transform(mathutils.Matrix.Scale(s, 4) @ mathutils.Matrix.Translation((-c[0], -c[1], -mn[2])))
V = np.array([v.co[:] for v in ob.data.vertices])
print('NECK bounds', V.min(0).round(3), V.max(0).round(3), 'rescale', round(s, 4))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False, export_image_format='AUTO')
