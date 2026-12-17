/** True when the address asks for the frame-rate readout, for example `#/park?fps`. */
export const fpsRequested = () =>
  typeof window !== 'undefined' &&
  /[?&]fps(=|&|$)/.test(`${window.location.hash}${window.location.search}`);
