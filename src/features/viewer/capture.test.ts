import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureFrame } from './capture';

afterEach(() => vi.restoreAllMocks());

describe('captureFrame (V14, V-M10)', () => {
  it('renders a fresh frame, copies it and returns a PNG, painting a backdrop if asked', async () => {
    const calls: string[] = [];
    const context = {
      createLinearGradient: () => ({ addColorStop: (_: number, c: string) => calls.push(c) }),
      fillRect: () => calls.push('fill'),
      drawImage: () => calls.push('draw'),
      fillStyle: '',
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (callback, type) {
      calls.push(`blob ${type}`);
      callback(new Blob(['png'], { type: 'image/png' }));
    });
    const source = document.createElement('canvas');
    const blob = await captureFrame({
      source,
      render: () => calls.push('render'),
      backdrop: ['#111111', '#222222'],
    });
    expect(blob?.type).toBe('image/png');
    expect(calls).toEqual(['#111111', '#222222', 'fill', 'render', 'draw', 'blob image/png']);

    calls.length = 0;
    await captureFrame({ source, render: () => calls.push('render') });
    expect(calls).toEqual(['render', 'draw', 'blob image/png']);
  });
});
