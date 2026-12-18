/**
 * Turns a Creature drawing into a black silhouette. A CSS filter alone would also blacken the
 * drawing's backdrop, so the backdrop is removed first. Creature drawings are 640×360 SVGs
 * whose first two shapes are always the backdrop and the ground (sky and water for flyers).
 */
import { useEffect, useState } from 'react';
import { assetUrl } from '../data';

const SVG_NS = 'http://www.w3.org/2000/svg';
const NOT_SHAPES = new Set(['title', 'desc', 'defs', 'style', 'metadata']);

/** The silhouette as an SVG data URL, or null when the text is not an SVG. */
export const silhouetteSvg = (svgText: string) => drawingSvg(svgText, 'silhouette');

/** The drawing in its own colours with the backdrop removed, as an SVG data URL (My Dino Park). */
export const cutoutSvg = (svgText: string) => drawingSvg(svgText, 'cutout');

type Look = 'silhouette' | 'cutout';

function drawingSvg(svgText: string, look: Look): string | null {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.localName !== 'svg' || doc.getElementsByTagName('parsererror').length > 0) return null;
  for (const element of Array.from(root.children)) {
    if (element.localName === 'title' || element.localName === 'desc') element.remove();
  }
  Array.from(root.children)
    .filter((element) => !NOT_SHAPES.has(element.localName))
    .slice(0, 2)
    .forEach((element) => element.remove());
  if (look === 'silhouette') {
    const style = doc.createElementNS(SVG_NS, 'style');
    style.textContent = '*{fill:#000!important;stroke:#000!important}';
    root.insertBefore(style, root.firstChild);
  }
  root.removeAttribute('aria-labelledby');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(root))}`;
}

const cache = new Map<string, Promise<string | null>>();

function loadDrawing(file: string, look: Look): Promise<string | null> {
  const cacheKey = `${look}:${file}`;
  let pending = cache.get(cacheKey);
  if (!pending) {
    pending = Promise.resolve()
      .then(() => fetch(assetUrl(file)))
      .then((response) => (response.ok ? response.text() : null))
      .then((text) => (text ? drawingSvg(text, look) : null))
      .catch(() => null);
    cache.set(cacheKey, pending);
  }
  return pending;
}

/** The silhouette data URL for a drawing, once loaded; null while loading or if it fails. */
export const useSilhouette = (file: string) => useDrawing(file, 'silhouette');

/** The drawing without its backdrop, once loaded; null while loading or if it fails. */
export const useCutout = (file: string) => useDrawing(file, 'cutout');

function useDrawing(file: string, look: Look): string | null {
  const [loaded, setLoaded] = useState<{ file: string; src: string | null } | null>(null);
  useEffect(() => {
    let current = true;
    loadDrawing(file, look).then((src) => {
      if (current) setLoaded({ file, src });
    });
    return () => {
      current = false;
    };
  }, [file, look]);
  return loaded?.file === file ? loaded.src : null;
}
