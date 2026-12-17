/**
 * Play/Pause and a clip chooser for models that come with animations (V11). Shown only when the
 * model on screen has clips, so today's models (which have none) never show it.
 */
import { useId } from 'react';
import { Pause, Play } from 'lucide-react';
import { clipLabel } from './animation';
import styles from './Viewer.module.css';

export function AnimationControls({
  clips,
  clip,
  playing,
  onChooseClip,
  onTogglePlay,
}: {
  clips: string[];
  clip: string | null;
  playing: boolean;
  onChooseClip: (clip: string) => void;
  onTogglePlay: () => void;
}) {
  const selectId = useId();
  if (clips.length === 0) return null;
  return (
    <div className={styles.animation} role="group" aria-label="Make it move">
      {clips.length > 1 ? (
        <>
          <label htmlFor={selectId}>Move</label>
          <select
            id={selectId}
            value={clip ?? ''}
            onChange={(event) => onChooseClip(event.target.value)}
          >
            {clips.map((name) => (
              <option key={name} value={name}>
                {clipLabel(name)}
              </option>
            ))}
          </select>
        </>
      ) : (
        <span className={styles.animationName}>{clipLabel(clips[0]!)}</span>
      )}
      <button type="button" className="secondary" onClick={onTogglePlay}>
        {playing ? (
          <Pause size={20} strokeWidth={2.25} aria-hidden="true" focusable="false" />
        ) : (
          <Play size={20} strokeWidth={2.25} aria-hidden="true" focusable="false" />
        )}
        {playing ? 'Pause' : 'Play'}
      </button>
    </div>
  );
}
