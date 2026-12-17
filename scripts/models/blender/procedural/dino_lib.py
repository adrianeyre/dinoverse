"""
Pure-Python (numpy) part of the procedural Creature generator: body plans that turn a short
species spec into simple primitives (tubes, blades and ellipsoids), the meshes for those
primitives, and the side-on SVG drawing made from the same primitives. gen.py (Blender) turns the
primitives into one watertight, painted model.

Coordinates are glTF axes: x to the animal's left, y up, z forward (the head end is +z). Specs are
written in "body units" (about 10 units nose to tail); gen.py scales the finished model to the real
length in metres.
"""
import math
import numpy as np

# ----------------------------------------------------------------------------------------------
# Curves and primitives


def catmull(points, samples_per_unit=14, min_samples=6):
    """Smooth curve through rows of [x, y, z, rx, ry]; returns dense rows, evenly spaced."""
    P = np.asarray(points, dtype=float)
    if len(P) == 2:
        P = np.array([P[0], (P[0] + P[1]) / 2, P[1]])
    ext = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        seg = np.linalg.norm(p2[:3] - p1[:3])
        n = max(3, int(seg * samples_per_unit))
        for t in np.linspace(0, 1, n, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-1])
    out = np.array(out)
    # Resample evenly by arc length.
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out[:, :3], axis=0), axis=1))]
    total = d[-1]
    n = max(min_samples, int(total * samples_per_unit))
    s = np.linspace(0, total, n)
    res = np.stack([np.interp(s, d, out[:, k]) for k in range(out.shape[1])], 1)
    res[:, 3:] = np.maximum(res[:, 3:], 1e-3)
    return res


def _frames(C, ref):
    T = np.gradient(C[:, :3], axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
    refv = np.array({'y': [0, 1, 0], 'z': [0, 0, 1], 'x': [1, 0, 0]}[ref], dtype=float)
    U, S = [], []
    for t in T:
        r = refv if abs(np.dot(t, refv)) < 0.97 else np.array([0, 0, 1.0]) if ref == 'y' else np.array([0, 1.0, 0])
        s = np.cross(r, t)
        s /= np.linalg.norm(s) + 1e-12
        u = np.cross(t, s)
        U.append(u)
        S.append(s)
    return T, np.array(S), np.array(U)


def tube_mesh(prim, ring=20):
    """Closed tube: elliptical rings (rx across, ry along the reference) with rounded end caps."""
    C = catmull(prim['pts'], prim.get('density', 14))
    T, S, U = _frames(C, prim.get('ref', 'y'))
    rings = []
    ang = np.linspace(0, 2 * math.pi, ring, endpoint=False)
    ca, sa = np.cos(ang), np.sin(ang)

    def ring_at(c, s, u, rx, ry):
        return c[None, :] + ca[:, None] * s[None, :] * rx + sa[:, None] * u[None, :] * ry

    caps = prim.get('caps', (True, True))
    # Start cap: shrink rings behind the first point.
    if caps[0]:
        for th in (80, 60, 35):
            k = math.radians(th)
            rings.append(ring_at(C[0, :3] - T[0] * min(C[0, 3], C[0, 4]) * math.sin(k) * 0.9,
                                 S[0], U[0], C[0, 3] * math.cos(k), C[0, 4] * math.cos(k)))
    for i in range(len(C)):
        rings.append(ring_at(C[i, :3], S[i], U[i], C[i, 3], C[i, 4]))
    if caps[1]:
        for th in (35, 60, 80):
            k = math.radians(th)
            rings.append(ring_at(C[-1, :3] + T[-1] * min(C[-1, 3], C[-1, 4]) * math.sin(k) * 0.9,
                                 S[-1], U[-1], C[-1, 3] * math.cos(k), C[-1, 4] * math.cos(k)))
    V = np.vstack(rings)
    nr = len(rings)
    F = []
    for i in range(nr - 1):
        for j in range(ring):
            a, b = i * ring + j, i * ring + (j + 1) % ring
            F.append((a, b, b + ring, a + ring))
    # Fan caps to closing points.
    c0 = len(V)
    c1 = c0 + 1
    V = np.vstack([V, rings[0].mean(0), rings[-1].mean(0)])
    for j in range(ring):
        F.append((c0, (j + 1) % ring, j))
        F.append((c1, (nr - 1) * ring + j, (nr - 1) * ring + (j + 1) % ring))
    return V, F, C


def blade_mesh(prim):
    """A flat shape (outline in the plane origin + a*u + b*v), given thickness along u x v."""
    o, u, v = (np.asarray(prim[k], dtype=float) for k in ('origin', 'u', 'v'))
    n = np.cross(u, v)
    n /= np.linalg.norm(n)
    t = prim['thick'] / 2
    O = np.asarray([list(q) + [0.0] * (3 - len(q)) for q in prim['outline']], dtype=float)
    # Taper the thickness towards the outline a little so edges look rounded after remeshing.
    ctr = O.mean(0)
    pts = [o + a * u + b * v + c * n for a, b, c in O]
    inner = [o + (ctr[0] + (a - ctr[0]) * 0.8) * u + (ctr[1] + (b - ctr[1]) * 0.8) * v + (ctr[2] + (c - ctr[2]) * 0.8) * n
             for a, b, c in O]
    m = len(O)
    V = [p + n * t * 0.55 for p in pts] + [p - n * t * 0.55 for p in pts]
    V += [p + n * t for p in inner] + [p - n * t for p in inner]
    cf = o + ctr[0] * u + ctr[1] * v + ctr[2] * n
    V += [cf + n * t, cf - n * t]
    F = []
    for i in range(m):
        j = (i + 1) % m
        F.append((i, j, m + j, m + i))                       # rim
        F.append((2 * m + i, 2 * m + j, j, i))               # front bevel
        F.append((m + i, m + j, 3 * m + j, 3 * m + i))       # back bevel
        F.append((4 * m, 2 * m + j, 2 * m + i))              # front face fan
        F.append((4 * m + 1, 3 * m + i, 3 * m + j))          # back face fan
    return np.array(V), F


def ellipsoid_mesh(prim, nu=18, nv=10):
    c = np.asarray(prim['c'], dtype=float)
    r = np.asarray(prim['r'], dtype=float)
    V = [c + [0, 0, -r[2]]]
    for i in range(1, nv):
        th = math.pi * i / nv
        for j in range(nu):
            ph = 2 * math.pi * j / nu
            V.append(c + r * [math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), -math.cos(th)])
    V.append(c + [0, 0, r[2]])
    F = []
    for j in range(nu):
        F.append((0, 1 + (j + 1) % nu, 1 + j))
    for i in range(nv - 2):
        for j in range(nu):
            a = 1 + i * nu + j
            b = 1 + i * nu + (j + 1) % nu
            F.append((a, b, b + nu, a + nu))
    last = len(V) - 1
    base = 1 + (nv - 2) * nu
    for j in range(nu):
        F.append((last, base + j, base + (j + 1) % nu))
    return np.array(V), F


def prim_mesh(prim):
    if prim['type'] == 'tube':
        V, F, _ = tube_mesh(prim)
    elif prim['type'] == 'blade':
        V, F = blade_mesh(prim)
    else:
        V, F = ellipsoid_mesh(prim)
    return V, F


# ----------------------------------------------------------------------------------------------
# Small helpers for body plans


def rot_y(vec, deg):
    a = math.radians(deg)
    x, y, z = vec
    return np.array([x * math.cos(a) + z * math.sin(a), y, -x * math.sin(a) + z * math.cos(a)])


def lerp(a, b, t):
    return np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t


class Body:
    """Collects primitives and remembers the spine and head so accessories can be placed."""

    def __init__(self, p):
        self.p = p
        self.prims = []
        self.anchors = {}
        self.spine = None   # dense rows [x, y, z, rx, ry]
        self.head = None    # dense rows along the head
        self.colour_hints = {}

    def add(self, prim, part, side='mid', layer=2):
        prim = dict(prim)
        prim['part'] = part
        prim['side'] = side
        prim['layer'] = layer
        self.prims.append(prim)
        return prim

    def tube(self, pts, part='body', side='mid', layer=2, ref='y', **kw):
        return self.add(dict(type='tube', pts=[list(map(float, q)) for q in pts], ref=ref, **kw), part, side, layer)

    def cone(self, base, tip, r, part='horn', side='mid', layer=6, bend=None, r_tip=0.012):
        base, tip = np.asarray(base, float), np.asarray(tip, float)
        mid = (base + tip) / 2 + (np.asarray(bend, float) if bend is not None else 0)
        return self.tube([[*base, r, r], [*mid, r * 0.55, r * 0.55], [*tip, r_tip, r_tip]], part, side, layer,
                         ref='y' if abs((tip - base)[1]) < 0.9 * np.linalg.norm(tip - base) else 'z', density=30)

    def blade(self, origin, u, v, outline, thick, part, side='mid', layer=1):
        return self.add(dict(type='blade', origin=list(map(float, origin)), u=list(map(float, u)), v=list(map(float, v)),
                             outline=[list(map(float, q)) for q in outline], thick=float(thick)), part, side, layer)

    def ellipsoid(self, c, r, part='body', side='mid', layer=2):
        return self.add(dict(type='ellipsoid', c=list(map(float, c)), r=list(map(float, r))), part, side, layer)

    # Lookups on the spine (the body's midline tube).
    def spine_at(self, z):
        S = self.spine
        order = np.argsort(S[:, 2])
        Sz = S[order]
        return np.array([np.interp(z, Sz[:, 2], Sz[:, k]) for k in range(5)])

    def top_at(self, z):
        s = self.spine_at(z)
        return np.array([0, s[1] + s[4], z])

    def head_at(self, a):
        """Point a (0 = back of skull, 1 = snout tip) along the head: centre, rx, ry, forward dir."""
        H = self.head
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(H[:, :3], axis=0), axis=1))]
        s = a * d[-1]
        row = np.array([np.interp(s, d, H[:, k]) for k in range(5)])
        i = min(len(H) - 2, int(np.searchsorted(d, s)))
        f = H[i + 1, :3] - H[max(0, i - 1), :3]
        f /= np.linalg.norm(f)
        return row[:3], row[3], row[4], f


# ----------------------------------------------------------------------------------------------
# Body plans

BIPED = dict(
    hip=2.6, bulk=1.0, torso=1.9, torso_tilt=0.0, belly=0.0,
    neck=1.3, neck_angle=40, neck_r=0.34, neck_curve=0.25,
    head=1.45, head_h=0.5, head_w=0.4, snout=0.38, head_tilt=-8, head_drop=0.0, skull_hump=0.0,
    tail=5.2, tail_r=0.5, tail_droop=0.35, tail_lift=0.0,
    arm=1.0, arm_r=0.1, fingers=3, finger_len=1.0, hand_claw=1.0, thumb_spike=0.0, arms_down=0.0,
    leg=1.0, thigh_r=0.45, shin_r=1.0, toes=3, toe_len=1.0, foot_r=1.0, hallux=False,
    stance=0.0,
)

QUAD = dict(
    hip=2.2, shoulder=2.0, bulk=1.0, depth=1.0, torso=3.0, belly=0.15, back_arch=0.25,
    neck=1.0, neck_angle=20, neck_r=0.45, neck_curve=0.15,
    head=1.2, head_h=0.5, head_w=0.4, snout=0.45, head_tilt=-20, skull_hump=0.0,
    tail=4.5, tail_r=0.55, tail_droop=0.6, tail_lift=0.0,
    leg_r=0.32, arm_r=0.27, feet='toes', toes=3, front_toes=4, toe_len=1.0, knee=0.12, elbow=0.1,
    thumb_spike=0.0, splay=0.0,
)


def _head(b, base, p, tilt, length, h, w, snout, hump=0.0, beak_drop=0.0):
    sw_tip = p.get('snout_w', 1.0)
    """Adds the head as its own tube from the back of the skull to the snout tip."""
    f = rot_y([0, 0, 1], 0)
    a = math.radians(tilt)
    fwd = np.array([0, math.sin(a), math.cos(a)])
    up = np.array([0, math.cos(a), -math.sin(a)])
    pts = []
    prof = [(0.0, 0.92, 0.95, 0.0), (0.22, 1.0, 1.0, 0.04 + hump), (0.5, 0.82, 0.82, 0.0),
            (0.78, 0.6 * (1 + snout) / 1.4, 0.62 * (1 + snout) / 1.4, -0.05 - beak_drop * 0.5),
            (1.0, max(0.12, snout * 0.75) * sw_tip, max(0.12, snout * 0.7), -0.08 - beak_drop)]
    if sw_tip != 1.0:
        prof[3] = (prof[3][0], prof[3][1] * (1 + (sw_tip - 1) * 0.6), *prof[3][2:])
    for t, sw, sh, dy in prof:
        c = base + fwd * length * t + up * (dy * h)
        pts.append([*c, w * sw, h * sh])
    b.head = catmull(pts)
    b.tube(pts, 'body', 'mid', 4)
    # Eyes.
    c, rx, ry, fw = b.head_at(0.24)
    er = max(0.055, 0.17 * h)
    for s, side in ((1, 'far'), (-1, 'near')):
        b.ellipsoid(c + np.array([s * rx * 0.82, ry * 0.38, 0]), [er * 0.6, er, er], 'eye', side, 7)
    b.anchors['head'] = b.head_at(0.45)[0] + np.array([0, h * 0.9, 0])
    b.anchors['eye'] = c + np.array([-rx, ry * 0.38, 0])
    b.anchors['snout'] = b.head_at(1.0)[0] + fwd * 0.1
    b.anchors['mouth'] = b.head_at(0.75)[0] + np.array([-w * 0.6, -h * 0.3, 0])
    b.mouth = dict(a0=0.42, a1=1.0, drop=0.32)
    return fwd, up


def biped(p):
    p = {**BIPED, **p}
    b = Body(p)
    H, bk = p['hip'], p['bulk']
    T = p['torso']
    # Tail, torso and neck as one midline tube.
    tl, tr = p['tail'], p['tail_r']
    pts = []
    for t in (1.0, 0.82, 0.62, 0.42, 0.22, 0.08):
        y = H + 0.1 - p['tail_droop'] * t ** 1.6 + p['tail_lift'] * math.sin(t * math.pi) * 0.6
        r = 0.035 + tr * (1 - t) ** 1.1
        pts.append([0, y, -tl * t, r, r * 1.15])
    tilt = p['torso_tilt']
    sh = np.array([0, H + 0.05 + T * math.sin(math.radians(tilt)), T * math.cos(math.radians(tilt))])
    pts += [[0, H + 0.08, 0.0, 0.5 * bk, 0.62 * bk],
            [0, (H + sh[1]) / 2 - 0.12 * bk - p['belly'] * 0.5, T * 0.45, 0.6 * bk + p['belly'] * 0.3, 0.78 * bk + p['belly']],
            [0, sh[1] - 0.05, sh[2], 0.46 * bk, 0.55 * bk]]
    na = math.radians(p['neck_angle'])
    nd = np.array([0, math.sin(na), math.cos(na)])
    nl = p['neck']
    nr = p['neck_r']
    n1 = sh + nd * nl * 0.5 + np.array([0, -p['neck_curve'] * 0.3, p['neck_curve'] * 0.15])
    n2 = sh + nd * nl
    pts += [[*(sh + nd * 0.15), nr * 1.25, nr * 1.4], [*n1, nr * 1.0, nr * 1.05], [*n2, nr * 0.95, nr]]
    b.spine = catmull(pts)
    b.tube(pts, 'body', 'mid', 2)
    b.anchors['neck'] = n1 + np.array([-nr, 0, 0])
    b.anchors['back'] = np.array([0, H + 0.08 + 0.62 * bk, T * 0.3])
    b.anchors['belly'] = np.array([-0.5 * bk, H - 0.5 * bk - p['belly'], T * 0.45])
    b.anchors['tail'] = np.array([-tr * 0.6, H - 0.1, -tl * 0.45])
    b.anchors['tail_tip'] = np.array([0, H + 0.1 - p['tail_droop'], -tl * 0.95])
    b.anchors['hips'] = np.array([-0.5 * bk, H + 0.3, 0])
    # Head.
    hb = n2 + np.array([0, p['head_h'] * 0.15, -p['head_h'] * 0.2 - p['head_drop']])
    fwd, up = _head(b, hb, p, p['head_tilt'], p['head'], p['head_h'], p['head_w'], p['snout'], p['skull_hump'])
    # Legs.
    L = H * p['leg']
    for s, side in ((1, 'far'), (-1, 'near')):
        lay = 0 if side == 'far' else 5
        x = s * (0.36 * bk + 0.05 + p['stance'])
        hipj = np.array([x, H - 0.05, 0.05])
        knee = np.array([x * 1.05, L * 0.55, 0.3 * L])
        ankle = np.array([x, L * 0.2, -0.08 * L])
        fr = p['foot_r']
        ball = np.array([x, 0.055 * L * fr, 0.1 * L])
        tr0 = p['thigh_r'] * bk
        b.tube([[*hipj + [-s * 0.08, 0.15, -0.1], tr0 * 0.72, tr0 * 1.3], [*lerp(hipj, knee, 0.45), tr0 * 0.62, tr0 * 0.95],
                [*knee, 0.1 * L * p['shin_r'], 0.12 * L * p['shin_r']], [*lerp(knee, ankle, 0.5), 0.07 * L * p['shin_r'], 0.08 * L * p['shin_r']],
                [*ankle, 0.05 * L * fr, 0.055 * L * fr], [*ball, 0.055 * L * fr, 0.05 * L * fr]], 'limb', side, lay, ref='z')
        # Toes, flat on the ground.
        n = p['toes']
        angs = {2: (-8, 8), 3: (-24, 0, 24), 4: (-30, -10, 10, 30), 5: (-36, -18, 0, 18, 36)}[n]
        tr_ = 0.035 * L * fr
        for k, ang in enumerate(angs):
            ln = 0.21 * L * p['toe_len'] * (1.0 if ang == 0 or n == 2 else 0.8)
            d = rot_y([0, 0, 1], ang * (1 if s < 0 else -1) * -1)
            tip = ball + d * ln
            tip[1] = tr_ * 0.8
            b.tube([[*ball, tr_ * 1.2, tr_ * 1.1], [*lerp(ball, tip, 0.5) + [0, tr_ * 0.1, 0], tr_, tr_], [*tip, tr_ * 0.8, tr_ * 0.8]],
                   'limb', side, lay + 0.1, density=30)
            b.cone(tip, tip + d * 0.06 * L + [0, -tr_ * 0.6, 0], tr_ * 0.75, 'claw', side, lay + 0.2)
        if p['hallux']:
            d = np.array([0, 0, -1.0])
            tip = ball + d * 0.08 * L + [0, 0.03 * L, 0]
            b.tube([[*ball, tr_, tr_], [*tip, tr_ * 0.8, tr_ * 0.8]], 'limb', side, lay + 0.1, density=30)
        if side == 'near':
            b.anchors['leg'] = lerp(hipj, knee, 0.5) + np.array([-tr0 * 0.9, 0, 0])
            b.anchors['foot'] = ball + np.array([-tr_ * 2, 0, 0.1 * L])
            b.anchors['knee'] = knee + np.array([-0.1 * L, 0, 0])
    # Arms.
    A = 0.6 * H * p['arm']
    for s, side in ((1, 'far'), (-1, 'near')):
        lay = 0.5 if side == 'far' else 5.5
        x = s * (0.32 * bk + 0.05)
        sj = np.array([x, sh[1] - 0.25 * bk, sh[2] - 0.12])
        el = sj + np.array([s * 0.05, -A * 0.42 * (1 - p['arms_down'] * 0.2), -A * 0.15 + p['arms_down'] * 0.1])
        wr = el + np.array([0, -A * 0.12 - p['arms_down'] * A * 0.3, A * 0.36 * (1 - p['arms_down'] * 0.6)])
        hand = wr + np.array([0, -A * 0.08 - p['arms_down'] * A * 0.1, A * 0.12])
        ar = p['arm_r'] * bk * max(0.6, p['arm'])
        b.tube([[*sj + [0, 0.05, 0], ar * 1.6, ar * 1.8], [*el, ar, ar * 1.05], [*wr, ar * 0.75, ar * 0.8], [*hand, ar * 0.7, ar * 0.5]],
               'limb', side, lay, ref='z')
        nf = p['fingers']
        for k in range(nf):
            off = (k - (nf - 1) / 2) * ar * 0.5
            d = np.array([0, -0.45, 1.0])
            d /= np.linalg.norm(d)
            fl = A * 0.16 * p['finger_len'] * (1.0 if k != 0 else 0.8)
            tip = hand + d * fl + [s * 0, off, 0]
            fr = max(0.022, ar * 0.32)
            b.tube([[*hand, fr, fr], [*tip, fr * 0.8, fr * 0.8]], 'limb', side, lay + 0.1, density=30)
            b.cone(tip, tip + np.array([0, -0.6, 0.5]) * A * 0.09 * p['hand_claw'], fr * 0.9, 'claw', side, lay + 0.2)
        if p['thumb_spike'] > 0:
            b.cone(hand + [s * ar * 0.4, 0, 0], hand + [s * ar * 0.6, A * 0.08, A * 0.04] + np.array([0, 1, 0.6]) * p['thumb_spike'] * A * 0.2,
                   ar * 0.55, 'horn', side, lay + 0.3)
        if side == 'near':
            b.anchors['arm'] = el + np.array([-ar * 1.2, 0, 0])
            b.anchors['hand'] = hand + np.array([-ar, 0, 0])
            b.arm_pts = (sj, el, wr, hand)
        else:
            b.arm_pts_far = (sj, el, wr, hand)
    return b


def quadruped(p):
    p = {**QUAD, **p}
    b = Body(p)
    H, S, T = p['hip'], p['shoulder'], p['torso']
    bk, dp = p['bulk'], p['depth']
    tl, tr = p['tail'], p['tail_r']
    pts = []
    for t in (1.0, 0.8, 0.6, 0.4, 0.2, 0.07):
        y = H + 0.05 - p['tail_droop'] * t ** 1.4 + p['tail_lift'] * math.sin(t * math.pi) * 0.6
        r = 0.04 + tr * (1 - t) ** 1.15
        pts.append([0, y, -tl * t, r * 1.0, r * 1.15])
    top = max(H, S)
    pts += [[0, H + 0.05, 0.0, 0.62 * bk, 0.62 * dp],
            [0, (H + S) / 2 + p['back_arch'] * 0.5 - p['belly'] * 0.5, T * 0.45, 0.85 * bk, 0.9 * dp + p['belly'] * 0.5],
            [0, S + 0.05, T, 0.62 * bk, 0.7 * dp]]
    na = math.radians(p['neck_angle'])
    nd = np.array([0, math.sin(na), math.cos(na)])
    nl, nr = p['neck'], p['neck_r']
    sh = np.array([0, S + 0.05, T])
    n1 = sh + nd * nl * 0.5 + np.array([0, -p['neck_curve'] * 0.3, p['neck_curve'] * 0.1])
    n2 = sh + nd * nl
    pts += [[*(sh + nd * 0.2), nr * 1.7, nr * 1.75], [*n1, nr * 1.1, nr * 1.15], [*n2, nr * 0.85, nr * 0.9]]
    b.spine = catmull(pts)
    b.tube(pts, 'body', 'mid', 2)
    b.anchors['neck'] = n1 + np.array([-nr, 0, 0])
    b.anchors['back'] = np.array([0, (H + S) / 2 + 0.9 * dp, T * 0.4])
    b.anchors['belly'] = np.array([-0.8 * bk, (H + S) / 2 - 0.6 * dp, T * 0.45])
    b.anchors['tail'] = np.array([-tr * 0.6, H - 0.2, -tl * 0.45])
    b.anchors['tail_tip'] = np.array([0, H + 0.05 - p['tail_droop'], -tl * 0.97])
    b.anchors['hips'] = np.array([-0.6 * bk, H + 0.3, 0])
    hb = n2 + np.array([0, p['head_h'] * 0.1, -p['head_h'] * 0.25])
    _head(b, hb, p, p['head_tilt'], p['head'], p['head_h'], p['head_w'], p['snout'], p['skull_hump'], p.get('beak_drop', 0))
    # Legs: back legs at the hip, front legs at the shoulder.
    for s, side in ((1, 'far'), (-1, 'near')):
        lay = 0 if side == 'far' else 5
        for front in (False, True):
            top_y = (S if front else H)
            z0 = T - 0.1 if front else 0.0
            r = p['arm_r' if front else 'leg_r'] * bk
            x = s * (0.5 * bk + p['splay'])
            j = np.array([x, top_y - 0.1, z0])
            h = top_y
            if front:
                el = np.array([x * 1.05, h * 0.5, z0 - p['elbow'] * h])
                wr = np.array([x, h * 0.16, z0 + 0.02 * h])
            else:
                el = np.array([x * 1.05, h * 0.52, z0 + p['knee'] * h])
                wr = np.array([x, h * 0.18, z0 - 0.06 * h])
            foot = np.array([x, 0.0, (wr[2] + 0.05 * h)])
            fr = r * (0.85 if p['feet'] == 'column' else 0.6)
            foot[1] = fr * 0.55
            b.tube([[*j + [-s * 0.1, 0.25, 0], r * 1.15, r * 1.7], [*lerp(j, el, 0.45), r * 0.95, r * 1.2], [*el, r * 0.75, r * 0.8],
                    [*wr, r * 0.62, r * 0.62], [*foot, fr, fr * 0.8]], 'limb', side, lay, ref='z')
            if p['feet'] == 'column':
                pad = foot.copy()
                pad[1] = fr * 0.35
                b.ellipsoid(pad + [0, 0, fr * 0.15], [fr * 1.05, fr * 0.4, fr * 1.15], 'limb', side, lay + 0.1)
                n = p['front_toes'] if front else p['toes']
                for k in range(n):
                    ang = (k - (n - 1) / 2) * (100 / max(1, n))
                    d = rot_y([0, 0, 1], ang)
                    c = pad + d * fr * 1.05 + [0, -fr * 0.12, 0]
                    b.ellipsoid(c, [fr * 0.22, fr * 0.2, fr * 0.22], 'claw', side, lay + 0.2)
            else:
                n = p['front_toes'] if front else p['toes']
                tr_ = fr * 0.42
                for k in range(n):
                    ang = (k - (n - 1) / 2) * (60 / max(1, n))
                    d = rot_y([0, 0, 1], ang)
                    tip = foot + d * fr * 1.6 * p['toe_len']
                    tip[1] = tr_ * 0.85
                    b.tube([[*foot + [0, -fr * 0.2, 0], tr_ * 1.2, tr_], [*tip, tr_, tr_ * 0.8]], 'limb', side, lay + 0.1, density=30)
                    b.ellipsoid(tip + d * tr_ * 0.9 + [0, -tr_ * 0.2, 0], [tr_ * 0.9, tr_ * 0.6, tr_ * 0.9], 'claw', side, lay + 0.2)
            if front and p['thumb_spike'] > 0:
                b.cone(wr + [s * r * 0.5, -0.05 * h, r * 0.4], wr + [s * r * 1.0, 0.02 * h, r * 0.4 + p['thumb_spike'] * h * 0.15],
                       r * 0.35, 'horn', side, lay + 0.3)
            if side == 'near':
                key = 'arm' if front else 'leg'
                b.anchors[key] = lerp(j, el, 0.6) + np.array([-r * 1.1, 0, 0])
                b.anchors['hand' if front else 'foot'] = foot + np.array([-fr, fr * 0.3, 0])
    return b


# ----------------------------------------------------------------------------------------------
# Accessories (each takes the Body and a dict of options)


def acc_plates(b, o):
    """Stegosaur plates (or spines) in two rows along the back, between z0 and z1."""
    z0, z1, n = o['z0'], o['z1'], o.get('n', 10)
    hmax, w = o.get('h', 0.8), o.get('w', 0.6)
    shape = o.get('shape', 'kite')
    for i in range(n):
        t = i / max(1, n - 1)
        z = lerp(z0, z1, t)
        prof = o.get('profile', 'arch')
        hh = hmax * (math.sin(math.pi * (0.15 + 0.7 * t)) if prof == 'arch' else 1.0 - 0.6 * t if prof == 'down' else 0.4 + 0.6 * t)
        topp = b.top_at(z)
        for s in ((1, -1) if o.get('pairs', True) else (0,)):
            x = s * o.get('gap', 0.12)
            zz = z + (0.5 * (z1 - z0) / max(1, n - 1) if s < 0 and o.get('stagger', True) else 0)
            topp = b.top_at(zz)
            org = np.array([x, topp[1] - 0.12, zz])
            lean = np.array([s * o.get('splay', 0.15), 1, -o.get('lean', 0.2)])
            lean /= np.linalg.norm(lean)
            if shape == 'kite':
                out = [(-w * hh * 0.5, 0), (-w * hh * 0.42, hh * 0.45), (0, hh), (w * hh * 0.42, hh * 0.5), (w * hh * 0.5, 0)]
            elif shape == 'round':
                out = [(-w * hh * 0.5 * math.cos(a), hh * math.sin(a)) for a in np.linspace(0, math.pi, 9)]
            else:  # spike
                out = [(-w * hh * 0.18, 0), (0, hh), (w * hh * 0.18, 0)]
            b.blade(org, [0, 0, 1], lean, out, o.get('thick', 0.06), o.get('part', 'plate'), 'far' if s > 0 else 'mid', 1)
    b.anchors[o.get('anchor', 'plates')] = b.top_at(lerp(z0, z1, 0.45)) + np.array([0, hmax * 0.6, 0])


def acc_spikes(b, o):
    """Cones: list of {at: [x, y, z] or 'tail:t' style, dir, len, r, mirror}."""
    for sp in o['list']:
        base = np.asarray(sp['at'], float)
        d = np.asarray(sp['dir'], float)
        d /= np.linalg.norm(d)
        for s in ((1, -1) if sp.get('mirror', True) else (0,)):
            bb = base * [s if s else 1, 1, 1]
            dd = d * [s if s else 1, 1, 1]
            side = 'mid' if s == 0 else ('far' if s > 0 else 'near')
            b.cone(bb, bb + dd * sp['len'], sp.get('r', 0.08), sp.get('part', 'spike'), side, 6 if side != 'far' else 0.8,
                   bend=sp.get('bend'))
    if o.get('anchor'):
        b.anchors[o['anchor']] = np.asarray(o['list'][0]['at'], float) * [-1, 1, 1]


def acc_tail_spikes(b, o):
    """Thagomizer: pairs of spikes near the tail tip, pointing out and back."""
    n = o.get('pairs', 2)
    for i in range(n):
        t = o.get('t0', 0.72) + i * o.get('dt', 0.08)
        z = -b.p['tail'] * t
        s_ = b.spine_at(z)
        for s in (1, -1):
            base = np.array([s * s_[3] * 0.5, s_[1] + s_[4] * 0.6, z])
            d = np.array([s * o.get('out', 0.9), o.get('up', 0.6), -o.get('back', 0.6)])
            d /= np.linalg.norm(d)
            b.cone(base, base + d * o.get('len', 0.7), o.get('r', 0.07), 'spike', 'far' if s > 0 else 'near', 6 if s < 0 else 0.8)
    b.anchors['tail_spikes'] = np.array([-0.3, b.spine_at(-b.p['tail'] * 0.8)[1] + 0.4, -b.p['tail'] * 0.8])


def acc_club(b, o):
    z = -b.p['tail'] * o.get('t', 0.94)
    s_ = b.spine_at(z)
    w = o.get('w', 0.45)
    b.ellipsoid([0, s_[1], z], [w, w * 0.55, w * 0.8], 'club', 'mid', 3)
    for s in (1, -1):
        b.ellipsoid([s * w * 0.6, s_[1], z + w * 0.1], [w * 0.5, w * 0.45, w * 0.55], 'club', 'far' if s > 0 else 'near', 3 if s > 0 else 3.5)
    b.anchors['club'] = np.array([-w, s_[1], z])


def acc_osteoderms(b, o):
    """Rows of small bony bumps or spikes over the back and flanks between z0 and z1."""
    z0, z1 = o['z0'], o['z1']
    rows = o.get('rows', [0, 25, 50, 75])  # degrees down from the top
    n = o.get('n', 10)
    for k, ang in enumerate(rows):
        for i in range(n):
            z = lerp(z0, z1, (i + (0.5 if k % 2 else 0)) / max(1, n))
            s_ = b.spine_at(z)
            for s in ((1, -1) if ang > 0 else (0,)):
                a = math.radians(ang)
                c = np.array([s * s_[3] * math.sin(a), s_[1] + s_[4] * math.cos(a), z])
                d = np.array([s * math.sin(a), math.cos(a), 0])
                h = o.get('h', 0.12) * (1 + o.get('grow', 0) * (ang / 90))
                r = o.get('r', 0.1)
                side = 'mid' if s == 0 else ('far' if s > 0 else 'near')
                if o.get('spiky'):
                    b.cone(c - d * 0.05, c + d * h, r, 'osteoderm', side, 5.8 if side == 'near' else 1)
                else:
                    b.ellipsoid(c, [r, r, r * 1.2], 'osteoderm', side, 5.8 if side == 'near' else 1)
    b.anchors['armour'] = b.top_at(lerp(z0, z1, 0.5)) + np.array([-0.3, 0, 0])


def acc_sail(b, o):
    """A tall sail or hump along the back between z0 and z1 (Ouranosaurus, Concavenator)."""
    z0, z1, h = o['z0'], o['z1'], o['h']
    peak = o.get('peak', 0.5)
    out = []
    for t in np.linspace(0, 1, 14):
        z = lerp(z0, z1, t)
        f = math.sin(math.pi * min(1, t / (2 * peak)) if t < peak else math.pi * (0.5 + 0.5 * (t - peak) / (1 - peak))) if o.get('shape') != 'hump' else math.exp(-((t - peak) / 0.12) ** 2)
        out.append((z, b.top_at(z)[1] + h * max(0.0, f)))
    for t in np.linspace(1, 0, 8):
        z = lerp(z0, z1, t)
        out.append((z, b.top_at(z)[1] - 0.25))
    b.blade([0, 0, 0], [0, 0, 1], [0, 1, 0], out, o.get('thick', 0.08), o.get('part', 'sail'), 'mid', 1)
    zp = lerp(z0, z1, peak)
    b.anchors['sail'] = np.array([0, b.top_at(zp)[1] + h * 0.6, zp])


def acc_crest(b, o):
    """A flat crest on the head: outline points (a along the head, h above the head top, in head heights)."""
    pts = []
    hh = b.p['head_h']
    for a, hgt in ([] if o.get('transverse') else o['outline']):
        c, rx, ry, f = b.head_at(min(1.0, max(0.0, a)))
        extra = (a - min(1.0, max(0.0, a))) * b.p['head']
        pts.append((c[2] + f[2] * extra, c[1] + ry * 0.55 + hgt * hh * 1.8 + f[1] * extra))
    if o.get('transverse'):
        # Across the head (Cryolophosaurus): outline given as (x across in head widths, h above).
        c, rx, ry, f = b.head_at(o.get('a', 0.3))
        tp = [(xx * b.p['head_w'], c[1] + ry * 0.55 + hgt * hh * 1.8) for xx, hgt in o['outline']]
        b.blade([0, 0, c[2]], [1, 0, 0], [0, 1, 0], tp, o.get('thick', 0.07), o.get('part', 'crest'), 'mid', 6)
        top = max(tp, key=lambda q: q[1])
        b.anchors['crest'] = np.array([0, top[1], c[2]])
        return
    xs = o.get('x', [0])
    for x in xs:
        side = 'mid' if x == 0 else ('far' if x > 0 else 'near')
        b.blade([x, 0, 0], [0, 0, 1], [0, 1, 0], pts, o.get('thick', 0.07), o.get('part', 'crest'), side, 3.5 if side != 'near' else 6)
    top = max(pts, key=lambda q: q[1])
    b.anchors['crest'] = np.array([0, top[1], top[0]])


def acc_horn(b, o):
    """A horn on the head at (a along head, up 0..1 of head height, side x in head widths)."""
    c, rx, ry, f = b.head_at(o['a'])
    up = o.get('up', 1.0)
    for s in ((1, -1) if o.get('pair') else (0,)):
        base = c + np.array([s * rx * o.get('x', 0.5), ry * up * 0.85, 0])
        d = np.asarray(o.get('dir', [0, 1, 0.3]), float) * [s if s else 1, 1, 1]
        d /= np.linalg.norm(d)
        side = 'mid' if s == 0 else ('far' if s > 0 else 'near')
        b.cone(base, base + d * o['len'], o.get('r', 0.1), o.get('part', 'horn'), side, 6.5 if side != 'far' else 3.6,
               bend=o.get('bend'))
        if side in ('mid', 'near'):
            b.anchors[o.get('name', 'horn')] = base + d * o['len'] * 0.7
    return


def acc_frill(b, o):
    """A frill rising from the back of the skull, angled up and back."""
    c, rx, ry, f = b.head_at(o.get('a', 0.12))
    w, h = o.get('w', 1.0), o.get('h', 1.0)
    ang = math.radians(o.get('angle', 55))
    v = np.array([0, math.sin(ang), -math.cos(ang)])
    org = c + np.array([0, ry * 0.4, 0])
    out = []
    n = 15
    cup = o.get('cup', 0.55)
    for k in range(n):
        t = math.pi * k / (n - 1)
        out.append((-w * math.cos(t), h * (0.25 + 0.75 * math.sin(t)), -cup * w * abs(math.cos(t)) ** 1.5))
    out = [(-w * 0.8, -h * 0.05, -cup * w * 0.8)] + out + [(w * 0.8, -h * 0.05, -cup * w * 0.8)]
    b.blade(org, [1, 0, 0], v, out, o.get('thick', 0.09), 'frill', 'mid', 3)
    # Spikes or knobs around the edge.
    for k, (sx, sy) in enumerate(o.get('spikes', [])):
        t = math.pi * sx
        base = org + np.array([-w * math.cos(t), 0, 0]) + v * h * (0.25 + 0.75 * math.sin(t))
        dirv = np.array([-math.cos(t) * 0.6, 0, 0]) + v * 1.0
        dirv /= np.linalg.norm(dirv)
        side = 'mid' if abs(math.cos(t)) < 0.2 else ('far' if -math.cos(t) > 0 else 'near')
        b.cone(base, base + dirv * sy, o.get('spike_r', 0.08), 'horn', side, 3.2 if side != 'near' else 6.2)
    b.anchors['frill'] = org + v * h * 0.7 + np.array([-w * 0.5, 0, 0])


def acc_wings(b, o):
    """Feathered arms: a flat feather vane hanging back from each arm (Microraptor, Archaeopteryx)."""
    for pts, side in ((getattr(b, 'arm_pts', None), 'near'), (getattr(b, 'arm_pts_far', None), 'far')):
        if pts is None:
            continue
        sj, el, wr, hand = pts
        L = o.get('len', 1.0)
        tip = hand + np.array([0, -0.05, 0.25 * L])
        out_pts = [sj, el, wr, tip]
        # Vane: from the arm line down/back by width.
        wv = o.get('w', 0.6)
        edge = [p + np.array([0, -wv * (0.25 + 0.15 * k / 3), -wv * (0.5 + 0.9 * k / 3)]) for k, p in enumerate(out_pts)]
        poly = [(q[2], q[1]) for q in out_pts] + [(q[2], q[1]) for q in edge[::-1]]
        x = (sj[0] + hand[0]) / 2
        b.blade([x, 0, 0], [0, 0, 1], [0, 1, 0], poly, o.get('thick', 0.05), 'feather', side, 0.6 if side == 'far' else 5.7)
    b.anchors['wings'] = np.asarray(b.anchors.get('arm', [0, 0, 0])) + np.array([-0.05, -0.2, -0.2])


def acc_tail_fan(b, o):
    """Feathers along the tail (flat fan in the horizontal plane) or at its tip."""
    z0 = -b.p['tail'] * o.get('t0', 0.4)
    z1 = -b.p['tail'] * 1.0 - o.get('extra', 0.3)
    w = o.get('w', 0.4)
    out = []
    for t in np.linspace(0, 1, 8):
        z = lerp(z0, z1, t)
        out.append((w * (0.3 + 0.7 * math.sin(math.pi * min(1, t * 1.2) / 2)), z))
    for t in np.linspace(1, 0, 8):
        z = lerp(z0, z1, t)
        out.append((-w * (0.3 + 0.7 * math.sin(math.pi * min(1, t * 1.2) / 2)), z))
    y = b.spine_at(lerp(z0, -b.p['tail'], 0.7))[1]
    pts = [(xx, zz) for xx, zz in out]
    # outline in (x, z) at height y following the tail roughly.
    b.blade([0, y, 0], [1, 0, 0], [0, 0, 1], pts, o.get('thick', 0.05), 'feather', 'mid', 1.5)
    b.anchors['tail_feathers'] = np.array([-w * 0.8, y, lerp(z0, z1, 0.6)])


def acc_fuzz(b, o):
    """A row of soft feather tufts along the neck and back (simple feathered look)."""
    z0, z1, n = o.get('z0', -1.0), o.get('z1', 3.0), o.get('n', 14)
    for i in range(n):
        z = lerp(z0, z1, i / max(1, n - 1))
        tp = b.top_at(z)
        d = np.array([0, 1, -0.8])
        d /= np.linalg.norm(d)
        b.cone(tp - d * 0.05, tp + d * o.get('h', 0.25), o.get('r', 0.07), o.get('part', 'feather'), 'mid', 1.4)
    b.anchors[o.get('anchor', 'plates')] = b.top_at(lerp(z0, z1, 0.5)) + np.array([0, o.get('h', 0.25) * 0.5, 0])


ACCESSORIES = dict(plates=acc_plates, spikes=acc_spikes, tail_spikes=acc_tail_spikes, club=acc_club,
                   osteoderms=acc_osteoderms, sail=acc_sail, crest=acc_crest, horn=acc_horn, frill=acc_frill,
                   wings=acc_wings, tail_fan=acc_tail_fan, fuzz=acc_fuzz)


def build(spec):
    plan = spec.get('plan', 'biped')
    b = biped(spec.get('body', {})) if plan == 'biped' else quadruped(spec.get('body', {}))
    for acc in spec.get('extras', []):
        ACCESSORIES[acc['kind']](b, acc)
    return b


# ----------------------------------------------------------------------------------------------
# SVG drawing (side-on, head on the right), made from the same primitives.


def hexrgb(h):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def shade(h, f):
    r, g, b_ = hexrgb(h)
    if f < 1:
        return '#%02x%02x%02x' % tuple(int(c * f) for c in (r, g, b_))
    return '#%02x%02x%02x' % tuple(int(c + (255 - c) * (f - 1)) for c in (r, g, b_))


def convex_hull(P):
    P = sorted(set(map(tuple, np.round(P, 3))))
    if len(P) < 3:
        return P

    def cross(o, a, b_):
        return (a[0] - o[0]) * (b_[1] - o[1]) - (a[1] - o[1]) * (b_[0] - o[0])
    lo, up = [], []
    for p in P:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(P):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def outline_2d(prim):
    """2D side-view outline (z, y) of a primitive."""
    if prim['type'] == 'tube':
        V, F, C = tube_mesh(prim, ring=16)
        P = C[:, [2, 1]]
        T = np.gradient(P, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
        N = np.stack([-T[:, 1], T[:, 0]], 1)
        nring = 16
        rings = V[:-2].reshape(-1, nring, 3)
        # Rings include the caps; match each ring to its nearest centre-line sample.
        left, right = [], []
        for rg in rings:
            c2 = rg[:, [2, 1]].mean(0)
            i = int(np.argmin(np.linalg.norm(P - c2, axis=1)))
            proj = rg[:, [2, 1]] @ N[i]
            left.append(rg[int(np.argmax(proj)), [2, 1]])
            right.append(rg[int(np.argmin(proj)), [2, 1]])
        pts = left + right[::-1]
        return np.array(pts)
    V, F = prim_mesh(prim)
    return np.array(convex_hull(V[:, [2, 1]]))


def rdp(P, eps):
    P = np.asarray(P)
    if len(P) < 3:
        return P
    a, b_ = P[0], P[-1]
    ab = b_ - a
    n = np.linalg.norm(ab)
    if n < 1e-9:
        d = np.linalg.norm(P - a, axis=1)
    else:
        d = np.abs(np.cross(ab, P - a)) / n
    i = int(np.argmax(d))
    if d[i] > eps:
        return np.vstack([rdp(P[:i + 1], eps)[:-1], rdp(P[i:], eps)])
    return np.array([a, b_])


def smooth_path(P):
    """Closed path through points using quadratic curves between midpoints."""
    P = np.asarray(P)
    n = len(P)
    mids = [(P[i] + P[(i + 1) % n]) / 2 for i in range(n)]
    d = 'M%.1f %.1f' % tuple(mids[-1])
    for i in range(n):
        d += ' Q%.1f %.1f %.1f %.1f' % (P[i][0], P[i][1], mids[i][0], mids[i][1])
    return d + ' Z'


def svg_drawing(b, spec, scale_to):
    """The self-made side-on picture: background, ground, then each primitive as a filled shape."""
    col = spec['colours']
    name = spec['name']
    prims = b.prims
    allP = np.vstack([outline_2d(p) for p in prims])
    zmin, zmax = allP[:, 0].min(), allP[:, 0].max()
    ymax = allP[:, 1].max()
    sc = min(560 / (zmax - zmin), 280 / max(0.1, ymax))
    ox = 320 - (zmin + zmax) / 2 * sc
    gy = 326

    def tr(P):
        return np.stack([ox + P[:, 0] * sc, gy - P[:, 1] * sc], 1)
    side = col['side']
    stroke = shade(col['back'], 0.45)
    fills = dict(body=side, limb=side, claw=col.get('claw', '#e8dcc0'), horn=col.get('horn', '#e8dcc0'), eye='#1d1712',
                 crest=col.get('accent', side), frill=col.get('frill', col.get('accent', side)),
                 plate=col.get('accent', side), sail=col.get('accent', side), spike=col.get('horn', '#e8dcc0'),
                 club=shade(col['back'], 0.9), osteoderm=col.get('armour', shade(col['back'], 1.15)),
                 feather=col.get('feather', side))
    order = sorted(range(len(prims)), key=lambda i: prims[i]['layer'])
    body = []
    for i in order:
        p = prims[i]
        P = tr(outline_2d(p))
        P = rdp(np.vstack([P, P[:1]]), 0.6)[:-1]
        f = fills.get(p['part'], side)
        if p['side'] == 'far' and p['part'] not in ('eye',):
            f = shade(f, 0.82)
        if p['part'] == 'eye':
            if p['side'] != 'near':
                continue
            c = P.mean(0)
            body.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#1d1712"/>' % (c[0], c[1], max(3.0, 0.5 * (P[:, 1].max() - P[:, 1].min()))))
            body.append('<circle cx="%.1f" cy="%.1f" r="1.6" fill="#ffffff"/>' % (c[0] + 1.2, c[1] - 1.2))
            continue
        sw = 3 if p['part'] == 'body' else 2
        body.append('<path d="%s" fill="%s" stroke="%s" stroke-width="%d" stroke-linejoin="round"/>' % (smooth_path(P), f, stroke, sw))
    # Mouth line.
    if getattr(b, 'mouth', None):
        pts = []
        for a in np.linspace(b.mouth['a0'], b.mouth['a1'] - 0.04, 6):
            c, rx, ry, fw = b.head_at(a)
            pts.append([c[2], c[1] - ry * b.mouth['drop']])
        M = tr(np.array(pts))
        body.append('<path d="M%s" fill="none" stroke="%s" stroke-width="2" stroke-linecap="round"/>' % (' L'.join('%.1f %.1f' % tuple(q) for q in M), stroke))
    title = f'{name}, side-on'
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-labelledby="title">',
           f'  <title id="title">{title}</title>',
           '  <rect width="640" height="360" fill="#f4ead5"/>',
           '  <ellipse cx="320" cy="%d" rx="%d" ry="12" fill="#d9c9a3"/>' % (gy + 4, int(min(290, (zmax - zmin) * sc * 0.5 + 20)))]
    out += ['  ' + s for s in body]
    out.append('</svg>')
    return '\n'.join(out) + '\n'
