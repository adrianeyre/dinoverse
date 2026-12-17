import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { makeCreature } from '../../test/fixtures';
import type { Bone } from '../../data/schema';

const bones: Bone[] = [
  {
    id: 'femur',
    name: 'Femur',
    common: 'Thigh bone',
    position: [0.5, 1.9, 0.3],
    fact: 'The biggest bone in the body.',
  },
  { id: 'skull', name: 'Cranium', common: 'Skull', position: [0.4, 2.9, 5.2], fact: 'Big holes.' },
];
const fossil = { file: 'models/x-fossil.glb', lod: 'models/x-fossil-lod.glb', credit: 'c' };
const rex = makeCreature({
  id: 'tyrannosaurus-rex',
  name: 'Tyrannosaurus rex',
  nickname: 'T. rex',
  models: { life: { file: 'models/x.glb', credit: 'c' }, fossil },
  bones,
});
const carno = makeCreature({
  id: 'carnotaurus',
  name: 'Carnotaurus',
  models: { life: { file: 'models/y.glb', credit: 'c' }, fossil },
  bones: [bones[0]!],
});
const noBones = makeCreature({ id: 'triceratops', name: 'Triceratops', bones: undefined });

vi.mock('../../data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data')>();
  const list = [noBones, carno, rex];
  return {
    ...actual,
    creatures: list,
    getCreature: (id?: string) => list.find((c) => c.id === id),
  };
});
// No WebGL in jsdom: the page still names every bone.
vi.mock('../viewer/webgl', () => ({ hasWebGL2: () => false }));

const renderAt = (path: string) =>
  import('../../app/routes').then(({ routes }) =>
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />),
  );

describe('Skeleton explorer', () => {
  it('lists every labelled bone with its anatomical and everyday name', async () => {
    await renderAt('/skeleton');
    expect(await screen.findByRole('heading', { name: 'Skeleton explorer' })).toBeInTheDocument();
    const list = screen.getByRole('heading', { name: /The bones of T\. rex \(2\)/ }).parentElement!;
    const buttons = within(list).getAllByRole('button');
    // Each tile starts with its number (the dot it matches on a narrow stage), hidden from names.
    expect(buttons.map((button) => button.textContent)).toEqual([
      '1FemurThigh bone',
      '2CraniumSkull',
    ]);
    expect(buttons[0]).toHaveAccessibleName('FemurThigh bone');
  });

  it('only offers Creatures that have labelled bones, T. rex first', async () => {
    await renderAt('/skeleton');
    const chooser = await screen.findByRole('navigation', { name: 'Choose a skeleton' });
    expect(
      within(chooser)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['T. rex', 'Carnotaurus']);
  });

  it('shows the fact for a chosen bone', async () => {
    const user = userEvent.setup();
    await renderAt('/skeleton/tyrannosaurus-rex');
    await user.click(await screen.findByRole('button', { name: 'FemurThigh bone' }));
    expect(screen.getByRole('heading', { name: /^Femur ?\(Thigh bone\)$/ })).toBeInTheDocument();
    expect(screen.getByText('The biggest bone in the body.')).toBeInTheDocument();
  });

  it('opens the chosen skeleton from its id', async () => {
    await renderAt('/skeleton/carnotaurus');
    expect(
      await screen.findByRole('heading', { name: /The bones of Carnotaurus \(1\)/ }),
    ).toBeInTheDocument();
  });
});

describe('skeletonModelFile', () => {
  it('picks the HD file on capable devices and the LOD on light ones', async () => {
    const { skeletonModelFile } = await import('./skeleton-data');
    const withHd = { ...fossil, hd: 'models/x-fossil-hd.glb' };
    expect(skeletonModelFile(withHd, false)).toBe('models/x-fossil-hd.glb');
    expect(skeletonModelFile(withHd, true)).toBe('models/x-fossil-lod.glb');
    expect(skeletonModelFile(fossil, false)).toBe('models/x-fossil.glb');
  });
});
