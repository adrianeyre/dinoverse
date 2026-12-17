import type { Creature } from '../../data/schema';
import { creatures } from '../../data';
import { chooseModelFile } from '../../lib/performance';

/** Creatures with a Fossil model and labelled bones, T. rex first. */
export function skeletonCreatures(all: Creature[] = creatures): Creature[] {
  return all
    .filter((creature) => creature.models.fossil && (creature.bones?.length ?? 0) > 0)
    .sort((a, b) =>
      a.id === 'tyrannosaurus-rex'
        ? -1
        : b.id === 'tyrannosaurus-rex'
          ? 1
          : a.name.localeCompare(b.name),
    );
}

/** The sharpest Fossil file the device should load. */
export function skeletonModelFile(
  fossil: NonNullable<Creature['models']['fossil']>,
  light: boolean,
): string {
  if (!light && fossil.hd) return fossil.hd;
  return chooseModelFile(fossil, light);
}
