/**
 * The part of the AR launcher that touches `<model-viewer>`. This module is only ever reached
 * through `import('./ar-viewer')` in ArLauncher, so it and model-viewer share one lazy chunk and
 * never join the main bundle (ADR 0003, PRD §8.10.4).
 */
import '@google/model-viewer';
import { assetUrl } from '../../data';

export interface ArViewerElement extends HTMLElement {
  canActivateAR: boolean;
  loaded: boolean;
  activateAR: () => Promise<void>;
  dismissPoster: () => void;
  updateComplete?: Promise<unknown>;
}

interface ModelViewerStatics {
  dracoDecoderLocation: string;
  ktx2TranscoderLocation: string;
  meshoptDecoderLocation: string;
  lottieLoaderLocation: string;
}

// model-viewer's decoder locations default to Google's CDN, so they point at our own site instead
// (ADR 0004). AR files use no compression extensions, so nothing is fetched from there anyway.
const statics = customElements.get('model-viewer') as unknown as ModelViewerStatics;
const local = assetUrl('vendor/model-viewer/');
statics.dracoDecoderLocation = local;
statics.ktx2TranscoderLocation = local;
statics.meshoptDecoderLocation = `${local}meshopt_decoder.js`;
statics.lottieLoaderLocation = `${local}lottie.js`;

/** Makes a `<model-viewer>` with the given attributes. It downloads nothing until AR launches. */
export function createArViewer(attributes: Record<string, string>): ArViewerElement {
  const element = document.createElement('model-viewer') as ArViewerElement;
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  // Hide model-viewer's own AR button: the page's buttons launch AR.
  const slot = document.createElement('span');
  slot.slot = 'ar-button';
  slot.hidden = true;
  element.append(slot);
  return element;
}

/**
 * Waits for model-viewer to pick an AR mode. It does that asynchronously after its attributes
 * change (WebXR asks the browser first), so `canActivateAR` is only trustworthy afterwards.
 */
export async function whenArModeChosen(element: ArViewerElement, timeoutMs = 1500) {
  await element.updateComplete;
  const started = Date.now();
  while (!element.canActivateAR && Date.now() - started < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return element.canActivateAR;
}
