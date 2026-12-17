/**
 * The Dinoverse mark: a friendly long-necked sauropod on a green tile, drawn by hand for this
 * project (no third-party artwork). public/favicon.svg, every PNG icon and the social preview
 * image are made from it by scripts/make-icons.ts, and src/components/Logo.tsx draws the same
 * shapes in the header.
 */

/** The sauropod's shapes in a 64 × 64 box, without fills. */
export const SAUROPOD = {
  body: 'M12 40.5C12 33.5 19 29 28 29c5 0 8.5 1.4 10.6 3.3L40 17.5c.3-3.4 2.9-6 6.4-6.2l2.9-.1c3.4 0 6.2 2 7 5 .3 1.2-.6 2.3-1.8 2.3h-6.6l-1.4 16.3c-.2 2.4-.9 4.6-2.1 6.5v9.4a2 2 0 0 1-2 2h-2.6a2 2 0 0 1-2-2v-6.6c-1.7.5-3.5.7-5.4.7H25v5.9a2 2 0 0 1-2 2h-2.6a2 2 0 0 1-2-2v-7.6c-1-.5-1.9-1.1-2.7-1.8C11.4 44 6.3 45.6 2.8 44.7 1.6 44.4 1.5 42.8 2.6 42.3 6 40.7 9.4 40.7 12 40.5Z',
  eye: { cx: 48.6, cy: 15.2, r: 1.5 },
  ground: { x: 8, y: 55, width: 48, height: 3, rx: 1.5 },
} as const;

export const BRAND = {
  green: '#1f6f4a',
  greenDark: '#164f35',
  cream: '#fff8ec',
  amber: '#f08a3e',
  ink: '#2a2118',
} as const;

/** The full-colour mark as an SVG document. `bleed` drops the rounded corners (maskable icons). */
export function markSvg({ bleed = false, scale = 1 }: { bleed?: boolean; scale?: number } = {}) {
  const inset = (64 - 64 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <title>Dinoverse</title>
  <rect width="64" height="64" rx="${bleed ? 0 : 14}" fill="${BRAND.green}"/>
  <g transform="translate(${inset} ${inset}) scale(${scale})">
    <rect x="${SAUROPOD.ground.x}" y="${SAUROPOD.ground.y}" width="${SAUROPOD.ground.width}" height="${SAUROPOD.ground.height}" rx="${SAUROPOD.ground.rx}" fill="${BRAND.amber}"/>
    <path d="${SAUROPOD.body}" fill="${BRAND.cream}"/>
    <circle cx="${SAUROPOD.eye.cx}" cy="${SAUROPOD.eye.cy}" r="${SAUROPOD.eye.r}" fill="${BRAND.green}"/>
  </g>
</svg>
`;
}

/** Safari's pinned-tab icon: one colour, no background. */
export function maskIconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="${SAUROPOD.body}"/>
  <rect x="${SAUROPOD.ground.x}" y="${SAUROPOD.ground.y}" width="${SAUROPOD.ground.width}" height="${SAUROPOD.ground.height}" rx="${SAUROPOD.ground.rx}"/>
</svg>
`;
}
