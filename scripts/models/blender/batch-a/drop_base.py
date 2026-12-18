# Removes a display base (a slab or plinth the animal stands on) from a normalised Life model.
# Usage: blender -b --factory-startup -P drop_base.py -- <in.glb> <out.glb> <cutY> [--trim Y] [--list]
#   Splits the mesh into loose parts. Parts that lie entirely below cutY (metres, glTF up) are
#   deleted. With --trim, faces of the remaining parts that lie wholly below Y are deleted too
#   (for feet fused to the base). Then the lowest point is put back on y = 0 and the origin
#   under the centre. --list only prints the parts.
#   --keep-hue H0,H1,SMIN,R: in the deleted base parts, keep faces whose base-colour texture
#   (sampled at the face centre) has hue H0..H1 degrees and saturation >= SMIN, and that lie
#   within R metres (horizontally) of a kept part's lowest points: the toes sculpted into the
#   plinth surface. --min-toe N then drops loose specks under cutY with fewer than N
#   vertices; --fill-holes N closes holes with up to N edges. --hue-stats prints a hue histogram of base faces near the feet instead.
# Written for Baryonyx (batch A), whose CC0 scan stands on a rock plinth.
import bpy, bmesh, sys
import numpy as np

a = sys.argv[sys.argv.index('--') + 1:]
src, out, cut = a[0], a[1], float(a[2])
only_list = '--list' in a
keephue = [float(v) for v in a[a.index('--keep-hue') + 1].split(',')] if '--keep-hue' in a else None
hue_stats = '--hue-stats' in a
trim = float(a[a.index('--trim') + 1]) if '--trim' in a else -1e9

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.data.transform(ob.matrix_world)
ob.matrix_world.identity()

bm = bmesh.new()
bm.from_mesh(ob.data)
bm.verts.ensure_lookup_table()
# Loose parts by flood fill over edges.
seen = set()
parts = []
for v in bm.verts:
    if v.index in seen:
        continue
    stack, comp = [v], []
    seen.add(v.index)
    while stack:
        x = stack.pop()
        comp.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y.index not in seen:
                seen.add(y.index)
                stack.append(y)
    parts.append(comp)
# Blender Z is glTF y (up).
rows = []
for comp in parts:
    co = np.array([v.co[:] for v in comp])
    rows.append((len(comp), co.min(0), co.max(0)))
for n, mn, mx in sorted(rows, key=lambda r: -r[0])[:25 if only_list else 0]:
    print('PART', n, 'verts  minZ(up) %.3f maxZ %.3f  x %.2f..%.2f  y %.2f..%.2f' % (mn[2], mx[2], mn[0], mx[0], mn[1], mx[1]))
if only_list:
    sys.exit(0)

kill_v = set()
for comp in parts:
    co = np.array([v.co[:] for v in comp])
    if co[:, 2].max() < cut:
        kill_v.update(v.index for v in comp)
low = sorted((r[1][2], r[0]) for r in rows if r[2][2] >= cut)[:8]
print('LOWEST kept parts (minUp, verts):', [(round(float(m), 3), n) for m, n in low])
faces = [f for f in bm.faces if all(v.index in kill_v or v.co.z < trim for v in f.verts)]
if keephue or hue_stats:
    import colorsys
    img = None
    for m in ob.data.materials:
        for n in (m.node_tree.nodes if m and m.use_nodes else []):
            if n.type == 'TEX_IMAGE' and n.image and img is None:
                img = n.image
    W, H = img.size
    px = np.array(img.pixels[:]).reshape(H, W, img.channels)
    uv = bm.loops.layers.uv.active
    # Feet: lowest 5 cm of every kept part (horizontal positions, Blender x/y).
    feet = []
    for r_, comp in zip(rows, parts):
        if r_[2][2] >= cut:
            co = np.array([v.co[:] for v in comp])
            feet.append(co[co[:, 2] < r_[1][2] + 0.05][:, :2])
    feet = np.concatenate(feet)
    R = keephue[3] if keephue else 0.5
    hist = np.zeros(36, int)
    keep_faces = set()
    for f in faces:
        c = f.calc_center_median()
        if np.min(np.hypot(feet[:, 0] - c.x, feet[:, 1] - c.y)) > R:
            continue
        u = sum((l[uv].uv for l in f.loops), __import__('mathutils').Vector((0, 0))) / len(f.loops)
        x = int((u.x % 1) * (W - 1)); y = int((u.y % 1) * (H - 1))
        rr, gg, bb = px[y, x, :3]
        h, sat, val = colorsys.rgb_to_hsv(rr, gg, bb)
        hist[int(h * 36) % 36] += 1
        if keephue and keephue[0] <= h * 360 <= keephue[1] and sat >= keephue[2]:
            keep_faces.add(f.index)
    print('HUE histogram (10-degree bins, faces near feet):', hist.tolist())
    faces = [f for f in faces if f.index not in keep_faces]
    print('kept toe faces', len(keep_faces))
bmesh.ops.delete(bm, geom=faces, context='FACES')
loose = [v for v in bm.verts if not v.link_faces]
bmesh.ops.delete(bm, geom=loose, context='VERTS')
if '--min-toe' in a:
    # Drop leftover specks of plinth: loose pieces under cutY with fewer than N vertices.
    mint = int(a[a.index('--min-toe') + 1])
    bm.verts.ensure_lookup_table(); bm.verts.index_update()
    seen = set(); kill = []
    for v in bm.verts:
        if v.index in seen:
            continue
        comp = [v]; stack = [v]; seen.add(v.index)
        while stack:
            x = stack.pop()
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in seen:
                    seen.add(y.index); comp.append(y); stack.append(y)
        if len(comp) < mint and max(q.co.z for q in comp) < cut:
            kill += comp
    print('removed speck verts', len(kill))
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
if '--fill-holes' in a:
    # Close small holes left in the toes; new corners copy the UV of an existing corner.
    nmax = int(a[a.index('--fill-holes') + 1])
    uvl = bm.loops.layers.uv.active
    before = set(bm.faces)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=nmax)
    new = set(f for f in bm.faces if f not in before)
    for f in new:
        for l in f.loops:
            other = [x for x in l.vert.link_loops if x.face not in new]
            if other:
                l[uvl].uv = other[0][uvl].uv
    print('filled holes', len(new))
bm.to_mesh(ob.data)
bm.free()

co = np.array([v.co[:] for v in ob.data.vertices])
mn, mx = co.min(0), co.max(0)
shift = (-(mn[0] + mx[0]) / 2, -(mn[1] + mx[1]) / 2, -mn[2])
ob.data.transform(__import__('mathutils').Matrix.Translation(shift))
co = np.array([v.co[:] for v in ob.data.vertices])
print('BOUNDS after (Blender axes)', co.min(0).round(3).tolist(), co.max(0).round(3).tolist())
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False)
