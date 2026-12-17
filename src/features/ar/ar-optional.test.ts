// @vitest-environment node
/**
 * AR is optional everywhere (PRD AR18, §8.10; #90): no Badge, reward, game, quiz or other feature
 * needs AR. Checked from the Badge rules and from which files can reach the AR code at all.
 */
import { dirname, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import badges from '../../data/badges.json';
import { BADGE_RULES } from '../../data/schema';
import { SRC, sourceFiles } from './source-files';

const files = sourceFiles();
const AR_DIR = resolve(SRC, 'features/ar');
const inArDir = (path: string) => path === AR_DIR || path.startsWith(`${AR_DIR}${sep}`);

/** Files outside src/features/ar that import something from it. */
function arImporters() {
  const importers = new Set<string>();
  for (const file of files) {
    if (inArDir(file.absolute)) continue;
    for (const [, specifier] of file.text.matchAll(/(?:from\s+|import\(\s*)['"]([^'"]+)['"]/g)) {
      if (specifier!.startsWith('.') && inArDir(resolve(dirname(file.absolute), specifier!))) {
        importers.add(file.path);
      }
    }
  }
  return [...importers].sort();
}

describe('AR is optional (#90, AR18)', () => {
  it('has no Badge rule about AR', () => {
    expect([...BADGE_RULES]).toEqual([
      'quizzes-completed',
      'games-won',
      'creatures-met',
      'stickers-collected',
      'streak-days',
      'volcanoes-saved',
    ]);
    expect(badges.length).toBeGreaterThan(0);
    for (const badge of badges) {
      expect(BADGE_RULES).toContain(badge.rule.type);
      expect(`${badge.name} ${badge.description}`, badge.id).not.toMatch(
        /\bAR\b|augmented|your room|camera|life-size|table-top/i,
      );
    }
  });

  it('is reached only from the Creature page and AR settings', () => {
    // Rewards, Badges, games, quizzes and saved progress never import the AR code.
    expect(arImporters()).toEqual([
      'features/dinosaurs/CreaturePage.tsx',
      'features/settings/ArSettings.tsx',
    ]);
  });

  it('keeps its one saved setting out of progress and rewards', () => {
    const users = files
      .filter((file) => /\barIntroSeen\b/.test(file.text))
      .map((file) => file.path)
      .filter((path) => !path.startsWith('features/ar/') && !path.startsWith('lib/storage/'));
    expect(users).toEqual(['features/settings/ArSettings.tsx']);
  });
});
