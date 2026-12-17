/**
 * The 3D paint-by-part scene (C2). Lazy-loaded, like the viewer's scene, so three.js only loads
 * when paint mode opens. The Life model is cloned, each paintable vertex is given a part at load,
 * and a small shader change tints each part with its chosen colour while keeping the skin's
 * light and dark detail.
 */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useGLTF, useProgress } from '@react-three/drei';
import {
  Box3,
  BufferAttribute,
  Color,
  MOUSE,
  TOUCH,
  Vector3,
  type BufferGeometry,
  type Material,
  type Mesh,
  type Object3D,
} from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { PaintRegions } from '../../../data/schema';
import { disposeObject } from '../../viewer/dispose';
import { classifyPoint } from './regions';
import styles from './PaintPage.module.css';

/** Pixels the pointer may move between press and release and still count as a tap. */
const TAP_TOLERANCE_PX = 8;

export interface PaintSceneProps {
  name: string;
  url: string;
  paint: PaintRegions;
  /** Part id → #rrggbb. Parts without a colour keep the model's own skin. */
  colours: Record<string, string>;
  onPick: (partId: string) => void;
  lowQuality?: boolean;
}

interface PaintableMesh {
  geometry: BufferGeometry;
  /** Index into paint.parts for each vertex. */
  parts: Uint8Array;
  attribute: BufferAttribute;
}

const VERTEX_HEAD = /* glsl */ `#include <common>
attribute vec4 paint;
varying vec4 vPaint;`;

const FRAGMENT_HEAD = /* glsl */ `#include <common>
varying vec4 vPaint;`;

// Tint with the chosen colour, brightened or darkened by the skin's own light and dark detail.
const FRAGMENT_TINT = /* glsl */ `#include <map_fragment>
float skin = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
vec3 tinted = vPaint.rgb * mix(0.6, 1.25, smoothstep(0.0, 0.25, skin));
diffuseColor.rgb = mix(diffuseColor.rgb, tinted, vPaint.a);`;

/** Writes each vertex's part colour into the paint attribute (alpha 0 keeps the skin). */
function fillPaint({ parts, attribute }: PaintableMesh, tints: (Color | null)[]) {
  const array = attribute.array as Float32Array;
  for (let index = 0; index < parts.length; index++) {
    const tint = tints[parts[index]!];
    array.set(tint ? [tint.r, tint.g, tint.b, 1] : [0, 0, 0, 0], index * 4);
  }
  attribute.needsUpdate = true;
}

function paintableMaterial(source: Material): Material {
  const material = source.clone();
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', VERTEX_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = paint;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENT_HEAD)
      .replace('#include <map_fragment>', FRAGMENT_TINT);
  };
  material.customProgramCacheKey = () => 'dinoverse-paint';
  return material;
}

function PaintModel({ url, paint, colours, onPick }: Omit<PaintSceneProps, 'name'>) {
  // No Draco: drei would fetch its decoder from a Google CDN (ADR 0004). Meshopt is bundled.
  const { scene } = useGLTF(url, false, true);
  const get = useThree((state) => state.get);
  // Only a trigger: the controls are read through get() so they are not changed via a hook value.
  const controlsReady = useThree((state) => Boolean(state.controls));

  // A private copy, so the shared cached model the viewer uses is never changed.
  const { root, paintable, owned } = useMemo(() => {
    const copy = scene.clone(true);
    copy.updateMatrixWorld(true);
    const meshes: PaintableMesh[] = [];
    const ownedGeometries: BufferGeometry[] = [];
    const ownedMaterials: Material[] = [];
    const point = new Vector3();
    copy.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as Material;
      if (Array.isArray(mesh.material) || !paint.materials.includes(material.name)) return;
      const geometry = mesh.geometry.clone();
      const position = geometry.getAttribute('position');
      const parts = new Uint8Array(position.count);
      for (let index = 0; index < position.count; index++) {
        point.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld);
        const id = classifyPoint(paint, [point.x, point.y, point.z]);
        parts[index] = paint.parts.findIndex((part) => part.id === id);
      }
      const attribute = new BufferAttribute(new Float32Array(position.count * 4), 4);
      geometry.setAttribute('paint', attribute);
      mesh.geometry = geometry;
      mesh.material = paintableMaterial(material);
      ownedGeometries.push(geometry);
      ownedMaterials.push(mesh.material);
      meshes.push({ geometry, parts, attribute });
    });
    return {
      root: copy,
      paintable: meshes,
      owned: { geometries: ownedGeometries, materials: ownedMaterials },
    };
  }, [scene, paint]);

  // Fill each vertex with its part's colour (alpha 0 keeps the original skin).
  useLayoutEffect(() => {
    const tints = paint.parts.map((part) => {
      const hex = colours[part.id];
      return hex ? new Color(hex) : null;
    });
    paintable.forEach((mesh) => fillPaint(mesh, tints));
    get().invalidate();
    get().gl.domElement.dataset.painted = Object.keys(colours).sort().join(',');
  }, [paintable, paint, colours, get]);

  // Frame the camera on the model once it and the controls exist.
  useLayoutEffect(() => {
    const { camera, controls: current } = get();
    const controls = current as OrbitControlsImpl | null;
    if (!controlsReady || !controls) return;
    const box = new Box3().setFromObject(root);
    const center = box.getCenter(new Vector3());
    const dimensions = box.getSize(new Vector3());
    const size = Math.max(dimensions.x, dimensions.y, dimensions.z);
    const fov = ((camera as { fov?: number }).fov ?? 45) * (Math.PI / 180);
    // Fit the narrower of the vertical and horizontal views, so a long Creature on a squarish or
    // tall canvas (phones) is not cut off at the nose or tail.
    const aspect = (camera as { aspect?: number }).aspect ?? 1;
    const narrowest = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * aspect));
    const distance = (size / 2 / Math.tan(narrowest / 2)) * 1.15;
    camera.position
      .copy(center)
      .add(new Vector3(1, 0.25, 0.35).normalize().multiplyScalar(distance));
    camera.near = size / 100;
    camera.far = size * 20;
    camera.updateProjectionMatrix();
    controls.target.copy(center);
    controls.minDistance = size * 0.3;
    controls.maxDistance = distance * 1.8;
    controls.update();
    get().gl.domElement.dataset.framed = 'true';
  }, [controlsReady, root, get]);

  // Free GPU memory when paint mode closes (PRD §12.4).
  useEffect(
    () => () => {
      owned.geometries.forEach((geometry) => geometry.dispose());
      owned.materials.forEach((material) => material.dispose());
      disposeObject(scene);
      useGLTF.clear(url);
    },
    [owned, scene, url],
  );

  const onClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta > TAP_TOLERANCE_PX) return;
    const local = root.worldToLocal(event.point.clone());
    onPick(classifyPoint(paint, [local.x, local.y, local.z]));
  };

  return <primitive object={root as Object3D} onClick={onClick} />;
}

function LoadingProgress({ name }: { name: string }) {
  const { active, progress } = useProgress();
  if (!active) return null;
  const percent = Math.round(progress);
  return (
    <div
      className={styles.progress}
      role="progressbar"
      aria-label={`Loading ${name}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      Loading {name}… {percent}%
    </div>
  );
}

export default function PaintScene({ name, lowQuality = false, ...props }: PaintSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Detach the canvas after react-three-fiber disposes the renderer (see the viewer's Scene).
  useEffect(
    () => () => {
      const canvas = canvasRef.current;
      setTimeout(() => canvas?.remove(), 0);
    },
    [],
  );
  return (
    <>
      <Canvas
        className={styles.canvas}
        camera={{ fov: 45, position: [16, 7, 14] }}
        dpr={lowQuality ? 1 : [1, 2]}
        gl={{ alpha: true, antialias: true }}
        onCreated={({ gl }) => {
          canvasRef.current = gl.domElement;
          gl.domElement.setAttribute('role', 'img');
          gl.domElement.setAttribute('aria-label', `3D model of ${name} to colour in`);
        }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[8, 14, 10]} intensity={1.8} />
        <directionalLight position={[-8, 6, -6]} intensity={0.6} />
        <hemisphereLight args={['#fff8e8', '#c9b48a', 0.6]} />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.12}
          enablePan={false}
          minPolarAngle={0.15}
          maxPolarAngle={Math.PI / 2 - 0.08}
          mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE }}
          touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_ROTATE }}
        />
        <Suspense fallback={null}>
          <PaintModel {...props} />
        </Suspense>
        {!lowQuality && (
          <ContactShadows position={[0, 0.001, 0]} scale={20} far={8} blur={2.4} opacity={0.5} />
        )}
      </Canvas>
      <LoadingProgress name={name} />
    </>
  );
}
