/**
 * The react-three-fiber scene (ADR 0003). Lazy-loaded so three.js never loads on the home page.
 */
import {
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Html,
  Lightformer,
  OrbitControls,
  useAnimations,
  useGLTF,
  useProgress,
} from '@react-three/drei';
import {
  Box3,
  MOUSE,
  Spherical,
  TOUCH,
  Vector3,
  type Material,
  type Mesh,
  type Object3D,
} from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { Hotspot } from '../../data/schema';
import { FpsMonitor } from '../../lib/performance';
import { captureFrame, stageBackdrop } from './capture';
import { disposeObject, holdModel } from './dispose';
import { HabitatBackdrop } from './HabitatBackdrop';
import {
  AUTO_ROTATE_RESUME_MS,
  type SceneAnimation,
  type SceneProps,
  type ViewerApi,
} from './types';
import styles from './Viewer.module.css';

/** About one full turn every 50 seconds. */
const AUTO_ROTATE_RADIANS_PER_SECOND = (Math.PI * 2) / 50;

/** Shared, per-viewer state for camera framing. */
interface Framing {
  center: Vector3;
  size: number;
  panMin: Vector3;
  panMax: Vector3;
}

function Model({
  url,
  opacity,
  objectRef,
  onLoaded,
  shadows,
  animation,
  onAnimations,
}: {
  url: string;
  opacity: number;
  objectRef: React.RefObject<Object3D | null>;
  onLoaded: (scene: Object3D) => void;
  shadows: boolean;
  animation?: SceneAnimation;
  onAnimations?: (clips: string[]) => void;
}) {
  // No Draco: drei would fetch its decoder from a Google CDN (ADR 0004). Meshopt is bundled.
  const { scene, animations } = useGLTF(url, false, true);
  const { actions } = useAnimations(animations, scene);
  const get = useThree((state) => state.get);

  useEffect(() => {
    onAnimations?.(animations.map((clip) => clip.name));
  }, [animations, onAnimations]);

  // Animation playback (V11). The viewer shell decides what plays; nothing plays without an
  // `animation` (so never while blending). Changing clip stops the old one, back to its rest pose.
  const action = animation?.clip ? (actions[animation.clip] ?? null) : null;
  const playing = Boolean(animation?.playing);
  useEffect(() => {
    if (!action) return;
    return () => {
      action.stop();
    };
  }, [action]);
  useEffect(() => {
    if (!action) return;
    // Pausing freezes the pose where it is. A clip that has never played stays inactive, so the
    // model keeps its rest pose (under reduced motion, until the child presses Play).
    action.setEffectiveTimeScale(playing ? 1 : 0);
    if (playing) action.play();
  }, [action, playing]);
  // Exposed for end-to-end tests: the chosen clip and how far through it is.
  useFrame(() => {
    const canvas = get().gl.domElement;
    const clip = action ? action.getClip().name : '';
    const time = action ? action.time.toFixed(2) : '';
    if (canvas.dataset.animationClip !== clip) canvas.dataset.animationClip = clip;
    if (canvas.dataset.animationTime !== time) canvas.dataset.animationTime = time;
  });

  useLayoutEffect(() => {
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = shadows;
        mesh.receiveShadow = shadows;
      }
    });
    onLoaded(scene);
  }, [scene, onLoaded, shadows]);

  useLayoutEffect(() => {
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        material.transparent = opacity < 1;
        material.opacity = opacity;
        material.depthWrite = opacity >= 0.5;
        material.needsUpdate = true;
      }
    });
  }, [scene, opacity]);

  // Free GPU memory when the model leaves the screen (PRD §12.4).
  // Deferred, so an immediate remount (StrictMode, Suspense) keeps the cached model.
  useEffect(
    () =>
      holdModel(url, () => {
        disposeObject(scene);
        useGLTF.clear(url);
      }),
    [scene, url],
  );

  return <primitive object={scene} ref={objectRef} visible={opacity > 0.01} />;
}

function StudioLighting() {
  return (
    <Environment resolution={128} frames={1}>
      <Lightformer form="rect" intensity={2.5} position={[0, 6, 6]} scale={[12, 4, 1]} />
      <Lightformer
        form="rect"
        intensity={1.5}
        position={[-8, 3, -4]}
        rotation-y={Math.PI / 2}
        scale={[10, 3, 1]}
      />
      <Lightformer form="circle" intensity={1.2} position={[6, 8, -6]} scale={4} />
      <Lightformer
        form="ring"
        intensity={0.8}
        position={[0, -4, 0]}
        rotation-x={Math.PI / 2}
        scale={10}
        color="#e3cf9f"
      />
    </Environment>
  );
}

function HotspotMarker({
  hotspot,
  selected,
  occluders,
  onSelect,
}: {
  hotspot: Hotspot;
  selected: boolean;
  occluders: React.RefObject<Object3D | null>[];
  onSelect: (hotspot: Hotspot) => void;
}) {
  const [hidden, setHidden] = useState(false);
  return (
    <Html
      position={hotspot.position}
      center
      occlude={occluders as React.RefObject<Object3D>[]}
      onOcclude={setHidden}
      zIndexRange={[20, 10]}
      style={{ transition: 'opacity var(--motion-normal)' }}
    >
      <button
        type="button"
        className={`${styles.hotspot} ${hidden ? styles.hotspotHidden : ''}`}
        aria-pressed={selected}
        aria-label={`${hotspot.label}: show fact`}
        data-hotspot={hotspot.id}
        data-occluded={hidden}
        onClick={() => onSelect(hotspot)}
      >
        <span aria-hidden="true" className={styles.hotspotDot} />
        {hotspot.label}
      </button>
    </Html>
  );
}

function SceneContents({
  models,
  hotspots,
  selectedHotspot,
  onSelectHotspot,
  autoRotate,
  apiRef,
  lowQuality = false,
  onLowFrameRate,
  onModelLoaded,
  animation,
  onAnimations,
  habitat = null,
}: SceneProps) {
  const single = models.length === 1;
  const get = useThree((state) => state.get);
  const monitor = useRef(new FpsMonitor());

  // Automatic quality fallback (§11.4): a lower pixel ratio and no shadows.
  // The pixel ratio itself is set on the Canvas below.
  useEffect(() => {
    get().gl.domElement.dataset.quality = lowQuality ? 'low' : 'high';
  }, [lowQuality, get]);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const framingRef = useRef<Framing | null>(null);
  const [framing, setFraming] = useState<Framing | null>(null);
  const lifeRef = useRef<Object3D>(null);
  const fossilRef = useRef<Object3D>(null);
  const [paused, setPaused] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const pauseAutoRotate = useCallback(() => {
    setPaused(true);
    clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setPaused(false), AUTO_ROTATE_RESUME_MS);
  }, []);
  useEffect(() => () => clearTimeout(resumeTimer.current), []);

  // Frame the camera once, on the first model. Switching Life/Fossil keeps the camera (V8).
  const onLoaded = useCallback(
    (scene: Object3D) => {
      const controls = controlsRef.current;
      if (framingRef.current || !controls) return;
      const { camera, invalidate } = get();
      const box = new Box3().setFromObject(scene);
      const center = box.getCenter(new Vector3());
      const dimensions = box.getSize(new Vector3());
      const size = Math.max(dimensions.x, dimensions.y, dimensions.z);
      const fov = ((camera as { fov?: number }).fov ?? 45) * (Math.PI / 180);
      const distance = (size / 2 / Math.tan(fov / 2)) * 0.95;
      camera.position
        .copy(center)
        .add(new Vector3(0.95, 0.22, 0.7).normalize().multiplyScalar(distance));
      camera.near = size / 100;
      camera.far = size * 20;
      camera.updateProjectionMatrix();
      controls.target.copy(center);
      controls.minDistance = size * 0.3;
      controls.maxDistance = distance * 1.8;
      controls.update();
      controls.saveState();
      controls.dispatchEvent({ type: 'change' } as never);
      get().gl.domElement.dataset.framed = 'true';
      // The orbit target may only move within the middle of the model, so it stays on screen (V4).
      const half = dimensions.clone().multiplyScalar(0.35);
      const next = {
        center,
        size,
        panMin: center.clone().sub(half),
        panMax: center.clone().add(half),
      };
      framingRef.current = next;
      setFraming(next);
      invalidate();
      onModelLoaded?.();
    },
    [get, onModelLoaded],
  );

  // Keep the target inside the pan bounds after every change.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const clampTarget = () => {
      const bounds = framingRef.current;
      if (!bounds) return;
      const clamped = controls.target.clone().clamp(bounds.panMin, bounds.panMax);
      if (!clamped.equals(controls.target)) {
        const delta = clamped.sub(controls.target);
        controls.target.add(delta);
        controls.object.position.add(delta);
      }
    };
    const publish = () => {
      // Exposed for end-to-end tests: camera position and orbit target, rounded.
      const canvas = get().gl.domElement;
      const round = (v: Vector3) =>
        v
          .toArray()
          .map((n) => n.toFixed(3))
          .join(',');
      canvas.dataset.cameraPosition = round(controls.object.position);
      canvas.dataset.cameraTarget = round(controls.target);
      canvas.dataset.cameraDistance = controls.object.position
        .distanceTo(controls.target)
        .toFixed(3);
      canvas.dataset.minDistance = controls.minDistance.toFixed(3);
      canvas.dataset.maxDistance = controls.maxDistance.toFixed(3);
    };
    const onStart = () => {
      setPaused(true);
      clearTimeout(resumeTimer.current);
    };
    const onEnd = () => {
      clearTimeout(resumeTimer.current);
      resumeTimer.current = setTimeout(() => setPaused(false), AUTO_ROTATE_RESUME_MS);
    };
    controls.addEventListener('change', clampTarget);
    controls.addEventListener('change', publish);
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);
    return () => {
      controls.removeEventListener('change', clampTarget);
      controls.removeEventListener('change', publish);
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
    };
  }, [get]);

  // Turn the camera round the target directly (no damping), so it stops the moment we stop.
  const orbit = useCallback((azimuth: number, polar: number) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const offset = controls.object.position.clone().sub(controls.target);
    const spherical = new Spherical().setFromVector3(offset);
    spherical.theta += azimuth;
    spherical.phi = Math.min(
      controls.maxPolarAngle,
      Math.max(controls.minPolarAngle, spherical.phi + polar),
    );
    spherical.makeSafe();
    controls.object.position.copy(controls.target).add(offset.setFromSpherical(spherical));
    controls.update();
  }, []);

  // Turntable mode (V10): a slow, time-based turn while nobody is interacting.
  useFrame((_, delta) => {
    if (framingRef.current) {
      if (monitor.current.sample(delta)) onLowFrameRate?.();
      const canvas = get().gl.domElement;
      const fps = monitor.current.fps.toFixed(0);
      if (canvas.dataset.fps !== fps) canvas.dataset.fps = fps;
    }
    if (autoRotate && !paused && framingRef.current) {
      orbit(AUTO_ROTATE_RADIANS_PER_SECOND * Math.min(delta, 0.1), 0);
    }
  });

  useImperativeHandle(
    apiRef,
    (): ViewerApi => ({
      rotate: (azimuth, polar) => {
        pauseAutoRotate();
        orbit(azimuth, polar);
      },
      zoom: (factor) => {
        const controls = controlsRef.current;
        if (!controls) return;
        pauseAutoRotate();
        const offset = controls.object.position.clone().sub(controls.target);
        const distance = Math.min(
          controls.maxDistance,
          Math.max(controls.minDistance, offset.length() * factor),
        );
        controls.object.position.copy(controls.target).add(offset.setLength(distance));
        controls.update();
      },
      reset: () => {
        pauseAutoRotate();
        controlsRef.current?.reset();
      },
      interact: pauseAutoRotate,
      capture: () => {
        const { gl, scene, camera } = get();
        // The WebGL canvas is see-through over the stage's backdrop gradient, so paint that first.
        return captureFrame({
          source: gl.domElement,
          render: () => gl.render(scene, camera),
          backdrop: stageBackdrop(gl.domElement),
        });
      },
    }),
    [pauseAutoRotate, orbit, get],
  );

  const occluders = models.map((model) => (model.view === 'life' ? lifeRef : fossilRef));
  const sceneSize = framing?.size ?? 12;
  const groundSize = sceneSize * 30;

  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[8, 14, 10]} intensity={1.6} />
      {habitat ? (
        // The studio look stays on screen until the habitat photo has arrived.
        <Suspense fallback={<StudioStage sceneSize={sceneSize} groundSize={groundSize} />}>
          <HabitatBackdrop habitat={habitat} size={sceneSize} />
        </Suspense>
      ) : (
        <StudioStage sceneSize={sceneSize} groundSize={groundSize} />
      )}
      {!lowQuality && (
        <ContactShadows
          position={[0, 0.001, 0]}
          scale={(framing?.size ?? 12) * 1.6}
          far={(framing?.size ?? 12) * 0.6}
          blur={2.4}
          opacity={0.55}
          resolution={512}
          frames={models.length > 1 ? Infinity : 40}
          key={models.map((model) => model.url).join('|')}
        />
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.12}
        enablePan
        screenSpacePanning
        minPolarAngle={0.15}
        maxPolarAngle={Math.PI / 2 - 0.08}
        mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
        touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
      />

      <Suspense fallback={null}>
        {models.map((model) => (
          <Model
            key={model.url}
            url={model.url}
            opacity={model.opacity}
            objectRef={model.view === 'life' ? lifeRef : fossilRef}
            onLoaded={onLoaded}
            shadows={!lowQuality}
            // Animations only in single-view mode: two models crossfading while moving would not
            // line up. Hotspots stay where they are, so clips should be gentle (idle, a few steps).
            animation={single ? animation : undefined}
            onAnimations={single ? onAnimations : undefined}
          />
        ))}
        {hotspots.map((hotspot) => (
          <HotspotMarker
            key={hotspot.id}
            hotspot={hotspot}
            selected={hotspot.id === selectedHotspot}
            occluders={occluders}
            onSelect={(selected) => {
              pauseAutoRotate();
              onSelectHotspot(selected);
            }}
          />
        ))}
      </Suspense>
    </>
  );
}

/** The plain studio: sandy ground fading into the backdrop, lit by soft panels. */
function StudioStage({ sceneSize, groundSize }: { sceneSize: number; groundSize: number }) {
  return (
    <>
      {/* Fog fades the ground into the backdrop so there is no hard horizon (V6). */}
      <fog attach="fog" args={['#f2e6cc', sceneSize * 2, sceneSize * 6]} />
      <StudioLighting />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002} receiveShadow>
        <circleGeometry args={[groundSize / 2, 64]} />
        <meshStandardMaterial color="#e3cf9f" roughness={1} />
      </mesh>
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
      aria-label={`Loading ${name}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <span>
        Loading {name}… {percent}%
      </span>
      <span className={styles.progressTrack}>
        <span className={styles.progressFill} style={{ width: `${percent}%` }} />
      </span>
    </div>
  );
}

export default function Scene(props: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // After react-three-fiber has disposed the renderer, detach the canvas. Anything that still
  // references it (for example DevTools' console, which keeps WebGL driver messages) then cannot
  // keep the rest of the old page alive.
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
        dpr={props.lowQuality ? 1 : [1, 2]}
        gl={{ alpha: true, antialias: true, preserveDrawingBuffer: false }}
        onCreated={({ gl }) => {
          canvasRef.current = gl.domElement;
          gl.domElement.setAttribute('role', 'img');
          gl.domElement.setAttribute('aria-label', `3D model of ${props.name}`);
        }}
      >
        <SceneContents {...props} />
      </Canvas>
      <LoadingProgress name={props.name} />
    </>
  );
}
