import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Beef, Leaf, LogOut, Search, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { assetUrl, getCreature } from '../../data';
import { cardImage } from '../../data/derived';
import type { Creature } from '../../data/schema';
import { FpsReadout } from '../../components/FpsReadout';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useCutout } from '../../lib/silhouette';
import type { ParkPlacement } from '../../lib/storage/state';
import { useSavedState } from '../../lib/storage/store';
import { useDrag, type DropPoint } from '../games/drag';
import {
  MAX_IN_PARK,
  STEP,
  blockedMessage,
  drawOrder,
  freeSpot,
  newKey,
  nudge,
  placedMessage,
  settle,
  zoneAt,
  zoneLabel,
  zoneRuleFor,
  type ParkZone,
  type Settled,
} from './park';
import { useMeasuredFps } from './useMeasuredFps';
import styles from './ParkPage.module.css';

const nameOf = (creature: Pick<Creature, 'name' | 'nickname'>) =>
  creature.nickname ?? creature.name;

/** A dropped point in the scene, or the zone the child tapped. */
type Where = { x: number; y: number } | ParkZone;

type Selection = { kind: 'tray'; id: string } | { kind: 'placed'; key: string } | null;

const ZONE_ICON: Record<ParkZone, LucideIcon> = { meadow: Leaf, enclosure: Beef };
const ICON = { 'aria-hidden': true, focusable: false, strokeWidth: 2.25 } as const;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

function ZoneIcon({ zone }: { zone: ParkZone }) {
  const Icon = ZONE_ICON[zone];
  return <Icon {...ICON} size={18} />;
}

/** One Creature's picture in the park: its drawing without the backdrop. */
function ParkCreature({ creature }: { creature: Creature }) {
  const cutout = useCutout(creature.image.file);
  return (
    <img
      src={cutout ?? assetUrl(creature.image.file)}
      alt=""
      className={styles.picture}
      width={640}
      height={360}
      draggable={false}
    />
  );
}

/**
 * My Dino Park (#79, PRD §8.6 G9): the child places Creatures whose Stickers they have earned
 * in a park split by a fence, plant-eaters in the meadow and meat-eaters in the enclosure.
 * The layout is kept in saved state. It is a plain DOM scene with no per-frame JavaScript; the
 * only motion is an optional CSS idle sway.
 */
export function ParkPage() {
  const stickers = useSavedState((state) => state.progress.stickers);
  const park = useSavedState((state) => state.progress.park);
  const setPark = useSavedState((state) => state.setPark);
  const level = useSavedState((state) => state.settings.level);
  const reducedMotion = useReducedMotion();
  const [selected, setSelected] = useState<Selection>(null);
  const [message, setMessage] = useState('');
  const sceneRef = useRef<HTMLDivElement>(null);
  useMeasuredFps(sceneRef);

  const collected = stickers.flatMap((sticker) => {
    const creature = getCreature(sticker.id);
    return creature ? [creature] : [];
  });
  const placements = park.flatMap((placement) => {
    const creature = getCreature(placement.creatureId);
    return creature ? [{ ...placement, creature }] : [];
  });
  const full = park.length >= MAX_IN_PARK;
  const selectedPlacement =
    selected?.kind === 'placed' ? placements.find((p) => p.key === selected.key) : undefined;
  const selectedTray = selected?.kind === 'tray' ? getCreature(selected.id) : undefined;

  const fullMessage =
    level === 'easy'
      ? `The park is full! Take a Creature out to make room.`
      : `The park has room for ${MAX_IN_PARK} Creatures. Take one out to make room for another.`;

  /**
   * Where a Creature lands: at the dropped point, or in a free spot in the zone the child
   * tapped. Either way it ends up in a zone its diet allows.
   */
  const resolve = (creature: Creature, where: Where, others: ParkPlacement[]): Settled => {
    if (typeof where !== 'string') return settle(creature.diet, where.x, where.y);
    const rule = zoneRuleFor(creature.diet);
    const zone = rule === 'either' ? where : rule;
    return { ...freeSpot(zone, others), zone, refused: zone !== where };
  };

  const add = (creature: Creature, where: Where) => {
    if (full) {
      setMessage(fullMessage);
      return;
    }
    const settled = resolve(creature, where, park);
    setPark([
      ...park,
      { key: newKey(creature.id, park), creatureId: creature.id, x: settled.x, y: settled.y },
    ]);
    setSelected(null);
    setMessage(placedMessage(creature, settled, level));
  };

  const move = (key: string, where: Where) => {
    const placement = placements.find((p) => p.key === key);
    if (!placement) return;
    const settled = resolve(
      placement.creature,
      where,
      park.filter((p) => p.key !== key),
    );
    setPark(park.map((p) => (p.key === key ? { ...p, x: settled.x, y: settled.y } : p)));
    setMessage(placedMessage(placement.creature, settled, level));
  };

  const remove = (key: string) => {
    const placement = placements.find((p) => p.key === key);
    setPark(park.filter((p) => p.key !== key));
    setSelected(null);
    if (placement) {
      setMessage(
        level === 'easy'
          ? `${nameOf(placement.creature)} has gone for a nap. You can put it back any time.`
          : `${nameOf(placement.creature)} has left the park. You can put it back any time.`,
      );
    }
  };

  const tapZone = (zone: ParkZone) => {
    if (selected?.kind === 'tray' && selectedTray) add(selectedTray, zone);
    else if (selected?.kind === 'placed') move(selected.key, zone);
    else setMessage('Tap a Creature first, then tap where it should go.');
  };

  const pointToScene = (point: DropPoint) => {
    const box = sceneRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0 || box.height <= 0) return null;
    return { x: (point.x - box.left) / box.width, y: (point.y - box.top) / box.height };
  };

  const { dragProps, draggingId } = useDrag((itemId, targetId, point) => {
    if (targetId !== 'park') return;
    const at = pointToScene(point);
    if (!at) return;
    if (itemId.startsWith('tray:')) {
      const creature = getCreature(itemId.slice(5));
      if (creature) add(creature, at);
    } else if (itemId.startsWith('placed:')) {
      move(itemId.slice(7), at);
    }
  });

  const onPlacedKey = (event: KeyboardEvent, placement: (typeof placements)[number]) => {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      remove(placement.key);
      return;
    }
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    const result = nudge(placement, step[0], step[1]);
    const { x, y } = result.placement;
    setPark(park.map((p) => (p.key === placement.key ? { ...p, x, y } : p)));
    setSelected({ kind: 'placed', key: placement.key });
    setMessage(
      result.blocked ? blockedMessage(placement.creature, result.zone, result.blocked, level) : '',
    );
  };

  const choose = (next: Selection, label: string) => {
    const same =
      (next?.kind === 'tray' && selected?.kind === 'tray' && selected.id === next.id) ||
      (next?.kind === 'placed' && selected?.kind === 'placed' && selected.key === next.key);
    setSelected(same ? null : next);
    setMessage(same ? '' : label);
  };

  if (collected.length === 0 && placements.length === 0) {
    return (
      <>
        <h1>My Dino Park</h1>
        <div className={styles.empty}>
          <p className={styles.emptyPicture} aria-hidden="true">
            🏞️
          </p>
          <p className={styles.emptyText}>
            {level === 'easy'
              ? 'Your park is waiting for Creatures! Meet a Creature and finish its Mini quiz to win its Sticker. Then it can come and live here.'
              : 'Your park is ready, but it has no Creatures yet. Each Sticker you earn lets that Creature live in your park. To earn a Sticker, meet a Creature and finish its Mini quiz.'}
          </p>
          <Link to="/browse" className="button">
            <Search {...ICON} size={20} /> Find a Creature
          </Link>
        </div>
      </>
    );
  }

  const placedLabel = (placement: (typeof placements)[number]) =>
    `${nameOf(placement.creature)} in the ${zoneLabel(zoneAt(placement.x) === 'enclosure' ? 'enclosure' : 'meadow', level)}`;

  return (
    <>
      <h1>My Dino Park</h1>
      <p className={styles.lead}>
        {level === 'easy'
          ? 'Drag your Creatures into the park, or tap one and then tap where it goes. Plant-eaters live in the meadow. Meat-eaters live behind the fence.'
          : 'Drag Creatures into the park, or tap one and then tap the meadow or the enclosure. Plant-eaters graze in the meadow; meat-eaters stay behind the fence so the herd is safe. Omnivores can live on either side.'}
      </p>

      <section aria-labelledby="park-tray" className={styles.traySection}>
        <h2 id="park-tray">
          Your Creatures{' '}
          <span className={styles.count}>
            {park.length} of {MAX_IN_PARK} in the park
          </span>
        </h2>
        <ul className={styles.tray} aria-label="Your Creatures">
          {collected.map((creature) => {
            const isSelected = selected?.kind === 'tray' && selected.id === creature.id;
            return (
              <li key={creature.id}>
                <button
                  type="button"
                  className={`${styles.trayItem} ${isSelected ? styles.selected : ''}`}
                  aria-pressed={isSelected}
                  aria-disabled={full || undefined}
                  {...dragProps(`tray:${creature.id}`, full)}
                  onClick={() =>
                    full
                      ? setMessage(fullMessage)
                      : choose(
                          { kind: 'tray', id: creature.id },
                          `Now tap the ${zoneLabel('meadow', level)} or the ${zoneLabel('enclosure', level)} for ${nameOf(creature)}.`,
                        )
                  }
                >
                  <img
                    src={assetUrl(cardImage(creature))}
                    alt=""
                    className={styles.trayPicture}
                    width={480}
                    height={270}
                    draggable={false}
                  />
                  <span>{nameOf(creature)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className={styles.stage}>
        <div
          ref={sceneRef}
          className={`${styles.scene} ${draggingId ? styles.dropReady : ''}`}
          data-drop-target="park"
          data-testid="park-scene"
          role="group"
          aria-label="My Dino Park"
        >
          <div className={styles.sky} aria-hidden="true" />
          {(['meadow', 'enclosure'] as const).map((zone) => (
            <button
              key={zone}
              type="button"
              className={`${styles.zone} ${styles[zone]}`}
              aria-label={
                selectedTray
                  ? `Put ${nameOf(selectedTray)} in the ${zoneLabel(zone, level)}`
                  : selectedPlacement
                    ? `Move ${nameOf(selectedPlacement.creature)} to the ${zoneLabel(zone, level)}`
                    : zoneLabel(zone, level)
              }
              onClick={() => tapZone(zone)}
            >
              <span className={styles.zoneLabel}>
                <ZoneIcon zone={zone} /> {zoneLabel(zone, level)}
              </span>
            </button>
          ))}
          <div className={styles.lake} aria-hidden="true" />
          <div className={styles.fence} aria-hidden="true" />
          {drawOrder(placements).map((placement, index) => {
            const isSelected = selected?.kind === 'placed' && selected.key === placement.key;
            return (
              <div
                key={placement.key}
                className={styles.spot}
                style={
                  {
                    left: `${placement.x * 100}%`,
                    top: `${placement.y * 100}%`,
                    '--depth': placement.y,
                    '--sway-delay': `${-(index % 4) * 0.7}s`,
                  } as CSSProperties
                }
              >
                <button
                  type="button"
                  className={`${styles.placed} ${isSelected ? styles.selected : ''} ${reducedMotion ? '' : styles.sway}`}
                  aria-pressed={isSelected}
                  aria-label={placedLabel(placement)}
                  aria-describedby="park-keys"
                  {...dragProps(`placed:${placement.key}`)}
                  onClick={() =>
                    choose(
                      { kind: 'placed', key: placement.key },
                      `${nameOf(placement.creature)} is chosen. Tap the other side to move it, or use the arrow keys.`,
                    )
                  }
                  onKeyDown={(event) => onPlacedKey(event, placement)}
                >
                  <ParkCreature creature={placement.creature} />
                </button>
              </div>
            );
          })}
        </div>
        <FpsReadout />
      </div>

      <p id="park-keys" className="visually-hidden">
        Arrow keys move it. Delete takes it out of the park.
      </p>

      <p role="status" className={styles.feedback}>
        {message}
      </p>

      {selectedPlacement && (
        <div className={styles.actions}>
          <button
            type="button"
            className="button secondary"
            onClick={() => remove(selectedPlacement.key)}
          >
            <LogOut {...ICON} size={20} /> Take {nameOf(selectedPlacement.creature)} out of the park
          </button>
          <button type="button" className="button secondary" onClick={() => choose(null, '')}>
            Done
          </button>
        </div>
      )}

      <p className={styles.more}>
        Want more Creatures in your park? <Link to="/browse">Meet a Creature</Link> and finish its
        Mini quiz to earn its Sticker.
      </p>
    </>
  );
}
