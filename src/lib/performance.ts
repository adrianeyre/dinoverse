/**
 * Model loading and rendering performance helpers (PRD §10.4, §11.4, §12.4).
 * Nothing here imports three.js, so it is safe to use outside the lazy 3D chunk.
 */
import { create } from 'zustand';

interface NavigatorHints {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

/** True on phones, small touch tablets, low-memory or slow-network devices (§10.4 LOD). */
export function prefersLightModels(
  nav: NavigatorHints | undefined = typeof navigator === 'undefined' ? undefined : navigator,
  win: Pick<Window, 'matchMedia' | 'screen'> | undefined = typeof window === 'undefined'
    ? undefined
    : window,
): boolean {
  if (!nav) return false;
  if (nav.connection?.saveData) return true;
  if (['slow-2g', '2g', '3g'].includes(nav.connection?.effectiveType ?? '')) return true;
  if (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) return true;
  if (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 4) return true;
  if (win?.matchMedia?.('(pointer: coarse)').matches) {
    const longest = Math.max(win.screen?.width ?? 0, win.screen?.height ?? 0);
    if (longest > 0 && longest < 1100) return true;
  }
  return false;
}

interface QualityState {
  /** Set by the automatic fallback when the frame rate stays low; lasts for this visit. */
  low: boolean;
  setLow: (low: boolean) => void;
}

export const useQuality = create<QualityState>()((set) => ({
  low: false,
  setLow: (low) => set({ low }),
}));

/** Picks the LOD file when the device is light or quality has dropped, if one exists. */
export function chooseModelFile(ref: { file: string; lod?: string }, light: boolean): string {
  return light && ref.lod ? ref.lod : ref.file;
}

const prefetched = new Set<string>();

/** Downloads a URL into the HTTP cache once the browser is idle (§10.4 preload). */
export function prefetchWhenIdle(url: string): () => void {
  if (typeof document === 'undefined' || prefetched.has(url)) return () => {};
  const run = () => {
    if (prefetched.has(url)) return;
    prefetched.add(url);
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = url;
    link.dataset.dinoversePrefetch = 'true';
    document.head.appendChild(link);
  };
  const idle = (
    window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    }
  ).requestIdleCallback;
  if (idle) {
    const handle = idle(run, { timeout: 5000 });
    return () => window.cancelIdleCallback?.(handle);
  }
  const timer = setTimeout(run, 1500);
  return () => clearTimeout(timer);
}

/** The frame rate below which quality drops (§11.4, §12.4). */
export const MIN_FPS = 30;

/**
 * Watches frame times and reports when the frame rate has stayed below MIN_FPS for several
 * one-second windows in a row. The first seconds are ignored while models upload to the GPU.
 */
export class FpsMonitor {
  private elapsed = 0;
  private frames = 0;
  private warmup: number;
  private slowWindows = 0;
  private declined = false;
  /** Frames per second over the last full window. */
  fps = 0;

  constructor(
    private readonly windowsNeeded = 3,
    warmupSeconds = 2,
  ) {
    this.warmup = warmupSeconds;
  }

  /** Feed one frame's delta in seconds. Returns true once, when quality should drop. */
  sample(delta: number): boolean {
    if (this.warmup > 0) {
      this.warmup -= delta;
      return false;
    }
    this.elapsed += delta;
    this.frames += 1;
    if (this.elapsed < 1) return false;
    this.fps = this.frames / this.elapsed;
    this.elapsed = 0;
    this.frames = 0;
    this.slowWindows = this.fps < MIN_FPS ? this.slowWindows + 1 : 0;
    if (!this.declined && this.slowWindows >= this.windowsNeeded) {
      this.declined = true;
      return true;
    }
    return false;
  }
}
