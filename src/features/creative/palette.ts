/**
 * Named colours shared by Design a Dinosaur (C1) and paint-by-part (C2). Every colour has a
 * name, so choices never rely on colour alone.
 */
export interface PaletteColour {
  id: string;
  name: string;
  /** #rrggbb, lower case, as stored in saved state. */
  hex: string;
}

export const PALETTE: readonly PaletteColour[] = [
  { id: 'red', name: 'Red', hex: '#d64545' },
  { id: 'orange', name: 'Orange', hex: '#ef8a2f' },
  { id: 'yellow', name: 'Yellow', hex: '#f4cf3a' },
  { id: 'lime', name: 'Lime green', hex: '#8fcf4a' },
  { id: 'leaf', name: 'Leaf green', hex: '#3f9a4a' },
  { id: 'teal', name: 'Teal', hex: '#2aa198' },
  { id: 'sky', name: 'Sky blue', hex: '#5bb3e6' },
  { id: 'blue', name: 'Blue', hex: '#3a6fd1' },
  { id: 'purple', name: 'Purple', hex: '#8a5cc7' },
  { id: 'pink', name: 'Pink', hex: '#ec8fbf' },
  { id: 'brown', name: 'Brown', hex: '#8a5a3b' },
  { id: 'sand', name: 'Sand', hex: '#d9b77e' },
  { id: 'grey', name: 'Grey', hex: '#8c8c8c' },
  { id: 'black', name: 'Black', hex: '#2b2b2b' },
  { id: 'white', name: 'White', hex: '#f6f3ea' },
];

/** The palette name for a colour, or undefined for one that is not in the palette. */
export function paletteName(hex: string): string | undefined {
  return PALETTE.find((colour) => colour.hex === hex.toLowerCase())?.name;
}

/** The palette name for a colour, or a friendly description for one that is not in it. */
export function colourName(hex: string): string {
  return paletteName(hex) ?? 'a special colour';
}

/** A short, saved-state-safe id (≤ 40 characters), for example `creation-m1x2y3ab12`. */
export function newId(prefix: 'creation' | 'painting' | 'volcano'): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}${random}`;
}
