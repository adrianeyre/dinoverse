# Hotspot positions on a finished Hero-set model, in glTF coordinates (x right, y up, z = head).
# Usage: blender -b -P hotspots.py -- <model.glb> <out.json> <spec> [<spec>...]
# Each spec is id:mode:zmin:zmax:ymin:ymax. Among the vertices inside that box, mode picks
#   side  = outermost on +x,   top = highest,   front = furthest forward (+z),   back = furthest back.
# The point is then pushed 4 cm off the surface in that direction so the marker sits just outside.
import bpy, sys, json
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
src, out, specs = a[0], a[1], a[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
pts = []
dg = bpy.context.evaluated_depsgraph_get()
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
    me = o.evaluated_get(dg).to_mesh()
    for v in me.vertices:
        c = o.matrix_world @ v.co
        pts.append((c.x, c.z, -c.y))  # Blender -> glTF axes
P = np.array(pts)
res = {}
for s in specs:
    i, mode, z0, z1, y0, y1 = s.split(':')
    z0, z1, y0, y1 = map(float, (z0, z1, y0, y1))
    sel = P[(P[:, 2] >= z0) & (P[:, 2] <= z1) & (P[:, 1] >= y0) & (P[:, 1] <= y1)]
    k, off = {'side': (sel[:, 0].argmax(), [0.04, 0, 0]), 'top': (sel[:, 1].argmax(), [0, 0.04, 0]),
              'front': (sel[:, 2].argmax(), [0, 0, 0.04]), 'back': (sel[:, 2].argmin(), [0, 0, -0.04])}[mode]
    res[i] = [round(float(x), 2) for x in sel[k] + off]
print('HOTSPOTS', json.dumps(res))
json.dump(res, open(out, 'w'), indent=1)
