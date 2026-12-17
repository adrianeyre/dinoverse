# Places hotspots on a finished model, in glTF coordinates (x right, y up, z forward, metres).
# Usage: blender -b --factory-startup -P hotspots.py -- <model.glb> <probes.json> <out.json>
# probes.json maps a hotspot id to a probe:
#   {"side": [z, y]}      outermost +x surface point near (z, y), nudged 6 cm outwards
#   {"top": [z]}          highest point of the slice at z, nudged 6 cm up
#   {"topx": [x]}         highest point of the slice at x (for wings), nudged 6 cm up
#   {"front": [y]}        front-most point near height y, nudged 6 cm forwards
#   {"highest": []}       the highest point of the whole model
# Each probe can add "tol": slice half-width in metres (default 0.1).
import bpy, sys, json
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
P = []
for o in bpy.context.scene.objects:
    if o.type != 'MESH':
        continue
    for v in o.data.vertices:
        c = o.matrix_world @ v.co
        P.append((c.x, c.z, -c.y))
P = np.array(P)
probes = json.load(open(a[1]))
out = {}
for hid, probe in probes.items():
    tol = probe.get('tol', 0.1)
    if 'side' in probe:
        z, y = probe['side']
        s = P[(abs(P[:, 2] - z) < tol) & (abs(P[:, 1] - y) < tol * 2) & (P[:, 0] > 0)]
        p = s[s[:, 0].argmax()] + [0.06, 0, 0]
    elif 'top' in probe:
        s = P[abs(P[:, 2] - probe['top'][0]) < tol]
        p = s[s[:, 1].argmax()] + [0, 0.06, 0]
    elif 'topx' in probe:
        s = P[abs(P[:, 0] - probe['topx'][0]) < tol]
        p = s[s[:, 1].argmax()] + [0, 0.06, 0]
    elif 'front' in probe:
        s = P[abs(P[:, 1] - probe['front'][0]) < tol]
        p = s[s[:, 2].argmax()] + [0, 0, 0.06]
    else:
        p = P[P[:, 1].argmax()] + [0, 0.06, 0]
    out[hid] = [round(float(x), 2) for x in p]
print('HOTSPOTS', json.dumps(out))
json.dump(out, open(a[2], 'w'), indent=1)
