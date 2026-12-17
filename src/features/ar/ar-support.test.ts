import { describe, expect, it } from 'vitest';
import {
  arAttributes,
  arModesFor,
  canQuickLook,
  canSceneViewer,
  canWebXr,
  detectArSupport,
  isHandheld,
  NO_AR,
  photoHint,
  sizesFor,
  tableTopScale,
  type ArEnvironment,
} from './ar-support';

const docWith = (supports: (token: string) => boolean) =>
  ({ createElement: () => ({ relList: { supports } }) }) as unknown as Document;

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Version/18.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/140 Mobile Safari/537.36';
const xr = (supported: boolean | Error): ArEnvironment['xr'] => ({
  isSessionSupported: () =>
    supported instanceof Error ? Promise.reject(supported) : Promise.resolve(supported),
});

describe('AR capability detection (#86, AR4)', () => {
  it('finds AR Quick Look on iPhone Safari, and on iPads that say they are Macs', () => {
    const ar = docWith((token) => token === 'ar');
    expect(canQuickLook({ userAgent: IPHONE, document: ar })).toBe(true);
    expect(
      canQuickLook({ userAgent: MAC, document: ar, platform: 'MacIntel', maxTouchPoints: 5 }),
    ).toBe(true);
  });

  it('leaves out Macs, the Google app on iOS and browsers that throw', () => {
    const ar = docWith(() => true);
    expect(canQuickLook({ userAgent: MAC, document: ar, platform: 'MacIntel' })).toBe(false);
    expect(canQuickLook({ userAgent: `${IPHONE} GSA/300`, document: ar })).toBe(false);
    const throwing = docWith(() => {
      throw new TypeError('rel attribute has no supported tokens');
    });
    expect(canQuickLook({ userAgent: IPHONE, document: throwing })).toBe(false);
  });

  it('trusts Chrome on iOS to hand over to Quick Look, as model-viewer does', () => {
    expect(canQuickLook({ userAgent: `${IPHONE} CriOS/140` })).toBe(true);
  });

  it('offers Scene Viewer on Android, but not in Firefox or on desktops', () => {
    expect(canSceneViewer({ userAgent: ANDROID })).toBe(true);
    expect(canSceneViewer({ userAgent: 'Mozilla/5.0 (Android 14; Mobile) Firefox/140' })).toBe(
      false,
    );
    expect(canSceneViewer({ userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140' })).toBe(false);
  });

  it('asks the browser about WebXR AR, and needs hit testing', async () => {
    expect(await canWebXr({ userAgent: ANDROID, xr: xr(true), hasHitTest: true })).toBe(true);
    expect(await canWebXr({ userAgent: ANDROID, xr: xr(true), hasHitTest: false })).toBe(false);
    expect(await canWebXr({ userAgent: ANDROID, xr: xr(false), hasHitTest: true })).toBe(false);
    expect(await canWebXr({ userAgent: ANDROID, xr: xr(new Error('no')), hasHitTest: true })).toBe(
      false,
    );
    expect(await canWebXr({ userAgent: ANDROID })).toBe(false);
  });

  it('finds nothing on a desktop', async () => {
    expect(
      await detectArSupport({ userAgent: 'Mozilla/5.0 (Windows NT 10.0) Firefox/140' }),
    ).toEqual(NO_AR);
  });
});

describe('Life-size and Table-top size (#87, AR7)', () => {
  it('scales every Creature to about 60 cm, never bigger than life', () => {
    expect(tableTopScale({}, 12)).toBeCloseTo(0.05);
    expect(tableTopScale({}, 1.2)).toBeCloseTo(0.5);
    expect(tableTopScale({}, 0.4)).toBe(1);
    expect(tableTopScale({}, 12) * 12).toBeCloseTo(0.6);
  });

  it('uses the entry’s own tableTopScale when it has one', () => {
    expect(tableTopScale({ tableTopScale: 0.04 }, 12.3)).toBe(0.04);
  });

  it('keeps Scene Viewer for Life-size only, because it ignores the scale', () => {
    expect(arModesFor('life-size')).toBe('webxr scene-viewer quick-look');
    expect(arModesFor('table-top')).toBe('webxr quick-look');
  });

  it('offers Table-top size only where it opens at the right scale', () => {
    const sceneViewerOnly = { ...NO_AR, sceneViewer: true };
    expect(sizesFor(0.05, sceneViewerOnly)).toEqual(['life-size']);
    expect(sizesFor(0.05, { ...sceneViewerOnly, webxr: true })).toEqual(['life-size', 'table-top']);
    expect(sizesFor(0.05, { ...NO_AR, quickLook: true })).toEqual(['life-size', 'table-top']);
    expect(sizesFor(1, { ...NO_AR, quickLook: true })).toEqual(['life-size']);
    expect(sizesFor(0.05, NO_AR)).toEqual([]);
  });

  it('launches on the floor at the chosen scale, and lets the platform pinch-resize (AR9)', () => {
    const life = arAttributes({ size: 'life-size', scale: 1, src: 'a.glb', alt: 'T. rex' });
    expect(life).toMatchObject({
      ar: '',
      'ar-modes': 'webxr scene-viewer quick-look',
      'ar-placement': 'floor',
      'ar-scale': 'auto',
      scale: '1 1 1',
      loading: 'lazy',
      reveal: 'manual',
      // Grounded with a soft contact shadow (AR8); any model animation plays in AR (AR13).
      'shadow-intensity': '1',
      'shadow-softness': '1',
      autoplay: '',
    });
    expect(life['ios-src']).toBeUndefined();
    const small = arAttributes({ size: 'table-top', scale: 0.6 / 12.3, src: 'a.glb', alt: 'x' });
    expect(small.scale).toBe('0.04878 0.04878 0.04878');
  });

  it('uses a hand-made USDZ for Life-size only, since Quick Look would ignore the scale', () => {
    const options = { scale: 0.05, src: 'a.glb', iosSrc: 'a.usdz', alt: 'x' } as const;
    expect(arAttributes({ ...options, size: 'life-size' })['ios-src']).toBe('a.usdz');
    expect(arAttributes({ ...options, size: 'table-top' })['ios-src']).toBeUndefined();
  });
});

describe('isHandheld (#89)', () => {
  it('tells phones and tablets from desktops', () => {
    expect(isHandheld({ userAgent: IPHONE })).toBe(true);
    expect(isHandheld({ userAgent: ANDROID })).toBe(true);
    expect(
      isHandheld({ userAgent: 'Mozilla/5.0 (Android 14; Mobile; rv:140.0) Firefox/140' }),
    ).toBe(true);
    // iPadOS Safari calls itself a Mac, but has a touch screen.
    expect(isHandheld({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
    expect(isHandheld({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
    expect(isHandheld({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140' })).toBe(
      false,
    );
  });
});

describe('photoHint (AR11)', () => {
  it('points to the platform’s own photo controls and says photos are never kept', () => {
    const quickLook = photoHint({ ...NO_AR, quickLook: true });
    expect(quickLook).toMatch(/round white button/);
    const android = photoHint({ ...NO_AR, sceneViewer: true, webxr: true });
    expect(android).toMatch(/screenshot buttons/);
    for (const hint of [quickLook, android]) expect(hint).toMatch(/never sees or keeps them/);
  });
});
