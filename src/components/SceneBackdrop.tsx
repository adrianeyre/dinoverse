import { assetUrl } from '../data';
import { SCENE_TALL, SCENE_WIDE, scenePath, type SceneShot } from './scene';
import styles from './SceneBackdrop.module.css';

const sceneSrc = (shot: SceneShot, width: number) => assetUrl(scenePath(shot, width));

const srcSet = (shot: SceneShot, widths: readonly number[]) =>
  widths.map((w) => `${sceneSrc(shot, w)} ${w}w`).join(', ');

/**
 * The Dinoverse valley: a rendered prehistoric scene (a lake, a smoking volcano, conifers, ferns
 * and some of our Creatures) behind the top of every page (DESIGN.md, Imagery). On Home it is
 * the hero, tall and clear; on other pages it is a soft, washed-out band behind the title.
 *
 * It is decoration, so it has no alt text and is hidden from assistive technology. Phones get a
 * portrait crop aimed at the sauropods and the volcano instead of a squeezed landscape.
 */
export function SceneBackdrop({ variant }: { variant: 'hero' | 'band' }) {
  return (
    <div className={styles.backdrop} data-variant={variant} aria-hidden="true">
      <picture>
        <source
          media="(max-aspect-ratio: 4/5)"
          type="image/webp"
          srcSet={srcSet('tall', SCENE_TALL)}
          sizes="100vw"
        />
        <img
          className={styles.image}
          src={sceneSrc('wide', 1920)}
          srcSet={srcSet('wide', SCENE_WIDE)}
          sizes="100vw"
          alt=""
          width={3840}
          height={1920}
          decoding="async"
          // The hero is the page's largest picture; the band is not worth jumping the queue for.
          fetchPriority={variant === 'hero' ? 'high' : 'low'}
        />
      </picture>
    </div>
  );
}
