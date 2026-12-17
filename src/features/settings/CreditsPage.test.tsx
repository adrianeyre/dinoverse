import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { credits } from '../../data';
import { CreditsPage } from './CreditsPage';
import { useParentGate } from './parent-gate';

const renderPage = () =>
  render(
    <MemoryRouter>
      <CreditsPage />
    </MemoryRouter>,
  );

describe('Credits page attribution (#106)', () => {
  beforeEach(() => useParentGate.getState().lock());

  it('shows title, author, licence and changes for each model, with no links before the gate', () => {
    renderPage();
    const rex = credits.find((credit) => credit.id === 'joel-anderson-tyrannosaur-fight')!;
    const item = screen.getByRole('heading', { level: 3, name: rex.title }).closest('li')!;
    expect(within(item).getByText(rex.author)).toBeInTheDocument();
    expect(within(item).getByText('CC BY 4.0')).toBeInTheDocument();
    expect(within(item).getByText(rex.modifications)).toBeInTheDocument();
    expect(within(item).queryAllByRole('link')).toEqual([]);
  });

  it('links the source and the licence text after the Parent gate', () => {
    useParentGate.getState().unlock();
    renderPage();
    const rex = credits.find((credit) => credit.id === 'joel-anderson-tyrannosaur-fight')!;
    const item = screen.getByRole('heading', { level: 3, name: rex.title }).closest('li')!;
    expect(within(item).getByRole('link', { name: rex.sourceUrl })).toHaveAttribute(
      'href',
      rex.sourceUrl,
    );
    expect(
      within(item).getByRole('link', { name: /CC BY 4.0 on creativecommons.org/ }),
    ).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
  });
});
