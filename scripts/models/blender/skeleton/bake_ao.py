"""
Make the HD Fossil model for the Skeleton explorer (/skeleton).

The scan's own colour picture is only 1024 px, so this script adds detail the picture does not
have: it bakes ambient occlusion (how much light can reach each point, which darkens the gaps
between bones, the eye sockets and the folds of each vertebra) from the full 250k-triangle
geometry into a larger picture, upscales the scan colours to the same size and multiplies the
two together. The result keeps the scan's colours but reads as solid, sculpted bone close up.

Usage (Blender 5.3, background):
  blender -b --factory-startup -P bake_ao.py -- <in.glb> <out.glb> <size px> \
      [--base <colour picture>] [--strength 0.85] [--samples 64] [--distance 0.25]

  in.glb    a GLB Blender can read (decode Meshopt and quantisation first, see the README)
  --base    use this picture as the scan colours instead of the one in in.glb (for example the
            original JPEG from the source download, which is sharper than our WebP copy)
  --strength how strongly the occlusion darkens the colours (0 = not at all, 1 = fully)
  --distance how far, in metres, a point looks for nearby bone that shades it
"""

import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1 :]
src, out, size = argv[0], argv[1], int(argv[2])


def option(name, default):
    flag = f"--{name}"
    return argv[argv.index(flag) + 1] if flag in argv else default


base_path = option("base", "")
strength = float(option("strength", "0.85"))
samples = int(option("samples", "64"))
distance = float(option("distance", "0.25"))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
if not meshes:
    raise SystemExit("no meshes")

# One material carries the scan picture; find its Image Texture node.
material = None
colour_node = None
for obj in meshes:
    for slot in obj.material_slots:
        mat = slot.material
        if not mat or not mat.use_nodes:
            continue
        for node in mat.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image:
                material, colour_node = mat, node
                break
if not colour_node:
    raise SystemExit("no colour picture found")

if base_path:
    colour_node.image = bpy.data.images.load(base_path)
base_image = colour_node.image
print(f"BASE {base_image.name} {base_image.size[0]}x{base_image.size[1]}")

# Bake target: a new image, made the active node so Cycles bakes into it.
ao = bpy.data.images.new("ao_bake", size, size, alpha=False, float_buffer=True)
ao_node = material.node_tree.nodes.new("ShaderNodeTexImage")
ao_node.image = ao
for node in material.node_tree.nodes:
    node.select = False
ao_node.select = True
material.node_tree.nodes.active = ao_node

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = samples
scene.world = scene.world or bpy.data.worlds.new("World")
scene.world.light_settings.distance = distance
scene.render.bake.margin = 8

bpy.ops.object.select_all(action="DESELECT")
for obj in meshes:
    obj.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.bake(type="AO", margin=8, use_clear=True)
print("BAKED AO")

# Combine: upscale the scan colours to `size` and multiply by the softened occlusion.
scaled = base_image.copy()
scaled.scale(size, size)
colour = np.empty(size * size * 4, dtype=np.float32)
scaled.pixels.foreach_get(colour)
colour = colour.reshape(-1, 4)
occlusion = np.empty(size * size * 4, dtype=np.float32)
ao.pixels.foreach_get(occlusion)
occlusion = occlusion.reshape(-1, 4)[:, 0:1]
# Lift the darkest values a little so deep gaps stay brown rather than black.
factor = 1.0 - strength * (1.0 - np.clip(occlusion, 0.0, 1.0) ** 0.8)
colour[:, 0:3] *= factor
colour[:, 3] = 1.0

result = bpy.data.images.new("Image_0", size, size, alpha=False)
result.pixels.foreach_set(colour.ravel())
result.file_format = "JPEG"
result.pack()
colour_node.image = result
material.node_tree.nodes.remove(ao_node)

# Dry bone: rough, not shiny, not metal.
for node in material.node_tree.nodes:
    if node.type == "BSDF_PRINCIPLED":
        node.inputs["Roughness"].default_value = 0.78
        node.inputs["Metallic"].default_value = 0.0

bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_image_format="JPEG",
    export_jpeg_quality=92,
    export_extras=False,
    export_cameras=False,
    export_lights=False,
)
print(f"WROTE {out}")
