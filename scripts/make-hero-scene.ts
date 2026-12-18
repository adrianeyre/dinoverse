/**
 * Renders the Dinoverse valley (scripts/scene/hero_scene.py) and writes the sizes the site
 * serves: the landscape for wide screens and a portrait crop for phones (SceneBackdrop), as WebP
 * under public/images/scene/. The social preview card (scripts/make-icons.ts) is drawn over the
 * 1920 px landscape, so run `npm run icons` after this.
 *
 * Needs Blender (4.5 or later) and cwebp on the PATH. A full-quality pair of renders takes
 * about half an hour on an Apple-silicon GPU; `--samples 32` makes a quick draft.
 *
 * Usage: npm run scene [-- --samples 192] [-- --skip-render]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SCENE_TALL, SCENE_WIDE, scenePath } from '../src/components/scene.ts';

const args = process.argv.slice(2);
const option = (name: string, fallback: string) => {
  const at = args.indexOf(name);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const samples = option('--samples', '192');
const skipRender = args.includes('--skip-render');

const work = resolve('node_modules/.tmp/scene');
mkdirSync(work, { recursive: true });
mkdirSync(resolve('public/images/scene'), { recursive: true });

const shots = [
  { shot: 'wide', width: 3840, sizes: SCENE_WIDE },
  { shot: 'tall', width: 1440, sizes: SCENE_TALL },
] as const;

for (const { shot, width, sizes } of shots) {
  const png = join(work, `valley-${shot}.png`);
  if (!skipRender) {
    console.log(`Rendering the ${shot} shot at ${width} px wide (${samples} samples)…`);
    execFileSync(
      'blender',
      [
        '-b',
        '--factory-startup',
        '-P',
        resolve('scripts/scene/hero_scene.py'),
        '--',
        png,
        '--shot',
        shot,
        '--width',
        String(width),
        '--samples',
        samples,
      ],
      { stdio: ['ignore', 'inherit', 'inherit'] },
    );
  }
  if (!existsSync(png)) throw new Error(`No render at ${png}: run without --skip-render first`);
  for (const size of sizes) {
    const file = resolve('public', scenePath(shot, size));
    // Quality 80 with sharp YUV keeps the foliage crisp; the biggest file stays well under 1 MB.
    execFileSync('cwebp', [
      '-quiet',
      '-q',
      '80',
      '-sharp_yuv',
      '-m',
      '6',
      '-resize',
      String(size),
      '0',
      png,
      '-o',
      file,
    ]);
    console.log(
      `  ${file.replace(`${resolve('.')}/`, '')} ${Math.round(statSync(file).size / 1024)} KB`,
    );
  }
}
