/**
 * CI gate 2: every model, audio file and image has a Credit (PRD §9.2b, §10.2 rule 1).
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { LoadedContent } from './content.ts';
import { listFiles } from './files.ts';

export const CREDITED_FOLDERS = ['models', 'audio', 'images'] as const;

/** Files that are not assets and need no Credit. */
const IGNORED = new Set(['.gitkeep', '.DS_Store', 'README.md']);

export interface CreditReport {
  /** Asset files under public/ that no Credit lists. */
  uncredited: string[];
  /** Credit ids referenced by Creatures that do not exist. */
  unresolved: { creature: string; field: string; credit: string }[];
  /** Files listed in a Credit that do not exist under public/. */
  missingFiles: { credit: string; file: string }[];
  /** 3D-print files whose model Credit does not allow printing or does not list the file (C6). */
  unprintable: { creature: string; file: string; credit: string; problem: string }[];
}

export function checkCredits(publicDir: string, content: LoadedContent): CreditReport {
  const assets = CREDITED_FOLDERS.flatMap((folder) =>
    listFiles(join(publicDir, folder), publicDir).filter(
      (path) => !IGNORED.has(path.split('/').pop() ?? ''),
    ),
  );
  const credited = new Set(content.credits.flatMap((credit) => credit.files));
  const creditIds = new Set(content.credits.map((credit) => credit.id));

  const unresolved: CreditReport['unresolved'] = [];
  for (const { creature } of content.creatures) {
    const refs: [string, string][] = [
      ['models.life.credit', creature.models.life.credit],
      ['image.credit', creature.image.credit],
    ];
    if (creature.models.fossil) refs.push(['models.fossil.credit', creature.models.fossil.credit]);
    for (const [field, credit] of refs) {
      if (!creditIds.has(credit)) unresolved.push({ creature: creature.id, field, credit });
    }
  }

  const missingFiles = content.credits.flatMap((credit) =>
    credit.files
      .filter((file) => !existsSync(join(publicDir, file)))
      .map((file) => ({ credit: credit.id, file })),
  );

  const unprintable: CreditReport['unprintable'] = [];
  for (const { creature } of content.creatures) {
    for (const model of [creature.models.life, creature.models.fossil]) {
      if (!model?.print) continue;
      const credit = content.credits.find((candidate) => candidate.id === model.credit);
      if (!credit) continue; // Reported as unresolved above.
      const entry = { creature: creature.id, file: model.print, credit: credit.id };
      if (!credit.print3d) {
        unprintable.push({ ...entry, problem: 'its Credit does not have "print3d": true' });
      } else if (!credit.files.includes(model.print)) {
        unprintable.push({ ...entry, problem: 'its Credit does not list the file' });
      }
    }
  }

  return {
    uncredited: assets.filter((asset) => !credited.has(asset)),
    unresolved,
    missingFiles,
    unprintable,
  };
}

export const creditReportOk = (report: CreditReport) =>
  report.uncredited.length === 0 &&
  report.unresolved.length === 0 &&
  report.missingFiles.length === 0 &&
  report.unprintable.length === 0;
