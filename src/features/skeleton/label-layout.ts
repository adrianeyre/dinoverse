/**
 * Lays out bone labels for the Skeleton explorer like a museum anatomy board: labels in a column
 * down each side of the picture, each joined to its bone by a leader line, never overlapping.
 *
 * Pure and three.js-free, so it is unit tested and runs every frame without allocating much.
 */

export interface ScreenPoint {
  id: string;
  /** Pixels from the left of the stage. */
  x: number;
  /** Pixels from the top of the stage. */
  y: number;
  /** False when the point is behind the camera. */
  visible: boolean;
}

export interface LabelPlacement {
  id: string;
  side: 'left' | 'right';
  /** Left edge of the label, in pixels. */
  left: number;
  /** Vertical centre of the label, in pixels. */
  centreY: number;
  /** Where the leader line meets the label. */
  lineX: number;
}

export interface LayoutOptions {
  width: number;
  height: number;
  labelWidth: number;
  /** Height of one label plus the space below it. */
  rowHeight: number;
  /** Space between the labels and the stage edge. */
  margin: number;
}

/** Spreads centres apart by at least `gap`, keeping them between `min` and `max`. */
export function spread(wanted: number[], gap: number, min: number, max: number): number[] {
  const out = wanted.map((value) => Math.min(Math.max(value, min), max));
  for (let i = 1; i < out.length; i += 1) out[i] = Math.max(out[i]!, out[i - 1]! + gap);
  const last = out.length - 1;
  if (last >= 0 && out[last]! > max) {
    out[last] = max;
    for (let i = last - 1; i >= 0; i -= 1) out[i] = Math.min(out[i]!, out[i + 1]! - gap);
  }
  // Too many labels for the height: share the space evenly instead.
  if (out.length > 0 && out[0]! < min) {
    const step = out.length > 1 ? (max - min) / (out.length - 1) : 0;
    return out.map((_, index) => min + step * index);
  }
  return out;
}

/**
 * Splits the visible points into a left and a right column (the left-most half go left) and
 * gives each label a row near its bone's height.
 */
export function layoutLabels(points: ScreenPoint[], options: LayoutOptions): LabelPlacement[] {
  const { width, height, labelWidth, rowHeight, margin } = options;
  const visible = points.filter((point) => point.visible).sort((a, b) => a.x - b.x);
  const half = Math.ceil(visible.length / 2);
  const columns: Array<['left' | 'right', ScreenPoint[]]> = [
    ['left', visible.slice(0, half)],
    ['right', visible.slice(half)],
  ];
  const min = margin + rowHeight / 2;
  const max = height - margin - rowHeight / 2;
  const placements: LabelPlacement[] = [];
  for (const [side, column] of columns) {
    const sorted = [...column].sort((a, b) => a.y - b.y);
    const rows = spread(
      sorted.map((point) => point.y),
      rowHeight,
      min,
      max,
    );
    const left = side === 'left' ? margin : width - margin - labelWidth;
    const lineX = side === 'left' ? margin + labelWidth : width - margin - labelWidth;
    sorted.forEach((point, index) => {
      placements.push({ id: point.id, side, left, centreY: rows[index]!, lineX });
    });
  }
  return placements;
}
