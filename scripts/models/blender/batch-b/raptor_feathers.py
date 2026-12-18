# Feather coat for a normalised raptor (dromaeosaur) Life model, batch B (Utahraptor, Deinonychus).
# A general copy of hero/velociraptor_feathers.py (which is left unchanged) with the material names,
# the animal's size and the colour source as options.
#
# Usage: blender -b --factory-startup -P raptor_feathers.py -- <normalised.glb> <out.glb> <cards> \
#          --body MAT --eye MAT [--wing MAT] [--length M] [--seed N] [--feather-len M]
#   --body MAT     the body-skin material: cards are scattered on it and coloured from its texture
#   --eye MAT      the eye material (finds the back of the eye, so the snout stays bare)
#   --eye-at Y Z   or the back of the eye in Blender coordinates, for sculpts without an eye part
#   --wing MAT     an existing wing/tail feather-card material: its picture is replaced with a
#                  self-made one (CC0, drawn here) and made alpha cut-out
#   --length M     the model length in metres (all distances in the Velociraptor script were tuned
#                  for 1.8 m and are scaled by length / 1.8)
#   --feather-len  body feather length in metres (default 0.042 x scale)
# Self-made parts (CC0): the wing feather picture and the 16 x 16 plumage atlas.
# Input must already be normalised (metres, head towards -Y in Blender = glTF +Z, feet on z = 0).
import bpy, sys, math, mathutils
import numpy as np

a = sys.argv[sys.argv.index('--') + 1:]
src, out, ncards = a[0], a[1], int(a[2])
def opt(name, default=None):
    return a[a.index(name) + 1] if name in a else default
BODY, EYE, WING = opt('--body'), opt('--eye'), opt('--wing')
S = float(opt('--length', 1.8)) / 1.8
FL = float(opt('--feather-len', 0.042 * S))
rng = np.random.default_rng(int(opt('--seed', 7)))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
me = ob.data
mats = [m.name if m else '' for m in me.materials]
body_idx = mats.index(BODY)
eye_idx = mats.index(EYE) if EYE else -1
EYE_AT = [float(a[a.index('--eye-at') + 1]), float(a[a.index('--eye-at') + 2])] if '--eye-at' in a else None
V = np.array([v.co[:] for v in me.vertices])
H = V[:, 2].max()

# ---------- 1. self-made wing/tail feather picture (replaces the source's photo) ----------
def wing_feather(size=512):
    yy, xx = np.mgrid[0:size, 0:size] / (size - 1)          # top-left origin
    p0, p1 = np.array([0.06, 0.03]), np.array([0.97, 0.97])  # quill base -> tip, like the original layout
    d = p1 - p0; Ld = np.linalg.norm(d); d /= Ld; nrm = np.array([-d[1], d[0]])
    rel = np.stack([xx - p0[0], yy - p0[1]], -1)
    t = (rel @ d) / Ld                                       # 0 at base, 1 at tip
    s = rel @ nrm                                            # signed distance from the shaft
    half = 0.16 * np.clip(np.sin(np.pi * np.clip((t - 0.12) / 0.88, 0, 1)) ** 0.6, 0, 1)
    half = half * np.where(s > 0, 1.0, 0.75)                 # vanes a little asymmetric
    barbs = 0.012 * np.sin(t * 160 + s * 40)
    vane = (np.abs(s) < half + barbs) & (t > 0.1) & (t < 1.0)
    quill = (np.abs(s) < 0.006) & (t > 0) & (t < 1.0)
    alpha = (vane | quill).astype(float)
    base = np.array([0.20, 0.15, 0.11])                      # dark brown
    tipc = np.array([0.36, 0.28, 0.20])
    col = base[None, None, :] * (1 - t[..., None]) + tipc[None, None, :] * t[..., None]
    col = col * (0.85 + 0.15 * np.sin(t * 160 + s * 40)[..., None])  # barb texture
    stripe = (np.sin(t * 22) > 0.6)[..., None]               # faint bars, as in many bird feathers
    col = np.where(stripe, col * 0.75, col)
    col = np.where(quill[..., None], np.array([0.75, 0.70, 0.62]), col)
    rgba = np.concatenate([np.clip(col, 0, 1), alpha[..., None]], -1)
    return rgba[::-1]                                        # Blender pixels start bottom-left

def set_pixels(img, rgba):
    h, w = rgba.shape[:2]
    if tuple(img.size) != (w, h): img.scale(w, h)
    img.pixels.foreach_set(rgba.astype(np.float32).ravel())
    img.pack()

def make_mask(mat, tex_node):
    """Alpha cut-out: texture alpha > 0.5 -> BSDF alpha (exported as glTF alphaMode MASK)."""
    nt = mat.node_tree
    bsdf = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    for l in list(bsdf.inputs['Alpha'].links): nt.links.remove(l)
    rnd = nt.nodes.new('ShaderNodeMath'); rnd.operation = 'ROUND'
    nt.links.new(tex_node.outputs['Alpha'], rnd.inputs[0])
    nt.links.new(rnd.outputs[0], bsdf.inputs['Alpha'])
    mat.use_backface_culling = False
    try: mat.surface_render_method = 'DITHERED'
    except Exception: pass

if WING:
    fm = bpy.data.materials[WING]
    ftex = [n for n in fm.node_tree.nodes if n.type == 'TEX_IMAGE'][0]
    set_pixels(ftex.image, wing_feather())
    ftex.image.name = 'wing_feather_cc0'
    make_mask(fm, ftex)

# ---------- 2. sample points on the body skin ----------
me.calc_loop_triangles()
tris = [t for t in me.loop_triangles if t.material_index == body_idx]
if EYE_AT:
    eye_y, eye_z = EYE_AT
else:
    eye_pts = np.array([me.vertices[v].co[:] for p in me.polygons if p.material_index == eye_idx for v in p.vertices])
    eye_y = eye_pts[:, 1].max()                     # back edge of the eye
    eye_z = eye_pts[:, 2].mean()
uvl = me.uv_layers.active.data
bm_ = bpy.data.materials[BODY]
bsdf_ = [n for n in bm_.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
img = bsdf_.inputs['Base Color'].links[0].from_node.image
W, Hh = img.size
tex = np.array(img.pixels[:], dtype=np.float32).reshape(Hh, W, 4)

P = np.array([[me.vertices[i].co[:] for i in t.vertices] for t in tris])          # (n,3,3)
UV = np.array([[uvl[l].uv[:] for l in t.loops] for t in tris])                  # (n,3,2)
N = np.array([[me.vertices[i].normal[:] for i in t.vertices] for t in tris])     # smooth normals
area = 0.5 * np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1)
cent = P.mean(1)
ok = cent[:, 1] > eye_y + 0.004 * S                     # no feathers on the snout or lower jaw tip
ok &= cent[:, 2] > 0.30 * H                         # bare scaly feet and lower legs, as in birds
ok &= ~((cent[:, 1] < eye_y + 0.07 * S) & (cent[:, 2] < eye_z - 0.015 * S))  # corner of the mouth and lower jaw
# hands: forward of the chest and low down
chest_y = np.percentile(V[V[:, 2] > 0.5 * H][:, 1], 20)
ok &= ~((cent[:, 1] < chest_y + 0.06 * S) & (cent[:, 2] < 0.62 * H) & (cent[:, 1] > eye_y))
prob = np.where(ok, area, 0); prob /= prob.sum()
pick = rng.choice(len(tris), size=ncards * 2, p=prob)
r1, r2 = rng.random(len(pick)), rng.random(len(pick))
sq = np.sqrt(r1); b = np.stack([1 - sq, sq * (1 - r2), sq * r2], 1)
pts = np.einsum('ni,nij->nj', b, P[pick]); nor = np.einsum('ni,nij->nj', b, N[pick])
nor /= np.linalg.norm(nor, axis=1, keepdims=True)
uvs = np.einsum('ni,nij->nj', b, UV[pick])
px = np.clip((uvs[:, 0] % 1) * (W - 1), 0, W - 1).astype(int)
py = np.clip((uvs[:, 1] % 1) * (Hh - 1), 0, Hh - 1).astype(int)
cols = tex[py, px, :3]
pink = (cols[:, 0] > cols[:, 1] + 0.12) & (cols[:, 0] > 0.45)   # inside of the mouth
keep = ~pink
pts, nor, cols = pts[keep][:ncards], nor[keep][:ncards], cols[keep][:ncards]
print('cards', len(pts), 'eye_y', round(eye_y, 3), 'H', round(H, 3))

# ---------- 3. feather atlas: 16 x 16 cells, one colour each ----------
K, CELL = 16, 64
ncol = K * K
cent_c = cols[rng.choice(len(cols), ncol, replace=False)]
for _ in range(12):                                 # small k-means
    lab = np.argmin(((cols[:, None, :] - cent_c[None]) ** 2).sum(-1), 1)
    for k in range(ncol):
        m = lab == k
        if m.any(): cent_c[k] = cols[m].mean(0)
lab = np.argmin(((cols[:, None, :] - cent_c[None]) ** 2).sum(-1), 1)
yy, xx = np.mgrid[0:CELL, 0:CELL] / (CELL - 1)
u, v = xx, yy                                       # v: 0 at the feather base, 1 at the tip
half = 0.46 * np.sin(np.pi * np.clip(v * 0.95 + 0.05, 0, 1)) ** 0.7
jag = 0.05 * np.sin(v * 50 + (u > 0.5) * 2.0)
alpha = ((np.abs(u - 0.5) < half + jag) & (v > 0.04) & (v < 0.97)).astype(float)
shade = 0.8 + 0.3 * v                               # lighter towards the tip
rachis = np.abs(u - 0.5) < 0.03
atlas = np.zeros((K * CELL, K * CELL, 4), np.float32)
for k in range(ncol):
    r, c = divmod(k, K)
    cc = np.clip(cent_c[k][None, None, :] * shade[..., None], 0, 1)
    cc = np.where(rachis[..., None], cc * 0.8, cc)
    atlas[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL, :3] = cc
    atlas[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL, 3] = alpha
aimg = bpy.data.images.new('plumage_atlas_cc0', K * CELL, K * CELL, alpha=True)
set_pixels(aimg, atlas)

# ---------- 4. build the cards ----------
back = np.array([0.0, 1.0, -0.45])                  # towards the tail and a little down
legs = np.array([0.0, 0.35, -1.0])
verts, faces, fuv, vn = [], [], [], []
lift = math.radians(16)
for i, (p, n) in enumerate(zip(pts, nor)):
    g = legs if p[2] < 0.55 * H and abs(p[0]) > 0.02 * S and p[1] > chest_y else back
    t = g - np.dot(g, n) * n
    if np.linalg.norm(t) < 0.15: t = np.array([0.0, 1.0, 0.0]) - n[1] * n
    t /= np.linalg.norm(t)
    d = t * math.cos(lift) + n * math.sin(lift)
    side = np.cross(n, t); side /= np.linalg.norm(side)
    L = FL * rng.uniform(0.8, 1.25)
    if p[1] < eye_y + 0.12 * S: L *= 0.55                  # short feathers on the head
    w = 0.42 * L
    base = p + n * 0.0015 * S - d * 0.15 * L
    q = [base - side * w / 2, base + side * w / 2, base + side * w / 2 + d * L, base - side * w / 2 + d * L]
    k0 = len(verts); verts += [tuple(x) for x in q]
    faces.append((k0, k0 + 1, k0 + 2, k0 + 3))
    r, c = divmod(int(lab[i]), K)
    u0, u1 = c / K + 0.5 / (K * CELL), (c + 1) / K - 0.5 / (K * CELL)
    # numpy row r of the atlas is pixel row r from the bottom in Blender, so v runs r/K -> (r+1)/K
    v0, v1 = r / K + 0.5 / (K * CELL), (r + 1) / K - 0.5 / (K * CELL)
    fuv += [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    vn += [tuple(n)] * 4
cm = bpy.data.meshes.new('plumage')
cm.from_pydata(verts, [], faces)
uvc = cm.uv_layers.new(name='UVMap')
for li, l in enumerate(cm.loops): uvc.data[li].uv = fuv[l.vertex_index]
cm.normals_split_custom_set_from_vertices(vn)
for p in cm.polygons: p.use_smooth = True
pm = bpy.data.materials.new('Plumage'); pm.use_nodes = True
nt = pm.node_tree; bsdf = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
bsdf.inputs['Roughness'].default_value = 0.85
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = aimg
nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
make_mask(pm, tn)
cm.materials.append(pm)
co = bpy.data.objects.new('plumage', cm); bpy.context.scene.collection.objects.link(co)

bpy.ops.object.select_all(action='DESELECT')
ob.select_set(True); co.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
print('TRIS', sum(len(p.vertices) - 2 for p in ob.data.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_image_format='AUTO')
