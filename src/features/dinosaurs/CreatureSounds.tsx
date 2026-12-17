import { AudioLines, Footprints } from 'lucide-react';
import { HonestyLink } from '../../components/HonestyLink';
import { SoundClipButton } from '../../components/SoundClipButton';
import type { Creature } from '../../data/schema';
import { SOUND_HONESTY_LABEL } from './sound-label';
import styles from './CreatureSounds.module.css';

const KINDS = [
  { key: 'call', label: 'Hear its call', icon: AudioLines, name: 'Call' },
  { key: 'footsteps', label: 'Hear its footsteps', icon: Footprints, name: 'Footsteps' },
] as const;

/**
 * Roar or call and footsteps on a Creature page (A1, #95). Each sound has a short description
 * as its text alternative and the Honesty label, because nobody has heard a real one.
 * Shows nothing when the Creature has no sounds.
 */
export function CreatureSounds({ creature }: { creature: Creature }) {
  const sounds = KINDS.flatMap((kind) => {
    const sound = creature.sounds?.[kind.key];
    return sound ? [{ ...kind, ...sound }] : [];
  });
  if (sounds.length === 0) return null;
  const headingId = `sounds-${creature.id}`;
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>What did it sound like?</h2>
      <ul className={styles.list}>
        {sounds.map((sound) => (
          <li key={sound.key} className={styles.card}>
            <h3 className={styles.name}>{sound.name}</h3>
            <SoundClipButton file={sound.file} label={sound.label} icon={sound.icon} />
            <p className={styles.description}>{sound.description}</p>
            <p className={styles.label}>
              <strong>{SOUND_HONESTY_LABEL}.</strong> This sound is our guess.{' '}
              <HonestyLink topic="sound" />
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
