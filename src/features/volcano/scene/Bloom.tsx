/**
 * Bloom for the lava glow, in the high quality tier only (ADR 0008). While it is mounted it
 * renders every frame through an EffectComposer; `renderRef` lets "Save a picture" draw a frame
 * the same way.
 */
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector2 } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export function Bloom({ renderRef }: { renderRef: React.RefObject<(() => void) | null> }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const dpr = useThree((state) => state.viewport.dpr);

  const composer = useMemo(() => {
    const effect = new EffectComposer(gl);
    effect.addPass(new RenderPass(scene, camera));
    // Strength, radius and threshold: only lava (brighter than white) blooms.
    effect.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.85, 0.55, 0.92));
    effect.addPass(new OutputPass());
    return effect;
  }, [gl, scene, camera]);

  useEffect(() => {
    composer.setPixelRatio(dpr);
    composer.setSize(size.width, size.height);
  }, [composer, size, dpr]);

  useEffect(() => {
    renderRef.current = () => composer.render();
    return () => {
      renderRef.current = null;
      for (const pass of composer.passes) (pass as { dispose?: () => void }).dispose?.();
      composer.dispose();
    };
  }, [composer, renderRef]);

  // A priority above 0 takes over rendering from react-three-fiber.
  useFrame(() => composer.render(), 1);
  return null;
}
