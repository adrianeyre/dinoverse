import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { COMFORT_CARD, MIN_CARD, fitBoard } from './fit';

export interface BoardSize {
  cols: number;
  /** Card width in px. */
  card: number;
  /** Board width in px, so the status bar above it lines up with its edges. */
  width: number;
  /** Set only when even the smallest cards cannot fit: the board scrolls inside this height. */
  maxHeight?: number;
}

/** Breathing room (px) between the board and the bottom of the screen or the pinned footer. */
const BOTTOM_SPACE = 16;
/** Room (px) left above the game when the site header is scrolled away. */
const TOP_SPACE = 8;
/**
 * A height change smaller than this (px) is a phone's address bar sliding in or out, not a new
 * screen, so the cards keep their size instead of resizing as the child scrolls.
 */
const HEIGHT_JITTER = 80;

const docTop = (element: Element) => element.getBoundingClientRect().top + window.scrollY;

/**
 * Sizes the Memory Match board so every card is on screen at once, below the game's title bar
 * and status line and above the pinned footer. When the screen is too short (a phone held
 * sideways), the site header is scrolled away first; only if the cards still cannot reach
 * `MIN_CARD` does the board scroll by itself, inside a fixed height, so the controls stay put.
 *
 * It measures once before the first paint and again when the screen changes size, never when a
 * card turns over, so play never moves the board.
 */
export function useBoardFit(
  gridRef: RefObject<HTMLElement | null>,
  count: number,
): BoardSize | null {
  const [size, setSize] = useState<BoardSize | null>(null);
  const mode = useRef<'page' | 'game'>('page');

  useLayoutEffect(() => {
    const grid = gridRef.current;
    const host = grid?.parentElement?.parentElement;
    if (!grid || !host) return;
    let last = { width: -1, height: -1 };

    const measure = (force = false) => {
      const width = host.clientWidth;
      const height = window.innerHeight;
      if (!width || !height) return; // Not laid out (or a test without layout).
      if (
        !force &&
        width === last.width &&
        Math.abs(height - last.height) < HEIGHT_JITTER &&
        last.height !== -1
      ) {
        return;
      }
      last = { width, height };

      const style = getComputedStyle(grid);
      const gap = parseFloat(style.columnGap) || 0;
      const footer =
        parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue('--site-footer-height'),
        ) || 0;
      const boardTop = docTop(grid);
      const section = grid.closest('section') ?? host;
      const below = footer + BOTTOM_SPACE;

      const onPage = height - boardTop - below;
      const inGame = height - (boardTop - docTop(section)) - below - TOP_SPACE;
      const pageFit = fitBoard({ count, width, height: onPage, gap });
      let space = onPage;
      let fit = pageFit;
      let next: 'page' | 'game' = 'page';
      if (pageFit.card < COMFORT_CARD) {
        const gameFit = fitBoard({ count, width, height: inGame, gap });
        if (gameFit.card > pageFit.card) {
          fit = gameFit;
          space = inGame;
          next = 'game';
        }
      }
      if (next === 'game' && mode.current !== 'game') {
        window.scrollTo({ top: Math.max(0, docTop(section) - TOP_SPACE), behavior: 'instant' });
      }
      mode.current = next;

      const card = Math.max(fit.card, MIN_CARD);
      const cols =
        fit.card < MIN_CARD ? Math.max(2, Math.floor((width + gap) / (card + gap))) : fit.cols;
      setSize({
        cols,
        card,
        width: cols * card + (cols - 1) * gap,
        maxHeight: fit.card < MIN_CARD ? Math.max(space, card / 0.75) : undefined,
      });
    };

    measure(true);
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    // The title bar can change height once the web fonts arrive.
    let live = true;
    document.fonts?.ready.then(() => live && measure(true));
    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(() => measure()) : undefined;
    observer?.observe(host);
    return () => {
      live = false;
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [gridRef, count]);

  return size;
}
