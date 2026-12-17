/**
 * Skeletons drawn from a body plan, so every Creature can be dug up in Fossil Dig (G1) and built
 * in Build a Dinosaur (G2), not only the four with hand-drawn art. The plans live in
 * src/data/skeleton-plans.json, written by scripts/models/blender/procedural/skeleton_plans.py
 * from the same proportions as each Creature's 3D model.
 *
 * A plan is in body units (about 10 from nose to tail): z points forward, y up and the feet
 * stand on y = 0. The bones are built in those units and then scaled to fit the 640×360 frame,
 * head on the right, like the hand-drawn skeletons.
 */
import plansJson from '../../../data/skeleton-plans.json';
import type { Creature } from '../../../data/schema';
import { bone, COMMON, VIEW_HEIGHT, VIEW_WIDTH, type Skeleton } from './bone-kit';
import type { Point, Shape } from './shapes';

type Body = Record<string, number>;

export type Feature =
  | { kind: 'crest'; outline: [number, number][] }
  | { kind: 'horn'; a: number; len: number; up: number; dir: [number, number] }
  | { kind: 'frill'; w: number; h: number; angle: number }
  | {
      kind: 'plates';
      z0: number;
      z1: number;
      n: number;
      h: number;
      profile: string;
      spike: boolean;
    }
  | { kind: 'spikes'; points: [number, number, number, number][] }
  | { kind: 'osteoderms'; z0: number; z1: number; spiky: boolean }
  | { kind: 'sail'; z0: number; z1: number; h: number; peak: number; hump: boolean }
  | { kind: 'club'; t: number; w: number }
  | { kind: 'tail_spikes'; t0: number; dt: number; pairs: number; len: number };

export interface SkeletonPlan {
  plan: 'biped' | 'quad' | 'pterosaur';
  body: Body;
  features: Feature[];
}

export const SKELETON_PLANS = plansJson as unknown as Record<string, SkeletonPlan>;

/** Room left round the skeleton inside the frame. */
const MARGIN = 26;
const GROUND = VIEW_HEIGHT - MARGIN;

/** A shape in body units, with its line width or radius in frame units worked out later. */
type Proto =
  | { type: 'stroke'; points: Point[]; width: number }
  | { type: 'fill'; points: Point[] }
  | { type: 'dot'; at: Point; r: number }
  | { type: 'hole'; at: Point; r: number };

const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];
const scale = (a: Point, k: number): Point => [a[0] * k, a[1] * k];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rad = (deg: number) => (deg * Math.PI) / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The height of a line through `path` (sorted by z) at `z`. */
function heightAt(path: readonly Point[], z: number): number {
  const sorted = [...path].sort((a, b) => a[0] - b[0]);
  if (z <= sorted[0]![0]) return sorted[0]![1];
  for (let i = 0; i < sorted.length - 1; i++) {
    const [az, ay] = sorted[i]!;
    const [bz, by] = sorted[i + 1]!;
    if (z <= bz) return bz === az ? ay : ay + ((by - ay) * (z - az)) / (bz - az);
  }
  return sorted[sorted.length - 1]![1];
}

/** Evenly spaced points along a path. */
function along(path: readonly Point[], count: number): Point[] {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1]));
  const total = lengths.reduce((sum, n) => sum + n, 0);
  return Array.from({ length: count }, (_, k) => {
    let distance = count === 1 ? 0 : (total * k) / (count - 1);
    for (let i = 0; i < lengths.length; i++) {
      const length = lengths[i]!;
      if (distance <= length || i === lengths.length - 1) {
        const t = length === 0 ? 0 : Math.min(1, distance / length);
        return [
          lerp(path[i]![0], path[i + 1]![0], t),
          lerp(path[i]![1], path[i + 1]![1], t),
        ] as Point;
      }
      distance -= length;
    }
    return path[0]!;
  });
}

/** The body-plan shape of one Creature: joints and lines in body units. */
function frame(plan: SkeletonPlan) {
  const b = plan.body;
  const quad = plan.plan !== 'biped';
  const H = b.hip!;
  const T = b.torso!;
  const S = quad ? b.shoulder! : H + 0.05 + T * Math.sin(rad(b.torso_tilt ?? 0));
  const shoulder: Point = [quad ? T : T * Math.cos(rad(b.torso_tilt ?? 0)), S];
  const bulk = b.bulk ?? 1;
  const depth = quad ? (b.depth ?? 1) : bulk;
  const tail = b.tail!;
  const droop = b.tail_droop ?? 0.4;
  const tailPath: Point[] = [1, 0.8, 0.6, 0.4, 0.2, 0.06].map((t) => [
    -tail * t,
    H + 0.1 - droop * t ** 1.5,
  ]);
  const midBack: Point = [shoulder[0] * 0.45, (H + S) / 2 + (b.back_arch ?? 0) * 0.5 + 0.1];
  const spine: Point[] = [[0, H + 0.12], midBack, [shoulder[0], S + 0.1]];
  const neckDir: Point = [Math.cos(rad(b.neck_angle!)), Math.sin(rad(b.neck_angle!))];
  const neckBase = add(shoulder, [0, 0.1]);
  const neckEnd = add(neckBase, scale(neckDir, b.neck!));
  const neckMid = add(add(neckBase, scale(neckDir, b.neck! * 0.5)), [0.05, 0.06]);
  const headH = b.head_h!;
  const tilt = rad(b.head_tilt ?? -10);
  const u: Point = [Math.cos(tilt), Math.sin(tilt)];
  const v: Point = [-Math.sin(tilt), Math.cos(tilt)];
  const headBase = add(neckEnd, [-headH * 0.25, headH * 0.1]);
  /** A point on the head: `a` from the back of the skull (0) to the snout (1), `h` in head heights. */
  const headAt = (a: number, h: number): Point =>
    add(add(headBase, scale(u, a * b.head!)), scale(v, h * headH));
  // The top of the back and tail, for plates, spikes and sails.
  const topline: Point[] = [
    ...tailPath.map(([z, y], i) => [z, y + 0.1 + 0.25 * (i / (tailPath.length - 1))] as Point),
    [0, H + 0.12 + 0.55 * depth],
    [midBack[0], midBack[1] + 0.55 * depth],
    [shoulder[0], S + 0.1 + 0.5 * depth],
  ];
  return {
    b,
    quad,
    H,
    T,
    S,
    shoulder,
    bulk,
    depth,
    tail,
    tailPath,
    spine,
    neck: [neckBase, neckMid, neckEnd] as Point[],
    headAt,
    topline,
  };
}

const BELLY_WORDS: Record<string, string> = {
  carnivore: 'sharp teeth for biting meat',
  piscivore: 'lots of pointed teeth for catching slippery fish',
  herbivore: 'teeth or a beak for nipping and chewing plants',
  omnivore: 'a mouth for eating both plants and small animals',
};

/** Draws the bones of one Creature from its plan. */
function bonesFor(creature: Creature, plan: SkeletonPlan) {
  const f = frame(plan);
  const { b, quad, H, shoulder } = f;
  const pterosaur = plan.plan === 'pterosaur';
  const has = (kind: Feature['kind']) => plan.features.some((x) => x.kind === kind);
  const parts: { id: string; protos: Proto[]; text: Parameters<typeof bone>[1]; easy: boolean }[] =
    [];

  // Tail: vertebrae getting smaller towards the tip.
  const tailDots = along(f.tailPath.slice().reverse(), pterosaur ? 3 : 11);
  parts.push({
    id: 'tail',
    protos: tailDots.map((at, i, all) => ({
      type: 'dot',
      at,
      r: lerp(0.3, 0.12, i / Math.max(1, all.length - 1)),
    })),
    text: pterosaur
      ? {
          ...COMMON.tail,
          label: 'Tiny tail',
          explain: 'Pteranodon had only a very short tail.',
          looksLike: 'a tiny tail',
          hint: 'The tiny tail goes right at the back.',
        }
      : COMMON.tail,
    easy: true,
  });

  // A club or spikes at the end of the tail.
  const tailEnd: Proto[] = [];
  for (const x of plan.features) {
    if (x.kind === 'club') {
      const at: Point = [-f.tail * x.t, heightAt(f.tailPath, -f.tail * x.t)];
      tailEnd.push({
        type: 'fill',
        points: [
          add(at, [x.w * 1.1, 0]),
          add(at, [0, x.w * 0.6]),
          add(at, [-x.w * 1.1, 0]),
          add(at, [0, -x.w * 0.6]),
        ],
      });
    }
    if (x.kind === 'tail_spikes') {
      for (let i = 0; i < x.pairs; i++) {
        const z = -f.tail * (x.t0 + i * x.dt);
        const at: Point = [z, heightAt(f.tailPath, z) + 0.1];
        tailEnd.push({
          type: 'stroke',
          points: [at, add(at, [-x.len * 0.6, x.len * 0.8])],
          width: 0.1,
        });
      }
    }
  }
  if (tailEnd.length) {
    const club = has('club');
    parts.push({
      id: club ? 'tail-club' : 'tail-spikes',
      protos: tailEnd,
      text: {
        label: club ? 'Tail club' : 'Tail spikes',
        expertName: club ? 'Tail club (osteoderms)' : 'Thagomizer (tail spikes)',
        explain: club
          ? 'The tail club was made of big bony lumps joined together, for swinging at enemies.'
          : 'Bony spikes at the end of the tail could be swung at a hungry meat-eater.',
        looksLike: club ? 'a tail club' : 'some tail spikes',
        hint: club
          ? 'The club goes at the very end of the tail.'
          : 'Tail spikes go near the tip of the tail.',
        where: 'at the tip of the tail',
      },
      easy: false,
    });
  }

  // Back and ribs.
  const ribs: Proto[] = [{ type: 'stroke', points: f.spine, width: 0.2 }];
  const ribCount = 5;
  const floor = Math.min(H, f.S) * (quad ? 0.5 : 0.45);
  for (let i = 0; i < ribCount; i++) {
    const z = lerp(0.35, shoulder[0] * 0.92, i / (ribCount - 1));
    const top = heightAt(f.spine, z) - 0.05;
    const depth = Math.min(
      f.depth * (0.75 + 0.3 * Math.sin((Math.PI * i) / (ribCount - 1))),
      top - floor,
    );
    ribs.push({
      type: 'stroke',
      points: [
        [z, top],
        [z + 0.15, top - depth * 0.55],
        [z - 0.05, top - depth],
      ],
      width: 0.11,
    });
  }
  parts.push({ id: 'ribs', protos: ribs, text: COMMON.ribs, easy: true });

  // Plates, spikes, bony armour or a sail along the back.
  const back: Proto[] = [];
  let backKind: 'plates' | 'spikes' | 'armour' | 'sail' | undefined;
  for (const x of plan.features) {
    if (x.kind === 'plates') {
      backKind ??= x.spike ? 'spikes' : 'plates';
      for (let i = 0; i < x.n; i++) {
        const t = i / Math.max(1, x.n - 1);
        const z = lerp(x.z0, x.z1, t);
        const h =
          x.h *
          (x.profile === 'arch'
            ? Math.sin(Math.PI * (0.15 + 0.7 * t))
            : x.profile === 'down'
              ? 1 - 0.6 * t
              : 0.4 + 0.6 * t);
        const base: Point = [z, heightAt(f.topline, z) - 0.05];
        back.push(
          x.spike
            ? { type: 'stroke', points: [base, add(base, [-h * 0.25, h])], width: 0.1 }
            : {
                type: 'fill',
                points: [
                  add(base, [h * 0.3, 0]),
                  add(base, [h * 0.22, h * 0.5]),
                  add(base, [0, h]),
                  add(base, [-h * 0.25, h * 0.45]),
                  add(base, [-h * 0.3, 0]),
                ],
              },
        );
      }
    }
    if (x.kind === 'spikes') {
      backKind ??= 'spikes';
      for (const [z, y, z2, y2] of x.points) {
        back.push({
          type: 'stroke',
          points: [
            [z, y],
            [z2, y2],
          ],
          width: 0.1,
        });
      }
    }
    if (x.kind === 'osteoderms') {
      backKind ??= 'armour';
      const count = Math.max(4, Math.round(Math.abs(x.z0 - x.z1) / 0.45));
      for (const [z] of along(
        [
          [x.z0, 0],
          [x.z1, 0],
        ],
        count,
      )) {
        const at: Point = [z, heightAt(f.topline, z) + 0.05];
        back.push(
          x.spiky
            ? { type: 'stroke', points: [at, add(at, [-0.05, 0.22])], width: 0.09 }
            : { type: 'dot', at, r: 0.14 },
        );
      }
    }
    if (x.kind === 'sail') {
      backKind ??= 'sail';
      const top: Point[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const z = lerp(x.z0, x.z1, t);
        const rise = x.hump
          ? Math.exp(-(((t - x.peak) / 0.18) ** 2))
          : Math.sin(
              Math.PI *
                clamp(
                  t < x.peak ? t / (2 * x.peak) : 0.5 + (0.5 * (t - x.peak)) / (1 - x.peak),
                  0,
                  1,
                ),
            );
        top.push([z, heightAt(f.topline, z) + x.h * Math.max(0.05, rise)]);
      }
      back.push({
        type: 'fill',
        points: [
          ...top,
          [x.z1, heightAt(f.topline, x.z1) - 0.1],
          [x.z0, heightAt(f.topline, x.z0) - 0.1],
        ],
      });
      // The tall spines that hold the sail up.
      for (const [z, y] of along(top, 6).slice(1, -1)) {
        back.push({
          type: 'stroke',
          points: [
            [z, heightAt(f.topline, z)],
            [z, y - 0.05],
          ],
          width: 0.06,
        });
      }
    }
  }
  if (back.length && backKind) {
    const words = {
      plates: {
        label: 'Back plates',
        expertName: 'Dermal plates',
        explain:
          'The plates grew in the skin, not on the bones, and may have been for showing off.',
        looksLike: 'some back plates',
        hint: 'Plates stand up along the top of the back.',
      },
      spikes: {
        label: 'Spikes',
        expertName: 'Bony spikes',
        explain: 'Bony spikes made the Creature hard to bite and may have helped it show off.',
        looksLike: 'some spikes',
        hint: 'Spikes stick up from the top of the back.',
      },
      armour: {
        label: 'Bony armour',
        expertName: 'Osteoderms',
        explain: 'Osteoderms are bony lumps that grew in the skin, like a coat of armour.',
        looksLike: 'some bony armour',
        hint: 'The armour goes along the top of the back.',
      },
      sail: {
        label: 'Sail',
        expertName: 'Tall neural spines',
        explain: 'Very tall spines on the backbone held up a sail or hump of skin.',
        looksLike: 'a sail',
        hint: 'The sail stands up along the top of the back.',
      },
    }[backKind];
    parts.push({
      id: backKind === 'armour' ? 'armour' : backKind,
      protos: back,
      text: { ...words, where: 'along the top of the back' },
      easy: false,
    });
  }

  // Hips.
  const k = f.quad ? f.depth : f.bulk;
  parts.push({
    id: 'hips',
    protos: [
      {
        type: 'fill',
        points: [
          [-0.5 * k, H + 0.2],
          [0.45 * k, H + 0.25],
          [0.55 * k, H - 0.05],
          [0.2 * k, H - 0.55 * k],
          [-0.15 * k, H - 0.5 * k],
          [-0.5 * k, H - 0.05],
        ],
      },
    ],
    text: { ...COMMON.hips, where: 'at the top of the back leg' },
    easy: false,
  });

  // Back leg, in two bones.
  const knee: Point = quad ? [0.18 * H, 0.5 * H] : [0.28 * H, 0.52 * H];
  const ankle: Point = quad ? [-0.04 * H, 0.12 * H] : [-0.08 * H, 0.16 * H];
  const legWidth = quad ? 0.3 : 0.24;
  parts.push({
    id: 'thigh',
    protos: [
      { type: 'stroke', points: [[0.05, H - 0.1], add(knee, [0.02, 0.05])], width: legWidth },
    ],
    text: {
      ...COMMON.backLeg,
      label: 'Thigh bone',
      expertName: 'Femur',
      looksLike: 'a thigh bone',
      hint: 'The thigh bone goes just under the hips.',
      where: 'in the top half of the back leg',
    },
    easy: true,
  });
  const toe: Point = [ankle[0] + (quad ? 0.35 : 0.45) * H * 0.6, 0.02];
  parts.push({
    id: 'shin',
    protos: [
      { type: 'stroke', points: [knee, ankle, [ankle[0] + 0.02, 0.04]], width: legWidth * 0.8 },
      { type: 'stroke', points: [[ankle[0] - 0.1, 0.03], toe], width: 0.12 },
    ],
    text: {
      ...COMMON.backLeg,
      label: 'Lower leg and foot',
      expertName: 'Tibia and foot bones',
      explain: 'The tibia is the shin bone. Toe bones spread the weight on the ground.',
      looksLike: 'a lower leg and foot',
      hint: 'The lower leg goes under the thigh bone, down to the ground.',
      where: 'at the bottom of the back leg',
    },
    easy: false,
  });

  // Front leg, arm or wing.
  if (pterosaur) {
    // Folded on the ground: the long wing finger runs back up along the arm.
    const elbow = add(shoulder, [-0.25, 0.75]);
    const wrist = add(shoulder, [0.55, -0.9]);
    parts.push({
      id: 'wing',
      protos: [
        { type: 'stroke', points: [shoulder, elbow, wrist, [wrist[0] + 0.1, 0.03]], width: 0.16 },
        { type: 'stroke', points: [wrist, add(elbow, [-0.35, b.arm! * 0.25])], width: 0.1 },
      ],
      text: {
        ...COMMON.frontLeg,
        label: 'Wing bones',
        expertName: 'Wing bones and long fourth finger',
        explain:
          'A pterosaur wing was skin stretched from one very long finger to the body and legs.',
        looksLike: 'a wing',
        hint: 'The wing bones fold up at the front of the body.',
        where: 'folded at the front of the body',
      },
      easy: false,
    });
  } else if (quad) {
    const top: Point = [shoulder[0], f.S - 0.15];
    const elbow: Point = [shoulder[0] - 0.12 * f.S, 0.5 * f.S];
    parts.push({
      id: 'front-leg',
      protos: [
        { type: 'stroke', points: [top, elbow, [shoulder[0] + 0.02, 0.05]], width: 0.26 },
        {
          type: 'stroke',
          points: [
            [shoulder[0] - 0.08, 0.03],
            [shoulder[0] + 0.25, 0.03],
          ],
          width: 0.12,
        },
      ],
      text: COMMON.frontLeg,
      easy: false,
    });
  } else {
    const arm = b.arm ?? 1;
    const top = add(shoulder, [0.05, -0.35 * f.bulk]);
    const elbow = add(top, [0.1 * arm, -0.45 * arm]);
    const hand = add(elbow, [0.4 * arm, -0.12 * arm]);
    const claw = clamp((b.hand_claw ?? 1) * 0.25, 0.15, 0.8);
    parts.push({
      id: 'arm',
      protos: [
        { type: 'stroke', points: [top, elbow, hand], width: 0.12 },
        { type: 'stroke', points: [hand, add(hand, [claw * 0.6, -claw * 0.8])], width: 0.07 },
      ],
      text: {
        ...COMMON.frontLeg,
        label: 'Arm',
        expertName: 'Humerus and arm',
        explain: 'It walked on its back legs, so its arms and clawed hands were free for grabbing.',
        looksLike: 'an arm',
        hint: 'The arm goes at the front of the chest.',
        where: 'at the front of the chest',
      },
      easy: false,
    });
  }

  // Neck.
  const neckCount = clamp(Math.round(b.neck! / 0.35), 3, 14);
  parts.push({
    id: 'neck',
    protos: along(f.neck, neckCount).map((at, i) => ({
      type: 'dot',
      at,
      r: lerp(0.24, 0.17, i / Math.max(1, neckCount - 1)),
    })),
    text:
      b.neck! > 2.5
        ? {
            ...COMMON.neck,
            label: 'Long neck',
            explain: 'A very long neck let it reach plants that other animals could not.',
            looksLike: 'a long neck',
            hint: 'The long neck goes between the body and the head.',
          }
        : COMMON.neck,
    easy: false,
  });

  // Skull, with any crest, horns or frill.
  const at = f.headAt;
  const hump = b.skull_hump ?? 0;
  const skull: Proto[] = [];
  /** The height of the top of the skull at `a`, in head heights, so crests and horns sit on it. */
  const skullTop = (a: number) =>
    heightAt(
      [
        [-0.04, 0.3],
        [0.2, 0.55 + hump],
        [0.55, 0.45 + hump * 0.5],
        [0.85, 0.25],
        [1.0, 0.05],
      ],
      a,
    );
  for (const x of plan.features) {
    if (x.kind === 'frill') {
      const org = at(0.1, 0.2);
      const dir: Point = [-Math.cos(rad(x.angle)), Math.sin(rad(x.angle))];
      const side: Point = [dir[1], -dir[0]];
      const h = x.h * b.head! * 0.55;
      skull.push({
        type: 'fill',
        points: [
          add(org, scale(side, -0.15)),
          add(add(org, scale(dir, h * 0.9)), scale(side, -x.w * 0.25)),
          add(org, scale(dir, h * 1.05)),
          add(add(org, scale(dir, h * 0.85)), scale(side, x.w * 0.3)),
          add(org, scale(side, 0.25)),
        ],
      });
    }
    if (x.kind === 'crest') {
      skull.push({
        type: 'fill',
        points: x.outline.map(([a, h]) => at(a, skullTop(clamp(a, 0, 1)) - 0.12 + h * 1.5)),
      });
    }
    if (x.kind === 'horn') {
      const base = at(x.a, skullTop(x.a) * clamp(x.up, 0.2, 1) - 0.05);
      const n = Math.hypot(x.dir[0], x.dir[1]) || 1;
      skull.push({
        type: 'stroke',
        points: [base, add(base, [(x.dir[0] / n) * x.len * 1.4, (x.dir[1] / n) * x.len * 1.4])],
        width: 0.09,
      });
    }
  }
  const outline: Point[] = [
    at(-0.04, 0.3),
    at(0.2, 0.55 + hump),
    at(0.55, 0.45 + hump * 0.5),
    at(0.85, 0.25),
    at(1.0, 0.05),
    at(0.98, -0.15),
    at(0.75, -0.32),
    at(0.4, -0.45),
    at(0.08, -0.45),
    at(-0.06, -0.1),
  ];
  skull.push(
    { type: 'fill', points: outline },
    { type: 'stroke', points: [at(0.08, -0.62), at(0.5, -0.66), at(0.93, -0.28)], width: 0.08 },
    { type: 'hole', at: at(0.24, 0.16), r: 0.12 },
  );
  if (b.head! > 1.2) skull.push({ type: 'hole', at: at(0.5, 0.02), r: 0.1 });
  if (b.head! > 1.6) skull.push({ type: 'hole', at: at(0.78, 0.05), r: 0.05 });
  const extras = [
    has('horn') ? 'horns' : '',
    has('frill') ? 'a frill' : '',
    has('crest') ? 'a crest' : '',
  ].filter(Boolean);
  parts.push({
    id: 'skull',
    protos: skull,
    text: {
      ...COMMON.skull,
      explain: `The skull holds the brain and the eyes. ${creature.name} had ${
        BELLY_WORDS[creature.diet] ?? 'a mouth for eating'
      }${extras.length ? `, and ${extras.join(' and ')}` : ''}.`,
    },
    easy: true,
  });

  return parts;
}

/** Turns body units into the 640×360 frame and makes the bones. */
function place(parts: ReturnType<typeof bonesFor>): Skeleton['bones'] {
  const points: Point[] = [];
  for (const part of parts) {
    for (const p of part.protos) {
      if (p.type === 'dot' || p.type === 'hole') points.push(p.at);
      else points.push(...p.points);
    }
  }
  const zs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs);
  const top = Math.max(...ys);
  const bottom = Math.min(0, ...ys);
  const s = Math.min(
    (VIEW_WIDTH - 2 * MARGIN) / (z1 - z0),
    (VIEW_HEIGHT - 2 * MARGIN) / (top - bottom),
  );
  const left = (VIEW_WIDTH - (z1 - z0) * s) / 2;
  const groundY = GROUND + bottom * s;
  const map = ([z, y]: Point): Point => [
    Math.round((left + (z - z0) * s) * 10) / 10,
    Math.round((groundY - y * s) * 10) / 10,
  ];
  // Line widths and dot sizes follow the scale, within limits that stay easy to see and tap.
  const width = (w: number) => clamp(Math.round(w * s), 4, 20);
  const radius = (r: number) => clamp(Math.round(r * s), 3, 13);
  return parts.map((part) =>
    bone(
      part.id,
      part.text,
      part.protos.map((p): Shape => {
        if (p.type === 'stroke')
          return { type: 'stroke', points: p.points.map(map), width: width(p.width) };
        if (p.type === 'fill') return { type: 'fill', points: p.points.map(map) };
        return { type: p.type, at: map(p.at), r: radius(p.r) };
      }),
      { easy: part.easy },
    ),
  );
}

/** A skeleton for a Creature with a body plan, or undefined when it has none. */
export function generateSkeleton(creature: Creature): Skeleton | undefined {
  const plan = SKELETON_PLANS[creature.id];
  if (!plan) return undefined;
  return { creatureId: creature.id, bones: place(bonesFor(creature, plan)) };
}
