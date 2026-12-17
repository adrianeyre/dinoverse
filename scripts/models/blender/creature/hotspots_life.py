# Picks hotspot positions on a finished Life model (glTF coordinates, metres).
#
# Usage:
#   blender -b --factory-startup -P hotspots_life.py -- <model.glb> <out.json> <spec> [<spec> ...]
#
# Each <spec> is id:mode:zmin:zmax[:ymin:ymax]. It takes the vertices whose glTF z (forward) lies
# in [zmin, zmax] (and y, up, in [ymin, ymax] when given) and picks the outermost one:
#   side  = largest x (the model's left flank, facing the default camera), nudged 6 cm outwards
#   top   = largest y, nudged 6 cm up
#   front = largest z (for the snout), nudged 6 cm forwards
#   back  = smallest z (for the tail tip), nudged 6 cm backwards
import bpy, sys, json
import numpy as np

a = sys.argv[sys.argv.index('--') + 1:]
src, out, specs = a[0], a[1], a[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
pts = []
for o in bpy.context.scene.objects:
    if o.type != 'MESH':
        continue
    mw = o.matrix_world
    for v in o.data.vertices:
        co = mw @ v.co
        pts.append((co.x, co.z, -co.y))  # Blender -> glTF axes
P = np.array(pts)
res = {}
for spec in specs:
    parts = spec.split(':')
    hid, mode = parts[0], parts[1]
    z0, z1 = float(parts[2]), float(parts[3])
    sel = P[(P[:, 2] >= z0) & (P[:, 2] <= z1)]
    if len(parts) > 5:
        y0, y1 = float(parts[4]), float(parts[5])
        sel = sel[(sel[:, 1] >= y0) & (sel[:, 1] <= y1)]
    if mode == 'side':
        p = sel[sel[:, 0].argmax()] + [0.06, 0, 0]
    elif mode == 'top':
        p = sel[sel[:, 1].argmax()] + [0, 0.06, 0]
    elif mode == 'front':
        p = sel[sel[:, 2].argmax()] + [0, 0, 0.06]
    else:
        p = sel[sel[:, 2].argmin()] + [0, 0, -0.06]
    res[hid] = [round(float(x), 2) for x in p]
print('HOTSPOTS', json.dumps(res))
json.dump(res, open(out, 'w'), indent=1)
