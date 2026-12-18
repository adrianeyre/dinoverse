import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Creature } from '../../data/schema';
import { CreatureGrid } from '../../components/CreatureGrid';
import styles from './RegionPanel.module.css';

interface Props {
  heading: string;
  intro?: ReactNode;
  creatures: Creature[];
  /** Shown instead of the list when the region has no Creatures yet. */
  empty: ReactNode;
  backLabel: string;
  onBack: () => void;
}

/** A region's Creatures as linked cards, with a heading and a way back to the map. */
export function RegionPanel({ heading, intro, creatures, empty, backLabel, onBack }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the new content so keyboard and screen-reader users land on it.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: false });
  }, [heading]);

  return (
    <section className={styles.panel} aria-labelledby="region-heading">
      <div className={styles.top}>
        <h2 id="region-heading" ref={headingRef} tabIndex={-1} className={styles.heading}>
          {heading}
        </h2>
        <button type="button" className="secondary" onClick={onBack}>
          <ArrowLeft aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
          {backLabel}
        </button>
      </div>
      {intro}
      {creatures.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <CreatureGrid creatures={creatures} compact label={heading} />
      )}
    </section>
  );
}
