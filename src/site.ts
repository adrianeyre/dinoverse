/**
 * What search engines, social networks and the footer are told about Dinoverse (ADR 0006).
 * The build writes these into index.html (scripts/seo.ts), the web app manifest and the sitemap;
 * the footer and the page titles read them at runtime.
 *
 * Keep this file free of browser-only code: scripts/seo.ts imports it under Node.
 */
export const SITE = {
  name: 'Dinoverse',
  /** Where GitHub Pages publishes the site: its own domain, set by public/CNAME. */
  url: 'https://dinoverse.adrianeyre.co.uk/',
  repository: 'https://github.com/adrianeyre/dinoverse',
  author: 'Adrian Eyre',
  authorUrl: 'https://github.com/adrianeyre',
  /** The home page's strapline, and the second half of its title. */
  tagline: 'Explore Dinosaurs in 3D and AR',
  /** 150 to 160 characters, so search results show it whole. */
  description:
    'Spin realistic 3D dinosaurs, see them life-size in AR, and learn with facts, read-aloud, quizzes and games. Free for kids, with no ads, accounts or tracking.',
  keywords: [
    'dinosaurs for kids',
    '3D dinosaurs',
    'dinosaur AR',
    'dinosaur facts',
    'dinosaur quiz',
    'dinosaur games',
    'Tyrannosaurus rex',
    'Triceratops',
    'prehistoric creatures',
    'educational website',
  ],
  locale: 'en_GB',
  language: 'en-GB',
  /** The brand colours the manifest and browser chrome use (tokens.css --color-primary, --color-bg). */
  themeColor: '#1f6f4a',
  backgroundColor: '#fff8ec',
  ogImage: {
    path: 'og-image.jpg',
    width: 1200,
    height: 630,
    alt: 'Dinoverse: explore dinosaurs in 3D and AR, with facts, quizzes and games. Free, with no ads.',
  },
} as const;

/** The absolute address of a file or path under the site, such as `og-image.png`. */
export function absoluteUrl(path = ''): string {
  return new URL(path.replace(/^\//, ''), SITE.url).href;
}

/** A page's document title: "Page — Dinoverse", or the home page's own title. */
export function pageTitle(page?: string): string {
  return page ? `${page} — ${SITE.name}` : `${SITE.name}: ${SITE.tagline}`;
}
