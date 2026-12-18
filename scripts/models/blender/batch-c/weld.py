# Welds vertices closer than <dist> metres (default 0.0005), so a model exported in many split
# pieces (open seams every 32k triangles) becomes one surface that variant.py can decimate.
# Usage: blender -b --factory-startup -P weld.py -- <in.glb> <out.glb> [dist]
import bpy, sys, bmesh
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
dist = float(a[2]) if len(a) > 2 else 0.0005
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
o = [x for x in bpy.context.scene.objects if x.type == 'MESH'][0]
bm = bmesh.new(); bm.from_mesh(o.data)
n = len(bm.verts)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
print('WELDED', n, '->', len(bm.verts))
bm.to_mesh(o.data); bm.free()
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False)
