# Makes a print-ready STL (one solid, watertight, manifold shell, millimetres) from an AR GLB (#85).
# blender -b --factory-startup -P make_print.py -- <in.glb> <out.stl> [length_mm=150] [voxel_mm=0.6]
#     [target_tris=60000] [support=base|stand|none] [inflate_mm=0]
#
# Steps: join every mesh, scale so the longest horizontal side is length_mm, optionally thicken thin
# parts (inflate_mm, for skeletons), add a support, voxel-remesh into one closed surface, keep only
# the largest shell, decimate, then check it is still manifold before export.
# Supports: "base" is a thin oval plate under the feet that also reaches under the body's centre,
# so the model balances; "stand" is a round plate with a post up to the belly, for flying poses.
import sys, bpy, bmesh, mathutils
import numpy as np

a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
length_mm = float(a[2]) if len(a) > 2 else 150.0
voxel_mm = float(a[3]) if len(a) > 3 else 0.6
target = int(a[4]) if len(a) > 4 else 60000
support = a[5] if len(a) > 5 else 'base'
inflate_mm = float(a[6]) if len(a) > 6 else 0.0

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects:
    o.select_set(o.type == 'MESH')
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.context.scene.objects):
    if o is not ob:
        bpy.data.objects.remove(o, do_unlink=True)

# Blender is Z-up after glTF import. Scale so the longest horizontal side is length_mm.
V = np.array([v.co[:] for v in ob.data.vertices])
mn, mx = V.min(0), V.max(0)
scale = length_mm / max(mx[0] - mn[0], mx[1] - mn[1])
centre = mathutils.Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]))
ob.data.transform(mathutils.Matrix.Diagonal((scale, scale, scale, 1)) @ mathutils.Matrix.Translation(-centre))
ob.data.update()
V = np.array([v.co[:] for v in ob.data.vertices])
height = V[:, 2].max()

if inflate_mm > 0:
    # Push every surface outwards along its normal so thin bones survive the remesh.
    ob.data.validate()
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.05)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * inflate_mm
    bm.to_mesh(ob.data); bm.free()
    V = np.array([v.co[:] for v in ob.data.vertices])
    height = V[:, 2].max()

def add_cylinder(x, y, z_bottom, z_top, rx, ry):
    depth = z_top - z_bottom
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=1.0, depth=depth,
                                        location=(x, y, z_bottom + depth / 2))
    cyl = bpy.context.active_object
    cyl.scale = (rx, ry, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return cyl

thick, margin = 2.4, 4.0
cx, cy = V[:, 0].mean(), V[:, 1].mean()
if support == 'base':
    # Cover the feet (lowest 4%) and the point under the body's centre, with a margin.
    feet = V[V[:, 2] < height * 0.04]
    xs = np.append(feet[:, 0], cx); ys = np.append(feet[:, 1], cy)
    rx = max((xs.max() - xs.min()) / 2 + margin, 12.0)
    ry = max((ys.max() - ys.min()) / 2 + margin, 12.0)
    add_cylinder((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, -thick + 0.6, 0.6, rx, ry)
elif support == 'stand':
    # A post from a round plate up into the belly, under the body's centre.
    near = V[(V[:, 0] - cx) ** 2 + (V[:, 1] - cy) ** 2 < 6.0 ** 2]
    belly = near[:, 2].min() if len(near) else V[:, 2].min()
    lift = 25.0  # leave room under the lowest wing tip
    ob.data.transform(mathutils.Matrix.Translation((0, 0, lift)))
    belly += lift
    add_cylinder(cx, cy, 0.0, thick, 30.0, 30.0)
    add_cylinder(cx, cy, thick - 0.6, belly + 2.0, 2.5, 2.5)
if support in ('base', 'stand'):
    for o in bpy.context.scene.objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active

ob.data.remesh_voxel_size = voxel_mm
ob.data.remesh_voxel_adaptivity = 0.0
bpy.ops.object.voxel_remesh()

def shells(bm):
    bm.verts.ensure_lookup_table()
    seen, groups = set(), []
    for v in bm.verts:
        if v.index in seen:
            continue
        comp, stack = [v], [v]
        seen.add(v.index)
        while stack:
            x = stack.pop()
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in seen:
                    seen.add(y.index); comp.append(y); stack.append(y)
        groups.append(comp)
    return groups

bm = bmesh.new(); bm.from_mesh(ob.data)
groups = sorted(shells(bm), key=len, reverse=True)
dropped = sum(len(g) for g in groups[1:])
if len(groups) > 1:
    bmesh.ops.delete(bm, geom=[v for g in groups[1:] for v in g], context='VERTS')
bm.to_mesh(ob.data); bm.free()
print(f'shells {len(groups)}, dropped {dropped} verts in loose bits')

def non_manifold(o):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bad = sum(1 for e in bm.edges if not e.is_manifold) + sum(1 for v in bm.verts if not v.is_manifold)
    bm.free(); return bad

tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
if target < tris:
    backup = ob.data.copy()
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = target / tris; m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='d')
    if non_manifold(ob):
        print('decimation broke the surface; keeping the remeshed version')
        ob.data = backup
bm = bmesh.new(); bm.from_mesh(ob.data)
bmesh.ops.triangulate(bm, faces=bm.faces)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
# recalc_face_normals can guess inside-out on a closed shell; a negative volume means it did.
if bm.calc_volume(signed=True) < 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    print('normals faced inwards; flipped them')
bm.to_mesh(ob.data); bm.free()

bad = non_manifold(ob)
V = np.array([v.co[:] for v in ob.data.vertices])
print(f'OUT tris {len(ob.data.polygons)} size_mm {(V.max(0) - V.min(0)).round(1)} non_manifold {bad}')
if bad:
    sys.exit(f'{out}: {bad} non-manifold elements')
for o in bpy.context.scene.objects:
    o.select_set(o is ob)
bpy.ops.wm.stl_export(filepath=out, export_selected_objects=True, ascii_format=False, apply_modifiers=True)
