import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';

if (typeof window !== 'undefined') {
  const { cleanup } = await import('@testing-library/react');
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  // jsdom reports the machine's real CPU count, and 4 or fewer counts as a light device
  // (prefersLightModels), so pin it to keep tests the same on 4-core CI runners and laptops.
  Object.defineProperty(window.navigator, 'hardwareConcurrency', {
    value: 8,
    configurable: true,
  });

  if (!window.matchMedia) {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList;
  }
}
