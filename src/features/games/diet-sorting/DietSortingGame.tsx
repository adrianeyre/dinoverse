import { Beef, Leaf, Search, Utensils, type LucideIcon } from 'lucide-react';
import { useId, useMemo, useRef, useState } from 'react';
import { assetUrl, creatures as allCreatures } from '../../../data';
import { cardImage } from '../../../data/derived';
import type { Creature } from '../../../data/schema';
import { seededRandom } from '../../quiz/generate';
import { useDrag } from '../drag';
import type { GameProps } from '../types';
import {
  BINS,
  TEETH,
  binFor,
  dealCards,
  hintMessage,
  sortedMessage,
  teethClue,
  teethOf,
  type BinId,
} from './logic';
import styles from './DietSorting.module.css';

const nameOf = (creature: Creature) => creature.nickname ?? creature.name;

/** The icon beside each basket's label. */
const BIN_ICONS: Record<BinId, LucideIcon> = { plants: Leaf, meat: Beef, both: Utensils };

interface Props extends GameProps {
  /** The Creatures to sort from. Defaults to the whole roster. */
  roster?: Creature[];
  seed?: number;
}

/**
 * Diet Sorting (PRD §8.6 G4): drag each Creature card into the Plant-eater, Meat-eater or
 * Eats both basket, or tap the card and then tap the basket. Teeth pictures are the clue.
 */
export function DietSorting({ level, complete, roster = allCreatures, seed }: Props) {
  const [cards] = useState(() =>
    dealCards(roster, level, seededRandom(seed ?? Math.floor(Math.random() * 2 ** 31))),
  );
  const [sorted, setSorted] = useState<Record<BinId, string[]>>({ plants: [], meat: [], both: [] });
  const [selected, setSelected] = useState<string | null>(null);
  const [teethOpen, setTeethOpen] = useState<Set<string>>(() => new Set());
  const [message, setMessage] = useState('');
  const [nudged, setNudged] = useState<string | null>(null);
  const done = useRef(false);
  const instructionsId = useId();

  const sortedIds = useMemo(() => new Set(Object.values(sorted).flat()), [sorted]);
  const remaining = cards.filter((card) => !sortedIds.has(card.id));
  const byId = (id: string) => cards.find((card) => card.id === id);

  const place = (itemId: string | null, binId: BinId) => {
    const creature = itemId ? byId(itemId) : undefined;
    if (!creature || sortedIds.has(creature.id)) {
      setMessage('Tap a Creature card first, then tap its basket.');
      return;
    }
    setSelected(null);
    if (binFor(creature.diet) !== binId) {
      setMessage(hintMessage(creature, level));
      setTeethOpen((open) => new Set(open).add(creature.id));
      setNudged(creature.id);
      return;
    }
    setNudged(null);
    const next = { ...sorted, [binId]: [...sorted[binId], creature.id] };
    setSorted(next);
    setMessage(sortedMessage(creature, level));
    if (remaining.length === 1 && !done.current) {
      done.current = true;
      complete({
        summary:
          level === 'easy'
            ? `You sorted all ${cards.length} Creatures by what they ate!`
            : `You sorted all ${cards.length} Creatures into plant-eaters, meat-eaters and omnivores!`,
      });
    }
  };

  const { dragProps, draggingId } = useDrag((itemId, targetId) => {
    if (targetId && BINS.some((bin) => bin.id === targetId)) place(itemId, targetId as BinId);
  });

  const toggleTeeth = (id: string) =>
    setTeethOpen((open) => {
      const next = new Set(open);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectedCreature = selected ? byId(selected) : undefined;

  return (
    <div className={styles.game}>
      <p id={instructionsId} className={styles.instructions}>
        {level === 'easy'
          ? 'Drag each Creature to its basket, or tap it and then tap the basket.'
          : 'Drag each Creature card to the basket for its diet, or tap the card and then tap the basket. Stuck? Look at the teeth.'}
      </p>
      <p className={styles.progress}>
        Sorted {cards.length - remaining.length} of {cards.length}
      </p>

      <div className={styles.bins}>
        {BINS.map((bin) => {
          const BinIcon = BIN_ICONS[bin.id];
          return (
            <section
              key={bin.id}
              className={`${styles.bin} ${draggingId ? styles.binReady : ''}`}
              data-drop-target={bin.id}
              aria-labelledby={`${instructionsId}-${bin.id}`}
            >
              <button
                type="button"
                id={`${instructionsId}-${bin.id}`}
                className={styles.binButton}
                aria-label={
                  selectedCreature
                    ? `Put ${nameOf(selectedCreature)} in the ${bin.label} basket`
                    : `${bin.label} basket`
                }
                onClick={() => place(selected, bin.id)}
              >
                <BinIcon aria-hidden="true" focusable="false" strokeWidth={2.25} size={24} />
                <span>{bin.label}</span>
                {level === 'expert' && <span className={styles.term}>({bin.term})</span>}
              </button>
              <img
                src={assetUrl(TEETH[bin.teeth].file)}
                alt={`Example teeth: ${TEETH[bin.teeth].alt.toLowerCase()}`}
                className={styles.binTeeth}
                width={200}
                height={120}
              />
              {sorted[bin.id].length > 0 ? (
                <ul className={styles.sortedList} aria-label={`In the ${bin.label} basket`}>
                  {sorted[bin.id].map((id) => (
                    <li key={id}>{nameOf(byId(id)!)}</li>
                  ))}
                </ul>
              ) : (
                <p className={styles.empty}>Empty</p>
              )}
            </section>
          );
        })}
      </div>

      <p role="status" className={styles.feedback}>
        {message}
      </p>

      <ul className={styles.cards} aria-label="Creatures to sort">
        {remaining.map((creature) => {
          const name = nameOf(creature);
          const teeth = TEETH[teethOf(creature)];
          const open = teethOpen.has(creature.id);
          return (
            <li
              key={creature.id}
              className={`${styles.card} ${nudged === creature.id ? styles.nudge : ''}`}
              onAnimationEnd={() => setNudged(null)}
            >
              <button
                type="button"
                {...dragProps(creature.id)}
                className={styles.pick}
                aria-pressed={selected === creature.id}
                aria-describedby={instructionsId}
                onClick={() => {
                  setSelected(selected === creature.id ? null : creature.id);
                  setMessage(
                    selected === creature.id
                      ? ''
                      : `You picked ${name}. Now tap the basket for what it ate.`,
                  );
                }}
              >
                <img
                  src={assetUrl(cardImage(creature))}
                  alt=""
                  width={480}
                  height={270}
                  draggable={false}
                />
                <span className={styles.name}>{name}</span>
              </button>
              <button
                type="button"
                className={`secondary ${styles.teethToggle}`}
                aria-expanded={open}
                aria-label={`Look at the teeth of ${name}`}
                onClick={() => toggleTeeth(creature.id)}
              >
                <Search aria-hidden="true" focusable="false" strokeWidth={2.25} size={18} />
                Teeth
              </button>
              {open && (
                <figure className={styles.teeth}>
                  <img src={assetUrl(teeth.file)} alt={teeth.alt} width={200} height={120} />
                  <figcaption>{teethClue(creature, level)}</figcaption>
                </figure>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function DietSortingGame(props: GameProps) {
  return <DietSorting {...props} />;
}
