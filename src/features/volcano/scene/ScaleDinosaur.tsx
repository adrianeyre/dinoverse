/**
 * The optional scale silhouette (V-M4): a tiny dark sauropod standing at the Volcano's foot, so
 * the child can see how big the mountain is. Drawn from the Dinoverse mark's own path.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MeshBasicMaterial, ShapeGeometry, type Mesh } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { SAUROPOD } from '../../../brand';
import { useDisposable } from './resources';

/** The silhouette's height in scene units. */
const HEIGHT = 1.6;

function sauropodGeometry(): ShapeGeometry {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="${SAUROPOD.body}"/></svg>`;
  const shapes = new SVGLoader().parse(svg).paths.flatMap((path) => SVGLoader.createShapes(path));
  const geometry = new ShapeGeometry(shapes);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const height = box.max.y - box.min.y;
  // SVG y points down: flip it, stand it on y = 0 and centre it.
  geometry.translate(-(box.min.x + box.max.x) / 2, -box.max.y, 0);
  geometry.scale(HEIGHT / height, -HEIGHT / height, 1);
  return geometry;
}

export function ScaleDinosaur({ position }: { position: { x: number; y: number; z: number } }) {
  const resources = useDisposable(
    () => ({
      geometry: sauropodGeometry(),
      material: new MeshBasicMaterial({ color: '#141010', side: DoubleSide }),
    }),
    [],
  );
  const ref = useRef<Mesh>(null);
  // Always side-on to the camera, so its shape is easy to see.
  useFrame(({ camera }) => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.rotation.y = Math.atan2(
      camera.position.x - mesh.position.x,
      camera.position.z - mesh.position.z,
    );
  });
  return (
    <mesh
      ref={ref}
      geometry={resources.geometry}
      material={resources.material}
      position={[position.x, position.y - 0.05, position.z]}
    />
  );
}
