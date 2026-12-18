/**
 * 3D-printable model downloads (PRD C6, #85). A download is offered only when the Creature entry
 * names a print file and the model's Credit says its licence allows it (`print3d: true`).
 */
import type { Creature, Credit, ModelView } from '../../data/schema';

export interface PrintDownload {
  creature: Creature;
  view: ModelView;
  /** Path under public/, for example `models/print/t-rex-life.stl`. */
  file: string;
  credit: Credit;
}

/** Every allowed download, in roster order, Life before Fossil. */
export function printDownloads(
  creatures: readonly Creature[],
  credits: readonly Credit[],
): PrintDownload[] {
  return creatures.flatMap((creature) =>
    (['life', 'fossil'] as const).flatMap((view) => {
      const model = creature.models[view];
      if (!model?.print) return [];
      const credit = credits.find((candidate) => candidate.id === model.credit);
      if (!credit?.print3d || !credit.files.includes(model.print)) return [];
      return [{ creature, view, file: model.print, credit }];
    }),
  );
}

/** The file name a download is saved as, for example `dinoverse-t-rex-life.stl`. */
export const downloadName = (download: PrintDownload) =>
  `dinoverse-${download.file.split('/').pop()}`;
