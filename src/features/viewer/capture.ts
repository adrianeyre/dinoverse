/**
 * "Save a picture" (V14, V-M10): draws the current 3D view into a PNG, entirely in the browser.
 * Shared by the Creature viewer and Volcano Maker. Nothing is uploaded anywhere.
 *
 * The WebGL canvas has no `preserveDrawingBuffer`, so a fresh frame is rendered and copied in the
 * same task, before the browser clears it.
 */

export interface CaptureOptions {
  /** The WebGL canvas. */
  source: HTMLCanvasElement;
  /** Renders one frame into `source` right now. */
  render: () => void;
  /**
   * Colours painted behind a see-through canvas, top to bottom. Leave out for a scene that
   * paints its own sky.
   */
  backdrop?: [string, string];
}

export function captureFrame({ source, render, backdrop }: CaptureOptions): Promise<Blob | null> {
  const picture = document.createElement('canvas');
  picture.width = source.width;
  picture.height = source.height;
  const context = picture.getContext('2d');
  if (!context) return Promise.resolve(null);
  if (backdrop) {
    const gradient = context.createLinearGradient(0, 0, 0, picture.height);
    gradient.addColorStop(0, backdrop[0]);
    gradient.addColorStop(1, backdrop[1]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, picture.width, picture.height);
  }
  render();
  context.drawImage(source, 0, 0);
  return new Promise((resolve) => picture.toBlob(resolve, 'image/png'));
}

/** The stage's backdrop colours, from the design tokens. */
export function stageBackdrop(element: Element): [string, string] {
  const style = getComputedStyle(element);
  return [
    style.getPropertyValue('--color-viewer-top').trim() || '#f2e6cc',
    style.getPropertyValue('--color-viewer-bottom').trim() || '#f2e6cc',
  ];
}
