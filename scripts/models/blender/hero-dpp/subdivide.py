# Smooths a low-poly model with one level of Catmull-Clark subdivision (UVs kept).
# Usage: blender -b --factory-startup -P subdivide.py -- <in.glb> <out.glb> [levels]
import bpy, sys, mathutils
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
ob.data.transform(ob.matrix_world); ob.matrix_world = mathutils.Matrix.Identity(4)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
m = ob.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = int(a[2]) if len(a) > 2 else 1
m.uv_smooth = 'PRESERVE_BOUNDARIES'
bpy.ops.object.modifier_apply(modifier='s')
print('SUBD tris', sum(len(p.vertices) - 2 for p in ob.data.polygons))
bpy.ops.export_scene.gltf(filepath=a[1], export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False, export_image_format='AUTO')
