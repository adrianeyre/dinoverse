import { describe, expect, it } from 'vitest';
import { creatures, getCreature } from '../../../data';
import { distance, SNAP_DISTANCE, snapsInto, toFramePoint, tryBone } from './logic';
import { along, boxOf, smoothPath } from './shapes';
import {
  allSkeletons,
  bonesForLevel,
  boneName,
  getSkeleton,
  playableSkeletons,
  SKELETONS,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './skeletons';

describe('skeleton art', () => {
  it('has a skeleton for every Creature, each in the roster', () => {
    expect(SKELETONS.length).toBeGreaterThanOrEqual(3);
    expect(
      playableSkeletons()
        .map((s) => s.creatureId)
        .sort(),
    ).toEqual(creatures.map((c) => c.id).sort());
    for (const skeleton of allSkeletons()) expect(getCreature(skeleton.creatureId)).toBeDefined();
  });

  it('keeps the hand-drawn art for the four first skeletons', () => {
    for (const skeleton of SKELETONS) expect(getSkeleton(skeleton.creatureId)).toBe(skeleton);
  });

  it.each(allSkeletons().map((s) => [s.creatureId, s] as const))(
    '%s has named bones that fit in the frame',
    (_, skeleton) => {
      const ids = skeleton.bones.map((bone) => bone.id);
      expect(new Set(ids).size).toBe(ids.length);
      // Every space can be told apart by screen-reader users.
      const places = skeleton.bones.map((bone) => bone.where);
      expect(new Set(places).size).toBe(places.length);
      for (const bone of skeleton.bones) {
        expect(bone.label).not.toBe('');
        expect(bone.expertName).not.toBe('');
        expect(bone.explain).toMatch(/\.$/);
        expect(bone.hint).toMatch(/\.$/);
        expect(bone.box.x).toBeGreaterThanOrEqual(0);
        expect(bone.box.y).toBeGreaterThanOrEqual(0);
        expect(bone.box.x + bone.box.width).toBeLessThanOrEqual(VIEW_WIDTH);
        expect(bone.box.y + bone.box.height).toBeLessThanOrEqual(VIEW_HEIGHT);
      }
    },
  );

  it('uses about four bones at Easy and all of them at Expert', () => {
    for (const skeleton of allSkeletons()) {
      const easy = bonesForLevel(skeleton, 'easy');
      const expert = bonesForLevel(skeleton, 'expert');
      expect(easy.length).toBeGreaterThanOrEqual(3);
      expect(easy.length).toBeLessThanOrEqual(5);
      expect(expert.length).toBeGreaterThan(easy.length);
      expect(expert).toHaveLength(skeleton.bones.length);
    }
  });

  it('uses friendly names at Easy and proper names at Expert', () => {
    const thigh = getSkeleton('tyrannosaurus-rex')!.bones.find((bone) => bone.id === 'thigh')!;
    expect(boneName(thigh, 'easy')).toBe('Thigh bone');
    expect(boneName(thigh, 'expert')).toBe('Femur');
  });
});

describe('shapes', () => {
  it('draws smooth open and closed paths', () => {
    expect(
      smoothPath([
        [0, 0],
        [10, 0],
      ]),
    ).toBe('M0 0 L10 0');
    expect(
      smoothPath([
        [0, 0],
        [10, 10],
        [20, 0],
      ]),
    ).toBe('M0 0 Q10 10 15 5 L20 0');
    expect(
      smoothPath(
        [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
        true,
      ),
    ).toMatch(/^M5 5 Q0 0 5 0 .* Z$/);
  });

  it('spreads points evenly along a line', () => {
    expect(
      along(
        [
          [0, 0],
          [100, 0],
        ],
        3,
      ),
    ).toEqual([
      [0, 0],
      [50, 0],
      [100, 0],
    ]);
  });

  it('boxes shapes including their outline', () => {
    expect(boxOf([{ type: 'dot', at: [50, 50], r: 10 }])).toEqual({
      x: 37,
      y: 37,
      width: 26,
      height: 26,
    });
  });
});

describe('placing bones', () => {
  const rex = getSkeleton('tyrannosaurus-rex')!;
  const tail = rex.bones.find((bone) => bone.id === 'tail')!;
  const skull = rex.bones.find((bone) => bone.id === 'skull')!;

  it('snaps a bone in when it is dropped near its place, more generously at Easy', () => {
    expect(snapsInto(tail.centre, tail, 'expert')).toBe(true);
    const nearby: [number, number] = [tail.centre[0] + 100, tail.centre[1]];
    expect(snapsInto(nearby, tail, 'easy')).toBe(true);
    expect(snapsInto(nearby, tail, 'expert')).toBe(false);
    expect(snapsInto(skull.centre, tail, 'easy')).toBe(false);
    expect(SNAP_DISTANCE.easy).toBeGreaterThan(SNAP_DISTANCE.expert);
    expect(distance([0, 0], [3, 4])).toBe(5);
  });

  it('turns a screen point into a point in the frame', () => {
    const rect = { left: 10, top: 20, width: 320, height: 180 };
    expect(toFramePoint({ x: 10, y: 20 }, rect)).toEqual([0, 0]);
    expect(toFramePoint({ x: 170, y: 110 }, rect)).toEqual([320, 180]);
  });

  it('matches a bone to its own space only, with a kind hint otherwise', () => {
    expect(tryBone(tail, tail, 'easy')).toEqual({
      fits: true,
      message: 'Yes! You put the tail bones in the right place.',
    });
    expect(tryBone(tail, tail, 'expert').message).toMatch(
      /^Yes! You put the tail vertebrae in the right place\. Tail/,
    );
    const miss = tryBone(tail, skull, 'easy');
    expect(miss.fits).toBe(false);
    expect(miss.message).toBe(
      'Not quite! That looks like a tail bone. Tail bones go at the back to balance the head.',
    );
    expect(miss.message).not.toMatch(/wrong/i);
  });
});
