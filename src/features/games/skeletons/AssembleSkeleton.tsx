import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import type { Level } from '../../../lib/storage/state';
import { useDrag, type DropPoint } from '../drag';
import { nameInSentence, notQuite, placedMessage, snapsInto, toFramePoint, tryBone } from './logic';
import { BoneTray, Feedback, SkeletonBoard } from './SkeletonBoard';
import { boneName, type Bone, type Skeleton } from './skeletons';
import styles from './Skeleton.module.css';

/**
 * Putting bones into a skeleton, like a jigsaw. A bone snaps in when it is dropped on its space
 * or close to it. Dropped on another bone's space, it gently goes back with a kind hint. The
 * same works by tapping (or pressing Enter on) a bone and then its space.
 */
export function AssembleSkeleton({
  skeleton,
  bones,
  level,
  intro,
  boardLabel,
  onDone,
}: {
  skeleton: Skeleton;
  /** The bones to place, in tray order. */
  bones: readonly Bone[];
  level: Level;
  intro: string;
  boardLabel: string;
  /** Called once, when the last bone is in place. */
  onDone: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const [placed, setPlaced] = useState<ReadonlySet<string>>(() => new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState(intro);
  const [wiggle, setWiggle] = useState<{ id: string; count: number } | null>(null);
  const [justPlaced, setJustPlaced] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const finished = useRef(false);
  const [refocus, setRefocus] = useState(0);

  useEffect(() => {
    if (refocus) trayRef.current?.querySelector<HTMLElement>('[data-tray-bone]')?.focus();
  }, [refocus]);

  const find = (id: string | null) => bones.find((bone) => bone.id === id);

  const place = (bone: Bone) => {
    if (finished.current || placed.has(bone.id)) return;
    const next = new Set(placed).add(bone.id);
    setPlaced(next);
    setSelected(null);
    setWiggle(null);
    setJustPlaced(bone.id);
    setMessage(placedMessage(bone, level));
    if (next.size === bones.length) {
      finished.current = true;
      onDone();
      return;
    }
    // The space just filled was a button. Move focus somewhere useful rather than losing it.
    const focused = document.activeElement;
    if (focused && (boardRef.current?.contains(focused) || trayRef.current?.contains(focused))) {
      setRefocus((n) => n + 1);
    }
  };

  const goBack = (bone: Bone) => {
    setMessage(notQuite(bone));
    if (!reducedMotion) setWiggle((w) => ({ id: bone.id, count: (w?.count ?? 0) + 1 }));
  };

  const onDrop = (id: string, targetId: string | null, point: DropPoint) => {
    const bone = find(id);
    if (!bone) return;
    const rect = boardRef.current?.getBoundingClientRect();
    if (
      targetId === bone.id ||
      (rect && rect.width > 0 && snapsInto(toFramePoint(point, rect), bone, level))
    ) {
      place(bone);
    } else if (targetId && find(targetId)) {
      goBack(bone);
    } else {
      setMessage(`Nearly! Drop the ${nameInSentence(boneName(bone, level))} closer to its space.`);
    }
  };

  const { dragProps } = useDrag(onDrop);

  const onSelect = (bone: Bone) => {
    if (selected === bone.id) {
      setSelected(null);
      setMessage(intro);
      return;
    }
    setSelected(bone.id);
    setWiggle(null);
    setMessage(
      `You chose the ${nameInSentence(boneName(bone, level))}. Now choose its space on the skeleton.`,
    );
  };

  const onSlot = (slot: Bone) => {
    const bone = find(selected);
    if (!bone) {
      setMessage('First choose a bone, then choose its space.');
      return;
    }
    const result = tryBone(bone, slot, level);
    if (result.fits) place(bone);
    else goBack(bone);
  };

  const left = bones.filter((bone) => !placed.has(bone.id));

  return (
    <div className={styles.assemble}>
      <SkeletonBoard
        skeleton={skeleton}
        slots={bones}
        placed={placed}
        big={level === 'easy'}
        label={boardLabel}
        onSlot={onSlot}
        boardRef={boardRef}
        justPlaced={justPlaced}
        active={selected !== null}
      />
      <Feedback message={message} />
      <div ref={trayRef}>
        <p className={styles.count}>
          {placed.size} of {bones.length} bones in place
        </p>
        <BoneTray
          bones={left}
          level={level}
          selected={selected}
          onSelect={onSelect}
          dragProps={dragProps}
          wiggle={wiggle}
        />
      </div>
    </div>
  );
}
