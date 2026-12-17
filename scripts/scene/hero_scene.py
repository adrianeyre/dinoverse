# Renders the Dinoverse hero scene: a sunny prehistoric valley with a lake, a gently smoking
# volcano, conifer forest, ferns and some of the site's own Creatures (DESIGN.md, Imagery).
#
# Everything is built here, from code: the terrain, the volcano, the plants and the sky. The only
# files it reads are already in the repository: the Creature models (public/models, credited in
# src/data/credits.json) and ambientCG's CC0 rock textures (public/images/volcano).
# Nothing is downloaded.
#
# Usage (see scripts/make-hero-scene.ts, which also writes the web sizes):
#   blender -b --factory-startup -P scripts/scene/hero_scene.py -- <out.png> \
#     [--shot wide|tall] [--width 3840] [--samples 256] [--seed 7]
import bpy
import math
import os
import random
import sys

import numpy as np
from mathutils import Euler, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'hero.png')


def arg(name, default):
    return type(default)(argv[argv.index(name) + 1]) if name in argv else default


SHOT = arg('--shot', 'wide')
WIDTH = arg('--width', 3840)
SAMPLES = arg('--samples', 256)
SEED = arg('--seed', 7)
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PUBLIC = os.path.join(REPO, 'public')

random.seed(SEED)
rng = np.random.default_rng(SEED)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------------------------------------
# Noise (numpy, so the terrain and the plant placement agree exactly)
# ---------------------------------------------------------------------------------------------


def _hash(ix, iy, seed):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 982451653)
    h &= 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFF) / float(0xFFFFFF)


def vnoise(x, y, seed=0):
    x = np.asarray(x, dtype=np.float64)
    y = np.asarray(y, dtype=np.float64)
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = x - ix, y - iy
    ux, uy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = _hash(ix, iy, seed)
    b = _hash(ix + 1, iy, seed)
    c = _hash(ix, iy + 1, seed)
    d = _hash(ix + 1, iy + 1, seed)
    return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1


def fbm(x, y, octaves=5, seed=0, lacunarity=2.0, gain=0.5):
    total, amp, freq, norm = 0.0, 1.0, 1.0, 0.0
    for o in range(octaves):
        total = total + amp * vnoise(x * freq, y * freq, seed + o * 17)
        norm += amp
        amp *= gain
        freq *= lacunarity
    return total / norm


def ridged(x, y, octaves=5, seed=0):
    return 1 - np.abs(fbm(x, y, octaves, seed))


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------------------------------------
# The land. Camera at the origin looking along +Y; metres.
# ---------------------------------------------------------------------------------------------

LAKE = dict(cx=40.0, cy=205.0, rx=220.0, ry=78.0)
KNOLL = 22.0
VOLCANO = dict(cx=1500.0, cy=6000.0, height=1500.0, radius=3100.0, crater=120.0)
WATER_LEVEL = 0.0
PLUME_DENSITY = 0.07


def lake_mask(x, y):
    """1 in the middle of the lake, 0 on dry land, with a wobbly shore."""
    dx = (x - LAKE['cx']) / LAKE['rx']
    dy = (y - LAKE['cy']) / LAKE['ry']
    r = np.sqrt(dx * dx + dy * dy) + fbm(x / 90, y / 90, 3, 5) * 0.18
    return 1 - smoothstep(0.75, 1.05, r)


def volcano_height(x, y):
    dx, dy = x - VOLCANO['cx'], y - VOLCANO['cy']
    r = np.sqrt(dx * dx + dy * dy)
    theta = np.arctan2(dy, dx)
    rn = np.clip(r / VOLCANO['radius'], 0, 1)
    # A concave stratovolcano profile with a broad apron.
    profile = (1 - rn) ** 2.1 * 0.82 + (1 - smoothstep(0, 0.22, rn)) * 0.18
    # Gullies running down the flanks, strongest mid-slope.
    gullies = (np.sin(theta * 31 + fbm(x / 300, y / 300, 3, 11) * 6) * 0.5 + 0.5) ** 3
    profile *= 1 - gullies * 0.16 * smoothstep(0.08, 0.5, rn) * (1 - smoothstep(0.6, 1, rn))
    h = VOLCANO['height'] * profile
    # The crater: a bowl at the summit.
    crater = 1 - smoothstep(VOLCANO['crater'] * 0.6, VOLCANO['crater'] * 1.25, r)
    h -= crater * 70
    h += ridged(x / 220, y / 220, 5, 23) * 70 * smoothstep(0.02, 0.4, rn) * (1 - rn)
    return h


def height(x, y):
    x = np.asarray(x, dtype=np.float64)
    y = np.asarray(y, dtype=np.float64)
    d = np.maximum(y, 0)
    # Gently rolling valley floor, a little above the water.
    h = 1.4 + fbm(x / 70, y / 70, 4, 1) * 1.6 + fbm(x / 18, y / 18, 3, 2) * 0.35
    # Hills that grow with distance, and valley sides that rise away from the middle.
    h += (fbm(x / 650, y / 650, 5, 3) * 0.5 + 0.5) * 140 * smoothstep(250, 2200, d)
    side = np.abs(x - 120) / (d * 0.55 + 260)
    h += side ** 2.2 * 120 * smoothstep(180, 1600, d)
    # A far ridge line behind the volcano.
    h += ridged(x / 1500, y / 1500, 5, 7) ** 2 * 900 * smoothstep(5200, 8500, d)
    # The volcano.
    h = np.maximum(h, volcano_height(x, y) + h * 0.35)
    # The lake basin.
    h -= lake_mask(x, y) * (h + 5.5)
    # The fern-covered knoll the camera stands on, falling away to the lake below.
    near = np.sqrt((x * 0.8) ** 2 + (y + 12) ** 2)
    h += (1 - smoothstep(8, 120, near)) ** 1.4 * KNOLL
    return h


def make_terrain():
    nu, nv = 900, 1100
    u = np.linspace(-1, 1, nu)
    v = np.linspace(0, 1, nv)
    U, V = np.meshgrid(u, v)
    Y = -20 + 9800 * V ** 2.35
    X = U * (90 + Y * 1.25)
    Z = height(X, Y)
    verts = np.stack([X, Y, Z], -1).reshape(-1, 3)
    idx = np.arange(nu * nv).reshape(nv, nu)
    quads = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    mesh = bpy.data.meshes.new('terrain')
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set('co', verts.ravel())
    mesh.loops.add(quads.size)
    mesh.loops.foreach_set('vertex_index', quads.ravel())
    mesh.polygons.add(len(quads))
    mesh.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4))
    mesh.polygons.foreach_set('loop_total', np.full(len(quads), 4))
    mesh.update()
    mesh.validate()
    mesh.polygons.foreach_set('use_smooth', np.ones(len(quads), dtype=bool))
    # Per-vertex masks the ground material reads: volcanic rock, the wet shore.
    dx, dy = X - VOLCANO['cx'], Y - VOLCANO['cy']
    volc = 1 - smoothstep(0.25, 0.75, np.sqrt(dx * dx + dy * dy) / VOLCANO['radius'])
    shore = smoothstep(0.0, 0.25, lake_mask(X, Y) + (1 - smoothstep(0.1, 0.7, Z)) * 0.3)
    for name, values in (('volcanic', volc), ('shore', shore)):
        attr = mesh.attributes.new(name, 'FLOAT', 'POINT')
        attr.data.foreach_set('value', values.ravel().astype(np.float32))
    obj = bpy.data.objects.new('terrain', mesh)
    scene.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------------------------
# Materials
# ---------------------------------------------------------------------------------------------


def principled(mat):
    mat.use_nodes = True
    return mat.node_tree.nodes['Principled BSDF']


def set_in(node, name, value):
    if name in node.inputs:
        node.inputs[name].default_value = value


def image(path):
    return bpy.data.images.load(os.path.join(PUBLIC, path), check_existing=True)


def ground_material():
    mat = bpy.data.materials.new('ground')
    bsdf = principled(mat)
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    coord = N.new('ShaderNodeTexCoord')
    geo = N.new('ShaderNodeNewGeometry')
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(geo.outputs['Normal'], sep.inputs[0])

    def noise(scale, detail=6.0):
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        L.new(coord.outputs['Object'], n.inputs['Vector'])
        return n

    def ramp(inp, stops):
        r = N.new('ShaderNodeValToRGB')
        cr = r.color_ramp
        cr.elements[0].position, cr.elements[0].color = stops[0]
        cr.elements[1].position, cr.elements[1].color = stops[-1]
        for pos, col in stops[1:-1]:
            e = cr.elements.new(pos)
            e.color = col
        L.new(inp, r.inputs['Fac'])
        return r

    # Living ground: moss and fern-litter greens with patches of earth.
    big, small = noise(0.012), noise(0.15)
    mixn = N.new('ShaderNodeMix')
    mixn.data_type = 'FLOAT'
    mixn.inputs['Factor'].default_value = 0.35
    L.new(big.outputs['Fac'], mixn.inputs['A'])
    L.new(small.outputs['Fac'], mixn.inputs['B'])
    green = ramp(mixn.outputs['Result'], [
        (0.30, (0.022, 0.05, 0.012, 1)),
        (0.45, (0.045, 0.09, 0.02, 1)),
        (0.6, (0.09, 0.12, 0.035, 1)),
        (0.78, (0.13, 0.1, 0.06, 1)),
    ])
    # Rock on steep slopes; volcanic basalt and ash on the mountain.
    basalt_tex = N.new('ShaderNodeTexImage')
    basalt_tex.image = image('images/volcano/basalt-color-2k.webp')
    basalt_tex.projection = 'BOX'
    basalt_tex.projection_blend = 0.3
    scale = N.new('ShaderNodeMapping')
    scale.inputs['Scale'].default_value = (1 / 60, 1 / 60, 1 / 60)
    L.new(coord.outputs['Object'], scale.inputs['Vector'])
    L.new(scale.outputs['Vector'], basalt_tex.inputs['Vector'])
    ash_tex = N.new('ShaderNodeTexImage')
    ash_tex.image = image('images/volcano/red-color-2k.webp')
    ash_tex.projection = 'BOX'
    ash_tex.projection_blend = 0.3
    scale2 = N.new('ShaderNodeMapping')
    scale2.inputs['Scale'].default_value = (1 / 140, 1 / 140, 1 / 140)
    L.new(coord.outputs['Object'], scale2.inputs['Vector'])
    L.new(scale2.outputs['Vector'], ash_tex.inputs['Vector'])

    slope = ramp(sep.outputs['Z'], [(0.62, (1, 1, 1, 1)), (0.82, (0, 0, 0, 1))])
    rock = N.new('ShaderNodeMix')
    rock.data_type = 'RGBA'
    L.new(slope.outputs['Color'], rock.inputs['Factor'])
    L.new(green.outputs['Color'], rock.inputs['A'])
    rockcol = N.new('ShaderNodeMix')
    rockcol.data_type = 'RGBA'
    rockcol.inputs['Factor'].default_value = 0.55
    L.new(basalt_tex.outputs['Color'], rockcol.inputs['A'])
    rockcol.inputs['B'].default_value = (0.2, 0.18, 0.16, 1)
    L.new(rockcol.outputs['Result'], rock.inputs['B'])

    volc_attr = N.new('ShaderNodeAttribute')
    volc_attr.attribute_name = 'volcanic'
    # Green climbs the lower flanks; bare rock and ash above, broken up by noise.
    vn = noise(0.004, 4)
    vadd = N.new('ShaderNodeMath')
    vadd.operation = 'ADD'
    L.new(volc_attr.outputs['Fac'], vadd.inputs[0])
    vsub = N.new('ShaderNodeMath')
    vsub.operation = 'SUBTRACT'
    L.new(vn.outputs['Fac'], vsub.inputs[0])
    vsub.inputs[1].default_value = 0.5
    L.new(vsub.outputs[0], vadd.inputs[1])
    vfac = ramp(vadd.outputs[0], [(0.35, (0, 0, 0, 1)), (0.6, (1, 1, 1, 1))])
    volcanic_col = N.new('ShaderNodeMix')
    volcanic_col.data_type = 'RGBA'
    L.new(slope.outputs['Color'], volcanic_col.inputs['Factor'])
    darken = N.new('ShaderNodeMix')
    darken.data_type = 'RGBA'
    darken.blend_type = 'MULTIPLY'
    darken.inputs['Factor'].default_value = 1.0
    L.new(ash_tex.outputs['Color'], darken.inputs['A'])
    darken.inputs['B'].default_value = (0.4, 0.38, 0.38, 1)
    L.new(darken.outputs['Result'], volcanic_col.inputs['A'])
    L.new(basalt_tex.outputs['Color'], volcanic_col.inputs['B'])
    final = N.new('ShaderNodeMix')
    final.data_type = 'RGBA'
    L.new(vfac.outputs['Color'], final.inputs['Factor'])
    L.new(rock.outputs['Result'], final.inputs['A'])
    L.new(volcanic_col.outputs['Result'], final.inputs['B'])

    # Darker, wetter mud at the water's edge.
    shore = N.new('ShaderNodeAttribute')
    shore.attribute_name = 'shore'
    wet = N.new('ShaderNodeMix')
    wet.data_type = 'RGBA'
    L.new(shore.outputs['Fac'], wet.inputs['Factor'])
    L.new(final.outputs['Result'], wet.inputs['A'])
    wet.inputs['B'].default_value = (0.07, 0.06, 0.04, 1)
    L.new(wet.outputs['Result'], bsdf.inputs['Base Color'])
    set_in(bsdf, 'Roughness', 0.92)

    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.35
    L.new(noise(0.9, 8).outputs['Fac'], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def foliage_material(name, base, variation=0.25, translucency=0.25):
    mat = bpy.data.materials.new(name)
    bsdf = principled(mat)
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    info = N.new('ShaderNodeObjectInfo')
    hsv = N.new('ShaderNodeHueSaturation')
    hsv.inputs['Color'].default_value = (*base, 1)
    # Each plant a slightly different green.
    m1 = N.new('ShaderNodeMath')
    m1.operation = 'MULTIPLY_ADD'
    m1.inputs[1].default_value = variation
    m1.inputs[2].default_value = 1 - variation / 2
    L.new(info.outputs['Random'], m1.inputs[0])
    L.new(m1.outputs[0], hsv.inputs['Value'])
    m2 = N.new('ShaderNodeMath')
    m2.operation = 'MULTIPLY_ADD'
    m2.inputs[1].default_value = 0.06
    m2.inputs[2].default_value = 0.47
    L.new(info.outputs['Random'], m2.inputs[0])
    L.new(m2.outputs[0], hsv.inputs['Hue'])
    L.new(hsv.outputs['Color'], bsdf.inputs['Base Color'])
    set_in(bsdf, 'Roughness', 0.6)
    set_in(bsdf, 'Subsurface Weight', translucency * 0.4)
    set_in(bsdf, 'Transmission Weight', translucency * 0.35)
    set_in(bsdf, 'Specular IOR Level', 0.35)
    # Needle tufts: small cells of light and shade, so a crown reads as foliage, not a blob.
    coords = N.new('ShaderNodeTexCoord')
    cells = N.new('ShaderNodeTexVoronoi')
    cells.inputs['Scale'].default_value = 3.5
    L.new(coords.outputs['Object'], cells.inputs['Vector'])
    fine = N.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = 18
    fine.inputs['Detail'].default_value = 6
    L.new(coords.outputs['Object'], fine.inputs['Vector'])
    both = N.new('ShaderNodeMath')
    both.operation = 'ADD'
    L.new(cells.outputs['Distance'], both.inputs[0])
    L.new(fine.outputs['Fac'], both.inputs[1])
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.9
    L.new(both.outputs[0], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    # Darker deep inside each tuft (a cheap stand-in for self-shadowing).
    shade = N.new('ShaderNodeMix')
    shade.data_type = 'RGBA'
    shade.blend_type = 'MULTIPLY'
    L.new(cells.outputs['Distance'], shade.inputs['Factor'])
    L.new(hsv.outputs['Color'], shade.inputs['A'])
    shade.inputs['B'].default_value = (0.45, 0.5, 0.4, 1)
    L.new(shade.outputs['Result'], bsdf.inputs['Base Color'])
    return mat


def plain_material(name, colour, roughness=0.8):
    mat = bpy.data.materials.new(name)
    bsdf = principled(mat)
    bsdf.inputs['Base Color'].default_value = (*colour, 1)
    set_in(bsdf, 'Roughness', roughness)
    return mat


def water_material():
    mat = bpy.data.materials.new('water')
    bsdf = principled(mat)
    N, L = mat.node_tree.nodes, mat.node_tree.links
    bsdf.inputs['Base Color'].default_value = (0.02, 0.07, 0.07, 1)
    set_in(bsdf, 'Roughness', 0.04)
    set_in(bsdf, 'IOR', 1.33)
    set_in(bsdf, 'Specular IOR Level', 0.6)
    waves = N.new('ShaderNodeTexWave')
    waves.inputs['Scale'].default_value = 0.6
    waves.inputs['Distortion'].default_value = 6
    waves.inputs['Detail'].default_value = 4
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.04
    L.new(waves.outputs['Fac'], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


# ---------------------------------------------------------------------------------------------
# Plants, built from code
# ---------------------------------------------------------------------------------------------


def mesh_object(name, verts, faces, material=None, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    mesh.update()
    if smooth:
        mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons), dtype=bool))
    if material:
        mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    return obj


def frond(length, arch, droop, pinnae, width, twist=0.0, stiff=0.0):
    """One fern frond: an arching rachis with paired leaflets, as (verts, faces)."""
    verts, faces = [], []
    steps = pinnae

    def rachis(t):
        horiz = length * t
        up = length * (arch * t - (arch + droop) * t * t) * (1 - stiff) + length * stiff * 0.6 * t
        return np.array([horiz, 0.0, up])

    for i in range(1, steps):
        t = i / steps
        p = rachis(t)
        tangent = rachis(min(t + 0.01, 1)) - rachis(max(t - 0.01, 0))
        tangent /= np.linalg.norm(tangent)
        side = np.array([0.0, 1.0, 0.0])
        size = width * (1 - t) ** 0.6 * min(1, t * 5) * length
        for s in (-1, 1):
            out = side * s * size + tangent * size * 0.45 + np.array([0, 0, -size * 0.25])
            mid = p + out * 0.5
            nrm = np.cross(tangent, side * s)
            leaf_w = size * 0.16
            a = len(verts)
            verts += [p, mid + nrm * 0.0 + tangent * leaf_w, p + out, mid - tangent * leaf_w]
            faces.append((a, a + 1, a + 2, a + 3))
    # The rachis itself, a thin ribbon.
    base = len(verts)
    for i in range(steps + 1):
        p = rachis(i / steps)
        w = 0.012 * length * (1 - i / steps) + 0.002
        verts += [p + np.array([0, -w, 0]), p + np.array([0, w, 0])]
    for i in range(steps):
        a = base + i * 2
        faces.append((a, a + 2, a + 3, a + 1))
    if twist:
        c, s = math.cos(twist), math.sin(twist)
        verts = [np.array([v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]) for v in verts]
    return verts, faces


def clump(name, material, fronds=11, length=1.2, arch=2.4, droop=2.0, pinnae=26, width=0.16,
          lift=0.0, stiff=0.0, spread=0.0):
    verts, faces = [], []
    for k in range(fronds):
        yaw = 2 * math.pi * k / fronds + random.uniform(-0.25, 0.25)
        L = length * random.uniform(0.75, 1.1)
        v, f = frond(L, arch * random.uniform(0.85, 1.15), droop * random.uniform(0.85, 1.2),
                     pinnae, width, twist=random.uniform(-0.4, 0.4), stiff=stiff)
        c, s = math.cos(yaw), math.sin(yaw)
        off = len(verts)
        for p in v:
            x, y, z = p
            x += spread
            verts.append((x * c - y * s, x * s + y * c, z + lift))
        faces += [tuple(i + off for i in face) for face in f]
    return mesh_object(name, verts, faces, material, smooth=False)


def tapered_trunk(height, r0, r1, segments=10, rings=8, bend=0.0, colour=None):
    verts, faces = [], []
    for j in range(rings + 1):
        t = j / rings
        r = r0 + (r1 - r0) * t
        ox = bend * t * t * height
        for i in range(segments):
            a = 2 * math.pi * i / segments
            verts.append((ox + r * math.cos(a), r * math.sin(a), height * t))
    for j in range(rings):
        for i in range(segments):
            a = j * segments + i
            b = j * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
    return verts, faces


def blob(radius, squash, roughness, subdiv=2, seed=0, freq=4.5):
    """A lumpy ellipsoid foliage clump (verts, faces), displaced with noise."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1)
    obj = bpy.context.active_object
    me = obj.data
    co = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    n = fbm(co[:, 0] * freq + seed * 3.1, co[:, 1] * freq + co[:, 2] * freq * 0.8, 3, seed)
    k = 1 + n * roughness
    co = co * k[:, None]
    co[:, 0] *= radius
    co[:, 1] *= radius
    co[:, 2] *= radius * squash
    faces = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(obj)
    return [tuple(v) for v in co], faces


def merge(parts):
    verts, faces = [], []
    for v, f in parts:
        off = len(verts)
        verts += [tuple(p) for p in v]
        faces += [tuple(i + off for i in face) for face in f]
    return verts, faces


def offset(part, dx=0.0, dy=0.0, dz=0.0):
    v, f = part
    return [(p[0] + dx, p[1] + dy, p[2] + dz) for p in v], f


def conifer(name, kind, foliage, bark, seed):
    """A Mesozoic conifer: 'spire' (a tall, layered cone) or 'umbrella' (Araucaria-like)."""
    random.seed(seed)
    h = random.uniform(24, 34) if kind == 'spire' else random.uniform(26, 38)
    trunk = tapered_trunk(h * 0.96, h * 0.022, h * 0.006)
    pads = []

    def whorl(z, reach, clumps, size, droop):
        """A ring of foliage clumps around the trunk, drooping at the tips like a real branch."""
        for k in range(clumps):
            ang = 2 * math.pi * k / clumps + random.uniform(-0.35, 0.35)
            for j, frac in enumerate((0.35, 0.68, 1.0)):
                d = reach * frac * random.uniform(0.85, 1.1)
                s = size * (1.15 - frac * 0.45) * random.uniform(0.8, 1.2)
                pads.append(offset(blob(s, 0.55, 0.85, 2, seed * 31 + k * 7 + j),
                                   d * math.cos(ang), d * math.sin(ang), z - droop * frac * frac))

    if kind == 'spire':
        layers = 11
        for i in range(layers):
            t = i / (layers - 1)
            reach = h * 0.17 * (1 - t) ** 1.05 + h * 0.015
            whorl(h * (0.26 + 0.7 * t), reach, max(4, int(9 * (1 - t)) + 3), h * 0.05 * (1 - 0.5 * t),
                  reach * 0.35)
        pads.append(offset(blob(h * 0.035, 1.6, 0.5, 2, seed), 0, 0, h * 0.98))
    else:
        for i in range(4):
            t = i / 3
            whorl(h * (0.74 + 0.2 * t), h * (0.2 - 0.09 * t), 7, h * 0.06, h * 0.05)
        pads.append(offset(blob(h * 0.08, 0.5, 0.7, 2, seed * 7 + 9), 0, 0, h * 0.96))
    tv, tf = trunk
    pv, pf = merge(pads)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(tv + pv, [], tf + [tuple(i + len(tv) for i in f) for f in pf])
    mesh.materials.append(bark)
    mesh.materials.append(foliage)
    mesh.update()
    mats = np.array([0] * len(tf) + [1] * len(pf), dtype=np.int32)
    mesh.polygons.foreach_set('material_index', mats)
    mesh.polygons.foreach_set('use_smooth', mats == 0)
    return bpy.data.objects.new(name, mesh)


def tree_fern(name, frond_mat, bark, seed):
    random.seed(seed)
    h = random.uniform(2.5, 5.0)
    crown = clump(name + '-crown', frond_mat, fronds=14, length=2.8, arch=1.7, droop=2.0,
                  pinnae=30, width=0.13, lift=h)
    tv, tf = tapered_trunk(h, 0.18, 0.13, bend=random.uniform(-0.05, 0.05))
    cm = crown.data
    cv = [tuple(v.co) for v in cm.vertices]
    cf = [tuple(p.vertices) for p in cm.polygons]
    bpy.data.objects.remove(crown)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(tv + cv, [], tf + [tuple(i + len(tv) for i in f) for f in cf])
    mesh.materials.append(bark)
    mesh.materials.append(frond_mat)
    mesh.update()
    mats = np.array([0] * len(tf) + [1] * len(cf), dtype=np.int32)
    mesh.polygons.foreach_set('material_index', mats)
    return bpy.data.objects.new(name, mesh)


# ---------------------------------------------------------------------------------------------
# Placing things
# ---------------------------------------------------------------------------------------------

hidden = bpy.data.collections.new('prototypes')
scene.collection.children.link(hidden)
hidden.hide_render = True
hidden.hide_viewport = True
placed = bpy.data.collections.new('placed')
scene.collection.children.link(placed)


def prototype(obj):
    hidden.objects.link(obj)
    return obj


def place(proto, x, y, scale=1.0, yaw=None, sink=0.15):
    z = float(height(np.array([x]), np.array([y]))[0])
    inst = bpy.data.objects.new(proto.name + '-i', proto.data)
    inst.location = (x, y, z - sink * scale)
    inst.rotation_euler = (random.uniform(-0.04, 0.04), random.uniform(-0.04, 0.04),
                           yaw if yaw is not None else random.uniform(0, 2 * math.pi))
    inst.scale = (scale, scale, scale)
    placed.objects.link(inst)
    return inst


def scatter(protos, count, region, density, min_scale, max_scale, sink=0.15):
    """Rejection-samples `count` plants in `region` (x0, x1, y0, y1) by a density function."""
    x0, x1, y0, y1 = region
    done, tries = 0, 0
    while done < count and tries < count * 40:
        n = 4096
        xs = rng.uniform(x0, x1, n)
        ys = rng.uniform(y0, y1, n)
        keep = rng.uniform(0, 1, n) < density(xs, ys)
        for x, y in zip(xs[keep], ys[keep]):
            place(random.choice(protos), float(x), float(y), random.uniform(min_scale, max_scale), sink=sink)
            done += 1
            if done >= count:
                break
        tries += n
    return done


def in_view(xs, ys, margin=1.15):
    # Only where the wide or tall camera can see (half-angle ~31 degrees, plus a margin).
    return (np.abs(xs - 60) < (ys + 40) * 0.62 * margin + 30).astype(float)


# ---------------------------------------------------------------------------------------------
# The Creatures (public/models, CC BY; credited in src/data/credits.json)
# ---------------------------------------------------------------------------------------------

CREATURES = [
    # (model, x, y, heading in degrees: 0 faces the camera, 90 faces left), scale
    ('brachiosaurus-life', 96.0, 178.0, 112.0, 1.0),
    ('brachiosaurus-life', 128.0, 202.0, 96.0, 0.95),
    ('giraffatitan-life', 76.0, 206.0, 124.0, 0.7),
    ('parasaurolophus-life', 34.0, 108.0, -118.0, 1.0),
    ('parasaurolophus-life', 20.0, 116.0, -96.0, 0.92),
    ('parasaurolophus-life', 46.0, 118.0, -146.0, 0.85),
    ('triceratops-life', 128.0, 100.0, 70.0, 1.0),
    ('stegosaurus-life', -22.0, 100.0, -64.0, 1.0),
]
FLYERS = [
    # (x, y, z above ground, heading, bank)
    (-40.0, 95.0, 52.0, 80.0, 14.0),
    (-12.0, 130.0, 66.0, 65.0, -8.0),
]


def import_creature(model, x, y, heading, scale, z=None, bank=0.0):
    path = os.path.join(PUBLIC, 'models', model + '.glb')
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(model + '-root', None)
    scene.collection.objects.link(root)
    for o in new:
        if o.parent is None:
            o.parent = root
    ground = max(float(height(np.array([x]), np.array([y]))[0]), WATER_LEVEL - 1.6)
    root.location = (x, y, (ground - 0.05) if z is None else ground + z)
    # glTF +Z (the Creature's forward) is Blender -Y, which faces away from the camera.
    root.rotation_euler = Euler((math.radians(bank), 0, math.radians(180 + heading)), 'XYZ')
    root.scale = (scale, scale, scale)
    return root


# ---------------------------------------------------------------------------------------------
# Build the scene
# ---------------------------------------------------------------------------------------------

terrain = make_terrain()
terrain.data.materials.append(ground_material())

water = bpy.data.objects.new('lake', bpy.data.meshes.new('lake'))
water.data.from_pydata([(-400, 60, WATER_LEVEL), (500, 60, WATER_LEVEL), (500, 420, WATER_LEVEL),
                        (-400, 420, WATER_LEVEL)], [], [(0, 1, 2, 3)])
water.data.materials.append(water_material())
scene.collection.objects.link(water)

bark = plain_material('bark', (0.12, 0.08, 0.05), 0.9)
needles = foliage_material('needles', (0.05, 0.12, 0.04), 0.3, 0.1)
needles_light = foliage_material('needles-light', (0.08, 0.16, 0.04), 0.3, 0.1)
fern_mat = foliage_material('fern', (0.1, 0.26, 0.04), 0.35, 0.35)
cycad_mat = foliage_material('cycad', (0.07, 0.18, 0.04), 0.25, 0.2)

trees = [prototype(conifer(f'spire{i}', 'spire', needles if i % 2 else needles_light, bark, 100 + i))
         for i in range(5)]
umbrellas = [prototype(conifer(f'umbrella{i}', 'umbrella', needles, bark, 200 + i)) for i in range(4)]
ferns = [prototype(clump(f'fern{i}', fern_mat, fronds=random.randint(9, 14), length=random.uniform(0.9, 1.4)))
         for i in range(6)]
cycads = [prototype(clump(f'cycad{i}', cycad_mat, fronds=16, length=1.5, arch=1.6, droop=0.9,
                          pinnae=34, width=0.1, lift=0.5, stiff=0.35)) for i in range(3)]
def shrub(name, mat, seed):
    random.seed(seed)
    parts = [offset(blob(random.uniform(0.8, 1.6), 0.7, 0.8, 2, seed * 5 + k),
                    random.uniform(-1.2, 1.2), random.uniform(-1.2, 1.2), random.uniform(0.4, 1.4))
             for k in range(random.randint(4, 7))]
    v, f = merge(parts)
    return mesh_object(name, v, f, mat, smooth=False)


shrubs = [prototype(shrub(f'shrub{i}', [needles_light, cycad_mat, needles][i % 3], 400 + i)) for i in range(6)]
tree_ferns = [prototype(tree_fern(f'treefern{i}', fern_mat, bark, 300 + i)) for i in range(4)]


def not_lake(xs, ys):
    return 1 - smoothstep(0.02, 0.2, lake_mask(xs, ys) + (height(xs, ys) < 0.6) * 1.0)


def clear_of_creatures(xs, ys, radius=22):
    keep = np.ones_like(xs)
    for _, cx, cy, _, s in CREATURES:
        d = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2)
        keep *= smoothstep(radius * s * 0.6, radius * s, d)
    return keep


def forest_density(xs, ys):
    # Belts of forest on the valley sides and hills, thinning towards the volcano's bare slopes.
    belts = smoothstep(-0.3, 0.2, fbm(xs / 420, ys / 420, 4, 31))
    sides = smoothstep(120, 420, np.abs(xs - 70)) * 0.7 + 0.3
    dv = np.sqrt((xs - VOLCANO['cx']) ** 2 + (ys - VOLCANO['cy']) ** 2) / VOLCANO['radius']
    volcanic = smoothstep(0.3, 0.55, dv)
    near = smoothstep(150, 330, ys)
    return belts * sides * volcanic * near * not_lake(xs, ys) * in_view(xs, ys) * clear_of_creatures(xs, ys, 40)


# Distant forest: lots of small trees. Then a few big ones framing the near shores.
scatter(trees + umbrellas, 16000, (-4200, 4400, 300, 5200), forest_density, 0.8, 1.35)
scatter(shrubs, 14000, (-1400, 1600, 300, 1800),
        lambda x, y: not_lake(x, y) * in_view(x, y) * clear_of_creatures(x, y, 18) * smoothstep(-0.4, 0.3, fbm(x / 120, y / 120, 3, 81)),
        0.7, 1.6)
scatter(trees + umbrellas, 120, (-420, 520, 140, 380),
        lambda x, y: forest_density(x, y) * 0 + not_lake(x, y) * clear_of_creatures(x, y, 45) *
        smoothstep(0.1, 0.5, fbm(x / 60, y / 60, 3, 41)) * in_view(x, y),
        0.85, 1.2)

# Ferns, cycads and tree ferns on the near ground and along the shore.
def near_ground(xs, ys):
    return not_lake(xs, ys) * clear_of_creatures(xs, ys, 7) * in_view(xs, ys)


scatter(ferns + cycads, 9000, (-120, 140, -2, 75),
        lambda x, y: near_ground(x, y) * (0.35 + 0.65 * smoothstep(-0.2, 0.4, fbm(x / 14, y / 14, 3, 51))),
        0.8, 1.5)
scatter(ferns + cycads, 12000, (-420, 520, 60, 420),
        lambda x, y: near_ground(x, y) * (0.25 + 0.75 * smoothstep(-0.3, 0.4, fbm(x / 35, y / 35, 3, 61))), 1.0, 2.4)
scatter(tree_ferns, 90, (-260, 360, 30, 360),
        lambda x, y: near_ground(x, y) * smoothstep(0.15, 0.55, fbm(x / 50, y / 50, 3, 71)), 0.8, 1.25)
scatter(ferns + cycads, 9000, (-320, 420, 55, 140),
        lambda x, y: near_ground(x, y) * (0.4 + 0.6 * smoothstep(-0.3, 0.3, fbm(x / 20, y / 20, 3, 91))), 0.7, 1.5)
# A frame of big ferns right in front of the camera, low in the picture's corners.
for x, y, s in [(-9, 4, 2.4), (-6, 2.5, 2.0), (-12, 7, 2.2), (9, 4.5, 2.3), (6.5, 2.8, 1.9), (13, 8, 2.0),
                (-3, 1.5, 1.4), (3.5, 1.8, 1.3), (-15, 10, 2.0), (17, 12, 2.1)]:
    place(random.choice(ferns), x, y, s)
for x, y, s in [(-16, 12, 1.15), (19, 15, 1.05)]:
    place(random.choice(tree_ferns), x, y, s)

for model, x, y, heading, scale in CREATURES:
    import_creature(model, x, y, heading, scale)
for x, y, z, heading, bank in FLYERS:
    import_creature('pteranodon-life', x, y, heading, 1.0, z=z, bank=bank)

# The volcano's crater glow and its plume of steam and ash.
summit = float(height(np.array([VOLCANO['cx']]), np.array([VOLCANO['cy']]))[0])
glow = bpy.data.materials.new('lava')
gb = principled(glow)
gb.inputs['Base Color'].default_value = (1.0, 0.2, 0.03, 1)
set_in(gb, 'Emission Color', (1.0, 0.22, 0.03, 1))
set_in(gb, 'Emission Strength', 5.0)
bpy.ops.mesh.primitive_circle_add(vertices=48, radius=VOLCANO['crater'] * 0.75, fill_type='NGON',
                                  location=(VOLCANO['cx'], VOLCANO['cy'], summit + 6))
lava = bpy.context.active_object
lava.data.materials.append(glow)
# The glowing floor is hidden by the crater rim from this low angle; its light still warms the plume.
lava.location.z = summit - 20

plume_mat = bpy.data.materials.new('plume')
plume_mat.use_nodes = True
pn, pl = plume_mat.node_tree.nodes, plume_mat.node_tree.links
for n in list(pn):
    pn.remove(n)
out = pn.new('ShaderNodeOutputMaterial')
vol = pn.new('ShaderNodeVolumePrincipled')
vol.inputs['Color'].default_value = (0.93, 0.92, 0.91, 1)
vol.inputs['Anisotropy'].default_value = 0.35
tc = pn.new('ShaderNodeTexCoord')
noise = pn.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 2.4
noise.inputs['Detail'].default_value = 10
noise.inputs['Roughness'].default_value = 0.62
pl.new(tc.outputs['Generated'], noise.inputs['Vector'])
# Soft edges: density falls off from the plume's core (Generated coordinates are 0..1 on the box).
grad = pn.new('ShaderNodeTexGradient')
grad.gradient_type = 'SPHERICAL'
mapping = pn.new('ShaderNodeMapping')
mapping.inputs['Location'].default_value = (-0.5, -0.5, -0.5)
mapping.inputs['Scale'].default_value = (2, 2, 2)
pl.new(tc.outputs['Generated'], mapping.inputs['Vector'])
pl.new(mapping.outputs['Vector'], grad.inputs['Vector'])
m = pn.new('ShaderNodeMath')
m.operation = 'MULTIPLY'
pl.new(noise.outputs['Fac'], m.inputs[0])
pl.new(grad.outputs['Fac'], m.inputs[1])
sub = pn.new('ShaderNodeMath')
sub.operation = 'SUBTRACT'
sub.use_clamp = True
pl.new(m.outputs[0], sub.inputs[0])
sub.inputs[1].default_value = 0.2
dens = pn.new('ShaderNodeMath')
dens.operation = 'MULTIPLY'
dens.inputs[1].default_value = PLUME_DENSITY
pl.new(sub.outputs[0], dens.inputs[0])
pl.new(dens.outputs[0], vol.inputs['Density'])
pl.new(vol.outputs[0], out.inputs['Volume'])

plumes = []
for i in range(7):
    t = i / 6
    size = 240 + 700 * t
    loc = (VOLCANO['cx'] - 900 * t ** 1.4 + random.uniform(-40, 40), VOLCANO['cy'] + 30,
           summit + 120 + 1250 * t ** 0.85)
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    cube = bpy.context.active_object
    cube.scale = (size * 2.2, size * 1.8, size * 1.6)
    cube.rotation_euler = (random.uniform(-0.2, 0.2), math.radians(-10 - 20 * t), random.uniform(0, 3))
    cube.data.materials.append(plume_mat)
    plumes.append(cube)

# A warm light inside the crater, so the plume's underside glows.
bpy.ops.object.light_add(type='POINT', location=(VOLCANO['cx'], VOLCANO['cy'], summit + 15))
crater_light = bpy.context.active_object
crater_light.data.energy = 6e7
crater_light.data.color = (1.0, 0.42, 0.12)
crater_light.data.shadow_soft_size = 40

# ---------------------------------------------------------------------------------------------
# Sky, sun, aerial haze
# ---------------------------------------------------------------------------------------------

world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
wn, wl = world.node_tree.nodes, world.node_tree.links
sky = wn.new('ShaderNodeTexSky')
sky.sky_type = 'MULTIPLE_SCATTERING'
sky.sun_disc = False
SUN_ELEVATION, SUN_ROTATION = 30.0, -135.0
sky.sun_elevation = math.radians(SUN_ELEVATION)
sky.sun_rotation = math.radians(SUN_ROTATION)
sky.altitude = 200
sky.air_density = 1.15
sky.ozone_density = 2.0
sky.aerosol_density = 0.7
bg = wn['Background']
bg.inputs['Strength'].default_value = 0.26
wl.new(sky.outputs['Color'], bg.inputs['Color'])

bpy.ops.object.light_add(type='SUN')
sun = bpy.context.active_object
sun.data.energy = 4.2
sun.data.angle = math.radians(0.8)
sun.data.color = (1.0, 0.93, 0.82)
# Point the sun lamp the same way as the sky's sun: elevation above the horizon, rotation about Z.
el, rot = math.radians(SUN_ELEVATION), math.radians(SUN_ROTATION)
direction = Vector((math.sin(rot) * math.cos(el), math.cos(rot) * math.cos(el), math.sin(el)))
sun.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()

haze_mat = bpy.data.materials.new('haze')
haze_mat.use_nodes = True
hn, hl = haze_mat.node_tree.nodes, haze_mat.node_tree.links
for n in list(hn):
    hn.remove(n)
hout = hn.new('ShaderNodeOutputMaterial')
scatter_node = hn.new('ShaderNodeVolumeScatter')
scatter_node.inputs['Color'].default_value = (0.62, 0.78, 1.0, 1)
scatter_node.inputs['Density'].default_value = 0.00003
scatter_node.inputs['Anisotropy'].default_value = 0.55
hl.new(scatter_node.outputs[0], hout.inputs['Volume'])
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 6500, 1000))
haze = bpy.context.active_object
haze.scale = (26000, 14000, 2200)
haze.data.materials.append(haze_mat)

# ---------------------------------------------------------------------------------------------
# Camera and render
# ---------------------------------------------------------------------------------------------

cam_data = bpy.data.cameras.new('camera')
cam = bpy.data.objects.new('camera', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
eye = float(height(np.array([0.0]), np.array([-4.0]))[0]) + 3.6
cam.location = (0, -4, eye)
if SHOT == 'tall':
    # Portrait, for phones: aimed between the sauropods and the volcano.
    cam_data.sensor_fit = 'VERTICAL'
    cam_data.lens = 24
    cam.rotation_euler = (math.radians(90 + 2.0), 0, math.radians(-8))
    width, height_px = WIDTH, int(WIDTH * 4 / 3)
else:
    cam_data.sensor_fit = 'HORIZONTAL'
    cam_data.lens = 26
    cam.rotation_euler = (math.radians(90 + 1.0), 0, math.radians(-3))
    width, height_px = WIDTH, WIDTH // 2
cam_data.clip_start = 0.5
cam_data.clip_end = 40000

scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    scene.cycles.device = 'GPU'
except Exception as error:  # noqa: BLE001 - fall back to the CPU anywhere without Metal
    print('GPU unavailable, using the CPU:', error)
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.015
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.volume_bounces = 1
scene.cycles.transparent_max_bounces = 8
scene.cycles.volume_step_rate = 4.0
scene.render.resolution_x = width
scene.render.resolution_y = height_px
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_depth = '16'
for view, look in (('AgX', 'AgX - Medium High Contrast'), ('AgX', 'None'), ('Filmic', 'None')):
    try:
        scene.view_settings.view_transform = view
        scene.view_settings.look = look
        break
    except TypeError:
        continue
scene.view_settings.exposure = -0.12
print('VIEW', scene.view_settings.view_transform, '|', scene.view_settings.look)
scene.render.filepath = OUT
print(f'Rendering {SHOT} at {width}x{height_px}, {SAMPLES} samples, {len(placed.objects)} plants')
bpy.ops.render.render(write_still=True)


def grade(path):
    """A gentle grade: a little more colour and a soft S-curve, like a polished photograph."""
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    rgb = px[:, :3]
    luma = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    rgb = luma[:, None] + (rgb - luma[:, None]) * 1.22
    rgb = np.clip(rgb, 0, 1)
    # S-curve: x - a*sin(2*pi*x)/(2*pi) keeps 0, 0.5 and 1 fixed and steepens the mid-tones.
    rgb = rgb - 0.2 * np.sin(2 * np.pi * rgb) / (2 * np.pi)
    px[:, :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()


grade(OUT)
print('Wrote', OUT)
