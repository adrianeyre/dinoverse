import { useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  Bone,
  ArrowRight,
  BookOpen,
  Brush,
  CircleQuestionMark,
  Compass,
  Egg,
  Flame,
  Gamepad2,
  Hourglass,
  LayoutGrid,
  MapPinned,
  Medal,
  Microscope,
  MountainSnow,
  Printer,
  ShieldCheck,
  Trees,
} from 'lucide-react';
import { assetUrl, creatures, regions } from '../data';
import { cardImage } from '../data/derived';
import { CreatureShelf } from '../components/CreatureShelf';
import { homeShelves } from './home-shelves';
import { useSavedState } from '../lib/storage/store';
import { dinoOfTheDay } from '../features/collection/dino-of-the-day';
import { streakMessage } from '../features/collection/streak';
import { WorldMap } from '../features/world/WorldMap';
import { RegionPanel } from '../features/world/RegionPanel';
import { RegionList } from '../features/world/RegionList';
import { creatureCount, creaturesByRegion } from '../features/world/regions';
import { useAmbientSound } from '../features/world/ambient';
import styles from './HomePage.module.css';

const QUICK_LINKS = [
  { to: '/quiz', icon: CircleQuestionMark, label: 'Quizzes' },
  { to: '/games', icon: Gamepad2, label: 'Games' },
  { to: '/collection', icon: Medal, label: 'My Collection' },
  { to: '/journal', icon: BookOpen, label: 'My Journal' },
  { to: '/park', icon: Trees, label: 'My Dino Park' },
  { to: '/create', icon: Brush, label: 'Design a dinosaur' },
  { to: '/volcano', icon: MountainSnow, label: 'Volcano Maker' },
  { to: '/skeleton', icon: Bone, label: 'Skeleton explorer' },
  { to: '/timeline', icon: Hourglass, label: 'Timeline' },
  { to: '/fossil-map', icon: MapPinned, label: 'Where were fossils found?' },
  { to: '/about-science', icon: Microscope, label: 'About the science' },
  { to: '/printables', icon: Printer, label: 'Printables' },
] as const;

/** Home (#70, PRD §6 step 1, §11.1): the Dinoverse world map, quick links and a greeting. */
export function HomePage() {
  const name = useSavedState((state) => state.settings.name);
  const level = useSavedState((state) => state.settings.level);
  const streak = useSavedState((state) => state.progress.streak);
  const [params, setParams] = useSearchParams();
  const regionButtons = useRef(new Map<string, HTMLButtonElement>());

  const grouped = creaturesByRegion(creatures, regions);
  const selected = grouped.find((entry) => entry.region.id === params.get('region'));
  const today = dinoOfTheDay(creatures);

  // Phase 7b: optional ambient sound for the region being explored attaches here.
  useAmbientSound(selected?.region.id ?? null);

  const select = (id: string | null) =>
    setParams(id ? { region: id } : {}, { preventScrollReset: true });

  const back = () => {
    const id = selected?.region.id;
    select(null);
    if (id) requestAnimationFrame(() => regionButtons.current.get(id)?.focus());
  };

  return (
    <>
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.heroCard}>
          <div className={styles.heroIntro}>
            <p className={styles.eyebrow}>Explore · Learn · Play</p>
            <h1 id="home-title">{name ? `Welcome, Explorer ${name}!` : 'Welcome to Dinoverse!'}</h1>
            <p className={styles.tagline}>
              {level === 'easy'
                ? 'Meet real dinosaurs in 3D. Spin them round, hear their names and play games!'
                : 'Meet more than a hundred prehistoric Creatures in 3D. Spin them round, peek at their bones, see them life-size in your room and discover amazing facts.'}
            </p>
          </div>
          <div className={styles.heroCta}>
            <div className={`actions ${styles.heroActions}`}>
              <Link to="/browse" className="button">
                <Compass aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
                Start exploring
              </Link>
              <Link to="/games" className="button secondary">
                <Gamepad2 aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
                Play a game
              </Link>
            </div>
            <p className={styles.promise}>
              <ShieldCheck aria-hidden="true" focusable="false" size={18} strokeWidth={2.25} />
              Free for everyone. No ads, no accounts, no tracking.
            </p>
          </div>
        </div>
      </section>

      <nav aria-label="Quick links" className={styles.quick}>
        <div className={styles.feature}>
          {today && (
            <Link to={`/creatures/${today.id}`} className={`${styles.daily} inline`}>
              <img
                src={assetUrl(cardImage(today))}
                alt=""
                className={styles.dailyThumb}
                width={480}
                height={270}
              />
              <span className={styles.dailyText}>
                <span className={styles.dailyLabel}>Dino of the Day</span>
                <span className={styles.dailyName}>{today.nickname ?? today.name}</span>
              </span>
              <ArrowRight
                aria-hidden="true"
                focusable="false"
                className={styles.dailyArrow}
                size={28}
                strokeWidth={2.5}
              />
            </Link>
          )}
          {streak.current > 0 && (
            <p className={styles.streak}>
              <Flame aria-hidden="true" focusable="false" size={24} strokeWidth={2.25} />{' '}
              {streakMessage(streak, level)}
            </p>
          )}
        </div>
        <ul className={styles.links}>
          {QUICK_LINKS.map(({ to, icon: Icon, label }) => (
            <li key={to}>
              <Link to={to} className={styles.tile}>
                <span className={styles.tileIcon}>
                  <Icon aria-hidden="true" focusable="false" size={22} strokeWidth={2.25} />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="map-heading" className={styles.world}>
        <h2 id="map-heading">Explore the Dinoverse</h2>
        <p className={styles.hint}>
          {level === 'easy'
            ? 'Tap a place to see who lived there.'
            : 'Tap a continent to see which Creatures’ fossils have been found there. The continents have moved since the dinosaurs’ time, so this is today’s map.'}
        </p>
        <WorldMap
          active={grouped.filter((g) => g.creatures.length > 0).map((g) => g.region.id)}
          selected={selected?.region.id}
          onShapeClick={select}
          legend={(highlighted) => (
            <RegionList
              label="Regions"
              items={grouped.map(({ region, creatures: here }) => ({ region, count: here.length }))}
              selected={selected?.region.id}
              highlighted={highlighted}
              onSelect={select}
              buttonRef={(id, node) => {
                if (node) regionButtons.current.set(id, node);
                else regionButtons.current.delete(id);
              }}
            />
          )}
        />
        {selected && (
          <RegionPanel
            heading={selected.region.name}
            intro={
              selected.creatures.length > 0 && (
                <p>
                  {level === 'easy'
                    ? `${creatureCount(selected.creatures.length)} lived here.`
                    : `Fossils of ${creatureCount(selected.creatures.length)} have been found in ${selected.region.name}.`}
                </p>
              )
            }
            creatures={selected.creatures}
            empty={
              <>
                <Egg aria-hidden="true" focusable="false" size={24} strokeWidth={2.25} />
                <span>
                  No Creatures from {selected.region.name} have joined the Dinoverse yet. Explorers
                  are still digging, so check back soon!
                </span>
              </>
            }
            backLabel="Back to the map"
            onBack={back}
          />
        )}
      </section>

      <section aria-labelledby="meet-heading" className={styles.meet}>
        <div className={styles.meetTop}>
          <div>
            <h2 id="meet-heading">Meet the Creatures</h2>
            <p className={styles.hint}>
              {level === 'easy'
                ? 'Pick one to see it in 3D.'
                : `${creatures.length} Creatures to discover. Here are a few to start with; Browse has them all, with search and filters.`}
            </p>
          </div>
          <Link to="/browse" className="button">
            <LayoutGrid aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} /> Browse
            all {creatures.length}
          </Link>
        </div>
        {homeShelves(creatures).map((shelf) => (
          <CreatureShelf
            key={shelf.id}
            title={shelf.title}
            blurb={shelf.blurb}
            icon={shelf.icon}
            creatures={shelf.creatures}
            seeAll={shelf.seeAll}
            seeAllLabel="See all"
          />
        ))}
      </section>
    </>
  );
}
