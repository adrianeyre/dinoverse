import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Eraser, PersonStanding, X } from 'lucide-react';
import { assetUrl } from '../../data';
import { cardImage } from '../../data/derived';
import type { Creature } from '../../data/schema';
import { MAX_LINEUP, metres, softBreaks } from './lineup';
import type { LineupSort } from './references';
import styles from './Lineup.module.css';

const ICON = { size: 20, strokeWidth: 2.25, 'aria-hidden': 'true', focusable: 'false' } as const;

const numberFormat = new Intl.NumberFormat('en-GB');

/** The measure the lineup is sorted by, so each card says why it stands where it does. */
const measure = (creature: Creature, sort: LineupSort) =>
  sort === 'length'
    ? `${metres(creature.size.lengthM)} long`
    : sort === 'height'
      ? `${metres(creature.size.heightM)} tall`
      : `${numberFormat.format(creature.size.weightKg)} kg`;

/**
 * "Your lineup": the grown-up (always there, for scale) and each chosen Creature as a small card
 * with a Remove button, in the same order as the stage. Removing one moves focus to its neighbour,
 * or to the heading when the lineup is empty, so keyboard users never lose their place.
 */
export function LineupTray({
  lineup,
  sort,
  grownUpHeightM,
  onRemove,
  onClear,
  addButton,
  children,
}: {
  /** The chosen Creatures, already sorted as on the stage. */
  lineup: Creature[];
  sort: LineupSort;
  grownUpHeightM: number;
  onRemove: (id: string) => void;
  onClear: () => void;
  /** The "Add Creatures" button on a small screen, where the picker is a dialog. */
  addButton?: ReactNode;
  /** Shown under the cards: the quick lineups. */
  children?: ReactNode;
}) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const removeButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusNext = useRef<string | 'heading' | null>(null);
  const ids = lineup.map((creature) => creature.id).join(',');

  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    focusNext.current = null;
    const button = target === 'heading' ? null : removeButtons.current.get(target);
    (button ?? heading.current)?.focus();
  }, [ids]);

  const remove = (index: number) => {
    const creature = lineup[index];
    if (!creature) return;
    const neighbour = lineup[index + 1] ?? lineup[index - 1];
    focusNext.current = neighbour ? neighbour.id : 'heading';
    onRemove(creature.id);
  };

  return (
    <section className={`panel ${styles.tray}`} aria-labelledby={`${id}-title`}>
      <div className={styles.trayHeader}>
        <div className={styles.trayTitle}>
          <h2 id={`${id}-title`} ref={heading} tabIndex={-1}>
            Your lineup
          </h2>
          <p className={styles.count}>
            {lineup.length} of {MAX_LINEUP} Creatures
          </p>
        </div>
        <div className={styles.trayActions}>
          {addButton}
          <button
            type="button"
            className={`secondary ${styles.chip}`}
            disabled={lineup.length === 0}
            onClick={() => {
              focusNext.current = 'heading';
              onClear();
            }}
          >
            <Eraser {...ICON} />
            Clear all
          </button>
        </div>
      </div>

      <ul className={styles.trayList}>
        <li className={`${styles.mini} ${styles.fixed}`}>
          <span className={styles.miniArt}>
            <PersonStanding size={24} strokeWidth={2.25} aria-hidden="true" focusable="false" />
          </span>
          <span className={styles.tileText}>
            <span className={styles.tileName}>Grown-up</span>
            <span className={styles.tileMeta}>{metres(grownUpHeightM)} tall, always here</span>
          </span>
        </li>
        {lineup.map((creature, index) => {
          const name = creature.nickname ?? creature.name;
          return (
            <li key={creature.id} className={styles.mini}>
              <img
                src={assetUrl(cardImage(creature))}
                alt=""
                className={styles.thumb}
                loading="lazy"
                width={480}
                height={270}
              />
              <span className={styles.tileText}>
                <span className={styles.tileName}>
                  {/* The soft hyphen is only for the eye, so the spoken name stays whole. */}
                  <span aria-hidden="true">{softBreaks(name)}</span>
                  <span className="visually-hidden">{name}</span>
                </span>
                <span className={styles.tileMeta}>{measure(creature, sort)}</span>
              </span>
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove ${name}`}
                title={`Remove ${name}`}
                ref={(element) => {
                  if (element) removeButtons.current.set(creature.id, element);
                  else removeButtons.current.delete(creature.id);
                }}
                onClick={() => remove(index)}
              >
                <span className={styles.removeDot}>
                  <X size={18} strokeWidth={2.25} aria-hidden="true" focusable="false" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {lineup.length === 0 && (
        <p className={styles.empty}>
          No Creatures yet. Add some to see how big they were next to a grown-up.
        </p>
      )}
      {children && <div className={styles.trayExtra}>{children}</div>}
    </section>
  );
}
