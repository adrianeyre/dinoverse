# For sculpts painted with vertex colours (no textures): makes a lighter copy with a UV map and
# bakes the high-poly vertex colours (base colour) and surface detail (tangent-space normal map)
# into textures, so every viewer and AR app shows the same colours.
# Usage: blender -b --factory-startup -P bake_colours.py -- <in.glb> <out.glb> <target tris> <texture px>
import bpy, sys, mathutils
a = sys.argv[sys.argv.index('--') + 1:]
src, out, target, px = a[0], a[1], int(a[2]), int(a[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn = bpy.context.scene
hi = [o for o in scn.objects if o.type == 'MESH'][0]
hi.data.transform(hi.matrix_world); hi.matrix_world = mathutils.Matrix.Identity(4)
col = hi.data.color_attributes[0].name
print('colour attribute', col)

# Low-poly copy: decimate, drop old UVs and colours, unwrap.
lo = hi.copy(); lo.data = hi.data.copy(); lo.name = hi.name + '_low'
scn.collection.objects.link(lo)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = lo; lo.select_set(True)
tris = sum(len(p.vertices) - 2 for p in lo.data.polygons)
m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = target / tris; m.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='d')
while lo.data.uv_layers:
    lo.data.uv_layers.remove(lo.data.uv_layers[0])
while lo.data.color_attributes:
    lo.data.color_attributes.remove(lo.data.color_attributes[0])
lo.data.uv_layers.new(name='UVMap')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.003)
bpy.ops.object.mode_set(mode='OBJECT')
print('low tris', sum(len(p.vertices) - 2 for p in lo.data.polygons))

# High-poly material: vertex colour straight into emission so the bake reads it exactly.
hm = bpy.data.materials.new('hi_bake'); hm.use_nodes = True
nt = hm.node_tree; nt.nodes.clear()
ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = col
em = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(ca.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], o.inputs['Surface'])
hi.data.materials.clear(); hi.data.materials.append(hm)

base = bpy.data.images.new(hi.name + '_base', px, px); base.colorspace_settings.name = 'sRGB'
nrm = bpy.data.images.new(hi.name + '_normal', px, px); nrm.colorspace_settings.name = 'Non-Color'
lm = bpy.data.materials.new(hi.name); lm.use_nodes = True
nt = lm.node_tree
bsdf = nt.nodes['Principled BSDF']
bsdf.inputs['Roughness'].default_value = 0.75
tb = nt.nodes.new('ShaderNodeTexImage'); tb.image = base
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm
nm = nt.nodes.new('ShaderNodeNormalMap')
lo.data.materials.clear(); lo.data.materials.append(lm)

scn.render.engine = 'CYCLES'; scn.cycles.samples = 1; scn.cycles.device = 'CPU'
bk = scn.render.bake
bk.use_selected_to_active = True; bk.cage_extrusion = 0.03; bk.max_ray_distance = 0.1; bk.margin = 8


def bake(kind, image):
    for n in nt.nodes:
        n.select = False
    target_node = tb if image is base else tn
    target_node.select = True; nt.nodes.active = target_node
    bpy.ops.object.select_all(action='DESELECT')
    hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.bake(type=kind)


bake('EMIT', base)
# The normal bake needs the high-poly surface itself, not its material.
bake('NORMAL', nrm)
for img in (base, nrm):
    img.pack()
nt.links.new(tb.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
bpy.data.objects.remove(hi, do_unlink=True)
for p in lo.data.polygons:
    p.use_smooth = True
lo.name = src.split('/')[-1].split('.')[0]
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False, export_image_format='AUTO')
print('BAKED', out)
