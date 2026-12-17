import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../../app/routes';
import { creatures, credits } from '../../data';
import { useParentGate } from '../settings/parent-gate';
import { downloadName, printDownloads } from './print-models';

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

async function passGate() {
  const label = (await screen.findByLabelText(/What is \d+ × \d+\?/)) as HTMLInputElement;
  const [, a, b] = /What is (\d+) × (\d+)/.exec(label.labels![0]!.textContent!)!;
  await userEvent.type(label, String(Number(a) * Number(b)));
  await userEvent.click(screen.getByRole('button', { name: 'Unlock' }));
}

describe('3D-printable model downloads (C6)', () => {
  beforeEach(() => useParentGate.getState().lock());

  it('offers a Life download for every Hero set Creature, and the T. rex skeleton', () => {
    const downloads = printDownloads(creatures, credits);
    const heroes = creatures.filter((creature) => creature.tags.includes('hero'));
    for (const hero of heroes) {
      expect(downloads).toContainEqual(
        expect.objectContaining({
          view: 'life',
          creature: expect.objectContaining({ id: hero.id }),
        }),
      );
    }
    const fossils = downloads.filter((download) => download.view === 'fossil');
    expect(fossils).toContainEqual(
      expect.objectContaining({ creature: expect.objectContaining({ id: 'tyrannosaurus-rex' }) }),
    );
    expect(downloads.every((download) => download.credit.print3d)).toBe(true);
  });

  it('never offers a file whose Credit does not allow 3D printing', () => {
    const rex = creatures.find((creature) => creature.id === 'tyrannosaurus-rex')!;
    const locked = credits.map((credit) =>
      credit.id === rex.models.life.credit ? { ...credit, print3d: false } : credit,
    );
    const files = printDownloads(creatures, locked).map((download) => download.file);
    expect(files).not.toContain('models/print/t-rex-life.stl');
    expect(files).toContain('models/print/t-rex-fossil.stl');
  });

  it('names downloads after Dinoverse and the model', () => {
    const [first] = printDownloads(creatures, credits);
    expect(downloadName(first!)).toMatch(/^dinoverse-.+\.stl$/);
  });

  it('keeps the download links behind the Parent gate', async () => {
    renderAt('/printables/3d-models');
    expect(await screen.findByRole('heading', { name: '3D-printable models' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Download .* \(STL\)/ })).not.toBeInTheDocument();
    await passGate();
    const list = screen.getByRole('list', { name: '3D-print files' });
    const link = within(list).getByRole('link', { name: 'Download T. rex, Life view (STL)' });
    expect(link).toHaveAttribute('href', expect.stringMatching(/models\/print\/t-rex-life\.stl$/));
    expect(link).toHaveAttribute('download', 'dinoverse-t-rex-life.stl');
    expect(within(list).getAllByText(/CC BY 4\.0|CC0 1\.0/).length).toBeGreaterThan(0);
  });
});
