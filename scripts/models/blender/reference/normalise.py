# Normaliser for the Size view's reference models: a grown-up, a child, a bus, a house and a
# football goal (PRD S1). Unlike Creatures, these stand side-on to the camera as they are, so
# their "length" runs along glTF +X and their front faces glTF +Z (the camera).
#
# Usage: blender -b --factory-startup -P normalise.py -- <src.glb> <out.glb> <fit> <metres> [options]
#   fit = height | length   the measure scaled to exactly <metres> (uniform scale, so the others follow)
#   --drop REGEX            remove mesh objects whose name or material name matches
#   --front +x|-x|+z|-z     where the model's front points now (glTF axes, default +z)
#   --to +x|+z              where it should point: +z faces the camera (people, house, goal),
#                           +x points right (vehicles, so they are seen side-on)
#   --colour MAT=#rrggbb    set a material's base colour (repeatable)
#   --strip-vertex-colours  drop vertex colours (some sources multiply their textures by black)
#   --keep-alpha REGEX      keep see-through materials whose name matches (glass); others are made opaque
#   --lower-arms X,Y,DEG    swing everything outside |x| > X down by DEG about the shoulder
#                           (X, Y) in normalised metres, easing in over 0.15 of the height; for
#                           A-posed people (run once without it to read the shoulder position)
#   --subdivide N           Catmull-Clark smoothing levels, for low-poly people
#   --max-tris N            decimate to at most N triangles
#   --max-tex PX            shrink textures to at most PX on their long side
#   --name NAME             object name in the file
# Result: one joined mesh in metres, lowest point on y = 0, centred on x = 0 and z = 0, opaque
# materials (except --keep-alpha ones) with glTF-default specular and IOR (so no material extensions are written).
import bpy, sys, math, mathutils, re
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
src, out, fit, metres = argv[0], argv[1], argv[2], float(argv[3])
assert fit in ('height', 'length'), 'fit must be height or length'
opts, colours = {}, []
flags = {'strip-vertex-colours'}
i = 4
while i < len(argv):
    key = argv[i].lstrip('-')
    if key in flags:
        opts[key] = True
        i += 1
        continue
    if key == 'colour':
        colours.append(argv[i + 1])
    else:
        opts[key] = argv[i + 1]
    i += 2

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scn = bpy.context.scene
drop = re.compile(opts['drop']) if 'drop' in opts else None

dg = bpy.context.evaluated_depsgraph_get()
keep = []
for o in list(scn.objects):
    if o.type != 'MESH':
        continue
    mats = ' '.join(s.name for s in o.data.materials if s)
    if drop and (drop.search(o.name) or drop.search(mats)):
        print('DROP', o.name, mats)
        continue
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    me.transform(o.matrix_world)
    n = bpy.data.objects.new(o.name + '_n', me)
    scn.collection.objects.link(n)
    keep.append(n)
for o in list(scn.objects):
    if o not in keep:
        bpy.data.objects.remove(o, do_unlink=True)


def verts(objs):
    return np.concatenate([np.array([v.co[:] for v in o.data.vertices]) for o in objs])


def transform(objs, M):
    for o in objs:
        o.data.transform(M)


# glTF +X = Blender +X, glTF +Z = Blender -Y. Angles are about the vertical (Blender Z).
heading = {'+x': 0.0, '-x': math.pi, '+z': -math.pi / 2, '-z': math.pi / 2}
turn = heading[opts.get('to', '+z')] - heading[opts.get('front', '+z')]
transform(keep, mathutils.Matrix.Rotation(turn, 4, 'Z'))


def place(objs):
    """Uniform scale to the fitted measure, centred, lowest point on the ground."""
    V = verts(objs)
    mn, mx = V.min(0), V.max(0)
    size = (mx[2] - mn[2]) if fit == 'height' else (mx[0] - mn[0])
    s = metres / size
    c = (mn + mx) / 2
    transform(objs, mathutils.Matrix.Scale(s, 4) @ mathutils.Matrix.Translation((-c[0], -c[1], -mn[2])))
    return s


s = place(keep)

if 'lower-arms' in opts:
    px, py, deg = (float(v) for v in opts['lower-arms'].split(','))
    blend = 0.15 * metres
    for o in keep:
        for v in o.data.vertices:
            x, z = v.co.x, v.co.z
            d = abs(x) - px
            if d <= 0:
                continue
            t = min(1.0, d / blend)
            w = t * t * (3 - 2 * t)
            # Positive DEG swings the arm down: clockwise on the right (+x), anticlockwise on the left.
            a = math.radians(deg) * w * (-1 if x > 0 else 1)
            sx = px if x > 0 else -px
            rx, rz = x - sx, z - py
            v.co.x = sx + rx * math.cos(a) - rz * math.sin(a)
            v.co.z = py + rx * math.sin(a) + rz * math.cos(a)
        o.data.update()
    place(keep)

bpy.ops.object.select_all(action='DESELECT')
for o in keep:
    o.select_set(True)
bpy.context.view_layer.objects.active = keep[0]
if len(keep) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.name = opts.get('name', 'Reference')

if opts.get('strip-vertex-colours'):
    for attr in list(ob.data.color_attributes):
        ob.data.color_attributes.remove(attr)

if 'subdivide' in opts:
    for p in ob.data.polygons:
        p.use_smooth = True
    m = ob.modifiers.new('s', 'SUBSURF')
    m.levels = m.render_levels = int(opts['subdivide'])
    bpy.ops.object.modifier_apply(modifier='s')

tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
if 'max-tris' in opts and tris > int(opts['max-tris']):
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = int(opts['max-tris']) / tris
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='d')

if 'max-tex' in opts:
    limit = int(opts['max-tex'])
    for im in bpy.data.images:
        w, h = im.size
        if max(w, h) > limit:
            im.scale(int(w * limit / max(w, h)), int(h * limit / max(w, h)))

recolour = {}
for c in colours:
    name, hexa = c.split('=')
    rgb = [int(hexa.lstrip('#')[k:k + 2], 16) / 255 for k in (0, 2, 4)]
    # sRGB to linear, as Blender stores base colours.
    recolour[name] = [((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in rgb] + [1]

for m in ob.data.materials:
    if m is None or not m.use_nodes:
        continue
    for n in m.node_tree.nodes:
        if n.type != 'BSDF_PRINCIPLED':
            continue
        if m.name in recolour:
            base = n.inputs['Base Color']
            for link in list(base.links):
                m.node_tree.links.remove(link)
            base.default_value = recolour[m.name]
        if opts.get('strip-vertex-colours'):
            # The importer multiplies by vertex colour through a Mix node; keep only the texture.
            base = n.inputs['Base Color']
            for link in list(base.links):
                node = link.from_node
                if node.type == 'MIX':
                    tex = next((l.from_node for inp in node.inputs for l in inp.links if l.from_node.type == 'TEX_IMAGE'), None)
                    m.node_tree.links.remove(link)
                    if tex:
                        m.node_tree.links.new(tex.outputs['Color'], base)
        if 'keep-alpha' in opts and re.search(opts['keep-alpha'], m.name):
            # Thin glass: no metal, smooth, and left see-through (glTF alphaMode BLEND).
            n.inputs['Metallic'].default_value = 0.0
            n.inputs['Roughness'].default_value = 0.05
            print('KEEP ALPHA', m.name, round(n.inputs['Alpha'].default_value, 3))
        else:
            a = n.inputs['Alpha']
            for link in list(a.links):
                m.node_tree.links.remove(link)
            a.default_value = 1.0
        for name, value in (('IOR', 1.5), ('Specular IOR Level', 0.5), ('Specular Tint', (1, 1, 1, 1))):
            if name in n.inputs:
                for link in list(n.inputs[name].links):
                    m.node_tree.links.remove(link)
                n.inputs[name].default_value = value

V = verts([ob])
mn, mx = V.min(0), V.max(0)
# Report in glTF axes: length (x), height (y), depth (z).
print('SIZE length %.3f height %.3f depth %.3f m' % (mx[0] - mn[0], mx[2] - mn[2], mx[1] - mn[1]))
print('TRIS', sum(len(p.vertices) - 2 for p in ob.data.polygons), 'scale', round(s, 5))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False, export_skins=False, export_image_format='AUTO')
