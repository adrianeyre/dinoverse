# Prints the side profile of a model to help write hotspot probes: for each z slice (glTF, metres)
# the height bands that contain surface points. Usage: blender -b -P profile.py -- <model.glb> [step]
import bpy, sys
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
step = float(a[1]) if len(a) > 1 else 0.25
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
P = np.concatenate([np.array([((o.matrix_world @ v.co).x, (o.matrix_world @ v.co).z, -(o.matrix_world @ v.co).y) for v in o.data.vertices]) for o in bpy.context.scene.objects if o.type == 'MESH'])
for z in np.arange(P[:, 2].min(), P[:, 2].max() + step, step):
    s = P[abs(P[:, 2] - z) < step / 2]
    if not len(s): continue
    ys = np.sort(s[:, 1]); bands = []; start = ys[0]
    for i in range(1, len(ys)):
        if ys[i] - ys[i - 1] > step * 0.5: bands.append((start, ys[i - 1])); start = ys[i]
    bands.append((start, ys[-1]))
    print(f'PROFILE z={z:6.2f} ' + '  '.join(f'[{b0:.2f}..{b1:.2f}]' for b0, b1 in bands))
