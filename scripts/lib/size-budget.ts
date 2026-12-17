/**
 * CI gate 4: published size budget (PRD §10.4, ADR 0002). GitHub Pages caps a site at about 1 GB.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { listFiles } from './files.ts';

export const MB = 1_000_000;
export const WARN_MB = 700;
export const FAIL_MB = 900;

export interface SizeReport {
  totalBytes: number;
  largest: { file: string; bytes: number }[];
  status: 'ok' | 'warn' | 'fail';
}

export function measureDist(
  distDir: string,
  { warnMb = WARN_MB, failMb = FAIL_MB }: { warnMb?: number; failMb?: number } = {},
): SizeReport {
  const files = listFiles(distDir).map((file) => ({
    file,
    bytes: statSync(join(distDir, file)).size,
  }));
  const totalBytes = files.reduce((sum, { bytes }) => sum + bytes, 0);
  const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 10);
  const status = totalBytes >= failMb * MB ? 'fail' : totalBytes >= warnMb * MB ? 'warn' : 'ok';
  return { totalBytes, largest, status };
}

export const formatMb = (bytes: number) => `${(bytes / MB).toFixed(2)} MB`;

export function summaryMarkdown(report: SizeReport, warnMb = WARN_MB, failMb = FAIL_MB): string {
  const icon = { ok: '✅', warn: '⚠️', fail: '❌' }[report.status];
  const rows = report.largest.map(({ file, bytes }) => `| \`${file}\` | ${formatMb(bytes)} |`);
  return [
    `## ${icon} Published size: ${formatMb(report.totalBytes)}`,
    '',
    `Budget: warn at ${warnMb} MB, fail at ${failMb} MB (ADR 0002).`,
    '',
    '### 10 largest files',
    '',
    '| File | Size |',
    '|---|---|',
    ...rows,
    '',
  ].join('\n');
}

export interface UsdzException {
  file: string;
  reason: string;
}

/** USDZ is generated on device (ADR 0002); committed USDZ needs a documented exception. */
export function findUndocumentedUsdz(files: string[], exceptions: UsdzException[]): string[] {
  const allowed = new Set(exceptions.filter((e) => e.reason.trim()).map((e) => e.file));
  return files.filter((file) => file.toLowerCase().endsWith('.usdz') && !allowed.has(file));
}

/** Volcano Maker's own assets (ADR 0008): textures, setting props and sounds. */
export const VOLCANO_BUDGET_MB = 15;
export const VOLCANO_ASSET_DIRS = ['images/volcano', 'models/volcano', 'audio/volcano'];

/** Total size of Volcano Maker's own assets under `root` (the public folder or the build). */
export function measureVolcanoAssets(root: string): number {
  return VOLCANO_ASSET_DIRS.flatMap((dir) =>
    existsSync(join(root, dir))
      ? listFiles(join(root, dir)).map((file) => join(root, dir, file))
      : [],
  ).reduce((sum, file) => sum + statSync(file).size, 0);
}

/** Text that only Volcano Maker's page code contains (VOLCANO_PAGE_TEST_ID). */
export const VOLCANO_PAGE_MARKER = 'volcano-maker-page';

export interface LazyCodeReport {
  /** JavaScript the home page loads straight away (entry and modulepreloads) that holds the marker. */
  eager: string[];
  /** Whether any built chunk holds the marker at all, so the check is looking at the right text. */
  found: boolean;
}

/** Checks Volcano Maker's code is in its own lazy chunk, not in what the home page loads (ADR 0008). */
export function checkLazyVolcanoCode(distDir: string): LazyCodeReport {
  const html = readFileSync(join(distDir, 'index.html'), 'utf8');
  const loaded = [
    ...html.matchAll(/<script[^>]*\ssrc="([^"]+\.js)"/g),
    ...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+\.js)"/g),
  ].map(([, src]) => src!.replace(/^.*?(?=assets\/)/, '')); // drop the site's base path
  const holds = (file: string) =>
    readFileSync(join(distDir, file), 'utf8').includes(VOLCANO_PAGE_MARKER);
  const eager = loaded.filter((file) => existsSync(join(distDir, file)) && holds(file));
  const found = listFiles(distDir).some((file) => file.endsWith('.js') && holds(file));
  return { eager, found };
}
