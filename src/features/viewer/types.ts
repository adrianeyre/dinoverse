import type { Hotspot, ModelView } from '../../data/schema';

/** Imperative camera API the lazy 3D scene exposes to the (non-3D) viewer shell. */
export interface ViewerApi {
  /** Orbit by angles in radians: azimuth (left/right) and polar (up/down). */
  rotate: (azimuth: number, polar: number) => void;
  /** Multiply the camera distance; < 1 zooms in. Clamped to the zoom limits. */
  zoom: (factor: number) => void;
  /** Return the camera to its starting position. */
  reset: () => void;
  /** Tell the scene the child interacted, which pauses auto-rotate for a while. */
  interact: () => void;
  /**
   * Draw the current view and return it as a PNG (V14). Made entirely in the browser: the frame
   * is rendered again and copied straight away, so the canvas needs no `preserveDrawingBuffer`.
   * Hotspot labels are HTML on top of the canvas, so they are not in the picture.
   */
  capture: () => Promise<Blob | null>;
}

/** Which animation clip is chosen and whether it is playing (V11). */
export interface SceneAnimation {
  clip: string | null;
  playing: boolean;
}

/** The habitat photo the scene stands the Creature in. */
export interface SceneHabitat {
  id: string;
  /** The 360° panorama to load. */
  url: string;
  /** How high the photo was taken, in multiples of the Creature's size (see habitats.ts). */
  cameraHeight: number;
  /** Turns the panorama round, in radians. */
  rotation: number;
}

export interface SceneModel {
  view: ModelView;
  url: string;
  /** 0–1. Below 1 only while blending Life and Fossil (V9). */
  opacity: number;
}

export interface SceneProps {
  name: string;
  models: SceneModel[];
  hotspots: Hotspot[];
  selectedHotspot: string | null;
  onSelectHotspot: (hotspot: Hotspot) => void;
  autoRotate: boolean;
  apiRef: React.RefObject<ViewerApi | null>;
  /** Lower pixel ratio and no shadows (§11.4 automatic quality fallback). */
  lowQuality?: boolean;
  /** Called once when the frame rate has stayed below 30 fps. */
  onLowFrameRate?: () => void;
  /** Called when the first model has loaded and been framed. */
  onModelLoaded?: () => void;
  /** The clip to play on the model, in single-view mode only (V11). */
  animation?: SceneAnimation;
  /**
   * Called with the clip names of the model on screen, in single-view mode only. An empty list
   * means it has no animations, so no controls are shown.
   */
  onAnimations?: (clips: string[]) => void;
  /** Stands the Creature in its habitat photo instead of the plain studio; null for the studio. */
  habitat?: SceneHabitat | null;
}

/** Seconds of no interaction before auto-rotate resumes. */
export const AUTO_ROTATE_RESUME_MS = 4000;
