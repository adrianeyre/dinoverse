import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from '../../app/routes';
import { useParentGate } from '../../features/settings/parent-gate';

const renderAt = (path = '/') =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

afterEach(() => useParentGate.getState().lock());

describe('site footer (ADR 0006)', () => {
  it('links the website design credit straight to the source on GitHub, in a new tab', () => {
    renderAt();
    const link = within(screen.getByRole('contentinfo')).getByRole('link', {
      name: /^Website design\s*\(source on GitHub, opens in a new tab\)$/,
    });
    expect(link).toHaveAttribute('href', 'https://github.com/adrianeyre/dinoverse');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('lists the version and the four policies, each opening a dialog', () => {
    renderAt();
    const footer = screen.getByRole('contentinfo');
    const list = within(footer).getByRole('list', { name: 'About Dinoverse' });
    const names = within(list)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(names).toEqual([
      `Version ${__APP_VERSION__}, changelog`,
      'Privacy Policy',
      'Terms and Conditions',
      'Cookie Policy',
      'Accessibility',
    ]);
    for (const button of within(list).getAllByRole('button')) {
      expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    }
  });

  it.each([
    ['Privacy Policy', 'Privacy Policy', /no accounts, no analytics, no tracking/],
    ['Terms and Conditions', 'Terms and Conditions', /free to use for learning/],
    ['Cookie Policy', 'Cookie Policy', /sets no cookies at all/],
    ['Accessibility', 'Accessibility Statement', /WCAG\) 2\.2 at Level AA/],
    [/^Version/, 'Changelog', /All notable changes/],
  ])('%s opens its document in a labelled modal dialog', async (button, title, text) => {
    const user = userEvent.setup();
    renderAt();
    await user.click(screen.getByRole('button', { name: button }));

    const dialog = screen.getByRole('dialog', { name: title });
    expect(within(dialog).getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    expect(await within(dialog).findByText(text)).toBeInTheDocument();
    // The close button takes focus, and names what it closes.
    expect(within(dialog).getByRole('button', { name: `Close ${title}` })).toHaveFocus();
    // The body scrolls with the keyboard.
    expect(within(dialog).getByRole('region', { name: title })).toHaveAttribute('tabindex', '0');
  });

  it('closes with the Close button and with Escape, and puts focus back on the opener', async () => {
    const user = userEvent.setup();
    renderAt();
    const opener = screen.getByRole('button', { name: 'Cookie Policy' });

    await user.click(opener);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();

    await user.click(opener);
    act(() => {
      screen.getByTestId('footer-dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('keeps links to other websites in the policies behind the Parent gate (ADR 0004)', async () => {
    const user = userEvent.setup();
    renderAt();
    await user.click(screen.getByRole('button', { name: 'Privacy Policy' }));
    const dialog = screen.getByRole('dialog');
    await within(dialog).findByText(/GitHub's privacy statement/);
    expect(
      within(dialog).queryByRole('link', { name: /privacy statement/ }),
    ).not.toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { level: 3, name: /Links for grown-ups/ }));

    act(() => useParentGate.getState().unlock());
    await waitFor(() =>
      expect(
        within(dialog).getByRole('link', {
          name: /^GitHub's privacy statement\s*\(opens in a new tab\)$/,
        }),
      ).toHaveAttribute('target', '_blank'),
    );
  });
});
