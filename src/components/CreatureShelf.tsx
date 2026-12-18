import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import type { Creature } from '../data/schema';
import { CreatureCard } from './CreatureCard';
import styles from './CreatureShelf.module.css';

const ICON = { 'aria-hidden': 'true', focusable: 'false', strokeWidth: 2.25 } as const;

/**
 * A row of Creature cards that scrolls sideways (DESIGN.md, Shelves): a title and one line about
 * what they share, Previous and Next buttons on a mouse, a swipe on touch, and "See all" leading
 * to Browse. The row is a plain list of links, so keyboard and screen reader users meet every
 * card in order, and focusing a card scrolls it into view.
 */
export function CreatureShelf({
  title,
  blurb,
  icon: Icon,
  creatures,
  seeAll,
  seeAllLabel,
}: {
  title: string;
  blurb: string;
  icon: LucideIcon;
  creatures: Creature[];
  seeAll: string;
  seeAllLabel: string;
}) {
  const headingId = useId();
  const row = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    // Right-to-left rows report a negative scrollLeft; the magnitude is what matters.
    const left = Math.abs(el.scrollLeft);
    setEdges({ start: left < 4, end: left + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    const el = row.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  const page = (direction: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    // Most of a screenful, so the last card of this page is the first card of the next.
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  return (
    <section className={styles.shelf} aria-labelledby={headingId}>
      <div className={styles.top}>
        <span className={styles.icon}>
          <Icon {...ICON} size={24} />
        </span>
        <div className={styles.titles}>
          <h3 id={headingId} className={styles.title}>
            {title}
          </h3>
          <p className={styles.blurb}>{blurb}</p>
        </div>
        <div className={styles.controls}>
          <button
            type="button"
            className={`secondary ${styles.arrow}`}
            aria-label={`Scroll ${title} back`}
            disabled={edges.start}
            onClick={() => page(-1)}
          >
            <ChevronLeft {...ICON} size={24} />
          </button>
          <button
            type="button"
            className={`secondary ${styles.arrow}`}
            aria-label={`Scroll ${title} on`}
            disabled={edges.end}
            onClick={() => page(1)}
          >
            <ChevronRight {...ICON} size={24} />
          </button>
          <Link to={seeAll} className={`button secondary ${styles.seeAll}`}>
            {seeAllLabel}
            <ArrowRight {...ICON} size={20} />
          </Link>
        </div>
      </div>
      <ul ref={row} className={styles.row} onScroll={measure} aria-labelledby={headingId}>
        {creatures.map((creature) => (
          <li key={creature.id} className={styles.item}>
            <CreatureCard creature={creature} />
          </li>
        ))}
      </ul>
    </section>
  );
}
