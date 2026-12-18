import type { CSSProperties, MouseEvent, PointerEvent, Ref } from 'react';
import { ReadAloudButton } from '../../../components/ReadAloudButton';
import type { Level } from '../../../lib/storage/state';
import { BoneArt, BonePicture } from './BoneArt';
import { bySizeLargestFirst } from './logic';
import { boneName, VIEW_HEIGHT, VIEW_WIDTH, type Bone, type Skeleton } from './skeletons';
import styles from './Skeleton.module.css';

const percent = (n: number, of: number) => `${((n / of) * 100).toFixed(2)}%`;

/**
 * The skeleton being built. Bones still to place show as dashed empty spaces; each space is also
 * a real button (a drop target for dragging, and the "tap its place" target for tap, keyboard
 * and screen readers). Bones the Level leaves out are already in place.
 */
export function SkeletonBoard({
  skeleton,
  slots,
  placed,
  big = false,
  label,
  onSlot,
  boardRef,
  justPlaced,
  active = false,
}: {
  skeleton: Skeleton;
  /** The bones the child must place. */
  slots: readonly Bone[];
  placed: ReadonlySet<string>;
  /** Bigger spaces, for Easy. */
  big?: boolean;
  label: string;
  onSlot: (slot: Bone) => void;
  boardRef?: Ref<HTMLDivElement>;
  justPlaced?: string | null;
  /** A bone is chosen, so the spaces are highlighted. */
  active?: boolean;
}) {
  const open = slots.filter((slot) => !placed.has(slot.id));
  const openIds = new Set(open.map((slot) => slot.id));
  const grow = big ? 1.25 : 1;
  return (
    <div
      ref={boardRef}
      className={`${styles.board} ${active ? styles.active : ''}`}
      role="group"
      aria-label={label}
    >
      <svg
        className={styles.art}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        aria-hidden="true"
        focusable="false"
      >
        <line x1="20" y1="326" x2="620" y2="326" className={styles.ground} />
        {/* Empty spaces first, so bones already in place are drawn over their edges. */}
        {skeleton.bones
          .filter((bone) => openIds.has(bone.id))
          .map((bone) => (
            <BoneArt key={bone.id} bone={bone} variant="slot" />
          ))}
        {skeleton.bones
          .filter((bone) => !openIds.has(bone.id))
          .map((bone) => (
            <BoneArt
              key={bone.id}
              bone={bone}
              className={justPlaced === bone.id ? styles.pop : undefined}
            />
          ))}
      </svg>
      {bySizeLargestFirst(open).map((slot) => (
        <button
          key={slot.id}
          type="button"
          className={styles.slot}
          data-drop-target={slot.id}
          aria-label={`Empty space ${slot.where}`}
          style={
            {
              left: percent(slot.centre[0], VIEW_WIDTH),
              top: percent(slot.centre[1], VIEW_HEIGHT),
              '--slot-width': percent(slot.box.width * grow, VIEW_WIDTH),
              '--slot-height': percent(slot.box.height * grow, VIEW_HEIGHT),
            } as CSSProperties
          }
          onClick={() => onSlot(slot)}
        />
      ))}
    </div>
  );
}

type DragProps = (id: string) => {
  style: CSSProperties;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: () => void;
  onClickCapture: (event: MouseEvent) => void;
};

/**
 * The bones waiting to be placed. Each one can be dragged, or tapped (or chosen with Enter) and
 * then its space tapped.
 */
export function BoneTray({
  bones,
  level,
  selected,
  onSelect,
  dragProps,
  wiggle,
  label = 'Bones to place',
}: {
  bones: readonly Bone[];
  level: Level;
  selected: string | null;
  onSelect: (bone: Bone) => void;
  dragProps: DragProps;
  /** The bone that was just put in the wrong space, so it gently wiggles. */
  wiggle?: { id: string; count: number } | null;
  label?: string;
}) {
  return (
    <ul className={styles.tray} aria-label={label}>
      {bones.map((bone) => {
        const drag = dragProps(bone.id);
        const wiggling = wiggle?.id === bone.id;
        const classes = [
          'secondary',
          styles.trayBone,
          selected === bone.id ? styles.selected : '',
          wiggling ? (wiggle.count % 2 ? styles.wiggleA : styles.wiggleB) : '',
        ];
        return (
          <li key={bone.id}>
            <button
              type="button"
              {...drag}
              className={classes.join(' ')}
              aria-pressed={selected === bone.id}
              data-tray-bone={bone.id}
              onClick={() => onSelect(bone)}
            >
              <BonePicture bone={bone} className={styles.trayPicture} />
              <span>{boneName(bone, level)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Gentle, read-aloud-able feedback. Screen readers hear each new message. */
export function Feedback({ message }: { message: string }) {
  return (
    <div className={styles.feedback}>
      <p role="status" aria-live="polite" className={styles.message}>
        {message}
      </p>
      {message && <ReadAloudButton text={message} compact ariaLabel="Read this aloud" />}
    </div>
  );
}
