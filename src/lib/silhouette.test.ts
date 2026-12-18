import { describe, expect, it } from 'vitest';
import { cutoutSvg, silhouetteSvg } from './silhouette';

const drawing = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <title>Rex</title>
  <rect width="640" height="360" fill="#f4ead5"/>
  <ellipse cx="320" cy="330" rx="250" ry="14" fill="#d9c9a3"/>
  <path d="M0 0 L10 10" fill="#6b6a4a"/>
</svg>`;

const decode = (url: string | null) => decodeURIComponent(url!.split(',')[1]!);

describe('drawing cut-outs', () => {
  it('removes the backdrop and keeps the drawing’s own colours', () => {
    const svg = decode(cutoutSvg(drawing));
    expect(svg).not.toContain('#f4ead5');
    expect(svg).not.toContain('#d9c9a3');
    expect(svg).toContain('#6b6a4a');
    expect(svg).not.toContain('fill:#000');
  });

  it('still makes black silhouettes', () => {
    expect(decode(silhouetteSvg(drawing))).toContain('fill:#000');
  });

  it('returns null for text that is not an SVG', () => {
    expect(cutoutSvg('not svg')).toBeNull();
  });
});
