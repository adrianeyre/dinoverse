/**
 * The audio asset rules (PRD A5, #93): every file under public/audio/ is small and has a CC0 or
 * self-made Credit, and every Creature sound points at a real file and a matching Credit.
 */
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { LoadedContent } from './content.ts';
import { listFiles } from './files.ts';

/** Name pronunciation recordings must stay small (PRD F3). */
export const MAX_NAME_AUDIO_BYTES = 100 * 1024;
/** Every other audio file must be under this (A5). */
export const MAX_AUDIO_BYTES = 200 * 1024;
/** Ambient loops aim for this or less, so the world map stays quick (A2). */
export const AMBIENT_TARGET_BYTES = 100 * 1024;

/** Files in public/audio/ that are not audio and need no checks. */
const IGNORED = new Set(['.gitkeep', '.DS_Store', 'README.md']);

/** The size limit for one file, by path relative to public/. */
export const audioLimitFor = (file: string) =>
  file.startsWith('audio/names/') ? MAX_NAME_AUDIO_BYTES : MAX_AUDIO_BYTES;

/** True for a licence that counts as CC0 (public domain dedication). */
export const isCc0 = (licence: string) => /^CC0\b/i.test(licence.trim());

export interface AudioProblem {
  file: string;
  problem: string;
}

export interface AudioReport {
  checked: string[];
  problems: AudioProblem[];
}

/** Checks every file under `<publicDir>/audio/` and every Creature sound in `content`. */
export function checkAudio(publicDir: string, content: LoadedContent): AudioReport {
  const files = listFiles(join(publicDir, 'audio'), publicDir).filter(
    (file) => !IGNORED.has(file.split('/').pop() ?? ''),
  );
  const problems: AudioProblem[] = [];

  for (const file of files) {
    const bytes = statSync(join(publicDir, file)).size;
    const limit = audioLimitFor(file);
    if (bytes >= limit) {
      problems.push({
        file,
        problem: `is ${(bytes / 1024).toFixed(1)} KB; it must be under ${limit / 1024} KB`,
      });
    }
    const credits = content.credits.filter((credit) => credit.files.includes(file));
    if (credits.length === 0) {
      problems.push({ file, problem: 'has no Credit in credits.json' });
    } else if (!credits.some((credit) => credit.selfMade || isCc0(credit.licence))) {
      const licences = credits.map((credit) => `"${credit.licence}"`).join(', ');
      problems.push({
        file,
        problem: `has a ${licences} Credit; audio must be CC0 or self-made ("selfMade": true)`,
      });
    }
  }

  for (const { creature } of content.creatures) {
    for (const [kind, sound] of Object.entries(creature.sounds ?? {})) {
      if (!sound) continue;
      const where = `Creature "${creature.id}" sounds.${kind}`;
      if (!existsSync(join(publicDir, sound.file))) {
        problems.push({ file: sound.file, problem: `is listed by ${where} but does not exist` });
      }
      const credit = content.credits.find((candidate) => candidate.id === sound.credit);
      if (!credit) {
        problems.push({
          file: sound.file,
          problem: `${where} refers to unknown Credit "${sound.credit}"`,
        });
      } else if (!credit.files.includes(sound.file)) {
        problems.push({
          file: sound.file,
          problem: `${where} Credit "${credit.id}" does not list the file`,
        });
      }
    }
  }

  return { checked: files, problems };
}
