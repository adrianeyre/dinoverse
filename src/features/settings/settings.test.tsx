import { render, screen, within } from '@testing-library/react';
import { VOICE_CHOICES } from '../../lib/voices';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app/routes';
import { credits } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import { mockSpeech } from '../../test/fixtures';
import { makeChallenge, nextChallenge, useParentGate } from './parent-gate';

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

/** Answers whatever multiplication the gate is showing. */
async function passGate() {
  const label = screen.getByLabelText(/What is \d+ × \d+\?/) as HTMLInputElement;
  const [, a, b] = /What is (\d+) × (\d+)/.exec(label.labels![0]!.textContent!)!;
  await userEvent.type(label, String(Number(a) * Number(b)));
  await userEvent.click(screen.getByRole('button', { name: 'Unlock' }));
}

/**
 * Outbound links, apart from the footer's "Website design" link to the source on GitHub, which
 * the site owner asked to be a plain link (ADR 0004 exception, ADR 0006).
 */
const OUTBOUND =
  'a[href^="http"]:not([data-testid="footer-design"]), a[href^="//"]:not([data-testid="footer-design"])';

describe('Parent gate (P3)', () => {
  beforeEach(() => useParentGate.getState().lock());

  it('asks a two-digit multiplication', () => {
    for (let i = 0; i < 50; i++) {
      const { a, b, answer } = makeChallenge();
      expect(a).toBeGreaterThanOrEqual(12);
      expect(a).toBeLessThanOrEqual(99);
      expect(b).toBeGreaterThanOrEqual(3);
      expect(answer).toBe(a * b);
    }
  });

  it('never repeats the same challenge twice in a row', () => {
    const previous = makeChallenge(() => 0.5);
    let calls = 0;
    const next = nextChallenge(previous, () => (calls++ < 2 ? 0.5 : 0.1));
    expect(next.a !== previous.a || next.b !== previous.b).toBe(true);
  });

  it('guards Settings, gives a new question after a wrong answer, and unlocks for this visit', async () => {
    renderAt('/settings');
    expect(screen.queryByLabelText('Explorer’s name')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/What is/), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(screen.getByRole('status')).toHaveTextContent(/new question/);
    expect(screen.getByLabelText(/What is/)).toHaveValue('');
    await passGate();
    expect(screen.getByLabelText(/Explorer’s name/)).toBeInTheDocument();
    expect(useParentGate.getState().unlocked).toBe(true);
  });
});

describe('Settings (P1)', () => {
  let speech: ReturnType<typeof mockSpeech>;
  beforeEach(() => useParentGate.getState().unlock());
  afterEach(() => {
    speech?.restore();
    useSavedState.getState().resetAll();
  });

  it('stores the name in saved state and greets the Explorer on the home page', async () => {
    renderAt('/settings');
    await userEvent.type(screen.getByLabelText(/Explorer’s name/), 'Sam');
    expect(useSavedState.getState().settings.name).toBe('Sam');
    renderAt('/');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Welcome, Explorer Sam!' }),
    ).toBeInTheDocument();
  });

  it('changes Level, sound, voice and speed', async () => {
    speech = mockSpeech([{ name: 'Daniel', lang: 'en-GB', localService: true }]);
    renderAt('/settings');
    await userEvent.click(screen.getByRole('radio', { name: 'Easy' }));
    await userEvent.click(screen.getByRole('switch', { name: /Sound/ }));
    const voices = screen.getByRole('radiogroup', { name: 'Voice' });
    // The same six voices as the learn site, with British male chosen to start with.
    expect(
      within(voices)
        .getAllByRole('radio')
        .map((radio) => radio.parentElement!.textContent),
    ).toEqual([
      'British male',
      'British female',
      'American male',
      'American female',
      'Irish male',
      'Irish female',
    ]);
    expect(within(voices).getByRole('radio', { name: 'British male' })).toBeChecked();
    await userEvent.click(within(voices).getByRole('radio', { name: 'Irish female' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Slow' }));
    expect(useSavedState.getState().settings).toMatchObject({
      level: 'easy',
      sound: false,
      voice: 'ie-female',
      speechRate: 0.7,
    });
  });

  it('lets a grown-up set the "A Child" height that Size view uses (S3)', async () => {
    expect(useSavedState.getState().settings.childHeightCm).toBe(120);
    renderAt('/creatures/tyrannosaurus-rex/size');
    expect(screen.getByTestId('size-sentence')).toHaveTextContent(
      'About 3 times as tall as a child',
    );

    renderAt('/settings');
    const input = screen.getByLabelText(/“A Child” height in centimetres/);
    expect(input).toHaveValue(120);
    await userEvent.clear(input);
    await userEvent.type(input, '20');
    expect(screen.getByRole('alert')).toHaveTextContent(/between 50 and 180/);
    expect(useSavedState.getState().settings.childHeightCm).toBe(120);
    await userEvent.type(input, '0');
    expect(useSavedState.getState().settings.childHeightCm).toBe(120);
    await userEvent.clear(input);
    await userEvent.type(input, '90');
    expect(useSavedState.getState().settings.childHeightCm).toBe(90);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Kept only in saved state (one localStorage key), never in content.
    expect(JSON.parse(localStorage.getItem('dinoverse')!).state.settings.childHeightCm).toBe(90);

    renderAt('/creatures/tyrannosaurus-rex/size');
    expect(screen.getAllByTestId('size-sentence').at(-1)).toHaveTextContent(
      'About 4 times as tall as a child',
    );
  });

  it('turns on adaptive Level suggestions', async () => {
    renderAt('/settings');
    expect(useSavedState.getState().settings.adaptive).toBe(false);
    await userEvent.click(screen.getByRole('switch', { name: /Suggest a Level change/ }));
    expect(useSavedState.getState().settings.adaptive).toBe(true);
  });

  it('links to Credits and resets progress, keeping settings if asked (R6)', async () => {
    useSavedState.getState().updateSettings({ name: 'Sam' });
    useSavedState.getState().toggleFavourite('tyrannosaurus-rex');
    renderAt('/settings');
    expect(screen.getByRole('link', { name: /Credits and privacy/ })).toHaveAttribute(
      'href',
      '/credits',
    );
    await userEvent.click(screen.getByRole('button', { name: /Reset progress/ }));
    expect(screen.getByRole('checkbox', { name: /Keep settings/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, reset progress' }));
    expect(useSavedState.getState().progress.favourites).toEqual([]);
    expect(useSavedState.getState().settings.name).toBe('Sam');
    expect(screen.getByRole('status')).toHaveTextContent('Settings were kept');

    await userEvent.click(screen.getByRole('button', { name: /Reset progress/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Keep settings/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, reset progress' }));
    expect(useSavedState.getState().settings.name).toBe('');
  });

  it('can cancel a reset', async () => {
    useSavedState.getState().toggleFavourite('tyrannosaurus-rex');
    renderAt('/settings');
    await userEvent.click(screen.getByRole('button', { name: /Reset progress/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(useSavedState.getState().progress.favourites).toEqual(['tyrannosaurus-rex']);
  });

  it('exports progress as a JSON file (R5)', async () => {
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:progress');
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    useSavedState.getState().markCreatureMet('tyrannosaurus-rex');
    renderAt('/settings');
    await userEvent.click(screen.getByRole('button', { name: /Export progress/ }));
    expect(click).toHaveBeenCalled();
    const blob = createObjectURL.mock.calls[0]![0];
    const file = JSON.parse(await blob.text());
    expect(file).toMatchObject({ app: 'dinoverse', version: 10 });
    expect(file.state.progress.creaturesMet).toEqual(['tyrannosaurus-rex']);
    click.mockRestore();
  });

  it('imports a progress file, and rejects a bad one without changing anything (R5)', async () => {
    useSavedState.getState().markCreatureMet('triceratops');
    renderAt('/settings');
    const input = screen.getByLabelText(/Import progress/) as HTMLInputElement;

    await userEvent.upload(
      input,
      new File(['not json'], 'oops.json', { type: 'application/json' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/isn’t a Dinoverse progress file/);
    expect(useSavedState.getState().progress.creaturesMet).toEqual(['triceratops']);

    const good = JSON.stringify({
      app: 'dinoverse',
      version: 6,
      exported: '2026-12-14',
      state: { settings: { name: 'Rex' }, progress: { creaturesMet: ['stegosaurus'] } },
    });
    await userEvent.upload(input, new File([good], 'backup.json', { type: 'application/json' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Progress restored');
    expect(useSavedState.getState().progress.creaturesMet).toEqual(['stegosaurus']);
    expect(useSavedState.getState().settings.name).toBe('Rex');
  });
});

describe('Credits (P4)', () => {
  beforeEach(() => useParentGate.getState().lock());

  it('lists every Credit with title, author, licence and modifications', () => {
    renderAt('/credits');
    // One role query for all the headings: a getByRole per Credit walks the whole page each time,
    // which takes over 30 seconds on a CI runner.
    const headings = screen.getAllByRole('heading', { level: 3 });
    for (const credit of credits) {
      const matches = headings.filter((heading) => heading.textContent === credit.title);
      expect(matches, credit.title).toHaveLength(1);
      const item = matches[0]!.closest('li')!;
      expect(item).toHaveTextContent(credit.author);
      expect(item).toHaveTextContent(credit.licence);
      expect(item).toHaveTextContent(credit.modifications);
    }
    expect(screen.getByText(/kept only in this browser/)).toBeInTheDocument();
  }, 30_000);

  it('shows source links only after the Parent gate', async () => {
    renderAt('/credits');
    expect(document.querySelectorAll(OUTBOUND)).toHaveLength(0);
    await passGate();
    const withSource = credits.filter((credit) => credit.sourceUrl).length;
    // Each Credit also links its licence text (#106), and each read-aloud voice its recordings.
    expect(document.querySelectorAll(OUTBOUND)).toHaveLength(
      withSource + credits.length + VOICE_CHOICES.length,
    );
  });
});

describe('child-facing routes (§13)', () => {
  beforeEach(() => useParentGate.getState().lock());

  it.each([
    '/',
    '/browse',
    '/creatures/tyrannosaurus-rex',
    '/creatures/tyrannosaurus-rex/quiz',
    '/creatures/tyrannosaurus-rex/size',
    '/lineup',
    '/settings',
    '/credits',
    '/creatures/unknown',
    '/nowhere',
  ])('%s renders no outbound <a href="http…"> link', (path) => {
    const { container } = renderAt(path);
    expect(container.querySelectorAll(OUTBOUND)).toHaveLength(0);
    // The one exception, at the owner's request (ADR 0004): the footer's design credit.
    expect(
      [...container.querySelectorAll('a[href^="http"]')].map((a) => a.getAttribute('href')),
    ).toEqual(['https://github.com/adrianeyre/dinoverse']);
  });
});
