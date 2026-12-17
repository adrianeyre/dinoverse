import { describe, expect, it } from 'vitest';
import { getCreature } from '../../../data';
import { paintSchema } from '../../../data/schema';
import { classifyPoint, knownColours, restPart } from './regions';

const rex = getCreature('tyrannosaurus-rex')!;
const paint = rex.paint!;

describe('paint-by-part regions (C2)', () => {
  it('gives the T. rex a valid paint block', () => {
    expect(paintSchema.safeParse(paint).success).toBe(true);
    expect(paint.parts.map((part) => part.id)).toEqual(['head', 'legs', 'arms', 'tail', 'body']);
  });

  it('puts each life Hotspot in the matching part', () => {
    const at = (id: string) => rex.hotspots.find((hotspot) => hotspot.id === id)!.position;
    expect(classifyPoint(paint, at('teeth'))).toBe('head');
    expect(classifyPoint(paint, at('arms'))).toBe('arms');
    expect(classifyPoint(paint, at('legs'))).toBe('legs');
    expect(classifyPoint(paint, at('tail'))).toBe('tail');
  });

  it('gives everything else to the part without boxes', () => {
    expect(restPart(paint).id).toBe('body');
    expect(classifyPoint(paint, [0, 3, 1])).toBe('body');
    expect(classifyPoint(paint, [100, 100, 100])).toBe('body');
  });

  it('drops colours for parts the Creature does not have', () => {
    expect(knownColours(paint, { head: '#d64545', wings: '#3a6fd1' })).toEqual({
      head: '#d64545',
    });
  });
});
