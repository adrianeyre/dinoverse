import { useEffect, useRef, useState } from 'react';
import { Square, Volume2, type LucideIcon } from 'lucide-react';
import { assetUrl } from '../data';
import { playClip } from '../lib/audio/engine';
import { useSavedState } from '../lib/storage/store';
import styles from './SoundClipButton.module.css';

interface Props {
  /** Path under public/, for example `audio/creatures/stegosaurus-call.mp3`. */
  file: string;
  /** What the button says, for example "Hear its call". */
  label: string;
  /** A Lucide icon shown before the label (DESIGN.md: emoji are never icons). */
  icon?: LucideIcon;
}

/**
 * Plays one recorded sound through the shared audio helper, so it follows mute and volume (A4).
 * Pressing it again stops. While Mute is on it is switched off, with a note saying why.
 */
export function SoundClipButton({ file, label, icon: Icon = Volume2 }: Props) {
  const muted = useSavedState((state) => state.settings.muted);
  const stopRef = useRef<(() => void) | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(
    () => () => {
      stopRef.current?.();
      stopRef.current = null;
    },
    [file],
  );

  const toggle = () => {
    if (playing) {
      stopRef.current?.();
      return;
    }
    const stop = playClip(assetUrl(file), {
      onEnd: () => {
        stopRef.current = null;
        setPlaying(false);
      },
    });
    stopRef.current = stop;
    setPlaying(Boolean(stop));
  };

  const Shown = playing ? Square : Icon;
  return (
    <span className={styles.wrap}>
      <button type="button" className="secondary" disabled={muted} data-no-tap onClick={toggle}>
        <Shown size={20} strokeWidth={2.25} aria-hidden="true" focusable="false" />
        {playing ? `Stop` : label}
      </button>
      {muted && <span className={styles.note}>Mute is on, so this sound is switched off.</span>}
    </span>
  );
}
