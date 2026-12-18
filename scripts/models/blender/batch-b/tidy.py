# Small clean-ups on a normalised Life model (batch B).
# Usage: blender -b --factory-startup -P tidy.py -- <in.glb> <out.glb> [--turn] [--min-rough R]
#          [--drop-box x0 x1 y0 y1 z0 z1]...   (glTF axes, metres; may repeat)
#   --turn         turn 180 degrees about the vertical axis (head was facing -Z)
#   --min-rough R  raise every material's roughness to at least R (less wet-looking skin)
#   --drop-box     delete loose parts that lie entirely inside this box (stray specks, extra animals)
# Keeps the length along z, the feet on y = 0 and the origin at the ground centre.
import bpy, sys, bmesh, mathutils
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
turn = '--turn' in a
rough = float(a[a.index('--min-rough') + 1]) if '--min-rough' in a else None
boxes = [list(map(float, a[i + 1:i + 7])) for i, x in enumerate(a) if x == '--drop-box']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
ob.data.transform(ob.matrix_world); ob.matrix_world = mathutils.Matrix.Identity(4)
if turn:
    ob.data.transform(mathutils.Matrix.Rotation(np.pi, 4, 'Z'))
if boxes:
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    seen = set(); kill = []
    for v in bm.verts:
        if v.index in seen: continue
        comp = [v]; stack = [v]; seen.add(v.index)
        while stack:
            x = stack.pop()
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in seen: seen.add(y.index); comp.append(y); stack.append(y)
        C = np.array([c.co[:] for c in comp])            # Blender axes: glTF (x, y, z) = (x, z, -y)
        G = np.stack([C[:, 0], C[:, 2], -C[:, 1]], 1)
        for b in boxes:
            if (G[:, 0] >= b[0]).all() and (G[:, 0] <= b[1]).all() and (G[:, 1] >= b[2]).all() and (G[:, 1] <= b[3]).all() and (G[:, 2] >= b[4]).all() and (G[:, 2] <= b[5]).all():
                kill += comp; break
    print('dropping', len(kill), 'verts')
    bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(ob.data); bm.free()
if rough is not None:
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                r = n.inputs['Roughness']
                if not r.is_linked: r.default_value = max(r.default_value, rough)
V = np.array([v.co[:] for v in ob.data.vertices]); mn, mx = V.min(0), V.max(0)
c = (mn + mx) / 2
ob.data.transform(mathutils.Matrix.Translation((-c[0], -c[1], -mn[2])))
V = np.array([v.co[:] for v in ob.data.vertices])
print('TIDY bounds', V.min(0).round(3), V.max(0).round(3))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_image_format='AUTO')
