import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CreationArt } from './CreationArt';
import { CreationPreview, PaintingPreview } from './previews';
import { newCreation } from './parts';

const creation = { ...newCreation('c1', '2026-12-14'), name: 'Rexy' };

describe('CreationArt (C1)', () => {
  it('stacks tail, body and head, each cut to its own part file', () => {
    const { container } = render(<CreationArt creation={creation} />);
    const layers = [...container.querySelectorAll('[data-part]')];
    expect(layers.map((layer) => layer.getAttribute('data-part'))).toEqual([
      'tail',
      'body',
      'head',
    ]);
    const head = layers[2] as HTMLElement;
    const fill = head.querySelector('span') as HTMLElement;
    expect(fill.style.backgroundColor).toBe('rgb(63, 154, 74)');
    expect(head.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining('images/parts/heads/big-jaw.svg'),
    );
    expect(screen.getByRole('img', { name: /^Rexy: a leaf green dinosaur/ })).toBeInTheDocument();
  });

  it('falls back gracefully for unknown parts from an old import', () => {
    const { container } = render(
      <CreationArt creation={{ ...creation, head: 'jet-pack', tail: '???', pattern: 'x' }} />,
    );
    const ids = [...container.querySelectorAll('[data-part-id]')].map((layer) =>
      layer.getAttribute('data-part-id'),
    );
    expect(ids).toEqual(['long', 'two-legs', 'big-jaw']);
  });

  it('can draw one part on its own, hidden from screen readers', () => {
    const { container } = render(<CreationArt creation={creation} only="tail" label="" />);
    expect(container.querySelectorAll('[data-part]')).toHaveLength(1);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('is what the Journal preview shows', () => {
    render(<CreationPreview creation={creation} />);
    expect(screen.getByRole('img', { name: /^Rexy:/ })).toBeInTheDocument();
  });
});

describe('PaintingPreview (C2, C3)', () => {
  it('shows the Creature picture with a named swatch for each painted part', () => {
    const { container } = render(
      <PaintingPreview
        painting={{
          id: 'p1',
          creatureId: 'tyrannosaurus-rex',
          colours: { tail: '#3a6fd1', head: '#d64545' },
          created: '2026-12-14',
        }}
      />,
    );
    // Parts are listed in the Creature's own order.
    expect(
      screen.getByRole('img', { name: 'T. rex coloured in: Head Red, Tail Blue.' }),
    ).toBeVisible();
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining('images/thumbnails/tyrannosaurus-rex.webp'),
    );
  });

  it('copes with a painting of a Creature that no longer exists', () => {
    render(
      <PaintingPreview
        painting={{ id: 'p2', creatureId: 'nessie', colours: {}, created: '2026-12-14' }}
      />,
    );
    expect(
      screen.getByRole('img', { name: 'A Creature coloured in: not coloured yet.' }),
    ).toBeVisible();
  });
});
