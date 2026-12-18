/* eslint-disable react-hooks/immutability -- three.js objects (uniforms, lights, buffers) are
   mutable by design and are updated in place each frame, outside React's render. */
/**
 * Volcano Maker's react-three-fiber scene (V-M2 to V-M4, ADR 0008). Lazy-loaded, so three.js and
 * the generator's rendering code only load on `/volcano`.
 *
 * The mountain is rebuilt from its parameters whenever a shape option changes; the old geometry
 * is freed. Rock textures, props and particles are swapped the same way, and everything is freed
 * when the page is left.
 */
import {
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, useTexture } from '@react-three/drei';
import {
  MOUSE,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  Spherical,
  TOUCH,
  Vector3,
  type DirectionalLight,
  type PointLight,
  type Texture,
} from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { assetUrl } from '../../../data';
import { FpsMonitor } from '../../../lib/performance';
import { captureFrame } from '../../viewer/capture';
import { holdModel } from '../../viewer/dispose';
import type { ViewerApi } from '../../viewer/types';
import { traceChannels, type LavaChannel } from '../channels';
import {
  SEA_LEVEL,
  WORLD_HALF_SIZE,
  buildSurface,
  generateVolcanoField,
  type QualityTier,
  type VolcanoField,
} from '../generator';
import { layoutProps, silhouetteSpot } from '../props-layout';
import type { VolcanoSceneProps } from '../scene-types';
import { LAVA_PALETTE } from '../volcano';
import { Bloom } from './Bloom';
import { EruptionParticles } from './EruptionParticles';
import { lookFor, seaDepthTexture, skyMaterial, waterMaterial, type Look } from './environment';
import { flowSpeed, lavaChannelGeometry, lavaMaterial, lavaPoolGeometry } from './lava';
import { useDisposable } from './resources';
import { ScaleDinosaur } from './ScaleDinosaur';
import { SettingProps } from './SettingProps';
import { farGroundGeometry, terrainGeometry, terrainMaterial } from './terrain';
import styles from '../../viewer/Viewer.module.css';

/** The rock maps for a rock and quality tier (CC0, ambientCG; see credits.json). */
function rockMapUrls(rock: string, tier: QualityTier) {
  const size = tier === 'high' ? '2k' : '1k';
  return {
    map: assetUrl(`images/volcano/${rock}-color-${size}.webp`),
    normalMap: assetUrl(`images/volcano/${rock}-normal-${size}.webp`),
    roughnessMap: assetUrl(`images/volcano/${rock}-rough-${size}.webp`),
    snowMap: assetUrl('images/volcano/snow-color-1k.webp'),
  };
}

/**
 * Where the camera starts, and how far it may go, for this Volcano: a three-quarter view from the
 * side the longest lava flow runs down, so the lava is in sight.
 */
function framingFor(field: VolcanoField, channels: LavaChannel[]) {
  const width = field.baseRadius * (1 + field.stretch * 0.8);
  const distance = Math.min(170, Math.max(36, width * 2.25, field.height * 2.8));
  const target = new Vector3(0, field.height * 0.3, 0);
  const end = channels
    .reduce<LavaChannel | null>(
      (best, c) => (best && best.distances.at(-1)! >= c.distances.at(-1)! ? best : c),
      null,
    )
    ?.points.at(-1);
  const sx = end && end[0] < 0 ? -1 : 1;
  const sz = end && end[2] < 0 ? -1 : 1;
  const position = target
    .clone()
    .add(new Vector3(0.95 * sx, 0.48, 0.75 * sz).normalize().multiplyScalar(distance));
  return { target, position, distance };
}

/** Loads the chosen rock's maps and puts them on the terrain material once they arrive. */
function RockMaps({
  rock,
  tier,
  onMaps,
}: {
  rock: string;
  tier: QualityTier;
  onMaps: (maps: Record<'map' | 'normalMap' | 'roughnessMap' | 'snowMap', Texture>) => void;
}) {
  const urls = rockMapUrls(rock, tier);
  const maps = useTexture(urls);
  const anisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy());
  useLayoutEffect(() => {
    for (const [key, texture] of Object.entries(maps)) {
      texture.wrapS = RepeatWrapping;
      texture.wrapT = RepeatWrapping;
      texture.anisotropy = tier === 'high' ? Math.min(8, anisotropy) : 1;
      if (key === 'map' || key === 'snowMap') texture.colorSpace = SRGBColorSpace;
      texture.needsUpdate = true;
    }
    onMaps(maps);
  }, [maps, onMaps, tier, anisotropy]);
  // Free the textures when another rock or tier is chosen, or the page is left.
  useEffect(() => {
    const releases = Object.entries(urls).map(([key, url]) =>
      holdModel(url, () => {
        maps[key as keyof typeof maps].dispose();
        useTexture.clear(url);
      }),
    );
    return () => releases.forEach((release) => release());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maps]);
  return null;
}

function Sky({ look }: { look: Look }) {
  const resources = useDisposable(
    () => ({ geometry: new SphereGeometry(700, 32, 16), material: skyMaterial() }),
    [],
  );
  useLayoutEffect(() => {
    const { uniforms } = resources.material;
    uniforms.uTop!.value.set(look.skyTop);
    uniforms.uHorizon!.value.set(look.skyHorizon);
    uniforms.uSun!.value.set(...look.sun.position).normalize();
    uniforms.uSunColour!.value.set(look.sun.colour);
    uniforms.uSunSize!.value = look.lavaLight > 2 ? 0.25 : 1;
  }, [look, resources]);
  return <mesh geometry={resources.geometry} material={resources.material} renderOrder={-1} />;
}

function Sea({
  field,
  look,
  night,
  lavaColour,
  paused,
  reducedMotion,
}: {
  field: VolcanoField;
  look: Look;
  night: boolean;
  lavaColour: string;
  paused: boolean;
  reducedMotion: boolean;
}) {
  const resources = useDisposable(
    () => ({ geometry: new PlaneGeometry(900, 900, 160, 160), material: waterMaterial() }),
    [],
  );
  const depth = useDisposable(() => seaDepthTexture(field), [field]);
  useLayoutEffect(() => {
    const { uniforms } = resources.material;
    uniforms.uDepth!.value = depth;
    uniforms.uNight!.value = night ? 1 : 0;
    uniforms.uSun!.value.set(...look.sun.position).normalize();
    uniforms.uSunColour!.value.set(look.sun.colour).multiplyScalar(night ? 0.2 : 1);
    uniforms.uLava!.value.set(lavaColour);
    uniforms.uLavaGlow!.value = night ? 0.35 : 0.06;
    uniforms.uLavaRadius!.value = field.baseRadius * 0.8;
  }, [resources, depth, night, look, lavaColour, field]);
  useFrame((_, delta) => {
    if (paused) return;
    resources.material.uniforms.uTime!.value += delta * (reducedMotion ? 0.3 : 1);
  });
  return (
    <mesh
      geometry={resources.geometry}
      material={resources.material}
      rotation-x={-Math.PI / 2}
      position-y={SEA_LEVEL}
    />
  );
}

function VolcanoContents({
  params,
  erupting,
  paused,
  reducedMotion,
  lowQuality,
  apiRef,
  onLowFrameRate,
  onReady,
  onBurst,
}: VolcanoSceneProps) {
  const tier: QualityTier = lowQuality ? 'low' : 'high';
  const get = useThree((state) => state.get);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const renderRef = useRef<(() => void) | null>(null);
  const monitor = useRef(new FpsMonitor());
  const glow = useRef(0);
  const flow = useRef(0);
  const mainLight = useRef<PointLight>(null);
  const flowLight = useRef<PointLight>(null);
  const sun = useRef<DirectionalLight>(null);

  const { type, height, slope, craterSize, vents, rock, snowCap, seed, generatorVersion } = params;
  const field = useMemo(
    () =>
      generateVolcanoField({
        type,
        height,
        slope,
        craterSize,
        vents,
        rock,
        snowCap,
        seed,
        generatorVersion,
      }),
    // The rock and snow cap only change the material, not the shape.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [type, height, slope, craterSize, vents, seed, generatorVersion],
  );
  const surface = useMemo(() => buildSurface(field, tier), [field, tier]);
  const terrain = useDisposable(() => terrainGeometry(surface), [surface]);
  const material = useDisposable(terrainMaterial, []);
  const farGround = useDisposable(farGroundGeometry, []);
  const channels = useMemo(
    () => traceChannels(field, { runny: params.runny, amount: params.amount, seed }),
    [field, params.runny, params.amount, seed],
  );
  const lava = useDisposable(
    () => ({
      channels: lavaChannelGeometry(field, channels),
      pool: lavaPoolGeometry(field),
    }),
    [field, channels],
  );
  const lavaLook = useDisposable(lavaMaterial, []);
  const look = lookFor(params.setting, params.night);
  const palette = LAVA_PALETTE[params.lavaColour];
  const props = useMemo(
    () => layoutProps(field, params.setting, channels, seed),
    [field, params.setting, channels, seed],
  );
  const silhouette = useMemo(() => silhouetteSpot(field), [field]);

  // Settings that only change uniforms: ground, snow, lava colours.
  useLayoutEffect(() => {
    const { uniforms } = material;
    uniforms.uGround.value.set(look.ground);
    uniforms.uIcyGround.value = look.icy ? 1 : 0;
    uniforms.uSnow.value = snowCap ? 1 : 0;
    uniforms.uSnowLine.value = field.snowLine;
    lavaLook.uniforms.uHot.value.set(palette.hot);
    lavaLook.uniforms.uWarm.value.set(palette.warm);
  }, [material, lavaLook, look, snowCap, field, palette]);

  const onMaps = useCallback(
    (maps: Record<'map' | 'normalMap' | 'roughnessMap' | 'snowMap', Texture>) => {
      const standard = material.material;
      const changed = !standard.map;
      standard.map = maps.map;
      standard.normalMap = maps.normalMap;
      standard.roughnessMap = maps.roughnessMap;
      standard.normalScale.set(0.7, 0.7);
      material.uniforms.uSnowMap.value = maps.snowMap;
      if (changed) standard.needsUpdate = true;
    },
    [material],
  );

  // Frame the camera on the first Volcano, and again when the Volcano type changes.
  const framing = useMemo(() => framingFor(field, channels), [field, channels]);
  const framingRef = useRef(framing);
  useLayoutEffect(() => {
    framingRef.current = framing;
  }, [framing]);
  const framedType = useRef<string | null>(null);
  const applyFraming = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const { target, position } = framingRef.current;
    controls.target.copy(target);
    controls.object.position.copy(position);
    controls.update();
  }, []);
  useEffect(() => {
    if (framedType.current === type) return;
    const first = framedType.current === null;
    framedType.current = type;
    applyFraming();
    if (first) {
      get().gl.domElement.dataset.framed = 'true';
      onReady?.();
    }
  }, [type, applyFraming, get, onReady]);

  // Exposed for end-to-end tests: what is on screen, and a checksum of the rebuilt surface.
  useEffect(() => {
    const canvas = get().gl.domElement;
    let sum = 0;
    for (let i = 1; i < surface.positions.length; i += 3 * 97) sum += surface.positions[i]!;
    canvas.dataset.volcano = `${type}/${height}/${slope}/${craterSize}/${vents}/${seed}/${generatorVersion}`;
    canvas.dataset.surface = sum.toFixed(3);
    canvas.dataset.channels = String(channels.length);
    canvas.dataset.triangles = String(surface.indices.length / 3);
    canvas.dataset.quality = tier;
    canvas.dataset.setting = `${params.setting}/${params.night ? 'night' : 'day'}`;
    canvas.dataset.props = String(props.length);
  }, [
    get,
    surface,
    channels,
    tier,
    props,
    params.setting,
    params.night,
    type,
    height,
    slope,
    craterSize,
    vents,
    seed,
    generatorVersion,
  ]);

  // Keep the orbit target near the Volcano, so it can't be lost off screen.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const min = new Vector3(-WORLD_HALF_SIZE * 0.5, 0, -WORLD_HALF_SIZE * 0.5);
    const max = new Vector3(WORLD_HALF_SIZE * 0.5, 45, WORLD_HALF_SIZE * 0.5);
    const clamp = () => {
      const clamped = controls.target.clone().clamp(min, max);
      if (!clamped.equals(controls.target)) {
        const delta = clamped.sub(controls.target);
        controls.target.add(delta);
        controls.object.position.add(delta);
      }
      const canvas = get().gl.domElement;
      canvas.dataset.cameraDistance = controls.object.position
        .distanceTo(controls.target)
        .toFixed(3);
    };
    controls.addEventListener('change', clamp);
    return () => controls.removeEventListener('change', clamp);
  }, [get]);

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

  useImperativeHandle(
    apiRef,
    (): ViewerApi => ({
      rotate: orbit,
      zoom: (factor) => {
        const controls = controlsRef.current;
        if (!controls) return;
        const offset = controls.object.position.clone().sub(controls.target);
        const distance = Math.min(
          controls.maxDistance,
          Math.max(controls.minDistance, offset.length() * factor),
        );
        controls.object.position.copy(controls.target).add(offset.setLength(distance));
        controls.update();
      },
      reset: applyFraming,
      interact: () => {},
      capture: () => {
        const { gl, scene, camera } = get();
        return captureFrame({
          source: gl.domElement,
          render: () => (renderRef.current ? renderRef.current() : gl.render(scene, camera)),
        });
      },
    }),
    [orbit, applyFraming, get],
  );

  const speed = flowSpeed(params.runny, reducedMotion);
  const lightBase = look.lavaLight * (0.5 + params.amount / 200);
  const mainVent = field.vents[0]!;
  const longest = channels.reduce<(typeof channels)[number] | null>(
    (best, channel) => (!best || channel.points.length > best.points.length ? channel : best),
    null,
  );
  const middle = longest?.points[Math.floor(longest.points.length / 2)];

  useFrame((_, delta) => {
    if (!paused) flow.current += delta * speed;
    lavaLook.uniforms.uFlow.value = flow.current;
    lavaLook.uniforms.uGlow.value = (params.night ? 0.9 : 0.75) + glow.current * 0.8;
    const flicker = 1 + glow.current * 1.6;
    if (mainLight.current) mainLight.current.intensity = 70 * lightBase * flicker;
    if (flowLight.current) flowLight.current.intensity = 45 * lightBase;
    const canvas = get().gl.domElement;
    const flowText = flow.current.toFixed(2);
    if (canvas.dataset.lavaFlow !== flowText) canvas.dataset.lavaFlow = flowText;
    if (monitor.current.sample(delta)) onLowFrameRate?.();
    const fps = monitor.current.fps.toFixed(0);
    if (canvas.dataset.fps !== fps) canvas.dataset.fps = fps;
  });

  const shadows = tier === 'high';

  return (
    <>
      <fog attach="fog" args={[look.fog, 110, 360]} />
      <color attach="background" args={[look.skyHorizon]} />
      <Sky look={look} />
      {params.night && <Stars radius={500} depth={60} count={2500} factor={6} fade speed={0} />}
      <hemisphereLight args={[look.hemisphere[0], look.hemisphere[1], look.hemisphere[2]]} />
      <directionalLight
        ref={sun}
        position={look.sun.position}
        color={look.sun.colour}
        intensity={look.sun.intensity}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-camera-far={300}
        shadow-bias={-0.0005}
        shadow-normalBias={0.4}
      />
      <pointLight
        ref={mainLight}
        position={[mainVent.x, mainVent.y + 4, mainVent.z]}
        color={palette.warm}
        distance={field.baseRadius * 1.7}
        decay={1.1}
      />
      {middle && (
        <pointLight
          ref={flowLight}
          position={[middle[0], middle[1] + 3, middle[2]]}
          color={palette.warm}
          distance={field.baseRadius}
          decay={1.1}
        />
      )}

      <mesh
        geometry={terrain}
        material={material.material}
        castShadow={shadows}
        receiveShadow={shadows}
      />
      <mesh geometry={lava.channels} material={lavaLook.material} renderOrder={2} />
      <mesh geometry={lava.pool} material={lavaLook.material} renderOrder={1} />

      {params.setting === 'island' ? (
        <Sea
          field={field}
          look={look}
          night={params.night}
          lavaColour={palette.warm}
          paused={paused}
          reducedMotion={reducedMotion}
        />
      ) : (
        <mesh geometry={farGround} material={material.material} />
      )}

      <Suspense fallback={null}>
        <RockMaps rock={rock} tier={tier} onMaps={onMaps} />
      </Suspense>
      <SettingProps placements={props} shadows={shadows} night={params.night} />
      {params.scaleDinosaur && <ScaleDinosaur position={silhouette} />}
      {erupting && (
        <EruptionParticles
          field={field}
          style={params.eruption}
          tier={tier}
          reducedMotion={reducedMotion}
          running={!paused}
          colours={palette}
          onBurst={onBurst}
          onGlow={(value) => {
            glow.current = value;
          }}
        />
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping={!reducedMotion}
        dampingFactor={0.12}
        enablePan
        screenSpacePanning
        minDistance={10}
        maxDistance={190}
        minPolarAngle={0.12}
        maxPolarAngle={Math.PI / 2 - 0.1}
        mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
        touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
      />
      {tier === 'high' && <Bloom renderRef={renderRef} />}
    </>
  );
}

/** Keeps the canvas's accessible name up to date as the Volcano is renamed. */
function CanvasName({ name }: { name: string }) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    gl.domElement.setAttribute('aria-label', `3D model of ${name}`);
  }, [gl, name]);
  return null;
}

export default function VolcanoScene(props: VolcanoSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // After react-three-fiber has freed the renderer, detach the canvas (see viewer/Scene.tsx).
  useEffect(
    () => () => {
      const canvas = canvasRef.current;
      setTimeout(() => canvas?.remove(), 0);
    },
    [],
  );
  return (
    <Canvas
      className={styles.canvas}
      camera={{ fov: 45, position: [90, 50, 70], near: 0.5, far: 1600 }}
      dpr={props.lowQuality ? 1 : [1, 2]}
      shadows={!props.lowQuality}
      gl={{ antialias: !props.lowQuality, alpha: false, preserveDrawingBuffer: false }}
      onCreated={({ gl }) => {
        canvasRef.current = gl.domElement;
        gl.domElement.setAttribute('role', 'img');
        gl.domElement.setAttribute('aria-label', `3D model of ${props.name}`);
      }}
    >
      <CanvasName name={props.name} />
      <VolcanoContents {...props} />
    </Canvas>
  );
}
