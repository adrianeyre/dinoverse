/**
 * The Creature's habitat as a 360° photo, shared by the 3D viewer and the size comparison views.
 * Lives in the lazy three.js chunks only.
 */
import { useEffect, useMemo } from 'react';
import { useLoader, useThree } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { EquirectangularReflectionMapping, SRGBColorSpace, TextureLoader } from 'three';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import { holdModel } from './dispose';
import type { SceneHabitat } from './types';

/** Loads a 360° photo, ready to wrap round the scene and to light it. */
class PanoramaLoader extends TextureLoader {
  override load(...[url, onLoad, onProgress, onError]: Parameters<TextureLoader['load']>) {
    return super.load(
      url,
      (texture) => {
        texture.mapping = EquirectangularReflectionMapping;
        texture.colorSpace = SRGBColorSpace;
        onLoad?.(texture);
      },
      onProgress,
      onError,
    );
  }
}

/**
 * The Creature's habitat: a 360° photo whose lower half is projected onto the ground, so the
 * Creature stands in the place rather than in front of a picture. Its light colours the model too.
 */
export function HabitatBackdrop({
  habitat,
  size,
  radius = size * 6,
}: {
  habitat: SceneHabitat;
  /** The size of what stands in the habitat, in metres. */
  size: number;
  /** How far away the photo is wrapped; it must stay beyond the furthest camera position. */
  radius?: number;
}) {
  const texture = useLoader(PanoramaLoader, habitat.url);
  const get = useThree((state) => state.get);
  const skybox = useMemo(() => {
    // The photo was taken from about head height; a bigger Creature needs a higher viewpoint so
    // the ground near its feet is not stretched.
    const height = Math.max(1.7, size * habitat.cameraHeight);
    const sky = new GroundedSkybox(texture, height, radius);
    sky.position.y = height - 0.01;
    sky.rotation.y = habitat.rotation;
    // Shown as photographed: no tone mapping or fog on the photo itself.
    sky.material.toneMapped = false;
    sky.material.fog = false;
    sky.renderOrder = -1;
    return sky;
  }, [texture, size, radius, habitat.cameraHeight, habitat.rotation]);

  useEffect(
    () => () => {
      skybox.geometry.dispose();
      skybox.material.dispose();
    },
    [skybox],
  );
  // Free the photo when the habitat is switched off, deferred like the models (see holdModel).
  useEffect(
    () =>
      holdModel(habitat.url, () => {
        texture.dispose();
        useLoader.clear(PanoramaLoader, habitat.url);
      }),
    [texture, habitat.url],
  );
  useEffect(() => {
    const canvas = get().gl.domElement;
    canvas.dataset.habitat = habitat.id;
    get().invalidate();
    return () => {
      delete canvas.dataset.habitat;
    };
  }, [get, habitat.id]);

  return (
    <>
      <primitive object={skybox} />
      <Environment map={texture} environmentIntensity={0.7} />
    </>
  );
}
