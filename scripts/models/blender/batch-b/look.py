# Square check renders that always fit the whole model (preview.py crops tall models).
# Usage: blender -b --factory-startup -P look.py -- <model.glb> <out-prefix> [--eevee]
# Writes <prefix>-look.png: side (from +X), three-quarter, front and top in a 2x2 grid.
import bpy, sys, math, mathutils
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
src, prefix = argv[0], argv[1]
eevee = '--eevee' in argv
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn = bpy.context.scene
meshes = [o for o in scn.objects if o.type == 'MESH']
P = np.concatenate([np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices]) for o in meshes])
mn, mx = P.min(0), P.max(0)
centre = mathutils.Vector(((mn + mx) / 2).tolist())
size = float((mx - mn).max())
if eevee:
    scn.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    world = bpy.data.worlds.new('w'); scn.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.8, 0.8, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 1.2
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3; sun.rotation_euler = (0.6, 0.3, 0.8); scn.collection.objects.link(sun)
else:
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'
    scn.display.shading.color_type = 'TEXTURE'
scn.render.resolution_x = scn.render.resolution_y = 600
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = size * 1.05
cam = bpy.data.objects.new('cam', cd); scn.collection.objects.link(cam); scn.camera = cam
views = {'side': (1, 0, 0), 'threeq': (0.75, -0.6, 0.35), 'front': (0, -1, 0), 'top': (0, 0, 1)}
for name, d in views.items():
    d = mathutils.Vector(d).normalized()
    cam.location = centre + d * size * 2
    if name == 'top':
        cam.rotation_euler = mathutils.Euler((0, 0, math.pi / 2))
    else:
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = f'{prefix}-look-{name}.png'
    bpy.ops.render.render(write_still=True)
print('BOUNDS glTF min', [round(float(v), 3) for v in (mn[0], mn[2], -mx[1])], 'max', [round(float(v), 3) for v in (mx[0], mx[2], -mn[1])])
