/**
 * AR capability detection and launch settings (PRD §8.10, ADR 0003; #86, #87).
 *
 * Everything here runs without loading `<model-viewer>`, so the Creature page can decide which AR
 * buttons to show before the library is downloaded. The checks mirror the ones model-viewer 4.4
 * makes itself (`lib/constants.js` and `$selectARMode` in `lib/features/ar.js`), so a button we
 * show is one model-viewer will agree to launch. See docs/ar-launcher.md for the reasoning.
 */
import type { Creature } from '../../data/schema';
import { carsSentence, friendlyNumber } from '../size/references';

/** One AR entry (`ar.life` or `ar.fossil`) from a Creature's JSON. */
export type ArModel = NonNullable<NonNullable<Creature['ar']>['life']>;

/** The things a page can learn about the device, passed in so tests can fake any device. */
export interface ArEnvironment {
  /** Used to ask Safari whether `<a rel="ar">` (AR Quick Look) is supported. */
  document?: Pick<Document, 'createElement'>;
  userAgent: string;
  /** `navigator.platform` and `navigator.maxTouchPoints`, to spot iPads that say they are Macs. */
  platform?: string;
  maxTouchPoints?: number;
  /** `navigator.xr`, present in browsers with the WebXR Device API. */
  xr?: { isSessionSupported: (mode: 'immersive-ar') => Promise<boolean> };
  /** Whether `XRSession.prototype.requestHitTestSource` exists (model-viewer needs it). */
  hasHitTest?: boolean;
}

/** Which platform AR viewers this device can open. */
export interface ArSupport {
  /** iPhone/iPad AR Quick Look (USDZ generated on the device, or a hand-made `usdz`). */
  quickLook: boolean;
  /** Android Google Scene Viewer, launched with an intent. Best effort: see `canSceneViewer`. */
  sceneViewer: boolean;
  /** WebXR `immersive-ar` in the browser (Chrome on ARCore phones). */
  webxr: boolean;
}

export const NO_AR: ArSupport = { quickLook: false, sceneViewer: false, webxr: false };

export const hasAnyAr = (support: ArSupport) =>
  support.quickLook || support.sceneViewer || support.webxr;

export function browserEnvironment(): ArEnvironment {
  if (typeof navigator === 'undefined') return { userAgent: '' };
  const nav = navigator as Navigator & { xr?: ArEnvironment['xr'] };
  const session = (globalThis as { XRSession?: { prototype: object } }).XRSession;
  return {
    document: typeof document === 'undefined' ? undefined : document,
    userAgent: nav.userAgent,
    platform: nav.platform,
    maxTouchPoints: nav.maxTouchPoints,
    xr: nav.xr,
    hasHitTest: Boolean(session && 'requestHitTestSource' in session.prototype),
  };
}

export const isIos = (env: ArEnvironment) =>
  /iPad|iPhone|iPod/.test(env.userAgent) ||
  // iPadOS Safari asks for desktop pages and calls itself a Mac, but Macs have no touch screen.
  (env.platform === 'MacIntel' && (env.maxTouchPoints ?? 0) > 1);

/**
 * AR Quick Look: iPhone or iPad, where Safari supports `<a rel="ar">`, or a third-party iOS
 * browser that model-viewer knows can hand over to Quick Look. The Google app (GSA) cannot.
 * Macs also report `rel="ar"`, but only open a 3D preview, so they are left out.
 */
export function canQuickLook(env: ArEnvironment): boolean {
  if (!isIos(env) || /GSA\//.test(env.userAgent)) return false;
  if (/CriOS\/|EdgiOS\/|FxiOS\/|DuckDuckGo\//.test(env.userAgent)) return true;
  try {
    // Some browsers (and jsdom) throw "no supported tokens" instead of returning false.
    return Boolean(env.document?.createElement('a').relList?.supports?.('ar'));
  } catch {
    return false;
  }
}

/**
 * Scene Viewer: any Android browser except Firefox and the Quest browser, as in model-viewer.
 * Scene Viewer needs Google Play Services for AR (ARCore), which a web page cannot detect. This
 * is the honest best effort: on a phone without ARCore, Scene Viewer opens its 3D view instead of
 * AR, or the intent fails and model-viewer falls back to the next mode and reports `failed`, which
 * shows our friendly message.
 */
export function canSceneViewer(env: ArEnvironment): boolean {
  return /android/i.test(env.userAgent) && !/firefox|OculusBrowser/i.test(env.userAgent);
}

/**
 * A phone or tablet, as opposed to a desktop or laptop. Phones and tablets without AR get a short
 * note instead of the desktop QR code, because scanning a code shown on the same device can't work.
 */
export function isHandheld(env: ArEnvironment): boolean {
  return isIos(env) || /Android|Mobile|Silk|Kindle|iPhone|iPad|iPod/i.test(env.userAgent);
}

/** WebXR AR with hit testing, asked of the browser itself (true only where ARCore is available). */
export async function canWebXr(env: ArEnvironment): Promise<boolean> {
  if (!env.xr?.isSessionSupported || !env.hasHitTest) return false;
  try {
    return await env.xr.isSessionSupported('immersive-ar');
  } catch {
    return false;
  }
}

/** The quick, synchronous answer used for the first render (WebXR is filled in later). */
export function guessArSupport(env: ArEnvironment): ArSupport {
  return { quickLook: canQuickLook(env), sceneViewer: canSceneViewer(env), webxr: false };
}

export async function detectArSupport(env: ArEnvironment): Promise<ArSupport> {
  return { ...guessArSupport(env), webxr: await canWebXr(env) };
}

/** Life-size or Table-top size (GLOSSARY). */
export type ArSize = 'life-size' | 'table-top';
export type ArView = 'life' | 'fossil';

/** Table-top size makes every Creature about this long (PRD AR7). */
export const TABLE_TOP_LENGTH_M = 0.6;

/** `min(1, 0.6 / lengthM)`, unless the AR entry sets its own `tableTopScale` (PRD AR7). */
export function tableTopScale(model: Pick<ArModel, 'tableTopScale'>, lengthM: number): number {
  if (model.tableTopScale) return model.tableTopScale;
  return lengthM > 0 ? Math.min(1, TABLE_TOP_LENGTH_M / lengthM) : 1;
}

/**
 * Which AR modes may be used for a size. Life-size can use all three. Table-top size leaves out
 * Scene Viewer, because its intent only carries the GLB's address: it ignores model-viewer's
 * `scale` and would always open the Creature at life size. WebXR applies `scale` in the scene,
 * and the USDZ made for Quick Look includes it.
 */
export function arModesFor(size: ArSize): string {
  return size === 'life-size' ? 'webxr scene-viewer quick-look' : 'webxr quick-look';
}

/** Whether a size can open here, at the right scale. */
export function canLaunch(size: ArSize, support: ArSupport): boolean {
  return size === 'life-size' ? hasAnyAr(support) : support.webxr || support.quickLook;
}

/**
 * The sizes to offer for one AR model. Table-top size is skipped when it would not be any smaller
 * (a Creature 60 cm long or less) or when this device can only open Scene Viewer.
 */
export function sizesFor(scale: number, support: ArSupport): ArSize[] {
  const sizes: ArSize[] = [];
  if (canLaunch('life-size', support)) sizes.push('life-size');
  if (scale < 1 && canLaunch('table-top', support)) sizes.push('table-top');
  return sizes;
}

/**
 * model-viewer attributes for one AR launch (§8.10.4).
 *
 * `ar-scale="auto"` lets children pinch to resize in every viewer (AR9). Each viewer still opens
 * the model at 100% of its authored size times `scale`, so Life-size opens at the real length and
 * can be measured, and each viewer snaps back to 100% when pinched close to it. `"fixed"` would
 * lock the size: WebXR turns pinch off, Quick Look gets `allowsContentScaling=0` and Scene Viewer
 * gets `resizable=false`.
 *
 * `reveal="manual"` with `loading="lazy"` stops model-viewer downloading the AR model until AR is
 * actually launched (or `dismissPoster()` is called), so the elements can be made ahead of time.
 */
export function arAttributes(options: {
  size: ArSize;
  scale: number;
  src: string;
  iosSrc?: string;
  alt: string;
}): Record<string, string> {
  const scale = String(+options.scale.toFixed(5));
  const attributes: Record<string, string> = {
    ar: '',
    'ar-modes': arModesFor(options.size),
    'ar-placement': 'floor',
    'ar-scale': 'auto',
    scale: `${scale} ${scale} ${scale}`,
    // A soft contact shadow under the feet, so the Creature looks grounded (AR8). model-viewer draws
    // it in WebXR; Scene Viewer and Quick Look draw their own floor shadow.
    'shadow-intensity': '1',
    'shadow-softness': '1',
    // Plays the model's first animation where the model has one and the viewer supports it
    // (AR13). No AR model has an animation yet, so nothing moves today.
    autoplay: '',
    loading: 'lazy',
    reveal: 'manual',
    src: options.src,
    alt: options.alt,
  };
  // A hand-made USDZ is used as-is by Quick Look, so model-viewer's `scale` would not reach it.
  // It is only used for Life-size; Table-top size falls back to the USDZ made on the device.
  if (options.iosSrc && options.size === 'life-size') attributes['ios-src'] = options.iosSrc;
  return attributes;
}

/** The size reference line shown before launching, e.g. "T. rex is about 12 m long, as long as 3 cars." (AR14). */
export function sizeSentence(creature: Pick<Creature, 'size'>, name: string): string {
  const cars = carsSentence(creature);
  const lower = cars.charAt(0).toLowerCase() + cars.slice(1);
  return `${name} is about ${friendlyNumber(creature.size.lengthM)} m long, ${lower}.`;
}

/**
 * How to take a photo in AR with the platform's own controls (AR11). Dinoverse never takes,
 * keeps or sends photos: they go straight to the device's own photo library.
 */
export function photoHint(support: ArSupport): string {
  const how = support.quickLook
    ? 'To take a photo, tap the round white button at the bottom of the AR screen.'
    : 'To take a photo, press your device’s screenshot buttons. On most phones that is power and volume down together.';
  return `${how} Photos go to your own photo gallery. Dinoverse never sees or keeps them.`;
}
