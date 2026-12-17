import { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { Creature } from '../data/schema';
import { assetUrl } from '../data';
import { playClip } from '../lib/audio/engine';
import { NAME_RATE, speak, useCanSpeak } from '../lib/speech';
import { useSavedState } from '../lib/storage/store';
import styles from './PronounceName.module.css';

/**
 * The Creature's name as a button that says it (F3): the pre-recorded name audio when the entry
 * has one, otherwise the chosen read-aloud voice at a slow rate. The phonetic text sits next to it.
 */
export function PronounceName({ creature }: { creature: Creature }) {
  const voice = useSavedState((state) => state.settings.voice);
  const speakable = useCanSpeak();
  const stopRef = useRef<(() => void) | null>(null);
  const [playing, setPlaying] = useState(false);
  const { text, audio } = creature.pronunciation;
  const canSay = Boolean(audio) || speakable;

  useEffect(
    () => () => {
      stopRef.current?.();
      stopRef.current = null;
    },
    [],
  );

  const say = () => {
    if (audio) {
      stopRef.current?.();
      // Through the shared audio helper, so it follows mute and volume (A4).
      const stop = playClip(assetUrl(audio), {
        onEnd: () => setPlaying(false),
        onError: () => {
          setPlaying(false);
          speak(creature.name, { voice, rate: NAME_RATE });
        },
      });
      stopRef.current = stop;
      setPlaying(Boolean(stop));
      return;
    }
    speak(creature.name, { voice, rate: NAME_RATE });
  };

  return (
    <div className={styles.wrap}>
      <h1 className={styles.heading}>
        <button
          type="button"
          className={styles.name}
          onClick={say}
          disabled={!canSay}
          aria-describedby={`say-${creature.id}`}
          data-playing={playing}
          data-no-tap
        >
          {creature.name}
          <Volume2
            className={styles.icon}
            size={24}
            strokeWidth={2.25}
            aria-hidden="true"
            focusable="false"
          />
        </button>
      </h1>
      <p id={`say-${creature.id}`} className={styles.phonetic}>
        <span className="visually-hidden">Say it: </span>
        <span className={styles.sounds}>{text}</span>
        {canSay && <span className={styles.tip}> Tap the name to hear it.</span>}
      </p>
    </div>
  );
}
