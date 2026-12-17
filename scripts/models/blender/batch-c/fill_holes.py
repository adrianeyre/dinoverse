# For the 3D-print copy only: welds split seams and closes open holes (Regaliceratops's open mouth
# leads into a hollow body, so the voxel remesh in print/make_print.py made a thin hollow shell).
# Usage: blender -b --factory-startup -P fill_holes.py -- <in.glb> <out.glb>
import bpy, sys, bmesh
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
o = [x for x in bpy.context.scene.objects if x.type == 'MESH'][0]
bm = bmesh.new(); bm.from_mesh(o.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00001)
edges = [e for e in bm.edges if e.is_boundary]
res = bmesh.ops.holes_fill(bm, edges=edges, sides=0)
print('FILLED', len(res['faces']), 'holes from', len(edges), 'boundary edges')
bmesh.ops.triangulate(bm, faces=res['faces'])
bm.to_mesh(o.data); bm.free()
bpy.ops.export_scene.gltf(filepath=a[1], export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False)
