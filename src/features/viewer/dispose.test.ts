import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdModel } from './dispose';

describe('holdModel', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('frees the model once nothing holds it', () => {
    const free = vi.fn();
    const release = holdModel('a.glb', free);
    release();
    expect(free).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(free).toHaveBeenCalledTimes(1);
  });

  it('keeps the model when it is taken again straight away (StrictMode remount)', () => {
    const free = vi.fn();
    holdModel('b.glb', free)();
    const release = holdModel('b.glb', free);
    vi.runAllTimers();
    expect(free).not.toHaveBeenCalled();
    release();
    vi.runAllTimers();
    expect(free).toHaveBeenCalledTimes(1);
  });

  it('counts each model separately', () => {
    const freeA = vi.fn();
    const freeB = vi.fn();
    holdModel('c.glb', freeA)();
    holdModel('d.glb', freeB);
    vi.runAllTimers();
    expect(freeA).toHaveBeenCalledTimes(1);
    expect(freeB).not.toHaveBeenCalled();
  });
});
