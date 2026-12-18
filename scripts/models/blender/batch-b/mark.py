# Renders a model from the side (+X) and three-quarter with red balls at hotspot positions, to
# check them. Usage: blender -b --factory-startup -P mark.py -- <model.glb> <hotspots.json> <out-prefix>
# hotspots.json maps id -> [x, y, z] in glTF coordinates (the output of hero-dpp/hotspots.py).
import bpy, sys, json, math, mathutils
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
scn = bpy.context.scene
meshes = [o for o in scn.objects if o.type == 'MESH']
P = np.concatenate([np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices]) for o in meshes])
mn, mx = P.min(0), P.max(0); size = float((mx - mn).max()); centre = mathutils.Vector(((mn + mx) / 2).tolist())
red = bpy.data.materials.new('red'); red.diffuse_color = (1, 0, 0, 1)
for hid, (x, y, z) in json.load(open(a[1])).items():
    bpy.ops.mesh.primitive_uv_sphere_add(radius=size * 0.012, location=(x, -z, y))
    bpy.context.object.data.materials.append(red)
scn.render.engine = 'BLENDER_WORKBENCH'; scn.display.shading.light = 'STUDIO'
scn.display.shading.color_type = 'MATERIAL'
scn.render.resolution_x = scn.render.resolution_y = 700
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = size * 1.05
cam = bpy.data.objects.new('c', cd); scn.collection.objects.link(cam); scn.camera = cam
for name, d in {'side': (1, 0, 0), 'threeq': (0.75, -0.6, 0.35)}.items():
    d = mathutils.Vector(d).normalized(); cam.location = centre + d * size * 2
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = f'{a[2]}-{name}.png'; bpy.ops.render.render(write_still=True)
