# Print each material's Principled BSDF inputs that have links (which image feeds what).
# Usage: blender -b --factory-startup -P materials.py -- <src.glb>
import bpy, sys
src = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for m in bpy.data.materials:
    if not m.use_nodes: continue
    print('MAT', m.name, 'blend', getattr(m, 'blend_method', None))
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            for i in n.inputs:
                if i.is_linked:
                    src_node = i.links[0].from_node
                    img = getattr(src_node, 'image', None)
                    print('   ', i.name, '<-', src_node.type, img.name if img else '')
                elif i.name in ('Base Color', 'Alpha', 'Roughness', 'Metallic'):
                    v = i.default_value
                    print('   ', i.name, '=', tuple(v) if hasattr(v, '__len__') else v)
