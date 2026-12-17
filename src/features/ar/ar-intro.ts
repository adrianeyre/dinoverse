/** The two cards shown before the first AR launch on a device (PRD AR10, AR15; #88). */
export type ArIntroStep = 'safety' | 'hint';

/** The safe-play card (AR15). */
export const AR_SAFETY_TEXT =
  'Ask a grown-up, check the space around you, and don’t walk backwards.';

/** The hint card, said by Dino the guide (AR10). */
export const AR_HINT_TEXT = 'Point your camera at the floor and move slowly.';

export const AR_INTRO: Record<ArIntroStep, { title: string; text: string; icon: string }> = {
  safety: { title: 'Play safe', text: AR_SAFETY_TEXT, icon: '👀' },
  hint: { title: 'A tip from Dino the guide', text: AR_HINT_TEXT, icon: '🦕' },
};

/**
 * Brings the child back to the normal 3D viewer after AR fails or can't open (AR16): scrolls the
 * viewer into view and puts keyboard focus on it. Returns false if there is no viewer on the page.
 */
export function returnToViewer(root: Pick<Document, 'querySelector'> = document): boolean {
  const stage = root.querySelector<HTMLElement>('[data-testid="viewer-stage"]');
  if (!stage) return false;
  stage.scrollIntoView?.({ block: 'center' });
  stage.focus({ preventScroll: true });
  return true;
}
