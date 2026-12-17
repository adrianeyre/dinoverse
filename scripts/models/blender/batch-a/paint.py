# Paints a plain (untextured) normalised sculpt with self-made vertex colours, ready for
# hero-dpp/bake_colours.py: a darker back and paler belly (countershading), soft cross bands on
# the back and flanks, gentle mottling, and ivory for small loose parts (teeth and claws).
# Colours are an artistic guess (Honesty label: colour unknown).
# Usage: blender -b --factory-startup -P paint.py -- <in.glb> <out.glb> <back #hex> <belly #hex>
#          <band #hex> [--bands N] [--ivory-max VERTS] [--eye Z,Y,R]
#   --bands N        number of dark bands from nose to tail tip (default 14, 0 = none)
#   --ivory-max V    loose parts with fewer than V vertices are painted ivory (default 400)
#   --eye z,y,r      paint a dark eye disc (glTF metres, seen side-on) on both sides; may repeat
# Written for batch A (Suchomimus, Tarbosaurus).
import bpy, bmesh, sys, math
import numpy as np

a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
back, belly, band = hexc(a[2]), hexc(a[3]), hexc(a[4])
def opt(name, default):
    return a[a.index(name) + 1] if name in a else default
nbands = int(opt('--bands', 14))
ivory_max = int(opt('--ivory-max', 400))
eyes = [[float(v) for v in a[i + 1].split(',')] for i, x in enumerate(a) if x == '--eye']
ivory = np.array([0.93, 0.89, 0.78])
eye_col = np.array([0.08, 0.06, 0.04])

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
me = ob.data
me.transform(ob.matrix_world)
ob.matrix_world.identity()
# Weld split vertices first (sculpts are often exported as unwelded triangle chunks).
bmw = bmesh.new(); bmw.from_mesh(me); nv = len(bmw.verts)
bmesh.ops.remove_doubles(bmw, verts=bmw.verts, dist=0.0005)
print('welded', nv, '->', len(bmw.verts))
bmw.to_mesh(me); bmw.free(); me.update()
# glTF coordinates of each vertex: x = Bx, y = Bz (up), z = -By (forward).
B = np.array([v.co[:] for v in me.vertices])
X, Y, Z = B[:, 0], B[:, 2], -B[:, 1]
N = np.array([v.normal[:] for v in me.vertices])
NY = N[:, 2]

# Height within each 4 cm slice along z (0 = lowest point of that slice, 1 = top).
zmin, zmax = Z.min(), Z.max()
nb = max(10, int((zmax - zmin) / 0.04))
idx = np.clip(((Z - zmin) / (zmax - zmin) * nb).astype(int), 0, nb - 1)
lo = np.full(nb, np.inf); hi = np.full(nb, -np.inf)
np.minimum.at(lo, idx, Y); np.maximum.at(hi, idx, Y)
# Ignore legs: use the 'body' slice bottom as the 10th-percentile-ish by limiting to y above knee.
t = (Y - lo[idx]) / np.maximum(hi[idx] - lo[idx], 1e-6)
d = np.clip(1.3 * (0.6 * t + 0.4 * (NY * 0.5 + 0.5)) - 0.25, 0, 1)
d = d * d * (3 - 2 * d)  # smoothstep
col = belly[None] * (1 - d[:, None]) + back[None] * d[:, None]

# Bands across the back and flanks (fade out on the belly and the lower legs).
if nbands:
    u = (Z - zmin) / (zmax - zmin)
    s = 0.5 + 0.5 * np.sin(u * nbands * 2 * math.pi + 0.7 * np.sin(u * 37))
    s = np.clip((s - 0.55) / 0.45, 0, 1) * np.clip((d - 0.45) / 0.35, 0, 1)
    col = col * (1 - 0.75 * s[:, None]) + band[None] * (0.75 * s[:, None])

# Mottling: cheap hashed value noise on a 6 cm lattice.
def vnoise(x, y, z, cell):
    q = np.floor(np.stack([x, y, z], 1) / cell).astype(np.int64)
    h = (q[:, 0] * 73856093) ^ (q[:, 1] * 19349663) ^ (q[:, 2] * 83492791)
    return (h % 1000) / 1000.0
m = 0.5 * vnoise(X, Y, Z, 0.06) + 0.5 * vnoise(X + 0.03, Y + 0.03, Z + 0.03, 0.11)
col = col * (0.88 + 0.24 * m[:, None])

# Ivory teeth and claws: small loose parts.
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
seen = np.zeros(len(bm.verts), bool)
painted = 0
for v in bm.verts:
    if seen[v.index]:
        continue
    stack, comp = [v], [v.index]; seen[v.index] = True
    while stack:
        x = stack.pop()
        for e in x.link_edges:
            y = e.other_vert(x)
            if not seen[y.index]:
                seen[y.index] = True; comp.append(y.index); stack.append(y)
    if len(comp) < ivory_max:
        col[comp] = ivory; painted += len(comp)
bm.free()
print('ivory verts', painted)
for ez, ey, er in eyes:
    # The outermost surface on each side within er of (z, y), seen side-on.
    near = np.sqrt((Z - ez) ** 2 + (Y - ey) ** 2) < er
    for sgn in (1, -1):
        sel = near & (sgn * X > 0)
        if sel.any():
            xm = (sgn * X[sel]).max()
            col[sel & (sgn * X > xm - 0.03)] = eye_col

col = np.clip(col, 0, 1) ** 2.2  # sRGB picks -> linear vertex colours
attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
rgba = np.concatenate([col, np.ones((len(col), 1))], 1).astype(np.float32)
attr.data.foreach_set('color', rgba.ravel())
# Show the colours in the exported material too (bake_colours reads the attribute directly).
mat = bpy.data.materials.new('painted'); mat.use_nodes = True
nt = mat.node_tree
vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
nt.links.new(vc.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
me.materials.clear(); me.materials.append(mat)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False, export_vertex_color='ACTIVE')
print('PAINTED', out, len(col), 'verts')
