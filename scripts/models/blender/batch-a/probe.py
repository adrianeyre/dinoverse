# Like hero-dpp/hotspots.py, but for many small targets such as bone labels: the nudge off the
# surface is a parameter (default 0.02 m), empty probes are reported instead of stopping the run,
# and "side" probes also accept "minx"/"maxx" to pick the near (+x) or far (-x) side.
# Usage: blender -b --factory-startup -P probe.py -- <model.glb> <probes.json> <out.json> [nudge]
# Probes: {"side": [z, y]} outermost +x point near (z, y) (window: tol in z, 2*tol in y);
#         {"top": [z]} highest point of the slice at z; {"front": [y]} front-most point at height y;
#         {"point": [x, y, z]} the surface point nearest to (x, y, z).
import bpy, sys, json
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
nudge = float(a[3]) if len(a) > 3 else 0.02
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
P = []
for o in bpy.context.scene.objects:
    if o.type != 'MESH':
        continue
    M = np.array(o.matrix_world)
    V = np.array([v.co[:] for v in o.data.vertices])
    W = V @ M[:3, :3].T + M[:3, 3]
    P.append(np.stack([W[:, 0], W[:, 2], -W[:, 1]], 1))
P = np.concatenate(P)
out = {}
for hid, pr in json.load(open(a[1])).items():
    tol = pr.get('tol', 0.1)
    if 'side' in pr:
        z, y = pr['side']
        s = P[(abs(P[:, 2] - z) < tol) & (abs(P[:, 1] - y) < tol * 2) & (P[:, 0] > 0)]
        p = s[s[:, 0].argmax()] + [nudge, 0, 0] if len(s) else None
    elif 'top' in pr:
        s = P[abs(P[:, 2] - pr['top'][0]) < tol]
        p = s[s[:, 1].argmax()] + [0, nudge, 0] if len(s) else None
    elif 'front' in pr:
        s = P[abs(P[:, 1] - pr['front'][0]) < tol]
        p = s[s[:, 2].argmax()] + [0, 0, nudge] if len(s) else None
    else:
        q = np.array(pr['point'])
        p = P[np.linalg.norm(P - q, axis=1).argmin()]
    if p is None:
        print('EMPTY', hid)
        continue
    out[hid] = [round(float(x), 2) for x in p]
print('PROBES', json.dumps(out))
json.dump(out, open(a[2], 'w'), indent=1)
