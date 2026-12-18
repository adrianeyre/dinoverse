# Straightens a tail that curls sideways and upwards (for example Euoplocephalus, whose source holds
# its club high and to one side), so the tail runs straight back from the hips.
# Usage: blender -b --factory-startup -P straighten_tail.py -- <in.glb> <out.glb> <startZ> <lengthM>
#        [--radius R] [--step H] [--droop DEG] [--rigid-from S] [--smooth N]
# Works in the normalised frame (glTF +Z forward = Blender -Y, metres, one mesh). It walks the tail's
# centre line backwards from glTF z = startZ (where the tail is still straight), one slab of
# vertices at a time, then moves every tail vertex so that centre line becomes a straight line
# continuing the tail's direction at startZ (tilted down by --droop degrees). Each vertex keeps its
# offset from the centre line, turned with the line, so the tail's shape and club are kept. The
# --rigid-from moves everything past arc length S (metres along the tail) as one rigid piece, so a
# wide tail club keeps its shape; --smooth averages the centre line's directions over N points. The
# model is then re-fitted to lengthM along z, centred and put back on the ground.
import bpy, sys, math, mathutils
import numpy as np

a = sys.argv[sys.argv.index('--') + 1:]
src, out, z0, L = a[0], a[1], float(a[2]), float(a[3])
opts = {a[i].lstrip('-'): a[i + 1] for i in range(4, len(a) - 1, 2)}
R = float(opts.get('radius', 0.6))
H = float(opts.get('step', 0.05))
droop = math.radians(float(opts.get('droop', 0)))
rigid = float(opts.get('rigid-from', 1e9))
smooth = int(opts.get('smooth', 1))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
ob.data.transform(ob.matrix_world); ob.matrix_world = mathutils.Matrix.Identity(4)
# Work in glTF axes: x, y (up), z (forward).
B = np.array([v.co[:] for v in ob.data.vertices])
V = np.stack([B[:, 0], B[:, 2], -B[:, 1]], 1)

# Start point: centroid of the slab at z0; start direction from the slab just behind it.
def slab(p, d, r):
    t = (V - p) @ d
    off = V - p - np.outer(t, d)
    return (np.abs(t) < H) & (np.linalg.norm(off, axis=1) < r)

m0 = np.abs(V[:, 2] - z0) < H
p = V[m0].mean(0)
m1 = np.abs(V[:, 2] - (z0 - 0.3)) < H
d = V[m1].mean(0) - p; d /= np.linalg.norm(d)
pts, dirs = [p.copy()], [d.copy()]
for _ in range(2000):
    q = p + d * H * 2
    sel = slab(q, d, R)
    if sel.sum() < 6:
        break
    c = V[sel].mean(0)
    nd = c - p
    if np.linalg.norm(nd) < 1e-6:
        break
    nd /= np.linalg.norm(nd)
    d = 0.6 * d + 0.4 * nd; d /= np.linalg.norm(d)
    p = c
    pts.append(p.copy()); dirs.append(d.copy())
pts, dirs = np.array(pts), np.array(dirs)
seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
s = np.concatenate([[0], np.cumsum(seg)])
if smooth > 1:
    k = np.ones(smooth) / smooth
    pad = np.concatenate([np.repeat(dirs[:1], smooth, 0), dirs, np.repeat(dirs[-1:], smooth, 0)])
    dirs = np.stack([np.convolve(pad[:, i], k, 'same') for i in range(3)], 1)[smooth:-smooth]
    dirs /= np.linalg.norm(dirs, axis=1)[:, None]
jr = int(np.searchsorted(s, rigid)) if rigid < s[-1] else len(s)
print('TAIL centre line', len(pts), 'points, length', round(float(s[-1]), 3), 'tip', pts[-1].round(3))

# Target straight line: the start direction, levelled sideways and tilted down by droop.
d0 = dirs[0].copy(); d0[0] = 0; d0 /= np.linalg.norm(d0)
ang = math.atan2(d0[1], -d0[2]) - droop
tgt = np.array([0.0, math.sin(ang), -math.cos(ang)])


def rot(u, v):
    # Smallest rotation turning unit vector u onto v.
    c = float(u @ v); k = np.cross(u, v); sn = np.linalg.norm(k)
    if sn < 1e-9:
        return np.eye(3)
    k /= sn
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    th = math.atan2(sn, c)
    return np.eye(3) + math.sin(th) * K + (1 - math.cos(th)) * K @ K


Rs = [rot(dd, tgt) for dd in dirs]
# Tail vertices: behind the start plane, and nearest to the centre line.
behind = (V - pts[0]) @ dirs[0] > 0
idx = np.where(behind)[0]
newV = V.copy()
for i in idx:
    v = V[i]
    dist = np.linalg.norm(pts - v, axis=1)
    j = int(dist.argmin())
    if dist[j] > R * 1.6 and j < jr:
        continue
    if j >= jr:
        j = jr
        t = float((v - pts[j]) @ dirs[j])
        newV[i] = pts[0] + tgt * s[j] + Rs[j] @ (v - pts[j])
        continue
    t = float((v - pts[j]) @ dirs[j])
    off = v - pts[j] - t * dirs[j]
    newV[i] = pts[0] + tgt * (s[j] + t) + Rs[j] @ off

mn, mx = newV.min(0), newV.max(0)
sc = L / (mx[2] - mn[2])
c = (mn + mx) / 2
newV = (newV - [c[0], mn[1], c[2]]) * sc
for v, n in zip(ob.data.vertices, newV):
    v.co = (n[0], -n[2], n[1])
ob.data.update()
print('NORM bounds', newV.min(0).round(3), newV.max(0).round(3), 'scale', round(sc, 4))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                          export_animations=False, export_image_format='AUTO')
