/**
 * The Skeleton explorer's 3D scene: a Fossil model on a stone plinth in a dark museum gallery,
 * lit by soft panels and a shadow-casting key light, with screen-space ambient occlusion so the
 * gaps between bones read clearly. Lazy-loaded, like the main viewer (ADR 0003).
 *
 * The bone labels are plain HTML over the canvas (so they stay sharp and readable). This scene
 * projects each bone to the screen every frame and moves the labels and leader lines directly,
 * without re-rendering React.
 */
import {
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, useGLTF, useProgress } from '@react-three/drei';
import { EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import {
  Box3,
  MOUSE,
  TOUCH,
  Vector3,
  type DirectionalLight,
  type Mesh,
  type MeshStandardMaterial,
} from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { Bone } from '../../data/schema';
import { disposeObject, holdModel } from '../viewer/dispose';
import styles from './Skeleton.module.css';
import { layoutLabels, type ScreenPoint } from './label-layout';

/** The gallery colour behind the skeleton. */
export const GALLERY_COLOUR = '#16120f';
/** Below this stage width the labels become numbered dots with a list underneath. */
export const COMPACT_WIDTH = 720;
const LABEL_WIDTH = 168;
const ROW_HEIGHT = 46;
const MARGIN = 12;
const PLINTH_HEIGHT = 0.22;

export interface SkeletonApi {
  reset: () => void;
}

export interface SkeletonSceneProps {
  name: string;
  url: string;
  bones: Bone[];
  selected: string | null;
  showLabels: boolean;
  autoRotate: boolean;
  /** No post-processing, a lower pixel ratio and no shadows. */
  lowQuality: boolean;
  /** The HTML layer that holds the labels and leader lines. */
  overlayRef: React.RefObject<HTMLDivElement | null>;
  apiRef: React.RefObject<SkeletonApi | null>;
  onLoaded?: () => void;
}

interface Framing {
  centre: Vector3;
  size: Vector3;
}

function FossilModel({
  url,
  shadows,
  onFramed,
}: {
  url: string;
  shadows: boolean;
  onFramed: (framing: Framing) => void;
}) {
  // No Draco: drei would fetch its decoder from a Google CDN (ADR 0004). Meshopt is bundled.
  const { scene } = useGLTF(url, false, true);

  useLayoutEffect(() => {
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      const material = mesh.material as MeshStandardMaterial;
      if (material && 'roughness' in material) {
        // Dry fossil bone: matte, never metallic.
        material.roughness = Math.max(material.roughness, 0.72);
        material.metalness = 0;
        material.envMapIntensity = 0.9;
        material.needsUpdate = true;
      }
    });
    const box = new Box3().setFromObject(scene);
    onFramed({ centre: box.getCenter(new Vector3()), size: box.getSize(new Vector3()) });
  }, [scene, shadows, onFramed]);

  useEffect(
    () =>
      holdModel(url, () => {
        disposeObject(scene);
        useGLTF.clear(url);
      }),
    [scene, url],
  );

  return <primitive object={scene} position-y={PLINTH_HEIGHT} />;
}

/** Soft gallery lighting: a warm panel overhead, a cool rim from behind, a low bounce. */
function GalleryLighting() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#0b0a09']} />
      <Lightformer
        form="rect"
        intensity={6}
        color="#fff1dc"
        position={[4, 9, 6]}
        scale={[14, 5, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.1}
        color="#cfdcff"
        position={[-9, 4, -6]}
        rotation-y={Math.PI / 2}
        scale={[12, 3, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.5}
        color="#ffd9a8"
        position={[0, -2, 8]}
        scale={[12, 2, 1]}
      />
    </Environment>
  );
}

/** Moves the HTML labels and leader lines to follow the bones on screen, every frame. */
function LabelProjector({
  bones,
  selected,
  showLabels,
  overlayRef,
  centre,
}: {
  bones: Bone[];
  selected: string | null;
  showLabels: boolean;
  overlayRef: React.RefObject<HTMLDivElement | null>;
  centre: Vector3 | null;
}) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls) as OrbitControlsImpl | null;
  const scratch = useRef(new Vector3());
  const toCamera = useRef(new Vector3());

  useFrame(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const width = overlay.clientWidth;
    const height = overlay.clientHeight;
    const compact = width < COMPACT_WIDTH;
    overlay.dataset.compact = String(compact);
    overlay.dataset.labels = String(showLabels);
    // Exposed for end-to-end tests: camera position and orbit target, rounded.
    const round = (v: Vector3) =>
      v
        .toArray()
        .map((n) => n.toFixed(2))
        .join(',');
    overlay.dataset.camera = round(camera.position);
    if (controls) overlay.dataset.target = round(controls.target);

    const points: ScreenPoint[] = [];
    const far = new Set<string>();
    if (centre) toCamera.current.copy(camera.position).sub(centre).normalize();
    for (const bone of bones) {
      const v = scratch.current.set(
        bone.position[0],
        bone.position[1] + PLINTH_HEIGHT,
        bone.position[2],
      );
      // A bone on the far side of the skeleton gets a fainter label.
      if (centre) {
        // Only sideways counts: the skeleton is long along z, so a bone near the middle (the
        // spine, the skull) is never "far", but one leg or arm usually is.
        const sideways = (bone.position[0] - centre.x) * toCamera.current.x;
        if (sideways < -0.15) far.add(bone.id);
      }
      v.project(camera);
      points.push({
        id: bone.id,
        x: ((v.x + 1) / 2) * width,
        y: ((1 - v.y) / 2) * height,
        visible: v.z < 1 && v.z > -1,
      });
    }

    const placements = compact
      ? []
      : layoutLabels(points, {
          width,
          height,
          labelWidth: LABEL_WIDTH,
          rowHeight: ROW_HEIGHT,
          margin: MARGIN,
        });
    const placed = new Map(placements.map((placement) => [placement.id, placement]));

    for (const point of points) {
      const group = overlay.querySelector<SVGGElement>(`g[data-bone="${point.id}"]`);
      const label = overlay.querySelector<HTMLElement>(`[data-bone-label="${point.id}"]`);
      const placement = placed.get(point.id);
      const show = showLabels && point.visible;
      const state = point.id === selected ? 'selected' : far.has(point.id) ? 'far' : 'near';
      if (group) {
        group.style.display = show ? '' : 'none';
        group.dataset.state = state;
        const dot = group.querySelector('circle');
        dot?.setAttribute('cx', point.x.toFixed(1));
        dot?.setAttribute('cy', point.y.toFixed(1));
        const number = group.querySelector('text');
        number?.setAttribute('x', point.x.toFixed(1));
        number?.setAttribute('y', point.y.toFixed(1));
        const line = group.querySelector('polyline');
        if (line) {
          if (placement && show) {
            const elbow = placement.side === 'left' ? placement.lineX + 14 : placement.lineX - 14;
            line.setAttribute(
              'points',
              `${placement.lineX},${placement.centreY} ${elbow},${placement.centreY} ${point.x.toFixed(1)},${point.y.toFixed(1)}`,
            );
            line.style.display = '';
          } else {
            line.style.display = 'none';
          }
        }
      }
      if (label) {
        if (placement && show) {
          label.style.display = '';
          label.style.transform = `translate(${placement.left}px, ${(placement.centreY - ROW_HEIGHT / 2 + 3).toFixed(1)}px)`;
          label.dataset.side = placement.side;
          label.dataset.state = state;
        } else {
          label.style.display = 'none';
        }
      }
    }
  });
  return null;
}

function GalleryStage({ framing, shadows }: { framing: Framing | null; shadows: boolean }) {
  const lightRef = useRef<DirectionalLight>(null);
  const length = framing ? Math.max(framing.size.x, framing.size.z) : 12;
  const width = framing ? Math.min(framing.size.x, framing.size.z) : 2;
  const centre = useMemo(() => framing?.centre ?? new Vector3(), [framing]);

  useLayoutEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    const camera = light.shadow.camera;
    const reach = length * 0.65;
    camera.left = -reach;
    camera.right = reach;
    camera.top = reach;
    camera.bottom = -reach;
    camera.far = length * 4;
    camera.updateProjectionMatrix();
    light.target.position.set(centre.x, 0, centre.z);
    light.target.updateMatrixWorld();
  }, [length, centre]);

  return (
    <>
      <color attach="background" args={[GALLERY_COLOUR]} />
      <fog attach="fog" args={[GALLERY_COLOUR, length * 1.2, length * 3.2]} />
      <GalleryLighting />
      <ambientLight intensity={0.45} />
      {/* A soft fill from the viewer's side, so the near bones are never in deep shadow. */}
      <directionalLight
        position={[centre.x + length, length * 0.3, centre.z + length * 0.2]}
        intensity={1.6}
        color="#f3ece2"
      />
      <directionalLight
        ref={lightRef}
        position={[centre.x + length * 0.35, length * 0.9, centre.z + length * 0.45]}
        intensity={4.6}
        color="#fff3e2"
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* A low stone plinth under the mount, as in a museum hall. */}
      <mesh
        position={[centre.x, PLINTH_HEIGHT / 2, centre.z]}
        receiveShadow={shadows}
        castShadow={shadows}
      >
        <boxGeometry args={[width * 2.2 + 0.8, PLINTH_HEIGHT, length * 1.06]} />
        <meshStandardMaterial color="#3a332c" roughness={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.001} receiveShadow={shadows}>
        <circleGeometry args={[length * 4, 64]} />
        <meshStandardMaterial color="#231d18" roughness={0.95} />
      </mesh>
    </>
  );
}

function SceneContents(props: SkeletonSceneProps) {
  const { url, bones, selected, showLabels, autoRotate, lowQuality, overlayRef, apiRef, onLoaded } =
    props;
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const framingRef = useRef<Framing | null>(null);
  const get = useThree((state) => state.get);
  const [framing, setFraming] = useState<Framing | null>(null);

  const onFramed = useCallback(
    (next: Framing) => {
      if (framingRef.current) return;
      framingRef.current = next;
      const { camera, size } = get();
      const controls = controlsRef.current;
      const centre = next.centre.clone();
      centre.y += PLINTH_HEIGHT;
      const length = Math.max(next.size.x, next.size.z);
      const fov = ((camera as { fov?: number }).fov ?? 40) * (Math.PI / 180);
      const aspect = size.width / Math.max(size.height, 1);
      const horizontal = 2 * Math.atan(Math.tan(fov / 2) * aspect);
      // Room either side for the label columns.
      const room = size.width < COMPACT_WIDTH ? 1.2 : 1.58;
      const distance = Math.max(
        ((length / 2) * room) / Math.tan(horizontal / 2),
        ((next.size.y / 2) * 1.3) / Math.tan(fov / 2),
      );
      camera.position
        .copy(centre)
        .add(new Vector3(1, 0.16, 0.14).normalize().multiplyScalar(distance));
      camera.near = length / 200;
      camera.far = length * 20;
      camera.updateProjectionMatrix();
      if (controls) {
        controls.target.copy(centre);
        controls.minDistance = length * 0.12;
        controls.maxDistance = distance * 1.8;
        controls.update();
        controls.saveState();
      }
      get().gl.domElement.dataset.framed = 'true';
      setFraming(next);
      onLoaded?.();
    },
    [get, onLoaded],
  );

  useImperativeHandle(apiRef, () => ({ reset: () => controlsRef.current?.reset() }), []);

  const length = framing ? Math.max(framing.size.x, framing.size.z) : 12;
  const centre = framing ? framing.centre.clone().setY(framing.centre.y + PLINTH_HEIGHT) : null;

  return (
    <>
      <GalleryStage framing={framing} shadows={!lowQuality} />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.1}
        enablePan
        screenSpacePanning
        autoRotate={autoRotate}
        autoRotateSpeed={0.6}
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2 - 0.04}
        mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
        touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
      />
      <Suspense fallback={null}>
        <FossilModel url={url} shadows={!lowQuality} onFramed={onFramed} />
      </Suspense>
      <LabelProjector
        bones={bones}
        selected={selected}
        showLabels={showLabels}
        overlayRef={overlayRef}
        centre={centre}
      />
      {!lowQuality && (
        <EffectComposer multisampling={4}>
          <N8AO aoRadius={length * 0.035} distanceFalloff={0.6} intensity={2.4} quality="medium" />
          <Vignette offset={0.32} darkness={0.55} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        </EffectComposer>
      )}
    </>
  );
}

function LoadingProgress({ name }: { name: string }) {
  const { active, progress } = useProgress();
  if (!active) return null;
  const percent = Math.round(progress);
  return (
    <div
      className={styles.progress}
      role="progressbar"
      aria-label={`Loading the ${name} skeleton`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      Loading the {name} skeleton… {percent}%
    </div>
  );
}

export default function SkeletonScene(props: SkeletonSceneProps) {
  return (
    <>
      <Canvas
        shadows
        camera={{ fov: 40, position: [16, 5, 6] }}
        dpr={props.lowQuality ? 1 : [1, 2]}
        // The effect composer does its own multisampling; low quality has no composer.
        gl={{ antialias: props.lowQuality, preserveDrawingBuffer: false }}
        onCreated={({ gl }) => {
          gl.domElement.setAttribute('role', 'img');
          gl.domElement.setAttribute(
            'aria-label',
            `3D skeleton of ${props.name}, with ${props.bones.length} bones labelled`,
          );
        }}
      >
        <SceneContents {...props} />
      </Canvas>
      <LoadingProgress name={props.name} />
    </>
  );
}
