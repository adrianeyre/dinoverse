/**
 * Every icon and splash screen Dinoverse ships, in one list: scripts/make-icons.ts draws them and
 * scripts/seo.ts links them from each page's head, the web app manifest and browserconfig.xml.
 * Files live under public/icons/, except favicon.ico, favicon.svg and apple-touch-icon.png, which
 * browsers and iOS look for at the root of the site.
 */

/** How an icon is drawn from the mark (src/brand.ts). */
export type IconStyle =
  /** The rounded green tile: favicons and Android "any" icons. */
  | 'tile'
  /** A full-bleed square, for iOS (which rounds the corners itself). */
  | 'apple'
  /** Full bleed with the sauropod in the central safe zone, for Android's cropped shapes. */
  | 'maskable'
  /** A white silhouette on transparent, for Android 13+ themed icons. */
  | 'monochrome'
  /** Windows Start tiles: the mark on the tile colour, any shape. */
  | 'windows';

export interface PngIcon {
  file: string;
  width: number;
  height: number;
  style: IconStyle;
}

const square = (file: string, size: number, style: IconStyle): PngIcon => ({
  file,
  width: size,
  height: size,
  style,
});

/** Browser tab and bookmark icons. favicon.ico holds 16, 32 and 48 too. */
export const FAVICONS = [16, 32, 48, 96].map((size) =>
  square(`icons/favicon-${size}x${size}.png`, size, 'tile'),
);
export const ICO_SIZES = [16, 32, 48];

/** Home-screen icons for iPhone (180, 120) and iPad (167, 152). 180 also sits at the root. */
export const APPLE_TOUCH_ICONS = [
  square('apple-touch-icon.png', 180, 'apple'),
  ...[167, 152, 120].map((size) =>
    square(`icons/apple-touch-icon-${size}x${size}.png`, size, 'apple'),
  ),
];

/** Android and Chrome: every density from ldpi (36) to the 512 install icon. */
export const ANDROID_ICONS = [36, 48, 72, 96, 144, 192, 256, 384, 512].map((size) =>
  square(`icons/android-chrome-${size}x${size}.png`, size, 'tile'),
);
export const MASKABLE_ICONS = [192, 512].map((size) =>
  square(`icons/maskable-${size}x${size}.png`, size, 'maskable'),
);
export const MONOCHROME_ICONS = [square('icons/monochrome-512x512.png', 512, 'monochrome')];

/** Windows pinned-site tiles, with their browserconfig.xml element names. */
export const WINDOWS_TILES: (PngIcon & { element: string })[] = [
  { ...square('icons/mstile-70x70.png', 70, 'windows'), element: 'square70x70logo' },
  { ...square('icons/mstile-150x150.png', 150, 'windows'), element: 'square150x150logo' },
  {
    file: 'icons/mstile-310x150.png',
    width: 310,
    height: 150,
    style: 'windows',
    element: 'wide310x150logo',
  },
  { ...square('icons/mstile-310x310.png', 310, 'windows'), element: 'square310x310logo' },
];

export const SAFARI_PINNED_TAB = 'icons/safari-pinned-tab.svg';

export interface SplashScreen {
  /** The device's screen in CSS pixels, portrait. */
  width: number;
  height: number;
  ratio: number;
  devices: string;
}

/**
 * iOS launch screens for an app added to the home screen, portrait only. iOS shows one only when
 * its media query matches the device exactly; others see the background colour.
 */
export const SPLASH_SCREENS: SplashScreen[] = [
  { width: 375, height: 667, ratio: 2, devices: 'iPhone SE, 8' },
  { width: 414, height: 896, ratio: 2, devices: 'iPhone 11, XR' },
  { width: 375, height: 812, ratio: 3, devices: 'iPhone 13 mini, 12 mini, 11 Pro, X' },
  { width: 390, height: 844, ratio: 3, devices: 'iPhone 14, 13, 12, 16e' },
  { width: 428, height: 926, ratio: 3, devices: 'iPhone 14 Plus, 13 Pro Max, 12 Pro Max' },
  { width: 393, height: 852, ratio: 3, devices: 'iPhone 16, 15, 15 Pro, 14 Pro' },
  { width: 430, height: 932, ratio: 3, devices: 'iPhone 16 Plus, 15 Plus, 15 Pro Max, 14 Pro Max' },
  { width: 402, height: 874, ratio: 3, devices: 'iPhone 17, 17 Pro, 16 Pro' },
  { width: 440, height: 956, ratio: 3, devices: 'iPhone 17 Pro Max, 16 Pro Max' },
  { width: 420, height: 912, ratio: 3, devices: 'iPhone Air' },
  { width: 744, height: 1133, ratio: 2, devices: 'iPad mini' },
  { width: 820, height: 1180, ratio: 2, devices: 'iPad, iPad Air 11"' },
  { width: 834, height: 1194, ratio: 2, devices: 'iPad Pro 11"' },
  { width: 1024, height: 1366, ratio: 2, devices: 'iPad Pro 12.9", iPad Air 13"' },
];

export function splashFile({ width, height, ratio }: SplashScreen): string {
  return `icons/splash/apple-splash-${width * ratio}x${height * ratio}.png`;
}

export function splashMedia({ width, height, ratio }: SplashScreen): string {
  return `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`;
}

/** Every PNG drawn from the mark (splash screens and the social card are drawn separately). */
export const PNG_ICONS: PngIcon[] = [
  ...FAVICONS,
  ...APPLE_TOUCH_ICONS,
  ...ANDROID_ICONS,
  ...MASKABLE_ICONS,
  ...MONOCHROME_ICONS,
  ...WINDOWS_TILES,
];
