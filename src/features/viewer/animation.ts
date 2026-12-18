/** Helpers for animation clips (V11). */

/** "idle_loop" → "Idle loop". */
export const clipLabel = (name: string) => {
  const words = name.replace(/[_-]+/g, ' ').trim() || 'Move';
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The clip to start with: an idle one if there is one, otherwise the first. */
export const defaultClip = (clips: string[]) =>
  clips.find((clip) => /idle/i.test(clip)) ?? clips[0] ?? null;
