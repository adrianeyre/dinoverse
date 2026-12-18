/* eslint-disable react-hooks/immutability -- three.js objects (uniforms, lights, buffers) are
   mutable by design and are updated in place each frame, outside React's render. */
/**
 * Draws an EruptionSim (V-M4): glowing lava blobs and soft ash as point sprites, and lava bombs as
 * instanced rocks. Everything is made for one eruption style and freed when the style changes or
 * the page is left.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  NormalBlending,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type Blending,
} from 'three';
import type { EruptionStyle } from '../../../data/volcano-params';
import { EruptionSim, type ParticlePool } from '../eruption';
import type { QualityTier, VolcanoField } from '../generator';
import { useDisposable } from './resources';

/** A soft round sprite, made in the browser. */
function softSprite(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  return new CanvasTexture(canvas);
}

function spriteMaterial(colour: string, blending: Blending, brightness: number) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending,
    uniforms: {
      uMap: { value: null },
      uColour: { value: new Color(colour).multiplyScalar(brightness) },
      uScale: { value: 400 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      uniform float uScale;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
        gl_PointSize = aSize * uScale / max( 1.0, -mvPosition.z );
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uColour;
      varying float vAlpha;
      void main() {
        float a = texture2D( uMap, gl_PointCoord ).a * vAlpha;
        if ( a < 0.01 ) discard;
        gl_FragColor = vec4( uColour, a );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function pointsGeometry(capacity: number) {
  const geometry = new BufferGeometry();
  const make = (size: number) => {
    const attribute = new BufferAttribute(new Float32Array(Math.max(1, capacity) * size), size);
    attribute.setUsage(DynamicDrawUsage);
    return attribute;
  };
  geometry.setAttribute('position', make(3));
  geometry.setAttribute('aSize', make(1));
  geometry.setAttribute('aAlpha', make(1));
  geometry.setDrawRange(0, 0);
  return geometry;
}

/** Copies a pool into a points geometry, fading each particle in and out over its life. */
function writePoints(
  pool: ParticlePool,
  geometry: BufferGeometry,
  alpha: (age: number, life: number) => number,
) {
  const position = geometry.getAttribute('position') as BufferAttribute;
  const size = geometry.getAttribute('aSize') as BufferAttribute;
  const opacity = geometry.getAttribute('aAlpha') as BufferAttribute;
  (position.array as Float32Array).set(pool.position.subarray(0, pool.count * 3));
  for (let i = 0; i < pool.count; i++) {
    size.array[i] = pool.size[i]!;
    opacity.array[i] = alpha(pool.age[i]!, pool.life[i]!);
  }
  position.needsUpdate = true;
  size.needsUpdate = true;
  opacity.needsUpdate = true;
  geometry.setDrawRange(0, pool.count);
}

const matrix = new Matrix4();
const spin = new Quaternion();
const axis = new Vector3(0.3, 1, 0.2).normalize();
const at = new Vector3();
const scale = new Vector3();

export function EruptionParticles({
  field,
  style,
  tier,
  reducedMotion,
  running,
  colours,
  onBurst,
  onGlow,
}: {
  field: VolcanoField;
  style: EruptionStyle;
  tier: QualityTier;
  reducedMotion: boolean;
  /** False while paused (nothing moves) or before Erupt! is pressed. */
  running: boolean;
  colours: { hot: string; warm: string };
  /** Called on each explosive burst (the boom sound). */
  onBurst?: () => void;
  /** The burst glow each frame, 0 to 1. */
  onGlow?: (glow: number) => void;
}) {
  const sim = useDisposable(
    () => ({
      sim: new EruptionSim(field, { style, tier, reducedMotion, seed: field.input.seed }),
      dispose: () => {},
    }),
    [field, style, tier, reducedMotion],
  ).sim;
  const sprite = useDisposable(softSprite, []);
  const resources = useDisposable(() => {
    const blobs = pointsGeometry(sim.caps.blobs);
    const ash = pointsGeometry(sim.caps.ash);
    const blobMaterial = spriteMaterial(colours.hot, AdditiveBlending, 2.4);
    const ashMaterial = spriteMaterial('#6c6460', NormalBlending, 1);
    blobMaterial.uniforms.uMap!.value = sprite;
    ashMaterial.uniforms.uMap!.value = sprite;
    const bombGeometry = new IcosahedronGeometry(1, 0);
    const bombMaterial = new MeshStandardMaterial({
      color: '#2a1a14',
      emissive: new Color(colours.warm),
      emissiveIntensity: 1.6,
      roughness: 0.9,
      flatShading: true,
    });
    const bombs = new InstancedMesh(bombGeometry, bombMaterial, Math.max(1, sim.caps.bombs));
    bombs.instanceMatrix.setUsage(DynamicDrawUsage);
    bombs.count = 0;
    bombs.frustumCulled = false;
    return {
      blobs,
      ash,
      blobMaterial,
      ashMaterial,
      bombGeometry,
      bombMaterial,
      bombs: { dispose: () => bombs.dispose(), mesh: bombs },
    };
  }, [sim, sprite, colours.hot, colours.warm]);
  const lastBursts = useRef(0);
  const drawn = useRef(false);

  useFrame((_, delta) => {
    if (running) sim.step(delta);
    if (!running && drawn.current && !reducedMotion) return;
    drawn.current = true;
    writePoints(sim.blobs, resources.blobs, (age, life) => 1 - (age / life) ** 2);
    writePoints(sim.ash, resources.ash, (age, life) =>
      Number.isFinite(life) ? Math.min(age * 2, 1) * (1 - age / life) * 0.55 : 0.5,
    );
    const mesh = resources.bombs.mesh;
    for (let i = 0; i < sim.bombs.count; i++) {
      at.fromArray(sim.bombs.position, i * 3);
      spin.setFromAxisAngle(axis, sim.bombs.age[i]! * 4 + i);
      const s = sim.bombs.size[i]!;
      scale.set(s, s * 0.8, s);
      mesh.setMatrixAt(i, matrix.compose(at, spin, scale));
    }
    mesh.count = sim.bombs.count;
    mesh.instanceMatrix.needsUpdate = true;
    if (sim.bursts !== lastBursts.current) {
      lastBursts.current = sim.bursts;
      onBurst?.();
    }
    onGlow?.(sim.glow);
  });

  return (
    <>
      <points geometry={resources.blobs} material={resources.blobMaterial} frustumCulled={false} />
      <points geometry={resources.ash} material={resources.ashMaterial} frustumCulled={false} />
      <primitive object={resources.bombs.mesh} />
    </>
  );
}
