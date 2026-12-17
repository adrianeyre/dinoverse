/**
 * Flowing lava as a GPU shader (V-M3, ADR 0008): ribbons draped along the traced channels and a
 * pool in the crater, drawn with a scrolling crust-and-cracks pattern that cools from bright
 * yellow at the vent to dark crust further down. The bright parts are brighter than white, so the
 * bloom pass (high quality) makes them glow.
 */
import { BufferAttribute, BufferGeometry, Color, NormalBlending, ShaderMaterial } from 'three';
import type { LavaChannel } from '../channels';
import type { VolcanoField } from '../generator';

/** Strips across each ribbon, so it drapes over ridges and gullies. */
const ACROSS = 6;
/** How far lava sits above the rock, so it never flickers into it. */
const LIFT = 0.4;

interface Builder {
  positions: number[];
  along: number[];
  across: number[];
  fade: number[];
  indices: number[];
}

const builder = (): Builder => ({ positions: [], along: [], across: [], fade: [], indices: [] });

function finish(b: Builder): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(b.positions), 3));
  geometry.setAttribute('aAlong', new BufferAttribute(new Float32Array(b.along), 1));
  geometry.setAttribute('aAcross', new BufferAttribute(new Float32Array(b.across), 1));
  geometry.setAttribute('aFade', new BufferAttribute(new Float32Array(b.fade), 1));
  geometry.setIndex(b.indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/** One ribbon mesh for all the channels. */
export function lavaChannelGeometry(field: VolcanoField, channels: LavaChannel[]): BufferGeometry {
  const b = builder();
  for (const channel of channels) {
    const { points, distances, reach } = channel;
    const length = distances.at(-1) ?? 0;
    const first = b.positions.length / 3;
    points.forEach(([x, , z], i) => {
      const [px, , pz] = points[Math.max(0, i - 1)]!;
      const [nx, , nz] = points[Math.min(points.length - 1, i + 1)]!;
      const tx = nx - px;
      const tz = nz - pz;
      const tl = Math.hypot(tx, tz) || 1;
      // Perpendicular to the flow, along the ground.
      const sx = -tz / tl;
      const sz = tx / tl;
      const d = distances[i]!;
      const u = length > 0 ? d / length : 0;
      // Widens as it spreads downhill, then narrows to a rounded toe.
      const width = channel.width * (0.75 + 0.6 * u) * Math.min(1, (1 - u) * 6 + 0.15);
      for (let k = 0; k < ACROSS; k++) {
        const s = (k / (ACROSS - 1)) * 2 - 1;
        const vx = x + sx * s * width * 0.5;
        const vz = z + sz * s * width * 0.5;
        b.positions.push(vx, field.heightAt(vx, vz) + LIFT, vz);
        b.along.push(d);
        b.across.push(s);
        b.fade.push(Math.min(1, d / Math.max(reach, 1)));
      }
    });
    for (let i = 0; i < points.length - 1; i++) {
      for (let k = 0; k < ACROSS - 1; k++) {
        const a = first + i * ACROSS + k;
        const c = a + ACROSS;
        b.indices.push(a, c, a + 1, a + 1, c, c + 1);
      }
    }
  }
  return finish(b);
}

/**
 * The lava pool: a glowing disc in the crater at about half its depth (or a small dome of lava on
 * a Volcano with no crater), plus one on each smaller vent.
 */
export function lavaPoolGeometry(field: VolcanoField): BufferGeometry {
  const b = builder();
  const rings = 10;
  const segments = 40;
  field.vents.forEach((vent) => {
    const main = vent.main && field.crater;
    const level = main
      ? field.crater!.floorY + (field.crater!.rimY - field.crater!.floorY) * 0.45
      : vent.y + 0.25;
    const radiusX = vent.radius * (main ? 1 + field.stretch : 0.85);
    const radiusZ = vent.radius * (main ? 1 : 0.85);
    const first = b.positions.length / 3;
    for (let r = 0; r <= rings; r++) {
      const u = r / rings;
      for (let s = 0; s < segments; s++) {
        const angle = (s / segments) * Math.PI * 2;
        const x = vent.x + Math.cos(angle) * radiusX * u;
        const z = vent.z + Math.sin(angle) * radiusZ * u;
        // Where the crater wall rises above the pool it hides it; with no crater the lava
        // follows the rock just above it.
        const y = main ? level : Math.max(level - 0.25, field.heightAt(x, z) + LIFT);
        b.positions.push(x, y, z);
        b.along.push(u * vent.radius * 1.5);
        b.across.push(Math.sin(angle * 3) * 0.3);
        b.fade.push(0.05 * u);
      }
    }
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < segments; s++) {
        const a = first + r * segments + s;
        const next = first + r * segments + ((s + 1) % segments);
        b.indices.push(a, a + segments, next, next, a + segments, next + segments);
      }
    }
  });
  return finish(b);
}

export interface LavaUniforms {
  /** Distance the crust has scrolled: grows with time × flow speed, frozen while paused. */
  uFlow: { value: number };
  uHot: { value: Color };
  uWarm: { value: Color };
  uCrust: { value: Color };
  /** Extra brightness: higher at night and during an explosive burst. */
  uGlow: { value: number };
}

const VERTEX = /* glsl */ `
attribute float aAlong;
attribute float aAcross;
attribute float aFade;
varying float vAlong;
varying float vAcross;
varying float vFade;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vAlong = aAlong;
  vAcross = aAcross;
  vFade = aFade;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  #include <logdepthbuf_vertex>
}
`;

const FRAGMENT = /* glsl */ `
uniform float uFlow;
uniform vec3 uHot;
uniform vec3 uWarm;
uniform vec3 uCrust;
uniform float uGlow;
varying float vAlong;
varying float vAcross;
varying float vFade;
#include <common>
#include <logdepthbuf_pars_fragment>

vec2 cellHash( vec2 p ) {
  p = vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) );
  return fract( sin( p ) * 43758.5453 );
}

// Distance to the nearest edge between cells: small along the cracks in the crust.
float crackDistance( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  float d1 = 8.0;
  float d2 = 8.0;
  for ( int y = -1; y <= 1; y++ ) {
    for ( int x = -1; x <= 1; x++ ) {
      vec2 g = vec2( float( x ), float( y ) );
      vec2 r = g + cellHash( i + g ) - f;
      float d = dot( r, r );
      if ( d < d1 ) { d2 = d1; d1 = d; } else if ( d < d2 ) { d2 = d; }
    }
  }
  return sqrt( d2 ) - sqrt( d1 );
}

void main() {
  #include <logdepthbuf_fragment>
  float flow = vAlong - uFlow;
  vec2 p = vec2( flow * 0.5, vAcross * 1.3 + vAlong * 0.04 );
  float crack = 1.0 - smoothstep( 0.02, 0.18, crackDistance( p * 1.2 ) );
  float fine = 1.0 - smoothstep( 0.0, 0.12, crackDistance( p * 3.3 + 11.0 ) );
  float heat = clamp( 1.0 - pow( vFade, 1.6 ), 0.0, 1.0 );
  float centre = 1.0 - abs( vAcross );
  // Hot at the vent and in the cracks and middle of the flow; crusted over further down.
  float temperature = heat * 0.9 + crack * ( 0.25 + 0.65 * heat ) + fine * 0.12 * heat
    + centre * 0.2 * heat - ( 1.0 - centre ) * 0.15;
  temperature = clamp( temperature, 0.0, 1.25 );
  vec3 colour = mix( uCrust, uWarm, smoothstep( 0.18, 0.62, temperature ) );
  colour = mix( colour, uHot, smoothstep( 0.68, 1.08, temperature ) );
  // Brighter than white where hot, so bloom picks it up.
  colour *= 0.65 + temperature * ( 1.1 + uGlow );
  float alpha = smoothstep( 1.0, 0.72, abs( vAcross ) );
  gl_FragColor = vec4( colour, alpha );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function lavaMaterial(): { material: ShaderMaterial; uniforms: LavaUniforms } {
  const uniforms: LavaUniforms = {
    uFlow: { value: 0 },
    uHot: { value: new Color('#ffd45a') },
    uWarm: { value: new Color('#ff6a10') },
    uCrust: { value: new Color('#1d1310') },
    uGlow: { value: 0.4 },
  };
  const material = new ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, { value: unknown }>,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
    blending: NormalBlending,
  });
  return { material, uniforms };
}

/** Flow speed in scene units a second for the Runny setting; slower under reduced motion. */
export function flowSpeed(runny: number, reducedMotion: boolean): number {
  const speed = 0.35 + (runny / 100) * 1.9;
  return reducedMotion ? speed * 0.25 : speed;
}
