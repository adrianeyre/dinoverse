import { describe, expect, it } from 'vitest';
import { DEFAULT_VOICE, resolveVoice, VOICE_CHOICES, voiceGender } from './voices';

const voice = (name: string, lang: string, localService = true) =>
  ({ name, lang, localService }) as SpeechSynthesisVoice;

describe('the six voices', () => {
  const devices = [
    voice('Samantha', 'en-US'),
    voice('Thomas', 'fr-FR'),
    voice('Daniel', 'en_GB'),
    voice('Kate', 'en-GB', false),
    voice('Google UK English Male', 'en-GB', false),
    voice('Microsoft Guy Online (Natural) - English (United States)', 'en-US', false),
    voice('Moira', 'en-IE'),
    voice('Microsoft Connor Online (Natural) - English (Ireland)', 'en-IE', false),
  ];

  it('offers British, American and Irish, male and female, with British male the default', () => {
    expect(VOICE_CHOICES.map((c) => c.label)).toEqual([
      'British male',
      'British female',
      'American male',
      'American female',
      'Irish male',
      'Irish female',
    ]);
    expect(DEFAULT_VOICE).toBe('gb-male');
  });

  it('tells male and female voices apart by name', () => {
    expect(voiceGender(voice('Daniel', 'en-GB'))).toBe('male');
    expect(voiceGender(voice('Google UK English Female', 'en-GB'))).toBe('female');
    expect(voiceGender(voice('Google UK English Male', 'en-GB'))).toBe('male');
    expect(voiceGender(voice('Google US English', 'en-US'))).toBe('female');
    expect(
      voiceGender(voice('Microsoft Emily Online (Natural) - English (Ireland)', 'en-IE')),
    ).toBe('female');
    expect(voiceGender(voice('Mystery', 'en-GB'))).toBeNull();
  });

  it('matches each choice to a device voice with that accent and gender, local voices first', () => {
    const name = (id: Parameters<typeof resolveVoice>[1]) => resolveVoice(devices, id).voice?.name;
    expect(name('gb-male')).toBe('Daniel');
    expect(name('gb-female')).toBe('Kate');
    expect(name('us-male')).toMatch(/^Microsoft Guy/);
    expect(name('us-female')).toBe('Samantha');
    expect(name('ie-male')).toMatch(/^Microsoft Connor/);
    expect(name('ie-female')).toBe('Moira');
    expect(resolveVoice(devices, null).voice?.name).toBe('Daniel');
    expect(resolveVoice(devices, 'ie-female')).toMatchObject({ exact: true, pitch: 1 });
  });

  it('uses the nearest voice when there is no exact match, adjusting pitch for the other gender', () => {
    const few = [voice('Samantha', 'en-US'), voice('Daniel', 'en-GB'), voice('Thomas', 'fr-FR')];
    // No Irish voices: Irish male falls back to a British male voice.
    expect(resolveVoice(few, 'ie-male')).toMatchObject({
      voice: { name: 'Daniel' },
      exact: false,
      pitch: 1,
    });
    // No American male: an English male voice before an American female one.
    expect(resolveVoice(few, 'us-male')).toMatchObject({ voice: { name: 'Daniel' }, exact: false });
    // No female British voice at all: an English female voice.
    expect(resolveVoice(few, 'gb-female')).toMatchObject({
      voice: { name: 'Samantha' },
      exact: false,
      pitch: 1,
    });
    // Only a male voice: it stands in for a female one at a higher pitch.
    const only = resolveVoice([voice('Daniel', 'en-GB')], 'gb-female');
    expect(only).toMatchObject({ voice: { name: 'Daniel' }, exact: false });
    expect(only.pitch).toBeGreaterThan(1);
  });

  it('leaves it to the browser when there is no English voice', () => {
    expect(resolveVoice([voice('Thomas', 'fr-FR')], 'gb-male').voice).toBeUndefined();
  });
});
