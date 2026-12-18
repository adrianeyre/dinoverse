import { describe, expect, it } from 'vitest';
import { FpsMonitor, chooseModelFile, prefersLightModels, prefetchWhenIdle } from './performance';

const desktop = {
  matchMedia: () => ({ matches: false }) as MediaQueryList,
  screen: { width: 1920, height: 1080 } as Screen,
};
const tablet = {
  matchMedia: () => ({ matches: true }) as MediaQueryList,
  screen: { width: 1024, height: 768 } as Screen,
};

describe('LOD choice (§10.4)', () => {
  it('uses lighter models on small touch screens, low memory, few cores or slow networks', () => {
    expect(prefersLightModels({ hardwareConcurrency: 8, deviceMemory: 8 }, desktop)).toBe(false);
    expect(prefersLightModels({ hardwareConcurrency: 8 }, tablet)).toBe(true);
    expect(prefersLightModels({ hardwareConcurrency: 8, deviceMemory: 2 }, desktop)).toBe(true);
    expect(prefersLightModels({ hardwareConcurrency: 2 }, desktop)).toBe(true);
    expect(
      prefersLightModels({ hardwareConcurrency: 8, connection: { effectiveType: '3g' } }, desktop),
    ).toBe(true);
    expect(
      prefersLightModels({ hardwareConcurrency: 8, connection: { saveData: true } }, desktop),
    ).toBe(true);
  });

  it('picks the LOD file only when one exists', () => {
    expect(chooseModelFile({ file: 'a.glb', lod: 'a-lod.glb' }, true)).toBe('a-lod.glb');
    expect(chooseModelFile({ file: 'a.glb', lod: 'a-lod.glb' }, false)).toBe('a.glb');
    expect(chooseModelFile({ file: 'a.glb' }, true)).toBe('a.glb');
  });
});

describe('automatic quality fallback (§11.4)', () => {
  const run = (monitor: FpsMonitor, fps: number, seconds: number) => {
    let declined = false;
    for (let i = 0; i < fps * seconds; i++) declined = monitor.sample(1 / fps) || declined;
    return declined;
  };

  it('drops quality when the frame rate stays below 30 fps', () => {
    const monitor = new FpsMonitor();
    expect(run(monitor, 20, 2)).toBe(false); // warm-up while models upload
    expect(run(monitor, 20, 3.5)).toBe(true);
    expect(monitor.fps).toBeLessThan(30);
  });

  it('ignores a short stutter and stays high at 60 fps', () => {
    const monitor = new FpsMonitor();
    run(monitor, 60, 2);
    expect(run(monitor, 20, 1.5)).toBe(false);
    expect(run(monitor, 60, 10)).toBe(false);
    expect(monitor.fps).toBeGreaterThan(55);
  });

  it('reports only once', () => {
    const monitor = new FpsMonitor(1, 0);
    expect(run(monitor, 10, 1.5)).toBe(true);
    expect(run(monitor, 10, 3)).toBe(false);
  });
});

describe('idle preload (§10.4)', () => {
  it('adds a prefetch link for the next likely model once, when idle', async () => {
    prefetchWhenIdle('/dinoverse/models/next.glb');
    prefetchWhenIdle('/dinoverse/models/next.glb');
    await new Promise((resolve) => setTimeout(resolve, 1600));
    const links = document.head.querySelectorAll('link[rel="prefetch"]');
    expect([...links].map((l) => l.getAttribute('href'))).toEqual(['/dinoverse/models/next.glb']);
  });
});
