# List armatures, actions (with frame ranges) and mesh parts of a GLB.
# Usage: blender -b --factory-startup -P actions.py -- <src.glb>
import bpy, sys
src = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for o in bpy.context.scene.objects:
    print('OBJ', o.type, o.name, 'parent', o.parent.name if o.parent else None)
for a in bpy.data.actions:
    print('ACTION', a.name, tuple(a.frame_range))
for m in bpy.data.materials:
    print('MAT', m.name)
for i in bpy.data.images:
    print('IMG', i.name, tuple(i.size))
