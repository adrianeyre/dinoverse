import { useEffect, useRef, useState } from 'react';
import { fpsRequested } from './fps';

/**
 * Shows the 3D canvas's frame rate and quality when the URL has `?fps`, for example
 * `#/creatures/tyrannosaurus-rex?fps`. It is for grown-ups measuring devices (docs/performance.md);
 * children never see it.
 */
export function FpsReadout() {
  // Read straight from the address, so it also works where there is no router (tests, previews).
  const [enabled] = useState(fpsRequested);
  const ref = useRef<HTMLOutputElement>(null);
  const [reading, setReading] = useState({ fps: '–', quality: '–', min: Infinity });

  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => {
      // The 3D canvas, or any other scene that reports `data-fps` (My Dino Park).
      const canvas = ref.current?.parentElement?.querySelector<HTMLElement>('[data-fps]');
      const fps = canvas?.dataset.fps;
      if (!fps || fps === '0') return;
      setReading((previous) => ({
        fps,
        quality: canvas.dataset.quality ?? '–',
        min: Math.min(previous.min, Number(fps)),
      }));
    }, 500);
    return () => clearInterval(timer);
  }, [enabled]);

  if (!enabled) return null;
  return (
    <output
      ref={ref}
      data-testid="fps-readout"
      style={{
        position: 'absolute',
        top: 8,
        left: 8,
        zIndex: 30,
        padding: '4px 10px',
        borderRadius: 8,
        background: 'rgb(0 0 0 / 70%)',
        color: '#fff',
        font: '700 14px/1.4 monospace',
        pointerEvents: 'none',
      }}
    >
      {reading.fps} fps · lowest {Number.isFinite(reading.min) ? reading.min : '–'} · quality{' '}
      {reading.quality}
    </output>
  );
}
