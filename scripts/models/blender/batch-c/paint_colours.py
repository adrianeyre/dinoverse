# For uncoloured scans (no textures, no vertex colours): paints countershaded vertex colours,
# dark on surfaces that face up and light on surfaces that face down, with soft mottling, so
# hero-dpp/bake_colours.py can bake them into a texture. Colours are a guess (confidence: unknown);
# the countershading follows the Psittacosaurus specimen SMF R 4970 (Vinther et al. 2016).
# Usage: blender -b --factory-startup -P paint_colours.py -- <in.glb> <out.glb> <backHex> <bellyHex> [mottle 0-1]
import bpy, sys, mathutils
import numpy as np

a = sys.argv[sys.argv.index('--') + 1:]
src, out, back_hex, belly_hex = a[0], a[1], a[2], a[3]
mottle = float(a[4]) if len(a) > 4 else 0.25


def lin(h):
    h = h.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


back, belly = lin(back_hex), lin(belly_hex)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
o = [x for x in bpy.context.scene.objects if x.type == 'MESH'][0]
me = o.data
n = len(me.vertices)
co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
nr = np.empty(n * 3); me.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3)
ed = np.empty(len(me.edges) * 2, dtype=np.int64); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
# Blur the normals over the mesh so fine wrinkles don't speckle the pattern.
for _ in range(12):
    acc = nr.copy()
    for k in range(3):
        acc[:, k] += np.bincount(ed[:, 0], nr[ed[:, 1], k], n) + np.bincount(ed[:, 1], nr[ed[:, 0], k], n)
    nr = acc / np.linalg.norm(acc, axis=1, keepdims=True).clip(1e-9)
f = np.clip(0.45 + 1.4 * nr[:, 2], 0, 1)
f = f * f * (3 - 2 * f)
size = (co.max(0) - co.min(0)).max()
noise = np.array([mathutils.noise.noise(mathutils.Vector(p * 9.0 / size)) for p in co])
f = np.clip(f + mottle * noise * f, 0, 1)
col = belly[None, :] * (1 - f[:, None]) + back[None, :] * f[:, None]
attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
rgba = np.concatenate([col, np.ones((n, 1))], 1).ravel()
attr.data.foreach_set('color', rgba)
me.color_attributes.active_color = attr
# A material that uses the colours, so the exporter writes COLOR_0.
m = bpy.data.materials.new('painted'); m.use_nodes = True
vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
m.node_tree.links.new(vc.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
me.materials.clear(); me.materials.append(m)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False)
print('PAINTED', out, n)
