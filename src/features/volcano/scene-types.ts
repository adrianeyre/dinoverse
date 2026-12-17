import type { VolcanoParams } from '../../data/volcano-params';
import type { ViewerApi } from '../viewer/types';

/** What the Volcano Maker page passes its lazy-loaded 3D scene. */
export interface VolcanoSceneProps {
  params: VolcanoParams;
  /** For the canvas's accessible name. */
  name: string;
  /** True once Erupt! has been pressed: the eruption style's particles run. */
  erupting: boolean;
  /** Pause: nothing moves at all, lava included (V-M7). */
  paused: boolean;
  reducedMotion: boolean;
  /** The low quality tier (ADR 0008): fewer triangles, 1K textures, no shadows or bloom. */
  lowQuality: boolean;
  apiRef: React.RefObject<ViewerApi | null>;
  /** Called once when the frame rate has stayed below 30 fps (§11.4 automatic fallback). */
  onLowFrameRate?: () => void;
  /** Called when the first Volcano is on screen. */
  onReady?: () => void;
  /** Called on every explosive burst, for the boom sound. */
  onBurst?: () => void;
}
