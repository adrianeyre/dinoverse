import { describe, expect, it, vi } from 'vitest';
import { pathFromLegacyHash, redirectLegacyHash } from './legacy-hash';

describe('old hash addresses (ADR 0009)', () => {
  it('turns a hash route into its path, keeping its query and section', () => {
    expect(pathFromLegacyHash('#/creatures/triceratops')).toBe('/creatures/triceratops');
    expect(pathFromLegacyHash('#/')).toBe('/');
    expect(pathFromLegacyHash('#/lineup?with=tyrannosaurus-rex')).toBe(
      '/lineup?with=tyrannosaurus-rex',
    );
    expect(pathFromLegacyHash('#/about-science#colour')).toBe('/about-science#colour');
    expect(pathFromLegacyHash('#/credits', '/dinoverse/')).toBe('/dinoverse/credits');
  });

  it('leaves ordinary in-page anchors and empty hashes alone', () => {
    expect(pathFromLegacyHash('#main')).toBeNull();
    expect(pathFromLegacyHash('')).toBeNull();
  });

  it('replaces the address without adding a history entry', () => {
    const history = { state: { idx: 0 }, replaceState: vi.fn() };
    expect(redirectLegacyHash({ hash: '#/creatures/triceratops/quiz' }, history, '/')).toBe(true);
    expect(history.replaceState).toHaveBeenCalledWith(
      { idx: 0 },
      '',
      '/creatures/triceratops/quiz',
    );
    expect(redirectLegacyHash({ hash: '#main' }, history, '/')).toBe(false);
    expect(history.replaceState).toHaveBeenCalledTimes(1);
  });

  it('rewrites the real address in the browser', () => {
    window.history.replaceState(null, '', '/#/park?fps');
    redirectLegacyHash();
    expect(window.location.pathname).toBe('/park');
    expect(window.location.search).toBe('?fps');
    expect(window.location.hash).toBe('');
    window.history.replaceState(null, '', '/');
  });
});
