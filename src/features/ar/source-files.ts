/**
 * Test helper: lists the app's own source files (not tests), for the AR privacy and "AR is
 * optional" checks (#90). Node only.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

export const SRC = resolve('src');

export interface SourceFile {
  /** Path from `src/`, with forward slashes, e.g. `features/ar/ArPanel.tsx`. */
  path: string;
  absolute: string;
  text: string;
}

export function sourceFiles(dir = SRC): SourceFile[] {
  const files: SourceFile[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const absolute = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'test') files.push(...sourceFiles(absolute));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) {
      files.push({
        path: relative(SRC, absolute).split('\\').join('/'),
        absolute,
        text: readFileSync(absolute, 'utf8'),
      });
    }
  }
  return files;
}
