/** The small part of jsdom (already a dev dependency for Vitest) that the scripts use. */
declare module 'jsdom' {
  export class JSDOM {
    constructor(html?: string);
    readonly window: Window & typeof globalThis;
  }
}
