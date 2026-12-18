let loading: Promise<unknown> | null = null;

/**
 * Loads the OpenDyslexic font (OFL-1.1) the first time the dyslexia-friendly option is on, so
 * nobody else downloads it (§11.2). `[data-font='dyslexic']` in tokens.css then switches to it.
 */
export function loadDyslexiaFont(): Promise<unknown> {
  loading ??= Promise.all([
    import('@fontsource/opendyslexic/latin-400.css'),
    import('@fontsource/opendyslexic/latin-700.css'),
  ]).catch(() => {
    // Offline or blocked: the fallback fonts in --font-body still apply. Try again next time.
    loading = null;
  });
  return loading;
}
