import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from '../app/routes';
import { getCreature } from '../data';

const css = (path: string) => readFileSync(resolve(path), 'utf8');

describe('print stylesheet (C7)', () => {
  it('is loaded with the base styles', () => {
    expect(css('src/styles/base.css')).toContain("@import './print.css';");
  });

  it('sets margins but never one paper size, so A4 and US Letter both fit', () => {
    const print = css('src/styles/print.css');
    expect(print).toMatch(/@page\s*{\s*margin: 12mm;\s*}/);
    expect(print).not.toMatch(/(?<![-\w])size:\s*(A4|letter|\d)/i);
    expect(css('src/features/printables/PrintablesPage.module.css')).not.toMatch(
      /(?<![-\w])size:\s*(A4|letter|\d)/i,
    );
  });

  it('hides navigation, buttons and the 3D canvas, and prints black on white', () => {
    const print = css('src/styles/print.css');
    for (const selector of ['button', '.button', 'canvas', 'model-viewer', '.no-print']) {
      expect(print).toContain(`  ${selector},`);
    }
    expect(print).toContain('--color-text: #000000;');
    expect(print).toContain('--color-bg: #ffffff;');
    expect(css('src/app/Layout.module.css')).toMatch(
      /@media print {\s*\.skip,\s*\.header,\s*\.footer {/,
    );
    expect(css('src/features/viewer/Viewer.module.css')).toMatch(/@media print {\s*\.viewer,/);
  });

  it('gives the Creature page a print-only picture with its alt text', () => {
    const steg = getCreature('stegosaurus')!;
    render(
      <RouterProvider
        router={createMemoryRouter(routes, { initialEntries: ['/creatures/stegosaurus'] })}
      />,
    );
    const figure = screen.getByTestId('print-picture');
    expect(figure).toHaveClass('print-only');
    const img = figure.querySelector('img')!;
    expect(img).toHaveAttribute('alt', steg.image.alt);
    expect(img.getAttribute('src')).toContain(steg.image.file);
  });
});
