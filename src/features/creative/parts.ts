/**
 * The Design a Dinosaur parts library (C1). Every part is a self-made SVG under
 * `public/images/parts/`, drawn on the same 400 × 260 canvas so the parts snap together:
 * heads join the neck at x 270–292, tails join the body at x 120–150. Each file is a white
 * silhouette with dark lines; the renderer uses it as a mask for the colour and pattern, then
 * multiplies the lines on top.
 */
import type { CSSProperties } from 'react';
import type { Creation } from '../../lib/storage/state';
import { PALETTE, paletteName } from './palette';

export type PartKind = 'head' | 'body' | 'tail';

export interface Part {
  id: string;
  kind: PartKind;
  /** Short child-facing name. */
  name: string;
  /** A real Creature with a part like it, shown at the Expert Level. */
  like: string;
  /** Path under public/. */
  file: string;
}

const part = (kind: PartKind, folder: string, id: string, name: string, like: string): Part => ({
  id,
  kind,
  name,
  like,
  file: `images/parts/${folder}/${id}.svg`,
});

export const HEADS: readonly Part[] = [
  part('head', 'heads', 'big-jaw', 'Big-jaw head', 'Tyrannosaurus rex'),
  part('head', 'heads', 'horned', 'Horned head', 'Triceratops'),
  part('head', 'heads', 'crested', 'Crested head', 'Parasaurolophus'),
  part('head', 'heads', 'beaky', 'Beaky head', 'Oviraptor'),
];

export const BODIES: readonly Part[] = [
  part('body', 'bodies', 'two-legs', 'Two-leg runner', 'Tyrannosaurus rex'),
  part('body', 'bodies', 'four-legs', 'Four-leg stomper', 'Triceratops'),
  part('body', 'bodies', 'plated', 'Plated back', 'Stegosaurus'),
];

export const TAILS: readonly Part[] = [
  part('tail', 'tails', 'long', 'Long tail', 'Diplodocus'),
  part('tail', 'tails', 'club', 'Club tail', 'Ankylosaurus'),
  part('tail', 'tails', 'spiky', 'Spiky tail', 'Stegosaurus'),
];

export const PARTS: Record<PartKind, readonly Part[]> = {
  head: HEADS,
  body: BODIES,
  tail: TAILS,
};

export interface Pattern {
  id: string;
  name: string;
  /** Adjective used in name ideas, for example "Spotty". */
  adjective: string;
}

export const PATTERNS: readonly Pattern[] = [
  { id: 'plain', name: 'Plain', adjective: 'Smooth' },
  { id: 'spots', name: 'Spots', adjective: 'Spotty' },
  { id: 'stripes', name: 'Stripes', adjective: 'Stripy' },
  { id: 'speckles', name: 'Speckles', adjective: 'Speckly' },
];

/** The part with this id, or the first part of its kind for an unknown id (an old import). */
export function getPart(kind: PartKind, id: string): Part {
  const parts = PARTS[kind];
  return parts.find((candidate) => candidate.id === id) ?? parts[0]!;
}

export function getPattern(id: string): Pattern {
  return PATTERNS.find((pattern) => pattern.id === id) ?? PATTERNS[0]!;
}

/** CSS that draws a pattern in the given colour. Sizes are relative, so it scales with the art. */
export function patternStyle(id: string, colour: string): CSSProperties {
  switch (getPattern(id).id) {
    case 'spots':
      return {
        backgroundImage: `radial-gradient(circle, ${colour} 0 32%, transparent 34%)`,
        backgroundSize: '9% 13.85%',
      };
    case 'stripes':
      return {
        backgroundImage: `linear-gradient(90deg, ${colour} 0 38%, transparent 38%)`,
        backgroundSize: '7% 100%',
      };
    case 'speckles':
      return {
        backgroundImage: `radial-gradient(circle, ${colour} 0 24%, transparent 27%), radial-gradient(circle, ${colour} 0 24%, transparent 27%)`,
        backgroundSize: '4.5% 6.9%',
        backgroundPosition: '0 0, 2.25% 3.45%',
      };
    default:
      return {};
  }
}

const NAME_STEMS: Record<string, string> = {
  'big-jaw': 'Chompa',
  horned: 'Pointa',
  crested: 'Honka',
  beaky: 'Peeka',
};

const IDEA_ADJECTIVES = ['Mighty', 'Giggly', 'Zippy', 'Snoozy', 'Bouncy', 'Happy', 'Stompy'];
const IDEA_STEMS = ['Roara', 'Stompa', 'Swisha', 'Muncha', 'Wiggla', 'Cruncha'];

/** A friendly default name from the head and pattern, for example "Spotty Chompasaurus". */
export function suggestName(creation: Pick<Creation, 'head' | 'pattern'>): string {
  const head = getPart('head', creation.head);
  return `${getPattern(creation.pattern).adjective} ${NAME_STEMS[head.id] ?? 'Dino'}saurus`;
}

/** The nth "new name idea", cycling through a fixed list so it is predictable in tests. */
export function nameIdea(n: number): string {
  const adjective = IDEA_ADJECTIVES[n % IDEA_ADJECTIVES.length]!;
  const stem = IDEA_STEMS[(n * 5) % IDEA_STEMS.length]!;
  return `${adjective} ${stem}saurus`;
}

/** A short spoken/alt description of a creation. */
export function describeCreation(creation: Creation): string {
  const head = getPart('head', creation.head).name.toLowerCase();
  const body = getPart('body', creation.body).name.toLowerCase();
  const tail = getPart('tail', creation.tail).name.toLowerCase();
  const pattern = getPattern(creation.pattern);
  const colour = paletteName(creation.colour)?.toLowerCase() ?? 'colourful';
  const markColour = paletteName(creation.patternColour)?.toLowerCase();
  const markings =
    pattern.id === 'plain'
      ? ''
      : ` with ${markColour ? `${markColour} ` : ''}${pattern.name.toLowerCase()}`;
  const article = /^[aeiou]/.test(colour) ? 'an' : 'a';
  return `${creation.name}: ${article} ${colour} dinosaur${markings}, with a ${head}, a ${body.replace(/ body$/, '')} body and a ${tail}.`;
}

/** A fresh, unsaved creation with friendly defaults. */
export function newCreation(id: string, date: string): Creation {
  const draft = {
    head: HEADS[0]!.id,
    body: BODIES[0]!.id,
    tail: TAILS[0]!.id,
    pattern: 'spots',
  };
  return {
    id,
    ...draft,
    name: suggestName(draft),
    colour: PALETTE.find((colour) => colour.id === 'leaf')!.hex,
    patternColour: PALETTE.find((colour) => colour.id === 'yellow')!.hex,
    created: date,
    updated: date,
  };
}
