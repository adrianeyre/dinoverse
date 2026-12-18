import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creatures } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import { installFakeAudioElement, type FakeAudioElement } from '../../test/fake-audio';
import { makeCreature } from '../../test/fixtures';
import { CreatureSounds } from './CreatureSounds';

const stego = creatures.find((creature) => creature.id === 'stegosaurus')!;
const renderSounds = (creature = stego) =>
  render(
    <MemoryRouter>
      <CreatureSounds creature={creature} />
    </MemoryRouter>,
  );

describe('CreatureSounds (A1)', () => {
  let clips: FakeAudioElement[];
  beforeEach(() => {
    useSavedState.getState().resetAll();
    clips = installFakeAudioElement();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('offers the call and the footsteps, each with a description and the Honesty label', () => {
    renderSounds();
    expect(screen.getByRole('heading', { name: 'What did it sound like?' })).toBeInTheDocument();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    for (const item of items) {
      expect(
        within(item).getByText('Scientists are not sure what it sounded like.'),
      ).toBeInTheDocument();
      expect(within(item).getByRole('link', { name: /^How do scientists know\?/ })).toHaveAttribute(
        'href',
        '/about-science#sound',
      );
    }
    expect(screen.getByText(stego.sounds!.call!.description)).toBeInTheDocument();
    expect(screen.getByText(stego.sounds!.footsteps!.description)).toBeInTheDocument();
  });

  it('plays the file through the shared audio helper, and stops on a second press', async () => {
    renderSounds();
    await userEvent.click(screen.getByRole('button', { name: 'Hear its call' }));
    expect(clips).toHaveLength(1);
    expect(clips[0]!.src).toMatch(/audio\/creatures\/stegosaurus-call\.mp3$/);
    expect(clips[0]!.volume).toBe(0.8);
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(clips[0]!.paused).toBe(true);
    expect(screen.getByRole('button', { name: 'Hear its call' })).toBeInTheDocument();
  });

  it('is switched off with a note while Mute is on', () => {
    useSavedState.getState().updateSettings({ muted: true });
    renderSounds();
    expect(screen.getByRole('button', { name: 'Hear its footsteps' })).toBeDisabled();
    expect(screen.getAllByText(/Mute is on/)).toHaveLength(2);
  });

  it('shows nothing for a Creature with no sounds', () => {
    const { container } = renderSounds(
      makeCreature({ id: 'quiet', name: 'Quiet', sounds: undefined }),
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('only offers the sounds a Creature has', () => {
    renderSounds({ ...stego, sounds: { footsteps: stego.sounds!.footsteps } });
    expect(screen.queryByRole('button', { name: 'Hear its call' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hear its footsteps' })).toBeInTheDocument();
  });

  it('gives every Creature a call and footsteps with a description', () => {
    for (const creature of creatures) {
      expect(creature.sounds?.call?.description, creature.id).toBeTruthy();
      expect(creature.sounds?.footsteps?.description, creature.id).toBeTruthy();
    }
  });
});
