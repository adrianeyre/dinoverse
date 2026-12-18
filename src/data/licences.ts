/**
 * Links to the legal text of every licence used in `credits.json`. CC BY requires the
 * attribution to include the licence's URI (CC BY 4.0 §3(a)(1)(C)), so the Credits page links
 * each Credit's licence (#106).
 */
export const LICENCE_URLS: Readonly<Record<string, string>> = {
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
};

/** The licence's legal-text URL, or undefined for a licence we have no link for. */
export function licenceUrl(licence: string): string | undefined {
  return LICENCE_URLS[licence];
}
