import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeCreature, mockSpeech } from '../test/fixtures';
import { NAME_RATE } from '../lib/speech';
import { useSavedState } from '../lib/storage/store';
import { installFakeAudioElement } from '../test/fake-audio';
import { PronounceName } from './PronounceName';

describe('PronounceName (F3)', () => {
  let speech: ReturnType<typeof mockSpeech>;
  afterEach(() => {
    speech?.restore();
    vi.unstubAllGlobals();
    useSavedState.getState().resetAll();
  });

  it('shows the phonetic text next to the name', () => {
    speech = mockSpeech([{}]);
    render(<PronounceName creature={makeCreature({ id: 'rex', name: 'Tyrannosaurus rex' })} />);
    expect(
      screen.getByRole('heading', { level: 1, name: /Tyrannosaurus rex/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('ty-RAN-oh-SAW-rus REX')).toBeInTheDocument();
  });

  it('plays the recording when the entry has one', async () => {
    speech = mockSpeech([{}]);
    const play = vi.fn(() => Promise.resolve());
    const urls: string[] = [];
    vi.stubGlobal(
      'Audio',
      class {
        onended: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(url: string) {
          urls.push(url);
        }
        play = play;
        pause() {}
      },
    );
    const creature = makeCreature({
      id: 'rex',
      name: 'Tyrannosaurus rex',
      pronunciation: { text: 'ty-RAN', audio: 'audio/names/rex.mp3' },
    });
    render(<PronounceName creature={creature} />);
    await userEvent.click(screen.getByRole('button', { name: /Tyrannosaurus rex/ }));
    expect(urls).toEqual([expect.stringMatching(/audio\/names\/rex\.mp3$/)]);
    expect(play).toHaveBeenCalled();
    expect(speech.spoken).toEqual([]);
  });

  it('uses a local voice at a slow rate when there is no recording', async () => {
    speech = mockSpeech([{}]);
    const creature = makeCreature({
      id: 'rex',
      name: 'Tyrannosaurus rex',
      pronunciation: { text: 'ty-RAN' },
    });
    render(<PronounceName creature={creature} />);
    await userEvent.click(screen.getByRole('button', { name: /Tyrannosaurus rex/ }));
    expect(speech.spoken).toEqual([
      expect.objectContaining({ text: 'Tyrannosaurus rex', rate: NAME_RATE }),
    ]);
    expect(NAME_RATE).toBeLessThan(1);
  });

  it('stays silent while Mute is on: no recording and no voice (A4)', async () => {
    speech = mockSpeech([{}]);
    const clips = installFakeAudioElement();
    useSavedState.getState().updateSettings({ muted: true });
    const creature = makeCreature({
      id: 'rex',
      name: 'Tyrannosaurus rex',
      pronunciation: { text: 'ty-RAN', audio: 'audio/names/rex.mp3' },
    });
    render(<PronounceName creature={creature} />);
    await userEvent.click(screen.getByRole('button', { name: /Tyrannosaurus rex/ }));
    expect(clips).toEqual([]);
    expect(speech.spoken).toEqual([]);
  });

  it('plays the recording at the global volume', async () => {
    speech = mockSpeech([{}]);
    const clips = installFakeAudioElement();
    useSavedState.getState().updateSettings({ volume: 0.25 });
    const creature = makeCreature({
      id: 'rex',
      name: 'Tyrannosaurus rex',
      pronunciation: { text: 'ty-RAN', audio: 'audio/names/rex.mp3' },
    });
    render(<PronounceName creature={creature} />);
    await userEvent.click(screen.getByRole('button', { name: /Tyrannosaurus rex/ }));
    expect(clips[0]!.volume).toBe(0.25);
  });
});
