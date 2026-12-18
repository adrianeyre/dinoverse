import { afterEach, describe, expect, it, vi } from 'vitest';
import { REVOKE_DELAY_MS, downloadBlob, pictureFilename } from './download';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('downloadBlob', () => {
  it('downloads through a temporary blob URL and frees it afterwards', () => {
    vi.useFakeTimers();
    const blob = new Blob(['x'], { type: 'image/png' });
    URL.createObjectURL = vi.fn(() => 'blob:dinoverse/1');
    URL.revokeObjectURL = vi.fn();
    const clicks: { href: string; download: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicks.push({ href: this.href, download: this.download });
    });

    downloadBlob(blob, 'picture.png');
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicks).toEqual([{ href: 'blob:dinoverse/1', download: 'picture.png' }]);
    expect(document.querySelector('a[download]')).toBeNull();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(REVOKE_DELAY_MS);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:dinoverse/1');
  });

  it('names pictures after the Creature and the view', () => {
    expect(pictureFilename('triceratops', 'fossil')).toBe('dinoverse-triceratops-fossil.png');
  });
});

describe('Volcano picture names (V-M10)', () => {
  it('puts the Volcano’s name in the file name', async () => {
    const { volcanoPictureFilename } = await import('./download');
    expect(volcanoPictureFilename('Mount Rumble!')).toBe('dinoverse-volcano-mount-rumble.png');
    expect(volcanoPictureFilename('Parícutin  Junior')).toBe(
      'dinoverse-volcano-paricutin-junior.png',
    );
    expect(volcanoPictureFilename('🌋🌋')).toBe('dinoverse-volcano-my-volcano.png');
  });
});
