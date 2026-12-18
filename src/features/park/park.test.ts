import { describe, expect, it } from 'vitest';
import { creatures } from '../../data';
import { makeCreature } from '../../test/fixtures';
import {
  GROUND,
  HALF_WIDTH,
  ZONES,
  blockedMessage,
  drawOrder,
  freeSpot,
  newKey,
  nudge,
  placedMessage,
  settle,
  zoneAt,
  zoneRuleFor,
} from './park';

describe('zoneRuleFor', () => {
  it('keeps plant-eaters in the meadow and meat- and fish-eaters in the enclosure', () => {
    expect(zoneRuleFor('herbivore')).toBe('meadow');
    expect(zoneRuleFor('carnivore')).toBe('enclosure');
    expect(zoneRuleFor('piscivore')).toBe('enclosure');
    expect(zoneRuleFor('omnivore')).toBe('either');
  });

  it('has a rule for every Creature in the roster', () => {
    for (const creature of creatures) expect(zoneRuleFor(creature.diet)).toBeDefined();
  });
});

describe('zoneAt', () => {
  it('finds the meadow, the fence and the enclosure', () => {
    expect(zoneAt(0.1)).toBe('meadow');
    expect(zoneAt(0.6)).toBe('fence');
    expect(zoneAt(0.9)).toBe('enclosure');
  });
});

describe('settle', () => {
  it('keeps a carnivore out of the herbivore meadow, moving it into the enclosure', () => {
    const result = settle('carnivore', 0.2, 0.5);
    expect(result.zone).toBe('enclosure');
    expect(result.refused).toBe(true);
    expect(result.x).toBeGreaterThanOrEqual(ZONES.enclosure.left + HALF_WIDTH);
  });

  it('moves a herbivore dropped in the enclosure back to the meadow', () => {
    const result = settle('herbivore', 0.9, 0.5);
    expect(result).toMatchObject({ zone: 'meadow', refused: true });
    expect(result.x).toBeLessThanOrEqual(ZONES.meadow.right - HALF_WIDTH);
  });

  it('accepts a Creature dropped in its own zone where it was dropped', () => {
    expect(settle('herbivore', 0.3, 0.5)).toEqual({
      x: 0.3,
      y: 0.5,
      zone: 'meadow',
      refused: false,
    });
  });

  it('lets an omnivore choose either zone', () => {
    expect(settle('omnivore', 0.3, 0.5).zone).toBe('meadow');
    expect(settle('omnivore', 0.8, 0.5).zone).toBe('enclosure');
    expect(settle('omnivore', 0.8, 0.5).refused).toBe(false);
  });

  it('moves a Creature dropped on the fence off it without calling it refused', () => {
    expect(settle('omnivore', 0.57, 0.5).zone).toBe('meadow');
    expect(settle('omnivore', 0.63, 0.5).zone).toBe('enclosure');
    expect(settle('carnivore', 0.57, 0.5)).toMatchObject({ zone: 'enclosure', refused: false });
  });

  it('keeps Creatures on the ground', () => {
    expect(settle('herbivore', 0.3, 0).y).toBe(GROUND.top);
    expect(settle('herbivore', 0.3, 1).y).toBe(GROUND.bottom);
  });
});

describe('freeSpot', () => {
  it('picks a spot inside the zone, away from Creatures already there', () => {
    const first = freeSpot('meadow', []);
    expect(zoneAt(first.x)).toBe('meadow');
    const second = freeSpot('meadow', [first]);
    expect(second).not.toEqual(first);
    expect(Math.hypot(second.x - first.x, second.y - first.y)).toBeGreaterThan(0.2);
    expect(zoneAt(freeSpot('enclosure', [first]).x)).toBe('enclosure');
  });
});

describe('nudge', () => {
  const at = (x: number, y = 0.5) => ({ key: 'k', creatureId: 'c', x, y });

  it('moves a Creature by a step inside its zone', () => {
    const result = nudge(at(0.3), 0.04, 0);
    expect(result.placement.x).toBeCloseTo(0.34);
    expect(result.blocked).toBeNull();
  });

  it('is stopped by the fence from either side', () => {
    expect(nudge(at(ZONES.meadow.right - HALF_WIDTH), 0.04, 0)).toMatchObject({
      blocked: 'fence',
      zone: 'meadow',
    });
    expect(nudge(at(ZONES.enclosure.left + HALF_WIDTH), -0.04, 0)).toMatchObject({
      blocked: 'fence',
      zone: 'enclosure',
    });
  });

  it('is stopped by the edges of the park', () => {
    expect(nudge(at(HALF_WIDTH), -0.04, 0).blocked).toBe('edge');
    expect(nudge(at(0.3, GROUND.bottom), 0, 0.04).blocked).toBe('edge');
  });
});

describe('newKey and drawOrder', () => {
  it('makes unique keys so a Creature can be placed twice', () => {
    expect(newKey('rex', [])).toBe('rex-1');
    expect(newKey('rex', [{ key: 'rex-1' }, { key: 'rex-2' }])).toBe('rex-3');
  });

  it('draws Creatures further back first', () => {
    const order = drawOrder([
      { key: 'a', y: 0.9 },
      { key: 'b', y: 0.4 },
    ]);
    expect(order.map((p) => p.key)).toEqual(['b', 'a']);
  });
});

describe('messages', () => {
  const rex = makeCreature({ id: 'rex', name: 'Tyrannosaurus rex', nickname: 'T. rex' });
  const trike = makeCreature({ id: 'trike', name: 'Triceratops', diet: 'herbivore' });

  it('explains kindly why a carnivore lives behind the fence', () => {
    expect(placedMessage(rex, settle('carnivore', 0.2, 0.5), 'easy')).toBe(
      'T. rex eats meat, so it lives behind the fence. That keeps the plant-eaters safe.',
    );
  });

  it('cheers when a Creature lands where it was put', () => {
    expect(placedMessage(trike, settle('herbivore', 0.2, 0.5), 'easy')).toBe(
      'Triceratops is in the Plant-eater meadow!',
    );
  });

  it('explains the fence when the arrow keys reach it', () => {
    expect(blockedMessage(rex, 'enclosure', 'fence', 'easy')).toBe(
      'The fence keeps T. rex in the Meat-eater enclosure.',
    );
    expect(blockedMessage(rex, 'enclosure', 'edge', 'expert')).toBe(
      'T. rex has reached the edge of the park.',
    );
  });
});
