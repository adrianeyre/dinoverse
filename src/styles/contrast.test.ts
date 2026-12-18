// @vitest-environment node
/**
 * WCAG AA contrast audit for every text/background token pair the UI uses (PRD §11.3).
 * Normal text needs 4.5:1; focus rings and borders (non-text UI) need 3:1.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../lib/colour';

const css = readFileSync(resolve('src/styles/tokens.css'), 'utf8');

function tokenBlock(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in tokens.css`);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/--(color-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, name, value]) => [
      name!,
      value!,
    ]),
  );
}

const defaults = tokenBlock(':root');
const themes = {
  default: defaults,
  'high-contrast': { ...defaults, ...tokenBlock(":root[data-contrast='high']") },
};

const TEXT_PAIRS: [string, string][] = [
  ['color-text', 'color-bg'],
  ['color-text', 'color-surface'],
  ['color-text', 'color-surface-alt'],
  ['color-text', 'color-viewer-top'],
  ['color-text', 'color-viewer-bottom'],
  ['color-text-muted', 'color-bg'],
  ['color-text-muted', 'color-surface'],
  ['color-text-muted', 'color-surface-alt'],
  ['color-on-primary', 'color-primary'],
  ['color-on-primary', 'color-primary-hover'],
  ['color-on-accent', 'color-accent'],
  ['color-link', 'color-bg'],
  ['color-link', 'color-surface'],
  ['color-link', 'color-surface-alt'],
  ['color-danger', 'color-bg'],
  ['color-danger', 'color-surface'],
  // Added with the site overhaul (ADR 0006): soft panels, the dialog and the hero.
  ['color-text', 'color-surface-sunken'],
  ['color-text', 'color-primary-soft'],
  ['color-text', 'color-accent-soft'],
  ['color-text', 'color-sky'],
  ['color-text-muted', 'color-surface-sunken'],
  ['color-text-muted', 'color-primary-soft'],
  ['color-primary-strong', 'color-surface'],
  ['color-primary-strong', 'color-primary-soft'],
  ['color-primary-strong', 'color-viewer-top'],
  ['color-primary-strong', 'color-viewer-bottom'],
  ['color-on-primary', 'color-primary-strong'],
  ['color-link', 'color-surface-sunken'],
  // The friendly tints (2026 refresh): the hero eyebrow and quick-link icon chips.
  ['color-accent-strong', 'color-accent-soft'],
  ['color-sky-strong', 'color-sky-soft'],
  ['color-berry-strong', 'color-berry-soft'],
];

const NON_TEXT_PAIRS: [string, string][] = [
  ['color-focus', 'color-bg'],
  ['color-focus', 'color-surface'],
  ['color-focus', 'color-surface-alt'],
  ['color-border', 'color-bg'],
  ['color-border', 'color-surface'],
  ['color-focus', 'color-primary-soft'],
  ['color-focus', 'color-viewer-top'],
  ['color-focus', 'color-viewer-bottom'],
  // Icons beside text in the header, footer and quick-link tiles.
  ['color-primary', 'color-surface'],
  ['color-primary', 'color-primary-soft'],
  ['color-primary-strong', 'color-primary-soft'],
  ['color-sky-strong', 'color-sky-soft'],
  ['color-berry-strong', 'color-berry-soft'],
  ['color-accent-strong', 'color-accent-soft'],
];

describe.each(Object.entries(themes))('%s theme', (_name, tokens) => {
  it.each(TEXT_PAIRS)('%s on %s meets 4.5:1', (fg, bg) => {
    expect(contrastRatio(tokens[fg]!, tokens[bg]!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NON_TEXT_PAIRS)('%s against %s meets 3:1', (fg, bg) => {
    expect(contrastRatio(tokens[fg]!, tokens[bg]!)).toBeGreaterThanOrEqual(3);
  });
});

describe('contrastRatio', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });
});
