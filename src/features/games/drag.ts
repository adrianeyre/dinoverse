/**
 * Shared drag-and-drop for the games (PRD §8.6 "touch-friendly"). One pointer API covers touch,
 * mouse and pen. Every draggable item is also a button, so a game must also support "tap the
 * item, then tap where it goes": that path works with the keyboard and screen readers too.
 *
 * Usage:
 *   const { dragProps, draggingId } = useDrag((itemId, targetId) => place(itemId, targetId));
 *   <button {...dragProps('femur')} onClick={() => select('femur')}>Thigh bone</button>
 *   <div data-drop-target="leg-slot">…</div>
 */
import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';

/** Pointer travel (px) before a press becomes a drag rather than a tap. */
export const DRAG_THRESHOLD = 8;

export interface DropPoint {
  x: number;
  y: number;
}

/** The nearest `[data-drop-target]` under a point, ignoring the element being dragged. */
export function dropTargetAt(point: DropPoint, dragged: Element | null): string | null {
  if (typeof document.elementsFromPoint !== 'function') return null;
  for (const element of document.elementsFromPoint(point.x, point.y)) {
    if (dragged && dragged.contains(element)) continue;
    const target = element.closest<HTMLElement>('[data-drop-target]');
    if (target) return target.dataset.dropTarget ?? null;
  }
  return null;
}

interface DragState {
  id: string;
  dx: number;
  dy: number;
}

export function useDrag(
  onDrop: (itemId: string, targetId: string | null, point: DropPoint) => void,
) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const press = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  /** Set after a drag so the click that follows pointerup is not treated as a tap. */
  const suppressClick = useRef(false);

  const dragProps = (id: string, disabled = false) => {
    const dragging = drag?.id === id;
    const style: CSSProperties = {
      touchAction: disabled ? undefined : 'none',
      ...(dragging
        ? {
            transform: `translate(${drag.dx}px, ${drag.dy}px)`,
            zIndex: 10,
            position: 'relative',
            cursor: 'grabbing',
            transition: 'none',
          }
        : {}),
    };
    return {
      'data-drag-id': id,
      style,
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (disabled || event.button !== 0) return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        press.current = { id, x: event.clientX, y: event.clientY, moved: false };
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const current = press.current;
        if (!current || current.id !== id) return;
        const dx = event.clientX - current.x;
        const dy = event.clientY - current.y;
        if (!current.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        current.moved = true;
        setDrag({ id, dx, dy });
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        const current = press.current;
        press.current = null;
        setDrag(null);
        if (!current || current.id !== id || !current.moved) return;
        suppressClick.current = true;
        const point = { x: event.clientX, y: event.clientY };
        onDrop(id, dropTargetAt(point, event.currentTarget), point);
      },
      onPointerCancel: () => {
        press.current = null;
        setDrag(null);
      },
      onClickCapture: (event: MouseEvent) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      },
    };
  };

  return { dragProps, draggingId: drag?.id ?? null };
}
