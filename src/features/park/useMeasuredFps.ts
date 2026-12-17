import { useEffect, type RefObject } from 'react';
import { fpsRequested } from '../../components/fps';

/**
 * Only when the address has `?fps` (grown-ups measuring a device, docs/performance.md): counts
 * animation frames and writes the rate to the element's `data-fps` once a second, for
 * FpsReadout and `npm run measure:fps`. Children never pay for this: without `?fps` the park
 * runs no per-frame JavaScript at all.
 */
export function useMeasuredFps(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!fpsRequested()) return;
    let frames = 0;
    let since = performance.now();
    let id = requestAnimationFrame(function tick(now) {
      frames += 1;
      if (now - since >= 1000) {
        if (ref.current)
          ref.current.dataset.fps = String(Math.round((frames * 1000) / (now - since)));
        frames = 0;
        since = now;
      }
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [ref]);
}
