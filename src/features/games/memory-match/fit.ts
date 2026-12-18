/**
 * Memory Match board sizing: picks the number of columns and the card width that make the
 * biggest cards while the whole board fits in the space left on the screen.
 */

/** Cards are 3 wide by 4 tall. */
export const CARD_ASPECT = 3 / 4;

/** Never bigger than this (px), so a big screen gets a calm board, not giant cards. */
export const MAX_CARD = 176;

/** Never smaller than this (px): a 48 px tap target with room for the picture. */
export const MIN_CARD = 56;

/**
 * Below this width (px) the picture is hard to make out, so a game on a short screen first scrolls
 * the site header away to make room.
 */
export const COMFORT_CARD = 80;

export interface BoardFit {
  cols: number;
  rows: number;
  /** Card width in whole pixels. */
  card: number;
}

/**
 * The best grid for `count` cards in a `width` × `height` space. Only column counts that fill
 * every row are tried (a 6-card deck is 2 × 3, 3 × 2 or 6 × 1), so no row has a gap at its end.
 * Ties go to the fewer columns, which keeps the board compact.
 */
export function fitBoard({
  count,
  width,
  height,
  gap,
  max = MAX_CARD,
}: {
  count: number;
  width: number;
  height: number;
  gap: number;
  max?: number;
}): BoardFit {
  let best: BoardFit = { cols: Math.min(count, 2), rows: Math.ceil(count / 2), card: 0 };
  for (let cols = 2; cols <= count; cols++) {
    if (count % cols !== 0) continue;
    const rows = count / cols;
    const byWidth = (width - (cols - 1) * gap) / cols;
    const byHeight = ((height - (rows - 1) * gap) / rows) * CARD_ASPECT;
    const card = Math.floor(Math.min(byWidth, byHeight, max));
    if (card > best.card) best = { cols, rows, card };
  }
  return best;
}
