import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { Egg, Map as MapIcon, Search } from 'lucide-react';
import { Link } from 'react-router';
import { creatures, periods } from '../../data';
import { ERAS, type Era } from '../../data/derived';
import { CreatureGrid } from '../../components/CreatureGrid';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { useSavedState } from '../../lib/storage/store';
import {
  EXTINCTION_TEXT,
  TIMELINE_END,
  TIMELINE_START,
  aliveAt,
  busiestTime,
  creaturesInEra,
  eraAt,
  eraOfPeriod,
  eraRanges,
  fractionOf,
  isEndOfCretaceous,
  periodAt,
  timeAtFraction,
  type Range,
} from './timeline';
import styles from './TimelinePage.module.css';

type Filter = Era | 'all';

const WHOLE: Range = { from: TIMELINE_START, to: TIMELINE_END };
const ERA_RANGES = eraRanges(periods);
const rangeOf = (filter: Filter) => (filter === 'all' ? WHOLE : ERA_RANGES[filter]);
/** The scrubber moves in whole million years inside the range. */
const ends = (range: Range) => ({ oldest: Math.floor(range.from), newest: Math.ceil(range.to) });
const pct = (fraction: number) => `${Math.min(1, Math.max(0, fraction)) * 100}%`;

/** The interactive timeline (#71, PRD §8.4 T1 and T4). */
export function TimelinePage() {
  const level = useSavedState((state) => state.settings.level);
  const [filter, setFilter] = useState<Filter>('all');
  const [mya, setMya] = useState(() => busiestTime(creatures, WHOLE));
  const inputRef = useRef<HTMLInputElement>(null);
  const dragging = useRef(false);

  const range = rangeOf(filter);
  const { oldest, newest } = ends(range);
  const inView = useMemo(
    () => (filter === 'all' ? creatures : creaturesInEra(creatures, periods, filter)),
    [filter],
  );
  const alive = aliveAt(creatures, mya);
  const period = periodAt(periods, mya);
  const timeText = `${mya} million years ago`;
  const valueText = period ? `${timeText}, ${period.name}` : timeText;

  const chooseFilter = (next: Filter) => {
    setFilter(next);
    const nextRange = rangeOf(next);
    const pool = next === 'all' ? creatures : creaturesInEra(creatures, periods, next);
    const start = busiestTime(pool, nextRange);
    const { oldest: o, newest: n } = ends(nextRange);
    setMya(Math.min(o, Math.max(n, start)));
  };

  const moveTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    setMya(timeAtFraction(range, (event.clientX - box.left) / box.width));
  };

  // The bar shows eras across the whole timeline, or one era's sub-periods when filtered.
  const segments =
    filter === 'all'
      ? ERAS.map((era) => ({
          id: era,
          label: era,
          from: ERA_RANGES[era].from,
          to: ERA_RANGES[era].to,
          era,
        }))
      : periods
          .filter((p) => eraOfPeriod(p) === filter)
          .map((p) => ({
            id: p.id,
            label: p.name.replace(filter, '').trim(),
            from: p.fromMya,
            to: p.toMya,
            era: filter,
          }));

  const emptyEra = filter !== 'all' && inView.length === 0;

  return (
    <>
      <h1>Timeline</h1>
      <p className={styles.lead}>
        {level === 'easy'
          ? 'Slide back in time to see who lived when.'
          : 'Dinosaurs lived for over 180 million years, across three periods: the Triassic, the Jurassic and the Cretaceous. Slide through time to see which Creatures were alive together.'}
      </p>

      <div className={styles.filters} role="group" aria-label="Show a period">
        {(['all', ...ERAS] as Filter[]).map((option) => {
          const count =
            option === 'all' ? creatures.length : creaturesInEra(creatures, periods, option).length;
          return (
            <button
              key={option}
              type="button"
              className={filter === option ? '' : 'secondary'}
              aria-pressed={filter === option}
              onClick={() => chooseFilter(option)}
            >
              {option === 'all' ? 'All' : option}
              <span className={styles.badge}>
                <span className="visually-hidden">, </span>
                {count}
                <span className="visually-hidden"> {count === 1 ? 'Creature' : 'Creatures'}</span>
              </span>
            </button>
          );
        })}
      </div>

      <section className={styles.panel} aria-labelledby="time-heading">
        <h2 id="time-heading" className={styles.time}>
          <span>{timeText}</span>
          {period && <span className={styles.periodName}>{period.name}</span>}
        </h2>

        <div
          className={styles.bar}
          aria-hidden="true"
          data-testid="timeline-bar"
          onPointerDown={(event) => {
            dragging.current = true;
            event.currentTarget.setPointerCapture?.(event.pointerId);
            moveTo(event);
            inputRef.current?.focus({ preventScroll: true });
          }}
          onPointerMove={(event) => {
            if (dragging.current) moveTo(event);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
        >
          {segments.map((segment) => (
            <div
              key={segment.id}
              className={`${styles.segment} ${styles[segment.era.toLowerCase()]}`}
              style={{
                left: pct(fractionOf(range, segment.from)),
                width: pct((segment.from - segment.to) / (range.from - range.to)),
              }}
            >
              <span className={styles.segmentLabel}>{segment.label}</span>
            </div>
          ))}
          <div className={styles.trails}>
            {inView.map((creature) => {
              const from = Math.min(range.from, creature.mya.from);
              const to = Math.max(range.to, creature.mya.to);
              return (
                <span
                  key={creature.id}
                  className={styles.trail}
                  style={{
                    left: pct(fractionOf(range, from)),
                    width: `max(6px, ${pct((from - to) / (range.from - range.to))})`,
                  }}
                />
              );
            })}
          </div>
          <span className={styles.thumb} style={{ left: pct(fractionOf(range, mya)) }} />
        </div>

        <label htmlFor="timeline-scrubber" className={styles.sliderLabel}>
          Travel through time
        </label>
        <input
          ref={inputRef}
          id="timeline-scrubber"
          className={styles.slider}
          type="range"
          min={-oldest}
          max={-newest}
          step={1}
          value={-mya}
          aria-valuetext={valueText}
          onChange={(event) => setMya(-Number(event.target.value))}
        />
        <div className={styles.scale} aria-hidden="true">
          <span>{oldest} million years ago</span>
          <span>{newest} million years ago</span>
        </div>
        {range.to <= TIMELINE_END && !isEndOfCretaceous(mya) && (
          <button
            type="button"
            className={`secondary ${styles.jump}`}
            onClick={() => setMya(TIMELINE_END)}
          >
            Go to the end of the Cretaceous
          </button>
        )}
      </section>

      {isEndOfCretaceous(mya) && (
        <section className={styles.extinction} aria-labelledby="extinction-heading">
          <span className={styles.extinctionPicture} aria-hidden="true">
            🐦
          </span>
          <div>
            <h2 id="extinction-heading">The end of the dinosaur time</h2>
            <p>{EXTINCTION_TEXT[level]}</p>
            <ReadAloudButton text={EXTINCTION_TEXT[level]} />
          </div>
        </section>
      )}

      <section aria-labelledby="alive-heading" className={styles.alive}>
        <h2 id="alive-heading">{level === 'easy' ? 'Who lived then?' : `Alive ${timeText}`}</h2>
        {emptyEra ? (
          <p className={styles.empty}>
            <Egg aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            <span>
              No {filter} Creatures have joined the Dinoverse yet. More are on the way, so check
              back soon!
            </span>
          </p>
        ) : alive.length === 0 ? (
          <p className={styles.empty}>
            <Search aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            <span>
              None of our Creatures lived at exactly this time. Slide to a stripe on the timeline to
              find some.
            </span>
          </p>
        ) : (
          <CreatureGrid
            creatures={alive}
            compact
            label={`Creatures alive ${timeText}${eraAt(periods, mya) ? `, in the ${eraAt(periods, mya)}` : ''}`}
          />
        )}
      </section>

      <p className={styles.more}>
        <Link to="/fossil-map" className="button secondary">
          <MapIcon aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
          Where were fossils found?
        </Link>
      </p>
    </>
  );
}
