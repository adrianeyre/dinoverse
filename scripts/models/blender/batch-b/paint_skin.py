# Paints a self-made skin colour texture (CC0) onto a normalised Life model that has UVs but no
# colour texture (batch B: the Deinonychus sculpt has only a normal map).
# Usage: blender -b --factory-startup -P paint_skin.py -- <normalised.glb> <out.glb> [px]
# The colours are a guess (colour is unknown for every non-avian dinosaur), in the common
# countershaded pattern of ground-living birds and reptiles: dark brown above, tan flanks, a cream
# belly, darker bands across the back and tail, and grey-ochre scaly feet. Built as a shader from
# the model's own position and normals, then baked (Cycles, Emit) into the existing UV map and
# wired into the material's Base Color; the normal map is kept.
import bpy, sys
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
px = int(a[2]) if len(a) > 2 else 1024
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn = bpy.context.scene
ob = [o for o in scn.objects if o.type == 'MESH'][0]
V = np.array([v.co[:] for v in ob.data.vertices])
H = float(V[:, 2].max()); ymin, ymax = float(V[:, 1].min()), float(V[:, 1].max())
Lm = ymax - ymin
neck_y = ymin + 0.22 * Lm                     # behind the head and neck (head is at -y)

img = bpy.data.images.new('skin_cc0', px, px, alpha=False)
mat = ob.data.materials[0]
nt = mat.node_tree; N = nt.nodes; Lk = nt.links
bsdf = [n for n in N if n.type == 'BSDF_PRINCIPLED'][0]
out_node = [n for n in N if n.type == 'OUTPUT_MATERIAL'][0]

def lin(r, g, b):
    # colours below are written as sRGB (as picked by eye); the bake works in linear light
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (f(r), f(g), f(b), 1)

def node(t, **kw):
    n = N.new(t)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def math(op, a_, b_=None, clamp=False):
    m = node('ShaderNodeMath', operation=op, use_clamp=clamp)
    for i, x in enumerate((a_, b_)):
        if x is None: continue
        if isinstance(x, (int, float)): m.inputs[i].default_value = x
        else: Lk.new(x, m.inputs[i])
    return m.outputs[0]

geo = node('ShaderNodeNewGeometry')
sep_p = node('ShaderNodeSeparateXYZ'); Lk.new(geo.outputs['Position'], sep_p.inputs[0])
sep_n = node('ShaderNodeSeparateXYZ'); Lk.new(geo.outputs['Normal'], sep_n.inputs[0])
# base: countershading from the normal's up component
ramp = node('ShaderNodeValToRGB'); Lk.new(sep_n.outputs[2], ramp.inputs[0])
cr = ramp.color_ramp
cr.elements[0].position = 0.0; cr.elements[0].color = lin(0.80, 0.72, 0.58)    # belly: cream (normal z <= 0)
cr.elements[1].position = 0.6; cr.elements[1].color = lin(0.24, 0.16, 0.10)   # back: dark brown
e = cr.elements.new(0.20); e.color = lin(0.50, 0.35, 0.21)                     # flanks: tan
# dorsal bands behind the neck
band = math('SINE', math('MULTIPLY', sep_p.outputs[1], 2 * 3.14159 / (0.09 * Lm)))
band = math('GREATER_THAN', band, 0.45)
dors = math('GREATER_THAN', sep_n.outputs[2], 0.15)
behind = math('GREATER_THAN', sep_p.outputs[1], neck_y)
bandm = math('MULTIPLY', math('MULTIPLY', band, dors), behind)
dark = node('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
Lk.new(bandm, dark.inputs['Factor']); Lk.new(ramp.outputs[0], dark.inputs[6])
dark.inputs[7].default_value = lin(0.70, 0.66, 0.64)
# mottling
noise = node('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 6.0 / Lm * 3.4
Lk.new(geo.outputs['Position'], noise.inputs['Vector'])
mott = node('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); mott.inputs['Factor'].default_value = 0.35
Lk.new(dark.outputs[2], mott.inputs[6]); Lk.new(noise.outputs['Color'], mott.inputs[7])
# scaly lower legs and feet (bare in birds)
feet = math('LESS_THAN', sep_p.outputs[2], 0.26 * H)
fm = node('ShaderNodeMix', data_type='RGBA'); Lk.new(feet, fm.inputs['Factor'])
Lk.new(mott.outputs[2], fm.inputs[6]); fm.inputs[7].default_value = lin(0.45, 0.39, 0.30)
emit = node('ShaderNodeEmission'); Lk.new(fm.outputs[2], emit.inputs[0])
tex = node('ShaderNodeTexImage'); tex.image = img
old = out_node.inputs['Surface'].links[0].from_socket
Lk.new(emit.outputs[0], out_node.inputs['Surface'])
N.active = tex
scn.render.engine = 'CYCLES'; scn.cycles.samples = 4; scn.cycles.device = 'CPU'
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.bake(type='EMIT', margin=8, use_clear=True)
img.pack()
# put the material back, with the painted texture as its base colour
Lk.new(old, out_node.inputs['Surface'])
Lk.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.75
for n in [emit]: N.remove(n)
print('PAINTED', img.name, px, 'H', round(H, 3), 'L', round(Lm, 3))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_image_format='AUTO')
