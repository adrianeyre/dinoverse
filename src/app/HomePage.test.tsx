import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { creatures, regions } from '../data';
import { dinoOfTheDay } from '../features/collection/dino-of-the-day';
import { useSavedState } from '../lib/storage/store';
import { HomePage } from './HomePage';

const renderHome = () =>
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );

const countIn = (region: string) => creatures.filter((c) => c.regions.includes(region)).length;

afterEach(() => {
  vi.useRealTimers();
  useSavedState.getState().resetAll();
});

describe('HomePage world map', () => {
  it('has a big button for every region, named with its Creature count', () => {
    renderHome();
    const buttons = within(screen.getByRole('list', { name: 'Regions' })).getAllByRole('button');
    expect(buttons).toHaveLength(regions.length);
    const na = countIn('North America');
    expect(
      screen.getByRole('button', {
        name: `North America, ${na} ${na === 1 ? 'Creature' : 'Creatures'}`,
      }),
    ).toBeInTheDocument();
  });

  it('lists a region’s Creatures when it is tapped, with a heading and a way back', async () => {
    const user = userEvent.setup();
    renderHome();
    await user.click(screen.getByRole('button', { name: /^Asia,/ }));
    const heading = screen.getByRole('heading', { level: 2, name: 'Asia' });
    expect(heading).toHaveFocus();
    const list = screen.getByRole('list', { name: 'Asia' });
    for (const creature of creatures.filter((c) => c.regions.includes('Asia'))) {
      expect(
        within(list).getByRole('link', { name: new RegExp(creature.nickname ?? creature.name) }),
      ).toHaveAttribute('href', `/creatures/${creature.id}`);
    }
    expect(screen.getByRole('button', { name: /^Asia,/ })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /Back to the map/ }));
    expect(screen.queryByRole('heading', { level: 2, name: 'Asia' })).not.toBeInTheDocument();
  });

  it('says kindly when a region has no Creatures yet', async () => {
    const user = userEvent.setup();
    renderHome();
    const empty = regions.find((region) => countIn(region.name) === 0);
    if (!empty) return; // Every region has Creatures: nothing to check.
    await user.click(screen.getByRole('button', { name: `${empty.name}, no Creatures yet` }));
    expect(
      screen.getByText(new RegExp(`No Creatures from ${empty.name} have joined`)),
    ).toBeInTheDocument();
  });

  it('has quick links to Dino of the Day, Quizzes, Games and My Collection', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 14, 9, 0));
    renderHome();
    const quick = screen.getByRole('navigation', { name: 'Quick links' });
    const today = dinoOfTheDay(creatures, new Date(2026, 11, 14))!;
    expect(within(quick).getByRole('link', { name: /Dino of the Day/ })).toHaveAttribute(
      'href',
      `/creatures/${today.id}`,
    );
    expect(within(quick).getByRole('link', { name: /Quizzes/ })).toHaveAttribute('href', '/quiz');
    expect(within(quick).getByRole('link', { name: /Games/ })).toHaveAttribute('href', '/games');
    expect(within(quick).getByRole('link', { name: /My Collection/ })).toHaveAttribute(
      'href',
      '/collection',
    );
    expect(within(quick).getByRole('link', { name: /Where were fossils found/ })).toHaveAttribute(
      'href',
      '/fossil-map',
    );
    expect(within(quick).getByRole('link', { name: /My Journal/ })).toHaveAttribute(
      'href',
      '/journal',
    );
  });

  it('shows the daily streak kindly next to Dino of the Day (R4)', () => {
    useSavedState.setState((state) => ({
      progress: {
        ...state.progress,
        streak: { current: 1, best: 4, daysVisited: 9, lastVisit: '2026-12-14' },
      },
    }));
    renderHome();
    const quick = screen.getByRole('navigation', { name: 'Quick links' });
    expect(within(quick).getByText(/A fresh streak starts today/)).toBeInTheDocument();
  });
});
