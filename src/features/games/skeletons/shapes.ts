/**
 * Tiny drawing kit for the self-drawn skeleton art. Every bone is a list of simple shapes in the
 * common 640×360 viewBox (the same frame as the Creature drawings, side-on, head on the right).
 * Shapes keep their points, so a bone's box can be worked out without measuring the DOM.
 */
export type Point = readonly [number, number];

export type Shape =
  /** A bone shaft: a thick, round-ended line through the points. */
  | { type: 'stroke'; points: Point[]; width: number }
  /** A flat bone such as a skull, hip or plate: a smooth closed shape through the points. */
  | { type: 'fill'; points: Point[] }
  /** One round bone, such as a vertebra. */
  | { type: 'dot'; at: Point; r: number }
  /** A hole in a bone, such as an eye socket. */
  | { type: 'hole'; at: Point; r: number };

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Room for the outline drawn round every bone. */
const OUTLINE = 3;

const round = (n: number) => Math.round(n * 10) / 10;
const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const xy = (p: Point) => `${round(p[0])} ${round(p[1])}`;

/**
 * A smooth path through the points. Each curve stays inside the points' outline, so the points
 * alone give a safe box for the shape.
 */
export function smoothPath(points: readonly Point[], closed = false): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${xy(points[0]!)}`;
  if (closed) {
    const last = points[points.length - 1]!;
    let d = `M${xy(mid(last, points[0]!))}`;
    points.forEach((point, i) => {
      const next = points[(i + 1) % points.length]!;
      d += ` Q${xy(point)} ${xy(mid(point, next))}`;
    });
    return `${d} Z`;
  }
  if (points.length === 2) return `M${xy(points[0]!)} L${xy(points[1]!)}`;
  let d = `M${xy(points[0]!)}`;
  for (let i = 1; i < points.length - 1; i++) {
    d += ` Q${xy(points[i]!)} ${xy(mid(points[i]!, points[i + 1]!))}`;
  }
  return `${d} L${xy(points[points.length - 1]!)}`;
}

/** Points spread evenly along a line through `path`. */
export function along(path: readonly Point[], count: number): Point[] {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1]));
  const total = lengths.reduce((sum, n) => sum + n, 0);
  return Array.from({ length: count }, (_, k) => {
    let distance = count === 1 ? 0 : (total * k) / (count - 1);
    for (let i = 0; i < lengths.length; i++) {
      const length = lengths[i]!;
      if (distance <= length || i === lengths.length - 1) {
        const t = length === 0 ? 0 : Math.min(1, distance / length);
        const a = path[i]!;
        const b = path[i + 1]!;
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as Point;
      }
      distance -= length;
    }
    return path[0]!;
  });
}

/** A row of vertebrae along a line, getting smaller from `r0` to `r1`. */
export function chain(path: readonly Point[], count: number, r0: number, r1: number): Shape[] {
  return along(path, count).map((at, i) => ({
    type: 'dot',
    at,
    r: count === 1 ? r0 : r0 + ((r1 - r0) * i) / (count - 1),
  }));
}

/** The height of a line through `path` at `x`. */
export function yAt(path: readonly Point[], x: number): number {
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i]!;
    const [bx, by] = path[i + 1]!;
    if (x >= Math.min(ax, bx) && x <= Math.max(ax, bx)) {
      return bx === ax ? ay : ay + ((by - ay) * (x - ax)) / (bx - ax);
    }
  }
  return path[x < path[0]![0] ? 0 : path.length - 1]![1];
}

/** A backbone with curved ribs hanging from it. */
export function ribcage(spine: Point[], xs: number[], depth: (x: number) => number): Shape[] {
  return [
    { type: 'stroke', points: spine, width: 12 },
    ...xs.map((x): Shape => {
      const top = yAt(spine, x) + 4;
      const length = depth(x);
      return {
        type: 'stroke',
        points: [
          [x, top],
          [x + 9, top + length * 0.55],
          [x - 3, top + length],
        ],
        width: 7,
      };
    }),
  ];
}

/** A leg bone ending in a flat foot on the ground. */
export function leg(points: Point[], width: number, foot = 0): Shape[] {
  const end = points[points.length - 1]!;
  return [
    { type: 'stroke', points, width },
    ...(foot
      ? [
          {
            type: 'stroke',
            points: [
              [end[0] - foot * 0.35, end[1] + 3],
              [end[0] + foot * 0.65, end[1] + 3],
            ],
            width: 8,
          } satisfies Shape,
        ]
      : []),
  ];
}

/** The smallest box round all the shapes, including their outlines. */
export function boxOf(shapes: readonly Shape[]): Box {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const add = (p: Point, pad: number) => {
    x0 = Math.min(x0, p[0] - pad);
    y0 = Math.min(y0, p[1] - pad);
    x1 = Math.max(x1, p[0] + pad);
    y1 = Math.max(y1, p[1] + pad);
  };
  for (const shape of shapes) {
    if (shape.type === 'stroke') shape.points.forEach((p) => add(p, shape.width / 2 + OUTLINE));
    else if (shape.type === 'fill') shape.points.forEach((p) => add(p, OUTLINE));
    else add(shape.at, shape.r + OUTLINE);
  }
  return { x: round(x0), y: round(y0), width: round(x1 - x0), height: round(y1 - y0) };
}
