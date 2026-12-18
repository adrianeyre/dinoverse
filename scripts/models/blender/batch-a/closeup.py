# Close-up check render of part of a GLB, with optional marker spheres, for checking feet, heads,
# hotspot and bone-label positions (batch A).
# Usage: blender -b --factory-startup -P closeup.py -- <model.glb> <out.png> <view side|front|top|back|left>
#          <cx> <cy> <cz> <width m> [--marks marks.json] [--r 0.05]
#   cx cy cz are glTF coordinates (x left, y up, z forward). marks.json is {"name": [x, y, z], ...}
#   or a Creature entry's "hotspots"/"bones" list ([{"id":..,"position":[..]}]); each mark is drawn
#   as a red sphere and its name printed with its projected pixel position.
import bpy, sys, math, mathutils, json
from bpy_extras.object_utils import world_to_camera_view

a = sys.argv[sys.argv.index('--') + 1:]
src, out, view = a[0], a[1], a[2]
c = [float(v) for v in a[3:6]]
width = float(a[6])
r = float(a[a.index('--r') + 1]) if '--r' in a else width / 80
marks = {}
if '--marks' in a:
    d = json.load(open(a[a.index('--marks') + 1]))
    if isinstance(d, dict) and ('bones' in d or 'hotspots' in d):
        d = d.get('bones', []) + d.get('hotspots', [])
    if isinstance(d, list):
        d = {m['id']: m['position'] for m in d}
    marks = d

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn = bpy.context.scene
def g2b(p):
    return mathutils.Vector((p[0], -p[2], p[1]))
mat = bpy.data.materials.new('mark')
mat.diffuse_color = (1, 0, 0, 1)
for name, p in marks.items():
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=g2b(p))
    o = bpy.context.active_object
    o.data.materials.append(mat)
    o.name = 'mark_' + name
scn.render.engine = 'BLENDER_WORKBENCH'
scn.display.shading.light = 'STUDIO'
scn.display.shading.color_type = 'TEXTURE'
scn.display.shading.show_xray = False
scn.render.resolution_x, scn.render.resolution_y = 1000, 700
cd = bpy.data.cameras.new('cam')
cd.type = 'ORTHO'
cd.ortho_scale = width
cd.clip_end = 1000
cam = bpy.data.objects.new('cam', cd)
scn.collection.objects.link(cam)
scn.camera = cam
dirs = {'side': (1, 0, 0), 'left': (-1, 0, 0), 'front': (0, -1, 0), 'back': (0, 1, 0), 'top': (0, 0, 1)}
d = mathutils.Vector(dirs[view])
centre = g2b(c)
cam.location = centre + d * 50
if view == 'top':
    cam.rotation_euler = mathutils.Euler((0, 0, math.pi / 2))
else:
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
# Marks drawn as solid colour (Workbench shows material colour for untextured objects).
for o in scn.objects:
    if o.name.startswith('mark_'):
        o.color = (1, 0, 0, 1)
bpy.context.view_layer.update()
for name, p in marks.items():
    q = world_to_camera_view(scn, cam, g2b(p))
    print('MARK %-22s px %4d,%4d' % (name, q.x * 1000, (1 - q.y) * 700))
scn.render.filepath = out
bpy.ops.render.render(write_still=True)
