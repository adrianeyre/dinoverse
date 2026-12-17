/**
 * The size comparison scene (S1, S2). Lazy-loaded with three.js. Every item is placed side-on,
 * left to right, at its true size in metres, and the camera re-frames whenever the row changes.
 */
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei';
import {
  Box3,
  CanvasTexture,
  type Group,
  MOUSE,
  SRGBColorSpace,
  TOUCH,
  Vector3,
  type PerspectiveCamera,
} from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { FpsMonitor } from '../../lib/performance';
import { assetUrl } from '../../data';
import { disposeObject } from '../viewer/dispose';
import { HabitatBackdrop } from '../viewer/HabitatBackdrop';
import type { SceneHabitat } from '../viewer/types';
import { frameDistance, layoutRow, modelScale, type Placed, type Reference } from './references';
import styles from './Size.module.css';

const LABEL_PX_HEIGHT = 96;

const FOV = 40;
/** The camera can zoom out to this many times its framing distance. */
const MAX_ZOOM_OUT = 2.5;

export interface SizeSceneProps {
  items: Parameters<typeof layoutRow>[0];
  lowQuality?: boolean;
  onLowFrameRate?: () => void;
  /** Accessible description of the picture. */
  description: string;
  /** Stands the row in a habitat photo instead of the plain sandy ground; null for the plain ground. */
  habitat?: SceneHabitat | null;
}

/**
 * A model scaled evenly so one measure is exactly `metres`, centred on its own footprint with its
 * feet on the ground, at `x` along the row.
 * - Creatures face +Z, so their length is along Z (§10.3); they are turned side-on, head right.
 * - Reference models are already side-on (length along X, front to the camera), so they are
 *   fitted by the measure they are compared by: height for people and houses, length otherwise.
 */
function FittedModel({
  id,
  url,
  axis,
  metres,
  x,
  turn,
}: {
  id: string;
  url: string;
  axis: 'x' | 'y' | 'z';
  metres: number;
  x: number;
  turn: boolean;
}) {
  const { scene } = useGLTF(url, false, true);
  const get = useThree((state) => state.get);
  const groupRef = useRef<Group>(null);
  // Measure a fresh clone before it joins the scene, so the turn and position of the group it
  // sits in can never affect the measurement.
  const copy = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);
    const box = new Box3().setFromObject(clone);
    const scale = modelScale(box.getSize(new Vector3())[axis], metres);
    const center = box.getCenter(new Vector3());
    clone.scale.setScalar(scale);
    clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    return clone;
  }, [scene, axis, metres]);

  // Free GPU memory and drop the cached file when the model leaves (PRD §12.4).
  useEffect(
    () => () => {
      disposeObject(copy);
      useGLTF.clear(url);
    },
    [copy, url],
  );

  // Report the drawn size (world metres, side-on) for end-to-end checks of true scale.
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.updateMatrixWorld(true);
    const size = new Box3().setFromObject(group).getSize(new Vector3());
    const canvas = get().gl.domElement;
    const measured = JSON.parse(canvas.dataset.measured ?? '{}') as Record<string, number[]>;
    measured[id] = [Number(size.x.toFixed(2)), Number(size.y.toFixed(2))];
    canvas.dataset.measured = JSON.stringify(measured);
  }, [copy, x, id, get]);

  return (
    <group ref={groupRef} position={[x, 0, 0]} rotation-y={turn ? Math.PI / 2 : 0}>
      <primitive object={copy} />
    </group>
  );
}

/** A reference model (grown-up, child, bus, house, goal) at its true size. */
function ReferenceModel({ reference, x }: { reference: Reference; x: number }) {
  const byHeight = reference.compareBy === 'height';
  return (
    <FittedModel
      id={reference.id}
      url={assetUrl(reference.model)}
      axis={byHeight ? 'y' : 'x'}
      metres={byHeight ? reference.heightM : reference.lengthM}
      x={x}
      turn={false}
    />
  );
}

/**
 * A name tag floating above an item, drawn into a texture. It is a plain sprite rather than a
 * DOM overlay, so tags come and go with the row without touching the page's DOM.
 */
function Label({ placed, rowWidth }: { placed: Placed; rowWidth: number }) {
  const text = placed.item.label;
  const { texture, aspect } = useMemo(() => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const font = `800 ${LABEL_PX_HEIGHT * 0.5}px Nunito, 'Trebuchet MS', sans-serif`;
    let width = LABEL_PX_HEIGHT * 3;
    if (context) {
      context.font = font;
      width = Math.ceil(context.measureText(text).width + LABEL_PX_HEIGHT * 0.8);
    }
    canvas.width = width;
    canvas.height = LABEL_PX_HEIGHT;
    if (context) {
      const r = LABEL_PX_HEIGHT / 2;
      context.fillStyle = '#ffffff';
      context.strokeStyle = '#2a2118';
      context.lineWidth = 6;
      context.beginPath();
      context.roundRect(3, 3, width - 6, LABEL_PX_HEIGHT - 6, r - 3);
      context.fill();
      context.stroke();
      context.fillStyle = '#2a2118';
      context.font = font;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(text, width / 2, LABEL_PX_HEIGHT / 2 + 2);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return { texture: map, aspect: width / LABEL_PX_HEIGHT };
  }, [text]);
  useEffect(() => () => texture.dispose(), [texture]);
  const height = Math.max(rowWidth, 8) * 0.035;
  return (
    <sprite
      position={[placed.x, placed.height + height * 1.2, 0]}
      scale={[height * aspect, height, 1]}
      renderOrder={10}
    >
      <spriteMaterial map={texture} transparent depthTest={false} fog={false} />
    </sprite>
  );
}

/** The sandy ground, studio light and haze used when no habitat is shown. */
function PlainGround({ width }: { width: number }) {
  return (
    <>
      <fog attach="fog" args={['#f2e6cc', Math.max(width, 20) * 2, Math.max(width, 20) * 6]} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={2} position={[0, 6, 6]} scale={[12, 4, 1]} />
      </Environment>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002}>
        <circleGeometry args={[Math.max(width, 20) * 4, 64]} />
        <meshStandardMaterial color="#e3cf9f" roughness={1} />
      </mesh>
    </>
  );
}

/**
 * How far away to wrap the habitat photo: beyond the furthest the camera can zoom out on the
 * narrowest screen (portrait phones need the most room), so it never leaves the photo.
 */
const habitatRadius = (width: number, height: number) =>
  frameDistance(width, height, FOV, 0.4) * MAX_ZOOM_OUT * 1.2;

function Contents({ items, lowQuality, onLowFrameRate, habitat }: SizeSceneProps) {
  const { placed, width, height } = useMemo(() => layoutRow(items), [items]);
  const controls = useRef<OrbitControlsImpl>(null);
  const get = useThree((state) => state.get);
  const size = useThree((state) => state.size);
  const monitor = useRef(new FpsMonitor());

  // Re-frame the camera to fit every item whenever the row changes (S1).
  useEffect(() => {
    const { gl } = get();
    const camera = get().camera as PerspectiveCamera;
    const aspect = size.width / Math.max(size.height, 1);
    const distance = frameDistance(width, height, FOV, aspect);
    const target = new Vector3(0, height / 2, 0);
    camera.position.set(0, height * 0.6 + distance * 0.12, distance);
    camera.near = Math.max(0.05, distance / 200);
    camera.far = distance * 20;
    camera.updateProjectionMatrix();
    if (controls.current) {
      controls.current.target.copy(target);
      controls.current.minDistance = Math.max(1, distance * 0.2);
      controls.current.maxDistance = distance * MAX_ZOOM_OUT;
      controls.current.update();
    } else {
      camera.lookAt(target);
    }
    gl.domElement.dataset.frameWidth = width.toFixed(2);
    gl.domElement.dataset.frameDistance = distance.toFixed(2);
    gl.domElement.dataset.items = placed.map((p) => p.item.id).join(',');
  }, [placed, width, height, get, size.width, size.height]);

  useEffect(() => {
    get().gl.domElement.dataset.quality = lowQuality ? 'low' : 'high';
  }, [get, lowQuality]);

  useFrame((_, delta) => {
    if (monitor.current.sample(delta)) onLowFrameRate?.();
    const fps = monitor.current.fps.toFixed(0);
    const canvas = get().gl.domElement;
    if (canvas.dataset.fps !== fps) canvas.dataset.fps = fps;
  });

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[8, 20, 12]} intensity={1.5} />
      {habitat ? (
        // The plain ground stays until the habitat photo has arrived.
        <Suspense fallback={<PlainGround width={width} />}>
          <HabitatBackdrop
            habitat={habitat}
            size={Math.max(width, height)}
            radius={habitatRadius(width, height)}
          />
        </Suspense>
      ) : (
        <PlainGround width={width} />
      )}
      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping
        enablePan={false}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI / 2 - 0.05}
        mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE }}
        touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_ROTATE }}
      />
      {placed.map((p) =>
        p.item.kind === 'creature' ? (
          <Suspense key={p.item.id} fallback={null}>
            <FittedModel
              id={p.item.id}
              url={p.item.url}
              axis="z"
              metres={p.item.lengthM}
              x={p.x}
              turn
            />
          </Suspense>
        ) : (
          <Suspense key={p.item.id} fallback={null}>
            <ReferenceModel reference={p.item.reference} x={p.x} />
          </Suspense>
        ),
      )}
      {placed.map((p) => (
        <Label key={p.item.id} placed={p} rowWidth={width} />
      ))}
    </>
  );
}

export default function SizeScene(props: SizeSceneProps) {
  return (
    <Canvas
      className={styles.canvas}
      camera={{ fov: FOV, position: [0, 5, 30] }}
      dpr={props.lowQuality ? 1 : [1, 2]}
      gl={{ alpha: true, antialias: !props.lowQuality }}
      onCreated={({ gl }) => {
        gl.domElement.setAttribute('role', 'img');
        gl.domElement.setAttribute('aria-label', props.description);
      }}
    >
      <Contents {...props} />
    </Canvas>
  );
}
