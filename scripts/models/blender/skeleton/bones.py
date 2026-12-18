"""
Places bone labels on a Fossil model for the Skeleton explorer, and renders check pictures.

Usage (Blender 5.3, background):
  blender -b --factory-startup -P bones.py -- <fossil.glb> <probes.json> <out.json> <picture prefix>
  blender -b --factory-startup -P bones.py -- <fossil.glb> --grid <picture prefix>

--grid only renders a side view with a metre grid (every 0.5 m), to read z and y values off.

probes.json maps a bone id to where to look, in glTF axes (x to the Creature's left, y up,
z forward, metres):
  {"femur": {"at": [z, y]}}           the bone surface nearest (z, y) on the +x side
  {"skull": {"at": [z, y], "r": 0.1}} search radius in the z-y plane (default 0.08 m)
  {"ribs":  {"at": [z, y], "x": 0.3}} the surface point nearest (x, y, z) instead
Each point is nudged 2 cm outwards so the label's dot sits just on top of the bone.

It writes {"femur": [x, y, z], ...} and <prefix>-side.png and <prefix>-front.png with a red dot
on each point, so you can check every label sits on the right bone.
"""

import json
import math
import sys

import bpy
import mathutils
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1 :]
src = argv[0]
grid_only = argv[1] == "--grid"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scene = bpy.context.scene
meshes = [o for o in scene.objects if o.type == "MESH"]

# All vertices in glTF axes: (x, y, z) = (blender x, blender z, -blender y).
points = []
for obj in meshes:
    m = obj.matrix_world
    for v in obj.data.vertices:
        c = m @ v.co
        points.append((c.x, c.z, -c.y))
P = np.array(points)
lo, hi = P.min(0), P.max(0)
print(f"BOUNDS min {lo.round(3).tolist()} max {hi.round(3).tolist()}")


def to_blender(p):
    x, y, z = p
    return mathutils.Vector((x, -z, y))


def material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    return mat


def add_cylinder(a, b, radius, mat):
    a, b = to_blender(a), to_blender(b)
    mid, d = (a + b) / 2, b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=d.length, location=mid, vertices=8)
    obj = bpy.context.object
    obj.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    obj.data.materials.append(mat)


def add_dot(p, radius, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=to_blender(p), segments=12, ring_count=8)
    bpy.context.object.data.materials.append(mat)


def render(prefix, view):
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    length = float(hi[2] - lo[2])
    height = float(hi[1] - lo[1])
    width = float(hi[0] - lo[0])
    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    centre = (lo + hi) / 2
    if view == "side":
        scene.render.resolution_x = 2400
        scene.render.resolution_y = int(2400 * (height * 1.15) / (length * 1.1))
        cam_data.ortho_scale = length * 1.1
        cam.location = to_blender((hi[0] + 20, centre[1], centre[2]))
        cam.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    else:
        scene.render.resolution_x = 1200
        scene.render.resolution_y = 1200
        cam_data.ortho_scale = max(width, height) * 1.2
        cam.location = to_blender((centre[0], centre[1], hi[2] + 20))
        cam.rotation_euler = (math.pi / 2, 0, 0)
    cam_data.clip_end = 100
    scene.render.filepath = f"{prefix}-{view}.png"
    bpy.ops.render.render(write_still=True)
    print(f"WROTE {prefix}-{view}.png")


bone_mat = material("bone", (0.85, 0.8, 0.7))
for obj in meshes:
    obj.data.materials.clear()
    obj.data.materials.append(bone_mat)

if grid_only:
    prefix = argv[2]
    major = material("grid", (0.9, 0.1, 0.1))
    minor = material("grid-minor", (0.3, 0.5, 0.95))
    x = float(hi[0]) + 0.5
    for z in np.arange(math.floor(lo[2] * 2) / 2, hi[2] + 0.5, 0.5):
        add_cylinder((x, lo[1], z), (x, hi[1], z), 0.006, major if z % 1 == 0 else minor)
    for y in np.arange(0, hi[1] + 0.5, 0.5):
        add_cylinder((x, y, lo[2]), (x, y, hi[2]), 0.006, major if y % 1 == 0 else minor)
    render(prefix, "side")
    raise SystemExit(0)

probes = json.load(open(argv[1]))
out_path, prefix = argv[2], argv[3]
out = {}
for bone, probe in probes.items():
    z, y = probe["at"]
    if "x" in probe:
        d = np.linalg.norm(P - np.array([probe["x"], y, z]), axis=1)
        p = P[d.argmin()]
        normal = np.array([1.0 if p[0] >= 0 else -1.0, 0, 0])
    else:
        r = probe.get("r", 0.08)
        near = P[np.hypot(P[:, 2] - z, P[:, 1] - y) < r]
        if len(near) == 0:
            print(f"MISS {bone}: no bone within {r} m of z={z}, y={y}")
            continue
        p = near[near[:, 0].argmax()]
        normal = np.array([1.0, 0, 0])
    p = p + normal * 0.02
    out[bone] = [round(float(v), 2) for v in p]

print("BONES", json.dumps(out))
json.dump(out, open(out_path, "w"), indent=1)

dot = material("dot", (0.95, 0.05, 0.05))
for p in out.values():
    add_dot(p, 0.05, dot)
render(prefix, "side")
render(prefix, "front")
