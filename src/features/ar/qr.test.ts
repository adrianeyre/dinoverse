import { encode } from 'uqr';
import { describe, expect, it } from 'vitest';
import { QR_BORDER, qrPath } from './qr';

const URL = 'https://dinoverse.adrianeyre.co.uk/creatures/tyrannosaurus-rex';

/** Turns the path back into a grid of dark modules. */
function modules(path: string, size: number): boolean[][] {
  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (const [, x, y, run] of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let i = 0; i < Number(run); i++) grid[Number(y)]![Number(x) + i] = true;
  }
  return grid;
}

describe('qrPath (#89, AR5)', () => {
  it('draws exactly the QR code uqr encodes for the page address', () => {
    const { size, path } = qrPath(URL);
    const expected = encode(URL, { ecc: 'M', border: QR_BORDER });
    expect(size).toBe(expected.size);
    expect(modules(path, size)).toEqual(expected.data);
  });

  it('keeps a quiet zone round the code and changes with the address', () => {
    const { size, path } = qrPath(URL);
    const grid = modules(path, size);
    for (let i = 0; i < QR_BORDER; i++) {
      expect(grid[i]!.some(Boolean)).toBe(false);
      expect(grid[size - 1 - i]!.some(Boolean)).toBe(false);
    }
    expect(qrPath(URL.replace('tyrannosaurus-rex', 'triceratops')).path).not.toBe(path);
  });
});
