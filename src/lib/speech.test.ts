import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockSpeech } from '../test/fixtures';
import { useSavedState } from './storage/store';
import { localVoices, setNeuralVoicesForTests, speak, useSpeaking } from './speech';
import type { NeuralVoices } from './piper/piper';
import { act, renderHook, waitFor } from '@testing-library/react';

describe('on-device speech (ADR 0004)', () => {
  let speech: ReturnType<typeof mockSpeech>;
  afterEach(() => speech?.restore());

  it('only offers voices with localService === true', () => {
    speech = mockSpeech([
      { name: 'Google UK English', localService: false, voiceURI: 'remote' },
      { name: 'Daniel', localService: true, voiceURI: 'local' },
    ]);
    expect(localVoices().map((v) => v.voiceURI)).toEqual(['local']);
  });

  it('never uses a remote voice, even when it matches the chosen one best', () => {
    speech = mockSpeech([
      { name: 'Google UK English Male', lang: 'en-GB', localService: false, voiceURI: 'remote' },
      { name: 'Kate', lang: 'en-GB', localService: true, voiceURI: 'local' },
    ]);
    expect(speak('Hello', { voice: 'gb-male' })).toBe(true);
    expect(speech.spoken[0]!.voice!.voiceURI).toBe('local');
  });

  it('speaks nothing when there is no local voice', () => {
    speech = mockSpeech([{ localService: false }]);
    expect(speak('Hello')).toBe(false);
    expect(speech.spoken).toEqual([]);
  });

  it('uses the requested rate', () => {
    speech = mockSpeech([{}]);
    speak('Slowly', { rate: 0.7 });
    expect(speech.spoken[0]!.rate).toBe(0.7);
  });

  it('reads in a British male voice when no voice is chosen', () => {
    speech = mockSpeech([
      { name: 'Thomas', lang: 'fr-FR', voiceURI: 'fr' },
      { name: 'Samantha', lang: 'en-US', voiceURI: 'us' },
      { name: 'Kate', lang: 'en-GB', voiceURI: 'gb-female' },
      { name: 'Daniel', lang: 'en-GB', voiceURI: 'gb-male' },
    ]);
    speak('Hello');
    expect(speech.spoken[0]!.voice!.voiceURI).toBe('gb-male');
  });

  it('reads in the chosen voice', () => {
    speech = mockSpeech([
      { name: 'Daniel', lang: 'en-GB', voiceURI: 'gb-male' },
      { name: 'Samantha', lang: 'en-US', voiceURI: 'us-female' },
    ]);
    speak('Hello', { voice: 'us-female' });
    expect(speech.spoken[0]!.voice!.voiceURI).toBe('us-female');
  });
});

describe('read-aloud and mute (A4)', () => {
  let speech: ReturnType<typeof mockSpeech>;
  afterEach(() => {
    speech?.restore();
    useSavedState.getState().resetAll();
  });

  it('speaks at the global volume', () => {
    speech = mockSpeech([{}]);
    const spy = vi.spyOn(window.speechSynthesis, 'speak');
    useSavedState.getState().updateSettings({ volume: 0.4 });
    speak('Quietly');
    expect((spy.mock.calls[0]![0] as SpeechSynthesisUtterance).volume).toBe(0.4);
  });

  it('says nothing while muted', () => {
    speech = mockSpeech([{}]);
    useSavedState.getState().updateSettings({ muted: true });
    expect(speak('Hello')).toBe(false);
    expect(speech.spoken).toEqual([]);
  });

  it('stops reading the moment mute is switched on', () => {
    speech = mockSpeech([{}]);
    const cancel = vi.spyOn(window.speechSynthesis, 'cancel');
    const { result } = renderHook(() => useSpeaking('fact'));
    act(() => {
      speak('A long fact', { key: 'fact' });
    });
    expect(result.current).toBe(true);
    cancel.mockClear();
    act(() => useSavedState.getState().updateSettings({ muted: true }));
    expect(cancel).toHaveBeenCalled();
    expect(result.current).toBe(false);
  });
});

describe('read-aloud with the Piper voices (ADR 0007)', () => {
  let speech: ReturnType<typeof mockSpeech>;
  afterEach(() => {
    speech?.restore();
    setNeuralVoicesForTests(undefined);
  });

  function fakeNeural({ downloads = true } = {}) {
    let finishPlaying: (() => void) | null = null;
    const voices: NeuralVoices = {
      status: () => ({ state: 'not-downloaded' }),
      subscribe: () => () => {},
      download: vi.fn(() => (downloads ? Promise.resolve() : Promise.reject(new Error('offline')))),
      synthesize: vi.fn(() => Promise.resolve({ samples: new Float32Array(4), sampleRate: 22050 })),
      play: vi.fn((_sound, onEnded: () => void) => {
        finishPlaying = onEnded;
      }),
      stop: vi.fn(),
      unlock: vi.fn(),
    };
    return { voices, finish: () => finishPlaying?.() };
  }

  it('downloads the chosen voice, then speaks each sentence in it', async () => {
    speech = mockSpeech([]);
    const { voices, finish } = fakeNeural();
    setNeuralVoicesForTests(voices);
    const { result } = renderHook(() => useSpeaking('fact'));
    act(() => {
      expect(speak('One. Two.', { voice: 'ie-female', rate: 0.7, key: 'fact' })).toBe(true);
    });
    expect(result.current).toBe(true);
    expect(voices.download).toHaveBeenCalledWith('ie-female');
    await waitFor(() => expect(voices.play).toHaveBeenCalledTimes(1));
    expect(voices.synthesize).toHaveBeenCalledWith('ie-female', 'One.', 0.7);
    await act(async () => finish());
    await waitFor(() => expect(voices.play).toHaveBeenCalledTimes(2));
    expect(voices.synthesize).toHaveBeenCalledWith('ie-female', 'Two.', 0.7);
    act(() => finish());
    expect(result.current).toBe(false);
    expect(speech.spoken).toEqual([]);
  });

  it('uses British male by default', async () => {
    speech = mockSpeech([]);
    const { voices } = fakeNeural();
    setNeuralVoicesForTests(voices);
    act(() => {
      speak('Hello');
    });
    expect(voices.download).toHaveBeenCalledWith('gb-male');
  });

  it('falls back to an on-device voice when the voice cannot be downloaded', async () => {
    speech = mockSpeech([{ name: 'Daniel', lang: 'en-GB' }]);
    const { voices } = fakeNeural({ downloads: false });
    setNeuralVoicesForTests(voices);
    act(() => {
      speak('Hello there.');
    });
    await waitFor(() => expect(speech.spoken).toHaveLength(1));
    expect(speech.spoken[0]!.text).toBe('Hello there.');
    expect(voices.play).not.toHaveBeenCalled();
  });
});
