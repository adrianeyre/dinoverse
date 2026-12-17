# Closes a Life model before print/make_print.py, for sources whose surface is open (scan chunks,
# a base cut away, sculpts with gaps), which would otherwise voxel-remesh into a hollow skin.
# Usage: blender -b --factory-startup -P print_prep.py -- <in.glb> <out.glb> [weld_m] [--solidify T]
#   Welds vertices closer than weld_m (default 0.005 m), fills every hole, recalculates normals.
#   --solidify T then gives the surface a wall T metres thick (centred on the surface), for sources that stay open
#   (Baryonyx scan chunks), so the print is a closed shell with sturdy walls rather than a skin.
#   The output has no materials; it is only the input to make_print.py.
import bpy, bmesh, sys
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
weld = float(a[2]) if len(a) > 2 and not a[2].startswith('--') else 0.005
solid = float(a[a.index('--solidify') + 1]) if '--solidify' in a else 0
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in obs:
    o.select_set(True)
bpy.context.view_layer.objects.active = obs[0]
if len(obs) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bm = bmesh.new(); bm.from_mesh(ob.data)
n = len(bm.verts)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld)
b0 = sum(1 for e in bm.edges if e.is_boundary)
bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
b1 = sum(1 for e in bm.edges if e.is_boundary)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
print('PREP welded', n, '->', len(bm.verts), 'boundary edges', b0, '->', b1)
bm.to_mesh(ob.data); bm.free()
ob.data.materials.clear()
if solid:
    m = ob.modifiers.new('s', 'SOLIDIFY'); m.thickness = solid; m.offset = 0
    bpy.ops.object.modifier_apply(modifier='s')
    print('PREP solidified', solid)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_materials='NONE')
