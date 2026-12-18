import type { CDPSession } from '@playwright/test';
import { expect, test } from './test';
import { REX } from './helpers';

/**
 * Sums the heap snapshot's object memory, leaving out compiled code: V8 keeps optimising
 * three.js as it runs, which grows the code space without the app holding on to anything.
 */
async function objectHeapBytes(cdp: CDPSession): Promise<number> {
  // DevTools' console storage keeps WebGL driver messages (and so their canvas) alive in headless
  // Chromium. Clear it so only memory the app itself holds is counted.
  await cdp.send('Log.clear');
  await cdp.send('Runtime.discardConsoleEntries');
  for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage');
  const chunks: string[] = [];
  const onChunk = ({ chunk }: { chunk: string }) => chunks.push(chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk);
  const snapshot = JSON.parse(chunks.join('')) as {
    snapshot: { meta: { node_fields: string[]; node_types: [string[]] } };
    nodes: number[];
  };
  const fields = snapshot.snapshot.meta.node_fields;
  const types = snapshot.snapshot.meta.node_types[0];
  const typeIndex = fields.indexOf('type');
  const sizeIndex = fields.indexOf('self_size');
  let total = 0;
  for (let i = 0; i < snapshot.nodes.length; i += fields.length) {
    const type = types[snapshot.nodes[i + typeIndex]!];
    if (type !== 'code' && type !== 'hidden') total += snapshot.nodes[i + sizeIndex]!;
  }
  return total;
}

test('leaving the viewer frees its memory: the heap does not grow over 10 visits', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Uses the Chrome DevTools Protocol');
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('Log.enable');
  await cdp.send('Runtime.enable');

  const visit = async () => {
    // Move inside the app, as a link would, so the page (and its memory) is never reloaded.
    const go = (path: string) =>
      page.evaluate((to) => {
        history.pushState(null, '', to);
        dispatchEvent(new PopStateEvent('popstate'));
      }, path);
    await go(REX);
    await expect(page.locator('canvas[data-framed="true"]')).toBeAttached({ timeout: 30_000 });
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    await go('/');
    await expect(page.locator('canvas')).toHaveCount(0);
    await page.waitForTimeout(200);
  };

  await page.goto('./');
  // Warm up: the first visits load code and caches that stay for the whole session.
  for (let i = 0; i < 3; i++) await visit();
  const baseline = await objectHeapBytes(cdp);
  for (let i = 0; i < 10; i++) await visit();
  const after = await objectHeapBytes(cdp);
  const growthKb = (after - baseline) / 1000;
  console.log(
    `object heap ${(baseline / 1e6).toFixed(2)} MB -> ${(after / 1e6).toFixed(2)} MB after 10 visits (${growthKb.toFixed(0)} KB)`,
  );
  // A leaked viewer holds megabytes (geometry, textures, the page's DOM). Allow small noise only.
  expect(growthKb).toBeLessThan(500);
});
