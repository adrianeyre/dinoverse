import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { colouringSvg, luminance } from './lib/colouring.ts';

const dom = {
  parse: (text: string) => new DOMParser().parseFromString(text, 'image/svg+xml'),
  serialise: (node: Node) => new XMLSerializer().serializeToString(node),
};

const drawing = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-labelledby="title">
  <title id="title">Testosaurus, side-on</title>
  <rect width="640" height="360" fill="#f4ead5"/>
  <ellipse cx="320" cy="330" rx="250" ry="14" fill="#d9c9a3"/>
  <!-- body -->
  <g fill="#6f7d4c" stroke="#3a4326" stroke-width="3" opacity="0.6"><path d="M0 0 L10 10 Z"/></g>
  <g fill="#fff8e6"><path d="M5 5 l3 6 l3 -6 z"/></g>
  <circle cx="572" cy="220" r="5" fill="#1b1b1b"/>
  <circle cx="573" cy="218" r="1.8" fill="#ffffff"/>
</svg>`;

const colours = (svg: string) =>
  new Set([...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map(([, colour]) => colour));

describe('colouring pages (C4)', () => {
  it('measures luminance', () => {
    expect(luminance('#000')).toBe(0);
    expect(luminance('#ffffff')).toBeCloseTo(1);
    expect(luminance('red')).toBeNull();
  });

  it('removes the backdrop and ground and keeps only black and white', () => {
    const svg = colouringSvg(drawing, 'Testosaurus', dom);
    expect(svg).not.toContain('<rect');
    expect(svg).not.toContain('<ellipse');
    expect(svg).not.toContain('opacity');
    expect(svg).not.toContain('<!--');
    for (const colour of colours(svg)) expect(['#000000', '#ffffff', 'none']).toContain(colour);
    expect(svg).toContain('<title>Testosaurus colouring page</title>');
    expect(svg).toContain('stroke-width="4"');
  });

  it('outlines shapes that had no outline, but keeps the eye solid', () => {
    const svg = colouringSvg(drawing, 'Testosaurus', dom);
    expect(svg).toMatch(/<path d="M5 5 l3 6 l3 -6 z" stroke="#000000" stroke-width="1.75"/);
    expect(svg).toMatch(/<circle cx="572" cy="220" r="5" fill="#000000"\/>/);
  });

  it('keeps the shapes of a flyer whose drawing has a sky and a sea', () => {
    const flyer = drawing.replace(
      '<ellipse cx="320" cy="330" rx="250" ry="14" fill="#d9c9a3"/>',
      '<path d="M0 300 L640 360 Z" fill="#9cc3d5"/>',
    );
    const svg = colouringSvg(flyer, 'Flyer', dom);
    expect(svg).not.toContain('M0 300');
    expect(svg).toContain('M0 0 L10 10 Z');
  });

  it('the committed colouring pages are up to date with the drawings', () => {
    const dataDir = resolve('src/data/creatures');
    for (const file of readdirSync(dataDir)) {
      const creature = JSON.parse(readFileSync(resolve(dataDir, file), 'utf8'));
      const source = readFileSync(resolve('public', creature.image.file), 'utf8');
      const committed = readFileSync(resolve(`public/images/colouring/${creature.id}.svg`), 'utf8');
      expect(committed, `${creature.id}: run npm run colouring`).toBe(
        colouringSvg(source, creature.name, dom),
      );
    }
  });
});
