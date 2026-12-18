// @vitest-environment node
/** Proves the lint rule that keeps every localStorage access inside src/lib/storage (ADR 0001). */
import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

// One shared instance. Loading the config is slow on a busy machine, so it is warmed up once.
const eslint = new ESLint();
beforeAll(async () => {
  await eslint.lintText('export {};', { filePath: 'src/warm-up.ts' });
}, 60_000);

const lint = async (code: string, filePath: string) => {
  const [result] = await eslint.lintText(code, { filePath });
  return result!.messages.map((message) => message.ruleId);
};

describe('localStorage lint rule', () => {
  it.each([
    "localStorage.setItem('x', '1');",
    "window.localStorage.getItem('x');",
    "sessionStorage.getItem('x');",
  ])('rejects `%s` outside src/lib/storage', async (code) => {
    const rules = await lint(`export const run = () => ${code}`, 'src/features/example.ts');
    expect(rules.some((rule) => rule?.startsWith('no-restricted-'))).toBe(true);
  });

  it('allows it inside src/lib/storage', async () => {
    const rules = await lint(
      "export const run = () => window.localStorage.getItem('x');",
      'src/lib/storage/example.ts',
    );
    expect(rules).toEqual([]);
  });
});
