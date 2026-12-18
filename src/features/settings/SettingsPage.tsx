import { useId, useState, useSyncExternalStore } from 'react';
import { Toggle } from './Toggle';
import { Link } from 'react-router';
import { Box, ListChecks, Lock, Printer, ScrollText } from 'lucide-react';
import { SPEECH_RATES, neuralVoices, useCanSpeak, useLocalVoices } from '../../lib/speech';
import { voiceMegabytes, type NeuralVoices, type VoiceDownload } from '../../lib/piper/piper';
import { resolveVoice, VOICE_CHOICES, voiceChoice, type VoiceId } from '../../lib/voices';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { useSavedState } from '../../lib/storage/store';
import { CHILD_HEIGHT_RANGE_CM, DEFAULT_CHILD_HEIGHT_CM } from '../../lib/storage/state';
import { ParentGate } from './ParentGate';
import { ProgressBackup } from './ProgressBackup';
import { ArSettings } from './ArSettings';
import { DisplaySettings } from './DisplaySettings';
import { SoundSettings } from './SoundSettings';
import { useParentGate } from './parent-gate';
import styles from './SettingsPage.module.css';

/** Settings (PRD P1–P3). Everything here sits behind the Parent gate. */
export function SettingsPage() {
  return (
    <>
      <h1>Settings</h1>
      <ParentGate reason="Settings are for grown-ups. Please answer this question to open them.">
        <SettingsForm />
      </ParentGate>
    </>
  );
}

function NameSetting() {
  const id = useId();
  const name = useSavedState((state) => state.settings.name);
  const updateSettings = useSavedState((state) => state.updateSettings);
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        Explorer’s name
        <span id={`${id}-hint`} className={styles.hint}>
          The home page says “Welcome, Explorer [name]!”. It is kept only in this browser.
        </span>
      </label>
      <input
        id={id}
        className={styles.text}
        maxLength={40}
        autoComplete="off"
        aria-describedby={`${id}-hint`}
        value={name}
        onChange={(event) => updateSettings({ name: event.target.value.slice(0, 40) })}
      />
    </div>
  );
}

/** "A Child" height for Size view (S3). Kept only in this browser, never committed. */
function ChildHeightSetting() {
  const id = useId();
  const childHeightCm = useSavedState((state) => state.settings.childHeightCm);
  const updateSettings = useSavedState((state) => state.updateSettings);
  const [draft, setDraft] = useState(String(childHeightCm));
  const value = Number(draft);
  const valid =
    draft.trim() !== '' &&
    Number.isFinite(value) &&
    value >= CHILD_HEIGHT_RANGE_CM.min &&
    value <= CHILD_HEIGHT_RANGE_CM.max;
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        “A Child” height in centimetres
        <span id={`${id}-hint`} className={styles.hint}>
          Size view compares Creatures with A Child at this height, so you can use your own child’s.
          It is kept only in this browser. Leave it at {DEFAULT_CHILD_HEIGHT_CM} cm for a typical
          seven-year-old.
        </span>
      </label>
      <div className={styles.inline}>
        <input
          id={id}
          className={styles.text}
          type="number"
          inputMode="numeric"
          min={CHILD_HEIGHT_RANGE_CM.min}
          max={CHILD_HEIGHT_RANGE_CM.max}
          step={1}
          aria-describedby={`${id}-hint${valid ? '' : ` ${id}-error`}`}
          aria-invalid={!valid}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            const next = Number(event.target.value);
            if (
              event.target.value.trim() !== '' &&
              next >= CHILD_HEIGHT_RANGE_CM.min &&
              next <= CHILD_HEIGHT_RANGE_CM.max
            ) {
              updateSettings({ childHeightCm: Math.round(next) });
            }
          }}
        />
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setDraft(String(DEFAULT_CHILD_HEIGHT_CM));
            updateSettings({ childHeightCm: DEFAULT_CHILD_HEIGHT_CM });
          }}
        >
          Use the usual height
        </button>
      </div>
      {!valid && (
        <p id={`${id}-error`} role="alert" className={styles.hint}>
          Please enter a height between {CHILD_HEIGHT_RANGE_CM.min} and {CHILD_HEIGHT_RANGE_CM.max}{' '}
          cm.
        </p>
      )}
    </div>
  );
}

const NO_DOWNLOAD: VoiceDownload = { state: 'not-downloaded' };
const noSubscription = () => () => {};

/** How far this device has got with a voice's download; null where it cannot run Piper voices. */
function useVoiceDownload(voice: VoiceId): {
  neural: NeuralVoices | null;
  download: VoiceDownload;
} {
  const neural = neuralVoices();
  const download = useSyncExternalStore(
    neural ? (listener) => neural.subscribe(listener) : noSubscription,
    () => neural?.status(voice) ?? NO_DOWNLOAD,
    () => NO_DOWNLOAD,
  );
  return { neural, download };
}

/**
 * The read-aloud voice and speed (ADR 0007). Six voices, the same as the learn site's: British,
 * American and Irish English, each male or female. British male is the default.
 */
function VoiceSettings() {
  const voices = useLocalVoices();
  const available = useCanSpeak();
  const { voice, speechRate } = useSavedState((state) => state.settings);
  const updateSettings = useSavedState((state) => state.updateSettings);
  const { neural, download } = useVoiceDownload(voice);
  const chosen = voiceChoice(voice);
  const resolved = resolveVoice(voices, voice);
  // The device's own voice reads only where Piper cannot: no Piper here, or the download failed.
  const usesDeviceVoice = !neural || download.state === 'failed';
  const missingVoice = usesDeviceVoice && voices.length > 0 && !resolved.exact;
  const size = `${voiceMegabytes(voice)} MB`;
  const fetchVoice = () => void neural?.download(voice).catch(() => {});

  return (
    <fieldset className={styles.group}>
      <legend>Read-aloud</legend>
      {!available ? (
        <p role="note">
          This device cannot run the read-aloud voices and has no voice built in, so read-aloud is
          off. Dinoverse never sends words to the internet to be spoken.
        </p>
      ) : (
        <>
          <div role="radiogroup" aria-label="Voice" className={styles.choices}>
            <span className={styles.label}>
              Voice
              <span className={styles.hint}>Spoken on this device: the words never leave it.</span>
            </span>
            {VOICE_CHOICES.map((option) => (
              <label key={option.id} className={styles.radio}>
                <input
                  type="radio"
                  name="voice"
                  value={option.id}
                  checked={voice === option.id}
                  onChange={() => updateSettings({ voice: option.id })}
                />
                {option.label}
              </label>
            ))}
          </div>
          {neural && (
            <div
              className={`${styles.hint} ${styles.status}`}
              role="status"
              data-testid="voice-download"
            >
              {download.state === 'downloaded' ? (
                <p>The {chosen.label} voice is on this device, so it reads straight away.</p>
              ) : download.state === 'downloading' ? (
                <>
                  <p>
                    Downloading the {chosen.label} voice ({size}):{' '}
                    {Math.floor(download.share * 100)}%
                  </p>
                  <progress
                    value={download.share}
                    max={1}
                    aria-label={`Downloading the ${chosen.label} voice`}
                  />
                </>
              ) : download.state === 'failed' ? (
                <>
                  <p>
                    The {chosen.label} voice could not be downloaded, so read-aloud uses this
                    device’s own voice.
                  </p>
                  <button type="button" className="secondary" onClick={fetchVoice}>
                    Try again
                  </button>
                </>
              ) : (
                <>
                  <p>
                    The {chosen.label} voice downloads ({size}) the first time it reads, then stays
                    on this device.
                  </p>
                  <button type="button" className="secondary" onClick={fetchVoice}>
                    Download it now
                  </button>
                </>
              )}
            </div>
          )}
          {missingVoice && (
            <p className={styles.hint} role="note">
              This device has no {chosen.label} voice built in, so read-aloud uses the closest one
              it has{resolved.voice ? ` (${resolved.voice.name})` : ''}
              {resolved.pitch === 1 ? '.' : ', with its pitch adjusted to suit.'}
            </p>
          )}
          <div role="radiogroup" aria-label="Reading speed" className={styles.choices}>
            <span className={styles.label}>Speed</span>
            {SPEECH_RATES.map((option) => (
              <label key={option.value} className={styles.radio}>
                <input
                  type="radio"
                  name="speech-rate"
                  checked={speechRate === option.value}
                  onChange={() => updateSettings({ speechRate: option.value })}
                />
                {option.label}
              </label>
            ))}
          </div>
          <div>
            <ReadAloudButton text="Hello, explorer! This is how I sound." label="Try the voice" />
          </div>
        </>
      )}
    </fieldset>
  );
}

function SettingsForm() {
  const level = useSavedState((state) => state.settings.level);
  const updateSettings = useSavedState((state) => state.updateSettings);
  const lock = useParentGate((state) => state.lock);
  return (
    <>
      <div className={styles.group}>
        <NameSetting />
        <ChildHeightSetting />
      </div>
      <fieldset className={styles.group}>
        <legend>Level</legend>
        <p className={styles.hint}>Changes the wording of facts and quiz questions everywhere.</p>
        <div className={styles.choices}>
          {(['expert', 'easy'] as const).map((option) => (
            <label key={option} className={styles.radio}>
              <input
                type="radio"
                name="level"
                value={option}
                checked={level === option}
                onChange={() => updateSettings({ level: option })}
              />
              {option === 'expert' ? 'Expert' : 'Easy'}
            </label>
          ))}
        </div>
        <Toggle
          setting="adaptive"
          label="Suggest a Level change"
          hint="After a very easy or very tricky quiz, Dino the guide asks whether to change the Level. It never changes it by itself."
        />
      </fieldset>
      <VoiceSettings />
      <SoundSettings />
      <DisplaySettings />
      <ArSettings />
      <ProgressBackup />
      <section className={styles.group} aria-labelledby="more-for-grown-ups">
        <h2 id="more-for-grown-ups" className={styles.title}>
          More for grown-ups
        </h2>
        <div className="actions">
          <Link to="/credits" className="button secondary">
            <ScrollText aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            Credits and privacy
          </Link>
          <Link to="/settings/questions" className="button secondary">
            <ListChecks aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            Question bank
          </Link>
          <Link to="/printables" className="button secondary">
            <Printer aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            Printables
          </Link>
          <Link to="/printables/3d-models" className="button secondary">
            <Box aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            3D-printable models
          </Link>
        </div>
      </section>
      <div className={styles.lock}>
        <button type="button" className="secondary" onClick={lock}>
          <Lock aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
          Lock settings
        </button>
        <p className={styles.hint}>Locks Settings, Printables and the Question bank again.</p>
      </div>
    </>
  );
}
