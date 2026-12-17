/** How long to keep a download's object URL before freeing it. */
export const REVOKE_DELAY_MS = 1000;

/**
 * Saves a file made in the browser to the device (V14). Nothing is uploaded: the blob gets a
 * temporary `blob:` URL that a hidden link downloads, and the URL is freed shortly afterwards.
 */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start the download after the click returns, so wait a moment before freeing.
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}

/** The picture's file name, for example `dinoverse-tyrannosaurus-rex-life.png`. */
export const pictureFilename = (creatureId: string, view: 'life' | 'fossil') =>
  `dinoverse-${creatureId}-${view}.png`;

/** Turns a name into a safe file-name part: "Mount Rumble!" → "mount-rumble". */
export const fileSlug = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'my-volcano';

/** A Volcano picture's file name, with its name in it (V-M10): `dinoverse-volcano-mount-rumble.png`. */
export const volcanoPictureFilename = (name: string) => `dinoverse-volcano-${fileSlug(name)}.png`;
