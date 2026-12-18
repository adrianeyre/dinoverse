import type { Creature } from '../data/schema';
import rex from '../data/creatures/tyrannosaurus-rex.json';

/** A valid Creature built from the T. rex entry with any fields overridden. */
export function makeCreature(
  overrides: Partial<Creature> & { id: string; name: string },
): Creature {
  return {
    ...(rex as unknown as Creature),
    nickname: undefined,
    tags: [],
    ...overrides,
  };
}

interface FakeVoice {
  name: string;
  lang: string;
  voiceURI: string;
  localService: boolean;
  default: boolean;
}

/** Installs a fake speechSynthesis with the given voices; returns the spoken utterances. */
export function mockSpeech(voices: Partial<FakeVoice>[]) {
  const spoken: { text: string; rate: number; voice: FakeVoice | null }[] = [];
  const full = voices.map((voice, i) => ({
    name: `Voice ${i}`,
    lang: 'en-GB',
    voiceURI: `voice-${i}`,
    localService: true,
    default: i === 0,
    ...voice,
  }));
  let current: { onend?: () => void } | null = null;
  const synth = {
    getVoices: () => full,
    speak: (utterance: { text: string; rate: number; voice: FakeVoice; onend?: () => void }) => {
      spoken.push({ text: utterance.text, rate: utterance.rate, voice: utterance.voice });
      current = utterance;
    },
    cancel: () => {
      current = null;
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  class Utterance {
    text: string;
    rate = 1;
    lang = '';
    voice: FakeVoice | null = null;
    onend?: () => void;
    onerror?: () => void;
    constructor(text: string) {
      this.text = text;
    }
  }
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    value: Utterance,
    configurable: true,
  });
  return {
    spoken,
    cancelSpy: synth,
    finish: () => current?.onend?.(),
    restore: () => {
      delete (window as { speechSynthesis?: unknown }).speechSynthesis;
      delete (window as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
    },
  };
}
