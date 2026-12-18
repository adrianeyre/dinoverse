import { SAUROPOD, BRAND } from '../brand';

/**
 * The Dinoverse mark (src/brand.ts): the same sauropod as the favicon and the app icons.
 * Decorative: the text beside it names the site.
 */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className="logo-mark"
    >
      <rect width="64" height="64" rx="14" fill={BRAND.green} />
      <rect {...SAUROPOD.ground} fill={BRAND.amber} />
      <path d={SAUROPOD.body} fill={BRAND.cream} />
      <circle {...SAUROPOD.eye} fill={BRAND.green} />
    </svg>
  );
}
