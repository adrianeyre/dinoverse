/**
 * The Dinoverse valley picture's published sizes (scripts/make-hero-scene.ts writes them,
 * SceneBackdrop serves them). No browser code here: the build script imports it under Node.
 */
export const SCENE_WIDE = [960, 1280, 1920, 2560, 3840] as const;
export const SCENE_TALL = [720, 1080, 1440] as const;
export type SceneShot = 'wide' | 'tall';

/** The file for one shot at one width, relative to the site's root. */
export const scenePath = (shot: SceneShot, width: number) =>
  `images/scene/valley-${shot}-${width}.webp`;
