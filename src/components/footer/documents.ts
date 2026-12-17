/**
 * The footer's documents (ADR 0006): the policies, written in Markdown in
 * src/content/legal, and the changelog, CHANGELOG.md at the repository's root. Each loads as its
 * own small chunk the first time its dialog opens, so none of them adds to the first download.
 */
export type FooterDocumentName = 'changelog' | 'privacy' | 'terms' | 'cookies' | 'accessibility';

export interface FooterItem {
  name: FooterDocumentName;
  /** The footer button's text. */
  label: string;
  /** The dialog's heading, when it differs from the label. */
  title?: string;
}

/** The policies, in the order the footer lists them, after the design link and the version. */
export const POLICIES: readonly FooterItem[] = [
  { name: 'privacy', label: 'Privacy Policy' },
  { name: 'terms', label: 'Terms and Conditions' },
  { name: 'cookies', label: 'Cookie Policy' },
  { name: 'accessibility', label: 'Accessibility', title: 'Accessibility Statement' },
];

/** Each document's dialog heading. */
export const DOCUMENT_TITLES: Record<FooterDocumentName, string> = {
  changelog: 'Changelog',
  privacy: 'Privacy Policy',
  terms: 'Terms and Conditions',
  cookies: 'Cookie Policy',
  accessibility: 'Accessibility Statement',
};

const LOADERS: Record<FooterDocumentName, () => Promise<{ default: string }>> = {
  changelog: () => import('../../../CHANGELOG.md?raw'),
  privacy: () => import('../../content/legal/privacy.md?raw'),
  terms: () => import('../../content/legal/terms.md?raw'),
  cookies: () => import('../../content/legal/cookies.md?raw'),
  accessibility: () => import('../../content/legal/accessibility.md?raw'),
};

/** The document's Markdown. */
export async function loadDocument(name: FooterDocumentName): Promise<string> {
  const { default: text } = await LOADERS[name]();
  return text;
}
