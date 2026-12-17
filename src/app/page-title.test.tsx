import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from './routes';

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

describe('page titles (WCAG 2.4.2)', () => {
  it.each([
    ['/', 'Dinoverse: Explore Dinosaurs in 3D and AR'],
    ['/browse', 'Browse Creatures — Dinoverse'],
    ['/creatures/tyrannosaurus-rex', 'Tyrannosaurus rex — Dinoverse'],
    ['/creatures/tyrannosaurus-rex/quiz', 'Mini quiz: Tyrannosaurus rex — Dinoverse'],
    ['/creatures/nobody', 'Creature not found — Dinoverse'],
    ['/games/fossil-dig', 'Fossil Dig — Dinoverse'],
    ['/settings', 'Settings — Dinoverse'],
    ['/nowhere', 'Page not found — Dinoverse'],
  ])('%s is titled "%s"', (path, title) => {
    renderAt(path);
    expect(document.title).toBe(title);
  });

  it('announces the new page to screen readers after moving, but not on the first page', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const announcer = screen.getByTestId('route-announcer');
    expect(announcer).toHaveAttribute('aria-live', 'polite');
    expect(announcer).toBeEmptyDOMElement();

    await user.click(screen.getAllByRole('link', { name: 'Games' })[0]!);
    expect(announcer).toHaveTextContent('Games — Dinoverse');
  });
});
