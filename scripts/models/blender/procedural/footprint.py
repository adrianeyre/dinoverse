"""
Self-made footprint drawings (viewBox 0 0 200 220, one fill colour, like the hand-drawn ones) for
the procedural Creatures. The shape comes from the foot type; small seeded changes keep prints of
the same type from looking identical.

Usage: python3 footprint.py <kind> <seed> <out.svg> "<alt text>"
Kinds: theropod, bird, ornithopod, prosauropod, sauropod, hadrosaur, quad
"""
import math
import random
import sys

FILL = '#6b4f2e'


def toe(cx, cy, length, width, angle, claw=False):
    """A toe as a rounded path from the heel pad outwards, pointing at `angle` degrees (0 = up)."""
    a = math.radians(angle)
    dx, dy = math.sin(a), -math.cos(a)
    px, py = -dy, dx
    tipx, tipy = cx + dx * length, cy + dy * length
    w = width / 2
    if claw:
        cl = width * 0.9
        return ('M{:.1f} {:.1f} Q{:.1f} {:.1f} {:.1f} {:.1f} L{:.1f} {:.1f} L{:.1f} {:.1f} Q{:.1f} {:.1f} {:.1f} {:.1f} Z'.format(
            cx + px * w, cy + py * w,
            cx + px * w + dx * length * 0.6, cy + py * w + dy * length * 0.6,
            tipx + px * w * 0.5, tipy + py * w * 0.5,
            tipx + dx * cl, tipy + dy * cl,
            tipx - px * w * 0.5, tipy - py * w * 0.5,
            cx - px * w + dx * length * 0.6, cy - py * w + dy * length * 0.6,
            cx - px * w, cy - py * w))
    return ('M{:.1f} {:.1f} L{:.1f} {:.1f} A{:.1f} {:.1f} 0 0 0 {:.1f} {:.1f} L{:.1f} {:.1f} Z'.format(
        cx + px * w, cy + py * w, tipx + px * w, tipy + py * w, w, w, tipx - px * w, tipy - py * w, cx - px * w, cy - py * w))


def svg(kind, seed, alt):
    r = random.Random(seed)
    j = lambda v, k=0.08: v * (1 + r.uniform(-k, k))  # noqa: E731
    parts = []
    if kind in ('theropod', 'bird', 'ornithopod'):
        spread = j({'theropod': 26, 'bird': 34, 'ornithopod': 30}[kind])
        ln = j({'theropod': 92, 'bird': 84, 'ornithopod': 66}[kind])
        wd = j({'theropod': 20, 'bird': 14, 'ornithopod': 30}[kind])
        claw = kind != 'ornithopod'
        hx, hy = 100, 168
        parts.append('<ellipse cx="100" cy="{:.0f}" rx="{:.0f}" ry="{:.0f}"/>'.format(hy, wd * 1.1, wd * 0.95))
        for a, k in ((-spread, 0.82), (0, 1.0), (spread, 0.82)):
            parts.append('<path d="{}"/>'.format(toe(hx, hy, ln * k, wd, a, claw)))
        if kind == 'bird':
            parts.append('<path d="{}"/>'.format(toe(hx, hy + 8, 30, 10, 180, True)))
    elif kind == 'prosauropod':
        hx, hy = 100, 160
        parts.append('<ellipse cx="100" cy="{:.0f}" rx="{:.0f}" ry="{:.0f}"/>'.format(hy, j(36), j(32)))
        for a, k in ((-38, 0.6), (-13, 0.9), (12, 1.0), (36, 0.8)):
            parts.append('<path d="{}"/>'.format(toe(hx, hy - 10, j(70) * k, j(22), a, True)))
    elif kind == 'sauropod':
        parts.append('<path d="M60 150 C58 110 142 110 140 150 C140 196 122 210 100 210 C78 210 60 196 60 150 Z"/>')
        for k, a in enumerate((-30, -10, 10)):
            parts.append('<path d="{}"/>'.format(toe(84 + k * 14, 124, j(22), 12, a, True)))
        parts.append('<path d="M62 70 C70 46 130 46 138 70 C132 82 120 76 100 76 C80 76 68 82 62 70 Z"/>')
    elif kind == 'hadrosaur':
        parts.append('<ellipse cx="100" cy="176" rx="{:.0f}" ry="26"/>'.format(j(34)))
        for a, k in ((-30, 0.85), (0, 1.0), (30, 0.85)):
            parts.append('<path d="{}"/>'.format(toe(100, 170, j(58) * k, j(34), a)))
        parts.append('<path d="M74 64 C78 46 122 46 126 64 C118 74 82 74 74 64 Z"/>')
    else:  # quad: ceratopsians, stegosaurs, armoured dinosaurs
        parts.append('<path d="M66 160 C66 128 134 128 134 160 C134 196 118 210 100 210 C82 210 66 196 66 160 Z"/>')
        for k, a in enumerate((-32, -11, 11, 32)):
            parts.append('<ellipse cx="{:.0f}" cy="{:.0f}" rx="11" ry="17" transform="rotate({} {:.0f} {:.0f})"/>'.format(
                72 + k * 19, 124 - (8 if k in (1, 2) else 0), a, 72 + k * 19, 124 - (8 if k in (1, 2) else 0)))
        parts.append('<ellipse cx="100" cy="62" rx="{:.0f}" ry="16"/>'.format(j(28)))
        for k in range(5):
            parts.append('<circle cx="{:.0f}" cy="{:.0f}" r="6"/>'.format(72 + k * 14, 40 - (6 if k in (1, 2, 3) else 0)))
    head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" role="img" aria-label="{}">'.format(alt.replace('"', "'"))
    return '\n'.join([head, '  <g fill="{}">'.format(FILL)] + ['    ' + p for p in parts] + ['  </g>', '</svg>']) + '\n'


if __name__ == '__main__':
    kind, seed, out, alt = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
    open(out, 'w').write(svg(kind, seed, alt))
