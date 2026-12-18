# Shrinks the textures of small parts (teeth, eyes, claws...) so a many-material model fits the
# size budgets, and optionally removes metallic-roughness maps (replaced by a plain roughness).
# Usage: blender -b --factory-startup -P shrink_textures.py -- <in.glb> <out.glb> <keep REGEX> <px> [--no-mr R]
#   Images used by a material whose name matches REGEX keep their size; all others are scaled
#   down to at most px. --no-mr R unlinks every metallic-roughness texture and sets roughness R,
#   metallic 0. Written for Carnotaurus (batch A), which has seven materials with 1024 px maps.
import bpy, sys, re
a = sys.argv[sys.argv.index('--') + 1:]
src, out, keep, px = a[0], a[1], re.compile(a[2]), int(a[3])
no_mr = float(a[a.index('--no-mr') + 1]) if '--no-mr' in a else None
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
big = set()
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and keep.search(m.name):
            big.add(n.image.name)
    if no_mr is not None:
        nt = m.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf:
            for name in ('Roughness', 'Metallic'):
                for l in list(bsdf.inputs[name].links):
                    nt.links.remove(l)
            bsdf.inputs['Roughness'].default_value = no_mr
            bsdf.inputs['Metallic'].default_value = 0
for im in bpy.data.images:
    w, h = im.size
    if im.name not in big and max(w, h) > px:
        im.scale(int(w * px / max(w, h)), int(h * px / max(w, h)))
        print('scaled', im.name, '->', im.size[:])
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False)
