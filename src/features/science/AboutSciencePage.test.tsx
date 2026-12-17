import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from '../../app/routes';
import { creatures } from '../../data';
import { SCIENCE_TOPICS, honestyLabels } from '../../data/derived';
import { useSavedState } from '../../lib/storage/store';
import { SCIENCE_SECTIONS, sectionSpeech } from './content';

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

/** The page is lazy-loaded, so wait for its heading. */
async function openPage(path = '/about-science') {
  const view = renderAt(path);
  await screen.findByRole('heading', { level: 1, name: 'About the science' });
  return view;
}

/** Lets the page's requestAnimationFrame jump to a section run. */
const nextFrame = () => act(() => new Promise((resolve) => requestAnimationFrame(resolve)));

afterEach(() => useSavedState.getState().resetAll());

describe('About the science (P5, #100)', () => {
  it('has a section, with a heading, for every Honesty label topic', async () => {
    const { container } = await openPage();
    for (const topic of SCIENCE_TOPICS) {
      const section = container.querySelector(`section#${topic}`);
      expect(section, topic).not.toBeNull();
      expect(within(section as HTMLElement).getByRole('heading', { level: 2 })).toBeVisible();
    }
  });

  it('explains how Creatures are rebuilt, and what is known versus guessed, at Expert', async () => {
    await openPage();
    expect(screen.getByText(/muscle scars/)).toBeInTheDocument();
    expect(screen.getByText(/extant phylogenetic bracket/)).toBeInTheDocument();
    expect(screen.getByText(/melanosomes/)).toBeInTheDocument();
    expect(screen.getByText(/quill knobs/)).toBeInTheDocument();
    expect(screen.getByText(/Trackways/)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3, name: /Scientists know/ })).toHaveLength(
      SCIENCE_SECTIONS.length,
    );
    expect(screen.getAllByRole('heading', { level: 3, name: /Still a guess/ })).toHaveLength(
      SCIENCE_SECTIONS.length,
    );
  });

  it('uses short sentences with no jargon at Easy', async () => {
    useSavedState.getState().updateSettings({ level: 'easy' });
    await openPage();
    expect(
      screen.getByRole('heading', { level: 2, name: /How do scientists rebuild a dinosaur/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Colour almost never lasts in a fossil/)).toBeInTheDocument();
    expect(screen.queryByText(/melanosomes/)).not.toBeInTheDocument();
    expect(screen.queryByText(/phylogenetic/)).not.toBeInTheDocument();
  });

  it('gives every section different text at each Level', () => {
    for (const section of SCIENCE_SECTIONS) {
      expect(section.heading.easy).not.toBe(section.heading.expert);
      expect(sectionSpeech(section, 'easy')).not.toBe(sectionSpeech(section, 'expert'));
    }
  });

  it('can read the page and each section aloud', async () => {
    await openPage();
    expect(screen.getByRole('button', { name: 'Read aloud' })).toBeInTheDocument();
    for (const section of SCIENCE_SECTIONS) {
      expect(
        screen.getByRole('button', { name: `Read aloud: ${section.heading.expert}` }),
      ).toBeInTheDocument();
    }
  });

  it('jumps to, and focuses, the section named in the link', async () => {
    const { container } = await openPage('/about-science#feathers');
    await nextFrame();
    expect(document.activeElement).toBe(container.querySelector('section#feathers'));
  });

  it('has an "On this page" menu that moves to each section', async () => {
    const { container } = await openPage();
    const menu = screen.getByRole('navigation', { name: 'On this page' });
    await userEvent.click(within(menu).getByRole('link', { name: /Sound: nobody has heard one/ }));
    await nextFrame();
    expect(document.activeElement).toBe(container.querySelector('section#sound'));
  });

  it('is linked from Home and from Credits', async () => {
    renderAt('/');
    const quick = screen.getByRole('navigation', { name: 'Quick links' });
    expect(within(quick).getByRole('link', { name: /About the science/ })).toHaveAttribute(
      'href',
      '/about-science',
    );
    renderAt('/credits');
    expect(
      screen.getByRole('link', { name: /what scientists know and what is a guess/ }),
    ).toHaveAttribute('href', '/about-science');
  });
});

describe('Honesty labels link to About the science (P5)', () => {
  it('maps every label to a page section', () => {
    for (const creature of creatures) {
      for (const label of honestyLabels(creature)) {
        expect(SCIENCE_TOPICS).toContain(label.scienceTopic);
      }
    }
  });

  it('gives feathered and scaly theropods a Feathers label, and nobody else', () => {
    const topics = (id: string) =>
      honestyLabels(creatures.find((creature) => creature.id === id)!).map((l) => l.topic);
    expect(topics('velociraptor')).toContain('Feathers');
    expect(topics('tyrannosaurus-rex')).toContain('Feathers');
    expect(topics('triceratops')).not.toContain('Feathers');
    const raptor = honestyLabels(creatures.find((c) => c.id === 'velociraptor')!);
    expect(raptor.find((l) => l.topic === 'Feathers')!.tag).toBe('Scientists know…');
  });

  it.each(['tyrannosaurus-rex', 'velociraptor', 'spinosaurus'])(
    'links every label on the %s page to the matching section',
    async (id) => {
      renderAt(`/creatures/${id}`);
      const section = screen.getByRole('region', { name: 'What scientists are not sure about' });
      const items = within(section).getAllByRole('listitem');
      const labels = honestyLabels(creatures.find((creature) => creature.id === id)!);
      expect(items).toHaveLength(labels.length);
      items.forEach((item, index) => {
        const link = within(item).getByRole('link', { name: /How do scientists know/ });
        expect(link).toHaveAttribute('href', `/about-science#${labels[index]!.scienceTopic}`);
      });
    },
  );

  it('opens the right section when a Creature page label is followed', async () => {
    const { container } = renderAt('/creatures/tyrannosaurus-rex');
    await userEvent.click(screen.getByRole('link', { name: /about colour/ }));
    await screen.findByRole('heading', { level: 1, name: 'About the science' });
    await nextFrame();
    expect(document.activeElement).toBe(container.querySelector('section#colour'));
  });
});
