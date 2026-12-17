import { describe, expect, it } from 'vitest';
import { credits } from '.';
import { PRINTABLE_LICENCES } from './schema';
import { licenceUrl } from './licences';

describe('licence links (#106)', () => {
  it('has a legal-text link for every Credit, as CC BY attribution requires', () => {
    const missing = credits.filter((credit) => !licenceUrl(credit.licence));
    expect(missing.map((credit) => `${credit.id}: ${credit.licence}`)).toEqual([]);
  });

  it('links every licence that allows 3D-printable copies to creativecommons.org', () => {
    for (const licence of PRINTABLE_LICENCES) {
      expect(licenceUrl(licence)).toMatch(/^https:\/\/creativecommons\.org\//);
    }
  });

  it('gives no link for an unknown licence', () => {
    expect(licenceUrl('All rights reserved')).toBeUndefined();
  });
});
