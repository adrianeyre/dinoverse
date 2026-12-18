import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssembleSkeleton } from './AssembleSkeleton';
import { bonesForLevel, getSkeleton } from './skeletons';

const skeleton = getSkeleton('triceratops')!;
const bones = bonesForLevel(skeleton, 'easy');

/** Drags a tray bone and lets go at a point in the 640×360 frame (the board is drawn 1:1). */
function drag(name: string, to: readonly [number, number]) {
  const button = within(screen.getByRole('list', { name: 'Bones to place' })).getByRole('button', {
    name,
  });
  fireEvent.pointerDown(button, { button: 0, clientX: 600, clientY: 500, pointerId: 1 });
  fireEvent.pointerMove(button, { clientX: to[0], clientY: to[1], pointerId: 1 });
  fireEvent.pointerUp(button, { clientX: to[0], clientY: to[1], pointerId: 1 });
}

describe('assembling a skeleton by dragging', () => {
  afterEach(() => vi.restoreAllMocks());

  it('snaps a bone in when it is let go near its outline, and sends it back when not', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 640,
      height: 360,
      right: 640,
      bottom: 360,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const onDone = vi.fn();
    render(
      <AssembleSkeleton
        skeleton={skeleton}
        bones={bones}
        level="easy"
        intro="Build it."
        boardLabel="Skeleton"
        onDone={onDone}
      />,
    );
    const tail = bones.find((bone) => bone.id === 'tail')!;

    // Far from its place: it stays in the tray with a gentle nudge.
    drag('Tail bones', [600, 40]);
    expect(screen.getByRole('status')).toHaveTextContent('Nearly! Drop the tail bones closer');
    expect(screen.getByText('0 of 4 bones in place')).toBeInTheDocument();

    // Near its outline (not exactly on it): it snaps in.
    drag('Tail bones', [tail.centre[0] + 40, tail.centre[1] - 30]);
    expect(screen.getByText('1 of 4 bones in place')).toBeInTheDocument();

    for (const bone of bones.filter((b) => b !== tail)) drag(bone.label, bone.centre);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
