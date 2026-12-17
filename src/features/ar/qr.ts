/**
 * The QR code for the desktop handoff (AR5, #89). Made in the browser with `uqr`, so nothing is
 * sent anywhere (ADR 0004). Only ArQrHandoff imports this, so `uqr` stays in that lazy chunk.
 */
import { encode } from 'uqr';

/** Light modules around the code. Four is the quiet zone the QR standard asks for. */
export const QR_BORDER = 4;

/**
 * One SVG path drawing every dark module of the QR code for `text`, and the code's width in
 * modules (including the border). Runs of dark modules in a row become one rectangle.
 */
export function qrPath(text: string): { size: number; path: string } {
  const { size, data } = encode(text, { ecc: 'M', border: QR_BORDER });
  let path = '';
  data.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      let run = 1;
      while (row[x + run]) run++;
      path += `M${x} ${y}h${run}v1h-${run}z`;
      x += run - 1;
    }
  });
  return { size, path };
}
