# Renders quick check pictures of a GLB, so you can see its pose, facing and which parts to drop
# before and after normalising (docs/adding-a-creature.md).
# Usage: blender -b --factory-startup -P preview.py -- <model.glb> <out-prefix> [--labels]
# Writes <out-prefix>-side.png (from +X, so a model facing glTF +Z looks right), -front.png
# (from +Z) and -top.png (from +Y), 800 px wide, with Workbench lighting and the textures shown.
# --labels also prints each mesh object's name, triangle count, materials and bounds, so you can
# pick parts to keep or drop by name.
import bpy, sys, math, mathutils
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
src, prefix = argv[0], argv[1]
labels = '--labels' in argv

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn = bpy.context.scene
meshes = [o for o in scn.objects if o.type == 'MESH']
pts = []
for o in meshes:
    m = o.matrix_world
    V = np.array([(m @ v.co)[:] for v in o.data.vertices])
    pts.append(V)
    if labels:
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        print(f'MESH {o.name}: {tris} triangles, materials {[s.name for s in o.data.materials]}, '
              f'min {[round(float(v), 2) for v in V.min(0)]}, max {[round(float(v), 2) for v in V.max(0)]} (Blender axes)')
P = np.concatenate(pts)
mn, mx = P.min(0), P.max(0)
centre = mathutils.Vector(((mn + mx) / 2).tolist())
size = float((mx - mn).max())
gmin = [round(float(v), 3) for v in (mn[0], mn[2], -mx[1])]
gmax = [round(float(v), 3) for v in (mx[0], mx[2], -mn[1])]
print(f'BOUNDS (glTF axes x, y, z, metres if normalised): min {gmin}, max {gmax}')

scn.render.engine = 'BLENDER_WORKBENCH'
scn.display.shading.light = 'STUDIO'
scn.display.shading.color_type = 'TEXTURE'
scn.render.resolution_x, scn.render.resolution_y = 800, 450
scn.render.film_transparent = False
cam_data = bpy.data.cameras.new('cam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = size * 1.1
cam = bpy.data.objects.new('cam', cam_data)
scn.collection.objects.link(cam)
scn.camera = cam

# Blender axes: glTF +Z (forward) is Blender -Y, glTF +Y (up) is Blender +Z.
views = {
    'side': mathutils.Vector((1, 0, 0)),
    'front': mathutils.Vector((0, -1, 0)),
    'top': mathutils.Vector((0, 0, 1)),
}
for name, direction in views.items():
    cam.location = centre + direction * size * 2
    if name == 'top':
        # Looking down with the head (Blender -Y) to the left, like the side view.
        cam.rotation_euler = mathutils.Euler((0, 0, math.pi / 2))
    else:
        cam.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = f'{prefix}-{name}.png'
    bpy.ops.render.render(write_still=True)
    print('WROTE', scn.render.filepath)
